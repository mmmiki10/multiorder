// MultiOrder AI Command Assistant ("Boris" - Grumpy Exhausted Veteran Field Hand) v4.5
// Hybrid Cloud AI Brain (Supabase Edge Function -> Gemini + Neural/ElevenLabs Human Voice) + Full Offline Local Fallback
window.BorisAssistant = (function () {
  const NAME_STORAGE_KEY = 'mo_boris_name_v1';
  const HISTORY_STORAGE_KEY = 'mo_boris_history_v1';
  const VOICE_STORAGE_KEY = 'mo_boris_voice_v1';
  const CLOUD_VOICE_OK_KEY = 'mo_boris_cloud_voice_ok_v1';
  const AUDIO_IDB_NAME = 'mo_boris_audio_cache_v4';
  const AUDIO_IDB_STORE = 'clips';
  const MAX_HISTORY = 6;

  let recognition = null;
  let isListening = false;
  let currentDraft = null;
  let modalInjected = false;
  let visibilityInterval = null;
  let archiveLoadingForBoris = false;
  let svgUidSeq = 0;

  // Boris Grumpy Voice, Cloud AI Brain & Fatigue State
  let borisAudioCtx = null;
  let borisActiveAudioSrc = null;
  let borisHtmlAudioEl = null;
  let cachedVoices = [];
  let isBorisSpeaking = false;
  let borisSpeakTimer = null;
  let borisSpeakSafetyTimer = null;
  let borisActiveUtterance = null; // Prevent GC bug in Chrome/Android that silently cancels speech
  let borisTtsUnlocked = false;
  let lastTtsDiagnostic = '';
  let borisFatigue = 28; // Already slightly worn out from waking up early
  let lastBorisActivityTs = Date.now();
  let lastBorisLine = '';
  let lastBorisMood = '😮‍💨';
  let lastBorisBreath = 'sigh';
  let lastBorisAudioCacheKey = '';
  let cloudAudioCache = new Map(); // Cache base64 human TTS clips by text for instant replays
  let cloudConversationLog = [];   // Last 6 turns for natural follow-up questions
  let cloudBrainState = (function () {
    try {
      return localStorage.getItem('mo_boris_cloud_voice_ok_v1') === '1' ? 'online_voice' : 'auto';
    } catch (e) { return 'auto'; }
  })(); // 'auto' | 'online_voice' | 'online_ai' | 'local'
  let borisAudioDbPromise = null;
  let cloudLastProvider = '';
  let lastCloudTtsError = '';
  let cloudRequestSeq = 0;
  let cloudUnavailableUntilTs = 0;

  // ==================== GRITTY HARD-WORKING PERSONA AVATAR (INLINE SVG) ====================
  function getBorisAvatarSvg(size = 36) {
    const uid = 'ba' + (++svgUidSeq);
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="display:block;flex-shrink:0;">
      <defs>
        <linearGradient id="${uid}Bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#44403c"/>
          <stop offset="100%" stop-color="#1c1917"/>
        </linearGradient>
        <linearGradient id="${uid}Cap" x1="16" y1="6" x2="48" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
        <linearGradient id="${uid}Skin" x1="20" y1="20" x2="44" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#e2b08a"/>
          <stop offset="100%" stop-color="#c98e64"/>
        </linearGradient>
      </defs>
      <!-- Workshop backdrop circle -->
      <circle cx="32" cy="32" r="31" fill="url(#${uid}Bg)" stroke="#d97706" stroke-width="2"/>
      <!-- Rugged shoulders & dark work shirt -->
      <path d="M9 61 C10 49 18 45 32 45 C46 45 54 49 55 61 Z" fill="#292524"/>
      <!-- Heavy-duty amber/rust work vest straps & buckles -->
      <path d="M18 47 L23 61 L14 61 L12 52 Z" fill="#b45309"/>
      <path d="M46 47 L41 61 L50 61 L52 52 Z" fill="#b45309"/>
      <rect x="16.5" y="51" width="4.5" height="3" rx="0.8" fill="#fbbf24"/>
      <rect x="43" y="51" width="4.5" height="3" rx="0.8" fill="#fbbf24"/>
      <!-- Tanned weathered neck -->
      <path d="M26 42 L38 42 L39 51 C36 53 28 53 25 51 Z" fill="#b97d54"/>
      <path d="M26 45 Q32 48 38 45" stroke="#8c5838" stroke-width="1.3" fill="none" opacity="0.55"/>
      <!-- Carpenter's pencil tucked behind ear -->
      <g transform="rotate(-18 47 28)">
        <rect x="44" y="24" width="13" height="3.2" rx="0.7" fill="#f59e0b" stroke="#78350f" stroke-width="0.6"/>
        <polygon points="44,24 41,25.6 44,27.2" fill="#fde68a"/>
        <polygon points="42.2,25 41,25.6 42.2,26.2" fill="#1c1917"/>
        <rect x="55" y="24" width="2.4" height="3.2" rx="0.4" fill="#ef4444"/>
      </g>
      <!-- Ears -->
      <ellipse cx="18.5" cy="33" rx="3.2" ry="4.6" fill="#c98e64"/>
      <ellipse cx="45.5" cy="33" rx="3.2" ry="4.6" fill="#c98e64"/>
      <!-- Square weathered face -->
      <path d="M19 25 C19 17 24 14 32 14 C40 14 45 17 45 25 L44.5 36 C44 43 39 47.5 32 47.5 C25 47.5 20 43 19.5 36 Z" fill="url(#${uid}Skin)"/>
      <!-- Heavy 3-day stubble shadow -->
      <path d="M20 35 C20.5 42.5 25.5 47 32 47 C38.5 47 43.5 42.5 44 35 C42.5 37.8 39 38.5 36 38.2 C34 38 30 38 28 38.2 C25 38.5 21.5 37.8 20 35 Z" fill="#44403c" opacity="0.44"/>
      <g fill="#292524" opacity="0.48">
        <circle cx="24" cy="40" r="0.65"/><circle cx="27" cy="42.5" r="0.65"/><circle cx="30" cy="44" r="0.65"/>
        <circle cx="34" cy="44" r="0.65"/><circle cx="37" cy="42.5" r="0.65"/><circle cx="40" cy="40" r="0.65"/>
        <circle cx="26" cy="44.2" r="0.6"/><circle cx="38" cy="44.2" r="0.6"/><circle cx="32" cy="45.2" r="0.65"/>
      </g>
      <!-- Subtle workshop dust/grease smudge on cheek -->
      <ellipse cx="24.5" cy="36.2" rx="2.5" ry="1.15" transform="rotate(-12 24.5 36.2)" fill="#57534e" opacity="0.4"/>
      <!-- Forehead work lines -->
      <path d="M25 24.5 Q32 23.6 39 24.5" stroke="#9a6440" stroke-width="0.95" fill="none" opacity="0.55"/>
      <!-- Thick furrowed eyebrows -->
      <path d="M22.5 27.6 Q26.5 25.8 30 27.4" stroke="#292524" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <path d="M41.5 27.6 Q37.5 25.8 34 27.4" stroke="#292524" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <!-- Tired-but-sharp eyes + under-eye creases -->
      <ellipse cx="26.5" cy="30.5" rx="2.2" ry="1.55" fill="#ffffff"/>
      <circle cx="26.7" cy="30.5" r="1.15" fill="#1c1917"/>
      <ellipse cx="37.5" cy="30.5" rx="2.2" ry="1.55" fill="#ffffff"/>
      <circle cx="37.3" cy="30.5" r="1.15" fill="#1c1917"/>
      <path d="M24 32.8 Q26.5 33.7 29 32.7" stroke="#8c5838" stroke-width="0.95" fill="none" opacity="0.65"/>
      <path d="M35 32.7 Q37.5 33.7 40 32.8" stroke="#8c5838" stroke-width="0.95" fill="none" opacity="0.65"/>
      <!-- Strong nose -->
      <path d="M32 29 L31 35.2 Q32.5 36.4 34 35.2" stroke="#9a6440" stroke-width="1.35" stroke-linecap="round" fill="none"/>
      <!-- Rugged salt-and-pepper mustache -->
      <path d="M25.6 39.2 C27.8 36.8 30.8 37.2 32 38 C33.2 37.2 36.2 36.8 38.4 39.2 C36.5 40.3 33.8 39.7 32 39.3 C30.2 39.7 27.5 40.3 25.6 39.2 Z" fill="#292524"/>
      <path d="M28 38.6 L29.5 38.4 M34.5 38.4 L36 38.6" stroke="#a8a29e" stroke-width="0.7" opacity="0.65"/>
      <!-- Determined slight half-smirk -->
      <path d="M28.5 41.8 Q32.5 42.9 36.2 41.2" stroke="#5c2d16" stroke-width="1.4" stroke-linecap="round" fill="none"/>
      <!-- Worn workman baseball cap -->
      <path d="M17.5 22.5 C18 13.5 24 9.5 32 9.5 C40 9.5 46 13.5 46.5 22.5 Z" fill="url(#${uid}Cap)"/>
      <!-- Cap worn amber patch -->
      <rect x="28.5" y="13.5" width="7" height="4.5" rx="1.2" fill="#d97706" opacity="0.92"/>
      <path d="M30.5 15.8 L33.5 15.8" stroke="#1c1917" stroke-width="1.2" stroke-linecap="round"/>
      <!-- Curved cap brim -->
      <path d="M15.5 23.2 Q32 18.8 49.5 23.2 Q47 26.2 32 24.4 Q17.5 25.8 15.5 23.2 Z" fill="#1e293b" stroke="#0f172a" stroke-width="0.9"/>
    </svg>`;
  }

  // ==================== HELPERS & I18N ====================
  function isEn() {
    return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
  }

  function esc(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function escA(str) {
    if (typeof escapeAttr === 'function') return escapeAttr(str);
    return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getDefaultName() {
    return isEn() ? 'Boris' : 'בוריס';
  }

  function getAssistantName() {
    try {
      const saved = (typeof orgStorageGet === 'function')
        ? orgStorageGet(NAME_STORAGE_KEY)
        : localStorage.getItem(NAME_STORAGE_KEY);
      if (saved && String(saved).trim()) return String(saved).trim();
    } catch (e) {}
    return getDefaultName();
  }

  function saveAssistantName(newName) {
    const clean = String(newName || '').trim().slice(0, 24);
    try {
      if (typeof orgStorageSet === 'function') {
        if (clean) orgStorageSet(NAME_STORAGE_KEY, clean);
        else if (typeof orgStorageRemove === 'function') orgStorageRemove(NAME_STORAGE_KEY);
      } else {
        if (clean) localStorage.setItem(NAME_STORAGE_KEY, clean);
        else localStorage.removeItem(NAME_STORAGE_KEY);
      }
    } catch (e) {}
    try {
      if (typeof hasCloudBackend === 'function' && hasCloudBackend() && typeof isManagerMode === 'function' && isManagerMode() && typeof sb !== 'undefined' && sb) {
        const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : 'default';
        sb.from('app_config').upsert([{
          organization_id: orgId,
          key: 'boris_name',
          value: clean || getDefaultName(),
          updated_at: new Date().toISOString()
        }], { onConflict: 'organization_id,key' }).then(() => {}).catch(() => {});
      }
    } catch (e) {}
    refreshUi();
  }

  async function pullCustomNameFromCloud() {
    try {
      if (typeof hasCloudBackend === 'function' && hasCloudBackend() && typeof sb !== 'undefined' && sb) {
        const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : 'default';
        const { data, error } = await sb.from('app_config')
          .select('value')
          .eq('organization_id', orgId)
          .eq('key', 'boris_name')
          .maybeSingle();
        if (!error && data && data.value && String(data.value).trim()) {
          if (typeof orgStorageSet === 'function') {
            orgStorageSet(NAME_STORAGE_KEY, String(data.value).trim());
          }
          refreshUi();
        }
      }
    } catch (e) {}
  }

  function getCommandHistory() {
    try {
      const raw = (typeof orgStorageGet === 'function')
        ? orgStorageGet(HISTORY_STORAGE_KEY)
        : localStorage.getItem(HISTORY_STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function pushCommandHistory(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    const prev = getCommandHistory().filter(x => x !== clean);
    prev.unshift(clean);
    const next = prev.slice(0, MAX_HISTORY);
    try {
      if (typeof orgStorageSet === 'function') orgStorageSet(HISTORY_STORAGE_KEY, JSON.stringify(next));
      else localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {}
  }

  function getCurrentRoleKey() {
    if (typeof editMode === 'undefined') return 'manager';
    if (editMode === 'manager') return 'manager';
    if (editMode === 'teacher') return 'teacher';
    return 'tech';
  }

  function getRoleBadgeInfo() {
    const role = getCurrentRoleKey();
    const en = isEn();
    if (role === 'manager') {
      return {
        key: 'manager',
        icon: '👔',
        label: en ? 'Area Manager' : (typeof moLbl === 'function' ? moLbl('manager', 'מנהל אזור') : 'מנהל אזור'),
        cls: 'bg-amber-400/20 text-amber-200 border-amber-400/40'
      };
    }
    if (role === 'teacher') {
      return {
        key: 'teacher',
        icon: '📋',
        label: en ? 'Site Contact' : (typeof moLbl === 'function' ? moLbl('requester', 'אחראית מבנה') : 'אחראית מבנה'),
        cls: 'bg-sky-400/20 text-sky-100 border-sky-300/40'
      };
    }
    return {
      key: 'tech',
      icon: '🛠️',
      label: en ? 'Field Tech' : (typeof moLbl === 'function' ? moLbl('worker', 'איש שטח') : 'איש שטח'),
      cls: 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40'
    };
  }

  function isPremiumAllowed() {
    if (window.BillingEngine && typeof window.BillingEngine.hasFeature === 'function') {
      return window.BillingEngine.hasFeature('boris_assistant');
    }
    return false;
  }

  function canAccessBoris(promptUpgrade = true) {
    if (window.BillingEngine && typeof window.BillingEngine.canUseFeature === 'function') {
      return window.BillingEngine.canUseFeature('boris_assistant', promptUpgrade);
    }
    return false;
  }

  // ==================== FUZZY TEXT & HEBREW NORMALIZATION ENGINE ====================
  function normText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g, '')
      .replace(/[\u0591-\u05C7]/g, '')
      .replace(/["'״׳`´\u2018-\u201F.,!?;:()\[\]{}]/g, ' ')
      .replace(/[-–—_/\\|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normHeFinals(s) {
    return String(s || '')
      .replace(/ך/g, 'כ')
      .replace(/ם/g, 'מ')
      .replace(/ן/g, 'נ')
      .replace(/ף/g, 'פ')
      .replace(/ץ/g, 'צ');
  }

  function normForMatch(s) {
    return normHeFinals(normText(s));
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const al = a.length, bl = b.length;
    if (!al) return bl;
    if (!bl) return al;
    if (Math.abs(al - bl) > 2) return 3;
    const prev = new Array(bl + 1);
    const curr = new Array(bl + 1);
    for (let j = 0; j <= bl; j++) prev[j] = j;
    for (let i = 1; i <= al; i++) {
      curr[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= bl; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= bl; j++) prev[j] = curr[j];
    }
    return prev[bl];
  }

  function stripHePrefix(word) {
    const out = [word];
    if (word.length >= 3 && /^[הבלמוכש]/.test(word)) {
      const s1 = word.slice(1);
      out.push(s1);
      if (s1.length >= 3 && /^[הבלמ]/.test(s1)) {
        out.push(s1.slice(1));
      }
    }
    return out;
  }

  function fuzzyTokenMatch(queryTok, targetTok) {
    if (!queryTok || !targetTok) return 0;
    const qVars = stripHePrefix(queryTok);
    const tVars = stripHePrefix(targetTok);
    for (let i = 0; i < qVars.length; i++) {
      for (let j = 0; j < tVars.length; j++) {
        const q = qVars[i];
        const t = tVars[j];
        if (!q || !t) continue;
        if (q === t) return 1.0;
        if (q.length >= 3 && t.length >= 3 && (t.startsWith(q) || q.startsWith(t))) return 0.9;
        if (q.length >= 4 && t.length >= 4) {
          const dist = levenshtein(q, t);
          if (dist === 1) return 0.85;
          if (dist === 2 && Math.max(q.length, t.length) >= 6) return 0.72;
        }
      }
    }
    return 0;
  }

  function hasAnyPhrase(normStr, finStr, phrases) {
    for (let i = 0; i < phrases.length; i++) {
      const p = phrases[i];
      if (!p) continue;
      if (normStr.includes(p)) return true;
      const pf = normHeFinals(p);
      if (finStr.includes(pf)) return true;
    }
    return false;
  }

  function getSiteTitle(g) {
    if (!g) return '';
    if (typeof gardenDisplayTitle === 'function') return gardenDisplayTitle(g);
    return String(g.name || '').trim();
  }

  const GENERIC_SITE_WORDS = new Set([
    'גנ', 'גני', 'מעונ', 'מעונות', 'מוסד', 'מרכז', 'יומ', 'בית', 'ספר', 'רחוב', 'ברחוב', 'שכונת', 'אזור', 'מבנה', 'אתר', 'סניפ', 'בניינ', 'מתחמ', 'כל', 'הכל'
  ]);
  const HE_STOP_2 = new Set([
    'של', 'את', 'על', 'אל', 'או', 'עמ', 'גמ', 'רק', 'לא', 'כנ', 'יש', 'אי', 'פה', 'שמ', 'זה', 'זו', 'הנ', 'המ', 'לי', 'לו', 'לה', 'בו', 'בה', 'מנ', 'בנ', 'לכ', 'מה', 'מי'
  ]);

  function getAllSitesPool() {
    if (typeof gardensList !== 'undefined' && Array.isArray(gardensList)) return gardensList;
    return [];
  }

  function scoreSiteAgainstTokens(g, clauseTokens) {
    if (!g || !clauseTokens.length) return { garden: g, score: 0, matchedIndices: [] };
    const titleStr = normForMatch(getSiteTitle(g));
    const townStr = normForMatch(g.town || '');
    const addrStr = normForMatch(g.address || '');

    const titleTokens = titleStr.split(' ').filter(Boolean);
    const townTokens = (townStr && townStr !== 'כללי' && townStr !== 'ללא יישוב') ? townStr.split(' ').filter(Boolean) : [];
    const addrTokens = addrStr.split(' ').filter(w => w.length >= 2 && w !== 'רחוב' && w !== 'רח');

    let score = 0;
    const matchedIndices = new Set();
    let titleHits = 0;
    let nonGenericTitleHits = 0;
    let nonGenericAddrHits = 0;

    titleTokens.forEach(tt => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, tt);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.75 && bestIdx >= 0) {
        titleHits++;
        matchedIndices.add(bestIdx);
        const isGeneric = GENERIC_SITE_WORDS.has(tt) || tt.length < 2 || (tt.length === 2 && HE_STOP_2.has(tt));
        if (!isGeneric) {
          nonGenericTitleHits++;
          score += Math.round(bestSim * 45);
        } else {
          score += Math.round(bestSim * 14);
        }
      }
    });

    if (titleTokens.length > 0 && titleHits === titleTokens.length && nonGenericTitleHits > 0) {
      score += 45;
    }

    addrTokens.forEach(at => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, at);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.8 && bestIdx >= 0) {
        matchedIndices.add(bestIdx);
        const isNum = /^\d+$/.test(at);
        if (!isNum && !GENERIC_SITE_WORDS.has(at) && at.length >= 3) {
          nonGenericAddrHits++;
          score += Math.round(bestSim * 42);
        } else if (isNum && nonGenericAddrHits > 0) {
          score += 12;
        }
      }
    });

    townTokens.forEach(wt => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, wt);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.82 && bestIdx >= 0) {
        matchedIndices.add(bestIdx);
        score += Math.round(bestSim * 24);
      }
    });

    const hasDistinctiveMatch = (nonGenericTitleHits > 0) || (nonGenericAddrHits > 0) || (titleTokens.length === 1 && titleHits === 1 && titleTokens[0].length >= 2);
    if (!hasDistinctiveMatch) {
      score = 0;
    }

    const fullClause = clauseTokens.join(' ');
    if (titleStr.length >= 3 && fullClause.includes(titleStr)) {
      score += 35;
    }

    return { garden: g, score, matchedIndices: Array.from(matchedIndices) };
  }

  function findBestSiteInText(rawText, sitesPool = null) {
    const pool = sitesPool || getAllSitesPool();
    if (!pool.length) return null;
    const tokens = normForMatch(rawText).split(' ').filter(Boolean);
    if (!tokens.length) return null;

    let best = null;
    for (let i = 0; i < pool.length; i++) {
      const res = scoreSiteAgainstTokens(pool[i], tokens);
      if (res.score >= 42 && (!best || res.score > best.score)) {
        best = res;
      }
    }
    return best;
  }

  function findRegionOrTownInText(rawText) {
    const norm = normForMatch(rawText);
    const tokens = norm.split(' ').filter(Boolean);
    if (!tokens.length) return { region: '', town: '' };

    const allRegions = (typeof getAllRegions === 'function') ? getAllRegions() : [];
    for (let i = 0; i < allRegions.length; i++) {
      const r = String(allRegions[i] || '').trim();
      const rn = normForMatch(r);
      if (!rn || rn.length < 2) continue;
      if (norm.includes(rn) || tokens.some(t => fuzzyTokenMatch(t, rn) >= 0.85)) {
        return { region: r, town: '' };
      }
    }

    const allTowns = (typeof getTownsForRegion === 'function')
      ? getTownsForRegion('ALL').filter(t => t && t !== 'כללי' && t !== 'ללא יישוב')
      : [];
    const sortedTowns = allTowns.slice().sort((a, b) => b.length - a.length);
    for (let i = 0; i < sortedTowns.length; i++) {
      const tw = String(sortedTowns[i] || '').trim();
      const tn = normForMatch(tw);
      if (!tn || tn.length < 2) continue;
      if (norm.includes(tn)) {
        return { region: '', town: tw };
      }
      if (!tn.includes(' ') && tokens.some(t => fuzzyTokenMatch(t, tn) >= 0.85)) {
        return { region: '', town: tw };
      }
    }

    return { region: '', town: '' };
  }

  function findMultipleSitesInText(rawText, sitesPool = null) {
    const pool = sitesPool || getAllSitesPool();
    if (!pool.length) return [];

    const cleaned = String(rawText || '')
      .replace(/\s+וגם\s+/g, ' | ')
      .replace(/\s+ו(?=[א-ת]{2,})/g, ' | ')
      .replace(/\s+and\s+/gi, ' | ')
      .replace(/[,+]/g, ' | ');

    const segments = cleaned.split('|').map(s => s.trim()).filter(s => s.length >= 2);
    const found = [];
    const seenIds = new Set();

    segments.forEach(seg => {
      const hit = findBestSiteInText(seg, pool);
      if (hit && hit.garden && !seenIds.has(hit.garden.id)) {
        seenIds.add(hit.garden.id);
        found.push(hit.garden);
      }
    });

    if (!found.length) {
      const whole = findBestSiteInText(rawText, pool);
      if (whole && whole.garden) found.push(whole.garden);
    }

    return found;
  }

  // ==================== DATE & TIME PARSERS ====================
  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isoDateFromTimestamp(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return toIsoDate(d);
  }

  function extractTargetDateFromText(rawText) {
    const norm = normText(rawText);
    const now = new Date();
    now.setHours(12, 0, 0, 0);

    if (/(?:^|\s)(?:מחרתיים|למחרתיים|בעוד יומיים|עוד יומיים|day after tomorrow)(?:\s|$)/.test(norm)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 2);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? 'In 2 Days' : 'מחרתיים' };
    }

    const inDaysMatch = norm.match(/(?:בעוד|עוד|בתוך)\s+(3|4|5|6|7|שלושה|שלוש|ארבעה|ארבע|חמישה|חמש)\s+ימים/);
    if (inDaysMatch) {
      const wordToNum = { 'שלושה': 3, 'שלוש': 3, 'ארבעה': 4, 'ארבע': 4, 'חמישה': 5, 'חמש': 5 };
      const offset = wordToNum[inDaysMatch[1]] || parseInt(inDaysMatch[1], 10) || 3;
      const d = new Date(now);
      d.setDate(d.getDate() + offset);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? `In ${offset} days` : `בעוד ${offset} ימים` };
    }

    if (/(?:^|\s)(?:מחר|למחר|מחר בבוקר|tomorrow)(?:\s|$)/.test(norm)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? 'Tomorrow' : 'מחר' };
    }

    if (/(?:^|\s)(?:היום|להיום|עכשיו|today)(?:\s|$)/.test(norm)) {
      return { mode: 'route', dateIso: toIsoDate(now), label: isEn() ? 'Today' : 'היום' };
    }

    const dayPatterns = [
      { dow: 0, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(ראשון|sunday)(?:\s|$)/, he: 'יום ראשון', en: 'Sunday' },
      { dow: 1, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(שני|monday)(?:\s|$)/, he: 'יום שני', en: 'Monday' },
      { dow: 2, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(שלישי|tuesday)(?:\s|$)/, he: 'יום שלישי', en: 'Tuesday' },
      { dow: 3, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(רביעי|wednesday)(?:\s|$)/, he: 'יום רביעי', en: 'Wednesday' },
      { dow: 4, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(חמישי|thursday)(?:\s|$)/, he: 'יום חמישי', en: 'Thursday' },
      { dow: 5, rx: /(?:^|\s)(?:ליום |ביום |יום |ל|ב)?(שישי|friday)(?:\s|$)/, he: 'יום שישי', en: 'Friday' }
    ];

    for (let i = 0; i < dayPatterns.length; i++) {
      const dp = dayPatterns[i];
      if (!dp.rx.test(norm) && !(i === 0 && /(?:^|\s)יום א(?:\s|$)/.test(norm))) continue;
      const d = new Date(now);
      let diff = (dp.dow - d.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      d.setDate(d.getDate() + diff);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? dp.en : dp.he };
    }

    if (/(?:שבוע הבא|בתחילת שבוע|next week)/.test(norm)) {
      const d = new Date(now);
      let diff = (0 - d.getDay() + 7) % 7;
      if (diff === 0) diff = 7;
      d.setDate(d.getDate() + diff);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? 'Next Week' : 'תחילת שבוע הבא' };
    }

    return { mode: 'route', dateIso: toIsoDate(now), label: isEn() ? 'Today' : 'היום' };
  }

  function extractTimeWindowFromText(rawText) {
    const norm = normText(rawText);
    const clockMatch = String(rawText || '').match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (clockMatch) return `${clockMatch[1].padStart(2, '0')}:${clockMatch[2]}`;
    const heClock = norm.match(/(?:בשעה|שעה|ב)\s*(\d{1,2})\s*(?:וחצי|ו30)/);
    if (heClock) return `${heClock[1].padStart(2, '0')}:30`;
    const heHour = norm.match(/(?:בשעה|שעה)\s*(\d{1,2})\b/);
    if (heHour) return `${heHour[1].padStart(2, '0')}:00`;
    if (/(?:בבוקר|בוקר|morning)/.test(norm)) return isEn() ? 'Morning' : 'בוקר';
    if (/(?:בצהריים|צהריים|noon|midday)/.test(norm)) return isEn() ? 'Noon' : 'צהריים';
    if (/(?:אחהצ|אחרי הצהריים|afternoon)/.test(norm)) return isEn() ? 'Afternoon' : 'אחה״צ';
    return '';
  }

  function extractReportDateScope(rawText) {
    const norm = normText(rawText);
    const fin = normHeFinals(norm);
    if (hasAnyPhrase(norm, fin, ['היום', 'מהיום', 'להיום', 'של היום', 'סוף יום', 'סיכום יום', 'דוח יומי', 'today', 'daily'])) {
      return 'today';
    }
    if (hasAnyPhrase(norm, fin, ['אתמול', 'מאתמול', 'של אתמול', 'yesterday'])) {
      return 'yesterday';
    }
    if (hasAnyPhrase(norm, fin, ['השבוע', 'בשבוע', 'שבוע אחרון', 'שבועיים', 'דוח שבועי', 'סיכום שבוע', '7 ימים', 'this week', 'weekly', 'last week'])) {
      return 'week';
    }
    if (hasAnyPhrase(norm, fin, ['החודש', 'בחודש', 'חודש אחרון', 'דוח חודשי', 'סיכום חודש', '30 ימים', 'this month', 'monthly'])) {
      return 'month';
    }
    return 'all';
  }

  // ==================== EXPANSIVE VOCABULARY, CONVERSATION & SMART INTENT ENGINE ====================
  const MAINTENANCE_VOCAB = [
    // Plumbing & Water
    'נזילה', 'נוזל', 'נוזלת', 'מטפטף', 'מטפטפת', 'טפטוף', 'דולף', 'דולפת', 'ברז', 'ברז ניל', 'סיפון',
    'ניאגרה', 'אסלה', 'שירותים', 'מושב אסלה', 'מצוף', 'כיור', 'סתימה', 'סתום', 'סתומה', 'ביוב', 'ניקוז',
    'צינור', 'פיצוץ', 'דוד', 'דוד שמש', 'מים חמים', 'מים קרים', 'אין מים', 'תמי 4', 'תמי ארבע', 'בר מים',
    'קולר', 'פילטר מים', 'רטיבות', 'הצפה', 'לחץ מים', 'משאבה', 'שעון מים', 'שסתום', 'מגוף', 'צינורית',
    // Electrical & Lighting
    'קצר', 'מקצר', 'פחת', 'ממסר פחת', 'פקק', 'קופץ הפקק', 'קופץ הפחת', 'לוח חשמל', 'חשמל', 'אין חשמל',
    'מפסק', 'מתג', 'שקע', 'תקע', 'נורה', 'נורות', 'פלורסנט', 'לד', 'פאנל לד', 'פרוזקטור', 'תאורה',
    'תאורת חירום', 'אינטרקום', 'קודן', 'פעמון', 'זמזם', 'מאוורר', 'ונטה', 'כבל', 'חוט חשוף', 'הארקה',
    'טיימר', 'שעון שבת', 'גוף תאורה', 'שנאי', 'מצלמה', 'מצלמות', 'חיישן',
    // HVAC / AC
    'מזגן', 'מזגנים', 'שלט מזגן', 'גז מזגן', 'ניקוז מזגן', 'פילטר מזגן', 'עיבוי', 'לא מקרר', 'לא מחמם',
    'מדחס', 'מנוע מזגן', 'תריס מזגן', 'רשת מזגן', 'מיזוג',
    // Gardening, Yard & Playgrounds
    'מפוח', 'לעשות מפוח', 'עלים', 'גיזום', 'לגזום', 'כיסוח', 'לכסח', 'עשבייה', 'עשבים', 'עשב', 'דשא',
    'דשא סינטטי', 'השקיה', 'טפטפות', 'ממטרה', 'ברז גינה', 'ענפים', 'ענף', 'עץ', 'גדר', 'שער', 'שער חשמלי',
    'הצללה', 'רשת צל', 'סככה', 'פרגולה', 'ארגז חול', 'חול', 'מתקן', 'מתקנים', 'נדנדה', 'מגלשה', 'פינוי',
    'גזם', 'ניקיון חצר', 'חצר', 'אבנים משתלבות', 'ריצוף חצר', 'מדשאה', 'ספסל חצר', 'מחסן', 'גגון',
    // Carpentry, Doors, Windows & Aluminum
    'דלת', 'דלתות', 'ידית', 'ידיות', 'מנעול', 'צילינדר', 'מפתח', 'משקוף', 'ציר', 'צירים', 'מחזיר דלת',
    'מגן אצבעות', 'חלון', 'חלונות', 'תריס', 'תריסים', 'רשת יתושים', 'רשת', 'זכוכית', 'שמשה', 'סדק',
    'ארון', 'ארונות', 'מגירה', 'מדף', 'מדפים', 'שולחן', 'כיסא', 'כיסאות', 'ספסל', 'לוח מודעות', 'פרגוד',
    'פנל', 'דלת ממד', 'דלת הזזה', 'מסילה', 'מגנט לדלת', 'מעצור דלת', 'שלט לדלת', 'בריח',
    // Metalwork, Construction, Painting & Waterproofing
    'ריתוך', 'לרתך', 'ברזל', 'פרופיל', 'מעקה', 'סורג', 'סורגים', 'גג', 'איטום', 'לאטום', 'זפת', 'מרזב',
    'גבס', 'קיר גבס', 'קיר', 'טיח', 'צבע', 'צביעה', 'לצבוע', 'שפכטל', 'קילוף', 'מתקלף', 'עובש', 'ריצוף',
    'בלטה', 'אריח', 'קרמיקה', 'רובה', 'סיליקון', 'מדרגה', 'בטון', 'בור', 'שקע ברצפה', 'טיח מתפורר',
    // Safety, Kitchen & General Fixtures
    'מטף', 'גלאי עשן', 'שילוט', 'פינה חדה', 'בורג בולט', 'בורג', 'ברגים', 'סכנה', 'מפגע', 'בטיחות',
    'מקרר', 'תנור', 'מדיח', 'כיריים', 'קומקום', 'מיקרוגל', 'מתקן נייר', 'דיספנסר', 'סבון', 'מראה',
    'מתלה', 'מתלים', 'קולב', 'שעון קיר', 'מגבת', 'פח', 'מכסה',
    // Fault & Action Words
    'תקלה', 'בעיה', 'ליקוי', 'שבור', 'שבורה', 'נשבר', 'נשברה', 'תקול', 'תקולה', 'מקולקל', 'מקולקלת',
    'לא עובד', 'לא עובדת', 'לא נדלק', 'לא נדלקת', 'לא נפתח', 'לא נפתחת', 'לא נסגר', 'לא נסגרת',
    'לא ננעל', 'לא ננעלת', 'רופף', 'רופפת', 'מתנדנד', 'מתנדנדת', 'קרוע', 'קרועה', 'נקרע', 'נקרעה',
    'חלודה', 'חלוד', 'נפל', 'נפלה', 'נתקע', 'נתקעה', 'התפרק', 'התפרקה', 'יצא מהמקום', 'חורק', 'חורקת',
    'נשרף', 'נשרפה', 'הלך', 'הלכה', 'חסר', 'חסרה', 'לתקן', 'תיקון', 'להחליף', 'החלפה', 'להתקין',
    'התקנה', 'לסדר', 'לחזק', 'חיזוק', 'לקבע', 'קיבוע', 'לשמן', 'שימון', 'לכוון', 'כיוון', 'לנקות',
    'ניקוי', 'לבדוק', 'בדיקה', 'לפרק', 'פירוק', 'להרכיב', 'הרכבה', 'לתלות', 'תלייה', 'לקדוח',
    // English maintenance terms
    'leak', 'faucet', 'sink', 'toilet', 'clog', 'pipe', 'ac', 'hvac', 'light', 'bulb', 'outlet', 'breaker',
    'door', 'lock', 'hinge', 'window', 'fence', 'gate', 'blower', 'leaf', 'trim', 'paint', 'weld', 'broken', 'fix', 'replace', 'install'
  ];

  function stripWakeWordAndFillers(rawText) {
    let s = String(rawText || '').trim();
    const customName = getAssistantName();
    const wakeNames = Array.from(new Set([customName, 'בוריס', 'boris'].map(x => String(x || '').trim()).filter(Boolean)));
    const escapedNames = wakeNames.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

    if (escapedNames) {
      const wakeRx = new RegExp(`^(?:(?:היי|הי|שלום|אהלן|תקשיב|תשמע|שמע|תגיד|אחי|גבר|חבר|נו|יאללה|hey|hi|ok|okay|yo)\\s+)?(?:${escapedNames})[,!:\\s\\-–?]*`, 'i');
      s = s.replace(wakeRx, '').trim();
    }
    for (let pass = 0; pass < 3; pass++) {
      s = s.replace(/^(?:בבקשה|תקשיב|תשמע|שמע|תגיד|תגיד לי|אחי|גבר|חבר|תעשה טובה|תעשה לי טובה|אם אפשר|אפשר|תוכל|יכול|צריך ש|אני צריך ש|רציתי ש|בא לי ש|please|can you|could you)[,!:\s\-–]+/i, '').trim();
    }
    return s;
  }

  function detectConversationalOrUtility(rawOriginal, cleanedText) {
    const rawLow = normText(rawOriginal);
    const low = normText(cleanedText || rawOriginal);
    const fin = normHeFinals(low);
    const words = low.split(' ').filter(Boolean);

    // If it clearly contains operational nouns/sites + task, don't hijack as small-talk
    const hasOperationalNoun = hasAnyPhrase(low, fin, [
      'קריאה', 'קריאות', 'תקלה', 'תקלות', 'משימה', 'משימות', 'ליקויים', 'דוח', 'דו ח', 'סיכום', 'מרוכז',
      'סבב', 'סיבוב', 'מסלול', 'לוז', 'לו ז', 'קניות', 'לקנות', 'ticket', 'report', 'route', 'schedule', 'shopping'
    ]);

    // 1. Voice Control Commands (Mute / Unmute / Coffee / Close)
    if (hasAnyPhrase(low, fin, [
      'תשתוק', 'שתוק', 'שקט', 'תהיה בשקט', 'תפסיק לדבר', 'די לחפור', 'אל תדבר', 'תכבה קול', 'כבה קול', 'השתק', 'בלי קול',
      'mute', 'shut up', 'be quiet', 'stop talking'
    ]) && words.length <= 6) {
      return { intent: 'voice_control', action: 'mute' };
    }
    if (hasAnyPhrase(low, fin, [
      'תחזיר קול', 'הפעל קול', 'תפעיל קול', 'תפתח קול', 'תדבר', 'דבר אלי', 'דבר איתי', 'unmute', 'turn on voice'
    ]) && words.length <= 5) {
      return { intent: 'voice_control', action: 'unmute' };
    }
    if (hasAnyPhrase(low, fin, [
      'קח קפה', 'קפה שחור', 'תשתה קפה', 'בא לך קפה', 'תביא קפה', 'קח אספרסו', 'תתעורר', 'תתאפס', 'give coffee', 'black coffee', 'wake up'
    ]) && !hasOperationalNoun) {
      return { intent: 'voice_control', action: 'coffee' };
    }

    // 2. Direct App Navigation Commands (only when no site/task to add)
    if (words.length <= 6 && /(?:תפתח|פתח|תראה לי|תראה|כנס ל|עבור ל|open|show)/.test(low) && !/(?:קריאה|תקלה|משימה|ליקוי|דוח|סיכום)/.test(low)) {
      if (hasAnyPhrase(low, fin, ['הסבב', 'סבב', 'מסלול', 'route'])) return { intent: 'nav_action', target: 'route' };
      if (hasAnyPhrase(low, fin, ['קניות', 'הצטיידות', 'shopping'])) return { intent: 'nav_action', target: 'shopping' };
      if (hasAnyPhrase(low, fin, ['לוז', 'לו ז', 'יומן', 'schedule'])) return { intent: 'nav_action', target: 'schedule' };
      if (hasAnyPhrase(low, fin, ['מפה', 'המפה', 'map'])) return { intent: 'nav_action', target: 'map' };
      if (hasAnyPhrase(low, fin, ['אתרים', 'גנים', 'מבנים', 'sites'])) return { intent: 'nav_action', target: 'sites' };
    }

    // 3. Live Field Status Queries (counts / quick overview — NOT asking to build a sendable report)
    const asksForSendableReport = hasAnyPhrase(low, fin, ['דוח', 'דוחות', 'דו ח', 'מרוכז', 'מרוכזת', 'לשליחה', 'וואטסאפ', 'תעלה', 'תכין', 'תוציא', 'תפיק', 'כרטיס', 'שלח', 'תשלח', 'report', 'send']);
    if (!asksForSendableReport) {
      if (hasAnyPhrase(low, fin, [
        'כמה קריאות פתוחות', 'כמה פתוחות', 'כמה תקלות פתוחות', 'כמה משימות פתוחות', 'כמה עבודה יש', 'כמה עבודה נשאר',
        'כמה נשאר', 'מה המצב היום', 'מה המצב בשטח', 'תמונת מצב', 'יש הרבה עבודה', 'כמה דחופות', 'יש משהו דחוף', 'מה דחוף',
        'מה יש בסבב', 'כמה תחנות בסבב', 'מה יש בקניות', 'מה צריך לקנות', 'מה יש בלוז', 'מה הלוז', 'כמה אתרים יש',
        'how many open', 'whats urgent', 'what is urgent', 'status today', 'how much work'
      ])) {
        let topic = 'overview';
        if (hasAnyPhrase(low, fin, ['דחוף', 'דחופות', 'urgent'])) topic = 'urgent';
        else if (hasAnyPhrase(low, fin, ['סבב', 'מסלול', 'תחנות', 'route'])) topic = 'route';
        else if (hasAnyPhrase(low, fin, ['קניות', 'לקנות', 'הצטיידות', 'shopping'])) topic = 'shopping';
        else if (hasAnyPhrase(low, fin, ['לוז', 'לו ז', 'schedule'])) topic = 'schedule';
        return { intent: 'status_query', topic };
      }

      // Local Question-vs-Command Gate: site-specific factual questions ("יש נזילה פתוחה בגן תות?", "מה פתוח בגן אגס?", "המפוח בגן תות כבר טופל?", "מי מטפל בגן תות?")
      const hasCommandImperative = /^(?:תפתח|פתח|תוסיף|הוסף|תרשום|רשום|תכניס|הכנס|תשים|שים|תסגור|סגור|תסמן|סמן|תשבץ|שבץ|תתזמן|תזמן|תזמין|תקנה|open|add|create|close|mark|schedule|buy)(?:\s|$)/.test(low);
      const isExplicitQuestion = String(rawOriginal || '').includes('?') ||
        /^(?:האם|מה|כמה|מי|איפה|מתי|האם יש|יש|כבר|עדיין|נשאר|נשארו|תבדוק|בדוק|is there|are there|what is|whats|did|has|who|where|how many)(?:\s|$)/.test(low) ||
        /(?:כבר טופל|כבר טופלה|כבר נסגר|כבר נסגרה|עדיין פתוח|עדיין פתוחה|פתוחה ב|פתוח ב|מטפל ב|אחראי על|already fixed|still open)/.test(low);

      if (!hasCommandImperative && isExplicitQuestion) {
        const siteHit = findBestSiteInText(cleanedText || rawOriginal);
        if (siteHit && siteHit.garden) {
          return { intent: 'answer_question_local', garden: siteHit.garden, rawQuery: cleanedText || rawOriginal };
        }
      }
    }

    // 4. Hearing / Presence Check ("אתה שומע אותי?", "אתה שם?", "שומע?", "הלו?", "בדיקה")
    if (hasAnyPhrase(low, fin, [
      'אתה שומע', 'שומע אותי', 'שומע', 'אתה ער', 'ער', 'אתה שם', 'אתה פה', 'אתה איתי', 'אתה מקשיב', 'מקשיב לי',
      'אתה עובד', 'אתה חי', 'הלו', 'בדיקה', 'בדיקת מיקרופון', 'טסט', 'אחד שתיים', '1 2',
      'can you hear me', 'do you hear me', 'are you there', 'are you awake', 'hello', 'testing', 'test'
    ]) && words.length <= 6 && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'hear_check' };
    }

    // 5. Help / Capabilities
    if (hasAnyPhrase(low, fin, [
      'מה אתה יודע', 'מה אפשר להגיד', 'מה הפקודות', 'איך עובדים איתך', 'איך אתה עובד', 'תעזור לי', 'עזרה',
      'מה אתה עושה', 'מה תפקידך', 'what can you do', 'help', 'commands'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'help' };
    }

    // 6. Who are you / Identity
    if (hasAnyPhrase(low, fin, [
      'מי אתה', 'איך קוראים לך', 'מה השם שלך', 'מה שמך', 'בן כמה אתה', 'מאיפה אתה', 'ספר על עצמך',
      'who are you', 'what is your name', 'whats your name'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'who_are_you' };
    }

    // 7. Time / Date check
    if (hasAnyPhrase(low, fin, [
      'מה השעה', 'איזו שעה', 'כמה השעה', 'איזה יום היום', 'איזה יום', 'מה התאריך', 'what time', 'what day', 'what date'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'time_date' };
    }

    // 8. Jokes
    if (hasAnyPhrase(low, fin, ['בדיחה', 'תצחיק אותי', 'ספר בדיחה', 'tell me a joke', 'joke'])) {
      return { intent: 'chat', topic: 'joke' };
    }

    // 9. Tired / Tough Day / Life Grumble ("חיים שחורים", "אתה עייף?", "איך הגב?")
    if (hasAnyPhrase(low, fin, [
      'אתה עייף', 'למה אתה עייף', 'עייף', 'קשה לך', 'אין לך כוח', 'לך לישון', 'תנוח', 'איך הגב', 'כואב לך',
      'חיים שחורים', 'יום קשה', 'עבודה קשה', 'אין לי כוח', 'נמאס לי', 'נשבר לי', 'שחוק', 'גמור', 'מת מעייפות',
      'are you tired', 'hard day', 'exhausted', 'no energy'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'tired_talk' };
    }

    // 10. Venting / Frustration Empathy
    if (hasAnyPhrase(low, fin, [
      'משגעים אותי', 'כולם חופרים', 'עצבים', 'סיוט', 'בא לי לברוח', 'אין שקט', 'לא נותנים לעבוד', 'הורגים אותי'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'vent_empathy' };
    }

    // 11. Teasing / Insults
    if (hasAnyPhrase(low, fin, [
      'עצלן', 'יא עצלן', 'נו כבר', 'יא זקן', 'חופר', 'מטומטם', 'דביל', 'טמבל', 'לא מבין כלום', 'lazy', 'stupid'
    ]) && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'tease' };
    }

    // 12. Thanks / Praise / Slang ("פיפיקוקו", "תודה", "אלוף", "תותח")
    if (hasAnyPhrase(low, fin, [
      'תודה', 'תודה רבה', 'תודה אחי', 'אלוף', 'מלך', 'תותח', 'כל הכבוד', 'יפה מאוד', 'אין עליך', 'פיפיקוקו',
      'סבבה', 'מעולה', 'אחלה', 'מצוין', 'יופי', 'גבר', 'תותח על', 'thanks', 'thank you', 'awesome', 'great', 'good job', 'nice'
    ]) && words.length <= 5 && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'thanks_praise' };
    }

    // 13. Goodbye / Cancel
    if (hasAnyPhrase(low, fin, [
      'ביי', 'יאללה ביי', 'להתראות', 'נתראה', 'זזתי', 'שחרר', 'עזוב', 'לא משנה', 'כלום', 'סגור חלון', 'תסגור חלון',
      'bye', 'goodbye', 'never mind', 'nothing', 'cancel'
    ]) && words.length <= 4 && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'goodbye' };
    }

    // 14. Greetings & How are you ("בוקר טוב", "מה שלומך", "מה קורה", "אהלן", "שלום", "בוריס")
    if (hasAnyPhrase(low, fin, [
      'בוקר טוב', 'צהריים טובים', 'ערב טוב', 'לילה טוב', 'שבוע טוב', 'שבת שלום',
      'מה שלומך', 'מה קורה', 'מה נשמע', 'מה המצב', 'איך אתה', 'הכל טוב', 'איך הולך', 'איך היום',
      'אהלן', 'שלום', 'היי', 'הי', 'שלום בוריס', 'היי בוריס',
      'good morning', 'good afternoon', 'good evening', 'how are you', 'whats up', 'hi', 'hey'
    ]) && words.length <= 6 && !hasOperationalNoun) {
      return { intent: 'chat', topic: 'greeting' };
    }

    // Bare wake-word only (e.g. user literally just said "בוריס")
    if (!low && rawLow) {
      return { intent: 'chat', topic: 'hear_check' };
    }

    return null;
  }

  function detectIntent(cleanedText, rawOriginal = '') {
    const conv = detectConversationalOrUtility(rawOriginal || cleanedText, cleanedText);
    if (conv) return conv.intent;

    const low = normText(cleanedText);
    const fin = normHeFinals(low);

    const scores = {
      site_report: 0,
      close_ticket: 0,
      add_to_route: 0,
      open_ticket: 0,
      add_shopping: 0
    };

    // --- 1. EXPLICIT REPORT / SUMMARY / QUERY ---
    const reportExplicitNouns = [
      'דוח', 'דוחות', 'דו ח', 'סיכום', 'תסכם', 'לסכם', 'ריכוז', 'תרכז', 'לרכז', 'מרוכז', 'מרוכזת',
      'תעלה לשליחה', 'תעלה לי לשליחה', 'לשליחה', 'דיווח מרוכז', 'כרטיס ממותג', 'כרטיס סגירה',
      'כרטיס עבודה', 'הספק', 'רשימת הליקויים', 'רשימת ליקויים', 'רשימת הקריאות', 'רשימת קריאות',
      'מה עשיתי', 'מה טיפלתי', 'מה סגרתי', 'מה בוצע', 'מה פתוח', 'מה נשאר', 'כמה קריאות', 'כמה פתוחות', 'כמה טופלו',
      'תוציא לי', 'הוצא לי', 'תפיק לי', 'הפק לי', 'תכין לי', 'הכן לי', 'תארגן לי', 'תראה לי', 'תן לי',
      'שלח דוח', 'תשלח דוח', 'שלח סיכום', 'תשלח סיכום', 'דוח יומי', 'דוח שבועי', 'דוח חודשי', 'סוף יום',
      'report', 'summary', 'digest', 'send report', 'defect report', 'daily summary', 'what did i', 'show me all', 'branded card'
    ];
    let hasHardReportWord = false;
    reportExplicitNouns.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        const isHard = ['דוח', 'דוחות', 'דו ח', 'סיכום', 'תסכם', 'ריכוז', 'מרוכז', 'מרוכזת', 'לשליחה', 'כרטיס ממותג', 'הספק', 'מה עשיתי', 'מה טיפלתי', 'מה סגרתי', 'מה פתוח', 'כמה קריאות', 'report', 'summary'].includes(kw);
        if (isHard) hasHardReportWord = true;
        scores.site_report += isHard ? 55 : (kw.includes(' ') ? 36 : 26);
      }
    });
    if (/(?:תכין|הכן|תוציא|הוצא|תפיק|הפק|תשלח|שלח|תרכז|רכז|תסכם|סכם|תעלה|תראה|תן).*(?:דוח|סיכום|ליקויים|קריאות|עבודות|תקלות|משימות|וואטסאפ|שליחה)/.test(low)) {
      scores.site_report += 45;
      hasHardReportWord = true;
    }

    // --- 2. ADD TO SHOPPING / SUPPLIES LIST ---
    const shoppingStrong = [
      'רשימת קניות', 'לרשימת קניות', 'לרשימת הקניות', 'קניות', 'לקניות', 'לקנות', 'צריך לקנות',
      'להצטייד', 'להצטיידות', 'הצטיידות', 'להזמין חלק', 'תזמין חלק', 'חסר חלק', 'חלק חסר', 'להביא מהחנות', 'טמבוריה',
      'shopping list', 'add to shopping', 'need to buy', 'order part'
    ];
    shoppingStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.add_shopping += kw.includes(' ') ? 58 : 44;
      }
    });

    // --- 3. CLOSE / MARK COMPLETED ---
    const hasCloseNegation = /(?:לא נסגר|לא נסגרת|לא טופל|לא טופלה|טרם טופל|טרם טופלה|לא עובד|לא עובדת|לא תוקן|עדיין לא|not fixed|not working|won t close)/.test(low);
    if (!hasCloseNegation && !hasHardReportWord) {
      const closeStrong = [
        'כטופלה', 'כטופל', 'טופלה', 'טופל', 'טופלו', 'טיפלתי', 'טיפלנו',
        'סמן ש', 'תסמן ש', 'סמן את', 'תסמן את', 'סמן לי', 'תסמן לי', 'לסמן כ',
        'סגור קריאה', 'תסגור קריאה', 'סגור את הקריאה', 'תסגור את הקריאה', 'סגור את', 'תסגור את', 'תסגור לי', 'סגרתי', 'סגירת קריאה',
        'סיימתי', 'סיימנו', 'תסיים', 'בוצעה', 'בוצע', 'בוצעו', 'ביצעתי',
        'הושלמה', 'הושלם', 'הושלמו', 'תוקנה', 'תוקן', 'תיקנתי', 'סודר', 'סודרה', 'סידרתי',
        'גמרתי', 'פתרתי', 'נפתר', 'נפתרה', 'תוריד מהפתוחות', 'תעדכן שטופל', 'תעדכן שסודר', 'תעדכן שתיקנתי',
        'mark done', 'mark as done', 'close ticket', 'completed', 'resolved', 'i fixed', 'finished'
      ];
      closeStrong.forEach(kw => {
        if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
          scores.close_ticket += kw.includes(' ') ? 48 : 34;
        }
      });
      if (/\bmo\s*\d{4,}\b/i.test(low) && /(?:סגור|טופל|בוצע|סיימתי|סמן|close|done)/.test(low)) {
        scores.close_ticket += 50;
      }
    }

    // --- 4. ADD TO ROUTE / SCHEDULE ---
    const routeStrong = [
      'לסבב', 'בסבב', 'סבב', 'הסבב', 'לסיבוב', 'בסיבוב', 'סיבוב',
      'למסלול', 'במסלול', 'מסלול', 'המסלול', 'לקו', 'קו חלוקה',
      'ללוז', 'בלוז', 'לוז', 'הלוז', 'ללו ז', 'בלו ז', 'לו ז',
      'ליומן', 'ביומן', 'יומן', 'תשבץ', 'שבץ', 'לשבץ', 'תתזמן', 'תזמן', 'תקבע לי',
      'תוסיף לסבב', 'הוסף לסבב', 'תכניס לסבב', 'תוסיף ללוז', 'הוסף ללוז', 'תשים בסבב', 'שים בסבב',
      'אני עובר ב', 'צריך לעבור ב', 'לעבור ב', 'אני קופץ ל', 'לקפוץ ל', 'אני נוסע ל', 'ביקור ב',
      'add to route', 'add to schedule', 'my route', 'schedule', 'stop at', 'visit'
    ];
    routeStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.add_to_route += kw.includes(' ') ? 52 : 40;
      }
    });

    // --- 5. OPEN NEW TICKET (Handles "תוסיף לי מפוח בגן תות", "שים לי נזילה בגן אגס", etc.) ---
    const openStrong = [
      'תפתח לי קריאה', 'תפתח קריאה', 'פתח קריאה', 'לפתוח קריאה', 'פתיחת קריאה', 'קריאה חדשה', 'קריאת תחזוקה',
      'תפתח תקלה', 'פתח תקלה', 'דווח על תקלה', 'תרשום קריאה', 'רשום קריאה', 'תוסיף קריאה', 'הוסף קריאה',
      'תכניס קריאה', 'תפתח משימה', 'פתח משימה', 'משימה חדשה', 'תרשום תקלה', 'תפתח לי', 'תרשום לי',
      'תוסיף לי', 'הוסף לי', 'תכניס לי', 'הכנס לי', 'תשים לי', 'שים לי', 'תכתוב לי', 'תזכיר לי',
      'צריך לתקן', 'צריך להחליף', 'צריך להתקין', 'צריך לעשות', 'צריך לסדר', 'צריך לרתך', 'צריך לצבוע',
      'צריך לבדוק', 'צריך לחזק', 'צריך לקבע', 'צריך לאטום', 'צריך לנקות', 'צריך לגזום',
      'יש נזילה', 'יש קצר', 'יש סתימה', 'יש בעיה', 'יש תקלה', 'יש הצפה', 'יש עובש', 'יש רטיבות',
      'open ticket', 'new ticket', 'create ticket', 'report issue', 'new work order', 'open work order', 'need to fix', 'add task'
    ];
    openStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.open_ticket += kw.includes(' ') ? 34 : 26;
      }
    });

    // Standalone add/open verbs when not route/shopping/report
    if (!hasHardReportWord && /^(?:תוסיף|הוסף|תרשום|רשום|תכניס|הכנס|תפתח|פתח|תשים|שים|תכתוב|כתוב|תדווח|דווח)\b/.test(low)) {
      scores.open_ticket += 22;
    }

    // Broad maintenance field vocabulary boost
    if (!hasHardReportWord && hasAnyPhrase(low, fin, MAINTENANCE_VOCAB)) {
      scores.open_ticket += 30;
    }

    // If a known site was explicitly mentioned + at least 1 descriptive word, lean toward open_ticket if nothing else scored higher
    if (!hasHardReportWord && scores.open_ticket === 0 && scores.close_ticket === 0 && scores.add_to_route === 0 && scores.add_shopping === 0) {
      const siteProbe = findBestSiteInText(cleanedText);
      if (siteProbe && low.split(' ').length >= 3) {
        scores.open_ticket += 22;
      }
    }

    let bestIntent = 'unknown';
    let bestScore = 0;
    Object.keys(scores).forEach(k => {
      if (scores[k] > bestScore) {
        bestScore = scores[k];
        bestIntent = k;
      }
    });

    return bestScore >= 20 ? bestIntent : 'unknown';
  }

  function extractUnmatchedSiteHint(text) {
    const m = String(text || '').match(/(?:^|\s)(?:ב|ל|מ|של\s+)?(?:גן|גני|מעון|מוסד|אתר|מבנה|בניין|מתחם|מרכז|סניף)\s+([א-ת0-9]{2,}(?:\s+[א-ת0-9]{2,})?)/);
    if (!m) return '';
    return m[0].trim().replace(/^[בלמ](?=גן|מעון|מוסד|אתר|מבנה|בניין|מתחם|מרכז|סניף)/, '');
  }

  function extractCleanTicketTitle(cleanedText, matchedSiteObj) {
    let s = String(cleanedText || '').trim();

    // Remove polite fillers anywhere
    s = s.replace(/(?:^|\s)(?:בבקשה|תעשה טובה|תעשה לי טובה|אם אפשר|בחייאת)(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

    // Multi-pass leading command verb + optional pronoun + optional ticket-noun stripping
    // Fixes: "תוסיף לי מפוח בגן תות" -> "מפוח בגן תות" -> "מפוח"
    const cmdPatterns = [
      /^(?:תפתח|פתח|לפתוח|תרשום|רשום|לרשום|תוסיף|הוסף|להוסיף|תדווח|דווח|לדווח|תכניס|הכנס|להכניס|תזין|הזן|תשים|שים|תכתוב|כתוב|תעלה|העלה|תייצר|צור|תזכיר|הזכר|תעדכן|עדכן|תארגן|ארגן|תעשה)\s+(?:לי\s+|לנו\s+|כאן\s+|פה\s+|עכשיו\s+|מהר\s+|עוד\s+|גם\s+)*(?:את\s+)?(?:קריאת\s+תחזוקה|קריאת\s+שירות|קריאה\s+חדשה|קריאה\s+דחופה|קריאה|תקלה\s+חדשה|תקלה\s+דחופה|תקלה|משימה\s+חדשה|משימה\s+דחופה|משימה|ליקוי\s+חדש|ליקוי|בעיה|עבודה|פנייה|תזכורת|הערה)?\s*(?:חדשה\s+|חדש\s+|דחופה\s+|דחוף\s+)?(?:לי\s+|לנו\s+)?(?:על\s+|עבור\s+|לגבי\s+|בנושא\s+|את\s+|שיש\s+|שצריך\s+)?/i,
      /^(?:open|create|add|new|report|log)\s+(?:me\s+)?(?:a\s+)?(?:new\s+|urgent\s+)?(?:work\s+order|ticket|issue|task|job)?\s*(?:for\s+|at\s+|in\s+|about\s+)?/i,
      /^(?:קריאת\s+תחזוקה|קריאה|תקלה|משימה|ליקוי)\s+(?:חדשה\s+|חדש\s+|דחופה\s+|דחוף\s+)?(?:ב|ל|על|עבור)?(?=\s|$)/i,
      /^(?:הגננת\s+התקשרה\s+ש|הגננת\s+אמרה\s+ש|המנהלת\s+אמרה\s+ש|דיווחו\s+מ|הודיעו\s+מ|אמרו\s+לי\s+ש)/i
    ];
    for (let pass = 0; pass < 2; pass++) {
      cmdPatterns.forEach(rx => { s = s.replace(rx, ' ').trim(); });
    }

    // Strip matched site tokens + their prepositions/site-type prefixes cleanly
    if (matchedSiteObj) {
      const rawWords = s.split(/\s+/).filter(Boolean);
      const siteTokens = normForMatch(`${getSiteTitle(matchedSiteObj)} ${matchedSiteObj.town || ''} ${matchedSiteObj.address || ''}`)
        .split(' ')
        .filter(w => w.length >= 2);

      const prepOrSiteTypeRx = /^(?:ב|ל|מ|של|את|עבור|בשביל|אצל|בתוכ|ברחוב|בגנ|לגנ|מגנ|גנ|גני|במעונ|למעונ|מעונ|באתר|לאתר|אתר|במוסד|למוסד|מוסד|במרכז|למרכז|מרכז|במבנה|למבנה|מבנה|בבניינ|לבניינ|בניינ|במתחמ|למתחמ|מתחמ|בסניפ|לסניפ|סניפ|בבית|לבית|ספר|at|in|for|the|to)$/;

      const keepWords = [];
      for (let i = 0; i < rawWords.length; i++) {
        const wNorm = normForMatch(rawWords[i]);
        const isPrepOnly = prepOrSiteTypeRx.test(wNorm);
        const matchesSite = siteTokens.some(st => fuzzyTokenMatch(wNorm, st) >= 0.78);

        if (matchesSite) {
          // Pop up to 2 preceding prepositions / site-type words (e.g. "של גן", "ב גן", "עבור מעון")
          let popped = 0;
          while (keepWords.length > 0 && popped < 2 && prepOrSiteTypeRx.test(normForMatch(keepWords[keepWords.length - 1]))) {
            keepWords.pop();
            popped++;
          }
          continue;
        }
        if (isPrepOnly && i + 1 < rawWords.length) {
          const nextNorm = normForMatch(rawWords[i + 1]);
          const next2Norm = (i + 2 < rawWords.length) ? normForMatch(rawWords[i + 2]) : '';
          if (siteTokens.some(st => fuzzyTokenMatch(nextNorm, st) >= 0.78) ||
             (prepOrSiteTypeRx.test(nextNorm) && next2Norm && siteTokens.some(st => fuzzyTokenMatch(next2Norm, st) >= 0.78))) {
            continue;
          }
        }
        keepWords.push(rawWords[i]);
      }
      s = keepWords.join(' ');
    }

    // Final cleanup of dangling connectors, leading "יש "/"ש", trailing dangling prepositions
    s = s
      .replace(/^[,:\-–—\s]+|[,:\-–—\s]+$/g, '')
      .replace(/^(?:ש|על|את|לגבי|בנושא|שיש|יש|שצריך|עבור|בשביל|that|to|there is)\s+/i, '')
      .replace(/\s+(?:ב|ל|מ|של|עבור|בשביל|אצל|בגן|לגן|במעון|למעון|באתר|במבנה|את)$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return s;
  }

  function extractScheduleNote(cleanedText, matchedSites) {
    let s = String(cleanedText || '').trim();
    s = s
      .replace(/^(?:תוסיף|הוסף|תכניס|הכנס|תשבץ|שבץ|שים|תשים|תתזמן|תזמן|תקבע|קבע|תצרף|צרף)\s+(?:לי\s+|בבקשה\s+)*/i, '')
      .replace(/\b(?:בבקשה|לסבב\s+שלי|לסבב|בסבב|לסיבוב|למסלול\s+שלי|למסלול|ללוז\s+שלי|ללוז|ללו״ז|ללו"ז|ליומן|את|היום|להיום|מחר|למחר|מחרתיים|למחרתיים|בבוקר|בצהריים|אחהצ|ליום\s+[א-ת]+|ביום\s+[א-ת]+|יום\s+[א-ת]+|שבוע\s+הבא|בשעה\s+\d{1,2}(?::\d{2})?|add\s+to\s+route|add\s+to\s+schedule|tomorrow|today)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    (matchedSites || []).forEach(g => {
      s = extractCleanTicketTitle(s, g);
    });
    return s.length >= 2 ? s : '';
  }

  function extractCloseHint(cleanedText, matchedSiteObj) {
    let s = String(cleanedText || '').trim();
    s = s
      .replace(/(?:תסמן|סמן|תסגור|סגור|סגרתי|סיימתי|סיימנו|טיפלתי|טיפלנו|בוצעה|בוצע|בוצעו|ביצעתי|הושלמה|הושלם|כטופלה|כטופל|טופלה|טופל|טופלו|תוקנה|תוקן|תיקנתי|סודר|סודרה|סידרתי|פתרתי|נפתר|נפתרה|גמרתי|קריאה|הקריאה|את\s+הקריאה|לי|בבקשה|תעדכן|עודכן|mark|close|done|completed|fixed|ticket|as|the|finished)/gi, ' ')
      .trim();
    if (matchedSiteObj) {
      const rawWords = s.split(/\s+/).filter(Boolean);
      const siteTokens = normForMatch(`${getSiteTitle(matchedSiteObj)} ${matchedSiteObj.town || ''} ${matchedSiteObj.address || ''}`)
        .split(' ')
        .filter(w => w.length >= 2);
      s = rawWords.filter(w => {
        const wn = normForMatch(w);
        return !siteTokens.some(st => fuzzyTokenMatch(wn, st) >= 0.78);
      }).join(' ');
    }
    return s.replace(/^[,:\-–—\s]+|[,:\-–—\s]+$/g, '').replace(/^(?:ש|ה|את|ב|ל|עם)\s+/, '').replace(/\s{2,}/g, ' ').trim();
  }

  function extractShoppingDraft(cleanedText, matchedSiteObj) {
    let s = String(cleanedText || '').trim();
    s = s
      .replace(/(?:תוסיף|הוסף|תכניס|הכנס|תרשום|רשום|צריך|תזמין|להזמין|לקנות|קניות|לרשימת\s+הקניות|לרשימת\s+קניות|רשימת\s+קניות|להצטיידות|הצטיידות|לי|בבקשה|את|add\s+to\s+shopping|shopping\s+list|buy|need\s+to\s+buy)/gi, ' ')
      .trim();
    if (matchedSiteObj) {
      const rawWords = s.split(/\s+/).filter(Boolean);
      const siteTokens = normForMatch(`${getSiteTitle(matchedSiteObj)} ${matchedSiteObj.town || ''} ${matchedSiteObj.address || ''}`)
        .split(' ')
        .filter(w => w.length >= 2);
      s = rawWords.filter(w => {
        const wn = normForMatch(w);
        return !siteTokens.some(st => fuzzyTokenMatch(wn, st) >= 0.78);
      }).join(' ');
    }
    s = s.replace(/^[\s,:\-–]+|[\s,:\-–]+$/g, '').replace(/^(?:ל|ב|עבור|של)\s+/, '').replace(/\s{2,}/g, ' ').trim();
    let qty = 1;
    const qtyMatch = s.match(/^(\d{1,3})\s*(?:יח['"׳]?|יחידות|חתיכות|x|×)?\s+(.+)$/i);
    if (qtyMatch) {
      qty = Math.max(1, parseInt(qtyMatch[1], 10) || 1);
      s = qtyMatch[2].trim();
    }
    return { itemName: s, qty };
  }

  function detectPriorityFromText(text) {
    const low = normText(text);
    if (['דחוף', 'דחופה', 'בהול', 'מיידי', 'עכשיו', 'סכנה', 'בטיחות', 'הצפה', 'אין מים', 'אין חשמל', 'קצר', 'שער פתוח', 'לא ננעל', 'urgent', 'asap', 'emergency'].some(w => low.includes(w))) {
      return 'דחופה';
    }
    if (['גבוהה', 'חשוב', 'בהקדם', 'high'].some(w => low.includes(w))) {
      return 'גבוהה';
    }
    return 'רגילה';
  }

  function getActiveTicketsForSite(gardenObj) {
    if (!gardenObj) {
      return (typeof tickets !== 'undefined' && Array.isArray(tickets))
        ? tickets.filter(t => t.status !== 'טופלה')
        : [];
    }
    if (typeof getActiveTicketsForGardenObj === 'function') {
      return getActiveTicketsForGardenObj(gardenObj);
    }
    return (typeof tickets !== 'undefined' && Array.isArray(tickets))
      ? tickets.filter(t => t.status !== 'טופלה' && typeof resolveTicketContext === 'function' && resolveTicketContext(t).garden?.id === gardenObj.id)
      : [];
  }

  function getCurrentUserActorName() {
    if (typeof getCurrentActorLabel === 'function') {
      const lbl = String(getCurrentActorLabel() || '').trim();
      if (lbl && lbl !== 'מנהל אזור' && lbl !== 'לא משויך') return lbl;
    }
    if (typeof selectedTechView !== 'undefined' && selectedTechView && selectedTechView !== 'ALL') {
      return selectedTechView;
    }
    if (typeof myManagerId !== 'undefined' && myManagerId && myManagerId !== 'ALL' && typeof areaManagersList !== 'undefined') {
      const m = areaManagersList.find(x => x.id === myManagerId);
      if (m && m.name) return m.name;
    }
    return '';
  }

  function ticketMatchesDateScope(t, dateScope, statusScope) {
    if (!dateScope || dateScope === 'all') return true;
    const now = new Date();
    const todayIso = toIsoDate(now);
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yestIso = toIsoDate(yest);

    const meta = (typeof getTicketMeta === 'function') ? getTicketMeta(t.id) : null;
    const closedIso = (meta && meta.closed_at) ? isoDateFromTimestamp(meta.closed_at) : '';
    const createdIso = isoDateFromTimestamp(t.created_at);

    const refIso = (t.status === 'טופלה' || statusScope === 'done')
      ? (closedIso || createdIso)
      : createdIso;

    if (!refIso) return false;
    if (dateScope === 'today') {
      return refIso === todayIso || (statusScope === 'all' && createdIso === todayIso);
    }
    if (dateScope === 'yesterday') {
      return refIso === yestIso;
    }
    const refTime = new Date(refIso + 'T12:00:00').getTime();
    const todayTime = new Date(todayIso + 'T12:00:00').getTime();
    const diffDays = Math.floor((todayTime - refTime) / (1000 * 60 * 60 * 24));
    if (dateScope === 'week') return diffDays >= 0 && diffDays <= 7;
    if (dateScope === 'month') return diffDays >= 0 && diffDays <= 31;
    return true;
  }

  function ticketMatchesActor(t, actorName) {
    if (!actorName) return true;
    const needle = normForMatch(actorName);
    if (!needle) return true;
    const meta = (typeof getTicketMeta === 'function') ? getTicketMeta(t.id) : null;
    const closedBy = (meta && meta.closed_by) ? normForMatch(meta.closed_by) : '';
    const assigned = normForMatch(t.assigned_to || '');
    return (closedBy && (closedBy.includes(needle) || needle.includes(closedBy))) ||
           (assigned && (assigned.includes(needle) || needle.includes(assigned)));
  }

  function getFilteredTicketsForReportDraft(draft) {
    if (!draft) return [];
    const all = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : [];
    const targetVal = draft.targetVal || '__ALL__';
    const statusScope = draft.reportScope || 'active';
    const dateScope = draft.reportDateScope || 'all';
    const actorScope = draft.actorScope || 'all';
    const actorName = getCurrentUserActorName();

    let list = all.filter(t => {
      if (targetVal && targetVal !== '__ALL__') {
        const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(t) : {};
        if (targetVal.startsWith('region:')) {
          const rName = targetVal.slice(7);
          if (ctx.region !== rName) return false;
        } else if (targetVal.startsWith('town:')) {
          const tName = targetVal.slice(5);
          if (ctx.town !== tName && t.town !== tName) return false;
        } else {
          const g = getAllSitesPool().find(x => x.id === targetVal);
          if (!g) return false;
          const tkKey = typeof gardenTicketKey === 'function' ? gardenTicketKey(g) : '';
          const hit = (ctx.garden && ctx.garden.id === g.id) || (tkKey && t.kindergarten === tkKey) || (ctx.displayName === getSiteTitle(g));
          if (!hit) return false;
        }
      }

      if (statusScope === 'active' && t.status === 'טופלה') return false;
      if (statusScope === 'done' && t.status !== 'טופלה') return false;
      if (statusScope === 'urgent' && (t.status === 'טופלה' || t.priority !== 'דחופה')) return false;
      if (statusScope === 'waiting' && t.status !== 'ממתין לחלק') return false;

      if (!ticketMatchesDateScope(t, dateScope, statusScope)) return false;

      if (actorScope === 'mine' && actorName) {
        if (!ticketMatchesActor(t, actorName)) return false;
      }

      return true;
    });

    if (typeof sortTicketsByMode === 'function') {
      list = sortTicketsByMode(list, 'priority_desc');
    }
    return list;
  }

  function rankMatchingOpenTickets(openList, hintText) {
    if (!openList.length) return [];
    const hintTokens = normForMatch(hintText).split(' ').filter(w => w.length >= 2);
    if (!hintTokens.length) return openList.map(t => ({ ticket: t, score: 1 }));

    return openList
      .map(t => {
        const hayTokens = normForMatch(`${t.title || ''} ${t.description || ''} ${t.category || ''} ${t.id || ''}`).split(' ').filter(Boolean);
        let score = 0;
        hintTokens.forEach(ht => {
          let best = 0;
          hayTokens.forEach(tt => {
            const sim = fuzzyTokenMatch(ht, tt);
            if (sim > best) best = sim;
          });
          if (best >= 0.72) score += best * 30;
        });
        return { ticket: t, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  function getTeacherPinnedSites() {
    if (typeof getValidMyInstitutions === 'function') {
      return getValidMyInstitutions();
    }
    return [];
  }

  function computeLiveFieldSnapshot() {
    const allTickets = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : [];
    const openTickets = allTickets.filter(t => t.status !== 'טופלה');
    const urgentTickets = openTickets.filter(t => t.priority === 'דחופה');
    const waitingTickets = openTickets.filter(t => t.status === 'ממתין לחלק');
    const todayIso = toIsoDate(new Date());
    const closedToday = allTickets.filter(t => t.status === 'טופלה' && ticketMatchesDateScope(t, 'today', 'done'));
    const routeCount = (typeof dailyRoute !== 'undefined' && Array.isArray(dailyRoute.gardenIds)) ? dailyRoute.gardenIds.length : 0;
    const shopToBuy = (typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems))
      ? shoppingItems.filter(it => it && it.status !== 'bought').length
      : 0;
    const upcomingCount = (typeof upcomingSchedule !== 'undefined' && Array.isArray(upcomingSchedule))
      ? upcomingSchedule.filter(it => it && !it.done && (!it.date || it.date >= todayIso)).length
      : 0;
    return {
      openCount: openTickets.length,
      urgentCount: urgentTickets.length,
      waitingCount: waitingTickets.length,
      closedTodayCount: closedToday.length,
      routeCount,
      shopToBuy,
      upcomingCount,
      sitesCount: getAllSitesPool().length
    };
  }

  function buildChatReply(topic) {
    const en = isEn();
    const name = getAssistantName();
    const hour = new Date().getHours();
    const heDays = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
    const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dayStr = en ? enDays[now.getDay()] : `יום ${heDays[now.getDay()]}`;

    if (en) {
      const enReplies = {
        hear_check: [
          'Yeah, yeah, I hear you... ears still work despite all the drilling. What do you need?',
          'Loud and clear, boss. Just keep it short, I am wiped out.',
          'I am here, I am awake... unfortunately. Go ahead.'
        ],
        greeting: hour < 12 ? [
          'Morning... nothing good about waking up before the sun. What broke today?'
        ] : (hour >= 19 ? [
          'Still working at this hour? I am ready to pass out. Tell me what you need.'
        ] : [
          'Hey... hanging in there, long shift. What do you need me to handle?'
        ]),
        thanks_praise: [
          'Yeah, yeah, anytime... just bring black coffee next time.',
          'Alright, glad I could help. Now let me sit down for five minutes.'
        ],
        who_are_you: [
          `I am ${name}. Twenty years in the field, zero patience for paperwork, but I get your tickets, routes and reports done.`
        ],
        help: [
          'Keep it simple: tell me to open a ticket, close a ticket, add sites to your route, add supplies, or pull a report. That is it.'
        ],
        time_date: [
          `It is ${timeStr}, ${dayStr}. Feels like three hours past quitting time already...`
        ],
        joke: [
          'Site manager says: it is just one tiny screw. Two hours later you are replacing the whole door frame and electrical panel. Alright, back to work.'
        ],
        tired_talk: [
          'Tired? I was born tired. Back hurts, knees creak, but the work will not do itself. What is next?'
        ],
        vent_empathy: [
          'I hear you, everyone thinks we got a magic wand. Take a breath, tell me what is urgent and we will knock it out.'
        ],
        tease: [
          'Hey, easy there... I have been carrying this whole crew since 6 AM. Give me a command already.'
        ],
        goodbye: [
          'Finally some peace and quiet. Catch you later.'
        ]
      };
      return pickLine(enReplies[topic] || enReplies.hear_check);
    }

    const heReplies = {
      hear_check: [
        'שומע, שומע... האוזניים שלי עוד עובדות למרות הקונגו והמפוח. נו, מה צריך?',
        'כן אחי, שומע אותך מצוין. רק תדבר קצר, אין לי אוויר היום.',
        'ער, ער... לצערי. שומע אותך, תן פקודה ונסגור פינה.'
      ],
      greeting: hour < 12 ? [
        'בוקר... איזה טוב ואיזה נעליים, קמתי לפני השמש. נו, מה נשבר על הבוקר?',
        'בוקר טוב אחי. תן לי רגע לשתות שלוק קפה ותגיד מה בוער.'
      ] : (hour >= 19 ? [
        'עוד עובד בשעות האלה? אני כבר מת לשים את הראש. דבר מהר מה צריך.',
        'ערב טוב... מרגיש כאילו המשמרת הזאת לא נגמרת. מה נשאר לסגור?'
      ] : [
        'אהלן... סוחב, אתה יודע, יום ארוך. מה צריך לעשות?',
        'מה קורה אחי? הגב קצת תפוס אבל עדיין עומד על הרגליים. דבר.'
      ]),
      thanks_praise: [
        'פיפיקוקו, פיפיקוקו... רק תביא איזה קפה שחור בפעם הבאה.',
        'יאללה בכיף אחי. עכשיו תן לי חמש דקות לשבת בצל.',
        'אין בעד מה, רק אל תתרגל שאני כזה נחמד כל יום.'
      ],
      who_are_you: [
        `אני ${name}. עשרים שנה בשטח, אפס סבלנות לבירוקרטיה, אבל מתקתק לך קריאות, דוחות וסבבים.`
      ],
      help: [
        'פשוט מאוד, בלי חפירות: תגיד לי לפתוח קריאה, לסגור קריאה, להכניס אתר לסבב או ללוז, להוסיף לקניות, או להכין דוח מרוכז. פתחתי לך למטה דוגמאות.'
      ],
      time_date: [
        `השעה עכשיו ${timeStr}, ${dayStr}. מרגיש לי כמו שלוש שעות אחרי סוף המשמרת...`
      ],
      joke: [
        'גננת מתקשרת ואומרת זה רק בורג אחד קטן שזז. שעתיים אחר כך אתה כבר מרתך שער, מחליף משקוף ופותח לוח חשמל. נו, צחקת? יאללה לעבודה.',
        'אמרו לי תבוא לחמש דקות לבדוק נזילה קטנה. חזרתי באוטו רטוב כאילו צללתי בכנרת. נו, מה צריך היום?'
      ],
      tired_talk: [
        'חיים שחורים אחי, הגב צועק והרגליים גמורות... אבל העבודה לא תעשה את עצמה. מה צריך?',
        'עייף? אני נולדתי עייף. תן לי שנייה לקחת אוויר ותגיד מה הדבר הבא.'
      ],
      vent_empathy: [
        'מבין אותך לגמרי אחי. כולם חושבים שיש לנו מטה קסמים בכיס. תנשום עמוק, תגיד מה הכי דחוף ונוריד את זה מהראש.'
      ],
      tease: [
        'היי היי, תרגיע... אני סוחב פה את כל השטח עוד לפני שהתנעת את האוטו. תן פקודה ונסגור עניין.'
      ],
      goodbye: [
        'סוף סוף קצת שקט... יאללה ביי, סע בזהירות.'
      ]
    };
    return pickLine(heReplies[topic] || heReplies.hear_check);
  }

  function buildStatusQueryReply(topic, snap) {
    const en = isEn();
    if (en) {
      if (topic === 'urgent') {
        return snap.urgentCount > 0
          ? `You have ${snap.urgentCount} urgent work orders waiting right now. Better handle those before someone calls.`
          : 'Zero urgent tickets right now. Thank goodness, finally a quiet moment.';
      }
      if (topic === 'route') {
        return snap.routeCount > 0
          ? `You have ${snap.routeCount} stops lined up in today's route.`
          : 'Today\'s route is empty right now. Tell me which sites to add.';
      }
      if (topic === 'shopping') {
        return snap.shopToBuy > 0
          ? `There are ${snap.shopToBuy} items waiting on the supplies list.`
          : 'Supplies list is empty. Nothing to buy right now.';
      }
      if (topic === 'schedule') {
        return snap.upcomingCount > 0
          ? `You have ${snap.upcomingCount} jobs scheduled ahead.`
          : 'Upcoming schedule is clear right now.';
      }
      return `Right now you have ${snap.openCount} open work orders, ${snap.urgentCount} of them urgent, ${snap.closedTodayCount} closed today, and ${snap.routeCount} stops on today's route.`;
    }

    if (topic === 'urgent') {
      return snap.urgentCount > 0
        ? `יש לך כרגע ${snap.urgentCount} קריאות דחופות על הראש. עדיף לטפל בהן לפני שהטלפון יתחיל לצלצל.`
        : 'אפס קריאות דחופות כרגע. ברוך השם, סוף סוף קצת שקט.';
    }
    if (topic === 'route') {
      return snap.routeCount > 0
        ? `יש לך כרגע ${snap.routeCount} תחנות בסבב של היום. רק הדלק מעייף אותי...`
        : 'הסבב של היום ריק כרגע. תגיד לי אילו אתרים להכניס.';
    }
    if (topic === 'shopping') {
      return snap.shopToBuy > 0
        ? `מחכים לך ${snap.shopToBuy} פריטים ברשימת הקניות.`
        : 'רשימת הקניות ריקה. לפחות לא צריך לעצור בטמבוריה היום.';
    }
    if (topic === 'schedule') {
      return snap.upcomingCount > 0
        ? `יש לך ${snap.upcomingCount} עבודות משובצות בלוז הקרוב.`
        : 'הלוז הקרוב נקי כרגע.';
    }
    return `תמונת מצב מהירה: יש לך ${snap.openCount} קריאות פתוחות, מתוכן ${snap.urgentCount} דחופות. היום נסגרו ${snap.closedTodayCount}, ובסבב יושבות ${snap.routeCount} תחנות.`;
  }

  // ==================== MASTER PARSE FUNCTION ====================
  function parseCommand(rawInput, forcedIntent = '') {
    const original = String(rawInput || '').trim();
    const cleaned = stripWakeWordAndFillers(original);
    const convMatch = forcedIntent ? null : detectConversationalOrUtility(original, cleaned);
    const intent = forcedIntent || (convMatch ? convMatch.intent : detectIntent(cleaned, original));
    const role = getCurrentRoleKey();
    const sitesPool = getAllSitesPool();
    const teacherPinned = role === 'teacher' ? getTeacherPinnedSites() : [];

    // Voice control (mute / unmute / coffee)
    if (intent === 'voice_control' && convMatch) {
      return {
        raw: original,
        cleaned,
        intent: 'voice_control',
        action: convMatch.action
      };
    }

    // Direct navigation action
    if (intent === 'nav_action' && convMatch) {
      return {
        raw: original,
        cleaned,
        intent: 'nav_action',
        target: convMatch.target
      };
    }

    // Conversational chitchat ("אתה שומע אותי?", "מה שלומך?", "פיפיקוקו", "מה השעה?")
    if (intent === 'chat') {
      const topic = (convMatch && convMatch.topic) || 'hear_check';
      return {
        raw: original,
        cleaned,
        intent: 'chat',
        topic,
        reply: buildChatReply(topic)
      };
    }

    // Site-specific factual question (offline local Question-vs-Command fallback)
    if (intent === 'answer_question_local' && convMatch && convMatch.garden) {
      const g = convMatch.garden;
      const gTitle = getSiteTitle(g);
      const openList = getActiveTicketsForSite(g);
      const lowQ = normText(convMatch.rawQuery || cleaned);
      const hintTokens = normForMatch(extractCloseHint(convMatch.rawQuery || cleaned, g)).split(' ').filter(w => w.length >= 2);
      const en = isEn();

      // Asking who is assigned / responsible for this site
      if (/(?:מי מטפל|מי אחראי|למי שייך|who handles|assigned)/.test(lowQ)) {
        const assignee = typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : '';
        const reply = en
          ? (assignee ? `${assignee} handles ${gTitle}.` : `Nobody is assigned to ${gTitle} right now.`)
          : (assignee ? `${assignee} מטפל ב${gTitle}.` : `אין כרגע איש צוות משויך ל${gTitle}.`);
        return {
          raw: original,
          cleaned,
          intent: 'answer_question',
          reply,
          mood: '📊',
          breath: 'sigh',
          answerDetails: {
            title: en ? `Assignee for ${gTitle}` : `אחראי על ${gTitle}`,
            bullets: [assignee ? (en ? `Assigned to: ${assignee}` : `משויך ל: ${assignee}`) : (en ? 'Unassigned' : 'לא משויך')],
            siteId: g.id
          }
        };
      }

      // Asking about a specific issue at that site ("יש נזילה פתוחה בגן תות?" / "המפוח בגן תות כבר טופל?")
      if (hintTokens.length > 0 && !/(?:מה פתוח|מה נשאר|איזה קריאות|כמה קריאות|what is open)/.test(lowQ)) {
        const ranked = rankMatchingOpenTickets(openList, hintTokens.join(' ')).filter(r => r.score >= 22);
        if (ranked.length > 0) {
          const top = ranked[0].ticket;
          const reply = en
            ? `Yes, "${top.title}" at ${gTitle} is still open (${top.status}).`
            : `כן, "${top.title}" ב${gTitle} עדיין פתוחה (${top.status}).`;
          return {
            raw: original,
            cleaned,
            intent: 'answer_question',
            reply,
            mood: '😮‍💨',
            breath: 'sigh',
            answerDetails: {
              title: en ? `Open match at ${gTitle}` : `סטטוס ב${gTitle}`,
              bullets: ranked.slice(0, 4).map(r => `${r.ticket.title} — ${r.ticket.status}${r.ticket.priority === 'דחופה' ? ' 🔴' : ''}`),
              siteId: g.id
            }
          };
        }
        const reply = en
          ? `No matching open ticket at ${gTitle} right now. Looks clear or already closed.`
          : `לא, אין כרגע קריאה פתוחה כזאת ב${gTitle}. או שכבר נסגרה או שעוד לא נפתחה.`;
        return {
          raw: original,
          cleaned,
          intent: 'answer_question',
          reply,
          mood: '😮‍💨',
          breath: 'sigh',
          answerDetails: {
            title: en ? `${gTitle} — Clear` : `${gTitle} — לא נמצאה פתוחה`,
            bullets: openList.length
              ? openList.slice(0, 4).map(t => `${t.title} (${t.status})`)
              : [en ? 'Zero open tickets at this site.' : 'אין בכלל קריאות פתוחות באתר הזה.'],
            siteId: g.id
          }
        };
      }

      // General site status question ("מה פתוח בגן תות?")
      const reply = openList.length
        ? (en
            ? `At ${gTitle} you have ${openList.length} open work orders. Top one is ${openList[0].title}.`
            : `ב${gTitle} יש כרגע ${openList.length} קריאות פתוחות. הראשונה היא ${openList[0].title}.`)
        : (en
            ? `${gTitle} is completely clean right now. Zero open tickets.`
            : `${gTitle} נקי לגמרי כרגע, אפס קריאות פתוחות. לפחות מקום אחד שקט.`);
      return {
        raw: original,
        cleaned,
        intent: 'answer_question',
        reply,
        mood: openList.length ? '😮‍💨' : '😏',
        breath: 'sigh',
        answerDetails: {
          title: en ? `${gTitle} (${openList.length} open)` : `${gTitle} (${openList.length} פתוחות)`,
          bullets: openList.length
            ? openList.slice(0, 6).map(t => `${t.title} — ${t.status}${t.priority === 'דחופה' ? ' 🔴' : ''}`)
            : [en ? 'No active defects at this site.' : 'נקי — אין תקלות פתוחות באתר הזה.'],
          siteId: g.id
        }
      };
    }

    // Live field status query ("כמה קריאות פתוחות?", "מה המצב היום?")
    if (intent === 'status_query') {
      const topic = (convMatch && convMatch.topic) || 'overview';
      const snap = computeLiveFieldSnapshot();
      return {
        raw: original,
        cleaned,
        intent: 'status_query',
        topic,
        snap,
        reply: buildStatusQueryReply(topic, snap)
      };
    }

    if (role === 'teacher' && (intent === 'add_to_route' || intent === 'close_ticket' || intent === 'add_shopping')) {
      return {
        raw: original,
        cleaned,
        intent,
        blockedByRole: true,
        roleMessage: intent === 'add_to_route'
          ? (isEn()
              ? 'Route & schedule planning is for Field Techs and Area Managers. I can open a work order or pull a site report for you.'
              : 'תכנון סבב ולו״ז פתוח רק לצוות השטח ומנהלי האזור. אני יכול לפתוח לך קריאה או להוציא דוח ליקויים למבנה שלך.')
          : intent === 'add_shopping'
            ? (isEn()
                ? 'The parts & supplies list is managed by Field Techs and Area Managers.'
                : 'רשימת הקניות וההצטיידות מנוהלת ע״י צוות השטח ומנהלי האזור.')
            : (isEn()
                ? 'Marking work orders as completed is available for Field Techs and Area Managers only.'
                : 'סימון קריאה כטופלה זמין לצוות השטח ולמנהלי האזור בלבד.')
      };
    }

    if (intent === 'open_ticket') {
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      let garden = siteHit ? siteHit.garden : null;
      if (!garden && teacherPinned.length === 1) {
        garden = teacherPinned[0];
      }
      const unmatchedSiteHint = garden ? '' : extractUnmatchedSiteHint(cleaned);
      const title = extractCleanTicketTitle(cleaned, garden);
      const category = (window.TenantEngine && window.TenantEngine.guessCategory)
        ? window.TenantEngine.guessCategory(title || cleaned)
        : 'כללי';
      const priority = detectPriorityFromText(cleaned);

      return {
        raw: original,
        cleaned,
        intent: 'open_ticket',
        gardenId: garden ? garden.id : '',
        unmatchedSiteHint,
        title,
        titleManuallyEdited: false,
        category,
        priority,
        notes: ''
      };
    }

    if (intent === 'add_to_route') {
      const dateInfo = extractTargetDateFromText(cleaned);
      const timeSlot = extractTimeWindowFromText(cleaned);
      let sitesClause = cleaned
        .replace(/^(?:תוסיף|הוסף|תכניס|הכנס|תשבץ|שבץ|שים|תשים|תתזמן|תזמן|תקבע|קבע|תצרף|צרף)\s+(?:לי\s+)?(?:בבקשה\s+)?(?:לסבב\s+שלי|לסבב|בסבב|לסיבוב|למסלול\s+שלי|למסלול|ללוז\s+שלי|ללוז|ללו״ז|ללו"ז|ליומן)\s*/i, '')
        .replace(/\b(?:בבקשה|לסבב\s+שלי|לסבב|בסבב|לסיבוב|למסלול\s+שלי|למסלול|ללוז\s+שלי|ללוז|ללו״ז|ללו"ז|ליומן|את|היום|להיום|מחר|למחר|מחרתיים|למחרתיים|בבוקר|בצהריים|אחהצ|ליום\s+[א-ת]+|ביום\s+[א-ת]+|יום\s+[א-ת]+|add\s+to\s+route|add\s+to\s+schedule|tomorrow|today)\b/gi, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();

      const matchedSites = findMultipleSitesInText(sitesClause || cleaned, sitesPool);
      const scheduleNotes = dateInfo.mode === 'schedule' ? extractScheduleNote(cleaned, matchedSites) : '';
      return {
        raw: original,
        cleaned,
        intent: 'add_to_route',
        gardenIds: matchedSites.map(g => g.id),
        targetMode: dateInfo.mode,
        dateIso: dateInfo.dateIso,
        dateLabel: dateInfo.label,
        timeSlot,
        scheduleNotes
      };
    }

    if (intent === 'close_ticket') {
      const idMatch = cleaned.match(/\b(MO-\d{3,})\b/i);
      if (idMatch && typeof tickets !== 'undefined') {
        const byId = tickets.find(t => String(t.id).toUpperCase() === idMatch[1].toUpperCase() && t.status !== 'טופלה');
        if (byId) {
          const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(byId) : {};
          return {
            raw: original,
            cleaned,
            intent: 'close_ticket',
            gardenId: ctx.garden ? ctx.garden.id : '',
            hint: idMatch[1],
            selectedTicketId: byId.id,
            closeNotes: ''
          };
        }
      }

      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const garden = siteHit ? siteHit.garden : null;
      const hint = extractCloseHint(cleaned, garden);
      const candidatesPool = getActiveTicketsForSite(garden);
      const ranked = rankMatchingOpenTickets(candidatesPool, hint);

      let selectedTicketId = '';
      if (ranked.length === 1) {
        selectedTicketId = ranked[0].ticket.id;
      } else if (ranked.length > 1 && ranked[0].score > 0 && (ranked[0].score >= ranked[1].score + 10 || ranked[1].score === 0)) {
        selectedTicketId = ranked[0].ticket.id;
      } else if (ranked.length > 0 && !garden && ranked[0].score >= 25) {
        selectedTicketId = ranked[0].ticket.id;
      }

      const finalGardenId = garden
        ? garden.id
        : (selectedTicketId && typeof resolveTicketContext === 'function'
            ? (resolveTicketContext(ranked[0].ticket).garden?.id || '')
            : '');

      return {
        raw: original,
        cleaned,
        intent: 'close_ticket',
        gardenId: finalGardenId,
        hint,
        selectedTicketId,
        closeNotes: ''
      };
    }

    if (intent === 'add_shopping') {
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const garden = siteHit ? siteHit.garden : null;
      const { itemName, qty } = extractShoppingDraft(cleaned, garden);
      const category = (typeof guessShoppingCategoryFromText === 'function')
        ? guessShoppingCategoryFromText(itemName || cleaned)
        : 'כללי';
      return {
        raw: original,
        cleaned,
        intent: 'add_shopping',
        gardenId: garden ? garden.id : '',
        itemName,
        qty,
        category,
        notes: ''
      };
    }

    if (intent === 'site_report') {
      const low = normText(cleaned);
      const fin = normHeFinals(low);

      const doneReportWords = [
        'טיפלתי', 'שטיפלתי', 'טיפלנו', 'שטיפלנו', 'טופל', 'טופלה', 'טופלו', 'שטופלו',
        'סגרתי', 'שסגרתי', 'סגורות', 'נסגר', 'נסגרו', 'שנסגרו',
        'בוצע', 'בוצעה', 'בוצעו', 'שבוצעו', 'ביצעתי', 'שביצעתי',
        'עשיתי', 'שעשיתי', 'עשינו', 'סיימתי', 'שסיימתי',
        'תיקנתי', 'שתיקנתי', 'תוקן', 'תוקנה', 'תוקנו', 'הושלם', 'הושלמה', 'הושלמו',
        'הספק', 'סוף יום', 'completed', 'closed', 'done', 'fixed', 'handled', 'i did'
      ];
      const urgentReportWords = ['דחוף', 'דחופה', 'דחופות', 'בהול', 'בהולות', 'קריטי', 'urgent'];
      const waitingReportWords = ['ממתין לחלק', 'ממתינות לחלק', 'חסר חלק', 'חלקים', 'waiting on parts'];
      const allStatusWords = ['כולל סגורות', 'הכל כולל', 'הכל', 'all tickets', 'all status'];

      let reportScope = 'active';
      if (hasAnyPhrase(low, fin, doneReportWords)) {
        reportScope = 'done';
      } else if (hasAnyPhrase(low, fin, urgentReportWords)) {
        reportScope = 'urgent';
      } else if (hasAnyPhrase(low, fin, waitingReportWords)) {
        reportScope = 'waiting';
      } else if (hasAnyPhrase(low, fin, allStatusWords) && !/(?:פתוח|פעיל|ליקויים|נשאר)/.test(low)) {
        reportScope = 'all';
      }

      const reportDateScope = extractReportDateScope(cleaned);

      const explicitlyAllSites = hasAnyPhrase(low, fin, [
        'כל הקריאות', 'כל העבודות', 'כל המשימות', 'כל התקלות', 'כל הליקויים',
        'כל האתרים', 'כל הגנים', 'כל המבנים', 'כל המוסדות', 'שטיפלתי', 'שסגרתי', 'שעשיתי', 'שביצעתי', 'all sites', 'all tickets'
      ]);

      let targetVal = '__ALL__';
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      if (siteHit && siteHit.garden && (!explicitlyAllSites || siteHit.score >= 65)) {
        targetVal = siteHit.garden.id;
      } else if (role === 'teacher' && teacherPinned.length === 1) {
        targetVal = teacherPinned[0].id;
      } else {
        const geo = findRegionOrTownInText(cleaned);
        if (geo.region) targetVal = 'region:' + geo.region;
        else if (geo.town) targetVal = 'town:' + geo.town;
        else targetVal = '__ALL__';
      }

      const askedForMine = hasAnyPhrase(low, fin, ['שטיפלתי', 'טיפלתי', 'שסגרתי', 'סגרתי', 'שעשיתי', 'עשיתי', 'שביצעתי', 'ביצעתי', 'שתיקנתי', 'תיקנתי', 'שלי', 'my ', 'i handled', 'i closed']);
      let actorScope = 'all';
      const draftObj = {
        raw: original,
        cleaned,
        intent: 'site_report',
        targetVal,
        reportScope,
        reportDateScope,
        actorScope: 'all',
        askedForMine
      };
      if (askedForMine && getCurrentUserActorName()) {
        const mineTest = getFilteredTicketsForReportDraft({ ...draftObj, actorScope: 'mine' });
        if (mineTest.length > 0) actorScope = 'mine';
      }
      draftObj.actorScope = actorScope;

      return draftObj;
    }

    return {
      raw: original,
      cleaned,
      intent: 'unknown'
    };
  }

  // ==================== EXECUTION ENGINE (USES EXISTING APP FUNCTIONS) ====================
  async function executeOpenTicket() {
    if (!currentDraft || currentDraft.intent !== 'open_ticket') return;
    if (window.BillingEngine && !window.BillingEngine.canWrite()) return;

    const gSel = document.getElementById('borisOpenGardenSel');
    const titleInp = document.getElementById('borisOpenTitleInp');
    const catSel = document.getElementById('borisOpenCatSel');
    const prioSel = document.getElementById('borisOpenPrioSel');

    const gId = (gSel ? gSel.value : currentDraft.gardenId) || '';
    const title = (titleInp ? titleInp.value : currentDraft.title || '').trim();
    const category = (catSel ? catSel.value : currentDraft.category) || 'כללי';
    const priority = (prioSel ? prioSel.value : currentDraft.priority) || 'רגילה';

    const g = getAllSitesPool().find(x => x.id === gId);
    if (!g) {
      alert(isEn() ? 'Please select a site first.' : 'בחר קודם את האתר לפני שפותחים קריאה.');
      if (gSel) gSel.focus();
      return;
    }
    if (!title) {
      alert(isEn() ? 'Please enter the issue description.' : 'תרשום בקצרה מה התקלה או המשימה.');
      if (titleInp) titleInp.focus();
      return;
    }

    const assignedTo = typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : 'לא משויך';
    const newObj = {
      id: typeof generateUniqueTicketId === 'function' ? generateUniqueTicketId() : ('MO-' + Date.now().toString().slice(-6)),
      town: g.town || 'כללי',
      kindergarten: typeof gardenTicketKey === 'function' ? gardenTicketKey(g) : getSiteTitle(g),
      category,
      title,
      description: '',
      priority,
      status: 'פתוחה',
      assigned_to: assignedTo,
      materials: [],
      photo_before: '',
      photo_after: '',
      notes: '',
      created_at: new Date().toISOString()
    };

    pushCommandHistory(currentDraft.raw);
    if (typeof saveTicket === 'function') {
      await saveTicket(newObj, `🛠️ ${getAssistantName()}: נפתחה קריאה ב${getSiteTitle(g)}`);
    }

    showExecutionSuccess(isEn()
      ? `Done. Opened work order at ${getSiteTitle(g)}: "${title}"`
      : `סגור — פתחתי קריאה ב${getSiteTitle(g)}: "${title}"`);
    speakBorisScenario('exec_open_ticket', { site: getSiteTitle(g) });
  }

  async function executeAddToRoute() {
    if (!currentDraft || currentDraft.intent !== 'add_to_route') return;
    if (getCurrentRoleKey() === 'teacher') return;

    const pool = getAllSitesPool();
    const selectedGardens = (currentDraft.gardenIds || [])
      .map(id => pool.find(g => g.id === id))
      .filter(Boolean);

    if (!selectedGardens.length) {
      alert(isEn() ? 'Please add at least one site.' : 'בחר לפחות אתר אחד להכניס לסבב.');
      return;
    }

    const mode = currentDraft.targetMode || 'route';
    const noteVal = (document.getElementById('borisRouteNotesInp')?.value || currentDraft.scheduleNotes || '').trim();
    const timeVal = (document.getElementById('borisRouteTimeInp')?.value || currentDraft.timeSlot || '').trim();

    if (mode === 'route') {
      if (typeof dailyRoute === 'undefined') return;
      if (!Array.isArray(dailyRoute.gardenIds)) dailyRoute.gardenIds = [];
      if (typeof getTodayIsoDateKey === 'function') dailyRoute.date = getTodayIsoDateKey();

      const addedNames = [];
      const alreadyNames = [];
      selectedGardens.forEach(g => {
        if (!dailyRoute.gardenIds.includes(g.id)) {
          dailyRoute.gardenIds.push(g.id);
          addedNames.push(getSiteTitle(g));
        } else {
          alreadyNames.push(getSiteTitle(g));
        }
      });

      if (typeof saveDailyRouteState === 'function') saveDailyRouteState();
      if (typeof renderAll === 'function') renderAll();

      pushCommandHistory(currentDraft.raw);
      const summary = addedNames.length
        ? (isEn()
            ? `Added to today's route: ${addedNames.join(', ')}`
            : `הכנסתי לך לסבב של היום: ${addedNames.join(', ')}`)
        : (isEn()
            ? `Already in today's route: ${alreadyNames.join(', ')}`
            : `כבר יושבים אצלך בסבב של היום: ${alreadyNames.join(', ')}`);
      showExecutionSuccess(summary, {
        extraBtnLabel: isEn() ? '🚐 Open Today\'s Route' : '🚐 פתח את הסבב של היום',
        extraBtnAction: "BorisAssistant.closeModal(); if(typeof openDailyRouteModal==='function') openDailyRouteModal('route');"
      });
      speakBorisScenario('exec_route', { isSched: false });
      return;
    }

    const dateVal = (document.getElementById('borisRouteDateInp')?.value || currentDraft.dateIso || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      alert(isEn() ? 'Please select a valid date.' : 'בחר תאריך תקין ללו״ז.');
      return;
    }
    if (window.BillingEngine && window.BillingEngine.canScheduleDate && !window.BillingEngine.canScheduleDate(dateVal, true)) {
      return;
    }
    if (typeof scheduleEditUnlocked !== 'undefined' && !scheduleEditUnlocked && getCurrentRoleKey() !== 'manager') {
      if (typeof openSchedulePinModal === 'function') openSchedulePinModal();
      return;
    }

    if (typeof flushPreviousUndoIfPending === 'function') await flushPreviousUndoIfPending();
    const namesJoined = selectedGardens.map(getSiteTitle).join(', ');
    const actionLbl = `🛠️ ${getAssistantName()}: שובצו ללו״ז (${dateVal}): ${namesJoined}`;
    const snap = typeof cloneStateSnapshot === 'function' ? cloneStateSnapshot(actionLbl) : null;

    selectedGardens.forEach((g, idx) => {
      const openAtG = getActiveTicketsForSite(g);
      const tIds = openAtG.map(t => t.id);
      const tTitles = {};
      openAtG.forEach(t => { tTitles[t.id] = t.title; });
      const rawItem = {
        id: typeof makeId === 'function' ? makeId('us' + idx) : ('us-' + Date.now() + '-' + idx),
        date: dateVal,
        region: g.region || (typeof regionsList !== 'undefined' && regionsList[0] ? regionsList[0] : ''),
        gardenId: g.id,
        gardenName: getSiteTitle(g),
        town: g.town || '',
        address: g.address || '',
        ticketIds: tIds,
        ticketTitles: tTitles,
        autoCreatedTicketId: '',
        assignedTo: typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : '',
        timeSlot: timeVal,
        notes: noteVal,
        done: false,
        created_at: new Date().toISOString()
      };
      const norm = typeof normalizeUpcomingScheduleItem === 'function' ? normalizeUpcomingScheduleItem(rawItem, idx) : rawItem;
      if (norm && typeof upcomingSchedule !== 'undefined' && Array.isArray(upcomingSchedule)) {
        upcomingSchedule.push(norm);
      }
    });

    if (typeof persistUpcomingScheduleState === 'function') {
      await persistUpcomingScheduleState(snap, actionLbl);
    }
    pushCommandHistory(currentDraft.raw);
    showExecutionSuccess(isEn()
      ? `Scheduled for ${dateVal}: ${namesJoined}`
      : `שיבצתי לך בלו״ז לתאריך ${dateVal}: ${namesJoined}`, {
      extraBtnLabel: isEn() ? '📅 Open Schedule' : '📅 פתח לו״ז קרוב',
      extraBtnAction: "BorisAssistant.closeModal(); if(typeof openUpcomingScheduleFromMenu==='function') openUpcomingScheduleFromMenu();"
    });
    speakBorisScenario('exec_route', { isSched: true, date: dateVal });
  }

  async function executeCloseTicket(openWorkModalInstead = false) {
    if (!currentDraft || currentDraft.intent !== 'close_ticket') return;
    if (getCurrentRoleKey() === 'teacher') return;

    const tid = currentDraft.selectedTicketId;
    if (!tid) {
      alert(isEn() ? 'Please select which ticket to mark as completed.' : 'סמן איזו קריאה לסגור.');
      return;
    }
    const t = (typeof tickets !== 'undefined' ? tickets : []).find(x => String(x.id) === String(tid));
    if (!t) return;

    pushCommandHistory(currentDraft.raw);

    if (openWorkModalInstead) {
      closeModal();
      if (typeof openWorkModal === 'function') {
        openWorkModal(t.id);
        setTimeout(() => {
          if (typeof selectWorkStatus === 'function') selectWorkStatus('טופלה');
        }, 60);
      }
      return;
    }

    const extraNote = (document.getElementById('borisCloseNoteInp')?.value || '').trim();
    const mergedNotes = extraNote
      ? (t.notes ? `${t.notes}\n${extraNote}` : extraNote)
      : (t.notes || '');

    if (typeof saveTicket === 'function') {
      await saveTicket({
        ...t,
        status: 'טופלה',
        notes: mergedNotes
      }, `🛠️ ${getAssistantName()}: סומנה כטופלה — ${t.title}`);
    }

    showExecutionSuccess(isEn()
      ? `Done & closed: "${t.title}"`
      : `טופל ונסגר: "${t.title}"`);
    speakBorisScenario('exec_close');
  }

  async function executeAddShopping() {
    if (!currentDraft || currentDraft.intent !== 'add_shopping') return;
    if (getCurrentRoleKey() === 'teacher') return;
    if (window.BillingEngine && !window.BillingEngine.canWrite()) return;

    const nameInp = document.getElementById('borisShopNameInp');
    const qtyInp = document.getElementById('borisShopQtyInp');
    const gSel = document.getElementById('borisShopGardenSel');
    const catSel = document.getElementById('borisShopCatSel');

    const name = (nameInp ? nameInp.value : currentDraft.itemName || '').trim();
    if (!name) {
      alert(isEn() ? 'Enter the item name.' : 'תרשום מה צריך לקנות.');
      if (nameInp) nameInp.focus();
      return;
    }
    const qty = Math.max(1, parseInt(qtyInp ? qtyInp.value : currentDraft.qty, 10) || 1);
    const gId = (gSel ? gSel.value : currentDraft.gardenId) || '';
    const g = gId ? getAllSitesPool().find(x => x.id === gId) : null;
    const category = (catSel ? catSel.value : currentDraft.category) || 'כללי';

    if (typeof flushPreviousUndoIfPending === 'function') await flushPreviousUndoIfPending();
    const label = `🛠️ ${getAssistantName()}: נוסף לקניות — ${name}`;
    const snap = typeof cloneStateSnapshot === 'function' ? cloneStateSnapshot(label) : null;

    const newItem = (typeof normalizeShoppingItem === 'function')
      ? normalizeShoppingItem({
          id: typeof makeId === 'function' ? makeId('shp') : ('shp-' + Date.now()),
          name,
          qty,
          category,
          gardenId: g ? g.id : '',
          gardenLabel: g ? getSiteTitle(g) : '',
          town: g ? (g.town || '') : '',
          region: g ? (g.region || '') : '',
          status: 'to_buy',
          created_at: new Date().toISOString()
        })
      : { id: 'shp-' + Date.now(), name, qty, category, status: 'to_buy' };

    if (typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems)) {
      shoppingItems.unshift(newItem);
    }
    if (typeof persistShoppingItemsState === 'function') {
      await persistShoppingItemsState(snap, label);
    }
    pushCommandHistory(currentDraft.raw);
    showExecutionSuccess(isEn()
      ? `Added to shopping list: ${name}${qty > 1 ? ' (x' + qty + ')' : ''}`
      : `רשמתי לך ברשימת קניות: ${name}${qty > 1 ? ' (×' + qty + ')' : ''}${g ? ' ← ' + getSiteTitle(g) : ''}`, {
      extraBtnLabel: isEn() ? '🛒 Open Supplies' : '🛒 פתח רשימת קניות',
      extraBtnAction: "BorisAssistant.closeModal(); if(typeof openShoppingModal==='function') openShoppingModal('list');"
    });
    speakBorisScenario('exec_shopping', { item: name });
  }

  function getDateScopeHumanLabel(dateScope) {
    const en = isEn();
    if (dateScope === 'today') return en ? 'Today' : 'היום';
    if (dateScope === 'yesterday') return en ? 'Yesterday' : 'אתמול';
    if (dateScope === 'week') return en ? 'Last 7 Days' : 'השבוע האחרון';
    if (dateScope === 'month') return en ? 'Last 30 Days' : 'החודש האחרון';
    return '';
  }

  function buildReportPreviewTextForDraft() {
    if (!currentDraft || currentDraft.intent !== 'site_report') return '';
    const list = getFilteredTicketsForReportDraft(currentDraft);
    if (!list.length) return '';

    let baseMsg = '';
    if (typeof buildMultiTicketsWhatsAppMessage === 'function') {
      baseMsg = buildMultiTicketsWhatsAppMessage(list);
    } else {
      baseMsg = list.map((t, i) => `${i + 1}. ${t.title} (${t.status})`).join('\n');
    }

    const dateLbl = getDateScopeHumanLabel(currentDraft.reportDateScope);
    if (dateLbl && baseMsg) {
      const lines = baseMsg.split('\n');
      const scopeTag = currentDraft.reportScope === 'done'
        ? (isEn() ? `Completed (${dateLbl})` : `שטופלו ${dateLbl}`)
        : (isEn() ? `(${dateLbl})` : `(${dateLbl})`);
      lines[0] = `${lines[0]} — ${scopeTag}`;
      return lines.join('\n');
    }
    return baseMsg;
  }

  function executeReportAction(actionType) {
    if (!currentDraft || currentDraft.intent !== 'site_report') return;
    const list = getFilteredTicketsForReportDraft(currentDraft);
    if (!list.length) {
      alert(isEn() ? 'No tickets match this filter.' : 'אין קריאות בסינון הזה.');
      return;
    }

    pushCommandHistory(currentDraft.raw);

    if (actionType === 'card') {
      closeModal(true);
      speakBorisScenario('exec_report_card', { count: list.length });
      if (typeof openCompletionCardModalMultiple === 'function') {
        openCompletionCardModalMultiple(list, { primaryId: String(list[0].id), autoExpandPicker: false });
      }
      return;
    }

    const previewTa = document.getElementById('borisReportPreviewTa');
    const msg = (previewTa && previewTa.value.trim()) ? previewTa.value.trim() : buildReportPreviewTextForDraft();
    if (!msg) return;

    if (actionType === 'copy') {
      speakBorisScenario('exec_report_copy', { count: list.length });
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(() => {
          const btn = document.getElementById('borisReportCopyBtn');
          if (btn) {
            btn.textContent = isEn() ? '✅ Copied!' : '✅ הועתק!';
            setTimeout(() => { btn.textContent = isEn() ? '📋 Copy' : '📋 העתק'; }, 2000);
          }
        }).catch(() => {});
      }
      return;
    }

    if (typeof openWhatsAppUrlSafe === 'function') {
      openWhatsAppUrlSafe(msg);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
    showExecutionSuccess(isEn()
      ? `Report (${list.length} items) is ready to send!`
      : `הדוח המרוכז (${list.length} קריאות) עלה לוואטסאפ — רק תבחר למי לשלוח.`);
    speakBorisScenario('exec_report_whatsapp', { count: list.length });
  }

  // ==================== BORIS GRUMPY SPEECH & EXHAUSTED BREATH ENGINE ====================
  function isVoiceEnabled() {
    try {
      const saved = (typeof orgStorageGet === 'function')
        ? orgStorageGet(VOICE_STORAGE_KEY)
        : localStorage.getItem(VOICE_STORAGE_KEY);
      if (saved === 'off' || saved === '0' || saved === 'false') return false;
    } catch (e) {}
    return true;
  }

  function setVoiceEnabled(enabled) {
    const val = enabled ? 'on' : 'off';
    try {
      if (typeof orgStorageSet === 'function') orgStorageSet(VOICE_STORAGE_KEY, val);
      else localStorage.setItem(VOICE_STORAGE_KEY, val);
    } catch (e) {}
    if (!enabled) stopBorisSpeech();
    updateVoiceToggleUi();
    updateCloudModeBadgeUi();
  }

  function toggleVoiceOutput() {
    const next = !isVoiceEnabled();
    setVoiceEnabled(next);
    if (next) {
      lastTtsDiagnostic = '';
      unlockBorisTtsSync();
      const line = isEn()
        ? 'Alright, alright... voice is back on. Just make it quick.'
        : 'אוף, בסדר... החזרתי את הקול. רק תעשה את זה קצר.';
      speakBoris(line, { breath: 'sigh', mood: '😮‍💨', fatigueDelta: 4 });
    } else {
      const line = isEn()
        ? 'Muted. Finally some peace and quiet.'
        : 'השתקת אותי. סוף סוף קצת שקט...';
      updateSpeechBubbleUi(line, '🤫', false);
    }
  }

  function updateVoiceToggleUi() {
    const btn = document.getElementById('borisVoiceToggleBtn');
    if (!btn) return;
    const on = isVoiceEnabled();
    btn.textContent = on ? '🔊' : '🔇';
    btn.title = on
      ? (isEn() ? 'Mute Boris voice' : 'השתק את הקול של בוריס')
      : (isEn() ? 'Unmute Boris voice' : 'הפעל את הקול של בוריס');
    btn.className = on
      ? 'bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-extrabold w-8 h-8 rounded-xl flex items-center justify-center transition'
      : 'bg-white/10 hover:bg-white/20 border border-white/15 text-stone-400 text-xs font-extrabold w-8 h-8 rounded-xl flex items-center justify-center transition';
  }

  function loadAvailableVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
    try {
      const v = window.speechSynthesis.getVoices();
      if (Array.isArray(v) && v.length) cachedVoices = v;
    } catch (e) {}
    return cachedVoices;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      loadAvailableVoices();
      window.speechSynthesis.onvoiceschanged = loadAvailableVoices;
    } catch (e) {}
  }

  function getVoicesForLang(enMode) {
    const voices = cachedVoices.length ? cachedVoices : loadAvailableVoices();
    if (!voices.length) return [];
    const langPrefixes = enMode ? ['en-us', 'en-gb', 'en'] : ['he-il', 'he', 'iw'];
    return voices.filter(v => {
      const l = String(v.lang || '').toLowerCase().replace('_', '-');
      return langPrefixes.some(p => l === p || l.startsWith(p + '-') || l.startsWith(p));
    });
  }

  function pickBorisVoice(enMode) {
    const matching = getVoicesForLang(enMode);
    if (!matching.length) return null;

    // Prefer male / veteran voices (Edge Avri, Windows Asaf, Android Google Hebrew, etc.)
    const maleHints = enMode
      ? ['guy', 'davis', 'david', 'mark', 'george', 'daniel', 'male', 'alex', 'fred', 'google us english']
      : ['avri', 'asaf', 'male', 'avi', 'dan', 'yossi', 'omer', 'guy', 'he-il-x-hed', 'he-il-x-heb', 'google'];

    for (let i = 0; i < maleHints.length; i++) {
      const h = maleHints[i];
      const hit = matching.find(v => String(v.name || '').toLowerCase().includes(h) || String(v.voiceURI || '').toLowerCase().includes(h));
      if (hit) return hit;
    }
    return matching[0];
  }

  // Must be called synchronously inside a user tap/click to unlock mobile Chrome/Android Web Audio & TTS
  function unlockBorisTtsSync() {
    try {
      const ctx = getBorisAudioCtx();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!borisHtmlAudioEl && typeof Audio !== 'undefined') {
        borisHtmlAudioEl = new Audio();
        borisHtmlAudioEl.preload = 'auto';
      }
    } catch (e) {}
    if (borisTtsUnlocked) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      loadAvailableVoices();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      borisTtsUnlocked = true;
    } catch (e) {}
  }

  // ==================== CLOUD AI BRAIN & HUMAN VOICE AUDIO ENGINE ====================
  function getBorisCloudEndpoint() {
    const cfg = (typeof window !== 'undefined' && window.MULTIORDER_CONFIG) ? window.MULTIORDER_CONFIG : {};
    if (cfg.BORIS_API_ENDPOINT) return String(cfg.BORIS_API_ENDPOINT).trim();
    const sbBase = String(cfg.SUPABASE_URL || (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '')).replace(/\/+$/, '');
    if (!sbBase) return '';
    return `${sbBase}/functions/v1/boris-brain`;
  }

  async function buildCloudRequestHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const cfg = (typeof window !== 'undefined' && window.MULTIORDER_CONFIG) ? window.MULTIORDER_CONFIG : {};
    const anonKey = String(cfg.SUPABASE_ANON_KEY || (typeof SUPABASE_ANON_KEY !== 'undefined' ? SUPABASE_ANON_KEY : '')).trim();
    if (anonKey) {
      headers['apikey'] = anonKey;
      headers['Authorization'] = `Bearer ${anonKey}`;
    }
    try {
      if (typeof sb !== 'undefined' && sb && sb.auth && sb.auth.getSession) {
        const { data } = await sb.auth.getSession();
        const tok = data && data.session && data.session.access_token;
        if (tok) headers['Authorization'] = `Bearer ${tok}`;
      }
    } catch (e) {}
    return headers;
  }

  function updateCloudModeBadgeUi() {
    const badge = document.getElementById('borisBrainBadge');
    if (!badge) return;
    const en = isEn();
    if (cloudBrainState === 'online_voice') {
      const provTag = cloudLastProvider === 'elevenlabs'
        ? 'ElevenLabs'
        : (cloudLastProvider === 'azure_neural' ? 'Azure' : 'Gemini');
      badge.textContent = en ? `🎙️ Boris (${provTag})` : `🎙️ בוריס (${provTag})`;
      badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-emerald-400/20 text-emerald-200 border-emerald-400/40';
    } else if (cloudBrainState === 'online_ai') {
      badge.textContent = en ? '🧠 Cloud AI' : '🧠 AI חכם';
      badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-sky-400/20 text-sky-200 border-sky-400/40';
    } else if (cloudBrainState === 'local') {
      badge.textContent = en ? '📡 Local' : '📡 מקומי';
      badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-white/10 text-stone-300 border-white/20';
    } else {
      badge.textContent = en ? '⚡ Smart' : '⚡ חכם';
      badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-amber-400/15 text-amber-200 border-amber-400/35';
    }
  }

  function base64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  function stopCloudAudioPlayback() {
    if (borisActiveAudioSrc) {
      try { borisActiveAudioSrc.stop(); } catch (e) {}
      try { borisActiveAudioSrc.disconnect(); } catch (e) {}
      borisActiveAudioSrc = null;
    }
    if (borisHtmlAudioEl) {
      try {
        borisHtmlAudioEl.pause();
        borisHtmlAudioEl.currentTime = 0;
      } catch (e) {}
    }
  }

  async function playCloudAudioBase64(audioBase64, audioMime = 'audio/mpeg') {
    if (!audioBase64 || !isVoiceEnabled() || isListening) return false;
    stopBorisSpeech(true);
    setBorisSpeakingUi(true);

    // Primary path: Web Audio API (only if AudioContext is truly running — never queue silently on a suspended context!)
    try {
      const ctx = getBorisAudioCtx();
      if (ctx) {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        if (ctx.state === 'running') {
          const ab = base64ToArrayBuffer(audioBase64);
          const decoded = await ctx.decodeAudioData(ab.slice(0));
          if (isListening || !isVoiceEnabled()) {
            setBorisSpeakingUi(false);
            return false;
          }
          const src = ctx.createBufferSource();
          src.buffer = decoded;
          src.connect(ctx.destination);
          borisActiveAudioSrc = src;
          src.onended = () => {
            if (borisActiveAudioSrc === src) borisActiveAudioSrc = null;
            setBorisSpeakingUi(false);
          };
          src.start(0);
          return true;
        }
      }
    } catch (e) {}

    // Fallback path: HTML5 Audio element
    try {
      const ab = base64ToArrayBuffer(audioBase64);
      const blob = new Blob([ab], { type: audioMime || 'audio/mpeg' });
      const url = URL.createObjectURL(blob);
      const el = borisHtmlAudioEl || new Audio();
      borisHtmlAudioEl = el;
      el.src = url;
      el.onended = () => {
        setBorisSpeakingUi(false);
        try { URL.revokeObjectURL(url); } catch (e) {}
      };
      el.onerror = () => {
        setBorisSpeakingUi(false);
        try { URL.revokeObjectURL(url); } catch (e) {}
      };
      await el.play();
      return true;
    } catch (e) {
      setBorisSpeakingUi(false);
      return false;
    }
  }

  function markCloudVoiceConfirmed(providerName) {
    cloudBrainState = 'online_voice';
    cloudLastProvider = providerName || 'cloud';
    try { localStorage.setItem(CLOUD_VOICE_OK_KEY, '1'); } catch (e) {}
    updateCloudModeBadgeUi();
  }

  function openBorisAudioDb() {
    if (borisAudioDbPromise) return borisAudioDbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    try { indexedDB.deleteDatabase('mo_boris_audio_cache_v1'); indexedDB.deleteDatabase('mo_boris_audio_cache_v2'); indexedDB.deleteDatabase('mo_boris_audio_cache_v3'); } catch (e) {}
    borisAudioDbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(AUDIO_IDB_NAME, 1);
        req.onupgradeneeded = () => {
          try {
            const db = req.result;
            if (!db.objectStoreNames.contains(AUDIO_IDB_STORE)) {
              db.createObjectStore(AUDIO_IDB_STORE, { keyPath: 'key' });
            }
          } catch (e) {}
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return borisAudioDbPromise;
  }

  async function getCachedClipPersistent(cacheKey) {
    if (cloudAudioCache.has(cacheKey)) {
      const hit = cloudAudioCache.get(cacheKey);
      if (!cloudLastProvider || !hit.voiceProvider || hit.voiceProvider === cloudLastProvider) return hit;
    }
    try {
      const db = await openBorisAudioDb();
      if (!db) return null;
      return await new Promise((resolve) => {
        try {
          const tx = db.transaction(AUDIO_IDB_STORE, 'readonly');
          const store = tx.objectStore(AUDIO_IDB_STORE);
          const req = store.get(cacheKey);
          req.onsuccess = () => {
            const rec = req.result;
            if (rec && rec.audioBase64 && (!cloudLastProvider || !rec.voiceProvider || rec.voiceProvider === cloudLastProvider)) {
              const entry = {
                audioBase64: rec.audioBase64,
                audioMime: rec.audioMime || 'audio/wav',
                voiceProvider: rec.voiceProvider || 'cloud'
              };
              cloudAudioCache.set(cacheKey, entry);
              resolve(entry);
            } else {
              resolve(null);
            }
          };
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    } catch (e) {
      return null;
    }
  }

  function saveClipPersistent(cacheKey, entry) {
    if (!cacheKey || !entry || !entry.audioBase64) return;
    if (cloudAudioCache.size > 40) {
      const firstKey = cloudAudioCache.keys().next().value;
      cloudAudioCache.delete(firstKey);
    }
    cloudAudioCache.set(cacheKey, entry);
    openBorisAudioDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(AUDIO_IDB_STORE, 'readwrite');
        const store = tx.objectStore(AUDIO_IDB_STORE);
        store.put({
          key: cacheKey,
          audioBase64: entry.audioBase64,
          audioMime: entry.audioMime || 'audio/wav',
          voiceProvider: entry.voiceProvider || 'cloud',
          ts: Date.now()
        });
      } catch (e) {}
    }).catch(() => {});
  }

  async function requestCloudTtsOnly(text) {
    if (!text || !isVoiceEnabled() || isListening) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    if (cloudBrainState === 'local' && Date.now() < cloudUnavailableUntilTs) return null;
    const endpoint = getBorisCloudEndpoint();
    if (!endpoint) return null;

    const cacheKey = `${isEn() ? 'en' : 'he'}|${cleanTextForTts(text)}`;
    const cached = await getCachedClipPersistent(cacheKey);
    if (cached) {
      markCloudVoiceConfirmed(cached.voiceProvider);
      return cached;
    }

    try {
      const headers = await buildCloudRequestHeaders();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 16500);
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({
          mode: 'tts_only',
          text,
          lang: isEn() ? 'en' : 'he',
          fatigue: borisFatigue
        })
      });
      clearTimeout(timer);
      if (resp.status === 404) {
        cloudBrainState = 'local';
        cloudUnavailableUntilTs = Date.now() + 180000;
        lastCloudTtsError = 'HTTP_404';
        updateCloudModeBadgeUi();
        return null;
      }
      if (!resp.ok) {
        lastCloudTtsError = `HTTP_${resp.status}`;
        return null;
      }
      const data = await resp.json();
      if (data && data.ok && data.audioBase64) {
        lastCloudTtsError = '';
        const entry = {
          audioBase64: data.audioBase64,
          audioMime: data.audioMime || 'audio/wav',
          voiceProvider: data.voiceProvider || 'cloud'
        };
        saveClipPersistent(cacheKey, entry);
        markCloudVoiceConfirmed(entry.voiceProvider);
        return entry;
      }
      lastCloudTtsError = (data && data.ttsError) ? String(data.ttsError) : 'NO_AUDIO_RETURNED';
    } catch (e) {
      lastCloudTtsError = (e && e.name === 'AbortError') ? 'CLIENT_TIMEOUT' : 'NETWORK_ERR';
    }
    return null;
  }

  function buildBorisCloudContextPayload() {
    const now = new Date();
    const heDays = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
    const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const pool = getAllSitesPool();
    const allTickets = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : [];
    const openTickets = allTickets.filter(t => t && t.status !== 'טופלה').slice(0, 90).map(t => {
      const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(t) : {};
      return {
        id: t.id,
        siteId: ctx.garden ? ctx.garden.id : '',
        siteName: ctx.displayName || t.kindergarten || '',
        title: t.title || '',
        status: t.status || 'פתוחה',
        priority: t.priority || 'רגילה',
        category: t.category || 'כללי',
        assignedTo: t.assigned_to || ''
      };
    });

    const routeIds = (typeof dailyRoute !== 'undefined' && Array.isArray(dailyRoute.gardenIds)) ? dailyRoute.gardenIds : [];
    const routeSites = routeIds.map(id => {
      const g = pool.find(x => x.id === id);
      return g ? getSiteTitle(g) : '';
    }).filter(Boolean);

    const shopPreview = (typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems))
      ? shoppingItems.filter(it => it && it.status !== 'bought').slice(0, 15).map(it => `${it.name}${it.qty > 1 ? ' x' + it.qty : ''}${it.gardenLabel ? ' (' + it.gardenLabel + ')' : ''}`)
      : [];

    const todayIso = toIsoDate(now);
    const schedPreview = (typeof upcomingSchedule !== 'undefined' && Array.isArray(upcomingSchedule))
      ? upcomingSchedule.filter(it => it && !it.done && (!it.date || it.date >= todayIso)).slice(0, 15).map(it => `${it.date}: ${it.gardenName || ''}${it.notes ? ' - ' + it.notes : ''}`)
      : [];

    const cats = (window.TenantEngine && window.TenantEngine.getCategories)
      ? window.TenantEngine.getCategories()
      : ['כללי', 'אינסטלציה', 'חשמל', 'מיזוג', 'נגרות ואלומיניום', 'מסגרות ובנייה', 'בטיחות וחצר'];

    return {
      todayIso,
      currentTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      dayOfWeek: isEn() ? enDays[now.getDay()] : `יום ${heDays[now.getDay()]}`,
      actorName: getCurrentUserActorName(),
      stats: computeLiveFieldSnapshot(),
      categories: cats,
      routeSites,
      shoppingPreview: shopPreview,
      schedulePreview: schedPreview,
      sites: pool.slice(0, 120).map(g => ({
        id: g.id,
        name: getSiteTitle(g),
        town: g.town || '',
        address: g.address || '',
        region: g.region || ''
      })),
      openTickets
    };
  }

  async function callBorisCloudBrain(rawText) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
    if (Date.now() < cloudUnavailableUntilTs) return null;
    const endpoint = getBorisCloudEndpoint();
    if (!endpoint) return null;

    try {
      const headers = await buildCloudRequestHeaders();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 22000);
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: ctrl.signal,
        body: JSON.stringify({
          mode: 'chat_and_parse',
          text: rawText,
          lang: isEn() ? 'en' : 'he',
          assistantName: getAssistantName(),
          role: getCurrentRoleKey(),
          fatigue: borisFatigue,
          wantAudio: isVoiceEnabled(),
          history: cloudConversationLog.slice(-6),
          context: buildBorisCloudContextPayload()
        })
      });
      clearTimeout(timer);

      if (resp.status === 404) {
        // Edge Function not deployed yet — stay local for 3 minutes before retrying
        cloudBrainState = 'local';
        cloudUnavailableUntilTs = Date.now() + 180000;
        updateCloudModeBadgeUi();
        return null;
      }
      if (!resp.ok) return null;
      const data = await resp.json();
      if (!data || !data.ok) return null;

      if (data.audioBase64) {
        markCloudVoiceConfirmed(data.voiceProvider || 'cloud');
      } else if (cloudBrainState !== 'online_voice') {
        cloudBrainState = 'online_ai';
        updateCloudModeBadgeUi();
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function convertCloudResponseToDraft(rawText, cloudData) {
    const role = getCurrentRoleKey();
    const intent = String(cloudData.intent || 'chat');
    const dr = cloudData.draft || {};
    const pool = getAllSitesPool();
    const validSiteId = (id) => (id && pool.some(g => g.id === id)) ? id : '';

    // Enforce teacher role guardrails even on cloud responses
    if (role === 'teacher' && (intent === 'add_to_route' || intent === 'close_ticket' || intent === 'add_shopping')) {
      return parseCommand(rawText, intent);
    }

    if (intent === 'voice_control') {
      return {
        raw: rawText,
        cleaned: rawText,
        intent: 'voice_control',
        action: dr.voiceAction || 'mute',
        cloudReply: cloudData.reply || ''
      };
    }

    if (intent === 'nav_action') {
      return {
        raw: rawText,
        cleaned: rawText,
        intent: 'nav_action',
        target: dr.navTarget || 'route',
        cloudReply: cloudData.reply || ''
      };
    }

    if (intent === 'answer_question') {
      return {
        raw: rawText,
        cleaned: rawText,
        intent: 'answer_question',
        reply: cloudData.reply || '',
        mood: cloudData.mood || '📊',
        breath: cloudData.breath || 'sigh',
        answerDetails: cloudData.answerDetails || null
      };
    }

    if (intent === 'chat') {
      return {
        raw: rawText,
        cleaned: rawText,
        intent: 'chat',
        topic: 'cloud_chat',
        reply: cloudData.reply || '',
        mood: cloudData.mood || '😮‍💨',
        breath: cloudData.breath || 'sigh'
      };
    }

    if (intent === 'open_ticket') {
      let gId = validSiteId(dr.gardenId);
      if (!gId) {
        const hit = findBestSiteInText(rawText, pool);
        if (hit && hit.garden) gId = hit.garden.id;
      }
      const g = pool.find(x => x.id === gId) || null;
      const cleanTitle = String(dr.title || '').trim() || extractCleanTicketTitle(stripWakeWordAndFillers(rawText), g);
      return {
        raw: rawText,
        cleaned: stripWakeWordAndFillers(rawText),
        intent: 'open_ticket',
        gardenId: gId,
        unmatchedSiteHint: gId ? '' : extractUnmatchedSiteHint(rawText),
        title: cleanTitle,
        titleManuallyEdited: false,
        category: dr.category || ((window.TenantEngine && window.TenantEngine.guessCategory) ? window.TenantEngine.guessCategory(cleanTitle) : 'כללי'),
        priority: ['רגילה', 'גבוהה', 'דחופה'].includes(dr.priority) ? dr.priority : detectPriorityFromText(rawText),
        notes: ''
      };
    }

    if (intent === 'add_to_route') {
      const ids = Array.isArray(dr.gardenIds) ? dr.gardenIds.map(validSiteId).filter(Boolean) : [];
      if (!ids.length && dr.gardenId && validSiteId(dr.gardenId)) ids.push(validSiteId(dr.gardenId));
      const fallbackDate = extractTargetDateFromText(rawText);
      const targetMode = (dr.targetMode === 'schedule' || dr.targetMode === 'route') ? dr.targetMode : fallbackDate.mode;
      return {
        raw: rawText,
        cleaned: stripWakeWordAndFillers(rawText),
        intent: 'add_to_route',
        gardenIds: ids.length ? ids : findMultipleSitesInText(rawText, pool).map(g => g.id),
        targetMode,
        dateIso: /^\d{4}-\d{2}-\d{2}$/.test(String(dr.dateIso || '')) ? dr.dateIso : fallbackDate.dateIso,
        dateLabel: dr.dateLabel || fallbackDate.label,
        timeSlot: dr.timeSlot || extractTimeWindowFromText(rawText),
        scheduleNotes: dr.scheduleNotes || ''
      };
    }

    if (intent === 'close_ticket') {
      const allT = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : [];
      let selId = dr.selectedTicketId && allT.some(t => String(t.id) === String(dr.selectedTicketId) && t.status !== 'טופלה')
        ? dr.selectedTicketId
        : '';
      let gId = validSiteId(dr.gardenId);
      if (selId && !gId) {
        const tObj = allT.find(t => String(t.id) === String(selId));
        if (tObj && typeof resolveTicketContext === 'function') gId = resolveTicketContext(tObj).garden?.id || '';
      }
      return {
        raw: rawText,
        cleaned: stripWakeWordAndFillers(rawText),
        intent: 'close_ticket',
        gardenId: gId,
        hint: dr.title || '',
        selectedTicketId: selId,
        closeNotes: dr.closeNotes || ''
      };
    }

    if (intent === 'add_shopping') {
      const gId = validSiteId(dr.gardenId);
      const localShop = extractShoppingDraft(stripWakeWordAndFillers(rawText), pool.find(x => x.id === gId) || null);
      return {
        raw: rawText,
        cleaned: stripWakeWordAndFillers(rawText),
        intent: 'add_shopping',
        gardenId: gId,
        itemName: String(dr.itemName || '').trim() || localShop.itemName,
        qty: Math.max(1, parseInt(dr.qty, 10) || localShop.qty || 1),
        category: dr.category || ((typeof guessShoppingCategoryFromText === 'function') ? guessShoppingCategoryFromText(dr.itemName || rawText) : 'כללי'),
        notes: ''
      };
    }

    if (intent === 'site_report') {
      const localRep = parseCommand(rawText, 'site_report');
      return {
        ...localRep,
        targetVal: dr.targetVal || localRep.targetVal || '__ALL__',
        reportScope: ['active', 'done', 'urgent', 'waiting', 'all'].includes(dr.reportScope) ? dr.reportScope : localRep.reportScope,
        reportDateScope: ['all', 'today', 'yesterday', 'week', 'month'].includes(dr.reportDateScope) ? dr.reportDateScope : localRep.reportDateScope,
        actorScope: (dr.actorScope === 'mine' || dr.actorScope === 'all') ? dr.actorScope : localRep.actorScope
      };
    }

    return parseCommand(rawText);
  }

  function getBorisAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!borisAudioCtx) borisAudioCtx = new AC();
      if (borisAudioCtx.state === 'suspended') {
        borisAudioCtx.resume().catch(() => {});
      }
      return borisAudioCtx;
    } catch (e) {
      return null;
    }
  }

  // Synthesize subtle weary sigh / panting via filtered pink noise (100% local, zero MP3s)
  function playBorisBreath(type = 'sigh') {
    if (!type || type === 'none' || !isVoiceEnabled()) return;
    const ctx = getBorisAudioCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      const schedulePuff = (startOffset, duration, startFreq, endFreq, peakGain) => {
        const sampleRate = ctx.sampleRate || 44100;
        const length = Math.max(1, Math.floor(sampleRate * duration));
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.08) * 1.4;
        }

        const src = ctx.createBufferSource();
        src.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now + startOffset);
        filter.frequency.setValueAtTime(startFreq, now + startOffset);
        filter.frequency.exponentialRampToValueAtTime(Math.max(120, endFreq), now + startOffset + duration);

        const gain = ctx.createGain();
        const atk = Math.min(0.08, duration * 0.2);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.linearRampToValueAtTime(peakGain, now + startOffset + atk);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        src.start(now + startOffset);
        src.stop(now + startOffset + duration + 0.02);
      };

      if (type === 'pant') {
        schedulePuff(0.0, 0.24, 820, 390, 0.10);
        schedulePuff(0.28, 0.28, 720, 300, 0.11);
      } else if (type === 'relief') {
        schedulePuff(0.0, 0.44, 620, 420, 0.09);
      } else {
        schedulePuff(0.0, 0.46, 880, 290, 0.11);
      }
    } catch (e) {}
  }

  function applyIdleFatigueRecovery() {
    const elapsedMin = Math.floor((Date.now() - lastBorisActivityTs) / 60000);
    if (elapsedMin > 0) {
      borisFatigue = Math.max(20, borisFatigue - elapsedMin * 6);
    }
    lastBorisActivityTs = Date.now();
  }

  function bumpBorisFatigue(delta = 14) {
    applyIdleFatigueRecovery();
    borisFatigue = Math.min(100, Math.max(8, borisFatigue + delta));
  }

  function getBorisStaminaPct() {
    return Math.max(5, Math.min(100, Math.round(100 - borisFatigue)));
  }

  function setBorisSpeakingUi(active) {
    isBorisSpeaking = Boolean(active);
    const av = document.getElementById('borisHeaderAvatar');
    const wave = document.getElementById('borisSpeakingWave');
    if (av) {
      av.classList.toggle('ring-2', isBorisSpeaking);
      av.classList.toggle('ring-amber-400', isBorisSpeaking);
    }
    if (wave) {
      wave.classList.toggle('hidden', !isBorisSpeaking);
    }
  }

  function stopBorisSpeech(forceCancel = true) {
    stopCloudAudioPlayback();
    if (borisSpeakTimer) {
      clearTimeout(borisSpeakTimer);
      borisSpeakTimer = null;
    }
    if (borisSpeakSafetyTimer) {
      clearTimeout(borisSpeakSafetyTimer);
      borisSpeakSafetyTimer = null;
    }
    borisActiveUtterance = null;
    if (forceCancel && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
        }
      } catch (e) {}
    }
    setBorisSpeakingUi(false);
  }

  function cleanTextForTts(text) {
    return String(text || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/["״׳*#_~`]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function updateSpeechBubbleUi(text, moodEmoji = '😮‍💨', showSpeakingWave = false) {
    const box = document.getElementById('borisSpeechBubble');
    if (!box) return;
    const en = isEn();
    const stamina = getBorisStaminaPct();
    const isExhausted = stamina <= 35;
    const barColor = stamina > 60 ? 'bg-amber-500' : (stamina > 30 ? 'bg-orange-500' : 'bg-rose-600');
    const staminaLabel = en
      ? (isExhausted ? `Exhausted: ${stamina}%` : `Energy: ${stamina}%`)
      : (isExhausted ? `גמור מעייפות: ${stamina}%` : `כוח: ${stamina}%`);

    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="bg-stone-900 text-stone-100 rounded-2xl p-3 border border-amber-500/50 shadow-sm space-y-2">
        <div class="flex items-start gap-2.5">
          <span class="text-xl leading-none shrink-0 mt-0.5">${esc(moodEmoji)}</span>
          <div class="flex-1 min-w-0">
            <div class="text-xs sm:text-[13px] font-bold text-amber-50 leading-snug">
              "${esc(text)}"
            </div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <span id="borisSpeakingWave" class="${showSpeakingWave ? '' : 'hidden'} text-[10px] font-extrabold text-amber-300 bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 rounded-full animate-pulse">${en ? 'Talking...' : 'מדבר...'}</span>
            <button type="button" onclick="BorisAssistant.replayLastLine()" title="${en ? 'Say again' : 'תגיד שוב'}" class="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 text-xs flex items-center justify-center transition">🔊</button>
          </div>
        </div>
        ${lastTtsDiagnostic ? `
          <div class="text-[10.5px] font-bold text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-xl px-2.5 py-1.5 leading-snug">
            ⚠️ ${esc(lastTtsDiagnostic)}
          </div>
        ` : ''}
        <div class="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
          <div class="flex items-center gap-2 flex-1 min-w-0">
            <span class="text-[10px] font-extrabold ${isExhausted ? 'text-rose-300' : 'text-stone-300'} whitespace-nowrap">${esc(staminaLabel)}</span>
            <div class="flex-1 max-w-[110px] h-1.5 bg-stone-700 rounded-full overflow-hidden">
              <div class="${barColor} h-full rounded-full transition-all duration-500" style="width: ${stamina}%"></div>
            </div>
          </div>
          <button type="button" onclick="BorisAssistant.giveCoffee()" class="shrink-0 ${isExhausted ? 'bg-amber-400 hover:bg-amber-300 text-stone-950 animate-pulse' : 'bg-white/10 hover:bg-white/20 text-amber-200'} text-[10px] font-extrabold px-2.5 py-1 rounded-lg transition">
            ☕ ${en ? 'Black Coffee' : 'קפה שחור'}
          </button>
        </div>
      </div>
    `;
  }

  function dispatchTtsUtterance(spokenText, breathType, isFallbackRetry = false) {
    if (isListening || !isVoiceEnabled()) {
      setBorisSpeakingUi(false);
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      lastTtsDiagnostic = isEn()
        ? 'This browser does not support voice output.'
        : 'הדפדפן הזה לא תומך בדיבור קולי.';
      updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
      return;
    }

    try {
      const enMode = isEn();
      const allVoices = loadAvailableVoices();
      const langVoices = getVoicesForLang(enMode);

      // If voices already loaded on this device and there is NO Hebrew voice at all (common on Windows Chrome)
      if (!enMode && allVoices.length > 0 && langVoices.length === 0) {
        lastTtsDiagnostic = 'במחשב/דפדפן הזה אין קול עברי מותקן — בטלפון אנדרואיד או ב-Edge יש קול עברי, או התקן חבילת דיבור עברית ב-Windows.';
      } else {
        lastTtsDiagnostic = '';
      }

      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = enMode ? 'en-US' : 'he-IL';
      if (!isFallbackRetry) {
        const chosenVoice = pickBorisVoice(enMode);
        if (chosenVoice) utter.voice = chosenVoice;
        const tiredFactor = Math.min(1, Math.max(0, borisFatigue / 100));
        utter.pitch = Number((0.88 - tiredFactor * 0.10).toFixed(2)); // Safe range 0.88 -> 0.78
        utter.rate = Number((0.95 - tiredFactor * 0.10).toFixed(2));  // Safe range 0.95 -> 0.85
      } else {
        // Fallback retry: let OS pick default voice & neutral pitch/rate
        utter.pitch = 1.0;
        utter.rate = 0.95;
      }
      utter.volume = 1.0;

      // Hold global reference to prevent Chrome/Android garbage-collecting the utterance mid-speech
      borisActiveUtterance = utter;

      let started = false;
      utter.onstart = () => {
        started = true;
        borisTtsUnlocked = true;
        if (!enMode && langVoices.length === 0 && allVoices.length > 0) {
          // OS spoke anyway
          lastTtsDiagnostic = '';
        }
        setBorisSpeakingUi(true);
        // Play subtle weary breath right when Boris starts speaking (never blocks TTS gesture!)
        if (!isFallbackRetry && breathType && breathType !== 'none') {
          playBorisBreath(breathType);
        }
      };

      utter.onend = () => {
        if (borisActiveUtterance === utter) borisActiveUtterance = null;
        if (borisSpeakSafetyTimer) { clearTimeout(borisSpeakSafetyTimer); borisSpeakSafetyTimer = null; }
        setBorisSpeakingUi(false);
      };

      utter.onerror = (ev) => {
        if (borisActiveUtterance === utter) borisActiveUtterance = null;
        if (borisSpeakSafetyTimer) { clearTimeout(borisSpeakSafetyTimer); borisSpeakSafetyTimer = null; }
        const errCode = ev && ev.error ? String(ev.error) : '';
        if (errCode === 'interrupted' || errCode === 'canceled') {
          setBorisSpeakingUi(false);
          return;
        }
        if (!isFallbackRetry) {
          dispatchTtsUtterance(spokenText, 'none', true);
          return;
        }
        setBorisSpeakingUi(false);
        if (errCode === 'not-allowed') {
          lastTtsDiagnostic = enMode
            ? 'Tap the 🔊 icon to allow voice playback.'
            : 'הדפדפן חסם השמעה אוטומטית — לחץ על 🔊 בבועה כדי לשמוע את בוריס.';
        } else if (errCode === 'language-unavailable' || errCode === 'voice-unavailable') {
          lastTtsDiagnostic = enMode
            ? 'No speech voice installed for this language on this device.'
            : 'אין קול עברי מותקן במכשיר/דפדפן זה (הגדרות מכשיר ← טקסט לדיבור / Speech Services by Google).';
        } else if (errCode) {
          lastTtsDiagnostic = enMode
            ? `Voice output error (${errCode}). Tap 🔊 to retry.`
            : `שגיאת קול (${errCode}) — ודא ש-Google TTS פעיל במכשיר ולחץ 🔊.`;
        }
        updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
      };

      // Only cancel if something is actively speaking/pending (avoids Chrome Android silent-drop bug!)
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      window.speechSynthesis.speak(utter);

      // Watchdog: if onstart never fired (common on Android if audio focus was still held or voice stalled)
      const estMs = Math.max(3800, Math.min(13000, spokenText.length * 110));
      borisSpeakSafetyTimer = setTimeout(() => {
        if (!started && !isFallbackRetry && isVoiceEnabled() && !isListening) {
          try { window.speechSynthesis.cancel(); } catch (e) {}
          dispatchTtsUtterance(spokenText, 'none', true);
          return;
        }
        if (!started && isFallbackRetry) {
          lastTtsDiagnostic = enMode
            ? 'Voice did not start. Check device Media Volume & TTS voice settings, then tap 🔊.'
            : 'הקול לא התחיל — בדוק ווליום מדיה, ש-Speech Services by Google מותקן עם עברית, ולחץ 🔊.';
          updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
        }
        setBorisSpeakingUi(false);
      }, started ? estMs : 1200);
    } catch (e) {
      setBorisSpeakingUi(false);
    }
  }

  function speakBoris(text, opts = {}) {
    const cleanDisplay = String(text || '').trim();
    if (!cleanDisplay) return;

    if (typeof opts.fatigueDelta === 'number' && opts.fatigueDelta !== 0) {
      bumpBorisFatigue(opts.fatigueDelta);
    }

    const stamina = getBorisStaminaPct();
    const mood = opts.mood || (stamina <= 30 ? '🥵' : (stamina <= 55 ? '😮‍💨' : '😤'));
    let breath = opts.breath;
    if (!breath) {
      breath = stamina <= 40 ? 'pant' : 'sigh';
    }

    let finalText = cleanDisplay;
    if (opts.allowExhaustedTail && stamina <= 35 && Math.random() < 0.72) {
      const tailsHe = [
        ' תן שנייה לנשום...',
        ' אין לי כבר אוויר היום...',
        ' נשבר לי הגב...',
        ' תביא איזה קפה שחור בחייאת...'
      ];
      const tailsEn = [
        ' Gimme a second to breathe...',
        ' My back is killing me...',
        ' I need black coffee...'
      ];
      const pool = isEn() ? tailsEn : tailsHe;
      finalText += pool[Math.floor(Math.random() * pool.length)];
    }

    lastBorisLine = finalText;
    lastBorisMood = mood;
    lastBorisBreath = breath;

    const spoken = cleanTextForTts(finalText);
    const cacheKey = `${isEn() ? 'en' : 'he'}|${spoken}`;
    lastBorisAudioCacheKey = cacheKey;

    // Cache incoming cloud human voice clip persistently (memory + IndexedDB) for instant 0ms replays
    if (opts.audioBase64) {
      saveClipPersistent(cacheKey, {
        audioBase64: opts.audioBase64,
        audioMime: opts.audioMime || 'audio/wav',
        voiceProvider: opts.voiceProvider || 'cloud'
      });
      markCloudVoiceConfirmed(opts.voiceProvider || 'cloud');
    }

    const memClip = cloudAudioCache.get(cacheKey) || null;
    const isOnlineNow = (typeof navigator === 'undefined' || navigator.onLine !== false);
    const hasCloudEndpoint = Boolean(getBorisCloudEndpoint());
    const preferCloudVoice = !opts.localOnly && !opts.skipCloudTtsFetch && hasCloudEndpoint && isOnlineNow && !(cloudBrainState === 'local' && Date.now() < cloudUnavailableUntilTs);
    const hasBrowserTts = typeof window !== 'undefined' && 'speechSynthesis' in window;
    const canSpeakAloud = isVoiceEnabled() && !isListening && !opts.silent && (Boolean(memClip) || preferCloudVoice || hasBrowserTts);

    const serverErrCode = opts.ttsError || '';
    const isTrulyOffline = !isOnlineNow || !hasCloudEndpoint || (cloudBrainState === 'local' && Date.now() < cloudUnavailableUntilTs);

    if (!canSpeakAloud && !hasBrowserTts && isVoiceEnabled() && !opts.silent) {
      lastTtsDiagnostic = isEn()
        ? 'This browser does not support voice synthesis.'
        : 'הדפדפן הזה לא תומך בהקראה קולית.';
    } else if (memClip) {
      lastTtsDiagnostic = '';
    } else if (opts.skipCloudTtsFetch && !isTrulyOffline) {
      // Server already attempted Gemini TTS and failed (e.g., 429 rate limit) — do NOT break character with robotic browser voice!
      const errTag = serverErrCode ? ` (${serverErrCode})` : '';
      lastTtsDiagnostic = isEn()
        ? `Boris is catching his breath${errTag} — tap 🔊 in a few seconds.`
        : `בוריס תופס אוויר — עומס רגעי${errTag}. לחץ 🔊 בעוד כמה שניות.`;
    } else if (preferCloudVoice) {
      lastTtsDiagnostic = '';
    }

    updateSpeechBubbleUi(finalText, mood, Boolean(memClip || preferCloudVoice || (isTrulyOffline && canSpeakAloud)));

    if (!canSpeakAloud || !spoken) return;

    if (borisSpeakTimer) { clearTimeout(borisSpeakTimer); borisSpeakTimer = null; }
    if (borisSpeakSafetyTimer) { clearTimeout(borisSpeakSafetyTimer); borisSpeakSafetyTimer = null; }

    // Path A: Instant playback from memory cache (0ms, exact original Boris voice)
    if (memClip && memClip.audioBase64) {
      playCloudAudioBase64(memClip.audioBase64, memClip.audioMime).then(ok => {
        if (!ok && lastBorisAudioCacheKey === cacheKey) {
          lastTtsDiagnostic = isEn()
            ? 'Browser blocked audio — tap 🔊 to hear Boris.'
            : 'הדפדפן חסם השמעה — לחץ על 🔊 בבועה כדי לשמוע.';
          updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
          setBorisSpeakingUi(false);
        }
      });
      return;
    }

    // If cloud brain already ran and Gemini TTS failed while online, stay silent cleanly (NEVER switch to a different voice!)
    if (opts.skipCloudTtsFetch && !isTrulyOffline) {
      setBorisSpeakingUi(false);
      return;
    }

    // Path B: Original Boris Cloud Voice (checks IndexedDB persistent cache -> 1 clean cloud TTS call)
    if (preferCloudVoice) {
      setBorisSpeakingUi(true);
      requestCloudTtsOnly(spoken).then(clip => {
        if (lastBorisAudioCacheKey !== cacheKey || isListening || !isVoiceEnabled()) {
          if (lastBorisAudioCacheKey === cacheKey) setBorisSpeakingUi(false);
          return;
        }
        if (clip && clip.audioBase64) {
          lastTtsDiagnostic = '';
          playCloudAudioBase64(clip.audioBase64, clip.audioMime).then(ok => {
            if (!ok && lastBorisAudioCacheKey === cacheKey) {
              lastTtsDiagnostic = isEn()
                ? 'Browser blocked audio — tap 🔊 to hear Boris.'
                : 'הדפדפן חסם השמעה — לחץ על 🔊 בבועה כדי לשמוע.';
              updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
              setBorisSpeakingUi(false);
            }
          });
          return;
        }
        // Only fall back to device voice if genuinely offline or Edge Function missing (404)
        if (cloudBrainState === 'local' || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
          if (hasBrowserTts) dispatchTtsUtterance(spoken, breath, false);
          else setBorisSpeakingUi(false);
          return;
        }
        const errTag = lastCloudTtsError ? ` (${lastCloudTtsError})` : '';
        lastTtsDiagnostic = isEn()
          ? `Boris is catching his breath${errTag} — tap 🔊 in a few seconds.`
          : `בוריס תופס אוויר — עומס רגעי${errTag}. לחץ 🔊 בעוד כמה שניות.`;
        setBorisSpeakingUi(false);
        updateSpeechBubbleUi(lastBorisLine, lastBorisMood, false);
      });
      return;
    }

    // Path C: Offline-only browser TTS fallback
    if (!hasBrowserTts) return;
    const delayMs = Number(opts.delayMs || 0);
    if (delayMs > 0) {
      borisSpeakTimer = setTimeout(() => {
        borisSpeakTimer = null;
        dispatchTtsUtterance(spoken, breath, false);
      }, delayMs);
    } else {
      dispatchTtsUtterance(spoken, breath, false);
    }
  }

  function pickLine(arr) {
    if (!Array.isArray(arr) || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function speakBorisScenario(scenario, vars = {}) {
    const en = isEn();
    const site = vars.site || (en ? 'that site' : 'האתר הזה');
    const count = typeof vars.count === 'number' ? vars.count : 0;
    const date = vars.date || '';
    const item = vars.item || '';

    const heBank = {
      open_modal: borisFatigue >= 60 ? [
        'עוד פעם אתה? רק נשענתי שנייה על הקיר... נו, מה צריך?'
      ] : [
        'אוף... מה עכשיו? רק התיישבתי שנייה...',
        'נו, דבר מהר, אין לי כוח לסיפורים ארוכים.'
      ],
      draft_open_ticket: vars.site ? [
        `בסדר, בסדר... מכין לך פתיחת קריאה ב${site}. תבדוק ותאשר לפני שאני נרדם.`,
        `אוף, עוד תקלה ב${site}... הכנתי לך את הקריאה, רק תלחץ אישור.`,
        `יאללה, רשמתי לך טיוטה לקריאה ב${site}. תאשר ונסיים עם זה.`
      ] : [
        'לא זיהיתי באיזה אתר זה... אין לי כוח לנחש, תבחר מהרשימה.',
        'איפה זה קרה? בחייאת תבחר את האתר מהרשימה ונפתח.'
      ],
      exec_open_ticket: [
        `אני פותח לך את הקריאה ב${site}. זהו, רשום. תן לי רגע לנוח.`,
        `יאללה, פתחתי לך את הקריאה ב${site}. עוד עבודה על הראש...`,
        `סגור, הקריאה ב${site} פתוחה. רק שלא יפתחו עוד עשר היום.`
      ],
      draft_report: count > 0 ? [
        `אוף... טוב, אני מכין לך דוח מרוכז עם ${count} קריאות. הכל מוכן פה, רק תשלח ותעזוב אותי בשקט.`,
        `יאללה, ריכזתי לך ${count} קריאות לדוח אחד. תעיף מבט ותשלח.`,
        `בסדר, הכנתי לך את הדוח המרוכז, ${count} קריאות בפנים. רק תלחץ שליחה.`
      ] : [
        'חיפשתי בכל הארכיון, אין כלום בסינון הזה. לפחות עבודה אחת פחות היום...',
        'אין פה קריאות בתאריך הזה. תנסה לשנות למעלה לכל התאריכים, אני גמור.'
      ],
      draft_report_loading: [
        'שנייה, תן לי לנשום... אני שולף לך את הארכיון מהענן ומכין דוח מרוכז.'
      ],
      exec_report_whatsapp: [
        `העליתי לך את הדוח המרוכז לוואטסאפ. תעביר למי שצריך, אני הולך לשבת רגע.`,
        `זהו, הדוח עם ${count} קריאות עלה לוואטסאפ. סיימתי פה.`
      ],
      exec_report_copy: [
        'העתקתי לך את הדוח. תדביק איפה שבא לך, רק תן לי לנשום.'
      ],
      exec_report_card: [
        'פותח לך כרטיס ממותג. הכל צריך להיראות יפה היום, אה...'
      ],
      draft_route: vars.isSched ? [
        `בסדר, מכין לך שיבוץ בלוז לתאריך ${date}. תאשר ונמשיך.`,
        `עוד נסיעות... הכנתי לך לוז לתאריך ${date}, תבדוק ותאשר.`
      ] : [
        `עוד סיבובים על הכביש... הכנתי לך ${count} תחנות לסבב של היום. תאשר.`,
        `יאללה, שמתי לך ${count} אתרים בטיוטה לסבב. תאשר לפני שנגמר לי הכוח.`
      ],
      exec_route: vars.isSched ? [
        `שיבצתי לך בלוז לתאריך ${date}. רשום, סגור, נגמר הסיפור.`,
        `הכנסתי לך ללוז. רק שלא תשכח לצאת בזמן.`
      ] : [
        'הכנסתי לך לסבב של היום. רק הדלק והפקקים מעייפים אותי...',
        'סגור, הוספתי לך לסבב. סע בזהירות ותן לי רגע לנוח.'
      ],
      draft_close: [
        'אה, סוף סוף משהו נגמר היום! תבדוק שזאת הקריאה הנכונה ותאשר סגירה.',
        'ברוך השם, קריאה אחת פחות. תאשר לי לסגור אותה.'
      ],
      exec_close: [
        'סגרתי לך את הקריאה. ברוך שפטרנו, אחת ירדה מהגב.',
        'טופל ונסגר. הלוואי שכל היום היה נגמר ככה מהר.'
      ],
      draft_shopping: [
        `עוד קניות... הכנתי לך את ${item || 'הפריט'} לרשימת ההצטיידות. תאשר.`
      ],
      exec_shopping: [
        `רשמתי לך ברשימת קניות. רק תזכור באמת לקנות את זה...`
      ],
      unknown: [
        'מה? לא הבנתי מילה, אני עייף מדי בשביל חידות... תבחר פה למטה מה רצית.',
        'שמע, הראש שלי כבר לא עובד היום... תלחץ למטה על הפעולה שרצית.'
      ],
      blocked_role: [
        'אין לך הרשאה לזה, ואין לי כוח לריב עם המערכת. דבר עם המנהל.'
      ],
      coffee: [
        'אחח... סוף סוף קפה שחור בלי סוכר. תודה אחי, חזרו לי קצת הכוחות. נו, מה עוד?',
        'או! עכשיו יש על מה לדבר. יאללה, זרקתי את העייפות לשתי דקות, תן פקודה.'
      ]
    };

    const enBank = {
      open_modal: borisFatigue >= 60 ? [
        'Again? I literally just leaned against the wall... alright, what now?',
        'Man, I am wiped out today... make it quick, I am listening.'
      ] : [
        'Ugh... what now? I just sat down for a second...',
        'Alright, talk fast, I got zero energy for long stories.',
        'What broke this time? Go ahead, I am listening...'
      ],
      draft_open_ticket: vars.site ? [
        `Alright, alright... preparing a work order at ${site}. Check it and confirm before I fall asleep.`
      ] : [
        'Did not catch which site... too tired to guess, pick it from the list.'
      ],
      exec_open_ticket: [
        `Opening the work order at ${site} for you. Done. Now let me catch my breath.`,
        `Work order at ${site} is open. One more job on the pile...`
      ],
      draft_report: count > 0 ? [
        `Ugh... alright, I am preparing a consolidated report with ${count} items. Just hit send and let me rest.`
      ] : [
        'Nothing matched that filter. Hey, less work for me today...'
      ],
      draft_report_loading: [
        'Hold on, let me catch my breath... pulling the closed archive and building your report.'
      ],
      exec_report_whatsapp: [
        `Sent your report of ${count} items to WhatsApp. I am going to sit down.`
      ],
      exec_report_copy: [
        'Copied the report. Paste it wherever, just give me a minute.'
      ],
      exec_report_card: [
        'Opening the branded card. Everything has to look fancy these days...'
      ],
      draft_route: vars.isSched ? [
        `Alright, preparing your schedule for ${date}. Check it and confirm.`
      ] : [
        `More driving... lined up ${count} stops for today's route. Confirm it.`
      ],
      exec_route: vars.isSched ? [
        `Scheduled it for ${date}. Written down, done.`
      ] : [
        'Added to today\'s route. Just thinking about traffic makes me tired...'
      ],
      draft_close: [
        'Finally, something is actually finished! Confirm so I can close it.'
      ],
      exec_close: [
        'Ticket closed. One less headache off our back.'
      ],
      draft_shopping: [
        `More supplies to buy... lined up ${item || 'the item'}. Hit confirm.`
      ],
      exec_shopping: [
        'Added to the supplies list. Just remember to actually pick it up.'
      ],
      unknown: [
        'Huh? Did not catch that, way too tired for riddles... tap what you want below.'
      ],
      blocked_role: [
        'No permission for that, and I am too tired to argue with the system.'
      ],
      coffee: [
        'Ahh... black coffee, no sugar. Thanks, got a little life back in me. What is next?'
      ]
    };

    const bank = en ? enBank : heBank;
    const line = pickLine(bank[scenario]);
    if (!line) return;

    const deltaMap = {
      open_modal: 5,
      draft_open_ticket: 10,
      exec_open_ticket: 18,
      draft_report: 12,
      draft_report_loading: 6,
      exec_report_whatsapp: 14,
      exec_report_copy: 8,
      exec_report_card: 12,
      draft_route: 10,
      exec_route: 16,
      draft_close: 6,
      exec_close: 8,
      draft_shopping: 8,
      exec_shopping: 12,
      unknown: 10,
      blocked_role: 6,
      coffee: 0
    };

    const breathType = scenario === 'coffee'
      ? 'relief'
      : (scenario.startsWith('exec_') || borisFatigue >= 55 ? 'pant' : 'sigh');

    speakBoris(line, {
      breath: breathType,
      mood: scenario === 'coffee' ? '☕' : (scenario === 'draft_close' || scenario === 'exec_close' ? '😮‍💨' : undefined),
      fatigueDelta: deltaMap[scenario] || 8,
      allowExhaustedTail: scenario.startsWith('exec_') || scenario === 'draft_report',
      delayMs: vars.delayMs || 0
    });
  }

  function giveCoffee() {
    unlockBorisTtsSync();
    lastTtsDiagnostic = '';
    borisFatigue = 10;
    lastBorisActivityTs = Date.now();
    speakBorisScenario('coffee');
  }

  function replayLastLine() {
    if (!lastBorisLine) return;
    unlockBorisTtsSync();
    lastTtsDiagnostic = '';
    if (!isVoiceEnabled()) setVoiceEnabled(true);
    speakBoris(lastBorisLine, { breath: lastBorisBreath || 'sigh', mood: lastBorisMood || '😮‍💨', fatigueDelta: 3 });
  }

  // ==================== VOICE RECOGNITION (WEB SPEECH API) ====================
  function stopVoiceListening() {
    if (recognition) {
      try { recognition.stop(); } catch (e) {}
    }
    isListening = false;
    updateVoiceButtonUi();
  }

  function toggleVoiceListening() {
    if (isListening) {
      stopVoiceListening();
      return;
    }
    unlockBorisTtsSync();
    stopBorisSpeech();
    updateSpeechBubbleUi(
      isEn() ? 'Listening... keep it short, I am wiped out.' : 'שומע... דבר קצר ולעניין, אין לי כוח להרצאות.',
      '👂',
      false
    );
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert(isEn()
        ? 'Voice recognition is not supported in this browser. You can type or use your keyboard microphone.'
        : 'הדפדפן כאן לא תומך במיקרופון מובנה — תקליד או תלחץ על המיקרופון במקלדת של הטלפון.');
      return;
    }

    try {
      recognition = new SpeechRec();
      recognition.lang = isEn() ? 'en-US' : 'he-IL';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      const inp = document.getElementById('borisCommandInput');
      let finalTranscript = '';

      recognition.onstart = () => {
        isListening = true;
        updateVoiceButtonUi();
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const tr = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalTranscript += tr + ' ';
          else interim += tr;
        }
        const combined = (finalTranscript + interim).trim();
        if (inp && combined) inp.value = combined;
      };

      recognition.onerror = (ev) => {
        isListening = false;
        updateVoiceButtonUi();
        if (ev && ev.error === 'not-allowed') {
          alert(isEn()
            ? 'Microphone permission denied. Allow microphone access in browser settings.'
            : 'המיקרופון חסום בדפדפן — תאשר הרשאת מיקרופון בהגדרות.');
        }
      };

      recognition.onend = () => {
        isListening = false;
        updateVoiceButtonUi();
        const textNow = (inp ? inp.value : '').trim();
        if (textNow) analyzeInputCommand(textNow, '', { afterMic: true });
      };

      recognition.start();
    } catch (e) {
      isListening = false;
      updateVoiceButtonUi();
    }
  }

  function updateVoiceButtonUi() {
    const btn = document.getElementById('borisMicBtn');
    const statusEl = document.getElementById('borisVoiceStatus');
    if (!btn) return;
    const en = isEn();
    if (isListening) {
      btn.className = 'shrink-0 w-12 h-12 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white shadow-lg flex items-center justify-center text-xl animate-pulse transition';
      btn.title = en ? 'Stop listening' : 'עצור הקלטה';
      if (statusEl) {
        statusEl.textContent = en ? '🎙️ Listening... Tell me what you need' : `🎙️ שומע אותך, דבר אל ${getAssistantName()}...`;
        statusEl.classList.remove('hidden');
      }
    } else {
      btn.className = 'shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-600 to-amber-700 hover:brightness-110 active:scale-95 text-white shadow-md flex items-center justify-center text-xl transition';
      btn.title = en ? 'Speak command' : 'דבר פקודה במיקרופון';
      if (statusEl) statusEl.classList.add('hidden');
    }
  }

  // ==================== MODAL & FLOATING BUTTON UI ====================
  function ensureDomInjected() {
    if (modalInjected) return;
    modalInjected = true;

    const fab = document.createElement('button');
    fab.id = 'borisFabBtn';
    fab.type = 'button';
    fab.setAttribute('onclick', 'BorisAssistant.openModal()');
    fab.className = 'hidden fixed bottom-20 left-3.5 z-40 rounded-full pl-3.5 pr-1.5 py-1.5 shadow-xl border-2 flex items-center gap-2 active:scale-95 transition';
    document.body.appendChild(fab);

    const modal = document.createElement('div');
    modal.id = 'borisAssistantModal';
    modal.style.zIndex = '85';
    modal.className = 'hidden fixed inset-0 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    modal.innerHTML = `
      <div class="bg-stone-50 w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden border border-stone-300">
        <!-- Rugged Workshop Header -->
        <div class="bg-gradient-to-l from-stone-900 via-stone-800 to-slate-900 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0 border-b-2 border-amber-500">
          <div class="flex items-center gap-3 min-w-0">
            <div class="relative shrink-0">
              <div id="borisHeaderAvatar" class="w-[52px] h-[52px] rounded-2xl shadow-lg overflow-hidden">${getBorisAvatarSvg(52)}</div>
              <span class="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-stone-900"></span>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 id="borisModalNameTitle" class="text-base sm:text-lg font-extrabold text-white leading-tight">בוריס</h3>
                <span id="borisRoleBadge" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border">👔 מנהל אזור</span>
                <span id="borisBrainBadge" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-amber-400/15 text-amber-200 border-amber-400/35">⚡ חכם</span>
              </div>
              <p id="borisModalSubtitle" class="text-[11px] font-semibold text-amber-200/90 truncate mt-0.5">איש שטח ותיק • תגיד מה צריך, אני סוגר לך פינה</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" id="borisVoiceToggleBtn" onclick="BorisAssistant.toggleVoiceOutput()" title="השתק / הפעל קול" class="bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-extrabold w-8 h-8 rounded-xl flex items-center justify-center transition">🔊</button>
            <button type="button" onclick="BorisAssistant.promptRename()" title="שנה שם" class="bg-white/10 hover:bg-white/20 border border-white/15 text-stone-100 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">✏️ שם</button>
            <button type="button" onclick="BorisAssistant.closeModal()" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold flex items-center justify-center">✕</button>
          </div>
        </div>

        <div class="p-4 sm:p-5 flex-1 flex flex-col space-y-3.5 min-h-0">
          <!-- Input + Voice Row -->
          <form id="borisCommandForm" onsubmit="BorisAssistant.submitForm(event)" class="space-y-2 shrink-0">
            <div class="flex items-center gap-2">
              <button type="button" id="borisMicBtn" onclick="BorisAssistant.toggleVoice()" class="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-600 to-amber-700 hover:brightness-110 active:scale-95 text-white shadow-md flex items-center justify-center text-xl transition" title="דבר פקודה">🎤</button>
              <input id="borisCommandInput" type="text" autocomplete="off" data-lpignore="true" placeholder="דבר או תקליד מה צריך לעשות..." class="flex-1 min-w-0 bg-white border-2 border-stone-300 focus:border-amber-600 rounded-2xl px-3.5 py-3 text-xs sm:text-sm font-bold text-slate-900 outline-none shadow-2xs" />
              <button type="submit" id="borisRunBtn" class="shrink-0 bg-stone-900 hover:bg-stone-800 active:scale-95 text-amber-300 font-extrabold text-xs px-3.5 py-3 rounded-2xl shadow-sm transition">⚡ הרץ</button>
            </div>
            <div id="borisVoiceStatus" class="hidden text-center text-xs font-extrabold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl py-1.5 px-3"></div>
          </form>

          <!-- Scrollable Body -->
          <div id="borisBodyScroll" class="overflow-y-auto flex-1 space-y-3 pr-0.5">
            <div id="borisSpeechBubble" class="hidden"></div>
            <div id="borisFeedbackBox" class="hidden"></div>
            <div id="borisPreviewArea"></div>
            <div id="borisExamplesSection" class="space-y-2"></div>
            <div id="borisHistorySection" class="hidden space-y-1.5"></div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function refreshUi() {
    ensureDomInjected();
    const en = isEn();
    const name = getAssistantName();
    const premium = isPremiumAllowed();
    const shell = document.getElementById('lockedAppShell');
    const isAuth = Boolean(typeof isAuthenticatedSession !== 'undefined' && isAuthenticatedSession && shell && !shell.classList.contains('hidden'));
    const mapFull = Boolean(typeof isAdminMapFullscreen === 'function' && isAdminMapFullscreen());

    const fab = document.getElementById('borisFabBtn');
    if (fab) {
      const sideCls = en ? 'right-3.5' : 'left-3.5';
      const padCls = en ? 'pr-3.5 pl-1.5' : 'pl-3.5 pr-1.5';
      if (premium) {
        fab.className = `fixed bottom-20 ${sideCls} z-40 rounded-full ${padCls} py-1.5 shadow-xl border-2 border-amber-500 bg-gradient-to-l from-stone-900 via-stone-800 to-slate-900 text-white flex items-center gap-2 active:scale-95 transition${(!isAuth || mapFull) ? ' hidden' : ''}`;
        fab.innerHTML = `<span class="relative">${getBorisAvatarSvg(34)}<span class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-stone-900"></span></span><span class="text-xs font-extrabold tracking-tight text-amber-100">${esc(name)}</span>`;
      } else {
        fab.className = `fixed bottom-20 ${sideCls} z-40 rounded-full ${padCls} py-1.5 shadow-lg border-2 border-amber-400/90 bg-stone-900/95 text-white flex items-center gap-1.5 active:scale-95 transition${(!isAuth || mapFull) ? ' hidden' : ''}`;
        fab.innerHTML = `<span>${getBorisAvatarSvg(30)}</span><span class="text-xs font-extrabold text-stone-100">${esc(name)}</span><span class="bg-amber-400 text-slate-950 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">👑</span>`;
      }
    }

    const menuBtn = document.getElementById('menuBorisBtn');
    const menuAv = document.getElementById('menuBorisAvatar');
    const menuLbl = document.getElementById('menuBorisLabel');
    const menuBadge = document.getElementById('menuBorisBadge');
    if (menuAv) menuAv.innerHTML = getBorisAvatarSvg(26);
    if (menuLbl) menuLbl.textContent = en ? `${name} • Field Hand` : `${name} • העוזר בשטח`;
    if (menuBadge) {
      if (premium) {
        menuBadge.textContent = en ? 'Ready' : 'פעיל';
        menuBadge.className = 'shrink-0 bg-amber-500 text-stone-950 text-[9px] font-extrabold px-2 py-0.5 rounded-full';
      } else {
        menuBadge.textContent = en ? '👑 Premium' : '👑 פרימיום';
        menuBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] font-extrabold px-2 py-0.5 rounded-full';
      }
    }
    if (menuBtn) menuBtn.classList.remove('hidden');

    const modal = document.getElementById('borisAssistantModal');
    if (modal && !modal.classList.contains('hidden')) {
      syncModalHeaderUi();
    }
  }

  function syncModalHeaderUi() {
    const en = isEn();
    const name = getAssistantName();
    const roleInfo = getRoleBadgeInfo();

    const titleEl = document.getElementById('borisModalNameTitle');
    const subEl = document.getElementById('borisModalSubtitle');
    const roleEl = document.getElementById('borisRoleBadge');
    const inp = document.getElementById('borisCommandInput');
    const runBtn = document.getElementById('borisRunBtn');

    if (titleEl) titleEl.textContent = name;
    if (subEl) {
      subEl.textContent = en
        ? 'Veteran field hand • Tell me what needs doing, I handle it'
        : 'איש שטח ותיק • תגיד מה צריך, אני סוגר לך פינה';
    }
    if (roleEl) {
      roleEl.textContent = `${roleInfo.icon} ${roleInfo.label}`;
      roleEl.className = `text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${roleInfo.cls}`;
    }
    if (inp) {
      inp.placeholder = en
        ? `${name}, summary of what I closed today / open ticket...`
        : `${name}, דוח של מה שטיפלתי היום / פתח קריאה ב...`;
    }
    if (runBtn) runBtn.textContent = en ? '⚡ Go' : '⚡ הרץ';
  }

  function openModal() {
    if (!canAccessBoris(true)) return;
    unlockBorisTtsSync();
    ensureDomInjected();
    currentDraft = null;
    syncModalHeaderUi();
    updateVoiceButtonUi();
    updateVoiceToggleUi();

    const inp = document.getElementById('borisCommandInput');
    if (inp) inp.value = '';
    document.getElementById('borisFeedbackBox')?.classList.add('hidden');
    const prev = document.getElementById('borisPreviewArea');
    if (prev) prev.innerHTML = '';

    renderExamplesAndHistory();
    document.getElementById('borisAssistantModal')?.classList.remove('hidden');
    speakBorisScenario('open_modal');
    setTimeout(() => { if (inp) inp.focus(); }, 70);
  }

  function closeModal(keepSpeech = false) {
    stopVoiceListening();
    if (!keepSpeech) stopBorisSpeech();
    document.getElementById('borisAssistantModal')?.classList.add('hidden');
    currentDraft = null;
  }

  function promptRename() {
    const en = isEn();
    const cur = getAssistantName();
    const next = prompt(
      en
        ? 'Choose a custom name for your field assistant (e.g. Boris, Mike, Sam):'
        : 'בחר שם חדש לעוזר שלך (לדוגמה: בוריס, משה, דוד, סיבי):',
      cur
    );
    if (next === null) return;
    const clean = next.trim();
    saveAssistantName(clean || getDefaultName());
    renderExamplesAndHistory();
  }

  function submitForm(e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('borisCommandInput');
    const val = (inp ? inp.value : '').trim();
    if (!val) {
      if (inp) inp.focus();
      return;
    }
    analyzeInputCommand(val);
  }

  function runSampleCommand(text) {
    const inp = document.getElementById('borisCommandInput');
    if (inp) inp.value = text;
    analyzeInputCommand(text);
  }

  function executeNavTarget(target) {
    const en = isEn();
    const lines = {
      route: en ? "Opening today's route. Here we go again..." : 'פותח לך את הסבב של היום. יאללה עוד נסיעות...',
      shopping: en ? 'Opening the supplies list.' : 'פותח לך את רשימת הקניות.',
      schedule: en ? 'Opening the upcoming schedule.' : 'פותח לך את הלוז הקרוב.',
      map: en ? 'Opening the regional map.' : 'פותח לך את המפה.',
      sites: en ? 'Opening sites management.' : 'פותח לך את רשימת האתרים.'
    };
    speakBoris(lines[target] || (en ? 'Opening it now.' : 'פותח לך עכשיו.'), { breath: 'sigh', fatigueDelta: 6 });
    closeModal(true);
    setTimeout(() => {
      if (target === 'route' && typeof openDailyRouteModal === 'function') openDailyRouteModal('route');
      else if (target === 'shopping' && typeof openShoppingModal === 'function') openShoppingModal('list');
      else if (target === 'schedule' && typeof openUpcomingScheduleFromMenu === 'function') openUpcomingScheduleFromMenu();
      else if (target === 'sites' && typeof openDirectoryModal === 'function') openDirectoryModal('gardens');
      else if (target === 'map' && typeof switchRole === 'function') {
        switchRole('admin', true);
        setTimeout(() => {
          document.getElementById('adminNationalMapCard')?.scrollIntoView({ behavior: 'smooth' });
        }, 250);
      }
    }, 120);
  }

  function speakForCurrentDraft(delayMs = 0) {
    if (!currentDraft) return;
    const d = currentDraft;
    if (d.blockedByRole) {
      speakBorisScenario('blocked_role', { delayMs });
      return;
    }
    if (d.intent === 'voice_control') {
      if (d.action === 'mute') {
        setVoiceEnabled(false);
        updateSpeechBubbleUi(
          isEn() ? 'Muted. Finally some peace and quiet.' : 'סגור, שותק. סוף סוף קצת שקט בשטח...',
          '🤫',
          false
        );
      } else if (d.action === 'unmute') {
        setVoiceEnabled(true);
        speakBoris(
          isEn() ? 'Voice is back on. Go ahead, make it quick.' : 'החזרתי קול. נו, דבר קצר ולעניין.',
          { breath: 'sigh', mood: '🔊', fatigueDelta: 4, delayMs }
        );
      } else if (d.action === 'coffee') {
        giveCoffee();
      }
      return;
    }
    if (d.intent === 'nav_action') {
      executeNavTarget(d.target);
      return;
    }
    if (d.intent === 'answer_question') {
      speakBoris(d.reply, {
        breath: d.breath || 'sigh',
        mood: d.mood || '📊',
        fatigueDelta: 6,
        delayMs,
        audioBase64: d._cloudAudioBase64 || null,
        audioMime: d._cloudAudioMime || null,
        voiceProvider: d._cloudVoiceProvider || ''
      });
      return;
    }
    if (d.intent === 'chat') {
      const moodMap = {
        hear_check: '👂',
        greeting: '😮‍💨',
        thanks_praise: '😏',
        who_are_you: '👷',
        help: '🛠️',
        time_date: '⏰',
        joke: '😏',
        tired_talk: '🥵',
        vent_empathy: '🤝',
        tease: '😤',
        goodbye: '👋'
      };
      speakBoris(d.reply, {
        breath: d.breath || (d.topic === 'tired_talk' ? 'pant' : 'sigh'),
        mood: d.mood || moodMap[d.topic] || '😮‍💨',
        fatigueDelta: d.topic === 'thanks_praise' ? -4 : 5,
        delayMs,
        audioBase64: d._cloudAudioBase64 || null,
        audioMime: d._cloudAudioMime || null,
        voiceProvider: d._cloudVoiceProvider || ''
      });
      return;
    }
    if (d.intent === 'status_query') {
      speakBoris(d.reply, {
        breath: 'sigh',
        mood: '📊',
        fatigueDelta: 6,
        delayMs
      });
      return;
    }
    if (d.intent === 'open_ticket') {
      const g = getAllSitesPool().find(x => x.id === d.gardenId);
      speakBorisScenario('draft_open_ticket', { site: g ? getSiteTitle(g) : '', delayMs });
      return;
    }
    if (d.intent === 'site_report') {
      const list = getFilteredTicketsForReportDraft(d);
      speakBorisScenario('draft_report', { count: list.length, delayMs });
      return;
    }
    if (d.intent === 'add_to_route') {
      speakBorisScenario('draft_route', {
        isSched: d.targetMode === 'schedule',
        count: (d.gardenIds || []).length,
        date: d.dateLabel || d.dateIso,
        delayMs
      });
      return;
    }
    if (d.intent === 'close_ticket') {
      speakBorisScenario('draft_close', { delayMs });
      return;
    }
    if (d.intent === 'add_shopping') {
      speakBorisScenario('draft_shopping', { item: d.itemName, delayMs });
      return;
    }
    speakBorisScenario('unknown', { delayMs });
  }

  function ensureArchiveForReportIfNeeded() {
    if (!currentDraft || currentDraft.intent !== 'site_report') return false;
    const needsClosed = currentDraft.reportScope === 'done' || currentDraft.reportScope === 'all';
    if (!needsClosed) return false;
    if (typeof ensureArchiveLoaded === 'function' && typeof archiveLoaded !== 'undefined' && !archiveLoaded && !archiveLoadingForBoris) {
      archiveLoadingForBoris = true;
      renderDraftCard();
      ensureArchiveLoaded(false).then(() => {
        archiveLoadingForBoris = false;
        if (currentDraft && currentDraft.intent === 'site_report') {
          if (currentDraft.askedForMine && currentDraft.actorScope === 'all' && getCurrentUserActorName()) {
            const mineHit = getFilteredTicketsForReportDraft({ ...currentDraft, actorScope: 'mine' });
            if (mineHit.length > 0) currentDraft.actorScope = 'mine';
          }
          renderDraftCard();
          speakForCurrentDraft();
        }
      }).catch(() => {
        archiveLoadingForBoris = false;
        renderDraftCard();
        speakForCurrentDraft();
      });
      return true;
    }
    return false;
  }

  function pushCloudConversationTurn(role, text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    cloudConversationLog.push({ role, text: clean.slice(0, 260) });
    if (cloudConversationLog.length > 8) {
      cloudConversationLog = cloudConversationLog.slice(-8);
    }
  }

  function runLocalAnalyzeFlow(rawText, forcedIntent = '', opts = {}) {
    currentDraft = parseCommand(rawText, forcedIntent);
    const loadingArchive = ensureArchiveForReportIfNeeded();
    renderDraftCard();
    const delayMs = opts && opts.afterMic ? 260 : 0;
    if (loadingArchive) {
      speakBorisScenario('draft_report_loading', { delayMs });
    } else {
      speakForCurrentDraft(delayMs);
    }
  }

  function analyzeInputCommand(rawText, forcedIntent = '', opts = {}) {
    unlockBorisTtsSync();
    document.getElementById('borisFeedbackBox')?.classList.add('hidden');

    const cleanRaw = String(rawText || '').trim();
    if (!cleanRaw) return;

    // If user explicitly tapped a manual intent button or we are offline / cloud endpoint unavailable -> run local immediately
    const endpoint = getBorisCloudEndpoint();
    const canTryCloud = !forcedIntent && Boolean(endpoint) && (typeof navigator === 'undefined' || navigator.onLine !== false) && Date.now() >= cloudUnavailableUntilTs;

    if (!canTryCloud) {
      runLocalAnalyzeFlow(cleanRaw, forcedIntent, opts);
      return;
    }

    const reqId = ++cloudRequestSeq;
    stopBorisSpeech(true);
    updateSpeechBubbleUi(
      isEn() ? 'Hold on, let me think... my head is heavy today...' : 'שנייה, תן לי רגע לחשוב... הראש שלי כבד היום...',
      '😮‍💨',
      false
    );
    const prev = document.getElementById('borisPreviewArea');
    if (prev) {
      prev.innerHTML = `
        <div class="bg-white border border-stone-300 rounded-2xl p-3 flex items-center justify-center gap-2 text-xs font-extrabold text-stone-600">
          <span class="w-4 h-4 rounded-full border-2 border-amber-600 border-t-transparent animate-spin inline-block"></span>
          <span>${isEn() ? 'Boris is checking your data...' : `${esc(getAssistantName())} בודק בנתונים...`}</span>
        </div>
      `;
    }

    callBorisCloudBrain(cleanRaw).then(cloudData => {
      if (reqId !== cloudRequestSeq) return; // Superseded by a newer command
      if (!cloudData) {
        runLocalAnalyzeFlow(cleanRaw, forcedIntent, opts);
        return;
      }

      pushCloudConversationTurn('user', cleanRaw);
      if (cloudData.reply) pushCloudConversationTurn('assistant', cloudData.reply);

      currentDraft = convertCloudResponseToDraft(cleanRaw, cloudData);
      if (cloudData.audioBase64) {
        currentDraft._cloudAudioBase64 = cloudData.audioBase64;
        currentDraft._cloudAudioMime = cloudData.audioMime || 'audio/mpeg';
        currentDraft._cloudVoiceProvider = cloudData.voiceProvider || 'cloud';
      }

      const loadingArchive = ensureArchiveForReportIfNeeded();
      renderDraftCard();

      // Always speak Boris's natural AI reply (with human cloud voice if returned!)
      if (currentDraft.intent === 'voice_control' || currentDraft.intent === 'nav_action') {
        speakForCurrentDraft(0);
        return;
      }

      if (cloudData.reply) {
        const isQuotaErr = String(cloudData.ttsError || '').includes('429');
        speakBoris(cloudData.reply, {
          mood: cloudData.mood || '😮‍💨',
          breath: cloudData.breath || 'sigh',
          fatigueDelta: currentDraft.intent === 'chat' ? 5 : 10,
          audioBase64: cloudData.audioBase64 || null,
          audioMime: cloudData.audioMime || null,
          voiceProvider: cloudData.voiceProvider || '',
          skipCloudTtsFetch: Boolean(cloudData.audioBase64) || isQuotaErr,
          ttsError: cloudData.ttsError || ''
        });
      } else if (loadingArchive) {
        speakBorisScenario('draft_report_loading');
      } else {
        speakForCurrentDraft(0);
      }
    }).catch(() => {
      if (reqId !== cloudRequestSeq) return;
      runLocalAnalyzeFlow(cleanRaw, forcedIntent, opts);
    });
  }

  function showExecutionSuccess(message, opts = {}) {
    currentDraft = null;
    const prev = document.getElementById('borisPreviewArea');
    if (prev) prev.innerHTML = '';
    const inp = document.getElementById('borisCommandInput');
    if (inp) inp.value = '';

    const fb = document.getElementById('borisFeedbackBox');
    if (fb) {
      fb.className = 'bg-emerald-50 border-2 border-emerald-500 text-emerald-950 rounded-2xl p-3.5 space-y-2 shadow-xs';
      fb.innerHTML = `
        <div class="flex items-start gap-2">
          <span class="text-lg leading-none">✅</span>
          <div class="text-xs sm:text-sm font-extrabold leading-snug">${esc(message)}</div>
        </div>
        ${opts.extraBtnLabel ? `
          <div class="flex gap-2 pt-1">
            <button type="button" onclick="${opts.extraBtnAction}" class="bg-stone-900 hover:bg-stone-800 text-amber-300 text-xs font-extrabold px-3 py-2 rounded-xl shadow-xs transition">${esc(opts.extraBtnLabel)}</button>
          </div>
        ` : ''}
      `;
      fb.classList.remove('hidden');
    }
    renderExamplesAndHistory();
  }

  // ==================== DRAFT CONFIRMATION CARDS RENDERER ====================
  function buildSiteOptionsHtml(selectedId = '', allowEmpty = true) {
    const pool = getAllSitesPool().slice().sort((a, b) => getSiteTitle(a).localeCompare(getSiteTitle(b), 'he'));
    const emptyOpt = allowEmpty
      ? `<option value="">${isEn() ? '-- Select site --' : '-- בחר אתר / מבנה --'}</option>`
      : '';
    return emptyOpt + pool.map(g => {
      const lbl = typeof gardenNameWithAddressText === 'function' ? gardenNameWithAddressText(g) : getSiteTitle(g);
      return `<option value="${escA(g.id)}" ${g.id === selectedId ? 'selected' : ''}>${esc(lbl)}</option>`;
    }).join('');
  }

  function buildReportTargetOptionsHtml(selectedVal = '__ALL__') {
    const en = isEn();
    const pool = getAllSitesPool().slice().sort((a, b) => getSiteTitle(a).localeCompare(getSiteTitle(b), 'he'));
    const regions = (typeof getAllRegions === 'function') ? getAllRegions() : [];
    const towns = (typeof getTownsForRegion === 'function')
      ? getTownsForRegion('ALL').filter(t => t && t !== 'כללי' && t !== 'ללא יישוב').sort((a, b) => a.localeCompare(b, 'he'))
      : [];

    let html = `<option value="__ALL__" ${selectedVal === '__ALL__' ? 'selected' : ''}>🌍 ${en ? 'All Sites' : 'כל האתרים והמבנים'}</option>`;

    if (regions.length > 1) {
      html += `<optgroup label="${en ? 'By Region' : 'לפי אזור'}">` +
        regions.map(r => `<option value="region:${escA(r)}" ${selectedVal === ('region:' + r) ? 'selected' : ''}>🗺️ ${en ? r : 'אזור ' + r}</option>`).join('') +
        `</optgroup>`;
    }
    if (towns.length > 1) {
      html += `<optgroup label="${en ? 'By City' : 'לפי יישוב'}">` +
        towns.map(t => `<option value="town:${escA(t)}" ${selectedVal === ('town:' + t) ? 'selected' : ''}>📍 ${esc(t)}</option>`).join('') +
        `</optgroup>`;
    }
    if (pool.length) {
      html += `<optgroup label="${en ? 'Specific Site' : 'אתר ספציפי'}">` +
        pool.map(g => {
          const lbl = typeof gardenNameWithAddressText === 'function' ? gardenNameWithAddressText(g) : getSiteTitle(g);
          return `<option value="${escA(g.id)}" ${selectedVal === g.id ? 'selected' : ''}>🏢 ${esc(lbl)}</option>`;
        }).join('') +
        `</optgroup>`;
    }
    return html;
  }

  function renderDraftCard() {
    const box = document.getElementById('borisPreviewArea');
    if (!box) return;
    if (!currentDraft) {
      box.innerHTML = '';
      return;
    }

    const en = isEn();
    const d = currentDraft;

    if (d.blockedByRole) {
      box.innerHTML = `
        <div class="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 space-y-2">
          <div class="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
            <span>🔒</span>
            <span>${en ? 'Not allowed for this role' : 'אין הרשאה לתפקיד הזה'}</span>
          </div>
          <p class="text-xs font-semibold text-amber-900 leading-relaxed">${esc(d.roleMessage)}</p>
        </div>
      `;
      return;
    }

    if (d.intent === 'voice_control' || d.intent === 'nav_action') {
      box.innerHTML = '';
      return;
    }

    if (d.intent === 'answer_question') {
      const det = d.answerDetails || {};
      const bullets = Array.isArray(det.bullets) ? det.bullets.filter(Boolean) : [];
      const siteObj = det.siteId ? getAllSitesPool().find(x => x.id === det.siteId) : null;
      box.innerHTML = `
        <div class="bg-white border-2 border-sky-500 rounded-2xl p-3.5 space-y-2.5 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">💡 ${esc(det.title || (en ? 'Answer from your live data' : 'תשובה מהנתונים שלך'))}</span>
            <span class="text-[10px] font-extrabold bg-sky-100 text-sky-900 px-2 py-0.5 rounded-full">${en ? 'Question' : 'שאלה'}</span>
          </div>
          ${bullets.length ? `
            <ul class="space-y-1 text-xs font-bold text-stone-700 bg-stone-50 border border-stone-200 rounded-xl p-2.5">
              ${bullets.map(item => `<li class="leading-snug">• ${esc(item)}</li>`).join('')}
            </ul>
          ` : ''}
          ${siteObj ? `
            <div class="flex flex-wrap gap-1.5 pt-0.5">
              <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(en ? 'Open ticket at ' + getSiteTitle(siteObj) : 'תפתח קריאה ב' + getSiteTitle(siteObj))}')" class="bg-stone-900 hover:bg-stone-800 text-amber-300 text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition">➕ ${en ? 'Open Ticket Here' : 'פתח קריאה כאן'}</button>
              <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(en ? 'Defect report for ' + getSiteTitle(siteObj) : 'דוח ליקויים ב' + getSiteTitle(siteObj))}')" class="bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition">📊 ${en ? 'Site Report' : 'דוח לאתר'}</button>
            </div>
          ` : ''}
        </div>
      `;
      return;
    }

    if (d.intent === 'chat') {
      if (d.topic === 'help') {
        const role = getCurrentRoleKey();
        box.innerHTML = `
          <div class="bg-white border-2 border-amber-500 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
            <div class="text-xs font-extrabold text-stone-900">🛠️ ${en ? 'What I can do for you:' : 'מה אפשר לבקש ממני (בקול או בטקסט):'}</div>
            <ul class="text-[11px] font-bold text-stone-700 space-y-1.5 leading-relaxed">
              <li>➕ <b>${en ? 'Open Ticket:' : 'פתיחת קריאה:'}</b> ${en ? '"Add leaf blowing at Site X" / "Leaking sink at..."' : '"תוסיף לי מפוח בגן תות" / "יש נזילה בכיור בגן אגס"'}</li>
              <li>📊 <b>${en ? 'Consolidated Report:' : 'דוח מרוכז:'}</b> ${en ? '"Summary of what I closed today"' : '"תכין לי דוח מרוכז של כל הקריאות שטיפלתי בהם היום"'}</li>
              ${role !== 'teacher' ? `
                <li>🚐 <b>${en ? 'Route / Schedule:' : 'סבב ולו״ז:'}</b> ${en ? '"Add Site X to my route" / "Schedule Site X for tomorrow"' : '"תוסיף לסבב שלי את גן אגס" / "תשבץ למחר בגן תות"'}</li>
                <li>✅ <b>${en ? 'Mark Completed:' : 'סגירת קריאה:'}</b> ${en ? '"Mark Site X ticket done"' : '"סמן שהקריאה בגן אגס טופלה" / "תיקנתי את הברז"'}</li>
                <li>🛒 <b>${en ? 'Supplies List:' : 'רשימת קניות:'}</b> ${en ? '"Buy 3 valves for Site X"' : '"צריך לקנות 3 ברזי ניל לגן תות"'}</li>
                <li>📈 <b>${en ? 'Live Status:' : 'תמונת מצב:'}</b> ${en ? '"How many open tickets?" / "What is urgent?"' : '"כמה קריאות פתוחות יש?" / "יש משהו דחוף?" / "מה השעה?"'}</li>
              ` : ''}
            </ul>
          </div>
        `;
        return;
      }
      if (d.topic === 'goodbye') {
        box.innerHTML = `
          <div class="flex justify-end">
            <button type="button" onclick="BorisAssistant.closeModal()" class="bg-stone-900 hover:bg-stone-800 text-amber-300 text-xs font-extrabold px-4 py-2 rounded-xl transition">👋 ${en ? 'Close' : 'סגור חלון'}</button>
          </div>
        `;
        return;
      }
      box.innerHTML = '';
      return;
    }

    if (d.intent === 'status_query' && d.snap) {
      const s = d.snap;
      const role = getCurrentRoleKey();
      box.innerHTML = `
        <div class="bg-white border-2 border-amber-500 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">📊 ${en ? 'Live Field Snapshot' : 'תמונת מצב חיה מהשטח'}</span>
            <span class="text-[10px] font-extrabold bg-stone-900 text-amber-300 px-2 py-0.5 rounded-full">${s.sitesCount} ${en ? 'sites' : 'אתרים'}</span>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div class="bg-stone-50 border border-stone-200 rounded-xl p-2">
              <div class="text-lg font-extrabold text-stone-900">${s.openCount}</div>
              <div class="text-[10px] font-bold text-stone-500">${en ? 'Open' : 'פתוחות'}</div>
            </div>
            <div class="bg-rose-50 border border-rose-200 rounded-xl p-2">
              <div class="text-lg font-extrabold text-rose-700">${s.urgentCount}</div>
              <div class="text-[10px] font-bold text-rose-700">${en ? 'Urgent' : 'דחופות'}</div>
            </div>
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-2">
              <div class="text-lg font-extrabold text-emerald-700">${s.closedTodayCount}</div>
              <div class="text-[10px] font-bold text-emerald-700">${en ? 'Done Today' : 'טופלו היום'}</div>
            </div>
            <div class="bg-amber-50 border border-amber-200 rounded-xl p-2">
              <div class="text-lg font-extrabold text-amber-800">${s.routeCount}</div>
              <div class="text-[10px] font-bold text-amber-800">${en ? 'On Route' : 'בסבב היום'}</div>
            </div>
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="BorisAssistant.runSampleCommand('${en ? 'Prepare a summary of all tickets I completed today' : 'תכין לי דוח מרוכז של כל הקריאות שטיפלתי בהם היום'}')" class="bg-stone-900 hover:bg-stone-800 text-amber-300 text-[11px] font-extrabold px-3 py-2 rounded-xl transition">📊 ${en ? "Today's Report" : 'דוח שטופלו היום'}</button>
            ${role !== 'teacher' ? `
              <button type="button" onclick="BorisAssistant.executeNavTarget('route')" class="bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-[11px] font-extrabold px-3 py-2 rounded-xl transition">🚐 ${en ? 'Route' : 'סבב'} (${s.routeCount})</button>
              <button type="button" onclick="BorisAssistant.executeNavTarget('shopping')" class="bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-[11px] font-extrabold px-3 py-2 rounded-xl transition">🛒 ${en ? 'Supplies' : 'קניות'} (${s.shopToBuy})</button>
              <button type="button" onclick="BorisAssistant.executeNavTarget('schedule')" class="bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-[11px] font-extrabold px-3 py-2 rounded-xl transition">📅 ${en ? 'Schedule' : 'לו״ז'} (${s.upcomingCount})</button>
            ` : ''}
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'unknown') {
      const role = getCurrentRoleKey();
      box.innerHTML = `
        <div class="bg-white border-2 border-stone-300 rounded-2xl p-3.5 space-y-2.5 shadow-2xs">
          <div class="text-xs font-extrabold text-stone-800">
            🤨 ${en ? 'Not sure which action you meant — tap one:' : 'תעזור לי רגע — איזו פעולה התכוונת שאריץ?'}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="BorisAssistant.forceIntent('open_ticket')" class="bg-stone-50 hover:bg-amber-50 border border-stone-300 hover:border-amber-500 text-stone-900 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">➕ ${en ? 'Open Ticket' : 'פתיחת קריאה'}</button>
            <button type="button" onclick="BorisAssistant.forceIntent('site_report')" class="bg-stone-50 hover:bg-sky-50 border border-stone-300 hover:border-sky-500 text-stone-900 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">📊 ${en ? 'Report / Summary' : 'דוח מרוכז'}</button>
            ${role !== 'teacher' ? `
              <button type="button" onclick="BorisAssistant.forceIntent('add_to_route')" class="bg-stone-50 hover:bg-teal-50 border border-stone-300 hover:border-teal-500 text-stone-900 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">🚐 ${en ? 'Add to Route' : 'הוספה לסבב/לו״ז'}</button>
              <button type="button" onclick="BorisAssistant.forceIntent('close_ticket')" class="bg-stone-50 hover:bg-emerald-50 border border-stone-300 hover:border-emerald-500 text-stone-900 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">✅ ${en ? 'Mark Completed' : 'סימון כטופלה'}</button>
              <button type="button" onclick="BorisAssistant.forceIntent('add_shopping')" class="col-span-2 bg-stone-50 hover:bg-purple-50 border border-stone-300 hover:border-purple-500 text-stone-900 text-xs font-extrabold py-2 px-2 rounded-xl transition">🛒 ${en ? 'Add to Supplies List' : 'הוספה לרשימת קניות'}</button>
            ` : ''}
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'open_ticket') {
      const cats = (window.TenantEngine && window.TenantEngine.getCategories) ? window.TenantEngine.getCategories() : ['כללי'];
      const g = getAllSitesPool().find(x => x.id === d.gardenId);
      const assignee = g && typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : '';

      box.innerHTML = `
        <div class="bg-white border-2 border-amber-500 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">🛠️ ${en ? 'Open New Work Order' : 'הבנתי: פתיחת קריאה חדשה'}</span>
            ${g ? `<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">✓ ${en ? 'Site matched' : 'אתר זוהה'}</span>` : `<span class="text-[10px] font-extrabold bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full">⚠️ ${d.unmatchedSiteHint ? (en ? 'Not found: ' + esc(d.unmatchedSiteHint) : 'לא נמצא: ' + esc(d.unmatchedSiteHint)) : (en ? 'Select site' : 'בחר אתר')}</span>`}
          </div>

          <div class="space-y-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Site:' : 'אתר / מבנה:'}</label>
              <select id="borisOpenGardenSel" onchange="BorisAssistant.updateDraftField('gardenId', this.value)" class="w-full bg-stone-50 border ${g ? 'border-stone-300' : 'border-amber-500'} rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                ${buildSiteOptionsHtml(d.gardenId, true)}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Issue / Task:' : 'מהות הקריאה:'}</label>
              <input id="borisOpenTitleInp" type="text" value="${escA(d.title)}" oninput="BorisAssistant.updateDraftField('title', this.value, true); BorisAssistant.updateDraftField('titleManuallyEdited', true, true);" placeholder="${en ? 'What needs fixing?' : 'מה התקלה או המשימה?'}" class="w-full bg-stone-50 border border-stone-300 focus:border-amber-600 rounded-xl px-3 py-2 text-xs sm:text-sm font-extrabold text-slate-900 outline-none" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">🔧 ${en ? 'Category:' : 'קטגוריה:'}</label>
                <select id="borisOpenCatSel" onchange="BorisAssistant.updateDraftField('category', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                  ${cats.map(c => `<option value="${escA(c)}" ${d.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">⚡ ${en ? 'Priority:' : 'דחיפות:'}</label>
                <select id="borisOpenPrioSel" onchange="BorisAssistant.updateDraftField('priority', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                  <option value="רגילה" ${d.priority === 'רגילה' ? 'selected' : ''}>🟢 ${en ? 'Normal' : 'רגילה'}</option>
                  <option value="גבוהה" ${d.priority === 'גבוהה' ? 'selected' : ''}>🟠 ${en ? 'High' : 'גבוהה'}</option>
                  <option value="דחופה" ${d.priority === 'דחופה' ? 'selected' : ''}>🔴 ${en ? 'Urgent' : 'דחופה'}</option>
                </select>
              </div>
            </div>
            ${assignee ? `<div class="text-[11px] font-bold text-stone-600">👷 ${en ? 'Auto-assigned to:' : 'ישויך אוטומטית ל:'} ${esc(assignee)}</div>` : ''}
          </div>

          <div class="flex gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeOpenTicket()" class="flex-1 bg-stone-900 hover:bg-stone-800 active:scale-[0.99] text-amber-300 font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition">✅ ${en ? 'Confirm & Open' : 'אשר ופתח קריאה'}</button>
            <button type="button" onclick="BorisAssistant.clearDraft()" class="px-3.5 py-3 rounded-xl bg-stone-100 border border-stone-300 text-stone-700 font-bold text-xs">${en ? 'Cancel' : 'ביטול'}</button>
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'add_to_route') {
      const pool = getAllSitesPool();
      const chosenGardens = (d.gardenIds || []).map(id => pool.find(g => g.id === id)).filter(Boolean);
      const isSched = d.targetMode === 'schedule';

      box.innerHTML = `
        <div class="bg-white border-2 border-teal-600 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">🚐 ${en ? 'Add to Route / Schedule' : 'הבנתי: הכנסה לסבב / לו״ז'}</span>
            <span class="text-[10px] font-extrabold bg-stone-900 text-amber-300 px-2 py-0.5 rounded-full">${chosenGardens.length} ${en ? 'sites' : 'אתרים'}</span>
          </div>

          <div class="grid grid-cols-2 gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-extrabold">
            <button type="button" onclick="BorisAssistant.updateDraftField('targetMode', 'route')" class="py-1.5 rounded-lg transition ${!isSched ? 'bg-stone-900 text-amber-300 shadow-xs' : 'text-stone-600 hover:bg-white'}">🚐 ${en ? "Today's Route" : 'הסבב של היום'}</button>
            <button type="button" onclick="BorisAssistant.updateDraftField('targetMode', 'schedule')" class="py-1.5 rounded-lg transition ${isSched ? 'bg-stone-900 text-amber-300 shadow-xs' : 'text-stone-600 hover:bg-white'}">📅 ${en ? 'Future Schedule' : 'לו״ז לתאריך'}</button>
          </div>

          ${isSched ? `
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">📆 ${en ? 'Date:' : 'תאריך:'}</label>
                <input id="borisRouteDateInp" type="date" value="${escA(d.dateIso)}" onchange="BorisAssistant.updateDraftField('dateIso', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">⏰ ${en ? 'Time (optional):' : 'שעה / בוקר:'}</label>
                <input id="borisRouteTimeInp" type="text" value="${escA(d.timeSlot || '')}" oninput="BorisAssistant.updateDraftField('timeSlot', this.value, true)" placeholder="${en ? '08:30 / Morning' : '08:30 / בוקר'}" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none" />
              </div>
              <div class="col-span-2">
                <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Note (optional):' : 'הערה ללו״ז (אופציונלי):'}</label>
                <input id="borisRouteNotesInp" type="text" value="${escA(d.scheduleNotes || '')}" oninput="BorisAssistant.updateDraftField('scheduleNotes', this.value, true)" placeholder="${en ? 'Optional note...' : 'מה עושים שם...'}" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none" />
              </div>
            </div>
          ` : ''}

          <div class="space-y-1.5">
            <div class="text-[11px] font-bold text-slate-600">📍 ${en ? 'Sites to add:' : 'תחנות להוספה:'}</div>
            ${chosenGardens.length ? `
              <div class="flex flex-wrap gap-1.5">
                ${chosenGardens.map(g => `
                  <span class="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-400 text-stone-900 text-xs font-extrabold px-2.5 py-1.5 rounded-xl">
                    <span>🏢 ${esc(getSiteTitle(g))}</span>
                    ${g.address ? `<span class="text-[10px] font-semibold text-stone-500">(${esc(g.address)})</span>` : ''}
                    <button type="button" onclick="BorisAssistant.removeRouteGarden('${escA(g.id)}')" class="text-rose-600 hover:text-rose-800 font-extrabold">✕</button>
                  </span>
                `).join('')}
              </div>
            ` : `
              <div class="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl px-3 py-2 text-xs font-bold">
                ⚠️ ${en ? 'No site matched — pick from the list below:' : 'לא זיהיתי את שם האתר — תבחר מהרשימה למטה:'}
              </div>
            `}
            <div class="flex gap-1.5 pt-1">
              <select id="borisRouteAddSel" class="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                ${buildSiteOptionsHtml('', true)}
              </select>
              <button type="button" onclick="BorisAssistant.addRouteGardenFromSelect()" class="shrink-0 bg-stone-800 hover:bg-stone-900 text-white text-xs font-extrabold px-3 py-2 rounded-xl transition">+ ${en ? 'Add' : 'הוסף'}</button>
            </div>
          </div>

          <div class="flex gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeAddToRoute()" class="flex-1 bg-stone-900 hover:bg-stone-800 active:scale-[0.99] text-amber-300 font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition">✅ ${isSched ? (en ? 'Confirm & Schedule' : 'אשר ושבץ בלו״ז') : (en ? 'Confirm & Add to Route' : 'אשר והוסף לסבב')}</button>
            <button type="button" onclick="BorisAssistant.clearDraft()" class="px-3.5 py-3 rounded-xl bg-stone-100 border border-stone-300 text-stone-700 font-bold text-xs">${en ? 'Cancel' : 'ביטול'}</button>
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'close_ticket') {
      const g = getAllSitesPool().find(x => x.id === d.gardenId) || null;
      const openList = getActiveTicketsForSite(g);
      const ranked = rankMatchingOpenTickets(openList, d.hint || '');

      box.innerHTML = `
        <div class="bg-white border-2 border-emerald-600 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">✅ ${en ? 'Mark Work Order Completed' : 'הבנתי: סימון קריאה כטופלה'}</span>
            <span class="text-[10px] font-extrabold bg-emerald-700 text-white px-2 py-0.5 rounded-full">${openList.length} ${en ? 'open' : 'פתוחות'}</span>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Filter by Site:' : 'סינון לפי אתר:'}</label>
            <select onchange="BorisAssistant.changeCloseSite(this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
              <option value="">${en ? 'All Sites (Open Tickets)' : 'כל האתרים (קריאות פתוחות)'}</option>
              ${buildSiteOptionsHtml(d.gardenId, false)}
            </select>
          </div>

          <div class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            ${ranked.length ? ranked.slice(0, 12).map(({ ticket: t }) => {
              const isSel = String(d.selectedTicketId) === String(t.id);
              const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(t) : {};
              return `
                <button type="button" onclick="BorisAssistant.selectCloseTicket('${escA(t.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-start justify-between gap-2 ${isSel ? 'bg-emerald-50 border-emerald-600 shadow-xs' : 'bg-stone-50 border-stone-200 hover:border-emerald-400'}">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-slate-900">${esc(t.title)}</div>
                    <div class="text-[10px] font-bold text-slate-500 mt-0.5">${esc(t.id)} • 🏢 ${esc(ctx.displayName || t.kindergarten || '')} • ${esc(t.status)}</div>
                  </div>
                  <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isSel ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-stone-300 bg-white'}">${isSel ? '✓' : ''}</span>
                </button>
              `;
            }).join('') : `
              <div class="bg-stone-50 border border-stone-200 rounded-xl p-3 text-center text-xs font-bold text-slate-500">
                ${en ? 'No open tickets found for this site.' : 'נקי — אין כרגע קריאות פתוחות באתר הזה.'}
              </div>
            `}
          </div>

          ${d.selectedTicketId ? `
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Quick completion note (optional):' : 'הערת ביצוע קצרה (אופציונלי):'}</label>
              <input id="borisCloseNoteInp" type="text" value="${escA(d.closeNotes || '')}" oninput="BorisAssistant.updateDraftField('closeNotes', this.value, true)" placeholder="${en ? 'What was fixed...' : 'מה עשית שם בקצרה...'}" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none" />
            </div>
          ` : ''}

          <div class="flex flex-col sm:flex-row gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeCloseTicket(false)" ${!d.selectedTicketId ? 'disabled' : ''} class="flex-1 ${d.selectedTicketId ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow' : 'bg-stone-200 text-stone-500 cursor-not-allowed'} font-extrabold text-xs sm:text-sm py-3 rounded-xl transition">✅ ${en ? 'Close Now' : 'סמן כטופלה מיד'}</button>
            <button type="button" onclick="BorisAssistant.executeCloseTicket(true)" ${!d.selectedTicketId ? 'disabled' : ''} class="${d.selectedTicketId ? 'bg-stone-900 hover:bg-stone-800 text-amber-300' : 'bg-stone-200 text-stone-500 cursor-not-allowed'} font-extrabold text-xs py-3 px-3 rounded-xl transition">📷 ${en ? '+ Photo / Parts' : '+ תמונה / חלקים'}</button>
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'add_shopping') {
      const cats = (window.TenantEngine && window.TenantEngine.getCategories) ? window.TenantEngine.getCategories() : ['כללי'];
      box.innerHTML = `
        <div class="bg-white border-2 border-purple-600 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">🛒 ${en ? 'Add to Shopping / Supplies List' : 'הבנתי: הוספה לרשימת קניות'}</span>
          </div>
          <div class="grid grid-cols-[1fr_76px] gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">${en ? 'Item:' : 'פריט / חלק:'}</label>
              <input id="borisShopNameInp" type="text" value="${escA(d.itemName || '')}" oninput="BorisAssistant.updateDraftField('itemName', this.value, true)" placeholder="${en ? 'Part or material...' : 'לדוגמה: ברז ניל / צילינדר'}" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-900 outline-none" />
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">${en ? 'Qty:' : 'כמות:'}</label>
              <input id="borisShopQtyInp" type="number" min="1" max="999" value="${d.qty || 1}" oninput="BorisAssistant.updateDraftField('qty', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2 py-2 text-xs font-extrabold text-center text-slate-900 outline-none" />
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'For Site (optional):' : 'עבור אתר (אופציונלי):'}</label>
              <select id="borisShopGardenSel" onchange="BorisAssistant.updateDraftField('gardenId', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                <option value="">${en ? 'General Stock / Truck' : 'כללי / לרכב'}</option>
                ${buildSiteOptionsHtml(d.gardenId, false)}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">🔧 ${en ? 'Category:' : 'קטגוריה:'}</label>
              <select id="borisShopCatSel" onchange="BorisAssistant.updateDraftField('category', this.value, true)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                ${cats.map(c => `<option value="${escA(c)}" ${d.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="flex gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeAddShopping()" class="flex-1 bg-purple-700 hover:bg-purple-800 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition">✅ ${en ? 'Add to List' : 'הוסף לרשימת קניות'}</button>
            <button type="button" onclick="BorisAssistant.clearDraft()" class="px-3.5 py-3 rounded-xl bg-stone-100 border border-stone-300 text-stone-700 font-bold text-xs">${en ? 'Cancel' : 'ביטול'}</button>
          </div>
        </div>
      `;
      return;
    }

    if (d.intent === 'site_report') {
      const scope = d.reportScope || 'active';
      const dateScope = d.reportDateScope || 'all';
      const actorScope = d.actorScope || 'all';
      const actorName = getCurrentUserActorName();
      const matchingList = getFilteredTicketsForReportDraft(d);
      const previewText = matchingList.length ? buildReportPreviewTextForDraft() : '';

      box.innerHTML = `
        <div class="bg-white border-2 border-amber-500 rounded-2xl p-3.5 space-y-3 shadow-sm">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-stone-900">📊 ${en ? 'Consolidated Report Ready' : 'הכנתי לך דוח מרוכז לשליחה'}</span>
            <span class="text-[10px] font-extrabold bg-stone-900 text-amber-300 px-2.5 py-0.5 rounded-full">${matchingList.length} ${en ? 'items' : 'קריאות'}</span>
          </div>

          ${archiveLoadingForBoris ? `
            <div class="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl px-3 py-2 text-[11px] font-extrabold text-center">
              ⏳ ${en ? 'Loading completed archive from cloud...' : 'טוען קריאות שטופלו מהארכיון...'}
            </div>
          ` : ''}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Scope (Site / Region / All):' : 'היקף (אתר / אזור / הכל):'}</label>
              <select onchange="BorisAssistant.updateDraftField('targetVal', this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                ${buildReportTargetOptionsHtml(d.targetVal || '__ALL__')}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">🔍 ${en ? 'Status:' : 'סטטוס קריאות:'}</label>
              <select onchange="BorisAssistant.updateReportScope(this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                <option value="active" ${scope === 'active' ? 'selected' : ''}>🔥 ${en ? 'Active Defects Only' : 'ליקויים פעילים בלבד'}</option>
                <option value="done" ${scope === 'done' ? 'selected' : ''}>✅ ${en ? 'Completed Only' : 'שטופלו בלבד'}</option>
                <option value="urgent" ${scope === 'urgent' ? 'selected' : ''}>🔴 ${en ? 'Urgent Only' : 'דחופות בלבד'}</option>
                <option value="waiting" ${scope === 'waiting' ? 'selected' : ''}>📦 ${en ? 'Waiting on Parts' : 'ממתינות לחלק'}</option>
                <option value="all" ${scope === 'all' ? 'selected' : ''}>📋 ${en ? 'All (Active + Closed)' : 'הכל (פעילות + סגורות)'}</option>
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📅 ${en ? 'Time Range:' : 'טווח זמן:'}</label>
              <select onchange="BorisAssistant.updateDraftField('reportDateScope', this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                <option value="all" ${dateScope === 'all' ? 'selected' : ''}>♾️ ${en ? 'All Dates' : 'כל התאריכים'}</option>
                <option value="today" ${dateScope === 'today' ? 'selected' : ''}>📌 ${en ? 'Today Only' : 'היום בלבד'}</option>
                <option value="yesterday" ${dateScope === 'yesterday' ? 'selected' : ''}>⏪ ${en ? 'Yesterday' : 'אתמול'}</option>
                <option value="week" ${dateScope === 'week' ? 'selected' : ''}>🗓️ ${en ? 'Last 7 Days' : 'השבוע האחרון (7 ימים)'}</option>
                <option value="month" ${dateScope === 'month' ? 'selected' : ''}>📆 ${en ? 'Last 30 Days' : 'החודש האחרון'}</option>
              </select>
            </div>
            ${actorName ? `
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">👷 ${en ? 'Who:' : 'מי טיפל:'}</label>
                <select onchange="BorisAssistant.updateDraftField('actorScope', this.value)" class="w-full bg-stone-50 border border-stone-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                  <option value="all" ${actorScope === 'all' ? 'selected' : ''}>👥 ${en ? 'Entire Team' : 'כל הצוות'}</option>
                  <option value="mine" ${actorScope === 'mine' ? 'selected' : ''}>👤 ${en ? 'Only Mine' : 'רק שלי'} (${esc(actorName)})</option>
                </select>
              </div>
            ` : ''}
          </div>

          ${matchingList.length ? `
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Ready to send (editable):' : 'תצוגה מקדימה לשליחה (אפשר לערוך):'}</label>
              <textarea id="borisReportPreviewTa" rows="5" class="w-full bg-stone-50 border border-stone-300 rounded-xl p-2.5 text-xs font-medium text-slate-800 leading-relaxed outline-none">${esc(previewText)}</textarea>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              <button type="button" onclick="BorisAssistant.executeReportAction('whatsapp')" class="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-2.5 px-3 rounded-xl shadow transition">💬 ${en ? 'Send WhatsApp' : 'שלח בוואטסאפ'}</button>
              <button type="button" onclick="BorisAssistant.executeReportAction('card')" class="bg-stone-900 hover:bg-stone-800 text-amber-300 font-extrabold text-xs py-2.5 px-3 rounded-xl shadow transition">🖼️ ${en ? 'Branded Card' : 'כרטיס ממותג'}</button>
              <button type="button" id="borisReportCopyBtn" onclick="BorisAssistant.executeReportAction('copy')" class="bg-stone-200 hover:bg-stone-300 text-stone-900 font-extrabold text-xs py-2.5 px-3 rounded-xl transition">📋 ${en ? 'Copy' : 'העתק'}</button>
            </div>
          ` : `
            <div class="bg-stone-50 border border-stone-200 rounded-xl p-3 text-center space-y-1.5">
              <div class="text-xs font-extrabold text-stone-700">${en ? 'No tickets found for this filter.' : 'לא מצאתי קריאות בסינון הזה.'}</div>
              ${dateScope !== 'all' ? `<button type="button" onclick="BorisAssistant.updateDraftField('reportDateScope', 'all')" class="text-[11px] font-extrabold text-amber-700 hover:underline">${en ? 'Try showing all dates' : 'הצג מכל התאריכים'}</button>` : ''}
            </div>
          `}
        </div>
      `;
    }
  }

  function renderExamplesAndHistory() {
    const exBox = document.getElementById('borisExamplesSection');
    const histBox = document.getElementById('borisHistorySection');
    const en = isEn();
    const name = getAssistantName();
    const role = getCurrentRoleKey();
    const pool = getAllSitesPool();
    const pinned = role === 'teacher' ? getTeacherPinnedSites() : [];

    const s1 = (pinned[0] ? getSiteTitle(pinned[0]) : (pool[0] ? getSiteTitle(pool[0]) : (en ? 'Main Building' : 'גן אגס')));
    const s2 = pool[1] ? getSiteTitle(pool[1]) : (en ? 'North Site' : 'גן תות');

    let samples = [];
    if (role === 'teacher') {
      samples = en ? [
        `${name}, open a ticket at ${s1} leaking sink faucet`,
        `${name}, prepare a defect report for ${s1} to send`
      ] : [
        `${name}, תפתח קריאה ב${s1} יש נזילה בכיור`,
        `${name}, תכין לי דוח מרוכז של הליקויים ב${s1} ותעלה לשליחה`
      ];
    } else if (role === 'tech') {
      samples = en ? [
        `${name}, prepare a summary of all tickets I completed today`,
        `${name}, mark the ticket at ${s1} as completed`,
        `${name}, add ${s1} to my route`,
        `${name}, open a ticket at ${s1} leaf blowing in yard`
      ] : [
        `${name}, תכין לי בבקשה דוח מרוכז של כל הקריאות שטיפלתי בהם היום`,
        `${name}, סמן שהקריאה ב${s1} טופלה`,
        `${name}, תוסיף לסבב שלי את ${s1}`,
        `${name}, תפתח לי קריאה ב${s1} לעשות מפוח בחצר`
      ];
    } else {
      samples = en ? [
        `${name}, prepare a summary of all tickets I completed today`,
        `${name}, open a ticket at ${s1} leaf blowing in yard`,
        `${name}, add ${s1} and ${s2} to my route`,
        `${name}, mark the ticket at ${s1} as completed`
      ] : [
        `${name}, תכין לי בבקשה דוח מרוכז של כל הקריאות שטיפלתי בהם היום`,
        `${name}, תפתח לי קריאה ב${s1} לעשות מפוח בחצר`,
        `${name}, תוסיף לסבב שלי את ${s1} ו${s2}`,
        `${name}, סמן שהקריאה ב${s1} טופלה`
      ];
    }

    if (exBox) {
      exBox.innerHTML = `
        <div class="text-[11px] font-extrabold text-stone-500">💡 ${en ? 'Quick examples (tap to run):' : 'דוגמאות לפקודות (לחץ לניסיון מהיר):'}</div>
        <div class="flex flex-col gap-1.5">
          ${samples.map(cmd => `
            <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(cmd)}')" class="w-full ${en ? 'text-left' : 'text-right'} bg-white hover:bg-amber-50 border border-stone-200 hover:border-amber-400 text-stone-800 text-xs font-bold px-3 py-2 rounded-xl transition truncate">
              💬 "${esc(cmd)}"
            </button>
          `).join('')}
        </div>
      `;
    }

    const hist = getCommandHistory();
    if (histBox) {
      if (hist.length > 0) {
        histBox.classList.remove('hidden');
        histBox.innerHTML = `
          <div class="text-[11px] font-extrabold text-stone-400">🕒 ${en ? 'Recent commands:' : 'פקודות אחרונות:'}</div>
          <div class="flex flex-wrap gap-1.5">
            ${hist.map(cmd => `
              <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(cmd)}')" class="bg-white hover:bg-amber-50 border border-stone-200 text-stone-700 text-[11px] font-bold px-2.5 py-1 rounded-lg max-w-full truncate transition">
                ↺ ${esc(cmd)}
              </button>
            `).join('')}
          </div>
        `;
      } else {
        histBox.classList.add('hidden');
      }
    }
  }

  // ==================== DRAFT INTERACTIVE MUTATORS ====================
  function updateDraftField(field, value, skipRerender = false) {
    if (!currentDraft) return;
    currentDraft[field] = value;
    if (field === 'gardenId' && currentDraft.intent === 'open_ticket' && !currentDraft.titleManuallyEdited) {
      const g = getAllSitesPool().find(x => x.id === value) || null;
      if (g) {
        currentDraft.title = extractCleanTicketTitle(currentDraft.cleaned, g);
        currentDraft.unmatchedSiteHint = '';
      }
    }
    if (!skipRerender) renderDraftCard();
  }

  function updateReportScope(newScope) {
    if (!currentDraft) return;
    currentDraft.reportScope = newScope;
    ensureArchiveForReportIfNeeded();
    renderDraftCard();
  }

  function forceIntent(intentKey) {
    if (!currentDraft) return;
    analyzeInputCommand(currentDraft.raw, intentKey);
  }

  function clearDraft() {
    currentDraft = null;
    const prev = document.getElementById('borisPreviewArea');
    if (prev) prev.innerHTML = '';
  }

  function removeRouteGarden(gardenId) {
    if (!currentDraft || !Array.isArray(currentDraft.gardenIds)) return;
    currentDraft.gardenIds = currentDraft.gardenIds.filter(id => id !== gardenId);
    renderDraftCard();
  }

  function addRouteGardenFromSelect() {
    if (!currentDraft) return;
    const sel = document.getElementById('borisRouteAddSel');
    const id = sel ? sel.value : '';
    if (!id) return;
    if (!Array.isArray(currentDraft.gardenIds)) currentDraft.gardenIds = [];
    if (!currentDraft.gardenIds.includes(id)) currentDraft.gardenIds.push(id);
    renderDraftCard();
  }

  function changeCloseSite(gardenId) {
    if (!currentDraft) return;
    currentDraft.gardenId = gardenId;
    const g = getAllSitesPool().find(x => x.id === gardenId) || null;
    const list = getActiveTicketsForSite(g);
    currentDraft.selectedTicketId = list.length === 1 ? list[0].id : '';
    renderDraftCard();
  }

  function selectCloseTicket(ticketId) {
    if (!currentDraft) return;
    currentDraft.selectedTicketId = ticketId;
    renderDraftCard();
  }

  // ==================== LIFECYCLE INIT ====================
  function init() {
    ensureDomInjected();
    refreshUi();
    setTimeout(() => {
      refreshUi();
      pullCustomNameFromCloud();
    }, 600);
    if (!visibilityInterval) {
      visibilityInterval = setInterval(refreshUi, 2500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    setTimeout(init, 50);
  }

  return {
    init,
    refreshUi,
    openModal,
    closeModal,
    promptRename,
    getAssistantName,
    saveAssistantName,
    getBorisAvatarSvg,
    toggleVoice: toggleVoiceListening,
    toggleVoiceOutput,
    giveCoffee,
    replayLastLine,
    stopSpeech: stopBorisSpeech,
    submitForm,
    runSampleCommand,
    parseCommand,
    forceIntent,
    clearDraft,
    updateDraftField,
    updateReportScope,
    removeRouteGarden,
    addRouteGardenFromSelect,
    changeCloseSite,
    selectCloseTicket,
    executeOpenTicket,
    executeAddToRoute,
    executeCloseTicket,
    executeAddShopping,
    executeReportAction,
    executeNavTarget
  };
})();
