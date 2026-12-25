// MultiOrder Lazy Module: Branded PNG Completion Card Generator (v35)
// ==================== BRANDED SERVICE COMPLETION CARD (SINGLE & MULTI-TICKET PNG FOR WHATSAPP) ====================
let activeCompletionCardTickets = [];
let ccInstitutionPoolTickets = [];
ccDraftOverridesById = ccDraftOverridesById || new Map();
let ccPrimaryTicketId = '';
ccPickerExpanded = false;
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
        <div class="font-extrabold text-amber-950">👤 איש קשר (${escapeHtml(moLbl('contactFileTitle', 'כרטיס מבנה'))}): ${escapeHtml(contactName || 'איש קשר')}${contactPhone ? ` • <span dir="ltr">${escapeHtml(contactPhone)}</span>` : ''}</div>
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
    label: isSingle ? (firstCtx.displayName || ticketArray[0].kindergarten || getBrandCompanyName()) : (isEnUi() ? `Summary (${keySet.size} ${moLbl('sites', 'sites')})` : `סיכום מרוכז (${keySet.size} ${moLbl('sites', 'מבנים')})`),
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

    // Respect RTL (photo #1 on right) and LTR (photo #1 on left)
    imgs.forEach((im, idx) => {
      const tileX = en ? (areaX + idx * (tileW + gap)) : (areaX + (n - 1 - idx) * (tileW + gap));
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
  const MAX_CANVAS_H = 13800;
  if (totalH > MAX_CANVAS_H && includePhotos) {
    rowSpecs.forEach(spec => {
      if (spec.hasPhoto) {
        spec.h -= (14 + (spec.isTwoPhotoRows ? (rowPhotoH * 2 + 12) : rowPhotoH));
        spec.hasPhoto = false;
        spec.bImgs = [];
        spec.aImgs = [];
      }
    });
    const slimRowsH = rowSpecs.reduce((sum, r) => sum + r.h, 0) + Math.max(0, rowSpecs.length - 1) * rowsGap;
    totalH = headerH + 30 + instCardH + 24 + slimRowsH + 24 + (summaryCardH ? summaryCardH + 24 : 0) + footerH + 16;
  }
  totalH = Math.min(totalH, MAX_CANVAS_H);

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

