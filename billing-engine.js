// MultiOrder Subscription, Trial, Quota Lock, Enterprise Departments & Cross-Device Owner Auth Engine v1.0
window.BillingEngine = (function () {
  const PLANS = {
    trial: {
      id: 'trial',
      name_he: 'ניסיון חינם (חבילת עסקים)',
      name_en: 'Free Trial (Business)',
      badge_he: '14 ימי ניסיון',
      badge_en: '14-Day Trial',
      color: '#0f766e',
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
      price_ils_mo: 49,
      price_ils_yr: 490,
      price_usd_mo: 12,
      price_usd_yr: 120,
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
      price_ils_mo: 149,
      price_ils_yr: 1490,
      price_usd_mo: 39,
      price_usd_yr: 390,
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
      price_ils_mo: 390,
      price_ils_yr: 3900,
      price_usd_mo: 99,
      price_usd_yr: 990,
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
  let lastBlockedReason = '';
  let dgServiceCache = null;

  function isEn() {
    return Boolean(window.I18n && window.I18n.isEn && window.I18n.isEn());
  }

  function escHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function getBillingConfig() {
    const cfg = (window.MULTIORDER_CONFIG && window.MULTIORDER_CONFIG.BILLING) || {};
    return {
      TRIAL_DAYS: cfg.TRIAL_DAYS || 14,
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
        daysLeft: 14,
        hoursLeft: 336,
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
        ? `Your ${st.isTrial ? '14-day free trial' : 'subscription'} has ended. Your data is safe in Read-Only mode — choose a plan to continue editing.`
        : `תקופת ${st.isTrial ? 'הניסיון החינמית (14 יום)' : 'המנוי'} הסתיימה. כל הנתונים שלך שמורים במצב צפייה בלבד — בחר חבילה כדי להמשיך לעבוד.`;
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
    const tplId = (tplSel ? tplSel.value : 'cleaning') || 'cleaning';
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
        if (window.TenantEngine && window.TenantEngine.mergeSavedOrgs) {
          window.TenantEngine.mergeSavedOrgs(data);
        }
        return data;
      }
    } catch (e) {}
    return [];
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
      alert(isEn() ? 'Cloud connection required.' : 'נדרש חיבור לענן Supabase.');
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

  async function signOutOwnerAccount() {
    if (!sbClient || !sbClient.auth) return;
    try {
      await sbClient.auth.signOut();
    } catch (e) {}
    currentAuthUser = null;
    ownerOrgsCache = [];
    renderOwnerAccountBadges();
    renderOwnerAuthModal();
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

    // 2. Web / Desktop Checkout URL (Lemon Squeezy / Paddle / PayPlus / Morning)
    const baseCheckoutUrl = (cfg.WEB_CHECKOUT_URLS && cfg.WEB_CHECKOUT_URLS[key]) || '';
    if (baseCheckoutUrl && /^https?:\/\//i.test(baseCheckoutUrl)) {
      const sep = baseCheckoutUrl.includes('?') ? '&' : '?';
      const params = new URLSearchParams();
      if (org && org.id) params.set('checkout[custom][org_id]', org.id);
      if (org && org.id) params.set('org_id', org.id);
      if (currentAuthUser && currentAuthUser.email) params.set('checkout[email]', currentAuthUser.email);
      window.open(`${baseCheckoutUrl}${sep}${params.toString()}`, '_blank', 'noopener,noreferrer');
      return;
    }

    // 3. Direct Activation / WhatsApp Sales fallback until automated checkout links are plugged in
    const priceStr = en
      ? `$${billingCycleUi === 'yearly' ? plan.price_usd_yr + '/yr' : plan.price_usd_mo + '/mo'}`
      : `₪${billingCycleUi === 'yearly' ? plan.price_ils_yr + ' לשנה' : plan.price_ils_mo + ' לחודש'}`;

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

    // Focus activation code input with helpful guidance
    const codeInp = document.getElementById('billingActivationCodeInput');
    if (codeInp) {
      codeInp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      codeInp.focus();
    }
    alert(en
      ? `Selected: ${plan.name_en} (${priceStr}).\nOnline checkout link is not set yet in app-config.js — enter an activation code below to activate immediately.`
      : `נבחרה חבילת ${plan.name_he} (${priceStr}).\nקישור הסליקה האוטומטי עדיין לא הוזן ב-app-config.js — ניתן להזין קוד הפעלה למטה להפעלה מיידית.`);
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
          ? `⏳ ${st.daysLeft} days left in your 14-day full Business trial`
          : `⏳ נותרו ${st.daysLeft} ימים מתוך 14 ימי הניסיון המלאים (חבילת עסקים)`;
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
        meter(en ? 'Fields' : 'תחומים', st.usage.deptsCount, st.plan.maxDepartments);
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
          bullets_he: [
            '👥 עד 8 אנשי צוות + פורטל מזמיני עבודה',
            '📍 עד 60 אתרים • עד 5 אזורים • תחום 1',
            '🎨 מיתוג אישי (לוגו + צבעים) וכרטיסי וואטסאפ',
            '🚐 מסלול יומי, צ׳ק-ליסט העמסה, לו״ז, סורק דוחות ו-CSV'
          ],
          bullets_en: [
            '👥 Up to 8 Team Members + Client Portal',
            '📍 Up to 60 Sites • 5 Regions • 1 Industry',
            '🎨 Custom Logo/Colors & WhatsApp Cards',
            '🚐 Daily Route, Load Checklist, Schedule, Scanner & CSV'
          ]
        },
        {
          plan: PLANS.enterprise,
          bullets_he: [
            '♾️ ללא הגבלת אתרים, עובדים ואזורים',
            '🏢 עד 3 תחומים / מחלקות תחת אותו מנוי (למשל תחזוקה + ניקיון + שליחויות)',
            '🗺️ מפת שליטה ארצית מלאה ומנהלי אזורים',
            '⚡ תמיכה מועדפת והקמה מלווה'
          ],
          bullets_en: [
            '♾️ Unlimited Sites, Crew & Regions',
            '🏢 Up to 3 Industries / Departments on 1 Subscription',
            '🗺️ Full Multi-Region Command Map & Area Managers',
            '⚡ Priority Onboarding & Support'
          ]
        }
      ];

      cardsEl.innerHTML = tiers.map(({ plan, highlight, bullets_he, bullets_en }) => {
        const isCurrent = st.isPaid && st.planId === plan.id;
        const priceNum = en
          ? (billingCycleUi === 'yearly' ? Math.round(plan.price_usd_yr / 12) : plan.price_usd_mo)
          : (billingCycleUi === 'yearly' ? Math.round(plan.price_ils_yr / 12) : plan.price_ils_mo);
        const curSym = en ? '$' : '₪';
        const billedNote = billingCycleUi === 'yearly'
          ? (en ? `Billed $${plan.price_usd_yr}/year (2 months free)` : `בחיוב שנתי ₪${plan.price_ils_yr} (חודשיים חינם)`)
          : (en ? 'Billed monthly • Cancel anytime' : 'חיוב חודשי • ביטול בכל עת');
        const bullets = en ? bullets_en : bullets_he;

        return `
          <div class="rounded-2xl p-3.5 border-2 flex flex-col justify-between gap-3 ${highlight ? 'border-teal-600 bg-teal-50/40 shadow-sm' : 'border-slate-200 bg-white'}">
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-1.5">
                <span class="text-sm font-extrabold text-slate-900">${escHtml(en ? plan.name_en : plan.name_he)}</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full text-white" style="background:${plan.color};">${escHtml(en ? plan.badge_en : plan.badge_he)}</span>
              </div>
              <div>
                <div class="flex items-baseline gap-1">
                  <span class="text-2xl font-extrabold text-slate-950">${curSym}${priceNum}</span>
                  <span class="text-xs font-bold text-slate-500">${en ? '/ month' : 'לחודש'}</span>
                </div>
                <div class="text-[10px] font-semibold text-slate-500">${billedNote}</div>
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
      }
    }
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
      const urgent = st.daysLeft <= 3;
      el.classList.remove('hidden');
      el.innerHTML = `
        <div class="${urgent ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-teal-50/90 border-teal-200 text-teal-950'} border rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 shadow-2xs">
          <div class="text-xs font-extrabold flex items-center gap-1.5 min-w-0">
            <span>${urgent ? '⏰' : '✨'}</span>
            <span class="truncate">${en
              ? `Free Business Trial: ${st.daysLeft} ${st.daysLeft === 1 ? 'day' : 'days'} left`
              : `ניסיון חינם מלא (חבילת עסקים): נותרו ${st.daysLeft} ימים`}</span>
          </div>
          <button type="button" onclick="BillingEngine.openBillingModal()" class="shrink-0 bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-xl transition">
            ${en ? 'View Plans' : 'חבילות ושדרוג'}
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
        menuAccLbl.textContent = currentAuthUser.email || (en ? 'Owner Connected' : 'חשבון בעל עסק מחובר');
        menuAccBadge.textContent = en ? 'Synced ✓' : 'מסונכרן ✓';
        menuAccBadge.className = 'bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full';
      } else {
        menuAccLbl.textContent = en ? 'Sync PC & Phone Account' : 'סנכרון חשבון (מחשב + אפליקציה)';
        menuAccBadge.textContent = en ? 'Sign In' : 'התחבר';
        menuAccBadge.className = 'bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded-full';
      }
    }

    const menuPlanBadge = document.getElementById('menuBillingPlanBadge');
    if (menuPlanBadge) {
      const st = getStatus();
      if (st.isExpired) {
        menuPlanBadge.textContent = en ? 'Expired' : 'פג תוקף';
        menuPlanBadge.className = 'bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-full';
      } else if (st.isTrial) {
        menuPlanBadge.textContent = en ? `${st.daysLeft}d Trial` : `${st.daysLeft} ימי ניסיון`;
        menuPlanBadge.className = 'bg-amber-500 text-slate-950 text-[10px] px-2 py-0.5 rounded-full';
      } else {
        menuPlanBadge.textContent = en ? st.plan.badge_en : st.plan.badge_he;
        menuPlanBadge.className = 'bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full';
      }
    }
  }

  function refreshUi() {
    renderTopBanner();
    renderOwnerAccountBadges();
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
  }

  return {
    PLANS,
    init,
    syncServerClock,
    syncAuthSession,
    getStatus,
    canWrite,
    canUseFeature,
    canAddResource,
    canRoleLogin,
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
    getCurrentAuthUser: () => currentAuthUser
  };
})();
