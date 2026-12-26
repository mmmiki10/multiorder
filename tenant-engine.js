// MultiOrder Tenant, White-Label & Multi-Industry Engine v4.0 (Bilingual HE/EN)
window.TenantEngine = (function () {
  const ACTIVE_ORG_KEY = 'multiorder_active_org_v1';
  const SAVED_ORGS_KEY = 'multiorder_saved_orgs_v1';
  const BACKUP_SCHEMA_VERSION = 2;
  // מתג נעילת תחום לתצוגה החיצונית — שנה ל-'' (מחרוזת ריקה) כדי לפתוח מחדש את כל 5 התחומים
  const LOCKED_INDUSTRY = 'maintenance';

  function escHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }
  function escAttr(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escJsStr(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\r|\n/g, ' ');
  }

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
    maintenance: {
      id: 'maintenance',
      version: 3,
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
        worker: 'איש שטח',
        workers: 'אנשי שטח',
        requester: 'אחראי/ת מבנה',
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
        contactNameLabel: 'שם איש קשר / אחראי/ת מבנה:',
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
          { value: 'health', label: '🏥 דוח בריאות / תברואה' },
          { value: 'safety', label: '🛡️ דוח בטיחות' },
          { value: 'routine', label: '🛠️ דוח ליקויים שוטף' }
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
      csvHeaders: ['מזהה', 'אזור', 'יישוב', 'אתר/מבנה', 'כתובת', 'תחום', 'תקלה', 'דחיפות', 'סטטוס', 'איש שטח', 'תאריך פתיחה', 'ימים פתוחה', 'תאריך סגירה', 'נסגר על ידי', 'חומרים', 'הערות']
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


  const EN_TEMPLATE_PROFILES = {
    maintenance: {
      name: 'Facility Maintenance',
      labels: {
        site: 'Site / Building',
        sites: 'Sites',
        allSites: 'All Sites',
        siteShort: 'Site',
        siteIcon: '🏢',
        itemsIcon: '🔩',
        task: 'Work Order',
        tasks: 'Work Orders',
        taskShort: 'Work Order',
        taskNew: 'New Work Order',
        worker: 'Technician',
        workers: 'Field Techs',
        requester: 'Site Contact',
        manager: 'Regional Manager',
        managers: 'Regional Managers',
        items: 'Parts & Supplies',
        issueField: 'Issue / Work Order Title',
        issuePlaceholder: 'e.g. Leaking sink valve / Door closer repair / AC not cooling',
        domainAction: 'Maintenance',
        vehicle: 'Service Truck',
        routeTitle: "Today's Service Route",
        routeShort: "Today's Route",
        shoppingTitle: 'Parts & Supply Run',
        shoppingShort: 'Parts Run',
        contactFileTitle: 'Site / Building File',
        contactNameLabel: 'Site Contact Name:',
        gateCodeLabel: '🔑 Gate / Entry Code:',
        siteNotesLabel: '📝 Building Notes (breaker panel, main shutoff, roof access):',
        summaryNotesLabel: 'Work Performed:',
        summaryNotesPlaceholder: 'Summarize the repair and test results...',
        regionDefault: 'Service Region'
      },
      statuses: {
        'פתוחה': { label: 'Open', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'In Progress', icon: '🔧', doneBtn: '' },
        'ממתין לחלק': { label: 'Waiting on Parts', icon: '📦', doneBtn: '' },
        'טופלה': { label: 'Completed', icon: '✅', doneBtn: '✅ Mark Complete' }
      },
      photos: {
        before: 'Before Repair',
        after: 'After Repair',
        beforeShort: 'Before',
        afterShort: 'After ✓',
        beforeOnly: 'Issue Photo',
        afterOnly: 'After Repair Photo ✓',
        newTaskPhoto: 'Issue Photos'
      },
      categories: ['Plumbing', 'Electrical', 'HVAC', 'Doors & Windows', 'Structural & Welding', 'Safety & Grounds', 'General'],
      categoryIcons: {
        'Plumbing': '💧', 'Electrical': '💡', 'HVAC': '❄️',
        'Doors & Windows': '🚪', 'Structural & Welding': '🔧', 'Safety & Grounds': '🛡️', 'General': '📦'
      },
      categoryHeToEn: {
        'אינסטלציה': 'Plumbing', 'חשמל': 'Electrical', 'מיזוג': 'HVAC',
        'נגרות ואלומיניום': 'Doors & Windows', 'מסגרות ובנייה': 'Structural & Welding',
        'בטיחות וחצר': 'Safety & Grounds', 'כללי': 'General'
      },
      categoryRules: [
        { cat: 'Plumbing', words: ['leak', 'pipe', 'sink', 'faucet', 'toilet', 'drain', 'clog', 'water', 'valve', 'נזילה', 'ברז'] },
        { cat: 'Electrical', words: ['outlet', 'switch', 'breaker', 'light', 'led', 'power', 'wire', 'חשמל', 'תאורה'] },
        { cat: 'HVAC', words: ['ac', 'hvac', 'air', 'thermostat', 'cooling', 'heating', 'filter', 'מזגן'] },
        { cat: 'Doors & Windows', words: ['door', 'lock', 'hinge', 'handle', 'window', 'blind', 'key', 'דלת', 'מנעול'] },
        { cat: 'Structural & Welding', words: ['gate', 'fence', 'weld', 'wall', 'paint', 'tile', 'drywall', 'roof', 'שער', 'קיר'] },
        { cat: 'Safety & Grounds', words: ['safety', 'hazard', 'yard', 'railing', 'extinguisher', 'sign', 'בטיחות', 'חצר'] }
      ],
      quickTags: [
        { cat: 'Plumbing', prefix: 'Plumbing / Leak - ', prio: null, icon: '💧', label: 'Plumbing / Leak', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'Electrical', prefix: 'Electrical / Lighting - ', prio: null, icon: '💡', label: 'Electrical', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'HVAC', prefix: 'HVAC / AC Issue - ', prio: null, icon: '❄️', label: 'HVAC / AC', cls: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-200' },
        { cat: 'Doors & Windows', prefix: 'Door / Lock / Window - ', prio: null, icon: '🚪', label: 'Door / Lock', cls: 'bg-orange-50 hover:bg-orange-100 text-orange-900 border-orange-200' },
        { cat: 'Safety & Grounds', prefix: 'Safety Hazard - ', prio: 'דחופה', icon: '🛡️', label: 'Safety Hazard', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' },
        { cat: 'Structural & Welding', prefix: 'Gate / Welding / Wall - ', prio: null, icon: '🔧', label: 'Structural / Gate', cls: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300' }
      ],
      presetMaterials: [
        'Shutoff Valve', 'P-Trap', 'Flush Valve Kit', 'Lock Cylinder', 'Key Copy',
        'GFCI Outlet', 'Light Switch', 'LED Fixture', 'HVAC Filter', 'Silicone Sealant',
        'Gate Hinge', 'Anchor Bolts', 'Braided Supply Line', 'Ball Valve', 'Drywall Patch', 'Wire Nuts'
      ],
      materialsDict: [
        { id: 'mt-en-pl', category: 'Plumbing', label: 'Leaks, Faucets & Toilets', keywords: ['leak', 'sink', 'faucet', 'toilet', 'valve'], materials: ['Shutoff Valve', 'P-Trap', 'Flush Valve Kit', 'Braided Supply Line', 'Silicone Sealant'] },
        { id: 'mt-en-el', category: 'Electrical', label: 'Electrical & Lighting', keywords: ['outlet', 'switch', 'light', 'led', 'power'], materials: ['GFCI Outlet', 'Light Switch', 'LED Fixture', 'Wire Nuts'] },
        { id: 'mt-en-dr', category: 'Doors & Windows', label: 'Doors, Locks & Hinges', keywords: ['door', 'lock', 'hinge', 'handle', 'key'], materials: ['Lock Cylinder', 'Key Copy', 'Anchor Bolts'] }
      ],
      scanner: {
        mode: 'maintenance_report',
        enableSanitationFilter: true,
        title: 'Scan Inspection Report / Punch List',
        subtitle: 'Convert inspection PDFs, photos, or text lists into work orders',
        menuLabel: 'Scan Inspection / Punch List',
        placeholder: 'Snap a punch list, upload PDF, or paste items (one per line)...\nExample:\n1. Restroom sink valve leaking under counter\n2. Main entrance door closer needs adjustment\n3. Flickering LED ballast in hallway',
        typeOptions: [
          { value: 'auto', label: '🔍 Auto-Detect' },
          { value: 'health', label: '🏥 Health / Sanitation Report' },
          { value: 'safety', label: '🛡️ Safety Inspection' },
          { value: 'routine', label: '🛠️ Routine Defect List' }
        ],
        maintTabTitle: '🛠️ Work Orders to Import',
        ignoredTabTitle: '🚫 Filtered Out',
        sourceDefault: 'Inspection Report'
      },
      requesterPresets: [
        { icon: '🚪', label: 'Gate / Access open', text: 'Access is open — tech can head straight in' },
        { icon: '🕐', label: 'Open until 2 PM', text: 'Site is accessible today until 2:00 PM' },
        { icon: '📞', label: 'Call before arrival', text: 'Please call site contact before arriving' },
        { icon: '⚠️', label: 'Issue got worse', text: 'Update: issue has worsened and needs attention' }
      ],
      card: {
        doneTitle: 'Service Completion Certificate',
        activeTitle: 'Work Order Status Update',
        multiDoneTitle: 'Completed Work Orders Summary',
        multiActiveTitle: 'Work Orders Status Report',
        siteHeader: 'Site / Building',
        summaryLabel: 'Work Performed:',
        itemsLabel: 'Parts & Materials:',
        defaultDoneNote: 'Issue resolved and tested thoroughly on site.',
        modalTitle: 'Branded Work Completion Card',
        modalSub: 'High-res PNG card with your logo & before/after photos ready to share'
      },
      csvHeaders: ['ID', 'Region', 'City', 'Site/Building', 'Address', 'Category', 'Work Order', 'Priority', 'Status', 'Technician', 'Opened Date', 'Days Open', 'Closed At', 'Closed By', 'Materials', 'Notes']
    },

    custom: {
      name: 'Custom Business',
      labels: {
        site: 'Site / Client',
        sites: 'Sites',
        allSites: 'All Sites',
        siteShort: 'Site',
        siteIcon: '📍',
        itemsIcon: '📦',
        task: 'Task',
        tasks: 'Tasks',
        taskShort: 'Task',
        taskNew: 'New Task',
        worker: 'Team Member',
        workers: 'Team',
        requester: 'Requester',
        manager: 'Manager',
        managers: 'Managers',
        items: 'Supplies & Gear',
        issueField: 'Task Title / Details',
        issuePlaceholder: 'Enter a clear task title or description...',
        domainAction: 'Operations',
        vehicle: 'Vehicle / Gear',
        routeTitle: "Today's Route",
        routeShort: "Today's Route",
        shoppingTitle: 'Supplies & Gear List',
        shoppingShort: 'Supplies',
        contactFileTitle: 'Client / Site Card',
        contactNameLabel: 'Contact Name:',
        gateCodeLabel: '🔑 Entry / Access Code:',
        siteNotesLabel: '📝 Permanent Site Notes:',
        summaryNotesLabel: 'Completion Notes:',
        summaryNotesPlaceholder: 'Briefly summarize what was completed...',
        regionDefault: 'Service Area'
      },
      statuses: {
        'פתוחה': { label: 'Open', icon: '⏳', doneBtn: '' },
        'בטיפול': { label: 'In Progress', icon: '⚡', doneBtn: '' },
        'ממתין לחלק': { label: 'On Hold', icon: '📦', doneBtn: '' },
        'טופלה': { label: 'Done', icon: '✅', doneBtn: '✅ Mark Done' }
      },
      photos: {
        before: 'Before Photo',
        after: 'After Photo',
        beforeShort: 'Before',
        afterShort: 'After ✓',
        beforeOnly: 'Before Photo',
        afterOnly: 'Completion Photo ✓',
        newTaskPhoto: 'Task Photos'
      },
      categories: ['General', 'Urgent', 'Service', 'Inspection', 'Equipment'],
      categoryIcons: {
        'General': '📋', 'Urgent': '🔴', 'Service': '🤝', 'Inspection': '🔎', 'Equipment': '📦'
      },
      categoryHeToEn: {
        'כללי': 'General', 'דחוף': 'Urgent', 'שירות': 'Service', 'ביקורת': 'Inspection', 'ציוד': 'Equipment'
      },
      categoryRules: [
        { cat: 'Urgent', words: ['urgent', 'asap', 'rush', 'דחוף'] },
        { cat: 'Inspection', words: ['inspect', 'check', 'audit', 'ביקורת'] },
        { cat: 'Equipment', words: ['gear', 'equip', 'supply', 'ציוד'] },
        { cat: 'Service', words: ['service', 'client', 'שירות'] }
      ],
      quickTags: [
        { cat: 'General', prefix: 'Task - ', prio: null, icon: '📋', label: 'General Task', cls: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200' },
        { cat: 'Service', prefix: 'Client Service - ', prio: null, icon: '🤝', label: 'Client Service', cls: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200' },
        { cat: 'Inspection', prefix: 'Inspection / Audit - ', prio: null, icon: '🔎', label: 'Inspection', cls: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200' },
        { cat: 'Equipment', prefix: 'Equipment Drop - ', prio: null, icon: '📦', label: 'Equipment', cls: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200' },
        { cat: 'Urgent', prefix: 'Urgent Task - ', prio: 'דחופה', icon: '🚨', label: 'Urgent', cls: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200' }
      ],
      presetMaterials: ['Standard Kit', 'Labels', 'Packaging', 'Tools', 'Forms / Slips'],
      materialsDict: [
        { id: 'cu-en-1', category: 'Equipment', label: 'General Supplies', keywords: ['equip', 'supply', 'kit'], materials: ['Standard Kit', 'Labels', 'Tools'] }
      ],
      scanner: {
        mode: 'checklist',
        enableSanitationFilter: false,
        title: 'Import Task List / Document',
        subtitle: 'Convert pasted text, photos, or PDFs into organized tasks',
        menuLabel: 'Import Task List / Document',
        placeholder: 'Paste tasks here (one per line)...',
        typeOptions: [
          { value: 'auto', label: '📋 Task List' },
          { value: 'checklist', label: '🔎 Inspection Checklist' }
        ],
        maintTabTitle: '✨ Tasks to Import',
        ignoredTabTitle: '🚫 Skipped Lines',
        sourceDefault: 'Task List'
      },
      requesterPresets: [
        { icon: '✅', label: 'Open for arrival', text: 'Site is open — team can arrive anytime' },
        { icon: '📞', label: 'Call ahead', text: 'Please call before arrival' },
        { icon: '🕐', label: 'Available until 4 PM', text: 'Available today until 4:00 PM' },
        { icon: '📝', label: 'Additional note', text: 'Additional instructions for this task' }
      ],
      card: {
        doneTitle: 'Task Completion Card',
        activeTitle: 'Task Status Update',
        multiDoneTitle: 'Completed Tasks Summary',
        multiActiveTitle: 'Tasks Status Report',
        siteHeader: 'Site / Client',
        summaryLabel: 'Completion Notes:',
        itemsLabel: 'Supplies & Gear:',
        defaultDoneNote: 'Task completed successfully.',
        modalTitle: 'Branded Completion Card',
        modalSub: 'High-res branded PNG summary card ready to share'
      },
      csvHeaders: ['ID', 'Region', 'City', 'Site/Client', 'Address', 'Category', 'Task', 'Priority', 'Status', 'Team Member', 'Created Date', 'Days Open', 'Completed At', 'Completed By', 'Supplies', 'Notes']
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

  function pickOrgMetaFields(o) {
    return {
      id: o.id,
      invite_code: o.invite_code,
      company_name: o.company_name,
      template_id: o.template_id || 'maintenance',
      brand_color: o.brand_color || '#0f766e',
      logo_url: o.logo_url || '',
      lang: o.lang || 'he',
      owner_user_id: o.owner_user_id || null,
      owner_email: o.is_team_invite ? '' : (o.owner_email || ''),
      plan: o.plan || 'free',
      billing_cycle: o.billing_cycle || 'monthly',
      subscription_status: o.subscription_status || 'active',
      trial_ends_at: o.trial_ends_at || null,
      current_period_end: o.current_period_end || null,
      billing_provider: o.billing_provider || '',
      parent_org_id: o.parent_org_id || '',
      is_guest: Boolean(o.is_guest),
      is_team_invite: Boolean(o.is_team_invite),
      created_at: o.created_at || new Date().toISOString()
    };
  }

  function mergeSavedOrgs(orgRows) {
    if (!Array.isArray(orgRows) || !orgRows.length) return;
    try {
      const existing = getSavedOrgsList();
      const map = new Map();
      existing.forEach(o => { if (o && o.id) map.set(o.id, o); });
      orgRows.forEach(o => {
        if (o && o.id) {
          map.set(o.id, { ...(map.get(o.id) || {}), ...pickOrgMetaFields(o) });
        }
      });
      localStorage.setItem(SAVED_ORGS_KEY, JSON.stringify(Array.from(map.values()).slice(0, 16)));
    } catch (e) {}
  }

  function saveActiveOrg(org) {
    activeOrg = org || null;
    try {
      if (activeOrg) {
        localStorage.setItem(ACTIVE_ORG_KEY, JSON.stringify(activeOrg));
        const saved = getSavedOrgsList().filter(x => x && x.id !== activeOrg.id);
        saved.unshift(pickOrgMetaFields(activeOrg));
        localStorage.setItem(SAVED_ORGS_KEY, JSON.stringify(saved.slice(0, 16)));
      } else {
        localStorage.removeItem(ACTIVE_ORG_KEY);
      }
    } catch (e) {}
  }

  function purgeOrgLocalData(orgId) {
    if (!orgId) return;
    const prefix = `mo_${orgId}_`;
    try {
      const lsKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefix)) lsKeys.push(k);
      }
      lsKeys.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    try {
      const ssKeys = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(prefix)) ssKeys.push(k);
      }
      ssKeys.forEach(k => sessionStorage.removeItem(k));
    } catch (e) {}
  }

  function removeOrgFromDevice(orgId, options = {}) {
    if (!orgId) return false;
    const en = getLang() === 'en';
    const saved = getSavedOrgsList();
    const target = saved.find(o => o && o.id === orgId) || (activeOrg && activeOrg.id === orgId ? activeOrg : null);
    const name = (target && target.company_name) ? target.company_name : orgId;

    if (!options.skipConfirm) {
      const ok = confirm(en
        ? `Remove "${name}" completely from this device?\nAll local data, saved PINs, and cached files for this workspace will be wiped from this device.`
        : `למחוק את "${name}" לגמרי מהמכשיר הזה?\nכל הנתונים המקומיים, קודי הגישה השמורים והזיכרון של העסק במכשיר יימחקו לחלוטין.`);
      if (!ok) return false;
    }

    purgeOrgLocalData(orgId);
    try {
      const nextSaved = saved.filter(o => o && o.id !== orgId);
      if (nextSaved.length) localStorage.setItem(SAVED_ORGS_KEY, JSON.stringify(nextSaved));
      else localStorage.removeItem(SAVED_ORGS_KEY);
    } catch (e) {}

    const wasActive = Boolean(activeOrg && activeOrg.id === orgId);
    if (wasActive) {
      activeOrg = null;
      try { localStorage.removeItem(ACTIVE_ORG_KEY); } catch (e) {}
    }

    if (options.skipReload) return true;
    if (wasActive) {
      window.location.reload();
    } else {
      const setupEl = document.getElementById('orgSetupScreen');
      if (setupEl && !setupEl.classList.contains('hidden')) {
        openSetupScreen('create');
      }
    }
    return true;
  }

  function removeActiveOrgFromDevice() {
    if (!activeOrg || !activeOrg.id) return false;
    return removeOrgFromDevice(activeOrg.id, { skipConfirm: false, skipReload: false });
  }

  function removeAllOrgsFromDevice(options = {}) {
    const en = getLang() === 'en';
    if (!options.skipConfirm) {
      const ok = confirm(en
        ? 'Remove ALL saved workspaces and local data from this device?'
        : 'למחוק את כל העסקים השמורים והנתונים המקומיים מהמכשיר הזה?');
      if (!ok) return false;
    }
    const saved = getSavedOrgsList();
    saved.forEach(o => { if (o && o.id) purgeOrgLocalData(o.id); });
    if (activeOrg && activeOrg.id) purgeOrgLocalData(activeOrg.id);
    try {
      localStorage.removeItem(ACTIVE_ORG_KEY);
      localStorage.removeItem(SAVED_ORGS_KEY);
      const leftover = [];
      purgeOrgLocalData(GUEST_ORG_ID);
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('mo_org-') || k.startsWith(`mo_${GUEST_ORG_ID}_`))) leftover.push(k);
      }
      leftover.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
    activeOrg = null;
    if (!options.skipReload) {
      window.location.reload();
    }
    return true;
  }

  function getOrgId() {
    return (activeOrg && activeOrg.id) ? String(activeOrg.id) : 'default';
  }

  function scopedStorageKey(baseKey) {
    return `mo_${getOrgId()}_${baseKey}`;
  }

  function getTemplateId() {
    if (LOCKED_INDUSTRY) return LOCKED_INDUSTRY;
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
    const isEn = getLang() === 'en';
    const enOv = isEn ? (EN_TEMPLATE_PROFILES[tid] || EN_TEMPLATE_PROFILES.custom) : null;
    if (isEn && enOv) {
      return {
        ...base,
        ...tpl,
        ...enOv,
        display_name: enOv.name || tpl.name_en || base.name_en,
        labels: { ...(base.labels || {}), ...(enOv.labels || {}), ...((activeOrg && activeOrg.custom_labels) || {}) },
        statuses: { ...(base.statuses || {}), ...(enOv.statuses || {}) },
        photos: { ...(base.photos || {}), ...(enOv.photos || {}) },
        scanner: { ...(base.scanner || {}), ...(enOv.scanner || {}) },
        card: { ...(base.card || {}), ...(enOv.card || {}) },
        categories: getCategories()
      };
    }
    const mergedHeLabels = { ...(base.labels || {}), ...(tpl.labels || {}), ...((activeOrg && activeOrg.custom_labels) || {}) };
    if (mergedHeLabels.worker === 'טכנאי') mergedHeLabels.worker = 'איש שטח';
    if (mergedHeLabels.workers === 'טכנאים ואנשי שטח' || mergedHeLabels.workers === 'טכנאים') mergedHeLabels.workers = 'אנשי שטח';
    if (mergedHeLabels.requester === 'אחראי אתר') mergedHeLabels.requester = 'אחראי/ת מבנה';
    if (mergedHeLabels.contactNameLabel === 'שם איש קשר / אחראי אתר:') mergedHeLabels.contactNameLabel = 'שם איש קשר / אחראי/ת מבנה:';
    return {
      ...base,
      ...tpl,
      display_name: tpl.name_he || base.name_he,
      labels: mergedHeLabels,
      statuses: { ...(base.statuses || {}), ...(tpl.statuses || {}) },
      photos: { ...(base.photos || {}), ...(tpl.photos || {}) },
      scanner: { ...(base.scanner || {}), ...(tpl.scanner || {}) },
      card: { ...(base.card || {}), ...(tpl.card || {}) },
      categories: getCategories()
    };
  }

  function translateCategory(cat) {
    const c = String(cat || '').trim();
    if (!c) return getLang() === 'en' ? 'General' : 'כללי';
    const tid = getTemplateId();
    const enOv = EN_TEMPLATE_PROFILES[tid] || EN_TEMPLATE_PROFILES.custom;
    if (getLang() === 'en') {
      if (enOv.categoryHeToEn && enOv.categoryHeToEn[c]) return enOv.categoryHeToEn[c];
      for (const ov of Object.values(EN_TEMPLATE_PROFILES)) {
        if (ov.categoryHeToEn && ov.categoryHeToEn[c]) return ov.categoryHeToEn[c];
      }
      return c === 'כללי' ? 'General' : c;
    }
    // Reverse EN -> HE if viewing in Hebrew
    for (const ov of Object.values(EN_TEMPLATE_PROFILES)) {
      if (ov.categoryHeToEn) {
        for (const [he, en] of Object.entries(ov.categoryHeToEn)) {
          if (en === c) return he;
        }
      }
    }
    return c === 'General' ? 'כללי' : c;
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
    for (const ov of Object.values(EN_TEMPLATE_PROFILES)) {
      if (!ov.statuses) continue;
      for (const canon of ['פתוחה', 'בטיפול', 'ממתין לחלק', 'טופלה']) {
        if (ov.statuses[canon] && ov.statuses[canon].label === s) return canon;
      }
    }
    if (['נמסר', 'הושלם', 'הודבר', 'סגורה', 'בוצע', 'Delivered', 'Completed', 'Done', 'Treated'].includes(s)) return 'טופלה';
    if (['בדרך ליעד', 'בניקיון', 'בביצוע', 'בביצוע הדברה', 'En Route', 'Cleaning', 'In Progress', 'On Site', 'Treating'].includes(s)) return 'בטיפול';
    if (['ממתין לתיאום', 'חסר חומר', 'חסר ציוד', 'נדרש מעקב', 'ממתין לציוד', 'Needs Scheduling', 'Low Supplies', 'Waiting on Parts', 'Needs Materials', 'Follow-Up Needed', 'On Hold'].includes(s)) return 'ממתין לחלק';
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

  function isBrandingAllowedByPlan() {
    if (window.BillingEngine && window.BillingEngine.canUseFeature) {
      return window.BillingEngine.canUseFeature('branding', false);
    }
    return true;
  }

  function getLogoUrl() {
    if (!isBrandingAllowedByPlan()) return getConfig().DEFAULT_LOGO_URL || './icon.svg';
    if (activeOrg && activeOrg.logo_url) return String(activeOrg.logo_url);
    return getConfig().DEFAULT_LOGO_URL || './icon.svg';
  }

  function getBrandColor() {
    if (!isBrandingAllowedByPlan()) return getConfig().DEFAULT_BRAND_COLOR || '#0f766e';
    const tpl = getActiveTemplate();
    return (activeOrg && activeOrg.brand_color) || tpl.default_color || getConfig().DEFAULT_BRAND_COLOR || '#0f766e';
  }

  function getInviteCode() {
    return (activeOrg && activeOrg.invite_code) ? String(activeOrg.invite_code) : '';
  }

  function getLang() {
    if (window.I18n && typeof window.I18n.getLang === 'function') {
      return window.I18n.getLang();
    }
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
    const tid = getTemplateId();
    if (getLang() === 'en' && EN_TEMPLATE_PROFILES[tid] && Array.isArray(EN_TEMPLATE_PROFILES[tid].categories)) {
      return EN_TEMPLATE_PROFILES[tid].categories;
    }
    const tpl = getActiveTemplate();
    return (Array.isArray(tpl.categories) && tpl.categories.length) ? tpl.categories : (getLang() === 'en' ? ['General'] : ['כללי']);
  }

  function getCategoryIcon(cat) {
    const prof = getIndustryProfile();
    if (prof.categoryIcons && prof.categoryIcons[cat]) return prof.categoryIcons[cat];
    const mapped = translateCategory(cat);
    if (prof.categoryIcons && prof.categoryIcons[mapped]) return prof.categoryIcons[mapped];
    for (const tpl of Object.values(BUILTIN_TEMPLATES)) {
      if (tpl.categoryIcons && tpl.categoryIcons[cat]) return tpl.categoryIcons[cat];
    }
    for (const ov of Object.values(EN_TEMPLATE_PROFILES)) {
      if (ov.categoryIcons && ov.categoryIcons[cat]) return ov.categoryIcons[cat];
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
            labels: ((builtin.version || 1) > (row.version || 1))
              ? { ...(cfg.labels || {}), ...builtin.labels }
              : { ...builtin.labels, ...(cfg.labels || {}) },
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
      if (activeOrg.owner_user_id) row.owner_user_id = activeOrg.owner_user_id;
      if (activeOrg.owner_email) row.owner_email = activeOrg.owner_email;
      if (activeOrg.parent_org_id) row.parent_org_id = activeOrg.parent_org_id;
      const { data, error } = await sbClient.from('organizations').upsert(row, { onConflict: 'id' }).select().maybeSingle();
      if (!error && data && data.id) {
        activeOrg = { ...activeOrg, ...data };
        saveActiveOrg(activeOrg);
      }
      return !error;
    } catch (e) {
      return false;
    }
  }

  async function createNewOrgInCloud(sbClient, orgObj) {
    if (!sbClient || !orgObj || !orgObj.id) {
      return { ok: false, error: 'NO_CLOUD' };
    }
    try {
      let logoUrl = orgObj.logo_url || '';
      if (logoUrl.startsWith('data:image/')) {
        const uploaded = await uploadLogoToCloudIfAvailable(sbClient, orgObj.id, logoUrl);
        if (uploaded) logoUrl = uploaded;
      }
      const row = {
        id: orgObj.id,
        invite_code: orgObj.invite_code,
        company_name: orgObj.company_name,
        logo_url: logoUrl,
        brand_color: orgObj.brand_color || '#0f766e',
        template_id: orgObj.template_id || 'maintenance',
        lang: orgObj.lang || 'he',
        custom_labels: orgObj.custom_labels || {},
        custom_categories: orgObj.custom_categories || [],
        owner_user_id: orgObj.owner_user_id || null,
        owner_email: orgObj.owner_email || '',
        parent_org_id: orgObj.parent_org_id || '',
        updated_at: new Date().toISOString()
      };
      const { data, error } = await sbClient.from('organizations').insert(row).select().maybeSingle();
      if (error) {
        return { ok: false, error: error.message || 'INSERT_FAILED' };
      }
      return { ok: true, data: data || row };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'INSERT_ERROR' };
    }
  }

  async function pullActiveOrgFromCloud(sbClient) {
    if (!sbClient || !activeOrg || !activeOrg.id || activeOrg.is_guest) return false;
    try {
      const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
        ? window.BillingEngine.getCurrentAuthUser()
        : null;
      let data = null;
      let error = null;
      if (authUser && !activeOrg.is_team_invite) {
        const res = await sbClient.from('organizations').select('*').eq('id', activeOrg.id).maybeSingle();
        data = res.data;
        error = res.error;
      }
      if (!data || !data.id) {
        const rpcRes = await sbClient.rpc('get_public_organization', { p_org_id: activeOrg.id });
        if (!rpcRes.error && rpcRes.data) {
          data = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
          error = null;
        }
      }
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
          custom_categories: data.custom_categories || [],
          owner_user_id: data.owner_user_id || activeOrg.owner_user_id || null,
          owner_email: activeOrg.is_team_invite ? '' : (data.owner_email || activeOrg.owner_email || ''),
          is_team_invite: Boolean(activeOrg.is_team_invite),
          plan: data.plan || activeOrg.plan || 'free',
          billing_cycle: data.billing_cycle || activeOrg.billing_cycle || 'monthly',
          subscription_status: data.subscription_status || activeOrg.subscription_status || 'active',
          trial_ends_at: data.trial_ends_at || activeOrg.trial_ends_at || null,
          current_period_end: data.current_period_end || activeOrg.current_period_end || null,
          billing_provider: data.billing_provider || activeOrg.billing_provider || '',
          parent_org_id: data.parent_org_id || activeOrg.parent_org_id || '',
          created_at: data.created_at || activeOrg.created_at || new Date().toISOString()
        };
        saveActiveOrg(activeOrg);
        applyBrandingToDom();
        if (window.BillingEngine && window.BillingEngine.refreshUi) {
          window.BillingEngine.refreshUi();
        }
        if (templateChanged && typeof window.reloadTemplateDefaultsForActiveOrg === 'function') {
          window.reloadTemplateDefaultsForActiveOrg();
        }
        return true;
      }
    } catch (e) {}
    return false;
  }

  function isTeamInviteMode() {
    return Boolean(activeOrg && activeOrg.is_team_invite);
  }

  function sanitizeOrgForTeamMember(org) {
    if (!org) return org;
    return {
      ...org,
      owner_email: '',
      is_guest: false,
      is_team_invite: true
    };
  }

  function getEffectiveSupabaseClient(sbClient) {
    if (sbClient) return sbClient;
    if (typeof window !== 'undefined' && window.sb) return window.sb;
    if (typeof sb !== 'undefined' && sb) return sb;
    try {
      const cfg = getConfig();
      if (hasCloudConfig() && window.supabase && typeof window.supabase.createClient === 'function') {
        return window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      }
    } catch (e) {}
    return null;
  }

  function updateGateEmailVisibility() {
    const bar = document.getElementById('gateSignedInEmailBar');
    const emailEl = document.getElementById('gateSignedInEmail');
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
      ? window.BillingEngine.getCurrentAuthUser()
      : null;
    const hideForTeam = isTeamInviteMode();
    const shouldShow = Boolean(authUser && authUser.email && !hideForTeam);
    if (bar) bar.classList.toggle('hidden', !shouldShow);
    if (emailEl) emailEl.textContent = shouldShow ? authUser.email : '';
  }

  async function joinOrgByInviteCode(sbClient, rawCode, options = {}) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) throw new Error('נא להזין קוד הצטרפות של החברה');
    const client = getEffectiveSupabaseClient(sbClient);
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
      ? window.BillingEngine.getCurrentAuthUser()
      : null;
    const asTeamMember = Boolean(options.asTeamMember || !authUser);

    const finalizeOrg = (org) => {
      const finalOrg = asTeamMember ? sanitizeOrgForTeamMember(org) : org;
      saveActiveOrg(finalOrg);
      return finalOrg;
    };

    const localMatch = getSavedOrgsList().find(o => String(o.invite_code || '').toUpperCase() === code);
    if (!client) {
      if (localMatch) {
        return finalizeOrg(localMatch);
      }
      throw new Error('אין חיבור לענן כרגע — ודא שיש חיבור לאינטרנט ונסה שוב.');
    }
    const { data, error } = await client.rpc('find_organization_by_invite', { p_code: code });
    let found = (!error && data) ? (Array.isArray(data) ? data[0] : data) : null;
    if ((!found || !found.id) && authUser) {
      const direct = await client.from('organizations').select('*').ilike('invite_code', code).maybeSingle();
      if (!direct.error && direct.data && direct.data.id) {
        found = direct.data;
      }
    }
    if (!found || !found.id) {
      if (localMatch) {
        return finalizeOrg(localMatch);
      }
      throw new Error('לא נמצאה חברה עם קוד ההזמנה הזה. בדוק את הקוד ונסה שוב.');
    }
    return finalizeOrg(found);
  }

  function openQuickJoinModal(prefillCode = '') {
    const modal = document.getElementById('quickJoinTeamModal');
    const inp = document.getElementById('quickJoinCodeInput');
    const errEl = document.getElementById('quickJoinError');
    if (errEl) errEl.classList.add('hidden');
    if (inp) {
      inp.value = prefillCode || '';
      setTimeout(() => inp.focus(), 60);
    }
    if (modal) modal.classList.remove('hidden');
  }

  function closeQuickJoinModal() {
    document.getElementById('quickJoinTeamModal')?.classList.add('hidden');
  }

  async function submitQuickJoinModal(e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('quickJoinCodeInput');
    const errEl = document.getElementById('quickJoinError');
    const btn = document.getElementById('quickJoinSubmitBtn');
    if (errEl) errEl.classList.add('hidden');
    const code = (inp ? inp.value : '').trim();
    if (!code) return;
    if (btn) btn.disabled = true;
    try {
      await joinOrgByInviteCode(null, code, { asTeamMember: true });
      try {
        const cleanUrl = window.location.origin + window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch (err2) {}
      window.location.reload();
    } catch (err) {
      if (errEl) {
        errEl.textContent = '❌ ' + (err.message || 'שגיאה בהצטרפות לצוות');
        errEl.classList.remove('hidden');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function openTeamSwitchOrJoin() {
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
      ? window.BillingEngine.getCurrentAuthUser()
      : null;
    if (authUser && !isTeamInviteMode()) {
      openSetupScreen('join');
    } else {
      openQuickJoinModal();
    }
  }

  async function tryAutoJoinFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = (params.get('join') || '').trim().toUpperCase();
      if (!joinCode) return false;

      if (activeOrg && String(activeOrg.invite_code || '').toUpperCase() === joinCode) {
        try {
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        } catch (e2) {}
        updateGateEmailVisibility();
        return true;
      }

      const joined = await joinOrgByInviteCode(null, joinCode, { asTeamMember: true });
      if (joined && joined.id) {
        try {
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState({}, document.title, cleanUrl);
        } catch (e2) {}
        window.location.reload();
        return true;
      }
    } catch (err) {
      try {
        const params = new URLSearchParams(window.location.search);
        const joinCode = (params.get('join') || '').trim().toUpperCase();
        openQuickJoinModal(joinCode);
        const errEl = document.getElementById('quickJoinError');
        if (errEl) {
          errEl.textContent = '❌ ' + (err.message || 'לא ניתן היה להצטרף אוטומטית — נסה שוב');
          errEl.classList.remove('hidden');
        }
      } catch (e3) {}
    }
    return false;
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
        return `<option value="${escAttr(c)}">${escHtml(ic)} ${escHtml(c)}</option>`;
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
      const prioArg = t.prio ? `'${escJsStr(t.prio)}'` : 'null';
      return `<button type="button" onclick="applyQuickTag('${escJsStr(t.cat || 'כללי')}', '${escJsStr(t.prefix || '')}', ${prioArg})" class="${escAttr(t.cls || '')} border text-xs font-bold px-2.5 py-1.5 rounded-lg transition">${escHtml(t.icon || '')} ${escHtml(t.label || '')}</button>`;
    }).join('');
  }

  function renderRequesterPresetsForActiveTemplate() {
    const box = document.getElementById('ttuQuickPresetsContainer');
    if (!box) return;
    const presets = getRequesterPresets();
    box.innerHTML = presets.map(p => {
      return `<button type="button" onclick="appendTeacherUpdatePreset('${escJsStr(p.text || '')}')" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold px-2.5 py-1.5 rounded-lg transition">${escHtml(p.icon || '')} ${escHtml(p.label || '')}</button>`;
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

    const en = getLang() === 'en';
    const allIncl = en ? `📋 All (incl. ${sDone.label})` : `📋 הכל (כולל ${sDone.label})`;
    // Tech status filter pills
    setText('tf-open', `${sOpen.icon} ${sOpen.label}`);
    setText('tf-inprog', `${sProg.icon} ${sProg.label}`);
    setText('tf-waiting', `${sWait.icon} ${sWait.label}`);
    setText('tf-done', `${sDone.icon} ${sDone.label}`);
    setText('tf-all', allIncl);

    // Requester status filter pills
    setText('tcf-all', allIncl);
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
        'ACTIVE': en ? 'All Active' : 'כל הפעילות',
        'פתוחה': `${sOpen.icon} ${sOpen.label}`,
        'בטיפול': `${sProg.icon} ${sProg.label}`,
        'ממתין לחלק': `${sWait.icon} ${sWait.label}`,
        'טופלה': `${sDone.icon} ${sDone.label}`,
        'ALL': en ? `All (incl. ${sDone.label})` : `הכל (כולל ${sDone.label})`
      };
      Array.from(sel.options).forEach(opt => {
        if (map[opt.value]) opt.textContent = map[opt.value];
      });
    });

    // Multi WA done quick button
    setText('wmrSelectDoneBtn', en ? `${sDone.icon} ${sDone.label} Only` : `${sDone.icon} רק ${sDone.label}`);
    setText('ccSelectDoneBtn', en ? `${sDone.icon} ${sDone.label} Only` : `${sDone.icon} רק ${sDone.label}`);
  }

  function applyScannerUiToDom() {
    const sc = getScannerConfig();
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('rsModalTitle', sc.title);
    setText('rsModalSubtitle', sc.subtitle);
    setText('menuScannerLabel', getLang() === 'en' ? 'Scan / Import' : (sc.enableSanitationFilter ? 'סריקת דוח' : 'קליטת רשימה'));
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
    const en = lang === 'en';
    const profName = prof.display_name || (en ? prof.name_en : prof.name_he);
    document.title = `${company} • ${profName}`;

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', color);

    const header = document.getElementById('appMainHeader');
    if (header) {
      header.style.background = `linear-gradient(270deg, ${darker}, ${color})`;
    }

    document.querySelectorAll('[data-brand-name]').forEach(el => { el.textContent = company; });
    document.querySelectorAll('[data-brand-full-title]').forEach(el => { el.textContent = `${company} • ${profName}`; });
    document.querySelectorAll('[data-brand-template-badge]').forEach(el => { el.textContent = `${prof.icon} ${profName}`; });
    document.querySelectorAll('[data-brand-logo]').forEach(img => { img.src = logo; img.alt = company; });
    document.querySelectorAll('[data-brand-invite-code]').forEach(el => { el.textContent = getInviteCode() || '—'; });
    const appVer = getConfig().APP_VERSION || '1.2.0';
    document.querySelectorAll('[data-app-version]').forEach(el => { el.textContent = appVer; });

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
    if (ccShowPhotosLbl) ccShowPhotosLbl.textContent = en ? `📸 Include ${photoLabel('before')} / ${photoLabel('after')}` : `📸 כלול ${photoLabel('before')} / ${photoLabel('after')}`;
    const ccShowMatsLbl = document.getElementById('ccShowMaterialsLabel');
    if (ccShowMatsLbl) ccShowMatsLbl.textContent = en ? `📦 Include ${label('items', 'Supplies')}` : `📦 כלול ${label('items', 'ציוד ופריטים')}`;

    // Work modal missing part box label
    const wmWaitLbl = document.getElementById('wmMissingPartLabel');
    if (wmWaitLbl) {
      wmWaitLbl.textContent = en
        ? (getTemplateId() === 'delivery' ? '📞 Scheduling Note / Missing Items:' : `📦 Needed ${label('items', 'Parts / Supplies')}:`)
        : (getTemplateId() === 'delivery' ? '📞 הערת תיאום / פריטים חסרים למשלוח:' : `📦 איזה ${label('items', 'פריט / חומר')} חסר להצטיידות?`);
    }
    const wmWaitHint = document.getElementById('wmMissingPartHint');
    if (wmWaitHint) {
      wmWaitHint.innerHTML = en
        ? `Item appears automatically under <b>🛒 ${label('shoppingShort', 'Supplies')}</b>.`
        : `הפריט יופיע אוטומטית בכפתור <b>🛒 ${label('shoppingShort', 'הצטיידות')}</b>.`;
    }

    // Contact file field labels in addressModal
    const setById = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
    setById('amContactFileTitle', en ? `🗂️ ${label('contactFileTitle', 'Site Card')} (saved to this ${label('siteShort', 'site')})` : `🗂️ ${label('contactFileTitle', 'כרטיס אתר')} (נשמר ל${label('siteShort', 'אתר')} זה)`);
    setById('amContactNameLabel', label('contactNameLabel', en ? 'Contact Name:' : 'שם איש קשר:'));
    setById('amGateCodeLabel', label('gateCodeLabel', en ? '🔑 Gate / Door Code:' : '🔑 קוד כניסה / שער:'));
    setById('amBuildingNotesLabel', label('siteNotesLabel', en ? '📝 Permanent Notes:' : '📝 הערות קבועות:'));
    setById('wmNotesLabel', label('summaryNotesLabel', en ? 'Completion Notes:' : 'סיכום ביצוע:'));

    // Dynamic "Show All Sites" toggle button labels
    const sIcon = label('siteIcon', '📍');
    const allSitesLbl = label('allSites', en ? `All ${label('sites', 'Sites')}` : `כל ה${label('sites', 'אתרים')}`);
    const tasksLbl = label('tasks', en ? 'Tasks' : 'משימות');
    setById('sag-tech-all', `${sIcon} ${allSitesLbl}`);
    setById('sag-tech-open', en ? `🔥 Active ${tasksLbl} Only` : `🔥 רק עם ${tasksLbl}`);
    setById('sag-lead-all', `${sIcon} ${allSitesLbl}`);
    setById('sag-lead-open', en ? `🔥 Active ${tasksLbl} Only` : `🔥 רק עם ${tasksLbl}`);
    setById('amf-all', `${sIcon} ${allSitesLbl}`);
    setById('amf-open', en ? `🔥 With Open ${tasksLbl}` : `🔥 עם ${tasksLbl} פתוחות`);

    // Dynamic placeholders per active industry & language
    const setPh = (id, ph) => { const el = document.getElementById(id); if (el && ph) el.placeholder = ph; };
    const siteLbl = label('site', en ? 'Site' : 'יעד');
    const siteShort = label('siteShort', en ? 'Site' : 'יעד');
    const sitesLbl2 = label('sites', en ? 'Sites' : 'יעדים');
    const taskShort = label('taskShort', en ? 'Task' : 'משימה');
    setPh('newGardenNameInput', en ? `${siteLbl} Name (e.g. Client / Building)` : `שם ה${siteLbl} (למשל: לקוח / כתובת)`);
    setPh('newGardenTownInput', en ? 'City / Borough (e.g. Brooklyn)' : 'יישוב / עיר');
    setPh('dirGardenSearch', en ? `Filter ${sitesLbl2}...` : `סנן ${sitesLbl2}...`);
    setPh('newStaffNameInput', en ? `New ${label('worker', 'crew member')} name...` : `שם ${label('worker', 'איש צוות')} חדש...`);
    setPh('newManagerNameInput', en ? `${label('manager', 'Manager')} name...` : `שם ${label('manager', 'מנהל')}...`);
    setPh('amNameInput', en ? `${siteShort} Name` : `שם ה${siteShort}`);
    setPh('amAddressInput', en ? 'Street address, City, State' : 'רחוב ומספר בית, עיר');
    setPh('ntQuickSearch', en ? `🔍 Quick search by ${siteShort}, city, or address...` : `🔍 חיפוש מהיר לפי שם ${siteShort}, יישוב או כתובת...`);
    setPh('ntCustomGarden', en ? `Enter new ${siteShort} name...` : `הקלד שם ${siteShort} חדש...`);
    setPh('ntAddress', en ? 'Street address, City' : 'רחוב ומספר, עיר');
    setPh('wmTitleInput', en ? `Enter ${label('issueField', 'title')}...` : `הזן כותרת / ${label('issueField', 'פירוט')}...`);
    setPh('shopListSearchInput', en ? `🔍 Search item, ${siteShort}, city, or category...` : `🔍 חפש פריט, ${siteShort}, יישוב או קטגוריה...`);
    setPh('shopSingleGardenSearch', en ? `🔍 Search ${siteShort} / city / address...` : `🔍 חפש ${siteShort} / יישוב / כתובת...`);
    setPh('shopBulkDefaultSearch', en ? `🔍 Filter default ${siteShort}...` : `🔍 סנן ${siteShort} ברירת מחדל...`);
    setPh('srmSearchInput', en ? `🔍 Type ${siteShort}, street, or city...` : `🔍 הקלד חלק משם ${siteShort}, רחוב או יישוב...`);
    setPh('sntpGardenSearch', en ? `🔍 Search ${siteShort}, city, or address...` : `🔍 חפש ${siteShort}, יישוב או כתובת...`);
    setPh('sntpTicketTitle', en ? `${taskShort} title...` : `כותרת ה${taskShort}...`);
    setPh('sltmSearchInput', en ? `🔍 Search ${taskShort} by details, ${siteShort}, or ID...` : `🔍 חפש ${taskShort} לפי פירוט, ${siteShort} או מזהה...`);
    setPh('ttSearchInput', en ? `🔍 Type ${siteShort}, street, or city...` : `🔍 הקלד שם ${siteShort}, רחוב או יישוב...`);
    setPh('wmrSearchInput', en ? `🔍 Search by ${taskShort}, ${siteShort}, address, or ID...` : `🔍 חיפוש מהיר לפי ${taskShort}, ${siteShort}, כתובת או מזהה...`);
    setPh('miSearchInput', en ? `🔍 Search ${siteShort} or street...` : `🔍 הקלד חלק משם ה${siteShort} או הרחוב...`);
    setPh('ccPickerSearchInput', en ? `🔍 Filter ${tasksLbl} by title, status, or ID...` : `🔍 סנן ${tasksLbl} לפי כותרת, סטטוס או מזהה...`);
    setPh('ccCustomSummaryInput', label('summaryNotesPlaceholder', en ? 'Completion summary shown on card...' : 'סיכום ביצוע שיופיע בכרטיס...'));
    setPh('usGardenSearch', en ? `Type ${siteShort}, city, or street...` : `הקלד שם ${siteShort}, יישוב או רחוב...`);
    setPh('usNotesInput', label('issuePlaceholder', en ? 'Task details...' : 'פירוט המשימה...'));
    setPh('ttuNoteInput', en ? `Note or details for ${label('worker', 'crew')}...` : `הערה או פרטים נוספים ל${label('worker', 'צוות')}...`);
    setPh('brManualCheckpointNote', en ? `Short note (e.g. Before updating ${sitesLbl2})...` : `תיאור קצר (למשל: גיבוי לפני עדכון ${sitesLbl2})...`);

    // Update map header gradient to match brand color too
    const mapHdr = document.querySelector('#adminNationalMapCard > div:first-child');
    if (mapHdr) {
      mapHdr.style.background = `linear-gradient(270deg, ${darkenHex(color, 34)}, ${color})`;
    }

    // Prevent cross-app autofill on operational fields while preserving password managers on real Auth forms
    document.querySelectorAll('input:not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="email"]):not([type="password"]), textarea').forEach(inp => {
      if (inp.closest && (inp.closest('#accountAuthGateScreen') || inp.closest('#ownerAuthModal'))) return;
      inp.setAttribute('autocomplete', 'off');
      inp.setAttribute('data-lpignore', 'true');
      inp.setAttribute('aria-autocomplete', 'none');
    });

    // Toggle multi-industry UI sections based on LOCKED_INDUSTRY switch
    const hideMulti = Boolean(LOCKED_INDUSTRY);
    document.querySelectorAll('[data-multi-industry-only]').forEach(el => {
      el.classList.toggle('hidden', hideMulti);
    });

    applyCategoriesToSelects();
    applyStatusLabelsToDom();
    applyScannerUiToDom();
    renderQuickTagsForActiveTemplate();
    renderRequesterPresetsForActiveTemplate();
    updateGateEmailVisibility();
  }

  // ==================== ONBOARDING UI (FIRST INSTALL) ====================
  function renderTemplateCards(containerId, selectedId, onPickFnName) {
    const box = document.getElementById(containerId);
    if (!box) return;
    const en = getLang() === 'en';
    const order = ['delivery', 'cleaning', 'maintenance', 'gardening', 'pest'];
    const list = Object.values(templatesMap)
      .filter(t => t && t.id && t.id !== 'custom')
      .sort((a, b) => {
        const ia = order.indexOf(a.id);
        const ib = order.indexOf(b.id);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      });

    const cardsHtml = list.map(t => {
      const active = t.id === selectedId;
      const primary = en ? t.name_en : t.name_he;
      const secondary = en ? (EN_TEMPLATE_PROFILES[t.id]?.labels?.tasks || '') : t.name_en;
      return `
        <button type="button" onclick="TenantEngine.${onPickFnName}('${t.id}')" class="p-2.5 rounded-xl border-2 ${en ? 'text-left' : 'text-right'} transition flex items-center gap-2 ${active ? 'bg-teal-50 border-teal-700 shadow-xs' : 'bg-white border-slate-200 hover:border-teal-300'}">
          <span class="text-xl shrink-0">${t.icon}</span>
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-slate-900 truncate">${primary}</div>
            <div class="text-[10px] font-semibold text-slate-500 truncate">${secondary}</div>
          </div>
        </button>
      `;
    }).join('');

    const customCtaCard = `
      <button type="button" onclick="TenantEngine.openCustomIndustryModal('${containerId}')" class="p-2.5 rounded-xl border-2 border-dashed border-indigo-400 bg-gradient-to-l from-indigo-50 via-purple-50 to-sky-50 hover:border-indigo-600 hover:shadow-xs ${en ? 'text-left' : 'text-right'} transition flex items-center gap-2">
        <span class="text-xl shrink-0">✨</span>
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-indigo-950 truncate">${en ? 'Other Industry? Custom' : 'תחום אחר? בהתאמה אישית'}</div>
          <div class="text-[10px] font-bold text-indigo-700 truncate">${en ? '30 days free • Contact dev' : '30 יום חינם • צור קשר עם המפתח'}</div>
        </div>
      </button>
    `;

    box.innerHTML = cardsHtml + customCtaCard;
  }

  function getDeveloperContactConfig() {
    const cfg = getConfig();
    const billing = (cfg && cfg.BILLING) || {};
    let waRaw = String(billing.SALES_WHATSAPP_PHONE || '').replace(/[^0-9]/g, '');
    if (waRaw.startsWith('05') && waRaw.length === 10) {
      waRaw = '972' + waRaw.slice(1);
    }
    const email = String(billing.SUPPORT_EMAIL || '').trim();
    return { waPhone: waRaw, email };
  }

  function openCustomIndustryModal(sourceCtx = '') {
    const modal = document.getElementById('customIndustryModal');
    if (!modal) return;

    const nameInp = document.getElementById('ciNameInput');
    const indInp = document.getElementById('ciIndustryInput');
    const contactInp = document.getElementById('ciContactInput');
    const detailsInp = document.getElementById('ciDetailsInput');
    const feedbackEl = document.getElementById('ciFeedbackMsg');

    if (feedbackEl) feedbackEl.classList.add('hidden');

    if (nameInp && !nameInp.value.trim()) {
      const setupName = (document.getElementById('setupCompanyNameInput')?.value || '').trim();
      const brandName = (document.getElementById('brandEditNameInput')?.value || '').trim();
      const orgName = (activeOrg && activeOrg.company_name) ? activeOrg.company_name : '';
      nameInp.value = setupName || brandName || orgName || '';
    }

    if (contactInp && !contactInp.value.trim()) {
      const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
        ? window.BillingEngine.getCurrentAuthUser()
        : null;
      if (authUser && authUser.email) contactInp.value = authUser.email;
    }

    if (indInp) indInp.value = indInp.value || '';
    if (detailsInp) detailsInp.value = detailsInp.value || '';

    modal.classList.remove('hidden');
    if (window.I18n && window.I18n.isEn && window.I18n.isEn()) {
      window.I18n.translateSubtree(modal);
    }
    setTimeout(() => {
      if (nameInp && !nameInp.value.trim()) nameInp.focus();
      else if (indInp) indInp.focus();
    }, 60);
  }

  function closeCustomIndustryModal() {
    document.getElementById('customIndustryModal')?.classList.add('hidden');
  }

  function collectCustomIndustryPayload() {
    const en = getLang() === 'en';
    const name = (document.getElementById('ciNameInput')?.value || '').trim();
    const industry = (document.getElementById('ciIndustryInput')?.value || '').trim();
    const contact = (document.getElementById('ciContactInput')?.value || '').trim();
    const details = (document.getElementById('ciDetailsInput')?.value || '').trim();
    const feedbackEl = document.getElementById('ciFeedbackMsg');

    if (!name || !industry) {
      if (feedbackEl) {
        feedbackEl.textContent = en
          ? '⚠️ Please fill in your name/business and your industry first.'
          : '⚠️ נא למלא שם / שם עסק ואת תחום הפעילות לפני השליחה.';
        feedbackEl.className = 'text-xs font-extrabold text-rose-600 text-center';
        feedbackEl.classList.remove('hidden');
      }
      if (!name) document.getElementById('ciNameInput')?.focus();
      else document.getElementById('ciIndustryInput')?.focus();
      return null;
    }

    if (feedbackEl) feedbackEl.classList.add('hidden');
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
      ? window.BillingEngine.getCurrentAuthUser()
      : null;
    const accountEmail = (authUser && authUser.email) ? authUser.email : '';

    const subject = en
      ? `MultiOrder Custom Industry Request: ${industry} (${name})`
      : `בקשת התאמת תחום ב-MultiOrder: ${industry} (${name})`;

    const lines = en
      ? [
          '✨ *MultiOrder • Custom Industry Setup Request (30-Day Free Trial)*',
          `🏢 *Name / Business:* ${name}`,
          `🎯 *Industry:* ${industry}`,
          contact ? `📞 *Contact:* ${contact}` : '',
          (accountEmail && accountEmail !== contact) ? `☁️ *Account Email:* ${accountEmail}` : '',
          details ? `📝 *What we manage:* ${details}` : '',
          '',
          'Looking forward to setting up a tailored workspace with the 30-day free trial!'
        ]
      : [
          '✨ *בקשה להתאמת תחום אישי ב-MultiOrder (30 יום ניסיון חינם)*',
          `🏢 *שם / עסק:* ${name}`,
          `🎯 *תחום פעילות:* ${industry}`,
          contact ? `📞 *פרטי יצירת קשר:* ${contact}` : '',
          (accountEmail && accountEmail !== contact) ? `☁️ *אימייל חשבון:* ${accountEmail}` : '',
          details ? `📝 *מה נרצה לנהל:* ${details}` : '',
          '',
          'נשמח להתאמת תבנית מיוחדת לעסק שלנו במתכונת 30 ימי הניסיון חינם!'
        ];

    return {
      name,
      industry,
      contact,
      details,
      subject,
      text: lines.filter((l, idx) => l !== '' || idx === lines.length - 2).join('\n').trim()
    };
  }

  function sendCustomIndustryViaWhatsApp() {
    const payload = collectCustomIndustryPayload();
    if (!payload) return;
    const en = getLang() === 'en';
    const { waPhone } = getDeveloperContactConfig();
    const feedbackEl = document.getElementById('ciFeedbackMsg');

    if (waPhone) {
      if (typeof openWhatsAppUrlSafe === 'function') {
        openWhatsAppUrlSafe(payload.text, waPhone);
      } else {
        window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(payload.text)}`, '_blank', 'noopener,noreferrer');
      }
      if (feedbackEl) {
        feedbackEl.textContent = en ? '✅ Opening WhatsApp with your request...' : '✅ נפתח וואטסאפ עם פרטי הבקשה שלך...';
        feedbackEl.className = 'text-xs font-extrabold text-emerald-700 text-center';
        feedbackEl.classList.remove('hidden');
      }
      return;
    }

    // Fallback if developer WhatsApp number wasn't configured yet in app-config.js
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload.text).catch(() => {});
    }
    if (feedbackEl) {
      feedbackEl.textContent = en
        ? 'ℹ️ Direct WhatsApp number is not set yet — message copied! Tap Email below to send right away.'
        : 'ℹ️ מספר הוואטסאפ של המפתח טרם הוגדר — ההודעה הועתקה, ניתן לשלוח מיד בכפתור המייל ליד.';
      feedbackEl.className = 'text-xs font-extrabold text-amber-800 text-center';
      feedbackEl.classList.remove('hidden');
    }
  }

  function sendCustomIndustryViaEmail() {
    const payload = collectCustomIndustryPayload();
    if (!payload) return;
    const en = getLang() === 'en';
    const { email } = getDeveloperContactConfig();
    const feedbackEl = document.getElementById('ciFeedbackMsg');
    const plainBody = payload.text.replace(/\*/g, '');
    const mailtoUrl = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(plainBody)}`;
    window.location.href = mailtoUrl;
    if (feedbackEl) {
      feedbackEl.textContent = en ? `✅ Opening your email app to ${email}...` : `✅ נפתחת אפליקציית המייל לשליחה אל ${email}...`;
      feedbackEl.className = 'text-xs font-extrabold text-indigo-800 text-center';
      feedbackEl.classList.remove('hidden');
    }
  }

  function copyCustomIndustryMessage() {
    const payload = collectCustomIndustryPayload();
    if (!payload) return;
    const en = getLang() === 'en';
    const feedbackEl = document.getElementById('ciFeedbackMsg');
    const done = () => {
      if (feedbackEl) {
        feedbackEl.textContent = en ? '✅ Request copied to clipboard!' : '✅ פרטי הבקשה הועתקו ללוח!';
        feedbackEl.className = 'text-xs font-extrabold text-emerald-700 text-center';
        feedbackEl.classList.remove('hidden');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(payload.text).then(done).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = payload.text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) {}
      document.body.removeChild(ta);
    }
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
    const setupTplSec = document.getElementById('setupTemplatesSection');
    if (setupTplSec) setupTplSec.classList.toggle('hidden', Boolean(LOCKED_INDUSTRY));
    if (!LOCKED_INDUSTRY) {
      renderTemplateCards('setupTemplatesGrid', setupDraftTemplate, 'selectSetupTemplate');
    }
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
    // Allow direct team join by invite code without forcing email/Google registration
    if (window.BillingEngine && window.BillingEngine.getCurrentAuthUser && !window.BillingEngine.getCurrentAuthUser()) {
      if (defaultTab === 'join' || prefillInviteCode) {
        openQuickJoinModal(prefillInviteCode);
        return;
      }
      window.BillingEngine.showAccountAuthGate();
      return;
    }

    setupDraftTemplate = LOCKED_INDUSTRY
      ? LOCKED_INDUSTRY
      : ((activeOrg && activeOrg.template_id && activeOrg.template_id !== 'custom') ? activeOrg.template_id : 'maintenance');
    setupDraftColor = (activeOrg && activeOrg.brand_color) || (templatesMap[setupDraftTemplate] && templatesMap[setupDraftTemplate].default_color) || '#0f766e';
    setupDraftLogo = '';

    ['accountAuthGateScreen', 'loginGateScreen', 'lockedAppShell', 'bottomQuickBar', 'mainRoleNav', 'syncBadge', 'headerRefreshBtn', 'headerMenuBtn'].forEach(id => {
      document.getElementById(id)?.classList.add('hidden');
    });
    const setupEl = document.getElementById('orgSetupScreen');
    if (setupEl) setupEl.classList.remove('hidden');

    const authUser = window.BillingEngine && window.BillingEngine.getCurrentAuthUser ? window.BillingEngine.getCurrentAuthUser() : null;
    const signedEmailEl = document.getElementById('setupSignedInEmail');
    if (signedEmailEl) signedEmailEl.textContent = (authUser && authUser.email) ? authUser.email : '';

    renderTemplateCards('setupTemplatesGrid', setupDraftTemplate, 'selectSetupTemplate');
    renderColorSwatches('setupColorSwatches', setupDraftColor, 'selectSetupColor');
    const cp = document.getElementById('setupBrandColorInput');
    if (cp) cp.value = setupDraftColor;
    const prevImg = document.getElementById('setupLogoPreview');
    if (prevImg) prevImg.src = getConfig().DEFAULT_LOGO_URL || './icon.svg';

    const joinInp = document.getElementById('setupJoinCodeInput');
    if (joinInp && prefillInviteCode) joinInp.value = prefillInviteCode;

    const en = getLang() === 'en';
    const saved = getSavedOrgsList();
    const savedIds = new Set(saved.map(o => o && o.id).filter(Boolean));
    const savedWrap = document.getElementById('setupSavedOrgsWrap');
    const savedList = document.getElementById('setupSavedOrgsList');
    if (savedWrap && savedList) {
      if (saved.length > 0) {
        savedWrap.classList.remove('hidden');
        savedList.innerHTML = saved.map(o => {
          const tpl = templatesMap[o.template_id] || BUILTIN_TEMPLATES.custom;
          const tplName = en ? tpl.name_en : tpl.name_he;
          const safeId = escJsStr(o.id);
          return `
            <div class="w-full bg-white border border-slate-200 hover:border-teal-400 rounded-xl p-2 flex items-center justify-between gap-2 transition">
              <button type="button" onclick="TenantEngine.switchToSavedOrg('${safeId}')" class="flex-1 min-w-0 ${en ? 'text-left' : 'text-right'} flex items-center gap-2">
                <img src="${escAttr(o.logo_url || './icon.svg')}" class="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0" />
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-slate-900 truncate">${escHtml(o.company_name)}</div>
                  <div class="text-[10px] font-bold text-slate-500">${LOCKED_INDUSTRY ? '🛠️' : (escHtml(tpl.icon) + ' ' + escHtml(tplName) + ' •')} ${en ? 'Code' : 'קוד'}: ${escHtml(o.invite_code || '—')}</div>
                </div>
              </button>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="TenantEngine.switchToSavedOrg('${safeId}')" class="bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg transition">${en ? 'Open' : 'כניסה'}</button>
                <button type="button" onclick="TenantEngine.removeOrgFromDevice('${safeId}')" title="${en ? 'Remove from device' : 'מחק עסק מהמכשיר'}" class="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-extrabold px-2 py-1.5 rounded-lg transition">🗑️</button>
              </div>
            </div>
          `;
        }).join('');
      } else {
        savedWrap.classList.add('hidden');
      }
    }

    // Cloud orgs owned by this signed-in account that are NOT currently saved on device
    const ownedCloud = (window.BillingEngine && window.BillingEngine.getOwnedOrganizations)
      ? window.BillingEngine.getOwnedOrganizations().filter(o => o && o.id && !savedIds.has(o.id))
      : [];
    const cloudWrap = document.getElementById('setupCloudOrgsWrap');
    const cloudList = document.getElementById('setupCloudOrgsList');
    if (cloudWrap && cloudList) {
      if (ownedCloud.length > 0) {
        cloudWrap.classList.remove('hidden');
        cloudList.innerHTML = ownedCloud.map(o => {
          const tpl = templatesMap[o.template_id] || BUILTIN_TEMPLATES.custom;
          const tplName = en ? tpl.name_en : tpl.name_he;
          const safeId = escJsStr(o.id);
          return `
            <button type="button" onclick="BillingEngine.switchToOwnerOrg('${safeId}')" class="w-full ${en ? 'text-left' : 'text-right'} bg-white hover:bg-indigo-50 border border-indigo-200 rounded-xl p-2.5 flex items-center justify-between gap-2 transition">
              <div class="flex items-center gap-2 min-w-0">
                <img src="${escAttr(o.logo_url || './icon.svg')}" class="w-8 h-8 rounded-lg object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0" />
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-slate-900 truncate">${escHtml(o.company_name)}</div>
                  <div class="text-[10px] font-bold text-indigo-700">${LOCKED_INDUSTRY ? '🛠️' : (escHtml(tpl.icon) + ' ' + escHtml(tplName) + ' •')} ${en ? 'Cloud Account' : 'שמור בחשבון הענן'}</div>
                </div>
              </div>
              <span class="text-[11px] font-extrabold bg-indigo-700 text-white px-2.5 py-1 rounded-lg shrink-0">${en ? 'Open' : 'פתח במכשיר'}</span>
            </button>
          `;
        }).join('');
      } else {
        cloudWrap.classList.add('hidden');
      }
    }

    // Enforce 1-business limit for non-Enterprise accounts (and max 3 for Enterprise)
    const createCheck = (window.BillingEngine && window.BillingEngine.canCreateAnotherOrg)
      ? window.BillingEngine.canCreateAnotherOrg()
      : { ok: true, ownedOrgs: [], maxOrgs: 1, enterpriseRootOrg: null };

    const limitBanner = document.getElementById('setupCreateLimitBanner');
    const limitTitle = document.getElementById('setupCreateLimitTitle');
    const limitDesc = document.getElementById('setupCreateLimitDesc');
    const upgradeBtn = document.getElementById('setupUpgradeEnterpriseBtn');
    const entBadge = document.getElementById('setupEnterpriseExtraBadge');
    const formFields = document.getElementById('setupCreateFormFields');

    if (!createCheck.ok) {
      if (formFields) formFields.classList.add('hidden');
      if (entBadge) entBadge.classList.add('hidden');
      if (limitBanner) limitBanner.classList.remove('hidden');
      const existingNames = (createCheck.ownedOrgs || []).map(o => o.company_name).filter(Boolean).join(', ');
      if (limitTitle) {
        limitTitle.textContent = createCheck.reason === 'ENTERPRISE_LIMIT'
          ? (en ? 'Maximum Enterprise Workspaces Reached (3/3)' : 'הגעת למקסימום העסקים בחבילת Enterprise (3/3)')
          : (en ? '1 Business Limit on Current Plan' : 'במנוי הנוכחי ניתן לפתוח עסק אחד בלבד');
      }
      if (limitDesc) {
        limitDesc.textContent = createCheck.message + (existingNames ? (en ? ` Active business: ${existingNames}.` : ` העסק הקיים בחשבונך: ${existingNames}.`) : '');
      }
      if (upgradeBtn) {
        upgradeBtn.classList.add('hidden');
      }
    } else {
      if (formFields) formFields.classList.remove('hidden');
      if (limitBanner) limitBanner.classList.add('hidden');
      if (entBadge) {
        if (createCheck.enterpriseRootOrg && createCheck.ownedOrgs.length > 0) {
          entBadge.textContent = en
            ? `👑 Enterprise Plan Active — workspace ${createCheck.ownedOrgs.length + 1} of ${createCheck.maxOrgs} included`
            : `👑 מנוי Enterprise פעיל — פתיחת עסק ${createCheck.ownedOrgs.length + 1} מתוך ${createCheck.maxOrgs} הכלולים במנוי`;
          entBadge.classList.remove('hidden');
        } else {
          entBadge.classList.add('hidden');
        }
      }
    }

    switchSetupTab(defaultTab);
  }

  async function submitCreateOrg(e) {
    if (e) e.preventDefault();
    const authUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser) ? window.BillingEngine.getCurrentAuthUser() : null;
    if (!authUser) {
      if (window.BillingEngine && window.BillingEngine.showAccountAuthGate) {
        window.BillingEngine.showAccountAuthGate();
      }
      return;
    }

    if (window.BillingEngine && window.BillingEngine.pullOwnerOrganizations) {
      await window.BillingEngine.pullOwnerOrganizations();
    }
    const check = (window.BillingEngine && window.BillingEngine.canCreateAnotherOrg)
      ? window.BillingEngine.canCreateAnotherOrg()
      : { ok: true, enterpriseRootOrg: null };
    if (!check.ok) {
      alert('🔒 ' + check.message);
      openSetupScreen('create');
      return;
    }

    const nameInp = document.getElementById('setupCompanyNameInput');
    const mgrInp = document.getElementById('setupManagerNameInput');
    const regInp = document.getElementById('setupRegionNameInput');
    const pinInp = document.getElementById('setupManagerPinInput');
    const submitBtn = document.getElementById('setupCreateSubmitBtn');

    const companyName = (nameInp ? nameInp.value : '').trim();
    if (!companyName) {
      alert('נא להזין את שם החברה או העסק.');
      if (nameInp) nameInp.focus();
      return;
    }

    const uiLang = getLang();
    const effectiveTplId = LOCKED_INDUSTRY || setupDraftTemplate || 'maintenance';
    const enOv = uiLang === 'en' ? (EN_TEMPLATE_PROFILES[effectiveTplId] || EN_TEMPLATE_PROFILES.custom) : null;
    const tpl = BUILTIN_TEMPLATES[effectiveTplId] || BUILTIN_TEMPLATES.custom;
    const defaultMgr = enOv ? enOv.labels.manager : ((tpl.labels && tpl.labels.manager) || 'מנהל');
    const defaultReg = enOv ? enOv.labels.regionDefault : ((tpl.labels && tpl.labels.regionDefault) || 'אזור פעילות');
    const mgrName = (mgrInp ? mgrInp.value : '').trim() || defaultMgr;
    const regionName = (regInp ? regInp.value : '').trim() || defaultReg;
    const mgrPin = (pinInp ? pinInp.value : '').trim();
    const validPin = mgrPin.length >= 4 ? mgrPin : '1234';

    const nowIso = new Date().toISOString();
    const newOrg = {
      id: generateOrgId(),
      invite_code: generateInviteCode(),
      company_name: companyName,
      logo_url: setupDraftLogo || '',
      brand_color: setupDraftColor || tpl.default_color || '#0f766e',
      template_id: effectiveTplId,
      lang: uiLang,
      custom_labels: {},
      custom_categories: [],
      owner_user_id: authUser.id,
      owner_email: authUser.email || '',
      plan: 'free',
      billing_cycle: 'monthly',
      subscription_status: 'active',
      trial_ends_at: null,
      current_period_end: null,
      parent_org_id: '',
      created_at: nowIso
    };

    if (submitBtn) submitBtn.disabled = true;
    try {
      if (typeof sb !== 'undefined' && sb) {
        const res = await createNewOrgInCloud(sb, newOrg);
        if (!res.ok) {
          const errMsg = String(res.error || '');
          if (errMsg.includes('MO_ORG_LIMIT_REACHED')) {
            alert(uiLang === 'en'
              ? '🔒 Your current plan allows 1 business only. Upgrade to Enterprise to open additional businesses.'
              : '🔒 המנוי הנוכחי מאפשר פתיחת עסק אחד בלבד. כדי לפתוח עסק נוסף יש לשדרג לחבילת Enterprise.');
            if (window.BillingEngine && window.BillingEngine.pullOwnerOrganizations) {
              await window.BillingEngine.pullOwnerOrganizations();
            }
            openSetupScreen('create');
            return;
          }
          if (errMsg.includes('MO_AUTH_REQUIRED')) {
            alert(uiLang === 'en' ? 'Please sign in again to create a workspace.' : 'נדרשת התחברות מחדש לחשבון כדי לפתוח עסק.');
            if (window.BillingEngine) window.BillingEngine.showAccountAuthGate();
            return;
          }
          alert((uiLang === 'en' ? '❌ Cloud error: ' : '❌ שגיאה ביצירת העסק בענן: ') + errMsg);
          return;
        }
        if (res.data && res.data.id) {
          Object.assign(newOrg, res.data);
        }
      }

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

      window.location.reload();
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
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
    const brandTplSec = document.getElementById('brandEditTemplatesSection');
    if (brandTplSec) brandTplSec.classList.toggle('hidden', Boolean(LOCKED_INDUSTRY));
    if (!LOCKED_INDUSTRY) {
      renderTemplateCards('brandEditTemplatesGrid', editDraftTemplate, 'selectEditTemplate');
    }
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
    if (window.BillingEngine && !window.BillingEngine.canUseFeature('branding', true)) {
      return;
    }
    editDraftTemplate = LOCKED_INDUSTRY || activeOrg.template_id || 'maintenance';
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
    const langSel = document.getElementById('brandEditLangSelect');
    if (langSel) langSel.value = activeOrg.lang || getLang();

    renderTemplateCards('brandEditTemplatesGrid', editDraftTemplate, 'selectEditTemplate');
    renderColorSwatches('brandEditColorSwatches', editDraftColor, 'selectEditColor');

    document.getElementById('orgBrandingModal')?.classList.remove('hidden');
  }

  function closeBrandingModal() {
    document.getElementById('orgBrandingModal')?.classList.add('hidden');
  }

  async function createSubDepartment(sbClient, opts) {
    const tplId = LOCKED_INDUSTRY || (opts && opts.templateId) || 'maintenance';
    const tpl = BUILTIN_TEMPLATES[tplId] || BUILTIN_TEMPLATES.custom;
    const subOrg = {
      id: generateOrgId(),
      invite_code: generateInviteCode(),
      company_name: (opts && opts.companyName) || tpl.name_he,
      logo_url: (activeOrg && activeOrg.logo_url) || '',
      brand_color: tpl.default_color || '#0f766e',
      template_id: tplId,
      lang: getLang(),
      custom_labels: {},
      custom_categories: [],
      owner_user_id: (opts && opts.ownerUserId) || null,
      owner_email: (opts && opts.ownerEmail) || '',
      plan: 'enterprise',
      subscription_status: 'active',
      parent_org_id: (opts && opts.parentOrgId) || '',
      created_at: new Date().toISOString()
    };
    if (sbClient) {
      const { data, error } = await sbClient.from('organizations').upsert({
        id: subOrg.id,
        invite_code: subOrg.invite_code,
        company_name: subOrg.company_name,
        logo_url: subOrg.logo_url,
        brand_color: subOrg.brand_color,
        template_id: subOrg.template_id,
        lang: subOrg.lang,
        owner_user_id: subOrg.owner_user_id,
        owner_email: subOrg.owner_email,
        parent_org_id: subOrg.parent_org_id
      }, { onConflict: 'id' }).select().maybeSingle();
      if (!error && data && data.id) {
        mergeSavedOrgs([data]);
        return data;
      }
    }
    mergeSavedOrgs([subOrg]);
    return subOrg;
  }

  async function saveBrandingModal(e) {
    if (e) e.preventDefault();
    if (!activeOrg) return;
    if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
    const brandingChanged = (editDraftLogo !== (activeOrg.logo_url || '')) || (editDraftColor !== (activeOrg.brand_color || '#0f766e'));
    if (brandingChanged && window.BillingEngine && !window.BillingEngine.canUseFeature('branding', true)) {
      return;
    }
    const nameVal = (document.getElementById('brandEditNameInput')?.value || '').trim();
    if (!nameVal) {
      alert('נא להזין שם חברה.');
      return;
    }
    const prevTemplate = activeOrg.template_id;
    const langSelVal = document.getElementById('brandEditLangSelect')?.value || getLang();
    activeOrg = {
      ...activeOrg,
      company_name: nameVal,
      logo_url: editDraftLogo,
      brand_color: editDraftColor,
      template_id: LOCKED_INDUSTRY || editDraftTemplate,
      lang: langSelVal === 'en' ? 'en' : 'he'
    };
    saveActiveOrg(activeOrg);
    if (window.I18n && window.I18n.getLang() !== activeOrg.lang) {
      window.I18n.setLang(activeOrg.lang, { saveToOrg: false });
    } else {
      applyBrandingToDom();
    }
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
    const en = getLang() === 'en';
    const markCopied = () => {
      const btn = document.getElementById('brandCopyInviteBtn');
      if (btn) {
        btn.textContent = en ? '✅ Invite Link Copied!' : '✅ קישור צוות הועתק!';
        setTimeout(() => { btn.textContent = en ? '📋 Copy Team Invite Link' : '📋 העתק קישור הצטרפות לצוות'; }, 2400);
      }
    };
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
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
      navigator.clipboard.writeText(url).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  function shareTeamInviteWhatsApp() {
    const code = getInviteCode();
    if (!code) return;
    const base = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
    const url = `${base}?join=${encodeURIComponent(code)}`;
    const msg = getLang() === 'en'
      ? [
          `*You're invited to join ${getCompanyName()} on MultiOrder* 🚀`,
          `Team Invite Code: *${code}*`,
          `Tap the link below to connect right away:`,
          url
        ].join('\n')
      : [
          `*הזמנה להצטרפות לצוות • ${getCompanyName()}* 🚀`,
          `קוד חברה לסנכרון משותף: *${code}*`,
          `לחץ על הקישור להצטרפות ישירה לאפליקציה:`,
          url
        ].join('\n');
    if (typeof openWhatsAppUrlSafe === 'function') openWhatsAppUrlSafe(msg);
    else window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }

  function refreshVisibleSetupOrBranding() {
    if (LOCKED_INDUSTRY) return;
    const setupEl = document.getElementById('orgSetupScreen');
    if (setupEl && !setupEl.classList.contains('hidden')) {
      renderTemplateCards('setupTemplatesGrid', setupDraftTemplate, 'selectSetupTemplate');
    }
    const brandModal = document.getElementById('orgBrandingModal');
    if (brandModal && !brandModal.classList.contains('hidden')) {
      renderTemplateCards('brandEditTemplatesGrid', editDraftTemplate, 'selectEditTemplate');
    }
  }


  // ==================== GUEST FREE MODE (NO REGISTRATION REQUIRED) ====================
  const GUEST_ORG_ID = 'guest-local-1';

  function isGuestMode() {
    return Boolean(activeOrg && activeOrg.is_guest);
  }

  function hasSavedGuestWorkspace() {
    try {
      const saved = getSavedOrgsList();
      if (saved.some(o => o && (o.is_guest || o.id === GUEST_ORG_ID))) return true;
      const gRaw = localStorage.getItem(`mo_${GUEST_ORG_ID}_mo_gardens_v1`);
      const tRaw = localStorage.getItem(`mo_${GUEST_ORG_ID}_mo_tickets_v1`);
      const gArr = gRaw ? JSON.parse(gRaw) : [];
      const tArr = tRaw ? JSON.parse(tRaw) : [];
      return (Array.isArray(gArr) && gArr.length > 0) || (Array.isArray(tArr) && tArr.length > 0);
    } catch (e) {
      return false;
    }
  }

  function getGuestStatsSummary() {
    try {
      const gRaw = localStorage.getItem(`mo_${GUEST_ORG_ID}_mo_gardens_v1`);
      const tRaw = localStorage.getItem(`mo_${GUEST_ORG_ID}_mo_tickets_v1`);
      const gArr = gRaw ? JSON.parse(gRaw) : [];
      const tArr = tRaw ? JSON.parse(tRaw) : [];
      return {
        sitesCount: Array.isArray(gArr) ? gArr.length : 0,
        ticketsCount: Array.isArray(tArr) ? tArr.length : 0
      };
    } catch (e) {
      return { sitesCount: 0, ticketsCount: 0 };
    }
  }

  function enterGuestMode() {
    const uiLang = getLang();
    const en = uiLang === 'en';
    const effectiveTplId = LOCKED_INDUSTRY || 'maintenance';
    const tpl = BUILTIN_TEMPLATES[effectiveTplId] || BUILTIN_TEMPLATES.maintenance;
    const saved = getSavedOrgsList();
    const existingGuest = saved.find(o => o && (o.is_guest || o.id === GUEST_ORG_ID));

    const guestOrg = existingGuest ? {
      ...existingGuest,
      id: existingGuest.id || GUEST_ORG_ID,
      template_id: effectiveTplId,
      plan: 'free',
      subscription_status: 'active',
      is_guest: true
    } : {
      id: GUEST_ORG_ID,
      invite_code: '',
      company_name: en ? 'My Maintenance' : 'ניהול התחזוקה שלי',
      logo_url: '',
      brand_color: tpl.default_color || '#0f766e',
      template_id: effectiveTplId,
      lang: uiLang,
      custom_labels: {},
      custom_categories: [],
      owner_user_id: null,
      owner_email: '',
      plan: 'free',
      billing_cycle: 'monthly',
      subscription_status: 'active',
      is_guest: true,
      created_at: new Date().toISOString()
    };

    saveActiveOrg(guestOrg);

    const pfx = `mo_${guestOrg.id}_`;
    const defaultRegion = en ? 'Service Region' : 'אזור פעילות';
    const defaultMgr = en ? 'Manager' : 'מנהל';
    try {
      if (!localStorage.getItem(pfx + 'mo_regions_v1')) {
        localStorage.setItem(pfx + 'mo_regions_v1', JSON.stringify([defaultRegion]));
      }
      if (!localStorage.getItem(pfx + 'mo_managers_v1')) {
        localStorage.setItem(pfx + 'mo_managers_v1', JSON.stringify([{ id: 'am-1', name: defaultMgr, region: defaultRegion, phone: '', staff: [] }]));
      }
      if (!localStorage.getItem(pfx + 'mo_staff_v1')) {
        localStorage.setItem(pfx + 'mo_staff_v1', JSON.stringify([defaultMgr]));
      }
      if (!localStorage.getItem(pfx + 'mo_gardens_v1')) {
        localStorage.setItem(pfx + 'mo_gardens_v1', JSON.stringify([]));
      }
      if (!localStorage.getItem(pfx + 'mo_tickets_v1')) {
        localStorage.setItem(pfx + 'mo_tickets_v1', JSON.stringify([]));
      }
      if (!localStorage.getItem(pfx + 'mo_materials_dict_v1')) {
        localStorage.setItem(pfx + 'mo_materials_dict_v1', JSON.stringify(getDefaultMaterialsDict()));
      }
      if (!localStorage.getItem(pfx + 'mo_manager_pin_v1')) {
        localStorage.setItem(pfx + 'mo_manager_pin_v1', '1234');
      }
      localStorage.setItem(pfx + 'mo_persistent_auth_v1', JSON.stringify({ mode: 'manager', pin: '1234', savedAt: new Date().toISOString() }));
      localStorage.setItem(pfx + 'mo_unlocked_roles_v1', JSON.stringify({ manager: '1234' }));
      sessionStorage.setItem(pfx + 'mo_authenticated_v1', '1');
      sessionStorage.setItem(pfx + 'mo_edit_mode_v1', 'manager');
    } catch (e) {}

    window.location.reload();
  }

  function leaveGuestToWelcome() {
    activeOrg = null;
    try {
      localStorage.removeItem(ACTIVE_ORG_KEY);
    } catch (e) {}
    window.location.reload();
  }

  async function migrateGuestLocalDataToOrg(sbClient, newOrg) {
    if (!newOrg || !newOrg.id) return false;
    const oldPfx = `mo_${GUEST_ORG_ID}_`;
    const newPfx = `mo_${newOrg.id}_`;

    const keysToCopy = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(oldPfx)) keysToCopy.push(k);
      }
      keysToCopy.forEach(oldKey => {
        const suffix = oldKey.slice(oldPfx.length);
        const val = localStorage.getItem(oldKey);
        if (val !== null) {
          localStorage.setItem(newPfx + suffix, val);
        }
      });
    } catch (e) {}

    const safeReadJson = (suffix, fallback) => {
      try {
        const raw = localStorage.getItem(newPfx + suffix);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    };

    const gardens = safeReadJson('mo_gardens_v1', []);
    const ticketsArr = safeReadJson('mo_tickets_v1', []);
    const regions = safeReadJson('mo_regions_v1', []);
    const managers = safeReadJson('mo_managers_v1', []);
    const staff = safeReadJson('mo_staff_v1', []);
    const shopping = safeReadJson('mo_shopping_items_v1', []);
    const schedule = safeReadJson('mo_upcoming_schedule_v1', []);
    const ticketMeta = safeReadJson('mo_ticket_meta_v1', {});
    const customMats = safeReadJson('mo_custom_materials_v1', []);
    const matDict = safeReadJson('mo_materials_dict_v1', []);

    if (sbClient) {
      const nowIso = new Date().toISOString();
      const configUpserts = [];
      if (Array.isArray(regions) && regions.length) configUpserts.push({ organization_id: newOrg.id, key: 'regions', value: regions, updated_at: nowIso });
      if (Array.isArray(managers) && managers.length) configUpserts.push({ organization_id: newOrg.id, key: 'area_managers', value: managers, updated_at: nowIso });
      if (Array.isArray(gardens) && gardens.length) configUpserts.push({ organization_id: newOrg.id, key: 'gardens', value: gardens, updated_at: nowIso });
      if (Array.isArray(staff) && staff.length) configUpserts.push({ organization_id: newOrg.id, key: 'staff', value: staff, updated_at: nowIso });
      if (Array.isArray(shopping) && shopping.length) configUpserts.push({ organization_id: newOrg.id, key: 'shopping_items', value: shopping, updated_at: nowIso });
      if (Array.isArray(schedule) && schedule.length) configUpserts.push({ organization_id: newOrg.id, key: 'upcoming_schedule', value: schedule, updated_at: nowIso });
      if (ticketMeta && typeof ticketMeta === 'object' && Object.keys(ticketMeta).length) configUpserts.push({ organization_id: newOrg.id, key: 'ticket_meta', value: ticketMeta, updated_at: nowIso });
      if (Array.isArray(customMats) && customMats.length) configUpserts.push({ organization_id: newOrg.id, key: 'custom_materials', value: customMats, updated_at: nowIso });
      if (Array.isArray(matDict) && matDict.length) configUpserts.push({ organization_id: newOrg.id, key: 'materials_dictionary', value: matDict, updated_at: nowIso });

      try {
        if (configUpserts.length) {
          await sbClient.from('app_config').upsert(configUpserts, { onConflict: 'organization_id,key' });
        }
        if (Array.isArray(ticketsArr) && ticketsArr.length) {
          const uploadDataUrlField = async (rawField, ticketId, slot) => {
            if (!rawField) return '';
            let arr = [];
            const str = String(rawField).trim();
            if (str.startsWith('[')) {
              try { const p = JSON.parse(str); if (Array.isArray(p)) arr = p; } catch (e) {}
            } else if (str) {
              arr = [str];
            }
            const out = [];
            for (let idx = 0; idx < arr.length; idx++) {
              const item = String(arr[idx] || '').trim();
              if (item.startsWith('data:image/')) {
                try {
                  const parts = item.split(',');
                  const mimeMatch = parts[0].match(/:(.*?);/);
                  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
                  const bin = atob(parts[1] || '');
                  const bytes = new Uint8Array(bin.length);
                  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
                  const safeTid = String(ticketId || 'tk').replace(/[^A-Za-z0-9_-]/g, '');
                  const path = `${newOrg.id}/tickets/${safeTid}/${slot}-${idx + 1}-${Date.now()}.jpg`;
                  const up = await sbClient.storage.from('org-assets').upload(path, new Blob([bytes], { type: mime }), { contentType: mime, upsert: true });
                  if (!up.error) {
                    const pub = sbClient.storage.from('org-assets').getPublicUrl(path);
                    if (pub && pub.data && pub.data.publicUrl) { out.push(pub.data.publicUrl); continue; }
                  }
                } catch (e) {}
              }
              if (item) out.push(item);
            }
            return out.length === 0 ? '' : (out.length === 1 ? out[0] : JSON.stringify(out));
          };

          const rows = [];
          for (const tk of ticketsArr) {
            const pb = await uploadDataUrlField(tk.photo_before, tk.id, 'before');
            const pa = await uploadDataUrlField(tk.photo_after, tk.id, 'after');
            rows.push({
              organization_id: newOrg.id,
              id: tk.id,
              town: tk.town || 'כללי',
              kindergarten: tk.kindergarten || 'כללי',
              category: tk.category || 'כללי',
              title: tk.title || 'קריאת תחזוקה',
              description: tk.description || '',
              priority: tk.priority || 'רגילה',
              status: tk.status || 'פתוחה',
              assigned_to: tk.assigned_to || 'לא משויך',
              materials: Array.isArray(tk.materials) ? tk.materials : [],
              photo_before: pb,
              photo_after: pa,
              notes: tk.notes || '',
              created_at: tk.created_at || nowIso
            });
          }
          await sbClient.from('tickets').upsert(rows, { onConflict: 'organization_id,id' });
        }
      } catch (e) {}
    }

    // Remove old guest workspace & switch cleanly to new cloud workspace
    purgeOrgLocalData(GUEST_ORG_ID);
    try {
      const cleanedSaved = getSavedOrgsList().filter(o => o && o.id !== GUEST_ORG_ID && !o.is_guest);
      localStorage.setItem(SAVED_ORGS_KEY, JSON.stringify(cleanedSaved));
    } catch (e) {}
    saveActiveOrg({ ...newOrg, is_guest: false });
    return true;
  }

  loadActiveOrg();

  if (typeof document !== 'undefined') {
    const _initTeamJoinBoot = () => {
      updateGateEmailVisibility();
      setTimeout(updateGateEmailVisibility, 600);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _initTeamJoinBoot);
    } else {
      _initTeamJoinBoot();
    }
  }

  return {
    BACKUP_SCHEMA_VERSION,
    getLockedIndustry: () => LOCKED_INDUSTRY,
    isSingleIndustryMode: () => Boolean(LOCKED_INDUSTRY),
    isGuestMode,
    isTeamInviteMode,
    hasSavedGuestWorkspace,
    getGuestStatsSummary,
    enterGuestMode,
    leaveGuestToWelcome,
    generateOrgId,
    generateInviteCode,
    createNewOrgInCloud,
    migrateGuestLocalDataToOrg,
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
    translateCategory,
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
    getSavedOrgsList,
    mergeSavedOrgs,
    createSubDepartment,
    copyTeamInviteLink,
    shareTeamInviteWhatsApp,
    removeOrgFromDevice,
    removeActiveOrgFromDevice,
    removeAllOrgsFromDevice,
    refreshVisibleSetupOrBranding,
    openCustomIndustryModal,
    closeCustomIndustryModal,
    sendCustomIndustryViaWhatsApp,
    sendCustomIndustryViaEmail,
    copyCustomIndustryMessage,
    openQuickJoinModal,
    closeQuickJoinModal,
    submitQuickJoinModal,
    openTeamSwitchOrJoin,
    updateGateEmailVisibility,
    tryAutoJoinFromUrl
  };
})();
