// MultiOrder Local Command Assistant ("Boris" / Customizable Name) v1.0
// 100% Local, Zero External AI Cost, Offline-Ready, Role-Aware & Premium-Gated
window.BorisAssistant = (function () {
  const NAME_STORAGE_KEY = 'mo_boris_name_v1';
  const HISTORY_STORAGE_KEY = 'mo_boris_history_v1';
  const MAX_HISTORY = 6;

  let recognition = null;
  let isListening = false;
  let currentDraft = null; // Parsed draft currently shown in confirmation card
  let modalInjected = false;
  let visibilityInterval = null;
  let lastActionFeedback = '';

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
    // Best-effort sync to cloud app_config for manager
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
        cls: 'bg-amber-100 text-amber-950 border-amber-300'
      };
    }
    if (role === 'teacher') {
      return {
        key: 'teacher',
        icon: '📋',
        label: en ? 'Site Contact' : (typeof moLbl === 'function' ? moLbl('requester', 'אחראית מבנה') : 'אחראית מבנה'),
        cls: 'bg-sky-100 text-sky-950 border-sky-300'
      };
    }
    return {
      key: 'tech',
      icon: '🛠️',
      label: en ? 'Field Tech' : (typeof moLbl === 'function' ? moLbl('worker', 'איש שטח') : 'איש שטח'),
      cls: 'bg-teal-100 text-teal-950 border-teal-300'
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

  function getSiteTitle(g) {
    if (!g) return '';
    if (typeof gardenDisplayTitle === 'function') return gardenDisplayTitle(g);
    return String(g.name || '').trim();
  }

  const GENERIC_SITE_WORDS = new Set([
    'גנ', 'גני', 'מעונ', 'מוסד', 'מרכז', 'יומ', 'בית', 'ספר', 'רחוב', 'ברחוב', 'שכונת', 'אזור', 'מבנה', 'אתר'
  ]);

  function getAllSitesPool() {
    if (typeof gardensList !== 'undefined' && Array.isArray(gardensList)) return gardensList;
    return [];
  }

  // Scores a single garden against a clause/sentence and returns { garden, score, matchedTokens }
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
    let addrHits = 0;
    let nonGenericAddrHits = 0;
    let townHits = 0;

    // 1. Match title tokens
    titleTokens.forEach(tt => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, tt);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.72 && bestIdx >= 0) {
        titleHits++;
        matchedIndices.add(bestIdx);
        const isGeneric = GENERIC_SITE_WORDS.has(tt) || tt.length <= 2;
        if (!isGeneric) {
          nonGenericTitleHits++;
          score += Math.round(bestSim * 45);
        } else {
          score += Math.round(bestSim * 14);
        }
      }
    });

    // Bonus if ALL title tokens matched!
    if (titleTokens.length > 0 && titleHits === titleTokens.length && nonGenericTitleHits > 0) {
      score += 45;
    }

    // 2. Match street/address tokens (crucial for "המעון ברחוב הערבה"!)
    addrTokens.forEach(at => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, at);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.78 && bestIdx >= 0) {
        addrHits++;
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

    // 3. Match town tokens (boosts accuracy when multiple sites share a name)
    townTokens.forEach(wt => {
      let bestSim = 0;
      let bestIdx = -1;
      clauseTokens.forEach((ct, idx) => {
        const sim = fuzzyTokenMatch(ct, wt);
        if (sim > bestSim) { bestSim = sim; bestIdx = idx; }
      });
      if (bestSim >= 0.8 && bestIdx >= 0) {
        townHits++;
        matchedIndices.add(bestIdx);
        score += Math.round(bestSim * 24);
      }
    });

    // Require at least one distinctive match (either non-generic title token OR non-generic street address token)
    const hasDistinctiveMatch = (nonGenericTitleHits > 0) || (nonGenericAddrHits > 0) || (titleTokens.length === 1 && titleHits === 1 && titleTokens[0].length >= 2);
    if (!hasDistinctiveMatch) {
      score = 0;
    }

    // Small boost for exact substring containment of full title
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
      if (res.score >= 38 && (!best || res.score > best.score)) {
        best = res;
      }
    }
    return best;
  }

  function findMultipleSitesInText(rawText, sitesPool = null) {
    const pool = sitesPool || getAllSitesPool();
    if (!pool.length) return [];

    // Split by Hebrew/English connectors: " ו", ",", " וגם ", " and ", " + "
    // Be careful not to break site names that naturally contain "ו" inside a word — only split on whitespace + "ו" (or comma)
    const cleaned = String(rawText || '')
      .replace(/\s+וגם\s+/g, ' | ')
      .replace(/\s+ו(?=[א-ת]{2,})/g, ' | ')
      .replace(/\s+and\s+/gi, ' | ')
      .replace(/[,+]/g, ' | ');

    const segments = cleaned.split('|').map(s => s.trim()).filter(s => s.length >= 2);
    const found = [];
    const seenIds = new Set();

    // First try matching each segment individually
    segments.forEach(seg => {
      const hit = findBestSiteInText(seg, pool);
      if (hit && hit.garden && !seenIds.has(hit.garden.id)) {
        seenIds.add(hit.garden.id);
        found.push(hit.garden);
      }
    });

    // If nothing matched segment-by-segment (e.g. site name itself had a split word), try full text
    if (!found.length) {
      const whole = findBestSiteInText(rawText, pool);
      if (whole && whole.garden) found.push(whole.garden);
    }

    return found;
  }

  // ==================== DATE PARSER FOR SCHEDULE / ROUTE ====================
  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function extractTargetDateFromText(rawText) {
    const norm = normText(rawText);
    const now = new Date();
    now.setHours(12, 0, 0, 0);

    if (/\bמחרתיים\b/.test(norm) || /\bday after tomorrow\b/.test(norm)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 2);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? 'In 2 Days' : 'מחרתיים', matchedWord: 'מחרתיים' };
    }
    if (/\bמחר\b|\bלמחר\b|\btomorrow\b/.test(norm)) {
      const d = new Date(now);
      d.setDate(d.getDate() + 1);
      return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? 'Tomorrow' : 'מחר', matchedWord: 'מחר' };
    }
    if (/\bהיום\b|\bלהיום\b|\btoday\b/.test(norm)) {
      return { mode: 'route', dateIso: toIsoDate(now), label: isEn() ? 'Today' : 'היום', matchedWord: 'היום' };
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
      if (dp.rx.test(norm)) {
        const d = new Date(now);
        let diff = (dp.dow - d.getDay() + 7) % 7;
        if (diff === 0) diff = 7; // next occurrence
        d.setDate(d.getDate() + diff);
        return { mode: 'schedule', dateIso: toIsoDate(d), label: isEn() ? dp.en : dp.he, matchedWord: dp.he };
      }
    }

    return { mode: 'route', dateIso: toIsoDate(now), label: isEn() ? 'Today' : 'היום', matchedWord: '' };
  }

  // ==================== WAKE WORD & INTENT PARSER ====================
  function stripWakeWordAndFillers(rawText) {
    let s = String(rawText || '').trim();
    const customName = getAssistantName();
    const wakeNames = Array.from(new Set([customName, 'בוריס', 'boris'].map(x => String(x || '').trim()).filter(Boolean)));
    const escapedNames = wakeNames.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

    if (escapedNames) {
      const wakeRx = new RegExp(`^(?:(?:היי|הי|שלום|תקשיב|תגיד|אחי|hey|hi|ok|okay)\\s+)?(?:${escapedNames})[,!:\\s\\-–]*`, 'i');
      s = s.replace(wakeRx, '').trim();
    }
    s = s.replace(/^(?:היי|שלום|בבקשה|תקשיב|תגיד|please|hey|hi)[,!:\s\-–]+/i, '').trim();
    return s;
  }

  function detectIntent(cleanedText) {
    const low = normText(cleanedText);
    const fin = normHeFinals(low);

    const scores = {
      site_report: 0,
      close_ticket: 0,
      add_to_route: 0,
      open_ticket: 0
    };

    // 1. Report intent
    const reportStrong = [
      'דוח', 'דוח מרוכז', 'תכין לי דוח', 'הכן דוח', 'תפיק דוח', 'סיכום ליקויים',
      'דוח ליקויים', 'תעלה לשליחה', 'תעלה לי לשליחה', 'לשליחה', 'שלח דוח',
      'דיווח מרוכז', 'כרטיס ממותג', 'report', 'summary', 'send report', 'defect report'
    ];
    reportStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.site_report += kw.includes(' ') ? 45 : 32;
      }
    });
    if (/(?:שלח|תשלח|הכן|תכין|הפק|תפיק).*(?:ליקויים|קריאות|דוח|סיכום|וואטסאפ)/.test(low)) {
      scores.site_report += 35;
    }

    // 2. Close / Mark Done intent (guard against negations like "לא נסגר", "לא טופל")
    const hasCloseNegation = /(?:לא נסגר|לא נסגרת|לא טופל|לא טופלה|טרם טופל|טרם טופלה|לא עובד|לא עובדת|not fixed|not working|won't close)/.test(low);
    if (!hasCloseNegation) {
      const closeStrong = [
        'כטופלה', 'כטופל', 'טופלה', 'טופל', 'טופלו', 'סמן ש', 'תסמן ש', 'סמן את', 'תסמן את',
        'סגור קריאה', 'תסגור קריאה', 'תסגור את הקריאה', 'סגירת קריאה', 'סיימתי', 'בוצעה', 'בוצע',
        'הושלמה', 'הושלם', 'תוקנה', 'תוקן', 'mark done', 'mark as done', 'close ticket', 'completed', 'resolved'
      ];
      closeStrong.forEach(kw => {
        if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
          scores.close_ticket += kw.includes(' ') ? 45 : 30;
        }
      });
    }

    // 3. Add to Route / Schedule intent
    const routeStrong = [
      'לסבב', 'בסבב', 'סבב', 'למסלול', 'במסלול', 'מסלול',
      'ללוז', 'בלוז', 'לוז', 'תוסיף לסבב', 'הוסף לסבב', 'תכניס לסבב',
      'תוסיף ללוז', 'הוסף ללוז', 'תשבץ', 'שבץ',
      'add to route', 'add to schedule', 'my route', 'schedule'
    ];
    routeStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.add_to_route += kw.includes(' ') ? 45 : 34;
      }
    });

    // 4. Open Ticket intent
    const openStrong = [
      'תפתח לי קריאה', 'תפתח קריאה', 'פתח קריאה', 'פתיחת קריאה', 'קריאה חדשה', 'קריאת תחזוקה',
      'תפתח תקלה', 'פתח תקלה', 'דווח על תקלה', 'תרשום קריאה', 'תוסיף קריאה',
      'open ticket', 'new ticket', 'create ticket', 'report issue', 'new work order', 'open work order'
    ];
    openStrong.forEach(kw => {
      if (low.includes(kw) || fin.includes(normHeFinals(kw))) {
        scores.open_ticket += kw.includes(' ') ? 45 : 28;
      }
    });
    if (/(?:^|\s)(?:תפתח|פתח|תקלה|בעיה|נזילה|שבור|תקול|מקולקל|לעשות|לתקן|להחליף|להתקין)(?:\s|$)/.test(low)) {
      scores.open_ticket += 22;
    }

    // Pick winner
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

  function extractCleanTicketTitle(cleanedText, matchedSiteObj) {
    let s = String(cleanedText || '').trim();

    // Remove common opening command prefixes
    const cmdPatterns = [
      /^(?:בבקשה\s+)?(?:תפתח|פתח|תרשום|רשום|תוסיף|הוסף|תדווח|דווח|תכניס|הכניס)\s+(?:לי\s+)?(?:בבקשה\s+)?(?:קריאת\s+תחזוקה|קריאה\s+חדשה|קריאה|תקלה\s+חדשה|תקלה|משימה\s+חדשה|משימה|בעיה)\s*(?:חדשה\s+)?(?:ב|ל|על|עבור|של)?/i,
      /^(?:please\s+)?(?:open|create|add|new|report)\s+(?:a\s+)?(?:new\s+)?(?:work\s+order|ticket|issue|task)\s*(?:at|for|in)?/i,
      /^(?:קריאה|תקלה|משימה)\s+(?:חדשה\s+)?(?:ב|ל)?/i
    ];
    cmdPatterns.forEach(rx => { s = s.replace(rx, ' ').trim(); });

    // Strip matched site words (name, town, address) from original string cleanly using token-level matching
    if (matchedSiteObj) {
      const rawWords = s.split(/\s+/).filter(Boolean);
      const siteTokens = normForMatch(`${getSiteTitle(matchedSiteObj)} ${matchedSiteObj.town || ''} ${matchedSiteObj.address || ''}`)
        .split(' ')
        .filter(w => w.length >= 2);

      // Find contiguous or near-contiguous site span to remove
      const keepWords = [];
      for (let i = 0; i < rawWords.length; i++) {
        const wNorm = normForMatch(rawWords[i]);
        const isPrepOnly = /^(?:ב|ל|מ|של|את|ברחוב|בגן|לגן|במעון|למעון|באתר|במוסד|at|in|for|the)$/.test(wNorm);
        const matchesSite = siteTokens.some(st => fuzzyTokenMatch(wNorm, st) >= 0.78);

        if (matchesSite) {
          // Also drop an immediately preceding preposition if it was just kept for this site
          if (keepWords.length > 0 && /^(?:ב|ל|מ|של|את|ברחוב|בגן|לגן|במעון|למעון|at|in|for)$/i.test(normForMatch(keepWords[keepWords.length - 1]))) {
            keepWords.pop();
          }
          continue;
        }
        if (isPrepOnly && i + 1 < rawWords.length) {
          const nextNorm = normForMatch(rawWords[i + 1]);
          if (siteTokens.some(st => fuzzyTokenMatch(nextNorm, st) >= 0.78)) {
            continue;
          }
        }
        keepWords.push(rawWords[i]);
      }
      s = keepWords.join(' ');
    }

    // Remove priority keywords if they stand alone at start/end, and clean punctuation
    s = s
      .replace(/^[,:\-–—\s]+|[,:\-–—\s]+$/g, '')
      .replace(/^(?:ש|על|את|לגבי|בנושא|that|to)\s+/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return s;
  }

  function extractCloseHint(cleanedText, matchedSiteObj) {
    let s = String(cleanedText || '').trim();
    s = s
      .replace(/(?:תסמן|סמן|תסגור|סגור|סיימתי|בוצעה|בוצע|הושלמה|הושלם|כטופלה|כטופל|טופלה|טופל|טופלו|תוקנה|תוקן|קריאה|הקריאה|את\s+הקריאה|לי|בבקשה|mark|close|done|completed|fixed|ticket|as|the)/gi, ' ')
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
    return s.replace(/^[,:\-–—\s]+|[,:\-–—\s]+$/g, '').replace(/^(?:ש|ה|את|ב|ל)\s+/, '').replace(/\s{2,}/g, ' ').trim();
  }

  function detectPriorityFromText(text) {
    const low = normText(text);
    if (['דחוף', 'דחופה', 'בהול', 'מיידי', 'סכנה', 'בטיחות', 'הצפה', 'אין מים', 'אין חשמל', 'קצר', 'שער פתוח', 'לא ננעל', 'urgent', 'asap', 'emergency'].some(w => low.includes(w))) {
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

  function getAllTicketsForSite(gardenObj, scope = 'active') {
    const all = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : [];
    const matched = gardenObj
      ? all.filter(t => {
          const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(t) : {};
          if (ctx.garden && ctx.garden.id === gardenObj.id) return true;
          const tkKey = typeof gardenTicketKey === 'function' ? gardenTicketKey(gardenObj) : '';
          return (tkKey && t.kindergarten === tkKey) || (ctx.displayName === getSiteTitle(gardenObj));
        })
      : [];
    if (scope === 'active') return matched.filter(t => t.status !== 'טופלה');
    if (scope === 'done') return matched.filter(t => t.status === 'טופלה');
    return matched;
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

  // ==================== MASTER PARSE FUNCTION ====================
  function parseCommand(rawInput, forcedIntent = '') {
    const original = String(rawInput || '').trim();
    const cleaned = stripWakeWordAndFillers(original);
    const intent = forcedIntent || detectIntent(cleaned);
    const role = getCurrentRoleKey();
    const sitesPool = getAllSitesPool();
    const teacherPinned = role === 'teacher' ? getTeacherPinnedSites() : [];

    // Role permission checks
    if (role === 'teacher' && (intent === 'add_to_route' || intent === 'close_ticket')) {
      return {
        raw: original,
        cleaned,
        intent,
        blockedByRole: true,
        roleMessage: intent === 'add_to_route'
          ? (isEn()
              ? 'Adding sites to routes/schedules is available for Field Techs and Area Managers only. I can open a work order or generate a site report for you.'
              : 'הוספה לסבב ולו״ז זמינה לאנשי שטח ומנהלי אזור בלבד. אני יכול לפתוח עבורך קריאה או להכין דוח ליקויים למבנה שלך.')
          : (isEn()
              ? 'Marking tickets as completed is available for Field Techs and Area Managers only.'
              : 'סימון קריאה כטופלה זמין לצוות השטח ולמנהלי האזור בלבד.')
      };
    }

    if (intent === 'open_ticket') {
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      let garden = siteHit ? siteHit.garden : null;
      if (!garden && teacherPinned.length === 1) {
        garden = teacherPinned[0];
      }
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
        title,
        category,
        priority,
        notes: ''
      };
    }

    if (intent === 'add_to_route') {
      const dateInfo = extractTargetDateFromText(cleaned);
      // Strip the action phrase before matching multiple sites
      let sitesClause = cleaned
        .replace(/^(?:בבקשה\s+)?(?:תוסיף|הוסף|תכניס|הכניס|תשבץ|שבץ|שים|תשים)\s+(?:לי\s+)?(?:לסבב\s+שלי|לסבב|בסבב|למסלול\s+שלי|למסלול|ללוז\s+שלי|ללוז|ללו״ז|ללו"ז)\s*/i, '')
        .replace(/\b(?:לסבב\s+שלי|לסבב|בסבב|למסלול\s+שלי|למסלול|ללוז\s+שלי|ללוז|ללו״ז|ללו"ז|את|היום|מחר|מחרתיים|ליום\s+[א-ת]+|ביום\s+[א-ת]+|יום\s+[א-ת]+|add\s+to\s+route|add\s+to\s+schedule|tomorrow|today)\b/gi, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();

      const matchedSites = findMultipleSitesInText(sitesClause || cleaned, sitesPool);
      return {
        raw: original,
        cleaned,
        intent: 'add_to_route',
        gardenIds: matchedSites.map(g => g.id),
        targetMode: dateInfo.mode, // 'route' (today) | 'schedule' (future date)
        dateIso: dateInfo.dateIso,
        dateLabel: dateInfo.label,
        scheduleNotes: ''
      };
    }

    if (intent === 'close_ticket') {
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

    if (intent === 'site_report') {
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      let garden = siteHit ? siteHit.garden : null;
      if (!garden && teacherPinned.length === 1) {
        garden = teacherPinned[0];
      }
      const low = normText(cleaned);
      let reportScope = 'active';
      if (/(?:טופלו|סגורות|בוצעו|הושלמו|completed|closed|done)/.test(low)) {
        reportScope = 'done';
      } else if (/(?:הכל|כולל סגורות|all)/.test(low)) {
        reportScope = 'all';
      }
      const wantsCard = /(?:כרטיס|תמונה|ממותג|card|image)/.test(low);

      return {
        raw: original,
        cleaned,
        intent: 'site_report',
        gardenId: garden ? garden.id : '',
        reportScope,
        wantsCard,
        customReportText: ''
      };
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
      alert(isEn() ? 'Please select a site first.' : 'נא לבחור אתר לפני פתיחת הקריאה.');
      if (gSel) gSel.focus();
      return;
    }
    if (!title) {
      alert(isEn() ? 'Please enter the issue description.' : 'נא להזין את תיאור התקלה / המשימה.');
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
      await saveTicket(newObj, `🤖 ${getAssistantName()}: נפתחה קריאה ב${getSiteTitle(g)}`);
    }

    showExecutionSuccess(isEn()
      ? `Work order created at ${getSiteTitle(g)}: "${title}"`
      : `נפתחה קריאה חדשה ב${getSiteTitle(g)}: "${title}"`);
  }

  async function executeAddToRoute() {
    if (!currentDraft || currentDraft.intent !== 'add_to_route') return;
    if (getCurrentRoleKey() === 'teacher') return;

    const pool = getAllSitesPool();
    const selectedGardens = (currentDraft.gardenIds || [])
      .map(id => pool.find(g => g.id === id))
      .filter(Boolean);

    if (!selectedGardens.length) {
      alert(isEn() ? 'Please add at least one site.' : 'נא לבחור לפחות אתר אחד להוספה.');
      return;
    }

    const mode = currentDraft.targetMode || 'route';
    const noteVal = (document.getElementById('borisRouteNotesInp')?.value || currentDraft.scheduleNotes || '').trim();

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
            : `נוספו לסבב של היום: ${addedNames.join(', ')}`)
        : (isEn()
            ? `Already in today's route: ${alreadyNames.join(', ')}`
            : `כבר נמצאים בסבב של היום: ${alreadyNames.join(', ')}`);
      showExecutionSuccess(summary, {
        extraBtnLabel: isEn() ? '🚐 Open Today\'s Route' : '🚐 פתח את הסבב של היום',
        extraBtnAction: "BorisAssistant.closeModal(); if(typeof openDailyRouteModal==='function') openDailyRouteModal('route');"
      });
      return;
    }

    // Future date -> Upcoming Schedule
    const dateVal = (document.getElementById('borisRouteDateInp')?.value || currentDraft.dateIso || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      alert(isEn() ? 'Please select a valid date.' : 'נא לבחור תאריך תקין.');
      return;
    }
    if (window.BillingEngine && window.BillingEngine.canScheduleDate && !window.BillingEngine.canScheduleDate(dateVal, true)) {
      return;
    }
    if (typeof scheduleEditUnlocked !== 'undefined' && !scheduleEditUnlocked && getCurrentRoleKey() !== 'manager') {
      if (typeof openSchedulePinModal === 'function') {
        openSchedulePinModal();
      }
      return;
    }

    if (typeof flushPreviousUndoIfPending === 'function') await flushPreviousUndoIfPending();
    const namesJoined = selectedGardens.map(getSiteTitle).join(', ');
    const actionLbl = `🤖 ${getAssistantName()}: נוספו ללו״ז (${dateVal}): ${namesJoined}`;
    const snap = typeof cloneStateSnapshot === 'function' ? cloneStateSnapshot(actionLbl) : null;

    selectedGardens.forEach((g, idx) => {
      const openAtG = getActiveTicketsForSite(g);
      const tIds = openAtG.map(t => t.id);
      const tTitles = {};
      openAtG.forEach(t => { tTitles[t.id] = t.title; });
      const rawItem = {
        id: typeof makeId === 'function' ? makeId('us' + idx) : ('us-' + Date.now() + '-' + idx),
        date: dateVal,
        region: g.region || (regionsList[0] || ''),
        gardenId: g.id,
        gardenName: getSiteTitle(g),
        town: g.town || '',
        address: g.address || '',
        ticketIds: tIds,
        ticketTitles: tTitles,
        autoCreatedTicketId: '',
        assignedTo: typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : '',
        timeSlot: '',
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
      : `שובצו בלו״ז לתאריך ${dateVal}: ${namesJoined}`, {
      extraBtnLabel: isEn() ? '📅 Open Schedule' : '📅 פתח לו״ז קרוב',
      extraBtnAction: "BorisAssistant.closeModal(); if(typeof openUpcomingScheduleFromMenu==='function') openUpcomingScheduleFromMenu();"
    });
  }

  async function executeCloseTicket(openWorkModalInstead = false) {
    if (!currentDraft || currentDraft.intent !== 'close_ticket') return;
    if (getCurrentRoleKey() === 'teacher') return;

    const tid = currentDraft.selectedTicketId;
    if (!tid) {
      alert(isEn() ? 'Please select which ticket to mark as completed.' : 'נא לבחור איזו קריאה לסמן כטופלה.');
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
      }, `🤖 ${getAssistantName()}: סומנה כטופלה — ${t.title}`);
    }

    showExecutionSuccess(isEn()
      ? `Marked as completed: "${t.title}"`
      : `סומנה כטופלה: "${t.title}"`);
  }

  function buildReportPreviewTextForDraft() {
    if (!currentDraft || currentDraft.intent !== 'site_report') return '';
    const g = getAllSitesPool().find(x => x.id === currentDraft.gardenId);
    if (!g) return '';
    const list = getAllTicketsForSite(g, currentDraft.reportScope || 'active');
    if (!list.length) return '';
    if (typeof buildMultiTicketsWhatsAppMessage === 'function') {
      return buildMultiTicketsWhatsAppMessage(list);
    }
    return list.map((t, i) => `${i + 1}. ${t.title} (${t.status})`).join('\n');
  }

  function executeReportAction(actionType) {
    if (!currentDraft || currentDraft.intent !== 'site_report') return;
    const g = getAllSitesPool().find(x => x.id === currentDraft.gardenId);
    if (!g) {
      alert(isEn() ? 'Please select a site first.' : 'נא לבחור אתר להפקת הדוח.');
      return;
    }
    const list = getAllTicketsForSite(g, currentDraft.reportScope || 'active');
    if (!list.length) {
      alert(isEn() ? 'No tickets found for this filter.' : 'אין קריאות בסינון שנבחר עבור אתר זה.');
      return;
    }

    pushCommandHistory(currentDraft.raw);

    if (actionType === 'card') {
      closeModal();
      if (typeof openCompletionCardModalMultiple === 'function') {
        openCompletionCardModalMultiple(list, { primaryId: String(list[0].id), autoExpandPicker: false });
      }
      return;
    }

    if (actionType === 'modal') {
      closeModal();
      if (typeof openMultiWhatsAppReportModal === 'function') {
        openMultiWhatsAppReportModal(list.map(t => t.id));
      }
      return;
    }

    const previewTa = document.getElementById('borisReportPreviewTa');
    const msg = (previewTa && previewTa.value.trim()) ? previewTa.value.trim() : buildReportPreviewTextForDraft();
    if (!msg) return;

    if (actionType === 'copy') {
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

    // Default: WhatsApp send
    if (typeof openWhatsAppUrlSafe === 'function') {
      openWhatsAppUrlSafe(msg);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
    showExecutionSuccess(isEn()
      ? `Report for ${getSiteTitle(g)} (${list.length} items) opened for sending!`
      : `דוח מרוכז עבור ${getSiteTitle(g)} (${list.length} קריאות) הועלה לשליחה!`);
  }

  // ==================== VOICE RECOGNITION (WEB SPEECH API) ====================
  function supportsSpeechRecognition() {
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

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
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      alert(isEn()
        ? 'Voice recognition is not supported in this browser. You can type or use your keyboard microphone.'
        : 'זיהוי קולי מובנה אינו נתמך בדפדפן זה. ניתן להקליד או להשתמש במיקרופון של המקלדת בטלפון.');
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
          if (event.results[i].isFinal) {
            finalTranscript += tr + ' ';
          } else {
            interim += tr;
          }
        }
        const combined = (finalTranscript + interim).trim();
        if (inp && combined) {
          inp.value = combined;
        }
      };

      recognition.onerror = (ev) => {
        isListening = false;
        updateVoiceButtonUi();
        if (ev && ev.error === 'not-allowed') {
          alert(isEn()
            ? 'Microphone permission was denied. Enable microphone access in browser settings.'
            : 'הגישה למיקרופון נחסמה. אשר הרשאת מיקרופון בהגדרות הדפדפן.');
        }
      };

      recognition.onend = () => {
        isListening = false;
        updateVoiceButtonUi();
        const textNow = (inp ? inp.value : '').trim();
        if (textNow) {
          analyzeInputCommand(textNow);
        }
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
        statusEl.textContent = en ? '🔴 Listening... Speak your command now' : '🔴 מקשיב... דבר עכשיו אל ' + getAssistantName();
        statusEl.classList.remove('hidden');
      }
    } else {
      btn.className = 'shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 hover:brightness-110 active:scale-95 text-white shadow-md flex items-center justify-center text-xl transition';
      btn.title = en ? 'Speak command' : 'דבר פקודה במיקרופון';
      if (statusEl) statusEl.classList.add('hidden');
    }
  }

  // ==================== MODAL & FLOATING BUTTON UI ====================
  function ensureDomInjected() {
    if (modalInjected) return;
    modalInjected = true;

    // 1. Floating Action Button
    const fab = document.createElement('button');
    fab.id = 'borisFabBtn';
    fab.type = 'button';
    fab.setAttribute('onclick', 'BorisAssistant.openModal()');
    fab.className = 'hidden fixed bottom-20 left-3.5 z-40 rounded-full px-3.5 py-2.5 shadow-xl border-2 flex items-center gap-2 active:scale-95 transition';
    document.body.appendChild(fab);

    // 2. Boris Command Modal
    const modal = document.createElement('div');
    modal.id = 'borisAssistantModal';
    modal.style.zIndex = '85';
    modal.className = 'hidden fixed inset-0 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
    modal.innerHTML = `
      <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl max-h-[92vh] flex flex-col space-y-3.5">
        <!-- Header -->
        <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 shrink-0">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-11 h-11 shrink-0 rounded-2xl bg-gradient-to-br from-indigo-600 via-teal-600 to-emerald-600 text-white flex items-center justify-center text-2xl shadow-md">🤖</div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <h3 id="borisModalNameTitle" class="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">בוריס</h3>
                <span id="borisRoleBadge" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border">👔 מנהל אזור</span>
              </div>
              <p id="borisModalSubtitle" class="text-[11px] font-semibold text-slate-500 truncate">העוזר המקומי שלך לפקודות מהירות בשטח</p>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="BorisAssistant.promptRename()" title="שנה שם עוזר" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">✏️ שנה שם</button>
            <button type="button" onclick="BorisAssistant.closeModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center">✕</button>
          </div>
        </div>

        <!-- Input + Voice Row -->
        <form id="borisCommandForm" onsubmit="BorisAssistant.submitForm(event)" class="space-y-2 shrink-0">
          <div class="flex items-center gap-2">
            <button type="button" id="borisMicBtn" onclick="BorisAssistant.toggleVoice()" class="shrink-0 w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-teal-600 hover:brightness-110 active:scale-95 text-white shadow-md flex items-center justify-center text-xl transition" title="דבר פקודה">🎤</button>
            <input id="borisCommandInput" type="text" autocomplete="off" data-lpignore="true" placeholder="דבר או הקלד פקודה..." class="flex-1 min-w-0 bg-slate-50 border-2 border-slate-200 focus:border-teal-600 rounded-2xl px-3.5 py-3 text-xs sm:text-sm font-bold text-slate-900 outline-none" />
            <button type="submit" id="borisRunBtn" class="shrink-0 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-extrabold text-xs px-3.5 py-3 rounded-2xl shadow-sm transition">⚡ בצע</button>
          </div>
          <div id="borisVoiceStatus" class="hidden text-center text-xs font-extrabold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl py-1.5 px-3"></div>
        </form>

        <!-- Scrollable Body: Preview Confirmation Card / Feedback / Quick Examples -->
        <div id="borisBodyScroll" class="overflow-y-auto flex-1 space-y-3 pr-0.5">
          <div id="borisFeedbackBox" class="hidden"></div>
          <div id="borisPreviewArea"></div>
          <div id="borisExamplesSection" class="space-y-2"></div>
          <div id="borisHistorySection" class="hidden space-y-1.5"></div>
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

    // Update FAB
    const fab = document.getElementById('borisFabBtn');
    if (fab) {
      fab.classList.toggle('hidden', !isAuth || mapFull);
      if (en) {
        fab.classList.remove('left-3.5');
        fab.classList.add('right-3.5');
      } else {
        fab.classList.remove('right-3.5');
        fab.classList.add('left-3.5');
      }
      if (premium) {
        fab.className = `fixed bottom-20 ${en ? 'right-3.5' : 'left-3.5'} z-40 rounded-full px-3.5 py-2.5 shadow-xl border-2 border-white/80 bg-gradient-to-l from-indigo-700 via-teal-700 to-emerald-700 text-white flex items-center gap-2 active:scale-95 transition${(!isAuth || mapFull) ? ' hidden' : ''}`;
        fab.innerHTML = `<span class="text-lg leading-none">🤖</span><span class="text-xs font-extrabold tracking-tight">${esc(name)}</span>`;
      } else {
        fab.className = `fixed bottom-20 ${en ? 'right-3.5' : 'left-3.5'} z-40 rounded-full px-3 py-2 shadow-lg border-2 border-amber-300 bg-slate-900/95 text-white flex items-center gap-1.5 active:scale-95 transition${(!isAuth || mapFull) ? ' hidden' : ''}`;
        fab.innerHTML = `<span class="text-base leading-none">🤖</span><span class="text-xs font-extrabold">${esc(name)}</span><span class="bg-amber-400 text-slate-950 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">👑</span>`;
      }
    }

    // Update Menu button if present in index.html
    const menuBtn = document.getElementById('menuBorisBtn');
    const menuLbl = document.getElementById('menuBorisLabel');
    const menuBadge = document.getElementById('menuBorisBadge');
    if (menuLbl) menuLbl.textContent = en ? `${name} Assistant` : `העוזר ${name}`;
    if (menuBadge) {
      if (premium) {
        menuBadge.textContent = en ? 'Active' : 'פעיל';
        menuBadge.className = 'shrink-0 bg-indigo-700 text-white text-[9px] px-1.5 py-0.5 rounded-full';
      } else {
        menuBadge.textContent = en ? '👑 Premium' : '👑 פרימיום';
        menuBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
      }
    }
    if (menuBtn) menuBtn.classList.remove('hidden');

    // Update Modal Header if open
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
        ? 'Instant local voice & text commands (works offline)'
        : 'פקודות קול וטקסט מיידיות בתוך האפליקציה (עובד גם באופליין)';
    }
    if (roleEl) {
      roleEl.textContent = `${roleInfo.icon} ${roleInfo.label}`;
      roleEl.className = `text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${roleInfo.cls}`;
    }
    if (inp) {
      inp.placeholder = en
        ? `${name}, open ticket at... / add to route...`
        : `${name}, תפתח קריאה ב... / תוסיף לסבב...`;
    }
    if (runBtn) runBtn.textContent = en ? '⚡ Go' : '⚡ פענח';
  }

  function openModal() {
    if (!canAccessBoris(true)) return;
    ensureDomInjected();
    currentDraft = null;
    lastActionFeedback = '';
    syncModalHeaderUi();
    updateVoiceButtonUi();

    const inp = document.getElementById('borisCommandInput');
    if (inp) inp.value = '';
    document.getElementById('borisFeedbackBox')?.classList.add('hidden');
    const prev = document.getElementById('borisPreviewArea');
    if (prev) prev.innerHTML = '';

    renderExamplesAndHistory();
    document.getElementById('borisAssistantModal')?.classList.remove('hidden');
    setTimeout(() => { if (inp) inp.focus(); }, 70);
  }

  function closeModal() {
    stopVoiceListening();
    document.getElementById('borisAssistantModal')?.classList.add('hidden');
    currentDraft = null;
  }

  function promptRename() {
    const en = isEn();
    const cur = getAssistantName();
    const next = prompt(
      en
        ? 'Choose a custom name for your assistant (e.g. Boris, Max, Sam):'
        : 'בחר שם חדש לעוזר שלך (לדוגמה: בוריס, משה, דני, סיבי):',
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

  function analyzeInputCommand(rawText, forcedIntent = '') {
    lastActionFeedback = '';
    document.getElementById('borisFeedbackBox')?.classList.add('hidden');
    currentDraft = parseCommand(rawText, forcedIntent);

    // If report requested and archive isn't loaded while scope includes closed tickets -> load silently
    if (currentDraft.intent === 'site_report' && currentDraft.reportScope !== 'active' && typeof ensureArchiveLoaded === 'function' && typeof archiveLoaded !== 'undefined' && !archiveLoaded) {
      ensureArchiveLoaded(false).then(() => {
        if (currentDraft && currentDraft.intent === 'site_report') renderDraftCard();
      });
    }

    renderDraftCard();
  }

  function showExecutionSuccess(message, opts = {}) {
    currentDraft = null;
    const prev = document.getElementById('borisPreviewArea');
    if (prev) prev.innerHTML = '';
    const inp = document.getElementById('borisCommandInput');
    if (inp) inp.value = '';

    const fb = document.getElementById('borisFeedbackBox');
    if (fb) {
      fb.className = 'bg-emerald-50 border-2 border-emerald-400 text-emerald-950 rounded-2xl p-3.5 space-y-2 shadow-xs';
      fb.innerHTML = `
        <div class="flex items-start gap-2">
          <span class="text-lg leading-none">✅</span>
          <div class="text-xs sm:text-sm font-extrabold leading-snug">${esc(message)}</div>
        </div>
        ${opts.extraBtnLabel ? `
          <div class="flex gap-2 pt-1">
            <button type="button" onclick="${opts.extraBtnAction}" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow-xs transition">${esc(opts.extraBtnLabel)}</button>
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

  function renderDraftCard() {
    const box = document.getElementById('borisPreviewArea');
    if (!box) return;
    if (!currentDraft) {
      box.innerHTML = '';
      return;
    }

    const en = isEn();
    const d = currentDraft;

    // 0. Role Blocked Card
    if (d.blockedByRole) {
      box.innerHTML = `
        <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
            <span>🔒</span>
            <span>${en ? 'Action Restricted for Current Role' : 'פעולה לא זמינה לתפקיד הנוכחי'}</span>
          </div>
          <p class="text-xs font-semibold text-amber-900 leading-relaxed">${esc(d.roleMessage)}</p>
        </div>
      `;
      return;
    }

    // 1. Unknown Intent -> Smart 1-Tap Action Picker (keeps what user said!)
    if (d.intent === 'unknown') {
      const role = getCurrentRoleKey();
      box.innerHTML = `
        <div class="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3.5 space-y-2.5">
          <div class="text-xs font-extrabold text-slate-800">
            🤔 ${en ? 'Which action did you mean? Tap one to continue:' : 'לא הייתי בטוח איזו פעולה לבצע — בחר בלחיצה:'}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" onclick="BorisAssistant.forceIntent('open_ticket')" class="bg-white hover:bg-teal-50 border border-teal-300 text-teal-950 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">➕ ${en ? 'Open Ticket' : 'פתיחת קריאה'}</button>
            <button type="button" onclick="BorisAssistant.forceIntent('site_report')" class="bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">📊 ${en ? 'Site Report' : 'דוח ליקויים'}</button>
            ${role !== 'teacher' ? `
              <button type="button" onclick="BorisAssistant.forceIntent('add_to_route')" class="bg-white hover:bg-indigo-50 border border-indigo-300 text-indigo-950 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">🚐 ${en ? 'Add to Route' : 'הוספה לסבב/לו״ז'}</button>
              <button type="button" onclick="BorisAssistant.forceIntent('close_ticket')" class="bg-white hover:bg-amber-50 border border-amber-300 text-amber-950 text-xs font-extrabold py-2.5 px-2 rounded-xl transition">✅ ${en ? 'Mark Completed' : 'סימון כטופלה'}</button>
            ` : ''}
          </div>
        </div>
      `;
      return;
    }

    // 2. Open Ticket Confirmation Card
    if (d.intent === 'open_ticket') {
      const cats = (window.TenantEngine && window.TenantEngine.getCategories) ? window.TenantEngine.getCategories() : ['כללי'];
      const g = getAllSitesPool().find(x => x.id === d.gardenId);
      const assignee = g && typeof getRegionalAssignee === 'function' ? getRegionalAssignee(g.region) : '';

      box.innerHTML = `
        <div class="bg-teal-50/70 border-2 border-teal-500 rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-teal-950">➕ ${en ? 'Ready to Open Work Order' : 'זיהיתי: פתיחת קריאה חדשה'}</span>
            ${g ? `<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">✓ ${en ? 'Site matched' : 'אתר זוהה'}</span>` : `<span class="text-[10px] font-extrabold bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full">⚠️ ${en ? 'Select site' : 'בחר אתר'}</span>`}
          </div>

          <div class="space-y-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Site:' : 'אתר / מבנה:'}</label>
              <select id="borisOpenGardenSel" onchange="BorisAssistant.updateDraftField('gardenId', this.value)" class="w-full bg-white border ${g ? 'border-teal-300' : 'border-amber-400'} rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                ${buildSiteOptionsHtml(d.gardenId, true)}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Issue / Task:' : 'תיאור הקריאה:'}</label>
              <input id="borisOpenTitleInp" type="text" value="${escA(d.title)}" oninput="BorisAssistant.updateDraftField('title', this.value, true)" placeholder="${en ? 'What needs to be done?' : 'מה התקלה או המשימה?'}" class="w-full bg-white border border-slate-300 focus:border-teal-600 rounded-xl px-3 py-2 text-xs sm:text-sm font-extrabold text-slate-900 outline-none" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">🔧 ${en ? 'Category:' : 'קטגוריה:'}</label>
                <select id="borisOpenCatSel" onchange="BorisAssistant.updateDraftField('category', this.value, true)" class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                  ${cats.map(c => `<option value="${escA(c)}" ${d.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">⚡ ${en ? 'Priority:' : 'דחיפות:'}</label>
                <select id="borisOpenPrioSel" onchange="BorisAssistant.updateDraftField('priority', this.value, true)" class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                  <option value="רגילה" ${d.priority === 'רגילה' ? 'selected' : ''}>🟢 ${en ? 'Normal' : 'רגילה'}</option>
                  <option value="גבוהה" ${d.priority === 'גבוהה' ? 'selected' : ''}>🟠 ${en ? 'High' : 'גבוהה'}</option>
                  <option value="דחופה" ${d.priority === 'דחופה' ? 'selected' : ''}>🔴 ${en ? 'Urgent' : 'דחופה'}</option>
                </select>
              </div>
            </div>
            ${assignee ? `<div class="text-[11px] font-bold text-teal-900">👷 ${en ? 'Auto-assigned to:' : 'ישויך אוטומטית ל:'} ${esc(assignee)}</div>` : ''}
          </div>

          <div class="flex gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeOpenTicket()" class="flex-1 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition">✅ ${en ? 'Confirm & Open Ticket' : 'אשר ופתח קריאה'}</button>
            <button type="button" onclick="BorisAssistant.clearDraft()" class="px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs">${en ? 'Cancel' : 'ביטול'}</button>
          </div>
        </div>
      `;
      return;
    }

    // 3. Add to Route / Schedule Confirmation Card
    if (d.intent === 'add_to_route') {
      const pool = getAllSitesPool();
      const chosenGardens = (d.gardenIds || []).map(id => pool.find(g => g.id === id)).filter(Boolean);
      const isSched = d.targetMode === 'schedule';

      box.innerHTML = `
        <div class="bg-indigo-50/75 border-2 border-indigo-500 rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-indigo-950">🚐 ${en ? 'Add Sites to Route / Schedule' : 'זיהיתי: הוספה לסבב / לו״ז'}</span>
            <span class="text-[10px] font-extrabold bg-indigo-700 text-white px-2 py-0.5 rounded-full">${chosenGardens.length} ${en ? 'sites' : 'אתרים'}</span>
          </div>

          <!-- Destination Mode Switcher -->
          <div class="grid grid-cols-2 gap-1 bg-white p-1 rounded-xl border border-indigo-200 text-xs font-extrabold">
            <button type="button" onclick="BorisAssistant.updateDraftField('targetMode', 'route')" class="py-1.5 rounded-lg transition ${!isSched ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">🚐 ${en ? "Today's Route" : 'הסבב של היום'}</button>
            <button type="button" onclick="BorisAssistant.updateDraftField('targetMode', 'schedule')" class="py-1.5 rounded-lg transition ${isSched ? 'bg-indigo-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">📅 ${en ? 'Future Schedule' : 'לו״ז לתאריך'}</button>
          </div>

          ${isSched ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">📆 ${en ? 'Date:' : 'תאריך:'}</label>
                <input id="borisRouteDateInp" type="date" value="${escA(d.dateIso)}" onchange="BorisAssistant.updateDraftField('dateIso', this.value, true)" class="w-full bg-white border border-indigo-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none" />
              </div>
              <div>
                <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Note (optional):' : 'הערה ללו״ז (אופציונלי):'}</label>
                <input id="borisRouteNotesInp" type="text" value="${escA(d.scheduleNotes || '')}" oninput="BorisAssistant.updateDraftField('scheduleNotes', this.value, true)" placeholder="${en ? 'Optional note...' : 'למשל: טיפול תקופתי...'}" class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none" />
              </div>
            </div>
          ` : ''}

          <!-- Selected Sites Chips -->
          <div class="space-y-1.5">
            <div class="text-[11px] font-bold text-slate-600">📍 ${en ? 'Sites to add:' : 'אתרים להוספה:'}</div>
            ${chosenGardens.length ? `
              <div class="flex flex-wrap gap-1.5">
                ${chosenGardens.map(g => `
                  <span class="inline-flex items-center gap-1.5 bg-white border-2 border-indigo-300 text-slate-900 text-xs font-extrabold px-2.5 py-1.5 rounded-xl shadow-2xs">
                    <span>🏢 ${esc(getSiteTitle(g))}</span>
                    ${g.address ? `<span class="text-[10px] font-semibold text-slate-500">(${esc(g.address)})</span>` : ''}
                    <button type="button" onclick="BorisAssistant.removeRouteGarden('${escA(g.id)}')" class="text-rose-600 hover:text-rose-800 font-extrabold">✕</button>
                  </span>
                `).join('')}
              </div>
            ` : `
              <div class="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl px-3 py-2 text-xs font-bold">
                ⚠️ ${en ? 'No site matched automatically — pick one below:' : 'לא זוהה אתר אוטומטית — בחר מהרשימה למטה:'}
              </div>
            `}
            <div class="flex gap-1.5 pt-1">
              <select id="borisRouteAddSel" class="flex-1 bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-900 outline-none">
                ${buildSiteOptionsHtml('', true)}
              </select>
              <button type="button" onclick="BorisAssistant.addRouteGardenFromSelect()" class="shrink-0 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold px-3 py-2 rounded-xl transition">+ ${en ? 'Add' : 'הוסף'}</button>
            </div>
          </div>

          <div class="flex gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeAddToRoute()" class="flex-1 ${isSched ? 'bg-indigo-700 hover:bg-indigo-800' : 'bg-teal-700 hover:bg-teal-800'} active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition">✅ ${isSched ? (en ? 'Confirm & Schedule' : 'אשר ושבץ בלו״ז') : (en ? 'Confirm & Add to Route' : 'אשר והוסף לסבב')}</button>
            <button type="button" onclick="BorisAssistant.clearDraft()" class="px-3.5 py-3 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs">${en ? 'Cancel' : 'ביטול'}</button>
          </div>
        </div>
      `;
      return;
    }

    // 4. Close Ticket Confirmation Card
    if (d.intent === 'close_ticket') {
      const g = getAllSitesPool().find(x => x.id === d.gardenId) || null;
      const openList = getActiveTicketsForSite(g);
      const ranked = rankMatchingOpenTickets(openList, d.hint || '');

      box.innerHTML = `
        <div class="bg-emerald-50/75 border-2 border-emerald-500 rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-emerald-950">✅ ${en ? 'Mark Work Order Completed' : 'זיהיתי: סימון קריאה כטופלה'}</span>
            <span class="text-[10px] font-extrabold bg-emerald-700 text-white px-2 py-0.5 rounded-full">${openList.length} ${en ? 'open' : 'פתוחות'}</span>
          </div>

          <div>
            <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Filter by Site:' : 'סינון לפי אתר:'}</label>
            <select onchange="BorisAssistant.changeCloseSite(this.value)" class="w-full bg-white border border-emerald-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
              <option value="">${en ? 'All Sites (Open Tickets)' : 'כל האתרים (קריאות פתוחות)'}</option>
              ${buildSiteOptionsHtml(d.gardenId, false)}
            </select>
          </div>

          <div class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            ${ranked.length ? ranked.slice(0, 12).map(({ ticket: t }) => {
              const isSel = String(d.selectedTicketId) === String(t.id);
              const ctx = typeof resolveTicketContext === 'function' ? resolveTicketContext(t) : {};
              return `
                <button type="button" onclick="BorisAssistant.selectCloseTicket('${escA(t.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-start justify-between gap-2 ${isSel ? 'bg-white border-emerald-600 shadow-xs' : 'bg-white/75 border-slate-200 hover:border-emerald-300'}">
                  <div class="min-w-0">
                    <div class="text-xs font-extrabold text-slate-900">${esc(t.title)}</div>
                    <div class="text-[10px] font-bold text-slate-500 mt-0.5">${esc(t.id)} • 🏢 ${esc(ctx.displayName || t.kindergarten || '')} • ${esc(t.status)}</div>
                  </div>
                  <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isSel ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}">${isSel ? '✓' : ''}</span>
                </button>
              `;
            }).join('') : `
              <div class="bg-white border border-slate-200 rounded-xl p-3 text-center text-xs font-bold text-slate-500">
                ${en ? 'No open tickets found for this site.' : 'אין כרגע קריאות פתוחות באתר זה.'}
              </div>
            `}
          </div>

          ${d.selectedTicketId ? `
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Quick completion note (optional):' : 'הערת ביצוע קצרה (אופציונלי):'}</label>
              <input id="borisCloseNoteInp" type="text" value="${escA(d.closeNotes || '')}" oninput="BorisAssistant.updateDraftField('closeNotes', this.value, true)" placeholder="${en ? 'What was fixed...' : 'למשל: הוחלף ברז ונבדקה תקינות...'}" class="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none" />
            </div>
          ` : ''}

          <div class="flex flex-col sm:flex-row gap-2 pt-1">
            <button type="button" onclick="BorisAssistant.executeCloseTicket(false)" ${!d.selectedTicketId ? 'disabled' : ''} class="flex-1 ${d.selectedTicketId ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow' : 'bg-slate-200 text-slate-500 cursor-not-allowed'} font-extrabold text-xs sm:text-sm py-3 rounded-xl transition">✅ ${en ? 'Close Now' : 'סמן כטופלה מיד'}</button>
            <button type="button" onclick="BorisAssistant.executeCloseTicket(true)" ${!d.selectedTicketId ? 'disabled' : ''} class="${d.selectedTicketId ? 'bg-teal-700 hover:bg-teal-800 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'} font-extrabold text-xs py-3 px-3 rounded-xl transition">📷 ${en ? '+ Photo / Parts' : '+ תמונה / חלקים'}</button>
          </div>
        </div>
      `;
      return;
    }

    // 5. Site Report Confirmation Card
    if (d.intent === 'site_report') {
      const g = getAllSitesPool().find(x => x.id === d.gardenId) || null;
      const scope = d.reportScope || 'active';
      const matchingList = g ? getAllTicketsForSite(g, scope) : [];
      const previewText = matchingList.length ? buildReportPreviewTextForDraft() : '';

      box.innerHTML = `
        <div class="bg-sky-50/80 border-2 border-sky-500 rounded-2xl p-3.5 space-y-3 shadow-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-sky-950">📊 ${en ? 'Consolidated Site Report' : 'זיהיתי: דוח ליקויים מרוכז לשליחה'}</span>
            <span class="text-[10px] font-extrabold bg-sky-700 text-white px-2 py-0.5 rounded-full">${matchingList.length} ${en ? 'items' : 'קריאות'}</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📍 ${en ? 'Site:' : 'אתר / מבנה:'}</label>
              <select onchange="BorisAssistant.updateDraftField('gardenId', this.value)" class="w-full bg-white border ${g ? 'border-sky-300' : 'border-amber-400'} rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                ${buildSiteOptionsHtml(d.gardenId, true)}
              </select>
            </div>
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">🔍 ${en ? 'Include:' : 'אילו קריאות לכלול:'}</label>
              <select onchange="BorisAssistant.updateDraftField('reportScope', this.value)" class="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none">
                <option value="active" ${scope === 'active' ? 'selected' : ''}>🔥 ${en ? 'Active Defects Only' : 'ליקויים פעילים בלבד'}</option>
                <option value="all" ${scope === 'all' ? 'selected' : ''}>📋 ${en ? 'All (Active + Closed)' : 'הכל (פעילים + סגורים)'}</option>
                <option value="done" ${scope === 'done' ? 'selected' : ''}>✅ ${en ? 'Completed Only' : 'שטופלו בלבד'}</option>
              </select>
            </div>
          </div>

          ${matchingList.length ? `
            <div>
              <label class="block text-[11px] font-bold text-slate-600 mb-1">📝 ${en ? 'Ready to send (editable):' : 'תצוגה מקדימה לשליחה (ניתן לערוך):'}</label>
              <textarea id="borisReportPreviewTa" rows="5" class="w-full bg-white border border-sky-200 rounded-xl p-2.5 text-xs font-medium text-slate-800 leading-relaxed outline-none">${esc(previewText)}</textarea>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              <button type="button" onclick="BorisAssistant.executeReportAction('whatsapp')" class="col-span-2 sm:col-span-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-2.5 px-3 rounded-xl shadow transition">💬 ${en ? 'Send WhatsApp' : 'שלח בוואטסאפ'}</button>
              <button type="button" onclick="BorisAssistant.executeReportAction('card')" class="bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs py-2.5 px-3 rounded-xl shadow transition">🖼️ ${en ? 'Branded Card' : 'כרטיס ממותג'}</button>
              <button type="button" id="borisReportCopyBtn" onclick="BorisAssistant.executeReportAction('copy')" class="bg-slate-800 hover:bg-slate-900 text-white font-extrabold text-xs py-2.5 px-3 rounded-xl transition">📋 ${en ? 'Copy' : 'העתק'}</button>
            </div>
          ` : `
            <div class="bg-white border border-slate-200 rounded-xl p-3 text-center text-xs font-bold text-slate-500">
              ${g ? (en ? 'No matching tickets for this site in the selected filter.' : 'אין קריאות בסינון זה עבור האתר שנבחר (נסה לשנות ל״הכל״).') : (en ? 'Select a site above to generate the report.' : 'בחר אתר למעלה להפקת הדוח המרוכז.')}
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
        `${name}, mark the ticket at ${s1} as completed`,
        `${name}, add ${s1} to my route`,
        `${name}, open a ticket at ${s1} leaf blowing in yard`,
        `${name}, prepare a defect report for ${s1}`
      ] : [
        `${name}, סמן שהקריאה ב${s1} טופלה`,
        `${name}, תוסיף לסבב שלי את ${s1}`,
        `${name}, תפתח לי קריאה ב${s1} לעשות מפוח בחצר`,
        `${name}, תכין לי דוח מרוכז של הליקויים ב${s1} ותעלה לשליחה`
      ];
    } else {
      samples = en ? [
        `${name}, open a ticket at ${s1} leaf blowing in yard`,
        `${name}, add ${s1} and ${s2} to my route`,
        `${name}, prepare a defect report for ${s1} to send`,
        `${name}, mark the ticket at ${s1} as completed`
      ] : [
        `${name}, תפתח לי קריאה ב${s1} לעשות מפוח בחצר`,
        `${name}, תוסיף לסבב שלי את ${s1} ו${s2}`,
        `${name}, תכין לי דוח מרוכז של הליקויים ב${s1} ותעלה לי לשליחה`,
        `${name}, סמן שהקריאה ב${s1} טופלה`
      ];
    }

    if (exBox) {
      exBox.innerHTML = `
        <div class="text-[11px] font-extrabold text-slate-500">💡 ${en ? 'Try tapping a quick example:' : 'דוגמאות לפקודות (לחץ לניסיון מהיר):'}</div>
        <div class="flex flex-col gap-1.5">
          ${samples.map(cmd => `
            <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(cmd)}')" class="w-full ${en ? 'text-left' : 'text-right'} bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-300 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl transition truncate">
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
          <div class="text-[11px] font-extrabold text-slate-400">🕒 ${en ? 'Recent commands:' : 'פקודות אחרונות:'}</div>
          <div class="flex flex-wrap gap-1.5">
            ${hist.map(cmd => `
              <button type="button" onclick="BorisAssistant.runSampleCommand('${escA(cmd)}')" class="bg-white hover:bg-indigo-50 border border-slate-200 text-slate-700 text-[11px] font-bold px-2.5 py-1 rounded-lg max-w-full truncate transition">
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
    if (!skipRerender) renderDraftCard();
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
    if (!currentDraft.gardenIds.includes(id)) {
      currentDraft.gardenIds.push(id);
    }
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
    toggleVoice: toggleVoiceListening,
    submitForm,
    runSampleCommand,
    parseCommand,
    forceIntent,
    clearDraft,
    updateDraftField,
    removeRouteGarden,
    addRouteGardenFromSelect,
    changeCloseSite,
    selectCloseTicket,
    executeOpenTicket,
    executeAddToRoute,
    executeCloseTicket,
    executeReportAction
  };
})();
