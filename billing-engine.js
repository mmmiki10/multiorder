// MultiOrder Subscription, Trial, Quota Lock, Enterprise Departments & Cross-Device Owner Auth Engine v1.2 (Launch Promo 50% OFF)
window.BillingEngine = (function () {
  // מתג מבצע השקה — לביטול המבצע וחזרה למחירים הרגילים בעתיד, פשוט שנה ל-false
  const LAUNCH_PROMO = {
    enabled: true,
    discountPct: 50,
    badge_he: 'מבצע השקה • 50% הנחה',
    badge_en: 'Launch Offer • 50% OFF'
  };

  const PLANS = {
    trial: {
      id: 'trial',
      name_he: 'ניסיון חינם (חבילת עסקים)',
      name_en: 'Free Trial (Business)',
      badge_he: '30 ימי ניסיון',
      badge_en: '30-Day Trial',
      color: '#0f766e',
      regular_ils_mo: 0,
      regular_ils_yr: 0,
      regular_usd_mo: 0,
      regular_usd_yr: 0,
      price_ils_mo: 0,
      price_ils_yr: 0,
      price_usd_mo: 0,
      price_usd_yr: 0,
      maxSites: 60,
      maxStaff: 8,
      maxRegions: 5,
      maxDepartments: 1,
      features: {
        requester_portal: true,
        branding: true,
        completion_cards: true,
        daily_route: true,
        upcoming_schedule: true,
        report_scanner: true,
        national_map: true,
        csv_export: true,
        multi_department: false
      }
    },
    starter: {
      id: 'starter',
      name_he: 'בסיס (עצמאי / עסק קטן)',
      name_en: 'Starter (Solo)',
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
      maxSites: 15,
      maxStaff: 1,
      maxRegions: 1,
      maxDepartments: 1,
      features: {
        requester_portal: false,
        branding: false,
        completion_cards: false,
        daily_route: false,
        upcoming_schedule: false,
        report_scanner: false,
        national_map: false,
        csv_export: false,
        multi_department: false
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
      maxSites: 60,
      maxStaff: 8,
      maxRegions: 5,
      maxDepartments: 1,
      features: {
        requester_portal: true,
        branding: true,
        completion_cards: true,
        daily_route: true,
        upcoming_schedule: true,
        report_scanner: true,
        national_map: true,
        csv_export: true,
        multi_department: false
      }
    },
    enterprise: {
      id: 'enterprise',
      name_he: 'ארגון ורשתות',
      name_en: 'Enterprise',
      badge_he: 'ללא הגבלה + 3 תחומים',
      badge_en: 'Unlimited + 3 Fields',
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
      maxDepartments: 3,
      features: {
        requester_portal: true,
        branding: true,
        completion_cards: true,
        daily_route: true,
        upcoming_schedule: true,
        report_scanner: true,
        national_map: true,
        csv_export: true,
        multi_department: true
      }
    }
  };

  const FEATURE_NAMES = {
    requester_portal: { he: 'פורטל מזמיני עבודה ולקוחות', en: 'Requester / Client Portal', minPlan: 'business' },
    branding: { he: 'מיתוג אישי (לוגו וצבעי מותג)', en: 'Custom Branding (Logo & Colors)', minPlan: 'business' },
    completion_cards: { he: 'כרטיסי סגירה ממותגים לוואטסאפ', en: 'Branded WhatsApp Completion Cards', minPlan: 'business' },
    daily_route: { he: 'מסלול יומי וצ׳ק-ליסט העמסה לרכב', en: 'Daily Route & Load Checklist', minPlan: 'business' },
    upcoming_schedule: { he: 'לו״ז שבועי ותכנון ימים קרובים', en: 'Weekly Schedule Planner', minPlan: 'business' },
    report_scanner: { he: 'סורק דוחות חכם וקליטת רשימות', en: 'Smart Report Scanner & Batch Import', minPlan: 'business' },
    national_map: { he: 'מפת שליטה אזורית וניווט', en: 'Interactive Operations Command Map', minPlan: 'business' },
    csv_export: { he: 'ייצוא דוחות לאקסל (CSV)', en: 'Excel / CSV Reports Export', minPlan: 'business' },
    multi_department: { he: 'פתיחת עד 3 תחומים / מחלקות תחת אותו מנוי', en: 'Up to 3 Departments / Industries', minPlan: 'enterprise' }
  };

  let sbClient = null;
  let serverClockOffsetMs = 0;
  let currentAuthUser = null;
  let ownerOrgsCache = [];
  let childDepartmentsCache = [];
  let billingCycleUi = 'monthly'; // 'monthly' | 'yearly'
  let authModeUi = 'signin'; // 'signin' | 'signup'
  let gateAuthModeUi = 'signin'; // 'signin' | 'signup'
  let lastBlockedReason = '';
  let dgServiceCache = null;
  let checkoutSuccessBannerMsg = '';

  function isEn() {
    return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
  }

  function isSingleIndustry() {
    return Boolean(window.TenantEngine && window.TenantEngine.isSingleIndustryMode && window.TenantEngine.isSingleIndustryMode());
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
    const cfg = (window.MULTIORDER_CONFIG && window.MULTIORDER_CONFIG.BILLING) || {};
    return {
      TRIAL_DAYS: cfg.TRIAL_DAYS || 30,
      SALES_WHATSAPP_PHONE: cfg.SALES_WHATSAPP_PHONE || '',
      SUPPORT_EMAIL: cfg.SUPPORT_EMAIL || '',
      WEB_CHECKOUT_URLS: cfg.WEB_CHECKOUT_URLS || {},
      GOOGLE_PLAY_SKUS: cfg.GOOGLE_PLAY_SKUS || {},
      GOOGLE_PLAY_VERIFY_ENDPOINT: cfg.GOOGLE_PLAY_VERIFY_ENDPOINT || ''
    };
  }

  function getNowMs() {
    return Date.now() + serverClockOffsetMs;
  }

  function getActiveOrgSafe() {
    return (window.TenantEngine && window.TenantEngine.getActiveOrg) ? window.TenantEngine.getActiveOrg() : null;
  }

  function isManagerRoleActive() {
    return typeof isManagerMode === 'function' ? isManagerMode() : true;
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
    const staffCount = (typeof staffList !== 'undefined' && Array.isArray(staffList)) ? Math.max(1, staffList.length) : 1;
    const regionsCount = (typeof regionsList !== 'undefined' && Array.isArray(regionsList)) ? Math.max(1, regionsList.length) : 1;
    const deptsCount = 1 + childDepartmentsCache.length;
    return { sitesCount, staffCount, regionsCount, deptsCount };
  }

  function getStatus() {
    const org = getActiveOrgSafe();
    const usage = getUsageStats();
    if (!org) {
      return {
        planId: 'trial',
        plan: PLANS.trial,
        isTrial: true,
        isPaid: false,
        isExpired: false,
        isOverQuota: false,
        isReadOnly: false,
        daysLeft: 30,
        hoursLeft: 720,
        endDateIso: '',
        usage,
        overQuotaReasons: []
      };
    }

    const rawPlan = String(org.plan || 'trial').toLowerCase();
    const subStatus = String(org.subscription_status || (rawPlan === 'trial' ? 'trialing' : 'active')).toLowerCase();
    const nowMs = getNowMs();
    const cfg = getBillingConfig();

    let isTrial = rawPlan === 'trial';
    let isPaid = (rawPlan === 'starter' || rawPlan === 'business' || rawPlan === 'enterprise') && subStatus === 'active';
    let endMs = null;

    if (isTrial) {
      if (org.trial_ends_at) {
        endMs = new Date(org.trial_ends_at).getTime();
      } else if (org.created_at) {
        endMs = new Date(org.created_at).getTime() + (cfg.TRIAL_DAYS * 24 * 60 * 60 * 1000);
      } else {
        endMs = nowMs + (cfg.TRIAL_DAYS * 24 * 60 * 60 * 1000);
      }
    } else if (org.current_period_end) {
      endMs = new Date(org.current_period_end).getTime();
    }

    let isExpired = false;
    let daysLeft = 0;
    let hoursLeft = 0;
    if (isFinite(endMs) && endMs !== null) {
      const diffMs = endMs - nowMs;
      if (diffMs <= 0) {
        isExpired = true;
      } else {
        hoursLeft = Math.ceil(diffMs / (1000 * 60 * 60));
        daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      }
    } else if (!isTrial && !isPaid) {
      isExpired = true;
    }

    if (!isTrial && subStatus !== 'active' && subStatus !== 'trialing') {
      isExpired = true;
    }

    const planObj = PLANS[rawPlan] || PLANS.trial;

    // Quota overage check (prevents building 40 sites in trial then running on Starter forever!)
    const overQuotaReasons = [];
    if (!isExpired && !isTrial) {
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
    const isReadOnly = isExpired || isOverQuota;

    return {
      planId: planObj.id,
      plan: planObj,
      isTrial,
      isPaid: isPaid && !isExpired,
      isExpired,
      isOverQuota,
      isReadOnly,
      daysLeft,
      hoursLeft,
      endDateIso: (endMs && isFinite(endMs)) ? new Date(endMs).toISOString() : '',
      usage,
      overQuotaReasons
    };
  }

  function canWrite(actionLabelHe = '', actionLabelEn = '') {
    const st = getStatus();
    if (!st.isReadOnly) return true;

    const en = isEn();
    if (st.isExpired) {
      lastBlockedReason = en
        ? `Your ${st.isTrial ? '30-day free trial' : 'subscription'} has ended. Your data is safe in Read-Only mode — choose a plan to continue editing.`
        : `תקופת ${st.isTrial ? 'הניסיון החינמית (30 יום)' : 'המנוי'} הסתיימה. כל הנתונים שלך שמורים במצב צפייה בלבד — בחר חבילה כדי להמשיך לעבוד.`;
    } else if (st.isOverQuota) {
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
    if (st.isExpired) {
      if (promptIfBlocked) canWrite();
      return false;
    }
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
    // Manager can ALWAYS enter (in Read-Only mode if expired) so they can inspect data & upgrade!
    if (targetMode === 'manager') return { ok: true };

    const st = getStatus();
    const en = isEn();

    if (st.isExpired) {
      return {
        ok: false,
        message: en
          ? 'The company trial/subscription has ended. Please ask your manager to activate a subscription.'
          : 'תקופת הניסיון או המנוי של החברה הסתיימה — פנה למנהל להפעלת המנוי.'
      };
    }

    if (targetMode === 'teacher' && !st.plan.features.requester_portal) {
      return {
        ok: false,
        message: en
          ? 'The Requester Portal requires the Business plan or higher. Ask your manager to upgrade.'
          : 'פורטל מזמיני עבודה פתוח החל מחבילת "עסקים וצוותים". פנה למנהל לשדרוג.'
      };
    }

    if (targetMode === 'view' && st.plan.maxStaff <= 1) {
      return {
        ok: false,
        message: en
          ? 'The Starter plan is for 1 owner only. Upgrade to Business to connect field team members.'
          : 'חבילת הבסיס מיועדת למשתמש אחד (המנהל). שדרג לחבילת "עסקים וצוותים" כדי לחבר אנשי צוות.'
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
    if (!sbClient || !currentAuthUser) return [];
    try {
      const { data, error } = await sbClient.rpc('get_my_organizations');
      if (!error && Array.isArray(data)) {
        ownerOrgsCache = data;
        return data;
      }
    } catch (e) {}
    return [];
  }

  function getOwnedOrganizations() {
    if (!currentAuthUser) return [];
    const uid = currentAuthUser.id;
    const emailLow = String(currentAuthUser.email || '').toLowerCase();
    const map = new Map();
    (Array.isArray(ownerOrgsCache) ? ownerOrgsCache : []).forEach((o) => {
      if (o && o.id) map.set(o.id, o);
    });
    const localSaved = (window.TenantEngine && window.TenantEngine.getSavedOrgsList)
      ? window.TenantEngine.getSavedOrgsList()
      : [];
    const active = getActiveOrgSafe();
    const combinedLocal = active ? [active, ...localSaved] : localSaved;
    combinedLocal.forEach((o) => {
      if (!o || !o.id) return;
      const ownedByUid = o.owner_user_id && o.owner_user_id === uid;
      const ownedByEmail = emailLow && o.owner_email && String(o.owner_email).toLowerCase() === emailLow;
      if ((ownedByUid || ownedByEmail) && !map.has(o.id)) {
        map.set(o.id, o);
      }
    });
    return Array.from(map.values());
  }

  function getActiveEnterpriseRootOrg() {
    const owned = getOwnedOrganizations();
    const nowMs = getNowMs();
    const isEntActive = (o) => {
      if (!o) return false;
      if (String(o.plan || '').toLowerCase() !== 'enterprise') return false;
      if (String(o.subscription_status || '').toLowerCase() !== 'active') return false;
      if (o.current_period_end) {
        const endMs = new Date(o.current_period_end).getTime();
        if (isFinite(endMs) && endMs <= nowMs) return false;
      }
      return true;
    };
    const rootEnt = owned.find((o) => isEntActive(o) && !o.parent_org_id);
    if (rootEnt) return rootEnt;
    return owned.find(isEntActive) || null;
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
    const entRoot = getActiveEnterpriseRootOrg();
    const maxOrgs = entRoot ? PLANS.enterprise.maxDepartments : 1;
    if (owned.length >= maxOrgs) {
      return {
        ok: false,
        reason: entRoot ? 'ENTERPRISE_LIMIT' : 'UPGRADE_REQUIRED',
        ownedOrgs: owned,
        maxOrgs,
        enterpriseRootOrg: entRoot,
        message: entRoot
          ? (en
              ? `Enterprise accounts include up to ${maxOrgs} workspaces / departments (you currently have ${owned.length}).`
              : `מנוי Enterprise כולל עד ${maxOrgs} עסקים / מחלקות (קיימים כרגע ${owned.length}).`)
          : (en
              ? 'Your current plan allows 1 business only. Upgrade to the Enterprise plan to open up to 3 businesses or departments.'
              : 'המנוי הנוכחי מאפשר פתיחת עסק או חברה אחת בלבד. כדי לפתוח עסקים או מחלקות נוספות (עד 3) יש לשדרג לחבילה הגבוהה ביותר (Enterprise).')
      };
    }
    return {
      ok: true,
      reason: '',
      ownedOrgs: owned,
      maxOrgs,
      enterpriseRootOrg: entRoot,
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
      ? 'Upgrade to the Enterprise plan to create up to 3 separate businesses or departments under one account.'
      : 'שדרג לחבילת ארגון ורשתות (Enterprise) כדי לפתוח עד 3 עסקים או מחלקות נפרדות תחת אותו חשבון.');
  }

  function showAccountAuthGate() {
    ['orgSetupScreen', 'loginGateScreen', 'lockedAppShell', 'bottomQuickBar', 'mainRoleNav', 'syncBadge', 'headerRefreshBtn', 'headerMenuBtn'].forEach((id) => {
      document.getElementById(id)?.classList.add('hidden');
    });
    const gate = document.getElementById('accountAuthGateScreen');
    if (gate) gate.classList.remove('hidden');

    const joinNotice = document.getElementById('gateAuthJoinNotice');
    if (joinNotice) {
      let pendingJoin = '';
      try { pendingJoin = sessionStorage.getItem('mo_pending_join_code_v1') || ''; } catch (e) {}
      if (pendingJoin) {
        joinNotice.textContent = isEn()
          ? `🤝 Sign in or create an account to join team code: ${pendingJoin}`
          : `🤝 התחבר או הירשם כדי להצטרף לצוות עם קוד ההזמנה: ${pendingJoin}`;
        joinNotice.classList.remove('hidden');
      } else {
        joinNotice.classList.add('hidden');
      }
    }
    switchGateAuthTab(gateAuthModeUi);
  }

  function hideAccountAuthGate() {
    document.getElementById('accountAuthGateScreen')?.classList.add('hidden');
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

  function openOwnerAuthModal(defaultTab = 'signin') {
    authModeUi = defaultTab === 'signup' ? 'signup' : 'signin';
    const modal = document.getElementById('ownerAuthModal');
    if (!modal) return;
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
            const pObj = PLANS[o.plan] || PLANS.trial;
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
    window.location.reload();
  }

  function switchToOwnerOrg(orgId) {
    const found = ownerOrgsCache.find((o) => o.id === orgId);
    if (!found || !window.TenantEngine) return;
    window.TenantEngine.setActiveOrg(found);
    window.location.reload();
  }

  // ==================== CHECKOUT (WEB + GOOGLE PLAY DIGITAL GOODS API + ACTIVATION CODE) ====================
  function isRunningInPlayTwa() {
    return typeof window.getDigitalGoodsService === 'function';
  }

  async function startPlanCheckout(planId) {
    const plan = PLANS[planId];
    if (!plan) return;
    const org = getActiveOrgSafe();
    const cfg = getBillingConfig();
    const en = isEn();
    const key = `${planId}_${billingCycleUi}`;

    // 1. Inside Google Play TWA (Android Store app) — MUST use Google Play Billing (Digital Goods API)
    if (isRunningInPlayTwa()) {
      const sku = cfg.GOOGLE_PLAY_SKUS[key];
      try {
        if (!dgServiceCache) {
          dgServiceCache = await window.getDigitalGoodsService('https://play.google.com/billing');
        }
        if (dgServiceCache && sku && window.PaymentRequest) {
          const request = new PaymentRequest([{
            supportedMethods: 'https://play.google.com/billing',
            data: { sku }
          }]);
          const paymentResponse = await request.show();
          const { purchaseToken } = paymentResponse.details || {};
          if (cfg.GOOGLE_PLAY_VERIFY_ENDPOINT && purchaseToken && org) {
            const resp = await fetch(cfg.GOOGLE_PLAY_VERIFY_ENDPOINT, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ org_id: org.id, sku, purchaseToken, plan: planId, cycle: billingCycleUi })
            });
            const json = await resp.json();
            if (json && json.ok) {
              await paymentResponse.complete('success');
              if (window.TenantEngine && sbClient) await window.TenantEngine.pullActiveOrgFromCloud(sbClient);
              refreshUi();
              renderBillingModalContent();
              alert(en ? '🎉 Subscription activated! Enjoy MultiOrder.' : '🎉 המנוי הופעל בהצלחה! כל הכלים נפתחו.');
              return;
            }
          }
          await paymentResponse.complete('fail');
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        alert(en
          ? 'Google Play Billing is not configured yet for this build. Use an activation code or subscribe on the web.'
          : 'מוצרי Google Play Billing עדיין לא הוגדרו בחנות לגרסה זו. בינתיים ניתן להזין קוד הפעלה למטה.');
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

    // 3. Direct Activation / WhatsApp / Email fallback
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
        window.open(`https://wa.me/${cfg.SALES_WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`, '_blank');
      }
      return;
    }

    if (cfg.SUPPORT_EMAIL) {
      const subj = en ? `MultiOrder Subscription - ${plan.name_en}` : `בקשת הפעלת מנוי MultiOrder - ${plan.name_he}`;
      const body = en
        ? `Plan: ${plan.name_en} (${priceStr})\nWorkspace: ${org ? org.company_name : ''}\nInvite Code: ${org ? org.invite_code : ''}`
        : `חבילה: ${plan.name_he} (${priceStr})\nשם העסק: ${org ? org.company_name : ''}\nקוד חברה: ${org ? org.invite_code : ''}`;
      window.open(`mailto:${encodeURIComponent(cfg.SUPPORT_EMAIL)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`, '_blank');
      return;
    }

    // Focus activation code input with clean user-facing guidance
    const codeInp = document.getElementById('billingActivationCodeInput');
    const codeMsg = document.getElementById('billingActivationCodeMsg');
    if (codeMsg) {
      codeMsg.textContent = en
        ? `✨ Selected ${plan.name_en} (${priceStr}). Enter your license activation code above to activate immediately.`
        : `✨ נבחרה חבילת ${plan.name_he} (${priceStr}). הזן קוד הפעלה בתיבה למעלה להפעלה מיידית.`;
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

  function renderBillingModalContent() {
    const st = getStatus();
    const en = isEn();
    const org = getActiveOrgSafe();

    // Reason alert banner inside modal
    const reasonBox = document.getElementById('billingReasonAlert');
    if (reasonBox) {
      if (lastBlockedReason) {
        reasonBox.textContent = '🔒 ' + lastBlockedReason;
        reasonBox.classList.remove('hidden');
      } else {
        reasonBox.classList.add('hidden');
      }
    }

    // Current Status Summary Card
    const curPlanEl = document.getElementById('billingCurrentPlanName');
    const curSubEl = document.getElementById('billingCurrentPlanSub');
    const usageGrid = document.getElementById('billingUsageMeters');
    if (curPlanEl) {
      curPlanEl.textContent = en ? st.plan.name_en : st.plan.name_he;
    }
    if (curSubEl) {
      if (st.isExpired) {
        curSubEl.textContent = en
          ? '🔒 Expired — Read-Only mode active. Choose a plan to unlock editing.'
          : '🔒 המנוי / הניסיון הסתיים — מצב צפייה בלבד. בחר חבילה לפתיחת העריכה.';
        curSubEl.className = 'text-xs font-extrabold text-rose-700 mt-0.5';
      } else if (st.isTrial) {
        curSubEl.textContent = en
          ? `⏳ ${st.daysLeft} days left in your 30-day full Business trial`
          : `⏳ נותרו ${st.daysLeft} ימים מתוך 30 ימי הניסיון המלאים (חבילת עסקים)`;
        curSubEl.className = 'text-xs font-bold text-teal-800 mt-0.5';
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
        const pct = isInf ? 20 : Math.min(100, Math.round((cur / Math.max(1, max)) * 100));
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
      usageGrid.innerHTML =
        meter(en ? 'Sites' : 'אתרים', st.usage.sitesCount, st.plan.maxSites) +
        meter(en ? 'Team' : 'צוות', st.usage.staffCount, st.plan.maxStaff) +
        meter(en ? 'Regions' : 'אזורים', st.usage.regionsCount, st.plan.maxRegions) +
        meter(isSingleIndustry() ? (en ? 'Branches' : 'מחלקות') : (en ? 'Fields' : 'תחומים'), st.usage.deptsCount, st.plan.maxDepartments);
    }

    // Cycle Toggle UI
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

    // 3 Plan Cards
    const cardsEl = document.getElementById('billingPlanCardsGrid');
    if (cardsEl) {
      const tiers = [
        {
          plan: PLANS.starter,
          bullets_he: [
            '👤 משתמש אחד (בעל העסק)',
            '📍 עד 15 אתרים / יעדים • אזור 1',
            '🛠️ ניהול משימות, תמונות וניווט',
            '🚫 ללא צוות נוסף, מיתוג או כרטיסי וואטסאפ'
          ],
          bullets_en: [
            '👤 1 Owner User (Solo)',
            '📍 Up to 15 Sites • 1 Region',
            '🛠️ Task tracking, photos & GPS nav',
            '🚫 No crew, branding or WhatsApp cards'
          ]
        },
        {
          plan: PLANS.business,
          highlight: true,
          bullets_he: isSingleIndustry() ? [
            '👥 עד 8 טכנאים ואנשי צוות + פורטל אחראי אתרים',
            '📍 עד 60 אתרים / מבנים • עד 5 אזורים',
            '🎨 מיתוג אישי (לוגו + צבעים) וכרטיסי סגירה לוואטסאפ',
            '🚐 סבב יומי, צ׳ק-ליסט העמסה, לו״ז, סורק דוחות ו-CSV'
          ] : [
            '👥 עד 8 אנשי צוות + פורטל מזמיני עבודה',
            '📍 עד 60 אתרים • עד 5 אזורים • תחום 1',
            '🎨 מיתוג אישי (לוגו + צבעים) וכרטיסי וואטסאפ',
            '🚐 מסלול יומי, צ׳ק-ליסט העמסה, לו״ז, סורק דוחות ו-CSV'
          ],
          bullets_en: isSingleIndustry() ? [
            '👥 Up to 8 Field Techs + Site Contact Portal',
            '📍 Up to 60 Sites / Buildings • 5 Regions',
            '🎨 Custom Logo/Colors & WhatsApp Completion Cards',
            '🚐 Daily Route, Load Checklist, Schedule, Scanner & CSV'
          ] : [
            '👥 Up to 8 Team Members + Client Portal',
            '📍 Up to 60 Sites • 5 Regions • 1 Industry',
            '🎨 Custom Logo/Colors & WhatsApp Cards',
            '🚐 Daily Route, Load Checklist, Schedule, Scanner & CSV'
          ]
        },
        {
          plan: PLANS.enterprise,
          bullets_he: isSingleIndustry() ? [
            '♾️ ללא הגבלת אתרים, מבנים, טכנאים ואזורים',
            '🏢 עד 3 חברות / אגפי אחזקה נפרדים תחת אותו מנוי',
            '🗺️ מפת שליטה ארצית מלאה ומנהלי אזורים'
          ] : [
            '♾️ ללא הגבלת אתרים, עובדים ואזורים',
            '🏢 עד 3 תחומים / מחלקות תחת אותו מנוי (למשל תחזוקה + ניקיון + שליחויות)',
            '🗺️ מפת שליטה ארצית מלאה ומנהלי אזורים'
          ],
          bullets_en: isSingleIndustry() ? [
            '♾️ Unlimited Sites, Field Techs & Regions',
            '🏢 Up to 3 Maintenance Branches / Companies on 1 Plan',
            '🗺️ Full Multi-Region Command Map & Area Managers'
          ] : [
            '♾️ Unlimited Sites, Crew & Regions',
            '🏢 Up to 3 Industries / Departments on 1 Subscription',
            '🗺️ Full Multi-Region Command Map & Area Managers'
          ]
        }
      ];

      const promoBannerHtml = LAUNCH_PROMO.enabled
        ? `
          <div class="md:col-span-3 bg-gradient-to-l from-rose-600 via-orange-500 to-amber-500 text-white rounded-2xl px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 text-xs sm:text-sm font-extrabold">
              <span class="text-base">🔥</span>
              <span>${escHtml(en ? LAUNCH_PROMO.badge_en : LAUNCH_PROMO.badge_he)}</span>
            </div>
            <span class="text-[11px] font-bold bg-black/20 px-2.5 py-1 rounded-xl">
              ${en ? 'Half-price introductory rates on all plans' : 'חצי מחיר על כל החבילות לרגל ההשקה'}
            </span>
          </div>
        `
        : '';

      const cardsHtml = tiers.map(({ plan, highlight, bullets_he, bullets_en }) => {
        const isCurrent = st.isPaid && st.planId === plan.id;
        const pr = getPlanPricing(plan, billingCycleUi, en);
        const billedNote = billingCycleUi === 'yearly'
          ? (pr.isPromo
              ? (en
                  ? `Billed ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}/yr <span class="line-through text-slate-400">${pr.curSym}${formatMoneyNumber(pr.billedRegular)}</span> (2 months free)`
                  : `בחיוב שנתי ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)} <span class="line-through text-slate-400">${pr.curSym}${formatMoneyNumber(pr.billedRegular)}</span> (חודשיים חינם)`)
              : (en
                  ? `Billed ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)}/year (2 months free)`
                  : `בחיוב שנתי ${pr.curSym}${formatMoneyNumber(pr.billedCurrent)} (חודשיים חינם)`))
          : (en ? 'Billed monthly • Cancel anytime' : 'חיוב חודשי • ביטול בכל עת');
        const bullets = en ? bullets_en : bullets_he;

        const priceBlockHtml = pr.isPromo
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

        return `
          <div class="rounded-2xl p-3.5 border-2 flex flex-col justify-between gap-3 ${highlight ? 'border-teal-600 bg-teal-50/40 shadow-sm' : 'border-slate-200 bg-white'}">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-sm font-extrabold text-slate-900">${escHtml(en ? plan.name_en : plan.name_he)}</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white" style="background:${plan.color};">${escHtml((plan.id === 'enterprise' && isSingleIndustry()) ? (en ? 'Unlimited + 3 Branches' : 'ללא הגבלה + 3 מחלקות') : (en ? plan.badge_en : plan.badge_he))}</span>
              </div>
              <div>
                ${priceBlockHtml}
                <div class="text-[10px] font-semibold text-slate-500 mt-0.5">${billedNote}</div>
              </div>
              <ul class="space-y-1 text-[11px] font-semibold text-slate-700 pt-1">
                ${bullets.map((b) => `<li>${b}</li>`).join('')}
              </ul>
            </div>
            <button type="button" onclick="BillingEngine.startPlanCheckout('${plan.id}')" ${isCurrent ? 'disabled' : ''} class="w-full py-2.5 rounded-xl text-xs font-extrabold transition ${isCurrent ? 'bg-emerald-100 text-emerald-800 cursor-default' : (highlight ? 'bg-teal-700 hover:bg-teal-800 text-white shadow-sm' : 'bg-slate-900 hover:bg-slate-800 text-white')}">
              ${isCurrent
                ? (en ? '✓ Current Plan' : '✓ החבילה הפעילה שלך')
                : (en ? `Choose ${plan.name_en}` : `בחר חבילת ${plan.name_he}`)}
            </button>
          </div>
        `;
      }).join('');

      cardsEl.innerHTML = promoBannerHtml + cardsHtml;
    }

    // Enterprise Multi-Department Section
    const entWrap = document.getElementById('billingEnterpriseDeptsSection');
    const entList = document.getElementById('billingEnterpriseDeptsList');
    const entForm = document.getElementById('billingEnterpriseAddDeptForm');
    if (entWrap && entList) {
      const isEntActive = st.isPaid && st.planId === 'enterprise';
      entWrap.classList.toggle('hidden', !isEntActive);
      if (isEntActive && org) {
        const rootId = org.parent_org_id || org.id;
        const allDepts = (window.TenantEngine && window.TenantEngine.getSavedOrgsList)
          ? window.TenantEngine.getSavedOrgsList().filter((o) => o.id === rootId || o.parent_org_id === rootId)
          : [org];
        entList.innerHTML = allDepts.map((d) => {
          const isCur = d.id === org.id;
          return `
            <button type="button" onclick="TenantEngine.switchToSavedOrg('${escHtml(d.id)}')" class="w-full text-right p-2 rounded-xl border ${isCur ? 'bg-purple-50 border-purple-500' : 'bg-white border-slate-200 hover:border-purple-400'} flex items-center justify-between gap-2 text-xs">
              <span class="font-extrabold text-slate-900 truncate">${escHtml(d.company_name)}</span>
              <span class="text-[10px] font-bold text-purple-800">${isCur ? (en ? 'Active' : 'מחלקה פעילה') : (en ? 'Switch →' : 'עבור ◀')}</span>
            </button>
          `;
        }).join('');
        if (entForm) {
          entForm.classList.toggle('hidden', allDepts.length >= PLANS.enterprise.maxDepartments);
        }
        const entTplSel = document.getElementById('entDeptTemplateSelect');
        if (entTplSel) entTplSel.classList.toggle('hidden', isSingleIndustry());
        const entCustomBtn = document.getElementById('entDeptCustomIndustryBtn');
        if (entCustomBtn) entCustomBtn.classList.toggle('hidden', isSingleIndustry());
      }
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

    if (st.isExpired) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-rose-700 text-white rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-md border border-rose-400/50">
          <div class="text-xs leading-snug">
            <strong class="block font-extrabold">🔒 ${en ? 'Trial / Subscription Ended — Read-Only Mode' : 'תקופת הניסיון הסתיימה — מצב צפייה בלבד'}</strong>
            <span class="text-rose-100">${en ? 'All your data is safely stored. Activate a plan to add or edit tasks.' : 'כל הנתונים שלך שמורים בבטחה. הפעל מנוי כדי לפתוח מחדש עריכה וצוות.'}</span>
          </div>
          ${mgr ? `<button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-sm transition">🚀 ${en ? 'Activate Plan' : 'הפעל מנוי'}</button>` : ''}
        </div>
      `;
      return;
    }

    if (st.isOverQuota) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="bg-amber-600 text-white rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-md">
          <div class="text-xs leading-snug">
            <strong class="block font-extrabold">⚠️ ${en ? 'Plan Limit Exceeded — Read-Only Mode' : 'חריגה ממכסת החבילה — מצב צפייה בלבד'}</strong>
            <span class="text-amber-50">${escHtml(st.overQuotaReasons.join(' • '))}</span>
          </div>
          ${mgr ? `<button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-white text-amber-900 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-sm transition">⬆️ ${en ? 'Upgrade Plan' : 'שדרג חבילה'}</button>` : ''}
        </div>
      `;
      return;
    }

    if (st.isTrial && mgr) {
      const urgent = st.daysLeft <= 5;
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="${urgent ? 'bg-amber-50 border-amber-300 text-amber-950 shadow-xs' : 'bg-slate-100/90 border-slate-200/90 text-slate-700'} border rounded-2xl px-3.5 py-1.5 flex items-center justify-between gap-2">
          <div class="text-[11px] sm:text-xs ${urgent ? 'font-extrabold' : 'font-semibold'} flex items-center gap-1.5 min-w-0">
            <span>${urgent ? '⏰' : '✨'}</span>
            <span class="truncate">${en
              ? (urgent ? `Free trial ends in ${st.daysLeft} ${st.daysLeft === 1 ? 'day' : 'days'} — choose a plan to keep editing` : `Free 30-day trial: ${st.daysLeft} days remaining`)
              : (urgent ? `חודש הניסיון מסתיים בעוד ${st.daysLeft} ימים — בחר חבילה כדי להמשיך ברצף` : `חודש ניסיון חינם מלא: נותרו ${st.daysLeft} ימים`)}</span>
          </div>
          <button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 ${urgent ? 'bg-amber-500 hover:bg-amber-400 text-slate-950' : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-300'} text-[11px] font-extrabold px-2.5 py-1 rounded-xl transition">
            ${en ? 'Plans' : 'חבילות'}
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
        menuAccLbl.textContent = en ? 'Cloud Account' : 'חשבון ענן';
        menuAccBadge.textContent = en ? 'Sign In' : 'התחבר';
        menuAccBadge.className = 'shrink-0 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded-full';
      }
    }

    const emailText = (currentAuthUser && currentAuthUser.email) ? currentAuthUser.email : '';
    const setupEmailEl = document.getElementById('setupSignedInEmail');
    if (setupEmailEl) setupEmailEl.textContent = emailText;
    const gateEmailEl = document.getElementById('gateSignedInEmail');
    if (gateEmailEl) gateEmailEl.textContent = emailText;

    const menuPlanBadge = document.getElementById('menuBillingPlanBadge');
    if (menuPlanBadge) {
      const st = getStatus();
      if (st.isExpired) {
        menuPlanBadge.textContent = en ? 'Expired' : 'פג תוקף';
        menuPlanBadge.className = 'shrink-0 bg-rose-600 text-white text-[10px] px-1.5 py-0.5 rounded-full';
      } else if (st.isTrial) {
        menuPlanBadge.textContent = en ? `${st.daysLeft}d` : `${st.daysLeft} יום`;
        menuPlanBadge.className = 'shrink-0 bg-amber-500 text-slate-950 text-[10px] px-1.5 py-0.5 rounded-full';
      } else {
        menuPlanBadge.textContent = (st.planId === 'enterprise' && isSingleIndustry()) ? (en ? 'Enterprise' : 'ארגון') : (en ? st.plan.badge_en : st.plan.badge_he);
        menuPlanBadge.className = 'shrink-0 bg-emerald-600 text-white text-[10px] px-1.5 py-0.5 rounded-full';
      }
    }
  }

  function isSoloPlan() {
    const st = getStatus();
    return st.planId === 'starter';
  }

  function hasFeature(featureKey) {
    const st = getStatus();
    return Boolean(st.plan && st.plan.features && st.plan.features[featureKey]);
  }

  function syncAppVersionLabels() {
    const ver = (window.MULTIORDER_CONFIG && window.MULTIORDER_CONFIG.APP_VERSION) || '1.2.0';
    document.querySelectorAll('[data-app-version]').forEach((el) => {
      el.textContent = ver;
    });
  }

  function renderEnterpriseMenuQuickSwitcher() {
    const wrap = document.getElementById('menuEnterpriseDeptsQuickBox');
    const listEl = document.getElementById('menuEnterpriseDeptsQuickList');
    if (!wrap || !listEl) return;

    const st = getStatus();
    const org = getActiveOrgSafe();
    const isEnt = st.isPaid && st.planId === 'enterprise' && Boolean(org);
    wrap.classList.toggle('hidden', !isEnt);
    if (!isEnt) return;

    const en = isEn();
    const rootId = org.parent_org_id || org.id;
    const allDepts = (window.TenantEngine && window.TenantEngine.getSavedOrgsList)
      ? window.TenantEngine.getSavedOrgsList().filter((o) => o && (o.id === rootId || o.parent_org_id === rootId))
      : [org];

    const items = allDepts.length ? allDepts : [org];
    listEl.innerHTML = items.map((d) => {
      const isCur = d.id === org.id;
      return `
        <button type="button" onclick="if(!${isCur}){ closeAppMenuModal(); TenantEngine.switchToSavedOrg('${escHtml(d.id)}'); }" class="w-full text-right px-2.5 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition ${isCur ? 'bg-purple-700 text-white border-purple-700 font-extrabold shadow-xs' : 'bg-white hover:bg-purple-50 text-slate-800 border-purple-200 font-bold'}">
          <span class="truncate">🏢 ${escHtml(d.company_name)}</span>
          <span class="shrink-0 text-[10px] ${isCur ? 'bg-white/20 text-white px-2 py-0.5 rounded-full' : 'text-purple-800'}">${isCur ? (en ? 'Active' : 'פעיל') : (en ? 'Switch →' : 'עבור ◀')}</span>
        </button>
      `;
    }).join('');
  }

  function applyPlanUiAdaptation() {
    syncAppVersionLabels();
    const st = getStatus();
    const solo = st.planId === 'starter';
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
          hint.textContent = en
            ? 'Solo Owner Plan — enter your PIN to access your workspace'
            : 'מנוי עצמאי (בסיס) — הזן קוד כניסה לניהול המשימות והאתרים שלך';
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

    // 7. App Menu: cleanly show ONLY tools relevant to the active tier
    document.getElementById('menuSwitchRoleBtn')?.classList.toggle('hidden', solo);
    if (!isTeacher) {
      document.getElementById('menuHomeRegionWrapper')?.classList.toggle('hidden', solo);
      document.getElementById('menuDailyRouteBtn')?.classList.toggle('hidden', !allowRoute);
    }
    document.getElementById('menuUpcomingScheduleBtn')?.classList.toggle('hidden', !allowSched);
    document.getElementById('menuScannerBtn')?.classList.toggle('hidden', !allowScanner);
    document.getElementById('menuBrandingBtn')?.classList.toggle('hidden', !allowBranding);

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
  }

  function refreshUi() {
    renderTopBanner();
    renderOwnerAccountBadges();
    applyPlanUiAdaptation();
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
    if (sbClient) {
      await Promise.allSettled([
        syncServerClock(sbClient),
        syncAuthSession(),
        loadChildDepartments()
      ]);
      if (sbClient.auth && sbClient.auth.onAuthStateChange) {
        sbClient.auth.onAuthStateChange((_ev, session) => {
          currentAuthUser = (session && session.user) ? session.user : null;
          renderOwnerAccountBadges();
        });
      }
    }
    refreshUi();
    await checkPostCheckoutReturn();
  }

  return {
    LAUNCH_PROMO,
    PLANS,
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
    switchGateAuthTab,
    submitGateAuthForm,
    signInWithGoogle,
    dismissCheckoutSuccessBanner
  };
})();
