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
  navigator.clipboard.writeText(box.textContent).then(() => {
    const btn = document.getElementById('waCopyLinkBtn');
    btn.innerHTML = '<span>✅</span><span>הועתק!</span>';
    setTimeout(() => { btn.innerHTML = '<span>📋</span><span>העתק קישור</span>'; }, 2200);
  });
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
  navigator.clipboard.writeText(box.textContent).then(() => {
    const btn = document.getElementById('waCopyAutoBtn');
    btn.textContent = '✅ הועתק!';
    setTimeout(() => { btn.textContent = '📋 העתק תבנית'; }, 2200);
  });
}

async function handleIncomingUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (!params || Array.from(params.keys()).length === 0) return;

  const ticketParam = params.get('ticket');
  const waTextParam = params.get('wa_text') || params.get('text');
  const isNewParam = params.get('new');
  const gardenParam = params.get('garden');
  const townParam = params.get('town');
  const regionParam = params.get('region');
  const titleParam = params.get('title');
  const priorityParam = params.get('priority');
  const autoSaveParam = params.get('autosave');

  // Clean URL immediately so reloads don't re-trigger
  try {
    window.history.replaceState({}, document.title, safeGetAppBaseUrl());
  } catch (e) {}

  if (ticketParam) {
    const found = tickets.find(t => String(t.id).toLowerCase() === String(ticketParam).trim().toLowerCase());
    if (found) {
      if (editMode !== 'teacher') {
        openWorkModal(found.id);
      }
    }
    return;
  }

  if (waTextParam) {
    const parsed = parseWhatsAppFaultMessage(waTextParam);
    if (parsed) {
      if (autoSaveParam === '1' && (parsed.garden || parsed.customGardenName)) {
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

// ==================== SAFETY, HEALTH & ROUTINE REPORT SCANNER V2 (VISUAL FRAMING + AUTO-TYPE + WHITELIST) ====================
let scannedReportItems = [];
let currentReportResultTab = 'maint';
let rsReviewConfirmed = false;
let rsLastDetectedDocInfo = null;
let rsHeaderContextText = '';
let rsExplicitFramedLines = new Set();
let rsInputSource = 'manual'; // 'manual' | 'ocr' | 'pdf'

// Visual Framing / Cropping Studio State
let rsCropSourceCanvas = null;      // High-res unrotated source image or rendered PDF page
let rsCropRotationDeg = 0;          // 0, 90, 180, 270
let rsCropBoxes = [];               // Array of normalized { x, y, w, h } in [0..1] on rotated display canvas
let rsCropDragStart = null;         // { x, y } in [0..1]
let rsCropDragCurrent = null;       // { x, y } in [0..1]
let rsCropPdfDoc = null;            // Active pdf.js document (for multi-page visual framing)
let rsCropPdfPageNum = 1;
let rsCropPdfNumPages = 0;
let rsCropPointerBound = false;

function resetRsReviewConfirmation() {
  rsReviewConfirmed = false;
  const cb = document.getElementById('rsReviewConfirmCheckbox');
  if (cb) cb.checked = false;
  updateRsReviewConfirmBoxStyle();
}

function updateRsReviewConfirmBoxStyle() {
  const box = document.getElementById('rsReviewConfirmBox');
  if (!box) return;
  if (rsReviewConfirmed) {
    box.className = 'flex items-start gap-2.5 bg-emerald-50 border-2 border-emerald-500 rounded-xl p-3 cursor-pointer select-none transition';
  } else {
    box.className = 'flex items-start gap-2.5 bg-amber-50 border-2 border-amber-400 rounded-xl p-3 cursor-pointer select-none transition';
  }
}

function onRsReviewConfirmChange() {
  const cb = document.getElementById('rsReviewConfirmCheckbox');
  rsReviewConfirmed = Boolean(cb && cb.checked);
  updateRsReviewConfirmBoxStyle();
  renderReportScannerResults();
}
const loadedExternalScripts = {};

function loadExternalScriptOnce(url) {
  if (loadedExternalScripts[url]) return loadedExternalScripts[url];
  loadedExternalScripts[url] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => reject(new Error('שגיאה בטעינת רכיב סריקה מהרשת'));
    document.head.appendChild(s);
  });
  return loadedExternalScripts[url];
}

function openReportScannerModal() {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('report_scanner', true)) return;
  const regions = getAllRegions();
  const regSel = document.getElementById('rsDefaultRegion');
  if (regSel) {
    regSel.innerHTML = `<option value="AUTO">זיהוי אוטומטי מהדוח</option>` +
      regions.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('');
    if (homeRegion && homeRegionOnly && regions.includes(homeRegion)) {
      regSel.value = homeRegion;
    }
  }
  const rsDet = document.getElementById('rsGuidelinesDetails');
  if (rsDet) rsDet.open = false;
  if (!(document.getElementById('rsRawTextarea')?.value || '').trim()) {
    rsInputSource = 'manual';
  }
  bindReportCropCanvasEvents();
  onRsDefaultRegionChange(false);
  reanalyzeReportText();
  document.getElementById('reportScannerModal').classList.remove('hidden');
}

function closeReportScannerModal() {
  document.getElementById('reportScannerModal').classList.add('hidden');
  flushPendingSyncIfIdle();
}

function onRsDefaultRegionChange(shouldReanalyze = true) {
  const regVal = document.getElementById('rsDefaultRegion')?.value || 'AUTO';
  const gSel = document.getElementById('rsDefaultGarden');
  if (!gSel) return;
  const prevGarden = gSel.value || 'AUTO';
  const list = (regVal === 'AUTO' ? gardensList : gardensList.filter(g => g.region === regVal))
    .slice()
    .sort((a, b) => {
      if (regVal === 'AUTO' && homeRegion) {
        const ah = a.region === homeRegion ? 1 : 0;
        const bh = b.region === homeRegion ? 1 : 0;
        if (ah !== bh) return bh - ah;
      }
      return gardenDisplayTitle(a).localeCompare(gardenDisplayTitle(b), 'he');
    });
  gSel.innerHTML = `<option value="AUTO">זיהוי אוטומטי מהדוח</option>` +
    list.map(g => `<option value="${escapeAttr(g.id)}">${escapeHtml(gardenNameWithAddressText(g))}${regVal === 'AUTO' && g.region ? ` (${escapeHtml(g.region)})` : ''}</option>`).join('');
  if (prevGarden !== 'AUTO' && list.some(g => g.id === prevGarden)) {
    gSel.value = prevGarden;
  }
  if (shouldReanalyze) reanalyzeReportText();
}

function onRsRawTextInput() {
  rsInputSource = 'manual';
  reanalyzeReportText();
}

function clearReportScannerText() {
  const ta = document.getElementById('rsRawTextarea');
  if (ta) ta.value = '';
  scannedReportItems = [];
  rsLastDetectedDocInfo = null;
  rsHeaderContextText = '';
  rsExplicitFramedLines = new Set();
  rsInputSource = 'manual';
  resetRsReviewConfirmation();
  document.getElementById('rsResultsWrapper')?.classList.add('hidden');
  document.getElementById('rsDetectedTypeBanner')?.classList.add('hidden');
}

async function pasteReportFromClipboard() {
  const ta = document.getElementById('rsRawTextarea');
  try {
    if (navigator.clipboard && navigator.clipboard.readText) {
      const txt = await navigator.clipboard.readText();
      if (txt && txt.trim()) {
        ta.value = txt.trim();
        rsExplicitFramedLines = new Set();
        rsInputSource = 'manual';
        reanalyzeReportText();
        return;
      }
    }
  } catch (e) {}
  if (ta) {
    ta.focus();
    ta.placeholder = 'הדבק כאן (לחיצה ארוכה -> הדבק) את טקסט הדוח...';
  }
}

function setReportScanProgress(visible, label = '', pct = 0) {
  const box = document.getElementById('rsProgressBox');
  const lbl = document.getElementById('rsProgressLabel');
  const pctEl = document.getElementById('rsProgressPct');
  const bar = document.getElementById('rsProgressBar');
  if (!box) return;
  if (!visible) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  if (lbl) lbl.textContent = label;
  if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
  if (bar) bar.style.width = `${Math.min(100, Math.max(5, Math.round(pct)))}%`;
}

// ==================== VISUAL FRAMING / CROPPING STUDIO ENGINE ====================
function getRotatedReportSourceCanvas() {
  if (!rsCropSourceCanvas) return null;
  const rot = ((rsCropRotationDeg % 360) + 360) % 360;
  if (rot === 0) return rsCropSourceCanvas;
  const srcW = rsCropSourceCanvas.width;
  const srcH = rsCropSourceCanvas.height;
  const out = document.createElement('canvas');
  if (rot === 90 || rot === 270) {
    out.width = srcH;
    out.height = srcW;
  } else {
    out.width = srcW;
    out.height = srcH;
  }
  const c = out.getContext('2d');
  c.translate(out.width / 2, out.height / 2);
  c.rotate((rot * Math.PI) / 180);
  c.drawImage(rsCropSourceCanvas, -srcW / 2, -srcH / 2);
  return out;
}

function renderReportCropCanvas() {
  const dispCanvas = document.getElementById('rsCropCanvas');
  if (!dispCanvas) return;
  const rotCanvas = getRotatedReportSourceCanvas();
  if (!rotCanvas) return;

  // Keep interactive display canvas crisp yet fast (~1100px max side)
  const MAX_DISP = 1100;
  let dw = rotCanvas.width;
  let dh = rotCanvas.height;
  if (dw > MAX_DISP || dh > MAX_DISP) {
    const scale = Math.min(MAX_DISP / dw, MAX_DISP / dh);
    dw = Math.max(100, Math.round(dw * scale));
    dh = Math.max(100, Math.round(dh * scale));
  }

  if (dispCanvas.width !== dw || dispCanvas.height !== dh) {
    dispCanvas.width = dw;
    dispCanvas.height = dh;
  }
  const ctx = dispCanvas.getContext('2d');
  ctx.clearRect(0, 0, dw, dh);
  ctx.drawImage(rotCanvas, 0, 0, dw, dh);

  const activeRect = (rsCropDragStart && rsCropDragCurrent) ? {
    x: Math.min(rsCropDragStart.x, rsCropDragCurrent.x),
    y: Math.min(rsCropDragStart.y, rsCropDragCurrent.y),
    w: Math.abs(rsCropDragCurrent.x - rsCropDragStart.x),
    h: Math.abs(rsCropDragCurrent.y - rsCropDragStart.y)
  } : null;

  const hasBoxes = rsCropBoxes.length > 0 || (activeRect && activeRect.w > 0.01 && activeRect.h > 0.01);
  if (hasBoxes) {
    // Dim outside area subtly so framed callouts pop clearly
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(0, 0, dw, dh);

    // Reveal original bright image inside every drawn box
    const revealList = [...rsCropBoxes];
    if (activeRect && activeRect.w > 0.01 && activeRect.h > 0.01) revealList.push(activeRect);
    revealList.forEach(b => {
      const rx = Math.round(b.x * dw);
      const ry = Math.round(b.y * dh);
      const rw = Math.round(b.w * dw);
      const rh = Math.round(b.h * dh);
      if (rw > 2 && rh > 2) {
        ctx.drawImage(rotCanvas,
          b.x * rotCanvas.width, b.y * rotCanvas.height, b.w * rotCanvas.width, b.h * rotCanvas.height,
          rx, ry, rw, rh
        );
      }
    });
    ctx.restore();
  }

  // Draw saved numbered frames
  rsCropBoxes.forEach((b, idx) => {
    const rx = Math.round(b.x * dw);
    const ry = Math.round(b.y * dh);
    const rw = Math.round(b.w * dw);
    const rh = Math.round(b.h * dh);

    ctx.save();
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = Math.max(3, Math.round(dw / 240));
    ctx.strokeRect(rx, ry, rw, rh);

    // Number pill at top-right of each frame
    const badgeH = Math.max(24, Math.round(dw / 34));
    const badgeW = Math.max(34, Math.round(badgeH * 1.45));
    const bx = Math.min(dw - badgeW - 2, Math.max(2, rx + rw - badgeW));
    const by = Math.max(2, ry - badgeH - 2 > 2 ? ry - badgeH - 2 : ry + 3);
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(bx, by, badgeW, badgeH);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${Math.round(badgeH * 0.64)}px Heebo, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`#${idx + 1}`, bx + badgeW / 2, by + badgeH / 2 + 1);
    ctx.restore();
  });

  // Draw live dragging rectangle
  if (activeRect && activeRect.w > 0.008 && activeRect.h > 0.008) {
    const rx = Math.round(activeRect.x * dw);
    const ry = Math.round(activeRect.y * dh);
    const rw = Math.round(activeRect.w * dw);
    const rh = Math.round(activeRect.h * dh);
    ctx.save();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(3, Math.round(dw / 240));
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
  }

  updateReportCropStudioControlsUi();
}

function updateReportCropStudioControlsUi() {
  const bar = document.getElementById('rsCropBoxesBar');
  const undoBtn = document.getElementById('rsCropUndoBtn');
  const clearBtn = document.getElementById('rsCropClearBtn');
  const runBtn = document.getElementById('rsRunCropOcrBtn');
  const n = rsCropBoxes.length;

  if (undoBtn) undoBtn.classList.toggle('hidden', n === 0);
  if (clearBtn) clearBtn.classList.toggle('hidden', n === 0);

  if (bar) {
    if (n === 0) {
      bar.innerHTML = `<span class="text-slate-400 font-semibold">עדיין לא סומנו מסגרות — גרור באצבע/עכבר סביב הקריאות, או לחץ לסריקת כל העמוד</span>`;
    } else {
      bar.innerHTML = rsCropBoxes.map((_, i) => `
        <span class="inline-flex items-center gap-1 bg-teal-600/90 text-white font-extrabold px-2 py-0.5 rounded-lg border border-teal-400">
          <span>מסגרת #${i + 1}</span>
          <button type="button" onclick="removeReportCropBox(${i})" class="hover:text-amber-300 font-extrabold px-0.5">✕</button>
        </span>
      `).join('');
    }
  }

  if (runBtn) {
    runBtn.textContent = n > 0
      ? (n === 1 ? '🔍 סרוק את המסגרת שסימנתי (1)' : `🔍 סרוק את ${n} המסגרות שסימנתי`)
      : '🔍 סרוק את כל העמוד';
  }

  const pageCtrl = document.getElementById('rsCropPageControls');
  const pageLbl = document.getElementById('rsCropPageLabel');
  const prevBtn = document.getElementById('rsCropPrevPageBtn');
  const nextBtn = document.getElementById('rsCropNextPageBtn');
  if (pageCtrl) {
    pageCtrl.classList.toggle('hidden', !(rsCropPdfDoc && rsCropPdfNumPages > 1));
    if (pageLbl) pageLbl.textContent = `עמוד ${rsCropPdfPageNum}/${rsCropPdfNumPages}`;
    if (prevBtn) prevBtn.disabled = rsCropPdfPageNum <= 1;
    if (nextBtn) nextBtn.disabled = rsCropPdfPageNum >= rsCropPdfNumPages;
  }
}

function getNormalizedCanvasPoint(evt) {
  const canvas = document.getElementById('rsCropCanvas');
  if (!canvas) return { x: 0, y: 0 };
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 0, y: 0 };
  const x = Math.max(0, Math.min(1, (evt.clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (evt.clientY - rect.top) / rect.height));
  return { x, y };
}

function bindReportCropCanvasEvents() {
  if (rsCropPointerBound) return;
  const canvas = document.getElementById('rsCropCanvas');
  if (!canvas) return;
  rsCropPointerBound = true;

  canvas.addEventListener('pointerdown', (e) => {
    if (!rsCropSourceCanvas) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    rsCropDragStart = getNormalizedCanvasPoint(e);
    rsCropDragCurrent = rsCropDragStart;
    renderReportCropCanvas();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!rsCropDragStart) return;
    e.preventDefault();
    rsCropDragCurrent = getNormalizedCanvasPoint(e);
    renderReportCropCanvas();
  });

  const finishDrag = (e) => {
    if (!rsCropDragStart) return;
    if (e && typeof e.clientX === 'number') {
      rsCropDragCurrent = getNormalizedCanvasPoint(e);
    }
    const start = rsCropDragStart;
    const end = rsCropDragCurrent || start;
    rsCropDragStart = null;
    rsCropDragCurrent = null;

    const w = Math.abs(end.x - start.x);
    const h = Math.abs(end.y - start.y);
    if (w >= 0.025 && h >= 0.018) {
      rsCropBoxes.push({
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        w,
        h
      });
    }
    renderReportCropCanvas();
  };

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
}

function openReportCropStudioWithCanvas(sourceCanvas, options = {}) {
  rsCropSourceCanvas = sourceCanvas;
  rsCropRotationDeg = 0;
  rsCropBoxes = [];
  rsCropDragStart = null;
  rsCropDragCurrent = null;
  if (!options.keepPdfDoc) {
    rsCropPdfDoc = null;
    rsCropPdfPageNum = 1;
    rsCropPdfNumPages = 0;
  }
  const box = document.getElementById('rsCropStudioBox');
  if (box) box.classList.remove('hidden');
  document.getElementById('rsPdfVisualCropNotice')?.classList.add('hidden');
  bindReportCropCanvasEvents();
  renderReportCropCanvas();
}

function closeReportCropStudio() {
  document.getElementById('rsCropStudioBox')?.classList.add('hidden');
}

function rotateReportCropImage() {
  if (!rsCropSourceCanvas) return;
  rsCropRotationDeg = (rsCropRotationDeg + 90) % 360;
  rsCropBoxes = [];
  renderReportCropCanvas();
}

function removeReportCropBox(idx) {
  if (idx < 0 || idx >= rsCropBoxes.length) return;
  rsCropBoxes.splice(idx, 1);
  renderReportCropCanvas();
}

function undoLastReportCropBox() {
  if (!rsCropBoxes.length) return;
  rsCropBoxes.pop();
  renderReportCropCanvas();
}

function clearReportCropBoxes() {
  rsCropBoxes = [];
  renderReportCropCanvas();
}

function selectFullPageCropBox() {
  if (!rsCropSourceCanvas) return;
  rsCropBoxes = [{ x: 0.01, y: 0.01, w: 0.98, h: 0.98 }];
  renderReportCropCanvas();
}

async function renderPdfPageToCropStudio(pageNum) {
  if (!rsCropPdfDoc) return;
  const safeNum = Math.max(1, Math.min(rsCropPdfNumPages, pageNum));
  setReportScanProgress(true, `📄 מעבד תצוגת עמוד ${safeNum} מתוך ${rsCropPdfNumPages}...`, 35);
  const page = await rsCropPdfDoc.getPage(safeNum);
  const viewport = page.getViewport({ scale: 2.2 });
  const offCanvas = document.createElement('canvas');
  offCanvas.width = Math.round(viewport.width);
  offCanvas.height = Math.round(viewport.height);
  const ctx = offCanvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, offCanvas.width, offCanvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  rsCropPdfPageNum = safeNum;
  setReportScanProgress(false);
  openReportCropStudioWithCanvas(offCanvas, { keepPdfDoc: true });
}

async function changeReportCropPdfPage(delta) {
  if (!rsCropPdfDoc) return;
  const next = rsCropPdfPageNum + delta;
  if (next < 1 || next > rsCropPdfNumPages) return;
  await renderPdfPageToCropStudio(next);
}

async function openLoadedPdfInVisualCropStudio() {
  if (!rsCropPdfDoc) return;
  await renderPdfPageToCropStudio(1);
}

// High-Contrast OCR Preprocessor (Upscale + White Margin + Grayscale + Percentile Stretch + Adaptive Otsu Threshold)
function buildPreprocessedOcrCanvas(rotCanvas, box, enhanceContrast = true) {
  const sx = Math.max(0, Math.floor(box.x * rotCanvas.width));
  const sy = Math.max(0, Math.floor(box.y * rotCanvas.height));
  const sw = Math.max(8, Math.min(rotCanvas.width - sx, Math.ceil(box.w * rotCanvas.width)));
  const sh = Math.max(8, Math.min(rotCanvas.height - sy, Math.ceil(box.h * rotCanvas.height)));

  // Upscale small crops so Hebrew letters are crisp for Tesseract (~1400px target width, capped at 2400px)
  let scale = 1;
  if (sw < 1100) scale = Math.min(2.6, 1400 / sw);
  if (sw * scale > 2400) scale = 2400 / sw;
  if (sh * scale > 2400) scale = Math.min(scale, 2400 / sh);

  const dw = Math.max(20, Math.round(sw * scale));
  const dh = Math.max(20, Math.round(sh * scale));
  const pad = 28; // White margin drastically improves Tesseract accuracy on edge characters

  const out = document.createElement('canvas');
  out.width = dw + pad * 2;
  out.height = dh + pad * 2;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(rotCanvas, sx, sy, sw, sh, pad, pad, dw, dh);

  if (enhanceContrast) {
    const imgData = ctx.getImageData(pad, pad, dw, dh);
    const data = imgData.data;
    const len = data.length;
    const hist = new Uint32Array(256);
    const gray = new Uint8Array(dw * dh);

    for (let i = 0, p = 0; i < len; i += 4, p++) {
      const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      gray[p] = g;
      hist[g]++;
    }

    // Percentile contrast stretch (2%..98%) to neutralize shadows and yellow lighting
    const totalPx = dw * dh;
    let lo = 0, hi = 255, acc = 0;
    const loTarget = totalPx * 0.02;
    const hiTarget = totalPx * 0.98;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= loTarget) { lo = v; break; }
    }
    acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= hiTarget) { hi = v; break; }
    }
    const span = Math.max(25, hi - lo);

    // Otsu threshold on stretched histogram for crisp B&W text
    const sHist = new Uint32Array(256);
    for (let p = 0; p < totalPx; p++) {
      const st = Math.max(0, Math.min(255, Math.round(((gray[p] - lo) * 255) / span)));
      gray[p] = st;
      sHist[st]++;
    }

    let sumAll = 0;
    for (let t = 0; t < 256; t++) sumAll += t * sHist[t];
    let sumB = 0, wB = 0, maxVar = -1, threshold = 155;
    for (let t = 0; t < 256; t++) {
      wB += sHist[t];
      if (wB === 0) continue;
      const wF = totalPx - wB;
      if (wF === 0) break;
      sumB += t * sHist[t];
      const mB = sumB / wB;
      const mF = (sumAll - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) {
        maxVar = between;
        threshold = t;
      }
    }
    // Keep slightly conservative threshold so thin Hebrew letters don't break
    const finalThr = Math.max(95, Math.min(205, Math.round(threshold * 0.95)));

    for (let i = 0, p = 0; i < len; i += 4, p++) {
      const g = gray[p];
      // Softened binarization: crisp black ink, pure white paper, slight anti-alias edge
      const val = g < finalThr - 18 ? 0 : (g > finalThr + 18 ? 255 : Math.round(((g - (finalThr - 18)) / 36) * 255));
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, pad, pad);
  }

  return out;
}

async function runOcrOnReportCropBoxes() {
  const rotCanvas = getRotatedReportSourceCanvas();
  if (!rotCanvas) return;

  const enhance = Boolean(document.getElementById('rsEnhanceContrastCheckbox')?.checked);
  const appendMode = Boolean(document.getElementById('rsAppendScanCheckbox')?.checked);
  const ta = document.getElementById('rsRawTextarea');
  const boxesToScan = rsCropBoxes.length > 0
    ? rsCropBoxes.slice()
    : [{ x: 0, y: 0, w: 1, h: 1 }];
  const userExplicitlyFramed = rsCropBoxes.length > 0;
  const isMultiFrame = rsCropBoxes.length >= 2;

  const runBtn = document.getElementById('rsRunCropOcrBtn');
  if (runBtn) runBtn.disabled = true;

  let worker = null;
  try {
    setReportScanProgress(true, '🔍 טוען מנוע זיהוי טקסט בעברית (OCR)...', 10);
    await loadExternalScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');

    let currentStepLabel = '🔍 מפענח טקסט...';
    let stepBasePct = 15;
    let stepSpanPct = 75;

    worker = await window.Tesseract.createWorker('heb+eng', 1, {
      logger: m => {
        if (m.status === 'recognizing text') {
          setReportScanProgress(true, currentStepLabel, stepBasePct + (m.progress || 0) * stepSpanPct);
        }
      }
    });

    // Silent header peek (top 24% of page) when user cropped specific boxes so report type & site name are STILL auto-detected!
    const needHeaderPeek = userExplicitlyFramed && boxesToScan.every(b => b.y > 0.14);
    const totalSteps = boxesToScan.length + (needHeaderPeek ? 1 : 0);
    const perStepSpan = 80 / Math.max(1, totalSteps);
    let stepIdx = 0;

    if (needHeaderPeek) {
      currentStepLabel = '🔍 מזהה סוג דוח ומוסד מכותרת המסמך...';
      stepBasePct = 15 + stepIdx * perStepSpan;
      stepSpanPct = perStepSpan;
      const hdrCanvas = buildPreprocessedOcrCanvas(rotCanvas, { x: 0, y: 0, w: 1, h: 0.25 }, enhance);
      const hdrRet = await worker.recognize(hdrCanvas);
      const hdrTxt = (hdrRet && hdrRet.data && hdrRet.data.text) ? hdrRet.data.text.trim() : '';
      if (hdrTxt) {
        rsHeaderContextText = appendMode && rsHeaderContextText ? `${rsHeaderContextText}\n${hdrTxt}` : hdrTxt;
      }
      stepIdx++;
    } else if (!appendMode) {
      rsHeaderContextText = '';
    }

    const extractedChunks = [];
    if (!appendMode) {
      rsExplicitFramedLines = new Set();
    }
    rsInputSource = 'ocr';

    for (let i = 0; i < boxesToScan.length; i++) {
      currentStepLabel = boxesToScan.length > 1
        ? `🔍 סורק מסגרת ${i + 1} מתוך ${boxesToScan.length}...`
        : (userExplicitlyFramed ? '🔍 סורק את האזור שמוסגר...' : '🔍 סורק את הדוח...');
      stepBasePct = 15 + stepIdx * perStepSpan;
      stepSpanPct = perStepSpan;

      const cropCanvas = buildPreprocessedOcrCanvas(rotCanvas, boxesToScan[i], enhance);
      const ret = await worker.recognize(cropCanvas);
      const rawChunk = (ret && ret.data && ret.data.text) ? ret.data.text.trim() : '';
      if (rawChunk) {
        if (isMultiFrame) {
          // Each user-drawn box represents an intentional framed issue (unless it contains multiple numbered items)
          const subLines = rawChunk.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          const hasMultipleNumbered = subLines.filter(l => /^(?:\d{1,2}[.)\-:]|[•●▪\-*])\s+/.test(l)).length >= 2;
          if (hasMultipleNumbered) {
            subLines.forEach(sl => {
              extractedChunks.push(sl);
              rsExplicitFramedLines.add(normalizeSearchText(sl.replace(/^(?:\d{1,2}[.)\-:]|[•●▪\-*])\s+/, '')));
            });
          } else {
            const joined = subLines.join(' ').replace(/\s{2,}/g, ' ').trim();
            if (joined) {
              extractedChunks.push(`${extractedChunks.length + 1}. ${joined}`);
              rsExplicitFramedLines.add(normalizeSearchText(joined));
            }
          }
        } else {
          extractedChunks.push(rawChunk);
        }
      }
      stepIdx++;
    }

    await worker.terminate();
    worker = null;
    setReportScanProgress(false);

    const finalExtracted = extractedChunks.join('\n').trim();
    if (!finalExtracted) {
      alert('לא זוהה טקסט ברור באזור שסומן. נסה למסגר אזור רחב יותר או לכבות/להדליק את "חידוד ניגודיות".');
      return;
    }

    if (ta) {
      ta.value = (appendMode && ta.value.trim())
        ? `${ta.value.trim()}\n${finalExtracted}`
        : finalExtracted;
    }
    // Keep studio open if multi-page PDF so user can flip to next page easily; collapse for single photo
    if (!rsCropPdfDoc || rsCropPdfNumPages <= 1) {
      closeReportCropStudio();
    }
    reanalyzeReportText();
  } catch (err) {
    if (worker) { try { await worker.terminate(); } catch (e) {} }
    setReportScanProgress(false);
    alert('שגיאה בסריקה: ' + (err.message || 'נסה שוב או הדבק טקסט ישירות'));
  } finally {
    if (runBtn) runBtn.disabled = false;
  }
}

function loadImageFileToCanvas(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('לא ניתן לקרוא את קובץ התמונה'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('קובץ התמונה אינו תקין'));
      img.onload = () => {
        const MAX_SRC = 2400;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > MAX_SRC || h > MAX_SRC) {
          const s = Math.min(MAX_SRC / w, MAX_SRC / h);
          w = Math.round(w * s);
          h = Math.round(h * s);
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(c);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleReportFileUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  event.target.value = '';

  const ta = document.getElementById('rsRawTextarea');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  try {
    if (isPdf) {
      setReportScanProgress(true, '📄 טוען קורא PDF...', 15);
      await loadExternalScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
      if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      rsCropPdfDoc = pdf;
      rsCropPdfNumPages = pdf.numPages;
      rsCropPdfPageNum = 1;

      let fullText = '';
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        setReportScanProgress(true, `📄 קורא עמוד ${pageNum} מתוך ${pdf.numPages}...`, (pageNum / pdf.numPages) * 85);
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        // Reconstruct lines by Y coordinate and sort RTL by X descending so Hebrew table columns stay in proper order
        const linesMap = new Map();
        textContent.items.forEach(item => {
          const str = String(item.str || '').trim();
          if (!str) return;
          const x = (item.transform && item.transform[4]) || 0;
          const y = Math.round((item.transform && item.transform[5]) || 0);
          const bucket = Math.round(y / 5) * 5;
          if (!linesMap.has(bucket)) linesMap.set(bucket, []);
          linesMap.get(bucket).push({ str, x });
        });
        const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
        const pageLines = sortedYs.map(y => {
          const rowItems = linesMap.get(y);
          const combinedCheck = rowItems.map(r => r.str).join(' ');
          const hasHe = /[\u0590-\u05FF]/.test(combinedCheck);
          // For Hebrew RTL lines, sort right-to-left (x descending)
          rowItems.sort((a, b) => hasHe ? (b.x - a.x) : (a.x - b.x));
          return rowItems.map(r => r.str).join(' ').replace(/\s{2,}/g, ' ').trim();
        }).filter(Boolean);
        fullText += pageLines.join('\n') + '\n\n';
      }

      setReportScanProgress(false);
      const meaningfulChars = (fullText.match(/[א-תA-Za-z]/g) || []).length;
      if (meaningfulChars < 20) {
        // Scanned image-only PDF: automatically render page 1 into Visual Framing Studio!
        await renderPdfPageToCropStudio(1);
        return;
      }

      // Text PDF extracted cleanly; also offer 1-click button to open Visual Framing Studio if user prefers framing
      rsHeaderContextText = '';
      rsExplicitFramedLines = new Set();
      rsInputSource = 'pdf';
      closeReportCropStudio();
      document.getElementById('rsPdfVisualCropNotice')?.classList.remove('hidden');
      if (ta) ta.value = fullText.trim();
      reanalyzeReportText();
    } else {
      // Image uploaded (Camera or Gallery): open directly in Interactive Visual Framing Studio!
      setReportScanProgress(true, '🖼️ טוען תמונה למסגור הקריאות...', 30);
      const imgCanvas = await loadImageFileToCanvas(file);
      setReportScanProgress(false);
      openReportCropStudioWithCanvas(imgCanvas, { keepPdfDoc: false });
    }
  } catch (err) {
    setReportScanProgress(false);
    alert('שגיאה בטעינת הקובץ: ' + (err.message || 'נסה להדביק את הטקסט ישירות'));
  }
}

// ==================== AUTO REPORT DOCUMENT TYPE DETECTOR (HEALTH / SAFETY / ROUTINE) ====================
function detectReportDocumentType(rawText, headerExtraText = '') {
  const combined = `${headerExtraText || ''}\n${rawText || ''}`;
  const headerSlice = `${headerExtraText || ''}\n${String(rawText || '').split(/\r?\n/).slice(0, 12).join('\n')}`.toLowerCase();
  const fullLower = combined.toLowerCase();

  const scoreRules = {
    health: [
      { w: 'משרד הבריאות', pts: 12 }, { w: 'לשכת הבריאות', pts: 12 }, { w: 'דוח תברואה', pts: 12 },
      { w: 'ביקורת תברואה', pts: 12 }, { w: 'דוח בריאות', pts: 12 }, { w: 'תברואן', pts: 10 },
      { w: 'מפקח בריאות', pts: 10 }, { w: 'תברואה', pts: 7 }, { w: 'היגיינה', pts: 6 },
      { w: 'קרטוני ביצים', pts: 8 }, { w: 'תבניות ביצים', pts: 8 }, { w: 'דגימות מזון', pts: 8 },
      { w: 'טמפרטורת מקרר', pts: 7 }, { w: 'טמפרטורת המקרר', pts: 7 }, { w: 'פג תוקף', pts: 6 },
      { w: 'תאריך תפוגה', pts: 6 }, { w: 'הפרדת בשר', pts: 7 }, { w: 'הזנת ילדים', pts: 6 },
      { w: 'משטח החתלה', pts: 5 }, { w: 'שטיפת ידיים', pts: 5 }, { w: 'חיטוי צעצועים', pts: 5 },
      { w: 'אחסון מזון', pts: 6 }, { w: 'רשת יתושים', pts: 4 }, { w: 'רשתות יתושים', pts: 4 },
      { w: 'אישור הדברה', pts: 5 }, { w: 'sanitation', pts: 8 }, { w: 'health department', pts: 10 }
    ],
    safety: [
      { w: 'דוח בטיחות', pts: 12 }, { w: 'מבדק בטיחות', pts: 12 }, { w: 'יועץ בטיחות', pts: 12 },
      { w: 'ממונה בטיחות', pts: 10 }, { w: 'מהנדס בטיחות', pts: 10 }, { w: 'חוזר מנכ"ל', pts: 10 },
      { w: 'חוזר מנכל', pts: 10 }, { w: 'ליקויי בטיחות', pts: 10 }, { w: 'מפגע בטיחות', pts: 8 },
      { w: 'בטיחות מוסדות חינוך', pts: 10 }, { w: 'מבדק שנתי', pts: 8 }, { w: 'אישור בטיחות', pts: 8 },
      { w: 'תקן 1498', pts: 8 }, { w: 'מגן אצבעות', pts: 7 }, { w: 'צביטת אצבעות', pts: 7 },
      { w: 'מגביל פתיחה', pts: 6 }, { w: 'משטח בטיחות', pts: 7 }, { w: 'משטח גומי', pts: 6 },
      { w: 'מתקן משחק', pts: 6 }, { w: 'מתקני משחק', pts: 6 }, { w: 'כיבוי אש', pts: 6 },
      { w: 'מטף', pts: 5 }, { w: 'גלאי עשן', pts: 6 }, { w: 'תאורת חירום', pts: 5 },
      { w: 'יציאת חירום', pts: 6 }, { w: 'קיבוע', pts: 5 }, { w: 'עיגון', pts: 5 },
      { w: 'בורג בולט', pts: 6 }, { w: 'פינה חדה', pts: 6 }, { w: 'בטיחות', pts: 4 },
      { w: 'safety inspection', pts: 10 }, { w: 'safety hazard', pts: 8 }
    ],
    routine: [
      { w: 'דוח ליקויים שוטף', pts: 12 }, { w: 'ליקויים שוטף', pts: 10 }, { w: 'סיור תחזוקה', pts: 10 },
      { w: 'רשימת תקלות', pts: 10 }, { w: 'תקלות שוטפות', pts: 10 }, { w: 'אחזקה שוטפת', pts: 10 },
      { w: 'דוח תחזוקה', pts: 9 }, { w: 'ליקויי תחזוקה', pts: 9 }, { w: 'בקשת תחזוקה', pts: 8 },
      { w: 'רשימת עבודה', pts: 7 }, { w: 'דוח ליקויים', pts: 7 }, { w: 'סיור שטח', pts: 7 }
    ]
  };

  const scores = { health: 0, safety: 0, routine: 0 };
  const matchedSignals = { health: [], safety: [], routine: [] };

  ['health', 'safety', 'routine'].forEach(type => {
    scoreRules[type].forEach(rule => {
      const inFull = fullLower.includes(rule.w);
      if (!inFull) return;
      const inHeader = headerSlice.includes(rule.w);
      scores[type] += rule.pts * (inHeader ? 1.5 : 1);
      matchedSignals[type].push(rule.w);
    });
  });

  const defaultGardenSelected = (document.getElementById('rsDefaultGarden')?.value || 'AUTO') !== 'AUTO';
  const isManualPaste = rsInputSource === 'manual';

  let detected = 'routine';
  if (scores.health >= 12 && scores.health >= scores.safety && scores.health >= scores.routine) {
    detected = 'health';
  } else if (scores.safety >= 12 && scores.safety > scores.health && scores.safety >= scores.routine) {
    detected = 'safety';
  } else if (isManualPaste && (defaultGardenSelected || (scores.health < 12 && scores.safety < 12))) {
    detected = 'bulk_list';
  } else if (scores.health >= 7 && scores.health >= scores.safety && scores.health >= scores.routine) {
    detected = 'health';
  } else if (scores.safety >= 7 && scores.safety > scores.health && scores.safety >= scores.routine) {
    detected = 'safety';
  } else {
    detected = 'routine';
  }

  const metaMap = {
    bulk_list: {
      type: 'bulk_list',
      icon: '📋',
      label: 'רשימת קריאות בהעתק-הדבק',
      sourceLabel: 'קליטת רשימת קריאות',
      badgeCls: 'bg-teal-50 border-teal-400 text-teal-950',
      pillCls: 'bg-teal-700 text-white',
      desc: 'כל שורה נקלטת כקריאה נפרדת בלי לאחד שורות ובלי סינון יתר (מושלם להעתק-הדבק לגן)'
    },
    health: {
      type: 'health',
      icon: '🏥',
      label: 'דוח בריאות / תברואה',
      sourceLabel: 'דוח בריאות / תברואה',
      badgeCls: 'bg-emerald-50 border-emerald-400 text-emerald-950',
      pillCls: 'bg-emerald-700 text-white',
      desc: 'מסנן אוטומטית פריטי תפעול/מזון/ניקיון ומשאיר רק ליקויי תחזוקה ומבנה'
    },
    safety: {
      type: 'safety',
      icon: '🛡️',
      label: 'דוח בטיחות',
      sourceLabel: 'דוח בטיחות',
      badgeCls: 'bg-rose-50 border-rose-400 text-rose-950',
      pillCls: 'bg-rose-700 text-white',
      desc: 'מסנן נהלים ומסמכי צוות, ומדרג ליקויי בטיחות פיזיים בעדיפות גבוהה/דחופה'
    },
    routine: {
      type: 'routine',
      icon: '🛠️',
      label: 'דוח ליקויים שוטף',
      sourceLabel: 'דוח ליקויים שוטף',
      badgeCls: 'bg-sky-50 border-sky-400 text-sky-950',
      pillCls: 'bg-sky-700 text-white',
      desc: 'מסנן כותרות, סעיפים תקינים ורעש סריקה ומכין רשימת קריאות שוטפות'
    }
  };

  return {
    ...metaMap[detected],
    scores,
    signals: (matchedSignals[detected] || []).slice(0, 3)
  };
}

function setRsReportTypeQuick(typeVal) {
  const sel = document.getElementById('rsReportType');
  if (sel) sel.value = typeVal;
  reanalyzeReportText();
}

function renderDetectedReportTypeBanner(effectiveInfo, userPref) {
  const box = document.getElementById('rsDetectedTypeBanner');
  if (!box) return;
  if (!effectiveInfo) {
    box.classList.add('hidden');
    return;
  }
  const isAuto = userPref === 'auto';
  const sigTxt = (isAuto && effectiveInfo.signals && effectiveInfo.signals.length)
    ? ` (מילות זיהוי: ${effectiveInfo.signals.join(', ')})`
    : '';
  box.className = `rounded-2xl p-3 border-2 flex flex-wrap items-center justify-between gap-2 ${effectiveInfo.badgeCls}`;
  box.innerHTML = `
    <div class="min-w-0 space-y-0.5">
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${effectiveInfo.pillCls}">${effectiveInfo.icon} ${isAuto ? 'זוהה אוטומטית:' : 'נבחר:'} ${escapeHtml(effectiveInfo.label)}</span>
        <span class="text-[10.5px] font-bold opacity-80">${escapeHtml(sigTxt)}</span>
      </div>
      <div class="text-[11px] font-semibold opacity-90">${escapeHtml(effectiveInfo.desc)}</div>
    </div>
    <div class="flex items-center gap-1 shrink-0 flex-wrap">
      <button type="button" onclick="setRsReportTypeQuick('bulk_list')" class="px-2 py-1 rounded-lg text-[10.5px] font-extrabold border transition ${effectiveInfo.type === 'bulk_list' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white/80 hover:bg-white text-slate-700 border-slate-300'}">📋 כל שורה קריאה</button>
      <button type="button" onclick="setRsReportTypeQuick('health')" class="px-2 py-1 rounded-lg text-[10.5px] font-extrabold border transition ${effectiveInfo.type === 'health' ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white/80 hover:bg-white text-slate-700 border-slate-300'}">🏥 בריאות</button>
      <button type="button" onclick="setRsReportTypeQuick('safety')" class="px-2 py-1 rounded-lg text-[10.5px] font-extrabold border transition ${effectiveInfo.type === 'safety' ? 'bg-rose-700 text-white border-rose-700' : 'bg-white/80 hover:bg-white text-slate-700 border-slate-300'}">🛡️ בטיחות</button>
      <button type="button" onclick="setRsReportTypeQuick('routine')" class="px-2 py-1 rounded-lg text-[10.5px] font-extrabold border transition ${effectiveInfo.type === 'routine' ? 'bg-sky-700 text-white border-sky-700' : 'bg-white/80 hover:bg-white text-slate-700 border-slate-300'}">🛠️ שוטף</button>
    </div>
  `;
  box.classList.remove('hidden');
}

function detectKindergartenContextInLine(lineText) {
  const clean = String(lineText || '').trim();
  if (!clean) return null;

  const allTowns = getTownsForRegion('ALL').filter(t => t && t !== 'כללי' && t !== 'ללא יישוב');
  const sortedTowns = [...allTowns].sort((a, b) => b.length - a.length);
  let matchedTown = '';
  for (const town of sortedTowns) {
    if (clean.includes(town)) {
      matchedTown = town;
      break;
    }
  }

  let bestGarden = null;
  let bestScore = 0;

  for (const g of gardensList) {
    let score = 0;
    const fullDisplay = gardenDisplayTitle(g);
    const baseName = stripTownSuffix(g.name, g.town);
    const bareName = baseName.replace(/^(גן|מעון)\s+/g, '').trim();

    if (fullDisplay && clean.includes(fullDisplay)) {
      score += 100;
    } else if (baseName && baseName.length >= 3 && clean.includes(baseName)) {
      score += 75;
    } else if (bareName && bareName.length >= 2) {
      const patterns = [`גן ${bareName}`, `בגן ${bareName}`, `לגן ${bareName}`, `מגן ${bareName}`, `מעון ${bareName}`, `במעון ${bareName}`];
      if (patterns.some(p => clean.includes(p))) {
        score += 65;
      } else if (matchedTown && g.town === matchedTown && clean.includes(bareName)) {
        score += 55;
      }
    }
    if (score > 0 && matchedTown && g.town === matchedTown) score += 30;
    if (score > bestScore) {
      bestScore = score;
      bestGarden = g;
    }
  }

  if (bestGarden) {
    return {
      gardenId: bestGarden.id,
      gardenLabel: gardenDisplayTitle(bestGarden),
      town: bestGarden.town,
      region: bestGarden.region
    };
  }
  if (matchedTown) {
    return {
      gardenId: '',
      gardenLabel: '',
      town: matchedTown,
      region: inferRegionFromTown(matchedTown)
    };
  }
  return null;
}

// ==================== ANTI-NOISE, HEADER & COMPLIANCE FILTERS ====================
function isOcrNoiseLine(line, isManualList = false) {
  const s = String(line || '').trim();
  if (s.length < (isManualList ? 2 : 4)) return true;
  // Pure dates, phones, emails, URLs, page numbers, numeric codes, WhatsApp day dividers
  if (/^[\d\s\/\-.:,|#()]+$/.test(s)) return true;
  if (/^(?:עמוד|דף|page)\s*\d+(?:\s*(?:מתוך|\/)\s*\d+)?$/i.test(s)) return true;
  if (/^(?:היום|אתמול|שלשום|today|yesterday)$/i.test(s)) return true;
  if (/^https?:\/\/|www\.|@/.test(s) && s.split(/\s+/).length <= 3) return true;
  if (/^(?:0\d{1,2}[-\s]?\d{7}|(?:\+972|972)[-\s]?\d{8,9})$/.test(s.replace(/[^\d+\-\s]/g, '').trim()) && s.length < 22) return true;

  const nonSpace = s.replace(/\s+/g, '');
  const letters = (s.match(/[א-תA-Za-z]/g) || []).length;
  const badSymbols = (s.match(/[|~^\\{}<>@#$%*_+=`\[\]]/g) || []).length;
  if (isManualList) {
    if (letters < 2) return true;
    const realWordsManual = (s.match(/[א-ת]{2,}|[A-Za-z]{2,}/g) || []);
    if (realWordsManual.length < 1) return true;
    return false;
  }
  if (letters < 4) return true;
  if (nonSpace.length > 0 && (letters / nonSpace.length) < 0.5) return true;
  if (nonSpace.length > 0 && (badSymbols / nonSpace.length) > 0.16) return true;

  // Real words of length >= 2 (rejects isolated OCR border fragments like "א ב ג ד")
  const realWords = (s.match(/[א-ת]{2,}|[A-Za-z]{2,}/g) || []);
  if (realWords.length < 2) return true;

  // Reject lines where >65% of tokens are 1-char OCR artifacts
  const tokens = s.split(/\s+/).filter(Boolean);
  const singleCharTokens = tokens.filter(t => t.length === 1 && !/^\d$/.test(t)).length;
  if (tokens.length >= 3 && (singleCharTokens / tokens.length) > 0.55) return true;

  return false;
}

function isMetadataOrHeaderLine(line) {
  const s = String(line || '').trim();
  if (!s) return true;

  const metaPrefixes = [
    /^(?:תאריך|תאריך ביקורת|תאריך בדיקה|שעת ביקורת|שעה|שם המפקח|שם הבודק|שם המבקר|יועץ בטיחות|ממונה בטיחות|תברואן|חתימה|חתימת|חותמת|הנדון|העתקים|לכבוד|מאת|בברכה|בכבוד רב|סה"כ|סה״כ|סימוכין|מס['"׳]?\s*דוח|סמל מוסד|מספר מוסד|טלפון|נייד|פקס|דוא"ל|מייל|כתובת|יישוב|עיר|בעלות|עמותת|עיריית|מועצה|מנהלת הגן|מנהל\/ת|גננת|מספר ילדים|גילאי|נבדק ע["״']י)\s*[:\-–]/i,
    /^(?:דוח ביקורת|מבדק בטיחות|ביקורת תברואה|משרד הבריאות|לשכת הבריאות|משרד החינוך|דוח ליקויים|סיכום ביקורת|סיור תחזוקה|רשימת תקלות|רשימת ליקויים)(?:\s|$|[:\-–])/i,
    /^(?:מס['"׳]?\s*סידורי|סעיף|נושא הבדיקה|תיאור הליקוי|תיאור|ממצאים|הערות|סטטוס|רמת סיכון|דחיפות|אחראי ביצוע|מועד ביצוע|טופל|תקין\/לא תקין)(?:\s*[|,:\-–]\s*|$)/i
  ];
  if (metaPrefixes.some(rx => rx.test(s))) {
    // Only skip if it does NOT contain a real defect description after a colon
    const hasDefectSignal = /(?:שבור|נוזל|נזילה|תקול|מקולקל|חסר|רופף|קרוע|סתום|חלודה|עובש|רטיבות|קילוף|לתקן|להחליף|להתקין|לקבע|לעגן|מגן אצבעות|בורג בולט|פינה חדה)/.test(s);
    if (!hasDefectSignal || s.length <= 55) return true;
  }

  // Table header row packed with multiple column labels
  const tableHeaderHits = ['סעיף', 'תיאור', 'ליקוי', 'ממצא', 'סטטוס', 'הערות', 'דחיפות', 'אחראי', 'תאריך', 'ביצוע', 'סיכון', 'מיקום']
    .filter(w => s.includes(w)).length;
  if (tableHeaderHits >= 3 && s.length < 75) return true;

  // Pure greeting / chat filler lines (e.g. "שלום מיכאל תודה רבה")
  if (/^(?:שלום|היי|בוקר טוב|צהריים טובים|ערב טוב|תודה|תודה רבה|בבקשה|אשמח לטיפול|לידיעתך|מצורף|מצ"ב|מצ״ב)/.test(s) &&
      !/(?:ברז|דלת|חלון|שקע|מזגן|שער|נזילה|שבור|תקול|לתקן|להחליף|להתקין|חשמל|תאורה|מנעול|עובש|רטיבות)/.test(s)) {
    return true;
  }

  return false;
}

function isCompliantOkLine(line) {
  const s = String(line || '').trim();
  const lower = s.toLowerCase();
  // Explicitly NOT compliant if negated!
  if (/(?:לא תקין|אינו תקין|אינה תקינה|אינם תקינים|בלתי תקין|לא בוצע|טרם בוצע|טרם טופל|לא טופל|חסר|נדרש לתקן|יש לתקן|שבור|נוזל|תקול|מקולקל)/.test(lower)) {
    return false;
  }
  const okPatterns = [
    /(?:^|[\s\-–:|,])(?:תקין|תקינה|תקינים|נמצא תקין|נמצאה תקינה|נמצאו תקינים|עומד בתקן|עומדת בתקן|אין ליקויים|ללא ליקויים|לא נמצאו ליקויים|לא אותרו ליקויים|בוצע|בוצעה|טופל|טופלה|לא רלוונטי|אינו רלוונטי|ל\.ר\.|קיים ותקין|נמצא במקום|תקין ובמקום)(?:$|[\s.,\-–:|✓✔vV])/,
    /\b(?:ok|pass|passed|n\/a|compliant|no defects?)\b/i
  ];
  return okPatterns.some(rx => rx.test(lower));
}

function splitReportIntoCandidateItems(rawText, effectiveDocType = 'routine') {
  const isManualList = effectiveDocType === 'bulk_list' || rsInputSource === 'manual';

  // Clean invisible BiDi/RTL markers and split inline bullets (• / ● / ▪) into separate lines
  const normalizedRaw = String(rawText || '')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+[•●▪🔹🔸]\s+/g, '\n• ');

  const rawLines = normalizedRaw
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  // Determine document-level context from default garden or header peek first
  let activeCtx = null;
  const defGardenId = document.getElementById('rsDefaultGarden')?.value || 'AUTO';
  const defRegion = document.getElementById('rsDefaultRegion')?.value || 'AUTO';

  if (defGardenId !== 'AUTO') {
    const g = gardensList.find(x => x.id === defGardenId);
    if (g) {
      activeCtx = { gardenId: g.id, gardenLabel: gardenDisplayTitle(g), town: g.town, region: g.region };
    }
  } else {
    if (rsHeaderContextText) {
      const hdrCtx = detectKindergartenContextInLine(rsHeaderContextText);
      if (hdrCtx) activeCtx = hdrCtx;
    }
    if (!activeCtx && defRegion !== 'AUTO') {
      activeCtx = { gardenId: '', gardenLabel: '', town: '', region: defRegion };
    }
  }

  const items = [];
  let currentBuffer = '';
  let currentBufferCtx = activeCtx;
  let currentBufferWasFramed = false;

  const numberedStartRegex = /^(?:\(?\d{1,2}\)?[.)\-:\s]+|[א-ת][.)\-]\s+|[•●▪◦⁃\-*–—+🔹🔸▪️▫️✅❌❗⚠️📌👉🔴🟠🟢🛠️]+\s*)/u;
  const waDesktopPrefixRx = /^\[?\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:,\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4})?\]?\s*[-–]?\s*([^:]{1,40}):\s*(.*)$/;
  const waDateFirstPrefixRx = /^\[?\d{1,2}[./-]\d{1,2}[./-]\d{2,4},?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\]?\s*[-–]?\s*([^:]{1,40}):\s*(.*)$/;
  const defectGuardWords = ['נזילה', 'ברז', 'שבור', 'מנעול', 'דלת', 'חלון', 'חשמל', 'שקע', 'מזגן', 'שער', 'קילוף', 'עובש', 'ביצים', 'מזון', 'תקול', 'חסר', 'רופף', 'לתקן', 'להחליף', 'להתקין', 'מגן אצבעות', 'מפוח', 'גיזום', 'נורה', 'מנורה', 'כיור', 'אסלה', 'ניאגרה', 'שירותים', 'תלייה', 'לתלות', 'לצבוע', 'צבע', 'סתימה'];

  const minLen = isManualList ? 2 : 4;

  const flushBuffer = () => {
    const txt = currentBuffer.trim();
    if (txt.length >= minLen) {
      items.push({ text: txt, ctx: currentBufferCtx, fromCropBox: currentBufferWasFramed });
    }
    currentBuffer = '';
    currentBufferWasFramed = false;
  };

  for (let rawLine of rawLines) {
    // Strip WhatsApp Web/Desktop copy-paste timestamp + sender prefix, while harvesting any site name in sender!
    const waMatch = rawLine.match(waDesktopPrefixRx) || rawLine.match(waDateFirstPrefixRx);
    if (waMatch) {
      const senderHint = (waMatch[1] || '').trim();
      const bodyPart = (waMatch[2] || '').trim();
      if (senderHint && defGardenId === 'AUTO') {
        const senderCtx = detectKindergartenContextInLine(senderHint);
        if (senderCtx) activeCtx = senderCtx;
      }
      rawLine = bodyPart;
      if (!rawLine) continue;
    }

    if (rawLine.length < minLen) continue;

    // Detect site/kindergarten headers anywhere in the document (unless user explicitly locked a default garden)
    const detectedCtx = detectKindergartenContextInLine(rawLine);
    const hasNumOrBullet = numberedStartRegex.test(rawLine);
    const strippedLine = rawLine.replace(numberedStartRegex, '').trim();
    const isPureHeader = detectedCtx && rawLine.length <= 54 && !hasNumOrBullet &&
      !defectGuardWords.some(w => rawLine.includes(w)) &&
      strippedLine.split(/\s+/).length <= 6;

    if (isPureHeader) {
      flushBuffer();
      if (defGardenId === 'AUTO' || detectedCtx.gardenId) {
        activeCtx = detectedCtx;
        currentBufferCtx = activeCtx;
      }
      continue;
    }

    if (detectedCtx && defGardenId === 'AUTO') {
      activeCtx = detectedCtx;
    }

    const lineCtxToUse = (detectedCtx && detectedCtx.gardenId) ? detectedCtx : activeCtx;
    const isFramedLine = rsExplicitFramedLines.has(normalizeSearchText(strippedLine)) || rsExplicitFramedLines.has(normalizeSearchText(rawLine));

    // In pasted list / manual mode: EVERY non-empty line is its own separate ticket (NEVER glue two lines together!)
    if (isManualList) {
      flushBuffer();
      const candidateTxt = strippedLine || rawLine;
      if (candidateTxt.length >= minLen) {
        items.push({ text: candidateTxt, ctx: lineCtxToUse, fromCropBox: isFramedLine });
      }
      continue;
    }

    // OCR / PDF report mode: don't merge noise/metadata lines into a previous defect
    if (isOcrNoiseLine(strippedLine, false) || isMetadataOrHeaderLine(strippedLine)) {
      flushBuffer();
      items.push({ text: strippedLine || rawLine, ctx: lineCtxToUse, fromCropBox: isFramedLine });
      continue;
    }

    if (hasNumOrBullet || isFramedLine) {
      flushBuffer();
      currentBuffer = strippedLine || rawLine;
      currentBufferCtx = lineCtxToUse;
      currentBufferWasFramed = isFramedLine;
    } else if (currentBuffer && currentBuffer.length < 120 && !/[.!?]$/.test(currentBuffer) && !isCompliantOkLine(rawLine)) {
      // Continuation of wrapped OCR/PDF sentence
      currentBuffer += ' ' + rawLine;
    } else {
      flushBuffer();
      currentBuffer = rawLine;
      currentBufferCtx = lineCtxToUse;
      currentBufferWasFramed = isFramedLine;
    }
  }

  flushBuffer();
  return items.filter(it => it.text.length >= minLen);
}

function classifyReportFinding(itemText, inheritedCtx, effectiveDocType = 'routine', fromCropBox = false) {
  const clean = String(itemText || '').trim();
  const lower = clean.toLowerCase();
  const scCfg = (window.TenantEngine && window.TenantEngine.getScannerConfig)
    ? window.TenantEngine.getScannerConfig()
    : { enableSanitationFilter: true, sourceDefault: 'דוח בדיקה' };

  const isBulkPasteList = effectiveDocType === 'bulk_list';

  // 0. Universal Anti-Noise / Metadata / Compliant-OK Rejections
  if (isOcrNoiseLine(clean, isBulkPasteList)) {
    return { isMaintenance: false, excludeReason: isBulkPasteList ? 'שורה ריקה / תאריך / מספר טלפון' : 'רעש סריקה / ג׳יבריש OCR', rawText: clean };
  }
  if (isMetadataOrHeaderLine(clean) && !fromCropBox) {
    return { isMaintenance: false, excludeReason: 'כותרת מסמך / פתיח / הודעת ברכה', rawText: clean };
  }
  if (!isBulkPasteList && isCompliantOkLine(clean)) {
    return { isMaintenance: false, excludeReason: 'סעיף תקין / בוצע / ללא ליקוי', rawText: clean };
  }

  if (!scCfg.enableSanitationFilter || isBulkPasteList) {
    // Non-maintenance industries
    const lineCtx = detectKindergartenContextInLine(clean) || inheritedCtx || {};
    const defaultGardenId = document.getElementById('rsDefaultGarden')?.value || 'AUTO';
    const defaultRegion = document.getElementById('rsDefaultRegion')?.value || 'AUTO';
    let finalGarden = lineCtx.gardenId ? gardensList.find(g => g.id === lineCtx.gardenId) : null;
    if (!finalGarden && defaultGardenId !== 'AUTO') {
      finalGarden = gardensList.find(g => g.id === defaultGardenId) || null;
    }
    const finalTown = (finalGarden && finalGarden.town) || lineCtx.town || '';
    const finalRegion = (finalGarden && finalGarden.region)
      || lineCtx.region
      || (defaultRegion !== 'AUTO' ? defaultRegion : (finalTown ? inferRegionFromTown(finalTown) : (regionsList[0] || getDefaultRegionName())));

    const category = (window.TenantEngine && window.TenantEngine.guessCategory)
      ? window.TenantEngine.guessCategory(clean)
      : (getActiveTemplateCategories()[0] || 'כללי');

    let priority = 'רגילה';
    if (['דחוף', 'דחופה', 'בהול', 'מיידי', 'אקספרס', 'סכנה', 'קצר', 'הצפה', 'אין מים', 'אין חשמל', 'לא ננעל', 'מגן אצבעות', 'כבל חשוף'].some(w => lower.includes(w))) {
      priority = 'דחופה';
    } else if (['גבוהה', 'חשוב', 'שביר', 'בהקדם', 'תיאום', 'נזילה', 'סתימה', 'שער', 'מנעול'].some(w => lower.includes(w))) {
      priority = 'גבוהה';
    }

    let cleanTitle = clean;
    if (finalGarden && defaultGardenId === 'AUTO') {
      const disp = gardenDisplayTitle(finalGarden);
      const base = stripTownSuffix(finalGarden.name, finalGarden.town);
      [disp, base, finalGarden.town].forEach(tok => {
        if (tok && tok.length >= 2) cleanTitle = cleanTitle.split(tok).join(' ');
      });
    }
    cleanTitle = cleanTitle.replace(/^[,\-–:|•\s]+|[,\-–:|•\s]+$/g, '').replace(/\s{2,}/g, ' ').trim();
    if (!cleanTitle || cleanTitle.length < 2) cleanTitle = clean;
    if (cleanTitle.length > 95) cleanTitle = cleanTitle.slice(0, 92) + '...';

    return {
      id: makeId('rsi'),
      selected: true,
      isMaintenance: true,
      rawText: clean,
      title: cleanTitle,
      category,
      priority,
      region: finalRegion,
      town: finalTown || 'כללי',
      gardenId: finalGarden ? finalGarden.id : '',
      gardenLabel: finalGarden ? gardenDisplayTitle(finalGarden) : '',
      assignedTo: getRegionalAssignee(finalRegion),
      sourceLabel: isBulkPasteList ? 'קליטת רשימת קריאות' : (scCfg.sourceDefault || moLbl('tasks', 'רשימת משימות')),
      docType: effectiveDocType
    };
  }

  // ==================== MAINTENANCE MODE: STRICT WHITELIST + DOMAIN FILTERS ====================
  const nonMaintenanceRules = [
    {
      reason: 'תפעול בריאות / תברואה (ביצים ואחסון)',
      words: ['קרטוני ביצים', 'קרטון ביצים', 'תבניות ביצים', 'תבנית ביצים', 'ביצים לא חתומות', 'ביצים במקרר', 'קליפות ביצים', 'אחסון ביצים']
    },
    {
      reason: 'ניהול מטבח ומזון (תוקף / סימון / הפרדה)',
      words: ['תאריך תפוגה', 'פג תוקף', 'פגי תוקף', 'סימון תאריך פתיחה', 'תאריך פתיחה', 'הפרדת בשר', 'בשר וחלב', 'דגימות מזון', 'שמירת דגימות', 'שטיפת פירות', 'שטיפת ירקות', 'מזון על הרצפה', 'אחסון מזון', 'הגשת מזון', 'הזנת ילדים', 'קייטרינג', 'מדחום במקרר', 'רישום טמפרטורה', 'טמפרטורת המקרר', 'טמפרטורת מקרר', 'אריזות פתוחות', 'מזון פתוח', 'כלים חד פעמיים', 'שטיפת ידיים']
    },
    {
      reason: 'ניקיון שוטף וציוד מתכלה של הצוות',
      words: ['סמרטוט', 'מטליות', 'סקוץ', 'ספוג כלים', 'מגבות נייר', 'נייר ניגוב', 'סבון נוזלי', 'אלכוג\'ל', 'נוזל חיטוי', 'ריקון פחים', 'פח אשפה פתוח', 'שקיות אשפה', 'ניקיון שוטף', 'ניקוי מקרר', 'ניקוי מיקרוגל', 'ניקוי תנור', 'חיטוי צעצועים', 'צעצועים בלויים', 'מצעים', 'מגבות אישיות', 'סדינים', 'מוצצים', 'בקבוקי תינוקות', 'נייר טואלט', 'אבק על']
    },
    {
      reason: 'נהלי בטיחות / מסמכים / הדרכת צוות',
      words: ['חומרי ניקוי בהישג יד', 'חומרי ניקוי מתחת לכיור', 'השארת חומרי ניקוי', 'תיק עזרה ראשונה', 'תרופות', 'מזרק אפיפן', 'אישורי הורים', 'פנקסי חיסונים', 'תעודת נאמן בטיחות', 'נאמן בטיחות', 'הדרכת צוות', 'קורס עזרה ראשונה', 'נוהל השגחה', 'סדר וניקיון', 'חסימת מעבר ע"י ציוד', 'עגלות במעבר', 'תרגיל חירום', 'תיק שטח', 'תיק חירום', 'רשימת טלפונים']
    },
    {
      reason: 'הדברה תברואתית תקופתית',
      words: ['אישור הדברה', 'מדביר מוסמך', 'ריסוס נגד']
    }
  ];

  // Physical building / facility elements
  const buildingElementWords = [
    'ברז', 'ברזייה', 'סיפון', 'ניאגרה', 'מיכל הדחה', 'מצוף', 'אסלה', 'מושב אסלה', 'כיור', 'ביוב', 'צינור', 'מערבל', 'תרמוסטט', 'דוד', 'ניקוז', 'שירותים', 'מקלחת', 'מים חמים', 'מים',
    'חשמל', 'שקע', 'שקעים', 'מכסה לשקע', 'מכסי שקעים', 'פחת', 'לוח חשמל', 'נורה', 'נורות', 'מנורה', 'גוף תאורה', 'תאורה', 'לד', 'מפסק', 'מתג', 'כבל', 'חוט חשמל', 'תאורת חירום', 'פרוז׳קטור', 'פרוזקטור', 'מאורר', 'מאוורר',
    'מזגן', 'מזגנים', 'מיזוג', 'שלט מזגן', 'פילטר מזגן', 'תריס מזגן',
    'דלת', 'דלתות', 'מגן אצבעות', 'צביטת אצבעות', 'מנעול', 'צילינדר', 'מפתח', 'ידית', 'ידיות', 'חלון', 'חלונות', 'מגביל פתיחה', 'תריס', 'תריסים', 'רשת יתושים', 'רשתות', 'משקוף', 'ארון', 'מדף', 'מגירה', 'שולחן', 'כיסא', 'ספסל', 'מתלה', 'משטח החתלה',
    'שער', 'גדר', 'סורג', 'סורגים', 'ציר', 'צירים', 'בריח', 'קפיץ', 'קיר', 'קירות', 'תקרה', 'אריח', 'אריחים', 'קרמיקה', 'ריצוף', 'מרצפת', 'פנל', 'רובה', 'טיח', 'גג', 'איטום', 'מרזב', 'רמפה', 'מדרגה', 'מדרגות', 'מעקה', 'מאחז יד', 'גבס',
    'חצר', 'מתקן', 'מתקני משחק', 'נדנדה', 'מגלשה', 'משטח בטיחות', 'משטח גומי', 'דשא', 'דשא סינטטי', 'ארגז חול', 'הצללה', 'רשת צל', 'פרגולה', 'מטף', 'כיבוי אש', 'גלאי עשן', 'שילוט', 'שלט יציאת חירום', 'אינטרקום', 'קודן', 'פעמון', 'מפוח', 'מקרר', 'תנור', 'קולר',
    'לוח', 'לוח מודעות', 'שלט', 'וילון', 'מראה', 'מתקן סבון', 'מתקן נייר', 'דיספנסר', 'תמי 4', 'בר מים', 'גגון', 'סנטף', 'השקיה', 'טפטפות', 'עלים', 'עשבים', 'עשבייה', 'גזם', 'שיח', 'עץ', 'שעון שבת', 'מצלמה', 'עמוד', 'סטופר', 'מעצור'
  ];

  // Fault / defect / repair action signals
  const defectOrActionWords = [
    'נזילה', 'נזילת', 'נוזל', 'נוזלת', 'דליפה', 'טפטוף', 'מטפטף', 'מטפטפת', 'סתימה', 'סתום', 'סתומה', 'הצפה', 'אין מים',
    'קצר', 'אין חשמל', 'מהבהב', 'מהבהבת', 'שרוף', 'שרופה', 'לא דולק', 'לא נדלק', 'כבל חשוף', 'חשוף', 'חשופה',
    'שבור', 'שבורה', 'שבורים', 'תקול', 'תקולה', 'מקולקל', 'מקולקלת', 'פגום', 'פגומה', 'רופף', 'רופפת', 'קרוע', 'קרועה', 'עקום', 'עקומה', 'נופל', 'נופלת', 'מתנדנד', 'מנותק', 'מפורק', 'שחוק', 'חלודה', 'חלוד', 'בלוי',
    'סדק', 'סדוק', 'קילוף', 'קילופי', 'מתקלף', 'רטיבות', 'עובש', 'כתם רטיבות', 'חור ב', 'שקע בריצוף', 'שקוע',
    'חסר', 'חסרה', 'חסרים', 'אין ', 'לא עובד', 'לא עובדת', 'לא פועל', 'לא ננעל', 'לא ננעלת', 'לא נסגר', 'לא נסגרת', 'לא נפתח', 'לא נפתחת', 'תקוע', 'תקועה', 'לא מקרר', 'לא מחמם', 'לא תקין', 'אינו תקין', 'אינה תקינה', 'לא מקובע', 'אינו מקובע',
    'בורג בולט', 'ברגים בולטים', 'פינה חדה', 'מפגע', 'מסוכן', 'סכנה', 'צביטת אצבעות',
    'לתקן', 'תיקון', 'להחליף', 'החלפת', 'להתקין', 'התקנת', 'לחזק', 'חיזוק', 'לקבע', 'קיבוע', 'לעגן', 'עיגון', 'לצבוע', 'צביעה', 'לאטום', 'איטום', 'לרתך', 'ריתוך', 'לסדר', 'לפתוח סתימה', 'לכסות', 'להשלים', 'נדרש', 'יש ל',
    'לתלות', 'תלייה', 'לגזום', 'גיזום', 'לפנות', 'פינוי', 'לשמן', 'שימון', 'לכוון', 'כיוון', 'להדביק', 'הדבקה', 'להוריד', 'להרכיב', 'לפרק', 'לקדוח', 'חורק', 'מרעיש', 'שפכטל', 'סיליקון', 'לנקות', 'שטיפת חצר', 'לעשות מפוח'
  ];

  // Unmistakable standalone defects (valid even if building element word is abbreviated/OCR-blurred)
  const standaloneDefectWords = [
    'נזילה', 'נזילת', 'סתימה', 'הצפה', 'קצר', 'רטיבות', 'עובש', 'קילופי צבע', 'מגן אצבעות',
    'צביטת אצבעות', 'מגביל פתיחה', 'בורג בולט', 'פינה חדה', 'כבל חשוף', 'תאורת חירום', 'משטח גומי', 'רשת יתושים', 'ברז ניל', 'מערבל'
  ];

  const hasBuildingElement = buildingElementWords.some(w => lower.includes(w));
  const hasDefectOrAction = defectOrActionWords.some(w => lower.includes(w));
  const hasStandaloneDefect = standaloneDefectWords.some(w => lower.includes(w));
  const hasPhysicalRepair = hasStandaloneDefect || (hasBuildingElement && hasDefectOrAction);

  let matchedExclusionReason = '';
  for (const rule of nonMaintenanceRules) {
    if (rule.words.some(w => lower.includes(w))) {
      matchedExclusionReason = rule.reason;
      break;
    }
  }

  // Operational/health/paperwork exclusion takes precedence unless physical hardware repair is explicitly required
  if (matchedExclusionReason && !hasPhysicalRepair) {
    return {
      isMaintenance: false,
      excludeReason: matchedExclusionReason,
      rawText: clean
    };
  }

  // General staff/pedagogical instruction without hardware repair
  if (!hasPhysicalRepair && ['להקפיד על', 'יש לדאוג ש', 'לרענן נוהל', 'להנחות את הצוות', 'ליידע את ההורים'].some(w => lower.includes(w))) {
    return {
      isMaintenance: false,
      excludeReason: 'הנחיית תפעול / צוות (לא תחזוקה)',
      rawText: clean
    };
  }

  // WHITELIST GATE: Reject unrelated stray captions / prose that lack maintenance evidence!
  // (If user explicitly drew a dedicated crop frame around a specific defect, allow it if it has either a building element OR a defect/action word)
  const passesWhitelist = hasPhysicalRepair || (fromCropBox && (hasBuildingElement || hasDefectOrAction));
  if (!passesWhitelist) {
    return {
      isMaintenance: false,
      excludeReason: 'כיתוב כללי / לא זוהה ליקוי תחזוקה',
      rawText: clean
    };
  }

  // 2. Categorize Maintenance Item
  let category = 'כללי';
  const categoryRules = [
    { cat: 'אינסטלציה', words: ['ברז', 'נזילה', 'נזילת', 'דליפה', 'טפטוף', 'סיפון', 'ניאגרה', 'מיכל הדחה', 'אסלה', 'כיור', 'ביוב', 'סתימה', 'הצפה', 'צינור', 'מים חמים', 'מערבל', 'תרמוסטט', 'דוד', 'ניקוז', 'ברזייה', 'קולר'] },
    { cat: 'חשמל', words: ['חשמל', 'שקע', 'מכסה לשקע', 'מכסי שקעים', 'פחת', 'לוח חשמל', 'נורה', 'מנורה', 'תאורה', 'מפסק', 'כבל חשוף', 'חוט חשמל', 'תאורת חירום', 'קצר', 'מהבהב', 'אינטרקום', 'קודן'] },
    { cat: 'מיזוג', words: ['מזגן', 'מיזוג', 'מזגנים', 'פילטר מזגן', 'שלט מזגן', 'תריס מזגן', 'לא מקרר', 'לא מחמם'] },
    { cat: 'נגרות ואלומיניום', words: ['דלת', 'מגן אצבעות', 'צביטת אצבעות', 'מנעול', 'צילינדר', 'ידית', 'חלון', 'מגביל פתיחה', 'תריס', 'רשת יתושים', 'ארון', 'מדף', 'קיבוע', 'עיגון', 'לקבע', 'לעגן', 'משקוף', 'מגירה'] },
    { cat: 'מסגרות ובנייה', words: ['שער', 'גדר', 'סורג', 'ריתוך', 'ציר', 'קילוף', 'קילופי צבע', 'טיח', 'רטיבות', 'עובש', 'סדק', 'אריח', 'קרמיקה', 'ריצוף', 'מרצפת', 'תקרה', 'גג', 'איטום', 'מרזב', 'צביעה', 'לצבוע'] },
    { cat: 'בטיחות וחצר', words: ['חצר', 'מתקן', 'משטח בטיחות', 'משטח גומי', 'דשא סינטטי', 'ארגז חול', 'הצללה', 'רשת צל', 'בורג בולט', 'פינה חדה', 'חלודה', 'מטף', 'כיבוי אש', 'מעקה', 'מאחז יד', 'מדרגה', 'רמפה', 'שילוט', 'יציאת חירום', 'גלאי עשן'] }
  ];
  for (const rule of categoryRules) {
    if (rule.words.some(w => lower.includes(w))) {
      category = rule.cat;
      break;
    }
  }

  // 3. Determine Priority (tailored per detected report type!)
  let priority = 'רגילה';
  if (['דחוף', 'דחופה', 'חמור', 'מיידי', 'סכנה', 'חשמל חשוף', 'כבל חשוף', 'מגן אצבעות', 'צביטת אצבעות', 'שער', 'אין מים', 'הצפה', 'מערבל', 'מים חמים', 'בורג בולט', 'פינה חדה', 'עובש', 'קצר', 'לא ננעל'].some(w => lower.includes(w))) {
    priority = 'דחופה';
  } else if (effectiveDocType === 'safety' || ['בטיחות', 'גבוהה', 'קיבוע', 'עיגון', 'לקבע', 'לעגן', 'מטף', 'חלודה', 'סורג', 'מגביל פתיחה', 'אסלה', 'ניאגרה', 'נזילה', 'סתימה'].some(w => lower.includes(w))) {
    priority = 'גבוהה';
  }

  // 4. Resolve Garden / Town / Region
  const lineCtx = detectKindergartenContextInLine(clean) || inheritedCtx || {};
  const defaultGardenId = document.getElementById('rsDefaultGarden')?.value || 'AUTO';
  const defaultRegion = document.getElementById('rsDefaultRegion')?.value || 'AUTO';

  let finalGarden = lineCtx.gardenId ? gardensList.find(g => g.id === lineCtx.gardenId) : null;
  if (!finalGarden && defaultGardenId !== 'AUTO') {
    finalGarden = gardensList.find(g => g.id === defaultGardenId) || null;
  }

  const finalTown = (finalGarden && finalGarden.town) || lineCtx.town || '';
  const finalRegion = (finalGarden && finalGarden.region)
    || lineCtx.region
    || (defaultRegion !== 'AUTO' ? defaultRegion : (finalTown ? inferRegionFromTown(finalTown) : (regionsList[0] || getDefaultRegionName())));

  let cleanTitle = clean;
  if (finalGarden) {
    const disp = gardenDisplayTitle(finalGarden);
    const base = stripTownSuffix(finalGarden.name, finalGarden.town);
    [disp, base, finalGarden.town].forEach(tok => {
      if (tok && tok.length >= 2) cleanTitle = cleanTitle.split(tok).join(' ');
    });
  }
  cleanTitle = cleanTitle.replace(/^[,\-–:|•\s]+|[,\-–:|•\s]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  if (!cleanTitle || cleanTitle.length < 3) cleanTitle = clean;
  if (cleanTitle.length > 95) cleanTitle = cleanTitle.slice(0, 92) + '...';

  const sourceLabelMap = {
    health: 'דוח בריאות / תברואה',
    safety: 'דוח בטיחות',
    routine: 'דוח ליקויים שוטף'
  };
  const sourceLabel = sourceLabelMap[effectiveDocType] || 'דוח ליקויים שוטף';

  return {
    id: makeId('rsi'),
    selected: true,
    isMaintenance: true,
    rawText: clean,
    title: cleanTitle,
    category,
    priority,
    region: finalRegion,
    town: finalTown || 'כללי',
    gardenId: finalGarden ? finalGarden.id : '',
    gardenLabel: finalGarden ? gardenDisplayTitle(finalGarden) : '',
    assignedTo: getRegionalAssignee(finalRegion),
    sourceLabel,
    docType: effectiveDocType
  };
}

function reanalyzeReportText() {
  const raw = document.getElementById('rsRawTextarea')?.value || '';
  const resultsWrap = document.getElementById('rsResultsWrapper');
  resetRsReviewConfirmation();
  if (!raw.trim()) {
    scannedReportItems = [];
    rsLastDetectedDocInfo = null;
    if (resultsWrap) resultsWrap.classList.add('hidden');
    document.getElementById('rsDetectedTypeBanner')?.classList.add('hidden');
    return;
  }

  const userPref = document.getElementById('rsReportType')?.value || 'auto';
  const autoDocInfo = detectReportDocumentType(raw, rsHeaderContextText);

  let effectiveDocInfo = autoDocInfo;
  if (userPref !== 'auto' && ['bulk_list', 'health', 'safety', 'routine'].includes(userPref)) {
    const overrideMeta = {
      bulk_list: { type: 'bulk_list', icon: '📋', label: 'רשימת קריאות בהעתק-הדבק', sourceLabel: 'קליטת רשימת קריאות', badgeCls: 'bg-teal-50 border-teal-400 text-teal-950', pillCls: 'bg-teal-700 text-white', desc: 'כל שורה נקלטת כקריאה נפרדת בלי לאחד שורות ובלי סינון יתר (מושלם להעתק-הדבק לגן)' },
      health: { type: 'health', icon: '🏥', label: 'דוח בריאות / תברואה', sourceLabel: 'דוח בריאות / תברואה', badgeCls: 'bg-emerald-50 border-emerald-400 text-emerald-950', pillCls: 'bg-emerald-700 text-white', desc: 'מסנן אוטומטית פריטי תפעול/מזון/ניקיון ומשאיר רק ליקויי תחזוקה ומבנה' },
      safety: { type: 'safety', icon: '🛡️', label: 'דוח בטיחות', sourceLabel: 'דוח בטיחות', badgeCls: 'bg-rose-50 border-rose-400 text-rose-950', pillCls: 'bg-rose-700 text-white', desc: 'מסנן נהלים ומסמכי צוות, ומדרג ליקויי בטיחות פיזיים בעדיפות גבוהה/דחופה' },
      routine: { type: 'routine', icon: '🛠️', label: 'דוח ליקויים שוטף', sourceLabel: 'דוח ליקויים שוטף', badgeCls: 'bg-sky-50 border-sky-400 text-sky-950', pillCls: 'bg-sky-700 text-white', desc: 'מסנן כותרות, סעיפים תקינים ורעש סריקה ומכין רשימת קריאות שוטפות' }
    };
    effectiveDocInfo = { ...overrideMeta[userPref], scores: autoDocInfo.scores, signals: [] };
  }
  rsLastDetectedDocInfo = effectiveDocInfo;
  renderDetectedReportTypeBanner(effectiveDocInfo, userPref);

  const candidates = splitReportIntoCandidateItems(raw, effectiveDocInfo.type);
  const seenKeys = new Set();
  scannedReportItems = [];
  candidates.forEach(c => {
    const dedupKey = normalizeSearchText(c.text);
    if (!dedupKey || seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    scannedReportItems.push(classifyReportFinding(c.text, c.ctx, effectiveDocInfo.type, Boolean(c.fromCropBox)));
  });

  if (resultsWrap) resultsWrap.classList.remove('hidden');
  renderReportScannerResults();
}

function switchReportResultTab(tab) {
  currentReportResultTab = tab;
  const maintBtn = document.getElementById('rstab-maint');
  const ignBtn = document.getElementById('rstab-ignored');
  const maintPanel = document.getElementById('rspanel-maint');
  const ignPanel = document.getElementById('rspanel-ignored');

  if (tab === 'maint') {
    maintBtn.className = 'p-2.5 rounded-xl border-2 border-teal-700 bg-teal-50 text-right transition';
    ignBtn.className = 'p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-right transition';
    maintPanel.classList.remove('hidden');
    ignPanel.classList.add('hidden');
  } else {
    ignBtn.className = 'p-2.5 rounded-xl border-2 border-amber-500 bg-amber-50 text-right transition';
    maintBtn.className = 'p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-right transition';
    ignPanel.classList.remove('hidden');
    maintPanel.classList.add('hidden');
  }
}

function toggleScannedItemChecked(idx) {
  if (!scannedReportItems[idx]) return;
  scannedReportItems[idx].selected = !scannedReportItems[idx].selected;
  renderReportScannerResults();
}

function updateScannedItemField(idx, field, value) {
  const item = scannedReportItems[idx];
  if (!item) return;
  if (field === 'gardenId') {
    if (!value) {
      item.gardenId = '';
      item.gardenLabel = '';
    } else {
      const g = gardensList.find(x => x.id === value);
      if (g) {
        item.gardenId = g.id;
        item.gardenLabel = gardenDisplayTitle(g);
        item.town = g.town;
        item.region = g.region;
        item.assignedTo = getRegionalAssignee(g.region);
      }
    }
  } else {
    item[field] = value;
  }
  renderReportScannerResults();
}

function promoteIgnoredItemToMaintenance(idx) {
  const item = scannedReportItems[idx];
  if (!item) return;
  const defaultGardenId = document.getElementById('rsDefaultGarden')?.value || 'AUTO';
  const defaultRegion = document.getElementById('rsDefaultRegion')?.value || 'AUTO';
  let g = defaultGardenId !== 'AUTO' ? gardensList.find(x => x.id === defaultGardenId) : null;
  if (!g) {
    const ctx = detectKindergartenContextInLine(item.rawText) || (rsHeaderContextText ? detectKindergartenContextInLine(rsHeaderContextText) : null);
    if (ctx && ctx.gardenId) g = gardensList.find(x => x.id === ctx.gardenId);
  }

  const reg = (g && g.region) || (defaultRegion !== 'AUTO' ? defaultRegion : (regionsList[0] || getDefaultRegionName()));
  const guessedCat = (window.TenantEngine && window.TenantEngine.guessCategory)
    ? window.TenantEngine.guessCategory(item.rawText)
    : 'כללי';
  const activeSourceLabel = (rsLastDetectedDocInfo && rsLastDetectedDocInfo.sourceLabel)
    || ((window.TenantEngine && window.TenantEngine.getScannerConfig) ? window.TenantEngine.getScannerConfig().sourceDefault : 'דוח ליקויים שוטף');

  scannedReportItems[idx] = {
    id: makeId('rsi'),
    selected: true,
    isMaintenance: true,
    rawText: item.rawText,
    title: item.rawText.slice(0, 95),
    category: guessedCat || 'כללי',
    priority: (rsLastDetectedDocInfo && rsLastDetectedDocInfo.type === 'safety') ? 'גבוהה' : 'רגילה',
    region: reg,
    town: (g && g.town) || 'כללי',
    gardenId: g ? g.id : '',
    gardenLabel: g ? gardenDisplayTitle(g) : '',
    assignedTo: getRegionalAssignee(reg),
    sourceLabel: activeSourceLabel,
    docType: (rsLastDetectedDocInfo && rsLastDetectedDocInfo.type) || 'routine'
  };
  resetRsReviewConfirmation();
  renderReportScannerResults();
}

function promoteAllIgnoredToMaintenance() {
  const defaultGardenId = document.getElementById('rsDefaultGarden')?.value || 'AUTO';
  const defaultRegion = document.getElementById('rsDefaultRegion')?.value || 'AUTO';
  const activeSourceLabel = (rsLastDetectedDocInfo && rsLastDetectedDocInfo.sourceLabel) || 'קליטת רשימת קריאות';
  let changed = false;
  for (let idx = 0; idx < scannedReportItems.length; idx++) {
    const item = scannedReportItems[idx];
    if (!item || item.isMaintenance) continue;
    let g = defaultGardenId !== 'AUTO' ? gardensList.find(x => x.id === defaultGardenId) : null;
    if (!g) {
      const ctx = detectKindergartenContextInLine(item.rawText) || (rsHeaderContextText ? detectKindergartenContextInLine(rsHeaderContextText) : null);
      if (ctx && ctx.gardenId) g = gardensList.find(x => x.id === ctx.gardenId);
    }
    const reg = (g && g.region) || (defaultRegion !== 'AUTO' ? defaultRegion : (regionsList[0] || getDefaultRegionName()));
    const guessedCat = (window.TenantEngine && window.TenantEngine.guessCategory)
      ? window.TenantEngine.guessCategory(item.rawText)
      : 'כללי';
    scannedReportItems[idx] = {
      id: makeId('rsi'),
      selected: true,
      isMaintenance: true,
      rawText: item.rawText,
      title: String(item.rawText || '').slice(0, 95),
      category: guessedCat || 'כללי',
      priority: (rsLastDetectedDocInfo && rsLastDetectedDocInfo.type === 'safety') ? 'גבוהה' : 'רגילה',
      region: reg,
      town: (g && g.town) || 'כללי',
      gardenId: g ? g.id : '',
      gardenLabel: g ? gardenDisplayTitle(g) : '',
      assignedTo: getRegionalAssignee(reg),
      sourceLabel: activeSourceLabel,
      docType: (rsLastDetectedDocInfo && rsLastDetectedDocInfo.type) || 'bulk_list'
    };
    changed = true;
  }
  if (changed) {
    resetRsReviewConfirmation();
    switchReportResultTab('maint');
    renderReportScannerResults();
  }
}

function renderReportScannerResults() {
  const maintItems = scannedReportItems.map((it, idx) => ({ ...it, _idx: idx })).filter(it => it.isMaintenance);
  const ignoredItems = scannedReportItems.map((it, idx) => ({ ...it, _idx: idx })).filter(it => !it.isMaintenance);

  document.getElementById('rsMaintCount').textContent = String(maintItems.length);
  document.getElementById('rsIgnoredCount').textContent = String(ignoredItems.length);

  const selectedItems = maintItems.filter(it => it.selected);
  const selectedCount = selectedItems.length;
  const missingGardenCount = selectedItems.filter(it => !it.gardenId).length;

  const missingAlert = document.getElementById('rsMissingGardenAlert');
  if (missingAlert) {
    if (missingGardenCount > 0) {
      missingAlert.textContent = `🚨 שים לב: ל-${missingGardenCount} פריטים מסומנים לא זוהה ${moLbl('siteShort', 'יעד')} — חובה לבחור ${moLbl('siteShort', 'יעד')} לפני האישור!`;
      missingAlert.classList.remove('hidden');
    } else {
      missingAlert.classList.add('hidden');
    }
  }

  const confirmBox = document.getElementById('rsReviewConfirmBox');
  if (confirmBox) {
    confirmBox.classList.toggle('hidden', selectedCount === 0);
  }
  updateRsReviewConfirmBoxStyle();

  const canSubmit = selectedCount > 0 && missingGardenCount === 0 && rsReviewConfirmed;
  const importBtn = document.getElementById('rsImportAllBtn');
  if (importBtn) {
    if (selectedCount === 0) {
      importBtn.textContent = 'לא נבחרו סעיפים להכנסה';
    } else if (missingGardenCount > 0) {
      importBtn.textContent = `⚠️ חובה לבחור ${moLbl('siteShort', 'יעד')} ל-${missingGardenCount} פריטים לפני אישור`;
    } else if (!rsReviewConfirmed) {
      importBtn.textContent = `☑️ סמן אישור בדיקת פרטים למעלה (${selectedCount} ${moLbl('tasks', 'משימות')})`;
    } else {
      importBtn.textContent = `✅ אשר והכנס ${selectedCount} ${moLbl('tasks', 'משימות')} לאפליקציה`;
    }
    importBtn.disabled = !canSubmit;
    importBtn.className = canSubmit
      ? 'flex-1 bg-teal-700 hover:bg-teal-800 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3 px-4 rounded-xl shadow-md transition'
      : 'flex-1 bg-slate-300 text-slate-600 font-extrabold text-xs sm:text-sm py-3 px-4 rounded-xl cursor-not-allowed transition';
  }

  const categories = getActiveTemplateCategories();

  const maintPanel = document.getElementById('rspanel-maint');
  if (!maintItems.length) {
    maintPanel.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs text-slate-600 font-bold">
        לא זוהו ליקויי תחזוקה בדוח זה (בדוק בלשונית "סוננו" אם ברצונך להעביר סעיף ידנית).
      </div>
    `;
  } else {
    maintPanel.innerHTML = maintItems.map((it, numIdx) => {
      const missingGarden = it.selected && !it.gardenId;
      const cardCls = !it.selected
        ? 'bg-slate-50 border-slate-200 opacity-60'
        : (missingGarden ? 'bg-rose-50/50 border-2 border-rose-400 shadow-xs' : 'bg-white border-teal-300 shadow-xs');
      const selectCls = missingGarden
        ? 'bg-rose-50 border-2 border-rose-400 rounded-lg px-2 py-1 text-[11px] font-extrabold text-rose-900'
        : 'bg-teal-50/70 border border-teal-200 rounded-lg px-2 py-1 text-[11px] font-extrabold text-teal-950';

      return `
      <div class="p-3 rounded-xl border ${cardCls} space-y-2">
        <div class="flex items-start gap-2">
          <div class="flex flex-col items-center gap-1 shrink-0 pt-0.5">
            <input type="checkbox" ${it.selected ? 'checked' : ''} onchange="toggleScannedItemChecked(${it._idx})" class="w-4 h-4 accent-teal-700 cursor-pointer" />
            <span class="text-[10px] font-extrabold text-slate-400">#${numIdx + 1}</span>
          </div>
          <div class="flex-1 min-w-0 space-y-1.5">
            <input value="${escapeAttr(it.title)}" onchange="updateScannedItemField(${it._idx}, 'title', this.value)" class="w-full bg-slate-50 border border-slate-200 focus:border-teal-600 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-slate-900 outline-none" />
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <select onchange="updateScannedItemField(${it._idx}, 'gardenId', this.value)" class="${selectCls}">
                <option value="" ${!it.gardenId ? 'selected' : ''}>⚠️ חובה לבחור ${moLbl('site', 'יעד')}...</option>
                ${gardensList.map(g => `<option value="${escapeAttr(g.id)}" ${it.gardenId === g.id ? 'selected' : ''}>${moSiteIcon()} ${escapeHtml(gardenNameWithAddressText(g))} (${escapeHtml(g.region)})</option>`).join('')}
              </select>
              <select onchange="updateScannedItemField(${it._idx}, 'category', this.value)" class="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-800">
                ${categories.map(c => `<option value="${escapeAttr(c)}" ${it.category === c ? 'selected' : ''}>🔧 ${escapeHtml(c)}</option>`).join('')}
              </select>
              <select onchange="updateScannedItemField(${it._idx}, 'priority', this.value)" class="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-extrabold text-slate-800">
                <option value="דחופה" ${it.priority === 'דחופה' ? 'selected' : ''}>🔴 דחופה</option>
                <option value="גבוהה" ${it.priority === 'גבוהה' ? 'selected' : ''}>🟠 גבוהה</option>
                <option value="רגילה" ${it.priority === 'רגילה' ? 'selected' : ''}>🟢 רגילה</option>
              </select>
            </div>
            <div class="text-[10px] flex items-center justify-between gap-2 flex-wrap">
              <span class="text-slate-400">🗺️ אזור ${escapeHtml(it.region)} • 👷 שיוך אוטומטי: ${escapeHtml(it.assignedTo)} • 📄 ${escapeHtml(it.sourceLabel || '')}</span>
              ${missingGarden ? `<span class="font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">⚠️ לא זוהה ${escapeHtml(moLbl('siteShort', 'יעד'))} — יש לבחור ידנית</span>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;
    }).join('');
  }

  const ignPanel = document.getElementById('rspanel-ignored');
  if (!ignoredItems.length) {
    ignPanel.innerHTML = `
      <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center text-xs text-slate-500 font-bold">
        כל הסעיפים בדוח זה סווגו כליקויי תחזוקה.
      </div>
    `;
  } else {
    ignPanel.innerHTML = `
      <div class="flex justify-end pb-1">
        <button type="button" onclick="promoteAllIgnoredToMaintenance()" class="bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold px-3 py-1.5 rounded-lg shadow-2xs transition">
          + העבר את כל ${ignoredItems.length} השורות לקריאות תחזוקה
        </button>
      </div>
    ` + ignoredItems.map(it => `
      <div class="bg-amber-50/60 border border-amber-200/80 rounded-xl p-2.5 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <span class="inline-block text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full mb-1">🚫 ${escapeHtml(it.excludeReason)}</span>
          <p class="text-xs font-semibold text-slate-700 leading-snug">${escapeHtml(it.rawText)}</p>
        </div>
        <button type="button" onclick="promoteIgnoredItemToMaintenance(${it._idx})" class="shrink-0 bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg transition">
          + העבר לתחזוקה
        </button>
      </div>
    `).join('');
  }
}

async function importScannedMaintenanceItems() {
  const toImport = scannedReportItems.filter(it => it.isMaintenance && it.selected);
  if (!toImport.length) return;
  if (toImport.some(it => !it.gardenId)) {
    alert(`יש פריטים מסומנים שלא נבחר להם ${moLbl('siteShort', 'יעד')}. נא לבחור ${moLbl('siteShort', 'יעד')} לכל פריט לפני האישור.`);
    return;
  }
  if (!rsReviewConfirmed) {
    alert('נא לסמן תחילה את תיבת האישור שעברת על כל הפרטים לפני ההעלאה לאפליקציה.');
    return;
  }

  const doImport = async () => {
    if (window.BillingEngine && !window.BillingEngine.canWrite()) return;
    closeReportScannerModal();
    closeReportCropStudio();
    await flushPreviousUndoIfPending();

    const batchLabel = `נקלטו ${toImport.length} ${moLbl('tasks', 'משימות')} מרשימה/דוח`;
    const snap = cloneStateSnapshot(batchLabel);
    const regionsTouched = new Set();
    const gardensTouched = new Set();
    const usedIds = new Set(tickets.map(t => t.id));
    const createdBatch = [];
    const baseMs = Date.now();

    for (let i = 0; i < toImport.length; i++) {
      const item = toImport[i];
      const matchedG = item.gardenId ? gardensList.find(g => g.id === item.gardenId) : null;
      let tid = generateUniqueTicketId();
      let guard = 0;
      while ((usedIds.has(tid) || ticketMetaMap[tid]) && guard < 30) {
        tid = 'MO-' + String((baseMs + i + guard) % 10000).padStart(4, '0') + String(Math.floor(10 + Math.random() * 90));
        guard++;
      }
      usedIds.add(tid);

      const newObj = {
        id: tid,
        town: (matchedG && matchedG.town) || item.town || 'כללי',
        kindergarten: matchedG ? gardenTicketKey(matchedG) : (item.gardenLabel || 'כללי'),
        category: item.category || 'כללי',
        title: String(item.title || '').trim() || String(item.rawText || '').trim(),
        description: item.docType === 'bulk_list' ? '' : `[${item.sourceLabel}] "${item.rawText}"`,
        priority: item.priority || 'רגילה',
        status: 'פתוחה',
        assigned_to: item.assignedTo || getRegionalAssignee(item.region),
        materials: [],
        photo_before: '',
        photo_after: '',
        notes: '',
        created_at: new Date(baseMs + i).toISOString()
      };
      regionsTouched.add(item.region);
      gardensTouched.add(matchedG ? gardenDisplayTitle(matchedG) : (item.gardenLabel || 'כללי'));
      createdBatch.push(newObj);
    }

    // Insert in reverse so item #1 sits cleanly at the top, and enqueue all cloud upserts atomically
    for (let i = createdBatch.length - 1; i >= 0; i--) {
      const enriched = createdBatch[i];
      tickets.unshift(enriched);
      enqueueOfflineOp({
        type: 'upsert_ticket',
        key: enriched.id,
        payload: {
          id: enriched.id,
          town: enriched.town || extractTownFromGarden(enriched.kindergarten),
          kindergarten: enriched.kindergarten,
          category: enriched.category,
          title: enriched.title,
          description: enriched.description || '',
          priority: enriched.priority,
          status: enriched.status,
          assigned_to: enriched.assigned_to,
          materials: [],
          photo_before: '',
          photo_after: '',
          notes: ''
        }
      });
    }

    invalidatePerfCaches();
    saveLocalCache();
    syncDirectoryControls();
    renderAll();
    startUndoWindow(snap, batchLabel);

    const firstUrgent = createdBatch.find(t => t.priority === 'דחופה');
    if (firstUrgent) {
      dispatchUrgentTicketAlert(firstUrgent, { fromLocalSave: true });
    }

    const ignoredCount = scannedReportItems.filter(it => !it.isMaintenance).length;
    const docLabel = (rsLastDetectedDocInfo && rsLastDetectedDocInfo.label) ? ` (${rsLastDetectedDocInfo.label})` : '';
    clearReportScannerText();

    const banner = document.getElementById('reportScanBanner');
    const bTitle = document.getElementById('reportScanBannerTitle');
    const bDesc = document.getElementById('reportScanBannerDesc');
    if (banner && bTitle && bDesc) {
      bTitle.textContent = `✅ נקלטו ${toImport.length} ${moLbl('tasks', 'משימות')}${docLabel} ושובצו בהצלחה!`;
      bDesc.textContent = `אזורים: ${Array.from(regionsTouched).join(', ')} • ${moLbl('sites', 'יעדים')}: ${Array.from(gardensTouched).join(', ')}${ignoredCount > 0 ? ` (סוננו ${ignoredCount} שורות לא קשורות)` : ''}`;
      banner.classList.remove('hidden');
    }
  };

  if (!canOpenTickets()) {
    openPinUnlockModal(doImport, 'teacher', false);
  } else {
    await doImport();
  }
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

  setInterval(() => {
    if (!document.hidden) requestBackgroundSync();
  }, 20000);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestBackgroundSync();
  });

  window.addEventListener('online', () => {
    requestBackgroundSync();
  });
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
        : `${pinnedGardens.length} ${moLbl('sites', 'אתרים')} מוצמדים`;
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
    const rCollapsed = hasSearchFilter ? false : isRegionCollapsed(regName);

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
        const tCollapsed = hasSearchFilter ? false : isTownCollapsed(townKey);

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
              const gCollapsed = hasSearchFilter ? false : isGardenCollapsed(gardenCollapseKey);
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

// ==================== BRANDED SERVICE COMPLETION CARD (SINGLE & MULTI-TICKET PNG FOR WHATSAPP) ====================
let activeCompletionCardTickets = [];
let ccInstitutionPoolTickets = [];
let ccDraftOverridesById = new Map();
let ccPrimaryTicketId = '';
let ccPickerExpanded = false;
let completionCardBlobCache = null;
let completionCardDataUrlCache = '';
let _ccRenderSeq = 0;

function getTicketsOfSameInstitutionForCard(refTicket) {
  if (!refTicket) return [];
  const refCtx = resolveTicketContext(refTicket);
  const refGardenId = refCtx.garden ? refCtx.garden.id : '';
  const refDisp = refCtx.displayName || refTicket.kindergarten || '';
  const refTown = refCtx.town || refTicket.town || '';

  const matching = tickets.filter(t => {
    const ctx = resolveTicketContext(t);
    if (refGardenId && ctx.garden) return ctx.garden.id === refGardenId;
    return (ctx.displayName === refDisp && (!refTown || ctx.town === refTown)) || (t.kindergarten === refTicket.kindergarten);
  }).map(t => ccDraftOverridesById.get(String(t.id)) || t);

  if (!matching.some(x => String(x.id) === String(refTicket.id))) {
    matching.unshift(refTicket);
  }
  return sortTicketsByMode(matching, 'priority_desc');
}

function openCompletionCardForActiveWorkTicket() {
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
    photo_before: serializePhotoList(workDraftBefore),
    photo_after: serializePhotoList(workDraftAfter),
    notes: notesEl ? notesEl.value.trim() : (t.notes || '')
  };
  openCompletionCardModal(t.id, draftTicket);
}

function openCompletionCardModal(ticketId, draftOverride = null) {
  const baseTicket = draftOverride || tickets.find(x => String(x.id) === String(ticketId));
  if (!baseTicket) return;
  ccDraftOverridesById = new Map();
  if (draftOverride) {
    ccDraftOverridesById.set(String(draftOverride.id), { ...draftOverride });
  }
  openCompletionCardModalMultiple([{ ...baseTicket }], {
    primaryId: String(baseTicket.id),
    autoExpandPicker: false
  });
}

function openCompletionCardModalMultiple(ticketArray, options = {}) {
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('completion_cards', true)) return;
  const cleanList = (Array.isArray(ticketArray) ? ticketArray : []).filter(Boolean).map(t => ({ ...t }));
  if (!cleanList.length) return;

  activeCompletionCardTickets = cleanList;
  ccPrimaryTicketId = String(options.primaryId || cleanList[0].id || '');
  ccPickerExpanded = Boolean(options.autoExpandPicker);
  completionCardBlobCache = null;
  completionCardDataUrlCache = '';

  const refTicket = cleanList[0];
  ccInstitutionPoolTickets = getTicketsOfSameInstitutionForCard(refTicket);

  // Make sure closed archive tickets are also available in the institution picker
  if (!archiveLoaded && !archiveLoading) {
    ensureArchiveLoaded(false).then(() => {
      const m = document.getElementById('completionCardModal');
      if (m && !m.classList.contains('hidden') && activeCompletionCardTickets.length > 0) {
        ccInstitutionPoolTickets = getTicketsOfSameInstitutionForCard(activeCompletionCardTickets[0]);
        renderCcMultiPicker();
      }
    });
  }

  const pickerSearch = document.getElementById('ccPickerSearchInput');
  if (pickerSearch) pickerSearch.value = '';

  syncCompletionCardControlsUi(true);
  renderCcMultiPicker();
  document.getElementById('completionCardModal')?.classList.remove('hidden');
  renderCompletionCardPreview();
}

function syncCompletionCardControlsUi(resetSummaryText = false) {
  const list = activeCompletionCardTickets;
  const count = list.length;
  const isMulti = count > 1;

  const badge = document.getElementById('ccTicketsCountBadge');
  if (badge) {
    badge.textContent = count === 1 ? `${moLbl('taskShort', 'משימה')} 1` : `${count} ${moLbl('tasks', 'משימות')} בכרטיס`;
    badge.classList.toggle('hidden', count === 0);
  }

  const summaryInp = document.getElementById('ccCustomSummaryInput');
  const showPhotosCb = document.getElementById('ccShowPhotosToggle');
  const showMatsCb = document.getElementById('ccShowMaterialsToggle');
  const contactStrip = document.getElementById('ccContactStrip');
  const directWaBtn = document.getElementById('ccDirectWaBtn');

  if (summaryInp) {
    if (isMulti) {
      summaryInp.placeholder = isEnUi() ? 'Overall summary note (optional)...' : 'הערה כללית לסיכום (אופציונלי)...';
      if (resetSummaryText) {
        summaryInp.value = '';
      }
    } else if (count === 1) {
      const cardCfg = (window.TenantEngine && window.TenantEngine.getCardConfig) ? window.TenantEngine.getCardConfig() : {};
      summaryInp.placeholder = moLbl('summaryNotesPlaceholder', 'הערת סיכום ביצוע...');
      if (resetSummaryText) {
        const single = list[0];
        summaryInp.value = (single.notes || '').trim() || (
          single.status === 'טופלה'
            ? (cardCfg.defaultDoneNote || 'המשימה הושלמה בהצלחה.')
            : ''
        );
      }
    }
  }

  const hasAnyPhoto = list.some(t => hasTicketAnyPhoto(t));
  if (showPhotosCb) {
    if (resetSummaryText) showPhotosCb.checked = hasAnyPhoto;
    showPhotosCb.disabled = !hasAnyPhoto;
  }
  const hasMats = list.some(t => Array.isArray(t.materials) && t.materials.length > 0);
  if (showMatsCb) {
    if (resetSummaryText) showMatsCb.checked = false;
    showMatsCb.disabled = !hasMats;
  }

  // Contact strip: show Building File contact if all selected tickets share one institution
  const instInfo = resolveCompletionCardSharedInstitution(list);
  const g = instInfo.singleGarden;
  const contactPhone = (g && g.contact_phone) ? String(g.contact_phone).trim() : '';
  const contactName = (g && g.contact_name) ? String(g.contact_name).trim() : '';

  if (contactStrip) {
    if (contactPhone || contactName) {
      contactStrip.classList.remove('hidden');
      contactStrip.innerHTML = `
        <div class="font-extrabold text-amber-950">👤 איש קשר (${escapeHtml(moLbl('contactFileTitle', 'כרטיס אתר'))}): ${escapeHtml(contactName || 'איש קשר')}${contactPhone ? ` • <span dir="ltr">${escapeHtml(contactPhone)}</span>` : ''}</div>
      `;
    } else {
      contactStrip.classList.add('hidden');
    }
  }
  if (directWaBtn) {
    directWaBtn.textContent = contactPhone
      ? `💬 וואטסאפ ל${contactName || moLbl('requester', 'לקוח')}`
      : '💬 שלח טקסט לוואטסאפ';
  }
}

function resolveCompletionCardSharedInstitution(ticketArray) {
  if (!ticketArray || !ticketArray.length) {
    return { isSingleInstitution: false, singleGarden: null, label: '', addrLine: '', region: '', uniqueCount: 0 };
  }
  const keySet = new Set();
  let firstCtx = null;
  ticketArray.forEach(t => {
    const ctx = resolveTicketContext(t);
    if (!firstCtx) firstCtx = ctx;
    const k = ctx.garden ? ctx.garden.id : `${ctx.displayName || t.kindergarten || ''}::${ctx.town || ''}`;
    keySet.add(k);
  });
  const isSingle = keySet.size === 1 && Boolean(firstCtx);
  return {
    isSingleInstitution: isSingle,
    singleGarden: isSingle ? firstCtx.garden : null,
    label: isSingle ? (firstCtx.displayName || ticketArray[0].kindergarten || getBrandCompanyName()) : (isEnUi() ? `Summary (${keySet.size} ${moLbl('sites', 'sites')})` : `סיכום מרוכז (${keySet.size} ${moLbl('sites', 'אתרים')})`),
    addrLine: isSingle ? `${formatGardenAddressInline(firstCtx.garden, firstCtx.town, firstCtx.address)}${firstCtx.region ? (isEnUi() ? '  •  ' + firstCtx.region : '  •  אזור ' + firstCtx.region) : ''}` : `${getBrandCompanyName()} • ${ticketArray.length} ${moLbl('tasks', isEnUi() ? 'tasks' : 'משימות')}`,
    region: isSingle ? (firstCtx.region || '') : '',
    uniqueCount: keySet.size
  };
}

function toggleCcPickerBox() {
  ccPickerExpanded = !ccPickerExpanded;
  renderCcMultiPicker();
}

function renderCcMultiPicker() {
  const box = document.getElementById('ccMultiPickerBox');
  const body = document.getElementById('ccMultiPickerBody');
  const summaryBadge = document.getElementById('ccPickerSummaryBadge');
  const arrow = document.getElementById('ccPickerArrow');
  const listEl = document.getElementById('ccPickerTicketsList');
  if (!box || !body || !listEl) return;

  // Build union pool of institution tickets + any extra selected tickets
  const poolMap = new Map();
  ccInstitutionPoolTickets.forEach(t => poolMap.set(String(t.id), t));
  activeCompletionCardTickets.forEach(t => {
    if (!poolMap.has(String(t.id))) poolMap.set(String(t.id), t);
  });
  const fullPool = Array.from(poolMap.values());

  if (fullPool.length <= 1) {
    box.classList.add('hidden');
    return;
  }

  box.classList.remove('hidden');
  body.classList.toggle('hidden', !ccPickerExpanded);
  if (summaryBadge) {
    summaryBadge.textContent = `נבחרו ${activeCompletionCardTickets.length} מתוך ${fullPool.length}`;
  }
  if (arrow) {
    arrow.textContent = ccPickerExpanded ? 'סגור רשימה ▼' : 'בחר קריאות ◀';
  }

  if (!ccPickerExpanded) return;

  const q = (document.getElementById('ccPickerSearchInput')?.value || '').trim();
  const selectedIds = new Set(activeCompletionCardTickets.map(t => String(t.id)));

  let shown = fullPool;
  if (q) {
    shown = fullPool.filter(t => safeMatchesSmartSearch(`${t.id} ${t.title} ${t.status} ${t.category || ''} ${t.notes || ''}`, q));
  }

  if (!shown.length) {
    listEl.innerHTML = `<div class="bg-white border border-teal-200 rounded-xl p-3 text-center text-xs font-bold text-slate-500">לא נמצאו קריאות תואמות</div>`;
    return;
  }

  listEl.innerHTML = shown.map(t => {
    const idStr = String(t.id);
    const checked = selectedIds.has(idStr);
    const hasPic = hasTicketAnyPhoto(t);
    return `
      <div onclick="toggleCcPickerTicket('${escapeAttr(idStr)}')" class="p-2 rounded-xl border-2 cursor-pointer transition flex items-start gap-2 ${checked ? 'bg-white border-teal-600 shadow-2xs' : 'bg-white/70 border-slate-200 hover:border-teal-300'}">
        <input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation()" onchange="toggleCcPickerTicket('${escapeAttr(idStr)}')" class="mt-0.5 w-4 h-4 accent-teal-700 shrink-0 cursor-pointer" />
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between gap-1.5 flex-wrap">
            <span class="text-[10px] font-extrabold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">${escapeHtml(t.id)}${hasPic ? ' 📷' : ''}</span>
            ${statusBadge(t.status)}
          </div>
          <div class="text-xs font-extrabold text-slate-900 mt-0.5 leading-snug">${escapeHtml(t.title)}</div>
        </div>
      </div>
    `;
  }).join('');
}

function toggleCcPickerTicket(ticketId) {
  const idStr = String(ticketId);
  const existsIdx = activeCompletionCardTickets.findIndex(t => String(t.id) === idStr);
  if (existsIdx >= 0) {
    activeCompletionCardTickets.splice(existsIdx, 1);
  } else {
    const found = ccDraftOverridesById.get(idStr)
      || ccInstitutionPoolTickets.find(t => String(t.id) === idStr)
      || tickets.find(t => String(t.id) === idStr);
    if (found) activeCompletionCardTickets.push({ ...found });
  }
  syncCompletionCardControlsUi(false);
  renderCcMultiPicker();
  renderCompletionCardPreview();
}

function selectCcPickerPreset(mode) {
  const pool = ccInstitutionPoolTickets.length ? ccInstitutionPoolTickets : activeCompletionCardTickets;
  if (mode === 'done') {
    const doneOnes = pool.filter(t => t.status === 'טופלה');
    activeCompletionCardTickets = doneOnes.map(t => ({ ...t }));
  } else if (mode === 'all') {
    activeCompletionCardTickets = pool.map(t => ({ ...t }));
  } else if (mode === 'primary') {
    const primary = pool.find(t => String(t.id) === ccPrimaryTicketId) || pool[0];
    activeCompletionCardTickets = primary ? [{ ...primary }] : [];
  } else if (mode === 'none') {
    activeCompletionCardTickets = [];
  }
  syncCompletionCardControlsUi(activeCompletionCardTickets.length <= 1);
  renderCcMultiPicker();
  renderCompletionCardPreview();
}

function closeCompletionCardModal() {
  document.getElementById('completionCardModal')?.classList.add('hidden');
  activeCompletionCardTickets = [];
  ccInstitutionPoolTickets = [];
  ccDraftOverridesById = new Map();
  flushPendingSyncIfIdle();
}

async function loadImageSafeForCanvas(src) {
  if (!src) return null;
  const str = String(src).trim();
  if (!str) return null;

  const loadFromUrl = (url, useCors = false) => new Promise((resolve) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });

  if (str.startsWith('data:image/')) {
    return await loadFromUrl(str, false);
  }

  // Try fetch -> blob -> ObjectURL first (most reliable for keeping canvas untainted!)
  try {
    const resp = await fetch(str, { mode: 'cors', cache: 'force-cache' });
    if (resp.ok) {
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await loadFromUrl(objUrl, false);
      if (img) {
        img._objectUrlToRevoke = objUrl;
        return img;
      }
      URL.revokeObjectURL(objUrl);
    }
  } catch (e) {}

  return await loadFromUrl(str, true);
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawImageCoverRounded(ctx, img, x, y, w, h, radius) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW, drawH, offsetX, offsetY;
  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
    offsetY = y;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetX = x;
    offsetY = y - (drawH - h) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

function wrapCanvasTextLines(ctx, text, maxWidth, maxLines = 4) {
  const clean = String(text || '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 4 && ctx.measureText(trimmed + '...').width > maxWidth) {
          trimmed = trimmed.slice(0, -1);
        }
        lines.push(trimmed.length < rest.length ? trimmed + '...' : trimmed);
        current = '';
        break;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function getStatusVisualForCanvas(status) {
  const canon = moCanonStatus(status);
  const map = {
    'טופלה': { text: `✓ ${moStatusLbl('טופלה')}`, bg: '#dcfce7', border: '#86efac', fg: '#065f46', accent: '#10b981' },
    'בטיפול': { text: moStatusLbl('בטיפול'), bg: '#fef3c7', border: '#fcd34d', fg: '#92400e', accent: '#f59e0b' },
    'ממתין לחלק': { text: moStatusLbl('ממתין לחלק'), bg: '#f3e8ff', border: '#d8b4fe', fg: '#581c87', accent: '#7c3aed' },
    'פתוחה': { text: moStatusLbl('פתוחה'), bg: '#e2e8f0', border: '#cbd5e1', fg: '#334155', accent: '#64748b' }
  };
  return map[canon] || map['פתוחה'];
}

async function renderCompletionCardPreview() {
  const seq = ++_ccRenderSeq;
  const loadingEl = document.getElementById('ccLoadingIndicator');
  const previewImg = document.getElementById('ccPreviewImg');
  const canvas = document.getElementById('ccRenderCanvas');
  if (!canvas) return;

  if (!activeCompletionCardTickets.length) {
    completionCardBlobCache = null;
    completionCardDataUrlCache = '';
    if (previewImg) previewImg.classList.add('hidden');
    if (loadingEl) {
      loadingEl.textContent = '☑️ סמן לפחות קריאה אחת למעלה כדי להפיק כרטיס ממותג';
      loadingEl.classList.remove('hidden');
    }
    return;
  }

  if (loadingEl) {
    loadingEl.textContent = '⏳ מעצב את הכרטיס...';
    loadingEl.classList.remove('hidden');
  }
  if (previewImg) previewImg.classList.add('hidden');

  if (activeCompletionCardTickets.length === 1) {
    await renderSingleTicketCompletionCard(activeCompletionCardTickets[0], seq, canvas, loadingEl, previewImg);
  } else {
    await renderMultiTicketCompletionCard(activeCompletionCardTickets, seq, canvas, loadingEl, previewImg);
  }
}

async function renderSingleTicketCompletionCard(t, seq, canvas, loadingEl, previewImg) {
  const ctxInfo = resolveTicketContext(t);
  const meta = getTicketMeta(t.id);
  const customSummary = (document.getElementById('ccCustomSummaryInput')?.value || '').trim();
  const includePhotos = Boolean(document.getElementById('ccShowPhotosToggle')?.checked);
  const includeMats = Boolean(document.getElementById('ccShowMaterialsToggle')?.checked);

  const beforeSrcs = includePhotos ? parsePhotoList(t.photo_before) : [];
  const afterSrcs = includePhotos ? parsePhotoList(t.photo_after) : [];

  const [logoImg, beforeImgsRaw, afterImgsRaw] = await Promise.all([
    loadImageSafeForCanvas(getBrandLogoUrl()),
    Promise.all(beforeSrcs.map(src => loadImageSafeForCanvas(src))),
    Promise.all(afterSrcs.map(src => loadImageSafeForCanvas(src)))
  ]);
  const beforeImgs = beforeImgsRaw.filter(Boolean);
  const afterImgs = afterImgsRaw.filter(Boolean);

  if (seq !== _ccRenderSeq) {
    [logoImg, ...beforeImgs, ...afterImgs].forEach(im => { if (im && im._objectUrlToRevoke) URL.revokeObjectURL(im._objectUrlToRevoke); });
    return;
  }

  const W = 1080;
  const PAD = 52;
  const INNER_W = W - PAD * 2;

  const en = isEnUi();
  const FONT = en ? 'Inter, Heebo, Arial, sans-serif' : 'Heebo, Arial, sans-serif';
  const measureCtx = canvas.getContext('2d');
  measureCtx.direction = en ? 'ltr' : 'rtl';

  measureCtx.font = `800 38px ${FONT}`;
  const titleLines = wrapCanvasTextLines(measureCtx, t.title || moLbl('task', 'Task'), INNER_W - 64, 3);

  measureCtx.font = `600 28px ${FONT}`;
  const summaryLines = customSummary ? wrapCanvasTextLines(measureCtx, customSummary, INNER_W - 76, 4) : [];

  const cleanMats = (includeMats && Array.isArray(t.materials))
    ? t.materials.map(m => String(m || '').replace(/^חסר:\s*/, '').trim()).filter(Boolean)
    : [];
  measureCtx.font = `700 24px ${FONT}`;
  const matsLines = cleanMats.length ? wrapCanvasTextLines(measureCtx, cleanMats.join(' • '), INNER_W - 76, 3) : [];

  const hasBefore = beforeImgs.length > 0;
  const hasAfter = afterImgs.length > 0;
  const hasAnyPhoto = hasBefore || hasAfter;
  const isStackedMultiPhoto = hasBefore && hasAfter && (beforeImgs.length > 1 || afterImgs.length > 1);
  const calcGroupBoxH = (cnt) => (cnt === 1 ? 390 : (cnt === 2 ? 360 : 310));
  let photoBlockH = 0;
  if (hasAnyPhoto) {
    if (isStackedMultiPhoto) {
      photoBlockH = calcGroupBoxH(beforeImgs.length) + 20 + calcGroupBoxH(afterImgs.length);
    } else if (hasBefore && hasAfter) {
      photoBlockH = 420;
    } else {
      const onlyCnt = hasAfter ? afterImgs.length : beforeImgs.length;
      photoBlockH = onlyCnt === 1 ? 480 : (onlyCnt === 2 ? 400 : 340);
    }
  }

  const headerH = 210;
  const instCardH = 148;
  const faultCardH = 92 + (titleLines.length * 50);
  const summaryCardH = summaryLines.length ? (84 + summaryLines.length * 40) : 0;
  const matsCardH = matsLines.length ? (74 + matsLines.length * 36) : 0;
  const footerH = 88;

  let totalH = headerH + 34 + instCardH + 24 + faultCardH + 24;
  if (hasAnyPhoto) totalH += photoBlockH + 26;
  if (summaryCardH) totalH += summaryCardH + 24;
  if (matsCardH) totalH += matsCardH + 24;
  totalH += footerH + 24;

  canvas.width = W;
  canvas.height = totalH;
  const c = canvas.getContext('2d');
  c.direction = en ? 'ltr' : 'rtl';
  c.textBaseline = 'top';
  const edgeAlign = en ? 'left' : 'right';
  const oppAlign = en ? 'right' : 'left';
  const textX = (inset = 32) => en ? (PAD + inset) : (W - PAD - inset);
  const accentX = (barW = 12) => en ? PAD : (W - PAD - barW);

  // Background
  c.fillStyle = '#f1f5f9';
  c.fillRect(0, 0, W, totalH);

  // Top Gradient Header
  const grad = c.createLinearGradient(W, 0, 0, headerH);
  const _bc = getBrandColorHex();
  grad.addColorStop(0, _bc);
  grad.addColorStop(1, _bc);
  c.fillStyle = grad;
  c.fillRect(0, 0, W, headerH);

  c.fillStyle = '#f59e0b';
  c.fillRect(0, headerH - 6, W, 6);

  // Logo White Badge (Left in LTR, Right in RTL)
  const logoBoxSize = 118;
  const logoX = en ? PAD : (W - PAD - logoBoxSize);
  const logoY = 44;
  c.fillStyle = '#ffffff';
  drawRoundedRectPath(c, logoX, logoY, logoBoxSize, logoBoxSize, 26);
  c.fill();
  if (logoImg) {
    c.save();
    drawRoundedRectPath(c, logoX + 10, logoY + 10, logoBoxSize - 20, logoBoxSize - 20, 18);
    c.clip();
    c.drawImage(logoImg, logoX + 10, logoY + 10, logoBoxSize - 20, logoBoxSize - 20);
    c.restore();
  } else {
    c.fillStyle = '#0f766e';
    c.font = '800 54px Heebo, Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText('🛠️', logoX + logoBoxSize / 2, logoY + 32);
  }

  // Header Text
  const textStartX = en ? (logoX + logoBoxSize + 28) : (logoX - 28);
  c.textAlign = edgeAlign;
  c.fillStyle = '#fde68a';
  c.font = `800 24px ${FONT}`;
  const profDisplayName = moProfile().display_name || (en ? 'Field Operations' : 'תפעול ושטח');
  c.fillText(`${getBrandCompanyName()} • ${profDisplayName}`, textStartX, 50);

  c.fillStyle = '#ffffff';
  c.font = `800 42px ${FONT}`;
  const cardCfg = (window.TenantEngine && window.TenantEngine.getCardConfig) ? window.TenantEngine.getCardConfig() : {};
  const hdrTitle = t.status === 'טופלה'
    ? (cardCfg.doneTitle || (en ? 'Service Completion Certificate' : 'אישור ביצוע וסגירת עבודה'))
    : (cardCfg.activeTitle || (en ? 'Status Update' : 'עדכון סטטוס'));
  c.fillText(hdrTitle, textStartX, 88);

  const dateRef = (t.status === 'טופלה' && meta && meta.closed_at) ? meta.closed_at : (t.created_at || new Date().toISOString());
  const dateLabel = formatDateOnlyShortHe(dateRef) || new Date().toLocaleDateString(en ? 'en-US' : 'he-IL');
  c.fillStyle = 'rgba(255,255,255,0.88)';
  c.font = `600 23px ${FONT}`;
  c.fillText(en ? `ID: ${t.id}   •   Date: ${dateLabel}` : `מזהה ${moLbl('taskShort', 'משימה')}: ${t.id}   •   תאריך: ${dateLabel}`, textStartX, 148);

  // Status Pill (Top-Right in LTR, Top-Left in RTL)
  const stConfig = {
    'טופלה': { text: `✓ ${moStatusLbl('טופלה')}`, bg: '#10b981', fg: '#ffffff' },
    'בטיפול': { text: moStatusLbl('בטיפול'), bg: '#f59e0b', fg: '#0f172a' },
    'ממתין לחלק': { text: moStatusLbl('ממתין לחלק'), bg: '#7c3aed', fg: '#ffffff' },
    'פתוחה': { text: moStatusLbl('פתוחה'), bg: '#e2e8f0', fg: '#0f172a' }
  }[moCanonStatus(t.status)] || { text: moStatusLbl(t.status) || 'Update', bg: '#10b981', fg: '#ffffff' };

  c.font = `800 24px ${FONT}`;
  const pillW = c.measureText(stConfig.text).width + 44;
  const pillH = 50;
  const pillBoxX = en ? (W - PAD - pillW) : PAD;
  c.fillStyle = stConfig.bg;
  drawRoundedRectPath(c, pillBoxX, 76, pillW, pillH, 25);
  c.fill();
  c.fillStyle = stConfig.fg;
  c.textAlign = 'center';
  c.fillText(stConfig.text, pillBoxX + pillW / 2, 88);

  let y = headerH + 34;

  // 1. Institution Card
  c.fillStyle = '#ffffff';
  drawRoundedRectPath(c, PAD, y, INNER_W, instCardH, 24);
  c.fill();
  c.strokeStyle = '#cbd5e1';
  c.lineWidth = 2;
  c.stroke();

  c.fillStyle = _bc;
  drawRoundedRectPath(c, accentX(12), y + 20, 12, instCardH - 40, 6);
  c.fill();

  c.textAlign = edgeAlign;
  c.fillStyle = _bc;
  c.font = `800 22px ${FONT}`;
  c.fillText(cardCfg.siteHeader || moLbl('site', 'Site'), textX(34), y + 24);

  c.fillStyle = '#0f172a';
  c.font = `800 36px ${FONT}`;
  c.fillText(ctxInfo.displayName || t.kindergarten || getBrandCompanyName(), textX(34), y + 58);

  c.fillStyle = '#475569';
  c.font = `600 24px ${FONT}`;
  const regSep = ctxInfo.region ? (en ? `  •  ${ctxInfo.region}` : `  •  אזור ${ctxInfo.region}`) : '';
  const addrLine = `${formatGardenAddressInline(ctxInfo.garden, ctxInfo.town, ctxInfo.address)}${regSep}`;
  c.fillText(addrLine, textX(34), y + 106);

  y += instCardH + 24;

  // 2. Fault Card
  c.fillStyle = '#ffffff';
  drawRoundedRectPath(c, PAD, y, INNER_W, faultCardH, 24);
  c.fill();
  c.strokeStyle = '#e2e8f0';
  c.lineWidth = 2;
  c.stroke();

  const catText = moCatLbl(t.category || 'כללי');
  c.font = `800 22px ${FONT}`;
  const catW = c.measureText(catText).width + 34;
  const catX = en ? (PAD + 32) : (W - PAD - 32 - catW);
  c.fillStyle = '#f0fdfa';
  drawRoundedRectPath(c, catX, y + 22, catW, 38, 12);
  c.fill();
  c.strokeStyle = '#99f6e4';
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = _bc;
  c.textAlign = 'center';
  c.fillText(catText, catX + catW / 2, y + 29);

  c.textAlign = edgeAlign;
  c.fillStyle = '#0f172a';
  c.font = `800 38px ${FONT}`;
  titleLines.forEach((line, idx) => {
    c.fillText(line, textX(32), y + 76 + idx * 50);
  });

  y += faultCardH + 24;

  // 3. Before / After Photos Showcase (Supports 1-3 Before & 1-3 After)
  const drawPhotoGroupCard = (imgs, boxY, boxH, isAfter, titleText) => {
    c.fillStyle = isAfter ? '#ecfdf5' : '#ffffff';
    drawRoundedRectPath(c, PAD, boxY, INNER_W, boxH, 24);
    c.fill();
    c.strokeStyle = isAfter ? '#10b981' : '#cbd5e1';
    c.lineWidth = isAfter ? 3 : 2;
    drawRoundedRectPath(c, PAD, boxY, INNER_W, boxH, 24);
    c.stroke();

    c.fillStyle = isAfter ? '#047857' : '#334155';
    c.font = '800 24px Heebo, Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText(titleText, W / 2, boxY + 15);

    const innerPad = 14;
    const gap = 14;
    const areaX = PAD + innerPad;
    const areaY = boxY + 54;
    const areaW = INNER_W - innerPad * 2;
    const areaH = boxH - 68;
    const n = imgs.length;
    const tileW = (areaW - gap * (n - 1)) / n;

    // Draw right-to-left so photo #1 appears on the right in RTL layout
    imgs.forEach((im, idx) => {
      const tileX = areaX + (n - 1 - idx) * (tileW + gap);
      drawImageCoverRounded(c, im, tileX, areaY, tileW, areaH, 16);
      if (n > 1) {
        c.fillStyle = isAfter ? 'rgba(4, 120, 87, 0.88)' : 'rgba(15, 23, 42, 0.76)';
        drawRoundedRectPath(c, tileX + tileW - 42, areaY + 10, 32, 30, 10);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = '800 18px Heebo, Arial, sans-serif';
        c.textAlign = 'center';
        c.fillText(String(idx + 1), tileX + tileW - 26, areaY + 15);
      }
    });
  };

  if (hasAnyPhoto) {
    if (isStackedMultiPhoto) {
      const bBoxH = calcGroupBoxH(beforeImgs.length);
      const aBoxH = calcGroupBoxH(afterImgs.length);
      const photoWord = en ? 'photos' : 'תמונות';
      const bLbl = beforeImgs.length > 1 ? `${moPhotoLbl('before')} (${beforeImgs.length} ${photoWord})` : moPhotoLbl('before');
      const aLbl = afterImgs.length > 1 ? `${moPhotoLbl('after')} ✓ (${afterImgs.length} ${photoWord})` : `${moPhotoLbl('after')} ✓`;
      drawPhotoGroupCard(beforeImgs, y, bBoxH, false, bLbl);
      drawPhotoGroupCard(afterImgs, y + bBoxH + 20, aBoxH, true, aLbl);
    } else if (hasBefore && hasAfter) {
      const gap = 24;
      const boxW = (INNER_W - gap) / 2;
      const boxH = photoBlockH;
      const rightX = PAD + boxW + gap;
      const leftX = PAD;

      c.fillStyle = '#ffffff';
      drawRoundedRectPath(c, rightX, y, boxW, boxH, 24);
      c.fill();
      drawImageCoverRounded(c, beforeImgs[0], rightX + 10, y + 54, boxW - 20, boxH - 64, 18);
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 2;
      drawRoundedRectPath(c, rightX, y, boxW, boxH, 24);
      c.stroke();

      c.fillStyle = '#334155';
      c.font = '800 24px Heebo, Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(moPhotoLbl('before'), rightX + boxW / 2, y + 16);

      c.fillStyle = '#ecfdf5';
      drawRoundedRectPath(c, leftX, y, boxW, boxH, 24);
      c.fill();
      drawImageCoverRounded(c, afterImgs[0], leftX + 10, y + 54, boxW - 20, boxH - 64, 18);
      c.strokeStyle = '#10b981';
      c.lineWidth = 3;
      drawRoundedRectPath(c, leftX, y, boxW, boxH, 24);
      c.stroke();

      c.fillStyle = '#047857';
      c.font = '800 24px Heebo, Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(`${moPhotoLbl('after')} ✓`, leftX + boxW / 2, y + 16);
    } else {
      const onlyImgs = hasAfter ? afterImgs : beforeImgs;
      const isAfterOnly = hasAfter;
      const photoWordOnly = en ? 'photos' : 'תמונות';
      const titleLbl = isAfterOnly
        ? (onlyImgs.length > 1 ? `${moPhotoLbl('afterOnly')} (${onlyImgs.length} ${photoWordOnly})` : moPhotoLbl('afterOnly'))
        : (onlyImgs.length > 1 ? `${moPhotoLbl('beforeOnly')} (${onlyImgs.length} ${photoWordOnly})` : moPhotoLbl('beforeOnly'));
      drawPhotoGroupCard(onlyImgs, y, photoBlockH, isAfterOnly, titleLbl);
    }
    y += photoBlockH + 26;
  }

  // 4. Execution Summary Card
  if (summaryCardH) {
    c.fillStyle = '#ecfdf5';
    drawRoundedRectPath(c, PAD, y, INNER_W, summaryCardH, 22);
    c.fill();
    c.strokeStyle = '#a7f3d0';
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = '#059669';
    drawRoundedRectPath(c, accentX(10), y + 18, 10, summaryCardH - 36, 5);
    c.fill();

    c.textAlign = edgeAlign;
    c.fillStyle = '#065f46';
    c.font = `800 24px ${FONT}`;
    c.fillText(cardCfg.summaryLabel || moLbl('summaryNotesLabel', 'Summary:'), textX(32), y + 22);

    c.fillStyle = '#0f172a';
    c.font = `600 28px ${FONT}`;
    summaryLines.forEach((line, idx) => {
      c.fillText(line, textX(32), y + 60 + idx * 40);
    });
    y += summaryCardH + 24;
  }

  // 5. Optional Materials Card
  if (matsCardH) {
    c.fillStyle = '#ffffff';
    drawRoundedRectPath(c, PAD, y, INNER_W, matsCardH, 20);
    c.fill();
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2;
    c.stroke();

    c.textAlign = edgeAlign;
    c.fillStyle = '#475569';
    c.font = `800 22px ${FONT}`;
    c.fillText(cardCfg.itemsLabel || `${moLbl('items', 'Supplies')}:`, textX(30), y + 20);

    c.fillStyle = '#0f172a';
    c.font = `700 24px ${FONT}`;
    matsLines.forEach((line, idx) => {
      c.fillText(line, textX(30), y + 54 + idx * 36);
    });
    y += matsCardH + 24;
  }

  // 6. Branded Footer
  c.fillStyle = '#0f172a';
  c.fillRect(0, totalH - footerH, W, footerH);
  c.fillStyle = '#94a3b8';
  c.font = `700 22px ${FONT}`;
  c.textAlign = edgeAlign;
  c.fillText(`${getBrandCompanyName()} • MultiOrder`, en ? PAD : (W - PAD), totalH - footerH + 30);

  c.fillStyle = '#fde68a';
  c.font = `800 22px ${FONT}`;
  c.textAlign = oppAlign;
  c.fillText(`${t.id}  |  ${dateLabel}`, en ? (W - PAD) : PAD, totalH - footerH + 30);

  [logoImg, ...beforeImgs, ...afterImgs].forEach(im => { if (im && im._objectUrlToRevoke) URL.revokeObjectURL(im._objectUrlToRevoke); });
  exportCompletionCardCanvas(canvas, seq, loadingEl, previewImg);
}

async function renderMultiTicketCompletionCard(ticketList, seq, canvas, loadingEl, previewImg) {
  const en = isEnUi();
  const FONT = en ? 'Inter, Heebo, Arial, sans-serif' : 'Heebo, Arial, sans-serif';
  const customSummary = (document.getElementById('ccCustomSummaryInput')?.value || '').trim();
  const includePhotos = Boolean(document.getElementById('ccShowPhotosToggle')?.checked);
  const includeMats = Boolean(document.getElementById('ccShowMaterialsToggle')?.checked);
  const instInfo = resolveCompletionCardSharedInstitution(ticketList);

  const logoPromise = loadImageSafeForCanvas(getBrandLogoUrl());
  const photoPromises = ticketList.map(t => Promise.all([
    includePhotos ? Promise.all(parsePhotoList(t.photo_before).map(src => loadImageSafeForCanvas(src))) : Promise.resolve([]),
    includePhotos ? Promise.all(parsePhotoList(t.photo_after).map(src => loadImageSafeForCanvas(src))) : Promise.resolve([])
  ]));

  const [logoImg, photosPerTicketRaw] = await Promise.all([logoPromise, Promise.all(photoPromises)]);
  const photosPerTicket = photosPerTicketRaw.map(([bArr, aArr]) => [bArr.filter(Boolean), aArr.filter(Boolean)]);

  const revokeAll = () => {
    if (logoImg && logoImg._objectUrlToRevoke) URL.revokeObjectURL(logoImg._objectUrlToRevoke);
    photosPerTicket.forEach(([bArr, aArr]) => {
      [...bArr, ...aArr].forEach(im => { if (im && im._objectUrlToRevoke) URL.revokeObjectURL(im._objectUrlToRevoke); });
    });
  };

  if (seq !== _ccRenderSeq) {
    revokeAll();
    return;
  }

  const W = 1080;
  const PAD = 48;
  const INNER_W = W - PAD * 2;

  const measureCtx = canvas.getContext('2d');
  measureCtx.direction = en ? 'ltr' : 'rtl';

  const count = ticketList.length;
  const doneCount = ticketList.filter(t => t.status === 'טופלה').length;
  const allDone = doneCount === count;
  const ticketsWithPhotosCount = photosPerTicket.filter(([bArr, aArr]) => bArr.length > 0 || aArr.length > 0).length;
  const rowPhotoH = ticketsWithPhotosCount > 6 ? 180 : 220;

  // Pre-measure every ticket row cleanly
  const rowSpecs = ticketList.map((t, idx) => {
    const ctx = resolveTicketContext(t);
    const stVis = getStatusVisualForCanvas(t.status);
    const [bImgs, aImgs] = photosPerTicket[idx];
    const hasPhoto = bImgs.length > 0 || aImgs.length > 0;
    const isTwoPhotoRows = bImgs.length > 0 && aImgs.length > 0 && (bImgs.length > 1 || aImgs.length > 1);

    measureCtx.font = `800 20px ${FONT}`;
    const stPillW = measureCtx.measureText(stVis.text).width + 30;

    // Available width for title between number circle and status pill
    const titleMaxW = INNER_W - 110 - stPillW - 26;
    measureCtx.font = `800 28px ${FONT}`;
    const titleLines = wrapCanvasTextLines(measureCtx, t.title || moLbl('task', en ? 'Task' : 'משימה'), titleMaxW, 2);

    const noteText = (t.notes || '').trim();
    measureCtx.font = `600 22px ${FONT}`;
    const noteLines = noteText ? wrapCanvasTextLines(measureCtx, `${en ? 'Summary:' : 'סיכום:'} ${noteText}`, INNER_W - 70, 2) : [];

    const cleanMats = (includeMats && Array.isArray(t.materials))
      ? t.materials.map(m => String(m || '').replace(/^חסר:\s*/, '').trim()).filter(Boolean)
      : [];
    measureCtx.font = `700 20px ${FONT}`;
    const matLines = cleanMats.length ? wrapCanvasTextLines(measureCtx, `${moLbl('items', en ? 'Supplies' : 'פריטים')}: ${cleanMats.join(' • ')}`, INNER_W - 70, 2) : [];

    let h = 24 + (titleLines.length * 36) + 32;
    if (!instInfo.isSingleInstitution) h += 28;
    if (noteLines.length) h += 10 + (noteLines.length * 30);
    if (matLines.length) h += 8 + (matLines.length * 28);
    if (hasPhoto) h += 14 + (isTwoPhotoRows ? (rowPhotoH * 2 + 12) : rowPhotoH);
    h += 18;

    return { t, ctx, stVis, stPillW, titleLines, noteLines, matLines, bImgs, aImgs, hasPhoto, isTwoPhotoRows, h };
  });

  measureCtx.font = `600 26px ${FONT}`;
  const summaryLines = customSummary ? wrapCanvasTextLines(measureCtx, customSummary, INNER_W - 72, 4) : [];

  const headerH = 210;
  const instCardH = 142;
  const summaryCardH = summaryLines.length ? (78 + summaryLines.length * 36) : 0;
  const footerH = 88;
  const rowsGap = 16;
  const totalRowsH = rowSpecs.reduce((sum, r) => sum + r.h, 0) + Math.max(0, rowSpecs.length - 1) * rowsGap;

  let totalH = headerH + 30 + instCardH + 24 + totalRowsH + 24;
  if (summaryCardH) totalH += summaryCardH + 24;
  totalH += footerH + 16;

  canvas.width = W;
  canvas.height = totalH;
  const c = canvas.getContext('2d');
  c.direction = en ? 'ltr' : 'rtl';
  c.textBaseline = 'top';
  const edgeAlign = en ? 'left' : 'right';
  const oppAlign = en ? 'right' : 'left';
  const textX = (inset = 32) => en ? (PAD + inset) : (W - PAD - inset);
  const accentX = (barW = 12) => en ? PAD : (W - PAD - barW);

  // Background
  c.fillStyle = '#f1f5f9';
  c.fillRect(0, 0, W, totalH);

  // Header Gradient
  const grad = c.createLinearGradient(W, 0, 0, headerH);
  const _bc = getBrandColorHex();
  grad.addColorStop(0, _bc);
  grad.addColorStop(1, _bc);
  c.fillStyle = grad;
  c.fillRect(0, 0, W, headerH);

  c.fillStyle = '#f59e0b';
  c.fillRect(0, headerH - 6, W, 6);

  // Logo White Badge
  const logoBoxSize = 118;
  const logoX = en ? PAD : (W - PAD - logoBoxSize);
  const logoY = 44;
  c.fillStyle = '#ffffff';
  drawRoundedRectPath(c, logoX, logoY, logoBoxSize, logoBoxSize, 26);
  c.fill();
  if (logoImg) {
    c.save();
    drawRoundedRectPath(c, logoX + 10, logoY + 10, logoBoxSize - 20, logoBoxSize - 20, 18);
    c.clip();
    c.drawImage(logoImg, logoX + 10, logoY + 10, logoBoxSize - 20, logoBoxSize - 20);
    c.restore();
  }

  const todayLabel = new Date().toLocaleDateString(en ? 'en-US' : 'he-IL');
  const headerTextX = en ? (logoX + logoBoxSize + 26) : (logoX - 26);
  const profDisplayName = moProfile().display_name || (en ? 'Field Operations' : 'תפעול ושטח');
  c.textAlign = edgeAlign;
  c.fillStyle = '#fde68a';
  c.font = `800 23px ${FONT}`;
  c.fillText(`${getBrandCompanyName()} • ${profDisplayName}`, headerTextX, 48);

  c.fillStyle = '#ffffff';
  c.font = `800 42px ${FONT}`;
  const multiCardCfg = (window.TenantEngine && window.TenantEngine.getCardConfig) ? window.TenantEngine.getCardConfig() : {};
  c.fillText(
    allDone
      ? (multiCardCfg.multiDoneTitle || (en ? 'Completed Summary' : 'סיכום ביצוע'))
      : (multiCardCfg.multiActiveTitle || (en ? 'Status Report' : 'דוח סטטוס')),
    headerTextX,
    86
  );

  const breakdownParts = [];
  if (doneCount > 0) breakdownParts.push(`${doneCount} ${moStatusLbl('טופלה')}`);
  const activeCount = count - doneCount;
  if (activeCount > 0) breakdownParts.push(`${activeCount} ${en ? 'active' : 'פעילות'}`);
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.font = `600 22px ${FONT}`;
  c.fillText(
    `${en ? 'Total' : 'סה״כ'} ${count} ${moLbl('tasks', en ? 'tasks' : 'משימות')} (${breakdownParts.join(' • ')})   •   ${todayLabel}`,
    headerTextX,
    146
  );

  // Top Count Status Pill
  const topPillText = allDone ? `✓ ${count} ${moStatusLbl('טופלה')}` : `${count} ${moLbl('tasks', en ? 'tasks' : 'משימות')}`;
  c.font = `800 23px ${FONT}`;
  const topPillW = c.measureText(topPillText).width + 42;
  const topPillX = en ? (W - PAD - topPillW) : PAD;
  c.fillStyle = allDone ? '#10b981' : '#f59e0b';
  drawRoundedRectPath(c, topPillX, 76, topPillW, 48, 24);
  c.fill();
  c.fillStyle = allDone ? '#ffffff' : '#0f172a';
  c.textAlign = 'center';
  c.fillText(topPillText, topPillX + topPillW / 2, 87);

  let y = headerH + 30;

  // Shared Site Card
  c.fillStyle = '#ffffff';
  drawRoundedRectPath(c, PAD, y, INNER_W, instCardH, 24);
  c.fill();
  c.strokeStyle = '#cbd5e1';
  c.lineWidth = 2;
  c.stroke();

  c.fillStyle = _bc;
  drawRoundedRectPath(c, accentX(12), y + 18, 12, instCardH - 36, 6);
  c.fill();

  c.textAlign = edgeAlign;
  c.fillStyle = _bc;
  c.font = `800 21px ${FONT}`;
  c.fillText(
    instInfo.isSingleInstitution ? (multiCardCfg.siteHeader || moLbl('site', en ? 'Location' : 'יעד')) : (en ? 'Multi-Site Summary' : 'סיכום מרוכז'),
    textX(32),
    y + 20
  );

  c.fillStyle = '#0f172a';
  c.font = `800 35px ${FONT}`;
  c.fillText(instInfo.label, textX(32), y + 54);

  c.fillStyle = '#475569';
  c.font = `600 23px ${FONT}`;
  c.fillText(instInfo.addrLine, textX(32), y + 100);

  y += instCardH + 24;

  // Numbered Ticket Cards
  rowSpecs.forEach((spec, idx) => {
    const { t, ctx, stVis, stPillW, titleLines, noteLines, matLines, bImgs, aImgs, hasPhoto, isTwoPhotoRows, h } = spec;

    c.fillStyle = '#ffffff';
    drawRoundedRectPath(c, PAD, y, INNER_W, h, 20);
    c.fill();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 1.8;
    c.stroke();

    // Accent stripe
    c.fillStyle = stVis.accent;
    drawRoundedRectPath(c, accentX(10), y + 14, 10, h - 28, 5);
    c.fill();

    // Number Circle Badge
    const numSize = 44;
    const numX = en ? (PAD + 24) : (W - PAD - 24 - numSize);
    const numY = y + 20;
    c.fillStyle = stVis.accent;
    drawRoundedRectPath(c, numX, numY, numSize, numSize, 14);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = `800 24px ${FONT}`;
    c.textAlign = 'center';
    c.fillText(String(idx + 1), numX + numSize / 2, numY + 10);

    // Status Pill
    const pillX = en ? (W - PAD - 20 - stPillW) : (PAD + 20);
    const pillY = y + 20;
    c.fillStyle = stVis.bg;
    drawRoundedRectPath(c, pillX, pillY, stPillW, 36, 18);
    c.fill();
    c.strokeStyle = stVis.border;
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = stVis.fg;
    c.font = `800 20px ${FONT}`;
    c.textAlign = 'center';
    c.fillText(stVis.text, pillX + stPillW / 2, pillY + 7);

    // Title Lines
    const titleStartX = en ? (numX + numSize + 18) : (numX - 18);
    c.textAlign = edgeAlign;
    c.fillStyle = '#0f172a';
    c.font = `800 28px ${FONT}`;
    let curY = y + 22;
    titleLines.forEach(line => {
      c.fillText(line, titleStartX, curY);
      curY += 36;
    });

    // Meta line (ID + Category + Closed/Opened date)
    const meta = getTicketMeta(t.id);
    const metaDate = (t.status === 'טופלה' && meta && meta.closed_at)
      ? `${en ? 'Closed' : 'הושלם'} ${formatDateOnlyShortHe(meta.closed_at)}`
      : (t.created_at ? `${en ? 'Opened' : 'נפתח'} ${formatDateOnlyShortHe(t.created_at)}` : '');
    const metaParts = [t.id, moCatLbl(t.category || 'כללי')];
    if (metaDate) metaParts.push(metaDate);
    c.fillStyle = '#64748b';
    c.font = `700 19px ${FONT}`;
    c.fillText(metaParts.join('  •  '), titleStartX, curY + 2);
    curY += 30;

    // Site tag if multi-site card
    if (!instInfo.isSingleInstitution) {
      c.fillStyle = _bc;
      c.font = `800 20px ${FONT}`;
      c.fillText(`${moLbl('siteShort', en ? 'Site' : 'יעד')}: ${gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town)}`, titleStartX, curY);
      curY += 28;
    }

    // Execution Note
    if (noteLines.length) {
      curY += 8;
      c.fillStyle = '#065f46';
      c.font = `600 22px ${FONT}`;
      noteLines.forEach(line => {
        c.fillText(line, textX(30), curY);
        curY += 30;
      });
    }

    // Materials Line
    if (matLines.length) {
      curY += 6;
      c.fillStyle = '#475569';
      c.font = `700 20px ${FONT}`;
      matLines.forEach(line => {
        c.fillText(line, textX(30), curY);
        curY += 28;
      });
    }

    // Compact Before/After Photos Strip
    if (hasPhoto) {
      curY += 12;
      const stripX = PAD + 24;
      const stripW = INNER_W - 54;

      const drawStripRow = (imgs, rowY, isAfter) => {
        const n = imgs.length;
        const gap = 12;
        const tileW = (stripW - gap * (n - 1)) / n;
        imgs.forEach((im, i) => {
          const tileX = en ? (stripX + i * (tileW + gap)) : (stripX + (n - 1 - i) * (tileW + gap));
          drawImageCoverRounded(c, im, tileX, rowY, tileW, rowPhotoH, 14);
          c.strokeStyle = isAfter ? '#10b981' : '#cbd5e1';
          c.lineWidth = isAfter ? 2.5 : 2;
          drawRoundedRectPath(c, tileX, rowY, tileW, rowPhotoH, 14);
          c.stroke();

          const tagLbl = isAfter
            ? (n > 1 ? `${moPhotoLbl('afterShort')} ${i + 1}` : `${moPhotoLbl('after')} ✓`)
            : (n > 1 ? `${moPhotoLbl('beforeShort')} ${i + 1}` : moPhotoLbl('before'));
          c.font = `800 17px ${FONT}`;
          const tagW = c.measureText(tagLbl).width + 22;
          c.fillStyle = isAfter ? 'rgba(4, 120, 87, 0.9)' : 'rgba(15, 23, 42, 0.78)';
          drawRoundedRectPath(c, tileX + tileW - tagW - 10, rowY + 10, tagW, 28, 9);
          c.fill();
          c.fillStyle = '#ffffff';
          c.textAlign = 'center';
          c.fillText(tagLbl, tileX + tileW - tagW / 2 - 10, rowY + 15);
        });
      };

      if (isTwoPhotoRows) {
        drawStripRow(bImgs, curY, false);
        drawStripRow(aImgs, curY + rowPhotoH + 12, true);
      } else if (bImgs.length === 1 && aImgs.length === 1) {
        const gap = 16;
        const halfW = (stripW - gap) / 2;
        const beforeX = en ? stripX : (stripX + halfW + gap);
        const afterX = en ? (stripX + halfW + gap) : stripX;

        drawImageCoverRounded(c, bImgs[0], beforeX, curY, halfW, rowPhotoH, 14);
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 2;
        drawRoundedRectPath(c, beforeX, curY, halfW, rowPhotoH, 14);
        c.stroke();

        c.font = `800 18px ${FONT}`;
        const bTagText = moPhotoLbl('beforeShort');
        const bTagW = c.measureText(bTagText).width + 26;
        c.fillStyle = 'rgba(15, 23, 42, 0.78)';
        drawRoundedRectPath(c, beforeX + halfW - bTagW - 10, curY + 10, bTagW, 30, 10);
        c.fill();
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.fillText(bTagText, beforeX + halfW - bTagW / 2 - 10, curY + 15);

        drawImageCoverRounded(c, aImgs[0], afterX, curY, halfW, rowPhotoH, 14);
        c.strokeStyle = '#10b981';
        c.lineWidth = 2.5;
        drawRoundedRectPath(c, afterX, curY, halfW, rowPhotoH, 14);
        c.stroke();

        const aTagText = moPhotoLbl('afterShort');
        const aTagW = c.measureText(aTagText).width + 26;
        c.fillStyle = 'rgba(4, 120, 87, 0.9)';
        drawRoundedRectPath(c, afterX + halfW - aTagW - 10, curY + 10, aTagW, 30, 10);
        c.fill();
        c.fillStyle = '#ffffff';
        c.textAlign = 'center';
        c.fillText(aTagText, afterX + halfW - aTagW / 2 - 10, curY + 15);
      } else {
        const onlyImgs = aImgs.length ? aImgs : bImgs;
        drawStripRow(onlyImgs, curY, aImgs.length > 0);
      }
    }

    y += h + rowsGap;
  });

  y += 8;

  // General Summary Card (if filled)
  if (summaryCardH) {
    c.fillStyle = '#ecfdf5';
    drawRoundedRectPath(c, PAD, y, INNER_W, summaryCardH, 20);
    c.fill();
    c.strokeStyle = '#a7f3d0';
    c.lineWidth = 2;
    c.stroke();

    c.fillStyle = '#059669';
    drawRoundedRectPath(c, accentX(10), y + 16, 10, summaryCardH - 32, 5);
    c.fill();

    c.textAlign = edgeAlign;
    c.fillStyle = '#065f46';
    c.font = `800 23px ${FONT}`;
    c.fillText(en ? 'Overall Summary:' : 'סיכום כללי:', textX(30), y + 20);

    c.fillStyle = '#0f172a';
    c.font = `600 26px ${FONT}`;
    summaryLines.forEach((line, idx) => {
      c.fillText(line, textX(30), y + 54 + idx * 36);
    });
    y += summaryCardH + 24;
  }

  // Branded Footer
  c.fillStyle = '#0f172a';
  c.fillRect(0, totalH - footerH, W, footerH);
  c.fillStyle = '#94a3b8';
  c.font = `700 22px ${FONT}`;
  c.textAlign = edgeAlign;
  c.fillText(`${getBrandCompanyName()} • MultiOrder`, en ? PAD : (W - PAD), totalH - footerH + 30);

  c.fillStyle = '#fde68a';
  c.font = `800 22px ${FONT}`;
  c.textAlign = oppAlign;
  c.fillText(`${count} ${moLbl('tasks', en ? 'tasks' : 'משימות')}  |  ${todayLabel}`, en ? (W - PAD) : PAD, totalH - footerH + 30);

  revokeAll();
  exportCompletionCardCanvas(canvas, seq, loadingEl, previewImg);
}

function exportCompletionCardCanvas(canvas, seq, loadingEl, previewImg) {
  try {
    const dataUrl = canvas.toDataURL('image/png');
    completionCardDataUrlCache = dataUrl;
    if (previewImg) {
      previewImg.src = dataUrl;
      previewImg.classList.remove('hidden');
    }
    if (loadingEl) loadingEl.classList.add('hidden');
    canvas.toBlob((blob) => {
      if (seq === _ccRenderSeq) completionCardBlobCache = blob;
    }, 'image/png');
  } catch (err) {
    if (loadingEl) {
      loadingEl.textContent = '⚠️ לא ניתן היה לעבד את התמונה — ניתן לשלוח סיכום טקסט בוואטסאפ למטה.';
    }
  }
}

function buildCompletionCardCaptionText() {
  if (!activeCompletionCardTickets.length) return '';
  const customSummary = (document.getElementById('ccCustomSummaryInput')?.value || '').trim();

  if (activeCompletionCardTickets.length === 1) {
    const t = activeCompletionCardTickets[0];
    const ctx = resolveTicketContext(t);
    const instLabel = gardenNameWithAddressText(ctx.garden, t.kindergarten, ctx.town);
    const stIcon = getStatusIconForWa(t.status);
    const cardCfg = (window.TenantEngine && window.TenantEngine.getCardConfig) ? window.TenantEngine.getCardConfig() : {};
    const en = isEnUi();
    const lines = [
      `*${t.status === 'טופלה' ? (cardCfg.doneTitle || (en ? 'Completed' : 'אישור ביצוע')) + ' ✅' : (cardCfg.activeTitle || (en ? 'Status Update' : 'עדכון')) + ' ' + (moProfile().icon || '')} • ${getBrandCompanyName()}*`,
      `${moSiteIcon()} *${moLbl('site', en ? 'Location' : 'יעד')}:* ${instLabel}`,
      `${moProfile().icon || '📋'} *${moLbl('issueField', en ? 'Details' : 'פירוט')}:* ${t.title}`,
      `${stIcon} *${en ? 'Status' : 'סטטוס'}:* ${moStatusLbl(t.status)}`
    ];
    if (customSummary) lines.push(`📝 *${en ? 'Summary' : 'סיכום'}:* ${customSummary}`);
    return lines.join('\n');
  }

  const baseMulti = buildMultiTicketsWhatsAppMessage(activeCompletionCardTickets);
  if (customSummary) {
    return `${baseMulti}\n📝 *${isEnUi() ? 'Summary' : 'סיכום כללי'}:* ${customSummary}`;
  }
  return baseMulti;
}

async function shareCompletionCardNative() {
  if (!activeCompletionCardTickets.length) return;
  const caption = buildCompletionCardCaptionText();
  const fileName = activeCompletionCardTickets.length === 1
    ? `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-${activeCompletionCardTickets[0].id || 'work'}.png`
    : `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-summary-${activeCompletionCardTickets.length}-tasks.png`;

  let blob = completionCardBlobCache;
  if (!blob && completionCardDataUrlCache) {
    try {
      blob = dataUrlToBlob(completionCardDataUrlCache);
    } catch (e) {}
  }

  if (blob && navigator.share) {
    try {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `כרטיס סגירת עבודה • ${getBrandCompanyName()}`,
          text: caption
        });
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  downloadCompletionCardPng();
  const hintEl = document.getElementById('ccShareHintText');
  if (hintEl) {
    hintEl.innerHTML = '✅ <b>התמונה נשמרה במכשיר!</b> כעת ניתן לצרף אותה להודעת הוואטסאפ.';
    hintEl.className = 'text-xs text-emerald-700 text-center font-extrabold';
  }
}

function sendCompletionCardWhatsAppText() {
  if (!activeCompletionCardTickets.length) return;
  const instInfo = resolveCompletionCardSharedInstitution(activeCompletionCardTickets);
  const waPhone = (instInfo.singleGarden && instInfo.singleGarden.contact_phone)
    ? normalizeIsraeliPhoneForWa(instInfo.singleGarden.contact_phone)
    : '';
  let msg = buildCompletionCardCaptionText();
  if (activeCompletionCardTickets.length === 1) {
    msg += `\n\n🔗 *למעקב באפליקציה:* ${safeGetAppBaseUrl()}`;
  }
  openWhatsAppUrlSafe(msg, waPhone);
}

function downloadCompletionCardPng() {
  if (!completionCardDataUrlCache || !activeCompletionCardTickets.length) return;
  const a = document.createElement('a');
  a.href = completionCardDataUrlCache;
  a.download = activeCompletionCardTickets.length === 1
    ? `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-card-${activeCompletionCardTickets[0].id || 'task'}.png`
    : `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-summary-${activeCompletionCardTickets.length}-tasks.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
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
    const rCollapsed = hasSearchFilter ? false : isRegionCollapsed(rNode.region);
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
        const tCollapsed = hasSearchFilter ? false : isTownCollapsed(townKey);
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
                  ${townUrgentCount > 0 ? `<span class="text-[10px] bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-full font-extrabold">🔴 ${townUrgentCount} דחופות</span>` : ''}
                </div>
                <div class="flex items-center gap-2 text-xs font-bold text-teal-800 shrink-0">
                  <span>${tNode.active} לטיפול</span>
                  <span>${tCollapsed ? '◀' : '▼'}</span>
                </div>
              </div>
              ${tNode.active >= 2 ? `
                <div class="bg-amber-50 border border-amber-200/90 text-amber-950 text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5">
                  <span>⚡</span>
                  <span>ריכוז בנסיעה אחת: <b>${tNode.active} ${escapeHtml(moLbl('tasks', 'משימות'))} פעילות</b> ב-${gardensWithActive} ${escapeHtml(moLbl('sites', 'יעדים'))} ביישוב ${escapeHtml(tNode.town)}</span>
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
            const gCollapsed = hasSearchFilter ? false : isGardenCollapsed(gardenCollapseKey);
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
                          ✏️ עריכה / ${escapeHtml(moLbl('contactFileTitle', 'כרטיס אתר'))}
                        </button>
                      ` : ''}
                    </div>
                  ` : ''}
                  ${buildBuildingFileHtml(gNode.garden)}

                  <div class="grid ${isManagerMode() ? 'grid-cols-4' : 'grid-cols-3'} gap-1.5">
                    <a href="${nav.wazeUrl}" target="_blank" class="bg-sky-50 hover:bg-sky-100 text-sky-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-sky-200 transition">
                      <span>🧭</span>
                      <span>Waze</span>
                    </a>
                    <a href="${nav.mapsUrl}" target="_blank" class="bg-indigo-50 hover:bg-indigo-100 text-indigo-900 font-extrabold text-xs py-2 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-indigo-200 transition">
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
                      <a href="${nav.wazeUrl}" target="_blank" title="נווט ב-Waze" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold px-2 py-1.5 rounded-lg transition">🧭</a>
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
          <a href="${nav.wazeUrl}" target="_blank" class="bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs py-2.5 px-1.5 rounded-xl flex items-center justify-center gap-1 border border-sky-200/80 transition">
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

  const doneCount = scoped.filter(t => t.status === 'טופלה').length;
  const totalCount = scoped.length;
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

function resolveGardenMapPointBase(g) {
  if (!g) return null;
  if (typeof g.lat === 'number' && typeof g.lng === 'number' && isFinite(g.lat) && isFinite(g.lng)) {
    return { lat: g.lat, lng: g.lng, precision: 'gps', spreadKey: '' };
  }
  const addr = String(g.address || '').trim();
  const coordMatch = addr.match(/(-?\d{2}\.\d+)\s*,\s*(-?\d{2}\.\d+)/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    if (lat > 29 && lat < 34 && lng > 34 && lng < 36.2) {
      return { lat, lng, precision: 'gps', spreadKey: '' };
    }
  }
  const hit = lookupIsraeliTownCoord(g.town, g.address, g.name, g.region);
  if (hit) {
    return { lat: hit.lat, lng: hit.lng, precision: hit.precision, spreadKey: `${hit.lat.toFixed(4)},${hit.lng.toFixed(4)}` };
  }
  return null;
}

// 2D Monotone Chain Convex Hull + Outward Padding + Chaikin Smoothing for Organic Pastel Territories
function computeConvexHull2D(pts) {
  if (pts.length <= 2) return pts.slice();
  const sorted = pts.slice().sort((a, b) => (a[1] !== b[1] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o, a, b) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const lower = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function buildOrganicTerritoryPolygon(latLngPoints) {
  if (!latLngPoints || latLngPoints.length === 0) return null;

  // Deduplicate very close points for hull stability
  const uniquePts = [];
  latLngPoints.forEach(p => {
    if (!uniquePts.some(u => Math.abs(u[0] - p[0]) < 0.0005 && Math.abs(u[1] - p[1]) < 0.0005)) {
      uniquePts.push(p);
    }
  });

  if (!uniquePts.length) return null;

  // Minkowski sum of Convex Hull with a geographic circle (rounded buffer):
  // Mathematically guarantees EVERY site (including sharp outermost tips like Shavei Shomron)
  // sits strictly INSIDE the shaded region with smooth rounded corners and ZERO inward corner-cutting!
  const baseHull = uniquePts.length >= 3 ? computeConvexHull2D(uniquePts) : uniquePts;
  const padKm = uniquePts.length === 1 ? 2.6 : 2.3;
  const circleSteps = 16;
  const bufferedPts = [];

  for (let i = 0; i < baseHull.length; i++) {
    const lat = baseHull[i][0];
    const lng = baseHull[i][1];
    const padLat = padKm / 111.0;
    const padLng = padKm / (111.0 * Math.max(0.25, Math.cos((lat * Math.PI) / 180)));
    for (let k = 0; k < circleSteps; k++) {
      const ang = (k / circleSteps) * Math.PI * 2;
      bufferedPts.push([
        lat + padLat * Math.sin(ang),
        lng + padLng * Math.cos(ang)
      ]);
    }
  }

  return computeConvexHull2D(bufferedPts);
}

function scheduleAdminNationalMapRender(shouldFitBounds = false) {
  if (_adminMapRenderTimer) clearTimeout(_adminMapRenderTimer);
  _adminMapRenderTimer = setTimeout(() => {
    _adminMapRenderTimer = null;
    if (currentRole !== 'admin' || !isManagerMode()) return;
    initOrUpdateAdminNationalMap(shouldFitBounds);
  }, 80);
}

let _adminMapTileFailCount = 0;

function getTileLayerConfigForMode(mode) {
  if (mode === 'sat') {
    return {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      opts: { maxZoom: 19, attribution: 'Esri Satellite' },
      btnLabel: '🛰️ לוויין',
      isLightFilter: false,
      fallbackUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    };
  }
  if (mode === 'osm') {
    return {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      opts: { maxZoom: 19, attribution: '© OpenStreetMap' },
      btnLabel: '🛣️ רחובות',
      isLightFilter: false,
      fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
    };
  }
  if (mode === 'esri') {
    return {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      opts: { maxZoom: 19, attribution: 'Esri World Street Map' },
      btnLabel: '🗺️ רחובות 2',
      isLightFilter: true,
      fallbackUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    };
  }
  // Default 'light': Free OpenStreetMap (Hebrew labels, no API key) with soft pastel-friendly light filter
  return {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    opts: { maxZoom: 19, attribution: '© OpenStreetMap' },
    btnLabel: '🗺️ בהיר',
    isLightFilter: true,
    fallbackUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
  };
}

function applyAdminMapTileLayer(forceUrl = '') {
  if (!adminMapInstance || !window.L) return;
  const cfg = getTileLayerConfigForMode(adminMapTileMode);
  if (adminMapTileLayer) {
    adminMapInstance.removeLayer(adminMapTileLayer);
  }
  const mapEl = document.getElementById('adminNationalMapCanvas');
  if (mapEl) {
    mapEl.classList.toggle('perach-map-tiles-light', Boolean(cfg.isLightFilter));
  }
  _adminMapTileFailCount = 0;
  const activeUrl = forceUrl || cfg.url;
  adminMapTileLayer = window.L.tileLayer(activeUrl, cfg.opts).addTo(adminMapInstance);

  // Automatic failover if primary tile server fails to load
  if (!forceUrl && cfg.fallbackUrl) {
    adminMapTileLayer.on('tileerror', () => {
      _adminMapTileFailCount++;
      if (_adminMapTileFailCount === 4) {
        applyAdminMapTileLayer(cfg.fallbackUrl);
      }
    });
  }

  const btn = document.getElementById('adminMapTileBtn');
  if (btn) btn.textContent = cfg.btnLabel;
}

function cycleAdminMapTileLayer() {
  const order = ['light', 'osm', 'sat'];
  const idx = order.indexOf(adminMapTileMode);
  adminMapTileMode = order[(idx + 1) % order.length];
  applyAdminMapTileLayer();
}

function setAdminMapStatusFilter(mode) {
  adminMapStatusFilter = mode;
  ['all', 'open', 'urgent'].forEach(m => {
    const btn = document.getElementById('amf-' + m);
    if (!btn) return;
    if (m === mode) {
      btn.className = m === 'urgent'
        ? 'px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-600 text-white shadow-2xs whitespace-nowrap transition'
        : 'px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-teal-700 text-white shadow-2xs whitespace-nowrap transition';
    } else {
      btn.className = m === 'urgent'
        ? 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-rose-700 border border-rose-200 whitespace-nowrap transition'
        : 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-slate-700 border border-slate-200 whitespace-nowrap transition';
    }
  });
  initOrUpdateAdminNationalMap(false);
}

function setAdminMapManagerFilter(mgrId) {
  adminMapManagerFilter = (adminMapManagerFilter === mgrId && mgrId !== 'ALL') ? 'ALL' : mgrId;
  initOrUpdateAdminNationalMap(true);
}

function toggleAdminMapZones() {
  adminMapShowZones = !adminMapShowZones;
  const btn = document.getElementById('adminMapZonesToggleBtn');
  if (btn) {
    btn.textContent = adminMapShowZones ? '🎨 אזורי צבע: פעיל' : '🎨 אזורי צבע: כבוי';
    btn.className = adminMapShowZones
      ? 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-teal-50 text-teal-900 border border-teal-300 transition'
      : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-500 border border-slate-200 transition';
  }
  initOrUpdateAdminNationalMap(false);
}

function setAdminMapFullscreen(val) {
  adminMapFullscreen = Boolean(val);
  const card = document.getElementById('adminNationalMapCard');
  const lbl = document.getElementById('adminMapExpandLabel');
  const btn = document.getElementById('adminMapExpandBtn');
  if (card) {
    card.classList.toggle('perach-map-fullscreen', adminMapFullscreen);
  }
  document.body.style.overflow = adminMapFullscreen ? 'hidden' : '';
  if (lbl) lbl.textContent = adminMapFullscreen ? 'צמצם מפה' : 'הרחב מפה';
  if (btn) {
    const iconSpan = btn.querySelector('span:first-child');
    if (iconSpan) iconSpan.textContent = adminMapFullscreen ? '✕' : '⛶';
    btn.className = adminMapFullscreen
      ? 'bg-amber-300 hover:bg-amber-200 active:scale-95 text-slate-950 text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1 transition'
      : 'bg-white hover:bg-amber-50 active:scale-95 text-teal-950 text-xs font-extrabold px-3 py-1.5 rounded-xl shadow-sm flex items-center gap-1 transition';
  }
  if (adminMapInstance) {
    setTimeout(() => {
      adminMapInstance.invalidateSize(true);
    }, 120);
  }
}

function toggleAdminMapFullscreen() {
  setAdminMapFullscreen(!adminMapFullscreen);
}

function buildAdminMapDataset() {
  // Pre-index active tickets by garden ID and label
  const activeByGardenId = new Map();
  const activeByLabel = new Map();
  const totalOpenAll = [];

  tickets.forEach(t => {
    if (t.status === 'טופלה') return;
    totalOpenAll.push(t);
    const ctx = resolveTicketContext(t);
    if (ctx.garden && ctx.garden.id) {
      let arr = activeByGardenId.get(ctx.garden.id);
      if (!arr) { arr = []; activeByGardenId.set(ctx.garden.id, arr); }
      arr.push(t);
    } else {
      const k = t.kindergarten || ctx.displayName || '';
      if (k) {
        let arr = activeByLabel.get(k);
        if (!arr) { arr = []; activeByLabel.set(k, arr); }
        arr.push(t);
      }
    }
  });

  const searchable = getAllSearchableGardens();
  const rawPoints = [];
  let unmappedCount = 0;

  searchable.forEach(g => {
    const base = resolveGardenMapPointBase(g);
    if (!base) {
      unmappedCount++;
      return;
    }

    const activeTks = g._fromTicket
      ? (activeByLabel.get(g._rawKindergarten || g.name) || [])
      : (activeByGardenId.get(g.id) || []);

    const sortedActive = sortTicketsByMode(activeTks, 'priority_desc');
    const urgentCount = sortedActive.filter(t => t.priority === 'דחופה').length;
    const mgr = getPrimaryManagerForRegionOnMap(g.region);
    const managerId = mgr ? mgr.id : '__UNASSIGNED__';
    const managerName = mgr ? mgr.name : 'ללא מנהל משויך';
    const theme = getManagerMapTheme(managerId);

    rawPoints.push({
      g,
      baseLat: base.lat,
      baseLng: base.lng,
      lat: base.lat,
      lng: base.lng,
      precision: base.precision,
      spreadKey: base.spreadKey,
      activeTickets: sortedActive,
      openCount: sortedActive.length,
      urgentCount,
      managerId,
      managerName,
      theme
    });
  });

  // Deterministic golden-angle spiral spread for non-GPS institutions sharing the same town center
  const buckets = new Map();
  rawPoints.forEach(p => {
    if (!p.spreadKey) return;
    let arr = buckets.get(p.spreadKey);
    if (!arr) { arr = []; buckets.set(p.spreadKey, arr); }
    arr.push(p);
  });

  buckets.forEach(arr => {
    if (arr.length <= 1) return;
    arr.sort((a, b) => String(a.g.id || '').localeCompare(String(b.g.id || '')));
    const goldenAngle = 2.399963229728653; // ~137.5 deg
    arr.forEach((p, idx) => {
      const r = 0.0022 + 0.00145 * Math.sqrt(idx + 1);
      const angle = idx * goldenAngle;
      p.lat = p.baseLat + Math.cos(angle) * r;
      p.lng = p.baseLng + Math.sin(angle) * r * 1.18;
    });
  });

  return { points: rawPoints, unmappedCount };
}

function buildAdminMapPopupHtml(pt) {
  const g = pt.g;
  const label = gardenDisplayTitle(g);
  const addrLine = formatGardenAddressInline(g, g.town);
  const nav = buildNavigationInfo(g, label, g.town);
  const inRoute = (!g._fromTicket && g.id) ? isGardenInDailyRoute(g.id) : false;
  const theme = pt.theme;
  const hasGeoAddr = Boolean(!g._fromTicket && g.id && g.address && String(g.address).trim() && String(g.address).trim() !== 'בבנייה' && isManagerMode());
  const isOutOfTownPin = Boolean(pt.precision === 'gps' && typeof isGardenPinOutOfTown === 'function' && isGardenPinOutOfTown(g));
  const precisionNote = pt.precision === 'gps'
    ? (isOutOfTownPin
        ? `<div class="flex items-center gap-1.5 flex-wrap"><span class="text-[10px] font-extrabold text-rose-700">⚠️ מיקום חורג מהיישוב!</span>${hasGeoAddr ? `<button type="button" onclick="geocodeSingleGardenFromMap('${escapeAttr(g.id)}')" class="text-[10px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white px-1.5 py-0.5 rounded-md shadow-2xs transition">🔧 תקן מיקום</button>` : ''}</div>`
        : `<div class="flex items-center gap-1.5 flex-wrap"><span class="text-[10px] font-bold text-emerald-800">📡 מיקום GPS מדויק</span>${hasGeoAddr ? `<button type="button" onclick="geocodeSingleGardenFromMap('${escapeAttr(g.id)}')" class="text-[10px] font-bold bg-white/80 hover:bg-sky-50 text-slate-600 border border-slate-300 px-1.5 py-0.5 rounded-md transition">🔄 דייק מחדש</button>` : ''}</div>`)
    : `<div class="flex items-center gap-1.5 flex-wrap"><span class="text-[10px] font-semibold text-slate-500">📍 מיקום לפי יישוב</span>${hasGeoAddr ? `<button type="button" onclick="geocodeSingleGardenFromMap('${escapeAttr(g.id)}')" class="text-[10px] font-extrabold bg-white hover:bg-sky-50 text-sky-800 border border-sky-300 px-1.5 py-0.5 rounded-md shadow-2xs transition">🔍 דייק עכשיו</button>` : ''}</div>`;

  const ticketsHtml = pt.openCount > 0
    ? `
      <div class="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
        ${pt.activeTickets.slice(0, 5).map(t => `
          <button type="button" onclick="openWorkModal('${escapeAttr(t.id)}')" class="w-full text-right bg-slate-50 hover:bg-teal-50 border border-slate-200 hover:border-teal-400 rounded-xl px-2.5 py-1.5 transition block">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-extrabold text-slate-900 truncate">${t.priority === 'דחופה' ? '🔴 ' : (t.priority === 'גבוהה' ? '🟠 ' : '🟢 ')}${escapeHtml(t.title)}</span>
              <span class="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">${escapeHtml(moStatusLbl(t.status))}</span>
            </div>
            <div class="text-[10px] text-slate-500 font-semibold mt-0.5">${escapeHtml(t.id)} • 👷 ${escapeHtml(t.assigned_to || 'לא משויך')}</div>
          </button>
        `).join('')}
        ${pt.openCount > 5 ? `<div class="text-center text-[10px] font-extrabold text-teal-800 pt-0.5">+ עוד ${pt.openCount - 5} ${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות</div>` : ''}
      </div>
    `
    : `<div class="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-2.5 py-2 text-[11px] font-extrabold text-center">✅ אין ${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות ב${escapeHtml(moLbl('siteShort', 'יעד'))} זה</div>`;

  const coList = Array.isArray(pt.coLocatedPoints) && pt.coLocatedPoints.length > 1 ? pt.coLocatedPoints : [];
  const curKey = getAdminMapPointKey(pt);
  const coLocatedSwitcherHtml = coList.length > 1
    ? `
      <div class="px-3 py-2 bg-slate-900 text-white border-b border-slate-700 space-y-1.5">
        <div class="flex items-center justify-between gap-2 pl-6">
          <span class="text-[10.5px] font-extrabold text-amber-300">🏢 ${coList.length} מבנים באותה כתובת</span>
          <button type="button" onclick="zoomToAdminMapCluster(${pt.baseLat.toFixed(6)}, ${pt.baseLng.toFixed(6)})" class="text-[10px] font-extrabold bg-white/15 hover:bg-white/25 text-white px-2 py-0.5 rounded-md transition">🔎 התמקד</button>
        </div>
        <div class="flex flex-wrap gap-1">
          ${coList.map(cp => {
            const cpKey = getAdminMapPointKey(cp);
            const isCur = cpKey === curKey;
            const cpTitle = gardenDisplayTitle(cp.g);
            const dotColor = cp.urgentCount > 0 ? '#ef4444' : (cp.openCount > 0 ? '#14b8a6' : '#94a3b8');
            return `<button type="button" onclick="switchAdminMapPopupToSite('${escapeAttr(cpKey)}')" class="text-[10.5px] font-extrabold px-2 py-1 rounded-lg border transition flex items-center gap-1 ${isCur ? 'bg-white text-slate-950 border-white shadow-xs' : 'bg-white/10 hover:bg-white/20 text-white border-white/20'}">
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${dotColor};"></span>
              <span class="truncate max-w-[130px]">${escapeHtml(cpTitle)}</span>
              <span class="px-1 rounded text-[9.5px] ${isCur ? 'bg-slate-200 text-slate-900' : 'bg-black/30 text-white'}">${cp.openCount}</span>
            </button>`;
          }).join('')}
        </div>
      </div>
    `
    : '';

  return `
    <div style="font-family:'Heebo',sans-serif; direction:rtl;">
      ${coLocatedSwitcherHtml}
      <div class="px-3.5 py-2.5 border-b" style="background:${theme.badgeBg}; border-color:${theme.badgeBorder};">
        <div class="flex items-center gap-1.5 flex-wrap pl-5">
          <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full" style="background:${theme.stroke}; color:#ffffff;">👔 ${escapeHtml(pt.managerName)} • ${escapeHtml(g.region || 'כללי')}</span>
        </div>
        <div class="text-sm font-extrabold text-slate-950 mt-1 leading-snug">${moSiteIcon()} ${escapeHtml(label)}</div>
        <div class="text-[11px] font-semibold text-slate-700 mt-0.5">📍 ${escapeHtml(addrLine)}</div>
        <div class="mt-0.5">${precisionNote}</div>
      </div>

      <div class="p-3 space-y-2.5 bg-white">
        <div class="flex items-center justify-between text-[11px] font-extrabold">
          <span class="text-slate-700">${escapeHtml(moLbl('tasks', 'משימות'))} פתוחות (${pt.openCount})</span>
          ${pt.urgentCount > 0 ? `<span class="bg-rose-600 text-white px-2 py-0.5 rounded-full text-[10px]">🔴 ${pt.urgentCount} דחופות</span>` : ''}
        </div>

        ${ticketsHtml}

        <div class="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-100">
          <a href="${nav.wazeUrl}" target="_blank" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold py-1.5 px-2 rounded-xl text-center transition">🧭 נווט Waze</a>
          ${(!g._fromTicket && g.id) ? `
            <button type="button" onclick="toggleGardenInDailyRoute('${escapeAttr(g.id)}'); initOrUpdateAdminNationalMap(false);" class="${inRoute ? 'bg-teal-700 text-white border-teal-700' : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200'} border text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition">${inRoute ? `✅ ב${escapeHtml(moLbl('routeShort', 'מסלול'))}` : `🚐 ל${escapeHtml(moLbl('routeShort', 'מסלול'))}`}</button>
          ` : `
            <button type="button" onclick="openMultiWhatsAppReportForGarden('', '${escapeAttr(label)}')" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition">💬 דווח מוסד</button>
          `}
          <button type="button" onclick="openNewTicketForGarden('${escapeAttr(g._fromTicket ? '' : g.id)}', '${escapeAttr(label)}', '${escapeAttr(g.town || '')}', '${escapeAttr(g.region || '')}')" class="bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition">+ ${escapeHtml(moLbl('task', 'משימה'))}</button>
          <button type="button" onclick="openMultiWhatsAppReportForGarden('${escapeAttr(g._fromTicket ? '' : g.id)}', '${escapeAttr(label)}')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition">💬 וואטסאפ</button>
        </div>
      </div>
    </div>
  `;
}

function renderAdminMapManagerLegend(allPoints) {
  const legendEl = document.getElementById('adminMapManagerLegend');
  if (!legendEl) return;

  const statsByMgr = new Map();
  let totalOpen = 0;
  let totalUrgent = 0;

  allPoints.forEach(p => {
    totalOpen += p.openCount;
    totalUrgent += p.urgentCount;
    const cur = statsByMgr.get(p.managerId) || { gardens: 0, open: 0, urgent: 0 };
    cur.gardens++;
    cur.open += p.openCount;
    cur.urgent += p.urgentCount;
    statsByMgr.set(p.managerId, cur);
  });

  const allActive = adminMapManagerFilter === 'ALL';
  let html = `
    <button type="button" onclick="setAdminMapManagerFilter('ALL')" class="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border-2 transition flex items-center gap-1.5 ${allActive ? 'bg-slate-900 text-white border-slate-900 shadow-xs' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'}">
      <span>🌍 כל הארץ</span>
      <span class="px-1.5 py-0.2 rounded-full text-[10px] ${allActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}">${totalOpen}</span>
    </button>
  `;

  areaManagersList.forEach(m => {
    const theme = getManagerMapTheme(m.id);
    const st = statsByMgr.get(m.id) || { gardens: 0, open: 0, urgent: 0 };
    const isSelected = adminMapManagerFilter === m.id;
    const regTxt = m.region === 'ALL' ? 'ארצי' : m.region;
    html += `
      <button type="button" onclick="setAdminMapManagerFilter('${escapeAttr(m.id)}')" style="background:${isSelected ? theme.stroke : theme.badgeBg}; color:${isSelected ? '#ffffff' : theme.badgeText}; border-color:${isSelected ? theme.stroke : theme.badgeBorder};" class="shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border-2 transition flex items-center gap-1.5 shadow-2xs">
        <span class="w-2.5 h-2.5 rounded-full inline-block shrink-0" style="background:${isSelected ? '#ffffff' : theme.stroke};"></span>
        <span>${escapeHtml(m.name)}</span>
        <span class="opacity-80 font-bold">(${escapeHtml(regTxt)})</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold" style="background:${isSelected ? 'rgba(255,255,255,0.25)' : '#ffffff'}; color:${isSelected ? '#ffffff' : theme.stroke};">${st.open}</span>
        ${st.urgent > 0 ? `<span class="w-2 h-2 rounded-full bg-rose-500 inline-block" title="${st.urgent} דחופות"></span>` : ''}
      </button>
    `;
  });

  if (statsByMgr.has('__UNASSIGNED__')) {
    const st = statsByMgr.get('__UNASSIGNED__');
    const isSelected = adminMapManagerFilter === '__UNASSIGNED__';
    html += `
      <button type="button" onclick="setAdminMapManagerFilter('__UNASSIGNED__')" class="shrink-0 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border-2 transition flex items-center gap-1.5 ${isSelected ? 'bg-slate-700 text-white border-slate-700' : 'bg-slate-100 text-slate-700 border-slate-300'}">
        <span class="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block"></span>
        <span>ללא מנהל</span>
        <span class="px-1.5 py-0.2 rounded-full text-[10px] bg-white text-slate-800">${st.open}</span>
      </button>
    `;
  }

  legendEl.innerHTML = html;

  // Also update geocode button visibility/counter (includes missing GPS + misplaced out-of-town pins!)
  const geoBtn = document.getElementById('adminMapGeocodeBtn');
  if (geoBtn && !adminMapGeocodeRunning) {
    const { badPinIds, missingIds } = getGeocodeTargetIdsForMap();
    const badPinsCount = badPinIds.length;
    const missingPinsCount = missingIds.length;
    const totalNeed = missingPinsCount + badPinsCount;
    if (badPinsCount > 0) {
      geoBtn.textContent = `🔧 תקן ודייק כתובות (${totalNeed} • ${badPinsCount} שגויים)`;
      geoBtn.disabled = false;
      geoBtn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 shadow-2xs transition';
    } else if (missingPinsCount > 0) {
      geoBtn.textContent = `📍 דייק כתובות (${missingPinsCount})`;
      geoBtn.disabled = false;
      geoBtn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-300 transition';
    } else {
      geoBtn.textContent = '✅ כל הכתובות מדויקות';
      geoBtn.disabled = true;
      geoBtn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default';
    }
  }
}

async function initOrUpdateAdminNationalMap(shouldFitBounds = false) {
  const mapEl = document.getElementById('adminNationalMapCanvas');
  const loadingEl = document.getElementById('adminMapLoadingOverlay');
  if (!mapEl) return;
  if (window.BillingEngine && !window.BillingEngine.canUseFeature('national_map', false)) {
    if (loadingEl) {
      const en = isEnUi();
      loadingEl.innerHTML = `
        <div class="text-2xl">🗺️🔒</div>
        <div class="text-xs font-extrabold text-slate-800">${en ? 'Operations Command Map is available on Business & Enterprise plans' : 'מפת השליטה האזורית זמינה החל מחבילת "עסקים וצוותים"'}</div>
        <button type="button" onclick="BillingEngine.openBillingModal()" class="bg-teal-700 hover:bg-teal-800 text-white text-xs font-extrabold px-4 py-2 rounded-xl shadow-sm mt-1">${en ? 'Upgrade Plan' : 'צפה בחבילות ושדרג'}</button>
      `;
      loadingEl.classList.remove('hidden');
    }
    return;
  }

  try {
    const L = await ensureLeafletLoaded();
    if (!adminMapInstance) {
      adminMapInstance = L.map(mapEl, {
        center: isEnUi() ? [40.7128, -74.0060] : [31.95, 34.95],
        zoom: isEnUi() ? 10 : 9,
        zoomControl: true,
        attributionControl: true
      });
      applyAdminMapTileLayer();
      adminMapZonesLayer = L.layerGroup().addTo(adminMapInstance);
      adminMapMarkersLayer = L.layerGroup().addTo(adminMapInstance);
    }

    if (loadingEl) loadingEl.classList.add('hidden');

    const { points: allPoints, unmappedCount } = buildAdminMapDataset();
    renderAdminMapManagerLegend(allPoints);

    const unmappedHint = document.getElementById('adminMapUnmappedHint');
    if (unmappedHint) {
      if (unmappedCount > 0) {
        unmappedHint.textContent = `(${unmappedCount} ${moLbl('sites', 'יעדים')} ללא יישוב/כתובת)`;
        unmappedHint.classList.remove('hidden');
      } else {
        unmappedHint.classList.add('hidden');
      }
    }

    // Filter points according to active manager & status filters
    const visiblePoints = allPoints.filter(p => {
      if (adminMapManagerFilter !== 'ALL' && p.managerId !== adminMapManagerFilter) return false;
      if (adminMapStatusFilter === 'open' && p.openCount === 0) return false;
      if (adminMapStatusFilter === 'urgent' && p.urgentCount === 0) return false;
      return true;
    });

    const visOpenCount = visiblePoints.reduce((s, p) => s + p.openCount, 0);
    const visUrgentCount = visiblePoints.reduce((s, p) => s + p.urgentCount, 0);
    const statsBadge = document.getElementById('adminMapStatsBadge');
    if (statsBadge) {
      statsBadge.textContent = `${visiblePoints.length} ${moLbl('sites', 'יעדים')} • ${visOpenCount} פעילות${visUrgentCount > 0 ? ` • 🔴 ${visUrgentCount} דחופות` : ''}`;
    }

    adminMapZonesLayer.clearLayers();
    adminMapMarkersLayer.clearLayers();

    // 1. Draw Soft Pastel Territories per Region/Manager
    if (adminMapShowZones) {
      // Group allPoints (filtered by manager if manager filter active) by region so territory shapes stay complete even when filtering open/urgent tickets
      const zoneBuckets = new Map();
      allPoints.forEach(p => {
        if (adminMapManagerFilter !== 'ALL' && p.managerId !== adminMapManagerFilter) return;
        const regKey = `${p.managerId}::${p.g.region || 'כללי'}`;
        if (!zoneBuckets.has(regKey)) {
          zoneBuckets.set(regKey, {
            region: p.g.region || 'כללי',
            managerId: p.managerId,
            managerName: p.managerName,
            theme: p.theme,
            coords: [],
            openCount: 0,
            gardenCount: 0
          });
        }
        const zb = zoneBuckets.get(regKey);
        zb.coords.push([p.lat, p.lng]);
        zb.openCount += p.openCount;
        zb.gardenCount++;
      });

      const placedZoneLabels = [];
      zoneBuckets.forEach(zb => {
        const polyPts = buildOrganicTerritoryPolygon(zb.coords);
        let centroid = [zb.coords[0][0], zb.coords[0][1]];

        if (polyPts && polyPts.length >= 3) {
          const poly = L.polygon(polyPts, {
            color: zb.theme.stroke,
            weight: adminMapManagerFilter === zb.managerId ? 3 : 2,
            opacity: 0.74,
            dashArray: adminMapManagerFilter === zb.managerId ? null : '6, 5',
            fillColor: zb.theme.fill,
            fillOpacity: adminMapManagerFilter === zb.managerId ? 0.32 : 0.22,
            smoothFactor: 1.5
          }).addTo(adminMapZonesLayer);

          poly.on('click', () => {
            if (zb.managerId !== '__UNASSIGNED__') {
              setAdminMapManagerFilter(zb.managerId);
            }
          });
          const boundsCenter = poly.getBounds().getCenter();
          centroid = [boundsCenter.lat, boundsCenter.lng];
        } else if (zb.coords.length === 1) {
          const circ = L.circle(zb.coords[0], {
            radius: 3200,
            color: zb.theme.stroke,
            weight: 2,
            opacity: 0.7,
            dashArray: '5, 5',
            fillColor: zb.theme.fill,
            fillOpacity: 0.24
          }).addTo(adminMapZonesLayer);
          circ.on('click', () => {
            if (zb.managerId !== '__UNASSIGNED__') {
              setAdminMapManagerFilter(zb.managerId);
            }
          });
          centroid = [zb.coords[0][0], zb.coords[0][1]];
        }

        // Anti-overlap nudge so nearby region labels (e.g. Elad & Elad/Rosh HaAyin) don't collide
        for (let attempt = 0; attempt < 5; attempt++) {
          const tooClose = placedZoneLabels.some(prev =>
            Math.abs(prev[0] - centroid[0]) < 0.032 && Math.abs(prev[1] - centroid[1]) < 0.09
          );
          if (!tooClose) break;
          centroid[0] += (attempt % 2 === 0 ? 0.034 : -0.034) * Math.ceil((attempt + 1) / 2);
        }
        placedZoneLabels.push(centroid);

        const shortMgr = zb.managerId === '__UNASSIGNED__' ? 'ללא מנהל' : zb.managerName;

        // Subtle Floating Pastel Territory Pill Label
        const labelHtml = `
          <div style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap; transform:translate(-50%,-50%); background:${zb.theme.badgeBg}; color:${zb.theme.badgeText}; border:1.5px solid ${zb.theme.stroke}; padding:1.5px 7px; border-radius:9999px; font-family:'Heebo',sans-serif; font-size:10.5px; font-weight:800; box-shadow:0 2px 8px rgba(15,23,42,0.16); opacity:0.95;">
            <span>👔 ${escapeHtml(shortMgr)}</span>
            <span style="opacity:0.78;">• ${escapeHtml(zb.region)}</span>
            ${zb.openCount > 0 ? `<span style="background:${zb.theme.stroke}; color:#fff; padding:0 5px; border-radius:999px; font-size:10px;">${zb.openCount}</span>` : ''}
          </div>
        `;
        L.marker(centroid, {
          interactive: false,
          zIndexOffset: -100,
          icon: L.divIcon({
            className: 'perach-zone-pill',
            html: labelHtml,
            iconSize: [0, 0]
          })
        }).addTo(adminMapZonesLayer);
      });
    }

    // 2. Detect Co-Located Buildings (exact same address / within ~35m) & Micro-Spread Them Cleanly
    adminMapMarkersByKey = new Map();
    visiblePoints.forEach(p => {
      p.coLocatedPoints = [p];
      if (p.precision === 'gps') {
        p.lat = p.baseLat;
        p.lng = p.baseLng;
      }
    });

    const gpsClusterVisited = new Set();
    const SAME_ADDR_DIST_DEG = 0.00032; // ~35 meters
    for (let i = 0; i < visiblePoints.length; i++) {
      if (gpsClusterVisited.has(i)) continue;
      const seed = visiblePoints[i];
      if (seed.precision !== 'gps') continue;
      const clusterIndices = [i];
      gpsClusterVisited.add(i);

      for (let j = i + 1; j < visiblePoints.length; j++) {
        if (gpsClusterVisited.has(j)) continue;
        const cand = visiblePoints[j];
        if (cand.precision !== 'gps') continue;
        if (Math.abs(cand.baseLat - seed.baseLat) <= SAME_ADDR_DIST_DEG &&
            Math.abs(cand.baseLng - seed.baseLng) <= SAME_ADDR_DIST_DEG * 1.2) {
          clusterIndices.push(j);
          gpsClusterVisited.add(j);
        }
      }

      if (clusterIndices.length > 1) {
        const clusterPts = clusterIndices.map(idx => visiblePoints[idx]);
        clusterPts.sort((a, b) => {
          if (b.urgentCount !== a.urgentCount) return b.urgentCount - a.urgentCount;
          if (b.openCount !== a.openCount) return b.openCount - a.openCount;
          return gardenDisplayTitle(a.g).localeCompare(gardenDisplayTitle(b.g), 'he');
        });
        const cLat = clusterPts.reduce((s, p) => s + p.baseLat, 0) / clusterPts.length;
        const cLng = clusterPts.reduce((s, p) => s + p.baseLng, 0) / clusterPts.length;
        const n = clusterPts.length;
        const rLat = n === 2 ? 0.00024 : (n <= 4 ? 0.00028 : 0.00034);
        const rLng = rLat / Math.max(0.25, Math.cos((cLat * Math.PI) / 180));

        // Draw subtle dashed ring at the shared lot center so co-located pins visually connect when zoomed in
        L.circleMarker([cLat, cLng], {
          radius: 4,
          color: '#334155',
          weight: 1.5,
          fillColor: '#ffffff',
          fillOpacity: 0.9,
          interactive: false
        }).addTo(adminMapMarkersLayer);

        clusterPts.forEach((p, idx) => {
          p.coLocatedPoints = clusterPts;
          const angle = (n === 2) ? (idx === 0 ? 0 : Math.PI) : ((idx / n) * Math.PI * 2 - Math.PI / 2);
          p.lat = cLat + rLat * Math.sin(angle);
          p.lng = cLng + rLng * Math.cos(angle);

          L.polyline([[cLat, cLng], [p.lat, p.lng]], {
            color: '#475569',
            weight: 1.5,
            dashArray: '3, 3',
            opacity: 0.65,
            interactive: false
          }).addTo(adminMapMarkersLayer);
        });
      }
    }

    // 3. Draw Institution Markers (ordered so quiet pins sit underneath active & urgent pins)
    const orderedMarkers = visiblePoints.slice().sort((a, b) => {
      if (a.urgentCount !== b.urgentCount) return a.urgentCount - b.urgentCount;
      return a.openCount - b.openCount;
    });

    orderedMarkers.forEach(pt => {
      const hasOpen = pt.openCount > 0;
      const hasUrgent = pt.urgentCount > 0;
      const theme = pt.theme;
      const coCount = Array.isArray(pt.coLocatedPoints) ? pt.coLocatedPoints.length : 1;
      const stackBadgeHtml = coCount > 1
        ? `<span style="position:absolute; bottom:-5px; left:-6px; min-width:16px; height:15px; padding:0 3.5px; border-radius:9999px; background:#0f172a; color:#fde68a; border:1.5px solid #ffffff; font-family:'Heebo',sans-serif; font-size:9px; font-weight:800; line-height:12px; display:flex; align-items:center; justify-content:center; box-shadow:0 1px 4px rgba(15,23,42,0.45);">×${coCount}</span>`
        : '';

      let iconHtml = '';
      let size = 18;
      let zOffset = 100;

      if (hasUrgent) {
        size = 34;
        zOffset = 900;
        iconHtml = `
          <div style="position:relative; width:34px; height:34px; display:flex; align-items:center; justify-content:center;">
            <span class="perach-urgent-pulse" style="position:absolute; inset:0; border-radius:9999px; background:#ef4444;"></span>
            <div style="position:relative; width:30px; height:30px; border-radius:9999px; background:#dc2626; border:3px solid #ffffff; box-shadow:0 3px 10px rgba(220,38,38,0.55); color:#ffffff; font-family:'Heebo',sans-serif; font-size:12px; font-weight:800; display:flex; align-items:center; justify-content:center;">
              ${pt.openCount}
            </div>
            <span style="position:absolute; top:-2px; right:-2px; width:11px; height:11px; border-radius:9999px; background:${theme.stroke}; border:2px solid #ffffff;"></span>
            ${stackBadgeHtml}
          </div>
        `;
      } else if (hasOpen) {
        size = 28;
        zOffset = 500;
        iconHtml = `
          <div style="position:relative; width:28px; height:28px; border-radius:9999px; background:${theme.stroke}; border:2.5px solid #ffffff; box-shadow:0 3px 8px rgba(15,23,42,0.32); color:#ffffff; font-family:'Heebo',sans-serif; font-size:11px; font-weight:800; display:flex; align-items:center; justify-content:center;">
            ${pt.openCount}
            ${stackBadgeHtml}
          </div>
        `;
      } else {
        size = coCount > 1 ? 20 : 16;
        zOffset = coCount > 1 ? 200 : 100;
        iconHtml = `
          <div style="position:relative; width:${size}px; height:${size}px; border-radius:9999px; background:${theme.fill}; border:2px solid ${theme.stroke}; box-shadow:0 1px 4px rgba(15,23,42,0.22); opacity:0.95;">
            ${stackBadgeHtml}
          </div>
        `;
      }

      const marker = L.marker([pt.lat, pt.lng], {
        zIndexOffset: zOffset,
        icon: L.divIcon({
          className: 'perach-map-pin-wrap',
          html: iconHtml,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          popupAnchor: [0, -size / 2 - 2]
        })
      }).addTo(adminMapMarkersLayer);

      marker.bindPopup(() => buildAdminMapPopupHtml(pt), { maxWidth: 320, minWidth: 250 });
      const ptKey = getAdminMapPointKey(pt);
      if (ptKey) adminMapMarkersByKey.set(ptKey, { marker, pt });
    });

    setTimeout(() => {
      if (!adminMapInstance) return;
      adminMapInstance.invalidateSize();
      if (shouldFitBounds || !adminMapHasAutoFitted) {
        adminMapHasAutoFitted = true;
        fitAdminMapToVisible(visiblePoints);
      }
    }, 100);
  } catch (err) {
    if (loadingEl) {
      loadingEl.innerHTML = `
        <div class="text-2xl">⚠️</div>
        <div class="text-xs font-extrabold text-rose-700">לא ניתן היה לטעון את המפה (בדוק חיבור לאינטרנט)</div>
        <button type="button" onclick="adminMapLeafletPromise=null; initOrUpdateAdminNationalMap(true)" class="bg-teal-700 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl mt-1">נסה שוב</button>
      `;
      loadingEl.classList.remove('hidden');
    }
  }
}

function fitAdminMapToVisible(precomputedPoints = null) {
  if (!adminMapInstance || !window.L) return;
  let pts = precomputedPoints;
  if (!pts) {
    const ds = buildAdminMapDataset();
    pts = ds.points.filter(p => {
      if (adminMapManagerFilter !== 'ALL' && p.managerId !== adminMapManagerFilter) return false;
      if (adminMapStatusFilter === 'open' && p.openCount === 0) return false;
      if (adminMapStatusFilter === 'urgent' && p.urgentCount === 0) return false;
      return true;
    });
  }
  if (!pts || !pts.length) {
    adminMapInstance.setView(isEnUi() ? [40.7128, -74.0060] : [31.95, 34.95], isEnUi() ? 10 : 8, { animate: true });
    return;
  }
  if (pts.length === 1) {
    adminMapInstance.flyTo([pts[0].lat, pts[0].lng], 13, { duration: 0.65 });
    return;
  }
  const bounds = window.L.latLngBounds(pts.map(p => [p.lat, p.lng]));
  adminMapInstance.flyToBounds(bounds, { padding: [46, 46], maxZoom: 14, duration: 0.65 });
}

// Optional 1-click free geocoding for institutions that have street addresses without GPS coordinates
function cancelAdminMapGeocode() {
  adminMapGeocodeCancelled = true;
}

async function geocodeSingleGardenFromMap(gardenId) {
  if (!isManagerMode() || !gardenId) return;
  const g = gardensList.find(x => x.id === gardenId);
  if (!g || !g.address) return;
  const wasBadPin = typeof isGardenPinOutOfTown === 'function' && isGardenPinOutOfTown(g);
  const progBox = document.getElementById('adminMapGeocodeProgress');
  const progTxt = document.getElementById('adminMapGeocodeProgressText');
  if (progBox) progBox.classList.remove('hidden');
  if (progTxt) progTxt.textContent = `⏳ מאתר כתובת מדויקת עבור ${gardenDisplayTitle(g)} (${g.address})...`;

  const hit = await geocodeAddressSmart(g.address, g.town, g.name);
  if (hit && isFinite(hit.lat) && isFinite(hit.lng)) {
    g.lat = hit.lat;
    g.lng = hit.lng;
    await persistDirectoryState(null, `עודכן מיקום מדויק: ${gardenDisplayTitle(g)}`);
    if (progTxt) progTxt.textContent = `✅ אותר מיקום מדויק ל-${gardenDisplayTitle(g)}!`;
    initOrUpdateAdminNationalMap(false);
    if (adminMapInstance) {
      adminMapInstance.flyTo([g.lat, g.lng], 16, { duration: 0.7 });
    }
    setTimeout(() => { if (!adminMapGeocodeRunning && progBox) progBox.classList.add('hidden'); }, 3500);
  } else if (wasBadPin) {
    // Wipe wrong out-of-town pin so site immediately jumps back to its real settlement
    g.lat = null;
    g.lng = null;
    await persistDirectoryState(null, `אופס מיקום שגוי והוחזר ליישוב: ${gardenDisplayTitle(g)}`);
    if (progTxt) progTxt.textContent = `✅ הוסר המיקום השגוי — ${gardenDisplayTitle(g)} הוחזר ליישוב ${g.town || ''}!`;
    initOrUpdateAdminNationalMap(true);
    setTimeout(() => { if (!adminMapGeocodeRunning && progBox) progBox.classList.add('hidden'); }, 4500);
  } else {
    if (progTxt) progTxt.textContent = `⚠️ הרחוב "${g.address}" לא מופה עדיין ביישוב זה — ניתן לדקור GPS כשנמצאים במקום.`;
    setTimeout(() => { if (!adminMapGeocodeRunning && progBox) progBox.classList.add('hidden'); }, 4500);
  }
}

function isGardenAddressGeocodeable(g) {
  if (!g || !g.address) return false;
  const addr = String(g.address).trim();
  if (!addr || addr === 'בבנייה') return false;
  if (addr.startsWith('http://') || addr.startsWith('https://')) {
    return Boolean(typeof parseDirectCoordsFromAddress === 'function' && parseDirectCoordsFromAddress(addr));
  }
  return true;
}

function hasValidGardenGps(g) {
  return Boolean(g && typeof g.lat === 'number' && typeof g.lng === 'number' && isFinite(g.lat) && isFinite(g.lng));
}

function getGeocodeTargetIdsForMap() {
  const isVisibleInCurrentFilter = (g) => {
    if (adminMapManagerFilter === 'ALL') return true;
    const mgr = getPrimaryManagerForRegionOnMap(g.region);
    const mId = mgr ? mgr.id : '__UNASSIGNED__';
    return mId === adminMapManagerFilter;
  };

  const badPinVisible = [];
  const badPinOther = [];
  const missingVisible = [];
  const missingOther = [];

  for (let i = 0; i < gardensList.length; i++) {
    const g = gardensList[i];
    if (!g || !g.id) continue;
    const vis = isVisibleInCurrentFilter(g);
    const isBad = typeof isGardenPinOutOfTown === 'function' && isGardenPinOutOfTown(g);
    if (isBad) {
      if (vis) badPinVisible.push(g.id);
      else badPinOther.push(g.id);
      continue;
    }
    if (!hasValidGardenGps(g) && isGardenAddressGeocodeable(g)) {
      if (vis) missingVisible.push(g.id);
      else missingOther.push(g.id);
    }
  }

  // Prioritize currently visible filtered sites FIRST, and misplaced pins before missing pins
  const badPinIds = [...badPinVisible, ...badPinOther];
  const missingIds = [...missingVisible, ...missingOther];
  return {
    badPinIds,
    missingIds,
    orderedTargetIds: [...badPinVisible, ...missingVisible, ...badPinOther, ...missingOther]
  };
}

async function saveGeocodedDirectoryQuietly() {
  const nowIso = new Date().toISOString();
  const payload = [
    { key: 'regions', value: regionsList, updated_at: nowIso },
    { key: 'area_managers', value: areaManagersList, updated_at: nowIso },
    { key: 'gardens', value: gardensList, updated_at: nowIso },
    { key: 'staff', value: staffList, updated_at: nowIso },
    { key: 'gardens_history', value: gardensHistory, updated_at: nowIso }
  ];
  invalidatePerfCaches();
  enqueueOfflineOp({ type: 'upsert_directory', key: 'directory_bundle', payload });
  saveLocalCache();
  await commitOutboxNow();
}

async function geocodeMissingGardenAddresses() {
  if (!isManagerMode() || adminMapGeocodeRunning) return;
  const { badPinIds, missingIds, orderedTargetIds } = getGeocodeTargetIdsForMap();
  if (!orderedTargetIds.length) return;

  const estSec = Math.max(3, Math.ceil(orderedTargetIds.length * 0.6));
  const badNote = badPinIds.length > 0
    ? `\n(כולל ${badPinIds.length} ${moLbl('sites', 'אתרים')} שזוהו במיקום שגוי מחוץ ליישוב ויוחזרו ליישובם)`
    : '';
  if (!confirm(`לאתר קואורדינטות מדויקות ל-${orderedTargetIds.length} ${moLbl('sites', 'אתרים')} לפי כתובות הרחוב שלהם ולשמור בענן?${badNote}\n(לוקח כ-${estSec} שניות — ניתן לעצור בכל רגע)`)) {
    return;
  }

  adminMapGeocodeRunning = true;
  adminMapGeocodeCancelled = false;
  const progBox = document.getElementById('adminMapGeocodeProgress');
  const progTxt = document.getElementById('adminMapGeocodeProgressText');
  const geoBtn = document.getElementById('adminMapGeocodeBtn');
  if (progBox) progBox.classList.remove('hidden');
  if (geoBtn) {
    geoBtn.disabled = true;
    geoBtn.textContent = '⏳ מדייק כתובות...';
  }

  let updatedCount = 0;
  let resetBadCount = 0;
  let unsavedCount = 0;
  const failedNames = [];

  try {
    for (let i = 0; i < orderedTargetIds.length; i++) {
      if (adminMapGeocodeCancelled) break;
      const gId = orderedTargetIds[i];
      // Always fetch the LIVE record from gardensList by ID (never a stale detached reference!)
      const g = gardensList.find(x => x.id === gId);
      if (!g) continue;

      const wasBadPin = typeof isGardenPinOutOfTown === 'function' && isGardenPinOutOfTown(g);
      if (progTxt) {
        progTxt.textContent = `⏳ מאתר (${i + 1}/${orderedTargetIds.length}) • ✅ דוקרו ${updatedCount}${resetBadCount ? ` • 🔧 תוקנו ${resetBadCount}` : ''} • ${gardenDisplayTitle(g)}...`;
      }

      const hit = isGardenAddressGeocodeable(g)
        ? await geocodeAddressSmart(g.address, g.town, g.name, { batchMode: true })
        : null;

      // Re-fetch live reference after async await
      const liveG = gardensList.find(x => x.id === gId);
      if (!liveG) continue;

      if (hit && isFinite(hit.lat) && isFinite(hit.lng)) {
        liveG.lat = hit.lat;
        liveG.lng = hit.lng;
        updatedCount++;
        unsavedCount++;
        invalidatePerfCaches();
        saveLocalCache();
        await initOrUpdateAdminNationalMap(false);
      } else if (wasBadPin) {
        // Never leave a site pinned in the wrong city! Reset it back to its settlement
        liveG.lat = null;
        liveG.lng = null;
        resetBadCount++;
        unsavedCount++;
        invalidatePerfCaches();
        saveLocalCache();
        await initOrUpdateAdminNationalMap(false);
      } else {
        failedNames.push(`${gardenDisplayTitle(liveG)} (${liveG.address || ''})`);
      }

      // Checkpoint save every 5 changes without triggering full renderAll/syncFromCloud overwrite
      if (unsavedCount >= 5) {
        unsavedCount = 0;
        await saveGeocodedDirectoryQuietly();
      }

      if (i < orderedTargetIds.length - 1 && !adminMapGeocodeCancelled) {
        await new Promise(r => setTimeout(r, 180));
      }
    }

    const totalChanged = updatedCount + resetBadCount;
    if (unsavedCount > 0 || totalChanged > 0) {
      await saveGeocodedDirectoryQuietly();
    }
  } catch (err) {
    console.error('Batch geocoding error:', err);
  } finally {
    adminMapGeocodeRunning = false;
    const totalChanged = updatedCount + resetBadCount;
    await initOrUpdateAdminNationalMap(totalChanged > 0);
    syncDirectoryControls();
    flushPendingSyncIfIdle();

    if (progTxt && progBox) {
      if (totalChanged > 0) {
        const parts = [];
        if (updatedCount > 0) parts.push(`דוקרו ${updatedCount} כתובות מדויקות`);
        if (resetBadCount > 0) parts.push(`הוחזרו ליישובם ${resetBadCount} מיקומים שגויים`);
        progTxt.textContent = `✅ ${parts.join(' • ')} ונשמרו בענן!${failedNames.length > 0 ? ` (${failedNames.length} רחובות לא מופו עדיין)` : ''}`;
      } else {
        progTxt.textContent = `⚠️ לא נמצאו רחובות חדשים במפה החינמית (הנקודות נשארות מוגנות בתוך היישוב שלהן).`;
      }
      setTimeout(() => { if (!adminMapGeocodeRunning) progBox.classList.add('hidden'); }, 6500);
    }
  }
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && isAdminMapFullscreen()) {
    setAdminMapFullscreen(false);
  }
});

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

async function submitNewTicket(e) {
  e.preventDefault();
  if (!canOpenTickets()) return;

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
          gardensList.unshift(normalizedObj);
          dirChanged = true;
        }
        kindergartenDisplay = resolvedAddr ? gardenTicketKey(normalizedObj) : (fromTicketG._rawKindergarten || gardenTicketKey(normalizedObj));
      } else {
        kindergartenDisplay = sel.value;
      }
    }
  }

  if (isManagerMode() && dirChanged) {
    await persistDirectoryState();
    const _geoTarget = (sel.value === '__CUSTOM__')
      ? gardensList[0]
      : gardensList.find(x => x.id === sel.value);
    if (_geoTarget && _geoTarget.address) {
      const _directHit = parseDirectCoordsFromAddress(_geoTarget.address);
      if (_directHit) {
        _geoTarget.lat = _directHit.lat;
        _geoTarget.lng = _directHit.lng;
      } else {
        _geoTarget.lat = null;
        _geoTarget.lng = null;
        autoGeocodeGardensInBackground([_geoTarget.id]);
      }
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

  await saveTicket(updated, `הועבר אל ${newFullDisplay}`);

  // If workModal is currently open on this same ticket, refresh its header & navigation immediately without losing unsaved notes
  if (activeWorkTicketId === transferredTicketId) {
    const nav = buildNavigationInfo(newGarden, newLabel, newTown);
    document.getElementById('wmGarden').textContent = gardenNameWithAddressText(newGarden, newLabel, newTown);
    document.getElementById('wmRegionBadge').textContent = newGarden.region || '';
    document.getElementById('wmAddressText').textContent = nav.label;
    document.getElementById('wmWazeLink').href = nav.wazeUrl;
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
  modal.style.display = 'flex';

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
    modal.style.display = '';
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
  gSel.innerHTML = `<option value="ALL">${escapeHtml(moLbl('allSites', 'כל האתרים'))} (${list.length})</option>` +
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
  navigator.clipboard.writeText(msg).then(() => {
    const btn = document.getElementById('wmrCopyBtn');
    if (btn) {
      btn.textContent = '✅ הועתק!';
      setTimeout(() => { btn.textContent = '📋 העתק הודעה'; }, 2200);
    }
  });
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
              <img onclick="openDraftLightbox('work', ${idx})" src="${src}" alt="לפני ${idx + 1}" class="w-full h-16 sm:h-20 object-cover rounded-lg border border-slate-300 cursor-pointer" />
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
              <img onclick="openDraftLightbox('work', ${bCount + idx})" src="${src}" alt="אחרי ${idx + 1}" class="w-full h-16 sm:h-20 object-cover rounded-lg border-2 border-emerald-500 cursor-pointer" />
              <button type="button" onclick="event.stopPropagation(); removeWorkPhoto('after', ${idx})" title="הסר תמונה" class="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center justify-center shadow">✕</button>
            </div>
          `).join('')}
        </div>`
      : '<span class="text-[11px] text-slate-400">לא צולמה תמונה</span>';
  }
}

async function saveWorkModal() {
  if (editMode === 'teacher') return;
  const t = tickets.find(x => x.id === activeWorkTicketId);
  if (!t) return;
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
  closeWorkModal();
  await saveTicket(updated, '', closedByVal);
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
    stepLightbox(1);
  } else if (e.key === 'ArrowRight') {
    stepLightbox(-1);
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
      stepLightbox(dx < 0 ? -1 : 1);
    }
  }, { passive: true });
})();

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
      `"${(ctx.displayName || t.kindergarten || '').replace(/"/g, '""')}"`,
      `"${(ctx.address || '').replace(/"/g, '""')}"`,
      `"${moCatLbl(t.category || 'כללי').replace(/"/g, '""')}"`,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      moPrioLbl(t.priority),
      moStatusLbl(t.status),
      t.assigned_to,
      formatDateOnlyShortHe(t.created_at),
      ageDays,
      meta && meta.closed_at ? formatDateTimeShortHe(meta.closed_at) : '',
      `"${((meta && meta.closed_by) || '').replace(/"/g, '""')}"`,
      `"${(t.materials || []).join(', ')}"`,
      `"${(t.notes || '').replace(/"/g, '""')}"`
    ];
  });
  const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const tplSlug = (window.TenantEngine && window.TenantEngine.getTemplateId) ? window.TenantEngine.getTemplateId() : 'general';
  a.download = `${window.TenantEngine ? window.TenantEngine.getSafeSlug() : 'multiorder'}-${tplSlug}-${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
}

// ==================== PWA INSTALL PROMPT & HELPERS ====================
let deferredInstallPrompt = null;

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
  if (!deferredInstallPrompt) return false;
  try {
    deferredInstallPrompt.prompt();
    const choiceResult = await deferredInstallPrompt.userChoice;
    if (choiceResult && choiceResult.outcome === 'accepted') {
      deferredInstallPrompt = null;
      closeInstallHelpModal();
      updateInstallAppUi();
    }
    return true;
  } catch (err) {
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
