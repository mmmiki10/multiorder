// MultiOrder Lazy Module: Interactive Nationwide Command Map (Leaflet + Pastel Territories + Geocoding) (v35)
function resolveGardenMapPointBase(g) {
  if (!g) return null;
  if (typeof g.lat === 'number' && typeof g.lng === 'number' && isFinite(g.lat) && isFinite(g.lng)) {
    return { lat: g.lat, lng: g.lng, precision: 'gps', spreadKey: '' };
  }
  const addr = String(g.address || '').trim();
  const coordMatch = addr.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]);
    const lng = parseFloat(coordMatch[2]);
    if (isFinite(lat) && isFinite(lng) && lat >= -85 && lat <= 85 && lng >= -180 && lng <= 180) {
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
          <a href="${nav.wazeUrl}" target="_blank" rel="noopener noreferrer" class="bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-[11px] font-extrabold py-1.5 px-2 rounded-xl text-center transition">🧭 נווט Waze</a>
          ${(!g._fromTicket && g.id) ? `
            <button type="button" onclick="toggleGardenInDailyRoute('${escapeAttr(g.id)}'); const _inR = isGardenInDailyRoute('${escapeAttr(g.id)}'); this.textContent = _inR ? '✅ ב' + moLbl('routeShort', 'מסלול') : '🚐 ל' + moLbl('routeShort', 'מסלול'); this.className = (_inR ? 'bg-teal-700 text-white border-teal-700' : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200') + ' border text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition';" class="${inRoute ? 'bg-teal-700 text-white border-teal-700' : 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200'} border text-[11px] font-extrabold py-1.5 px-2 rounded-xl transition">${inRoute ? `✅ ב${escapeHtml(moLbl('routeShort', 'מסלול'))}` : `🚐 ל${escapeHtml(moLbl('routeShort', 'מסלול'))}`}</button>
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
    ? `\n(כולל ${badPinIds.length} ${moLbl('sites', 'מבנים')} שזוהו במיקום שגוי מחוץ ליישוב ויוחזרו ליישובם)`
    : '';
  if (!confirm(`לאתר קואורדינטות מדויקות ל-${orderedTargetIds.length} ${moLbl('sites', 'מבנים')} לפי כתובות הרחוב שלהם ולשמור בענן?${badNote}\n(לוקח כ-${estSec} שניות — ניתן לעצור בכל רגע)`)) {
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
      } else if (wasBadPin) {
        liveG.lat = null;
        liveG.lng = null;
        resetBadCount++;
        unsavedCount++;
        invalidatePerfCaches();
        saveLocalCache();
      } else {
        failedNames.push(`${gardenDisplayTitle(liveG)} (${liveG.address || ''})`);
      }

      if (unsavedCount >= 5) {
        unsavedCount = 0;
        await saveGeocodedDirectoryQuietly();
        await initOrUpdateAdminNationalMap(false);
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

