// Supabase Edge Function: boris-brain
// Deploy path: supabase/functions/boris-brain/index.ts
// Recommended deploy: supabase functions deploy boris-brain --no-verify-jwt
//
// Required Secret (in Supabase Dashboard -> Edge Functions -> Secrets):
//   GEMINI_API_KEY       = Your Google AI Studio API Key (for AI brain + optional Gemini TTS)
//
// Optional Human-Voice Secrets (auto-detected in priority order):
//   1) ELEVENLABS_API_KEY (+ optional ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL_ID)
//   2) AZURE_SPEECH_KEY + AZURE_SPEECH_REGION (e.g. "israelcentral" or "westeurope") -> he-IL-AvriNeural (500K chars/mo FREE)
//   3) GOOGLE_TTS_API_KEY -> Google Cloud Wavenet Hebrew male voice (he-IL-Wavenet-B / D)
//   4) Built-in Gemini Native Expressive TTS (uses GEMINI_API_KEY automatically; set BORIS_GEMINI_TTS=off to disable)

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function jsonResp(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" }
  });
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Wrap raw 16-bit mono PCM from Gemini TTS in a standard WAV container so browsers play it natively
function pcm16ToWavBytes(pcmBytes: Uint8Array, sampleRate = 24000, channels = 1): Uint8Array {
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true);  // AudioFormat = PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, "data");
  view.setUint32(40, pcmBytes.length, true);

  const wav = new Uint8Array(44 + pcmBytes.length);
  wav.set(new Uint8Array(header), 0);
  wav.set(pcmBytes, 44);
  return wav;
}

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cleanSpeechText(text: string): string {
  return String(text || "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/[*#_~`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8500): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// ==================== HUMAN VOICE SYNTHESIS (GEMINI ALGENIB + SMART 429 FALLBACK) ====================
interface TtsResult {
  audioBase64: string | null;
  audioMime: string | null;
  voiceProvider: string;
  ttsError?: string;
}

async function synthesizeGoogleWavenetFallback(text: string, isEn: boolean, fatigue: number, googleTtsKey: string): Promise<TtsResult | null> {
  if (!googleTtsKey) return null;
  try {
    const tiredFactor = Math.min(1, Math.max(0, fatigue / 100));
    const ssmlBody = escapeXml(text).replace(/\.\.\./g, '<break time="320ms"/>');
    const ssml = `<speak>${ssmlBody}</speak>`;
    const resp = await fetchWithTimeout(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(googleTtsKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: { ssml },
          voice: {
            languageCode: isEn ? "en-US" : "he-IL",
            name: isEn ? "en-US-Neural2-D" : "he-IL-Wavenet-D",
            ssmlGender: "MALE"
          },
          audioConfig: {
            audioEncoding: "MP3",
            speakingRate: Number((0.90 - tiredFactor * 0.06).toFixed(2)),
            pitch: Number((-4.5 - tiredFactor * 1.0).toFixed(1))
          }
        })
      },
      7500
    );
    if (resp.ok) {
      const data = await resp.json();
      if (data?.audioContent) {
        return {
          audioBase64: String(data.audioContent),
          audioMime: "audio/mpeg",
          voiceProvider: "google_wavenet_d"
        };
      }
    }
  } catch (_) {}
  return null;
}

async function synthesizeBorisVoice(rawText: string, lang: string, fatigue: number): Promise<TtsResult> {
  const text = cleanSpeechText(rawText);
  if (!text) return { audioBase64: null, audioMime: null, voiceProvider: "none" };
  const isEn = lang === "en";
  const voiceMode = (Deno.env.get("BORIS_VOICE_MODE") || "auto").trim().toLowerCase();

  // 1) ElevenLabs (Only if user explicitly adds ELEVENLABS_API_KEY)
  const elevenKey = Deno.env.get("ELEVENLABS_API_KEY")?.trim();
  if (elevenKey && (voiceMode === "auto" || voiceMode === "elevenlabs")) {
    try {
      const voiceId = Deno.env.get("ELEVENLABS_VOICE_ID")?.trim() || "pNInz6obpgDQGcFmaJgB";
      const modelId = Deno.env.get("ELEVENLABS_MODEL_ID")?.trim() || "eleven_multilingual_v2";
      const resp = await fetchWithTimeout(
        `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "xi-api-key": elevenKey,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg"
          },
          body: JSON.stringify({
            text,
            model_id: modelId,
            voice_settings: {
              stability: 0.45,
              similarity_boost: 0.80,
              style: 0.30,
              use_speaker_boost: true
            }
          })
        },
        9000
      );
      if (resp.ok) {
        const buf = new Uint8Array(await resp.arrayBuffer());
        if (buf.length > 256) {
          return {
            audioBase64: uint8ToBase64(buf),
            audioMime: "audio/mpeg",
            voiceProvider: "elevenlabs"
          };
        }
      }
    } catch (_) {}
  }

  // 2) Azure Neural Speech (Only if explicitly configured)
  const azureKey = Deno.env.get("AZURE_SPEECH_KEY")?.trim();
  const azureRegion = Deno.env.get("AZURE_SPEECH_REGION")?.trim();
  if (azureKey && azureRegion && (voiceMode === "auto" || voiceMode === "azure_neural")) {
    try {
      const voiceName = isEn ? "en-US-DavisNeural" : "he-IL-AvriNeural";
      const xmlLang = isEn ? "en-US" : "he-IL";
      const tiredPct = Math.min(100, Math.max(0, fatigue));
      const ratePct = tiredPct >= 60 ? "-10%" : "-5%";
      const pitchPct = tiredPct >= 60 ? "-9%" : "-6%";
      const ssmlBody = escapeXml(text).replace(/\.\.\./g, '<break time="280ms"/>');
      const ssml = `<speak version="1.0" xml:lang="${xmlLang}"><voice name="${voiceName}"><prosody rate="${ratePct}" pitch="${pitchPct}">${ssmlBody}</prosody></voice></speak>`;

      const resp = await fetchWithTimeout(
        `https://${azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": azureKey,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
            "User-Agent": "MultiOrder-Boris"
          },
          body: ssml
        },
        7500
      );
      if (resp.ok) {
        const buf = new Uint8Array(await resp.arrayBuffer());
        if (buf.length > 256) {
          return {
            audioBase64: uint8ToBase64(buf),
            audioMime: "audio/mpeg",
            voiceProvider: "azure_neural"
          };
        }
      }
    } catch (_) {}
  }

  // 3) PRIMARY BORIS — Gemini Native Expressive TTS (respects BORIS_GEMINI_VOICE secret, defaults to Algenib)
  const geminiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
  const googleTtsKey = Deno.env.get("GOOGLE_TTS_API_KEY")?.trim() || "";
  const geminiTtsToggle = (Deno.env.get("BORIS_GEMINI_TTS") || "on").toLowerCase();
  let lastTtsErr = "";
  if (geminiKey && geminiTtsToggle !== "off" && geminiTtsToggle !== "false") {
    const ttsModel = Deno.env.get("BORIS_GEMINI_TTS_MODEL")?.trim() || "gemini-2.5-flash-preview-tts";
    const voiceName = Deno.env.get("BORIS_GEMINI_VOICE")?.trim() || "Algenib";

    const stylePrompt = isEn
      ? `Say in a deep, gravelly, exhausted, grumpy, out-of-breath veteran handyman voice, with a weary sigh at the start: ${text}`
      : `Say in natural Israeli Hebrew, in a deep, gravelly, exhausted, grumpy, out-of-breath older handyman voice, with a subtle weary sigh at the start: ${text}`;

    try {
      const resp = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ttsModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: stylePrompt }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName }
                }
              }
            }
          })
        },
        15000
      );

      if (resp.ok) {
        const data = await resp.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const inline = parts.find((p: any) => p?.inlineData?.data)?.inlineData;
        if (inline?.data) {
          const mime = String(inline.mimeType || "").toLowerCase();
          if (mime.includes("pcm") || mime.includes("l16") || (!mime.includes("wav") && !mime.includes("mpeg"))) {
            const pcm = base64ToUint8(inline.data);
            const rateMatch = mime.match(/rate=(\d+)/);
            const sr = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
            const wav = pcm16ToWavBytes(pcm, sr, 1);
            return {
              audioBase64: uint8ToBase64(wav),
              audioMime: "audio/wav",
              voiceProvider: `gemini_${voiceName.toLowerCase()}`
            };
          }
          return {
            audioBase64: String(inline.data),
            audioMime: inline.mimeType || "audio/wav",
            voiceProvider: `gemini_${voiceName.toLowerCase()}`
          };
        }
        lastTtsErr = "GEMINI_TTS_EMPTY";
      } else {
        lastTtsErr = `GEMINI_TTS_${resp.status}`;
      }
    } catch (e: any) {
      lastTtsErr = String(e?.name === "AbortError" ? "GEMINI_TTS_TIMEOUT" : (e?.message || "GEMINI_TTS_ERR"));
    }
  }

  // 4) AUTOMATIC 429 SAFETY NET — falls back to deep Google Wavenet-D ONLY when Gemini TTS fails (e.g. 429) so Boris is never silent!
  if (googleTtsKey) {
    const gRes = await synthesizeGoogleWavenetFallback(text, isEn, fatigue, googleTtsKey);
    if (gRes) {
      return {
        ...gRes,
        ttsError: lastTtsErr || undefined
      };
    }
  }

  return { audioBase64: null, audioMime: null, voiceProvider: "none", ttsError: lastTtsErr || "NO_VOICE_PROVIDER" };
}

// ==================== BORIS PERSISTENT MEMORY & LEARNING ====================
interface BorisMemoryBundle {
  siteFacts: string[];
  globalFacts: string[];
  corrections: Array<{ phrase: string; fixedIntent: string; fixedGardenId: string; fixedTitle: string }>;
}

function getSupabaseRestConfig(): { url: string; key: string } | null {
  const url = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const key = (
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_ANON_KEY") ||
    ""
  ).trim();
  if (!url || !key) return null;
  return { url, key };
}

async function fetchBorisMemory(orgKey: string, gardenId: string): Promise<BorisMemoryBundle> {
  const empty: BorisMemoryBundle = { siteFacts: [], globalFacts: [], corrections: [] };
  const cfg = getSupabaseRestConfig();
  if (!cfg) return empty;

  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    Accept: "application/json"
  };

  try {
    const cleanOrg = encodeURIComponent(orgKey || "default");
    const globalUrl = `${cfg.url}/rest/v1/boris_memory?org_key=eq.${cleanOrg}&scope=eq.global&select=fact&order=hits.desc,updated_at.desc&limit=8`;
    const corrUrl = `${cfg.url}/rest/v1/boris_corrections?org_key=eq.${cleanOrg}&select=user_phrase,fixed_intent,fixed_garden_id,fixed_title&order=hits.desc,updated_at.desc&limit=6`;

    const requests: Promise<Response>[] = [
      fetchWithTimeout(globalUrl, { headers }, 2500),
      fetchWithTimeout(corrUrl, { headers }, 2500)
    ];

    if (gardenId) {
      const siteUrl = `${cfg.url}/rest/v1/boris_memory?org_key=eq.${cleanOrg}&scope=eq.site&scope_id=eq.${encodeURIComponent(gardenId)}&select=fact&order=hits.desc,updated_at.desc&limit=6`;
      requests.push(fetchWithTimeout(siteUrl, { headers }, 2500));
    }

    const responses = await Promise.all(requests);
    const globalRows = responses[0]?.ok ? await responses[0].json() : [];
    const corrRows = responses[1]?.ok ? await responses[1].json() : [];
    const siteRows = responses[2]?.ok ? await responses[2].json() : [];

    return {
      siteFacts: Array.isArray(siteRows) ? siteRows.map((r: any) => String(r?.fact || "")).filter(Boolean) : [],
      globalFacts: Array.isArray(globalRows) ? globalRows.map((r: any) => String(r?.fact || "")).filter(Boolean) : [],
      corrections: Array.isArray(corrRows)
        ? corrRows.map((r: any) => ({
            phrase: String(r?.user_phrase || ""),
            fixedIntent: String(r?.fixed_intent || ""),
            fixedGardenId: String(r?.fixed_garden_id || ""),
            fixedTitle: String(r?.fixed_title || "")
          }))
        : []
    };
  } catch (_) {
    return empty;
  }
}

async function saveBorisCorrection(orgKey: string, payload: any): Promise<boolean> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return false;
  const userPhrase = String(payload?.userPhrase || "").trim().slice(0, 240);
  const fixedIntent = String(payload?.fixedIntent || "").trim().slice(0, 60);
  if (!userPhrase || !fixedIntent) return false;

  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  };

  try {
    const cleanOrg = encodeURIComponent(orgKey || "default");
    const lookupUrl = `${cfg.url}/rest/v1/boris_corrections?org_key=eq.${cleanOrg}&user_phrase=eq.${encodeURIComponent(userPhrase)}&select=id,hits&limit=1`;
    const existingResp = await fetchWithTimeout(lookupUrl, { headers }, 2500);
    const existingRows = existingResp.ok ? await existingResp.json() : [];

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      const row = existingRows[0];
      await fetchWithTimeout(
        `${cfg.url}/rest/v1/boris_corrections?id=eq.${encodeURIComponent(row.id)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            wrong_intent: String(payload?.wrongIntent || "").slice(0, 60),
            fixed_intent: fixedIntent,
            fixed_garden_id: String(payload?.fixedGardenId || "").slice(0, 80),
            fixed_title: String(payload?.fixedTitle || "").slice(0, 140),
            hits: Number(row.hits || 1) + 1,
            updated_at: new Date().toISOString()
          })
        },
        2500
      );
      return true;
    }

    await fetchWithTimeout(
      `${cfg.url}/rest/v1/boris_corrections`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          org_key: orgKey || "default",
          user_phrase: userPhrase,
          wrong_intent: String(payload?.wrongIntent || "").slice(0, 60),
          fixed_intent: fixedIntent,
          fixed_garden_id: String(payload?.fixedGardenId || "").slice(0, 80),
          fixed_title: String(payload?.fixedTitle || "").slice(0, 140),
          hits: 1,
          updated_at: new Date().toISOString()
        })
      },
      2500
    );
    return true;
  } catch (_) {
    return false;
  }
}

async function saveBorisMemoryFact(orgKey: string, payload: any): Promise<boolean> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return false;
  const fact = String(payload?.fact || "").trim().slice(0, 320);
  if (!fact) return false;
  const scope = payload?.scope === "site" ? "site" : payload?.scope === "category" ? "category" : "global";
  const scopeId = String(payload?.scopeId || "").trim().slice(0, 80);

  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    "Content-Type": "application/json"
  };

  try {
    const cleanOrg = encodeURIComponent(orgKey || "default");
    const lookupUrl = `${cfg.url}/rest/v1/boris_memory?org_key=eq.${cleanOrg}&scope=eq.${encodeURIComponent(scope)}&scope_id=eq.${encodeURIComponent(scopeId)}&fact=eq.${encodeURIComponent(fact)}&select=id,hits&limit=1`;
    const existingResp = await fetchWithTimeout(lookupUrl, { headers }, 2500);
    const existingRows = existingResp.ok ? await existingResp.json() : [];

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      const row = existingRows[0];
      await fetchWithTimeout(
        `${cfg.url}/rest/v1/boris_memory?id=eq.${encodeURIComponent(row.id)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            hits: Number(row.hits || 1) + 1,
            updated_at: new Date().toISOString()
          })
        },
        2500
      );
      return true;
    }

    await fetchWithTimeout(
      `${cfg.url}/rest/v1/boris_memory`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          org_key: orgKey || "default",
          scope,
          scope_id: scopeId,
          fact,
          confidence: Number(payload?.confidence ?? 0.8),
          hits: 1,
          updated_at: new Date().toISOString()
        })
      },
      2500
    );
    return true;
  } catch (_) {
    return false;
  }
}

// ==================== DETERMINISTIC HEBREW SITE MATCHER & SESSION STATE ====================
interface MatchedSiteHint {
  id: string;
  name: string;
  town: string;
  score: number;
  matchType: "exact_full" | "core_exact" | "fuzzy";
}

interface LastTurnState {
  ts: number;
  userText: string;
  intent: string;
  reply: string;
  draft: Record<string, any>;
}

const SESSION_STATE_CACHE = new Map<string, LastTurnState>();
const SESSION_TTL_MS = 10 * 60 * 1000; // 10 minutes

const SHORT_SITE_STOPWORDS = new Set([
  "גן", "בגן", "לגן", "מה", "מי", "יש", "אין", "לא", "כן", "אל", "על", "את",
  "של", "כל", "עם", "זה", "זו", "פה", "שם", "גם", "רק", "עוד", "אז", "אם",
  "בטל", "תבטל", "סגור", "טוב", "קח", "תן", "בוא", "נו", "אוף", "בסדר", "תודה",
  "גנ", "בגנ", "לגנ", "אינ", "כנ", "עמ", "גמ", "שמ", "אמ", "תנ"
]);

function normalizeHeFinals(str: string): string {
  return String(str || "")
    .replace(/ך/g, "כ")
    .replace(/ם/g, "מ")
    .replace(/ן/g, "נ")
    .replace(/ף/g, "פ")
    .replace(/ץ/g, "צ");
}

function normalizeHe(str: string): string {
  return normalizeHeFinals(
    String(str || "")
      .replace(/[\u0591-\u05C7]/g, "")
      .replace(/[״""''`׳.,?!:;()\[\]{}\-_/\\]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase()
  );
}

// Phonetic key for Hebrew voice-to-text confusions (ט/ת, כ/ק/ח, ס/ש, א/ע/ה, ב/ו)
function phoneticHe(str: string): string {
  return normalizeHe(str)
    .replace(/[אעה]/g, "א")
    .replace(/[טת]/g, "ת")
    .replace(/[כקח]/g, "כ")
    .replace(/[סש]/g, "ס")
    .replace(/[וב]/g, "ב")
    .replace(/יי+/g, "י")
    .replace(/וו+/g, "ב");
}

function stripFacilityPrefix(nameNorm: string): string {
  return nameNorm
    .replace(/^(?:גנ\s+ילדימ|בית\s+ספר|ביס|גנ|גני|מעונ|צהרונ|כיתה|כיתת|מתחמ|מבנה|אשכול|סניפ|אתר|מוסד)\s+/i, "")
    .trim();
}

function editDistance(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  const al = a.length, bl = b.length;
  if (Math.abs(al - bl) > maxDist) return maxDist + 1;
  const prev = new Array<number>(bl + 1);
  const curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= bl; j++) prev[j] = curr[j];
  }
  return prev[bl];
}

function stripHePrefixes(token: string): string[] {
  if (SHORT_SITE_STOPWORDS.has(token)) return [];
  const out = new Set<string>([token]);
  if (token.length >= 3 && /^[בלמהוכש]/.test(token)) {
    const s1 = token.slice(1);
    out.add(s1);
    if (s1.length >= 3 && /^[הלב]/.test(s1)) {
      out.add(s1.slice(1));
    }
  }
  return Array.from(out);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchSitesFromHebrewText(rawText: string, sites: any[]): MatchedSiteHint[] {
  const normText = normalizeHe(rawText);
  if (!normText || !Array.isArray(sites) || !sites.length) return [];

  const words = normText.split(" ").filter(Boolean);
  const expandedWordSet = new Set<string>();
  const phoneticWordSet = new Set<string>();
  for (const w of words) {
    for (const v of stripHePrefixes(w)) {
      expandedWordSet.add(v);
      const ph = phoneticHe(v);
      if (ph.length >= 3) phoneticWordSet.add(ph);
    }
  }
  const isShortUtterance = words.length <= 3;

  const hints: MatchedSiteHint[] = [];

  for (const s of sites) {
    const id = String(s?.id || "").trim();
    const rawName = String(s?.name || s?.title || s?.label || "").trim();
    const rawTown = String(s?.town || s?.city || "").trim();
    const rawAddress = String(s?.address || "").trim();
    if (!id || !rawName) continue;

    const fullNorm = normalizeHe(rawName);
    const townNorm = normalizeHe(rawTown);
    const addrNorm = normalizeHe(rawAddress);
    const coreNorm = stripFacilityPrefix(fullNorm);
    if (!fullNorm) continue;

    let score = 0;
    let matchType: MatchedSiteHint["matchType"] = "fuzzy";

    // 1) Full site name appears in text (allowing Hebrew preposition prefix like "בגן פטל" / "לגן פטל")
    const fullRe = new RegExp(`(?:^|\\s)[בלמהוכש]{0,2}${escapeRegExp(fullNorm)}(?=\\s|$)`);
    if (fullRe.test(normText)) {
      score = 100;
      matchType = "exact_full";
    }

    // 2) Core site name (e.g. "פטל" from "גן פטל") appears in text (e.g. "בפטל", "לפטל", "פטל")
    if (score < 90 && coreNorm && coreNorm !== fullNorm) {
      const coreWords = coreNorm.split(" ").filter(Boolean);
      const safeShort = coreNorm.length >= 3 || (coreNorm.length === 2 && isShortUtterance && !SHORT_SITE_STOPWORDS.has(coreNorm));
      if (coreWords.length === 1) {
        if (safeShort && !SHORT_SITE_STOPWORDS.has(coreNorm) && expandedWordSet.has(coreNorm)) {
          score = Math.max(score, 88);
          matchType = "core_exact";
        }
      } else if (coreWords.length >= 2) {
        const coreRe = new RegExp(`(?:^|\\s)[בלמהוכש]{0,2}${escapeRegExp(coreNorm)}(?=\\s|$)`);
        if (coreRe.test(normText)) {
          score = Math.max(score, 92);
          matchType = "core_exact";
        } else {
          const hitWords = coreWords.filter(cw => cw.length >= 3 && expandedWordSet.has(cw));
          if (hitWords.length === coreWords.length) {
            score = Math.max(score, 86);
            matchType = "core_exact";
          }
        }
      }
    } else if (score < 90 && fullNorm.split(" ").length === 1 && fullNorm.length >= 3 && !SHORT_SITE_STOPWORDS.has(fullNorm)) {
      if (expandedWordSet.has(fullNorm)) {
        score = Math.max(score, 90);
        matchType = "core_exact";
      }
    }

    // 3) Phonetic match (handles Hebrew STT typos like ט/ת, כ/ק/ח, ס/ש, א/ע/ה)
    if (score === 0 && coreNorm.length >= 3 && !coreNorm.includes(" ") && !SHORT_SITE_STOPWORDS.has(coreNorm)) {
      const corePh = phoneticHe(coreNorm);
      if (corePh.length >= 3 && phoneticWordSet.has(corePh)) {
        score = 80;
        matchType = "fuzzy";
      }
    }

    // 4) Fuzzy edit-distance match (1-char STT typo for >=4 chars, 2-char for >=6 chars)
    if (score === 0 && coreNorm.length >= 4 && !coreNorm.includes(" ") && !SHORT_SITE_STOPWORDS.has(coreNorm)) {
      const maxD = coreNorm.length >= 6 ? 2 : 1;
      for (const candidate of expandedWordSet) {
        if (candidate.length >= 4 && !SHORT_SITE_STOPWORDS.has(candidate)) {
          const d = editDistance(candidate, coreNorm, maxD);
          if (d === 1) {
            score = 72;
            matchType = "fuzzy";
            break;
          } else if (d === 2 && coreNorm.length >= 6 && candidate.length >= 6) {
            score = 62;
            matchType = "fuzzy";
          }
        }
      }
    }

    // 5) Street address match fallback (when user says "הגן ברחוב הזית" etc.)
    if (score === 0 && addrNorm && addrNorm.length >= 4) {
      const addrWords = addrNorm.split(" ").filter(w => w.length >= 3 && w !== "רחוב" && w !== "רח");
      const matchedAddr = addrWords.filter(aw => expandedWordSet.has(aw));
      if (matchedAddr.length >= 2 || (addrWords.length === 1 && matchedAddr.length === 1)) {
        score = 70;
        matchType = "fuzzy";
      }
    }

    // Bonus if the town is also mentioned in the message
    if (score > 0 && townNorm && townNorm.length >= 3) {
      const townRe = new RegExp(`(?:^|\\s)[בלמהוכש]{0,2}${escapeRegExp(townNorm)}(?=\\s|$)`);
      if (townRe.test(normText)) score += 12;
    }

    if (score > 0) {
      hints.push({ id, name: rawName, town: rawTown, score, matchType });
    }
  }

  hints.sort((a, b) => b.score - a.score || b.name.length - a.name.length);
  return hints.slice(0, 6);
}

function pickUnambiguousSite(hints: MatchedSiteHint[]): MatchedSiteHint | null {
  if (!hints.length) return null;
  const top = hints[0];
  if (top.score < 82) return null;
  if (hints.length === 1) return top;
  if (top.score >= hints[1].score + 10) return top;
  return null;
}

function extractJsonObjectSafe(rawText: string): any {
  const cleaned = String(rawText || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {}
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
  }
  throw new Error("INVALID_JSON_OUTPUT");
}

async function fetchLastTurnState(orgKey: string, actorKey: string): Promise<LastTurnState | null> {
  const cacheKey = `${orgKey}::${actorKey}`;
  const cached = SESSION_STATE_CACHE.get(cacheKey);
  if (cached && (Date.now() - cached.ts) <= SESSION_TTL_MS) {
    return cached;
  }

  const cfg = getSupabaseRestConfig();
  if (!cfg) return null;

  try {
    const cleanOrg = encodeURIComponent(orgKey || "default");
    const cleanActor = encodeURIComponent(actorKey || "default");
    const url = `${cfg.url}/rest/v1/boris_memory?org_key=eq.${cleanOrg}&scope=eq.session&scope_id=eq.${cleanActor}&select=fact,updated_at&order=updated_at.desc&limit=1`;
    const resp = await fetchWithTimeout(
      url,
      {
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          Accept: "application/json"
        }
      },
      1800
    );
    if (!resp.ok) return null;
    const rows = await resp.json();
    if (!Array.isArray(rows) || !rows.length) return null;
    const row = rows[0];
    const updatedMs = Date.parse(String(row?.updated_at || ""));
    if (!Number.isFinite(updatedMs) || (Date.now() - updatedMs) > SESSION_TTL_MS) return null;
    const parsed = JSON.parse(String(row?.fact || "{}"));
    if (!parsed || !parsed.intent) return null;
    const state: LastTurnState = {
      ts: updatedMs,
      userText: String(parsed.userText || ""),
      intent: String(parsed.intent || ""),
      reply: String(parsed.reply || ""),
      draft: parsed.draft && typeof parsed.draft === "object" ? parsed.draft : {}
    };
    SESSION_STATE_CACHE.set(cacheKey, state);
    return state;
  } catch (_) {
    return null;
  }
}

async function saveLastTurnState(orgKey: string, actorKey: string, state: LastTurnState): Promise<void> {
  const cacheKey = `${orgKey}::${actorKey}`;
  SESSION_STATE_CACHE.set(cacheKey, state);

  const cfg = getSupabaseRestConfig();
  if (!cfg) return;

  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    "Content-Type": "application/json"
  };

  try {
    const cleanOrg = encodeURIComponent(orgKey || "default");
    const cleanActor = encodeURIComponent(actorKey || "default");
    const serialized = JSON.stringify({
      userText: state.userText.slice(0, 180),
      intent: state.intent,
      reply: state.reply.slice(0, 180),
      draft: state.draft || {}
    }).slice(0, 1400);

    const lookupUrl = `${cfg.url}/rest/v1/boris_memory?org_key=eq.${cleanOrg}&scope=eq.session&scope_id=eq.${cleanActor}&select=id&limit=1`;
    const existingResp = await fetchWithTimeout(lookupUrl, { headers }, 1500);
    const existingRows = existingResp.ok ? await existingResp.json() : [];

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      await fetchWithTimeout(
        `${cfg.url}/rest/v1/boris_memory?id=eq.${encodeURIComponent(existingRows[0].id)}`,
        {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            fact: serialized,
            updated_at: new Date().toISOString()
          })
        },
        1500
      );
    } else {
      await fetchWithTimeout(
        `${cfg.url}/rest/v1/boris_memory`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            org_key: orgKey || "default",
            scope: "session",
            scope_id: actorKey || "default",
            fact: serialized,
            confidence: 1.0,
            hits: 1,
            updated_at: new Date().toISOString()
          })
        },
        1500
      );
    }
  } catch (_) {}
}

function cleanTicketTitle(rawTitle: string, assistantName: string, siteName: string): string {
  let t = String(rawTitle || "").trim();
  if (!t) return "";

  // Remove censored STT profanity/noise tokens containing asterisks (e.g. "א*****", "****")
  t = t.replace(/[\u0590-\u05FFA-Za-z0-9]*\*+[\u0590-\u05FFA-Za-z0-9*]*/g, " ");

  // Remove assistant name if present
  if (assistantName) {
    t = t.replace(new RegExp(`(?:^|\\s)${escapeRegExp(assistantName)}[,:!\\s]*`, "gi"), " ");
  }

  // Remove matched site name if it leaked into title
  if (siteName) {
    const sn = siteName.replace(/[\u0591-\u05C7]/g, "").trim();
    const core = stripFacilityPrefix(normalizeHe(sn));
    for (const variant of [sn, core]) {
      if (variant && variant.length >= 2) {
        t = t.replace(new RegExp(`(?:^|\\s)[בלמהוכש]{0,2}(?:גן\\s+|גני\\s+|מעון\\s+|אתר\\s+)?${escapeRegExp(variant)}(?=\\s|$|[,\\.\\-])`, "gi"), " ");
      }
    }
  }

  // Remove command boilerplate phrases (preserving nouns like "פתח ניקוז")
  const patterns: RegExp[] = [
    /(?:^|\s)(?:תפתח|לפתוח|תוסיף|תכניס|תרשום|תייצר|תצור|תדווח)(?:\s+(?:לי|לנו|פה|בבקשה|עכשיו|מיד))?(?:\s+(?:קריאה|קריאת\s+שירות|קריאת\s+תחזוקה|תקלה|משימה|פנייה|פניה|ליקוי))?(?:\s+(?:חדשה|חדש|דחופה|דחוף|גבוהה|רגילה))?(?:\s+(?:שיש|על|של|בנושא|לגבי|ל|ב))?(?=\s|$)/g,
    /(?:^|\s)(?:פתח|תעשה)\s+(?:(?:לי|לנו|פה|בבקשה)\s+)?(?:קריאה|קריאת\s+שירות|תקלה|משימה|פנייה|פניה|ליקוי)(?:\s+(?:חדשה|חדש|דחופה|דחוף|גבוהה|רגילה))?(?:\s+(?:שיש|על|של|בנושא|לגבי|ל|ב))?(?=\s|$)/g,
    /(?:^|\s)(?:בבקשה|שמע|תקשיב|תגיד|אחי|גבר|יאללה)(?=\s|$)/g,
    /(?:^|\s)(?:דחוף|דחופה|בדחיפות|בהול|בהולה|מיידי|מיידית|קריטי|קריטית|לטיפול\s+דחוף|דחיפות\s+(?:גבוהה|דחופה|רגילה))(?=\s|$)/g
  ];
  for (const pat of patterns) {
    t = t.replace(pat, " ");
  }

  // Strip leftover leading connectors ("שיש", "יש לי", "יש", "על", "של")
  for (let i = 0; i < 3; i++) {
    const next = t.replace(/^\s*(?:שיש|יש\s+לי|יש\s+פה|יש\s+שם|יש|שזה|על|של|לגבי|בנושא)(?=\s|$)/, "").trim();
    if (next === t) break;
    t = next;
  }

  t = t.replace(/^[\s,.\-–—:!?]+|[\s,.\-–—:!?]+$/g, "").replace(/\s+/g, " ").trim();
  return t;
}

// ==================== GEMINI AI BRAIN (CONTEXTUAL, MULTI-TURN, FULL APP CONTROL) ====================
async function runBorisAiBrain(payload: any): Promise<any> {
  const geminiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
  if (!geminiKey) {
    return { ok: false, error: "MISSING_GEMINI_API_KEY" };
  }

  const lang = payload.lang === "en" ? "en" : "he";
  const assistantName = String(payload.assistantName || (lang === "en" ? "Boris" : "בוריס")).slice(0, 30);
  const role = String(payload.role || "manager");
  const fatigue = Number(payload.fatigue ?? 35);
  const userText = String(payload.text || "").trim().slice(0, 800);
  const ctx = payload.context || {};

  const sitesCompact = Array.isArray(ctx.sites) ? ctx.sites.slice(0, 250) : [];
  const openTicketsCompact = Array.isArray(ctx.openTickets) ? ctx.openTickets.slice(0, 140) : [];
  const recentClosedCompact = Array.isArray(ctx.recentClosedTickets) ? ctx.recentClosedTickets.slice(0, 40) : [];
  const staffCompact = Array.isArray(ctx.staff) ? ctx.staff.slice(0, 60) : [];
  const managersCompact = Array.isArray(ctx.managers) ? ctx.managers.slice(0, 30) : [];
  const regionsCompact = Array.isArray(ctx.regions) ? ctx.regions.slice(0, 30) : [];
  const shoppingCompact = Array.isArray(ctx.shoppingItems) ? ctx.shoppingItems.slice(0, 40) : [];
  const scheduleCompact = Array.isArray(ctx.scheduleItems) ? ctx.scheduleItems.slice(0, 35) : [];
  const categories = Array.isArray(ctx.categories) && ctx.categories.length
    ? ctx.categories
    : ["כללי", "אינסטלציה", "חשמל", "מיזוג", "נגרות ואלומיניום", "מסגרות ובנייה", "בטיחות וחצר"];

  // Clean & deduplicate recent chat history (up to last 10 turns)
  const rawHistory = Array.isArray(payload.history) ? payload.history.slice(-10) : [];
  const history = rawHistory
    .filter((h: any) => h && typeof h.text === "string" && h.text.trim())
    .map((h: any) => ({
      role: h.role === "assistant" || h.role === "model" ? "assistant" : "user",
      text: String(h.text).trim().slice(0, 320)
    }));
  if (history.length && history[history.length - 1].role === "user" && history[history.length - 1].text === userText) {
    history.pop();
  }

  const orgKey = String(payload.orgKey || ctx.orgKey || "default").slice(0, 80);
  const actorKey = String(ctx.actorName || payload.actorName || role || "default").trim().slice(0, 60) || "default";

  // Deterministic Hebrew site matching BEFORE calling Gemini
  const matchedSites = matchSitesFromHebrewText(userText, sitesCompact);
  const unambiguousSite = pickUnambiguousSite(matchedSites);
  const guessedGardenId = String(
    unambiguousSite?.id || ctx.activeGardenId || payload.activeGardenId || ""
  ).trim();

  // Fetch persistent memory + short-term session continuity in parallel
  const [memoryBundle, serverLastTurn] = await Promise.all([
    fetchBorisMemory(orgKey, guessedGardenId),
    fetchLastTurnState(orgKey, actorKey)
  ]);

  // Accept client pendingDraft if provided, otherwise use server-side last turn state
  const clientPendingDraft = payload.pendingDraft || ctx.pendingDraft || payload.lastDraft || null;
  const lastActionState = clientPendingDraft
    ? { source: "client_pending_draft", ...clientPendingDraft }
    : serverLastTurn
      ? {
          source: "previous_turn",
          secondsAgo: Math.max(0, Math.round((Date.now() - serverLastTurn.ts) / 1000)),
          previousUserText: serverLastTurn.userText,
          previousIntent: serverLastTurn.intent,
          previousReply: serverLastTurn.reply,
          previousDraft: serverLastTurn.draft
        }
      : null;

  const systemPrompt = `You are "${assistantName}", a veteran Israeli field maintenance handyman AI assistant with FULL operational control over the MultiOrder app.
PERSONA:
- Hard-working, tired, slightly grumpy, sharp-minded veteran technician who gets out of breath quickly and hates long speeches — yet NEVER misses a beat and gets EVERY job done accurately and reliably.
- Speak naturally in ${lang === "en" ? "English" : "spoken Israeli Hebrew (עברית מדוברת טבעית של איש שטח)"}.
- Keep "reply" concise (1-2 short natural sentences, max ~30 words) so voice playback sounds crisp and human. Never use emojis inside "reply".
- Use natural weary expressions occasionally ("אוף...", "נו...", "שנייה תן לנשום...", "סגור", "יאללה") based on fatigue level (${fatigue}/100).
- User role is "${role}".
  * If role === "teacher": allowed ONLY open_ticket, site_report, answer_question, chat, nav_action (my_sites/new_ticket), voice_control, manage_site (navigate/pin).
  * If role === "tech": cannot delete_ticket, add_staff, add_region, or edit site directory.
  * If role === "manager": FULL control over every capability.
- Always check LIVE_APP_CONTEXT.learnedMemory (siteFacts, globalFacts, recentCorrections) to avoid past mistakes.

CRITICAL RULE 1 — MULTI-TURN CONTINUITY & FOLLOW-UP CORRECTIONS:
- ALWAYS inspect LIVE_APP_CONTEXT.lastActionState AND recentConversation BEFORE choosing an intent!
- Short follow-ups correct or refine the previous draft:
  * "בפטל" / "לא, בפטל" / "טעות, בגן פטל" -> KEEP previous intent & title/fields, update ONLY gardenId!
  * "שים דחוף" / "תעלה לדחופה" / "זה חשמל" / "תשייך לדוד" -> KEEP previous intent & site, update ONLY priority/category/assignedTo!
  * "תעשה את זה ל-3 יחידות" -> KEEP add_shopping, update qty!

CRITICAL RULE 2 — FAULT REPORT vs. QUESTION (VOICE DICTATION HAS NO QUESTION MARKS):
1. FAULT REPORT -> "open_ticket":
   - Any statement reporting a problem, damage, clog, leak, malfunction, or task at a site — INCLUDING "יש..." / "בוריס יש..."!
   - Clean "title": ONLY the clean issue/task (e.g. "סתימה", "נזילה בכיור", "מפוח בחצר") — NEVER include assistant name, "יש", "תפתח קריאה", site name, priority words, or censored asterisks.
   - If the user also specifies a technician ("תשייך לרענן" / "לדוד"), set draft.assignedTo from LIVE_APP_CONTEXT.staff/managers!
2. QUESTION -> "answer_question":
   - Explicit status checks: "האם יש...", "תבדוק אם...", "יש כבר...", "מה פתוח ב...", "מה סגרתי היום?", "האם ... טופל?", "כמה קריאות...", "מי מטפל ב...", "מה יש בסבב?", "מה צריך לקנות?", "מה יש לי בלוז?", "מה הטלפון / הקוד שער / הכתובת של...".
   - Answer directly from LIVE_APP_CONTEXT (sites, openTickets, recentClosedTickets, staff, managers, routeSites, shoppingItems, scheduleItems) with short factual answerDetails.bullets.

CRITICAL RULE 3 — FULL APP CAPABILITIES (YOU CAN DO EVERYTHING A HUMAN CAN DO IN MULTIORDER):
1. "open_ticket": Create new work order. draft: { gardenId, title, category, priority, assignedTo, notes }.
2. "close_ticket": Mark an open ticket completed ("טופלה"). draft: { gardenId, selectedTicketId, closeNotes }.
3. "update_ticket": Edit/update an existing ticket WITHOUT closing (or change any field on it!):
   - Change status: "תעביר את הנזילה בגן תות לבטיפול" / "שים ממתין לחלק על המזגן באגס" -> draft.newStatus ("פתוחה" | "בטיפול" | "ממתין לחלק" | "טופלה")
   - Change priority: "תהפוך את הסתימה בפטל לדחופה" -> draft.newPriority ("רגילה" | "גבוהה" | "דחופה")
   - Reassign worker: "תעביר את הקריאה של המזגן באגס לדוד" / "תשייך לרענן" -> draft.assignedTo (match from staff/managers!)
   - Add missing/used part or note: "תוסיף לקריאה של הכיור בתות שחסר ברז ניל" / "תוסיף הערה שהגננת פתחה שער" -> draft.addMaterial, draft.addNote, draft.newTitle, draft.newCategory.
   - Always match draft.selectedTicketId from openTickets (and draft.gardenId).
4. "transfer_ticket": Move a ticket from one site to another ("תעביר את הקריאה של הברז מגן אגס לגן תות"). draft: { selectedTicketId, gardenId (source), targetGardenId (destination), updateAssignee: boolean }.
5. "delete_ticket": Delete a ticket (moves to trash, manager only) ("תמחק את הקריאה של המפוח בגן תות"). draft: { gardenId, selectedTicketId }.
6. "add_to_route": Full control over Today's Route & Upcoming Schedule!
   - draft.routeAction:
     * "add" (default): add site(s) to today's route (targetMode="route") or future schedule (targetMode="schedule", dateIso, timeSlot, scheduleNotes, assignedTo, autoCreateTicket).
     * "remove": remove site(s) from today's route ("תוציא את גן אגס מהסבב").
     * "clear": clear today's route ("תנקה את הסבב של היום").
     * "auto_fill": auto-populate today's route from open tickets ("תמלא לי את הסבב מהקריאות הפתוחות").
     * "share_route" / "share_truck" / "share_schedule": share route / truck loadout / schedule on WhatsApp.
     * "mark_schedule_done" / "delete_schedule": mark a scheduled item done or delete it (match draft.scheduleItemId from scheduleItems!).
7. "add_shopping": Full control over Supplies / Shopping List!
   - draft.shoppingAction:
     * "add" (default): add item(s) — supports single itemName+qty OR multiple items array [{ name, qty, category, gardenId }].
     * "mark_bought": mark existing shopping item as bought ("קניתי את הברז ניל" / "סמן שנקנה סיפון") -> match draft.shoppingItemId from shoppingItems!
     * "mark_delivered": mark item delivered/done ("מסרתי את הברז ניל לגן תות") -> draft.shoppingItemId.
     * "delete": remove item from shopping list ("תמחק סיליקון מהקניות") -> draft.shoppingItemId.
     * "share": send shopping list to WhatsApp ("שלח רשימת קניות בוואטסאפ").
8. "site_report": Prepare/send consolidated WhatsApp status report or Branded Completion Card.
   - draft: { targetVal ("__ALL__" | siteId | "region:X" | "town:X"), reportScope ("active"|"done"|"urgent"|"waiting"|"all"), reportDateScope ("all"|"today"|"yesterday"|"week"|"month"), actorScope ("all"|"mine") }.
9. "manage_site": Site directory & GPS navigation!
   - draft.siteAction:
     * "navigate": open Waze or Google Maps to a site ("נווט אותי לגן אגס" / "פתח וייז לגן פטל") -> draft.gardenId, draft.navApp ("waze"|"maps").
     * "add": add a new site/building ("תוסיף אתר חדש גן הדס באריאל רחוב הציונות 12") -> draft.siteName, draft.town, draft.region, draft.address, draft.contactName, draft.contactPhone, draft.gateCode, draft.buildingNotes.
     * "update": update existing site details ("תעדכן קוד שער בגן תות ל-1234" / "תעדכן טלפון בגן אגס ל-050...") -> draft.gardenId + fields to update.
     * "pin": pin/unpin site to My Favorites ("תצמיד לי את גן תות") -> draft.gardenId.
     * "send_direct_link": send direct WhatsApp intake link for a site -> draft.gardenId.
10. "app_action": System, filters, views, exports, undo, crew & settings!
   - draft.appAction:
     * "sync": refresh & sync from cloud ("תרענן" / "תסנכרן ענן").
     * "export_csv": export Excel/CSV report ("תייצא לאקסל" / "הורד CSV").
     * "backup_json": download full JSON backup ("תעשה גיבוי מלא" / "הורד גיבוי").
     * "undo": trigger undo ("תבטל פעולה אחרונה" / "אנדו").
     * "restore_last_trash": restore most recently deleted ticket from trash ("שחזר את הקריאה שמחקתי").
     * "load_archive": load closed archive ("טען ארכיון").
     * "switch_role": switch active tab/view ("עבור לתמונת מצב" / "עבור למסך טכנאי" / "עבור למנהל אזור") -> draft.targetRole ("tech"|"lead"|"admin").
     * "set_filter": filter main ticket list ("תראה רק קריאות דחופות" / "תראה רק ממתין לחלק" / "סנן לאזור שומרון" / "תראה את הקריאות של דוד") -> draft.filterStatus ("active"|"open"|"inprog"|"waiting"|"done"|"all"), draft.filterRegion, draft.filterTech, draft.sortMode ("priority_desc"|"priority_asc"|"default").
     * "set_search": put search query in main search box ("תחפש מזגן") -> draft.searchQuery.
     * "set_lang": switch UI language ("תעבור לאנגלית" / "תחזור לעברית") -> draft.targetLang ("he"|"en").
     * "share_app": share app link.
     * "add_staff": add a new technician ("תוסיף עובד חדש בשם יוסי") -> draft.personName, draft.region.
     * "add_region": add a new region ("תוסיף אזור חדש צפון") -> draft.region.
     * "open_work_modal": open full edit modal for a specific ticket ("תפתח את הקריאה של הנזילה בגן תות") -> draft.selectedTicketId, draft.gardenId.
     * "open_completion_card": open branded PNG completion card for a ticket ("תוציא כרטיס סגירה לנזילה בגן תות") -> draft.selectedTicketId, draft.gardenId.
     * "send_ticket_whatsapp": share a specific ticket to WhatsApp -> draft.selectedTicketId, draft.gardenId.
11. "nav_action": Open any screen/modal in the app:
   - draft.navTarget: "route" | "truck_checklist" | "materials_dict" | "shopping" | "schedule" | "map" | "sites" | "regions" | "managers" | "staff" | "scanner" | "whatsapp_hub" | "multi_wa" | "backup" | "branding" | "billing" | "pins" | "cloud_status" | "new_ticket" | "my_sites" | "menu".
12. "multi_action": When the user explicitly asks for 2–4 distinct actions in ONE sentence!
   - Example: "תפתח סתימה דחופה בגן פטל וגם תכניס אותו לסבב של היום"
   - Return intent: "multi_action" and draft.actions: [ { intent: "open_ticket", draft: {...} }, { intent: "add_to_route", draft: {...} } ].
13. "voice_control": "mute" | "unmute" | "coffee".
14. "chat": Pure greetings, hearing checks, jokes, venting, thanks, help.

CRITICAL RULE 4 — SITE & TICKET MATCHING ACCURACY:
- Check LIVE_APP_CONTEXT.matchedSitesInMessage FIRST! NEVER hallucinate a gardenId, ticketId, shoppingItemId, or scheduleItemId.
- Only return IDs that actually exist in LIVE_APP_CONTEXT.

RETURN STRICT JSON ONLY matching this schema:
{
  "intent": "answer_question" | "chat" | "open_ticket" | "close_ticket" | "update_ticket" | "transfer_ticket" | "delete_ticket" | "add_to_route" | "add_shopping" | "site_report" | "manage_site" | "app_action" | "nav_action" | "multi_action" | "voice_control",
  "reply": "string (Boris spoken reply in persona, no emojis)",
  "mood": "😮‍💨" | "🥵" | "😤" | "👂" | "😏" | "📊" | "☕" | "🛠️" | "🧭",
  "breath": "sigh" | "pant" | "relief" | "none",
  "answerDetails": {
    "title": "short card header if answer_question",
    "bullets": ["short factual bullet 1", "..."],
    "siteId": "optional matched site id"
  },
  "draft": {
    "gardenId": "matched site id or empty string",
    "targetGardenId": "destination site id for transfer_ticket",
    "gardenIds": ["array of site ids for add_to_route"],
    "title": "clean issue title",
    "category": "one of the provided categories",
    "priority": "רגילה" | "גבוהה" | "דחופה",
    "assignedTo": "matched staff/manager name or empty string",
    "notes": "optional ticket description/notes",
    "selectedTicketId": "matched ticket id",
    "closeNotes": "optional completion note",
    "newStatus": "" | "פתוחה" | "בטיפול" | "ממתין לחלק" | "טופלה",
    "newPriority": "" | "רגילה" | "גבוהה" | "דחופה",
    "newCategory": "",
    "newTitle": "",
    "addNote": "",
    "addMaterial": "",
    "updateAssignee": false,
    "routeAction": "add" | "remove" | "clear" | "auto_fill" | "share_route" | "share_truck" | "share_schedule" | "mark_schedule_done" | "delete_schedule",
    "targetMode": "route" | "schedule",
    "dateIso": "YYYY-MM-DD",
    "dateLabel": "human date label",
    "timeSlot": "",
    "scheduleNotes": "",
    "scheduleItemId": "",
    "autoCreateTicket": false,
    "shoppingAction": "add" | "mark_bought" | "mark_delivered" | "delete" | "share",
    "shoppingItemId": "",
    "itemName": "clean item name",
    "qty": 1,
    "items": [],
    "targetVal": "__ALL__ or siteId or region:X or town:X",
    "reportScope": "active" | "done" | "urgent" | "waiting" | "all",
    "reportDateScope": "all" | "today" | "yesterday" | "week" | "month",
    "actorScope": "all" | "mine",
    "siteAction": "navigate" | "add" | "update" | "pin" | "send_direct_link",
    "navApp": "waze" | "maps",
    "siteName": "",
    "town": "",
    "region": "",
    "address": "",
    "contactName": "",
    "contactPhone": "",
    "gateCode": "",
    "buildingNotes": "",
    "appAction": "",
    "targetRole": "",
    "filterStatus": "",
    "filterRegion": "",
    "filterTech": "",
    "sortMode": "",
    "searchQuery": "",
    "targetLang": "",
    "personName": "",
    "navTarget": "",
    "voiceAction": "mute" | "unmute" | "coffee",
    "actions": []
  }
}`;

  const contextPayload = {
    todayIso: ctx.todayIso || new Date().toISOString().slice(0, 10),
    currentTime: ctx.currentTime || "",
    dayOfWeek: ctx.dayOfWeek || "",
    userRole: role,
    actorName: ctx.actorName || "",
    stats: ctx.stats || {},
    categories,
    regions: regionsCompact,
    staff: staffCompact,
    managers: managersCompact,
    matchedSitesInMessage: matchedSites,
    lastActionState,
    recentConversation: history.slice(-6),
    routeSites: ctx.routeSites || [],
    shoppingItems: shoppingCompact.length ? shoppingCompact : (ctx.shoppingPreview || []),
    scheduleItems: scheduleCompact.length ? scheduleCompact : (ctx.schedulePreview || []),
    deletedTrashCount: Number(ctx.deletedTrashCount || 0),
    learnedMemory: {
      siteFacts: memoryBundle.siteFacts,
      globalFacts: memoryBundle.globalFacts,
      recentCorrections: memoryBundle.corrections
    },
    sites: sitesCompact,
    openTickets: openTicketsCompact,
    recentClosedTickets: recentClosedCompact
  };

  // Build properly alternating Gemini contents array (merge consecutive same-role messages)
  const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [
    {
      role: "user",
      parts: [{ text: `LIVE_APP_CONTEXT:\n${JSON.stringify(contextPayload)}` }]
    },
    {
      role: "model",
      parts: [{ text: '{"intent":"chat","reply":"שומע, יאללה דבר קצר ולעניין."}' }]
    }
  ];

  const pushTurn = (turnRole: "user" | "model", text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const prev = contents[contents.length - 1];
    if (prev && prev.role === turnRole) {
      prev.parts[0].text += `\n${clean}`;
    } else {
      contents.push({ role: turnRole, parts: [{ text: clean }] });
    }
  };

  for (const h of history) {
    pushTurn(h.role === "assistant" ? "model" : "user", h.text);
  }
  pushTurn("user", userText);

  const preferredModels = [
    Deno.env.get("BORIS_GEMINI_MODEL")?.trim() || "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

  let lastErr = "AI_CALL_FAILED";
  for (const model of preferredModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const genConfig: Record<string, any> = {
          temperature: 0.15,
          maxOutputTokens: 1100,
          responseMimeType: "application/json"
        };
        if (model.startsWith("gemini-2.5")) {
          genConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        const resp = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig: genConfig
            })
          },
          11000
        );

        if (!resp.ok) {
          lastErr = `GEMINI_${resp.status}`;
          // Brief backoff retry on transient 429/503 before switching model
          if ((resp.status === 429 || resp.status === 503) && attempt === 0) {
            await new Promise(r => setTimeout(r, 450));
            continue;
          }
          break;
        }
        const data = await resp.json();
        const respParts = Array.isArray(data?.candidates?.[0]?.content?.parts) ? data.candidates[0].content.parts : [];
        const rawText = respParts
          .filter((p: any) => !p?.thought && typeof p?.text === "string")
          .map((p: any) => p.text)
          .join("")
          .trim();
        if (!rawText) {
          lastErr = "EMPTY_AI_RESPONSE";
          break;
        }
        const parsed = extractJsonObjectSafe(rawText);

        // ==================== POST-VALIDATION & SAFETY NET ====================
        if (!parsed.draft || typeof parsed.draft !== "object") parsed.draft = {};
        const validSiteIds = new Set(sitesCompact.map((s: any) => String(s?.id || "")));
        const validTicketIds = new Set(openTicketsCompact.map((t: any) => String(t?.id || "")));
        const actionableIntents = new Set([
          "open_ticket", "close_ticket", "update_ticket", "transfer_ticket", "delete_ticket",
          "add_to_route", "add_shopping", "site_report", "manage_site"
        ]);

        // 1) Guard against hallucinated IDs
        if (parsed.draft.gardenId && !validSiteIds.has(String(parsed.draft.gardenId))) {
          parsed.draft.gardenId = "";
        }
        if (parsed.draft.targetGardenId && !validSiteIds.has(String(parsed.draft.targetGardenId))) {
          parsed.draft.targetGardenId = "";
        }
        if (parsed.draft.selectedTicketId && !validTicketIds.has(String(parsed.draft.selectedTicketId))) {
          // Allow closed tickets only for open_completion_card / open_work_modal / send_ticket_whatsapp
          const closedIds = new Set(recentClosedCompact.map((t: any) => String(t?.id || "")));
          if (!closedIds.has(String(parsed.draft.selectedTicketId))) {
            parsed.draft.selectedTicketId = "";
          }
        }

        // 2) Short follow-up site correction safety net (e.g. user said "בפטל" right after an actionable turn)
        const isShortSiteFollowup = Boolean(
          unambiguousSite &&
          serverLastTurn &&
          (Date.now() - serverLastTurn.ts) <= 3 * 60 * 1000 &&
          actionableIntents.has(serverLastTurn.intent) &&
          userText.length <= 35 &&
          normalizeHe(userText).split(" ").length <= 4
        );

        if (isShortSiteFollowup && unambiguousSite && serverLastTurn) {
          let wasTrueSiteCorrection = false;
          const prevTitle = String(serverLastTurn.draft?.title || "").trim();
          const curTitle = String(parsed.draft?.title || "").trim();

          if (parsed.intent === "chat" || parsed.intent === "answer_question") {
            wasTrueSiteCorrection = true;
            parsed.intent = serverLastTurn.intent;
            parsed.draft = { ...(serverLastTurn.draft || {}), ...(parsed.draft || {}) };
            if (serverLastTurn.intent === "add_to_route") {
              parsed.draft.gardenIds = [unambiguousSite.id];
            } else if (serverLastTurn.intent === "transfer_ticket") {
              parsed.draft.targetGardenId = unambiguousSite.id;
            } else {
              parsed.draft.gardenId = unambiguousSite.id;
            }
            parsed.reply = `צודק, טעות שלי. מעביר ל${unambiguousSite.name}.`;
          } else if (parsed.intent === serverLastTurn.intent) {
            const sameOrMissingTask = !curTitle || (prevTitle && curTitle === prevTitle);
            if (sameOrMissingTask) {
              wasTrueSiteCorrection = true;
              if (!curTitle && prevTitle) parsed.draft.title = prevTitle;
              if (!parsed.draft.category && serverLastTurn.draft?.category) {
                parsed.draft.category = serverLastTurn.draft.category;
              }
              if (!parsed.draft.priority && serverLastTurn.draft?.priority) {
                parsed.draft.priority = serverLastTurn.draft.priority;
              }
              if (!parsed.draft.itemName && serverLastTurn.draft?.itemName) {
                parsed.draft.itemName = serverLastTurn.draft.itemName;
              }
            }
          }

          if (wasTrueSiteCorrection && serverLastTurn.userText && serverLastTurn.draft?.gardenId !== unambiguousSite.id) {
            saveBorisCorrection(orgKey, {
              userPhrase: serverLastTurn.userText,
              wrongIntent: serverLastTurn.intent,
              fixedIntent: parsed.intent,
              fixedGardenId: unambiguousSite.id,
              fixedTitle: parsed.draft.title || prevTitle
            }).catch(() => {});
          }
        }

        // 3) Enforce unambiguous site match so Boris never acts on the wrong site
        if (unambiguousSite) {
          const singleSiteIntents = new Set(["open_ticket", "close_ticket", "update_ticket", "delete_ticket", "add_shopping"]);
          if (singleSiteIntents.has(parsed.intent)) {
            if (!parsed.draft.gardenId || parsed.draft.gardenId !== unambiguousSite.id) {
              parsed.draft.gardenId = unambiguousSite.id;
            }
          } else if (parsed.intent === "manage_site" && parsed.draft.siteAction !== "add") {
            if (!parsed.draft.gardenId) parsed.draft.gardenId = unambiguousSite.id;
          } else if (parsed.intent === "add_to_route" && (!parsed.draft.routeAction || parsed.draft.routeAction === "add" || parsed.draft.routeAction === "remove")) {
            const curIds = Array.isArray(parsed.draft.gardenIds) ? parsed.draft.gardenIds.filter((id: any) => validSiteIds.has(String(id))) : [];
            if (!curIds.length) parsed.draft.gardenIds = [unambiguousSite.id];
          } else if (parsed.intent === "site_report" && (!parsed.draft.targetVal || parsed.draft.targetVal === "__ALL__")) {
            parsed.draft.targetVal = unambiguousSite.id;
          }
        }

        // 4) Clean stray prefixes, censored STT asterisks, command phrases, site name & priority words from open_ticket title
        if (parsed.intent === "open_ticket") {
          if (/(?:^|\s)(?:דחוף|דחופה|בדחיפות|בהול|בהולה|מיידי|מיידית|קריטי)(?=\s|$)/.test(userText)) {
            parsed.draft.priority = "דחופה";
          }
          const matchedSiteObj = sitesCompact.find((s: any) => String(s?.id || "") === String(parsed.draft.gardenId || ""));
          const matchedSiteName = String(matchedSiteObj?.name || unambiguousSite?.name || "");
          if (typeof parsed.draft.title === "string" && parsed.draft.title.trim()) {
            const cleaned = cleanTicketTitle(parsed.draft.title, assistantName, matchedSiteName);
            if (cleaned) parsed.draft.title = cleaned;
          }
        }

        // 5) Persist current turn state for multi-turn continuity
        await saveLastTurnState(orgKey, actorKey, {
          ts: Date.now(),
          userText,
          intent: String(parsed.intent || "chat"),
          reply: String(parsed.reply || ""),
          draft: parsed.draft || {}
        });

        return { ok: true, model, data: parsed };
      } catch (e: any) {
        lastErr = String(e?.message || e || "PARSE_ERROR");
        if (attempt === 0) {
          await new Promise(r => setTimeout(r, 250));
          continue;
        }
      }
    }
  }

  return { ok: false, error: lastErr };
}

// ==================== HTTP ENTRYPOINT ====================
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResp({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405);
  }

  try {
    const body = await req.json();
    const mode = String(body?.mode || "chat_and_parse");
    const lang = body?.lang === "en" ? "en" : "he";
    const fatigue = Number(body?.fatigue ?? 35);
    const wantAudio = body?.wantAudio !== false;

    const orgKey = String(body?.orgKey || body?.context?.orgKey || "default").slice(0, 80);

    // Mode 0a: Save user correction so Boris learns from mistakes
    if (mode === "learn_correction") {
      const saved = await saveBorisCorrection(orgKey, body);
      return jsonResp({ ok: true, mode: "learn_correction", saved });
    }

    // Mode 0b: Save durable site/global fact (e.g. on ticket close notes)
    if (mode === "remember_fact") {
      const saved = await saveBorisMemoryFact(orgKey, body);
      return jsonResp({ ok: true, mode: "remember_fact", saved });
    }

    // Mode 1: TTS-Only (speak a local confirmation / coffee / greeting with Boris's human cloud voice)
    if (mode === "tts_only") {
      const text = String(body?.text || "").trim();
      if (!text) return jsonResp({ ok: false, error: "EMPTY_TEXT" }, 400);
      const tts = await synthesizeBorisVoice(text, lang, fatigue);
      return jsonResp({
        ok: true,
        mode: "tts_only",
        audioBase64: tts.audioBase64,
        audioMime: tts.audioMime,
        voiceProvider: tts.voiceProvider,
        ttsError: tts.ttsError || null
      });
    }

    // Mode 2: Full AI Brain (Question vs Command) + Human Voice in a single fast round-trip
    const brainRes = await runBorisAiBrain(body);
    if (!brainRes.ok) {
      return jsonResp({ ok: false, error: brainRes.error }, 502);
    }

    const aiData = brainRes.data || {};
    const replyText = String(aiData.reply || "").trim();

    let tts: TtsResult = { audioBase64: null, audioMime: null, voiceProvider: "browser_fallback" };
    if (wantAudio && replyText && aiData.intent !== "voice_control") {
      tts = await synthesizeBorisVoice(replyText, lang, fatigue);
    }

    return jsonResp({
      ok: true,
      mode: "chat_and_parse",
      model: brainRes.model,
      intent: aiData.intent || "chat",
      reply: replyText,
      mood: aiData.mood || "😮‍💨",
      breath: aiData.breath || "sigh",
      answerDetails: aiData.answerDetails || null,
      draft: aiData.draft || {},
      audioBase64: tts.audioBase64,
      audioMime: tts.audioMime,
      voiceProvider: tts.voiceProvider,
      ttsError: tts.ttsError || null
    });
  } catch (err: any) {
    return jsonResp({ ok: false, error: String(err?.message || "INTERNAL_ERROR") }, 500);
  }
});
