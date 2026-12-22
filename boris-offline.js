// MultiOrder Boris Offline NLP Parser Engine v5.1 (Lazy-Loaded only when Offline / Cloud Fallback / Manual Intent)
window.BorisOfflineEngine = (function () {
  function createParser(h) {
    const {
      isEn,
      getAssistantName,
      getCurrentRoleKey,
      normText,
      normHeFinals,
      normForMatch,
      hasAnyPhrase,
      getSiteTitle,
      getAllSitesPool,
      findBestSiteInText,
      findRegionOrTownInText,
      findMultipleSitesInText,
      toIsoDate,
      extractTargetDateFromText,
      extractTimeWindowFromText,
      extractReportDateScope,
      stripWakeWordAndFillers,
      extractUnmatchedSiteHint,
      extractCleanTicketTitle,
      extractScheduleNote,
      extractCloseHint,
      extractShoppingDraft,
      detectPriorityFromText,
      getActiveTicketsForSite,
      getCurrentUserActorName,
      getFilteredTicketsForReportDraft,
      rankMatchingOpenTickets,
      getTeacherPinnedSites,
      computeLiveFieldSnapshot,
      pickLine
    } = h;

  const MAINTENANCE_VOCAB = [
    // Plumbing, Water, Drainage & Sanitary (אינסטלציה, מים וביוב)
    'נזילה', 'נוזל', 'נוזלת', 'נזילת', 'מטפטף', 'מטפטפת', 'טפטוף', 'דולף', 'דולפת', 'דליפה',
    'ברז', 'ברזים', 'ברז ניל', 'ברז כדורי', 'ברז פרח', 'ברז מטבח', 'ברז שירותים', 'ברז גינה', 'ברז ראשי', 'שיבר', 'סוללה לכיור', 'מזלף', 'טוש', 'ראש מקלחת', 'מקלחון',
    'סיפון', 'סיפון שרשורי', 'צינור שרשורי', 'צינור', 'צינורות', 'צנרת', 'צינורית', 'צינור גמיש', 'פקס', 'אספי', 'מולטיגול', 'מחבר', 'זווית', 'טפלון', 'פשתן', 'אטם', 'גומייה', 'גומיה', 'או רינג',
    'ניאגרה', 'ניאגרה סמויה', 'מיכל הדחה', 'מנגנון הדחה', 'לחצן הדחה', 'פעמון', 'מצוף', 'אסלה', 'שירותים', 'מושב אסלה', 'משתנה', 'בידה', 'קערה',
    'כיור', 'אגן', 'סתימה', 'סתום', 'סתומה', 'ביוב', 'בור ביוב', 'שוחה', 'שוחת ביוב', 'מכסה ביוב', 'ניקוז', 'קולטן', 'פתח ניקוז', 'רשת ניקוז', 'ריח ביוב', 'ריח רע', 'הצפה', 'מוצף', 'עולה מים',
    'פיצוץ', 'פיצוץ בצנרת', 'דוד', 'דוד שמש', 'דוד חשמל', 'קולט שמש', 'קולטים', 'פלאנג', 'גוף חימום', 'תרמוסטט', 'מערבל', 'מערבל מים', 'שסתום', 'אל חוזר', 'פורק לחץ', 'מגוף', 'שעון מים', 'מד מים',
    'מים חמים', 'מים קרים', 'אין מים', 'אין מים חמים', 'לחץ מים', 'לחץ חלש', 'זרם חלש', 'משאבה', 'משאבת מים', 'משאבת ביוב', 'משאבה טבולה',
    'תמי 4', 'תמי ארבע', 'בר מים', 'קולר', 'מתקן מים', 'פילטר מים', 'סנן מים', 'נורת uv', 'רטיבות', 'כתם רטיבות', 'עיבוי', 'שלולית',
    // Electrical, Lighting, Intercom & Low-Voltage (חשמל, תאורה ותקשורת)
    'קצר', 'מקצר', 'מקצרת', 'פחת', 'ממסר פחת', 'מאמ״ת', 'מאמת', 'פקק', 'קופץ הפקק', 'קופץ הפחת', 'קופץ החשמל', 'מפיל חשמל', 'לוח חשמל', 'ארון חשמל', 'חשמל', 'אין חשמל', 'הפסקת חשמל',
    'מפסק', 'מפסקים', 'מתג', 'מתגים', 'דימר', 'שקע', 'שקעים', 'שקע כוח', 'שקע מוגן מים', 'שקע גוויס', 'גוויס', 'תקע', 'מפצל', 'כבל מאריך', 'תוף כבל',
    'נורה', 'נורות', 'מנורה', 'מנורות', 'פלורסנט', 'סטרטר', 'צ׳וק', 'לד', 'פאנל לד', 'פס לד', 'גוף תאורה', 'פרוז׳קטור', 'פרוזקטור', 'תאורה', 'תאורת חוץ', 'תאורת חירום', 'שלט יציאה', 'מהבהב', 'מהבהבת', 'לא נדלק', 'לא נדלקת', 'נשרפה נורה',
    'אינטרקום', 'קודן', 'קוד כניסה', 'פעמון', 'זמזם', 'מנעול חשמלי', 'מגנט חשמלי', 'מגנט לשער', 'שלט לשער', 'בקר כניסה',
    'מאוורר', 'מאוורר תקרה', 'ונטה', 'מפוח אוורור', 'קולט אדים', 'כבל', 'חוט', 'חוט חשוף', 'חוטים חשופים', 'בידוד', 'איזולירבנד', 'מהדק', 'קופסת חיבורים', 'תעלת חשמל', 'הארקה',
    'טיימר', 'שעון שבת', 'שעון אסטרונומי', 'שנאי', 'ספק כוח', 'ממיר', 'מצבר', 'סוללה', 'סוללות', 'אל פסק',
    'מצלמה', 'מצלמות', 'מצלמת אבטחה', 'dvr', 'nvr', 'אזעקה', 'גלאי נפח', 'חיישן', 'חיישן תנועה', 'נקודת רשת', 'אינטרנט', 'ראוטר', 'וויפיי', 'רמקול', 'מגבר', 'כריזה',
    // HVAC / Air Conditioning (מיזוג אוויר)
    'מזגן', 'מזגנים', 'מיזוג', 'מיני מרכזי', 'מזגן עילי', 'מזגן רצפתי', 'יחידה חיצונית', 'יחידה פנימית', 'שלט מזגן', 'עינית מזגן',
    'גז מזגן', 'חוסר גז', 'ניקוז מזגן', 'צינור ניקוז', 'מטפטף מהמזגן', 'פילטר מזגן', 'ניקוי פילטרים', 'לא מקרר', 'לא מחמם', 'לא מוציא קור', 'מוציא אוויר חם',
    'מדחס', 'קבל', 'מנוע מזגן', 'מאיץ', 'תריס מזגן', 'רשת מזגן', 'דמפר', 'תעלת מיזוג', 'קופא', 'קרח במזגן', 'עושה רעש', 'תקלת מזגן',
    // Gardening, Yard, Grounds & Playgrounds (גינון, חצר ומתקני משחק)
    'מפוח', 'לעשות מפוח', 'עלים', 'שלכת', 'גיזום', 'לגזום', 'גזם', 'פינוי גזם', 'כיסוח', 'לכסח', 'מכסחת', 'חרמש', 'חוט חרמש', 'עשבייה', 'עשבים', 'עשב', 'עקירת עשבים', 'ריסוס עשבייה', 'ראונדאפ',
    'דשא', 'דשא סינטטי', 'דשא סינתטי', 'תפר בדשא', 'הדבקת דשא', 'מדשאה', 'השקיה', 'מערכת השקיה', 'מחשב השקיה', 'ברז חשמלי', 'טפטפות', 'קו טפטפות', 'ממטרה', 'ממטרות', 'מתז', 'צינור השקיה',
    'ענפים', 'ענף', 'ענף שבור', 'עץ', 'עצים', 'שיח', 'שיחים', 'גדר חיה', 'ערוגה', 'אדנית', 'שתילה', 'עקירה', 'דישון', 'קומפוסט', 'טוף', 'חיפוי קרקע',
    'גדר', 'גדר רשת', 'גדר עץ', 'גדר ברזל', 'שער', 'שער כניסה', 'שער חצר', 'שער חשמלי', 'מנוע שער', 'עין אלקטרונית', 'פוטוצל', 'בוכנה לשער', 'קפיץ לשער', 'מחזיר שער',
    'הצללה', 'רשת צל', 'מפרש צל', 'סככה', 'פרגולה', 'עמוד הצללה', 'כבל פלדה', 'שאקל', 'אזיקונים', 'ארגז חול', 'חול', 'כיסוי ארגז חול', 'ניפוי חול',
    'מתקן', 'מתקנים', 'מתקן משחקים', 'נדנדה', 'שרשרת נדנדה', 'מושב נדנדה', 'מגלשה', 'קרוסלה', 'משטח גומי', 'אריחי גומי', 'ספוג בטיחות', 'חיפוי עמודים',
    'פינוי', 'פינוי אשפה', 'פינוי פסולת', 'ניקיון חצר', 'שטיפת חצר', 'גרניק', 'חצר', 'אבנים משתלבות', 'ריצוף חצר', 'שקיעה במדרכה', 'ספסל חצר', 'שולחן פיקניק', 'מחסן', 'מחסן כתר', 'גגון', 'סנטף', 'איסכורית', 'פאנל מבודד',
    // Carpentry, Doors, Windows, Locks & Aluminum (נגרות, דלתות, מנעולים ואלומיניום)
    'דלת', 'דלתות', 'דלת כניסה', 'דלת פנים', 'דלת שירותים', 'דלת ממד', 'דלת אש', 'דלת פלדלת', 'דלת אלומיניום', 'דלת הזזה', 'דלת זכוכית', 'דלת מחסן',
    'ידית', 'ידיות', 'ידית בהלה', 'ידית פאניק', 'מנעול', 'מנעולים', 'מנעול חבוי', 'מנעול מגנטי', 'מנעול תליה', 'רב בריח', 'צילינדר', 'מפתח', 'מפתחות', 'שכפול מפתח', 'לשונית', 'בריח', 'סגר ביטחון', 'תפס', 'שקע מנעול',
    'משקוף', 'הלבשה', 'ציר', 'צירים', 'ציר דלת', 'ציר ארון', 'מחזיר דלת', 'מחזיר שמן', 'סטופר', 'מעצור דלת', 'מגנט לדלת', 'מגן אצבעות', 'גומי אטימה לדלת', 'מברשת לדלת', 'סף דלת',
    'חלון', 'חלונות', 'חלון הזזה', 'חלון קיפ', 'חלון ממד', 'מגביל פתיחה', 'מנעול חלון', 'תריס', 'תריסים', 'תריס חשמלי', 'מנוע תריס', 'רצועת תריס', 'שלב', 'שלבים', 'מסילה', 'גלגל לחלון', 'גלגלים לדלת', 'רשת יתושים', 'רשת חלון', 'גומי לרשת', 'זכוכית', 'שמשה', 'זגגות', 'סדק בזכוכית',
    'ארון', 'ארונות', 'ארון קיר', 'ארון מטבח', 'ארון אחסון', 'מגירה', 'מסילות מגירה', 'מדף', 'מדפים', 'כוורת', 'שידה', 'שולחן', 'כיסא', 'כיסאות', 'ספסל', 'ספרייה', 'לוח מודעות', 'לוח שעם', 'לוח מחיק', 'פרגוד', 'מחיצה', 'פנל', 'פנלים', 'פרקט', 'עץ', 'קורה', 'דיקט', 'סנדוויץ', 'פורמייקה', 'קנט', 'שלט לדלת',
    // Metalwork, Construction, Masonry, Painting & Waterproofing (מסגרות, בנייה, צבע ואיטום)
    'ריתוך', 'לרתך', 'רתכת', 'אלקטרודה', 'ברזל', 'פרופיל', 'פרופיל ברזל', 'מעקה', 'מעקה בטיחות', 'מאחז יד', 'סורג', 'סורגים', 'קשת ברזל', 'עמוד ברזל', 'דיסק', 'השחזה', 'חיתוך ברזל', 'ג׳מבו', 'גמבו', 'עוגן', 'פלייר', 'אזיקון מתכת',
    'גג', 'רעפים', 'רעף שבור', 'איטום', 'לאטום', 'זפת', 'יריעות ביטומניות', 'פוליגג', 'סיקה', 'סילר', 'סיליקון', 'מסטיק אקרילי', 'קצף פוליאוריתן', 'מרזב', 'ניקוי מרזבים', 'פח', 'ארגז רוח',
    'גבס', 'קיר גבס', 'תקרת גבס', 'תקרה אקוסטית', 'אריח אקוסטי', 'קיר', 'קירות', 'תקרה', 'טיח', 'טיח מתפורר', 'סדק בקיר', 'חור בקיר', 'צבע', 'צביעה', 'לצבוע', 'צבע אקרילי', 'פריימר', 'בונדרול', 'שפכטל', 'קלסימו', 'קילוף', 'מתקלף', 'מתקלפת', 'עובש', 'פטרייה', 'אקונומיקה',
    'ריצוף', 'בלטה', 'בלטות', 'אריח', 'אריחים', 'קרמיקה', 'גרניט פורצלן', 'אריח שבור', 'אריח רופף', 'רובה', 'שיפוע', 'מדרגה', 'מדרגות', 'רמפה', 'נגישות', 'בטון', 'יציקה', 'מלט', 'טיט', 'בור', 'שקע ברצפה', 'אבן שפה', 'חניה', 'שער חניה', 'במפר',
    // Safety, Kitchen, Appliances & Fixtures (בטיחות, מטבח וציוד כללי)
    'מטף', 'בדיקת מטף', 'גלגלון כיבוי', 'זרנוק', 'ברז כיבוי', 'גלאי עשן', 'ספרינקלר', 'שילוט', 'שלט בטיחות', 'שלט חירום', 'פסי החלקה', 'מדבקות מניעת החלקה', 'פינה חדה', 'מגן פינה', 'בורג בולט', 'מסמר בולט', 'בורג', 'ברגים', 'דיבל', 'דיבלים', 'מסמר', 'סכנה', 'מפגע', 'מפגע בטיחות', 'בטיחות', 'ביקורת בטיחות', 'תברואה',
    'מקרר', 'מקפיא', 'תנור', 'מדיח', 'כיריים', 'גז', 'קומקום', 'מיקרוגל', 'מכונת כביסה', 'מייבש', 'שואב אבק',
    'מתקן נייר', 'מתקן סבון', 'דיספנסר', 'סבון', 'מראה', 'מתלה', 'מתלים', 'קולב', 'שעון קיר', 'וו תלייה', 'מגבת', 'פח', 'פח אשפה', 'מכסה', 'וילון', 'מסילת וילון', 'תמונה', 'תליית תמונה', 'שטיח', 'מזרן', 'הדברה', 'נמלים', 'תיקנים', 'עכבר', 'חולדה', 'יונים', 'דוקרנים', 'רשת יונים', 'צרעות', 'קן צרעות',
    // Fault, Symptom, Action & Israeli Field Slang Words (סימפטומים, פעולות וסלנג שטח)
    'תקלה', 'תקלות', 'בעיה', 'בעיות', 'ליקוי', 'ליקויים', 'קלקול', 'נזק', 'שבור', 'שבורה', 'שבורים', 'נשבר', 'נשברה', 'נשברו',
    'תקול', 'תקולה', 'מקולקל', 'מקולקלת', 'דפוק', 'דפוקה', 'גמור', 'גמורה', 'הרוס', 'הרוסה', 'מת', 'מתה', 'שבק', 'שבקה', 'קפץ', 'קפצה', 'קרס', 'קרסה',
    'לא עובד', 'לא עובדת', 'לא פועל', 'לא פועלת', 'לא נדלק', 'לא נדלקת', 'לא נכבה', 'לא נפתח', 'לא נפתחת', 'לא נסגר', 'לא נסגרת', 'לא ננעל', 'לא ננעלת', 'לא זז', 'לא יורד', 'לא עולה', 'לא עוצר',
    'רופף', 'רופפת', 'רוקד', 'רוקדת', 'מתנדנד', 'מתנדנדת', 'עקום', 'עקומה', 'קרוע', 'קרועה', 'נקרע', 'נקרעה', 'פרום', 'פרומה', 'שחוק', 'שחוקה',
    'חלודה', 'חלוד', 'חלודה', 'רקוב', 'רקובה', 'נפל', 'נפלה', 'נפלו', 'צנח', 'צנחה', 'נתלש', 'נתלשה', 'נתקע', 'נתקעה', 'התפרק', 'התפרקה', 'השתחרר', 'השתחררה', 'יצא מהמקום', 'ברח מהמקום', 'חורק', 'חורקת', 'מרעיש', 'מרעישה', 'דופק', 'טורק', 'נטרקת',
    'נשרף', 'נשרפה', 'התחמם', 'מריח שרוף', 'מעשן', 'הלך', 'הלכה', 'נגמר', 'נגמרה', 'חסר', 'חסרה', 'חסרים', 'נעלם', 'אבד',
    'לתקן', 'תיקון', 'להחליף', 'החלפה', 'להתקין', 'התקנה', 'לסדר', 'סידור', 'לחזק', 'חיזוק', 'להדק', 'הידוק', 'לקבע', 'קיבוע', 'להדביק', 'הדבקה', 'לשמן', 'שימון', 'לגרז', 'לכוון', 'כיוון', 'לאזן',
    'לנקות', 'ניקוי', 'לשטוף', 'שטיפה', 'לפתוח סתימה', 'לשחרר', 'לבדוק', 'בדיקה', 'לאתר', 'לפרק', 'פירוק', 'להרכיב', 'הרכבה', 'לתלות', 'תלייה', 'לקדוח', 'קידוח', 'לנסר', 'לחתוך', 'להרים', 'להזיז', 'לפנות', 'להוריד', 'לסגור', 'לאטום', 'לטייח', 'לצבוע',
    // English maintenance, logistics, cleaning & field terms
    'leak', 'leaking', 'drip', 'dripping', 'faucet', 'tap', 'sink', 'toilet', 'flush', 'clog', 'clogged', 'drain', 'pipe', 'sewer', 'water', 'heater', 'boiler', 'valve', 'pump', 'pressure', 'flood', 'wet', 'mold',
    'ac', 'hvac', 'aircon', 'cooling', 'heating', 'thermostat', 'compressor', 'vent', 'fan', 'filter',
    'light', 'bulb', 'led', 'lamp', 'fixture', 'outlet', 'socket', 'switch', 'breaker', 'panel', 'short', 'power', 'wire', 'cable', 'intercom', 'camera', 'sensor', 'alarm', 'battery',
    'door', 'lock', 'cylinder', 'key', 'hinge', 'handle', 'closer', 'frame', 'window', 'blind', 'shutter', 'screen', 'glass', 'crack', 'cabinet', 'drawer', 'shelf', 'table', 'chair', 'bench',
    'fence', 'gate', 'shade', 'pergola', 'sandbox', 'swing', 'slide', 'playground', 'blower', 'leaf', 'leaves', 'trim', 'prune', 'mow', 'grass', 'turf', 'weed', 'irrigation', 'sprinkler', 'dripper', 'tree', 'branch',
    'paint', 'plaster', 'drywall', 'tile', 'grout', 'silicone', 'seal', 'waterproof', 'roof', 'gutter', 'concrete', 'step', 'weld', 'welding', 'iron', 'rail', 'railing', 'grate',
    'safety', 'hazard', 'extinguisher', 'smoke', 'detector', 'sign', 'screw', 'bolt', 'fridge', 'oven', 'microwave', 'dishwasher', 'soap', 'dispenser', 'mirror', 'trash',
    'broken', 'damaged', 'loose', 'stuck', 'jammed', 'torn', 'rust', 'rusty', 'burnt', 'missing', 'noisy', 'squeaking', 'fix', 'repair', 'replace', 'install', 'mount', 'tighten', 'adjust', 'clean', 'unclog', 'check', 'inspect'
  ];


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

    // 1b. Quick App System Actions (Sync / Undo / Export / Backup / Language / Archive / Role switch / Route ops / Navigate)
    if (hasAnyPhrase(low, fin, ['בטל פעולה', 'תבטל פעולה', 'בטל אחרון', 'תבטל את זה', 'אנדו', 'תחזיר אחורה', 'undo']) && words.length <= 5) {
      return { intent: 'app_action', appAction: 'undo' };
    }
    if (hasAnyPhrase(low, fin, ['שחזר את הקריאה שמחקתי', 'שחזר קריאה שנמחקה', 'שחזר מהאשפה', 'שחזר מסל מחזור', 'restore deleted', 'restore trash'])) {
      return { intent: 'app_action', appAction: 'restore_last_trash' };
    }
    if (hasAnyPhrase(low, fin, ['תרענן', 'רענן', 'סנכרן', 'תסנכרן', 'סנכרון ענן', 'sync now', 'refresh data']) && words.length <= 5 && !hasOperationalNoun) {
      return { intent: 'app_action', appAction: 'sync' };
    }
    if (hasAnyPhrase(low, fin, ['ייצא לאקסל', 'תייצא לאקסל', 'ייצוא אקסל', 'הורד אקסל', 'ייצא csv', 'תייצא csv', 'הורד csv', 'export csv', 'export excel'])) {
      return { intent: 'app_action', appAction: 'export_csv' };
    }
    if (hasAnyPhrase(low, fin, ['גיבוי מלא', 'תעשה גיבוי', 'הורד גיבוי', 'ייצא גיבוי', 'download backup', 'full backup'])) {
      return { intent: 'app_action', appAction: 'backup_json' };
    }
    if (hasAnyPhrase(low, fin, ['טען ארכיון', 'תטען ארכיון', 'תביא ארכיון', 'load archive'])) {
      return { intent: 'app_action', appAction: 'load_archive' };
    }
    if (hasAnyPhrase(low, fin, ['תעבור לאנגלית', 'עבור לאנגלית', 'שנה לאנגלית', 'switch to english', 'english mode'])) {
      return { intent: 'app_action', appAction: 'set_lang', targetLang: 'en' };
    }
    if (hasAnyPhrase(low, fin, ['תחזור לעברית', 'תעבור לעברית', 'עבור לעברית', 'שנה לעברית', 'switch to hebrew', 'hebrew mode'])) {
      return { intent: 'app_action', appAction: 'set_lang', targetLang: 'he' };
    }
    if (hasAnyPhrase(low, fin, ['שתף את האפליקציה', 'תשתף אפליקציה', 'שלח קישור לאפליקציה', 'share app'])) {
      return { intent: 'app_action', appAction: 'share_app' };
    }
    if (hasAnyPhrase(low, fin, ['תנקה את הסבב', 'נקה סבב', 'רוקן סבב', 'אפס סבב', 'clear route'])) {
      return { intent: 'add_to_route', routeAction: 'clear' };
    }
    if (hasAnyPhrase(low, fin, ['תמלא את הסבב', 'תמלא לי את הסבב', 'מלא סבב אוטומטית', 'סבב אוטומטי', 'auto fill route', 'populate route'])) {
      return { intent: 'add_to_route', routeAction: 'auto_fill' };
    }
    if (hasAnyPhrase(low, fin, ['שלח את הסבב', 'תשלח את הסבב', 'שתף סבב', 'שלח רשימת ציוד לרכב', 'שלח צק ליסט העמסה', 'שלח העמסה'])) {
      const isTruck = hasAnyPhrase(low, fin, ['ציוד', 'העמסה', 'רכב', 'צק ליסט', 'truck', 'loadout']);
      return { intent: 'add_to_route', routeAction: isTruck ? 'share_truck' : 'share_route' };
    }
    if (hasAnyPhrase(low, fin, ['שלח את הלוז', 'תשלח את הלוז', 'שתף לוז', 'share schedule'])) {
      return { intent: 'add_to_route', routeAction: 'share_schedule' };
    }
    if (hasAnyPhrase(low, fin, ['שלח רשימת קניות', 'תשלח רשימת קניות', 'שלח את הקניות', 'שתף קניות', 'share shopping'])) {
      return { intent: 'add_shopping', shoppingAction: 'share' };
    }

    // 1c. Navigation to a Site via Waze / Google Maps ("נווט אותי לגן אגס", "פתח וייז לגן פטל")
    if (hasAnyPhrase(low, fin, ['נווט', 'תנווט', 'ניווט ל', 'פתח וייז', 'תפתח וייז', 'וייז ל', 'waze', 'גוגל מפות ל', 'google maps', 'קח אותי ל', 'איך מגיעים ל'])) {
      const siteHitNav = findBestSiteInText(cleanedText || rawOriginal);
      if (siteHitNav && siteHitNav.garden) {
        const useMaps = hasAnyPhrase(low, fin, ['גוגל מפות', 'google maps', 'מפות גוגל']);
        return { intent: 'manage_site', siteAction: 'navigate', gardenId: siteHitNav.garden.id, navApp: useMaps ? 'maps' : 'waze' };
      }
    }

    // 1d. Pin / Unpin Site ("תצמיד את גן תות")
    if (hasAnyPhrase(low, fin, ['תצמיד את', 'הצמד את', 'תצמיד לי', 'בטל הצמדה', 'pin site'])) {
      const siteHitPin = findBestSiteInText(cleanedText || rawOriginal);
      if (siteHitPin && siteHitPin.garden) {
        return { intent: 'manage_site', siteAction: 'pin', gardenId: siteHitPin.garden.id };
      }
    }

    // 1e. Direct Screen / Modal Navigation Commands (21 screens!)
    if (words.length <= 7 && /(?:תפתח|פתח|תראה לי|תראה|כנס ל|עבור ל|לך ל|תציג|open|show|go to)/.test(low) && !/(?:קריאה חדש|תקלה|ליקוי|דוח מרוכז|סיכום)/.test(low)) {
      if (hasAnyPhrase(low, fin, ['העמסה', 'ציוד לרכב', 'צק ליסט', 'truck', 'loadout'])) return { intent: 'nav_action', target: 'truck_checklist' };
      if (hasAnyPhrase(low, fin, ['מילון חומרים', 'מילון', 'dictionary'])) return { intent: 'nav_action', target: 'materials_dict' };
      if (hasAnyPhrase(low, fin, ['הסבב', 'סבב', 'מסלול', 'route'])) return { intent: 'nav_action', target: 'route' };
      if (hasAnyPhrase(low, fin, ['קניות', 'הצטיידות', 'shopping', 'supplies'])) return { intent: 'nav_action', target: 'shopping' };
      if (hasAnyPhrase(low, fin, ['לוז', 'לו ז', 'יומן', 'schedule'])) return { intent: 'nav_action', target: 'schedule' };
      if (hasAnyPhrase(low, fin, ['מפה', 'המפה', 'map'])) return { intent: 'nav_action', target: 'map' };
      if (hasAnyPhrase(low, fin, ['סורק', 'סריקת דוח', 'סריקה', 'scanner', 'ocr'])) return { intent: 'nav_action', target: 'scanner' };
      if (hasAnyPhrase(low, fin, ['מרכז וואטסאפ', 'קישורי וואטסאפ', 'whatsapp hub'])) return { intent: 'nav_action', target: 'whatsapp_hub' };
      if (hasAnyPhrase(low, fin, ['דיווח מרוכז', 'וואטסאפ מרוכז', 'multi whatsapp'])) return { intent: 'nav_action', target: 'multi_wa' };
      if (hasAnyPhrase(low, fin, ['גיבוי', 'שחזור', 'סל מחזור', 'מכונת זמן', 'backup', 'trash'])) return { intent: 'nav_action', target: 'backup' };
      if (hasAnyPhrase(low, fin, ['מיתוג', 'לוגו', 'קוד הזמנה', 'branding'])) return { intent: 'nav_action', target: 'branding' };
      if (hasAnyPhrase(low, fin, ['מנוי', 'חבילות', 'תשלום', 'billing', 'plans'])) return { intent: 'nav_action', target: 'billing' };
      if (hasAnyPhrase(low, fin, ['קודי גישה', 'קודים', 'סיסמאות', 'pins'])) return { intent: 'nav_action', target: 'pins' };
      if (hasAnyPhrase(low, fin, ['מצב ענן', 'סטטוס ענן', 'cloud status'])) return { intent: 'nav_action', target: 'cloud_status' };
      if (hasAnyPhrase(low, fin, ['אזורים', 'ניהול אזורים', 'regions'])) return { intent: 'nav_action', target: 'regions' };
      if (hasAnyPhrase(low, fin, ['מנהלים', 'מנהלי אזור', 'managers'])) return { intent: 'nav_action', target: 'managers' };
      if (hasAnyPhrase(low, fin, ['צוות', 'עובדים', 'טכנאים', 'staff', 'crew'])) return { intent: 'nav_action', target: 'staff' };
      if (hasAnyPhrase(low, fin, ['אתרים', 'גנים', 'מבנים', 'מוסדות', 'sites'])) return { intent: 'nav_action', target: 'sites' };
      if (hasAnyPhrase(low, fin, ['המוצמדים', 'מועדפים', 'my sites'])) return { intent: 'nav_action', target: 'my_sites' };
      if (hasAnyPhrase(low, fin, ['תפריט', 'הגדרות', 'menu'])) return { intent: 'nav_action', target: 'menu' };
      if (hasAnyPhrase(low, fin, ['תמונת מצב', 'דשבורד', 'מנהל', 'dashboard', 'admin'])) return { intent: 'app_action', appAction: 'switch_role', targetRole: 'admin' };
      if (hasAnyPhrase(low, fin, ['מסך טכנאי', 'קריאות פתוחות', 'tech view'])) return { intent: 'app_action', appAction: 'switch_role', targetRole: 'tech' };
      if (hasAnyPhrase(low, fin, ['אזור ויישוב', 'אחראי', 'lead view'])) return { intent: 'app_action', appAction: 'switch_role', targetRole: 'lead' };
    }

    // 1f. Quick Main-Screen Filters & Search ("תראה רק ממתינות לחלק", "חפש מזגן")
    if (/^(?:תראה לי רק|תראה רק|סנן|תסנן|הצג רק|filter|show only)/.test(low)) {
      if (hasAnyPhrase(low, fin, ['ממתין לחלק', 'ממתינות לחלק', 'חלקים', 'waiting'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'waiting' };
      if (hasAnyPhrase(low, fin, ['בטיפול', 'בביצוע', 'in progress'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'inprog' };
      if (hasAnyPhrase(low, fin, ['סגורות', 'טופלו', 'הושלמו', 'done', 'completed'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'done' };
      if (hasAnyPhrase(low, fin, ['חדשות', 'פתוחות בלבד', 'open'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'open' };
      if (hasAnyPhrase(low, fin, ['דחופות', 'דחוף', 'urgent'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'active', sortMode: 'priority_desc' };
      if (hasAnyPhrase(low, fin, ['הכל', 'כולן', 'all'])) return { intent: 'app_action', appAction: 'set_filter', filterStatus: 'all' };
    }
    const searchMatch = cleanedText.match(/^(?:תחפש|חפש|חפש לי|תחפש לי|search for|search)\s+(.{2,40})$/i);
    if (searchMatch && !hasAnyPhrase(low, fin, ['אם יש', 'אם כבר'])) {
      return { intent: 'app_action', appAction: 'set_search', searchQuery: searchMatch[1].trim() };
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

      // Local Question-vs-Command Gate:
      // NEVER treat fault reports like "יש סתימה במעון ברוכין" or "יש נזילה בגן תות" as questions!
      // Only treat as a factual question when explicitly phrased as a question (e.g. "?", "האם יש", "מה פתוח", "מי מטפל", "כבר טופל", "יש קריאה פתוחה").
      const hasCommandImperative = /^(?:תפתח|פתח|תוסיף|הוסף|תרשום|רשום|תכניס|הכנס|תשים|שים|תסגור|סגור|תסמן|סמן|תשבץ|שבץ|תתזמן|תזמן|תזמין|תקנה|open|add|create|close|mark|schedule|buy)(?:\s|$)/.test(low);
      const hasStatusQueryCue = /(?:כבר טופל|כבר טופלה|כבר נסגר|כבר נסגרה|עדיין פתוח|עדיין פתוחה|קריאה פתוחה|קריאות פתוחות|תקלה פתוחה|תקלות פתוחות|פתוחה ב|פתוח ב|מטפל ב|אחראי על|already fixed|still open)/.test(low);
      const isExplicitQuestion = String(rawOriginal || '').includes('?') ||
        /^(?:האם|מה|כמה|מי|איפה|מתי|האם יש|תבדוק|בדוק|is there|are there|what is|whats|did|has|who|where|how many)(?:\s|$)/.test(low) ||
        hasStatusQueryCue;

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
      update_ticket: 0,
      transfer_ticket: 0,
      delete_ticket: 0,
      add_to_route: 0,
      open_ticket: 0,
      add_shopping: 0,
      manage_site: 0
    };

    // --- 0. DELETE / TRANSFER / UPDATE EXISTING TICKET & SITE MANAGEMENT ---
    if (hasAnyPhrase(low, fin, ['תמחק קריאה', 'מחק קריאה', 'תמחק את הקריאה', 'מחק את הקריאה', 'תמחוק קריאה', 'תמחוק את הקריאה', 'הסר קריאה', 'delete ticket', 'remove ticket'])) {
      scores.delete_ticket += 85;
    }
    if (/(?:תעביר|העבר|להעביר)\s+(?:את\s+)?(?:הקריאה|קריאת|התקלה|המשימה).*(?:לגן|לגני|למעון|לאתר|למבנה|אל\s+)/.test(low)) {
      scores.transfer_ticket += 85;
    }
    if (hasAnyPhrase(low, fin, [
      'תעביר לבטיפול', 'שים בבטיפול', 'סמן בבטיפול', 'עדכן לבטיפול', 'תתחיל טיפול',
      'ממתין לחלק', 'תשים ממתין לחלק', 'סמן ממתין לחלק', 'תעדכן שממתין לחלק',
      'שנה דחיפות', 'תשנה דחיפות', 'תהפוך לדחופה', 'תהפוך לדחוף', 'תעלה דחיפות', 'שים דחוף על', 'תוריד דחיפות',
      'תשייך את', 'שייך את', 'תעביר לטכנאי', 'תעביר לעובד', 'תחליף טכנאי', 'תוסיף הערה לקריאה', 'תעדכן הערה ב', 'תעדכן קריאה', 'עדכן את הקריאה',
      'set status', 'change priority', 'reassign', 'update ticket', 'waiting on parts', 'in progress'
    ])) {
      scores.update_ticket += 75;
    }
    if (hasAnyPhrase(low, fin, ['תוסיף אתר חדש', 'הוסף אתר חדש', 'תוסיף גן חדש', 'הוסף גן חדש', 'תוסיף מבנה חדש', 'תעדכן כתובת', 'עדכן כתובת', 'תעדכן קוד שער', 'עדכן קוד שער', 'תעדכן טלפון ב', 'עדכן טלפון ב', 'add new site', 'update site', 'update address', 'update gate code'])) {
      scores.manage_site += 82;
    }
    if (hasAnyPhrase(low, fin, ['תוציא מהסבב', 'הוצא מהסבב', 'תסיר מהסבב', 'הסר מהסבב', 'תמחק מהסבב', 'remove from route'])) {
      scores.add_to_route += 80;
    }
    if (hasAnyPhrase(low, fin, ['קניתי את', 'סמן שנקנה', 'נקנה', 'מסרתי את', 'תמחק מהקניות', 'תסיר מהקניות', 'mark bought', 'mark delivered', 'remove from shopping'])) {
      scores.add_shopping += 72;
    }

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

    // Direct system/app action
    if (intent === 'app_action' && convMatch) {
      return {
        raw: original,
        cleaned,
        intent: 'app_action',
        appAction: convMatch.appAction,
        targetRole: convMatch.targetRole || '',
        filterStatus: convMatch.filterStatus || '',
        sortMode: convMatch.sortMode || '',
        searchQuery: convMatch.searchQuery || '',
        targetLang: convMatch.targetLang || '',
        personName: convMatch.personName || '',
        region: convMatch.region || ''
      };
    }

    // Direct route quick action (clear / auto_fill / share)
    if (intent === 'add_to_route' && convMatch && convMatch.routeAction) {
      return {
        raw: original,
        cleaned,
        intent: 'add_to_route',
        routeAction: convMatch.routeAction,
        gardenIds: [],
        targetMode: 'route'
      };
    }

    // Direct shopping share
    if (intent === 'add_shopping' && convMatch && convMatch.shoppingAction) {
      return {
        raw: original,
        cleaned,
        intent: 'add_shopping',
        shoppingAction: convMatch.shoppingAction
      };
    }

    // Direct site navigate / pin
    if (intent === 'manage_site' && convMatch && convMatch.siteAction) {
      return {
        raw: original,
        cleaned,
        intent: 'manage_site',
        siteAction: convMatch.siteAction,
        gardenId: convMatch.gardenId || '',
        navApp: convMatch.navApp || 'waze'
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
      const isRemoveRoute = /(?:תוציא|הוצא|תסיר|הסר|תמחק|מחק|remove).*(?:סבב|מסלול|route)/.test(normText(cleaned));
      return {
        raw: original,
        cleaned,
        intent: 'add_to_route',
        routeAction: isRemoveRoute ? 'remove' : 'add',
        gardenIds: matchedSites.map(g => g.id),
        targetMode: isRemoveRoute ? 'route' : dateInfo.mode,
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

    if (intent === 'update_ticket') {
      if (role === 'teacher') {
        return { raw: original, cleaned, intent, blockedByRole: true, roleMessage: isEn() ? 'Updating tickets is for Field Techs and Managers.' : 'עדכון קריאות זמין לצוות השטח ולמנהלי האזור.' };
      }
      const low = normText(cleaned);
      const fin = normHeFinals(low);
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const garden = siteHit ? siteHit.garden : null;
      const hint = extractCloseHint(cleaned, garden);
      const candidates = getActiveTicketsForSite(garden);
      const ranked = rankMatchingOpenTickets(candidates, hint);
      const selectedTicketId = ranked.length ? ranked[0].ticket.id : '';

      let newStatus = '';
      if (hasAnyPhrase(low, fin, ['ממתין לחלק', 'ממתינות לחלק', 'חסר חלק', 'waiting'])) newStatus = 'ממתין לחלק';
      else if (hasAnyPhrase(low, fin, ['בטיפול', 'בביצוע', 'התחלתי', 'in progress'])) newStatus = 'בטיפול';
      else if (hasAnyPhrase(low, fin, ['פתוחה', 'תחזיר לפתוחה', 'open'])) newStatus = 'פתוחה';
      else if (hasAnyPhrase(low, fin, ['טופלה', 'סגור', 'done'])) newStatus = 'טופלה';

      let newPriority = '';
      if (hasAnyPhrase(low, fin, ['דחופה', 'דחוף', 'בהול', 'urgent'])) newPriority = 'דחופה';
      else if (hasAnyPhrase(low, fin, ['גבוהה', 'גבוה', 'high'])) newPriority = 'גבוהה';
      else if (hasAnyPhrase(low, fin, ['רגילה', 'רגיל', 'נמוכה', 'normal'])) newPriority = 'רגילה';

      let assignedTo = '';
      const allStaff = typeof getAllAssignablePersonnel === 'function' ? getAllAssignablePersonnel() : [];
      for (let i = 0; i < allStaff.length; i++) {
        const person = allStaff[i];
        const pNorm = normForMatch(person);
        if (pNorm.length >= 2 && normForMatch(cleaned).includes(pNorm)) {
          assignedTo = person;
          break;
        }
      }

      let addNote = '';
      const noteM = cleaned.match(/(?:הערה|תוסיף הערה|תרשום הערה|note)[:\s]+(.+)$/i);
      if (noteM) addNote = noteM[1].trim();

      let addMaterial = '';
      const matM = cleaned.match(/(?:חסר|חלק|ציוד|חומר)[:\s]+([^,.]{2,40})/i);
      if (matM && !hasAnyPhrase(normText(matM[1]), normHeFinals(normText(matM[1])), ['חלק'])) addMaterial = matM[1].trim();

      return {
        raw: original,
        cleaned,
        intent: 'update_ticket',
        gardenId: garden ? garden.id : (selectedTicketId && typeof resolveTicketContext === 'function' ? (resolveTicketContext(ranked[0].ticket).garden?.id || '') : ''),
        selectedTicketId,
        newStatus,
        newPriority,
        assignedTo,
        addNote,
        addMaterial,
        newTitle: '',
        newCategory: ''
      };
    }

    if (intent === 'transfer_ticket') {
      if (role === 'teacher') {
        return { raw: original, cleaned, intent, blockedByRole: true, roleMessage: isEn() ? 'Transferring tickets is for Techs and Managers.' : 'העברת קריאה בין אתרים זמינה לטכנאים ומנהלים בלבד.' };
      }
      const matchedSites = findMultipleSitesInText(cleaned, sitesPool);
      const srcGarden = matchedSites[0] || null;
      const dstGarden = matchedSites[1] || null;
      const candidates = getActiveTicketsForSite(srcGarden);
      const ranked = rankMatchingOpenTickets(candidates, extractCloseHint(cleaned, srcGarden));
      return {
        raw: original,
        cleaned,
        intent: 'transfer_ticket',
        gardenId: srcGarden ? srcGarden.id : '',
        targetGardenId: dstGarden ? dstGarden.id : '',
        selectedTicketId: ranked.length ? ranked[0].ticket.id : '',
        updateAssignee: true
      };
    }

    if (intent === 'delete_ticket') {
      if (role !== 'manager') {
        return { raw: original, cleaned, intent, blockedByRole: true, roleMessage: isEn() ? 'Only Area Managers can delete tickets.' : 'מחיקת קריאה זמינה למנהלי אזור בלבד.' };
      }
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const garden = siteHit ? siteHit.garden : null;
      const candidates = getActiveTicketsForSite(garden);
      const ranked = rankMatchingOpenTickets(candidates, extractCloseHint(cleaned, garden));
      return {
        raw: original,
        cleaned,
        intent: 'delete_ticket',
        gardenId: garden ? garden.id : '',
        selectedTicketId: ranked.length ? ranked[0].ticket.id : ''
      };
    }

    if (intent === 'manage_site') {
      const low = normText(cleaned);
      const fin = normHeFinals(low);
      if (hasAnyPhrase(low, fin, ['תוסיף אתר', 'הוסף אתר', 'תוסיף גן', 'הוסף גן', 'תוסיף מבנה', 'add new site', 'add site'])) {
        if (role !== 'manager') {
          return { raw: original, cleaned, intent, blockedByRole: true, roleMessage: isEn() ? 'Only Managers can add sites.' : 'הוספת אתרים זמינה למנהלי אזור בלבד.' };
        }
        const stripped = cleaned.replace(/^(?:תוסיף|הוסף|תפתח|צור)\s+(?:לי\s+)?(?:אתר|גן|מבנה|מוסד)\s+(?:חדש\s+)?(?:בשם\s+)?/i, '').trim();
        const geo = findRegionOrTownInText(stripped);
        let siteName = stripped;
        let address = '';
        const addrM = stripped.match(/(?:רחוב|רח['"׳]?|כתובת)\s+(.+)$/i);
        if (addrM) {
          address = addrM[1].trim();
          siteName = stripped.slice(0, addrM.index).trim();
        }
        if (geo.town) { const safeTw = String(geo.town).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); siteName = siteName.replace(new RegExp(`(?:^|\\s)[בל]?${safeTw}(?=\\s|$)`, 'g'), ' ').trim(); }
        return {
          raw: original,
          cleaned,
          intent: 'manage_site',
          siteAction: 'add',
          siteName: siteName || stripped,
          town: geo.town || '',
          region: geo.region || (typeof regionsList !== 'undefined' && regionsList[0] ? regionsList[0] : ''),
          address,
          contactName: '',
          contactPhone: '',
          gateCode: '',
          buildingNotes: ''
        };
      }
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const g = siteHit ? siteHit.garden : null;
      const phoneM = cleaned.match(/(05\d[-\s]?\d{3}[-\s]?\d{4}|0\d[-\s]?\d{7})/);
      const gateM = cleaned.match(/(?:קוד\s+שער|קוד\s+כניסה|קוד)\s*(?:ל|הוא|:)?\s*([*#\dA-Za-z]{3,12})/i);
      const addrM = cleaned.match(/(?:כתובת|רחוב)\s*(?:ל|היא|:)?\s*(.+)$/i);
      return {
        raw: original,
        cleaned,
        intent: 'manage_site',
        siteAction: 'update',
        gardenId: g ? g.id : '',
        address: addrM ? addrM[1].trim() : '',
        contactPhone: phoneM ? phoneM[1].trim() : '',
        gateCode: gateM ? gateM[1].trim() : '',
        contactName: '',
        buildingNotes: ''
      };
    }

    if (intent === 'add_shopping') {
      const siteHit = findBestSiteInText(cleaned, sitesPool);
      const garden = siteHit ? siteHit.garden : null;
      const { itemName, qty } = extractShoppingDraft(cleaned, garden);
      const category = (typeof guessShoppingCategoryFromText === 'function')
        ? guessShoppingCategoryFromText(itemName || cleaned)
        : 'כללי';
      const lowSh = normText(cleaned);
      const finSh = normHeFinals(lowSh);
      let shoppingAction = 'add';
      let shoppingItemId = '';
      if (hasAnyPhrase(lowSh, finSh, ['קניתי את', 'סמן שנקנה', 'נקנה', 'mark bought'])) shoppingAction = 'mark_bought';
      else if (hasAnyPhrase(lowSh, finSh, ['מסרתי את', 'נמסר', 'mark delivered'])) shoppingAction = 'mark_delivered';
      else if (hasAnyPhrase(lowSh, finSh, ['תמחק מהקניות', 'תסיר מהקניות', 'מחק מהקניות', 'remove from shopping'])) shoppingAction = 'delete';
      if (shoppingAction !== 'add' && typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems)) {
        const hitItem = shoppingItems.find(it => it && it.name && (normForMatch(cleaned).includes(normForMatch(it.name)) || (itemName && normForMatch(it.name).includes(normForMatch(itemName)))));
        if (hitItem) shoppingItemId = hitItem.id;
      }
      return {
        raw: original,
        cleaned,
        intent: 'add_shopping',
        shoppingAction,
        shoppingItemId,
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


    return { parseCommand };
  }

  return {
    parseCommand(rawInput, forcedIntent, helpers) {
      return createParser(helpers).parseCommand(rawInput, forcedIntent);
    }
  };
})();
