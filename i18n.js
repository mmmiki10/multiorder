// MultiOrder Internationalization (i18n) Engine v1.0
// Native-grade localization (Hebrew RTL + US English LTR) with extensible multi-language architecture.
window.I18n = (function () {
  const LANG_STORAGE_KEY = 'multiorder_ui_lang_v1';
  const SUPPORTED_LANGS = [
    { code: 'he', name: 'עברית', nativeLabel: 'עברית', short: 'עב', flag: '🇮🇱', dir: 'rtl' },
    { code: 'en', name: 'English (US)', nativeLabel: 'English', short: 'EN', flag: '🇺🇸', dir: 'ltr' }
  ];

  let currentLang = 'he';
  let observer = null;
  let observerTimer = null;
  let isApplying = false;

  // ==================== CORE EXPLICIT DICTIONARY (KEY -> { he, en }) ====================
  const DICT = {
    // App & Onboarding
    appTitle: { he: 'MultiOrder • ניהול תחזוקת מבנים וצוותי שטח', en: 'MultiOrder • Facility Maintenance & Field Ops' },
    welcomeTitle: { he: 'ברוכים הבאים ל-MultiOrder', en: 'Welcome to MultiOrder' },
    welcomeSub: { he: 'הקם סביבת עבודה ממותגת לעסק שלך או הצטרף לצוות קיים', en: 'Set up your branded workspace or join an existing team' },
    createBizTab: { he: '🚀 הקמת עסק חדש', en: '🚀 Create Workspace' },
    joinTeamTab: { he: '🤝 הצטרפות לצוות קיים', en: '🤝 Join a Team' },
    step1Industry: { he: '1. בחר את תחום הפעילות של העסק:', en: '1. Choose your industry:' },
    step2Branding: { he: '2. מיתוג אישי (שם חברה, לוגו וצבע):', en: '2. Brand your workspace (name, logo & color):' },
    companyNameLbl: { he: 'שם החברה / העסק *', en: 'Company / Business Name *' },
    companyNamePh: { he: 'למשל: א.א. אחזקת מבנים / ניהול נכסים השומרון', en: 'e.g. Apex Facility Services / Metro Building Maintenance' },
    managerNamePh: { he: 'השם שלך', en: 'Your name (e.g. Arnold)' },
    regionNamePh: { he: 'למשל: מרכז / כל הארץ', en: 'e.g. Manhattan / Tri-State Area' },
    createWorkspaceBtn: { he: '✅ צור סביבת עבודה והתחל לעבוד', en: '✅ Launch Workspace' },

    // Priorities
    prioUrgent: { he: 'דחופה', en: 'Urgent' },
    prioHigh: { he: 'גבוהה', en: 'High' },
    prioNormal: { he: 'רגילה', en: 'Normal' },

    // Common Actions & UI
    allRegions: { he: 'כל האזורים', en: 'All Regions' },
    allTowns: { he: 'כל היישובים', en: 'All Cities' },
    allTeam: { he: 'כל הצוות', en: 'All Crew' },
    unassigned: { he: 'לא משויך', en: 'Unassigned' },
    noAddress: { he: 'ללא כתובת', en: 'No address' },
    today: { he: 'היום', en: 'Today' },
    yesterday: { he: 'אתמול', en: 'Yesterday' },
    tomorrow: { he: 'מחר', en: 'Tomorrow' },
    in2Days: { he: 'מחרתיים', en: 'In 2 Days' },
    daysAgo: { he: 'לפני {n} ימים', en: '{n}d ago' },
    general: { he: 'כללי', en: 'General' },
    syncOnline: { he: 'מסונכרן אונליין', en: 'Cloud Synced' },
    syncLocal: { he: 'מצב מקומי', en: 'Local Mode' },
    syncing: { he: 'מסנכרן...', en: 'Syncing...' },
    offline: { he: 'אופליין', en: 'Offline' },
    cloudIssue: { he: 'בעיית חיבור', en: 'Sync Issue' },
    waiting5s: { he: 'ממתין 5 שנ׳...', en: 'Syncing in 5s...' },
    menu: { he: 'תפריט', en: 'Menu' },
    close: { he: 'סגור', en: 'Close' },
    cancel: { he: 'ביטול', en: 'Cancel' },
    save: { he: 'שמור', en: 'Save' },
    delete: { he: 'מחק', en: 'Delete' },
    copied: { he: '✅ הועתק!', en: '✅ Copied!' },
    copy: { he: '📋 העתק', en: '📋 Copy' },
    editFull: { he: 'עריכה מלאה', en: 'Full Edit' },
    updateHandle: { he: 'עדכון וטיפול', en: 'Update' },
    openAppLink: { he: 'לפתיחת האפליקציה', en: 'Open in App' },
    trackAppLink: { he: 'למעקב באפליקציה', en: 'Track Live Status' },
    totalLabel: { he: 'סה״כ', en: 'Total' },
    activeLabel: { he: 'פעילות', en: 'Active' },
    doneLabel: { he: 'טופלו', en: 'Done' },
    allOpenShort: { he: 'כל הפעילות', en: 'All Active' },
    byRegionCity: { he: 'לפי אזור ויישוב', en: 'By Region & City' },
    overviewTab: { he: 'תמונת מצב', en: 'Dashboard' },
    welcomeBrand: { he: 'ברוכים הבאים ל-{company}!', en: 'Welcome to {company}!' },
    brandNewHint: {
      he: 'התחל בהוספת ה{site} הראשון שלך, או פתח מיד את ה{task} הראשונה.',
      en: 'Get started by adding your first {site}, or create your first {task} right away.'
    },
    addFirstSite: { he: '+ הוסף {site} ראשון', en: '+ Add First {site}' },
    noItemsInFilter: { he: 'אין {sites} או {tasks} להצגה בסינון זה', en: 'No {sites} or {tasks} match this filter' },
    noTasksInFilter: { he: 'אין {tasks} להצגה בסינון זה', en: 'No {tasks} match this filter' },
    statusLabel: { he: 'סטטוס', en: 'Status' },
    priorityLabel: { he: 'דחיפות', en: 'Priority' },
    crewLabel: { he: 'צוות', en: 'Crew' },
    summaryLabel: { he: 'סיכום', en: 'Summary' },
    notesLabel: { he: 'הערות', en: 'Notes' },
    dateLabel: { he: 'תאריך', en: 'Date' },
    idLabel: { he: 'מזהה', en: 'ID' }
  };

  // ==================== EXACT HEBREW -> NATIVE US ENGLISH PHRASE MAP ====================
  const EXACT_EN = {
    // Header, Navigation & Tabs
    'MultiOrder • ניהול תחזוקת מבנים וצוותי שטח': 'MultiOrder • Facility Maintenance & Field Ops',
    'תפריט': 'Menu',
    'מתחבר...': 'Connecting...',
    'מסונכרן אונליין': 'Cloud Synced',
    'מצב מקומי': 'Local Mode',
    'מסנכרן...': 'Syncing...',
    'אופליין': 'Offline',
    'כל הקריאות הפתוחות': 'All Active Jobs',
    'לפי אזור ויישוב': 'By Region & City',
    'תמונת מצב': 'Dashboard',
    'אזורים •': 'Regions •',
    'אזורים': 'Regions',
    'מבנים': 'Sites',
    'יעדים': 'Destinations',
    'נכסים': 'Properties',
    'גינות': 'Properties',
    'פעילים': 'Active',

    // Onboarding & Login
    'ברוכים הבאים ל-MultiOrder': 'Welcome to MultiOrder',
    'הקם סביבת עבודה ממותגת לעסק שלך או הצטרף לצוות קיים': 'Launch a branded workspace for your business or join your team',
    '🏢 ארגונים שמורים במכשיר זה:': '🏢 Saved Workspaces on This Device:',
    '🚀 הקמת עסק חדש': '🚀 Create Workspace',
    '🤝 הצטרפות לצוות קיים': '🤝 Join Existing Team',
    '1. בחר את תחום הפעילות של העסק:': '1. Select your industry:',
    'מיתוג אישי (שם חברה, לוגו וצבע):': 'Customize your brand (name, logo & color):',
    'שם החברה / העסק *': 'Company / Business Name *',
    'לוגו החברה (יופיע בכותרת ובכרטיסי העבודה):': 'Company Logo (shown in header & branded job cards):',
    '📷 העלה לוגו מהמכשיר': '📷 Upload Logo',
    'איפוס': 'Reset',
    'צבע מותג ראשי:': 'Primary Brand Color:',
    'שם המנהל:': 'Manager Name:',
    'אזור פעילות ראשון:': 'Primary Service Area:',
    'קוד מנהל (4+ ספרות):': 'Manager PIN (4+ digits):',
    '✅ צור סביבת עבודה והתחל לעבוד': '✅ Create Workspace & Get Started',
    'קוד הזמנה של החברה:': 'Team Invite Code:',
    '🤝 הצטרף לצוות החברה': '🤝 Join Workspace',
    'קיבלת ממנהל החברה': 'Got a',
    'קוד הזמנה לצוות': 'Team Invite Code',
    '(לדוגמה': '(e.g.',
    ')? הזן אותו כאן כדי להתחבר מיד ללוגו, למשימות ולסנכרון החי של החברה שלך.': ')? Enter it below to connect immediately to your company workspace and live sync.',
    'נא להתחבר': 'Sign In',
    'בחר תפקיד והזן קוד גישה כדי להיכנס למערכת': 'Choose your role and enter your PIN to continue',
    'בחר תפקיד והזן קוד כניסה לצפייה ועדכון משימות': 'Select your role and enter your PIN to view and update jobs',
    'הזן קוד כניסה:': 'Enter Access PIN:',
    '❌ קוד שגוי, נא להתחבר שוב': '❌ Incorrect PIN. Please try again.',
    '❌ קוד שגוי, נסה שוב': '❌ Incorrect PIN. Try again.',
    '❌ קוד שגוי לתפקיד שנבחר, נא לנסות שוב': '❌ Incorrect PIN for the selected role.',
    '🔓 כניסה למערכת': '🔓 Sign In',
    '💾 המכשיר זוכר את הכניסה אוטומטית לפעמים הבאות (עד התנתקות)': '💾 This device stays signed in automatically until you sign out',
    '🏢 החלף חברה / הקם עסק חדש / הצטרף עם קוד צוות': '🏢 Switch Workspace / Create New / Join with Invite Code',

    // Banners & Offline
    '📡 מצב אופליין — ממתינים לסנכרון לענן (': '📡 Offline Mode — Pending Cloud Sync (',
    'הנתונים שמורים במכשיר. אל תנקה נתוני דפדפן עד שהקליטה תחזור והסנכרון יושלם.': 'Changes are saved locally on this device and will sync automatically when you are back online.',
    '🔄 סנכרן עכשיו': '🔄 Sync Now',
    '🚨 משימה דחופה נכנסה!': '🚨 Urgent Job Alert!',
    '💬 שלח בוואטסאפ': '💬 Send via WhatsApp',
    '💬 נקלט מווצאפ ושובץ במקום המתאים!': '💬 Imported from WhatsApp & assigned!',
    '📄 דוח נסרק ושובץ בהצלחה!': '📄 List scanned & imported!',
    '⚠️ בעיית תקשורת זמנית עם הענן': '⚠️ Temporary Cloud Connection Issue',
    'השינויים נשמרים במכשיר ויסתנכרנו אוטומטית כשהחיבור יתחדש.': 'Changes are saved on this device and will sync automatically once back online.',
    '🔄 נסה שוב': '🔄 Retry',

    // Main Views & Filters
    'מוקד': 'Portal •',
    'ומעקב': '& Live Tracking',
    'מעקב שקוף בזמן אמת אחר כל ה': 'Real-time status tracking for all your ',
    'והסטטוסים': 'and live updates',
    'הספק קריאות': 'Completion Progress',
    'סינון': 'Filter',
    'סינון אזור:': 'Region:',
    'סינון לפי אזור:': 'Region:',
    'סינון לפי יישוב:': 'City:',
    'אזור בארץ:': 'Region:',
    'אזור בארץ': 'Region',
    'יישוב / עיר:': 'City:',
    'יישוב / עיר *': 'City *',
    'יישוב / עיר': 'City',
    'סטטוס:': 'Status:',
    'סטטוס טיפול:': 'Job Status:',
    'כל הפעילות': 'All Active',
    'פעילות בלבד': 'Active Only',
    '🔥 פעילות בלבד': '🔥 Active Only',
    'הכל': 'All',
    'הכל (כולל סגורות)': 'All (incl. Completed)',
    '📋 הכל (כולל סגורות)': '📋 All (incl. Completed)',
    '🗂️ מאוחד': '🗂️ Grouped',
    '📋 רשימה': '📋 List',
    '💬 דיווח וואטסאפ מרוכז': '💬 Bulk WhatsApp Update',
    'דיווח וואטסאפ מרוכז': 'Bulk WhatsApp Update',
    'מיון:': 'Sort:',
    '🔥 דחופה תחילה': '🔥 Urgent First',
    '🟢 רגילה תחילה': '🟢 Normal First',
    '📌 לפי סטטוס': '📌 By Status',
    'מחובר כ': 'Signed in as ',
    'ניהול אזורים, צוות ו': 'Manage Regions, Crew & ',
    'פתיחת': 'New ',
    'ממתינות': 'Open',
    'בביצוע': 'In Progress',
    '📦 ממתינות': '📦 On Hold',
    'הושלמו': 'Completed',

    // Admin Dashboard & Map
    'ריכוז': 'Overview •',
    'אזורים ומנהלים': 'Regions & Managers',
    'ייצוא CSV': 'Export CSV',
    'סה"כ': 'Total',
    'אחוז השלמה': 'Completion Rate',
    'התפלגות': 'Breakdown of',
    'לפי אזור': 'by Region',
    'לפי יישוב': 'by City',
    'פילוח לפי קטגוריות': 'Breakdown by Category',
    'מפת שליטה • אזורים,': 'Live Operations Map • Regions,',
    'טוען מפה...': 'Loading map...',
    'חלוקת שטחים בצבעים בהירים לפי': 'Color-coded service zones by',
    '• לחץ על': '• Tap any',
    'לפרטים ו-Waze': 'for details & navigation',
    '🎯 מרכז': '🎯 Fit All',
    '🗺️ בהיר': '🗺️ Light',
    '🛣️ רחובות': '🛣️ Streets',
    '🛰️ לוויין': '🛰️ Satellite',
    'הרחב מפה': 'Expand Map',
    'צמצם מפה': 'Exit Fullscreen',
    '🔴 דחופות בלבד': '🔴 Urgent Only',
    '🎨 אזורי צבע: פעיל': '🎨 Zones: On',
    '🎨 אזורי צבע: כבוי': '🎨 Zones: Off',
    '📍 דייק כתובות': '📍 Geocode Addresses',
    '✅ כל הכתובות מדויקות': '✅ All Addresses Pinpointed',
    '⏳ מאתר מיקומים מדויקים...': '⏳ Geocoding addresses...',
    'עצור': 'Stop',
    '👔 חלוקת אזורים לפי': '👔 Service Zones by',
    '(לחץ להתמקדות):': '(tap to focus):',
    'טוען את מפת המבנים והאזורים...': 'Loading Operations Map...',
    'מצייר אזורים ו': 'Plotting regions & ',
    'לפי צבעים': 'by zone color',
    'דחופה': 'Urgent',
    'פתוחות': 'Open',
    'תקין (0)': 'Clear (0)',

    // PIN / Switch Role / Change PIN
    'החלפת תפקיד / מצב עריכה': 'Switch Role / Access Level',
    'תפקידים שכבר אומתו במכשיר עוברים בלחיצה ללא קוד': 'Previously verified roles switch in one tap without re-entering PIN',
    'גישה מלאה לעריכת כל הנתונים, הגדרות ושינוי קודים': 'Full admin access to settings, crew, zones & PIN codes',
    '✅ התפקיד שמור במכשיר זה — אין צורך להזין קוד שוב': '✅ Verified on this device — no PIN needed',
    'הקלד קוד גישה:': 'Enter PIN:',
    'לאחר כניסה ראשונה לכל תפקיד, המכשיר זוכר אותו להחלפות הבאות (עד לחיצה על "התנתק").': 'Once verified, this device remembers your role until you sign out.',
    '🔓 פתח מצב עריכה': '🔓 Unlock',
    'סגור': 'Close',
    'ביטול': 'Cancel',
    'ניהול ושינוי קודי גישה': 'Manage Access PINs',
    'זמין ל': 'Available to ',
    'בלבד • מסתנכרן לכל המכשירים': ' only • Syncs across all devices',
    'בחר איזה קוד ברצונך לעדכן:': 'Select which role PIN to update:',
    'קוד גישה פעיל כרגע:': 'Current active PIN:',
    'קוד חדש (לפחות 4 ספרות):': 'New PIN (min. 4 digits):',
    'אימות קוד חדש:': 'Confirm New PIN:',
    'שמור קוד חדש': 'Save New PIN',

    // Shopping / Supplies Modal
    'רשימת קניות': 'Supplies List',
    'הוסף רשימה / פריט': 'Add Item / List',
    '🏪 לפי קטגוריה': '🏪 By Category',
    '📍 לפי': '📍 By',
    '💬 וואטסאפ': '💬 WhatsApp',
    '📋 העתק': '📋 Copy',
    '🛒 לקנות בלבד': '🛒 Needed Only',
    '✅ מוכן למסירה': '✅ Ready / Purchased',
    '🔗 משויך למשימה': '🔗 Linked to Job',
    '⚠️ לא משויך למשימה': '⚠️ Unlinked',
    '📦 כללי (ללא יעד)': '📦 General Stock',
    '✏️ פריט בודד': '✏️ Single Item',
    '📋 הדבקת רשימה (כמה פריטים)': '📋 Paste Bulk List',
    'שם הפריט / החומר לקנייה *': 'Item / Supply Name *',
    'כמות': 'Qty',
    'קטגוריה (מחלקה בחנות):': 'Category:',
    '📍 ניתוב ל': '📍 Assign to ',
    '🔗 שיוך אוטומטי ל': '🔗 Auto-Link to Open ',
    'פתוחה:': ':',
    'הקלד פריט לבדיקה': 'Type item to match',
    '🔍 זיהוי אוטומטי בעת הוספה': '🔍 Auto-match on save',
    'המערכת מחפשת משימה פתוחה מתאימה. אם לא תימצא — תישאל אם לפתוח חדשה ולנתב אליה את הפריט.': 'Automatically matches an open job, or prompts you to create one.',
    'הערה / מידה / דגם (אופציונלי):': 'Notes / Size / Specs (optional):',
    '➕ הוסף לרשימת הקניות': '➕ Add to List',
    '💡 אפשר להדביק רשימה שלמה ולנתב כל פריט ל': '💡 Paste a full list and assign each item to its ',
    'שלו!': '!',
    'כתוב פריט בכל שורה. אפשר לרשום גם': 'One item per line. You can include',
    'ו': '&',
    'שם יעד/לקוח': 'Destination/Client Name',
    'באותה שורה או כותרת מעל הפריטים — והמערכת תנתב אותם אוטומטית.': 'on the same line or as a heading — items will be routed automatically.',
    'ברירת מחדל (אם כל הרשימה לאותו יעד):': 'Default (if whole list is for one site):',
    'הדבק או הקלד את רשימת הקניות (פריט בכל שורה):': 'Paste or type your list (one item per line):',
    '📋 הדבק מהלוח': '📋 Paste',
    'נקה': 'Clear',
    '🎯 בדיקת פריטים וניתוב ל': '🎯 Review & Route Items to ',
    '✅ הוסף פריטים לרשימת הקניות': '✅ Add Items to List',
    '➕ הוסף פריטים': '➕ Add Items',
    'ניתוב פריט ל': 'Assign Item to ',
    'בחר לאיזה': 'Choose which',
    'לשייך את הפריט (או מלאי כללי)': 'to assign this item to (or general stock)',
    'פריט לניתוב:': 'Item to assign:',
    'חיפוש': 'Search',
    '/ כתובת:': '/ Address:',
    'בחר יעד:': 'Select Destination:',
    '📍 שמור ניתוב': '📍 Save Assignment',
    'לא נמצאה קריאה פתוחה מתאימה': 'No Matching Open Job Found',
    'האם לפתוח קריאה חדשה ולנתב אליה את הפריט?': 'Would you like to create a new job and attach this item?',
    '🛒 הפריט שביקשת להוסיף:': '🛒 Item you are adding:',
    'לא נמצאה משימה פתוחה שמתאימה לפריט זה. תוכל לפתוח עכשיו משימה חדשה שהפריט ישויך אליה אוטומטית, או לשמור ברשימה בלבד.': 'No open job matched this item. You can create a new job linked to it, or save it to the list only.',
    '📋 פרטי ה': '📋 New ',
    'החדשה שתיפתח (ניתן לערוך):': ' Details (editable):',
    '📍 לאיזה': '📍 For which',
    'לפתוח? *': '? *',
    '🔧 תחום:': 'Category:',
    '⚡ דחיפות:': '⚡ Priority:',
    '🔗 או שייך לאחת ה': '🔗 Or link to an existing open ',
    'הפתוחות ב': ' at this ',
    'זה:': ':',
    'לפריטים הבאים לא נמצאה קריאה פתוחה מתאימה:': 'No matching open job found for these items:',
    'סמן לאילו פריטים לפתוח קריאה חדשה ולנתב אליה את הפריט (חובה שייבחר מבנה לכל קריאה שתיפתח).': 'Check which items should open a new job (a destination must be selected).',
    '✅ כן, פתח חדש ונתב אליו': '✅ Create New Job & Link',
    '🛒 שמור לקניות בלבד': '🛒 Save to List Only',
    'שיוך פריט ל': 'Link Item to Open ',
    'חבר את הפריט ל': 'Attach this item to an existing ',
    'קיימת או פתח חדשה': ' or create a new one',
    'פריט קנייה:': 'Item:',
    '✨ התאמות חכמות': '✨ Smart Matches',
    '🌍 כל הפתוחות': '🌍 All Open',
    '🔗 שייך לנבחר': '🔗 Link to Selected',
    '➕ פתח חדש': '➕ Create New',

    // Directory & Address Modal
    'הגדרות אזורים, צוות ו': 'Manage Regions, Crew & ',
    'כל שינוי נשמר ומסתנכרן אונליין לענן': 'All changes save and sync live to the cloud',
    '🗺️ אזורים': '🗺️ Regions',
    'הוספת': 'Add New ',
    'חדש עם כתובת מדויקת': ' with Street Address',
    '📋 הדבקת רשימה': '📋 Bulk Import',
    '🛡️ גיבוי ושחזור': '🛡️ Backup & Restore',
    'הדבק שורה לכל': 'Paste one line per',
    'בפורמט:': 'in format:',
    'שם - עיר | כתובת רחוב (אופציונלי)': 'Name - City | Street Address (optional)',
    '+ הוסף לרשימה הקיימת': '+ Append to Existing List',
    'פעולה מסוכנת (דורסת הכל):': 'Danger Zone (replaces all):',
    '⚠️ החלף רשימה קיימת': '⚠️ Replace Entire List',
    'לרשימה': 'to List',
    'רשימת': 'List of',
    'איפוס מלא של רשימת ה': 'Reset entire list of ',
    '(דורש אישור + 5 שניות לביטול)': '(requires confirmation + 5s undo)',
    '🗑️ נקה הכל': '🗑️ Clear All',
    '🗺️ אזורים בארץ': '🗺️ Service Regions',
    'הוסף אזורי פעילות בארץ (לדוגמה: צפון, מרכז, שרון, שפלה, דרום, ירושלים).': 'Add your operating territories (e.g. Manhattan, Brooklyn, Queens, Bronx, NJ).',
    '+ הוסף אזור': '+ Add Region',
    ', התראות וצוותים': ', Alerts & Crews',
    'הגדר לכל': 'Assign each',
    'את האזור שלו, מספר הנייד לוואטסאפ ושייך אליו את הצוות שלו.': 'a region, WhatsApp phone number, and assigned crew members.',
    '+ הוסף מנהל': '+ Add Manager',
    '🚨 התראות דחופות במכשיר זה (לפי אזור)': '🚨 Urgent Alerts on This Device (by Region)',
    '🔔 הפעל התראות מכשיר': '🔔 Enable Push Alerts',
    '👤 מי המנהל במכשיר הזה? (יקבל התראות רק על האזור שלו):': '👤 Active manager on this device (receives alerts only for their region):',
    'הוסף': 'Add',
    'ושייך כל אחד ל': 'and assign each to their ',
    'שלו.': '.',
    '+ הוסף': '+ Add',
    'סיום וסנכרון לענן': 'Done & Sync',
    'עריכת': 'Edit ',
    'וניווט': '& Navigation',
    'עריכת פרטים': 'Edit Details',
    'שם ה': 'Name of ',
    '🔄 זוהתה רשומה קיימת בשם וכתובת תואמים — יבוצע איחוד אוטומטי!': '🔄 Matching record detected — will merge automatically!',
    'כתובת רחוב ומספר בית (לניווט ב-Waze):': 'Street Address (for Waze / Google Maps):',
    '📡 מיקום GPS מדויק (מומלץ!)': '📡 Exact GPS Pin (Recommended)',
    'לא נשמרו נ.צ.': 'No GPS pin saved',
    'אם אתה נמצא כרגע במקום, לחץ לדקירת נ.צ. GPS מדויקות — הניווט ייקח ישירות לנקודה.': 'On site right now? Tap to drop an exact GPS pin for pinpoint navigation.',
    '📍 דקור מיקום GPS נוכחי': '📍 Drop Current GPS Pin',
    '📍 דקור GPS נוכחי': '📍 Drop GPS Pin',
    '🔍 אתר לפי כתובת': '🔍 Locate by Address',
    '🔍 דייק עכשיו': '🔍 Locate Now',
    '🔄 דייק מחדש': '🔄 Re-Locate',
    '🔧 תקן מיקום': '🔧 Fix Pin',
    '⚠️ מיקום חורג מהיישוב!': '⚠️ Pin outside city!',
    'נקה GPS': 'Clear GPS',
    'טלפון לחיוג / וואטסאפ:': 'Phone (Call / WhatsApp):',
    'שמור פרטים': 'Save Details',

    // New Task & Work Modals
    'כתובת מדויקת לניווט (אופציונלי)': 'Street Address for Navigation (optional)',
    '⚡ תגיות מהירות (מילוי אוטומטי):': '⚡ Quick Presets (1-Tap Fill):',
    'קטגוריה / סוג': 'Category / Type',
    'רמת דחיפות': 'Priority',
    'רמת דחיפות (ניתנת לשינוי):': 'Priority Level:',
    '🔴 דחופה (בטיחות/השבתה)': '🔴 Urgent (Immediate)',
    '🔴 דחופה': '🔴 Urgent',
    '🟠 גבוהה': '🟠 High',
    '🟢 רגילה': '🟢 Normal',
    'פירוט נוסף (אופציונלי)': 'Additional Notes (optional)',
    '✕ נקה הכל': '✕ Clear All',
    '📸': '📸',
    'צלם': 'Camera',
    'גלריה (עד 3)': 'Gallery (up to 3)',
    'גלריה': 'Gallery',
    'ניתן לצלם או לבחור עד 3 תמונות (כל צילום נוסף מצטרף לקיימות)': 'Take or choose up to 3 photos (each photo appends)',
    'שיוך ל': 'Assign to ',
    'שמור ושייך': 'Create & Assign',
    'כתובת לא הוגדרה': 'No address set',
    '🔄 העבר': '🔄 Transfer',
    '🔒 ✏️ ערוך שם': '🔒 ✏️ Edit Title',
    '✅ בוצע על ידי (נשמר ביומן):': '✅ Completed By (saved to log):',
    'מאגר': 'Catalog •',
    '🖼️ כרטיס סגירת עבודה ממותג': '🖼️ Branded Completion Card',
    'כרטיס סגירת עבודה ממותג': 'Branded Completion Card',
    'דיווח טקסט לוואטסאפ': 'Send Text via WhatsApp',
    'שמור ועדכן': 'Save Changes',
    'מחק': 'Delete',

    // WhatsApp Hub & Scanner
    'חיבור ישיר לוואטסאפ': 'WhatsApp Hub',
    'קליטה אוטומטית מהודעת וואטסאפ או שליחת קישור ישיר': 'Auto-parse incoming WhatsApp messages or send direct booking links',
    '📥 קליטה מהודעה': '📥 Smart Intake',
    '📲 קישור דיווח': '📲 Direct Links',
    '📤 דיווח מרוכז': '📤 Bulk Report',
    'העתק הודעה מווצאפ ולחץ על הכפתור למטה — המערכת תזהה אוטומטית את': 'Copy any WhatsApp message and tap below — MultiOrder auto-detects the',
    'האזור, היישוב, היעד, הקטגוריה והדחיפות': 'Region, City, Destination, Category & Priority',
    'ותמקם אותה במקום הנכון.': 'and routes it instantly.',
    'הדבק אוטומטית מווצאפ וזהה מיקום': 'Paste from Clipboard & Auto-Detect',
    'או הדבק/הקלד כאן את תוכן ההודעה מווצאפ:': 'Or paste/type the message below:',
    'הדפדפן חסם קריאה אוטומטית — לחץ לחיצה ארוכה בתיבה למעלה ובחר "הדבק" (Paste).': 'Browser blocked clipboard access — tap and paste manually above.',
    '🎯 זיהוי אוטומטי למיקום באפליקציה:': '🎯 Auto-Detected Routing:',
    'ממתין להודעה': 'Waiting for text',
    '🗺️ אזור': '🗺️ Region',
    '📍 יישוב': '📍 City',
    'שזוהה': 'Detected',
    '🔧 תחום ודחיפות': '🔧 Category & Priority',
    '👷 שיוך אוטומטי': '👤 Auto-Assignee',
    '📝 כותרת שתוזן': '📝 Title',
    '⚠️ לפני שמירה ישירה לענן, ודא בכרטיס הזיהוי למעלה שכל הפרטים תקינים (מומלץ להשתמש ב״עריכה ואישור״).': '⚠️ Please review detected fields above before saving directly.',
    '✅ שבץ במקום המתאים (עריכה ואישור)': '✅ Review & Edit Before Saving',
    '⚡ שמור ישירות לענן': '⚡ Quick Save to Cloud',
    'שלח ללקוח או לצוות קישור ישיר לוואטסאפ — ברגע שילחצו עליו, האפליקציה תיפתח': 'Send a direct link via WhatsApp — tapping it opens the form pre-filled for',
    'ישירות ביעד ובאזור המתאים': 'the exact destination & region',
    'לפתיחה מהירה.': 'for instant submission.',
    '📍 קישור ישיר ל': '📍 Direct Link for Specific ',
    'ספציפי:': ':',
    'שלח קישור בוואטסאפ': 'Send via WhatsApp',
    'העתק קישור': 'Copy Link',
    '🤖 קישור אוטומטי מלא (MacroDroid / מוקד):': '🤖 Full Automation Link (Zapier / MacroDroid / Dispatch):',
    'ניתן לשלוח ללקוח או למוקד את הקישור הראשי לפתיחה ישירה, או לחבר אוטומציה (MacroDroid) עם הכתובת הבאה:': 'Share the general intake portal link or connect an automation trigger using this URL template:',
    '💬 שלח קישור פתיחה כללי': '💬 Send General Intake Link',
    '📋 העתק תבנית': '📋 Copy Template',

    // Scanner Modal
    '💡 הנחיות להעלאה תקינה ומניעת טעויות (מומלץ לקרוא)': '💡 Tips for Clean List & Document Imports',
    '💡 איך מקבלים סריקה נקייה ומדויקת? (מומלץ לקרוא)': '💡 How to Get Clean, Accurate Scans (Recommended)',
    'מסגור הקריאות על הדוח': 'Frame Work Orders on Document',
    'גרור באצבע/עכבר סביב כל קריאה בנפרד (או סביב טבלת הליקויים)': 'Drag with finger or mouse to frame each issue (or the defects table)',
    '↻ סובב': '↻ Rotate',
    '↩️ מחק אחרונה': '↩️ Undo Last',
    '✨ חידוד ניגודיות שחור-לבן (מומלץ)': '✨ High-Contrast B&W Enhancement (Recommended)',
    '➕ צרף לסריקה קיימת (מעמודים קודמים)': '➕ Append to Existing Scan (Multi-Page)',
    '🔍 סרוק את כל העמוד': '🔍 Scan Full Page',
    '🖼️ סמן הכל': '🖼️ Select All',
    '✂️ פתח למסגור ויזואלי': '✂️ Open Visual Framing',
    '🏥 דוח בריאות / תברואה': '🏥 Health / Sanitation Report',
    '🛡️ דוח בטיחות': '🛡️ Safety Inspection',
    '🛠️ דוח ליקויים שוטף': '🛠️ Routine Defect List',
    '🏥 בריאות': '🏥 Health',
    '🛡️ בטיחות': '🛡️ Safety',
    '🛠️ שוטף': '🛠️ Routine',
    'הסתר / הצג': 'Show / Hide',
    'רשימה ליעד אחד?': 'All items for one location?',
    'בחר קודם את': 'Select the',
    'האזור והיעד': 'Region & Destination',
    'בתיבות ברירת המחדל למטה — כדי שכל הפריטים ישויכו אליו אוטומטית.': 'in the defaults below so every line is assigned automatically.',
    'הדבקת רשימה:': 'Pasting a list:',
    'רשום כל פריט בשורה נפרדת (': 'Put one item per line (',
    'או': 'or',
    'צילום דוח או PDF:': 'Photo or PDF:',
    'צלם ישר, בתאורה טובה וללא צל — עמוד אחד בכל פעם. אם ה-PDF סרוק כתמונה ללא טקסט, העלה צילום מסך שלו כ"תמונה".': 'Shoot straight in good lighting, one page at a time. For scanned PDFs without selectable text, upload a screenshot as an image.',
    'חובת בדיקה לפני אישור:': 'Always review before importing:',
    'לאחר הקליטה יש לעבור על כל הפריטים שנוצרו ולוודא שיוך יעד, קטגוריה ודחיפות לפני אישור.': 'Review each parsed item to verify destination, category, and priority before confirming.',
    'סוג הדוח:': 'Document Type:',
    'אזור ברירת מחדל (אם לא רשום):': 'Default Region (if unlisted):',
    'ברירת מחדל (אם לא רשום):': 'Default (if unlisted):',
    'צלם דוח': 'Scan Photo',
    'PDF / תמונה': 'PDF / Image',
    'הדבק טקסט': 'Paste Text',
    '⏳ סורק מסמך ומחלץ טקסט...': '⏳ Scanning document & extracting text...',
    'תוכן הדוח שנסרק (ניתן גם להדביק או לערוך ישירות):': 'Extracted / Pasted Text (editable):',
    'נקה טקסט': 'Clear Text',
    'חובה לעבור על כל הפריטים ולוודא שהפרטים נכונים לפני אישור והעלאה!': 'Please review every parsed item carefully before importing!',
    'זיהוי אוטומטי עלול לטעות בשם היעד או בפיצול השורות. בדוק בכל שורה את': 'Auto-parsing can misread line breaks or locations. Double-check',
    'היעד, הפירוט, הקטגוריה והדחיפות': 'Destination, Details, Category & Priority',
    'לפני האישור.': 'before confirming.',
    'עבור על הפרטים לפני העלאה': 'Review items before import',
    'שורות שסוננו (לא יוכנסו)': 'Skipped lines (will not import)',
    'עברתי על כל הפריטים המסומנים למעלה ובדקתי שכל הפרטים נכונים לפני ההעלאה לאפליקציה.': 'I reviewed all selected items above and confirmed their details are accurate.',
    '☑️ אשר בדיקת פרטים למעלה לפני העלאה': '☑️ Check the confirmation box above to import',

    // Transfer & Multi-WA
    'העברה ל': 'Transfer to Another ',
    'אחר': '',
    'בחר את ה': 'Select the right ',
    'הנכון לשיוך': ' to reassign',
    'נוכחי:': 'Current:',
    'עדכן גם את איש הצוות המשויך אוטומטית לפי האזור החדש': 'Also auto-update assigned crew based on the new region',
    '🔄 העבר לנבחר': '🔄 Transfer to Selected',
    'דיווח סטטוס': 'WhatsApp Status Report •',
    'לוואטסאפ': '',
    '0 נבחרו': '0 selected',
    'סמן פריט אחד או כמה ביחד ושלח בהודעת וואטסאפ אחת מרוכזת': 'Select one or more items and send a single clean WhatsApp update',
    'אזור:': 'Region:',
    '☑️ בחר הכל': '☑️ Select All',
    '☐ נקה': '☐ Clear',
    '📝 תצוגה מקדימה של הודעת הוואטסאפ (ניתן לערוך לפני שליחה):': '📝 WhatsApp Message Preview (editable):',
    '🔄 רענן נוסח': '🔄 Reset Text',
    '🖼️ כרטיס ממותג': '🖼️ Branded Card',
    '💬 שלח טקסט לוואטסאפ': '💬 Send via WhatsApp',

    // App Menu Modal
    'תפריט וכלים': 'Menu & Tools',
    '🔄 תפקיד': '🔄 Role',
    '🔒 נעל': '🔒 Lock',
    '🔔 התראות למנהל': '🔔 Manager Alerts',
    '🏠 אזור בית': '🏠 Home Region',
    'המוצמדים שלי': 'My Pinned',
    '🏢 מחלקות בארגון': '🏢 Departments',
    '+ ניהול': '+ Manage',
    'כלי עבודה': 'Field Tools',
    'לו״ז קרוב': 'Schedule',
    'סריקת רשימה': 'Import List',
    'סריקת דוח': 'Scan Report',
    'קליטת רשימה': 'Import List',
    'מרכז וואטסאפ': 'WhatsApp Hub',
    'ארכיון': 'Archive',
    'ניהול עסק': 'Admin & Business',
    'מנוי וחבילות': 'Plans & Billing',
    'מיתוג וצוות': 'Brand & Team',
    'גיבוי ושחזור': 'Backup',
    'קודי גישה': 'Access PINs',
    'מצב ענן': 'Cloud Status',
    'חשבון ענן': 'Cloud Account',
    'שתף אפליקציה': 'Share App',
    '📋 העתק קישור': '📋 Copy Link',
    'התקן אפליקציה': 'Install App',
    'התקן אפליקציה עכשיו': 'Install Now',
    'ניהול מלא': 'Full Admin',
    'פתיחה ומעקב': 'Submit & Track',
    'תפעול שטח': 'Field Crew',
    'מצב גישה פעיל': 'Active Role',
    '🔄 החלף תפקיד': '🔄 Switch Role',
    '🔒 התנתק': '🔒 Sign Out',
    '🔔 מנהל האזור במכשיר זה (מסנן התראות דחופות לאזור שלך):': '🔔 Active manager on this device (filters urgent alerts by region):',
    '🏠 אזור הבית שלי (נפתח אוטומטית בכניסה במכשיר זה):': '🏠 My Home Region (auto-opens on startup):',
    'המוצמדים שלי (פתיחה ישירה)': 'Pinned Favorites (Quick Access)',
    'כלים ופעולות שטח': 'Field Tools & Actions',
    'לו״ז לימים הקרובים': 'Upcoming Schedule',
    '+ צ׳ק-ליסט העמסה': '+ Load Checklist',
    'מרכז וואטסאפ (קליטה / קישורים / דיווח)': 'WhatsApp Hub (Intake / Links / Reports)',
    'טען ארכיון שהושלם': 'Load Completed Archive',
    'ניהול מערכת (': 'Admin Controls (',
    'מיתוג חברה, לוגו, תחום וקוד הזמנה לצוות': 'Company Branding, Logo, Industry & Team Invite',
    'גיבוי, שחזור ומכונת זמן (קובץ + ענן)': 'Backup, Restore & Time Machine (File + Cloud)',
    'סטטוס סנכרון וענן': 'Cloud & Sync Status',
    'שתף את האפליקציה': 'Share App',
    'התקן אפליקציה בטלפון': 'Install App on Phone',
    'התקן אפליקציה עכשיו (לחיצה אחת)': 'Install App Now (1-Tap)',

    // Daily Route & Truck Checklist
    '• העמסה וניווט': '• Route & Loadout',
    'תכנון מסלול יומי, ניווט רציף וצ׳ק-ליסט העמסה לרכב': 'Daily stop order, Waze turn-by-turn & vehicle loadout checklist',
    'מסלול ותחנות': 'Stops & Route',
    'העמסה לרכב': 'Load Checklist',
    'מילון חומרים': 'Gear Dictionary',
    '📦 מוכנות': '📦 Vehicle Loadout',
    'ליציאה': 'Readiness',
    'מחושב אוטומטית מהתחנות שבמסלול': 'Auto-calculated from today\'s stops',
    'שלח רשימה לוואטסאפ': 'Send via WhatsApp',
    '🔄 אפס': '🔄 Reset',
    '🧠 איך המילון החכם עובד?': '🧠 How the Smart Loadout Dictionary Works',
    'לכל סוג משימה מוגדרות מילות מפתח ורשימת ציוד מומלץ להעמסה. כשיש משימה פתוחה במסלול עם אחת המילים, הציוד שלה נכנס אוטומטית לצ׳ק-ליסט ההעמסה ומסתנכרן בענן.': 'Define keywords and recommended gear for each job type. Any matching job on your route automatically adds its gear to your daily load checklist.',
    '+ הוספת כלל חדש למילון החומרים:': '+ Add New Loadout Rule:',
    '+ הוסף כלל': '+ Add Rule',
    '↺ ברירת מחדל': '↺ Reset Defaults',
    '🗑️ נקה מסלול': '🗑️ Clear Route',
    'תפריט והתנתקות': 'Menu & Sign Out',

    // Pin My Sites, Updates, Completion Card
    'הצמדת ה': 'Pin My ',
    'שלי': '',
    'אחד או יותר — האפליקציה תיפתח עליהם ישירות בכל כניסה': '— opens straight to your favorites every time',
    '⭐ מוצמדים כרגע למכשיר זה:': '⭐ Currently Pinned on This Device:',
    'חיפוש שם / כתובת / יישוב:': 'Search Name / Address / City:',
    'לחץ להצמדה / הסרה:': 'Tap to pin / unpin:',
    '✅ סיום ושמירה': '✅ Save & Done',
    'הוספת עדכון או תמונה': 'Add Update or Photo',
    'העדכון יופיע מיד לצוות בתוך אותה משימה': 'Your note or photo appears immediately inside this job for the crew',
    '⚡ עדכונים מהירים בלחיצה:': '⚡ Quick 1-Tap Updates:',
    'הערה או פרטים נוספים לצוות:': 'Note or details for the crew:',
    '📷 צירוף תמונות נוספות': '📷 Attach Additional Photos',
    'אפשר לצלם או לבחור עד 3 תמונות (מצטבר)': 'Take or pick up to 3 photos',
    '📤 שלח עדכון': '📤 Send Update',
    '📋 בחירת': '📋 Select ',
    'לכרטיס': 'for Card',
    '1 מתוך 1': '1 of 1',
    'בחר עוד ◀': 'Select More ▶',
    '1️⃣ פריט אחד': '1️⃣ Single Item',
    '☐ נקה הכל': '☐ Clear All',
    'סיכום ביצוע שיופיע בכרטיס (ניתן לדייק לפני שליחה):': 'Summary shown on card (editable):',
    '⏳ מעצב את הכרטיס...': '⏳ Rendering branded card...',
    'בנייד: לחיצה על': 'On mobile: tap',
    '״שתף כרטיס תמונה לוואטסאפ״': '"Share Card Image"',
    'תפתח ישירות את מסך השיתוף עם התמונה המוכנה.': 'to open your native share sheet with the high-res PNG attached.',
    'שתף כרטיס תמונה לוואטסאפ': 'Share Card Image (WhatsApp / SMS)',
    '📥 הורד': '📥 Download',

    // Backup & Restore / Time Machine
    'גיבוי, שחזור ומכונת זמן': 'Backup, Restore & Time Machine',
    'גיבוי ושחזור מלא JSON • סל מחזור למחיקות • מכונת זמן בענן': 'Full JSON export/import • Deleted items trash • Cloud Time Machine',
    '📁 גיבוי ושחזור מקובץ': '📁 File Backup & Restore',
    'נשמר ב-GitHub': 'Portable File',
    '💾 הורד קובץ': '💾 Export ',
    '📦 הורד גיבוי מלא (JSON)': '📦 Download Full Backup (JSON)',
    '➕ השלם חסרים מקובץ הקוד': '➕ Restore Missing from File',
    '⏪ שחזר הכל מהקובץ': '⏪ Full Restore from File',
    '📂 ייבא קובץ גיבוי': '📂 Import Backup File',
    '➕ השלם חסרים מהקובץ': '➕ Restore Missing Items',
    '⏪ שחזור מלא מהקובץ': '⏪ Full Restore',
    '🗑️ סל מחזור למחיקות': '🗑️ Recently Deleted Trash',
    '0 בסל': '0 in trash',
    '♻️ שחזר הכל': '♻️ Restore All',
    'כל קריאה שנמחקת נשמרת כאן אוטומטית (עד 50 אחרונות בענן ובמכשיר) וניתנת לשחזור מלא בלחיצת כפתור — גם אחרי שעברו 5 שניות.': 'Deleted items are kept safely here (last 50 in cloud & device) and can be restored in one tap.',
    '📸 יצירת נקודת שחזור נעוצה עכשיו (נשמרת גם בענן):': '📸 Create a Pinned Restore Point Now (Cloud-Saved):',
    '📌 נעל גיבוי': '📌 Pin Snapshot',
    '⏪ מכונת זמן — נקודות שחזור אוטומטיות (מוגן מדריסה):': '⏪ Time Machine — Automatic Snapshots:',
    '🏆 השיא שמור תמיד': '🏆 Peak Protected',
    'כל שינוי ברשימת היעדים שומר אוטומטית נקודת חזרה לאחור (עד 20 גרסאות בענן ובמכשיר). הנקודה עם המספר הגבוה ביותר נשמרת מוגנת תמיד.': 'Every list edit saves an automatic rollback point (up to 20 versions). Your highest-count snapshot is always protected.',

    // Upcoming Schedule
    'כניסה לעריכת לו״ז': 'Unlock Schedule Editor',
    'לו״ז לימים הקרובים • נדרש קוד עריכה': 'Upcoming Schedule • Editor PIN Required',
    'הזן קוד גישה כדי לנהל ולעדכן את הלו״ז לימים הקרובים': 'Enter your editor PIN to add or modify scheduled jobs',
    'קוד עריכת לו״ז:': 'Schedule Editor PIN:',
    'התאמת תחום עסקי': 'Custom Industry Request',
    'בדיקת התאמה לשפת העסק שלך • 30 יום ניסיון חינם': 'Check setup fit for your business • 30-day free trial',
    '🎯 התחום שלכם לא מופיע ברשימה?': '🎯 Don\'t see your industry listed?',
    'שלח למפתח את פרטי העסק שלך ונבדוק התאמת תבנית ייעודית לשפת העסק שלך — באותה מתכונת של': 'Send your business details to the developer to check if we can tailor a dedicated setup for your workflow — starting with the same',
    '30 ימי ניסיון חינם': '30-day free trial',
    'לפני המשך במנוי.': 'before continuing on a subscription.',
    'שם מלא / שם העסק *': 'Your Name / Business Name *',
    'מה תחום הפעילות של העסק? *': 'What is your industry? *',
    'טלפון או אימייל לחזרה:': 'Phone or Email to reach you:',
    'ספר בקצרה מה תרצה לנהל באפליקציה (אופציונלי):': 'Briefly describe what you want to manage (optional):',
    'שלח בקשה בוואטסאפ': 'Send via WhatsApp',
    'שלח בקשה במייל': 'Send via Email',
    '📋 העתק פרטי בקשה': '📋 Copy Request Details',
    '✨ צריכים תחום עסקי אחר למחלקה? בקשו התאמה מהמפתח (30 יום חינם)': '✨ Need another industry for a department? Request custom setup (30 days free)',
    'עריכת לו״ז': 'Schedule Edit',
    'קוד עריכת לו״ז פעיל כרגע:': 'Current Schedule Editor PIN:',
    '✅ קוד עריכת לו״ז עודכן וסונכרן בהצלחה!': '✅ Schedule Editor PIN updated & synced!',
    '🔓 פתח עריכת לו״ז': '🔓 Unlock Schedule',
    '👁️ צפייה': '👁️ View Only',
    'תכנון לימים הקרובים • מסתנכרן בזמן אמת לענן': 'Upcoming jobs & stops • Live cloud sync',
    '🔒 עריכה': '🔒 Edit',
    '➕ הוספת עבודה ללו״ז לימים הקרובים': '➕ Schedule Upcoming Job',
    '✕ בטל עריכה': '✕ Cancel Edit',
    '📆 תאריך עבודה *': '📆 Scheduled Date *',
    'היום': 'Today',
    'מחר': 'Tomorrow',
    'מחרתיים': 'In 2 Days',
    '+3 ימים': '+3 Days',
    '🗺️ אזור (קובע מי יראה את הלו״ז) *': '🗺️ Region (controls who sees this) *',
    '🔍 חיפוש מהיר ל': '🔍 Quick Search ',
    '(אופציונלי):': '(optional):',
    'פתוחות ב': ' Open at ',
    'זה (אופציונלי):': ' (optional):',
    '⏰ שעה / חלון זמן (אופציונלי):': '⏰ Time / Window (optional):',
    '📋 פתח אוטומטית': '📋 Auto-create open',
    'במאגר עבור תכנון זה': 'in job queue for this entry',
    'בשמירה תיפתח משימה ותקושר ללו״ז (סימון ״בוצע״ יסגור את שתיהן יחד).': 'Saving creates a linked job automatically (marking done closes both).',
    'קטגוריה:': 'Category:',
    '✅ שמור בלו״ז וסנכרן לענן': '✅ Save to Schedule & Sync',
    'הצג גם ימים שעברו': 'Include past dates',
    '💬 שלח לו״ז בוואטסאפ': '💬 Share Schedule on WhatsApp',

    // Branding Modal & Toasts
    'מיתוג חברה וסנכרון צוות': 'Workspace Branding & Team Sync',
    'לוגו אישי, שם חברה, צבע מותג וקוד הזמנה לחיבור אנשי הצוות': 'Custom logo, business name, brand colors & team invite code',
    '🤝 קוד הזמנה לסנכרון כל צוות החברה:': '🤝 Team Invite Code (live sync across crew):',
    '💬 שלח הזמנת צוות בוואטסאפ': '💬 Send Team Invite on WhatsApp',
    '📋 העתק קישור הצטרפות לצוות': '📋 Copy Team Invite Link',
    'לוגו החברה:': 'Company Logo:',
    '📷 החלף לוגו': '📷 Change Logo',
    'הסר': 'Remove',
    'תחום פעילות / תבנית עבודה:': 'Industry Template:',
    '💾 שמור מיתוג והחל על כל הצוות': '💾 Save Branding & Apply to Team',
    '🔄 החלף חברה': '🔄 Switch Workspace',
    'החלק פעם נוספת לסגירה': 'Swipe back again to exit',
    'בוצע שינוי': 'Change saved',
    'הסנכרון לענן מושהה ל-': 'Cloud sync paused for ',
    'שניות': 's',
    '↩️ בטל פעולה (': '↩️ Undo (',
    'תמונה': 'Photo',

    // Install PWA Modal
    '📲 התקנת האפליקציה בטלפון': '📲 Install MultiOrder App',
    'התקנה כאפליקציה אמיתית על מסך הבית (ללא שורת כתובת)': 'Install to your home screen for a full-screen native app experience',
    '✅ הדפדפן זיהה את האפליקציה ומוכן להתקנה מיידית!': '✅ Ready for 1-tap installation!',
    '📲 לחץ כאן להתקנה עכשיו': '📲 Install App Now',
    '⚠️ פתחת את הקישור מתוך דפדפן פנימי (וואטסאפ / פייסבוק)': '⚠️ Opened inside an in-app browser (WhatsApp / Facebook)',
    'דפדפן פנימי של וואטסאפ לא מאפשר להתקין אפליקציות.': 'In-app browsers do not support app installation.',
    'מה עושים?': 'How to install:',
    'לחץ על': 'Tap the',
    '3 הנקודות (⋮)': '3 dots (⋮)',
    'בפינה העליונה של המסך.': 'in the top corner.',
    'בחר': 'Choose',
    '"פתח ב-Chrome"': '"Open in Chrome"',
    '(או "פתח בדפדפן").': '(or "Open in Safari / Browser").',
    'בתוך Chrome לחץ שוב על': 'Then tap',
    '📲 התקן': '📲 Install',
    'למעלה.': 'again.',
    'התקנה ידנית דרך תפריט Chrome באנדרואיד:': 'Manual install in Chrome / Safari:',
    'ודא שהעמוד פתוח בדפדפן': 'Make sure this page is open in',
    '(ולא בתוך וואטסאפ).': '(not inside WhatsApp).',
    'בפינה העליונה של Chrome.': 'in the browser toolbar.',
    '"התקנת אפליקציה"': '"Install App"',
    '(או': '(or',
    '"הוספה למסך הבית" ← "התקנה"': '"Add to Home Screen" → "Install"',
    'המתן 5 שניות — האייקון של': 'Wait 5 seconds — the icon for',
    'יופיע במסך הבית וברשימת האפליקציות.': 'will appear right on your home screen.',
    'הבנתי, סגור': 'Got It',

    // Billing, Subscriptions & Owner Account Modals
    '👑 מנוי, חבילות והפעלת רישיון': '👑 Subscription, Plans & License',
    'אותו מנוי עובד אוטומטית גם במחשב וגם באפליקציה בנייד': 'One subscription syncs seamlessly across Desktop & Mobile',
    'מצב המנוי הנוכחי:': 'Current Plan Status:',
    'ניסיון חינם (חבילת עסקים)': 'Free Trial (Business)',
    'ניהול קריאות תחזוקה בלי בלגן': 'Building Maintenance Without the Chaos',
    'עד 10 מבנים ולו״ז יומי בחינם לתמיד — מתחילים לעבוד מיד, בלי הרשמה ובלי אשראי': 'Up to 10 sites & daily schedule free forever — start immediately with no sign-up or credit card',
    '🚀 התחל בחינם ללא הרשמה': '🚀 Start Free Without Registration',
    '🔑 כבר יש לי חשבון': '🔑 I Already Have an Account',
    '💾 בגרסה ללא הרשמה הנתונים נשמרים מקומית במכשיר זה. לגיבוי בענן, צוותים וכלים מתקדמים ניתן להתחבר או לשדרג בכל רגע.': '💾 Without an account, data stays locally on this device. Sign in or upgrade anytime for cloud backup, teams & Pro tools.',
    'חזרה למסך הפתיחה': 'Back to Welcome',
    'התחבר כדי לגשת לעסק שלך בענן, לסנכרן צוות או להצטרף עם קוד הזמנה': 'Sign in to access your cloud workspace, sync your crew, or join with a team invite code',
    'סיום ושמירה במכשיר': 'Done & Save on Device',
    '☁️ סנכרון לענן וגיבוי אוטומטי': '☁️ Cloud Sync & Auto-Backup',
    'למנויים 👑': 'Paid Plans 👑',
    '👑 אזור פעילות 1 בחבילה הנוכחית • ריבוי אזורים נפתח למנויים': '👑 1 Region on current plan • Multiple regions unlock on Business',
    '👑 אזור פעילות 1 בחבילה הנוכחית • לריבוי אזורים שדרג לעסקים': '👑 1 Region on current plan • Upgrade for multiple regions',
    '👑 עוד אזורים במנוי': '👑 More regions on Business',
    '👑 הפעל סנכרון וגיבוי בענן': '👑 Enable Cloud Sync & Backup',
    'נשמר במכשיר • ניתן לבטל תוך ': 'Saved on device • Undo for ',
    'חינם (התחלה)': 'Free',
    'חינם • שדרג': 'Free • Upgrade',
    'חודשי': 'Monthly',
    'שנתי (חודשיים חינם)': 'Yearly (2 Months Free)',
    '🏢 מחלקות וחברות בארגון (עד 3 מחלקות תחת אותו מנוי Enterprise)': '🏢 Organization Branches (up to 3 departments on Enterprise)',
    'נהל עד 3 חברות או אגפי אחזקה בנפרד עם מעבר בלחיצה אחת': 'Manage up to 3 maintenance branches with 1-tap switching',
    '+ פתח מחלקה': '+ Add Department',
    '🔑 יש לך קוד הפעלה / רישיון?': '🔑 Have an Activation / License Code?',
    '📱 ניהול מנוי Google Play': '📱 Google Play Subscription',
    '🔄 שחזר רכישות מ-Google Play': '🔄 Restore Google Play Purchases',
    '⚙️ נהל או בטל מנוי ב-Google Play': '⚙️ Manage / Cancel in Google Play',
    'הפעל קוד': 'Activate',
    'מנוי, חבילות, ניסיון וקוד הפעלה': 'Subscription, Plans, Trial & License Key',
    'ניסיון': 'Trial',
    '🏢 מחלקות ותחומים בארגון': '🏢 Organization Departments',
    '+ ניהול מחלקות': '+ Manage',
    '☁️ חשבון בעל עסק (מחשב + אפליקציה)': '☁️ Owner Account (PC & Mobile Sync)',
    'התחבר עם אימייל וסיסמה כדי לפתוח את אותם עסקים ומנוי מכל מכשיר': 'Sign in with email & password to sync your workspaces across devices',
    'מחובר לחשבון בעל העסק:': 'Signed in as Owner:',
    'התנתק': 'Sign Out',
    '🔗 שייך את העסק הפתוח כרגע לחשבון שלי': '🔗 Link Current Workspace to My Account',
    '🏢 העסקים המסונכרנים שלי:': '🏢 My Synced Workspaces:',
    'התחברות': 'Sign In',
    'יצירת חשבון חדש': 'Create Account',
    'אימייל:': 'Email:',
    'סיסמה (מינימום 6 תווים):': 'Password (min. 6 characters):',
    'התחבר וסנכרן את העסקים שלי': 'Sign In & Sync My Workspaces',
    'יש לך כבר חשבון בעל עסק? התחבר לסנכרון מחשב + נייד': 'Already have an owner account? Sign in to sync PC & phone',
    'התחבר': 'Sign In',
    '☁️ כניסת בעל עסק (סנכרון מחשב ואפליקציה)': '☁️ Owner Sign In (Sync Desktop & Mobile)',
    'התחברות או הרשמה': 'Sign In or Create Account',
    'כדי לפתוח עסק, להצטרף לצוות או להיכנס למערכת יש להתחבר עם חשבון אישי': 'Sign in or register an account to create a business, join a team, or access your workspace',
    'המשך עם חשבון Google': 'Continue with Google',
    'או עם אימייל וסיסמה': 'or with Email & Password',
    'הרשמה חדשה': 'Create Account',
    'אימות סיסמה:': 'Confirm Password:',
    'התחבר לחשבון': 'Sign In to Account',
    'מחובר לחשבון:': 'Signed in as:',
    '🚪 התנתק': '🚪 Sign Out',
    '🧹 נקה מכשיר': '🧹 Wipe Device',
    '📱 עסקים שמורים במכשיר זה:': '📱 Workspaces Saved on This Device:',
    '🗑️ מחק הכל מהמכשיר': '🗑️ Wipe All from Device',
    '☁️ העסקים בחשבון הענן שלך:': '☁️ Your Cloud Account Workspaces:',
    'במנוי הנוכחי ניתן לפתוח עסק אחד בלבד': '1 Business Limit on Current Plan',
    '🏢 פתח את העסק הקיים שלי': '🏢 Open My Existing Business',
    '👑 שדרג ל-Enterprise': '👑 Upgrade to Enterprise',
    '🏢 החלף עסק / הצטרף לצוות עם קוד': '🏢 Switch Workspace / Join with Invite Code',
    '🗑️ מחק / הסר עסק זה מהמכשיר': '🗑️ Remove This Workspace from Device',
    '🗑️ הסר עסק מהמכשיר': '🗑️ Remove from Device',
    '🚪 התנתק מהחשבון': '🚪 Sign Out Account',
    '🗑️ הסר מהמכשיר': '🗑️ Remove from Device',
    'קובץ גיבוי מקומי': 'Local Backup File',
    'כל המבנים': 'All Sites',
    'רק עם משימות': 'Active Jobs Only',
    'לא נמצאה משימה פתוחה מתאימה': 'No Matching Open Job Found',
    'האם לפתוח משימה חדשה ולנתב אליה את הפריט?': 'Create a new job and link this item?',
    'לפריטים הבאים לא נמצאה משימה פתוחה מתאימה:': 'No matching open job found for these items:',

    // Cloud & Sync Status Modal
    'מצב חיבור וגיבוי בזמן אמת': 'Real-time cloud sync & backup status',
    'חיבור לענן': 'Cloud Status',
    'שינויים ממתינים': 'Pending Sync',
    'סנכרון אחרון': 'Last Synced',
    'אחסון ותמונות': 'Cloud Storage',
    '☁️ גיבוי אוטומטי': '☁️ Auto-Backup',
    'כל הנתונים והתמונות של העסק שלך מסתנכרנים אוטומטית בין כל המכשירים. במקרה של ניתוק אינטרנט, הפעולות נשמרות זמנית במכשיר ונשלחות אוטומטית כשהקליטה חוזרת.': 'All your workspace data and photos sync automatically across devices. If you go offline, changes are stored safely on your device and synced once reconnected.',

    // Dynamic strings from JS
    'אין הערות פתיחה נוספות': 'No additional notes',
    'לא צולמה תמונה': 'No photos yet',
    'כללי': 'General',
    'ללא יישוב': 'No City',
    'לא משויך': 'Unassigned',
    'ללא שיוך כרגע': 'Unassigned',
    'ללא כתובת': 'No address',
    'מלאי כללי / רכב': 'General Stock / Vehicle',
    'סל המחזור ריק — כל קריאה שתימחק בעתיד תישמר כאן אוטומטית לשחזור.': 'Trash is empty — any deleted items will appear here for easy recovery.',
    'עדיין לא נשמרו נקודות שחזור בציר הזמן': 'No restore snapshots saved yet',
    'אתמול': 'Yesterday',
    'לפני יומיים': '2d ago',
    'שמור': 'Save',
    'ערוך': 'Edit',
    'בחר': 'Select',
    '✓ נבחר': '✓ Selected',
    '✏️ עריכה': '✏️ Edit',
    '📍 כתובת': '📍 Address',
    '✏️ שם': '✏️ Rename',
    'עריכה מלאה': 'Full Edit',
    'עדכון וטיפול': 'Update',
    'עריכה': 'Edit',
    'עדכון': 'Update',
    'כרטיס': 'Card',
    'וואטסאפ': 'WhatsApp',
    'סיכום ביצוע:': 'Completion Notes:',
    'הערות מסירה:': 'Delivery Notes:',
    'סיכום ניקיון:': 'Cleaning Summary:',
    'סיכום עבודה:': 'Job Summary:',
    'מוצמד': 'Pinned',
    '⭐ מוצמד': '⭐ Pinned',
    '☆ הצמד': '☆ Pin',
    '⭐ רק שלי': '⭐ My Pinned',
    '🌍 כל המוסדות': '🌍 All Locations',
    '🌍 כל הארץ': '🌍 All Regions',
    '☆ קבע כבית': '☆ Set Home',
    '🏠 אזור בית': '🏠 Home Region',
    'הוסף עדכון / תמונה': 'Add Update / Photo',
    'כרטיס סגירה': 'Job Card',
    '📡 מיקום GPS מדויק': '📡 Exact GPS Pin',
    '📍 מיקום לפי יישוב': '📍 City Center Pin',
    '🧭 נווט Waze': '🧭 Navigate (Waze)',
    '🧭 נווט ליעד הבא': '🧭 Next Stop (Waze)',
    'נווט ליעד הבא': 'Next Stop (Waze)',
    '0 פתוחות': '0 active',
    'ללא מנהל': 'Unassigned',
    'ללא מנהל משויך': 'No manager assigned',
    'ארצי': 'All Regions',
    'ארצי (כל האזורים)': 'All Regions (National)',
    '✓ כבר נבחר': '✓ Selected',
    '+ בחר': '+ Add',
    'חלק חדש': 'New Item',
    'חדש': 'New',
    '+ הוסף כחסר': '+ Add Missing',
    '✅ נקנה — למסירה': '✅ Purchased',
    '🛒 לקנות': '🛒 To Buy',
    '✅ סמן כנקנה': '✅ Mark Purchased',
    '🔗 שנה קריאה': '🔗 Change Job',
    '🔗 שייך לקריאה': '🔗 Link to Job',
    'שמור שינויים': 'Save Changes',
    'שמור פרטי': 'Save Details',
    'צפה בפרטי המוצר, חבילות ומחירים': 'View Product Overview, Plans & Pricing',
    'תמחור': 'Pricing',
    'דף תמחור מלא': 'Full Pricing Page',
    'תנאי שימוש': 'Terms of Service',
    'מדיניות פרטיות': 'Privacy Policy',
    'מדיניות החזרים': 'Refund Policy',
    '30 יום ניסיון חינם • ביטול בכל עת ללא קנסות • תשלום מאובטח': '30-day free trial • Cancel anytime with zero fees • Secure checkout',
    'ביטול בכל עת ללא קנסות • החזר כספי מלא תוך 14 יום • תשלום מאובטח': '30-day free trial • Cancel anytime with zero fees • Secure checkout'
  };

  // ==================== PLACEHOLDER / TITLE EXACT MAP ====================
  const ATTR_EN = {
    'למשל: א.א. אחזקת מבנים / ניהול נכסים השומרון': 'e.g. Apex Facility Services / Metro Building Maintenance',
    'השם שלך': 'Your name (e.g. Arnold)',
    'למשל: מרכז / כל הארץ': 'e.g. Manhattan / Tri-State Area',
    'חיפוש מהיר...': 'Quick filter...',
    'יישוב / עיר': 'City / Borough',
    'שם היישוב': 'City / Borough',
    'רחוב ומספר בית, עיר': 'Street address, City, State',
    'רחוב ומספר, עיר': 'Street address, City',
    'כתובת מדויקת (רחוב ומספר)': 'Street address (e.g. 350 5th Ave)',
    'שם היעד / הנכס / הלקוח': 'Client / Site / Destination Name',
    'שם לקוח / מבנה - עיר | כתובת רחוב (אופציונלי)': 'Client Name - City | Street Address (optional)',
    'שם האזור החדש...': 'New region name (e.g. Brooklyn)...',
    'שם המנהל...': 'Manager name...',
    'נייד לוואטסאפ (למשל: 0501234567)': 'WhatsApp phone (e.g. 212-555-0199)',
    'שם איש צוות חדש...': 'New crew member name...',
    'שם איש קשר': 'Contact name',
    'למשל: *1234# / קומה 3 / שער צדדי': 'e.g. #1234 / Suite 4B / Loading Dock',
    'הנחיות גישה, חניה, שעות קבלה או דגשים קבועים...': 'Access notes, parking, receiving hours, or key info...',
    'הזן כותרת / פירוט...': 'Enter job title / details...',
    'הזן כותרת...': 'Enter title...',
    'כותרת...': 'Job title...',
    'הערות גישה, איש קשר או הנחיות נוספות...': 'Access instructions, contact person, or special notes...',
    'הקלד שם יישוב...': 'Type city name...',
    'הקלד שם חדש...': 'Enter new name...',
    'הזן קוד חדש': 'Enter new PIN',
    'הקלד שוב קוד חדש': 'Re-enter new PIN',
    'הזן שם פריט / ציוד / חבילה...': 'Enter item / supply / package name...',
    'הערה / מידה / פרטים (אופציונלי)...': 'Note / size / quantity details (optional)...',
    'הדבק רשימת פריטים — פריט בכל שורה (ניתן לציין כמות ושם יעד באותה שורה)': 'Paste list — one item per line (include quantity & client name if applicable)',
    'שם איש הצוות שסגר...': 'Completed by...',
    '🔍 הקלד פריט או הערה (משלים מהמאגר או מוסיף חדש)...': '🔍 Type item or note (auto-completes or adds new)...',
    '🔍 התחל להקליד שם חלק (משלים מהרשימה או מוסיף חדש למאגר)...': '🔍 Start typing item (auto-completes or saves new)...',
    'תאר בקצרה מה בוצע בשטח...': 'Briefly summarize what was completed...',
    'הדבק כאן הודעת וואטסאפ לקליטה אוטומטית...': 'Paste a WhatsApp message here to auto-parse...',
    'צלם דף, העלה PDF או הדבק כאן רשימה (שורה לכל פריט)...': 'Snap a photo, upload PDF, or paste a list (one item per line)...',
    'סמן לפחות פריט אחד מהרשימה למעלה...': 'Select at least one item from the list above...',
    '+ הוסף פריט אישי להעמסה...': '+ Add custom item to load...',
    'שם הכלל...': 'Rule name (e.g. Heavy Boxes / AC Service)...',
    'מילות מפתח מופרדות בפסיק...': 'Comma-separated keywords...',
    'פריטים להעמסה מופרדים בפסיק...': 'Comma-separated gear/supplies to load...',
    '🔍 חפש כלל או חומר במילון...': '🔍 Search rules or supplies...',
    'הזן הערה או פרטים נוספים לצוות...': 'Add a note or extra details for the crew...',
    'סיכום ביצוע שיופיע בכרטיס...': 'Completion summary shown on the branded card...',
    'תיאור קצר לנקודת השחזור...': 'Short note for this restore point...',
    'למשל: 08:30 / בוקר / אחה״צ': 'e.g. 8:30 AM / Morning / 2–4 PM',
    'פירוט המשימה...': 'Job description...',
    '🔍 חיפוש מהיר לפי שם, כתובת, יישוב או פירוט...': '🔍 Quick search by name, address, city, or details...',
    '🔍 חיפוש מהיר לפי שם, כתובת, יישוב, אזור או פירוט...': '🔍 Search by client, address, city, region, or job...',
    '🔍 חיפוש לפי שם, כתובת, עיר, אזור או פירוט...': '🔍 Search by client, address, city, region, or job...',
    '🔍 חיפוש מהיר לפי שם, יישוב או כתובת...': '🔍 Search by name, city, or street address...',
    '🔍 חיפוש מהיר לפי כותרת, יעד, כתובת או מזהה...': '🔍 Search by title, client, address, or ID...',
    '🔍 חפש פריט, יעד, יישוב או קטגוריה...': '🔍 Search item, client, city, or category...',
    '🔍 חפש שם, יישוב או כתובת...': '🔍 Search name, city, or address...',
    '🔍 סנן ברירת מחדל...': '🔍 Filter default...',
    '🔍 הקלד חלק משם, רחוב או יישוב...': '🔍 Type name, street, or city...',
    '🔍 חפש לפי פירוט, יעד, יישוב או מזהה...': '🔍 Search by job, client, city, or ID...',
    '🔍 הקלד שם, רחוב או יישוב...': '🔍 Type name, street, or city...',
    '🔍 הקלד חלק משם היעד או הרחוב...': '🔍 Type part of name or street...',
    '🔍 סנן לפי כותרת, סטטוס או מזהה...': '🔍 Filter by title, status, or ID...',
    'הקלד שם, יישוב או רחוב...': 'Type name, city, or street...',
    'סטטוס סנכרון ענן': 'Cloud sync status',
    'רענן וסנכרן נתונים': 'Refresh & sync data',
    'תפריט כלים, הגדרות ותפקיד': 'Menu, tools & settings',
    'הצג את כל הארץ': 'Fit all pins on map',
    'החלף סוג מפה (בהיר / רחובות / לוויין)': 'Switch map style (Light / Streets / Satellite)',
    'מאתר נ.צ. מדויקות לפי כתובות רחוב ושומר בענן': 'Pinpoint exact GPS coordinates from street addresses',
    'הצמדה לפתיחה ישירה': 'Pin for instant access',
    'העבר ליעד אחר': 'Transfer to another destination',
    'ערוך פרטים וכתובת': 'Edit details & address',
    'שם המחלקה / החברה החדשה (למשל: אחזקת מבנים צפון)...': 'New branch name (e.g. North Facilities)...',
    'הזן שם מלא או שם עסק': 'Enter your name or business name',
    'הקלד את תחום העסק שלך': 'Enter your business industry',
    'טלפון או אימייל': 'Phone or email',
    'פרטים נוספים על אופי העבודה (אופציונלי)': 'Additional details about your workflow (optional)',
    'הזן קוד מנהל לעריכת הכותרת': 'Manager PIN required to edit title',
    'העתק קישור לאפליקציה': 'Copy app link',
    'אפס את כל סימוני ההעמסה': 'Reset all checkmarks',
    'תמונה קודמת': 'Previous photo',
    'תמונה הבאה': 'Next photo',
    'לוגו': 'Logo',
    'לוגו החברה': 'Company Logo',
    'תצוגה מוגדלת': 'Zoomed photo',
    'תצוגה מקדימה לוגו': 'Logo preview',
    'תצוגה מקדימה של כרטיס העבודה': 'Branded job card preview'
  };

  // ==================== REGEX PATTERNS FOR DYNAMIC HEBREW STRINGS ====================
  const REGEX_EN = [
    [/^כל האזורים\s*\((\d+)\)$/, 'All Regions ($1)'],
    [/^כל האזורים$/, 'All Regions'],
    [/^כל היישובים באזור\s*\((\d+)\)$/, 'All Cities in Region ($1)'],
    [/^כל היישובים\s*\((\d+)\)$/, 'All Cities ($1)'],
    [/^כל הצוות\s*\((\d+)\)$/, 'All Crew ($1)'],
    [/^כל המנהלים\s*\((\d+)\)$/, 'All Managers ($1)'],
    [/^כל סדרני ההפצה\s*\((\d+)\)$/, 'All Dispatchers ($1)'],
    [/^כל מנהלי העבודה\s*\((\d+)\)$/, 'All Supervisors ($1)'],
    [/^כל מנהלי האזור\s*\((\d+)\)$/, 'All Regional Managers ($1)'],
    [/^כל מנהלי התפעול\s*\((\d+)\)$/, 'All Ops Managers ($1)'],
    [/^🌍 כל הארץ\s*\((\d+)\)$/, '🌍 All Regions ($1)'],
    [/^🌍 כל הארץ\s*\(ללא אזור בית קבוע\)$/, '🌍 All Regions (no fixed home region)'],
    [/^🌍 כל הארץ\s*\(קבל התראות מכל האזורים\)$/, '🌍 All Regions (alerts from everywhere)'],
    [/^🏠 אזור הבית:\s*(.+)$/, '🏠 Home Region: $1'],
    [/^🏠 רק\s+(.+)$/, '🏠 Only $1'],
    [/^🏠 אזור\s+(.+)$/, '🏠 $1'],
    [/^🗺️ אזור\s+(.+)$/, '🗺️ $1'],
    [/^🏠 אוטומטי לפי אזור הבית שלי(.*)$/, '🏠 Auto (by my Home Region$1)'],
    [/^🏠 לפתיחה ישירה על האזור שלך, בחר אזור בית:$/, '🏠 Set a Home Region to open straight to your area:'],
    [/^בחר אזור בית\.\.\.$/, 'Select Home Region...'],
    [/^(\d+)\s+נבחרו$/, '$1 selected'],
    [/^מציג\s+(\d+)\s+(.+)$/, 'Showing $1 $2'],
    [/^נבחרו\s+(\d+)\s+מתוך\s+(\d+)$/, 'Selected $1 of $2'],
    [/^(\d+)\s+מתוך\s+(\d+)$/, '$1 of $2'],
    [/^(\d+)\s*\/\s*(\d+)\s+טופלו\s*\((\d+)%\)$/, '$1/$2 completed ($3%)'],
    [/^(\d+)\s+לטיפול$/, '$1 active'],
    [/^(\d+)\s+פעילות$/, '$1 active'],
    [/^✅\s*(\d+)\s+סגורות$/, '✅ $1 completed'],
    [/^(\d+)\s+סגורות$/, '$1 completed'],
    [/^🔴\s*(\d+)\s+(דחופה|דחופות)$/, '🔴 $1 urgent'],
    [/^(\d+)\s+פעילות\s*\/\s*(\d+)\s+(.+)$/, '$1 active / $2 $3'],
    [/^📅 נפתחה:\s*(.+)$/, '📅 Opened: $1'],
    [/^⏱️ היום$/, '⏱️ Today'],
    [/^⏱️ אתמול$/, '⏱️ Yesterday'],
    [/^⏱️ לפני יומיים$/, '⏱️ 2d ago'],
    [/^⏱️ פתוחה\s+(\d+)\s+ימים$/, '⏱️ Open $1d'],
    [/^🔥 פתוחה\s+(\d+)\s+ימים$/, '🔥 Open $1d'],
    [/^🚨 חריגה דחופה • פתוחה\s+(\d+)\s+ימים$/, '🚨 Overdue Urgent • $1d'],
    [/^🚨 חריגה דחופה • מעל\s+(\d+)\s+שעות$/, '🚨 Overdue Urgent • $1h+'],
    [/^✅ נסגרה\s*(.+?)\s+ע״י\s+(.+)$/, '✅ Closed $1 by $2'],
    [/^✅ נסגרה\s*(.+)$/, '✅ Closed $1'],
    [/^תור סנכרון\s*\((\d+)\)$/, 'Sync Queue ($1)'],
    [/^-- נא לבחור (.+) --$/, '-- Select $1 --'],
    [/^\+ הקלד שם (.+) אחר\.\.\.$/, '+ Enter a new $1...'],
    [/^\+ הקלד יישוב אחר\.\.\.$/, '+ Type another city...'],
    [/^לא נמצא (.+) תואם — הקלד חדש\.\.\.$/, 'No match — type a new $1...'],
    [/^בחר (.+) — הכל\s*\((\d+)\)\s*\*$/, 'Select $1 — All ($2) *'],
    [/^בחר (.+) באזור (.+)\s*\((\d+)\)\s*\*$/, 'Select $1 in $2 ($3) *'],
    [/^בחר (.+) ב(.+)\s*\((\d+)\)\s*\*$/, 'Select $1 in $2 ($3) *'],
    [/^תוצאות חיפוש מכל הארץ\s*\((\d+)\)\s*\*$/, 'Search Results ($1) *'],
    [/^📍 מסונן ליישוב:\s*(.+)$/, '📍 City: $1'],
    [/^(.+)\s+\(ללא כתובת רחוב\)$/, '$1 (no street address)'],
    [/^זיהוי אוטומטי מהדוח$/, 'Auto-detect from text'],
    [/^(\d+)\s+בענן$/, '$1 in cloud'],
    [/^(\d+)\s+בסל$/, '$1 in trash'],
    [/^💬 שלח טקסט\s*\((\d+)\)$/, '💬 Send Text ($1)'],
    [/^🖼️ כרטיס ממותג\s*\((\d+)\)$/, '🖼️ Branded Card ($1)'],
    [/^⚡ עבור מיד ל(.+)$/, '⚡ Switch to $1'],
    [/^🔓 כניסה ל(.+)$/, '🔓 Sign in as $1'],
    [/^✅ תפקיד (.+) כבר מאומת במכשיר — אין צורך להזין קוד שוב$/, '✅ $1 is already verified on this device — no PIN needed'],
    [/^✅ אתה כבר במצב (.+) \(שמור במכשיר\) — לחץ למעלה על תפקיד אחר למעבר מיידי$/, '✅ Already signed in as $1 — tap another role above to switch'],
    [/^✅ קוד (.+) עודכן וסונכרן בהצלחה!$/, '✅ $1 PIN updated & synced!'],
    [/^קוד (.+) פעיל כרגע:$/, 'Current $1 PIN:'],
    [/^דווח\s+(.+)$/, 'Share $1'],
    [/^העבר\s+(.+)$/, 'Transfer $1'],
    [/^החלף\s+(.+)$/, 'Change $1'],
    [/^נהל\s+(.+)$/, 'Manage $1'],
    [/^הצמד\s+(.+)$/, 'Pin $1'],
    [/^⭐ הצמד\s+(.+)$/, '⭐ Pin $1'],
    [/^(\d+)\s+פריטים$/, '$1 items'],
    [/^(\d+)\s+פריט$/, '$1 item'],
    [/^(\d+)\s+תחנות הושלמו • (\d+)\s+(.+)\s+נותרו$/, '$1 stops done • $2 $3 remaining'],
    [/^(\d+)\/(\d+)\s+תחנות הושלמו • (\d+)\s+(.+)\s+נותרו$/, '$1/$2 stops done • $3 $4 remaining'],
    [/^🎯 היעד הבא במסלול \(תחנה #(\d+)\):$/, '🎯 Next Stop (#$1):'],
    [/^הועמסו (\d+) מתוך (\d+) פריטים(.*)$/, 'Loaded $1 of $2 items$3'],
    [/^צ׳ק-ליסט העמסה לרכב:\s*(\d+) חובה \+ (\d+) גיבוי$/, 'Vehicle Loadout: $1 required + $2 backup'],
    [/^כל הציוד והחומרים הועמסו לרכב!$/, 'All gear & supplies loaded!'],
    [/^🔑 קוד כניסה:\s*(.+)$/, '🔑 Access Code: $1'],
    [/^🕒 טרם תועדו פעולות קודמות.*$/, '🕒 No previous history recorded'],
    [/^🕒 טיפול אחרון:\s*(.+)$/, '🕒 Last completed: $1'],
    [/^⚠️ לא הוגדרה כתובת \/ GPS.*$/, '⚠️ No street address or GPS pin set'],
    [/^📍 נ\.צ\. GPS שמורות\s*(.+)$/, '📍 Saved GPS Pin $1'],
    [/^🔗 קישור ניווט שמור$/, '🔗 Saved Navigation Link'],
    [/^📦 כללי \/ חיפוש .*$/, '📦 General / Auto-Match Across All Regions'],
    [/^📦 כללי \/ ללא .*$/, '📦 General Stock / No Specific Site'],
    [/^🔍 זיהוי מוסד אוטומטי מכל שורה.*$/, '🔍 Auto-detect destination from each line'],
    [/^📦 מלאי כללי \/ רכב$/, '📦 General Stock / Vehicle'],
    [/^⚠️ בחר .*$/, '⚠️ Select destination...'],
    [/^➕ הוסף (\d+) (פריט|פריטים) לרשימת הקניות$/, '➕ Add $1 item(s) to list'],
    [/^✅ הוסף (\d+) (פריט|פריטים) לרשימת הקניות$/, '✅ Add $1 item(s) to list'],
    [/^✅ אשר והכנס (\d+)\s+(.+)\s+לאפליקציה$/, '✅ Confirm & Import $1 $2'],
    [/^☑️ סמן אישור בדיקת פרטים למעלה\s*\((\d+)\s+(.+)\)$/, '☑️ Check confirmation box above ($1 $2)'],
    [/^⚠️ חובה לבחור (.+) ל-(\d+) פריטים לפני אישור$/, '⚠️ Select a $1 for $2 item(s) first'],
    [/^לא נבחרו סעיפים להכנסה$/, 'No items selected'],
    [/^➕ השלם (\d+) חסרים מהקובץ$/, '➕ Restore $1 Missing from File'],
    [/^➕ השלם חסרים \(0\)$/, '➕ Restore Missing (0)'],
    [/^➕ השלם מהקובץ \(ריק\)$/, '➕ Restore from File (Empty)'],
    [/^♻️ שחזר קריאה זו$/, '♻️ Restore Item'],
    [/^⏪ שחזור מלא$/, '⏪ Full Restore'],
    [/^✓ כל המוסדות קיימים$/, '✓ All Sites Present'],
    [/^🏆 שיא מוגן$/, '🏆 Peak Protected'],
    [/^📌 נעוץ$/, '📌 Pinned'],
    [/^נקודת בסיס ראשונית\s*\((\d+).*?\)$/, 'Initial Baseline ($1 sites)'],
    [/^לפני:\s*(.+)$/, 'Before: $1'],
    [/^📍 דייק כתובות\s*\((\d+)\)$/, '📍 Geocode Addresses ($1)'],
    [/^🔄 העבר אל:\s*(.+)$/, '🔄 Transfer to: $1'],
    [/^בחר (.+) חדש מהרשימה$/, 'Select a new $1 from the list'],
    [/^💬 וואטסאפ ל(.+)$/, '💬 WhatsApp $1'],
    [/^💬 שלח טקסט לוואטסאפ$/, '💬 Send via WhatsApp'],
    [/^סגור רשימה ▼$/, 'Hide List ▲'],
    [/^בחר קריאות ◀$/, 'Select Jobs ▶'],
    [/^(\d+)\s+([^0-9\s].*)\s+בכרטיס$/, '$1 $2 on card'],
    [/^נפתחה קריאה:\s*(.+)$/, 'Created: $1'],
    [/^עודכנה קריאה:\s*(.+)$/, 'Updated: $1'],
    [/^נמחק:\s*(.+)$/, 'Deleted: $1'],
    [/^נפתח (.+?):\s*(.+)$/, 'Created: $2'],
    [/^עודכן (.+?):\s*(.+)$/, 'Updated: $2'],
    [/^נוסף (.+?):\s*(.+)$/, 'Added: $2'],
    [/^נמחק (.+?):\s*(.+)$/, 'Deleted: $2'],
    [/^הוסר (.+?):\s*(.+)$/, 'Removed: $2'],
    [/^הועבר אל\s+(.+)$/, 'Transferred to $1']
  ];

  // Safe UI-only cleanup replacements (never mangles freeform Hebrew user text)
  const MIXED_CLEANUP_EN = [
    ['כל היעדים', 'All Destinations'],
    ['כל הנכסים', 'All Properties'],
    ['כל המבנים', 'All Sites'],
    ['כל הגינות', 'All Properties'],
    ['אזור:', 'Region:'],
    ['יישוב:', 'City:'],
    ['כתובת:', 'Address:'],
    ['סטטוס:', 'Status:'],
    ['דחיפות:', 'Priority:'],
    ['צוות:', 'Crew:'],
    ['מנהל:', 'Manager:'],
    ['סה״כ', 'Total'],
    ['מתוך', 'of'],
    ['בסבב היום', 'On Route'],
    ['במסלול היום', 'On Route'],
    ['◀', '▶']
  ];

  function detectInitialLang() {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'he') return saved;
    } catch (e) {}
    try {
      const org = window.TenantEngine && window.TenantEngine.getActiveOrg && window.TenantEngine.getActiveOrg();
      if (org && (org.lang === 'en' || org.lang === 'he')) return org.lang;
    } catch (e) {}
    const navLang = (navigator.language || '').toLowerCase();
    if (navLang.startsWith('he') || navLang.startsWith('iw')) return 'he';
    if (navLang.startsWith('en')) return 'en';
    return 'he';
  }

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  function isRtl() {
    return currentLang !== 'en';
  }

  function getDir() {
    return isEn() ? 'ltr' : 'rtl';
  }

  function t(key, vars = null) {
    const entry = DICT[key];
    let out = entry ? (entry[currentLang] || entry.he || key) : key;
    if (vars && typeof vars === 'object') {
      Object.keys(vars).forEach(k => {
        out = out.split('{' + k + '}').join(String(vars[k] ?? ''));
      });
    }
    return out;
  }

  function tr(str) {
    if (!isEn() || !str) return str;
    const raw = String(str);
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    // Fast skip if no Hebrew characters and no RTL arrow
    if (!/[\u0590-\u05FF◀]/.test(trimmed)) return raw;

    if (EXACT_EN[trimmed]) {
      const mapped = EXACT_EN[trimmed];
      return raw.replace(trimmed, () => mapped);
    }
    if (ATTR_EN[trimmed]) {
      const mapped = ATTR_EN[trimmed];
      return raw.replace(trimmed, () => mapped);
    }

    for (let i = 0; i < REGEX_EN.length; i++) {
      const [rx, repl] = REGEX_EN[i];
      if (rx.test(trimmed)) {
        let res = trimmed.replace(rx, repl);
        if (/[\u0590-\u05FF◀]/.test(res)) {
          res = applyMixedCleanup(res);
        }
        return raw.replace(trimmed, () => res);
      }
    }

    // Fallback cleanup only for short UI labels (<= 40 chars) so user paragraphs are never mangled
    if (trimmed.length <= 40) {
      const cleaned = applyMixedCleanup(trimmed);
      if (cleaned !== trimmed) {
        return raw.replace(trimmed, () => cleaned);
      }
    }
    return raw;
  }

  function applyMixedCleanup(s) {
    let out = s;
    for (let i = 0; i < MIXED_CLEANUP_EN.length; i++) {
      const [from, to] = MIXED_CLEANUP_EN[i];
      if (out.includes(from)) out = out.split(from).join(to);
    }
    return out;
  }

  function priorityLabel(p) {
    if (!isEn()) return p || 'רגילה';
    if (p === 'דחופה') return 'Urgent';
    if (p === 'גבוהה') return 'High';
    return 'Normal';
  }

  function formatDateShort(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    if (isEn()) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
    }
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(d.getFullYear()).slice(-2);
    return `${dd}/${mm}/${yy}`;
  }

  function formatDateTimeShort(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    if (isEn()) {
      return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    }
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(d.getFullYear()).slice(-2);
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm}/${yy} ${hh}:${mi}`;
  }

  function formatRelativeDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const targetStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((todayStart - targetStart) / (1000 * 60 * 60 * 24));
    if (isEn()) {
      const base = formatDateShort(isoStr);
      const rel = diffDays === 0
        ? 'Today'
        : (diffDays === 1 ? 'Yesterday' : (diffDays === -1 ? 'Tomorrow' : (diffDays > 1 ? `${diffDays}d ago` : `In ${Math.abs(diffDays)}d`)));
      return `${base} (${rel})`;
    }
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const rel = diffDays === 0
      ? 'היום'
      : (diffDays === 1 ? 'אתמול' : (diffDays === -1 ? 'מחר' : (diffDays > 1 ? `לפני ${diffDays} ימים` : `בעוד ${Math.abs(diffDays)} ימים`)));
    return `${dd}/${mm}/${yyyy} (${rel})`;
  }

  function normalizePhoneForWa(rawPhone) {
    const rawStr = String(rawPhone || '').trim();
    const digits = rawStr.replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (rawStr.startsWith('+') && digits.length >= 10) return digits;
    if (digits.startsWith('972') && digits.length >= 11) return digits;
    if (digits.startsWith('1') && digits.length === 11) return digits;
    if ((digits.startsWith('05') || digits.startsWith('07')) && digits.length === 10) return '972' + digits.slice(1);
    if (/^0[23489]\d{7}$/.test(digits)) return '972' + digits.slice(1);
    if (digits.length === 10 && /^[2-9]/.test(digits)) return '1' + digits;
    if (digits.startsWith('0') && !isEn()) return '972' + digits.slice(1);
    return isEn() ? digits : ('972' + digits);
  }

  // ==================== SAFE REVERSIBLE DOM TRANSLATOR ====================
  function translateSubtree(root) {
    if (!root || isApplying) return;
    isApplying = true;
    try {
      const enMode = isEn();
      const skipIds = new Set();

      const walk = (node) => {
        if (!node) return;
        if (node.nodeType === 3) {
          // Text node
          const parent = node.parentElement;
          if (!parent) return;
          const tag = parent.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'TEXTAREA') return;
          if (parent.closest && parent.closest('[data-no-i18n]')) return;

          if (enMode) {
            const cur = node.nodeValue || '';
            if (/[\u0590-\u05FF◀]/.test(cur)) {
              const isTempFeedback = cur.trim() === '✅ הועתק!' || cur.trim() === '✅ קישור צוות הועתק!';
              if (!isTempFeedback && (node.__moHeOrig === undefined || cur !== node.__moLastTranslated)) {
                node.__moHeOrig = cur;
              }
              const translated = tr(cur);
              if (translated !== cur) {
                node.__moLastTranslated = translated;
                node.nodeValue = translated;
              }
            }
          } else {
            if (node.__moHeOrig !== undefined && node.nodeValue !== node.__moHeOrig) {
              node.nodeValue = node.__moHeOrig;
            }
          }
          return;
        }

        if (node.nodeType !== 1) return;
        if (skipIds.has(node.id) || node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
        if (node.hasAttribute && node.hasAttribute('data-no-i18n')) return;

        // Translate attributes (placeholder, title, aria-label, alt)
        ['placeholder', 'title', 'aria-label', 'alt'].forEach(attr => {
          if (!node.hasAttribute(attr)) return;
          const val = node.getAttribute(attr) || '';
          const origKey = '__moAttrHe_' + attr;
          if (enMode) {
            if (/[\u0590-\u05FF◀]/.test(val)) {
              node[origKey] = val;
              const mapped = ATTR_EN[val.trim()] || tr(val);
              if (mapped && mapped !== val) node.setAttribute(attr, mapped);
            }
          } else {
            if (node[origKey] !== undefined && val !== node[origKey]) {
              node.setAttribute(attr, node[origKey]);
            }
          }
        });

        const children = node.childNodes;
        for (let i = 0; i < children.length; i++) {
          walk(children[i]);
        }
      };

      walk(root);
    } finally {
      isApplying = false;
    }
  }

  let pendingNodes = new Set();

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      if (!isEn() || isApplying) return;
      for (let i = 0; i < mutations.length; i++) {
        const added = mutations[i].addedNodes;
        for (let j = 0; j < added.length; j++) {
          const nd = added[j];
          if (nd && (nd.nodeType === 1 || nd.nodeType === 3)) {
            pendingNodes.add(nd);
          }
        }
      }
      if (!pendingNodes.size) return;
      if (observerTimer) clearTimeout(observerTimer);
      observerTimer = setTimeout(() => {
        observerTimer = null;
        if (!isEn()) { pendingNodes.clear(); return; }
        const batch = Array.from(pendingNodes);
        pendingNodes.clear();
        for (let i = 0; i < batch.length; i++) {
          const nd = batch[i];
          if (nd && nd.isConnected) {
            translateSubtree(nd);
          }
        }
      }, 45);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: false });
  }

  function updateLanguageSwitchersUi() {
    const en = isEn();
    const pillLabel = en ? '🇮🇱 עב' : '🇺🇸 EN';
    const fullLabel = en ? '🇺🇸 English (US)' : '🇮🇱 עברית';
    document.querySelectorAll('[data-lang-toggle-btn]').forEach(btn => {
      btn.textContent = pillLabel;
      btn.title = en ? 'Switch to Hebrew (עברית)' : 'Switch to English (US)';
    });
    document.querySelectorAll('[data-lang-current-badge]').forEach(el => {
      el.textContent = fullLabel;
    });
    document.querySelectorAll('[data-lang-select]').forEach(sel => {
      sel.value = currentLang;
    });
  }

  function applyDirectionAndFonts() {
    document.documentElement.lang = currentLang;
    document.documentElement.dir = getDir();
    document.body && document.body.classList.toggle('mo-lang-en', isEn());
    updateLanguageSwitchersUi();
  }

  function setLang(langCode, options = {}) {
    const next = (langCode === 'en') ? 'en' : 'he';
    currentLang = next;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch (e) {}

    if (options.saveToOrg && window.TenantEngine && window.TenantEngine.getActiveOrg) {
      const org = window.TenantEngine.getActiveOrg();
      if (org) {
        org.lang = next;
        window.TenantEngine.setActiveOrg(org);
        if (typeof sb !== 'undefined' && sb && window.TenantEngine.syncActiveOrgToCloud) {
          window.TenantEngine.syncActiveOrgToCloud(sb);
        }
      }
    }

    applyDirectionAndFonts();

    if (window.TenantEngine && window.TenantEngine.applyBrandingToDom) {
      window.TenantEngine.applyBrandingToDom();
    }
    if (typeof updateEditModeUi === 'function' && typeof isAuthenticatedSession !== 'undefined' && isAuthenticatedSession) {
      updateEditModeUi(true);
    }
    if (typeof syncDirectoryControls === 'function' && typeof isAuthenticatedSession !== 'undefined' && isAuthenticatedSession) {
      syncDirectoryControls();
    }
    if (typeof renderAll === 'function' && typeof isAuthenticatedSession !== 'undefined' && isAuthenticatedSession) {
      renderAll();
    }
    // Re-render open onboarding/branding/billing modals if visible
    if (window.TenantEngine && window.TenantEngine.refreshVisibleSetupOrBranding) {
      window.TenantEngine.refreshVisibleSetupOrBranding();
    }
    if (window.BillingEngine && window.BillingEngine.refreshUi) {
      window.BillingEngine.refreshUi();
      if (window.BillingEngine.reRenderIfOpen) {
        window.BillingEngine.reRenderIfOpen();
      }
    }
    if (window.BorisAssistant && window.BorisAssistant.refreshUi) {
      window.BorisAssistant.refreshUi();
    }

    if (document.body) {
      translateSubtree(document.body);
      setTimeout(() => { if (document.body) translateSubtree(document.body); }, 90);
    }
  }

  function toggleLang() {
    setLang(isEn() ? 'he' : 'en', { saveToOrg: false });
  }

  function init() {
    currentLang = detectInitialLang();
    applyDirectionAndFonts();
    startObserver();
    if (isEn()) {
      translateSubtree(document.body);
    }
  }

  // Wrap alert & confirm cleanly so runtime dialogs speak native English when in EN mode
  const _origAlert = window.alert ? window.alert.bind(window) : null;
  const _origConfirm = window.confirm ? window.confirm.bind(window) : null;

  function translateDialogMessage(msg) {
    if (!isEn()) return msg;
    const s = String(msg || '');
    const dialogMap = [
      ['נא להזין את שם החברה או העסק.', 'Please enter your company or business name.'],
      ['נא להזין שם חברה.', 'Please enter a company name.'],
      ['נא להזין קוד הצטרפות של החברה', 'Please enter your team invite code.'],
      ['לא נמצאה חברה עם קוד ההזמנה הזה. בדוק את הקוד ונסה שוב.', 'No workspace found with that invite code. Please check and try again.'],
      ['לא נמצאה חברה עם קוד ההזמנה הזה.', 'No workspace found with that invite code.'],
      ['נא לכתוב הערה קצרה או לצרף תמונה לפני השליחה.', 'Please add a short note or attach a photo before sending.'],
      ['נא לסמן תחילה את תיבת האישור שעברת על כל הפרטים לפני ההעלאה לאפליקציה.', 'Please check the confirmation box above before importing.'],
      ['לנקות את כל התחנות מהסבב של היום?', 'Clear all stops from today\'s route?'],
      ['למחוק את הקריאה', 'Delete'],
      ['האם אתה בטוח שברצונך לנקות הכל?', 'Are you sure you want to clear everything?']
    ];
    for (const [he, en] of dialogMap) {
      if (s === he) return en;
      if (s.includes(he)) return tr(s.replace(he, en));
    }
    return tr(s);
  }

  if (_origAlert) {
    window.alert = function (msg) {
      return _origAlert(translateDialogMessage(msg));
    };
  }
  if (_origConfirm) {
    window.confirm = function (msg) {
      return _origConfirm(translateDialogMessage(msg));
    };
  }

  currentLang = detectInitialLang();

  return {
    SUPPORTED_LANGS,
    init,
    getLang,
    isEn,
    isRtl,
    getDir,
    setLang,
    toggleLang,
    t,
    tr,
    priorityLabel,
    formatDateShort,
    formatDateTimeShort,
    formatRelativeDate,
    normalizePhoneForWa,
    translateSubtree,
    updateLanguageSwitchersUi
  };
})();
