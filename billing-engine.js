// MultiOrder Subscription, Trial, Quota Lock, RBAC & Cross-Device Owner Auth Engine v1.4 (Launch Promo 50% OFF + 30-Day Play Trial)
window.BillingEngine = (function () {
  // מתג מבצע השקה — לביטול המבצע וחזרה למחירים הרגילים בעתיד, פשוט שנה ל-false
  const LAUNCH_PROMO = {
    enabled: true,
    discountPct: 50,
    badge_he: 'מבצע השקה • 50% הנחה',
    badge_en: 'Launch Offer • 50% OFF'
  };

  // גישה פתוחה זמנית לבדיקת האפליקציה — תאריך הסיום פנימי בלבד (שעון שרת) ואינו מוצג למשתמשים.
  // לכיבוי מיידי בכל עת, שנה את enabled ל-false.
  const BETA_OPEN_ACCESS = {
    enabled: true,
    endsAtIso: '2027-02-24T23:59:59Z',
    borisDailyLimit: 8
  };

  const PLAN_RANK = { free: 0, starter: 1, business: 2, enterprise: 3 };

  const PLANS = {
    free: {
      id: 'free',
      name_he: 'חינם (התחלה)',
      name_en: 'Free',
      badge_he: 'חינם לתמיד',
      badge_en: 'Free Forever',
      color: '#475569',
      regular_ils_mo: 0,
      regular_ils_yr: 0,
      regular_usd_mo: 0,
      regular_usd_yr: 0,
      price_ils_mo: 0,
      price_ils_yr: 0,
      price_usd_mo: 0,
      price_usd_yr: 0,
      maxSites: 10,
      maxStaff: 1,
      maxRegions: 1,
      maxScheduleDays: 1,
      maxDepartments: 1,
      features: {
        cloud_sync: false,
        requester_portal: false,
        branding: false,
        completion_cards: false,
        daily_route: false,
        upcoming_schedule: true,
        report_scanner: false,
        national_map: false,
        csv_export: false,
        multi_department: false,
        boris_assistant: false
      }
    },
    starter: {
      id: 'starter',
      name_he: 'בסיס (עצמאי)',
      name_en: 'Basic (Solo)',
      badge_he: 'עצמאי',
      badge_en: 'Solo',
      color: '#059669',
      regular_ils_mo: 49,
      regular_ils_yr: 490,
      regular_usd_mo: 12,
      regular_usd_yr: 120,
      price_ils_mo: 25,
      price_ils_yr: 250,
      price_usd_mo: 6,
      price_usd_yr: 60,
      maxSites: 30,
      maxStaff: 1,
      maxRegions: 1,
      maxScheduleDays: 3,
      maxDepartments: 1,
      features: {
        cloud_sync: true,
        requester_portal: false,
        branding: false,
        completion_cards: false,
        daily_route: false,
        upcoming_schedule: true,
        report_scanner: false,
        national_map: false,
        csv_export: false,
        multi_department: false,
        boris_assistant: false
      }
    },
    business: {
      id: 'business',
      name_he: 'עסקים וצוותים',
      name_en: 'Business & Teams',
      badge_he: 'הכי פופולרי',
      badge_en: 'Most Popular',
      color: '#0284c7',
      regular_ils_mo: 149,
      regular_ils_yr: 1490,
      regular_usd_mo: 39,
      regular_usd_yr: 390,
      price_ils_mo: 75,
      price_ils_yr: 750,
      price_usd_mo: 19,
      price_usd_yr: 190,
      maxSites: 100,
      maxStaff: 8,
      maxRegions: 5,
      maxScheduleDays: 7,
      maxDepartments: 1,
      features: {
        cloud_sync: true,
        requester_portal: true,
        branding: true,
        completion_cards: true,
        daily_route: true,
        upcoming_schedule: true,
        report_scanner: true,
        national_map: true,
        csv_export: true,
        multi_department: false,
        boris_assistant: false
      }
    },
    enterprise: {
      id: 'enterprise',
      name_he: 'פרימיום (ללא הגבלה)',
      name_en: 'Premium (Unlimited)',
      badge_he: 'ללא הגבלה',
      badge_en: 'Unlimited',
      color: '#7c3aed',
      regular_ils_mo: 390,
      regular_ils_yr: 3900,
      regular_usd_mo: 99,
      regular_usd_yr: 990,
      price_ils_mo: 195,
      price_ils_yr: 1950,
      price_usd_mo: 49,
      price_usd_yr: 490,
      maxSites: Infinity,
      maxStaff: Infinity,
      maxRegions: Infinity,
      maxScheduleDays: Infinity,
      maxDepartments: 1,
      features: {
        cloud_sync: true,
        requester_portal: true,
        branding: true,
        completion_cards: true,
        daily_route: true,
        upcoming_schedule: true,
        report_scanner: true,
        national_map: true,
        csv_export: true,
        multi_department: false,
        boris_assistant: true
      }
    }
  };

  const FEATURE_NAMES = {
    cloud_sync: { he: 'סנכרון ענן וגיבוי אוטומטי בין מכשירים', en: 'Cloud Sync & Multi-Device Backup', minPlan: 'starter' },
    requester_portal: { he: 'פורטל אחראי/ות מבנה ולקוחות', en: 'Site Contact / Client Portal', minPlan: 'business' },
    branding: { he: 'מיתוג אישי (לוגו וצבעי מותג) וחיבור צוות', en: 'Custom Branding (Logo & Colors) & Team Invite', minPlan: 'business' },
    completion_cards: { he: 'כרטיסי סגירה ממותגים לוואטסאפ', en: 'Branded WhatsApp Completion Cards', minPlan: 'business' },
    daily_route: { he: 'סבב יומי וצ׳ק-ליסט העמסה לרכב', en: 'Daily Service Route & Load Checklist', minPlan: 'business' },
    upcoming_schedule: { he: 'לו״ז ותכנון עבודות קדימה', en: 'Upcoming Schedule Planner', minPlan: 'free' },
    report_scanner: { he: 'סורק דוחות בטיחות וקליטת רשימות', en: 'Inspection Report Scanner & Batch Import', minPlan: 'business' },
    national_map: { he: 'מפת שליטה אזורית וניווט', en: 'Interactive Regional Command Map', minPlan: 'business' },
    csv_export: { he: 'ייצוא דוחות לאקסל (CSV)', en: 'Excel / CSV Reports Export', minPlan: 'business' },
    multi_department: { he: 'פתיחת מספר חברות / מחלקות', en: 'Multiple Branches', minPlan: 'enterprise' },
    boris_assistant: { he: 'העוזר האישי בוריס (פקודות קוליות וטקסט)', en: 'Boris Smart Assistant (Voice & Text Commands)', minPlan: 'enterprise' }
  };

  let sbClient = null;
  let serverClockOffsetMs = 0;
  let currentAuthUser = null;
  let ownerOrgsCache = [];
  let ownerOrgsLoadedFromCloud = false;
  let childDepartmentsCache = [];
  let billingCycleUi = 'monthly'; // 'monthly' | 'yearly'
  let authModeUi = 'signin'; // 'signin' | 'signup'
  let gateAuthModeUi = 'signin'; // 'signin' | 'signup'
  const ROLE_PERMISSIONS = {
    area_manager: {
      canViewAll: true,
      canCreateTicket: true,
      canEditTicket: true,
      canDeleteTicket: true,
      canEditSchedule: true,
      canManageSettings: true
    },
    manager_secretary: {
      canViewAll: true,
      canCreateTicket: true,
      canEditTicket: true,
      canDeleteTicket: false,
      canEditSchedule: false,
      canManageSettings: false
    },
    field_worker: {
      canViewAll: false,
      canCreateTicket: true,
      canEditTicket: true,
      canDeleteTicket: false,
      canEditSchedule: false,
      canManageSettings: false
    },
    viewer: {
      canViewAll: false,
      canCreateTicket: true,
      canEditTicket: false,
      canDeleteTicket: false,
      canEditSchedule: false,
      canManageSettings: false
    }
  };

  const DEFAULT_GOOGLE_PLAY_SKUS = {
    starter_monthly: 'multiorder_starter_monthly',
    starter_yearly: 'multiorder_starter_yearly',
    business_monthly: 'multiorder_business_monthly',
    business_yearly: 'multiorder_business_yearly',
    enterprise_monthly: 'multiorder_enterprise_monthly',
    enterprise_yearly: 'multiorder_enterprise_yearly'
  };

  const DEFAULT_GOOGLE_PLAY_TRIAL_OFFERS = {
    starter_monthly: 'trial-30d-starter-m',
    starter_yearly: 'trial-30d-starter-y',
    business_monthly: 'trial-30d-business-m',
    business_yearly: 'trial-30d-business-y',
    enterprise_monthly: 'trial-30d-enterprise-m',
    enterprise_yearly: 'trial-30d-enterprise-y'
  };

  let lastBlockedReason = '';
  let dgServiceCache = null;
  let playBillingConfirmed = false;
  let playSkuDetailsMap = {};
  let checkoutSuccessBannerMsg = '';

  function isEn() {
    return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
  }

  function isSingleIndustry() {
    return Boolean(window.TenantEngine && window.TenantEngine.isSingleIndustryMode && window.TenantEngine.isSingleIndustryMode());
  }

  function isGuestActive() {
    return Boolean(window.TenantEngine && window.TenantEngine.isGuestMode && window.TenantEngine.isGuestMode());
  }

  function escHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function formatMoneyNumber(num) {
    return Number(num || 0).toLocaleString('en-US');
  }

  function getPlanPricing(plan, cycle, en) {
    const isYearly = cycle === 'yearly';
    const regMo = en ? (plan.regular_usd_mo || plan.price_usd_mo) : (plan.regular_ils_mo || plan.price_ils_mo);
    const regYr = en ? (plan.regular_usd_yr || plan.price_usd_yr) : (plan.regular_ils_yr || plan.price_ils_yr);
    const promoActive = Boolean(LAUNCH_PROMO.enabled && regMo > 0);
    const activeMo = promoActive ? (en ? plan.price_usd_mo : plan.price_ils_mo) : regMo;
    const activeYr = promoActive ? (en ? plan.price_usd_yr : plan.price_ils_yr) : regYr;

    return {
      isPromo: promoActive && activeMo < regMo,
      curSym: en ? '$' : '₪',
      displayCurrent: isYearly ? Math.round(activeYr / 12) : activeMo,
      displayRegular: isYearly ? Math.round(regYr / 12) : regMo,
      billedCurrent: isYearly ? activeYr : activeMo,
      billedRegular: isYearly ? regYr : regMo
    };
  }

  function getBillingConfig() {
    const rootCfg = window.MULTIORDER_CONFIG || {};
    const cfg = rootCfg.BILLING || {};
    const sbBase = String(rootCfg.SUPABASE_URL || '').replace(/\/+$/, '');
    const defaultVerifyUrl = sbBase ? `${sbBase}/functions/v1/verify-google-play` : '';
    return {
      TRIAL_DAYS: cfg.TRIAL_DAYS || 30,
      SALES_WHATSAPP_PHONE: cfg.SALES_WHATSAPP_PHONE || '',
      SUPPORT_EMAIL: cfg.SUPPORT_EMAIL || '',
      WEB_CHECKOUT_URLS: cfg.WEB_CHECKOUT_URLS || {},
      GOOGLE_PLAY_SKUS: { ...DEFAULT_GOOGLE_PLAY_SKUS, ...(cfg.GOOGLE_PLAY_SKUS || {}) },
      GOOGLE_PLAY_TRIAL_OFFERS: { ...DEFAULT_GOOGLE_PLAY_TRIAL_OFFERS, ...(cfg.GOOGLE_PLAY_TRIAL_OFFERS || {}) },
      GOOGLE_PLAY_VERIFY_ENDPOINT: cfg.GOOGLE_PLAY_VERIFY_ENDPOINT || defaultVerifyUrl
    };
  }

  function getNowMs() {
    return Date.now() + serverClockOffsetMs;
  }

  function isBetaOpenAccessActive() {
    if (!BETA_OPEN_ACCESS || !BETA_OPEN_ACCESS.enabled) return false;
    const endMs = new Date(BETA_OPEN_ACCESS.endsAtIso).getTime();
    return isFinite(endMs) && getNowMs() < endMs;
  }

  function getActiveOrgSafe() {
    return (window.TenantEngine && window.TenantEngine.getActiveOrg) ? window.TenantEngine.getActiveOrg() : null;
  }

  function isManagerRoleActive() {
    return typeof isManagerMode === 'function' ? isManagerMode() : true;
  }

  function getEffectiveRole() {
    if (typeof editMode === 'undefined') return 'area_manager';
    if (editMode === 'manager') return 'area_manager';
    if (editMode === 'teacher') return 'manager_secretary';
    if (editMode === 'view') return 'field_worker';
    return 'viewer';
  }

  function canPerformRoleAction(action, explicitRole = '') {
    const roleKey = explicitRole || getEffectiveRole();
    const perms = ROLE_PERMISSIONS[roleKey] || ROLE_PERMISSIONS.viewer;
    return Boolean(perms[action]);
  }

  async function syncServerClock(client) {
    const c = client || sbClient;
    if (!c) return;
    try {
      const t0 = Date.now();
      const { data, error } = await c.rpc('get_server_time');
      if (!error && data) {
        const srvMs = new Date(data).getTime();
        if (isFinite(srvMs)) {
          const rttHalf = Math.round((Date.now() - t0) / 2);
          serverClockOffsetMs = (srvMs + rttHalf) - Date.now();
        }
      }
    } catch (e) {}
  }

  function getUsageStats() {
    const sitesCount = (typeof gardensList !== 'undefined' && Array.isArray(gardensList)) ? gardensList.length : 0;
    const peopleSet = new Set();
    if (typeof staffList !== 'undefined' && Array.isArray(staffList)) {
      staffList.forEach((s) => { const n = String(s || '').trim(); if (n && n !== 'לא משויך') peopleSet.add(n); });
    }
    if (typeof areaManagersList !== 'undefined' && Array.isArray(areaManagersList)) {
      areaManagersList.forEach((m) => { const n = String((m && m.name) || '').trim(); if (n) peopleSet.add(n); });
    }
    const staffCount = Math.max(1, peopleSet.size);
    const regionsCount = (typeof regionsList !== 'undefined' && Array.isArray(regionsList)) ? Math.max(1, regionsList.length) : 1;
    const deptsCount = 1 + childDepartmentsCache.length;
    return { sitesCount, staffCount, regionsCount, deptsCount };
  }

  function getStatus() {
    const org = getActiveOrgSafe();
    const usage = getUsageStats();
    if (!org) {
      const betaNoOrg = isBetaOpenAccessActive();
      const noOrgPlan = betaNoOrg ? PLANS.enterprise : PLANS.free;
      return {
        planId: noOrgPlan.id,
        plan: noOrgPlan,
        isFree: !betaNoOrg,
        isBetaOpen: betaNoOrg,
        isRealPaidEnterprise: false,
        isTrial: false,
        isPaid: false,
        isExpired: false,
        isOverQuota: false,
        isReadOnly: false,
        daysLeft: Infinity,
        hoursLeft: Infinity,
        endDateIso: '',
        usage,
        overQuotaReasons: []
      };
    }

    const rawPlanOrig = String(org.plan || 'free').toLowerCase();
    // Map legacy 'trial' rows seamlessly to 'free' so new workspaces start directly on the Free plan without DB errors
    const rawPlan = (rawPlanOrig === 'trial' || !PLANS[rawPlanOrig]) ? 'free' : rawPlanOrig;
    const subStatus = String(org.subscription_status || 'active').toLowerCase();
    const nowMs = getNowMs();

    let isFree = rawPlan === 'free';
    let isTrial = !isFree && subStatus === 'trialing';
    let isPaid = (rawPlan === 'starter' || rawPlan === 'business' || rawPlan === 'enterprise') && (subStatus === 'active' || subStatus === 'trialing');
    let endMs = null;

    const effectiveEndRaw = org.current_period_end || org.trial_ends_at || null;
    if (!isFree && effectiveEndRaw) {
      endMs = new Date(effectiveEndRaw).getTime();
    }

    let isExpired = false;
    let daysLeft = Infinity;
    let hoursLeft = Infinity;
    if (!isFree) {
      if (isFinite(endMs) && endMs !== null) {
        const diffMs = endMs - nowMs;
        if (diffMs <= 0) {
          isExpired = true;
          daysLeft = 0;
          hoursLeft = 0;
        } else {
          hoursLeft = Math.ceil(diffMs / (1000 * 60 * 60));
          daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        }
      } else if (!isPaid) {
        isExpired = true;
        daysLeft = 0;
        hoursLeft = 0;
      }

      if (subStatus !== 'active' && subStatus !== 'trialing') {
        isExpired = true;
      }
    }

    const isRealPaidEnterprise = (rawPlan === 'enterprise' && isPaid && !isExpired);
    const isBetaOpen = isBetaOpenAccessActive() && !isRealPaidEnterprise;

    // During temporary open testing access, unlock full Premium capabilities for everyone (without revealing end date)
    const effectivePlanId = isBetaOpen ? 'enterprise' : (isExpired ? 'free' : rawPlan);
    const planObj = PLANS[effectivePlanId] || PLANS.free;

    const overQuotaReasons = [];
    if (!isBetaOpen) {
      if (isFinite(planObj.maxSites) && usage.sitesCount > planObj.maxSites) {
        overQuotaReasons.push(isEn()
          ? `Sites: ${usage.sitesCount} / ${planObj.maxSites} allowed on ${planObj.name_en}`
          : `אתרים: ${usage.sitesCount} מתוך ${planObj.maxSites} מותרים בחבילת ${planObj.name_he}`);
      }
      if (isFinite(planObj.maxStaff) && usage.staffCount > planObj.maxStaff) {
        overQuotaReasons.push(isEn()
          ? `Team members: ${usage.staffCount} / ${planObj.maxStaff} allowed`
          : `אנשי צוות: ${usage.staffCount} מתוך ${planObj.maxStaff} מותרים`);
      }
      if (isFinite(planObj.maxRegions) && usage.regionsCount > planObj.maxRegions) {
        overQuotaReasons.push(isEn()
          ? `Regions: ${usage.regionsCount} / ${planObj.maxRegions} allowed`
          : `אזורים: ${usage.regionsCount} מתוך ${planObj.maxRegions} מותרים`);
      }
    }

    const isOverQuota = overQuotaReasons.length > 0;
    const isReadOnly = isOverQuota;

    return {
      planId: planObj.id,
      plan: planObj,
      isFree: !isBetaOpen && planObj.id === 'free',
      isBetaOpen,
      isRealPaidEnterprise,
      isTrial: !isBetaOpen && isTrial && !isExpired,
      isPaid: isPaid && !isExpired,
      isExpired: isBetaOpen ? false : isExpired,
      isOverQuota,
      isReadOnly,
      daysLeft: isBetaOpen ? Infinity : daysLeft,
      hoursLeft: isBetaOpen ? Infinity : hoursLeft,
      endDateIso: (!isBetaOpen && endMs && isFinite(endMs)) ? new Date(endMs).toISOString() : '',
      usage,
      overQuotaReasons
    };
  }

  function getScheduleDaysLimit() {
    const st = getStatus();
    const maxD = st.plan && st.plan.maxScheduleDays;
    return (typeof maxD === 'number') ? maxD : 1;
  }

  function formatScheduleLimitLabel(maxDays, en) {
    if (!isFinite(maxDays)) return en ? 'Unlimited' : 'ללא הגבלה';
    if (maxDays <= 1) return en ? '1 day (Today)' : 'יום 1 (היום)';
    if (maxDays === 7) return en ? '7 days (1 week)' : 'עד שבוע (7 ימים)';
    return en ? `Up to ${maxDays} days` : `עד ${maxDays} ימים`;
  }

  function getMaxScheduleIsoDate() {
    const maxD = getScheduleDaysLimit();
    if (!isFinite(maxD)) return '';
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + Math.max(0, maxD - 1));
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function canScheduleDate(isoDateStr, promptIfBlocked = true) {
    if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return true;
    const maxD = getScheduleDaysLimit();
    if (!isFinite(maxD)) return true;
    const maxIso = getMaxScheduleIsoDate();
    if (!maxIso || isoDateStr <= maxIso) return true;

    if (promptIfBlocked) {
      const st = getStatus();
      const en = isEn();
      let upgradeTarget = en ? 'a higher plan' : 'חבילה מתקדמת יותר';
      if (st.planId === 'free') upgradeTarget = en ? 'Basic (3 days), Business (7 days), or Premium (unlimited)' : 'בסיס (3 ימים), עסקים (שבוע) או פרימיום (ללא הגבלה)';
      else if (st.planId === 'starter') upgradeTarget = en ? 'Business (7 days) or Premium (unlimited)' : 'עסקים (שבוע קדימה) או פרימיום (ללא הגבלה)';
      else if (st.planId === 'business') upgradeTarget = en ? 'Premium (unlimited)' : 'פרימיום (ללא הגבלת ימים)';

      const msg = en
        ? `Your ${st.plan.name_en} plan allows scheduling ${formatScheduleLimitLabel(maxD, true)}. Upgrade to ${upgradeTarget} to plan further ahead.`
        : `חבילת ${st.plan.name_he} מאפשרת לתכנן לו״ז ${formatScheduleLimitLabel(maxD, false)}. שדרג לחבילת ${upgradeTarget} כדי לתכנן רחוק יותר קדימה.`;
      if (isManagerRoleActive()) {
        openBillingModal(msg);
      } else {
        alert(msg);
      }
    }
    return false;
  }

  function canWrite(actionLabelHe = '', actionLabelEn = '') {
    const st = getStatus();
    if (!st.isReadOnly) return true;

    const en = isEn();
    if (st.isOverQuota) {
      lastBlockedReason = en
        ? `Account exceeds current plan limits (${st.overQuotaReasons.join(' • ')}). Upgrade your plan or reduce usage to resume editing.`
        : `הארגון חורג ממכסת החבילה הנוכחית (${st.overQuotaReasons.join(' • ')}). שדרג חבילה או צמצם פריטים כדי להמשיך בעריכה.`;
    }

    if (isManagerRoleActive()) {
      openBillingModal(lastBlockedReason);
    } else {
      alert(en
        ? 'Your company trial/subscription has expired. Please contact your manager to reactivate the workspace.'
        : 'תקופת הניסיון או המנוי של החברה הסתיימה (מצב צפייה בלבד). פנה למנהל להפעלת המנוי.');
    }
    return false;
  }

  function canUseFeature(featureKey, promptIfBlocked = true) {
    const st = getStatus();
    // Expired paid plans already downgrade st.plan to PLANS.free inside getStatus().
    // Checking st.plan.features directly keeps Free features working and opens the upgrade modal for paid features.
    const allowed = Boolean(st.plan.features && st.plan.features[featureKey]);
    if (allowed) return true;

    if (promptIfBlocked) {
      const meta = FEATURE_NAMES[featureKey] || { he: 'תכונה מתקדמת', en: 'Pro Feature', minPlan: 'business' };
      const targetPlan = PLANS[meta.minPlan] || PLANS.business;
      const en = isEn();
      const msg = en
        ? `"${meta.en}" is included in the ${targetPlan.name_en} plan and above.`
        : `התכונה "${meta.he}" זמינה החל מחבילת ${targetPlan.name_he}.`;
      if (isManagerRoleActive()) {
        openBillingModal(msg);
      } else {
        alert(en
          ? `${msg} Ask your manager to upgrade.`
          : `${msg} פנה למנהל לשדרוג החבילה.`);
      }
    }
    return false;
  }

  function canAddResource(resourceType, currentCount, addingCount = 1) {
    if (!canWrite()) return false;
    const st = getStatus();
    const limitMap = {
      sites: { max: st.plan.maxSites, he: 'אתרים / יעדים', en: 'sites / locations' },
      staff: { max: st.plan.maxStaff, he: 'אנשי צוות', en: 'team members' },
      regions: { max: st.plan.maxRegions, he: 'אזורים', en: 'regions' },
      departments: { max: st.plan.maxDepartments, he: 'מחלקות / תחומים', en: 'departments / industries' }
    };
    const info = limitMap[resourceType];
    if (!info || !isFinite(info.max)) return true;
    if ((currentCount + addingCount) <= info.max) return true;

    const en = isEn();
    const msg = en
      ? `Your ${st.plan.name_en} plan includes up to ${info.max} ${info.en} (currently ${currentCount}). Upgrade to add more.`
      : `חבילת ${st.plan.name_he} כוללת עד ${info.max} ${info.he} (כרגע ${currentCount}). שדרג חבילה כדי להוסיף עוד.`;
    openBillingModal(msg);
    return false;
  }

  function canRoleLogin(targetMode) {
    if (targetMode === 'manager') return { ok: true };

    const st = getStatus();
    const en = isEn();

    if (targetMode === 'teacher' && !st.plan.features.requester_portal) {
      return {
        ok: false,
        message: en
          ? 'The Site Contact Portal is included in Business & Teams or Premium plans. Ask your manager to upgrade.'
          : 'פורטל אחראי/ות מבנה פתוח החל מחבילת "עסקים וצוותים". פנה למנהל לשדרוג.'
      };
    }

    if (targetMode === 'view' && st.plan.maxStaff <= 1) {
      return {
        ok: false,
        message: en
          ? `The ${st.plan.name_en} plan is for 1 owner only. Upgrade to Business & Teams to connect field technicians.`
          : `חבילת ${st.plan.name_he} מיועדת למשתמש אחד (בעל העסק). שדרג לחבילת "עסקים וצוותים" כדי לחבר אנשי שטח וצוות.`
      };
    }

    return { ok: true };
  }

  function handleServerExpiredError() {
    const org = getActiveOrgSafe();
    if (org) {
      org.subscription_status = 'expired';
      if (org.plan === 'trial') {
        org.trial_ends_at = new Date(Date.now() - 60000).toISOString();
      }
      if (window.TenantEngine && window.TenantEngine.setActiveOrg) {
        window.TenantEngine.setActiveOrg(org);
      }
    }
    refreshUi();
    canWrite();
  }

  // ==================== ENTERPRISE CHILD DEPARTMENTS ====================
  async function loadChildDepartments() {
    childDepartmentsCache = [];
    const org = getActiveOrgSafe();
    if (!sbClient || !org || !org.id) return;
    const rootId = org.parent_org_id || org.id;
    try {
      const { data, error } = await sbClient
        .from('organizations')
        .select('*')
        .or(`id.eq.${rootId},parent_org_id.eq.${rootId}`)
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data)) {
        childDepartmentsCache = data.filter((o) => o.id !== rootId);
        // Also merge into saved orgs list locally so switching is instant
        if (window.TenantEngine && window.TenantEngine.mergeSavedOrgs) {
          window.TenantEngine.mergeSavedOrgs(data);
        }
      }
    } catch (e) {}
  }

  async function createEnterpriseDepartment(e) {
    if (e) e.preventDefault();
    if (!canUseFeature('multi_department', true)) return;
    const st = getStatus();
    if (!canAddResource('departments', st.usage.deptsCount, 1)) return;

    const org = getActiveOrgSafe();
    if (!org) return;
    const rootOrgId = org.parent_org_id || org.id;

    const nameInp = document.getElementById('entDeptNameInput');
    const tplSel = document.getElementById('entDeptTemplateSelect');
    const deptName = (nameInp ? nameInp.value : '').trim();
    const tplId = (isSingleIndustry() && window.TenantEngine.getLockedIndustry()) || (tplSel ? tplSel.value : 'maintenance') || 'maintenance';
    if (!deptName) {
      alert(isEn() ? 'Please enter a department name.' : 'נא להזין שם למחלקה החדשה.');
      if (nameInp) nameInp.focus();
      return;
    }

    if (window.TenantEngine && window.TenantEngine.createSubDepartment) {
      const created = await window.TenantEngine.createSubDepartment(sbClient, {
        parentOrgId: rootOrgId,
        companyName: deptName,
        templateId: tplId,
        ownerUserId: currentAuthUser ? currentAuthUser.id : (org.owner_user_id || null),
        ownerEmail: currentAuthUser ? currentAuthUser.email : (org.owner_email || '')
      });
      if (created) {
        if (nameInp) nameInp.value = '';
        await loadChildDepartments();
        renderBillingModalContent();
        if (confirm(isEn()
          ? `Department "${created.company_name}" created! Switch to it now?`
          : `המחלקה "${created.company_name}" נפתחה בהצלחה! לעבור אליה עכשיו?`)) {
          window.TenantEngine.switchToSavedOrg(created.id);
        }
      }
    }
  }

  // ==================== CROSS-DEVICE OWNER ACCOUNT (SUPABASE AUTH: PC + ANDROID) ====================
  async function syncAuthSession() {
    if (!sbClient || !sbClient.auth) return null;
    try {
      const { data } = await sbClient.auth.getSession();
      currentAuthUser = (data && data.session && data.session.user) ? data.session.user : null;
      if (currentAuthUser) {
        await pullOwnerOrganizations();
      } else {
        ownerOrgsCache = [];
      }
      renderOwnerAccountBadges();
      return currentAuthUser;
    } catch (e) {
      return null;
    }
  }

  async function pullOwnerOrganizations() {
    if (!sbClient || !currentAuthUser) {
      ownerOrgsLoadedFromCloud = false;
      return [];
    }
    try {
      const { data, error } = await sbClient.rpc('get_my_organizations');
      if (!error && Array.isArray(data)) {
        ownerOrgsCache = data;
        ownerOrgsLoadedFromCloud = true;
        return data;
      }
    } catch (e) {}
    return [];
  }

  function getOwnedOrganizations() {
    if (!currentAuthUser) return [];
    const map = new Map();
    (Array.isArray(ownerOrgsCache) ? ownerOrgsCache : []).forEach((o) => {
      if (o && o.id) map.set(o.id, o);
    });
    if (ownerOrgsLoadedFromCloud) {
      return Array.from(map.values());
    }
    const uid = currentAuthUser.id;
    const emailLow = String(currentAuthUser.email || '').toLowerCase();
    const localSaved = (window.TenantEngine && window.TenantEngine.getSavedOrgsList)
      ? window.TenantEngine.getSavedOrgsList()
      : [];
    const active = getActiveOrgSafe();
    const combinedLocal = active ? [active, ...localSaved] : localSaved;
    combinedLocal.forEach((o) => {
      if (!o || !o.id || o.is_guest) return;
      const ownedByUid = o.owner_user_id && o.owner_user_id === uid;
      const ownedByEmail = emailLow && o.owner_email && String(o.owner_email).toLowerCase() === emailLow;
      if ((ownedByUid || ownedByEmail) && !map.has(o.id)) {
        map.set(o.id, o);
      }
    });
    return Array.from(map.values());
  }

  function getActiveEnterpriseRootOrg() {
    return null;
  }

  function canCreateAnotherOrg() {
    const en = isEn();
    if (!currentAuthUser) {
      return {
        ok: false,
        reason: 'AUTH_REQUIRED',
        ownedOrgs: [],
        maxOrgs: 1,
        enterpriseRootOrg: null,
        message: en ? 'Sign in with Email or Google first to create a workspace.' : 'חובה להתחבר עם אימייל וסיסמה או חשבון Google כדי לפתוח עסק.'
      };
    }
    const owned = getOwnedOrganizations();
    if (owned.length >= 1) {
      return {
        ok: false,
        reason: 'SINGLE_WORKSPACE_LIMIT',
        ownedOrgs: owned,
        maxOrgs: 1,
        enterpriseRootOrg: null,
        message: en
          ? 'Each account manages one workspace. Open your existing workspace below.'
          : 'לכל חשבון מוגדרת סביבת עבודה אחת. תוכל לפתוח את העסק הקיים שלך למטה.'
      };
    }
    return {
      ok: true,
      reason: '',
      ownedOrgs: owned,
      maxOrgs: 1,
      enterpriseRootOrg: null,
      message: ''
    };
  }

  function openFirstOwnedOrg() {
    const owned = getOwnedOrganizations();
    if (owned.length && window.TenantEngine) {
      window.TenantEngine.setActiveOrg(owned[0]);
      window.location.reload();
    }
  }

  function openUpgradeFromSetup() {
    const owned = getOwnedOrganizations();
    if (!getActiveOrgSafe() && owned.length && window.TenantEngine) {
      window.TenantEngine.setActiveOrg(owned[0]);
    }
    const en = isEn();
    openBillingModal(en
      ? 'Each account manages one unified workspace. Upgrade your plan to unlock unlimited sites, regions, and field teams.'
      : 'לכל חשבון מוגדרת סביבת עבודה אחת מרכזית. שדרג את החבילה שלך כדי לפתוח אתרים, אזורים וצוותים ללא הגבלה.');
  }

  function renderWelcomeBetaBanner() {
    const betaActive = isBetaOpenAccessActive();
    const en = isEn();
    const box = document.getElementById('gateBetaOpenBanner');
    const sub = document.getElementById('gateWelcomeSubtitle');

    if (box) {
      if (betaActive) {
        box.className = 'bg-gradient-to-l from-indigo-50 via-white to-teal-50 border-2 border-indigo-200 rounded-2xl p-3 text-center space-y-1 shadow-2xs';
        box.innerHTML = `
          <div class="text-xs font-extrabold text-indigo-950">
            🧪 ${en ? 'App Testing Release — Temporarily Free' : 'גרסת בדיקה והרצה — פתוח בחינם באופן זמני'}
          </div>
          <p class="text-[11px] font-semibold text-indigo-900/90 leading-snug">
            ${en
              ? 'All plans &amp; Premium features are currently unlocked at no cost for testing the app.'
              : 'כל החבילות ופיצ׳רי הפרימיום פתוחים כרגע ללא תשלום לצורך בדיקת האפליקציה.'}
          </p>
        `;
      } else {
        box.className = 'hidden';
        box.innerHTML = '';
      }
    }

    if (sub) {
      if (betaActive) {
        sub.textContent = en
          ? 'All plans & tools are temporarily unlocked for free — start immediately, no signup or card required'
          : 'כל החבילות והכלים פתוחים כרגע בחינם באופן זמני — מתחילים לעבוד מיד, בלי הרשמה ובלי אשראי';
      } else {
        sub.textContent = en
          ? 'Up to 10 sites & daily schedule free forever — start immediately, no signup or card required'
          : 'עד 10 אתרים ולו״ז יומי בחינם לתמיד — מתחילים לעבוד מיד, בלי הרשמה ובלי אשראי';
      }
    }
  }

  function showGateWelcomePanel() {
    document.getElementById('gateWelcomePanel')?.classList.remove('hidden');
    document.getElementById('gateLoginPanel')?.classList.add('hidden');
    renderWelcomeBetaBanner();
    const resumeHint = document.getElementById('gateResumeGuestHint');
    if (resumeHint) {
      const hasSaved = Boolean(window.TenantEngine && window.TenantEngine.hasSavedGuestWorkspace && window.TenantEngine.hasSavedGuestWorkspace());
      if (hasSaved) {
        const stats = window.TenantEngine.getGuestStatsSummary ? window.TenantEngine.getGuestStatsSummary() : { sitesCount: 0, ticketsCount: 0 };
        const en = isEn();
        resumeHint.textContent = en
          ? `💾 Saved on this device: ${stats.sitesCount} sites • ${stats.ticketsCount} work orders`
          : `💾 שמור במכשיר זה: ${stats.sitesCount} אתרים • ${stats.ticketsCount} קריאות — ממשיכים מאיפה שהפסקת`;
        resumeHint.classList.remove('hidden');
      } else {
        resumeHint.classList.add('hidden');
      }
    }
  }

  function showGateLoginPanel(defaultTab = 'signin') {
    document.getElementById('gateWelcomePanel')?.classList.add('hidden');
    document.getElementById('gateLoginPanel')?.classList.remove('hidden');
    switchGateAuthTab(defaultTab);
    setTimeout(() => {
      document.getElementById('gateAuthEmailInput')?.focus();
    }, 60);
  }

  function startGuestFreeMode() {
    if (window.TenantEngine && window.TenantEngine.enterGuestMode) {
      window.TenantEngine.enterGuestMode();
    }
  }

  function showAccountAuthGate(initialView = 'welcome') {
    ['orgSetupScreen', 'loginGateScreen', 'lockedAppShell', 'bottomQuickBar', 'mainRoleNav', 'syncBadge', 'headerRefreshBtn', 'headerMenuBtn'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
    const gate = document.getElementById('accountAuthGateScreen');
    if (gate) gate.classList.remove('hidden');

    const joinNotice = document.getElementById('gateAuthJoinNotice');
    if (joinNotice) joinNotice.classList.add('hidden');

    if (initialView === 'signin' || initialView === 'signup') {
      showGateLoginPanel(initialView === 'signup' ? 'signup' : 'signin');
    } else {
      showGateWelcomePanel();
    }
  }

  function hideAccountAuthGate() {
    document.getElementById('accountAuthGateScreen')?.classList.add('hidden');
  }

  async function migrateGuestWorkspaceToCloud() {
    if (!sbClient || !currentAuthUser || !window.TenantEngine || !window.TenantEngine.isGuestMode()) {
      return false;
    }
    const owned = await pullOwnerOrganizations();
    const guestStats = window.TenantEngine.getGuestStatsSummary ? window.TenantEngine.getGuestStatsSummary() : { sitesCount: 0, ticketsCount: 0 };
    const hasGuestData = (guestStats.sitesCount > 0 || guestStats.ticketsCount > 0);
    const en = isEn();

    if (owned && owned.length > 0) {
      window.TenantEngine.setActiveOrg({ ...owned[0], is_guest: false });
      if (hasGuestData) {
        checkoutSuccessBannerMsg = en
          ? `Signed into your existing workspace "${owned[0].company_name}". Your previous guest data (${guestStats.sitesCount} sites, ${guestStats.ticketsCount} jobs) was kept safely in local storage on this device.`
          : `התחברת לעסק הקיים שלך "${owned[0].company_name}". הנתונים שהזנת במצב האורח (${guestStats.sitesCount} אתרים, ${guestStats.ticketsCount} קריאות) נשמרו ולא נמחקו במכשיר.`;
      }
      return true;
    }

    const activeGuest = window.TenantEngine.getActiveOrg();
    const tplId = (window.TenantEngine.getLockedIndustry && window.TenantEngine.getLockedIndustry()) || (activeGuest && activeGuest.template_id) || 'maintenance';
    const newOrg = {
      id: window.TenantEngine.generateOrgId(),
      invite_code: window.TenantEngine.generateInviteCode(),
      company_name: (activeGuest && activeGuest.company_name) || (en ? 'My Maintenance' : 'ניהול התחזוקה שלי'),
      logo_url: (activeGuest && activeGuest.logo_url) || '',
      brand_color: (activeGuest && activeGuest.brand_color) || '#0f766e',
      template_id: tplId,
      lang: (activeGuest && activeGuest.lang) || (en ? 'en' : 'he'),
      custom_labels: {},
      custom_categories: [],
      owner_user_id: currentAuthUser.id,
      owner_email: currentAuthUser.email || '',
      plan: 'free',
      billing_cycle: 'monthly',
      subscription_status: 'active',
      created_at: new Date().toISOString()
    };

    const res = await window.TenantEngine.createNewOrgInCloud(sbClient, newOrg);
    if (res && res.ok) {
      const createdOrg = (res.data && res.data.id) ? { ...newOrg, ...res.data } : newOrg;
      await window.TenantEngine.migrateGuestLocalDataToOrg(sbClient, createdOrg);
      await pullOwnerOrganizations();
      if (hasGuestData) {
        checkoutSuccessBannerMsg = en
          ? `Account created! Your ${guestStats.sitesCount} sites & ${guestStats.ticketsCount} work orders were transferred. Upgrade to Basic or above for continuous automatic cloud sync.`
          : `החשבון נוצר בהצלחה! ${guestStats.sitesCount} האתרים ו-${guestStats.ticketsCount} הקריאות שלך הועברו לחשבון. לסנכרון ענן רציף בין מכשירים ניתן לשדרג לחבילת בסיס ומעלה.`;
      }
      return true;
    }
    return false;
  }

  function switchGateAuthTab(mode) {
    gateAuthModeUi = mode === 'signup' ? 'signup' : 'signin';
    const en = isEn();
    const tIn = document.getElementById('gateAuthTab-signin');
    const tUp = document.getElementById('gateAuthTab-signup');
    const confWrap = document.getElementById('gateAuthConfirmWrap');
    const confInp = document.getElementById('gateAuthConfirmInput');
    const submitBtn = document.getElementById('gateAuthSubmitBtn');
    const errEl = document.getElementById('gateAuthError');
    const infoEl = document.getElementById('gateAuthInfo');
    if (errEl) errEl.classList.add('hidden');
    if (infoEl) infoEl.classList.add('hidden');

    if (tIn && tUp) {
      tIn.className = gateAuthModeUi === 'signin'
        ? 'py-2 rounded-lg bg-teal-700 text-white font-extrabold text-xs shadow-sm transition'
        : 'py-2 rounded-lg text-slate-600 hover:bg-white font-extrabold text-xs transition';
      tUp.className = gateAuthModeUi === 'signup'
        ? 'py-2 rounded-lg bg-teal-700 text-white font-extrabold text-xs shadow-sm transition'
        : 'py-2 rounded-lg text-slate-600 hover:bg-white font-extrabold text-xs transition';
    }
    if (confWrap) confWrap.classList.toggle('hidden', gateAuthModeUi !== 'signup');
    if (confInp) confInp.required = (gateAuthModeUi === 'signup');
    if (submitBtn) {
      submitBtn.textContent = gateAuthModeUi === 'signup'
        ? (en ? 'Create Account & Continue' : 'צור חשבון והמשך')
        : (en ? 'Sign In to Account' : 'התחבר לחשבון');
    }
  }

  async function signInWithGoogle(source = 'gate') {
    const errEl = document.getElementById(source === 'modal' ? 'ownerAuthError' : 'gateAuthError');
    if (errEl) errEl.classList.add('hidden');
    if (!sbClient || !sbClient.auth) {
      alert(isEn() ? 'Cloud connection required.' : 'נדרש חיבור פעיל לאינטרנט.');
      return;
    }
    try {
      const redirectTo = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
      const { error } = await sbClient.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: { prompt: 'select_account' }
        }
      });
      if (error) {
        const rawMsg = String(error.message || '');
        const friendly = /provider is not enabled|unsupported provider/i.test(rawMsg)
          ? (isEn()
              ? '❌ Google Sign-In is not enabled yet on the server. Use Email & Password below or enable Google provider in auth settings.'
              : '❌ התחברות עם Google עדיין לא הופעלה בהגדרות השרת. בינתיים ניתן להירשם ולהתחבר עם אימייל וסיסמה למטה.')
          : ('❌ ' + rawMsg);
        if (errEl) {
          errEl.textContent = friendly;
          errEl.classList.remove('hidden');
        } else {
          alert(friendly);
        }
      }
    } catch (err) {
      const msg = '❌ ' + (err.message || 'Google sign-in error');
      if (errEl) {
        errEl.textContent = msg;
        errEl.classList.remove('hidden');
      }
    }
  }

  async function submitGateAuthForm(e) {
    if (e) e.preventDefault();
    const en = isEn();
    if (!sbClient || !sbClient.auth) {
      alert(en ? 'Cloud connection required.' : 'נדרש חיבור פעיל לאינטרנט.');
      return;
    }
    const email = (document.getElementById('gateAuthEmailInput')?.value || '').trim();
    const password = (document.getElementById('gateAuthPasswordInput')?.value || '');
    const confirmPw = (document.getElementById('gateAuthConfirmInput')?.value || '');
    const errEl = document.getElementById('gateAuthError');
    const infoEl = document.getElementById('gateAuthInfo');
    const submitBtn = document.getElementById('gateAuthSubmitBtn');
    if (errEl) errEl.classList.add('hidden');
    if (infoEl) infoEl.classList.add('hidden');

    if (!email || password.length < 6) {
      if (errEl) {
        errEl.textContent = en ? 'Enter a valid email and password (min 6 chars).' : 'נא להזין אימייל תקין וסיסמה (לפחות 6 תווים).';
        errEl.classList.remove('hidden');
      }
      return;
    }
    if (gateAuthModeUi === 'signup' && password !== confirmPw) {
      if (errEl) {
        errEl.textContent = en ? 'Passwords do not match.' : 'אימות הסיסמה אינו תואם.';
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
      let res;
      if (gateAuthModeUi === 'signup') {
        res = await sbClient.auth.signUp({ email, password });
      } else {
        res = await sbClient.auth.signInWithPassword({ email, password });
      }

      if (res.error) {
        if (errEl) {
          let em = String(res.error.message || '');
          if (/invalid login credentials/i.test(em)) {
            em = en ? 'Invalid email or password.' : 'אימייל או סיסמה שגויים.';
          } else if (/user already registered/i.test(em)) {
            em = en ? 'This email is already registered — switch to Sign In.' : 'האימייל הזה כבר רשום במערכת — עבור ללשונית "התחברות".';
          }
          errEl.textContent = '❌ ' + em;
          errEl.classList.remove('hidden');
        }
        return;
      }

      if (gateAuthModeUi === 'signup' && (!res.data || !res.data.session)) {
        if (infoEl) {
          infoEl.textContent = en
            ? '✅ Account created! Check your email inbox to confirm your address, then sign in.'
            : '✅ החשבון נוצר! נשלח מייל אימות לתיבה שלך — אשר אותו ואז התחבר.';
          infoEl.classList.remove('hidden');
        }
        return;
      }

      await syncAuthSession();
      window.location.reload();
    } catch (err) {
      if (errEl) {
        errEl.textContent = '❌ ' + (err.message || 'Auth error');
        errEl.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function linkActiveOrgToCurrentOwner(silent = false) {
    const org = getActiveOrgSafe();
    if (!sbClient || !currentAuthUser || !org || !org.id) return false;
    try {
      const { data, error } = await sbClient.rpc('link_organization_owner', { p_org_id: org.id });
      if (!error && data && data.id) {
        if (window.TenantEngine && window.TenantEngine.setActiveOrg) {
          window.TenantEngine.setActiveOrg({ ...org, ...data });
        }
        await pullOwnerOrganizations();
        renderOwnerAccountBadges();
        if (!silent) {
          alert(isEn()
            ? 'Workspace linked to your account! You can now sign in on PC or Android with this email.'
            : 'העסק שויך לחשבון שלך! מעכשיו אפשר להתחבר מהמחשב ומהאפליקציה עם אותו אימייל.');
        }
        return true;
      }
    } catch (e) {}
    return false;
  }

  function openOwnerAuthModal(defaultTab = 'signin', forUpgrade = false) {
    authModeUi = defaultTab === 'signup' ? 'signup' : 'signin';
    const modal = document.getElementById('ownerAuthModal');
    if (!modal) return;
    const guestNotice = document.getElementById('ownerGuestMigrationNotice');
    if (guestNotice) {
      if (!currentAuthUser) {
        const en = isEn();
        if (isGuestActive()) {
          guestNotice.textContent = forUpgrade
            ? (en
                ? '☁️ Create a quick account (Google or Email) to activate your subscription & back up all your local data to the cloud automatically.'
                : '☁️ כדי להפעיל מנוי ולגבות את הנתונים שלך בענן, צור חשבון קצר (Google או אימייל) — כל האתרים והקריאות שכבר הזנת במכשיר יועלו אוטומטית!')
            : (en
                ? '☁️ Sign up or sign in to back up all your local sites & work orders to the cloud and access them from any device.'
                : '☁️ הירשם או התחבר כדי לגבות אוטומטית לענן את כל האתרים והקריאות שכבר הזנת במכשיר זה ולגשת מכל מכשיר.');
          guestNotice.classList.remove('hidden');
        } else if (forUpgrade) {
          guestNotice.textContent = en
            ? '👑 Only subscription owners need an account. Sign in or register with your email to purchase or manage a plan.'
            : '👑 רק מי שרוכש או מנהל מנוי צריך להתחבר עם אימייל. התחבר או הירשם כדי להמשיך להפעלת המנוי.';
          guestNotice.classList.remove('hidden');
        } else {
          guestNotice.classList.add('hidden');
        }
      } else {
        guestNotice.classList.add('hidden');
      }
    }
    renderOwnerAuthModal();
    modal.classList.remove('hidden');
  }

  function closeOwnerAuthModal() {
    document.getElementById('ownerAuthModal')?.classList.add('hidden');
  }

  function switchOwnerAuthTab(mode) {
    authModeUi = mode === 'signup' ? 'signup' : 'signin';
    renderOwnerAuthModal();
  }

  function renderOwnerAuthModal() {
    const en = isEn();
    const signedInBox = document.getElementById('ownerAuthSignedInBox');
    const formBox = document.getElementById('ownerAuthFormBox');
    const errEl = document.getElementById('ownerAuthError');
    const infoEl = document.getElementById('ownerAuthInfo');
    if (errEl) errEl.classList.add('hidden');
    if (infoEl) infoEl.classList.add('hidden');

    if (currentAuthUser) {
      if (signedInBox) signedInBox.classList.remove('hidden');
      if (formBox) formBox.classList.add('hidden');
      const emailEl = document.getElementById('ownerAuthCurrentEmail');
      if (emailEl) emailEl.textContent = currentAuthUser.email || '';

      const orgsListEl = document.getElementById('ownerSyncedOrgsList');
      const activeOrg = getActiveOrgSafe();
      const activeLinked = activeOrg && (
        activeOrg.owner_user_id === currentAuthUser.id ||
        (activeOrg.owner_email && activeOrg.owner_email.toLowerCase() === String(currentAuthUser.email || '').toLowerCase())
      );

      const linkBtn = document.getElementById('ownerLinkCurrentOrgBtn');
      if (linkBtn) {
        linkBtn.classList.toggle('hidden', !activeOrg || Boolean(activeLinked));
      }

      if (orgsListEl) {
        if (!ownerOrgsCache.length) {
          orgsListEl.innerHTML = `<div class="text-xs text-slate-500 text-center py-2">${en ? 'No workspaces linked yet. Link your current workspace below or create a new one.' : 'עדיין אין עסקים משויכים לחשבון זה. שייך את העסק הנוכחי למטה או הקם עסק חדש.'}</div>`;
        } else {
          orgsListEl.innerHTML = ownerOrgsCache.map((o) => {
            const isCur = activeOrg && activeOrg.id === o.id;
            const pKey = String(o.plan || 'free').toLowerCase();
            const pObj = PLANS[pKey] || PLANS.free;
            const pLabel = en ? pObj.name_en : pObj.name_he;
            return `
              <button type="button" onclick="BillingEngine.switchToOwnerOrg('${escHtml(o.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isCur ? 'bg-teal-50 border-teal-600' : 'bg-white border-slate-200 hover:border-teal-400'}">
                <div class="min-w-0">
                  <div class="text-xs font-extrabold text-slate-900 truncate">${escHtml(o.company_name)} ${isCur ? (en ? '(Active)' : '(פעיל)') : ''}</div>
                  <div class="text-[10px] font-bold text-slate-500">${escHtml(pLabel)} • ${en ? 'Code' : 'קוד'}: ${escHtml(o.invite_code)}</div>
                </div>
                <span class="shrink-0 text-[11px] font-extrabold text-teal-800">${isCur ? '✓' : (en ? 'Open →' : 'פתח ◀')}</span>
              </button>
            `;
          }).join('');
        }
      }
      return;
    }

    if (signedInBox) signedInBox.classList.add('hidden');
    if (formBox) formBox.classList.remove('hidden');

    const tSignIn = document.getElementById('ownerAuthTab-signin');
    const tSignUp = document.getElementById('ownerAuthTab-signup');
    const submitBtn = document.getElementById('ownerAuthSubmitBtn');
    if (tSignIn && tSignUp) {
      tSignIn.className = authModeUi === 'signin'
        ? 'py-2 rounded-lg bg-teal-700 text-white font-extrabold text-xs shadow-sm transition'
        : 'py-2 rounded-lg text-slate-600 hover:bg-white font-extrabold text-xs transition';
      tSignUp.className = authModeUi === 'signup'
        ? 'py-2 rounded-lg bg-teal-700 text-white font-extrabold text-xs shadow-sm transition'
        : 'py-2 rounded-lg text-slate-600 hover:bg-white font-extrabold text-xs transition';
    }
    if (submitBtn) {
      submitBtn.textContent = authModeUi === 'signup'
        ? (en ? 'Create Owner Account & Sync' : 'צור חשבון בעל עסק וסנכרן')
        : (en ? 'Sign In & Sync My Workspaces' : 'התחבר וסנכרן את העסקים שלי');
    }
  }

  async function submitOwnerAuthForm(e) {
    if (e) e.preventDefault();
    if (!sbClient || !sbClient.auth) {
      alert(isEn() ? 'Cloud connection required.' : 'נדרש חיבור פעיל לאינטרנט.');
      return;
    }
    const email = (document.getElementById('ownerAuthEmailInput')?.value || '').trim();
    const password = (document.getElementById('ownerAuthPasswordInput')?.value || '');
    const errEl = document.getElementById('ownerAuthError');
    const infoEl = document.getElementById('ownerAuthInfo');
    const submitBtn = document.getElementById('ownerAuthSubmitBtn');
    if (errEl) errEl.classList.add('hidden');
    if (infoEl) infoEl.classList.add('hidden');

    if (!email || password.length < 6) {
      if (errEl) {
        errEl.textContent = isEn() ? 'Enter a valid email and password (min 6 chars).' : 'נא להזין אימייל תקין וסיסמה (לפחות 6 תווים).';
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (submitBtn) submitBtn.disabled = true;
    try {
      let res;
      if (authModeUi === 'signup') {
        res = await sbClient.auth.signUp({ email, password });
      } else {
        res = await sbClient.auth.signInWithPassword({ email, password });
      }

      if (res.error) {
        if (errEl) {
          errEl.textContent = '❌ ' + res.error.message;
          errEl.classList.remove('hidden');
        }
        return;
      }

      if (authModeUi === 'signup' && (!res.data || !res.data.session)) {
        if (infoEl) {
          infoEl.textContent = isEn()
            ? '✅ Account created! Check your email to confirm, then sign in.'
            : '✅ החשבון נוצר! נשלח מייל אימות לכתובת שלך — אשר אותו והתחבר.';
          infoEl.classList.remove('hidden');
        }
        return;
      }

      await syncAuthSession();

      // If upgrading/signing in from Guest mode, reload so initApp migrates local guest data cleanly to the cloud workspace
      if (isGuestActive()) {
        window.location.reload();
        return;
      }

      // Auto-link active org if not yet owned
      const activeOrg = getActiveOrgSafe();
      if (activeOrg && !activeOrg.owner_user_id) {
        await linkActiveOrgToCurrentOwner(true);
      }

      // If no active org yet on this device (e.g. fresh PC or fresh Android install) and user owns 1+ orgs -> load first!
      if (!activeOrg && ownerOrgsCache.length === 1 && window.TenantEngine) {
        window.TenantEngine.switchToSavedOrg(ownerOrgsCache[0].id);
        return;
      }

      renderOwnerAuthModal();
      refreshUi();
    } catch (err) {
      if (errEl) {
        errEl.textContent = '❌ ' + (err.message || 'Auth error');
        errEl.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function signOutOwnerAccount(wipeDevice = false) {
    const en = isEn();
    if (wipeDevice) {
      const ok = confirm(en
        ? 'Sign out and permanently remove all saved workspaces and local data from this device?'
        : 'להתנתק מהחשבון ולמחוק לגמרי את כל העסקים והנתונים המקומיים מהמכשיר הזה?');
      if (!ok) return;
      if (window.TenantEngine && window.TenantEngine.removeAllOrgsFromDevice) {
        window.TenantEngine.removeAllOrgsFromDevice({ skipConfirm: true, skipReload: true });
      }
    }
    if (sbClient && sbClient.auth) {
      try { await sbClient.auth.signOut(); } catch (e) {}
    }
    try { sessionStorage.clear(); } catch (e) {}
    currentAuthUser = null;
    ownerOrgsCache = [];
    ownerOrgsLoadedFromCloud = false;
    window.location.reload();
  }

  function switchToOwnerOrg(orgId) {
    const found = ownerOrgsCache.find((o) => o.id === orgId);
    if (!found || !window.TenantEngine) return;
    window.TenantEngine.setActiveOrg(found);
    window.location.reload();
  }

  // ==================== CHECKOUT (GOOGLE PLAY DIGITAL GOODS API + WEB + ACTIVATION CODE) ====================
  function isRunningInPlayTwa() {
    if (playBillingConfirmed) return true;
    try {
      const ref = String(document.referrer || '').toLowerCase();
      if (ref.startsWith('android-app://')) {
        sessionStorage.setItem('mo_play_twa_v1', '1');
        return true;
      }
      if (sessionStorage.getItem('mo_play_twa_v1') === '1') return true;
    } catch (e) {}
    return typeof window.getDigitalGoodsService === 'function';
  }

  function formatPlayStorePrice(priceObj) {
    if (!priceObj || priceObj.value === undefined || priceObj.value === null) return '';
    const num = Number(priceObj.value);
    if (!isFinite(num)) return '';
    const cur = String(priceObj.currency || '').toUpperCase();
    try {
      return new Intl.NumberFormat(isEn() ? 'en-US' : 'he-IL', {
        style: 'currency',
        currency: cur || (isEn() ? 'USD' : 'ILS'),
        maximumFractionDigits: num % 1 === 0 ? 0 : 2
      }).format(num);
    } catch (e) {
      return `${cur} ${num}`;
    }
  }

  async function initPlayBillingService() {
    if (typeof window.getDigitalGoodsService !== 'function') return null;
    if (dgServiceCache) return dgServiceCache;
    try {
      const svc = await window.getDigitalGoodsService('https://play.google.com/billing');
      if (!svc) return null;
      dgServiceCache = svc;
      playBillingConfirmed = true;
      try { sessionStorage.setItem('mo_play_twa_v1', '1'); } catch (e) {}

      // Fetch live localized prices from Google Play so in-app pricing always matches Play checkout
      const cfg = getBillingConfig();
      const allSkus = Object.values(cfg.GOOGLE_PLAY_SKUS || {}).filter(Boolean);
      if (allSkus.length && typeof svc.getDetails === 'function') {
        try {
          const details = await svc.getDetails(allSkus);
          if (Array.isArray(details)) {
            details.forEach((item) => {
              if (item && item.itemId) {
                playSkuDetailsMap[item.itemId] = item;
              }
            });
          }
        } catch (e) {}
      }
      return svc;
    } catch (e) {
      return null;
    }
  }

  function mapSkuToPlanAndCycle(sku) {
    const cfg = getBillingConfig();
    const skus = cfg.GOOGLE_PLAY_SKUS || {};
    const target = String(sku || '').trim();
    for (const [k, v] of Object.entries(skus)) {
      if (v === target) {
        const [planId, cycle] = k.split('_');
        return { planId: planId || 'business', cycle: cycle === 'yearly' ? 'yearly' : 'monthly' };
      }
    }
    const low = target.toLowerCase();
    const cycle = low.includes('year') || low.includes('annual') ? 'yearly' : 'monthly';
    if (low.includes('enterprise') || low.includes('premium')) return { planId: 'enterprise', cycle };
    if (low.includes('starter') || low.includes('basic') || low.includes('solo')) return { planId: 'starter', cycle };
    return { planId: 'business', cycle };
  }

  async function verifyGooglePlayPurchaseWithServer({ orgId, sku, purchaseToken, planId, cycle }) {
    const cfg = getBillingConfig();
    const endpoint = cfg.GOOGLE_PLAY_VERIFY_ENDPOINT;
    if (!endpoint) {
      return { ok: false, error: 'MISSING_VERIFY_ENDPOINT' };
    }
    const headers = { 'Content-Type': 'application/json' };
    const rootCfg = window.MULTIORDER_CONFIG || {};
    if (rootCfg.SUPABASE_ANON_KEY) {
      headers['apikey'] = rootCfg.SUPABASE_ANON_KEY;
    }
    if (sbClient && sbClient.auth && sbClient.auth.getSession) {
      try {
        const { data } = await sbClient.auth.getSession();
        const accessToken = data && data.session && data.session.access_token;
        if (accessToken) {
          headers['Authorization'] = `Bearer ${accessToken}`;
        }
      } catch (e) {}
    }
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        org_id: orgId,
        sku,
        purchaseToken,
        plan: planId,
        cycle
      })
    });
    let json = null;
    try {
      json = await resp.json();
    } catch (e) {
      json = { ok: false, error: `HTTP_${resp.status}` };
    }
    if (!resp.ok && (!json || json.ok !== false)) {
      return { ok: false, error: (json && json.error) || `HTTP_${resp.status}` };
    }
    return json || { ok: false, error: 'EMPTY_RESPONSE' };
  }

  async function restoreGooglePlayPurchases(silent = false) {
    const en = isEn();
    const msgEl = document.getElementById('billingPlayRestoreMsg');
    const btn = document.getElementById('billingPlayRestoreBtn');
    const org = getActiveOrgSafe();

    if (!silent && msgEl) {
      msgEl.textContent = en ? '⏳ Checking active Google Play subscriptions...' : '⏳ בודק מנויים פעילים ב-Google Play...';
      msgEl.className = 'text-xs font-extrabold text-sky-800';
      msgEl.classList.remove('hidden');
    }
    if (!silent && btn) btn.disabled = true;

    try {
      const svc = await initPlayBillingService();
      if (!svc || typeof svc.listPurchases !== 'function') {
        if (!silent && msgEl) {
          msgEl.textContent = en
            ? '⚠️ Google Play Billing is available only inside the Android app installed from Google Play.'
            : '⚠️ שחזור רכישות זמין רק בתוך אפליקציית האנדרואיד שהותקנה מ-Google Play.';
          msgEl.className = 'text-xs font-extrabold text-amber-800';
        }
        return false;
      }

      if (!org || !org.id || org.is_guest) {
        if (!silent) {
          closeBillingModal();
          openOwnerAuthModal('signin', true);
        }
        return false;
      }

      const purchases = await svc.listPurchases();
      if (!Array.isArray(purchases) || purchases.length === 0) {
        if (!silent && msgEl) {
          msgEl.textContent = en
            ? 'No active Google Play subscriptions were found on this Google account.'
            : 'לא נמצאו מנויים פעילים בחשבון ה-Google Play המחובר במכשיר זה.';
          msgEl.className = 'text-xs font-extrabold text-slate-600';
        }
        return false;
      }

      const rank = { starter: 1, business: 2, enterprise: 3 };
      const sorted = purchases
        .filter((p) => p && p.itemId && p.purchaseToken)
        .map((p) => ({ ...p, ...mapSkuToPlanAndCycle(p.itemId) }))
        .sort((a, b) => (rank[b.planId] || 0) - (rank[a.planId] || 0));

      let restoredPlan = '';
      for (const p of sorted) {
        const res = await verifyGooglePlayPurchaseWithServer({
          orgId: org.id,
          sku: p.itemId,
          purchaseToken: p.purchaseToken,
          planId: p.planId,
          cycle: p.cycle
        });
        if (res && res.ok) {
          restoredPlan = res.plan || p.planId;
          break;
        }
      }

      if (restoredPlan) {
        if (window.TenantEngine && sbClient) {
          await window.TenantEngine.pullActiveOrgFromCloud(sbClient);
        }
        await loadChildDepartments();
        refreshUi();
        renderBillingModalContent();
        if (!silent && msgEl) {
          const pObj = PLANS[restoredPlan] || PLANS.business;
          msgEl.textContent = en
            ? `✅ Subscription restored (${pObj.name_en})!`
            : `✅ המנוי שוחזר בהצלחה (${pObj.name_he})!`;
          msgEl.className = 'text-xs font-extrabold text-emerald-700';
        }
        return true;
      }

      if (!silent && msgEl) {
        msgEl.textContent = en
          ? 'Found a past purchase, but no currently active subscription could be verified.'
          : 'נמצאה רכישה קודמת, אך לא אומת מנוי פעיל בתוקף.';
        msgEl.className = 'text-xs font-extrabold text-amber-800';
      }
      return false;
    } catch (err) {
      if (!silent && msgEl) {
        msgEl.textContent = '❌ ' + (err.message || (en ? 'Could not restore purchases.' : 'שגיאה בשחזור רכישות.'));
        msgEl.className = 'text-xs font-extrabold text-rose-700';
      }
      return false;
    } finally {
      if (!silent && btn) btn.disabled = false;
    }
  }

  function openGooglePlayManageSubscriptions() {
    window.open('https://play.google.com/store/account/subscriptions', '_blank', 'noopener,noreferrer');
  }

  function showBillingInlineFeedback(msg, tone = 'error') {
    const box = document.getElementById('billingReasonAlert');
    if (!box) return;
    if (!msg) {
      if (!lastBlockedReason) box.classList.add('hidden');
      return;
    }
    const clsMap = {
      error: 'bg-rose-50 border-2 border-rose-300 text-rose-900 rounded-2xl p-3 text-xs font-extrabold leading-relaxed',
      info: 'bg-sky-50 border-2 border-sky-300 text-sky-950 rounded-2xl p-3 text-xs font-extrabold leading-relaxed',
      success: 'bg-emerald-50 border-2 border-emerald-300 text-emerald-950 rounded-2xl p-3 text-xs font-extrabold leading-relaxed'
    };
    box.className = clsMap[tone] || clsMap.error;
    box.textContent = msg;
    box.classList.remove('hidden');
    try { box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
  }

  async function startPlanCheckout(planId) {
    const plan = PLANS[planId];
    if (!plan) return;
    const st = getStatus();
    if (st.isBetaOpen) {
      const enNow = isEn();
      showBillingInlineFeedback(
        enNow
          ? '🧪 All plans & features are currently unlocked for free temporarily for app testing — no purchase is needed right now.'
          : '🧪 כל החבילות והפיצ׳רים פתוחים כרגע בחינם באופן זמני לצורך בדיקת האפליקציה — אין צורך ברכישה כרגע.',
        'info'
      );
      return;
    }
    if (st.isPaid && (PLAN_RANK[planId] || 0) <= (PLAN_RANK[st.planId] || 0)) {
      return;
    }
    if (!currentAuthUser) {
      try { sessionStorage.setItem('mo_post_auth_open_billing_v1', planId); } catch (e) {}
      closeBillingModal();
      openOwnerAuthModal('signup', true);
      return;
    }
    const org = getActiveOrgSafe();
    const cfg = getBillingConfig();
    const en = isEn();
    const key = `${planId}_${billingCycleUi}`;

    // 1. Inside Google Play TWA (Android Store app) — MUST use Google Play Billing ONLY (no external payment links!)
    if (isRunningInPlayTwa()) {
      const sku = cfg.GOOGLE_PLAY_SKUS[key];
      showBillingInlineFeedback(
        en ? '⏳ Opening Google Play checkout...' : '⏳ פותח את מסך התשלום של Google Play...',
        'info'
      );
      try {
        const svc = await initPlayBillingService();
        if (!svc || !sku || typeof window.PaymentRequest !== 'function') {
          const msg = en
            ? '⚠️ Google Play Billing is unavailable in this app build. Make sure Play Billing is enabled in the app package and installed from Google Play.'
            : '⚠️ שירות התשלומים של Google Play אינו פעיל בגרסה זו. ודא ש-Google Play Billing הופעל בבניית האפליקציה ושהיא הותקנה מ-Google Play.';
          showBillingInlineFeedback(msg, 'error');
          alert(msg);
          return;
        }

        // Verify the requested SKU exists and is active in Google Play Console before opening PaymentRequest
        if (!playSkuDetailsMap[sku] && typeof svc.getDetails === 'function') {
          try {
            const details = await svc.getDetails([sku]);
            if (Array.isArray(details)) {
              details.forEach((item) => {
                if (item && item.itemId) playSkuDetailsMap[item.itemId] = item;
              });
            }
          } catch (e) {}
        }
        if (!playSkuDetailsMap[sku]) {
          const msg = en
            ? `⚠️ Subscription product (${sku}) is not active in Google Play Console yet.`
            : `⚠️ מוצר המנוי (${sku}) עדיין לא הוגדר או לא הופעל ב-Google Play Console (מונטיזציה ← מינויים).`;
          showBillingInlineFeedback(msg, 'error');
          alert(msg);
          return;
        }

        const expectedOfferId = (cfg.GOOGLE_PLAY_TRIAL_OFFERS && cfg.GOOGLE_PLAY_TRIAL_OFFERS[key]) || '';
        const skuDetails = playSkuDetailsMap[sku] || null;
        let selectedOfferToken = '';
        const offersArr = (skuDetails && Array.isArray(skuDetails.subscriptionOffers))
          ? skuDetails.subscriptionOffers
          : ((skuDetails && Array.isArray(skuDetails.offers)) ? skuDetails.offers : []);
        if (offersArr.length > 0) {
          const exactOffer = expectedOfferId
            ? offersArr.find((o) => o && String(o.offerId || '') === expectedOfferId && o.offerToken)
            : null;
          const freeTrialOffer = offersArr.find((o) => o && o.offerToken && (
            String(o.offerId || '').includes('trial') ||
            (o.freeTrialPeriod && String(o.freeTrialPeriod).length > 0)
          ));
          const chosenOffer = exactOffer || freeTrialOffer || offersArr.find((o) => o && o.offerToken);
          if (chosenOffer && chosenOffer.offerToken) {
            selectedOfferToken = chosenOffer.offerToken;
          }
        }

        const billingData = selectedOfferToken ? { sku, offerToken: selectedOfferToken } : { sku };
        const request = new PaymentRequest([{
          supportedMethods: 'https://play.google.com/billing',
          data: billingData
        }]);
        const paymentResponse = await request.show();
        const { purchaseToken } = paymentResponse.details || {};
        if (!purchaseToken || !org || !org.id) {
          await paymentResponse.complete('fail');
          const msg = en ? 'Purchase could not be completed. Please try again.' : 'הרכישה לא הושלמה. נסה שוב.';
          showBillingInlineFeedback('⚠️ ' + msg, 'error');
          alert(msg);
          return;
        }

        const verifyRes = await verifyGooglePlayPurchaseWithServer({
          orgId: org.id,
          sku,
          purchaseToken,
          planId,
          cycle: billingCycleUi
        });

        if (verifyRes && verifyRes.ok) {
          await paymentResponse.complete('success');
          if (window.TenantEngine && sbClient) {
            await window.TenantEngine.pullActiveOrgFromCloud(sbClient);
          }
          await loadChildDepartments();
          refreshUi();
          renderBillingModalContent();
          const okMsg = en ? '🎉 Subscription activated! All features are now unlocked.' : '🎉 המנוי הופעל בהצלחה! כל הכלים נפתחו.';
          showBillingInlineFeedback(okMsg, 'success');
          alert(okMsg);
          return;
        }

        await paymentResponse.complete('fail');
        const vMsg = en
          ? `Payment verification failed (${(verifyRes && verifyRes.error) || 'server error'}). Tap "Restore Purchases" below to retry.`
          : `אימות הרכישה מול השרת נכשל (${(verifyRes && verifyRes.error) || 'שגיאת שרת'}). לחץ על "שחזר רכישות" למטה כדי לנסות שוב.`;
        showBillingInlineFeedback('⚠️ ' + vMsg, 'error');
        alert(vMsg);
        return;
      } catch (err) {
        const rawErrMsg = String((err && err.message) || '');
        const lowErrMsg = rawErrMsg.toLowerCase();
        if (lowErrMsg.includes('cancel') || lowErrMsg.includes('dismiss')) {
          showBillingInlineFeedback('', 'info');
          return;
        }
        const errDetail = [err && err.name, rawErrMsg].filter(Boolean).join(': ');
        const msg = en
          ? `⚠️ Could not open Google Play checkout${errDetail ? ' (' + errDetail + ')' : ''}. Make sure SKU (${sku}) is active in Google Play Console.`
          : `⚠️ לא ניתן לפתוח את מסך התשלום של Google Play${errDetail ? ' (' + errDetail + ')' : ''}. ודא שמוצר המנוי (${sku}) פעיל ב-Google Play Console.`;
        showBillingInlineFeedback(msg, 'error');
        alert(msg);
        return;
      }
    }

    // 2. Web / Desktop Checkout URL (Lemon Squeezy / Paddle / Merchant of Record)
    const baseCheckoutUrl = (cfg.WEB_CHECKOUT_URLS && cfg.WEB_CHECKOUT_URLS[key]) || '';
    if (baseCheckoutUrl && /^https?:\/\//i.test(baseCheckoutUrl)) {
      const sep = baseCheckoutUrl.includes('?') ? '&' : '?';
      const params = new URLSearchParams();
      const baseAppUrl = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
      if (org && org.id) {
        params.set('checkout[custom][org_id]', org.id);
        params.set('org_id', org.id);
      }
      params.set('checkout[custom][plan]', planId);
      params.set('checkout[custom][cycle]', billingCycleUi);
      params.set('plan', planId);
      params.set('cycle', billingCycleUi);
      params.set('return_url', `${baseAppUrl}?checkout=success&plan=${encodeURIComponent(planId)}`);
      if (currentAuthUser && currentAuthUser.email) {
        params.set('checkout[email]', currentAuthUser.email);
        params.set('email', currentAuthUser.email);
      }
      window.open(`${baseCheckoutUrl}${sep}${params.toString()}`, '_blank', 'noopener,noreferrer');
      return;
    }

    // 3. Direct Activation / WhatsApp / Email fallback (Web only — never reached inside Play Store TWA)
    const pr = getPlanPricing(plan, billingCycleUi, en);
    const promoTag = pr.isPromo
      ? (en ? ' - Launch Offer 50% OFF' : ' - מחיר השקה 50% הנחה')
      : '';
    const priceStr = en
      ? `${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}${billingCycleUi === 'yearly' ? '/yr' : '/mo'}${promoTag}`
      : `${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}${billingCycleUi === 'yearly' ? ' לשנה' : ' לחודש'}${promoTag}`;

    if (cfg.SALES_WHATSAPP_PHONE) {
      const msg = en
        ? `Hi! I'd like to activate MultiOrder ${plan.name_en} (${priceStr}) for workspace "${org ? org.company_name : ''}" (Code: ${org ? org.invite_code : ''}).`
        : `היי! אשמח להפעיל מנוי MultiOrder בחבילת ${plan.name_he} (${priceStr}) עבור העסק "${org ? org.company_name : ''}" (קוד חברה: ${org ? org.invite_code : ''}).`;
      if (typeof openWhatsAppUrlSafe === 'function') {
        openWhatsAppUrlSafe(msg, cfg.SALES_WHATSAPP_PHONE);
      } else {
        window.open(`https://wa.me/${cfg.SALES_WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      }
      return;
    }

    if (cfg.SUPPORT_EMAIL) {
      const subj = en ? `MultiOrder Subscription - ${plan.name_en}` : `בקשת הפעלת מנוי MultiOrder - ${plan.name_he}`;
      const body = en
        ? `Plan: ${plan.name_en} (${priceStr})\nWorkspace: ${org ? org.company_name : ''}\nInvite Code: ${org ? org.invite_code : ''}`
        : `חבילה: ${plan.name_he} (${priceStr})\nשם העסק: ${org ? org.company_name : ''}\nקוד חברה: ${org ? org.invite_code : ''}`;
      window.location.href = `mailto:${encodeURIComponent(cfg.SUPPORT_EMAIL)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
      return;
    }

    // Focus activation code input with clean user-facing guidance
    const fallbackMsg = en
      ? `✨ Selected ${plan.name_en} (${priceStr}). Online checkout is not configured on Web yet — enter a license activation code below.`
      : `✨ נבחרה חבילת ${plan.name_he} (${priceStr}). תשלום אונליין באתר עדיין לא מחובר — ניתן להזין קוד הפעלה למטה או לשדרג דרך אפליקציית Google Play.`;
    showBillingInlineFeedback(fallbackMsg, 'info');
    const codeInp = document.getElementById('billingActivationCodeInput');
    const codeMsg = document.getElementById('billingActivationCodeMsg');
    if (codeMsg) {
      codeMsg.textContent = fallbackMsg;
      codeMsg.className = 'text-xs font-extrabold text-teal-800 mt-1.5';
      codeMsg.classList.remove('hidden');
    }
    if (codeInp) {
      codeInp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      codeInp.focus();
    }
  }

  async function submitActivationCode(e) {
    if (e) e.preventDefault();
    if (!currentAuthUser) {
      try { sessionStorage.setItem('mo_post_auth_open_billing_v1', 'code'); } catch (e) {}
      closeBillingModal();
      openOwnerAuthModal('signup', true);
      return;
    }
    const org = getActiveOrgSafe();
    const inp = document.getElementById('billingActivationCodeInput');
    const msgEl = document.getElementById('billingActivationCodeMsg');
    const code = (inp ? inp.value : '').trim();
    const en = isEn();

    if (!code || !org || !sbClient) {
      if (msgEl) {
        msgEl.textContent = en ? 'Enter a valid activation code.' : 'נא להזין קוד הפעלה תקין.';
        msgEl.className = 'text-xs font-extrabold text-rose-700 mt-1.5';
        msgEl.classList.remove('hidden');
      }
      return;
    }

    try {
      const { data, error } = await sbClient.rpc('redeem_activation_code', {
        p_org_id: org.id,
        p_code: code
      });
      if (error || !data || !data.ok) {
        const errKey = (data && data.error) || (error && error.message) || 'INVALID_CODE';
        const errMap = {
          INVALID_CODE: en ? 'Invalid or inactive activation code.' : 'קוד הפעלה שגוי או לא פעיל.',
          CODE_ALREADY_USED: en ? 'This activation code has already been used.' : 'קוד הפעלה זה כבר נוצל בעבר.',
          ORG_NOT_FOUND: en ? 'Workspace not found in cloud yet. Try syncing first.' : 'העסק עדיין לא סונכרן בענן — לחץ רענון ונסה שוב.'
        };
        if (msgEl) {
          msgEl.textContent = '❌ ' + (errMap[errKey] || errKey);
          msgEl.className = 'text-xs font-extrabold text-rose-700 mt-1.5';
          msgEl.classList.remove('hidden');
        }
        return;
      }

      if (inp) inp.value = '';
      if (window.TenantEngine && window.TenantEngine.pullActiveOrgFromCloud) {
        await window.TenantEngine.pullActiveOrgFromCloud(sbClient);
      }
      await loadChildDepartments();
      refreshUi();
      renderBillingModalContent();

      if (msgEl) {
        const pObj = PLANS[data.plan] || PLANS.business;
        msgEl.textContent = en
          ? `✅ Activated ${pObj.name_en} successfully!`
          : `✅ חבילת ${pObj.name_he} הופעלה בהצלחה!`;
        msgEl.className = 'text-xs font-extrabold text-emerald-700 mt-1.5';
        msgEl.classList.remove('hidden');
      }
    } catch (err) {
      if (msgEl) {
        msgEl.textContent = '❌ ' + (err.message || 'Error');
        msgEl.className = 'text-xs font-extrabold text-rose-700 mt-1.5';
        msgEl.classList.remove('hidden');
      }
    }
  }

  // ==================== UI RENDERERS (BANNER, MENU CARD, BILLING MODAL) ====================
  function setBillingCycle(cycle) {
    billingCycleUi = cycle === 'yearly' ? 'yearly' : 'monthly';
    renderBillingModalContent();
  }

  function openBillingModal(reasonMsg = '') {
    lastBlockedReason = String(reasonMsg || '');
    const modal = document.getElementById('billingModal');
    if (!modal) return;
    renderBillingModalContent();
    modal.classList.remove('hidden');
    loadChildDepartments().then(() => {
      if (!modal.classList.contains('hidden')) renderBillingModalContent();
    });
  }

  function closeBillingModal() {
    document.getElementById('billingModal')?.classList.add('hidden');
    lastBlockedReason = '';
  }

  function reRenderIfOpen() {
    const modal = document.getElementById('billingModal');
    if (modal && !modal.classList.contains('hidden')) {
      renderBillingModalContent();
    }
  }

  function renderBillingModalContent() {
    const st = getStatus();
    const en = isEn();

    const reasonBox = document.getElementById('billingReasonAlert');
    if (reasonBox) {
      if (lastBlockedReason) {
        reasonBox.textContent = '🔒 ' + lastBlockedReason;
        reasonBox.classList.remove('hidden');
      } else {
        reasonBox.classList.add('hidden');
      }
    }

    const curPlanEl = document.getElementById('billingCurrentPlanName');
    const curSubEl = document.getElementById('billingCurrentPlanSub');
    const usageGrid = document.getElementById('billingUsageMeters');
    if (curPlanEl) {
      curPlanEl.textContent = st.isBetaOpen
        ? (en ? 'Temporary Open Access (App Testing)' : 'גישה פתוחה זמנית (לבדיקת האפליקציה)')
        : (en ? st.plan.name_en : st.plan.name_he);
    }
    if (curSubEl) {
      if (st.isBetaOpen) {
        curSubEl.textContent = en
          ? '🧪 All plans & Premium tools are temporarily free while testing the app. Regular plan pricing will apply later.'
          : '🧪 כל החבילות ופיצ׳רי הפרימיום פתוחים כרגע בחינם באופן זמני לצורך בדיקת האפליקציה. בהמשך יחולו מחירי החבילות שלהלן.';
        curSubEl.className = 'text-xs font-extrabold text-indigo-800 mt-0.5';
      } else if (st.isOverQuota) {
        curSubEl.textContent = en
          ? '⚠️ Over plan limit — upgrade below to resume editing.'
          : '⚠️ חריגה ממכסת החבילה — שדרג חבילה למטה כדי להמשיך לערוך.';
        curSubEl.className = 'text-xs font-extrabold text-rose-700 mt-0.5';
      } else if (st.isFree) {
        curSubEl.textContent = en
          ? '✨ Active Free Plan (10 sites • 1-day schedule) — upgrade anytime to unlock more sites, team & pro tools'
          : '✨ חבילה חינמית פעילה (עד 10 אתרים • לו״ז ליום אחד) — שדרג בכל עת לפתיחת עוד אתרים, צוות וכלים מתקדמים';
        curSubEl.className = 'text-xs font-bold text-teal-800 mt-0.5';
      } else if (st.isTrial) {
        const endStr = st.endDateIso ? new Date(st.endDateIso).toLocaleDateString(en ? 'en-US' : 'he-IL') : '';
        curSubEl.textContent = en
          ? `🎁 30-Day Free Trial Active${endStr ? ' • Until ' + endStr : ''}`
          : `🎁 תקופת ניסיון 30 יום פעילה${endStr ? ' • עד ' + endStr : ''}`;
        curSubEl.className = 'text-xs font-bold text-indigo-700 mt-0.5';
      } else {
        const endStr = st.endDateIso ? new Date(st.endDateIso).toLocaleDateString(en ? 'en-US' : 'he-IL') : '';
        curSubEl.textContent = en
          ? `✅ Active Subscription${endStr ? ' • Valid until ' + endStr : ''}`
          : `✅ מנוי פעיל${endStr ? ' • בתוקף עד ' + endStr : ''}`;
        curSubEl.className = 'text-xs font-bold text-emerald-700 mt-0.5';
      }
    }

    if (usageGrid) {
      const meter = (label, cur, max) => {
        const isInf = !isFinite(max);
        const over = !isInf && cur > max;
        const pct = isInf ? 22 : Math.min(100, Math.round((cur / Math.max(1, max)) * 100));
        return `
          <div class="bg-white border ${over ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'} rounded-xl p-2">
            <div class="flex items-center justify-between text-[11px] font-extrabold">
              <span class="text-slate-600">${label}</span>
              <span class="${over ? 'text-rose-700' : 'text-slate-900'}">${cur} / ${isInf ? '∞' : max}</span>
            </div>
            <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
              <div class="h-full rounded-full ${over ? 'bg-rose-600' : 'bg-teal-600'}" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      };
      const schedMax = st.plan.maxScheduleDays;
      const schedLbl = formatScheduleLimitLabel(schedMax, en);
      const schedPct = !isFinite(schedMax) ? 100 : Math.min(100, Math.round((schedMax / 7) * 100));
      const schedMeter = `
        <div class="bg-white border border-slate-200 rounded-xl p-2">
          <div class="flex items-center justify-between text-[11px] font-extrabold gap-1">
            <span class="text-slate-600">${en ? 'Schedule' : 'טווח לו״ז'}</span>
            <span class="text-indigo-800 truncate">${escHtml(schedLbl)}</span>
          </div>
          <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5">
            <div class="h-full rounded-full bg-indigo-600" style="width:${Math.max(15, schedPct)}%"></div>
          </div>
        </div>
      `;
      usageGrid.innerHTML =
        meter(en ? 'Sites' : 'אתרים', st.usage.sitesCount, st.plan.maxSites) +
        meter(en ? 'Team' : 'צוות', st.usage.staffCount, st.plan.maxStaff) +
        meter(en ? 'Regions' : 'אזורים', st.usage.regionsCount, st.plan.maxRegions) +
        schedMeter;
    }

    const moBtn = document.getElementById('billingCycleMonthlyBtn');
    const yrBtn = document.getElementById('billingCycleYearlyBtn');
    if (moBtn && yrBtn) {
      moBtn.className = billingCycleUi === 'monthly'
        ? 'px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-extrabold shadow-xs transition'
        : 'px-3 py-1.5 rounded-lg text-slate-600 hover:bg-white text-xs font-extrabold transition';
      yrBtn.className = billingCycleUi === 'yearly'
        ? 'px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-extrabold shadow-xs transition'
        : 'px-3 py-1.5 rounded-lg text-slate-600 hover:bg-white text-xs font-extrabold transition';
    }

    const cardsEl = document.getElementById('billingPlanCardsGrid');
    if (cardsEl) {
      const tiers = [
        {
          plan: PLANS.starter,
          bullets_he: [
            '👤 משתמש אחד (בעל העסק)',
            '📍 עד 30 אתרים / מבנים • אזור 1',
            '📅 תכנון לו״ז עד 3 ימים קדימה',
            '🛠️ ניהול קריאות תחזוקה, תמונות וניווט'
          ],
          bullets_en: [
            '👤 1 Owner User (Solo)',
            '📍 Up to 30 Sites / Buildings • 1 Region',
            '📅 Schedule up to 3 days ahead',
            '🛠️ Work orders, photos & GPS nav'
          ]
        },
        {
          plan: PLANS.business,
          highlight: true,
          bullets_he: [
            '👥 עד 8 אנשי שטח וצוות + פורטל אחראי/ות מבנה',
            '📍 עד 100 אתרים / מבנים • עד 5 אזורים',
            '📅 תכנון לו״ז עד שבוע קדימה (7 ימים)',
            '🎨 מיתוג אישי, כרטיסי וואטסאפ, סבב יומי, מפה, סורק דוחות ו-CSV'
          ],
          bullets_en: [
            '👥 Up to 8 Field Techs + Site Contact Portal',
            '📍 Up to 100 Sites / Buildings • 5 Regions',
            '📅 Schedule up to 7 days ahead (1 week)',
            '🎨 Custom Branding, WhatsApp Cards, Daily Route, Map, Scanner & CSV'
          ]
        },
        {
          plan: PLANS.enterprise,
          bullets_he: [
            '♾️ ללא הגבלת אתרים, מבנים, אנשי שטח ואזורים',
            '📅 תכנון לו״ז ללא הגבלת ימים קדימה',
            '🗺️ מפת שליטה ארצית מלאה ומנהלי אזורים',
            '👷 העוזר האישי בוריס (פקודות קול וטקסט בשטח — שם מותאם אישית)',
            '⚡ כל כלי הפרו, גיבויים ומיתוג מלא ללא תקרה'
          ],
          bullets_en: [
            '♾️ Unlimited Sites, Buildings, Techs & Regions',
            '📅 Unlimited schedule horizon (plan weeks & months ahead)',
            '🗺️ Full Multi-Region Command Map & Area Managers',
            '👷 Boris Field Assistant (Voice & text field commands — custom name)',
            '⚡ All Pro Tools, Backups & Custom Branding with zero caps'
          ]
        }
      ];

      const inPlayApp = isRunningInPlayTwa();
      const hasLivePlayPrices = inPlayApp && Object.keys(playSkuDetailsMap).length > 0;
      const betaBannerHtml = st.isBetaOpen
        ? `
          <div class="md:col-span-3 bg-gradient-to-l from-indigo-700 via-teal-700 to-emerald-700 text-white rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <span class="text-base">🧪</span>
              <span>${en ? 'Temporary Free Testing Access — All Plans Unlocked' : 'גרסת בדיקה והרצה — כל החבילות פתוחות כרגע בחינם באופן זמני'}</span>
            </div>
            <span class="text-[11px] font-bold bg-black/20 px-2.5 py-1 rounded-xl">
              ${en ? 'For app testing • Temporary access' : 'לצורך בדיקת האפליקציה • זמני בלבד'}
            </span>
          </div>
        `
        : '';

      const promoBannerHtml = betaBannerHtml + ((LAUNCH_PROMO.enabled && !hasLivePlayPrices && !st.isBetaOpen)
        ? `
          <div class="md:col-span-3 bg-gradient-to-l from-rose-600 via-orange-500 to-amber-500 text-white rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <span class="text-base">🔥</span>
              <span>${escHtml(en ? LAUNCH_PROMO.badge_en : LAUNCH_PROMO.badge_he)}</span>
            </div>
            <span class="text-[11px] font-bold bg-black/20 px-2.5 py-1 rounded-xl">
              ${en ? 'Half-price introductory rates on all paid plans' : 'חצי מחיר על כל המנויים לרגל ההשקה'}
            </span>
          </div>
        `
        : '');

      const billingCfgNow = getBillingConfig();
      const currentPlanRank = st.isPaid ? (PLAN_RANK[st.planId] || 0) : 0;
      const cardsHtml = tiers.map(({ plan, highlight, bullets_he, bullets_en }) => {
        const isCurrent = st.isPaid && st.planId === plan.id;
        const isLowerTier = st.isPaid && (PLAN_RANK[plan.id] || 0) < currentPlanRank;
        const isBtnDisabled = st.isBetaOpen || isCurrent || isLowerTier;
        const pr = getPlanPricing(plan, billingCycleUi, en);
        const skuKey = `${plan.id}_${billingCycleUi}`;
        const playItem = inPlayApp && billingCfgNow.GOOGLE_PLAY_SKUS[skuKey]
          ? playSkuDetailsMap[billingCfgNow.GOOGLE_PLAY_SKUS[skuKey]]
          : null;
        const livePlayPriceStr = (playItem && playItem.price) ? formatPlayStorePrice(playItem.price) : '';
        const billedNote = livePlayPriceStr
          ? (billingCycleUi === 'yearly'
              ? (en ? 'Billed yearly via Google Play • Cancel anytime' : 'חיוב שנתי דרך Google Play • ביטול בכל עת')
              : (en ? 'Billed monthly via Google Play • Cancel anytime' : 'חיוב חודשי דרך Google Play • ביטול בכל עת'))
          : (billingCycleUi === 'yearly'
              ? (pr.isPromo
                  ? (en
                      ? `Billed ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}/yr <span class="line-through text-slate-400">${pr.curSym}${formatMoneyNumber(pr.billedRegular)}</span> (2 months free)`
                      : `בחיוב שנתי ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)} <span class="line-through text-slate-400">${pr.curSym}${formatMoneyNumber(pr.billedRegular)}</span> (חודשיים חינם)`)
                  : (en
                      ? `Billed ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}/year (2 months free)`
                      : `בחיוב שנתי ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)} (חודשיים חינם)`))
              : (en ? 'Billed monthly • Cancel anytime' : 'חיוב חודשי • ביטול בכל עת'));
        const bullets = en ? bullets_en : bullets_he;

        const priceBlockHtml = livePlayPriceStr
          ? `
            <div class="flex items-baseline gap-1 mt-0.5">
              <span class="text-2xl font-extrabold text-slate-950">${escHtml(livePlayPriceStr)}</span>
              <span class="text-xs font-bold text-slate-500">${billingCycleUi === 'yearly' ? (en ? '/ year' : 'לשנה') : (en ? '/ month' : 'לחודש')}</span>
            </div>
          `
          : pr.isPromo
          ? `
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-extrabold text-slate-400 line-through decoration-rose-500 decoration-2">${pr.curSym}${formatMoneyNumber(pr.displayRegular)}</span>
              <span class="text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5 rounded-full">-${LAUNCH_PROMO.discountPct}% ${en ? 'Launch' : 'השקה'}</span>
            </div>
            <div class="flex items-baseline gap-1 mt-0.5">
              <span class="text-2xl font-extrabold text-slate-950">${pr.curSym}${formatMoneyNumber(pr.displayCurrent)}</span>
              <span class="text-xs font-bold text-slate-500">${en ? '/ month' : 'לחודש'}</span>
            </div>
          `
          : `
            <div class="flex items-baseline gap-1">
              <span class="text-2xl font-extrabold text-slate-950">${pr.curSym}${formatMoneyNumber(pr.displayCurrent)}</span>
              <span class="text-xs font-bold text-slate-500">${en ? '/ month' : 'לחודש'}</span>
            </div>
          `;

        const cardBorderCls = isCurrent
          ? 'border-emerald-500 bg-emerald-50/35 shadow-sm'
          : (isLowerTier
              ? 'border-slate-200 bg-slate-50/80 opacity-85'
              : (highlight ? 'border-teal-600 bg-teal-50/40 shadow-sm' : 'border-slate-200 bg-white'));
        const btnCls = st.isBetaOpen
          ? 'bg-indigo-100 text-indigo-900 border border-indigo-200 cursor-default'
          : (isCurrent
              ? 'bg-emerald-100 text-emerald-800 cursor-default'
              : (isLowerTier
                  ? 'bg-slate-200/80 text-slate-600 cursor-default'
                  : (highlight ? 'bg-teal-700 hover:bg-teal-800 text-white shadow-sm' : 'bg-slate-900 hover:bg-slate-800 text-white')));
        const trialDaysNum = billingCfgNow.TRIAL_DAYS || 30;
        const showTrialCta = !st.isPaid && !isCurrent && !isLowerTier;
        const btnLabel = st.isBetaOpen
          ? (en ? '✓ Free Temporarily (Testing)' : '✓ פתוח בחינם זמנית (לבדיקה)')
          : (isCurrent
              ? (en ? '✓ Current Plan' : '✓ החבילה הפעילה שלך')
              : (isLowerTier
                  ? (en ? '✓ Included in Your Plan' : '✓ כלול בחבילה הפעילה שלך')
                  : (showTrialCta
                      ? (en ? `Start ${trialDaysNum}-Day Free Trial` : `התחל ${trialDaysNum} יום ניסיון חינם`)
                      : (en ? `Upgrade to ${plan.name_en}` : `שדרג לחבילת ${plan.name_he}`))));

        return `
          <div class="rounded-2xl p-3.5 border-2 flex flex-col justify-between gap-3 ${cardBorderCls}">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-sm font-extrabold text-slate-900">${escHtml(en ? plan.name_en : plan.name_he)}</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white" style="background:${plan.color};">${escHtml(en ? plan.badge_en : plan.badge_he)}</span>
              </div>
              <div>
                ${priceBlockHtml}
                <div class="text-[10px] font-semibold text-slate-500 mt-0.5">${billedNote}</div>
              </div>
              <ul class="space-y-1 text-[11px] font-semibold text-slate-700 pt-1">
                ${bullets.map((b) => `<li>${b}</li>`).join('')}
              </ul>
            </div>
            <button type="button" onclick="BillingEngine.startPlanCheckout('${plan.id}')" ${isBtnDisabled ? 'disabled' : ''} class="w-full py-2.5 rounded-xl text-xs font-extrabold transition ${btnCls}">
              ${btnLabel}
            </button>
          </div>
        `;
      }).join('');

      cardsEl.innerHTML = promoBannerHtml + cardsHtml;
    }

    // Always keep legacy multi-department section hidden (removed per single-company model)
    document.getElementById('billingEnterpriseDeptsSection')?.classList.add('hidden');
    applyPlayStoreComplianceUi();
    if (window.BorisAssistant && window.BorisAssistant.refreshUi) window.BorisAssistant.refreshUi();
  }

  function applyPlayStoreComplianceUi() {
    const inPlay = isRunningInPlayTwa();
    const en = isEn();
    // Google Play Payments Policy: hide external web pricing links, activation code input & web install button inside Play Store app
    document.querySelectorAll('[data-web-only-billing]').forEach((el) => {
      el.classList.toggle('hidden', inPlay);
    });
    document.getElementById('billingPlayRestoreBox')?.classList.toggle('hidden', !inPlay);
    if (inPlay) {
      document.getElementById('menuInstallAppBtn')?.classList.add('hidden');
    }
    const footerTxt = document.getElementById('billingModalFooterPolicyText');
    if (footerTxt) {
      footerTxt.textContent = inPlay
        ? (en
            ? 'Billed securely via Google Play • Manage or cancel anytime in Google Play Subscriptions'
            : 'התשלום והחידוש האוטומטי מנוהלים במאובטח דרך Google Play • ביטול בכל עת בהגדרות Google Play')
        : (en
            ? '30-day free trial • Cancel anytime with zero fees • Secure checkout'
            : '30 יום ניסיון חינם • ביטול בכל עת ללא קנסות • תשלום מאובטח');
    }
  }

  function dismissCheckoutSuccessBanner() {
    checkoutSuccessBannerMsg = '';
    renderTopBanner();
  }

  function renderTopBanner() {
    const el = document.getElementById('billingStatusBanner');
    if (!el) return;
    const org = getActiveOrgSafe();
    if (!org) {
      el.classList.add('hidden');
      return;
    }
    const st = getStatus();
    const en = isEn();
    const mgr = isManagerRoleActive();

    if (checkoutSuccessBannerMsg) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-emerald-700 text-white rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-md border border-emerald-400/50">
          <div class="text-xs font-extrabold leading-snug">🎉 ${escHtml(checkoutSuccessBannerMsg)}</div>
          <button type="button" onclick="BillingEngine.dismissCheckoutSuccessBanner()" class="shrink-0 bg-white/20 hover:bg-white/30 text-white text-xs font-extrabold px-2.5 py-1 rounded-xl transition">✕</button>
        </div>
      `;
      return;
    }

    if (st.isBetaOpen) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-gradient-to-l from-indigo-50 via-white to-teal-50 border border-indigo-200 rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-2xs">
          <div class="text-[11px] sm:text-xs font-bold text-indigo-950 flex items-center gap-1.5 min-w-0">
            <span class="shrink-0">🧪</span>
            <span class="leading-snug">${en
              ? '<b>App Testing Access</b> — All plans &amp; features are temporarily unlocked for free'
              : '<b>גרסת בדיקה והרצה</b> — כל החבילות והפיצ׳רים פתוחים כרגע בחינם באופן זמני'}</span>
          </div>
          <button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-xl shadow-xs transition">
            ${en ? 'Plans' : 'חבילות'}
          </button>
        </div>
      `;
      return;
    }

    if (st.isOverQuota) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-amber-600 text-white rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-md">
          <div class="text-xs leading-snug">
            <strong class="block font-extrabold">⚠️ ${en ? 'Plan Limit Reached — Read-Only Mode' : 'הגעת למכסת החבילה — מצב צפייה בלבד'}</strong>
            <span class="text-amber-50">${escHtml(st.overQuotaReasons.join(' • '))}</span>
          </div>
          ${mgr ? `<button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-white text-amber-900 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-sm transition">👑 ${en ? 'Upgrade Plan' : 'שדרג חבילה'}</button>` : ''}
        </div>
      `;
      return;
    }

    if (st.isFree && mgr) {
      const nearLimit = st.usage.sitesCount >= 8;
      const guest = isGuestActive();
      el.classList.remove('hidden');
      if (guest) {
        el.innerHTML = `
          <div class="bg-gradient-to-l ${nearLimit ? 'from-amber-50 via-orange-50 to-amber-50 border-amber-300' : 'from-sky-50/90 via-white to-amber-50/80 border-sky-200'} border rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
            <div class="text-[11px] sm:text-xs font-bold text-slate-800 flex items-center gap-1.5 min-w-0">
              <span class="shrink-0">💾</span>
              <span class="truncate">${en
                ? `<b>Free Local Mode</b> (this device only) • ${st.usage.sitesCount}/10 sites • 1-day schedule`
                : `<b>חינמי ללא הרשמה</b> (שמור במכשיר זה בלבד) • ${st.usage.sitesCount}/10 אתרים • לו״ז ליום 1`}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" onclick="BillingEngine.openBillingModal(I18n.isEn() ? 'Cloud Sync & automatic multi-device backup start from the Basic plan ($6/mo).' : 'סנכרון ענן וגיבוי אוטומטי בין מכשירים נפתחים החל מחבילת בסיס (25 ₪ לחודש).')" class="bg-white hover:bg-sky-50 border border-sky-300 text-sky-900 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">
                ☁️ ${en ? 'Cloud Sync (Paid)' : 'סנכרון ענן (מנוי)'}
              </button>
              <button type="button" onclick="BillingEngine.openBillingModal()" class="bg-gradient-to-l from-amber-400 to-amber-300 hover:brightness-95 active:scale-95 text-slate-950 text-[11px] font-extrabold px-3 py-1.5 rounded-xl shadow-xs transition">
                👑 ${en ? 'Upgrade (50% OFF)' : 'שדרג (50% הנחה)'}
              </button>
            </div>
          </div>
        `;
      } else {
        el.innerHTML = `
          <div class="bg-gradient-to-l ${nearLimit ? 'from-amber-50 via-orange-50 to-amber-50 border-amber-300' : 'from-teal-50/90 via-white to-amber-50/80 border-teal-200'} border rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
            <div class="text-[11px] sm:text-xs font-bold text-slate-800 flex items-center gap-1.5 min-w-0">
              <span class="shrink-0">💾</span>
              <span class="truncate">${en
                ? `<b>Free Plan</b> (saved on device) • ${st.usage.sitesCount}/10 sites • 1-day schedule — upgrade for Cloud Sync &amp; teams`
                : `<b>גרסה חינמית</b> (שמור במכשיר בלבד) • ${st.usage.sitesCount}/10 אתרים • לו״ז ליום 1 — שדרג לסנכרון ענן וצוות`}</span>
            </div>
            <button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-gradient-to-l from-amber-400 to-amber-300 hover:brightness-95 active:scale-95 text-slate-950 text-[11px] font-extrabold px-3 py-1.5 rounded-xl shadow-xs transition">
              👑 ${en ? 'Upgrade (50% OFF)' : 'שדרג חבילה (50% הנחה)'}
            </button>
          </div>
        `;
      }
      return;
    }

    if (st.planId === 'starter' && mgr) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-slate-100/90 border border-slate-200 rounded-2xl px-3.5 py-1.5 flex items-center justify-between gap-2">
          <div class="text-[11px] sm:text-xs font-semibold text-slate-700 flex items-center gap-1.5 min-w-0">
            <span>⚡</span>
            <span class="truncate">${en
              ? `Basic Plan (${st.usage.sitesCount}/30 sites • 3-day schedule) — upgrade for team, routes &amp; branded cards`
              : `חבילת בסיס (${st.usage.sitesCount}/30 אתרים • לו״ז 3 ימים) — שדרג לעסקים לצוות, מסלול יומי ומיתוג`}</span>
          </div>
          <button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-white hover:bg-slate-50 text-teal-900 border border-teal-300 text-[11px] font-extrabold px-2.5 py-1 rounded-xl transition">
            👑 ${en ? 'Upgrade' : 'שדרוג'}
          </button>
        </div>
      `;
      return;
    }

    el.classList.add('hidden');
  }

  function renderOwnerAccountBadges() {
    const en = isEn();
    const menuAccLbl = document.getElementById('menuOwnerAccountLabel');
    const menuAccBadge = document.getElementById('menuOwnerAccountBadge');
    if (menuAccLbl && menuAccBadge) {
      if (currentAuthUser) {
        menuAccLbl.textContent = currentAuthUser.email || (en ? 'Cloud Account' : 'חשבון ענן');
        menuAccBadge.textContent = en ? 'Synced ✓' : 'מסונכרן ✓';
        menuAccBadge.className = 'shrink-0 bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full';
      } else {
        menuAccLbl.textContent = isGuestActive()
          ? (en ? 'Sign In to Existing Account' : 'התחבר לחשבון קיים / שדרג לענן')
          : (en ? 'Cloud Account' : 'חשבון ענן');
        menuAccBadge.textContent = en ? 'Sign In' : 'התחבר';
        menuAccBadge.className = 'shrink-0 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded-full';
      }
    }

    const emailText = (currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
    const setupEmailEl = document.getElementById('setupSignedInEmail');
    if (setupEmailEl) setupEmailEl.textContent = emailText;
    if (window.TenantEngine && window.TenantEngine.updateGateEmailVisibility) {
      window.TenantEngine.updateGateEmailVisibility();
    } else {
      const gateEmailEl = document.getElementById('gateSignedInEmail');
      if (gateEmailEl) gateEmailEl.textContent = emailText;
    }

    const menuPlanBadge = document.getElementById('menuBillingPlanBadge');
    if (menuPlanBadge) {
      const st = getStatus();
      if (st.isBetaOpen) {
        menuPlanBadge.textContent = en ? '🧪 Beta • Free' : '🧪 בדיקה • פתוח';
        menuPlanBadge.className = 'shrink-0 bg-indigo-600 text-white text-[9.5px] px-1.5 py-0.5 rounded-full';
      } else if (st.isOverQuota) {
        menuPlanBadge.textContent = en ? 'Limit' : 'חריגה';
        menuPlanBadge.className = 'shrink-0 bg-rose-600 text-white text-[10px] px-1.5 py-0.5 rounded-full';
      } else if (st.isFree) {
        menuPlanBadge.textContent = en ? 'Free • Upgrade' : 'חינם • שדרג';
        menuPlanBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.5 rounded-full';
      } else {
        menuPlanBadge.textContent = en ? st.plan.badge_en : st.plan.badge_he;
        menuPlanBadge.className = 'shrink-0 bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 rounded-full';
      }
    }
  }

  function isSoloPlan() {
    const st = getStatus();
    return st.planId === 'free' || st.planId === 'starter';
  }

  function hasFeature(featureKey) {
    const st = getStatus();
    return Boolean(st.plan && st.plan.features && st.plan.features[featureKey]);
  }

  function getBetaBorisDailyLimit() {
    const st = getStatus();
    if (!st.isBetaOpen) return Infinity;
    const lim = Number(BETA_OPEN_ACCESS.borisDailyLimit);
    return (isFinite(lim) && lim > 0) ? lim : Infinity;
  }

  function syncAppVersionLabels() {
    const ver = (window.MULTIORDER_CONFIG && window.MULTIORDER_CONFIG.APP_VERSION) || '1.4.0';
    document.querySelectorAll('[data-app-version]').forEach((el) => {
      el.textContent = ver;
    });
  }

  function renderEnterpriseMenuQuickSwitcher() {
    document.getElementById('menuEnterpriseDeptsQuickBox')?.classList.add('hidden');
  }

  function applyPlanUiAdaptation() {
    syncAppVersionLabels();
    const st = getStatus();
    const solo = (st.planId === 'free' || st.planId === 'starter');
    const en = isEn();
    const allowRoute = hasFeature('daily_route');
    const allowSched = hasFeature('upcoming_schedule');
    const allowScanner = hasFeature('report_scanner');
    const allowBranding = hasFeature('branding');
    const allowCards = hasFeature('completion_cards');
    const allowMap = hasFeature('national_map');
    const allowCsv = hasFeature('csv_export');
    const isMgr = isManagerRoleActive();
    const isTeacher = (typeof editMode !== 'undefined' && editMode === 'teacher');

    // 1. Header subtitle: hide multi-region counter on Starter
    document.getElementById('headerRegionCountWrap')?.classList.toggle('hidden', solo);

    // 2. Login Gate: hide Worker/Requester tabs on Starter & auto-select Manager
    const gateRoles = document.getElementById('gateRoleSelectorWrap');
    if (gateRoles) {
      gateRoles.classList.toggle('hidden', solo);
      if (solo && typeof selectGateRole === 'function' && typeof selectedGateRole !== 'undefined' && selectedGateRole !== 'manager') {
        selectGateRole('manager');
      }
      if (solo) {
        const hint = document.getElementById('gateRoleHint');
        if (hint) {
          hint.textContent = st.isFree
            ? (en ? 'Free Plan — enter your PIN to access your workspace' : 'חבילה חינמית — הזן קוד כניסה לניהול הקריאות והאתרים שלך')
            : (en ? 'Basic Solo Plan — enter your PIN to access your workspace' : 'חבילת בסיס (עצמאי) — הזן קוד כניסה לניהול הקריאות והאתרים שלך');
        }
      }
    }

    // 3. Main Navigation Bar (Manager mode)
    const mainNav = document.getElementById('mainRoleNav');
    const tabLead = document.getElementById('tab-lead');
    const tabTechLbl = document.getElementById('tabTechLabel');
    const tabAdminLbl = document.getElementById('tabAdminLabel');
    if (isMgr && mainNav && !isTeacher) {
      if (solo) {
        mainNav.classList.remove('grid-cols-3');
        mainNav.classList.add('grid-cols-2');
        if (tabLead) tabLead.classList.add('hidden');
        const tasksLbl = (window.TenantEngine && window.TenantEngine.label) ? window.TenantEngine.label('tasks', en ? 'Tasks' : 'משימות') : (en ? 'Tasks' : 'משימות');
        if (tabTechLbl) tabTechLbl.textContent = en ? `My ${tasksLbl}` : `ה${tasksLbl} שלי`;
        if (tabAdminLbl) tabAdminLbl.textContent = en ? 'Summary' : 'סיכום';
        if (typeof currentRole !== 'undefined' && currentRole === 'lead' && typeof switchRole === 'function') {
          switchRole('tech', true);
        }
      } else {
        if (tabLead) tabLead.classList.remove('hidden');
        mainNav.classList.remove('grid-cols-2');
        mainNav.classList.add('grid-cols-3');
        if (tabAdminLbl) tabAdminLbl.textContent = en ? 'Overview' : 'תמונת מצב';
      }
    }

    // 4. View 1 (Tech / Solo Main Screen): hide team & region filters on Starter, show solo quick-add bar
    document.getElementById('techFilterSelectorsGrid')?.classList.toggle('hidden', solo);
    document.getElementById('soloStarterQuickActionsBar')?.classList.toggle('hidden', !solo || !isMgr);
    const homeBarTech = document.getElementById('homeRegionBarTech');
    if (homeBarTech && solo) homeBarTech.innerHTML = '';

    // 5. View 3 (Admin / Summary): hide multi-region, CSV & national map on Starter
    document.getElementById('admRegionCountWrap')?.classList.toggle('hidden', solo);
    document.getElementById('admRegionsManagersBtn')?.classList.toggle('hidden', solo);
    document.getElementById('admExportCsvBtn')?.classList.toggle('hidden', !allowCsv);
    document.getElementById('adminRegionBarsCard')?.classList.toggle('hidden', solo);
    document.getElementById('adminNationalMapCard')?.classList.toggle('hidden', !allowMap);

    // 6. Bottom Quick Bar: swap Daily Route for quick "+ New Task" on Starter
    document.getElementById('bottomRouteBtn')?.classList.toggle('hidden', !allowRoute);
    document.getElementById('bottomSoloNewTaskBtn')?.classList.toggle('hidden', allowRoute);

    // 7. App Menu: keep solo controls clean, and display subtle PRO badges on upgradeable tools so Free/Basic users clearly see paid value
    document.getElementById('menuSwitchRoleBtn')?.classList.toggle('hidden', solo);
    if (!isTeacher) {
      document.getElementById('menuHomeRegionWrapper')?.classList.toggle('hidden', solo);
      const routeBtn = document.getElementById('menuDailyRouteBtn');
      const routeBadge = document.getElementById('menuDailyRouteBadge');
      if (routeBtn) routeBtn.classList.remove('hidden');
      if (routeBadge && !allowRoute) {
        routeBadge.textContent = '👑 PRO';
        routeBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
      }
    }
    document.getElementById('menuUpcomingScheduleBtn')?.classList.toggle('hidden', !allowSched);

    const scanBtn = document.getElementById('menuScannerBtn');
    const scanBadge = document.getElementById('menuScannerProBadge');
    if (scanBtn) scanBtn.classList.remove('hidden');
    if (scanBadge) {
      scanBadge.textContent = allowScanner ? (en ? '▶' : '◀') : '👑 PRO';
      scanBadge.className = allowScanner
        ? 'shrink-0 text-sky-500 text-[10px]'
        : 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
    }

    const brandBtn = document.getElementById('menuBrandingBtn');
    const brandBadge = document.getElementById('menuBrandingInviteBadge');
    if (brandBtn) brandBtn.classList.remove('hidden');
    if (brandBadge) {
      if (!allowBranding) {
        brandBadge.textContent = '👑 PRO';
        brandBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
      } else {
        brandBadge.textContent = (window.TenantEngine && window.TenantEngine.getInviteCode && window.TenantEngine.getInviteCode()) || 'MO';
        brandBadge.className = 'shrink-0 bg-teal-700 text-white text-[9px] px-1.5 py-0.5 rounded-full';
      }
    }

    const sitesLblForDir = (window.TenantEngine && window.TenantEngine.label) ? window.TenantEngine.label('sites', en ? 'Sites' : 'יעדים') : (en ? 'Sites' : 'יעדים');
    const menuDirText = solo
      ? (en ? `Manage ${sitesLblForDir}` : `ניהול ${sitesLblForDir}`)
      : (en ? `Crew & ${sitesLblForDir}` : `אזורים ו${sitesLblForDir}`);
    const leadDirText = solo
      ? (en ? `Manage ${sitesLblForDir}` : `ניהול ${sitesLblForDir}`)
      : (en ? `Regions, Crew & ${sitesLblForDir}` : `ניהול אזורים, צוות ו${sitesLblForDir}`);
    const menuDirEl = document.getElementById('menuDirectoryBtnLabel');
    if (menuDirEl) menuDirEl.textContent = menuDirText;
    const leadDirEl = document.getElementById('leadDirectoryBtnLabel');
    if (leadDirEl) leadDirEl.textContent = leadDirText;

    // 8. Directory Modal: hide Regions/Managers/Staff tabs on Starter
    document.getElementById('dirTabsGrid')?.classList.toggle('hidden', solo);
    const dirTitle = document.getElementById('dirModalTitle');
    if (dirTitle) {
      const sitesLbl = (window.TenantEngine && window.TenantEngine.label) ? window.TenantEngine.label('sites', en ? 'Sites' : 'יעדים') : (en ? 'Sites' : 'יעדים');
      dirTitle.textContent = solo
        ? (en ? `Manage ${sitesLbl}` : `ניהול ${sitesLbl}`)
        : (en ? `Regions, Crew & ${sitesLbl}` : `הגדרות אזורים, צוות ו${sitesLbl}`);
    }

    // 9. Change PIN Modal: hide Worker & Requester PIN tabs on Starter
    document.getElementById('cpTargetSection')?.classList.toggle('hidden', solo);

    // 10. New Ticket Modal: hide Region & Team Assignee on Starter
    const ntRegionWrap = document.getElementById('ntRegionWrap');
    const ntRegionTownGrid = document.getElementById('ntRegionTownGrid');
    if (ntRegionWrap) ntRegionWrap.classList.toggle('hidden', solo);
    if (ntRegionTownGrid) {
      ntRegionTownGrid.classList.toggle('grid-cols-2', !solo);
      ntRegionTownGrid.classList.toggle('grid-cols-1', solo);
    }
    if (solo) {
      document.getElementById('ntAssignedWrapper')?.classList.add('hidden');
    }

    // 11. Work Modal: hide Region badge, Team Assignee, and Branded Card button on Starter
    document.getElementById('wmRegionBadge')?.classList.toggle('hidden', solo);
    if (solo) {
      document.getElementById('wmAssignedSection')?.classList.add('hidden');
    }
    document.getElementById('wmBrandedCardBtn')?.classList.toggle('hidden', !allowCards);
    const wmShareGrid = document.getElementById('wmShareActionsGrid');
    if (wmShareGrid) {
      wmShareGrid.classList.toggle('sm:grid-cols-2', allowCards);
    }

    // 12. Enterprise Quick Department Switcher in Menu
    renderEnterpriseMenuQuickSwitcher();

    // 12b. Cloud Sync & Multi-Region Plan Clarity Across Modals (Free vs Paid)
    const allowCloud = hasFeature('cloud_sync') && !isGuestActive();
    const allowMultiRegions = !solo;

    // Menu -> Cloud Status badge
    const menuCloudBadge = document.getElementById('menuCloudStatusBadge');
    if (menuCloudBadge) {
      if (!allowCloud) {
        menuCloudBadge.textContent = en ? '👑 Paid' : '👑 מנוי';
        menuCloudBadge.className = 'shrink-0 bg-amber-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full';
      } else {
        menuCloudBadge.textContent = en ? '▶' : '◀';
        menuCloudBadge.className = 'shrink-0 text-slate-400 text-[10px]';
      }
    }

    // Directory Modal (Sites) -> Subtitle, Multi-Region Pro Hint & Bottom Cloud Sync Clarity
    const dirSub = document.getElementById('dirModalSubtitle');
    if (dirSub) {
      dirSub.textContent = allowCloud
        ? (en ? 'All changes save and sync live to the cloud' : 'כל שינוי נשמר ומסתנכרן אונליין לענן')
        : (en ? '💾 Saved locally on this device • Cloud sync requires a paid plan' : '💾 נשמר מקומית במכשיר זה • ☁️ סנכרון לענן זמין למנויים');
    }
    const dirDoneBtn = document.getElementById('dirModalDoneBtn');
    if (dirDoneBtn) {
      dirDoneBtn.textContent = allowCloud
        ? (en ? 'Done & Sync to Cloud' : 'סיום וסנכרון לענן')
        : (en ? 'Done & Save on Device' : 'סיום ושמירה במכשיר');
    }
    document.getElementById('dirModalCloudUpgradeBtn')?.classList.toggle('hidden', allowCloud);
    document.getElementById('dirRegionProHint')?.classList.toggle('hidden', allowMultiRegions);
    document.getElementById('bulkRegionProHint')?.classList.toggle('hidden', allowMultiRegions);
    document.getElementById('amRegionProHint')?.classList.toggle('hidden', allowMultiRegions);

    // WhatsApp Hub -> Direct Save button & warning
    const waDirectBtn = document.getElementById('waDirectSaveBtn');
    if (waDirectBtn) {
      waDirectBtn.textContent = allowCloud
        ? (en ? '⚡ Quick Save to Cloud' : '⚡ שמור ישירות לענן')
        : (en ? '⚡ Quick Save on Device' : '⚡ שמור ישירות במכשיר');
    }
    const waDirectWarn = document.getElementById('waDirectSaveWarn');
    if (waDirectWarn) {
      waDirectWarn.textContent = allowCloud
        ? (en ? '⚠️ Please review detected fields above before saving directly to cloud.' : '⚠️ לפני שמירה ישירה לענן, ודא בכרטיס הזיהוי למעלה שכל הפרטים תקינים (מומלץ להשתמש ב״עריכה ואישור״).')
        : (en ? '⚠️ Please review detected fields above before quick-saving.' : '⚠️ לפני שמירה מהירה, ודא בכרטיס הזיהוי למעלה שכל הפרטים תקינים (מומלץ להשתמש ב״עריכה ואישור״).');
    }

    // Upcoming Schedule Modal -> Subtitle & Submit button
    const usSub = document.getElementById('usHeaderSub');
    if (usSub) {
      usSub.textContent = allowCloud
        ? (en ? 'Upcoming jobs & stops • Live cloud sync' : 'תכנון לימים הקרובים • מסתנכרן בזמן אמת לענן')
        : (en ? 'Saved on this device • Cloud sync unlocks on paid plans 👑' : 'שמור במכשיר זה • ☁️ סנכרון ענן נפתח למנויים');
    }
    const usSubmit = document.getElementById('usSubmitBtn');
    if (usSubmit && (typeof editingScheduleItemId === 'undefined' || !editingScheduleItemId)) {
      if (usSubmit.textContent.includes('סנכרן') || usSubmit.textContent.includes('במכשיר') || usSubmit.textContent.includes('Schedule')) {
        usSubmit.textContent = allowCloud
          ? (en ? '✅ Save to Schedule & Sync' : '✅ שמור בלו״ז וסנכרן לענן')
          : (en ? '✅ Save to Schedule (On Device)' : '✅ שמור בלו״ז (במכשיר)');
      }
    }

    // Backup & Restore Modal -> Cloud vs Device wording
    const brSub = document.getElementById('brModalSubtitle');
    if (brSub) {
      brSub.textContent = allowCloud
        ? (en ? 'Full JSON export/import • Deleted items trash • Cloud Time Machine' : 'גיבוי ושחזור מלא JSON • סל מחזור למחיקות • מכונת זמן בענן')
        : (en ? 'Full JSON export/import • Local Trash & Time Machine (Cloud backup on paid plans 👑)' : 'גיבוי ושחזור מלא JSON • סל מחזור ומכונת זמן במכשיר (גיבוי ענן למנויים 👑)');
    }
    const brTrashDesc = document.getElementById('brTrashDesc');
    if (brTrashDesc) {
      brTrashDesc.textContent = allowCloud
        ? (en ? 'Deleted items are kept safely here (last 50 in cloud & device) and can be restored in one tap.' : 'כל משימה שנמחקת נשמרת כאן אוטומטית (עד 50 אחרונות בענן ובמכשיר) וניתנת לשחזור מלא בלחיצת כפתור — גם אחרי שעברו 5 שניות.')
        : (en ? 'Deleted items are kept locally on this device (last 50) and can be restored anytime. Upgrade for cloud backup.' : 'כל משימה שנמחקת נשמרת כאן אוטומטית במכשיר (עד 50 אחרונות) וניתנת לשחזור בלחיצת כפתור. לגיבוי אוטומטי בענן נדרש מנוי.');
    }
    const brCpTitle = document.getElementById('brCheckpointTitle');
    if (brCpTitle) {
      brCpTitle.textContent = allowCloud
        ? (en ? '📸 Create a Pinned Restore Point Now (Cloud-Saved):' : '📸 יצירת נקודת שחזור נעוצה עכשיו (נשמרת גם בענן):')
        : (en ? '📸 Create a Pinned Restore Point Now (Saved on Device):' : '📸 יצירת נקודת שחזור נעוצה עכשיו (נשמרת במכשיר):');
    }
    const brTimeDesc = document.getElementById('brTimelineDesc');
    if (brTimeDesc) {
      brTimeDesc.textContent = allowCloud
        ? (en ? 'Every list edit saves an automatic rollback point (up to 20 versions in cloud & device). Your highest-count snapshot is always protected.' : 'כל שינוי ברשימת היעדים שומר אוטומטית נקודת חזרה לאחור (עד 20 גרסאות בענן ובמכשיר). הנקודה עם המספר הגבוה ביותר נשמרת מוגנת תמיד.')
        : (en ? 'Every list edit saves an automatic rollback point on this device (up to 20 versions). Upgrade for cloud sync & backup.' : 'כל שינוי ברשימת האתרים שומר אוטומטית נקודת חזרה לאחור במכשיר (עד 20 גרסאות). לגיבוי ענן אוטומטי נדרש מנוי.');
    }

    // 13. Guest Free Mode Menu Polish (clear Sign-In / Cloud Backup CTA, hide PINs)
    const guest = isGuestActive();
    document.getElementById('menuChangePinBtn')?.classList.toggle('hidden', guest);
    const lockBtn = document.getElementById('menuLockBtn');
    const signOutBtn = document.getElementById('menuSignOutBtn');
    const roleTitle = document.getElementById('menuRoleTitle');
    const roleSub = document.getElementById('menuRoleSub');
    if (guest) {
      if (roleTitle) roleTitle.textContent = en ? 'Free Guest Mode' : 'מצב חינמי (ללא הרשמה)';
      if (roleSub) roleSub.textContent = en ? 'Saved on this device only' : 'שמור במכשיר זה בלבד';
      if (lockBtn) {
        lockBtn.textContent = en ? '🔑 Sign In' : '🔑 התחבר';
        lockBtn.setAttribute('onclick', "closeAppMenuModal(); BillingEngine.openOwnerAuthModal('signin', false);");
      }
      document.getElementById('menuRemoveOrgBtn')?.classList.remove('col-span-2');
      if (signOutBtn) {
        signOutBtn.classList.remove('hidden');
        signOutBtn.textContent = en ? '🏠 Welcome Screen' : '🏠 מסך פתיחה';
        signOutBtn.setAttribute('onclick', 'closeAppMenuModal(); TenantEngine.leaveGuestToWelcome();');
      }
    } else {
      if (lockBtn) {
        lockBtn.textContent = en ? '🔒 Lock' : '🔒 נעל';
        lockBtn.setAttribute('onclick', 'closeAppMenuModal(); lockEditMode();');
      }
      const isTeamNoEmail = Boolean(!currentAuthUser && window.TenantEngine && window.TenantEngine.isTeamInviteMode && window.TenantEngine.isTeamInviteMode());
      const removeOrgBtn = document.getElementById('menuRemoveOrgBtn');
      if (signOutBtn) {
        signOutBtn.classList.toggle('hidden', isTeamNoEmail);
        signOutBtn.textContent = en ? '🚪 Sign Out Account' : '🚪 התנתק מהחשבון';
        signOutBtn.setAttribute('onclick', 'closeAppMenuModal(); BillingEngine.signOutOwnerAccount(false);');
      }
      if (removeOrgBtn) {
        removeOrgBtn.classList.toggle('col-span-2', isTeamNoEmail);
      }
    }
  }

  function refreshUi() {
    renderWelcomeBetaBanner();
    renderTopBanner();
    renderOwnerAccountBadges();
    applyPlanUiAdaptation();
    applyPlayStoreComplianceUi();
    if (window.BorisAssistant && window.BorisAssistant.refreshUi) window.BorisAssistant.refreshUi();
  }

  async function checkPostCheckoutReturn() {
    try {
      const params = new URLSearchParams(window.location.search);
      const statusParam = (params.get('checkout') || params.get('payment') || '').toLowerCase();
      if (statusParam !== 'success') return;

      const en = isEn();
      try {
        const cleanUrl = (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
        window.history.replaceState({}, document.title, cleanUrl);
      } catch (e) {}

      checkoutSuccessBannerMsg = en
        ? 'Thank you for subscribing! Syncing your updated plan...'
        : 'תודה על הרכישה! מסנכרן את המנוי המעודכן מהענן...';
      renderTopBanner();

      const refreshPlanFromCloud = async () => {
        if (window.TenantEngine && window.TenantEngine.pullActiveOrgFromCloud && sbClient) {
          await window.TenantEngine.pullActiveOrgFromCloud(sbClient);
        }
        await loadChildDepartments();
        const st = getStatus();
        if (st.isPaid) {
          checkoutSuccessBannerMsg = en
            ? `Subscription active! Welcome to ${st.plan.name_en}.`
            : `המנוי פעיל! ברוך הבא לחבילת ${st.plan.name_he}.`;
        }
        refreshUi();
      };

      await refreshPlanFromCloud();
      if (!getStatus().isPaid) {
        setTimeout(refreshPlanFromCloud, 3000);
        setTimeout(refreshPlanFromCloud, 7500);
      }
    } catch (e) {}
  }

  async function init(client) {
    sbClient = client || (typeof sb !== 'undefined' ? sb : null);
    await initPlayBillingService();
    if (sbClient) {
      await Promise.allSettled([
        syncServerClock(sbClient),
        syncAuthSession(),
        loadChildDepartments()
      ]);
      if (sbClient.auth && sbClient.auth.onAuthStateChange) {
        sbClient.auth.onAuthStateChange((_ev, session) => {
          currentAuthUser = (session && session.user) ? session.user : null;
          if (!currentAuthUser) {
            ownerOrgsCache = [];
            ownerOrgsLoadedFromCloud = false;
            refreshUi();
          } else {
            pullOwnerOrganizations().then(() => refreshUi()).catch(() => refreshUi());
          }
        });
      }
    }
    refreshUi();
    await checkPostCheckoutReturn();
  }

  return {
    LAUNCH_PROMO,
    PLANS,
    ROLE_PERMISSIONS,
    getEffectiveRole,
    canPerformRoleAction,
    init,
    syncServerClock,
    syncAuthSession,
    getStatus,
    canWrite,
    canUseFeature,
    canAddResource,
    canRoleLogin,
    isSoloPlan,
    hasFeature,
    applyPlanUiAdaptation,
    handleServerExpiredError,
    refreshUi,
    openBillingModal,
    closeBillingModal,
    reRenderIfOpen,
    setBillingCycle,
    startPlanCheckout,
    submitActivationCode,
    createEnterpriseDepartment,
    openOwnerAuthModal,
    closeOwnerAuthModal,
    switchOwnerAuthTab,
    submitOwnerAuthForm,
    linkActiveOrgToCurrentOwner,
    signOutOwnerAccount,
    switchToOwnerOrg,
    getCurrentAuthUser: () => currentAuthUser,
    pullOwnerOrganizations,
    getOwnedOrganizations,
    getActiveEnterpriseRootOrg,
    canCreateAnotherOrg,
    openFirstOwnedOrg,
    openUpgradeFromSetup,
    showAccountAuthGate,
    hideAccountAuthGate,
    showGateWelcomePanel,
    showGateLoginPanel,
    startGuestFreeMode,
    migrateGuestWorkspaceToCloud,
    isGuestActive,
    switchGateAuthTab,
    submitGateAuthForm,
    signInWithGoogle,
    dismissCheckoutSuccessBanner,
    isRunningInPlayTwa,
    restoreGooglePlayPurchases,
    openGooglePlayManageSubscriptions,
    getScheduleDaysLimit,
    getMaxScheduleIsoDate,
    canScheduleDate,
    formatScheduleLimitLabel,
    isBetaOpenAccessActive,
    getBetaBorisDailyLimit
  };
})();
