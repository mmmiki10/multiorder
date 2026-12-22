// MultiOrder Lazy Module: Safety & Health Report Scanner + Visual Framing Studio (v35)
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
// Uses loadExternalScriptOnce() / window.loadScriptSafeOnce() from core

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

    const batchPayloads = [];
    for (let i = createdBatch.length - 1; i >= 0; i--) {
      const enriched = createdBatch[i];
      tickets.unshift(enriched);
      batchPayloads.push({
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
      });
    }
    if (batchPayloads.length) {
      enqueueOfflineOp({
        type: 'upsert_tickets_batch',
        key: 'report_scan_' + baseMs,
        payload: batchPayloads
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

