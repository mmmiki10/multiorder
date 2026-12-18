// MultiOrder Tenant, White-Label & Multi-Industry Engine v3.0
window.TenantEngine = (function () {
  const ACTIVE_ORG_KEY = 'multiorder_active_org_v1';
  const SAVED_ORGS_KEY = 'multiorder_saved_orgs_v1';
  const BACKUP_SCHEMA_VERSION = 2;

  const BRAND_COLOR_PRESETS = [
    { name: 'טורקיז', hex: '#0f766e' },
    { name: 'כחול עסקי', hex: '#0284c7' },
    { name: 'אינדיגו', hex: '#4f46e5' },
    { name: 'ירוק טבע', hex: '#15803d' },
    { name: 'כתום לוגיסטיקה', hex: '#d97706' },
    { name: 'אדום בטיחות', hex: '#be123c' },
    { name: 'שחור אלגנטי', hex: '#0f172a' },
    { name: 'סגול מודרני', hex: '#7c3aed' }
  ];

  const BUILTIN_TEMPLATES = {
    delivery: {
      id: 'delivery',
      version: 2,
      name_he: 'שליחויות והפצה',
      name_en: 'Deliveries & Logistics',
      icon: '📦',
      default_color: '#d97706',
      labels: {
        site: 'יעד / לקוח',
        sites: 'יעדים',
        allSites: 'כל היעדים',
        siteShort: 'יעד',
        siteIcon: '📍',
        itemsIcon: '📦',
        task: 'משלוח',
        tasks: 'משלוחים',
        taskShort: 'משלוח',
        taskNew: 'פתיחת משלוח חדש',
        worker: 'שליח',
        workers: 'שליחים',
        requester: 'מוקד / שולח',
        manager: 'סדרן הפצה',
        managers: 'סדרני הפצה',
        items: 'חבילות וציוד הפצה',
        issueField: 'פרטי משלוח / חבילה',
        issuePlaceholder: 'לדוגמה: 2 קרטונים שביר / מעטפת מסמכים דחופה / איסוף חבילה',
        domainAction: 'שליחויות והפצה',
        vehicle: 'רכב הפצה',
        routeTitle: 'קו החלוקה של היום',
        routeShort: 'קו חלוקה',
        shoppingTitle: 'ציוד הפצה וחבילות',
        shoppingShort: 'ציוד והפצה',
        contactFileTitle: 'כרטיס לקוח / יעד',
        contactNameLabel: 'שם איש קשר / מקבל:',
        gateCodeLabel: '🔑 קוד כניסה / קומה / שער:',
        siteNotesLabel: '📝 הנחיות מסירה קבועות (שעות קבלה, חניה, פריקה):',
        summaryNotesLabel: 'הערות מסירה:',
        summaryNotesPlaceholder: 'לדוגמה: נמסר לידי הלקוח / הושאר בעמדת הקבלה...',
        regionDefault: 'אזור הפצה'
      },
      statuses: {
        'פתוחה': { label: 'ממתין לאיסוף', icon: '📦', doneBtn: '' },
        'בטיפול': { label: 'בדרך ליעד', icon: '🚚', doneBtn: '' },
        'ממתין לחלק': { label: 'ממתין לתיאום', icon: '📞', doneBtn: '' },
        'טופלה': { label: 'נמסר', icon: '✅', doneBtn: '✅ סמן כנמסר' }
      },
      photos: {
        before: 'צילום איסוף',
        after: 'הוכחת מסירה',
        beforeShort: 'איסוף',
        afterShort: 'מסירה ✓',
        beforeOnly: 'צילום איסוף חבילה',
        afterOnly: 'הוכחת מסירה ליעד ✓',
        newTaskPhoto: 'צילום איסוף / חבילה'
      },
      categories: ['משלוח רגיל', 'משלוח אקספרס', 'שביר / מיוחד', 'איסוף והחזרה', 'מסמכים', 'כללי'],
      categoryIcons: {
        'משלוח רגיל': '📦',
        'משלוח אקספרס': '⚡',
        'שביר / מיוחד': '🍷',
        'איסוף והחזרה': '🔄',
        'מסמכים': '📄',
        'כללי': '🚚'
      },
      categoryRules: [
        { cat: 'משלוח אקספרס', words: ['אקספרס', 'בהול', 'דחוף', 'מיידי', 'היום', 'אולטרה'] },
        { cat: 'שביר / מיוחד', words: ['שביר', 'זכוכית', 'עדין', 'קירור', 'מקרר', 'מיוחד', 'כבד', 'משטח'] },
        { cat: 'איסוף והחזרה', words: ['איסוף', 'החזרה', 'החלפה', 'זיכוי', 'חזרה'] },
        { cat: 'מסמכים', words: ['מסמך', 'מסמכים', 'מעטפה', 'חוזה', 'חתימה', 'צ׳ק', 'חשבונית'] },
        { cat: 'משלוח רגיל', words: ['חבילה', 'חבילות', 'ארגז', 'קרטון', 'משלוח', 'שקית', 'ציוד'] }
      ],
      quickTags: [
        { cat: 'משלוח רגיל', prefix: 'משלוח חבילה - ', prio: null, icon: '📦', label: 'משלוח רגיל', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'משלוח אקספרס', prefix: 'משלוח אקספרס דחוף - ', prio: 'דחופה', icon: '⚡', label: 'אקספרס דחוף', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' },
        { cat: 'שביר / מיוחד', prefix: 'משלוח שביר / מיוחד - ', prio: 'גבוהה', icon: '🍷', label: 'שביר / מיוחד', cls: 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200' },
        { cat: 'איסוף והחזרה', prefix: 'איסוף והחזרה - ', prio: null, icon: '🔄', label: 'איסוף / החזרה', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'מסמכים', prefix: 'מסירת מסמכים - ', prio: null, icon: '📄', label: 'מסמכים / מעטפה', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'כללי', prefix: 'משלוח בתיאום מראש - ', prio: null, icon: '📞', label: 'בתיאום מראש', cls: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' }
      ],
      presetMaterials: [
        'חבילות', 'מדבקות כתובת', 'ארגזים', 'ציוד קשירה', 'ניילון נצמד',
        'מדבקות שביר', 'שקיות אטימה', 'עגלת משא', 'סרט הדבקה', 'תעודות משלוח',
        'רצועות ראצ׳ט', 'שמיכות הגנה', 'מעטפות מרופדות', 'עט סימון'
      ],
      materialsDict: [
        { id: 'dl-pkg', category: 'משלוח רגיל', label: 'חבילות / ארגזים / קרטונים', keywords: ['חבילה', 'חבילות', 'ארגז', 'קרטון', 'משלוח'], materials: ['חבילות', 'ארגזים', 'מדבקות כתובת', 'סרט הדבקה', 'תעודות משלוח'] },
        { id: 'dl-fragile', category: 'שביר / מיוחד', label: 'שביר / ציוד עדין', keywords: ['שביר', 'זכוכית', 'עדין', 'מכשיר', 'מסך'], materials: ['מדבקות שביר', 'ניילון נצמד', 'שמיכות הגנה', 'ציוד קשירה'] },
        { id: 'dl-heavy', category: 'שביר / מיוחד', label: 'משטח / ציוד כבד', keywords: ['כבד', 'משטח', 'גדול', 'פריקה', 'קומות'], materials: ['עגלת משא', 'רצועות ראצ׳ט', 'ציוד קשירה'] },
        { id: 'dl-docs', category: 'מסמכים', label: 'מסמכים / מעטפות / חתימה', keywords: ['מסמך', 'מסמכים', 'מעטפה', 'חוזה', 'חתימה'], materials: ['שקיות אטימה', 'מעטפות מרופדות', 'תעודות משלוח', 'עט סימון'] },
        { id: 'dl-pickup', category: 'איסוף והחזרה', label: 'איסוף והחזרה', keywords: ['איסוף', 'החזרה', 'החלפה'], materials: ['מדבקות כתובת', 'שקיות אטימה', 'סרט הדבקה', 'תעודות משלוח'] }
      ],
      scanner: {
        mode: 'delivery_list',
        enableSanitationFilter: false,
        title: 'קליטת רשימת משלוחים / צ׳קליסט מסירה',
        subtitle: 'המרת רשימת כתובות, קו חלוקה או צילום תעודות משלוח ליעדים ומשלוחים מסודרים',
        menuLabel: 'קליטת רשימת משלוחים / צ׳קליסט',
        placeholder: 'צלם דף חלוקה, העלה PDF או הדבק כאן רשימת משלוחים (שורה לכל משלוח)...\nלדוגמה:\n1. א.ב. ציוד - פתח תקווה - 3 ארגזים רגיל\n2. משלוח אקספרס דחוף - מעטפת מסמכים לחתימה\n3. קרטון שביר ללקוח דנה - לתאם טלפונית לפני הגעה',
        typeOptions: [
          { value: 'auto', label: '📦 רשימת משלוחים / קו חלוקה' },
          { value: 'checklist', label: '📋 צ׳קליסט מסירה ואיסופים' }
        ],
        maintTabTitle: '📦 משלוחים לשיבוץ',
        ignoredTabTitle: '🚫 שורות שסוננו',
        sourceDefault: 'רשימת משלוחים'
      },
      requesterPresets: [
        { icon: '📦', label: 'החבילה מוכנה לאיסוף', text: 'החבילה מוכנה ומחכה לאיסוף מיידי' },
        { icon: '🕐', label: 'שעות קבלה עד 16:00', text: 'הלקוח זמין לקבלת המשלוח היום עד השעה 16:00' },
        { icon: '📞', label: 'להתקשר לפני הגעה', text: 'נא להתקשר ללקוח 15 דקות לפני הגעה ליעד' },
        { icon: '📍', label: 'עדכון כתובת / הערה', text: 'עדכון חשוב לכתובת או להנחיות המסירה' }
      ],
      card: {
        doneTitle: 'אישור מסירה והשלמת משלוח',
        activeTitle: 'עדכון סטטוס משלוח',
        multiDoneTitle: 'סיכום מסירות והפצה',
        multiActiveTitle: 'דוח סטטוס משלוחים',
        siteHeader: 'יעד / לקוח',
        summaryLabel: 'הערות מסירה:',
        itemsLabel: 'חבילות וציוד:',
        defaultDoneNote: 'המשלוח נמסר ליעד בשלמותו.',
        modalTitle: 'כרטיס אישור מסירה ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו שלך והוכחת מסירה לשליחה ללקוח או למוקד'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'יעד/לקוח', 'כתובת', 'סוג משלוח', 'פרטי משלוח', 'דחיפות', 'סטטוס', 'שליח', 'תאריך פתיחה', 'ימים פתוח', 'תאריך מסירה', 'נמסר ע״י', 'חבילות/ציוד', 'הערות']
    },

    cleaning: {
      id: 'cleaning',
      version: 2,
      name_he: 'ניקיון ואחזקה',
      name_en: 'Cleaning Services',
      icon: '🧹',
      default_color: '#0284c7',
      labels: {
        site: 'נכס / משרד',
        sites: 'נכסים',
        allSites: 'כל הנכסים',
        siteShort: 'נכס',
        siteIcon: '🏢',
        itemsIcon: '🧴',
        task: 'משימת ניקיון',
        tasks: 'משימות ניקיון',
        taskShort: 'משימה',
        taskNew: 'פתיחת משימת ניקיון חדשה',
        worker: 'עובד/ת ניקיון',
        workers: 'צוות ניקיון',
        requester: 'אחראי נכס',
        manager: 'מנהל עבודה',
        managers: 'מנהלי עבודה',
        items: 'חומרי ניקוי וציוד',
        issueField: 'פירוט משימת הניקיון',
        issuePlaceholder: 'לדוגמה: שטיפה יסודית + חיטוי חדרי רחצה / ניקוי חלונות',
        domainAction: 'ניקיון ואחזקה',
        vehicle: 'עגלה / רכב ניקיון',
        routeTitle: 'מסלול הניקיון של היום',
        routeShort: 'מסלול ניקיון',
        shoppingTitle: 'חומרי ניקוי והצטיידות',
        shoppingShort: 'חומרי ניקוי',
        contactFileTitle: 'כרטיס נכס / משרד',
        contactNameLabel: 'שם אחראי נכס:',
        gateCodeLabel: '🔑 קוד כניסה / אזעקה / מפתח:',
        siteNotesLabel: '📝 הנחיות ניקיון קבועות (מחסן חומרים, שעות כניסה, דגשים):',
        summaryNotesLabel: 'סיכום ניקיון:',
        summaryNotesPlaceholder: 'תאר בקצרה מה נוקה והושלם בנכס...',
        regionDefault: 'אזור שירות'
      },
      statuses: {
        'פתוחה': { label: 'ממתין', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'בניקיון', icon: '🧹', doneBtn: '' },
        'ממתין לחלק': { label: 'חסר חומר', icon: '🧴', doneBtn: '' },
        'טופלה': { label: 'הושלם', icon: '✅', doneBtn: '✅ סמן כהושלם' }
      },
      photos: {
        before: 'מצב לפני ניקיון',
        after: 'אישור אחרי ניקיון',
        beforeShort: 'לפני ניקיון',
        afterShort: 'אחרי ניקיון ✓',
        beforeOnly: 'תיעוד מצב לפני ניקיון',
        afterOnly: 'אישור מצב אחרי ניקיון ✓',
        newTaskPhoto: 'צילום מצב לפני ניקיון'
      },
      categories: ['ניקיון שוטף', 'פוליש והברקה', 'חלונות וזכוכיות', 'חיטוי וחדרי רחצה', 'ניקיון אחרי שיפוץ', 'כללי'],
      categoryIcons: {
        'ניקיון שוטף': '🧹',
        'פוליש והברקה': '✨',
        'חלונות וזכוכיות': '🪟',
        'חיטוי וחדרי רחצה': '🧴',
        'ניקיון אחרי שיפוץ': '🏗️',
        'כללי': '🧽'
      },
      categoryRules: [
        { cat: 'פוליש והברקה', words: ['פוליש', 'הברקה', 'וקס', 'קריסטל', 'מכונת שטיפה'] },
        { cat: 'חלונות וזכוכיות', words: ['חלון', 'חלונות', 'זכוכית', 'ויטרינה', 'מראה', 'תריס'] },
        { cat: 'חיטוי וחדרי רחצה', words: ['חיטוי', 'שירותים', 'אסלה', 'כיור', 'אבנית', 'ריח', 'מטבחון'] },
        { cat: 'ניקיון אחרי שיפוץ', words: ['שיפוץ', 'אבק בנייה', 'צבע', 'טיח', 'רובה', 'יסודי'] },
        { cat: 'ניקיון שוטף', words: ['שוטף', 'שטיפה', 'טאטוא', 'שאיבה', 'פחים', 'משרד', 'לובי'] }
      ],
      quickTags: [
        { cat: 'ניקיון שוטף', prefix: 'ניקיון שוטף - ', prio: null, icon: '🧹', label: 'ניקיון שוטף', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'חיטוי וחדרי רחצה', prefix: 'חיטוי וניקוי חדרי רחצה - ', prio: null, icon: '🧴', label: 'חיטוי ושירותים', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'חלונות וזכוכיות', prefix: 'ניקוי חלונות וזכוכיות - ', prio: null, icon: '🪟', label: 'חלונות וזכוכיות', cls: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-200' },
        { cat: 'פוליש והברקה', prefix: 'פוליש והברקת רצפות - ', prio: null, icon: '✨', label: 'פוליש והברקה', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'ניקיון אחרי שיפוץ', prefix: 'ניקיון יסודי אחרי שיפוץ - ', prio: 'גבוהה', icon: '🏗️', label: 'אחרי שיפוץ', cls: 'bg-orange-50 hover:bg-orange-100 text-orange-900 border-orange-200' },
        { cat: 'כללי', prefix: 'ניקיון דחוף / מפגע - ', prio: 'דחופה', icon: '🚨', label: 'ניקיון דחוף', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' }
      ],
      presetMaterials: [
        'נוזל רצפות', 'אקונומיקה', 'נוזל חלונות', 'מטליות מיקרופייבר', 'שקיות אשפה עבות',
        'כפפות חד-פעמיות', 'מגב ומטאטא', 'מסיר אבנית', 'מסיר שומנים', 'תרסיס חיטוי',
        'סקוץ׳', 'נייר תעשייתי', 'שואב אבק', 'ווקס / פוליש'
      ],
      materialsDict: [
        { id: 'cl-floor', category: 'ניקיון שוטף', label: 'שטיפת רצפות וניקיון שוטף', keywords: ['שטיפה', 'רצפה', 'שוטף', 'לובי', 'משרד'], materials: ['נוזל רצפות', 'מגב ומטאטא', 'מטליות מיקרופייבר', 'שקיות אשפה עבות'] },
        { id: 'cl-san', category: 'חיטוי וחדרי רחצה', label: 'חיטוי ושירותים', keywords: ['חיטוי', 'שירותים', 'אסלה', 'כיור', 'אבנית'], materials: ['אקונומיקה', 'מסיר אבנית', 'תרסיס חיטוי', 'כפפות חד-פעמיות'] },
        { id: 'cl-glass', category: 'חלונות וזכוכיות', label: 'חלונות וזכוכיות', keywords: ['חלון', 'חלונות', 'זכוכית', 'ויטרינה', 'מראה'], materials: ['נוזל חלונות', 'מטליות מיקרופייבר', 'נייר תעשייתי'] },
        { id: 'cl-post', category: 'ניקיון אחרי שיפוץ', label: 'ניקיון אחרי שיפוץ / שומנים', keywords: ['שיפוץ', 'יסודי', 'שומן', 'מטבח', 'אבק'], materials: ['מסיר שומנים', 'סקוץ׳', 'שואב אבק', 'שקיות אשפה עבות'] }
      ],
      scanner: {
        mode: 'checklist',
        enableSanitationFilter: false,
        title: 'קליטת צ׳קליסט ניקיון לנכס',
        subtitle: 'המרת רשימת משימות ניקיון או ביקורת לקוח למשימות מסודרות',
        menuLabel: 'קליטת צ׳קליסט ניקיון',
        placeholder: 'הדבק כאן רשימת משימות ניקיון (שורה לכל משימה)...\nלדוגמה:\n1. ניקוי יסודי לחלונות וויטרינה בכניסה\n2. חיטוי מלא של חדרי הרחצה והמטבחון\n3. שאיבת שטיחים והחלפת שקיות אשפה',
        typeOptions: [
          { value: 'auto', label: '🧹 צ׳קליסט ניקיון לנכס' },
          { value: 'checklist', label: '📋 רשימת בקשות לקוח' }
        ],
        maintTabTitle: '🧹 משימות ניקיון לשיבוץ',
        ignoredTabTitle: '🚫 שורות שסוננו',
        sourceDefault: 'צ׳קליסט ניקיון'
      },
      requesterPresets: [
        { icon: '🔑', label: 'הנכס פתוח לניקיון', text: 'הנכס פתוח — ניתן להיכנס ולהתחיל בניקיון' },
        { icon: '🕐', label: 'כניסה עד 17:00', text: 'ניתן לבצע ניקיון היום עד השעה 17:00' },
        { icon: '📞', label: 'תיאום מפתח', text: 'נא לתאם קבלת מפתח לפני ההגעה לנכס' },
        { icon: '✨', label: 'דגש מיוחד לניקיון', text: 'עדכון: נדרש דגש מיוחד באזור הכניסה / המטבחון' }
      ],
      card: {
        doneTitle: 'אישור השלמת ניקיון',
        activeTitle: 'עדכון משימת ניקיון',
        multiDoneTitle: 'סיכום עבודות ניקיון',
        multiActiveTitle: 'דוח סטטוס ניקיון',
        siteHeader: 'הנכס המנוקה',
        summaryLabel: 'סיכום ניקיון:',
        itemsLabel: 'חומרי ניקוי וציוד:',
        defaultDoneNote: 'הניקיון הושלם ונבדקה תקינות ושביעות רצון במקום.',
        modalTitle: 'כרטיס אישור ניקיון ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו שלך ותמונות לפני/אחרי לשליחה ללקוח'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'נכס/משרד', 'כתובת', 'סוג ניקיון', 'משימה', 'דחיפות', 'סטטוס', 'עובד/ת ניקיון', 'תאריך פתיחה', 'ימים פתוח', 'תאריך סיום', 'בוצע ע״י', 'חומרים', 'הערות']
    },

    maintenance: {
      id: 'maintenance',
      version: 2,
      name_he: 'תחזוקה ותפעול מבנים',
      name_en: 'Facility Maintenance',
      icon: '🛠️',
      default_color: '#0f766e',
      labels: {
        site: 'אתר / מבנה',
        sites: 'אתרים',
        allSites: 'כל האתרים',
        siteShort: 'אתר',
        siteIcon: '🏢',
        itemsIcon: '🔩',
        task: 'קריאת תחזוקה',
        tasks: 'קריאות',
        taskShort: 'קריאה',
        taskNew: 'פתיחת קריאת תחזוקה חדשה',
        worker: 'טכנאי',
        workers: 'טכנאים ואנשי שטח',
        requester: 'אחראי אתר',
        manager: 'מנהל אזור',
        managers: 'מנהלי אזור',
        items: 'חלקים וחומרים',
        issueField: 'מהות התקלה',
        issuePlaceholder: 'לדוגמה: נזילה בברז / תיקון ציר שער / תקלה במזגן',
        domainAction: 'תחזוקה',
        vehicle: 'רכב שירות',
        routeTitle: 'הסבב של היום',
        routeShort: 'הסבב שלי',
        shoppingTitle: 'רשימת קניות והצטיידות',
        shoppingShort: 'הצטיידות',
        contactFileTitle: 'תיק אתר / מבנה',
        contactNameLabel: 'שם איש קשר / אחראי אתר:',
        gateCodeLabel: '🔑 קוד שער / כניסה:',
        siteNotesLabel: '📝 הערות קבועות למבנה (לוח חשמל, שיבר מים, דוד וכו׳):',
        summaryNotesLabel: 'סיכום ביצוע:',
        summaryNotesPlaceholder: 'תאר בקצרה מה בוצע בשטח...',
        regionDefault: 'אזור פעילות'
      },
      statuses: {
        'פתוחה': { label: 'פתוחה', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'בטיפול', icon: '🔧', doneBtn: '' },
        'ממתין לחלק': { label: 'ממתין לחלק', icon: '📦', doneBtn: '' },
        'טופלה': { label: 'טופלה', icon: '✅', doneBtn: '✅ סמן כטופלה' }
      },
      photos: {
        before: 'לפני התיקון',
        after: 'אחרי התיקון',
        beforeShort: 'לפני',
        afterShort: 'אחרי ✓',
        beforeOnly: 'תיעוד התקלה בשטח',
        afterOnly: 'תיעוד לאחר ביצוע התיקון ✓',
        newTaskPhoto: 'תמונות של התקלה'
      },
      categories: ['אינסטלציה', 'חשמל', 'מיזוג', 'נגרות ואלומיניום', 'מסגרות ובנייה', 'בטיחות וחצר', 'כללי'],
      categoryIcons: {
        'אינסטלציה': '💧',
        'חשמל': '💡',
        'מיזוג': '❄️',
        'נגרות ואלומיניום': '🚪',
        'מסגרות ובנייה': '🔧',
        'בטיחות וחצר': '🛡️',
        'כללי': '📦'
      },
      categoryRules: [
        { cat: 'אינסטלציה', words: ['ברז', 'ניל', 'נזילה', 'דליפה', 'סיפון', 'ניאגרה', 'מצוף', 'אסלה', 'כיור', 'צינור', 'טפלון', 'גומיי', 'אטם', 'ביוב', 'סתימה', 'מערבל', 'תרמוסטט', 'דוד', 'שרשורי', 'סיקה'] },
        { cat: 'חשמל', words: ['שקע', 'מפסק', 'גוויס', 'נורה', 'לד', 'תאורה', 'מנורה', 'פחת', 'קצר', 'מהדק', 'איזולירבנד', 'כבל', 'חשמל', 'פרוז', 'תאורת חירום', 'סולל'] },
        { cat: 'מיזוג', words: ['מזגן', 'מיזוג', 'שלט', 'פילטר', 'סוללה', 'גז', 'טפטוף מהמזגן'] },
        { cat: 'נגרות ואלומיניום', words: ['צילינדר', 'מנעול', 'מפתח', 'ידית', 'דלת', 'משקוף', 'חלון', 'תריס', 'רשת יתושים', 'מגביל פתיחה', 'בורג', 'ברגים', 'דיבל', 'ארון'] },
        { cat: 'מסגרות ובנייה', words: ['שער', 'גדר', 'ציר', 'ריתוך', 'אלקטרוד', 'ג׳מבו', 'גמבו', 'קפיץ', 'בריח', 'צבע', 'רולר', 'שפכטל', 'קלסימו', 'טיח', 'רובה', 'אריח', 'קרמיקה', 'גבס', 'פרופיל', 'אקוסטי', 'סילר'] },
        { cat: 'בטיחות וחצר', words: ['מגן אצבעות', 'אצבעות', 'חצר', 'הצללה', 'רשת צל', 'אזיקונ', 'דשא', 'ארגז חול', 'מטף', 'בטיחות', 'שילוט', 'פקק'] }
      ],
      quickTags: [
        { cat: 'אינסטלציה', prefix: 'נזילת מים / סתימה - ', prio: null, icon: '💧', label: 'נזילה / אינסטלציה', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'חשמל', prefix: 'תקלת חשמל / תאורה - ', prio: null, icon: '💡', label: 'חשמל / תאורה', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'מיזוג', prefix: 'תקלה במזגן - ', prio: null, icon: '❄️', label: 'מיזוג אוויר', cls: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-200' },
        { cat: 'נגרות ואלומיניום', prefix: 'תיקון דלת / מנעול / תריס - ', prio: null, icon: '🚪', label: 'דלת / מנעול', cls: 'bg-orange-50 hover:bg-orange-100 text-orange-900 border-orange-200' },
        { cat: 'בטיחות וחצר', prefix: 'מפגע בטיחות בחצר - ', prio: 'דחופה', icon: '🛡️', label: 'חצר / בטיחות', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' },
        { cat: 'מסגרות ובנייה', prefix: 'תיקון מסגרות / שער - ', prio: null, icon: '🔧', label: 'מסגרות / שער', cls: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' }
      ],
      presetMaterials: [
        'ברז ניל', 'סיפון', 'מנגנון הדחה', 'צילינדר', 'מפתח',
        'שקע', 'מפסק', 'גוף תאורה לד', 'פילטר מזגן', 'סיקה', 'סילר',
        'ציר לשער', 'בורג ג׳מבו', 'צינור שרשורי', 'ברז כדורי',
        'לוח גבס', 'פרופיל פלדה', 'אריח אקוסטי'
      ],
      materialsDict: [
        { id: 'md-toilet', category: 'אינסטלציה', label: 'ניאגרה / אסלה / מיכל הדחה', keywords: ['ניאגרה', 'אסלה', 'מיכל הדחה', 'מצוף', 'מושב אסלה', 'שירותים'], materials: ['מצוף אוניברסלי לניאגרה', 'גומיית אטם', 'פעמון לניאגרה', 'צינור הזנה גמיש 3/8', 'סרט טפלון'] },
        { id: 'md-faucet', category: 'אינסטלציה', label: 'ברז / נזילה / כיור / סיפון', keywords: ['ברז', 'נזילה', 'נזילת', 'דליפה', 'טפטוף', 'סיפון', 'כיור', 'סתימה', 'ביוב', 'ניקוז'], materials: ['ברז ניל 1/2', 'סיפון שרשורי לכיור', 'מנגנון לברז', 'ראש ברז', 'סיקה', 'סילר אטימה', 'סרט טפלון'] },
        { id: 'md-waterheater', category: 'אינסטלציה', label: 'מים חמים / מערבל / דוד', keywords: ['מערבל', 'תרמוסטט', 'טרמוסטטי', 'דוד', 'מים חמים', 'אל חוזר'], materials: ['מערבל מים תרמוסטטי', 'שסתום אל-חוזר', 'צינור גמיש מחוזק', 'סרט טפלון'] },
        { id: 'md-doorlock', category: 'נגרות ואלומיניום', label: 'דלת / מנעול / צילינדר / ידית', keywords: ['דלת', 'מנעול', 'צילינדר', 'מפתח', 'ידית', 'משקוף', 'לשונית', 'לא ננעלת'], materials: ['צילינדר', 'מפתח', 'סט ידיות לדלת', 'מנעול חבוי', 'ברגים קודחים', 'מברגה'] },
        { id: 'md-window', category: 'נגרות ואלומיניום', label: 'חלון / תריס / רשת יתושים', keywords: ['חלון', 'תריס', 'רשת יתושים', 'מגביל פתיחה', 'שלבים', 'רצועת תריס'], materials: ['מגביל פתיחה לחלון', 'רשת יתושים', 'גומי הצמדה לרשת', 'רצועת תריס', 'תפסים לתריס', 'סיליקון שקוף'] },
        { id: 'md-electric', category: 'חשמל', label: 'שקע / מפסק / לוח חשמל / פחת', keywords: ['שקע', 'מפסק', 'חשמל', 'פחת', 'קצר', 'לוח חשמל', 'כבל חשוף'], materials: ['שקע גוויס', 'מפסק גוויס', 'שקע על-טיח', 'מפסק על-טיח', 'מהדקי חיבור', 'איזולירבנד', 'טסטר', 'רב-מודד'] },
        { id: 'md-lighting', category: 'חשמל', label: 'תאורה / מנורה / גוף לד', keywords: ['תאורה', 'מנורה', 'נורה', 'לד', 'פרוז׳קטור', 'תאורת חירום'], materials: ['גוף תאורה לד', 'נורות לד E27', 'גוף תאורת חירום', 'דיבלים', 'ברגים', 'מהדקי חיבור'] },
        { id: 'md-ac', category: 'מיזוג', label: 'מזגן / שלט / ניקוז מיזוג', keywords: ['מזגן', 'מיזוג', 'מזגנים', 'שלט מזגן', 'פילטר מזגן', 'טפטוף מהמזגן'], materials: ['שלט אוניברסלי למזגן', 'סוללות', 'צינור ניקוז שרשורי למזגן', 'ספריי חיטוי למזגן'] },
        { id: 'md-gate', category: 'מסגרות ובנייה', label: 'שער / גדר / ריתוך / ציר', keywords: ['שער', 'גדר', 'ציר', 'ריתוך', 'סורג', 'בריח', 'קפיץ לשער'], materials: ['ציר לשער', 'בריח לשער', 'קפיץ מחזיר לשער', 'בורג ג׳מבו', 'דיבלים', 'ספריי צבע', 'רתכת', 'אלקטרודות'] },
        { id: 'md-wallpaint', category: 'מסגרות ובנייה', label: 'קיר / צבע / רטיבות / טיח', keywords: ['קיר', 'צבע', 'קילוף', 'טיח', 'רטיבות', 'עובש', 'סדק', 'אריח', 'קרמיקה', 'ריצוף'], materials: ['שפכטל', 'קלסימו', 'מרית', 'צבע אקרילי לבן', 'רולר', 'סיקה', 'סילר אטימה', 'דבק קרמיקה', 'רובה'] }
      ],
      scanner: {
        mode: 'maintenance_report',
        enableSanitationFilter: true,
        title: 'סריקת דוח / קליטת רשימת תקלות',
        subtitle: 'מפריד ליקויי תחזוקה מפריטים תפעוליים ומכין קריאות לבדיקה לפני העלאה',
        menuLabel: 'סריקת דוח / קליטת רשימת תקלות',
        placeholder: 'צלם דוח, העלה PDF או הדבק כאן את סעיפי הבדיקה...\nלדוגמה:\n1. ברז כיור שירותים נוזל וחסר מערבל\n2. יש לתקן מנעול דלת כניסה ראשית\n3. נורת לד מהבהבת במסדרון',
        typeOptions: [
          { value: 'auto', label: '🔍 זיהוי אוטומטי' },
          { value: 'safety', label: '🛡️ דוח בטיחות / מבנה' },
          { value: 'checklist', label: '📋 רשימת תקלות כללית' }
        ],
        maintTabTitle: '🛠️ ליקויי תחזוקה לשיבוץ',
        ignoredTabTitle: '🚫 סוננו — לא תחזוקה',
        sourceDefault: 'דוח בדיקה'
      },
      requesterPresets: [
        { icon: '🚪', label: 'הכניסה פתוחה להגעה', text: 'השער פתוח — ניתן להגיע ישירות' },
        { icon: '🕐', label: 'הגעה עד 14:00', text: 'ניתן להגיע היום עד השעה 14:00' },
        { icon: '📞', label: 'לתאם לפני הגעה', text: 'נא לתאם טלפונית לפני הגעה לאתר' },
        { icon: '⚠️', label: 'התקלה החמירה', text: 'עדכון: התקלה החמירה / מצריכה תשומת לב' }
      ],
      card: {
        doneTitle: 'אישור ביצוע וסגירת עבודה',
        activeTitle: 'עדכון סטטוס קריאת תחזוקה',
        multiDoneTitle: 'סיכום ביצוע וסגירת עבודות',
        multiActiveTitle: 'דוח סטטוס וביצוע עבודות',
        siteHeader: 'האתר המטופל',
        summaryLabel: 'סיכום ביצוע:',
        itemsLabel: 'חומרים וחלקים:',
        defaultDoneNote: 'התקלה טופלה ונבדקה תקינות מלאה במקום.',
        modalTitle: 'כרטיס סגירת עבודה ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו ושם החברה שלך לקריאה בודדת או לרשימת קריאות'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'אתר/מבנה', 'כתובת', 'תחום', 'תקלה', 'דחיפות', 'סטטוס', 'טכנאי', 'תאריך פתיחה', 'ימים פתוחה', 'תאריך סגירה', 'נסגר על ידי', 'חומרים', 'הערות']
    },

    gardening: {
      id: 'gardening',
      version: 2,
      name_he: 'גינון ופיתוח נוף',
      name_en: 'Landscaping & Gardening',
      icon: '🌿',
      default_color: '#15803d',
      labels: {
        site: 'גינה / שטח',
        sites: 'גינות',
        allSites: 'כל הגינות',
        siteShort: 'גינה',
        siteIcon: '🌿',
        itemsIcon: '🌱',
        task: 'עבודת גינון',
        tasks: 'עבודות גינון',
        taskShort: 'עבודה',
        taskNew: 'פתיחת עבודת גינון חדשה',
        worker: 'גנן',
        workers: 'צוות גינון',
        requester: 'לקוח / ועד',
        manager: 'מנהל עבודה',
        managers: 'מנהלי עבודה',
        items: 'ציוד וחומרי גינון',
        issueField: 'פירוט עבודת הגינון',
        issuePlaceholder: 'לדוגמה: כיסוח דשא וגיזום גדר חיה / תיקון קו טפטפות',
        domainAction: 'גינון ופיתוח נוף',
        vehicle: 'רכב גינון',
        routeTitle: 'מסלול הגינון של היום',
        routeShort: 'מסלול גינון',
        shoppingTitle: 'ציוד, צמחים וחומרי גינון',
        shoppingShort: 'ציוד גינון',
        contactFileTitle: 'כרטיס גינה / לקוח',
        contactNameLabel: 'שם הלקוח / ועד:',
        gateCodeLabel: '🔑 קוד שער / ברז ראשי:',
        siteNotesLabel: '📝 הערות קבועות לשטח (מחשב השקיה, סוג דשא, פינוי גזם):',
        summaryNotesLabel: 'סיכום עבודה:',
        summaryNotesPlaceholder: 'תאר מה בוצע בגינה (כיסוח, גיזום, השקיה)...',
        regionDefault: 'אזור עבודה'
      },
      statuses: {
        'פתוחה': { label: 'מתוכנן', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'בביצוע', icon: '🌿', doneBtn: '' },
        'ממתין לחלק': { label: 'חסר ציוד', icon: '🪴', doneBtn: '' },
        'טופלה': { label: 'הושלם', icon: '✅', doneBtn: '✅ סמן כהושלם' }
      },
      photos: {
        before: 'לפני עבודה',
        after: 'אחרי גינון',
        beforeShort: 'לפני',
        afterShort: 'אחרי ✓',
        beforeOnly: 'מצב השטח לפני עבודה',
        afterOnly: 'תוצאת הגינון ✓',
        newTaskPhoto: 'צילום שטח / גינה'
      },
      categories: ['כיסוח וגיזום', 'מערכת השקיה', 'שתילה ודישון', 'ניקוי שטח ומפוח', 'עצים וגדר חיה', 'כללי'],
      categoryIcons: {
        'כיסוח וגיזום': '✂️',
        'מערכת השקיה': '💧',
        'שתילה ודישון': '🌱',
        'ניקוי שטח ומפוח': '💨',
        'עצים וגדר חיה': '🌳',
        'כללי': '🌿'
      },
      categoryRules: [
        { cat: 'מערכת השקיה', words: ['השקיה', 'טפטפ', 'מחשב השקיה', 'ממטרה', 'צינור 16', 'נזילה בגינה', 'ברז חשמלי'] },
        { cat: 'שתילה ודישון', words: ['שתילה', 'שתיל', 'פרחים', 'דשן', 'קומפוסט', 'אדמה', 'ערוגה'] },
        { cat: 'ניקוי שטח ומפוח', words: ['מפוח', 'עלים', 'גזם', 'עשבייה', 'ניקוי שטח'] },
        { cat: 'עצים וגדר חיה', words: ['עץ', 'עצים', 'גדר חיה', 'כריתה', 'ענף', 'גיזום גבוה'] },
        { cat: 'כיסוח וגיזום', words: ['כיסוח', 'דשא', 'גיזום', 'חרמש', 'מכסחת'] }
      ],
      quickTags: [
        { cat: 'כיסוח וגיזום', prefix: 'כיסוח דשא וגיזום - ', prio: null, icon: '✂️', label: 'כיסוח וגיזום', cls: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200' },
        { cat: 'מערכת השקיה', prefix: 'בדיקה / תיקון השקיה - ', prio: 'גבוהה', icon: '💧', label: 'מערכת השקיה', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'שתילה ודישון', prefix: 'שתילה ודישון - ', prio: null, icon: '🌱', label: 'שתילה ודישון', cls: 'bg-lime-50 hover:bg-lime-100 text-lime-900 border-lime-200' },
        { cat: 'ניקוי שטח ומפוח', prefix: 'ניקוי עלים ומפוח - ', prio: null, icon: '💨', label: 'ניקוי ומפוח', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'עצים וגדר חיה', prefix: 'גיזום עצים / גדר חיה - ', prio: null, icon: '🌳', label: 'עצים וגדר חיה', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'כללי', prefix: 'ענף שבור / מפגע דחוף - ', prio: 'דחופה', icon: '🚨', label: 'מפגע דחוף', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' }
      ],
      presetMaterials: [
        'דלק/שמן למכונות', 'חוט חרמש', 'שקיות גזם', 'מזמרה ומסור', 'מחברי טפטפות',
        'צינור 16 מ״מ', 'דשן בשחרור איטי', 'קומפוסט', 'כפפות עבודה', 'מפוח עלים', 'ממטרות'
      ],
      materialsDict: [
        { id: 'gd-irr', category: 'מערכת השקיה', label: 'השקיה וטפטפות', keywords: ['השקיה', 'טפטפ', 'ממטרה', 'נזילה', 'מחשב השקיה'], materials: ['צינור 16 מ״מ', 'מחברי טפטפות', 'ממטרות'] },
        { id: 'gd-trim', category: 'כיסוח וגיזום', label: 'כיסוח דשא וגיזום', keywords: ['כיסוח', 'דשא', 'גיזום', 'גדר חיה', 'עץ'], materials: ['דלק/שמן למכונות', 'חוט חרמש', 'מזמרה ומסור', 'שקיות גזם'] },
        { id: 'gd-plant', category: 'שתילה ודישון', label: 'שתילה ודישון', keywords: ['שתילה', 'דשן', 'קומפוסט', 'פרחים'], materials: ['קומפוסט', 'דשן בשחרור איטי', 'כפפות עבודה'] }
      ],
      scanner: {
        mode: 'checklist',
        enableSanitationFilter: false,
        title: 'קליטת רשימת עבודות גינון',
        subtitle: 'המרת רשימת גינות או עבודות מתוכננות למשימות מסודרות',
        menuLabel: 'קליטת רשימת עבודות גינון',
        placeholder: 'הדבק כאן רשימת עבודות גינון (שורה לכל משימה)...\nלדוגמה:\n1. כיסוח דשא ופינוי גזם בחצר קדמית\n2. החלפת קו טפטפות בערוגת הכניסה\n3. דישון עצים וגיזום גדר חיה',
        typeOptions: [
          { value: 'auto', label: '🌿 רשימת עבודות גינון' },
          { value: 'checklist', label: '📋 תוכנית אחזקה חודשית' }
        ],
        maintTabTitle: '🌿 עבודות גינון לשיבוץ',
        ignoredTabTitle: '🚫 שורות שסוננו',
        sourceDefault: 'רשימת גינון'
      },
      requesterPresets: [
        { icon: '🚪', label: 'השער פתוח לגינה', text: 'השער לגינה פתוח — ניתן להיכנס לעבוד' },
        { icon: '💧', label: 'ברז השקיה פתוח', text: 'ברז ההשקיה הראשי זמין לבדיקה' },
        { icon: '📞', label: 'לתאם לפני הגעה', text: 'נא לתאם טלפונית לפני הגעה לגינה' },
        { icon: '🌿', label: 'תוספת עבודה', text: 'עדכון: נשמח להוסיף גם פינוי גזם / גיזום נוסף' }
      ],
      card: {
        doneTitle: 'אישור ביצוע עבודת גינון',
        activeTitle: 'עדכון עבודת גינון',
        multiDoneTitle: 'סיכום עבודות גינון',
        multiActiveTitle: 'דוח סטטוס גינון',
        siteHeader: 'הגינה / השטח',
        summaryLabel: 'סיכום עבודה:',
        itemsLabel: 'ציוד וחומרים:',
        defaultDoneNote: 'עבודת הגינון הושלמה והשטח הושאר נקי ומסודר.',
        modalTitle: 'כרטיס אישור גינון ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו שלך ותמונות לפני/אחרי לשליחה ללקוח'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'גינה/שטח', 'כתובת', 'סוג עבודה', 'פירוט עבודה', 'דחיפות', 'סטטוס', 'גנן', 'תאריך פתיחה', 'ימים פתוח', 'תאריך סיום', 'בוצע ע״י', 'ציוד/חומרים', 'הערות']
    },

    pest: {
      id: 'pest',
      version: 2,
      name_he: 'הדברה ותברואה',
      name_en: 'Pest Control',
      icon: '🪲',
      default_color: '#b45309',
      labels: {
        site: 'נכס / עסק',
        sites: 'נכסים',
        allSites: 'כל הנכסים',
        siteShort: 'נכס',
        siteIcon: '🏠',
        itemsIcon: '🪲',
        task: 'קריאת הדברה',
        tasks: 'קריאות הדברה',
        taskShort: 'קריאה',
        taskNew: 'פתיחת קריאת הדברה חדשה',
        worker: 'מדביר',
        workers: 'מדבירים',
        requester: 'לקוח',
        manager: 'מנהל תפעול',
        managers: 'מנהלי תפעול',
        items: 'חומרי הדברה וציוד',
        issueField: 'סוג מטרד / טיפול הדברה',
        issuePlaceholder: 'לדוגמה: טיפול בתיקנים במטבח / הצבת תחנות למכרסמים',
        domainAction: 'הדברה',
        vehicle: 'רכב הדברה',
        routeTitle: 'סבב ההדברות של היום',
        routeShort: 'סבב הדברות',
        shoppingTitle: 'חומרי הדברה וציוד',
        shoppingShort: 'חומרי הדברה',
        contactFileTitle: 'כרטיס לקוח / נכס',
        contactNameLabel: 'שם הלקוח:',
        gateCodeLabel: '🔑 קוד כניסה / שער:',
        siteNotesLabel: '📝 הערות בטיחות קבועות (חיות מחמד, אלרגיות, מחסן מזון):',
        summaryNotesLabel: 'סיכום טיפול והנחיות:',
        summaryNotesPlaceholder: 'חומר שבוצע, זמן חזרה לנכס והנחיות בטיחות...',
        regionDefault: 'אזור שירות'
      },
      statuses: {
        'פתוחה': { label: 'פתוחה', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'בטיפול', icon: '🪲', doneBtn: '' },
        'ממתין לחלק': { label: 'נדרש מעקב', icon: '🔍', doneBtn: '' },
        'טופלה': { label: 'הודבר', icon: '✅', doneBtn: '✅ סמן כהודבר' }
      },
      photos: {
        before: 'תיעוד לפני טיפול',
        after: 'אישור הדברה',
        beforeShort: 'לפני',
        afterShort: 'אחרי ✓',
        beforeOnly: 'תיעוד ממצאים לפני הדברה',
        afterOnly: 'אישור טיפול / תחנות הדברה ✓',
        newTaskPhoto: 'צילום המפגע'
      },
      categories: ['תיקנים ונמלים', 'מכרסמים', 'יתושים ומעופפים', 'יונים והרחקה', 'ביקורת תקופתית', 'כללי'],
      categoryIcons: {
        'תיקנים ונמלים': '🪳',
        'מכרסמים': '🐀',
        'יתושים ומעופפים': '🦟',
        'יונים והרחקה': '🕊️',
        'ביקורת תקופתית': '📋',
        'כללי': '🪲'
      },
      categoryRules: [
        { cat: 'תיקנים ונמלים', words: ['תיקן', 'ג׳וק', 'גוק', 'נמלים', 'נמלה', 'ג׳ל'] },
        { cat: 'מכרסמים', words: ['עכבר', 'חולדה', 'מכרסם', 'תחנת האכלה', 'מלכודת'] },
        { cat: 'יתושים ומעופפים', words: ['יתוש', 'זבוב', 'צרעה', 'קן צרעות', 'מעופפ'] },
        { cat: 'יונים והרחקה', words: ['יונים', 'יונה', 'דוקרנים', 'רשת יונים'] },
        { cat: 'ביקורת תקופתית', words: ['ביקורת', 'תקופתי', 'אישור הדברה', 'ניטור'] }
      ],
      quickTags: [
        { cat: 'תיקנים ונמלים', prefix: 'הדברת תיקנים / נמלים - ', prio: null, icon: '🪳', label: 'תיקנים ונמלים', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'מכרסמים', prefix: 'טיפול במכרסמים / תחנות - ', prio: 'גבוהה', icon: '🐀', label: 'מכרסמים', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' },
        { cat: 'יתושים ומעופפים', prefix: 'הדברת יתושים / צרעות - ', prio: null, icon: '🦟', label: 'יתושים / צרעות', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'יונים והרחקה', prefix: 'הרחקת יונים / דוקרנים - ', prio: null, icon: '🕊️', label: 'הרחקת יונים', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'ביקורת תקופתית', prefix: 'ביקורת ניטור תקופתית - ', prio: null, icon: '📋', label: 'ביקורת תקופתית', cls: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' }
      ],
      presetMaterials: [
        'ג׳ל תיקנים', 'ג׳ל נמלים', 'תחנות האכלה למכרסמים', 'מלכודות דבק',
        'חומר ריסוס מיקרוקפסולרי', 'מרסס גב', 'דוקרנים ליונים', 'רשת יונים',
        'ציוד מיגון ומסכה', 'תעודת הדברה'
      ],
      materialsDict: [
        { id: 'ps-roach', category: 'תיקנים ונמלים', label: 'תיקנים ונמלים', keywords: ['תיקן', 'ג׳וק', 'נמלים', 'ריסוס'], materials: ['ג׳ל תיקנים', 'ג׳ל נמלים', 'חומר ריסוס מיקרוקפסולרי', 'מרסס גב', 'תעודת הדברה'] },
        { id: 'ps-rodent', category: 'מכרסמים', label: 'מכרסמים ותחנות ניטור', keywords: ['עכבר', 'חולדה', 'מכרסם', 'תחנה'], materials: ['תחנות האכלה למכרסמים', 'מלכודות דבק', 'תעודת הדברה'] },
        { id: 'ps-bird', category: 'יונים והרחקה', label: 'הרחקת יונים', keywords: ['יונים', 'דוקרנים', 'רשת'], materials: ['דוקרנים ליונים', 'רשת יונים'] }
      ],
      scanner: {
        mode: 'checklist',
        enableSanitationFilter: false,
        title: 'קליטת רשימת ביקורות וקריאות הדברה',
        subtitle: 'המרת רשימת אתרים וטיפולים תקופתיים לקריאות מסודרות',
        menuLabel: 'קליטת רשימת הדברות',
        placeholder: 'הדבק כאן רשימת טיפולי הדברה (שורה לכל אתר/קריאה)...\nלדוגמה:\n1. מסעדת השף - בדיקת תחנות ניטור חודשית\n2. טיפול נמלים במטבח משרדי\n3. התקנת דוקרנים ליונים במסתור כביסה',
        typeOptions: [
          { value: 'auto', label: '🪲 רשימת קריאות הדברה' },
          { value: 'checklist', label: '📋 סבב ניטור תקופתי' }
        ],
        maintTabTitle: '🪲 קריאות הדברה לשיבוץ',
        ignoredTabTitle: '🚫 שורות שסוננו',
        sourceDefault: 'רשימת הדברה'
      },
      requesterPresets: [
        { icon: '🏠', label: 'המקום פנוי לטיפול', text: 'הנכס פנוי מאנשים ומוכן לביצוע ההדברה' },
        { icon: '📞', label: 'תיאום לפני הגעה', text: 'נא לתאם טלפונית לפני ההגעה לטיפול' },
        { icon: '🐾', label: 'יש בעלי חיים במקום', text: 'לתשומת לב: יש בעלי חיים / דרישת חומר ירוק' },
        { icon: '⚠️', label: 'נצפה מפגע נוסף', text: 'עדכון: נצפתה פעילות נוספת של מזיקים באזור המטבח' }
      ],
      card: {
        doneTitle: 'אישור ביצוע טיפול הדברה',
        activeTitle: 'עדכון קריאת הדברה',
        multiDoneTitle: 'סיכום טיפולי הדברה',
        multiActiveTitle: 'דוח סטטוס הדברות',
        siteHeader: 'הנכס המטופל',
        summaryLabel: 'סיכום טיפול והנחיות:',
        itemsLabel: 'חומרים ואמצעים:',
        defaultDoneNote: 'בוצע טיפול הדברה מלא ונמסרו הנחיות בטיחות ללקוח.',
        modalTitle: 'כרטיס אישור הדברה ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו שלך לשליחה ללקוח בוואטסאפ'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'נכס/עסק', 'כתובת', 'סוג מטרד', 'פירוט טיפול', 'דחיפות', 'סטטוס', 'מדביר', 'תאריך פתיחה', 'ימים פתוח', 'תאריך ביצוע', 'בוצע ע״י', 'חומרים', 'הערות']
    },

    custom: {
      id: 'custom',
      version: 2,
      name_he: 'מותאם אישית',
      name_en: 'Custom Business',
      icon: '✨',
      default_color: '#4f46e5',
      labels: {
        site: 'אתר / יעד',
        sites: 'אתרים',
        allSites: 'כל האתרים',
        siteShort: 'אתר',
        siteIcon: '📍',
        itemsIcon: '📦',
        task: 'משימה',
        tasks: 'משימות',
        taskShort: 'משימה',
        taskNew: 'פתיחת משימה חדשה',
        worker: 'איש צוות',
        workers: 'אנשי צוות',
        requester: 'מזמין עבודה',
        manager: 'מנהל',
        managers: 'מנהלים',
        items: 'ציוד ופריטים',
        issueField: 'כותרת / פירוט משימה',
        issuePlaceholder: 'הזן תיאור קצר וברור של המשימה...',
        domainAction: 'תפעול ושטח',
        vehicle: 'רכב / ציוד',
        routeTitle: 'המסלול של היום',
        routeShort: 'המסלול',
        shoppingTitle: 'רשימת ציוד והצטיידות',
        shoppingShort: 'ציוד ופריטים',
        contactFileTitle: 'כרטיס אתר / לקוח',
        contactNameLabel: 'שם איש קשר:',
        gateCodeLabel: '🔑 קוד כניסה / הערת גישה:',
        siteNotesLabel: '📝 הערות קבועות לאתר / ללקוח:',
        summaryNotesLabel: 'סיכום ביצוע:',
        summaryNotesPlaceholder: 'תאר בקצרה מה בוצע...',
        regionDefault: 'אזור פעילות'
      },
      statuses: {
        'פתוחה': { label: 'פתוחה', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'בביצוע', icon: '⚡', doneBtn: '' },
        'ממתין לחלק': { label: 'ממתין לציוד', icon: '📦', doneBtn: '' },
        'טופלה': { label: 'הושלם', icon: '✅', doneBtn: '✅ סמן כהושלם' }
      },
      photos: {
        before: 'תיעוד לפני',
        after: 'תיעוד אחרי',
        beforeShort: 'לפני',
        afterShort: 'אחרי ✓',
        beforeOnly: 'תיעוד לפני ביצוע',
        afterOnly: 'אישור לאחר ביצוע ✓',
        newTaskPhoto: 'תמונות למשימה'
      },
      categories: ['כללי', 'דחוף', 'שירות', 'ביקורת', 'ציוד'],
      categoryIcons: {
        'כללי': '📋',
        'דחוף': '🔴',
        'שירות': '🤝',
        'ביקורת': '🔎',
        'ציוד': '📦'
      },
      categoryRules: [
        { cat: 'דחוף', words: ['דחוף', 'בהול', 'מיידי'] },
        { cat: 'ביקורת', words: ['ביקורת', 'בדיקה', 'אימות'] },
        { cat: 'ציוד', words: ['ציוד', 'אספקה', 'חומר', 'פריט'] },
        { cat: 'שירות', words: ['שירות', 'לקוח', 'תיאום'] }
      ],
      quickTags: [
        { cat: 'כללי', prefix: 'משימה - ', prio: null, icon: '📋', label: 'משימה כללית', cls: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200' },
        { cat: 'שירות', prefix: 'קריאת שירות - ', prio: null, icon: '🤝', label: 'שירות ללקוח', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'ביקורת', prefix: 'ביקורת / בדיקה - ', prio: null, icon: '🔎', label: 'ביקורת', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'ציוד', prefix: 'אספקת ציוד - ', prio: null, icon: '📦', label: 'ציוד', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'דחוף', prefix: 'טיפול דחוף - ', prio: 'דחופה', icon: '🚨', label: 'משימה דחופה', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' }
      ],
      presetMaterials: ['ציוד בסיסי', 'מדבקות סימון', 'אריזה', 'כלי עבודה', 'טפסים / תעודות'],
      materialsDict: [
        { id: 'cu-base', category: 'ציוד', label: 'אספקת ציוד כללי', keywords: ['ציוד', 'אספקה', 'פריט'], materials: ['ציוד בסיסי', 'מדבקות סימון', 'אריזה'] }
      ],
      scanner: {
        mode: 'checklist',
        enableSanitationFilter: false,
        title: 'קליטת רשימת משימות',
        subtitle: 'המרת טקסט, צילום דף או PDF למשימות מסודרות לפי אתר',
        menuLabel: 'קליטת רשימת משימות / מסמך',
        placeholder: 'הדבק כאן רשימת משימות (שורה לכל משימה)...',
        typeOptions: [
          { value: 'auto', label: '📋 רשימת משימות' },
          { value: 'checklist', label: '🔎 צ׳קליסט ביקורת' }
        ],
        maintTabTitle: '✨ משימות לשיבוץ',
        ignoredTabTitle: '🚫 שורות שסוננו',
        sourceDefault: 'רשימת משימות'
      },
      requesterPresets: [
        { icon: '✅', label: 'פתוח להגעה', text: 'המקום פתוח — ניתן להגיע ישירות' },
        { icon: '📞', label: 'לתאם לפני הגעה', text: 'נא לתאם טלפונית לפני הגעה' },
        { icon: '🕐', label: 'חלון שעות היום', text: 'זמינים היום עד השעה 16:00' },
        { icon: '📝', label: 'עדכון נוסף', text: 'עדכון נוסף לביצוע המשימה' }
      ],
      card: {
        doneTitle: 'אישור השלמת משימה',
        activeTitle: 'עדכון סטטוס משימה',
        multiDoneTitle: 'סיכום משימות שהושלמו',
        multiActiveTitle: 'דוח סטטוס משימות',
        siteHeader: 'אתר / יעד',
        summaryLabel: 'סיכום ביצוע:',
        itemsLabel: 'ציוד ופריטים:',
        defaultDoneNote: 'המשימה הושלמה בהצלחה.',
        modalTitle: 'כרטיס סגירת משימה ממותג',
        modalSub: 'תמונה מעוצבת עם הלוגו ושם החברה שלך לשליחה בוואטסאפ'
      },
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'אתר/יעד', 'כתובת', 'קטגוריה', 'משימה', 'דחיפות', 'סטטוס', 'איש צוות', 'תאריך פתיחה', 'ימים פתוח', 'תאריך סיום', 'בוצע ע״י', 'ציוד', 'הערות']
    }
  };

  let templatesMap = JSON.parse(JSON.stringify(BUILTIN_TEMPLATES));
  let activeOrg = null;
  let setupDraftLogo = '';
  let setupDraftTemplate = 'maintenance';
  let setupDraftColor = '#0f766e';
  let editDraftLogo = '';
  let editDraftTemplate = 'maintenance';
  let editDraftColor = '#0f766e';

  function getConfig() {
    return window.MULTIORDER_CONFIG || {
      APP_NAME: 'MultiOrder',
      APP_TAGLINE_HE: 'סדר וארגון רב-תחומי לצוותי שטח',
      APP_TAGLINE_EN: 'All-in-One Multi-Field Operations',
      APP_VERSION: '2.0.0',
      SUPABASE_URL: '',
      SUPABASE_ANON_KEY: '',
      DEFAULT_BRAND_COLOR: '#0f766e',
      DEFAULT_LANG: 'he',
      DEFAULT_LOGO_URL: './icon.svg'
    };
  }

  function hasCloudConfig() {
    const c = getConfig();
    return Boolean(c.SUPABASE_URL && String(c.SUPABASE_URL).startsWith('http') && c.SUPABASE_ANON_KEY && String(c.SUPABASE_ANON_KEY).length > 10);
  }

  function generateOrgId() {
    return 'org-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function generateInviteCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'MO-';
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function loadActiveOrg() {
    try {
      const raw = localStorage.getItem(ACTIVE_ORG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id && parsed.company_name) {
          activeOrg = parsed;
          return activeOrg;
        }
      }
    } catch (e) {}
    activeOrg = null;
    return null;
  }

  function getSavedOrgsList() {
    try {
      const raw = localStorage.getItem(SAVED_ORGS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveActiveOrg(org) {
    activeOrg = org || null;
    try {
      if (activeOrg) {
        localStorage.setItem(ACTIVE_ORG_KEY, JSON.stringify(activeOrg));
        const saved = getSavedOrgsList().filter(x => x && x.id !== activeOrg.id);
        saved.unshift({
          id: activeOrg.id,
          invite_code: activeOrg.invite_code,
          company_name: activeOrg.company_name,
          template_id: activeOrg.template_id,
          brand_color: activeOrg.brand_color,
          logo_url: activeOrg.logo_url || '',
          lang: activeOrg.lang || 'he'
        });
        localStorage.setItem(SAVED_ORGS_KEY, JSON.stringify(saved.slice(0, 12)));
      } else {
        localStorage.removeItem(ACTIVE_ORG_KEY);
      }
    } catch (e) {}
  }

  function getOrgId() {
    return (activeOrg && activeOrg.id) ? String(activeOrg.id) : 'default';
  }

  function scopedStorageKey(baseKey) {
    return `mo_${getOrgId()}_${baseKey}`;
  }

  function getTemplateId() {
    return (activeOrg && activeOrg.template_id) || 'maintenance';
  }

  function getActiveTemplate() {
    const tid = getTemplateId();
    return templatesMap[tid] || BUILTIN_TEMPLATES[tid] || BUILTIN_TEMPLATES.maintenance;
  }

  function getIndustryProfile() {
    const tid = getTemplateId();
    const base = BUILTIN_TEMPLATES[tid] || BUILTIN_TEMPLATES.custom;
    const tpl = templatesMap[tid] || base;
    return {
      ...base,
      ...tpl,
      labels: { ...(base.labels || {}), ...(tpl.labels || {}), ...((activeOrg && activeOrg.custom_labels) || {}) },
      statuses: { ...(base.statuses || {}), ...(tpl.statuses || {}) },
      photos: { ...(base.photos || {}), ...(tpl.photos || {}) },
      scanner: { ...(base.scanner || {}), ...(tpl.scanner || {}) },
      card: { ...(base.card || {}), ...(tpl.card || {}) },
      categories: getCategories()
    };
  }

  function normalizeCanonicalStatus(rawStatus) {
    const s = String(rawStatus || '').trim();
    if (!s) return 'פתוחה';
    if (s === 'פתוחה' || s === 'בטיפול' || s === 'ממתין לחלק' || s === 'טופלה') return s;
    const allTemplates = Object.values(BUILTIN_TEMPLATES);
    for (const tpl of allTemplates) {
      if (!tpl.statuses) continue;
      for (const canon of ['פתוחה', 'בטיפול', 'ממתין לחלק', 'טופלה']) {
        if (tpl.statuses[canon] && tpl.statuses[canon].label === s) {
          return canon;
        }
      }
    }
    if (['נמסר', 'הושלם', 'הודבר', 'סגורה', 'בוצע'].includes(s)) return 'טופלה';
    if (['בדרך ליעד', 'בניקיון', 'בביצוע', 'בביצוע הדברה'].includes(s)) return 'בטיפול';
    if (['ממתין לתיאום', 'חסר חומר', 'חסר ציוד', 'נדרש מעקב', 'ממתין לציוד'].includes(s)) return 'ממתין לחלק';
    return 'פתוחה';
  }

  function statusMeta(rawStatus) {
    const canon = normalizeCanonicalStatus(rawStatus);
    const prof = getIndustryProfile();
    const fallbackMap = {
      'פתוחה': { label: 'פתוחה', icon: '⏳', doneBtn: '' },
      'בטיפול': { label: 'בטיפול', icon: '🔧', doneBtn: '' },
      'ממתין לחלק': { label: 'ממתין', icon: '📦', doneBtn: '' },
      'טופלה': { label: 'הושלם', icon: '✅', doneBtn: '✅ סמן כהושלם' }
    };
    return (prof.statuses && prof.statuses[canon]) || fallbackMap[canon] || fallbackMap['פתוחה'];
  }

  function statusLabel(rawStatus) {
    return statusMeta(rawStatus).label;
  }

  function statusIcon(rawStatus) {
    return statusMeta(rawStatus).icon;
  }

  function photoLabel(key) {
    const prof = getIndustryProfile();
    return (prof.photos && prof.photos[key]) || (key === 'after' ? 'אחרי' : 'לפני');
  }

  function getCompanyName() {
    return (activeOrg && activeOrg.company_name) ? String(activeOrg.company_name).trim() : (getConfig().APP_NAME || 'MultiOrder');
  }

  function getLogoUrl() {
    if (activeOrg && activeOrg.logo_url) return String(activeOrg.logo_url);
    return getConfig().DEFAULT_LOGO_URL || './icon.svg';
  }

  function getBrandColor() {
    const tpl = getActiveTemplate();
    return (activeOrg && activeOrg.brand_color) || tpl.default_color || getConfig().DEFAULT_BRAND_COLOR || '#0f766e';
  }

  function getInviteCode() {
    return (activeOrg && activeOrg.invite_code) ? String(activeOrg.invite_code) : '';
  }

  function getLang() {
    return (activeOrg && activeOrg.lang === 'en') ? 'en' : 'he';
  }

  function label(key, fallback) {
    const prof = getIndustryProfile();
    return (prof.labels && prof.labels[key]) || fallback || key;
  }

  function getCategories() {
    if (activeOrg && Array.isArray(activeOrg.custom_categories) && activeOrg.custom_categories.length) {
      return activeOrg.custom_categories;
    }
    const tpl = getActiveTemplate();
    return (Array.isArray(tpl.categories) && tpl.categories.length) ? tpl.categories : ['כללי'];
  }

  function getCategoryIcon(cat) {
    const prof = getIndustryProfile();
    if (prof.categoryIcons && prof.categoryIcons[cat]) return prof.categoryIcons[cat];
    for (const tpl of Object.values(BUILTIN_TEMPLATES)) {
      if (tpl.categoryIcons && tpl.categoryIcons[cat]) return tpl.categoryIcons[cat];
    }
    return '📦';
  }

  function guessCategory(text) {
    const lower = String(text || '').toLowerCase();
    const prof = getIndustryProfile();
    const rules = Array.isArray(prof.categoryRules) ? prof.categoryRules : [];
    for (const r of rules) {
      if (Array.isArray(r.words) && r.words.some(w => lower.includes(w))) {
        return r.cat;
      }
    }
    const cats = getCategories();
    return cats.includes('כללי') ? 'כללי' : (cats[0] || 'כללי');
  }

  function getPresetMaterials() {
    const prof = getIndustryProfile();
    return Array.isArray(prof.presetMaterials) ? [...prof.presetMaterials] : [];
  }

  function getDefaultMaterialsDict() {
    const prof = getIndustryProfile();
    return Array.isArray(prof.materialsDict) ? JSON.parse(JSON.stringify(prof.materialsDict)) : [];
  }

  function getQuickTags() {
    const prof = getIndustryProfile();
    return Array.isArray(prof.quickTags) ? prof.quickTags : [];
  }

  function getScannerConfig() {
    const prof = getIndustryProfile();
    return prof.scanner || BUILTIN_TEMPLATES.custom.scanner;
  }

  function getCardConfig() {
    const prof = getIndustryProfile();
    return prof.card || BUILTIN_TEMPLATES.custom.card;
  }

  function getCsvHeaders() {
    const prof = getIndustryProfile();
    return Array.isArray(prof.csvHeaders) ? prof.csvHeaders : BUILTIN_TEMPLATES.custom.csvHeaders;
  }

  function getRequesterPresets() {
    const prof = getIndustryProfile();
    return Array.isArray(prof.requesterPresets) ? prof.requesterPresets : [];
  }

  function getSafeSlug() {
    const raw = getCompanyName().toLowerCase().replace(/[^a-z0-9\u0590-\u05ff]+/g, '-').replace(/^-+|-+$/g, '');
    return raw || 'multiorder';
  }

  function darkenHex(hex, amount = 22) {
    const clean = String(hex || '#0f766e').replace('#', '');
    if (clean.length !== 6) return '#115e59';
    const r = Math.max(0, parseInt(clean.slice(0, 2), 16) - amount);
    const g = Math.max(0, parseInt(clean.slice(2, 4), 16) - amount);
    const b = Math.max(0, parseInt(clean.slice(4, 6), 16) - amount);
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function compressLogoImageFile(file) {
    return new Promise((resolve) => {
      if (!file) return resolve('');
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => resolve('');
        img.onload = () => {
          try {
            const MAX_SIZE = 320;
            let w = img.width;
            let h = img.height;
            if (w > MAX_SIZE || h > MAX_SIZE) {
              if (w >= h) {
                h = Math.round((h * MAX_SIZE) / w);
                w = MAX_SIZE;
              } else {
                w = Math.round((w * MAX_SIZE) / h);
                h = MAX_SIZE;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
          } catch (err) {
            resolve('');
          }
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function syncTemplatesFromCloud(sbClient) {
    if (!sbClient) return templatesMap;
    try {
      const { data, error } = await sbClient.from('industry_templates').select('*');
      if (!error && Array.isArray(data) && data.length) {
        data.forEach(row => {
          const builtin = BUILTIN_TEMPLATES[row.id] || BUILTIN_TEMPLATES.custom;
          const cfg = row.config || {};
          templatesMap[row.id] = {
            ...builtin,
            id: row.id,
            version: Math.max(builtin.version || 1, row.version || 1),
            name_he: row.name_he || builtin.name_he,
            name_en: row.name_en || builtin.name_en,
            icon: row.icon || builtin.icon,
            default_color: row.default_color || builtin.default_color,
            labels: { ...builtin.labels, ...(cfg.labels || {}) },
            statuses: { ...builtin.statuses, ...(cfg.statuses || {}) },
            photos: { ...builtin.photos, ...(cfg.photos || {}) },
            categories: (Array.isArray(cfg.categories) && cfg.categories.length) ? cfg.categories : builtin.categories
          };
        });
      }
    } catch (e) {}
    return templatesMap;
  }

  async function uploadLogoToCloudIfAvailable(sbClient, orgId, dataUrl) {
    if (!sbClient || !orgId || !dataUrl || !String(dataUrl).startsWith('data:image/')) return dataUrl;
    try {
      const parts = String(dataUrl).split(',');
      const binary = atob(parts[1] || '');
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'image/png' });
      const path = `${orgId}/branding/logo-${Date.now()}.png`;
      const { error } = await sbClient.storage.from('org-assets').upload(path, blob, { contentType: 'image/png', upsert: true });
      if (error) return dataUrl;
      const pub = sbClient.storage.from('org-assets').getPublicUrl(path);
      if (pub && pub.data && pub.data.publicUrl) return pub.data.publicUrl;
    } catch (e) {}
    return dataUrl;
  }

  async function syncActiveOrgToCloud(sbClient) {
    if (!sbClient || !activeOrg || !activeOrg.id) return false;
    try {
      let logoUrl = activeOrg.logo_url || '';
      if (logoUrl.startsWith('data:image/')) {
        const uploaded = await uploadLogoToCloudIfAvailable(sbClient, activeOrg.id, logoUrl);
        if (uploaded && uploaded !== logoUrl) {
          logoUrl = uploaded;
          activeOrg.logo_url = uploaded;
          saveActiveOrg(activeOrg);
        }
      }
      const row = {
        id: activeOrg.id,
        invite_code: activeOrg.invite_code,
        company_name: activeOrg.company_name,
        logo_url: logoUrl,
        brand_color: activeOrg.brand_color || '#0f766e',
        template_id: activeOrg.template_id || 'maintenance',
        lang: activeOrg.lang || 'he',
        custom_labels: activeOrg.custom_labels || {},
        custom_categories: activeOrg.custom_categories || [],
        updated_at: new Date().toISOString()
      };
      const { error } = await sbClient.from('organizations').upsert(row, { onConflict: 'id' });
      return !error;
    } catch (e) {
      return false;
    }
  }

  async function pullActiveOrgFromCloud(sbClient) {
    if (!sbClient || !activeOrg || !activeOrg.id) return false;
    try {
      const { data, error } = await sbClient.from('organizations').select('*').eq('id', activeOrg.id).maybeSingle();
      if (!error && data && data.id) {
        const templateChanged = data.template_id && data.template_id !== activeOrg.template_id;
        activeOrg = {
          ...activeOrg,
          invite_code: data.invite_code || activeOrg.invite_code,
          company_name: data.company_name || activeOrg.company_name,
          logo_url: data.logo_url || activeOrg.logo_url || '',
          brand_color: data.brand_color || activeOrg.brand_color || '#0f766e',
          template_id: data.template_id || activeOrg.template_id || 'maintenance',
          lang: data.lang || activeOrg.lang || 'he',
          custom_labels: data.custom_labels || {},
          custom_categories: data.custom_categories || []
        };
        saveActiveOrg(activeOrg);
        applyBrandingToDom();
        if (templateChanged && typeof window.reloadTemplateDefaultsForActiveOrg === 'function') {
          window.reloadTemplateDefaultsForActiveOrg();
        }
        return true;
      }
    } catch (e) {}
    return false;
  }

  async function joinOrgByInviteCode(sbClient, rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) throw new Error('נא להזין קוד הצטרפות של החברה');
    const localMatch = getSavedOrgsList().find(o => String(o.invite_code || '').toUpperCase() === code);
    if (!sbClient) {
      if (localMatch) {
        saveActiveOrg(localMatch);
        return localMatch;
      }
      throw new Error('האפליקציה במצב מקומי ללא ענן — כדי להצטרף לצוות ממכשיר אחר יש לחבר Supabase בקובץ app-config.js.');
    }
    const { data, error } = await sbClient.rpc('find_organization_by_invite', { p_code: code });
    if (error) {
      const direct = await sbClient.from('organizations').select('*').ilike('invite_code', code).maybeSingle();
      if (!direct.error && direct.data) {
        saveActiveOrg(direct.data);
        return direct.data;
      }
      throw new Error('לא נמצאה חברה עם קוד ההזמנה הזה. בדוק את הקוד ונסה שוב.');
    }
    const found = Array.isArray(data) ? data[0] : data;
    if (!found || !found.id) {
      throw new Error('לא נמצאה חברה עם קוד ההזמנה הזה.');
    }
    saveActiveOrg(found);
    return found;
  }

  function applyCategoriesToSelects() {
    const cats = getCategories();
    const selectIds = ['ntCategory', 'shopSingleCategory', 'sntpTicketCategory', 'mdNewCatSelect', 'usAutoTicketCategory'];
    selectIds.forEach(id => {
      const sel = document.getElementById(id);
      if (!sel) return;
      const prev = sel.value;
      sel.innerHTML = cats.map(c => {
        const ic = getCategoryIcon(c);
        const safeVal = c.replace(/"/g, '&quot;');
        return `<option value="${safeVal}">${ic} ${c}</option>`;
      }).join('');
      if (prev && cats.includes(prev)) sel.value = prev;
      else if (cats.includes('כללי')) sel.value = 'כללי';
      else if (cats.length) sel.value = cats[0];
    });
  }

  function renderQuickTagsForActiveTemplate() {
    const box = document.getElementById('ntQuickTagsContainer');
    if (!box) return;
    const tags = getQuickTags();
    box.innerHTML = tags.map(t => {
      const prioArg = t.prio ? `'${t.prio}'` : 'null';
      const safeCat = String(t.cat || 'כללי').replace(/'/g, "\\'");
      const safePre = String(t.prefix || '').replace(/'/g, "\\'");
      return `<button type="button" onclick="applyQuickTag('${safeCat}', '${safePre}', ${prioArg})" class="${t.cls} border text-xs font-bold px-2.5 py-1.5 rounded-lg transition">${t.icon} ${t.label}</button>`;
    }).join('');
  }

  function renderRequesterPresetsForActiveTemplate() {
    const box = document.getElementById('ttuQuickPresetsContainer');
    if (!box) return;
    const presets = getRequesterPresets();
    box.innerHTML = presets.map(p => {
      const safeTxt = String(p.text || '').replace(/'/g, "\\'");
      return `<button type="button" onclick="appendTeacherUpdatePreset('${safeTxt}')" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold px-2.5 py-1.5 rounded-lg transition">${p.icon} ${p.label}</button>`;
    }).join('');
  }

  function applyStatusLabelsToDom() {
    const sOpen = statusMeta('פתוחה');
    const sProg = statusMeta('בטיפול');
    const sWait = statusMeta('ממתין לחלק');
    const sDone = statusMeta('טופלה');

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    // Tech status filter pills
    setText('tf-open', `${sOpen.icon} ${sOpen.label}`);
    setText('tf-inprog', `${sProg.icon} ${sProg.label}`);
    setText('tf-waiting', `${sWait.icon} ${sWait.label}`);
    setText('tf-done', `${sDone.icon} ${sDone.label}`);
    setText('tf-all', `📋 הכל (כולל ${sDone.label})`);

    // Requester status filter pills
    setText('tcf-all', `📋 הכל (כולל ${sDone.label})`);
    setText('tcf-open', `${sOpen.icon} ${sOpen.label}`);
    setText('tcf-inprog', `${sProg.icon} ${sProg.label}`);
    setText('tcf-waiting', `${sWait.icon} ${sWait.label}`);
    setText('tcf-done', `${sDone.icon} ${sDone.label}`);

    // Work modal 4 status buttons
    setText('ws-פתוחה', `${sOpen.icon} ${sOpen.label}`);
    setText('ws-בטיפול', `${sProg.icon} ${sProg.label}`);
    setText('ws-ממתין לחלק', `${sWait.icon} ${sWait.label}`);
    setText('ws-טופלה', `${sDone.icon} ${sDone.label}`);

    // Lead counters labels
    setText('leadOpenCounterLabel', sOpen.label);
    setText('leadProgressCounterLabel', sProg.label);
    setText('leadWaitingCounterLabel', `${sWait.icon} ${sWait.label}`);
    setText('leadDoneCounterLabel', sDone.label);

    // Admin overview counter labels
    setText('admOpenLabel', sOpen.label);
    setText('admInProgLabel', sProg.label);
    setText('admWaitingLabel', sWait.label);

    // Status dropdown options (Lead + Multi WA)
    ['leadStatusFilter', 'wmrStatusFilter'].forEach(selId => {
      const sel = document.getElementById(selId);
      if (!sel) return;
      const map = {
        'פתוחה': `${sOpen.icon} ${sOpen.label}`,
        'בטיפול': `${sProg.icon} ${sProg.label}`,
        'ממתין לחלק': `${sWait.icon} ${sWait.label}`,
        'טופלה': `${sDone.icon} ${sDone.label}`,
        'ALL': `הכל (כולל ${sDone.label})`
      };
      Array.from(sel.options).forEach(opt => {
        if (map[opt.value]) opt.textContent = map[opt.value];
      });
    });

    // Multi WA done quick button
    setText('wmrSelectDoneBtn', `${sDone.icon} רק ${sDone.label}`);
    setText('ccSelectDoneBtn', `${sDone.icon} רק ${sDone.label}`);
  }

  function applyScannerUiToDom() {
    const sc = getScannerConfig();
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('rsModalTitle', sc.title);
    setText('rsModalSubtitle', sc.subtitle);
    setText('menuScannerLabel', sc.menuLabel || sc.title);
    const ta = document.getElementById('rsRawTextarea');
    if (ta && sc.placeholder) ta.placeholder = sc.placeholder;

    const sel = document.getElementById('rsReportType');
    if (sel && Array.isArray(sc.typeOptions) && sc.typeOptions.length) {
      const prev = sel.value;
      sel.innerHTML = sc.typeOptions.map(o => `<option value="${o.value}">${o.label}</option>`).join('');
      if (prev && sc.typeOptions.some(o => o.value === prev)) sel.value = prev;
    }

    const maintTitleEl = document.getElementById('rsMaintTabTitle');
    if (maintTitleEl) {
      const cnt = document.getElementById('rsMaintCount')?.textContent || '0';
      maintTitleEl.innerHTML = `${sc.maintTabTitle} (<span id="rsMaintCount">${cnt}</span>)`;
    }
    const ignTitleEl = document.getElementById('rsIgnoredTabTitle');
    if (ignTitleEl) {
      const cnt = document.getElementById('rsIgnoredCount')?.textContent || '0';
      ignTitleEl.innerHTML = `${sc.ignoredTabTitle} (<span id="rsIgnoredCount">${cnt}</span>)`;
    }
    const ignSub = document.getElementById('rsIgnoredTabSub');
    if (ignSub) {
      ignSub.textContent = sc.enableSanitationFilter
        ? 'פריטים תפעוליים / לא לתחזוקה (לא יוכנסו)'
        : 'שורות ריקות או כותרות שסוננו';
    }
  }

  function applyBrandingToDom() {
    const company = getCompanyName();
    const logo = getLogoUrl();
    const color = getBrandColor();
    const darker = darkenHex(color, 26);
    const prof = getIndustryProfile();
    const lang = getLang();

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.style.setProperty('--brand-primary', color);
    document.documentElement.style.setProperty('--brand-primary-dark', darker);
    document.documentElement.style.setProperty('--brand-primary-darker', darkenHex(color, 44));
    document.title = `${company} • ${prof.name_he}`;

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', color);

    const header = document.getElementById('appMainHeader');
    if (header) {
      header.style.background = `linear-gradient(270deg, ${darker}, ${color})`;
    }

    document.querySelectorAll('[data-brand-name]').forEach(el => { el.textContent = company; });
    document.querySelectorAll('[data-brand-full-title]').forEach(el => { el.textContent = `${company} • ${prof.name_he}`; });
    document.querySelectorAll('[data-brand-template-badge]').forEach(el => { el.textContent = `${prof.icon} ${prof.name_he}`; });
    document.querySelectorAll('[data-brand-logo]').forEach(img => { img.src = logo; img.alt = company; });
    document.querySelectorAll('[data-brand-invite-code]').forEach(el => { el.textContent = getInviteCode() || '—'; });

    // Generic dynamic label bindings
    document.querySelectorAll('[data-lbl]').forEach(el => {
      const key = el.getAttribute('data-lbl');
      if (key && prof.labels[key]) el.textContent = prof.labels[key];
    });
    document.querySelectorAll('[data-lbl-sites]').forEach(el => { el.textContent = label('sites', 'אתרים'); });
    document.querySelectorAll('[data-lbl-site]').forEach(el => { el.textContent = label('site', 'אתר'); });
    document.querySelectorAll('[data-lbl-worker]').forEach(el => { el.textContent = label('worker', 'איש צוות'); });
    document.querySelectorAll('[data-lbl-workers]').forEach(el => { el.textContent = label('workers', 'אנשי צוות'); });
    document.querySelectorAll('[data-lbl-requester]').forEach(el => { el.textContent = label('requester', 'מזמין עבודה'); });
    document.querySelectorAll('[data-lbl-manager]').forEach(el => { el.textContent = label('manager', 'מנהל'); });
    document.querySelectorAll('[data-lbl-managers]').forEach(el => { el.textContent = label('managers', 'מנהלים'); });
    document.querySelectorAll('[data-lbl-task]').forEach(el => { el.textContent = label('task', 'משימה'); });
    document.querySelectorAll('[data-lbl-tasks]').forEach(el => { el.textContent = label('tasks', 'משימות'); });
    document.querySelectorAll('[data-lbl-items]').forEach(el => { el.textContent = label('items', 'ציוד ופריטים'); });
    document.querySelectorAll('[data-lbl-route]').forEach(el => { el.textContent = label('routeTitle', 'המסלול של היום'); });
    document.querySelectorAll('[data-lbl-route-short]').forEach(el => { el.textContent = label('routeShort', 'המסלול'); });
    document.querySelectorAll('[data-lbl-shopping]').forEach(el => { el.textContent = label('shoppingTitle', 'רשימת ציוד והצטיידות'); });
    document.querySelectorAll('[data-lbl-shopping-short]').forEach(el => { el.textContent = label('shoppingShort', 'הצטיידות'); });
    document.querySelectorAll('[data-lbl-domain]').forEach(el => { el.textContent = label('domainAction', 'תפעול'); });

    // Photo labels (e.g. Delivery: צילום איסוף / הוכחת מסירה; Cleaning: מצב לפני ניקיון / אישור אחרי ניקיון)
    document.querySelectorAll('[data-photo-before-lbl]').forEach(el => { el.textContent = photoLabel('before'); });
    document.querySelectorAll('[data-photo-after-lbl]').forEach(el => { el.textContent = photoLabel('after'); });
    document.querySelectorAll('[data-photo-new-lbl]').forEach(el => { el.textContent = photoLabel('newTaskPhoto'); });

    // Dynamic placeholders & field labels
    const ntTitleInp = document.getElementById('ntTitle');
    if (ntTitleInp && prof.labels.issuePlaceholder) ntTitleInp.placeholder = prof.labels.issuePlaceholder;
    const wmNotesInp = document.getElementById('wmNotes');
    if (wmNotesInp && prof.labels.summaryNotesPlaceholder) wmNotesInp.placeholder = prof.labels.summaryNotesPlaceholder;

    // Branded completion card modal labels
    const cardCfg = getCardConfig();
    const ccTitle = document.getElementById('ccModalTitle');
    if (ccTitle) ccTitle.textContent = cardCfg.modalTitle || 'כרטיס סגירת עבודה ממותג';
    const ccSub = document.getElementById('ccModalSubtitle');
    if (ccSub) ccSub.textContent = cardCfg.modalSub || '';
    const ccShowPhotosLbl = document.getElementById('ccShowPhotosLabel');
    if (ccShowPhotosLbl) ccShowPhotosLbl.textContent = `📸 כלול ${photoLabel('before')} / ${photoLabel('after')}`;
    const ccShowMatsLbl = document.getElementById('ccShowMaterialsLabel');
    if (ccShowMatsLbl) ccShowMatsLbl.textContent = `📦 כלול ${label('items', 'ציוד ופריטים')}`;

    // Work modal missing part box label
    const wmWaitLbl = document.getElementById('wmMissingPartLabel');
    if (wmWaitLbl) {
      wmWaitLbl.textContent = getTemplateId() === 'delivery'
        ? '📞 הערת תיאום / פריטים חסרים למשלוח:'
        : `📦 איזה ${label('items', 'פריט / חומר')} חסר להצטיידות?`;
    }
    const wmWaitHint = document.getElementById('wmMissingPartHint');
    if (wmWaitHint) {
      wmWaitHint.innerHTML = `הפריט יופיע אוטומטית בכפתור <b>🛒 ${label('shoppingShort', 'הצטיידות')}</b>.`;
    }

    // Contact file field labels in addressModal
    const setById = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
    setById('amContactFileTitle', `🗂️ ${label('contactFileTitle', 'כרטיס אתר')} (נשמר ל${label('siteShort', 'אתר')} זה)`);
    setById('amContactNameLabel', label('contactNameLabel', 'שם איש קשר:'));
    setById('amGateCodeLabel', label('gateCodeLabel', '🔑 קוד כניסה / שער:'));
    setById('amBuildingNotesLabel', label('siteNotesLabel', '📝 הערות קבועות:'));
    setById('wmNotesLabel', label('summaryNotesLabel', 'סיכום ביצוע:'));

    // Dynamic "Show All Sites" toggle button labels (grammatically clean)
    const sIcon = label('siteIcon', '📍');
    const allSitesLbl = label('allSites', `כל ה${label('sites', 'אתרים')}`);
    const tasksLbl = label('tasks', 'משימות');
    setById('sag-tech-all', `${sIcon} ${allSitesLbl}`);
    setById('sag-tech-open', `🔥 רק עם ${tasksLbl}`);
    setById('sag-lead-all', `${sIcon} ${allSitesLbl}`);
    setById('sag-lead-open', `🔥 רק עם ${tasksLbl}`);
    setById('amf-all', `${sIcon} ${allSitesLbl}`);
    setById('amf-open', `🔥 עם ${tasksLbl} פתוחות`);

    // Dynamic placeholders per active industry (zero leftovers)
    const setPh = (id, ph) => { const el = document.getElementById(id); if (el && ph) el.placeholder = ph; };
    const siteLbl = label('site', 'יעד');
    const siteShort = label('siteShort', 'יעד');
    const sitesLbl2 = label('sites', 'יעדים');
    const taskShort = label('taskShort', 'משימה');
    setPh('newGardenNameInput', `שם ה${siteLbl} (למשל: לקוח / כתובת)`);
    setPh('newGardenTownInput', 'יישוב / עיר');
    setPh('dirGardenSearch', `סנן ${sitesLbl2}...`);
    setPh('newStaffNameInput', `שם ${label('worker', 'איש צוות')} חדש...`);
    setPh('newManagerNameInput', `שם ${label('manager', 'מנהל')}...`);
    setPh('amNameInput', `שם ה${siteShort}`);
    setPh('amAddressInput', 'רחוב ומספר בית, עיר');
    setPh('ntQuickSearch', `🔍 חיפוש מהיר לפי שם ${siteShort}, יישוב או כתובת...`);
    setPh('ntCustomGarden', `הקלד שם ${siteShort} חדש...`);
    setPh('ntAddress', 'רחוב ומספר, עיר');
    setPh('wmTitleInput', `הזן כותרת / ${label('issueField', 'פירוט')}...`);
    setPh('shopListSearchInput', `🔍 חפש פריט, ${siteShort}, יישוב או קטגוריה...`);
    setPh('shopSingleGardenSearch', `🔍 חפש ${siteShort} / יישוב / כתובת...`);
    setPh('shopBulkDefaultSearch', `🔍 סנן ${siteShort} ברירת מחדל...`);
    setPh('srmSearchInput', `🔍 הקלד חלק משם ${siteShort}, רחוב או יישוב...`);
    setPh('sntpGardenSearch', `🔍 חפש ${siteShort}, יישוב או כתובת...`);
    setPh('sntpTicketTitle', `כותרת ה${taskShort}...`);
    setPh('sltmSearchInput', `🔍 חפש ${taskShort} לפי פירוט, ${siteShort} או מזהה...`);
    setPh('ttSearchInput', `🔍 הקלד שם ${siteShort}, רחוב או יישוב...`);
    setPh('wmrSearchInput', `🔍 חיפוש מהיר לפי ${taskShort}, ${siteShort}, כתובת או מזהה...`);
    setPh('miSearchInput', `🔍 הקלד חלק משם ה${siteShort} או הרחוב...`);
    setPh('ccPickerSearchInput', `🔍 סנן ${tasksLbl} לפי כותרת, סטטוס או מזהה...`);
    setPh('ccCustomSummaryInput', label('summaryNotesPlaceholder', 'סיכום ביצוע שיופיע בכרטיס...'));
    setPh('usGardenSearch', `הקלד שם ${siteShort}, יישוב או רחוב...`);
    setPh('usNotesInput', label('issuePlaceholder', 'פירוט המשימה...'));
    setPh('ttuNoteInput', `הערה או פרטים נוספים ל${label('worker', 'צוות')}...`);
    setPh('brManualCheckpointNote', `תיאור קצר (למשל: גיבוי לפני עדכון ${sitesLbl2})...`);

    // Update map header gradient to match brand color too
    const mapHdr = document.querySelector('#adminNationalMapCard > div:first-child');
    if (mapHdr) {
      mapHdr.style.background = `linear-gradient(270deg, ${darkenHex(color, 34)}, ${color})`;
    }

    // Prevent browser cross-app autofill suggestions (e.g. from other apps on the same domain)
    document.querySelectorAll('input:not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="color"]), textarea').forEach(inp => {
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('data-lpignore', 'true');
      inp.setAttribute('aria-autocomplete', 'none');
    });

    applyCategoriesToSelects();
    applyStatusLabelsToDom();
    applyScannerUiToDom();
    renderQuickTagsForActiveTemplate();
    renderRequesterPresetsForActiveTemplate();
  }

  // ==================== ONBOARDING UI (FIRST INSTALL) ====================
  function renderTemplateCards(containerId, selectedId, onPickFnName) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const order = ['delivery', 'cleaning', 'maintenance', 'gardening', 'pest', 'custom'];
    const list = Object.values(templatesMap).sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    box.innerHTML = list.map(t => {
      const active = t.id === selectedId;
      return `
        <button type="button" onclick="TenantEngine.${onPickFnName}('${t.id}')" class="p-2.5 rounded-xl border-2 text-right transition flex items-center gap-2 ${active ? 'bg-teal-50 border-teal-700 shadow-xs' : 'bg-white border-slate-200 hover:border-teal-300'}">
          <span class="text-xl shrink-0">${t.icon}</span>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-slate-900 truncate">${t.name_he}</div>
            <div class="text-[10px] font-semibold text-slate-500 truncate">${t.name_en}</div>
          </div>
        </button>
      `;
    }).join('');
  }

  function renderColorSwatches(containerId, selectedHex, onPickFnName) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = BRAND_COLOR_PRESETS.map(c => {
      const active = String(selectedHex).toLowerCase() === c.hex.toLowerCase();
      return `<button type="button" title="${c.name}" onclick="TenantEngine.${onPickFnName}('${c.hex}')" style="background:${c.hex};" class="w-7 h-7 rounded-full border-2 transition ${active ? 'border-slate-950 scale-110 ring-2 ring-offset-1 ring-slate-400' : 'border-white shadow-sm hover:scale-105'}"></button>`;
    }).join('');
  }

  function selectSetupTemplate(tid) {
    setupDraftTemplate = tid;
    const tpl = templatesMap[tid];
    if (tpl && tpl.default_color) setupDraftColor = tpl.default_color;
    renderTemplateCards('setupTemplatesGrid', setupDraftTemplate, 'selectSetupTemplate');
    renderColorSwatches('setupColorSwatches', setupDraftColor, 'selectSetupColor');
    const cp = document.getElementById('setupBrandColorInput');
    if (cp) cp.value = setupDraftColor;
  }

  function selectSetupColor(hex) {
    setupDraftColor = hex;
    renderColorSwatches('setupColorSwatches', setupDraftColor, 'selectSetupColor');
    const cp = document.getElementById('setupBrandColorInput');
    if (cp) cp.value = hex;
  }

  async function handleSetupLogoUpload(event) {
    const file = event.target && event.target.files && event.target.files[0];
    if (event.target) event.target.value = '';
    if (!file) return;
    const dataUrl = await compressLogoImageFile(file);
    if (!dataUrl) return;
    setupDraftLogo = dataUrl;
    const img = document.getElementById('setupLogoPreview');
    if (img) img.src = dataUrl;
  }

  function clearSetupLogo() {
    setupDraftLogo = '';
    const img = document.getElementById('setupLogoPreview');
    if (img) img.src = getConfig().DEFAULT_LOGO_URL || './icon.svg';
  }

  function switchSetupTab(tab) {
    ['create', 'join'].forEach(t => {
      const btn = document.getElementById('setupTab-' + t);
      const panel = document.getElementById('setupPanel-' + t);
      if (!btn || !panel) return;
      if (t === tab) {
        btn.className = 'py-2 px-2 rounded-xl bg-teal-700 text-white shadow-sm font-extrabold text-xs transition';
        panel.classList.remove('hidden');
      } else {
        btn.className = 'py-2 px-2 rounded-xl text-slate-600 hover:bg-white/70 font-extrabold text-xs transition';
        panel.classList.add('hidden');
      }
    });
  }

  function openSetupScreen(defaultTab = 'create', prefillInviteCode = '') {
    setupDraftTemplate = (activeOrg && activeOrg.template_id) || 'delivery';
    setupDraftColor = (activeOrg && activeOrg.brand_color) || (templatesMap[setupDraftTemplate] && templatesMap[setupDraftTemplate].default_color) || '#0f766e';
    setupDraftLogo = '';

    const setupEl = document.getElementById('orgSetupScreen');
    const gateEl = document.getElementById('loginGateScreen');
    const shellEl = document.getElementById('lockedAppShell');
    const bottomBar = document.getElementById('bottomQuickBar');

    if (gateEl) gateEl.classList.add('hidden');
    if (shellEl) shellEl.classList.add('hidden');
    if (bottomBar) bottomBar.classList.add('hidden');
    if (setupEl) setupEl.classList.remove('hidden');

    renderTemplateCards('setupTemplatesGrid', setupDraftTemplate, 'selectSetupTemplate');
    renderColorSwatches('setupColorSwatches', setupDraftColor, 'selectSetupColor');
    const cp = document.getElementById('setupBrandColorInput');
    if (cp) cp.value = setupDraftColor;
    const prevImg = document.getElementById('setupLogoPreview');
    if (prevImg) prevImg.src = getConfig().DEFAULT_LOGO_URL || './icon.svg';

    const joinInp = document.getElementById('setupJoinCodeInput');
    if (joinInp && prefillInviteCode) joinInp.value = prefillInviteCode;

    const saved = getSavedOrgsList();
    const savedWrap = document.getElementById('setupSavedOrgsWrap');
    const savedList = document.getElementById('setupSavedOrgsList');
    if (savedWrap && savedList) {
      if (saved.length > 0) {
        savedWrap.classList.remove('hidden');
        savedList.innerHTML = saved.map(o => {
          const tpl = templatesMap[o.template_id] || BUILTIN_TEMPLATES.custom;
          return `
            <button type="button" onclick="TenantEngine.switchToSavedOrg('${o.id}')" class="w-full text-right bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-400 rounded-xl p-2.5 flex items-center justify-between gap-2 transition">
              <div class="flex items-center gap-2 min-w-0">
                <img src="${o.logo_url || './icon.svg'}" class="w-8 h-8 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0" />
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-slate-900 truncate">${o.company_name}</div>
                  <div class="text-[10px] font-bold text-slate-500">${tpl.icon} ${tpl.name_he} • קוד: ${o.invite_code || '—'}</div>
                </div>
              </div>
              <span class="text-xs font-extrabold text-teal-800 shrink-0">כניסה ◀</span>
            </button>
          `;
        }).join('');
      } else {
        savedWrap.classList.add('hidden');
      }
    }

    switchSetupTab(defaultTab);
  }

  async function submitCreateOrg(e) {
    if (e) e.preventDefault();
    const nameInp = document.getElementById('setupCompanyNameInput');
    const mgrInp = document.getElementById('setupManagerNameInput');
    const regInp = document.getElementById('setupRegionNameInput');
    const pinInp = document.getElementById('setupManagerPinInput');

    const companyName = (nameInp ? nameInp.value : '').trim();
    if (!companyName) {
      alert('נא להזין את שם החברה או העסק.');
      if (nameInp) nameInp.focus();
      return;
    }

    const tpl = BUILTIN_TEMPLATES[setupDraftTemplate] || BUILTIN_TEMPLATES.custom;
    const mgrName = (mgrInp ? mgrInp.value : '').trim() || (tpl.labels && tpl.labels.manager) || 'מנהל';
    const regionName = (regInp ? regInp.value : '').trim() || (tpl.labels && tpl.labels.regionDefault) || 'אזור פעילות';
    const mgrPin = (pinInp ? pinInp.value : '').trim();
    const validPin = mgrPin.length >= 4 ? mgrPin : '1234';

    const newOrg = {
      id: generateOrgId(),
      invite_code: generateInviteCode(),
      company_name: companyName,
      logo_url: setupDraftLogo || '',
      brand_color: setupDraftColor || tpl.default_color || '#0f766e',
      template_id: setupDraftTemplate || 'maintenance',
      lang: 'he',
      custom_labels: {},
      custom_categories: [],
      created_at: new Date().toISOString()
    };

    saveActiveOrg(newOrg);

    try {
      localStorage.setItem(scopedStorageKey('mo_regions_v1'), JSON.stringify([regionName]));
      localStorage.setItem(scopedStorageKey('mo_managers_v1'), JSON.stringify([{ id: 'am-1', name: mgrName, region: regionName, phone: '', staff: [] }]));
      localStorage.setItem(scopedStorageKey('mo_staff_v1'), JSON.stringify([mgrName]));
      localStorage.setItem(scopedStorageKey('mo_gardens_v1'), JSON.stringify([]));
      localStorage.setItem(scopedStorageKey('mo_tickets_v1'), JSON.stringify([]));
      localStorage.setItem(scopedStorageKey('mo_materials_dict_v1'), JSON.stringify(getDefaultMaterialsDict()));
      localStorage.setItem(scopedStorageKey('mo_materials_dict_tpl_v1'), newOrg.template_id);
      localStorage.setItem(scopedStorageKey('mo_manager_pin_v1'), validPin);
      localStorage.setItem(scopedStorageKey('mo_teacher_pin_v1'), '1234');
      localStorage.setItem(scopedStorageKey('mo_tech_pin_v1'), '1234');
      localStorage.setItem(scopedStorageKey('mo_persistent_auth_v1'), JSON.stringify({ mode: 'manager', pin: validPin, savedAt: new Date().toISOString() }));
      localStorage.setItem(scopedStorageKey('mo_unlocked_roles_v1'), JSON.stringify({ manager: validPin }));
    } catch (err) {}

    if (typeof sb !== 'undefined' && sb) {
      await syncActiveOrgToCloud(sb);
    }

    window.location.reload();
  }

  async function submitJoinOrg(e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('setupJoinCodeInput');
    const errEl = document.getElementById('setupJoinError');
    if (errEl) errEl.classList.add('hidden');
    const code = (inp ? inp.value : '').trim();
    try {
      await joinOrgByInviteCode(typeof sb !== 'undefined' ? sb : null, code);
      window.location.reload();
    } catch (err) {
      if (errEl) {
        errEl.textContent = '❌ ' + (err.message || 'שגיאה בהצטרפות לחברה');
        errEl.classList.remove('hidden');
      }
    }
  }

  function switchToSavedOrg(orgId) {
    const found = getSavedOrgsList().find(o => o && o.id === orgId);
    if (!found) return;
    saveActiveOrg(found);
    window.location.reload();
  }

  // ==================== BRANDING & WORKSPACE SETTINGS MODAL (MANAGER) ====================
  function selectEditTemplate(tid) {
    editDraftTemplate = tid;
    const tpl = templatesMap[tid];
    if (tpl && tpl.default_color) editDraftColor = tpl.default_color;
    renderTemplateCards('brandEditTemplatesGrid', editDraftTemplate, 'selectEditTemplate');
    renderColorSwatches('brandEditColorSwatches', editDraftColor, 'selectEditColor');
    const cp = document.getElementById('brandEditColorInput');
    if (cp) cp.value = editDraftColor;
  }

  function selectEditColor(hex) {
    editDraftColor = hex;
    renderColorSwatches('brandEditColorSwatches', editDraftColor, 'selectEditColor');
    const cp = document.getElementById('brandEditColorInput');
    if (cp) cp.value = hex;
  }

  async function handleEditLogoUpload(event) {
    const file = event.target && event.target.files && event.target.files[0];
    if (event.target) event.target.value = '';
    if (!file) return;
    const dataUrl = await compressLogoImageFile(file);
    if (!dataUrl) return;
    editDraftLogo = dataUrl;
    const img = document.getElementById('brandEditLogoPreview');
    if (img) img.src = dataUrl;
  }

  function clearEditLogo() {
    editDraftLogo = '';
    const img = document.getElementById('brandEditLogoPreview');
    if (img) img.src = getConfig().DEFAULT_LOGO_URL || './icon.svg';
  }

  function openBrandingModal() {
    if (!activeOrg) {
      openSetupScreen('create');
      return;
    }
    editDraftTemplate = activeOrg.template_id || 'maintenance';
    editDraftColor = activeOrg.brand_color || '#0f766e';
    editDraftLogo = activeOrg.logo_url || '';

    const nameInp = document.getElementById('brandEditNameInput');
    if (nameInp) nameInp.value = activeOrg.company_name || '';
    const img = document.getElementById('brandEditLogoPreview');
    if (img) img.src = editDraftLogo || getConfig().DEFAULT_LOGO_URL || './icon.svg';
    const cp = document.getElementById('brandEditColorInput');
    if (cp) cp.value = editDraftColor;
    const codeEl = document.getElementById('brandInviteCodeDisplay');
    if (codeEl) codeEl.textContent = activeOrg.invite_code || '—';

    renderTemplateCards('brandEditTemplatesGrid', editDraftTemplate, 'selectEditTemplate');
    renderColorSwatches('brandEditColorSwatches', editDraftColor, 'selectEditColor');

    document.getElementById('orgBrandingModal')?.classList.remove('hidden');
  }

  function closeBrandingModal() {
    document.getElementById('orgBrandingModal')?.classList.add('hidden');
  }

  async function saveBrandingModal(e) {
    if (e) e.preventDefault();
    if (!activeOrg) return;
    const nameVal = (document.getElementById('brandEditNameInput')?.value || '').trim();
    if (!nameVal) {
      alert('נא להזין שם חברה.');
      return;
    }
    const prevTemplate = activeOrg.template_id;
    activeOrg = {
      ...activeOrg,
      company_name: nameVal,
      logo_url: editDraftLogo,
      brand_color: editDraftColor,
      template_id: editDraftTemplate
    };
    saveActiveOrg(activeOrg);
    applyBrandingToDom();
    if (prevTemplate !== editDraftTemplate && typeof window.reloadTemplateDefaultsForActiveOrg === 'function') {
      window.reloadTemplateDefaultsForActiveOrg(true);
    }
    if (typeof sb !== 'undefined' && sb) {
      await syncActiveOrgToCloud(sb);
    }
    closeBrandingModal();
    if (typeof updateEditModeUi === 'function') updateEditModeUi(true);
    if (typeof syncDirectoryControls === 'function') syncDirectoryControls();
    if (typeof renderAll === 'function') renderAll();
  }

  function copyTeamInviteLink() {
    const code = getInviteCode();
    if (!code) return;
    const base = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
    const url = `${base}?join=${encodeURIComponent(code)}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        const btn = document.getElementById('brandCopyInviteBtn');
        if (btn) {
          btn.textContent = '✅ קישור צוות הועתק!';
          setTimeout(() => { btn.textContent = '📋 העתק קישור הצטרפות לצוות'; }, 2400);
        }
      }).catch(() => {});
    }
  }

  function shareTeamInviteWhatsApp() {
    const code = getInviteCode();
    if (!code) return;
    const base = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
    const url = `${base}?join=${encodeURIComponent(code)}`;
    const msg = [
      `*הזמנה להצטרפות לצוות • ${getCompanyName()}* 🚀`,
      `קוד חברה לסנכרון משותף: *${code}*`,
      `לחץ על הקישור להצטרפות ישירה לאפליקציה:`,
      url
    ].join('\n');
    if (typeof openWhatsAppUrlSafe === 'function') openWhatsAppUrlSafe(msg);
    else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  }

  loadActiveOrg();

  return {
    BACKUP_SCHEMA_VERSION,
    getConfig,
    hasCloudConfig,
    getActiveOrg: () => activeOrg,
    setActiveOrg: (org) => { saveActiveOrg(org); applyBrandingToDom(); },
    getOrgId,
    scopedStorageKey,
    getTemplateId,
    getActiveTemplate,
    getIndustryProfile,
    normalizeCanonicalStatus,
    statusMeta,
    statusLabel,
    statusIcon,
    photoLabel,
    getCompanyName,
    getLogoUrl,
    getBrandColor,
    getInviteCode,
    getLang,
    label,
    getCategories,
    getCategoryIcon,
    guessCategory,
    getPresetMaterials,
    getDefaultMaterialsDict,
    getQuickTags,
    getScannerConfig,
    getCardConfig,
    getCsvHeaders,
    getRequesterPresets,
    getSafeSlug,
    syncTemplatesFromCloud,
    syncActiveOrgToCloud,
    pullActiveOrgFromCloud,
    joinOrgByInviteCode,
    applyBrandingToDom,
    openSetupScreen,
    switchSetupTab,
    selectSetupTemplate,
    selectSetupColor,
    handleSetupLogoUpload,
    clearSetupLogo,
    submitCreateOrg,
    submitJoinOrg,
    switchToSavedOrg,
    openBrandingModal,
    closeBrandingModal,
    selectEditTemplate,
    selectEditColor,
    handleEditLogoUpload,
    clearEditLogo,
    saveBrandingModal,
    copyTeamInviteLink,
    shareTeamInviteWhatsApp
  };
})();
