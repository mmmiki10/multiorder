// MultiOrder Global Config v1.3 (Multi-Tenant + Subscriptions + Launch Promo + TWA Ready)
window.MULTIORDER_CONFIG = {
  APP_NAME: 'MultiOrder',
  APP_TAGLINE_HE: 'סדר וארגון רב-תחומי לצוותי שטח',
  APP_TAGLINE_EN: 'All-in-One Multi-Field Operations',
  APP_VERSION: '1.4.0',

  // פרטי פרויקט Supabase (ענן MultiOrder)
  SUPABASE_URL: 'https://tqjvsgqioaazdvuqgsem.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_nzWNkbTXC9VivPCfryRNjg_uhDOluAa',

  DEFAULT_BRAND_COLOR: '#0f766e',
  DEFAULT_LANG: 'he',
  DEFAULT_LOGO_URL: './icon.svg',

  // ==================== BILLING & SUBSCRIPTIONS CONFIG ====================
  BILLING: {
    TRIAL_DAYS: 30,
    // טלפון וואטסאפ להזמנת מנוי ישיר / קוד הפעלה / העברה בנקאית (בפורמט בינלאומי ללא +, למשל 972501234567)
    SALES_WHATSAPP_PHONE: '',
    // אימייל לתמיכה / פניות ארגונים
    SUPPORT_EMAIL: '',

    // קישורי סליקה לאתר במחשב (Lemon Squeezy / Paddle / PayPlus / Morning) — ממלאים כשמוכנים לסליקה אוטומטית
    // המערכת תוסיף אוטומטית ?checkout[custom][org_id]=... או &org_id=... כדי לשייך את התשלום לעסק
    WEB_CHECKOUT_URLS: {
      starter_monthly: '',
      starter_yearly: '',
      business_monthly: '',
      business_yearly: '',
      enterprise_monthly: '',
      enterprise_yearly: ''
    },

    // מזהי מוצר ב-Google Play Console (עבור TWA Digital Goods API באנדרואיד)
    GOOGLE_PLAY_SKUS: {
      starter_monthly: 'multiorder_starter_monthly',
      starter_yearly: 'multiorder_starter_yearly',
      business_monthly: 'multiorder_business_monthly',
      business_yearly: 'multiorder_business_yearly',
      enterprise_monthly: 'multiorder_enterprise_monthly',
      enterprise_yearly: 'multiorder_enterprise_yearly'
    },

    // מזהי מבצע ל-30 יום ניסיון חינם ב-Google Play Console (Offer IDs)
    GOOGLE_PLAY_TRIAL_OFFERS: {
      starter_monthly: 'trial-30d-starter-m',
      starter_yearly: 'trial-30d-starter-y',
      business_monthly: 'trial-30d-business-m',
      business_yearly: 'trial-30d-business-y',
      enterprise_monthly: 'trial-30d-enterprise-m',
      enterprise_yearly: 'trial-30d-enterprise-y'
    },

    // קישור Edge Function לאימות רכישת Google Play ב-Supabase
    GOOGLE_PLAY_VERIFY_ENDPOINT: 'https://tqjvsgqioaazdvuqgsem.supabase.co/functions/v1/verify-google-play'
  }
};