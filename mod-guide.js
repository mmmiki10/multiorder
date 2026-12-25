// MultiOrder Smart Interactive Guide, Feature Encyclopedia & Live Spotlight Tour (mod-guide.js v1.0)
// Lazy-loaded on demand (0 KB initial startup overhead). Bilingual HE/EN, Role-Aware, Mobile-First.
window.MultiOrderGuide = (function () {
  const EXPLORED_KEY = 'mo_guide_explored_v1';
  const TOUR_DONE_KEY = 'mo_guide_tour_done_v1';
  const PROMPT_DISMISSED_KEY = 'mo_guide_prompt_dismissed_v1';

  let hubTab = 'features'; // 'features' | 'checklist' | 'tour'
  let activeCat = 'all';
  let searchQuery = '';
  let expandedFeatureId = '';
  let spotlightSteps = [];
  let spotlightIdx = 0;
  let spotlightActive = false;
  let resizeHandler = null;
  let keyHandler = null;

  function isEn() {
    return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
  }

  function esc(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function escA(str) {
    if (typeof escapeAttr === 'function') return escapeAttr(str);
    return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getRoleKey() {
    if (typeof editMode === 'undefined') return 'manager';
    if (editMode === 'manager') return 'manager';
    if (editMode === 'teacher') return 'teacher';
    return 'tech';
  }

  function getExploredSet() {
    try {
      const raw = localStorage.getItem(EXPLORED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (e) {
      return new Set();
    }
  }

  function markFeatureExplored(id) {
    if (!id) return;
    const set = getExploredSet();
    set.add(id);
    try {
      localStorage.setItem(EXPLORED_KEY, JSON.stringify(Array.from(set)));
    } catch (e) {}
  }

  function markPromptSeen() {
    try { localStorage.setItem(PROMPT_DISMISSED_KEY, '1'); } catch (e) {}
    const host = document.getElementById('smartGuidePromptHost');
    if (host) {
      host.classList.add('hidden');
      host.innerHTML = '';
    }
  }

  // ==================== COMPLETE FEATURE CATALOG (ALL 16 FEATURES) ====================
  const FEATURES = [
    {
      id: 'tickets_create',
      cat: 'field',
      icon: '➕',
      roles: ['manager', 'tech', 'teacher'],
      title_he: 'פתיחת קריאה ותמונות לפני / אחרי',
      title_en: 'Open Work Orders & Before/After Photos',
      short_he: 'פתיחת קריאת שירות מסודרת תוך שניות עם עד 3 תמונות לפני ו-3 אחרי.',
      short_en: 'Log a structured work order in seconds with up to 3 before & 3 after photos.',
      steps_he: [
        'בחר מבנה, כתוב בקצרה את התקלה ובחר תחום (אינסטלציה, חשמל, מיזוג וכו׳) ודחיפות.',
        'צרף עד 3 תמונות "לפני" מהמצלמה או מהגלריה — התמונות נדחסות אוטומטית לשמירה מהירה בשטח.',
        'המערכת משייכת אוטומטית את איש הצוות לפי האזור של המבנה.'
      ],
      steps_en: [
        'Select a site, describe the issue briefly, and pick category & priority.',
        'Attach up to 3 before photos — images auto-compress for fast field uploads.',
        'The app auto-assigns the regional technician based on the site region.'
      ],
      tip_he: 'קריאה דחופה מקבלת סימון אדום בולט וקופצת לראש הרשימה אצל הצוות.',
      tip_en: 'Urgent work orders get a pulsing red badge and jump to the top of the queue.',
      actionLabel_he: 'פתח קריאה חדשה',
      actionLabel_en: 'Open New Work Order',
      runAction: () => {
        if (getRoleKey() === 'teacher' && typeof openPrimaryTeacherNewTicket === 'function') {
          openPrimaryTeacherNewTicket();
        } else if (typeof openNewTicketModal === 'function') {
          openNewTicketModal();
        }
      }
    },
    {
      id: 'smart_list_search',
      cat: 'field',
      icon: '🔍',
      roles: ['manager', 'tech', 'teacher'],
      title_he: 'רשימה ממוזערת, חיפוש חכם וסינון מהיר',
      title_en: 'Collapsible Hierarchy, Smart Search & Filters',
      short_he: 'כל המבנים מסודרים לפי אזור ← יישוב ← מבנה, עם חיפוש מיידי וצ׳יפי סטטוס.',
      short_en: 'Sites grouped cleanly by Region → City → Site, with instant search & status chips.',
      steps_he: [
        'הרשימה נפתחת ממוזערת ונקייה כדי שלא תגלול בלי סוף — לחץ על אזור או יישוב כדי לפתוח.',
        'הקלד בתיבת החיפוש שם מבנה, רחוב, תקלה או מספר קריאה — תוצאות מופיעות מיד.',
        'סנן בלחיצה אחת בין "כל הפעילות", "חדשות", "בטיפול", "ממתינות לחלק" או "סגורות".'
      ],
      steps_en: [
        'Lists stay collapsed by default for fast scanning — tap any region or city to expand.',
        'Type any site name, street, fault keyword, or ticket ID to filter instantly.',
        'Switch between Active, Open, In Progress, Waiting on Part, or Completed in one tap.'
      ],
      tip_he: 'שורה צהובה של "ריכוז בנסיעה אחת" מסמנת לך יישובים שיש בהם כמה קריאות פעילות יחד.',
      tip_en: 'The amber "Single-trip batch" banner highlights cities with multiple open jobs.',
      actionLabel_he: 'עבור למסך הקריאות',
      actionLabel_en: 'Go to Work Orders',
      runAction: () => {
        if (getRoleKey() !== 'teacher' && typeof switchRole === 'function') switchRole('tech');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    {
      id: 'work_modal_parts',
      cat: 'field',
      icon: '🔧',
      roles: ['manager', 'tech'],
      title_he: 'טיפול בקריאה, חלקים חסרים וסגירה',
      title_en: 'Ticket Execution, Missing Parts & Completion',
      short_he: 'עדכון סטטוס מהשטח, רישום חלקים עם השלמה אוטומטית והעברת קריאה בין מבנים.',
      short_en: 'Update status on site, log parts with autocomplete, and transfer tickets if needed.',
      steps_he: [
        'לחץ על "עדכן / טפל" בכל קריאה כדי לשנות סטטוס (בטיפול, ממתין לחלק או טופלה).',
        'בהזנת חלקים המערכת מציעה השלמה אוטומטית מהמילון שלך ומוסיפה חלקים חדשים לבד.',
        'קריאה שסומנה "ממתין לחלק" נכנסת אוטומטית גם לרשימת ההצטיידות כדי שלא תשכח לקנות.'
      ],
      steps_en: [
        'Tap "Update / Work" on any ticket to switch status (In Progress, Waiting on Part, Completed).',
        'Parts input autocompletes from your materials dictionary and saves new parts automatically.',
        'Tickets marked "Waiting on Part" automatically appear in the Supplies list.'
      ],
      tip_he: 'כשתצלם תמונת "אחרי" ותסמן "טופלה", ייפתח לך כפתור להפקת כרטיס סגירה ממותג לוואטסאפ.',
      tip_en: 'Adding an "after" photo and closing unlocks 1-tap branded WhatsApp completion cards.',
      actionLabel_he: 'הצג קריאות לטיפול',
      actionLabel_en: 'View Active Tickets',
      runAction: () => {
        if (typeof switchRole === 'function') switchRole('tech');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    {
      id: 'daily_route',
      cat: 'planning',
      icon: '🚐',
      roles: ['manager', 'tech'],
      title_he: 'סבב יומי וצ׳ק-ליסט העמסה לרכב',
      title_en: 'Daily Route & Truck Loadout Checklist',
      short_he: 'בנה את מסלול התחנות של היום, נווט ב-Waze וקבל רשימת ציוד מוכנה להעמסה.',
      short_en: 'Build today\'s stop list, launch Waze, and get an auto-built truck loadout checklist.',
      steps_he: [
        'לחץ על "המסלול" בסרגל התחתון — בחר מבנים בחיפוש מהיר או לחץ "מלא אוטומטית מקריאות פתוחות".',
        'עבור ללשונית "צ׳ק-ליסט העמסה" כדי לראות במרוכז את כל החלקים והציוד שצריך להעמיס לרכב.',
        'לכל תחנה יש כפתור Waze / Google Maps ישיר וסימון ביצוע במקום.'
      ],
      steps_en: [
        'Tap "Route" on the bottom bar — search sites quickly or auto-populate from open tickets.',
        'Open the "Loadout Checklist" tab to see every part needed across today\'s stops.',
        'Each stop includes 1-tap Waze / Google Maps navigation and live task completion.'
      ],
      tip_he: 'אפשר לשתף את הסבב או את צ׳ק-ליסט ההעמסה ישר לוואטסאפ של הצוות בלחיצה אחת.',
      tip_en: 'Share the full route or truck checklist straight to your team WhatsApp in one tap.',
      actionLabel_he: 'פתח סבב יומי',
      actionLabel_en: 'Open Daily Route',
      runAction: () => {
        if (typeof openDailyRouteModal === 'function') openDailyRouteModal('route');
      }
    },
    {
      id: 'materials_dict',
      cat: 'planning',
      icon: '🧰',
      roles: ['manager', 'tech'],
      title_he: 'מילון חומרים וחלקים חכם',
      title_en: 'Smart Materials & Parts Dictionary',
      short_he: 'מאגר אישי של החלקים הקבועים שלך שמאיץ דיווחים והזמנות מהשטח.',
      short_en: 'Personal catalog of your recurring parts for rapid autocomplete on site.',
      steps_he: [
        'נמצא בתוך חלון "המסלול" בלשונית "מילון חומרים".',
        'כל חלק חדש שאתה מקליד בתוך קריאה נשמר אוטומטית למילון לשימוש חוזר.',
        'אפשר להוסיף, למחוק או לערוך פריטים במילון בכל רגע.'
      ],
      steps_en: [
        'Located inside the Daily Route drawer under the "Materials Dictionary" tab.',
        'Any new part you type in a ticket is automatically learned for future autocomplete.',
        'Add, edit, or clean up dictionary entries anytime.'
      ],
      tip_he: 'שמור במילון את שמות החלקים הקבועים שלך (למשל "ברז ניל 1/2", "צילינדר 70 מ״מ") כדי לחסוך הקלדה בשטח.',
      tip_en: 'Keep your standard SKUs in the dictionary to cut field typing in half.',
      actionLabel_he: 'פתח מילון חומרים',
      actionLabel_en: 'Open Materials Dictionary',
      runAction: () => {
        if (typeof openDailyRouteModal === 'function') openDailyRouteModal('dict');
      }
    },
    {
      id: 'upcoming_schedule',
      cat: 'planning',
      icon: '📅',
      roles: ['manager', 'tech'],
      title_he: 'לו״ז מתוכנן לימים הקרובים',
      title_en: 'Upcoming Multi-Day Schedule',
      short_he: 'שיבוץ עבודות עתידיות לפי תאריך, שעה ואיש צוות — עם פתיחת קריאה אוטומטית.',
      short_en: 'Schedule future visits by date, time, and tech — with optional auto ticket creation.',
      steps_he: [
        'פתח מהתפריט ← "לו״ז לימים הקרובים" ושבץ מבנה, תאריך, שעה והערה.',
        'אפשר לסמן שהשיבוץ יפתח אוטומטית גם קריאת שירות חדשה למבנה.',
        'הלו״ז הקרוב מופיע אוטומטית בכרטיסייה ממוזערת בראש המסך אצל איש השטח הרלוונטי.'
      ],
      steps_en: [
        'Open Menu → "Upcoming Schedule" to assign a site, date, time window, and note.',
        'Optionally auto-create a linked work order directly from the scheduled visit.',
        'Upcoming items appear automatically in a collapsible banner for the assigned technician.'
      ],
      tip_he: 'לחיצה על כותרת הבאנר של הלו״ז ממזערת או פותחת אותו מיד בלי לתפוס מקום על המסך.',
      tip_en: 'Tap the schedule banner header anytime to fold or unfold it cleanly.',
      actionLabel_he: 'פתח לו״ז קרוב',
      actionLabel_en: 'Open Upcoming Schedule',
      runAction: () => {
        if (typeof openUpcomingScheduleFromMenu === 'function') openUpcomingScheduleFromMenu();
      }
    },
    {
      id: 'shopping_supplies',
      cat: 'planning',
      icon: '🛒',
      roles: ['manager', 'tech'],
      title_he: 'רשימת ציוד והצטיידות (קניות)',
      title_en: 'Supplies & Parts Shopping List',
      short_he: 'ריכוז כל החלקים לקנייה — הדבקת רשימה שלמה, שיוך למבנים ושליחה לטמבוריה.',
      short_en: 'Track parts to buy — paste whole lists at once, link to sites, and send via WhatsApp.',
      steps_he: [
        'פתח מ"ציוד" בסרגל התחתון — הוסף פריט בודד או הדבק רשימה שלמה שמתפרקת אוטומטית לשורות.',
        'נתב כל פריט למבנה או לקריאה פתוחה, וסמן "נקנה" ← "נמסר/טופל" כשתגיע לשטח.',
        'קריאות בסטטוס "ממתין לחלק" מוצגות כאן אוטומטית עד שהחלק מסופק.'
      ],
      steps_en: [
        'Open "Supplies" on the bottom bar — add a single item or paste a full bulk shopping list.',
        'Route each item to a site or ticket, then mark Purchased → Delivered in the field.',
        'Tickets marked "Waiting on Part" surface here automatically until supplied.'
      ],
      tip_he: 'בלחיצה על "וואטסאפ" בתוך ההצטיידות, הרשימה עולה מסודרת לשליחה לספק או לטמבוריה.',
      tip_en: 'Tap WhatsApp inside Supplies to send a clean grouped parts order to your supplier.',
      actionLabel_he: 'פתח רשימת הצטיידות',
      actionLabel_en: 'Open Supplies List',
      runAction: () => {
        if (typeof openShoppingModal === 'function') openShoppingModal('list');
      }
    },
    {
      id: 'boris_ai',
      cat: 'smart',
      icon: '🤖',
      roles: ['manager', 'tech', 'teacher'],
      title_he: 'בוריס — עוזר התפעול החכם (קול וטקסט)',
      title_en: 'Boris — Smart Voice & Text Ops Assistant',
      short_he: 'דבר או הקלד בעברית חופשית — פותח וסוגר קריאות, משבץ לסבב, מכין דוחות ועונה על שאלות.',
      short_en: 'Speak or type naturally — opens/closes tickets, builds routes, prepares reports & answers questions.',
      steps_he: [
        'לחץ על הבועה של בוריס בפינה התחתונה (או מהתפריט) ולחץ על המיקרופון.',
        'דוגמאות: "פתח קריאה במגדל אלון יש נזילה בכיור", "הוסף לסבב שלי את...", "תכין דוח של מה שטיפלתי היום".',
        'בוריס תמיד מציג טיוטה לאישור לפני שמירה כדי שלא יהיו טעויות, ואפשר גם לשנות את שמו.'
      ],
      steps_en: [
        'Tap Boris in the bottom corner (or from Menu) and tap the microphone.',
        'Try: "Open ticket at Oakwood leaking sink", "Add Oakwood to my route", or "Summary of what I closed today".',
        'Boris always shows a confirmation draft first so you stay in full control — and you can rename him.'
      ],
      tip_he: 'אפשר לשאול את בוריס גם שאלות חיות מהנתונים, כמו "מה פתוח במבנה X?" או "כמה קריאות דחופות יש?".',
      tip_en: 'Ask live data questions too, like "What is open at Oakwood?" or "How many urgent jobs?".',
      actionLabel_he: 'פתח את בוריס',
      actionLabel_en: 'Open Boris Assistant',
      runAction: () => {
        if (window.BorisAssistant && window.BorisAssistant.openModal) window.BorisAssistant.openModal();
      }
    },
    {
      id: 'national_map',
      cat: 'smart',
      icon: '🗺️',
      roles: ['manager', 'tech'],
      title_he: 'מפת שליטה ארצית ואזורי צבע',
      title_en: 'Interactive Command Map & Color Zones',
      short_he: 'כל המבנים והקריאות על מפה חיה לפי צבעי מנהלים, עם סינון דחופות וניווט Waze.',
      short_en: 'See every site & open ticket on a live color-coded map with urgent filters & Waze nav.',
      steps_he: [
        'עבור ללשונית "תמונת מצב" וגלול למפת השליטה (אפשר להגדיל למסך מלא).',
        'סנן בין "כל המבנים", "עם משימות פתוחות" או "דחופות בלבד", והחלף בין מפה בהירה/רחובות/לוויין.',
        'לחץ על "דייק כתובות" כדי לאתר אוטומטית נ.צ. מדויקות לכל המבנים שלך.'
      ],
      steps_en: [
        'Open the "Overview" tab and scroll to the Command Map (expandable to full screen).',
        'Filter by All Sites, Open Work Orders, or Urgent Only, and toggle Light/Street/Satellite tiles.',
        'Use "Geocode Addresses" to automatically pinpoint exact map coordinates for your sites.'
      ],
      tip_he: 'לחיצה על שם של מנהל אזור במקרא המפה מתמקדת מיד רק בשטח שלו.',
      tip_en: 'Tap any Area Manager pill in the legend to zoom directly onto their territory.',
      actionLabel_he: 'פתח מפת שליטה',
      actionLabel_en: 'Open Command Map',
      runAction: () => {
        if (typeof switchRole === 'function') switchRole('admin');
        setTimeout(() => {
          document.getElementById('adminNationalMapCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 220);
      }
    },
    {
      id: 'report_scanner',
      cat: 'smart',
      icon: '📸',
      roles: ['manager', 'tech'],
      title_he: 'סורק דוחות בטיחות וקליטת רשימות',
      title_en: 'Inspection Report Scanner & Batch Import',
      short_he: 'הפוך דוח בטיחות, PDF, תמונה או רשימת ליקויים לקריאות עבודה מוכנות בלחיצה.',
      short_en: 'Turn safety reports, PDFs, photos, or defect lists into ready-to-save work orders.',
      steps_he: [
        'פתח מהתפריט ← "סורק דוחות בטיחות / קליטת רשימה".',
        'העלה תמונה/קובץ או הדבק טקסט עם רשימת ליקויים — המערכת מפרקת ומסווגת אותם אוטומטית.',
        'בדוק את הרשימה שזוהתה, בטל מה שלא רלוונטי ושמור את כל הקריאות במכה אחת.'
      ],
      steps_en: [
        'Open Menu → "Report Scanner / Batch Import".',
        'Upload an image/file or paste inspection text — defects are parsed and categorized automatically.',
        'Review detected items, uncheck anything unneeded, and save all work orders in one batch.'
      ],
      tip_he: 'חוסך שעות של הקלדה ידנית אחרי ביקורות בטיחות או סיורי מבנה תקופתיים.',
      tip_en: 'Saves hours of manual typing after periodic building or safety inspections.',
      actionLabel_he: 'פתח סורק דוחות',
      actionLabel_en: 'Open Report Scanner',
      runAction: () => {
        if (typeof openReportScannerModal === 'function') openReportScannerModal();
      }
    },
    {
      id: 'whatsapp_cards',
      cat: 'smart',
      icon: '💬',
      roles: ['manager', 'tech'],
      title_he: 'מרכז וואטסאפ וכרטיסי סגירה ממותגים',
      title_en: 'WhatsApp Hub & Branded Completion Cards',
      short_he: 'קליטת קריאות מהודעות וואטסאפ, קישור דיווח ישיר וכרטיס סגירה מעוצב עם תמונות ולוגו.',
      short_en: 'Parse WhatsApp messages into tickets, send direct links, and generate branded proof-of-work cards.',
      steps_he: [
        'במרכז הוואטסאפ הדבק הודעה שנשלחה מלקוח/מנהלת — המערכת מזהה את המבנה והתקלה אוטומטית.',
        'הפק קישור דיווח ישיר לכל מבנה כדי שיוכלו לדווח תקלות בקלות.',
        'בסגירת קריאה (או בכמה קריאות יחד) הפק "כרטיס סגירה ממותג" עם הלוגו שלך ותמונות לפני/אחרי לשליחה.'
      ],
      steps_en: [
        'Paste incoming WhatsApp messages in WhatsApp Hub — the app extracts site & fault automatically.',
        'Generate direct site reporting links for building contacts.',
        'Create visual Branded Completion Cards with your logo and before/after photos to share with clients.'
      ],
      tip_he: 'כרטיס סגירה ממותג עם תמונת "אחרי" נותן מראה סופר-מקצועי מול מנהלים ולקוחות.',
      tip_en: 'Sending a branded before/after card builds instant trust with clients and management.',
      actionLabel_he: 'פתח מרכז וואטסאפ',
      actionLabel_en: 'Open WhatsApp Hub',
      runAction: () => {
        if (typeof openWhatsAppHubModal === 'function') openWhatsAppHubModal('intake');
      }
    },
    {
      id: 'admin_overview_csv',
      cat: 'manage',
      icon: '📊',
      roles: ['manager'],
      title_he: 'תמונת מצב למנהל וייצוא לאקסל (CSV)',
      title_en: 'Manager Overview Dashboard & Excel (CSV) Export',
      short_he: 'שליטה מלאה על עומסים לפי אזורים, אחוזי ביצוע וייצוא דוחות מלאים לאקסל.',
      short_en: 'Monitor regional workloads, completion rates, and export full spreadsheets to Excel.',
      steps_he: [
        'עבור ללשונית "תמונת מצב" בראש המסך (זמין למנהל אזור).',
        'ראה פילוח חי של קריאות פתוחות, בטיפול, ממתינות לחלק וטופלו לפי אזור.',
        'לחץ "ייצא CSV" כדי להוריד קובץ אקסל מסודר בעברית לדוחות הנהלה.'
      ],
      steps_en: [
        'Switch to the "Overview" tab at the top (Area Manager mode).',
        'View live regional bars and completion breakdown across all sites.',
        'Tap "Export CSV" to download an Excel-ready spreadsheet anytime.'
      ],
      tip_he: 'שילוב של לשונית "לפי אזור ויישוב" + "תמונת מצב" נותן לך שליטה מלאה גם על עשרות מבנים.',
      tip_en: 'Combine "By Region" and "Overview" tabs for full visibility across dozens of buildings.',
      actionLabel_he: 'פתח תמונת מצב',
      actionLabel_en: 'Open Overview',
      runAction: () => {
        if (typeof switchRole === 'function') switchRole('admin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    {
      id: 'directory_sites',
      cat: 'manage',
      icon: '🏢',
      roles: ['manager'],
      title_he: 'ניהול מבנים, אזורים, צוות ופרטי מבנה',
      title_en: 'Sites Directory, Regions, Crew & Building Info',
      short_he: 'שמור לכל מבנה כתובת, קוד שער, טלפון איש קשר והערות קבועות (שיבר, לוח חשמל).',
      short_en: 'Store address, gate code, contact phone & permanent building notes for every site.',
      steps_he: [
        'פתח מהתפריט ← "אזורים ומבנים" כדי לנהל מבנים, אזורים, מנהלי אזור ואנשי צוות.',
        'הוסף לכל מבנה קוד שער, טלפון איש קשר והערות מבנה שמוצגות מיד לאיש השטח.',
        'אפשר לייבא רשימה של עשרות מבנים בבת אחת (ייבוא מרוכז) בלי להקליד אחד אחד.'
      ],
      steps_en: [
        'Open Menu → "Crew & Sites" to manage buildings, regions, area managers, and technicians.',
        'Save gate codes, contact phone numbers, and fixed building notes visible to field techs.',
        'Bulk-import dozens of sites at once instead of entering them one by one.'
      ],
      tip_he: 'רישום חד-פעמי של מיקום שיבר המים ולוח החשמל ב"הערות מבנה" חוסך זמן יקר בכל קריאת חירום.',
      tip_en: 'Recording main shutoff valves & panel locations once saves critical time in emergencies.',
      actionLabel_he: 'פתח ניהול מבנים וצוות',
      actionLabel_en: 'Open Sites & Crew',
      runAction: () => {
        if (typeof openDirectoryModal === 'function') openDirectoryModal('gardens');
      }
    },
    {
      id: 'roles_branding',
      cat: 'manage',
      icon: '🎨',
      roles: ['manager'],
      title_he: '3 תפקידים, קודי גישה, מיתוג והזמנת צוות',
      title_en: '3 Roles, PIN Codes, Custom Branding & Team Invite',
      short_he: 'הפרדת הרשאות בין מנהל, איש שטח ואחראי/ת מבנה + לוגו, צבע מותג וקישור חיבור לצוות.',
      short_en: 'Role separation for Managers, Techs & Site Contacts + custom logo, brand color & 1-link invite.',
      steps_he: [
        'פתח מהתפריט ← "מיתוג והזמנת צוות" כדי להעלות לוגו, לבחור צבע ראשי ולקבל קישור הזמנה.',
        'שלח את קישור ההזמנה לצוות או לאחראי מבנים — הם מתחברים בקוד תפקיד בלי לפתוח חשבון.',
        'בתפריט ← "קודי גישה" תוכל להחליף בכל רגע את קוד המנהל, איש השטח או אחראי/ת המבנה.'
      ],
      steps_en: [
        'Open Menu → "Branding & Team Invite" to set your logo, brand color, and get an invite link.',
        'Share the invite link with technicians or site contacts — they join with a role PIN, no signup needed.',
        'Rotate Manager, Tech, or Site Contact PIN codes anytime under Menu → Access PINs.'
      ],
      tip_he: 'גם כותרות האפליקציה והקטגוריות מתאימות את עצמן אוטומטית לעסק שלך.',
      tip_en: 'Your logo and brand color flow automatically across headers and WhatsApp completion cards.',
      actionLabel_he: 'פתח מיתוג והזמנת צוות',
      actionLabel_en: 'Open Branding & Invite',
      runAction: () => {
        if (window.TenantEngine && window.TenantEngine.openBrandingModal) window.TenantEngine.openBrandingModal();
      }
    },
    {
      id: 'offline_backup_trash',
      cat: 'manage',
      icon: '🛡️',
      roles: ['manager', 'tech'],
      title_he: 'עבודה אופליין, ביטול פעולה (Undo), גיבוי וסל מחזור',
      title_en: 'Offline Field Mode, Undo, JSON Backup & Trash',
      short_he: 'ממשיכים לעבוד גם בלי קליטה במרתפים, עם סנכרון אוטומטי, 5 שניות ביטול וסל מחזור.',
      short_en: 'Keep working offline in basements with auto-sync, 5-second Undo, Trash & Time Machine.',
      steps_he: [
        'גם כשאין קליטה בשטח — כל שינוי נשמר בתור מקומי ומסתנכרן אוטומטית ברגע שהאינטרנט חוזר.',
        'אחרי כל מחיקה או שינוי יש לך 5 שניות ללחוץ "בטל" (Undo) להחזרה מיידית.',
        'בתפריט ← "גיבוי ושחזור" מחכים סל מחזור (50 מחיקות אחרונות), מכונת זמן וייצוא גיבוי JSON.'
      ],
      steps_en: [
        'No signal? Changes queue locally on your device and sync automatically when back online.',
        'Every edit or delete gives a 5-second Undo bar for instant rollback.',
        'Menu → "Backup & Restore" keeps a 50-item Trash bin, Time Machine snapshots, and full JSON export.'
      ],
      tip_he: 'לפני ייבוא גדול או ניקוי רשימות, צור נקודת שחזור נעוצה בלחיצה אחת ב"גיבוי ושחזור".',
      tip_en: 'Before bulk imports, tap "Create Pinned Restore Point" in Backup & Restore for total safety.',
      actionLabel_he: 'פתח גיבוי וסל מחזור',
      actionLabel_en: 'Open Backup & Trash',
      runAction: () => {
        if (typeof openBackupRestoreModal === 'function') openBackupRestoreModal();
      }
    },
    {
      id: 'requester_portal',
      cat: 'field',
      icon: '📋',
      roles: ['teacher', 'manager'],
      title_he: 'מוקד אחראי/ת מבנה והצמדת מבנים',
      title_en: 'Site Contact Portal & Pinned Buildings',
      short_he: 'מסך פשוט ונקי למנהלות/אחראי מבנים לפתיחת קריאות ומעקב בזמן אמת אחרי הטיפול.',
      short_en: 'Clean, focused view for building managers to log issues and track live repair status.',
      steps_he: [
        'הצמד את המבנה או המבנים שלך בלחיצה על "המבנים שלי" כדי לראות רק אותם.',
        'פתח קריאה חדשה עם תמונה ישירות מהכפתור למטה ועקוב אחרי הסטטוס (פתוחה / בטיפול / טופלה).',
        'אפשר לקבל עדכונים ולהפיק דוח מרוכז של הליקויים הפתוחים במבנה שלך.'
      ],
      steps_en: [
        'Pin your building(s) under "My Sites" so you only see relevant work orders.',
        'Log new issues with photos from the bottom button and track live status updates.',
        'Pull a clean defect summary for your building anytime.'
      ],
      tip_he: 'אחראי/ת מבנה רואה רק את המבנים שהצמיד ולא יכול למחוק בטעות נתונים של שאר הארגון.',
      tip_en: 'Site contacts only see their pinned sites and cannot accidentally alter org-wide data.',
      actionLabel_he: 'פתח מבנים מוצמדים',
      actionLabel_en: 'Open Pinned Sites',
      runAction: () => {
        if (typeof openMyInstitutionsModal === 'function') openMyInstitutionsModal();
      }
    }
  ];

  // ==================== SMART DYNAMIC WORKSPACE CHECKLIST ====================
  function buildLiveChecklist() {
    const en = isEn();
    const role = getRoleKey();
    const explored = getExploredSet();
    const sitesCount = (typeof gardensList !== 'undefined' && Array.isArray(gardensList)) ? gardensList.length : 0;
    const ticketsCount = (typeof tickets !== 'undefined' && Array.isArray(tickets)) ? tickets.length : 0;
    const routeCount = (typeof dailyRoute !== 'undefined' && Array.isArray(dailyRoute.gardenIds)) ? dailyRoute.gardenIds.length : 0;
    const shopCount = (typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems)) ? shoppingItems.length : 0;
    const schedCount = (typeof upcomingSchedule !== 'undefined' && Array.isArray(upcomingSchedule)) ? upcomingSchedule.length : 0;
    const org = (window.TenantEngine && window.TenantEngine.getActiveOrg) ? window.TenantEngine.getActiveOrg() : null;
    const hasCustomBrand = Boolean(org && (org.logo_url || (org.brand_color && org.brand_color !== '#0f766e')));

    if (role === 'teacher') {
      const pinnedCount = (typeof getValidMyInstitutions === 'function') ? getValidMyInstitutions().length : 0;
      return [
        {
          id: 'chk_pin',
          done: pinnedCount > 0,
          icon: '📌',
          title: en ? 'Pin your building(s)' : 'הצמד את המבנה שלך',
          sub: en ? 'See only work orders for your own site.' : 'כדי לראות מיד רק את הקריאות של המבנה שלך.',
          btn: en ? 'Pin Site' : 'הצמד מבנה',
          run: () => { closeHub(); if (typeof openMyInstitutionsModal === 'function') openMyInstitutionsModal(); }
        },
        {
          id: 'chk_tkt',
          done: ticketsCount > 0,
          icon: '➕',
          title: en ? 'Open your first work order' : 'פתח קריאת שירות ראשונה',
          sub: en ? 'Describe an issue and attach a photo.' : 'תאר תקלה וצרף תמונה בשנייה.',
          btn: en ? 'New Ticket' : 'פתח קריאה',
          run: () => { closeHub(); if (typeof openPrimaryTeacherNewTicket === 'function') openPrimaryTeacherNewTicket(); }
        },
        {
          id: 'chk_boris',
          done: explored.has('boris_ai'),
          icon: '🤖',
          title: en ? 'Try Boris voice assistant' : 'נסה פקודה קולית בבוריס',
          sub: en ? 'Ask for a defect report or open a ticket by voice.' : 'בקש ממנו לפתוח קריאה או להוציא דוח למבנה.',
          btn: en ? 'Open Boris' : 'פתח בוריס',
          run: () => { markFeatureExplored('boris_ai'); closeHub(); if (window.BorisAssistant) window.BorisAssistant.openModal(); }
        }
      ];
    }

    const items = [
      {
        id: 'chk_sites',
        done: sitesCount > 0,
        icon: '🏢',
        title: en ? 'Add your first site (or load demo)' : 'הוסף מבנה ראשון (או טען דוגמה)',
        sub: en ? `${sitesCount} sites active right now.` : `${sitesCount} מבנים פעילים כרגע במערכת.`,
        btn: sitesCount > 0 ? (en ? 'Manage Sites' : 'ניהול מבנים') : (en ? 'Add Site' : 'הוסף מבנה'),
        run: () => {
          closeHub();
          if (role === 'manager' && typeof openDirectoryModal === 'function') openDirectoryModal('gardens');
        }
      },
      {
        id: 'chk_tickets',
        done: ticketsCount > 0,
        icon: '🛠️',
        title: en ? 'Open a work order' : 'פתח קריאת תחזוקה ראשונה',
        sub: en ? `${ticketsCount} work orders in workspace.` : `${ticketsCount} קריאות קיימות במערכת.`,
        btn: en ? 'New Ticket' : 'פתח קריאה',
        run: () => { closeHub(); if (typeof openNewTicketModal === 'function') openNewTicketModal(); }
      },
      {
        id: 'chk_route',
        done: routeCount > 0 || explored.has('daily_route'),
        icon: '🚐',
        title: en ? 'Plan today\'s daily route' : 'בנה סבב יומי לתחנות היום',
        sub: en ? 'Line up stops with Waze & truck loadout checklist.' : 'בחר תחנות עם ניווט Waze וצ׳ק-ליסט העמסה לרכב.',
        btn: en ? 'Open Route' : 'פתח סבב',
        run: () => { markFeatureExplored('daily_route'); closeHub(); if (typeof openDailyRouteModal === 'function') openDailyRouteModal('route'); }
      },
      {
        id: 'chk_shop',
        done: shopCount > 0 || explored.has('shopping_supplies'),
        icon: '🛒',
        title: en ? 'Try the supplies shopping list' : 'הוסף פריט לרשימת ההצטיידות',
        sub: en ? 'Link missing parts to sites & send to supplier.' : 'קשר חלקים חסרים למבנה ושלח בוואטסאפ.',
        btn: en ? 'Open Supplies' : 'פתח הצטיידות',
        run: () => { markFeatureExplored('shopping_supplies'); closeHub(); if (typeof openShoppingModal === 'function') openShoppingModal('list'); }
      },
      {
        id: 'chk_sched',
        done: schedCount > 0 || explored.has('upcoming_schedule'),
        icon: '📅',
        title: en ? 'Schedule a future visit' : 'שבץ ביקור בלו״ז לימים הקרובים',
        sub: en ? 'Plan ahead by date & time window.' : 'תכנן משימות קדימה לפי תאריך ושעה.',
        btn: en ? 'Open Schedule' : 'פתח לו״ז',
        run: () => { markFeatureExplored('upcoming_schedule'); closeHub(); if (typeof openUpcomingScheduleFromMenu === 'function') openUpcomingScheduleFromMenu(); }
      },
      {
        id: 'chk_boris',
        done: explored.has('boris_ai'),
        icon: '🤖',
        title: en ? 'Run a voice command with Boris' : 'נסה פקודה קולית או טקסט בבוריס',
        sub: en ? 'Open tickets, pull reports, or query live data hands-free.' : 'פתיחת קריאות, דוחות ושאלות שטח בדיבור.',
        btn: en ? 'Open Boris' : 'פתח בוריס',
        run: () => { markFeatureExplored('boris_ai'); closeHub(); if (window.BorisAssistant) window.BorisAssistant.openModal(); }
      }
    ];

    if (role === 'manager') {
      items.push({
        id: 'chk_brand',
        done: hasCustomBrand || explored.has('roles_branding'),
        icon: '🎨',
        title: en ? 'Customize branding & team invite link' : 'התאם לוגו, צבע וקישור הזמנה לצוות',
        sub: en ? 'Give techs & site contacts 1-tap access with role PINs.' : 'חבר עובדים ואחראי מבנים בקישור אחד עם קוד תפקיד.',
        btn: en ? 'Branding' : 'מיתוג וצוות',
        run: () => {
          markFeatureExplored('roles_branding');
          closeHub();
          if (window.TenantEngine && window.TenantEngine.openBrandingModal) window.TenantEngine.openBrandingModal();
        }
      });
    }
    return items;
  }

  // ==================== HUB MODAL UI ====================
  function ensureHubDom() {
    if (document.getElementById('moSmartGuideModal')) return;
    const modal = document.createElement('div');
    modal.id = 'moSmartGuideModal';
    modal.setAttribute('data-no-i18n', '');
    modal.style.zIndex = '80';
    modal.className = 'hidden fixed inset-0 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4';
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeHub();
    });
    modal.innerHTML = `<div id="moSmartGuideCard" class="bg-white w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden border border-slate-200"></div>`;
    document.body.appendChild(modal);
  }

  function openHub(initialTab = 'features') {
    markPromptSeen();
    stopSpotlight();
    ensureHubDom();
    hubTab = ['features', 'checklist', 'tour'].includes(initialTab) ? initialTab : 'features';
    renderHub();
    document.getElementById('moSmartGuideModal')?.classList.remove('hidden');
  }

  function closeHub() {
    document.getElementById('moSmartGuideModal')?.classList.add('hidden');
  }

  function setHubTab(tab) {
    hubTab = tab;
    renderHub();
  }

  function setCategory(cat) {
    activeCat = cat;
    renderHub();
  }

  function setSearch(val) {
    searchQuery = String(val || '');
    renderHub(true);
  }

  function toggleFeatureCard(id) {
    expandedFeatureId = (expandedFeatureId === id) ? '' : id;
    if (expandedFeatureId) markFeatureExplored(id);
    renderHub();
  }

  function triggerFeatureAction(id) {
    const f = FEATURES.find((x) => x.id === id);
    if (!f) return;
    markFeatureExplored(id);
    closeHub();
    setTimeout(() => {
      try { f.runAction(); } catch (e) {}
    }, 60);
  }

  function triggerChecklistAction(idx) {
    const list = buildLiveChecklist();
    const item = list[idx];
    if (item && typeof item.run === 'function') item.run();
  }

  function renderHub(preserveFocus = false) {
    const card = document.getElementById('moSmartGuideCard');
    if (!card) return;
    const en = isEn();
    const role = getRoleKey();
    const explored = getExploredSet();
    const relevantCount = FEATURES.filter((f) => f.roles.includes(role)).length;
    const exploredRelevant = FEATURES.filter((f) => f.roles.includes(role) && explored.has(f.id)).length;
    const masteryPct = Math.round((exploredRelevant / Math.max(1, relevantCount)) * 100);
    const checklist = buildLiveChecklist();
    const chkDone = checklist.filter((c) => c.done).length;

    const roleLabel = role === 'manager'
      ? (en ? 'Area Manager' : 'מנהל אזור')
      : (role === 'teacher' ? (en ? 'Site Contact' : 'אחראי/ת מבנה') : (en ? 'Field Tech' : 'איש שטח'));

    const isEmptyWorkspace = role === 'manager' &&
      (!Array.isArray(window.gardensList) ? (typeof gardensList !== 'undefined' && gardensList.length === 0) : window.gardensList.length === 0) &&
      (typeof tickets !== 'undefined' && Array.isArray(tickets) && tickets.length === 0);

    let bodyHtml = '';

    if (hubTab === 'features') {
      const q = searchQuery.trim().toLowerCase();
      const cats = [
        { id: 'all', he: 'הכל', en: 'All' },
        { id: 'field', he: '🛠️ בשטח', en: '🛠️ Field' },
        { id: 'planning', he: '🚐 תכנון וציוד', en: '🚐 Planning' },
        { id: 'smart', he: '🤖 כלים חכמים', en: '🤖 Smart Tools' },
        { id: 'manage', he: '👔 ניהול וצוות', en: '👔 Management' }
      ];

      const filtered = FEATURES
        .filter((f) => activeCat === 'all' || f.cat === activeCat)
        .filter((f) => {
          if (!q) return true;
          const hay = `${f.title_he} ${f.title_en} ${f.short_he} ${f.short_en} ${f.steps_he.join(' ')} ${f.steps_en.join(' ')} ${f.tip_he} ${f.tip_en}`.toLowerCase();
          return hay.includes(q);
        })
        .sort((a, b) => {
          const aRel = a.roles.includes(role) ? 0 : 1;
          const bRel = b.roles.includes(role) ? 0 : 1;
          return aRel - bRel;
        });

      bodyHtml = `
        <div class="space-y-2.5">
          <!-- Mastery Bar -->
          <div class="bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2 flex items-center justify-between gap-3">
            <div class="text-[11px] font-extrabold text-slate-700 whitespace-nowrap">
              ${en ? `Explored ${exploredRelevant}/${relevantCount} tools` : `הכרת ${exploredRelevant} מתוך ${relevantCount} כלים`}
            </div>
            <div class="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div class="h-full bg-teal-600 rounded-full transition-all duration-300" style="width:${Math.max(8, masteryPct)}%"></div>
            </div>
            <button type="button" onclick="MultiOrderGuide.startSpotlightTour()" class="shrink-0 bg-teal-700 hover:bg-teal-800 text-white text-[10.5px] font-extrabold px-2.5 py-1 rounded-lg transition">
              🎯 ${en ? 'Live Tour' : 'סיור חי'}
            </button>
          </div>

          <!-- Search + Category Chips -->
          <div class="space-y-2">
            <input id="moGuideSearchInput" type="search" value="${escA(searchQuery)}" oninput="MultiOrderGuide.setSearch(this.value)" placeholder="${en ? '🔍 Search any feature (WhatsApp, map, Boris, offline, scanner...)' : '🔍 חפש פיצ׳ר... (לדוגמה: בוריס, וואטסאפ, מפה, סורק, אופליין)'}" class="w-full bg-slate-50 border border-slate-300 focus:border-teal-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none" />
            <div class="flex flex-wrap items-center gap-1.5">
              ${cats.map((c) => `
                <button type="button" onclick="MultiOrderGuide.setCategory('${c.id}')" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold transition ${activeCat === c.id ? 'bg-teal-700 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">
                  ${en ? c.en : c.he}
                </button>
              `).join('')}
            </div>
          </div>

          <!-- Feature Accordion Cards -->
          <div class="space-y-2 pb-2">
            ${filtered.length ? filtered.map((f) => {
              const isOpen = expandedFeatureId === f.id;
              const isDone = explored.has(f.id);
              const allowedForRole = f.roles.includes(role);
              const title = en ? f.title_en : f.title_he;
              const shortTxt = en ? f.short_en : f.short_he;
              const steps = en ? f.steps_en : f.steps_he;
              const tip = en ? f.tip_en : f.tip_he;
              const actLbl = en ? f.actionLabel_en : f.actionLabel_he;

              return `
                <div class="rounded-2xl border-2 transition overflow-hidden ${isOpen ? 'border-teal-600 bg-teal-50/25 shadow-sm' : 'border-slate-200 bg-white hover:border-slate-300'}">
                  <button type="button" onclick="MultiOrderGuide.toggleFeatureCard('${f.id}')" class="w-full ${en ? 'text-left' : 'text-right'} p-3 flex items-start justify-between gap-2.5">
                    <div class="flex items-start gap-2.5 min-w-0 flex-1">
                      <span class="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg shrink-0">${f.icon}</span>
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap">
                          <span class="text-xs sm:text-sm font-extrabold text-slate-900 leading-snug">${esc(title)}</span>
                          ${isDone ? `<span class="text-[9.5px] font-extrabold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-full">✓ ${en ? 'Seen' : 'נבדק'}</span>` : ''}
                          ${!allowedForRole ? `<span class="text-[9.5px] font-extrabold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-full">🔒 ${en ? 'Manager / Tech' : 'למנהלים / צוות'}</span>` : ''}
                        </div>
                        <p class="text-[11px] font-medium text-slate-600 mt-0.5 leading-snug">${esc(shortTxt)}</p>
                      </div>
                    </div>
                    <span class="text-xs font-extrabold text-slate-400 shrink-0 mt-1">${isOpen ? '▲' : '▼'}</span>
                  </button>

                  ${isOpen ? `
                    <div class="px-3.5 pb-3.5 pt-1 border-t border-slate-200/70 space-y-2.5 bg-white">
                      <ul class="space-y-1.5 text-xs font-semibold text-slate-700 leading-relaxed pt-1">
                        ${steps.map((s, idx) => `<li class="flex items-start gap-2"><span class="w-4 h-4 rounded-full bg-teal-100 text-teal-900 text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">${idx + 1}</span><span>${esc(s)}</span></li>`).join('')}
                      </ul>
                      <div class="bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-2 text-[11px] font-bold text-amber-950 leading-snug">
                        💡 <span class="font-extrabold">${en ? 'Field Tip:' : 'טיפ מהשטח:'}</span> ${esc(tip)}
                      </div>
                      ${allowedForRole ? `
                        <div class="flex items-center gap-2 pt-0.5">
                          <button type="button" onclick="MultiOrderGuide.triggerFeatureAction('${f.id}')" class="flex-1 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-xs font-extrabold py-2.5 px-3 rounded-xl shadow-xs transition">
                            🚀 ${esc(actLbl)}
                          </button>
                        </div>
                      ` : ''}
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('') : `
              <div class="text-center py-8 text-xs font-bold text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                ${en ? 'No features matched your search.' : 'לא נמצאו פיצ׳רים התואמים לחיפוש.'}
              </div>
            `}
          </div>
        </div>
      `;
    } else if (hubTab === 'checklist') {
      const pct = Math.round((chkDone / Math.max(1, checklist.length)) * 100);
      bodyHtml = `
        <div class="space-y-3 pb-2">
          <div class="bg-gradient-to-l from-teal-50 via-white to-emerald-50 border border-teal-200 rounded-2xl p-3.5 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs sm:text-sm font-extrabold text-teal-950">
                ⚡ ${en ? 'Live Quick-Start Progress' : 'מסלול התחלה מהירה (מסונכרן חי למצב שלך)'}
              </div>
              <span class="text-xs font-extrabold bg-teal-700 text-white px-2.5 py-0.5 rounded-full">${chkDone} / ${checklist.length}</span>
            </div>
            <div class="w-full h-2 bg-teal-100 rounded-full overflow-hidden">
              <div class="h-full bg-teal-600 rounded-full transition-all duration-300" style="width:${Math.max(6, pct)}%"></div>
            </div>
            ${isEmptyWorkspace ? `
              <div class="pt-1 flex flex-wrap items-center justify-between gap-2 border-t border-teal-200/70">
                <span class="text-[11px] font-bold text-teal-900">${en ? 'Want to explore with realistic buildings & jobs?' : 'רוצה להתנסות מיד על נתונים מוכנים לפני שמכניסים אמת?'}</span>
                <button type="button" onclick="MultiOrderGuide.closeHub(); if(typeof loadSampleDemoData==='function') loadSampleDemoData();" class="bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold px-3 py-1.5 rounded-xl shadow-xs transition">
                  🧪 ${en ? 'Load Demo Data' : 'טען נתוני דוגמה'}
                </button>
              </div>
            ` : ''}
          </div>

          <div class="space-y-2">
            ${checklist.map((c, idx) => `
              <div class="rounded-2xl border-2 p-3 flex items-center justify-between gap-2.5 transition ${c.done ? 'bg-emerald-50/50 border-emerald-300' : 'bg-white border-slate-200'}">
                <div class="flex items-start gap-2.5 min-w-0 flex-1">
                  <span class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${c.done ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 border border-slate-300'}">
                    ${c.done ? '✓' : (idx + 1)}
                  </span>
                  <div class="min-w-0">
                    <div class="text-xs sm:text-sm font-extrabold ${c.done ? 'text-emerald-950 line-through decoration-emerald-500/60' : 'text-slate-900'}">${c.icon} ${esc(c.title)}</div>
                    <div class="text-[11px] font-medium text-slate-600 mt-0.5 leading-snug">${esc(c.sub)}</div>
                  </div>
                </div>
                <button type="button" onclick="MultiOrderGuide.triggerChecklistAction(${idx})" class="shrink-0 ${c.done ? 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50' : 'bg-teal-700 hover:bg-teal-800 text-white shadow-xs'} text-[11px] font-extrabold px-3 py-2 rounded-xl transition">
                  ${esc(c.btn)}
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      const stepsPreview = buildSpotlightSteps();
      bodyHtml = `
        <div class="space-y-3.5 pb-2">
          <div class="bg-gradient-to-l from-slate-900 via-teal-950 to-slate-900 text-white rounded-2xl p-4 space-y-2.5 shadow-md">
            <div class="inline-flex items-center gap-1.5 text-[10px] font-extrabold bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full">
              <span>🎯</span>
              <span>${en ? `Tailored for: ${roleLabel}` : `מותאם אישית לתפקיד: ${roleLabel}`}</span>
            </div>
            <h4 class="text-base font-extrabold leading-snug">${en ? '30-Second Interactive On-Screen Tour' : 'סיור מואר על המסך האמיתי (30 שניות)'}</h4>
            <p class="text-xs text-slate-200 leading-relaxed">
              ${en
                ? 'We will spotlight each key area directly on your live screen with short 1-sentence explanations. Skip or exit anytime.'
                : 'נראה לך באור זרקורים כל אזור מרכזי על המסך האמיתי של האפליקציה עם הסבר קצר ותכל׳סי. אפשר לדלג או לצאת בכל רגע.'}
            </p>
            <button type="button" onclick="MultiOrderGuide.startSpotlightTour()" class="w-full bg-amber-400 hover:bg-amber-300 active:scale-[0.99] text-slate-950 font-extrabold text-sm py-3 rounded-xl shadow transition">
              ▶️ ${en ? `Start Live Tour (${stepsPreview.length} stops)` : `התחל סיור מואר עכשיו (${stepsPreview.length} תחנות)`}
            </button>
          </div>

          <div class="space-y-1.5">
            <div class="text-[11px] font-extrabold text-slate-500 px-1">${en ? 'What the tour covers:' : 'מה תעבור בסיור:'}</div>
            ${stepsPreview.map((s, idx) => `
              <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-2.5">
                <span class="w-6 h-6 rounded-full bg-teal-700 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">${idx + 1}</span>
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-slate-900">${esc(s.title)}</div>
                  <div class="text-[11px] text-slate-600 leading-snug">${esc(s.body)}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    card.innerHTML = `
      <!-- Header -->
      <div class="bg-gradient-to-l from-teal-900 via-teal-800 to-emerald-800 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-xl shrink-0">📖</span>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <h3 class="text-sm sm:text-base font-extrabold leading-tight">${en ? 'Smart App Guide' : 'מדריך חכם לאפליקציה'}</h3>
              <span class="text-[10px] font-extrabold bg-white/15 border border-white/25 px-2 py-0.5 rounded-full">${esc(roleLabel)}</span>
            </div>
            <p class="text-[11px] text-teal-100 leading-snug mt-0.5">${en ? 'All tools explained clearly — with 1-tap launch & live tour' : 'הסבר ברור על כל הפיצ׳רים • הפעלה בלחיצה וסיור חי'}</p>
          </div>
        </div>
        <button type="button" onclick="MultiOrderGuide.closeHub()" class="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white font-bold flex items-center justify-center shrink-0 transition">✕</button>
      </div>

      <!-- 3 Smart Tabs -->
      <div class="px-4 pt-3 pb-2 bg-white border-b border-slate-100 shrink-0">
        <div class="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl text-[11px] sm:text-xs font-extrabold">
          <button type="button" onclick="MultiOrderGuide.setHubTab('features')" class="py-2 px-1.5 rounded-lg transition ${hubTab === 'features' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-white'}">
            📚 ${en ? `Features (${FEATURES.length})` : `כל הפיצ׳רים (${FEATURES.length})`}
          </button>
          <button type="button" onclick="MultiOrderGuide.setHubTab('checklist')" class="py-2 px-1.5 rounded-lg transition ${hubTab === 'checklist' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-white'}">
            ⚡ ${en ? `Start (${chkDone}/${checklist.length})` : `התחלה (${chkDone}/${checklist.length})`}
          </button>
          <button type="button" onclick="MultiOrderGuide.setHubTab('tour')" class="py-2 px-1.5 rounded-lg transition ${hubTab === 'tour' ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-white'}">
            🎯 ${en ? 'Live Tour' : 'סיור מואר'}
          </button>
        </div>
      </div>

      <!-- Scrollable Content -->
      <div class="p-4 overflow-y-auto flex-1">
        ${bodyHtml}
      </div>
    `;

    if (preserveFocus) {
      const inp = document.getElementById('moGuideSearchInput');
      if (inp) {
        inp.focus();
        const len = inp.value.length;
        try { inp.setSelectionRange(len, len); } catch (e) {}
      }
    }
  }

  // ==================== LIVE ON-SCREEN SPOTLIGHT TOUR ENGINE ====================
  function isVisibleEl(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4;
  }

  function buildSpotlightSteps() {
    const en = isEn();
    const role = getRoleKey();
    const raw = [];

    if (role === 'teacher') {
      raw.push(
        {
          selector: '#teacherHeroBanner',
          title: en ? 'Your Building Hub' : 'מוקד אחראי המבנה שלך',
          body: en
            ? 'See your pinned buildings here and track live repair status without noise from other sites.'
            : 'כאן מופיעים המבנים המוצמדים שלך עם מעקב חי אחרי כל קריאה — נקי ובלי רעש ממבנים אחרים.'
        },
        {
          selector: '#bottomBarTeacher',
          title: en ? 'Open a Ticket in 1 Tap' : 'פתיחת קריאה בלחיצה אחת',
          body: en
            ? 'Report a fault with photos straight from here, or open the menu to pin sites and switch language.'
            : 'דווח על תקלה חדשה עם תמונות ישירות מכאן, או פתח את התפריט להצמדת מבנים.'
        },
        {
          selector: '#borisFabBtn',
          title: en ? 'Boris Smart Assistant' : 'בוריס — העוזר החכם',
          body: en
            ? 'Speak or type naturally to open a ticket or request a defect summary for your site.'
            : 'דבר או הקלד בעברית חופשית כדי לפתוח קריאה או להוציא דוח ליקויים למבנה שלך.'
        },
        {
          selector: '#headerMenuBtn',
          title: en ? 'Menu & Smart Guide' : 'תפריט ומדריך מלא',
          body: en
            ? 'Access pinned sites, language switch, feedback, and return to this guide anytime.'
            : 'כאן נמצאים המבנים המוצמדים, שליחת משוב והמדריך המלא בכל רגע.'
        }
      );
    } else {
      raw.push(
        {
          selector: '#appMainHeader',
          title: en ? 'Header, Sync & Language' : 'כותרת, סנכרון ושפה',
          body: en
            ? 'Live cloud/offline sync dot, instant HE/EN switch, and quick refresh. Your changes are always saved even offline.'
            : 'נקודת סנכרון חיה (ענן / אופליין), החלפת שפה ורענון. גם בלי קליטה בשטח — כל שינוי נשמר ומסתנכרן אוטומטית.'
        },
        {
          selector: '#mainRoleNav',
          title: en ? 'Switch Views Instantly' : 'מעבר מהיר בין תצוגות',
          body: en
            ? 'Jump between Active Work Orders, Region/City breakdown, and Manager Overview with the interactive map.'
            : 'עבור בלחיצה בין כל המשימות הפעילות, פילוח לפי אזור ויישוב, ותמונת מצב עם מפת השליטה הארצית.'
        },
        {
          selector: '#techSearchInput',
          title: en ? 'Instant Search & Collapsible Tree' : 'חיפוש מהיר ורשימה ממוזערת',
          body: en
            ? 'Type any site, street, fault, or ticket ID. Sites stay collapsed by Region → City → Site so long lists stay fast.'
            : 'הקלד שם מבנה, רחוב או תקלה לסינון מיידי. הרשימה מסודרת ממוזערת לפי אזור ← יישוב ← מבנה לעבודה מהירה.'
        },
        {
          selector: '#bottomRouteBtn',
          fallbackSelector: '#bottomSoloNewTaskBtn',
          title: en ? 'Daily Route & Truck Loadout' : 'סבב יומי וצ׳ק-ליסט לרכב',
          body: en
            ? 'Pick today\'s stops, navigate with Waze, view your auto-built truck loadout checklist, and manage your materials dictionary.'
            : 'בחר את תחנות היום, נווט ב-Waze, קבל צ׳ק-ליסט העמסה מרוכז לרכב ונהל את מילון החומרים שלך.'
        },
        {
          selector: '#bottomShoppingBtn',
          title: en ? 'Supplies & Parts List' : 'רשימת ציוד והצטיידות',
          body: en
            ? 'Add single items or paste full shopping lists, link parts to sites, and share straight to WhatsApp.'
            : 'הכנס פריט בודד או הדבק רשימת קניות שלמה, קשר למבנים ושלח לספק בוואטסאפ.'
        },
        {
          selector: '#borisFabBtn',
          title: en ? 'Boris — Smart Ops Assistant' : 'בוריס — עוזר התפעול החכם',
          body: en
            ? 'Control the app by voice or text: open/close tickets, update routes, query live status, and build WhatsApp reports.'
            : 'שליטה בקול או בטקסט: פתיחת וסגירת קריאות, עדכון סבבים, דוחות מרוכזים ותשובות חיות מהנתונים.'
        },
        {
          selector: '#headerMenuBtn',
          title: en ? 'All Pro Tools Inside Menu' : 'כל הכלים המתקדמים בתפריט',
          body: en
            ? 'Open Upcoming Schedule, Safety Report Scanner, WhatsApp Hub, Sites & Crew, Branding, Backup/Trash, and this Guide.'
            : 'כאן מחכים לך לו״ז לימים הקרובים, סורק דוחות בטיחות, מרכז וואטסאפ, ניהול מבנים וצוות, מיתוג, גיבוי וסל מחזור.'
        }
      );
    }

    return raw.map((step) => {
      let el = document.querySelector(step.selector);
      if (!isVisibleEl(el) && step.fallbackSelector) {
        el = document.querySelector(step.fallbackSelector);
      }
      return { ...step, el };
    }).filter((s) => isVisibleEl(s.el));
  }

  function ensureSpotlightDom() {
    if (document.getElementById('moSpotlightOverlay')) return;
    const wrap = document.createElement('div');
    wrap.id = 'moSpotlightOverlay';
    wrap.setAttribute('data-no-i18n', '');
    wrap.className = 'hidden fixed inset-0 z-[95]';
    wrap.innerHTML = `
      <div id="moSpotlightBackdrop" class="fixed inset-0 bg-transparent" onclick="MultiOrderGuide.stopSpotlight()"></div>
      <div id="moSpotlightRing" class="fixed pointer-events-none rounded-2xl border-2 border-amber-400 transition-all duration-200" style="box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.74), 0 0 0 4px rgba(251, 191, 36, 0.45);"></div>
      <div id="moSpotlightTip" class="fixed bg-white text-slate-900 rounded-2xl shadow-2xl border-2 border-teal-600 p-4 w-[calc(100vw-24px)] max-w-sm space-y-2.5 transition-all duration-200"></div>
    `;
    document.body.appendChild(wrap);
  }

  function positionSpotlightStep() {
    if (!spotlightActive || !spotlightSteps.length) return;
    const step = spotlightSteps[spotlightIdx];
    const ring = document.getElementById('moSpotlightRing');
    const tip = document.getElementById('moSpotlightTip');
    if (!step || !step.el || !ring || !tip) return;

    const r = step.el.getBoundingClientRect();
    const pad = 6;
    const top = Math.max(4, r.top - pad);
    const left = Math.max(4, r.left - pad);
    const width = Math.min(window.innerWidth - 8, r.width + pad * 2);
    const height = Math.min(window.innerHeight - 8, r.height + pad * 2);

    ring.style.top = `${top}px`;
    ring.style.left = `${left}px`;
    ring.style.width = `${width}px`;
    ring.style.height = `${height}px`;

    const en = isEn();
    const isLast = spotlightIdx === spotlightSteps.length - 1;
    const pct = Math.round(((spotlightIdx + 1) / spotlightSteps.length) * 100);

    tip.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-extrabold bg-teal-100 text-teal-900 px-2 py-0.5 rounded-full">
          🎯 ${spotlightIdx + 1} / ${spotlightSteps.length}
        </span>
        <button type="button" onclick="MultiOrderGuide.stopSpotlight()" class="text-[11px] font-bold text-slate-400 hover:text-slate-700 px-1.5 py-0.5 rounded-lg">
          ${en ? 'Skip ✕' : 'דלג ✕'}
        </button>
      </div>
      <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div class="h-full bg-teal-600 rounded-full transition-all" style="width:${pct}%"></div>
      </div>
      <div class="space-y-1">
        <h4 class="text-sm font-extrabold text-slate-950">${esc(step.title)}</h4>
        <p class="text-xs font-medium text-slate-600 leading-relaxed">${esc(step.body)}</p>
      </div>
      <div class="flex items-center justify-between gap-2 pt-1">
        <button type="button" onclick="MultiOrderGuide.prevSpotlight()" ${spotlightIdx === 0 ? 'disabled' : ''} class="px-3 py-2 rounded-xl text-xs font-extrabold border transition ${spotlightIdx === 0 ? 'border-slate-200 text-slate-300 cursor-not-allowed' : 'border-slate-300 text-slate-700 hover:bg-slate-100'}">
          ${en ? '← Back' : 'הקודם →'}
        </button>
        <button type="button" onclick="MultiOrderGuide.nextSpotlight()" class="flex-1 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white text-xs font-extrabold py-2.5 px-3 rounded-xl shadow-xs transition">
          ${isLast ? (en ? '✅ Finish & Open Full Guide' : '✅ סיום (ופתח מדריך מלא)') : (en ? 'Next →' : 'הבא ←')}
        </button>
      </div>
    `;

    // Measure tooltip height and place cleanly above or below target without overflowing viewport
    tip.style.left = `${Math.max(12, Math.min(window.innerWidth - tip.offsetWidth - 12, left + width / 2 - tip.offsetWidth / 2))}px`;
    const tipH = tip.offsetHeight || 180;
    const spaceBelow = window.innerHeight - (top + height);
    const spaceAbove = top;
    let tipTop;
    if (spaceBelow >= tipH + 18) {
      tipTop = top + height + 12;
    } else if (spaceAbove >= tipH + 18) {
      tipTop = top - tipH - 12;
    } else {
      tipTop = Math.max(12, Math.round((window.innerHeight - tipH) / 2));
    }
    tip.style.top = `${Math.max(12, Math.min(window.innerHeight - tipH - 12, tipTop))}px`;
  }

  function showSpotlightStep(idx) {
    if (!spotlightSteps.length) {
      stopSpotlight();
      return;
    }
    spotlightIdx = Math.max(0, Math.min(spotlightSteps.length - 1, idx));
    const step = spotlightSteps[spotlightIdx];
    if (step && step.el && typeof step.el.scrollIntoView === 'function') {
      const stylePos = window.getComputedStyle(step.el).position;
      if (stylePos !== 'fixed' && stylePos !== 'sticky') {
        try { step.el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }
    }
    setTimeout(positionSpotlightStep, 180);
  }

  function startSpotlightTour() {
    markPromptSeen();
    closeHub();
    if (typeof closeAppMenuModal === 'function') closeAppMenuModal();

    // Ensure manager/tech starts on main view so search & nav are visible
    if (getRoleKey() !== 'teacher' && typeof switchRole === 'function') {
      try { switchRole('tech'); } catch (e) {}
    }

    setTimeout(() => {
      spotlightSteps = buildSpotlightSteps();
      if (!spotlightSteps.length) {
        openHub('features');
        return;
      }
      ensureSpotlightDom();
      spotlightActive = true;
      document.getElementById('moSpotlightOverlay')?.classList.remove('hidden');

      resizeHandler = () => positionSpotlightStep();
      keyHandler = (ev) => {
        if (!spotlightActive) return;
        if (ev.key === 'Escape') stopSpotlight();
        else if (ev.key === 'ArrowLeft') isEn() ? prevSpotlight() : nextSpotlight();
        else if (ev.key === 'ArrowRight') isEn() ? nextSpotlight() : prevSpotlight();
      };
      window.addEventListener('resize', resizeHandler);
      window.addEventListener('scroll', resizeHandler, true);
      window.addEventListener('keydown', keyHandler);

      showSpotlightStep(0);
    }, 160);
  }

  function nextSpotlight() {
    if (spotlightIdx >= spotlightSteps.length - 1) {
      try { localStorage.setItem(TOUR_DONE_KEY, '1'); } catch (e) {}
      stopSpotlight();
      openHub('features');
      return;
    }
    showSpotlightStep(spotlightIdx + 1);
  }

  function prevSpotlight() {
    if (spotlightIdx > 0) showSpotlightStep(spotlightIdx - 1);
  }

  function stopSpotlight() {
    spotlightActive = false;
    document.getElementById('moSpotlightOverlay')?.classList.add('hidden');
    if (resizeHandler) {
      window.removeEventListener('resize', resizeHandler);
      window.removeEventListener('scroll', resizeHandler, true);
      resizeHandler = null;
    }
    if (keyHandler) {
      window.removeEventListener('keydown', keyHandler);
      keyHandler = null;
    }
  }

  return {
    openHub,
    closeHub,
    setHubTab,
    setCategory,
    setSearch,
    toggleFeatureCard,
    triggerFeatureAction,
    triggerChecklistAction,
    startSpotlightTour,
    nextSpotlight,
    prevSpotlight,
    stopSpotlight
  };
})();
