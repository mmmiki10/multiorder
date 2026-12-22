// MultiOrder Global Config v1.5 (Building Maintenance + Early PWA Capture + Safe Lazy Loader)
window.MULTIORDER_CONFIG = {
  APP_NAME: 'MultiOrder',
  APP_TAGLINE_HE: 'ניהול תחזוקת מבנים וצוותי שטח',
  APP_TAGLINE_EN: 'Facility Maintenance & Field Ops',
  APP_VERSION: '1.5.0',

  // פרטי פרויקט Supabase (ענן MultiOrder)
  SUPABASE_URL: 'https://tqjvsgqioaazdvuqgsem.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_nzWNkbTXC9VivPCfryRNjg_uhDOluAa',

  DEFAULT_BRAND_COLOR: '#0f766e',
  DEFAULT_LANG: 'he',
  DEFAULT_LOGO_URL: './icon.svg',

  // ==================== BILLING & SUBSCRIPTIONS CONFIG ====================
  BILLING: {
    TRIAL_DAYS: 30,
    SALES_WHATSAPP_PHONE: '',
    SUPPORT_EMAIL: 'mmmiki10@gmail.com',

    WEB_CHECKOUT_URLS: {
      starter_monthly: '',
      starter_yearly: '',
      business_monthly: '',
      business_yearly: '',
      enterprise_monthly: '',
      enterprise_yearly: ''
    },

    GOOGLE_PLAY_SKUS: {
      starter_monthly: 'multiorder_starter_monthly',
      starter_yearly: 'multiorder_starter_yearly',
      business_monthly: 'multiorder_business_monthly',
      business_yearly: 'multiorder_business_yearly',
      enterprise_monthly: 'multiorder_enterprise_monthly',
      enterprise_yearly: 'multiorder_enterprise_yearly'
    },

    GOOGLE_PLAY_TRIAL_OFFERS: {
      starter_monthly: 'trial-30d-starter-m',
      starter_yearly: 'trial-30d-starter-y',
      business_monthly: 'trial-30d-business-m',
      business_yearly: 'trial-30d-business-y',
      enterprise_monthly: 'trial-30d-enterprise-m',
      enterprise_yearly: 'trial-30d-enterprise-y'
    },

    GOOGLE_PLAY_VERIFY_ENDPOINT: 'https://tqjvsgqioaazdvuqgsem.supabase.co/functions/v1/verify-google-play'
  }
};

// Capture PWA beforeinstallprompt early (before heavier JS files finish parsing)
window.__MO_DEFERRED_INSTALL_PROMPT = null;
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__MO_DEFERRED_INSTALL_PROMPT = e;
  if (typeof window.updateInstallAppUi === 'function') {
    try { window.updateInstallAppUi(); } catch (_) {}
  }
});
window.addEventListener('appinstalled', function () {
  window.__MO_DEFERRED_INSTALL_PROMPT = null;
});

// Shared, failure-safe dynamic script loader (cleans failed cache entry so Retry always works after flaky signal)
window.__MO_LOADED_SCRIPTS = window.__MO_LOADED_SCRIPTS || {};
window.loadScriptSafeOnce = function (url) {
  if (!url) return Promise.reject(new Error('EMPTY_SCRIPT_URL'));
  if (window.__MO_LOADED_SCRIPTS[url]) return window.__MO_LOADED_SCRIPTS[url];

  window.__MO_LOADED_SCRIPTS[url] = new Promise(function (resolve, reject) {
    var s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = function () { resolve(true); };
    s.onerror = function () {
      delete window.__MO_LOADED_SCRIPTS[url];
      if (s.parentNode) s.parentNode.removeChild(s);
      reject(new Error('שגיאה בטעינת רכיב מהרשת — בדוק חיבור ונסה שוב'));
    };
    document.head.appendChild(s);
  });
  return window.__MO_LOADED_SCRIPTS[url];
};
