// MultiOrder App Features v1.0 (Neutral White-Label Edition)
// ==================== SAFE SELF-CONTAINED URL & SHARE FALLBACKS ====================
function safeGetAppBaseUrl() {
  try {
    return (window.location.origin + window.location.pathname).replace(/\/index\.html$/i, '/');
  } catch (e) {
    return '';
  }
}

function openWhatsAppUrlSafe(msg, phone = '') {
  const cleanPhone = String(phone || '').replace(/[^0-9]/g, '');
  const base = cleanPhone ? `https://wa.me/${cleanPhone}` : 'https://wa.me/';
  const url = `${base}?text=${encodeURIComponent(msg)}`;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone) {
    window.location.href = url;
    return;
  }
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = url;
  }
}

if (typeof window.getAppBaseUrl !== 'function') {
  window.getAppBaseUrl = safeGetAppBaseUrl;
}
function safeMatchesSmartSearch(haystack, rawQuery) {
  if (typeof window.matchesSmartSearch === 'function') {
    return window.matchesSmartSearch(haystack, rawQuery);
  }
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) return true;
  return String(haystack || '').toLowerCase().includes(q);
}
if (typeof window.shareAppFromMenu !== 'function') {
  window.shareAppFromMenu = async function() {
    const appUrl = safeGetAppBaseUrl();
    const shareTitle = `${getBrandCompanyName()} • MultiOrder`;
    const shareText = `מערכת הניהול של ${getBrandCompanyName()} • MultiOrder`;
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: appUrl });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    openWhatsAppUrlSafe(`${shareText}\n🔗 ${appUrl}`);
  };
}
if (typeof window.copyAppLinkFromMenu !== 'function') {
  window.copyAppLinkFromMenu = function() {
    const appUrl = safeGetAppBaseUrl();
    const btn = document.getElementById('menuCopyAppLinkBtn');
    const markCopied = () => {
      if (!btn) return;
      btn.textContent = '✅ הועתק!';
      setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy Link' : '📋 העתק קישור'; }, 2200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(appUrl).then(markCopied).catch(() => {});
    }
  };
}

// ==================== WHATSAPP DIRECT LINK & SMART AUTO-PLACEMENT ====================
let lastParsedWhatsAppData = null;

function openWhatsAppHubModal(defaultTab = 'intake') {
  switchWhatsAppHubTab(defaultTab);
  populateWaLinkRegions();
  const autoBox = document.getElementById('waAutomationTemplateBox');
  if (autoBox) {
    autoBox.textContent = `${safeGetAppBaseUrl()}?wa_text={טקסט_ההודעה}&autosave=1`;
  }
  analyzeWhatsAppText();
  document.getElementById('whatsappHubModal').classList.remove('hidden');
}

function closeWhatsAppHubModal() {
  document.getElementById('whatsappHubModal').classList.add('hidden');
  flushPendingSyncIfIdle();
}

function switchWhatsAppHubTab(tab) {
  const intakeBtn = document.getElementById('watab-intake');
  const linksBtn = document.getElementById('watab-links');
  const intakePanel = document.getElementById('wapanel-intake');
  const linksPanel = document.getElementById('wapanel-links');
  if (tab === 'intake') {
    intakeBtn.className = 'py-2 px-2 rounded-lg bg-emerald-600 text-white shadow-sm transition';
    linksBtn.className = 'py-2 px-2 rounded-lg text-slate-600 hover:bg-white/70 transition';
    intakePanel.classList.remove('hidden');
    linksPanel.classList.add('hidden');
  } else {
    linksBtn.className = 'py-2 px-2 rounded-lg bg-emerald-600 text-white shadow-sm transition';
    intakeBtn.className = 'py-2 px-2 rounded-lg text-slate-600 hover:bg-white/70 transition';
    linksPanel.classList.remove('hidden');
    intakePanel.classList.add('hidden');
  }
}

async function pasteWhatsAppFromClipboard() {
  const hint = document.getElementById('waClipboardHint');
  const ta = document.getElementById('waIncomingTextarea');
  if (hint) hint.classList.add('hidden');
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      const clipText = await navigator.clipboard.readText();
      if (clipText && clipText.trim()) {
        ta.value = clipText.trim();
        analyzeWhatsAppText();
        return;
      }
    }
  } catch (err) {}
  if (hint) hint.classList.remove('hidden');
  if (ta) ta.focus();
}

function parseWhatsAppFaultMessage(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) return null;

  // Clean WhatsApp forwarded headers and timestamps
  let cleaned = raw
    .replace(/^(הודעה שהועברה|Forwarded message|Forwarded)[:\s-]*/gim, '')
    .replace(/^\[\d{1,2}[:.]\d{2}[^\]]*\]\s*[^:]+:\s*/gm, '')
    .trim();

  const lower = cleaned.toLowerCase();

  // 1. Detect Town from known towns
  const allTowns = getTownsForRegion('ALL').filter(t => t && t !== 'כללי' && t !== 'ללא יישוב');
  let matchedTown = '';
  // Sort longer town names first so "שערי תקווה" matches before shorter substrings
  const sortedTowns = [...allTowns].sort((a, b) => b.length - a.length);
  for (const town of sortedTowns) {
    if (cleaned.includes(town)) {
      matchedTown = town;
      break;
    }
  }

  // 2. Match Kindergarten against gardensList with scoring
  let bestGarden = null;
  let bestScore = 0;

  for (const g of gardensList) {
    let score = 0;
    const fullDisplay = gardenDisplayTitle(g);
    const baseName = stripTownSuffix(g.name, g.town);
    const bareName = baseName.replace(/^(גן|מעון)\s+/g, '').trim();

    if (fullDisplay && cleaned.includes(fullDisplay)) {
      score += 100;
    } else if (baseName && baseName.length >= 3 && cleaned.includes(baseName)) {
      score += 75;
    } else if (bareName && bareName.length >= 2) {
      // Match "בגן שקד" / "לגן שקד" / "מגן שקד" / "גן שקד" / "בשקד"
      const patterns = [
        `גן ${bareName}`,
        `בגן ${bareName}`,
        `לגן ${bareName}`,
        `מגן ${bareName}`,
        `מעון ${bareName}`,
        `במעון ${bareName}`
      ];
      if (patterns.some(p => cleaned.includes(p))) {
        score += 65;
      } else if (matchedTown && g.town === matchedTown && cleaned.includes(bareName)) {
        score += 55;
      }
    }

    if (score > 0 && matchedTown && g.town === matchedTown) {
      score += 30;
    }

    if (score > bestScore) {
      bestScore = score;
      bestGarden = g;
    }
  }

  // 3. Resolve Town, Region & Assignee
  const resolvedTown = (bestGarden && bestGarden.town) || matchedTown || '';
  let matchedRegion = (bestGarden && bestGarden.region) || '';
  if (!matchedRegion && resolvedTown) {
    matchedRegion = inferRegionFromTown(resolvedTown);
  }
  if (!matchedRegion) {
    for (const r of getAllRegions()) {
      if (cleaned.includes(r)) {
        matchedRegion = r;
        break;
      }
    }
  }
  const finalRegion = matchedRegion || regionsList[0] || getDefaultRegionName();
  const assignedTo = getRegionalAssignee(finalRegion);

  // 4. Detect Category dynamically per active industry template
  const category = (window.TenantEngine && window.TenantEngine.guessCategory)
    ? window.TenantEngine.guessCategory(cleaned)
    : 'כללי';

  // 5. Detect Priority
  let priority = 'רגילה';
  if (['דחוף', 'דחופה', 'בהול', 'סכנה', 'בטיחות', 'הצפה', 'אין מים', 'אין חשמל', 'קצר', 'שער פתוח', 'לא ננעל'].some(w => lower.includes(w))) {
    priority = 'דחופה';
  } else if (['גבוהה', 'חשוב', 'בהקדם', 'תקוע'].some(w => lower.includes(w))) {
    priority = 'גבוהה';
  }

  // 6. Extract clean fault title
  let title = cleaned;
  const explicitFaultMatch = cleaned.match(/(?:תקלה|מהות התקלה|תיאור|בעיה)\s*:\s*([^\n]+)/i);
  if (explicitFaultMatch && explicitFaultMatch[1]) {
    title = explicitFaultMatch[1].trim();
  } else {
    // Strip greeting & garden/town prefix so title is crisp and readable
    title = title
      .replace(/^(היי|שלום|בוקר טוב|צהריים טובים|ערב טוב)\s*(צוות|מנהל)?[,!\s-]*/i, '')
      .replace(/^(התקשרה הגננת מ|הגננת מ|הודעה מ|דיווח מ)/i, '')
      .trim();

    if (bestGarden) {
      const disp = gardenDisplayTitle(bestGarden);
      const base = stripTownSuffix(bestGarden.name, bestGarden.town);
      const bare = base.replace(/^(גן|מעון)\s+/g, '').trim();
      [disp, base, `בגן ${bare}`, `לגן ${bare}`, `מגן ${bare}`, `גן ${bare}`].forEach(tok => {
        if (tok) {
          title = title.split(tok).join(' ');
        }
      });
    }
    if (resolvedTown) {
      [`ב${resolvedTown}`, `מ${resolvedTown}`, `ל${resolvedTown}`, resolvedTown].forEach(tok => {
        if (tok) {
          title = title.split(tok).join(' ');
        }
      });
    }
    title = title
      .replace(/^[,\-–:\s]+|[,\-–:\s]+$/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  if (!title || title.length < 2) {
    title = cleaned.slice(0, 80);
  }
  if (title.length > 90) {
    title = title.slice(0, 87) + '...';
  }

  // Try to extract custom garden name if not in directory
  let customGardenName = '';
  if (!bestGarden) {
    const gMatch = cleaned.match(/(?:גן|מעון)\s+[א-ת"'״׳\-]{2,20}/);
    if (gMatch) {
      customGardenName = gMatch[0].trim();
    }
  }

  return {
    rawText: cleaned,
    garden: bestGarden,
    customGardenName,
    town: resolvedTown,
    region: finalRegion,
    category,
    priority,
    title,
    assignedTo,
    isExactGardenMatch: Boolean(bestGarden)
  };
}

function analyzeWhatsAppText() {
  const ta = document.getElementById('waIncomingTextarea');
  const badge = document.getElementById('waMatchConfidenceBadge');
  const prevReg = document.getElementById('waPrevRegion');
  const prevTown = document.getElementById('waPrevTown');
  const prevGarden = document.getElementById('waPrevGarden');
  const prevCatPrio = document.getElementById('waPrevCatPrio');
  const prevAssignee = document.getElementById('waPrevAssignee');
  const prevTitle = document.getElementById('waPrevTitle');

  const parsed = parseWhatsAppFaultMessage(ta ? ta.value : '');
  lastParsedWhatsAppData = parsed;

  if (!parsed) {
    if (badge) {
      badge.textContent = 'ממתין להודעה';
      badge.className = 'text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700';
    }
    if (prevReg) prevReg.textContent = '—';
    if (prevTown) prevTown.textContent = '—';
    if (prevGarden) prevGarden.textContent = '—';
    if (prevCatPrio) prevCatPrio.textContent = '—';
    if (prevAssignee) prevAssignee.textContent = '—';
    if (prevTitle) prevTitle.textContent = '—';
    return;
  }

  if (parsed.isExactGardenMatch) {
    badge.textContent = `✅ זוהה ${moLbl('siteShort', 'יעד')} מדויק!`;
    badge.className = 'text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300';
  } else if (parsed.town) {
    badge.textContent = '📍 זוהה יישוב ואזור';
    badge.className = 'text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300';
  } else {
    badge.textContent = `⚠️ בחר ${moLbl('siteShort', 'יעד')} ידנית בשיבוץ`;
    badge.className = 'text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200';
  }

  prevReg.textContent = parsed.region || '—';
  prevTown.textContent = parsed.town || 'לא צוין יישוב';
  prevGarden.textContent = parsed.garden
    ? gardenNameWithAddressText(parsed.garden)
    : (parsed.customGardenName ? `${parsed.customGardenName} (${moLbl('siteShort', 'יעד')} חדש)` : `לא זוהה ${moLbl('siteShort', 'יעד')} — ייבחר בטופס`);
  prevCatPrio.textContent = `${parsed.category} • ${parsed.priority}`;
  prevAssignee.textContent = parsed.assignedTo || '—';
  prevTitle.textContent = parsed.title || '—';
}

function openPreFilledNewTicketFromParsed(parsed) {
  if (!parsed) return;
  const runOpen = () => {
    populateNewTicketRegions(parsed.region || 'ALL');

    const qs = document.getElementById('ntQuickSearch');
    if (qs) qs.value = '';

    if (parsed.garden) {
      populateNewTicketTowns(parsed.garden.town || 'ALL');
      populateNewTicketGardens(parsed.garden.id);
    } else {
      populateNewTicketTowns(parsed.town || 'ALL');
      populateNewTicketGardens();
      if (parsed.customGardenName) {
        const sel = document.getElementById('ntGardenSelect');
        sel.value = '__CUSTOM__';
        onGardenSelectChange();
        document.getElementById('ntCustomGarden').value = parsed.customGardenName;
      }
      if (parsed.town) {
        const townSel = document.getElementById('ntTownSelect');
        const townInp = document.getElementById('ntTown');
        if (townSel && townSel.value !== parsed.town) {
          townSel.value = '__CUSTOM__';
          if (townInp) {
            townInp.classList.remove('hidden');
            townInp.required = true;
            townInp.value = parsed.town;
          }
        }
      }
    }

    const catSel = document.getElementById('ntCategory');
    if (catSel && parsed.category) catSel.value = parsed.category;

    const prioSel = document.getElementById('ntPriority');
    if (prioSel && parsed.priority) prioSel.value = parsed.priority;

    const titleInp = document.getElementById('ntTitle');
    if (titleInp && parsed.title) titleInp.value = parsed.title;

    const descInp = document.getElementById('ntDescription');
    if (descInp && parsed.rawText) {
      descInp.value = `התקבל מווצאפ: "${parsed.rawText}"`;
    }

    const assignedSel = document.getElementById('ntAssigned');
    if (assignedSel) {
      const targetReg = (parsed.garden && parsed.garden.region) || parsed.region || 'ALL';
      const targetAssignee = parsed.assignedTo || getRegionalAssignee(targetReg);
      assignedSel.innerHTML = buildAssigneeSelectOptionsHtml(targetReg, targetAssignee);
      if (targetAssignee && Array.from(assignedSel.options).some(o => o.value === targetAssignee)) {
        assignedSel.value = targetAssignee;
      }
    }

    configureNewTicketModalRoleUi();
    document.getElementById('newTicketModal').classList.remove('hidden');
  };

  if (!canOpenTickets()) {
    openPinUnlockModal(runOpen, 'teacher', false);
  } else {
    runOpen();
  }
}

function applyParsedWhatsAppToForm() {
  const parsed = lastParsedWhatsAppData || parseWhatsAppFaultMessage(document.getElementById('waIncomingTextarea')?.value);
  if (!parsed) {
    document.getElementById('waIncomingTextarea')?.focus();
    return;
  }
  closeWhatsAppHubModal();
  openPreFilledNewTicketFromParsed(parsed);
}

async function createTicketDirectlyFromParsed(parsed, showBanner = true) {
  if (!parsed) return false;
  const gardenLabel = parsed.garden
    ? gardenTicketKey(parsed.garden)
    : (parsed.customGardenName ? gardenDisplayTitle({ name: parsed.customGardenName, town: parsed.town || 'כללי' }) : '');

  if (!gardenLabel) {
    openPreFilledNewTicketFromParsed(parsed);
    return false;
  }

  const newObj = {
    id: generateUniqueTicketId(),
    town: parsed.town || (parsed.garden && parsed.garden.town) || 'כללי',
    kindergarten: gardenLabel,
    category: parsed.category || 'כללי',
    title: parsed.title || `${moLbl('task', 'משימה')} מווצאפ`,
    description: `התקבל מווצאפ: "${parsed.rawText}"`,
    priority: parsed.priority || 'רגילה',
    status: 'פתוחה',
    assigned_to: parsed.assignedTo || getRegionalAssignee(parsed.region),
    materials: [],
    photo_before: '',
    photo_after: '',
    notes: '',
    created_at: new Date().toISOString()
  };

  await saveTicket(newObj);

  if (showBanner) {
    const banner = document.getElementById('waAutoBanner');
    const bTitle = document.getElementById('waAutoBannerTitle');
    const bDesc = document.getElementById('waAutoBannerDesc');
    if (banner && bTitle && bDesc) {
      bTitle.textContent = `✅ נקלט ${moLbl('task', 'משימה')} מווצאפ ושובץ באזור ${parsed.region}!`;
      bDesc.textContent = `${gardenNameWithAddressText(parsed.garden, gardenLabel, parsed.town)} • ${newObj.title} (שויך ל-${newObj.assigned_to})`;
      banner.classList.remove('hidden');
    }
  }
  return true;
}

async function quickSaveParsedWhatsAppDirect() {
  const parsed = lastParsedWhatsAppData || parseWhatsAppFaultMessage(document.getElementById('waIncomingTextarea')?.value);
  if (!parsed) {
    document.getElementById('waIncomingTextarea')?.focus();
    return;
  }
  if (!parsed.garden && !parsed.customGardenName) {
    closeWhatsAppHubModal();
    openPreFilledNewTicketFromParsed(parsed);
    return;
  }
  const doSave = async () => {
    closeWhatsAppHubModal();
    document.getElementById('waIncomingTextarea').value = '';
    await createTicketDirectlyFromParsed(parsed, true);
  };
  if (!canOpenTickets()) {
    openPinUnlockModal(doSave, 'teacher', false);
  } else {
    await doSave();
  }
}

// Outbound WhatsApp Direct Link Helpers
function populateWaLinkRegions() {
  const regSel = document.getElementById('waLinkRegionSelect');
  if (!regSel) return;
  const regions = getAllRegions();
  regSel.innerHTML = `<option value="ALL">כל האזורים</option>` +
    regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
  populateWaLinkGardens();
}

function populateWaLinkGardens() {
  const regVal = document.getElementById('waLinkRegionSelect')?.value || 'ALL';
  const gSel = document.getElementById('waLinkGardenSelect');
  if (!gSel) return;
  const list = regVal === 'ALL' ? gardensList : gardensList.filter(g => g.region === regVal);
  gSel.innerHTML = list.map(g => `<option value="${escapeAttr(g.id)}">${escapeHtml(gardenNameWithAddressText(g))}</option>`).join('');
  updateWaGeneratedLinkPreview();
}

function buildGardenDirectReportUrl(gardenId) {
  return `${safeGetAppBaseUrl()}?new=1&garden=${encodeURIComponent(gardenId)}`;
}

function updateWaGeneratedLinkPreview() {
  const gId = document.getElementById('waLinkGardenSelect')?.value;
  const box = document.getElementById('waGeneratedLinkBox');
  if (!box) return;
  box.textContent = gId ? buildGardenDirectReportUrl(gId) : `${safeGetAppBaseUrl()}?new=1`;
}

function sendGardenDirectWhatsAppById(gardenId) {
  const g = gardensList.find(x => x.id === gardenId);
  const url = buildGardenDirectReportUrl(gardenId);
  const label = g ? gardenNameWithAddressText(g) : moLbl('site', 'יעד');
  const msg = isEnUi()
    ? [
        `*Direct Link — ${moLbl('taskNew', 'New Request')} • ${getBrandCompanyName()}* ${moProfile().icon || ''}`,
        `${moSiteIcon()} *${moLbl('site', 'Location')}:* ${label}`,
        `Tap below to submit a ${moLbl('task', 'request')} directly for this location:`,
        url
      ].join('\n')
    : [
        `*קישור ישיר ל${moLbl('taskNew', 'פתיחת משימה')} • ${getBrandCompanyName()}* ${moProfile().icon || ''}`,
        `${moSiteIcon()} *${moLbl('site', 'יעד')}:* ${label}`,
        `לפתיחה מהירה של ${moLbl('task', 'משימה')} יש ללחוץ על הקישור הבא:`,
        url
      ].join('\n');
  openWhatsAppUrlSafe(msg);
}

function sendSelectedGardenLinkToWhatsApp() {
  const gId = document.getElementById('waLinkGardenSelect')?.value;
  if (!gId) return;
  sendGardenDirectWhatsAppById(gId);
}

function copySelectedGardenLink() {
  const box = document.getElementById('waGeneratedLinkBox');
  if (!box || !box.textContent) return;
  const val = box.textContent;
  const done = () => {
    const btn = document.getElementById('waCopyLinkBtn');
    if (btn) {
      btn.innerHTML = isEnUi() ? '<span>✅</span><span>Copied!</span>' : '<span>✅</span><span>הועתק!</span>';
      setTimeout(() => { btn.innerHTML = isEnUi() ? '<span>📋</span><span>Copy Link</span>' : '<span>📋</span><span>העתק קישור</span>'; }, 2200);
    }
  };
  const fb = () => { try { const ta = document.createElement('textarea'); ta.value = val; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done(); } catch (e) {} };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).then(done).catch(fb);
  else fb();
}

function sendSecretaryPortalWhatsApp() {
  const url = `${safeGetAppBaseUrl()}?new=1`;
  const msg = isEnUi()
    ? [
        `*${moLbl('domainAction', 'Operations')} Portal • ${getBrandCompanyName()}* ${moProfile().icon || ''}`,
        `Direct link to submit a ${moLbl('task', 'request')} for any location or region:`,
        url
      ].join('\n')
    : [
        `*מערכת ${moLbl('domainAction', 'ניהול')} • ${getBrandCompanyName()}* ${moProfile().icon || ''}`,
        `קישור ישיר ל${moLbl('taskNew', 'פתיחת משימה')} עבור כל ה${moLbl('sites', 'יעדים')} והאזורים:`,
        url
      ].join('\n');
  openWhatsAppUrlSafe(msg);
}

function copyAutomationTemplate() {
  const box = document.getElementById('waAutomationTemplateBox');
  if (!box || !box.textContent) return;
  const val = box.textContent;
  const done = () => {
    const btn = document.getElementById('waCopyAutoBtn');
    if (btn) {
      btn.textContent = isEnUi() ? '✅ Copied!' : '✅ הועתק!';
      setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy Template' : '📋 העתק תבנית'; }, 2200);
    }
  };
  const fb = () => { try { const ta = document.createElement('textarea'); ta.value = val; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done(); } catch (e) {} };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(val).then(done).catch(fb);
  else fb();
}

let _pendingIncomingUrlSearch = '';

async function flushPendingIncomingUrlParams() {
  if (!isAuthenticatedSession || !_pendingIncomingUrlSearch) return;
  const savedSearch = _pendingIncomingUrlSearch;
  _pendingIncomingUrlSearch = '';
  await handleIncomingUrlParams(savedSearch);
}

async function handleIncomingUrlParams(overrideSearch = '') {
  const rawSearch = overrideSearch || window.location.search;
  const params = new URLSearchParams(rawSearch);
  if (!params || Array.from(params.keys()).length === 0) return;

  const ticketParam = params.get('ticket');
  const waTextParam = params.get('wa_text') || params.get('text');
  const isNewParam = params.get('new');
  const openParam = params.get('open');
  const gardenParam = params.get('garden');
  const townParam = params.get('town');
  const regionParam = params.get('region');
  const titleParam = params.get('title');
  const priorityParam = params.get('priority');
  const autoSaveParam = params.get('autosave');

  if (!overrideSearch) {
    try {
      window.history.replaceState({}, document.title, safeGetAppBaseUrl());
    } catch (e) {}
  }

  // SECURITY: Never open work orders or auto-create tickets before PIN authentication!
  if (!isAuthenticatedSession) {
    _pendingIncomingUrlSearch = params.toString();
    return;
  }

  if (openParam === 'route') {
    if (editMode !== 'teacher' && typeof openDailyRouteModal === 'function') {
      openDailyRouteModal('route');
    }
    return;
  }

  if (ticketParam) {
    const found = tickets.find(t => String(t.id).toLowerCase() === String(ticketParam).trim().toLowerCase());
    if (found && editMode !== 'teacher') {
      openWorkModal(found.id);
    }
    return;
  }

  if (waTextParam) {
    const parsed = parseWhatsAppFaultMessage(waTextParam);
    if (parsed) {
      if (autoSaveParam === '1' && canOpenTickets() && (parsed.garden || parsed.customGardenName)) {
        await createTicketDirectlyFromParsed(parsed, true);
      } else {
        openPreFilledNewTicketFromParsed(parsed);
      }
    }
    return;
  }

  if (isNewParam === '1' || gardenParam) {
    let matchedGarden = null;
    if (gardenParam) {
      matchedGarden = gardensList.find(g => g.id === gardenParam) || findGardenRecord(gardenParam, townParam || '');
    }
    const syntheticParsed = {
      rawText: titleParam || '',
      garden: matchedGarden,
      customGardenName: (!matchedGarden && gardenParam) ? gardenParam : '',
      town: (matchedGarden && matchedGarden.town) || townParam || '',
      region: (matchedGarden && matchedGarden.region) || regionParam || (townParam ? inferRegionFromTown(townParam) : (regionsList[0] || getDefaultRegionName())),
      category: 'כללי',
      priority: priorityParam || 'רגילה',
      title: titleParam || '',
      assignedTo: getRegionalAssignee((matchedGarden && matchedGarden.region) || regionParam || regionsList[0] || getDefaultRegionName()),
      isExactGardenMatch: Boolean(matchedGarden)
    };
    openPreFilledNewTicketFromParsed(syntheticParsed);
  }
}

// ==================== LAZY LOADER SHIM: REPORT SCANNER (mod-scanner.js) ====================
function loadExternalScriptOnce(url) {
  if (typeof window.loadScriptSafeOnce === 'function') return window.loadScriptSafeOnce(url);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => { if (s.parentNode) s.parentNode.removeChild(s); reject(new Error('שגיאה בטעינת רכיב מהרשת')); };
    document.head.appendChild(s);
  });
}

let _modScannerLoaded = false;
async function ensureScannerModuleLoaded() {
  if (_modScannerLoaded) return true;
  await loadExternalScriptOnce('./mod-scanner.js?v=multiorder-v58');
  _modScannerLoaded = true;
  return true;
}

function openReportScannerModal() {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('report_scanner', true)) return;
  ensureScannerModuleLoaded()
    .then(() => { if (_modScannerLoaded && typeof openReportScannerModal === 'function') openReportScannerModal(); })
    .catch((err) => alert((err && err.message) || 'לא ניתן לטעון את סורק הדוחות — בדוק חיבור לרשת'));
}

function closeReportScannerModal() {
  document.getElementById('reportScannerModal')?.classList.add('hidden');
  flushPendingSyncIfIdle();
}

// ==================== INIT & SAVE TICKETS ====================
async function initApp() {
  if (window.I18n && window.I18n.init) {
    window.I18n.init();
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  // Capture ?join=INVITE_CODE early for direct passwordless team onboarding (no registration required)
  let _directJoinCode = '';
  try {
    const _urlParams = new URLSearchParams(window.location.search);
    const _urlJoinCode = (_urlParams.get('join') || '').trim();
    if (_urlJoinCode) {
      _directJoinCode = _urlJoinCode;
      try { sessionStorage.setItem('mo_pending_join_code_v1', _urlJoinCode); } catch (e) {}
      _urlParams.delete('join');
      const _remSearch = _urlParams.toString();
      const _nextUrl = safeGetAppBaseUrl() + (_remSearch ? ('?' + _remSearch) : '');
      window.history.replaceState({}, document.title, _nextUrl);
    } else {
      _directJoinCode = (sessionStorage.getItem('mo_pending_join_code_v1') || '').trim();
    }
  } catch (e) {}

  if (window.BillingEngine && window.BillingEngine.init) {
    await window.BillingEngine.init(typeof sb !== 'undefined' ? sb : null);
  }

  const _signedInUser = (window.BillingEngine && window.BillingEngine.getCurrentAuthUser)
    ? window.BillingEngine.getCurrentAuthUser()
    : null;

  // 0a. DIRECT TEAM INVITE JOIN — connects immediately to the existing company without requiring Email/Google sign-up!
  let _justJoinedTeam = false;
  if (_directJoinCode && window.TenantEngine) {
    try { sessionStorage.removeItem('mo_pending_join_code_v1'); } catch (e) {}
    try {
      await window.TenantEngine.joinOrgByInviteCode(
        typeof sb !== 'undefined' ? sb : null,
        _directJoinCode,
        { asTeamMember: !_signedInUser }
      );
      _justJoinedTeam = true;
      if (window.BillingEngine && window.BillingEngine.refreshUi) {
        window.BillingEngine.refreshUi();
      }
    } catch (err) {
      if (!_signedInUser) {
        if (window.BillingEngine && window.BillingEngine.showAccountAuthGate) {
          window.BillingEngine.showAccountAuthGate('welcome');
        }
        if (window.TenantEngine.openQuickJoinModal) {
          window.TenantEngine.openQuickJoinModal(_directJoinCode);
          const errEl = document.getElementById('quickJoinError');
          if (errEl) {
            errEl.textContent = '❌ ' + ((err && err.message) || 'לא ניתן היה להצטרף עם קוד ההזמנה — בדוק ונסה שוב');
            errEl.classList.remove('hidden');
          }
        }
        return;
      }
      window.TenantEngine.openSetupScreen('join', _directJoinCode);
      return;
    }
  }

  // 0b. WELCOME / AUTH GATE (Allows Cloud Account Sign-In, Guest Free Mode, OR Invited Team Member)
  const _isGuestOrg = Boolean(window.TenantEngine && window.TenantEngine.isGuestMode && window.TenantEngine.isGuestMode());
  const _isTeamInviteOrg = Boolean(window.TenantEngine && window.TenantEngine.isTeamInviteMode && window.TenantEngine.isTeamInviteMode());

  if (!_signedInUser && !_isGuestOrg && !_isTeamInviteOrg) {
    if (window.BillingEngine && window.BillingEngine.showAccountAuthGate) {
      window.BillingEngine.showAccountAuthGate('welcome');
    }
    return;
  }
  if (window.BillingEngine && window.BillingEngine.hideAccountAuthGate) {
    window.BillingEngine.hideAccountAuthGate();
  }

  // 0c. If user just signed in/up from Guest Mode -> migrate local guest data cleanly to cloud!
  if (_signedInUser && _isGuestOrg && window.BillingEngine && window.BillingEngine.migrateGuestWorkspaceToCloud) {
    await window.BillingEngine.migrateGuestWorkspaceToCloud();
  }

  // 1. Multi-Industry & White-Label Onboarding if no workspace is active on this device
  if (window.TenantEngine) {
    if (sb) {
      await window.TenantEngine.syncTemplatesFromCloud(sb);
    }
    if (!window.TenantEngine.getActiveOrg()) {
      window.TenantEngine.openSetupScreen('create');
      return;
    }
    window.TenantEngine.applyBrandingToDom();
  }

  loadLocalCache();
  // When a team member joins fresh via invite link, pull the company's live PINs & data from cloud BEFORE showing the role PIN screen
  if (_justJoinedTeam && _isTeamInviteOrg) {
    await syncFromCloud(false);
  }
  initEditModeState();
  if (typeof initMobileDoubleBackExitGuard === 'function') {
    initMobileDoubleBackExitGuard();
  }
  updateOfflineQueueBanner();
  syncDirectoryControls();
  renderAll();
  if (typeof restoreDailyRouteIfPinned === 'function') {
    restoreDailyRouteIfPinned();
  }
  setupRealtime();
  if (!(_justJoinedTeam && _isTeamInviteOrg)) {
    await syncFromCloud(!_isTeamInviteOrg);
  }
  if (typeof restoreDailyRouteIfPinned === 'function') {
    restoreDailyRouteIfPinned();
  }
  await handleIncomingUrlParams();

  // If user just signed in/up from Guest Mode to upgrade -> open Billing modal automatically
  try {
    const _postAuthPlan = sessionStorage.getItem('mo_post_auth_open_billing_v1');
    if (_postAuthPlan && _signedInUser && window.BillingEngine && window.BillingEngine.openBillingModal) {
      sessionStorage.removeItem('mo_post_auth_open_billing_v1');
      setTimeout(() => window.BillingEngine.openBillingModal(), 250);
    }
  } catch (e) {}

  if (!window._moBgSyncListenersBound) {
    window._moBgSyncListenersBound = true;
    setInterval(() => {
      if (!document.hidden) requestBackgroundSync();
    }, 60000);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) requestBackgroundSync();
    });

    window.addEventListener('online', () => {
      requestBackgroundSync();
    });

    // v58: immediate offline feedback (was online-only)
    window.addEventListener('offline', () => {
      if (typeof updateOfflineQueueBanner === 'function') updateOfflineQueueBanner();
      if (typeof setSyncState === 'function') {
        setSyncState('offline', isEnUi()
          ? 'No connection — work is saved on this device and will sync when reception returns.'
          : 'אין קליטה — העבודה נשמרת במכשיר ותסתנכרן כשהקליטה תחזור.');
      }
    });
  }
}

async function manualRefresh() {
  const icon = document.getElementById('refreshIcon');
  icon.classList.add('animate-spin');
  await syncFromCloud(true);
  setTimeout(() => icon.classList.remove('animate-spin'), 400);
}

async function saveTicket(ticketObj, undoLabel = '', closedByOverride = '') {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  await flushPreviousUndoIfPending();
  const idx = tickets.findIndex(t => t.id === ticketObj.id);
  const isNew = idx < 0;
  const prevStatus = idx >= 0 ? tickets[idx].status : '';
  const defaultLabel = undoLabel || (isNew ? `נפתח ${moLbl('taskShort', 'פריט')}: ${ticketObj.title}` : `עודכן ${moLbl('taskShort', 'פריט')}: ${ticketObj.title}`);
  const snap = cloneStateSnapshot(defaultLabel);

  const enriched = {
    ...ticketObj,
    created_at: ticketObj.created_at || new Date().toISOString()
  };
  if (idx >= 0) {
    tickets[idx] = enriched;
  } else {
    tickets.unshift(enriched);
  }

  // Record closing audit log (timestamp + actor) when ticket is closed, or clear if reopened
  if (enriched.status === 'טופלה') {
    if (prevStatus !== 'טופלה' || closedByOverride || !getTicketMeta(enriched.id)) {
      recordTicketClosedMeta(enriched.id, closedByOverride || getCurrentActorLabel(enriched));
    }
    if (prevStatus !== 'טופלה') archiveClosedCount++;
  } else if (prevStatus === 'טופלה') {
    clearTicketClosedMeta(enriched.id);
    if (archiveClosedCount > 0) archiveClosedCount--;
  }

  const dbPayload = {
    id: enriched.id,
    town: enriched.town || extractTownFromGarden(enriched.kindergarten),
    kindergarten: enriched.kindergarten,
    category: enriched.category,
    title: enriched.title,
    description: enriched.description || '',
    priority: enriched.priority,
    status: enriched.status,
    assigned_to: enriched.assigned_to,
    materials: enriched.materials || [],
    photo_before: enriched.photo_before || '',
    photo_after: enriched.photo_after || '',
    notes: enriched.notes || ''
  };

  invalidatePerfCaches();
  enqueueOfflineOp({ type: 'upsert_ticket', key: enriched.id, payload: dbPayload });
  if (typeof syncUpcomingScheduleForTicketStatus === 'function') {
    syncUpcomingScheduleForTicketStatus(enriched, prevStatus);
  }
  saveLocalCache();
  syncDirectoryControls();
  renderAll();
  if (enriched.priority === 'דחופה' && enriched.status !== 'טופלה') {
    const prevObj = idx >= 0 ? snap.tickets[idx] : null;
    const becameUrgent = !prevObj || prevObj.priority !== 'דחופה';
    if (becameUrgent) {
      dispatchUrgentTicketAlert(enriched, { fromLocalSave: true });
    }
  }
  startUndoWindow(snap, defaultLabel);
}

// ==================== VIEW MODE DIRECT STATUS ACTIONS (NO PIN REQUIRED) ====================
async function changeTicketStatusDirect(ticketId, newStatus) {
  const t = tickets.find(x => x.id === ticketId);
  if (!t || t.status === newStatus) return;
  await saveTicket({ ...t, status: newStatus });
}

async function markTicketDoneDirect(ticketId) {
  const t = tickets.find(x => x.id === ticketId);
  if (!t || t.status === 'טופלה') return;
  await saveTicket({ ...t, status: 'טופלה' });
}

function switchRole(role, skipRender = false) {
  if (role !== 'admin' && typeof setAdminMapFullscreen === 'function' && isAdminMapFullscreen()) {
    setAdminMapFullscreen(false);
  }
  currentRole = role;
  ['tech', 'lead', 'admin'].forEach(r => {
    const tab = document.getElementById('tab-' + r);
    const view = document.getElementById('view-' + r);
    const hideAdminTab = (r === 'admin' && !isManagerMode());
    if (r === role && !hideAdminTab) {
      tab.className = 'role-tab py-2 px-2 rounded-lg text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 bg-white text-teal-900 shadow-sm';
      view.classList.remove('hidden');
    } else {
      tab.className = `${hideAdminTab ? 'hidden ' : ''}role-tab py-2 px-2 rounded-lg text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 text-teal-100 hover:bg-white/10`;
      view.classList.add('hidden');
    }
  });
  if (role === 'admin' && isManagerMode() && !archiveLoaded) {
    ensureArchiveLoaded(true);
  }
  if (!skipRender) renderAll();
}

function setTechFilter(filter) {
  techFilter = filter;
  ['active', 'open', 'inprog', 'waiting', 'done', 'all'].forEach(f => {
    const btn = document.getElementById('tf-' + f);
    if (!btn) return;
    const isHidden = btn.classList.contains('hidden');
    if (f === filter) {
      btn.className = `${isHidden ? 'hidden ' : ''}tf-btn px-3 py-1.5 rounded-full text-xs font-bold bg-teal-700 text-white shadow-sm whitespace-nowrap`;
    } else {
      btn.className = `${isHidden ? 'hidden ' : ''}tf-btn px-3 py-1.5 rounded-full text-xs font-bold bg-white text-slate-600 border border-slate-200 whitespace-nowrap`;
    }
  });
  if ((filter === 'done' || filter === 'all') && !archiveLoaded) {
    ensureArchiveLoaded(true);
  }
  renderTechView();
}

function setTechViewMode(mode) {
  techViewMode = mode;
  document.getElementById('tvm-grouped').className = mode === 'grouped'
    ? 'px-2.5 py-1.5 rounded-lg bg-teal-700 text-white transition'
    : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
  document.getElementById('tvm-flat').className = mode === 'flat'
    ? 'px-2.5 py-1.5 rounded-lg bg-teal-700 text-white transition'
    : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
  renderTechView();
}

function onTechSortChange() {
  techSortMode = document.getElementById('techSortMode').value;
  renderTechView();
}

function setLeadViewMode(mode) {
  leadViewMode = mode;
  document.getElementById('lvm-grouped').className = mode === 'grouped'
    ? 'px-2.5 py-1.5 rounded-lg bg-teal-700 text-white transition'
    : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
  document.getElementById('lvm-flat').className = mode === 'flat'
    ? 'px-2.5 py-1.5 rounded-lg bg-teal-700 text-white transition'
    : 'px-2.5 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition';
  renderLeadView();
}

function onLeadSortChange() {
  leadSortMode = document.getElementById('leadSortMode').value;
  renderLeadView();
}

function onTeacherRegionFilterChange() {
  const regSel = document.getElementById('teacherRegionFilter');
  const townSel = document.getElementById('teacherTownFilter');
  if (regSel && townSel) {
    const towns = getTownsForRegion(regSel.value);
    townSel.innerHTML = `<option value="ALL">כל היישובים (${towns.length})</option>` +
      towns.map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`).join('');
    townSel.value = 'ALL';
  }
  renderTeacherView();
}

function setTeacherStatusFilter(filter) {
  teacherStatusFilter = filter;
  ['all', 'active', 'open', 'inprog', 'waiting', 'done'].forEach(f => {
    const btn = document.getElementById('tcf-' + f);
    if (!btn) return;
    if (f === filter) {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-bold bg-teal-700 text-white shadow-sm whitespace-nowrap';
    } else {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-bold bg-white text-slate-600 border border-slate-200 whitespace-nowrap';
    }
  });
  if ((filter === 'all' || filter === 'done') && !archiveLoaded && !archiveLoading) {
    ensureArchiveLoaded(true);
  }
  renderTeacherView();
}

function matchesTeacherStatusFilter(t) {
  if (teacherStatusFilter === 'all') return true;
  if (teacherStatusFilter === 'active') return t.status !== 'טופלה';
  if (teacherStatusFilter === 'open') return t.status === 'פתוחה';
  if (teacherStatusFilter === 'inprog') return t.status === 'בטיפול';
  if (teacherStatusFilter === 'waiting') return t.status === 'ממתין לחלק';
  if (teacherStatusFilter === 'done') return t.status === 'טופלה';
  return true;
}

// ==================== BUILDING MANAGER: MY INSTITUTIONS, STEPPER & UPDATES ====================
let activeTeacherUpdateTicketId = null;
let teacherUpdatePhotoDraft = [];

function openPrimaryTeacherNewTicket() {
  const pinned = getValidMyInstitutions();
  if (pinned.length === 1) {
    const g = pinned[0];
    openNewTicketForGarden(g.id, gardenDisplayTitle(g), g.town, g.region);
    return;
  }
  if (pinned.length > 1) {
    const g = pinned[0];
    openNewTicketForGarden(g.id, gardenDisplayTitle(g), g.town, g.region);
    return;
  }
  openNewTicketModal();
}

let miCollapsedRegions = {};
let miCollapsedTowns = {};

function toggleMiRegionCollapse(regName) {
  const cur = miCollapsedRegions[regName] === undefined ? true : Boolean(miCollapsedRegions[regName]);
  miCollapsedRegions[regName] = !cur;
  renderMyInstitutionsModalList();
}

function toggleMiTownCollapse(townKey) {
  const cur = miCollapsedTowns[townKey] === undefined ? true : Boolean(miCollapsedTowns[townKey]);
  miCollapsedTowns[townKey] = !cur;
  renderMyInstitutionsModalList();
}

function openMyInstitutionsModal() {
  miCollapsedRegions = {};
  miCollapsedTowns = {};
  const regSel = document.getElementById('miRegionFilter');
  const searchInp = document.getElementById('miSearchInput');
  if (regSel) {
    const regions = getAllRegions();
    regSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    regSel.value = 'ALL';
  }
  if (searchInp) searchInp.value = '';
  renderMyInstitutionsModalList();
  document.getElementById('myInstitutionsModal')?.classList.remove('hidden');
  setTimeout(() => { if (searchInp) searchInp.focus(); }, 60);
}

function closeMyInstitutionsModal() {
  document.getElementById('myInstitutionsModal')?.classList.add('hidden');
  renderTeacherView();
  flushPendingSyncIfIdle();
}

function renderMyInstitutionsModalList() {
  const summaryBox = document.getElementById('miPinnedSummaryBox');
  const chipsEl = document.getElementById('miPinnedChips');
  const listEl = document.getElementById('miGardensList');
  const countEl = document.getElementById('miMatchCount');
  if (!listEl) return;

  const pinned = getValidMyInstitutions();
  if (summaryBox && chipsEl) {
    if (pinned.length > 0) {
      summaryBox.classList.remove('hidden');
      chipsEl.innerHTML = pinned.map(g => `
        <span class="inline-flex items-center gap-1.5 bg-white border border-amber-300 text-amber-950 text-xs font-extrabold px-2.5 py-1 rounded-xl shadow-2xs">
          <span>⭐ ${escapeHtml(gardenDisplayTitle(g))}</span>
          <button type="button" onclick="togglePinMyInstitution('${escapeAttr(g.id)}')" class="text-amber-700 hover:text-rose-600 font-extrabold" title="הסר הצמדה">✕</button>
        </span>
      `).join('');
    } else {
      summaryBox.classList.add('hidden');
    }
  }

  const regFilter = document.getElementById('miRegionFilter')?.value || 'ALL';
  const q = (document.getElementById('miSearchInput')?.value || '').trim();

  const filtered = gardensList.filter(g => {
    if (regFilter !== 'ALL' && g.region !== regFilter) return false;
    if (q) {
      const hay = `${g.name || ''} ${gardenDisplayTitle(g)} ${g.address || ''} ${g.town || ''} ${g.region || ''}`;
      if (!safeMatchesSmartSearch(hay, q)) return false;
    }
    return true;
  }).sort((a, b) => {
    const pa = isGardenPinnedByTeacher(a.id) ? 1 : 0;
    const pb = isGardenPinnedByTeacher(b.id) ? 1 : 0;
    if (pb !== pa) return pb - pa;
    return gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he');
  });

  if (countEl) countEl.textContent = `${filtered.length} ${escapeHtml(moLbl('sites', 'יעדים'))}`;

  if (!filtered.length) {
    listEl.innerHTML = `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">לא נמצאו ${escapeHtml(moLbl('sites', 'יעדים'))} תואמים לחיפוש</div>`;
    return;
  }

  const autoExpandMi = Boolean(q || regFilter !== 'ALL');
  const miRegMap = new Map();
  filtered.forEach(g => {
    const rName = g.region || 'כללי';
    const tName = (g.town && g.town !== 'כללי') ? g.town : 'ללא יישוב';
    if (!miRegMap.has(rName)) miRegMap.set(rName, { region: rName, towns: new Map(), count: 0 });
    const rNode = miRegMap.get(rName);
    if (!rNode.towns.has(tName)) rNode.towns.set(tName, []);
    rNode.towns.get(tName).push(g);
    rNode.count++;
  });

  const sortedMiRegs = Array.from(miRegMap.values()).sort((a, b) => {
    if (homeRegion) {
      const ah = a.region === homeRegion ? 1 : 0;
      const bh = b.region === homeRegion ? 1 : 0;
      if (ah !== bh) return bh - ah;
    }
    return a.region.localeCompare(b.region, 'he');
  });

  const renderMiGardenBtn = (g) => {
    const isPinned = isGardenPinnedByTeacher(g.id);
    return `
      <button type="button" onclick="togglePinMyInstitution('${escapeAttr(g.id)}')" class="w-full text-right p-2 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isPinned ? 'bg-amber-50 border-amber-400 shadow-xs' : 'bg-white border-slate-200 hover:border-teal-300'}">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(g))}</span>
            ${gardenAddressBadgeHtml(g, g.town)}
          </div>
        </div>
        <span class="shrink-0 px-2.5 py-1 rounded-lg text-xs font-extrabold ${isPinned ? 'bg-amber-400 text-slate-950' : 'bg-slate-100 text-slate-600'}">
          ${isPinned ? '⭐ מוצמד' : '☆ הצמד'}
        </span>
      </button>
    `;
  };

  listEl.innerHTML = sortedMiRegs.map(rNode => {
    const isHome = Boolean(homeRegion && rNode.region === homeRegion);
    const rCol = autoExpandMi ? false : (miCollapsedRegions[rNode.region] === undefined ? true : Boolean(miCollapsedRegions[rNode.region]));
    const townEntries = Array.from(rNode.towns.entries()).sort((a, b) => a[0].localeCompare(b[0], 'he'));
    const singleTown = townEntries.length === 1;
    let body = '';
    if (!rCol) {
      body = `<div class="space-y-1.5 pt-1.5">` + townEntries.map(([tName, list]) => {
        if (singleTown) return list.map(renderMiGardenBtn).join('');
        const tKey = `${rNode.region}::${tName}`;
        const tCol = Boolean(q) ? false : (miCollapsedTowns[tKey] === undefined ? true : Boolean(miCollapsedTowns[tKey]));
        return `
          <div class="bg-white/80 rounded-xl border border-slate-200 overflow-hidden">
            <button type="button" onclick="toggleMiTownCollapse('${escapeAttr(tKey)}')" class="w-full px-3 py-2 flex items-center justify-between gap-2 text-right hover:bg-slate-50 transition">
              <span class="text-xs font-extrabold text-slate-800">📍 ${escapeHtml(tName)} <span class="text-[10px] font-bold text-slate-500">(${list.length})</span></span>
              <span class="text-[11px] font-extrabold text-teal-800">${tCol ? '◀' : '▼'}</span>
            </button>
            ${!tCol ? `<div class="p-1.5 pt-0 space-y-1.5 bg-slate-50/70">${list.map(renderMiGardenBtn).join('')}</div>` : ''}
          </div>
        `;
      }).join('') + `</div>`;
    }
    return `
      <div class="bg-slate-100/90 rounded-xl p-1.5 border ${isHome ? 'border-teal-500/70' : 'border-slate-200'}">
        <button type="button" onclick="toggleMiRegionCollapse('${escapeAttr(rNode.region)}')" class="w-full bg-teal-900 hover:bg-teal-800 text-white px-3 py-2 rounded-lg flex items-center justify-between gap-2 text-right transition">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-extrabold">🗺️ אזור ${escapeHtml(rNode.region)}</span>
            ${isHome ? `<span class="text-[10px] bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded-full font-extrabold">🏠 אזור בית</span>` : ''}
          </div>
          <div class="flex items-center gap-2 text-[11px] font-extrabold shrink-0">
            <span class="bg-white/15 px-2 py-0.5 rounded-md">${rNode.count}</span>
            <span>${rCol ? '◀' : '▼'}</span>
          </div>
        </button>
        ${body}
      </div>
    `;
  }).join('');
}

function buildTeacherTicketProgressStepperHtml(t) {
  const st = t.status || 'פתוחה';
  const isWaiting = st === 'ממתין לחלק';
  const isInProg = st === 'בטיפול';
  const isDone = st === 'טופלה';

  const step1Done = true;
  const step2Done = isDone;
  const step2Active = isInProg || isWaiting;
  const step3Done = isDone;

  const line12Cls = (step2Active || step2Done)
    ? (isWaiting ? 'bg-purple-500' : 'bg-teal-600')
    : 'bg-slate-200';
  const line23Cls = step3Done ? 'bg-emerald-500' : 'bg-slate-200';

  const step2Label = isWaiting ? moStatusLbl('ממתין לחלק') : moStatusLbl('בטיפול');
  const step2DotCls = step2Done
    ? 'bg-emerald-600 text-white border-emerald-600'
    : (isWaiting
        ? 'bg-purple-600 text-white border-purple-600 ring-2 ring-purple-200'
        : (isInProg
            ? 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-200'
            : 'bg-white text-slate-400 border-slate-300'));
  const step2TextCls = step2Done
    ? 'text-emerald-800'
    : (isWaiting ? 'text-purple-900' : (isInProg ? 'text-amber-900' : 'text-slate-400'));

  const step3DotCls = step3Done
    ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-200'
    : 'bg-white text-slate-400 border-slate-300';
  const step3TextCls = step3Done ? 'text-emerald-800' : 'text-slate-400';

  let statusCalloutHtml = '';
  const tplId = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'maintenance';
  if (isWaiting) {
    const missingParts = (Array.isArray(t.materials) ? t.materials : [])
      .map(m => String(m || '').replace(/^חסר:\s*/, '').trim())
      .filter(Boolean);
    const partsDetail = missingParts.length
      ? ` <span class="font-extrabold">(${escapeHtml(missingParts.join(', '))})</span>`
      : '';
    const waitMsg = tplId === 'delivery'
      ? `המשלוח בסטטוס ${moStatusLbl('ממתין לחלק')}${partsDetail} — נעדכן מיד עם תיאום המסירה.`
      : `${moStatusLbl('ממתין לחלק')}${partsDetail} — נעדכן מיד בהמשך הטיפול.`;
    statusCalloutHtml = `
      <div class="mt-2 bg-purple-50 border border-purple-200/90 text-purple-950 rounded-xl px-2.5 py-2 text-[11px] font-bold flex items-start gap-1.5 leading-snug">
        <span class="shrink-0">${moStatusIcon('ממתין לחלק')}</span>
        <span>${waitMsg}</span>
      </div>
    `;
  } else if (isInProg) {
    statusCalloutHtml = `
      <div class="mt-2 bg-amber-50/90 border border-amber-200 text-amber-950 rounded-xl px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
        <span>${moStatusIcon('בטיפול')}</span>
        <span>${moStatusLbl('בטיפול')} — בטיפול פעיל של ${escapeHtml(moLbl('worker', 'איש הצוות'))}.</span>
      </div>
    `;
  } else if (isDone) {
    const meta = getTicketMeta(t.id);
    const closedStr = (meta && meta.closed_at) ? ` בתאריך ${formatDateOnlyShortHe(meta.closed_at)}` : '';
    statusCalloutHtml = `
      <div class="mt-2 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold flex items-center gap-1.5">
        <span>${moStatusIcon('טופלה')}</span>
        <span>${moStatusLbl('טופלה')} בהצלחה${escapeHtml(closedStr)}.</span>
      </div>
    `;
  } else {
    statusCalloutHtml = `
      <div class="mt-2 bg-slate-100/90 border border-slate-200 text-slate-700 rounded-xl px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
        <span>${moStatusIcon('פתוחה')}</span>
        <span>${moStatusLbl('פתוחה')} — נקלט במערכת וישובץ ל${escapeHtml(moLbl('worker', 'איש הצוות'))}.</span>
      </div>
    `;
  }

  return `
    <div class="mt-2.5 pt-2.5 border-t border-slate-200/70">
      <div class="flex items-center justify-between gap-1 px-1">
        <!-- Step 1: Opened -->
        <div class="flex flex-col items-center gap-0.5 shrink-0 min-w-[54px]">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold bg-teal-700 text-white border-teal-700">✓</span>
          <span class="text-[10px] font-extrabold text-teal-900">${escapeHtml(moStatusLbl('פתוחה'))}</span>
        </div>

        <div class="flex-1 h-1 rounded-full ${line12Cls} -mt-3.5"></div>

        <!-- Step 2: In Progress / Waiting Part -->
        <div class="flex flex-col items-center gap-0.5 shrink-0 min-w-[64px]">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${step2DotCls}">
            ${step2Done ? '✓' : (isWaiting ? moStatusIcon('ממתין לחלק') : (isInProg ? moStatusIcon('בטיפול') : '2'))}
          </span>
          <span class="text-[10px] font-extrabold ${step2TextCls}">${step2Label}</span>
        </div>

        <div class="flex-1 h-1 rounded-full ${line23Cls} -mt-3.5"></div>

        <!-- Step 3: Done -->
        <div class="flex flex-col items-center gap-0.5 shrink-0 min-w-[54px]">
          <span class="w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${step3DotCls}">
            ${step3Done ? '✓' : '3'}
          </span>
          <span class="text-[10px] font-extrabold ${step3TextCls}">${escapeHtml(moStatusLbl('טופלה'))}</span>
        </div>
      </div>
      ${statusCalloutHtml}
    </div>
  `;
}

function openTeacherTicketUpdateModal(ticketId) {
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  activeTeacherUpdateTicketId = ticketId;
  teacherUpdatePhotoDraft = [];

  const ctx = resolveTicketContext(t);
  const idEl = document.getElementById('ttuTicketId');
  const gEl = document.getElementById('ttuGardenLabel');
  const titleEl = document.getElementById('ttuTicketTitle');
  const noteInp = document.getElementById('ttuNoteInput');

  if (idEl) idEl.textContent = t.id;
  if (gEl) gEl.textContent = `${moSiteIcon()} ${ctx.displayName || t.kindergarten}`;
  if (titleEl) titleEl.textContent = t.title;
  if (noteInp) noteInp.value = '';
  clearTeacherUpdatePhoto();

  document.getElementById('teacherTicketUpdateModal')?.classList.remove('hidden');
  setTimeout(() => { if (noteInp) noteInp.focus(); }, 60);
}

function closeTeacherTicketUpdateModal() {
  document.getElementById('teacherTicketUpdateModal')?.classList.add('hidden');
  activeTeacherUpdateTicketId = null;
  clearTeacherUpdatePhoto();
  flushPendingSyncIfIdle();
}

function appendTeacherUpdatePreset(presetText) {
  const noteInp = document.getElementById('ttuNoteInput');
  if (!noteInp) return;
  const cur = noteInp.value.trim();
  if (!cur) {
    noteInp.value = presetText;
  } else if (!cur.includes(presetText)) {
    noteInp.value = `${cur}\n${presetText}`;
  }
  noteInp.focus();
}

async function handleTeacherUpdatePhotoUpload(event) {
  const files = Array.from((event.target && event.target.files) || []);
  if (event.target) event.target.value = '';
  if (!files.length) return;

  const remaining = MAX_PHOTOS_PER_SLOT - teacherUpdatePhotoDraft.length;
  if (remaining <= 0) {
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות. כדי להוסיף אחרת, הסר אחת מהתמונות הקיימות.`);
    return;
  }
  const toProcess = files.slice(0, remaining);
  const compressed = await compressFilesListToDataUrls(toProcess);
  if (!compressed.length) {
    alert(isEnUi() ? 'Could not process the selected image. Try a JPG/PNG photo.' : 'לא ניתן היה לעבד את התמונה שנבחרה — נסה צילום אחר.');
    return;
  }
  compressed.forEach(url => {
    if (teacherUpdatePhotoDraft.length < MAX_PHOTOS_PER_SLOT) {
      teacherUpdatePhotoDraft.push(url);
    }
  });
  renderTeacherUpdatePhotoPreview();
  if (files.length > remaining) {
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות (נשמרו ${teacherUpdatePhotoDraft.length} מתוך ${MAX_PHOTOS_PER_SLOT}).`);
  }
}

function removeTeacherUpdatePhoto(idx) {
  if (idx < 0 || idx >= teacherUpdatePhotoDraft.length) return;
  teacherUpdatePhotoDraft.splice(idx, 1);
  renderTeacherUpdatePhotoPreview();
}

function clearTeacherUpdatePhoto() {
  teacherUpdatePhotoDraft = [];
  const cam = document.getElementById('ttuPhotoCameraInput');
  const gal = document.getElementById('ttuPhotoGalleryInput');
  if (cam) cam.value = '';
  if (gal) gal.value = '';
  renderTeacherUpdatePhotoPreview();
}

function renderTeacherUpdatePhotoPreview() {
  const prevEl = document.getElementById('ttuPhotoPreview');
  const clearBtn = document.getElementById('ttuClearPhotoBtn');
  const countBadge = document.getElementById('ttuPhotoCountBadge');
  const actionsRow = document.getElementById('ttuPhotoActionsRow');
  const count = teacherUpdatePhotoDraft.length;

  if (countBadge) {
    countBadge.textContent = `(${count}/${MAX_PHOTOS_PER_SLOT})`;
    countBadge.className = count >= MAX_PHOTOS_PER_SLOT
      ? 'text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded-md'
      : 'text-[11px] font-extrabold text-sky-900 bg-white border border-sky-300 px-1.5 py-0.5 rounded-md';
  }
  if (actionsRow) {
    actionsRow.classList.toggle('opacity-50', count >= MAX_PHOTOS_PER_SLOT);
  }
  if (!prevEl) return;
  if (count > 0) {
    prevEl.innerHTML = `
      <div class="grid grid-cols-3 gap-2 mt-1">
        ${teacherUpdatePhotoDraft.map((src, idx) => `
          <div class="relative group">
            <img onclick="openDraftLightbox('teacher', ${idx})" src="${src}" alt="תמונה נוספת ${idx + 1}" class="w-full h-20 object-cover rounded-xl border border-sky-300 shadow-2xs cursor-pointer" />
            <button type="button" onclick="event.stopPropagation(); removeTeacherUpdatePhoto(${idx})" title="הסר תמונה" class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center shadow">✕</button>
          </div>
        `).join('')}
      </div>
    `;
    if (clearBtn) clearBtn.classList.remove('hidden');
  } else {
    prevEl.innerHTML = '<span class="text-[11px] text-slate-400">אפשר לצלם או לבחור עד 3 תמונות (מצטבר)</span>';
    if (clearBtn) clearBtn.classList.add('hidden');
  }
}

async function submitTeacherTicketUpdate(e) {
  e.preventDefault();
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!activeTeacherUpdateTicketId) return;
  const t = tickets.find(x => x.id === activeTeacherUpdateTicketId);
  if (!t) return;

  const text = (document.getElementById('ttuNoteInput')?.value || '').trim();
  const photo = serializePhotoList(teacherUpdatePhotoDraft);

  if (!text && !photo) {
    alert('נא לכתוב הערה קצרה או לצרף תמונה לפני השליחה.');
    document.getElementById('ttuNoteInput')?.focus();
    return;
  }

  await flushPreviousUndoIfPending();
  const label = `נוסף עדכון לקריאה: ${t.title}`;
  const snap = cloneStateSnapshot(label);

  const prevMeta = (ticketMetaMap[t.id] && typeof ticketMetaMap[t.id] === 'object') ? ticketMetaMap[t.id] : {};
  const prevUpdates = Array.isArray(prevMeta.bm_updates) ? [...prevMeta.bm_updates] : [];
  prevUpdates.push({
    id: makeId('bmu'),
    text,
    photo,
    created_at: new Date().toISOString()
  });

  ticketMetaMap[t.id] = {
    ...prevMeta,
    bm_updates: prevUpdates
  };

  enqueueOfflineOp({
    type: 'upsert_directory',
    key: 'ticket_meta',
    payload: [{ key: 'ticket_meta', value: ticketMetaMap, updated_at: new Date().toISOString() }]
  });

  closeTeacherTicketUpdateModal();
  saveLocalCache();
  renderAll();
  startUndoWindow(snap, label);
}

function buildTicketPhotosStripHtml(t, sizeCls = 'w-12 h-12 rounded-lg', showCaptions = false) {
  if (!t) return '';
  const beforeList = parsePhotoList(t.photo_before);
  const afterList = parsePhotoList(t.photo_after);
  if (!beforeList.length && !afterList.length) return '';

  const tidAttr = escapeAttr(t.id);
  let html = '<div class="flex gap-2 mt-2 flex-wrap">';
  const bShort = moPhotoLbl('beforeShort');
  const aShort = moPhotoLbl('afterShort');
  beforeList.forEach((src, i) => {
    const lbl = beforeList.length > 1 ? `${bShort} ${i + 1}` : bShort;
    html += showCaptions
      ? `<div class="text-center">
           <img onclick="event.stopPropagation(); openTicketPhotosLightbox('${tidAttr}', ${i})" src="${escapeAttr(src)}" class="${sizeCls} object-cover border border-slate-300 cursor-pointer shadow-2xs" title="${lbl}" />
           <span class="block text-[9px] font-bold text-slate-500 mt-0.5">${lbl}</span>
         </div>`
      : `<div class="relative">
           <img onclick="event.stopPropagation(); openTicketPhotosLightbox('${tidAttr}', ${i})" src="${escapeAttr(src)}" class="${sizeCls} object-cover border border-slate-300 cursor-pointer" title="${lbl}" />
           ${beforeList.length > 1 ? `<span class="pointer-events-none absolute bottom-0.5 right-0.5 bg-slate-900/75 text-white text-[9px] font-extrabold px-1 rounded">${i + 1}</span>` : ''}
         </div>`;
  });
  afterList.forEach((src, j) => {
    const globalIdx = beforeList.length + j;
    const lbl = afterList.length > 1 ? `${aShort} ${j + 1}` : aShort;
    html += showCaptions
      ? `<div class="text-center">
           <img onclick="event.stopPropagation(); openTicketPhotosLightbox('${tidAttr}', ${globalIdx})" src="${escapeAttr(src)}" class="${sizeCls} object-cover border-2 border-emerald-500 cursor-pointer shadow-2xs" title="${lbl}" />
           <span class="block text-[9px] font-extrabold text-emerald-700 mt-0.5">${lbl}</span>
         </div>`
      : `<div class="relative">
           <img onclick="event.stopPropagation(); openTicketPhotosLightbox('${tidAttr}', ${globalIdx})" src="${escapeAttr(src)}" class="${sizeCls} object-cover border-2 border-emerald-500 cursor-pointer" title="${lbl}" />
           ${afterList.length > 1 ? `<span class="pointer-events-none absolute bottom-0.5 right-0.5 bg-emerald-700/90 text-white text-[9px] font-extrabold px-1 rounded">${j + 1}</span>` : ''}
         </div>`;
  });
  html += '</div>';
  return html;
}

function renderTeacherTicketCardHtml(ot) {
  const isDone = ot.status === 'טופלה';
  const matsHtml = (ot.materials && ot.materials.length && ot.status !== 'ממתין לחלק')
    ? `<div class="flex flex-wrap gap-1 mt-1.5">${ot.materials.map(m => `<span class="text-[11px] ${m.startsWith('חסר:') ? 'bg-purple-100 text-purple-950 border border-purple-300 font-extrabold' : 'bg-white text-slate-700 border border-slate-200 font-medium'} px-2 py-0.5 rounded-md">${moItemsIcon()} ${escapeHtml(m)}</span>`).join('')}</div>`
    : '';
  const photosHtml = buildTicketPhotosStripHtml(ot, 'w-16 h-16 rounded-xl', true);
  const updatesStripHtml = buildBuildingUpdatesStripHtml(ot.id, true);

  return `
    <div class="rounded-2xl p-3.5 border-2 ${isDone ? 'bg-emerald-50/40 border-emerald-200/90' : (ot.status === 'ממתין לחלק' ? 'bg-purple-50/30 border-purple-200/90' : 'bg-slate-50/90 border-slate-200/90')}">
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="text-[11px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200/60 px-1.5 py-0.5 rounded">${escapeHtml(ot.id)}</span>
          <span class="text-[11px] font-bold text-slate-600">${escapeHtml(moCatLbl(ot.category || 'כללי'))}</span>
          ${priorityBadge(ot.priority)}
        </div>
        ${statusBadge(ot.status)}
      </div>

      <div class="flex items-start justify-between gap-1.5 mt-1.5">
        <p class="text-sm font-extrabold text-slate-900">${escapeHtml(ot.title)}</p>
        <button type="button" onclick="openTransferTicketModal('${ot.id}')" title="העבר ל${escapeAttr(moLbl('siteShort', 'יעד'))} אחר" class="shrink-0 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-extrabold px-2 py-0.5 rounded-lg transition">🔄 ${escapeHtml(moLbl('siteShort', 'יעד'))}</button>
      </div>

      ${buildTicketAgeAndAuditHtml(ot)}
      ${ot.description ? `<p class="text-xs text-slate-600 mt-1">${escapeHtml(ot.description)}</p>` : ''}
      ${ot.notes ? `<div class="mt-2 text-xs bg-emerald-50 text-emerald-950 p-2.5 rounded-xl border border-emerald-200"><strong>📝 סיכום ביצוע:</strong> ${escapeHtml(ot.notes)}</div>` : ''}
      ${matsHtml}
      ${photosHtml}
      ${updatesStripHtml}
      ${buildTeacherTicketProgressStepperHtml(ot)}

      <!-- Action Footer for Building Manager -->
      <div class="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-slate-200/70">
        ${ot.assigned_to && ot.assigned_to !== 'לא משויך'
          ? `<span class="text-[11px] font-bold text-slate-500">👤 ${escapeHtml(moLbl('worker', 'איש צוות'))}: ${escapeHtml(ot.assigned_to)}</span>`
          : `<span class="text-[11px] font-bold text-slate-400">${getBrandCompanyName()}</span>`
        }
        <div class="flex items-center gap-1.5">
          ${!isDone ? `
            <button type="button" onclick="openTeacherTicketUpdateModal('${escapeAttr(ot.id)}')" class="bg-sky-700 hover:bg-sky-800 active:scale-95 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl shadow-xs flex items-center gap-1 transition">
              <span>💬</span>
              <span>הוסף עדכון / תמונה</span>
            </button>
          ` : `
            <button type="button" onclick="openCompletionCardModal('${escapeAttr(ot.id)}')" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl shadow-xs flex items-center gap-1 transition">
              <span>🖼️</span>
              <span>כרטיס סגירה</span>
            </button>
          `}
        </div>
      </div>
    </div>
  `;
}

function renderTeacherView() {
  const container = document.getElementById('teacherGardensList');
  if (!container) return;

  if (!archiveLoaded && !archiveLoading && (teacherStatusFilter === 'all' || teacherStatusFilter === 'done')) {
    ensureArchiveLoaded(false);
  }

  const regFilter = document.getElementById('teacherRegionFilter')?.value || 'ALL';
  const townFilter = document.getElementById('teacherTownFilter')?.value || 'ALL';
  const q = (document.getElementById('teacherSearchInput')?.value || '').trim();
  const hasSearchFilter = Boolean(q);

  // Pre-index all tickets by garden ID (and fallback label) so rendering is instant
  const ticketsByGardenId = new Map();
  const ticketsByLabel = new Map();
  const orphanGardensMap = new Map();
  for (let i = 0; i < tickets.length; i++) {
    const t = tickets[i];
    const ctx = resolveTicketContext(t);
    if (ctx.garden && ctx.garden.id) {
      let arr = ticketsByGardenId.get(ctx.garden.id);
      if (!arr) { arr = []; ticketsByGardenId.set(ctx.garden.id, arr); }
      arr.push(t);
    } else {
      const k = t.kindergarten || ctx.displayName || '';
      let arr = ticketsByLabel.get(k);
      if (!arr) { arr = []; ticketsByLabel.set(k, arr); }
      arr.push(t);
      const synthKey = `${ctx.region || 'כללי'}::${ctx.town || 'כללי'}::${k}`;
      if (k && !orphanGardensMap.has(synthKey)) {
        orphanGardensMap.set(synthKey, {
          id: 'raw:' + k,
          name: ctx.displayName || k,
          town: ctx.town || 'כללי',
          region: ctx.region || 'כללי',
          address: ctx.address || '',
          _rawKey: k,
          _isSynthetic: true
        });
      }
    }
  }

  const getTicketsForGarden = (g) => {
    if (g._isSynthetic) {
      return ticketsByLabel.get(g._rawKey) || [];
    }
    const byId = ticketsByGardenId.get(g.id) || [];
    const byKey = ticketsByLabel.get(gardenTicketKey(g)) || [];
    const byDisp = ticketsByLabel.get(gardenDisplayTitle(g)) || [];
    if (!byKey.length && !byDisp.length) return byId;
    const seen = new Set(byId.map(x => x.id));
    const merged = [...byId];
    [...byKey, ...byDisp].forEach(x => {
      if (!seen.has(x.id)) { seen.add(x.id); merged.push(x); }
    });
    return merged;
  };

  // ==================== DYNAMIC HERO BANNER & PINNED MY-INSTITUTION BAR ====================
  const pinnedGardens = getValidMyInstitutions();
  const showOnlyPinned = pinnedGardens.length > 0 && myInstitutions.onlyMine && !hasSearchFilter;

  const heroTitle = document.getElementById('teacherHeroTitle');
  const heroSub = document.getElementById('teacherHeroSub');
  const heroPinText = document.getElementById('teacherHeroPinBtnText');
  const heroCounters = document.getElementById('teacherHeroCounters');
  const heroPrimaryLbl = document.getElementById('teacherHeroPrimaryBtnLabel');
  const myInstBar = document.getElementById('teacherMyInstBar');
  const regTownGrid = document.getElementById('teacherRegionTownGrid');

  if (pinnedGardens.length > 0) {
    const pinnedTicketsAll = pinnedGardens.flatMap(g => getTicketsForGarden(g));
    const pOpen = pinnedTicketsAll.filter(t => t.status === 'פתוחה').length;
    const pInProg = pinnedTicketsAll.filter(t => t.status === 'בטיפול').length;
    const pWait = pinnedTicketsAll.filter(t => t.status === 'ממתין לחלק').length;
    const pDone = pinnedTicketsAll.filter(t => t.status === 'טופלה').length;

    if (pinnedGardens.length === 1) {
      const pg = pinnedGardens[0];
      const pName = gardenDisplayTitle(pg);
      if (heroTitle) heroTitle.textContent = `${moSiteIcon()} ${pName}`;
      if (heroSub) heroSub.textContent = `📍 ${formatGardenAddressInline(pg, pg.town)} • מעקב חי אחר ${moLbl('tasks', 'המשימות')} שלך`;
      if (heroPrimaryLbl) heroPrimaryLbl.textContent = `${moLbl('taskNew', 'פתיחה חדשה')} • ${pName}`;
      if (heroPinText) heroPinText.textContent = `החלף ${moLbl('siteShort', 'יעד')}`;
    } else {
      if (heroTitle) heroTitle.textContent = `${moSiteIcon()} ה${moLbl('sites', 'יעדים')} שלי (${pinnedGardens.length})`;
      if (heroSub) heroSub.textContent = pinnedGardens.map(g => gardenDisplayTitle(g)).join(' • ');
      if (heroPrimaryLbl) heroPrimaryLbl.textContent = moLbl('taskNew', 'פתיחת משימה חדשה');
      if (heroPinText) heroPinText.textContent = `נהל ${moLbl('sites', 'יעדים')}`;
    }

    if (heroCounters) {
      heroCounters.classList.remove('hidden');
      heroCounters.innerHTML = `
        <button type="button" onclick="setTeacherStatusFilter('open')" class="bg-white/12 hover:bg-white/20 border border-white/15 rounded-xl py-1.5 px-1 transition">
          <div class="text-base font-extrabold leading-tight">${pOpen}</div>
          <div class="text-[10px] text-sky-100 font-bold">${moStatusIcon('פתוחה')} ${escapeHtml(moStatusLbl('פתוחה'))}</div>
        </button>
        <button type="button" onclick="setTeacherStatusFilter('inprog')" class="bg-white/12 hover:bg-white/20 border border-white/15 rounded-xl py-1.5 px-1 transition">
          <div class="text-base font-extrabold leading-tight text-amber-300">${pInProg}</div>
          <div class="text-[10px] text-sky-100 font-bold">${moStatusIcon('בטיפול')} ${escapeHtml(moStatusLbl('בטיפול'))}</div>
        </button>
        <button type="button" onclick="setTeacherStatusFilter('waiting')" class="bg-white/12 hover:bg-white/20 border border-white/15 rounded-xl py-1.5 px-1 transition">
          <div class="text-base font-extrabold leading-tight text-purple-200">${pWait}</div>
          <div class="text-[10px] text-sky-100 font-bold">${moStatusIcon('ממתין לחלק')} ${escapeHtml(moStatusLbl('ממתין לחלק'))}</div>
        </button>
        <button type="button" onclick="setTeacherStatusFilter('done')" class="bg-white/12 hover:bg-white/20 border border-white/15 rounded-xl py-1.5 px-1 transition">
          <div class="text-base font-extrabold leading-tight text-emerald-300">${pDone}</div>
          <div class="text-[10px] text-sky-100 font-bold">${moStatusIcon('טופלה')} ${escapeHtml(moStatusLbl('טופלה'))}</div>
        </button>
      `;
    }

    if (myInstBar) {
      const labelTxt = pinnedGardens.length === 1
        ? gardenDisplayTitle(pinnedGardens[0])
        : `${pinnedGardens.length} ${moLbl('sites', 'מבנים')} מוצמדים`;
      myInstBar.innerHTML = `
        <div class="bg-amber-50/90 border border-amber-300 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="flex items-center gap-1.5 font-extrabold text-amber-950 min-w-0">
            <span>⭐</span>
            <span class="truncate">${escapeHtml(labelTxt)}</span>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <div class="flex items-center gap-0.5 bg-white p-0.5 rounded-lg border border-amber-300 font-extrabold">
              <button type="button" onclick="setTeacherOnlyMine(true)" class="px-2.5 py-1 rounded-md text-[11px] transition ${myInstitutions.onlyMine ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">⭐ רק שלי</button>
              <button type="button" onclick="setTeacherOnlyMine(false)" class="px-2.5 py-1 rounded-md text-[11px] transition ${!myInstitutions.onlyMine ? 'bg-teal-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}">🌍 כל המוסדות</button>
            </div>
            <button type="button" onclick="openMyInstitutionsModal()" title="ערוך מוסדות מוצמדים" class="bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 text-[11px] font-extrabold px-2 py-1.5 rounded-lg transition">⚙️</button>
          </div>
        </div>
      `;
    }
  } else {
    if (heroTitle) heroTitle.textContent = `${moLbl('tasks', 'משימות')} ומעקב • ${getBrandCompanyName()}`;
    if (heroSub) heroSub.textContent = `בחר אזור ← יישוב ← ${moLbl('siteShort', 'יעד')} לצפייה ב${moLbl('tasks', 'משימות')}, או הצמד ${moLbl('siteShort', 'יעד')} קבוע לפתיחה ישירה`;
    if (heroPrimaryLbl) heroPrimaryLbl.textContent = moLbl('taskNew', 'פתיחת משימה חדשה');
    if (heroPinText) heroPinText.textContent = `הצמד ${moLbl('siteShort', 'יעד')}`;
    if (heroCounters) heroCounters.classList.add('hidden');

    if (myInstBar) {
      myInstBar.innerHTML = `
        <div class="bg-amber-50 border border-amber-300 rounded-2xl p-3 flex items-center justify-between gap-2.5 shadow-2xs">
          <div class="min-w-0">
            <div class="text-xs font-extrabold text-amber-950">⭐ עובד/ת מול ${escapeHtml(moLbl('siteShort', 'יעד'))} קבוע?</div>
            <div class="text-[11px] font-semibold text-amber-900 leading-snug">הצמד אותו פעם אחת — ומהכניסה הבאה תראה את כל ה${escapeHtml(moLbl('tasks', 'משימות'))} שלך מיד בפתיחה!</div>
          </div>
          <button type="button" onclick="openMyInstitutionsModal()" class="shrink-0 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-xs font-extrabold px-3 py-2 rounded-xl shadow-xs transition">
            ⭐ הצמד ${escapeHtml(moLbl('siteShort', 'יעד'))}
          </button>
        </div>
      `;
    }
  }

  if (regTownGrid) {
    regTownGrid.classList.toggle('hidden', showOnlyPinned);
  }

  // ==================== DIRECT EXPANDED VIEW FOR PINNED INSTITUTION(S) ====================
  if (showOnlyPinned) {
    let html = '';
    pinnedGardens.forEach(g => {
      const label = gardenDisplayTitle(g);
      const gAllTickets = getTicketsForGarden(g);
      const gTickets = sortTicketsByMode(gAllTickets.filter(matchesTeacherStatusFilter), 'priority_desc');
      const activeCount = gTickets.filter(t => t.status !== 'טופלה').length;
      const doneCount = gTickets.filter(t => t.status === 'טופלה').length;

      html += `
        <div class="bg-white rounded-2xl p-3.5 space-y-3 card-shadow border-2 border-teal-700/25">
          <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-base font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(label)}</span>
                ${gardenAddressBadgeHtml(g, g.town)}
              </div>
              <div class="flex items-center gap-1.5 flex-wrap mt-1">
                ${activeCount > 0 ? `<span class="text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">${activeCount} פעילות</span>` : ''}
                ${doneCount > 0 ? `<span class="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">✅ ${doneCount} סגורות</span>` : ''}
                ${(activeCount === 0 && doneCount === 0) ? `<span class="text-[11px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">אין קריאות בסינון זה</span>` : ''}
              </div>
            </div>
            <button type="button" onclick="openNewTicketForGarden('${escapeAttr(g.id)}', '${escapeAttr(label)}', '${escapeAttr(g.town)}', '${escapeAttr(g.region)}')" class="shrink-0 bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow-sm flex items-center gap-1 transition">
              <span class="text-base leading-none">+</span>
              <span>${escapeHtml(moLbl('taskShort', 'משימה'))}</span>
            </button>
          </div>

          ${gTickets.length > 0
            ? `<div class="space-y-2.5">${gTickets.map(renderTeacherTicketCardHtml).join('')}</div>`
            : `<div class="bg-slate-50 rounded-xl p-5 text-center space-y-2 border border-slate-200/70">
                 <div class="text-2xl">✨</div>
                 <div class="text-xs font-extrabold text-slate-700">${teacherStatusFilter === 'all' ? `אין כרגע ${escapeHtml(moLbl('tasks', 'משימות'))} ב${escapeHtml(moLbl('siteShort', 'יעד'))} זה.` : `אין ${escapeHtml(moLbl('tasks', 'משימות'))} בסטטוס שנבחר.`}</div>
                 ${teacherStatusFilter !== 'all' ? `<button type="button" onclick="setTeacherStatusFilter('all')" class="text-xs font-extrabold text-teal-700 hover:underline">הצג את כל הקריאות (כולל סגורות)</button>` : ''}
               </div>`
          }
        </div>
      `;
    });

    container.innerHTML = html;
    return;
  }

  // ==================== STANDARD FULL BROWSE / SEARCH VIEW ====================
  const coveredLabelKeys = new Set();
  gardensList.forEach(g => {
    coveredLabelKeys.add(gardenTicketKey(g));
    coveredLabelKeys.add(gardenDisplayTitle(g));
  });
  const allInstitutions = [...gardensList];
  orphanGardensMap.forEach((sg) => {
    if (!coveredLabelKeys.has(sg._rawKey)) {
      allInstitutions.push(sg);
    }
  });

  const buildGardenSearchHay = (g) =>
    `${g.name || ''} ${gardenDisplayTitle(g)} ${g.address || ''} ${g.town || ''} ${g.region || ''} ${g.contact_name || ''}`;
  const buildTicketSearchHay = (t) =>
    `${t.kindergarten || ''} ${t.town || ''} ${t.title || ''} ${t.description || ''} ${t.notes || ''} ${t.category || ''} ${t.assigned_to || ''} ${t.id || ''}`;

  const matchingGardens = allInstitutions.filter(g => {
    if (regFilter !== 'ALL' && g.region !== regFilter) return false;
    if (townFilter !== 'ALL' && g.town !== townFilter) return false;
    const gAllTickets = getTicketsForGarden(g);
    const gStatusTickets = gAllTickets.filter(matchesTeacherStatusFilter);

    if (teacherStatusFilter !== 'all' && gStatusTickets.length === 0) return false;

    if (q) {
      const gardenMatch = safeMatchesSmartSearch(buildGardenSearchHay(g), q);
      const ticketMatch = gStatusTickets.some(t => safeMatchesSmartSearch(buildTicketSearchHay(t), q));
      if (!gardenMatch && !ticketMatch) return false;
    }
    return true;
  });

  if (!matchingGardens.length) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-6 text-center card-shadow border border-slate-200/80 space-y-3">
        <div class="text-3xl">🏫</div>
        <div class="text-sm font-extrabold text-slate-800">לא נמצאו ${escapeHtml(moLbl('sites', 'יעדים'))} או ${escapeHtml(moLbl('tasks', 'משימות'))} בסינון זה</div>
        <button type="button" onclick="openPrimaryTeacherNewTicket()" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm">
          + ${escapeHtml(moLbl('taskNew', 'פתיחה חדשה'))}
        </button>
      </div>
    `;
    return;
  }

  // Group by Region -> Town -> Institutions (collapsed by default, click to expand)
  const regionMap = new Map();
  matchingGardens.forEach(g => {
    const reg = g.region || 'כללי';
    const town = g.town || 'כללי';
    const gAllTickets = getTicketsForGarden(g);
    let gTickets = gAllTickets.filter(matchesTeacherStatusFilter);
    if (q) {
      const gardenDirectMatch = safeMatchesSmartSearch(buildGardenSearchHay(g), q);
      if (!gardenDirectMatch) {
        gTickets = gTickets.filter(t => safeMatchesSmartSearch(buildTicketSearchHay(t), q));
      }
    }

    if (!regionMap.has(reg)) {
      regionMap.set(reg, { region: reg, towns: new Map(), gardensCount: 0, activeCount: 0, inProgCount: 0, doneCount: 0, totalCount: 0 });
    }
    const rNode = regionMap.get(reg);
    if (!rNode.towns.has(town)) {
      rNode.towns.set(town, { town, gardens: [], activeCount: 0, inProgCount: 0, doneCount: 0, totalCount: 0 });
    }
    const tNode = rNode.towns.get(town);

    const gActive = gTickets.filter(t => t.status !== 'טופלה').length;
    const gInProg = gTickets.filter(t => t.status === 'בטיפול').length;
    const gDone = gTickets.filter(t => t.status === 'טופלה').length;

    rNode.gardensCount++;
    rNode.activeCount += gActive;
    rNode.inProgCount += gInProg;
    rNode.doneCount += gDone;
    rNode.totalCount += gTickets.length;

    tNode.gardens.push({ g, tickets: gTickets, activeCount: gActive, inProgCount: gInProg, doneCount: gDone });
    tNode.activeCount += gActive;
    tNode.inProgCount += gInProg;
    tNode.doneCount += gDone;
    tNode.totalCount += gTickets.length;
  });

  let html = '';
  regionMap.forEach((rNode) => {
    const regName = rNode.region;
    const rCollapsed = isRegionCollapsed(regName);

    html += `
      <div class="bg-slate-200/70 rounded-2xl p-2.5 border border-slate-300/80 space-y-2.5">
        <div onclick="toggleRegionCollapse('${escapeAttr(regName)}')" class="bg-teal-900 text-white px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2 cursor-pointer select-none shadow-sm">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span>🗺️ אזור ${escapeHtml(regName)}</span>
            <span class="text-[11px] bg-white/15 px-2 py-0.5 rounded-full font-bold">${rNode.gardensCount} ${escapeHtml(moLbl('sites', 'יעדים'))}</span>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] font-extrabold shrink-0">
            ${rNode.activeCount > 0 ? `<span class="bg-amber-400 text-slate-950 px-2 py-0.5 rounded-md">${rNode.activeCount} פעילות</span>` : ''}
            ${rNode.doneCount > 0 ? `<span class="bg-emerald-500/30 border border-emerald-300/40 text-emerald-100 px-2 py-0.5 rounded-md">${rNode.doneCount} סגורות</span>` : ''}
            <span class="mr-0.5">${rCollapsed ? '◀' : '▼'}</span>
          </div>
        </div>
    `;

    if (!rCollapsed) {
      rNode.towns.forEach((tNode) => {
        const townName = tNode.town;
        const townKey = regName + '::' + townName;
        const tCollapsed = isTownCollapsed(townKey);

        html += `
          <div class="space-y-2">
            <div onclick="toggleTownCollapse('${escapeAttr(townKey)}')" class="bg-white/95 border border-slate-300/80 px-3 py-2 rounded-xl text-xs font-extrabold text-slate-800 flex items-center justify-between gap-2 cursor-pointer select-none">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span>📍 ${escapeHtml(townName)}</span>
                <span class="text-[11px] font-bold text-slate-500">(${tNode.gardens.length} ${escapeHtml(moLbl('sites', 'יעדים'))})</span>
              </div>
              <div class="flex items-center gap-1.5 text-[11px] font-bold shrink-0">
                ${tNode.activeCount > 0 ? `<span class="text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">${tNode.activeCount} פעילות</span>` : ''}
                ${tNode.doneCount > 0 ? `<span class="text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">${tNode.doneCount} סגורות</span>` : ''}
                <span class="text-teal-800">${tCollapsed ? '◀' : '▼'}</span>
              </div>
            </div>
        `;

        if (!tCollapsed) {
          tNode.gardens
            .sort((a, b) => {
              const pa = isGardenPinnedByTeacher(a.g.id) ? 1 : 0;
              const pb = isGardenPinnedByTeacher(b.g.id) ? 1 : 0;
              if (pb !== pa) return pb - pa;
              if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
              if (b.tickets.length !== a.tickets.length) return b.tickets.length - a.tickets.length;
              return gardenDisplayTitle(a.g).localeCompare(gardenDisplayTitle(b.g), 'he');
            })
            .forEach(({ g, tickets: gTickets, activeCount, inProgCount, doneCount }) => {
              const label = gardenDisplayTitle(g);
              const gardenCollapseKey = townKey + '::' + g.id;
              const gCollapsed = isGardenCollapsed(gardenCollapseKey);
              const sortedTickets = sortTicketsByMode(gTickets, 'priority_desc');
              const isPinned = !g._isSynthetic && isGardenPinnedByTeacher(g.id);

              html += `
                <div class="bg-white rounded-2xl ${gCollapsed ? 'p-3' : 'p-3.5 space-y-2.5'} card-shadow border ${isPinned ? 'border-2 border-amber-400' : 'border-slate-200/90'}">
                  <div onclick="toggleGardenCollapse('${escapeAttr(gardenCollapseKey)}')" class="flex items-center justify-between gap-2 cursor-pointer select-none ${gCollapsed ? '' : 'pb-2.5 border-b border-slate-100'}">
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm sm:text-base font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(label)}</span>
                        ${gardenAddressBadgeHtml(g, g.town)}
                      </div>
                      <div class="flex items-center gap-1.5 flex-wrap mt-1">
                        ${activeCount > 0
                          ? `<span class="text-[11px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-full">${activeCount} פעילות${inProgCount > 0 ? ` (${inProgCount} בטיפול)` : ''}</span>`
                          : ''
                        }
                        ${doneCount > 0
                          ? `<span class="text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">✅ ${doneCount} סגורות</span>`
                          : ''
                        }
                        ${(activeCount === 0 && doneCount === 0)
                          ? `<span class="text-[11px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">אין קריאות</span>`
                          : ''
                        }
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 shrink-0">
                      ${!g._isSynthetic ? `
                        <button type="button" onclick="event.stopPropagation(); togglePinMyInstitution('${escapeAttr(g.id)}')" title="${isPinned ? 'הסר הצמדה מהמוסד שלי' : 'הצמד כמוסד שלי לפתיחה ישירה'}" class="w-8 h-8 rounded-xl border text-sm flex items-center justify-center transition ${isPinned ? 'bg-amber-400 border-amber-500 text-slate-950 shadow-xs' : 'bg-slate-50 hover:bg-amber-50 border-slate-200 text-slate-500'}">${isPinned ? '⭐' : '☆'}</button>
                      ` : ''}
                      <button type="button" onclick="event.stopPropagation(); openNewTicketForGarden('${escapeAttr(g._isSynthetic ? '' : g.id)}', '${escapeAttr(label)}', '${escapeAttr(g.town)}', '${escapeAttr(g.region)}')" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow-sm flex items-center gap-1 transition">
                        <span class="text-base leading-none">+</span>
                        <span>${escapeHtml(moLbl('taskShort', 'משימה'))}</span>
                      </button>
                      <span class="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-teal-900 font-extrabold text-xs">${gCollapsed ? '◀' : '▼'}</span>
                    </div>
                  </div>
              `;

              if (!gCollapsed) {
                if (sortedTickets.length > 0) {
                  html += `
                    <div class="space-y-2.5">
                      ${sortedTickets.map(renderTeacherTicketCardHtml).join('')}
                    </div>
                  `;
                } else {
                  html += `
                    <div class="bg-slate-50 rounded-xl p-3 text-center text-xs font-bold text-slate-500 border border-slate-200/70">
                      אין ${escapeHtml(moLbl('tasks', 'משימות'))} ב${escapeHtml(moLbl('siteShort', 'יעד'))} זה — לחץ על "+" למעלה לפתיחה חדשה.
                    </div>
                  `;
                }
              }

              html += `</div>`;
            });
        }

        html += `</div>`;
      });
    }

    html += `</div>`;
  });

  container.innerHTML = html;
}

// ==================== LAZY LOADER SHIM: BRANDED COMPLETION CARDS (mod-cards.js) ====================
let ccDraftOverridesById = new Map();
let ccPickerExpanded = false;
let _modCardsLoaded = false;

async function ensureCardsModuleLoaded() {
  if (_modCardsLoaded) return true;
  await loadExternalScriptOnce('./mod-cards.js?v=multiorder-v58');
  _modCardsLoaded = true;
  return true;
}

function openCompletionCardForActiveWorkTicket() {
  ensureCardsModuleLoaded()
    .then(() => { if (_modCardsLoaded) openCompletionCardForActiveWorkTicket(); })
    .catch((err) => alert((err && err.message) || 'לא ניתן לטעון את מחולל כרטיסי העבודה — בדוק חיבור לרשת'));
}

function openCompletionCardModal(ticketId, draftOverride = null) {
  ensureCardsModuleLoaded()
    .then(() => { if (_modCardsLoaded) openCompletionCardModal(ticketId, draftOverride); })
    .catch((err) => alert((err && err.message) || 'לא ניתן לטעון את מחולל כרטיסי העבודה — בדוק חיבור לרשת'));
}

function openCompletionCardModalMultiple(ticketArray, options = {}) {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('completion_cards', true)) return;
  ensureCardsModuleLoaded()
    .then(() => { if (_modCardsLoaded) openCompletionCardModalMultiple(ticketArray, options); })
    .catch((err) => alert((err && err.message) || 'לא ניתן לטעון את מחולל כרטיסי העבודה — בדוק חיבור לרשת'));
}

function closeCompletionCardModal() {
  document.getElementById('completionCardModal')?.classList.add('hidden');
  flushPendingSyncIfIdle();
}

const _debounceTimers = {};
function debounceUi(key, fn, delay = 130) {
  if (_debounceTimers[key]) clearTimeout(_debounceTimers[key]);
  _debounceTimers[key] = setTimeout(() => {
    delete _debounceTimers[key];
    fn();
  }, delay);
}

function renderAll() {
  if (!isAuthenticatedSession) return;
  if (typeof updateFeedbackFabUi === 'function') {
    updateFeedbackFabUi();
  }
  if (typeof renderSampleDataBanner === 'function') {
    renderSampleDataBanner();
  }
  if (typeof renderSmartGuidePromptBanner === 'function') {
    renderSmartGuidePromptBanner();
  }
  if (typeof renderUpcomingScheduleTopBanner === 'function') {
    renderUpcomingScheduleTopBanner();
  }
  if (editMode === 'teacher') {
    renderTeacherView();
    return;
  }
  if (currentRole === 'admin' && isManagerMode()) {
    renderAdminView();
  } else if (currentRole === 'lead') {
    renderLeadView();
  } else {
    renderTechView();
  }
}

function priorityRank(p) {
  if (p === 'דחופה') return 0;
  if (p === 'גבוהה') return 1;
  return 2;
}

function statusRank(s) {
  if (s === 'בטיפול') return 0;
  if (s === 'ממתין לחלק') return 1;
  if (s === 'פתוחה') return 2;
  return 3;
}

function sortTicketsByMode(list, sortMode = 'priority_desc') {
  return [...list].sort((a, b) => {
    if (sortMode === 'priority_desc') {
      const doneDiff = (a.status === 'טופלה' ? 1 : 0) - (b.status === 'טופלה' ? 1 : 0);
      if (doneDiff !== 0) return doneDiff;
      const pr = priorityRank(a.priority) - priorityRank(b.priority);
      if (pr !== 0) return pr;
      const sr = statusRank(a.status) - statusRank(b.status);
      if (sr !== 0) return sr;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    }
    if (sortMode === 'priority_asc') {
      const doneDiff = (a.status === 'טופלה' ? 1 : 0) - (b.status === 'טופלה' ? 1 : 0);
      if (doneDiff !== 0) return doneDiff;
      const pr = priorityRank(b.priority) - priorityRank(a.priority);
      if (pr !== 0) return pr;
      const sr = statusRank(a.status) - statusRank(b.status);
      if (sr !== 0) return sr;
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    }
    const sr = statusRank(a.status) - statusRank(b.status);
    if (sr !== 0) return sr;
    const pr = priorityRank(a.priority) - priorityRank(b.priority);
    if (pr !== 0) return pr;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

function computeGroupUrgencyMetric(ticketArray, sortMode) {
  const active = ticketArray.filter(t => t.status !== 'טופלה');
  const pool = active.length ? active : ticketArray;
  if (!pool.length) return { rank: 99, urgentCount: 0, highCount: 0, activeCount: 0 };
  const ranks = pool.map(t => priorityRank(t.priority));
  const bestRank = sortMode === 'priority_asc' ? Math.max(...ranks) : Math.min(...ranks);
  const urgentCount = pool.filter(t => t.priority === 'דחופה').length;
  const highCount = pool.filter(t => t.priority === 'גבוהה').length;
  return { rank: bestRank, urgentCount, highCount, activeCount: active.length };
}

function compareGroupMetrics(aTickets, bTickets, sortMode) {
  const ma = computeGroupUrgencyMetric(aTickets, sortMode);
  const mb = computeGroupUrgencyMetric(bTickets, sortMode);
  if ((ma.activeCount > 0) !== (mb.activeCount > 0)) {
    return ma.activeCount > 0 ? -1 : 1;
  }
  if ((aTickets.length > 0) !== (bTickets.length > 0)) {
    return aTickets.length > 0 ? -1 : 1;
  }
  if (sortMode === 'default') return 0;
  if (sortMode === 'priority_desc') {
    if (ma.rank !== mb.rank) return ma.rank - mb.rank;
    if (ma.urgentCount !== mb.urgentCount) return mb.urgentCount - ma.urgentCount;
    if (ma.highCount !== mb.highCount) return mb.highCount - ma.highCount;
  } else if (sortMode === 'priority_asc') {
    if (ma.rank !== mb.rank) return ma.rank - mb.rank;
  }
  return 0;
}

function priorityBadge(priority) {
  const en = isEnUi();
  if (priority === 'דחופה') return `<span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200">🔴 ${en ? 'Urgent' : 'דחופה'}</span>`;
  if (priority === 'גבוהה') return `<span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">🟠 ${en ? 'High' : 'גבוהה'}</span>`;
  return `<span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">🟢 ${en ? 'Normal' : 'רגילה'}</span>`;
}

function statusBadge(status) {
  const canon = moCanonStatus(status);
  const lbl = escapeHtml(moStatusLbl(canon));
  const ic = moStatusIcon(canon);
  if (canon === 'טופלה') return `<span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800">${ic} ${lbl}</span>`;
  if (canon === 'בטיפול') return `<span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800">${ic} ${lbl}</span>`;
  if (canon === 'ממתין לחלק') return `<span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-purple-100 text-purple-900 border border-purple-200">${ic} ${lbl}</span>`;
  return `<span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-200 text-slate-800">${ic} ${lbl}</span>`;
}

function buildDirectStatusControlsHtml(t) {
  const canon = moCanonStatus(t.status);
  const doneMeta = (window.TenantEngine && window.TenantEngine.statusMeta) ? window.TenantEngine.statusMeta('טופלה') : { label: 'טופלה', doneBtn: '✅ סמן כטופלה' };
  const doneBtnText = doneMeta.doneBtn || `✅ סמן כ${doneMeta.label}`;
  return `
    <div class="flex flex-wrap items-center justify-between gap-1.5 mt-2 pt-2 border-t border-slate-200/70">
      <div class="flex items-center gap-1.5">
        <span class="text-[11px] font-bold text-slate-500">סטטוס:</span>
        <select onchange="changeTicketStatusDirect('${t.id}', this.value)" class="bg-white border border-slate-300 focus:border-teal-600 rounded-lg px-2 py-1 text-[11px] font-extrabold text-slate-900 cursor-pointer">
          <option value="פתוחה" ${canon === 'פתוחה' ? 'selected' : ''}>${moStatusIcon('פתוחה')} ${escapeHtml(moStatusLbl('פתוחה'))}</option>
          <option value="בטיפול" ${canon === 'בטיפול' ? 'selected' : ''}>${moStatusIcon('בטיפול')} ${escapeHtml(moStatusLbl('בטיפול'))}</option>
          <option value="ממתין לחלק" ${canon === 'ממתין לחלק' ? 'selected' : ''}>${moStatusIcon('ממתין לחלק')} ${escapeHtml(moStatusLbl('ממתין לחלק'))}</option>
          <option value="טופלה" ${canon === 'טופלה' ? 'selected' : ''}>${moStatusIcon('טופלה')} ${escapeHtml(moStatusLbl('טופלה'))}</option>
        </select>
      </div>
      ${canon !== 'טופלה' ? `
        <button type="button" onclick="markTicketDoneDirect('${t.id}')" class="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shadow-sm transition">
          ${escapeHtml(doneBtnText)}
        </button>
      ` : `
        <span class="text-[11px] font-extrabold text-emerald-700">✔️ ${escapeHtml(moStatusLbl('טופלה'))}</span>
      `}
    </div>
  `;
}

function isRegionCollapsed(regionKey) {
  return collapsedRegions[regionKey] === undefined ? true : Boolean(collapsedRegions[regionKey]);
}

function isTownCollapsed(townKey) {
  return collapsedTowns[townKey] === undefined ? true : Boolean(collapsedTowns[townKey]);
}

function toggleRegionCollapse(regionKey) {
  collapsedRegions[regionKey] = !isRegionCollapsed(regionKey);
  renderAll();
}

function toggleTownCollapse(townKey) {
  collapsedTowns[townKey] = !isTownCollapsed(townKey);
  renderAll();
}

function isGardenCollapsed(gardenKey) {
  return collapsedGardens[gardenKey] === undefined ? true : Boolean(collapsedGardens[gardenKey]);
}

function toggleGardenCollapse(gardenKey) {
  collapsedGardens[gardenKey] = !isGardenCollapsed(gardenKey);
  renderAll();
}

// ==================== UNIFIED GROUPED RENDERER ====================
function renderGroupedTickets(ticketList, isLeadMode = false, sortMode = 'priority_desc', scopeFilters = {}) {
  const regionMap = new Map();

  function ensureGardenNode(gardenObj, fallbackLabel, fallbackTown, fallbackRegion) {
    const regName = fallbackRegion || 'כללי';
    const townName = fallbackTown || 'ללא יישוב';
    const gardenKey = gardenObj ? gardenObj.id : ('raw:' + fallbackLabel);
    const gardenLabel = gardenObj ? gardenDisplayTitle(gardenObj) : fallbackLabel;

    if (!regionMap.has(regName)) {
      regionMap.set(regName, { region: regName, towns: new Map(), allTickets: [], total: 0, open: 0, inProg: 0, waiting: 0, done: 0 });
    }
    const rNode = regionMap.get(regName);

    if (!rNode.towns.has(townName)) {
      rNode.towns.set(townName, { town: townName, gardens: new Map(), allTickets: [], total: 0, active: 0 });
    }
    const tNode = rNode.towns.get(townName);

    if (!tNode.gardens.has(gardenKey)) {
      tNode.gardens.set(gardenKey, {
        key: gardenKey,
        garden: gardenObj,
        label: gardenLabel,
        town: townName,
        region: regName,
        tickets: []
      });
    }
    return { rNode, tNode, gNode: tNode.gardens.get(gardenKey) };
  }

  if (isManagerMode() && showAllGardens) {
    const regFilter = scopeFilters.region || 'ALL';
    const townFilter = scopeFilters.town || 'ALL';
    const q = (scopeFilters.search || '').trim();

    let matchingTicketGardenIds = null;
    if (q) {
      matchingTicketGardenIds = new Set();
      for (let i = 0; i < ticketList.length; i++) {
        const ctx = resolveTicketContext(ticketList[i]);
        if (ctx.garden && ctx.garden.id) matchingTicketGardenIds.add(ctx.garden.id);
      }
    }

    gardensList.forEach(g => {
      if (regFilter !== 'ALL' && g.region !== regFilter) return;
      if (townFilter !== 'ALL' && g.town !== townFilter) return;
      if (q) {
        const matchGarden = safeMatchesSmartSearch(`${g.name || ''} ${gardenDisplayTitle(g)} ${g.town || ''} ${g.region || ''} ${g.address || ''} ${g.contact_name || ''}`, q);
        const hasMatchingTicket = matchingTicketGardenIds.has(g.id);
        if (!matchGarden && !hasMatchingTicket) return;
      }
      ensureGardenNode(g, gardenDisplayTitle(g), g.town, g.region);
    });
  }

  ticketList.forEach(t => {
    const ctx = resolveTicketContext(t);
    const { rNode, tNode, gNode } = ensureGardenNode(ctx.garden, ctx.displayName, ctx.town, ctx.region);
    rNode.allTickets.push(t);
    rNode.total++;
    if (t.status === 'פתוחה') rNode.open++;
    else if (t.status === 'בטיפול') rNode.inProg++;
    else if (t.status === 'ממתין לחלק') rNode.waiting++;
    else if (t.status === 'טופלה') rNode.done++;

    tNode.allTickets.push(t);
    tNode.total++;
    if (t.status !== 'טופלה') tNode.active++;

    gNode.tickets.push(t);
  });

  if (!regionMap.size) {
    const isBrandNew = gardensList.length === 0 && tickets.length === 0;
    return `
      <div class="bg-white rounded-2xl p-7 text-center card-shadow border border-slate-200/70 space-y-3">
        <div class="text-3xl">${isBrandNew ? (moProfile().icon || '🚀') : '🎉'}</div>
        <div class="font-extrabold text-slate-800">${isBrandNew ? `ברוכים הבאים ל-${escapeHtml(getBrandCompanyName())}!` : `אין ${escapeHtml(moLbl('sites', 'יעדים'))} או ${escapeHtml(moLbl('tasks', 'משימות'))} להצגה בסינון זה`}</div>
        ${isBrandNew ? `
          <p class="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">התחל בהוספת ה${escapeHtml(moLbl('site', 'יעד'))} הראשון שלך, או פתח מיד את ה${escapeHtml(moLbl('task', 'משימה'))} הראשונה.</p>
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            ${isManagerMode() ? `<button type="button" onclick="openDirectoryModal('gardens')" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">+ הוסף ${escapeHtml(moLbl('siteShort', 'יעד'))} ראשון</button>` : ''}
            ${canOpenTickets() ? `<button type="button" onclick="openNewTicketModal()" class="bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-sm transition">+ ${escapeHtml(moLbl('taskNew', 'פתיחה חדשה'))}</button>` : ''}
          </div>
        ` : ''}
      </div>`;
  }

  const sortedRegions = Array.from(regionMap.values()).sort((a, b) => {
    if (homeRegion) {
      const aHome = a.region === homeRegion ? 1 : 0;
      const bHome = b.region === homeRegion ? 1 : 0;
      if (aHome !== bHome) return bHome - aHome;
    }
    return compareGroupMetrics(a.allTickets, b.allTickets, sortMode);
  });

  const memberChoices = [...getAllAssignablePersonnel(), 'לא משויך'];
  let html = '';

  sortedRegions.forEach(rNode => {
    const hasSearchFilter = Boolean((scopeFilters.search || '').trim());
    const isHomeReg = Boolean(homeRegion && rNode.region === homeRegion);
    const rCollapsed = isRegionCollapsed(rNode.region);
    const regMgrObjs = getManagersForRegion(rNode.region);
    const mgrs = regMgrObjs.map(m => m.name).join(', ');
    const regTeamStaff = getStaffForRegion(rNode.region);
    const regUrgentCount = rNode.allTickets.filter(t => t.status !== 'טופלה' && t.priority === 'דחופה').length;
    const regActiveCount = rNode.open + rNode.inProg + rNode.waiting;

    html += `
      <div class="bg-slate-200/70 rounded-2xl p-2.5 border ${isHomeReg ? 'border-teal-600/60' : 'border-slate-300/80'} space-y-2.5">
        <!-- Region Header -->
        <div onclick="toggleRegionCollapse('${escapeAttr(rNode.region)}')" class="flex items-center justify-between gap-2 bg-teal-900 text-white px-3.5 py-2.5 rounded-xl cursor-pointer select-none shadow-sm">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-sm font-extrabold">🗺️ אזור ${escapeHtml(rNode.region)}</span>
            ${isHomeReg
              ? `<button type="button" onclick="event.stopPropagation(); setHomeRegion('', false)" title="בטל הגדרת אזור בית" class="text-[10px] bg-amber-400 text-slate-950 px-2 py-0.5 rounded-full font-extrabold">🏠 אזור בית</button>`
              : `<button type="button" onclick="event.stopPropagation(); setHomeRegion('${escapeAttr(rNode.region)}', true)" title="הגדר כאזור הבית שלי" class="text-[10px] bg-white/10 hover:bg-white/25 text-teal-100 px-2 py-0.5 rounded-full font-bold transition">☆ קבע כבית</button>`
            }
            ${mgrs ? `<span class="text-[11px] bg-white/15 text-teal-100 px-2 py-0.5 rounded-full font-semibold">👔 ${escapeHtml(mgrs)}${regTeamStaff.length ? ` • 👷 ${escapeHtml(regTeamStaff.join(', '))}` : ''}</span>` : ''}
            ${regUrgentCount > 0 ? `<span class="text-[11px] bg-rose-600 text-white px-2 py-0.5 rounded-full font-extrabold">🔴 ${regUrgentCount} דחופות</span>` : ''}
          </div>
          <div class="flex items-center gap-2 text-xs font-extrabold shrink-0">
            <span class="bg-white/15 px-2 py-0.5 rounded-md">${regActiveCount} פעילות / ${rNode.total} ${escapeHtml(moLbl('tasks', 'משימות'))}</span>
            <span>${rCollapsed ? '◀' : '▼'}</span>
          </div>
        </div>
    `;

    if (!rCollapsed) {
      const sortedTowns = Array.from(rNode.towns.values()).sort((a, b) =>
        compareGroupMetrics(a.allTickets, b.allTickets, sortMode)
      );

      sortedTowns.forEach(tNode => {
        const townKey = rNode.region + '::' + tNode.town;
        const tCollapsed = isTownCollapsed(townKey);
        const townUrgentCount = tNode.allTickets.filter(t => t.status !== 'טופלה' && t.priority === 'דחופה').length;
        const gardensWithActive = Array.from(tNode.gardens.values()).filter(g => g.tickets.some(tk => tk.status !== 'טופלה')).length;

        html += `
          <div class="space-y-2">
            <!-- Town Sub-Header -->
            <div onclick="toggleTownCollapse('${escapeAttr(townKey)}')" class="bg-white/95 border border-slate-300/80 px-3 py-2 rounded-xl cursor-pointer select-none space-y-1">
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-xs sm:text-sm font-extrabold text-slate-900">📍 ${escapeHtml(tNode.town)}</span>
                  <span class="text-[11px] font-bold text-slate-500">(${tNode.gardens.size} ${escapeHtml(moLbl('sites', 'יעדים'))})</span>
                  ${townUrgentCount > 0 ? `<span class="text-[10px] bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-full font-extrabold">🔴 ${townUrgentCount} ${isEnUi() ? 'urgent' : 'דחופות'}</span>` : ''}
                </div>
                <div class="flex items-center gap-2 text-xs font-bold text-teal-800 shrink-0">
                  <span>${tNode.active} ${isEnUi() ? 'active' : 'לטיפול'}</span>
                  <span>${tCollapsed ? (isEnUi() ? '▶' : '◀') : '▼'}</span>
                </div>
              </div>
              ${tNode.active >= 2 ? `
                <div class="bg-amber-50 border border-amber-200/90 text-amber-950 text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                  <span>⚡</span>
                  <span>${isEnUi()
                    ? `Single-trip batch: <b>${tNode.active} active ${escapeHtml(moLbl('tasks', 'Work Orders'))}</b> across ${gardensWithActive} ${escapeHtml(moLbl('sites', 'Sites'))} in ${escapeHtml(tNode.town)}`
                    : `ריכוז בנסיעה אחת: <b>${tNode.active} ${escapeHtml(moLbl('tasks', 'משימות'))} פעילות</b> ב-${gardensWithActive} ${escapeHtml(moLbl('sites', 'יעדים'))} ביישוב ${escapeHtml(tNode.town)}`}</span>
                </div>
              ` : ''}
            </div>
        `;

        if (!tCollapsed) {
          const allTownGardens = Array.from(tNode.gardens.values());
          const activeGardens = allTownGardens
            .filter(g => g.tickets.length > 0)
            .sort((a, b) => compareGroupMetrics(a.tickets, b.tickets, sortMode));
          const quietGardens = allTownGardens
            .filter(g => g.tickets.length === 0)
            .sort((a, b) => a.label.localeCompare(b.label, 'he'));

          activeGardens.forEach(gNode => {
            const nav = buildNavigationInfo(gNode.garden, gNode.label, gNode.town);
            const sortedTickets = sortTicketsByMode(gNode.tickets, sortMode);
            const gardenIdForEdit = gNode.garden ? gNode.garden.id : '';
            const urgentCount = sortedTickets.filter(t => t.status !== 'טופלה' && t.priority === 'דחופה').length;
            const hasUrgent = urgentCount > 0;
            const gardenCollapseKey = townKey + '::' + gNode.key;
            const gCollapsed = isGardenCollapsed(gardenCollapseKey);
            const inRoute = gardenIdForEdit ? isGardenInDailyRoute(gardenIdForEdit) : false;

            html += `
              <!-- Unified Institution Card (Collapsible: click header to expand tickets) -->
              <div class="bg-white rounded-2xl ${gCollapsed ? 'p-3' : 'p-3.5 space-y-3'} card-shadow border-2 ${hasUrgent ? 'border-rose-400/80' : (inRoute ? 'border-teal-600' : 'border-teal-700/20')}">
                <div onclick="toggleGardenCollapse('${escapeAttr(gardenCollapseKey)}')" class="flex items-center justify-between gap-2 cursor-pointer select-none ${gCollapsed ? '' : 'pb-2.5 border-b border-slate-100'}">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5 flex-wrap">
                      <span class="text-sm sm:text-base font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gNode.label)}</span>
                      ${gardenAddressBadgeHtml(gNode.garden, gNode.town)}
                    </div>
                    <div class="flex items-center gap-1.5 flex-wrap mt-1">
                      <span class="text-[11px] font-extrabold bg-teal-100 text-teal-900 px-2 py-0.5 rounded-full">${sortedTickets.length} ${sortedTickets.length === 1 ? escapeHtml(moLbl('taskShort', 'משימה')) : escapeHtml(moLbl('tasks', 'משימות'))}</span>
                      ${hasUrgent ? `<span class="text-[11px] font-extrabold bg-rose-100 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">🔴 ${urgentCount} ${urgentCount === 1 ? 'דחופה' : 'דחופות'}</span>` : ''}
                      ${inRoute ? `<span class="text-[10px] font-extrabold bg-teal-700 text-white px-2 py-0.5 rounded-full">🚐 ב${escapeHtml(moLbl('routeShort', 'מסלול'))} היום</span>` : ''}
                    </div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0 text-teal-800 font-extrabold text-xs">
                    ${(gardenIdForEdit && (!window.BillingEngine || window.BillingEngine.hasFeature('daily_route'))) ? `
                      <button type="button" onclick="event.stopPropagation(); toggleGardenInDailyRoute('${escapeAttr(gardenIdForEdit)}')" title="${inRoute ? 'הסר מהסבב של היום' : 'הוסף לסבב של היום'}" class="px-2 py-1.5 rounded-lg text-[11px] font-extrabold border transition ${inRoute ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 hover:bg-teal-50 text-teal-900 border-slate-200'}">
                        ${inRoute ? `✅ ב${escapeHtml(moLbl('routeShort', 'מסלול'))}` : `🚐 ל${escapeHtml(moLbl('routeShort', 'מסלול'))}`}
                      </button>
                    ` : ''}
                    <span class="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-teal-900">${gCollapsed ? '◀' : '▼'}</span>
                  </div>
                </div>
            `;

            if (!gCollapsed) {
              html += `
                <div class="space-y-2 pb-2.5 border-b border-slate-100">
                  ${((gNode.garden && typeof gNode.garden.lat === 'number' && typeof gNode.garden.lng === 'number') || isManagerMode()) ? `
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      ${(gNode.garden && typeof gNode.garden.lat === 'number' && typeof gNode.garden.lng === 'number') ? `
                        <div class="text-[11px] text-sky-800 font-semibold">${escapeHtml(nav.label)}</div>
                      ` : '<span></span>'}
                      ${isManagerMode() ? `
                        <button type="button" onclick="openAddressModal('${escapeAttr(gardenIdForEdit)}', '${escapeAttr(gNode.label)}', '${escapeAttr(gNode.town)}')" class="shrink-0 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border border-slate-200">
                          ✏️ עריכה / ${escapeHtml(moLbl('contactFileTitle', 'כרטיס מבנה'))}
                        </button>
                      ` : ''}
                    </div>
                  ` : ''}
                  ${buildBuildingFileHtml(gNode.garden)}

                  <div class="grid ${isManagerMode() ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5">
                    <a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" class="bg-sky-50 hover:bg-sky-100 text-sky-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-sky-200 transition">
                      <span>🧭</span>
                      <span>Waze</span>
                    </a>
                    <a href="${nav.mapsUrl}" target="_blank" rel="noopener noreferrer" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-indigo-200 transition">
                      <span>🗺️</span>
                      <span>Maps</span>
                    </a>
                    <button type="button" onclick="event.stopPropagation(); openMultiWhatsAppReportForGarden('${escapeAttr(gardenIdForEdit)}', '${escapeAttr(gNode.label)}')" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-emerald-200 transition" title="שלח דיווח וואטסאפ ל${escapeAttr(moLbl('siteShort', 'יעד'))} זה">
                      <span>💬</span>
                      <span>דווח ${escapeHtml(moLbl('siteShort', 'יעד'))}</span>
                    </button>
                    ${isManagerMode() ? `
                      <button type="button" onclick="openNewTicketForGarden('${escapeAttr(gardenIdForEdit)}', '${escapeAttr(gNode.label)}', '${escapeAttr(gNode.town)}', '${escapeAttr(gNode.region)}')" class="bg-teal-50 hover:bg-teal-100 text-teal-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-teal-200 transition">
                        <span>+</span>
                        <span>${escapeHtml(moLbl('taskShort', 'משימה'))}</span>
                      </button>
                    ` : ''}
                  </div>
                </div>

                <div class="space-y-2.5">
                  ${sortedTickets.map(t => {
                    const matsHtml = (t.materials && t.materials.length)
                      ? `<div class="flex flex-wrap gap-1 mt-1.5">${t.materials.map(m => `<span class="text-[11px] ${m.startsWith('חסר:') ? 'bg-purple-100 text-purple-950 border border-purple-300 font-extrabold' : 'bg-slate-100 text-slate-700 font-medium'} px-2 py-0.5 rounded-md">${moItemsIcon()} ${escapeHtml(m)}</span>`).join('')}</div>`
                      : '';

                    const photosHtml = buildTicketPhotosStripHtml(t, 'w-12 h-12 rounded-lg', false);

                    const directStatusHtml = buildDirectStatusControlsHtml(t);

                    const quickControls = (isLeadMode && isManagerMode())
                      ? `
                        <div class="flex flex-wrap items-center gap-2 mt-2 pt-2 border-t border-slate-200/70">
                          <div class="flex items-center gap-1">
                            <span class="text-[11px] font-bold text-slate-500">דחיפות:</span>
                            <select onchange="changeTicketPriority('${t.id}', this.value)" class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-extrabold text-slate-800">
                              <option value="דחופה" ${t.priority === 'דחופה' ? 'selected' : ''}>🔴 דחופה</option>
                              <option value="גבוהה" ${t.priority === 'גבוהה' ? 'selected' : ''}>🟠 גבוהה</option>
                              <option value="רגילה" ${t.priority === 'רגילה' ? 'selected' : ''}>🟢 רגילה</option>
                            </select>
                          </div>
                          <div class="flex items-center gap-1">
                            <span class="text-[11px] font-bold text-slate-500">צוות:</span>
                            <select onchange="reassignTech('${t.id}', this.value)" class="bg-white border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800">
                              ${memberChoices.map(name => `<option value="${escapeAttr(name)}" ${t.assigned_to === name ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
                            </select>
                          </div>
                          <div class="mr-auto flex items-center gap-1.5">
                            ${((!window.BillingEngine || window.BillingEngine.hasFeature('completion_cards')) && (t.status === 'טופלה' || hasTicketAnyPhoto(t))) ? `<button type="button" onclick="event.stopPropagation(); openCompletionCardModal('${escapeAttr(t.id)}')" title="כרטיס סגירת עבודה ממותג לשליחה" class="bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-300 text-[11px] font-bold px-2 py-1 rounded-lg">🖼️</button>` : ''}
                            <button type="button" onclick="event.stopPropagation(); shareTicketWhatsAppById('${escapeAttr(t.id)}')" title="שלח סיכום בוואטסאפ" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2 py-1 rounded-lg">💬</button>
                            <button onclick="openWorkModal('${t.id}')" class="bg-teal-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg">עריכה מלאה</button>
                          </div>
                        </div>
                      `
                      : `
                        <div class="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-200/70">
                          <span class="text-[11px] font-bold text-slate-500">👤 ${escapeHtml(moLbl('worker', 'איש צוות'))}: ${escapeHtml(t.assigned_to)}</span>
                          <div class="flex items-center gap-1.5">
                            ${((!window.BillingEngine || window.BillingEngine.hasFeature('completion_cards')) && (t.status === 'טופלה' || hasTicketAnyPhoto(t))) ? `<button type="button" onclick="event.stopPropagation(); openCompletionCardModal('${escapeAttr(t.id)}')" title="כרטיס סגירת עבודה ממותג לשליחה" class="bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-300 text-xs font-bold py-1.5 px-2.5 rounded-xl">🖼️</button>` : ''}
                            <button type="button" onclick="event.stopPropagation(); shareTicketWhatsAppById('${escapeAttr(t.id)}')" title="שלח סיכום בוואטסאפ" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold py-1.5 px-2.5 rounded-xl">💬</button>
                            <button onclick="openWorkModal('${t.id}')" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white font-bold text-xs py-1.5 px-3 rounded-xl flex items-center gap-1 shadow-sm transition">
                              <span>${moProfile().icon || '📋'}</span>
                              <span>${isManagerMode() ? 'עריכה מלאה' : 'עדכון וטיפול'}</span>
                            </button>
                          </div>
                        </div>
                      `;

                    return `
                      <div class="bg-slate-50/90 rounded-xl p-3 border border-slate-200/90">
                        <div class="flex items-start justify-between gap-2">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <span class="text-[11px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200/60 px-1.5 py-0.5 rounded">${escapeHtml(t.id)}</span>
                            <span class="text-[11px] font-bold text-slate-600">${escapeHtml(moCatLbl(t.category || 'כללי'))}</span>
                            ${priorityBadge(t.priority)}
                          </div>
                          ${statusBadge(t.status)}
                        </div>

                        <div class="flex items-start justify-between gap-1.5 mt-1.5">
                          <p class="text-sm font-extrabold text-slate-900">${escapeHtml(t.title)}</p>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="openTransferTicketModal('${t.id}')" title="העבר ל${escapeAttr(moLbl('siteShort', 'יעד'))} אחר" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-extrabold px-2 py-0.5 rounded-lg transition">🔄 ${escapeHtml(moLbl('siteShort', 'יעד'))}</button>
                            ${isManagerMode() ? `<button type="button" onclick="openWorkModalFocusTitle('${t.id}')" title="ערוך כותרת" class="bg-white hover:bg-teal-50 text-teal-800 border border-slate-300 hover:border-teal-400 text-[11px] font-bold px-2 py-0.5 rounded-lg transition">✏️ שם</button>` : ''}
                          </div>
                        </div>
                        ${buildTicketAgeAndAuditHtml(t)}
                        ${t.description ? `<p class="text-xs text-slate-600 mt-0.5">${escapeHtml(t.description)}</p>` : ''}
                        ${t.notes ? `<div class="mt-1.5 text-[11px] bg-emerald-50 text-emerald-900 p-2 rounded-lg border border-emerald-200"><strong>סיכום ביצוע:</strong> ${escapeHtml(t.notes)}</div>` : ''}
                        ${matsHtml}
                        ${photosHtml}
                        ${buildBuildingUpdatesStripHtml(t.id, true)}
                        ${directStatusHtml}
                        ${quickControls}
                      </div>
                    `;
                  }).join('')}
                </div>
              `;
            }

            html += `
              </div>
            `;
          });

          if (quietGardens.length) {
            if (activeGardens.length) {
              html += `<div class="text-[11px] font-extrabold text-slate-500 px-1 pt-1">✅ ${escapeHtml(moLbl('sites', 'יעדים'))} ללא ${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות ביישוב (${quietGardens.length}):</div>`;
            }

            quietGardens.forEach(gNode => {
              const nav = buildNavigationInfo(gNode.garden, gNode.label, gNode.town);
              const gardenIdForEdit = gNode.garden ? gNode.garden.id : '';
              const lastMaint = getLastMaintenanceInfoForGarden(gNode.garden, gNode.label);
              const isHistExpanded = Boolean(expandedClosedGardens[gNode.key]);

              html += `
                <!-- Compact Kindergarten Card (0 Open Tickets) -->
                <div class="bg-white/95 rounded-xl px-3 py-2.5 border border-slate-200/90 shadow-sm space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-sm font-extrabold text-slate-800">${moSiteIcon()} ${escapeHtml(gNode.label)}</span>
                        ${gardenAddressBadgeHtml(gNode.garden, gNode.town)}
                        <span class="text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">0 פתוחות</span>
                      </div>
                      <div class="text-[11px] text-slate-500 mt-0.5 truncate">
                        🕒 ${escapeHtml(lastMaint.label)}
                      </div>
                    </div>

                    <div class="flex items-center gap-1.5 shrink-0">
                      ${(gardenIdForEdit && (!window.BillingEngine || window.BillingEngine.hasFeature('daily_route'))) ? `
                        <button type="button" onclick="toggleGardenInDailyRoute('${escapeAttr(gardenIdForEdit)}')" title="הוסף או הסר מ${escapeAttr(moLbl('routeTitle', 'המסלול'))}" class="text-xs font-bold px-2 py-1.5 rounded-lg border transition ${isGardenInDailyRoute(gardenIdForEdit) ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-50 hover:bg-teal-50 text-teal-900 border-slate-200'}">🚐</button>
                      ` : ''}
                      ${lastMaint.hasHistory ? `
                        <button type="button" onclick="toggleGardenClosedHistory('${escapeAttr(gNode.key)}')" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold px-2 py-1.5 rounded-lg transition" title="הצג היסטוריית טיפולים">
                          📜 ${lastMaint.closedTickets.length}
                        </button>
                      ` : (!archiveLoaded && archiveClosedCount > 0 ? `
                        <button type="button" onclick="ensureArchiveLoaded(true).then(() => toggleGardenClosedHistory('${escapeAttr(gNode.key)}'))" class="bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold px-2 py-1.5 rounded-lg transition" title="טען היסטוריה מהארכיון">📜</button>
                      ` : '')}
                      <button type="button" onclick="openAddressModal('${escapeAttr(gardenIdForEdit)}', '${escapeAttr(gNode.label)}', '${escapeAttr(gNode.town)}')" title="ערוך שם וכתובת" class="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold px-2 py-1.5 rounded-lg transition">${isManagerMode() ? '✏️' : '🔒'}</button>
                      <a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" title="נווט ב-Waze" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold px-2 py-1.5 rounded-lg transition">🧭</a>
                      <button type="button" onclick="openNewTicketForGarden('${escapeAttr(gardenIdForEdit)}', '${escapeAttr(gNode.label)}', '${escapeAttr(gNode.town)}', '${escapeAttr(gNode.region)}')" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold px-2.5 py-1.5 rounded-lg shadow-sm transition">
                        + קריאה
                      </button>
                    </div>
                  </div>

                  ${(isHistExpanded && lastMaint.closedTickets.length) ? `
                    <div class="pt-2 border-t border-slate-100 space-y-1.5">
                      <div class="text-[11px] font-bold text-slate-500">היסטוריית ${escapeHtml(moLbl('tasks', 'משימות'))} שהושלמו ב${escapeHtml(moLbl('siteShort', 'יעד'))}:</div>
                      ${lastMaint.closedTickets.slice(0, 5).map(ct => `
                        <div onclick="openWorkModal('${ct.id}')" class="bg-slate-50 hover:bg-slate-100 p-2 rounded-lg border border-slate-200/70 flex items-center justify-between gap-2 cursor-pointer text-xs">
                          <span class="font-bold text-slate-800 truncate">✅ ${escapeHtml(ct.title)}</span>
                          <span class="text-[10px] text-slate-500 shrink-0">${escapeHtml(formatHebrewDateShort(ct.created_at))}</span>
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              `;
            });
          }
        }

        html += `</div>`;
      });
    }

    html += `</div>`;
  });

  return html;
}

// ==================== FLAT LIST RENDERER ====================
function renderFlatTickets(ticketList, isLeadMode = false, sortMode = 'priority_desc') {
  if (!ticketList.length) {
    return `
      <div class="bg-white rounded-2xl p-8 text-center card-shadow border border-slate-200/70">
        <div class="text-3xl mb-2">🎉</div>
        <div class="font-bold text-slate-800">אין ${escapeHtml(moLbl('tasks', 'משימות'))} להצגה בסינון זה</div>
      </div>`;
  }

  const sorted = sortTicketsByMode(ticketList, sortMode);
  const memberChoices = [...getAllAssignablePersonnel(), 'לא משויך'];

  return sorted.map(t => {
    const ctx = resolveTicketContext(t);
    const nav = buildNavigationInfo(ctx.garden, t.kindergarten, ctx.town);

    const matsHtml = (t.materials && t.materials.length)
      ? `<div class="flex flex-wrap gap-1 mt-2">${t.materials.map(m => `<span class="text-[11px] ${m.startsWith('חסר:') ? 'bg-purple-100 text-purple-950 border border-purple-300 font-extrabold' : 'bg-slate-100 text-slate-700 font-medium'} px-2 py-0.5 rounded-md">${moItemsIcon()} ${escapeHtml(m)}</span>`).join('')}</div>`
      : '';

    const photosHtml = buildTicketPhotosStripHtml(t, 'w-14 h-14 rounded-lg', false);

    const directStatusHtml = buildDirectStatusControlsHtml(t);

    return `
      <div class="bg-white rounded-2xl p-4 card-shadow border border-slate-200/80">
        <div class="flex items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-extrabold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">${escapeHtml(t.id)}</span>
              <span class="text-xs font-bold text-slate-500">${escapeHtml(ctx.region)} • ${escapeHtml(ctx.town)} • ${escapeHtml(moCatLbl(t.category || 'כללי'))}</span>
              ${priorityBadge(t.priority)}
            </div>
            <div class="flex items-center gap-1.5 flex-wrap mt-1">
              <h3 class="text-base font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(ctx.displayName)}</h3>
              ${gardenAddressBadgeHtml(ctx.garden, ctx.town, ctx.address)}
            </div>
            ${(ctx.garden && typeof ctx.garden.lat === 'number' && typeof ctx.garden.lng === 'number') ? `
              <div class="text-[11px] mt-0.5 text-sky-800 font-semibold">${escapeHtml(nav.label)}</div>
            ` : ''}
          </div>
          ${statusBadge(t.status)}
        </div>

        <div class="flex items-start justify-between gap-1.5 mt-2">
          <p class="text-sm font-bold text-slate-800">${escapeHtml(t.title)}</p>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="openTransferTicketModal('${t.id}')" title="העבר ל${escapeAttr(moLbl('siteShort', 'יעד'))} אחר" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-extrabold px-2 py-0.5 rounded-lg transition">🔄 ${escapeHtml(moLbl('siteShort', 'יעד'))}</button>
            ${isManagerMode() ? `<button type="button" onclick="openWorkModalFocusTitle('${t.id}')" title="ערוך כותרת" class="bg-slate-50 hover:bg-teal-50 text-teal-800 border border-slate-300 hover:border-teal-400 text-[11px] font-bold px-2 py-0.5 rounded-lg transition">✏️ שם</button>` : ''}
          </div>
        </div>
        ${buildTicketAgeAndAuditHtml(t)}
        ${t.description ? `<p class="text-xs text-slate-500 mt-1">${escapeHtml(t.description)}</p>` : ''}
        ${t.notes ? `<div class="mt-2 text-xs bg-emerald-50 text-emerald-900 p-2 rounded-lg border border-emerald-200"><strong>סיכום ביצוע:</strong> ${escapeHtml(t.notes)}</div>` : ''}
        ${matsHtml}
        ${photosHtml}
        ${buildBuildingUpdatesStripHtml(t.id, true)}
        ${directStatusHtml}

        ${(isLeadMode && isManagerMode()) ? `
          <div class="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
            <div class="flex items-center gap-1">
              <span class="text-xs font-bold text-slate-500">דחיפות:</span>
              <select onchange="changeTicketPriority('${t.id}', this.value)" class="bg-slate-100 border border-slate-300 rounded-lg px-2 py-1 text-xs font-extrabold text-slate-800">
                <option value="דחופה" ${t.priority === 'דחופה' ? 'selected' : ''}>🔴 דחופה</option>
                <option value="גבוהה" ${t.priority === 'גבוהה' ? 'selected' : ''}>🟠 גבוהה</option>
                <option value="רגילה" ${t.priority === 'רגילה' ? 'selected' : ''}>🟢 רגילה</option>
              </select>
            </div>
            <div class="flex items-center gap-1">
              <span class="text-xs font-bold text-slate-500">צוות:</span>
              <select onchange="reassignTech('${t.id}', this.value)" class="bg-slate-100 border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800">
                ${memberChoices.map(name => `<option value="${escapeAttr(name)}" ${t.assigned_to === name ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}
              </select>
            </div>
          </div>
        ` : ''}

        <div class="grid ${((!window.BillingEngine || window.BillingEngine.hasFeature('completion_cards')) && (t.status === 'טופלה' || hasTicketAnyPhoto(t))) ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5 mt-3 pt-2.5 border-t border-slate-100">
          <a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" class="bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-sky-200/80 transition">
            <span>🧭</span>
            <span>Waze</span>
          </a>
          <button type="button" onclick="event.stopPropagation(); shareTicketWhatsAppById('${escapeAttr(t.id)}')" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-emerald-200/80 transition">
            <span>💬</span>
            <span>וואטסאפ</span>
          </button>
          ${((!window.BillingEngine || window.BillingEngine.hasFeature('completion_cards')) && (t.status === 'טופלה' || hasTicketAnyPhoto(t))) ? `
            <button type="button" onclick="event.stopPropagation(); openCompletionCardModal('${escapeAttr(t.id)}')" class="bg-teal-50 hover:bg-teal-100 text-teal-900 font-bold text-xs py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-teal-200 transition">
              <span>🖼️</span>
              <span>כרטיס</span>
            </button>
          ` : ''}
          <button onclick="openWorkModal('${t.id}')" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white font-bold text-xs py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1 shadow-sm transition">
            <span>${moProfile().icon || '📋'}</span>
            <span>${isManagerMode() ? 'עריכה' : 'עדכון'}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderTechView() {
  const selectedTech = document.getElementById('techSelector').value;
  const selectedReg = document.getElementById('techRegionFilter').value || 'ALL';
  const q = (document.getElementById('techSearchInput')?.value || '').trim();

  const homeBar = document.getElementById('homeRegionBarTech');
  if (homeBar) homeBar.innerHTML = buildHomeRegionBarHtml();
  if (typeof renderUpcomingScheduleTopBanner === 'function') renderUpcomingScheduleTopBanner();

  const effectiveReg = (selectedReg !== 'ALL')
    ? selectedReg
    : ((!q && homeRegion && homeRegionOnly && getAllRegions().includes(homeRegion)) ? homeRegion : 'ALL');

  let scoped = selectedTech === 'ALL'
    ? tickets
    : tickets.filter(t => t.assigned_to === selectedTech);

  if (effectiveReg !== 'ALL') {
    scoped = scoped.filter(t => resolveTicketContext(t).region === effectiveReg);
  }

  const doneInMem = scoped.filter(t => t.status === 'טופלה').length;
  const useArchiveEstimate = !archiveLoaded && selectedTech === 'ALL' && effectiveReg === 'ALL' && archiveClosedCount > doneInMem;
  const doneCount = useArchiveEstimate ? archiveClosedCount : doneInMem;
  const totalCount = useArchiveEstimate ? (scoped.length - doneInMem + archiveClosedCount) : scoped.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  document.getElementById('techProgressText').textContent = `${doneCount} / ${totalCount}`;
  document.getElementById('techProgressBar').style.width = `${pct}%`;

  let filtered = scoped;
  if (techFilter === 'active') filtered = filtered.filter(t => t.status !== 'טופלה');
  else if (techFilter === 'open') filtered = filtered.filter(t => t.status === 'פתוחה');
  else if (techFilter === 'inprog') filtered = filtered.filter(t => t.status === 'בטיפול');
  else if (techFilter === 'waiting') filtered = filtered.filter(t => t.status === 'ממתין לחלק');
  else if (techFilter === 'done') filtered = filtered.filter(t => t.status === 'טופלה');

  if (q) {
    filtered = filtered.filter(t => {
      const ctx = resolveTicketContext(t);
      return safeMatchesSmartSearch(
        `${t.kindergarten || ''} ${ctx.displayName || ''} ${ctx.address || ''} ${t.title || ''} ${t.description || ''} ${t.notes || ''} ${ctx.town || ''} ${ctx.region || ''} ${t.category || ''} ${t.assigned_to || ''} ${t.id || ''}`,
        q
      );
    });
  }

  const container = document.getElementById('techTicketsList');
  container.innerHTML = techViewMode === 'grouped'
    ? renderGroupedTickets(filtered, false, techSortMode, { region: effectiveReg, town: 'ALL', search: q })
    : renderFlatTickets(filtered, false, techSortMode);
}

function renderLeadView() {
  const regFilter = document.getElementById('leadRegionFilter').value || 'ALL';
  const townFilter = document.getElementById('leadTownFilter').value || 'ALL';
  const stFilter = document.getElementById('leadStatusFilter').value || 'ACTIVE';
  const q = (document.getElementById('leadSearchInput')?.value || '').trim();

  if ((stFilter === 'טופלה' || stFilter === 'ALL') && !archiveLoaded && !archiveLoading) {
    ensureArchiveLoaded(true);
  }

  const homeBar = document.getElementById('homeRegionBarLead');
  if (homeBar) homeBar.innerHTML = buildHomeRegionBarHtml();
  if (typeof renderUpcomingScheduleTopBanner === 'function') renderUpcomingScheduleTopBanner();

  const effectiveReg = (regFilter !== 'ALL')
    ? regFilter
    : ((!q && townFilter === 'ALL' && homeRegion && homeRegionOnly && getAllRegions().includes(homeRegion)) ? homeRegion : 'ALL');

  let scoped = tickets;
  if (effectiveReg !== 'ALL') {
    scoped = scoped.filter(t => resolveTicketContext(t).region === effectiveReg);
  }
  if (townFilter !== 'ALL') {
    scoped = scoped.filter(t => resolveTicketContext(t).town === townFilter);
  }

  document.getElementById('leadOpenCount').textContent = scoped.filter(t => t.status === 'פתוחה').length;
  document.getElementById('leadProgressCount').textContent = scoped.filter(t => t.status === 'בטיפול').length;
  document.getElementById('leadWaitingCount').textContent = scoped.filter(t => t.status === 'ממתין לחלק').length;
  const closedCountLead = scoped.filter(t => t.status === 'טופלה').length;
  document.getElementById('leadDoneCount').textContent = (!archiveLoaded && effectiveReg === 'ALL' && townFilter === 'ALL')
    ? Math.max(closedCountLead, archiveClosedCount)
    : closedCountLead;

  let filtered = scoped;
  if (stFilter === 'ACTIVE') {
    filtered = scoped.filter(t => t.status !== 'טופלה');
  } else if (stFilter !== 'ALL') {
    filtered = scoped.filter(t => t.status === stFilter);
  }

  if (q) {
    filtered = filtered.filter(t => {
      const ctx = resolveTicketContext(t);
      return safeMatchesSmartSearch(
        `${t.kindergarten || ''} ${ctx.displayName || ''} ${ctx.address || ''} ${t.title || ''} ${t.description || ''} ${t.notes || ''} ${ctx.town || ''} ${ctx.region || ''} ${t.category || ''} ${t.assigned_to || ''} ${t.id || ''}`,
        q
      );
    });
  }

  const container = document.getElementById('leadTicketsList');
  container.innerHTML = leadViewMode === 'grouped'
    ? renderGroupedTickets(filtered, true, leadSortMode, { region: effectiveReg, town: townFilter, search: q })
    : renderFlatTickets(filtered, true, leadSortMode);
}

function reassignTech(ticketId, newTech) {
  if (!isManagerMode()) {
    openPinUnlockModal(() => reassignTech(ticketId, newTech), 'manager', true);
    return;
  }
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  saveTicket({ ...t, assigned_to: newTech });
}

function changeTicketPriority(ticketId, newPriority) {
  if (!isManagerMode()) {
    openPinUnlockModal(() => changeTicketPriority(ticketId, newPriority), 'manager', true);
    return;
  }
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  saveTicket({ ...t, priority: newPriority });
}

function renderAdminView() {
  const total = tickets.length;
  let open = 0, inProg = 0, waiting = 0, done = 0;

  const regStats = new Map();
  const townStats = new Map();
  const catCounts = new Map();

  for (let i = 0; i < tickets.length; i++) {
    const t = tickets[i];
    if (t.status === 'פתוחה') open++;
    else if (t.status === 'בטיפול') inProg++;
    else if (t.status === 'ממתין לחלק') waiting++;
    else if (t.status === 'טופלה') done++;

    const ctx = resolveTicketContext(t);
    let rs = regStats.get(ctx.region);
    if (!rs) { rs = { total: 0, done: 0 }; regStats.set(ctx.region, rs); }
    rs.total++;
    if (t.status === 'טופלה') rs.done++;

    let ts = townStats.get(ctx.town);
    if (!ts) { ts = { total: 0, done: 0 }; townStats.set(ctx.town, ts); }
    ts.total++;
    if (t.status === 'טופלה') ts.done++;

    const c = t.category || 'כללי';
    catCounts.set(c, (catCounts.get(c) || 0) + 1);
  }

  const regGardenCounts = new Map();
  const townGardenCounts = new Map();
  for (let i = 0; i < gardensList.length; i++) {
    const g = gardensList[i];
    if (g.region) regGardenCounts.set(g.region, (regGardenCounts.get(g.region) || 0) + 1);
    if (g.town) townGardenCounts.set(g.town, (townGardenCounts.get(g.town) || 0) + 1);
  }

  const rate = total ? Math.round((done / total) * 100) : 0;

  document.getElementById('admTotal').textContent = total;
  document.getElementById('admOpen').textContent = open;
  document.getElementById('admInProg').textContent = inProg;
  document.getElementById('admWaiting').textContent = waiting;
  document.getElementById('admRate').textContent = `${rate}%`;

  const regions = getAllRegions();
  document.getElementById('adminRegionBars').innerHTML = regions.map(reg => {
    const st = regStats.get(reg) || { total: 0, done: 0 };
    const regGardensCount = regGardenCounts.get(reg) || 0;
    const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
    const regMgrs = getManagersForRegion(reg);
    const mgrs = regMgrs.map(m => m.name).join(', ');
    const regTeam = getStaffForRegion(reg).join(', ');
    const theme = getThemeForRegionOnMap(reg);
    return `
      <div>
        <div class="flex justify-between text-xs font-bold mb-1 gap-2">
          <span class="text-slate-800 flex items-center gap-1.5 flex-wrap">
            <span class="w-3 h-3 rounded-full inline-block shrink-0 border" style="background:${theme.fill}; border-color:${theme.stroke};"></span>
            <span>🗺️ ${escapeHtml(reg)}</span>
            <span class="text-slate-400 font-medium">(${regGardensCount} ${escapeHtml(moLbl('sites', 'יעדים'))}${mgrs ? ' • מנהל: ' + escapeHtml(mgrs) : ''}${regTeam ? ' • צוות: ' + escapeHtml(regTeam) : ''})</span>
          </span>
          <span class="text-slate-500 shrink-0">${st.done}/${st.total} טופלו (${pct}%)</span>
        </div>
        <div class="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
          <div class="h-full rounded-full transition-all" style="width: ${pct}%; background: ${theme.stroke};"></div>
        </div>
      </div>
    `;
  }).join('');

  const towns = getTownsForRegion('ALL');
  document.getElementById('adminTownBars').innerHTML = towns.map(town => {
    const st = townStats.get(town) || { total: 0, done: 0 };
    const townGardensCount = townGardenCounts.get(town) || 0;
    const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
    return `
      <div>
        <div class="flex justify-between text-xs font-bold mb-1">
          <span class="text-slate-800">${escapeHtml(town)} <span class="text-slate-400 font-medium">(${townGardensCount} ${escapeHtml(moLbl('sites', 'יעדים'))})</span></span>
          <span class="text-slate-500">${st.done}/${st.total} טופלו (${pct}%)</span>
        </div>
        <div class="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
          <div class="bg-teal-600 h-full rounded-full" style="width: ${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  const categories = getActiveTemplateCategories();
  document.getElementById('adminCategoryGrid').innerHTML = categories.map(cat => {
    const count = catCounts.get(cat) || 0;
    return `
      <div class="bg-slate-50 border border-slate-200/80 rounded-xl p-3 flex items-center justify-between">
        <span class="text-xs font-bold text-slate-700">${cat}</span>
        <span class="text-sm font-extrabold text-teal-800 bg-teal-100/70 px-2.5 py-0.5 rounded-lg">${count}</span>
      </div>
    `;
  }).join('');

  if (!window.BillingEngine || window.BillingEngine.hasFeature('national_map')) {
    scheduleAdminNationalMapRender();
  }
  if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) {
    window.BillingEngine.applyPlanUiAdaptation();
  }
}

// ==================== INTERACTIVE NATIONWIDE COMMAND MAP (LEAFLET + PASTEL MANAGER ZONES) ====================
const MANAGER_MAP_PALETTE = [
  { name: 'טורקיז', fill: '#5eead4', stroke: '#0f766e', badgeBg: '#ccfbf1', badgeText: '#115e59', badgeBorder: '#5eead4' },
  { name: 'תכלת', fill: '#7dd3fc', stroke: '#0369a1', badgeBg: '#e0f2fe', badgeText: '#075985', badgeBorder: '#7dd3fc' },
  { name: 'לבנדר', fill: '#c4b5fd', stroke: '#6d28d9', badgeBg: '#ede9fe', badgeText: '#5b21b6', badgeBorder: '#c4b5fd' },
  { name: 'אפרסק', fill: '#fcd34d', stroke: '#b45309', badgeBg: '#fef3c7', badgeText: '#92400e', badgeBorder: '#fcd34d' },
  { name: 'ורוד', fill: '#fda4af', stroke: '#be123c', badgeBg: '#ffe4e6', badgeText: '#9f1239', badgeBorder: '#fda4af' },
  { name: 'מנטה', fill: '#86efac', stroke: '#15803d', badgeBg: '#dcfce7', badgeText: '#166534', badgeBorder: '#86efac' },
  { name: 'אינדיגו', fill: '#a5b4fc', stroke: '#4338ca', badgeBg: '#e0e7ff', badgeText: '#3730a3', badgeBorder: '#a5b4fc' },
  { name: 'אלמוג', fill: '#fdba74', stroke: '#c2410c', badgeBg: '#ffedd5', badgeText: '#9a3412', badgeBorder: '#fdba74' },
  { name: 'ליים', fill: '#bef264', stroke: '#4d7c0f', badgeBg: '#ecfccb', badgeText: '#3f6212', badgeBorder: '#bef264' },
  { name: 'סגול רך', fill: '#f0abfc', stroke: '#a21caf', badgeBg: '#fae8ff', badgeText: '#86198f', badgeBorder: '#f0abfc' }
];
const UNASSIGNED_MAP_THEME = {
  name: 'כללי', fill: '#cbd5e1', stroke: '#475569', badgeBg: '#f1f5f9', badgeText: '#334155', badgeBorder: '#cbd5e1'
};

// Built-in coordinate directory for Israeli settlements & cities (instant rendering even before exact GPS pinning)
const ISRAEL_TOWN_COORDS = {
  // Shomron & Binyamin
  'אריאל': [32.1065, 35.1844],
  'שערי תקווה': [32.1260, 35.0258],
  'ברוכין': [32.0719, 35.0917],
  'שבי שומרון': [32.2636, 35.1842],
  'יקיר': [32.1489, 35.1114],
  'לשם': [32.0672, 35.0597],
  'עלי זהב': [32.0650, 35.0630],
  'קרני שומרון': [32.1725, 35.0956],
  'ברקן': [32.1086, 35.1072],
  'אלקנה': [32.1103, 35.0339],
  'עץ אפרים': [32.1194, 35.0414],
  'אורנית': [32.1325, 35.0022],
  'קדומים': [32.2122, 35.1583],
  'עמנואל': [32.1603, 35.1342],
  'פדואל': [32.0608, 35.0508],
  'רבבה': [32.1264, 35.1258],
  'נופים': [32.1558, 35.1028],
  'אלפי מנשה': [32.1694, 35.0167],
  'צופים': [32.1892, 35.0067],
  'סלעית': [32.2442, 35.0414],
  'איתמר': [32.1706, 35.3086],
  'אלון מורה': [32.2383, 35.3292],
  'יצהר': [32.1683, 35.2383],
  'הר ברכה': [32.1931, 35.2650],
  'קריית נטפים': [32.1047, 35.1211],
  'כפר תפוח': [32.1097, 35.2492],
  'מגדלים': [32.0942, 35.3514],
  'מעלה אפרים': [32.0750, 35.4025],
  'אבני חפץ': [32.2789, 35.0608],
  'עינב': [32.2839, 35.1192],
  'שקד': [32.4694, 35.1714],
  'חיננית': [32.4733, 35.1900],
  'טל מנשה': [32.4744, 35.1783],
  'ריחן': [32.4800, 35.1583],
  'טלמון': [31.9369, 35.1342],
  'דולב': [31.9261, 35.1306],
  'נריה': [31.9467, 35.1267],
  'נווה צוף': [32.0006, 35.1233],
  'חלמיש': [32.0006, 35.1233],
  'עטרת': [32.0006, 35.1931],
  'כוכב השחר': [31.9597, 35.3497],
  'רימונים': [31.9347, 35.3358],
  'מעלה מכמש': [31.8742, 35.2994],
  'כפר אדומים': [31.8253, 35.3364],
  'אלון': [31.8292, 35.3556],
  'מצפה יריחו': [31.8161, 35.3983],
  'נווה דניאל': [31.6819, 35.1467],
  'אלעזר': [31.6639, 35.1419],
  'כפר עציון': [31.6514, 35.1156],
  'בת עין': [31.6606, 35.0956],
  'קריית ארבע': [31.5297, 35.1181],
  'שילה': [32.0558, 35.2894],
  'עלי': [32.0706, 35.2658],
  'עפרה': [31.9567, 35.2581],
  'בית אל': [31.9417, 35.2225],
  'כוכב יעקב': [31.8808, 35.2464],
  'פסגות': [31.9083, 35.2256],
  'גבע בנימין': [31.8528, 35.2494],
  'אדם': [31.8528, 35.2494],
  'נעלה': [31.9561, 35.0494],
  'נילי': [31.9597, 35.0394],
  'חשמונאים': [31.9297, 35.0258],
  'מודיעין עילית': [31.9333, 35.0422],
  'כפר האורנים': [31.9206, 35.0206],
  'לפיד': [31.9161, 35.0322],
  'מעלה אדומים': [31.7772, 35.2981],
  'אפרת': [31.6536, 35.1517],
  'אלון שבות': [31.6561, 35.1258],
  'גוש עציון': [31.6561, 35.1258],
  'תקוע': [31.6525, 35.2278],
  'נוקדים': [31.6442, 35.2414],
  'ביתר עילית': [31.6969, 35.1156],
  'גבעת זאב': [31.8606, 35.1667],
  // Elad, Rosh HaAyin & Center
  'אלעד': [32.0522, 34.9514],
  'ראש העין': [32.0956, 34.9566],
  'פתח תקווה': [32.0871, 34.8878],
  'בני ברק': [32.0833, 34.8333],
  'רמת גן': [32.0823, 34.8106],
  'גבעתיים': [32.0717, 34.8100],
  'גבעת שמואל': [32.0786, 34.8481],
  'תל אביב': [32.0853, 34.7818],
  'תל אביב יפו': [32.0853, 34.7818],
  'בת ים': [32.0167, 34.7500],
  'חולון': [32.0114, 34.7748],
  'ראשון לציון': [31.9730, 34.7925],
  'יהוד': [32.0331, 34.8881],
  'יהוד מונוסון': [32.0331, 34.8881],
  'אור יהודה': [32.0292, 34.8578],
  'קריית אונו': [32.0636, 34.8553],
  'סביון': [32.0494, 34.8772],
  'גני תקווה': [32.0600, 34.8731],
  'שוהם': [32.0003, 34.9456],
  'לוד': [31.9510, 34.8881],
  'רמלה': [31.9292, 34.8656],
  'באר יעקב': [31.9436, 34.8344],
  'נס ציונה': [31.9293, 34.7987],
  'רחובות': [31.8928, 34.8113],
  'יבנה': [31.8781, 34.7398],
  'גדרה': [31.8128, 34.7794],
  'מודיעין': [31.8969, 35.0104],
  'מודיעין מכבים רעות': [31.8969, 35.0104],
  'אזור': [32.0239, 34.8058],
  'רמת השרון': [32.1461, 34.8394],
  'הרצליה': [32.1624, 34.8447],
  'רעננה': [32.1848, 34.8713],
  'כפר סבא': [32.1750, 34.9069],
  'הוד השרון': [32.1500, 34.8886],
  'נתניה': [32.3215, 34.8532],
  'כפר יונה': [32.3169, 34.9353],
  'קדימה צורן': [32.2764, 34.9136],
  'אבן יהודה': [32.2700, 34.8878],
  'תל מונד': [32.2500, 34.9194],
  'כוכב יאיר': [32.2239, 34.9917],
  // Sharon, Haifa & North
  'חדרה': [32.4340, 34.9197],
  'פרדס חנה': [32.4711, 34.9675],
  'כרכור': [32.4733, 34.9850],
  'פרדס חנה כרכור': [32.4722, 34.9760],
  'זכרון יעקב': [32.5708, 34.9531],
  'בנימינה': [32.5214, 34.9469],
  'אור עקיבא': [32.5067, 34.9219],
  'קיסריה': [32.5000, 34.8994],
  'חריש': [32.4597, 35.0439],
  'חיפה': [32.7940, 34.9896],
  'נשר': [32.7711, 35.0394],
  'טירת כרמל': [32.7611, 34.9719],
  'קריית אתא': [32.8056, 35.1053],
  'קריית ביאליק': [32.8275, 35.0858],
  'קריית מוצקין': [32.8378, 35.0772],
  'קריית ים': [32.8489, 35.0686],
  'עכו': [32.9278, 35.0817],
  'נהריה': [33.0058, 35.0942],
  'כרמיאל': [32.9186, 35.3050],
  'עפולה': [32.6078, 35.2897],
  'מגדל העמק': [32.6758, 35.2414],
  'נוף הגליל': [32.7078, 35.3247],
  'נצרת': [32.7019, 35.3035],
  'טבריה': [32.7922, 35.5312],
  'צפת': [32.9646, 35.4960],
  'ראש פינה': [32.9686, 35.5425],
  'קריית שמונה': [33.2073, 35.5721],
  'קצרין': [32.9906, 35.6914],
  'מעלות': [33.0167, 35.2708],
  'מעלות תרשיחא': [33.0167, 35.2708],
  'יקנעם': [32.6594, 35.1100],
  'בית שאן': [32.4972, 35.4969],
  // Jerusalem & South
  'ירושלים': [31.7683, 35.2137],
  'בית שמש': [31.7470, 34.9881],
  'מבשרת ציון': [31.8017, 35.1506],
  'אשדוד': [31.8044, 34.6553],
  'אשקלון': [31.6688, 34.5743],
  'חוף אשקלון': [31.6550, 34.6150],
  'קריית גת': [31.6100, 34.7642],
  'קריית מלאכי': [31.7292, 34.7458],
  'שדרות': [31.5250, 34.5969],
  'נתיבות': [31.4231, 34.5892],
  'אופקים': [31.3141, 34.6203],
  'באר שבע': [31.2530, 34.7915],
  'עומר': [31.2656, 34.8478],
  'להבים': [31.3728, 34.8164],
  'מיתר': [31.3267, 34.9389],
  'דימונה': [31.0694, 35.0333],
  'ערד': [31.2589, 35.2125],
  'ירוחם': [30.9883, 34.9317],
  'מצפה רמון': [30.6103, 34.8019],
  'אילת': [29.5581, 34.9482],
  // Major US & Global Cities (instant plotting for NYC / US teams)
  'New York': [40.7128, -74.0060],
  'NYC': [40.7128, -74.0060],
  'Manhattan': [40.7831, -73.9712],
  'Brooklyn': [40.6782, -73.9442],
  'Queens': [40.7282, -73.7949],
  'Bronx': [40.8448, -73.8648],
  'Staten Island': [40.5795, -74.1502],
  'Jersey City': [40.7178, -74.0431],
  'Hoboken': [40.7440, -74.0324],
  'Newark': [40.7357, -74.1724],
  'Long Island': [40.7891, -73.1350],
  'Miami': [25.7617, -80.1918],
  'Los Angeles': [34.0522, -118.2437],
  'Chicago': [41.8781, -87.6298],
  'Boston': [42.3601, -71.0589],
  'Philadelphia': [39.9526, -75.1652],
  'Houston': [29.7604, -95.3698],
  'Dallas': [32.7767, -96.7970],
  'Austin': [30.2672, -97.7431],
  'Atlanta': [33.7490, -84.3880],
  'San Francisco': [37.7749, -122.4194],
  'Seattle': [47.6062, -122.3321],
  'Washington': [38.9072, -77.0369],
  'Denver': [39.7392, -104.9903],
  'Phoenix': [33.4484, -112.0740],
  'Las Vegas': [36.1699, -115.1398],
  'Honolulu': [21.3069, -157.8583],
  'הונלולו': [21.3069, -157.8583],
  'London': [51.5072, -0.1276],
  'Toronto': [43.6532, -79.3832]
};

const ISRAEL_REGION_COORDS = {
  'השומרון': [32.125, 35.125],
  'שומרון': [32.125, 35.125],
  'אלעד': [32.0522, 34.9514],
  'אלעד/ראש העין': [32.074, 34.954],
  'מרכז': [32.055, 34.835],
  'יישובי המרכז': [32.035, 34.855],
  'שפלה': [31.895, 34.815],
  'שרון': [32.220, 34.885],
  'ירושלים': [31.768, 35.214],
  'ירושלים והסביבה': [31.768, 35.214],
  'צפון': [32.810, 35.260],
  'דרום': [31.360, 34.730]
};

let adminMapInstance = null;
let adminMapTileLayer = null;
let adminMapZonesLayer = null;
let adminMapMarkersLayer = null;
let adminMapTileMode = 'light'; // 'light' | 'osm' | 'sat'
let adminMapStatusFilter = 'all'; // 'all' | 'open' | 'urgent'
let adminMapManagerFilter = 'ALL'; // 'ALL' | managerId | '__UNASSIGNED__'
let adminMapShowZones = true;
let adminMapFullscreen = false;
let adminMapHasAutoFitted = false;
let adminMapLeafletPromise = null;
let adminMapGeocodeCancelled = false;
let adminMapGeocodeRunning = false;
let _adminMapRenderTimer = null;
let adminMapMarkersByKey = new Map();

function getAdminMapPointKey(pt) {
  if (!pt || !pt.g) return '';
  return String(pt.g.id || pt.g._rawKindergarten || pt.g.name || '');
}

function switchAdminMapPopupToSite(pointKey) {
  const rec = adminMapMarkersByKey.get(String(pointKey || ''));
  if (!rec || !rec.marker) return;
  rec.marker.openPopup();
}

function zoomToAdminMapCluster(lat, lng) {
  if (!adminMapInstance || !isFinite(lat) || !isFinite(lng)) return;
  adminMapInstance.flyTo([lat, lng], 17, { duration: 0.65 });
}

function isAdminMapFullscreen() {
  return Boolean(adminMapFullscreen);
}

function getManagerMapTheme(managerId) {
  if (!managerId || managerId === '__UNASSIGNED__') return UNASSIGNED_MAP_THEME;
  const idx = areaManagersList.findIndex(m => m.id === managerId);
  if (idx < 0) return UNASSIGNED_MAP_THEME;
  return MANAGER_MAP_PALETTE[idx % MANAGER_MAP_PALETTE.length];
}

function getPrimaryManagerForRegionOnMap(regionName) {
  const reg = String(regionName || '').trim();
  if (!reg) return null;
  const exact = areaManagersList.find(m => m.region === reg);
  if (exact) return exact;
  return areaManagersList.find(m => m.region === 'ALL') || null;
}

function getThemeForRegionOnMap(regionName) {
  const mgr = getPrimaryManagerForRegionOnMap(regionName);
  return mgr ? getManagerMapTheme(mgr.id) : UNASSIGNED_MAP_THEME;
}

function loadLeafletCssOnce(href) {
  if (document.getElementById('perachLeafletCss')) return;
  const link = document.createElement('link');
  link.id = 'perachLeafletCss';
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function ensureLeafletLoaded() {
  if (window.L && typeof window.L.map === 'function') return Promise.resolve(window.L);
  if (adminMapLeafletPromise) return adminMapLeafletPromise;

  loadLeafletCssOnce('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
  adminMapLeafletPromise = loadExternalScriptOnce('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js')
    .then(() => {
      if (window.L) return window.L;
      throw new Error('Leaflet failed on unpkg');
    })
    .catch(() => {
      loadLeafletCssOnce('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
      return loadExternalScriptOnce('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js').then(() => window.L);
    });
  return adminMapLeafletPromise;
}

function lookupIsraeliTownCoord(rawTown, rawAddress = '', rawName = '', rawRegion = '') {
  const candidates = [rawTown, rawAddress, rawName].map(s => String(s || '').trim()).filter(Boolean);
  const normKeys = Object.keys(ISRAEL_TOWN_COORDS);

  // 1. Exact match on town name first
  for (const cand of candidates) {
    if (ISRAEL_TOWN_COORDS[cand]) {
      return { lat: ISRAEL_TOWN_COORDS[cand][0], lng: ISRAEL_TOWN_COORDS[cand][1], precision: 'town', matchedTown: cand };
    }
  }

  // 2. Normalized substring match (longest town name first to avoid partial collisions)
  const sortedTownKeys = normKeys.slice().sort((a, b) => b.length - a.length);
  for (const cand of candidates) {
    const cleanCand = cand.replace(/["'״׳-]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const k of sortedTownKeys) {
      if (cand.includes(k) || cleanCand.includes(k.replace(/["'״׳-]/g, ' '))) {
        return { lat: ISRAEL_TOWN_COORDS[k][0], lng: ISRAEL_TOWN_COORDS[k][1], precision: 'town', matchedTown: k };
      }
    }
  }

  // 3. Fallback by region name
  const reg = String(rawRegion || '').trim();
  if (reg) {
    if (ISRAEL_REGION_COORDS[reg]) {
      return { lat: ISRAEL_REGION_COORDS[reg][0], lng: ISRAEL_REGION_COORDS[reg][1], precision: 'region', matchedTown: reg };
    }
    for (const rk of Object.keys(ISRAEL_REGION_COORDS)) {
      if (reg.includes(rk) || rk.includes(reg)) {
        return { lat: ISRAEL_REGION_COORDS[rk][0], lng: ISRAEL_REGION_COORDS[rk][1], precision: 'region', matchedTown: rk };
      }
    }
  }

  return null;
}

// ==================== LAZY LOADER SHIM: NATIONWIDE COMMAND MAP (mod-map.js) ====================
let _modMapLoaded = false;

async function ensureMapModuleLoaded() {
  if (_modMapLoaded) return true;
  await loadExternalScriptOnce('./mod-map.js?v=multiorder-v58');
  _modMapLoaded = true;
  return true;
}

function scheduleAdminNationalMapRender(shouldFitBounds = false) {
  if (currentRole !== 'admin' || !isManagerMode()) return;
  ensureMapModuleLoaded()
    .then(() => { if (_modMapLoaded) scheduleAdminNationalMapRender(shouldFitBounds); })
    .catch(() => {
      const loadingEl = document.getElementById('adminMapLoadingOverlay');
      if (loadingEl) {
        loadingEl.innerHTML = '<div class="text-2xl">⚠️</div><div class="text-xs font-extrabold text-rose-700">לא ניתן לטעון את המפה (בדוק חיבור לרשת)</div>';
        loadingEl.classList.remove('hidden');
      }
    });
}

function setAdminMapFullscreen(val) {
  adminMapFullscreen = Boolean(val);
  document.getElementById('adminNationalMapCard')?.classList.toggle('perach-map-fullscreen', adminMapFullscreen);
  document.body.style.overflow = adminMapFullscreen ? 'hidden' : '';
  if (typeof updateFeedbackFabUi === 'function') {
    updateFeedbackFabUi();
  }
}

function initOrUpdateAdminNationalMap(shouldFitBounds = false) {
  return ensureMapModuleLoaded().then(() => {
    if (_modMapLoaded) return initOrUpdateAdminNationalMap(shouldFitBounds);
  }).catch(() => {});
}

// ==================== NEW TICKET MODAL (REQUIRES TEACHER OR MANAGER MODE) ====================
function checkNewTicketDuplicates() {
  const box = document.getElementById('ntDuplicateWarningBox');
  const titleEl = document.getElementById('ntDuplicateWarningTitle');
  const listEl = document.getElementById('ntDuplicateWarningList');
  const sel = document.getElementById('ntGardenSelect');
  if (!box || !titleEl || !listEl || !sel) return;

  if (!sel.value || sel.value === '__CUSTOM__') {
    box.classList.add('hidden');
    return;
  }

  const targetG = (typeof getAllSearchableGardens === 'function' ? getAllSearchableGardens() : gardensList).find(g => g.id === sel.value);
  if (!targetG) {
    box.classList.add('hidden');
    return;
  }

  const chosenCat = document.getElementById('ntCategory')?.value || '';
  const typedTitle = (document.getElementById('ntTitle')?.value || '').trim().toLowerCase();
  const typedWords = typedTitle.split(/[\s,.\-–/]+/).filter(w => w.length >= 3);

  const openAtGarden = getActiveTicketsForGardenObj(targetG);
  const matches = openAtGarden.filter(t => {
    if (chosenCat && t.category === chosenCat) return true;
    if (typedWords.length) {
      const hay = `${t.title || ''} ${t.description || ''}`.toLowerCase();
      if (typedWords.some(w => hay.includes(w))) return true;
    }
    return false;
  });

  if (!matches.length) {
    box.classList.add('hidden');
    return;
  }

  titleEl.textContent = matches.length === 1
    ? `שים לב! כבר קיימת ${moLbl('taskShort', 'משימה')} פתוחה דומה ב${moLbl('siteShort', 'יעד')} זה:`
    : `שים לב! כבר יש ${matches.length} ${moLbl('tasks', 'משימות')} פתוחות דומות ב${moLbl('siteShort', 'יעד')} זה:`;
  listEl.innerHTML = matches.slice(0, 4).map(t => `
    <div class="bg-white/90 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
      <div class="min-w-0">
        <span class="font-extrabold text-slate-900">${escapeHtml(t.title)}</span>
        <span class="text-slate-500 mr-1">(${escapeHtml(moCatLbl(t.category || 'כללי'))} • ${escapeHtml(formatDateOnlyShortHe(t.created_at) || 'פתוחה')})</span>
      </div>
      <span class="shrink-0 font-extrabold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">${escapeHtml(moStatusLbl(t.status))}</span>
    </div>
  `).join('');
  box.classList.remove('hidden');
}

function applyQuickTag(category, titlePrefix, forcedPriority) {
  const catSel = document.getElementById('ntCategory');
  const titleInp = document.getElementById('ntTitle');
  const prioSel = document.getElementById('ntPriority');

  if (catSel) catSel.value = category;
  if (forcedPriority && prioSel) prioSel.value = forcedPriority;

  if (titleInp) {
    const cur = titleInp.value.trim();
    if (!cur || cur.endsWith('-')) {
      titleInp.value = titlePrefix;
    } else if (!cur.startsWith(titlePrefix)) {
      titleInp.value = titlePrefix + cur;
    }
    titleInp.focus();
  }
  checkNewTicketDuplicates();
}

function configureNewTicketModalRoleUi() {
  setTimeout(() => { if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) window.BillingEngine.applyPlanUiAdaptation(); }, 0);
  const assignedWrap = document.getElementById('ntAssignedWrapper');
  const addrWrap = document.getElementById('ntAddressWrapper');
  const submitBtn = document.getElementById('ntSubmitBtn');
  const sel = document.getElementById('ntGardenSelect');

  if (isManagerMode()) {
    if (assignedWrap) assignedWrap.classList.remove('hidden');
    if (addrWrap) addrWrap.classList.remove('hidden');
    if (submitBtn) submitBtn.textContent = 'שמור ושייך';
  } else {
    // Teacher Mode: show ONLY options needed for opening a new ticket
    if (assignedWrap) assignedWrap.classList.add('hidden');
    if (addrWrap) {
      if (sel && sel.value === '__CUSTOM__') addrWrap.classList.remove('hidden');
      else addrWrap.classList.add('hidden');
    }
    if (submitBtn) submitBtn.textContent = `שלח ${moLbl('task', 'משימה')}`;
  }
}

function openNewTicketModal() {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!canOpenTickets()) {
    openPinUnlockModal(() => openNewTicketModal(), 'teacher', false);
    return;
  }
  populateNewTicketRegions('ALL');
  const qs = document.getElementById('ntQuickSearch');
  if (qs) qs.value = '';
  const srBox = document.getElementById('ntSearchResultsList');
  if (srBox) {
    srBox.classList.add('hidden');
    srBox.innerHTML = '';
  }
  const ntCat = document.getElementById('ntCategory');
  if (ntCat) ntCat.value = 'כללי';

  clearNewTicketPhoto();
  populateNewTicketTowns('ALL');
  populateNewTicketGardens();
  configureNewTicketModalRoleUi();
  checkNewTicketDuplicates();
  document.getElementById('newTicketModal').classList.remove('hidden');
}

function openNewTicketForGarden(gardenId, fallbackLabel, fallbackTown, fallbackRegion) {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!canOpenTickets()) {
    openPinUnlockModal(() => openNewTicketForGarden(gardenId, fallbackLabel, fallbackTown, fallbackRegion), 'teacher', false);
    return;
  }
  const gObj = gardenId ? gardensList.find(x => x.id === gardenId) : null;
  const targetRegion = (gObj && gObj.region) || fallbackRegion || 'ALL';
  populateNewTicketRegions(targetRegion);
  const qs = document.getElementById('ntQuickSearch');
  if (qs) qs.value = '';
  const srBox = document.getElementById('ntSearchResultsList');
  if (srBox) {
    srBox.classList.add('hidden');
    srBox.innerHTML = '';
  }
  const ntCat = document.getElementById('ntCategory');
  if (ntCat) ntCat.value = 'כללי';
  clearNewTicketPhoto();

  const targetTown = (gObj && gObj.town) || fallbackTown || 'ALL';
  populateNewTicketTowns(targetTown);
  populateNewTicketGardens(gardenId);
  if (!gardenId && fallbackLabel) {
    const sel = document.getElementById('ntGardenSelect');
    sel.value = '__CUSTOM__';
    onGardenSelectChange();
    document.getElementById('ntCustomGarden').value = fallbackLabel;
    const townSel = document.getElementById('ntTownSelect');
    const townInp = document.getElementById('ntTown');
    if (fallbackTown && townSel && townSel.value !== fallbackTown) {
      townSel.value = '__CUSTOM__';
      if (townInp) {
        townInp.classList.remove('hidden');
        townInp.required = true;
        townInp.value = fallbackTown;
      }
    }
  }
  syncNewTicketRegionalAssignee();
  configureNewTicketModalRoleUi();
  checkNewTicketDuplicates();
  document.getElementById('newTicketModal').classList.remove('hidden');
}

function compressImageFileToDataUrl(file, callback) {
  if (!file) {
    if (typeof callback === 'function') callback('');
    return;
  }
  const reader = new FileReader();
  reader.onerror = function() {
    if (typeof callback === 'function') callback('');
  };
  reader.onload = function(e) {
    const img = new Image();
    img.onerror = function() {
      if (typeof callback === 'function') callback('');
    };
    img.onload = function() {
      try {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1024;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        callback(canvas.toDataURL('image/jpeg', 0.72));
      } catch (err) {
        callback('');
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function compressImageFilePromise(file) {
  return new Promise(resolve => {
    compressImageFileToDataUrl(file, dataUrl => resolve(dataUrl || ''));
  });
}

async function compressFilesListToDataUrls(files) {
  const results = [];
  for (let i = 0; i < files.length; i++) {
    const dataUrl = await compressImageFilePromise(files[i]);
    if (dataUrl) results.push(dataUrl);
  }
  return results;
}

async function handleNewTicketPhotoUpload(event) {
  const files = Array.from((event.target && event.target.files) || []);
  if (event.target) event.target.value = '';
  if (!files.length) return;

  const remaining = MAX_PHOTOS_PER_SLOT - newTicketPhotoBefore.length;
  if (remaining <= 0) {
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות. כדי להוסיף אחרת, הסר אחת מהתמונות הקיימות.`);
    return;
  }
  const toProcess = files.slice(0, remaining);
  const compressed = await compressFilesListToDataUrls(toProcess);
  if (!compressed.length) {
    alert(isEnUi() ? 'Could not process the selected image. Try a JPG/PNG photo.' : 'לא ניתן היה לעבד את התמונה שנבחרה — נסה צילום אחר.');
    return;
  }
  compressed.forEach(url => {
    if (newTicketPhotoBefore.length < MAX_PHOTOS_PER_SLOT) {
      newTicketPhotoBefore.push(url);
    }
  });
  renderNewTicketPhotoPreview();
  if (files.length > remaining) {
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות (נשמרו ${newTicketPhotoBefore.length} מתוך ${MAX_PHOTOS_PER_SLOT}).`);
  }
}

function removeNewTicketPhoto(idx) {
  if (idx < 0 || idx >= newTicketPhotoBefore.length) return;
  newTicketPhotoBefore.splice(idx, 1);
  renderNewTicketPhotoPreview();
}

function clearNewTicketPhoto() {
  newTicketPhotoBefore = [];
  const camInp = document.getElementById('ntPhotoCameraInput');
  const galInp = document.getElementById('ntPhotoGalleryInput');
  if (camInp) camInp.value = '';
  if (galInp) galInp.value = '';
  renderNewTicketPhotoPreview();
}

function renderNewTicketPhotoPreview() {
  const previewEl = document.getElementById('ntPhotoPreview');
  const clearBtn = document.getElementById('ntClearPhotoBtn');
  const countBadge = document.getElementById('ntPhotoCountBadge');
  const actionsRow = document.getElementById('ntPhotoActionsRow');
  const count = newTicketPhotoBefore.length;

  if (countBadge) {
    countBadge.textContent = `(${count}/${MAX_PHOTOS_PER_SLOT})`;
    countBadge.className = count >= MAX_PHOTOS_PER_SLOT
      ? 'text-[11px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-300 px-1.5 py-0.5 rounded-md'
      : 'text-[11px] font-extrabold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded-md';
  }
  if (actionsRow) {
    actionsRow.classList.toggle('opacity-50', count >= MAX_PHOTOS_PER_SLOT);
  }
  if (!previewEl) return;
  if (count > 0) {
    previewEl.innerHTML = `
      <div class="grid grid-cols-3 gap-2 mt-1">
        ${newTicketPhotoBefore.map((src, idx) => `
          <div class="relative">
            <img onclick="openDraftLightbox('newTicket', ${idx})" src="${src}" alt="תמונת תקלה ${idx + 1}" class="w-full h-24 object-cover rounded-xl border border-slate-300 shadow-2xs cursor-pointer" />
            <button type="button" onclick="event.stopPropagation(); removeNewTicketPhoto(${idx})" title="הסר תמונה" class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center shadow">✕</button>
          </div>
        `).join('')}
      </div>
    `;
    if (clearBtn) clearBtn.classList.remove('hidden');
  } else {
    previewEl.innerHTML = '<span class="text-[11px] text-slate-400">ניתן לצלם או לבחור עד 3 תמונות (כל צילום נוסף מצטרף לקיימות)</span>';
    if (clearBtn) clearBtn.classList.add('hidden');
  }
}

function closeNewTicketModal() {
  setTimeout(() => { if (typeof restoreDailyRouteIfPinned === 'function' && !isAnyModalOpen()) restoreDailyRouteIfPinned(); }, 0);
  document.getElementById('newTicketModal').classList.add('hidden');
  document.getElementById('newTicketForm').reset();
  const qs = document.getElementById('ntQuickSearch');
  if (qs) qs.value = '';
  const townInp = document.getElementById('ntTown');
  if (townInp) {
    townInp.classList.add('hidden');
    townInp.required = false;
  }
  clearNewTicketPhoto();
  flushPendingSyncIfIdle();
}

let _submittingNewTicket = false;
async function submitNewTicket(e) {
  e.preventDefault();
  if (_submittingNewTicket) return;
  if (!canOpenTickets()) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;

  const sel = document.getElementById('ntGardenSelect');
  if (!sel || !sel.value) {
    alert(`נא לבחור ${moLbl('site', 'יעד')} לפני השמירה.`);
    if (sel) sel.focus();
    return;
  }

  const rawRegionSel = document.getElementById('ntRegion')?.value || 'ALL';
  const townSelVal = document.getElementById('ntTownSelect')?.value || 'ALL';
  const customTownInputVal = (document.getElementById('ntTown')?.value || '').trim();
  const selectedTownFromUi = (townSelVal !== 'ALL' && townSelVal !== '__CUSTOM__')
    ? townSelVal
    : customTownInputVal;
  let townVal = selectedTownFromUi || 'כללי';
  let regionVal = (rawRegionSel && rawRegionSel !== 'ALL')
    ? rawRegionSel
    : (inferRegionFromTown(townVal) || regionsList[0] || getDefaultRegionName());
  const addressVal = document.getElementById('ntAddress').value.trim();

  let kindergartenDisplay = '';
  let dirChanged = false;

  if (sel.value === '__CUSTOM__') {
    const customName = document.getElementById('ntCustomGarden').value.trim();
    if (!customName) return;
    const tempGarden = {
      id: makeId('g'),
      name: customName,
      town: townVal,
      region: regionVal,
      address: addressVal,
      lat: null,
      lng: null
    };
    // Only add to master sites directory if in Manager Mode (and within plan quota)
    if (isManagerMode()) {
      if (window.BillingEngine && !window.BillingEngine.canAddResource('sites', gardensList.length, 1)) {
        return;
      }
      gardensList.unshift(tempGarden);
      dirChanged = true;
    }
    kindergartenDisplay = gardenTicketKey(tempGarden);
  } else {
    const gIdx = gardensList.findIndex(x => x.id === sel.value);
    if (gIdx >= 0) {
      townVal = gardensList[gIdx].town || townVal;
      if (gardensList[gIdx].region) regionVal = gardensList[gIdx].region;
      // Only update missing address on master garden record if in Area Manager Mode
      if (isManagerMode() && addressVal && gardensList[gIdx].address !== addressVal) {
        gardensList[gIdx].address = addressVal;
        dirChanged = true;
      }
      kindergartenDisplay = gardenTicketKey(gardensList[gIdx]);
    } else {
      const fromTicketG = (typeof getAllSearchableGardens === 'function')
        ? getAllSearchableGardens().find(x => x.id === sel.value)
        : null;
      if (fromTicketG) {
        townVal = (fromTicketG.town && fromTicketG.town !== 'כללי') ? fromTicketG.town : townVal;
        if (fromTicketG.region) regionVal = fromTicketG.region;
        const resolvedAddr = addressVal || fromTicketG.address || '';
        const normalizedObj = {
          id: makeId('g'),
          name: gardenDisplayTitle(fromTicketG) || fromTicketG.name,
          town: townVal,
          region: regionVal,
          address: resolvedAddr,
          lat: null,
          lng: null
        };
        if (isManagerMode()) {
          if (window.BillingEngine && !window.BillingEngine.canAddResource('sites', gardensList.length, 1)) {
            return;
          }
          gardensList.unshift(normalizedObj);
          dirChanged = true;
        }
        kindergartenDisplay = resolvedAddr ? gardenTicketKey(normalizedObj) : (fromTicketG._rawKindergarten || gardenTicketKey(normalizedObj));
      } else {
        kindergartenDisplay = sel.value;
      }
    }
  }

  _submittingNewTicket = true;
  const _ntBtn = document.getElementById('ntSubmitBtn');
  if (_ntBtn) _ntBtn.disabled = true;
  try {
  if (isManagerMode() && dirChanged) {
    const _geoTarget = (sel.value === '__CUSTOM__')
      ? gardensList[0]
      : gardensList.find(x => x.id === sel.value);
    let _needBgGeoId = '';
    if (_geoTarget && _geoTarget.address) {
      const _directHit = parseDirectCoordsFromAddress(_geoTarget.address);
      if (_directHit) {
        _geoTarget.lat = _directHit.lat;
        _geoTarget.lng = _directHit.lng;
      } else {
        _geoTarget.lat = null;
        _geoTarget.lng = null;
        _needBgGeoId = _geoTarget.id;
      }
    }
    await persistDirectoryState();
    if (_needBgGeoId) {
      autoGeocodeGardensInBackground([_needBgGeoId]);
    }
  }

  // Automatically assign to regional manager by region when opened in Teacher Mode
  const autoRegionalAssignee = getRegionalAssignee(regionVal);
  const assignedTo = isManagerMode()
    ? (document.getElementById('ntAssigned').value || autoRegionalAssignee)
    : autoRegionalAssignee;

  const newObj = {
    id: generateUniqueTicketId(),
    town: townVal,
    kindergarten: kindergartenDisplay,
    category: document.getElementById('ntCategory').value,
    title: document.getElementById('ntTitle').value.trim(),
    description: document.getElementById('ntDescription').value.trim(),
    priority: document.getElementById('ntPriority').value,
    status: 'פתוחה',
    assigned_to: assignedTo,
    materials: [],
    photo_before: serializePhotoList(newTicketPhotoBefore),
    photo_after: '',
    notes: '',
    created_at: new Date().toISOString()
  };
  closeNewTicketModal();
  await saveTicket(newObj);
  } finally {
    _submittingNewTicket = false;
    if (_ntBtn) _ntBtn.disabled = false;
  }
}

// ==================== WORK / TICKET HANDLING MODAL ====================
function openWorkModalFocusTitle(ticketId) {
  openWorkModal(ticketId);
  setTimeout(() => {
    const inp = document.getElementById('wmTitleInput');
    if (inp && !inp.classList.contains('hidden')) {
      inp.focus();
      inp.select();
    }
  }, 60);
}

function unlockAndFocusWorkTitle() {
  const tid = activeWorkTicketId;
  if (!tid) return;
  requireManagerEditMode(() => openWorkModalFocusTitle(tid));
}

function openWorkModal(ticketId) {
  if (editMode === 'teacher') return;

  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;
  activeWorkTicketId = ticketId;
  workDraftStatus = t.status || 'פתוחה';
  workDraftPriority = t.priority || 'רגילה';
  workDraftMaterials = [...(t.materials || [])];
  workDraftBefore = parsePhotoList(t.photo_before);
  workDraftAfter = parsePhotoList(t.photo_after);
  ['wmBeforeCameraInput', 'wmBeforeGalleryInput', 'wmAfterCameraInput', 'wmAfterGalleryInput'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });

  const ctx = resolveTicketContext(t);
  const nav = buildNavigationInfo(ctx.garden, t.kindergarten, ctx.town);

  document.getElementById('wmId').textContent = t.id;
  document.getElementById('wmRegionBadge').textContent = ctx.region;
  document.getElementById('wmGarden').textContent = gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town);
  document.getElementById('wmAddressText').textContent = nav.label;
  document.getElementById('wmWazeLink').href = nav.wazeUrl;

  const wmBld = document.getElementById('wmBuildingFileStrip');
  if (wmBld) {
    const bHtml = buildBuildingFileHtml(ctx.garden, true);
    wmBld.innerHTML = bHtml;
    wmBld.classList.toggle('hidden', !bHtml);
  }
  const wmDates = document.getElementById('wmMetaDatesStrip');
  if (wmDates) {
    wmDates.innerHTML = buildTicketAgeAndAuditHtml(t);
  }
  const wmUpdStrip = document.getElementById('wmBuildingUpdatesStrip');
  if (wmUpdStrip) {
    const updHtml = buildBuildingUpdatesStripHtml(t.id, false);
    wmUpdStrip.innerHTML = updHtml;
    wmUpdStrip.classList.toggle('hidden', !updHtml);
  }
  const wmDatalist = document.getElementById('wmStaffDatalist');
  if (wmDatalist) {
    const names = Array.from(new Set([...staffList, ...areaManagersList.map(m => m.name)])).filter(Boolean);
    wmDatalist.innerHTML = names.map(n => `<option value="${escapeAttr(n)}"></option>`).join('');
  }
  const wmClosedByInp = document.getElementById('wmClosedByInput');
  if (wmClosedByInp) {
    const existingMeta = getTicketMeta(t.id);
    wmClosedByInp.value = (existingMeta && existingMeta.closed_by) ? existingMeta.closed_by : getCurrentActorLabel(t);
  }

  document.getElementById('wmTitle').textContent = t.title;
  const wmTitleInp = document.getElementById('wmTitleInput');
  if (wmTitleInp) wmTitleInp.value = t.title || '';
  document.getElementById('wmDesc').textContent = t.description || 'אין הערות פתיחה נוספות';
  document.getElementById('wmNotes').value = t.notes || '';

  const wmAssigned = document.getElementById('wmAssignedSelect');
  wmAssigned.innerHTML = buildAssigneeSelectOptionsHtml(ctx.region, t.assigned_to);
  if (t.assigned_to && Array.from(wmAssigned.options).some(o => o.value === t.assigned_to)) {
    wmAssigned.value = t.assigned_to;
  } else {
    wmAssigned.value = getRegionalAssignee(ctx.region);
  }

  // Show administrative sections only in Manager Mode; keep all ticket-handling controls visible in View Mode
  const mgrOnly = isManagerMode();
  document.getElementById('wmTitleEditSection')?.classList.toggle('hidden', !mgrOnly);
  document.getElementById('wmTitleReadonlyRow')?.classList.toggle('hidden', mgrOnly);
  document.getElementById('wmEditAddressBtn')?.classList.toggle('hidden', !mgrOnly);
  document.getElementById('wmPrioritySection')?.classList.toggle('hidden', !mgrOnly);
  document.getElementById('wmAssignedSection')?.classList.toggle('hidden', !mgrOnly);
  document.getElementById('wmDeleteBtn')?.classList.toggle('hidden', !mgrOnly);

  workMaterialsCatalogExpanded = false;
  const cmInp = document.getElementById('customMaterialInput');
  if (cmInp) cmInp.value = '';
  const cmSugg = document.getElementById('customMaterialSuggestions');
  if (cmSugg) { cmSugg.classList.add('hidden'); cmSugg.innerHTML = ''; }
  const mpInp = document.getElementById('wmMissingPartInput');
  if (mpInp) mpInp.value = '';
  const mpSugg = document.getElementById('wmMissingPartSuggestions');
  if (mpSugg) { mpSugg.classList.add('hidden'); mpSugg.innerHTML = ''; }

  selectWorkStatus(workDraftStatus);
  selectWorkPriority(workDraftPriority);
  renderMaterialChips();
  renderPhotoPreviews();
  if (window.BillingEngine && window.BillingEngine.applyPlanUiAdaptation) {
    window.BillingEngine.applyPlanUiAdaptation();
  }
  document.getElementById('workModal').classList.remove('hidden');
}

function closeWorkModal() {
  document.getElementById('workModal').classList.add('hidden');
  activeWorkTicketId = null;
  if (typeof restoreDailyRouteIfPinned === 'function') {
    restoreDailyRouteIfPinned();
  }
  flushPendingSyncIfIdle();
}

async function deleteActiveTicket() {
  if (!isManagerMode() || !activeWorkTicketId) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const targetTicket = tickets.find(t => t.id === activeWorkTicketId);
  if (!targetTicket) return;

  const inScheduleCount = (typeof isTicketInUpcomingSchedule === 'function')
    ? isTicketInUpcomingSchedule(targetTicket.id)
    : 0;
  const scheduleNotice = inScheduleCount > 0
    ? '\n📅 שים לב: הקריאה מופיעה גם בלו״ז לימים הקרובים ותימחק גם משם.'
    : '';

  if (!confirm(`למחוק את הקריאה "${targetTicket.title}"?${scheduleNotice}\n(הקריאה תישמר אוטומטית בסל המחזור וניתן יהיה לשחזר אותה בכל עת)`)) {
    return;
  }

  await flushPreviousUndoIfPending();
  const baseLabel = `נמחק: ${targetTicket.title}`;
  const snap = cloneStateSnapshot(baseLabel);

  const toDelete = activeWorkTicketId;
  if (typeof recordDeletedTicketInTrash === 'function') {
    recordDeletedTicketInTrash(targetTicket);
  }
  if (targetTicket.status === 'טופלה' && archiveClosedCount > 0) {
    archiveClosedCount--;
  }
  tickets = tickets.filter(t => t.id !== toDelete);
  const schedRes = (typeof removeDeletedTicketFromUpcomingSchedule === 'function')
    ? removeDeletedTicketFromUpcomingSchedule(toDelete)
    : { changed: false, removedItems: 0, unlinkedItems: 0 };
  const finalLabel = schedRes.changed ? `${baseLabel} (+ הוסרה מהלו״ז)` : baseLabel;

  invalidatePerfCaches();
  enqueueOfflineOp({ type: 'delete_ticket', key: toDelete });
  saveLocalCache();
  closeWorkModal();
  syncDirectoryControls();
  renderAll();
  startUndoWindow(snap, finalLabel);
}

async function deleteTicketByIdDirect(ticketId, options = {}) {
  if (!isManagerMode()) return { ok: false, reason: 'MANAGER_ONLY' };
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return { ok: false, reason: 'READ_ONLY' };
  const targetTicket = tickets.find(t => String(t.id) === String(ticketId));
  if (!targetTicket) return { ok: false, reason: 'NOT_FOUND' };

  if (!options.skipConfirm) {
    const inScheduleCount = (typeof isTicketInUpcomingSchedule === 'function')
      ? isTicketInUpcomingSchedule(targetTicket.id)
      : 0;
    const scheduleNotice = inScheduleCount > 0
      ? '\n📅 שים לב: הקריאה מופיעה גם בלו״ז לימים הקרובים ותימחק גם משם.'
      : '';
    if (!confirm(`למחוק את הקריאה "${targetTicket.title}"?${scheduleNotice}\n(הקריאה תישמר אוטומטית בסל המחזור וניתן יהיה לשחזר אותה בכל עת)`)) {
      return { ok: false, reason: 'CANCELED' };
    }
  }

  await flushPreviousUndoIfPending();
  const baseLabel = (options.undoLabel || '').trim() || `נמחק: ${targetTicket.title}`;
  const snap = cloneStateSnapshot(baseLabel);
  const toDelete = targetTicket.id;

  if (typeof recordDeletedTicketInTrash === 'function') {
    recordDeletedTicketInTrash(targetTicket);
  }
  if (targetTicket.status === 'טופלה' && archiveClosedCount > 0) {
    archiveClosedCount--;
  }
  tickets = tickets.filter(t => String(t.id) !== String(toDelete));
  const schedRes = (typeof removeDeletedTicketFromUpcomingSchedule === 'function')
    ? removeDeletedTicketFromUpcomingSchedule(toDelete)
    : { changed: false, removedItems: 0, unlinkedItems: 0 };
  const finalLabel = schedRes.changed ? `${baseLabel} (+ הוסרה מהלו״ז)` : baseLabel;

  invalidatePerfCaches();
  enqueueOfflineOp({ type: 'delete_ticket', key: toDelete });
  saveLocalCache();
  if (activeWorkTicketId === toDelete) closeWorkModal();
  syncDirectoryControls();
  renderAll();
  startUndoWindow(snap, finalLabel);
  return { ok: true, ticket: targetTicket, removedFromSchedule: schedRes.changed };
}

async function transferTicketByIdDirect(ticketId, targetGardenId, options = {}) {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return { ok: false, reason: 'READ_ONLY' };
  const t = tickets.find(x => String(x.id) === String(ticketId));
  const newGarden = gardensList.find(g => String(g.id) === String(targetGardenId));
  if (!t || !newGarden) return { ok: false, reason: 'NOT_FOUND' };

  const newLabel = gardenDisplayTitle(newGarden);
  const newKindergartenKey = gardenTicketKey(newGarden);
  const newFullDisplay = gardenNameWithAddressText(newGarden);
  const newTown = newGarden.town || 'כללי';
  const updateAssignee = Boolean(options.updateAssignee);

  const updated = {
    ...t,
    kindergarten: newKindergartenKey,
    town: newTown,
    assigned_to: updateAssignee ? getRegionalAssignee(newGarden.region) : t.assigned_to
  };

  await saveTicket(updated, (options.undoLabel || '').trim() || `הועבר אל ${newFullDisplay}`);
  return { ok: true, ticket: updated, garden: newGarden, displayName: newLabel };
}

function selectWorkStatus(st) {
  workDraftStatus = st;
  ['פתוחה', 'בטיפול', 'ממתין לחלק', 'טופלה'].forEach(s => {
    const btn = document.getElementById('ws-' + s);
    if (!btn) return;
    if (s === st) {
      btn.className = s === 'ממתין לחלק'
        ? 'ws-btn py-2.5 rounded-xl text-xs font-extrabold border-2 border-purple-700 bg-purple-50 text-purple-950 shadow-sm'
        : 'ws-btn py-2.5 rounded-xl text-xs font-extrabold border-2 border-teal-700 bg-teal-50 text-teal-900 shadow-sm';
    } else {
      btn.className = 'ws-btn py-2.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-600';
    }
  });

  const missingBox = document.getElementById('wmMissingPartBox');
  if (missingBox) {
    missingBox.classList.toggle('hidden', st !== 'ממתין לחלק');
  }
  const closedByBox = document.getElementById('wmClosedByBox');
  if (closedByBox) {
    closedByBox.classList.toggle('hidden', st !== 'טופלה');
  }
}

function onMissingPartTyping() {
  const inp = document.getElementById('wmMissingPartInput');
  const box = document.getElementById('wmMissingPartSuggestions');
  if (!inp || !box) return;
  const q = inp.value.trim();
  if (!q) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const allParts = (typeof getAllAvailablePresetMaterials === 'function')
    ? getAllAvailablePresetMaterials()
    : PRESET_MATERIALS;
  const matches = (typeof filterMaterialSuggestions === 'function')
    ? filterMaterialSuggestions(allParts, q).slice(0, 8)
    : allParts.filter(m => safeMatchesSmartSearch(m, q)).slice(0, 8);
  const exactExists = matches.some(m => normalizeMaterialKey(m) === normalizeMaterialKey(q));

  let html = matches.map(m => `
    <button type="button" onclick="pickMissingPartSuggestion('${escapeAttr(m)}')" class="w-full text-right px-2.5 py-2 rounded-lg hover:bg-purple-50 text-xs font-extrabold text-slate-900 flex items-center justify-between gap-2 transition">
      <span>📦 ${escapeHtml(m)}</span>
      <span class="text-[10px] font-bold text-purple-700">+ הוסף כחסר</span>
    </button>
  `).join('');

  if (!exactExists) {
    html += `
      <button type="button" onclick="addMissingPartMaterial()" class="w-full text-right px-2.5 py-2 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-xs font-extrabold text-purple-950 flex items-center justify-between gap-2 transition">
        <span>➕ הוסף ״${escapeHtml(q)}״ כחסר (ויישמר במאגר)</span>
        <span class="text-[10px] bg-purple-700 text-white px-2 py-0.5 rounded-full">חדש</span>
      </button>
    `;
  }

  box.innerHTML = html;
  box.classList.remove('hidden');
}

function onMissingPartKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    addMissingPartMaterial();
  } else if (e.key === 'Escape') {
    const box = document.getElementById('wmMissingPartSuggestions');
    if (box) box.classList.add('hidden');
  }
}

function pickMissingPartSuggestion(partName) {
  const inp = document.getElementById('wmMissingPartInput');
  if (inp) inp.value = partName;
  addMissingPartMaterial();
}

function addMissingPartMaterial() {
  const inp = document.getElementById('wmMissingPartInput');
  const box = document.getElementById('wmMissingPartSuggestions');
  const rawVal = (inp ? inp.value : '').trim();
  if (!rawVal) return;

  const parts = (typeof splitCombinedMaterialEntry === 'function')
    ? splitCombinedMaterialEntry(rawVal)
    : [rawVal.replace(/^חסר:\s*/, '').trim()];

  parts.forEach(cleanPart => {
    if (!cleanPart) return;
    if (typeof ensureMaterialInCatalog === 'function') {
      ensureMaterialInCatalog(cleanPart);
    }
    const labeled = `חסר: ${cleanPart}`;
    if (!workDraftMaterials.includes(labeled)) {
      workDraftMaterials.push(labeled);
    }
  });

  if (inp) inp.value = '';
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  renderMaterialChips();
}

function selectWorkPriority(pr) {
  workDraftPriority = pr;
  const styles = {
    'דחופה': 'wp-btn py-2.5 rounded-xl text-xs font-extrabold border-2 border-rose-600 bg-rose-50 text-rose-900 shadow-sm',
    'גבוהה': 'wp-btn py-2.5 rounded-xl text-xs font-extrabold border-2 border-amber-500 bg-amber-50 text-amber-900 shadow-sm',
    'רגילה': 'wp-btn py-2.5 rounded-xl text-xs font-extrabold border-2 border-emerald-600 bg-emerald-50 text-emerald-900 shadow-sm'
  };
  ['דחופה', 'גבוהה', 'רגילה'].forEach(p => {
    const btn = document.getElementById('wp-' + p);
    btn.className = (p === pr)
      ? styles[p]
      : 'wp-btn py-2.5 rounded-xl text-xs font-bold border border-slate-200 bg-white text-slate-600';
  });
}

function getStatusIconForWa(status) {
  return moStatusIcon(status);
}

function buildWhatsAppSummaryMessage(ticketData) {
  const ctx = resolveTicketContext(ticketData);
  const mats = (ticketData.materials && ticketData.materials.length)
    ? ticketData.materials.join(', ')
    : '';
  const notes = (ticketData.notes || '').trim();
  const instWithAddr = gardenNameWithAddressText(ctx.garden, ticketData.kindergarten, ctx.town);
  const stIcon = getStatusIconForWa(ticketData.status);
  const stLabel = moStatusLbl(ticketData.status);

  const en = isEnUi();
  const lines = [
    en
      ? `*${moLbl('domainAction', 'Operations')} Update • ${getBrandCompanyName()}* ${moProfile().icon || ''}`
      : `*עדכון ${moLbl('domainAction', 'תפעול')} • ${getBrandCompanyName()}* ${moProfile().icon || ''}`,
    `${moSiteIcon()} *${moLbl('site', en ? 'Location' : 'יעד')}:* ${instWithAddr}${ctx.region ? ` (${ctx.region})` : ''}`,
    `${moProfile().icon || '📋'} *${moLbl('issueField', en ? 'Details' : 'פירוט')}:* ${ticketData.title}`,
    `${stIcon} *${en ? 'Status' : 'סטטוס'}:* ${stLabel}`
  ];
  if (notes) lines.push(`📝 *${moLbl('summaryNotesLabel', en ? 'Summary:' : 'סיכום:')}* ${notes}`);
  if (mats) lines.push(`${moItemsIcon()} *${moLbl('items', en ? 'Supplies' : 'פריטים')}:* ${mats}`);
  if (ticketData.assigned_to && ticketData.assigned_to !== 'לא משויך' && ticketData.assigned_to !== 'Unassigned') {
    lines.push(`👤 *${moLbl('worker', en ? 'Assigned To' : 'איש צוות')}:* ${ticketData.assigned_to}`);
  }
  lines.push('');
  lines.push(en ? `🔗 *Open in App:* ${safeGetAppBaseUrl()}` : `🔗 *לפתיחת האפליקציה:* ${safeGetAppBaseUrl()}`);
  return lines.join('\n');
}

function shareActiveTicketWhatsApp() {
  const t = tickets.find(x => String(x.id) === String(activeWorkTicketId));
  if (!t) return;
  const editedTitle = isManagerMode()
    ? ((document.getElementById('wmTitleInput')?.value || '').trim() || t.title)
    : t.title;
  const assignedEl = document.getElementById('wmAssignedSelect');
  const notesEl = document.getElementById('wmNotes');
  const draftTicket = {
    ...t,
    title: editedTitle,
    status: workDraftStatus,
    assigned_to: (assignedEl && assignedEl.value) ? assignedEl.value : t.assigned_to,
    materials: workDraftMaterials,
    notes: notesEl ? notesEl.value.trim() : (t.notes || '')
  };
  openMultiWhatsAppReportModal([t.id], draftTicket);
}

function shareTicketWhatsAppById(ticketId) {
  const t = tickets.find(x => String(x.id) === String(ticketId));
  if (!t) {
    alert('לא נמצאה הקריאה לשליחה — נסה לרענן את הדף.');
    return;
  }
  openMultiWhatsAppReportModal([t.id]);
}

// ==================== TRANSFER TICKET TO ANOTHER INSTITUTION (ALL ROLES) ====================
let activeTransferTicketId = null;
let selectedTransferGardenId = null;

function openTransferTicketModal(ticketId) {
  const t = tickets.find(x => x.id === ticketId);
  if (!t) return;

  activeTransferTicketId = ticketId;
  const ctx = resolveTicketContext(t);
  selectedTransferGardenId = ctx.garden ? ctx.garden.id : null;

  const idEl = document.getElementById('ttTicketId');
  const curEl = document.getElementById('ttCurrentGarden');
  const titleEl = document.getElementById('ttTicketTitle');
  const regSel = document.getElementById('ttRegionFilter');
  const searchInp = document.getElementById('ttSearchInput');
  const assigneeCb = document.getElementById('ttUpdateAssigneeCheckbox');

  if (idEl) idEl.textContent = t.id;
  if (curEl) curEl.textContent = gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town);
  if (titleEl) titleEl.textContent = t.title;
  if (searchInp) searchInp.value = '';
  if (assigneeCb) assigneeCb.checked = false;

  if (regSel) {
    const regions = getAllRegions();
    regSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    regSel.value = 'ALL';
  }

  renderTransferGardensList();
  document.getElementById('transferTicketModal').classList.remove('hidden');
  setTimeout(() => { if (searchInp) searchInp.focus(); }, 60);
}

function closeTransferTicketModal() {
  setTimeout(() => { if (typeof restoreDailyRouteIfPinned === 'function' && !isAnyModalOpen()) restoreDailyRouteIfPinned(); }, 0);
  document.getElementById('transferTicketModal').classList.add('hidden');
  activeTransferTicketId = null;
  selectedTransferGardenId = null;
  flushPendingSyncIfIdle();
}

function selectTransferTargetGarden(gardenId) {
  selectedTransferGardenId = gardenId;
  renderTransferGardensList();
}

function renderTransferGardensList() {
  const container = document.getElementById('ttGardensList');
  const countEl = document.getElementById('ttMatchCount');
  const confirmBtn = document.getElementById('ttConfirmBtn');
  if (!container) return;

  const regFilter = document.getElementById('ttRegionFilter')?.value || 'ALL';
  const q = (document.getElementById('ttSearchInput')?.value || '').trim();

  const currentTicket = tickets.find(x => x.id === activeTransferTicketId);
  const currentCtx = currentTicket ? resolveTicketContext(currentTicket) : null;
  const currentGardenId = currentCtx && currentCtx.garden ? currentCtx.garden.id : null;

  const filtered = gardensList.filter(g => {
    if (regFilter !== 'ALL' && g.region !== regFilter) return false;
    if (q) {
      const hay = `${g.name || ''} ${gardenDisplayTitle(g)} ${g.address || ''} ${g.town || ''} ${g.region || ''}`;
      if (!safeMatchesSmartSearch(hay, q)) return false;
    }
    return true;
  }).sort((a, b) => gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he'));

  if (countEl) countEl.textContent = `${filtered.length} ${escapeHtml(moLbl('sites', 'יעדים'))}`;

  if (!filtered.length) {
    container.innerHTML = `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">לא נמצאו ${escapeHtml(moLbl('sites', 'יעדים'))} תואמים לחיפוש</div>`;
  } else {
    container.innerHTML = filtered.map(g => {
      const isSelected = g.id === selectedTransferGardenId;
      const isCurrent = g.id === currentGardenId;
      return `
        <button type="button" onclick="selectTransferTargetGarden('${escapeAttr(g.id)}')" class="w-full text-right p-2.5 rounded-xl border-2 transition flex items-center justify-between gap-2 ${isSelected ? 'bg-indigo-50 border-indigo-600 shadow-xs' : 'bg-white border-slate-200 hover:border-indigo-300'}">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(gardenDisplayTitle(g))}</span>
              ${gardenAddressBadgeHtml(g, g.town)}
              ${isCurrent ? `<span class="text-[10px] font-extrabold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">${escapeHtml(moLbl('siteShort', 'יעד'))} נוכחי</span>` : ''}
            </div>
            <div class="text-[10px] font-bold text-slate-500 mt-0.5">🗺️ אזור ${escapeHtml(g.region)} • 📍 ${escapeHtml(g.town || 'כללי')}</div>
          </div>
          <span class="shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[11px] font-extrabold ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'}">${isSelected ? '✓' : ''}</span>
        </button>
      `;
    }).join('');
  }

  const targetGarden = gardensList.find(g => g.id === selectedTransferGardenId);
  if (confirmBtn) {
    if (targetGarden && targetGarden.id !== currentGardenId) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = `🔄 העבר אל: ${gardenNameWithAddressText(targetGarden)}`;
      confirmBtn.className = 'flex-1 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 rounded-xl shadow transition';
    } else {
      confirmBtn.disabled = true;
      confirmBtn.textContent = `בחר ${moLbl('siteShort', 'יעד')} חדש מהרשימה`;
      confirmBtn.className = 'flex-1 bg-slate-300 text-slate-600 font-extrabold text-xs sm:text-sm py-3 rounded-xl cursor-not-allowed';
    }
  }
}

async function confirmTransferTicketInstitution() {
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (!activeTransferTicketId || !selectedTransferGardenId) return;
  const t = tickets.find(x => x.id === activeTransferTicketId);
  const newGarden = gardensList.find(g => g.id === selectedTransferGardenId);
  if (!t || !newGarden) return;

  const newLabel = gardenDisplayTitle(newGarden);
  const newKindergartenKey = gardenTicketKey(newGarden);
  const newFullDisplay = gardenNameWithAddressText(newGarden);
  const newTown = newGarden.town || 'כללי';
  const updateAssignee = Boolean(document.getElementById('ttUpdateAssigneeCheckbox')?.checked);

  const updated = {
    ...t,
    kindergarten: newKindergartenKey,
    town: newTown,
    assigned_to: updateAssignee ? getRegionalAssignee(newGarden.region) : t.assigned_to
  };

  const transferredTicketId = t.id;
  closeTransferTicketModal();

  const nowIsoTrf = new Date().toISOString();
  let shopMoved = false;
  shoppingItems = shoppingItems.map(it => {
    if (it && String(it.ticketId) === String(transferredTicketId)) {
      shopMoved = true;
      return { ...it, gardenId: newGarden.id, gardenLabel: newLabel, town: newTown, region: newGarden.region || it.region };
    }
    return it;
  });
  if (shopMoved) {
    enqueueOfflineOp({ type: 'upsert_directory', key: 'shopping_items', payload: [{ key: 'shopping_items', value: shoppingItems, updated_at: nowIsoTrf }] });
  }
  let schedMoved = false;
  upcomingSchedule = upcomingSchedule.map(it => {
    if (it && Array.isArray(it.ticketIds) && it.ticketIds.length === 1 && String(it.ticketIds[0]) === String(transferredTicketId)) {
      schedMoved = true;
      return { ...it, gardenId: newGarden.id, gardenName: newLabel, town: newTown, region: newGarden.region || it.region, address: newGarden.address || '', updated_at: nowIsoTrf };
    }
    return it;
  });
  if (schedMoved) {
    saveUpcomingScheduleLocal();
    enqueueOfflineOp({ type: 'upsert_directory', key: 'upcoming_schedule', payload: [{ key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIsoTrf }] });
  }

  await saveTicket(updated, `הועבר אל ${newFullDisplay}`);

  if (activeWorkTicketId === transferredTicketId) {
    const nav = buildNavigationInfo(newGarden, newLabel, newTown);
    document.getElementById('wmGarden').textContent = gardenNameWithAddressText(newGarden, newLabel, newTown);
    document.getElementById('wmRegionBadge').textContent = newGarden.region || '';
    document.getElementById('wmAddressText').textContent = nav.label;
    document.getElementById('wmWazeLink').href = nav.wazeUrl;
    const wmBld = document.getElementById('wmBuildingFileStrip');
    if (wmBld) {
      const bHtml = buildBuildingFileHtml(newGarden, true);
      wmBld.innerHTML = bHtml;
      wmBld.classList.toggle('hidden', !bHtml);
    }
    const wmAssigned = document.getElementById('wmAssignedSelect');
    if (wmAssigned) {
      wmAssigned.innerHTML = buildAssigneeSelectOptionsHtml(newGarden.region, updated.assigned_to);
      if (updated.assigned_to && Array.from(wmAssigned.options).some(o => o.value === updated.assigned_to)) {
        wmAssigned.value = updated.assigned_to;
      }
    }
  }
}

// ==================== MULTI-TICKET WHATSAPP STATUS REPORT ====================
let wmrSelectedIds = new Set();
let wmrDraftTicketOverride = null;
let wmrUserEditedPreview = false;

function openMultiWhatsAppReportModal(preselectedIds = [], draftOverride = null) {
  wmrSelectedIds = new Set(Array.isArray(preselectedIds) ? preselectedIds.filter(Boolean) : []);
  wmrDraftTicketOverride = draftOverride || null;
  wmrUserEditedPreview = false;

  const modal = document.getElementById('waMultiReportModal');
  if (!modal) {
    // Fallback if cached HTML lacks modal: open WhatsApp directly with the selected ticket(s)
    const fallbackTickets = tickets
      .filter(t => wmrSelectedIds.has(t.id))
      .map(getEffectiveTicketForMultiWa);
    if (fallbackTickets.length) {
      openWhatsAppUrlSafe(buildMultiTicketsWhatsAppMessage(fallbackTickets));
    }
    return;
  }

  modal.classList.remove('hidden');

  try {
    const regSel = document.getElementById('wmrRegionFilter');
    const stSel = document.getElementById('wmrStatusFilter');
    const searchInp = document.getElementById('wmrSearchInput');

    if (regSel) {
      const regions = getAllRegions();
      regSel.innerHTML = `<option value="ALL">כל האזורים (${regions.length})</option>` +
        regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
      regSel.value = 'ALL';
    }
    if (stSel) stSel.value = 'ALL';
    if (searchInp) searchInp.value = '';

    onWmrRegionChange(false);
    renderMultiWhatsAppTicketsList();
    refreshMultiWaMessagePreview(true);
  } catch (err) {
    console.error('openMultiWhatsAppReportModal error:', err);
    const fallbackTickets = tickets
      .filter(t => wmrSelectedIds.has(t.id))
      .map(getEffectiveTicketForMultiWa);
    const previewEl = document.getElementById('wmrMessagePreview');
    if (fallbackTickets.length) {
      const msg = buildWhatsAppSummaryMessage(fallbackTickets[0]);
      if (previewEl) previewEl.value = msg;
    }
  }
}

function openMultiWhatsAppReportForGarden(gardenId, fallbackLabel = '') {
  const matchingIds = tickets.filter(t => {
    const ctx = resolveTicketContext(t);
    if (gardenId && ctx.garden) return ctx.garden.id === gardenId;
    return fallbackLabel && (ctx.displayName === fallbackLabel || t.kindergarten === fallbackLabel);
  }).map(t => t.id);

  openMultiWhatsAppReportModal(matchingIds);

  const gSel = document.getElementById('wmrGardenFilter');
  if (gSel && gardenId && Array.from(gSel.options).some(o => o.value === gardenId)) {
    gSel.value = gardenId;
    renderMultiWhatsAppTicketsList();
  }
}

function closeMultiWhatsAppReportModal() {
  setTimeout(() => { if (typeof restoreDailyRouteIfPinned === 'function' && !isAnyModalOpen()) restoreDailyRouteIfPinned(); }, 0);
  const modal = document.getElementById('waMultiReportModal');
  if (modal) {
    modal.classList.add('hidden');
  }
  wmrDraftTicketOverride = null;
  flushPendingSyncIfIdle();
}

function onWmrRegionChange(shouldRender = true) {
  const regVal = document.getElementById('wmrRegionFilter')?.value || 'ALL';
  const gSel = document.getElementById('wmrGardenFilter');
  if (!gSel) return;
  const list = (regVal === 'ALL' ? gardensList : gardensList.filter(g => g.region === regVal))
    .slice()
    .sort((a, b) => String(gardenDisplayTitle(a) || '').localeCompare(String(gardenDisplayTitle(b) || ''), 'he'));
  gSel.innerHTML = `<option value="ALL">${escapeHtml(moLbl('allSites', 'כל המבנים'))} (${list.length})</option>` +
    list.map(g => `<option value="${escapeAttr(g.id)}">${escapeHtml(gardenNameWithAddressText(g))}</option>`).join('');
  if (shouldRender) renderMultiWhatsAppTicketsList();
}

function getEffectiveTicketForMultiWa(ticketObj) {
  if (wmrDraftTicketOverride && ticketObj && ticketObj.id === wmrDraftTicketOverride.id) {
    return wmrDraftTicketOverride;
  }
  return ticketObj;
}

function getFilteredTicketsForMultiWa() {
  const regFilter = document.getElementById('wmrRegionFilter')?.value || 'ALL';
  const gardenFilter = document.getElementById('wmrGardenFilter')?.value || 'ALL';
  const stFilter = document.getElementById('wmrStatusFilter')?.value || 'ALL';
  const q = (document.getElementById('wmrSearchInput')?.value || '').trim();
  if ((stFilter === 'ALL' || stFilter === 'טופלה') && !archiveLoaded && !archiveLoading) {
    ensureArchiveLoaded(false).then(() => {
      const m = document.getElementById('waMultiReportModal');
      if (m && !m.classList.contains('hidden')) renderMultiWhatsAppTicketsList();
    });
  }

  let list = tickets.map(getEffectiveTicketForMultiWa);

  if (regFilter !== 'ALL') {
    list = list.filter(t => resolveTicketContext(t).region === regFilter);
  }
  if (gardenFilter !== 'ALL') {
    const targetG = gardensList.find(g => g.id === gardenFilter);
    list = list.filter(t => {
      const ctx = resolveTicketContext(t);
      if (ctx.garden) return ctx.garden.id === gardenFilter;
      return targetG && (t.kindergarten === gardenTicketKey(targetG) || ctx.displayName === gardenDisplayTitle(targetG));
    });
  }
  if (stFilter === 'ACTIVE') {
    list = list.filter(t => t.status !== 'טופלה');
  } else if (stFilter !== 'ALL') {
    list = list.filter(t => t.status === stFilter);
  }
  if (q) {
    list = list.filter(t => {
      const ctx = resolveTicketContext(t);
      return safeMatchesSmartSearch(
        `${t.id || ''} ${t.title || ''} ${t.kindergarten || ''} ${ctx.displayName || ''} ${ctx.address || ''} ${ctx.town || ''} ${ctx.region || ''} ${t.notes || ''}`,
        q
      );
    });
  }

  // Keep selected tickets easy to see at top, then sort by priority/status
  const sorted = sortTicketsByMode(list, 'priority_desc');
  return sorted.sort((a, b) => (wmrSelectedIds.has(b.id) ? 1 : 0) - (wmrSelectedIds.has(a.id) ? 1 : 0));
}

function renderMultiWhatsAppTicketsList() {
  const container = document.getElementById('wmrTicketsList');
  const countText = document.getElementById('wmrFilteredCountText');
  const badge = document.getElementById('wmrSelectedCountBadge');
  const sendBtn = document.getElementById('wmrSendBtn');
  const cardBtn = document.getElementById('wmrBrandedCardBtn');
  if (!container) return;

  // Prune any IDs that no longer exist
  const validIdSet = new Set(tickets.map(t => t.id));
  Array.from(wmrSelectedIds).forEach(id => {
    if (!validIdSet.has(id)) wmrSelectedIds.delete(id);
  });

  const filtered = getFilteredTicketsForMultiWa();
  const selCount = wmrSelectedIds.size;

  if (badge) badge.textContent = `${selCount} נבחרו`;
  if (countText) countText.textContent = `מציג ${filtered.length} ${moLbl('tasks', 'משימות')}`;
  if (cardBtn) {
    cardBtn.disabled = selCount === 0;
    cardBtn.textContent = selCount > 0
      ? `🖼️ כרטיס ממותג (${selCount})`
      : '🖼️ כרטיס ממותג';
    cardBtn.className = selCount > 0
      ? 'flex-1 min-w-[140px] bg-gradient-to-l from-teal-800 to-emerald-700 hover:opacity-95 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 px-3.5 rounded-xl shadow transition'
      : 'flex-1 min-w-[140px] bg-slate-200 text-slate-500 font-extrabold text-xs sm:text-sm py-3 px-3.5 rounded-xl cursor-not-allowed';
  }
  if (sendBtn) {
    sendBtn.disabled = selCount === 0;
    sendBtn.textContent = selCount > 0
      ? `💬 שלח טקסט (${selCount})`
      : `💬 בחר לפחות ${moLbl('taskShort', 'פריט')} אחד`;
    sendBtn.className = selCount > 0
      ? 'flex-1 min-w-[140px] bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 px-3.5 rounded-xl shadow transition'
      : 'flex-1 min-w-[140px] bg-slate-300 text-slate-600 font-extrabold text-xs sm:text-sm py-3 px-3.5 rounded-xl cursor-not-allowed';
  }

  if (!filtered.length) {
    container.innerHTML = `<div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs font-bold text-slate-500">אין ${escapeHtml(moLbl('tasks', 'משימות'))} להצגה בסינון הנוכחי</div>`;
    return;
  }

  container.innerHTML = filtered.map(t => {
    const ctx = resolveTicketContext(t);
    const checked = wmrSelectedIds.has(t.id);
    return `
      <div onclick="toggleMultiWaTicket('${escapeAttr(t.id)}')" class="block p-2.5 rounded-xl border-2 cursor-pointer transition ${checked ? 'bg-emerald-50/90 border-emerald-600 shadow-xs' : 'bg-white border-slate-200 hover:border-emerald-300'}">
        <div class="flex items-start gap-2.5">
          <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation()" onchange="toggleMultiWaTicket('${escapeAttr(t.id)}')" class="mt-1 w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer" />
          <div class="flex-1 min-w-0 space-y-1">
            <div class="flex items-center justify-between gap-1.5 flex-wrap">
              <div class="flex items-center gap-1 flex-wrap">
                <span class="text-[10px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">${escapeHtml(t.id)}</span>
                ${priorityBadge(t.priority)}
              </div>
              ${statusBadge(t.status)}
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-extrabold text-slate-900">${moSiteIcon()} ${escapeHtml(ctx.displayName)}</span>
              ${gardenAddressBadgeHtml(ctx.garden, ctx.town, ctx.address)}
            </div>
            <div class="text-xs font-bold text-slate-800">${escapeHtml(t.title)}</div>
            <div class="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
              <span>🗺️ ${escapeHtml(ctx.region)}</span>
              <span>👷 ${escapeHtml(t.assigned_to || 'לא משויך')}</span>
              ${t.notes ? `<span class="text-emerald-800 font-semibold truncate">📝 ${escapeHtml(t.notes)}</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleMultiWaTicket(ticketId) {
  if (wmrSelectedIds.has(ticketId)) {
    wmrSelectedIds.delete(ticketId);
  } else {
    wmrSelectedIds.add(ticketId);
  }
  wmrUserEditedPreview = false;
  renderMultiWhatsAppTicketsList();
  refreshMultiWaMessagePreview(true);
}

function selectAllFilteredMultiWa() {
  const filtered = getFilteredTicketsForMultiWa();
  filtered.forEach(t => wmrSelectedIds.add(t.id));
  wmrUserEditedPreview = false;
  renderMultiWhatsAppTicketsList();
  refreshMultiWaMessagePreview(true);
}

function selectDoneFilteredMultiWa() {
  const filtered = getFilteredTicketsForMultiWa().filter(t => t.status === 'טופלה');
  wmrSelectedIds.clear();
  filtered.forEach(t => wmrSelectedIds.add(t.id));
  wmrUserEditedPreview = false;
  renderMultiWhatsAppTicketsList();
  refreshMultiWaMessagePreview(true);
}

function clearAllMultiWaSelection() {
  wmrSelectedIds.clear();
  wmrUserEditedPreview = false;
  renderMultiWhatsAppTicketsList();
  refreshMultiWaMessagePreview(true);
}

function openCompletionCardFromMultiWa() {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('completion_cards', true)) return;
  const selectedTickets = tickets
    .filter(t => wmrSelectedIds.has(t.id))
    .map(getEffectiveTicketForMultiWa);
  if (!selectedTickets.length) return;

  ccDraftOverridesById = new Map();
  if (wmrDraftTicketOverride) {
    ccDraftOverridesById.set(String(wmrDraftTicketOverride.id), { ...wmrDraftTicketOverride });
  }
  closeMultiWhatsAppReportModal();
  openCompletionCardModalMultiple(selectedTickets, {
    primaryId: String(selectedTickets[0].id),
    autoExpandPicker: false
  });
}

function buildMultiTicketsWhatsAppMessage(ticketArray) {
  if (!ticketArray || !ticketArray.length) return '';
  if (ticketArray.length === 1) {
    return buildWhatsAppSummaryMessage(ticketArray[0]);
  }

  const enriched = ticketArray.map(t => {
    const ctx = resolveTicketContext(t);
    const instWithAddr = gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town);
    return {
      t,
      ctx,
      instWithAddr,
      instKey: (ctx.garden && ctx.garden.id) ? ctx.garden.id : instWithAddr,
      region: ctx.region || '',
      status: t.status || 'פתוחה',
      assignee: (t.assigned_to && t.assigned_to !== 'לא משויך') ? t.assigned_to : ''
    };
  });

  // Detect shared fields so we display them ONCE in the header instead of repeating per ticket
  const uniqueInstKeys = Array.from(new Set(enriched.map(e => e.instKey)));
  const uniqueRegions = Array.from(new Set(enriched.map(e => e.region).filter(Boolean)));
  const uniqueStatuses = Array.from(new Set(enriched.map(e => e.status)));
  const uniqueAssignees = Array.from(new Set(enriched.map(e => e.assignee).filter(Boolean)));

  const singleInst = uniqueInstKeys.length === 1 ? enriched[0] : null;
  const singleRegion = uniqueRegions.length === 1 ? uniqueRegions[0] : '';
  const singleStatus = uniqueStatuses.length === 1 ? uniqueStatuses[0] : '';
  const singleAssignee = (uniqueAssignees.length === 1 && enriched.every(e => e.assignee === uniqueAssignees[0]))
    ? uniqueAssignees[0]
    : '';

  const en = isEnUi();
  const todayStr = new Date().toLocaleDateString(en ? 'en-US' : 'he-IL');
  const lines = [
    en
      ? `*${moLbl('domainAction', 'Operations')} Summary • ${getBrandCompanyName()}* ${moProfile().icon || ''}`
      : `*סיכום ${moLbl('domainAction', 'פעילות')} • ${getBrandCompanyName()}* ${moProfile().icon || ''}`
  ];

  if (singleInst) {
    lines.push(`${moSiteIcon()} *${moLbl('site', en ? 'Location' : 'יעד')}:* ${singleInst.instWithAddr}${singleRegion ? ` (${singleRegion})` : ''}`);
  } else if (singleRegion) {
    lines.push(`🗺️ *${en ? 'Region' : 'אזור'}:* ${singleRegion}`);
  }

  const metaParts = [`📅 ${todayStr}`];
  if (singleAssignee) metaParts.push(`👤 ${singleAssignee}`);
  lines.push(metaParts.join(' | '));

  if (singleStatus) {
    const stIcon = getStatusIconForWa(singleStatus);
    const stLbl = moStatusLbl(singleStatus);
    const sharedStatusLabel = `${stLbl} (${enriched.length} ${moLbl('tasks', en ? 'items' : 'משימות')})`;
    lines.push(`${stIcon} *${en ? 'Status' : 'סטטוס'}:* ${sharedStatusLabel}`);
  } else {
    lines.push(`📋 *${en ? 'Total' : 'סה״כ'}:* ${enriched.length} ${moLbl('tasks', en ? 'items' : 'משימות')}`);
  }

  lines.push('');

  const appendTicketLines = (item, num) => {
    const { t, status, assignee } = item;
    const mats = (t.materials && t.materials.length) ? t.materials.join(', ') : '';
    const notes = (t.notes || '').trim();

    const inlineTags = [];
    if (!singleStatus) {
      inlineTags.push(`${getStatusIconForWa(status)} ${moStatusLbl(status)}`);
    }
    if (status !== 'טופלה' && t.priority === 'דחופה') {
      inlineTags.push(en ? '🔴 Urgent' : '🔴 דחופה');
    }
    if (!singleAssignee && assignee) {
      inlineTags.push(`👷 ${assignee}`);
    }

    const tagSuffix = inlineTags.length ? ` (${inlineTags.join(' • ')})` : '';
    lines.push(`${num}. *${t.title}*${tagSuffix}`);
    if (notes) lines.push(`   ← ${notes}`);
    if (mats) lines.push(`   📦 ${moLbl('items', 'פריטים')}: ${mats}`);
  };

  if (singleInst) {
    enriched.forEach((item, idx) => appendTicketLines(item, idx + 1));
  } else {
    // Group by institution so institution header appears only once per group
    const byInst = new Map();
    enriched.forEach(item => {
      if (!byInst.has(item.instKey)) byInst.set(item.instKey, []);
      byInst.get(item.instKey).push(item);
    });

    byInst.forEach(group => {
      const first = group[0];
      const regSuffix = (!singleRegion && first.region) ? ` (${first.region})` : '';
      lines.push(`${moSiteIcon()} *${first.instWithAddr}*${regSuffix}`);
      group.forEach((item, idx) => appendTicketLines(item, idx + 1));
      lines.push('');
    });
  }

  const body = lines.join('\n').trim();
  return `${body}\n\n🔗 *${en ? 'Open in App' : 'לפתיחת האפליקציה'}:* ${safeGetAppBaseUrl()}`;
}

function refreshMultiWaMessagePreview(forceReset = false) {
  const previewEl = document.getElementById('wmrMessagePreview');
  if (!previewEl) return;
  if (!forceReset && wmrUserEditedPreview) return;

  const selectedTickets = tickets
    .filter(t => wmrSelectedIds.has(t.id))
    .map(getEffectiveTicketForMultiWa);

  previewEl.value = buildMultiTicketsWhatsAppMessage(selectedTickets);
  if (forceReset) wmrUserEditedPreview = false;
}

function sendMultiWhatsAppReport() {
  const previewEl = document.getElementById('wmrMessagePreview');
  const msg = (previewEl ? previewEl.value : '').trim();
  if (!msg) return;
  openWhatsAppUrlSafe(msg);
}

function copyMultiWhatsAppReport() {
  const previewEl = document.getElementById('wmrMessagePreview');
  const msg = (previewEl ? previewEl.value : '').trim();
  if (!msg) return;
  const done = () => {
    const btn = document.getElementById('wmrCopyBtn');
    if (btn) {
      btn.textContent = isEnUi() ? '✅ Copied!' : '✅ הועתק!';
      setTimeout(() => { btn.textContent = isEnUi() ? '📋 Copy' : '📋 העתק'; }, 2200);
    }
  };
  const fb = () => { try { const ta = document.createElement('textarea'); ta.value = msg; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done(); } catch (e) {} };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(done).catch(fb);
  else fb();
}

function toggleWorkMaterialsCatalog() {
  workMaterialsCatalogExpanded = !workMaterialsCatalogExpanded;
  renderMaterialChips();
}

function renderMaterialChips() {
  const presetsWrap = document.getElementById('materialPresetsWrap');
  const presetsBox = document.getElementById('materialPresets');
  const countBadge = document.getElementById('materialCatalogCountBadge');
  const arrowEl = document.getElementById('materialCatalogArrow');

  const allPresets = (typeof getAllAvailablePresetMaterials === 'function')
    ? getAllAvailablePresetMaterials()
    : PRESET_MATERIALS;

  if (countBadge) countBadge.textContent = String(allPresets.length);
  if (arrowEl) arrowEl.textContent = workMaterialsCatalogExpanded ? '▼' : '◀';
  if (presetsWrap) presetsWrap.classList.toggle('hidden', !workMaterialsCatalogExpanded);

  if (presetsBox && workMaterialsCatalogExpanded) {
    presetsBox.innerHTML = allPresets.map(m => {
      const active = workDraftMaterials.includes(m);
      return `<button type="button" onclick="toggleMaterial('${escapeAttr(m)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${active ? 'bg-teal-700 text-white border-teal-700' : 'bg-slate-100 hover:bg-teal-50 text-slate-700 border-slate-200'}">${active ? '✓ ' : '+ '}${escapeHtml(m)}</button>`;
    }).join('');
  }

  const selBox = document.getElementById('selectedMaterialsBox');
  if (selBox) {
    selBox.innerHTML = workDraftMaterials.map(m => `
      <span class="inline-flex items-center gap-1 ${m.startsWith('חסר:') ? 'bg-purple-100 text-purple-950 border border-purple-300' : 'bg-emerald-100 text-emerald-900'} text-xs font-bold px-2.5 py-1 rounded-full">
        ${escapeHtml(m)}
        <button type="button" onclick="toggleMaterial('${escapeAttr(m)}')" class="text-emerald-700 hover:text-rose-600 font-extrabold">×</button>
      </span>
    `).join('');
  }
}

function toggleMaterial(m) {
  if (workDraftMaterials.includes(m)) {
    workDraftMaterials = workDraftMaterials.filter(x => x !== m);
  } else {
    workDraftMaterials.push(m);
  }
  renderMaterialChips();
}

function onCustomMaterialTyping() {
  const inp = document.getElementById('customMaterialInput');
  const box = document.getElementById('customMaterialSuggestions');
  if (!inp || !box) return;
  const q = inp.value.trim();
  if (!q) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  const allPresets = (typeof getAllAvailablePresetMaterials === 'function')
    ? getAllAvailablePresetMaterials()
    : PRESET_MATERIALS;
  const matches = (typeof filterMaterialSuggestions === 'function')
    ? filterMaterialSuggestions(allPresets, q).slice(0, 10)
    : allPresets.filter(m => safeMatchesSmartSearch(m, q)).slice(0, 10);
  const exactExists = matches.some(m => normalizeMaterialKey(m) === normalizeMaterialKey(q));

  let html = matches.map(m => {
    const alreadyAdded = workDraftMaterials.includes(m);
    return `
      <button type="button" onclick="pickCustomMaterialSuggestion('${escapeAttr(m)}')" class="w-full text-right px-2.5 py-2 rounded-lg transition flex items-center justify-between gap-2 text-xs font-extrabold ${alreadyAdded ? 'bg-emerald-50 text-emerald-900' : 'hover:bg-teal-50 text-slate-900'}">
        <span>${moItemsIcon()} ${escapeHtml(m)}</span>
        <span class="text-[10px] font-extrabold ${alreadyAdded ? 'text-emerald-700' : 'text-teal-700'}">${alreadyAdded ? '✓ כבר נבחר' : '+ בחר'}</span>
      </button>
    `;
  }).join('');

  if (!exactExists) {
    html += `
      <button type="button" onclick="addCustomMaterial()" class="w-full text-right px-2.5 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 border border-teal-200 text-xs font-extrabold text-teal-950 flex items-center justify-between gap-2 transition">
        <span>➕ הוסף ״${escapeHtml(q)}״ (ויישמר אוטומטית במאגר)</span>
        <span class="text-[10px] bg-teal-700 text-white px-2 py-0.5 rounded-full">חלק חדש</span>
      </button>
    `;
  }

  box.innerHTML = html;
  box.classList.remove('hidden');
}

function onCustomMaterialKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    addCustomMaterial();
  } else if (e.key === 'Escape') {
    const box = document.getElementById('customMaterialSuggestions');
    if (box) box.classList.add('hidden');
  }
}

function pickCustomMaterialSuggestion(partName) {
  const inp = document.getElementById('customMaterialInput');
  const box = document.getElementById('customMaterialSuggestions');
  if (partName && !workDraftMaterials.includes(partName)) {
    workDraftMaterials.push(partName);
  }
  if (inp) inp.value = '';
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  renderMaterialChips();
}

function addCustomMaterial() {
  const inp = document.getElementById('customMaterialInput');
  const box = document.getElementById('customMaterialSuggestions');
  const rawVal = (inp ? inp.value : '').trim();
  if (!rawVal) return;

  const parts = (typeof splitCombinedMaterialEntry === 'function')
    ? splitCombinedMaterialEntry(rawVal)
    : [rawVal];

  parts.forEach(part => {
    if (!part) return;
    if (typeof ensureMaterialInCatalog === 'function') {
      ensureMaterialInCatalog(part);
    }
    if (!workDraftMaterials.includes(part)) {
      workDraftMaterials.push(part);
    }
  });

  if (inp) inp.value = '';
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
  renderMaterialChips();
}

async function handlePhotoUpload(event, type) {
  const files = Array.from((event.target && event.target.files) || []);
  if (event.target) event.target.value = '';
  if (!files.length) return;

  const targetArr = (type === 'after') ? workDraftAfter : workDraftBefore;
  const remaining = MAX_PHOTOS_PER_SLOT - targetArr.length;
  if (remaining <= 0) {
    const sideLabel = type === 'after' ? 'אחרי' : 'לפני';
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות ${sideLabel}. כדי להוסיף תמונה חדשה, הסר אחת מהקיימות.`);
    return;
  }

  const toProcess = files.slice(0, remaining);
  const compressed = await compressFilesListToDataUrls(toProcess);
  if (!compressed.length) {
    alert(isEnUi() ? 'Could not process the selected image. Try a JPG/PNG photo.' : 'לא ניתן היה לעבד את התמונה שנבחרה — נסה צילום אחר.');
    return;
  }
  compressed.forEach(url => {
    if (targetArr.length < MAX_PHOTOS_PER_SLOT) {
      targetArr.push(url);
    }
  });
  renderPhotoPreviews();

  if (files.length > remaining) {
    const sideLabel = type === 'after' ? 'אחרי' : 'לפני';
    alert(`ניתן לצרף עד ${MAX_PHOTOS_PER_SLOT} תמונות ${sideLabel} (נשמרו ${targetArr.length} מתוך ${MAX_PHOTOS_PER_SLOT}).`);
  }
}

function removeWorkPhoto(type, idx) {
  const targetArr = (type === 'after') ? workDraftAfter : workDraftBefore;
  if (idx < 0 || idx >= targetArr.length) return;
  targetArr.splice(idx, 1);
  renderPhotoPreviews();
}

function renderPhotoPreviews() {
  const bCount = workDraftBefore.length;
  const aCount = workDraftAfter.length;

  const bBadge = document.getElementById('wmBeforeCount');
  if (bBadge) {
    bBadge.textContent = `(${bCount}/${MAX_PHOTOS_PER_SLOT})`;
    bBadge.className = bCount >= MAX_PHOTOS_PER_SLOT
      ? 'text-[11px] font-extrabold text-teal-900 bg-teal-100 border border-teal-300 px-1.5 py-0.5 rounded-md'
      : 'text-[11px] font-extrabold text-slate-700 bg-white border border-slate-300 px-1.5 py-0.5 rounded-md';
  }
  const aBadge = document.getElementById('wmAfterCount');
  if (aBadge) {
    aBadge.textContent = `(${aCount}/${MAX_PHOTOS_PER_SLOT})`;
    aBadge.className = aCount >= MAX_PHOTOS_PER_SLOT
      ? 'text-[11px] font-extrabold text-white bg-emerald-600 border border-emerald-700 px-1.5 py-0.5 rounded-md'
      : 'text-[11px] font-extrabold text-emerald-800 bg-white border border-emerald-300 px-1.5 py-0.5 rounded-md';
  }

  const bActions = document.getElementById('wmBeforeActions');
  if (bActions) bActions.classList.toggle('opacity-50', bCount >= MAX_PHOTOS_PER_SLOT);
  const aActions = document.getElementById('wmAfterActions');
  if (aActions) aActions.classList.toggle('opacity-50', aCount >= MAX_PHOTOS_PER_SLOT);

  const prevB = document.getElementById('previewBefore');
  if (prevB) {
    prevB.innerHTML = bCount > 0
      ? `<div class="grid grid-cols-3 gap-1.5 pt-1">
          ${workDraftBefore.map((src, idx) => `
            <div class="relative">
              <img onclick="openDraftLightbox('work', ${idx})" src="${escapeAttr(src)}" alt="לפני ${idx + 1}" class="w-full h-16 sm:h-20 object-cover rounded-lg border border-slate-300 cursor-pointer" />
              <button type="button" onclick="event.stopPropagation(); removeWorkPhoto('before', ${idx})" title="הסר תמונה" class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center shadow">✕</button>
            </div>
          `).join('')}
        </div>`
      : '<span class="text-[11px] text-slate-400">לא צולמה תמונה</span>';
  }

  const prevA = document.getElementById('previewAfter');
  if (prevA) {
    prevA.innerHTML = aCount > 0
      ? `<div class="grid grid-cols-3 gap-1.5 pt-1">
          ${workDraftAfter.map((src, idx) => `
            <div class="relative">
              <img onclick="openDraftLightbox('work', ${bCount + idx})" src="${escapeAttr(src)}" alt="אחרי ${idx + 1}" class="w-full h-16 sm:h-20 object-cover rounded-lg border-2 border-emerald-500 cursor-pointer" />
              <button type="button" onclick="event.stopPropagation(); removeWorkPhoto('after', ${idx})" title="הסר תמונה" class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center shadow">✕</button>
            </div>
          `).join('')}
        </div>`
      : '<span class="text-[11px] text-slate-400">לא צולמה תמונה</span>';
  }
}

async function saveWorkModal() {
  if (editMode === 'teacher') return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  const t = tickets.find(x => x.id === activeWorkTicketId);
  if (!t) return;
  if (workDraftStatus === 'ממתין לחלק' && (document.getElementById('wmMissingPartInput')?.value || '').trim()) {
    addMissingPartMaterial();
  }
  if ((document.getElementById('customMaterialInput')?.value || '').trim()) {
    addCustomMaterial();
  }
  const editedTitle = isManagerMode()
    ? ((document.getElementById('wmTitleInput')?.value || '').trim() || t.title)
    : t.title;
  const updated = {
    ...t,
    title: editedTitle,
    status: workDraftStatus,
    priority: isManagerMode() ? workDraftPriority : t.priority,
    assigned_to: isManagerMode() ? (document.getElementById('wmAssignedSelect').value || t.assigned_to) : t.assigned_to,
    materials: workDraftMaterials,
    photo_before: serializePhotoList(workDraftBefore),
    photo_after: serializePhotoList(workDraftAfter),
    notes: document.getElementById('wmNotes').value.trim()
  };
  const closedByVal = (workDraftStatus === 'טופלה')
    ? ((document.getElementById('wmClosedByInput')?.value || '').trim() || getCurrentActorLabel(updated))
    : '';
  await saveTicket(updated, '', closedByVal);
  closeWorkModal();
}

// ==================== UPGRADED MULTI-PHOTO LIGHTBOX GALLERY ====================
let lightboxGalleryItems = [];
let lightboxCurrentIdx = 0;
let _lightboxTouchStartX = 0;

function renderLightboxCurrent() {
  const imgEl = document.getElementById('lightboxImg');
  const counterEl = document.getElementById('lightboxCounter');
  const prevBtn = document.getElementById('lightboxPrevBtn');
  const nextBtn = document.getElementById('lightboxNextBtn');
  if (!imgEl || !lightboxGalleryItems.length) return;

  const total = lightboxGalleryItems.length;
  lightboxCurrentIdx = ((lightboxCurrentIdx % total) + total) % total;
  const current = lightboxGalleryItems[lightboxCurrentIdx];
  imgEl.src = current.src;

  if (counterEl) {
    const lbl = current.label ? `${current.label} • ` : '';
    counterEl.textContent = `${lbl}${lightboxCurrentIdx + 1} / ${total}`;
  }
  const hasMultiple = total > 1;
  if (prevBtn) prevBtn.classList.toggle('hidden', !hasMultiple);
  if (nextBtn) nextBtn.classList.toggle('hidden', !hasMultiple);
}

function openLightboxGallery(items, startIndex = 0) {
  const clean = (Array.isArray(items) ? items : [])
    .map(it => typeof it === 'string' ? { src: it, label: 'תמונה' } : it)
    .filter(it => it && it.src);
  if (!clean.length) return;
  lightboxGalleryItems = clean;
  lightboxCurrentIdx = Math.max(0, Math.min(startIndex, clean.length - 1));
  renderLightboxCurrent();
  document.getElementById('imageModal')?.classList.remove('hidden');
}

function openLightbox(src, label = 'תמונה') {
  if (!src) return;
  openLightboxGallery([{ src, label }], 0);
}

function openTicketPhotosLightbox(ticketId, startIndex = 0) {
  const t = tickets.find(x => String(x.id) === String(ticketId));
  if (!t) return;
  const items = [];
  const beforeList = parsePhotoList(t.photo_before);
  const afterList = parsePhotoList(t.photo_after);
  beforeList.forEach((src, i) => items.push({ src, label: beforeList.length > 1 ? `${moPhotoLbl('before')} ${i + 1}` : moPhotoLbl('before') }));
  afterList.forEach((src, i) => items.push({ src, label: afterList.length > 1 ? `${moPhotoLbl('after')} ${i + 1}` : moPhotoLbl('after') }));
  const bmUpdates = getTicketBuildingUpdates(t.id);
  bmUpdates.forEach((u, uIdx) => {
    const uPhotos = parsePhotoList(u.photo);
    uPhotos.forEach((src, pIdx) => {
      items.push({ src, label: uPhotos.length > 1 ? `עדכון ${uIdx + 1} (${pIdx + 1})` : `עדכון ${moLbl('requester', 'לקוח')}` });
    });
  });
  if (!items.length) return;
  openLightboxGallery(items, startIndex);
}

function openBuildingUpdateLightbox(ticketId, updateIdx, photoIdx = 0) {
  const t = tickets.find(x => String(x.id) === String(ticketId));
  if (!t) return;
  const beforeLen = parsePhotoList(t.photo_before).length;
  const afterLen = parsePhotoList(t.photo_after).length;
  const bmUpdates = getTicketBuildingUpdates(t.id);
  let offset = beforeLen + afterLen;
  for (let i = 0; i < updateIdx && i < bmUpdates.length; i++) {
    offset += parsePhotoList(bmUpdates[i].photo).length;
  }
  openTicketPhotosLightbox(ticketId, offset + photoIdx);
}

function openDraftLightbox(mode, startIndex = 0) {
  const items = [];
  if (mode === 'newTicket') {
    newTicketPhotoBefore.forEach((src, i) => items.push({ src, label: newTicketPhotoBefore.length > 1 ? `לפני ${i + 1}` : 'לפני' }));
  } else if (mode === 'work') {
    workDraftBefore.forEach((src, i) => items.push({ src, label: workDraftBefore.length > 1 ? `${moPhotoLbl('before')} ${i + 1}` : moPhotoLbl('before') }));
    workDraftAfter.forEach((src, i) => items.push({ src, label: workDraftAfter.length > 1 ? `${moPhotoLbl('after')} ${i + 1}` : moPhotoLbl('after') }));
  } else if (mode === 'teacher') {
    teacherUpdatePhotoDraft.forEach((src, i) => items.push({ src, label: teacherUpdatePhotoDraft.length > 1 ? `עדכון ${i + 1}` : 'עדכון' }));
  }
  if (!items.length) return;
  openLightboxGallery(items, startIndex);
}

function stepLightbox(delta) {
  if (lightboxGalleryItems.length <= 1) return;
  lightboxCurrentIdx += delta;
  renderLightboxCurrent();
}

function closeLightbox() {
  document.getElementById('imageModal')?.classList.add('hidden');
}

document.addEventListener('keydown', function(e) {
  const modal = document.getElementById('imageModal');
  if (!modal || modal.classList.contains('hidden')) return;
  if (e.key === 'Escape') {
    closeLightbox();
  } else if (e.key === 'ArrowLeft') {
    stepLightbox(isEnUi() ? -1 : 1);
  } else if (e.key === 'ArrowRight') {
    stepLightbox(isEnUi() ? 1 : -1);
  }
});

(function bindLightboxSwipe() {
  const modal = document.getElementById('imageModal');
  if (!modal) return;
  modal.addEventListener('touchstart', function(e) {
    if (e.touches && e.touches.length === 1) _lightboxTouchStartX = e.touches[0].clientX;
  }, { passive: true });
  modal.addEventListener('touchend', function(e) {
    if (!e.changedTouches || !e.changedTouches.length || lightboxGalleryItems.length <= 1) return;
    const dx = e.changedTouches[0].clientX - _lightboxTouchStartX;
    if (Math.abs(dx) > 45) {
      stepLightbox(isEnUi() ? (dx < 0 ? 1 : -1) : (dx < 0 ? -1 : 1));
    }
  }, { passive: true });
})();

function csvEscapeCell(val) {
  let s = String(val === null || val === undefined ? '' : val).replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return '"' + s.replace(/"/g, '""') + '"';
}

async function exportCSV() {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('csv_export', true)) return;
  if (!archiveLoaded) {
    await ensureArchiveLoaded(true);
  }
  const headers = (window.TenantEngine && window.TenantEngine.getCsvHeaders)
    ? window.TenantEngine.getCsvHeaders()
    : ['מזהה', 'אזור', 'יישוב', 'יעד', 'כתובת', 'קטגוריה', 'פירוט', 'דחיפות', 'סטטוס', 'איש צוות', 'תאריך פתיחה', 'ימים פתוח', 'תאריך סגירה', 'בוצע ע״י', 'ציוד', 'הערות'];
  const rows = tickets.map(t => {
    const ctx = resolveTicketContext(t);
    const meta = getTicketMeta(t.id);
    const ageDays = t.status !== 'טופלה' ? Math.floor(getTicketAgeHours(t) / 24) : '';
    return [
      t.id,
      ctx.region,
      ctx.town,
      ctx.displayName || t.kindergarten || '',
      ctx.address || '',
      moCatLbl(t.category || 'כללי'),
      t.title || '',
      moPrioLbl(t.priority),
      moStatusLbl(t.status),
      t.assigned_to || '',
      formatDateOnlyShortHe(t.created_at),
      ageDays,
      meta && meta.closed_at ? formatDateTimeShortHe(meta.closed_at) : '',
      (meta && meta.closed_by) || '',
      (t.materials || []).join(', '),
      t.notes || ''
    ].map(csvEscapeCell);
  });
  const csv = '\uFEFF' + [headers.map(csvEscapeCell).join(','), ...rows.map(r => r.join(','))].join('\n');
  const tplSlug = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'general';
  const fileName = `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-${tplSlug}-${new Date().toISOString().slice(0,10)}.csv`;
  if (typeof triggerFileDownload === 'function') {
    triggerFileDownload(fileName, csv, 'text/csv;charset=utf-8;');
  } else {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

// ==================== PWA INSTALL PROMPT & HELPERS ====================
let deferredInstallPrompt = window.__MO_DEFERRED_INSTALL_PROMPT || null;

function isAppRunningStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isInAppWebView() {
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|Twitter|MicroMessenger/i.test(ua);
}

function updateInstallAppUi() {
  const btn = document.getElementById('menuInstallAppBtn');
  const lbl = document.getElementById('menuInstallAppLabel');
  if (!btn) return;

  if (isAppRunningStandalone()) {
    btn.classList.add('hidden');
    return;
  }

  btn.classList.remove('hidden');
  if (deferredInstallPrompt) {
    btn.className = 'w-full bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-extrabold shadow-xs transition';
    if (lbl) lbl.textContent = isEnUi() ? 'Install App Now' : 'התקן אפליקציה עכשיו';
  } else {
    btn.className = 'w-full bg-slate-900 hover:bg-slate-800 text-white rounded-xl px-3 py-2.5 flex items-center justify-center gap-1.5 text-xs font-extrabold shadow-xs transition';
    if (lbl) lbl.textContent = isEnUi() ? 'Install App' : 'התקן אפליקציה';
  }
}

window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallAppUi();
});

window.addEventListener('appinstalled', function() {
  deferredInstallPrompt = null;
  closeInstallHelpModal();
  updateInstallAppUi();
});

async function triggerNativeInstallPrompt() {
  const promptEvt = deferredInstallPrompt || window.__MO_DEFERRED_INSTALL_PROMPT;
  if (!promptEvt) return false;
  deferredInstallPrompt = null;
  window.__MO_DEFERRED_INSTALL_PROMPT = null;
  try {
    promptEvt.prompt();
    const choiceResult = await promptEvt.userChoice;
    if (choiceResult && choiceResult.outcome === 'accepted') {
      closeInstallHelpModal();
    }
    updateInstallAppUi();
    return true;
  } catch (err) {
    updateInstallAppUi();
    return false;
  }
}

async function handleInstallAppClick() {
  if (deferredInstallPrompt) {
    const triggered = await triggerNativeInstallPrompt();
    if (triggered) return;
  }

  const nativeBox = document.getElementById('installNativeReadyBox');
  const inAppWarn = document.getElementById('installInAppBrowserWarning');
  if (nativeBox) nativeBox.classList.toggle('hidden', !deferredInstallPrompt);
  if (inAppWarn) inAppWarn.classList.toggle('hidden', !isInAppWebView());
  document.getElementById('installHelpModal').classList.remove('hidden');
}

function closeInstallHelpModal() {
  const modal = document.getElementById('installHelpModal');
  if (modal) modal.classList.add('hidden');
  flushPendingSyncIfIdle();
}

window.addEventListener('DOMContentLoaded', function() {
  updateInstallAppUi();
  initApp();
});


// ==================== SAMPLE DATA / DEMO ONBOARDING MODE (v39) ====================
let _moSamplePromptDismissed = false;

function isSampleSiteId(id) {
  return String(id || '').startsWith('demo-site-');
}

function isSampleTicketId(id) {
  return String(id || '').startsWith('DEMO-');
}

function getSampleDataCounts() {
  const sites = (Array.isArray(gardensList) ? gardensList : []).filter(g => g && isSampleSiteId(g.id)).length;
  const tks = (Array.isArray(tickets) ? tickets : []).filter(t => t && isSampleTicketId(t.id)).length;
  const shops = (Array.isArray(shoppingItems) ? shoppingItems : []).filter(s => s && String(s.id || '').startsWith('demo-shp-')).length;
  const sched = (Array.isArray(upcomingSchedule) ? upcomingSchedule : []).filter(u => u && String(u.id || '').startsWith('demo-us-')).length;
  return { sites, tickets: tks, shops, sched, hasAny: (sites + tks + shops + sched) > 0 };
}

function dismissSampleDataPrompt() {
  _moSamplePromptDismissed = true;
  const host = document.getElementById('sampleDataBannerHost');
  if (host) {
    host.classList.add('hidden');
    host.innerHTML = '';
  }
}

function renderSampleDataBanner() {
  const host = document.getElementById('sampleDataBannerHost');
  if (!host) return;
  if (!isAuthenticatedSession || editMode === 'teacher') {
    host.classList.add('hidden');
    return;
  }

  const en = isEnUi();
  const counts = getSampleDataCounts();

  // Case A: Sample data is currently active -> show persistent amber clear banner
  if (counts.hasAny) {
    host.classList.remove('hidden');
    const summaryTxt = en
      ? `Showing sample demo data (${counts.sites} sites, ${counts.tickets} work orders). Any real items you add will stay safe when clearing.`
      : `מוצגים כרגע נתוני הדגמה (${counts.sites} מבנים, ${counts.tickets} קריאות). נתונים אמיתיים שתוסיף לא יימחקו בניקוי.`;
    host.innerHTML = `
      <div class="bg-amber-50 border-2 border-amber-400 rounded-2xl p-3 sm:p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div class="flex items-start gap-2.5 min-w-0 flex-1">
          <span class="text-xl leading-none shrink-0 mt-0.5">🧪</span>
          <div class="min-w-0">
            <div class="text-xs sm:text-sm font-extrabold text-amber-950">${en ? 'Sample Demo Mode Active' : 'מצב הדגמה פעיל'}</div>
            <div class="text-[11px] font-semibold text-amber-900 leading-snug mt-0.5">${escapeHtml(summaryTxt)}</div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0 w-full sm:w-auto">
          <button type="button" onclick="startSmartSpotlightTour()" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow-xs transition">
            🎯 ${en ? '30s Tour' : 'סיור מודרך'}
          </button>
          ${isManagerMode() ? `
            <button type="button" onclick="clearSampleDemoData()" class="bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 text-xs font-extrabold px-3 py-2 rounded-xl shadow-xs transition">
              🧹 ${en ? 'Clear Samples' : 'נקה דוגמאות'}
            </button>
          ` : ''}
        </div>
      </div>
    `;
    return;
  }

  // Case B: Brand-new empty workspace (0 sites & 0 tickets) in Manager mode -> show 1-click onboarding card
  const isWorkspaceEmpty = (!Array.isArray(gardensList) || gardensList.length === 0) && (!Array.isArray(tickets) || tickets.length === 0);
  if (isWorkspaceEmpty && isManagerMode() && !_moSamplePromptDismissed) {
    host.classList.remove('hidden');
    host.innerHTML = `
      <div class="bg-gradient-to-l from-teal-900 via-teal-800 to-emerald-800 text-white rounded-2xl p-4 sm:p-5 shadow-md border border-teal-500/40 space-y-3">
        <div class="flex items-start justify-between gap-3">
          <div class="space-y-1">
            <div class="inline-flex items-center gap-1.5 text-[10px] font-extrabold bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full">
              <span>✨</span>
              <span>${en ? 'Quick Interactive Tour' : 'הדגמה אינטראקטיבית מהירה'}</span>
            </div>
            <h3 class="text-sm sm:text-base font-extrabold leading-snug">${en ? 'Want to see MultiOrder in action?' : 'רוצה לראות איך האפליקציה נראית בפעולה?'}</h3>
            <p class="text-xs text-teal-100 leading-relaxed">
              ${en
                ? 'Load 3 sample buildings, 4 realistic work orders (urgent, waiting on part & completed), supplies list & daily route in 1 click. Clear all samples anytime.'
                : 'טען בלחיצה אחת 3 מבנים, 4 קריאות תחזוקה (דחופה, ממתינה לחלק וטופלה), רשימת קניות וסבב יומי להמחשה. בכל רגע אפשר למחוק את הדוגמאות ולהתחיל נקי.'}
            </p>
          </div>
          <button type="button" onclick="dismissSampleDataPrompt()" title="${en ? 'Dismiss' : 'סגור'}" class="shrink-0 w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold flex items-center justify-center transition">✕</button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" onclick="loadSampleDemoData()" class="bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 text-xs sm:text-sm font-extrabold px-4 py-2.5 rounded-xl shadow transition">
            🚀 ${en ? 'Load Sample Data' : 'טען נתוני דוגמה להמחשה'}
          </button>
          <button type="button" onclick="openSmartGuideModal('features')" class="bg-white text-teal-950 hover:bg-teal-50 active:scale-95 text-xs sm:text-sm font-extrabold px-3.5 py-2.5 rounded-xl shadow-xs transition">
            📖 ${en ? 'Features Guide & Tour' : 'מדריך וסיור (30 שניות)'}
          </button>
          <button type="button" onclick="dismissSampleDataPrompt()" class="bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3 py-2.5 rounded-xl border border-white/20 transition">
            ${en ? 'Start Empty' : 'אתחיל לבד'}
          </button>
        </div>
      </div>
    `;
    return;
  }

  host.classList.add('hidden');
  host.innerHTML = '';
}

async function loadSampleDemoData() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
  if (getSampleDataCounts().hasAny) return;

  const en = isEnUi();
  const now = new Date();
  const nowIso = now.toISOString();
  const hoursAgoIso = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  if (!Array.isArray(regionsList) || !regionsList.length) {
    regionsList = [en ? 'Central District' : 'אזור מרכז'];
  }
  const reg = regionsList[0];
  const defaultAssignee = (Array.isArray(staffList) && staffList[0]) ? staffList[0] : (en ? 'Alex (Demo Tech)' : 'אבי (איש שטח לדוגמה)');

  const demoSites = en ? [
    {
      id: 'demo-site-1',
      name: 'Oakwood Office Tower (Sample)',
      town: 'Austin',
      region: reg,
      address: '401 Congress Ave, Austin, TX',
      lat: 30.2666,
      lng: -97.7431,
      contact_name: 'Rachel Green',
      contact_phone: '512-555-0101',
      gate_code: '#4412*',
      building_notes: 'Main electrical panel in Basement P1. Check in with lobby security.'
    },
    {
      id: 'demo-site-2',
      name: 'Cedar Medical Plaza (Sample)',
      town: 'Austin',
      region: reg,
      address: '1301 W 38th St, Austin, TX',
      lat: 30.3055,
      lng: -97.7458,
      contact_name: 'David Miller',
      contact_phone: '512-555-0102',
      gate_code: '1234#',
      building_notes: 'Main water shutoff valve behind pump room on east side.'
    },
    {
      id: 'demo-site-3',
      name: 'Greenview Business Park (Sample)',
      town: 'Round Rock',
      region: reg,
      address: '201 E Main St, Round Rock, TX',
      lat: 30.5083,
      lng: -97.6789,
      contact_name: 'Sarah Adams',
      contact_phone: '512-555-0103',
      gate_code: '9988',
      building_notes: 'Service truck access via North loading gate.'
    }
  ] : [
    {
      id: 'demo-site-1',
      name: 'מגדל אלון (דוגמה)',
      town: 'תל אביב',
      region: reg,
      address: 'יגאל אלון 94, תל אביב',
      lat: 32.0719,
      lng: 34.7938,
      contact_name: 'רונית כהן',
      contact_phone: '050-0000001',
      gate_code: '#4412*',
      building_notes: 'לוח חשמל ראשי בחניון 1-, מפתח אצל השומר בלובי'
    },
    {
      id: 'demo-site-2',
      name: 'מרכז רפואי השרון (דוגמה)',
      town: 'פתח תקווה',
      region: reg,
      address: 'קפלן 12, פתח תקווה',
      lat: 32.0840,
      lng: 34.8878,
      contact_name: 'דוד לוי',
      contact_phone: '050-0000002',
      gate_code: '1234#',
      building_notes: 'שיבר מים ראשי בחצר האחורית ליד חדר משאבות'
    },
    {
      id: 'demo-site-3',
      name: 'מתחם המשרדים הירוק (דוגמה)',
      town: 'רעננה',
      region: reg,
      address: 'אחוזה 140, רעננה',
      lat: 32.1848,
      lng: 34.8713,
      contact_name: 'שירה אברהם',
      contact_phone: '050-0000003',
      gate_code: '9988',
      building_notes: 'גישה לרכב שירות דרך שער צפון'
    }
  ];

  // Add demo sites cleanly
  gardensList.unshift(...demoSites);
  invalidatePerfCaches();

  const k1 = typeof gardenTicketKey === 'function' ? gardenTicketKey(demoSites[0]) : demoSites[0].name;
  const k2 = typeof gardenTicketKey === 'function' ? gardenTicketKey(demoSites[1]) : demoSites[1].name;
  const k3 = typeof gardenTicketKey === 'function' ? gardenTicketKey(demoSites[2]) : demoSites[2].name;

  const demoTickets = en ? [
    {
      id: 'DEMO-101',
      town: demoSites[0].town,
      kindergarten: k1,
      category: 'אינסטלציה',
      title: 'Active leak under 2nd floor restroom sink valve',
      description: 'Water pooling under vanity; angle stop valve needs immediate replacement.',
      priority: 'דחופה',
      status: 'פתוחה',
      assigned_to: defaultAssignee,
      materials: ['1/2" Angle Stop Valve', 'Teflon Tape'],
      photo_before: '',
      photo_after: '',
      notes: '',
      created_at: hoursAgoIso(2)
    },
    {
      id: 'DEMO-102',
      town: demoSites[1].town,
      kindergarten: k2,
      category: 'מיזוג',
      title: 'Waiting room rooftop AC unit blowing warm air',
      description: 'Checked thermostat & breaker; compressor capacitor tested weak.',
      priority: 'גבוהה',
      status: 'ממתין לחלק',
      assigned_to: defaultAssignee,
      materials: ['חסר: 45uF Run Capacitor'],
      photo_before: '',
      photo_after: '',
      notes: 'Ordered replacement capacitor — install on next visit.',
      created_at: hoursAgoIso(18)
    },
    {
      id: 'DEMO-103',
      town: demoSites[2].town,
      kindergarten: k3,
      category: 'נגרות ואלומיניום',
      title: 'Replace rear service door lock cylinder',
      description: 'Key sticks intermittently when unlocking from outside.',
      priority: 'רגילה',
      status: 'בטיפול',
      assigned_to: defaultAssignee,
      materials: ['70mm Mortise Cylinder'],
      photo_before: '',
      photo_after: '',
      notes: 'Removed old cylinder, fitting new keyed set.',
      created_at: hoursAgoIso(26)
    },
    {
      id: 'DEMO-104',
      town: demoSites[0].town,
      kindergarten: k1,
      category: 'חשמל',
      title: 'Replaced 3 flickering LED ceiling panels in main lobby',
      description: 'Swapped failed drivers and installed 3 new 40W LED panels.',
      priority: 'רגילה',
      status: 'טופלה',
      assigned_to: defaultAssignee,
      materials: ['40W LED Panel (x3)'],
      photo_before: '',
      photo_after: '',
      notes: 'Tested circuit breaker and verified full lighting — ready for completion card.',
      created_at: hoursAgoIso(48)
    }
  ] : [
    {
      id: 'DEMO-101',
      town: demoSites[0].town,
      kindergarten: k1,
      category: 'אינסטלציה',
      title: 'נזילה חזקה מברז ניל בשירותי קומה 2',
      description: 'מים מצטברים מתחת לכיור — נדרשת החלפת ברז ניל מיידית.',
      priority: 'דחופה',
      status: 'פתוחה',
      assigned_to: defaultAssignee,
      materials: ['ברז ניל 1/2', 'סרט טפלון'],
      photo_before: '',
      photo_after: '',
      notes: '',
      created_at: hoursAgoIso(2)
    },
    {
      id: 'DEMO-102',
      town: demoSites[1].town,
      kindergarten: k2,
      category: 'מיזוג',
      title: 'מזגן מיני מרכזי לא מקרר בחדר המתנה',
      description: 'נבדק לוח חשמל ושלט — קבל מדחס חלש ונדרשת החלפה.',
      priority: 'גבוהה',
      status: 'ממתין לחלק',
      assigned_to: defaultAssignee,
      materials: ['חסר: קבל מדחס 45 מיקרו'],
      photo_before: '',
      photo_after: '',
      notes: 'להביא קבל 45 מיקרו בהגעה הבאה.',
      created_at: hoursAgoIso(18)
    },
    {
      id: 'DEMO-103',
      town: demoSites[2].town,
      kindergarten: k3,
      category: 'נגרות ואלומיניום',
      title: 'החלפת צילינדר בדלת כניסה אחורית',
      description: 'המפתח נתקע בפתיחה מבחוץ.',
      priority: 'רגילה',
      status: 'בטיפול',
      assigned_to: defaultAssignee,
      materials: ['צילינדר 70 מ״מ'],
      photo_before: '',
      photo_after: '',
      notes: 'פורק צילינדר ישן, בהרכבת חדש.',
      created_at: hoursAgoIso(26)
    },
    {
      id: 'DEMO-104',
      town: demoSites[0].town,
      kindergarten: k1,
      category: 'חשמל',
      title: 'החלפת 3 גופי תאורה לד בלובי הכניסה',
      description: 'הוחלפו 3 פאנלים מהבהבים ונבדק מאמ״ת בלוח.',
      priority: 'רגילה',
      status: 'טופלה',
      assigned_to: defaultAssignee,
      materials: ['פאנל LED 40W'],
      photo_before: '',
      photo_after: '',
      notes: 'התאורה תקינה ומאירה מלא — מוכן להפקת כרטיס סגירה ממותג.',
      created_at: hoursAgoIso(48)
    }
  ];

  tickets.unshift(...demoTickets);
  ticketMetaMap['DEMO-104'] = {
    closed_at: hoursAgoIso(1),
    closed_by: defaultAssignee
  };

  // Sample shopping items
  const demoShop = [
    {
      id: 'demo-shp-1',
      name: en ? '45uF Run Capacitor' : 'קבל מדחס 45 מיקרו',
      qty: 1,
      category: 'מיזוג',
      gardenId: demoSites[1].id,
      gardenLabel: demoSites[1].name,
      town: demoSites[1].town,
      region: reg,
      ticketId: 'DEMO-102',
      ticketTitle: demoTickets[1].title,
      status: 'to_buy',
      created_at: nowIso
    },
    {
      id: 'demo-shp-2',
      name: en ? '1/2" Angle Stop Valve' : 'ברז ניל 1/2',
      qty: 2,
      category: 'אינסטלציה',
      gardenId: demoSites[0].id,
      gardenLabel: demoSites[0].name,
      town: demoSites[0].town,
      region: reg,
      ticketId: 'DEMO-101',
      ticketTitle: demoTickets[0].title,
      status: 'to_buy',
      created_at: nowIso
    }
  ];
  if (Array.isArray(shoppingItems)) {
    shoppingItems.unshift(...demoShop);
  }

  // Sample daily route stops (local to device)
  if (typeof dailyRoute !== 'undefined') {
    if (!Array.isArray(dailyRoute.gardenIds)) dailyRoute.gardenIds = [];
    if (typeof getTodayIsoDateKey === 'function') dailyRoute.date = getTodayIsoDateKey();
    [demoSites[0].id, demoSites[1].id].forEach(id => {
      if (!dailyRoute.gardenIds.includes(id)) dailyRoute.gardenIds.push(id);
    });
    if (typeof saveDailyRouteState === 'function') saveDailyRouteState();
  }

  // Sample upcoming schedule item for tomorrow
  if (Array.isArray(upcomingSchedule)) {
    const rawSched = {
      id: 'demo-us-1',
      date: tomorrowIso,
      region: reg,
      gardenId: demoSites[2].id,
      gardenName: demoSites[2].name,
      town: demoSites[2].town,
      address: demoSites[2].address,
      ticketIds: ['DEMO-103'],
      ticketTitles: { 'DEMO-103': demoTickets[2].title },
      autoCreatedTicketId: '',
      assignedTo: defaultAssignee,
      timeSlot: en ? '09:00' : '09:00 בבוקר',
      notes: en ? 'Finish rear door lock replacement' : 'סיום החלפת צילינדר דלת אחורית',
      done: false,
      created_at: nowIso
    };
    upcomingSchedule.push(typeof normalizeUpcomingScheduleItem === 'function' ? normalizeUpcomingScheduleItem(rawSched, 0) : rawSched);
    if (typeof saveUpcomingScheduleLocal === 'function') saveUpcomingScheduleLocal();
  }

  invalidatePerfCaches();
  saveLocalCache();

  // If on a paid cloud-synced plan, enqueue cleanly as batches
  if (typeof hasCloudBackend === 'function' && hasCloudBackend()) {
    enqueueOfflineOp({
      type: 'upsert_tickets_batch',
      key: 'demo_seed_tickets',
      payload: demoTickets.map(t => ticketToDbPayload(t))
    });
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'demo_seed_config',
      payload: [
        { key: 'regions', value: regionsList, updated_at: nowIso },
        { key: 'gardens', value: gardensList, updated_at: nowIso },
        { key: 'shopping_items', value: shoppingItems, updated_at: nowIso },
        { key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso },
        { key: 'ticket_meta', value: ticketMetaMap, updated_at: nowIso }
      ]
    });
    commitOutboxNow();
  }

  if (typeof syncDirectoryControls === 'function') syncDirectoryControls();
  renderAll();
}

async function clearSampleDemoData() {
  if (!isManagerMode()) return;
  if (window.BillingEngine && !window.BillingEngine.canWrite()) return;

  const counts = getSampleDataCounts();
  if (!counts.hasAny) return;

  const en = isEnUi();
  const demoTicketIds = tickets.filter(t => t && isSampleTicketId(t.id)).map(t => t.id);

  gardensList = gardensList.filter(g => !(g && isSampleSiteId(g.id)));
  tickets = tickets.filter(t => !(t && isSampleTicketId(t.id)));
  if (Array.isArray(shoppingItems)) {
    shoppingItems = shoppingItems.filter(s => !(s && String(s.id || '').startsWith('demo-shp-')));
  }
  if (Array.isArray(upcomingSchedule)) {
    upcomingSchedule = upcomingSchedule.filter(u => !(u && String(u.id || '').startsWith('demo-us-')));
    if (typeof saveUpcomingScheduleLocal === 'function') saveUpcomingScheduleLocal();
  }
  demoTicketIds.forEach(id => {
    if (ticketMetaMap && ticketMetaMap[id]) delete ticketMetaMap[id];
  });
  if (typeof dailyRoute !== 'undefined' && Array.isArray(dailyRoute.gardenIds)) {
    dailyRoute.gardenIds = dailyRoute.gardenIds.filter(id => !isSampleSiteId(id));
    if (typeof saveDailyRouteState === 'function') saveDailyRouteState();
  }
  if (typeof myInstitutions !== 'undefined' && Array.isArray(myInstitutions.gardenIds)) {
    myInstitutions.gardenIds = myInstitutions.gardenIds.filter(id => !isSampleSiteId(id));
    if (typeof saveMyInstitutionsState === 'function') saveMyInstitutionsState();
  }

  _moSamplePromptDismissed = true;
  invalidatePerfCaches();
  saveLocalCache();

  if (typeof hasCloudBackend === 'function' && hasCloudBackend()) {
    const nowIso = new Date().toISOString();
    demoTicketIds.forEach(id => {
      enqueueOfflineOp({ type: 'delete_ticket', key: id });
    });
    enqueueOfflineOp({
      type: 'upsert_directory',
      key: 'demo_clear_config',
      payload: [
        { key: 'gardens', value: gardensList, updated_at: nowIso },
        { key: 'shopping_items', value: shoppingItems, updated_at: nowIso },
        { key: 'upcoming_schedule', value: upcomingSchedule, updated_at: nowIso },
        { key: 'ticket_meta', value: ticketMetaMap, updated_at: nowIso }
      ]
    });
    commitOutboxNow();
  }

  if (typeof syncDirectoryControls === 'function') syncDirectoryControls();
  renderAll();
  if (typeof showUndoToast === 'function') {
    const bar = document.getElementById('undoToastBar');
    if (bar) bar.classList.add('hidden');
  }
  alert(en
    ? '✅ Sample data cleared! Your workspace is clean and ready for real sites.'
    : '✅ נתוני ההדגמה נוקו! המערכת נקייה ומוכנה למבנים האמיתיים שלך.');
}


// ==================== IN-APP FEEDBACK & BUG REPORT MODAL (v42) ====================
let _moFeedbackRating = 5;
let _moFeedbackCategory = 'idea';
let _moFeedbackSubmitting = false;

function updateFeedbackFabUi() {
  const btn = document.getElementById('feedbackFabBtn');
  if (!btn) return;
  const en = isEnUi();
  const shell = document.getElementById('lockedAppShell');
  const isVisibleShell = Boolean(isAuthenticatedSession && shell && !shell.classList.contains('hidden'));
  const mapFull = Boolean(typeof isAdminMapFullscreen === 'function' && isAdminMapFullscreen());

  // Mirror Boris FAB: Hebrew -> right corner (Boris is on left); English -> left corner (Boris is on right)
  const sideCls = en ? 'left-3' : 'right-3';
  btn.className = `fixed bottom-20 ${sideCls} z-40 rounded-full px-3 py-1.5 shadow-lg border-2 border-white bg-gradient-to-l from-amber-500 via-amber-400 to-yellow-400 hover:brightness-105 text-slate-950 flex items-center gap-1 active:scale-95 transition${(!isVisibleShell || mapFull) ? ' hidden' : ''}`;
  btn.title = en ? 'Send feedback / Report issue' : 'שלח משוב / דווח על תקלה';
  const lbl = document.getElementById('feedbackFabLabel');
  if (lbl) lbl.textContent = en ? 'Feedback' : 'משוב';
}

function openAppFeedbackModal(defaultCat = 'idea') {
  _moFeedbackRating = 5;
  _moFeedbackCategory = ['bug', 'idea', 'general'].includes(defaultCat) ? defaultCat : 'idea';
  _moFeedbackSubmitting = false;
  renderAppFeedbackModal();
  document.getElementById('appFeedbackModal')?.classList.remove('hidden');
  setTimeout(() => {
    document.getElementById('appFeedbackMessageInp')?.focus();
  }, 80);
}

function closeAppFeedbackModal() {
  document.getElementById('appFeedbackModal')?.classList.add('hidden');
}

function setAppFeedbackRating(stars) {
  _moFeedbackRating = Math.max(1, Math.min(5, Number(stars) || 5));
  for (let i = 1; i <= 5; i++) {
    const btn = document.getElementById('fbStarBtn_' + i);
    if (!btn) continue;
    const active = i <= _moFeedbackRating;
    btn.className = active
      ? 'w-10 h-10 rounded-xl bg-amber-100 border-2 border-amber-400 text-xl flex items-center justify-center scale-105 transition'
      : 'w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 text-xl opacity-45 hover:opacity-80 flex items-center justify-center transition';
  }
  const lbl = document.getElementById('appFeedbackRatingLabel');
  if (lbl) {
    const en = isEnUi();
    const mapHe = { 1: 'גרוע מאוד', 2: 'טעון שיפור', 3: 'בסדר', 4: 'טוב מאוד', 5: 'מעולה!' };
    const mapEn = { 1: 'Poor', 2: 'Needs work', 3: 'Okay', 4: 'Very good', 5: 'Excellent!' };
    lbl.textContent = (en ? mapEn : mapHe)[_moFeedbackRating] || '';
  }
}

function setAppFeedbackCategory(cat) {
  _moFeedbackCategory = ['bug', 'idea', 'general'].includes(cat) ? cat : 'idea';
  ['bug', 'idea', 'general'].forEach(c => {
    const btn = document.getElementById('fbCatBtn_' + c);
    if (!btn) return;
    const active = c === _moFeedbackCategory;
    btn.className = active
      ? 'py-2 px-2 rounded-xl border-2 border-teal-600 bg-teal-50 text-teal-950 text-xs font-extrabold transition'
      : 'py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition';
  });
}

function getAppFeedbackDefaultContact() {
  // Always start empty so neither the owner's email nor any personal contact is auto-filled or exposed
  return '';
}

function renderAppFeedbackModal(successState = null) {
  const card = document.getElementById('appFeedbackModalCard');
  if (!card) return;
  const en = isEnUi();

  if (successState && successState.ok) {
    card.innerHTML = `
      <div class="text-center py-4 space-y-3">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 text-3xl flex items-center justify-center shadow-xs">✅</div>
        <h3 class="text-lg font-extrabold text-slate-900">${en ? 'Thank you for your feedback!' : 'תודה רבה על המשוב!'}</h3>
        <p class="text-xs sm:text-sm font-semibold text-slate-600 leading-relaxed">
          ${en
            ? 'Your message has been saved directly for the developer and helps us make MultiOrder better.'
            : 'ההודעה שלך נשמרה אצלנו במערכת ועוזרת לנו לשפר את האפליקציה כל הזמן.'}
        </p>
        <button type="button" onclick="closeAppFeedbackModal()" class="w-full bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm py-3 rounded-xl shadow transition">
          ${en ? 'Back to App' : 'חזרה לאפליקציה'}
        </button>
      </div>
    `;
    return;
  }

  const defaultContact = getAppFeedbackDefaultContact();
  const mapHe = { 1: 'גרוע מאוד', 2: 'טעון שיפור', 3: 'בסדר', 4: 'טוב מאוד', 5: 'מעולה!' };
  const mapEn = { 1: 'Poor', 2: 'Needs work', 3: 'Okay', 4: 'Very good', 5: 'Excellent!' };

  card.innerHTML = `
    <div class="flex items-center justify-between pb-3 border-b border-slate-100">
      <div class="flex items-center gap-2.5">
        <span class="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center text-xl">💬</span>
        <div>
          <h3 class="text-base font-extrabold text-slate-900">${en ? 'Send Feedback' : 'שליחת משוב / דיווח תקלה'}</h3>
          <p class="text-[11px] font-semibold text-slate-500">${en ? 'Help us improve MultiOrder' : 'מצאת תקלה או יש רעיון לשיפור? ספר לנו בדקה'}</p>
        </div>
      </div>
      <button type="button" onclick="closeAppFeedbackModal()" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold flex items-center justify-center transition">✕</button>
    </div>

    <form id="appFeedbackForm" onsubmit="submitAppFeedbackForm(event)" class="space-y-3.5">
      <!-- Rating -->
      <div class="space-y-1.5">
        <div class="flex items-center justify-between">
          <label class="text-xs font-extrabold text-slate-700">${en ? 'How is your experience so far?' : 'איך החוויה שלך עד עכשיו?'}</label>
          <span id="appFeedbackRatingLabel" class="text-[11px] font-extrabold text-amber-700">${escapeHtml((en ? mapEn : mapHe)[_moFeedbackRating])}</span>
        </div>
        <div class="flex items-center justify-center gap-2">
          ${[1, 2, 3, 4, 5].map(i => `
            <button type="button" id="fbStarBtn_${i}" onclick="setAppFeedbackRating(${i})" class="${i <= _moFeedbackRating ? 'w-10 h-10 rounded-xl bg-amber-100 border-2 border-amber-400 text-xl flex items-center justify-center scale-105 transition' : 'w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 text-xl opacity-45 hover:opacity-80 flex items-center justify-center transition'}">⭐</button>
          `).join('')}
        </div>
      </div>

      <!-- Category -->
      <div class="space-y-1.5">
        <label class="block text-xs font-extrabold text-slate-700">${en ? 'Topic:' : 'נושא הפנייה:'}</label>
        <div class="grid grid-cols-3 gap-1.5">
          <button type="button" id="fbCatBtn_bug" onclick="setAppFeedbackCategory('bug')" class="${_moFeedbackCategory === 'bug' ? 'py-2 px-2 rounded-xl border-2 border-teal-600 bg-teal-50 text-teal-950 text-xs font-extrabold transition' : 'py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition'}">🐞 ${en ? 'Bug' : 'תקלה'}</button>
          <button type="button" id="fbCatBtn_idea" onclick="setAppFeedbackCategory('idea')" class="${_moFeedbackCategory === 'idea' ? 'py-2 px-2 rounded-xl border-2 border-teal-600 bg-teal-50 text-teal-950 text-xs font-extrabold transition' : 'py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition'}">💡 ${en ? 'Idea' : 'שיפור'}</button>
          <button type="button" id="fbCatBtn_general" onclick="setAppFeedbackCategory('general')" class="${_moFeedbackCategory === 'general' ? 'py-2 px-2 rounded-xl border-2 border-teal-600 bg-teal-50 text-teal-950 text-xs font-extrabold transition' : 'py-2 px-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition'}">⭐ ${en ? 'General' : 'כללי'}</button>
        </div>
      </div>

      <!-- Message -->
      <div class="space-y-1">
        <label for="appFeedbackMessageInp" class="block text-xs font-extrabold text-slate-700">${en ? 'Your message:' : 'מה תרצה לספר לנו? *'}</label>
        <textarea id="appFeedbackMessageInp" rows="4" maxlength="1500" required placeholder="${en ? 'Tell us what worked well, what was confusing, or any issue you saw...' : 'למשל: מה עבד מעולה, איפה נתקעת, או איזה כפתור היה חסר לך...'}" class="w-full bg-slate-50 border-2 border-slate-200 focus:border-teal-600 rounded-xl p-3 text-xs sm:text-sm font-semibold text-slate-900 outline-none resize-none"></textarea>
      </div>

      <!-- Optional Contact -->
      <div class="space-y-1">
        <label for="appFeedbackContactInp" class="block text-xs font-bold text-slate-600">${en ? 'Name / Email / Phone (optional):' : 'שם / טלפון / מייל לחזרה (אופציונלי):'}</label>
        <input id="appFeedbackContactInp" type="text" maxlength="120" value="${escapeAttr(defaultContact)}" placeholder="${en ? 'Optional — in case we want to follow up' : 'אופציונלי — אם תרצה שנחזור אליך'}" class="w-full bg-slate-50 border border-slate-200 focus:border-teal-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 outline-none" />
      </div>

      <!-- Error / Fallback Box -->
      <div id="appFeedbackErrorBox" class="hidden bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2 text-xs font-bold text-rose-900"></div>

      <div class="flex gap-2 pt-1">
        <button type="submit" id="appFeedbackSubmitBtn" class="flex-1 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-extrabold text-sm py-3 rounded-xl shadow transition">
          🚀 ${en ? 'Send Feedback' : 'שלח משוב'}
        </button>
        <button type="button" onclick="closeAppFeedbackModal()" class="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition">
          ${en ? 'Cancel' : 'ביטול'}
        </button>
      </div>
    </form>
  `;
}

function buildFallbackFeedbackText(message, contact) {
  const catMap = { bug: 'תקלה/באג', idea: 'רעיון לשיפור', general: 'משוב כללי' };
  const roleNow = (typeof editMode !== 'undefined') ? editMode : 'unknown';
  const verEl = document.querySelector('[data-app-version]');
  const verTxt = verEl ? verEl.textContent : '1.5.0';
  return [
    `⭐ משוב MultiOrder (v${verTxt})`,
    `דירוג: ${_moFeedbackRating}/5 | נושא: ${catMap[_moFeedbackCategory] || _moFeedbackCategory}`,
    `תפקיד: ${roleNow} | עסק: ${getBrandCompanyName()}`,
    contact ? `איש קשר: ${contact}` : '',
    `הודעה: ${message}`
  ].filter(Boolean).join('\n');
}

function sendFeedbackViaEmailFallback() {
  const msg = String(document.getElementById('appFeedbackMessageInp')?.value || '').trim();
  const contact = String(document.getElementById('appFeedbackContactInp')?.value || '').trim();
  const body = buildFallbackFeedbackText(msg, contact);
  const subj = isEnUi() ? 'MultiOrder App Feedback' : 'משוב מאפליקציית MultiOrder';
  window.location.href = `mailto:mmmiki10@gmail.com?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
}

async function submitAppFeedbackForm(e) {
  if (e) e.preventDefault();
  if (_moFeedbackSubmitting) return;

  const en = isEnUi();
  const msgEl = document.getElementById('appFeedbackMessageInp');
  const contactEl = document.getElementById('appFeedbackContactInp');
  const errBox = document.getElementById('appFeedbackErrorBox');
  const submitBtn = document.getElementById('appFeedbackSubmitBtn');

  const message = String(msgEl ? msgEl.value : '').trim();
  const contact = String(contactEl ? contactEl.value : '').trim();

  if (message.length < 3) {
    if (errBox) {
      errBox.textContent = en ? 'Please write at least a few words.' : 'כתוב לפחות כמה מילים לפני השליחה.';
      errBox.classList.remove('hidden');
    }
    if (msgEl) msgEl.focus();
    return;
  }

  _moFeedbackSubmitting = true;
  if (errBox) errBox.classList.add('hidden');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = en ? '⏳ Sending...' : '⏳ שולח...';
  }

  const verEl = document.querySelector('[data-app-version]');
  const appVer = (verEl ? verEl.textContent : '1.5.0') + ' (v58)';
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent.slice(0, 180) : '';
  const screenTxt = (typeof window !== 'undefined') ? `${window.innerWidth}x${window.innerHeight}` : '';

  const payload = {
    rating: _moFeedbackRating,
    category: _moFeedbackCategory,
    message: message.slice(0, 1500),
    contact: contact.slice(0, 120),
    role: (typeof editMode !== 'undefined' ? String(editMode) : 'unknown'),
    org_id: getCurrentOrgId(),
    company_name: getBrandCompanyName().slice(0, 80),
    app_version: appVer,
    lang: en ? 'en' : 'he',
    device_info: `${screenTxt} | ${ua}`
  };

  try {
    if (!sb) throw new Error('NO_CLOUD_CLIENT');
    const { error } = await sb.from('app_feedback').insert([payload]);
    if (error) throw error;

    _moFeedbackSubmitting = false;
    renderAppFeedbackModal({ ok: true });
  } catch (err) {
    _moFeedbackSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = en ? '🚀 Send Feedback' : '🚀 שלח משוב';
    }
    if (errBox) {
      errBox.innerHTML = `
        <div>${en ? 'Could not save directly right now (offline or server not updated yet). You can send it via email instead:' : 'לא הצלחנו לשלוח כרגע ישירות (אין קליטה או שטבלת המשוב עדיין לא הופעלה). אפשר לשלוח במייל בלחיצה:'}</div>
        <button type="button" onclick="sendFeedbackViaEmailFallback()" class="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold py-2 rounded-lg transition">
          📧 ${en ? 'Send via Email' : 'שלח במייל'}
        </button>
      `;
      errBox.classList.remove('hidden');
    }
  }
}


// ==================== SILENT FIELD ERROR LOGGER (v44) ====================
(function initSilentFieldErrorLogger() {
  if (typeof window === 'undefined' || window.__moErrorLoggerInit) return;
  window.__moErrorLoggerInit = true;

  const MAX_ERRORS_PER_SESSION = 6;
  const sentSignatures = new Set();
  let sentCount = 0;

  function shouldIgnoreNoise(msg, stack) {
    const m = String(msg || '').toLowerCase();
    const s = String(stack || '').toLowerCase();
    if (!m && !s) return true;
    if (m === 'script error.' || m === 'script error') return true;
    if (m.includes('resizeobserver loop')) return true;
    if (m.includes('aborterror') || m.includes('the user aborted a request')) return true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    if (m.includes('failed to fetch') || m.includes('load failed') || m.includes('networkerror')) return true;
    if (s.includes('chrome-extension://') || s.includes('moz-extension://')) return true;
    return false;
  }

  function reportFieldError(payload) {
    try {
      if (sentCount >= MAX_ERRORS_PER_SESSION) return;
      if (typeof sb === 'undefined' || !sb) return;

      const msg = String(payload.message || '').trim().slice(0, 1200);
      const stack = String(payload.stack || '').trim().slice(0, 2500);
      if (shouldIgnoreNoise(msg, stack)) return;

      const sig = `${payload.error_type}|${msg.slice(0, 160)}|${payload.source || ''}|${payload.lineno || 0}`;
      if (sentSignatures.has(sig)) return;
      sentSignatures.add(sig);
      sentCount++;

      const verEl = document.querySelector('[data-app-version]');
      const appVer = (verEl ? verEl.textContent : '1.5.0') + ' (v58)';
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent.slice(0, 180) : '';
      const screenTxt = `${window.innerWidth}x${window.innerHeight}`;

      const row = {
        error_type: String(payload.error_type || 'js_error').slice(0, 40),
        message: msg || 'Unknown error',
        source: String(payload.source || '').slice(0, 300),
        lineno: Number(payload.lineno) || 0,
        colno: Number(payload.colno) || 0,
        stack: stack,
        role: (typeof editMode !== 'undefined' ? String(editMode) : 'unknown').slice(0, 40),
        org_id: (typeof getCurrentOrgId === 'function' ? String(getCurrentOrgId()) : '').slice(0, 80),
        app_version: appVer.slice(0, 60),
        lang: (typeof isEnUi === 'function' && isEnUi()) ? 'en' : 'he',
        device_info: `${screenTxt} | ${ua}`.slice(0, 240),
        page_url: String(window.location ? (window.location.pathname + window.location.hash) : '').slice(0, 240)
      };

      Promise.resolve(sb.from('app_errors').insert([row])).catch(() => {});
    } catch (_) {
      // Never disturb the user in the field
    }
  }

  window.addEventListener('error', (event) => {
    try {
      if (!event || !event.message) return;
      reportFieldError({
        error_type: 'js_error',
        message: event.message,
        source: event.filename || '',
        lineno: event.lineno || 0,
        colno: event.colno || 0,
        stack: (event.error && event.error.stack) ? String(event.error.stack) : ''
      });
    } catch (_) {}
  });

  window.addEventListener('unhandledrejection', (event) => {
    try {
      const reason = event ? event.reason : null;
      const msg = reason instanceof Error
        ? reason.message
        : (typeof reason === 'string' ? reason : (reason && reason.message ? String(reason.message) : 'Unhandled Promise Rejection'));
      const stack = reason instanceof Error && reason.stack ? String(reason.stack) : '';
      reportFieldError({
        error_type: 'unhandled_rejection',
        message: msg,
        source: '',
        lineno: 0,
        colno: 0,
        stack: stack
      });
    } catch (_) {}
  });
})();


// ==================== LAZY LOADER SHIM: SMART INTERACTIVE GUIDE & TOUR (mod-guide.js v50) ====================
let _modGuideLoaded = false;
async function ensureGuideModuleLoaded() {
  if (_modGuideLoaded && window.MultiOrderGuide) return true;
  await loadExternalScriptOnce('./mod-guide.js?v=multiorder-v58');
  _modGuideLoaded = Boolean(window.MultiOrderGuide);
  return _modGuideLoaded;
}

function openSmartGuideModal(initialTab = 'features') {
  ensureGuideModuleLoaded()
    .then(() => {
      if (window.MultiOrderGuide && window.MultiOrderGuide.openHub) {
        window.MultiOrderGuide.openHub(initialTab);
      }
    })
    .catch((err) => alert((err && err.message) || (isEnUi() ? 'Could not load guide module.' : 'שגיאה בטעינת המדריך.')));
}

function startSmartSpotlightTour() {
  ensureGuideModuleLoaded()
    .then(() => {
      if (window.MultiOrderGuide && window.MultiOrderGuide.startSpotlightTour) {
        window.MultiOrderGuide.startSpotlightTour();
      }
    })
    .catch((err) => alert((err && err.message) || (isEnUi() ? 'Could not load tour module.' : 'שגיאה בטעינת הסיור.')));
}

function dismissSmartGuidePromptBanner() {
  try { localStorage.setItem('mo_guide_prompt_dismissed_v1', '1'); } catch (e) {}
  const host = document.getElementById('smartGuidePromptHost');
  if (host) {
    host.classList.add('hidden');
    host.innerHTML = '';
  }
}

function renderSmartGuidePromptBanner() {
  const en = isEnUi();
  // Keep Menu button label localized cleanly
  const mLbl = document.getElementById('menuSmartGuideLabel');
  const mBadge = document.getElementById('menuSmartGuideBadge');
  if (mLbl) mLbl.textContent = en ? 'Features Guide & Live Tour' : 'מדריך פיצ׳רים וסיור מודרך';
  if (mBadge) mBadge.textContent = en ? '🎯 16 tools' : '🎯 16 כלים';
  if (typeof syncAppMenuAccordionSummaries === 'function') {
    syncAppMenuAccordionSummaries();
  }

  const host = document.getElementById('smartGuidePromptHost');
  if (!host) return;

  if (!isAuthenticatedSession) {
    host.classList.add('hidden');
    return;
  }

  let dismissed = false;
  try {
    dismissed = localStorage.getItem('mo_guide_prompt_dismissed_v1') === '1' || localStorage.getItem('mo_guide_tour_done_v1') === '1';
  } catch (e) {}

  // Never stack on top of the big sample/empty onboarding card — show only when that card is hidden
  const sampleHost = document.getElementById('sampleDataBannerHost');
  const sampleVisible = Boolean(sampleHost && !sampleHost.classList.contains('hidden') && sampleHost.innerHTML.trim());
  if (dismissed || sampleVisible) {
    host.classList.add('hidden');
    return;
  }

  host.classList.remove('hidden');
  host.innerHTML = `
    <div class="bg-white border border-teal-200 rounded-2xl px-3.5 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0 flex-1">
        <span class="text-base shrink-0">📖</span>
        <div class="text-[11px] sm:text-xs font-bold text-slate-800 leading-snug">
          ${en
            ? '<b>New to MultiOrder?</b> Take a 30-second live tour or browse all 16 tools.'
            : '<b>רוצה להכיר את כל הכלים?</b> הפעל סיור מודרך של 30 שניות או פתח את מדריך הפיצ׳רים.'}
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="startSmartSpotlightTour()" class="bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">
          🎯 ${en ? '30s Tour' : 'סיור 30 שנ׳'}
        </button>
        <button type="button" onclick="openSmartGuideModal('features')" class="bg-teal-50 hover:bg-teal-100 border border-teal-300 text-teal-900 text-[11px] font-extrabold px-2.5 py-1.5 rounded-xl transition">
          📚 ${en ? 'Guide' : 'מדריך'}
        </button>
        <button type="button" onclick="dismissSmartGuidePromptBanner()" title="${en ? 'Dismiss' : 'סגור'}" class="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 text-xs font-extrabold flex items-center justify-center transition">✕</button>
      </div>
    </div>
  `;
}


// ==================== COLLAPSED ACCORDION APP MENU HELPERS (v53) ====================
function handleAppMenuAccordionToggle(el) {
  if (!el || !el.open) return;
  const all = document.querySelectorAll('#appMenuModal details.mo-menu-acc');
  all.forEach((d) => {
    if (d !== el && d.open) d.open = false;
  });
}

function resetAppMenuAccordions() {
  document.querySelectorAll('#appMenuModal details.mo-menu-acc').forEach((d) => {
    d.open = false;
  });
  syncAppMenuAccordionSummaries();
}

function syncAppMenuAccordionSummaries() {
  const en = isEnUi();
  const isTeacher = (typeof editMode !== 'undefined' && editMode === 'teacher');

  const setTxt = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setTxt('menuAccToolsTitle', en ? 'Field Tools' : 'כלי עבודה');
  setTxt(
    'menuAccToolsSub',
    isTeacher
      ? (en ? 'Schedule, scanner & WhatsApp hub' : 'לו״ז קרוב, סריקת רשימה ומרכז וואטסאפ')
      : (en ? 'Route, schedule, supplies, scanner & WhatsApp' : 'מסלול, לו״ז, הצטיידות, סריקה, וואטסאפ')
  );

  // Aggregate live counter badge on collapsed Field Tools header
  const toolsBadge = document.getElementById('menuAccToolsBadge');
  if (toolsBadge) {
    const routeCnt = (!isTeacher && typeof dailyRoute !== 'undefined' && Array.isArray(dailyRoute.gardenIds)) ? dailyRoute.gardenIds.length : 0;
    const shopCnt = (!isTeacher && typeof shoppingItems !== 'undefined' && Array.isArray(shoppingItems))
      ? shoppingItems.filter((it) => it && it.status !== 'bought').length
      : 0;
    const todayIso = (typeof getTodayIsoDateKey === 'function') ? getTodayIsoDateKey() : new Date().toISOString().slice(0, 10);
    const schedCnt = (typeof upcomingSchedule !== 'undefined' && Array.isArray(upcomingSchedule))
      ? upcomingSchedule.filter((it) => it && !it.done && (!it.date || it.date >= todayIso)).length
      : 0;
    const total = routeCnt + shopCnt + schedCnt;
    if (total > 0) {
      toolsBadge.textContent = String(total);
      toolsBadge.classList.remove('hidden');
    } else {
      toolsBadge.classList.add('hidden');
    }
  }

  setTxt('menuAccBizTitle', en ? 'Business & Settings' : 'ניהול עסק והגדרות');
  setTxt('menuAccBizSub', en ? 'Plans, branding, sites, cloud, backup & PINs' : 'מנוי, מיתוג, מבנים, ענן, גיבוי וקודים');

  setTxt('menuAccHomeTitle', en ? 'Home Region & Alerts' : 'אזור בית והתראות');
  const regVal = (typeof homeRegion !== 'undefined' && homeRegion) ? homeRegion : '';
  setTxt(
    'menuAccHomeSub',
    regVal
      ? (en ? `Home: ${regVal} • Manager alerts` : `אזור בית: ${regVal} • התראות למנהל`)
      : (en ? 'Default region filter & manager alerts' : 'סינון ברירת מחדל והתראות למנהל')
  );

  setTxt('menuAccHelpTitle', en ? 'Guide, Feedback & Share' : 'מדריך, משוב ושיתוף');
  setTxt('menuAccHelpSub', en ? '16-tool guide, live tour, feedback & install' : 'הדרכת 16 פיצ׳רים, סיור, משוב והתקנה');
}
