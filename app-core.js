// MultiOrder App Core v1.0 (Neutral Multi-Tenant White-Label Edition)
const _MO_CFG = (window.TenantEngine && window.TenantEngine.getConfig()) || {};
const SUPABASE_URL = String(_MO_CFG.SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(_MO_CFG.SUPABASE_ANON_KEY || '').trim();
const sb = (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

function hasCloudBackend() {
  const org = window.TenantEngine && window.TenantEngine.getActiveOrg();
  if (!sb || !org || org.is_guest) return false;
  if (window.BillingEngine && window.BillingEngine.hasFeature && !window.BillingEngine.hasFeature('cloud_sync')) {
    return false;
  }
  return true;
}

function setIdleSyncState() {
  if (hasCloudBackend()) {
    setSyncState('online');
  } else {
    setSyncState('local');
  }
}

function getCurrentOrgId() {
  return (window.TenantEngine && window.TenantEngine.getOrgId()) || 'default';
}

function getBrandCompanyName() {
  return (window.TenantEngine && window.TenantEngine.getCompanyName()) || 'MultiOrder';
}

function getBrandLogoUrl() {
  return (window.TenantEngine && window.TenantEngine.getLogoUrl()) || './icon.svg';
}

function getBrandColorHex() {
  return (window.TenantEngine && window.TenantEngine.getBrandColor()) || '#0f766e';
}

function getActiveTemplateCategories() {
  return (window.TenantEngine && window.TenantEngine.getCategories()) || ['כללי'];
}

function moProfile() {
  return (window.TenantEngine && window.TenantEngine.getIndustryProfile)
    ? window.TenantEngine.getIndustryProfile()
    : {
        id: 'maintenance',
        name_he: 'תפעול ושטח',
        icon: '📋',
        labels: {
          site: 'אתר', sites: 'אתרים', siteShort: 'אתר', siteIcon: '📍',
          task: 'משימה', tasks: 'משימות', taskShort: 'משימה', taskNew: 'פתיחת משימה חדשה',
          worker: 'איש צוות', workers: 'אנשי צוות', requester: 'מזמין עבודה',
          manager: 'מנהל', managers: 'מנהלים', items: 'ציוד ופריטים',
          issueField: 'פירוט משימה', domainAction: 'תפעול', vehicle: 'רכב',
          routeTitle: 'המסלול של היום', routeShort: 'המסלול',
          shoppingTitle: 'רשימת ציוד והצטיידות', shoppingShort: 'הצטיידות',
          contactFileTitle: 'כרטיס אתר', regionDefault: 'אזור פעילות'
        },
        statuses: {
          'פתוחה': { label: 'פתוחה', icon: '⏳', doneBtn: '' },
          'בטיפול': { label: 'בטיפול', icon: '🔧', doneBtn: '' },
          'ממתין לחלק': { label: 'ממתין לחלק', icon: '📦', doneBtn: '' },
          'טופלה': { label: 'טופלה', icon: '✅', doneBtn: '✅ סמן כטופלה' }
        },
        photos: { before: 'לפני', after: 'אחרי', beforeShort: 'לפני', afterShort: 'אחרי ✓', beforeOnly: 'תיעוד לפני', afterOnly: 'תיעוד אחרי ✓' },
        presetMaterials: [],
        materialsDict: []
      };
}

function moLbl(key, fallback = '') {
  return (window.TenantEngine && window.TenantEngine.label)
    ? window.TenantEngine.label(key, fallback)
    : (fallback || key);
}

function moSiteIcon() {
  return moLbl('siteIcon', '📍');
}

function moItemsIcon() {
  return moLbl('itemsIcon', '📦');
}

function isEnUi() {
  return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
}

function moCatLbl(cat) {
  return (window.TenantEngine && window.TenantEngine.translateCategory)
    ? window.TenantEngine.translateCategory(cat)
    : (cat || (isEnUi() ? 'General' : 'כללי'));
}

function moPrioLbl(p) {
  return (window.I18n && window.I18n.priorityLabel)
    ? window.I18n.priorityLabel(p)
    : (p || 'רגילה');
}

function moCanonStatus(st) {
  return (window.TenantEngine && window.TenantEngine.normalizeCanonicalStatus)
    ? window.TenantEngine.normalizeCanonicalStatus(st)
    : (st || 'פתוחה');
}

function moStatusLbl(st) {
  return (window.TenantEngine && window.TenantEngine.statusLabel)
    ? window.TenantEngine.statusLabel(st)
    : (st || 'פתוחה');
}

function moStatusIcon(st) {
  return (window.TenantEngine && window.TenantEngine.statusIcon)
    ? window.TenantEngine.statusIcon(st)
    : '⏳';
}

function moPhotoLbl(key) {
  return (window.TenantEngine && window.TenantEngine.photoLabel)
    ? window.TenantEngine.photoLabel(key)
    : (key === 'after' ? 'אחרי' : 'לפני');
}

function getDefaultRegionName() {
  return moLbl('regionDefault', 'אזור פעילות');
}

function reloadTemplateDefaultsForActiveOrg(syncToCloud = false) {
  const tplId = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'maintenance';
  const freshDict = (window.TenantEngine && window.TenantEngine.getDefaultMaterialsDict)
    ? window.TenantEngine.getDefaultMaterialsDict()
    : [];
  materialsDictionary = freshDict.map(normalizeMaterialDictRule);
  try {
    orgStorageSet(STORAGE_KEY_MATERIALS_DICT, JSON.stringify(materialsDictionary));
    orgStorageSet('mo_materials_dict_tpl_v1', tplId);
  } catch (e) {}
  if (syncToCloud) {
    persistMaterialsDictionaryState();
  }
}

function orgStorageGet(key) {
  try {
    const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
    return localStorage.getItem(k);
  } catch (e) { return null; }
}

function orgStorageSet(key, val) {
  const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
  localStorage.setItem(k, val);
}

function orgStorageRemove(key) {
  try {
    const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
    localStorage.removeItem(k);
  } catch (e) {}
}

function orgSessionGet(key) {
  try {
    const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
    return sessionStorage.getItem(k);
  } catch (e) { return null; }
}

function orgSessionSet(key, val) {
  try {
    const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
    sessionStorage.setItem(k, val);
  } catch (e) {}
}

function orgSessionRemove(key) {
  try {
    const k = window.TenantEngine ? window.TenantEngine.scopedStorageKey(key) : key;
    sessionStorage.removeItem(k);
  } catch (e) {}
}

const STORAGE_KEY_TICKETS = 'mo_tickets_v1';
const STORAGE_KEY_STAFF = 'mo_staff_v1';
const STORAGE_KEY_GARDENS = 'mo_gardens_v1';
const STORAGE_KEY_REGIONS = 'mo_regions_v1';
const STORAGE_KEY_MANAGERS = 'mo_managers_v1';
const STORAGE_KEY_OUTBOX = 'mo_outbox_v1';
const STORAGE_KEY_TICKET_META = 'mo_ticket_meta_v1';
const STORAGE_KEY_HOME_REGION = 'mo_home_region_v1';
const STORAGE_KEY_MY_MANAGER_ID = 'mo_my_manager_id_v1';
const STORAGE_KEY_MY_INSTITUTIONS = 'mo_my_institutions_v1';
const STORAGE_KEY_DAILY_ROUTE = 'mo_daily_route_v1';
const STORAGE_KEY_MATERIALS_DICT = 'mo_materials_dict_v1';
const STORAGE_KEY_CUSTOM_MATERIALS = 'mo_custom_materials_v1';
const STORAGE_KEY_SHOPPING_ITEMS = 'mo_shopping_items_v1';
const STORAGE_KEY_GARDENS_HISTORY = 'mo_gardens_history_v1';
const STORAGE_KEY_DELETED_TICKETS_TRASH = 'mo_deleted_tickets_trash_v1';
const STORAGE_KEY_UPCOMING_SCHEDULE = 'mo_upcoming_schedule_v1';
const STORAGE_KEY_MY_TECH_NAME = 'mo_my_tech_name_v1';
const SESSION_SCHEDULE_EDIT_KEY = 'mo_schedule_edit_v1';
const STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK = 'mo_persistent_schedule_unlock_v1';

const STORAGE_KEY_MANAGER_PIN = 'mo_manager_pin_v1';
const STORAGE_KEY_TEACHER_PIN = 'mo_teacher_pin_v1';
const STORAGE_KEY_TECH_PIN = 'mo_tech_pin_v1';
const STORAGE_KEY_SCHEDULE_PIN = 'mo_schedule_pin_v1';
const SESSION_EDIT_MODE_KEY = 'mo_edit_mode_v1';
const SESSION_AUTH_KEY = 'mo_authenticated_v1';
const SESSION_MANUAL_LOCK_KEY = 'mo_manual_lock_v1';
const STORAGE_KEY_PERSISTENT_AUTH = 'mo_persistent_auth_v1';
const STORAGE_KEY_UNLOCKED_ROLES = 'mo_unlocked_roles_v1';
const SESSION_DAILY_ROUTE_OPEN_KEY = 'mo_daily_route_open_v1';
const SESSION_DAILY_ROUTE_TAB_KEY = 'mo_daily_route_tab_v1';

const DEFAULT_MANAGER_PIN = '1234';
const DEFAULT_TEACHER_PIN = '1234';
const DEFAULT_TECH_PIN = '1234';
const DEFAULT_SCHEDULE_PIN = '6626';

let currentManagerPin = DEFAULT_MANAGER_PIN;
let currentTeacherPin = DEFAULT_TEACHER_PIN;
let currentTechPin = DEFAULT_TECH_PIN;
let currentSchedulePin = DEFAULT_SCHEDULE_PIN;

function getActiveScheduleEditPin() { return currentSchedulePin || DEFAULT_SCHEDULE_PIN; }
let isAuthenticatedSession = false;
let selectedGateRole = 'tech';
// 'view' | 'teacher' | 'manager'
let editMode = 'view';
let selectedUnlockTarget = 'manager';
let unlockTargetLocked = false;
let pendingEditAction = null;
let changePinTarget = 'teacher';

const DEFAULT_REGIONS = ['אזור פעילות'];
const DEFAULT_MANAGERS = [
  { id: 'am-1', name: 'מנהל', region: 'אזור פעילות', phone: '', staff: [] }
];
const DEFAULT_STAFF = ['מנהל'];
const DEFAULT_GARDEN_STRINGS = [];
const SHOMRON_TOWNS = [];

let tickets = [];
let regionsList = [...DEFAULT_REGIONS];
let areaManagersList = [...DEFAULT_MANAGERS];
let staffList = [...DEFAULT_STAFF];
let gardensList = [];
let gardensHistory = [];
let deletedTicketsTrash = [];
let upcomingSchedule = [];
let scheduleEditUnlocked = false;
let scheduleBannerCollapsed = true;
let expandedScheduleItemIds = new Set();
let expandedScheduleSubGardenKeys = new Set();
let workMaterialsCatalogExpanded = false;
let customMaterialsList = [];
let editingScheduleItemId = null;
let pendingSchedulePinAction = null;
let usDraftTicketIds = new Set();
let usAutoTicketUserTouched = false;
let usAutoTicketCatTouched = false;
let usAutoTicketPrioTouched = false;
let pendingImportedBackup = null;
let offlineOutbox = [];
let ticketMetaMap = {};
let homeRegion = '';
let homeRegionOnly = true;
let myManagerId = '';
let myInstitutions = { gardenIds: [], onlyMine: true };
let dailyRoute = { date: '', gardenIds: [], checkedKeys: [], manualItems: [] };
let activeDailyRouteTab = 'route';
let shoppingItems = [];
let activeShoppingTab = 'list';
let activeShoppingAddMode = 'single';
let shoppingGroupMode = 'category'; // 'category' | 'institution'
let parsedBulkShoppingDrafts = [];
let activeRoutingShoppingItemId = null;
let selectedRouteShoppingGardenId = '';
let pendingNoTicketPromptState = null; // { mode: 'single'|'bulk'|'existing', item, bulkUnmatched, bulkLinked, existingItemId }
let activeLinkingShoppingItemId = null;
let selectedLinkTicketId = '';
let archiveLoaded = false;
let archiveLoading = false;
let archiveClosedCount = 0;

let selectedTechView = 'ALL';
let selectedManagerView = 'ALL';
let currentRole = 'tech';
let techFilter = 'active';
let teacherStatusFilter = 'all';
let showAllGardens = true;
let techViewMode = 'grouped';
let leadViewMode = 'grouped';
let techSortMode = 'priority_desc';
let leadSortMode = 'priority_desc';

let collapsedRegions = {};
let collapsedTowns = {};
let collapsedGardens = {};
let dirCollapsedRegions = {};
let dirCollapsedTowns = {};
let expandedClosedGardens = {};

// ==================== PERFORMANCE LOOKUP CACHES ====================
let _perfGardenCache = null;
let _perfGardenListRef = null;
let _perfGardenListLen = -1;
let _perfFindCache = new Map();
let _perfTicketCtxCache = new Map();
let _perfClosedIndex = null;
let _perfClosedTicketsRef = null;
let _perfClosedTicketsLen = -1;

function invalidatePerfCaches() {
  _perfGardenCache = null;
  _perfGardenListRef = null;
  _perfGardenListLen = -1;
  _perfFindCache.clear();
  _perfTicketCtxCache.clear();
  _perfClosedIndex = null;
  _perfClosedTicketsRef = null;
  _perfClosedTicketsLen = -1;
}

let activeWorkTicketId = null;
let workDraftStatus = 'בטיפול';
let workDraftPriority = 'רגילה';
let workDraftMaterials = [];
const MAX_PHOTOS_PER_SLOT = 3;
let workDraftBefore = [];
let workDraftAfter = [];
let newTicketPhotoBefore = [];

function parsePhotoList(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map(x => String(x || '').trim()).filter(Boolean).slice(0, MAX_PHOTOS_PER_SLOT);
  }
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) {
        return parsed.map(x => String(x || '').trim()).filter(Boolean).slice(0, MAX_PHOTOS_PER_SLOT);
      }
    } catch (e) {}
  }
  return [str];
}

function serializePhotoList(arr) {
  const list = parsePhotoList(arr);
  if (!list.length) return '';
  if (list.length === 1) return list[0];
  return JSON.stringify(list);
}

function stripInlinePhotosFromField(raw) {
  const list = parsePhotoList(raw).filter(p => !String(p).startsWith('data:image/'));
  return serializePhotoList(list);
}

function hasTicketAnyPhoto(t) {
  if (!t) return false;
  return parsePhotoList(t.photo_before).length > 0 || parsePhotoList(t.photo_after).length > 0;
}

let activeAddressGardenId = null;
let draftGardenLat = null;
let draftGardenLng = null;

let isSyncingNow = false;
let hasCompletedInitialCloudSync = false;
let pendingBackgroundSync = false;
let _lastConfigUpdatedAtMap = {};
let _activeRealtimeChannel = null;

const PRESET_MATERIALS = [
  'ברז ניל', 'סיפון', 'מנגנון הדחה', 'צילינדר', 'מפתח',
  'שקע', 'מפסק', 'גוף תאורה לד', 'פילטר מזגן', 'סיקה', 'סילר',
  'ציר לשער', 'בורג ג׳מבו', 'צינור שרשורי', 'ברז כדורי',
  'לוח גבס', 'פרופיל פלדה', 'אריח אקוסטי'
];


// ==================== 5-SECOND UNDO & DELAYED CLOUD SYNC ENGINE ====================
const STORAGE_KEY_LAST_BACKUP = 'mo_last_backup_v1';
let undoSnapshot = null;
let undoTimerInterval = null;
let undoCommitTimeout = null;
let undoDeadlineMs = 0;
const UNDO_WINDOW_MS = 5000;

function cloneStateSnapshot(label) {
  return {
    label: label || 'בוצע שינוי',
    timestamp: new Date().toISOString(),
    tickets: JSON.parse(JSON.stringify(tickets)),
    regionsList: JSON.parse(JSON.stringify(regionsList)),
    areaManagersList: JSON.parse(JSON.stringify(areaManagersList)),
    staffList: JSON.parse(JSON.stringify(staffList)),
    gardensList: JSON.parse(JSON.stringify(gardensList)),
    shoppingItems: JSON.parse(JSON.stringify(shoppingItems)),
    ticketMetaMap: JSON.parse(JSON.stringify(ticketMetaMap)),
    deletedTicketsTrash: JSON.parse(JSON.stringify(deletedTicketsTrash)),
    upcomingSchedule: JSON.parse(JSON.stringify(upcomingSchedule)),
    customMaterialsList: JSON.parse(JSON.stringify(customMaterialsList)),
    archiveClosedCount: Number(archiveClosedCount || 0),
    offlineOutbox: JSON.parse(JSON.stringify(offlineOutbox))
  };
}

function stripInlinePhotosForBackup(snapshot) {
  return {
    ...snapshot,
    tickets: (snapshot.tickets || []).map(t => ({
      ...t,
      photo_before: stripInlinePhotosFromField(t.photo_before),
      photo_after: stripInlinePhotosFromField(t.photo_after)
    })),
    offlineOutbox: []
  };
}

function savePersistentBackup(snapshot) {
  try {
    orgStorageSet(STORAGE_KEY_LAST_BACKUP, JSON.stringify(snapshot));
  } catch (e) {
    try {
      orgStorageSet(STORAGE_KEY_LAST_BACKUP, JSON.stringify(stripInlinePhotosForBackup(snapshot)));
    } catch (e2) {}
  }
  updateRestoreBackupButtonUi();
}

function updateRestoreBackupButtonUi() {
  const btn = document.getElementById('restoreLastBackupBtn');
  if (btn) {
    btn.classList.remove('hidden');
  }
  const menuBadge = document.getElementById('menuBackupHistoryBadge');
  if (menuBadge) {
    menuBadge.textContent = String(Array.isArray(gardensHistory) ? gardensHistory.length : 0);
  }
}

function clearUndoTimers() {
  if (undoTimerInterval) {
    clearInterval(undoTimerInterval);
    undoTimerInterval = null;
  }
  if (undoCommitTimeout) {
    clearTimeout(undoCommitTimeout);
    undoCommitTimeout = null;
  }
}

function hideUndoToast() {
  clearUndoTimers();
  const bar = document.getElementById('undoToastBar');
  if (bar) bar.classList.add('hidden');
}

// If a previous undo window was still ticking when a new action starts, flush the previous outbox first
async function flushPreviousUndoIfPending() {
  if (undoCommitTimeout) {
    clearUndoTimers();
    const bar = document.getElementById('undoToastBar');
    if (bar) bar.classList.add('hidden');
    undoSnapshot = null;
    await commitOutboxNow();
  }
}

async function commitOutboxNow() {
  if (!hasCloudBackend()) {
    offlineOutbox = [];
    updateOfflineQueueBanner();
    setSyncState('local');
    return;
  }
  if (!offlineOutbox.length) return;
  setSyncState('syncing');
  const ok = await flushOfflineOutbox();
  if (ok) {
    setIdleSyncState();
  } else {
    setSyncState('offline', 'שמור במכשיר — יסתנכרן כשתחזור הקליטה');
  }
}

function startUndoWindow(snapshot, actionLabel) {
  clearUndoTimers();
  undoSnapshot = snapshot;
  savePersistentBackup(snapshot);

  const bar = document.getElementById('undoToastBar');
  const lbl = document.getElementById('undoToastLabel');
  const numEl = document.getElementById('undoCountdownNum');
  const btnSecEl = document.getElementById('undoBtnSec');
  const progBar = document.getElementById('undoProgressBar');

  if (lbl) lbl.textContent = actionLabel || 'בוצע שינוי';
  if (numEl) numEl.textContent = '5';
  if (btnSecEl) btnSecEl.textContent = '5';
  if (progBar) progBar.style.width = '100%';
  if (bar) bar.classList.remove('hidden');

  const undoPrefixEl = document.getElementById('undoToastSubPrefix');
  if (undoPrefixEl) {
    undoPrefixEl.textContent = hasCloudBackend()
      ? (isEnUi() ? 'Cloud sync paused for ' : 'הסנכרון לענן מושהה ל-')
      : (isEnUi() ? 'Saved on device • Undo available for ' : 'נשמר במכשיר • ניתן לבטל תוך ');
  }
  // Show pending status in sync badge only when cloud sync is active
  if (hasCloudBackend()) {
    const dot = document.getElementById('syncDot');
    const txt = document.getElementById('syncText');
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-300 animate-pulse';
    if (txt) txt.textContent = isEnUi() ? 'Syncing in 5s...' : 'ממתין 5 שנ׳...';
  }

  undoDeadlineMs = Date.now() + UNDO_WINDOW_MS;

  undoTimerInterval = setInterval(() => {
    const remainingMs = Math.max(0, undoDeadlineMs - Date.now());
    const secLeft = Math.max(1, Math.ceil(remainingMs / 1000));
    const pct = (remainingMs / UNDO_WINDOW_MS) * 100;
    if (numEl) numEl.textContent = String(secLeft);
    if (btnSecEl) btnSecEl.textContent = String(secLeft);
    if (progBar) progBar.style.width = pct.toFixed(1) + '%';
    if (remainingMs <= 0) {
      clearInterval(undoTimerInterval);
      undoTimerInterval = null;
    }
  }, 100);

  undoCommitTimeout = setTimeout(async () => {
    clearUndoTimers();
    if (bar) bar.classList.add('hidden');
    undoSnapshot = null;
    await commitOutboxNow();
    flushPendingSyncIfIdle();
  }, UNDO_WINDOW_MS);
}

async function triggerUndoAction() {
  if (!undoSnapshot) return;
  const snap = undoSnapshot;
  undoSnapshot = null;
  hideUndoToast();

  tickets = snap.tickets;
  regionsList = snap.regionsList;
  areaManagersList = snap.areaManagersList;
  staffList = snap.staffList;
  gardensList = snap.gardensList;
  if (Array.isArray(snap.shoppingItems)) shoppingItems = snap.shoppingItems;
  if (snap.ticketMetaMap && typeof snap.ticketMetaMap === 'object') ticketMetaMap = snap.ticketMetaMap;
  if (Array.isArray(snap.deletedTicketsTrash)) deletedTicketsTrash = snap.deletedTicketsTrash;
  if (Array.isArray(snap.upcomingSchedule)) upcomingSchedule = snap.upcomingSchedule;
  if (Array.isArray(snap.customMaterialsList)) customMaterialsList = snap.customMaterialsList;
  if (typeof snap.archiveClosedCount === 'number') archiveClosedCount = snap.archiveClosedCount;
  offlineOutbox = snap.offlineOutbox;
  invalidatePerfCaches();

  saveLocalCache();
  updateOfflineQueueBanner();
  syncDirectoryControls();
  renderAll();

  const dirModal = document.getElementById('directoryModal');
  if (dirModal && !dirModal.classList.contains('hidden')) {
    renderDirectoryLists();
  }
  const shopModal = document.getElementById('shoppingModal');
  if (shopModal && !shopModal.classList.contains('hidden')) {
    renderShoppingList();
  }
  const brModal = document.getElementById('backupRestoreModal');
  if (brModal && !brModal.classList.contains('hidden')) {
    renderBackupRestoreModal();
  }
  const usModal = document.getElementById('upcomingScheduleModal');
  if (usModal && !usModal.classList.contains('hidden')) {
    renderUpcomingScheduleModalList();
  }

  if (hasCloudBackend() && offlineOutbox.length > 0) {
    await commitOutboxNow();
  } else {
    setIdleSyncState();
  }
}

function restoreLastSavedBackup() {
  openBackupRestoreModal();
}

// ==================== TIME MACHINE & INSTITUTIONS FILE VAULT (BACKUP / RESTORE) ====================
const MAX_GARDENS_HISTORY_ENTRIES = 20;

function getSeedInstitutionsFromFile() {
  const src = (Array.isArray(window.MO_SEED_SITES) && window.MO_SEED_SITES.length > 0)
    ? window.MO_SEED_SITES
    : ((Array.isArray(window.PERACH_SEED_INSTITUTIONS) && window.PERACH_SEED_INSTITUTIONS.length > 0) ? window.PERACH_SEED_INSTITUTIONS : []);
  return src.map((item, i) => normalizeGarden(item, i));
}

function getSeedRegionsFromFile() {
  const src = (Array.isArray(window.MO_SEED_REGIONS) && window.MO_SEED_REGIONS.length > 0)
    ? window.MO_SEED_REGIONS
    : ((Array.isArray(window.PERACH_SEED_REGIONS) && window.PERACH_SEED_REGIONS.length > 0) ? window.PERACH_SEED_REGIONS : []);
  return src.map(r => String(r || '').trim()).filter(Boolean);
}

function gardenIdentityKey(g) {
  const disp = normalizeHebrewFinals(normalizeSearchText(gardenDisplayTitle(g)));
  const town = normalizeHebrewFinals(normalizeSearchText(g.town || ''));
  const addr = normalizeAddressForCompare(g.address || '', g.town || '');
  return `${disp}::${town}::${addr}`;
}

function countMissingGardensFromSource(sourceGardens) {
  if (!Array.isArray(sourceGardens) || !sourceGardens.length) return 0;
  const existingIds = new Set(gardensList.map(g => g.id).filter(Boolean));
  const existingKeys = new Set(gardensList.map(gardenIdentityKey));
  let missing = 0;
  sourceGardens.forEach(item => {
    const norm = normalizeGarden(item);
    if ((norm.id && existingIds.has(norm.id)) || existingKeys.has(gardenIdentityKey(norm))) return;
    missing++;
  });
  return missing;
}

function computeGardensSignature(list) {
  if (!Array.isArray(list)) return '0#';
  return list.length + '#' + list
    .map(g => `${g.id || ''}|${g.name || ''}|${g.town || ''}|${g.region || ''}|${g.address || ''}|${g.lat ?? ''}|${g.lng ?? ''}`)
    .sort()
    .join('~');
}

function normalizeHistoryEntry(entry, idx = 0) {
  if (!entry || typeof entry !== 'object') return null;
  const gArr = Array.isArray(entry.gardens)
    ? entry.gardens.map((g, i) => normalizeGarden(g, i))
    : [];
  const rArr = Array.isArray(entry.regions) && entry.regions.length
    ? entry.regions.map(x => String(x || '').trim()).filter(Boolean)
    : [];
  const mArr = Array.isArray(entry.managers)
    ? entry.managers.map(normalizeManager)
    : [];
  const sArr = Array.isArray(entry.staff) && entry.staff.length
    ? entry.staff.map(x => String(x || '').trim()).filter(Boolean)
    : [];
  return {
    id: String(entry.id || ('hist-' + idx + '-' + Date.now())),
    timestamp: String(entry.timestamp || new Date().toISOString()),
    label: String(entry.label || 'נקודת שחזור אוטומטית'),
    pinned: Boolean(entry.pinned),
    count: gArr.length,
    sig: String(entry.sig || computeGardensSignature(gArr)),
    gardens: gArr,
    regions: rArr,
    managers: mArr,
    staff: sArr
  };
}

function pruneGardensHistory(entries) {
  const valid = (Array.isArray(entries) ? entries : [])
    .map((e, i) => normalizeHistoryEntry(e, i))
    .filter(e => e && e.gardens.length > 0);

  // Deduplicate by id
  const byId = new Map();
  valid.forEach(e => {
    if (!byId.has(e.id)) byId.set(e.id, e);
  });

  // Sort newest first
  const sorted = Array.from(byId.values()).sort((a, b) =>
    String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
  );

  // Always protect the Peak (highest institution count ever seen) so big drops can ALWAYS be rolled back!
  let peakEntry = null;
  sorted.forEach(e => {
    if (!peakEntry || e.count > peakEntry.count) {
      peakEntry = e;
    }
  });

  if (sorted.length <= MAX_GARDENS_HISTORY_ENTRIES) {
    return sorted;
  }

  const protectedIds = new Set();
  if (peakEntry) protectedIds.add(peakEntry.id);
  // Protect up to 8 pinned manual/emergency checkpoints
  let pinnedKept = 0;
  sorted.forEach(e => {
    if (e.pinned && pinnedKept < 8) {
      protectedIds.add(e.id);
      pinnedKept++;
    }
  });

  const kept = [];
  for (const e of sorted) {
    if (protectedIds.has(e.id)) {
      kept.push(e);
    }
  }
  for (const e of sorted) {
    if (kept.length >= MAX_GARDENS_HISTORY_ENTRIES) break;
    if (!protectedIds.has(e.id)) {
      kept.push(e);
      protectedIds.add(e.id);
    }
  }

  return kept.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
}

function recordGardensHistorySnapshot(label, options = {}) {
  const srcGardens = Array.isArray(options.gardens) ? options.gardens : gardensList;
  const srcRegions = Array.isArray(options.regions) ? options.regions : regionsList;
  const srcManagers = Array.isArray(options.managers) ? options.managers : areaManagersList;
  const srcStaff = Array.isArray(options.staff) ? options.staff : staffList;
  const pinned = Boolean(options.pinned);
  const force = Boolean(options.force);

  if (!srcGardens || srcGardens.length === 0) return false;

  const sig = computeGardensSignature(srcGardens);
  if (!force && gardensHistory.length > 0 && gardensHistory[0].sig === sig && !pinned) {
    return false;
  }

  const entry = normalizeHistoryEntry({
    id: makeId('snap'),
    timestamp: new Date().toISOString(),
    label: label || 'נקודת שחזור אוטומטית',
    pinned,
    sig,
    gardens: JSON.parse(JSON.stringify(srcGardens)),
    regions: JSON.parse(JSON.stringify(srcRegions)),
    managers: JSON.parse(JSON.stringify(srcManagers)),
    staff: JSON.parse(JSON.stringify(srcStaff))
  });

  gardensHistory = pruneGardensHistory([entry, ...gardensHistory]);
  saveGardensHistoryLocal();
  updateRestoreBackupButtonUi();
  return true;
}

function loadGardensHistoryLocal() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_GARDENS_HISTORY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        gardensHistory = pruneGardensHistory(parsed);
        return;
      }
    }
  } catch (e) {}
  gardensHistory = [];
}

function saveGardensHistoryLocal() {
  try {
    orgStorageSet(STORAGE_KEY_GARDENS_HISTORY, JSON.stringify(gardensHistory));
  } catch (e) {
    // Fallback: keep top 6 snapshots including peak if localStorage is tight
    try {
      const slim = pruneGardensHistory(gardensHistory).slice(0, 6);
      orgStorageSet(STORAGE_KEY_GARDENS_HISTORY, JSON.stringify(slim));
    } catch (e2) {}
  }
}

function mergeCloudGardensHistory(cloudEntries) {
  if (!Array.isArray(cloudEntries)) return;
  const combined = [...gardensHistory, ...cloudEntries];
  gardensHistory = pruneGardensHistory(combined);
  saveGardensHistoryLocal();
  updateRestoreBackupButtonUi();
}

function queueGardensHistoryCloudSync() {
  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'gardens_history',
    payload: [{ key: 'gardens_history', value: gardensHistory, updated_at: new Date().toISOString() }]
  });
}

async function loadHeavyBackupConfigFromCloud() {
  if (!hasCloudBackend() || !sb) return;
  try {
    const orgId = getCurrentOrgId();
    const { data, error } = await sb
      .from('app_config')
      .select('key, value, updated_at')
      .eq('organization_id', orgId)
      .in('key', ['gardens_history', 'deleted_tickets_trash']);
    if (error || !Array.isArray(data)) return;
    data.forEach(row => {
      if (row.updated_at) _lastConfigUpdatedAtMap[row.key] = String(row.updated_at);
      if (row.key === 'gardens_history' && Array.isArray(row.value)) {
        mergeCloudGardensHistory(row.value);
      } else if (row.key === 'deleted_tickets_trash' && Array.isArray(row.value)) {
        deletedTicketsTrash = pruneDeletedTicketsTrash(row.value);
        saveDeletedTicketsTrashLocal();
      }
    });
  } catch (e) {}
}

function openBackupRestoreModal() {
  if (!isManagerMode()) {
    openPinUnlockModal(() => openBackupRestoreModal(), 'manager', true);
    return;
  }
  pendingImportedBackup = null;
  const impPreview = document.getElementById('brImportPreviewBox');
  if (impPreview) impPreview.classList.add('hidden');
  const noteInp = document.getElementById('brManualCheckpointNote');
  if (noteInp) noteInp.value = '';
  renderBackupRestoreModal();
  document.getElementById('backupRestoreModal')?.classList.remove('hidden');
  loadHeavyBackupConfigFromCloud().then(() => {
    const m = document.getElementById('backupRestoreModal');
    if (m && !m.classList.contains('hidden')) renderBackupRestoreModal();
  });
}

function closeBackupRestoreModal() {
  document.getElementById('backupRestoreModal')?.classList.add('hidden');
  pendingImportedBackup = null;
  flushPendingSyncIfIdle();
}

async function createManualBackupCheckpoint() {
  if (!isManagerMode()) return;
  if (!gardensList.length) {
    alert(`אין כרגע ${moLbl('sites', 'אתרים')} לשמור בנקודת שחזור.`);
    return;
  }
  const noteInp = document.getElementById('brManualCheckpointNote');
  const customNote = (noteInp ? noteInp.value : '').trim();
  const label = customNote ? `📌 גיבוי ידני: ${customNote}` : '📌 גיבוי ידני (נקודת שחזור נעוצה)';

  recordGardensHistorySnapshot(label, { pinned: true, force: true });
  queueGardensHistoryCloudSync();
  if (noteInp) noteInp.value = '';
  renderBackupRestoreModal();
  await commitOutboxNow();
}

async function deleteHistorySnapshot(snapId) {
  if (!isManagerMode()) return;
  const target = gardensHistory.find(h => h.id === snapId);
  if (!target) return;
  if (!confirm(`למחוק את נקודת השחזור "${target.label}" (${target.count} ${moLbl('sites', 'אתרים')})?`)) return;
  gardensHistory = gardensHistory.filter(h => h.id !== snapId);
  saveGardensHistoryLocal();
  updateRestoreBackupButtonUi();
  queueGardensHistoryCloudSync();
  renderBackupRestoreModal();
  await commitOutboxNow();
}

async function applyInstitutionsRestore(sourceGardens, sourceRegions, sourceManagers, sourceStaff, mode, sourceLabel) {
  if (!isManagerMode()) return;
  const normalizedSource = (Array.isArray(sourceGardens) ? sourceGardens : []).map((g, i) => normalizeGarden(g, i));
  if (!normalizedSource.length) {
    alert(`לא נמצאו ${moLbl('sites', 'אתרים')} לשחזור במקור שנבחר.`);
    return;
  }

  if (mode === 'missing') {
    const existingIds = new Set(gardensList.map(g => g.id).filter(Boolean));
    const existingKeys = new Set(gardensList.map(gardenIdentityKey));
    const toAdd = [];
    normalizedSource.forEach(g => {
      if ((g.id && existingIds.has(g.id)) || existingKeys.has(gardenIdentityKey(g))) return;
      toAdd.push(g);
      if (g.id) existingIds.add(g.id);
      existingKeys.add(gardenIdentityKey(g));
    });

    if (!toAdd.length) {
      alert(`כל ה${moLbl('sites', 'אתרים')} מהגיבוי הזה כבר קיימים במערכת — אין חסרים להשלים.`);
      return;
    }

    if (!confirm(`להשלים ${toAdd.length} מוסדות חסרים מתוך "${sourceLabel}"?
המוסדות הקיימים שלך (${gardensList.length}) לא יימחקו.`)) {
      return;
    }

    await flushPreviousUndoIfPending();
    const undoSnap = cloneStateSnapshot(`הושלמו ${toAdd.length} מוסדות חסרים`);
    recordGardensHistorySnapshot(`לפני השלמת ${toAdd.length} חסרים מ-${sourceLabel}`, { force: true });

    gardensList = [...toAdd, ...gardensList];
    const regSet = new Set(regionsList);
    toAdd.forEach(g => { if (g.region) regSet.add(g.region); });
    if (Array.isArray(sourceRegions)) sourceRegions.forEach(r => { if (r) regSet.add(r); });
    regionsList = Array.from(regSet);

    await persistDirectoryState(undoSnap, `✅ הושלמו ${toAdd.length} מוסדות חסרים (סה״כ ${gardensList.length})`);
    renderBackupRestoreModal();
    const dirModal = document.getElementById('directoryModal');
    if (dirModal && !dirModal.classList.contains('hidden')) renderDirectoryLists();
    return;
  }

  // Full Rollback mode
  if (!confirm(`⚠️ שחזור מלא מ-"${sourceLabel}"?

הרשימה תחזור מ-${gardensList.length} מוסדות אל ${normalizedSource.length} מוסדות.
(המצב הנוכחי יישמר אוטומטית כנקודת שחזור לפני הפעולה, ויש גם 5 שניות לביטול)`)) {
    return;
  }

  await flushPreviousUndoIfPending();
  const undoSnap = cloneStateSnapshot(`שחזור מלא (${normalizedSource.length} מוסדות)`);
  recordGardensHistorySnapshot(`לפני שחזור מלא ל-${normalizedSource.length} מוסדות`, { pinned: true, force: true });

  gardensList = normalizedSource;
  if (Array.isArray(sourceRegions) && sourceRegions.length) {
    regionsList = [...sourceRegions];
  } else {
    const regSet = new Set(regionsList);
    gardensList.forEach(g => { if (g.region) regSet.add(g.region); });
    regionsList = Array.from(regSet);
  }
  if (Array.isArray(sourceManagers) && sourceManagers.length) {
    areaManagersList = sourceManagers.map(normalizeManager);
  }
  if (Array.isArray(sourceStaff) && sourceStaff.length) {
    staffList = [...sourceStaff];
  }

  await persistDirectoryState(undoSnap, `⏪ שוחזרו ${gardensList.length} מוסדות מ-${sourceLabel}`);
  renderBackupRestoreModal();
  const dirModal = document.getElementById('directoryModal');
  if (dirModal && !dirModal.classList.contains('hidden')) renderDirectoryLists();
}

async function restoreFromHistorySnapshot(snapId, mode = 'missing') {
  const entry = gardensHistory.find(h => h.id === snapId);
  if (!entry) return;
  const label = `${entry.label} (${formatDateTimeShortHe(entry.timestamp)})`;
  await applyInstitutionsRestore(entry.gardens, entry.regions, entry.managers, entry.staff, mode, label);
}

async function restoreFromSeedFile(mode = 'missing') {
  const seedGardens = getSeedInstitutionsFromFile();
  const seedRegions = getSeedRegionsFromFile();
  const seedManagers = Array.isArray(window.PERACH_SEED_MANAGERS) ? window.PERACH_SEED_MANAGERS : [];
  const seedStaff = Array.isArray(window.PERACH_SEED_STAFF) ? window.PERACH_SEED_STAFF : [];
  await applyInstitutionsRestore(seedGardens, seedRegions, seedManagers, seedStaff, mode, 'קובץ הגיבוי המקומי');
}

function triggerFileDownload(filename, contentStr, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([contentStr], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadInstitutionsDataJsFile() {
  if (!isManagerMode()) return;
  const nowIso = new Date().toISOString();
  const cleanGardens = gardensList.map(g => ({
    id: g.id,
    name: g.name,
    town: g.town,
    region: g.region,
    address: g.address || '',
    lat: typeof g.lat === 'number' ? g.lat : null,
    lng: typeof g.lng === 'number' ? g.lng : null,
    contact_name: g.contact_name || '',
    contact_phone: g.contact_phone || '',
    gate_code: g.gate_code || '',
    building_notes: g.building_notes || ''
  }));

  const fileContent = [
    '// MultiOrder Organization Sites Backup File',
    `// יוצא מהאפליקציה בתאריך: ${formatDateTimeShortHe(nowIso)} (${cleanGardens.length} מוסדות, ${regionsList.length} אזורים)`,
    '// קובץ גיבוי מקומי לשחזור רשימת האתרים והאזורים באפליקציית MultiOrder',
    '',
    'window.PERACH_SEED_META = ' + JSON.stringify({
      exported_at: nowIso,
      institutions_count: cleanGardens.length,
      regions_count: regionsList.length,
      source: 'multiorder_export'
    }, null, 2) + ';',
    '',
    'window.PERACH_SEED_REGIONS = ' + JSON.stringify(regionsList, null, 2) + ';',
    '',
    'window.PERACH_SEED_MANAGERS = ' + JSON.stringify(areaManagersList, null, 2) + ';',
    '',
    'window.PERACH_SEED_STAFF = ' + JSON.stringify(staffList, null, 2) + ';',
    '',
    'window.PERACH_SEED_INSTITUTIONS = ' + JSON.stringify(cleanGardens, null, 2) + ';',
    ''
  ].join('\n');

  triggerFileDownload(`${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-sites-data.js`, fileContent, 'application/javascript;charset=utf-8');
}

// ==================== DELETED TICKETS TRASH (סל מחזור לקריאות שנמחקו) ====================
const MAX_DELETED_TICKETS_TRASH = 50;

function sanitizePhotoForTrash(photoVal) {
  const list = parsePhotoList(photoVal).filter(s => s.startsWith('http://') || s.startsWith('https://'));
  return serializePhotoList(list);
}

function normalizeTicketForBackup(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id || '').trim() || generateUniqueTicketId();
  const kindergarten = String(raw.kindergarten || '').trim();
  const title = String(raw.title || '').trim();
  if (!title && !kindergarten) return null;
  const createdAt = raw.created_at && !isNaN(new Date(raw.created_at).getTime())
    ? String(raw.created_at)
    : new Date().toISOString();
  return {
    id,
    town: String(raw.town || extractTownFromGarden(kindergarten) || 'כללי').trim(),
    kindergarten: kindergarten || 'כללי',
    category: String(raw.category || 'כללי').trim(),
    title: title || moLbl('task', 'משימה'),
    description: String(raw.description || '').trim(),
    priority: String(raw.priority || 'רגילה').trim(),
    status: moCanonStatus(raw.status || 'פתוחה'),
    assigned_to: String(raw.assigned_to || 'לא משויך').trim(),
    materials: Array.isArray(raw.materials) ? raw.materials.map(m => String(m || '').trim()).filter(Boolean) : [],
    photo_before: String(raw.photo_before || ''),
    photo_after: String(raw.photo_after || ''),
    notes: String(raw.notes || ''),
    created_at: createdAt
  };
}

function ticketToDbPayload(t) {
  const payload = {
    id: t.id,
    town: t.town || extractTownFromGarden(t.kindergarten),
    kindergarten: t.kindergarten,
    category: t.category || 'כללי',
    title: t.title,
    description: t.description || '',
    priority: t.priority || 'רגילה',
    status: t.status || 'פתוחה',
    assigned_to: t.assigned_to || 'לא משויך',
    materials: Array.isArray(t.materials) ? t.materials : [],
    photo_before: t.photo_before || '',
    photo_after: t.photo_after || '',
    notes: t.notes || ''
  };
  if (t.created_at && !isNaN(new Date(t.created_at).getTime())) {
    payload.created_at = t.created_at;
  }
  return payload;
}

function normalizeDeletedTicketEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const rawTk = entry.ticket && typeof entry.ticket === 'object' ? entry.ticket : entry;
  const tk = normalizeTicketForBackup(rawTk);
  if (!tk) return null;
  return {
    id: tk.id,
    deleted_at: String(entry.deleted_at || new Date().toISOString()),
    deleted_by: String(entry.deleted_by || 'מנהל אזור').trim(),
    meta: (entry.meta && typeof entry.meta === 'object') ? entry.meta : null,
    ticket: {
      ...tk,
      photo_before: sanitizePhotoForTrash(tk.photo_before),
      photo_after: sanitizePhotoForTrash(tk.photo_after)
    }
  };
}

function pruneDeletedTicketsTrash(list) {
  const byId = new Map();
  (Array.isArray(list) ? list : []).forEach(item => {
    const norm = normalizeDeletedTicketEntry(item);
    if (!norm) return;
    const prev = byId.get(norm.id);
    if (!prev || String(norm.deleted_at).localeCompare(String(prev.deleted_at)) > 0) {
      byId.set(norm.id, norm);
    }
  });
  return Array.from(byId.values())
    .sort((a, b) => String(b.deleted_at || '').localeCompare(String(a.deleted_at || '')))
    .slice(0, MAX_DELETED_TICKETS_TRASH);
}

function loadDeletedTicketsTrashLocal() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_DELETED_TICKETS_TRASH);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        deletedTicketsTrash = pruneDeletedTicketsTrash(parsed);
        return;
      }
    }
  } catch (e) {}
  deletedTicketsTrash = [];
}

function saveDeletedTicketsTrashLocal() {
  try {
    orgStorageSet(STORAGE_KEY_DELETED_TICKETS_TRASH, JSON.stringify(deletedTicketsTrash));
  } catch (e) {
    try {
      const slim = deletedTicketsTrash.slice(0, 20).map(item => ({
        ...item,
        ticket: { ...item.ticket, photo_before: '', photo_after: '' }
      }));
      orgStorageSet(STORAGE_KEY_DELETED_TICKETS_TRASH, JSON.stringify(slim));
    } catch (e2) {}
  }
}

function queueDeletedTicketsTrashCloudSync() {
  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'deleted_tickets_trash',
    payload: [{ key: 'deleted_tickets_trash', value: deletedTicketsTrash, updated_at: new Date().toISOString() }]
  });
}

function recordDeletedTicketInTrash(ticketObj, deletedByName = '') {
  const norm = normalizeTicketForBackup(ticketObj);
  if (!norm) return false;
  const metaCopy = ticketMetaMap[norm.id] ? JSON.parse(JSON.stringify(ticketMetaMap[norm.id])) : null;
  const entry = normalizeDeletedTicketEntry({
    id: norm.id,
    deleted_at: new Date().toISOString(),
    deleted_by: (deletedByName || '').trim() || getCurrentActorLabel(norm),
    meta: metaCopy,
    ticket: norm
  });
  if (!entry) return false;
  deletedTicketsTrash = pruneDeletedTicketsTrash([entry, ...deletedTicketsTrash]);
  saveDeletedTicketsTrashLocal();
  queueDeletedTicketsTrashCloudSync();
  return true;
}

async function restoreDeletedTicketFromTrash(ticketId) {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const entry = deletedTicketsTrash.find(x => String(x.id) === String(ticketId));
  if (!entry || !entry.ticket) return;

  await flushPreviousUndoIfPending();
  const tk = normalizeTicketForBackup(entry.ticket);
  if (!tk) return;
  const label = `שוחזרה קריאה מסל המחזור: ${tk.title}`;
  const snap = cloneStateSnapshot(label);

  const existingIdx = tickets.findIndex(x => String(x.id) === String(tk.id));
  if (existingIdx >= 0) {
    tickets[existingIdx] = tk;
  } else {
    tickets.unshift(tk);
    if (tk.status === 'טופלה') archiveClosedCount++;
  }
  tickets.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

  if (entry.meta && typeof entry.meta === 'object') {
    ticketMetaMap[tk.id] = JSON.parse(JSON.stringify(entry.meta));
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'ticket_meta',
      payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
    });
  }

  deletedTicketsTrash = deletedTicketsTrash.filter(x => String(x.id) !== String(tk.id));
  saveDeletedTicketsTrashLocal();
  queueDeletedTicketsTrashCloudSync();
  enqueueOfflineOp({ type: 'upsert_ticket', key: tk.id, payload: ticketToDbPayload(tk) });

  invalidatePerfCaches();
  saveLocalCache();
  syncDirectoryControls();
  renderAll();
  renderBackupRestoreModal();
  startUndoWindow(snap, `♻️ ${label}`);
}

async function restoreAllDeletedTicketsFromTrash() {
  if (!isManagerMode() || !deletedTicketsTrash.length) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const count = deletedTicketsTrash.length;
  if (!confirm(`לשחזר את כל ${count} הקריאות שנמצאות בסל המחזור חזרה לאפליקציה ולענן?`)) return;

  await flushPreviousUndoIfPending();
  const label = `שוחזרו ${count} קריאות מסל המחזור`;
  const snap = cloneStateSnapshot(label);

  const toUpsertPayloads = [];
  let metaTouched = false;

  deletedTicketsTrash.forEach(entry => {
    const tk = normalizeTicketForBackup(entry.ticket);
    if (!tk) return;
    const idx = tickets.findIndex(x => String(x.id) === String(tk.id));
    if (idx >= 0) {
      tickets[idx] = tk;
    } else {
      tickets.unshift(tk);
      if (tk.status === 'טופלה') archiveClosedCount++;
    }
    toUpsertPayloads.push(ticketToDbPayload(tk));
    if (entry.meta && typeof entry.meta === 'object') {
      ticketMetaMap[tk.id] = JSON.parse(JSON.stringify(entry.meta));
      metaTouched = true;
    }
  });

  tickets.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  deletedTicketsTrash = [];
  saveDeletedTicketsTrashLocal();
  queueDeletedTicketsTrashCloudSync();

  if (toUpsertPayloads.length) {
    enqueueOfflineOp({
      type: 'upsert_tickets_batch',
      key: 'restore_trash_' + Date.now(),
      payload: toUpsertPayloads
    });
  }
  if (metaTouched) {
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'ticket_meta',
      payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
    });
  }

  invalidatePerfCaches();
  saveLocalCache();
  syncDirectoryControls();
  renderAll();
  renderBackupRestoreModal();
  startUndoWindow(snap, `♻️ ${label}`);
}

async function permanentlyDeleteTicketFromTrash(ticketId) {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const entry = deletedTicketsTrash.find(x => String(x.id) === String(ticketId));
  if (!entry) return;
  if (!confirm(`למחוק לצמיתות את הקריאה "${entry.ticket.title}" מסל המחזור?
לאחר מחיקה זו לא ניתן יהיה לשחזר אותה מהסל.`)) return;

  deletedTicketsTrash = deletedTicketsTrash.filter(x => String(x.id) !== String(ticketId));
  saveDeletedTicketsTrashLocal();
  queueDeletedTicketsTrashCloudSync();
  renderBackupRestoreModal();
  await commitOutboxNow();
}

function countMissingTicketsFromSource(sourceTickets) {
  if (!Array.isArray(sourceTickets) || !sourceTickets.length) return 0;
  const existingIds = new Set(tickets.map(t => String(t.id || '').trim()).filter(Boolean));
  let missing = 0;
  sourceTickets.forEach(item => {
    const norm = normalizeTicketForBackup(item);
    if (!norm) return;
    if (!existingIds.has(norm.id)) {
      missing++;
      existingIds.add(norm.id);
    }
  });
  return missing;
}

async function downloadFullJsonBackup() {
  if (!isManagerMode()) return;
  if (!archiveLoaded) {
    await ensureArchiveLoaded(true);
  }
  const nowIso = new Date().toISOString();
  const datePart = nowIso.slice(0, 10);
  const backupObj = {
    app: 'multiorder-global',
    schemaVersion: 2,
    organization: window.TenantEngine ? window.TenantEngine.getActiveOrg() : null,
    version: 45,
    exported_at: nowIso,
    regions: regionsList,
    managers: areaManagersList,
    staff: staffList,
    gardens: gardensList,
    tickets: tickets,
    shoppingItems: shoppingItems,
    materialsDictionary: materialsDictionary,
    customMaterialsList: customMaterialsList,
    ticketMetaMap: ticketMetaMap,
    deletedTicketsTrash: deletedTicketsTrash,
    upcomingSchedule: upcomingSchedule
  };
  triggerFileDownload(
    `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-backup-${datePart}-${gardensList.length}-sites-${tickets.length}-tasks.json`,
    JSON.stringify(backupObj, null, 2),
    'application/json;charset=utf-8'
  );
}

function parseImportedBackupText(rawText, fileName = '') {
  const txt = String(rawText || '').trim();
  if (!txt) return null;

  // 1. Try standard JSON backup first (supports both old Perach & MultiOrder full JSON exports)
  try {
    const parsed = JSON.parse(txt);
    if (Array.isArray(parsed)) {
      return {
        label: fileName || 'קובץ JSON',
        gardens: parsed.map((g, i) => normalizeGarden(g, i)),
        regions: [],
        managers: [],
        staff: [],
        tickets: [],
        shoppingItems: [],
        ticketMetaMap: {},
        deletedTicketsTrash: [],
        upcomingSchedule: [],
        materialsDictionary: [],
        customMaterialsList: [],
        organization: null
      };
    }
    if (parsed && typeof parsed === 'object') {
      const gArr = Array.isArray(parsed.gardens)
        ? parsed.gardens
        : (Array.isArray(parsed.gardensList) ? parsed.gardensList : []);
      const tArr = Array.isArray(parsed.tickets)
        ? parsed.tickets.map((t, i) => normalizeTicketForBackup(t, i)).filter(Boolean)
        : [];
      const rArr = Array.isArray(parsed.regions)
        ? parsed.regions
        : (Array.isArray(parsed.regionsList) ? parsed.regionsList : []);
      const mArr = Array.isArray(parsed.managers)
        ? parsed.managers
        : (Array.isArray(parsed.areaManagersList) ? parsed.areaManagersList : (Array.isArray(parsed.area_managers) ? parsed.area_managers : []));
      const sArr = Array.isArray(parsed.staff)
        ? parsed.staff
        : (Array.isArray(parsed.staffList) ? parsed.staffList : []);
      const shRaw = Array.isArray(parsed.shoppingItems)
        ? parsed.shoppingItems
        : (Array.isArray(parsed.shopping_items) ? parsed.shopping_items : []);
      const tmRaw = (parsed.ticketMetaMap && typeof parsed.ticketMetaMap === 'object')
        ? parsed.ticketMetaMap
        : ((parsed.ticket_meta && typeof parsed.ticket_meta === 'object') ? parsed.ticket_meta : {});
      const trRaw = Array.isArray(parsed.deletedTicketsTrash)
        ? parsed.deletedTicketsTrash
        : (Array.isArray(parsed.deleted_tickets_trash) ? parsed.deleted_tickets_trash : []);
      const usRaw = Array.isArray(parsed.upcomingSchedule)
        ? parsed.upcomingSchedule
        : (Array.isArray(parsed.upcoming_schedule) ? parsed.upcoming_schedule : []);
      const mdRaw = Array.isArray(parsed.materialsDictionary)
        ? parsed.materialsDictionary
        : (Array.isArray(parsed.materials_dictionary) ? parsed.materials_dictionary : []);
      const cmRaw = Array.isArray(parsed.customMaterialsList)
        ? parsed.customMaterialsList
        : (Array.isArray(parsed.custom_materials) ? parsed.custom_materials : []);

      if (gArr.length > 0 || tArr.length > 0 || rArr.length > 0 || usRaw.length > 0 || shRaw.length > 0) {
        return {
          label: fileName || 'גיבוי JSON',
          exported_at: parsed.exported_at || parsed.timestamp || '',
          organization: (parsed.organization && typeof parsed.organization === 'object') ? parsed.organization : null,
          gardens: gArr.map((g, i) => normalizeGarden(g, i)),
          regions: rArr,
          managers: mArr,
          staff: sArr,
          tickets: tArr,
          shoppingItems: shRaw.map(normalizeShoppingItem).filter(x => x.name),
          ticketMetaMap: tmRaw,
          deletedTicketsTrash: pruneDeletedTicketsTrash(trRaw),
          upcomingSchedule: usRaw.map((u, i) => normalizeUpcomingScheduleItem(u, i)).filter(Boolean),
          materialsDictionary: mdRaw.map((r, i) => normalizeMaterialDictRule(r, i)),
          customMaterialsList: splitMaterialsArray(cmRaw)
        };
      }
    }
  } catch (e) {}

  // 2. Try parsing an exported JS sites backup file (e.g. institutions-data.js)
  const extractJsJsonArray = (varName) => {
    const rx = new RegExp(`window\\.${varName}\\s*=\\s*(\\[[\\s\\S]*?\\]);`);
    const m = txt.match(rx);
    if (!m || !m[1]) return [];
    try {
      return JSON.parse(m[1]);
    } catch (err) {
      return [];
    }
  };

  const jsGardens = extractJsJsonArray('PERACH_SEED_INSTITUTIONS');
  if (jsGardens.length > 0) {
    return {
      label: fileName || `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-sites-data.js`,
      organization: null,
      gardens: jsGardens.map((g, i) => normalizeGarden(g, i)),
      regions: extractJsJsonArray('PERACH_SEED_REGIONS'),
      managers: extractJsJsonArray('PERACH_SEED_MANAGERS'),
      staff: extractJsJsonArray('PERACH_SEED_STAFF'),
      tickets: [],
      shoppingItems: [],
      ticketMetaMap: {},
      deletedTicketsTrash: [],
      upcomingSchedule: [],
      materialsDictionary: [],
      customMaterialsList: []
    };
  }

  return null;
}

function handleBackupFileImport(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  event.target.value = '';

  const reader = new FileReader();
  reader.onload = async function(e) {
    const parsed = parseImportedBackupText(e.target.result, file.name);
    if (!parsed || (
      !(parsed.gardens && parsed.gardens.length) &&
      !(parsed.tickets && parsed.tickets.length) &&
      !(parsed.regions && parsed.regions.length) &&
      !(parsed.upcomingSchedule && parsed.upcomingSchedule.length) &&
      !(parsed.shoppingItems && parsed.shoppingItems.length)
    )) {
      alert(`לא זוהתה רשימת ${moLbl('sites', 'אתרים')} או ${moLbl('tasks', 'משימות')} תקינה בקובץ שנבחר. נא לבחור קובץ JSON או JS שיוצא מהאפליקציה.`);
      return;
    }

    if (parsed.tickets && parsed.tickets.length > 0 && !archiveLoaded) {
      await ensureArchiveLoaded(true);
    }

    pendingImportedBackup = parsed;
    const missingGardens = countMissingGardensFromSource(parsed.gardens || []);
    const missingTickets = countMissingTicketsFromSource(parsed.tickets || []);
    const totalMissing = missingGardens + missingTickets;

    const box = document.getElementById('brImportPreviewBox');
    const txtEl = document.getElementById('brImportPreviewText');
    const missBtn = document.getElementById('brImportMissingBtn');

    const summaryParts = [];
    if (parsed.regions && parsed.regions.length > 0) {
      summaryParts.push(`<b>${parsed.regions.length} אזורים</b>`);
    }
    if (parsed.gardens && parsed.gardens.length > 0) {
      summaryParts.push(
        `<b>${parsed.gardens.length} ${escapeHtml(moLbl('sites', 'אתרים'))}</b>` +
        (missingGardens > 0 ? ` (<b class="text-emerald-700">${missingGardens} חסרים</b>)` : ' (כולם קיימים)')
      );
    }
    if (parsed.tickets && parsed.tickets.length > 0) {
      summaryParts.push(
        `<b>${parsed.tickets.length} ${escapeHtml(moLbl('tasks', 'משימות'))}</b>` +
        (missingTickets > 0 ? ` (<b class="text-emerald-700">${missingTickets} חסרות</b>)` : ' (כולן קיימות)')
      );
    }
    if (parsed.staff && parsed.staff.length > 0) {
      summaryParts.push(`<b>${parsed.staff.length} צוות</b>`);
    }
    if (parsed.upcomingSchedule && parsed.upcomingSchedule.length > 0) {
      summaryParts.push(`<b>${parsed.upcomingSchedule.length} בלו״ז</b>`);
    }
    if (parsed.shoppingItems && parsed.shoppingItems.length > 0) {
      summaryParts.push(`<b>${parsed.shoppingItems.length} בקניות</b>`);
    }

    if (txtEl) {
      txtEl.innerHTML = `בקובץ <b>${escapeHtml(file.name)}</b> נמצאו: ${summaryParts.join(' • ')}`;
    }
    if (missBtn) {
      if (totalMissing > 0) {
        const partsLbl = [];
        if (missingGardens > 0) partsLbl.push(`${missingGardens} ${moLbl('sites', 'אתרים')}`);
        if (missingTickets > 0) partsLbl.push(`${missingTickets} ${moLbl('tasks', 'משימות')}`);
        missBtn.textContent = `➕ השלם חסרים (${partsLbl.join(' + ')})`;
      } else {
        missBtn.textContent = '➕ השלם חסרים (0)';
      }
    }
    if (box) box.classList.remove('hidden');
  };
  reader.readAsText(file, 'utf-8');
}

async function applyFullBackupRestore(data, mode = 'missing') {
  if (!isManagerMode() || !data) return;

  const srcGardens = (Array.isArray(data.gardens) ? data.gardens : []).map((g, i) => normalizeGarden(g, i));
  const srcTickets = (Array.isArray(data.tickets) ? data.tickets : []).map((t, i) => normalizeTicketForBackup(t, i)).filter(Boolean);
  const srcRegions = Array.isArray(data.regions) ? data.regions.map(r => String(r || '').trim()).filter(Boolean) : [];
  const srcManagers = Array.isArray(data.managers) ? data.managers.map(normalizeManager) : [];
  const srcStaff = Array.isArray(data.staff) ? data.staff.map(s => String(s || '').trim()).filter(Boolean) : [];
  const srcShopping = Array.isArray(data.shoppingItems) ? data.shoppingItems.map(normalizeShoppingItem).filter(x => x.name) : [];
  const srcMeta = (data.ticketMetaMap && typeof data.ticketMetaMap === 'object') ? data.ticketMetaMap : {};
  const srcTrash = Array.isArray(data.deletedTicketsTrash) ? pruneDeletedTicketsTrash(data.deletedTicketsTrash) : [];
  const srcSchedule = Array.isArray(data.upcomingSchedule) ? data.upcomingSchedule.map((u, i) => normalizeUpcomingScheduleItem(u, i)).filter(Boolean) : [];
  const srcMatDict = Array.isArray(data.materialsDictionary) ? data.materialsDictionary.map((r, i) => normalizeMaterialDictRule(r, i)) : [];
  const srcCustomMats = Array.isArray(data.customMaterialsList) ? splitMaterialsArray(data.customMaterialsList) : [];
  const sourceLabel = `הקובץ ${data.label}`;

  if (srcTickets.length > 0 && !archiveLoaded) {
    await ensureArchiveLoaded(true);
  }

  if (mode === 'missing') {
    const existingGardenIds = new Set(gardensList.map(g => g.id).filter(Boolean));
    const existingGardenKeys = new Set(gardensList.map(gardenIdentityKey));
    const gardensToAdd = [];
    srcGardens.forEach(g => {
      if ((g.id && existingGardenIds.has(g.id)) || existingGardenKeys.has(gardenIdentityKey(g))) return;
      gardensToAdd.push(g);
      if (g.id) existingGardenIds.add(g.id);
      existingGardenKeys.add(gardenIdentityKey(g));
    });

    const existingTicketIds = new Set(tickets.map(t => String(t.id || '').trim()).filter(Boolean));
    const ticketsToAdd = [];
    srcTickets.forEach(t => {
      if (existingTicketIds.has(t.id)) return;
      ticketsToAdd.push(t);
      existingTicketIds.add(t.id);
    });

    const existingShopIds = new Set(shoppingItems.map(s => s.id).filter(Boolean));
    const shopToAdd = srcShopping.filter(s => !existingShopIds.has(s.id));

    const existingSchedIds = new Set(upcomingSchedule.map(u => u.id).filter(Boolean));
    const schedToAdd = srcSchedule.filter(u => !existingSchedIds.has(u.id));

    const existingStaffSet = new Set(staffList);
    const staffToAdd = srcStaff.filter(s => !existingStaffSet.has(s));

    const existingMgrNames = new Set(areaManagersList.map(m => m.name));
    const mgrsToAdd = srcManagers.filter(m => m.name && !existingMgrNames.has(m.name));

    const existingRegSet = new Set(regionsList);
    const regsToAdd = srcRegions.filter(r => !existingRegSet.has(r));

    const existingCustomSet = new Set(customMaterialsList.map(normalizeMaterialKey));
    const customMatsToAdd = srcCustomMats.filter(m => !existingCustomSet.has(normalizeMaterialKey(m)));

    if (!gardensToAdd.length && !ticketsToAdd.length && !shopToAdd.length && !schedToAdd.length && !staffToAdd.length && !mgrsToAdd.length && !regsToAdd.length && !customMatsToAdd.length) {
      alert('כל הנתונים מהקובץ כבר קיימים במערכת — אין חסרים להשלים.');
      return;
    }

    const confirmParts = [];
    if (regsToAdd.length) confirmParts.push(`${regsToAdd.length} אזורים`);
    if (gardensToAdd.length) confirmParts.push(`${gardensToAdd.length} ${moLbl('sites', 'אתרים')}`);
    if (ticketsToAdd.length) confirmParts.push(`${ticketsToAdd.length} ${moLbl('tasks', 'משימות')}`);
    if (schedToAdd.length) confirmParts.push(`${schedToAdd.length} בלו״ז`);
    if (shopToAdd.length) confirmParts.push(`${shopToAdd.length} פריטי קנייה`);
    if (staffToAdd.length || mgrsToAdd.length) confirmParts.push('צוות ומנהלים');

    if (!confirm(`להשלים ${confirmParts.join(', ')} מתוך "${sourceLabel}"?
הנתונים הקיימים שלך לא יימחקו.`)) {
      return;
    }

    await flushPreviousUndoIfPending();
    const actionLabel = `הושלמו ${confirmParts.join(' + ')}`;
    const undoSnap = cloneStateSnapshot(actionLabel);
    const nowIso = new Date().toISOString();

    if (gardensToAdd.length) {
      recordGardensHistorySnapshot(`לפני השלמת ${gardensToAdd.length} ${moLbl('sites', 'אתרים')} מ-${sourceLabel}`, { force: true });
      gardensList = [...gardensToAdd, ...gardensList];
    }

    if (gardensToAdd.length || regsToAdd.length) {
      const regSet = new Set(regionsList);
      gardensToAdd.forEach(g => { if (g.region) regSet.add(g.region); });
      regsToAdd.forEach(r => { if (r) regSet.add(r); });
      regionsList = Array.from(regSet);
    }

    if (mgrsToAdd.length) areaManagersList = [...areaManagersList, ...mgrsToAdd];
    if (staffToAdd.length) staffList = [...staffList, ...staffToAdd];

    if (ticketsToAdd.length) {
      tickets = [...ticketsToAdd, ...tickets].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      archiveClosedCount = Math.max(archiveClosedCount, tickets.filter(t => t.status === 'טופלה').length);
      enqueueOfflineOp({
        type: 'upsert_tickets_batch',
        key: 'backup_import_missing_' + Date.now(),
        payload: ticketsToAdd.map(ticketToDbPayload)
      });
    }

    let metaUpdated = false;
    Object.keys(srcMeta).forEach(tId => {
      if (!ticketMetaMap[tId] && srcMeta[tId]) {
        ticketMetaMap[tId] = srcMeta[tId];
        metaUpdated = true;
      }
    });
    if (metaUpdated) {
      enqueueOfflineOp({
        type: 'upsert_directory',
        key: 'ticket_meta',
        payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: nowIso }]
      });
    }

    if (shopToAdd.length) {
      shoppingItems = [...shopToAdd, ...shoppingItems];
      enqueueOfflineOp({
        type: 'upsert_directory',
        key: 'shopping_items',
        payload: [{ key: 'shopping_items', value: shoppingItems, updated_at: nowIso }]
      });
    }

    if (schedToAdd.length) {
      upcomingSchedule = [...schedToAdd, ...upcomingSchedule];
      saveUpcomingScheduleLocal();
      enqueueOfflineOp({
        type: 'upsert_directory',
        key: 'upcoming_schedule',
        payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso }]
      });
    }

    if (customMatsToAdd.length) {
      customMaterialsList = splitMaterialsArray([...customMaterialsList, ...customMatsToAdd]);
      saveCustomMaterialsLocal();
      enqueueOfflineOp({
        type: 'upsert_directory',
        key: 'custom_materials',
        payload: [{ key: 'custom_materials', value: customMaterialsList, updated_at: nowIso }]
      });
    }

    if (srcTrash.length) {
      deletedTicketsTrash = pruneDeletedTicketsTrash([...deletedTicketsTrash, ...srcTrash]);
      saveDeletedTicketsTrashLocal();
      queueDeletedTicketsTrashCloudSync();
    }

    if (gardensToAdd.length || regsToAdd.length || mgrsToAdd.length || staffToAdd.length) {
      await persistDirectoryState(undoSnap, `✅ ${actionLabel}`);
    } else {
      invalidatePerfCaches();
      saveLocalCache();
      syncDirectoryControls();
      renderAll();
      startUndoWindow(undoSnap, `✅ ${actionLabel}`);
    }

    renderBackupRestoreModal();
    const dirModal = document.getElementById('directoryModal');
    if (dirModal && !dirModal.classList.contains('hidden')) renderDirectoryLists();
    return;
  }

  // FULL RESTORE MODE (Regions + Sites + Managers + Staff + ALL Tickets + Schedule + Shopping + Materials + Trash)
  const fullSummaryParts = [];
  if (srcRegions.length) fullSummaryParts.push(`${srcRegions.length} אזורים`);
  if (srcGardens.length) fullSummaryParts.push(`${srcGardens.length} ${moLbl('sites', 'אתרים')}`);
  if (srcTickets.length) fullSummaryParts.push(`${srcTickets.length} ${moLbl('tasks', 'משימות')}`);
  if (srcManagers.length || srcStaff.length) fullSummaryParts.push(`${srcManagers.length} מנהלים / ${srcStaff.length} צוות`);
  if (srcSchedule.length) fullSummaryParts.push(`${srcSchedule.length} בלו״ז`);
  if (srcShopping.length) fullSummaryParts.push(`${srcShopping.length} בקניות`);

  if (!confirm(`⚠️ שחזור מלא מתוך "${sourceLabel}"?

הפעולה תעביר ותסנכרן לענן: ${fullSummaryParts.join(' • ')}.
(המצב הנוכחי יישמר אוטומטית כנקודת שחזור לפני הפעולה, ויש גם 5 שניות לביטול)`)) {
    return;
  }

  await flushPreviousUndoIfPending();
  const actionLabel = `שחזור מלא מ-${sourceLabel}`;
  const undoSnap = cloneStateSnapshot(actionLabel);
  const nowIso = new Date().toISOString();

  if (srcGardens.length) {
    recordGardensHistorySnapshot(`לפני שחזור מלא מ-${sourceLabel}`, { pinned: true, force: true });
    gardensList = srcGardens;
  }
  if (srcRegions.length) {
    regionsList = [...srcRegions];
  } else if (srcGardens.length) {
    const regSet = new Set();
    gardensList.forEach(g => { if (g.region) regSet.add(g.region); });
    if (regSet.size) regionsList = Array.from(regSet);
  }
  if (srcManagers.length) areaManagersList = srcManagers;
  if (srcStaff.length) staffList = srcStaff;

  if (srcTickets.length) {
    const byId = new Map();
    tickets.forEach(t => byId.set(String(t.id), t));
    srcTickets.forEach(t => byId.set(String(t.id), t));
    tickets = Array.from(byId.values()).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    archiveClosedCount = Math.max(archiveClosedCount, tickets.filter(t => t.status === 'טופלה').length);
    archiveLoaded = true;
    enqueueOfflineOp({
      type: 'upsert_tickets_batch',
      key: 'backup_import_full_' + Date.now(),
      payload: srcTickets.map(ticketToDbPayload)
    });
  }

  if (Object.keys(srcMeta).length) {
    ticketMetaMap = { ...ticketMetaMap, ...srcMeta };
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'ticket_meta',
      payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: nowIso }]
    });
  }

  if (srcShopping.length) {
    const shopById = new Map();
    shoppingItems.forEach(s => shopById.set(s.id, s));
    srcShopping.forEach(s => shopById.set(s.id, s));
    shoppingItems = Array.from(shopById.values());
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'shopping_items',
      payload: [{ key: 'shopping_items', value: shoppingItems, updated_at: nowIso }]
    });
  }

  if (srcSchedule.length) {
    const schedById = new Map();
    upcomingSchedule.forEach(u => schedById.set(u.id, u));
    srcSchedule.forEach(u => schedById.set(u.id, u));
    upcomingSchedule = Array.from(schedById.values());
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'upcoming_schedule',
      payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso }]
    });
  }

  if (srcMatDict.length) {
    materialsDictionary = srcMatDict;
    try { orgStorageSet(STORAGE_KEY_MATERIALS_DICT, JSON.stringify(materialsDictionary)); } catch (e) {}
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'materials_dictionary',
      payload: [{ key: 'materials_dictionary', value: materialsDictionary, updated_at: nowIso }]
    });
  }

  if (srcCustomMats.length) {
    customMaterialsList = splitMaterialsArray([...customMaterialsList, ...srcCustomMats]);
    saveCustomMaterialsLocal();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'custom_materials',
      payload: [{ key: 'custom_materials', value: customMaterialsList, updated_at: nowIso }]
    });
  }

  if (srcTrash.length) {
    deletedTicketsTrash = pruneDeletedTicketsTrash([...deletedTicketsTrash, ...srcTrash]);
    saveDeletedTicketsTrashLocal();
    queueDeletedTicketsTrashCloudSync();
  }

  const doneMsg = `⏪ הועברו ${srcGardens.length ? srcGardens.length + ' ' + moLbl('sites', 'אתרים') : ''}${srcGardens.length && srcTickets.length ? ' + ' : ''}${srcTickets.length ? srcTickets.length + ' ' + moLbl('tasks', 'משימות') : ''}`;
  if (srcGardens.length || srcRegions.length || srcManagers.length || srcStaff.length) {
    await persistDirectoryState(undoSnap, doneMsg);
  } else {
    invalidatePerfCaches();
    saveLocalCache();
    syncDirectoryControls();
    renderAll();
    startUndoWindow(undoSnap, doneMsg);
  }

  renderBackupRestoreModal();
  const dirModal = document.getElementById('directoryModal');
  if (dirModal && !dirModal.classList.contains('hidden')) renderDirectoryLists();
}

async function applyPendingImportedBackup(mode = 'missing') {
  if (!pendingImportedBackup) return;
  const data = pendingImportedBackup;
  const hasRichData = Boolean(
    (data.tickets && data.tickets.length > 0) ||
    (data.shoppingItems && data.shoppingItems.length > 0) ||
    (data.upcomingSchedule && data.upcomingSchedule.length > 0) ||
    (data.materialsDictionary && data.materialsDictionary.length > 0) ||
    (data.customMaterialsList && data.customMaterialsList.length > 0) ||
    (data.deletedTicketsTrash && data.deletedTicketsTrash.length > 0) ||
    (data.ticketMetaMap && Object.keys(data.ticketMetaMap).length > 0)
  );
  if (hasRichData) {
    await applyFullBackupRestore(data, mode);
  } else {
    await applyInstitutionsRestore(data.gardens, data.regions, data.managers, data.staff, mode, `הקובץ ${data.label}`);
  }
  pendingImportedBackup = null;
  document.getElementById('brImportPreviewBox')?.classList.add('hidden');
}

function renderDeletedTicketsTrashList() {
  const trashListEl = document.getElementById('brDeletedTicketsTrashList');
  const trashBadge = document.getElementById('brTrashCountBadge');
  const restoreAllBtn = document.getElementById('brRestoreAllTrashBtn');

  const count = Array.isArray(deletedTicketsTrash) ? deletedTicketsTrash.length : 0;
  if (trashBadge) {
    trashBadge.textContent = count > 0 ? `${count} בסל` : 'ריק';
    trashBadge.className = count > 0
      ? 'text-[10px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded-full'
      : 'text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full';
  }
  if (restoreAllBtn) {
    restoreAllBtn.classList.toggle('hidden', count < 2);
  }
  if (!trashListEl) return;

  if (!count) {
    trashListEl.innerHTML = `
      <div class="bg-white/85 border border-rose-200/80 rounded-xl p-3 text-center text-[11px] font-bold text-slate-500">
        סל המחזור ריק — כל פריט שיימחק בעתיד יישמר כאן אוטומטית לשחזור.
      </div>
    `;
    return;
  }

  trashListEl.innerHTML = deletedTicketsTrash.map(entry => {
    const tk = entry.ticket || {};
    const ctx = resolveTicketContext(tk);
    const instLabel = gardenNameWithAddressText(ctx.garden, tk.kindergarten, ctx.town);
    return `
      <div class="bg-white rounded-xl p-2.5 border border-rose-200 shadow-2xs space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">${escapeHtml(tk.id)}</span>
              <span class="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">${escapeHtml(moStatusLbl(tk.status || 'פתוחה'))}</span>
              <span class="text-[10px] font-bold text-slate-500">🗑️ ${escapeHtml(formatDateTimeShortHe(entry.deleted_at))}${entry.deleted_by ? ' • ע״י ' + escapeHtml(entry.deleted_by) : ''}</span>
            </div>
            <div class="text-xs font-extrabold text-slate-900 mt-1">${escapeHtml(tk.title || 'קריאה')}</div>
            <div class="text-[11px] font-semibold text-slate-600 truncate">${moSiteIcon()} ${escapeHtml(instLabel)}</div>
          </div>
          <button type="button" onclick="permanentlyDeleteTicketFromTrash('${escapeAttr(tk.id)}')" title="מחק לצמיתות מהסל" class="shrink-0 text-slate-400 hover:text-rose-600 text-xs font-extrabold px-1.5 py-1 rounded-lg">✕</button>
        </div>
        <div class="flex items-center gap-2 pt-1 border-t border-slate-100">
          <button type="button" onclick="restoreDeletedTicketFromTrash('${escapeAttr(tk.id)}')" class="flex-1 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-[11px] font-extrabold py-1.5 px-2.5 rounded-lg shadow-2xs transition">
            ♻️ שחזר קריאה זו
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderBackupRestoreModal() {
  const curCountEl = document.getElementById('brCurrentCount');
  const seedInfoEl = document.getElementById('brSeedFileInfo');
  const seedMissingBtn = document.getElementById('brSeedRestoreMissingBtn');
  const listEl = document.getElementById('brHistoryTimelineList');

  if (curCountEl) {
    const activeCnt = tickets.filter(t => t.status !== 'טופלה').length;
    const totalTicketsDisplay = archiveLoaded ? tickets.length : (activeCnt + archiveClosedCount);
    curCountEl.textContent = `${gardensList.length} ${moLbl('sites', 'אתרים')} • ${totalTicketsDisplay} ${moLbl('tasks', 'משימות')}`;
  }

  renderDeletedTicketsTrashList();

  const seedGardens = getSeedInstitutionsFromFile();
  const seedMissing = countMissingGardensFromSource(seedGardens);
  const seedMeta = window.PERACH_SEED_META || {};
  const seedDateStr = seedMeta.exported_at ? formatDateTimeShortHe(seedMeta.exported_at) : '';
  const hasSeedData = seedGardens.length > 0;
  const seedFullBtn = document.getElementById('brSeedRestoreFullBtn');

  if (seedInfoEl) {
    seedInfoEl.innerHTML = hasSeedData
      ? `שמורים בקובץ <b>${seedGardens.length} ${escapeHtml(moLbl('sites', 'אתרים'))}</b>${seedDateStr ? ` (עודכן: ${escapeHtml(seedDateStr)})` : ''}${seedMissing > 0 ? ` • <b class="text-amber-800">${seedMissing} חסרים כרגע בענן!</b>` : ' • <span class="text-emerald-700 font-bold">תואם למצב הקיים</span>'}`
      : `אין קובץ גיבוי מוטמע. לחץ <b>📦 הורד גיבוי מלא (JSON)</b> כדי לשמור עותק מלא של כל <b>${gardensList.length} ה${escapeHtml(moLbl('sites', 'אתרים'))}</b> והנתונים שלך במכשיר.`;
  }
  if (seedMissingBtn) {
    seedMissingBtn.disabled = !hasSeedData;
    seedMissingBtn.classList.toggle('opacity-50', !hasSeedData);
    seedMissingBtn.classList.toggle('cursor-not-allowed', !hasSeedData);
    seedMissingBtn.textContent = hasSeedData
      ? (seedMissing > 0 ? `➕ השלם ${seedMissing} חסרים מהקובץ` : '➕ השלם חסרים (0)')
      : '➕ השלם מהקובץ (ריק)';
  }
  if (seedFullBtn) {
    seedFullBtn.disabled = !hasSeedData;
    seedFullBtn.classList.toggle('opacity-50', !hasSeedData);
    seedFullBtn.classList.toggle('cursor-not-allowed', !hasSeedData);
  }

  if (!listEl) return;

  if (!gardensHistory.length) {
    listEl.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-1.5">
        <div class="text-2xl">⏳</div>
        <div class="text-xs font-extrabold text-slate-700">עדיין לא נשמרו נקודות שחזור בציר הזמן</div>
        <p class="text-[11px] text-slate-500">לחץ למעלה על <b>📌 נעל גיבוי</b> כדי לנעול את המצב הקיים, ומעכשיו כל שינוי ברשימת ה${escapeHtml(moLbl('sites', 'אתרים'))} יישמר כאן אוטומטית.</p>
      </div>
    `;
    return;
  }

  let peakCount = 0;
  gardensHistory.forEach(h => { if (h.count > peakCount) peakCount = h.count; });

  listEl.innerHTML = gardensHistory.map(h => {
    const missingFromSnap = countMissingGardensFromSource(h.gardens);
    const diff = h.count - gardensList.length;
    const isPeak = h.count === peakCount && peakCount > 0;
    const diffBadge = diff > 0
      ? `<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full">+${diff} מוסדות מהיום</span>`
      : (diff < 0 ? `<span class="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">${diff}</span>` : `<span class="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">אותו מספר</span>`);

    return `
      <div class="bg-white rounded-2xl p-3 border-2 ${isPeak ? 'border-amber-400 shadow-xs' : (h.pinned ? 'border-teal-300' : 'border-slate-200')} space-y-2">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${isPeak ? '<span class="text-[10px] font-extrabold bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full">🏆 שיא מוגן</span>' : ''}
              ${h.pinned ? '<span class="text-[10px] font-extrabold bg-teal-100 text-teal-900 px-2 py-0.5 rounded-full">📌 נעוץ</span>' : ''}
              <span class="text-xs font-extrabold text-slate-900">${escapeHtml(h.label)}</span>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap mt-1 text-[11px] font-bold text-slate-600">
              <span>🕒 ${escapeHtml(formatDateTimeShortHe(h.timestamp))}</span>
              <span>•</span>
              <span class="text-teal-900 font-extrabold">${moSiteIcon()} ${h.count} ${escapeHtml(moLbl('sites', 'אתרים'))}</span>
              ${diffBadge}
            </div>
          </div>
          <button type="button" onclick="deleteHistorySnapshot('${escapeAttr(h.id)}')" title="מחק נקודת שחזור" class="text-slate-400 hover:text-rose-600 text-xs font-extrabold px-1.5 py-1 rounded-lg">✕</button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100">
          <button type="button" onclick="restoreFromHistorySnapshot('${escapeAttr(h.id)}', 'missing')" class="flex-1 ${missingFromSnap > 0 ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-slate-100 text-slate-500'} text-[11px] font-extrabold py-2 px-2.5 rounded-xl transition">
            ${missingFromSnap > 0 ? `➕ השלם ${missingFromSnap} חסרים` : `✓ כל ה${escapeHtml(moLbl('sites', 'אתרים'))} קיימים`}
          </button>
          <button type="button" onclick="restoreFromHistorySnapshot('${escapeAttr(h.id)}', 'full')" class="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[11px] font-extrabold py-2 px-3 rounded-xl transition">
            ⏪ שחזור מלא
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// ==================== 3-ROLE AUTH GATE & PIN SECURITY ====================
function isManagerMode() {
  return isAuthenticatedSession && editMode === 'manager';
}

function canOpenTickets() {
  return isAuthenticatedSession && (editMode === 'manager' || editMode === 'teacher');
}

function applyGateVisibility() {
  const hasAccount = Boolean(window.BillingEngine && window.BillingEngine.getCurrentAuthUser && window.BillingEngine.getCurrentAuthUser());
  const isGuest = Boolean(window.TenantEngine && window.TenantEngine.isGuestMode && window.TenantEngine.isGuestMode());
  const isTeamInvite = Boolean(window.TenantEngine && window.TenantEngine.isTeamInviteMode && window.TenantEngine.isTeamInviteMode());
  if (!hasAccount && !isGuest && !isTeamInvite) {
    if (window.BillingEngine && window.BillingEngine.showAccountAuthGate) {
      window.BillingEngine.showAccountAuthGate('welcome');
    }
    return;
  }
  const gateEl = document.getElementById('loginGateScreen');
  const shellEl = document.getElementById('lockedAppShell');
  const bottomBar = document.getElementById('bottomQuickBar');
  const menuBtn = document.getElementById('headerMenuBtn');
  const refBtn = document.getElementById('headerRefreshBtn');
  const syncBtn = document.getElementById('syncBadge');
  if (gateEl) gateEl.classList.toggle('hidden', isAuthenticatedSession);
  if (shellEl) shellEl.classList.toggle('hidden', !isAuthenticatedSession);
  if (bottomBar) bottomBar.classList.toggle('hidden', !isAuthenticatedSession);
  if (menuBtn) menuBtn.classList.toggle('hidden', !isAuthenticatedSession);
  if (refBtn) refBtn.classList.toggle('hidden', !isAuthenticatedSession);
  if (syncBtn && !isAuthenticatedSession) syncBtn.classList.add('hidden');
  if (window.BillingEngine && window.BillingEngine.refreshUi) {
    window.BillingEngine.refreshUi();
  }
}

function selectGateRole(role) {
  selectedGateRole = role;
  const roles = ['tech', 'building', 'manager'];
  const activeClasses = {
    tech: 'py-2 px-1.5 rounded-xl transition flex flex-col items-center justify-center gap-0.5 bg-teal-700 text-white shadow-sm',
    building: 'py-2 px-1.5 rounded-xl transition flex flex-col items-center justify-center gap-0.5 bg-sky-700 text-white shadow-sm',
    manager: 'py-2 px-1.5 rounded-xl transition flex flex-col items-center justify-center gap-0.5 bg-amber-500 text-slate-950 shadow-sm'
  };
  const inactiveClass = 'py-2 px-1.5 rounded-xl transition flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:bg-white/70';

  roles.forEach(r => {
    const btn = document.getElementById('gateRole-' + r);
    if (btn) btn.className = (r === role) ? activeClasses[r] : inactiveClass;
  });

  const hint = document.getElementById('gateRoleHint');
  if (hint) {
    if (isEnUi()) {
      if (role === 'manager') {
        hint.textContent = `${moLbl('manager', 'Manager')}: Full access to regions, ${moLbl('sites', 'sites')}, crew, reports & PINs`;
      } else if (role === 'building') {
        hint.textContent = `${moLbl('requester', 'Requester')}: Submit new ${moLbl('tasks', 'jobs')} and track real-time progress`;
      } else {
        hint.textContent = `${moLbl('worker', 'Crew')}: View active ${moLbl('tasks', 'jobs')}, update status & mark ${moStatusLbl('טופלה')}`;
      }
    } else if (role === 'manager') {
      hint.textContent = `${moLbl('manager', 'מנהל')}: גישה מלאה לניהול אזורים, ${moLbl('sites', 'אתרים')}, צוות, דוחות ושינוי קודים`;
    } else if (role === 'building') {
      hint.textContent = `${moLbl('requester', 'מזמין עבודה')}: פתיחת ${moLbl('tasks', 'משימות')} חדשות ומעקב בזמן אמת אחר כל הסטטוסים`;
    } else {
      hint.textContent = `${moLbl('worker', 'איש צוות')}: צפייה ב${moLbl('tasks', 'משימות')}, עדכון סטטוס וסימון ${moStatusLbl('טופלה')}`;
    }
  }

  const err = document.getElementById('gatePinError');
  if (err) err.classList.add('hidden');
  const inp = document.getElementById('gatePinInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
}

function getExpectedPinForGateRole(role = 'tech') {
  if (role === 'manager') return currentManagerPin;
  if (role === 'building') return currentTeacherPin;
  return currentTechPin;
}

function evaluateRolePin(entered, preferredRole = 'tech') {
  if (!entered) return null;

  if (preferredRole === 'manager') {
    return entered === currentManagerPin
      ? { ok: true, mode: 'manager', role: 'manager' }
      : null;
  }
  if (preferredRole === 'building') {
    return entered === currentTeacherPin
      ? { ok: true, mode: 'teacher', role: 'building' }
      : null;
  }
  return entered === currentTechPin
    ? { ok: true, mode: 'view', role: 'tech' }
    : null;
}

function onGatePinTyping() {
  const inp = document.getElementById('gatePinInput');
  const err = document.getElementById('gatePinError');
  if (err) err.classList.add('hidden');
  if (!inp) return;
  const entered = inp.value.trim();
  const res = evaluateRolePin(entered, selectedGateRole);
  if (res && res.ok) {
    if (window.BillingEngine && window.BillingEngine.canRoleLogin) {
      const roleCheck = window.BillingEngine.canRoleLogin(res.mode);
      if (!roleCheck.ok) {
        if (err) {
          err.textContent = '🔒 ' + roleCheck.message;
          err.classList.remove('hidden');
        }
        return;
      }
    }
    completeGateLogin(res.mode, entered);
    return;
  }
  const expectedPin = getExpectedPinForGateRole(selectedGateRole);
  if (expectedPin && entered.length >= expectedPin.length) {
    if (err) {
      err.textContent = '❌ קוד שגוי לתפקיד שנבחר, נא לנסות שוב';
      err.classList.remove('hidden');
    }
  }
}

function submitGateLogin(e) {
  e.preventDefault();
  const inp = document.getElementById('gatePinInput');
  const err = document.getElementById('gatePinError');
  const entered = (inp ? inp.value : '').trim();
  const res = evaluateRolePin(entered, selectedGateRole);
  if (res && res.ok) {
    if (window.BillingEngine && window.BillingEngine.canRoleLogin) {
      const roleCheck = window.BillingEngine.canRoleLogin(res.mode);
      if (!roleCheck.ok) {
        if (err) {
          err.textContent = '🔒 ' + roleCheck.message;
          err.classList.remove('hidden');
        }
        return;
      }
    }
    completeGateLogin(res.mode, entered);
  } else {
    if (err) {
      err.textContent = '❌ קוד שגוי לתפקיד שנבחר, נא לנסות שוב';
      err.classList.remove('hidden');
    }
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }
}

function getExpectedPinForEditMode(mode) {
  if (mode === 'manager') return currentManagerPin;
  if (mode === 'teacher') return currentTeacherPin;
  return currentTechPin;
}

function unlockTargetToEditMode(target) {
  if (target === 'manager') return 'manager';
  if (target === 'teacher') return 'teacher';
  return 'view';
}

function editModeToUnlockTarget(mode) {
  if (mode === 'manager') return 'manager';
  if (mode === 'teacher') return 'teacher';
  return 'tech';
}

function readUnlockedRolesMap() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_UNLOCKED_ROLES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch (e) {}
  return {};
}

function writeUnlockedRolesMap(map) {
  try {
    orgStorageSet(STORAGE_KEY_UNLOCKED_ROLES, JSON.stringify(map || {}));
  } catch (e) {}
}

function rememberUnlockedRole(mode, enteredPin = '') {
  if (mode !== 'manager' && mode !== 'teacher' && mode !== 'view') return;
  const pinToSave = String(enteredPin || getExpectedPinForEditMode(mode) || '').trim();
  if (pinToSave.length < 4) return;
  const map = readUnlockedRolesMap();
  map[mode] = pinToSave;
  writeUnlockedRolesMap(map);
}

function clearUnlockedRoles() {
  try {
    orgStorageRemove(STORAGE_KEY_UNLOCKED_ROLES);
  } catch (e) {}
}

function isRoleDirectlyRemembered(mode) {
  if (mode !== 'manager' && mode !== 'teacher' && mode !== 'view') return false;
  const map = readUnlockedRolesMap();
  const savedPin = map[mode];
  const expectedPin = getExpectedPinForEditMode(mode);
  return Boolean(savedPin && expectedPin && String(savedPin).trim() === String(expectedPin).trim());
}

function isRoleRememberedUnlocked(mode) {
  if (isRoleDirectlyRemembered(mode)) return true;
  // Verified Area Manager on this device can freely switch to any role & back without re-entering codes
  if (isRoleDirectlyRemembered('manager')) return true;
  return false;
}

function getRememberedPinForMode(mode) {
  const map = readUnlockedRolesMap();
  if (isRoleDirectlyRemembered(mode)) return String(map[mode]).trim();
  if (isRoleDirectlyRemembered('manager')) return String(getExpectedPinForEditMode(mode) || '').trim();
  return '';
}

function pruneInvalidUnlockedRoles() {
  const map = readUnlockedRolesMap();
  let changed = false;
  ['manager', 'teacher', 'view'].forEach(m => {
    if (map[m] !== undefined) {
      const expected = getExpectedPinForEditMode(m);
      if (!expected || String(map[m]).trim() !== String(expected).trim()) {
        delete map[m];
        changed = true;
      }
    }
  });
  if (changed) writeUnlockedRolesMap(map);
}

function savePersistentAuth(mode, enteredPin = '') {
  try {
    const pinToSave = String(enteredPin || getExpectedPinForEditMode(mode) || '').trim();
    if (!mode || pinToSave.length < 4) return;
    orgStorageSet(STORAGE_KEY_PERSISTENT_AUTH, JSON.stringify({
      mode,
      pin: pinToSave,
      savedAt: new Date().toISOString()
    }));
  } catch (e) {}
}

function clearPersistentAuth() {
  try {
    orgStorageRemove(STORAGE_KEY_PERSISTENT_AUTH);
  } catch (e) {}
}

function readPersistentAuth() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_PERSISTENT_AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' &&
        (parsed.mode === 'manager' || parsed.mode === 'teacher' || parsed.mode === 'view') &&
        typeof parsed.pin === 'string' && parsed.pin.trim().length >= 4) {
      return { mode: parsed.mode, pin: parsed.pin.trim() };
    }
  } catch (e) {}
  return null;
}

function validatePersistentAuthAgainstActivePins() {
  pruneInvalidUnlockedRoles();
  if (!isAuthenticatedSession) return;
  const savedSched = orgStorageGet(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK) || orgSessionGet(SESSION_SCHEDULE_EDIT_KEY);
  if (savedSched && savedSched !== '1' && String(savedSched).trim() !== String(getActiveScheduleEditPin()).trim()) {
    try {
      orgStorageRemove(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK);
      orgSessionRemove(SESSION_SCHEDULE_EDIT_KEY);
    } catch (e) {}
    if (!isManagerMode() && scheduleEditUnlocked) {
      lockScheduleEditMode(true);
    }
  }
  const saved = readPersistentAuth();
  if (!saved || saved.mode !== editMode) return;
  const expectedPin = getExpectedPinForEditMode(editMode);
  if (expectedPin && saved.pin !== expectedPin) {
    lockEditMode();
    const err = document.getElementById('gatePinError');
    if (err) {
      err.textContent = 'ℹ️ קוד הגישה עודכן במערכת — נא להזין את הקוד החדש';
      err.classList.remove('hidden');
    }
  }
}

function resetAllCollapsibleStatesToMinimized() {
  scheduleBannerCollapsed = true;
  workMaterialsCatalogExpanded = false;
  collapsedRegions = {};
  collapsedTowns = {};
  collapsedGardens = {};
  expandedClosedGardens = {};
  if (typeof ccPickerExpanded !== 'undefined') ccPickerExpanded = false;
}

function completeGateLogin(targetMode, enteredPin = '') {
  resetAllCollapsibleStatesToMinimized();
  isAuthenticatedSession = true;
  editMode = targetMode;
  scheduleEditUnlocked = (editMode === 'manager') || hasSavedSchedulePinUnlock();
  try {
    orgSessionRemove(SESSION_MANUAL_LOCK_KEY);
    orgSessionSet(SESSION_AUTH_KEY, '1');
    orgSessionSet(SESSION_EDIT_MODE_KEY, editMode);
  } catch (e) {}
  savePersistentAuth(editMode, enteredPin);
  rememberUnlockedRole(editMode, enteredPin);

  const err = document.getElementById('gatePinError');
  if (err) err.classList.add('hidden');
  const inp = document.getElementById('gatePinInput');
  if (inp) inp.value = '';

  applyGateVisibility();
  updateEditModeUi(true);
  if (window.BillingEngine && window.BillingEngine.refreshUi) {
    window.BillingEngine.refreshUi();
  }
  renderAll();
  restoreDailyRouteIfPinned();
  if (typeof flushPendingIncomingUrlParams === 'function') flushPendingIncomingUrlParams();
}

function initEditModeState() {
  if (window.TenantEngine && window.TenantEngine.isGuestMode && window.TenantEngine.isGuestMode()) {
    isAuthenticatedSession = true;
    editMode = 'manager';
    scheduleEditUnlocked = true;
    applyGateVisibility();
    updateEditModeUi();
    return;
  }
  try {
    const savedMgrPin = orgStorageGet(STORAGE_KEY_MANAGER_PIN);
    if (savedMgrPin && String(savedMgrPin).trim().length >= 4) {
      currentManagerPin = String(savedMgrPin).trim();
    }
    const savedTchPin = orgStorageGet(STORAGE_KEY_TEACHER_PIN);
    if (savedTchPin && String(savedTchPin).trim().length >= 4) {
      currentTeacherPin = String(savedTchPin).trim();
    }
    const savedTechPin = orgStorageGet(STORAGE_KEY_TECH_PIN);
    if (savedTechPin && String(savedTechPin).trim().length >= 4) {
      currentTechPin = String(savedTechPin).trim();
    }
    const savedSchedPin = orgStorageGet(STORAGE_KEY_SCHEDULE_PIN);
    if (savedSchedPin && String(savedSchedPin).trim().length >= 4) {
      currentSchedulePin = String(savedSchedPin).trim();
    }

    pruneInvalidUnlockedRoles();

    const savedAuth = orgSessionGet(SESSION_AUTH_KEY) === '1';
    const savedMode = orgSessionGet(SESSION_EDIT_MODE_KEY);
    const persisted = readPersistentAuth();

    const manuallyLocked = orgSessionGet(SESSION_MANUAL_LOCK_KEY) === '1';
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
      ? window.BillingEngine.getCurrentAuthUser()
      : null;
    const activeOrgNow = (window.TenantEngine && window.TenantEngine.getActiveOrg)
      ? window.TenantEngine.getActiveOrg()
      : null;
    const isWorkspaceOwnerSignedIn = Boolean(
      authUser && activeOrgNow && !activeOrgNow.is_guest && (
        (activeOrgNow.owner_user_id && activeOrgNow.owner_user_id === authUser.id) ||
        (activeOrgNow.owner_email && authUser.email && String(activeOrgNow.owner_email).toLowerCase() === String(authUser.email).toLowerCase())
      )
    );

    if (savedAuth && (savedMode === 'manager' || savedMode === 'teacher' || savedMode === 'view')) {
      isAuthenticatedSession = true;
      editMode = savedMode;
      scheduleEditUnlocked = (editMode === 'manager') || hasSavedSchedulePinUnlock();
      if (persisted && persisted.mode === editMode && persisted.pin === getExpectedPinForEditMode(editMode)) {
        rememberUnlockedRole(editMode, persisted.pin);
      } else if (!isRoleDirectlyRemembered(editMode)) {
        rememberUnlockedRole(editMode, getExpectedPinForEditMode(editMode));
      }
    } else if (persisted && persisted.pin === getExpectedPinForEditMode(persisted.mode)) {
      isAuthenticatedSession = true;
      editMode = persisted.mode;
      scheduleEditUnlocked = (editMode === 'manager') || hasSavedSchedulePinUnlock();
      orgSessionSet(SESSION_AUTH_KEY, '1');
      orgSessionSet(SESSION_EDIT_MODE_KEY, editMode);
      rememberUnlockedRole(editMode, persisted.pin);
    } else if (isWorkspaceOwnerSignedIn && !manuallyLocked) {
      // Business owner already signed in with Google/Email -> enter workspace directly without PIN friction
      isAuthenticatedSession = true;
      editMode = 'manager';
      scheduleEditUnlocked = true;
      orgSessionSet(SESSION_AUTH_KEY, '1');
      orgSessionSet(SESSION_EDIT_MODE_KEY, 'manager');
      savePersistentAuth('manager', currentManagerPin);
      rememberUnlockedRole('manager', currentManagerPin);
    } else {
      isAuthenticatedSession = false;
      editMode = 'view';
      scheduleEditUnlocked = false;
    }
  } catch (e) {
    isAuthenticatedSession = false;
    editMode = 'view';
  }

  if (isAuthenticatedSession && window.BillingEngine && window.BillingEngine.canRoleLogin) {
    const roleCheck = window.BillingEngine.canRoleLogin(editMode);
    if (!roleCheck.ok) {
      isAuthenticatedSession = false;
      editMode = 'view';
    }
  }
  applyGateVisibility();
  updateEditModeUi();
}

function handleSyncBadgeClick() {
  if (!hasCloudBackend() || isManagerMode()) {
    openSqlModal();
  } else {
    manualRefresh();
  }
}

function updateEditModeUi(skipRender = false) {
  const menuRoleIcon = document.getElementById('menuRoleIcon');
  const menuRoleTitle = document.getElementById('menuRoleTitle');
  const menuRoleSub = document.getElementById('menuRoleSub');
  const menuManagerSection = document.getElementById('menuManagerSection');
  const menuDailyRouteBtn = document.getElementById('menuDailyRouteBtn');
  const menuShoppingBtn = document.getElementById('menuShoppingBtn');
  const menuLoadArchiveBtn = document.getElementById('menuLoadArchiveBtn');
  const menuHomeRegionWrapper = document.getElementById('menuHomeRegionWrapper');
  const menuMyInstitutionsBtn = document.getElementById('menuMyInstitutionsBtn');
  const menuScheduleBtn = document.getElementById('menuUpcomingScheduleBtn');
  const topSchedBanner = document.getElementById('upcomingScheduleTopBanner');

  const bottomStandard = document.getElementById('bottomBarStandard');
  const bottomTeacher = document.getElementById('bottomBarTeacher');

  const syncBadge = document.getElementById('syncBadge');
  const mainNav = document.getElementById('mainRoleNav');
  const tabAdmin = document.getElementById('tab-admin');
  const tabTechLabel = document.getElementById('tabTechLabel');
  const tabLeadLabel = document.getElementById('tabLeadLabel');

  const teacherView = document.getElementById('view-teacher');
  const techView = document.getElementById('view-tech');
  const leadView = document.getElementById('view-lead');
  const adminView = document.getElementById('view-admin');
  const cloudBanner = document.getElementById('cloudWarningBanner');

  if (!isAuthenticatedSession) {
    if (mainNav) mainNav.classList.add('hidden');
    return;
  }

  if (editMode === 'manager') {

    if (menuRoleIcon) menuRoleIcon.textContent = '🔓';
    if (menuRoleTitle) menuRoleTitle.textContent = moLbl('manager', 'מנהל');
    if (menuRoleSub) menuRoleSub.textContent = isEnUi() ? 'Full Admin' : 'ניהול מלא';
    if (menuManagerSection) menuManagerSection.classList.remove('hidden');
    if (menuDailyRouteBtn) menuDailyRouteBtn.classList.remove('hidden');
    if (menuShoppingBtn) menuShoppingBtn.classList.remove('hidden');
    if (menuLoadArchiveBtn) menuLoadArchiveBtn.classList.remove('hidden');
    if (menuHomeRegionWrapper) menuHomeRegionWrapper.classList.remove('hidden');
    if (menuMyInstitutionsBtn) menuMyInstitutionsBtn.classList.add('hidden');
    if (menuScheduleBtn) menuScheduleBtn.classList.remove('hidden');
    if (typeof updateUpcomingScheduleMenuUi === 'function') updateUpcomingScheduleMenuUi();

    if (bottomStandard) bottomStandard.classList.remove('hidden');
    if (bottomTeacher) bottomTeacher.classList.add('hidden');

    if (syncBadge) syncBadge.classList.remove('hidden');
    if (mainNav) {
      mainNav.classList.remove('hidden');
      mainNav.classList.remove('grid-cols-2');
      mainNav.classList.add('grid-cols-3');
    }
    if (tabAdmin) tabAdmin.classList.remove('hidden');
    if (tabTechLabel) tabTechLabel.textContent = moLbl('worker', 'איש צוות');
    if (tabLeadLabel) tabLeadLabel.textContent = moLbl('manager', 'מנהל');
    if (teacherView) teacherView.classList.add('hidden');

    document.getElementById('techProgressStats')?.classList.remove('hidden');
    document.getElementById('techProgressBarWrap')?.classList.remove('hidden');
    document.getElementById('tf-done')?.classList.remove('hidden');
    document.getElementById('tf-all')?.classList.remove('hidden');
    document.getElementById('techAllGardensToggle')?.classList.remove('hidden');

    document.getElementById('leadManagerTopRow')?.classList.remove('hidden');
    const leadGrid = document.getElementById('leadCountersGrid');
    if (leadGrid) leadGrid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5';
    document.getElementById('leadDoneCounterCard')?.classList.remove('hidden');
    document.getElementById('leadAllGardensToggle')?.classList.remove('hidden');

    const leadStSel = document.getElementById('leadStatusFilter');
    if (leadStSel) {
      const doneOpt = leadStSel.querySelector('option[value="טופלה"]');
      if (doneOpt) doneOpt.classList.remove('hidden');
      const allOpt = leadStSel.querySelector('option[value="ALL"]');
      if (allOpt) allOpt.classList.remove('hidden');
    }

    switchRole(currentRole || 'tech', skipRender);
  } else if (editMode === 'teacher') {

    if (menuRoleIcon) menuRoleIcon.textContent = moSiteIcon();
    if (menuRoleTitle) menuRoleTitle.textContent = moLbl('requester', 'מזמין עבודה');
    if (menuRoleSub) menuRoleSub.textContent = isEnUi() ? 'Submit & Track' : 'פתיחה ומעקב';
    if (menuManagerSection) menuManagerSection.classList.add('hidden');
    if (menuDailyRouteBtn) menuDailyRouteBtn.classList.add('hidden');
    if (menuShoppingBtn) menuShoppingBtn.classList.add('hidden');
    if (menuLoadArchiveBtn) menuLoadArchiveBtn.classList.add('hidden');
    if (menuHomeRegionWrapper) menuHomeRegionWrapper.classList.add('hidden');
    if (menuMyInstitutionsBtn) menuMyInstitutionsBtn.classList.remove('hidden');

    if (bottomStandard) bottomStandard.classList.add('hidden');
    if (bottomTeacher) bottomTeacher.classList.remove('hidden');

    if (syncBadge) syncBadge.classList.add('hidden');
    if (mainNav) mainNav.classList.add('hidden');
    if (cloudBanner) cloudBanner.classList.add('hidden');

    if (techView) techView.classList.add('hidden');
    if (leadView) leadView.classList.add('hidden');
    if (adminView) adminView.classList.add('hidden');
    if (teacherView) teacherView.classList.remove('hidden');
    if (topSchedBanner) { topSchedBanner.classList.add('hidden'); topSchedBanner.innerHTML = ''; }
    if (menuScheduleBtn) menuScheduleBtn.classList.remove('hidden');
    if (typeof updateUpcomingScheduleMenuUi === 'function') updateUpcomingScheduleMenuUi();
    if (!archiveLoaded && !archiveLoading) {
      ensureArchiveLoaded(false);
    }
  } else {

    if (menuRoleIcon) menuRoleIcon.textContent = moProfile().icon || '🛠️';
    if (menuRoleTitle) menuRoleTitle.textContent = moLbl('worker', 'איש צוות');
    if (menuRoleSub) menuRoleSub.textContent = isEnUi() ? 'Field Crew' : 'תפעול שטח';
    if (menuManagerSection) menuManagerSection.classList.add('hidden');
    if (menuDailyRouteBtn) menuDailyRouteBtn.classList.remove('hidden');
    if (menuShoppingBtn) menuShoppingBtn.classList.remove('hidden');
    if (menuLoadArchiveBtn) menuLoadArchiveBtn.classList.remove('hidden');
    if (menuHomeRegionWrapper) menuHomeRegionWrapper.classList.remove('hidden');
    if (menuMyInstitutionsBtn) menuMyInstitutionsBtn.classList.add('hidden');
    if (menuScheduleBtn) menuScheduleBtn.classList.remove('hidden');
    if (typeof updateUpcomingScheduleMenuUi === 'function') updateUpcomingScheduleMenuUi();

    if (bottomStandard) bottomStandard.classList.remove('hidden');
    if (bottomTeacher) bottomTeacher.classList.add('hidden');

    if (syncBadge) syncBadge.classList.remove('hidden');
    if (cloudBanner) cloudBanner.classList.add('hidden');
    if (mainNav) {
      mainNav.classList.remove('hidden');
      mainNav.classList.remove('grid-cols-3');
      mainNav.classList.add('grid-cols-2');
    }
    if (tabAdmin) tabAdmin.classList.add('hidden');
    if (tabTechLabel) tabTechLabel.textContent = isEnUi() ? `Active ${moLbl('tasks', 'Jobs')}` : `כל ה${moLbl('tasks', 'משימות')} הפעילות`;
    if (tabLeadLabel) tabLeadLabel.textContent = isEnUi() ? 'By Region & City' : 'לפי אזור ויישוב';
    if (teacherView) teacherView.classList.add('hidden');

    document.getElementById('techProgressStats')?.classList.add('hidden');
    document.getElementById('techProgressBarWrap')?.classList.add('hidden');
    document.getElementById('tf-done')?.classList.remove('hidden');
    document.getElementById('tf-all')?.classList.remove('hidden');
    document.getElementById('techAllGardensToggle')?.classList.add('hidden');

    document.getElementById('leadManagerTopRow')?.classList.add('hidden');
    const leadGrid = document.getElementById('leadCountersGrid');
    if (leadGrid) leadGrid.className = 'grid grid-cols-3 gap-2.5';
    document.getElementById('leadDoneCounterCard')?.classList.add('hidden');
    document.getElementById('leadAllGardensToggle')?.classList.add('hidden');

    const leadStSel = document.getElementById('leadStatusFilter');
    if (leadStSel) {
      const doneOpt = leadStSel.querySelector('option[value="טופלה"]');
      if (doneOpt) doneOpt.classList.remove('hidden');
      const allOpt = leadStSel.querySelector('option[value="ALL"]');
      if (allOpt) allOpt.classList.remove('hidden');
    }

    if (currentRole === 'admin') {
      currentRole = 'tech';
    }
    switchRole(currentRole || 'tech', skipRender);
  }
  if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) {
    window.BillingEngine.applyPlanUiAdaptation();
  }
}

function handleEditModeHeaderClick() {
  if (!isAuthenticatedSession) {
    applyGateVisibility();
    return;
  }
  openPinUnlockModal(null, editMode === 'manager' ? 'manager' : (editMode === 'teacher' ? 'teacher' : 'tech'), false);
}

function requireManagerEditMode(actionFn) {
  if (editMode === 'manager') {
    if (typeof actionFn === 'function') actionFn();
    return true;
  }
  openPinUnlockModal(actionFn, 'manager', true);
  return false;
}

function requireTicketOpenMode(actionFn) {
  if (canOpenTickets()) {
    if (typeof actionFn === 'function') actionFn();
    return true;
  }
  openPinUnlockModal(actionFn, 'teacher', false);
  return false;
}

function updateUnlockRoleBadges() {
  ['tech', 'teacher', 'manager'].forEach(t => {
    const badge = document.getElementById('unlockTabBadge-' + t);
    if (!badge) return;
    const mode = unlockTargetToEditMode(t);
    badge.classList.toggle('hidden', !isRoleRememberedUnlocked(mode));
  });
}

function getRoleDisplayNameHe(target) {
  if (target === 'manager') return moLbl('manager', 'מנהל');
  if (target === 'teacher') return moLbl('requester', 'מזמין עבודה');
  return moLbl('worker', 'איש צוות');
}

function selectUnlockTarget(target, isUserClick = false) {
  if (unlockTargetLocked && target !== selectedUnlockTarget) return;
  selectedUnlockTarget = target;
  const targetMode = unlockTargetToEditMode(target);
  const remembered = isRoleRememberedUnlocked(targetMode);

  // Instant 1-tap switch when user taps another role that is already remembered on this device
  if (isUserClick && remembered && targetMode !== editMode) {
    completePinUnlock(targetMode, getRememberedPinForMode(targetMode), false);
    return;
  }

  const techTab = document.getElementById('unlockTab-tech');
  const mgrTab = document.getElementById('unlockTab-manager');
  const tchTab = document.getElementById('unlockTab-teacher');
  const infoBox = document.getElementById('pinUnlockRoleInfo');
  const err = document.getElementById('pinUnlockError');
  const inpWrap = document.getElementById('pinUnlockInputWrap');
  const savedBox = document.getElementById('pinUnlockAlreadySavedBox');
  const submitBtn = document.getElementById('pinUnlockSubmitBtn');
  if (err) err.classList.add('hidden');
  updateUnlockRoleBadges();

  if (techTab) {
    techTab.className = (target === 'tech')
      ? 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-teal-700 text-white shadow-sm'
      : (unlockTargetLocked ? 'py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 text-slate-400 opacity-50 cursor-not-allowed' : 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70');
  }

  if (target === 'manager') {
    mgrTab.className = 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-amber-500 text-slate-950 shadow-sm';
    tchTab.className = unlockTargetLocked
      ? 'py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 text-slate-400 opacity-50 cursor-not-allowed'
      : 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70';
    infoBox.className = 'bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2 text-[11px] font-bold text-amber-950 text-center';
    infoBox.textContent = `${moLbl('manager', 'מנהל')}: גישה מלאה לעריכת כל הנתונים, הגדרות ושינוי קודים`;
  } else if (target === 'teacher') {
    tchTab.className = 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-sky-700 text-white shadow-sm';
    mgrTab.className = unlockTargetLocked
      ? 'py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 text-slate-400 opacity-50 cursor-not-allowed'
      : 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70';
    infoBox.className = 'bg-sky-50/90 border border-sky-200 rounded-xl px-3 py-2 text-[11px] font-bold text-sky-950 text-center';
    infoBox.textContent = `${moLbl('requester', 'מזמין עבודה')}: פתיחת ${moLbl('tasks', 'משימות')} חדשות ומעקב מלא אחר כל הסטטוסים`;
  } else {
    mgrTab.className = unlockTargetLocked
      ? 'py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 text-slate-400 opacity-50 cursor-not-allowed'
      : 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70';
    tchTab.className = unlockTargetLocked
      ? 'py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 text-slate-400 opacity-50 cursor-not-allowed'
      : 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70';
    infoBox.className = 'bg-teal-50 border border-teal-200 rounded-xl px-3 py-2 text-[11px] font-bold text-teal-950 text-center';
    infoBox.textContent = `${moLbl('worker', 'איש צוות')}: צפייה ב${moLbl('tasks', 'משימות')} ועדכון סטטוס בשטח`;
  }

  const inp = document.getElementById('pinUnlockInput');
  if (remembered) {
    if (inpWrap) inpWrap.classList.add('hidden');
    if (savedBox) {
      savedBox.classList.remove('hidden');
      if (targetMode === editMode && !pendingEditAction) {
        savedBox.textContent = `✅ אתה כבר במצב ${getRoleDisplayNameHe(target)} (שמור במכשיר) — לחץ למעלה על תפקיד אחר למעבר מיידי`;
      } else {
        savedBox.textContent = `✅ תפקיד ${getRoleDisplayNameHe(target)} כבר מאומת במכשיר — אין צורך להזין קוד שוב`;
      }
    }
    if (submitBtn) {
      if (targetMode === editMode && !pendingEditAction) {
        submitBtn.classList.add('hidden');
      } else {
        submitBtn.classList.remove('hidden');
        submitBtn.textContent = `⚡ עבור מיד ל${getRoleDisplayNameHe(target)}`;
      }
    }
  } else {
    if (inpWrap) inpWrap.classList.remove('hidden');
    if (savedBox) savedBox.classList.add('hidden');
    if (submitBtn) {
      submitBtn.classList.remove('hidden');
      submitBtn.textContent = `🔓 כניסה ל${getRoleDisplayNameHe(target)}`;
    }
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }
}

function openPinUnlockModal(actionFn = null, defaultTarget = 'manager', lockTarget = false) {
  pendingEditAction = actionFn;
  unlockTargetLocked = Boolean(lockTarget);

  // If an action requires a specific role that is ALREADY remembered on this device, switch instantly without prompting for PIN!
  if (typeof actionFn === 'function') {
    const reqMode = unlockTargetToEditMode(defaultTarget);
    if (isRoleRememberedUnlocked(reqMode)) {
      completePinUnlock(reqMode, getRememberedPinForMode(reqMode), false);
      return;
    }
    if (!lockTarget && defaultTarget === 'teacher' && isRoleRememberedUnlocked('manager')) {
      completePinUnlock('manager', getRememberedPinForMode('manager'), false);
      return;
    }
  }

  const inp = document.getElementById('pinUnlockInput');
  const err = document.getElementById('pinUnlockError');
  const sub = document.getElementById('pinUnlockSubtitle');
  if (inp) inp.value = '';
  if (err) err.classList.add('hidden');
  if (sub) {
    sub.textContent = lockTarget
      ? 'פעולה זו זמינה למנהלי אזור בלבד'
      : 'תפקידים שכבר אומתו במכשיר (🔓) עוברים בלחיצה ללא קוד';
  }
  selectUnlockTarget(defaultTarget, false);
  document.getElementById('pinUnlockModal').classList.remove('hidden');
  const targetMode = unlockTargetToEditMode(defaultTarget);
  if (!isRoleRememberedUnlocked(targetMode)) {
    setTimeout(() => { if (inp) inp.focus(); }, 60);
  }
}

function closePinUnlockModal() {
  document.getElementById('pinUnlockModal').classList.add('hidden');
  pendingEditAction = null;
  unlockTargetLocked = false;
  flushPendingSyncIfIdle();
}

function getExpectedPinForUnlockTarget(target = 'manager') {
  if (target === 'manager') return currentManagerPin;
  if (target === 'teacher') return currentTeacherPin;
  return currentTechPin;
}

function evaluateEnteredPin(entered) {
  if (!entered) return null;

  if (selectedUnlockTarget === 'manager') {
    return entered === currentManagerPin
      ? { ok: true, mode: 'manager' }
      : null;
  }
  if (selectedUnlockTarget === 'teacher') {
    if (unlockTargetLocked) return { ok: false, reason: '❌ פעולה זו דורשת קוד מנהל אזור' };
    return entered === currentTeacherPin
      ? { ok: true, mode: 'teacher' }
      : null;
  }
  if (unlockTargetLocked) return { ok: false, reason: '❌ פעולה זו דורשת קוד מנהל אזור' };
  return entered === currentTechPin
    ? { ok: true, mode: 'view' }
    : null;
}

function onPinUnlockTyping() {
  const inp = document.getElementById('pinUnlockInput');
  const err = document.getElementById('pinUnlockError');
  if (err) err.classList.add('hidden');
  if (!inp) return;
  const entered = inp.value.trim();
  const res = evaluateEnteredPin(entered);
  if (res && res.ok) {
    completePinUnlock(res.mode, entered, true);
    return;
  }
  const expectedPin = getExpectedPinForUnlockTarget(selectedUnlockTarget);
  if (expectedPin && entered.length >= expectedPin.length) {
    if (err) {
      err.textContent = (res && res.reason) ? res.reason : '❌ קוד שגוי לתפקיד שנבחר, נסה שוב';
      err.classList.remove('hidden');
    }
  }
}

function submitPinUnlock(e) {
  e.preventDefault();
  const targetMode = unlockTargetToEditMode(selectedUnlockTarget);
  if (isRoleRememberedUnlocked(targetMode)) {
    completePinUnlock(targetMode, getRememberedPinForMode(targetMode), false);
    return;
  }
  const inp = document.getElementById('pinUnlockInput');
  const err = document.getElementById('pinUnlockError');
  const entered = (inp ? inp.value : '').trim();
  const res = evaluateEnteredPin(entered);
  if (res && res.ok) {
    completePinUnlock(res.mode, entered, true);
  } else {
    if (err) {
      err.textContent = (res && res.reason) ? res.reason : '❌ קוד שגוי לתפקיד שנבחר, נסה שוב';
      err.classList.remove('hidden');
    }
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }
}

function completePinUnlock(targetMode, enteredPin = '', rememberDirect = true) {
  if (window.BillingEngine && window.BillingEngine.canRoleLogin) {
    const roleCheck = window.BillingEngine.canRoleLogin(targetMode);
    if (!roleCheck.ok) {
      const err = document.getElementById('pinUnlockError');
      if (err) {
        err.textContent = '🔒 ' + roleCheck.message;
        err.classList.remove('hidden');
      } else {
        alert('🔒 ' + roleCheck.message);
      }
      return;
    }
  }
  resetAllCollapsibleStatesToMinimized();
  isAuthenticatedSession = true;
  editMode = targetMode;
  scheduleEditUnlocked = (editMode === 'manager') || hasSavedSchedulePinUnlock();
  try {
    orgSessionRemove(SESSION_MANUAL_LOCK_KEY);
    orgSessionSet(SESSION_AUTH_KEY, '1');
    orgSessionSet(SESSION_EDIT_MODE_KEY, editMode);
  } catch (e) {}
  savePersistentAuth(editMode, enteredPin);
  if (rememberDirect) {
    rememberUnlockedRole(editMode, enteredPin);
  }
  const actionToRun = pendingEditAction;
  pendingEditAction = null;
  unlockTargetLocked = false;
  document.getElementById('pinUnlockModal').classList.add('hidden');
  applyGateVisibility();
  updateEditModeUi(true);
  renderAll();
  if (typeof actionToRun === 'function') {
    actionToRun();
  }
  if (typeof flushPendingIncomingUrlParams === 'function') flushPendingIncomingUrlParams();
}

function lockEditMode() {
  if (window.TenantEngine && window.TenantEngine.isGuestMode && window.TenantEngine.isGuestMode()) {
    window.TenantEngine.leaveGuestToWelcome();
    return;
  }
  resetAllCollapsibleStatesToMinimized();
  isAuthenticatedSession = false;
  editMode = 'view';
  pendingEditAction = null;
  unlockTargetLocked = false;
  scheduleEditUnlocked = false;
  pendingSchedulePinAction = null;
  editingScheduleItemId = null;
  try {
    orgSessionSet(SESSION_MANUAL_LOCK_KEY, '1');
    orgSessionRemove(SESSION_AUTH_KEY);
    orgSessionRemove(SESSION_EDIT_MODE_KEY);
    orgSessionRemove(SESSION_DAILY_ROUTE_OPEN_KEY);
    orgSessionRemove(SESSION_DAILY_ROUTE_TAB_KEY);
    orgSessionRemove(SESSION_SCHEDULE_EDIT_KEY);
    orgStorageRemove(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK);
  } catch (e) {}
  clearPersistentAuth();
  clearUnlockedRoles();
  ['workModal', 'directoryModal', 'addressModal', 'changePinModal', 'newTicketModal', 'shoppingModal', 'shoppingRouteModal', 'shopNoTicketPromptModal', 'shoppingLinkTicketModal', 'sqlModal', 'whatsappHubModal', 'reportScannerModal', 'installHelpModal', 'transferTicketModal', 'waMultiReportModal', 'appMenuModal', 'dailyRouteModal', 'myInstitutionsModal', 'teacherTicketUpdateModal', 'completionCardModal', 'backupRestoreModal', 'upcomingScheduleModal', 'schedulePinModal', 'customIndustryModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  if (typeof setAdminMapFullscreen === 'function') setAdminMapFullscreen(false);
  activeWorkTicketId = null;
  activeAddressGardenId = null;
  applyGateVisibility();
  const gatePinInp = document.getElementById('gatePinInput');
  if (gatePinInp) {
    gatePinInp.value = '';
    setTimeout(() => gatePinInp.focus(), 60);
  }
  flushPendingSyncIfIdle();
}

function selectChangePinTarget(target) {
  const safeTarget = (target === 'tech' || target === 'teacher' || target === 'manager' || target === 'schedule') ? target : 'manager';
  changePinTarget = safeTarget;
  const techBtn = document.getElementById('cpTarget-tech');
  const tchBtn = document.getElementById('cpTarget-teacher');
  const mgrBtn = document.getElementById('cpTarget-manager');
  const schedBtn = document.getElementById('cpTarget-schedule');
  const roleLabel = document.getElementById('cpCurrentRoleLabel');
  const curDisplay = document.getElementById('cpCurrentPinDisplay');
  const msg = document.getElementById('cpFeedbackMsg');
  if (msg) msg.classList.add('hidden');

  const inactiveCls = 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 text-slate-600 hover:bg-white/70';

  if (techBtn) {
    techBtn.className = (safeTarget === 'tech')
      ? 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-teal-700 text-white shadow-sm'
      : inactiveCls;
  }
  if (tchBtn) {
    tchBtn.className = (safeTarget === 'teacher')
      ? 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-sky-700 text-white shadow-sm'
      : inactiveCls;
  }
  if (mgrBtn) {
    mgrBtn.className = (safeTarget === 'manager')
      ? 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-amber-500 text-slate-950 shadow-sm'
      : inactiveCls;
  }
  if (schedBtn) {
    schedBtn.className = (safeTarget === 'schedule')
      ? 'py-2 px-1.5 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 bg-indigo-700 text-white shadow-sm'
      : inactiveCls;
  }

  if (safeTarget === 'tech') {
    roleLabel.textContent = isEnUi() ? `Current ${moLbl('worker', 'Crew')} PIN:` : `קוד ${moLbl('worker', 'איש צוות')} פעיל כרגע:`;
    curDisplay.textContent = currentTechPin;
  } else if (safeTarget === 'teacher') {
    roleLabel.textContent = isEnUi() ? `Current ${moLbl('requester', 'Requester')} PIN:` : `קוד ${moLbl('requester', 'מזמין עבודה')} פעיל כרגע:`;
    curDisplay.textContent = currentTeacherPin;
  } else if (safeTarget === 'schedule') {
    roleLabel.textContent = isEnUi() ? 'Current Schedule Edit PIN:' : 'קוד עריכת לו״ז פעיל כרגע:';
    curDisplay.textContent = getActiveScheduleEditPin();
  } else {
    roleLabel.textContent = isEnUi() ? `Current ${moLbl('manager', 'Manager')} PIN:` : `קוד ${moLbl('manager', 'מנהל')} פעיל כרגע:`;
    curDisplay.textContent = currentManagerPin;
  }
}

function openChangePinModal() {
  if (editMode !== 'manager') {
    openPinUnlockModal(() => openChangePinModal(), 'manager', true);
    return;
  }
  document.getElementById('cpNewInput').value = '';
  document.getElementById('cpConfirmInput').value = '';
  const msg = document.getElementById('cpFeedbackMsg');
  msg.classList.add('hidden');
  const solo = Boolean(window.BillingEngine && window.BillingEngine.isSoloPlan && window.BillingEngine.isSoloPlan());
  selectChangePinTarget(solo ? 'manager' : 'tech');
  if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) {
    window.BillingEngine.applyPlanUiAdaptation();
  }
  document.getElementById('changePinModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('cpNewInput').focus(), 60);
}

function closeChangePinModal() {
  document.getElementById('changePinModal').classList.add('hidden');
  flushPendingSyncIfIdle();
}

async function submitChangePin(e) {
  e.preventDefault();
  if (editMode !== 'manager') return;
  const next = document.getElementById('cpNewInput').value.trim();
  const conf = document.getElementById('cpConfirmInput').value.trim();
  const msg = document.getElementById('cpFeedbackMsg');

  if (next.length < 4) {
    msg.textContent = '❌ הקוד החדש חייב להכיל לפחות 4 תווים';
    msg.className = 'text-center text-xs font-extrabold text-rose-600';
    msg.classList.remove('hidden');
    return;
  }
  if (next !== conf) {
    msg.textContent = '❌ אימות הקוד החדש אינו תואם';
    msg.className = 'text-center text-xs font-extrabold text-rose-600';
    msg.classList.remove('hidden');
    return;
  }

  const nowIso = new Date().toISOString();
  if (changePinTarget === 'tech') {
    currentTechPin = next;
    try { orgStorageSet(STORAGE_KEY_TECH_PIN, currentTechPin); } catch (err) {}
    pruneInvalidUnlockedRoles();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'tech_pin_code',
      payload: [{ key: 'tech_pin_code', value: currentTechPin, updated_at: nowIso }]
    });
    msg.textContent = `✅ קוד ${moLbl('worker', 'איש צוות')} עודכן וסונכרן בהצלחה!`;
  } else if (changePinTarget === 'teacher') {
    currentTeacherPin = next;
    try { orgStorageSet(STORAGE_KEY_TEACHER_PIN, currentTeacherPin); } catch (err) {}
    pruneInvalidUnlockedRoles();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'teacher_pin_code',
      payload: [{ key: 'teacher_pin_code', value: currentTeacherPin, updated_at: nowIso }]
    });
    msg.textContent = `✅ קוד ${moLbl('requester', 'מזמין עבודה')} עודכן וסונכרן בהצלחה!`;
  } else if (changePinTarget === 'schedule') {
    currentSchedulePin = next;
    try { orgStorageSet(STORAGE_KEY_SCHEDULE_PIN, currentSchedulePin); } catch (err) {}
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'schedule_pin_code',
      payload: [{ key: 'schedule_pin_code', value: currentSchedulePin, updated_at: nowIso }]
    });
    msg.textContent = isEnUi() ? '✅ Schedule Editor PIN updated & synced!' : '✅ קוד עריכת לו״ז עודכן וסונכרן בהצלחה!';
  } else {
    currentManagerPin = next;
    try { orgStorageSet(STORAGE_KEY_MANAGER_PIN, currentManagerPin); } catch (err) {}
    if (editMode === 'manager') {
      savePersistentAuth('manager', currentManagerPin);
      rememberUnlockedRole('manager', currentManagerPin);
    }
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'manager_pin_code',
      payload: [{ key: 'manager_pin_code', value: currentManagerPin, updated_at: nowIso }]
    });
    msg.textContent = `✅ קוד ${moLbl('manager', 'מנהל')} עודכן וסונכרן בהצלחה!`;
  }

  document.getElementById('cpCurrentPinDisplay').textContent = next;
  document.getElementById('cpNewInput').value = '';
  document.getElementById('cpConfirmInput').value = '';
  msg.className = 'text-center text-xs font-extrabold text-emerald-700';
  msg.classList.remove('hidden');

  const syncedOk = await flushOfflineOutbox();
  if (!syncedOk && hasCloudBackend()) {
    msg.textContent = isEnUi()
      ? '💾 PIN saved on this device — will sync to cloud once back online.'
      : '💾 הקוד נשמר במכשיר ויסתנכרן לענן כשהקליטה תחזור.';
    msg.className = 'text-center text-xs font-extrabold text-amber-700';
  }
}

function makeId(prefix = 'id') {
  return prefix + '-' + Math.random().toString(36).slice(2, 9);
}

function generateUniqueTicketId() {
  const existing = new Set(tickets.map(t => t.id));
  for (let attempt = 0; attempt < 25; attempt++) {
    const timePart = String(Date.now()).slice(-4);
    const randPart = String(Math.floor(10 + Math.random() * 90));
    const candidate = 'MO-' + timePart + randPart;
    if (!existing.has(candidate) && !ticketMetaMap[candidate]) {
      return candidate;
    }
  }
  return 'MO-' + Date.now().toString(36).toUpperCase().slice(-6) + Math.floor(10 + Math.random() * 90);
}

function inferRegionFromTown(town) {
  const t = String(town || '').trim();
  if (t && regionsList.includes(t)) return t;
  return regionsList[0] || getDefaultRegionName();
}

function extractTownFromAddress(address) {
  const a = String(address || '').trim();
  if (!a || a === 'בבנייה' || a.startsWith('http://') || a.startsWith('https://')) return '';
  if (a.includes(',')) {
    const parts = a.split(',').map(p => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      let cityCandidate = parts[parts.length - 1];
      if ((cityCandidate === 'ישראל' || cityCandidate === 'Israel') && parts.length >= 3) {
        cityCandidate = parts[parts.length - 2];
      }
      cityCandidate = cityCandidate.replace(/\d+/g, '').trim();
      if (cityCandidate && cityCandidate !== 'בבנייה') return cityCandidate;
    }
  }
  const knownTowns = [
    ...SHOMRON_TOWNS,
    'אלעד', 'ראש העין', 'תל אביב', 'בת ים', 'גבעתיים', 'גבעת שמואל', 'כפר האורנים',
    'רעננה', 'יהוד', 'באר יעקב', 'נס ציונה', 'יבנה', 'חריש', 'טבריה',
    'זכרון יעקב', 'פרדס חנה', 'נתניה', 'אלון שבות', 'ביתר עילית', 'גבעת זאב',
    'אופקים', 'שדרות', 'חוף אשקלון', 'קצרין', 'ירושלים', 'פתח תקווה', 'נוף איילון'
  ];
  for (const t of knownTowns) {
    if (a.includes(t)) return t;
  }
  return '';
}

function extractTownFromGardenLabel(label, address = '') {
  const s = String(label || '').trim();
  const knownTowns = [
    ...SHOMRON_TOWNS,
    'אלעד', 'ראש העין', 'תל אביב', 'בת ים', 'גבעתיים', 'גבעת שמואל', 'כפר האורנים',
    'רעננה', 'יהוד', 'באר יעקב', 'נס ציונה', 'יבנה', 'חריש', 'טבריה',
    'זכרון יעקב', 'פרדס חנה', 'נתניה', 'אלון שבות', 'ביתר עילית', 'גבעת זאב',
    'אופקים', 'שדרות', 'חוף אשקלון', 'קצרין', 'ירושלים', 'פתח תקווה', 'נוף איילון'
  ];

  // If label has "(יישוב: ...)", extract the city inside parentheses
  const parenTownMatch = s.match(/\(יישוב:\s*([^)]+)\)/);
  if (parenTownMatch && parenTownMatch[1]) {
    return parenTownMatch[1].trim();
  }

  // Check dash splitters only when the right side is a real city name (not an address/note)
  const dashSplitters = [' – ', ' — ', ' - ', '–', '—', '-'];
  for (const sep of dashSplitters) {
    if (s.includes(sep)) {
      const parts = s.split(sep);
      const candidate = parts[parts.length - 1].trim();
      if (candidate && knownTowns.includes(candidate)) {
        return candidate;
      }
    }
  }

  if (address) {
    const fromAddr = extractTownFromAddress(address);
    if (fromAddr) return fromAddr;
  }

  for (const town of knownTowns) {
    if (s.includes(town)) return town;
  }
  return '';
}

function stripTownSuffix(name, town) {
  let n = String(name || '').trim();
  n = n.replace(/\s*\(יישוב:\s*[^)]+\)\s*$/i, '').trim();
  const t = String(town || '').trim();
  if (t && t !== 'כללי') {
    const suffixes = [' - ' + t, ' – ' + t, ' — ' + t, '-' + t, '–' + t, '—' + t, ', ' + t, ',' + t, ' (' + t + ')', ' ' + t];
    for (const suf of suffixes) {
      if (n.endsWith(suf) && n.length > suf.length + 1) {
        n = n.slice(0, -suf.length).trim();
        break;
      }
    }
  }
  return n;
}

function normalizeGarden(item, idx = 0) {
  if (typeof item === 'string') {
    let [leftPart, addrPart] = item.split('|').map(s => (s || '').trim());
    let cleanLeft = leftPart || item.trim();
    let cleanAddr = addrPart || '';

    // If user pasted "מעון יום שיקומי — פארן 4 (יישוב: יבנה)" without '|', split address from ' — ' when right part isn't just a city name
    if (!cleanAddr && cleanLeft.includes(' — ')) {
      const idxDash = cleanLeft.lastIndexOf(' — ');
      const rightSide = cleanLeft.slice(idxDash + 3).trim();
      const rightTown = extractTownFromGardenLabel(rightSide, '');
      const rightNoParen = rightSide.replace(/\s*\(יישוב:\s*[^)]+\)\s*$/i, '').trim();
      if (rightTown && rightNoParen && rightNoParen !== rightTown) {
        cleanAddr = rightSide;
        cleanLeft = cleanLeft.slice(0, idxDash).trim();
      }
    }

    const town = extractTownFromGardenLabel(cleanLeft, cleanAddr) || 'כללי';
    const cleanName = stripTownSuffix(cleanLeft, town) || cleanLeft;
    return {
      id: 'g-' + idx + '-' + encodeURIComponent(cleanLeft).slice(0, 12),
      name: cleanName,
      town,
      region: inferRegionFromTown(town),
      address: cleanAddr,
      lat: null,
      lng: null,
      contact_name: '',
      contact_phone: '',
      gate_code: '',
      building_notes: ''
    };
  }
  const rawName = String(item.name || item.kindergarten || '').trim();
  const address = String(item.address || '').trim();
  const rawTown = String(item.town || '').trim();
  const detectedTown = extractTownFromGardenLabel(rawName, address);
  const town = (rawTown && rawTown !== 'כללי') ? rawTown : (detectedTown || rawTown || 'כללי');
  const name = stripTownSuffix(rawName, town) || rawName;
  const region = String(item.region || inferRegionFromTown(town)).trim();
  return {
    id: item.id || makeId('g'),
    name,
    town,
    region,
    address,
    lat: (item.lat !== null && item.lat !== undefined && item.lat !== '' && isFinite(Number(item.lat))) ? Number(item.lat) : null,
    lng: (item.lng !== null && item.lng !== undefined && item.lng !== '' && isFinite(Number(item.lng))) ? Number(item.lng) : null,
    contact_name: String(item.contact_name || '').trim(),
    contact_phone: String(item.contact_phone || '').trim(),
    gate_code: String(item.gate_code || '').trim(),
    building_notes: String(item.building_notes || '').trim()
  };
}

function normalizeManager(item, idx = 0) {
  if (typeof item === 'string') {
    return { id: 'am-' + idx, name: item.trim(), region: regionsList[0] || getDefaultRegionName(), phone: '', staff: [] };
  }
  const rawStaff = Array.isArray(item.staff) ? item.staff : [];
  const uniqueStaff = Array.from(new Set(rawStaff.map(s => String(s || '').trim()).filter(Boolean)));
  return {
    id: item.id || makeId('am'),
    name: String(item.name || '').trim(),
    region: String(item.region || 'ALL').trim(),
    phone: String(item.phone || '').trim(),
    staff: uniqueStaff
  };
}

function getManagersForRegion(regionName) {
  const reg = String(regionName || '').trim();
  if (reg && reg !== 'ALL') {
    const exact = areaManagersList.filter(m => m.region === reg);
    if (exact.length) return exact;
  }
  return areaManagersList.filter(m => m.region === 'ALL');
}

function getManagersForStaffMember(staffName) {
  const clean = String(staffName || '').trim();
  if (!clean) return [];
  return areaManagersList.filter(m => Array.isArray(m.staff) && m.staff.includes(clean));
}

function getStaffForRegion(regionName) {
  const mgrs = getManagersForRegion(regionName);
  const set = new Set();
  mgrs.forEach(m => {
    (m.staff || []).forEach(s => { if (s) set.add(s); });
  });
  return Array.from(set);
}

function getAllAssignablePersonnel() {
  const set = new Set();
  staffList.forEach(s => { if (s && s !== 'לא משויך') set.add(s); });
  areaManagersList.forEach(m => {
    if (m && m.name) set.add(m.name);
    (m.staff || []).forEach(s => { if (s && s !== 'לא משויך') set.add(s); });
  });
  return Array.from(set);
}

function buildAssigneeSelectOptionsHtml(regionVal = '', preferredVal = '') {
  const reg = String(regionVal || '').trim();
  const isSpecificReg = Boolean(reg && reg !== 'ALL');
  const allNames = getAllAssignablePersonnel();
  if (preferredVal && preferredVal !== 'לא משויך' && !allNames.includes(preferredVal)) {
    allNames.unshift(preferredVal);
  }

  const regionalMgrs = isSpecificReg ? areaManagersList.filter(m => m.region === reg) : [];
  const regionalTeamSet = new Set();
  regionalMgrs.forEach(m => {
    if (m.name) regionalTeamSet.add(m.name);
    (m.staff || []).forEach(s => { if (s) regionalTeamSet.add(s); });
  });

  const formatLabel = (name) => {
    const asMgr = areaManagersList.find(m => m.name === name);
    const mgrsOfStaff = getManagersForStaffMember(name);
    if (asMgr) {
      return `👔 ${name} (מנהל ${asMgr.region === 'ALL' ? 'ארצי' : asMgr.region})`;
    }
    if (mgrsOfStaff.length) {
      return `👷 ${name} (צוות ${mgrsOfStaff.map(m => m.name).join(', ')})`;
    }
    return name;
  };

  if (isSpecificReg && regionalTeamSet.size > 0) {
    const regionalArr = Array.from(regionalTeamSet);
    const othersArr = allNames.filter(n => !regionalTeamSet.has(n));
    const mgrLabel = regionalMgrs.map(m => m.name).join(', ');
    let html = `<optgroup label="צוות אזור ${escapeAttr(reg)} (${escapeAttr(mgrLabel)})">` +
      regionalArr.map(name => `<option value="${escapeAttr(name)}">${escapeHtml(formatLabel(name))}</option>`).join('') +
      `</optgroup>`;
    if (othersArr.length) {
      html += `<optgroup label="אנשי צוות נוספים">` +
        othersArr.map(name => `<option value="${escapeAttr(name)}">${escapeHtml(formatLabel(name))}</option>`).join('') +
        `</optgroup>`;
    }
    html += `<option value="לא משויך">ללא שיוך כרגע</option>`;
    return html;
  }

  return allNames.map(name => `<option value="${escapeAttr(name)}">${escapeHtml(formatLabel(name))}</option>`).join('') +
    `<option value="לא משויך">ללא שיוך כרגע</option>`;
}

function gardenDisplayTitle(g) {
  if (!g) return '';
  return stripTownSuffix(g.name, g.town) || String(g.name || '');
}

function parseTicketKindergartenField(raw) {
  const s = String(raw || '').trim();
  if (!s) return { name: '', addressHint: '' };
  const pipeIdx = s.indexOf('|');
  if (pipeIdx >= 0) {
    return {
      name: s.slice(0, pipeIdx).trim(),
      addressHint: s.slice(pipeIdx + 1).trim()
    };
  }
  return { name: s, addressHint: '' };
}

function getGardenLookupIndex() {
  if (_perfGardenCache && _perfGardenListRef === gardensList && _perfGardenListLen === gardensList.length) {
    return _perfGardenCache;
  }

  const byId = new Map();
  const byTicketKey = new Map();
  const byDisplayWithAddr = new Map();
  const byNameAndTown = new Map();
  const byName = new Map();
  const metaById = new Map();
  const sameNameTownCounts = new Map();
  const sameNameTownNoAddrCounts = new Map();

  // Pass 1: compute titles and duplicate counts in O(G)
  const items = new Array(gardensList.length);
  for (let i = 0; i < gardensList.length; i++) {
    const g = gardensList[i];
    const title = gardenDisplayTitle(g);
    const town = g.town || '';
    const addr = String(g.address || '').trim();
    const ntKey = title + '::' + town;
    sameNameTownCounts.set(ntKey, (sameNameTownCounts.get(ntKey) || 0) + 1);
    if (!addr) {
      sameNameTownNoAddrCounts.set(ntKey, (sameNameTownNoAddrCounts.get(ntKey) || 0) + 1);
    }
    items[i] = { g, title, town, addr, ntKey };
  }

  // Pass 2: build O(1) lookup maps
  for (let i = 0; i < items.length; i++) {
    const { g, title, town, addr, ntKey } = items[i];
    let ticketKey = title;
    const hasCoords = (typeof g.lat === 'number' && typeof g.lng === 'number');
    const coordsStr = hasCoords ? `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` : '';
    if (addr) {
      ticketKey = `${title} | ${addr}`;
    } else if (hasCoords && (sameNameTownCounts.get(ntKey) || 0) > 1) {
      ticketKey = `${title} | ${coordsStr}`;
    } else if ((sameNameTownNoAddrCounts.get(ntKey) || 0) > 1 && g.id) {
      ticketKey = `${title} | #${g.id}`;
    }

    const addrNorm = addr ? normalizeAddressForCompare(addr, town) : '';
    const displayWithAddr = `${title} • ${formatGardenAddressInline(g, town)}`;

    if (g.id) {
      byId.set(g.id, g);
      metaById.set(g.id, { title, ticketKey, displayWithAddr, addr, addrNorm, coordsStr });
    }
    if (!byTicketKey.has(ticketKey)) byTicketKey.set(ticketKey, g);
    if (!byDisplayWithAddr.has(displayWithAddr)) byDisplayWithAddr.set(displayWithAddr, g);

    const addToMulti = (map, key, val) => {
      let arr = map.get(key);
      if (!arr) { arr = []; map.set(key, arr); }
      arr.push(val);
    };

    if (town) {
      addToMulti(byNameAndTown, title + '::' + town, g);
      if (g.name && g.name !== title) addToMulti(byNameAndTown, g.name + '::' + town, g);
    }
    addToMulti(byName, title, g);
    if (g.name && g.name !== title) addToMulti(byName, g.name, g);
  }

  _perfGardenCache = { byId, byTicketKey, byDisplayWithAddr, byNameAndTown, byName, metaById };
  _perfGardenListRef = gardensList;
  _perfGardenListLen = gardensList.length;
  _perfFindCache.clear();
  _perfTicketCtxCache.clear();
  return _perfGardenCache;
}

function gardenTicketKey(g) {
  if (!g) return '';
  if (g.id) {
    const idx = getGardenLookupIndex();
    const meta = idx.metaById.get(g.id);
    if (meta) return meta.ticketKey;
  }
  const baseTitle = gardenDisplayTitle(g);
  const addr = String(g.address || '').trim();
  if (addr) return `${baseTitle} | ${addr}`;
  return baseTitle;
}

function formatGardenAddressInline(gardenObj, fallbackTown = '', fallbackAddress = '') {
  const rawAddr = String((gardenObj && gardenObj.address) || fallbackAddress || '').trim();
  const addr = rawAddr.startsWith('#') ? '' : rawAddr;
  const town = String((gardenObj && gardenObj.town) || fallbackTown || '').trim();
  const cleanTown = (town && town !== 'כללי' && town !== 'ללא יישוב') ? town : '';
  if (addr) {
    if (addr.startsWith('http://') || addr.startsWith('https://')) {
      return cleanTown ? `${cleanTown} • קישור ניווט` : 'קישור ניווט';
    }
    if (cleanTown && !addr.includes(cleanTown)) {
      return `${addr}, ${cleanTown}`;
    }
    return addr;
  }
  if (gardenObj && typeof gardenObj.lat === 'number' && typeof gardenObj.lng === 'number') {
    const coords = `${gardenObj.lat.toFixed(4)}, ${gardenObj.lng.toFixed(4)}`;
    return cleanTown ? `${cleanTown} • ${coords}` : coords;
  }
  return cleanTown ? `${cleanTown} (ללא כתובת רחוב)` : 'ללא כתובת';
}

function gardenNameWithAddressText(gardenObj, fallbackLabel = '', fallbackTown = '') {
  const parsed = parseTicketKindergartenField(fallbackLabel);
  const town = (gardenObj && gardenObj.town) || fallbackTown || '';
  const name = gardenObj
    ? gardenDisplayTitle(gardenObj)
    : (stripTownSuffix(parsed.name, town) || parsed.name);
  const addrText = formatGardenAddressInline(gardenObj, town, parsed.addressHint);
  if (!name) return addrText;
  return `${name} • ${addrText}`;
}

function gardenAddressBadgeHtml(gardenObj, fallbackTown = '', fallbackAddress = '') {
  const cleanFallbackAddr = String(fallbackAddress || '').trim();
  const hasRealAddress = Boolean(
    (gardenObj && (
      (gardenObj.address && String(gardenObj.address).trim()) ||
      (typeof gardenObj.lat === 'number' && typeof gardenObj.lng === 'number')
    )) ||
    (cleanFallbackAddr && !cleanFallbackAddr.startsWith('#'))
  );
  const addrText = formatGardenAddressInline(gardenObj, fallbackTown, cleanFallbackAddr);
  const cls = hasRealAddress
    ? 'inline-flex items-center text-[11px] font-bold text-sky-800 bg-sky-50 border border-sky-200/80 px-2 py-0.5 rounded-md'
    : 'inline-flex items-center text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-md';
  return `<span class="${cls}">📍 ${escapeHtml(addrText)}</span>`;
}

function normalizeAddressForCompare(addr, town = '') {
  let a = String(addr || '').trim().toLowerCase();
  const t = String(town || '').trim().toLowerCase();
  if (!a || a === 'בבנייה') return '';
  if (t && t !== 'כללי') {
    a = a.replace(new RegExp('[\\s,\\-–—]+' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), '').trim();
  }
  a = a.replace(/\s+/g, ' ').replace(/["״׳']/g, '').trim();
  return a;
}

function findMatchingGardensForMerge(excludeId, candidateName, candidateTown, candidateAddress = '') {
  const cleanName = String(candidateName || '').trim();
  const cleanTown = String(candidateTown || '').trim().replace(/\s+/g, ' ');
  const candAddrNorm = normalizeAddressForCompare(candidateAddress, cleanTown);
  if (!cleanName) return [];

  const isRealTown = (t) => Boolean(t && t !== 'כללי' && t !== 'ללא יישוב');
  const candidateBase = stripTownSuffix(cleanName, cleanTown);
  const candidateDisplay = gardenDisplayTitle({ name: cleanName, town: cleanTown });

  return gardensList.filter(g => {
    if (g.id === excludeId) return false;
    const gTown = String(g.town || '').trim().replace(/\s+/g, ' ');
    const gBase = stripTownSuffix(g.name, gTown);
    const gDisplay = gardenDisplayTitle(g);

    // 1. Town MUST match! Never merge institutions from different towns/cities
    if (isRealTown(cleanTown) || isRealTown(gTown)) {
      if (gTown !== cleanTown) return false;
    }

    // 2. Name must match
    const nameMatches = (gDisplay === candidateDisplay) ||
      (g.name.trim() === cleanName) ||
      (Boolean(gBase && candidateBase && gBase === candidateBase));

    if (!nameMatches) return false;

    // 3. Strict address check:
    // - Never merge two different addresses
    // - Never merge an institution WITH an address with one WITHOUT an address
    // - If town is generic/empty, require an exact identical non-empty address
    const gAddrNorm = normalizeAddressForCompare(g.address, gTown);
    if (!isRealTown(cleanTown) && !isRealTown(gTown)) {
      if (!candAddrNorm || !gAddrNorm || candAddrNorm !== gAddrNorm) return false;
    } else {
      if (candAddrNorm !== gAddrNorm) return false;
    }

    return true;
  });
}

function findGardenRecord(kindergartenLabel, fallbackTown = '') {
  const clean = String(kindergartenLabel || '').trim();
  const cleanTown = String(fallbackTown || '').trim();
  if (!clean) return null;

  const idx = getGardenLookupIndex();
  const cacheKey = clean + '||' + cleanTown;
  if (_perfFindCache.has(cacheKey)) {
    return _perfFindCache.get(cacheKey);
  }

  let found = null;
  const { name: parsedName, addressHint } = parseTicketKindergartenField(clean);
  const baseName = parsedName || clean;

  // 0. Exact ID hint (e.g. "שם מוסד | #g-123")
  if (addressHint && addressHint.startsWith('#')) {
    found = idx.byId.get(addressHint.slice(1)) || null;
  }

  const isRealTown = (t) => Boolean(t && t !== 'כללי' && t !== 'ללא יישוב');
  const townCompatible = (g) => {
    if (!g) return false;
    if (!isRealTown(cleanTown) || !isRealTown(g.town)) return true;
    return String(g.town || '').trim() === cleanTown;
  };

  // 1. Exact full ticket key or display-with-address match (O(1))
  if (!found) {
    const exactCand = idx.byTicketKey.get(clean) || idx.byDisplayWithAddr.get(clean) || null;
    if (exactCand && (addressHint || townCompatible(exactCand))) {
      found = exactCand;
    }
  }

  // 2. Match by name + address hint using indexed buckets (fast!)
  if (!found && addressHint) {
    const hintNorm = normalizeAddressForCompare(addressHint, cleanTown);
    const checkCandidate = (g) => {
      const m = idx.metaById.get(g.id);
      if (!m) return false;
      if (m.addr) {
        if (m.addr === addressHint) return true;
        if (hintNorm && m.addrNorm && m.addrNorm === hintNorm) return true;
      }
      if (m.coordsStr && m.coordsStr === addressHint) return true;
      return false;
    };

    const townCandidates = cleanTown ? (idx.byNameAndTown.get(baseName + '::' + cleanTown) || null) : null;
    if (townCandidates) {
      found = townCandidates.find(checkCandidate) || null;
    }
    if (!found) {
      const nameCandidates = idx.byName.get(baseName) || null;
      if (nameCandidates) {
        if (cleanTown) {
          found = nameCandidates.find(g => g.town === cleanTown && checkCandidate(g)) || null;
        }
        if (!found) {
          found = nameCandidates.find(checkCandidate) || null;
        }
      }
    }
    if (!found) {
      // Fallback if baseName still contains a town suffix
      for (let i = 0; i < gardensList.length; i++) {
        const g = gardensList[i];
        const m = idx.metaById.get(g.id);
        if (!m) continue;
        if (stripTownSuffix(baseName, g.town) === m.title && checkCandidate(g)) {
          if (!cleanTown || g.town === cleanTown) { found = g; break; }
          if (!found) found = g;
        }
      }
    }
  }

  // 3. Fallback for legacy tickets saved without "| address"
  if (!found && isRealTown(cleanTown)) {
    const list = idx.byNameAndTown.get(baseName + '::' + cleanTown);
    if (list && list.length) found = list[0];
  }
  if (!found && !isRealTown(cleanTown)) {
    const list = idx.byName.get(baseName);
    if (list && list.length) found = list[0];
  }
  if (!found) {
    const stripped = cleanTown ? stripTownSuffix(baseName, cleanTown) : '';
    if (stripped && stripped !== baseName) {
      const list = isRealTown(cleanTown)
        ? idx.byNameAndTown.get(stripped + '::' + cleanTown)
        : idx.byName.get(stripped);
      if (list && list.length) found = list[0];
    }
  }
  if (!found) {
    found = gardensList.find(g => g.name && baseName.startsWith(g.name) && (!cleanTown || g.town === cleanTown)) || null;
  }

  _perfFindCache.set(cacheKey, found);
  return found;
}

function resolveTicketContext(t) {
  getGardenLookupIndex();
  const k = String((t && t.kindergarten) || '');
  const tw = String((t && t.town) || '');
  const cacheKey = k + '||' + tw;
  const cached = _perfTicketCtxCache.get(cacheKey);
  if (cached) return cached;

  const g = findGardenRecord(k, tw);
  const parsed = parseTicketKindergartenField(k);
  const town = (g && g.town) || tw || extractTownFromGarden(k) || 'ללא יישוב';
  const region = (g && g.region) || inferRegionFromTown(town);
  const address = (g && g.address) || (parsed.addressHint && !parsed.addressHint.startsWith('#') ? parsed.addressHint : '');
  const lat = (g && g.lat) || null;
  const lng = (g && g.lng) || null;
  const displayName = g ? gardenDisplayTitle(g) : (stripTownSuffix(parsed.name, town) || parsed.name || k.trim());
  const res = { garden: g, town, region, address, lat, lng, displayName };
  _perfTicketCtxCache.set(cacheKey, res);
  return res;
}

function extractTownFromGarden(name) {
  const parsed = parseTicketKindergartenField(name);
  return extractTownFromGardenLabel(parsed.name, parsed.addressHint) || 'כללי';
}

function formatHebrewDateShort(isoStr) {
  if (window.I18n && window.I18n.isEn && window.I18n.isEn()) {
    return window.I18n.formatRelativeDate(isoStr);
  }
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const diffDays = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
  let rel = '';
  if (diffDays <= 0) rel = 'היום';
  else if (diffDays === 1) rel = 'אתמול';
  else rel = `לפני ${diffDays} ימים`;
  return `${day}/${month}/${year} (${rel})`;
}

function getClosedTicketsIndex() {
  getGardenLookupIndex();
  if (_perfClosedIndex && _perfClosedTicketsRef === tickets && _perfClosedTicketsLen === tickets.length) {
    return _perfClosedIndex;
  }
  const byGardenId = new Map();
  const byLabel = new Map();
  const add = (map, key, item) => {
    if (!key) return;
    let arr = map.get(key);
    if (!arr) { arr = []; map.set(key, arr); }
    arr.push(item);
  };

  for (let i = 0; i < tickets.length; i++) {
    const t = tickets[i];
    if (t.status !== 'טופלה') continue;
    const ctx = resolveTicketContext(t);
    if (ctx.garden && ctx.garden.id) {
      add(byGardenId, ctx.garden.id, t);
    } else {
      add(byLabel, t.kindergarten, t);
      if (ctx.displayName && ctx.displayName !== t.kindergarten) {
        add(byLabel, ctx.displayName, t);
      }
    }
  }

  const sortNewest = (arr) => arr.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  byGardenId.forEach(sortNewest);
  byLabel.forEach(sortNewest);

  _perfClosedIndex = { byGardenId, byLabel };
  _perfClosedTicketsRef = tickets;
  _perfClosedTicketsLen = tickets.length;
  return _perfClosedIndex;
}

function getLastMaintenanceInfoForGarden(gardenObj, fallbackLabel) {
  const closedIdx = getClosedTicketsIndex();
  let closed = [];
  if (gardenObj && gardenObj.id) {
    closed = closedIdx.byGardenId.get(gardenObj.id) || [];
  } else {
    closed = closedIdx.byLabel.get(fallbackLabel) || [];
  }

  if (closed.length) {
    const latest = closed[0];
    const dateStr = formatHebrewDateShort(latest.created_at);
    return {
      hasHistory: true,
      closedTickets: closed,
      label: dateStr ? `טיפול אחרון: ${dateStr} • ${latest.title}` : `טיפול אחרון: ${latest.title}`
    };
  }
  return {
    hasHistory: false,
    closedTickets: [],
    label: `טרם תועדו פעולות קודמות ב${moLbl('siteShort', 'יעד')} זה`
  };
}

function buildNavigationInfo(gardenObj, fallbackLabel, fallbackTown) {
  const town = (gardenObj && gardenObj.town) || fallbackTown || extractTownFromGardenLabel(fallbackLabel);
  const addr = (gardenObj && gardenObj.address) || '';
  const lat = gardenObj && gardenObj.lat;
  const lng = gardenObj && gardenObj.lng;

  if (typeof lat === 'number' && typeof lng === 'number') {
    return {
      hasExact: true,
      label: `📍 נ.צ. GPS שמורות (${lat.toFixed(5)}, ${lng.toFixed(5)})${addr ? ' • ' + addr : ''}`,
      wazeUrl: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    };
  }

  if (addr) {
    const coordMatch = addr.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (coordMatch) {
      return {
        hasExact: true,
        label: `📍 נ.צ. GPS: ${coordMatch[1]}, ${coordMatch[2]}`,
        wazeUrl: `https://waze.com/ul?ll=${coordMatch[1]},${coordMatch[2]}&navigate=yes`,
        mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${coordMatch[1]},${coordMatch[2]}`
      };
    }
    if (addr.startsWith('http://') || addr.startsWith('https://')) {
      return {
        hasExact: true,
        label: `🔗 קישור ניווט שמור`,
        wazeUrl: addr,
        mapsUrl: addr
      };
    }
    const fullAddr = (town && !addr.includes(town)) ? `${addr}, ${town}` : addr;
    return {
      hasExact: true,
      label: `📌 ${fullAddr}`,
      wazeUrl: `https://waze.com/ul?q=${encodeURIComponent(fullAddr)}&navigate=yes`,
      mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddr)}`
    };
  }

  const hasHeChars = /[\u0590-\u05FF]/.test(`${fallbackLabel || ''} ${town || ''}`);
  const countryHint = hasHeChars ? 'ישראל' : (isEnUi() ? '' : 'ישראל');
  const fallbackQuery = [fallbackLabel, town, countryHint].filter(Boolean).join(', ');
  return {
    hasExact: false,
    label: `⚠️ לא הוגדרה כתובת / GPS ל${moLbl('siteShort', 'יעד')} זה`,
    wazeUrl: `https://waze.com/ul?q=${encodeURIComponent(fallbackQuery)}&navigate=yes`,
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`
  };
}

function isAnyModalOpen() {
  const modalIds = ['newTicketModal', 'workModal', 'directoryModal', 'sqlModal', 'addressModal', 'shoppingModal', 'shoppingRouteModal', 'shopNoTicketPromptModal', 'shoppingLinkTicketModal', 'pinUnlockModal', 'changePinModal', 'whatsappHubModal', 'reportScannerModal', 'installHelpModal', 'transferTicketModal', 'waMultiReportModal', 'appMenuModal', 'dailyRouteModal', 'myInstitutionsModal', 'teacherTicketUpdateModal', 'completionCardModal', 'backupRestoreModal', 'upcomingScheduleModal', 'schedulePinModal', 'customIndustryModal'];
  return modalIds.some(id => {
    const el = document.getElementById(id);
    return el && !el.classList.contains('hidden');
  });
}

function isGeocodeBatchActive() {
  return Boolean((typeof adminMapGeocodeRunning !== 'undefined' && adminMapGeocodeRunning) || _bgGeocodeActive);
}

function requestBackgroundSync() {
  if (undoCommitTimeout || isAnyModalOpen() || isGeocodeBatchActive()) {
    pendingBackgroundSync = true;
    return;
  }
  pendingBackgroundSync = false;
  syncFromCloud(false);
}

function flushPendingSyncIfIdle() {
  if (pendingBackgroundSync && !undoCommitTimeout && !isAnyModalOpen() && !isGeocodeBatchActive()) {
    pendingBackgroundSync = false;
    syncFromCloud(false);
  }
}

// ==================== OFFLINE SYNC QUEUE (OUTBOX) ====================
function enqueueOfflineOp(op) {
  if (!hasCloudBackend()) {
    saveLocalCache();
    updateOfflineQueueBanner();
    return;
  }
  offlineOutbox = offlineOutbox.filter(item => {
    if (item.type === op.type && item.key === op.key) return false;
    if (op.type === 'upsert_ticket' && item.type === 'delete_ticket' && item.key === op.key) return false;
    if (op.type === 'delete_ticket' && item.type === 'upsert_ticket' && item.key === op.key) return false;
    return true;
  });
  offlineOutbox.push({ ...op, queuedAt: new Date().toISOString() });
  saveLocalCache();
  updateOfflineQueueBanner();
}

function updateOfflineQueueBanner() {
  const banner = document.getElementById('offlineQueueBanner');
  const countEl = document.getElementById('offlineQueueCount');
  if (!banner || !countEl) return;
  if (hasCloudBackend() && offlineOutbox.length > 0) {
    countEl.textContent = String(offlineOutbox.length);
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
}

function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(',');
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function uploadPhotoToCloudStorage(dataUrl, ticketId, slot) {
  if (!hasCloudBackend() || !dataUrl || !String(dataUrl).startsWith('data:image/')) return dataUrl;
  try {
    const blob = dataUrlToBlob(dataUrl);
    const orgId = getCurrentOrgId();
    const safeId = String(ticketId || 'tk').replace(/[^A-Za-z0-9_-]/g, '');
    const uniq = Math.random().toString(36).slice(2, 6);
    const filePath = `${orgId}/tickets/${safeId}/${slot}-${Date.now()}-${uniq}.jpg`;
    const { error } = await sb.storage
      .from('org-assets')
      .upload(filePath, blob, { contentType: 'image/jpeg', upsert: true });
    if (error) return dataUrl;
    const pub = sb.storage.from('org-assets').getPublicUrl(filePath);
    if (pub && pub.data && pub.data.publicUrl) {
      return pub.data.publicUrl;
    }
  } catch (e) {}
  return dataUrl;
}

async function uploadPhotoFieldToCloudStorage(rawField, ticketId, slotPrefix) {
  const list = parsePhotoList(rawField);
  if (!list.length) return { value: '', changed: false };
  let changed = false;
  const uploaded = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (String(item).startsWith('data:image/')) {
      const url = await uploadPhotoToCloudStorage(item, ticketId, `${slotPrefix}-${i + 1}`);
      if (url !== item) changed = true;
      uploaded.push(url);
    } else {
      uploaded.push(item);
    }
  }
  const serialized = serializePhotoList(uploaded);
  return { value: serialized, changed: changed || serialized !== String(rawField || '') };
}

async function flushOfflineOutbox() {
  if (!offlineOutbox.length) return true;
  if (!hasCloudBackend()) {
    offlineOutbox = [];
    saveLocalCache();
    updateOfflineQueueBanner();
    return true;
  }
  const orgId = getCurrentOrgId();
  const remaining = [];
  let hadError = false;

  for (const op of offlineOutbox) {
    try {
      if (op.type === 'upsert_ticket') {
        const payload = { ...op.payload };
        let replacedLocalPhoto = false;

        if (payload.photo_before) {
          const resBefore = await uploadPhotoFieldToCloudStorage(payload.photo_before, payload.id, 'before');
          if (resBefore.changed) {
            payload.photo_before = resBefore.value;
            replacedLocalPhoto = true;
          }
        }
        if (payload.photo_after) {
          const resAfter = await uploadPhotoFieldToCloudStorage(payload.photo_after, payload.id, 'after');
          if (resAfter.changed) {
            payload.photo_after = resAfter.value;
            replacedLocalPhoto = true;
          }
        }

        const { error } = await sb.from('tickets').upsert({ ...payload, organization_id: orgId }, { onConflict: 'organization_id,id' });
        if (error) {
          if (String(error.message || '').includes('MO_SUBSCRIPTION_EXPIRED')) {
            if (window.BillingEngine && window.BillingEngine.handleServerExpiredError) {
              window.BillingEngine.handleServerExpiredError();
            }
            remaining.push({ ...op, payload });
            hadError = true;
            continue;
          }
          remaining.push({ ...op, payload });
          hadError = true;
        } else if (replacedLocalPhoto) {
          const tIdx = tickets.findIndex(x => x.id === payload.id);
          if (tIdx >= 0) {
            tickets[tIdx] = {
              ...tickets[tIdx],
              photo_before: payload.photo_before,
              photo_after: payload.photo_after
            };
          }
        }
      } else if (op.type === 'upsert_tickets_batch' && Array.isArray(op.payload)) {
        const preparedBatch = [];
        const replacedIds = new Map();
        for (const rawRow of op.payload) {
          const row = { ...rawRow };
          let changed = false;
          if (row.photo_before) {
            const resBefore = await uploadPhotoFieldToCloudStorage(row.photo_before, row.id, 'before');
            if (resBefore.changed) changed = true;
            row.photo_before = resBefore.value;
          }
          if (row.photo_after) {
            const resAfter = await uploadPhotoFieldToCloudStorage(row.photo_after, row.id, 'after');
            if (resAfter.changed) changed = true;
            row.photo_after = resAfter.value;
          }
          if (changed) replacedIds.set(row.id, { pb: row.photo_before, pa: row.photo_after });
          preparedBatch.push(row);
        }
        const CHUNK_SIZE = 30;
        const failedRows = [];
        for (let c = 0; c < preparedBatch.length; c += CHUNK_SIZE) {
          const chunk = preparedBatch.slice(c, c + CHUNK_SIZE);
          const { error } = await sb.from('tickets').upsert(chunk.map(r => ({ ...r, organization_id: orgId })), { onConflict: 'organization_id,id' });
          if (error) {
            if (String(error.message || '').includes('MO_SUBSCRIPTION_EXPIRED')) {
              if (window.BillingEngine && window.BillingEngine.handleServerExpiredError) {
                window.BillingEngine.handleServerExpiredError();
              }
              failedRows.push(...preparedBatch.slice(c));
              hadError = true;
              break;
            }
            failedRows.push(...chunk);
            hadError = true;
          } else {
            chunk.forEach(r => {
              const rep = replacedIds.get(r.id);
              if (rep) {
                const tIdx = tickets.findIndex(x => x.id === r.id);
                if (tIdx >= 0) {
                  tickets[tIdx] = { ...tickets[tIdx], photo_before: rep.pb, photo_after: rep.pa };
                }
              }
            });
          }
        }
        if (failedRows.length) {
          remaining.push({ ...op, payload: failedRows });
        }
      } else if (op.type === 'delete_ticket') {
        const { error } = await sb.from('tickets').delete().eq('organization_id', orgId).eq('id', op.key);
        if (error) {
          remaining.push(op);
          hadError = true;
        }
      } else if (op.type === 'upsert_directory') {
        let dirPayload = op.payload;
        if (op.key === 'ticket_meta' && Array.isArray(dirPayload)) {
          let metaReplaced = false;
          const clonedPayload = JSON.parse(JSON.stringify(dirPayload));
          for (const row of clonedPayload) {
            if (row && row.key === 'ticket_meta' && row.value && typeof row.value === 'object') {
              for (const tId of Object.keys(row.value)) {
                const entry = row.value[tId];
                if (entry && Array.isArray(entry.bm_updates)) {
                  for (let uIdx = 0; uIdx < entry.bm_updates.length; uIdx++) {
                    const upd = entry.bm_updates[uIdx];
                    if (upd && upd.photo) {
                      const resBm = await uploadPhotoFieldToCloudStorage(upd.photo, tId, 'bm-' + uIdx);
                      if (resBm.changed) {
                        upd.photo = resBm.value;
                        metaReplaced = true;
                        if (ticketMetaMap[tId] && Array.isArray(ticketMetaMap[tId].bm_updates) && ticketMetaMap[tId].bm_updates[uIdx]) {
                          ticketMetaMap[tId].bm_updates[uIdx].photo = resBm.value;
                        }
                      }
                    }
                  }
                }
              }
            }
          }
          if (metaReplaced) dirPayload = clonedPayload;
        }
        const scopedDirPayload = (Array.isArray(dirPayload) ? dirPayload : [dirPayload]).map(r => ({ ...r, organization_id: orgId }));
        const { error } = await sb.from('app_config').upsert(scopedDirPayload, { onConflict: 'organization_id,key' });
        if (error) {
          remaining.push({ ...op, payload: dirPayload });
          hadError = true;
        }
      }
    } catch (e) {
      remaining.push(op);
      hadError = true;
    }
  }

  offlineOutbox = remaining;
  saveLocalCache();
  updateOfflineQueueBanner();
  return !hadError;
}

let lastCloudSyncTimeIso = '';
let currentCloudSyncState = 'syncing';

function setSyncState(state, detailMsg = '') {
  currentCloudSyncState = state;
  const dot = document.getElementById('syncDot');
  const txt = document.getElementById('syncText');
  const banner = document.getElementById('cloudWarningBanner');
  const modalStatus = document.getElementById('sqlModalStatusText');

  if (offlineOutbox.length > 0 && state !== 'syncing') {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-rose-400 animate-ping';
    if (txt) txt.textContent = isEnUi() ? `Sync Queue (${offlineOutbox.length})` : `תור סנכרון (${offlineOutbox.length})`;
    renderCloudStatusModal();
    return;
  }

  if (state === 'local') {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-sky-300';
    if (txt) txt.textContent = isEnUi() ? 'Saved on Device' : 'שמור במכשיר';
    if (banner) banner.classList.add('hidden');
    if (modalStatus) modalStatus.textContent = '💾 ' + (detailMsg || (isEnUi() ? 'Local mode active — data saved on this device' : 'מצב מקומי פעיל — הנתונים שמורים במכשיר זה'));
  } else if (state === 'online') {
    lastCloudSyncTimeIso = new Date().toISOString();
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-400';
    if (txt) txt.textContent = isEnUi() ? 'Cloud Synced' : 'מסונכרן אונליין';
    if (banner) banner.classList.add('hidden');
    if (modalStatus) modalStatus.textContent = isEnUi() ? '✅ Connected & synced in real time' : '✅ מחובר ומסונכרן בזמן אמת';
  } else if (state === 'syncing') {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-300 animate-ping';
    if (txt) txt.textContent = isEnUi() ? 'Syncing...' : 'מסנכרן...';
  } else if (state === 'sql_needed') {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-400';
    if (txt) txt.textContent = isEnUi() ? 'Offline' : 'אופליין';
    if (banner) banner.classList.remove('hidden');
    const cleanMsg = detailMsg || (isEnUi() ? 'Temporary cloud connection issue — changes are saved locally.' : 'בעיית תקשורת זמנית עם הענן — השינויים שמורים במכשיר.');
    const warnEl = document.getElementById('cloudWarningMsg');
    if (warnEl) warnEl.textContent = cleanMsg;
    if (modalStatus) modalStatus.textContent = '⚠️ ' + cleanMsg;
  } else {
    if (dot) dot.className = 'w-2 h-2 rounded-full bg-rose-400';
    if (txt) txt.textContent = isEnUi() ? 'Offline' : 'אופליין';
    if (detailMsg && modalStatus) modalStatus.textContent = '📡 ' + detailMsg;
  }
  renderCloudStatusModal();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const HEBREW_SEARCH_GENERIC_TOKENS = new Set([
  'גנ', 'גני', 'גנימ', 'בגנ', 'לגנ', 'מגנ',
  'מעונ', 'מעונו', 'במעונ', 'מוסד', 'מוסדות',
  'בית', 'ספר', 'ביהס', 'ביס', 'תת'
]);

function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF\u00AD]/g, '')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/["'״׳`´\u2018-\u201F.]/g, '')
    .replace(/[-–—_,|/\\()•:;\[\]{}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHebrewFinals(str) {
  return String(str || '')
    .replace(/ך/g, 'כ')
    .replace(/ם/g, 'מ')
    .replace(/ן/g, 'נ')
    .replace(/ף/g, 'פ')
    .replace(/ץ/g, 'צ');
}

function getHebrewTokenVariants(tok) {
  const out = [];
  const add = (v) => { if (v && !out.includes(v)) out.push(v); };
  add(tok);

  // Strip leading Hebrew prefixes (ה/ב/ל/מ/ו) only when the remaining stem has >= 3 letters
  if (tok.length >= 4 && /^[הבלמו]/.test(tok)) {
    const stripped = tok.slice(1);
    add(stripped);
    if (stripped.length >= 4 && stripped[0] === 'ה') {
      add(stripped.slice(1));
    }
  }

  // Strip Hebrew plural endings (ים / ות) only when stem has >= 3 letters (e.g. "ארזים" -> "ארז")
  const snapshot = out.slice();
  snapshot.forEach(b => {
    if (b.length >= 5 && (b.endsWith('ימ') || b.endsWith('ות'))) {
      add(b.slice(0, -2));
    }
  });

  return out;
}

function matchesSmartSearch(haystack, rawQuery) {
  const qNorm = normalizeSearchText(rawQuery);
  if (!qNorm) return true;
  const hNorm = normalizeSearchText(haystack);
  if (!hNorm) return false;

  if (hNorm.includes(qNorm)) return true;

  const hFin = normalizeHebrewFinals(hNorm);
  const qFin = normalizeHebrewFinals(qNorm);
  if (hFin.includes(qFin)) return true;

  const hWords = hFin.split(' ').filter(Boolean);
  const hPrefixedStems = [];
  for (let i = 0; i < hWords.length; i++) {
    const w = hWords[i];
    hPrefixedStems.push(w);
    if (w.length >= 4 && /^[הבלמו]/.test(w)) {
      hPrefixedStems.push(w.slice(1));
      if (w.length >= 5 && w[1] === 'ה') {
        hPrefixedStems.push(w.slice(2));
      }
    }
  }

  const tokenMatches = (tok) => {
    if (!tok) return false;
    // Short 1-2 char tokens (like "נס" in "נס ציונה"): must match the START of an actual word
    if (tok.length <= 2) {
      return hWords.some(hw => hw.startsWith(tok));
    }
    const vars = getHebrewTokenVariants(tok);
    for (let i = 0; i < vars.length; i++) {
      const v = vars[i];
      if (!v) continue;
      if (hPrefixedStems.some(hw => hw.startsWith(v))) return true;
      // Match plural stem equality (e.g., query "ארזים" matches saved "ארז")
      if (v.length >= 3 && hWords.some(hw => hw === v)) return true;
    }
    return false;
  };

  const tokens = qFin.split(' ').filter(Boolean);
  const allMatch = (tokList) => tokList.length > 0 && tokList.every(tokenMatches);

  if (allMatch(tokens)) return true;

  // Allow queries like "גן משי" / "גן ארזים" to match an institution saved as "משי" / "ארז"
  const coreTokens = tokens.filter(t => !HEBREW_SEARCH_GENERIC_TOKENS.has(t));
  if (coreTokens.length > 0 && coreTokens.length < tokens.length && allMatch(coreTokens)) {
    return true;
  }

  return false;
}

// Returns ALL gardens in directory (with or without addresses/towns) PLUS any institutions appearing on tickets
function getAllSearchableGardens() {
  const result = [...gardensList];
  const seenKeys = new Set();

  gardensList.forEach(g => {
    const disp = normalizeHebrewFinals(normalizeSearchText(gardenDisplayTitle(g)));
    const town = normalizeHebrewFinals(normalizeSearchText(g.town || ''));
    const addr = normalizeHebrewFinals(normalizeSearchText(g.address || ''));
    seenKeys.add(`${disp}::${town}::${addr}`);
    if (!addr) seenKeys.add(`${disp}::${town}::`);
  });

  tickets.forEach(t => {
    const ctx = resolveTicketContext(t);
    if (ctx.garden) return;
    const rawDisp = String(ctx.displayName || t.kindergarten || '').trim();
    if (!rawDisp) return;
    const tTown = String(ctx.town || t.town || 'כללי').trim();
    const tAddr = String(ctx.address || '').trim();
    const key = `${normalizeHebrewFinals(normalizeSearchText(rawDisp))}::${normalizeHebrewFinals(normalizeSearchText(tTown))}::${normalizeHebrewFinals(normalizeSearchText(tAddr))}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    result.push({
      id: 'tk:' + encodeURIComponent(`${rawDisp}||${tTown}||${tAddr}`).slice(0, 60),
      name: rawDisp,
      town: tTown,
      region: ctx.region || inferRegionFromTown(tTown) || regionsList[0] || getDefaultRegionName(),
      address: tAddr,
      lat: null,
      lng: null,
      _fromTicket: true,
      _rawKindergarten: t.kindergarten || rawDisp
    });
  });

  return result;
}

function getAllRegions() {
  const set = new Set(regionsList);
  gardensList.forEach(g => { if (g.region) set.add(g.region); });
  areaManagersList.forEach(m => { if (m.region && m.region !== 'ALL') set.add(m.region); });
  return Array.from(set);
}

function getTownsForRegion(regionFilter = 'ALL') {
  const set = new Set();
  gardensList.forEach(g => {
    if (regionFilter === 'ALL' || g.region === regionFilter) {
      if (g.town) set.add(g.town);
    }
  });
  tickets.forEach(tk => {
    const ctx = resolveTicketContext(tk);
    if (regionFilter === 'ALL' || ctx.region === regionFilter) {
      if (ctx.town) set.add(ctx.town);
    }
  });
  return Array.from(set);
}

function loadLocalCache() {
  loadTeamLeadAlertConfig();
  const seedRegs = getSeedRegionsFromFile();
  regionsList = seedRegs.length ? seedRegs : [...DEFAULT_REGIONS];
  gardensList = getSeedInstitutionsFromFile();
  if (Array.isArray(window.PERACH_SEED_MANAGERS) && window.PERACH_SEED_MANAGERS.length) {
    areaManagersList = window.PERACH_SEED_MANAGERS.map(normalizeManager);
  }
  if (Array.isArray(window.PERACH_SEED_STAFF) && window.PERACH_SEED_STAFF.length) {
    staffList = [...window.PERACH_SEED_STAFF];
  }
  loadGardensHistoryLocal();
  loadDeletedTicketsTrashLocal();
  loadUpcomingScheduleLocal();
  try { const savedTech = orgStorageGet(STORAGE_KEY_MY_TECH_NAME); if (savedTech) selectedTechView = String(savedTech).trim() || 'ALL'; } catch (e) {}

  try {
    const ob = orgStorageGet(STORAGE_KEY_OUTBOX);
    if (ob) {
      const parsed = JSON.parse(ob);
      if (Array.isArray(parsed)) offlineOutbox = parsed;
    }
  } catch (e) {}

  try {
    const r = orgStorageGet(STORAGE_KEY_REGIONS);
    if (r) {
      const parsed = JSON.parse(r);
      if (Array.isArray(parsed)) regionsList = parsed;
    }
  } catch (e) {}

  try {
    const m = orgStorageGet(STORAGE_KEY_MANAGERS);
    if (m) {
      const parsed = JSON.parse(m);
      if (Array.isArray(parsed) && parsed.length) areaManagersList = parsed.map(normalizeManager);
    }
  } catch (e) {}

  try {
    const s = orgStorageGet(STORAGE_KEY_STAFF);
    if (s) {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.length) staffList = parsed;
    }
  } catch (e) {}

  try {
    const g = orgStorageGet(STORAGE_KEY_GARDENS);
    if (g !== null) {
      const parsed = JSON.parse(g);
      if (Array.isArray(parsed)) gardensList = parsed.map((item, i) => normalizeGarden(item, i));
    }
  } catch (e) {}

  try {
    const cached = orgStorageGet(STORAGE_KEY_TICKETS);
    if (cached !== null) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) tickets = parsed;
    }
  } catch (e) {}

  try {
    const tm = orgStorageGet(STORAGE_KEY_TICKET_META);
    if (tm) {
      const parsed = JSON.parse(tm);
      if (parsed && typeof parsed === 'object') ticketMetaMap = parsed;
    }
  } catch (e) {}

  loadHomeRegionState();
  loadMyManagerState();
  migrateLegacyTeamLeadPhoneToManagers();
  loadMyInstitutionsState();
  loadDailyRouteState();
  loadMaterialsDictionaryState();
  loadCustomMaterialsLocal();
  loadShoppingItemsState();
  if (!hasCloudBackend()) archiveLoaded = true;
  invalidatePerfCaches();
}

function saveLocalCache() {
  const safeSet = (k, v) => { try { orgStorageSet(k, v); } catch (e) {} };
  safeSet(STORAGE_KEY_REGIONS, JSON.stringify(regionsList));
  safeSet(STORAGE_KEY_MANAGERS, JSON.stringify(areaManagersList));
  safeSet(STORAGE_KEY_STAFF, JSON.stringify(staffList));
  safeSet(STORAGE_KEY_GARDENS, JSON.stringify(gardensList));
  safeSet(STORAGE_KEY_TICKET_META, JSON.stringify(ticketMetaMap));
  safeSet(STORAGE_KEY_MATERIALS_DICT, JSON.stringify(materialsDictionary));
  safeSet(STORAGE_KEY_CUSTOM_MATERIALS, JSON.stringify(customMaterialsList));
  safeSet(STORAGE_KEY_SHOPPING_ITEMS, JSON.stringify(shoppingItems));
  saveDeletedTicketsTrashLocal();
  saveUpcomingScheduleLocal();
  safeSet(STORAGE_KEY_OUTBOX, JSON.stringify(offlineOutbox));
  safeSet(STORAGE_KEY_MANAGER_PIN, currentManagerPin);
  safeSet(STORAGE_KEY_TEACHER_PIN, currentTeacherPin);
  safeSet(STORAGE_KEY_TECH_PIN, currentTechPin);
  safeSet(STORAGE_KEY_SCHEDULE_PIN, currentSchedulePin);
  try {
    orgStorageSet(STORAGE_KEY_TICKETS, JSON.stringify(tickets));
  } catch (e) {
    // Quota fallback: cache active tickets without heavy inline base64 images
    const lightTickets = tickets
      .filter(t => t.status !== 'טופלה')
      .map(t => ({
        ...t,
        photo_before: stripInlinePhotosFromField(t.photo_before),
        photo_after: stripInlinePhotosFromField(t.photo_after)
      }));
    safeSet(STORAGE_KEY_TICKETS, JSON.stringify(lightTickets));
  }
}


// ==================== REGIONAL URGENT TICKET ALERTS (PER AREA MANAGER) ====================
const STORAGE_KEY_TEAM_LEAD_ALERT = 'mo_team_lead_alert_v1';
const SEEN_URGENT_TICKETS_KEY = 'mo_seen_urgent_v1';
let teamLeadAlertConfig = { name: 'מנהל', phone: '' };
let notifiedUrgentIds = new Set();

function loadTeamLeadAlertConfig() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_TEAM_LEAD_ALERT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        teamLeadAlertConfig = {
          name: String(parsed.name || 'מנהל').trim(),
          phone: String(parsed.phone || '').trim()
        };
      }
    }
    const seenRaw = orgSessionGet(SEEN_URGENT_TICKETS_KEY);
    if (seenRaw) {
      const arr = JSON.parse(seenRaw);
      if (Array.isArray(arr)) notifiedUrgentIds = new Set(arr);
    }
  } catch (e) {}
}

function migrateLegacyTeamLeadPhoneToManagers() {
  if (!teamLeadAlertConfig || !teamLeadAlertConfig.phone || !Array.isArray(areaManagersList)) return;
  const targetName = String(teamLeadAlertConfig.name || '').trim();
  if (!targetName) return;
  const match = areaManagersList.find(m => m.name === targetName && !m.phone);
  if (match) {
    match.phone = teamLeadAlertConfig.phone;
  }
}

function loadMyManagerState() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_MY_MANAGER_ID);
    if (raw) myManagerId = String(raw).trim();
  } catch (e) {}
}

function saveMyManagerState() {
  try {
    if (myManagerId) orgStorageSet(STORAGE_KEY_MY_MANAGER_ID, myManagerId);
    else orgStorageRemove(STORAGE_KEY_MY_MANAGER_ID);
  } catch (e) {}
}

function setMyManagerId(mgrId) {
  myManagerId = String(mgrId || '').trim();
  saveMyManagerState();

  if (myManagerId && myManagerId !== 'ALL') {
    const mgr = areaManagersList.find(m => m.id === myManagerId);
    if (mgr) {
      selectedManagerView = mgr.id;
      if (mgr.region && mgr.region !== 'ALL') {
        homeRegion = mgr.region;
        homeRegionOnly = true;
        saveHomeRegionState();
      }
    }
  }

  syncDirectoryControls();
  renderAll();
}

function getDeviceAlertScope() {
  if (myManagerId === 'ALL') {
    return { mode: 'all', region: 'ALL', manager: null, label: 'כל הארץ (כל האזורים)' };
  }
  if (myManagerId) {
    const mgr = areaManagersList.find(m => m.id === myManagerId);
    if (mgr) {
      const reg = mgr.region || 'ALL';
      return {
        mode: 'manager',
        region: reg,
        manager: mgr,
        label: reg === 'ALL'
          ? `${mgr.name} — ארצי (כל האזורים)`
          : `${mgr.name} — אזור ${reg} בלבד`
      };
    }
  }
  if (homeRegion) {
    return {
      mode: 'home_region',
      region: homeRegion,
      manager: getManagersForRegion(homeRegion)[0] || null,
      label: `אזור הבית: ${homeRegion} בלבד`
    };
  }
  return { mode: 'all', region: 'ALL', manager: null, label: 'כל הארץ (בחר מנהל או אזור בית כדי לסנן)' };
}

function shouldCurrentDeviceReceiveUrgentAlert(ticketRegion) {
  if (editMode === 'teacher') return false;
  const scope = getDeviceAlertScope();
  if (scope.region === 'ALL') return true;
  return Boolean(ticketRegion && scope.region === ticketRegion);
}

function syncMyDeviceManagerSelectors() {
  const optsHtml =
    `<option value="">${isEnUi() ? '🏠 Auto (Home Region)' : '🏠 אוטומטי (אזור הבית)'}${homeRegion ? ' • ' + escapeHtml(homeRegion) : ''}</option>` +
    areaManagersList.map(m => {
      const regTxt = m.region === 'ALL' ? 'ארצי - כל האזורים' : `אזור ${m.region}`;
      return `<option value="${escapeAttr(m.id)}">👔 ${escapeHtml(m.name)} (${escapeHtml(regTxt)})</option>`;
    }).join('') +
    `<option value="ALL">🌍 כל הארץ (קבל התראות מכל האזורים)</option>`;

  const validVal = (myManagerId === 'ALL' || areaManagersList.some(m => m.id === myManagerId))
    ? myManagerId
    : '';

  ['myDeviceManagerSelect', 'menuMyManagerSelect'].forEach(selId => {
    const el = document.getElementById(selId);
    if (!el) return;
    el.innerHTML = optsHtml;
    el.value = validVal;
  });

  const hintEl = document.getElementById('myDeviceAlertHint');
  if (hintEl) {
    const scope = getDeviceAlertScope();
    hintEl.textContent = scope.region === 'ALL'
      ? `📢 מצב נוכחי במכשיר זה: מקבל התראות על ${scope.label}.`
      : `✅ מצב נוכחי במכשיר זה: מקבל התראות רק על ${scope.label} (לא יקבל התראות מאזורים אחרים).`;
  }
}

function markUrgentTicketNotified(ticketId) {
  notifiedUrgentIds.add(ticketId);
  try {
    orgSessionSet(SEEN_URGENT_TICKETS_KEY, JSON.stringify(Array.from(notifiedUrgentIds)));
  } catch (e) {}
}

function normalizeIsraeliPhoneForWa(rawPhone) {
  if (window.I18n && window.I18n.normalizePhoneForWa) {
    return window.I18n.normalizePhoneForWa(rawPhone);
  }
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('972')) return digits;
  if (digits.startsWith('0')) return '972' + digits.slice(1);
  return '972' + digits;
}

function playUrgentChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch (e) {}
}

async function enableBrowserUrgentNotifications() {
  if (!('Notification' in window)) {
    alert('הדפדפן במכשיר זה אינו תומך בהתראות מערכת, אך התראות בתוך האפליקציה ובוואטסאפ פעילות.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    const scope = getDeviceAlertScope();
    alert(`✅ התראות קריאות דחופות הופעלו במכשיר!\nתקבל התראות עבור: ${scope.label}`);
  } else {
    alert('ההתראה נחסמה בדפדפן. ניתן לאפשר אותה בהגדרות הדפדפן או להשתמש בכפתור הוואטסאפ.');
  }
}

function getAppBaseUrl() {
  return (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
}

async function shareAppFromMenu() {
  const appUrl = getAppBaseUrl();
  const shareTitle = `${getBrandCompanyName()} • MultiOrder`;
  const shareText = `מערכת הניהול של ${getBrandCompanyName()} • MultiOrder`;

  if (navigator.share) {
    try {
      await navigator.share({ title: shareTitle, text: shareText, url: appUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const waMsg = `${shareText}\n🔗 ${appUrl}`;
  const url = `https://wa.me/?text=${encodeURIComponent(waMsg)}`;
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) window.location.href = url;
}

function copyAppLinkFromMenu() {
  const appUrl = getAppBaseUrl();
  const btn = document.getElementById('menuCopyAppLinkBtn');
  const markCopied = () => {
    if (!btn) return;
    btn.textContent = '✅ הועתק!';
    setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy Link' : '📋 העתק קישור'; }, 2200);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(appUrl).then(markCopied).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = appUrl;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); markCopied(); } catch (e) {}
      document.body.removeChild(ta);
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = appUrl;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); markCopied(); } catch (e) {}
    document.body.removeChild(ta);
  }
}

function buildUrgentTeamLeadMessage(ticketObj, targetManager = null) {
  const ctx = resolveTicketContext(ticketObj);
  const regMgr = targetManager || getManagersForRegion(ctx.region)[0] || null;
  const leadName = (regMgr && regMgr.name) ? regMgr.name : `מנהל אזור ${ctx.region}`;
  const nav = buildNavigationInfo(ctx.garden, ticketObj.kindergarten, ctx.town);
  const instWithAddr = gardenNameWithAddressText(ctx.garden, ticketObj.kindergarten, ctx.town);
  const lines = isEnUi()
    ? [
        `🚨 *URGENT ${moLbl('task', 'Job')} Alert for ${leadName} (${ctx.region}) • ${getBrandCompanyName()}*`,
        `${moSiteIcon()} *${moLbl('site', 'Location')}:* ${instWithAddr}`,
        `${moProfile().icon || '📋'} *${moLbl('issueField', 'Details')}:* ${ticketObj.title}`,
        `👤 *${moLbl('worker', 'Assigned To')}:* ${ticketObj.assigned_to || 'Unassigned'}`
      ]
    : [
        `🚨 *התראת ${moLbl('task', 'משימה')} דחופה ל${leadName} (${ctx.region}) • ${getBrandCompanyName()}*`,
        `${moSiteIcon()} *${moLbl('site', 'יעד')}:* ${instWithAddr}`,
        `${moProfile().icon || '📋'} *${moLbl('issueField', 'פירוט')}:* ${ticketObj.title}`,
        `👤 *${moLbl('worker', 'איש צוות')}:* ${ticketObj.assigned_to || 'לא משויך'}`
      ];
  if (ticketObj.description) lines.push(isEnUi() ? `📝 *Notes:* ${ticketObj.description}` : `📝 *פירוט:* ${ticketObj.description}`);
  if (nav.hasExact) lines.push(`🧭 *Waze:* ${nav.wazeUrl}`);
  lines.push('');
  lines.push(isEnUi() ? `🔗 *Open in App:* ${getAppBaseUrl()}` : `🔗 *לפתיחת האפליקציה:* ${getAppBaseUrl()}`);
  return lines.join('\n');
}

function openUrgentWhatsAppForTicket(ticketId, managerId = '') {
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  const ctx = resolveTicketContext(t);
  let targetMgr = managerId ? areaManagersList.find(m => m.id === managerId) : null;
  if (!targetMgr) {
    const regMgrs = getManagersForRegion(ctx.region);
    targetMgr = regMgrs.find(m => m.phone) || regMgrs[0] || null;
  }
  const msg = buildUrgentTeamLeadMessage(t, targetMgr);
  const rawPhone = (targetMgr && targetMgr.phone)
    ? targetMgr.phone
    : ((targetMgr && targetMgr.name === teamLeadAlertConfig.name) ? teamLeadAlertConfig.phone : '');
  const waPhone = normalizeIsraeliPhoneForWa(rawPhone);
  if (typeof openWhatsAppUrlSafe === 'function') {
    openWhatsAppUrlSafe(msg, waPhone);
  } else {
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    const win = window.open(url, '_blank', 'noopener,noreferrer'); if (!win) window.location.href = url;
  }
}

function dismissUrgentLeadAlert() {
  const banner = document.getElementById('urgentLeadAlertBanner');
  if (banner) banner.classList.add('hidden');
}

function dispatchUrgentTicketAlert(ticketObj, options = {}) {
  if (!ticketObj || ticketObj.priority !== 'דחופה' || ticketObj.status === 'טופלה') return;
  const force = Boolean(options.force);
  const fromCloudSync = Boolean(options.fromCloudSync);
  if (!force && notifiedUrgentIds.has(ticketObj.id)) return;

  const ctx = resolveTicketContext(ticketObj);
  const isRelevantForThisDevice = force || shouldCurrentDeviceReceiveUrgentAlert(ctx.region);

  // When arriving from background cloud sync: ONLY notify managers whose device matches this region!
  if (fromCloudSync && !isRelevantForThisDevice) {
    markUrgentTicketNotified(ticketObj.id);
    return;
  }

  markUrgentTicketNotified(ticketObj.id);

  const regionalManagers = getManagersForRegion(ctx.region);
  const mgrNamesLabel = regionalManagers.length
    ? regionalManagers.map(m => m.name).join(' / ')
    : `מנהל אזור ${ctx.region}`;

  const banner = document.getElementById('urgentLeadAlertBanner');
  const titleEl = document.getElementById('urgentLeadAlertTitle');
  const descEl = document.getElementById('urgentLeadAlertDesc');
  const btnsWrap = document.getElementById('urgentLeadWhatsAppButtons');

  const instWithAddr = gardenNameWithAddressText(ctx.garden, ticketObj.kindergarten, ctx.town);
  if (titleEl) {
    titleEl.textContent = `🚨 קריאה דחופה באזור ${ctx.region} — ${mgrNamesLabel}`;
  }
  if (descEl) {
    descEl.textContent = `${moSiteIcon()} ${instWithAddr} • ${ticketObj.title}`;
  }
  if (btnsWrap) {
    if (regionalManagers.length > 0) {
      btnsWrap.innerHTML = regionalManagers.map(m => `
        <button type="button" onclick="openUrgentWhatsAppForTicket('${escapeAttr(ticketObj.id)}', '${escapeAttr(m.id)}')" class="bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold px-3 py-1.5 rounded-xl transition">
          💬 וואטסאפ ל${escapeHtml(m.name)}
        </button>
      `).join('');
    } else {
      btnsWrap.innerHTML = `
        <button type="button" onclick="openUrgentWhatsAppForTicket('${escapeAttr(ticketObj.id)}')" class="bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold px-3 py-1.5 rounded-xl transition">
          💬 שלח בוואטסאפ
        </button>
      `;
    }
  }
  if (banner) banner.classList.remove('hidden');

  if (isRelevantForThisDevice) {
    playUrgentChime();
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(`🚨 קריאה דחופה • אזור ${ctx.region} (${mgrNamesLabel})`, {
          body: `${instWithAddr} — ${ticketObj.title}`,
          tag: `urgent-ticket-${ticketObj.id}`
        });
      }
    } catch (e) {}
  }

  if (options.autoOpenWhatsApp) {
    setTimeout(() => openUrgentWhatsAppForTicket(ticketObj.id), 250);
  }
}

function computeLightStateFingerprint() {
  const tSig = tickets.map(t =>
    `${t.id}|${t.kindergarten}|${t.town}|${t.status}|${t.priority}|${t.assigned_to}|${t.title}|${t.notes || ''}|${(t.materials || []).length}|${(t.photo_before || '').length}|${(t.photo_after || '').length}`
  ).join('~');
  const gSig = gardensList.map(g => `${g.id}|${g.name}|${g.town}|${g.region}|${g.address || ''}|${g.lat ?? ''}|${g.lng ?? ''}|${g.contact_name || ''}|${g.contact_phone || ''}|${g.gate_code || ''}|${g.building_notes || ''}`).join('~');
  const rSig = regionsList.join('|');
  const mSig = areaManagersList.map(m => `${m.id}|${m.name}|${m.region}|${m.phone || ''}|${(m.staff || []).join(',')}`).join('~');
  const sSig = staffList.join('|');
  const tmSig = Object.keys(ticketMetaMap).map(k => {
    const m = ticketMetaMap[k] || {};
    const uCount = Array.isArray(m.bm_updates) ? m.bm_updates.length : 0;
    return `${k}:${m.closed_at || ''}:${uCount}`;
  }).join(',');
  const mdSig = materialsDictionary.map(r => `${r.id}|${r.label}|${(r.keywords || []).join(',')}|${(r.materials || []).join(',')}`).join('~') + '::' + customMaterialsList.join('|');
  const shSig = shoppingItems.map(s => `${s.id}|${s.name}|${s.qty}|${s.category}|${s.gardenId || ''}|${s.ticketId || ''}|${s.status}`).join('~');
  const trSig = deletedTicketsTrash.map(x => `${x.id}|${x.deleted_at || ''}`).join('~');
  const usSig = upcomingSchedule.map(x => `${x.id}|${x.date}|${x.region}|${x.gardenId}|${x.town || ''}|${x.assignedTo}|${(x.ticketIds || []).join(',')}|${x.autoCreatedTicketId || ''}|${x.done ? 1 : 0}|${x.timeSlot || ''}|${x.notes || ''}`).join('~');
  const pSig = `${currentManagerPin}|${currentTeacherPin}|${currentTechPin}|${currentSchedulePin}|${archiveClosedCount}`;
  return `${tickets.length}#${tSig}##${gardensList.length}#${gSig}##${rSig}##${mSig}##${sSig}##${tmSig}##${mdSig}##${shSig}##${trSig}##${usSig}##${pSig}`;
}

async function ensureArchiveLoaded(showFeedback = false) {
  if (archiveLoaded || archiveLoading) return true;
  if (!hasCloudBackend()) { archiveLoaded = true; return true; }
  archiveLoading = true;
  if (showFeedback) setSyncState('syncing');
  try {
    const orgId = getCurrentOrgId();
    const res = await sb
      .from('tickets')
      .select('*')
      .eq('organization_id', orgId)
      .eq('status', 'טופלה')
      .order('created_at', { ascending: false });

    if (!res.error && Array.isArray(res.data)) {
      const closedFromCloud = res.data.map(t => ({
        ...t,
        town: t.town || extractTownFromGarden(t.kindergarten),
        materials: Array.isArray(t.materials) ? t.materials : []
      }));
      const byId = new Map();
      tickets.forEach(t => byId.set(t.id, t));
      closedFromCloud.forEach(ct => {
        if (!byId.has(ct.id) || byId.get(ct.id).status === 'טופלה') {
          byId.set(ct.id, ct);
        }
      });
      tickets = Array.from(byId.values()).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      archiveClosedCount = closedFromCloud.length;
      archiveLoaded = true;
      invalidatePerfCaches();
      saveLocalCache();
      syncDirectoryControls();
      renderAll();
      if (showFeedback) setSyncState('online');
      return true;
    }
  } catch (e) {} finally {
    archiveLoading = false;
  }
  return false;
}

async function syncFromCloud(seedIfEmpty = false) {
  if (!hasCloudBackend()) {
    const _org = window.TenantEngine && window.TenantEngine.getActiveOrg();
    if (sb && _org && !_org.is_guest) {
      try {
        await window.TenantEngine.pullActiveOrgFromCloud(sb);
        if (window.BillingEngine && window.BillingEngine.refreshUi) window.BillingEngine.refreshUi();
      } catch (e) {}
    }
    if (!hasCloudBackend()) {
      archiveLoaded = true;
      updateArchiveMenuUi();
      setSyncState('local', isEnUi() ? 'Free Plan — data saved locally on this device. Cloud sync unlocks on paid plans.' : 'גרסה חינמית — הנתונים נשמרים במכשיר זה בלבד. סנכרון ענן נפתח למנויים.');
      return;
    }
  }
  if (!seedIfEmpty && (undoCommitTimeout || isGeocodeBatchActive())) {
    pendingBackgroundSync = true;
    return;
  }
  if (isSyncingNow) return;
  isSyncingNow = true;
  if (seedIfEmpty) setSyncState('syncing');

  try {
    const orgId = getCurrentOrgId();
    if (window.TenantEngine) {
      await window.TenantEngine.syncTemplatesFromCloud(sb);
      await window.TenantEngine.pullActiveOrgFromCloud(sb);
    }
    if (window.BillingEngine && window.BillingEngine.syncServerClock) {
      await window.BillingEngine.syncServerClock(sb);
      window.BillingEngine.refreshUi();
    }
    if (offlineOutbox.length > 0) {
      setSyncState('syncing');
      const flushed = await flushOfflineOutbox();
      if (!flushed) {
        setSyncState('offline', 'ממתין לחיבור לרשת לסנכרון התור');
        isSyncingNow = false;
        return;
      }
    }

    const prevFingerprint = (!seedIfEmpty && hasCompletedInitialCloudSync) ? computeLightStateFingerprint() : '';

    // Lazy archive loading: fetch ONLY active tickets during regular sync, plus lightweight closed count
    // In Building Manager (teacher) mode always fetch all tickets so open, in-progress and closed tickets are visible immediately
    const shouldFetchFull = (editMode === 'teacher') || (archiveLoaded && (
      seedIfEmpty ||
      currentRole === 'admin' ||
      techFilter === 'done' || techFilter === 'all' ||
      (document.getElementById('leadStatusFilter')?.value === 'טופלה' || document.getElementById('leadStatusFilter')?.value === 'ALL')
    ));

    const isRoutinePoll = (!seedIfEmpty && hasCompletedInitialCloudSync && Object.keys(_lastConfigUpdatedAtMap).length > 0);
    const HEAVY_LAZY_CONFIG_KEYS = new Set(['gardens_history', 'deleted_tickets_trash']);

    const queries = [
      shouldFetchFull
        ? sb.from('tickets').select('*').eq('organization_id', orgId).order('created_at', { ascending: false })
        : sb.from('tickets').select('*').eq('organization_id', orgId).neq('status', 'טופלה').order('created_at', { ascending: false }),
      isRoutinePoll
        ? sb.from('app_config').select('key, updated_at').eq('organization_id', orgId)
        : sb.from('app_config').select('*').eq('organization_id', orgId)
    ];
    if (!shouldFetchFull) {
      queries.push(sb.from('tickets').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', 'טופלה'));
    }

    const results = await Promise.all(queries);
    const ticketsRes = results[0];
    let configRes = results[1];
    const closedCountRes = results[2];

    if (isRoutinePoll && !configRes.error && Array.isArray(configRes.data)) {
      const changedKeys = [];
      for (let i = 0; i < configRes.data.length; i++) {
        const metaRow = configRes.data[i];
        if (!metaRow || !metaRow.key) continue;
        if (HEAVY_LAZY_CONFIG_KEYS.has(metaRow.key)) continue;
        const ts = String(metaRow.updated_at || '');
        if (_lastConfigUpdatedAtMap[metaRow.key] !== ts) {
          changedKeys.push(metaRow.key);
        }
      }
      if (changedKeys.length > 0) {
        configRes = await sb.from('app_config').select('*').eq('organization_id', orgId).in('key', changedKeys);
      } else {
        configRes = { data: [], error: null };
      }
    }
    if (!configRes.error && Array.isArray(configRes.data)) {
      configRes.data.forEach(r => {
        if (r && r.key) _lastConfigUpdatedAtMap[r.key] = String(r.updated_at || '');
      });
    }

    if (ticketsRes.error) {
      console.warn('Cloud tickets sync error:', ticketsRes.error);
      setSyncState('sql_needed', isEnUi() ? 'Temporary cloud sync error — please try again shortly.' : 'בעיית תקשורת זמנית עם הענן — נסה לרענן שוב בעוד רגע.');
      isSyncingNow = false;
      return;
    }

    if (Array.isArray(ticketsRes.data)) {
      const prevIds = new Set(tickets.map(x => x.id));
      const fetchedTickets = ticketsRes.data.map(t => ({
        ...t,
        town: t.town || extractTownFromGarden(t.kindergarten),
        materials: Array.isArray(t.materials) ? t.materials : []
      }));

      if (shouldFetchFull) {
        tickets = fetchedTickets;
        archiveClosedCount = tickets.filter(t => t.status === 'טופלה').length;
        archiveLoaded = true;
      } else {
        if (closedCountRes && !closedCountRes.error && typeof closedCountRes.count === 'number') {
          archiveClosedCount = closedCountRes.count;
        }
        // Keep already-loaded closed tickets in memory if archive was loaded, otherwise keep only active + pending local closed
        const activeIds = new Set(fetchedTickets.map(t => t.id));
        const keptClosed = archiveLoaded
          ? tickets.filter(t => t.status === 'טופלה' && !activeIds.has(t.id))
          : [];
        tickets = [...fetchedTickets, ...keptClosed].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      }

      if (hasCompletedInitialCloudSync) {
        fetchedTickets.forEach(t => {
          if (!prevIds.has(t.id) && t.priority === 'דחופה' && t.status !== 'טופלה') {
            dispatchUrgentTicketAlert(t, { fromCloudSync: true });
          }
        });
      }
      hasCompletedInitialCloudSync = true;
    }

    if (configRes.error) {
      invalidatePerfCaches();
      console.warn('Cloud config sync error:', configRes.error);
      setSyncState('sql_needed', isEnUi() ? 'Partial cloud sync — please try refreshing again.' : 'סנכרון חלקי מול הענן — נסה לרענן שוב.');
      saveLocalCache();
      syncDirectoryControls();
      renderAll();
      isSyncingNow = false;
      return;
    }

    const rows = configRes.data || [];
    const regionsRow = rows.find(r => r.key === 'regions');
    const managersRow = rows.find(r => r.key === 'area_managers');
    const gardensRow = rows.find(r => r.key === 'gardens');
    const gardensHistoryRow = rows.find(r => r.key === 'gardens_history');
    const staffRow = rows.find(r => r.key === 'staff');
    const ticketMetaRow = rows.find(r => r.key === 'ticket_meta');
    const materialsDictRow = rows.find(r => r.key === 'materials_dictionary');
    const customMatsRow = rows.find(r => r.key === 'custom_materials');
    const shoppingItemsRow = rows.find(r => r.key === 'shopping_items');
    const deletedTrashRow = rows.find(r => r.key === 'deleted_tickets_trash');
    const upcomingScheduleRow = rows.find(r => r.key === 'upcoming_schedule');
    const mgrPinRow = rows.find(r => r.key === 'manager_pin_code');
    const tchPinRow = rows.find(r => r.key === 'teacher_pin_code');
    const techPinRow = rows.find(r => r.key === 'tech_pin_code');
    const schedPinRow = rows.find(r => r.key === 'schedule_pin_code');

    const upserts = [];

    if (regionsRow && Array.isArray(regionsRow.value)) {
      regionsList = regionsRow.value;
    } else if (seedIfEmpty) {
      upserts.push({ key: 'regions', value: regionsList, updated_at: new Date().toISOString() });
    }

    if (managersRow && Array.isArray(managersRow.value)) {
      areaManagersList = managersRow.value.map(normalizeManager);
      migrateLegacyTeamLeadPhoneToManagers();
    } else if (seedIfEmpty) {
      upserts.push({ key: 'area_managers', value: areaManagersList, updated_at: new Date().toISOString() });
    }

    if (gardensHistoryRow && Array.isArray(gardensHistoryRow.value)) {
      mergeCloudGardensHistory(gardensHistoryRow.value);
    }

    if (gardensRow && Array.isArray(gardensRow.value)) {
      const incomingGardens = gardensRow.value.map((item, i) => normalizeGarden(item, i));
      // Emergency Mass-Drop Guard: if cloud dropped >= 3 institutions compared to our current list, pin a snapshot BEFORE applying!
      if (gardensList.length > 0 && (gardensList.length - incomingGardens.length) >= 3) {
        recordGardensHistorySnapshot(
          `🛡️ גיבוי חירום אוטומטי לפני ירידה מ-${gardensList.length} ל-${incomingGardens.length}`,
          { pinned: true, force: true }
        );
        upserts.push({ key: 'gardens_history', value: gardensHistory, updated_at: new Date().toISOString() });
      }
      if (incomingGardens.length > 0) {
        gardensList = incomingGardens;
      } else if (gardensList.length === 0) {
        gardensList = getSeedInstitutionsFromFile();
      }
    } else if (seedIfEmpty && gardensList.length > 0) {
      upserts.push({ key: 'gardens', value: gardensList, updated_at: new Date().toISOString() });
    }

    // Ensure at least one baseline snapshot exists in Time Machine (both local + cloud)
    if (gardensList.length > 0 && gardensHistory.length === 0) {
      recordGardensHistorySnapshot(`נקודת בסיס ראשונית (${gardensList.length} ${moLbl('sites', 'אתרים')})`, { pinned: true, force: true });
      upserts.push({ key: 'gardens_history', value: gardensHistory, updated_at: new Date().toISOString() });
    } else if (!gardensHistoryRow && gardensHistory.length > 0 && seedIfEmpty) {
      upserts.push({ key: 'gardens_history', value: gardensHistory, updated_at: new Date().toISOString() });
    }

    if (staffRow && Array.isArray(staffRow.value) && staffRow.value.length) {
      staffList = staffRow.value;
    } else if (seedIfEmpty) {
      upserts.push({ key: 'staff', value: staffList, updated_at: new Date().toISOString() });
    }

    if (ticketMetaRow && ticketMetaRow.value && typeof ticketMetaRow.value === 'object') {
      ticketMetaMap = { ...ticketMetaRow.value, ...ticketMetaMap };
      // Prefer cloud values for synced entries
      Object.keys(ticketMetaRow.value).forEach(k => {
        ticketMetaMap[k] = ticketMetaRow.value[k];
      });
    }

    if (materialsDictRow && Array.isArray(materialsDictRow.value) && materialsDictRow.value.length) {
      const curTpl = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'maintenance';
      if (curTpl !== 'maintenance' && isLegacyMaintenanceDictOnly(materialsDictRow.value)) {
        materialsDictionary = getTemplateDefaultMaterialsDict();
        upserts.push({ key: 'materials_dictionary', value: materialsDictionary, updated_at: new Date().toISOString() });
      } else {
        materialsDictionary = materialsDictRow.value.map(normalizeMaterialDictRule);
      }
    } else if (seedIfEmpty) {
      upserts.push({ key: 'materials_dictionary', value: materialsDictionary, updated_at: new Date().toISOString() });
    }

    if (customMatsRow && Array.isArray(customMatsRow.value)) {
      customMaterialsList = splitMaterialsArray(customMatsRow.value);
      saveCustomMaterialsLocal();
    } else if (seedIfEmpty && customMaterialsList.length) {
      upserts.push({ key: 'custom_materials', value: customMaterialsList, updated_at: new Date().toISOString() });
    }

    if (shoppingItemsRow && Array.isArray(shoppingItemsRow.value)) {
      shoppingItems = shoppingItemsRow.value.map(normalizeShoppingItem);
    } else if (seedIfEmpty && shoppingItems.length) {
      upserts.push({ key: 'shopping_items', value: shoppingItems, updated_at: new Date().toISOString() });
    }

    if (deletedTrashRow && Array.isArray(deletedTrashRow.value)) {
      deletedTicketsTrash = pruneDeletedTicketsTrash(deletedTrashRow.value);
      saveDeletedTicketsTrashLocal();
    } else if (seedIfEmpty && deletedTicketsTrash.length) {
      upserts.push({ key: 'deleted_tickets_trash', value: deletedTicketsTrash, updated_at: new Date().toISOString() });
    }

    if (upcomingScheduleRow && Array.isArray(upcomingScheduleRow.value)) {
      upcomingSchedule = upcomingScheduleRow.value.map(normalizeUpcomingScheduleItem).filter(Boolean);
      saveUpcomingScheduleLocal();
    } else if (seedIfEmpty && upcomingSchedule.length) {
      upserts.push({ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: new Date().toISOString() });
    }

    if (mgrPinRow && mgrPinRow.value !== null && mgrPinRow.value !== undefined && String(mgrPinRow.value).trim().length >= 4) {
      currentManagerPin = String(mgrPinRow.value).trim();
    } else if (seedIfEmpty) {
      upserts.push({ key: 'manager_pin_code', value: currentManagerPin, updated_at: new Date().toISOString() });
    }

    if (tchPinRow && tchPinRow.value !== null && tchPinRow.value !== undefined && String(tchPinRow.value).trim().length >= 4) {
      currentTeacherPin = String(tchPinRow.value).trim();
    } else if (seedIfEmpty) {
      upserts.push({ key: 'teacher_pin_code', value: currentTeacherPin, updated_at: new Date().toISOString() });
    }

    if (techPinRow && techPinRow.value !== null && techPinRow.value !== undefined && String(techPinRow.value).trim().length >= 4) {
      currentTechPin = String(techPinRow.value).trim();
    } else if (seedIfEmpty) {
      upserts.push({ key: 'tech_pin_code', value: currentTechPin, updated_at: new Date().toISOString() });
    }

    if (schedPinRow && schedPinRow.value !== null && schedPinRow.value !== undefined && String(schedPinRow.value).trim().length >= 4) {
      currentSchedulePin = String(schedPinRow.value).trim();
    } else if (seedIfEmpty) {
      upserts.push({ key: 'schedule_pin_code', value: currentSchedulePin, updated_at: new Date().toISOString() });
    }

    validatePersistentAuthAgainstActivePins();

    if (upserts.length) {
      await sb.from('app_config').upsert(upserts.map(u => ({ ...u, organization_id: orgId })), { onConflict: 'organization_id,key' });
    }

    invalidatePerfCaches();
    const nextFingerprint = prevFingerprint ? computeLightStateFingerprint() : '';
    if (prevFingerprint && prevFingerprint === nextFingerprint) {
      setSyncState('online');
      isSyncingNow = false;
      return;
    }

    saveLocalCache();
    syncDirectoryControls();
    renderAll();
    setSyncState('online');
  } catch (err) {
    setSyncState('offline', err.message || 'אין חיבור לרשת');
  } finally {
    isSyncingNow = false;
  }
}

async function persistDirectoryState(undoSnapshotToUse = null, actionLabel = 'עודכנו הגדרות המערכת') {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  // Automatically record a Time Machine snapshot of the state BEFORE this change (whenever gardens changed)
  if (undoSnapshotToUse && Array.isArray(undoSnapshotToUse.gardensList) && undoSnapshotToUse.gardensList.length > 0) {
    const prevSig = computeGardensSignature(undoSnapshotToUse.gardensList);
    const nextSig = computeGardensSignature(gardensList);
    if (prevSig !== nextSig) {
      const droppedMany = (undoSnapshotToUse.gardensList.length - gardensList.length) >= 3;
      recordGardensHistorySnapshot(
        droppedMany ? `🛡️ לפני ${actionLabel}` : `לפני: ${actionLabel}`,
        {
          gardens: undoSnapshotToUse.gardensList,
          regions: undoSnapshotToUse.regionsList,
          managers: undoSnapshotToUse.areaManagersList,
          staff: undoSnapshotToUse.staffList,
          pinned: droppedMany,
          force: droppedMany
        }
      );
    }
  }

  const nowIso = new Date().toISOString();
  const payload = [
    { key: 'regions', value: regionsList, updated_at: nowIso },
    { key: 'area_managers', value: areaManagersList, updated_at: nowIso },
    { key: 'gardens', value: gardensList, updated_at: nowIso },
    { key: 'staff', value: staffList, updated_at: nowIso },
    { key: 'gardens_history', value: gardensHistory, updated_at: nowIso }
  ];

  invalidatePerfCaches();
  enqueueOfflineOp({ type: 'upsert_directory', key: 'directory_bundle', payload });
  saveLocalCache();
  syncDirectoryControls();
  renderAll();

  if (undoSnapshotToUse) {
    startUndoWindow(undoSnapshotToUse, actionLabel);
  } else {
    await commitOutboxNow();
  }
}

function setupRealtime() {
  if (!hasCloudBackend() || !sb) return;
  if (_activeRealtimeChannel) {
    try { sb.removeChannel(_activeRealtimeChannel); } catch (e) {}
    _activeRealtimeChannel = null;
  }
  const orgId = getCurrentOrgId();
  _activeRealtimeChannel = sb.channel('multiorder-live-' + orgId)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets', filter: 'organization_id=eq.' + orgId }, () => {
      requestBackgroundSync();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_config', filter: 'organization_id=eq.' + orgId }, () => {
      requestBackgroundSync();
    })
    .subscribe();
}

function syncDirectoryControls() {
  const regions = getAllRegions();
  document.getElementById('headerRegionCount').textContent = String(regions.length);
  document.getElementById('headerGardenCount').textContent = String(gardensList.length);
  document.getElementById('admRegionCount').textContent = String(regions.length);
  document.getElementById('admGardenCount').textContent = String(gardensList.length);

  const waitingCount = getUncoveredWaitingTickets(tickets.filter(t => t.status === 'ממתין לחלק')).length + shoppingItems.length;
  const menuShopBadge = document.getElementById('menuShoppingBadge');
  if (menuShopBadge) menuShopBadge.textContent = String(waitingCount);
  const bottomShopBadge = document.getElementById('bottomShoppingBadge');
  if (bottomShopBadge) {
    bottomShopBadge.textContent = String(waitingCount);
    bottomShopBadge.classList.toggle('hidden', waitingCount === 0);
  }
  const shopTabBadge = document.getElementById('shopTabCountBadge');
  if (shopTabBadge) shopTabBadge.textContent = String(waitingCount);
  const menuAlertDot = document.getElementById('headerMenuAlertDot');
  if (menuAlertDot) {
    menuAlertDot.classList.toggle('hidden', waitingCount === 0 && (!dailyRoute.gardenIds || dailyRoute.gardenIds.length === 0));
  }
  updateDailyRouteBadges();
  updateArchiveMenuUi();
  updateMyInstitutionsBadges();
  updateRestoreBackupButtonUi();
  if (typeof updateUpcomingScheduleMenuUi === 'function') updateUpcomingScheduleMenuUi();
  const menuHomeSel = document.getElementById('menuHomeRegionSelect');
  if (menuHomeSel) {
    menuHomeSel.innerHTML = `<option value="">🌍 ${isEnUi() ? 'All Regions' : 'כל האזורים'}</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">🏠 אזור ${escapeHtml(r)}</option>`).join('');
    menuHomeSel.value = (homeRegion && regions.includes(homeRegion)) ? homeRegion : '';
  }
  syncMyDeviceManagerSelectors();

  const allPersonnel = getAllAssignablePersonnel();
  const techSel = document.getElementById('techSelector');
  const prevTech = selectedTechView;
  techSel.innerHTML = `
    <option value="ALL">כל הצוות (${allPersonnel.length})</option>
    ${allPersonnel.map(name => {
      const mgrs = getManagersForStaffMember(name);
      const asMgr = areaManagersList.find(m => m.name === name);
      const tag = asMgr
        ? ` (מנהל ${asMgr.region === 'ALL' ? 'ארצי' : asMgr.region})`
        : (mgrs.length ? ` (צוות ${mgrs.map(m => m.name).join(', ')})` : '');
      return `<option value="${escapeAttr(name)}">${escapeHtml(name)}${escapeHtml(tag)}</option>`;
    }).join('')}
  `;
  if (prevTech === 'ALL' || allPersonnel.includes(prevTech)) {
    techSel.value = prevTech;
  } else {
    techSel.value = 'ALL';
    selectedTechView = 'ALL';
  }

  const techRegSel = document.getElementById('techRegionFilter');
  const prevTechReg = techRegSel.value || 'ALL';
  techRegSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
    regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
  techRegSel.value = (prevTechReg === 'ALL' || regions.includes(prevTechReg)) ? prevTechReg : 'ALL';

  const mgrSel = document.getElementById('leadManagerSelector');
  mgrSel.innerHTML = `<option value="ALL">${isEnUi() ? `All ${moLbl('managers', 'Regional Managers')}` : `כל ה${moLbl('managers', 'מנהלים')}`} (${areaManagersList.length})</option>` +
    areaManagersList.map(m => {
      const teamCnt = (m.staff || []).length;
      const teamTxt = teamCnt > 0 ? ` • ${teamCnt} בשטח` : '';
      return `<option value="${escapeAttr(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.region === 'ALL' ? 'ארצי' : m.region)}${teamTxt})</option>`;
    }).join('');
  if (selectedManagerView === 'ALL' || areaManagersList.some(m => m.id === selectedManagerView)) {
    mgrSel.value = selectedManagerView;
  } else {
    mgrSel.value = 'ALL';
    selectedManagerView = 'ALL';
  }

  const leadRegSel = document.getElementById('leadRegionFilter');
  const prevLeadReg = leadRegSel.value || 'ALL';
  leadRegSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
    regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
  leadRegSel.value = (prevLeadReg === 'ALL' || regions.includes(prevLeadReg)) ? prevLeadReg : 'ALL';

  const townSel = document.getElementById('leadTownFilter');
  const prevTown = townSel.value || 'ALL';
  const towns = getTownsForRegion(leadRegSel.value);
  townSel.innerHTML = `<option value="ALL">כל היישובים (${towns.length})</option>` +
    towns.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
  townSel.value = (prevTown === 'ALL' || towns.includes(prevTown)) ? prevTown : 'ALL';

  const newTicketModal = document.getElementById('newTicketModal');
  const isTicketModalOpen = newTicketModal && !newTicketModal.classList.contains('hidden');

  const ntAssigned = document.getElementById('ntAssigned');
  const prevAssigned = ntAssigned.value;
  const ntRegVal = document.getElementById('ntRegion')?.value || 'ALL';
  ntAssigned.innerHTML = buildAssigneeSelectOptionsHtml(ntRegVal, prevAssigned);
  if (prevAssigned && Array.from(ntAssigned.options).some(o => o.value === prevAssigned)) {
    ntAssigned.value = prevAssigned;
  } else if (allPersonnel.length) {
    ntAssigned.value = allPersonnel[0];
  }

  const tchRegSel = document.getElementById('teacherRegionFilter');
  if (tchRegSel) {
    const prevTchReg = tchRegSel.value || 'ALL';
    tchRegSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    tchRegSel.value = (prevTchReg === 'ALL' || regions.includes(prevTchReg)) ? prevTchReg : 'ALL';

    const tchTownSel = document.getElementById('teacherTownFilter');
    if (tchTownSel) {
      const prevTchTown = tchTownSel.value || 'ALL';
      const tchTowns = getTownsForRegion(tchRegSel.value);
      tchTownSel.innerHTML = `<option value="ALL">כל היישובים (${tchTowns.length})</option>` +
        tchTowns.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
      tchTownSel.value = (prevTchTown === 'ALL' || tchTowns.includes(prevTchTown)) ? prevTchTown : 'ALL';
    }
  }

  if (!isTicketModalOpen) {
    populateNewTicketRegions('ALL');
    populateNewTicketTowns('ALL');
    populateNewTicketGardens();
  }
}

function populateNewTicketRegions(selectedRegion = 'ALL') {
  const ntReg = document.getElementById('ntRegion');
  if (!ntReg) return;
  const regions = getAllRegions();
  ntReg.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
    regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
  ntReg.value = (selectedRegion && selectedRegion !== 'ALL' && regions.includes(selectedRegion))
    ? selectedRegion
    : 'ALL';
}

function populateNewTicketTowns(preferredTown = 'ALL') {
  const ntReg = document.getElementById('ntRegion')?.value || 'ALL';
  const isSpecificReg = Boolean(ntReg && ntReg !== 'ALL');
  const townSel = document.getElementById('ntTownSelect');
  const townInp = document.getElementById('ntTown');
  if (!townSel) return;

  const regionGardens = getAllSearchableGardens().filter(g => !isSpecificReg || g.region === ntReg);
  const townCounts = new Map();
  regionGardens.forEach(g => {
    const t = String(g.town || '').trim();
    if (!t || t === 'כללי' || t === 'ללא יישוב') return;
    townCounts.set(t, (townCounts.get(t) || 0) + 1);
  });

  const sortedTowns = Array.from(townCounts.keys()).sort((a, b) => a.localeCompare(b, 'he'));
  const allTownsLabel = isSpecificReg
    ? `כל היישובים באזור (${sortedTowns.length})`
    : `כל היישובים (${sortedTowns.length})`;

  townSel.innerHTML =
    `<option value="ALL">${allTownsLabel}</option>` +
    sortedTowns.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)} (${townCounts.get(t)})</option>`).join('') +
    `<option value="__CUSTOM__">+ הקלד יישוב אחר...</option>`;

  if (preferredTown && preferredTown !== 'ALL' && sortedTowns.includes(preferredTown)) {
    townSel.value = preferredTown;
    if (townInp) {
      townInp.value = preferredTown;
      townInp.classList.add('hidden');
      townInp.required = false;
    }
  } else if (preferredTown === '__CUSTOM__') {
    townSel.value = '__CUSTOM__';
    if (townInp) {
      townInp.classList.remove('hidden');
      townInp.required = true;
    }
  } else {
    townSel.value = 'ALL';
    if (townInp) {
      townInp.value = '';
      townInp.classList.add('hidden');
      townInp.required = false;
    }
  }
}

function onNewTicketTownChange() {
  const townSel = document.getElementById('ntTownSelect');
  const townInp = document.getElementById('ntTown');
  if (!townSel) return;

  if (townSel.value === '__CUSTOM__') {
    if (townInp) {
      townInp.classList.remove('hidden');
      townInp.required = true;
      townInp.value = '';
      setTimeout(() => townInp.focus(), 30);
    }
    populateNewTicketGardens('__CUSTOM__');
  } else {
    if (townInp) {
      townInp.classList.add('hidden');
      townInp.required = false;
      townInp.value = (townSel.value === 'ALL') ? '' : townSel.value;
    }
    populateNewTicketGardens();
  }
}

function onNewTicketTownTyping() {
  const townInp = document.getElementById('ntTown');
  const typed = (townInp ? townInp.value : '').trim();
  if (!typed) {
    populateNewTicketGardens('__CUSTOM__');
    return;
  }
  populateNewTicketGardens();
}

function pickNewTicketGardenFromSearch(gardenId) {
  const ntGardenSel = document.getElementById('ntGardenSelect');
  const resultsBox = document.getElementById('ntSearchResultsList');
  if (!ntGardenSel) return;

  if (Array.from(ntGardenSel.options).some(o => o.value === gardenId)) {
    ntGardenSel.value = gardenId;
    onGardenSelectChange();
  }
  if (resultsBox) {
    renderNewTicketQuickResultsList(gardenId);
  }
}

let _lastNtQuickResults = [];

function renderNewTicketQuickResultsList(selectedId = '') {
  const resultsBox = document.getElementById('ntSearchResultsList');
  const quickQRaw = (document.getElementById('ntQuickSearch')?.value || '').trim();
  if (!resultsBox) return;

  if (!quickQRaw) {
    resultsBox.classList.add('hidden');
    resultsBox.innerHTML = '';
    return;
  }

  const ntReg = document.getElementById('ntRegion')?.value || 'ALL';
  const isSpecificReg = Boolean(ntReg && ntReg !== 'ALL');
  if (!_lastNtQuickResults.length) {
    resultsBox.innerHTML = `
      <div class="px-2.5 py-2 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg leading-snug">
        לא נמצא ${escapeHtml(moLbl('siteShort', 'יעד'))} בשם <b>"${escapeHtml(quickQRaw)}"</b> ברשימה — השם מולא אוטומטית למטה.
      </div>
    `;
    resultsBox.classList.remove('hidden');
    return;
  }

  resultsBox.innerHTML = _lastNtQuickResults.slice(0, 12).map(g => {
    const isSelected = g.id === selectedId;
    const showRegionTag = Boolean(g.region && (!isSpecificReg || g.region !== ntReg));
    const hasAddr = Boolean((g.address && g.address.trim()) || (typeof g.lat === 'number' && typeof g.lng === 'number'));
    return `
      <button type="button" onclick="pickNewTicketGardenFromSearch('${escapeAttr(g.id)}')" class="w-full text-right px-2.5 py-2 rounded-lg border transition flex items-center justify-between gap-2 ${isSelected ? 'bg-teal-50 border-teal-600 shadow-2xs' : 'bg-white border-slate-200 hover:border-teal-400'}">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(g))}</span>
            ${!hasAddr ? '<span class="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded">ללא כתובת</span>' : ''}
            ${showRegionTag ? `<span class="text-[10px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200 px-1.5 py-0.2 rounded">🗺️ ${escapeHtml(g.region)}</span>` : ''}
          </div>
          <div class="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">📍 ${escapeHtml(formatGardenAddressInline(g, g.town))}</div>
        </div>
        <span class="shrink-0 text-[11px] font-extrabold ${isSelected ? 'text-teal-700' : 'text-slate-400'}">${isSelected ? '✓ נבחר' : 'בחר'}</span>
      </button>
    `;
  }).join('');
  resultsBox.classList.remove('hidden');
}

function populateNewTicketGardens(preferredGardenId = null) {
  const ntReg = document.getElementById('ntRegion')?.value || 'ALL';
  const isSpecificReg = Boolean(ntReg && ntReg !== 'ALL');
  const townSelVal = document.getElementById('ntTownSelect')?.value || 'ALL';
  const customTownVal = (townSelVal === '__CUSTOM__') ? (document.getElementById('ntTown')?.value || '').trim() : '';
  const quickQRaw = (document.getElementById('ntQuickSearch')?.value || '').trim();
  const quickQ = quickQRaw.toLowerCase();
  const ntGardenSel = document.getElementById('ntGardenSelect');
  const gardenLbl = document.getElementById('ntGardenLabel');
  const townBadge = document.getElementById('ntTownFilterBadge');
  if (!ntGardenSel) return;

  const allSearchable = getAllSearchableGardens();
  let listToUse = allSearchable.filter(g => !isSpecificReg || g.region === ntReg);
  let activeTownLabel = '';
  let searchedNationwide = !isSpecificReg;

  if (quickQ) {
    // Search across ALL institutions (with OR without addresses, with OR without towns, current region + nationwide)
    const matchNameOnly = (g) => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)}`, quickQ);
    const matchFull = (g) => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''} ${g.contact_name || ''}`, quickQ);

    const matchedAll = allSearchable.filter(matchFull);
    const scoreGarden = (g) => {
      const inReg = (!isSpecificReg || g.region === ntReg) ? 1 : 0;
      const inTown = (townSelVal && townSelVal !== 'ALL' && townSelVal !== '__CUSTOM__' && g.town === townSelVal) ? 1 : 0;
      const nameHit = matchNameOnly(g) ? 1 : 0;
      return (nameHit * 100) + (inReg * 40) + (inTown * 20);
    };

    listToUse = matchedAll.sort((a, b) => {
      const diff = scoreGarden(b) - scoreGarden(a);
      if (diff !== 0) return diff;
      return gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he');
    });

    if (listToUse.some(g => isSpecificReg && g.region && g.region !== ntReg)) {
      searchedNationwide = true;
    }
    activeTownLabel = '';
    _lastNtQuickResults = listToUse;
  } else {
    _lastNtQuickResults = [];
    if (townSelVal && townSelVal !== 'ALL' && townSelVal !== '__CUSTOM__') {
      listToUse = listToUse.filter(g => g.town === townSelVal);
      activeTownLabel = townSelVal;
    } else if (townSelVal === '__CUSTOM__' && customTownVal) {
      const matchedByTypedTown = listToUse.filter(g => matchesSmartSearch(g.town || '', customTownVal));
      if (matchedByTypedTown.length) {
        listToUse = matchedByTypedTown;
        activeTownLabel = customTownVal;
      }
    }
    listToUse = listToUse.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));
  }

  if (gardenLbl) {
    gardenLbl.textContent = quickQ && searchedNationwide
      ? `תוצאות חיפוש מכל הארץ (${listToUse.length}) *`
      : (activeTownLabel
          ? `בחר ${moLbl('site', 'יעד')} ב${activeTownLabel} (${listToUse.length}) *`
          : (isSpecificReg
              ? `בחר ${moLbl('site', 'יעד')} באזור ${ntReg} (${listToUse.length}) *`
              : `בחר ${moLbl('site', 'יעד')} — הכל (${listToUse.length}) *`));
  }
  if (townBadge) {
    if (activeTownLabel) {
      townBadge.textContent = `📍 מסונן ליישוב: ${activeTownLabel}`;
      townBadge.classList.remove('hidden');
    } else {
      townBadge.classList.add('hidden');
    }
  }

  if (listToUse.length === 0) {
    ntGardenSel.innerHTML = `<option value="__CUSTOM__">לא נמצא ${moLbl('siteShort', 'יעד')} תואם — הקלד חדש...</option>`;
    ntGardenSel.value = '__CUSTOM__';
  } else {
    const showRegSuffix = !isSpecificReg || searchedNationwide;
    ntGardenSel.innerHTML =
      `<option value="">-- נא לבחור ${moLbl('site', 'יעד')} --</option>` +
      listToUse.map(g => {
        const regTag = (showRegSuffix && g.region) ? ` [${g.region}]` : '';
        return `<option value="${escapeAttr(g.id)}">${escapeHtml(gardenNameWithAddressText(g))}${escapeHtml(regTag)}</option>`;
      }).join('') +
      `<option value="__CUSTOM__">+ הקלד שם ${moLbl('siteShort', 'יעד')} אחר...</option>`;

    if (preferredGardenId === '__CUSTOM__') {
      ntGardenSel.value = '__CUSTOM__';
    } else if (preferredGardenId && listToUse.some(g => g.id === preferredGardenId)) {
      ntGardenSel.value = preferredGardenId;
    } else {
      ntGardenSel.value = '';
    }
  }

  onGardenSelectChange();
  renderNewTicketQuickResultsList(ntGardenSel.value);
}

function getRegionalAssignee(regionVal) {
  const reg = String(regionVal || '').trim();
  const regionalMgr = areaManagersList.find(m => m.region === reg) || areaManagersList.find(m => m.region === 'ALL');
  if (regionalMgr && regionalMgr.name) {
    return regionalMgr.name;
  }
  return staffList[0] || 'לא משויך';
}

function syncNewTicketRegionalAssignee() {
  const regSel = document.getElementById('ntRegion');
  const assignedSel = document.getElementById('ntAssigned');
  if (!regSel || !assignedSel) return;
  const regVal = regSel.value || 'ALL';
  const defaultAssignee = (regVal && regVal !== 'ALL') ? getRegionalAssignee(regVal) : (assignedSel.value || '');
  assignedSel.innerHTML = buildAssigneeSelectOptionsHtml(regVal, defaultAssignee);
  if (defaultAssignee && Array.from(assignedSel.options).some(o => o.value === defaultAssignee)) {
    assignedSel.value = defaultAssignee;
  }
}

function onNewTicketRegionChange() {
  const qs = document.getElementById('ntQuickSearch');
  if (qs) qs.value = '';
  populateNewTicketTowns('ALL');
  populateNewTicketGardens();
  syncNewTicketRegionalAssignee();
}

function onGardenSelectChange() {
  const sel = document.getElementById('ntGardenSelect');
  const customInp = document.getElementById('ntCustomGarden');
  const townSel = document.getElementById('ntTownSelect');
  const townInp = document.getElementById('ntTown');
  const addrInp = document.getElementById('ntAddress');
  const addrWrap = document.getElementById('ntAddressWrapper');
  const regSel = document.getElementById('ntRegion');
  if (!sel) return;

  if (!sel.value) {
    customInp.classList.add('hidden');
    customInp.required = false;
    addrInp.value = '';
    if (addrWrap) {
      if (isManagerMode()) addrWrap.classList.remove('hidden');
      else addrWrap.classList.add('hidden');
    }
    if (townSel && townInp && townSel.value !== '__CUSTOM__') {
      townInp.classList.add('hidden');
      townInp.required = false;
    }
  } else if (sel.value === '__CUSTOM__') {
    customInp.classList.remove('hidden');
    customInp.required = true;
    const typedSearch = (document.getElementById('ntQuickSearch')?.value || '').trim();
    if (typedSearch && !customInp.value.trim()) {
      customInp.value = typedSearch;
    }
    addrInp.value = '';
    if (addrWrap) addrWrap.classList.remove('hidden');
    if (townSel && townInp) {
      if (townSel.value === 'ALL' || townSel.value === '__CUSTOM__') {
        townInp.classList.remove('hidden');
        townInp.required = true;
      } else {
        townInp.value = townSel.value;
        townInp.classList.add('hidden');
        townInp.required = false;
      }
    }
  } else {
    customInp.classList.add('hidden');
    customInp.required = false;
    if (addrWrap) {
      if (isManagerMode()) addrWrap.classList.remove('hidden');
      else addrWrap.classList.add('hidden');
    }
    const g = getAllSearchableGardens().find(x => x.id === sel.value);
    if (g) {
      if (townSel && g.town && Array.from(townSel.options).some(o => o.value === g.town)) {
        townSel.value = g.town;
      }
      if (townInp) {
        townInp.value = (g.town && g.town !== 'כללי') ? g.town : '';
        if (!townSel || townSel.value !== '__CUSTOM__') {
          townInp.classList.add('hidden');
          townInp.required = false;
        }
      }
      addrInp.value = g.address || '';
      if (g.region && regSel && Array.from(regSel.options).some(o => o.value === g.region)) {
        regSel.value = g.region;
      }
      syncNewTicketRegionalAssignee();
    }
  }
  if (typeof checkNewTicketDuplicates === 'function') checkNewTicketDuplicates();
}

function onTechSelectorChange() {
  selectedTechView = document.getElementById('techSelector').value;
  try { orgStorageSet(STORAGE_KEY_MY_TECH_NAME, selectedTechView); } catch (e) {}
  if (typeof updateUpcomingScheduleMenuUi === 'function') updateUpcomingScheduleMenuUi();
  renderAll();
}

function onManagerSelectorChange() {
  selectedManagerView = document.getElementById('leadManagerSelector').value;
  const leadRegSel = document.getElementById('leadRegionFilter');
  if (selectedManagerView === 'ALL') {
    leadRegSel.value = 'ALL';
  } else {
    const mgr = areaManagersList.find(m => m.id === selectedManagerView);
    if (mgr && mgr.region && mgr.region !== 'ALL') {
      leadRegSel.value = mgr.region;
    } else {
      leadRegSel.value = 'ALL';
    }
  }
  onLeadRegionFilterChange();
}

function onLeadRegionFilterChange() {
  const leadRegSel = document.getElementById('leadRegionFilter');
  const townSel = document.getElementById('leadTownFilter');
  const towns = getTownsForRegion(leadRegSel.value);
  townSel.innerHTML = `<option value="ALL">כל היישובים (${towns.length})</option>` +
    towns.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
  townSel.value = 'ALL';
  renderAll();
}

// ==================== SHOW ALL GARDENS TOGGLE ====================
function setShowAllGardens(val) {
  showAllGardens = Boolean(val);
  const activeCls = 'px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white transition';
  const inactiveCls = 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';

  ['tech', 'lead'].forEach(prefix => {
    const allBtn = document.getElementById(`sag-${prefix}-all`);
    const openBtn = document.getElementById(`sag-${prefix}-open`);
    if (allBtn && openBtn) {
      allBtn.className = showAllGardens ? activeCls : inactiveCls;
      openBtn.className = !showAllGardens ? activeCls : inactiveCls;
    }
  });

  renderAll();
}

function toggleGardenClosedHistory(gardenKey) {
  expandedClosedGardens[gardenKey] = !expandedClosedGardens[gardenKey];
  renderAll();
}

// ==================== CONSOLIDATED SHOPPING MODAL, INSTITUTION ROUTING & OPEN-TICKET LINKING ====================
function normalizeShoppingItem(item, idx = 0) {
  const qty = Math.max(1, parseInt(item && item.qty, 10) || 1);
  return {
    id: (item && item.id) ? String(item.id) : makeId('shp' + idx),
    name: String((item && item.name) || '').trim(),
    qty,
    category: String((item && item.category) || 'כללי').trim(),
    gardenId: String((item && item.gardenId) || '').trim(),
    gardenLabel: String((item && item.gardenLabel) || '').trim(),
    town: String((item && item.town) || '').trim(),
    region: String((item && item.region) || '').trim(),
    ticketId: String((item && item.ticketId) || '').trim(),
    ticketTitle: String((item && item.ticketTitle) || '').trim(),
    notes: String((item && item.notes) || '').trim(),
    status: (item && item.status === 'bought') ? 'bought' : 'to_buy',
    created_at: (item && item.created_at) ? String(item.created_at) : new Date().toISOString()
  };
}

function loadShoppingItemsState() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_SHOPPING_ITEMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        shoppingItems = parsed.map(normalizeShoppingItem).filter(x => x.name);
        return;
      }
    }
  } catch (e) {}
  shoppingItems = [];
}

async function persistShoppingItemsState(undoSnap = null, actionLabel = 'עודכנה רשימת הקניות') {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const payload = [{ key: 'shopping_items', value: shoppingItems, updated_at: new Date().toISOString() }];
  enqueueOfflineOp({ type: 'upsert_directory', key: 'shopping_items', payload });
  saveLocalCache();
  syncDirectoryControls();
  renderShoppingList();
  renderAll();
  const drModal = document.getElementById('dailyRouteModal');
  if (drModal && !drModal.classList.contains('hidden')) {
    renderDailyRouteModal();
    renderTruckLoadingChecklist();
  }
  if (undoSnap) {
    startUndoWindow(undoSnap, actionLabel);
  } else {
    await commitOutboxNow();
  }
}

function guessShoppingCategoryFromText(text) {
  if (window.TenantEngine && window.TenantEngine.guessCategory) {
    return window.TenantEngine.guessCategory(text);
  }
  return 'כללי';
}

function resolveShoppingItemGarden(item) {
  let g = item.gardenId ? gardensList.find(x => x.id === item.gardenId) : null;
  if (!g && item.gardenLabel) {
    g = findGardenRecord(item.gardenLabel, item.town || '');
  }
  if (!g && item.ticketId) {
    const tk = tickets.find(x => x.id === item.ticketId);
    if (tk) {
      const ctx = resolveTicketContext(tk);
      if (ctx.garden) g = ctx.garden;
    }
  }
  return {
    garden: g,
    isRouted: Boolean(g || item.gardenLabel),
    displayName: g ? gardenDisplayTitle(g) : (item.gardenLabel || `כללי / ${moLbl('vehicle', 'רכב')} (ללא ${moLbl('siteShort', 'יעד')})`),
    town: (g && g.town) || item.town || '',
    region: (g && g.region) || item.region || '',
    address: (g && g.address) || ''
  };
}

function resolveShoppingItemTicket(item) {
  if (!item || !item.ticketId) return null;
  return tickets.find(x => String(x.id) === String(item.ticketId)) || null;
}

// ==================== SMART OPEN-TICKET MATCHING FOR SHOPPING ITEMS ====================
function getDictionaryFaultKeywordsForMaterial(itemName) {
  const kwSet = new Set();
  const clean = String(itemName || '').trim();
  if (!clean) return [];
  const itemTokens = normalizeHebrewFinals(normalizeSearchText(clean))
    .split(' ')
    .filter(w => w.length >= 2);

  (materialsDictionary || []).forEach(rule => {
    const mats = Array.isArray(rule.materials) ? rule.materials : [];
    const hit = mats.some(m => {
      if (matchesSmartSearch(m, clean) || matchesSmartSearch(clean, m)) return true;
      const mNorm = normalizeHebrewFinals(normalizeSearchText(m));
      return itemTokens.some(tok => tok.length >= 3 && mNorm.includes(tok));
    });
    if (hit) {
      (rule.keywords || []).forEach(kw => { if (kw) kwSet.add(kw); });
    }
  });
  return Array.from(kwSet);
}

function findMatchingOpenTicketsForShoppingItem(itemName, category = '', gardenId = '') {
  const cleanName = String(itemName || '').trim();
  const cat = String(category || '').trim() || guessShoppingCategoryFromText(cleanName);
  const openTickets = tickets.filter(t => t.status !== 'טופלה');
  if (!openTickets.length) return [];

  // Scope: if gardenId is given, restrict strictly to that institution's open tickets
  let pool = openTickets;
  if (gardenId) {
    const targetG = gardensList.find(g => g.id === gardenId);
    pool = openTickets.filter(t => {
      const ctx = resolveTicketContext(t);
      if (ctx.garden && ctx.garden.id === gardenId) return true;
      if (targetG && (t.kindergarten === gardenTicketKey(targetG) || ctx.displayName === gardenDisplayTitle(targetG))) return true;
      return false;
    });
  }
  if (!pool.length) return [];

  const itemTokens = normalizeHebrewFinals(normalizeSearchText(cleanName))
    .split(' ')
    .filter(w => w.length >= 2 && !/^\d+$/.test(w));
  const dictKeywords = getDictionaryFaultKeywordsForMaterial(cleanName);

  const scored = [];
  pool.forEach(t => {
    const ctx = resolveTicketContext(t);
    const ticketHay = `${t.title || ''} ${t.description || ''} ${t.notes || ''}`;
    const ticketHayNorm = normalizeHebrewFinals(normalizeSearchText(ticketHay));
    const matsArr = Array.isArray(t.materials) ? t.materials : [];

    let score = 0;
    const reasons = [];

    // 1. Direct match against existing materials on the ticket
    if (cleanName && matsArr.some(m => matchesSmartSearch(m, cleanName) || matchesSmartSearch(cleanName, m.replace(/^חסר:\s*/, '')))) {
      score += 60;
      reasons.push('החלק כבר רשום בקריאה');
    }

    // 2. Direct token/word overlap between item name and ticket title/description
    const directHits = itemTokens.filter(tok => tok.length >= 3 && ticketHayNorm.includes(tok));
    if (directHits.length > 0) {
      score += 45 + Math.min(20, directHits.length * 8);
      reasons.push(`תואם לתיאור התקלה (${directHits[0]})`);
    }

    // 3. Semantic match via Smart Materials Dictionary (e.g. "ברז ניל" <-> "נזילה בכיור")
    if (dictKeywords.length > 0) {
      const kwHit = dictKeywords.find(kw => matchesSmartSearch(ticketHay, kw));
      if (kwHit) {
        score += 38;
        if (!reasons.length) reasons.push(`מתאים לסוג התקלה (${kwHit})`);
      }
    }

    // 4. Category match
    if (cat && cat !== 'כללי' && t.category === cat) {
      score += gardenId ? 28 : 18;
      if (!reasons.length) reasons.push(`אותו תחום (${cat})`);
    }

    // 5. Waiting for part boost
    if (t.status === 'ממתין לחלק' && score > 0) {
      score += 14;
    }

    // Only keep real matches (or if gardenId is specified, keep all open tickets at that garden with base score so user can still pick manually)
    const isStrongMatch = score >= 28;
    if (isStrongMatch || (gardenId && score >= 0)) {
      scored.push({
        ticket: t,
        score,
        isStrongMatch,
        reason: reasons[0] || (gardenId ? 'קריאה פתוחה במוסד זה' : 'קריאה פתוחה'),
        gardenObj: ctx.garden,
        gardenLabel: ctx.displayName || t.kindergarten || ''
      });
    }
  });

  // If no gardenId was chosen, return ONLY genuine strong matches (score >= 38) so we don't match random tickets across Israel
  const filtered = gardenId
    ? scored
    : scored.filter(x => x.score >= 38);

  return filtered.sort((a, b) => b.score - a.score);
}

function formatMaterialLabelForTicket(item) {
  const base = String((item && item.name) || '').trim();
  if (!base) return '';
  const qtyNum = Math.max(1, parseInt(item && item.qty, 10) || 1);
  const withQty = qtyNum > 1 ? `${base} (×${qtyNum})` : base;
  return (item && item.status === 'bought') ? withQty : `חסר: ${withQty}`;
}

function upsertTicketMaterialInPlace(ticketObj, item, removeMode = false) {
  if (!ticketObj || !item || !item.name) return false;
  const targetNorm = normalizeMaterialKey(item.name);
  const curMats = Array.isArray(ticketObj.materials) ? [...ticketObj.materials] : [];
  const nextMats = curMats.filter(m => {
    const clean = String(m || '').replace(/^חסר:\s*/, '').replace(/\s*\(×\d+\)\s*$/, '').trim();
    return normalizeMaterialKey(clean) !== targetNorm;
  });

  if (!removeMode) {
    const entry = formatMaterialLabelForTicket(item);
    if (entry) nextMats.push(entry);
  }

  let nextStatus = ticketObj.status;
  if (!removeMode) {
    if (item.status !== 'bought' && nextStatus === 'פתוחה') {
      nextStatus = 'ממתין לחלק';
    } else if (item.status === 'bought' && nextStatus === 'ממתין לחלק') {
      const stillMissing = nextMats.some(m => String(m || '').startsWith('חסר:'));
      if (!stillMissing) nextStatus = 'בטיפול';
    }
  } else if (nextStatus === 'ממתין לחלק') {
    const stillMissing = nextMats.some(m => String(m || '').startsWith('חסר:'));
    if (!stillMissing) nextStatus = 'בטיפול';
  }

  const idx = tickets.findIndex(x => x.id === ticketObj.id);
  if (idx < 0) return false;
  const updated = {
    ...tickets[idx],
    status: nextStatus,
    materials: nextMats
  };
  tickets[idx] = updated;
  enqueueOfflineOp({
    type: 'upsert_ticket',
    key: updated.id,
    payload: {
      id: updated.id,
      town: updated.town || extractTownFromGarden(updated.kindergarten),
      kindergarten: updated.kindergarten,
      category: updated.category,
      title: updated.title,
      description: updated.description || '',
      priority: updated.priority,
      status: updated.status,
      assigned_to: updated.assigned_to,
      materials: updated.materials || [],
      photo_before: updated.photo_before || '',
      photo_after: updated.photo_after || '',
      notes: updated.notes || ''
    }
  });
  invalidatePerfCaches();
  return true;
}

function getUncoveredWaitingTickets(waitingTicketsList) {
  if (!Array.isArray(waitingTicketsList) || !waitingTicketsList.length) return [];
  const linkedByTicket = new Map();
  shoppingItems.forEach(it => {
    if (!it.ticketId) return;
    if (!linkedByTicket.has(it.ticketId)) linkedByTicket.set(it.ticketId, new Set());
    linkedByTicket.get(it.ticketId).add(normalizeMaterialKey(it.name));
  });

  return waitingTicketsList.filter(t => {
    const linkedSet = linkedByTicket.get(t.id);
    if (!linkedSet || !linkedSet.size) return true;
    const mats = Array.isArray(t.materials) ? t.materials : [];
    if (!mats.length) return false;
    // Show ticket card only if it has materials NOT already covered by linked shopping items
    return mats.some(m => {
      const clean = String(m || '').replace(/^חסר:\s*/, '').replace(/\s*\(×\d+\)\s*$/, '').trim();
      return !linkedSet.has(normalizeMaterialKey(clean));
    });
  });
}

function openShoppingModal(defaultTab = 'list') {
  populateShopAddDropdowns();
  switchShoppingTab(defaultTab);
  renderShoppingList();
  document.getElementById('shoppingModal').classList.remove('hidden');
}

function closeShoppingModal() {
  setTimeout(() => { if (typeof restoreDailyRouteIfPinned === 'function' && !isAnyModalOpen()) restoreDailyRouteIfPinned(); }, 0);
  document.getElementById('shoppingModal').classList.add('hidden');
  flushPendingSyncIfIdle();
}

function switchShoppingTab(tab) {
  activeShoppingTab = tab;
  const listBtn = document.getElementById('shoptab-list');
  const addBtn = document.getElementById('shoptab-add');
  const listPanel = document.getElementById('shoppanel-list');
  const addPanel = document.getElementById('shoppanel-add');
  const quickFooterBtn = document.getElementById('shopQuickAddFooterBtn');

  if (tab === 'add') {
    addBtn.className = 'py-2 px-2 rounded-lg bg-purple-700 text-white shadow-sm flex items-center justify-center gap-1.5 transition';
    listBtn.className = 'py-2 px-2 rounded-lg text-slate-600 hover:bg-white/70 flex items-center justify-center gap-1.5 transition';
    addPanel.classList.remove('hidden');
    listPanel.classList.add('hidden');
    if (quickFooterBtn) quickFooterBtn.classList.add('hidden');
    populateShopAddDropdowns();
    switchShoppingAddMode(activeShoppingAddMode);
  } else {
    listBtn.className = 'py-2 px-2 rounded-lg bg-purple-700 text-white shadow-sm flex items-center justify-center gap-1.5 transition';
    addBtn.className = 'py-2 px-2 rounded-lg text-slate-600 hover:bg-white/70 flex items-center justify-center gap-1.5 transition';
    listPanel.classList.remove('hidden');
    addPanel.classList.add('hidden');
    if (quickFooterBtn) quickFooterBtn.classList.remove('hidden');
    renderShoppingList();
  }
}

function switchShoppingAddMode(mode) {
  activeShoppingAddMode = mode;
  const sBtn = document.getElementById('sam-single');
  const bBtn = document.getElementById('sam-bulk');
  const sForm = document.getElementById('shopSingleForm');
  const bPanel = document.getElementById('shopBulkPanel');
  if (mode === 'bulk') {
    bBtn.className = 'py-1.5 px-2 rounded-lg bg-purple-700 text-white shadow-xs transition';
    sBtn.className = 'py-1.5 px-2 rounded-lg text-purple-900 hover:bg-white/70 transition';
    bPanel.classList.remove('hidden');
    sForm.classList.add('hidden');
    populateShopBulkDefaultGardenOptions();
  } else {
    sBtn.className = 'py-1.5 px-2 rounded-lg bg-purple-700 text-white shadow-xs transition';
    bBtn.className = 'py-1.5 px-2 rounded-lg text-purple-900 hover:bg-white/70 transition';
    sForm.classList.remove('hidden');
    bPanel.classList.add('hidden');
    populateShopSingleGardenOptions();
    updateShopSingleTicketMatchPreview();
  }
}

function setShoppingGroupMode(mode) {
  shoppingGroupMode = mode;
  const cBtn = document.getElementById('sgm-category');
  const iBtn = document.getElementById('sgm-institution');
  if (cBtn && iBtn) {
    cBtn.className = mode === 'category'
      ? 'px-2.5 py-1.5 rounded-lg bg-purple-700 text-white transition'
      : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
    iBtn.className = mode === 'institution'
      ? 'px-2.5 py-1.5 rounded-lg bg-purple-700 text-white transition'
      : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
  }
  renderShoppingList();
}

function populateShopAddDropdowns() {
  const regSel = document.getElementById('shopSingleRegionFilter');
  if (regSel) {
    const prev = regSel.value || 'ALL';
    const regions = getAllRegions();
    regSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    regSel.value = (prev === 'ALL' || regions.includes(prev)) ? prev : 'ALL';
  }
  populateShopSingleGardenOptions();
  populateShopBulkDefaultGardenOptions();
}

function populateShopSingleGardenOptions() {
  const sel = document.getElementById('shopSingleGardenSelect');
  const countEl = document.getElementById('shopSingleGardenMatchCount');
  if (!sel) return;

  const regVal = document.getElementById('shopSingleRegionFilter')?.value || 'ALL';
  const q = (document.getElementById('shopSingleGardenSearch')?.value || '').trim();
  const prevVal = sel.value;

  let list = gardensList.filter(g => regVal === 'ALL' || g.region === regVal);
  if (q) {
    const matchFn = (g) => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''}`, q);
    list = list.filter(matchFn);
    if (!list.length && regVal !== 'ALL') {
      list = gardensList.filter(matchFn);
    }
  }
  list = list.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  if (countEl) countEl.textContent = `${list.length} ${moLbl('sites', 'אתרים')}`;

  sel.innerHTML = `<option value="">📦 כללי / חיפוש ${moLbl('task', 'משימה')} בכל הארץ</option>` +
    list.map(g => `<option value="${escapeAttr(g.id)}">${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))} (${escapeHtml(g.region)})</option>`).join('');

  if (q && list.length > 0) {
    sel.value = list[0].id;
  } else if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  }
  updateShopSingleTicketMatchPreview();
}

function populateShopBulkDefaultGardenOptions() {
  const sel = document.getElementById('shopBulkDefaultGarden');
  if (!sel) return;
  const q = (document.getElementById('shopBulkDefaultSearch')?.value || '').trim();
  const prevVal = sel.value;

  let list = gardensList.slice();
  if (q) {
    list = list.filter(g => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''}`, q));
  }
  list.sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  sel.innerHTML = `<option value="AUTO">🔍 זיהוי מוסד אוטומטי מכל שורה (או כללי)</option>` +
    `<option value="">📦 מלאי כללי / רכב</option>` +
    list.map(g => `<option value="${escapeAttr(g.id)}">${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))}</option>`).join('');

  if (q && list.length > 0) {
    sel.value = list[0].id;
    reanalyzeBulkShoppingText();
  } else if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  }
}

function renderShopSingleNameSuggestions() {
  const box = document.getElementById('shopSingleNameSuggestions');
  const inp = document.getElementById('shopSingleName');
  if (!box || !inp) return;
  const q = inp.value.trim();
  if (!q) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const allParts = getAllAvailablePresetMaterials();
  const matches = filterMaterialSuggestions(allParts, q).slice(0, 8);
  const exactExists = matches.some(m => normalizeMaterialKey(m) === normalizeMaterialKey(q));
  if (!matches.length) {
    box.innerHTML = `<div class="px-2.5 py-1.5 text-[11px] font-bold text-purple-900 bg-purple-50 rounded-lg">✨ ״${escapeHtml(q)}״ יתווסף אוטומטית למאגר החלקים בשמירה</div>`;
    box.classList.remove('hidden');
    return;
  }
  box.innerHTML = matches.map(m => `
    <button type="button" onclick="selectShopSingleMaterialSuggestion('${escapeAttr(m)}')" class="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-purple-50 text-xs font-extrabold text-slate-900 flex items-center justify-between gap-2 transition">
      <span>${moItemsIcon()} ${escapeHtml(m)}</span>
      <span class="text-[10px] font-bold text-purple-700">בחר</span>
    </button>
  `).join('') + (!exactExists ? `<div class="px-2.5 py-1 text-[10px] font-bold text-slate-500 border-t border-slate-100">או המשך עם ״${escapeHtml(q)}״ — יתווסף למאגר אוטומטית</div>` : '');
  box.classList.remove('hidden');
}

function selectShopSingleMaterialSuggestion(partName) {
  const inp = document.getElementById('shopSingleName');
  const box = document.getElementById('shopSingleNameSuggestions');
  if (inp) inp.value = partName;
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  onShopSingleNameTyping(true);
}

function onShopSingleNameTyping(hideSuggestions = false) {
  const nameVal = (document.getElementById('shopSingleName')?.value || '').trim();
  const catSel = document.getElementById('shopSingleCategory');
  if (nameVal && catSel) {
    const guessed = guessShoppingCategoryFromText(nameVal);
    if (guessed !== 'כללי') {
      catSel.value = guessed;
    }
  }
  if (!hideSuggestions) {
    renderShopSingleNameSuggestions();
  }
  debounceUi('shopSingleTicketMatch', updateShopSingleTicketMatchPreview, 120);
}

function updateShopSingleTicketMatchPreview() {
  const nameVal = (document.getElementById('shopSingleName')?.value || '').trim();
  const catVal = document.getElementById('shopSingleCategory')?.value || 'כללי';
  const gId = (document.getElementById('shopSingleGardenSelect')?.value || '').trim();
  const box = document.getElementById('shopSingleTicketMatchBox');
  const badge = document.getElementById('shopSingleTicketMatchBadge');
  const sel = document.getElementById('shopSingleTicketSelect');
  const hint = document.getElementById('shopSingleTicketMatchHint');
  if (!sel || !badge || !box) return;

  if (!nameVal && !gId) {
    box.className = 'bg-white border border-teal-200 rounded-xl p-2.5 space-y-2';
    badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600';
    badge.textContent = 'הקלד פריט לבדיקה';
    sel.innerHTML = `<option value="__AUTO__">🔍 זיהוי אוטומטי בעת הוספה</option><option value="__NONE__">🛒 רשימת קניות בלבד (ללא שיוך לקריאה)</option>`;
    if (hint) hint.textContent = 'המערכת מחפשת קריאה פתוחה מתאימה. אם לא תימצא — תישאל אם לפתוח קריאה חדשה ולנתב אליה את הפריט.';
    return;
  }

  const matches = findMatchingOpenTicketsForShoppingItem(nameVal, catVal, gId);
  const strongMatches = matches.filter(m => m.isStrongMatch);

  if (strongMatches.length > 0) {
    box.className = 'bg-emerald-50/70 border-2 border-emerald-400 rounded-xl p-2.5 space-y-2';
    badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white';
    badge.textContent = `✨ נמצאו ${strongMatches.length} התאמות פתוחות`;

    sel.innerHTML = matches.map((m, idx) => {
      const prefix = m.isStrongMatch ? '✨ ' : '📋 ';
      const instPart = gId ? '' : `[${m.gardenLabel}] `;
      return `<option value="${escapeAttr(m.ticket.id)}" ${idx === 0 ? 'selected' : ''}>${prefix}${escapeHtml(instPart)}${escapeHtml(m.ticket.title)} (${escapeHtml(m.ticket.id)} • ${escapeHtml(m.reason)})</option>`;
    }).join('') +
      `<option value="__NEW_TICKET__">➕ פתח קריאה חדשה ונתב אליה את הפריט</option>` +
      `<option value="__NONE__">🛒 שמור ברשימת קניות בלבד (ללא קריאה)</option>`;

    if (hint) hint.textContent = `הפריט ישויך אוטומטית לקריאה שנבחרה ויתווסף לחומרים החסרים שלה.`;
  } else if (matches.length > 0 && gId) {
    // Open tickets exist at this institution, but none strongly matched the item keywords
    box.className = 'bg-amber-50/80 border-2 border-amber-300 rounded-xl p-2.5 space-y-2';
    badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-200 text-amber-950';
    badge.textContent = `⚠️ אין התאמה מדויקת (${matches.length} פתוחות במוסד)`;

    sel.innerHTML =
      `<option value="__PROMPT_NEW__" selected>❓ לא נמצאה התאמה — שאל אותי אם לפתוח קריאה חדשה</option>` +
      matches.map(m => `<option value="${escapeAttr(m.ticket.id)}">📋 שייך ל: ${escapeHtml(m.ticket.title)} (${escapeHtml(m.ticket.id)})</option>`).join('') +
      `<option value="__NONE__">🛒 שמור ברשימת קניות בלבד (ללא קריאה)</option>`;

    if (hint) hint.textContent = 'לא נמצאה קריאה פתוחה שמתאימה ישירות לפריט. אפשר לבחור קריאה מהרשימה או ללחוץ הוסף כדי לפתוח קריאה חדשה.';
  } else {
    box.className = 'bg-amber-50/90 border-2 border-amber-400 rounded-xl p-2.5 space-y-2';
    badge.className = 'text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white';
    badge.textContent = '⚠️ לא נמצאה קריאה פתוחה';

    sel.innerHTML =
      `<option value="__PROMPT_NEW__" selected>❓ לא נמצאה קריאה פתוחה — שאל אותי אם לפתוח חדשה</option>` +
      `<option value="__NONE__">🛒 שמור ברשימת קניות בלבד (ללא קריאה)</option>`;

    if (hint) hint.textContent = 'בלחיצה על "הוסף לרשימת הקניות" תיפתח שאלה מהירה אם לפתוח קריאה חדשה ולנתב אליה את הפריט.';
  }
}

async function submitSingleShoppingItem(e) {
  e.preventDefault();
  const nameInp = document.getElementById('shopSingleName');
  const qtyInp = document.getElementById('shopSingleQty');
  const catSel = document.getElementById('shopSingleCategory');
  const gSel = document.getElementById('shopSingleGardenSelect');
  const notesInp = document.getElementById('shopSingleNotes');
  const ticketSel = document.getElementById('shopSingleTicketSelect');

  const name = (nameInp ? nameInp.value : '').trim();
  if (!name) return;
  const shopSugg = document.getElementById('shopSingleNameSuggestions');
  if (shopSugg) { shopSugg.classList.add('hidden'); shopSugg.innerHTML = ''; }
  ensureMaterialInCatalog(name);

  const qty = Math.max(1, parseInt(qtyInp ? qtyInp.value : '1', 10) || 1);
  const category = (catSel ? catSel.value : '') || guessShoppingCategoryFromText(name);
  const gId = (gSel ? gSel.value : '').trim();
  const gObj = gId ? gardensList.find(g => g.id === gId) : null;
  const notes = (notesInp ? notesInp.value : '').trim();

  let chosenTicketVal = ticketSel ? ticketSel.value : '__AUTO__';
  if (chosenTicketVal === '__AUTO__') {
    const autoMatches = findMatchingOpenTicketsForShoppingItem(name, category, gId);
    const topStrong = autoMatches.find(m => m.isStrongMatch);
    chosenTicketVal = topStrong ? topStrong.ticket.id : '__PROMPT_NEW__';
  }

  const draftItem = normalizeShoppingItem({
    id: makeId('shp'),
    name,
    qty,
    category,
    gardenId: gObj ? gObj.id : '',
    gardenLabel: gObj ? gardenDisplayTitle(gObj) : '',
    town: gObj ? gObj.town : '',
    region: gObj ? gObj.region : '',
    ticketId: '',
    ticketTitle: '',
    notes,
    status: 'to_buy',
    created_at: new Date().toISOString()
  });

  // Case 1: No matching open ticket found (or user chose to open a new one) -> Ask the user!
  if (chosenTicketVal === '__PROMPT_NEW__' || chosenTicketVal === '__NEW_TICKET__') {
    openShopNoTicketPromptSingle(draftItem);
    return;
  }

  // Case 2: Matched / Selected an existing open ticket -> Link & sync immediately!
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(`נוסף לרשימת הקניות: ${name}`);

  if (chosenTicketVal && chosenTicketVal !== '__NONE__') {
    const linkedTicket = tickets.find(x => String(x.id) === String(chosenTicketVal));
    if (linkedTicket) {
      const ctx = resolveTicketContext(linkedTicket);
      draftItem.ticketId = linkedTicket.id;
      draftItem.ticketTitle = linkedTicket.title;
      if (!draftItem.gardenId && ctx.garden) {
        draftItem.gardenId = ctx.garden.id;
        draftItem.gardenLabel = gardenDisplayTitle(ctx.garden);
        draftItem.town = ctx.garden.town || '';
        draftItem.region = ctx.garden.region || '';
      } else if (!draftItem.gardenLabel) {
        draftItem.gardenLabel = ctx.displayName || '';
        draftItem.town = ctx.town || '';
        draftItem.region = ctx.region || '';
      }
      upsertTicketMaterialInPlace(linkedTicket, draftItem, false);
    }
  }

  shoppingItems.unshift(draftItem);

  if (nameInp) nameInp.value = '';
  if (qtyInp) qtyInp.value = '1';
  if (notesInp) notesInp.value = '';

  switchShoppingTab('list');
  const labelSuffix = draftItem.ticketId
    ? ` 🔗 שויך לקריאה ${draftItem.ticketId}`
    : (draftItem.gardenLabel ? ` ← ${draftItem.gardenLabel}` : '');
  await persistShoppingItemsState(snap, `נוסף לקניות: ${draftItem.name}${labelSuffix}`);
}

// ==================== PROMPT MODAL: OPEN NEW TICKET WHEN NO MATCHING OPEN TICKET FOUND ====================
function openShopNoTicketPromptSingle(draftItem, existingItemId = null) {
  pendingNoTicketPromptState = {
    mode: existingItemId ? 'existing' : 'single',
    item: draftItem,
    existingItemId: existingItemId || null
  };

  document.getElementById('sntpSingleBody')?.classList.remove('hidden');
  document.getElementById('sntpBulkBody')?.classList.add('hidden');

  const hdrTitle = document.getElementById('sntpHeaderTitle');
  const hdrSub = document.getElementById('sntpHeaderSub');
  const summaryEl = document.getElementById('sntpSingleItemSummary');
  const titleInp = document.getElementById('sntpTicketTitle');
  const catSel = document.getElementById('sntpTicketCategory');
  const prioSel = document.getElementById('sntpTicketPriority');
  const gSearch = document.getElementById('sntpGardenSearch');
  const openBtn = document.getElementById('sntpOpenNewTicketBtn');
  const keepBtn = document.getElementById('sntpShoppingOnlyBtn');

  if (hdrTitle) hdrTitle.textContent = existingItemId ? 'פתיחת קריאה חדשה לפריט קנייה' : `לא נמצאה ${moLbl('taskShort', 'משימה')} פתוחה מתאימה`;
  if (hdrSub) hdrSub.textContent = `האם לפתוח ${moLbl('taskShort', 'משימה')} חדשה ולנתב אליה את הפריט?`;

  const qtyText = draftItem.qty > 1 ? ` (×${draftItem.qty})` : '';
  if (summaryEl) summaryEl.textContent = `${getCategoryIcon(draftItem.category)} ${draftItem.name}${qtyText}${draftItem.notes ? ' — ' + draftItem.notes : ''}`;
  if (titleInp) titleInp.value = `נדרש: ${draftItem.name}${qtyText}`;
  if (catSel) catSel.value = draftItem.category || 'כללי';
  if (prioSel) prioSel.value = 'רגילה';
  if (gSearch) gSearch.value = '';

  if (openBtn) openBtn.textContent = '✅ כן, פתח קריאה חדשה ונתב אליה';
  if (keepBtn) keepBtn.textContent = existingItemId ? 'ביטול' : '🛒 לא, שמור לקניות בלבד';

  populateSntpGardenOptions(draftItem.gardenId || '');
  document.getElementById('shopNoTicketPromptModal')?.classList.remove('hidden');
}

function populateSntpGardenOptions(preferredGardenId = null) {
  const sel = document.getElementById('sntpGardenSelect');
  if (!sel) return;
  const q = (document.getElementById('sntpGardenSearch')?.value || '').trim();
  const prevVal = preferredGardenId !== null ? preferredGardenId : sel.value;

  let list = gardensList.slice();
  if (q) {
    list = list.filter(g => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''}`, q));
  }
  list.sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  sel.innerHTML = `<option value="">⚠️ בחר ${moLbl('site', 'יעד')}...</option>` +
    list.map(g => `<option value="${escapeAttr(g.id)}">${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))} (${escapeHtml(g.region)})</option>`).join('');

  if (q && list.length > 0) {
    sel.value = list[0].id;
  } else if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  }
  renderSntpOtherOpenTicketsForGarden();
}

function renderSntpOtherOpenTicketsForGarden() {
  const box = document.getElementById('sntpOtherTicketsBox');
  const listEl = document.getElementById('sntpOtherTicketsList');
  const gId = (document.getElementById('sntpGardenSelect')?.value || '').trim();
  if (!box || !listEl) return;

  if (!gId) {
    box.classList.add('hidden');
    return;
  }
  const targetG = gardensList.find(g => g.id === gId);
  const openAtGarden = targetG ? getActiveTicketsForGardenObj(targetG) : [];
  if (!openAtGarden.length) {
    box.classList.add('hidden');
    return;
  }

  listEl.innerHTML = openAtGarden.slice(0, 5).map(t => `
    <button type="button" onclick="linkPromptItemToExistingTicket('${escapeAttr(t.id)}')" class="w-full text-right bg-white hover:bg-teal-100/70 border border-teal-200 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 transition">
      <div class="min-w-0">
        <div class="text-xs font-extrabold text-slate-900 truncate">${escapeHtml(t.title)}</div>
        <div class="text-[10px] text-slate-500 font-bold">${escapeHtml(t.id)} • ${escapeHtml(t.category || 'כללי')} • ${escapeHtml(t.status)}</div>
      </div>
      <span class="shrink-0 bg-teal-700 text-white text-[10px] font-extrabold px-2 py-1 rounded-lg">🔗 שייך לכאן</span>
    </button>
  `).join('');
  box.classList.remove('hidden');
}

async function linkPromptItemToExistingTicket(ticketId) {
  if (!pendingNoTicketPromptState || !pendingNoTicketPromptState.item) return;
  const linkedTicket = tickets.find(x => String(x.id) === String(ticketId));
  if (!linkedTicket) return;

  const state = pendingNoTicketPromptState;
  closeShopNoTicketPromptModal();

  await flushPreviousUndoIfPending();
  const ctx = resolveTicketContext(linkedTicket);
  const item = { ...state.item };
  item.ticketId = linkedTicket.id;
  item.ticketTitle = linkedTicket.title;
  if (ctx.garden) {
    item.gardenId = ctx.garden.id;
    item.gardenLabel = gardenDisplayTitle(ctx.garden);
    item.town = ctx.garden.town || '';
    item.region = ctx.garden.region || '';
  }

  const snap = cloneStateSnapshot(`שויך "${item.name}" לקריאה ${linkedTicket.id}`);
  upsertTicketMaterialInPlace(linkedTicket, item, false);

  if (state.mode === 'existing' && state.existingItemId) {
    const idx = shoppingItems.findIndex(x => x.id === state.existingItemId);
    if (idx >= 0) shoppingItems[idx] = item;
  } else {
    shoppingItems.unshift(item);
    const nameInp = document.getElementById('shopSingleName');
    const qtyInp = document.getElementById('shopSingleQty');
    const notesInp = document.getElementById('shopSingleNotes');
    if (nameInp) nameInp.value = '';
    if (qtyInp) qtyInp.value = '1';
    if (notesInp) notesInp.value = '';
    switchShoppingTab('list');
  }

  await persistShoppingItemsState(snap, `🔗 שויך "${item.name}" לקריאה ${linkedTicket.id}`);
}

function openShopNoTicketPromptBulk(unmatchedDrafts, alreadyLinkedDrafts) {
  pendingNoTicketPromptState = {
    mode: 'bulk',
    bulkUnmatched: unmatchedDrafts.map(d => ({
      ...d,
      createTicket: Boolean(d.gardenId),
      newTicketTitle: `נדרש: ${d.name}${d.qty > 1 ? ' (×' + d.qty + ')' : ''}`
    })),
    bulkLinked: alreadyLinkedDrafts
  };

  document.getElementById('sntpSingleBody')?.classList.add('hidden');
  document.getElementById('sntpBulkBody')?.classList.remove('hidden');

  const hdrTitle = document.getElementById('sntpHeaderTitle');
  const hdrSub = document.getElementById('sntpHeaderSub');
  const bulkIntro = document.getElementById('sntpBulkIntro');
  const openBtn = document.getElementById('sntpOpenNewTicketBtn');
  const keepBtn = document.getElementById('sntpShoppingOnlyBtn');

  if (hdrTitle) hdrTitle.textContent = `לא נמצאה קריאה פתוחה ל-${unmatchedDrafts.length} פריטים`;
  if (hdrSub) hdrSub.textContent = alreadyLinkedDrafts.length > 0
    ? `(${alreadyLinkedDrafts.length} פריטים אחרים שויכו אוטומטית לקריאות פתוחות)`
    : 'האם לפתוח עבורם קריאות חדשות ולנתב אליהן את הפריטים?';
  if (bulkIntro) bulkIntro.textContent = `ל-${unmatchedDrafts.length} פריטים מהרשימה לא נמצאה קריאה פתוחה מתאימה:`;
  if (openBtn) openBtn.textContent = '✅ פתח קריאות למסומנים ושמור הכל';
  if (keepBtn) keepBtn.textContent = '🛒 שמור את כולם לקניות בלבד';

  renderSntpBulkItemsList();
  document.getElementById('shopNoTicketPromptModal')?.classList.remove('hidden');
}

function renderSntpBulkItemsList() {
  const container = document.getElementById('sntpBulkItemsList');
  if (!container || !pendingNoTicketPromptState || pendingNoTicketPromptState.mode !== 'bulk') return;
  const sortedGardens = gardensList.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  container.innerHTML = pendingNoTicketPromptState.bulkUnmatched.map((it, idx) => `
    <div class="p-2.5 rounded-xl border ${it.createTicket ? 'bg-teal-50/60 border-teal-400' : 'bg-slate-50 border-slate-200'} space-y-1.5">
      <div class="flex items-center gap-2">
        <input type="checkbox" ${it.createTicket ? 'checked' : ''} onchange="updateSntpBulkRow(${idx}, 'createTicket', this.checked)" class="w-4 h-4 accent-teal-700 shrink-0 cursor-pointer" />
        <span class="text-xs font-extrabold text-slate-900 flex-1">${getCategoryIcon(it.category)} ${escapeHtml(it.name)}${it.qty > 1 ? ' (×' + it.qty + ')' : ''}</span>
        <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${it.createTicket ? 'bg-teal-700 text-white' : 'bg-slate-200 text-slate-600'}">${it.createTicket ? '➕ יפתח קריאה' : '🛒 קניות בלבד'}</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <select onchange="updateSntpBulkRow(${idx}, 'gardenId', this.value)" class="${it.gardenId ? 'bg-white border-teal-300' : 'bg-amber-50 border-amber-400'} border rounded-lg px-2 py-1 text-[11px] font-extrabold text-slate-900 outline-none">
          <option value="" ${!it.gardenId ? 'selected' : ''}>⚠️ בחר מוסד...</option>
          ${sortedGardens.map(g => `<option value="${escapeAttr(g.id)}" ${it.gardenId === g.id ? 'selected' : ''}>${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))}</option>`).join('')}
        </select>
        <input value="${escapeAttr(it.newTicketTitle)}" onchange="updateSntpBulkRow(${idx}, 'newTicketTitle', this.value)" placeholder="כותרת קריאה..." class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 outline-none" />
      </div>
    </div>
  `).join('');
}

function updateSntpBulkRow(idx, field, value) {
  if (!pendingNoTicketPromptState || pendingNoTicketPromptState.mode !== 'bulk') return;
  const row = pendingNoTicketPromptState.bulkUnmatched[idx];
  if (!row) return;
  row[field] = value;
  if (field === 'gardenId' && value) {
    const g = gardensList.find(x => x.id === value);
    row.gardenLabel = g ? gardenDisplayTitle(g) : '';
    row.createTicket = true;
  }
  renderSntpBulkItemsList();
}

function closeShopNoTicketPromptModal() {
  document.getElementById('shopNoTicketPromptModal')?.classList.add('hidden');
  pendingNoTicketPromptState = null;
}

function createNewTicketRecordForShoppingItem(item, gardenObj, customTitle = '', customCategory = '', customPriority = 'רגילה') {
  const qtySuffix = item.qty > 1 ? ` (×${item.qty})` : '';
  const finalCat = customCategory || item.category || 'כללי';
  const finalTitle = (customTitle || '').trim() || `נדרש: ${item.name}${qtySuffix}`;
  const matLabel = formatMaterialLabelForTicket(item);

  const newTicket = {
    id: generateUniqueTicketId(),
    town: gardenObj.town || 'כללי',
    kindergarten: gardenTicketKey(gardenObj),
    category: finalCat,
    title: finalTitle,
    description: item.notes ? `נפתח מרשימת קניות • ${item.notes}` : 'נפתח אוטומטית מרשימת הקניות',
    priority: customPriority || 'רגילה',
    status: item.status === 'bought' ? 'בטיפול' : 'ממתין לחלק',
    assigned_to: getRegionalAssignee(gardenObj.region),
    materials: matLabel ? [matLabel] : [],
    photo_before: '',
    photo_after: '',
    notes: '',
    created_at: new Date().toISOString()
  };

  tickets.unshift(newTicket);
  invalidatePerfCaches();
  enqueueOfflineOp({
    type: 'upsert_ticket',
    key: newTicket.id,
    payload: {
      id: newTicket.id,
      town: newTicket.town,
      kindergarten: newTicket.kindergarten,
      category: newTicket.category,
      title: newTicket.title,
      description: newTicket.description,
      priority: newTicket.priority,
      status: newTicket.status,
      assigned_to: newTicket.assigned_to,
      materials: newTicket.materials,
      photo_before: '',
      photo_after: '',
      notes: ''
    }
  });
  return newTicket;
}

async function confirmShopNoTicketOpenNew() {
  if (!pendingNoTicketPromptState) return;
  const state = pendingNoTicketPromptState;

  if (state.mode === 'single' || state.mode === 'existing') {
    const gId = (document.getElementById('sntpGardenSelect')?.value || '').trim();
    const gObj = gId ? gardensList.find(g => g.id === gId) : null;
    if (!gObj) {
      alert('נא לבחור מוסד שאליו תיפתח הקריאה החדשה.');
      document.getElementById('sntpGardenSelect')?.focus();
      return;
    }

    const customTitle = (document.getElementById('sntpTicketTitle')?.value || '').trim();
    const customCat = document.getElementById('sntpTicketCategory')?.value || state.item.category || 'כללי';
    const customPrio = document.getElementById('sntpTicketPriority')?.value || 'רגילה';

    closeShopNoTicketPromptModal();
    await flushPreviousUndoIfPending();

    const snap = cloneStateSnapshot(`נפתחה קריאה חדשה ל-${gardenDisplayTitle(gObj)} ושויך פריט: ${state.item.name}`);
    const item = {
      ...state.item,
      category: customCat,
      gardenId: gObj.id,
      gardenLabel: gardenDisplayTitle(gObj),
      town: gObj.town || '',
      region: gObj.region || ''
    };

    const newTicket = createNewTicketRecordForShoppingItem(item, gObj, customTitle, customCat, customPrio);
    item.ticketId = newTicket.id;
    item.ticketTitle = newTicket.title;

    if (state.mode === 'existing' && state.existingItemId) {
      const idx = shoppingItems.findIndex(x => x.id === state.existingItemId);
      if (idx >= 0) shoppingItems[idx] = item;
    } else {
      shoppingItems.unshift(item);
      const nameInp = document.getElementById('shopSingleName');
      const qtyInp = document.getElementById('shopSingleQty');
      const notesInp = document.getElementById('shopSingleNotes');
      if (nameInp) nameInp.value = '';
      if (qtyInp) qtyInp.value = '1';
      if (notesInp) notesInp.value = '';
      switchShoppingTab('list');
    }

    if (newTicket.priority === 'דחופה') {
      dispatchUrgentTicketAlert(newTicket);
    }
    await persistShoppingItemsState(snap, `✅ נפתחה קריאה ${newTicket.id} ב${gardenDisplayTitle(gObj)} ונותב אליה: ${item.name}`);
    return;
  }

  // Bulk mode
  const rowsToCreate = state.bulkUnmatched.filter(r => r.createTicket);
  if (rowsToCreate.some(r => !r.gardenId)) {
    alert('יש פריטים מסומנים לפתיחת קריאה שעדיין לא נבחר להם מוסד. נא לבחור מוסד או לבטל סימון.');
    return;
  }

  closeShopNoTicketPromptModal();
  await finalizeBulkShoppingCommit(state.bulkLinked, state.bulkUnmatched, true);
}

async function confirmShopNoTicketKeepShoppingOnly() {
  if (!pendingNoTicketPromptState) return;
  const state = pendingNoTicketPromptState;
  closeShopNoTicketPromptModal();

  if (state.mode === 'existing') {
    return;
  }

  if (state.mode === 'single') {
    await flushPreviousUndoIfPending();
    const snap = cloneStateSnapshot(`נוסף לרשימת הקניות: ${state.item.name}`);
    shoppingItems.unshift(state.item);
    const nameInp = document.getElementById('shopSingleName');
    const qtyInp = document.getElementById('shopSingleQty');
    const notesInp = document.getElementById('shopSingleNotes');
    if (nameInp) nameInp.value = '';
    if (qtyInp) qtyInp.value = '1';
    if (notesInp) notesInp.value = '';
    switchShoppingTab('list');
    await persistShoppingItemsState(snap, `🛒 נוסף לקניות: ${state.item.name}`);
    return;
  }

  // Bulk mode -> keep all unmatched items as shopping-only, still link the already-linked ones!
  await finalizeBulkShoppingCommit(state.bulkLinked, state.bulkUnmatched, false);
}

// ==================== BULK SHOPPING LIST PARSER & SMART INSTITUTION + TICKET ROUTING ====================
function matchInstitutionInShoppingLine(lineText) {
  const clean = String(lineText || '').trim();
  if (!clean) return null;

  const normLine = normalizeHebrewFinals(normalizeSearchText(clean));
  if (!normLine) return null;

  let bestGarden = null;
  let bestScore = 0;

  for (let i = 0; i < gardensList.length; i++) {
    const g = gardensList[i];
    const disp = gardenDisplayTitle(g);
    const dispNorm = normalizeHebrewFinals(normalizeSearchText(disp));
    const bareNorm = dispNorm.replace(/^(גנ|גני|מעונ|מוסד)\s+/, '').trim();
    const townNorm = normalizeHebrewFinals(normalizeSearchText(g.town || ''));
    let score = 0;

    if (dispNorm.length >= 3 && normLine.includes(dispNorm)) {
      score += 100 + dispNorm.length;
    } else if (bareNorm.length >= 2) {
      const patterns = [`גנ ${bareNorm}`, `בגנ ${bareNorm}`, `לגנ ${bareNorm}`, `מעונ ${bareNorm}`, `במעונ ${bareNorm}`];
      if (patterns.some(p => normLine.includes(p))) {
        score += 75 + bareNorm.length;
      } else if (townNorm && townNorm !== 'כללי' && normLine.includes(townNorm) && normLine.includes(bareNorm)) {
        score += 70 + bareNorm.length;
      }
    }

    if (score > 0 && townNorm && townNorm !== 'כללי' && normLine.includes(townNorm)) {
      score += 35;
    }

    if (score > bestScore) {
      bestScore = score;
      bestGarden = g;
    }
  }

  return bestScore >= 65 ? bestGarden : null;
}

function extractQtyAndCleanShoppingName(rawItemText, matchedGarden) {
  let s = String(rawItemText || '').trim();
  s = s.replace(/^(?:\d{1,2}[.)]\s+|[•●▪\-*]+\s+)/, '').trim();

  if (matchedGarden) {
    const disp = gardenDisplayTitle(matchedGarden);
    const bare = disp.replace(/^(גן|גני|מעון)\s+/, '').trim();
    const toRemove = [disp, `בגן ${bare}`, `לגן ${bare}`, `גן ${bare}`, `מעון ${bare}`, matchedGarden.town];
    toRemove.forEach(tok => {
      if (tok && tok.length >= 2) {
        s = s.split(tok).join(' ');
      }
    });
  }

  s = s.replace(/^[\s:\-–—,|]+|[\s:\-–—,|]+$/g, '').trim();

  let qty = 1;
  const leadQty = s.match(/^(\d{1,3})\s*(?:x|×|יח['"׳]?|יחידות|חתיכות|מטר)?\s+(.+)$/i);
  if (leadQty) {
    const num = parseInt(leadQty[1], 10);
    if (num >= 1 && num <= 500) {
      qty = num;
      s = leadQty[2].trim();
    }
  } else {
    const trailQty = s.match(/^(.+?)\s*(?:[x×]\s*(\d{1,3})|\((\d{1,3})\)|[-–]\s*(\d{1,3})\s*(?:יח['"׳]?|יחידות)?)$/i);
    if (trailQty) {
      const num = parseInt(trailQty[2] || trailQty[3] || trailQty[4], 10);
      if (num >= 1 && num <= 500) {
        qty = num;
        s = trailQty[1].trim();
      }
    }
  }

  s = s.replace(/^[\s:\-–—,|]+|[\s:\-–—,|]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  return { name: s, qty };
}

function parseBulkShoppingListText(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const defVal = document.getElementById('shopBulkDefaultGarden')?.value || 'AUTO';
  const defaultGarden = (defVal && defVal !== 'AUTO') ? gardensList.find(g => g.id === defVal) : null;

  let activeHeaderGarden = defaultGarden;
  const results = [];

  lines.forEach((rawLine, idx) => {
    const cleanedLine = rawLine.replace(/^[•●▪\-*]+\s*/, '').trim();
    if (!cleanedLine) return;

    const lineGarden = matchInstitutionInShoppingLine(cleanedLine);
    if (lineGarden) {
      const strippedCheck = extractQtyAndCleanShoppingName(cleanedLine, lineGarden);
      if (!strippedCheck.name || strippedCheck.name.length < 2) {
        activeHeaderGarden = lineGarden;
        return;
      }
    }

    const assignedGarden = lineGarden || activeHeaderGarden || defaultGarden || null;
    const { name, qty } = extractQtyAndCleanShoppingName(cleanedLine, lineGarden);
    if (!name || name.length < 2) return;

    const category = guessShoppingCategoryFromText(name);
    const gId = assignedGarden ? assignedGarden.id : '';
    const matches = findMatchingOpenTicketsForShoppingItem(name, category, gId);
    const topStrong = matches.find(m => m.isStrongMatch);

    let finalGarden = assignedGarden;
    if (!finalGarden && topStrong && topStrong.gardenObj) {
      finalGarden = topStrong.gardenObj;
    }

    results.push({
      id: makeId('sbd' + idx),
      selected: true,
      name,
      qty,
      category,
      gardenId: finalGarden ? finalGarden.id : '',
      gardenLabel: finalGarden ? gardenDisplayTitle(finalGarden) : '',
      ticketId: topStrong ? topStrong.ticket.id : '__PROMPT_NEW__',
      matchedTicketReason: topStrong ? topStrong.reason : ''
    });
  });

  return results;
}

function reanalyzeBulkShoppingText() {
  const raw = document.getElementById('shopBulkTextarea')?.value || '';
  const wrap = document.getElementById('shopBulkPreviewWrapper');
  if (!raw.trim()) {
    parsedBulkShoppingDrafts = [];
    if (wrap) wrap.classList.add('hidden');
    return;
  }
  parsedBulkShoppingDrafts = parseBulkShoppingListText(raw);
  if (wrap) wrap.classList.remove('hidden');
  renderBulkShoppingPreview();
}

function renderBulkShoppingPreview() {
  const listEl = document.getElementById('shopBulkPreviewList');
  const countEl = document.getElementById('shopBulkParsedCount');
  const unroutedBadge = document.getElementById('shopBulkUnroutedBadge');
  const saveBtn = document.getElementById('shopBulkSaveBtn');
  if (!listEl) return;

  const selected = parsedBulkShoppingDrafts.filter(x => x.selected);
  const unmatchedCount = selected.filter(x => !x.ticketId || x.ticketId === '__PROMPT_NEW__').length;

  if (countEl) countEl.textContent = String(parsedBulkShoppingDrafts.length);
  if (unroutedBadge) {
    if (unmatchedCount > 0) {
      unroutedBadge.textContent = `⚠️ ${unmatchedCount} ללא קריאה פתוחה (ישאל לפתוח)`;
      unroutedBadge.classList.remove('hidden');
    } else {
      unroutedBadge.classList.add('hidden');
    }
  }

  if (saveBtn) {
    saveBtn.disabled = selected.length === 0;
    saveBtn.textContent = selected.length > 0
      ? `✅ הוסף ${selected.length} ${selected.length === 1 ? 'פריט' : 'פריטים'} לרשימת הקניות`
      : 'בחר לפחות פריט אחד להוספה';
    saveBtn.className = selected.length > 0
      ? 'w-full bg-purple-700 hover:bg-purple-800 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition'
      : 'w-full bg-slate-300 text-slate-600 font-extrabold text-xs sm:text-sm py-3 rounded-xl cursor-not-allowed';
  }

  const categories = getActiveTemplateCategories();
  const sortedGardens = gardensList.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  if (!parsedBulkShoppingDrafts.length) {
    listEl.innerHTML = `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">לא זוהו פריטים להוספה</div>`;
    return;
  }

  listEl.innerHTML = parsedBulkShoppingDrafts.map((it, idx) => {
    const candMatches = findMatchingOpenTicketsForShoppingItem(it.name, it.category, it.gardenId);
    const hasLinkedTicket = it.ticketId && it.ticketId !== '__PROMPT_NEW__' && it.ticketId !== '__NONE__';
    const ticketSelCls = hasLinkedTicket
      ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
      : (it.ticketId === '__NONE__' ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-amber-50 border-amber-400 text-amber-950');

    return `
      <div class="p-2.5 rounded-xl border ${it.selected ? 'bg-white border-purple-300 shadow-2xs' : 'bg-slate-50 border-slate-200 opacity-60'} space-y-2">
        <div class="flex items-center gap-2">
          <input type="checkbox" ${it.selected ? 'checked' : ''} onchange="updateBulkShoppingDraft(${idx}, 'selected', this.checked)" class="w-4 h-4 accent-purple-700 shrink-0 cursor-pointer" />
          <input value="${escapeAttr(it.name)}" onchange="updateBulkShoppingDraft(${idx}, 'name', this.value)" class="flex-1 min-w-0 bg-slate-50 border border-slate-200 focus:border-purple-600 rounded-lg px-2 py-1 text-xs font-extrabold text-slate-900 outline-none" />
          <input type="number" min="1" max="999" value="${it.qty}" onchange="updateBulkShoppingDraft(${idx}, 'qty', this.value)" title="כמות" class="w-14 bg-slate-50 border border-slate-200 rounded-lg px-1.5 py-1 text-xs font-extrabold text-center text-slate-900 outline-none" />
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-[1fr_125px] gap-1.5">
          <select onchange="updateBulkShoppingDraft(${idx}, 'gardenId', this.value)" class="${it.gardenId ? 'bg-teal-50 border-teal-300 text-teal-950' : 'bg-slate-50 border-slate-300 text-slate-700'} border rounded-lg px-2 py-1 text-[11px] font-extrabold outline-none">
            <option value="" ${!it.gardenId ? 'selected' : ''}>📦 כללי / ללא ${moLbl('siteShort', 'יעד')}</option>
            ${sortedGardens.map(g => `<option value="${escapeAttr(g.id)}" ${it.gardenId === g.id ? 'selected' : ''}>${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))}</option>`).join('')}
          </select>
          <select onchange="updateBulkShoppingDraft(${idx}, 'category', this.value)" class="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800 outline-none">
            ${categories.map(c => `<option value="${escapeAttr(c)}" ${it.category === c ? 'selected' : ''}>${getCategoryIcon(c)} ${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>
        <select onchange="updateBulkShoppingDraft(${idx}, 'ticketId', this.value)" class="w-full ${ticketSelCls} border rounded-lg px-2 py-1 text-[11px] font-extrabold outline-none">
          <option value="__PROMPT_NEW__" ${it.ticketId === '__PROMPT_NEW__' ? 'selected' : ''}>⚠️ לא נמצאה קריאה פתוחה — שאל אותי אם לפתוח חדשה</option>
          ${candMatches.map(m => `<option value="${escapeAttr(m.ticket.id)}" ${it.ticketId === m.ticket.id ? 'selected' : ''}>🔗 שייך לקריאה: ${escapeHtml(m.ticket.title)} (${escapeHtml(m.ticket.id)})</option>`).join('')}
          <option value="__NONE__" ${it.ticketId === '__NONE__' ? 'selected' : ''}>🛒 רשימת קניות בלבד (ללא קריאה)</option>
        </select>
      </div>
    `;
  }).join('');
}

function updateBulkShoppingDraft(idx, field, value) {
  const item = parsedBulkShoppingDrafts[idx];
  if (!item) return;
  if (field === 'qty') {
    item.qty = Math.max(1, parseInt(value, 10) || 1);
  } else if (field === 'gardenId') {
    item.gardenId = String(value || '');
    const g = item.gardenId ? gardensList.find(x => x.id === item.gardenId) : null;
    item.gardenLabel = g ? gardenDisplayTitle(g) : '';
    // Re-match open ticket for new institution
    const matches = findMatchingOpenTicketsForShoppingItem(item.name, item.category, item.gardenId);
    const topStrong = matches.find(m => m.isStrongMatch);
    item.ticketId = topStrong ? topStrong.ticket.id : '__PROMPT_NEW__';
  } else if (field === 'name' || field === 'category') {
    item[field] = value;
    const matches = findMatchingOpenTicketsForShoppingItem(item.name, item.category, item.gardenId);
    const topStrong = matches.find(m => m.isStrongMatch);
    item.ticketId = topStrong ? topStrong.ticket.id : '__PROMPT_NEW__';
  } else {
    item[field] = value;
  }
  renderBulkShoppingPreview();
}

async function pasteBulkShoppingFromClipboard() {
  const ta = document.getElementById('shopBulkTextarea');
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      const txt = await navigator.clipboard.readText();
      if (txt && txt.trim()) {
        ta.value = txt.trim();
        reanalyzeBulkShoppingText();
        return;
      }
    }
  } catch (e) {}
  if (ta) ta.focus();
}

function clearBulkShoppingInput() {
  const ta = document.getElementById('shopBulkTextarea');
  if (ta) ta.value = '';
  parsedBulkShoppingDrafts = [];
  document.getElementById('shopBulkPreviewWrapper')?.classList.add('hidden');
}

async function commitBulkShoppingItems() {
  const toAdd = parsedBulkShoppingDrafts.filter(x => x.selected && x.name && x.name.trim());
  if (!toAdd.length) return;

  const unmatchedForPrompt = toAdd.filter(d => !d.ticketId || d.ticketId === '__PROMPT_NEW__');
  const alreadyHandled = toAdd.filter(d => d.ticketId && d.ticketId !== '__PROMPT_NEW__');

  if (unmatchedForPrompt.length > 0) {
    openShopNoTicketPromptBulk(unmatchedForPrompt, alreadyHandled);
    return;
  }

  await finalizeBulkShoppingCommit(alreadyHandled, [], false);
}

async function finalizeBulkShoppingCommit(handledDrafts, unmatchedDrafts, openNewTicketsForChecked = false) {
  await flushPreviousUndoIfPending();
  const totalCount = handledDrafts.length + unmatchedDrafts.length;
  const snap = cloneStateSnapshot(`נוספו ${totalCount} פריטים לרשימת הקניות`);

  const nowIso = new Date().toISOString();
  const createdItems = [];
  let openedTicketsCount = 0;
  let linkedTicketsCount = 0;

  const processDraft = (d, idx, shouldCreateNewTicket) => {
    const g = d.gardenId ? gardensList.find(x => x.id === d.gardenId) : null;
    const item = normalizeShoppingItem({
      id: makeId('shp' + idx),
      name: d.name.trim(),
      qty: d.qty,
      category: d.category || 'כללי',
      gardenId: g ? g.id : '',
      gardenLabel: g ? gardenDisplayTitle(g) : '',
      town: g ? g.town : '',
      region: g ? g.region : '',
      ticketId: '',
      ticketTitle: '',
      notes: '',
      status: 'to_buy',
      created_at: nowIso
    });

    if (shouldCreateNewTicket && g) {
      const newTk = createNewTicketRecordForShoppingItem(item, g, d.newTicketTitle || '', item.category, 'רגילה');
      item.ticketId = newTk.id;
      item.ticketTitle = newTk.title;
      openedTicketsCount++;
    } else if (d.ticketId && d.ticketId !== '__NONE__' && d.ticketId !== '__PROMPT_NEW__') {
      const existingTk = tickets.find(x => String(x.id) === String(d.ticketId));
      if (existingTk) {
        const ctx = resolveTicketContext(existingTk);
        item.ticketId = existingTk.id;
        item.ticketTitle = existingTk.title;
        if (!item.gardenId && ctx.garden) {
          item.gardenId = ctx.garden.id;
          item.gardenLabel = gardenDisplayTitle(ctx.garden);
          item.town = ctx.garden.town || '';
          item.region = ctx.garden.region || '';
        }
        upsertTicketMaterialInPlace(existingTk, item, false);
        linkedTicketsCount++;
      }
    }

    createdItems.push(item);
  };

  handledDrafts.forEach((d, i) => processDraft(d, i, false));
  unmatchedDrafts.forEach((d, i) => processDraft(d, handledDrafts.length + i, Boolean(openNewTicketsForChecked && d.createTicket)));

  shoppingItems = [...createdItems, ...shoppingItems];
  clearBulkShoppingInput();
  switchShoppingTab('list');

  const summaryParts = [`נוספו ${createdItems.length} פריטים`];
  if (linkedTicketsCount > 0) summaryParts.push(`${linkedTicketsCount} שויכו לקריאות`);
  if (openedTicketsCount > 0) summaryParts.push(`נפתחו ${openedTicketsCount} קריאות חדשות`);
  await persistShoppingItemsState(snap, summaryParts.join(' • '));
}

// ==================== SHOPPING ITEM ACTIONS (TOGGLE BOUGHT, DELIVER, DELETE, LINK TO TICKET, ROUTE) ====================
async function toggleShoppingItemBought(itemId) {
  const idx = shoppingItems.findIndex(x => x.id === itemId);
  if (idx < 0) return;
  await flushPreviousUndoIfPending();
  const item = shoppingItems[idx];
  const nextStatus = item.status === 'bought' ? 'to_buy' : 'bought';
  const snap = cloneStateSnapshot(nextStatus === 'bought' ? `סומן כנקנה: ${item.name}` : `הוחזר לקנייה: ${item.name}`);
  const updatedItem = { ...item, status: nextStatus };
  shoppingItems[idx] = updatedItem;

  const linkedTicket = resolveShoppingItemTicket(updatedItem);
  if (linkedTicket) {
    upsertTicketMaterialInPlace(linkedTicket, updatedItem, false);
  }

  await persistShoppingItemsState(snap, nextStatus === 'bought' ? `✅ נקנה: ${item.name}` : `🛒 הוחזר לקנייה: ${item.name}`);
}

async function markShoppingItemDelivered(itemId) {
  const item = shoppingItems.find(x => x.id === itemId);
  if (!item) return;
  await flushPreviousUndoIfPending();
  const res = resolveShoppingItemGarden(item);
  const label = `נמסר/הושלם: ${item.name}${res.isRouted ? ' (' + res.displayName + ')' : ''}`;
  const snap = cloneStateSnapshot(label);

  const linkedTicket = resolveShoppingItemTicket(item);
  if (linkedTicket) {
    upsertTicketMaterialInPlace(linkedTicket, { ...item, status: 'bought' }, false);
  }

  shoppingItems = shoppingItems.filter(x => x.id !== itemId);
  await persistShoppingItemsState(snap, label);
}

async function deleteShoppingItem(itemId) {
  const item = shoppingItems.find(x => x.id === itemId);
  if (!item) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(`הוסר פריט קנייה: ${item.name}`);

  const linkedTicket = resolveShoppingItemTicket(item);
  if (linkedTicket) {
    upsertTicketMaterialInPlace(linkedTicket, item, true);
  }

  shoppingItems = shoppingItems.filter(x => x.id !== itemId);
  await persistShoppingItemsState(snap, `הוסר מרשימת הקניות: ${item.name}`);
}

function openWorkModalFromShoppingTicket(ticketId) {
  if (!ticketId) return;
  closeShoppingModal();
  if (typeof openWorkModal === 'function') {
    openWorkModal(ticketId);
  }
}

// ==================== LINK EXISTING SHOPPING ITEM TO AN OPEN TICKET MODAL ====================
function openShoppingLinkTicketModal(itemId) {
  const item = shoppingItems.find(x => x.id === itemId);
  if (!item) return;

  activeLinkingShoppingItemId = itemId;
  selectedLinkTicketId = item.ticketId || '';

  const lbl = document.getElementById('sltmItemLabel');
  if (lbl) {
    const res = resolveShoppingItemGarden(item);
    const qtyText = item.qty > 1 ? ` (×${item.qty})` : '';
    lbl.textContent = `${getCategoryIcon(item.category)} ${item.name}${qtyText}${res.isRouted ? ' • 🏫 ' + res.displayName : ''}`;
  }
  const searchInp = document.getElementById('sltmSearchInput');
  if (searchInp) searchInp.value = '';
  const scopeSel = document.getElementById('sltmScopeSelect');
  if (scopeSel) scopeSel.value = 'SMART';

  renderShoppingLinkTicketsList();
  document.getElementById('shoppingLinkTicketModal')?.classList.remove('hidden');
}

function closeShoppingLinkTicketModal() {
  document.getElementById('shoppingLinkTicketModal')?.classList.add('hidden');
  activeLinkingShoppingItemId = null;
}

function selectShoppingLinkTicketTarget(ticketId) {
  selectedLinkTicketId = ticketId;
  renderShoppingLinkTicketsList();
}

function renderShoppingLinkTicketsList() {
  const container = document.getElementById('sltmTicketsList');
  const confirmBtn = document.getElementById('sltmConfirmBtn');
  if (!container || !activeLinkingShoppingItemId) return;

  const item = shoppingItems.find(x => x.id === activeLinkingShoppingItemId);
  if (!item) return;

  const q = (document.getElementById('sltmSearchInput')?.value || '').trim();
  const scope = document.getElementById('sltmScopeSelect')?.value || 'SMART';

  const smartMatches = findMatchingOpenTicketsForShoppingItem(item.name, item.category, scope === 'SMART' ? item.gardenId : '');
  const scoreMap = new Map(smartMatches.map(m => [m.ticket.id, m]));

  let candidates = [];
  if (scope === 'SMART' && !q) {
    if (smartMatches.length > 0) {
      candidates = smartMatches;
    } else {
      // Fallback: show nationwide smart matches if institution had none
      candidates = findMatchingOpenTicketsForShoppingItem(item.name, item.category, '');
    }
  } else {
    candidates = tickets
      .filter(t => t.status !== 'טופלה')
      .map(t => {
        const hit = scoreMap.get(t.id);
        const ctx = resolveTicketContext(t);
        return hit || {
          ticket: t,
          score: 0,
          isStrongMatch: false,
          reason: t.category || 'כללי',
          gardenObj: ctx.garden,
          gardenLabel: ctx.displayName || t.kindergarten || ''
        };
      });
    if (q) {
      candidates = candidates.filter(m =>
        matchesSmartSearch(`${m.ticket.id} ${m.ticket.title} ${m.ticket.description || ''} ${m.gardenLabel} ${m.ticket.category || ''}`, q)
      );
    }
    candidates.sort((a, b) => b.score - a.score);
  }

  let html = '';
  if (item.ticketId && !q) {
    const isUnlinkSelected = selectedLinkTicketId === '';
    html += `
      <button type="button" onclick="selectShoppingLinkTicketTarget('')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isUnlinkSelected ? 'bg-rose-50 border-rose-500' : 'bg-slate-50 border-slate-200 hover:border-rose-300'}">
        <div class="text-xs font-extrabold text-rose-800">🔓 בטל שיוך מקריאה (השאר ברשימת קניות בלבד)</div>
        <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isUnlinkSelected ? 'bg-rose-600 border-rose-600 text-white' : 'border-slate-300 bg-white'}">${isUnlinkSelected ? '✓' : ''}</span>
      </button>
    `;
  }

  if (!candidates.length) {
    html += `
      <div class="bg-amber-50 border border-amber-300 rounded-xl p-4 text-center space-y-2">
        <div class="text-xs font-extrabold text-amber-950">⚠️ לא נמצאה קריאה פתוחה מתאימה</div>
        <p class="text-[11px] font-semibold text-amber-900">אפשר לעבור ל״🌍 כל הפתוחות״ למעלה, או ללחוץ על <b>➕ פתח קריאה חדשה</b> למטה כדי לפתוח קריאה ולנתב אליה את הפריט.</p>
      </div>
    `;
  } else {
    html += candidates.slice(0, 30).map(m => {
      const isSelected = selectedLinkTicketId === m.ticket.id;
      return `
        <button type="button" onclick="selectShoppingLinkTicketTarget('${escapeAttr(m.ticket.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isSelected ? 'bg-teal-50 border-teal-600 shadow-xs' : 'bg-white border-slate-200 hover:border-teal-300'}">
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[10px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">${escapeHtml(m.ticket.id)}</span>
              ${m.isStrongMatch ? `<span class="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 px-1.5 py-0.5 rounded">✨ ${escapeHtml(m.reason)}</span>` : ''}
              ${priorityBadge(m.ticket.priority)}
            </div>
            <div class="text-xs font-extrabold text-slate-900">${escapeHtml(m.ticket.title)}</div>
            <div class="text-[10px] font-bold text-slate-500">${moSiteIcon()} ${escapeHtml(m.gardenLabel)} • ${escapeHtml(moStatusLbl(m.ticket.status))}</div>
          </div>
          <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isSelected ? 'bg-teal-700 border-teal-700 text-white' : 'border-slate-300 bg-white'}">${isSelected ? '✓' : ''}</span>
        </button>
      `;
    }).join('');
  }

  container.innerHTML = html;

  if (confirmBtn) {
    if (selectedLinkTicketId) {
      const tk = tickets.find(x => x.id === selectedLinkTicketId);
      confirmBtn.disabled = false;
      confirmBtn.textContent = tk ? `🔗 שייך אל: ${tk.id} • ${tk.title.slice(0, 26)}` : '🔗 שייך לקריאה שנבחרה';
      confirmBtn.className = 'flex-1 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition';
    } else if (item.ticketId) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = '🔓 בטל שיוך מקריאה';
      confirmBtn.className = 'flex-1 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition';
    } else {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'בחר קריאה פתוחה מהרשימה';
      confirmBtn.className = 'flex-1 bg-slate-300 text-slate-600 font-extrabold text-xs sm:text-sm py-3 rounded-xl cursor-not-allowed';
    }
  }
}

async function confirmShoppingLinkTicket() {
  if (!activeLinkingShoppingItemId) return;
  const idx = shoppingItems.findIndex(x => x.id === activeLinkingShoppingItemId);
  if (idx < 0) return;

  await flushPreviousUndoIfPending();
  const prevItem = shoppingItems[idx];
  const oldTicket = resolveShoppingItemTicket(prevItem);
  const newTicket = selectedLinkTicketId ? tickets.find(x => x.id === selectedLinkTicketId) : null;

  const snap = cloneStateSnapshot(newTicket
    ? `שויך "${prevItem.name}" לקריאה ${newTicket.id}`
    : `בוטל שיוך "${prevItem.name}" מקריאה`);

  if (oldTicket && (!newTicket || oldTicket.id !== newTicket.id)) {
    upsertTicketMaterialInPlace(oldTicket, prevItem, true);
  }

  const nextItem = { ...prevItem };
  if (newTicket) {
    const ctx = resolveTicketContext(newTicket);
    nextItem.ticketId = newTicket.id;
    nextItem.ticketTitle = newTicket.title;
    if (ctx.garden) {
      nextItem.gardenId = ctx.garden.id;
      nextItem.gardenLabel = gardenDisplayTitle(ctx.garden);
      nextItem.town = ctx.garden.town || '';
      nextItem.region = ctx.garden.region || '';
    }
    upsertTicketMaterialInPlace(newTicket, nextItem, false);
  } else {
    nextItem.ticketId = '';
    nextItem.ticketTitle = '';
  }

  shoppingItems[idx] = nextItem;
  closeShoppingLinkTicketModal();
  await persistShoppingItemsState(snap, newTicket
    ? `🔗 שויך "${nextItem.name}" לקריאה ${newTicket.id}`
    : `🔓 בוטל שיוך "${nextItem.name}" מקריאה`);
}

function openNewTicketPromptForExistingShoppingItem() {
  if (!activeLinkingShoppingItemId) return;
  const item = shoppingItems.find(x => x.id === activeLinkingShoppingItemId);
  if (!item) return;
  const idCopy = item.id;
  closeShoppingLinkTicketModal();
  openShopNoTicketPromptSingle(item, idCopy);
}

// ==================== ROUTE / RE-ROUTE SHOPPING ITEM TO INSTITUTION MODAL ====================
function openShoppingRouteModal(itemId) {
  const item = shoppingItems.find(x => x.id === itemId);
  if (!item) return;
  activeRoutingShoppingItemId = itemId;
  selectedRouteShoppingGardenId = item.gardenId || '';

  const lbl = document.getElementById('srmItemLabel');
  if (lbl) {
    const qtyText = item.qty > 1 ? ` (×${item.qty})` : '';
    lbl.textContent = `${getCategoryIcon(item.category)} ${item.name}${qtyText}`;
  }
  const searchInp = document.getElementById('srmSearchInput');
  if (searchInp) searchInp.value = '';

  const regSel = document.getElementById('srmRegionFilter');
  if (regSel) {
    const regions = getAllRegions();
    regSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    regSel.value = 'ALL';
  }

  renderShoppingRouteGardensList();
  document.getElementById('shoppingRouteModal')?.classList.remove('hidden');
  setTimeout(() => { if (searchInp) searchInp.focus(); }, 60);
}

function closeShoppingRouteModal() {
  document.getElementById('shoppingRouteModal')?.classList.add('hidden');
  activeRoutingShoppingItemId = null;
}

function selectShoppingRouteTargetGarden(gardenId) {
  selectedRouteShoppingGardenId = gardenId;
  renderShoppingRouteGardensList();
}

function renderShoppingRouteGardensList() {
  const container = document.getElementById('srmGardensList');
  const countEl = document.getElementById('srmMatchCount');
  const confirmBtn = document.getElementById('srmConfirmBtn');
  if (!container) return;

  const regFilter = document.getElementById('srmRegionFilter')?.value || 'ALL';
  const q = (document.getElementById('srmSearchInput')?.value || '').trim();

  const filtered = gardensList.filter(g => {
    if (regFilter !== 'ALL' && g.region !== regFilter) return false;
    if (q) {
      const hay = `${g.name || ''} ${gardenDisplayTitle(g)} ${g.address || ''} ${g.town || ''} ${g.region || ''}`;
      if (!matchesSmartSearch(hay, q)) return false;
    }
    return true;
  }).sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  if (countEl) countEl.textContent = `${filtered.length} ${moLbl('sites', 'אתרים')}`;

  const generalSelected = selectedRouteShoppingGardenId === '';
  let html = '';
  if (!q) {
    html += `
      <button type="button" onclick="selectShoppingRouteTargetGarden('')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${generalSelected ? 'bg-purple-50 border-purple-600 shadow-xs' : 'bg-slate-50 border-slate-200 hover:border-purple-300'}">
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-slate-900">📦 כללי / ${moLbl('vehicle', 'רכב')} (ללא ${moLbl('siteShort', 'יעד')} ספציפי)</div>
          <div class="text-[10px] font-bold text-slate-500">ציוד כללי ל${escapeHtml(moLbl('vehicle', 'רכב'))} או לניתוב בהמשך</div>
        </div>
        <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${generalSelected ? 'bg-purple-700 border-purple-700 text-white' : 'border-slate-300 bg-white'}">${generalSelected ? '✓' : ''}</span>
      </button>
    `;
  }

  if (!filtered.length) {
    html += `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">לא נמצאו ${moLbl('sites', 'יעדים')} תואמים לחיפוש</div>`;
  } else {
    html += filtered.map(g => {
      const isSelected = g.id === selectedRouteShoppingGardenId;
      return `
        <button type="button" onclick="selectShoppingRouteTargetGarden('${escapeAttr(g.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isSelected ? 'bg-purple-50 border-purple-600 shadow-xs' : 'bg-white border-slate-200 hover:border-purple-300'}">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(g))}</span>
              ${gardenAddressBadgeHtml(g, g.town)}
            </div>
            <div class="text-[10px] font-bold text-slate-500 mt-0.5">🗺️ אזור ${escapeHtml(g.region)} • 📍 ${escapeHtml(g.town || 'כללי')}</div>
          </div>
          <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isSelected ? 'bg-purple-700 border-purple-700 text-white' : 'border-slate-300 bg-white'}">${isSelected ? '✓' : ''}</span>
        </button>
      `;
    }).join('');
  }

  container.innerHTML = html;

  if (confirmBtn) {
    const targetG = selectedRouteShoppingGardenId ? gardensList.find(g => g.id === selectedRouteShoppingGardenId) : null;
    confirmBtn.textContent = targetG
      ? `${moSiteIcon()} נתב אל: ${gardenNameWithAddressText(targetG)}`
      : `📦 שמור ככללי / ${moLbl('vehicle', 'רכב')}`;
  }
}

async function confirmShoppingItemRoute() {
  if (!activeRoutingShoppingItemId) return;
  const idx = shoppingItems.findIndex(x => x.id === activeRoutingShoppingItemId);
  if (idx < 0) return;

  await flushPreviousUndoIfPending();
  const item = shoppingItems[idx];
  const g = selectedRouteShoppingGardenId ? gardensList.find(x => x.id === selectedRouteShoppingGardenId) : null;
  const targetLabel = g ? gardenDisplayTitle(g) : 'מלאי כללי / רכב';
  const snap = cloneStateSnapshot(`נותב "${item.name}" אל ${targetLabel}`);

  // If moving to a different institution, unlink from old institution's ticket and try auto-linking to new institution's open ticket
  const oldTicket = resolveShoppingItemTicket(item);
  if (oldTicket && (!g || resolveTicketContext(oldTicket).garden?.id !== g.id)) {
    upsertTicketMaterialInPlace(oldTicket, item, true);
  }

  const nextItem = {
    ...item,
    gardenId: g ? g.id : '',
    gardenLabel: g ? gardenDisplayTitle(g) : '',
    town: g ? g.town : '',
    region: g ? g.region : '',
    ticketId: '',
    ticketTitle: ''
  };

  let autoLinkedTicket = null;
  if (g) {
    const matches = findMatchingOpenTicketsForShoppingItem(nextItem.name, nextItem.category, g.id);
    const topStrong = matches.find(m => m.isStrongMatch);
    if (topStrong) {
      autoLinkedTicket = topStrong.ticket;
      nextItem.ticketId = autoLinkedTicket.id;
      nextItem.ticketTitle = autoLinkedTicket.title;
      upsertTicketMaterialInPlace(autoLinkedTicket, nextItem, false);
    }
  }

  shoppingItems[idx] = nextItem;
  closeShoppingRouteModal();
  await persistShoppingItemsState(snap, autoLinkedTicket
    ? `🏫 נותב "${nextItem.name}" ← ${targetLabel} (🔗 שויך לקריאה ${autoLinkedTicket.id})`
    : `🏫 נותב "${nextItem.name}" ← ${targetLabel}`);

  // If routed to a specific institution and NO matching open ticket was found -> ask whether to open a new ticket!
  if (g && !autoLinkedTicket) {
    openShopNoTicketPromptSingle(nextItem, nextItem.id);
  }
}

function getCategoryIcon(cat) {
  if (window.TenantEngine && window.TenantEngine.getCategoryIcon) {
    return window.TenantEngine.getCategoryIcon(cat);
  }
  return '📦';
}

function renderManualShoppingItemCard(item, hideInstitutionHeader = false) {
  const res = resolveShoppingItemGarden(item);
  const linkedTicket = resolveShoppingItemTicket(item);
  const isBought = item.status === 'bought';
  const qtyBadge = item.qty > 1
    ? `<span class="text-[11px] font-extrabold bg-purple-700 text-white px-2 py-0.5 rounded-full">×${item.qty}</span>`
    : '';
  const routeChip = res.isRouted
    ? `<span class="text-[11px] font-extrabold text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md">${moSiteIcon()} ${escapeHtml(res.displayName)}${res.town ? ' • ' + escapeHtml(res.town) : ''}</span>`
    : `<span class="text-[11px] font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md">⚠️ ללא ${moLbl('siteShort', 'יעד')} (כללי)</span>`;

  const ticketBadgeHtml = linkedTicket
    ? `
      <div class="mt-1.5 flex items-center gap-1.5 flex-wrap">
        <button type="button" onclick="openWorkModalFromShoppingTicket('${escapeAttr(linkedTicket.id)}')" class="inline-flex items-center gap-1 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-2xs transition">
          <span>🔗</span>
          <span>${escapeHtml(moLbl('taskShort', 'משימה'))} ${escapeHtml(linkedTicket.id)}: ${escapeHtml(linkedTicket.title)}</span>
        </button>
      </div>
    `
    : (item.ticketId
        ? `<div class="mt-1 text-[10px] font-bold text-slate-400">🔗 שויך לקריאה ${escapeHtml(item.ticketId)} (נסגרה/ארכיון)</div>`
        : '');

  return `
    <div class="rounded-2xl p-3 border-2 space-y-2 transition ${isBought ? 'bg-emerald-50/70 border-emerald-300' : (linkedTicket ? 'bg-white border-teal-300 shadow-2xs' : 'bg-white border-purple-200/90 shadow-2xs')}">
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-start gap-2.5 min-w-0">
          <button type="button" onclick="toggleShoppingItemBought('${escapeAttr(item.id)}')" title="${isBought ? 'החזר לסטטוס לקנות' : 'סמן כנקנה בחנות'}" class="mt-0.5 w-6 h-6 rounded-lg border-2 flex items-center justify-center text-xs font-extrabold shrink-0 transition ${isBought ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-purple-400 bg-purple-50 text-purple-700'}">
            ${isBought ? '✓' : ''}
          </button>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-sm font-extrabold ${isBought ? 'line-through text-slate-500' : 'text-slate-900'}">${escapeHtml(item.name)}</span>
              ${qtyBadge}
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full ${isBought ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-purple-100 text-purple-900'}">${isBought ? '✅ נקנה — למסירה' : '🛒 לקנות'}</span>
            </div>
            ${!hideInstitutionHeader ? `
              <div class="flex items-center gap-1.5 flex-wrap mt-1">
                ${routeChip}
                ${res.garden ? gardenAddressBadgeHtml(res.garden, res.town, res.address) : ''}
              </div>
            ` : `
              <div class="text-[11px] font-bold text-slate-500 mt-0.5">${getCategoryIcon(item.category)} ${escapeHtml(item.category)}</div>
            `}
            ${ticketBadgeHtml}
            ${item.notes ? `<div class="text-[11px] font-semibold text-slate-600 mt-1">📝 ${escapeHtml(item.notes)}</div>` : ''}
          </div>
        </div>
        <button type="button" onclick="deleteShoppingItem('${escapeAttr(item.id)}')" title="מחק פריט" class="shrink-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-extrabold px-1.5 py-1 rounded-lg transition">✕</button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
        <button type="button" onclick="openShoppingLinkTicketModal('${escapeAttr(item.id)}')" class="${linkedTicket ? 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-300' : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300'} border text-[11px] font-extrabold py-1.5 px-2.5 rounded-xl transition">
          ${linkedTicket ? '🔗 שנה קריאה' : '🔗 שייך לקריאה'}
        </button>
        <button type="button" onclick="openShoppingRouteModal('${escapeAttr(item.id)}')" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold py-1.5 px-2.5 rounded-xl transition">
          ${res.isRouted ? `🔄 ${moLbl('siteShort', 'יעד')}` : `${moSiteIcon()} נתב ל${moLbl('siteShort', 'יעד')}`}
        </button>
        ${isBought ? `
          <button type="button" onclick="markShoppingItemDelivered('${escapeAttr(item.id)}')" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold py-1.5 px-2.5 rounded-xl shadow-xs transition">
            ${moStatusIcon('טופלה')} ${moStatusLbl('טופלה')}
          </button>
        ` : `
          <button type="button" onclick="toggleShoppingItemBought('${escapeAttr(item.id)}')" class="flex-1 bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-extrabold py-1.5 px-2.5 rounded-xl shadow-xs transition">
            ✅ סמן כנקנה
          </button>
        `}
      </div>
    </div>
  `;
}

function renderWaitingTicketShoppingCard(t, hideInstitutionHeader = false) {
  const ctx = resolveTicketContext(t);
  const mats = Array.isArray(t.materials) ? t.materials : [];
  const partsBadgeHtml = mats.length
    ? `<div class="flex flex-wrap gap-1.5 mt-1.5">${mats.map(m => `<span class="bg-purple-100 text-purple-950 border border-purple-300 text-xs font-extrabold px-2.5 py-0.5 rounded-lg">📦 ${escapeHtml(m)}</span>`).join('')}</div>`
    : `<div class="text-xs text-purple-800 font-semibold mt-1">פרטי חלק: ${escapeHtml(t.description || t.notes || t.title)}</div>`;

  return `
    <div class="bg-purple-50/70 border border-purple-200 rounded-2xl p-3 space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-extrabold bg-teal-700 text-white px-2 py-0.5 rounded-md">📋 מ${escapeHtml(moLbl('taskShort', 'משימה'))} פתוחה</span>
            <span class="text-[11px] font-extrabold text-purple-800 bg-purple-100 px-2 py-0.5 rounded">${escapeHtml(ctx.region)} • ${escapeHtml(ctx.town)}</span>
          </div>
          ${!hideInstitutionHeader ? `
            <div class="flex items-center gap-1.5 flex-wrap mt-1">
              <h4 class="text-sm font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(ctx.displayName)}</h4>
              ${gardenAddressBadgeHtml(ctx.garden, ctx.town, ctx.address)}
            </div>
          ` : ''}
          <p class="text-xs font-bold text-slate-700 mt-0.5">${escapeHtml(t.title)}</p>
        </div>
        <span class="text-[11px] font-extrabold text-slate-500 shrink-0">${escapeHtml(t.id)}</span>
      </div>
      ${partsBadgeHtml}
      <div class="flex items-center gap-2 pt-1.5 border-t border-purple-200/70">
        <button type="button" onclick="markPartSupplied('${t.id}')" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold py-2 px-3 rounded-xl shadow-sm transition">
          ✅ סופק ← העבר ל${moStatusLbl('בטיפול')}
        </button>
        <button type="button" onclick="requireManagerEditMode(() => { closeShoppingModal(); openWorkModal('${t.id}'); })" class="bg-white border border-slate-300 text-slate-800 text-xs font-bold py-2 px-3 rounded-xl">
          ${isManagerMode() ? 'ערוך' : '🔒 ערוך'}
        </button>
      </div>
    </div>
  `;
}

function getFilteredShoppingData() {
  const q = (document.getElementById('shopListSearchInput')?.value || '').trim();
  const stFilter = document.getElementById('shopStatusFilter')?.value || 'ALL';

  let filteredManual = shoppingItems.slice();
  let filteredTickets = getUncoveredWaitingTickets(tickets.filter(t => t.status === 'ממתין לחלק'));

  if (stFilter === 'TO_BUY') {
    filteredManual = filteredManual.filter(it => it.status !== 'bought');
  } else if (stFilter === 'BOUGHT') {
    filteredManual = filteredManual.filter(it => it.status === 'bought');
    filteredTickets = [];
  } else if (stFilter === 'LINKED') {
    filteredManual = filteredManual.filter(it => Boolean(resolveShoppingItemTicket(it)));
  } else if (stFilter === 'UNLINKED') {
    filteredManual = filteredManual.filter(it => !resolveShoppingItemTicket(it));
    filteredTickets = [];
  } else if (stFilter === 'UNROUTED') {
    filteredManual = filteredManual.filter(it => !resolveShoppingItemGarden(it).isRouted);
    filteredTickets = [];
  }

  if (q) {
    filteredManual = filteredManual.filter(it => {
      const res = resolveShoppingItemGarden(it);
      const tk = resolveShoppingItemTicket(it);
      return matchesSmartSearch(`${it.name} ${it.category} ${it.notes} ${res.displayName} ${res.town} ${res.region} ${res.address} ${tk ? tk.id + ' ' + tk.title : ''}`, q);
    });
    filteredTickets = filteredTickets.filter(t => {
      const ctx = resolveTicketContext(t);
      return matchesSmartSearch(`${t.title} ${t.category} ${(t.materials || []).join(' ')} ${ctx.displayName} ${ctx.town} ${ctx.region} ${ctx.address} ${t.id}`, q);
    });
  }

  return { filteredManual, filteredTickets };
}

function renderShoppingList() {
  const container = document.getElementById('shoppingListContainer');
  if (!container) return;

  const { filteredManual, filteredTickets } = getFilteredShoppingData();
  const totalShown = filteredManual.length + filteredTickets.length;

  const tabBadge = document.getElementById('shopTabCountBadge');
  if (tabBadge) {
    tabBadge.textContent = String(shoppingItems.length + getUncoveredWaitingTickets(tickets.filter(t => t.status === 'ממתין לחלק')).length);
  }

  if (totalShown === 0) {
    const hasAnyAtAll = shoppingItems.length > 0 || tickets.some(t => t.status === 'ממתין לחלק');
    container.innerHTML = `
      <div class="bg-slate-50 rounded-2xl p-6 text-center border border-slate-200/80 space-y-2.5">
        <div class="text-3xl">${hasAnyAtAll ? '🔍' : '🛒'}</div>
        <div class="text-sm font-extrabold text-slate-800">${hasAnyAtAll ? 'אין פריטים התואמים לסינון הנוכחי' : `${moLbl('shoppingTitle', 'הרשימה')} ריקה כרגע`}</div>
        <p class="text-xs text-slate-500 leading-relaxed">אפשר להכניס כאן פריט בודד או להדביק רשימת קניות שלמה — המערכת משייכת אוטומטית לקריאות פתוחות או מציעה לפתוח קריאה חדשה.</p>
        ${!hasAnyAtAll ? `
          <button type="button" onclick="switchShoppingTab('add')" class="bg-purple-700 hover:bg-purple-800 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">
            ➕ הכנס רשימת קניות עכשיו
          </button>
        ` : ''}
      </div>
    `;
    return;
  }

  if (shoppingGroupMode === 'institution') {
    const instMap = new Map();
    const ensureInst = (key, label, gardenObj, town, region) => {
      if (!instMap.has(key)) {
        instMap.set(key, { key, label, garden: gardenObj, town, region, manual: [], tickets: [] });
      }
      return instMap.get(key);
    };

    filteredManual.forEach(it => {
      const res = resolveShoppingItemGarden(it);
      const key = res.garden ? res.garden.id : (res.isRouted ? ('lbl:' + res.displayName) : '__UNROUTED__');
      const node = ensureInst(key, res.displayName, res.garden, res.town, res.region);
      node.manual.push(it);
    });

    filteredTickets.forEach(t => {
      const ctx = resolveTicketContext(t);
      const key = ctx.garden ? ctx.garden.id : ('lbl:' + ctx.displayName);
      const node = ensureInst(key, ctx.displayName, ctx.garden, ctx.town, ctx.region);
      node.tickets.push(t);
    });

    const groups = Array.from(instMap.values()).sort((a, b) => {
      if (a.key === '__UNROUTED__') return -1;
      if (b.key === '__UNROUTED__') return 1;
      return a.label.localeCompare(b.label, 'he');
    });

    container.innerHTML = groups.map(grp => {
      const totalItems = grp.manual.length + grp.tickets.length;
      const isUnrouted = grp.key === '__UNROUTED__';
      const nav = grp.garden ? buildNavigationInfo(grp.garden, grp.label, grp.town) : null;
      const inRoute = grp.garden ? isGardenInDailyRoute(grp.garden.id) : false;

      return `
        <div class="space-y-2">
          <div class="${isUnrouted ? 'bg-amber-600' : 'bg-teal-900'} text-white px-3 py-2 rounded-xl flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-extrabold truncate">${isUnrouted ? '⚠️ ' : `${moSiteIcon()} `}${escapeHtml(grp.label)}</div>
              ${!isUnrouted && grp.town ? `<div class="text-[10px] text-white/80 font-semibold">${escapeHtml(grp.region ? grp.region + ' • ' : '')}${escapeHtml(formatGardenAddressInline(grp.garden, grp.town))}</div>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              ${grp.garden ? `
                <button type="button" onclick="toggleGardenInDailyRoute('${escapeAttr(grp.garden.id)}'); renderShoppingList();" title="הוסף לסבב של היום" class="text-[10px] font-extrabold px-2 py-1 rounded-lg ${inRoute ? 'bg-amber-300 text-slate-950' : 'bg-white/15 hover:bg-white/25 text-white'} transition">${inRoute ? '✅ בסבב' : '🚐 לסבב'}</button>
                <a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" title="נווט ב-Waze" class="text-[10px] font-extrabold bg-white/15 hover:bg-white/25 px-2 py-1 rounded-lg">🧭</a>
              ` : ''}
              <span class="bg-white/20 px-2 py-0.5 rounded-full text-[11px] font-extrabold">${totalItems}</span>
            </div>
          </div>
          <div class="space-y-2">
            ${grp.manual.map(it => renderManualShoppingItemCard(it, true)).join('')}
            ${grp.tickets.map(t => renderWaitingTicketShoppingCard(t, true)).join('')}
          </div>
        </div>
      `;
    }).join('');
    return;
  }

  // Default: Group by Category
  const byCat = new Map();
  const ensureCat = (cat) => {
    const c = cat || 'כללי';
    if (!byCat.has(c)) byCat.set(c, { manual: [], tickets: [] });
    return byCat.get(c);
  };

  filteredManual.forEach(it => ensureCat(it.category).manual.push(it));
  filteredTickets.forEach(t => ensureCat(t.category).tickets.push(t));

  const preferredOrder = getActiveTemplateCategories();
  const sortedCats = Array.from(byCat.keys()).sort((a, b) => {
    const ia = preferredOrder.indexOf(a);
    const ib = preferredOrder.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  container.innerHTML = sortedCats.map(cat => {
    const bucket = byCat.get(cat);
    const count = bucket.manual.length + bucket.tickets.length;
    const icon = getCategoryIcon(cat);
    return `
      <div class="space-y-2">
        <div class="flex items-center justify-between bg-purple-900 text-white px-3 py-1.5 rounded-xl text-xs font-extrabold">
          <span>${icon} ${escapeHtml(cat)}</span>
          <span class="bg-white/20 px-2 py-0.5 rounded-full text-[11px]">${count} ${count === 1 ? 'פריט' : 'פריטים'}</span>
        </div>
        ${bucket.manual.map(it => renderManualShoppingItemCard(it, false)).join('')}
        ${bucket.tickets.map(t => renderWaitingTicketShoppingCard(t, false)).join('')}
      </div>
    `;
  }).join('');
}

// Allowed in View Mode as well (only changes status of existing ticket)
async function markPartSupplied(ticketId) {
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  const cleanedMaterials = (t.materials || []).map(m => m.replace(/^חסר:\s*/, ''));
  await saveTicket({
    ...t,
    status: 'בטיפול',
    materials: cleanedMaterials
  });
  renderShoppingList();
}

function buildShoppingListWhatsAppText() {
  const { filteredManual, filteredTickets } = getFilteredShoppingData();
  if (!filteredManual.length && !filteredTickets.length) return '';

  const lines = [
    isEnUi()
      ? `*${moLbl('shoppingTitle', 'Supplies List')} (${shoppingGroupMode === 'institution' ? `By ${moLbl('siteShort', 'Site')}` : 'By Category'}) • ${getBrandCompanyName()}* 🛒`
      : `*${moLbl('shoppingTitle', 'רשימת ציוד והצטיידות')} (${shoppingGroupMode === 'institution' ? `לפי ${moLbl('siteShort', 'יעד')}` : 'לפי קטגוריות'}) • ${getBrandCompanyName()}* 🛒`,
    ''
  ];

  if (shoppingGroupMode === 'institution') {
    const byInst = new Map();
    const pushInst = (label, line) => {
      if (!byInst.has(label)) byInst.set(label, []);
      byInst.get(label).push(line);
    };

    filteredManual.forEach(it => {
      const res = resolveShoppingItemGarden(it);
      const tk = resolveShoppingItemTicket(it);
      const instTitle = res.isRouted
        ? gardenNameWithAddressText(res.garden, res.displayName, res.town)
        : '📦 מלאי כללי / רכב';
      const qtyStr = it.qty > 1 ? ` (×${it.qty})` : '';
      const chk = it.status === 'bought' ? '✅' : '⬜';
      const tkTag = tk ? ` [קריאה: ${tk.title}]` : '';
      pushInst(instTitle, `${chk} ${it.name}${qtyStr}${tkTag}${it.notes ? ' — ' + it.notes : ''}`);
    });

    filteredTickets.forEach(t => {
      const ctx = resolveTicketContext(t);
      const instTitle = gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town);
      const parts = (t.materials && t.materials.length)
        ? t.materials.map(m => m.replace(/^חסר:\s*/, '')).join(', ')
        : (t.description || t.title);
      pushInst(instTitle, `⬜ ${parts} [קריאה: ${t.title}]`);
    });

    byInst.forEach((items, instTitle) => {
      lines.push(`*${moSiteIcon()} ${instTitle}:*`);
      items.forEach(l => lines.push(`  ${l}`));
      lines.push('');
    });
  } else {
    const byCat = new Map();
    const pushCat = (cat, line) => {
      const c = cat || 'כללי';
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c).push(line);
    };

    filteredManual.forEach(it => {
      const res = resolveShoppingItemGarden(it);
      const tk = resolveShoppingItemTicket(it);
      const instPart = res.isRouted ? ` ← *${res.displayName}${res.town ? ' (' + res.town + ')' : ''}*` : ' ← מלאי כללי';
      const qtyStr = it.qty > 1 ? ` (×${it.qty})` : '';
      const chk = it.status === 'bought' ? '✅' : '⬜';
      const tkTag = tk ? ` [${tk.title}]` : '';
      pushCat(it.category, `${chk} ${it.name}${qtyStr}${instPart}${tkTag}`);
    });

    filteredTickets.forEach(t => {
      const ctx = resolveTicketContext(t);
      const parts = (t.materials && t.materials.length)
        ? t.materials.map(m => m.replace(/^חסר:\s*/, '')).join(', ')
        : (t.description || t.title);
      pushCat(t.category, `⬜ ${parts} ← *${gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town)}* [${t.title}]`);
    });

    byCat.forEach((items, cat) => {
      lines.push(`*${getCategoryIcon(cat)} ${cat}:*`);
      items.forEach(l => lines.push(`  ${l}`));
      lines.push('');
    });
  }

  return lines.join('\n').trim();
}

function shareShoppingListWhatsApp() {
  const text = buildShoppingListWhatsAppText();
  if (!text) return;
  if (typeof openWhatsAppUrlSafe === 'function') {
    openWhatsAppUrlSafe(text);
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  }
}

function copyShoppingListWhatsApp() {
  const payload = buildShoppingListWhatsAppText();
  if (!payload) return;
  const markCopied = () => {
    const btn = document.getElementById('copyShoppingBtn');
    if (btn) {
      btn.textContent = isEnUi() ? '✅ Copied!' : '✅ הועתק!';
      setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy' : '📋 העתק'; }, 2200);
    }
  };
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      markCopied();
    } catch (e) {}
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(payload).then(markCopied).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

// ==================== DIRECTORY MODAL (REQUIRES MANAGER EDIT MODE) ====================
function openDirectoryModal(initialTab = 'gardens') {
  if (!isManagerMode()) {
    openPinUnlockModal(() => openDirectoryModal(initialTab), 'manager', true);
    return;
  }
  const solo = Boolean(window.BillingEngine && window.BillingEngine.isSoloPlan && window.BillingEngine.isSoloPlan());
  dirCollapsedRegions = {};
  dirCollapsedTowns = {};
  const dirSearchInp = document.getElementById('dirGardenSearch');
  if (dirSearchInp) dirSearchInp.value = '';
  switchDirTab(solo ? 'gardens' : initialTab);
  renderDirectoryLists();
  const regsNow = getAllRegions();
  if (homeRegion && regsNow.includes(homeRegion)) {
    const ngr = document.getElementById('newGardenRegionSelect');
    if (ngr) ngr.value = homeRegion;
    const br = document.getElementById('bulkRegionSelect');
    if (br) br.value = homeRegion;
  }
  if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) {
    window.BillingEngine.applyPlanUiAdaptation();
  }
  document.getElementById('directoryModal').classList.remove('hidden');
}

function switchDirTab(tab) {
  ['gardens', 'regions', 'managers', 'staff'].forEach(t => {
    const btn = document.getElementById('dtab-' + t);
    const panel = document.getElementById('dpanel-' + t);
    if (t === tab) {
      btn.className = 'py-2 rounded-lg bg-white text-teal-900 shadow-sm';
      panel.classList.remove('hidden');
    } else {
      btn.className = 'py-2 rounded-lg text-slate-600 hover:bg-white/60';
      panel.classList.add('hidden');
    }
  });
}

async function closeDirectoryModal() {
  document.getElementById('directoryModal').classList.add('hidden');
  flushPendingSyncIfIdle();
}


function buildRegionSelectOptionsHtml(regionsListArr, includeAllOption = false) {
  const en = isEnUi();
  const fallbackReg = getDefaultRegionName();
  const list = (Array.isArray(regionsListArr) && regionsListArr.length) ? regionsListArr : [fallbackReg];
  const isSolo = Boolean(window.BillingEngine && window.BillingEngine.isSoloPlan && window.BillingEngine.isSoloPlan());
  let html = list.map(r => {
    const label = isSolo
      ? (en ? `${r} (1 region included)` : `${r} (אזור 1 בחבילה)`)
      : r;
    return `<option value="${escapeAttr(r)}">${escapeHtml(label)}</option>`;
  }).join('');
  if (includeAllOption) {
    html += `<option value="ALL">${en ? 'All Regions' : 'ארצי (כל האזורים)'}</option>`;
  }
  if (isSolo) {
    html += `<option value="__UPGRADE_REGIONS__">${en ? '👑 + Unlock multiple regions (Business Plan)' : '👑 + הוסף אזורי פעילות נוספים (מנוי עסקים)'}</option>`;
  }
  return html;
}

function handleRegionSelectUpgradeGuard(selectEl, fallbackVal = '') {
  if (!selectEl || selectEl.value !== '__UPGRADE_REGIONS__') return false;
  const fallback = fallbackVal || regionsList[0] || getDefaultRegionName();
  selectEl.value = fallback;
  if (window.BillingEngine && window.BillingEngine.openBillingModal) {
    const en = isEnUi();
    window.BillingEngine.openBillingModal(en
      ? 'Managing multiple operating regions & regional managers is included in Business & Teams (up to 5 regions) and Premium (unlimited).'
      : 'ניהול מספר אזורי פעילות ומנהלי אזורים נפתח החל מחבילת "עסקים וצוותים" (עד 5 אזורים) ובחבילת פרימיום (ללא הגבלה).');
  }
  return true;
}

function renderDirectoryLists() {
  updateRestoreBackupButtonUi();
  const regions = getAllRegions();

  const regionOpts = buildRegionSelectOptionsHtml(regions, false);
  const newGardenReg = document.getElementById('newGardenRegionSelect');
  if (newGardenReg) newGardenReg.innerHTML = regionOpts;
  const bulkReg = document.getElementById('bulkRegionSelect');
  if (bulkReg) bulkReg.innerHTML = regionOpts;
  const newMgrReg = document.getElementById('newManagerRegionSelect');
  if (newMgrReg) {
    const mgrRegOpts = regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    newMgrReg.innerHTML = mgrRegOpts + `<option value="ALL">ארצי (כל האזורים)</option>`;
  }

  syncMyDeviceManagerSelectors();

  const newStaffMgrSel = document.getElementById('newStaffManagerSelect');
  if (newStaffMgrSel) {
    const prevVal = newStaffMgrSel.value;
    newStaffMgrSel.innerHTML = `<option value="">👔 שייך ל${escapeHtml(moLbl('manager', 'מנהל'))} (אופציונלי)...</option>` +
      areaManagersList.map(m => `<option value="${escapeAttr(m.id)}">👔 ${escapeHtml(m.name)} (${escapeHtml(m.region === 'ALL' ? 'ארצי' : m.region)})</option>`).join('');
    if (prevVal && areaManagersList.some(m => m.id === prevVal)) newStaffMgrSel.value = prevVal;
  }

  const regBox = document.getElementById('regionsManageList');
  if (!regions.length) {
    regBox.innerHTML = `<div class="bg-white border border-dashed border-slate-300 rounded-xl p-3 text-center text-xs font-bold text-slate-500">${isEnUi() ? 'No regions defined yet — add a region above.' : 'אין אזורים מוגדרים כרגע — הוסף אזור חדש למעלה.'}</div>`;
  } else {
    regBox.innerHTML = regions.map((r, idx) => {
      const gCount = gardensList.filter(g => g.region === r).length;
      const regMgrs = areaManagersList.filter(m => m.region === r || m.region === 'ALL');
      const mgrNames = regMgrs.map(m => m.name).join(', ') || 'ללא מנהל משויך';
      const regStaff = getStaffForRegion(r);
      return `
        <div class="bg-white p-2.5 rounded-xl border border-slate-200 space-y-1.5">
          <div class="flex items-center gap-1.5">
            <input id="regionEditInput-${idx}" value="${escapeAttr(r)}" class="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900" />
            <button type="button" onclick="renameRegionItem(${idx})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-1.5 rounded-lg">שמור</button>
            <button type="button" onclick="removeRegionItem(${idx})" title="${isEnUi() ? 'Delete region' : 'הסר אזור'}" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold px-2.5 py-1.5 rounded-lg transition">✕</button>
          </div>
          <div class="text-[11px] text-slate-500 flex flex-wrap justify-between gap-1 px-1">
            <span>${moSiteIcon()} ${gCount} ${escapeHtml(moLbl('sites', 'אתרים'))}</span>
            <span>👔 ${escapeHtml(mgrNames)}${regStaff.length ? ` • 👷 ${escapeHtml(regStaff.join(', '))}` : ''}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  const mgrBox = document.getElementById('managersManageList');
  if (!areaManagersList.length) {
    mgrBox.innerHTML = `<div class="text-xs text-slate-500 text-center py-2">לא הוגדרו ${moLbl('managers', 'מנהלים')} עדיין</div>`;
  } else {
    mgrBox.innerHTML = areaManagersList.map((m, idx) => {
      const assignedStaff = Array.isArray(m.staff) ? m.staff : [];
      const isThisDeviceMgr = myManagerId === m.id;
      const staffChipsHtml = staffList.length
        ? staffList.map(stName => {
            const isAssigned = assignedStaff.includes(stName);
            const otherMgrs = areaManagersList
              .filter(om => om.id !== m.id && Array.isArray(om.staff) && om.staff.includes(stName))
              .map(om => om.name);
            const otherHint = (!isAssigned && otherMgrs.length) ? ` (${otherMgrs[0]})` : '';
            return `
              <button type="button" onclick="toggleStaffForManager(${idx}, '${escapeAttr(stName)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${isAssigned ? 'bg-teal-700 text-white border-teal-700 shadow-2xs' : 'bg-slate-50 hover:bg-teal-50 text-slate-700 border-slate-200'}">
                ${isAssigned ? '✓ ' : '+ '}${escapeHtml(stName)}${escapeHtml(otherHint)}
              </button>
            `;
          }).join('')
        : '<span class="text-[11px] text-slate-400">הוסף אנשי צוות בלשונית הצוות כדי לשייך</span>';

      return `
        <div class="bg-white p-3 rounded-xl border-2 ${isThisDeviceMgr ? 'border-rose-400 shadow-xs' : 'border-slate-200'} space-y-2.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <input id="mgrNameEdit-${idx}" value="${escapeAttr(m.name)}" placeholder="שם מנהל..." class="flex-1 min-w-[110px] bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900" />
            <select id="mgrRegEdit-${idx}" class="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-800">
              ${regions.map(r => `<option value="${escapeAttr(r)}" ${m.region === r ? 'selected' : ''}>${escapeHtml(r)}</option>`).join('')}
              <option value="ALL" ${m.region === 'ALL' ? 'selected' : ''}>ארצי (כל האזורים)</option>
            </select>
          </div>
          <div class="flex items-center gap-1.5">
            <input id="mgrPhoneEdit-${idx}" type="tel" dir="ltr" value="${escapeAttr(m.phone || '')}" placeholder="📱 נייד לוואטסאפ (למשל: 0501234567)" class="flex-1 bg-sky-50/60 border border-sky-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-900 text-right outline-none focus:border-teal-600" />
            <button type="button" onclick="updateAreaManager(${idx})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold px-3 py-1.5 rounded-lg shadow-2xs">שמור</button>
            <button type="button" onclick="removeAreaManager(${idx})" class="bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold px-2.5 py-1.5 rounded-lg">✕</button>
          </div>
          <div class="pt-2 border-t border-slate-100 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-slate-700">👤 ${escapeHtml(moLbl('workers', 'צוות'))} משויכים ל${escapeHtml(m.name)} (${assignedStaff.length}):</span>
              ${isThisDeviceMgr
                ? '<span class="text-[10px] font-extrabold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">🔔 המנהל במכשיר זה</span>'
                : `<button type="button" onclick="setMyManagerId('${escapeAttr(m.id)}')" class="text-[10px] font-bold text-teal-800 hover:underline">קבע כ${moLbl('manager', 'מנהל')} במכשיר זה</button>`
              }
            </div>
            <div class="flex flex-wrap gap-1.5">${staffChipsHtml}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  const staffBox = document.getElementById('staffManageList');
  staffBox.innerHTML = staffList.map((name, idx) => {
    const assignedMgrs = getManagersForStaffMember(name);
    const primaryMgrId = assignedMgrs.length === 1 ? assignedMgrs[0].id : (assignedMgrs.length > 1 ? '__MULTI__' : '');
    return `
      <div class="bg-white p-2.5 rounded-xl border border-slate-200 space-y-2">
        <div class="flex items-center gap-1.5">
          <input id="staffEditInput-${idx}" value="${escapeAttr(name)}" class="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900" />
          <button type="button" onclick="renameStaffMember(${idx})" class="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-1.5 rounded-lg">שמור</button>
          ${staffList.length > 1 ? `<button type="button" onclick="removeStaffMember(${idx})" class="bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold px-2 py-1.5 rounded-lg">✕</button>` : ''}
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[11px] font-bold text-slate-500 shrink-0">👔 ${escapeHtml(moLbl('manager', 'מנהל'))}:</span>
          <select onchange="assignStaffToManagerByName('${escapeAttr(name)}', this.value)" class="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 outline-none">
            <option value="" ${primaryMgrId === '' ? 'selected' : ''}>ללא שיוך ל${moLbl('manager', 'מנהל')}</option>
            ${primaryMgrId === '__MULTI__' ? `<option value="__MULTI__" selected>משויך ל-${assignedMgrs.length} מנהלים (${escapeHtml(assignedMgrs.map(x => x.name).join(', '))})</option>` : ''}
            ${areaManagersList.map(m => `<option value="${escapeAttr(m.id)}" ${primaryMgrId === m.id ? 'selected' : ''}>${escapeHtml(m.name)} (${escapeHtml(m.region === 'ALL' ? 'ארצי' : m.region)})</option>`).join('')}
          </select>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('gardensCountBadge').textContent = gardensList.length;
  const searchQ = (document.getElementById('dirGardenSearch')?.value || '').trim();
  const filteredGardens = searchQ
    ? gardensList.filter(g =>
        matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''} ${g.contact_name || ''}`, searchQ)
      )
    : gardensList;

  const gardensBox = document.getElementById('gardensManageList');
  if (!filteredGardens.length) {
    gardensBox.innerHTML = `<div class="text-xs text-slate-500 text-center py-3">לא נמצאו ${moLbl('sites', 'יעדים')} להצגה</div>`;
    return;
  }

  const isSearching = Boolean(searchQ);
  const regMap = new Map();
  filteredGardens.forEach(g => {
    const regName = g.region || 'כללי';
    const townName = (g.town && g.town !== 'כללי') ? g.town : 'ללא יישוב';
    if (!regMap.has(regName)) regMap.set(regName, { region: regName, towns: new Map(), count: 0 });
    const rNode = regMap.get(regName);
    if (!rNode.towns.has(townName)) rNode.towns.set(townName, []);
    rNode.towns.get(townName).push(g);
    rNode.count++;
  });

  const sortedRegs = Array.from(regMap.values()).sort((a, b) => {
    if (homeRegion) {
      const ah = a.region === homeRegion ? 1 : 0;
      const bh = b.region === homeRegion ? 1 : 0;
      if (ah !== bh) return bh - ah;
    }
    return a.region.localeCompare(b.region, 'he');
  });

  const renderDirGardenRow = (g) => `
    <div class="bg-white p-2 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(g))}</span>
          ${gardenAddressBadgeHtml(g, g.town)}
        </div>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" onclick="sendGardenDirectWhatsAppById('${escapeAttr(g.id)}')" title="שלח קישור ישיר בוואטסאפ" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-bold px-2 py-1 rounded-lg">💬</button>
        <button type="button" onclick="openAddressModal('${escapeAttr(g.id)}')" class="bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-[11px] font-bold px-2 py-1 rounded-lg">✏️ עריכה</button>
        <button type="button" onclick="openAddressModal('${escapeAttr(g.id)}')" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-bold px-2 py-1 rounded-lg">📍 כתובת</button>
        <button type="button" onclick="removeGardenById('${escapeAttr(g.id)}')" class="text-rose-600 hover:bg-rose-50 text-xs font-extrabold px-2 py-1 rounded-md">✕</button>
      </div>
    </div>
  `;

  gardensBox.innerHTML = sortedRegs.map(rNode => {
    const isHome = Boolean(homeRegion && rNode.region === homeRegion);
    const rCollapsed = isSearching ? false : (dirCollapsedRegions[rNode.region] === undefined ? true : Boolean(dirCollapsedRegions[rNode.region]));
    const sortedTownEntries = Array.from(rNode.towns.entries()).sort((a, b) => a[0].localeCompare(b[0], 'he'));
    const singleTownOnly = sortedTownEntries.length === 1;

    let bodyHtml = '';
    if (!rCollapsed) {
      bodyHtml = `<div class="space-y-1.5 pt-1.5">` + sortedTownEntries.map(([townName, list]) => {
        const sortedList = list.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));
        if (singleTownOnly) {
          return sortedList.map(renderDirGardenRow).join('');
        }
        const tKey = `${rNode.region}::${townName}`;
        const tCollapsed = isSearching ? false : (dirCollapsedTowns[tKey] === undefined ? true : Boolean(dirCollapsedTowns[tKey]));
        return `
          <div class="bg-white/80 rounded-xl border border-slate-200/90 overflow-hidden">
            <button type="button" onclick="toggleDirTownCollapse('${escapeAttr(tKey)}')" class="w-full px-3 py-2 flex items-center justify-between gap-2 text-right hover:bg-slate-50 transition">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="text-xs font-extrabold text-slate-800 truncate">📍 ${escapeHtml(townName)}</span>
                <span class="text-[10px] font-bold text-slate-500">(${sortedList.length})</span>
              </div>
              <span class="text-[11px] font-extrabold text-teal-800 shrink-0">${tCollapsed ? '◀' : '▼'}</span>
            </button>
            ${!tCollapsed ? `<div class="p-1.5 pt-0 space-y-1.5 bg-slate-50/70">${sortedList.map(renderDirGardenRow).join('')}</div>` : ''}
          </div>
        `;
      }).join('') + `</div>`;
    }

    return `
      <div class="bg-slate-100/90 rounded-xl p-1.5 border ${isHome ? 'border-teal-500/70' : 'border-slate-200'}">
        <button type="button" onclick="toggleDirRegionCollapse('${escapeAttr(rNode.region)}')" class="w-full bg-teal-900 hover:bg-teal-800 text-white px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-right transition">
          <div class="flex items-center gap-1.5 flex-wrap min-w-0">
            <span class="text-xs font-extrabold">🗺️ אזור ${escapeHtml(rNode.region)}</span>
            ${isHome ? `<span class="text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full font-extrabold">🏠 אזור בית</span>` : ''}
          </div>
          <div class="flex items-center gap-2 shrink-0 text-[11px] font-extrabold">
            <span class="bg-white/15 px-2 py-0.5 rounded-md">${rNode.count} ${escapeHtml(moLbl('sites', 'יעדים'))}</span>
            <span>${rCollapsed ? '◀' : '▼'}</span>
          </div>
        </button>
        ${bodyHtml}
      </div>
    `;
  }).join('');
}

function toggleDirRegionCollapse(regionName) {
  const cur = dirCollapsedRegions[regionName] === undefined ? true : Boolean(dirCollapsedRegions[regionName]);
  dirCollapsedRegions[regionName] = !cur;
  renderDirectoryLists();
}

function toggleDirTownCollapse(townKey) {
  const cur = dirCollapsedTowns[townKey] === undefined ? true : Boolean(dirCollapsedTowns[townKey]);
  dirCollapsedTowns[townKey] = !cur;
  renderDirectoryLists();
}

function setAllDirGardensCollapsed(shouldCollapse) {
  const val = Boolean(shouldCollapse);
  const regs = getAllRegions();
  regs.forEach(r => { dirCollapsedRegions[r] = val; });
  gardensList.forEach(g => {
    const r = g.region || 'כללי';
    const t = (g.town && g.town !== 'כללי') ? g.town : 'ללא יישוב';
    dirCollapsedRegions[r] = val;
    dirCollapsedTowns[`${r}::${t}`] = val;
  });
  renderDirectoryLists();
}

async function addRegionItem() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canAddResource('regions', regionsList.length, 1)) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('נוסף אזור חדש');
  const inp = document.getElementById('newRegionNameInput');
  const val = inp.value.trim();
  if (!val) return;
  if (!regionsList.includes(val)) {
    regionsList.push(val);
    renderDirectoryLists();
    await persistDirectoryState(snap, `נוסף אזור: ${val}`);
  }
  inp.value = '';
}

async function renameRegionItem(idx) {
  if (!isManagerMode()) return;
  const allRegs = getAllRegions();
  const oldName = allRegs[idx];
  const inp = document.getElementById('regionEditInput-' + idx);
  const newName = (inp ? inp.value : '').trim();
  if (!oldName || !newName || newName === oldName || allRegs.includes(newName)) return;

  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('שונה שם אזור');
  const listIdx = regionsList.indexOf(oldName);
  if (listIdx >= 0) regionsList[listIdx] = newName;
  else regionsList.push(newName);
  gardensList = gardensList.map(g => g.region === oldName ? { ...g, region: newName } : g);
  areaManagersList = areaManagersList.map(m => m.region === oldName ? { ...m, region: newName } : m);
  const nowIsoReg = new Date().toISOString();
  let schedTouched = false;
  upcomingSchedule = upcomingSchedule.map(it => {
    if (it && it.region === oldName) { schedTouched = true; return { ...it, region: newName, updated_at: nowIsoReg }; }
    return it;
  });
  if (schedTouched) {
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIsoReg }] });
  }
  let shopTouched = false;
  shoppingItems = shoppingItems.map(it => {
    if (it && it.region === oldName) { shopTouched = true; return { ...it, region: newName }; }
    return it;
  });
  if (shopTouched) {
    enqueueOfflineOp({ type: 'upsert_directory', key: 'shopping_items', payload: [{ key: 'shopping_items', value: shoppingItems, updated_at: nowIsoReg }] });
  }
  if (homeRegion === oldName) {
    homeRegion = newName;
    saveHomeRegionState();
  }
  renderDirectoryLists();
  await persistDirectoryState(snap, `שונה שם אזור ל-${newName}`);
}

async function removeRegionItem(idx) {
  if (!isManagerMode()) return;
  const allRegs = getAllRegions();
  const removed = allRegs[idx];
  if (!removed) return;

  const affectedGardens = gardensList.filter(g => g.region === removed).length;
  const remaining = allRegs.filter(r => r !== removed);
  const fallbackGardenRegion = remaining[0] || '';
  const fallbackMgrRegion = remaining[0] || 'ALL';

  if (affectedGardens > 0) {
    const msg = remaining.length > 0
      ? (isEnUi()
          ? `Delete region "${removed}"? Its ${affectedGardens} site(s) will move to "${fallbackGardenRegion}".`
          : `להסיר את האזור "${removed}"? ${affectedGardens} ה${moLbl('sites', 'אתרים')} שמשויכים אליו יעברו אל "${fallbackGardenRegion}".`)
      : (isEnUi()
          ? `Delete the last region "${removed}"? Its ${affectedGardens} site(s) will remain without a specific region until you add a new one.`
          : `להסיר את האזור האחרון "${removed}"? ${affectedGardens} ה${moLbl('sites', 'אתרים')} שבו יישארו ללא אזור מוגדר עד שתוסיף אזור חדש.`);
    if (!confirm(msg)) return;
  }

  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(`הוסר אזור: ${removed}`);
  regionsList = regionsList.filter(r => r !== removed);
  gardensList = gardensList.map(g => g.region === removed ? { ...g, region: fallbackGardenRegion } : g);
  areaManagersList = areaManagersList.map(m => m.region === removed ? { ...m, region: fallbackMgrRegion } : m);
  const nowIsoRm = new Date().toISOString();
  let schedRmTouched = false;
  upcomingSchedule = upcomingSchedule.map(it => {
    if (it && it.region === removed) { schedRmTouched = true; return { ...it, region: fallbackGardenRegion, updated_at: nowIsoRm }; }
    return it;
  });
  if (schedRmTouched) {
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIsoRm }] });
  }
  if (homeRegion === removed) {
    homeRegion = '';
    homeRegionOnly = false;
    saveHomeRegionState();
  }
  renderDirectoryLists();
  await persistDirectoryState(snap, `הוסר אזור: ${removed}`);
}

async function addAreaManager() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canAddResource('staff', Math.max(staffList.length, areaManagersList.length), 1)) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('נוסף מנהל אזור');
  const nameInp = document.getElementById('newManagerNameInput');
  const regSel = document.getElementById('newManagerRegionSelect');
  const phoneInp = document.getElementById('newManagerPhoneInput');
  const name = nameInp.value.trim();
  if (!name) return;
  areaManagersList.push({
    id: makeId('am'),
    name,
    region: regSel.value || regionsList[0] || getDefaultRegionName(),
    phone: (phoneInp ? phoneInp.value : '').trim(),
    staff: []
  });
  nameInp.value = '';
  if (phoneInp) phoneInp.value = '';
  renderDirectoryLists();
  await persistDirectoryState(snap, `נוסף ${moLbl('manager', 'מנהל')}: ${name}`);
}

async function updateAreaManager(idx) {
  if (!isManagerMode()) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('עודכן מנהל אזור');
  const nameInp = document.getElementById('mgrNameEdit-' + idx);
  const regSel = document.getElementById('mgrRegEdit-' + idx);
  const phoneInp = document.getElementById('mgrPhoneEdit-' + idx);
  const name = nameInp.value.trim();
  if (!name) return;
  const oldMgr = areaManagersList[idx];
  areaManagersList[idx] = {
    ...oldMgr,
    name,
    region: regSel.value,
    phone: phoneInp ? phoneInp.value.trim() : (oldMgr.phone || ''),
    staff: Array.isArray(oldMgr.staff) ? oldMgr.staff : []
  };
  renderDirectoryLists();
  await persistDirectoryState(snap, `עודכן ${moLbl('manager', 'מנהל')}: ${name}`);
}

async function toggleStaffForManager(mgrIdx, staffName) {
  if (!isManagerMode()) return;
  const mgr = areaManagersList[mgrIdx];
  if (!mgr || !staffName) return;
  await flushPreviousUndoIfPending();
  const curStaff = Array.isArray(mgr.staff) ? [...mgr.staff] : [];
  const exists = curStaff.includes(staffName);
  const actionText = exists
    ? `הוסר ${staffName} מהצוות של ${mgr.name}`
    : `שויך ${staffName} למנהל האזור ${mgr.name}`;
  const snap = cloneStateSnapshot(actionText);

  const nextStaff = exists
    ? curStaff.filter(s => s !== staffName)
    : [...curStaff, staffName];

  areaManagersList[mgrIdx] = {
    ...mgr,
    staff: nextStaff
  };
  renderDirectoryLists();
  await persistDirectoryState(snap, actionText);
}

async function assignStaffToManagerByName(staffName, targetMgrId) {
  if (!isManagerMode() || !staffName || targetMgrId === '__MULTI__') return;
  await flushPreviousUndoIfPending();
  const targetMgr = targetMgrId ? areaManagersList.find(m => m.id === targetMgrId) : null;
  const actionText = targetMgr
    ? `שויך ${staffName} למנהל האזור ${targetMgr.name}`
    : `בוטל שיוך מנהל אזור ל-${staffName}`;
  const snap = cloneStateSnapshot(actionText);

  areaManagersList = areaManagersList.map(m => {
    const cleaned = (Array.isArray(m.staff) ? m.staff : []).filter(s => s !== staffName);
    if (targetMgr && m.id === targetMgr.id) {
      cleaned.push(staffName);
    }
    return { ...m, staff: cleaned };
  });

  renderDirectoryLists();
  await persistDirectoryState(snap, actionText);
}

async function removeAreaManager(idx) {
  if (!isManagerMode()) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('הוסר מנהל אזור');
  const removed = areaManagersList[idx];
  areaManagersList.splice(idx, 1);
  if (removed && selectedManagerView === removed.id) selectedManagerView = 'ALL';
  if (removed && myManagerId === removed.id) {
    myManagerId = '';
    saveMyManagerState();
  }
  renderDirectoryLists();
  await persistDirectoryState(snap, `הוסר ${moLbl('manager', 'מנהל')}: ${removed ? removed.name : ''}`);
}

async function addStaffMember() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canAddResource('staff', staffList.length, 1)) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('נוסף איש שטח');
  const inp = document.getElementById('newStaffNameInput');
  const mgrSel = document.getElementById('newStaffManagerSelect');
  const val = inp.value.trim();
  const mgrId = mgrSel ? mgrSel.value : '';
  if (!val) return;
  if (!staffList.includes(val)) {
    staffList.push(val);
    if (mgrId) {
      const mIdx = areaManagersList.findIndex(m => m.id === mgrId);
      if (mIdx >= 0) {
        const cur = Array.isArray(areaManagersList[mIdx].staff) ? areaManagersList[mIdx].staff : [];
        if (!cur.includes(val)) {
          areaManagersList[mIdx] = { ...areaManagersList[mIdx], staff: [...cur, val] };
        }
      }
    }
    renderDirectoryLists();
    const mgrObj = mgrId ? areaManagersList.find(m => m.id === mgrId) : null;
    await persistDirectoryState(snap, mgrObj ? `נוסף איש שטח: ${val} (צוות ${mgrObj.name})` : `נוסף ${moLbl('worker', 'איש צוות')}: ${val}`);
  }
  inp.value = '';
}

async function renameStaffMember(idx) {
  if (!isManagerMode()) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('עודכן איש שטח');
  const inp = document.getElementById('staffEditInput-' + idx);
  const newName = inp.value.trim();
  const oldName = staffList[idx];
  if (!newName || newName === oldName || staffList.includes(newName)) return;

  staffList[idx] = newName;
  if (selectedTechView === oldName) selectedTechView = newName;
  areaManagersList = areaManagersList.map(m => ({
    ...m,
    staff: Array.isArray(m.staff)
      ? Array.from(new Set(m.staff.map(s => s === oldName ? newName : s)))
      : []
  }));
  const renamedTicketsPayloads = [];
  tickets = tickets.map(t => {
    if (t.assigned_to === oldName) {
      const updatedT = { ...t, assigned_to: newName };
      renamedTicketsPayloads.push(ticketToDbPayload(updatedT));
      return updatedT;
    }
    return t;
  });
  if (renamedTicketsPayloads.length) {
    enqueueOfflineOp({ type: 'upsert_tickets_batch', key: 'rename_staff_' + Date.now(), payload: renamedTicketsPayloads });
  }
  const nowIsoSt = new Date().toISOString();
  let schedStTouched = false;
  upcomingSchedule = upcomingSchedule.map(it => {
    if (it && it.assignedTo === oldName) { schedStTouched = true; return { ...it, assignedTo: newName, updated_at: nowIsoSt }; }
    return it;
  });
  if (schedStTouched) {
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIsoSt }] });
  }
  renderDirectoryLists();
  await persistDirectoryState(snap, `עודכן ${moLbl('worker', 'איש צוות')}: ${newName}`);
}

async function removeStaffMember(idx) {
  if (!isManagerMode() || staffList.length <= 1) return;
  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot('הוסר איש שטח');
  const removed = staffList[idx];
  staffList.splice(idx, 1);
  if (selectedTechView === removed) selectedTechView = 'ALL';
  areaManagersList = areaManagersList.map(m => ({
    ...m,
    staff: Array.isArray(m.staff) ? m.staff.filter(s => s !== removed) : []
  }));
  renderDirectoryLists();
  await persistDirectoryState(snap, `הוסר ${moLbl('worker', 'איש צוות')}: ${removed}`);
}

function toggleBulkPaste() {
  document.getElementById('bulkPasteBox').classList.toggle('hidden');
}

async function applyBulkGardens(replaceAll) {
  if (!isManagerMode()) return;
  const raw = document.getElementById('bulkGardensTextarea').value;
  const _rawBulkReg = document.getElementById('bulkRegionSelect').value;
  const selectedRegion = (_rawBulkReg && _rawBulkReg !== '__UPGRADE_REGIONS__') ? _rawBulkReg : (regionsList[0] || getDefaultRegionName());
  const lines = raw.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  if (!lines.length) return;
  const baseCount = replaceAll ? 0 : gardensList.length;
  if (window.BillingEngine && !window.BillingEngine.canAddResource('sites', baseCount, lines.length)) return;

  if (replaceAll && gardensList.length > 0) {
    const ok = confirm(`⚠️ אזהרה: פעולת "החלף רשימה" תמחק את כל ${gardensList.length} ה${moLbl('sites', 'אתרים')} הקיימים ותחליף אותם ב-${lines.length} חדשים.\n\nהאם להמשיך? (תהיה לך אפשרות לבטל תוך 5 שניות)`);
    if (!ok) return;
  }

  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(replaceAll ? `הוחלפה רשימת ה${moLbl('sites', 'אתרים')} (${lines.length})` : `נוספו ${lines.length} ${moLbl('sites', 'אתרים')} לרשימה`);

  const parsedNew = lines.map((line, i) => {
    let [leftPart, addrPart] = line.split('|').map(s => (s || '').trim());
    let cleanLeft = leftPart || line;
    let cleanAddr = addrPart || '';
    if (!cleanAddr && cleanLeft.includes(' — ')) {
      const idxDash = cleanLeft.lastIndexOf(' — ');
      const rightSide = cleanLeft.slice(idxDash + 3).trim();
      const rightTown = extractTownFromGardenLabel(rightSide, '');
      const rightNoParen = rightSide.replace(/\s*\(יישוב:\s*[^)]+\)\s*$/i, '').trim();
      if (rightTown && rightNoParen && rightNoParen !== rightTown) {
        cleanAddr = rightSide;
        cleanLeft = cleanLeft.slice(0, idxDash).trim();
      }
    }
    const town = extractTownFromGardenLabel(cleanLeft, cleanAddr) || 'כללי';
    const cleanName = stripTownSuffix(cleanLeft, town) || cleanLeft;
    return {
      id: makeId('g' + i),
      name: cleanName,
      town,
      region: selectedRegion,
      address: cleanAddr,
      lat: null,
      lng: null
    };
  });

  if (replaceAll) {
    gardensList = parsedNew;
  } else {
    gardensList = [...parsedNew, ...gardensList];
  }

  document.getElementById('bulkGardensTextarea').value = '';
  document.getElementById('bulkPasteBox').classList.add('hidden');
  renderDirectoryLists();
  await persistDirectoryState(snap, replaceAll ? `הוחלפה רשימת ה${moLbl('sites', 'אתרים')} (${parsedNew.length})` : `נוספו ${parsedNew.length} ${moLbl('sites', 'אתרים')}`);
  const bulkIdsToGeo = parsedNew.filter(g => g.address && typeof g.lat !== 'number').map(g => g.id);
  if (bulkIdsToGeo.length) {
    autoGeocodeGardensInBackground(bulkIdsToGeo);
  }
}

async function clearAllGardens() {
  if (!isManagerMode()) return;
  if (!gardensList.length) return;

  const ok = confirm(`⚠️ אזהרה: פעולה זו תמחק את כל ${gardensList.length} ה${moLbl('sites', 'יעדים')} מהרשימה!\n\nהאם אתה בטוח שברצונך לנקות הכל? (יש 5 שניות לביטול)`);
  if (!ok) return;

  await flushPreviousUndoIfPending();
  const prevCount = gardensList.length;
  const snap = cloneStateSnapshot(`נמחקו ${prevCount} ${moLbl('sites', 'אתרים')}`);
  gardensList = [];
  renderDirectoryLists();
  await persistDirectoryState(snap, `נמחקו ${prevCount} ${moLbl('sites', 'אתרים')} מהרשימה`);
}


// ==================== SMART 3-TIER GEOCODING ENGINE (STRICT TOWN BOUNDS + SHOMRON/IL SUPPORT) ====================
const LARGE_CITY_RADIUS_NAMES = new Set([
  'ירושלים', 'תל אביב', 'תל אביב יפו', 'חיפה', 'באר שבע', 'ראשון לציון',
  'פתח תקווה', 'אשדוד', 'נתניה', 'מודיעין', 'מודיעין מכבים רעות',
  'אילת', 'אשקלון', 'חדרה', 'רחובות', 'חולון', 'רמת גן', 'בני ברק',
  'הרצליה', 'כפר סבא', 'רעננה', 'לוד', 'רמלה', 'בית שמש', 'כרמיאל', 'נהריה', 'טבריה',
  'New York', 'NYC', 'Brooklyn', 'Queens', 'Manhattan', 'Los Angeles', 'Chicago', 'Houston', 'London'
]);

function parseDirectCoordsFromAddress(rawAddress) {
  const s = String(rawAddress || '').trim();
  if (!s) return null;
  let m = s.match(/(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})/);
  if (!m) {
    m = s.match(/(?:ll=|@|q=|destination=)(-?\d{1,2}\.\d{3,})[,%2C\s]+(-?\d{1,3}\.\d{3,})/i);
  }
  if (m) {
    const lat = parseFloat(m[1]);
    const lng = parseFloat(m[2]);
    if (isFinite(lat) && isFinite(lng) && lat >= -85 && lat <= 85 && lng >= -180 && lng <= 180) {
      return { lat, lng, source: 'direct_coords', precision: 'gps' };
    }
  }
  return null;
}

function getEffectiveTownForGeocode(rawAddress, rawTown = '') {
  let town = String(rawTown || '').trim();
  if (town === 'כללי' || town === 'ללא יישוב' || town === 'General') town = '';
  const addr = String(rawAddress || '').trim();
  if (!town && addr) {
    const parenTown = addr.match(/\(יישוב:\s*([^)]+)\)/i);
    if (parenTown && parenTown[1]) {
      town = parenTown[1].trim();
    }
  }
  if (!town && addr && typeof lookupIsraeliTownCoord === 'function') {
    const hit = lookupIsraeliTownCoord('', addr, '', '');
    if (hit && hit.precision === 'town' && hit.matchedTown) {
      town = hit.matchedTown;
    }
  }
  if (!town && addr && typeof extractTownFromAddress === 'function') {
    town = extractTownFromAddress(addr) || '';
  }
  return town;
}

function getTownGeoAnchor(townStr) {
  const cleanTown = String(townStr || '').trim();
  if (!cleanTown || typeof lookupIsraeliTownCoord !== 'function') return null;
  const ref = lookupIsraeliTownCoord(cleanTown, '', '', '');
  if (!ref || ref.precision !== 'town') return null;
  const matchedName = ref.matchedTown || cleanTown;
  const isUsMetro = /^[A-Za-z\s]+$/.test(matchedName);
  const maxRadiusKm = isUsMetro ? 22 : (LARGE_CITY_RADIUS_NAMES.has(matchedName) ? 9.5 : 4.5);
  const dLat = maxRadiusKm / 111.0;
  const dLng = maxRadiusKm / (111.0 * Math.max(0.25, Math.cos((ref.lat * Math.PI) / 180)));
  return {
    town: matchedName,
    lat: ref.lat,
    lng: ref.lng,
    maxRadiusKm,
    minLat: ref.lat - dLat,
    maxLat: ref.lat + dLat,
    minLng: ref.lng - dLng,
    maxLng: ref.lng + dLng
  };
}

function cleanAddressForGeocode(rawAddress, rawTown = '') {
  let addr = String(rawAddress || '').trim();
  let town = getEffectiveTownForGeocode(addr, rawTown);

  // Normalize comma spacing ("השגב 28,ברוכין" -> "השגב 28, ברוכין") & strip noise
  addr = addr
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(?:קומה|ק['"׳]\s*|דירה|כניסה|בניין|מבנה|חדר|אגף|ת\.?ד\.?)\s*[א-ת0-9'"׳״\-\/]+/gi, ' ')
    .replace(/(?:apt|suite|ste|floor|fl|unit|bldg)\.?\s*[a-z0-9\-]+/gi, ' ')
    .replace(/^(?:רחוב|רח['"׳״]?|רח\.)\s+/i, '')
    .replace(/[|•]/g, ', ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/(?:,\s*){2,}/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,\-–—]+|[\s,\-–—]+$/g, '')
    .trim();

  // Remove duplicate town from street part so we never send "ברוכין, ברוכין"
  let streetPart = addr;
  if (town) {
    const escapedTown = town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const townEndRx = new RegExp('(?:[\\s,\\-–—]+)?' + escapedTown + '(?:[\\s,\\-–—]+(?:ישראל|israel))?$', 'i');
    streetPart = streetPart.replace(townEndRx, '').trim();
    streetPart = streetPart.replace(/^[\s,\-–—]+|[\s,\-–—]+$/g, '').trim();
  }
  streetPart = streetPart.replace(/(?:,\s*)?(?:ישראל|israel)$/i, '').trim();

  // Street-only fallback (without house number) for streets whose house numbers aren't mapped yet
  const streetOnlyPart = streetPart
    .replace(/\s+\d+[א-תa-z]?(?:\s*[\/-]\s*\d+[א-תa-z]?)?$/i, '')
    .replace(/^\d+[א-תa-z]?\s+/, '')
    .trim();

  const hasHe = /[\u0590-\u05FF]/.test(`${addr} ${town}`);
  const anchor = getTownGeoAnchor(town);

  // Build clean query WITHOUT appending ", ישראל" when we already have a town (prevents Shomron/Judea&Samaria mismatch!)
  const cleanParts = [];
  if (streetPart) cleanParts.push(streetPart);
  else if (addr) cleanParts.push(addr);
  if (town && !cleanParts.some(p => p.includes(town))) cleanParts.push(town);

  const queryNoCountry = cleanParts.join(', ');
  const fullQuery = (hasHe && !anchor) ? [...cleanParts, 'ישראל'].join(', ') : queryNoCountry;

  return {
    raw: String(rawAddress || '').trim(),
    streetPart: streetPart || addr,
    streetOnlyPart: (streetOnlyPart && streetOnlyPart.length >= 2 && streetOnlyPart !== streetPart) ? streetOnlyPart : '',
    town,
    hasHe,
    anchor,
    queryNoCountry,
    fullQuery
  };
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isCoordConsistentWithTown(lat, lng, townStr) {
  const anchor = getTownGeoAnchor(townStr);
  if (!anchor) return true;
  const distKm = haversineKm(lat, lng, anchor.lat, anchor.lng);
  return distKm <= anchor.maxRadiusKm;
}

function isGardenPinOutOfTown(g) {
  if (!g || typeof g.lat !== 'number' || typeof g.lng !== 'number' || !isFinite(g.lat) || !isFinite(g.lng)) {
    return false;
  }
  const town = getEffectiveTownForGeocode(g.address, g.town);
  if (!town) return false;
  return !isCoordConsistentWithTown(g.lat, g.lng, town);
}

function isReturnedCityConflicting(returnedCityText, expectedTown) {
  const exp = String(expectedTown || '').trim();
  const ret = String(returnedCityText || '').trim();
  if (!exp || !ret) return false;
  const normExp = normalizeHebrewFinals(normalizeSearchText(exp));
  const normRet = normalizeHebrewFinals(normalizeSearchText(ret));
  if (!normExp || !normRet) return false;
  if (normRet.includes(normExp) || normExp.includes(normRet)) return false;

  // Check if returned text explicitly mentions a DIFFERENT major Israeli city
  const majorCitiesCheck = [
    ['תל אביב', 'tel aviv'], ['ירושלים', 'jerusalem'], ['חיפה', 'haifa'],
    ['באר שבע', 'beer sheva', 'beersheba'], ['פתח תקווה', 'petah tikva'],
    ['בני ברק', 'bnei brak'], ['רמת גן', 'ramat gan'], ['חולון', 'holon'],
    ['בת ים', 'bat yam'], ['ראשון לציון', 'rishon'], ['נתניה', 'netanya'],
    ['אשדוד', 'ashdod'], ['אשקלון', 'ashkelon'], ['רחובות', 'rehovot'],
    ['הרצליה', 'herzliya'], ['כפר סבא', 'kfar saba'], ['רעננה', 'raanana'],
    ['ראש העין', 'rosh haayin'], ['אלעד', 'elad'], ['אריאל', 'ariel'],
    ['מודיעין', 'modiin'], ['אילת', 'eilat'], ['טבריה', 'tiberias']
  ];
  for (const aliases of majorCitiesCheck) {
    const expMatchesGroup = aliases.some(a => normExp.includes(normalizeHebrewFinals(normalizeSearchText(a))));
    if (expMatchesGroup) continue;
    const retMatchesGroup = aliases.some(a => normRet.includes(normalizeHebrewFinals(normalizeSearchText(a))));
    if (retMatchesGroup) return true;
  }
  return false;
}

async function fetchGeocodeArcGis(queryStr, cleaned) {
  if (!queryStr) return null;
  const params = new URLSearchParams({
    SingleLine: queryStr,
    f: 'json',
    maxLocations: '5',
    outFields: 'Match_addr,Addr_type,City,Region,Subregion'
  });
  if (cleaned.hasHe) {
    // Include BOTH ISR and PSE so Judea & Samaria / Shomron settlements (Bruchin, Ariel, Leshem, etc.) are found!
    params.set('countryCode', 'ISR,PSE');
    params.set('langCode', 'HE');
  }
  if (cleaned.anchor) {
    params.set('location', `${cleaned.anchor.lng.toFixed(5)},${cleaned.anchor.lat.toFixed(5)}`);
    params.set('searchExtent', `${cleaned.anchor.minLng.toFixed(5)},${cleaned.anchor.minLat.toFixed(5)},${cleaned.anchor.maxLng.toFixed(5)},${cleaned.anchor.maxLat.toFixed(5)}`);
  }

  const resp = await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?${params.toString()}`);
  if (!resp.ok) return null;
  const data = await resp.json();
  const cands = (data && Array.isArray(data.candidates)) ? data.candidates : [];
  const rejectedTypes = new Set(['Locality', 'Subadmin', 'Admin', 'Postal', 'PostalLoc', 'Country', 'Zone']);

  for (const c of cands) {
    const score = Number(c.score || 0);
    const attrs = c.attributes || {};
    const addrType = String(attrs.Addr_type || '');
    const lat = Number(c.location && c.location.y);
    const lng = Number(c.location && c.location.x);
    if (!isFinite(lat) || !isFinite(lng) || score < 76) continue;
    if (rejectedTypes.has(addrType)) continue;
    if (!isCoordConsistentWithTown(lat, lng, cleaned.town)) continue;
    if (isReturnedCityConflicting(`${attrs.City || ''} ${attrs.Match_addr || ''}`, cleaned.town)) continue;
    return { lat, lng, source: 'arcgis', addrType, score, usedNominatim: false };
  }
  return null;
}

let _lastNominatimRequestMs = 0;
let _nominatimBackoffUntilMs = 0;

async function waitNominatimThrottle() {
  const now = Date.now();
  if (_nominatimBackoffUntilMs > now) return false;
  const elapsed = now - _lastNominatimRequestMs;
  if (elapsed < 1100) {
    await new Promise(r => setTimeout(r, 1100 - elapsed));
  }
  _lastNominatimRequestMs = Date.now();
  return true;
}

async function fetchGeocodeNominatim(cleaned, batchMode = false) {
  if (Date.now() < _nominatimBackoffUntilMs) return null;
  // Include BOTH il and ps so OpenStreetMap returns streets in Judea & Samaria / Shomron settlements too!
  const ccParam = cleaned.hasHe ? '&countrycodes=il,ps' : '';
  const langParam = cleaned.hasHe ? '&accept-language=he' : '&accept-language=en';
  const vbParam = cleaned.anchor
    ? `&viewbox=${cleaned.anchor.minLng.toFixed(5)},${cleaned.anchor.maxLat.toFixed(5)},${cleaned.anchor.maxLng.toFixed(5)},${cleaned.anchor.minLat.toFixed(5)}&bounded=1`
    : '';
  const badTypes = new Set(['city', 'town', 'village', 'municipality', 'administrative', 'county', 'state', 'country', 'suburb', 'hamlet']);

  const urls = [];
  if (cleaned.queryNoCountry) {
    urls.push(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4${ccParam}${langParam}${vbParam}&q=${encodeURIComponent(cleaned.queryNoCountry)}`);
  }
  if (cleaned.anchor && cleaned.streetOnlyPart) {
    urls.push(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4${ccParam}${langParam}${vbParam}&q=${encodeURIComponent(cleaned.streetOnlyPart)}`);
  } else if (cleaned.streetOnlyPart && cleaned.town) {
    const streetOnlyQ = `${cleaned.streetOnlyPart}, ${cleaned.town}`;
    urls.push(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4${ccParam}${langParam}${vbParam}&q=${encodeURIComponent(streetOnlyQ)}`);
  }
  if (!batchMode) {
    if (cleaned.streetPart && cleaned.town) {
      urls.push(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4${ccParam}${langParam}${vbParam}&street=${encodeURIComponent(cleaned.streetPart)}&city=${encodeURIComponent(cleaned.town)}`);
    }
    if (cleaned.anchor && cleaned.streetPart && cleaned.streetPart !== cleaned.queryNoCountry) {
      urls.push(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=4${ccParam}${langParam}${vbParam}&q=${encodeURIComponent(cleaned.streetPart)}`);
    }
  }

  const seenUrls = new Set();
  for (const url of urls) {
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);
    const allowed = await waitNominatimThrottle();
    if (!allowed) return null;
    try {
      const resp = await fetch(url);
      if (resp.status === 429 || resp.status === 403) {
        // Respect Nominatim rate limit gracefully instead of spamming
        _nominatimBackoffUntilMs = Date.now() + 15000;
        return null;
      }
      if (!resp.ok) continue;
      const arr = await resp.json();
      if (!Array.isArray(arr) || !arr.length) continue;
      for (const item of arr) {
        const lat = parseFloat(item.lat);
        const lng = parseFloat(item.lon);
        const aType = String(item.addresstype || item.type || '').toLowerCase();
        const addrObj = item.address || {};
        const hasStreetAddr = Boolean(addrObj.road || addrObj.pedestrian || addrObj.house_number || addrObj.building || addrObj.amenity || item.class === 'highway');
        if (!isFinite(lat) || !isFinite(lng)) continue;
        if (badTypes.has(aType) && !hasStreetAddr) continue;
        if (!isCoordConsistentWithTown(lat, lng, cleaned.town)) continue;
        const retCity = addrObj.city || addrObj.town || addrObj.village || '';
        if (isReturnedCityConflicting(retCity, cleaned.town)) continue;
        return { lat, lng, source: 'nominatim', usedNominatim: true };
      }
    } catch (e) {}
  }
  return null;
}

async function fetchGeocodePhoton(cleaned) {
  const queries = [cleaned.queryNoCountry];
  if (cleaned.streetOnlyPart && cleaned.town) {
    queries.push(`${cleaned.streetOnlyPart}, ${cleaned.town}`);
  }
  if (cleaned.anchor && cleaned.streetPart && cleaned.streetPart !== cleaned.queryNoCountry) {
    queries.push(cleaned.streetPart);
  }
  const biasParam = cleaned.anchor
    ? `&lat=${cleaned.anchor.lat.toFixed(5)}&lon=${cleaned.anchor.lng.toFixed(5)}&bbox=${cleaned.anchor.minLng.toFixed(5)},${cleaned.anchor.minLat.toFixed(5)},${cleaned.anchor.maxLng.toFixed(5)},${cleaned.anchor.maxLat.toFixed(5)}`
    : '';
  const badVals = new Set(['city', 'town', 'village', 'county', 'state', 'country', 'suburb']);
  const seen = new Set();

  for (const qStr of queries) {
    if (!qStr || seen.has(qStr)) continue;
    seen.add(qStr);
    try {
      const resp = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(qStr)}&limit=5${biasParam}`);
      if (!resp.ok) continue;
      const data = await resp.json();
      const feats = (data && Array.isArray(data.features)) ? data.features : [];
      for (const f of feats) {
        const coords = f.geometry && f.geometry.coordinates;
        const props = f.properties || {};
        if (!Array.isArray(coords) || coords.length < 2) continue;
        const lng = parseFloat(coords[0]);
        const lat = parseFloat(coords[1]);
        if (!isFinite(lat) || !isFinite(lng)) continue;
        const hasStreet = Boolean(props.street || props.housenumber || (props.osm_key === 'highway') || (props.osm_key === 'building') || (props.osm_key === 'amenity'));
        if (badVals.has(String(props.osm_value || '').toLowerCase()) && !hasStreet) continue;
        if (!isCoordConsistentWithTown(lat, lng, cleaned.town)) continue;
        if (isReturnedCityConflicting(props.city || props.locality || '', cleaned.town)) continue;
        return { lat, lng, source: 'photon', usedNominatim: false };
      }
    } catch (e) {}
  }
  return null;
}

async function geocodeAddressSmart(rawAddress, rawTown = '', rawName = '', options = {}) {
  const direct = parseDirectCoordsFromAddress(rawAddress);
  if (direct) return direct;

  const cleaned = cleanAddressForGeocode(rawAddress, rawTown);
  if (!cleaned.queryNoCountry || cleaned.raw === 'בבנייה' || cleaned.raw.startsWith('http://') || cleaned.raw.startsWith('https://')) {
    return null;
  }
  const batchMode = Boolean(options && options.batchMode);

  // Tier 1: ArcGIS World Geocoding (fast, bounded to town, ISR+PSE)
  try {
    const arcHit = await fetchGeocodeArcGis(cleaned.fullQuery, cleaned);
    if (arcHit) return arcHit;
    if (cleaned.streetOnlyPart && cleaned.town) {
      const streetQ = `${cleaned.streetOnlyPart}, ${cleaned.town}`;
      const arcStreetHit = await fetchGeocodeArcGis(streetQ, cleaned);
      if (arcStreetHit) return arcStreetHit;
    }
  } catch (e) {}

  // Tier 2: Komoot Photon (OpenStreetMap street database, fast & batch-friendly, bounded bbox)
  try {
    const phHit = await fetchGeocodePhoton(cleaned);
    if (phHit) return phHit;
  } catch (e) {}

  // Tier 3: OpenStreetMap Nominatim (politely throttled at >=1.1s so batch NEVER gets 429-blocked!)
  try {
    const nomHit = await fetchGeocodeNominatim(cleaned, batchMode);
    if (nomHit) return nomHit;
  } catch (e) {}

  return null;
}

let _bgGeocodeQueue = [];
let _bgGeocodeActive = false;

function autoGeocodeGardensInBackground(gardenIds) {
  const ids = (Array.isArray(gardenIds) ? gardenIds : [gardenIds]).filter(Boolean);
  if (!ids.length) return;
  ids.forEach(id => {
    if (!_bgGeocodeQueue.includes(id)) _bgGeocodeQueue.push(id);
  });
  if (!_bgGeocodeActive) {
    processBgGeocodeQueue();
  }
}

async function processBgGeocodeQueue() {
  if (_bgGeocodeActive) return;
  _bgGeocodeActive = true;
  let updatedAny = false;

  try {
    while (_bgGeocodeQueue.length > 0) {
      const gId = _bgGeocodeQueue.shift();
      const g = gardensList.find(x => x.id === gId);
      if (!g) continue;
      const wasOutOfTown = isGardenPinOutOfTown(g);
      if (!wasOutOfTown && typeof g.lat === 'number' && typeof g.lng === 'number' && isFinite(g.lat) && isFinite(g.lng)) continue;
      if (!g.address || !String(g.address).trim() || String(g.address).trim() === 'בבנייה') continue;

      const hit = await geocodeAddressSmart(g.address, g.town, g.name);
      const curG = gardensList.find(x => x.id === gId);
      if (curG) {
        if (hit && isFinite(hit.lat) && isFinite(hit.lng)) {
          curG.lat = hit.lat;
          curG.lng = hit.lng;
          updatedAny = true;
        } else if (wasOutOfTown) {
          curG.lat = null;
          curG.lng = null;
          updatedAny = true;
        }
        if (updatedAny) {
          invalidatePerfCaches();
          saveLocalCache();
          const dirModal = document.getElementById('directoryModal');
          if (dirModal && !dirModal.classList.contains('hidden')) renderDirectoryLists();
          if (currentRole === 'admin' && isManagerMode() && typeof initOrUpdateAdminNationalMap === 'function') {
            initOrUpdateAdminNationalMap(false);
          }
        }
      }

      if (_bgGeocodeQueue.length > 0) {
        await new Promise(r => setTimeout(r, (hit && hit.usedNominatim) ? 1050 : 250));
      }
    }

    if (updatedAny) {
      const nowIso = new Date().toISOString();
      const payload = [
        { key: 'regions', value: regionsList, updated_at: nowIso },
        { key: 'area_managers', value: areaManagersList, updated_at: nowIso },
        { key: 'gardens', value: gardensList, updated_at: nowIso },
        { key: 'staff', value: staffList, updated_at: nowIso },
        { key: 'gardens_history', value: gardensHistory, updated_at: nowIso }
      ];
      enqueueOfflineOp({ type: 'upsert_directory', key: 'directory_bundle', payload });
      saveLocalCache();
      if (!undoCommitTimeout) {
        await commitOutboxNow();
      }
      if (currentRole === 'admin' && isManagerMode() && typeof initOrUpdateAdminNationalMap === 'function') {
        initOrUpdateAdminNationalMap(false);
      }
    }
  } finally {
    _bgGeocodeActive = false;
    flushPendingSyncIfIdle();
  }
}

async function geocodeDraftAddressInModal() {
  const addrVal = (document.getElementById('amAddressInput')?.value || '').trim();
  const townVal = (document.getElementById('amTownInput')?.value || '').trim();
  const nameVal = (document.getElementById('amNameInput')?.value || '').trim();
  const statusEl = document.getElementById('amGpsStatus');
  const btn = document.getElementById('amGeocodeAddrBtn');
  const en = isEnUi();

  if (!addrVal) {
    if (statusEl) statusEl.textContent = en ? 'Enter a street address first' : 'הזן קודם כתובת רחוב למעלה';
    document.getElementById('amAddressInput')?.focus();
    return;
  }
  if (btn) {
    btn.disabled = true;
    btn.textContent = en ? '⏳ Locating...' : '⏳ מאתר כתובת...';
  }
  try {
    const hit = await geocodeAddressSmart(addrVal, townVal, nameVal);
    if (hit && isFinite(hit.lat) && isFinite(hit.lng)) {
      draftGardenLat = hit.lat;
      draftGardenLng = hit.lng;
      updateAddressGpsUi();
    } else {
      if (statusEl) statusEl.textContent = en ? '⚠️ Street not found in this city — check street name or drop GPS pin' : '⚠️ הרחוב לא נמצא ביישוב זה — בדוק שם רחוב או דקור GPS';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = en ? '🔍 Locate by Address' : '🔍 אתר לפי כתובת';
    }
  }
}

async function addGardenItem() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canAddResource('sites', gardensList.length, 1)) return;
  const nameInp = document.getElementById('newGardenNameInput');
  const townInp = document.getElementById('newGardenTownInput');
  const regSel = document.getElementById('newGardenRegionSelect');
  const addrInp = document.getElementById('newGardenAddressInput');

  const rawName = nameInp.value.trim();
  if (!rawName) return;

  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(`נוסף ${moLbl('siteShort', 'יעד')}: ${rawName}`);

  const address = addrInp.value.trim();
  const town = townInp.value.trim() || extractTownFromGardenLabel(rawName, address) || 'כללי';
  const cleanName = stripTownSuffix(rawName, town) || rawName;
  const region = (regSel.value && regSel.value !== '__UPGRADE_REGIONS__') ? regSel.value : inferRegionFromTown(town);
  const directCoords = parseDirectCoordsFromAddress(address);
  const newGardenId = makeId('g');

  gardensList.unshift({
    id: newGardenId,
    name: cleanName,
    town,
    region,
    address,
    lat: directCoords ? directCoords.lat : null,
    lng: directCoords ? directCoords.lng : null
  });

  nameInp.value = '';
  townInp.value = '';
  addrInp.value = '';
  renderDirectoryLists();
  await persistDirectoryState(snap, `נוסף ${moLbl('siteShort', 'יעד')}: ${rawName}`);
  if (address && !directCoords) {
    autoGeocodeGardensInBackground([newGardenId]);
  }
}

async function removeGardenById(id) {
  if (!isManagerMode()) return;
  const target = gardensList.find(g => g.id === id);
  if (!target) return;

  await flushPreviousUndoIfPending();
  const label = gardenDisplayTitle(target);
  const snap = cloneStateSnapshot(`נמחק ${moLbl('siteShort', 'יעד')}: ${label}`);
  gardensList = gardensList.filter(g => g.id !== id);
  renderDirectoryLists();
  await persistDirectoryState(snap, `נמחק ${moLbl('siteShort', 'יעד')}: ${label}`);
}

// ==================== GARDEN NAME, ADDRESS & GPS EDITOR (REQUIRES MANAGER EDIT MODE) ====================
function openAddressModal(gardenId, fallbackKindergarten = '', fallbackTown = '') {
  if (!isManagerMode()) {
    openPinUnlockModal(() => openAddressModal(gardenId, fallbackKindergarten, fallbackTown), 'manager', true);
    return;
  }

  let g = gardensList.find(x => x.id === gardenId);
  if (!g && fallbackKindergarten) {
    g = findGardenRecord(fallbackKindergarten, fallbackTown);
    if (!g) {
      g = {
        id: makeId('g'),
        name: fallbackKindergarten,
        town: fallbackTown || extractTownFromGardenLabel(fallbackKindergarten) || 'כללי',
        region: inferRegionFromTown(fallbackTown),
        address: '',
        lat: null,
        lng: null
      };
      gardensList.unshift(g);
    }
  }
  if (!g) return;

  activeAddressGardenId = g.id;
  draftGardenLat = g.lat;
  draftGardenLng = g.lng;

  const regions = getAllRegions();
  const regChoices = regions.length ? regions : [getDefaultRegionName()];
  const regSel = document.getElementById('amRegionSelect');
  regSel.innerHTML = buildRegionSelectOptionsHtml(regChoices, false);
  regSel.value = (g.region && regChoices.includes(g.region)) ? g.region : regChoices[0];

  document.getElementById('amGardenName').textContent = gardenNameWithAddressText(g);
  document.getElementById('amNameInput').value = stripTownSuffix(g.name, g.town) || g.name || '';
  document.getElementById('amTownInput').value = g.town || '';
  document.getElementById('amAddressInput').value = g.address || '';
  const cnEl = document.getElementById('amContactNameInput');
  const cpEl = document.getElementById('amContactPhoneInput');
  const gcEl = document.getElementById('amGateCodeInput');
  const bnEl = document.getElementById('amBuildingNotesInput');
  if (cnEl) cnEl.value = g.contact_name || '';
  if (cpEl) cpEl.value = g.contact_phone || '';
  if (gcEl) gcEl.value = g.gate_code || '';
  if (bnEl) bnEl.value = g.building_notes || '';
  updateAddressGpsUi();
  checkGardenMergePreview();
  document.getElementById('addressModal').classList.remove('hidden');
}

function checkGardenMergePreview() {
  const nameVal = document.getElementById('amNameInput').value.trim();
  const townVal = document.getElementById('amTownInput').value.trim();
  const addrVal = document.getElementById('amAddressInput') ? document.getElementById('amAddressInput').value.trim() : '';
  const noticeBox = document.getElementById('amMergeNotice');
  const detailsEl = document.getElementById('amMergeDetails');
  const saveBtn = document.getElementById('amSaveBtn');

  const matches = findMatchingGardensForMerge(activeAddressGardenId, nameVal, townVal, addrVal);
  if (matches.length > 0) {
    const target = matches[0];
    const targetLocParts = [];
    if (target.town && target.town !== 'כללי') targetLocParts.push(target.town);
    if (target.address) targetLocParts.push(target.address);
    else if (typeof target.lat === 'number') targetLocParts.push('מיקום GPS שמור');
    const targetLoc = targetLocParts.length ? ` (${targetLocParts.join(' • ')})` : '';
    detailsEl.textContent = `בשמירה, המוסד הנוכחי יאוחד לתוך "${gardenDisplayTitle(target)}"${targetLoc} וכל הקריאות של שניהם יסונכרנו יחד.`;
    noticeBox.classList.remove('hidden');
    saveBtn.textContent = `🔄 שמור ואחד ${moLbl('sites', 'יעדים')}`;
    saveBtn.className = 'flex-1 bg-indigo-700 hover:bg-indigo-800 text-white font-bold py-3 rounded-xl shadow transition';
  } else {
    noticeBox.classList.add('hidden');
    saveBtn.textContent = `שמור פרטי ${moLbl('siteShort', 'יעד')}`;
    saveBtn.className = 'flex-1 bg-teal-700 hover:bg-teal-800 text-white font-bold py-3 rounded-xl shadow transition';
  }
}

function updateAddressGpsUi() {
  const statusEl = document.getElementById('amGpsStatus');
  const clearBtn = document.getElementById('amClearGpsBtn');
  if (typeof draftGardenLat === 'number' && typeof draftGardenLng === 'number') {
    statusEl.textContent = `✅ ${draftGardenLat.toFixed(5)}, ${draftGardenLng.toFixed(5)}`;
    clearBtn.classList.remove('hidden');
  } else {
    statusEl.textContent = 'לא נשמרו נ.צ.';
    clearBtn.classList.add('hidden');
  }
}

function captureCurrentGpsForGarden() {
  const btn = document.getElementById('amGpsBtn');
  if (!navigator.geolocation) {
    document.getElementById('amGpsStatus').textContent = 'הדפדפן לא תומך ב-GPS';
    return;
  }
  btn.textContent = '⏳ מאתר מיקום GPS...';
  navigator.geolocation.getCurrentPosition(
    pos => {
      draftGardenLat = pos.coords.latitude;
      draftGardenLng = pos.coords.longitude;
      btn.textContent = '📍 דקור מיקום GPS נוכחי';
      updateAddressGpsUi();
    },
    err => {
      btn.textContent = '📍 דקור מיקום GPS נוכחי';
      document.getElementById('amGpsStatus').textContent = 'שגיאת GPS: אשר גישה למיקום';
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function clearGardenGps() {
  draftGardenLat = null;
  draftGardenLng = null;
  updateAddressGpsUi();
}

function closeAddressModal() {
  setTimeout(() => { if (typeof restoreDailyRouteIfPinned === 'function' && !isAnyModalOpen()) restoreDailyRouteIfPinned(); }, 0);
  document.getElementById('addressModal').classList.add('hidden');
  activeAddressGardenId = null;
  flushPendingSyncIfIdle();
}

async function saveAddressModal() {
  if (!isManagerMode()) return;
  const idx = gardensList.findIndex(g => g.id === activeAddressGardenId);
  if (idx < 0) return;
  await flushPreviousUndoIfPending();
  const addrUndoSnap = cloneStateSnapshot(`עודכנו פרטי ${moLbl('siteShort', 'יעד')}`);

  const oldGarden = { ...gardensList[idx] };
  const newTown = document.getElementById('amTownInput').value.trim() || oldGarden.town;
  const rawNewNameInput = document.getElementById('amNameInput').value.trim() || oldGarden.name;
  const rawNewName = stripTownSuffix(rawNewNameInput, newTown) || rawNewNameInput;
  const _rawAmReg = document.getElementById('amRegionSelect').value;
  const newRegion = (_rawAmReg && _rawAmReg !== '__UPGRADE_REGIONS__') ? _rawAmReg : oldGarden.region;
  const newAddress = document.getElementById('amAddressInput').value.trim();
  const newContactName = (document.getElementById('amContactNameInput')?.value || '').trim();
  const newContactPhone = (document.getElementById('amContactPhoneInput')?.value || '').trim();
  const newGateCode = (document.getElementById('amGateCodeInput')?.value || '').trim();
  const newBuildingNotes = (document.getElementById('amBuildingNotesInput')?.value || '').trim();

  const duplicates = findMatchingGardensForMerge(oldGarden.id, rawNewName, newTown, newAddress);
  const affectedGardenIds = new Set([oldGarden.id, ...duplicates.map(d => d.id)]);
  const affectedLabels = new Set([
    oldGarden.name,
    gardenDisplayTitle(oldGarden),
    gardenTicketKey(oldGarden),
    ...duplicates.flatMap(d => [d.name, gardenDisplayTitle(d), gardenTicketKey(d)])
  ]);

  const ticketIndicesToUpdate = [];
  tickets.forEach((t, tIdx) => {
    const ctx = resolveTicketContext(t);
    if (ctx.garden) {
      if (affectedGardenIds.has(ctx.garden.id)) {
        ticketIndicesToUpdate.push(tIdx);
      }
      return;
    }
    const tKind = String(t.kindergarten || '').trim();
    const tTown = String(t.town || ctx.town || '').trim();
    if (affectedLabels.has(tKind) && (!tTown || tTown === oldGarden.town || duplicates.some(d => d.town === tTown))) {
      ticketIndicesToUpdate.push(tIdx);
    }
  });

  let finalSavedGarden;

  if (duplicates.length > 0) {
    const primaryTarget = duplicates[0];
    const duplicateIdsToRemove = new Set([oldGarden.id, ...duplicates.slice(1).map(d => d.id)]);

    const preferredName = (rawNewName === gardenDisplayTitle(primaryTarget) && primaryTarget.name)
      ? primaryTarget.name
      : stripTownSuffix(rawNewName, newTown) || rawNewName;

    const mergedAddress = newAddress || primaryTarget.address || oldGarden.address || '';
    const mergedLat = (typeof draftGardenLat === 'number')
      ? draftGardenLat
      : (typeof primaryTarget.lat === 'number' ? primaryTarget.lat : oldGarden.lat);
    const mergedLng = (typeof draftGardenLng === 'number')
      ? draftGardenLng
      : (typeof primaryTarget.lng === 'number' ? primaryTarget.lng : oldGarden.lng);

    finalSavedGarden = {
      ...primaryTarget,
      name: preferredName,
      town: newTown || primaryTarget.town,
      region: newRegion || primaryTarget.region,
      address: mergedAddress,
      lat: mergedLat,
      lng: mergedLng,
      contact_name: newContactName || primaryTarget.contact_name || oldGarden.contact_name || '',
      contact_phone: newContactPhone || primaryTarget.contact_phone || oldGarden.contact_phone || '',
      gate_code: newGateCode || primaryTarget.gate_code || oldGarden.gate_code || '',
      building_notes: newBuildingNotes || primaryTarget.building_notes || oldGarden.building_notes || ''
    };

    gardensList = gardensList
      .filter(g => !duplicateIdsToRemove.has(g.id))
      .map(g => g.id === primaryTarget.id ? finalSavedGarden : g);
  } else {
    finalSavedGarden = {
      ...oldGarden,
      name: rawNewName,
      region: newRegion,
      town: newTown,
      address: newAddress,
      lat: draftGardenLat,
      lng: draftGardenLng,
      contact_name: newContactName,
      contact_phone: newContactPhone,
      gate_code: newGateCode,
      building_notes: newBuildingNotes
    };
    gardensList[idx] = finalSavedGarden;
  }

  // CRITICAL: invalidate lookup cache immediately after mutating gardensList so gardenTicketKey() computes the NEW address/name!
  invalidatePerfCaches();
  const unifiedKindergartenTitle = gardenDisplayTitle(finalSavedGarden);
  const unifiedKindergartenKey = gardenTicketKey(finalSavedGarden);
  const unifiedTown = finalSavedGarden.town;
  const nowIsoAddr = new Date().toISOString();

  const updatedTicketBatch = [];
  ticketIndicesToUpdate.forEach(tIdx => {
    const t = tickets[tIdx];
    if (t.kindergarten !== unifiedKindergartenKey || t.town !== unifiedTown) {
      const updatedTicket = {
        ...t,
        kindergarten: unifiedKindergartenKey,
        town: unifiedTown
      };
      tickets[tIdx] = updatedTicket;
      updatedTicketBatch.push(ticketToDbPayload(updatedTicket));
    }
  });
  if (updatedTicketBatch.length) {
    enqueueOfflineOp({ type: 'upsert_tickets_batch', key: 'addr_update_' + finalSavedGarden.id, payload: updatedTicketBatch });
  }

  let schedRemapped = false;
  upcomingSchedule = upcomingSchedule.map(it => {
    if (it && affectedGardenIds.has(it.gardenId)) {
      schedRemapped = true;
      return {
        ...it,
        gardenId: finalSavedGarden.id,
        gardenName: unifiedKindergartenTitle,
        town: unifiedTown,
        region: finalSavedGarden.region || it.region,
        address: finalSavedGarden.address || '',
        updated_at: nowIsoAddr
      };
    }
    return it;
  });
  if (schedRemapped) {
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIsoAddr }] });
  }

  let shopRemapped = false;
  shoppingItems = shoppingItems.map(it => {
    if (it && affectedGardenIds.has(it.gardenId)) {
      shopRemapped = true;
      return {
        ...it,
        gardenId: finalSavedGarden.id,
        gardenLabel: unifiedKindergartenTitle,
        town: unifiedTown,
        region: finalSavedGarden.region || it.region
      };
    }
    return it;
  });
  if (shopRemapped) {
    enqueueOfflineOp({ type: 'upsert_directory', key: 'shopping_items', payload: [{ key: 'shopping_items', value: shoppingItems, updated_at: nowIsoAddr }] });
  }

  if (duplicates.length > 0) {
    if (dailyRoute && Array.isArray(dailyRoute.gardenIds) && dailyRoute.gardenIds.some(id => affectedGardenIds.has(id))) {
      dailyRoute.gardenIds = Array.from(new Set(dailyRoute.gardenIds.map(id => affectedGardenIds.has(id) ? finalSavedGarden.id : id)));
      saveDailyRouteState();
    }
    if (myInstitutions && Array.isArray(myInstitutions.gardenIds) && myInstitutions.gardenIds.some(id => affectedGardenIds.has(id))) {
      myInstitutions.gardenIds = Array.from(new Set(myInstitutions.gardenIds.map(id => affectedGardenIds.has(id) ? finalSavedGarden.id : id)));
      saveMyInstitutionsState();
    }
  }

  closeAddressModal();

  const dirModal = document.getElementById('directoryModal');
  if (dirModal && !dirModal.classList.contains('hidden')) {
    renderDirectoryLists();
  }

  const addrOrTownChanged = (newAddress !== (oldGarden.address || '')) || (newTown !== (oldGarden.town || ''));
  const userKeptOldPin = (draftGardenLat === oldGarden.lat && draftGardenLng === oldGarden.lng);
  let needAutoGeoAfterSave = false;
  if (finalSavedGarden.address) {
    const directHit = parseDirectCoordsFromAddress(finalSavedGarden.address);
    if (directHit) {
      finalSavedGarden.lat = directHit.lat;
      finalSavedGarden.lng = directHit.lng;
    } else if (addrOrTownChanged && userKeptOldPin) {
      finalSavedGarden.lat = null;
      finalSavedGarden.lng = null;
      needAutoGeoAfterSave = true;
    } else if (typeof finalSavedGarden.lat !== 'number' || typeof finalSavedGarden.lng !== 'number') {
      needAutoGeoAfterSave = true;
    }
  }

  await persistDirectoryState(addrUndoSnap, `עודכן ${moLbl('siteShort', 'יעד')}: ${unifiedKindergartenTitle}`);
  if (needAutoGeoAfterSave && finalSavedGarden && finalSavedGarden.id) {
    autoGeocodeGardensInBackground([finalSavedGarden.id]);
  }

  if (activeWorkTicketId) {
    const nav = buildNavigationInfo(finalSavedGarden, unifiedKindergartenTitle, unifiedTown);
    document.getElementById('wmGarden').textContent = gardenNameWithAddressText(finalSavedGarden, unifiedKindergartenTitle, unifiedTown);
    document.getElementById('wmAddressText').textContent = nav.label;
    document.getElementById('wmWazeLink').href = nav.wazeUrl;
    document.getElementById('wmRegionBadge').textContent = finalSavedGarden.region;
  }
}

function openAddressEditorForActiveTicket() {
  const t = tickets.find(x => x.id === activeWorkTicketId);
  if (!t) return;
  const ctx = resolveTicketContext(t);
  openAddressModal(ctx.garden ? ctx.garden.id : '', t.kindergarten, ctx.town);
}

// ==================== CLOUD & SYNC STATUS MODAL ====================
function renderCloudStatusModal() {
  const connEl = document.getElementById('cloudStatusConnBadge');
  const queueEl = document.getElementById('cloudStatusQueueVal');
  const lastEl = document.getElementById('cloudStatusLastSyncVal');
  const storageEl = document.getElementById('cloudStatusStorageVal');
  const descEl = document.getElementById('cloudStatusDescBox');
  const syncNowBtn = document.getElementById('cloudStatusSyncBtn');
  const upgradeBtn = document.getElementById('cloudStatusUpgradeBtn');
  const en = isEnUi();
  const cloudEnabled = hasCloudBackend();

  if (!cloudEnabled) {
    if (connEl) {
      connEl.textContent = en ? '💾 Local Device Only' : '💾 שמור במכשיר בלבד';
      connEl.className = 'text-xs sm:text-sm font-extrabold text-sky-800 mt-1';
    }
    if (queueEl) {
      queueEl.textContent = en ? 'Local Mode' : 'ללא סנכרון ענן';
      queueEl.className = 'text-xs sm:text-sm font-extrabold text-slate-600 mt-1';
    }
    if (lastEl) {
      lastEl.textContent = en ? 'Paid plans only' : 'זמין למנויים';
      lastEl.className = 'text-xs sm:text-sm font-extrabold text-amber-800 mt-1';
    }
    if (storageEl) {
      storageEl.textContent = en ? '🔒 Paid Feature' : '🔒 ענן למנויים 👑';
      storageEl.className = 'text-xs sm:text-sm font-extrabold text-amber-800 mt-1';
    }
    if (descEl) {
      descEl.className = 'text-xs text-amber-950 bg-amber-50 border border-amber-300 rounded-xl p-3 leading-relaxed font-semibold';
      descEl.textContent = en
        ? 'On the Free plan, all sites and work orders are saved locally on this device only. Upgrade to Basic ($6/mo) or above to enable automatic Cloud Sync, photo backup, and access from PC & phone.'
        : 'בגרסה החינמית כל האתרים והקריאות נשמרים מקומית במכשיר זה בלבד. כדי להפעיל סנכרון אוטומטי לענן, גיבוי תמונות וגישה מהמחשב ומהנייד — יש לשדרג לחבילת בסיס (25 ₪ לחודש) ומעלה.';
    }
    if (syncNowBtn) syncNowBtn.classList.add('hidden');
    if (upgradeBtn) upgradeBtn.classList.remove('hidden');
    return;
  }

  if (syncNowBtn) syncNowBtn.classList.remove('hidden');
  if (upgradeBtn) upgradeBtn.classList.add('hidden');
  if (storageEl) {
    storageEl.textContent = en ? '☁️ Auto-Backup' : '☁️ גיבוי אוטומטי';
    storageEl.className = 'text-xs sm:text-sm font-extrabold text-teal-800 mt-1';
  }
  if (descEl) {
    descEl.className = 'text-xs text-slate-600 bg-teal-50/70 border border-teal-200/80 rounded-xl p-3 leading-relaxed';
    descEl.textContent = en
      ? 'All your workspace data and photos sync automatically across devices. If you go offline, changes are stored safely on your device and synced once reconnected.'
      : 'כל הנתונים והתמונות של העסק שלך מסתנכרנים אוטומטית בין כל המכשירים. במקרה של ניתוק אינטרנט, הפעולות נשמרות זמנית במכשיר ונשלחות אוטומטית כשהקליטה חוזרת.';
  }

  if (connEl) {
    if (currentCloudSyncState === 'online' && offlineOutbox.length === 0) {
      connEl.textContent = en ? '✅ Connected' : '✅ פעיל ומחובר';
      connEl.className = 'text-xs sm:text-sm font-extrabold text-emerald-700 mt-1';
    } else if (currentCloudSyncState === 'syncing') {
      connEl.textContent = en ? '🔄 Syncing...' : '🔄 מסנכרן...';
      connEl.className = 'text-xs sm:text-sm font-extrabold text-amber-700 mt-1';
    } else {
      connEl.textContent = en ? '📡 Offline' : '📡 מנותק זמנית';
      connEl.className = 'text-xs sm:text-sm font-extrabold text-rose-700 mt-1';
    }
  }

  if (queueEl) {
    const cnt = Array.isArray(offlineOutbox) ? offlineOutbox.length : 0;
    queueEl.textContent = cnt === 0
      ? (en ? '0 pending' : 'הכל מסונכרן (0)')
      : (en ? `${cnt} pending` : `${cnt} ממתינים לשליחה`);
    queueEl.className = cnt === 0
      ? 'text-xs sm:text-sm font-extrabold text-emerald-700 mt-1'
      : 'text-xs sm:text-sm font-extrabold text-amber-700 mt-1';
  }

  if (lastEl) {
    lastEl.className = 'text-xs sm:text-sm font-extrabold text-slate-900 mt-1';
    if (lastCloudSyncTimeIso) {
      const d = new Date(lastCloudSyncTimeIso);
      lastEl.textContent = d.toLocaleTimeString(en ? 'en-US' : 'he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } else {
      lastEl.textContent = en ? 'Just now' : 'טרם סונכרן';
    }
  }
}

function openSqlModal() {
  renderCloudStatusModal();
  document.getElementById('sqlModal')?.classList.remove('hidden');
}

function closeSqlModal() {
  document.getElementById('sqlModal')?.classList.add('hidden');
  flushPendingSyncIfIdle();
}

// ==================== TICKET DATES, AGE BADGE & CLOSING AUDIT LOG ====================
function getTicketMeta(ticketId) {
  return (ticketMetaMap && ticketId && ticketMetaMap[ticketId]) ? ticketMetaMap[ticketId] : null;
}

function getCurrentActorLabel(ticketObj = null) {
  if (isManagerMode()) {
    if (selectedManagerView && selectedManagerView !== 'ALL') {
      const m = areaManagersList.find(x => x.id === selectedManagerView);
      if (m && m.name) return m.name;
    }
    if (selectedTechView && selectedTechView !== 'ALL') return selectedTechView;
    const ctx = ticketObj ? resolveTicketContext(ticketObj) : null;
    if (ctx && ctx.region) {
      const regMgr = areaManagersList.find(m => m.region === ctx.region);
      if (regMgr && regMgr.name) return regMgr.name;
    }
    return 'מנהל אזור';
  }
  if (selectedTechView && selectedTechView !== 'ALL') return selectedTechView;
  if (ticketObj && ticketObj.assigned_to && ticketObj.assigned_to !== 'לא משויך') {
    return ticketObj.assigned_to;
  }
  return 'איש שטח';
}

function recordTicketClosedMeta(ticketId, closedByName = '') {
  if (!ticketId) return;
  const prev = (ticketMetaMap[ticketId] && typeof ticketMetaMap[ticketId] === 'object') ? ticketMetaMap[ticketId] : {};
  ticketMetaMap[ticketId] = {
    ...prev,
    closed_at: new Date().toISOString(),
    closed_by: (closedByName || '').trim() || getCurrentActorLabel()
  };
  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'ticket_meta',
    payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
  });
}

function clearTicketClosedMeta(ticketId) {
  if (!ticketId || !ticketMetaMap[ticketId]) return;
  const prev = ticketMetaMap[ticketId];
  if (prev && Array.isArray(prev.bm_updates) && prev.bm_updates.length > 0) {
    const cleaned = { ...prev };
    delete cleaned.closed_at;
    delete cleaned.closed_by;
    ticketMetaMap[ticketId] = cleaned;
  } else {
    delete ticketMetaMap[ticketId];
  }
  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'ticket_meta',
    payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
  });
}

function getTicketBuildingUpdates(ticketId) {
  const meta = getTicketMeta(ticketId);
  if (!meta || !Array.isArray(meta.bm_updates)) return [];
  return meta.bm_updates.filter(u => u && (u.text || parsePhotoList(u.photo).length > 0));
}

function buildBuildingUpdatesStripHtml(ticketId, compact = false) {
  const updates = getTicketBuildingUpdates(ticketId);
  if (!updates.length) return '';
  return `
    <div class="mt-2 bg-sky-50/90 border border-sky-200/90 rounded-xl ${compact ? 'p-2' : 'p-2.5'} space-y-1.5">
      <div class="flex items-center justify-between gap-1">
        <span class="text-[11px] font-extrabold text-sky-950">💬 עדכונים מ${moLbl('requester', 'מזמין העבודה')} (${updates.length}):</span>
      </div>
      <div class="space-y-1.5">
        ${updates.map((u, uIdx) => {
          const uPhotos = parsePhotoList(u.photo);
          const photoWord = uPhotos.length > 1 ? `📷 צורפו ${uPhotos.length} תמונות נוספות` : '📷 צורפה תמונה נוספת';
          return `
          <div class="bg-white/95 border border-sky-200/70 rounded-lg px-2.5 py-1.5 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold text-slate-800 leading-snug">${u.text ? escapeHtml(u.text) : photoWord}</span>
              ${u.created_at ? `<span class="text-[10px] font-bold text-slate-400 shrink-0">${escapeHtml(formatDateTimeShortHe(u.created_at))}</span>` : ''}
            </div>
            ${uPhotos.length ? `
              <div class="flex flex-wrap gap-1.5 mt-1">
                ${uPhotos.map((pSrc, pIdx) => `
                  <img onclick="event.stopPropagation(); openBuildingUpdateLightbox('${escapeAttr(ticketId)}', ${uIdx}, ${pIdx})" src="${escapeAttr(pSrc)}" alt="תמונה נוספת ${pIdx + 1}" class="w-16 h-16 object-cover rounded-lg border border-sky-300 cursor-pointer" />
                `).join('')}
              </div>
            ` : ''}
          </div>
        `;
        }).join('')}
      </div>
    </div>
  `;
}

// ==================== BUILDING MANAGER PINNED INSTITUTIONS ("המוסד שלי") ====================
function loadMyInstitutionsState() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_MY_INSTITUTIONS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.gardenIds)) {
        myInstitutions = {
          gardenIds: parsed.gardenIds.map(x => String(x || '').trim()).filter(Boolean),
          onlyMine: parsed.onlyMine !== undefined ? Boolean(parsed.onlyMine) : true
        };
        return;
      }
    }
  } catch (e) {}
  myInstitutions = { gardenIds: [], onlyMine: true };
}

function saveMyInstitutionsState() {
  try {
    orgStorageSet(STORAGE_KEY_MY_INSTITUTIONS, JSON.stringify(myInstitutions));
  } catch (e) {}
  updateMyInstitutionsBadges();
}

function getValidMyInstitutions() {
  if (!myInstitutions || !Array.isArray(myInstitutions.gardenIds)) return [];
  const byId = new Map(gardensList.map(g => [g.id, g]));
  return myInstitutions.gardenIds.map(id => byId.get(id)).filter(Boolean);
}

function isGardenPinnedByTeacher(gardenId) {
  return Boolean(gardenId && myInstitutions && Array.isArray(myInstitutions.gardenIds) && myInstitutions.gardenIds.includes(gardenId));
}

function updateMyInstitutionsBadges() {
  const valid = getValidMyInstitutions();
  const badge = document.getElementById('menuMyInstitutionsBadge');
  if (badge) badge.textContent = String(valid.length);
}

function togglePinMyInstitution(gardenId) {
  if (!gardenId) return;
  if (!Array.isArray(myInstitutions.gardenIds)) myInstitutions.gardenIds = [];
  if (myInstitutions.gardenIds.includes(gardenId)) {
    myInstitutions.gardenIds = myInstitutions.gardenIds.filter(id => id !== gardenId);
  } else {
    myInstitutions.gardenIds.push(gardenId);
    myInstitutions.onlyMine = true;
  }
  saveMyInstitutionsState();
  if (typeof renderMyInstitutionsModalList === 'function') {
    const m = document.getElementById('myInstitutionsModal');
    if (m && !m.classList.contains('hidden')) renderMyInstitutionsModalList();
  }
  if (typeof renderTeacherView === 'function') renderTeacherView();
}

function setTeacherOnlyMine(onlyMine) {
  myInstitutions.onlyMine = Boolean(onlyMine);
  saveMyInstitutionsState();
  if (typeof renderTeacherView === 'function') renderTeacherView();
}

function formatDateTimeShortHe(isoStr) {
  if (window.I18n && window.I18n.isEn && window.I18n.isEn()) {
    return window.I18n.formatDateTimeShort(isoStr);
  }
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yy} ${hh}:${mi}`;
}

function formatDateOnlyShortHe(isoStr) {
  if (window.I18n && window.I18n.isEn && window.I18n.isEn()) {
    return window.I18n.formatDateShort(isoStr);
  }
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

function getTicketAgeHours(t) {
  if (!t || !t.created_at) return 0;
  const ts = new Date(t.created_at).getTime();
  if (isNaN(ts)) return 0;
  return Math.max(0, (Date.now() - ts) / (1000 * 60 * 60));
}

function buildTicketAgeAndAuditHtml(t) {
  const openedDate = formatDateOnlyShortHe(t.created_at);
  const parts = [];
  if (openedDate) {
    parts.push(`<span class="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded-md">📅 נפתחה: ${escapeHtml(openedDate)}</span>`);
  }

  if (t.status !== 'טופלה') {
    const hours = getTicketAgeHours(t);
    const days = Math.floor(hours / 24);
    const isUrgentOverdue = (t.priority === 'דחופה' && hours >= 24);
    const isWeekOverdue = days >= 7;

    if (isUrgentOverdue) {
      const lbl = days >= 2 ? `פתוחה ${days} ימים` : (days === 1 ? 'מעל 24 שעות' : `מעל ${Math.floor(hours)} שעות`);
      parts.push(`<span class="text-[10px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded-md shadow-xs">🚨 חריגה דחופה • ${lbl}</span>`);
    } else if (isWeekOverdue) {
      parts.push(`<span class="text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-md">🔥 פתוחה ${days} ימים</span>`);
    } else if (days >= 3) {
      parts.push(`<span class="text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md">⏱️ פתוחה ${days} ימים</span>`);
    } else if (days >= 1) {
      parts.push(`<span class="text-[10px] font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md">⏱️ ${days === 1 ? 'אתמול' : 'לפני יומיים'}</span>`);
    } else if (openedDate) {
      parts.push(`<span class="text-[10px] font-bold bg-teal-50 text-teal-800 px-1.5 py-0.5 rounded-md">⏱️ היום</span>`);
    }
  } else {
    const meta = getTicketMeta(t.id);
    if (meta && (meta.closed_at || meta.closed_by)) {
      const when = meta.closed_at ? formatDateTimeShortHe(meta.closed_at) : '';
      const who = meta.closed_by ? ` ע״י ${meta.closed_by}` : '';
      parts.push(`<span class="text-[10px] font-extrabold bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-0.5 rounded-md">✅ נסגרה${when ? ' ' + escapeHtml(when) : ''}${escapeHtml(who)}</span>`);
    }
  }

  return parts.length ? `<div class="flex flex-wrap items-center gap-1 mt-1.5">${parts.join('')}</div>` : '';
}

// ==================== BUILDING FILE ("תיק מבנה") UI RENDERER ====================
function hasBuildingFileData(g) {
  if (!g) return false;
  return Boolean((g.contact_name && g.contact_name.trim()) ||
    (g.contact_phone && g.contact_phone.trim()) ||
    (g.gate_code && g.gate_code.trim()) ||
    (g.building_notes && g.building_notes.trim()));
}

function buildBuildingFileHtml(gardenObj, compact = false) {
  if (!gardenObj || !hasBuildingFileData(gardenObj)) return '';
  const phoneClean = String(gardenObj.contact_phone || '').replace(/[^0-9+]/g, '');
  const waPhone = normalizeIsraeliPhoneForWa(gardenObj.contact_phone);

  return `
    <div class="bg-amber-50/80 border border-amber-200/90 rounded-xl ${compact ? 'p-2' : 'p-2.5'} space-y-1.5 text-xs">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[11px] font-extrabold text-amber-950">🗂️ ${moLbl('contactFileTitle', 'כרטיס אתר')}</span>
          ${gardenObj.gate_code ? `<span class="bg-white border border-amber-300 text-amber-950 text-[11px] font-extrabold px-2 py-0.5 rounded-md">🔑 קוד כניסה: ${escapeHtml(gardenObj.gate_code)}</span>` : ''}
        </div>
        ${phoneClean ? `
          <div class="flex items-center gap-1 shrink-0">
            <a href="tel:${escapeAttr(phoneClean)}" onclick="event.stopPropagation()" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold px-2 py-1 rounded-lg flex items-center gap-1 transition">
              <span>📞</span>
              <span>${gardenObj.contact_name ? escapeHtml(gardenObj.contact_name) : 'חייג'}</span>
            </a>
            ${waPhone ? `<a href="https://wa.me/${escapeAttr(waPhone)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="שלח וואטסאפ ל${moLbl('requester', 'איש הקשר')}" class="bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold px-2 py-1 rounded-lg transition">💬</a>` : ''}
          </div>
        ` : (gardenObj.contact_name ? `<span class="text-[11px] font-bold text-amber-900">👤 ${escapeHtml(gardenObj.contact_name)}</span>` : '')}
      </div>
      ${gardenObj.building_notes ? `<div class="text-[11px] font-semibold text-amber-950/90 leading-snug">📝 ${escapeHtml(gardenObj.building_notes)}</div>` : ''}
    </div>
  `;
}

// ==================== ORGANIZED APP MENU MODAL ====================
function openAppMenuModal() {
  syncDirectoryControls();
  updateInstallAppUi();
  if (window.BillingEngine && window.BillingEngine.refreshUi) {
    window.BillingEngine.refreshUi();
  }
  if (typeof resetAppMenuAccordions === 'function') {
    resetAppMenuAccordions();
  }
  document.getElementById('appMenuModal')?.classList.remove('hidden');
}

function closeAppMenuModal() {
  document.getElementById('appMenuModal')?.classList.add('hidden');
  flushPendingSyncIfIdle();
}

function updateArchiveMenuUi() {
  const lbl = document.getElementById('menuArchiveLabel');
  const badge = document.getElementById('menuArchiveBadge');
  if (!lbl || !badge) return;
  const closedInMemory = tickets.filter(t => t.status === 'טופלה').length;
  const totalClosed = Math.max(archiveClosedCount, closedInMemory);
  lbl.textContent = isEnUi() ? 'Archive' : 'ארכיון';
  if (archiveLoaded) {
    badge.textContent = `${totalClosed} ✓`;
    badge.className = 'shrink-0 bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded-full';
  } else {
    badge.textContent = totalClosed > 0 ? String(totalClosed) : (isEnUi() ? 'Load' : 'טען');
    badge.className = 'shrink-0 bg-slate-200 text-slate-700 text-[10px] px-1.5 py-0.5 rounded-full';
  }
}

async function loadArchiveFromMenu() {
  await ensureArchiveLoaded(true);
  updateArchiveMenuUi();
  closeAppMenuModal();
}

// ==================== HOME REGION ("אזור הבית שלי") ====================
function loadHomeRegionState() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_HOME_REGION);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        homeRegion = String(parsed.region || '').trim();
        homeRegionOnly = parsed.only !== undefined ? Boolean(parsed.only) : Boolean(homeRegion);
      } else if (typeof raw === 'string') {
        homeRegion = raw.trim();
        homeRegionOnly = Boolean(homeRegion);
      }
    }
  } catch (e) {}
}

function saveHomeRegionState() {
  try {
    orgStorageSet(STORAGE_KEY_HOME_REGION, JSON.stringify({
      region: homeRegion,
      only: homeRegionOnly
    }));
  } catch (e) {}
}

function setHomeRegion(regionName, forceOnly = true) {
  homeRegion = String(regionName || '').trim();
  homeRegionOnly = homeRegion ? Boolean(forceOnly) : false;
  saveHomeRegionState();
  syncDirectoryControls();
  renderAll();
}

function toggleHomeRegionOnly(onlyHome) {
  if (!homeRegion) return;
  homeRegionOnly = Boolean(onlyHome);
  saveHomeRegionState();
  renderAll();
}

function buildHomeRegionBarHtml() {
  if (window.BillingEngine && window.BillingEngine.isSoloPlan && window.BillingEngine.isSoloPlan()) return '';
  const regions = getAllRegions();
  if (!regions.length) return '';

  if (homeRegion && regions.includes(homeRegion)) {
    return `
      <div class="bg-teal-50/90 border border-teal-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="flex items-center gap-1.5 font-extrabold text-teal-950">
          <span>🏠</span>
          <span>אזור הבית: ${escapeHtml(homeRegion)}</span>
        </div>
        <div class="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-teal-200 font-bold">
          <button type="button" onclick="toggleHomeRegionOnly(true)" class="px-2.5 py-1 rounded-md text-[11px] transition ${homeRegionOnly ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">🏠 רק ${escapeHtml(homeRegion)}</button>
          <button type="button" onclick="toggleHomeRegionOnly(false)" class="px-2.5 py-1 rounded-md text-[11px] transition ${!homeRegionOnly ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">🌍 כל הארץ (${regions.length})</button>
        </div>
      </div>
    `;
  }

  return `
    <div class="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
      <span class="text-[11px] font-bold text-slate-600">🏠 לפתיחה ישירה על האזור שלך, בחר אזור בית:</span>
      <select onchange="if(this.value) setHomeRegion(this.value, true)" class="bg-teal-50 border border-teal-200 rounded-lg px-2 py-1 text-[11px] font-extrabold text-teal-900 outline-none">
        <option value="">בחר אזור בית...</option>
        ${regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('')}
      </select>
    </div>
  `;
}

// ==================== SMART MATERIALS DICTIONARY & TRUCK LOADING CHECKLIST ====================
const DEFAULT_MATERIALS_DICTIONARY = [
  {
    id: 'md-toilet',
    category: 'אינסטלציה',
    label: 'ניאגרה / אסלה / מיכל הדחה',
    keywords: ['ניאגרה', 'אסלה', 'מיכל הדחה', 'מצוף', 'מושב אסלה', 'שירותים'],
    materials: ['מצוף אוניברסלי לניאגרה', 'גומיית אטם', 'פעמון לניאגרה', 'צינור הזנה גמיש 3/8', 'סרט טפלון']
  },
  {
    id: 'md-faucet',
    category: 'אינסטלציה',
    label: 'ברז / נזילה / כיור / סיפון',
    keywords: ['ברז', 'נזילה', 'נזילת', 'דליפה', 'טפטוף', 'סיפון', 'כיור', 'סתימה', 'ביוב', 'ניקוז', 'ברזייה'],
    materials: ['ברז ניל 1/2', 'סיפון שרשורי לכיור', 'מנגנון לברז', 'ראש ברז', 'סיקה', 'סילר אטימה', 'סרט טפלון']
  },
  {
    id: 'md-waterheater',
    category: 'אינסטלציה',
    label: 'מים חמים / מערבל / דוד',
    keywords: ['מערבל', 'תרמוסטט', 'טרמוסטטי', 'דוד', 'מים חמים', 'אל חוזר'],
    materials: ['מערבל מים תרמוסטטי', 'שסתום אל-חוזר', 'צינור גמיש מחוזק', 'סרט טפלון']
  },
  {
    id: 'md-doorlock',
    category: 'נגרות ואלומיניום',
    label: 'דלת / מנעול / צילינדר / ידית',
    keywords: ['דלת', 'מנעול', 'צילינדר', 'מפתח', 'ידית', 'משקוף', 'לשונית', 'לא ננעלת'],
    materials: ['צילינדר', 'מפתח', 'סט ידיות לדלת', 'מנעול חבוי', 'ברגים קודחים', 'מברגה']
  },
  {
    id: 'md-fingerguard',
    category: 'בטיחות וחצר',
    label: 'מגן אצבעות / בטיחות דלתות',
    keywords: ['מגן אצבעות', 'צביטת אצבעות', 'מגני אצבעות'],
    materials: ['מגן אצבעות לדלת', 'ברגים קודחים', 'ניטים', 'דבק דו-צדדי חזק']
  },
  {
    id: 'md-window',
    category: 'נגרות ואלומיניום',
    label: 'חלון / תריס / רשת יתושים',
    keywords: ['חלון', 'תריס', 'רשת יתושים', 'מגביל פתיחה', 'שלבים', 'רצועת תריס'],
    materials: ['מגביל פתיחה לחלון', 'רשת יתושים', 'גומי הצמדה לרשת', 'רצועת תריס', 'תפסים לתריס', 'סיקה', 'סיליקון שקוף']
  },
  {
    id: 'md-electric',
    category: 'חשמל',
    label: 'שקע / מפסק / לוח חשמל / פחת',
    keywords: ['שקע', 'מפסק', 'חשמל', 'פחת', 'קצר', 'לוח חשמל', 'מכסה לשקע', 'כבל חשוף'],
    materials: ['מכסה שקע מוגן ילדים', 'שקע גוויס', 'מפסק גוויס', 'שקע על-טיח', 'מפסק על-טיח', 'מהדקי חיבור', 'איזולירבנד', 'טסטר', 'רב-מודד']
  },
  {
    id: 'md-lighting',
    category: 'חשמל',
    label: 'תאורה / מנורה / גוף לד',
    keywords: ['תאורה', 'מנורה', 'נורה', 'לד', 'פרוז׳קטור', 'תאורת חירום', 'פלורסנט'],
    materials: ['גוף תאורה לד', 'נורות לד E27', 'גוף תאורת חירום', 'דיבלים', 'ברגים', 'מהדקי חיבור']
  },
  {
    id: 'md-ac',
    category: 'מיזוג',
    label: 'מזגן / שלט / ניקוז מיזוג',
    keywords: ['מזגן', 'מיזוג', 'מזגנים', 'שלט מזגן', 'פילטר מזגן', 'טפטוף מהמזגן'],
    materials: ['שלט אוניברסלי למזגן', 'סוללות', 'צינור ניקוז שרשורי למזגן', 'ספריי חיטוי למזגן']
  },
  {
    id: 'md-gate',
    category: 'מסגרות ובנייה',
    label: 'שער / גדר / ריתוך / ציר',
    keywords: ['שער', 'גדר', 'ציר', 'ריתוך', 'סורג', 'בריח', 'קפיץ לשער'],
    materials: ['ציר לשער', 'בריח לשער', 'קפיץ מחזיר לשער', 'בורג ג׳מבו', 'דיבלים', 'ספריי צבע', 'ממיר חלודה', 'רתכת', 'אלקטרודות']
  },
  {
    id: 'md-wallpaint',
    category: 'מסגרות ובנייה',
    label: 'קיר / צבע / רטיבות / טיח / אריח',
    keywords: ['קיר', 'צבע', 'קילוף', 'קילופי צבע', 'טיח', 'רטיבות', 'עובש', 'סדק', 'אריח', 'קרמיקה', 'ריצוף', 'מרצפת'],
    materials: ['שפכטל', 'קלסימו', 'מרית', 'צבע אקרילי לבן', 'רולר', 'סיקה', 'סילר אטימה', 'דבק קרמיקה', 'רובה']
  },
  {
    id: 'md-yard',
    category: 'בטיחות וחצר',
    label: 'חצר / ארגז חול / הצללה / מתקן',
    keywords: ['חצר', 'ארגז חול', 'הצללה', 'רשת צל', 'מתקן', 'דשא סינטטי', 'משטח גומי', 'בורג בולט', 'פינה חדה'],
    materials: ['אזיקונים עבים עמידי UV', 'כבל פלדה', 'מהדקים לרשת צל', 'דבק לדשא סינטטי', 'דבק למשטח גומי', 'פקקי הגנה לברגים', 'שופין']
  }
];

const LEGACY_COMBINED_MATERIAL_MAP = {
  'צילינדר ומפתח': ['צילינדר', 'מפתח'],
  'צילינדר + מפתחות': ['צילינדר', 'מפתח'],
  'שקע/מפסק': ['שקע', 'מפסק'],
  'שקע / מפסק גוויס או על-טיח': ['שקע גוויס', 'מפסק גוויס', 'שקע על-טיח', 'מפסק על-טיח'],
  'סיקה / סילר': ['סיקה', 'סילר'],
  'סיקה / סילר אטימה': ['סיקה', 'סילר אטימה'],
  'סיקה / סיליקון שקוף': ['סיקה', 'סיליקון שקוף'],
  'גומיית אטם / פעמון': ['גומיית אטם', 'פעמון לניאגרה'],
  'מנגנון / ראש ברז': ['מנגנון לברז', 'ראש ברז'],
  'ברגים קודחים + מברגה': ['ברגים קודחים', 'מברגה'],
  'ברגים קודחים + ניטים': ['ברגים קודחים', 'ניטים'],
  'מגן אצבעות לדלת (פנים/חוץ)': ['מגן אצבעות לדלת'],
  'מגביל פתיחה לחלון (בטיחות)': ['מגביל פתיחה לחלון'],
  'רשת יתושים + גומי הצמדה': ['רשת יתושים', 'גומי הצמדה לרשת'],
  'רצועת תריס / תפסים': ['רצועת תריס', 'תפסים לתריס'],
  'מהדקי חיבור + איזולירבנד': ['מהדקי חיבור', 'איזולירבנד'],
  'טסטר + רב-מודד': ['טסטר', 'רב-מודד'],
  'דיבלים וברגים + מהדקים': ['דיבלים', 'ברגים', 'מהדקי חיבור'],
  'דיבלים וברגים': ['דיבלים', 'ברגים'],
  'שלט אוניברסלי למזגן + סוללות': ['שלט אוניברסלי למזגן', 'סוללות'],
  'ציר לשער / בריח': ['ציר לשער', 'בריח לשער'],
  'בורגי ג׳מבו ודיבלים': ['בורג ג׳מבו', 'דיבלים'],
  'בורגי ג\'מבו ודיבלים': ['בורג ג׳מבו', 'דיבלים'],
  'ספריי צבע / ממיר חלודה': ['ספריי צבע', 'ממיר חלודה'],
  'רתכת + אלקטרודות': ['רתכת', 'אלקטרודות'],
  'שפכטל / קלסימו + מרית': ['שפכטל', 'קלסימו', 'מרית'],
  'צבע אקרילי לבן + רולר': ['צבע אקרילי לבן', 'רולר'],
  'דבק קרמיקה / רובה': ['דבק קרמיקה', 'רובה'],
  'כבל פלדה + מהדקים לרשת צל': ['כבל פלדה', 'מהדקים לרשת צל'],
  'דבק לדשא סינטטי / משטח גומי': ['דבק לדשא סינטטי', 'דבק למשטח גומי'],
  'פקקי הגנה לברגים + שופין': ['פקקי הגנה לברגים', 'שופין'],
  'ספריי חיטוי וניקוי סוללה': ['ספריי חיטוי למזגן']
};

function splitCombinedMaterialEntry(raw) {
  const cleaned = String(raw || '').replace(/^חסר:\s*/, '').replace(/\s*\(×\d+\)\s*$/, '').trim();
  if (!cleaned) return [];
  if (LEGACY_COMBINED_MATERIAL_MAP[cleaned]) {
    return [...LEGACY_COMBINED_MATERIAL_MAP[cleaned]];
  }
  // Split by "+" first (always means separate items combined)
  const plusParts = cleaned.split(/\s*\+\s*/).map(s => s.trim()).filter(Boolean);
  const out = [];
  plusParts.forEach(part => {
    if (LEGACY_COMBINED_MATERIAL_MAP[part]) {
      out.push(...LEGACY_COMBINED_MATERIAL_MAP[part]);
      return;
    }
    // Split by "/" ONLY when NOT a numeric fraction like 1/2 or 3/8 (universal browser-safe, no lookbehind)
    const slashParts = part
      .replace(/(\d)\/(\d)/g, '$1__FRAC__$2')
      .split(/\s*\/\s*/)
      .map(s => s.replace(/__FRAC__/g, '/').trim())
      .filter(Boolean);
    if (slashParts.length > 1) {
      slashParts.forEach(sp => {
        if (LEGACY_COMBINED_MATERIAL_MAP[sp]) out.push(...LEGACY_COMBINED_MATERIAL_MAP[sp]);
        else if (sp) out.push(sp);
      });
    } else if (part) {
      out.push(part);
    }
  });
  return out;
}

function splitMaterialsArray(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  arr.forEach(raw => {
    splitCombinedMaterialEntry(raw).forEach(part => {
      const k = normalizeMaterialKey(part);
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(part);
    });
  });
  return out;
}

let materialsDictionary = [];

function normalizeMaterialDictRule(r, idx = 0) {
  return {
    id: (r && r.id) ? String(r.id) : makeId('md' + idx),
    category: (r && r.category) ? String(r.category).trim() : 'כללי',
    label: (r && r.label) ? String(r.label).trim() : 'כלל תחזוקה',
    keywords: Array.isArray(r && r.keywords)
      ? r.keywords.map(k => String(k || '').trim()).filter(Boolean)
      : [],
    materials: splitMaterialsArray(r && r.materials)
  };
}

function getTemplateDefaultMaterialsDict() {
  if (window.TenantEngine && window.TenantEngine.getDefaultMaterialsDict) {
    return window.TenantEngine.getDefaultMaterialsDict().map(normalizeMaterialDictRule);
  }
  return DEFAULT_MATERIALS_DICTIONARY.map(normalizeMaterialDictRule);
}

function isLegacyMaintenanceDictOnly(list) {
  if (!Array.isArray(list) || !list.length) return false;
  const legacyIds = new Set(DEFAULT_MATERIALS_DICTIONARY.map(r => r.id));
  return list.every(r => r && legacyIds.has(r.id));
}

function loadMaterialsDictionaryState() {
  const curTpl = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'maintenance';
  try {
    const savedTpl = orgStorageGet('mo_materials_dict_tpl_v1');
    const raw = orgStorageGet(STORAGE_KEY_MATERIALS_DICT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        const isStaleMaintOnOtherTpl = curTpl !== 'maintenance' && (isLegacyMaintenanceDictOnly(parsed) || (savedTpl && savedTpl !== curTpl));
        if (!isStaleMaintOnOtherTpl) {
          materialsDictionary = parsed.map(normalizeMaterialDictRule);
          return;
        }
      }
    }
  } catch (e) {}
  materialsDictionary = getTemplateDefaultMaterialsDict();
  try {
    orgStorageSet(STORAGE_KEY_MATERIALS_DICT, JSON.stringify(materialsDictionary));
    orgStorageSet('mo_materials_dict_tpl_v1', curTpl);
  } catch (e) {}
}

function loadCustomMaterialsLocal() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_CUSTOM_MATERIALS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        customMaterialsList = splitMaterialsArray(parsed);
        return;
      }
    }
  } catch (e) {}
  customMaterialsList = [];
}

function saveCustomMaterialsLocal() {
  try {
    orgStorageSet(STORAGE_KEY_CUSTOM_MATERIALS, JSON.stringify(customMaterialsList));
  } catch (e) {}
}

function persistMaterialsDictionaryState() {
  try {
    orgStorageSet(STORAGE_KEY_MATERIALS_DICT, JSON.stringify(materialsDictionary));
  } catch (e) {}
  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'materials_dictionary',
    payload: [{ key: 'materials_dictionary', value: materialsDictionary, updated_at: new Date().toISOString() }]
  });
  saveLocalCache();
  // Fire-and-forget cloud sync if idle
  if (!undoCommitTimeout && navigator.onLine !== false) {
    flushOfflineOutbox().then(ok => {
      if (ok) setIdleSyncState();
    }).catch(() => {});
  }
}

function getAllAvailablePresetMaterials() {
  const seen = new Set();
  const out = [];
  const addRaw = (raw) => {
    splitCombinedMaterialEntry(raw).forEach(part => {
      const k = normalizeMaterialKey(part);
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(part);
    });
  };
  const tplPresets = (window.TenantEngine && window.TenantEngine.getPresetMaterials)
    ? window.TenantEngine.getPresetMaterials()
    : PRESET_MATERIALS;
  tplPresets.forEach(addRaw);
  materialsDictionary.forEach(rule => {
    (rule.materials || []).forEach(addRaw);
  });
  customMaterialsList.forEach(addRaw);
  return out.sort((a, b) => a.localeCompare(b, 'he'));
}

function filterMaterialSuggestions(catalogList, rawQuery) {
  const q = String(rawQuery || '').trim();
  if (!q) return [];
  const qNorm = normalizeHebrewFinals(normalizeSearchText(q));
  return catalogList
    .filter(item => matchesSmartSearch(item, q))
    .sort((a, b) => {
      const aNorm = normalizeHebrewFinals(normalizeSearchText(a));
      const bNorm = normalizeHebrewFinals(normalizeSearchText(b));
      const aStarts = aNorm.startsWith(qNorm) ? 1 : 0;
      const bStarts = bNorm.startsWith(qNorm) ? 1 : 0;
      if (bStarts !== aStarts) return bStarts - aStarts;
      return a.localeCompare(b, 'he');
    });
}

function ensureMaterialInCatalog(rawName) {
  const parts = splitCombinedMaterialEntry(rawName);
  if (!parts.length) return false;
  const existingKeys = new Set(getAllAvailablePresetMaterials().map(normalizeMaterialKey));
  let addedAny = false;
  parts.forEach(part => {
    const k = normalizeMaterialKey(part);
    if (!k || existingKeys.has(k)) return;
    customMaterialsList.push(part);
    existingKeys.add(k);
    addedAny = true;
  });
  if (addedAny) {
    saveCustomMaterialsLocal();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'custom_materials',
      payload: [{ key: 'custom_materials', value: customMaterialsList, updated_at: new Date().toISOString() }]
    });
    saveLocalCache();
    if (!undoCommitTimeout && navigator.onLine !== false) {
      flushOfflineOutbox().then(ok => {
        if (ok) setIdleSyncState();
      }).catch(() => {});
    }
  }
  return addedAny;
}

// ==================== DAILY ROUTE ("הסבב של היום") ====================
function getTodayIsoDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function loadDailyRouteState() {
  const today = getTodayIsoDateKey();
  try {
    const raw = orgStorageGet(STORAGE_KEY_DAILY_ROUTE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.gardenIds)) {
        const isSameDay = (parsed.date === today);
        dailyRoute = {
          date: parsed.date || today,
          gardenIds: parsed.gardenIds,
          checkedKeys: (isSameDay && Array.isArray(parsed.checkedKeys)) ? parsed.checkedKeys : [],
          manualItems: Array.isArray(parsed.manualItems) ? parsed.manualItems : []
        };
        return;
      }
    }
  } catch (e) {}
  dailyRoute = { date: today, gardenIds: [], checkedKeys: [], manualItems: [] };
}

function saveDailyRouteState() {
  if (!Array.isArray(dailyRoute.checkedKeys)) dailyRoute.checkedKeys = [];
  if (!Array.isArray(dailyRoute.manualItems)) dailyRoute.manualItems = [];
  try {
    orgStorageSet(STORAGE_KEY_DAILY_ROUTE, JSON.stringify(dailyRoute));
  } catch (e) {}
  updateDailyRouteBadges();
}

function updateDailyRouteBadges() {
  const count = (dailyRoute && Array.isArray(dailyRoute.gardenIds)) ? dailyRoute.gardenIds.length : 0;
  const menuBadge = document.getElementById('menuDailyRouteBadge');
  if (menuBadge) {
    const routeAllowed = !(window.BillingEngine && window.BillingEngine.hasFeature && !window.BillingEngine.hasFeature('daily_route'));
    if (routeAllowed) {
      menuBadge.textContent = String(count);
      menuBadge.className = 'shrink-0 bg-teal-700 text-white text-[10px] px-1.5 py-0.5 rounded-full';
    } else {
      menuBadge.textContent = '👑 PRO';
      menuBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
    }
  }
  const bottomBadge = document.getElementById('bottomRouteBadge');
  if (bottomBadge) {
    bottomBadge.textContent = String(count);
    bottomBadge.classList.toggle('hidden', count === 0);
  }
}

function isGardenInDailyRoute(gardenId) {
  return Boolean(gardenId && dailyRoute.gardenIds && dailyRoute.gardenIds.includes(gardenId));
}

function toggleGardenInDailyRoute(gardenId) {
  if (!gardenId) return;
  if (!dailyRoute.gardenIds) dailyRoute.gardenIds = [];
  dailyRoute.date = getTodayIsoDateKey();
  if (dailyRoute.gardenIds.includes(gardenId)) {
    dailyRoute.gardenIds = dailyRoute.gardenIds.filter(id => id !== gardenId);
  } else {
    dailyRoute.gardenIds.push(gardenId);
  }
  saveDailyRouteState();
  renderAll();
  const modal = document.getElementById('dailyRouteModal');
  if (modal && !modal.classList.contains('hidden')) {
    renderDailyRouteModal();
  }
}

function setDailyRoutePinnedState(isOpen, tabName = '') {
  try {
    if (isOpen) {
      orgSessionSet(SESSION_DAILY_ROUTE_OPEN_KEY, '1');
      if (tabName) orgSessionSet(SESSION_DAILY_ROUTE_TAB_KEY, tabName);
    } else {
      orgSessionRemove(SESSION_DAILY_ROUTE_OPEN_KEY);
      orgSessionRemove(SESSION_DAILY_ROUTE_TAB_KEY);
    }
  } catch (e) {}
}

function isDailyRoutePinnedOpen() {
  try {
    return orgSessionGet(SESSION_DAILY_ROUTE_OPEN_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function restoreDailyRouteIfPinned() {
  if (!isAuthenticatedSession || editMode === 'teacher') return;
  if (!isDailyRoutePinnedOpen()) return;
  const modal = document.getElementById('dailyRouteModal');
  if (!modal || !modal.classList.contains('hidden')) return;
  let savedTab = 'route';
  try {
    savedTab = orgSessionGet(SESSION_DAILY_ROUTE_TAB_KEY) || 'route';
  } catch (e) {}
  openDailyRouteModal(savedTab);
}

function switchDailyRouteTab(tab) {
  activeDailyRouteTab = tab;
  if (isDailyRoutePinnedOpen()) {
    setDailyRoutePinnedState(true, tab);
  }
  const tabs = ['route', 'checklist', 'dict'];
  tabs.forEach(t => {
    const btn = document.getElementById('drtab-' + t);
    const panel = document.getElementById('drpanel-' + t);
    if (!btn || !panel) return;
    if (t === tab) {
      btn.className = 'py-2 px-1.5 rounded-lg bg-teal-700 text-white shadow-sm flex items-center justify-center gap-1 transition';
      panel.classList.remove('hidden');
    } else {
      btn.className = 'py-2 px-1.5 rounded-lg text-slate-600 hover:bg-white/70 flex items-center justify-center gap-1 transition';
      panel.classList.add('hidden');
    }
  });

  const clearBtn = document.getElementById('dailyRouteClearBtn');
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', tab !== 'route');
  }

  if (tab === 'checklist') {
    if (!archiveLoaded && !archiveLoading) {
      ensureArchiveLoaded(false).then(() => {
        const m = document.getElementById('dailyRouteModal');
        if (m && !m.classList.contains('hidden') && activeDailyRouteTab === 'checklist') {
          renderTruckLoadingChecklist();
        }
      });
    }
    renderTruckLoadingChecklist();
  } else if (tab === 'dict') {
    renderMaterialsDictionaryTab();
  } else {
    renderDailyRouteModal();
  }
}

function openDailyRouteModal(defaultTab = 'route') {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('daily_route', true)) return;
  setDailyRoutePinnedState(true, defaultTab);
  const sInp = document.getElementById('dailyRouteAddSearchInput');
  if (sInp) sInp.value = '';
  document.getElementById('dailyRouteAddSearchClearBtn')?.classList.add('hidden');
  document.getElementById('dailyRouteAddSuggestions')?.classList.add('hidden');
  document.getElementById('dailyRouteAddFeedback')?.classList.add('hidden');
  renderDailyRouteModal();
  renderTruckLoadingChecklist();
  switchDailyRouteTab(defaultTab);
  document.getElementById('dailyRouteModal')?.classList.remove('hidden');
}

function closeDailyRouteModal() {
  setDailyRoutePinnedState(false);
  document.getElementById('dailyRouteAddSuggestions')?.classList.add('hidden');
  document.getElementById('dailyRouteModal')?.classList.add('hidden');
  flushPendingSyncIfIdle();
}

function moveDailyRouteStop(idx, delta) {
  const arr = dailyRoute.gardenIds || [];
  const nextIdx = idx + delta;
  if (nextIdx < 0 || nextIdx >= arr.length) return;
  const tmp = arr[idx];
  arr[idx] = arr[nextIdx];
  arr[nextIdx] = tmp;
  saveDailyRouteState();
  renderDailyRouteModal();
}

function removeDailyRouteStop(gardenId) {
  dailyRoute.gardenIds = (dailyRoute.gardenIds || []).filter(id => id !== gardenId);
  saveDailyRouteState();
  renderDailyRouteModal();
  renderTruckLoadingChecklist();
  renderAll();
}

let _drSearchFeedbackTimer = null;
let _drSearchOutsideBound = false;

function getDailyRouteAvailableSitesWithStats() {
  const activeByGarden = new Map();
  const urgentByGarden = new Map();
  tickets.forEach(t => {
    if (!t || t.status === 'טופלה') return;
    const ctx = resolveTicketContext(t);
    if (ctx.garden && ctx.garden.id) {
      const gid = ctx.garden.id;
      activeByGarden.set(gid, (activeByGarden.get(gid) || 0) + 1);
      if (t.priority === 'דחופה') {
        urgentByGarden.set(gid, (urgentByGarden.get(gid) || 0) + 1);
      }
    }
  });

  const hasHomeReg = Boolean(homeRegion && getAllRegions().includes(homeRegion));
  const available = gardensList
    .filter(g => g && g.id && !isGardenInDailyRoute(g.id))
    .map(g => ({
      garden: g,
      title: gardenDisplayTitle(g),
      town: g.town || '',
      address: g.address || '',
      region: g.region || '',
      openCount: activeByGarden.get(g.id) || 0,
      urgentCount: urgentByGarden.get(g.id) || 0,
      inHomeRegion: hasHomeReg && g.region === homeRegion
    }))
    .sort((a, b) => {
      if (a.inHomeRegion !== b.inHomeRegion) return a.inHomeRegion ? -1 : 1;
      if (b.urgentCount !== a.urgentCount) return b.urgentCount - a.urgentCount;
      if (b.openCount !== a.openCount) return b.openCount - a.openCount;
      return a.title.localeCompare(b.title, 'he');
    });

  return available;
}

function bindDailyRouteSearchOutsideClick() {
  if (_drSearchOutsideBound) return;
  _drSearchOutsideBound = true;
  document.addEventListener('click', (e) => {
    const box = document.getElementById('dailyRouteAddSuggestions');
    const wrap = document.getElementById('dailyRouteAddPickerWrap');
    if (!box || box.classList.contains('hidden')) return;
    if (wrap && !wrap.contains(e.target)) {
      box.classList.add('hidden');
    }
  });
}

function openDailyRouteSearchDropdown() {
  bindDailyRouteSearchOutsideClick();
  renderDailyRouteSearchSuggestions(true);
}

function clearDailyRouteSearchInput() {
  const inp = document.getElementById('dailyRouteAddSearchInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  document.getElementById('dailyRouteAddSearchClearBtn')?.classList.add('hidden');
  renderDailyRouteSearchSuggestions(true);
}

function handleDailyRouteSearchKeydown(e) {
  if (!e) return;
  if (e.key === 'Escape') {
    document.getElementById('dailyRouteAddSuggestions')?.classList.add('hidden');
    return;
  }
  if (e.key === 'Enter') {
    e.preventDefault();
    const firstBtn = document.querySelector('#dailyRouteAddSuggestions button[data-dr-site-id]');
    if (firstBtn) {
      const gid = firstBtn.getAttribute('data-dr-site-id');
      if (gid) addSelectedGardenToDailyRoute(gid);
    }
  }
}

function renderDailyRouteSearchSuggestions(forceOpen = false) {
  const inp = document.getElementById('dailyRouteAddSearchInput');
  const box = document.getElementById('dailyRouteAddSuggestions');
  const clearBtn = document.getElementById('dailyRouteAddSearchClearBtn');
  if (!inp || !box) return;

  const en = isEnUi();
  const q = String(inp.value || '').trim();
  if (clearBtn) clearBtn.classList.toggle('hidden', !q);

  inp.placeholder = en
    ? `Type ${moLbl('site', 'site')} name, city or address to add...`
    : `הקלד שם ${moLbl('site', 'אתר')}, יישוב או כתובת להוספה...`;

  if (!forceOpen && box.classList.contains('hidden')) return;

  const allAvail = getDailyRouteAvailableSitesWithStats();
  let matched = allAvail;
  if (q) {
    matched = allAvail.filter(item =>
      matchesSmartSearch(`${item.title} ${item.town} ${item.address} ${item.region}`, q)
    );
  }

  box.classList.remove('hidden');

  if (!allAvail.length) {
    box.innerHTML = `<div class="p-3 text-center text-xs font-bold text-slate-500">${en ? "All sites are already in today's route." : 'כל האתרים כבר נמצאים בסבב של היום.'}</div>`;
    return;
  }

  if (!matched.length) {
    box.innerHTML = `<div class="p-3 text-center text-xs font-bold text-slate-500">${en ? `No matching site found for "${escapeHtml(q)}"` : `לא נמצא אתר שתואם ל-"${escapeHtml(q)}"`}</div>`;
    return;
  }

  const maxShow = q ? 25 : 14;
  const shown = matched.slice(0, maxShow);
  const headerTxt = q
    ? (en ? `${matched.length} matching sites (tap to add)` : `נמצאו ${matched.length} תוצאות — לחץ על אתר להוספה מיידית`)
    : (en ? `Suggested sites (${allAvail.length} available) — start typing to filter` : `הצעות מהירות (${allAvail.length} זמינים) — התחל להקליד לצמצום`);

  box.innerHTML =
    `<div class="px-3 py-1.5 bg-slate-50 text-[10px] font-extrabold text-slate-500 flex items-center justify-between gap-2 sticky top-0 z-10 border-b border-slate-100">
      <span>${escapeHtml(headerTxt)}</span>
      <button type="button" onclick="document.getElementById('dailyRouteAddSuggestions')?.classList.add('hidden')" class="text-slate-400 hover:text-slate-700 font-extrabold px-1">✕</button>
    </div>` +
    shown.map(item => {
      const g = item.garden;
      const openBadge = item.urgentCount > 0
        ? `<span class="shrink-0 bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">🔴 ${item.openCount} ${en ? 'open' : 'פתוחות'}</span>`
        : (item.openCount > 0
            ? `<span class="shrink-0 bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">${item.openCount} ${en ? 'open' : 'פתוחות'}</span>`
            : '');
      const subParts = [item.town, item.address].filter(Boolean);
      return `
        <button
          type="button"
          data-dr-site-id="${escapeAttr(g.id)}"
          onclick="addSelectedGardenToDailyRoute('${escapeAttr(g.id)}')"
          class="w-full ${en ? 'text-left' : 'text-right'} px-3 py-2.5 hover:bg-teal-50 active:bg-teal-100 transition flex items-center justify-between gap-2"
        >
          <div class="min-w-0 flex-1">
            <div class="text-xs sm:text-sm font-extrabold text-slate-900 truncate">${moSiteIcon()} ${escapeHtml(item.title)}</div>
            ${subParts.length ? `<div class="text-[11px] font-semibold text-slate-500 truncate mt-0.5">${escapeHtml(subParts.join(' • '))}</div>` : ''}
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${openBadge}
            <span class="bg-teal-700 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg">+ ${en ? 'Add' : 'הוסף'}</span>
          </div>
        </button>
      `;
    }).join('') +
    (matched.length > maxShow
      ? `<div class="px-3 py-2 text-center text-[10.5px] font-bold text-slate-400 bg-slate-50">${en ? `+${matched.length - maxShow} more — keep typing to narrow down` : `יש עוד ${matched.length - maxShow} אתרים — המשך להקליד כדי לצמצם`}</div>`
      : '');
}

function addSelectedGardenToDailyRoute(gardenIdOverride = '') {
  const targetId = String(gardenIdOverride || document.getElementById('dailyRouteAddSelect')?.value || '').trim();
  if (!targetId) return;
  const gObj = gardensList.find(x => x.id === targetId);
  if (!isGardenInDailyRoute(targetId)) {
    dailyRoute.date = getTodayIsoDateKey();
    dailyRoute.gardenIds.push(targetId);
    saveDailyRouteState();
    const inp = document.getElementById('dailyRouteAddSearchInput');
    if (inp) inp.value = '';
    document.getElementById('dailyRouteAddSearchClearBtn')?.classList.add('hidden');
    document.getElementById('dailyRouteAddSuggestions')?.classList.add('hidden');
    const fb = document.getElementById('dailyRouteAddFeedback');
    if (fb && gObj) {
      const en = isEnUi();
      fb.textContent = en
        ? `✅ Added "${gardenDisplayTitle(gObj)}" to today's route`
        : `✅ נוסף לסבב: ${gardenDisplayTitle(gObj)}${gObj.town ? ' • ' + gObj.town : ''}`;
      fb.classList.remove('hidden');
      if (_drSearchFeedbackTimer) clearTimeout(_drSearchFeedbackTimer);
      _drSearchFeedbackTimer = setTimeout(() => {
        fb.classList.add('hidden');
      }, 2200);
    }
    renderDailyRouteModal();
    renderTruckLoadingChecklist();
    renderAll();
  }
}

function autoPopulateDailyRouteFromActiveTickets() {
  const activeTickets = tickets.filter(t => t.status !== 'טופלה');
  if (!activeTickets.length) {
    alert(`אין ${moLbl('tasks', 'משימות')} פתוחות כרגע במערכת.`);
    return;
  }

  // Prefer homeRegion if set and has open tickets, otherwise use all active tickets
  let pool = activeTickets;
  if (homeRegion && getAllRegions().includes(homeRegion)) {
    const homePool = activeTickets.filter(t => resolveTicketContext(t).region === homeRegion);
    if (homePool.length > 0) pool = homePool;
  }

  const gardenStats = new Map();
  pool.forEach(t => {
    const ctx = resolveTicketContext(t);
    if (!ctx.garden || !ctx.garden.id) return;
    const gid = ctx.garden.id;
    const cur = gardenStats.get(gid) || { gid, urgent: 0, count: 0 };
    cur.count++;
    if (t.priority === 'דחופה') cur.urgent++;
    gardenStats.set(gid, cur);
  });

  const sortedIds = Array.from(gardenStats.values())
    .sort((a, b) => (b.urgent - a.urgent) || (b.count - a.count))
    .slice(0, 8)
    .map(x => x.gid);

  if (!sortedIds.length) return;
  dailyRoute.date = getTodayIsoDateKey();
  dailyRoute.gardenIds = Array.from(new Set([...(dailyRoute.gardenIds || []), ...sortedIds]));
  saveDailyRouteState();
  renderDailyRouteModal();
  renderTruckLoadingChecklist();
  renderAll();
}

function clearDailyRoute() {
  if (!dailyRoute.gardenIds || !dailyRoute.gardenIds.length) return;
  if (!confirm('לנקות את כל התחנות מהסבב של היום?')) return;
  dailyRoute = { date: getTodayIsoDateKey(), gardenIds: [], checkedKeys: [], manualItems: [] };
  saveDailyRouteState();
  renderDailyRouteModal();
  renderTruckLoadingChecklist();
  renderAll();
}

function getActiveTicketsForGardenObj(g) {
  if (!g) return [];
  return tickets.filter(t => {
    if (t.status === 'טופלה') return false;
    const ctx = resolveTicketContext(t);
    if (ctx.garden) return ctx.garden.id === g.id;
    return t.kindergarten === gardenTicketKey(g) || ctx.displayName === gardenDisplayTitle(g);
  });
}

function renderDailyRouteModal() {
  const stopsBox = document.getElementById('dailyRouteStopsList');
  const nextBox = document.getElementById('dailyRouteNextStopBox');
  const loadStrip = document.getElementById('dailyRouteLoadPreviewStrip');
  const subEl = document.getElementById('dailyRouteSubtitle');
  if (!stopsBox || !nextBox) return;

  // Sync live search picker placeholder & refresh suggestions if dropdown is currently open
  if (typeof renderDailyRouteSearchSuggestions === 'function') {
    renderDailyRouteSearchSuggestions(false);
  }

  const validStops = (dailyRoute.gardenIds || [])
    .map(id => gardensList.find(g => g.id === id))
    .filter(Boolean);

  // Update checklist tab badge even when on route tab
  const loadData = computeTruckLoadChecklist();
  const tabBadge = document.getElementById('drChecklistTabBadge');
  if (tabBadge) {
    tabBadge.textContent = loadData.totalCheckable > 0
      ? `${loadData.checkedCount}/${loadData.totalCheckable}`
      : '0';
    tabBadge.className = (loadData.totalCheckable > 0 && loadData.checkedCount === loadData.totalCheckable)
      ? 'text-[10px] bg-emerald-400 text-slate-950 px-1.5 py-0.2 rounded-full font-extrabold'
      : 'text-[10px] bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.2 rounded-full font-extrabold';
  }

  if (!validStops.length) {
    if (subEl) subEl.textContent = `טרם נבחרו ${moLbl('sites', 'יעדים')} ל${moLbl('routeTitle', 'מסלול היום')}`;
    nextBox.innerHTML = '';
    if (loadStrip) {
      loadStrip.innerHTML = loadData.manualItems.length > 0 ? `
        <button type="button" onclick="switchDailyRouteTab('checklist')" class="w-full bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 rounded-xl p-3 flex items-center justify-between gap-2 text-xs font-extrabold transition">
          <span>📦 יש ${loadData.manualItems.length} פריטים אישיים בצ׳ק-ליסט ההעמסה</span>
          <span>פתח ◀</span>
        </button>
      ` : '';
    }
    stopsBox.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <div class="text-3xl">🚐</div>
        <div class="text-sm font-extrabold text-slate-800">${moLbl('routeTitle', 'המסלול של היום')} עדיין ריק</div>
        <p class="text-xs text-slate-500 leading-relaxed">בחר ${escapeHtml(moLbl('siteShort', 'יעד'))} מהרשימה למעלה, לחץ על <b>🚐</b> בכרטיס של כל ${escapeHtml(moLbl('siteShort', 'יעד'))}, או טען אוטומטית:</p>
        <button type="button" onclick="autoPopulateDailyRouteFromActiveTickets()" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">
          ⚡ טען אוטומטית ${escapeHtml(moLbl('sites', 'יעדים'))} עם ${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות
        </button>
      </div>
    `;
    return;
  }

  const stopsData = validStops.map(g => {
    const activeTks = sortTicketsByMode(getActiveTicketsForGardenObj(g), 'priority_desc');
    const nav = buildNavigationInfo(g, gardenDisplayTitle(g), g.town);
    return { g, activeTks, nav, done: activeTks.length === 0 };
  });

  const doneStops = stopsData.filter(s => s.done).length;
  const totalOpenTickets = stopsData.reduce((sum, s) => sum + s.activeTks.length, 0);
  if (subEl) subEl.textContent = `${doneStops}/${stopsData.length} תחנות הושלמו • ${totalOpenTickets} ${moLbl('tasks', 'משימות')} נותרו`;

  if (loadStrip) {
    if (loadData.totalCheckable > 0 || loadData.diagnosticTickets.length > 0) {
      const allLoaded = loadData.totalCheckable > 0 && loadData.checkedCount === loadData.totalCheckable;
      loadStrip.innerHTML = `
        <button type="button" onclick="switchDailyRouteTab('checklist')" class="w-full ${allLoaded ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-amber-50/90 hover:bg-amber-100/80 border-amber-300 text-amber-950'} border rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold transition shadow-2xs">
          <div class="flex items-center gap-2 text-right">
            <span class="text-base">${allLoaded ? '✅' : '📦'}</span>
            <div>
              <div>${allLoaded ? 'כל הציוד והחומרים הועמסו לרכב!' : `צ׳ק-ליסט העמסה לרכב: ${loadData.mustLoad.length} חובה + ${loadData.backupKit.length} גיבוי`}</div>
              <div class="text-[11px] font-semibold opacity-80">הועמסו ${loadData.checkedCount} מתוך ${loadData.totalCheckable} פריטים${loadData.diagnosticTickets.length ? ` • ${loadData.diagnosticTickets.length} דורשים אבחון` : ''}</div>
            </div>
          </div>
          <span class="shrink-0 bg-white/80 border border-current/20 px-2.5 py-1 rounded-lg text-[11px]">פתח ◀</span>
        </button>
      `;
    } else {
      loadStrip.innerHTML = '';
    }
  }

  const nextStop = stopsData.find(s => !s.done);
  if (nextStop) {
    const stopIdx = stopsData.indexOf(nextStop) + 1;
    nextBox.innerHTML = `
      <div class="bg-gradient-to-l from-teal-800 to-emerald-700 text-white rounded-2xl p-3.5 shadow-md space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-[11px] font-bold text-teal-100">🎯 היעד הבא במסלול (תחנה #${stopIdx}):</div>
            <div class="text-base font-extrabold mt-0.5">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(nextStop.g))}</div>
            <div class="text-[11px] text-teal-100/95">📍 ${escapeHtml(formatGardenAddressInline(nextStop.g, nextStop.g.town))} • ${nextStop.activeTks.length} ${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות</div>
          </div>
          <a href="${nextStop.nav.wazeUrl}" target="_blank" rel="noopener noreferrer" class="shrink-0 bg-amber-300 hover:bg-amber-200 text-slate-950 font-extrabold text-xs px-3.5 py-2.5 rounded-xl shadow flex items-center gap-1.5 active:scale-95 transition">
            <span>🧭</span>
            <span>נווט ליעד הבא</span>
          </a>
        </div>
      </div>
    `;
  } else {
    nextBox.innerHTML = `
      <div class="bg-emerald-600 text-white rounded-2xl p-3.5 text-center shadow-sm">
        <div class="text-sm font-extrabold">🎉 כל ה${moLbl('tasks', 'משימות')} בכל התחנות של היום הושלמו!</div>
      </div>
    `;
  }

  stopsBox.innerHTML = stopsData.map((s, idx) => `
    <div class="rounded-2xl border-2 p-3 space-y-2.5 ${s.done ? 'bg-emerald-50/60 border-emerald-300' : 'bg-white border-teal-700/25 shadow-xs'}">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="w-6 h-6 rounded-lg ${s.done ? 'bg-emerald-600' : 'bg-teal-800'} text-white text-xs font-extrabold inline-flex items-center justify-center shrink-0">${s.done ? '✓' : (idx + 1)}</span>
            <span class="text-sm font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(s.g))}</span>
            ${gardenAddressBadgeHtml(s.g, s.g.town)}
          </div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="moveDailyRouteStop(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700 text-xs font-extrabold">▲</button>
          <button type="button" onclick="moveDailyRouteStop(${idx}, 1)" ${idx === stopsData.length - 1 ? 'disabled' : ''} class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-30 text-slate-700 text-xs font-extrabold">▼</button>
          <a href="${s.nav.wazeUrl}" target="_blank" rel="noopener noreferrer" title="נווט ב-Waze" class="w-7 h-7 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-extrabold flex items-center justify-center">🧭</a>
          <button type="button" onclick="removeDailyRouteStop('${escapeAttr(s.g.id)}')" title="הסר מהסבב" class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold">✕</button>
        </div>
      </div>

      ${buildBuildingFileHtml(s.g, true)}

      ${s.done ? `
        <div class="bg-white/90 border border-emerald-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-extrabold text-emerald-700">✅ כל ה${moLbl('tasks', 'משימות')} בתחנה זו הושלמו!</span>
          <button type="button" onclick="openMultiWhatsAppReportForGarden('${escapeAttr(s.g.id)}', '${escapeAttr(gardenDisplayTitle(s.g))}')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-2xs transition">💬 שלח סיכום ל${moLbl('siteShort', 'יעד')}</button>
        </div>
      ` : `
        <div class="space-y-1.5">
          ${s.activeTks.map(t => `
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1 flex-wrap">
                  ${priorityBadge(t.priority)}
                  <span class="text-xs font-extrabold text-slate-900">${escapeHtml(t.title)}</span>
                </div>
                ${buildTicketAgeAndAuditHtml(t)}
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="markTicketDoneFromRoute('${escapeAttr(t.id)}')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg shadow-xs transition">${moStatusIcon('טופלה')} ${moStatusLbl('טופלה')}</button>
                <button type="button" onclick="openWorkModalFromDailyRoute('${escapeAttr(t.id)}')" class="bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold px-2 py-1.5 rounded-lg transition">🛠️</button>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `).join('');
}

async function markTicketDoneFromRoute(ticketId) {
  await markTicketDoneDirect(ticketId);
  renderDailyRouteModal();
  renderTruckLoadingChecklist();
}

// ==================== 4-LAYER TRUCK LOADING CHECKLIST ENGINE ====================
function normalizeMaterialKey(name) {
  return normalizeHebrewFinals(normalizeSearchText(name)).replace(/\s+/g, '');
}

function computeTruckLoadChecklist() {
  const validStops = (dailyRoute.gardenIds || [])
    .map(id => gardensList.find(g => g.id === id))
    .filter(Boolean);

  const checkedSet = new Set(Array.isArray(dailyRoute.checkedKeys) ? dailyRoute.checkedKeys : []);
  const manualList = Array.isArray(dailyRoute.manualItems) ? dailyRoute.manualItems : [];

  const mustLoadMap = new Map();     // key -> { key, name, count, sources: [] }
  const backupKitMap = new Map();    // key -> { key, name, count, ruleLabels: Set, sources: [] }
  const historyMap = new Map();      // key -> { key, name, pastCount, sources: [] }
  const diagnosticTickets = [];      // { ticket, gardenLabel }

  const activeRouteTickets = [];
  const validStopIds = new Set(validStops.map(g => g.id));
  validStops.forEach(g => {
    const gLabel = gardenDisplayTitle(g);
    const activeTks = getActiveTicketsForGardenObj(g);
    activeTks.forEach(t => {
      activeRouteTickets.push({ t, g, gLabel });
    });
  });

  // Also pull direct Shopping List items routed to any stop in today's route into Must-Load!
  const countedLinkedTicketMats = new Set();
  shoppingItems.forEach(item => {
    if (!item.gardenId || !validStopIds.has(item.gardenId)) return;
    const g = gardensList.find(x => x.id === item.gardenId);
    const gLabel = g ? gardenDisplayTitle(g) : (item.gardenLabel || 'מוסד');
    const cleanName = String(item.name || '').trim();
    if (!cleanName) return;
    const qtyNum = Math.max(1, parseInt(item.qty, 10) || 1);
    const normKey = normalizeMaterialKey(cleanName);
    if (item.ticketId) {
      countedLinkedTicketMats.add(item.ticketId + '::' + normKey);
    }
    const k = 'must:' + normKey;
    if (!mustLoadMap.has(k)) {
      mustLoadMap.set(k, { key: k, name: cleanName, count: 0, hasOrderedFlag: false, sources: [] });
    }
    const entry = mustLoadMap.get(k);
    entry.count += qtyNum;
    if (item.status !== 'bought') entry.hasOrderedFlag = true;
    const statusTag = item.status === 'bought' ? '✅ נקנה' : '🛒 לקנות';
    entry.sources.push(`${gLabel} (${statusTag} • מרשימת קניות)`);
  });

  // Closed tickets pool for Layer 3 historical learning
  const closedTicketsWithMats = tickets.filter(t => t.status === 'טופלה' && Array.isArray(t.materials) && t.materials.length > 0);

  activeRouteTickets.forEach(({ t, gLabel }) => {
    const explicitMats = Array.isArray(t.materials)
      ? t.materials.map(m => String(m || '').trim()).filter(Boolean)
      : [];

    let hasAnyIdentifiedNeed = false;

    // Layer 1: Explicit materials on ticket (or waiting-for-part ticket title)
    if (explicitMats.length > 0) {
      hasAnyIdentifiedNeed = true;
      explicitMats.forEach(rawMat => {
        const isMissing = rawMat.startsWith('חסר:');
        const cleanName = rawMat.replace(/^חסר:\s*/, '').replace(/\s*\(×\d+\)\s*$/, '').trim() || rawMat;
        const normKey = normalizeMaterialKey(cleanName);
        if (countedLinkedTicketMats.has(t.id + '::' + normKey)) return;
        const k = 'must:' + normKey;
        if (!mustLoadMap.has(k)) {
          mustLoadMap.set(k, { key: k, name: cleanName, count: 0, hasOrderedFlag: false, sources: [] });
        }
        const entry = mustLoadMap.get(k);
        entry.count++;
        if (isMissing || t.status === 'ממתין לחלק') entry.hasOrderedFlag = true;
        entry.sources.push(`${gLabel} (${t.title})`);
      });
    } else if (t.status === 'ממתין לחלק') {
      hasAnyIdentifiedNeed = true;
      const cleanName = `${t.title} (חלק ממתין)`;
      const k = 'must:tk:' + t.id;
      mustLoadMap.set(k, {
        key: k,
        name: cleanName,
        count: 1,
        hasOrderedFlag: true,
        sources: [`${gLabel}`]
      });
    }

    // Layer 2: Smart Materials Dictionary keyword matching
    const ticketHaystack = `${t.title || ''} ${t.description || ''} ${t.notes || ''}`;
    const matchedRules = materialsDictionary.filter(rule => {
      if (!rule.keywords || !rule.keywords.length) return false;
      return rule.keywords.some(kw => matchesSmartSearch(ticketHaystack, kw));
    });

    if (matchedRules.length > 0) {
      hasAnyIdentifiedNeed = true;
      matchedRules.forEach(rule => {
        (rule.materials || []).forEach(matName => {
          const normMat = normalizeMaterialKey(matName);
          // Skip if already in Must-Load
          if (mustLoadMap.has('must:' + normMat)) return;
          const bkKey = 'bk:' + normMat;
          if (!backupKitMap.has(bkKey)) {
            backupKitMap.set(bkKey, {
              key: bkKey,
              name: matName,
              count: 0,
              ruleLabels: new Set(),
              sources: []
            });
          }
          const bkEntry = backupKitMap.get(bkKey);
          bkEntry.count++;
          bkEntry.ruleLabels.add(rule.label);
          const srcLabel = `${gLabel} (${t.title})`;
          if (!bkEntry.sources.includes(srcLabel)) bkEntry.sources.push(srcLabel);
        });
      });
    }

    // Layer 3: Learn from historical closed tickets with similar fault or same category
    const titleTokens = normalizeHebrewFinals(normalizeSearchText(t.title || ''))
      .split(' ')
      .filter(w => w.length >= 3 && !HEBREW_SEARCH_GENERIC_TOKENS.has(w));

    const similarClosed = closedTicketsWithMats.filter(ct => {
      if (t.category && ct.category === t.category) {
        if (titleTokens.length === 0) return true;
        const ctHay = normalizeHebrewFinals(normalizeSearchText(`${ct.title || ''} ${ct.notes || ''}`));
        return titleTokens.some(tok => ctHay.includes(tok));
      }
      if (titleTokens.length >= 1) {
        const ctHay = normalizeHebrewFinals(normalizeSearchText(`${ct.title || ''}`));
        return titleTokens.some(tok => ctHay.includes(tok));
      }
      return false;
    });

    if (similarClosed.length > 0) {
      const matFreq = new Map();
      similarClosed.forEach(ct => {
        (ct.materials || []).forEach(m => {
          const cleanM = String(m || '').replace(/^חסר:\s*/, '').trim();
          if (!cleanM) return;
          matFreq.set(cleanM, (matFreq.get(cleanM) || 0) + 1);
        });
      });

      matFreq.forEach((freq, cleanM) => {
        const normMat = normalizeMaterialKey(cleanM);
        if (mustLoadMap.has('must:' + normMat) || backupKitMap.has('bk:' + normMat)) return;
        hasAnyIdentifiedNeed = true;
        const hKey = 'hist:' + normMat;
        if (!historyMap.has(hKey)) {
          historyMap.set(hKey, { key: hKey, name: cleanM, pastCount: freq, sources: [] });
        } else {
          historyMap.get(hKey).pastCount = Math.max(historyMap.get(hKey).pastCount, freq);
        }
        const srcLabel = `${gLabel} (${t.title})`;
        if (!historyMap.get(hKey).sources.includes(srcLabel)) {
          historyMap.get(hKey).sources.push(srcLabel);
        }
      });
    }

    // Layer 4: Needs field diagnosis first
    if (!hasAnyIdentifiedNeed) {
      diagnosticTickets.push({ ticket: t, gardenLabel: gLabel });
    }
  });

  const mustLoad = Array.from(mustLoadMap.values());
  const backupKit = Array.from(backupKitMap.values()).map(x => ({
    ...x,
    ruleLabels: Array.from(x.ruleLabels)
  }));
  const historyItems = Array.from(historyMap.values())
    .sort((a, b) => b.pastCount - a.pastCount)
    .slice(0, 8);
  const manualItems = manualList.map((name, idx) => ({
    key: 'man:' + normalizeMaterialKey(name),
    idx,
    name
  }));

  const allCheckableKeys = [
    ...manualItems.map(x => x.key),
    ...mustLoad.map(x => x.key),
    ...backupKit.map(x => x.key),
    ...historyItems.map(x => x.key)
  ];

  const totalCheckable = allCheckableKeys.length;
  const checkedCount = allCheckableKeys.filter(k => checkedSet.has(k)).length;

  return {
    stopsCount: validStops.length,
    ticketsCount: activeRouteTickets.length,
    mustLoad,
    backupKit,
    historyItems,
    diagnosticTickets,
    manualItems,
    checkedSet,
    totalCheckable,
    checkedCount
  };
}

function toggleTruckLoadItemCheck(itemKey) {
  if (!Array.isArray(dailyRoute.checkedKeys)) dailyRoute.checkedKeys = [];
  if (dailyRoute.checkedKeys.includes(itemKey)) {
    dailyRoute.checkedKeys = dailyRoute.checkedKeys.filter(k => k !== itemKey);
  } else {
    dailyRoute.checkedKeys.push(itemKey);
  }
  saveDailyRouteState();
  renderTruckLoadingChecklist();
}

function addManualTruckLoadItem(e) {
  if (e) e.preventDefault();
  const inp = document.getElementById('truckManualItemInput');
  const val = (inp ? inp.value : '').trim();
  if (!val) return;
  if (!Array.isArray(dailyRoute.manualItems)) dailyRoute.manualItems = [];
  if (!dailyRoute.manualItems.includes(val)) {
    dailyRoute.manualItems.push(val);
    saveDailyRouteState();
  }
  if (inp) inp.value = '';
  renderTruckLoadingChecklist();
}

function removeManualTruckLoadItem(idx) {
  if (!Array.isArray(dailyRoute.manualItems)) return;
  dailyRoute.manualItems.splice(idx, 1);
  saveDailyRouteState();
  renderTruckLoadingChecklist();
}

function resetTruckChecklistChecks() {
  dailyRoute.checkedKeys = [];
  saveDailyRouteState();
  renderTruckLoadingChecklist();
}

function renderTruckLoadingChecklist() {
  const container = document.getElementById('truckChecklistSections');
  const badge = document.getElementById('truckLoadCounterBadge');
  const bar = document.getElementById('truckLoadProgressBar');
  const summaryEl = document.getElementById('truckLoadSummaryText');
  const tabBadge = document.getElementById('drChecklistTabBadge');
  if (!container) return;

  const data = computeTruckLoadChecklist();
  const pct = data.totalCheckable > 0 ? Math.round((data.checkedCount / data.totalCheckable) * 100) : 0;

  if (badge) {
    badge.textContent = `${data.checkedCount} / ${data.totalCheckable}`;
    badge.className = (data.totalCheckable > 0 && data.checkedCount === data.totalCheckable)
      ? 'text-xs font-extrabold bg-emerald-600 text-white px-2.5 py-1 rounded-full shadow-2xs'
      : 'text-xs font-extrabold bg-teal-100 text-teal-900 border border-teal-300 px-2.5 py-1 rounded-full';
  }
  if (tabBadge) {
    tabBadge.textContent = data.totalCheckable > 0 ? `${data.checkedCount}/${data.totalCheckable}` : '0';
  }
  if (bar) bar.style.width = `${pct}%`;
  if (summaryEl) {
    if (data.stopsCount === 0 && data.manualItems.length === 0) {
      summaryEl.textContent = 'הוסף תחנות לסבב היום כדי לקבל רשימת העמסה אוטומטית';
    } else if (data.totalCheckable > 0 && data.checkedCount === data.totalCheckable) {
      summaryEl.textContent = '✅ מעולה! כל הציוד והחומרים מסומנים כמועמסים ברכב';
    } else {
      summaryEl.textContent = `${data.stopsCount} תחנות • ${data.ticketsCount} קריאות פתוחות • סמן כל פריט שהועמס לטנדר`;
    }
  }

  if (data.stopsCount === 0 && data.manualItems.length === 0) {
    container.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-3">
        <div class="text-3xl">📦</div>
        <div class="text-sm font-extrabold text-slate-800">אין תחנות ב${escapeHtml(moLbl('routeShort', 'מסלול'))} היום לחישוב העמסה</div>
        <p class="text-xs text-slate-500 leading-relaxed">בחר מוסדות בלשונית <b>🚐 מסלול ותחנות</b> (או לחץ למטה לטעינה אוטומטית), והמערכת תרכיב לך כאן רשימת חומרים וחלקים להעמסה.</p>
        <button type="button" onclick="autoPopulateDailyRouteFromActiveTickets(); switchDailyRouteTab('checklist');" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">
          ⚡ טען תחנות אוטומטית וחשב העמסה
        </button>
      </div>
    `;
    return;
  }

  let html = '';

  // Manual personal items section
  if (data.manualItems.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between px-1">
          <span class="text-xs font-extrabold text-slate-800">🧰 ציוד ופריטים שהוספת ידנית (${data.manualItems.length})</span>
        </div>
        <div class="space-y-1.5">
          ${data.manualItems.map(it => {
            const checked = data.checkedSet.has(it.key);
            return `
              <div onclick="toggleTruckLoadItemCheck('${escapeAttr(it.key)}')" class="p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 cursor-pointer transition ${checked ? 'bg-emerald-50/80 border-emerald-500 opacity-75' : 'bg-white border-slate-200 hover:border-teal-400'}">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-extrabold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}">${checked ? '✓' : ''}</span>
                  <span class="text-xs font-extrabold ${checked ? 'line-through text-slate-500' : 'text-slate-900'}">${escapeHtml(it.name)}</span>
                </div>
                <button type="button" onclick="event.stopPropagation(); removeManualTruckLoadItem(${it.idx})" class="text-rose-600 hover:bg-rose-50 text-xs font-extrabold px-2 py-1 rounded-lg">✕</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Section 1: Must-Load (Explicitly ordered/assigned on today's tickets)
  if (data.mustLoad.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between bg-rose-700 text-white px-3 py-1.5 rounded-xl text-xs font-extrabold">
          <span>🔴 חובה להעמיס — ${moLbl('items', 'פריטים')} ל${moLbl('tasks', 'משימות')} שבמסלול (${data.mustLoad.length})</span>
          <span class="text-[10px] bg-white/20 px-2 py-0.5 rounded-full">100% ודאות</span>
        </div>
        <div class="space-y-1.5">
          ${data.mustLoad.map(it => {
            const checked = data.checkedSet.has(it.key);
            return `
              <div onclick="toggleTruckLoadItemCheck('${escapeAttr(it.key)}')" class="p-3 rounded-xl border-2 flex items-start gap-2.5 cursor-pointer transition ${checked ? 'bg-emerald-50/80 border-emerald-500 opacity-75' : 'bg-rose-50/40 border-rose-300 hover:border-rose-500'}">
                <span class="mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-extrabold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-rose-400 bg-white'}">${checked ? '✓' : ''}</span>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs sm:text-sm font-extrabold ${checked ? 'line-through text-slate-500' : 'text-slate-950'}">${escapeHtml(it.name)}</span>
                    ${it.count > 1 ? `<span class="text-[11px] font-extrabold bg-rose-600 text-white px-2 py-0.5 rounded-full">×${it.count}</span>` : ''}
                    ${it.hasOrderedFlag ? `<span class="text-[10px] font-extrabold bg-purple-100 text-purple-900 border border-purple-300 px-1.5 py-0.5 rounded">📦 ממתין לחלק</span>` : ''}
                  </div>
                  <div class="text-[11px] text-slate-600 font-semibold mt-0.5">${moSiteIcon()} ${escapeHtml(it.sources.join(' • '))}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Section 2: Smart Backup Kit (Derived from fault keywords + materialsDictionary)
  if (data.backupKit.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between bg-teal-800 text-white px-3 py-1.5 rounded-xl text-xs font-extrabold">
          <span>🧠 ציוד מומלץ לפי ה${moLbl('tasks', 'משימות')} שבמסלול (${data.backupKit.length})</span>
          <button type="button" onclick="switchDailyRouteTab('dict')" class="text-[10px] bg-white/15 hover:bg-white/25 px-2 py-0.5 rounded-full transition">⚙️ ערוך מילון</button>
        </div>
        <div class="space-y-1.5">
          ${data.backupKit.map(it => {
            const checked = data.checkedSet.has(it.key);
            return `
              <div onclick="toggleTruckLoadItemCheck('${escapeAttr(it.key)}')" class="p-2.5 rounded-xl border-2 flex items-start gap-2.5 cursor-pointer transition ${checked ? 'bg-emerald-50/80 border-emerald-500 opacity-75' : 'bg-white border-slate-200 hover:border-teal-500'}">
                <span class="mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-extrabold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 bg-white'}">${checked ? '✓' : ''}</span>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs font-extrabold ${checked ? 'line-through text-slate-500' : 'text-slate-900'}">${escapeHtml(it.name)}</span>
                    ${it.count > 1 ? `<span class="text-[10px] font-extrabold bg-teal-100 text-teal-900 border border-teal-300 px-1.5 py-0.5 rounded-full">×${it.count}</span>` : ''}
                  </div>
                  <div class="text-[10px] text-slate-500 font-semibold mt-0.5">${moSiteIcon()} ${escapeHtml(it.sources.join(' • '))}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Section 3: Learned from Past Closed Repairs
  if (data.historyItems.length > 0) {
    html += `
      <div class="space-y-1.5">
        <div class="flex items-center justify-between bg-indigo-800 text-white px-3 py-1.5 rounded-xl text-xs font-extrabold">
          <span>📚 מהיסטוריית תיקונים דומים שסגרתם בעבר (${data.historyItems.length})</span>
          <span class="text-[10px] bg-white/15 px-2 py-0.5 rounded-full">למידה מהשטח</span>
        </div>
        <div class="space-y-1.5">
          ${data.historyItems.map(it => {
            const checked = data.checkedSet.has(it.key);
            return `
              <div onclick="toggleTruckLoadItemCheck('${escapeAttr(it.key)}')" class="p-2.5 rounded-xl border-2 flex items-start gap-2.5 cursor-pointer transition ${checked ? 'bg-emerald-50/80 border-emerald-500 opacity-75' : 'bg-indigo-50/40 border-indigo-200 hover:border-indigo-400'}">
                <span class="mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center text-xs font-extrabold shrink-0 ${checked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-indigo-300 bg-white'}">${checked ? '✓' : ''}</span>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs font-extrabold ${checked ? 'line-through text-slate-500' : 'text-slate-900'}">${escapeHtml(it.name)}</span>
                    <span class="text-[10px] font-bold bg-indigo-100 text-indigo-900 px-1.5 py-0.5 rounded">שימש ב-${it.pastCount} תיקונים דומים</span>
                  </div>
                  <div class="text-[10px] text-slate-500 font-semibold mt-0.5">רלוונטי ל: ${escapeHtml(it.sources.join(' • '))}</div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // Section 4: Diagnostic / General Tickets
  if (data.diagnosticTickets.length > 0) {
    html += `
      <div class="bg-amber-50 border border-amber-300 rounded-2xl p-3 space-y-1.5">
        <div class="text-xs font-extrabold text-amber-950">🔍 דורש אבחון בשטח — אין חלק מוגדר מראש (${data.diagnosticTickets.length}):</div>
        <p class="text-[11px] text-amber-900 font-medium">${(window.TenantEngine && window.TenantEngine.getTemplateId() === 'delivery') ? 'למשלוחים הבאים לא צוינו פריטים מיוחדים — מומלץ לוודא שברכב יש מדבקות כתובת, סרט הדבקה, ציוד קשירה ועגלת משא:' : `ל${moLbl('tasks', 'משימות')} הבאות לא הוגדר ציוד ספציפי — מומלץ לוודא שיש ב${moLbl('vehicle', 'רכב')} את ערכת הציוד הבסיסית שלך:`}</p>
        <div class="space-y-1 pt-0.5">
          ${data.diagnosticTickets.map(({ ticket, gardenLabel }) => `
            <div class="bg-white/90 border border-amber-200 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-800 flex items-center justify-between gap-2">
              <span>🏫 <b>${escapeHtml(gardenLabel)}</b>: ${escapeHtml(ticket.title)}</span>
              ${priorityBadge(ticket.priority)}
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (!html) {
    html = `
      <div class="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-1.5">
        <div class="text-2xl">✅</div>
        <div class="text-xs font-extrabold text-emerald-950">כל התחנות בסבב כרגע ללא קריאות פתוחות</div>
      </div>
    `;
  }

  container.innerHTML = html;
}

function buildTruckChecklistMessage() {
  const data = computeTruckLoadChecklist();
  const validStops = (dailyRoute.gardenIds || [])
    .map(id => gardensList.find(g => g.id === id))
    .filter(Boolean);

  const todayStr = new Date().toLocaleDateString('he-IL');
  const lines = [
    `*צ׳ק-ליסט העמסה ל${moLbl('vehicle', 'רכב')} (${moLbl('routeTitle', 'מסלול יומי')}) • ${getBrandCompanyName()}* 🚐📦`,
    `📅 *תאריך:* ${todayStr} | *תחנות:* ${validStops.length}`
  ];

  if (validStops.length) {
    lines.push(`🗺️ *מסלול:* ${validStops.map((g, i) => `${i + 1}. ${gardenDisplayTitle(g)} (${g.town})`).join(' ← ')}`);
  }
  lines.push('');

  if (data.manualItems.length) {
    lines.push('*🧰 ציוד אישי שהוסף:*');
    data.manualItems.forEach(it => {
      lines.push(`${data.checkedSet.has(it.key) ? '✅' : '⬜'} ${it.name}`);
    });
    lines.push('');
  }

  if (data.mustLoad.length) {
    lines.push(`*🔴 חובה להעמיס (${moLbl('items', 'פריטים')} ל${moLbl('tasks', 'משימות')}):*`);
    data.mustLoad.forEach(it => {
      const qty = it.count > 1 ? ` (×${it.count})` : '';
      lines.push(`${data.checkedSet.has(it.key) ? '✅' : '⬜'} *${it.name}${qty}* — ${it.sources.join(', ')}`);
    });
    lines.push('');
  }

  if (data.backupKit.length) {
    lines.push('*🧠 ערכת גיבוי מומלצת לסבב:*');
    data.backupKit.forEach(it => {
      const qty = it.count > 1 ? ` (×${it.count})` : '';
      lines.push(`${data.checkedSet.has(it.key) ? '✅' : '⬜'} ${it.name}${qty}`);
    });
    lines.push('');
  }

  if (data.historyItems.length) {
    lines.push('*📚 מהיסטוריית תיקונים דומים:*');
    data.historyItems.forEach(it => {
      lines.push(`${data.checkedSet.has(it.key) ? '✅' : '⬜'} ${it.name}`);
    });
    lines.push('');
  }

  if (data.diagnosticTickets.length) {
    lines.push('*🔍 דורש אבחון בשטח (ארגז כלים / רב-מודד):*');
    data.diagnosticTickets.forEach(({ ticket, gardenLabel }) => {
      lines.push(`• ${gardenLabel}: ${ticket.title}`);
    });
  }

  return lines.join('\n').trim();
}

function shareTruckChecklistWhatsApp() {
  const msg = buildTruckChecklistMessage();
  if (!msg) return;
  if (typeof openWhatsAppUrlSafe === 'function') {
    openWhatsAppUrlSafe(msg);
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }
}

function copyTruckChecklistWhatsApp() {
  const payload = buildTruckChecklistMessage();
  if (!payload) return;
  const markCopied = () => {
    const btn = document.getElementById('truckLoadCopyBtn');
    if (btn) {
      btn.textContent = isEnUi() ? '✅ Copied!' : '✅ הועתק!';
      setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy' : '📋 העתק'; }, 2200);
    }
  };
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = payload;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      markCopied();
    } catch (e) {}
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(payload).then(markCopied).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

// ==================== EDITABLE SMART MATERIALS DICTIONARY UI ====================
function renderMaterialsDictionaryTab() {
  const container = document.getElementById('materialsDictionaryList');
  if (!container) return;
  const q = (document.getElementById('mdSearchInput')?.value || '').trim();

  const filtered = q
    ? materialsDictionary.filter(r =>
        matchesSmartSearch(`${r.label} ${r.category} ${(r.keywords || []).join(' ')} ${(r.materials || []).join(' ')}`, q)
      )
    : materialsDictionary;

  if (!filtered.length) {
    container.innerHTML = `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">לא נמצאו כללים תואמים במילון</div>`;
    return;
  }

  container.innerHTML = filtered.map(rule => {
    const idx = materialsDictionary.findIndex(x => x.id === rule.id);
    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-3 space-y-2 shadow-2xs">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-extrabold text-slate-900">${getCategoryIcon(rule.category)} ${escapeHtml(rule.label)}</span>
            <span class="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">${escapeHtml(rule.category)}</span>
          </div>
          <button type="button" onclick="deleteMaterialDictRule(${idx})" class="text-rose-600 hover:bg-rose-50 text-xs font-extrabold px-2 py-1 rounded-lg" title="מחק כלל">🗑️</button>
        </div>

        <div class="text-[11px] text-slate-500 font-semibold">
          <span class="font-bold text-slate-700">מילות זיהוי:</span> ${escapeHtml((rule.keywords || []).join(', '))}
        </div>

        <div class="flex flex-wrap gap-1.5 pt-0.5">
          ${(rule.materials || []).map((mat, mIdx) => `
            <span class="inline-flex items-center gap-1 bg-teal-50 text-teal-950 border border-teal-200 text-[11px] font-bold px-2 py-0.5 rounded-lg">
              <span>📦 ${escapeHtml(mat)}</span>
              <button type="button" onclick="removeMaterialFromDictRule(${idx}, ${mIdx})" class="text-teal-700 hover:text-rose-600 font-extrabold">×</button>
            </span>
          `).join('')}
        </div>

        <div class="flex items-center gap-1.5 pt-1">
          <input id="mdAddMatInp-${idx}" onkeydown="if(event.key==='Enter'){event.preventDefault(); addMaterialToDictRule(${idx});}" placeholder="+ הוסף חומר לכלל זה..." class="flex-1 bg-slate-50 border border-slate-200 focus:border-teal-600 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-slate-900 outline-none" />
          <button type="button" onclick="addMaterialToDictRule(${idx})" class="bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg transition">+ הוסף</button>
        </div>
      </div>
    `;
  }).join('');
}

function addMaterialToDictRule(ruleIdx) {
  if (!isManagerMode()) { openPinUnlockModal(null, 'manager', true); return; }
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const rule = materialsDictionary[ruleIdx];
  const inp = document.getElementById('mdAddMatInp-' + ruleIdx);
  const val = (inp ? inp.value : '').trim();
  if (!rule || !val) return;
  if (!rule.materials.includes(val)) {
    rule.materials.push(val);
    persistMaterialsDictionaryState();
  }
  if (inp) inp.value = '';
  renderMaterialsDictionaryTab();
  renderTruckLoadingChecklist();
}

function removeMaterialFromDictRule(ruleIdx, matIdx) {
  if (!isManagerMode()) { openPinUnlockModal(null, 'manager', true); return; }
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const rule = materialsDictionary[ruleIdx];
  if (!rule) return;
  rule.materials.splice(matIdx, 1);
  persistMaterialsDictionaryState();
  renderMaterialsDictionaryTab();
  renderTruckLoadingChecklist();
}

function addMaterialDictRule() {
  if (!isManagerMode()) { openPinUnlockModal(null, 'manager', true); return; }
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const lbl = (document.getElementById('mdNewLabelInput')?.value || '').trim();
  const cat = document.getElementById('mdNewCatSelect')?.value || 'כללי';
  const kwsRaw = (document.getElementById('mdNewKeywordsInput')?.value || '').trim();
  const matsRaw = (document.getElementById('mdNewMaterialsInput')?.value || '').trim();

  if (!lbl || !kwsRaw || !matsRaw) {
    alert('נא למלא שם כלל, לפחות מילת מפתח אחת ולפחות חומר אחד.');
    return;
  }

  const keywords = kwsRaw.split(',').map(x => x.trim()).filter(Boolean);
  const materials = matsRaw.split(',').map(x => x.trim()).filter(Boolean);

  materialsDictionary.unshift(normalizeMaterialDictRule({
    id: makeId('md'),
    category: cat,
    label: lbl,
    keywords,
    materials
  }));

  document.getElementById('mdNewLabelInput').value = '';
  document.getElementById('mdNewKeywordsInput').value = '';
  document.getElementById('mdNewMaterialsInput').value = '';

  persistMaterialsDictionaryState();
  renderMaterialsDictionaryTab();
  renderTruckLoadingChecklist();
}

function deleteMaterialDictRule(idx) {
  if (!isManagerMode()) { openPinUnlockModal(null, 'manager', true); return; }
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const rule = materialsDictionary[idx];
  if (!rule) return;
  if (!confirm(`למחוק את הכלל "${rule.label}" ממילון החומרים?`)) return;
  materialsDictionary.splice(idx, 1);
  persistMaterialsDictionaryState();
  renderMaterialsDictionaryTab();
  renderTruckLoadingChecklist();
}

function resetMaterialsDictionaryToDefault() {
  if (!isManagerMode()) { openPinUnlockModal(null, 'manager', true); return; }
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!confirm(`לאפס את מילון ה${moLbl('items', 'ציוד והחומרים')} חזרה לברירת המחדל של ${moProfile().name_he}?`)) return;
  materialsDictionary = getTemplateDefaultMaterialsDict();
  try { orgStorageSet('mo_materials_dict_tpl_v1', (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'maintenance'); } catch (e) {}
  persistMaterialsDictionaryState();
  renderMaterialsDictionaryTab();
  renderTruckLoadingChecklist();
}

function openWorkModalFromDailyRoute(ticketId) {
  setDailyRoutePinnedState(true, activeDailyRouteTab || 'route');
  const drModal = document.getElementById('dailyRouteModal');
  if (drModal) drModal.classList.add('hidden');
  if (typeof openWorkModal === 'function') {
    openWorkModal(ticketId);
  }
}

// ==================== ANDROID / MOBILE BACK-SWIPE GUARD ("החלק פעם נוספת לסגירה") ====================
let _lastExitSwipeTs = 0;
let _exitToastTimer = null;
let _backGuardInitialized = false;

function showExitSwipeToast() {
  const bar = document.getElementById('exitAppToastBar');
  if (!bar) return;
  bar.classList.remove('hidden');
  if (_exitToastTimer) clearTimeout(_exitToastTimer);
  _exitToastTimer = setTimeout(() => {
    bar.classList.add('hidden');
  }, 2400);
}

function closeTopmostSubModalIfOpen() {
  // Ordered from highest z-index / innermost sub-modal down to main modals
  const subModalClosers = [
    { id: 'imageModal', close: () => { if (typeof closeLightbox === 'function') closeLightbox(); else document.getElementById('imageModal')?.classList.add('hidden'); } },
    { id: 'borisAssistantModal', close: () => { if (window.BorisAssistant && window.BorisAssistant.closeModal) window.BorisAssistant.closeModal(); } },
    { id: 'quickJoinTeamModal', close: () => { if (window.TenantEngine && window.TenantEngine.closeQuickJoinModal) window.TenantEngine.closeQuickJoinModal(); } },
    { id: 'customIndustryModal', close: () => { if (window.TenantEngine && window.TenantEngine.closeCustomIndustryModal) window.TenantEngine.closeCustomIndustryModal(); } },
    { id: 'ownerAuthModal', close: () => { if (window.BillingEngine && window.BillingEngine.closeOwnerAuthModal) window.BillingEngine.closeOwnerAuthModal(); } },
    { id: 'billingModal', close: () => { if (window.BillingEngine && window.BillingEngine.closeBillingModal) window.BillingEngine.closeBillingModal(); } },
    { id: 'orgBrandingModal', close: () => { if (window.TenantEngine && window.TenantEngine.closeBrandingModal) window.TenantEngine.closeBrandingModal(); } },
    { id: 'schedulePinModal', close: () => { if (typeof closeSchedulePinModal === 'function') closeSchedulePinModal(); } },
    { id: 'completionCardModal', close: () => { if (typeof closeCompletionCardModal === 'function') closeCompletionCardModal(); } },
    { id: 'teacherTicketUpdateModal', close: () => { if (typeof closeTeacherTicketUpdateModal === 'function') closeTeacherTicketUpdateModal(); } },
    { id: 'myInstitutionsModal', close: () => { if (typeof closeMyInstitutionsModal === 'function') closeMyInstitutionsModal(); } },
    { id: 'waMultiReportModal', close: () => { if (typeof closeMultiWhatsAppReportModal === 'function') closeMultiWhatsAppReportModal(); } },
    { id: 'shopNoTicketPromptModal', close: () => { if (typeof closeShopNoTicketPromptModal === 'function') closeShopNoTicketPromptModal(); } },
    { id: 'shoppingLinkTicketModal', close: () => { if (typeof closeShoppingLinkTicketModal === 'function') closeShoppingLinkTicketModal(); } },
    { id: 'shoppingRouteModal', close: () => { if (typeof closeShoppingRouteModal === 'function') closeShoppingRouteModal(); } },
    { id: 'transferTicketModal', close: () => { if (typeof closeTransferTicketModal === 'function') closeTransferTicketModal(); } },
    { id: 'changePinModal', close: () => { if (typeof closeChangePinModal === 'function') closeChangePinModal(); } },
    { id: 'pinUnlockModal', close: () => { if (typeof closePinUnlockModal === 'function') closePinUnlockModal(); } },
    { id: 'addressModal', close: () => { if (typeof closeAddressModal === 'function') closeAddressModal(); } },
    { id: 'workModal', close: () => { if (typeof closeWorkModal === 'function') closeWorkModal(); } },
    { id: 'newTicketModal', close: () => { if (typeof closeNewTicketModal === 'function') closeNewTicketModal(); } },
    { id: 'directoryModal', close: () => { if (typeof closeDirectoryModal === 'function') closeDirectoryModal(); } },
    { id: 'shoppingModal', close: () => { if (typeof closeShoppingModal === 'function') closeShoppingModal(); } },
    { id: 'whatsappHubModal', close: () => { if (typeof closeWhatsAppHubModal === 'function') closeWhatsAppHubModal(); } },
    { id: 'reportScannerModal', close: () => { if (typeof closeReportScannerModal === 'function') closeReportScannerModal(); } },
    { id: 'upcomingScheduleModal', close: () => { if (typeof closeUpcomingScheduleModal === 'function') closeUpcomingScheduleModal(); } },
    { id: 'backupRestoreModal', close: () => { if (typeof closeBackupRestoreModal === 'function') closeBackupRestoreModal(); } },
    { id: 'sqlModal', close: () => { if (typeof closeSqlModal === 'function') closeSqlModal(); } },
    { id: 'installHelpModal', close: () => { if (typeof closeInstallHelpModal === 'function') closeInstallHelpModal(); } },
    { id: 'appMenuModal', close: () => { if (typeof closeAppMenuModal === 'function') closeAppMenuModal(); } }
  ];

  for (const item of subModalClosers) {
    const el = document.getElementById(item.id);
    if (el && !el.classList.contains('hidden')) {
      item.close();
      return true;
    }
  }
  if (typeof isAdminMapFullscreen === 'function' && isAdminMapFullscreen()) {
    setAdminMapFullscreen(false);
    return true;
  }
  return false;
}

function initMobileDoubleBackExitGuard() {
  if (_backGuardInitialized) return;
  _backGuardInitialized = true;

  try {
    window.history.replaceState({ moGuard: 'base' }, document.title, window.location.href);
    window.history.pushState({ moGuard: 'trap' }, document.title, window.location.href);
  } catch (e) {}

  window.addEventListener('popstate', function() {
    const now = Date.now();

    // 1. If a sub-modal (like editing a ticket, lightbox, menu, etc.) is open -> close ONLY that sub-modal and keep the user inside the app / "הסבב שלי"
    if (closeTopmostSubModalIfOpen()) {
      try {
        window.history.pushState({ moGuard: 'trap' }, document.title, window.location.href);
      } catch (e) {}
      return;
    }

    // 2. If user is inside "הסבב שלי" and swipes back -> close it cleanly on 1 swipe like other modals
    const drModal = document.getElementById('dailyRouteModal');
    if (drModal && !drModal.classList.contains('hidden')) {
      closeDailyRouteModal();
      try {
        window.history.pushState({ moGuard: 'trap' }, document.title, window.location.href);
      } catch (e) {}
      return;
    }

    // 3. On the main screen -> require 2nd swipe within 2.4s to exit the app
    if (now - _lastExitSwipeTs < 2400) {
      _lastExitSwipeTs = 0;
      document.getElementById('exitAppToastBar')?.classList.add('hidden');
      try {
        window.history.back();
      } catch (e) {}
      return;
    }

    _lastExitSwipeTs = now;
    showExitSwipeToast();
    try {
      window.history.pushState({ moGuard: 'trap' }, document.title, window.location.href);
    } catch (e) {}
  });
}


// ==================== UPCOMING SCHEDULE ENGINE (לו״ז לימים הקרובים — נעול בקוד 6626) ====================
function getIsoDateWithOffset(daysOffset = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + Number(daysOffset || 0));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatHebrewScheduleDayHeader(isoDateStr) {
  if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return String(isoDateStr || '');
  const today = getIsoDateWithOffset(0);
  const tomorrow = getIsoDateWithOffset(1);
  const afterTomorrow = getIsoDateWithOffset(2);
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const dayNames = ['יום א׳', 'יום ב׳', 'יום ג׳', 'יום ד׳', 'יום ה׳', 'יום ו׳', 'שבת'];
  const wd = dayNames[dt.getDay()] || '';
  const dateShort = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  if (isoDateStr === today) return `היום • ${wd} ${dateShort}`;
  if (isoDateStr === tomorrow) return `מחר • ${wd} ${dateShort}`;
  if (isoDateStr === afterTomorrow) return `מחרתיים • ${wd} ${dateShort}`;
  return `${wd} ${dateShort}/${String(y).slice(-2)}`;
}

function normalizeUpcomingScheduleItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const dateStr = String(raw.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const ticketIds = Array.isArray(raw.ticketIds)
    ? Array.from(new Set(raw.ticketIds.map(x => String(x || '').trim()).filter(Boolean)))
    : [];
  const ticketTitles = (raw.ticketTitles && typeof raw.ticketTitles === 'object') ? raw.ticketTitles : {};
  return {
    id: String(raw.id || makeId('us' + idx)),
    date: dateStr,
    region: String(raw.region || '').trim(),
    gardenId: String(raw.gardenId || '').trim(),
    gardenName: String(raw.gardenName || '').trim(),
    town: String(raw.town || '').trim(),
    address: String(raw.address || '').trim(),
    ticketIds,
    ticketTitles,
    autoCreatedTicketId: String(raw.autoCreatedTicketId || '').trim(),
    assignedTo: String(raw.assignedTo || '').trim(),
    timeSlot: String(raw.timeSlot || '').trim(),
    notes: String(raw.notes || '').trim(),
    done: Boolean(raw.done),
    created_at: String(raw.created_at || new Date().toISOString()),
    updated_at: String(raw.updated_at || new Date().toISOString())
  };
}

function loadUpcomingScheduleLocal() {
  try {
    const raw = orgStorageGet(STORAGE_KEY_UPCOMING_SCHEDULE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        upcomingSchedule = parsed.map(normalizeUpcomingScheduleItem).filter(Boolean);
        return;
      }
    }
  } catch (e) {}
  upcomingSchedule = [];
}

function saveUpcomingScheduleLocal() {
  try {
    orgStorageSet(STORAGE_KEY_UPCOMING_SCHEDULE, JSON.stringify(upcomingSchedule));
  } catch (e) {}
}

async function persistUpcomingScheduleState(undoSnap = null, actionLabel = 'עודכן הלו״ז לימים הקרובים') {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  upcomingSchedule.sort((a, b) => {
    const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
    if (dCmp !== 0) return dCmp;
    return String(a.timeSlot || '99:99').localeCompare(String(b.timeSlot || '99:99'));
  });
  const payload = [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: new Date().toISOString() }];
  enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload });
  saveLocalCache();
  syncDirectoryControls();
  renderAll();
  updateUpcomingScheduleMenuUi();
  renderUpcomingScheduleTopBanner();
  const usModal = document.getElementById('upcomingScheduleModal');
  if (usModal && !usModal.classList.contains('hidden')) {
    renderUpcomingScheduleModalList();
  }
  if (undoSnap) {
    startUndoWindow(undoSnap, actionLabel);
  } else {
    await commitOutboxNow();
  }
}

// Resolve regions & team associated with a worker or manager name
function getRegionsForPerson(personName) {
  const clean = String(personName || '').trim();
  const regs = new Set();
  if (!clean) return regs;
  areaManagersList.forEach(m => {
    if (!m) return;
    if (m.name === clean || (Array.isArray(m.staff) && m.staff.includes(clean))) {
      if (m.region) regs.add(m.region);
    }
  });
  return regs;
}

// Strict relevance filter: returns ONLY schedule items belonging to the active Area Manager or Field Worker's region(s)
function getRelevantUpcomingScheduleContext(includePast = false) {
  const today = getIsoDateWithOffset(0);
  const allValid = upcomingSchedule
    .filter(it => includePast || (it.date && it.date >= today))
    .slice()
    .sort((a, b) => {
      const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
      if (dCmp !== 0) return dCmp;
      return String(a.timeSlot || '99:99').localeCompare(String(b.timeSlot || '99:99'));
    });

  // Never show schedule to building managers unless unlocked with 6626 inside the modal
  if (editMode === 'teacher') {
    return { items: [], allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: '', allowedRegions: [] };
  }

  // Determine active filter context from current screen & device identity
  const techSelVal = (document.getElementById('techSelector')?.value || selectedTechView || 'ALL');
  const techRegVal = (document.getElementById('techRegionFilter')?.value || 'ALL');
  const leadRegVal = (document.getElementById('leadRegionFilter')?.value || 'ALL');
  const leadMgrVal = (document.getElementById('leadManagerSelector')?.value || selectedManagerView || 'ALL');

  const isLeadView = (currentRole === 'lead');
  const activeRegionFilter = isLeadView
    ? (leadRegVal !== 'ALL' ? leadRegVal : '')
    : (techRegVal !== 'ALL' ? techRegVal : '');

  const activeTechName = (!isLeadView && techSelVal && techSelVal !== 'ALL') ? techSelVal : '';
  const activeMgrId = (isLeadView && leadMgrVal && leadMgrVal !== 'ALL')
    ? leadMgrVal
    : (myManagerId || '');
  const activeMgrObj = (activeMgrId && activeMgrId !== 'ALL')
    ? areaManagersList.find(m => m.id === activeMgrId)
    : null;

  // Case 1: Specific field worker selected in Tech Selector (e.g. מיכאל / מני)
  if (activeTechName) {
    const workerRegs = getRegionsForPerson(activeTechName);
    const isNationalWorker = workerRegs.has('ALL');
    const items = allValid.filter(it => {
      if (activeRegionFilter && it.region && it.region !== activeRegionFilter) return false;
      if (it.assignedTo) {
        return it.assignedTo === activeTechName;
      }
      // Unassigned regional item -> show if in worker's region(s) or selected region
      if (activeRegionFilter) return it.region === activeRegionFilter;
      if (isNationalWorker) return true;
      if (workerRegs.size > 0) return workerRegs.has(it.region);
      if (homeRegion) return it.region === homeRegion;
      return false;
    });
    const scopeParts = [activeTechName];
    if (activeRegionFilter) scopeParts.push(activeRegionFilter);
    else if (workerRegs.size === 1 && !isNationalWorker) scopeParts.push(Array.from(workerRegs)[0]);
    return { items, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: scopeParts.join(' • '), allowedRegions: Array.from(workerRegs) };
  }

  // Case 2: Specific region explicitly filtered on screen (techRegionFilter or leadRegionFilter)
  if (activeRegionFilter) {
    const regMgrs = getManagersForRegion(activeRegionFilter);
    const teamSet = new Set();
    regMgrs.forEach(m => {
      if (m.name) teamSet.add(m.name);
      (m.staff || []).forEach(s => { if (s) teamSet.add(s); });
    });
    const items = allValid.filter(it =>
      it.region === activeRegionFilter || (it.assignedTo && teamSet.has(it.assignedTo) && !it.region)
    );
    return { items, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: `אזור ${activeRegionFilter}`, allowedRegions: [activeRegionFilter] };
  }

  // Case 3: Specific Area Manager selected or configured on device (myManagerId)
  if (activeMgrObj) {
    if (activeMgrObj.region === 'ALL') {
      return { items: allValid, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: `${activeMgrObj.name} • כל הארץ`, allowedRegions: ['ALL'] };
    }
    const teamSet = new Set([activeMgrObj.name, ...(activeMgrObj.staff || [])].filter(Boolean));
    const items = allValid.filter(it =>
      it.region === activeMgrObj.region || (it.assignedTo && teamSet.has(it.assignedTo))
    );
    return { items, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: `${activeMgrObj.name} • ${activeMgrObj.region}`, allowedRegions: [activeMgrObj.region] };
  }

  // Case 4: Device explicitly set to ALL managers nationwide (myManagerId === 'ALL')
  if (activeMgrId === 'ALL') {
    return { items: allValid, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: 'כל הארץ', allowedRegions: ['ALL'] };
  }

  // Case 5: Home Region configured on device
  if (homeRegion && getAllRegions().includes(homeRegion)) {
    const items = allValid.filter(it => it.region === homeRegion);
    return { items, allUpcomingCount: allValid.length, needsIdentity: false, scopeLabel: `אזור ${homeRegion}`, allowedRegions: [homeRegion] };
  }

  // Case 6: If the workspace has only 1 operating region, show its schedule directly without forcing manual region selection!
  const allRegsNow = getAllRegions();
  if (allRegsNow.length <= 1) {
    const soleReg = allRegsNow[0] || '';
    return {
      items: allValid,
      allUpcomingCount: allValid.length,
      needsIdentity: false,
      scopeLabel: soleReg ? (isEnUi() ? soleReg : `אזור ${soleReg}`) : '',
      allowedRegions: soleReg ? [soleReg] : ['ALL']
    };
  }

  return {
    items: [],
    allUpcomingCount: allValid.length,
    needsIdentity: allValid.length > 0,
    scopeLabel: '',
    allowedRegions: []
  };
}

function updateUpcomingScheduleMenuUi() {
  const badge = document.getElementById('menuUpcomingScheduleBadge');
  const lbl = document.getElementById('menuUpcomingScheduleLabel');
  if (!badge) return;

  let activeItems = 0;
  if (editMode === 'teacher' && hasSavedSchedulePinUnlock()) {
    const today = getIsoDateWithOffset(0);
    activeItems = upcomingSchedule.filter(it => !it.done && it.date && it.date >= today).length;
  } else {
    const ctx = getRelevantUpcomingScheduleContext(false);
    activeItems = ctx.items.filter(it => !it.done).length;
  }
  if (lbl) lbl.textContent = isEnUi() ? 'Schedule' : 'לו״ז קרוב';
  badge.textContent = String(activeItems);
  badge.className = activeItems > 0
    ? 'shrink-0 bg-indigo-700 text-white text-[10px] px-1.5 py-0.5 rounded-full'
    : 'shrink-0 bg-slate-200 text-slate-700 text-[10px] px-1.5 py-0.5 rounded-full';
}

// ==================== DEDICATED SCHEDULE EDIT PIN (PERSISTENT ON DEVICE, SEPARATE FROM MANAGER PIN) ====================
function hasSavedSchedulePinUnlock() {
  try {
    const saved = orgStorageGet(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK) || orgSessionGet(SESSION_SCHEDULE_EDIT_KEY);
    if (!saved) return false;
    const expected = String(getActiveScheduleEditPin() || '').trim();
    if (String(saved).trim() === expected && expected.length >= 4) {
      return true;
    }
    orgStorageRemove(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK);
    orgSessionRemove(SESSION_SCHEDULE_EDIT_KEY);
    return false;
  } catch (e) {
    return false;
  }
}

function openSchedulePinModal(afterUnlockFn = null) {
  if (isManagerMode() || hasSavedSchedulePinUnlock()) {
    scheduleEditUnlocked = true;
    updateUpcomingScheduleMenuUi();
    if (typeof afterUnlockFn === 'function') afterUnlockFn();
    else openUpcomingScheduleModal(true);
    return;
  }
  pendingSchedulePinAction = (typeof afterUnlockFn === 'function') ? afterUnlockFn : null;
  const inp = document.getElementById('schedulePinInput');
  const err = document.getElementById('schedulePinError');
  if (inp) inp.value = '';
  if (err) err.classList.add('hidden');
  document.getElementById('schedulePinModal')?.classList.remove('hidden');
  setTimeout(() => { if (inp) inp.focus(); }, 60);
}

function closeSchedulePinModal() {
  document.getElementById('schedulePinModal')?.classList.add('hidden');
  pendingSchedulePinAction = null;
}

function completeSchedulePinUnlock(enteredPin = '') {
  scheduleEditUnlocked = true;
  const pinToStore = String(enteredPin || getActiveScheduleEditPin()).trim();
  try {
    orgStorageSet(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK, pinToStore);
    orgSessionSet(SESSION_SCHEDULE_EDIT_KEY, pinToStore);
  } catch (e) {}
  const cb = pendingSchedulePinAction;
  pendingSchedulePinAction = null;
  document.getElementById('schedulePinModal')?.classList.add('hidden');
  updateUpcomingScheduleMenuUi();
  if (typeof cb === 'function') {
    cb();
  } else {
    openUpcomingScheduleModal(true);
  }
}

function onSchedulePinTyping() {
  const inp = document.getElementById('schedulePinInput');
  const err = document.getElementById('schedulePinError');
  if (err) err.classList.add('hidden');
  if (!inp) return;
  const entered = inp.value.trim();
  const expected = getActiveScheduleEditPin();
  if (entered && entered === expected) {
    completeSchedulePinUnlock(entered);
    return;
  }
  if (expected && entered.length >= expected.length) {
    if (err) {
      err.textContent = '❌ קוד עריכת לו״ז שגוי, נסה שוב';
      err.classList.remove('hidden');
    }
  }
}

function submitSchedulePinUnlock(e) {
  if (e) e.preventDefault();
  const inp = document.getElementById('schedulePinInput');
  const err = document.getElementById('schedulePinError');
  const entered = (inp ? inp.value : '').trim();
  if (entered && entered === getActiveScheduleEditPin()) {
    completeSchedulePinUnlock(entered);
  } else {
    if (err) {
      err.textContent = '❌ קוד עריכת לו״ז שגוי, נסה שוב';
      err.classList.remove('hidden');
    }
    if (inp) {
      inp.value = '';
      inp.focus();
    }
  }
}

function lockScheduleEditMode(clearSavedAuth = false) {
  scheduleEditUnlocked = false;
  editingScheduleItemId = null;
  if (clearSavedAuth) {
    try {
      orgStorageRemove(STORAGE_KEY_PERSISTENT_SCHEDULE_UNLOCK);
      orgSessionRemove(SESSION_SCHEDULE_EDIT_KEY);
    } catch (e) {}
  }
  updateUpcomingScheduleMenuUi();
  syncUpcomingScheduleModalModeUi();
  renderUpcomingScheduleModalList();
  renderUpcomingScheduleTopBanner();
}

function openUpcomingScheduleFromMenu() {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('upcoming_schedule', true)) return;
  scheduleEditUnlocked = isManagerMode() || hasSavedSchedulePinUnlock();
  if (editMode === 'teacher' && !scheduleEditUnlocked) {
    openSchedulePinModal();
    return;
  }
  openUpcomingScheduleModal(scheduleEditUnlocked);
}

function openUpcomingScheduleEditFlow() {
  if (isManagerMode() || hasSavedSchedulePinUnlock()) {
    scheduleEditUnlocked = true;
    openUpcomingScheduleModal(true);
    return;
  }
  openSchedulePinModal(() => {
    scheduleEditUnlocked = true;
    openUpcomingScheduleModal(true);
  });
}

function handleScheduleEditToggleBtn() {
  if (scheduleEditUnlocked) {
    lockScheduleEditMode();
  } else if (isManagerMode() || hasSavedSchedulePinUnlock()) {
    scheduleEditUnlocked = true;
    syncUpcomingScheduleModalModeUi();
    initUpcomingScheduleFormDefaults();
    populateUsListRegionFilter();
    renderUpcomingScheduleModalList();
    renderUpcomingScheduleTopBanner();
  } else {
    openSchedulePinModal(() => {
      scheduleEditUnlocked = true;
      syncUpcomingScheduleModalModeUi();
      initUpcomingScheduleFormDefaults();
      populateUsListRegionFilter();
      renderUpcomingScheduleModalList();
      renderUpcomingScheduleTopBanner();
    });
  }
}

function openUpcomingScheduleModal(ensureEditMode = false) {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('upcoming_schedule', true)) return;
  if (isManagerMode() || hasSavedSchedulePinUnlock()) {
    scheduleEditUnlocked = true;
  } else if (ensureEditMode) {
    openSchedulePinModal(() => {
      scheduleEditUnlocked = true;
      openUpcomingScheduleModal(true);
    });
    return;
  } else {
    scheduleEditUnlocked = false;
  }

  editingScheduleItemId = null;
  syncUpcomingScheduleModalModeUi();
  initUpcomingScheduleFormDefaults();
  populateUsListRegionFilter();
  renderUpcomingScheduleModalList();
  document.getElementById('upcomingScheduleModal')?.classList.remove('hidden');
}

function closeUpcomingScheduleModal() {
  document.getElementById('upcomingScheduleModal')?.classList.add('hidden');
  editingScheduleItemId = null;
  renderUpcomingScheduleTopBanner();
  flushPendingSyncIfIdle();
}

function syncUpcomingScheduleModalModeUi() {
  const modeBadge = document.getElementById('usModeBadge');
  const toggleBtn = document.getElementById('usToggleEditLockBtn');
  const formBox = document.getElementById('usEditFormBox');
  const listRegFilter = document.getElementById('usListRegionFilter');

  const isScheduleAuthorized = isManagerMode() || hasSavedSchedulePinUnlock();
  if (scheduleEditUnlocked) {
    if (modeBadge) {
      modeBadge.textContent = '🔓 מצב עריכה';
      modeBadge.className = 'text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full';
    }
    if (toggleBtn) {
      toggleBtn.textContent = '🔒 נעל עריכה';
      toggleBtn.className = 'bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition';
    }
    if (formBox) formBox.classList.remove('hidden');
    if (listRegFilter) listRegFilter.classList.remove('hidden');
  } else {
    if (modeBadge) {
      modeBadge.textContent = '👁️ צפייה בלבד';
      modeBadge.className = 'text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200 px-2 py-0.5 rounded-full';
    }
    if (toggleBtn) {
      toggleBtn.textContent = isScheduleAuthorized ? '🔓 פתח עריכה' : '🔒 עריכת לו״ז';
      toggleBtn.className = 'bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl shadow-xs transition';
    }
    if (formBox) formBox.classList.add('hidden');
    if (listRegFilter) listRegFilter.classList.toggle('hidden', !(editMode === 'teacher' && isScheduleAuthorized));
  }
}

function populateUsListRegionFilter() {
  const sel = document.getElementById('usListRegionFilter');
  if (!sel) return;
  const prev = sel.value || 'ALL';
  const regions = getAllRegions();
  sel.innerHTML = `<option value="ALL">🌍 כל האזורים (${regions.length})</option>` +
    regions.map(r => `<option value="${escapeAttr(r)}">🗺️ ${escapeHtml(r)}</option>`).join('');
  sel.value = (prev === 'ALL' || regions.includes(prev)) ? prev : 'ALL';
}

function syncUsPlanDateLimitsUi() {
  const maxDays = (window.BillingEngine && window.BillingEngine.getScheduleDaysLimit)
    ? window.BillingEngine.getScheduleDaysLimit()
    : Infinity;
  const maxIso = (window.BillingEngine && window.BillingEngine.getMaxScheduleIsoDate)
    ? window.BillingEngine.getMaxScheduleIsoDate()
    : '';
  const inp = document.getElementById('usDateInput');
  if (inp) {
    if (maxIso) inp.max = maxIso;
    else inp.removeAttribute('max');
    if (maxIso && inp.value && inp.value > maxIso) {
      inp.value = getIsoDateWithOffset(0);
    }
  }

  document.querySelectorAll('.us-qdate-btn').forEach(btn => {
    const m = (btn.getAttribute('onclick') || '').match(/setUsQuickDateOffset\((\d+)\)/);
    if (!m) return;
    const offset = parseInt(m[1], 10);
    const locked = isFinite(maxDays) && offset >= maxDays;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent.trim();
    btn.textContent = locked ? `🔒 ${btn.dataset.origLabel}` : btn.dataset.origLabel;
    btn.className = locked
      ? 'us-qdate-btn bg-slate-100 hover:bg-amber-50 border border-slate-300 text-slate-500 text-[11px] font-bold px-2.5 py-1 rounded-lg transition'
      : 'us-qdate-btn bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-950 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition';
  });

  const bar = document.getElementById('usSchedulePlanLimitBar');
  if (bar) {
    const en = isEnUi();
    if (!isFinite(maxDays)) {
      bar.classList.add('hidden');
    } else {
      const limitText = (window.BillingEngine && window.BillingEngine.formatScheduleLimitLabel)
        ? window.BillingEngine.formatScheduleLimitLabel(maxDays, en)
        : (en ? `${maxDays} day(s)` : `${maxDays} ימים`);
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <div class="bg-amber-50/90 border border-amber-300 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span class="font-bold text-amber-950">📅 ${en ? `Plan schedule window: <b>${escapeHtml(limitText)}</b>` : `טווח תכנון לו״ז בחבילה שלך: <b>${escapeHtml(limitText)}</b>`}</span>
          ${isManagerMode() ? `<button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-2.5 py-1 rounded-lg transition">👑 ${en ? 'Expand Window' : 'הרחב טווח ימים'}</button>` : ''}
        </div>
      `;
    }
  }
}

function setUsQuickDateOffset(daysOffset) {
  const targetIso = getIsoDateWithOffset(daysOffset);
  if (window.BillingEngine && window.BillingEngine.canScheduleDate && !window.BillingEngine.canScheduleDate(targetIso, true)) {
    return;
  }
  const inp = document.getElementById('usDateInput');
  if (inp) inp.value = targetIso;
}

function initUpcomingScheduleFormDefaults() {
  editingScheduleItemId = null;
  usDraftTicketIds = new Set();
  usAutoTicketUserTouched = false;
  usAutoTicketCatTouched = false;
  usAutoTicketPrioTouched = false;

  const titleEl = document.getElementById('usFormTitle');
  const submitBtn = document.getElementById('usSubmitBtn');
  const cancelBtn = document.getElementById('usCancelEditBtn');
  if (titleEl) titleEl.textContent = '➕ הוספת עבודה ללו״ז לימים הקרובים';
  if (submitBtn) {
    submitBtn.textContent = hasCloudBackend()
      ? (isEnUi() ? '✅ Save to Schedule & Sync' : '✅ שמור בלו״ז וסנכרן לענן')
      : (isEnUi() ? '✅ Save to Schedule (On Device)' : '✅ שמור בלו״ז (במכשיר)');
  }
  if (cancelBtn) cancelBtn.classList.add('hidden');

  const dateInp = document.getElementById('usDateInput');
  if (dateInp && !dateInp.value) dateInp.value = getIsoDateWithOffset(0);

  const regions = getAllRegions();
  const regSel = document.getElementById('usRegionSelect');
  if (regSel) {
    const defaultReg = (homeRegion && regions.includes(homeRegion)) ? homeRegion : (regions[0] || (regionsList[0] || getDefaultRegionName()));
    regSel.innerHTML = buildRegionSelectOptionsHtml(regions, false);
    regSel.value = defaultReg;
  }

  const searchInp = document.getElementById('usGardenSearch');
  if (searchInp) searchInp.value = '';
  const timeInp = document.getElementById('usTimeSlotInput');
  if (timeInp) timeInp.value = '';
  const notesInp = document.getElementById('usNotesInput');
  if (notesInp) notesInp.value = '';
  const autoCb = document.getElementById('usAutoOpenTicketCheckbox');
  if (autoCb) autoCb.checked = false;

  populateUsFormGardens();
  populateUsFormAssignees();
  renderUsFormTicketsPicker();
  syncUsAutoTicketBoxUi();
  syncUsPlanDateLimitsUi();
}

function resetUpcomingScheduleForm() {
  initUpcomingScheduleFormDefaults();
  setUsQuickDateOffset(0);
}

function onUsFormRegionChange() {
  const regSel = document.getElementById('usRegionSelect');
  if (handleRegionSelectUpgradeGuard(regSel, homeRegion || regionsList[0] || getDefaultRegionName())) return;
  const searchInp = document.getElementById('usGardenSearch');
  if (searchInp) searchInp.value = '';
  usDraftTicketIds = new Set();
  usAutoTicketUserTouched = false;
  populateUsFormGardens();
  populateUsFormAssignees();
  renderUsFormTicketsPicker();
  syncUsAutoTicketBoxUi();
}

function parseUsTownSelectValue(val) {
  const s = String(val || '').trim();
  return s.startsWith('town:') ? s.slice(5).trim() : '';
}

function populateUsFormGardens(preferredGardenId = '', preferredTown = '') {
  const sel = document.getElementById('usGardenSelect');
  if (!sel) return;
  const regVal = document.getElementById('usRegionSelect')?.value || '';
  const q = (document.getElementById('usGardenSearch')?.value || '').trim();
  const prevVal = preferredGardenId || (preferredTown ? `town:${preferredTown}` : sel.value);
  const en = isEnUi();

  const allSearchable = getAllSearchableGardens();
  let list = regVal ? allSearchable.filter(g => g.region === regVal) : allSearchable.slice();
  if (q) {
    const matchFn = (g) => matchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''}`, q);
    const inReg = list.filter(matchFn);
    list = inReg.length ? inReg : allSearchable.filter(matchFn);
  }
  list = list.slice().sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  const townCounts = new Map();
  list.forEach(g => {
    const t = String(g.town || '').trim();
    if (!t || t === 'כללי' || t === 'ללא יישוב') return;
    townCounts.set(t, (townCounts.get(t) || 0) + 1);
  });
  let townsList = Array.from(townCounts.keys()).sort((a, b) => a.localeCompare(b, 'he'));
  if (q) {
    const matchingTowns = townsList.filter(t => matchesSmartSearch(t, q));
    if (matchingTowns.length) townsList = matchingTowns;
  }

  let html = `<option value="">${en ? '-- General Regional Work (No Specific Site) --' : '-- עבודה כללית באזור (ללא מוסד ספציפי) --'}</option>`;
  if (townsList.length) {
    const townGroupLbl = en ? '🏘️ Entire City / Town (No Specific Site)' : '🏘️ יישוב שלם (ללא מוסד ספציפי)';
    html += `<optgroup label="${escapeAttr(townGroupLbl)}">` +
      townsList.map(t => {
        const cnt = townCounts.get(t) || 0;
        const lbl = en ? `🏘️ City: ${t} (${cnt} sites)` : `🏘️ יישוב: ${t} (${cnt} אתרים)`;
        return `<option value="${escapeAttr('town:' + t)}">${escapeHtml(lbl)}</option>`;
      }).join('') +
      `</optgroup>`;
  }
  if (list.length) {
    const siteGroupLbl = en ? '📍 Specific Sites / Buildings' : '📍 מוסדות / אתרים ספציפיים';
    html += `<optgroup label="${escapeAttr(siteGroupLbl)}">` +
      list.map(g => `<option value="${escapeAttr(g.id)}">${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))}${g.region && g.region !== regVal ? ' [' + escapeHtml(g.region) + ']' : ''}</option>`).join('') +
      `</optgroup>`;
  }
  sel.innerHTML = html;

  if (preferredGardenId && list.some(g => g.id === preferredGardenId)) {
    sel.value = preferredGardenId;
  } else if (preferredTown && townsList.includes(preferredTown)) {
    sel.value = `town:${preferredTown}`;
  } else if (q) {
    const qNorm = normalizeSearchText(q);
    const exactTown = townsList.find(t => normalizeSearchText(t) === qNorm);
    const titleMatched = list.some(g => matchesSmartSearch(gardenDisplayTitle(g), q));
    if (exactTown || (townsList.length === 1 && !titleMatched)) {
      sel.value = `town:${exactTown || townsList[0]}`;
    } else if (list.length > 0) {
      sel.value = list[0].id;
    } else {
      sel.value = '';
    }
    renderUsFormTicketsPicker();
    syncUsAutoTicketBoxUi();
    return;
  } else if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  } else {
    sel.value = '';
  }
}

function populateUsFormAssignees(preferredAssignee = '') {
  const sel = document.getElementById('usAssigneeSelect');
  if (!sel) return;
  const regVal = document.getElementById('usRegionSelect')?.value || '';
  const prevVal = preferredAssignee !== '' ? preferredAssignee : sel.value;

  const regionalMgrs = regVal ? areaManagersList.filter(m => m.region === regVal) : [];
  const regionalTeam = [];
  const seen = new Set();
  regionalMgrs.forEach(m => {
    if (m.name && !seen.has(m.name)) { seen.add(m.name); regionalTeam.push(m.name); }
    (m.staff || []).forEach(s => { if (s && !seen.has(s)) { seen.add(s); regionalTeam.push(s); } });
  });
  const others = getAllAssignablePersonnel().filter(n => !seen.has(n));

  let html = `<option value="">👥 כל צוות האזור (${escapeHtml(regVal || 'כללי')})</option>`;
  if (regionalTeam.length) {
    html += `<optgroup label="צוות אזור ${escapeAttr(regVal)}">` +
      regionalTeam.map(n => `<option value="${escapeAttr(n)}">👷 ${escapeHtml(n)}</option>`).join('') +
      `</optgroup>`;
  }
  if (others.length) {
    html += `<optgroup label="אנשי צוות נוספים">` +
      others.map(n => `<option value="${escapeAttr(n)}">👷 ${escapeHtml(n)}</option>`).join('') +
      `</optgroup>`;
  }
  sel.innerHTML = html;
  if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  } else {
    sel.value = '';
  }
}

function onUsFormGardenChange() {
  const rawVal = document.getElementById('usGardenSelect')?.value || '';
  const selectedTown = parseUsTownSelectValue(rawVal);
  const gId = selectedTown ? '' : rawVal;
  if (gId) {
    const g = getAllSearchableGardens().find(x => x.id === gId);
    const regSel = document.getElementById('usRegionSelect');
    if (g && g.region && regSel && regSel.value !== g.region && Array.from(regSel.options).some(o => o.value === g.region)) {
      regSel.value = g.region;
      populateUsFormAssignees();
    }
  } else if (selectedTown) {
    const sample = getAllSearchableGardens().find(x => String(x.town || '').trim() === selectedTown && x.region);
    const regSel = document.getElementById('usRegionSelect');
    if (sample && regSel && regSel.value !== sample.region && Array.from(regSel.options).some(o => o.value === sample.region)) {
      regSel.value = sample.region;
      populateUsFormAssignees();
    }
  }
  if (!editingScheduleItemId) {
    usDraftTicketIds = new Set();
    usAutoTicketUserTouched = false;
  }
  renderUsFormTicketsPicker();
  syncUsAutoTicketBoxUi();
}

function toggleUsDraftTicket(ticketId) {
  if (usDraftTicketIds.has(ticketId)) usDraftTicketIds.delete(ticketId);
  else usDraftTicketIds.add(ticketId);
  renderUsFormTicketsPicker();
  syncUsAutoTicketBoxUi();
}

function guessScheduleTicketCategory(text) {
  const cats = getActiveTemplateCategories();
  const guessed = guessShoppingCategoryFromText(text);
  if (guessed && cats.includes(guessed)) return guessed;
  return cats.includes('כללי') ? 'כללי' : (cats[0] || 'כללי');
}

function guessScheduleTicketPriority(text) {
  const lower = String(text || '').toLowerCase();
  if (['דחוף', 'דחופה', 'בהול', 'סכנה', 'הצפה', 'אין מים', 'אין חשמל', 'קצר', 'שער פתוח', 'לא ננעל'].some(w => lower.includes(w))) {
    return 'דחופה';
  }
  if (['גבוהה', 'חשוב', 'בהקדם', 'תקוע'].some(w => lower.includes(w))) {
    return 'גבוהה';
  }
  return 'רגילה';
}

function onUsNotesInputChange() {
  syncUsAutoTicketBoxUi();
}

function onUsAutoTicketCheckboxChange() {
  usAutoTicketUserTouched = true;
  syncUsAutoTicketBoxUi();
}

function applyUsDetectedGarden(gardenId) {
  const g = getAllSearchableGardens().find(x => x.id === gardenId);
  if (!g) return;
  const regSel = document.getElementById('usRegionSelect');
  if (g.region && regSel && Array.from(regSel.options).some(o => o.value === g.region)) {
    regSel.value = g.region;
    populateUsFormAssignees();
  }
  const searchInp = document.getElementById('usGardenSearch');
  if (searchInp) searchInp.value = '';
  populateUsFormGardens(g.id);
  onUsFormGardenChange();
}

function syncUsAutoTicketBoxUi() {
  const box = document.getElementById('usAutoTicketBox');
  const existingBanner = document.getElementById('usExistingAutoTicketBanner');
  const cbLabel = document.getElementById('usAutoOpenTicketLabel');
  const cb = document.getElementById('usAutoOpenTicketCheckbox');
  const hint = document.getElementById('usAutoTicketHint');
  const dupHint = document.getElementById('usAutoTicketDupHint');
  const fieldsRow = document.getElementById('usAutoTicketFieldsRow');
  const catSel = document.getElementById('usAutoTicketCategory');
  const prioSel = document.getElementById('usAutoTicketPriority');
  const detectedBox = document.getElementById('usDetectedGardenHint');
  if (!box || !cb) return;

  const rawUsSelVal = (document.getElementById('usGardenSelect')?.value || '').trim();
  const gId = parseUsTownSelectValue(rawUsSelVal) ? '' : rawUsSelVal;
  const notesVal = (document.getElementById('usNotesInput')?.value || '').trim();
  const existingItem = editingScheduleItemId ? upcomingSchedule.find(x => x.id === editingScheduleItemId) : null;
  const linkedAutoTk = (existingItem && existingItem.autoCreatedTicketId)
    ? tickets.find(x => String(x.id) === String(existingItem.autoCreatedTicketId))
    : null;

  // If no institution selected yet, offer 1-tap detection if user wrote a garden name inside notes
  if (!gId) {
    box.classList.add('hidden');
    if (detectedBox) {
      const detectedG = notesVal ? matchInstitutionInShoppingLine(notesVal) : null;
      if (detectedG) {
        detectedBox.innerHTML = `
          <button type="button" onclick="applyUsDetectedGarden('${escapeAttr(detectedG.id)}')" class="w-full text-right bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 rounded-xl px-3 py-2 text-[11px] font-extrabold flex items-center justify-between gap-2 transition">
            <span>💡 זוהה מוסד בטקסט: <b>${escapeHtml(gardenNameWithAddressText(detectedG))}</b></span>
            <span class="shrink-0 bg-amber-400 text-slate-950 px-2 py-0.5 rounded-lg">בחר ופתח קריאה ◀</span>
          </button>
        `;
        detectedBox.classList.remove('hidden');
      } else {
        detectedBox.classList.add('hidden');
        detectedBox.innerHTML = '';
      }
    }
    return;
  }

  if (detectedBox) {
    detectedBox.classList.add('hidden');
    detectedBox.innerHTML = '';
  }

  box.classList.remove('hidden');

  // Editing an item that ALREADY auto-created a ticket -> show linked banner & avoid duplicate creation
  if (linkedAutoTk) {
    if (existingBanner) {
      existingBanner.innerHTML = `🔗 משויכת לקריאה <b>${escapeHtml(linkedAutoTk.id)}</b> (״${escapeHtml(linkedAutoTk.title)}״) — שמירת השינויים תעדכן את הקריאה הקיימת ולא תפתח קריאה כפולה.`;
      existingBanner.classList.remove('hidden');
    }
    if (cbLabel) cbLabel.classList.add('hidden');
    if (dupHint) dupHint.classList.add('hidden');
    if (fieldsRow) fieldsRow.classList.remove('hidden');
    if (catSel && !usAutoTicketCatTouched && linkedAutoTk.category) catSel.value = linkedAutoTk.category;
    if (prioSel && !usAutoTicketPrioTouched && linkedAutoTk.priority) prioSel.value = linkedAutoTk.priority;
    return;
  }

  if (existingBanner) existingBanner.classList.add('hidden');
  if (cbLabel) cbLabel.classList.remove('hidden');

  // Default OFF so adding a site/garden to the schedule does not automatically open a ticket unless explicitly checked
  if (!usAutoTicketUserTouched) {
    cb.checked = false;
  }

  if (fieldsRow) fieldsRow.classList.toggle('hidden', !cb.checked);

  if (notesVal) {
    if (catSel && !usAutoTicketCatTouched) {
      catSel.value = guessScheduleTicketCategory(notesVal);
    }
    if (prioSel && !usAutoTicketPrioTouched) {
      prioSel.value = guessScheduleTicketPriority(notesVal);
    }
  }

  if (hint) {
    if (cb.checked) {
      hint.textContent = usDraftTicketIds.size > 0
        ? '✨ בנוסף לקריאות שסומנו למעלה, תיפתח גם קריאה חדשה עבור הפירוט ותקושר ללו״ז.'
        : '✨ בשמירה תיפתח קריאה חדשה למוסד שנבחר ותקושר ללו״ז (סימון ״בוצע״ יסגור את שתיהן יחד).';
    } else {
      hint.textContent = usDraftTicketIds.size > 0
        ? 'ℹ️ נבחרו כבר קריאות קיימות — סמן V כאן רק אם ברצונך לפתוח בנוסף קריאה חדשה.'
        : 'לא תיפתח קריאה במאגר — יישמר בלו״ז בלבד (סמן V רק אם תרצה לפתוח גם קריאה חדשה).';
    }
  }

  // Warn if a similar open ticket already exists at this institution
  if (dupHint) {
    if (cb.checked && notesVal.length >= 2) {
      const gObj = getAllSearchableGardens().find(x => x.id === gId);
      const openAtGarden = gObj ? getActiveTicketsForGardenObj(gObj) : [];
      const similar = openAtGarden.find(t =>
        !usDraftTicketIds.has(t.id) &&
        (matchesSmartSearch(t.title || '', notesVal) || matchesSmartSearch(notesVal, t.title || ''))
      );
      if (similar) {
        dupHint.innerHTML = `⚠️ כבר יש קריאה פתוחה דומה במוסד זה: <b>״${escapeHtml(similar.title)}״</b> (${escapeHtml(similar.id)}) — מומלץ לסמן אותה למעלה במקום לפתוח כפולה.`;
        dupHint.classList.remove('hidden');
      } else {
        dupHint.classList.add('hidden');
      }
    } else {
      dupHint.classList.add('hidden');
    }
  }
}

function renderUsFormTicketsPicker() {
  const wrap = document.getElementById('usTicketsPickerWrap');
  const listEl = document.getElementById('usTicketsPickerList');
  const countEl = document.getElementById('usTicketsPickerCount');
  const rawPickerVal = (document.getElementById('usGardenSelect')?.value || '').trim();
  const gId = parseUsTownSelectValue(rawPickerVal) ? '' : rawPickerVal;
  if (!wrap || !listEl) return;

  if (!gId) {
    wrap.classList.add('hidden');
    return;
  }

  const gObj = getAllSearchableGardens().find(x => x.id === gId);
  const openAtGarden = gObj
    ? sortTicketsByMode(tickets.filter(t => {
        if (t.status === 'טופלה' && !usDraftTicketIds.has(t.id)) return false;
        const ctx = resolveTicketContext(t);
        if (ctx.garden && gObj.id && !String(gObj.id).startsWith('tk:')) return ctx.garden.id === gObj.id;
        return ctx.displayName === gardenDisplayTitle(gObj) || t.kindergarten === gardenTicketKey(gObj);
      }), 'priority_desc')
    : [];

  if (!openAtGarden.length) {
    wrap.classList.remove('hidden');
    if (countEl) countEl.textContent = '0 פתוחות';
    listEl.innerHTML = `<div class="text-[11px] font-semibold text-slate-400 bg-slate-50 rounded-lg px-2.5 py-1.5">אין כרגע קריאות פתוחות במוסד זה — ניתן לשמור בלו״ז כביקור/עבודה כללית במוסד.</div>`;
    return;
  }

  wrap.classList.remove('hidden');
  if (countEl) countEl.textContent = `${usDraftTicketIds.size} נבחרו מתוך ${openAtGarden.length}`;

  listEl.innerHTML = openAtGarden.map(t => {
    const checked = usDraftTicketIds.has(t.id);
    return `
      <label class="flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition ${checked ? 'bg-teal-50 border-teal-500' : 'bg-slate-50 border-slate-200 hover:border-teal-300'}">
        <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleUsDraftTicket('${escapeAttr(t.id)}')" class="mt-0.5 w-4 h-4 accent-teal-700 shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[10px] font-extrabold text-teal-800 bg-white border border-teal-200 px-1.5 py-0.2 rounded">${escapeHtml(t.id)}</span>
            ${priorityBadge(t.priority)}
            <span class="text-[10px] font-bold text-slate-500">${escapeHtml(t.status)}</span>
          </div>
          <div class="text-xs font-extrabold text-slate-900 mt-0.5">${escapeHtml(t.title)}</div>
        </div>
      </label>
    `;
  }).join('');
}

async function submitUpcomingScheduleItem(e) {
  e.preventDefault();
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!scheduleEditUnlocked) {
    openSchedulePinModal();
    return;
  }

  const dateVal = (document.getElementById('usDateInput')?.value || '').trim();
  const regionVal = (document.getElementById('usRegionSelect')?.value || '').trim();
  const rawSelectVal = (document.getElementById('usGardenSelect')?.value || '').trim();
  const selectedTownFromDropdown = parseUsTownSelectValue(rawSelectVal);
  const gardenId = selectedTownFromDropdown ? '' : rawSelectVal;
  const searchTownVal = (document.getElementById('usGardenSearch')?.value || '').trim();
  const assigneeVal = (document.getElementById('usAssigneeSelect')?.value || '').trim();
  const timeSlotVal = (document.getElementById('usTimeSlotInput')?.value || '').trim();
  const notesVal = (document.getElementById('usNotesInput')?.value || '').trim();
  const autoOpenChecked = Boolean(document.getElementById('usAutoOpenTicketCheckbox')?.checked);

  if (!dateVal || !regionVal) {
    alert('נא לבחור תאריך ואזור.');
    return;
  }
  if (window.BillingEngine && window.BillingEngine.canScheduleDate && !window.BillingEngine.canScheduleDate(dateVal, true)) {
    return;
  }

  const gObj = gardenId ? getAllSearchableGardens().find(x => x.id === gardenId) : null;
  const freeTownVal = selectedTownFromDropdown || (!gObj ? searchTownVal : '');
  const selectedIds = Array.from(usDraftTicketIds);

  if (!gObj && !freeTownVal && !selectedIds.length && !notesVal) {
    alert('נא לבחור יישוב, מוסד, קריאה או להזין פירוט עבודה.');
    document.getElementById('usNotesInput')?.focus();
    return;
  }

  const isEditing = Boolean(editingScheduleItemId);
  const existingItem = isEditing ? upcomingSchedule.find(x => x.id === editingScheduleItemId) : null;
  const existingAutoTkIdx = (existingItem && existingItem.autoCreatedTicketId)
    ? tickets.findIndex(x => String(x.id) === String(existingItem.autoCreatedTicketId))
    : -1;

  const shouldCreateNewAutoTicket = Boolean(gObj && existingAutoTkIdx < 0 && autoOpenChecked);
  if (shouldCreateNewAutoTicket && !notesVal) {
    alert('נא להזין פירוט עבודה (לדוגמה: מפוח) כדי לפתוח קריאה ברורה במאגר — או הסר את הסימון מ״פתח אוטומטית קריאה״.');
    document.getElementById('usNotesInput')?.focus();
    return;
  }

  await flushPreviousUndoIfPending();
  const labelTarget = gObj ? gardenDisplayTitle(gObj) : (freeTownVal ? `יישוב ${freeTownVal}` : (notesVal || regionVal));
  let actionLabel = isEditing
    ? `עודכן בלו״ז: ${labelTarget}`
    : `נוסף ללו״ז (${formatHebrewScheduleDayHeader(dateVal)}): ${labelTarget}`;
  const snap = cloneStateSnapshot(actionLabel);

  const nowIso = new Date().toISOString();
  const resolvedRegion = (gObj && gObj.region) || regionVal;
  const resolvedGardenKey = gObj
    ? (gObj._fromTicket && gObj._rawKindergarten && !gObj.address ? gObj._rawKindergarten : gardenTicketKey(gObj))
    : '';
  const resolvedTown = (gObj && gObj.town) || freeTownVal || 'כללי';

  const ticketTitles = {};
  selectedIds.forEach(tid => {
    const tk = tickets.find(x => x.id === tid);
    if (tk) ticketTitles[tid] = tk.title;
  });

  let autoCreatedTicketId = (existingItem && existingItem.autoCreatedTicketId) ? existingItem.autoCreatedTicketId : '';
  let newlyCreatedUrgentTicket = null;

  if (existingAutoTkIdx >= 0) {
    // Update the already-linked auto-created ticket instead of opening a duplicate!
    const prevTk = tickets[existingAutoTkIdx];
    const chosenCat = document.getElementById('usAutoTicketCategory')?.value || prevTk.category || 'כללי';
    const chosenPrio = document.getElementById('usAutoTicketPriority')?.value || prevTk.priority || 'רגילה';
    const updatedTk = {
      ...prevTk,
      title: notesVal || prevTk.title,
      category: chosenCat,
      priority: chosenPrio,
      assigned_to: assigneeVal || prevTk.assigned_to || getRegionalAssignee(resolvedRegion),
      kindergarten: gObj ? resolvedGardenKey : prevTk.kindergarten,
      town: gObj ? resolvedTown : prevTk.town
    };
    tickets[existingAutoTkIdx] = updatedTk;
    invalidatePerfCaches();
    enqueueOfflineOp({ type: 'upsert_ticket', key: updatedTk.id, payload: ticketToDbPayload(updatedTk) });
    if (!selectedIds.includes(updatedTk.id)) selectedIds.push(updatedTk.id);
    ticketTitles[updatedTk.id] = updatedTk.title;
    actionLabel += ` (עודכנה קריאה ${updatedTk.id})`;
  } else if (shouldCreateNewAutoTicket) {
    // Automatically open a new ticket in the main tickets repository and link it to this schedule item
    const chosenCat = document.getElementById('usAutoTicketCategory')?.value || guessScheduleTicketCategory(notesVal);
    const chosenPrio = document.getElementById('usAutoTicketPriority')?.value || guessScheduleTicketPriority(notesVal);
    const ticketAssignee = assigneeVal || getRegionalAssignee(resolvedRegion);
    const newTk = {
      id: generateUniqueTicketId(),
      town: resolvedTown,
      kindergarten: resolvedGardenKey,
      category: chosenCat,
      title: notesVal,
      description: `נפתח אוטומטית מהלו״ז (${formatHebrewScheduleDayHeader(dateVal)}${timeSlotVal ? ' • ' + timeSlotVal : ''})`,
      priority: chosenPrio,
      status: 'פתוחה',
      assigned_to: ticketAssignee,
      materials: [],
      photo_before: '',
      photo_after: '',
      notes: '',
      created_at: nowIso
    };
    tickets.unshift(newTk);
    invalidatePerfCaches();
    enqueueOfflineOp({ type: 'upsert_ticket', key: newTk.id, payload: ticketToDbPayload(newTk) });
    selectedIds.push(newTk.id);
    ticketTitles[newTk.id] = newTk.title;
    autoCreatedTicketId = newTk.id;
    actionLabel += ` + נפתחה קריאה ${newTk.id}`;
    if (newTk.priority === 'דחופה') {
      newlyCreatedUrgentTicket = newTk;
    }
  }

  const newItem = normalizeUpcomingScheduleItem({
    id: existingItem ? existingItem.id : makeId('us'),
    date: dateVal,
    region: resolvedRegion,
    gardenId: gObj ? gObj.id : '',
    gardenName: gObj ? gardenDisplayTitle(gObj) : '',
    town: gObj ? (gObj.town || '') : freeTownVal,
    address: gObj ? (gObj.address || '') : '',
    ticketIds: selectedIds,
    ticketTitles: { ...(existingItem ? existingItem.ticketTitles : {}), ...ticketTitles },
    autoCreatedTicketId,
    assignedTo: assigneeVal,
    timeSlot: timeSlotVal,
    notes: notesVal,
    done: existingItem ? Boolean(existingItem.done) : false,
    created_at: existingItem ? existingItem.created_at : nowIso,
    updated_at: nowIso
  });

  if (existingItem) {
    upcomingSchedule = upcomingSchedule.map(x => x.id === existingItem.id ? newItem : x);
  } else {
    upcomingSchedule.push(newItem);
  }

  resetUpcomingScheduleForm();
  await persistUpcomingScheduleState(snap, `📅 ${actionLabel}`);
  if (newlyCreatedUrgentTicket) {
    dispatchUrgentTicketAlert(newlyCreatedUrgentTicket, { fromLocalSave: true });
  }
}

function startEditUpcomingScheduleItem(itemId) {
  if (!scheduleEditUnlocked) {
    openSchedulePinModal(() => startEditUpcomingScheduleItem(itemId));
    return;
  }
  const item = upcomingSchedule.find(x => x.id === itemId);
  if (!item) return;

  editingScheduleItemId = item.id;
  usDraftTicketIds = new Set(Array.isArray(item.ticketIds) ? item.ticketIds : []);
  usAutoTicketUserTouched = false;
  usAutoTicketCatTouched = false;
  usAutoTicketPrioTouched = false;

  const titleEl = document.getElementById('usFormTitle');
  const submitBtn = document.getElementById('usSubmitBtn');
  const cancelBtn = document.getElementById('usCancelEditBtn');
  if (titleEl) titleEl.textContent = '✏️ עריכת פריט קיים בלו״ז';
  if (submitBtn) submitBtn.textContent = '💾 שמור שינויים בלו״ז';
  if (cancelBtn) cancelBtn.classList.remove('hidden');

  const dateInp = document.getElementById('usDateInput');
  if (dateInp) dateInp.value = item.date;
  const regSel = document.getElementById('usRegionSelect');
  if (regSel && item.region && Array.from(regSel.options).some(o => o.value === item.region)) {
    regSel.value = item.region;
  }
  const editTown = (!item.gardenId && item.town) ? item.town : '';
  const searchInp = document.getElementById('usGardenSearch');
  if (searchInp) searchInp.value = '';
  populateUsFormGardens(item.gardenId || '', editTown);
  const gSel = document.getElementById('usGardenSelect');
  if (editTown && gSel && !gSel.value && searchInp) {
    searchInp.value = editTown;
  }
  populateUsFormAssignees(item.assignedTo || '');
  renderUsFormTicketsPicker();

  const timeInp = document.getElementById('usTimeSlotInput');
  if (timeInp) timeInp.value = item.timeSlot || '';
  const notesInp = document.getElementById('usNotesInput');
  if (notesInp) notesInp.value = item.notes || '';

  syncUsAutoTicketBoxUi();
  document.getElementById('usEditFormBox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function toggleUpcomingScheduleItemDone(itemId) {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const idx = upcomingSchedule.findIndex(x => x.id === itemId);
  if (idx < 0) return;
  await flushPreviousUndoIfPending();
  const it = upcomingSchedule[idx];
  const nextDone = !it.done;
  const titleTxt = it.gardenName || (it.town ? `יישוב ${it.town}` : '') || it.notes || it.region;
  let label = nextDone ? `סומן כבוצע בלו״ז: ${titleTxt}` : `הוחזר לפעיל בלו״ז: ${titleTxt}`;
  const snap = cloneStateSnapshot(label);

  // Two-way sync: marking schedule item done closes its linked ticket(s); unmarking reopens them
  const linkedIds = Array.from(new Set([
    ...(Array.isArray(it.ticketIds) ? it.ticketIds : []),
    ...(it.autoCreatedTicketId ? [it.autoCreatedTicketId] : [])
  ].filter(Boolean)));

  let closedTicketsCount = 0;
  let reopenedTicketsCount = 0;

  linkedIds.forEach(tid => {
    const tIdx = tickets.findIndex(x => String(x.id) === String(tid));
    if (tIdx < 0) return;
    const tk = tickets[tIdx];
    if (nextDone && tk.status !== 'טופלה') {
      const updatedTk = { ...tk, status: 'טופלה' };
      tickets[tIdx] = updatedTk;
      recordTicketClosedMeta(updatedTk.id, getCurrentActorLabel(updatedTk));
      archiveClosedCount++;
      enqueueOfflineOp({ type: 'upsert_ticket', key: updatedTk.id, payload: ticketToDbPayload(updatedTk) });
      closedTicketsCount++;
    } else if (!nextDone && tk.status === 'טופלה') {
      const updatedTk = { ...tk, status: 'פתוחה' };
      tickets[tIdx] = updatedTk;
      clearTicketClosedMeta(updatedTk.id);
      if (archiveClosedCount > 0) archiveClosedCount--;
      enqueueOfflineOp({ type: 'upsert_ticket', key: updatedTk.id, payload: ticketToDbPayload(updatedTk) });
      reopenedTicketsCount++;
    }
  });

  if (closedTicketsCount > 0) {
    invalidatePerfCaches();
    label += closedTicketsCount === 1 ? ' (+ נסגרה הקריאה)' : ` (+ נסגרו ${closedTicketsCount} קריאות)`;
  } else if (reopenedTicketsCount > 0) {
    invalidatePerfCaches();
    label += reopenedTicketsCount === 1 ? ' (+ נפתחה הקריאה מחדש)' : ` (+ נפתחו ${reopenedTicketsCount} קריאות מחדש)`;
  }

  upcomingSchedule[idx] = { ...it, done: nextDone, updated_at: new Date().toISOString() };
  await persistUpcomingScheduleState(snap, label);
}

// Two-way sync: closing/reopening a ticket automatically updates any linked schedule item(s)
function syncUpcomingScheduleForTicketStatus(ticketObj, prevStatus = '') {
  if (!ticketObj || !ticketObj.id || !Array.isArray(upcomingSchedule) || !upcomingSchedule.length) return false;
  const tid = String(ticketObj.id);
  let scheduleChanged = false;
  const nowIso = new Date().toISOString();

  upcomingSchedule = upcomingSchedule.map(it => {
    const linkedIds = Array.from(new Set([
      ...(Array.isArray(it.ticketIds) ? it.ticketIds : []),
      ...(it.autoCreatedTicketId ? [it.autoCreatedTicketId] : [])
    ].map(x => String(x || '')).filter(Boolean)));

    if (!linkedIds.includes(tid)) return it;

    let itemDirty = false;
    const nextTitles = { ...(it.ticketTitles || {}) };
    if (ticketObj.title && nextTitles[tid] !== ticketObj.title) {
      nextTitles[tid] = ticketObj.title;
      itemDirty = true;
    }

    let nextDone = Boolean(it.done);
    if (ticketObj.status === 'טופלה') {
      const allLinkedClosed = linkedIds.every(id => {
        if (id === tid) return true;
        const other = tickets.find(x => String(x.id) === id);
        return !other || other.status === 'טופלה';
      });
      if (allLinkedClosed && !nextDone) {
        nextDone = true;
        itemDirty = true;
      }
    } else if (prevStatus === 'טופלה' && ticketObj.status !== 'טופלה') {
      if (nextDone) {
        nextDone = false;
        itemDirty = true;
      }
    }

    if (!itemDirty) return it;
    scheduleChanged = true;
    return {
      ...it,
      done: nextDone,
      ticketTitles: nextTitles,
      updated_at: nowIso
    };
  });

  if (scheduleChanged) {
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'upcoming_schedule',
      payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso }]
    });
    updateUpcomingScheduleMenuUi();
    renderUpcomingScheduleTopBanner();
    const usModal = document.getElementById('upcomingScheduleModal');
    if (usModal && !usModal.classList.contains('hidden')) {
      renderUpcomingScheduleModalList();
    }
  }
  return scheduleChanged;
}

function isTicketInUpcomingSchedule(ticketId) {
  const tid = String(ticketId || '').trim();
  if (!tid || !Array.isArray(upcomingSchedule) || !upcomingSchedule.length) return 0;
  let count = 0;
  for (let i = 0; i < upcomingSchedule.length; i++) {
    const it = upcomingSchedule[i];
    if (!it) continue;
    const inIds = Array.isArray(it.ticketIds) && it.ticketIds.some(x => String(x || '').trim() === tid);
    const isAuto = String(it.autoCreatedTicketId || '').trim() === tid;
    if (inIds || isAuto) count++;
  }
  return count;
}

function removeDeletedTicketFromUpcomingSchedule(ticketId) {
  const tid = String(ticketId || '').trim();
  if (!tid || !Array.isArray(upcomingSchedule) || !upcomingSchedule.length) {
    return { changed: false, removedItems: 0, unlinkedItems: 0 };
  }

  let changed = false;
  let removedItems = 0;
  let unlinkedItems = 0;
  const nowIso = new Date().toISOString();
  const nextSchedule = [];

  for (let i = 0; i < upcomingSchedule.length; i++) {
    const it = upcomingSchedule[i];
    if (!it) continue;
    const curIds = Array.isArray(it.ticketIds) ? it.ticketIds.map(x => String(x || '').trim()).filter(Boolean) : [];
    const curAuto = String(it.autoCreatedTicketId || '').trim();
    const isLinked = curIds.includes(tid) || curAuto === tid;

    if (!isLinked) {
      nextSchedule.push(it);
      continue;
    }

    changed = true;
    const remainingIds = curIds.filter(id => id !== tid);
    const nextAuto = (curAuto === tid) ? '' : curAuto;
    if (usDraftTicketIds && typeof usDraftTicketIds.delete === 'function') {
      usDraftTicketIds.delete(tid);
    }

    // If no other tickets remain linked to this schedule entry, remove the entire schedule entry
    if (remainingIds.length === 0) {
      removedItems++;
      if (editingScheduleItemId === it.id && typeof resetUpcomingScheduleForm === 'function') {
        resetUpcomingScheduleForm();
      }
      continue;
    }

    // Otherwise keep the schedule entry for the remaining linked ticket(s)
    unlinkedItems++;
    const nextTitles = { ...(it.ticketTitles || {}) };
    delete nextTitles[tid];

    let nextDone = Boolean(it.done);
    if (!nextDone) {
      const allRemainingClosed = remainingIds.every(id => {
        const other = tickets.find(x => String(x.id) === id);
        return !other || other.status === 'טופלה';
      });
      if (allRemainingClosed) nextDone = true;
    }

    nextSchedule.push({
      ...it,
      ticketIds: remainingIds,
      ticketTitles: nextTitles,
      autoCreatedTicketId: nextAuto,
      done: nextDone,
      updated_at: nowIso
    });
  }

  if (changed) {
    upcomingSchedule = nextSchedule;
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'upcoming_schedule',
      payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso }]
    });
    updateUpcomingScheduleMenuUi();
    renderUpcomingScheduleTopBanner();
    const usModal = document.getElementById('upcomingScheduleModal');
    if (usModal && !usModal.classList.contains('hidden')) {
      renderUpcomingScheduleModalList();
    }
  }

  return { changed, removedItems, unlinkedItems };
}

async function deleteUpcomingScheduleItem(itemId) {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!scheduleEditUnlocked) {
    openSchedulePinModal(() => deleteUpcomingScheduleItem(itemId));
    return;
  }
  const it = upcomingSchedule.find(x => x.id === itemId);
  if (!it) return;
  const titleTxt = it.gardenName || (it.town ? `יישוב ${it.town}` : '') || it.notes || it.region;
  const hasLinked = (it.ticketIds && it.ticketIds.length > 0) || Boolean(it.autoCreatedTicketId);
  const confirmMsg = hasLinked
    ? `למחוק מהלו״ז את "${titleTxt}" (${formatHebrewScheduleDayHeader(it.date)})?\n(הקריאה המקושרת במאגר הקריאות תישאר שמורה)`
    : `למחוק מהלו״ז את "${titleTxt}" (${formatHebrewScheduleDayHeader(it.date)})?`;
  if (!confirm(confirmMsg)) return;

  await flushPreviousUndoIfPending();
  const snap = cloneStateSnapshot(`הוסר מהלו״ז: ${titleTxt}`);
  upcomingSchedule = upcomingSchedule.filter(x => x.id !== itemId);
  if (editingScheduleItemId === itemId) resetUpcomingScheduleForm();
  await persistUpcomingScheduleState(snap, `🗑️ הוסר מהלו״ז: ${titleTxt}`);
}

function openTicketFromUpcomingSchedule(ticketId) {
  if (!ticketId || editMode === 'teacher') return;
  const tk = tickets.find(x => String(x.id) === String(ticketId));
  if (!tk) {
    alert('הקריאה נמצאת בארכיון או שאינה טעונה כרגע — נסה לטעון ארכיון מהתפריט.');
    return;
  }
  closeUpcomingScheduleModal();
  if (typeof openWorkModal === 'function') {
    openWorkModal(tk.id);
  }
}

function getScheduleTownGardens(townName, regionName = '') {
  const tNorm = normalizeSearchText(townName || '');
  if (!tNorm) return [];
  const allSearchable = getAllSearchableGardens();
  let matched = allSearchable.filter(g => normalizeSearchText(g.town || '') === tNorm);
  if (regionName) {
    const inReg = matched.filter(g => g.region === regionName);
    if (inReg.length) matched = inReg;
  }
  return matched
    .map(g => {
      const activeTks = sortTicketsByMode(getActiveTicketsForGardenObj(g), 'priority_desc');
      const urgentCount = activeTks.filter(t => t.priority === 'דחופה').length;
      return { garden: g, title: gardenDisplayTitle(g), activeTickets: activeTks, urgentCount };
    })
    .sort((a, b) => {
      if (b.urgentCount !== a.urgentCount) return b.urgentCount - a.urgentCount;
      if (b.activeTickets.length !== a.activeTickets.length) return b.activeTickets.length - a.activeTickets.length;
      return a.title.localeCompare(b.title, 'he');
    });
}

function toggleScheduleItemExpand(itemId) {
  if (!itemId) return;
  if (expandedScheduleItemIds.has(itemId)) expandedScheduleItemIds.delete(itemId);
  else expandedScheduleItemIds.add(itemId);
  renderUpcomingScheduleTopBanner();
  const usModal = document.getElementById('upcomingScheduleModal');
  if (usModal && !usModal.classList.contains('hidden')) {
    renderUpcomingScheduleModalList();
  }
}

function toggleScheduleSubGardenExpand(subKey) {
  if (!subKey) return;
  if (expandedScheduleSubGardenKeys.has(subKey)) expandedScheduleSubGardenKeys.delete(subKey);
  else expandedScheduleSubGardenKeys.add(subKey);
  renderUpcomingScheduleTopBanner();
  const usModal = document.getElementById('upcomingScheduleModal');
  if (usModal && !usModal.classList.contains('hidden')) {
    renderUpcomingScheduleModalList();
  }
}

function openNewTicketFromUpcomingSchedule(gardenId, label, town, region) {
  closeUpcomingScheduleModal();
  if (typeof openNewTicketForGarden === 'function') {
    openNewTicketForGarden(gardenId, label, town, region);
  }
}

function buildScheduleItemCardHtml(item, options = {}) {
  const compact = Boolean(options.compact);
  const canEdit = Boolean(options.canEdit);
  const canOpenTicket = editMode !== 'teacher';
  const en = isEnUi();

  const realGardenObj = item.gardenId ? gardensList.find(g => g.id === item.gardenId) : null;
  const gObj = realGardenObj || (item.gardenId ? getAllSearchableGardens().find(g => g.id === item.gardenId) : null);
  const instTitle = gObj ? gardenDisplayTitle(gObj) : (item.gardenName || '');
  const nav = (gObj || instTitle || item.town) ? buildNavigationInfo(gObj, instTitle, (gObj && gObj.town) || item.town) : null;
  const inRoute = (realGardenObj && realGardenObj.id) ? isGardenInDailyRoute(realGardenObj.id) : false;
  const canDailyRoute = (!window.BillingEngine || window.BillingEngine.hasFeature('daily_route'));

  const isTownOnlyItem = !instTitle && Boolean(item.town);
  const isItemExpanded = expandedScheduleItemIds.has(item.id);
  const linkedIdsSet = new Set((item.ticketIds || []).map(x => String(x || '')));

  // Town buildings list (when a whole town is scheduled)
  const townGardens = (isTownOnlyItem && canOpenTicket) ? getScheduleTownGardens(item.town, item.region) : [];
  const totalTownActiveTickets = townGardens.reduce((sum, x) => sum + x.activeTickets.length, 0);
  const totalTownUrgentTickets = townGardens.reduce((sum, x) => sum + x.urgentCount, 0);

  // Open tickets at a specific scheduled site (that aren't already shown in linkedTicketsHtml)
  const siteExtraOpenTickets = (!isTownOnlyItem && canOpenTicket && gObj)
    ? sortTicketsByMode(getActiveTicketsForGardenObj(gObj).filter(t => !linkedIdsSet.has(String(t.id))), 'priority_desc')
    : [];

  const linkedTicketsHtml = (item.ticketIds && item.ticketIds.length)
    ? `<div class="space-y-1 mt-1.5">
        ${item.ticketIds.map(tid => {
          const liveTk = tickets.find(x => String(x.id) === String(tid));
          const titleStr = liveTk ? liveTk.title : ((item.ticketTitles && item.ticketTitles[tid]) || tid);
          const stText = liveTk ? moStatusLbl(liveTk.status) : `${moStatusLbl('טופלה')}/ארכיון`;
          const isTkDone = liveTk && liveTk.status === 'טופלה';
          const clickAttr = (canOpenTicket && liveTk) ? `onclick="event.stopPropagation(); openTicketFromUpcomingSchedule('${escapeAttr(tid)}')"` : '';
          return `
            <div ${clickAttr} class="${(canOpenTicket && liveTk) ? 'cursor-pointer hover:bg-teal-50' : ''} flex items-center justify-between gap-1.5 bg-slate-50 border ${isTkDone ? 'border-emerald-300 bg-emerald-50/60' : 'border-slate-200'} rounded-lg px-2 py-1 text-[11px]">
              <div class="min-w-0 flex items-center gap-1.5">
                <span class="font-extrabold text-teal-800 shrink-0">${escapeHtml(tid)}</span>
                <span class="font-bold ${isTkDone ? 'line-through text-slate-500' : 'text-slate-900'} truncate">${escapeHtml(titleStr)}</span>
              </div>
              <span class="shrink-0 text-[10px] font-extrabold ${isTkDone ? 'text-emerald-700' : 'text-amber-800'}">${escapeHtml(stText)}</span>
            </div>
          `;
        }).join('')}
      </div>`
    : '';

  // Expanded buildings list for a scheduled town
  let expandedTownHtml = '';
  if (isTownOnlyItem && canOpenTicket && isItemExpanded) {
    if (!townGardens.length) {
      expandedTownHtml = `
        <div class="mt-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-[11px] font-semibold text-slate-500">
          ${en ? `No sites registered under "${escapeHtml(item.town)}".` : `לא נמצאו מבנים רשומים תחת היישוב "${escapeHtml(item.town)}".`}
        </div>`;
    } else {
      expandedTownHtml = `
        <div class="mt-2 pt-2 border-t border-indigo-100 space-y-1.5">
          <div class="flex items-center justify-between text-[10px] font-extrabold text-indigo-900 px-0.5">
            <span>🏢 ${en ? `Buildings in ${escapeHtml(item.town)} (${townGardens.length})` : `מבנים ביישוב ${escapeHtml(item.town)} (${townGardens.length})`}</span>
            <span class="text-slate-500">${en ? 'Tap a building to view open tickets' : 'לחץ על מבנה לצפייה בקריאות'}</span>
          </div>
          ${townGardens.map(entry => {
            const g = entry.garden;
            const subKey = `${item.id}::${g.id}`;
            const subExpanded = expandedScheduleSubGardenKeys.has(subKey);
            const gNav = buildNavigationInfo(g, entry.title, g.town);
            const isRealG = Boolean(g.id && !String(g.id).startsWith('tk:'));
            const gInRoute = isRealG ? isGardenInDailyRoute(g.id) : false;
            const tkCount = entry.activeTickets.length;

            let subTicketsHtml = '';
            if (subExpanded) {
              if (tkCount > 0) {
                subTicketsHtml = `
                  <div class="mt-1.5 pt-1.5 border-t border-slate-200/80 space-y-1">
                    ${entry.activeTickets.map(tk => `
                      <div onclick="event.stopPropagation(); openTicketFromUpcomingSchedule('${escapeAttr(tk.id)}')" class="cursor-pointer hover:bg-teal-50 flex items-center justify-between gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] transition">
                        <div class="min-w-0 flex items-center gap-1.5">
                          <span class="font-extrabold text-teal-800 shrink-0">${escapeHtml(tk.id)}</span>
                          ${priorityBadge(tk.priority)}
                          <span class="font-bold text-slate-900 truncate">${escapeHtml(tk.title)}</span>
                        </div>
                        <span class="shrink-0 text-[10px] font-extrabold text-amber-800">${escapeHtml(moStatusLbl(tk.status))}</span>
                      </div>
                    `).join('')}
                  </div>`;
              } else {
                subTicketsHtml = `
                  <div class="mt-1.5 pt-1.5 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
                    <span class="font-semibold text-slate-500">${en ? 'No open tickets at this site.' : 'אין קריאות פתוחות במבנה זה.'}</span>
                    ${canOpenTickets() ? `<button type="button" onclick="event.stopPropagation(); openNewTicketFromUpcomingSchedule('${escapeAttr(isRealG ? g.id : '')}', '${escapeAttr(entry.title)}', '${escapeAttr(g.town || item.town)}', '${escapeAttr(g.region || item.region)}')" class="shrink-0 bg-teal-700 hover:bg-teal-800 text-white text-[10px] font-extrabold px-2 py-1 rounded-lg transition">+ ${en ? 'New Ticket' : 'פתח קריאה'}</button>` : ''}
                  </div>`;
              }
            }

            return `
              <div class="rounded-xl border ${entry.urgentCount > 0 ? 'border-rose-300 bg-rose-50/35' : (tkCount > 0 ? 'border-teal-200 bg-teal-50/35' : 'border-slate-200 bg-slate-50/80')} px-2.5 py-2">
                <div onclick="event.stopPropagation(); toggleScheduleSubGardenExpand('${escapeAttr(subKey)}')" class="flex items-center justify-between gap-2 cursor-pointer select-none">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(entry.title)}</span>
                      ${g.address ? `<span class="text-[10px] font-semibold text-slate-500 truncate">• ${escapeHtml(g.address)}</span>` : ''}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap mt-1">
                      <span class="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${tkCount > 0 ? 'bg-teal-100 text-teal-900' : 'bg-slate-200/80 text-slate-600'}">${tkCount > 0 ? (en ? `${tkCount} open` : `${tkCount} פתוחות`) : (en ? 'No open tickets' : 'ללא פתוחות')}</span>
                      ${entry.urgentCount > 0 ? `<span class="text-[10px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-full">🔴 ${entry.urgentCount} ${en ? 'urgent' : (entry.urgentCount === 1 ? 'דחופה' : 'דחופות')}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    ${gNav ? `<a href="${gNav.wazeUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="נווט ב-Waze" class="w-6 h-6 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-[11px] flex items-center justify-center">🧭</a>` : ''}
                    ${(isRealG && canDailyRoute) ? `<button type="button" onclick="event.stopPropagation(); toggleGardenInDailyRoute('${escapeAttr(g.id)}'); renderUpcomingScheduleTopBanner(); renderUpcomingScheduleModalList();" title="${gInRoute ? `ב${moLbl('routeShort', 'מסלול')} היום` : `הוסף ל${moLbl('routeShort', 'מסלול')} היום`}" class="w-6 h-6 rounded-md border text-[11px] flex items-center justify-center ${gInRoute ? 'bg-teal-700 text-white border-teal-700' : 'bg-white hover:bg-teal-50 text-teal-900 border-slate-200'}">🚐</button>` : ''}
                    <span class="w-6 h-6 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-extrabold flex items-center justify-center">${subExpanded ? '▼' : (en ? '▶' : '◀')}</span>
                  </div>
                </div>
                ${subTicketsHtml}
              </div>
            `;
          }).join('')}
        </div>`;
    }
  }

  // Expanded open tickets list for a specific scheduled site/garden
  let expandedSiteOpenTicketsHtml = '';
  if (!isTownOnlyItem && canOpenTicket && isItemExpanded && siteExtraOpenTickets.length > 0) {
    expandedSiteOpenTicketsHtml = `
      <div class="mt-2 pt-2 border-t border-indigo-100 space-y-1">
        <div class="text-[10px] font-extrabold text-teal-900 px-0.5">📋 ${en ? `Open tickets at site (${siteExtraOpenTickets.length})` : `קריאות פתוחות במבנה (${siteExtraOpenTickets.length})`}:</div>
        ${siteExtraOpenTickets.map(tk => `
          <div onclick="event.stopPropagation(); openTicketFromUpcomingSchedule('${escapeAttr(tk.id)}')" class="cursor-pointer hover:bg-teal-50 flex items-center justify-between gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-[11px] transition">
            <div class="min-w-0 flex items-center gap-1.5">
              <span class="font-extrabold text-teal-800 shrink-0">${escapeHtml(tk.id)}</span>
              ${priorityBadge(tk.priority)}
              <span class="font-bold text-slate-900 truncate">${escapeHtml(tk.title)}</span>
            </div>
            <span class="shrink-0 text-[10px] font-extrabold text-amber-800">${escapeHtml(moStatusLbl(tk.status))}</span>
          </div>
        `).join('')}
      </div>`;
  }

  return `
    <div class="rounded-xl border-2 ${item.done ? 'bg-emerald-50/60 border-emerald-300 opacity-80' : 'bg-white border-indigo-200/90 shadow-2xs'} ${compact ? 'p-2.5' : 'p-3'} space-y-1.5">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            ${item.timeSlot ? `<span class="text-[10px] font-extrabold bg-indigo-700 text-white px-2 py-0.5 rounded-md">⏰ ${escapeHtml(item.timeSlot)}</span>` : ''}
            ${item.region ? `<span class="text-[10px] font-extrabold bg-teal-50 text-teal-900 border border-teal-200 px-1.5 py-0.5 rounded-md">🗺️ ${escapeHtml(item.region)}</span>` : ''}
            <span class="text-[10px] font-extrabold ${item.assignedTo ? 'bg-amber-100 text-amber-950 border border-amber-300' : 'bg-slate-100 text-slate-600'} px-1.5 py-0.5 rounded-md">👷 ${escapeHtml(item.assignedTo || 'כל צוות האזור')}</span>
            ${item.done ? '<span class="text-[10px] font-extrabold bg-emerald-600 text-white px-2 py-0.5 rounded-full">✅ בוצע</span>' : ''}
          </div>
          ${instTitle ? `
            <div ${canOpenTicket && siteExtraOpenTickets.length > 0 ? `onclick="event.stopPropagation(); toggleScheduleItemExpand('${escapeAttr(item.id)}')" class="flex items-center gap-1.5 flex-wrap mt-1 cursor-pointer select-none"` : 'class="flex items-center gap-1.5 flex-wrap mt-1"'}>
              <span class="text-xs sm:text-sm font-extrabold ${item.done ? 'line-through text-slate-500' : 'text-slate-900'}">${moSiteIcon()} ${escapeHtml(instTitle)}</span>
              ${gardenAddressBadgeHtml(gObj, item.town, item.address)}
              ${(canOpenTicket && siteExtraOpenTickets.length > 0) ? `<span class="text-[10px] font-extrabold bg-teal-100 hover:bg-teal-200 text-teal-900 border border-teal-300 px-2 py-0.5 rounded-full transition">📋 ${siteExtraOpenTickets.length} ${en ? 'open' : 'פתוחות'} ${isItemExpanded ? '▼' : (en ? '▶' : '◀')}</span>` : ''}
            </div>
          ` : (item.town ? `
            <div ${canOpenTicket ? `onclick="event.stopPropagation(); toggleScheduleItemExpand('${escapeAttr(item.id)}')" class="mt-1.5 flex items-center justify-between gap-2 bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200 rounded-xl px-2.5 py-1.5 cursor-pointer select-none transition"` : 'class="flex items-center gap-1.5 flex-wrap mt-1"'}>
              <div class="flex items-center gap-1.5 flex-wrap min-w-0">
                <span class="text-xs sm:text-sm font-extrabold ${item.done ? 'line-through text-slate-500' : 'text-indigo-950'}">🏘️ ${en ? 'City:' : 'יישוב'} ${escapeHtml(item.town)}</span>
                ${canOpenTicket ? `<span class="text-[10px] font-extrabold bg-white text-indigo-900 border border-indigo-200 px-1.5 py-0.5 rounded-full">${townGardens.length} ${en ? 'sites' : 'מבנים'}</span>` : ''}
                ${(canOpenTicket && totalTownActiveTickets > 0) ? `<span class="text-[10px] font-extrabold bg-teal-100 text-teal-900 border border-teal-200 px-1.5 py-0.5 rounded-full">${totalTownActiveTickets} ${en ? 'open' : 'פתוחות'}</span>` : ''}
                ${(canOpenTicket && totalTownUrgentTickets > 0) ? `<span class="text-[10px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-full">🔴 ${totalTownUrgentTickets}</span>` : ''}
              </div>
              ${canOpenTicket ? `<span class="text-xs font-extrabold text-indigo-800 shrink-0">${isItemExpanded ? '▼' : (en ? '▶' : '◀')}</span>` : ''}
            </div>
          ` : '')}
          ${item.notes ? `<div class="text-xs font-bold ${item.done ? 'line-through text-slate-500' : 'text-slate-700'} mt-1">📝 ${escapeHtml(item.notes)}</div>` : ''}
          ${linkedTicketsHtml}
        </div>

        <div class="flex items-center gap-1 shrink-0">
          ${(canOpenTicket && nav) ? `<a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="נווט ב-Waze" class="w-7 h-7 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold flex items-center justify-center">🧭</a>` : ''}
          ${(canOpenTicket && realGardenObj && realGardenObj.id && canDailyRoute) ? `<button type="button" onclick="event.stopPropagation(); toggleGardenInDailyRoute('${escapeAttr(realGardenObj.id)}'); renderUpcomingScheduleTopBanner(); renderUpcomingScheduleModalList();" title="${inRoute ? `ב${moLbl('routeShort', 'מסלול')} היום` : `הוסף ל${moLbl('routeShort', 'מסלול')} היום`}" class="w-7 h-7 rounded-lg border text-xs font-extrabold flex items-center justify-center ${inRoute ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 hover:bg-teal-50 text-teal-900 border-slate-200'}">🚐</button>` : ''}
          ${(canOpenTicket || canEdit) ? `<button type="button" onclick="event.stopPropagation(); toggleUpcomingScheduleItemDone('${escapeAttr(item.id)}')" title="${item.done ? 'החזר לפעיל' : 'סמן כבוצע'}" class="w-7 h-7 rounded-lg border text-xs font-extrabold flex items-center justify-center ${item.done ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'}">✓</button>` : ''}
        </div>
      </div>

      ${expandedTownHtml}
      ${expandedSiteOpenTicketsHtml}

      ${canEdit ? `
        <div class="flex items-center justify-end gap-1.5 pt-1.5 border-t border-slate-100">
          <button type="button" onclick="startEditUpcomingScheduleItem('${escapeAttr(item.id)}')" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition">✏️ ערוך</button>
          <button type="button" onclick="deleteUpcomingScheduleItem('${escapeAttr(item.id)}')" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition">🗑️ מחק</button>
        </div>
      ` : ''}
    </div>
  `;
}

function renderUpcomingScheduleModalList() {
  const container = document.getElementById('usScheduleListContainer');
  if (!container) return;

  const includePast = Boolean(document.getElementById('usIncludePastCheckbox')?.checked);
  const today = getIsoDateWithOffset(0);

  let itemsToShow = [];
  let scopeHint = '';

  if (scheduleEditUnlocked || (editMode === 'teacher' && hasSavedSchedulePinUnlock())) {
    const regFilter = document.getElementById('usListRegionFilter')?.value || 'ALL';
    itemsToShow = upcomingSchedule
      .filter(it => (includePast || (it.date && it.date >= today)) && (regFilter === 'ALL' || it.region === regFilter))
      .slice()
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.timeSlot || '99:99').localeCompare(String(b.timeSlot || '99:99')));
  } else {
    const ctx = getRelevantUpcomingScheduleContext(includePast);
    itemsToShow = ctx.items;
    scopeHint = ctx.scopeLabel;
  }

  if (!itemsToShow.length) {
    container.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2">
        <div class="text-3xl">📅</div>
        <div class="text-xs sm:text-sm font-extrabold text-slate-700">אין עבודות מתוכננות בלו״ז${scopeHint ? ' עבור ' + escapeHtml(scopeHint) : ''}</div>
        <p class="text-[11px] text-slate-500">${scheduleEditUnlocked ? 'השתמש בטופס למעלה כדי להוסיף משימות או יעדים ללו״ז הימים הקרובים.' : 'כאשר יעודכן לו״ז לאזור או לשם שלך, הוא יופיע כאן וגם בראש המסך הראשי.'}</p>
      </div>
    `;
    return;
  }

  const byDate = new Map();
  itemsToShow.forEach(it => {
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  });

  let html = '';
  byDate.forEach((dayItems, dateKey) => {
    const isToday = dateKey === today;
    const isPast = dateKey < today;
    html += `
      <div class="space-y-2">
        <div class="flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-extrabold ${isToday ? 'bg-indigo-700 text-white' : (isPast ? 'bg-slate-200 text-slate-700' : 'bg-indigo-100 text-indigo-950')}">
          <span>📆 ${escapeHtml(formatHebrewScheduleDayHeader(dateKey))}</span>
          <span class="text-[11px] ${isToday ? 'bg-white/20 text-white' : 'bg-white text-indigo-900'} px-2 py-0.5 rounded-full">${dayItems.length}</span>
        </div>
        <div class="space-y-2">
          ${dayItems.map(it => buildScheduleItemCardHtml(it, { canEdit: scheduleEditUnlocked, compact: false })).join('')}
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function toggleUpcomingScheduleBannerCollapse() {
  scheduleBannerCollapsed = !scheduleBannerCollapsed;
  renderUpcomingScheduleTopBanner();
}

function renderUpcomingScheduleTopBanner() {
  const banner = document.getElementById('upcomingScheduleTopBanner');
  if (!banner) return;

  // NEVER show to Building Managers (teacher mode), unauthenticated users, Starter plan, or Overview/Admin screen
  const schedAllowed = !(window.BillingEngine && window.BillingEngine.hasFeature && !window.BillingEngine.hasFeature('upcoming_schedule'));
  if (!isAuthenticatedSession || editMode === 'teacher' || currentRole === 'admin' || !schedAllowed) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }

  const ctx = getRelevantUpcomingScheduleContext(false);

  const en = isEnUi();

  // If there are upcoming items in the system, but user has not selected their name or region yet -> prompt them cleanly without leaking other regions
  if (ctx.needsIdentity) {
    banner.innerHTML = `
      <div class="bg-indigo-50 border border-indigo-300 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
        <div class="text-xs font-extrabold text-indigo-950 leading-snug">
          ${en
            ? '📅 Upcoming schedule available — select your name or Home Region to see items assigned to you.'
            : '📅 קיים לו״ז מעודכן לימים הקרובים — בחר את שמך ב״סינון איש שטח״ או את האזור שלך כדי לראות את הלו״ז הרלוונטי אליך.'}
        </div>
        <button type="button" onclick="openAppMenuModal()" class="shrink-0 bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">${en ? '🏠 Select Region' : '🏠 בחר אזור'}</button>
      </div>
    `;
    banner.classList.remove('hidden');
    return;
  }

  if (!ctx.items.length) {
    banner.classList.add('hidden');
    banner.innerHTML = '';
    return;
  }

  const today = getIsoDateWithOffset(0);
  const pendingCount = ctx.items.filter(it => !it.done).length;
  const byDate = new Map();
  ctx.items.forEach(it => {
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  });

  let bodyHtml = '';
  if (!scheduleBannerCollapsed) {
    byDate.forEach((dayItems, dateKey) => {
      const isToday = dateKey === today;
      const countLbl = en
        ? `${dayItems.length} ${dayItems.length === 1 ? 'task' : 'tasks'}`
        : `${dayItems.length} ${dayItems.length === 1 ? 'משימה' : 'משימות'}`;
      bodyHtml += `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${isToday ? 'bg-indigo-600 text-white' : 'bg-indigo-100/90 text-indigo-950'}">
            <span>📆 ${escapeHtml(formatHebrewScheduleDayHeader(dateKey))}</span>
            <span>${countLbl}</span>
          </div>
          <div class="space-y-1.5">
            ${dayItems.map(it => buildScheduleItemCardHtml(it, { canEdit: false, compact: true })).join('')}
          </div>
        </div>
      `;
    });
  }

  banner.innerHTML = `
    <div class="bg-gradient-to-l from-indigo-50 via-white to-teal-50/60 border-2 border-indigo-300 rounded-2xl overflow-hidden card-shadow">
      <div onclick="toggleUpcomingScheduleBannerCollapse()" class="bg-gradient-to-l from-indigo-800 to-teal-800 text-white px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer select-none">
        <div class="flex items-center gap-1.5 flex-wrap min-w-0">
          <span class="text-sm font-extrabold">${en ? '📅 Upcoming Schedule' : '📅 הלו״ז לימים הקרובים'}</span>
          ${ctx.scopeLabel ? `<span class="text-[10px] font-extrabold bg-white/15 border border-white/20 px-2 py-0.5 rounded-full truncate">${escapeHtml(ctx.scopeLabel)}</span>` : ''}
          <span class="text-[10px] font-extrabold bg-amber-300 text-slate-950 px-2 py-0.5 rounded-full">${pendingCount} ${en ? 'pending' : 'לביצוע'}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="event.stopPropagation(); openUpcomingScheduleModal(false);" class="bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold px-2 py-1 rounded-lg transition">${en ? 'Open' : 'פתח'}</button>
          ${isManagerMode() ? `<button type="button" onclick="event.stopPropagation(); openUpcomingScheduleEditFlow();" title="${en ? 'Edit schedule' : 'עריכת לו״ז'}" class="bg-amber-300 hover:bg-amber-200 text-slate-950 text-[11px] font-extrabold px-2 py-1 rounded-lg transition">${en ? '✏️ Edit' : '✏️ ערוך'}</button>` : ''}
          <span class="text-xs font-extrabold mr-0.5">${scheduleBannerCollapsed ? (en ? '▶' : '◀') : '▼'}</span>
        </div>
      </div>
      ${!scheduleBannerCollapsed ? `<div class="p-3 space-y-2.5">${bodyHtml}</div>` : ''}
    </div>
  `;
  banner.classList.remove('hidden');
}

function shareUpcomingScheduleWhatsApp() {
  const includePast = Boolean(document.getElementById('usIncludePastCheckbox')?.checked);
  const today = getIsoDateWithOffset(0);
  let items = [];
  if (scheduleEditUnlocked || (editMode === 'teacher' && hasSavedSchedulePinUnlock())) {
    const regFilter = document.getElementById('usListRegionFilter')?.value || 'ALL';
    items = upcomingSchedule.filter(it => (includePast || it.date >= today) && (regFilter === 'ALL' || it.region === regFilter));
  } else {
    items = getRelevantUpcomingScheduleContext(includePast).items;
  }
  if (!items.length) {
    alert('אין פריטים בלו״ז לשליחה.');
    return;
  }

  const sorted = items.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.timeSlot || '99:99').localeCompare(String(b.timeSlot || '99:99')));
  const byDate = new Map();
  sorted.forEach(it => {
    if (!byDate.has(it.date)) byDate.set(it.date, []);
    byDate.get(it.date).push(it);
  });

  const lines = [`*לו״ז ${moLbl('domainAction', 'עבודה')} לימים הקרובים • ${getBrandCompanyName()}* 📅${moProfile().icon || ''}`, ''];
  byDate.forEach((dayItems, dateKey) => {
    lines.push(`*📆 ${formatHebrewScheduleDayHeader(dateKey)}:*`);
    dayItems.forEach((it, idx) => {
      const gObj = it.gardenId ? gardensList.find(g => g.id === it.gardenId) : null;
      const instTxt = gObj ? gardenNameWithAddressText(gObj) : (it.gardenName || (it.town ? `יישוב ${it.town}` : `אזור ${it.region}`));
      const meta = [it.timeSlot ? `⏰ ${it.timeSlot}` : '', it.assignedTo ? `👷 ${it.assignedTo}` : ''].filter(Boolean).join(' • ');
      lines.push(`${idx + 1}. ${it.done ? '✅ ' : ''}*${instTxt}*${meta ? ' (' + meta + ')' : ''}`);
      if (it.ticketIds && it.ticketIds.length) {
        it.ticketIds.forEach(tid => {
          const liveTk = tickets.find(x => String(x.id) === String(tid));
          const title = liveTk ? liveTk.title : ((it.ticketTitles && it.ticketTitles[tid]) || tid);
          lines.push(`   • ${title}`);
        });
      }
      if (it.notes) lines.push(`   📝 ${it.notes}`);
    });
    lines.push('');
  });

  const msg = `${lines.join('\n').trim()}\n\n🔗 *לפתיחת האפליקציה:* ${getAppBaseUrl()}`;
  if (typeof openWhatsAppUrlSafe === 'function') {
    openWhatsAppUrlSafe(msg);
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }
}
