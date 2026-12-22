// MultiOrder Shared Bilingual Switcher for Public & Legal Pages v1.0
(function () {
  var KEY = 'multiorder_ui_lang_v1';

  function detectLang() {
    try {
      var p = new URLSearchParams(window.location.search).get('lang');
      if (p === 'en' || p === 'he') return p;
    } catch (e) {}
    try {
      var s = localStorage.getItem(KEY);
      if (s === 'en' || s === 'he') return s;
    } catch (e) {}
    var nav = (navigator.language || '').toLowerCase();
    if (nav.indexOf('he') === 0 || nav.indexOf('iw') === 0) return 'he';
    if (nav.indexOf('en') === 0) return 'en';
    return 'he';
  }

  function applyLang(lang) {
    var isEn = lang === 'en';
    document.documentElement.lang = isEn ? 'en' : 'he';
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.querySelectorAll('[data-lang-block]').forEach(function (el) {
      var match = el.getAttribute('data-lang-block') === lang;
      el.classList.toggle('hidden-lang', !match);
    });
    document.querySelectorAll('[data-i18n-he]').forEach(function (el) {
      el.textContent = isEn ? (el.getAttribute('data-i18n-en') || '') : (el.getAttribute('data-i18n-he') || '');
    });
    var btn = document.getElementById('pageLangToggleBtn');
    if (btn) btn.textContent = isEn ? '🇮🇱 עברית' : '🇺🇸 English';
    window.__moPageLang = lang;
    if (typeof window.onPageLangChanged === 'function') {
      window.onPageLangChanged(lang);
    }
  }

  window.togglePageLang = function () {
    var next = window.__moPageLang === 'en' ? 'he' : 'en';
    try { localStorage.setItem(KEY, next); } catch (e) {}
    applyLang(next);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { applyLang(detectLang()); });
  } else {
    applyLang(detectLang());
  }
})();
