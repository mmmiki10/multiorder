// MultiOrder v58 — Muse upgrade module (additive, no DB migration)
// Principles: Boris never decides priorities; field staff are never stopped
// with questions; nothing here changes DB/RLS/roles/billing/offline flows.
// Storage is local-first (localStorage) with a best-effort mirror into the
// existing ticket_meta blob for the "disconnected" state.
(function () {
  'use strict';
  if (window.__moMuseUpgradeInit) return;
  window.__moMuseUpgradeInit = true;

  var LS_DISC = 'mo_disconnected_v1';
  var LS_ORDER = 'mo_decision_order_v1';
  var LS_FIELD = 'mo_field_mode_v1';
  var LS_DARK = 'mo_dark_mode_v1';

  var DISC_TYPES = [
    { key: 'water', icon: '💧', label: 'מים מנותקים', short: 'מים' },
    { key: 'power', icon: '⚡', label: 'חשמל מנותק', short: 'חשמל' },
    { key: 'boiler', icon: '🔥', label: 'דוד מנותק', short: 'דוד' },
    { key: 'gate', icon: '🚪', label: 'שער מפורק', short: 'שער' },
    { key: 'yard', icon: '🧒', label: 'חצר סגורה', short: 'חצר' }
  ];
  function discType(key) {
    for (var i = 0; i < DISC_TYPES.length; i++) if (DISC_TYPES[i].key === key) return DISC_TYPES[i];
    return { key: key, icon: '🔴', label: key, short: key };
  }

  // ---------- tiny helpers ----------
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function lsGet(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function getTickets() { try { return (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets : []; } catch (e) { return []; } }
  function getGardens() { try { return (typeof gardensList !== 'undefined' && Array.isArray(gardensList)) ? gardensList : []; } catch (e) { return []; } }
  function getStaff() {
    var out = [];
    try { if (typeof staffList !== 'undefined' && Array.isArray(staffList)) out = out.concat(staffList); } catch (e) {}
    try {
      if (typeof areaManagersList !== 'undefined' && Array.isArray(areaManagersList)) {
        areaManagersList.forEach(function (m) { if (m && m.name) out.push(m.name); });
      }
    } catch (e) {}
    return Array.from(new Set(out.filter(Boolean).map(String)));
  }
  function findTicket(id) { return getTickets().find(function (t) { return t && String(t.id) === String(id); }) || null; }
  function isOpen(t) { return t && t.status !== 'טופלה'; }
  function buildingLabel(t) {
    if (!t) return '';
    try {
      if (typeof resolveTicketContext === 'function') {
        var ctx = resolveTicketContext(t);
        if (ctx && ctx.displayName) return ctx.displayName + (ctx.town ? ' • ' + ctx.town : '');
      }
    } catch (e) {}
    return String(t.kindergarten || '') + (t.town ? ' • ' + t.town : '');
  }
  function fmtTime(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    return d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  }
  function fmtDuration(ms) {
    var mins = Math.max(0, Math.round(ms / 60000));
    if (mins < 1) return 'פחות מדקה';
    if (mins < 60) return mins + ' דק׳';
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h < 24) return h + ' שע׳' + (m ? ' ו-' + m + ' דק׳' : '');
    var days = Math.floor(h / 24);
    return days + (days === 1 ? ' יום' : ' ימים') + (h % 24 ? ' ו-' + (h % 24) + ' שע׳' : '');
  }
  function fmtAge(iso) {
    if (!iso) return 'גיל לא ידוע';
    var ms = Date.now() - new Date(iso).getTime();
    if (isNaN(ms)) return 'גיל לא ידוע';
    if (ms < 3600000) return 'נפתחה לפני ' + fmtDuration(ms);
    if (ms < 86400000) return 'נפתחה היום, לפני ' + fmtDuration(ms);
    return 'פתוחה כבר ' + fmtDuration(ms);
  }
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('moUpToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'moUpToast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3400);
  }

  // ---------- disconnected state ----------
  var disc = lsGet(LS_DISC, null);
  if (!disc || typeof disc !== 'object') disc = { active: {}, log: [] };
  if (!disc.active || typeof disc.active !== 'object') disc.active = {};
  if (!Array.isArray(disc.log)) disc.log = [];

  function saveDisc() { lsSet(LS_DISC, disc); }
  function activeFor(tid) { return disc.active[String(tid)] || []; }
  function allActive() {
    var out = [];
    Object.keys(disc.active).forEach(function (tid) {
      (disc.active[tid] || []).forEach(function (e) { out.push({ tid: tid, type: e.type, since: e.since }); });
    });
    out.sort(function (a, b) { return new Date(a.since) - new Date(b.since); });
    return out;
  }
  // Best-effort mirror into existing ticket_meta (already synced by the app).
  // localStorage stays authoritative for this module; no schema change.
  function mirrorMeta(tid) {
    try {
      if (typeof ticketMetaMap === 'undefined' || !ticketMetaMap) return;
      var list = activeFor(tid).map(function (e) { return { type: e.type, since: e.since }; });
      if (!ticketMetaMap[tid]) ticketMetaMap[tid] = {};
      if (list.length) ticketMetaMap[tid].disconnected = list;
      else delete ticketMetaMap[tid].disconnected;
      if (typeof saveLocalCache === 'function') saveLocalCache();
      if (typeof hasCloudBackend === 'function' && hasCloudBackend() &&
          typeof enqueueOfflineOp === 'function') {
        enqueueOfflineOp({
          type: 'upsert_directory', key: 'ticket_meta',
          payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
        });
        if (typeof commitOutboxNow === 'function') commitOutboxNow();
      }
    } catch (e) { /* local state already saved */ }
  }
  // Merge anything another device put into ticket_meta (union, earliest wins).
  function mergeFromMeta() {
    try {
      if (typeof ticketMetaMap === 'undefined' || !ticketMetaMap) return false;
      var changed = false;
      Object.keys(ticketMetaMap).forEach(function (tid) {
        var list = ticketMetaMap[tid] && ticketMetaMap[tid].disconnected;
        if (!Array.isArray(list)) return;
        list.forEach(function (e) {
          if (!e || !e.type || !e.since) return;
          var cur = activeFor(tid).find(function (x) { return x.type === e.type; });
          if (!cur) {
            if (!disc.active[tid]) disc.active[tid] = [];
            disc.active[tid].push({ type: e.type, since: e.since });
            changed = true;
          } else if (new Date(e.since) < new Date(cur.since)) {
            cur.since = e.since; changed = true;
          }
        });
      });
      if (changed) saveDisc();
      return changed;
    } catch (e) { return false; }
  }
  function toggleDisconnected(tid, type) {
    tid = String(tid);
    var list = disc.active[tid] || (disc.active[tid] = []);
    var idx = list.findIndex(function (e) { return e.type === type; });
    var t = discType(type);
    if (idx >= 0) {
      var entry = list.splice(idx, 1)[0];
      if (!list.length) delete disc.active[tid];
      var until = new Date().toISOString();
      disc.log.unshift({ tid: tid, type: type, since: entry.since, until: until });
      disc.log = disc.log.slice(0, 100);
      saveDisc(); mirrorMeta(tid);
      toast('✅ ' + t.short + ' חובר — היה מנותק ' + fmtDuration(Date.now() - new Date(entry.since).getTime()));
    } else {
      list.push({ type: type, since: new Date().toISOString() });
      saveDisc(); mirrorMeta(tid);
      toast('🔴 סומן: ' + t.label + ' (מאז ' + fmtTime(new Date().toISOString()) + ')');
    }
    refreshAll();
  }
  // A closed ticket cannot stay "disconnected": move to log automatically.
  function pruneClosed() {
    var changed = false;
    Object.keys(disc.active).forEach(function (tid) {
      var t = findTicket(tid);
      if (t && !isOpen(t)) {
        (disc.active[tid] || []).forEach(function (e) {
          disc.log.unshift({ tid: tid, type: e.type, since: e.since, until: new Date().toISOString(), auto: true });
        });
        delete disc.active[tid];
        changed = true;
        mirrorMeta(tid);
      }
    });
    if (changed) { disc.log = disc.log.slice(0, 100); saveDisc(); }
    return changed;
  }
  function chipsHtml(tid) {
    var act = activeFor(tid);
    return '<div class="mo-disc-chips" role="group" aria-label="מצב מנותק">' +
      DISC_TYPES.map(function (dt) {
        var on = act.find(function (e) { return e.type === dt.key; });
        return '<button type="button" class="mo-chip' + (on ? ' on' : '') + '" aria-pressed="' + Boolean(on) + '"' +
          ' data-mo-disc="' + esc(tid) + '|' + dt.key + '">' +
          dt.icon + ' ' + esc(dt.label) +
          (on ? ' <span class="mo-chip-since">מאז ' + fmtTime(on.since) + ' • לחץ לחיבור</span>' : '') +
          '</button>';
      }).join('') + '</div>';
  }
  function redStripHtml(tid) {
    var act = activeFor(tid);
    if (!act.length) return '';
    return '<div class="mo-red-strip">🔴 מנותק עכשיו: ' + act.map(function (e) {
      var dt = discType(e.type);
      return dt.icon + ' ' + esc(dt.label) + ' מאז ' + fmtTime(e.since) +
        ' (' + fmtDuration(Date.now() - new Date(e.since).getTime()) + ')';
    }).join(' • ') + '</div>';
  }

  // ---------- styles ----------
  var css = [
    '#moUpBar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}',
    '#moUpBar button{flex:1 1 auto;min-height:44px;border-radius:14px;border:2px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:800;font-size:13px;padding:8px 10px;cursor:pointer}',
    '#moUpBar button:active{transform:scale(.97)}',
    '#moUpBar button[aria-pressed="true"]{background:#0f172a;color:#fff;border-color:#0f172a}',
    '#moUpBar button.mo-up-danger{border-color:#dc2626;color:#b91c1c;background:#fef2f2}',
    '#moUpDiscStrip{margin:0 0 12px}',
    '.mo-red-strip{background:#dc2626;color:#fff;font-weight:800;font-size:13px;border-radius:12px;padding:9px 12px;margin-top:8px;line-height:1.5}',
    '#moUpDiscStrip .mo-red-strip{margin-top:0;cursor:pointer;text-align:right;width:100%;border:0}',
    '.mo-disc-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.mo-chip{min-height:44px;border-radius:999px;border:2px solid #cbd5e1;background:#fff;color:#334155;font-weight:800;font-size:13px;padding:7px 13px;cursor:pointer}',
    '.mo-chip.on{background:#dc2626;border-color:#991b1b;color:#fff}',
    '.mo-chip-since{font-weight:700;font-size:11px;opacity:.92}',
    '.mo-up-overlay{position:fixed;inset:0;z-index:96;background:rgba(15,23,42,.6);display:flex;align-items:flex-end;justify-content:center}',
    '@media(min-width:640px){.mo-up-overlay{align-items:center;padding:16px}}',
    '.mo-up-sheet{background:#f8fafc;width:100%;max-width:640px;max-height:92vh;display:flex;flex-direction:column;border-radius:22px 22px 0 0;box-shadow:0 24px 60px rgba(0,0,0,.35)}',
    '@media(min-width:640px){.mo-up-sheet{border-radius:22px}}',
    '.mo-up-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:16px 18px 10px}',
    '.mo-up-title{font-size:18px;font-weight:900;color:#0f172a}',
    '.mo-up-sub{font-size:12px;color:#475569;font-weight:600;margin-top:2px;line-height:1.5}',
    '.mo-up-x{width:40px;height:40px;border-radius:999px;border:0;background:#e2e8f0;color:#0f172a;font-weight:900;cursor:pointer;flex-shrink:0}',
    '.mo-up-body{overflow-y:auto;padding:6px 18px 20px}',
    '.mo-card{background:#fff;border:2px solid #e2e8f0;border-radius:16px;padding:12px;margin-bottom:10px}',
    '.mo-card.dragging{opacity:.45;border-color:#0f766e}',
    '.mo-card-title{font-weight:900;color:#0f172a;font-size:15px;line-height:1.4}',
    '.mo-facts{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}',
    '.mo-fact{background:#f1f5f9;color:#334155;border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:800}',
    '.mo-fact.red{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca}',
    '.mo-row-btns{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}',
    '.mo-btn{min-height:42px;border-radius:12px;border:2px solid #cbd5e1;background:#fff;color:#0f172a;font-weight:800;font-size:13px;padding:7px 14px;cursor:pointer}',
    '.mo-btn.primary{background:#0f766e;border-color:#0f766e;color:#fff}',
    '.mo-btn:active{transform:scale(.97)}',
    '#moSearchInput{width:100%;box-sizing:border-box;border:2px solid #94a3b8;border-radius:14px;padding:13px 14px;font-size:16px;font-weight:700;outline:none;background:#fff;color:#0f172a}',
    '.mo-result{width:100%;text-align:right;background:#fff;border:2px solid #e2e8f0;border-radius:14px;padding:11px 13px;margin-bottom:8px;cursor:pointer;display:block}',
    '.mo-result.sel{border-color:#0f766e;background:#f0fdfa}',
    '.mo-result-kind{font-size:11px;font-weight:900;color:#0f766e}',
    '.mo-result-title{font-weight:900;color:#0f172a;font-size:14.5px;margin-top:1px}',
    '.mo-result-sub{font-size:12px;color:#475569;font-weight:600;margin-top:1px}',
    '.mo-empty{text-align:center;color:#475569;font-weight:700;padding:26px 10px;line-height:1.7}',
    '#moUpToast{position:fixed;bottom:110px;right:16px;left:16px;max-width:480px;margin:0 auto;z-index:120;background:#0f172a;color:#fff;font-weight:800;font-size:14px;border-radius:14px;padding:12px 16px;text-align:center;opacity:0;pointer-events:none;transition:opacity .25s;box-shadow:0 12px 32px rgba(0,0,0,.3)}',
    '#moUpToast.show{opacity:1}',
    'main{padding-bottom:7rem}',
    // field mode: big targets, sun contrast, fewer distractions
    'html.mo-field body{background:#fff}',
    'html.mo-field main button,html.mo-field main a{min-height:52px}',
    'html.mo-field main .text-xs,html.mo-field main .text-\\[11px\\]{font-size:14px!important;line-height:1.5!important}',
    'html.mo-field main .text-sm{font-size:16.5px!important}',
    'html.mo-field main .text-slate-500,html.mo-field main .text-slate-600{color:#1e293b!important}',
    'html.mo-field #feedbackFabBtn,html.mo-field #borisFabBtn{display:none!important}',
    'html.mo-field #moUpBar button{min-height:56px;font-size:15px;border-color:#0f172a}',
    // dark mode: careful surface overrides only (no filter)
    'html.mo-dark body{background:#0b1220!important;color:#e2e8f0}',
    'html.mo-dark .bg-white{background-color:#111c2e!important}',
    'html.mo-dark .bg-slate-50,html.mo-dark .bg-slate-100{background-color:#16233a!important}',
    'html.mo-dark .text-slate-900,html.mo-dark .text-slate-800,html.mo-dark .text-slate-700{color:#f1f5f9!important}',
    'html.mo-dark .text-slate-600,html.mo-dark .text-slate-500,html.mo-dark .text-slate-400{color:#b6c2d4!important}',
    'html.mo-dark .border-slate-200,html.mo-dark .border-slate-100,html.mo-dark .border-slate-300{border-color:#2a3a56!important}',
    'html.mo-dark input,html.mo-dark select,html.mo-dark textarea{background-color:#0f1a2c!important;color:#f1f5f9!important;border-color:#2a3a56!important}',
    'html.mo-dark .mo-up-sheet{background:#0d1626}',
    'html.mo-dark .mo-card,html.mo-dark .mo-result,html.mo-dark #moUpBar button,html.mo-dark .mo-btn,html.mo-dark .mo-chip{background:#142238;color:#f1f5f9;border-color:#2a3a56}',
    'html.mo-dark .mo-chip.on{background:#dc2626;color:#fff}',
    'html.mo-dark .mo-card-title,html.mo-dark .mo-result-title,html.mo-dark .mo-up-title{color:#f8fafc}',
    'html.mo-dark .mo-up-sub,html.mo-dark .mo-result-sub,html.mo-dark .mo-empty{color:#b6c2d4}',
    'html.mo-dark .mo-fact{background:#1c2c47;color:#dbe7f5}',
    'html.mo-dark .mo-fact.red{background:#3b1220;color:#fda4af}',
    'html.mo-dark #moSearchInput{background:#0f1a2c;color:#f8fafc}',
    'html.mo-dark .bg-amber-50,html.mo-dark .bg-teal-50,html.mo-dark .bg-emerald-50,html.mo-dark .bg-rose-50,html.mo-dark .bg-sky-50,html.mo-dark .bg-purple-50,html.mo-dark .bg-indigo-50{background-color:#16233a!important}',
    'html.mo-dark .text-amber-950,html.mo-dark .text-amber-900,html.mo-dark .text-teal-950,html.mo-dark .text-emerald-950,html.mo-dark .text-rose-950{color:#f1f5f9!important}',
    'html.mo-dark nav{background-color:#0d1626!important}'
  ].join('\n');
  var styleEl = document.createElement('style');
  styleEl.id = 'moUpgradeStyle';
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  // ---------- toolbar + home disconnected strip ----------
  var fieldMode = lsGet(LS_FIELD, false) === true;
  var darkMode = lsGet(LS_DARK, false) === true;
  function applyModes() {
    document.documentElement.classList.toggle('mo-field', fieldMode);
    document.documentElement.classList.toggle('mo-dark', darkMode);
    var fb = document.getElementById('moFieldBtn');
    if (fb) { fb.setAttribute('aria-pressed', String(fieldMode)); fb.textContent = fieldMode ? '☀️ מצב שטח פעיל' : '☀️ מצב שטח'; }
    var db = document.getElementById('moDarkBtn');
    if (db) { db.setAttribute('aria-pressed', String(darkMode)); db.textContent = darkMode ? '🌙 כהה פעיל' : '🌙 מצב כהה'; }
  }
  function ensureToolbar() {
    var main = document.querySelector('main');
    if (!main) return;
    if (!document.getElementById('moUpBar')) {
      var bar = document.createElement('div');
      bar.id = 'moUpBar';
      bar.setAttribute('data-no-i18n', '');
      bar.innerHTML =
        '<button type="button" id="moSearchBtn">🔍 חיפוש</button>' +
        '<button type="button" id="moDecisionBtn">🧭 לוח הכרעה</button>' +
        '<button type="button" id="moDiscBtn">🔴 מנותק עכשיו</button>' +
        '<button type="button" id="moFieldBtn" aria-pressed="false">☀️ מצב שטח</button>' +
        '<button type="button" id="moDarkBtn" aria-pressed="false">🌙 מצב כהה</button>';
      var strip = document.createElement('div');
      strip.id = 'moUpDiscStrip';
      strip.setAttribute('data-no-i18n', '');
      main.insertBefore(strip, main.firstChild);
      main.insertBefore(bar, main.firstChild);
      document.getElementById('moSearchBtn').addEventListener('click', openSearch);
      document.getElementById('moDecisionBtn').addEventListener('click', openDecision);
      document.getElementById('moDiscBtn').addEventListener('click', openDisconnected);
      document.getElementById('moFieldBtn').addEventListener('click', function () {
        fieldMode = !fieldMode; lsSet(LS_FIELD, fieldMode); applyModes();
        toast(fieldMode ? '☀️ מצב שטח פעיל — כפתורים גדולים, פחות הסחות' : 'מצב שטח כובה');
      });
      document.getElementById('moDarkBtn').addEventListener('click', function () {
        darkMode = !darkMode; lsSet(LS_DARK, darkMode); applyModes();
      });
      applyModes();
    }
    var shell = document.getElementById('lockedAppShell');
    var visible = shell && !shell.classList.contains('hidden');
    var barEl = document.getElementById('moUpBar');
    var stripEl = document.getElementById('moUpDiscStrip');
    if (barEl) barEl.style.display = visible ? '' : 'none';
    if (stripEl) stripEl.style.display = visible ? '' : 'none';
  }
  function renderHomeStrip() {
    ensureToolbar();
    var strip = document.getElementById('moUpDiscStrip');
    var btn = document.getElementById('moDiscBtn');
    var act = allActive();
    if (btn) {
      var lbl = '🔴 מנותק עכשיו' + (act.length ? ' (' + act.length + ')' : '');
      if (btn.textContent !== lbl) btn.textContent = lbl;
      btn.classList.toggle('mo-up-danger', act.length > 0);
    }
    if (!strip) return;
    var html = !act.length ? '' :
      '<button type="button" class="mo-red-strip" id="moHomeDiscBtn">🔴 מנותק עכשיו (' + act.length + '): ' +
      act.slice(0, 3).map(function (e) {
        var t = findTicket(e.tid);
        return discType(e.type).icon + ' ' + esc(discType(e.type).short) + ' — ' +
          esc(t ? buildingLabel(t) : e.tid) + ' מאז ' + fmtTime(e.since);
      }).join(' • ') + (act.length > 3 ? ' ועוד…' : '') + '</button>';
    if (strip.innerHTML === html) return; // avoid MutationObserver feedback loop
    strip.innerHTML = html;
    var b = document.getElementById('moHomeDiscBtn');
    if (b) b.addEventListener('click', openDisconnected);
  }

  // ---------- generic sheet ----------
  var overlay = null;
  function openSheet(title, sub, bodyHtml) {
    closeSheet();
    overlay = document.createElement('div');
    overlay.className = 'mo-up-overlay';
    overlay.setAttribute('data-no-i18n', '');
    overlay.innerHTML = '<div class="mo-up-sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="mo-up-head"><div><div class="mo-up-title">' + esc(title) + '</div>' +
      (sub ? '<div class="mo-up-sub">' + esc(sub) + '</div>' : '') + '</div>' +
      '<button type="button" class="mo-up-x" aria-label="סגור">✕</button></div>' +
      '<div class="mo-up-body">' + bodyHtml + '</div></div>';
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeSheet(); });
    overlay.querySelector('.mo-up-x').addEventListener('click', closeSheet);
    document.body.appendChild(overlay);
    return overlay.querySelector('.mo-up-body');
  }
  function closeSheet() { if (overlay) { overlay.remove(); overlay = null; } }
  function openTicketSafely(tid) {
    var t = findTicket(tid);
    if (!t) { toast('הקריאה לא נמצאה במכשיר'); return; }
    var teacher = false;
    try { teacher = (typeof editMode !== 'undefined' && editMode === 'teacher'); } catch (e) {}
    if (!teacher && typeof openWorkModal === 'function') {
      closeSheet();
      openWorkModal(t.id);
      setTimeout(refreshWorkModalChips, 60);
    } else {
      showTicketDetail(t);
    }
  }
  function ticketFactsHtml(t) {
    var act = activeFor(t.id);
    return '<div class="mo-facts">' +
      '<span class="mo-fact">🏫 ' + esc(buildingLabel(t)) + '</span>' +
      '<span class="mo-fact">📌 ' + esc(t.status || '') + '</span>' +
      '<span class="mo-fact">🕐 ' + esc(fmtAge(t.created_at)) + '</span>' +
      (t.assigned_to ? '<span class="mo-fact">👤 ' + esc(t.assigned_to) + '</span>' : '') +
      (act.length ? '<span class="mo-fact red">🔴 ' + act.map(function (e) { return esc(discType(e.type).label); }).join(', ') + '</span>' : '') +
      '</div>';
  }
  function showTicketDetail(t) {
    var body = openSheet(t.title || 'קריאה', 'קריאה ' + t.id,
      '<div class="mo-card">' + ticketFactsHtml(t) +
      (t.description ? '<p style="margin-top:10px;font-weight:600;line-height:1.6">' + esc(t.description) + '</p>' : '') +
      redStripHtml(t.id) +
      (isOpen(t) ? '<div style="margin-top:12px;font-weight:900">מצב מנותק (לחיצה אחת, בלי שאלות):</div>' + chipsHtml(t.id) : '') +
      '</div>');
    bindChips(body, function () { showTicketDetail(findTicket(t.id) || t); });
  }
  function bindChips(root, after) {
    if (!root) return;
    root.querySelectorAll('[data-mo-disc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-mo-disc').split('|');
        toggleDisconnected(parts[0], parts[1]);
        if (after) after();
      });
    });
  }

  // ---------- disconnected list ----------
  function openDisconnected() {
    mergeFromMeta(); pruneClosed();
    var act = allActive();
    var html;
    if (!act.length) {
      html = '<div class="mo-empty">✅ שום דבר לא מנותק עכשיו.<br>כדי לסמן: פתח קריאה ולחץ על צ׳יפ כמו 💧 מים מנותקים — לחיצה אחת, בלי שאלות באמצע עבודה.</div>';
    } else {
      html = act.map(function (e) {
        var t = findTicket(e.tid);
        var dt = discType(e.type);
        return '<div class="mo-card">' +
          '<div class="mo-card-title">' + dt.icon + ' ' + esc(dt.label) + ' — ' + esc(t ? buildingLabel(t) : e.tid) + '</div>' +
          '<div class="mo-facts"><span class="mo-fact red">מאז ' + fmtTime(e.since) + ' (' + fmtDuration(Date.now() - new Date(e.since).getTime()) + ')</span>' +
          (t ? '<span class="mo-fact">' + esc(t.title || '') + '</span><span class="mo-fact">📌 ' + esc(t.status || '') + '</span>' : '<span class="mo-fact">קריאה לא נמצאה במכשיר</span>') + '</div>' +
          '<div class="mo-row-btns">' +
          '<button type="button" class="mo-btn primary" data-mo-reconnect="' + esc(e.tid) + '|' + e.type + '">✅ חובר</button>' +
          (t ? '<button type="button" class="mo-btn" data-mo-open="' + esc(e.tid) + '">פתח קריאה</button>' : '') +
          '</div></div>';
      }).join('');
    }
    if (disc.log.length) {
      html += '<div style="font-weight:900;margin:14px 0 8px">חוברו לאחרונה</div>' + disc.log.slice(0, 8).map(function (e) {
        var t = findTicket(e.tid);
        return '<div class="mo-card" style="padding:9px 12px"><span style="font-weight:800">' + discType(e.type).icon + ' ' +
          esc(discType(e.type).short) + ' — ' + esc(t ? buildingLabel(t) : e.tid) + '</span>' +
          '<div class="mo-facts"><span class="mo-fact">' + fmtTime(e.since) + '–' + fmtTime(e.until) +
          ' • היה מנותק ' + fmtDuration(new Date(e.until) - new Date(e.since)) + '</span></div></div>';
      }).join('');
    }
    var body = openSheet('🔴 מנותק עכשיו', 'עובדות בלבד. הסימון אופציונלי — לחיצה אחת לסמן, לחיצה אחת לחבר.', html);
    body.querySelectorAll('[data-mo-reconnect]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.getAttribute('data-mo-reconnect').split('|');
        toggleDisconnected(p[0], p[1]); openDisconnected();
      });
    });
    body.querySelectorAll('[data-mo-open]').forEach(function (b) {
      b.addEventListener('click', function () { openTicketSafely(b.getAttribute('data-mo-open')); });
    });
  }

  // ---------- decision board (human order, no AI ranking) ----------
  function orderedOpenTickets() {
    var open = getTickets().filter(isOpen);
    var saved = lsGet(LS_ORDER, []);
    if (!Array.isArray(saved)) saved = [];
    var byId = {};
    open.forEach(function (t) { byId[String(t.id)] = t; });
    var out = [];
    saved.forEach(function (id) { if (byId[String(id)]) { out.push(byId[String(id)]); delete byId[String(id)]; } });
    open.forEach(function (t) { if (byId[String(t.id)]) out.push(t); });
    return out;
  }
  function saveOrder(ids) { lsSet(LS_ORDER, ids); }
  function openDecision() {
    mergeFromMeta(); pruneClosed();
    var list = orderedOpenTickets();
    var html = '<div class="mo-row-btns" style="margin:0 0 12px">' +
      '<button type="button" class="mo-btn" id="moOrderReset">↩️ איפוס סדר</button></div>';
    if (!list.length) {
      html += '<div class="mo-empty">אין קריאות פתוחות כרגע 🎉</div>';
    } else {
      html += list.map(function (t, i) {
        return '<div class="mo-card" draggable="true" data-mo-card="' + esc(t.id) + '">' +
          '<div style="display:flex;gap:10px;align-items:flex-start">' +
          '<div style="font-size:20px;font-weight:900;min-width:30px;text-align:center">' + (i + 1) + '</div>' +
          '<div style="flex:1;min-width:0"><div class="mo-card-title">' + esc(t.title || 'קריאה') + '</div>' +
          ticketFactsHtml(t) + redStripHtml(t.id) + chipsHtml(t.id) + '</div></div>' +
          '<div class="mo-row-btns">' +
          '<button type="button" class="mo-btn" data-mo-up="' + esc(t.id) + '" aria-label="העלה">⬆️ למעלה</button>' +
          '<button type="button" class="mo-btn" data-mo-down="' + esc(t.id) + '" aria-label="הורד">⬇️ למטה</button>' +
          '<button type="button" class="mo-btn primary" data-mo-open="' + esc(t.id) + '">פתח קריאה</button>' +
          '</div></div>';
      }).join('');
    }
    var body = openSheet('🧭 לוח הכרעה',
      'עובדות בלבד — בלי דירוג ובלי ציון של בוריס. אתה קובע את הסדר: גרור, או השתמש בכפתורי למעלה/למטה. הסדר נשמר במכשיר.',
      html);
    function currentIds() {
      return Array.from(body.querySelectorAll('[data-mo-card]')).map(function (el) { return el.getAttribute('data-mo-card'); });
    }
    function move(id, dir) {
      var ids = orderedOpenTickets().map(function (t) { return String(t.id); });
      var i = ids.indexOf(String(id)); var j = i + dir;
      if (i < 0 || j < 0 || j >= ids.length) return;
      var tmp = ids[i]; ids[i] = ids[j]; ids[j] = tmp;
      saveOrder(ids); openDecision();
    }
    body.querySelectorAll('[data-mo-up]').forEach(function (b) { b.addEventListener('click', function () { move(b.getAttribute('data-mo-up'), -1); }); });
    body.querySelectorAll('[data-mo-down]').forEach(function (b) { b.addEventListener('click', function () { move(b.getAttribute('data-mo-down'), 1); }); });
    body.querySelectorAll('[data-mo-open]').forEach(function (b) { b.addEventListener('click', function () { openTicketSafely(b.getAttribute('data-mo-open')); }); });
    var reset = body.querySelector('#moOrderReset');
    if (reset) reset.addEventListener('click', function () { saveOrder([]); toast('הסדר אופס'); openDecision(); });
    bindChips(body, openDecision);
    // HTML5 drag (desktop); buttons cover mobile
    var dragEl = null;
    body.querySelectorAll('[data-mo-card]').forEach(function (card) {
      card.addEventListener('dragstart', function () { dragEl = card; card.classList.add('dragging'); });
      card.addEventListener('dragend', function () {
        card.classList.remove('dragging');
        saveOrder(currentIds()); openDecision();
      });
      card.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (!dragEl || dragEl === card) return;
        var rect = card.getBoundingClientRect();
        var after = (e.clientY - rect.top) > rect.height / 2;
        card.parentNode.insertBefore(dragEl, after ? card.nextSibling : card);
      });
    });
  }

  // ---------- global search (Ctrl/Cmd+K) ----------
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/ך/g, 'כ').replace(/ם/g, 'מ').replace(/ן/g, 'נ').replace(/ף/g, 'פ').replace(/ץ/g, 'צ')
      .replace(/\s+/g, ' ').trim();
  }
  function matches(hay, q) {
    var h = norm(hay);
    return norm(q).split(' ').every(function (tok) { return !tok || h.indexOf(tok) >= 0; });
  }
  function searchAll(q) {
    var results = [];
    getTickets().forEach(function (t) {
      var hay = [t.id, t.title, t.description, t.category, t.kindergarten, t.town, t.assigned_to, t.status].join(' ');
      if (matches(hay, q)) results.push({ kind: 'ticket', id: String(t.id), title: t.title || 'קריאה',
        sub: buildingLabel(t) + ' • ' + (t.status || '') + (activeFor(t.id).length ? ' • 🔴 מנותק' : '') });
    });
    getGardens().forEach(function (g) {
      var hay = [g.name, g.town, g.region, g.address, g.contact_name].join(' ');
      if (matches(hay, q)) results.push({ kind: 'building', id: String(g.id || g.name), title: g.name || 'מבנה',
        sub: [g.town, g.address].filter(Boolean).join(' • ') });
    });
    getStaff().forEach(function (name) {
      if (matches(name, q)) {
        var n = getTickets().filter(function (t) { return isOpen(t) && t.assigned_to === name; }).length;
        results.push({ kind: 'staff', id: name, title: name, sub: 'איש צוות • ' + n + ' קריאות פתוחות' });
      }
    });
    return results.slice(0, 40);
  }
  function showBuildingDetail(g) {
    var open = getTickets().filter(function (t) {
      return isOpen(t) && buildingLabel(t).indexOf(g.name || '\0') >= 0;
    });
    var html = '<div class="mo-card">' +
      '<div class="mo-facts">' +
      (g.town ? '<span class="mo-fact">📍 ' + esc(g.town) + '</span>' : '') +
      (g.address ? '<span class="mo-fact">' + esc(g.address) + '</span>' : '') +
      (g.contact_name ? '<span class="mo-fact">👤 אחראי/ת מבנה: ' + esc(g.contact_name) + '</span>' : '') +
      (g.contact_phone ? '<span class="mo-fact">📞 ' + esc(g.contact_phone) + '</span>' : '') +
      '</div></div>' +
      '<div style="font-weight:900;margin:12px 0 8px">קריאות פתוחות במבנה (' + open.length + ')</div>' +
      (open.length ? open.map(function (t) {
        return '<button type="button" class="mo-result" data-mo-open="' + esc(t.id) + '">' +
          '<div class="mo-result-title">' + esc(t.title || 'קריאה') + '</div>' +
          '<div class="mo-result-sub">' + esc(t.status || '') + ' • ' + esc(fmtAge(t.created_at)) + '</div>' +
          redStripHtml(t.id) + '</button>';
      }).join('') : '<div class="mo-empty">אין קריאות פתוחות במבנה זה ✅</div>');
    var body = openSheet(g.name || 'מבנה', 'מבנה', html);
    body.querySelectorAll('[data-mo-open]').forEach(function (b) {
      b.addEventListener('click', function () { openTicketSafely(b.getAttribute('data-mo-open')); });
    });
  }
  function showStaffDetail(name) {
    var open = getTickets().filter(function (t) { return isOpen(t) && t.assigned_to === name; });
    var html = '<div style="font-weight:900;margin-bottom:8px">קריאות פתוחות אצל ' + esc(name) + ' (' + open.length + ')</div>' +
      (open.length ? open.map(function (t) {
        return '<button type="button" class="mo-result" data-mo-open="' + esc(t.id) + '">' +
          '<div class="mo-result-title">' + esc(t.title || 'קריאה') + '</div>' +
          '<div class="mo-result-sub">' + esc(buildingLabel(t)) + ' • ' + esc(t.status || '') + '</div>' +
          redStripHtml(t.id) + '</button>';
      }).join('') : '<div class="mo-empty">אין קריאות פתוחות ✅</div>');
    var body = openSheet(name, 'איש צוות', html);
    body.querySelectorAll('[data-mo-open]').forEach(function (b) {
      b.addEventListener('click', function () { openTicketSafely(b.getAttribute('data-mo-open')); });
    });
  }
  function openSearch() {
    var body = openSheet('🔍 חיפוש', 'קריאות, מבנים ואנשי צוות — חיפוש אחד. חצים + Enter, Esc לסגירה.',
      '<input id="moSearchInput" type="search" autocomplete="off" placeholder="מה מחפשים? למשל: נזילה, שם מבנה, שם איש שטח" aria-label="חיפוש גלובלי">' +
      '<div id="moSearchResults" style="margin-top:12px"></div>');
    var input = body.querySelector('#moSearchInput');
    var host = body.querySelector('#moSearchResults');
    var sel = 0, current = [];
    function render() {
      var q = input.value.trim();
      if (!q) {
        current = [];
        host.innerHTML = '<div class="mo-empty">התחל להקליד — מחפש בקריאות, במבנים ובאנשי הצוות שכבר במכשיר.</div>';
        return;
      }
      current = searchAll(q);
      sel = Math.min(sel, Math.max(0, current.length - 1));
      if (!current.length) { host.innerHTML = '<div class="mo-empty">לא נמצא כלום עבור "' + esc(q) + '"</div>'; return; }
      var kindLabel = { ticket: '📋 קריאה', building: '🏫 מבנה', staff: '👤 איש צוות' };
      host.innerHTML = current.map(function (r, i) {
        return '<button type="button" class="mo-result' + (i === sel ? ' sel' : '') + '" data-mo-res="' + i + '">' +
          '<div class="mo-result-kind">' + kindLabel[r.kind] + '</div>' +
          '<div class="mo-result-title">' + esc(r.title) + '</div>' +
          '<div class="mo-result-sub">' + esc(r.sub) + '</div></button>';
      }).join('');
      host.querySelectorAll('[data-mo-res]').forEach(function (b) {
        b.addEventListener('click', function () { pick(current[Number(b.getAttribute('data-mo-res'))]); });
      });
    }
    function pick(r) {
      if (!r) return;
      if (r.kind === 'ticket') openTicketSafely(r.id);
      else if (r.kind === 'building') {
        var g = getGardens().find(function (x) { return String(x.id || x.name) === r.id; });
        if (g) showBuildingDetail(g);
      } else showStaffDetail(r.id);
    }
    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, current.length - 1); render(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(current[sel]); }
    });
    render();
    setTimeout(function () { input.focus(); }, 60);
  }

  // ---------- work-modal chips + card red strips ----------
  function refreshWorkModalChips() {
    var modal = document.getElementById('workModal');
    if (!modal || modal.classList.contains('hidden')) return;
    var tid = null;
    try { tid = (typeof activeWorkTicketId !== 'undefined') ? activeWorkTicketId : null; } catch (e) {}
    if (!tid) return;
    var host = document.getElementById('moWorkDiscHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'moWorkDiscHost';
      host.setAttribute('data-no-i18n', '');
      var anchor = document.getElementById('wmMetaDatesStrip') || document.getElementById('wmDesc');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(host, anchor.nextSibling);
      else modal.appendChild(host);
    }
    var t = findTicket(tid);
    var html = '<div style="margin-top:10px;font-weight:900;font-size:13px">🔴 מצב מנותק / נקודת אל-חזור <span style="font-weight:600;color:#64748b">(אופציונלי, לחיצה אחת)</span></div>' +
      redStripHtml(tid) + (t && isOpen(t) ? chipsHtml(tid) : '');
    if (host.innerHTML === html) return;
    host.innerHTML = html;
    bindChips(host, refreshWorkModalChips);
  }
  function decorateCards() {
    var btns = document.querySelectorAll('main [onclick*="openWorkModal(\'"]');
    btns.forEach(function (btn) {
      var m = /openWorkModal\('([^']+)'\)/.exec(btn.getAttribute('onclick') || '');
      if (!m) return;
      var tid = m[1];
      var el = btn, card = null;
      for (var i = 0; i < 7 && el; i++) {
        el = el.parentElement;
        if (el && el.className && String(el.className).indexOf('rounded-xl') >= 0 &&
            String(el.className).indexOf('border') >= 0 && el.textContent.indexOf(tid) >= 0) { card = el; break; }
      }
      if (!card) return;
      var existing = card.querySelector(':scope > .mo-card-disc');
      var act = activeFor(tid);
      if (!act.length) { if (existing) existing.remove(); return; }
      var html = redStripHtml(tid);
      if (existing) { if (existing.innerHTML !== html) existing.innerHTML = html; }
      else {
        var div = document.createElement('div');
        div.className = 'mo-card-disc';
        div.setAttribute('data-no-i18n', '');
        div.innerHTML = html;
        card.appendChild(div);
      }
    });
  }

  // ---------- refresh loop / observers / keys ----------
  function refreshAll() {
    mergeFromMeta();
    pruneClosed();
    renderHomeStrip();
    refreshWorkModalChips();
    decorateCards();
  }
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && overlay) {
      closeSheet();
    }
  });
  var debounce = null;
  var observer = new MutationObserver(function () {
    clearTimeout(debounce);
    debounce = setTimeout(function () { ensureToolbar(); renderHomeStrip(); decorateCards(); refreshWorkModalChips(); }, 350);
  });
  function init() {
    applyModes();
    ensureToolbar();
    refreshAll();
    try { observer.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    setInterval(function () { ensureToolbar(); renderHomeStrip(); }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.MuseUpgrade = {
    version: 'v58',
    openSearch: openSearch,
    openDecision: openDecision,
    openDisconnected: openDisconnected,
    toggleDisconnected: toggleDisconnected,
    activeDisconnected: allActive,
    setFieldMode: function (on) { fieldMode = Boolean(on); lsSet(LS_FIELD, fieldMode); applyModes(); },
    setDarkMode: function (on) { darkMode = Boolean(on); lsSet(LS_DARK, darkMode); applyModes(); }
  };
})();
