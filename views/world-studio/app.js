// ---------- views/world-studio/app.js [Part 1/3] ----------
const GITHUB_REPO_URL = "https://github.com/your-org/astrbot_plugin_living_world";
const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues/new`;

window.escapeHtml = (value) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

let pack = createEmptyPack();
let worldState = {};
let dynamicState = {};
let wizardCatalog = null;
let awayVerb = "外出";
let pluginConfig = {};
let configSchema = {};
let importsFiles = [];
let worldTemplates = [];
let nodePos = Object.create(null);
let selectedCity = null;
let detailCityName = null;
let selectedRouteKey = null;
let editingZoneName = null;
let editingEventName = null;
let editingRosterName = null;
let editingCharDictName = null;
let editingLoreId = null;
let editingLoreOrigKeysStr = "";
let editingLoreOrigKeysArr = [];
let editingLoreOrigSecKeysStr = "";
let editingLoreOrigSecKeysArr = [];
let linkMode = false;
let linkFirstCity = null;
let dragSession = null;
let panSession = null;
let mapInteractionBinding;
let cityMapInteractionBinding;
let worldMapControlBinding;
let hostBridge = null;
let hostConnected = false;
let toastTimer = null;
let packDirty = false;
let packEditSeq = 0;
let formEditSeq = 0;
let configEditSeq = 0;
let mapEditLocked = true;

let writeOpInFlight = false;
let packMutSeq = 0;
let stateMutSeq = 0;
let bootstrapInvalidateSeq = 0;
let inFlightMutations = 0;
let bootstrapFetchSeq = 0;

let appliedPackMeta = null;
let appliedCities = null;
let appliedRoutes = null;
let appliedTransportModes = null;
let appliedThreeDayOverview = null;
let lastDiagnosticsSnapshot = null;
let editorBasePackVersion = "";
let uiExtras = {};
let companionDailyContext = null;
let t0ScheduleDay = "today";
let preferWorldSchedule = false;
let liveTimelineState = null;
let clockReceivedAt = 0;
let renderedOverviewMinute = "";
let liveOverviewPending = false;
let bootstrapPendingSeq = 0;
let integrationStatus = null;
let t0TimeNotation = "numeric";
let showAllMapRoutes = false;
let mapPerspectiveMode = "role"; // "role" | "god"
let worldBorderMode = "dashed"; // "dashed" | "tinted" | "hidden"
let mobilePreviewDays = 0;
let mobileOrbitPickMode = false;
let activeNationId = null;
let highlightedNationId = null;
let nationCreateOpen = false;
let nationDeleteConfirmOpen = false;
let cachedTerritoryResult = null;
window.mobilePreviewDays = 0;

const formDirtyMap = {
  city: false, building: false, zone: false, event: false,
  fest: false, roster: false, mutex: false, charDict: false, lore: false
};
const FORM_DISPLAY_NAMES = {
  city: "城市节点表单", building: "城内建筑表单", zone: "住所房间表单",
  event: "事件由头表单", fest: "节日加菜表单", roster: "人物名单表单",
  mutex: "互斥规则表单", charDict: "人物快查词条表单", lore: "世界书条目表单"
};
const dirtyConfigFields = new Map();

const DEFAULT_MAP_WORLD_W = 2400;
const DEFAULT_MAP_WORLD_H = 1500;
const MIN_MAP_WORLD_W = 1600;
const MAX_MAP_WORLD_W = 6400;
const MIN_MAP_WORLD_H = 1000;
const MAX_MAP_WORLD_H = 4200;
let mapViewBox = { x: 0, y: 0, w: 1600, h: 1000 };
let savedWorldMapViewBox = null;
let savedWorldViewBoxBeforeExpand = null;
let worldMapExpanded = false;
let worldSidebarCollapsed = true;
let layoutPreviewPos = null;
let layoutPreviewSize = null;
let savedViewBoxBeforePreview = null;
let mapPrefSaveTimer = null;

let activeInteriorCityName = null;
let selectedBuildingId = null;
let editingBuildingShapeCells = null;
let cityLayoutPreviewMap = null;
let cityLayoutPreviewSnapshot = "";
let cityLayoutPreviewCityName = "";
let buildingDragSession = null;
let cityPanSession = null;
let CITY_GRID_COLS = 18;
let CITY_GRID_ROWS = 12;
const CITY_CELL_SIZE = 40;
let CITY_MAP_W = CITY_GRID_COLS * CITY_CELL_SIZE;
let CITY_MAP_H = CITY_GRID_ROWS * CITY_CELL_SIZE;
let cityViewBox = { x: 0, y: 0, w: CITY_MAP_W, h: CITY_MAP_H };
let savedCityViewBoxBeforeExpand = null;
let cityEditorExpanded = false;
let cityInspectorCollapsed = true;

(function exposeSharedStateToModules() {
  const bindings = {
    pack: [() => pack, (v) => { pack = v; }],
    worldState: [() => worldState, (v) => { worldState = v; }],
    dynamicState: [() => dynamicState, (v) => { dynamicState = v; }],
    wizardCatalog: [() => wizardCatalog, (v) => { wizardCatalog = v; }],
    awayVerb: [() => awayVerb, (v) => { awayVerb = String(v || "外出"); }],
    importsFiles: [() => importsFiles, (v) => { importsFiles = v; }],
    worldTemplates: [() => worldTemplates, (v) => { worldTemplates = v; }],
    hostConnected: [() => hostConnected, (v) => { hostConnected = Boolean(v); }],
    packDirty: [() => packDirty, (v) => { packDirty = Boolean(v); }],
    writeOpInFlight: [() => writeOpInFlight, (v) => { writeOpInFlight = Boolean(v); }],
    packEditSeq: [() => packEditSeq, (v) => { packEditSeq = v; }],
    formEditSeq: [() => formEditSeq, (v) => { formEditSeq = v; }],
    packMutSeq: [() => packMutSeq, (v) => { packMutSeq = v; }],
    stateMutSeq: [() => stateMutSeq, (v) => { stateMutSeq = v; }],
    bootstrapInvalidateSeq: [() => bootstrapInvalidateSeq, (v) => { bootstrapInvalidateSeq = v; }],
    inFlightMutations: [() => inFlightMutations, (v) => { inFlightMutations = v; }],
    layoutPreviewPos: [() => layoutPreviewPos, (v) => { layoutPreviewPos = v; }],
    cityLayoutPreviewMap: [() => cityLayoutPreviewMap, (v) => { cityLayoutPreviewMap = v; }],
    activeInteriorCityName: [() => activeInteriorCityName, (v) => { activeInteriorCityName = v; }]
  };
  Object.entries(bindings).forEach(([name, [getter, setter]]) => {
    Object.defineProperty(window, name, { get: getter, set: setter, configurable: true });
  });
  window.getActiveInteriorCityName = () => activeInteriorCityName;
  window.applyOfflineGeneratedPack = (generatedPack) => {
    const norm = deepNormalizePack(generatedPack);
    if (!norm) return;
    pack = norm;
    syncNodePosFromPack();
    clearPackDirty();
    clearAllFormDirtyFlags();
    renderAll();
    fitAllCitiesInView(true);
    renderOverview();
    validateWorld();
  };
})();

function hasOwnProp(obj, key) { return Boolean(obj && Object.prototype.hasOwnProperty.call(obj, key)); }
function isPlainObj(v) { return Boolean(v && typeof v === "object" && !Array.isArray(v)); }

function makeSimpleHashHex(input) {
  const str = String(input || "");
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 31) + ch) >>> 0;
  }
  return (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")).slice(0, 8);
}

function safeBool(raw, fallback = false) {
  if (typeof raw === "boolean") return raw;
  if (typeof raw === "number") return raw !== 0;
  if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (["false", "0", "no", "off", "null", "none", ""].includes(s)) return false;
    if (["true", "1", "yes", "on"].includes(s)) return true;
    return fallback;
  }
  return (raw === null || raw === undefined) ? fallback : Boolean(raw);
}

function safeNum(raw, fallback, minV = null, maxV = null) {
  if (raw === "" || raw === null || raw === undefined || (typeof raw === "string" && !raw.trim())) return fallback;
  const n = Number(raw);
  let out = Number.isFinite(n) ? n : fallback;
  if (minV !== null) out = Math.max(minV, out);
  if (maxV !== null) out = Math.min(maxV, out);
  return out;
}

function safeInt(raw, fallback, minV = null, maxV = null) {
  return Math.round(safeNum(raw, fallback, minV, maxV));
}

function safeStrArr(v) {
  if (Array.isArray(v)) return v.map(x => String(x || "").trim()).filter(Boolean);
  if (typeof v === "string") return v.split(/[,，\r\n]+/).map(x => x.trim()).filter(Boolean);
  return [];
}

function safeLineArr(v) {
  if (Array.isArray(v)) return v.map(x => String(x || "").trim()).filter(Boolean);
  if (typeof v === "string") return v.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  return [];
}

function safeRange(v, d1 = 2, d2 = 4) {
  if (Array.isArray(v) && v.length) {
    const a = safeInt(v[0], d1, 1, 365), b = safeInt(v[v.length - 1], d2, 1, 365);
    return [Math.min(a, b), Math.max(a, b)];
  }
  if (typeof v === "number") {
    const n = safeInt(v, d1, 1, 365);
    return [n, n];
  }
  if (typeof v === "string") {
    const s = v.trim();
    const mr = s.match(/^(\d+)\s*[-~～]\s*(\d+)$/);
    if (mr) {
      const a = Math.max(1, Math.min(365, parseInt(mr[1], 10))), b = Math.max(1, Math.min(365, parseInt(mr[2], 10)));
      return [Math.min(a, b), Math.max(a, b)];
    }
    const ms = s.match(/^(\d+)$/);
    if (ms) {
      const n = Math.max(1, Math.min(365, parseInt(ms[1], 10)));
      return [n, n];
    }
  }
  return [Math.min(d1, d2), Math.max(d1, d2)];
}

function isValidMonthDay(d) {
  const m = String(d || "").trim().match(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
  if (!m) return false;
  const monthDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return parseInt(m[2], 10) <= monthDays[parseInt(m[1], 10) - 1];
}

function isRouteOverlapping(routes, from, to, oneWay) {
  return routes.find(r => (r.from === from && r.to === to) || (r.from === to && r.to === from && (!r.one_way || !oneWay)));
}

function showToast(msg, kind = "info") {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = String(msg || "");
  el.className = "toast show" + (kind === "err" ? " err" : (kind === "ok" ? " ok-toast" : ""));
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = "toast"; }, 3600);
}

function setWriteBusy(busy) {
  writeOpInFlight = Boolean(busy);
  document.querySelectorAll(
    "#btnSaveServer,button[onclick*='savePackToServer'],button[onclick*='rerollRosterOnly'],button[onclick*='rerollWorld'],button[onclick*='lockNextDestination'],button[onclick*='saveConfigToServer'],.page-io-busy-btn"
  ).forEach(btn => {
    btn.disabled = writeOpInFlight || btn.dataset.lockBlocked === "1";
  });
  if (window.LivingWorldPageIO && typeof window.LivingWorldPageIO.syncBusyState === "function") {
    window.LivingWorldPageIO.syncBusyState(writeOpInFlight);
  }
}

function updateSaveButtonLabel() {
  const btn = document.getElementById("btnSaveServer");
  if (btn) btn.textContent = packDirty ? "保存世界包 *" : "保存世界包";
  const badge = document.getElementById("dirtyBadge");
  if (badge) badge.style.display = packDirty ? "" : "none";
}
function updateConfigSaveButtonLabel() {
  const btn = document.querySelector("button[onclick='saveConfigToServer()']");
  if (btn) btn.textContent = dirtyConfigFields.size > 0 ? "保存并热应用配置 *" : "保存并热应用配置";
}
function markPackDirty() { packDirty = true; packEditSeq += 1; updateSaveButtonLabel(); }
function clearPackDirty() { packDirty = false; updateSaveButtonLabel(); }
function setFormDirty(formKey, isDirty) {
  if (!(formKey in formDirtyMap)) return;
  formDirtyMap[formKey] = Boolean(isDirty);
  if (isDirty) formEditSeq += 1;
}
function isFormDirty(formKey) { return Boolean(formDirtyMap[formKey]); }
function getDirtyFormNames() { return Object.entries(formDirtyMap).filter(([, d]) => Boolean(d)).map(([k]) => FORM_DISPLAY_NAMES[k] || k); }
function clearAllFormDirtyFlags() { Object.keys(formDirtyMap).forEach(k => { formDirtyMap[k] = false; }); }
function hasUnsavedFormInput() { return Object.values(formDirtyMap).some(Boolean); }
function markConfigFieldDirty(sec, key) { if (sec && key) { configEditSeq += 1; dirtyConfigFields.set(`${sec}.${key}`, configEditSeq); updateConfigSaveButtonLabel(); } }
function clearConfigDirty() { dirtyConfigFields.clear(); updateConfigSaveButtonLabel(); }

function setBoxMessage(container, className, text) {
  if (!container) return;
  container.innerHTML = "";
  const card = document.createElement("div"); card.className = "card";
  const msg = document.createElement("div"); msg.className = className; msg.textContent = String(text || "");
  card.appendChild(msg); container.appendChild(card);
}

function getMapWorldSize(meta = null) {
  const m = isPlainObj(meta) ? meta : (isPlainObj(pack.pack_meta) ? pack.pack_meta : {});
  const w = (m.map_width !== undefined && m.map_width !== null && m.map_width !== "") ? safeInt(m.map_width, DEFAULT_MAP_WORLD_W, MIN_MAP_WORLD_W, MAX_MAP_WORLD_W) : DEFAULT_MAP_WORLD_W;
  const h = (m.map_height !== undefined && m.map_height !== null && m.map_height !== "") ? safeInt(m.map_height, DEFAULT_MAP_WORLD_H, MIN_MAP_WORLD_H, MAX_MAP_WORLD_H) : DEFAULT_MAP_WORLD_H;
  return { w, h };
}
function getActiveMapWorldSize() { return layoutPreviewSize || getMapWorldSize(); }
function getBaseNodePos(cityName) {
  if (!cityName) return null;
  if (layoutPreviewPos && hasOwnProp(layoutPreviewPos, cityName)) return layoutPreviewPos[cityName];
  return hasOwnProp(nodePos, cityName) ? nodePos[cityName] : null;
}

function computeMobileCityPosAtDay(cityObj, dayCount) {
  const base = getBaseNodePos(cityObj?.name);
  if (!cityObj || !cityObj.is_mobile || !dayCount || dayCount <= 0) return base;
  const orbit = isPlainObj(cityObj.mobile_orbit) ? cityObj.mobile_orbit : {};
  const rawWps = Array.isArray(orbit.waypoints) ? orbit.waypoints.filter(p => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))) : [];
  if (rawWps.length < 2) {
    // 若用户尚未绘制路径点但勾选了移动城市，提供默认巡航参考环以响应滑块预览
    if (!base) return null;
    const rad = (dayCount * 0.22);
    const dims = getActiveMapWorldSize();
    return {
      x: Math.round(Math.max(40, Math.min(dims.w - 40, base.x + Math.cos(rad) * 110)) * 10) / 10,
      y: Math.round(Math.max(40, Math.min(dims.h - 40, base.y + Math.sin(rad) * 75)) * 10) / 10
    };
  }
  const wps = rawWps.map(p => [Number(p[0]), Number(p[1])]);
  const mode = orbit.mode === "pingpong" ? "pingpong" : "loop";
  const stayDays = Math.max(0, Math.min(60, Number(orbit.stay_days ?? 3)));
  const speed = Math.max(10, Math.min(600, Number(orbit.speed ?? 90)));

  const seq = mode === "pingpong"
    ? [...wps, ...wps.slice(1, -1).reverse()]
    : [...wps, wps[0]];
  if (seq.length < 2) return { x: wps[0][0], y: wps[0][1] };

  const segments = [];
  let totalCycleDays = 0;
  const stopCount = mode === "pingpong" ? seq.length : wps.length;
  for (let i = 0; i < seq.length - 1; i += 1) {
    const a = seq[i], b = seq[i + 1];
    const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const moveDays = Math.max(0.25, dist / speed);
    segments.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], stay: i < stopCount ? stayDays : 0, move: moveDays });
    totalCycleDays += (i < stopCount ? stayDays : 0) + moveDays;
  }
  if (totalCycleDays <= 0) return { x: wps[0][0], y: wps[0][1] };
  let rem = dayCount % totalCycleDays;
  for (const seg of segments) {
    if (rem <= seg.stay) return { x: Math.round(seg.ax * 10) / 10, y: Math.round(seg.ay * 10) / 10 };
    rem -= seg.stay;
    if (rem <= seg.move) {
      const t = rem / seg.move;
      return {
        x: Math.round((seg.ax + (seg.bx - seg.ax) * t) * 10) / 10,
        y: Math.round((seg.ay + (seg.by - seg.ay) * t) * 10) / 10
      };
    }
    rem -= seg.move;
  }
  return { x: wps[0][0], y: wps[0][1] };
}

function getDisplayNodePos(cityName) {
  if (!cityName) return null;
  const base = getBaseNodePos(cityName);
  if (mobilePreviewDays > 0 && !layoutPreviewPos && !(dragSession && dragSession.name === cityName)) {
    const cityObj = (pack?.world_config?.cities || []).find(c => c.name === cityName);
    if (cityObj && cityObj.is_mobile) {
      return computeMobileCityPosAtDay(cityObj, mobilePreviewDays) || base;
    }
  }
  return base;
}

function resetLinkModeState() {
  linkMode = false; linkFirstCity = null; dragSession = null;
  const btn = document.getElementById("linkModeBtn"); if (btn) btn.textContent = "开启点击连线";
  const ls = document.getElementById("linkStatus"); if (ls) ls.textContent = "";
}
function resetMapEditLock() {
  mapEditLocked = true;
  const btn = document.getElementById("btnMapEditLock");
  if (btn) { btn.textContent = "🔒 城市位置已锁定"; btn.className = "warn-btn"; }
}
function toggleMapEditLock() {
  mapEditLocked = !mapEditLocked;
  if (!mapEditLocked && window.LivingWorldStudioMapEngine?.getMapQuality() === "3d") renderMap();
  const btn = document.getElementById("btnMapEditLock");
  if (btn) {
    btn.textContent = mapEditLocked ? "🔒 城市位置已锁定" : "🔓 解锁城市拖动";
    btn.className = mapEditLocked ? "warn-btn" : "primary";
  }
  showToast(mapEditLocked ? "城市位置已锁定，无法随意拖动。" : "已解锁城市拖动，可直接拖拽调整城市坐标。", mapEditLocked ? "info" : "ok");
}

function normalizeCityPos(rawPos, maxW = null, maxH = null) {
  if (!isPlainObj(rawPos)) return null;
  const rx = rawPos.x, ry = rawPos.y;
  if (typeof rx === "boolean" || typeof ry === "boolean" || rx === "" || ry === "" || rx === null || ry === null) return null;
  const x = Number(rx), y = Number(ry);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const dims = getMapWorldSize();
  return {
    x: Math.round(Math.max(30, Math.min(maxW !== null ? maxW : dims.w, x)) * 10) / 10,
    y: Math.round(Math.max(30, Math.min(maxH !== null ? maxH : dims.h, y)) * 10) / 10
  };
}

function normalizeBuildingLayout(rawLayout, grid = null) {
  if (!isPlainObj(rawLayout)) return null;
  const rx = rawLayout.x, ry = rawLayout.y;
  if (typeof rx === "boolean" || typeof ry === "boolean" || rx === "" || ry === "" || rx === null || ry === null) return null;
  const x = Number(rx), y = Number(ry);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const w = safeInt(rawLayout.w, 2, 1, 6), h = safeInt(rawLayout.h, 2, 1, 5);
  return { x: Math.max(0, Math.min((grid?.cols ?? CITY_GRID_COLS) - w, Math.round(x))), y: Math.max(0, Math.min((grid?.rows ?? CITY_GRID_ROWS) - h, Math.round(y))), w, h };
}

function normalizeShapeCellsClient(rawCells, w, h) {
  if (!Array.isArray(rawCells) || !rawCells.length) return null;
  const set = new Set();
  const out = [];
  rawCells.forEach(c => {
    if (Array.isArray(c) && c.length >= 2) {
      const dx = Math.round(Number(c[0])), dy = Math.round(Number(c[1]));
      if (Number.isFinite(dx) && Number.isFinite(dy) && dx >= 0 && dx < w && dy >= 0 && dy < h) {
        const k = `${dx},${dy}`;
        if (!set.has(k)) { set.add(k); out.push([dx, dy]); }
      }
    }
  });
  if (!out.length || out.length === w * h) return null;
  return out;
}

function normalizeCityBuildings(rawList, grid = { cols: 28, rows: 18 }) {
  if (!Array.isArray(rawList)) return [];
  const out = [], seenNames = new Set(), seenIds = new Set();
  rawList.forEach((b, idx) => {
    if (!isPlainObj(b) || !String(b.name || "").trim()) return;
    const nm = String(b.name).trim();
    if (seenNames.has(nm)) return;
    seenNames.add(nm);
    let id = String(b.id || "").trim();
    if (!id || seenIds.has(id)) {
      const baseId = `b_${idx + 1}_${makeSimpleHashHex(nm)}`;
      id = baseId;
      let suf = 2;
      while (seenIds.has(id)) { id = `${baseId}_${suf}`; suf += 1; }
    }
    seenIds.add(id);
    const lay = normalizeBuildingLayout(b.layout, grid);
    const bw = lay ? lay.w : safeInt(b.w, 2, 1, 6);
    const bh = lay ? lay.h : safeInt(b.h, 2, 1, 5);
    const item = {
      id, name: nm, type: String(b.type || "其他场所").trim() || "其他场所",
      desc: String(b.desc || "").trim(), events: safeLineArr(b.events),
      characters: [...new Set(safeStrArr(b.characters))], w: bw, h: bh
    };
    if (safeBool(b.is_ambient, false)) item.is_ambient = true;
    const sc = normalizeShapeCellsClient(b.shape_cells, bw, bh);
    if (sc) item.shape_cells = sc;
    if (Array.isArray(b.facilities) && b.facilities.length) item.facilities = JSON.parse(JSON.stringify(b.facilities));
    if (safeBool(b.locked, false)) item.locked = true;
    if (lay) item.layout = lay;
    if (safeBool(b.source_landmark, false)) item.source_landmark = true;
    const imgRef = String(b.image_ref || "").trim();
    if (imgRef && imgRef.length <= 260 && !imgRef.includes("..") && !imgRef.startsWith("data:") && !imgRef.startsWith("/") && !imgRef.startsWith("\\")) {
      item.image_ref = imgRef;
    }
    if (Array.isArray(b.floors)) item.floors = JSON.parse(JSON.stringify(b.floors));
    out.push(item);
  });
  return out;
}

function syncNodePosFromPack() {
  const nextPos = Object.create(null);
  const dims = getMapWorldSize(pack.pack_meta);
  (pack.world_config.cities || []).forEach(c => {
    const p = normalizeCityPos(c.pos, dims.w, dims.h);
    if (p) nextPos[c.name] = p;
  });
  nodePos = nextPos;
}
function syncPackPosFromNodePos() {
  ensureNodePositions();
  const dims = getMapWorldSize(pack.pack_meta);
  (pack.world_config.cities || []).forEach(c => {
    const p = hasOwnProp(nodePos, c.name) ? normalizeCityPos(nodePos[c.name], dims.w, dims.h) : null;
    if (p) c.pos = p;
  });
}

function createEmptyPack() {
  return {
    pack_meta: {
      name: "新建世界", version: "1.0.0", author: "给TA的世界",
      desc: "", travel_mode: "cruise", travel_subject: "mobile_base",
      base_name: "小屋", character_name: "",
      world_template: "modern", world_style: "modern", away_verb: "外出",
      carrier_type: "apartment", away_tracking_policy: "by_character",
      terrain_seed: "", terrain_style: "auto", terrain_landmass: 0.62,
      terrain_sea_level: 0.48, terrain_relief: 0.72, terrain_moisture: 0.58
    },
    world_config: {
      indoor_zones: [], base_floors: [], nations: [], cities: [], routes: [], event_seeds: [], weathers: [],
      base_meals: [], festivals: {}, carry_items: [], roster: [], mutex_rules: [],
      forbidden_characters: [], backup_wardrobe: [], world_terrains: [], transport_modes: [],
      status_slots: [], route_disruptions: []
    },
    lore_entries: [], characters_dict: [],
    persona_splits: { group_chat: "", private_primary_late_night: "", private_general: "" },
    flavor_eggs: []
  };
}

function deepNormalizePack(parsed) {
  const def = createEmptyPack();
  if (!isPlainObj(parsed)) return null;
  const base = { ...def, ...parsed };
  base.pack_meta = { ...def.pack_meta, ...(isPlainObj(parsed.pack_meta) ? parsed.pack_meta : {}) };
  base.pack_meta.name = String(base.pack_meta.name || "未命名世界");
  base.pack_meta.version = String(base.pack_meta.version || "1.0.0");
  base.pack_meta.author = String(base.pack_meta.author || "给TA的世界");
  base.pack_meta.desc = String(base.pack_meta.desc || base.pack_meta.description || "").trim();
  base.pack_meta.travel_mode = base.pack_meta.travel_mode === "local_daily" ? "local_daily" : "cruise";
  base.pack_meta.travel_subject = base.pack_meta.travel_subject === "character_solo" ? "character_solo" : "mobile_base";
  base.pack_meta.base_name = String(base.pack_meta.base_name || "").trim();
  base.pack_meta.character_name = String(base.pack_meta.character_name || "").trim();
  if (base.pack_meta.carrier_type) base.pack_meta.carrier_type = normalizeResidenceCarrier(base.pack_meta.carrier_type);
  if (!["map_live", "auto", "plains", "sky", "sea", "garden", "snow", "space", "minimal"].includes(base.pack_meta.residence_outdoor)) {
    base.pack_meta.residence_outdoor = "auto";
  }
  base.pack_meta.character_tags = [...new Set(safeStrArr(base.pack_meta.character_tags))];
  base.pack_meta.away_tracking_policy = ["by_character", "self_only", "all_ensemble"].includes(base.pack_meta.away_tracking_policy)
    ? base.pack_meta.away_tracking_policy
    : "by_character";
  base.pack_meta.terrain_seed = String(base.pack_meta.terrain_seed ?? "").trim();
  const rawTerrainStyle = String(base.pack_meta.art_style_tpl || base.pack_meta.terrain_style || "auto").trim();
  base.pack_meta.terrain_style = window.LivingWorldMapStyles
    ? window.LivingWorldMapStyles.normalizeStyleId(rawTerrainStyle)
    : (rawTerrainStyle === "tactical_dark" ? "tactical_dark" : (rawTerrainStyle || "parchment"));
  if (base.pack_meta.art_style_tpl && window.LivingWorldMapStyles) {
    base.pack_meta.art_style_tpl = window.LivingWorldMapStyles.normalizeStyleId(base.pack_meta.art_style_tpl);
  }
  [
    "terrain_landmass", "terrain_sea_level", "terrain_relief", "terrain_moisture"
  ].forEach((field) => {
    const rawValue = Number(base.pack_meta[field]);
    base.pack_meta[field] = Number.isFinite(rawValue) ? Math.max(0, Math.min(1, rawValue)) : {
      terrain_landmass: 0.62, terrain_sea_level: 0.48, terrain_relief: 0.72, terrain_moisture: 0.58
    }[field];
  });
  base.pack_meta.backdrop_3d_mode = window.LivingWorldStudioMapEngine?.normalizeBackdropMode(base.pack_meta.backdrop_3d_mode)
    ?? base.pack_meta.backdrop_3d_mode;
  base.pack_meta.polar_ice_range = safeNum(base.pack_meta.polar_ice_range, .4, 0, 1);
  if (!["overlay", "vector"].includes(base.pack_meta.backdrop_terrain_layer)) base.pack_meta.backdrop_terrain_layer = "hidden";
  const rawBackdropGain = Number(base.pack_meta.backdrop_relief_gain);
  base.pack_meta.backdrop_relief_gain = Number.isFinite(rawBackdropGain) ? Math.max(0, Math.min(2.5, rawBackdropGain)) : 1.0;
  const dims = getMapWorldSize(base.pack_meta);
  if (base.pack_meta.map_width !== undefined && base.pack_meta.map_width !== null && base.pack_meta.map_width !== "") base.pack_meta.map_width = dims.w;
  else delete base.pack_meta.map_width;
  if (base.pack_meta.map_height !== undefined && base.pack_meta.map_height !== null && base.pack_meta.map_height !== "") base.pack_meta.map_height = dims.h;
  else delete base.pack_meta.map_height;

  base.persona_splits = { ...def.persona_splits, ...(isPlainObj(parsed.persona_splits) ? parsed.persona_splits : {}) };
  Object.keys(base.persona_splits).forEach(k => { base.persona_splits[k] = String(base.persona_splits[k] || ""); });

  const rawWc = isPlainObj(parsed.world_config) ? parsed.world_config : {};
  base.world_config = { ...def.world_config, ...rawWc };
  const wcOut = base.world_config;

  const zoneMap = new Map();
  (Array.isArray(rawWc.indoor_zones) ? rawWc.indoor_zones : []).forEach(z => {
    if (!isPlainObj(z) || !String(z.name || "").trim()) return;
    const nm = String(z.name).trim();
    zoneMap.set(nm, { ...z, name: nm, attr: String(z.attr || ""), tags: safeStrArr(z.tags), weight: safeNum(z.weight, 2, 0.1) });
  });
  wcOut.indoor_zones = Array.from(zoneMap.values());
  if (Array.isArray(rawWc.base_floors)) wcOut.base_floors = JSON.parse(JSON.stringify(rawWc.base_floors));
  else delete wcOut.base_floors;

  wcOut.world_terrains = Array.isArray(rawWc.world_terrains) ? JSON.parse(JSON.stringify(rawWc.world_terrains)) : [];
  wcOut.nations = Array.isArray(rawWc.nations) ? JSON.parse(JSON.stringify(rawWc.nations)) : [];
  wcOut.transport_modes = Array.isArray(rawWc.transport_modes) ? JSON.parse(JSON.stringify(rawWc.transport_modes)) : [];
  wcOut.status_slots = Array.isArray(rawWc.status_slots) ? JSON.parse(JSON.stringify(rawWc.status_slots)) : [];
  wcOut.route_disruptions = Array.isArray(rawWc.route_disruptions) ? JSON.parse(JSON.stringify(rawWc.route_disruptions)) : [];

  const cityMap = new Map();
  (Array.isArray(rawWc.cities) ? rawWc.cities : []).forEach(c => {
    if (!isPlainObj(c) || !String(c.name || "").trim()) return;
    const nm = String(c.name).trim();
    const normPos = normalizeCityPos(c.pos, dims.w, dims.h);
    const descStr = String(c.desc || "").trim();
    const cityOut = {
      ...c, name: nm, region: String(c.region || "默认地区"), climate: String(c.climate || "temperate"),
      landmarks: safeStrArr(c.landmarks), foods: safeStrArr(c.foods), weathers: safeStrArr(c.weathers),
      local_npcs: safeStrArr(c.local_npcs), stay_days: safeRange(c.stay_days, 2, 4),
      buildings: normalizeCityBuildings(c.buildings, c.grid_size && { cols: safeInt(c.grid_size.cols, 18, 12, 28), rows: safeInt(c.grid_size.rows, 12, 8, 18) } || undefined)
    };
    if (Array.isArray(c.city_terrains)) cityOut.city_terrains = JSON.parse(JSON.stringify(c.city_terrains));
    if (safeBool(c.locked, false)) cityOut.locked = true; else delete cityOut.locked;
    if (descStr) cityOut.desc = descStr; else delete cityOut.desc;
    if (normPos) cityOut.pos = normPos; else delete cityOut.pos;
    cityMap.set(nm, cityOut);
  });
  wcOut.cities = Array.from(cityMap.values());

  const cleanRoutes = [];
  (Array.isArray(rawWc.routes) ? rawWc.routes : []).forEach(r => {
    if (!isPlainObj(r)) return;
    const f = String(r.from || "").trim(), t = String(r.to || "").trim(), ow = safeBool(r.one_way, false);
    if (!f || !t || f === t || isRouteOverlapping(cleanRoutes, f, t, ow)) return;
    const ro = {
      ...r, from: f, to: t, days: safeRange(r.days, 2, 4), one_way: ow,
      route_type: isWorldWaterRoute(r.route_type) ? "sea" : r.route_type === "air" ? "air" : "land",
      terrains: safeStrArr(r.terrains)
    };
    if ("services" in r && r.services !== undefined && r.services !== null && Array.isArray(r.services)) ro.services = JSON.parse(JSON.stringify(r.services));
    else delete ro.services;
    const waypoints = worldRouteWaypoints(r.waypoints);
    if (waypoints.length) ro.waypoints = waypoints;
    const curve = Math.max(-2.5, Math.min(2.5, Number(r.sea_curve) || 0));
    if (curve) ro.sea_curve = curve;
    cleanRoutes.push(ro);
  });
  wcOut.routes = cleanRoutes;

  const evMap = new Map();
  (Array.isArray(rawWc.event_seeds) ? rawWc.event_seeds : []).forEach(e => {
    if (isPlainObj(e) && String(e.name || "").trim()) {
      const nm = String(e.name).trim();
      evMap.set(nm, { ...e, name: nm, weight: safeNum(e.weight, 2, 0.1), desc: String(e.desc || "") });
    }
  });
  wcOut.event_seeds = Array.from(evMap.values());
  ["weathers", "base_meals", "carry_items", "forbidden_characters", "backup_wardrobe"].forEach(k => {
    wcOut[k] = Array.isArray(rawWc[k]) ? [...new Set(safeStrArr(rawWc[k]))] : [];
  });
  const cleanFest = {};
  if (isPlainObj(rawWc.festivals)) {
    Object.entries(rawWc.festivals).forEach(([k, v]) => {
      const dk = String(k).trim();
      if (isValidMonthDay(dk) && isPlainObj(v) && String(v.name || "").trim()) {
        cleanFest[dk] = { ...v, name: String(v.name).trim(), foods: [...new Set(safeStrArr(v.foods))] };
      }
    });
  }
  wcOut.festivals = cleanFest;

  const rosterMap = new Map();
  (Array.isArray(rawWc.roster) ? rawWc.roster : []).forEach(r => {
    if (isPlainObj(r) && String(r.name || "").trim()) {
      const nm = String(r.name).trim();
      rosterMap.set(nm, {
        ...r, name: nm, group: String(r.group || "常驻"), weight: safeNum(r.weight, 2, 0.1),
        only_cities: [...new Set(safeStrArr(r.only_cities))], tags: [...new Set(safeStrArr(r.tags))],
        track_away: safeBool(r.track_away, false),
        transport_preferences: [...new Set(safeStrArr(r.transport_preferences))]
      });
      if (!validAvatarRef(r.avatar_ref)) delete rosterMap.get(nm).avatar_ref;
    }
  });
  wcOut.roster = Array.from(rosterMap.values());

  const mutexMap = new Map();
  (Array.isArray(rawWc.mutex_rules) ? rawWc.mutex_rules : []).forEach(m => {
    if (isPlainObj(m) && String(m.target || "").trim()) {
      const tgt = String(m.target).trim();
      mutexMap.set(tgt, { ...m, target: tgt, mutex_with: [...new Set(safeStrArr(m.mutex_with).filter(x => x !== tgt))], note: String(m.note || "") });
    }
  });
  wcOut.mutex_rules = Array.from(mutexMap.values());

  const cleanLore = [], seenLoreIds = new Set();
  (Array.isArray(parsed.lore_entries) ? parsed.lore_entries : []).forEach((l, idx) => {
    if (!isPlainObj(l) || !String(l.name || "").trim() || typeof l.content !== "string") return;
    const nm = String(l.name).trim();
    let lid = String(l.id || "").trim();
    if (!lid || seenLoreIds.has(lid)) {
      const baseId = `lore_${idx + 1}_${makeSimpleHashHex(`${nm}|${idx}`)}`;
      lid = baseId;
      let suf = 2;
      while (seenLoreIds.has(lid)) { lid = `${baseId}_${suf}`; suf += 1; }
    }
    seenLoreIds.add(lid);
    const smMode = String(l.scope_match_mode || "all").trim().toLowerCase() === "any" ? "any" : "all";
    const rawCs = String(l.chat_scope || "all").trim().toLowerCase();
    const csOk = ["all", "private", "group"].includes(rawCs);
    const hasRawLogic = l.selective_logic !== undefined && l.selective_logic !== null && String(l.selective_logic).trim() !== "";
    const normLogic = hasRawLogic ? String(l.selective_logic).trim().toUpperCase() : "AND_ANY";
    const logicOk = ["AND_ANY", "AND_ALL", "NOT_ANY", "NOT_ALL"].includes(normLogic);
    let scanDepthVal = undefined;
    let scanDepthOk = true;
    if (l.scan_depth !== undefined && l.scan_depth !== null && l.scan_depth !== "") {
      const sdNum = Number(l.scan_depth);
      if (typeof l.scan_depth === "boolean" || !Number.isFinite(sdNum) || !Number.isInteger(sdNum) || sdNum < 0) {
        scanDepthOk = false;
      } else {
        scanDepthVal = Math.min(200, sdNum);
      }
    }
    const forceDraft = !csOk || !logicOk || !scanDepthOk;
    const enabledVal = (!forceDraft) && safeBool(l.enabled, true) && !(safeBool(l.disabled, false) || safeBool(l.disable, false));
    const migWarns = [...new Set(safeStrArr(l.migration_warnings))];
    const rawConstraints = isPlainObj(l.import_raw_constraints) ? { ...l.import_raw_constraints } : {};
    if (!logicOk) {
      rawConstraints.selective_logic = l.selective_logic;
      migWarns.push(`原条目 selective_logic=${String(l.selective_logic)} 不合法，为防篡改触发逻辑已加隔离锁并降级为禁用草稿`);
    }
    if (!scanDepthOk) {
      rawConstraints.scan_depth = l.scan_depth;
      migWarns.push(`原条目 scan_depth=${String(l.scan_depth)} 不合法，为防扩大扫描范围已加隔离锁并降级为禁用草稿`);
    }
    const item = {
      ...l, id: lid, name: nm, enabled: enabledVal, constant: safeBool(l.constant, false),
      keys: safeStrArr(l.keys), secondary_keys: safeStrArr(l.secondary_keys),
      selective_logic: logicOk ? normLogic : "AND_ANY",
      priority: safeInt(l.priority, 50), probability: safeNum(l.probability, 1, 0, 1),
      duration_seconds: safeInt(l.duration_seconds, 0, 0, 31536000), cooldown_turns: safeInt(l.cooldown_turns, 0, 0),
      scope_users: [...new Set(safeStrArr(l.scope_users))], scope_groups: [...new Set(safeStrArr(l.scope_groups))],
      scope_sessions: [...new Set(safeStrArr(l.scope_sessions))], scope_any: [...new Set(safeStrArr(l.scope_any))],
      scope_match_mode: smMode, scope_restricted_unmapped: forceDraft || safeBool(l.scope_restricted_unmapped, false),
      chat_scope: csOk ? rawCs : "all", use_regex: safeBool(l.use_regex, false),
      case_sensitive: safeBool(l.case_sensitive, false), whole_word: safeBool(l.whole_word, false),
      exclude_recursion: safeBool(l.exclude_recursion, false), prevent_recursion: safeBool(l.prevent_recursion, false),
      content: String(l.content)
    };
    delete item.disable; delete item.disabled;
    if (scanDepthVal !== undefined) item.scan_depth = scanDepthVal;
    else delete item.scan_depth;
    if (forceDraft) item.migration_status = "disabled_draft";
    if (migWarns.length) item.migration_warnings = migWarns;
    if (Object.keys(rawConstraints).length) item.import_raw_constraints = rawConstraints;
    if (l.sticky_turns !== undefined && l.sticky_turns !== null && l.sticky_turns !== "") item.sticky_turns = safeInt(l.sticky_turns, 0, 0);
    else delete item.sticky_turns;
    cleanLore.push(item);
  });
  base.lore_entries = cleanLore;

  const charMap = new Map();
  (Array.isArray(parsed.characters_dict) ? parsed.characters_dict : []).forEach(c => {
    if (isPlainObj(c) && String(c.name || "").trim()) {
      const nm = String(c.name).trim();
      charMap.set(nm, { ...c, name: nm, aliases: [...new Set(safeStrArr(c.aliases))], desc: String(c.desc || "") });
      if (!validAvatarRef(c.avatar_ref)) delete charMap.get(nm).avatar_ref;
    }
  });
  base.characters_dict = Array.from(charMap.values());
  base.flavor_eggs = Array.isArray(parsed.flavor_eggs) ? [...new Set(safeStrArr(parsed.flavor_eggs))] : [];
  return base;
}

function validateFullPackStructure(parsed) {
  if (!isPlainObj(parsed)) return "JSON 根结构必须是对象。";
  for (const k of ["pack_meta", "world_config", "persona_splits"]) {
    if (!isPlainObj(parsed[k])) return `世界包缺少必要对象字段「${k}」或类型错误。`;
  }
  for (const k of ["lore_entries", "characters_dict", "flavor_eggs"]) {
    if (!Array.isArray(parsed[k])) return `世界包缺少必要数组字段「${k}」或类型错误。`;
  }
  const wc = parsed.world_config;
  for (const k of ["indoor_zones", "cities", "routes", "event_seeds", "weathers", "base_meals", "carry_items", "roster", "mutex_rules", "forbidden_characters", "backup_wardrobe"]) {
    if (!Array.isArray(wc[k])) return `world_config.${k} 缺失或不是数组。`;
  }
  if (!isPlainObj(wc.festivals)) return "world_config.festivals 缺失或不是对象。";
  if (Array.isArray(wc.base_floors) && wc.base_floors.some(fl => isPlainObj(fl) && Array.isArray(fl.rooms) && fl.rooms.length > 0)) {
    return "住所房间必须统一存放在 indoor_zones 中，不允许在 base_floors[].rooms 中携带房间数据。";
  }
  for (const le of parsed.lore_entries) {
    if (!isPlainObj(le)) return "lore_entries 包含非对象条目。";
    const nm = String(le.name || "(未命名条目)").trim() || "(未命名条目)";
    if (le.selective_logic !== undefined && le.selective_logic !== null && String(le.selective_logic).trim() !== "") {
      const sl = String(le.selective_logic).trim().toUpperCase();
      if (!["AND_ANY", "AND_ALL", "NOT_ANY", "NOT_ALL"].includes(sl)) {
        return `世界书条目「${nm}」的 selective_logic 值「${le.selective_logic}」不合法（仅允许 AND_ANY / AND_ALL / NOT_ANY / NOT_ALL），已拒绝导入。`;
      }
    }
    if (le.chat_scope !== undefined && le.chat_scope !== null && String(le.chat_scope).trim() !== "") {
      const cs = String(le.chat_scope).trim().toLowerCase();
      if (!["all", "private", "group"].includes(cs)) {
        return `世界书条目「${nm}」的 chat_scope 值「${le.chat_scope}」不合法（仅允许 all / private / group），已拒绝导入。`;
      }
    }
    if (le.scan_depth !== undefined && le.scan_depth !== null && le.scan_depth !== "") {
      const sd = Number(le.scan_depth);
      if (typeof le.scan_depth === "boolean" || !Number.isFinite(sd) || !Number.isInteger(sd) || sd < 0) {
        return `世界书条目「${nm}」的 scan_depth 值「${le.scan_depth}」不合法（必须为非负整数），已拒绝导入。`;
      }
    }
  }
  return "";
}

function makeListCard(titleText, subText, onDelete, onClickTitle = null, extraActionBtn = null) {
  const wrap = document.createElement("div"); wrap.className = "list-item";
  const head = document.createElement("div"); head.className = "list-head";
  const span = document.createElement("span"); span.append(titleText);
  if (onClickTitle) { span.style.cursor = "pointer"; span.style.color = "var(--primary)"; span.onclick = onClickTitle; }
  const btnBox = document.createElement("div"); btnBox.style.display = "flex"; btnBox.style.gap = "6px";
  if (extraActionBtn) btnBox.appendChild(extraActionBtn);
  const btn = document.createElement("button"); btn.className = "danger"; btn.textContent = "删除";
  btn.onclick = (e) => { e.stopPropagation(); onDelete(); };
  btnBox.appendChild(btn); head.appendChild(span); head.appendChild(btnBox); wrap.appendChild(head);
  if (subText) { const hint = document.createElement("div"); hint.className = "hint"; hint.append(subText); wrap.appendChild(hint); }
  return wrap;
}

async function apiCall(method, endpoint, body = null) {
  if (!hostBridge || !hostConnected) throw new Error("当前处于离线预览模式，无法连接后端。");
  if (method === "POST" && endpoint === "pack/export_slice") {
    const hasDraft = packDirty || hasUnsavedFormInput() || Boolean(layoutPreviewPos) || Boolean(cityLayoutPreviewMap);
    if (hasDraft) {
      const reasons = [];
      if (packDirty) reasons.push("画布有未保存到服务器的改动");
      if (hasUnsavedFormInput()) reasons.push(`有未提交的表单输入（${getDirtyFormNames().join("、")}）`);
      if (layoutPreviewPos) reasons.push("有未应用的地区排布预览");
      if (cityLayoutPreviewMap) reasons.push("有未应用的城内排布预览");
      if (!confirm(`⚠️ 检测到当前${reasons.join("；")}。\n分页面导出读取的是服务器已保存版本，不包含上述未保存内容。\n\n确定仍要导出旧服务器数据吗？（建议先点取消并保存世界包）`)) {
        throw new Error("已取消导出，请先应用预览、提交表单并保存世界包。");
      }
    }
  }
  const res = method === "GET" ? await hostBridge.apiGet(endpoint) : await hostBridge.apiPost(endpoint, body || {});
  if (!isPlainObj(res)) throw new Error("后端返回格式异常");
  if (res.status === "error" || res.ok === false) throw new Error(res.message || res.error || "接口返回错误");
  if (isPlainObj(res.data)) {
    if (res.data.status === "error" || res.data.ok === false) throw new Error(res.data.message || res.data.error || "接口返回错误");
    if (typeof res.data.ok === "boolean") return res.data;
  }
  if (isPlainObj(res.payload) && (res.payload.status === "error" || res.payload.ok === false)) throw new Error(res.payload.message || res.payload.error || "接口返回错误");
  if (typeof res.ok === "boolean") return res;
  if (res.world_state !== undefined || res.active_pack !== undefined || res.config_schema !== undefined) return { ok: true, payload: res };
  return { ok: true, ...res };
}

function extractPayload(res) {
  if (!isPlainObj(res)) return null;
  if (isPlainObj(res.payload)) return res.payload;
  if (isPlainObj(res.data)) return res.data;
  if (isPlainObj(res.world_state) || isPlainObj(res.active_pack) || (isPlainObj(res.clock) && isPlainObj(res.timeline_state))) return res;
  return null;
}

function syncCleanConfigFieldsFromPayload(incomingConfig, incomingSchema, forceOverwriteAll = false) {
  if (isPlainObj(incomingSchema) && Object.keys(incomingSchema).length) configSchema = incomingSchema;
  if (!isPlainObj(incomingConfig)) return;
  const container = document.getElementById("configContainer");
  const hasRendered = Boolean(container && container.querySelector("[data-cfg-sec]"));
  if (forceOverwriteAll || !hasRendered) {
    pluginConfig = JSON.parse(JSON.stringify(incomingConfig));
    if (forceOverwriteAll) clearConfigDirty();
    renderConfigPanel();
    return;
  }
  Object.entries(incomingConfig).forEach(([sec, secObj]) => {
    if (!isPlainObj(secObj)) return;
    if (!isPlainObj(pluginConfig[sec])) pluginConfig[sec] = {};
    Object.entries(secObj).forEach(([key, val]) => {
      if (!dirtyConfigFields.has(`${sec}.${key}`)) pluginConfig[sec][key] = val;
    });
  });
  container.querySelectorAll("[data-cfg-sec]").forEach(el => {
    const sec = el.getAttribute("data-cfg-sec"), key = el.getAttribute("data-cfg-key"), type = el.getAttribute("data-cfg-type");
    if (!sec || !key || dirtyConfigFields.has(`${sec}.${key}`)) return;
    const secObj = isPlainObj(pluginConfig[sec]) ? pluginConfig[sec] : {};
    if (!(key in secObj)) return;
    const val = secObj[key];
    if (type === "bool") el.checked = safeBool(val, false);
    else if (type === "list") el.value = Array.isArray(val) ? val.join("\n") : "";
    else el.value = val !== undefined && val !== null ? String(val) : "";
  });
}

function updateAppliedSnapshotFromPack(rawPack) {
  const norm = isPlainObj(rawPack) ? deepNormalizePack(rawPack) : null;
  if (!norm) return;
  appliedPackMeta = JSON.parse(JSON.stringify(norm.pack_meta || {}));
  appliedCities = JSON.parse(JSON.stringify((norm.world_config && norm.world_config.cities) || []));
  appliedRoutes = JSON.parse(JSON.stringify((norm.world_config && norm.world_config.routes) || []));
  appliedTransportModes = JSON.parse(JSON.stringify((norm.world_config && norm.world_config.transport_modes) || []));
}

function applyBootstrapPayload(payload, { syncPack = false, resetFormsOnSync = false, syncConfig = false, updateApplied = false, syncSavedPositions = false, updateEditorBaseVersion = false, applyLiveState = true } = {}) {
  if (!isPlainObj(payload)) return;
  if (applyLiveState) {
    worldState = isPlainObj(payload.world_state) ? payload.world_state : {};
    if (isPlainObj(payload.dynamic_state)) dynamicState = payload.dynamic_state;
    if (isPlainObj(payload.wizard_catalog)) wizardCatalog = payload.wizard_catalog;
    if (typeof payload.away_verb === "string" && payload.away_verb) awayVerb = payload.away_verb;
    uiExtras = isPlainObj(payload.ui_extras) ? payload.ui_extras : {};
    applyOverviewSample(uiExtras.clock, null, payload.companion_context, payload.integration_status);
    if (syncPack && uiExtras.clock?.default_notation) {
      t0TimeNotation = uiExtras.clock.default_notation === "traditional" ? "traditional" : "numeric";
    }
    if (isPlainObj(payload.diagnostics)) lastDiagnosticsSnapshot = payload.diagnostics;
    importsFiles = Array.isArray(payload.imports_files) ? payload.imports_files : [];
    if (Array.isArray(payload.world_templates)) worldTemplates = payload.world_templates;
    appliedThreeDayOverview = isPlainObj(payload.three_day_overview) ? JSON.parse(JSON.stringify(payload.three_day_overview)) : null;
    const relBox = document.getElementById("relationBox");
    if (relBox) relBox.textContent = payload.relationship_report || "暂无关系记录";
    const saveSt = payload.save_status || {};
    const saveHint = document.getElementById("ovSaveHint");
    if (saveHint) {
      saveHint.className = saveSt.state_ok === false ? "warn" : (saveSt.seed_ok === false ? "amber" : "hint");
      saveHint.textContent = saveSt.state_ok === false ? "警告：最近一次主状态存档写入失败。" : (saveSt.seed_ok === false ? "提示：主状态已保存，外部桥接日程种子暂未同步。" : "提示：「重置当日人物」仅重抽今天出场人物与位置，不改变停靠点、航线、同伴行程与天气。");
    }
  }
  if (isPlainObj(payload.lore_audit)) renderLoreAuditPanel(payload.lore_audit);
  if (typeof payload.companion_linked === "boolean") overviewCompanionLinked = payload.companion_linked;
  syncCleanConfigFieldsFromPayload(payload.config, payload.config_schema, Boolean(syncConfig));
  updateOverviewCompanionBanner();
  if ((updateApplied || appliedPackMeta === null) && isPlainObj(payload.active_pack)) updateAppliedSnapshotFromPack(payload.active_pack);
  if ((syncPack || updateEditorBaseVersion) && typeof payload.pack_version === "string" && payload.pack_version) editorBasePackVersion = payload.pack_version;

  if (syncPack && isPlainObj(payload.active_pack)) {
    const norm = deepNormalizePack(payload.active_pack);
    if (norm) pack = norm;
    cancelLayoutPreview(true); cancelCityRelayoutPreview(true);
    syncNodePosFromPack(); resetLinkModeState(); resetMapEditLock();
    if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.resetModes === "function") window.LivingWorldTerrain.resetModes();
    cachedTerritoryResult = null;
    switchSidebarState("world"); clearPackDirty();
    if (resetFormsOnSync) {
      clearAllFormDirtyFlags(); closeCityDetailCard(); exitCityInteriorView(true);
      if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.resetOnPackSwitch === "function") window.LivingWorldFloorEditor.resetOnPackSwitch();
      clearCitySelection(true); clearZoneForm(true); clearEventForm(true); clearFestForm();
      clearRosterSelection(true); clearMutexForm(); clearCharDictSelection(true); clearLoreSelection(true);
    } else {
      if (activeInteriorCityName && !(pack.world_config.cities || []).some(c => c.name === activeInteriorCityName)) exitCityInteriorView(true);
      if (detailCityName && !(pack.world_config.cities || []).some(c => c.name === detailCityName)) closeCityDetailCard();
    }
  } else if (updateApplied && syncSavedPositions && isPlainObj(payload.active_pack) && isPlainObj(payload.active_pack.world_config)) {
    (payload.active_pack.world_config.cities || []).forEach(sc => {
      if (isPlainObj(sc) && sc.name && sc.pos) {
        nodePos[sc.name] = { x: sc.pos.x, y: sc.pos.y };
        const lc = (pack.world_config.cities || []).find(c => c.name === sc.name);
        if (lc) lc.pos = { x: sc.pos.x, y: sc.pos.y };
      }
    });
  }
  if (window.LivingWorldLoaderWizard && typeof window.LivingWorldLoaderWizard.updateLoaderCache === "function") {
    window.LivingWorldLoaderWizard.updateLoaderCache(pack, worldState);
  }
  if (syncPack) {
    renderAll();
    if (resetFormsOnSync && !restoreWorldMapViewPref()) fitAllCitiesInView();
  } else {
    renderMap();
    if (detailCityName) renderCityDetailCard();
    if (activeInteriorCityName) renderCityInterior();
  }
  if (window.LivingWorldPageIO && typeof window.LivingWorldPageIO.refresh === "function") window.LivingWorldPageIO.refresh();
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.refresh === "function") window.LivingWorldTransportUI.refresh();
  renderOverview();
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refreshPresence === "function") {
    window.LivingWorldFloorEditor.refreshPresence();
  }
  validateWorld();
  if (syncPack) clearPackDirty();
}

async function copyDesensitizedDiagnostics() {
  let diag = lastDiagnosticsSnapshot;
  if (hostConnected) {
    try {
      const res = await apiCall("GET", "diagnostics");
      const pl = extractPayload(res);
      if (isPlainObj(pl)) diag = pl;
    } catch (_) {}
  }
  if (!isPlainObj(diag)) {
    diag = {
      plugin: "astrbot_plugin_living_world",
      display_name: "给TA的世界",
      offline: !hostConnected,
      cities_count: (pack.world_config.cities || []).length,
      routes_count: (pack.world_config.routes || []).length,
      zones_count: (pack.world_config.indoor_zones || []).length,
      lore_entries_count: (pack.lore_entries || []).length,
      user_agent: navigator.userAgent
    };
  }
  const text = JSON.stringify({ ...diag, browser_ua: navigator.userAgent.slice(0, 120), viewport: `${window.innerWidth}x${window.innerHeight}` }, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    showToast("已复制脱敏诊断摘要（零聊天记录与世界书隐私），可直接粘贴至 Bug 反馈。", "ok");
  } catch (_) {
    await studioPrompt("请手动复制下方脱敏诊断摘要：", text);
  }
}

function openGitHubIssues() {
  window.open(GITHUB_ISSUES_URL, "_blank", "noopener,noreferrer");
}

function renderStatusSlotsBar() {
  const bar = document.getElementById("statusSlotsBar");
  const outerCard = document.getElementById("statusSlotsCard");
  if (!bar) return;
  bar.innerHTML = "";
  const liveSlots = (hostConnected && isPlainObj(worldState) && Array.isArray(worldState.status_slots) && worldState.status_slots.length)
    ? worldState.status_slots
    : (Array.isArray(pack.world_config && pack.world_config.status_slots) ? pack.world_config.status_slots : []);
  const enabledSlots = liveSlots.filter(s => s && s.enabled !== false);
  if (!enabledSlots.length) {
    if (outerCard) outerCard.style.display = "none";
    return;
  }

  const latestRefill = String((worldState && worldState.latest_refill_note) || "").trim();
  const yLedger = String((worldState && worldState.yesterday_ledger_summary) || "").trim();
  const iconForRole = (role) => role === "currency" ? "💰" : (role === "ammo" ? "🔫" : (role === "supply" ? "📦" : "⚡"));

  enabledSlots.forEach(s => {
    const role = String(s.slot_role || "capacity");
    const unbounded = Boolean(s.unbounded);
    const val = Number(s.value || 0);
    const mx = Math.max(1, Number(s.max || 100));
    const lowTh = (s.low_threshold !== undefined && s.low_threshold !== null && s.low_threshold !== "") ? Number(s.low_threshold) : 20;
    const richTh = (s.rich_threshold !== undefined && s.rich_threshold !== null && s.rich_threshold !== "") ? Number(s.rich_threshold) : Math.max(lowTh * 3, 200);
    const isLow = val <= lowTh;
    const unit = String(s.unit || "");
    const step = unbounded && role === "currency" ? 50 : 20;

    const card = document.createElement("div");
    card.className = "supply-card" + (isLow ? " low" : "");

    const top = document.createElement("div");
    top.className = "supply-top";
    const nm = document.createElement("span");
    nm.innerHTML = `${iconForRole(role)} <strong>${s.name || s.id}</strong>`;
    const right = document.createElement("div");
    right.className = "toolbar";

    const vSpan = document.createElement("span");
    vSpan.className = "supply-val" + (isLow ? " low" : "");
    vSpan.textContent = unbounded
      ? `${val.toLocaleString()}${unit}${isLow ? " · 偏紧" : ""}`
      : `${val}/${mx}${unit}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "primary";
    btn.style.cssText = "padding:2px 8px; font-size:11.5px;";
    btn.disabled = writeOpInFlight;
    btn.textContent = `+${step}`;
    btn.title = hostConnected ? `补充 +${step}${unit} 并立即持久化` : `离线模拟补充 +${step}${unit}`;
    btn.onclick = () => refillStatusSlotQuick(s, step);

    right.appendChild(vSpan);
    right.appendChild(btn);
    top.appendChild(nm);
    top.appendChild(right);
    card.appendChild(top);

    if (!unbounded) {
      const track = document.createElement("div");
      track.className = "hud-bar-track";
      track.style.marginTop = "6px";
      const fill = document.createElement("div");
      fill.className = "hud-bar-fill" + (isLow ? " warm" : "");
      fill.style.width = `${Math.max(0, Math.min(100, Math.round((val / mx) * 100)))}%`;
      track.appendChild(fill);
      card.appendChild(track);
    }

    const noteEl = document.createElement("div");
    noteEl.className = "hint";
    noteEl.style.marginTop = "4px";
    if (role === "currency") {
      if (latestRefill) noteEl.textContent = latestRefill;
      else if (isLow) noteEl.textContent = "手头偏紧 · 今日倾向外出打工或接委托攒钱";
      else if (val >= richTh) noteEl.textContent = (yLedger ? `昨日：${yLedger} · ` : "") + "预算宽裕，想出门逛逛添置小物";
      else noteEl.textContent = yLedger ? `昨日结余：${yLedger}` : "收支平稳";
    } else if (isLow) {
      noteEl.textContent = s.low_hint || "余量偏低，建议就近补给";
    } else if (role === "supply" && val >= richTh) {
      noteEl.textContent = "补给充足 · 适合向更远新城市航行";
    }
    if (noteEl.textContent) card.appendChild(noteEl);
    bar.appendChild(card);
  });

  if (outerCard) outerCard.style.display = "";
}
// ---------- views/world-studio/app.js [Part 1/3] 结束 ----------
// ---------- views/world-studio/app.js [Part 2/3] ----------
async function refillStatusSlotQuick(slotObj, delta = 20) {
  if (!slotObj) return;
  const sid = String(slotObj.id || slotObj.name || "").trim();
  if (!sid) return;
  if (!hostConnected) {
    const unbounded = Boolean(slotObj.unbounded);
    const maxV = Number(slotObj.max || 100);
    const nextVal = unbounded ? Math.max(0, Number(slotObj.value || 0) + delta) : Math.min(maxV, Math.max(0, Number(slotObj.value || 0) + delta));
    slotObj.value = nextVal;
    if (isPlainObj(worldState) && Array.isArray(worldState.status_slots)) {
      const targetSt = worldState.status_slots.find(x => x && x.id === slotObj.id);
      if (targetSt) targetSt.value = nextVal;
    }
    renderStatusSlotsBar();
    showToast(`离线预览：已将「${slotObj.name}」更新为 ${unbounded ? nextVal : `${nextVal}/${maxV}`}。`, "ok");
    return;
  }
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const myStateMutSeq = ++stateMutSeq;
  bootstrapInvalidateSeq += 1;
  inFlightMutations += 1;
  setWriteBusy(true);
  try {
    const res = await apiCall("POST", "action/refill_slot", { slot_id: sid, amount: delta });
    bootstrapInvalidateSeq += 1;
    const pl = extractPayload(res);
    if (myStateMutSeq === stateMutSeq && pl) {
      // 仅刷新运行态快照，绝不把运行态数值写回本地未保存的 pack.world_config.status_slots 草稿
      applyBootstrapPayload(pl, { applyLiveState: true });
      renderStatusSlotsBar();
    }
    showToast(res.message || `已补充「${slotObj.name}」并持久化到运行状态！`, "ok");
  } catch (err) {
    bootstrapInvalidateSeq += 1;
    showToast(err.message || String(err), "err");
  } finally {
    inFlightMutations = Math.max(0, inFlightMutations - 1);
    setWriteBusy(false);
    renderStatusSlotsBar();
  }
}

async function reloadFromServer(options = {}) {
  const initial = Boolean(options && options.initial);
  if (!hostConnected) return showToast("当前为离线预览模式，使用本地画布数据。", "info");
  let wantSyncPack = true;
  if (!initial && (packDirty || hasUnsavedFormInput() || Boolean(layoutPreviewPos) || Boolean(cityLayoutPreviewMap))) {
    const dirtyForms = getDirtyFormNames();
    wantSyncPack = confirm(`当前有未保存的世界包修改${dirtyForms.length ? `（含：${dirtyForms.join("、")}）` : ""}。\n确定放弃草稿并重新同步服务器数据吗？`);
  }
  let wantSyncConfig = true;
  if (!initial && dirtyConfigFields.size > 0) wantSyncConfig = confirm("「6. 插件全局配置」有未保存修改，确定放弃并重新拉取吗？");
  const reqPackSeq = packEditSeq, reqFormSeq = formEditSeq, reqCfgSeq = configEditSeq;
  const myFetchSeq = ++bootstrapFetchSeq;
  bootstrapPendingSeq = myFetchSeq;
  const hadInFlight = inFlightMutations > 0;
  const startInvSeq = bootstrapInvalidateSeq;
  try {
    const res = await apiCall("GET", "bootstrap");
    if (myFetchSeq !== bootstrapFetchSeq || hadInFlight || startInvSeq !== bootstrapInvalidateSeq) return false;
    const payload = extractPayload(res);
    if (!payload) throw new Error("后端未返回有效数据");
    const finalSyncPack = wantSyncPack && (packEditSeq === reqPackSeq) && (formEditSeq === reqFormSeq);
    const finalSyncConfig = wantSyncConfig && (configEditSeq === reqCfgSeq);
    studioPeopleDraws.clear();
    applyBootstrapPayload(payload, { syncPack: finalSyncPack, resetFormsOnSync: finalSyncPack, syncConfig: finalSyncConfig, updateApplied: true, applyLiveState: true });
    if (!initial) for (const section of ["members", "ecosystem"]) void loadOverviewDesk(section);
    const badge = document.getElementById("connBadge");
    if (badge) badge.textContent = "已连接宿主";
    if (!initial) showToast((finalSyncPack && finalSyncConfig) ? "已同步最新世界状态与配置。" : "已刷新今日实时状态（未保存草稿已保留）。", "ok");
    return true;
  } catch (err) {
    if (myFetchSeq !== bootstrapFetchSeq || startInvSeq !== bootstrapInvalidateSeq) return false;
    showToast(err.message || String(err), "err");
    if (initial) {
      const badge = document.getElementById("connBadge");
      if (badge) badge.textContent = "宿主已连接（接口拉取失败）";
    }
    return false;
  } finally {
    if (bootstrapPendingSeq === myFetchSeq) bootstrapPendingSeq = 0;
  }
}

function applyOverviewSample(clock, timeline, companion, status) {
  if (isPlainObj(clock)) uiExtras.clock = clock;
  clockReceivedAt = performance.now();
  liveTimelineState = timeline;
  companionDailyContext = isPlainObj(companion) ? companion : null;
  integrationStatus = isPlainObj(status) ? status : null;
}

async function refreshLiveOverview() {
  if (!hostConnected || document.hidden || liveOverviewPending || bootstrapPendingSeq || inFlightMutations) return;
  liveOverviewPending = true;
  const fetchSeq = bootstrapFetchSeq, invalidateSeq = bootstrapInvalidateSeq;
  try {
    let timeout;
    const response = await Promise.race([
      apiCall("GET", "overview/live"),
      new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error("实时状态请求超时")), 10000);
      }),
    ]).finally(() => clearTimeout(timeout));
    const payload = extractPayload(response);
    if (fetchSeq !== bootstrapFetchSeq || invalidateSeq !== bootstrapInvalidateSeq || inFlightMutations) return;
    if (!isPlainObj(payload?.clock) || !Number.isFinite(payload.clock.wall_time_ms)
        || !Number.isFinite(new Date(payload.clock.wall_time_ms).getTime())
        || !isPlainObj(payload.timeline_state) || !isPlainObj(payload.integration_status)
        || (payload.companion_context !== null && !isPlainObj(payload.companion_context))) return;
    applyOverviewSample(payload.clock, payload.timeline_state, payload.companion_context, payload.integration_status);
    renderOverviewClockAndTimeline();
  } catch (_) {
    // Keep the last sample until its lease expires. The next tick retries.
  } finally {
    liveOverviewPending = false;
  }
}

let packSavePromptOpen = false;
async function savePackToServer(resetTravel = false, forceOverwrite = false) {
  if (writeOpInFlight || packSavePromptOpen) return showToast("上一笔保存或更新请求正在处理中，请稍候完成后再试。", "info");
  packSavePromptOpen = true;
  try {
    if (window.LivingWorldStudioResidenceEngine) {
      window.LivingWorldStudioResidenceEngine.sanitizeDraft();
      const residenceCheck = window.LivingWorldStudioResidenceEngine.validateDraft();
      if (!residenceCheck.ok) return await studioAlert(`住所保存已阻止：\n${residenceCheck.errors.join("\n")}`);
    }
    const dims = getMapWorldSize();
    const outCities = (pack.world_config.cities || []).filter(c => {
      const p = hasOwnProp(nodePos, c.name) ? nodePos[c.name] : normalizeCityPos(c.pos);
      return p && (p.x > dims.w || p.y > dims.h);
    });
    if (outCities.length > 0 && !(await studioConfirm(`画布越界警告：${outCities.map(c => c.name).join("、")} 超出 ${dims.w}×${dims.h}，保存将收拢至边缘，是否继续？`))) return;
    const resVal = validateWorld({ ignoreOutOfBoundsWarn: outCities.length > 0 });
    if (resVal.level === "error") return await studioAlert(`保存已阻止：\n${resVal.message}`);
    if (!forceOverwrite) {
      if (layoutPreviewPos) {
        if (!(await studioConfirm("当前地区排布处于预览状态，是否立即应用到草稿并继续保存？"))) return;
        applyLayoutPreview(true);
      }
      if (cityLayoutPreviewMap) {
        if (!(await studioConfirm("当前城内排布处于预览状态，是否立即应用到草稿并继续保存？"))) return;
        applyCityRelayoutPreview(true);
      }
      const dirtyFormsBefore = getDirtyFormNames();
      if (dirtyFormsBefore.length > 0 && !(await studioConfirm(`右侧【${dirtyFormsBefore.join("、")}】有未点击提交按钮的输入，直接保存不会包含这些未提交内容，是否继续？`))) return;
      if (resVal.level === "warn" && !(await studioConfirm(`${resVal.message}\n\n是否忽略提醒并继续保存？`))) return;
      if (resetTravel && !(await studioConfirm("确定替换应用并重置当前行程进度吗？"))) return;
    }
  } finally {
    packSavePromptOpen = false;
  }
  if (writeOpInFlight) return showToast("上一笔保存或更新请求正在处理中，请稍候完成后再试。", "info");
  syncPackPosFromNodePos();
  const sentPackSeq = packEditSeq, sentFormSeq = formEditSeq, hadFormDirty = hasUnsavedFormInput();
  const packSnapshot = JSON.parse(JSON.stringify(pack));
  const myPackMutSeq = ++packMutSeq, myStateMutSeq = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  let shouldForceRetry = false;
  try {
    const res = await apiCall("POST", "pack/save", {
      pack: packSnapshot, reset_travel: Boolean(resetTravel),
      expected_pack_version: editorBasePackVersion, force_overwrite: Boolean(forceOverwrite)
    });
    bootstrapInvalidateSeq += 1;
    const applyPack = (myPackMutSeq === packMutSeq), applyLive = (myStateMutSeq === stateMutSeq);
    const unchanged = (packEditSeq === sentPackSeq) && (formEditSeq === sentFormSeq) && !hadFormDirty;
    const payload = extractPayload(res);
    if (payload && (applyPack || applyLive)) {
      applyBootstrapPayload(payload, { syncPack: applyPack && unchanged, resetFormsOnSync: false, syncConfig: false, updateApplied: applyPack, syncSavedPositions: applyPack && (packEditSeq === sentPackSeq), updateEditorBaseVersion: applyPack, applyLiveState: applyLive });
    }
    if (applyPack && packEditSeq === sentPackSeq) {
      clearPackDirty(); resetMapEditLock();
      showToast(res.message || "世界包已保存并生效！", "ok");
    }
  } catch (err) {
    bootstrapInvalidateSeq += 1;
    const errMsg = err && err.message ? err.message : String(err);
    if (!forceOverwrite && (errMsg.includes("已被其他标签页") || errMsg.includes("阻止保存"))) {
      shouldForceRetry = await studioConfirm(`保存冲突：${errMsg}\n\n是否仍要【强行覆盖】服务器最新版本？`);
    } else studioAlert(`保存失败：\n${errMsg}`);
  } finally {
    inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false);
  }
  if (shouldForceRetry) return savePackToServer(resetTravel, true);
}

async function rerollRosterOnly() {
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const myStateMutSeq = ++stateMutSeq; bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "action/reroll_roster", {});
    studioPeopleDraws.clear();
    bootstrapInvalidateSeq += 1;
    if (myStateMutSeq === stateMutSeq && extractPayload(res)) applyBootstrapPayload(extractPayload(res), { applyLiveState: true });
    showToast(res.message || "已重置今日人物与位置！", "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally { inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false); }
}

async function rerollWorld(advanceRoute) {
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const todayButton = !advanceRoute && document.getElementById("btnRerollToday");
  const myStateMutSeq = ++stateMutSeq; bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  if (todayButton) {
    todayButton.textContent = "正在生成今日日程…";
    todayButton.setAttribute("aria-busy", "true");
  }
  try {
    const res = await apiCall("POST", "action/reroll_world", { advance_route: Boolean(advanceRoute) });
    studioPeopleDraws.clear();
    bootstrapInvalidateSeq += 1;
    if (myStateMutSeq === stateMutSeq && extractPayload(res)) applyBootstrapPayload(extractPayload(res), { applyLiveState: true });
    showToast(res.message || (advanceRoute ? "路线推进完成！" : "重抽完成！"), "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally {
    if (todayButton) {
      todayButton.textContent = "重抽今日";
      todayButton.removeAttribute("aria-busy");
    }
    inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false);
  }
}

async function lockNextDestination() {
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const city = (document.getElementById("destCitySelect")?.value || "").trim();
  const reason = (document.getElementById("destReasonInput")?.value || "").trim();
  const transportMode = (document.getElementById("destModeSelect")?.value || "").trim();
  if (!city) return showToast("请先选择目标城市。", "err");
  const myStateMutSeq = ++stateMutSeq; bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "action/set_destination", {
      city_name: city,
      reason,
      transport_mode: transportMode
    });
    bootstrapInvalidateSeq += 1;
    if (myStateMutSeq === stateMutSeq && extractPayload(res)) applyBootstrapPayload(extractPayload(res), { applyLiveState: true });
    showToast(res.message || "已锁定下一站！", "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally { inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false); }
}

async function saveConfigToServer() {
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const container = document.getElementById("configContainer");
  if (!container || dirtyConfigFields.size === 0) return showToast("当前没有未保存的配置修改。", "info");
  const sentFieldSeqs = new Map(dirtyConfigFields), payload = {};
  container.querySelectorAll("[data-cfg-sec]").forEach(el => {
    const sec = el.getAttribute("data-cfg-sec"), key = el.getAttribute("data-cfg-key"), type = el.getAttribute("data-cfg-type");
    if (!sec || !key || !sentFieldSeqs.has(`${sec}.${key}`)) return;
    if (!isPlainObj(payload[sec])) payload[sec] = {};
    if (type === "bool") payload[sec][key] = Boolean(el.checked);
    else if (type === "int") { const rawInt = String(el.value || "").trim(); payload[sec][key] = /^-?\d+$/.test(rawInt) ? parseInt(rawInt, 10) : rawInt; }
    else if (type === "float") payload[sec][key] = parseFloat(el.value);
    else if (type === "list") payload[sec][key] = el.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    else payload[sec][key] = el.value;
  });
  const reqPackSeq = packEditSeq, reqFormSeq = formEditSeq, reqCfgSeq = configEditSeq;
  const wasDirty = packDirty || hasUnsavedFormInput() || Boolean(layoutPreviewPos);
  const myPackMutSeq = ++packMutSeq, myStateMutSeq = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "config/save", { config: payload });
    bootstrapInvalidateSeq += 1;
    const canSyncCfg = (configEditSeq === reqCfgSeq);
    if (canSyncCfg) clearConfigDirty();
    else { sentFieldSeqs.forEach((s, fid) => { if (dirtyConfigFields.get(fid) === s) dirtyConfigFields.delete(fid); }); updateConfigSaveButtonLabel(); }
    const resPayload = extractPayload(res);
    const applyPack = (myPackMutSeq === packMutSeq), applyLive = (myStateMutSeq === stateMutSeq);
    const canSyncPack = applyPack && !wasDirty && !packDirty && !hasUnsavedFormInput() && !layoutPreviewPos && !cityLayoutPreviewMap && (packEditSeq === reqPackSeq) && (formEditSeq === reqFormSeq);
    if (resPayload && (applyPack || applyLive)) {
      applyBootstrapPayload(resPayload, { syncPack: canSyncPack, resetFormsOnSync: canSyncPack, syncConfig: canSyncCfg, updateApplied: applyPack, applyLiveState: applyLive });
    }
    showToast(res.message || "配置已保存并热生效！", "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally { inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false); }
}

function getAppliedPackMeta() { return (hostConnected && isPlainObj(appliedPackMeta)) ? appliedPackMeta : (isPlainObj(pack.pack_meta) ? pack.pack_meta : {}); }
function getAppliedCities() { return (hostConnected && Array.isArray(appliedCities)) ? appliedCities : (Array.isArray(pack.world_config && pack.world_config.cities) ? pack.world_config.cities : []); }
function getAppliedTransportModes() { return (hostConnected && Array.isArray(appliedTransportModes)) ? appliedTransportModes : (Array.isArray(pack.world_config && pack.world_config.transport_modes) ? pack.world_config.transport_modes : []); }
function isLiveStateStale() { return Boolean(hostConnected && isPlainObj(appliedThreeDayOverview) && isPlainObj(appliedThreeDayOverview.today) && appliedThreeDayOverview.today.is_stale_day); }

function getSubjectDisplayInfo() {
  const meta = getAppliedPackMeta();
  const subj = meta.travel_subject === "character_solo" ? "character_solo" : "mobile_base";
  const baseName = String(meta.base_name || "").trim() || (subj === "character_solo" ? "固定住所" : "移动住所");
  const charName = String(meta.character_name || "").trim();
  return { subj, baseName, charName };
}

function formatLocationPhrase(subj, baseName, charName, city) {
  if (!city) return `${baseName}日常`;
  if (subj === "character_solo") {
    return `${charName ? `${charName} ` : ""}当前位于 ${city}`;
  }
  return `${baseName} 停靠在 ${city}`;
}

function formatPrevDayStr(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) - 1));
  return Number.isNaN(dt.getTime()) ? "" : `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function formatNextDayStr(dateStr) {
  const m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "明日";
  const dt = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10) + 1));
  return Number.isNaN(dt.getTime()) ? "明日" : `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function computeThreeDayOverview() {
  if (hostConnected && isPlainObj(appliedThreeDayOverview)) {
    const y = isPlainObj(appliedThreeDayOverview.yesterday) ? appliedThreeDayOverview.yesterday : {};
    const t = isPlainObj(appliedThreeDayOverview.today) ? appliedThreeDayOverview.today : {};
    const tm = isPlainObj(appliedThreeDayOverview.tomorrow) ? appliedThreeDayOverview.tomorrow : {};
    return {
      yesterday: {
        hasRecord: Boolean(y.has_record), isExactYesterday: Boolean(y.is_exact_yesterday),
        date: String(y.date_label || y.date || "暂无"), travelText: String(y.travel_text || "暂无记录"),
        weather: y.weather ? `天气：${y.weather}` : "",
        activities: (Array.isArray(y.activities) ? y.activities : []).map(x => String(x || ""))
      },
      today: {
        date: String(t.date || "今日"), isStaleDay: Boolean(t.is_stale_day),
        expectedToday: String(t.expected_today || t.date || ""),
        storedDate: String(t.stored_date || (isPlainObj(worldState) ? worldState.date : "") || ""),
        travelText: String(t.travel_text || "-"), subjectNote: String(t.subject_note || ""),
        activities: (Array.isArray(t.activities) ? t.activities : []).map(x => String(x || ""))
      },
      tomorrow: { date: String(tm.date || "明日"), travelText: String(tm.travel_text || "-"), note: String(tm.note || "") }
    };
  }
  const st = isPlainObj(worldState) ? worldState : {};
  const tr = isPlainObj(st.travel) ? st.travel : {};
  const todayDate = String(st.date || "");
  const { subj: appSubj, baseName, charName } = getSubjectDisplayInfo();
  const subj = (st.travel_subject === "character_solo" || st.travel_subject === "mobile_base") ? st.travel_subject : appSubj;
  return {
    yesterday: { hasRecord: false, date: todayDate ? formatPrevDayStr(todayDate) : "暂无", travelText: "离线模式暂无昨日记录", weather: "", activities: [] },
    today: { date: todayDate || "今日", isStaleDay: false, expectedToday: todayDate || "今日", storedDate: todayDate, travelText: formatLocationPhrase(subj, baseName, charName, tr.city), subjectNote: "", activities: [] },
    tomorrow: { date: todayDate ? formatNextDayStr(todayDate) : "明日", travelText: "离线预览：明日行程将在运行后生成", note: "" }
  };
}

function renderDayActivitiesList(elId, items, emptyText) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = "";
  if (!items || !items.length) {
    if (emptyText) { const h = document.createElement("div"); h.className = "hint"; h.textContent = emptyText; el.appendChild(h); }
    return;
  }
  const ul = document.createElement("ul"); ul.className = "day-card-list";
  items.forEach(txt => { const li = document.createElement("li"); li.textContent = String(txt || ""); ul.appendChild(li); });
  el.appendChild(ul);
}

function switchScheduleDay(day) {
  if (day !== "yesterday" && day !== "today") return;
  t0ScheduleDay = day;
  document.getElementById("t0DayCardYesterday")?.classList.toggle("selected-day", day === "yesterday");
  document.getElementById("t0DayCardToday")?.classList.toggle("selected-day", day === "today");
  renderOverviewTimeline();
}

function toggleTimeNotation() {
  t0TimeNotation = t0TimeNotation === "traditional" ? "numeric" : "traditional";
  const pill = document.getElementById("t0TimeNotationPill");
  if (pill) pill.classList.toggle("right", t0TimeNotation === "traditional");
  renderOverviewClockAndTimeline();
}

function editHudPortraitRef() {
  openStudioAssetDialog(false);
}

const studioAssetFields = ["character_portrait_ref", "character_avatar_ref", "residence_icon_ref", "character_chibi_ref"];
const studioAssetPattern = /^assets\/([0-9a-f]{32}\.(?:png|jpe?g|webp|gif))$/u;
const studioAssetCache = new Map();
const studioAssetResolved = new Map();
const studioLocalImages = new WeakMap();

function validAvatarRef(ref) {
  return typeof ref === "string" && studioAssetPattern.test(ref);
}

function studioImageRef(field) {
  if (!hostConnected && studioLocalImages.get(pack)?.has(field)) return studioLocalImages.get(pack).get(field);
  const ref = pack?.pack_meta?.[field];
  if (typeof ref !== "string" || ref.length > 500 || /^(?:data|blob):/iu.test(ref)) return "";
  return ref;
}

function studioImageSrc(ref) {
  const match = studioAssetPattern.exec(ref);
  if (!match) return Promise.resolve(ref);
  if (studioAssetResolved.has(ref)) return Promise.resolve(studioAssetResolved.get(ref));
  if (!hostConnected) return Promise.resolve("");
  if (!studioAssetCache.has(ref)) {
    const pending = apiCall("POST", "assets/file", { id: match[1] }).then(response => {
      const { image, media } = extractPayload(response) || {};
      if (!image || !/^image\/(?:png|jpeg|webp|gif)$/u.test(media)) return "";
      const bytes = Uint8Array.from(atob(image), char => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: media }));
      studioAssetResolved.set(ref, url);
      return url;
    }).catch(() => "");
    studioAssetCache.set(ref, pending);
  }
  return studioAssetCache.get(ref);
}

async function prepareStudioImage(file, edge) {
  if (!file || !/\.(?:png|jpe?g|webp|gif)$/iu.test(file.name) || file.size > 12 * 1024 * 1024) throw new Error("请选择不超过 12 MiB 的 PNG、JPEG、WebP 或 GIF 图片。");
  if (!edge || /\.gif$/iu.test(file.name)) return file;
  const bitmap = await createImageBitmap(file);
  let blob;
  try {
    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
  } finally {
    bitmap.close();
  }
  if (!blob || blob.size > 12 * 1024 * 1024) throw new Error("图片处理失败或超过 12 MiB。");
  return blob;
}

async function uploadStudioImage(blob, assetType, onProgress = null) {
  if (!blob || blob.size > 12 * 1024 * 1024) throw new Error("图片超过 12 MiB。");
  const report = (phase, percent = 0) => {
    if (typeof onProgress === "function") onProgress({ phase, percent });
  };
  report("encoding", 0);
  const encoded = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
    reader.onerror = () => reject(new Error("读取图片数据失败。"));
    reader.readAsDataURL(blob);
  });
  const ext = blob.name?.match(/\.(png|jpe?g|webp|gif)$/iu)?.[1].toLowerCase() || ({ "image/webp": "webp", "image/jpeg": "jpg", "image/gif": "gif" }[blob.type] || "png");
  const bodyJson = JSON.stringify({ ext, image: encoded, asset_type: assetType });

  const uploadViaXhr = (url) => new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
        report("uploading", pct);
      } else {
        report("uploading", 50);
      }
    };
    xhr.upload.onload = () => report("saving", 100);
    xhr.onload = () => {
      let parsed = null;
      try { parsed = JSON.parse(xhr.responseText || "null"); } catch (_) {}
      if (xhr.status >= 200 && xhr.status < 300 && parsed && parsed.ok !== false && parsed.status !== "error") {
        resolve(parsed);
        return;
      }
      const fallbackNeeded = xhr.status === 0 || xhr.status === 401 || xhr.status === 403 || xhr.status === 404 || xhr.status === 405;
      const err = new Error(parsed?.message || parsed?.error || `上传失败（HTTP ${xhr.status || "网络错误"}）`);
      err.canFallback = fallbackNeeded;
      reject(err);
    };
    xhr.onerror = () => {
      const err = new Error("网络异常，无法连接到上传接口。");
      err.canFallback = true;
      reject(err);
    };
    xhr.send(bodyJson);
  });

  let ref = "";
  if (typeof XMLHttpRequest === "function" && ["http:", "https:"].includes(window.location.protocol)) {
    report("uploading", 5);
    try {
      const xhrRes = await uploadViaXhr("/api/plug/astrbot_plugin_living_world/assets/upload");
      ref = extractPayload(xhrRes)?.ref || xhrRes?.ref || "";
    } catch (err) {
      if (!err?.canFallback) throw err;
    }
  }
  if (!ref) {
    report("uploading", 35);
    report("saving", 100);
    ref = extractPayload(await apiCall("POST", "assets/upload", { ext, image: encoded, asset_type: assetType }))?.ref || "";
  }
  if (!validAvatarRef(ref)) throw new Error("后端未返回有效的资产引用。");
  report("done", 100);
  return ref;
}

// 显示交互式圆形头像裁剪器（纯原生 Canvas，零外部依赖）
async function showAvatarCropModal(sourceBitmap, field, update, status) {
  const modal = document.createElement("dialog");
  modal.style.cssText = "width:min(540px,90vw);border-radius:14px;padding:20px;background:var(--card);border:1px solid var(--border);color:var(--text)";
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "display:grid;grid-template-columns:1fr 100px;gap:16px;align-items:start";
  const leftCol = document.createElement("div");
  const rightCol = document.createElement("div");
  rightCol.style.cssText = "display:grid;gap:10px;justify-items:center";
  const canvas = document.createElement("canvas");
  const size = 400;
  canvas.width = size;
  canvas.height = size;
  canvas.style.cssText = "display:block;width:100%;border-radius:8px;border:1px solid var(--border);cursor:move;touch-action:none";
  const ctx = canvas.getContext("2d");
  let scale = 1.0;
  let offsetX = 0;
  let offsetY = 0;
  const render = () => {
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "rgba(240,242,245,0.95)";
    ctx.fillRect(0, 0, size, size);
    const imgW = sourceBitmap.width * scale;
    const imgH = sourceBitmap.height * scale;
    const drawX = size / 2 - imgW / 2 + offsetX;
    const drawY = size / 2 - imgH / 2 + offsetY;
    ctx.save();
    ctx.drawImage(sourceBitmap, drawX, drawY, imgW, imgH);
    ctx.restore();
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.stroke();
    updatePreview();
  };
  const previewCanvas = document.createElement("canvas");
  previewCanvas.width = 80;
  previewCanvas.height = 80;
  previewCanvas.style.cssText = "display:block;width:80px;height:80px;border-radius:50%;border:2px solid var(--border);background:var(--card-soft)";
  const previewCtx = previewCanvas.getContext("2d");
  const updatePreview = () => {
    previewCtx.clearRect(0, 0, 80, 80);
    previewCtx.drawImage(canvas, 0, 0, size, size, 0, 0, 80, 80);
  };
  const previewLabel = document.createElement("span");
  previewLabel.textContent = "圆形头像预览";
  previewLabel.style.cssText = "font-size:11px;color:var(--muted);text-align:center";
  const scaleSlider = document.createElement("input");
  scaleSlider.type = "range";
  scaleSlider.min = "100";
  scaleSlider.max = "300";
  scaleSlider.value = "100";
  scaleSlider.style.cssText = "width:100%;margin-top:6px";
  scaleSlider.oninput = () => {
    scale = Number(scaleSlider.value) / 100;
    render();
  };
  const scaleLabel = document.createElement("label");
  scaleLabel.textContent = "缩放大小";
  scaleLabel.style.cssText = "font-size:12px;font-weight:600;margin-top:8px";
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  canvas.addEventListener("pointerdown", ev => {
    isDragging = true;
    const rect = canvas.getBoundingClientRect();
    startX = ev.clientX - rect.left - offsetX * (rect.width / size);
    startY = ev.clientY - rect.top - offsetY * (rect.height / size);
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener("pointermove", ev => {
    if (!isDragging) return;
    const rect = canvas.getBoundingClientRect();
    offsetX = (ev.clientX - rect.left - startX) * (size / rect.width);
    offsetY = (ev.clientY - rect.top - startY) * (size / rect.height);
    render();
  });
  canvas.addEventListener("pointerup", ev => {
    isDragging = false;
    canvas.releasePointerCapture(ev.pointerId);
  });
  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;gap:8px;margin-top:14px;justify-content:flex-end";
  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "primary";
  confirmBtn.textContent = "确认裁剪并上传";
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "取消";
  confirmBtn.onclick = async () => {
    try {
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      status.textContent = "正在裁剪并上传…";
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = 256;
      exportCanvas.height = 256;
      const exportCtx = exportCanvas.getContext("2d");
      exportCtx.drawImage(canvas, 0, 0, size, size, 0, 0, 256, 256);
      const blob = await new Promise(resolve => exportCanvas.toBlob(resolve, "image/webp", 0.9));
      const progressEl = document.getElementById("studioAssetProgress");
      if (hostConnected) {
        update(await uploadStudioImage(blob, "avatar", ({ phase, percent }) => {
          if (progressEl) {
            progressEl.hidden = false;
            progressEl.value = percent;
          }
          if (phase === "uploading") status.textContent = `正在上传头像… ${percent}%`;
          else if (phase === "saving") status.textContent = "服务器保存中…";
          else if (phase === "done") status.textContent = "上传成功！";
        }));
        status.style.color = "";
        status.textContent = "上传成功！圆形头像已裁剪并更新，请保存世界包以保留设置。";
      } else {
        const preview = URL.createObjectURL(blob);
        try { update(preview); status.textContent = "已更新临时裁剪预览。"; }
        catch (err) { URL.revokeObjectURL(preview); throw err; }
      }
      modal.close();
    } catch (err) {
      status.textContent = err.message || "裁剪上传失败。";
    } finally {
      confirmBtn.disabled = false;
      cancelBtn.disabled = false;
    }
  };
  cancelBtn.onclick = () => modal.close();
  toolbar.append(cancelBtn, confirmBtn);
  leftCol.append(scaleLabel, scaleSlider, canvas);
  rightCol.append(previewCanvas, previewLabel);
  wrapper.append(leftCol, rightCol);
  modal.append(wrapper, toolbar);
  document.body.appendChild(modal);
  modal.showModal();
  render();
  modal.addEventListener("close", () => {
    sourceBitmap.close();
    document.body.removeChild(modal);
  });
}

// 从当前主立绘直接裁剪地图圆形头像（快捷入口）
async function cropAvatarFromPortrait(update, status) {
  const portraitRef = studioImageRef("character_portrait_ref");
  if (!portraitRef) {
    status.textContent = "当前尚未上传角色主立绘，请先上传立绘后再裁剪头像。";
    return;
  }
  status.textContent = "正在加载主立绘…";
  try {
    const src = await studioImageSrc(portraitRef);
    if (!src) throw new Error("无法加载当前主立绘。");
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("主立绘加载失败。"));
      img.src = src;
    });
    const bitmap = await createImageBitmap(img);
    showAvatarCropModal(bitmap, "character_avatar_ref", update, status);
  } catch (err) {
    status.textContent = err.message || "从主立绘加载失败。";
  }
}
async function openStudioAssetDialog(residenceOnly) {
  const dialog = document.getElementById("studioAssetDialog");
  if (!dialog || dialog.open) return;
  const editingPack = pack;
  const caption = document.getElementById("studioAssetTitle");
  const rows = document.getElementById("studioAssetRows");
  const status = document.getElementById("studioAssetStatus");
  const progressBar = document.getElementById("studioAssetProgress");
  const online = hostConnected;
  caption.textContent = residenceOnly ? "住所图标" : "角色立绘与地图头像";
  const defaultStatus = online ? "支持 PNG、JPEG、WebP、GIF，单图不超过 12 MiB。保存世界包后保留设置。" : "离线模式 · 图片仅在本页临时预览。";
  status.style.color = "";
  status.textContent = defaultStatus;
  if (progressBar) { progressBar.hidden = true; progressBar.value = 0; }
  rows.replaceChildren();
  const syncImages = () => {
    renderOverview();
    refreshStudioPresence(true);
  };
  const titles = ["角色主立绘", "地图圆形头像", "住所图标", "Q 版小人"];
  for (const [index, field] of studioAssetFields.entries()) {
    if (residenceOnly !== (index === 2)) continue;
    const row = document.createElement("section");
    row.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 10px;margin-bottom:16px";
    const label = document.createElement("strong");
    label.textContent = titles[index];
    label.style.gridColumn = "1 / -1";
    const currentRef = studioImageRef(field);
    const previewRow = document.createElement("div");
    previewRow.style.cssText = "grid-column:1 / -1;display:flex;align-items:center;gap:10px;margin:4px 0 6px;padding:8px;border-radius:6px;background:var(--card-soft);border:1px solid var(--border)";
    const previewThumb = document.createElement("div");
    previewThumb.style.cssText = index === 1 ? "width:48px;height:48px;border-radius:50%;overflow:hidden;flex-shrink:0;background:var(--bg);border:1px solid var(--border)" : "width:60px;height:60px;border-radius:4px;overflow:hidden;flex-shrink:0;background:var(--bg);border:1px solid var(--border)";
    const previewImg = document.createElement("img");
    previewImg.style.cssText = "width:100%;height:100%;object-fit:cover";
    previewImg.alt = "";
    const previewText = document.createElement("span");
    previewText.style.cssText = "font-size:12px;color:var(--muted);min-width:0";
    if (currentRef) {
      previewText.textContent = "✅ 当前已上传";
      previewThumb.appendChild(previewImg);
      studioImageSrc(currentRef).then(src => { if (src) previewImg.src = src; });
    } else {
      previewText.textContent = "暂未上传";
      previewThumb.textContent = index === 1 ? "🙂" : "🖼️";
      previewThumb.style.display = "flex";
      previewThumb.style.alignItems = "center";
      previewThumb.style.justifyContent = "center";
      previewThumb.style.fontSize = index === 1 ? "20px" : "24px";
    }
    previewRow.append(previewThumb, previewText);
    const upload = document.createElement("input");
    upload.type = "file";
    upload.accept = ".png,.jpg,.jpeg,.webp,.gif";
    upload.setAttribute("aria-label", `上传${titles[index]}`);
    const clear = document.createElement("button");
    clear.type = "button";
    clear.textContent = index === 2 ? "恢复默认" : "清除";
    const update = ref => {
      if (pack !== editingPack || hostConnected !== online) throw new Error("世界包已切换，请重新打开图片设置。");
      if (online) {
        if (ref) pack.pack_meta[field] = ref;
        else delete pack.pack_meta[field];
        markPackDirty();
      } else {
        if (!studioLocalImages.has(pack)) studioLocalImages.set(pack, new Map());
        const images = studioLocalImages.get(pack);
        const previous = images.get(field);
        if (previous) URL.revokeObjectURL(previous);
        images.set(field, ref);
      }
      syncImages();
      dialog.close();
      openStudioAssetDialog(residenceOnly);
    };
    clear.onclick = () => {
      try { update(""); status.textContent = index === 1 ? "已清除独立头像，优先使用立绘。" : "已恢复默认。"; }
      catch (err) { status.textContent = err.message; }
    };
    upload.onchange = async () => {
      const file = upload.files[0];
      upload.value = "";
      if (!file) return;
      const controls = rows.querySelectorAll("input, button");
      controls.forEach(control => { control.disabled = true; });
      status.style.color = "";
      status.textContent = "正在处理图片…";
      if (progressBar) { progressBar.hidden = true; progressBar.value = 0; }
      try {
        if (index === 1 && !/\.gif$/iu.test(file.name)) {
          await prepareStudioImage(file);
          const bitmap = await createImageBitmap(file);
          showAvatarCropModal(bitmap, field, update, status);
        } else {
          const blob = await prepareStudioImage(file, !online && index === 2 ? 320 : undefined);
          if (online) {
            const kind = ["portrait", "avatar", "icon"][index];
            const ref = await uploadStudioImage(blob, kind, ({ phase, percent }) => {
              if (progressBar) {
                progressBar.hidden = false;
                progressBar.value = percent;
              }
              if (phase === "encoding") status.textContent = `正在准备「${titles[index]}」…`;
              else if (phase === "uploading") status.textContent = `正在上传「${titles[index]}」… ${percent}%`;
              else if (phase === "saving") status.textContent = "服务器保存中…";
              else if (phase === "done") status.textContent = "上传成功！";
            });
            update(ref);
            const nextStatus = document.getElementById("studioAssetStatus");
            if (nextStatus) {
              nextStatus.style.color = "var(--ok)";
              nextStatus.textContent = `上传成功！「${titles[index]}」已更新，请保存世界包以保留设置。`;
            }
          } else {
            const preview = URL.createObjectURL(blob);
            try { update(preview); } catch (err) { URL.revokeObjectURL(preview); throw err; }
            const nextStatus = document.getElementById("studioAssetStatus");
            if (nextStatus) {
              nextStatus.style.color = "var(--ok)";
              nextStatus.textContent = "已更新临时预览。";
            }
          }
        }
      } catch (err) {
        if (progressBar) progressBar.hidden = true;
        status.style.color = "var(--danger)";
        status.textContent = `上传失败：${err.message || "图片处理失败。"}`;
      } finally {
        controls.forEach(control => { control.disabled = false; });
      }
    };
    row.append(label, previewRow, upload, clear);
    if (index === 1 && !residenceOnly) {
      const cropFromPortraitBtn = document.createElement("button");
      cropFromPortraitBtn.type = "button";
      cropFromPortraitBtn.textContent = "📐 从当前主立绘直接裁剪头像";
      cropFromPortraitBtn.style.cssText = "grid-column:1 / -1;font-size:12px";
      cropFromPortraitBtn.onclick = () => cropAvatarFromPortrait(update, status);
      row.appendChild(cropFromPortraitBtn);
    }
    rows.appendChild(row);
  }
  dialog.showModal();
}

function studioPresence() {
  const live = liveTimelineState || worldState || {};
  const stale = live.stale_day ?? isLiveStateStale();
  const meta = pack?.pack_meta || {};
  const trip = stale ? {} : { ...worldState?.travel, ...live.travel, ...live.map_trip };
  const initial = meta.initial_position || {};
  const clock = currentOverviewClock();
  const time = clock.time_numeric || "";
  const schedule = live.daily_schedule ?? worldState?.daily_schedule;
  const slot = !stale && Array.isArray(schedule)
    ? schedule.find(item => item && item.start <= time && time < item.end) : null;
  const companion = companionTimelineSlots(clock).find(item => item._status === "active");
  const zones = (pack?.world_config?.indoor_zones || []).filter(Boolean);
  const explicit = stale ? [] : [live.bridge_rooms?.ta, live.current_room, live.current_indoor_zone,
    worldState?.current_room, worldState?.current_indoor_zone].flatMap(value =>
    typeof value === "object" && value ? [value.id, value.name] : [value]).filter(Boolean);
  const beats = live.daily_beats ?? worldState?.daily_beats;
  const activity = !stale && !slot && !companion && Array.isArray(beats) ? beats.find(Boolean) : null;
  const overview = !stale && !slot && !companion ? computeThreeDayOverview().today : null;
  const todayText = overview && !overview.isStaleDay ? overview.activities[0] : "";
  const activityText = [slot?.title, slot?.desc, slot?.area, companion?.title, companion?.desc,
    companion?.area, activity?.event_desc, typeof activity === "string" ? activity : null, todayText].filter(Boolean);
  const tags = activityText.flatMap(text => Array.from(String(text).matchAll(/[\[［【]([^\]］】]+)[\]］】]/gu), match => match[1]));
  const hints = [slot?.zone_id, ...explicit, slot?.area, companion?.area, ...tags, activity?.zone_id, activity?.area].filter(Boolean);
  const normalize = value => String(value || "").normalize("NFKC").replace(/\s+/gu, "").toLowerCase();
  const exact = hints.flatMap(value => normalize(value).split(/[·/|]/u)).filter(Boolean);
  const byNameLength = [...zones].sort((a, b) => normalize(b.name).length - normalize(a.name).length);
  const match = exact.map(value => zones.find(zone => value === normalize(zone.id))
    || zones.find(zone => value === normalize(zone.name))).find(Boolean)
    || exact.map(value => byNameLength.find(zone => {
      const name = normalize(zone.name);
      return name.length >= 2 && (value.includes(name) || (value.length >= 2 && name.includes(value)));
    })).find(Boolean);
  const area = String(slot?.area || companion?.area || activity?.area || match?.name || "");
  const subject = trip.subject || live.travel_subject || meta.travel_subject;
  const home = meta.home_city || pack?.world_config?.cities?.[0]?.name || "";
  const parts = area.split(/\s*[·／/]\s*/u);
  const cruising = trip.status === "cruising" || (!trip.status && initial.state === "in_transit");
  const city = trip.city || initial.city || home;
  const source = slot?.source || activity?.source;
  const baseName = normalize(meta.base_name);
  const residenceHint = [...hints, ...activityText].some(value => /住所|母舰|在家|回家/u.test(value)
    || (baseName && normalize(value).includes(baseName)));
  const boundRoom = slot?.source === "indoor" && slot.zone_id && zones.find(zone => zone.id === slot.zone_id);
  const indoors = Boolean(boundRoom || ((subject !== "character_solo" || (!cruising && city === home))
    && (explicit.length || (!stale && source !== "outbound" && (source === "indoor" || match || residenceHint
      || (live.is_outbound ?? worldState?.is_outbound) === false)))));
  const room = indoors ? (boundRoom || match || [/休息舱|寝舱/u, /主卧|卧室|寝室/u, /客厅|起居室/u]
    .map(pattern => zones.find(zone => pattern.test(zone.name))).find(Boolean) || zones[0]) : null;
  const active = slot || companion;
  const placementStamp = `${clock.calendar_date || live.date || new Date().toLocaleDateString("sv-SE")}|${active ? `${active.start}-${active.end}` : time.slice(0, 2)}`;
  return { trip, city, home, area, parts, room, subject, cruising, indoors, placementStamp,
    desc: slot?.desc || companion?.desc || activity?.event_desc || "",
    status: slot?.title || companion?.title || todayText || activity?.event_desc || activityText[0] || (cruising ? "行进中" : "当前停留") };
}

function studioBadge(svg, x, y, radius, text, residence = false, parent = svg, fallback = "🏠", place = "") {
  const ref = residence ? studioImageRef("residence_icon_ref") : studioImageRef("character_avatar_ref") || studioImageRef("character_portrait_ref");
  const name = pack?.pack_meta?.character_name || getSubjectDisplayInfo().charName;
  const badge = window.LivingWorldStudioMapEngine?.drawImageBadge(parent, x, y, radius, {
    label: text, glyph: residence ? fallback : (Array.from(name || "TA")[0]), live: !residence,
    source: ref ? studioImageSrc(ref) : null,
    nodeMode: residence && svg.id === "mapSvg" ? activeSandboxMode() : null
  });
  if (badge) {
    badge.dataset.studioAnchor = `${x},${y},${residence ? radius + 1 : (radius + 3) * 1.12}`;
    if (!residence) {
      badge.dataset.studioLead = place;
      const pos = studioPresence();
      badge.studioPerson = { name, ref, role: "主角 TA", spot: text, weight: 5, lead: true, status: pos.status, desc: pos.desc, floor: pos.room?.floor_id };
    }
  }
  return badge;
}

function drawFloorPerson(svg, x, y, radius, person, onOpen) {
  const layer = document.createElementNS(svg.namespaceURI, "g");
  const add = (tag, attrs) => {
    const element = document.createElementNS(svg.namespaceURI, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    layer.appendChild(element);
    return element;
  };
  layer.dataset.floorPerson = "";
  layer.openPerson = onOpen;
  layer.style.cursor = "pointer";
  layer.setAttribute("role", "button");
  layer.setAttribute("tabindex", "0");
  layer.setAttribute("aria-label", person.name);
  layer.onclick = onOpen;
  layer.onkeydown = event => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); }
  };
  add("title", {}).textContent = person.name;
  add("circle", { cx: x, cy: y, r: radius, fill: person.lead ? "#315f91" : "#43566b" });
  add("text", { x, y, "dominant-baseline": "central", "text-anchor": "middle",
    fill: "#fff", "font-size": radius * 1.05 }).textContent = Array.from(person.name || "TA")[0];
  if (person.ref) {
    const image = add("image", { x: x - radius, y: y - radius,
      width: radius * 2, height: radius * 2, preserveAspectRatio: "xMidYMid slice",
      style: "clip-path:circle(50%)" });
    image.onerror = () => image.remove();
    studioImageSrc(person.ref).then(src => { if (src) image.setAttribute("href", src); });
  }
  add("circle", { cx: x, cy: y, r: radius, fill: "none",
    stroke: person.lead ? "#fbd278" : "#fff", "stroke-width": person.lead ? 1.6 : 1 });
  svg.appendChild(layer);
}

let showStudioPeople = true;
function setStudioPeople(visible) {
  showStudioPeople = visible;
  document.querySelectorAll("[data-studio-people]").forEach(control => { control.checked = visible; });
  refreshStudioPresence(true);
}

function studioPeople() {
  const live = liveTimelineState || worldState || {};
  if (live.stale_day ?? isLiveStateStale()) return [];
  const rows = live.character_locations ?? worldState?.character_locations;
  if (!Array.isArray(rows)) return [];
  const zones = pack?.world_config?.indoor_zones || [];
  return rows.filter(row => isPlainObj(row) && typeof row.name === "string" && row.name.trim()).map(row => {
    const zone = zones.find(item => item.id === live.bridge_rooms?.[`npc:${row.name}`]);
    return zone ? { ...row, zone_id: zone.id, spot: zone.name } : row;
  });
}

function studioPersonRoutes() {
  if (liveTimelineState?.roster_routes) return liveTimelineState.roster_routes;
  return (worldState?.away_tracks || []).filter(row => row?.status === "in_transit").map(row => {
    const leg = row.route_legs?.[row.current_leg_index || 0];
    return { name: row.name, from: leg?.from, to: leg?.to, day: row.leg_day, total_days: row.leg_total_days };
  });
}

function studioPlace(rows, text, id) {
  const exactId = id && rows.find(row => row?.id === id);
  if (exactId) return exactId;
  const clean = value => String(value || "").normalize("NFKC").replace(/\s+/gu, "");
  const parts = clean(text).split(/[·/|]/u).filter(Boolean);
  const exact = rows.filter(row => row?.name && parts.includes(clean(row.name)));
  if (exact.length) return exact.length === 1 ? exact[0] : null;
  const stripped = parts.map(part => part.replace(/\([^()]*\)$/u, "")).filter(Boolean);
  const named = rows.filter(row => row?.name && stripped.includes(clean(row.name)));
  if (named.length) return named.length === 1 ? named[0] : null;
  const near = rows.filter(row => {
    const name = clean(row?.name);
    return name.length >= 2 && stripped.some(part => part.includes(name) || (part.length >= 2 && name.includes(part)));
  });
  return near.length === 1 ? near[0] : null;
}

function studioPersonCity(row, presence) {
  if (presence.subject === "character_solo" && ["indoor", "departing"].includes(row.location_type)) return presence.home;
  return studioPlace(pack.world_config.cities, row.city)?.name || "";
}

function studioPersonRef(name) {
  const roster = pack.world_config.roster || [];
  const dictionary = pack.characters_dict || [];
  const entry = dictionary.find(row => row.name === name);
  return [roster.find(row => row.name === name)?.avatar_ref, entry?.avatar_ref].find(validAvatarRef) || "";
}

function studioPersonProfile(name, lead = false, live = {}) {
  if (lead) return { portrait_ref: studioImageRef("character_portrait_ref"), avatar_ref: studioImageRef("character_avatar_ref"), chibi_ref: studioImageRef("character_chibi_ref") };
  const entry = (pack.characters_dict || []).find(row => row.name === name);
  const roster = (pack.world_config.roster || []).find(row => row.name === name);
  const profile = { ...entry, ...roster };
  for (const field of ["chibi_ref", "portrait_ref", "avatar_ref"]) {
    profile[field] = [live[field], roster?.[field], entry?.[field]].find(ref => typeof ref === "string" && ref.trim());
  }
  return profile;
}

function showStudioPersonDetail(svg, row) {
  const panel = document.getElementById(`${svg.id}People`);
  if (!panel) return;
  delete panel.dataset.studioPlace;
  panel.replaceChildren();
  panel.hidden = false;
  appendStudioPersonDetail(panel, row);
  showStudioDrawer(svg.parentElement, [panel], "人物互动详情", () => { panel.hidden = true; });
}

function drawIndoorPerson(parent, x, y, radius, row, onOpen, extra = 0, compact = false) {
  const profile = studioPersonProfile(row.name, row.lead, row);
  const ns = "http://www.w3.org/2000/svg";
  const make = (tag, attrs) => {
    const node = document.createElementNS(ns, tag);
    for (const [attr, value] of Object.entries(attrs)) node.setAttribute(attr, value);
    return node;
  };
  const group = make("g", { class: "studio-people-button", transform: `translate(${x},${y})`, style: "pointer-events:auto;cursor:pointer", role: "button", tabindex: 0, "aria-label": row.name });
  parent.append(group);
  const tip = make("title", {}); tip.textContent = `${row.name} · ${row.status || ""}`; group.append(tip);
  const visual = make("g", {}); group.append(visual);
  const avatarOnlyRef = profile.avatar_ref || (row.ref && row.ref !== profile.portrait_ref && row.ref !== profile.chibi_ref ? row.ref : "");
  const refs = [[profile.chibi_ref, "chibi"], [profile.portrait_ref, "portrait"], [avatarOnlyRef, "avatar"]].filter(([ref]) => ref);
  const render = async index => {
    visual.replaceChildren();
    if (index >= refs.length) {
      const badgeW = compact ? radius * 2.2 : Math.max(radius * 2.2, Math.min(radius * 3.8, (row.name || "?").length * 8 + 12));
      visual.append(make("rect", { x: -badgeW / 2, y: -radius * .68, width: badgeW, height: radius * 1.36, rx: radius * .68, fill: "#475569", stroke: "#e2e8f0", "stroke-width": 1.4 }));
      const text = make("text", { y: 3.5, fill: "white", "text-anchor": "middle", "font-size": Math.max(9, radius * .72), "font-weight": 700 }); text.textContent = compact ? Array.from(row.name || "?")[0] : row.name || "?"; visual.append(text); return;
    }
    const [ref, mode] = refs[index];
    const src = await studioImageSrc(ref).catch(() => "");
    if (!src) return render(index + 1);
    if (mode === "avatar") {
      const r = radius * 1.18;
      visual.append(make("circle", { r, fill: "#475569", stroke: "white", "stroke-width": 2 }));
      const image = make("image", { x: -r, y: -r, width: r * 2, height: r * 2,
        preserveAspectRatio: "xMidYMid slice", style: "clip-path:circle(50%)" });
      image.onerror = () => render(index + 1);
      image.setAttribute("href", src);
      visual.append(image);
      return;
    }
    visual.append(make("ellipse", { cy: radius * .72, rx: radius * (mode === "portrait" ? .82 : 1), ry: radius * .23, fill: "#334155", opacity: .28 }));
    if (mode === "portrait") {
      visual.append(make("rect", { x: -radius * .8, y: -radius * 1.68, width: radius * 1.6, height: radius * 2.38, rx: 4, fill: "#f8fafc", stroke: "#fff", "stroke-width": 2 }));
      visual.append(make("rect", { x: -radius * .5, y: radius * .64, width: radius * 1.0, height: radius * .14, rx: 2, fill: "#cbd5e1" }));
    }
    const image = make("image", {
      x: -radius * (mode === "portrait" ? .74 : 1),
      y: -radius * (mode === "portrait" ? 1.62 : 1.5),
      width: radius * (mode === "portrait" ? 1.48 : 2),
      height: radius * (mode === "portrait" ? 2.26 : 2.2),
      preserveAspectRatio: mode === "portrait" ? "xMidYMid meet" : "xMidYMax meet"
    });
    image.onerror = () => render(index + 1); image.setAttribute("href", src); visual.append(image);
  };
  render(0);
  const label = make("text", { y: radius + 9, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "#334155", stroke: "white", "stroke-width": 2.8, "paint-order": "stroke", "pointer-events": "none" });
  label.textContent = row.name + (extra ? ` +${extra}` : ""); if (!compact) group.append(label);
  group.onpointerdown = group.onmousedown = event => { if (event.button === 0) event.stopPropagation(); };
  group.ondblclick = event => event.stopPropagation();
  group.onclick = event => { event.stopPropagation(); onOpen(); };
  group.onmouseenter = () => { group.style.filter = "drop-shadow(0 0 3px #38bdf8)"; };
  group.onmouseleave = () => { group.style.filter = ""; };
  group.onkeydown = event => { if (event.code === "Enter" || event.code === "Space") { event.preventDefault(); onOpen(); } };
  return group;
}

function appendStudioPersonDetail(panel, row) {
  const profile = studioPersonProfile(row.name, row.lead, row);
  const card = document.createElement("section");
  const title = document.createElement("h3"); title.textContent = `${row.name} · ${row.role || profile.role || "NPC"}`;
  const mediaBox = document.createElement("div");
  mediaBox.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;margin:8px 0;";
  const image = document.createElement("img");
  image.alt = row.name;
  const hintLine = document.createElement("div");
  hintLine.className = "hint";
  hintLine.style.cssText = "font-size:11.5px;text-align:center;margin:0;";
  hintLine.hidden = true;
  mediaBox.append(image, hintLine);

  const avatarOnlyRef = profile.avatar_ref || (row.ref && row.ref !== profile.portrait_ref && row.ref !== profile.chibi_ref ? row.ref : "");
  const candidates = [
    [profile.portrait_ref, "portrait"],
    [profile.chibi_ref, "chibi"],
    [avatarOnlyRef, "avatar"]
  ].filter(([ref]) => ref);
  let activeKind = "";
  const applyStyle = (kind) => {
    activeKind = kind;
    if (kind === "portrait") {
      image.style.cssText = "width:100%;max-height:440px;object-fit:contain;border-radius:10px;background:var(--card-soft);border:1px solid var(--border);";
      hintLine.hidden = true;
    } else if (kind === "chibi") {
      image.style.cssText = "max-width:100%;max-height:240px;width:auto;object-fit:contain;border-radius:10px;";
      hintLine.textContent = "当前展示 Q 版形象，可在「人物与字典」上传全身立绘";
      hintLine.hidden = false;
    } else {
      image.style.cssText = "width:104px;height:104px;object-fit:cover;border-radius:50%;border:2px solid var(--border);box-shadow:0 4px 12px rgba(15,23,42,0.14);background:var(--card-soft);";
      hintLine.textContent = row.lead ? "暂未配置全身立绘，可在主页立绘设置上传" : "暂未配置全身立绘，可在「人物与字典」上传立绘";
      hintLine.hidden = false;
    }
  };
  const load = async () => {
    const next = candidates.shift();
    if (!next) {
      image.remove();
      if (!activeKind) {
        hintLine.textContent = row.lead ? "暂未配置立绘或头像，可在主页上传" : "暂未配置立绘或头像，可在「人物与字典」上传";
        hintLine.hidden = false;
      }
      return;
    }
    const [ref, kind] = next;
    const src = await studioImageSrc(ref);
    if (!src) return load();
    applyStyle(kind);
    image.src = src;
  };
  image.onerror = load;
  const floor = (pack.world_config.base_floors || []).find(item => item.id === row.floor);
  const detail = document.createElement("p"); detail.textContent = [row.city, floor?.name || row.floor, row.spot, row.status || row.role, row.desc].filter(Boolean).join(" · ");
  card.append(title, mediaBox, detail); panel.append(card); load();
}

function studioPersonAvatar(name, ref) {
  const avatar = buildStudioPersonAvatar(name, ref);
  const img = avatar.querySelector("img");
  if (img) {
    img.loading = "lazy";
    img.decoding = "async";
  }
  return avatar;
}

function buildStudioPersonAvatar(name, ref) {
  const avatar = document.createElement("span");
  avatar.className = "studio-person-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = Array.from(name || "?")[0];
  if (ref) studioImageSrc(ref).then(src => {
    if (!src || !avatar.isConnected) return;
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.onerror = () => { avatar.textContent = Array.from(name || "?")[0]; };
    avatar.replaceChildren(image);
    image.src = src;
  });
  return avatar;
}

function studioPersonLabel(row) {
  return [...new Set([row.name, row.city, row.spot, row.role].filter(Boolean))].join(" · ");
}

const studioPeopleDraws = new Map();
let studioPeopleDay = "";

function closeStudioPeople(svg) {
  const panel = document.getElementById(`${svg.id}People`);
  if (!panel || panel.hidden) return;
  delete panel.dataset.studioPlace;
  panel.hidden = true;
  panel.replaceChildren();
  panel.closest(".studio-edit-drawer.is-open")?.closeEditor();
}

document.addEventListener("pointerdown", event => {
  if (event.button !== 0 || event.target.closest?.(".studio-people-button")) return;
  const svg = event.target.closest?.("#mapSvg, #cityMapSvg, #feSvg");
  if (svg) closeStudioPeople(svg);
  if (svg?.id === "mapSvg" && !event.target.closest(".studio-travel-button")) {
    const card = document.getElementById("studioTravelCard");
    if (card && !card.hidden) card.closest(".studio-edit-drawer.is-open")?.closeEditor();
  }
}, true);

function drawStudioPeople(svg, radius, locate, scope = svg.id, extraPeople = []) {
  const spatial = window.LivingWorldStudioMapEngine?.getMapQuality() === "3d" && svg.id !== "feSvg";
  if (spatial) svg.studioAttendance = [];
  const day = liveTimelineState?.date || worldState?.date || "";
  if (studioPeopleDay !== day) { studioPeopleDay = day; studioPeopleDraws.clear(); }
  const panel = document.getElementById(`${svg.id}People`);
  const groups = new Map();
  for (const badge of svg.querySelectorAll("[data-studio-lead]")) {
    const [x, y, size] = badge.dataset.studioAnchor.split(",").map(Number);
    groups.set(badge.dataset.studioLead || JSON.stringify([x, y]), { x, y, radius: size / 1.12 - 3, rows: [badge.studioPerson] });
    badge.remove();
  }
  const activeRows = showStudioPeople
    ? [
        ...studioPeople().map(row => ({ ...row, presence_tag: row.presence_tag || (svg.id === "mapSvg" ? "巡航在场" : "") })),
        ...(Array.isArray(extraPeople) ? extraPeople : [])
      ]
    : [];
  for (const row of activeRows) {
    const point = locate(row);
    if (!point || !point.slice(0, 2).every(Number.isFinite)) continue;
    const [x, y, place] = point;
    const id = place || JSON.stringify([x, y]);
    if (!groups.has(id)) groups.set(id, { x, y, radius, rows: [] });
    const rows = groups.get(id).rows;
    if (rows.some(person => person.name === row.name)) continue;
    const roster = (pack.world_config.roster || []).find(person => person.name === row.name);
    const weight = [row.weight ?? roster?.weight ?? 1, row.intimacy ?? roster?.intimacy,
      row.appearance_priority ?? roster?.appearance_priority, roster?.relation_weight]
      .reduce((sum, value) => sum + Math.max(0, Math.min(100, Number(value) || 0)), 0);
    rows.push({ ...row, ref: row.ref || studioPersonRef(row.name), floor: row.floor || pack.world_config.indoor_zones?.find(zone => zone.id === row.zone_id)?.floor_id, weight: Math.max(0.1, weight) });
  }
  const show = (id, rows) => {
    if (!panel) return;
    panel.dataset.studioPlace = id;
    panel.hidden = !rows;
    panel.replaceChildren();
    if (!rows) return;
    const heading = document.createElement("h3");
    heading.textContent = `同点在场 · ${rows.length} 人`;
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "关闭同点在场名单");
    close.onclick = () => closeStudioPeople(svg);
    heading.append(close);
    panel.append(heading);
    for (const row of rows) {
      if (svg.id === "feSvg" || svg.id === "cityMapSvg") {
        appendStudioPersonDetail(panel, row);
        continue;
      }
      const item = document.createElement("div");
      item.className = "studio-people-row";
      const text = document.createElement("div");
      const name = document.createElement("strong");
      const tagText = row.presence_tag || (row.lead ? "巡航在场" : "");
      name.textContent = `${row.name} · ${row.role || "NPC"}${tagText ? `（${tagText}）` : ""}`;
      const detail = document.createElement("div");
      detail.className = "hint";
      detail.textContent = [row.city, row.spot, row.status, `权重 ${Number(row.weight.toFixed(2))}`].filter(Boolean).join(" · ");
      text.append(name, detail);
      item.append(studioPersonAvatar(row.name, row.ref), text);
      panel.append(item);
    }
  };
  let visibleRows = null;
  for (const [place, group] of groups) {
    const { x, y, radius: size, rows } = group;
    const id = JSON.stringify([scope, place]);
    if (panel?.dataset.studioPlace === id) visibleRows = rows;
    let head = rows.find(row => row.lead) || rows.find(row => row.name === studioPeopleDraws.get(id));
    if (!head) {
      let draw = Math.random() * rows.reduce((sum, row) => sum + row.weight, 0);
      head = rows.find(row => (draw -= row.weight) < 0) || rows[rows.length - 1];
      if (rows.length > 1) studioPeopleDraws.set(id, head.name);
    }
    const badge = {
      label: `${studioPersonLabel(head)}${rows.length > 1 ? ` · 共 ${rows.length} 人` : ""}`,
      glyph: Array.from(head.name || "TA")[0], live: head.lead, person: !head.lead,
      source: head.ref ? studioImageSrc(head.ref) : null, extra: rows.length - 1,
      onOpen: () => {
        if (svg.id === "mapSvg") {
          const travelCard = document.getElementById("studioTravelCard");
          if (travelCard) travelCard.hidden = true;
        }
        if (panel && !panel.hidden && panel.dataset.studioPlace === id) return closeStudioPeople(svg);
        if (!panel) return;
        if (svg.id === "cityMapSvg") { cityInspectorCollapsed = true; syncCityWorkspaceButtons(); }
        show(id, rows);
        showStudioDrawer(svg.parentElement, [panel], svg.id === "feSvg" ? "人物互动详情" : "同点在场", () => {
          panel.hidden = true;
          delete panel.dataset.studioPlace;
        });
      }
    };
    if (svg.id === "feSvg") drawIndoorPerson(svg, x, y, size, head, badge.onOpen, rows.length - 1);
    else window.LivingWorldStudioMapEngine?.drawImageBadge(svg, x, y, size, badge);
    if (spatial) svg.studioAttendance.push({ x, y, place, ...badge });
  }
  if (panel?.dataset.studioPlace) {
    if (visibleRows) show(panel.dataset.studioPlace, visibleRows);
    else closeStudioPeople(svg);
  }
}

function studioCityBuildingPeople(city, building) {
  const presence = studioPresence();
  const live = studioPeople();
  const roster = pack.world_config.roster || [];
  const rows = new Map();
  for (const row of live) {
    if (row.location_type === "in_transit" || studioPersonCity(row, presence) !== city.name) continue;
    const spot = String(row.spot || "").split(/\s*[·／/]\s*/u).filter(part => part !== city.name).join("·");
    const place = studioPlace(city.buildings || [], spot, row.building_id);
    if (place === building) rows.set(row.name, row);
  }
  const leadName = pack.pack_meta.character_name || getSubjectDisplayInfo().charName;
  if (!presence.cruising && presence.city === city.name && (presence.parts.includes(building.name)
    || (presence.indoors && building.name === pack.pack_meta.base_name))) {
    rows.set(leadName, { name: leadName, lead: true, role: "主角 TA", city: city.name, spot: building.name, status: presence.status, desc: presence.desc });
  }
  for (const name of safeStrArr(building.characters)) {
    if (rows.has(name) || name === leadName) continue;
    const profile = roster.find(row => row.name === name);
    const resident = safeStrArr(profile?.only_cities).includes(city.name);
    rows.set(name, { name, role: profile?.role, city: city.name, spot: building.name,
      status: resident ? "本城常驻 · 常在此出现" : "常在此出现",
      ref: studioPersonRef(name), building_id: building.id, presence_tag: "常出现" });
  }
  return [...rows.values()].sort((a, b) => Number(Boolean(b.lead)) - Number(Boolean(a.lead)));
}

let studioPresenceStamp = "";
let residenceRoute = null;
const residenceTerrainFields = new WeakMap();

function residenceTravelPoint(leg, day, total) {
  const t = Math.max(.14, Math.min(.86, (day - .35) / total));
  const u = 1 - t;
  return {
    x: u * u * leg.x1 + 2 * u * t * leg.cpx + t * t * leg.x2,
    y: u * u * leg.y1 + 2 * u * t * leg.cpy + t * t * leg.y2
  };
}

function getResidenceMapScene() {
  if (document.hidden || !document.getElementById("feSvg")?.getClientRects().length) return { revision: "" };
  const { trip, subject, home, city: currentCity, cruising } = studioPresence();
  const meta = pack.pack_meta;
  const carrier = normalizeResidenceCarrier(meta.carrier_type);
  const mobile = ["rv", "carrier", "train", "ship", "airship", "station"].includes(carrier);
  if (carrier === "station") return { kind: "orbit", revision: "orbit" };
  const fixed = !mobile || subject === "character_solo";
  const explicitPoint = fixed ? meta.home_pos : trip.pos || (!trip.status && meta.initial_position?.pos);
  const hasPoint = Number.isFinite(explicitPoint?.x) && Number.isFinite(explicitPoint?.y);
  const cityName = fixed ? (meta.home_city || (!hasPoint ? home : "")) : cruising ? "" : trip.city || meta.initial_position?.city || (!hasPoint ? currentCity : "");
  const city = (pack.world_config.cities || []).find(row => row.name === cityName);
  if (city) {
    const kind = mobile ? carrier : "fixed";
    const matches = { fixed: /广场|公园|街|plaza|park/iu, rv: /停车|公路|大道|parking|avenue/iu,
      carrier: /城郊|外围|物流|停泊|outskirts|depot/iu, train: /火车站|铁路|轨道|车站|枢纽|rail|train/iu,
      ship: /港口|港湾|码头|泊位|harbou?r|port|pier/iu, airship: /空港|机场|系留|airfield|airport/iu }[kind];
    const landmarks = safeStrArr(city.landmarks);
    const namedBuildings = (city.buildings || []).filter(row => row?.name && !row.is_ambient);
    const landmark = landmarks.find(name => matches.test(name))
      || (kind === "train" && landmarks.find(name => /站/u.test(name)))
      || namedBuildings.find(row => matches.test(row.name))?.name || "";
    const cityStyle = window.LivingWorldCityStyles?.getChoice();
    const names = namedBuildings.map(row => row.name).filter(name => name !== meta.base_name && name !== landmark).slice(0, 12);
    const theme = window.LivingWorldStudioMapEngine?.getVisualState()?.theme;
    return { kind, cityName, cityStyle, theme, landmark, names,
      revision: JSON.stringify([kind, cityName, cityStyle, theme, landmark, names]) };
  }
  let point = hasPoint ? explicitPoint : null;
  if (!fixed && cruising && !point && !trip.status) {
    const start = getDisplayNodePos(meta.initial_position?.city);
    const next = getDisplayNodePos(meta.initial_position?.next_city);
    if (start) point = next ? { x: start.x * .72 + next.x * .28, y: start.y * .72 + next.y * .28 } : start;
  }
  if (!fixed && cruising && !point) {
    const from = getDisplayNodePos(trip.from_city);
    const to = getDisplayNodePos(trip.city);
    if (from && to) {
      const cached = residenceRoute?.pack === pack && residenceRoute.from === trip.from_city && residenceRoute.to === trip.city
        && residenceRoute.leg.x1 === from.x && residenceRoute.leg.y1 === from.y
        && residenceRoute.leg.x2 === to.x && residenceRoute.leg.y2 === to.y && residenceRoute.leg;
      const route = (pack.world_config.routes || []).find(row => (row.from === trip.from_city && row.to === trip.city)
        || (!row.one_way && row.to === trip.from_city && row.from === trip.city));
      const dx = to.x - from.x, dy = to.y - from.y;
      const length = Math.max(1, Math.hypot(dx, dy));
      const bend = (route?.route_type === "air" ? -.18 : .08) * Math.min(360, length) / length;
      const total = Math.max(1, Number(trip.total_days) || 1);
      point = residenceTravelPoint(cached || {
        x1: from.x, y1: from.y, x2: to.x, y2: to.y,
        cpx: (from.x + to.x) / 2 - dy * bend, cpy: (from.y + to.y) / 2 + dx * bend
      }, Math.max(1, Math.min(total, Number(trip.day) || 1)), total);
    }
  }
  const engine = window.LivingWorldStudioMapEngine;
  const dims = getMapWorldSize();
  point ||= { x: dims.w / 2, y: dims.h / 2 };
  const backdrop = engine?.preloadBackdrop();
  if (backdrop?.status !== "loading" && backdrop?.status !== "ready" && !engine?.getFlatSurface()?.terrain) engine?.render(false, true);
  const image = backdrop?.status === "ready" ? backdrop.image : null;
  let field = backdrop?.field || (image && residenceTerrainFields.get(image));
  if (image && !field && !residenceTerrainFields.has(image)) {
    try { field = engine.estimateBackdropTerrain?.(image); }
    catch (_) { field = null; }
    residenceTerrainFields.set(image, field);
  }
  const space = !field && !image && ["stellaris_stars", "deep_space"].includes(engine?.getVisualState()?.theme);
  const span = Math.min(dims.w, dims.h) * .009;
  const samples = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => {
    const x = Math.max(0, Math.min(dims.w, point.x + dx * span));
    const y = Math.max(0, Math.min(dims.h, point.y + dy * span));
    if (field) {
      const col = Math.min(field.columns - 1, Math.floor(x / dims.w * field.columns));
      const row = Math.min(field.rows - 1, Math.floor(y / dims.h * field.rows));
      const i = row * field.columns + col;
      const biome = field.waterMask[i] ? (field.ocean[i] ? "ocean" : "lake")
        : ["ocean", "ocean", "grassland", "forest", "desert", "mountain", "snowfield"][field.semanticGrid[i]];
      return { biome: biome || "grassland", elevation: field.values[i] ?? .5 };
    }
    const terrain = engine?.inspectTerrainAt?.(x, y);
    return { biome: space ? "deep_space" : terrain?.kind || "grassland", elevation: terrain?.elevation ?? .5 };
  }));
  const kind = samples[4].biome === "deep_space" ? "space" : "wild";
  return { kind, point, samples, revision: JSON.stringify([kind, point.x, point.y, samples]) };
}

window.getResidenceMapScene = getResidenceMapScene;

function refreshStudioPresence(force = false) {
  const pos = studioPresence();
  renderStudioTravel(pos);
  const stamp = JSON.stringify([pos.trip, pos.city, pos.area, pos.status, pos.desc, pos.indoors, pos.room?.id, studioPeople(), studioPersonRoutes()]);
  if (!force && studioPresenceStamp === stamp) return;
  studioPresenceStamp = stamp;
  if (document.getElementById("mapSvg")?.getClientRects().length && !dragSession) renderMap();
  if (document.getElementById("cityMapSvg")?.getClientRects().length && !buildingDragSession) renderCityInteriorMap(true);
  if (document.getElementById("feSvg")?.getClientRects().length) window.LivingWorldFloorEditor?.refreshPresence?.();
}

function renderStudioTravel({ trip, city, cruising, subject }) {
  const card = document.getElementById("studioTravelCard");
  if (!card || card.hidden) return;
  if (subject === "character_solo") { card.hidden = true; return; }
  document.getElementById("studioTravelTitle").textContent = pack.pack_meta.base_name || "移动住所";
  const total = Number(trip.total_days);
  const day = Number(trip.day);
  const hasProgress = total > 0 && day > 0;
  const status = cruising ? `行进中 · ${trip.from_city || "起点"} → ${city || "目的地"}` : `停靠中 · ${city || "位置待更新"}`;
  document.getElementById("studioTravelStatus").textContent = `${status} · ${hasProgress ? `第 ${day} / ${total} 天` : "暂无实时进度"}`;
  const progress = document.getElementById("studioTravelProgress");
  progress.hidden = !hasProgress;
  if (hasProgress) { progress.max = total; progress.value = Math.min(day, total); }
}

function bindStudioTravel(marker) {
  if (!marker) return;
  marker.classList.add("studio-travel-button");
  marker.setAttribute("role", "button");
  marker.setAttribute("tabindex", "0");
  marker.setAttribute("aria-label", "查看移动住所状态");
  for (const event of ["mousedown", "pointerdown", "dblclick"]) marker.addEventListener(event, ev => ev.stopPropagation());
  const open = ev => {
    ev.stopPropagation();
    closeStudioPeople(document.getElementById("mapSvg"));
    const card = document.getElementById("studioTravelCard");
    card.hidden = false;
    showStudioDrawer(document.querySelector(".world-map-stage"), [card], "移动住所", () => { card.hidden = true; });
    renderStudioTravel(studioPresence());
  };
  marker.addEventListener("click", open);
  marker.openStudioTravel = () => open({ stopPropagation() {} });
  marker.addEventListener("keydown", ev => {
    if (ev.code !== "Enter" && ev.code !== "Space") return;
    ev.preventDefault();
    open(ev);
  });
}

function toggleCustomWeatherPop() {
  document.getElementById("t0CustomWeatherPop")?.classList.toggle("open");
}

async function submitCustomWeather() {
  const txt = (document.getElementById("cwInput")?.value || "").trim();
  if (!txt) return showToast("请输入天气描述。", "err");
  const cat = document.getElementById("cwCat")?.value || "clear";
  const td = safeInt(document.getElementById("cwTempDelta")?.value, 0, -25, 25);
  const savePool = Boolean(document.getElementById("cwSavePool")?.checked);
  if (!hostConnected) {
    worldState.weather = txt;
    worldState.weather_category = cat;
    worldState.weather_precursor = "已手动设定今日天象";
    if (savePool && Array.isArray(pack.world_config.weathers)) {
      pack.world_config.weathers.unshift(`${txt}|${cat}`);
      renderTab3WeatherList();
    }
    document.getElementById("t0CustomWeatherPop")?.classList.remove("open");
    renderOverview();
    return showToast(`离线预览：已切换今日天气为「${txt}」。`, "ok");
  }
  if (writeOpInFlight) return showToast("上一笔请求处理中，请稍候。", "info");
  const myStateMutSeq = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "action/set_weather", {
      weather_text: txt, category: cat, temp_delta: td, save_to_pool: savePool
    });
    bootstrapInvalidateSeq += 1;
    document.getElementById("t0CustomWeatherPop")?.classList.remove("open");
    const pl = extractPayload(res);
    if (myStateMutSeq === stateMutSeq && pl) {
      applyBootstrapPayload(pl, { syncPack: savePool && !packDirty, applyLiveState: true });
    }
    showToast(res.message || `已更新今日天气为「${txt}」。`, "ok");
  } catch (err) {
    bootstrapInvalidateSeq += 1;
    showToast(err.message || String(err), "err");
  } finally {
    inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false);
  }
}

const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = 86400000;

function formatClockTime(hour, minute, style) {
  const numeric = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  if (style === "ancient" || style === "xianxia") {
    const branches = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const index = Math.floor((hour + 1) / 2) % 12;
    const periods = (hour + 1) % 2 ? ["正", "三刻"] : ["初", "二刻"];
    return `${branches[index]}时${periods[minute < 30 ? 0 : 1]}`;
  }
  if (style === "wasteland") {
    const period = hour < 6 ? "深夜值守" : hour < 10 ? "晨哨时段" : hour < 14 ? "日间巡检" : hour < 18 ? "午后执勤" : "暮色回营";
    return `${period} ${numeric}`;
  }
  const period = hour < 6 ? "凌晨" : hour < 9 ? "清晨" : hour < 12 ? "上午" : hour < 14 ? "午间" : hour < 18 ? "午后" : hour < 21 ? "傍晚" : "夜里";
  const minutes = minute < 10 ? "整" : minute >= 20 && minute <= 40 ? "半" : `${minute}分`;
  return `${period}${hour % 12 || 12}点${minutes}`;
}

function currentOverviewClock() {
  const sample = isPlainObj(uiExtras.clock) ? uiExtras.clock : {};
  const elapsed = Math.max(0, performance.now() - clockReceivedAt);
  const companion = sample.source === "private_companion";
  const companionDateEnded = Math.floor(sample.wall_time_ms / MS_PER_DAY) !== Math.floor((sample.wall_time_ms + elapsed) / MS_PER_DAY);
  const expired = companion && (!(elapsed < sample.lease_remaining_ms) || companionDateEnded);
  const wall = expired && isPlainObj(sample.fallback) ? sample.fallback : sample;
  const hasWallTime = Number.isFinite(wall.wall_time_ms);
  const now = hasWallTime ? new Date(wall.wall_time_ms + elapsed) : new Date();
  const actualTime = Number.isFinite(sample.sampled_at_ms) ? sample.sampled_at_ms + elapsed : Date.now();
  const meta = getAppliedPackMeta();
  let hour = hasWallTime ? now.getUTCHours() : (sample.hour ?? now.getHours());
  let minute = hasWallTime ? now.getUTCMinutes() : (sample.minute ?? now.getMinutes());
  let calendarDate = hasWallTime ? now.toISOString().slice(0, 10) : (sample.calendar_date || "");
  if (hasWallTime && (!companion || expired) && (!meta.timezone_mode || meta.timezone_mode === "sync")) {
    // 同步模式从真实时间戳读取设备时间，有效陪伴日程优先使用其时区。
    const actualNow = new Date(actualTime);
    const localNow = new Date(actualTime - actualNow.getTimezoneOffset() * 60000);
    hour = localNow.getUTCHours();
    minute = localNow.getUTCMinutes();
    let localDate = localNow.toISOString().slice(0, 10);
    const context = companionDailyContext;
    if (context?.timezone && actualTime < Date.parse(context.stale_after)) {
      try {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: context.timezone, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", hourCycle: "h23",
        }).formatToParts(actualNow);
        const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
        const contextDate = `${fields.year}-${fields.month}-${fields.day}`;
        if (contextDate === context.effective_date) {
          localDate = contextDate;
          hour = Number(fields.hour);
          minute = Number(fields.minute);
        }
      } catch (_) {
        // 无法识别陪伴时区时继续使用设备时间。
      }
    }
    if (meta.calendar_mode !== "era") calendarDate = localDate;
  }
  const style = sample.world_style || meta.world_style || "modern";
  return {
    ...sample,
    source: companion && !expired ? "private_companion" : "living_world",
    expired,
    calendar_date: calendarDate,
    calendar_display: calendarDate === wall.calendar_date ? wall.calendar_display : calendarDate,
    wall_time_ms: hasWallTime ? now.getTime() : null,
    actual_time_ms: actualTime,
    world_style: style,
    time_numeric: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    time_traditional: formatClockTime(hour, minute, style),
  };
}

function minuteLabel(offset) {
  const minute = offset % MINUTES_PER_DAY;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function formatSlotTimeDisplay(start, end, style, startOffset, endOffset) {
  const format = (time, offset) => {
    const [hour, minute] = time.split(":").map(Number);
    const clock = t0TimeNotation === "traditional" && (style === "ancient" || style === "xianxia")
      && Number.isInteger(hour) && Number.isInteger(minute) ? formatClockTime(hour, minute, style) : time;
    const day = Math.floor(offset / MINUTES_PER_DAY);
    return day > 0 ? `${day === 1 ? "次日" : `第${day + 1}日`} ${clock}` : clock;
  };
  return `${format(start, startOffset)} - ${format(end, endOffset)}`;
}

function renderOverviewClockAndTimeline(onlyIfClockChanged = false) {
  const clk = currentOverviewClock();
  const fresh = clk.actual_time_ms < Date.parse(companionDailyContext?.stale_after);
  const minuteKey = `${clk.calendar_date} ${clk.time_numeric} ${fresh}`;
  if (onlyIfClockChanged && renderedOverviewMinute === minuteKey) return;
  renderedOverviewMinute = minuteKey;
  const dEl = document.getElementById("t0EraDate"), cEl = document.getElementById("t0EraClock"), tLbl = document.getElementById("t0TradLabel"), pill = document.getElementById("t0TimeNotationPill");
  if (dEl) dEl.textContent = clk.calendar_display || clk.display_date || worldState.date || "-";
  if (cEl) cEl.textContent = t0TimeNotation === "traditional" ? clk.time_traditional : clk.time_numeric;
  if (tLbl) tLbl.textContent = clk.trad_label || "时段";
  if (pill) pill.classList.toggle("right", t0TimeNotation === "traditional");
  renderIntegrationStatus(integrationStatus, clk.expired);
  renderOverviewTimeline(clk);
  renderOverviewPersonAndWeather();
  renderStudioPeopleList();
}

function renderOverviewPersonAndWeather() {
  const st = liveTimelineState || worldState || {};
  const setText = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  const energy = safeInt(st.physio_state?.energy ?? dynamicState?.energy, 78, 0, 100);
  const bar = document.getElementById("hudEnergyBar");
  if (bar) bar.style.width = `${energy}%`;
  setText("hudEnergyVal", `${energy} / 100`);
  setText("hudOutfitLine", uiExtras.today_outfit || "随心搭配");
  setText("hudBodyCondLine", uiExtras.body_condition_text || "心境安稳恬静");
  setText("t0TempNow", typeof st.temp_now === "number" ? `${st.temp_now}°C` : "—");
  setText("t0TempRange", typeof st.temp_low === "number" && typeof st.temp_high === "number"
    ? `${st.temp_low}°C ~ ${st.temp_high}°C` : "");
  const stale = liveTimelineState ? st.stale_day : computeThreeDayOverview().today.isStaleDay;
  setText("ovWeather", stale ? "今日天气待刷新" : (st.weather || "—"));
  setText("t0WeatherPrecursor", String(st.weather_precursor || ""));
  const forecast = document.getElementById("t0ForecastBox");
  if (forecast) {
    forecast.textContent = st.tomorrow_forecast?.display_text || "";
    forecast.style.display = forecast.textContent ? "block" : "none";
  }
}

function companionTimelineSlots(clock) {
  const context = companionDailyContext;
  const schedule = context?.schedule;
  if (!context || !context.timezone || !Array.isArray(schedule?.items)
      || !Number.isFinite(clock.actual_time_ms)) return [];
  const expiresAt = Date.parse(context.stale_after);
  if (!Number.isFinite(expiresAt) || clock.actual_time_ms >= expiresAt) return [];
  const planDate = Date.parse(`${schedule.plan_date}T00:00:00Z`);
  if (!Number.isFinite(planDate)) return [];
  let localDate, localMinutes;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: context.timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(clock.actual_time_ms));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    localDate = `${values.year}-${values.month}-${values.day}`;
    localMinutes = Number(values.hour) * 60 + Number(values.minute);
  } catch (_) {
    return [];
  }
  const localDateMs = Date.parse(`${localDate}T00:00:00Z`);
  if (localDate !== context.effective_date || !Number.isFinite(localDateMs)
      || !Number.isFinite(localMinutes)) return [];
  const now = (localDateMs - planDate) / 60000 + localMinutes;
  return schedule.items.filter(row => isPlainObj(row)
    && Number.isInteger(row.start_minute) && Number.isInteger(row.end_minute)
    && row.start_minute >= 0 && row.start_minute < row.end_minute && row.end_minute <= 4320).map(row => {
    const start = minuteLabel(row.start_minute), end = minuteLabel(row.end_minute);
    const status = String(row.status || "").trim().toLowerCase();
    let displayStatus;
    if (["cancelled", "canceled", "取消", "已取消"].includes(status)) displayStatus = "cancelled";
    else if (["deferred", "postponed", "顺延", "延期", "已顺延"].includes(status)) displayStatus = "deferred";
    else if (status === "overridden") displayStatus = "overridden";
    else if (["done", "completed"].includes(status) || now >= row.end_minute) displayStatus = "done";
    else displayStatus = now >= row.start_minute ? "active" : "plan";
    return {
      start, end, startOffset: row.start_minute, endOffset: row.end_minute,
      title: row.activity,
      area: row.location,
      desc: row.description,
      summary: row.summary,
      events: row.events,
      _status: displayStatus,
    };
  });
}

function appendTimelineText(parent, tag, className, value) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  parent.appendChild(element);
  return element;
}

function renderOverviewTimeline(clk = currentOverviewClock()) {
  const headEl = document.getElementById("t0TimelineHead");
  const listEl = document.getElementById("t0TimelineList");
  if (!headEl || !listEl) return;
  const viewport = document.getElementById("t0TimelineViewport");
  const toggle = document.getElementById("t0TimelineToggle");
  const previousTop = viewport?.scrollTop || 0;
  const st = liveTimelineState || worldState || {};
  const yesterday = t0ScheduleDay === "yesterday";
  const location = document.getElementById("hudLocSub");
  if (location) {
    const travel = st.travel || {};
    const { subj, baseName } = getSubjectDisplayInfo();
    const solo = (st.travel_subject || subj) === "character_solo";
    location.textContent = travel.status === "cruising"
      ? `${travel.from_city || "?"} ➔ ${travel.city || "?"}`
      : travel.city ? `${solo ? "当前位于" : "停靠在"} ${travel.city}` : baseName;
  }
  const companionSlots = companionTimelineSlots(clk);
  const canViewCompanion = !yesterday && companionSlots.length > 0;
  const useCompanionSchedule = canViewCompanion && !preferWorldSchedule;
  const sourceButton = document.getElementById("t0ScheduleSourceButton");
  if (sourceButton) {
    sourceButton.hidden = !canViewCompanion;
    sourceButton.textContent = useCompanionSchedule ? "查看世界日程" : "查看陪伴日程";
    sourceButton.onclick = () => {
      preferWorldSchedule = useCompanionSchedule;
      renderOverviewTimeline();
    };
  }
  const integrationHint = document.getElementById("t0IntegrationHint");
  const mode = integrationStatus?.companions?.[0]?.mode;
  if (integrationHint) {
    integrationHint.hidden = !hostConnected;
    integrationHint.textContent = mode || "";
  }

  headEl.replaceChildren();
  listEl.replaceChildren();
  let slots = [];
  if (yesterday) {
    const history = Array.isArray(st.history_days) ? st.history_days.filter(isPlainObj) : [];
    const record = history[history.length - 1];
    const display = record?.date || clk.yesterday_display || "昨日";
    const ledger = record?.ledger_summary || st.yesterday_ledger_summary || "";
    appendTimelineText(headEl, "strong", "", `昨天详细行程 · ${display}`);
    if (ledger) appendTimelineText(headEl, "span", "tag ok-tag", `昨日一结：${ledger}`);
    if (Array.isArray(record?.daily_schedule) && record.daily_schedule.length) {
      slots = record.daily_schedule.filter(isPlainObj).map(slot => ({ ...slot, _status: "done" }));
    } else if (Array.isArray(record?.summary_beats)) {
      slots = record.summary_beats.filter(isPlainObj).map((beat, i) => ({
        start: minuteLabel((9 + i * 2) * 60), end: minuteLabel((11 + i * 2) * 60),
        area: beat.area, title: beat.event_type || "昨日片段", desc: beat.event_desc, _status: "done",
      }));
    }
  } else if (useCompanionSchedule) {
    const planDate = companionDailyContext.schedule.plan_date;
    const display = planDate === clk.calendar_date ? (clk.calendar_display || planDate) : planDate;
    appendTimelineText(headEl, "strong", "", `陪伴详细行程 · ${display}`);
    appendTimelineText(headEl, "span", "tag", "陪伴联动日程");
    if (planDate !== companionDailyContext.effective_date) appendTimelineText(headEl, "span", "tag", "沿用昨日计划");
    slots = companionSlots;
  } else {
    appendTimelineText(headEl, "strong", "", `世界详细行程 · ${st.date || clk.display_date || "今日"}`);
    appendTimelineText(headEl, "span", "tag", st.schedule_source === "world_ai" ? "AI 细腻日程" : "规则模板日程");
    if (st.resource_stance?.currency_state === "low") appendTimelineText(headEl, "span", "tag warn-tag", "手头偏紧 · 倾向打工攒钱");
    if (st.resource_stance?.currency_state === "rich") appendTimelineText(headEl, "span", "tag", "预算宽裕 · 倾向逛街游玩");
    const nativeSlots = Array.isArray(st.daily_schedule) ? st.daily_schedule.filter(isPlainObj) : [];
    if (nativeSlots.length) {
      slots = nativeSlots.map(slot => {
        const start = slot.start || "08:00", end = slot.end || "22:00";
        const today = clk.calendar_date;
        const now = today && st.date ? `${today} ${clk.time_numeric}` : clk.time_numeric;
        const prefix = today && st.date ? `${st.date} ` : "";
        const _status = now >= prefix + end ? "done" : now >= prefix + start ? "active" : "plan";
        return { ...slot, _status };
      });
    } else if (Array.isArray(st.daily_beats)) {
      slots = st.daily_beats.filter(isPlainObj).map((beat, i) => ({
        start: minuteLabel((8 + i * 2) * 60 + 30), end: minuteLabel((10 + i * 2) * 60),
        area: beat.area, title: beat.event_type || "日常片段", desc: beat.event_desc, _status: i === 0 ? "active" : "plan",
      }));
    }
  }

  if (viewport && toggle) {
    const source = yesterday ? "yesterday" : useCompanionSchedule ? "companion" : "world";
    const sameSource = viewport.dataset.scheduleSource === source;
    viewport.dataset.scheduleSource = source;
    const current = slots.find(slot => slot._status === "active");
    const activeSlot = current ? JSON.stringify([current.start, current.end, current.title]) : "";
    if (!sameSource || viewport.dataset.activeSlot !== activeSlot) {
      viewport.dataset.followSlot = activeSlot ? "1" : "0";
    }
    viewport.dataset.activeSlot = activeSlot;
    const reveal = () => {
      if (!viewport.clientHeight || viewport.classList.contains("expanded")) return;
      const item = listEl.querySelector(".tl-item.active");
      if (!item) return;
      const frame = viewport.getBoundingClientRect();
      const bounds = item.getBoundingClientRect();
      if (bounds.top >= frame.top && bounds.bottom <= frame.bottom) return;
      viewport.scrollTo({
        top: viewport.scrollTop + bounds.top - frame.top - 8,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    };
    toggle.onclick = () => {
      const expanded = viewport.classList.toggle("expanded");
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.textContent = expanded ? "收起滚动" : "展开全部";
      if (!expanded) reveal();
    };
    requestAnimationFrame(() => {
      if (!viewport.clientHeight) return;
      toggle.hidden = !slots.length || (!viewport.classList.contains("expanded") && viewport.scrollHeight <= viewport.clientHeight);
      viewport.scrollTop = sameSource ? previousTop : 0;
      if (viewport.dataset.followSlot === "1") {
        viewport.dataset.followSlot = "0";
        reveal();
      }
    });
  }
  if (!slots.length) {
    appendTimelineText(listEl, "div", "hint", yesterday ? "昨日暂无详细时段记录。"
      : "今日日程待刷新后生成。");
    return;
  }
  const statusLabels = {
    done: ["tag ok-tag", "已完成"], active: ["tag", "● 进行中"], plan: ["hint", "计划中"],
    cancelled: ["hint", "已取消"], deferred: ["hint", "已顺延"], overridden: ["hint", "已覆盖"],
  };
  slots.forEach(slot => {
    const item = appendTimelineText(listEl, "div", `tl-item ${slot._status}`, "");
    const head = appendTimelineText(item, "div", "tl-head", "");
    const time = formatSlotTimeDisplay(String(slot.start || "09:00"), String(slot.end || "11:00"), clk.world_style, slot.startOffset, slot.endOffset);
    const timeEl = appendTimelineText(head, "span", "tl-time", slot.area ? `${time} · ` : time);
    if (slot.area) appendTimelineText(timeEl, "span", "hint", slot.area);
    const [badge, label] = statusLabels[slot._status];
    appendTimelineText(head, "span", badge, label);
    appendTimelineText(item, "div", "tl-title", slot.title || "日程安排");
    if (slot.desc) appendTimelineText(item, "div", "hint", slot.desc);
    if (slot.summary) appendTimelineText(item, "div", "hint", slot.summary);
    for (const event of Array.isArray(slot.events) ? slot.events : []) {
      appendTimelineText(item, "div", "hint", [event.window, event.event].filter(Boolean).join(" · "));
    }
  });
}

function renderIntegrationStatus(status, expired) {
  const el = document.getElementById("integrationStatusList");
  if (!el) return;
  const data = isPlainObj(status) ? status : {};
  const lines = [];
  if (data.living_world?.mode) {
    const mode = expired && data.living_world.published ? "世界共享快照待续租" : data.living_world.mode;
    lines.push(`${data.living_world.name || "给TA的世界"}：${mode}`);
  }
  const companions = Array.isArray(data.companions) ? data.companions : [];
  const memories = Array.isArray(data.memory) ? data.memory : [];
  if (companions.length) companions.forEach(item => {
    const mode = item.diagnostic ? [item.diagnostic, item.mode].filter(Boolean).join(" · ")
      : expired && item.snapshot_available !== false ? "陪伴快照已过期 · 使用世界包时钟与日程" : (item.mode || "已检测");
    lines.push(`🫂 ${item.name || "陪伴插件"}：${mode}`);
  });
  else lines.push(`🫂 ${hostConnected ? "宿主尚未返回陪伴桥接诊断" : "未连接宿主，无法检查陪伴桥接"}`);
  if (memories.length) memories.forEach(item => {
    const mode = isPlainObj(item.mode)
      ? [
          memoryBridgeLabels[item.mode.state] || (item.mode.bridge_enabled ? "可用" : "未启用"),
          item.mode.directions?.memory_to_world ? "记忆→世界" : "",
          item.mode.directions?.world_to_memory ? "世界→记忆" : "",
        ].filter(Boolean).join(" · ")
      : item.mode || "已检测";
    lines.push(`🧠 ${item.name || "记忆插件"}：${mode}`);
  });
  else lines.push("🧠 未检测到记忆插件公开桥接");
  const text = lines.join("\n");
  if (el.textContent !== text) el.textContent = text;
  el.style.whiteSpace = "pre-line";
}

const overviewDeskData = {};
const overviewDeskRequests = {};
const overviewMemberScores = { familiarity: "熟稔", warmth: "善意", tease_guard: "捉弄警报" };
const overviewRelationScores = {
  trust: "信赖", security: "安心", softness: "亲近", pout: "小别扭", social_battery: "社交电量",
  playfulness: "俏皮", attachment_tension: "依恋", leader_focus: "专注", exploration_urge: "探索欲",
};
const overviewDeskRoutes = { members: "group_friends/profile", relation: "relationship/state", ecosystem: "ecosystem/summary" };
const overviewMemberInitial = 10;
const overviewMemberBatch = 24;
let overviewMemberLimit = overviewMemberInitial;
let overviewMemberMatches = [];
let overviewMembersRendered = 0;

async function loadOverviewDesk(section, force = true) {
  if (!hostConnected) return;
  if (overviewDeskRequests[section] || (!force && overviewDeskData[section])) return;
  const marker = {};
  overviewDeskRequests[section] = marker;
  try {
    const data = extractPayload(await apiCall("GET", overviewDeskRoutes[section]));
    if (overviewDeskRequests[section] !== marker) return;
    if (!data) throw new Error("接口未返回有效数据");
    overviewDeskData[section] = data;
    if (section === "members") renderOverviewMembers();
    if (section === "relation") renderOverviewRelation(data);
    if (section === "ecosystem") renderOverviewEcosystem(data);
  } catch (err) {
    if (overviewDeskRequests[section] !== marker) return;
    if (force) showToast(err.message, "err");
    if (!overviewDeskData[section]) {
      const output = { members: "overviewMemberGrid", relation: "overviewRelationFields", ecosystem: "overviewEcoGrid" };
      document.getElementById(output[section]).textContent = "暂未读取到数据，可手动重试。";
    }
  } finally {
    if (overviewDeskRequests[section] === marker) delete overviewDeskRequests[section];
  }
}

function renderOverviewMembers(reset = false) {
  const data = overviewDeskData.members;
  if (!data) return;
  if (reset) overviewMemberLimit = overviewMemberInitial;
  const select = document.getElementById("overviewGroup");
  const group = select.value;
  const query = document.getElementById("overviewMemberSearch").value.trim().toLowerCase();
  const sort = document.getElementById("overviewMemberSort").value;
  select.replaceChildren(new Option("全部群聊", ""), ...data.groups.map(row =>
    new Option(row.group_name ? `${row.group_name}（${row.group_id}）` : row.group_id, row.group_id)));
  select.value = data.groups.some(row => row.group_id === group) ? group : "";
  overviewCompanionLinked = data.companion_linked === true;
  document.getElementById("overviewMemberAdd").hidden = overviewCompanionLinked;
  updateOverviewCompanionBanner();
  document.getElementById("overviewMemberCount").textContent = `共 ${data.members.length} 位 · ${data.groups.length} 个群`;
  overviewMemberMatches = data.members.map((row, index) => ({ row, index })).filter(({ row }) =>
    (!select.value || row.groups.some(item => item.group_id === select.value)) &&
    [row.nickname, row.last_nickname, row.user_id, row.bot_address_as, row.bound_role_name, row.world_note].some(text => String(text || "").toLowerCase().includes(query))
  ).sort((a, b) => b.row[sort] - a.row[sort] || b.row.last_seen_at - a.row.last_seen_at);
  overviewMembersRendered = 0;
  document.getElementById("overviewMemberGrid").replaceChildren();
  appendOverviewMembers();
}

function appendOverviewMembers() {
  const esc = window.escapeHtml;
  const grid = document.getElementById("overviewMemberGrid");
  const total = overviewMemberMatches.length;
  const end = Math.min(overviewMemberLimit, total);
  const more = document.getElementById("overviewMemberMore");
  more.hidden = end >= total;
  more.textContent = `展开更多（剩余 ${total - end} 位）`;
  document.getElementById("overviewMemberCollapse").hidden = end <= overviewMemberInitial;
  const batch = overviewMemberMatches.slice(overviewMembersRendered, end);
  grid.insertAdjacentHTML("beforeend", batch.map(({ row, index }) => {
    const dispName = row.nickname || row.last_nickname || `账号 ${row.user_id}`;
    const isLegacy = Boolean(row.legacy_unlinked || String(row.user_id || "").startsWith("legacy:"));
    const isRoleBound = row.identity_mode === "role_bound" && row.bound_role_name;
    const nickSub = row.last_nickname && row.last_nickname !== dispName ? ` · 最近名片：${row.last_nickname}` : "";
    return `
    <article class="overview-note" onclick="openOverviewMember(${index})">
      <div class="overview-member-heading"><strong>${esc(dispName)}</strong></div>
      <small>${isLegacy ? "未绑定 QQ 号（旧记录）" : `ID: ${esc(row.user_id)}`}${esc(nickSub)}</small>
      <div class="overview-tags">${row.groups.map(item => `<span>${esc(item.group_name || item.group_id)}</span>`).join("")}
        ${row.bot_address_as ? `<span class="overview-address">称呼：${esc(row.bot_address_as)}</span>` : ""}
        ${isRoleBound ? `<span class="overview-role-bound">绑定人物：${esc(row.bound_role_name)}</span>` : ""}
        ${isLegacy ? `<span class="overview-legacy">待补绑 ID</span>` : ""}
      </div>
      ${Object.entries(overviewMemberScores).filter(([field]) => row[field] != null).map(([field, label]) => `<label class="overview-score ${field}">${label}<meter min="0" max="100" value="${Number(row[field])}"></meter><span>${Number(row[field])}</span></label>`).join("")}
      ${row.remark ? `<p class="overview-remark" title="${esc(row.remark)}">${esc(row.remark)}</p>` : ""}
      <small>${row.last_seen_at > 0 ? esc(new Date(row.last_seen_at * 1000).toLocaleString()) : "最近互动未记录"}</small>
      <button type="button">✏️ 编辑</button>
    </article>`;
  }).join(""));
  batch.forEach(({ row }, offset) => {
    const ref = row.avatar_ref || (row.identity_mode === "role_bound" && row.bound_role_name
      ? studioPersonRef(row.bound_role_name) : "");
    if (!ref) return;
    const name = row.nickname || row.last_nickname || row.user_id;
    grid.children[overviewMembersRendered + offset].firstElementChild.prepend(studioPersonAvatar(name, ref));
  });
  if (!total) grid.innerHTML = '<p class="hint">没有匹配的群友。</p>';
  overviewMembersRendered = end;
}

function showMoreOverviewMembers() {
  overviewMemberLimit = Math.min(overviewMemberMatches.length, overviewMemberLimit + overviewMemberBatch);
  appendOverviewMembers();
}

function onOverviewIdentityModeChange(mode) {
  const wrap = document.getElementById("overviewMemberBoundRoleWrap");
  const sel = document.getElementById("overviewMemberBoundRoleSelect");
  const isRole = mode === "role_bound";
  if (wrap) wrap.hidden = !isRole;
  if (sel) sel.required = isRole;
}

function toggleOverviewDeleteConfirm(show) {
  const box = document.getElementById("overviewMemberDeleteConfirm");
  const delBtn = document.getElementById("overviewMemberDelete");
  const form = document.getElementById("overviewMemberForm");
  if (!box) return;
  box.hidden = !show;
  if (delBtn) delBtn.hidden = Boolean(show) || !form?.dataset.origUserId;
  if (show && form) {
    const uid = form.elements.user_id.value.trim() || form.dataset.origUserId || "";
    const txt = document.getElementById("overviewMemberDeleteText");
    if (txt) txt.textContent = form.dataset.companionLinked === "true"
      ? `确认清除「${uid}」的世界备注和人物绑定？`
      : `确认删除「${uid}」的群友档案？删除后将无法恢复。`;
  }
}

function confirmDeleteOverviewMember() {
  void saveOverviewMember(null, true);
}

function openOverviewMember(index) {
  if (!hostConnected) return showToast("请先连接宿主。", "info");
  const row = overviewDeskData.members?.members[index];
  if (index !== undefined && !row) return;
  const form = document.getElementById("overviewMemberForm");
  form.reset();
  const linked = overviewDeskData.members?.companion_linked === true;
  if (linked && !row) return;
  form.dataset.companionLinked = String(linked);
  for (const id of ["overviewMemberLocalBasics", "overviewMemberLocalNickname", "overviewMemberLocalGroups"]) {
    const section = document.getElementById(id);
    section.hidden = linked;
    for (const field of section.querySelectorAll("input, textarea")) field.disabled = linked;
  }
  const companion = document.getElementById("overviewMemberCompanion");
  companion.hidden = !linked;
  if (linked) {
    const facts = document.getElementById("overviewMemberCompanionFacts");
    facts.replaceChildren();
    const groups = row.groups.map(group => group.group_name ? `${group.group_name}（${group.group_id}）` : group.group_id);
    for (const [label, value] of [
      ["用户 ID（QQ 号）", row.user_id], ["最近群名片", row.last_nickname],
      ["所属群聊", groups.join("、")],
      ...Object.entries(overviewMemberScores).map(([field, label]) => [label, row[field]]),
      ["基础印象", row.companion_impression],
    ]) {
      appendTimelineText(facts, "dt", "", label);
      appendTimelineText(facts, "dd", "", String(value ?? "") || "暂无记录");
    }
  }
  const isLegacy = Boolean(row && (row.legacy_unlinked || String(row.user_id || "").startsWith("legacy:")));
  const values = {
    user_id: isLegacy ? "" : (row?.user_id || ""),
    last_nickname: row?.last_nickname || "",
    nickname: row?.nickname || "",
    bot_address_as: row?.bot_address_as || "",
    world_note: row?.world_note || "",
    identity_mode: row?.identity_mode === "role_bound" ? "role_bound" : "friend",
    bound_role_name: row?.bound_role_name || "",
    familiarity: row?.familiarity ?? 25,
    warmth: row?.warmth ?? 50,
    tease_guard: row?.tease_guard ?? 0
  };
  for (const field of ["user_id", "last_nickname", "nickname", "bot_address_as", "world_note", ...Object.keys(overviewMemberScores)]) {
    if (form.elements[field]) form.elements[field].value = values[field];
  }
  const roleNames = Array.from(new Set([
    ...((overviewDeskData.members?.roster_names) || []),
    ...((pack?.world_config?.roster || []).map(r => String(r?.name || "").trim()).filter(Boolean)),
    ...(values.bound_role_name ? [values.bound_role_name] : [])
  ]));
  const roleSel = document.getElementById("overviewMemberBoundRoleSelect");
  if (roleSel) {
    roleSel.replaceChildren(new Option("请选择人物池角色…", ""), ...roleNames.map(name => new Option(name, name)));
    roleSel.value = values.bound_role_name;
  }
  const modeSel = document.getElementById("overviewMemberIdentityMode");
  if (modeSel) modeSel.value = values.identity_mode;
  onOverviewIdentityModeChange(values.identity_mode);

  form.dataset.origUserId = row ? String(row.user_id || "") : "";
  form.elements.user_id.readOnly = Boolean(row && !isLegacy);
  const legacyTip = document.getElementById("overviewMemberLegacyTip");
  if (legacyTip) {
    legacyTip.hidden = linked || !isLegacy;
    legacyTip.textContent = isLegacy ? `检测到旧版未绑 ID 记录（原名：${row.nickname || row.last_nickname || "未知"}），请直接填入对方用户 ID（QQ 号）并保存完成强绑定。` : "";
  }
  form.elements.groups.value = (row?.groups || []).map(item => `${item.group_id} | ${item.group_name}`).join("\n");
  document.getElementById("overviewMemberDelete").textContent = linked ? "清除世界备注" : "删除记录";
  toggleOverviewDeleteConfirm(false);
  document.getElementById("overviewMemberTitle").textContent = row ? "编辑群友资料" : "新增群友";
  document.getElementById("overviewMemberError").textContent = "";
  document.getElementById("overviewMemberDeleteConfirm").querySelector(".danger").textContent =
    linked ? "确认清除" : "确认删除";
  form.closest("dialog").showModal();
}

async function saveOverviewMember(event, remove = false) {
  if (event && typeof event.preventDefault === "function") event.preventDefault();
  const form = document.getElementById("overviewMemberForm");
  if (form.dataset.saving) return;
  const body = Object.fromEntries(new FormData(form));
  const linked = form.dataset.companionLinked === "true";
  const origUid = String(form.dataset.origUserId || "").trim();
  const inputUid = String(body.user_id || "").trim();
  if (!remove && !linked && !inputUid) {
    document.getElementById("overviewMemberError").textContent = "请填写用户 ID（QQ 号）。";
    return;
  }
  if (!remove && body.identity_mode === "role_bound" && !String(body.bound_role_name || "").trim()) {
    document.getElementById("overviewMemberError").textContent = "选择「手动绑定为世界人物」时，请从人物池选择对应角色。";
    return;
  }
  delete body.last_nickname;
  body.companion_linked = linked;
  body.action = remove ? (linked ? "clear_world" : "delete") : origUid ? "edit" : "add";
  if (origUid) {
    body.user_id = origUid;
    if (!linked && !remove && inputUid && inputUid !== origUid) body.new_user_id = inputUid;
  } else {
    body.user_id = inputUid;
  }
  if (!linked) {
    for (const field of Object.keys(overviewMemberScores)) body[field] = Number(body[field]);
    body.groups = String(body.groups || "").split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [group, ...name] = line.split("|");
      return { group_id: group.trim(), group_name: name.join("|").trim() };
    });
  }
  form.dataset.saving = "1";
  const buttons = form.querySelectorAll("button");
  buttons.forEach(button => { button.disabled = true; });
  try {
    const data = extractPayload(await apiCall("POST", overviewDeskRoutes.members, body));
    if (!data) throw new Error("接口未返回保存结果");
    delete overviewDeskRequests.members;
    overviewDeskData.members = data;
    renderOverviewMembers();
    form.closest("dialog").close();
    showToast(remove ? (linked ? "世界备注已清除" : "群友资料已删除") : "群友资料已保存", "ok");
  } catch (err) {
    document.getElementById("overviewMemberError").textContent = err.message;
  } finally {
    delete form.dataset.saving;
    buttons.forEach(button => { button.disabled = false; });
  }
}

function renderOverviewRelation(data) {
  const fields = { ...data.primary, ...data.mood };
  document.getElementById("overviewRelationFields").innerHTML = Object.entries(overviewRelationScores).map(([field, name]) =>
    `<label>${name}<input type="number" name="${field}" value="${Number(fields[field])}" required min="0" max="100" /></label>`
  ).join("");
  document.querySelector('#overviewRelationForm button[type="submit"]').disabled = false;
}

async function saveOverviewRelation(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled || form.dataset.saving) return;
  form.dataset.saving = "1";
  button.disabled = true;
  try {
    const baseline = { ...overviewDeskData.relation.primary, ...overviewDeskData.relation.mood };
    const body = Object.fromEntries(Array.from(new FormData(form), ([field, val]) => [field, Number(val)])
      .filter(([field, val]) => Number(val) !== baseline[field]));
    const data = extractPayload(await apiCall("POST", overviewDeskRoutes.relation, body));
    if (!data) throw new Error("接口未返回保存结果");
    delete overviewDeskRequests.relation;
    overviewDeskData.relation = data;
    Object.assign(dynamicState, data.mood);
    uiExtras.primary_relationship = { ...uiExtras.primary_relationship, ...data.primary };
    renderOverviewRelation(data);
    renderOverview();
    showToast("关系与心境已保存", "ok");
  } catch (err) { showToast(err.message, "err"); }
  finally { delete form.dataset.saving; button.disabled = false; }
}

const overviewToneFields = {
  group_chat: ["overviewToneGroup", "splitGroup"],
  private_primary_late_night: ["overviewToneLate", "splitLate"],
  private_general: ["overviewTonePrivate", "splitPriv"],
};

async function saveOverviewTone(button) {
  if (!hostConnected || !editorBasePackVersion) return showToast("请先同步宿主世界包。", "info");
  if (writeOpInFlight) return showToast("请等待当前操作完成。", "info");
  const splits = Object.fromEntries(Object.keys(overviewToneFields).map(field => [field, pack.persona_splits[field] || ""]));
  const stateStamp = ++stateMutSeq;
  ++bootstrapInvalidateSeq;
  ++inFlightMutations;
  setWriteBusy(true);
  button.disabled = true;
  try {
    const response = await apiCall("POST", "pack/save", { persona_splits: splits, expected_pack_version: editorBasePackVersion });
    const data = extractPayload(response);
    if (!data) throw new Error("接口未返回保存结果");
    applyBootstrapPayload(data, { updateApplied: true, updateEditorBaseVersion: true, applyLiveState: stateStamp === stateMutSeq });
    showToast("分场景语气已保存", "ok");
  } catch (err) { showToast(err.message, "err"); }
  finally { ++bootstrapInvalidateSeq; --inFlightMutations; button.disabled = false; setWriteBusy(false); }
}

const memoryBridgeLabels = { connected: "已连接", enabled: "已启用", disabled: "未开启", not_detected: "未检测到", incompatible: "已检测到 · 建议接口不可用" };

function renderOverviewEcosystem(data) {
  const esc = window.escapeHtml;
  const names = memoryBridgeLabels;
  const on = value => value ? "开启" : "关闭";
  const cards = [
    [data.world, "🌍 给 TA 的世界", `${data.world.name || "世界包"} · ${data.world.location || "位置待更新"}`, `世界日 ${data.world.day || "待更新"} · 主机${names[data.world.state]}`, [["进入大地图", 1], ["进入住所", 2]]],
    [data.companion, "💜 我会永远陪着你 · 陪伴 1.1", `只读双向桥接 ${on(data.companion.bridge)} · 今日联动 ${on(data.companion.sync)}`, [data.companion.diagnostic, data.companion.mode].filter(Boolean).join(" · "), [["桥接设置", 6, "companion_bridge"]]],
    [data.memory, "🧠 我会牢牢记住你 · MemoryCompanion", `记忆建议接口 ${on(data.memory.bridge_enabled)}`, `记忆 → 世界 ${on(data.memory.directions.memory_to_world)} · 世界 → 记忆 ${on(data.memory.directions.world_to_memory)}`, [["记忆接口", 6, "memory_suggestions"]]],
    [data.open, "🧊 开放世界联动总线 v1", `indoor_zones · ${data.open.zones} 个区域`, data.open.coordinates ? "主角实时坐标可用" : "当前无对外坐标", [["开放接口", 6, "open_world_bridge"]]],
    [data.ai, "✨ 工坊 AI 润色引擎", data.ai.selected || "跟随默认模型", data.ai.resolved ? `当前 Provider ID：${data.ai.resolved}` : "尚无可用模型", [["切换模型", 6, "studio_ai"]]],
  ];
  const count = cards.filter(([item]) => ["connected", "enabled"].includes(item.state)).length;
  document.getElementById("overviewEcoCount").textContent = `已连接 ${count} / 5 项`;
  const grid = document.getElementById("overviewEcoGrid");
  grid.innerHTML = cards.map(([item, title, first, second, actions], index) => `
    <article class="overview-note">
      <small class="overview-light ${esc(item.state)}">${esc(names[item.state])}</small>
      <strong>${esc(title)}</strong><span>${esc(first)}</span><small>${esc(second)}</small>
      <div class="toolbar">${actions.map(([label], position) => `<button type="button" data-card="${index}" data-action="${position}">${label}</button>`).join("")}</div>
    </article>`).join("");
  grid.querySelectorAll("button").forEach(button => { button.onclick = () => {
    const [, tab, section] = cards[Number(button.dataset.card)][4][Number(button.dataset.action)];
    switchTab(tab);
    if (section) openConfigSection(section);
  }; });
}

function renderOverview() {
  renderStatusSlotsBar();
  for (const [field, ids] of Object.entries(overviewToneFields)) {
    const input = document.getElementById(ids[0]);
    if (input && input !== document.activeElement) input.value = pack.persona_splits[field] || "";
  }
  if (hostConnected) {
    for (const section of Object.keys(overviewDeskRoutes)) void loadOverviewDesk(section, false);
  } else {
    document.getElementById("overviewMemberGrid").textContent = "连接宿主后可管理群友。";
    document.getElementById("overviewEcoGrid").textContent = "连接宿主后可检测联动状态。";
  }

  const st = worldState || {};
  const tr = isPlainObj(st.travel) ? st.travel : {};
  const meals = isPlainObj(st.meals) ? st.meals : {};
  const appliedMeta = getAppliedPackMeta();
  const packName = appliedMeta.name || "内置模板";
  const { subj: appliedSubj, baseName, charName } = getSubjectDisplayInfo();
  const subj = (st.travel_subject === "character_solo" || st.travel_subject === "mobile_base") ? st.travel_subject : appliedSubj;
  const three = computeThreeDayOverview();
  const isStaleDay = Boolean(three.today && three.today.isStaleDay);
  const clk = isPlainObj(uiExtras.clock) ? uiExtras.clock : {};

  // 左栏 HUD：立绘/剪影、名字、精力、着装小物、5维心境、核心羁绊、低调节律感受
  const pStage = document.getElementById("hudPortraitStage");
  const silSvg = document.getElementById("hudSilhouetteSvg");
  if (pStage) {
    const oldImg = pStage.querySelector("img.portrait-custom-img");
    const ref = studioImageRef("character_portrait_ref");
    if (ref && oldImg?.dataset.assetRef !== ref) {
      if (oldImg) oldImg.remove();
      if (silSvg) silSvg.style.display = "";
    const img = document.createElement("img");
    img.className = "portrait-custom-img";
    img.decoding = "async";
    img.fetchPriority = "high";
      img.alt = "";
      img.style.display = "none";
      img.onload = () => {
        if (img.parentNode !== pStage) return;
        img.style.display = "";
        if (silSvg) silSvg.style.display = "none";
      };
      img.onerror = () => { img.remove(); };
      pStage.appendChild(img);
      img.dataset.assetRef = ref;
      studioImageSrc(ref).then(src => { if (src && img.isConnected) img.src = src; });
    } else if (!ref) {
      if (oldImg) oldImg.remove();
      if (silSvg) silSvg.style.display = "";
    }
  }
  const hudNm = document.getElementById("hudCharName");
  if (hudNm) hudNm.textContent = charName || baseName || "TA";
  const carryEl = document.getElementById("hudCarryLine");
  if (carryEl) carryEl.textContent = `🎒 随身小物：${st.carry_item || "轻装出行"}`;

  const moodBarsEl = document.getElementById("hudMoodBars");
  if (moodBarsEl) {
    const ds = isPlainObj(dynamicState) ? dynamicState : {};
    const dims = [
      ["社交电量", safeInt(ds.social_battery, 68, 0, 100), "mood"],
      ["俏皮心境", safeInt(ds.playfulness, 62, 0, 100), "mood"],
      ["亲密依恋", safeInt(ds.attachment_tension, 38, 0, 100), "warm"],
      ["专注度", safeInt(ds.leader_focus, 60, 0, 100), ""],
      ["探索欲", safeInt(ds.exploration_urge, 55, 0, 100), ""]
    ];
    moodBarsEl.innerHTML = dims.map(([k, v, cls]) =>
      `<div class="hud-bar-row"><div class="hud-bar-label"><span>${k}</span><span>${v}</span></div><div class="hud-bar-track"><div class="hud-bar-fill ${cls}" style="width:${v}%;"></div></div></div>`
    ).join("");
  }

  const affEl = document.getElementById("hudAffGrid");
  if (affEl) {
    const pr = isPlainObj(uiExtras.primary_relationship) ? uiExtras.primary_relationship : {};
    affEl.innerHTML = [
      ["信赖", pr.trust ?? 82], ["安心", pr.security ?? 78], ["亲近", pr.softness ?? 70], ["小别扭", pr.pout ?? 10]
    ].map(([k, v]) => `<div class="hud-aff-chip"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");
  }


  // 中栏概况条 + 三日简介卡
  const ovDate = document.getElementById("ovDatePack");
  if (ovDate) {
    const modeTxt = (st.travel_mode || appliedMeta.travel_mode) === "local_daily" ? "当日往返日常" : "跨城长途旅途";
    ovDate.textContent = `${packName} · ${modeTxt}`;
  }
  const ovTravel = document.getElementById("ovTravel");
  if (ovTravel) {
    if (isStaleDay) ovTravel.textContent = "今日日程尚未刷新，等待自动更新";
    else if (tr.status === "cruising") {
      const who = subj === "character_solo" ? (charName || "出行中") : baseName;
      ovTravel.textContent = `${who} 行进中：${tr.from_city || "?"} ➔ ${tr.city || "?"} · 第 ${tr.day || 1}/${tr.total_days || 1} 天`;
    } else if (tr.city) {
      const locHead = formatLocationPhrase(subj, baseName, charName, tr.city);
      const nxtTxt = tr.planned_next_city ? ` · 下一站：${tr.planned_next_city}` : "";
      ovTravel.textContent = `${locHead} · 第 ${tr.day || 1}/${tr.total_days || 1} 天${nxtTxt}`;
    } else {
      ovTravel.textContent = `${baseName}日常`;
    }
  }

  const yDate = document.getElementById("ovYesterdayDate"), yTr = document.getElementById("ovYesterdayTravel"), yWt = document.getElementById("ovYesterdayWeather");
  if (yDate) yDate.textContent = clk.yesterday_display || three.yesterday.date || "昨日";
  if (yTr) yTr.textContent = three.yesterday.travelText || "暂无记录";
  if (yWt) yWt.textContent = st.yesterday_ledger_summary ? `昨日一结：${st.yesterday_ledger_summary}` : (three.yesterday.weather || "");
  renderDayActivitiesList("ovYesterdayActivities", three.yesterday.activities, three.yesterday.hasRecord ? "" : "暂无昨日摘要");

  const tDate = document.getElementById("ovTodayDate"), tTr = document.getElementById("ovTodayTravel"), tNote = document.getElementById("ovTodaySubjectNote");
  if (tDate) tDate.textContent = clk.display_date || three.today.date || "今日";
  if (tTr) tTr.textContent = three.today.travelText || "-";
  if (tNote) tNote.textContent = three.today.subjectNote || "";
  renderDayActivitiesList("ovTodayActivities", three.today.activities.slice(0, 2), "");

  const tmDate = document.getElementById("ovTomorrowDate"), tmTr = document.getElementById("ovTomorrowTravel"), tmNote = document.getElementById("ovTomorrowNote");
  if (tmDate) tmDate.textContent = clk.tomorrow_display || three.tomorrow.date || "明日";
  if (tmTr) tmTr.textContent = three.tomorrow.travelText || "-";
  if (tmNote) tmNote.textContent = "具体时段安排将于明日刷新后生成";

  renderOverviewClockAndTimeline();


  const ovMeals = document.getElementById("ovMeals");
  if (ovMeals) {
    if (isStaleDay) ovMeals.textContent = "今日三餐待刷新";
    else {
      const fest = st.festival && st.festival.name ? ` · ${st.festival.name}` : "";
      ovMeals.textContent = `早：${meals.breakfast || "-"} ｜ 午：${meals.lunch || "-"} ｜ 晚：${meals.dinner || "-"}${fest}`;
    }
  }
  const awayTitle = document.getElementById("ovAwayTitle");
  if (awayTitle) awayTitle.textContent = `同伴${(pack.pack_meta && pack.pack_meta.away_verb) || awayVerb || "外出"}轨迹`;
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.renderAwayTracks === "function") {
    window.LivingWorldTransportUI.renderAwayTracks(st, isStaleDay);
  }

  renderNextDestControls();

}

let overviewCastSize = "10";
try {
  const saved = localStorage.getItem("lw_overview_cast");
  if (["10", "20", "50", "100", "all"].includes(saved)) overviewCastSize = saved;
} catch (_) {}

function changeOverviewCast(value) {
  if (!["10", "20", "50", "100", "all"].includes(value)) return;
  overviewCastSize = value;
  try { localStorage.setItem("lw_overview_cast", String(overviewCastSize)); } catch (_) {}
  renderStudioPeopleList();
}

function renderStudioPeopleList() {
  const locEl = document.getElementById("charLocList"), locCnt = document.getElementById("ovCharCount");
  const isStaleDay = liveTimelineState?.stale_day ?? isLiveStateStale();
  const all = studioPeople();
  const locs = overviewCastSize === "all" ? all : all.slice(0, Number(overviewCastSize));
  const control = document.getElementById("overviewCastSize");
  if (control) control.value = overviewCastSize;
  const stamp = JSON.stringify([isStaleDay, all.length, locs.map(item => [item.name, item.city, item.spot, studioPersonRef(item.name)]), hostConnected]);
  if (locEl?.dataset.peopleStamp === stamp) return;
  if (locCnt) locCnt.textContent = isStaleDay ? "待刷新" : `${all.length} 位`;
  if (locEl) {
    locEl.dataset.peopleStamp = stamp;
    locEl.innerHTML = "";
    if (!locs.length) {
      const h = document.createElement("div"); h.className = "hint"; h.textContent = isStaleDay ? "今日人物位置待刷新。" : "今日暂未安排熟人露面。"; locEl.appendChild(h);
    } else {
      locs.forEach(item => {
        const div = document.createElement("div"); div.className = "list-item";
        const head = document.createElement("div"); head.className = "list-head";
        const nm = document.createElement("span"); nm.className = "studio-person-name"; nm.textContent = item.name;
        nm.prepend(studioPersonAvatar(item.name, studioPersonRef(item.name)));
        head.append(nm);
        const sub = document.createElement("div"); sub.className = "hint";
        sub.textContent = `${item.city || "-"} · ${item.spot || "-"}`;
        div.appendChild(head); div.appendChild(sub); locEl.appendChild(div);
      });
    }
  }

}

function renderNextDestControls() {
  const citySel = document.getElementById("destCitySelect");
  const modeSel = document.getElementById("destModeSelect");
  const reasonEl = document.getElementById("destReasonInput");
  const hintEl = document.getElementById("destLockHint");
  const lockBtn = document.querySelector("#nextDestCard button[onclick*='lockNextDestination']");
  if (!citySel && !modeSel) return;

  const cities = getAppliedCities();
  const modes = getAppliedTransportModes();
  const meta = getAppliedPackMeta();
  const tr = isPlainObj(worldState && worldState.travel) ? worldState.travel : {};
  const plannedNext = String(tr.planned_next_city || "").trim();
  const plannedTarget = String(tr.final_destination || tr.planned_next_city || "").trim();
  const plannedModeId = String(tr.planned_mode_id || "").trim();
  const plannedModeName = String(tr.planned_mode_name || "").trim();

  const configFlags = lastDiagnosticsSnapshot?.config_flags;
  const travelEnabled = safeBool(configFlags?.dynamic_travel ?? pluginConfig.travel_and_ecology?.enable_dynamic_travel, true);
  const travelMode = configFlags?.travel_mode || worldState.travel_mode || meta.travel_mode;
  const isCruise = travelMode === "cruise";
  const travelStatus = String(tr.status || "").trim();
  const isCruising = travelStatus === "cruising";
  const isDocked = travelStatus === "docked" && Boolean(tr.city);
  const canLock = hostConnected && travelEnabled && isCruise && isDocked && cities.length > 1;

  if (citySel) {
    const prevVal = citySel.value;
    const prevSynced = citySel.dataset.syncedTarget || "";
    const targetChanged = plannedTarget !== prevSynced;
    citySel.innerHTML = "";
    if (!cities.length) {
      const o = document.createElement("option");
      o.value = "";
      o.textContent = "暂无可选城市";
      citySel.appendChild(o);
    } else {
      cities.forEach(c => {
        const o = document.createElement("option");
        o.value = c.name;
        o.textContent = c.name === plannedTarget ? `${c.name} · 已锁定` : c.name;
        citySel.appendChild(o);
      });
      if (!targetChanged && prevVal && cities.some(c => c.name === prevVal)) {
        citySel.value = prevVal;
      } else if (plannedTarget && cities.some(c => c.name === plannedTarget)) {
        citySel.value = plannedTarget;
      } else {
        const other = cities.find(c => c.name !== tr.city);
        citySel.value = other ? other.name : cities[0].name;
      }
    }
    citySel.dataset.syncedTarget = plannedTarget;
    citySel.disabled = !canLock;
  }

  if (modeSel) {
    const prevMode = modeSel.value;
    const prevSyncedMode = modeSel.dataset.syncedMode || "";
    const modeChanged = plannedModeId !== prevSyncedMode;
    modeSel.innerHTML = "";
    const autoOpt = document.createElement("option");
    autoOpt.value = "";
    autoOpt.textContent = "自动择路";
    modeSel.appendChild(autoOpt);

    const validModeIds = new Set([""]);
    modes.forEach(m => {
      if (!m || !m.id) return;
      validModeIds.add(String(m.id));
      const o = document.createElement("option");
      o.value = String(m.id);
      o.textContent = m.name || String(m.id);
      modeSel.appendChild(o);
    });
    if (plannedModeId && !validModeIds.has(plannedModeId)) {
      validModeIds.add(plannedModeId);
      const o = document.createElement("option");
      o.value = plannedModeId;
      o.textContent = plannedModeName || plannedModeId;
      modeSel.appendChild(o);
    }

    if (!modeChanged && validModeIds.has(prevMode)) {
      modeSel.value = prevMode;
    } else if (plannedModeId && validModeIds.has(plannedModeId)) {
      modeSel.value = plannedModeId;
    } else {
      modeSel.value = "";
    }
    modeSel.dataset.syncedMode = plannedModeId;
    modeSel.disabled = !canLock;
  }

  if (reasonEl) {
    reasonEl.disabled = !canLock;
  }
  if (lockBtn) {
    lockBtn.dataset.lockBlocked = canLock ? "" : "1";
    lockBtn.disabled = writeOpInFlight || !canLock;
  }

  if (hintEl) {
    if (!hostConnected) {
      hintEl.textContent = "离线预览无法锁定行程，请在 AstrBot 后台打开工坊。";
    } else if (!travelEnabled) {
      hintEl.textContent = "当前全局配置未开启动态行程，开启后可锁定下一站。";
    } else if (!isCruise) {
      hintEl.textContent = "当前为当日往返日常模式；切换为跨城长途旅途后可锁定下一站。";
    } else if (cities.length < 2) {
      hintEl.textContent = "至少需要 2 座城市才可锁定下一站。";
    } else if (isCruising) {
      const finNote = plannedTarget && plannedTarget !== tr.city ? `（最终目标：${plannedTarget}）` : "";
      hintEl.textContent = `当前正在前往 ${tr.city || "下一站"} 的途中${finNote}，请在抵达停靠后再商定下一站。`;
    } else if (!isDocked) {
      hintEl.textContent = "当前尚未处于停靠状态，待停靠后可锁定下一站。";
    } else if (plannedTarget) {
      const viaNote = plannedNext && plannedNext !== plannedTarget ? ` · 首站经由 ${plannedNext}` : "";
      const modeNote = plannedModeName || plannedModeId ? ` · 首段方式：${plannedModeName || plannedModeId}` : "";
      hintEl.textContent = `当前已锁定目标：${plannedTarget}${viaNote}${modeNote}（停靠期间可更换）。`;
    } else {
      hintEl.textContent = "设定后将在下次启程时优先前往目标城市。";
    }
  }
}

function renderSandboxDiagnostic(diag) {
  const box = document.getElementById("testDiagBox");
  if (!box) return;
  box.innerHTML = "";
  if (!isPlainObj(diag)) return;
  const b = isPlainObj(diag.budget) ? diag.budget : {};
  const bar = document.createElement("div"); bar.className = "diag-summary-bar";
  [
    [`只读模拟 #${diag.simulated_turn || 1}`, "tag"],
    [`总预算 ${b.total_max_chars || 0} 字`, "tag"],
    [`真实世界预留 ${b.core_eco_reserved_chars || 0} 字`, "tag city"],
    [`动态预算 ${b.lore_dynamic_used_chars || 0}/${b.lore_dynamic_budget_chars || 0} 字`, "tag"],
    [`常驻注入 ${b.selected_resident_count || 0}`, "tag ok-tag"],
    [`动态注入 ${b.selected_dynamic_count || 0}/${b.max_dynamic_entries || 0}`, "tag ok-tag"]
  ].forEach(([txt, cls]) => { const sp = document.createElement("span"); sp.className = cls; sp.textContent = txt; bar.appendChild(sp); });
  box.appendChild(bar);

  const injected = Array.isArray(diag.injected) ? diag.injected : [];
  if (injected.length) {
    const h = document.createElement("div"); h.className = "diag-section-title"; h.textContent = `模拟将注入条目（${injected.length} 条）`; box.appendChild(h);
    injected.forEach(it => {
      const card = document.createElement("div"); card.className = "diag-card injected";
      const head = document.createElement("div"); head.className = "list-head";
      const t = document.createElement("span"); t.textContent = `[${it.kind === "resident" ? "常驻" : "动态"}] ${it.name || "-"} (P:${it.priority ?? 50} · ${it.chars || 0}字)`;
      const tag = document.createElement("span"); tag.className = "tag ok-tag"; tag.textContent = `${it.activation_mode || "hit"} · ${it.hit_source || "-"}`;
      head.appendChild(t); head.appendChild(tag); card.appendChild(head);
      const meta = document.createElement("div"); meta.className = "diag-meta";
      const kw = (Array.isArray(it.matched_keywords) && it.matched_keywords.length) ? `命中词：${it.matched_keywords.join("、")} ｜ ` : "";
      meta.textContent = `${kw}范围：${it.scope_summary || "全局"} ｜ ID：${it.id || "-"}`; card.appendChild(meta);
      if (Array.isArray(it.warnings) && it.warnings.length) { const w = document.createElement("div"); w.className = "preview-warnings"; w.textContent = it.warnings.join("；"); card.appendChild(w); }
      box.appendChild(card);
    });
  }

  const missed = Array.isArray(diag.not_injected) ? diag.not_injected : [];
  const stageLabels = { disabled: "已禁用", scope: "范围不符", unverified_global: "历史全局已隔离", cooldown: "冷却中", keyword: "未命中/次级词不符", probability: "概率未过", budget: "超字数预算", max_entries: "超条数上限", duplicate_in_sys: "系统已含", error: "条目异常" };
  const notable = missed.filter(it => isPlainObj(it) && (it.stage !== "keyword" || (Array.isArray(it.matched_keywords) && it.matched_keywords.length) || (Array.isArray(it.warnings) && it.warnings.length)));
  if (notable.length) {
    const h2 = document.createElement("div"); h2.className = "diag-section-title"; h2.textContent = `未注入原因明细（重点 ${notable.length} 条 / 其余未命中 ${Math.max(0, missed.length - notable.length)} 条）`; box.appendChild(h2);
    notable.slice(0, 20).forEach(it => {
      const card = document.createElement("div"); card.className = "diag-card missed";
      const head = document.createElement("div"); head.className = "list-head";
      const t = document.createElement("span"); t.textContent = `${it.name || "-"} (P:${it.priority ?? 50})`;
      const tag = document.createElement("span"); tag.className = it.stage === "error" ? "tag skip" : "tag draft"; tag.textContent = stageLabels[it.stage] || String(it.stage || "未注入");
      head.appendChild(t); head.appendChild(tag); card.appendChild(head);
      const meta = document.createElement("div"); meta.className = "diag-meta";
      const kw = (Array.isArray(it.matched_keywords) && it.matched_keywords.length) ? `命中词：${it.matched_keywords.join("、")} ｜ ` : "";
      meta.textContent = `${kw}原因：${it.reason || "-"} ｜ 范围：${it.scope_summary || "全局"}`; card.appendChild(meta);
      if (Array.isArray(it.warnings) && it.warnings.length) { const w = document.createElement("div"); w.className = "preview-warnings"; w.textContent = it.warnings.join("；"); card.appendChild(w); }
      box.appendChild(card);
    });
  }
}

async function runSandboxTest() {
  const text = (document.getElementById("testText")?.value || "").trim();
  if (!text) return showToast("请输入测试文本。", "err");
  try {
    const res = await apiCall("POST", "action/test_match", {
      text,
      history_text: (document.getElementById("testHistoryText")?.value || "").trim(),
      user_id: (document.getElementById("testUserId")?.value || "").trim(),
      group_id: (document.getElementById("testGroupId")?.value || "").trim(),
      session_id: (document.getElementById("testSessionId")?.value || "").trim(),
      is_group: Boolean(document.getElementById("testIsGroup")?.checked)
    });
    const diag = extractPayload(res);
    if (isPlainObj(diag)) renderSandboxDiagnostic(diag);
    const box = document.getElementById("testResult");
    if (box) box.textContent = res.result || (diag && diag.text_report) || "（无输出）";
  } catch (err) { showToast(err.message || String(err), "err"); }
}

let studioModelsRequest;
function renderStudioModelOptions(control, selected) {
  const fill = models => {
    const options = [new Option("跟随默认模型", ""), ...models.map(id => new Option(id, id))];
    if (selected && !models.includes(selected)) options.push(new Option(`${selected}（未列出）`, selected));
    control.replaceChildren(...options);
    control.value = selected;
  };
  fill([]);
  control.disabled = true;
  if (!hostConnected) return;
  const load = () => {
    studioModelsRequest ||= apiCall("GET", "studio/models").then(response => {
      const models = (extractPayload(response) || response).models;
      if (!Array.isArray(models)) throw new Error("宿主返回的模型列表格式异常。");
      return models;
    })
      .finally(() => { studioModelsRequest = null; });
    studioModelsRequest.then(models => {
      fill(models);
      control.disabled = false;
      control.title = "";
    }).catch(err => {
      control.disabled = false;
      control.title = `模型列表读取失败（Provider ID：${selected || "跟随默认"}）：${err.message || err}`;
      if (control.isConnected && control.closest(".panel.active")) showToast(control.title, "err");
    });
  };
  load();
}

let overviewCompanionLinked = false;

function updateOverviewCompanionBanner() {
  const banner = document.getElementById("overviewCompanionBanner");
  if (banner) banner.hidden = !overviewCompanionLinked;
}

function renderConfigPanel() {
  const container = document.getElementById("configContainer");
  if (!container) return;
  const expanded = new Map([...container.querySelectorAll("details[id]")].map(panel => [panel.id, panel.open]));
  container.innerHTML = "";
  const entries = Object.entries(configSchema || {});
  if (!entries.length) { setBoxMessage(container, "hint", "离线模式下无法读取宿主配置表，请在 AstrBot 侧边栏打开。"); return; }

  entries.forEach(([secKey, secDef]) => {
    if (!isPlainObj(secDef) || !isPlainObj(secDef.items)) return;
    const card = document.createElement("details");
    card.className = "card config-fold";
    card.id = `config-section-${secKey}`;
    card.open = expanded.get(card.id) ?? secKey === "general";
    const heading = document.createElement("summary");
    heading.textContent = secKey === "companion_bridge" ? "陪伴同步与插件桥接" : (secDef.description || secKey);
    card.appendChild(heading);
    if (secKey === "general") {
      const banner = appendTimelineText(card, "p", "overview-companion-banner",
        "已开启陪伴插件联动 · 核心用户与基础关系以陪伴插件为主");
      banner.id = "overviewCompanionBanner";
      banner.hidden = !overviewCompanionLinked;
    }
    if (secDef.hint) { const sh = document.createElement("div"); sh.className = "hint"; sh.textContent = secDef.hint; card.appendChild(sh); }

    const swGrid = document.createElement("div"); swGrid.className = "cfg-switch-grid"; swGrid.style.marginTop = "10px";
    const fieldGrid = document.createElement("div"); fieldGrid.className = "cfg-fields-grid";
    const curSec = isPlainObj(pluginConfig[secKey]) ? pluginConfig[secKey] : {};
    if (secKey === "companion_bridge") {
      appendTimelineText(card, "p", "hint", "世界提供四类背景，工坊只读展示陪伴生成的完整日程。");
      const status = appendTimelineText(card, "div", "hint", "正在读取联通状态…");
      status.id = "integrationStatusList";
      status.setAttribute("role", "status");
    }

    Object.entries(secDef.items).forEach(([itemKey, itemDef]) => {
      if (!isPlainObj(itemDef)) return;
      const val = curSec[itemKey] !== undefined ? curSec[itemKey] : itemDef.default;
      const t = itemDef.type || "string";
      const onCh = () => markConfigFieldDirty(secKey, itemKey);

      if (t === "bool") {
        const swCard = document.createElement("div"); swCard.className = "cfg-switch-card";
        const lbl = document.createElement("label"); lbl.className = "lw-switch";
        const ctrl = document.createElement("input"); ctrl.type = "checkbox"; ctrl.checked = safeBool(val, Boolean(itemDef.default));
        ctrl.setAttribute("data-cfg-sec", secKey); ctrl.setAttribute("data-cfg-key", itemKey); ctrl.setAttribute("data-cfg-type", t);
        ctrl.addEventListener("change", onCh);
        const sp = document.createElement("span"); sp.textContent = itemDef.description || itemKey;
        lbl.appendChild(ctrl); lbl.appendChild(sp); swCard.appendChild(lbl);
        if (itemDef.hint) { const ih = document.createElement("div"); ih.className = "hint"; ih.textContent = itemDef.hint; swCard.appendChild(ih); }
        if (secKey === "companion_bridge" && itemKey === "sync_companion_today") card.appendChild(swCard);
        else swGrid.appendChild(swCard);
        return;
      }

      const wrap = document.createElement("div");
      const lbl = document.createElement("label"); lbl.textContent = itemDef.description || itemKey;
      let ctrl;
      if (itemDef.description === "世界工坊 AI 润色/向导专用模型") {
        ctrl = document.createElement("select");
        lbl.append(ctrl);
        wrap.append(lbl);
        renderStudioModelOptions(ctrl, String(val || ""));
      } else if (Array.isArray(itemDef.options) && itemDef.options.length) {
        wrap.appendChild(lbl); ctrl = document.createElement("select");
        itemDef.options.forEach(ov => { const o = document.createElement("option"); o.value = ov; o.textContent = ov; ctrl.appendChild(o); });
        ctrl.value = String(val ?? itemDef.default ?? ""); wrap.appendChild(ctrl);
      } else if (t === "list") {
        wrap.style.gridColumn = "1 / -1"; wrap.appendChild(lbl);
        ctrl = document.createElement("textarea"); ctrl.value = Array.isArray(val) ? val.join("\n") : ""; wrap.appendChild(ctrl);
      } else if (t === "int" || t === "float") {
        wrap.appendChild(lbl); ctrl = document.createElement("input"); ctrl.type = "number";
        ctrl.step = t === "float" ? "0.05" : "1"; ctrl.value = val !== undefined && val !== null ? String(val) : "";
        if (secKey === "travel_and_ecology" && itemKey === "daily_schedule_count") {
          ctrl.min = "6"; ctrl.max = "16";
        }
        wrap.appendChild(ctrl);
      } else {
        wrap.appendChild(lbl); ctrl = document.createElement("input"); ctrl.type = "text"; ctrl.value = String(val ?? ""); wrap.appendChild(ctrl);
      }
      ctrl.setAttribute("data-cfg-sec", secKey); ctrl.setAttribute("data-cfg-key", itemKey); ctrl.setAttribute("data-cfg-type", t);
      ctrl.addEventListener("input", onCh); ctrl.addEventListener("change", onCh);
      if (itemDef.hint) { const ih = document.createElement("div"); ih.className = "hint"; ih.textContent = itemDef.hint; wrap.appendChild(ih); }
      fieldGrid.appendChild(wrap);
    });

    if (secKey === "companion_bridge") {
      const advanced = document.createElement("details");
      appendTimelineText(advanced, "summary", "", "高级桥接设置与每日刷新");
      advanced.append(swGrid, fieldGrid);
      card.appendChild(advanced);
    } else {
      if (swGrid.childElementCount > 0) card.appendChild(swGrid);
      if (fieldGrid.childElementCount > 0) card.appendChild(fieldGrid);
    }
    container.appendChild(card);
  });
  renderIntegrationStatus(integrationStatus, currentOverviewClock().expired);
}

function openConfigSection(section) {
  const panel = document.getElementById(section === "config-diagnostics" ? section : `config-section-${section}`);
  if (!panel) return;
  panel.open = true;
  panel.scrollIntoView({ block: "start", behavior: "smooth" });
  panel.querySelector("summary")?.focus({ preventScroll: true });
}

function resetEmpty(skipConfirm = false) {
  if (!skipConfirm && !confirm("确定要清空当前全部编辑内容，重新建一份空白世界包吗？")) return;
  clearAllFormDirtyFlags(); cancelLayoutPreview(true); cancelCityRelayoutPreview(true); closeCityDetailCard(); exitCityInteriorView(true);
  resetLinkModeState(); resetMapEditLock();
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.resetModes === "function") window.LivingWorldTerrain.resetModes();
  switchSidebarState("world");
  pack = createEmptyPack(); nodePos = Object.create(null);
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.resetOnPackSwitch === "function") window.LivingWorldFloorEditor.resetOnPackSwitch();
  clearCitySelection(true); clearZoneForm(true); clearEventForm(true); clearFestForm(); clearRosterSelection(true); clearMutexForm(); clearCharDictSelection(true); clearLoreSelection(true);
  if (!skipConfirm) markPackDirty(); else clearPackDirty();
  renderAll(); renderOverview(); validateWorld();
}

function loadDemoModern(skipConfirm = false) {
  if (!skipConfirm && !confirm("确定要载入「现代都市日常」示例包并覆盖当前画布内容吗？")) return;
  clearAllFormDirtyFlags(); cancelLayoutPreview(true); cancelCityRelayoutPreview(true); closeCityDetailCard(); exitCityInteriorView(true);
  resetLinkModeState(); resetMapEditLock();
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.resetModes === "function") window.LivingWorldTerrain.resetModes();
  switchSidebarState("world");
  pack = deepNormalizePack({
    pack_meta: {
      name: "现代都市 · 晴窗日常", version: "1.1.0", author: "给TA的世界",
      desc: "气候宜人、烟火气十足的现代滨海都市圈，日常可逛老街书店、湿地公园，也可乘渡轮或汽车出行。",
      travel_mode: "local_daily", travel_subject: "character_solo", base_name: "晴窗公寓",
      character_name: "", world_template: "modern", world_style: "modern", away_verb: "外出",
      carrier_type: "apartment", away_tracking_policy: "by_character"
    },
    world_config: {
      ...window.LivingWorldWizardPresets.starterResidence(),
      cities: [
        {
          name: "市中心商业街", region: "市区", climate: "temperate", desc: "繁华温和的城市核心街区，书店与咖啡馆林立。",
          landmarks: ["街角老书店", "精品咖啡馆"], foods: ["芝士贝果", "蛋包饭"], stay_days: [1, 1], pos: { x: 860, y: 640 },
          city_terrains: [
            { id: "ct_demo_r1", name: "商业主街", kind: "road", shape: "polyline", points: [[40, 220], [680, 220]], width: 22, unbuildable: true },
            { id: "ct_demo_r2", name: "书店巷", kind: "road", shape: "polyline", points: [[260, 40], [260, 440]], width: 18, unbuildable: true }
          ],
          buildings: [
            { id: "b_demo_1", name: "街角老书店", type: "书店场馆", desc: "木质书架散发淡淡纸香", w: 3, h: 2, layout: { x: 3, y: 3, w: 3, h: 2 } },
            { id: "b_demo_amb1", name: "临街街屋", type: "临街住宅", desc: "普通街坊住宅", is_ambient: true, w: 2, h: 2, layout: { x: 7, y: 3, w: 2, h: 2 } }
          ]
        },
        {
          name: "城郊湿地公园", region: "近郊", climate: "temperate", desc: "开阔宁静的湖畔生态公园，适合散步放空。",
          landmarks: ["湖畔栈道", "观景小亭"], foods: ["三明治", "鲜榨果茶"], stay_days: [1, 1], pos: { x: 1460, y: 540 },
          city_terrains: [
            { id: "ct_demo_r3", name: "林荫步道", kind: "road", shape: "polyline", points: [[40, 220], [680, 220]], width: 18, unbuildable: true }
          ]
        }
      ],
      routes: [{ from: "市中心商业街", to: "城郊湿地公园", days: [1, 1], one_way: false, route_type: "land" }],
      world_terrains: [
        { id: "tr_d_mtn", name: "翠微山", kind: "mountain", shape: "polygon", points: [[560, 260], [760, 210], [920, 280], [640, 380]], width: 20, unbuildable: true },
        { id: "tr_d_riv", name: "清溪河", kind: "river", shape: "polyline", points: [[760, 340], [1080, 500], [1420, 680], [1820, 820]], width: 16, unbuildable: true },
        { id: "tr_d_lake", name: "青岚湖", kind: "lake", shape: "polygon", points: [[1760, 720], [1980, 700], [2060, 860], [1840, 920]], width: 18, unbuildable: true }
      ],
      status_slots: [
        { id: "budget", name: "生活预算", unit: "元", value: 85, max: 100, daily_cost: 6, dock_refill: 25, low_threshold: 20, enabled: true },
        { id: "supply", name: "日常补给", unit: "%", value: 90, max: 100, daily_cost: 8, dock_refill: 35, low_threshold: 25, enabled: true }
      ],
      event_seeds: [{ name: "纯坐会儿", weight: 3, desc: "没啥正事，找个舒服的地方坐十分钟喝口温水" }],
      weathers: ["晴朗微风|clear", "多云舒爽|clear", "傍晚晚霞|clear"], base_meals: ["番茄滑蛋盖饭", "葱油拌面配煎蛋", "菌菇鸡丝粥"],
      festivals: { "01-01": { name: "新年聚餐", foods: ["手工水饺"] } },
      carry_items: ["水果润喉糖", "随身小笔记"], roster: [{ name: "邻居林姐", group: "熟人", tags: ["caring"], weight: 2, track_away: false, transport_preferences: ["walk"] }],
      mutex_rules: [], forbidden_characters: [], backup_wardrobe: ["浅米色针织开衫配半身裙"]
    },
    lore_entries: [], characters_dict: [],
    persona_splits: { group_chat: "群聊温和接话，不泄露私聊内容。", private_primary_late_night: "深夜私聊语气更柔软。", private_general: "" },
    flavor_eggs: ["刚才泡了杯热茶放桌角"]
  });
  syncNodePosFromPack();
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.resetOnPackSwitch === "function") window.LivingWorldFloorEditor.resetOnPackSwitch();
  clearCitySelection(true); clearZoneForm(true); clearEventForm(true); clearFestForm(); clearRosterSelection(true); clearMutexForm(); clearCharDictSelection(true); clearLoreSelection(true);
  if (!skipConfirm) markPackDirty(); else clearPackDirty();
  renderAll(); fitAllCitiesInView(); renderOverview(); validateWorld();
}

document.addEventListener("click", event => {
  document.querySelectorAll(".studio-more[open]").forEach(menu => {
    if (!menu.contains(event.target)) menu.open = false;
  });
}, true);

document.addEventListener("keydown", event => {
  if (event.code !== "Escape" || event.defaultPrevented) return;
  const menu = event.target.closest?.(".studio-more[open]");
  if (!menu) return;
  menu.open = false;
  menu.querySelector("summary").focus();
  event.preventDefault();
});

document.addEventListener("toggle", event => {
  const menu = event.target;
  if (!menu.matches?.(".studio-more[open]")) return;
  const panel = menu.querySelector(".studio-more-panel");
  const rect = menu.getBoundingClientRect();
  const left = Math.max(8, Math.min(rect.right - panel.offsetWidth, document.documentElement.clientWidth - panel.offsetWidth - 8));
  const below = window.innerHeight - rect.bottom - 8;
  const above = rect.top - 8;
  const flip = below < 180 && above > below;
  panel.style.setProperty("--more-left", `${left - rect.left}px`);
  panel.style.setProperty("--more-height", `${Math.max(40, flip ? above : below)}px`);
  panel.classList.toggle("studio-more-above", flip);
}, true);

window.addEventListener("resize", () => {
  document.querySelectorAll(".studio-more[open]").forEach(menu => { menu.open = false; });
});

function switchTab(idx) {
  const dictionary = idx === 4;
  for (const [id, home, away] of [
    ["overviewMemberDesk", "overviewMemberHome", "dictionaryMemberHome"],
    ["overviewMemberDialog", "overviewDialogHome", "dictionaryDialogHome"],
    ["hudMoodBars", "overviewMoodHome", "dictionaryMoodHome"]
  ]) {
    const item = document.getElementById(id);
    const target = document.getElementById(dictionary ? away : home);
    if (item && target && item.previousElementSibling !== target) target.after(item);
  }
  document.querySelectorAll(".studio-more[open]").forEach(menu => { menu.open = false; });
  document.querySelectorAll(".tab").forEach((el, i) => el.classList.toggle("active", i === idx));
  document.querySelectorAll(".panel").forEach((el, i) => el.classList.toggle("active", i === idx));
  if (dictionary) window.scrollTo({ top: 0, behavior: "instant" });
  if (idx === 0) renderOverviewTimeline();
  if (idx === 2 && window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.openBaseEditor === "function") {
    window.LivingWorldFloorEditor.openBaseEditor();
  } else if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refresh === "function") {
    window.LivingWorldFloorEditor.refresh();
  }
  if (idx === 1) requestAnimationFrame(() => { renderMap(); if (activeInteriorCityName) renderCityInteriorMap(true); });
  else window.LivingWorldStudioSpatial?.stop();
}

function syncMeta() {
  pack.pack_meta.name = document.getElementById("packName")?.value || "";
  pack.pack_meta.version = document.getElementById("packVersion")?.value || "1.0.0";
  pack.pack_meta.author = document.getElementById("packAuthor")?.value || "";
  pack.pack_meta.travel_mode = document.getElementById("packTravelMode")?.value || "cruise";
  pack.pack_meta.travel_subject = document.getElementById("packTravelSubject")?.value === "character_solo" ? "character_solo" : "mobile_base";
  pack.pack_meta.base_name = (document.getElementById("packBaseName")?.value || "").trim();
  pack.pack_meta.character_name = (document.getElementById("packCharacterName")?.value || "").trim();
  if (window.LivingWorldStudioMapEngine && typeof window.LivingWorldStudioMapEngine.syncFromPack === "function") {
    window.LivingWorldStudioMapEngine.syncFromPack();
  }
  const hcEl = document.getElementById("packHomeCity");
  if (hcEl) pack.pack_meta.home_city = hcEl.value.trim();
  const calEl = document.getElementById("packCalendarMode");
  if (calEl) pack.pack_meta.calendar_mode = calEl.value === "era" ? "era" : "real";
  const eraEl = document.getElementById("packEraLabel");
  if (eraEl) pack.pack_meta.era_label = eraEl.value.trim();
  const emEl = document.getElementById("packEraMonth"), edEl = document.getElementById("packEraDay");
  if (emEl && emEl.value) pack.pack_meta.era_month = safeInt(emEl.value, 10, 1, 12);
  if (edEl && edEl.value) pack.pack_meta.era_day = safeInt(edEl.value, 1, 1, 30);
  const tzmEl = document.getElementById("packTimezoneMode"), tzoEl = document.getElementById("packTimezoneOffset");
  if (tzmEl) pack.pack_meta.timezone_mode = ["sync", "fixed", "offset"].includes(tzmEl.value) ? tzmEl.value : "sync";
  if (tzoEl && tzoEl.value !== "") pack.pack_meta.timezone_offset_hours = safeNum(tzoEl.value, 8, -12, 14);
  const tnEl = document.getElementById("packDefaultTimeNotation");
  if (tnEl) pack.pack_meta.default_time_notation = tnEl.value === "traditional" ? "traditional" : "numeric";
  const descEl = document.getElementById("packDesc");
  if (descEl) pack.pack_meta.desc = descEl.value.trim();
  const wsEl = document.getElementById("packWorldStyle");
  if (wsEl) pack.pack_meta.world_style = wsEl.value || "modern";
  const avEl = document.getElementById("packAwayVerb");
  if (avEl) pack.pack_meta.away_verb = avEl.value.trim() || "外出";
  const polEl = document.getElementById("awayTrackingPolicy");
  if (polEl) pack.pack_meta.away_tracking_policy = polEl.value;
  const tagsEl = document.getElementById("packCharacterTags");
  if (tagsEl) pack.pack_meta.character_tags = [...new Set(safeStrArr(tagsEl.value))];
  const bgEl = document.getElementById("packWorldMapImageRef");
  if (bgEl) { const v = bgEl.value.trim(); if (v) pack.pack_meta.world_map_image_ref = v; else delete pack.pack_meta.world_map_image_ref; }
  const mwEl = document.getElementById("packMapWidth"), mhEl = document.getElementById("packMapHeight");
  if (mwEl) { const rawW = mwEl.value.trim(); if (rawW) { pack.pack_meta.map_width = safeInt(rawW, DEFAULT_MAP_WORLD_W, MIN_MAP_WORLD_W, MAX_MAP_WORLD_W); mwEl.value = pack.pack_meta.map_width; } else delete pack.pack_meta.map_width; }
  if (mhEl) { const rawH = mhEl.value.trim(); if (rawH) { pack.pack_meta.map_height = safeInt(rawH, DEFAULT_MAP_WORLD_H, MIN_MAP_WORLD_H, MAX_MAP_WORLD_H); mhEl.value = pack.pack_meta.map_height; } else delete pack.pack_meta.map_height; }
  markPackDirty(); cachedTerritoryResult = null; renderWorldviewSidebarInfo(); renderMap(); validateWorld();
  if (!hostConnected) renderOverview();
}

function syncLineList(key, val) { pack.world_config[key] = val.split(/\r?\n/).map(s => s.trim()).filter(Boolean); markPackDirty(); }
function syncRootLines(key, val) { pack[key] = val.split(/\r?\n/).map(s => s.trim()).filter(Boolean); markPackDirty(); }
function syncSplit(key, val) { pack.persona_splits[key] = val; markPackDirty(); }
function syncForbidden(val) { pack.world_config.forbidden_characters = val.split(/[,，]/).map(s => s.trim()).filter(Boolean); markPackDirty(); }

function syncOverviewTone(field, value) {
  syncSplit(field, value);
  for (const id of overviewToneFields[field]) {
    const input = document.getElementById(id);
    if (input && input.value !== value) input.value = value;
  }
}

// 将原节点移入舞台，保留表单值、ID 和已注册的事件。
function showStudioDrawer(stage, panels, title, onClose) {
  if (!stage || !panels[0]) return;
  let drawer = stage.querySelector(":scope > .studio-edit-drawer");
  if (!drawer) {
    drawer = document.createElement("aside");
    drawer.className = "studio-edit-drawer";
    drawer.inert = true;
    drawer.innerHTML = '<div class="studio-edit-head"><strong></strong><button type="button" aria-label="关闭编辑抽屉">×</button></div><div class="studio-edit-body"></div>';
    drawer.querySelector("button").onclick = () => drawer.closeEditor();
    stage.append(drawer);
  }
  const body = drawer.lastElementChild;
  if (panels.length !== body.children.length || panels.some((panel, i) => panel !== body.children[i])) {
    drawer.restorePanels?.();
    const slots = panels.map(panel => {
      const slot = document.createComment("编辑面板原位");
      panel.before(slot);
      body.append(panel);
      return slot;
    });
    drawer.restorePanels = () => slots.forEach((slot, i) => {
      if (slot.parentNode) slot.replaceWith(panels[i]);
      else panels[i].remove();
    });
    body.scrollTop = 0;
  }
  drawer.closeEditor = () => {
    drawer.classList.remove("is-open");
    drawer.inert = true;
    onClose?.();
  };
  drawer.firstElementChild.firstElementChild.textContent = title;
  drawer.inert = false;
  drawer.classList.add("is-open");
}

document.addEventListener("keydown", event => {
  if (event.code !== "Escape" || event.defaultPrevented) return;
  const drawers = [...document.querySelectorAll(".studio-edit-drawer.is-open")];
  const drawer = drawers.reverse().find(node => node.getClientRects().length);
  if (drawer) { event.preventDefault(); drawer.closeEditor(); }
});

function switchSidebarState(stateName) {
  if (stateName !== "world" && worldSidebarCollapsed) toggleWorldSidebarCollapsed();
  const stWorld = document.getElementById("sidebarStateWorld");
  const stCity = document.getElementById("sidebarStateCity");
  const stRoute = document.getElementById("sidebarStateRoute");
  const stFeature = document.getElementById("sidebarStateFeature");
  const stNation = document.getElementById("sidebarStateNation");
  if (stWorld) stWorld.style.display = "flex";
  if (stCity) stCity.style.display = stateName === "city" ? "flex" : "none";
  if (stRoute) stRoute.style.display = stateName === "route" ? "flex" : "none";
  if (stFeature) stFeature.style.display = stateName === "feature" ? "flex" : "none";
  if (stNation) stNation.style.display = stateName === "nation" ? "flex" : "none";
  if (stateName !== "city" && mobileOrbitPickMode) {
    mobileOrbitPickMode = false;
    syncMobileOrbitUi();
  }
  if (stateName !== "nation" && highlightedNationId) {
    highlightedNationId = null;
  }
  if (stateName === "world") {
    selectedCity = null; selectedRouteKey = null;
    clearCityFormInputs(); updateEnterCityBtnState(); renderWorldviewSidebarInfo(); renderMap();
  }
  if (stateName === "feature") {
    renderFeatureOverview();
  }
  const stage = document.querySelector(".world-map-stage");
  const panels = { city: stCity, route: stRoute, feature: stFeature, nation: stNation };
  if (panels[stateName]) {
    closeCityDetailCard();
    showStudioDrawer(stage, [panels[stateName]], stateName === "nation" ? "国家 / 势力管理" : "地图对象编辑", () => {
      if (stateName === "nation" && highlightedNationId) {
        highlightedNationId = null;
        renderMap();
      }
    });
  } else stage?.querySelector(":scope > .studio-edit-drawer.is-open")?.closeEditor();
}

function renderFeatureOverview() {
  const nameEl = document.getElementById("featureWorldName");
  const subjEl = document.getElementById("featureWorldSubject");
  const descEl = document.getElementById("featureWorldDesc");
  const meta = pack?.pack_meta || {};
  if (nameEl) nameEl.textContent = meta.name || "未命名世界";
  if (subjEl) {
    const subj = meta.travel_subject === "character_solo" ? "固定住所" : "移动住所";
    const base = meta.base_name ? `${meta.base_name} · ` : "";
    const initCity = meta.initial_position?.city ? ` · 初始：${meta.initial_position.city}` : "";
    subjEl.textContent = `${base}${subj}${initCity}`;
  }
  if (descEl) descEl.textContent = String(meta.desc || meta.description || "").trim() || "暂无世界背景介绍。";
}

const NATION_COLOR_PALETTE = [
  "#2563eb", "#059669", "#d97706", "#7c3aed",
  "#dc2626", "#0891b2", "#db2777", "#65a30d"
];

function syncNationsFromPack() {
  const cities = Array.isArray(pack?.world_config?.cities) ? pack.world_config.cities : [];
  if (!Array.isArray(pack?.world_config?.nations)) pack.world_config.nations = [];
  const nations = pack.world_config.nations;
  const byId = new Map();
  const byName = new Map();
  nations.forEach((n, idx) => {
    if (!n || typeof n !== "object") return;
    const nm = String(n.name || "").trim();
    if (!nm) return;
    const nid = String(n.id || `nation_${idx + 1}`).trim();
    n.id = nid;
    n.name = nm;
    if (!n.color) n.color = NATION_COLOR_PALETTE[idx % NATION_COLOR_PALETTE.length];
    byId.set(nid, n);
    byName.set(nm, n);
  });

  cities.forEach((c) => {
    if (!c || typeof c !== "object") return;
    const rawReg = String(c.region || "").trim();
    if (c.unassigned_nation || (!c.nation_id && (!rawReg || rawReg === "无归属" || rawReg === "独立领地"))) {
      c.nation_id = "";
      c.region = rawReg || "无归属";
      c.is_capital = false;
      return;
    }
    const reg = rawReg || "默认地区";
    let nat = (c.nation_id && byId.get(c.nation_id)) || byName.get(reg);
    if (!nat) {
      const nextIdx = nations.length;
      nat = {
        id: `nation_${nextIdx + 1}_${makeSimpleHashHex(reg).slice(0, 4)}`,
        name: reg,
        color: NATION_COLOR_PALETTE[nextIdx % NATION_COLOR_PALETTE.length],
        capital: c.name
      };
      nations.push(nat);
      byId.set(nat.id, nat);
      byName.set(nat.name, nat);
    }
    delete c.unassigned_nation;
    c.nation_id = nat.id;
    c.region = nat.name;
    if (c.is_capital) nat.capital = c.name;
  });

  // 确保每个国家都有有效的首都标记（优先固定城）
  nations.forEach((nat) => {
    const members = cities.filter(c => !c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name));
    if (!members.length) {
      nat.capital = "";
      return;
    }
    const fixed = members.filter(c => !c.is_mobile);
    const pool = fixed.length ? fixed : members;
    if (!nat.capital || !pool.some(c => c.name === nat.capital)) {
      const cap = pool.find(c => c.is_capital) || pool[0];
      nat.capital = cap.name;
    }
    members.forEach(c => { c.is_capital = (c.name === nat.capital); });
  });
  return nations;
}

function renderWorldviewSidebarInfo() {
  renderFeatureOverview();
  const meta = pack.pack_meta || {};
  const nameEl = document.getElementById("sbWorldName");
  const subjEl = document.getElementById("sbWorldSubject");
  const descEl = document.getElementById("sbWorldDesc");
  if (nameEl) nameEl.textContent = meta.name || "未命名世界";
  if (subjEl) {
    const subj = meta.travel_subject === "character_solo" ? "固定住所" : "移动住所";
    const base = meta.base_name ? `${meta.base_name} · ` : "";
    const initCity = meta.initial_position?.city ? ` · 初始：${meta.initial_position.city}` : "";
    subjEl.textContent = `${base}${subj}${initCity}`;
  }
  if (descEl) {
    descEl.textContent = String(meta.desc || meta.description || "").trim() || "暂无世界背景介绍，可在上方填写。";
  }
  const curMode = String(meta.initial_world_knowledge || "all");
  document.querySelectorAll("#sbGlobalKnowGroup .pill-opt").forEach(el => {
    el.classList.toggle("active", el.getAttribute("data-know") === curMode);
  });
  const nationsBox = document.getElementById("sbNationsList");
  const nationDl = document.getElementById("nationNamesDatalist");
  const nations = syncNationsFromPack();
  if (nationDl) {
    nationDl.innerHTML = "";
    nations.forEach((nat) => {
      const opt = document.createElement("option");
      opt.value = nat.name;
      nationDl.appendChild(opt);
    });
  }
  if (nationsBox) {
    nationsBox.innerHTML = "";
    if (!nations.length) {
      nationsBox.innerHTML = "<span class='hint'>暂无国家，点「+ 新建国家」或添加城市后即可管理疆域。</span>";
    } else {
      const allCities = pack.world_config.cities || [];
      nations.forEach((nat) => {
        const cnt = allCities.filter(c => !c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name)).length;
        const chip = document.createElement("span");
        chip.className = "detail-chip clickable";
        chip.innerHTML = `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${nat.color};margin-right:5px;"></span>${window.escapeHtml(nat.name)} <small class="hint">(${cnt})</small>`;
        chip.onclick = () => openNationEditor(nat.id);
        nationsBox.appendChild(chip);
      });
    }
  }
}

function openNationManager(createMode = false) {
  const nations = syncNationsFromPack();
  nationCreateOpen = Boolean(createMode) || !nations.length;
  nationDeleteConfirmOpen = false;
  if (!activeNationId || !nations.some(n => n.id === activeNationId)) {
    activeNationId = nations[0]?.id || null;
  }
  highlightedNationId = createMode ? null : activeNationId;
  switchSidebarState("nation");
  renderNationEditorCard();
  renderMap();
}

function openNationEditor(nationId) {
  const nations = syncNationsFromPack();
  const nat = nations.find(n => n.id === nationId) || nations[0];
  if (!nat) return openNationManager(true);
  activeNationId = nat.id;
  highlightedNationId = nat.id;
  nationCreateOpen = false;
  nationDeleteConfirmOpen = false;
  switchSidebarState("nation");
  renderNationEditorCard();
  renderMap();
}

function createNewNationFromSidebar() {
  openNationManager(true);
}

function renderNationEditorCard() {
  const body = document.getElementById("sidebarNationCardBody");
  if (!body) return;
  const nations = syncNationsFromPack();
  const cities = pack.world_config.cities || [];
  body.innerHTML = "";

  const topBar = document.createElement("div");
  topBar.className = "toolbar";
  topBar.style.marginBottom = "8px";
  const addToggleBtn = document.createElement("button");
  addToggleBtn.type = "button";
  addToggleBtn.className = nationCreateOpen ? "" : "primary";
  addToggleBtn.textContent = nationCreateOpen ? "收起新建表单" : "+ 新建国家 / 势力";
  addToggleBtn.onclick = () => { nationCreateOpen = !nationCreateOpen; renderNationEditorCard(); };
  const clearHiBtn = document.createElement("button");
  clearHiBtn.type = "button";
  clearHiBtn.textContent = highlightedNationId ? "取消地图高亮" : "高亮当前国家";
  clearHiBtn.disabled = !activeNationId;
  clearHiBtn.onclick = () => { highlightedNationId = highlightedNationId ? null : activeNationId; renderMap(); renderNationEditorCard(); };
  topBar.append(addToggleBtn, clearHiBtn);
  body.appendChild(topBar);

  if (nationCreateOpen) {
    const createBox = document.createElement("div");
    createBox.className = "nation-inline-form";
    const cTitle = document.createElement("strong");
    cTitle.textContent = "新建国家 / 势力";
    const cNameInp = document.createElement("input");
    cNameInp.placeholder = "输入国家 / 势力名称";
    cNameInp.value = `新势力 ${nations.length + 1}`;
    const cDescInp = document.createElement("input");
    cDescInp.placeholder = "简述（选填）";
    let newColor = NATION_COLOR_PALETTE[nations.length % NATION_COLOR_PALETTE.length];
    const cColRow = document.createElement("div");
    cColRow.className = "nation-color-row";
    const cPicker = document.createElement("input");
    cPicker.type = "color";
    cPicker.value = newColor;
    cPicker.style.cssText = "width:34px; height:26px; padding:1px;";
    NATION_COLOR_PALETTE.forEach(hex => {
      const sw = document.createElement("button");
      sw.type = "button";
      sw.className = `nation-color-swatch${newColor === hex ? " active" : ""}`;
      sw.style.background = hex;
      sw.onclick = () => {
        newColor = hex; cPicker.value = hex;
        cColRow.querySelectorAll(".nation-color-swatch").forEach(el => el.classList.remove("active"));
        sw.classList.add("active");
      };
      cColRow.appendChild(sw);
    });
    cPicker.oninput = () => { newColor = cPicker.value; };
    cColRow.appendChild(cPicker);
    const cErr = document.createElement("div");
    cErr.className = "hint";
    cErr.style.color = "var(--danger)";
    const cAct = document.createElement("div");
    cAct.className = "toolbar";
    const cConfirm = document.createElement("button");
    cConfirm.type = "button";
    cConfirm.className = "primary";
    cConfirm.textContent = "创建国家";
    cConfirm.onclick = () => {
      const clean = cNameInp.value.trim();
      if (!clean) { cErr.textContent = "请输入国家名称。"; return; }
      if (clean === "无归属" || clean === "独立领地") { cErr.textContent = "该名称为系统保留词，请换一个国家名。"; return; }
      if (nations.some(n => n.name === clean)) { cErr.textContent = `国家「${clean}」已存在。`; return; }
      const nat = {
        id: `nation_${nations.length + 1}_${Date.now().toString(36).slice(-4)}`,
        name: clean, color: newColor, capital: "",
        ...(cDescInp.value.trim() ? { desc: cDescInp.value.trim().slice(0, 300) } : {})
      };
      nations.push(nat);
      activeNationId = nat.id; highlightedNationId = nat.id; nationCreateOpen = false;
      markPackDirty(); cachedTerritoryResult = null; renderAll(); renderNationEditorCard();
      showToast(`已创建国家「${clean}」，可在下方勾选归属城市。`, "ok");
    };
    const cCancel = document.createElement("button");
    cCancel.type = "button";
    cCancel.textContent = "取消";
    cCancel.onclick = () => { nationCreateOpen = false; renderNationEditorCard(); };
    cAct.append(cConfirm, cCancel);
    createBox.append(cTitle, cNameInp, cColRow, cDescInp, cErr, cAct);
    body.appendChild(createBox);
  }

  const listWrap = document.createElement("div");
  listWrap.className = "nation-list-stack";
  if (!nations.length) {
    listWrap.innerHTML = "<div class='hint'>暂无国家或势力，请点击上方「+ 新建国家 / 势力」。</div>";
    body.appendChild(listWrap);
    return;
  }
  nations.forEach((nItem) => {
    const cnt = cities.filter(c => !c.unassigned_nation && (c.nation_id === nItem.id || c.region === nItem.name)).length;
    const itemBtn = document.createElement("button");
    itemBtn.type = "button";
    itemBtn.className = `nation-list-item${nItem.id === activeNationId ? " active" : ""}`;
    itemBtn.innerHTML = `<span class="nation-list-item-left"><span class="nation-dot" style="background:${nItem.color || "#2563eb"}"></span><span>${window.escapeHtml(nItem.name)}</span></span><span class="hint">${cnt} 城</span>`;
    itemBtn.onclick = () => {
      activeNationId = nItem.id; highlightedNationId = nItem.id; nationDeleteConfirmOpen = false;
      renderNationEditorCard(); renderMap();
    };
    listWrap.appendChild(itemBtn);
  });
  body.appendChild(listWrap);

  const nat = nations.find(n => n.id === activeNationId) || nations[0];
  if (!nat) return;
  activeNationId = nat.id;
  _renderSelectedNationDetail(body, nat, nations, cities);
}

function _renderSelectedNationDetail(body, nat, nations, cities) {
  const editorBox = document.createElement("div");
  editorBox.className = "nation-subbox";

  const nameLbl = document.createElement("label");
  nameLbl.textContent = "国家名称（保存时同步更新旗下所有城市归属）";
  const nameInp = document.createElement("input");
  nameInp.value = nat.name;

  const descLbl = document.createElement("label");
  descLbl.textContent = "国家 / 势力简述（选填）";
  const descInp = document.createElement("input");
  descInp.placeholder = "例如：群山环抱的商业联盟";
  descInp.value = nat.desc || "";

  const colLbl = document.createElement("label");
  colLbl.textContent = "国旗主色（国界与高亮颜色）";
  const colRow = document.createElement("div");
  colRow.className = "nation-color-row";
  NATION_COLOR_PALETTE.forEach(hex => {
    const sw = document.createElement("button");
    sw.type = "button";
    sw.className = `nation-color-swatch${nat.color === hex ? " active" : ""}`;
    sw.style.background = hex;
    sw.onclick = () => {
      nat.color = hex;
      markPackDirty(); cachedTerritoryResult = null;
      renderMap(); renderWorldviewSidebarInfo(); renderNationEditorCard();
    };
    colRow.appendChild(sw);
  });
  const colPicker = document.createElement("input");
  colPicker.type = "color";
  colPicker.value = /^#[0-9a-fA-F]{6}$/.test(nat.color || "") ? nat.color : "#2563eb";
  colPicker.style.cssText = "width:34px; height:26px; padding:1px;";
  colPicker.oninput = () => {
    nat.color = colPicker.value;
    markPackDirty(); cachedTerritoryResult = null;
    renderMap(); renderWorldviewSidebarInfo();
  };
  colRow.appendChild(colPicker);

  const capLbl = document.createElement("label");
  capLbl.textContent = "指定首都";
  const capSel = document.createElement("select");
  const memberCities = cities.filter(c => !c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name));
  if (!memberCities.length) {
    const opt = document.createElement("option");
    opt.value = ""; opt.textContent = "（请先在下方勾选下属城市）";
    capSel.appendChild(opt);
  } else {
    memberCities.forEach(c => {
      const opt = document.createElement("option");
      opt.value = c.name; opt.textContent = `${c.name}${c.is_mobile ? " (移动城)" : ""}`;
      capSel.appendChild(opt);
    });
    capSel.value = memberCities.some(c => c.name === nat.capital) ? nat.capital : memberCities[0].name;
  }

  const assignLbl = document.createElement("label");
  assignLbl.textContent = `快速调整城市归属（当前共 ${memberCities.length} 座，勾选即刻重算 2D/3D 国界与水印）`;
  const assignBox = document.createElement("div");
  assignBox.className = "stat-box";
  assignBox.style.cssText = "max-height:190px; overflow-y:auto; display:flex; flex-direction:column; gap:5px; margin-top:4px;";
  if (!cities.length) {
    assignBox.innerHTML = "<span class='hint'>当前世界尚无城市节点。</span>";
  } else {
    cities.forEach(c => {
      const row = document.createElement("label");
      row.style.cssText = "display:flex; align-items:center; justify-content:space-between; margin:0; font-weight:500;";
      const left = document.createElement("span");
      const ownerText = c.unassigned_nation ? "无归属" : (c.region || "无归属");
      left.textContent = `${c.name}${c.is_mobile ? " 🛰️" : ""} (${ownerText})`;
      const chk = document.createElement("input");
      chk.type = "checkbox"; chk.style.width = "auto";
      chk.checked = !c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name);
      chk.onchange = () => {
        if (chk.checked) {
          delete c.unassigned_nation; c.nation_id = nat.id; c.region = nat.name;
        } else {
          c.nation_id = ""; c.region = "无归属"; c.is_capital = false; c.unassigned_nation = true;
        }
        markPackDirty(); cachedTerritoryResult = null;
        renderAll(); renderNationEditorCard();
      };
      row.append(left, chk);
      assignBox.appendChild(row);
    });
  }

  const actRow = document.createElement("div");
  actRow.className = "toolbar"; actRow.style.marginTop = "10px";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button"; saveBtn.className = "primary"; saveBtn.textContent = "保存重命名与设定";
  saveBtn.onclick = () => {
    const nextName = nameInp.value.trim();
    if (!nextName) return showToast("国家名称不能为空。", "err");
    if (nextName === "无归属" || nextName === "独立领地") return showToast("该名称为系统保留词，请换一个国家名。", "err");
    if (nations.some(n => n.id !== nat.id && n.name === nextName)) return showToast(`已存在同名国家「${nextName}」。`, "err");
    const oldName = nat.name;
    nat.name = nextName;
    if (descInp.value.trim()) nat.desc = descInp.value.trim().slice(0, 300); else delete nat.desc;
    nat.capital = capSel.value || nat.capital;
    cities.forEach(c => {
      if (!c.unassigned_nation && (c.nation_id === nat.id || c.region === oldName)) {
        c.nation_id = nat.id; c.region = nextName; c.is_capital = (c.name === nat.capital);
      }
    });
    if (selectedCity) {
      const selCityObj = cities.find(c => c.name === selectedCity);
      const regInp = document.getElementById("cityRegion");
      if (selCityObj && regInp) regInp.value = selCityObj.region || "";
    }
    markPackDirty(); cachedTerritoryResult = null; renderAll(); renderNationEditorCard();
    showToast(`已更新国家「${nextName}」并同步所有旗下城市。`, "ok");
  };

  const delBtn = document.createElement("button");
  delBtn.type = "button"; delBtn.className = "danger"; delBtn.textContent = "删除国家";
  delBtn.onclick = () => { nationDeleteConfirmOpen = !nationDeleteConfirmOpen; renderNationEditorCard(); };
  actRow.append(saveBtn, delBtn);

  editorBox.append(nameLbl, nameInp, descLbl, descInp, colLbl, colRow, capLbl, capSel, assignLbl, assignBox, actRow);
  if (nationDeleteConfirmOpen) _appendNationDeleteConfirm(editorBox, nat, nations, cities, memberCities);
  body.appendChild(editorBox);
}

function _appendNationDeleteConfirm(editorBox, nat, nations, cities, memberCities) {
  const others = nations.filter(n => n.id !== nat.id);
  const delBox = document.createElement("div");
  delBox.className = "lw-inline-confirm";
  const delTip = document.createElement("div");
  delTip.textContent = memberCities.length
    ? `确认删除「${nat.name}」？当前有 ${memberCities.length} 座城市归属该国，请选择处理方式：`
    : `确认删除空国家「${nat.name}」？`;
  delBox.appendChild(delTip);

  let transferSel = null;
  if (memberCities.length) {
    transferSel = document.createElement("select");
    others.forEach(o => {
      const opt = document.createElement("option");
      opt.value = o.id; opt.textContent = `全部转移至「${o.name}」`;
      transferSel.appendChild(opt);
    });
    const clearOpt = document.createElement("option");
    clearOpt.value = "__clear__"; clearOpt.textContent = "清空旗下城市归属（设为无归属）";
    transferSel.appendChild(clearOpt);
    delBox.appendChild(transferSel);
  }

  const delAct = document.createElement("div");
  delAct.className = "toolbar";
  const delOk = document.createElement("button");
  delOk.type = "button"; delOk.className = "danger"; delOk.textContent = "确认删除";
  delOk.onclick = () => {
    const targetId = transferSel ? transferSel.value : "__clear__";
    const targetNat = targetId !== "__clear__" ? others.find(o => o.id === targetId) : null;
    cities.forEach(c => {
      if (!c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name)) {
        if (targetNat) {
          delete c.unassigned_nation; c.nation_id = targetNat.id; c.region = targetNat.name; c.is_capital = false;
        } else {
          c.nation_id = ""; c.region = "无归属"; c.is_capital = false; c.unassigned_nation = true;
        }
      }
    });
    const idx = pack.world_config.nations.findIndex(n => n.id === nat.id);
    if (idx >= 0) pack.world_config.nations.splice(idx, 1);
    nationDeleteConfirmOpen = false;
    activeNationId = targetNat ? targetNat.id : (pack.world_config.nations[0]?.id || null);
    highlightedNationId = activeNationId;
    markPackDirty(); cachedTerritoryResult = null; renderAll(); renderNationEditorCard();
    showToast(`已删除国家「${nat.name}」${targetNat ? `，旗下城市已转移至「${targetNat.name}」` : ""}。`, "ok");
  };
  const delCancel = document.createElement("button");
  delCancel.type = "button"; delCancel.textContent = "取消";
  delCancel.onclick = () => { nationDeleteConfirmOpen = false; renderNationEditorCard(); };
  delAct.append(delOk, delCancel);
  delBox.appendChild(delAct);
  editorBox.appendChild(delBox);
}

function cycleWorldBorderMode() {
  const order = ["dashed", "tinted", "hidden"];
  const idx = order.indexOf(worldBorderMode);
  worldBorderMode = order[(idx + 1) % order.length];
  const labels = { dashed: "🗺️ 国界：虚线", tinted: "🗺️ 国界：政区填色", hidden: "🗺️ 国界：隐藏" };
  const btn = document.getElementById("btnBorderMode");
  if (btn) btn.textContent = labels[worldBorderMode];
  renderMap();
}

async function applyGlobalCityKnowledge(mode) {
  pack.pack_meta.initial_world_knowledge = mode;
  renderWorldviewSidebarInfo();
  if (!hostConnected) {
    worldState.city_knowledge = {};
    (pack.world_config.cities || []).forEach((c, idx) => {
      worldState.city_knowledge[c.name] = mode === "all" ? "visited" : (idx === 0 ? "visited" : (mode === "semi" && idx <= 2 ? "rumored" : "unknown"));
    });
    renderMap();
    return showToast("离线预览：已切换开局世界感知度。", "ok");
  }
  try {
    const res = await apiCall("POST", "action/set_city_knowledge", { global_mode: mode });
    const pl = extractPayload(res);
    if (pl) applyBootstrapPayload(pl, { applyLiveState: true });
    markPackDirty();
    showToast(res.message || "已更新世界感知度。", "ok");
  } catch (err) { showToast(err.message || String(err), "err"); }
}

async function onSelectedCityKnowledgeChange(nextStatus) {
  if (!selectedCity) return;
  const cObj = (pack.world_config.cities || []).find(c => c.name === selectedCity);
  if (cObj) { cObj.initial_knowledge = nextStatus; markPackDirty(); }
  if (!hostConnected) {
    if (!isPlainObj(worldState.city_knowledge)) worldState.city_knowledge = {};
    worldState.city_knowledge[selectedCity] = nextStatus;
    renderMap();
    return;
  }
  try {
    const res = await apiCall("POST", "action/set_city_knowledge", { city_name: selectedCity, status: nextStatus });
    const pl = extractPayload(res);
    if (pl) applyBootstrapPayload(pl, { applyLiveState: true });
    showToast(res.message || "已更新该城感知度。", "ok");
  } catch (err) { showToast(err.message || String(err), "err"); }
}

function toggleShowAllRoutes() {
  showAllMapRoutes = !showAllMapRoutes;
  const btn = document.getElementById("btnToggleAllRoutes");
  if (btn) btn.textContent = showAllMapRoutes ? "仅显活跃航线" : "显示全部航线";
  renderMap();
}

function toggleMapPerspective() {
  mapPerspectiveMode = mapPerspectiveMode === "role" ? "god" : "role";
  const btn = document.getElementById("btnToggleFogView");
  if (btn) {
    btn.textContent = mapPerspectiveMode === "role" ? "👁️ 角色感知视角" : "🛠️ 上帝编辑视角";
    btn.className = mapPerspectiveMode === "role" ? "primary" : "warn-btn";
  }
  renderMap();
}

function selectRouteDetails(from, to, oneWay) {
  selectedRouteKey = `${from}->${to}`;
  closeCityDetailCard(); switchSidebarState("route");
  const routeObj = (pack.world_config.routes || []).find(r => (r.from === from && r.to === to) || (!oneWay && r.from === to && r.to === from));
  const titleEl = document.getElementById("sbRouteTitle");
  const daysEl = document.getElementById("sbRouteDays");
  const dirEl = document.getElementById("sbRouteDirection");
  if (titleEl) titleEl.textContent = `${from} ${oneWay ? "➔" : "↔"} ${to}`;
  if (routeObj) {
    const d = safeRange(routeObj.days, 2, 4);
    if (daysEl) daysEl.textContent = `基准陆路（1.0×）${d[0]} ~ ${d[1]} 天`;
    if (dirEl) dirEl.textContent = routeObj.one_way ? `单向通行 (${routeObj.from} ➔ ${routeObj.to})` : "双向互通";
  }
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.renderRouteServiceEditor === "function") {
    window.LivingWorldTransportUI.renderRouteServiceEditor(from, to, oneWay);
  }
  renderMap();
  refreshRouteDiagPanel();
}

async function refreshRouteDiagPanel() {
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.refreshRouteDiagPanel === "function") {
    return window.LivingWorldTransportUI.refreshRouteDiagPanel();
  }
}

function getMapCityKnowledge(city, knowledgeMap = worldState.city_knowledge) {
  if (mapPerspectiveMode !== "role") return "visited";
  return String(hasOwnProp(knowledgeMap, city?.name) ? knowledgeMap[city.name] : city?.initial_knowledge || "visited");
}

function renderSelectedRouteTerrain() {
  const direction = document.getElementById("sbRouteDirection");
  if (!direction) return;
  let output = document.getElementById("sbRouteTerrainPreview");
  if (!output) {
    output = document.createElement("div");
    output.id = "sbRouteTerrainPreview";
    output.className = "hint";
    direction.after(output);
  }
  output.hidden = true;
  output.textContent = "";
  if (!selectedRouteKey) return;

  const cities = pack.world_config.cities || [];
  const route = (pack.world_config.routes || []).find(item =>
    selectedRouteKey === `${item.from}->${item.to}` || (!item.one_way && selectedRouteKey === `${item.to}->${item.from}`));
  const terrainModule = window.LivingWorldTerrain;
  if (!route || typeof terrainModule?.getRoutePreviewTerrainHints !== "function") return;
  if ([route.from, route.to].some(name => getMapCityKnowledge(cities.find(city => city.name === name)) === "unknown")) return;

  const from = getDisplayNodePos(route.from), to = getDisplayNodePos(route.to);
  if (!from || !to) return;
  const features = [...(pack.world_config.world_terrains || [])];
  const engine = window.LivingWorldStudioMapEngine;
  const model = engine?.isProceduralBaseActive?.() ? engine.getState()?.terrain : null;
  if (model) {
    const theme = engine.getVisualState()?.theme;
    const biome = theme === "cloud_sea" || theme === "deep_space" ? theme : "normal";
    const present = new Set(features.map(feature => feature?.id));
    const sampled = terrainModule.sampleWorldLandmarks?.(model, biome) || [];
    features.push(...sampled.filter(feature => !present.has(feature.id)));
  }
  const hints = terrainModule.getRoutePreviewTerrainHints(from, to, route.route_type, features);
  output.textContent = hints.length ? hints.join("；") : "沿途暂无可识别的地貌";
  output.hidden = false;
}

function closeRouteDetailSidebar() {
  selectedRouteKey = null;
  switchSidebarState("world");
  renderMap();
}
// ---------- views/world-studio/app.js [Part 2/3] 结束 ----------
// ---------- views/world-studio/app.js [Part 3/3] ----------
function computeRegionClusterLayout(cities) {
  const regionGroups = new Map();
  cities.forEach(c => {
    const reg = String(c.region || "默认地区").trim() || "默认地区";
    if (!regionGroups.has(reg)) regionGroups.set(reg, []);
    regionGroups.get(reg).push(c);
  });
  const baseDims = getMapWorldSize(), outerPadX = 115, outerPadY = 100, gapX = 95, gapY = 90;
  const subColsLimit = cities.length > 100 ? 6 : (cities.length > 60 ? 5 : 4);
  const blocks = [];
  let totalArea = 0;
  regionGroups.forEach((group, regName) => {
    const n = group.length, maxNameLen = Math.max(4, ...group.map(c => String(c.name || "").length));
    const colStepX = Math.max(160, Math.min(270, maxNameLen * 15 + 50)), rowStepY = 100;
    const subCols = n <= 2 ? n : Math.min(subColsLimit, Math.ceil(Math.sqrt(n * 1.4))), subRows = Math.max(1, Math.ceil(n / subCols));
    const boxW = Math.max(220, (subCols - 1) * colStepX + 170), boxH = Math.max(150, (subRows - 1) * rowStepY + 130);
    totalArea += (boxW + gapX) * (boxH + gapY);
    blocks.push({ regName, group, subCols, subRows, colStepX, rowStepY, boxW, boxH });
  });
  let targetRowW = Math.min(MAX_MAP_WORLD_W - outerPadX * 2, Math.max(baseDims.w - 200, Math.ceil(Math.sqrt(totalArea * 1.5))));
  let curX = outerPadX, curY = outerPadY, shelfH = 0, maxUsedX = baseDims.w, maxUsedY = baseDims.h;
  const positions = Object.create(null);

  blocks.forEach(blk => {
    if (curX > outerPadX && curX + blk.boxW + outerPadX > targetRowW + outerPadX) { curX = outerPadX; curY += shelfH + gapY; shelfH = 0; }
    const startX = curX + 85, startY = curY + 70;
    blk.group.forEach((c, idx) => {
      if (c.locked && hasOwnProp(nodePos, c.name)) {
        positions[c.name] = { x: nodePos[c.name].x, y: nodePos[c.name].y };
        return;
      }
      const sc = idx % blk.subCols, sr = Math.floor(idx / blk.subCols);
      const px = Math.round(startX + sc * blk.colStepX + ((blk.subRows > 1 && sr % 2 === 1) ? 16 : 0));
      const py = Math.round(startY + sr * blk.rowStepY);
      positions[c.name] = { x: px, y: py };
      maxUsedX = Math.max(maxUsedX, px + 140); maxUsedY = Math.max(maxUsedY, py + 120);
    });
    curX += blk.boxW + gapX; shelfH = Math.max(shelfH, blk.boxH);
  });

  let finalW = Math.min(MAX_MAP_WORLD_W, Math.max(baseDims.w, Math.ceil(maxUsedX / 200) * 200));
  let finalH = Math.min(MAX_MAP_WORLD_H, Math.max(baseDims.h, Math.ceil(maxUsedY / 100) * 100));
  if (maxUsedX > finalW || maxUsedY > finalH) {
    const scaleX = maxUsedX > finalW ? (finalW - outerPadX * 2) / Math.max(1, maxUsedX - outerPadX * 2) : 1;
    const scaleY = maxUsedY > finalH ? (finalH - outerPadY * 2) / Math.max(1, maxUsedY - outerPadY * 2) : 1;
    const scale = Math.min(scaleX, scaleY);
    const lockedNames = new Set(cities.filter(c => c.locked).map(c => c.name));
    Object.keys(positions).forEach(k => {
      if (lockedNames.has(k)) return;
      positions[k].x = Math.max(60, Math.min(finalW - 60, Math.round(outerPadX + (positions[k].x - outerPadX) * scale)));
      positions[k].y = Math.max(60, Math.min(finalH - 60, Math.round(outerPadY + (positions[k].y - outerPadY) * scale)));
    });
  }
  return { positions, width: finalW, height: finalH };
}

function isLegacyBottomCramped(cities) {
  if (layoutPreviewPos || cities.length < 10) return false;
  const dims = getMapWorldSize();
  let crampedCount = 0;
  cities.forEach(c => {
    const p = hasOwnProp(nodePos, c.name) ? nodePos[c.name] : normalizeCityPos(c.pos);
    if (p && p.y >= dims.h * 0.72 && p.x <= dims.w * 0.45) crampedCount += 1;
  });
  return crampedCount >= Math.max(6, Math.floor(cities.length * 0.35));
}

function ensureNodePositions() {
  const cities = pack.world_config.cities || [];
  if (!cities.length) return;
  let needAuto = false;
  cities.forEach(c => {
    if (!hasOwnProp(nodePos, c.name)) {
      const savedPos = normalizeCityPos(c.pos);
      if (savedPos) nodePos[c.name] = savedPos; else needAuto = true;
    }
  });
  if (needAuto) {
    const res = computeRegionClusterLayout(cities);
    cities.forEach(c => {
      if (!hasOwnProp(nodePos, c.name)) {
        const pos = hasOwnProp(res.positions, c.name) ? res.positions[c.name] : { x: 400, y: 300 };
        nodePos[c.name] = pos; c.pos = pos;
      }
    });
  }
}

function syncPreviewBanner() {
  const banner = document.getElementById("mapPreviewBanner"), info = document.getElementById("mapPreviewInfo");
  if (!banner) return;
  if (!layoutPreviewPos) { banner.style.display = "none"; return; }
  const sz = layoutPreviewSize || getMapWorldSize();
  if (info) info.textContent = `正在预览「按地区多行排布」（共 ${(pack.world_config.cities || []).length} 座城市，自动适配画布 ${sz.w}×${sz.h}，已锁定城市保持不动）。`;
  banner.style.display = "flex";
}

function startRegionRelayoutPreview() {
  const cities = pack.world_config.cities || [];
  if (!cities.length) return showToast("当前没有可排布的城市。", "err");
  if (!layoutPreviewPos) savedViewBoxBeforePreview = { ...mapViewBox };
  formEditSeq += 1;
  const res = computeRegionClusterLayout(cities);
  layoutPreviewPos = res.positions; layoutPreviewSize = { w: res.width, h: res.height };
  syncPreviewBanner(); fitAllCitiesInView(false);
  showToast("已生成排布预览（未改动草稿，满意请点「应用排布到草稿」）。", "info");
}

function applyLayoutPreview(silentToast = false) {
  if (!layoutPreviewPos) return;
  (pack.world_config.cities || []).forEach(c => {
    if (c.locked) return;
    const p = hasOwnProp(layoutPreviewPos, c.name) ? layoutPreviewPos[c.name] : null;
    if (p) { nodePos[c.name] = { x: p.x, y: p.y }; c.pos = { x: p.x, y: p.y }; }
  });
  if (layoutPreviewSize) {
    const curDims = getMapWorldSize();
    if (layoutPreviewSize.w > curDims.w || pack.pack_meta.map_width !== undefined) {
      pack.pack_meta.map_width = Math.max(layoutPreviewSize.w, curDims.w);
      const mwEl = document.getElementById("packMapWidth"); if (mwEl) mwEl.value = pack.pack_meta.map_width;
    }
    if (layoutPreviewSize.h > curDims.h || pack.pack_meta.map_height !== undefined) {
      pack.pack_meta.map_height = Math.max(layoutPreviewSize.h, curDims.h);
      const mhEl = document.getElementById("packMapHeight"); if (mhEl) mhEl.value = pack.pack_meta.map_height;
    }
  }
  layoutPreviewPos = null; layoutPreviewSize = null; savedViewBoxBeforePreview = null;
  cachedTerritoryResult = null;
  syncPreviewBanner(); markPackDirty(); renderMap(); fitAllCitiesInView(true); validateWorld();
  if (!silentToast) showToast("已将新排布应用到画布草稿；保存后生效！", "ok");
}

function cancelLayoutPreview(silent = false) {
  if (!layoutPreviewPos && !layoutPreviewSize) { syncPreviewBanner(); return; }
  formEditSeq += 1; layoutPreviewPos = null; layoutPreviewSize = null; syncPreviewBanner();
  if (savedViewBoxBeforePreview) { mapViewBox = { ...savedViewBoxBeforePreview }; savedViewBoxBeforePreview = null; }
  applyMapViewBox(false); renderMap(); validateWorld();
  if (!silent) showToast("已取消排布预览，恢复原有城市坐标。", "info");
}

function getMapViewPrefKey() {
  const nm = String((pack.pack_meta && pack.pack_meta.name) || "default").trim();
  return `lw_world_vb_${makeSimpleHashHex(nm)}`;
}
function saveWorldMapViewPref() {
  if (layoutPreviewPos) return;
  if (mapPrefSaveTimer) clearTimeout(mapPrefSaveTimer);
  mapPrefSaveTimer = setTimeout(() => {
    try { localStorage.setItem(getMapViewPrefKey(), JSON.stringify({ x: Math.round(mapViewBox.x), y: Math.round(mapViewBox.y), w: Math.round(mapViewBox.w), h: Math.round(mapViewBox.h) })); } catch (_) {}
  }, 180);
}
function restoreWorldMapViewPref() {
  try {
    const parsed = JSON.parse(localStorage.getItem(getMapViewPrefKey()) || "null");
    if (!isPlainObj(parsed)) return false;
    const x = Number(parsed.x), y = Number(parsed.y), w = Number(parsed.w), h = Number(parsed.h);
    if (![x, y, w, h].every(Number.isFinite) || w < 300 || h < 200) return false;
    mapViewBox = { x, y, w, h }; applyMapViewBox(false); renderMap(); return true;
  } catch (_) { return false; }
}

function syncWorldMapWorkspaceButtons() {
  const ws = document.getElementById("worldMapView"), expandBtn = document.getElementById("btnExpandWorldMap"), sideBtn = document.getElementById("btnToggleWorldSidebar");
  if (ws) { ws.classList.toggle("world-map-expanded", Boolean(worldMapExpanded)); ws.classList.toggle("world-sidebar-collapsed", Boolean(worldSidebarCollapsed)); }
  if (expandBtn) expandBtn.textContent = worldMapExpanded ? "退出放大" : "放大编辑";
  if (sideBtn) {
    sideBtn.textContent = worldSidebarCollapsed ? "展开下方属性" : "收起下方属性";
    sideBtn.setAttribute("aria-expanded", String(!worldSidebarCollapsed));
  }
}
function toggleWorldMapExpanded() {
  if (!worldMapExpanded) { savedWorldViewBoxBeforeExpand = { ...mapViewBox }; worldMapExpanded = true; worldSidebarCollapsed = true; }
  else { worldMapExpanded = false; worldSidebarCollapsed = false; if (savedWorldViewBoxBeforeExpand) { mapViewBox = { ...savedWorldViewBoxBeforeExpand }; applyMapViewBox(true); renderMap(); } }
  syncWorldMapWorkspaceButtons();
}
function toggleWorldSidebarCollapsed() { worldSidebarCollapsed = !worldSidebarCollapsed; syncWorldMapWorkspaceButtons(); }

function applyMapViewBox(persistPref = true) {
  const svg = document.getElementById("mapSvg");
  if (!svg) return;
  const dims = getActiveMapWorldSize();
  mapViewBox.w = Math.max(380, Math.min(dims.w, mapViewBox.w));
  mapViewBox.h = Math.max(240, Math.min(dims.h, mapViewBox.h));
  const marginX = mapViewBox.w * .3, marginY = mapViewBox.h * .3;
  mapViewBox.x = Math.max(-marginX, Math.min(dims.w + marginX - mapViewBox.w, mapViewBox.x));
  mapViewBox.y = Math.max(-marginY, Math.min(dims.h + marginY - mapViewBox.h, mapViewBox.y));
  const aspect = svg.clientWidth && svg.clientHeight ? svg.clientWidth / svg.clientHeight : mapViewBox.w / mapViewBox.h;
  const width = Math.max(mapViewBox.w, mapViewBox.h * aspect), height = Math.max(mapViewBox.h, mapViewBox.w / aspect);
  const viewport = { x: mapViewBox.x + (mapViewBox.w - width) / 2, y: mapViewBox.y + (mapViewBox.h - height) / 2, w: width, h: height };
  svg.setAttribute("viewBox", `${viewport.x} ${viewport.y} ${viewport.w} ${viewport.h}`);
  if (window.LivingWorldStudioMapEngine && typeof window.LivingWorldStudioMapEngine.setViewport === "function") {
    window.LivingWorldStudioMapEngine.setViewport(viewport);
  }
  const badge = document.getElementById("zoomLevelBadge"); if (badge) badge.textContent = `${Math.round((1600 / mapViewBox.w) * 100)}%`;
  const szBadge = document.getElementById("mapSizeBadge"); if (szBadge) szBadge.textContent = `${dims.w}×${dims.h}`;
  if (persistPref) saveWorldMapViewPref();
}
function zoomMapBy(factor, anchorSvgPt = null) {
  const dims = getActiveMapWorldSize(), oldW = mapViewBox.w, oldH = mapViewBox.h;
  const newW = Math.max(380, Math.min(dims.w, oldW / factor)), newH = Math.max(240, Math.min(dims.h, oldH / factor));
  const cx = anchorSvgPt ? anchorSvgPt.x : (mapViewBox.x + oldW / 2), cy = anchorSvgPt ? anchorSvgPt.y : (mapViewBox.y + oldH / 2);
  mapViewBox.w = newW; mapViewBox.h = newH; mapViewBox.x = cx - ((cx - mapViewBox.x) / oldW) * newW; mapViewBox.y = cy - ((cy - mapViewBox.y) / oldH) * newH;
  applyMapViewBox(true); renderMap();
}
function fitAllCitiesInView(persistPref = true) {
  ensureNodePositions();
  const cities = pack.world_config.cities || [];
  if (!cities.length) { mapViewBox = { x: 0, y: 0, w: 1600, h: 1000 }; applyMapViewBox(persistPref); return; }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  cities.forEach(c => { const p = getDisplayNodePos(c.name); if (p) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); } });
  if (!Number.isFinite(minX)) return;
  let w = Math.max(640, (maxX - minX) + 350), h = Math.max(400, (maxY - minY) + 350);
  const svg = document.getElementById("mapSvg");
  const ratio = svg?.clientWidth && svg.clientHeight ? svg.clientWidth / svg.clientHeight : 1.6;
  if (w / h > ratio) h = w / ratio; else w = h * ratio;
  mapViewBox = { x: (minX + maxX) / 2 - w / 2, y: (minY + maxY) / 2 - h / 2, w, h };
  applyMapViewBox(persistPref); renderMap();
}
function focusCityOnMap(cityName, zoomW = 720) {
  ensureNodePositions();
  const p = getDisplayNodePos(cityName);
  if (!p) return;
  const w = Math.max(420, Math.min(1400, zoomW)), h = w * 0.625;
  mapViewBox = { x: p.x - w / 2, y: p.y - h / 2, w, h }; applyMapViewBox(true); renderMap();
}
function focusSelectedCityOnMap() {
  const target = selectedCity || detailCityName;
  if (!target || !getDisplayNodePos(target)) return showToast("请先在地图上点击选中一座城市。", "info");
  focusCityOnMap(target, 740);
}
function focusCurrentTravelOnMap() {
  const tr = isPlainObj(worldState.travel) ? worldState.travel : {};
  const initCity = String(pack?.pack_meta?.initial_position?.city || "").trim();
  const homeCity = String(pack?.pack_meta?.home_city || "").trim();
  const target = (!isLiveStateStale() ? (tr.city || tr.from_city) : "") || initCity || homeCity || selectedCity;
  if (!target || !getDisplayNodePos(target)) { fitAllCitiesInView(); return showToast("当前无特定停留城市，已适应全图。", "info"); }
  if (selectedCity !== target && (!isFormDirty("city") || confirm(`切换定位到【${target}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(target, true);
  openCityDetailCard(target); focusCityOnMap(target, 760);
}
function onMapSearchInput(val) {
  const exact = (pack.world_config.cities || []).find(c => c.name === String(val || "").trim());
  if (!exact) return;
  openCityDetailCard(exact.name);
  if (selectedCity !== exact.name && (!isFormDirty("city") || confirm(`定位到【${exact.name}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(exact.name, true);
  focusCityOnMap(exact.name, 700);
}
function updateCitySearchDatalist() {
  const dl = document.getElementById("mapCityDatalist");
  if (!dl) return;
  dl.innerHTML = "";
  (pack.world_config.cities || []).forEach(c => { const o = document.createElement("option"); o.value = c.name; o.label = c.region || ""; dl.appendChild(o); });
}
function getDegreeMap() {
  const deg = Object.create(null);
  (pack.world_config.cities || []).forEach(c => { deg[c.name] = 0; });
  (pack.world_config.routes || []).forEach(r => { if (hasOwnProp(deg, r.from) && hasOwnProp(deg, r.to)) { deg[r.from] += 1; deg[r.to] += 1; } });
  return deg;
}

function openCityDetailCard(cityName) { if (cityName) { detailCityName = cityName; renderCityDetailCard(); } }
function closeCityDetailCard() { detailCityName = null; const c = document.getElementById("cityDetailCard"); if (c) c.style.display = "none"; }
function renderCityDetailCard() {
  const card = document.getElementById("cityDetailCard");
  if (!card) return;
  const c = detailCityName ? (pack.world_config.cities || []).find(item => item.name === detailCityName) : null;
  if (!c) { card.style.display = "none"; return; }
  if (card.parentElement?.querySelector(":scope > .studio-edit-drawer.is-open")) {
    card.style.display = "none";
    return;
  }
  document.getElementById("cdTitle").textContent = `${c.name}${c.locked ? " [已锁定]" : ""}`;
  const stay = safeRange(c.stay_days, 2, 4);
  const climMap = { temperate: "温带", alpine_snow: "高山雪原", arid_desert: "荒原戈壁", rainy_basin: "多雨盆地", tropical_coastal: "热带海滨", coastal: "沿海" };
  document.getElementById("cdMeta").textContent = `${c.region || "未知大区"} ｜ 气候：${climMap[c.climate] || c.climate || "温带"} ｜ 建议停留 ${stay[0]}~${stay[1]} 天`;
  const lms = safeStrArr(c.landmarks);
  document.getElementById("cdDesc").textContent = String(c.desc || "").trim() || (lms.length ? `特色地标包括：${lms.slice(0, 3).join("、")}等。` : "暂无详细城市介绍。");

  const lmBox = document.getElementById("cdLandmarks"); lmBox.innerHTML = "";
  if (!lms.length) lmBox.innerHTML = "<span class='hint'>（暂无地标记录）</span>";
  else lms.forEach(lm => { const sp = document.createElement("span"); sp.className = "detail-chip"; sp.textContent = lm; lmBox.appendChild(sp); });

  const bBox = document.getElementById("cdBuildings"); bBox.innerHTML = "";
  const bList = (Array.isArray(c.buildings) ? c.buildings : []).filter(b => !b.is_ambient);
  if (!bList.length) bBox.innerHTML = "<span class='hint'>（尚未配置核心地标建筑）</span>";
  else bList.forEach(b => {
    const sp = document.createElement("span"); sp.className = "detail-chip clickable";
    sp.textContent = `${b.name} [${b.type || "场所"}]`;
    sp.onclick = () => {
      if (isFormDirty("city") && !confirm("进入城市内部将丢弃城市表单未保存输入，是否继续？")) return;
      selectCity(c.name, true); enterSelectedCityView(); setTimeout(() => selectCityBuilding(b.id, true), 30);
    };
    bBox.appendChild(sp);
  });

  const reachBox = document.getElementById("cdReachable"); reachBox.innerHTML = "";
  const reachable = [];
  (pack.world_config.routes || []).forEach(r => {
    const d = safeRange(r.days, 2, 4), dt = `${d[0]}~${d[1]}天`;
    const rtBadge = r.route_type === "sea" ? "[海]" : (r.route_type === "air" ? "[空]" : "[陆]");
    if (r.from === c.name) reachable.push({ name: r.to, dir: `${rtBadge}${r.one_way ? "➔" : "↔"}`, days: dt });
    else if (!r.one_way && r.to === c.name) reachable.push({ name: r.from, dir: `${rtBadge}↔`, days: dt });
  });
  if (!reachable.length) reachBox.innerHTML = "<span class='hint'>（无向外连通航线）</span>";
  else reachable.forEach(tgt => {
    const sp = document.createElement("span"); sp.className = "detail-chip clickable";
    sp.textContent = `${tgt.dir} ${tgt.name} (${tgt.days})`;
    sp.onclick = () => { openCityDetailCard(tgt.name); focusCityOnMap(tgt.name, 720); };
    reachBox.appendChild(sp);
  });
  card.style.display = "block";
}
function enterDetailCityView() { if (detailCityName && (!isFormDirty("city") || confirm("进入城市将丢弃城市表单未保存输入，是否继续？"))) { selectCity(detailCityName, true); enterSelectedCityView(); } }
function editDetailCityInForm() {
  if (!detailCityName) return;
  selectCity(detailCityName, false);
}
function focusDetailCityOnMap() { if (detailCityName) focusCityOnMap(detailCityName, 720); }

function captureSvgInverseMatrix(svg) { try { const ctm = svg.getScreenCTM && svg.getScreenCTM(); return ctm && ctm.inverse ? ctm.inverse() : null; } catch (_) { return null; } }
function mapClientWithInverseMatrix(svg, inv, cx, cy, fbx, fby, fbw, fbh) {
  if (inv) {
    try {
      if (typeof DOMPoint === "function") { const pt = new DOMPoint(cx, cy).matrixTransform(inv); if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) return { x: pt.x, y: pt.y }; }
      if (typeof svg.createSVGPoint === "function") { const pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy; const m = pt.matrixTransform(inv); if (Number.isFinite(m.x) && Number.isFinite(m.y)) return { x: m.x, y: m.y }; }
    } catch (_) {}
  }
  const r = svg.getBoundingClientRect();
  return { x: fbx + ((cx - r.left) / Math.max(1, r.width)) * fbw, y: fby + ((cy - r.top) / Math.max(1, r.height)) * fbh };
}
function clientToSvgPoint(svg, cx, cy) { return mapClientWithInverseMatrix(svg, captureSvgInverseMatrix(svg), cx, cy, mapViewBox.x, mapViewBox.y, mapViewBox.w, mapViewBox.h); }

window.isMapBusyInteracting = () => Boolean(dragSession || panSession?.moved || linkMode || mobileOrbitPickMode);

function bindMapInteractions() {
  const svg = document.getElementById("mapSvg");
  if (!svg || mapInteractionBinding?.svg === svg) return;
  mapInteractionBinding?.controller.abort();
  const controller = new AbortController();
  mapInteractionBinding = { svg, controller };
  const { signal } = controller;
  svg.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomMapBy(ev.deltaY < 0 ? 1.18 : 0.85, clientToSvgPoint(svg, ev.clientX, ev.clientY)); }, { passive: false, signal });
  svg.addEventListener("mousedown", (ev) => {
    if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingWorld === "function" && window.LivingWorldTerrain.isEditingWorld()) {
      if (ev.button === 0 && typeof window.LivingWorldTerrain.handleCanvasClick === "function") {
        const pt = clientToSvgPoint(svg, ev.clientX, ev.clientY);
        window.LivingWorldTerrain.handleCanvasClick("world", pt.x, pt.y);
      }
      return;
    }
    if (ev.button === 0 && mobileOrbitPickMode && selectedCity) {
      const pt = clientToSvgPoint(svg, ev.clientX, ev.clientY);
      const dims = getActiveMapWorldSize();
      const wx = Math.round(Math.max(20, Math.min(dims.w - 20, pt.x)) * 10) / 10;
      const wy = Math.round(Math.max(20, Math.min(dims.h - 20, pt.y)) * 10) / 10;
      addMobileOrbitWaypoint(wx, wy);
      return;
    }
    if (ev.button !== 0 || dragSession) return;
    const inv = captureSvgInverseMatrix(svg);
    const clickedBlank = (ev.target === svg || ev.target.id === "mapSvg" || ev.target.getAttribute("data-blank-bg") === "1" || ev.target.getAttribute("data-terrain-browse") === "1");
    panSession = {
      startX: ev.clientX, startY: ev.clientY, origVbX: mapViewBox.x, origVbY: mapViewBox.y,
      invMatrix: inv, startSvgPt: mapClientWithInverseMatrix(svg, inv, ev.clientX, ev.clientY, mapViewBox.x, mapViewBox.y, mapViewBox.w, mapViewBox.h),
      moved: false, clickedBlank
    };
    svg.classList.add("panning");
  }, { signal });
  window.addEventListener("mousemove", (ev) => {
    if (dragSession) {
      if (!dragSession.moved && Math.hypot(ev.clientX - dragSession.startX, ev.clientY - dragSession.startY) <= 4) return;
      dragSession.moved = true;
      const svgPt = clientToSvgPoint(svg, ev.clientX, ev.clientY), dims = getActiveMapWorldSize();
      const nextPos = { x: Math.round(Math.max(30, Math.min(dims.w - 30, svgPt.x)) * 10) / 10, y: Math.round(Math.max(30, Math.min(dims.h - 30, svgPt.y)) * 10) / 10 };
      const curMap = layoutPreviewPos || nodePos;
      curMap[dragSession.name] = nextPos;
      if (!layoutPreviewPos) {
        const cObj = (pack.world_config.cities || []).find(item => item.name === dragSession.name);
        if (cObj) cObj.pos = nextPos;
        markPackDirty();
      } else formEditSeq += 1;
      cachedTerritoryResult = null;
      renderMap();
      return;
    }
    if (panSession) {
      if (!panSession.moved && Math.hypot(ev.clientX - panSession.startX, ev.clientY - panSession.startY) <= 3) return;
      panSession.moved = true;
      const pt = mapClientWithInverseMatrix(svg, panSession.invMatrix, ev.clientX, ev.clientY, panSession.origVbX, panSession.origVbY, mapViewBox.w, mapViewBox.h);
      mapViewBox.x = panSession.origVbX - (pt.x - panSession.startSvgPt.x);
      mapViewBox.y = panSession.origVbY - (pt.y - panSession.startSvgPt.y);
      applyMapViewBox(true);
    }
  }, { signal });
  window.addEventListener("mouseup", () => {
    if (panSession) {
      const pSess = panSession;
      panSession = null;
      svg.classList.remove("panning");
      // 轻点空白处时优先命中风物卡片，未命中或表单无冲突再切回总览
      if (!pSess.moved && pSess.clickedBlank) {
        const dims = getActiveMapWorldSize();
        const pt = pSess.startSvgPt;
        const inBounds = pt && pt.x >= 0 && pt.y >= 0 && pt.x <= dims.w && pt.y <= dims.h;
        if (inBounds && window.LivingWorldTerrain?.handleBrowseClick) {
          if (!isFormDirty("city") || confirm(`当前城市表单【${selectedCity || "新增城市"}】有未保存修改，查看风物将离开表单，是否继续？`)) {
            if (window.LivingWorldTerrain.handleBrowseClick(pt.x, pt.y)) return;
          } else {
            return;
          }
        }
        if (!isFormDirty("city") || confirm(`当前城市表单【${selectedCity || "新增城市"}】有未保存修改，切回总览将离开表单，是否继续？`)) {
          closeCityDetailCard();
          switchSidebarState("world");
        }
      }
    }
    if (!dragSession) return;
    const session = dragSession; dragSession = null;
    if (session.moved) { validateWorld(); return; }
    openCityDetailCard(session.name);
    if (selectedCity === session.name) return;
    if (isFormDirty("city") && !confirm(`当前城市表单有未提交修改，切换到【${session.name}】将覆盖表单，是否继续？`)) return;
    selectCity(session.name, true); switchSidebarState("city");
  }, { signal });
}

function refreshImportedWorldMap(cities) {
  for (const city of cities) {
    if (Object.prototype.hasOwnProperty.call(nodePos, city.name)) {
      nodePos[city.name] = { ...city.pos };
    }
  }
  cachedTerritoryResult = null;
  renderMap();
}

const worldRouteStyles = {
  air: { label: "空航", color: "#a5e7ff", edge: "#345a86", dash: "1,6" },
  rail: { label: "铁路", color: "#d4dce8", edge: "#303846", dash: "2,6" },
  land: { label: "陆路", color: "#ffd094", edge: "#8c4829" },
  sea: { label: "水路", color: "#24a8ff", edge: "#153e71", dash: "9,5" }
};
let allMobileTracks = false;
let mobileTrackSelection = "";

function setWideWorldMapSize() {
  if (pack.pack_meta?.world_map_image_ref) {
    showToast("已关联自定义底图，请按底图的原始坐标范围设置宽高。", "info");
    return;
  }
  document.getElementById("packMapWidth").value = 3200;
  document.getElementById("packMapHeight").value = 2000;
  syncMeta();
  mapViewBox = { x: 0, y: 0, w: 3200, h: 2000 };
  applyMapViewBox(true);
  renderMap();
}

function worldRouteKind(route, modes) {
  const classify = value => {
    const name = String(value ?? "").toLowerCase().replace(/[_-]/g, " ");
    if (/飞行|空艇|飞艇|航空|空航|空运|\b(?:air\w*|flight|aviation)\b/u.test(name)) return "air";
    if (/铁路|列车|铁道|轨道交通|\b(?:rail\w*|train\w*)\b/u.test(name)) return "rail";
    if (/海运|水路|航船|轮渡|渡轮|海路|\b(?:sea|ship\w*|ferry|waterway|maritime)\b/u.test(name)) return "sea";
    if (/公路|陆路|陆行|马车|步行|\b(?:road|land|walk|carriage)\b/u.test(name)) return "land";
    return "";
  };
  const explicit = classify(route.route_type);
  if (explicit && explicit !== "land") return explicit;
  const services = (Array.isArray(route.services) ? route.services : [])
    .filter(service => service?.enabled !== false)
    .map(service => modes.get(service?.mode_id) || { id: service?.mode_id });
  const kinds = services.map(mode => classify(mode.name) || classify(mode.id) || classify(mode.route_type));
  if (explicit === "land") return kinds.includes("rail") ? "rail" : "land";
  return kinds.find(Boolean) || "land";
}

function setWorldMobileTrackSelection(name) {
  mobileTrackSelection = (pack?.world_config?.cities || []).some(city => city.name === name && city.is_mobile) ? name : "";
}

function worldMobileTrackState(city, presence) {
  const base = presence.subject === "mobile_base" && city.name === pack.pack_meta.base_name;
  const focused = city.name === mobileTrackSelection || (!mobileTrackSelection && base);
  return { focused, visible: focused || allMobileTracks || (mobileOrbitPickMode && selectedCity === city.name) };
}

function mountWorldMapControls(svg) {
  const stage = svg.closest(".world-map-stage");
  if (!stage || stage.querySelector(".world-map-dock")) return;
  worldMapControlBinding?.abort();
  worldMapControlBinding = new AbortController();
  const { signal } = worldMapControlBinding;
  const dock = document.createElement("div");
  dock.className = "world-map-dock";
  Object.assign(dock.style, {
    position: "absolute", top: "12px", right: "12px", width: "min(248px, calc(100% - 24px))",
    maxHeight: "calc(100% - 24px)", overflowY: "auto", zIndex: "2", padding: "6px",
    border: "1px solid var(--border)", borderRadius: "10px",
    background: "color-mix(in srgb, var(--card) 86%, transparent)"
  });
  const nav = document.createElement("div");
  nav.className = "toolbar";
  nav.setAttribute("aria-label", "地图导航");
  const fullscreen = document.createElement("button");
  fullscreen.type = "button";
  nav.appendChild(fullscreen);
  let changingFullscreen = false;
  let refreshFrame = 0;
  const preview = document.getElementById("mobilePreviewBar");
  const previewSlot = document.createComment("mobile preview");
  preview?.before(previewSlot);
  const updateFullscreen = () => {
    const expanded = document.fullscreenElement === stage || stage.classList.contains("world-map-fullscreen");
    fullscreen.textContent = expanded ? "退出全屏" : "⛶ 全屏看图";
    fullscreen.setAttribute("aria-pressed", String(expanded));
    if (preview) {
      if (expanded && preview.parentNode !== dock) dock.append(preview);
      if (!expanded && preview.parentNode === dock) previewSlot.after(preview);
    }
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(() => {
      applyMapViewBox(true);
      window.dispatchEvent(new Event("resize"));
    });
  };
  fullscreen.onclick = async () => {
    if (changingFullscreen) return;
    changingFullscreen = true;
    try {
      if (stage.classList.contains("world-map-fullscreen")) stage.classList.remove("world-map-fullscreen");
      else if (document.fullscreenElement === stage) await document.exitFullscreen();
      else {
        try {
          await stage.requestFullscreen();
        } catch {
          stage.classList.add("world-map-fullscreen");
        }
      }
    } finally {
      changingFullscreen = false;
      updateFullscreen();
    }
  };
  document.addEventListener("fullscreenchange", updateFullscreen, { signal });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !stage.classList.contains("world-map-fullscreen")) return;
    stage.classList.remove("world-map-fullscreen");
    updateFullscreen();
    fullscreen.focus();
  }, { signal });
  updateFullscreen();

  const routeLegend = document.createElement("details");
  routeLegend.className = "world-route-legend";
  const summary = document.createElement("summary");
  summary.textContent = "交通图例";
  routeLegend.append(summary);
  for (const [kind, style] of Object.entries(worldRouteStyles)) {
    const row = document.createElement("div");
    const swatch = document.createElement("i");
    swatch.className = `world-route-swatch world-route-swatch-${kind}`;
    swatch.style.setProperty("--route-color", style.color);
    swatch.style.setProperty("--route-edge", style.edge);
    row.append(swatch, style.label);
    routeLegend.append(row);
  }
  stage.append(routeLegend);

  if (typeof ResizeObserver === "function") {
    const resize = new ResizeObserver(([entry]) => {
      stage.style.setProperty("--world-spatial-tools-height", `${entry.target.offsetHeight}px`);
    });
    let observedTools;
    const observeTools = () => {
      const tools = stage.querySelector(".studio-spatial-tools");
      if (tools === observedTools) return;
      resize.disconnect();
      observedTools = tools;
      if (tools) {
        stage.style.setProperty("--world-spatial-tools-height", `${tools.offsetHeight}px`);
        resize.observe(tools);
      } else {
        stage.style.removeProperty("--world-spatial-tools-height");
      }
    };
    new MutationObserver(observeTools).observe(stage, { childList: true, subtree: true });
    observeTools();
  }

  const tracks = document.createElement("label");
  tracks.className = "world-mobile-tracks-control";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.onchange = () => {
    allMobileTracks = checkbox.checked;
    renderMap();
  };
  tracks.append(checkbox, "显示全部移动轨迹");
  dock.append(tracks);

  let press;
  svg.addEventListener("pointerdown", event => { press = [event.clientX, event.clientY]; });
  svg.addEventListener("click", event => {
    if (!mobileTrackSelection || !press || Math.hypot(event.clientX - press[0], event.clientY - press[1]) > 5
        || event.target.closest(".city-node-group, .route-hit-area, a, button")) return;
    setWorldMobileTrackSelection("");
    renderMap();
  });
  const toolbar = document.querySelector("#worldMapCard .map-toolbar");
  for (const action of ["zoomMapBy(1.25)", "zoomMapBy(0.8)", "fitAllCitiesInView()", "focusCurrentTravelOnMap()"]) {
    const button = toolbar?.querySelector(`button[onclick="${action}"]`);
    if (!button) continue;
    if (action === "fitAllCitiesInView()") {
      button.removeAttribute("onclick");
      button.addEventListener("click", () => {
        const { w, h } = getActiveMapWorldSize();
        mapViewBox = { x: 0, y: 0, w, h };
        applyMapViewBox(true);
        renderMap();
      });
    }
    nav.appendChild(button);
  }
  dock.appendChild(nav);

  // 右上角快捷双画质切换 + 7套画风直选栏
  const quickRow = document.createElement("div");
  quickRow.className = "toolbar";
  quickRow.style.cssText = "display:grid; grid-template-columns:1fr auto; gap:4px; margin:2px 0;";
  const quickStyleSel = document.createElement("select");
  quickStyleSel.id = "mapQuickStyleSelect";
  quickStyleSel.title = "切换自定义底图或预览内置画风（不改动地形与城市数据）";
  const customOpt = document.createElement("option");
  customOpt.value = "custom";
  customOpt.hidden = customOpt.disabled = true;
  quickStyleSel.appendChild(customOpt);
  const autoOpt = document.createElement("option");
  autoOpt.value = "auto";
  autoOpt.textContent = "画风：自动";
  quickStyleSel.appendChild(autoOpt);
  (window.LivingWorldMapStyles?.listStyles?.() || []).forEach(st => {
    const opt = document.createElement("option");
    opt.value = st.id;
    opt.textContent = st.label;
    quickStyleSel.appendChild(opt);
  });
  window.LivingWorldStudioMapEngine?.syncBackdropStyle(quickStyleSel);
  quickStyleSel.onchange = () => window.LivingWorldStudioMapEngine?.setThemeStyle?.(quickStyleSel.value);

  const quickQualityBtn = document.createElement("select");
  quickQualityBtn.id = "mapQuickQualityBtn";
  quickQualityBtn.setAttribute("aria-label", "地图画质");
  quickQualityBtn.append(new Option("轻量流畅", "smooth"), new Option("高清质感", "hd"), new Option("3D 立体", "3d"));
  quickQualityBtn.value = window.LivingWorldStudioMapEngine?.getMapQuality() || "hd";
  quickQualityBtn.onchange = () => window.LivingWorldStudioMapEngine?.setQuality(quickQualityBtn.value);
  quickRow.append(quickStyleSel, quickQualityBtn);
  dock.appendChild(quickRow);

  const visual = document.getElementById("worldProceduralTerrainControls");
  if (visual) {
    dock.appendChild(visual);
    visual.addEventListener("input", ev => {
      if (ev.target.matches("[data-studio-time]")) syncWorldMapLighting(svg);
    });
    visual.addEventListener("studio-terrain-ready", () => {
      requestAnimationFrame(() => {
        if (svg.isConnected && svg.clientWidth && svg.clientHeight) renderMap();
      });
    });
    visual.addEventListener("click", ev => {
      if (ev.target.closest("[data-studio-live-time]")) syncWorldMapLighting(svg);
    });
  }
  const season = document.getElementById("seasonPreviewSelect");
  if (season) dock.appendChild(season);
  const legend = document.getElementById("worldTerrainLegend");
  if (legend) {
    const section = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "地貌图例";
    section.append(summary, legend);
    dock.appendChild(section);
  }
  stage.appendChild(dock);
}

function isWorldWaterRoute(type) {
  return ["sea", "水路", "海运", "航船"].includes(String(type || "").trim().toLowerCase());
}

function worldRouteWaypoints(values) {
  if (!Array.isArray(values)) return [];
  return values.flatMap(value => {
    const [x, y] = Array.isArray(value) ? value : [value?.x, value?.y];
    if (x == null || y == null || x === "" || y === "") return [];
    const point = { x: Number(x), y: Number(y) };
    return Number.isFinite(point.x) && Number.isFinite(point.y) ? [point] : [];
  });
}

function sampleWorldRouteCubic(a, b, c, d) {
  const distance = (p, q) => Math.hypot(q.x - p.x, q.y - p.y);
  const count = Math.max(12, Math.min(512, Math.ceil((distance(a, b) + distance(b, c) + distance(c, d)) / 6)));
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count, s = 1 - t;
    return {
      x: s ** 3 * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t ** 3 * d.x,
      y: s ** 3 * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t ** 3 * d.y
    };
  });
}

function worldRouteLandDistance(points, inspect) {
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(length / 8));
    for (let step = 0; step < steps; step++) {
      const t = (step + .5) / steps;
      if (inspect(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)?.isWater === false) {
        distance += length / steps;
      }
    }
  }
  return distance;
}

function findWorldWaterDetour(from, to, dims, inspect) {
  const cols = 40, rows = 28;
  const width = dims.w / (cols - 1), height = dims.h / (rows - 1);
  const gridIndex = point => (
    Math.max(0, Math.min(cols - 1, Math.round(point.x / width)))
    + cols * Math.max(0, Math.min(rows - 1, Math.round(point.y / height)))
  );
  const start = gridIndex(from), finish = gridIndex(to);
  if (start === finish) return [from, to];
  const points = Array.from({ length: cols * rows }, (_, i) => ({
    x: i % cols * width, y: Math.floor(i / cols) * height
  }));
  points[start] = from;
  points[finish] = to;
  const land = points.map(point => inspect(point.x, point.y)?.isWater !== true);
  const cost = new Float64Array(points.length).fill(Infinity);
  const previous = new Int32Array(points.length).fill(-1);
  const closed = new Uint8Array(points.length);
  const open = new Set([start]);
  const steps = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  cost[start] = 0;
  while (open.size) {
    let current, best = Infinity;
    for (const index of open) {
      const point = points[index];
      const estimate = cost[index] + Math.hypot(point.x - to.x, point.y - to.y);
      if (estimate < best) {
        current = index;
        best = estimate;
      }
    }
    if (current === finish) break;
    open.delete(current);
    closed[current] = 1;
    const x = current % cols, y = Math.floor(current / cols);
    const a = points[current];
    for (const [dx, dy] of steps) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (closed[next]) continue;
      const b = points[next];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const crossesLand = land[current] || land[next]
        || inspect((a.x + b.x) / 2, (a.y + b.y) / 2)?.isWater !== true;
      const nextCost = cost[current] + distance * (crossesLand ? 20 : 1);
      if (nextCost >= cost[next]) continue;
      cost[next] = nextCost;
      previous[next] = current;
      open.add(next);
    }
  }
  if (previous[finish] < 0) return [from, to];
  const path = [];
  for (let index = finish; index !== -1; index = previous[index]) path.push(points[index]);
  path.reverse();

  const result = [from];
  const toward = (a, b) => ({ x: .75 * a.x + .25 * b.x, y: .75 * a.y + .25 * b.y });
  for (let i = 1; i < path.length - 1; i++) {
    const point = path[i];
    const entry = toward(point, path[i - 1]), exit = toward(point, path[i + 1]);
    const rounded = sampleWorldRouteCubic(entry, toward(point, entry), toward(point, exit), exit);
    if (worldRouteLandDistance(rounded, inspect) === 0) result.push(...rounded);
    else result.push(point);
  }
  result.push(to);
  return result;
}

function sampleWorldWaterRoute(from, to, route, center, dims, inspect) {
  const waypoints = worldRouteWaypoints(route.waypoints);
  if (waypoints.length) {
    const anchors = [from, ...waypoints, to];
    const samples = [from];
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i], b = anchors[i + 1];
      const prev = anchors[i - 1] || a, next = anchors[i + 2] || b;
      const lead = { x: a.x + (b.x - prev.x) / 6, y: a.y + (b.y - prev.y) / 6 };
      const tail = { x: b.x - (next.x - a.x) / 6, y: b.y - (next.y - a.y) / 6 };
      samples.push(...sampleWorldRouteCubic(a, lead, tail, b).slice(1));
    }
    return samples;
  }

  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
  if (length < 1) return [from, to];
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const nx = -dy / length, ny = dx / length;
  const sign = Math.sign((mid.x - center.x) * nx + (mid.y - center.y) * ny) || 1;
  const midOnLand = inspect(mid.x, mid.y)?.isWater === false;
  const base = Math.max(32, length * (midOnLand ? .68 : .34));
  const bend = Math.max(-2.5, Math.min(2.5, Number(route.sea_curve) || 0));
  const curve = (side, extent) => {
    const control = t => ({
      x: Math.max(0, Math.min(dims.w, from.x + dx * t + nx * side * extent)),
      y: Math.max(0, Math.min(dims.h, from.y + dy * t + ny * side * extent))
    });
    return sampleWorldRouteCubic(from, control(.18), control(.82), to);
  };
  if (bend) return curve(Math.sign(bend), base * Math.abs(bend));

  if (inspect.backdrop?.landMask) {
    const shared = window.LivingWorldStudioMapEngine.backdropSeaPath(inspect.backdrop, from, to, dims, inspect.wrap);
    if (shared.length) return [from, ...shared, to];
  }

  let best, bestScore = Infinity;
  for (const side of [sign, -sign]) {
    for (const scale of [1, 1.45, 2, 2.8, 4]) {
      const points = curve(side, base * scale);
      let score = (scale - 1) * 3 + (side === sign ? 0 : 6);
      for (let i = 1; i < points.length - 1; i++) {
        const point = points[i], previous = points[i - 1];
        const fraction = i / (points.length - 1);
        const land = inspect(point.x, point.y)?.isWater === false;
        const step = Math.hypot(point.x - previous.x, point.y - previous.y);
        if (land) score += step * Math.min(1, 8 * fraction, 8 * (1 - fraction));
      }
      if (score < bestScore) {
        best = points;
        bestScore = score;
      }
    }
  }
  const landDistance = worldRouteLandDistance(best, inspect);
  if (dims.w > 0 && dims.h > 0 && landDistance > Math.max(24, length * .12)) {
    const detour = findWorldWaterDetour(from, to, dims, inspect);
    if (worldRouteLandDistance(detour, inspect) + 8 < landDistance) return detour;
  }
  return best;
}

function syncWorldMapLighting(svg) {
  if (!svg) return;
  const view = window.LivingWorldStudioMapEngine?.getVisualState();
  svg.style.setProperty("--world-map-night", String(view?.light?.night ?? 0));
  svg.style.setProperty("--world-map-lamp", view?.light?.lampColor || "#ffcb88");
}

function buildOrganicTerritories(cities, nations, dims, getCityKnow, isRoleView) {
  const GW = 96, GH = 60;
  const fixedCities = cities.filter(c => {
    if (!c || c.is_mobile) return false;
    if (isRoleView && getCityKnow(c.name) === "unknown") return false;
    return Boolean(getDisplayNodePos(c.name));
  });
  const terrain = window.LivingWorldStudioMapEngine?.getState?.()?.terrain || null;
  const backdrop = window.LivingWorldStudioMapEngine?.getBackdrop();
  const customTerrain = backdrop?.field;
  const view = window.LivingWorldStudioMapEngine?.getVisualState?.();
  const isSpace = view?.theme === "stellaris_stars" || view?.theme === "deep_space";
  const sig = JSON.stringify([
    dims.w, dims.h, customTerrain ? backdrop.ref : (terrain?.signature || ""), terrain?.dims?.w || 0, terrain?.dims?.h || 0, view?.theme || "",
    nations.map(n => [n.id, n.name, n.color, n.capital]),
    fixedCities.map(c => { const p = getDisplayNodePos(c.name); return [c.name, c.nation_id, c.region, Boolean(c.unassigned_nation), p?.x, p?.y]; })
  ]);
  if (cachedTerritoryResult && cachedTerritoryResult.sig === sig) return cachedTerritoryResult;

  const total = GW * GH;
  const ownerGrid = new Int16Array(total).fill(-1);
  const costGrid = new Float32Array(total).fill(Infinity);
  const seaSteps = new Uint8Array(total);
  const nationIndexById = new Map(nations.map((n, i) => [n.id, i]));
  const nationIndexByName = new Map(nations.map((n, i) => [n.name, i]));

  const sampleCostAt = (gx, gy) => {
    if (customTerrain) {
      const { columns, rows, landMask, coastDistance, values } = customTerrain;
      const x = Math.min(columns - 1, Math.floor((gx + .5) * columns / GW));
      const y = Math.min(rows - 1, Math.floor((gy + .5) * rows / GH));
      const i = y * columns + x;
      if (landMask[i]) return { cost: 1 + values[i] * 2.5, isWater: false };
      return { cost: coastDistance[i] <= 2 ? 8 : Infinity, isWater: true };
    }
    if (!terrain || isSpace) return { cost: 1.0, isWater: false };
    const { columns, rows, values, seaLevel } = terrain;
    const tx = Math.min(columns - 1, Math.max(0, Math.round((gx / (GW - 1)) * (columns - 1))));
    const ty = Math.min(rows - 1, Math.max(0, Math.round((gy / (GH - 1)) * (rows - 1))));
    const elev = values[ty * columns + tx];
    if (elev < seaLevel - 0.015) return { cost: 4.8, isWater: true };
    if (elev > 0.67) return { cost: 3.8, isWater: false };
    if (elev > 0.56) return { cost: 1.85, isWater: false };
    return { cost: 1.0, isWater: false };
  };

  // 最小堆多源加权 Dijkstra：沿着山川地形阻力有机扩散国家疆域
  const heap = [];
  const pushHeap = (idx, c) => {
    let slot = heap.length;
    heap.push({ idx, c });
    while (slot > 0) {
      const parent = (slot - 1) >> 1;
      if (heap[parent].c <= c) break;
      heap[slot] = heap[parent];
      slot = parent;
    }
    heap[slot] = { idx, c };
  };
  const popHeap = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let slot = 0;
      while (slot * 2 + 1 < heap.length) {
        let child = slot * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1].c < heap[child].c) child += 1;
        if (last.c <= heap[child].c) break;
        heap[slot] = heap[child];
        slot = child;
      }
      heap[slot] = last;
    }
    return top;
  };

  const nationCityPts = nations.map(() => []);
  fixedCities.forEach((city) => {
    if (city.unassigned_nation) return;
    const natIdx = nationIndexById.get(city.nation_id) ?? nationIndexByName.get(String(city.region || "").trim());
    if (natIdx === undefined) return;
    const pos = getDisplayNodePos(city.name);
    if (!pos) return;
    nationCityPts[natIdx].push(pos);
    const gx = Math.max(0, Math.min(GW - 1, Math.floor((pos.x / Math.max(1, dims.w)) * GW)));
    const gy = Math.max(0, Math.min(GH - 1, Math.floor((pos.y / Math.max(1, dims.h)) * GH)));
    const idx = gy * GW + gx;
    if (costGrid[idx] > 0) {
      costGrid[idx] = 0;
      ownerGrid[idx] = natIdx;
      seaSteps[idx] = 0;
      pushHeap(idx, 0);
    }
  });

  const maxBudget = isSpace ? 32 : 34;
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    const cur = popHeap();
    if (cur.c > costGrid[cur.idx] + .00001) continue;
    const cx = cur.idx % GW, cy = Math.floor(cur.idx / GW);
    const curOwner = ownerGrid[cur.idx];
    const curSea = seaSteps[cur.idx];
    for (const [dx, dy, stepLen] of dirs) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const nIdx = ny * GW + nx;
      const cellInfo = sampleCostAt(nx, ny);
      const nextSea = cellInfo.isWater ? curSea + 1 : 0;
      if (cellInfo.isWater && nextSea > (customTerrain ? 1 : 3)) continue;
      const nextCost = cur.c + stepLen * cellInfo.cost;
      if (nextCost > maxBudget || nextCost >= costGrid[nIdx]) continue;
      costGrid[nIdx] = nextCost;
      ownerGrid[nIdx] = curOwner;
      seaSteps[nIdx] = nextSea;
      pushHeap(nIdx, nextCost);
    }
  }

  // 严格按该国实际所属城市的坐标簇重心 + 疆域内部安全度计算水印锚点，绝不错位
  const nationCentroids = nations.map((nat, ow) => {
    const pts = nationCityPts[ow];
    if (!pts.length) return null;
    const sum = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
    return { x: sum.x / pts.length, y: sum.y / pts.length };
  });
  const allVisibleCityPts = fixedCities.map(c => getDisplayNodePos(c.name)).filter(Boolean);
  const mapDiag = Math.max(1, Math.hypot(dims.w, dims.h));
  const anchors = nations.map(() => null);
  const bestScore = new Float32Array(nations.length).fill(-Infinity);
  for (let gy = 0; gy < GH; gy += 1) {
    for (let gx = 0; gx < GW; gx += 1) {
      const idx = gy * GW + gx;
      const ow = ownerGrid[idx];
      if (ow < 0) continue;
      const centroid = nationCentroids[ow];
      if (!centroid) continue;
      const wx = ((gx + 0.5) / GW) * dims.w;
      const wy = ((gy + 0.5) / GH) * dims.h;
      const same4 = (gx > 0 && ownerGrid[idx - 1] === ow ? 1 : 0)
        + (gx < GW - 1 && ownerGrid[idx + 1] === ow ? 1 : 0)
        + (gy > 0 && ownerGrid[idx - GW] === ow ? 1 : 0)
        + (gy < GH - 1 && ownerGrid[idx + GW] === ow ? 1 : 0);
      const distPenalty = (Math.hypot(wx - centroid.x, wy - centroid.y) / mapDiag) * 52;
      const nearCityPenalty = allVisibleCityPts.some(p => Math.abs(p.x - wx) < 56 && Math.abs(p.y - wy) < 42) ? 26 : 0;
      const score = same4 * 10 - costGrid[idx] * 0.2 - distPenalty - nearCityPenalty;
      if (score > bestScore[ow]) {
        bestScore[ow] = score;
        anchors[ow] = { x: wx, y: wy };
      }
    }
  }

  cachedTerritoryResult = { sig, GW, GH, dims, ownerGrid, anchors, nations };
  return cachedTerritoryResult;
}

function getTerritoryOwnerAt(wx, wy) {
  if (!cachedTerritoryResult) return null;
  const { GW, GH, dims, ownerGrid, nations } = cachedTerritoryResult;
  const gx = Math.max(0, Math.min(GW - 1, Math.floor((wx / Math.max(1, dims.w)) * GW)));
  const gy = Math.max(0, Math.min(GH - 1, Math.floor((wy / Math.max(1, dims.h)) * GH)));
  const ow = ownerGrid[gy * GW + gx];
  return ow >= 0 ? nations[ow] : null;
}
window.getTerritoryOwnerAt = getTerritoryOwnerAt;

function renderOrganicTerritoriesLayer(svg, cities, dims, getCityKnow, isRoleView, isZoomedFar) {
  const nations = syncNationsFromPack();
  const terr = buildOrganicTerritories(cities, nations, dims, getCityKnow, isRoleView);
  if (worldBorderMode === "hidden" && !layoutPreviewPos) return;
  const regions = nations.map(nat => ({ color: nat.color || "#3b82f6", name: nat.name }));

  const { GW, GH, ownerGrid, anchors } = terr;
  const cellW = dims.w / GW, cellH = dims.h / GH;
  const layer = document.createElementNS(svg.namespaceURI, "g");
  layer.setAttribute("class", "lw-organic-borders");

  // 1) 半透明政区填色档位
  if (worldBorderMode === "tinted") {
    nations.forEach((nat, natIdx) => {
      let pathD = "";
      for (let gy = 0; gy < GH; gy += 1) {
        let startX = -1;
        for (let gx = 0; gx <= GW; gx += 1) {
          const match = gx < GW && ownerGrid[gy * GW + gx] === natIdx;
          if (match && startX < 0) startX = gx;
          else if (!match && startX >= 0) {
            const x0 = (startX * cellW).toFixed(1);
            const y0 = (gy * cellH).toFixed(1);
            const rw = ((gx - startX) * cellW + 0.6).toFixed(1);
            const rh = (cellH + 0.6).toFixed(1);
            pathD += `M${x0},${y0}h${rw}v${rh}h-${rw}z`;
            startX = -1;
          }
        }
      }
      if (pathD) {
        regions[natIdx].fill = pathD;
        const fillEl = document.createElementNS(svg.namespaceURI, "path");
        fillEl.setAttribute("d", pathD);
        fillEl.setAttribute("fill", nat.color || "#3b82f6");
        fillEl.setAttribute("fill-opacity", "0.18");
        fillEl.setAttribute("pointer-events", "none");
        layer.appendChild(fillEl);
      }
    });
  }

  // 2) 提取自然弯曲国界轮廓线段（使用圆角平滑折线连接相邻格网边界）
  if (worldBorderMode !== "hidden") {
    nations.forEach((nat, natIdx) => {
      const segs = [];
      for (let gy = 0; gy < GH; gy += 1) {
        for (let gx = 0; gx < GW; gx += 1) {
          if (ownerGrid[gy * GW + gx] !== natIdx) continue;
          const x0 = gx * cellW, x1 = (gx + 1) * cellW;
          const y0 = gy * cellH, y1 = (gy + 1) * cellH;
          if (gy === 0 || ownerGrid[(gy - 1) * GW + gx] !== natIdx) segs.push([[x0, y0], [x1, y0]]);
          if (gy === GH - 1 || ownerGrid[(gy + 1) * GW + gx] !== natIdx) segs.push([[x1, y1], [x0, y1]]);
          if (gx === 0 || ownerGrid[gy * GW + (gx - 1)] !== natIdx) segs.push([[x0, y1], [x0, y0]]);
          if (gx === GW - 1 || ownerGrid[gy * GW + (gx + 1)] !== natIdx) segs.push([[x1, y0], [x1, y1]]);
        }
      }
      if (!segs.length) return;
      // 拼接首尾相连的边界环
      const ptTag = p => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
      const adj = new Map();
      segs.forEach(([a, b]) => {
        const ka = ptTag(a);
        if (!adj.has(ka)) adj.set(ka, []);
        adj.get(ka).push({ a, b });
      });
      let borderPath = "";
      for (const [startTag, edges] of adj.entries()) {
        while (edges.length) {
          const first = edges.pop();
          const chain = [first.a, first.b];
          let curTag = ptTag(first.b);
          let guard = 0;
          while (curTag !== startTag && guard < 2000) {
            guard += 1;
            const nxtList = adj.get(curTag);
            if (!nxtList || !nxtList.length) break;
            const nxt = nxtList.pop();
            chain.push(nxt.b);
            curTag = ptTag(nxt.b);
          }
          if (chain.length < 3) continue;
          // 一次 Chaikin 圆滑消除网格锯齿，生成有机国界
          const smoothed = [];
          for (let i = 0; i < chain.length - 1; i += 1) {
            const p = chain[i], q = chain[i + 1];
            smoothed.push([p[0] * 0.72 + q[0] * 0.28, p[1] * 0.72 + q[1] * 0.28]);
            smoothed.push([p[0] * 0.28 + q[0] * 0.72, p[1] * 0.28 + q[1] * 0.72]);
          }
          borderPath += `M${smoothed[0][0].toFixed(1)},${smoothed[0][1].toFixed(1)}`;
          for (let i = 1; i < smoothed.length; i += 1) {
            borderPath += `L${smoothed[i][0].toFixed(1)},${smoothed[i][1].toFixed(1)}`;
          }
          borderPath += "Z";
        }
      }
      if (borderPath) {
        regions[natIdx].outline = borderPath;
        const bEl = document.createElementNS(svg.namespaceURI, "path");
        bEl.setAttribute("d", borderPath);
        bEl.setAttribute("fill", "none");
        bEl.setAttribute("stroke", nat.color || "#3b82f6");
        bEl.setAttribute("stroke-width", worldBorderMode === "tinted" ? "2.4" : "2.6");
        bEl.setAttribute("stroke-opacity", worldBorderMode === "tinted" ? "0.82" : "0.75");
        bEl.setAttribute("stroke-linejoin", "round");
        bEl.setAttribute("stroke-linecap", "round");
        if (worldBorderMode === "dashed") bEl.setAttribute("stroke-dasharray", "10 6");
        bEl.setAttribute("pointer-events", "none");
        layer.appendChild(bEl);
      }
    });

    // 3) 领土重心复古大字国家水印（可点击管理国家）
    nations.forEach((nat, idx) => {
      let anchor = anchors[idx];
      if (!anchor) {
        const mem = cities.find(c => !c.unassigned_nation && (c.nation_id === nat.id || c.region === nat.name) && (!isRoleView || getCityKnow(c.name) !== "unknown"));
        const mp = mem ? getDisplayNodePos(mem.name) : null;
        if (mp) anchor = { x: mp.x, y: mp.y - 42 };
      }
      if (!anchor) return;
      if (cities.some(city => {
        const point = getDisplayNodePos(city.name);
        return point && Math.abs(point.x - anchor.x) < 42 && Math.abs(point.y - anchor.y) < 32;
      })) anchor = { x: anchor.x, y: Math.max(24, anchor.y - 42) };
      regions[idx].anchor = anchor;
      const wg = document.createElementNS(svg.namespaceURI, "g");
      wg.setAttribute("class", "nation-watermark-hit");
      wg.onmousedown = (ev) => { if (ev.button === 0) ev.stopPropagation(); };
      wg.onclick = (ev) => { ev.stopPropagation(); openNationEditor(nat.id); };
      const tip = document.createElementNS(svg.namespaceURI, "title");
      tip.textContent = `点击管理国家「${nat.name}」疆域与城市归属`;
      wg.appendChild(tip);

      const wt = document.createElementNS(svg.namespaceURI, "text");
      wt.setAttribute("x", anchor.x.toFixed(1));
      wt.setAttribute("y", anchor.y.toFixed(1));
      wt.setAttribute("font-size", isZoomedFar ? "26" : "22");
      wt.setAttribute("font-weight", "800");
      wt.setAttribute("letter-spacing", "3");
      wt.setAttribute("text-anchor", "middle");
      wt.setAttribute("fill", "#46382d");
      wt.setAttribute("stroke", "#f7ecd3");
      wt.setAttribute("stroke-width", "3.6");
      wt.setAttribute("paint-order", "stroke");
      wt.setAttribute("stroke-linejoin", "round");
      wt.textContent = nat.name;
      wg.appendChild(wt);
      layer.appendChild(wg);
    });
  }

  // 分区排布预览时仍保留虚线地区框辅助线
  if (layoutPreviewPos) {
    const regionBounds = new Map();
    cities.forEach(c => {
      if (getCityKnow(c.name) === "unknown") return;
      const p = getDisplayNodePos(c.name); if (!p) return;
      const reg = String(c.region || "默认地区").trim() || "默认地区";
      if (!regionBounds.has(reg)) regionBounds.set(reg, { minX: p.x, minY: p.y, maxX: p.x, maxY: p.y });
      else { const b = regionBounds.get(reg); b.minX = Math.min(b.minX, p.x); b.minY = Math.min(b.minY, p.y); b.maxX = Math.max(b.maxX, p.x); b.maxY = Math.max(b.maxY, p.y); }
    });
    regionBounds.forEach((b) => {
      const pad = 64;
      const rect = document.createElementNS(svg.namespaceURI, "rect");
      rect.setAttribute("x", b.minX - pad); rect.setAttribute("y", b.minY - pad);
      rect.setAttribute("width", Math.max(130, (b.maxX - b.minX) + pad * 2));
      rect.setAttribute("height", Math.max(105, (b.maxY - b.minY) + pad * 2));
      rect.setAttribute("rx", "18"); rect.setAttribute("fill", "none"); rect.setAttribute("stroke", "#d97706");
      rect.setAttribute("stroke-dasharray", "4,3"); rect.setAttribute("stroke-width", "1.6");
      rect.setAttribute("pointer-events", "none");
      layer.appendChild(rect);
    });
  }
  svg.appendChild(layer);
  if (worldBorderMode !== "hidden") {
    return { mode: worldBorderMode, revision: terr.sig, regions };
  }
}

let worldBackdropChange = 0;
async function changeWorldBackdrop(input) {
  const field = "world_map_image_ref";
  const seq = ++worldBackdropChange, draft = pack;
  const uploadBtn = document.getElementById("btnUploadWorldBackdrop");
  const resetBtn = document.getElementById("btnResetWorldBackdrop");
  const statusWrap = document.getElementById("worldBackdropStatus");
  const progressEl = document.getElementById("worldBackdropProgress");
  const statusText = document.getElementById("worldBackdropStatusText");
  const setBackdropStatus = (text, percent = null, tone = "") => {
    if (!statusWrap || !statusText) return;
    statusWrap.hidden = !text;
    statusText.style.color = tone === "err" ? "var(--danger)" : tone === "ok" ? "var(--ok)" : "";
    statusText.textContent = text || "";
    if (progressEl) {
      if (percent === null) progressEl.hidden = true;
      else { progressEl.hidden = false; progressEl.value = percent; }
    }
  };
  try {
    if (input && !input.files?.length) return;
    if (uploadBtn) uploadBtn.disabled = true;
    if (resetBtn) resetBtn.disabled = true;
    if (input) setBackdropStatus("正在预处理地图底图…", 0);
    const blob = input ? await prepareStudioImage(input.files[0]) : null;
    const ref = blob && hostConnected ? await uploadStudioImage(blob, "map", ({ phase, percent }) => {
      if (phase === "encoding") setBackdropStatus("正在编码地图底图…", 2);
      else if (phase === "uploading") setBackdropStatus(`正在上传底图… ${percent}%`, percent);
      else if (phase === "saving") setBackdropStatus("服务器保存中…", 100);
      else if (phase === "done") setBackdropStatus("上传成功！", 100, "ok");
    }) : "";
    if (seq !== worldBackdropChange || draft !== pack) return;
    const local = studioLocalImages.get(draft)?.get(field);
    if (local?.startsWith("blob:")) URL.revokeObjectURL(local);
    studioLocalImages.get(draft)?.delete(field);
    if (blob && !hostConnected) {
      if (!studioLocalImages.has(draft)) studioLocalImages.set(draft, new Map());
      studioLocalImages.get(draft).set(field, URL.createObjectURL(blob));
    }
    if (ref) draft.pack_meta[field] = ref;
    else delete draft.pack_meta[field];
    const text = document.getElementById("packWorldMapImageRef");
    if (text) text.value = ref;
    if (hostConnected) markPackDirty();
    cachedTerritoryResult = null;
    window.LivingWorldStudioMapEngine?.syncFromPack?.();
    renderMap();
    const okMsg = blob ? (hostConnected ? "上传成功！已应用自定义底图，请保存世界包。" : "已临时应用自定义底图。") : "已恢复随机生成底图。";
    setBackdropStatus(blob ? okMsg : "", null, "ok");
    showToast(okMsg, "ok");
  } catch (error) {
    if (seq === worldBackdropChange) {
      const errMsg = error.message || String(error);
      setBackdropStatus(`上传失败：${errMsg}`, null, "err");
      showToast(errMsg, "err");
    }
  } finally {
    if (uploadBtn) uploadBtn.disabled = false;
    if (resetBtn) resetBtn.disabled = false;
    if (input) input.value = "";
  }
}

function renderMap() {
  if (!document.getElementById("mapSvg")?.getClientRects().length) return;
  ensureNodePositions(); bindMapInteractions(); updateCitySearchDatalist(); syncPreviewBanner(); syncWorldMapWorkspaceButtons();
  const svg = document.getElementById("mapSvg");
  if (!svg) return;
  applyMapViewBox(false);
  svg.innerHTML = `<defs><pattern id="mapGridPattern" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M 120 0 L 0 0 0 120" fill="none" stroke="var(--border)" stroke-width="0.6" stroke-opacity="0.28"/><circle cx="60" cy="60" r="1" fill="var(--muted)" fill-opacity="0.22"/></pattern></defs><rect width="100%" height="100%" fill="url(#mapGridPattern)" pointer-events="none" />`;

  if (window.LivingWorldStudioMapEngine && typeof window.LivingWorldStudioMapEngine.render === "function") {
    window.LivingWorldStudioMapEngine.render();
  }
  mountWorldMapControls(svg);
  syncWorldMapLighting(svg);
  if (window.LivingWorldStudioMapEngine?.isProceduralBaseActive()) {
    svg.querySelector('rect[fill="url(#mapGridPattern)"]')?.remove();
  }
  const lamp = document.createElementNS(svg.namespaceURI, "radialGradient");
  lamp.id = "worldMapCityLamp";
  for (const [offset, opacity] of [[0, 0.9], [0.55, 0.38], [1, 0]]) {
    const stop = document.createElementNS(svg.namespaceURI, "stop");
    stop.setAttribute("offset", String(offset));
    stop.setAttribute("stop-color", "var(--world-map-lamp)");
    stop.setAttribute("stop-opacity", String(opacity));
    lamp.appendChild(stop);
  }
  svg.querySelector("defs").appendChild(lamp);
  // 世界地图的编辑图层以及程序化底图不可用时的地貌
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.renderWorldLayer === "function") {
    window.LivingWorldTerrain.renderWorldLayer(svg);
  }

  const dims = getActiveMapWorldSize();
  const studioEngine = window.LivingWorldStudioMapEngine;
  const declaredBackdrop = studioEngine?.activeBackdropRef() ?? studioImageRef("world_map_image_ref");
  const backdropRecord = studioEngine?.preloadBackdrop(declaredBackdrop);
  if (backdropRecord?.status === "loading") {
    window.LivingWorldStudioSpatial?.stop();
    studioEngine.backdropLoadingLayer(svg, dims, studioEngine.getMapQuality() === "3d");
    return;
  }
  const rawBackdropRef = backdropRecord?.status === "error" ? "" : declaredBackdrop;
  const backdropRef = window.LivingWorldStudioMapEngine?.getMapQuality() !== "3d"
    && (backdropRecord?.status === "ready" ? backdropRecord.url : rawBackdropRef);
  svg.classList.remove("has-custom-backdrop");
  if (declaredBackdrop) svg.classList.add("has-custom-backdrop");
  if (rawBackdropRef) {
    if (backdropRef && !(studioEngine?.isBackdropVector() && backdropRecord?.field)) {
      const image = document.createElementNS(svg.namespaceURI, "image");
      for (const [attr, value] of Object.entries({ width: dims.w, height: dims.h, preserveAspectRatio: "none", "pointer-events": "none" })) image.setAttribute(attr, value);
      image.dataset.worldBackdrop = "1";
      svg.querySelector("defs").after(image);
      image.addEventListener("load", () => { if (image.isConnected) svg.classList.add("has-custom-backdrop"); }, { once: true });
      studioImageSrc(backdropRef).then(source => { if (source && image.isConnected) image.setAttribute("href", source); });
    } else if (!backdropRef && !studioAssetResolved.has(rawBackdropRef) && studioAssetPattern.test(rawBackdropRef)) {
      studioImageSrc(rawBackdropRef).then(source => { if (source && svg.isConnected) renderMap(); });
    }
  }
  const cities = pack.world_config.cities || [], deg = getDegreeMap(), isLocal = pack.pack_meta.travel_mode === "local_daily";
  const presence = studioPresence();
  const tr = presence.trip;
  const activeCity = tr.status === "docked" ? String(tr.city || "") : "";
  const cruisingFrom = tr.status === "cruising" ? String(tr.from_city || "") : "";
  const cruisingTo = tr.status === "cruising" ? String(tr.city || "") : "";
  const plannedNext = tr.status === "docked" ? String(tr.planned_next_city || "") : "";
  const isZoomedIn = mapViewBox.w <= 1080, isZoomedFar = mapViewBox.w >= 2250;

  const disruptions = Array.isArray(pack.world_config.route_disruptions) ? pack.world_config.route_disruptions : [];

  const knowledgeMap = isPlainObj(worldState.city_knowledge) ? worldState.city_knowledge : {};
  const isRoleView = mapPerspectiveMode === "role";
  const citiesByName = new Map(cities.map(city => [city.name, city]));
  const getCityKnow = name => getMapCityKnowledge(citiesByName.get(name), knowledgeMap);

  // 有机国界与国家水印层
  const territory = renderOrganicTerritoriesLayer(svg, cities, dims, getCityKnow, isRoleView, isZoomedFar);

  // 可移动城市自定义巡航轨迹图层
  cities.forEach((c) => {
    if (!c.is_mobile) return;
    if (isRoleView && getCityKnow(c.name) === "unknown") return;
    const { focused: isFocusedOrbit, visible } = worldMobileTrackState(c, presence);
    if (!visible) return;
    const orbit = isPlainObj(c.mobile_orbit) ? c.mobile_orbit : {};
    const wps = Array.isArray(orbit.waypoints) ? orbit.waypoints.filter(p => Array.isArray(p) && p.length >= 2) : [];
    if (!wps.length || !isFocusedOrbit) return;

    const og = document.createElementNS(svg.namespaceURI, "g");
    og.setAttribute("class", "lw-mobile-orbit-layer");
    const closedPts = (orbit.mode === "pingpong" || wps.length < 2) ? wps : [...wps, wps[0]];
    const dStr = closedPts.map((pt, idx) => `${idx === 0 ? "M" : "L"}${Number(pt[0]).toFixed(1)},${Number(pt[1]).toFixed(1)}`).join(" ");
    const track = document.createElementNS(svg.namespaceURI, "path");
    track.setAttribute("d", dStr);
    track.setAttribute("fill", "none");
    track.setAttribute("stroke", "#0ea5e9");
    track.setAttribute("stroke-width", selectedCity === c.name ? "2.6" : "1.7");
    track.setAttribute("stroke-dasharray", "7 5");
    track.setAttribute("stroke-opacity", "0.85");
    track.setAttribute("pointer-events", "none");
    og.appendChild(track);

    wps.forEach((pt, idx) => {
      const wx = Number(pt[0]), wy = Number(pt[1]);
      const dot = document.createElementNS(svg.namespaceURI, "circle");
      dot.setAttribute("cx", wx); dot.setAttribute("cy", wy);
      dot.setAttribute("r", selectedCity === c.name ? "7" : "5");
      dot.setAttribute("fill", "#0284c7"); dot.setAttribute("stroke", "#fff"); dot.setAttribute("stroke-width", "1.4");
      dot.setAttribute("class", "mobile-waypoint-hit");
      og.appendChild(dot);

      const numTxt = document.createElementNS(svg.namespaceURI, "text");
      numTxt.setAttribute("x", wx); numTxt.setAttribute("y", wy + 3.2);
      numTxt.setAttribute("font-size", "8.5"); numTxt.setAttribute("font-weight", "700");
      numTxt.setAttribute("fill", "#fff"); numTxt.setAttribute("text-anchor", "middle");
      numTxt.setAttribute("pointer-events", "none");
      numTxt.textContent = String(idx + 1);
      og.appendChild(numTxt);
    });
    svg.appendChild(og);
  });

  // 海陆空弧形航线（若相连城市有移动城市，随着位置移动实时重算橡皮筋连线距离与估算天数）
  if (studioEngine?.getMapQuality() !== "3d") {
    studioEngine?.drawBackdropTerrain(svg, dims, backdropRecord?.field,
      studioEngine.isBackdropVector() ? "vector" : pack.pack_meta?.backdrop_terrain_layer);
  }
  const mapVisual = window.LivingWorldStudioMapEngine?.getVisualState?.();
  const spatial = window.LivingWorldStudioMapEngine?.getMapQuality() === "3d";
  const spatialRoutes = spatial ? [] : null;
  const spatialNodes = spatial ? [] : null;
  const transportModes = new Map((pack.world_config.transport_modes || []).map(mode => [mode.id, mode]));
  const worldGeography = window.LivingWorldLoaderWizard?.readMapProfile?.(pack)?.geography || pack.pack_meta.geography;
  const routeTheme = worldGeography || mapVisual?.theme;
  const skyRoutes = mapVisual?.theme === "cloud_sky_islands" || mapVisual?.theme === "cloud_sea";
  const travelers = new Set(showStudioPeople ? studioPeople().filter(row => row.location_type === "in_transit").map(row => row.name) : []);
  const personRoutes = new Map(travelers.size ? studioPersonRoutes().filter(row => travelers.has(row.name)).map(row => [row.name, row]) : []);
  const personCurves = new Map();
  let cruisingCurvePts = null;
  const routeDimensions = getActiveMapWorldSize();
  const cityPositions = (pack.world_config.cities || []).filter(city => !city.is_mobile)
    .map(city => getDisplayNodePos(city.name)).filter(Boolean);
  const routeCenterOfLand = cityPositions.length
    ? cityPositions.reduce((center, pos) => ({
      x: center.x + pos.x / cityPositions.length, y: center.y + pos.y / cityPositions.length
    }), { x: 0, y: 0 })
    : { x: routeDimensions.w / 2, y: routeDimensions.h / 2 };
  const inspectRouteTerrain = (() => {
    const backdrop = window.LivingWorldStudioMapEngine?.preloadBackdrop?.();
    const customTerrain = backdrop?.field;
    if (customTerrain?.landMask) {
      const { columns, rows, landMask, coastDistance } = customTerrain;
      const dims = routeDimensions;
      const inspect = (x, y) => {
        const gx = Math.max(0, Math.min(columns - 1, Math.floor((x / dims.w) * columns)));
        const gy = Math.max(0, Math.min(rows - 1, Math.floor((y / dims.h) * rows)));
        const i = gy * columns + gx;
        return { isWater: !landMask[i], nearCoast: coastDistance[i] <= 2 };
      };
      inspect.backdrop = customTerrain;
      inspect.wrap = window.LivingWorldStudioMapEngine.normalizeBackdropMode(pack.pack_meta?.backdrop_3d_mode) === "full_planet";
      return inspect;
    }
    return (x, y) => window.LivingWorldStudioMapEngine?.inspectTerrainAt?.(x, y);
  })();
  (pack.world_config.routes || []).forEach(r => {
    const p1 = getDisplayNodePos(r.from), p2 = getDisplayNodePos(r.to);
    if (!p1 || !p2) return;
    const fromCityObj = citiesByName.get(r.from), toCityObj = citiesByName.get(r.to);
    const hasMobileEnd = Boolean(fromCityObj?.is_mobile || toCityObj?.is_mobile);
    const isCruisingEdge = cruisingFrom && cruisingTo && ((r.from === cruisingFrom && r.to === cruisingTo) || (!r.one_way && r.from === cruisingTo && r.to === cruisingFrom));
    const isPlannedEdge = activeCity && plannedNext && ((r.from === activeCity && r.to === plannedNext) || (!r.one_way && r.from === plannedNext && r.to === activeCity));
    const isSelRoute = selectedRouteKey === `${r.from}->${r.to}` || (!r.one_way && selectedRouteKey === `${r.to}->${r.from}`);
    const focusTarget = detailCityName || selectedCity;
    const isSelNeighbor = focusTarget && (r.from === focusTarget || r.to === focusTarget);

    if (isRoleView && (getCityKnow(r.from) === "unknown" || getCityKnow(r.to) === "unknown")) return;
    const personLeg = [...personRoutes.values()].some(row => (row.from === r.from && row.to === r.to) || (!r.one_way && row.from === r.to && row.to === r.from));
    if (!(showAllMapRoutes || linkMode || isCruisingEdge || isPlannedEdge || isSelRoute || isSelNeighbor || personLeg || (mobilePreviewDays > 0 && hasMobileEnd))) return;
    const routeKind = isWorldWaterRoute(r.route_type) ? "sea" : worldRouteKind(r, transportModes);
    const routeStyle = worldRouteStyles[routeKind];
    const samples = routeKind === "sea"
      ? sampleWorldWaterRoute(p1, p2, r, routeCenterOfLand, routeDimensions, inspectRouteTerrain)
      : null;
    if (spatial) spatialRoutes.push({ from: p1, to: p2, type: routeKind, style: routeStyle, samples });

    let x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y;
    const dx = x2 - x1, dy = y2 - y1, len = Math.max(1, Math.hypot(dx, dy));
    const rt = r.route_type || "land";
    let crossesCloud = false;
    if (skyRoutes && rt !== "air") {
      const steps = Math.ceil(len / 8);
      for (let i = 0; i < steps && !crossesCloud; i += 1) {
        const t = (i + 0.5) / steps;
        crossesCloud = Boolean(window.LivingWorldStudioMapEngine?.inspectTerrainAt(x1 + dx * t, y1 + dy * t)?.isWater);
      }
    }
    const isAirshipLane = crossesCloud || (rt === "air" && (skyRoutes || ["sky_islands", "cloud_sea", "cloud_sky_islands"].includes(routeTheme)));
    const bend = (isAirshipLane ? -0.26 : rt === "air" ? -0.18 : 0.08) * Math.min(360, len);
    const mid = samples?.[Math.floor(samples.length / 2)];
    const cpx = mid ? 2 * mid.x - (x1 + x2) / 2 : (x1 + x2) / 2 - dy / len * bend;
    const cpy = mid ? 2 * mid.y - (y1 + y2) / 2 : (y1 + y2) / 2 + dx / len * bend;
    const pathD = samples
      ? samples.map(({ x, y }, i) => {
        const prev = samples[i - 1];
        if (!prev) return `M${x.toFixed(2)},${y.toFixed(2)}`;
        if (inspectRouteTerrain.wrap && Math.abs(x - prev.x) > routeDimensions.w / 2
          && Math.abs(y - prev.y) < .001) {
          const edge = x < prev.x ? routeDimensions.w : 0;
          return `L${edge},${y.toFixed(2)} M${routeDimensions.w - edge},${y.toFixed(2)} L${x.toFixed(2)},${y.toFixed(2)}`;
        }
        return `L${x.toFixed(2)},${y.toFixed(2)}`;
      }).join(" ")
      : `M ${x1.toFixed(1)},${y1.toFixed(1)} Q ${cpx.toFixed(1)},${cpy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
    if (personLeg) {
      personCurves.set(JSON.stringify([r.from, r.to]), [cpx, cpy]);
      if (!r.one_way) personCurves.set(JSON.stringify([r.to, r.from]), [cpx, cpy]);
    }
    if (isCruisingEdge) {
      const forward = (r.from === cruisingFrom && r.to === cruisingTo);
      cruisingCurvePts = forward ? { x1, y1, cpx, cpy, x2, y2 } : { x1: x2, y1: y2, cpx, cpy, x2: x1, y2: y1 };
    }

    const hit = document.createElementNS("http://www.w3.org/2000/svg", "path");
    hit.setAttribute("d", pathD); hit.setAttribute("class", "route-hit-area");
    hit.onmousedown = (ev) => { if (!(window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingWorld === "function" && window.LivingWorldTerrain.isEditingWorld())) ev.stopPropagation(); };
    hit.onclick = (ev) => { ev.stopPropagation(); selectRouteDetails(r.from, r.to, r.one_way); };
    const routeCenter = routeKind === "air"
      ? { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - Math.min(220, Math.max(20, len * .32)) }
      : { x: cpx, y: cpy };
    const styledPath = routeKind === "air"
      ? `M ${x1} ${y1} Q ${routeCenter.x} ${routeCenter.y} ${x2} ${y2}`
      : pathD;
    hit.setAttribute("d", styledPath);
    svg.appendChild(hit);

    const isSuspended = Array.isArray(r.services) && r.services.length === 0;
    const isDisrupted = disruptions.some(d => d && d.active !== false && Number(d.remaining_days || 0) > 0 && ((d.from === r.from && d.to === r.to) || (d.from === r.to && d.to === r.from)));
    const isJumpLane = !skyRoutes && rt === "air" && (routeTheme === "deep_space" || mapVisual?.theme === "stellaris_stars");
    const isOperating = !isDisrupted && !isSuspended;
    let strokeCol = routeStyle.color;
    if (isJumpLane) strokeCol = "#a5edff";
    if (isAirshipLane) strokeCol = mapVisual?.light?.night > 0.4 ? "#fff2ce" : "#a86c24";
    if (!isAirshipLane && hasMobileEnd && mobilePreviewDays > 0) strokeCol = "#0ea5e9";
    if (isSelRoute || isSelNeighbor) strokeCol = "#3b82f6";
    if (isPlannedEdge) strokeCol = "#d97706";
    if (isCruisingEdge) strokeCol = "#16a34a";
    if (isSuspended || isDisrupted) strokeCol = "#dc2626";

    let dash = routeStyle.dash || "none";
    if (isDisrupted || isSuspended) dash = "4,5";
    else if (isAirshipLane) dash = "9,5,2,5";
    else if (routeKind === "sea") dash = routeStyle.dash;
    else if (isJumpLane) dash = r.one_way ? "12,5,2,5" : "none";
    else if (routeKind === "air") dash = routeStyle.dash;
    else if (r.one_way && routeKind === "land") dash = "6,4";

    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.setAttribute("d", styledPath); line.setAttribute("fill", "none"); line.setAttribute("stroke", strokeCol);
    const routeFocus = isCruisingEdge || isPlannedEdge || isSelRoute || isSelNeighbor || personLeg;
    const lineWidth = routeFocus ? 3.4 : 2.2;
    line.setAttribute("stroke-width", String(lineWidth));
    line.setAttribute("stroke-opacity", routeFocus ? "1" : ".84");
    line.setAttribute("pointer-events", "none");
    if (dash !== "none") line.setAttribute("stroke-dasharray", dash);
    if (isOperating) {
      const casing = line.cloneNode(false);
      casing.setAttribute("stroke", routeStyle.edge);
      casing.setAttribute("stroke-opacity", routeFocus ? ".92" : ".74");
      casing.setAttribute("stroke-width", String(lineWidth + (routeKind === "rail" ? 3 : 2.4)));
      if (routeKind === "land" || routeKind === "rail") casing.removeAttribute("stroke-dasharray");
      if (routeKind === "rail") line.setAttribute("stroke-width", String(lineWidth + 1.4));
      if (routeKind === "air") {
        line.setAttribute("stroke-linecap", "round");
        casing.style.filter = "drop-shadow(0 2px 1px #18304c)";
        const arrow = line.cloneNode(false);
        const x = .25 * x1 + .5 * routeCenter.x + .25 * x2, y = .25 * y1 + .5 * routeCenter.y + .25 * y2;
        const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
        arrow.setAttribute("d", "M-5,-3 L1,0 L-5,3");
        arrow.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
        arrow.removeAttribute("stroke-dasharray");
        svg.append(arrow);
      }
      svg.append(casing);
    }
    if (routeFocus && isOperating && (isJumpLane || isAirshipLane)) {
      line.setAttribute("stroke-linecap", "round");
      const widths = isJumpLane && mapVisual?.quality === "hd" ? [10, 5] : [4];
      for (const extraWidth of widths) {
        const halo = line.cloneNode(false);
        halo.setAttribute("stroke", isJumpLane ? "#55baff" : "#fff1d7");
        halo.setAttribute("stroke-width", String(lineWidth + extraWidth));
        halo.setAttribute("stroke-opacity", isJumpLane ? (extraWidth > 5 ? "0.12" : "0.35") : "0.65");
        svg.appendChild(halo);
      }
    }
    svg.appendChild(line);
    if (routeFocus && isOperating) {
      const light = line.cloneNode(false);
      light.setAttribute("stroke", "var(--world-map-lamp)");
      light.setAttribute("stroke-linecap", "round");
      light.setAttribute("stroke-width", isCruisingEdge || isPlannedEdge ? "2.8" : "1.6");
      light.style.opacity = "calc(var(--world-map-night, 0) * 0.76)";
      svg.appendChild(light);
    }

    if (!routeFocus && !isDisrupted && !isSuspended) return;
    const midX = mid?.x ?? 0.25 * x1 + 0.5 * routeCenter.x + 0.25 * x2;
    const midY = mid?.y ?? 0.25 * y1 + 0.5 * routeCenter.y + 0.25 * y2;
    const txt = document.createElementNS("http://www.w3.org/2000/svg", "text");
    txt.setAttribute("x", midX); txt.setAttribute("y", midY - 7);
    txt.setAttribute("font-size", (isCruisingEdge || isSelNeighbor || isSelRoute || isDisrupted) ? "12" : "10.5");
    txt.setAttribute("font-weight", "700"); txt.setAttribute("fill", strokeCol);
    txt.setAttribute("text-anchor", "middle"); txt.setAttribute("pointer-events", "none");
    if (isJumpLane || isAirshipLane) {
      txt.setAttribute("paint-order", "stroke");
      txt.setAttribute("stroke", isJumpLane ? "#101c39" : "#f4f5ff");
      txt.setAttribute("stroke-width", "2.4");
      txt.setAttribute("stroke-linejoin", "round");
    }
    const d = safeRange(r.days, 2, 4);
    const service = (r.services || []).find(s => s && s.enabled !== false && transportModes.has(typeof s === "string" ? s : s.mode_id));
    const mode = transportModes.get(typeof service === "string" ? service : service?.mode_id);
    let ratio = 1;
    let dynamicTag = "";
    if (hasMobileEnd) {
      const bp1 = getBaseNodePos(r.from), bp2 = getBaseNodePos(r.to);
      const baseLen = bp1 && bp2 ? Math.max(40, Math.hypot(bp2.x - bp1.x, bp2.y - bp1.y)) : len;
      ratio = Math.max(0.4, Math.min(3.5, len / baseLen));
      if (Math.abs(ratio - 1) > 0.06) {
        dynamicTag = " · 实时重算";
      }
    }
    const rtLabel = isJumpLane ? "跃迁 " : isAirshipLane ? "空艇 " : `${routeStyle.label} `;
    const mobile = (tr.subject || pack.pack_meta.travel_subject) === "mobile_base";
    const estimate = window.LivingWorldTransportUI?.estimateRouteDays(d.map(day => day * ratio), mode, r.route_type,
      mobile ? pack.pack_meta.carrier_type : "", service?.days);
    const duration = estimate?.label || `${d[0]}-${d[1]}天`;
    txt.textContent = `${isDisrupted ? "封锁 " : (isSuspended ? "停运 " : (isCruisingEdge ? "行进中 " : ""))}${rtLabel}${duration}${service?.days || estimate?.instant ? "" : dynamicTag}`;
    svg.appendChild(txt);
  });

  const homeCityName = presence.subject === "character_solo"
    ? presence.home
    : "";
  const ws = String(pack.pack_meta && pack.pack_meta.world_style || "modern");
  const cityStylePatch = window.LivingWorldMapStyles?.getCityNodeStylePatch?.(mapVisual?.theme, ws) || { shape: "modern_3d" };
  const isTechWorld = ["modern", "scifi", "future"].includes(ws) || ["modern_hd_3d", "stellaris_stars", "anime_terraced"].includes(mapVisual?.theme);

  const hiNation = highlightedNationId ? (pack.world_config.nations || []).find(n => n.id === highlightedNationId) : null;
  cities.forEach(c => {
    const p = getDisplayNodePos(c.name); if (!p) return;
    const know = getCityKnow(c.name);
    if (isRoleView && know === "unknown") return;
    const isNationHi = Boolean(hiNation && !c.unassigned_nation && (c.nation_id === hiNation.id || c.region === hiNation.name));
    if (spatial) spatialNodes.push({ ...p, name: c.name, capital: c.is_capital, mobile: c.is_mobile,
      track: c.is_mobile ? c.mobile_orbit : null,
      worldName: pack.pack_meta.name,
      trackState: () => worldMobileTrackState(c, presence),
      preview: c.is_mobile ? day => day > 0 ? computeMobileCityPosAtDay(c, day) || p : getBaseNodePos(c.name) || p : null,
      clearTrack: () => {
        if (!mobileTrackSelection) return;
        setWorldMobileTrackSelection("");
        renderMap();
      },
      open: () => {
      if (selectedCity !== c.name && isFormDirty("city") && !confirm("切换城市将覆盖当前表单未提交的输入，是否继续？")) return;
      if (worldSidebarCollapsed) toggleWorldSidebarCollapsed();
      setWorldMobileTrackSelection(c.name);
      openCityDetailCard(c.name);
  setWorldMobileTrackSelection(arguments[0]);
      if (selectedCity !== c.name) selectCity(c.name, true);
  setWorldMobileTrackSelection(arguments[0]);
      switchSidebarState("city");
    } });
    const isRumored = isRoleView && know === "rumored";

    const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "city-node-group");
    if (isRumored) g.setAttribute("opacity", "0.74");
    const isCur = activeCity === c.name, isNext = plannedNext === c.name || cruisingTo === c.name, isSel = selectedCity === c.name || detailCityName === c.name;
    const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
    tip.textContent = `${c.name} · ${c.region || "默认地区"}${c.is_capital ? "（首都）" : ""}${c.is_mobile ? "（可移动城市）" : ""}`;
    g.appendChild(tip);
    const glow = document.createElementNS(svg.namespaceURI, "circle");
    glow.setAttribute("cx", p.x); glow.setAttribute("cy", p.y);
    glow.setAttribute("r", isCur || isNext ? "29" : "22");
    glow.setAttribute("fill", "url(#worldMapCityLamp)");
    glow.setAttribute("pointer-events", "none");
    glow.style.opacity = "var(--world-map-night, 0)";
    g.appendChild(glow);

    // 可移动城市轨道徽记外环
    if (c.is_mobile) {
      const orbitRing = document.createElementNS(svg.namespaceURI, "circle");
      orbitRing.setAttribute("cx", p.x); orbitRing.setAttribute("cy", p.y);
      orbitRing.setAttribute("r", isSel ? "21" : "18.5");
      orbitRing.setAttribute("fill", "none");
      orbitRing.setAttribute("stroke", "#0ea5e9");
      orbitRing.setAttribute("stroke-width", "1.8");
      orbitRing.setAttribute("stroke-dasharray", "5 3");
      orbitRing.setAttribute("pointer-events", "none");
      g.appendChild(orbitRing);
    }

    if (isNationHi) {
      const nHalo = document.createElementNS(svg.namespaceURI, "circle");
      nHalo.setAttribute("cx", p.x); nHalo.setAttribute("cy", p.y); nHalo.setAttribute("r", "26");
      nHalo.setAttribute("fill", hiNation.color || "#2563eb"); nHalo.setAttribute("fill-opacity", "0.22");
      nHalo.setAttribute("stroke", hiNation.color || "#2563eb"); nHalo.setAttribute("stroke-width", "2.6");
      nHalo.setAttribute("pointer-events", "none");
      g.appendChild(nHalo);
    }
    if (isCur || isNext || isSel) {
      const halo = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      halo.setAttribute("cx", p.x); halo.setAttribute("cy", p.y); halo.setAttribute("r", isSel ? 23 : 20); halo.setAttribute("fill", "none");
      halo.setAttribute("stroke", isCur ? "#16a34a" : (isNext ? "#d97706" : "#3b82f6")); halo.setAttribute("stroke-width", "2.6");
      if (isNext && !isCur) halo.setAttribute("stroke-dasharray", "4,3");
      g.appendChild(halo);
    }
    const isIso = !isLocal && cities.length > 1 && (hasOwnProp(deg, c.name) ? deg[c.name] : 0) === 0;
    const strokeCol = isRumored ? "#94a3b8" : (isIso ? "#dc2626" : (isCur ? "#16a34a" : (isSel ? "#3b82f6" : (c.is_mobile ? "#0284c7" : "#2563eb"))));

    const nodeMode = window.LivingWorldMapStyles.sandboxMode(mapVisual?.theme);
    if (nodeMode === "city" && cityStylePatch.shape === "pixel_town") {
      const sq = document.createElementNS(svg.namespaceURI, "rect");
      sq.setAttribute("x", p.x - 11); sq.setAttribute("y", p.y - 11); sq.setAttribute("width", "22"); sq.setAttribute("height", "22");
      sq.setAttribute("fill", c.is_capital ? "#dc2626" : "#2563eb");
      sq.setAttribute("stroke", "#182438"); sq.setAttribute("stroke-width", "2");
      g.appendChild(sq);
    } else if (cityStylePatch.shape === "lego_castle") {
      const baseRect = document.createElementNS(svg.namespaceURI, "rect");
      baseRect.setAttribute("x", p.x - 12); baseRect.setAttribute("y", p.y - 11); baseRect.setAttribute("width", "24"); baseRect.setAttribute("height", "22");
      baseRect.setAttribute("rx", "3"); baseRect.setAttribute("fill", c.is_capital ? "#e11d48" : "#f59e0b");
      baseRect.setAttribute("stroke", "#1e293b"); baseRect.setAttribute("stroke-width", "2");
      g.appendChild(baseRect);
    } else {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", p.x); circle.setAttribute("cy", p.y); circle.setAttribute("r", isSel ? 15 : 13);
      circle.setAttribute("fill", linkFirstCity === c.name ? "#f59e0b" : (cityStylePatch.shape === "star_system" ? "#0f1d3d" : "var(--card)"));
      circle.setAttribute("stroke", strokeCol); circle.setAttribute("stroke-width", isIso ? "3" : "2.4");
      if (isRumored) circle.setAttribute("stroke-dasharray", "4,3");
      g.appendChild(circle);

    }
    window.LivingWorldMapStyles.drawNodeEmblem(g, p.x, p.y, 0.9, nodeMode,
      ["pixel_town", "lego_castle"].includes(cityStylePatch.shape) ? "#fff5d6" : strokeCol);
    const icon = String(c.image_ref || "").trim();
    if (icon && !/^(?:data|blob|javascript):/iu.test(icon)) {
      window.LivingWorldStudioMapEngine.drawImageBadge(g, p.x, p.y, 12, { label: c.name, source: studioImageSrc(icon), imageOnly: true });
    }

    // 首都皇冠/星标徽章
    if (c.is_capital) {
      const capBadge = document.createElementNS(svg.namespaceURI, "text");
      capBadge.setAttribute("x", p.x - 15); capBadge.setAttribute("y", p.y - 11);
      capBadge.setAttribute("font-size", isTechWorld ? "13" : "12");
      capBadge.setAttribute("text-anchor", "middle");
      capBadge.setAttribute("fill", "#fbbf24");
      capBadge.setAttribute("stroke", "#1e293b");
      capBadge.setAttribute("stroke-width", "1.6");
      capBadge.setAttribute("paint-order", "stroke");
      capBadge.setAttribute("pointer-events", "none");
      capBadge.textContent = isTechWorld ? "★" : "👑";
      g.appendChild(capBadge);
    }

    // 移动城市轨道小标
    if (c.is_mobile) {
      const mobBadge = document.createElementNS(svg.namespaceURI, "text");
      mobBadge.setAttribute("x", p.x + 15); mobBadge.setAttribute("y", p.y + 12);
      mobBadge.setAttribute("font-size", "11"); mobBadge.setAttribute("text-anchor", "middle");
      mobBadge.setAttribute("pointer-events", "none");
      mobBadge.textContent = "🛰️";
      g.appendChild(mobBadge);
    }

    // 固定住所落户城徽标
    if (homeCityName && homeCityName === c.name) {
      studioBadge(svg, p.x + 17, p.y - 13, 10, pack.pack_meta.base_name || "住所", true, g);
    }

    g.onmousedown = (ev) => {
      if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingWorld === "function" && window.LivingWorldTerrain.isEditingWorld()) return;
      ev.stopPropagation();
      if (linkMode) { handleLinkClick(c.name); return; }
      if (mapEditLocked || c.locked) {
        openCityDetailCard(c.name);
        if (selectedCity !== c.name && (!isFormDirty("city") || confirm(`切换到【${c.name}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(c.name, true);
        switchSidebarState("city");
        return;
      }
      dragSession = { name: c.name, startX: ev.clientX, startY: ev.clientY, moved: false };
    };

    // 文明风胶囊丝带城名牌
    const isMajor = isCur || isNext || isSel;
    if (!isZoomedFar || isMajor) {
      const rawName = String(c.name || ""), shortName = rawName.length > 10 && !isMajor ? rawName.slice(0, 9) + "…" : rawName;
      const labelTxt = `${shortName}${isRumored ? " · 闻" : ""}${c.locked ? " 🔒" : ""}`;
      const bw = Math.max(66, labelTxt.length * 11.5 + 18);
      const pill = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      pill.setAttribute("x", p.x - bw / 2); pill.setAttribute("y", p.y + 18); pill.setAttribute("width", bw); pill.setAttribute("height", "21");
      pill.setAttribute("rx", cityStylePatch.shape === "pixel_town" ? "3" : "10.5");
      pill.setAttribute("fill", "var(--card)"); pill.setAttribute("fill-opacity", "0.94");
      pill.setAttribute("stroke", strokeCol); pill.setAttribute("stroke-width", isMajor ? "1.6" : "1.1"); pill.setAttribute("pointer-events", "none");
      g.appendChild(pill);
      const lbl = document.createElementNS("http://www.w3.org/2000/svg", "text");
      lbl.setAttribute("x", p.x); lbl.setAttribute("y", p.y + 32.5); lbl.setAttribute("font-size", isMajor ? "12" : "11");
      lbl.setAttribute("font-weight", "700"); lbl.setAttribute("fill", "currentColor"); lbl.setAttribute("text-anchor", "middle"); lbl.setAttribute("pointer-events", "none");
      lbl.textContent = labelTxt;
      g.appendChild(lbl);
    }
    svg.appendChild(g);
  });

  // 实时绘制移动住所载体图标 / 出行中角色图标，或读取向导写入的「角色初始位置」展示
  let bubbleDrawn = false;
  let carrierPoint = null;
  const liveHasTravel = tr.status === "cruising" || (tr.status === "docked" && activeCity);
  if (liveHasTravel) {
    const carrier = String((pack.pack_meta && pack.pack_meta.carrier_type) || "apartment");
    const subj = String(tr.subject || (pack.pack_meta && pack.pack_meta.travel_subject) || "mobile_base");
    const icoMap = { airship: "🛸", train: "🚂", rv: "🚐", carrier: "🚢" };
    const moverIco = subj === "mobile_base" ? (icoMap[carrier] || "🛸") : "🧭";
    let mx = 0, my = 0, showMover = false, moverTag = "";
    const fromPoint = getDisplayNodePos(cruisingFrom);
    const toPoint = getDisplayNodePos(cruisingTo);
    const leg = cruisingCurvePts || (fromPoint && toPoint && (!isRoleView || [cruisingFrom, cruisingTo].every(name => getCityKnow(name) !== "unknown")) ? {
      x1: fromPoint.x, y1: fromPoint.y, x2: toPoint.x, y2: toPoint.y,
      cpx: (fromPoint.x + toPoint.x) / 2, cpy: (fromPoint.y + toPoint.y) / 2,
    } : null);
    if (tr.status === "cruising" && leg) {
      const tot = Math.max(1, Number(tr.total_days || 1));
      const dCur = Math.max(1, Math.min(tot, Number(tr.day || 1)));
      ({ x: mx, y: my } = residenceTravelPoint(leg, dCur, tot));
      if (cruisingCurvePts) residenceRoute = { pack, from: cruisingFrom, to: cruisingTo, leg: cruisingCurvePts };
      moverTag = `${subj === "mobile_base" ? (pack.pack_meta.base_name || "行进中") : "出行中"} · ${dCur}/${tot}天`;
      showMover = true;
    } else if (tr.status === "docked" && activeCity && subj === "mobile_base") {
      const ap = getDisplayNodePos(activeCity);
      if (ap) { mx = ap.x + 22; my = ap.y - 18; moverTag = pack.pack_meta.base_name || "停靠中"; showMover = true; }
    }
    if (showMover) {
      const mg = document.createElementNS("http://www.w3.org/2000/svg", "g");
      mg.setAttribute("pointer-events", "none");
      if (subj === "mobile_base") bindStudioTravel(studioBadge(svg, mx + (tr.status === "cruising" ? 38 : 20), my + 6, 11, moverTag, true, mg, moverIco));
      if (tr.status === "cruising") {
        carrierPoint = [mx, my];
        studioBadge(svg, mx, my, 15, `${cruisingFrom} → ${cruisingTo} · ${moverTag} · ${presence.status}`, false, mg, "", JSON.stringify([cruisingFrom, cruisingTo]));
        bubbleDrawn = true;
      }
      if (tr.status === "cruising") {
        const bw = Math.max(76, moverTag.length * 9 + 16);
        const mb = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        mb.setAttribute("x", mx - bw / 2); mb.setAttribute("y", my - 47); mb.setAttribute("width", bw); mb.setAttribute("height", "18");
        mb.setAttribute("rx", "9"); mb.setAttribute("fill", "#16a34a"); mb.setAttribute("stroke", "#fff"); mb.setAttribute("stroke-width", "1");
        const ml = document.createElementNS("http://www.w3.org/2000/svg", "text");
        ml.setAttribute("x", mx); ml.setAttribute("y", my - 34.5); ml.setAttribute("font-size", "10"); ml.setAttribute("font-weight", "700"); ml.setAttribute("fill", "#fff"); ml.setAttribute("text-anchor", "middle");
        ml.textContent = moverTag;
        mg.appendChild(mb); mg.appendChild(ml);
        if (subj === "mobile_base") bindStudioTravel(mb);
      }
      svg.appendChild(mg);
    }
  } else if (pack?.pack_meta?.initial_position?.city && (!isRoleView || getCityKnow(pack.pack_meta.initial_position.city) !== "unknown")) {
    // 若尚未生成今日实时状态（或刚由向导建立草稿/离线预览），在地图上展示向导写入的「角色初始位置」
    const initPos = pack.pack_meta.initial_position;
    const startP = getDisplayNodePos(initPos.city);
    if (startP) {
      const nextP = initPos.state === "in_transit" && initPos.next_city && (!isRoleView || getCityKnow(initPos.next_city) !== "unknown") ? getDisplayNodePos(initPos.next_city) : null;
      if (nextP) {
        const depLine = document.createElementNS(svg.namespaceURI, "line");
        depLine.setAttribute("x1", startP.x); depLine.setAttribute("y1", startP.y);
        depLine.setAttribute("x2", nextP.x); depLine.setAttribute("y2", nextP.y);
        depLine.setAttribute("stroke", "#16a34a"); depLine.setAttribute("stroke-width", "2.4");
        depLine.setAttribute("stroke-dasharray", "6 4"); depLine.setAttribute("pointer-events", "none");
        svg.appendChild(depLine);
      }
      const ix = nextP ? (startP.x * 0.72 + nextP.x * 0.28) : (startP.x + 22);
      const iy = nextP ? (startP.y * 0.72 + nextP.y * 0.28) : (startP.y - 20);
      const ig = document.createElementNS(svg.namespaceURI, "g");
      ig.setAttribute("pointer-events", "none");
      const tagStr = nextP ? `初始启程 → ${initPos.next_city}` : `初始位置 · ${initPos.city}`;
       studioBadge(svg, nextP ? ix : startP.x + 12, nextP ? iy : startP.y - 32, 14, tagStr, false, ig, "", nextP ? JSON.stringify([initPos.city, initPos.next_city]) : initPos.city);
       if (presence.subject === "mobile_base") bindStudioTravel(studioBadge(svg, ix + (nextP ? 38 : 20), iy + 6, 10, pack.pack_meta.base_name || "住所", true, ig));
      bubbleDrawn = true;
      const bw = Math.max(82, tagStr.length * 9 + 16);
      const ib = document.createElementNS(svg.namespaceURI, "rect");
      ib.setAttribute("x", ix - bw / 2); ib.setAttribute("y", iy - 33); ib.setAttribute("width", bw); ib.setAttribute("height", "17");
      ib.setAttribute("rx", "8.5"); ib.setAttribute("fill", "#059669"); ib.setAttribute("stroke", "#fff"); ib.setAttribute("stroke-width", "1");
      const il = document.createElementNS(svg.namespaceURI, "text");
      il.setAttribute("x", ix); il.setAttribute("y", iy - 21); il.setAttribute("font-size", "9.5"); il.setAttribute("font-weight", "700"); il.setAttribute("fill", "#fff"); il.setAttribute("text-anchor", "middle");
      il.textContent = tagStr;
      if (nextP) ig.append(ib, il);
      if (nextP && presence.subject === "mobile_base") bindStudioTravel(ib);
      svg.appendChild(ig);
    }
  }

  const occupiedCity = activeCity || (!presence.cruising ? presence.city : "");
  if (!bubbleDrawn && occupiedCity && (!isRoleView || getCityKnow(occupiedCity) !== "unknown")) {
    const point = getDisplayNodePos(occupiedCity);
    if (point) studioBadge(svg, point.x + 12, point.y - 32, 14, `${occupiedCity} · ${presence.area || presence.status}`, false, svg, "", occupiedCity);
  }

  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.renderWorldFogLayer === "function") {
    window.LivingWorldTerrain.renderWorldFogLayer(svg, { perspective: mapPerspectiveMode, knowledgeMap });
  }
  const stationedPeople = [];
  if (showStudioPeople) {
    const activeNames = new Set(studioPeople().map(r => r.name));
    const leadName = getSubjectDisplayInfo().charName;
    if (leadName) activeNames.add(leadName);
    (pack?.world_config?.roster || []).forEach(r => {
      if (!r || !r.name || activeNames.has(r.name)) return;
      if (Number(r.weight ?? 1) <= 0) return;
      const ref = studioPersonRef(r.name);
      if (!ref) return;
      const onlyCities = safeStrArr(r.only_cities);
      if (!onlyCities.length) return;
      onlyCities.forEach(cityName => {
        if (!cityName || !citiesByName.has(cityName)) return;
        if (isRoleView && getCityKnow(cityName) === "unknown") return;
        stationedPeople.push({
          name: r.name,
          role: r.role || "驻留干员",
          city: cityName,
          spot: "地区常驻",
          status: r.identity || r.faction || "常驻城邦",
          presence_tag: "地区常驻",
          weight: r.weight ?? 1,
          intimacy: r.intimacy,
          appearance_priority: r.appearance_priority,
          ref,
          _stationedCity: cityName
        });
      });
    });
  }
  drawStudioPeople(svg, 10, row => {
    const mapPoint = name => name && citiesByName.has(name) && (!isRoleView || getCityKnow(name) !== "unknown") ? getDisplayNodePos(name) : null;
    if (row._stationedCity) {
      const point = mapPoint(row._stationedCity);
      return point ? [point.x + 12, point.y - 32, row._stationedCity] : null;
    }
    const leg = row.location_type === "in_transit" && personRoutes.get(row.name);
    if (leg?.from && leg.to) {
      const start = mapPoint(leg.from), end = mapPoint(leg.to);
      if (!start || !end) return null;
      const [cx, cy] = personCurves.get(JSON.stringify([leg.from, leg.to])) || [(start.x + end.x) / 2, (start.y + end.y) / 2];
      const t = Math.max(0.14, Math.min(0.86, (safeNum(leg.day, 1, 1) - 0.35) / safeNum(leg.total_days, 1, 1)));
      const u = 1 - t;
      return [u * u * start.x + 2 * u * t * cx + t * t * end.x, u * u * start.y + 2 * u * t * cy + t * t * end.y, JSON.stringify([leg.from, leg.to])];
    }
    if (presence.cruising && presence.subject === "mobile_base" && ["indoor", "departing"].includes(row.location_type)) return carrierPoint && [...carrierPoint, JSON.stringify([cruisingFrom, cruisingTo])];
    const city = studioPersonCity(row, presence);
    const point = mapPoint(city);
    return point ? [point.x + 12, point.y - 32, city] : null;
  }, svg.id, stationedPeople);
  if (selectedRouteKey || document.getElementById("sbRouteTerrainPreview")) renderSelectedRouteTerrain();
  if (spatial && svg.clientWidth && svg.clientHeight) {
    const travel = svg.querySelector(".studio-travel-button[data-studio-anchor]");
    const attendance = [...(svg.studioAttendance || [])];
    if (travel) {
      const [x, y] = travel.dataset.studioAnchor.split(",").map(Number);
      attendance.push({ x, y, place: "studio-travel", label: travel.getAttribute("aria-label"), glyph: "⌂", onOpen: travel.openStudioTravel });
    }
    const backdropRef = declaredBackdrop;
    const backdropUrl = backdropRef ? (studioAssetPattern.test(backdropRef) ? (studioAssetResolved.get(backdropRef) || "") : backdropRef) : "";
    if (backdropRecord?.status === "ready") studioEngine.backdropLoadingLayer(svg, dims, true, true);
    window.LivingWorldStudioSpatial?.update(svg, {
      scope: "world", dims, mode: activeSandboxMode(), visual: mapVisual, nodes: spatialNodes, routes: spatialRoutes,
      surface: window.LivingWorldStudioMapEngine.getFlatSurface(), people: attendance,
      territory,
      backdrop: backdropRecord?.status === "ready" ? {
        url: backdropRecord.url || backdropUrl,
        mode: studioEngine?.normalizeBackdropMode(pack.pack_meta?.backdrop_3d_mode),
        record: backdropRecord,
        reliefGain: Number(pack.pack_meta?.backdrop_relief_gain ?? 1.0)
      } : null,
      editing: !mapEditLocked || linkMode || mobileOrbitPickMode || window.LivingWorldTerrain?.isEditingWorld?.(),
      close: () => {
        closeStudioPeople(svg);
        const card = document.getElementById("studioTravelCard");
        if (card) card.hidden = true;
      }
    });
  }

  if (isLegacyBottomCramped(cities)) {
    const msg = document.getElementById("validateMsg");
    if (msg && !msg.textContent.includes("重新分区排布")) { msg.className = "amber"; msg.textContent = "检测到城市分布偏挤，建议点「重新分区排布（预览）」按地区排开。"; }
  }
}

function toggleLinkMode() {
  linkMode = !linkMode; linkFirstCity = null; dragSession = null;
  const btn = document.getElementById("linkModeBtn"); if (btn) btn.textContent = linkMode ? "退出连线" : "开启点击连线";
  const ls = document.getElementById("linkStatus"); if (ls) ls.textContent = linkMode ? "请点击第 1 座城市" : "";
  renderMap();
}

function tryAddRoute(from, to, d1, d2, oneWay) {
  if (!from || !to || from === to) return "请选择两座不同的城市";
  const cityNames = new Set((pack.world_config.cities || []).map(c => c.name));
  if (!cityNames.has(from) || !cityNames.has(to)) return `起点【${from}】或终点【${to}】不存在`;
  const minD = Math.max(1, Math.min(365, Math.round(Math.min(d1, d2)))), maxD = Math.max(1, Math.min(365, Math.round(Math.max(d1, d2))));
  const dup = isRouteOverlapping(pack.world_config.routes || [], from, to, Boolean(oneWay));
  if (dup) return `航线【${from} ↔ ${to}】与现有航线存在方向重叠，请先删除旧航线。`;
  pack.world_config.routes.push({ from, to, days: [minD, maxD], one_way: Boolean(oneWay), route_type: "land", terrains: [] });
  markPackDirty();
  if (detailCityName && (detailCityName === from || detailCityName === to)) renderCityDetailCard();
  return "";
}

function handleLinkClick(name) {
  if (!linkFirstCity) {
    linkFirstCity = name;
    const ls = document.getElementById("linkStatus"); if (ls) ls.textContent = `已选起点【${name}】，请点第 2 座城市`;
    renderMap(); return;
  }
  if (linkFirstCity === name) { linkFirstCity = null; renderMap(); return; }
  const err = tryAddRoute(linkFirstCity, name, safeInt(document.getElementById("routeMin").value, 2, 1, 365), safeInt(document.getElementById("routeMax").value, 4, 1, 365), document.getElementById("routeOneWay").checked);
  linkFirstCity = null;
  const ls = document.getElementById("linkStatus"); if (ls) ls.textContent = err || "已添加连线！";
  renderRoutes(); renderMap(); validateWorld();
}

function updateEnterCityBtnState() {
  const btn = document.getElementById("btnEnterCity"); if (!btn) return;
  const cObj = selectedCity ? (pack.world_config.cities || []).find(c => c.name === selectedCity) : null;
  btn.disabled = !cObj;
  btn.textContent = cObj ? `进入城市 (${(cObj.buildings || []).length} 建筑)` : "进入城市内部";
}

function clearCityFormInputs() {
  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const tEl = document.getElementById("cityFormTitle"); if (tEl) tEl.textContent = "新增城市节点";
  setV("cityName", ""); setV("cityRegion", ""); setV("cityClimate", "temperate"); setV("cityDesc", "");
  setV("cityLandmarks", ""); setV("cityFoods", ""); setV("cityWeathers", "");
  setV("cityStayMin", 2); setV("cityStayMax", 4); setV("cityImageRef", "");
  const lk = document.getElementById("cityLocked"); if (lk) lk.checked = false;
  const cap = document.getElementById("cityIsCapital"); if (cap) cap.checked = false;
  const mob = document.getElementById("cityIsMobile"); if (mob) mob.checked = false;
  mobileOrbitPickMode = false;
  syncMobileOrbitUi();
  setFormDirty("city", false); updateEnterCityBtnState();
}

function clearCitySelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("city") && !confirm("当前城市表单有未保存输入，切回新建将丢弃这些输入，是否继续？")) return;
  selectedCity = null; clearCityFormInputs(); renderMap();
}

function syncMobileOrbitUi() {
  const chk = document.getElementById("cityIsMobile");
  const box = document.getElementById("mobileOrbitEditor");
  const pickBtn = document.getElementById("btnMobileOrbitPick");
  const badge = document.getElementById("mobileOrbitCountBadge");
  const cObj = selectedCity ? (pack.world_config.cities || []).find(x => x.name === selectedCity) : null;
  const isMob = chk ? chk.checked : Boolean(cObj?.is_mobile);
  if (box) box.style.display = isMob ? "block" : "none";
  if (pickBtn) {
    pickBtn.className = mobileOrbitPickMode ? "warn-btn" : "";
    pickBtn.textContent = mobileOrbitPickMode ? "⏹️ 结束路径点点击（正在地图采点）" : "📍 在地图上点击添加路径点";
  }
  const orbit = isPlainObj(cObj?.mobile_orbit) ? cObj.mobile_orbit : {};
  const wps = Array.isArray(orbit.waypoints) ? orbit.waypoints : [];
  if (badge) badge.textContent = `${wps.length} 个航点`;
  const modeEl = document.getElementById("cityMobileMode");
  if (modeEl) modeEl.value = orbit.mode === "pingpong" ? "pingpong" : "loop";
  const stayEl = document.getElementById("cityMobileStayDays");
  if (stayEl) stayEl.value = String(orbit.stay_days ?? 3);
  const spdEl = document.getElementById("cityMobileSpeed");
  if (spdEl) spdEl.value = String(orbit.speed ?? 90);
}

function ensureSelectedCityMobileOrbit() {
  if (!selectedCity) return null;
  const cObj = (pack.world_config.cities || []).find(x => x.name === selectedCity);
  if (!cObj) return null;
  if (!isPlainObj(cObj.mobile_orbit)) {
    const p = getBaseNodePos(cObj.name);
    cObj.mobile_orbit = {
      mode: "loop",
      stay_days: 3,
      speed: 90,
      waypoints: p ? [[p.x, p.y]] : []
    };
  }
  if (!Array.isArray(cObj.mobile_orbit.waypoints)) cObj.mobile_orbit.waypoints = [];
  return { city: cObj, orbit: cObj.mobile_orbit };
}

function onCityMobileToggle(checked) {
  if (selectedCity) {
    const cObj = (pack.world_config.cities || []).find(x => x.name === selectedCity);
    if (cObj) {
      cObj.is_mobile = Boolean(checked);
      if (checked) ensureSelectedCityMobileOrbit();
      markPackDirty();
      cachedTerritoryResult = null;
    }
  }
  if (!checked) mobileOrbitPickMode = false;
  syncMobileOrbitUi();
  renderMap();
}

function onMobileOrbitFieldChange() {
  const res = ensureSelectedCityMobileOrbit();
  if (!res) return;
  res.orbit.mode = document.getElementById("cityMobileMode")?.value === "pingpong" ? "pingpong" : "loop";
  res.orbit.stay_days = safeInt(document.getElementById("cityMobileStayDays")?.value, 3, 0, 60);
  res.orbit.speed = safeInt(document.getElementById("cityMobileSpeed")?.value, 90, 10, 600);
  markPackDirty();
  renderMap();
}

function toggleMobileOrbitPickMode() {
  if (!selectedCity) return showToast("请先保存或选中一座城市，再在其上绘制轨迹。", "info");
  ensureSelectedCityMobileOrbit();
  mobileOrbitPickMode = !mobileOrbitPickMode;
  syncMobileOrbitUi();
  if (mobileOrbitPickMode) showToast("已开启路径点采点：直接在地图上点击添加轨迹航点。", "info");
}

function addMobileOrbitWaypoint(wx, wy) {
  const res = ensureSelectedCityMobileOrbit();
  if (!res) return;
  res.city.is_mobile = true;
  res.orbit.waypoints.push([wx, wy]);
  markPackDirty();
  syncMobileOrbitUi();
  renderMap();
}

function undoMobileOrbitPoint() {
  const res = ensureSelectedCityMobileOrbit();
  if (!res || !res.orbit.waypoints.length) return;
  res.orbit.waypoints.pop();
  markPackDirty();
  syncMobileOrbitUi();
  renderMap();
}

function clearMobileOrbitPoints() {
  const res = ensureSelectedCityMobileOrbit();
  if (!res) return;
  res.orbit.waypoints = [];
  markPackDirty();
  syncMobileOrbitUi();
  renderMap();
}

function onMobilePreviewDaysChange(val) {
  mobilePreviewDays = Math.max(0, Math.min(60, Math.round(Number(val) || 0)));
  window.mobilePreviewDays = mobilePreviewDays;
  const inp = document.getElementById("mobilePreviewDaysInput");
  if (inp && Number(inp.value) !== mobilePreviewDays) inp.value = String(mobilePreviewDays);
  const badge = document.getElementById("mobilePreviewDaysBadge");
  if (badge) badge.textContent = mobilePreviewDays === 0 ? "第 0 天" : `未来 +${mobilePreviewDays} 天`;
  const rst = document.getElementById("btnResetMobilePreview");
  if (rst) rst.style.display = mobilePreviewDays > 0 ? "" : "none";
  renderMap();
}

function selectCity(name, skipConfirm = false) {
  if (!skipConfirm && selectedCity === name && isFormDirty("city")) { switchSidebarState("city"); return; }
  if (!skipConfirm && isFormDirty("city") && selectedCity !== name && !confirm(`切换到【${name}】将覆盖当前城市表单未提交输入，是否继续？`)) return;
  selectedCity = name; selectedRouteKey = null;
  mobileOrbitPickMode = false;
  const c = (pack.world_config.cities || []).find(x => x.name === name);
  if (c) {
    document.getElementById("cityFormTitle").textContent = `编辑城市：${c.name}`;
    document.getElementById("cityName").value = c.name;
    document.getElementById("cityRegion").value = c.region || "";
    document.getElementById("cityClimate").value = c.climate || "temperate";
    document.getElementById("cityDesc").value = c.desc || "";
    document.getElementById("cityLandmarks").value = (c.landmarks || []).join(",");
    document.getElementById("cityFoods").value = (c.foods || []).join(",");
    document.getElementById("cityWeathers").value = (c.weathers || []).join(",");
    const stay = safeRange(c.stay_days, 2, 4);
    document.getElementById("cityStayMin").value = stay[0]; document.getElementById("cityStayMax").value = stay[stay.length - 1];
    const imgEl = document.getElementById("cityImageRef"); if (imgEl) imgEl.value = c.image_ref || "";
    const lkEl = document.getElementById("cityLocked"); if (lkEl) lkEl.checked = Boolean(c.locked);
    const capEl = document.getElementById("cityIsCapital"); if (capEl) capEl.checked = Boolean(c.is_capital);
    const mobEl = document.getElementById("cityIsMobile"); if (mobEl) mobEl.checked = Boolean(c.is_mobile);
    const knEl = document.getElementById("cityKnowledgeSelect");
    if (knEl) {
      const kMap = isPlainObj(worldState.city_knowledge) ? worldState.city_knowledge : {};
      knEl.value = String(kMap[c.name] || c.initial_knowledge || "visited");
    }
    syncMobileOrbitUi();
    setFormDirty("city", false);
  }
  switchSidebarState("city"); updateEnterCityBtnState(); renderMap();
  if (detailCityName === name) renderCityDetailCard();
}

function saveCity() {
  const newName = document.getElementById("cityName").value.trim();
  if (!newName) return studioAlert("请输入城市名称");
  const s1 = safeInt(document.getElementById("cityStayMin").value, 2, 1, 365), s2 = safeInt(document.getElementById("cityStayMax").value, 4, 1, 365);
  const cities = pack.world_config.cities, existingObj = selectedCity ? cities.find(x => x.name === selectedCity) : null;
  const preservedPos = normalizeCityPos((selectedCity && hasOwnProp(nodePos, selectedCity) && nodePos[selectedCity]) || (hasOwnProp(nodePos, newName) && nodePos[newName]) || (existingObj && existingObj.pos));
  const descVal = (document.getElementById("cityDesc")?.value || "").trim(), imgVal = (document.getElementById("cityImageRef")?.value || "").trim();
  const isMobile = Boolean(document.getElementById("cityIsMobile")?.checked);
  const isCapital = Boolean(document.getElementById("cityIsCapital")?.checked);
  const nextRegion = document.getElementById("cityRegion").value.trim() || "默认地区";
  const isUnassigned = nextRegion === "无归属" || nextRegion === "独立领地";
  const mergedObj = {
    ...(existingObj || {}), name: newName, region: nextRegion,
    climate: document.getElementById("cityClimate").value || "temperate", landmarks: safeStrArr(document.getElementById("cityLandmarks").value),
    foods: safeStrArr(document.getElementById("cityFoods").value), weathers: safeStrArr(document.getElementById("cityWeathers").value),
    local_npcs: existingObj ? safeStrArr(existingObj.local_npcs) : [], stay_days: [Math.min(s1, s2), Math.max(s1, s2)],
    buildings: existingObj ? normalizeCityBuildings(existingObj.buildings) : [],
    is_mobile: isMobile,
    is_capital: isUnassigned ? false : isCapital
  };
  if (isUnassigned) mergedObj.unassigned_nation = true; else delete mergedObj.unassigned_nation;
  if (isMobile) {
    const oldOrbit = isPlainObj(existingObj?.mobile_orbit) ? existingObj.mobile_orbit : {};
    mergedObj.mobile_orbit = {
      mode: document.getElementById("cityMobileMode")?.value === "pingpong" ? "pingpong" : "loop",
      stay_days: safeInt(document.getElementById("cityMobileStayDays")?.value, oldOrbit.stay_days ?? 3, 0, 60),
      speed: safeInt(document.getElementById("cityMobileSpeed")?.value, oldOrbit.speed ?? 90, 10, 600),
      waypoints: Array.isArray(oldOrbit.waypoints) ? oldOrbit.waypoints : (preservedPos ? [[preservedPos.x, preservedPos.y]] : [])
    };
  }
  if (descVal) mergedObj.desc = descVal; else delete mergedObj.desc;
  if (imgVal) mergedObj.image_ref = imgVal; else delete mergedObj.image_ref;
  if (document.getElementById("cityLocked")?.checked) mergedObj.locked = true; else delete mergedObj.locked;
  if (preservedPos) mergedObj.pos = preservedPos; else delete mergedObj.pos;

  // 若设为首都，同步更新所属国家首都字段
  const nations = syncNationsFromPack();
  let targetNat = isUnassigned ? null : nations.find(n => n.name === nextRegion || (existingObj && n.id === existingObj.nation_id && n.name === nextRegion));
  if (targetNat) {
    delete mergedObj.unassigned_nation;
    mergedObj.nation_id = targetNat.id;
    if (isCapital) {
      targetNat.capital = newName;
      cities.forEach(other => { if (other !== existingObj && (other.nation_id === targetNat.id || other.region === targetNat.name)) other.is_capital = false; });
    }
  } else {
    mergedObj.nation_id = "";
  }

  if (selectedCity) {
    const oldIdx = cities.findIndex(x => x.name === selectedCity);
    if (newName !== selectedCity && cities.some(x => x.name === newName)) return studioAlert(`已存在名为【${newName}】的城市，无法重命名覆盖！`);
    if (oldIdx >= 0) {
      cities[oldIdx] = mergedObj;
      if (newName !== selectedCity) {
        if (hasOwnProp(nodePos, selectedCity)) { nodePos[newName] = nodePos[selectedCity]; delete nodePos[selectedCity]; }
        if (layoutPreviewPos && hasOwnProp(layoutPreviewPos, selectedCity)) { layoutPreviewPos[newName] = layoutPreviewPos[selectedCity]; delete layoutPreviewPos[selectedCity]; }
        if (linkFirstCity === selectedCity) linkFirstCity = newName;
        if (activeInteriorCityName === selectedCity) activeInteriorCityName = newName;
        if (detailCityName === selectedCity) detailCityName = newName;
        const dedupedRoutes = [];
        (pack.world_config.routes || []).forEach(r => {
          const rf = r.from === selectedCity ? newName : r.from, rt = r.to === selectedCity ? newName : r.to;
          if (rf !== rt && !isRouteOverlapping(dedupedRoutes, rf, rt, Boolean(r.one_way))) dedupedRoutes.push({ ...r, from: rf, to: rt });
        });
        pack.world_config.routes = dedupedRoutes;
        (pack.world_config.roster || []).forEach(p => { if (Array.isArray(p.only_cities)) p.only_cities = [...new Set(p.only_cities.map(oc => oc === selectedCity ? newName : oc))]; });
      }
    } else cities.push(mergedObj);
  } else {
    if (cities.some(x => x.name === newName)) return studioAlert(`已存在名为【${newName}】的城市，请先点击该城市进入编辑！`);
    cities.push(mergedObj);
  }
  selectedCity = newName; setFormDirty("city", false);
  cachedTerritoryResult = null;
  document.getElementById("cityFormTitle").textContent = `编辑城市：${newName}`;
  syncMobileOrbitUi();
  updateEnterCityBtnState(); markPackDirty(); renderAll(); renderOverview(); validateWorld(); openCityDetailCard(newName);
}

function cleanupMutexRulesForRosterChange(oldName, newName = null) {
  const rules = pack.world_config.mutex_rules || [];
  if (newName === null) {
    pack.world_config.mutex_rules = rules.filter(m => isPlainObj(m) && m.target !== oldName).map(m => ({ ...m, mutex_with: (m.mutex_with || []).filter(x => x !== oldName && x !== m.target) })).filter(m => m.mutex_with.length > 0 || String(m.note || "").trim());
    return;
  }
  if (!newName || oldName === newName) return;
  const byTarget = new Map();
  rules.forEach(m => {
    if (!isPlainObj(m)) return;
    const tgt = m.target === oldName ? newName : String(m.target || "").trim();
    if (!tgt) return;
    const mw = [...new Set((m.mutex_with || []).map(x => x === oldName ? newName : x).filter(x => x && x !== tgt))];
    if (byTarget.has(tgt)) { const p = byTarget.get(tgt); p.mutex_with = [...new Set([...p.mutex_with, ...mw])]; if (!p.note) p.note = String(m.note || "").trim(); }
    else byTarget.set(tgt, { ...m, target: tgt, mutex_with: mw, note: String(m.note || "").trim() });
  });
  pack.world_config.mutex_rules = Array.from(byTarget.values());
}

function deleteSelectedCity() {
  if (!selectedCity) return;
  const delName = selectedCity;
  const affected = (pack.world_config.roster || []).filter(p => (p.only_cities || []).includes(delName) && (p.only_cities || []).filter(c => c !== delName).length === 0);
  if (affected.length > 0) {
    if (!confirm(`删除【${delName}】后，仅限定该城的人物【${affected.map(p => p.name).join("、")}】也将同步移出，是否继续？`)) return;
    const aset = new Set(affected.map(p => p.name));
    pack.world_config.roster = (pack.world_config.roster || []).filter(p => !aset.has(p.name));
    affected.forEach(p => cleanupMutexRulesForRosterChange(p.name, null));
    if (editingRosterName && aset.has(editingRosterName)) clearRosterSelection(true);
  } else if (!confirm(`确定删除城市【${delName}】及其相连路线吗？`)) return;

  pack.world_config.cities = pack.world_config.cities.filter(c => c.name !== delName);
  pack.world_config.routes = pack.world_config.routes.filter(r => r.from !== delName && r.to !== delName);
  (pack.world_config.roster || []).forEach(p => { if (Array.isArray(p.only_cities)) p.only_cities = p.only_cities.filter(oc => oc !== delName); });
  if (linkFirstCity === delName) linkFirstCity = null;
  delete nodePos[delName]; if (layoutPreviewPos) delete layoutPreviewPos[delName];
  if (detailCityName === delName) closeCityDetailCard();
  cachedTerritoryResult = null;
  setFormDirty("city", false); markPackDirty(); clearCitySelection(true); renderAll(); renderOverview(); validateWorld();
}

function addRoute() {
  const err = tryAddRoute(document.getElementById("routeFrom").value, document.getElementById("routeTo").value, safeInt(document.getElementById("routeMin").value, 2, 1, 365), safeInt(document.getElementById("routeMax").value, 4, 1, 365), document.getElementById("routeOneWay").checked);
  if (err) return studioAlert(err);
  renderRoutes(); renderMap(); validateWorld();
}

function renderRoutes() {
  const fromEl = document.getElementById("routeFrom"), toEl = document.getElementById("routeTo");
  if (!fromEl || !toEl) return;
  fromEl.innerHTML = ""; toEl.innerHTML = "";
  (pack.world_config.cities || []).forEach(c => {
    const o1 = document.createElement("option"); o1.value = c.name; o1.textContent = c.name; fromEl.appendChild(o1);
    const o2 = document.createElement("option"); o2.value = c.name; o2.textContent = c.name; toEl.appendChild(o2);
  });
  const routes = pack.world_config.routes || [];
  const cntLbl = document.getElementById("routeCountLabel"); if (cntLbl) cntLbl.textContent = `共 ${routes.length} 条`;
  const listEl = document.getElementById("routeList"); listEl.innerHTML = "";
  routes.forEach((r, i) => {
    const d = safeRange(r.days, 2, 4), arrow = r.one_way ? "➔(单向)" : "↔";
    const rtTag = r.route_type === "sea" ? "[海]" : (r.route_type === "air" ? "[空]" : "[陆]");
    const srvTag = Array.isArray(r.services) ? (r.services.length ? ` · ${r.services.length}项服务` : " · 已停运") : " · 默认通行";
    const card = makeListCard(`${rtTag} ${r.from} ${arrow} ${r.to} (${d[0]}~${d[1]}天${srvTag})`, "", () => {
      const removed = pack.world_config.routes.splice(i, 1)[0];
      markPackDirty();
      if (removed && selectedRouteKey === `${removed.from}->${removed.to}`) closeRouteDetailSidebar();
      renderRoutes(); renderMap(); validateWorld();
      if (removed && detailCityName && (detailCityName === removed.from || detailCityName === removed.to)) renderCityDetailCard();
    }, () => selectRouteDetails(r.from, r.to, r.one_way));
    if (isWorldWaterRoute(r.route_type) && !worldRouteWaypoints(r.waypoints).length) {
      const label = document.createElement("label");
      const curve = document.createElement("input");
      curve.type = "range";
      curve.min = "-2.5";
      curve.max = "2.5";
      curve.step = ".1";
      curve.value = String(r.sea_curve || 0);
      label.append("水路弯曲（中间为自动）", curve);
      label.addEventListener("click", event => event.stopPropagation());
      curve.oninput = () => {
        const amount = Number(curve.value);
        if (amount) r.sea_curve = amount;
        else delete r.sea_curve;
        markPackDirty();
        renderMap();
      };
      card.append(label);
    }
    listEl.append(card);
  });
}

// ---------- 1B 城市内部街区工作台（贴路排布 + 有名无标默认街屋 + 转正地标） ----------
function getActiveInteriorCityObj() { return activeInteriorCityName ? ((pack.world_config.cities || []).find(c => c.name === activeInteriorCityName) || null) : null; }

function syncCityGridSize(cityObj, persist = false) {
  if (!cityObj) return;
  const suggested = window.LivingWorldCityEngine?.suggestSize?.(cityObj, pack?.pack_meta?.world_style || pack?.world_config?.world_style);
  const grid = cityObj.grid_size || {
    cols: Math.max(suggested?.cols || 18, ...(cityObj.buildings || []).map(b => b.layout ? b.layout.x + b.layout.w : 0)),
    rows: Math.max(suggested?.rows || 12, ...(cityObj.buildings || []).map(b => b.layout ? b.layout.y + b.layout.h : 0))
  };
  CITY_GRID_COLS = safeInt(grid.cols, 18, 12, 28);
  CITY_GRID_ROWS = safeInt(grid.rows, 12, 8, 18);
  CITY_MAP_W = CITY_GRID_COLS * CITY_CELL_SIZE;
  CITY_MAP_H = CITY_GRID_ROWS * CITY_CELL_SIZE;
  if (persist && (!cityObj.grid_size || cityObj.grid_size.cols !== CITY_GRID_COLS || cityObj.grid_size.rows !== CITY_GRID_ROWS)) {
    cityObj.grid_size = { cols: CITY_GRID_COLS, rows: CITY_GRID_ROWS };
    cityViewBox = { x: 0, y: 0, w: CITY_MAP_W, h: CITY_MAP_H };
    markPackDirty();
  }
  if (cityViewBox.w > CITY_MAP_W * 1.15 || cityViewBox.h > CITY_MAP_H * 1.15) cityViewBox = { x: 0, y: 0, w: CITY_MAP_W, h: CITY_MAP_H };
  const colsInput = document.getElementById("cityGridCols"), rowsInput = document.getElementById("cityGridRows");
  if (colsInput) colsInput.value = String(CITY_GRID_COLS);
  if (rowsInput) rowsInput.value = String(CITY_GRID_ROWS);
}

function setCityGridSizeFromControls() {
  const cityObj = getActiveInteriorCityObj(); if (!cityObj) return;
  cityObj.grid_size = { cols: safeInt(document.getElementById("cityGridCols")?.value, CITY_GRID_COLS, 12, 28), rows: safeInt(document.getElementById("cityGridRows")?.value, CITY_GRID_ROWS, 8, 18) };
  syncCityGridSize(cityObj); cityViewBox = { x: 0, y: 0, w: CITY_MAP_W, h: CITY_MAP_H };
  const displaced = (cityObj.buildings || []).filter(b => b.layout && (b.layout.x + b.layout.w > CITY_GRID_COLS || b.layout.y + b.layout.h > CITY_GRID_ROWS));
  for (const b of displaced) delete b.layout;
  for (const b of displaced) {
    if (b.locked) continue;
    const slot = findFreeCityGridSlot(cityObj.buildings, b.w, b.h, b.id, b.shape_cells, cityObj, b.type);
    if (slot) b.layout = slot;
  }
  const pending = displaced.filter(b => !b.layout).length;
  if (pending) showToast(`${pending} 座建筑移至待摆放列表，建筑资料已保留。`, "info");
  markPackDirty(); renderCityInterior();
}

function rerollCityLayout() {
  generateCityFromLandmarks(true);
}

let cityAiPolishing = false;

async function polishCityWithAI() {
  const cityObj = getActiveInteriorCityObj();
  let model = pluginConfig.studio_ai?.studio_ai_provider_id || "跟随默认（待宿主解析）";
  if (!cityObj) return showToast("请先进入城市内部视图。", "err");
  if (!hostBridge || !hostConnected) {
    if (confirm(`Provider ID：${model}。尚未连接 AstrBot，无法调用宿主模型。是否用本地词库补全通用路名、街屋与景观名？`)) {
      const entries = [...(cityObj.city_terrains || []), ...(cityObj.buildings || []).filter(b => b.is_ambient && !b.locked)];
      const makeName = cityNameMaker(cityObj, new Set([...(cityObj.landmarks || []), ...entries.map(item => item.name), ...(cityObj.buildings || []).map(item => item.name)]));
      let count = 0;
      for (const item of entries) {
        if (item.kind === "road" && /^(?:接驳|近邻)?街巷$|^主街$/u.test(item.name)) item.name = makeName("街", true);
        else if (item.kind === "bridge" && /^(?:石桥|跨水石桥)$/u.test(item.name)) item.name = makeName("桥");
        else if (item.is_ambient && new RegExp("^.+?\\s*\\d+号$", "u").test(item.name)) item.name = makeName(item.type || "街屋");
        else if (/^(街心绿地|街心公园|街区池塘|小广场|街角花园|街角石庭)$/u.test(item.name)) item.name = makeName(item.name.slice(-2));
        else continue;
        count += 1;
      }
      if (count) { markPackDirty(); refreshCityPolishView(cityObj); }
      showToast(count ? `已用本地词库补全 ${count} 处名称。` : "没有需要替换的通用名称；可连接宿主后使用 AI 润色。", "info");
    }
    return;
  }
  if (writeOpInFlight || dirtyConfigFields.has("studio_ai.studio_ai_provider_id")) {
    return showToast(`Provider ID：${model}。请先保存工坊 AI 模型配置并等待保存完成。`, "err");
  }
  const buildings = Array.isArray(cityObj.buildings) ? cityObj.buildings : [];
  const priority = b => /站|港|码头|机场|枢纽|渡口|公园|地标/u.test(`${b.type} ${b.name}`) ? 1 : 0;
  const sites = buildings.filter(b => !b.is_ambient && !b.locked).sort((a, b) => priority(b) - priority(a)).slice(0, 10);
  const terrains = cityObj.city_terrains || [];
  const roads = ["road", "bridge", "park", "garden", "pond", "plaza"].flatMap(kind =>
    terrains.filter(item => item.kind === kind && !item.locked).slice(0, kind === "road" ? 4 : 2)
  ).slice(0, 12);
  if (!sites.length && !roads.length) {
    return showToast("当前城市没有可润色的地标、交通设施或景观。", "info");
  }
  if (cityAiPolishing) return showToast("AI 正在润色当前城市，请稍候…", "info");

  const btn = document.querySelector("button[onclick='polishCityWithAI()']");
  const origLabel = btn ? btn.textContent : "";
  cityAiPolishing = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = "⏳ AI 润色中…";
  }
  const status = document.getElementById("cityPolishStatus");
  const started = Date.now();
  const renderProgress = () => {
    if (status) status.textContent = `「${cityObj.name}」· ${model} · 等待生成 ${Math.floor((Date.now() - started) / 1000)}/90 秒`;
  };
  renderProgress();
  const progress = setInterval(renderProgress, 1000);
  let deadline;

  try {
    const meta = (pack && pack.pack_meta) || {};
    const snapshot = () => JSON.stringify([cityObj.desc, cityObj.landmarks, cityObj.buildings, cityObj.city_terrains]);
    const before = snapshot();
    const res = await Promise.race([apiCall("POST", "city/polish", {
      world_name: String(meta.name || ""),
      world_style: String(meta.world_style || "modern"),
      world_era: String(meta.era || meta.world_style || ""),
      world_desc: String(meta.desc || ""),
      city_name: String(cityObj.name || ""),
      city_region: String(cityObj.region || ""),
      city_climate: String(cityObj.climate || ""),
      city_desc: String(cityObj.desc || ""),
      roads: roads.map(({ id, name, kind }) => ({ id, name, kind })),
      buildings: sites.map(b => ({
        id: b.id,
        name: b.name,
        type: b.type,
        desc: String(b.desc || "").slice(0, 120),
      })),
    }), new Promise((_, reject) => {
      deadline = setTimeout(() => reject(new Error("等待宿主响应超过 100 秒，请检查连接或切换模型。")), 100000);
    })]);
    const pl = extractPayload(res) || res;
    model = pl.provider_id || model;
    if (!pl || !Array.isArray(pl.buildings)) {
      throw new Error("AI 润色返回结构异常");
    }
    if (getActiveInteriorCityObj() !== cityObj || snapshot() !== before) throw new Error("城市草稿已切换或修改，本次结果未覆盖现有编辑。");
    const matchesDesc = typeof pl.city_desc === "string" && pl.city_desc.trim() && pl.city_desc.trim() !== cityObj.desc;
    if (matchesDesc) {
      cityObj.desc = pl.city_desc.trim();
    }
    const byId = new Map(pl.buildings.map(item => [String(item.id || ""), item]));
    const roadUpdates = new Map((Array.isArray(pl.roads) ? pl.roads : []).map(item => [String(item.id || ""), item.name]));
    const used = new Set([...(cityObj.landmarks || []), ...(cityObj.city_terrains || []).map(item => item.name), ...buildings.map(item => item.name)]);
    let renamed = 0;
    for (const road of roads) {
      const name = roadUpdates.get(String(road.id));
      if (typeof name !== "string" || !name.trim() || used.has(name.trim())) continue;
      road.name = name.trim(); used.add(road.name); renamed += 1;
    }
    let updatedCount = 0;
    sites.forEach(b => {
      const patch = byId.get(String(b.id || ""));
      if (!patch) return;
      let changed = false;
      if (typeof patch.name === "string" && patch.name.trim() && !used.has(patch.name.trim())) {
        const previous = b.name;
        b.name = patch.name.trim();
        used.add(b.name);
        if (Array.isArray(cityObj.landmarks)) cityObj.landmarks = cityObj.landmarks.map(name => name === previous ? b.name : name);
        changed = true;
      }
      if (typeof patch.desc === "string" && patch.desc.trim() && patch.desc.trim() !== b.desc) {
        b.desc = patch.desc.trim();
        changed = true;
      }
      if (changed) updatedCount += 1;
    });
    if (!matchesDesc && !updatedCount && !renamed) throw new Error("模型返回没有可应用的变更，名称可能与现有地标或道路重复。");
    markPackDirty();
    refreshCityPolishView(cityObj);
    if (status) status.textContent = "润色完成，请保存世界包。";
    showToast(`已更新城市简介、${updatedCount} 座建筑和 ${renamed} 处道路或景观。请保存世界包。`, "ok");
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    const feedback = message.includes("Provider ID：") ? message : `Provider ID：${model}。AI 润色失败：${message}`;
    if (status) status.textContent = feedback;
    showToast(feedback, "err");
  } finally {
    clearInterval(progress);
    clearTimeout(deadline);
    cityAiPolishing = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = origLabel || "✨ AI 润色城市";
    }
  }
}

function refreshCityPolishView(cityObj) {
  if (cityObj.buildings?.some(b => b.id === selectedBuildingId) && !isFormDirty("building")) selectCityBuilding(selectedBuildingId, true);
  else renderCityInterior();
  if (detailCityName === cityObj.name) renderCityDetailCard();
}

function upgradeSelectedAmbient() {
  const cityObj = getActiveInteriorCityObj(), building = cityObj?.buildings?.find(item => item.id === selectedBuildingId);
  if (!building?.is_ambient) return;
  const dialog = document.getElementById("landmarkNameDialog");
  if (dialog.open) return;
  const input = document.getElementById("landmarkNameInput");
  const status = dialog.querySelector('[role="status"]');
  const save = dialog.querySelector("[data-save]");
  input.value = building.name || "街区地标";
  status.textContent = "";
  dialog.querySelector("[data-cancel]").onclick = () => dialog.close();
  dialog.onclose = () => { if (!dialog.open) save.onclick = null; };
  input.onkeydown = event => {
    if (event.code !== "Enter" && event.code !== "NumpadEnter" || event.isComposing) return;
    event.preventDefault();
    save.click();
  };
  save.onclick = () => {
    if (getActiveInteriorCityObj() !== cityObj || !cityObj.buildings.includes(building) || !building.is_ambient) {
      dialog.close();
      return;
    }
    const upgradedName = input.value.trim();
    if (!upgradedName || cityObj.buildings.some(item => item !== building && item.name === upgradedName)) {
      status.textContent = upgradedName ? "已有同名建筑，请更换地标名称。" : "请输入地标名称。";
      input.focus();
      return;
    }
    building.name = upgradedName; building.is_ambient = false; building.type = "地标建筑";
    building.source_landmark = true;
    cityObj.landmarks = [...new Set([...safeStrArr(cityObj.landmarks), upgradedName])];
    if (!building.events?.length) building.events = [`${upgradedName}举办邻里开放日`];
    building.desc = building.desc || `${cityObj.name}的特色地标。`;
    ensureCityInteriorSkeleton(building);
    dialog.close();
    markPackDirty(); selectCityBuilding(building.id, true);
  };
  dialog.showModal();
  input.select();
}

function ensureCityInteriorSkeleton(building) {
  if (!Array.isArray(building.floors) || !building.floors.length) {
    const floorId = `f_${String(building.id).replace(/[^\w-]/g, "_")}_1`;
    building.floors = [{ id: floorId, name: "1层", level: 1, grid_cols: 12, grid_rows: 10,
      corridors: [{ id: "cor_1", label: "主走廊", x: 0, y: 4, w: 12, h: 2 }],
      entrance: { x: 0, y: 4, side: "left", label: "主入口" }, stairs: [],
      rooms: [{ id: `${floorId}_room_1`, name: "主厅", attr: "代表性公共功能区", w: 4, h: 3, layout: { x: 4, y: 1, w: 4, h: 3 } }] }];
  }
}
function applyCityMapViewBox() {
  const svg = document.getElementById("cityMapSvg"); if (!svg) return;
  cityViewBox.w = Math.max(220, Math.min(CITY_MAP_W * 1.15, cityViewBox.w));
  cityViewBox.h = Math.max(150, Math.min(CITY_MAP_H * 1.15, cityViewBox.h));
  cityViewBox.x = Math.max(-80, Math.min(CITY_MAP_W - cityViewBox.w + 80, cityViewBox.x));
  cityViewBox.y = Math.max(-60, Math.min(CITY_MAP_H - cityViewBox.h + 60, cityViewBox.y));
  svg.setAttribute("viewBox", `${Math.round(cityViewBox.x)} ${Math.round(cityViewBox.y)} ${Math.round(cityViewBox.w)} ${Math.round(cityViewBox.h)}`);
  const badge = document.getElementById("cityZoomBadge"); if (badge) badge.textContent = `${Math.round((CITY_MAP_W / cityViewBox.w) * 100)}%`;
}
function zoomCityMapBy(factor, anchorPt = null) {
  const ow = cityViewBox.w, oh = cityViewBox.h, nw = Math.max(220, Math.min(CITY_MAP_W * 1.15, ow / factor)), nh = Math.max(150, Math.min(CITY_MAP_H * 1.15, oh / factor));
  const cx = anchorPt ? anchorPt.x : (cityViewBox.x + ow / 2), cy = anchorPt ? anchorPt.y : (cityViewBox.y + oh / 2);
  cityViewBox.w = nw; cityViewBox.h = nh; cityViewBox.x = cx - ((cx - cityViewBox.x) / ow) * nw; cityViewBox.y = cy - ((cy - cityViewBox.y) / oh) * nh;
  applyCityMapViewBox();
}
function resetCityMapView() {
  cityViewBox = { x: 0, y: 0, w: CITY_MAP_W, h: CITY_MAP_H };
  applyCityMapViewBox();
}
function syncCityWorkspaceButtons() {
  const ws = document.getElementById("cityInteriorWorkspace"), eb = document.getElementById("btnExpandCityEditor"), sb = document.getElementById("btnToggleCitySidebar");
  if (ws) { ws.classList.toggle("editor-expanded", Boolean(cityEditorExpanded)); ws.classList.toggle("inspector-collapsed", Boolean(cityInspectorCollapsed)); }
  if (eb) eb.textContent = cityEditorExpanded ? "退出放大" : "放大编辑";
  const panel = document.getElementById("cityInspectorPane");
  const drawer = panel?.closest(".studio-edit-drawer.is-open");
  if (cityInspectorCollapsed && drawer) drawer.closeEditor();
  if (sb) {
    sb.textContent = cityInspectorCollapsed ? "打开建筑编辑" : "关闭建筑编辑";
    sb.setAttribute("aria-expanded", String(!cityInspectorCollapsed));
  }
}
function toggleCityEditorExpanded() {
  if (!cityEditorExpanded) { savedCityViewBoxBeforeExpand = { ...cityViewBox }; cityEditorExpanded = true; cityInspectorCollapsed = true; }
  else { cityEditorExpanded = false; if (savedCityViewBoxBeforeExpand) { cityViewBox = { ...savedCityViewBoxBeforeExpand }; applyCityMapViewBox(); } }
  syncCityWorkspaceButtons();
}
function toggleCityInspectorCollapsed() {
  const stage = document.querySelector(".studio-city-stage");
  const panel = document.getElementById("cityInspectorPane");
  const drawer = stage?.querySelector(":scope > .studio-edit-drawer.is-open");
  if (drawer && drawer.contains(panel)) { drawer.closeEditor(); return; }
  cityInspectorCollapsed = false;
  syncCityWorkspaceButtons();
  showStudioDrawer(stage, [panel], "建筑编辑", () => {
    cityInspectorCollapsed = true;
    syncCityWorkspaceButtons();
  });
}

function getCityBuildingOccupiedCells(b, layoutOverride = null, shapeOverride = undefined) {
  const lay = layoutOverride || (b && b.layout);
  if (!lay) return [];
  const gx = safeInt(lay.x, 0, 0, 27), gy = safeInt(lay.y, 0, 0, 17);
  const gw = safeInt(lay.w, 2, 1, 6), gh = safeInt(lay.h, 2, 1, 5);
  const sc = shapeOverride !== undefined ? shapeOverride : (b && b.shape_cells);
  const normSc = normalizeShapeCellsClient(sc, gw, gh);
  if (!normSc) {
    const cells = [];
    for (let dy = 0; dy < gh; dy += 1) for (let dx = 0; dx < gw; dx += 1) cells.push([gx + dx, gy + dy]);
    return cells;
  }
  return normSc.map(([dx, dy]) => [gx + dx, gy + dy]);
}

function isCityTerrainCellBlocked(gx, gy, cityObj, buildingType = "") {
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isCityCellUnbuildable === "function") {
    return window.LivingWorldTerrain.isCityCellUnbuildable(cityObj, gx, gy, buildingType);
  }
  return false;
}

function isCityGridAreaOccupied(buildings, gx, gy, gw, gh, ignoreId = null, shapeCells = null, cityObj = null, buildingType = "") {
  const rels = normalizeShapeCellsClient(shapeCells, gw, gh);
  const testCells = rels ? rels.map(([dx, dy]) => [gx + dx, gy + dy]) : (() => {
    const arr = []; for (let dy = 0; dy < gh; dy += 1) for (let dx = 0; dx < gw; dx += 1) arr.push([gx + dx, gy + dy]); return arr;
  })();
  const testSet = new Set();
  for (const [cx, cy] of testCells) {
    if (cx < 0 || cy < 0 || cx >= CITY_GRID_COLS || cy >= CITY_GRID_ROWS) return true;
    if (cityObj && isCityTerrainCellBlocked(cx, cy, cityObj, buildingType)) return true;
    testSet.add(`${cx},${cy}`);
  }
  for (const b of buildings) {
    if (b.id === ignoreId || !b.layout) continue;
    for (const [bx, by] of getCityBuildingOccupiedCells(b)) {
      if (testSet.has(`${bx},${by}`)) return true;
    }
  }
  return false;
}

function getCityRoadAdjacentSet(cityObj) {
  const roadEdge = new Set();
  const terrains = Array.isArray(cityObj && cityObj.city_terrains) ? cityObj.city_terrains : [];
  const roads = terrains.filter(t => t && (t.kind === "road" || t.kind === "bridge"));
  if (!roads.length) return roadEdge; // Fast path: no roads, no adjacency
  
  const roadCells = [];
  for (let gy = 0; gy < CITY_GRID_ROWS; gy += 1) {
    for (let gx = 0; gx < CITY_GRID_COLS; gx += 1) {
      const cx = (gx + 0.5) * CITY_CELL_SIZE, cy = (gy + 0.5) * CITY_CELL_SIZE;
      const onRoad = roads.some(t => Array.isArray(t.points) && t.points.length >= 2 && (() => {
        const hw = Math.max(12, (Number(t.width) || 18) / 2);
        for (let i = 0; i < t.points.length - 1; i += 1) {
          const x1 = t.points[i][0], y1 = t.points[i][1], x2 = t.points[i + 1][0], y2 = t.points[i + 1][1];
          const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
          const tVal = len2 <= 1e-6 ? 0 : Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / len2));
          if (Math.hypot(cx - (x1 + tVal * dx), cy - (y1 + tVal * dy)) <= hw) return true;
        }
        return false;
      })());
      if (onRoad) roadCells.push([gx, gy]);
    }
  }
  roadCells.forEach(([rx, ry]) => {
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = rx + dx, ny = ry + dy;
      if (nx >= 0 && ny >= 0 && nx < CITY_GRID_COLS && ny < CITY_GRID_ROWS) roadEdge.add(`${nx},${ny}`);
    });
  });
  return roadEdge;
}

function findFreeCityGridSlot(buildings, w, h, ignoreId = null, shapeCells = null, cityObj = null, buildingType = "") {
  const roadEdge = cityObj ? getCityRoadAdjacentSet(cityObj) : new Set();
  let fallback = null;
  for (let y = 0; y <= CITY_GRID_ROWS - h; y += 1) {
    for (let x = 0; x <= CITY_GRID_COLS - w; x += 1) {
      if (isCityGridAreaOccupied(buildings, x, y, w, h, ignoreId, shapeCells, cityObj, buildingType)) continue;
      const layout = { x, y, w, h };
      if (!roadEdge.size || getCityBuildingOccupiedCells(null, layout, shapeCells)
        .some(([cx, cy]) => roadEdge.has(`${cx},${cy}`))) return layout;
      fallback ??= layout;
    }
  }
  return fallback;
}

function renderBuildingShapeEditor() {
  const host = document.getElementById("bShapeEditorWrap");
  if (!host) return;
  const w = safeInt(document.getElementById("bWidth")?.value, 2, 1, 6);
  const h = safeInt(document.getElementById("bHeight")?.value, 2, 1, 5);
  const activeSet = new Set();
  if (Array.isArray(editingBuildingShapeCells) && editingBuildingShapeCells.length) {
    editingBuildingShapeCells.forEach(([dx, dy]) => { if (dx >= 0 && dx < w && dy >= 0 && dy < h) activeSet.add(`${dx},${dy}`); });
  }
  if (!activeSet.size) { for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) activeSet.add(`${x},${y}`); }

  host.innerHTML = "";
  const grid = document.createElement("div"); grid.className = "fe-shape-grid"; grid.style.gridTemplateColumns = `repeat(${w}, 24px)`;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const k = `${x},${y}`, isOn = activeSet.has(k);
      const cell = document.createElement("div"); cell.className = "fe-shape-cell" + (isOn ? " active" : "");
      cell.textContent = isOn ? "■" : "";
      cell.onclick = () => {
        if (isOn && activeSet.size <= 1) return showToast("建筑至少保留 1 个有效占地格。", "info");
        if (isOn) activeSet.delete(k); else activeSet.add(k);
        editingBuildingShapeCells = (activeSet.size === w * h) ? null : Array.from(activeSet).map(s => s.split(",").map(Number));
        setFormDirty("building", true);
        renderBuildingShapeEditor();
      };
      grid.appendChild(cell);
    }
  }
  host.appendChild(grid);
  const info = document.createElement("div"); info.className = "hint";
  info.textContent = activeSet.size === w * h ? "当前为标准矩形占地（全满）" : `当前为异形占地（共 ${activeSet.size}/${w * h} 格）`;
  host.appendChild(info);
}

function calcCityLayoutSnapshot(cityObj) {
  if (!cityObj) return "";
  const buildings = (Array.isArray(cityObj.buildings) ? cityObj.buildings : []).map(b => ({
    id: b && b.id, name: b && b.name, type: b && b.type,
    w: b && b.w, h: b && b.h, locked: Boolean(b && b.locked),
    layout: (b && b.layout) || null, shape_cells: (b && b.shape_cells) || null
  }));
  const terrains = (Array.isArray(cityObj.city_terrains) ? cityObj.city_terrains : []).map(t => ({
    id: t && t.id, kind: t && t.kind, shape: t && t.shape,
    width: t && t.width, unbuildable: t && t.unbuildable, points: t && t.points
  }));
  return JSON.stringify({ city: String(cityObj.name || ""), buildings, terrains });
}

function enterSelectedCityView() {
  if (!selectedCity) return showToast("请先选中一座城市。", "err");
  const cityObj = (pack.world_config.cities || []).find(c => c.name === selectedCity);
  if (!cityObj) return;
  try {
    syncCityGridSize(cityObj);
    selectCity(cityObj.name, true);
    activeInteriorCityName = cityObj.name;
    selectedBuildingId = null; cityLayoutPreviewMap = null; cityLayoutPreviewSnapshot = ""; cityLayoutPreviewCityName = "";
    cityEditorExpanded = false; cityInspectorCollapsed = true;
    resetCityMapView(); syncCityWorkspaceButtons();
    document.getElementById("worldMapView").style.display = "none";
    document.getElementById("cityInteriorView").style.display = "block";
    const picker = document.getElementById("landmarkPickerBar"); if (picker) picker.style.display = "none";
    clearBuildingSelection(true); renderCityInterior();
    if (window.LivingWorldPageIO && typeof window.LivingWorldPageIO.refresh === "function") window.LivingWorldPageIO.refresh();
    const existingBuildings = Array.isArray(cityObj.buildings) ? cityObj.buildings : [];
    let guideSkipped = false;
    try { guideSkipped = Boolean(sessionStorage.getItem("lwCityGuideSkipped")); } catch (_) {}
    if (!existingBuildings.length && !guideSkipped) {
      guide = document.createElement("dialog");
      guide.className = "city-onboarding-card";
      guide.innerHTML = '<h3>为这座城市布置街区？</h3><p>可依据城市介绍生成街道、地标、街屋与街区绿地；之后仍可逐栋编辑。</p><div class="toolbar"><button type="button" data-city-build class="primary">一键智能生成</button><button type="button" data-city-skip>暂不生成，手动搭建</button></div>';
      const mode = activeSandboxMode();
      if (mode !== "city") {
        guide.querySelector("h3").textContent = `布置${sandboxLabels[mode].title}？`;
        guide.querySelector("p").textContent = `预览主题布局及${sandboxLabels[mode].facilities}，确认后写入草稿。`;
        guide.querySelector("[data-city-build]").textContent = sandboxLabels[mode].generate;
      }
      guide.querySelector("[data-city-build]").onclick = () => { guide.close(); generateCityFromLandmarks(); };
      guide.querySelector("[data-city-skip]").onclick = () => {
        try { sessionStorage.setItem("lwCityGuideSkipped", "1"); } catch (_) {}
        finally { guide.close(); }
      };
      guide.addEventListener("close", () => guide.remove(), { once: true });
      document.body.appendChild(guide); guide.showModal();
    }
    const pendingLandmarks = safeStrArr(cityObj.landmarks).filter(lm => !existingBuildings.some(b => b && b.name === lm));
    if (pendingLandmarks.length > 0) {
      showToast(`纯浏览模式未改动草稿：本城有 ${pendingLandmarks.length} 处地标尚未建为建筑，可点上方「从地标创建建筑…」按需创建。`, "info");
    }
    entered = true;
  } catch (err) {
    console.error("进入城市内部失败", err);
    showToast("进入城市内部失败，请重试。", "err");
  } finally {
    if (!entered) {
      guide?.remove();
      exitCityInteriorView(true);
    }
  }
}

function exitCityInteriorView(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("building") && !confirm("返回大地图将丢弃建筑表单未提交输入，是否继续？")) return;
  try {
    closeCityGenerationDialog();
    window.LivingWorldFloorEditor?.resetOnPackSwitch?.();
  } catch (err) {
    console.error("清理城市内部视图失败", err);
  } finally {
    activeInteriorCityName = null; selectedBuildingId = null;
    cityLayoutPreviewMap = null; cityLayoutPreviewSnapshot = ""; cityLayoutPreviewCityName = "";
    buildingDragSession = null; cityPanSession = null;
    cityEditorExpanded = false; cityInspectorCollapsed = true;
    document.querySelector(".studio-city-stage > .studio-edit-drawer.is-open")?.closeEditor();
    const wm = document.getElementById("worldMapView"), ci = document.getElementById("cityInteriorView");
    if (wm) wm.style.display = "";
    if (ci) ci.style.display = "none";
    if (savedWorldMapViewBox) {
      mapViewBox = { ...savedWorldMapViewBox };
      savedWorldMapViewBox = null;
    }
  }
  try {
    setFormDirty("building", false);
    cancelCityRelayoutPreview(true);
    window.LivingWorldTerrain?.resetCityMode?.();
    syncCityWorkspaceButtons();
    applyMapViewBox(true);
    updateEnterCityBtnState();
    renderMap();
  } catch (err) {
    console.error("刷新世界大地图失败", err);
    showToast("已返回世界大地图，地图重绘失败。", "err");
  }
}

function openLandmarkToBuildingPicker() {
  const cityObj = getActiveInteriorCityObj(), bar = document.getElementById("landmarkPickerBar");
  if (!cityObj || !bar) return;
  if (bar.style.display !== "none") { bar.style.display = "none"; return; }
  const landmarks = safeStrArr(cityObj.landmarks), existing = new Set((cityObj.buildings || []).map(b => b.name));
  bar.innerHTML = "";
  if (!landmarks.length) { bar.innerHTML = "<span class='hint'>该城市暂无地标。</span>"; bar.style.display = "block"; return; }
  const row = document.createElement("div"); row.className = "unplaced-chips";
  landmarks.forEach(lm => {
    const btn = document.createElement("button"); btn.textContent = existing.has(lm) ? `${lm}（已建）` : `+ 从「${lm}」创建建筑`; btn.disabled = existing.has(lm);
    btn.onclick = () => {
      if (isFormDirty("building") && !confirm("带入地标将覆盖当前建筑表单未提交输入，是否继续？")) return;
      clearBuildingSelection(true); document.getElementById("bName").value = lm; document.getElementById("bDesc").value = `${cityObj.name}的特色场所「${lm}」`;
      setFormDirty("building", true);
    };
    row.appendChild(btn);
  });
  bar.appendChild(row); bar.style.display = "block";
}

function ensureAmbientToggleEl() {
  let chk = document.getElementById("bAmbient") || document.getElementById("bIsAmbient");
  if (!chk) {
    const bLocked = document.getElementById("bLocked");
    const checksDiv = bLocked && bLocked.closest(".checks");
    if (checksDiv) {
      const lbl = document.createElement("label");
      chk = document.createElement("input");
      chk.type = "checkbox";
      chk.id = "bIsAmbient";
      chk.onchange = () => setFormDirty("building", true);
      lbl.appendChild(chk);
      lbl.appendChild(document.createTextNode(" 街屋（隐藏名称，取消勾选即转正为地标）"));
      checksDiv.appendChild(lbl);
    }
  }
  return chk;
}

function clearBuildingSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("building") && !confirm("切回新建建筑将丢弃未提交输入，是否继续？")) return;
  selectedBuildingId = null; editingBuildingShapeCells = null; setFormDirty("building", false);
  document.getElementById("buildingFormTitle").textContent = "新增城内建筑";
  ["bName", "bDesc", "bChars", "bImageRef", "bEvents"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  document.getElementById("bType").value = "茶馆食肆"; document.getElementById("bWidth").value = 2; document.getElementById("bHeight").value = 2;
  const lk = document.getElementById("bLocked"); if (lk) lk.checked = false;
  const amb = ensureAmbientToggleEl(); if (amb) amb.checked = false;
  renderBuildingShapeEditor();
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.renderBuildingFacilities === "function") window.LivingWorldTransportUI.renderBuildingFacilities([]);
  renderCityInterior();
}

function selectCityBuilding(bId, skipConfirm = false) {
  const cityObj = getActiveInteriorCityObj(); if (!cityObj) return;
  const b = (cityObj.buildings || []).find(item => item.id === bId); if (!b) return;
  if (cityInspectorCollapsed && selectedBuildingId === b.id) toggleCityInspectorCollapsed();
  if (!skipConfirm && selectedBuildingId === b.id && isFormDirty("building")) return;
  if (!skipConfirm && isFormDirty("building") && selectedBuildingId !== b.id) {
    showToast("请先提交当前建筑的修改，再切换建筑。", "warn");
    return;
  }
  if (selectedBuildingId && selectedBuildingId !== b.id && window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor._closeBuildingEditor === "function") {
    window.LivingWorldFloorEditor._closeBuildingEditor();
  }
  selectedBuildingId = b.id; setFormDirty("building", false);
  if (cityInspectorCollapsed) toggleCityInspectorCollapsed();
  const bw = b.layout ? safeInt(b.layout.w, 2, 1, 6) : safeInt(b.w, 2, 1, 6);
  const bh = b.layout ? safeInt(b.layout.h, 2, 1, 5) : safeInt(b.h, 2, 1, 5);
  editingBuildingShapeCells = normalizeShapeCellsClient(b.shape_cells, bw, bh);
  document.getElementById("buildingFormTitle").textContent = `编辑建筑：${b.name}${b.is_ambient ? "（普通街屋）" : ""}`;
  document.getElementById("bName").value = b.name || "";
  const bt = document.getElementById("bType");
  if (bt) {
    const val = b.type || "其他场所";
    if (!Array.from(bt.options).some(o => o.value === val)) { const o = document.createElement("option"); o.value = val; o.textContent = val; bt.appendChild(o); }
    bt.value = val;
  }
  document.getElementById("bDesc").value = b.desc || "";
  document.getElementById("bChars").value = (b.characters || []).join(",");
  document.getElementById("bEvents").value = (b.events || []).join("\n");
  const imgEl = document.getElementById("bImageRef"); if (imgEl) imgEl.value = b.image_ref || "";
  const lkEl = document.getElementById("bLocked"); if (lkEl) lkEl.checked = Boolean(b.locked);
  const amb = ensureAmbientToggleEl(); if (amb) amb.checked = Boolean(b.is_ambient);
  document.getElementById("bWidth").value = bw; document.getElementById("bHeight").value = bh;
  renderBuildingShapeEditor();
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.renderBuildingFacilities === "function") window.LivingWorldTransportUI.renderBuildingFacilities(b.facilities || []);
  renderCityInterior();
}

function saveCityBuilding() {
  const cityObj = getActiveInteriorCityObj(); if (!cityObj) return;
  const name = (document.getElementById("bName")?.value || "").trim();
  if (!name) return studioAlert("请输入建筑名称");
  const type = document.getElementById("bType")?.value || "其他场所", desc = (document.getElementById("bDesc")?.value || "").trim();
  const characters = [...new Set(safeStrArr(document.getElementById("bChars")?.value || ""))], events = safeLineArr(document.getElementById("bEvents")?.value || "");
  const imgRef = (document.getElementById("bImageRef")?.value || "").trim(), locked = Boolean(document.getElementById("bLocked")?.checked);
  const isAmbient = Boolean(ensureAmbientToggleEl()?.checked);
  const w = safeInt(document.getElementById("bWidth")?.value, 2, 1, 6), h = safeInt(document.getElementById("bHeight")?.value, 2, 1, 5);
  const shapeCells = normalizeShapeCellsClient(editingBuildingShapeCells, w, h);
  const facilities = (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.readBuildingFacilities === "function") ? window.LivingWorldTransportUI.readBuildingFacilities() : undefined;

  if (!Array.isArray(cityObj.buildings)) cityObj.buildings = [];
  const list = cityObj.buildings;
  if (selectedBuildingId) {
    const idx = list.findIndex(b => b.id === selectedBuildingId); if (idx < 0) return;
    if (list.some(b => b.name === name && b.id !== selectedBuildingId)) return studioAlert(`本城已存在名为【${name}】的建筑！`);
    const old = list[idx], updated = { ...old, name, type, desc, characters, events, w, h };
    if (isAmbient) updated.is_ambient = true; else delete updated.is_ambient;
    if (shapeCells) updated.shape_cells = shapeCells; else delete updated.shape_cells;
    if (locked) updated.locked = true; else delete updated.locked;
    if (imgRef) updated.image_ref = imgRef; else delete updated.image_ref;
    if (facilities !== undefined) { if (facilities.length) updated.facilities = facilities; else delete updated.facilities; }
    let sizeConflict = false;
    if (old.layout) {
      const cand = normalizeBuildingLayout({ ...old.layout, w, h });
      if (cand && !isCityGridAreaOccupied(list, cand.x, cand.y, cand.w, cand.h, old.id, shapeCells, cityObj, type)) updated.layout = cand;
      else {
        const reloc = findFreeCityGridSlot(list, w, h, old.id, shapeCells, cityObj, type);
        if (reloc) updated.layout = reloc;
        else {
          sizeConflict = true;
          updated.layout = old.layout; updated.w = old.layout.w; updated.h = old.layout.h;
          if (old.shape_cells) updated.shape_cells = JSON.parse(JSON.stringify(old.shape_cells));
          else delete updated.shape_cells;
        }
      }
    }
    list[idx] = updated;
    if (sizeConflict) {
      setFormDirty("building", false); markPackDirty(); selectCityBuilding(selectedBuildingId, true);
      showToast("新尺寸/形状会与相邻建筑或地形冲突，已保留原尺寸与异形占位（其余属性已保存）。", "err");
      return;
    }
  } else {
    if (list.some(b => b.name === name)) return studioAlert(`本城已存在名为【${name}】的建筑，请点击列表卡片编辑。`);
    const newId = `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const item = { id: newId, name, type, desc, characters, events, w, h };
    if (isAmbient) item.is_ambient = true;
    if (shapeCells) item.shape_cells = shapeCells;
    if (locked) item.locked = true;
    if (imgRef) item.image_ref = imgRef;
    if (facilities && facilities.length) item.facilities = facilities;
    list.push(item); selectedBuildingId = newId;
  }
  setFormDirty("building", false); markPackDirty(); selectCityBuilding(selectedBuildingId, true);
  showToast(`已保存建筑「${name}」。`, "ok");
}

function toggleSelectedBuildingPlacement(targetId = null) {
  const cityObj = getActiveInteriorCityObj(), bId = targetId || selectedBuildingId;
  if (!cityObj || !bId) return showToast("请先选中一座建筑。", "err");
  const b = (cityObj.buildings || []).find(item => item.id === bId); if (!b) return;
  const w = safeInt(b.layout ? b.layout.w : b.w, 2, 1, 6), h = safeInt(b.layout ? b.layout.h : b.h, 2, 1, 5);
  if (b.layout) { delete b.layout; b.w = w; b.h = h; markPackDirty(); renderCityInterior(); }
  else {
    const slot = findFreeCityGridSlot(cityObj.buildings, w, h, b.id, b.shape_cells, cityObj, b.type);
    if (!slot) return showToast("城内网格空间不足（或被不可建地形阻挡），保留在待摆放列表。", "err");
    b.w = w; b.h = h; b.layout = slot; markPackDirty(); renderCityInterior();
  }
}

function autoPlaceCityBuildings(silent = false, relayoutAll = false) {
  const cityObj = getActiveInteriorCityObj();
  if (!cityObj || !Array.isArray(cityObj.buildings) || !cityObj.buildings.length) { if (!silent) showToast("当前城市还没有建筑。", "err"); return; }
  const targets = relayoutAll ? cityObj.buildings.filter(b => !b.locked) : cityObj.buildings.filter(b => !b.layout);
  if (!targets.length) { if (!silent) showToast("没有需要补摆的建筑。", "info"); return; }
  let placed = 0, skipped = 0;
  targets.forEach(b => {
    const bw = safeInt(b.w, 2, 1, 6), bh = safeInt(b.h, 2, 1, 5);
    const slot = findFreeCityGridSlot(cityObj.buildings, bw, bh, b.id, b.shape_cells, cityObj, b.type);
    if (slot) { b.layout = slot; placed += 1; } else skipped += 1;
  });
  if (placed > 0) { markPackDirty(); if (!silent) renderCityInterior(); }
  if (!silent) showToast(skipped > 0 ? `已补摆 ${placed} 座，${skipped} 座因空间或地形限制未摆入。` : `已自动补摆 ${placed} 座建筑！`, placed ? "ok" : "err");
}

/* Legacy city generator.

  const terrainCount = terrains.length;
  // ---- 3. Road network: procedurally generate sparse random layout ----
  const existingRoads = terrains.filter(t => t?.kind === "road");
  if (existingRoads.length === 0) {
    const mapW = CITY_GRID_COLS * CITY_CELL_SIZE, mapH = CITY_GRID_ROWS * CITY_CELL_SIZE;
    const baseTs = Date.now().toString(36);
    const seed = Math.random();
    
    // Procedural parameters: fewer, wider-spaced roads for more buildable space
    const hRoadCount = 2 + Math.floor(Math.random() * 1); // 2-3 horizontal roads
    const vRoadCount = 2 + Math.floor(Math.random() * 1); // 2-3 vertical roads
    const roadWidth = 20;
    
    // Generate horizontal roads at random positions, well-spaced
    const hRoads = [];
    for (let i = 0; i < hRoadCount; i++) {
      const minSpacing = 0.25; // Ensure roads don't overlap
      const position = 0.15 + (i / (hRoadCount - 1)) * 0.7 + (Math.random() - 0.5) * 0.08;
      const y = Math.max(mapH * 0.08, Math.min(mapH * 0.92, position * mapH));
      const isMajor = i === 0 || i === Math.floor(hRoadCount / 2);
      hRoads.push({ y, name: isMajor ? "主街" : `街道 ${i}` });
    }
    hRoads.sort((a, b) => a.y - b.y);
    
    // Generate vertical roads at random positions, well-spaced
    const vRoads = [];
    for (let i = 0; i < vRoadCount; i++) {
      const position = 0.15 + (i / (vRoadCount - 1)) * 0.7 + (Math.random() - 0.5) * 0.08;
      const x = Math.max(mapW * 0.08, Math.min(mapW * 0.92, position * mapW));
      const isMajor = i === 0 || i === Math.floor(vRoadCount / 2);
      vRoads.push({ x, name: isMajor ? "中央路" : `路 ${i}` });
    }
    vRoads.sort((a, b) => a.x - b.x);
    
    // Add horizontal roads as polyline
    for (let i = 0; i < hRoads.length; i++) {
      const road = hRoads[i];
      terrains.push({
        id: `road_h${i}_${baseTs}`,
        kind: "road", shape: "polyline", width: roadWidth, unbuildable: false,
        points: [[0, road.y], [mapW, road.y]],
        name: road.name
      });
    }
    
    // Add vertical roads as polyline
    for (let i = 0; i < vRoads.length; i++) {
      const road = vRoads[i];
      terrains.push({
        id: `road_v${i}_${baseTs}`,
        kind: "road", shape: "polyline", width: roadWidth, unbuildable: false,
        points: [[road.x, 0], [road.x, mapH]],
        name: road.name
      });
    }
  }

  // ---- 4. Greenery / landscape by climate ----
  const existingGreen = terrains.filter(t => ["forest", "pond", "stream"].includes(t?.kind));
  if (existingGreen.length === 0) {
    const mapW = 720, mapH = 480;
    const isWet = ["tropical", "oceanic", "monsoon"].includes(climate);
    const isDry = ["arid", "desert"].includes(climate);
    const greenCount = 1 + Math.floor(Math.random() * 2); // 1-3 green patches
    
    if (!isDry) {
      for (let i = 0; i < greenCount; i++) {
        const size = 40 + Math.random() * 50;
        const cx = 60 + Math.random() * (mapW - 120);
        const cy = 60 + Math.random() * (mapH - 120);
        const name = i === 0 ? "街头绿地" : (i === 1 ? "公园" : `绿化带 ${i}`);
        
        // Generate natural polygon shape using perturbed circle points
        const points = [];
        const segments = 12;
        for (let j = 0; j < segments; j++) {
          const angle = (j / segments) * Math.PI * 2;
          const radiusVariation = 0.6 + Math.random() * 0.4; // Add randomness to radius
          const r = size * radiusVariation;
          points.push([
            cx + r * Math.cos(angle),
            cy + r * Math.sin(angle)
          ]);
        }
        
        terrains.push({
          id: `grn_${i}_${Date.now().toString(36)}`,
          kind: "forest", shape: "polygon", width: 1, unbuildable: false, name,
          points
        });
      }
    }
    
    if (isWet) {
      const waterCount = 1 + Math.floor(Math.random() * 1); // 1-2 water patches
      for (let i = 0; i < waterCount; i++) {
        const w = 70 + Math.random() * 60;
        const h = 50 + Math.random() * 40;
        const cx = 100 + Math.random() * (mapW - 200);
        const cy = 120 + Math.random() * (mapH - 200);
        const name = i === 0 ? "城中水池" : `水渠 ${i}`;
        
        // Generate natural water polygon
        const points = [];
        const segments = 8;
        for (let j = 0; j < segments; j++) {
          const angle = (j / segments) * Math.PI * 2;
          const radiusVariation = 0.7 + Math.random() * 0.3;
          const rx = w * radiusVariation;
          const ry = h * radiusVariation;
          points.push([
            cx + rx * Math.cos(angle),
            cy + ry * Math.sin(angle)
          ]);
        }
        
        terrains.push({
          id: `pond_${i}_${Date.now().toString(36)}`,
          kind: "pond", shape: "polygon", width: 1, unbuildable: true, name,
          points
        });
      }
    }
  }

  cityObj.buildings.push(...newBuildings);
  const pendingBuildings = cityObj.buildings.filter(building => !building.layout && !building.locked);
  pendingBuildings.sort((a, b) => b.w * b.h - a.w * a.h);
  
  console.log("待摆放建筑数:", pendingBuildings.length);
  let unplaced = 0, placed = 0;
  
  for (const building of pendingBuildings) {
    const width = safeInt(building.w, 2, 1, 6), height = safeInt(building.h, 2, 1, 5);
    console.log(`摆放: ${building.name} (${width}×${height})`);
    let slot = findFreeCityGridSlot(cityObj.buildings, width, height, building.id, building.shape_cells, cityObj, building.type);
    if (!slot && (building.is_ambient || /^b_amb_/.test(building.id)) && !building.shape_cells?.length) {
      slot = findFreeCityGridSlot(cityObj.buildings, 1, 1, building.id, null, cityObj, building.type);
      if (slot) building.w = building.h = 1;
    }
    if (slot) {
      building.layout = slot;
      placed += 1;
    } else {
      unplaced += 1;
    }
  }
  const addedTerrain = terrains.length - terrainCount;
  if (newBuildings.length || addedTerrain || placed) markPackDirty();
  renderCityInterior();
  
  console.log("=== 一键整城生成完成 ===");
  console.log("新增建筑:", newBuildings.length);
  console.log("新增地形:", addedTerrain);
  console.log("已摆放:", placed);
  console.log("待摆放:", unplaced);
  
  if (!newBuildings.length && !addedTerrain && !placed && !unplaced) return showToast("本城已有生成内容。", "info");
  const pending = unplaced ? `，${unplaced} 座待摆放` : "";
  showToast(`新增 ${newBuildings.length} 座建筑、${addedTerrain} 个地形要素，已摆上地图 ${placed} 座${pending}。`, unplaced ? "info" : "ok");
}
*/

function cityRouteLinks(city) {
  const wc = pack?.world_config || {};
  const meta = pack?.pack_meta || {};
  const setting = `${meta.world_template || ""} ${meta.geography || ""} ${meta.world_style || ""}`;
  return (wc.routes || []).filter(route => route.from === city.name || route.to === city.name).flatMap(route => {
    const outgoing = route.from === city.name;
    const peer = outgoing ? route.to : route.from;
    const services = (route.services || []).filter(service => service && service.enabled !== false).map(service => typeof service === "string" ? service : service.mode_id).filter(Boolean);
    return (services.length ? services : [""]).map(id => {
      const mode = (wc.transport_modes || []).find(item => item.id === id);
      const terrain = mode?.route_type || route.route_type || "land";
      const detail = `${id} ${mode?.name || ""} ${terrain}`;
      const tags = outgoing ? mode?.required_origin_facilities : mode?.required_dest_facilities;
      const special = /warp|jump|stellar|starship|跃迁|星舰/u.test(detail) || terrain === "air" && /stellar|deep_space/u.test(setting) ? "星港"
        : /airship|空艇|飞艇/u.test(detail) || terrain === "air" && /fantasy|sky_islands/u.test(setting) ? "空艇泊位"
        : /rail|train|铁路|列车|高铁/u.test(detail) ? "高铁站"
        : terrain === "sea" ? /ancient/u.test(setting) ? "官渡码头" : /fantasy/u.test(setting) ? "远洋帆船港" : "客运码头"
        : terrain === "air" ? "机场" : /ancient|fantasy|xianxia/u.test(setting) ? "驿站" : "公路服务区";
      return { peer, label: mode?.name || special, tags: Array.isArray(tags) && tags.length ? tags : [special] };
    });
  });
}

function cityNameMaker(city, used) {
  const style = `${pack?.pack_meta?.world_template || ""} ${pack?.pack_meta?.era || ""} ${pack?.pack_meta?.world_style || ""}`;
  const lexicon = [
    [/stellar|interstellar|space|星际/u, "星环 星帆 晨星 银轨 苍穹 天幕 曙光 远航"],
    [/xianxia|cultivation|仙侠/u, "听剑 凌霄 洗尘 栖云 望仙 照月 悬泉 归鹤"],
    [/wasteland|废土/u, "余烬 铁砂 风箱 拾荒 晨哨 旧轨 再生 红锈"],
    [/scifi|future|未来/u, "光栅 脉冲 晶格 流光 零点 镜面 智造 极光"],
    [/ancient|古代/u, "柳桥 铜驼 青瓦 桂雨 望春 碧梧 照影 长乐"],
    [/fantasy|奇幻/u, "月桂 白塔 铃兰 晨钟 银叶 赤枫 琥珀 风歌"]
  ];
  const stems = (lexicon.find(([pattern]) => pattern.test(style))?.[1] || "梧桐 槐安 白榆 望江 书院 银杏 晨光 云杉").split(" ");
  const context = `${city.name} ${city.region || ""} ${city.climate || ""} ${city.desc || ""}`;
  if (/海|港|coastal/u.test(context)) stems.unshift("潮汐", "听涛", "归帆");
  else if (/沙|荒漠|arid/u.test(context)) stems.unshift("鸣沙", "清泉", "驼铃");
  else if (/雪|冰|polar/u.test(context)) stems.unshift("凝霜", "晴雪", "冰湖");
  const serials = new Map();
  return (suffix, isRoad = false) => {
    let serial = serials.get(suffix) || 0;
    let name;
    do {
      const i = serial++;
      const group = Math.floor(i / stems.length);
      name = window.LivingWorldCityEngine.nameFromStem(stems[i % stems.length], suffix, group, isRoad, city.name);
    } while (used.has(name));
    serials.set(suffix, serial);
    used.add(name);
    return name;
  };
}

function cityLandscapeCount(terrains) {
  return (terrains || []).filter(item => item?.points?.length >= (item.shape === "polygon" ? 3 : 2)
    && item.kind !== "road" && item.kind !== "bridge").length;
}

function buildCityGenerationDraft(city, worldStyle, reroll = false, roadsOnly = false) {
  const originalBuildings = Array.isArray(city.buildings) ? city.buildings.filter(Boolean) : [];
  const originalTerrains = Array.isArray(city.city_terrains) ? city.city_terrains.filter(Boolean) : [];
  const landmarks = [...new Set(safeStrArr(city.landmarks))];
  const protectedNames = new Set(landmarks);
  const desc = String(city.desc || "");
  // Keep the fingerprint in the ID so it survives existing save and import normalization.
  const terrainSignature = terrain => makeSimpleHashHex(JSON.stringify([
    terrain.kind, terrain.shape, terrain.name, Number(terrain.width), Boolean(terrain.unbuildable), terrain.points
  ]));
  const houseSignature = building => makeSimpleHashHex(JSON.stringify([
    building.name, building.type, building.desc || "", building.w, building.h,
    building.layout?.x, building.layout?.y, building.layout?.w, building.layout?.h
  ]));
  const isReplaceableHouse = building => building.is_ambient && !building.source_landmark && !building.locked
    && !protectedNames.has(building.name) && !desc.includes(building.name)
    && !building.image_ref && !building.shape_cells?.length && !building.floors?.length
    && !building.events?.length && !building.characters?.length && !building.facilities?.length
    && /^b_amb_gen_/u.test(building.id) && building.id.endsWith("_" + houseSignature(building));
  const isReplaceableTerrain = terrain => terrain && (
    (/^ct_gen_(?:road(?:_bridge)?|green(?:_riv)?|riv)_/u.test(terrain.id) && terrain.id.endsWith("_" + terrainSignature(terrain)))
    || /^ct_(?:\d+_(?:road_h|road_v)|road_[hv]\d?_|riv_|plaza_|park_|garden_)/u.test(String(terrain.id || ""))
  );
  const buildings = originalBuildings.filter(building => roadsOnly || !reroll || !isReplaceableHouse(building)).map(building => ({ ...building }));
  const terrains = originalTerrains.filter(terrain => !reroll || !isReplaceableTerrain(terrain)
    || (roadsOnly && !["road", "bridge"].includes(terrain.kind)));
  const required = new Map(landmarks.map(name => [name, ""]));
  const uncertain = new Set();
  const nameFor = cityNameMaker(city, new Set([...landmarks, ...buildings.map(item => item.name), ...terrains.map(item => item.name)]));
  const catalog = {
    ancient: { homes: ["民居", "茶铺", "客栈", "工坊"], landmarks: ["钟鼓楼", "巡检司", "书院", "驿馆"] },
    modern: { homes: ["住宅", "杂货铺", "咖啡馆", "修理铺"], landmarks: ["市政厅", "公共图书馆", "文化馆", "社区诊所"] },
    fantasy: { homes: ["民居", "草药铺", "旅店", "符文工坊"], landmarks: ["公会堂", "法师塔", "神殿", "炼金工坊"] },
    scifi: { homes: ["住宅舱", "零件铺", "补给站", "维修间"], landmarks: ["调度塔", "能源站", "实验中心", "医疗舱"] }
  };
  const theme = hasOwnProp(catalog, worldStyle) ? catalog[worldStyle] : catalog.modern;
  const homeTypes = [...theme.homes, ...({
    ancient: ["布庄", "酒肆", "纸墨铺", "绣坊"], fantasy: ["炼金铺", "吟游馆", "卷轴店", "驿舍"],
    scifi: ["芯片铺", "充能站", "数据书店", "温室舱"], xianxia: ["丹坊", "灵茶馆", "剑庐", "符箓铺"],
    wasteland: ["修配棚", "换物铺", "净水站", "拾遗社"]
  }[worldStyle] || ["花店", "烘焙坊", "旧书店", "早餐铺"])];
  const types = [
    [/学校|书院|学堂|图书馆|文化馆/, "文教场所", 2, 2],
    [/矿场|矿务|车间|货运|工坊|仓库/, "工商业设施", 3, 2],
    [/神殿|寺庙|道观|教堂|神社|宗教/, "宗教场所", 2, 2],
    [/医院|诊所|医疗/, "医疗设施", 2, 2],
    [/车站|码头|渡口|驿馆|飞空港|航天港/, "交通枢纽", 3, 2],
    [/市政厅|衙门|议会|公会|控制塔|调度塔|钟鼓楼/, "公共设施", 2, 2],
    [/研究所|实验|能源|法师塔/, "特色设施", 2, 2]
  ];
  const buildingSuffix = /(?:学校|小学|中学|大学|学院|书院|学堂|图书馆|文化馆|矿场|车间|工坊|仓库|神殿|寺庙|道观|教堂|神社|医院|诊所|医疗舱|车站|码头|渡口|驿站|驿馆|飞空港|航天港|市政厅|衙门|公会堂|实验室|研究所|能源站|大楼|分院|灯塔|广场|钟楼|旅馆|客栈|市场|邮局|商店|小店|塔|楼|馆|厂|宫|府)$/u;
  const clauses = desc.split(/[。！？；\n]|[，,]\s*(?:但是|不过|但)(?=(?:城|镇|这里|附近|另|仍有|有|设有|建有))/u);
  for (const sentence of clauses) {
    const questionable = /没有|并无|从未|未建|未完工|拟建|计划|打算|未来|传闻|可能|曾经|已拆|原址|不存在/u.test(sentence);
    let listing = false;
    for (const part of sentence.split(/[，,、]|(?:以及|还有)|(?<=[校馆院场楼店站厂塔庙堂所])和/u)) {
      const quoted = [...part.matchAll(/[「『“《]([^」』”》]{2,40})[」』”》]/gu)]
        .map(match => match[1].trim())
        .filter(name => buildingSuffix.test(name) || /(?:名为|叫作|称为)/u.test(part) && /建筑|店|馆|塔|楼|站|设施/u.test(part));
      const phrase = part.match(/(?:设有|建有|坐落着|开设了|拥有|有)\s*(?:一[座栋家间所处])?\s*([\p{L}\p{N}· \-]{2,32})/u)?.[1]?.trim();
      const located = part.match(/^([\p{L}\p{N}· \-]{2,32})(?:位于|坐落在)/u)?.[1]?.trim();
      const listed = listing ? part.trim().replace(/^一[座栋家间所处]/u, "") : "";
      const name = phrase || located || listed;
      const names = quoted.length ? quoted : name && buildingSuffix.test(name)
        && !/^(?:很多|许多|诸多|不少|各类|各种|多[座家栋])/u.test(name) ? [name] : [];
      listing = Boolean(names.length);
      for (const name of names) {
        if (questionable) uncertain.add(name);
        else if (!required.has(name) || !required.get(name)) required.set(name, sentence);
      }
    }
  }

  const targetSize = city.grid_size || window.LivingWorldCityEngine?.suggestSize?.(city, worldStyle) || { cols: 18, rows: 12 };
  const cols = safeInt(Math.max(targetSize.cols, ...buildings.map(b => b.layout ? b.layout.x + b.layout.w : 0)), CITY_GRID_COLS, 12, 28);
  const rows = safeInt(Math.max(targetSize.rows, ...buildings.map(b => b.layout ? b.layout.y + b.layout.h : 0)), CITY_GRID_ROWS, 8, 18), size = CITY_CELL_SIZE;
  const area = cols * rows;
  const shuffle = list => {
    for (let index = list.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [list[index], list[swap]] = [list[swap], list[index]];
    }
    return list;
  };
  const choose = values => values[Math.floor(Math.random() * values.length)];
  const cell = (x, y) => y * cols + x;
  const neighbors = index => {
    const x = index % cols, y = Math.floor(index / cols);
    return [x > 0 ? index - 1 : -1, x + 1 < cols ? index + 1 : -1,
      y > 0 ? index - cols : -1, y + 1 < rows ? index + cols : -1].filter(next => next >= 0);
  };
  const ids = new Set([...originalBuildings, ...originalTerrains].filter(Boolean).map(item => item.id));
  const stamp = Date.now().toString(36);
  let serial = 0;
  const nextId = prefix => {
    let id;
    do { id = prefix + stamp + "_" + serial++; } while (ids.has(id));
    ids.add(id);
    return id;
  };
  const addTerrain = terrain => {
    terrain.points = terrain.points.map(([x, y]) => [Math.round(x), Math.round(y)]);
    terrain.id += "_" + terrainSignature(terrain);
    terrains.push(terrain);
  };
  const occupied = new Set();
  for (const building of buildings) {
    for (const [x, y] of getCityBuildingOccupiedCells(building)) {
      if (x >= 0 && y >= 0 && x < cols && y < rows) occupied.add(cell(x, y));
    }
  }
  const roadCells = new Set();
  const reserved = new Set();
  const waterCells = new Set();
  const isRoad = terrain => terrain.kind === "road" || terrain.kind === "bridge";
  for (const terrain of terrains) {
    if (!terrain || !Array.isArray(terrain.points) || terrain.points.length < 2) continue;
    const polygon = terrain.shape === "polygon";
    const pad = polygon ? 0 : Math.max(0, Number(terrain.width) || 20) / 2;
    const target = isRoad(terrain) ? roadCells : reserved;
    for (let index = 0; index < area; index += 1) {
      const x = (index % cols) * size, y = Math.floor(index / cols) * size;
      const right = x + size + pad, bottom = y + size + pad;
      let inside = false, intersects = false;
      const points = terrain.points;
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i], b = points[(i + 1) % points.length];
        if (polygon && (a[1] > y + size / 2) !== (b[1] > y + size / 2)
            && x + size / 2 < a[0] + (b[0] - a[0]) * (y + size / 2 - a[1]) / (b[1] - a[1])) inside = !inside;
        if (!polygon && i === points.length - 1) break;
        // Clip each segment against the plot, expanded by the road or water width.
        let start = 0, end = 1;
        for (const [from, to, minimum, maximum] of [[a[0], b[0], x - pad, right], [a[1], b[1], y - pad, bottom]]) {
          const step = to - from;
          if (!step) {
            if (from < minimum || from > maximum) { start = 1; end = 0; }
          } else {
            const low = (minimum - from) / step, high = (maximum - from) / step;
            start = Math.max(start, Math.min(low, high));
            end = Math.min(end, Math.max(low, high));
          }
        }
        if (start <= end) { intersects = true; break; }
      }
      if (inside || intersects) {
        target.add(index);
        if (["pond", "stream", "river"].includes(terrain.kind)) waterCells.add(index);
      }
    }
  }

  const middleX = Math.floor(cols * 0.5), middleY = Math.floor(rows * 0.5);
  const west = Math.round(cols * 0.25), east = Math.round(cols * 0.75);
  const north = Math.round(rows * 0.25), south = Math.round(rows * 0.75);
  const templates = [
    { name: "滨水双岸多桥型", river: [[0, middleY], [cols - 1, middleY]], paths: [
      [[0, north], [cols - 1, north]], [[0, south], [cols - 1, south]],
      [[west, 0], [west, rows - 1]], [[east, 0], [east, rows - 1]],
      [[middleX, north], [middleX, south]], [[west, 0], [east, 0]]
    ] },
    { name: "环状放射型", paths: [
      [[west, north], [east, north], [east, south], [west, south], [west, north]],
      [[0, middleY], [west, middleY]], [[east, middleY], [cols - 1, middleY]],
      [[middleX, 0], [middleX, rows - 1]], [[west, middleY], [east, middleY]]
    ] },
    { name: "错落分级现代型", paths: [
      [[0, north], [middleX, north], [middleX, middleY], [cols - 1, middleY]],
      [[west, 0], [west, south]], [[east, north], [east, rows - 1]],
      [[west - 2, south], [east, south]], [[east, north], [cols - 1, north]]
    ] },
    { name: "双广场组团型", plazas: [[west - 3, north, west, north + 3], [east, south - 3, east + 3, south]], paths: [
      [[0, north], [west, north], [west, middleY], [middleX, middleY], [east, middleY], [east, south], [cols - 1, south]],
      [[west, 0], [west, north]], [[east, south], [east, rows - 1]],
      [[middleX, 0], [middleX, rows - 1]], [[middleX, north], [cols - 1, north]], [[0, south], [middleX, south]]
    ] },
    { name: "轴线长廊型", plazas: [[west, middleY - 3, east, middleY]], paths: [
      [[0, middleY], [cols - 1, middleY]],
      [[west, middleY], [west, rows - 1]], [[east, middleY], [east, rows - 1]],
      [[middleX, 0], [middleX, middleY]], [[west, south], [east, south]], [[middleX, north], [cols - 1, north]]
    ] },
    { name: "蜿蜒小镇型", paths: [
      [[0, middleY], [west, north], [middleX, south - 1], [east, middleY - 1], [cols - 1, south]],
      [[west, north], [west, 0]], [[middleX, south - 1], [middleX, rows - 1]],
      [[east, middleY - 1], [east, 0]], [[west, 0], [east, 0]], [[middleX, south - 1], [east, south - 1], [east, rows - 1]]
    ] }
  ];
  const hadRoads = roadCells.size > 0;
  let templateName = hadRoads ? "沿用现有路网" : "沿地形布置";
  let lastLayoutTemplate = city._lastLayoutTemplate;
  if (!hadRoads || reroll) {
    const flipX = Math.random() < 0.5, flipY = Math.random() < 0.5;
    const transform = ([x, y]) => [flipX ? cols - 1 - x : x, flipY ? rows - 1 - y : y];
    const prevName = String(city._lastLayoutTemplate || "");
    const start = (templates.findIndex(item => item.name === prevName) + 1) % templates.length;
    const shuffledOpts = [...templates.slice(start), ...templates.slice(0, start)];
    const options = shuffledOpts.map(template => ({
      name: template.name,
      paths: template.paths.map(path => path.map(transform)),
      river: Array.isArray(template.river) ? template.river.map(transform) : null,
      plazas: template.plazas || []
    }));
    let best = null;
    const pairs = points => points.slice(1).map((point, i) => [points[i], point]);
    const oldSegments = terrains.filter(item => item.kind === "road" && item.points?.length > 1)
      .flatMap(item => pairs(item.points.map(([x, y]) => [x / size - 0.5, y / size - 0.5])));
    const tooClose = ([[ax, ay], [bx, by]], [[cx, cy], [dx, dy]]) => {
      const len = Math.hypot(bx - ax, by - ay), other = Math.hypot(dx - cx, dy - cy);
      if (!len || !other) return false;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      if (Math.abs(ux * (dy - cy) - uy * (dx - cx)) / other > 0.12) return false;
      const along = (x, y) => (x - ax) * ux + (y - ay) * uy;
      const cross = (x, y) => (y - ay) * ux - (x - ax) * uy;
      const p = along(cx, cy), q = along(dx, dy);
      const lo = Math.max(0, Math.min(p, q)), hi = Math.min(len, Math.max(p, q));
      if (hi - lo < 0.75) return false;
      const at = pos => cross(cx, cy) + (cross(dx, dy) - cross(cx, cy)) * (pos - p) / (q - p);
      const first = at(lo), last = at(hi);
      return first * last <= 0 || Math.min(Math.abs(first), Math.abs(last)) < 1.55;
    };
    for (const option of options) {
      const connected = new Set(roadCells);
      const additions = [];
      const accepted = [...oldSegments];
      const candidates = [];
      for (const points of option.paths) {
        const route = new Set();
        for (let i = 1; i < points.length; i += 1) {
          const [fromX, fromY] = points[i - 1], [toX, toY] = points[i];
          const length = Math.max(1, 2 * Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY)));
          for (let step = 0; step <= length; step += 1) {
            route.add(cell(Math.round(fromX + (toX - fromX) * step / length), Math.round(fromY + (toY - fromY) * step / length)));
          }
        }
        const routeCells = [...route];
        if (!routeCells.some(index => occupied.has(index) || reserved.has(index))) candidates.push({ points, routeCells });
      }
      for (let pass = 0; pass < candidates.length; pass += 1) {
        const count = additions.length;
        for (const { points, routeCells } of candidates) {
          if (routeCells.every(index => connected.has(index))
              || (connected.size && !routeCells.some(index => connected.has(index)))) continue;
          const segments = pairs(points);
          if (segments.some((segment, i) => [...accepted, ...segments.slice(0, i)].some(other => tooClose(segment, other)))) continue;
          additions.push(points);
          accepted.push(...segments);
          routeCells.forEach(index => connected.add(index));
        }
        if (count === additions.length) break;
      }
      if (additions.length && (!best || additions.length > best.additions.length)) best = { option, connected, additions };
      if (additions.length === option.paths.length) break;
    }
    if (best) {
      templateName = hadRoads ? best.option.name + " · 接驳旧街" : best.option.name;
      lastLayoutTemplate = best.option.name;
      best.connected.forEach(index => roadCells.add(index));
      if (!hadRoads && best.option.river && !waterCells.size) {
        const rPts = best.option.river;
        let riverBlocked = false;
        const riverCellSet = new Set();
        for (let i = 1; i < rPts.length; i += 1) {
          const [rx0, ry0] = rPts[i - 1], [rx1, ry1] = rPts[i];
          const steps = Math.max(1, Math.abs(rx1 - rx0) + Math.abs(ry1 - ry0));
          for (let s = 0; s <= steps; s += 1) {
            const cIdx = cell(Math.round(rx0 + (rx1 - rx0) * s / steps), Math.round(ry0 + (ry1 - ry0) * s / steps));
            if (occupied.has(cIdx)) riverBlocked = true;
            riverCellSet.add(cIdx);
          }
        }
        if (!riverBlocked) {
          riverCellSet.forEach(cIdx => { reserved.add(cIdx); waterCells.add(cIdx); });
          addTerrain({ id: nextId("ct_gen_green_riv_"), name: nameFor("溪"), kind: "stream", shape: "polyline",
            points: rPts.map(([x, y]) => [(x + 0.5) * size, (y + 0.5) * size]), width: 16, unbuildable: true });
        }
      }
      if (!hadRoads && best.additions.includes(best.option.paths[0])) for (const [left, top, right, bottom] of best.option.plazas) {
        const [x1, y1] = transform([left, top]), [x2, y2] = transform([right, bottom]);
        const leftEdge = Math.min(x1, x2) + 1, rightEdge = Math.max(x1, x2);
        const topEdge = Math.min(y1, y2) + 1, bottomEdge = Math.max(y1, y2);
        const square = [];
        for (let y = topEdge; y < bottomEdge; y += 1) {
          for (let x = leftEdge; x < rightEdge; x += 1) square.push(cell(x, y));
        }
        if (!square.length || square.some(i => occupied.has(i) || reserved.has(i) || roadCells.has(i))) continue;
        square.forEach(i => reserved.add(i));
        const box = [[leftEdge, topEdge], [rightEdge, topEdge], [rightEdge, bottomEdge], [leftEdge, bottomEdge]];
        addTerrain({ id: nextId("ct_gen_green_"), name: nameFor("广场"), kind: "plaza", shape: "polygon", width: 2, unbuildable: true,
          points: box.map(([x, y]) => [(x + (x === leftEdge ? 0.12 : -0.12)) * size, (y + (y === topEdge ? 0.12 : -0.12)) * size]) });
      }
      best.additions.forEach((points, index) => {
        const name = nameFor(index ? ["街", "巷", "路"][index % 3] : "大道", true);
        addTerrain({ id: nextId("ct_gen_road_"), name, kind: "road", shape: "polyline",
          points: points.map(([x, y]) => [(x + 0.5) * size, (y + 0.5) * size]),
          width: index < 2 ? 22 : 18, unbuildable: true });
      });
    }
  }
  // A dense existing city may only have space for a short local street.
  if (!roadCells.size) {
    for (const index of shuffle(Array.from({ length: area }, (_, i) => i))) {
      if (occupied.has(index) || reserved.has(index)) continue;
      const next = neighbors(index).find(candidate => !occupied.has(candidate) && !reserved.has(candidate));
      if (next === undefined) continue;
      roadCells.add(index); roadCells.add(next);
      addTerrain({ id: nextId("ct_gen_road_"), name: nameFor("巷", true), kind: "road", shape: "polyline",
        points: [index, next].map(i => [(i % cols + 0.5) * size, (Math.floor(i / cols) + 0.5) * size]),
        width: 16, unbuildable: true });
      break;
    }
  }

  const generatedRoads = terrains.filter(terrain => terrain?.kind === "road" && !originalTerrains.includes(terrain));
  const waterways = terrains.filter(terrain => terrain && ["river", "stream"].includes(terrain.kind) && terrain.shape !== "polygon" && Array.isArray(terrain.points));
  for (const road of generatedRoads) {
    for (const water of waterways) {
      for (let roadPart = 1; roadPart < road.points.length; roadPart += 1) {
        const [rx1, ry1] = road.points[roadPart - 1], [rx2, ry2] = road.points[roadPart];
        for (let waterPart = 1; waterPart < water.points.length; waterPart += 1) {
          const [wx1, wy1] = water.points[waterPart - 1], [wx2, wy2] = water.points[waterPart];
          const denominator = (rx1 - rx2) * (wy1 - wy2) - (ry1 - ry2) * (wx1 - wx2);
          if (Math.abs(denominator) < 0.001) continue;
          const roadCross = ((rx1 - wx1) * (wy1 - wy2) - (ry1 - wy1) * (wx1 - wx2)) / denominator;
          const waterCross = ((rx1 - wx1) * (ry1 - ry2) - (ry1 - wy1) * (rx1 - rx2)) / denominator;
          if (roadCross < 0 || roadCross > 1 || waterCross < 0 || waterCross > 1) continue;
          const cx = rx1 + roadCross * (rx2 - rx1), cy = ry1 + roadCross * (ry2 - ry1);
          const length = Math.max(1, Math.hypot(rx2 - rx1, ry2 - ry1));
          const radius = Math.max(16, (Number(water.width) || 14) * 0.65);
          const halfX = (rx2 - rx1) / length * radius, halfY = (ry2 - ry1) / length * radius;
          if (terrains.some(item => item.kind === "bridge" && item.points?.length === 2 && Math.hypot((item.points[0][0] + item.points[1][0]) / 2 - cx, (item.points[0][1] + item.points[1][1]) / 2 - cy) < 3)) continue;
          addTerrain({ id: nextId("ct_gen_road_bridge_"), name: nameFor("桥"), kind: "bridge", shape: "polyline",
            points: [[cx - halfX, cy - halfY], [cx + halfX, cy + halfY]], width: Math.max(18, Number(road.width) || 16), unbuildable: false });
        }
      }
    }
  }

  if (roadsOnly) return { city: { city_terrains: terrains }, templateName, lastLayoutTemplate };
  const frontage = new Set([...roadCells].flatMap(neighbors).filter(index => !roadCells.has(index)));
  const plots = shuffle(Array.from({ length: area }, (_, i) => i));
  const names = new Set(buildings.map(building => building.name));
  const canUse = index => !occupied.has(index) && !reserved.has(index) && !roadCells.has(index);
  const footprint = (index, w, h) => {
    if (index % cols + w > cols || Math.floor(index / cols) + h > rows) return [];
    return Array.from({ length: w * h }, (_, i) => index + i % w + Math.floor(i / w) * cols);
  };
  const find = (w, h, shape, preference = "", requireFront = false) => {
    let best = null, bestScore = -Infinity;
    for (const index of plots) {
      const full = footprint(index, w, h);
      const used = full.length && shape ? shape.map(([dx, dy]) => index + dy * cols + dx) : full;
      if (!used.length || !used.every(canUse)) continue;
      const fronts = used.filter(i => frontage.has(i)).length;
      if (requireFront && !fronts) continue;
      const x = index % cols + w / 2, y = Math.floor(index / cols) + h / 2;
      let score = fronts * 3 + (fronts ? Math.max(...used.map(i => neighbors(i).filter(n => roadCells.has(n)).length)) : 0);
      if (/城北|北部|北侧/u.test(preference)) score -= y * 2;
      if (/城南|南部|南侧/u.test(preference)) score += y * 2;
      if (/城西|西部|西侧/u.test(preference)) score -= x * 2;
      if (/城东|东部|东侧/u.test(preference)) score += x * 2;
      if (/沿河|河边|河畔/u.test(preference)) {
        score += used.some(i => neighbors(i).some(n => waterCells.has(n))) ? 18 : 0;
      }
      if (score > bestScore) { bestScore = score; best = [index, used]; }
    }
    return best;
  };
  const place = (building, slot) => {
    const [index, used] = slot;
    building.layout = { x: index % cols, y: Math.floor(index / cols), w: building.w, h: building.h };
    used.forEach(i => occupied.add(i));
  };
  // 先留出街区景观，再安置待摆建筑；碎片空地可布置单格或窄条景观。
  const landscapeCount = cityLandscapeCount(terrains);
  const districtGarden = ({ ancient: "courtyard", fantasy: "herb_garden", scifi: "atrium" })[worldStyle] || "garden";
  const landscapePool = ["park", districtGarden, "plaza", "pond", "tree", "forest"];
  const landscapeNames = { park: "公园", garden: "街心花园", courtyard: "街心庭院", herb_garden: "药草园",
    atrium: "中庭花园", plaza: "喷泉广场", pond: "水景池", tree: "行道树带", forest: "城郊林" };
  const desiredLandscapes = Math.min(12, Math.max(6, Math.round(4 + area / 60)));
  for (let i = landscapeCount; i < desiredLandscapes; i += 1) {
    const kind = landscapePool[(i - landscapeCount) % landscapePool.length];
    const layouts = kind === "tree" ? [[3, 1], [1, 3], [2, 1], [1, 2], [1, 1]] : [[2, 2], [2, 1], [1, 2], [1, 1]];
    const preference = kind === "forest" ? "城北" : "";
    const space = plots.filter(canUse).length;
    for (const [w, h] of layouts) {
      if (w * h > Math.max(1, space - (desiredLandscapes - i - 1))) continue;
      const slot = find(w, h, null, preference, kind === "tree") || find(w, h, null, preference);
      if (!slot) continue;
      const [spot, used] = slot;
      const x = spot % cols, y = Math.floor(spot / cols);
      const inset = kind === "tree" ? 0.22 : 0.09;
      const outline = ["pond", "forest", "park"].includes(kind)
        ? Array.from({ length: 12 }, (_, n) => {
          const angle = n * Math.PI / 6, radius = 0.9 + 0.1 * Math.cos(angle * 3 + i);
          return [w / 2 + (w / 2 - inset) * radius * Math.cos(angle), h / 2 + (h / 2 - inset) * radius * Math.sin(angle)];
        })
        : [[inset, inset], [w - inset, inset], [w - inset, h - inset], [inset, h - inset]];
      addTerrain({ id: nextId("ct_gen_green_"), name: nameFor(landscapeNames[kind]), kind, shape: "polygon", width: 2,
        unbuildable: true, points: outline.map(([dx, dy]) => [(x + dx) * size, (y + dy) * size]) });
      used.forEach(index => reserved.add(index));
      break;
    }
  }

  const existingNamed = new Map(buildings.map(building => [building.name, building]));
  for (const [name, context] of required) {
    uncertain.delete(name);
    if (existingNamed.has(name)) continue;
    const [, type, w, h] = types.find(([pattern]) => pattern.test(name)) || [null, "地标建筑", 2, 2];
    buildings.push({ id: nextId("b_lm_"), name, type, w, h, desc: context, source_landmark: true });
    names.add(name);
  }
  for (const building of buildings.filter(item => !item.layout && !item.locked).sort((a, b) =>
    Number(required.has(b.name)) - Number(required.has(a.name)) || Number(Boolean(a.is_ambient)) - Number(Boolean(b.is_ambient)) || b.w * b.h - a.w * a.h)) {
    const w = safeInt(building.w, 2, 1, 6), h = safeInt(building.h, 2, 1, 5);
    const shape = normalizeShapeCellsClient(building.shape_cells, w, h);
    const slot = find(w, h, shape, required.get(building.name));
    if (slot) { building.w = w; building.h = h; place(building, slot); }
  }
  const contextPlaces = /矿|采掘/u.test(city.name + desc) ? ["矿务所", "货运站"] : [];
  const candidates = shuffle([...contextPlaces, ...theme.landmarks].map(nameFor)).filter(name => !names.has(name));
  let existingHighlights = buildings.filter(building => /^(?:b_gen_spot_|b_fac_)/u.test(building.id)).length;
  const desiredHighlights = Math.min(3, 1 + Math.floor(frontage.size / 30));
  for (const name of candidates) {
    if (existingHighlights >= desiredHighlights) break;
    const [, type, w, h] = types.find(([pattern]) => pattern.test(name)) || [null, "公共设施", 2, 2];
    const slot = find(w, h, null, "", true);
    if (!slot) continue;
    const building = { id: nextId("b_gen_spot_"), name, type, w, h, desc: city.name + "的" + name, source_landmark: true };
    place(building, slot); buildings.push(building); names.add(name);
    existingHighlights += 1;
  }

  const links = cityRouteLinks(city);
  for (const tag of new Set(links.flatMap(link => link.tags))) {
    let hub = buildings.find(building => !building.is_ambient && (building.name.includes(tag) || building.facilities?.some(item => (typeof item === "string" ? item : item?.tag || item?.name) === tag)));
    if (!hub) {
      const preference = /港|码头/u.test(tag) ? "河畔" : "";
      const wideSlot = find(3, 2, null, preference, true), slot = wideSlot || find(2, 2, null, preference, true) || find(2, 2, null, preference);
      if (slot) {
        hub = { id: nextId("b_route_hub_"), name: nameFor(tag), type: "交通枢纽",
          w: wideSlot ? 3 : 2, h: 2, desc: `${city.name}的${tag}，服务于${links.filter(link => link.tags.includes(tag)).map(link => link.peer).join("、")}。`, source_landmark: true };
        place(hub, slot); buildings.push(hub); names.add(hub.name);
      }
    }
    if (hub) {
      hub.facilities = Array.isArray(hub.facilities) ? [...hub.facilities] : [];
      const have = new Set(hub.facilities.map(item => typeof item === "string" ? item : item?.tag || item?.name));
      if (!have.has(tag)) hub.facilities.push({ tag, name: tag, enabled: true });
    }
  }

  const innerPlots = new Set([...frontage].flatMap(neighbors).filter(index => !roadCells.has(index) && !frontage.has(index)));
  const streetPlots = plots.filter(index => frontage.has(index));
  const rearPlots = plots.filter(index => innerPlots.has(index));
  for (const index of [...streetPlots, ...rearPlots]) {
    if (!canUse(index)) continue;
    const inner = innerPlots.has(index);
    const dimensions = inner ? [[2, 2], ...shuffle([[2, 1], [1, 2]])] : [...shuffle([[2, 2], [2, 1], [1, 2]]), [1, 1]];
    for (const [w, h] of dimensions) {
      const used = footprint(index, w, h);
      if (!used.length || !used.every(canUse)) continue;
      const type = choose(homeTypes);
      const name = nameFor(type);
      names.add(name);
      const building = { id: nextId("b_amb_gen_"), name, type, w, h, desc: city.name + (inner ? "街坊内的" : "的沿街") + type, is_ambient: true };
      place(building, [index, used]);
      building.id += "_" + houseSignature(building);
      buildings.push(building);
      break;
    }
  }
  buildings.filter(building => !building.is_ambient && (building.source_landmark || required.has(building.name))).forEach(ensureCityInteriorSkeleton);
  return { city: { ...city, buildings, city_terrains: terrains }, gridSize: { cols, rows }, templateName, lastLayoutTemplate,
    uncertain: [...uncertain].filter(name => !names.has(name)),
    unplaced: buildings.filter(building => !building.layout).map(building => building.name) };
}

let cityGenerationDialog = null;

function closeCityGenerationDialog(dialog = cityGenerationDialog) {
  if (!dialog) return;
  try {
    if (dialog.open) dialog.close();
  } finally {
    dialog.remove();
    if (cityGenerationDialog === dialog) cityGenerationDialog = null;
  }
}

function generateCityFromLandmarks(forceReroll = false) {
  const city = getActiveInteriorCityObj();
  if (!city) return showToast("请先进入城市内部视图。", "err");
  if (cityGenerationDialog) return;
  const mode = activeSandboxMode();
  let variant = 0;
  const inputs = () => JSON.stringify([
    city.name, city.desc, city.climate, city.landmarks, city.grid_size, city.buildings, city.city_terrains,
    pack.pack_meta?.world_style, pack.pack_meta?.world_template, activeSandboxMode(),
    (pack.world_config.routes || []).filter(route => route && (route.from === city.name || route.to === city.name))
  ]);
  const snapshot = inputs();
  const dialog = document.createElement("dialog");
  dialog.style.cssText = "width:min(760px,90vw);max-height:90vh;color:var(--text);background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px";
  dialog.innerHTML = '<h3>整城生成预览</h3><p data-summary></p><p data-review></p><svg aria-label="街区布局预览" role="img" style="display:block;width:100%;max-height:58vh;background:var(--bg);border:1px solid var(--border);border-radius:8px"></svg><div class="toolbar" style="margin-top:12px"><button type="button" data-reroll>换一版</button><button type="button" data-cancel>取消</button><button type="button" class="primary" data-apply>应用到城市草稿</button></div>';
  const svg = dialog.querySelector("svg");
  if (mode !== "city") dialog.querySelector("h3").textContent = `${sandboxLabels[mode].title} · 生成预览`;
  svg.setAttribute("viewBox", `0 0 ${CITY_MAP_W} ${CITY_MAP_H}`);
  const summary = dialog.querySelector("[data-summary]");
  const review = dialog.querySelector("[data-review]");
  const apply = dialog.querySelector("[data-apply]");
  let draft;
  function preview(reroll) {
    const hadGeneratedBuildings = (city.buildings || []).some(b => /^b_(?:amb_gen|gen_spot)_/u.test(String(b?.id || "")));
    const shouldForceReroll = Boolean(reroll || !hadGeneratedBuildings);
    if (reroll) variant += 1;
    draft = mode === "city"
      ? buildCityGenerationDraft({ ...city, _lastLayoutTemplate: draft?.lastLayoutTemplate || city._lastLayoutTemplate }, pack.pack_meta?.world_style, shouldForceReroll)
      : window.LivingWorldStudioMapEngine.buildThemedSandbox(city, mode, CITY_CELL_SIZE, variant);
    draft.city.grid_size = { cols: safeInt(draft.gridSize.cols, CITY_GRID_COLS, 12, 28), rows: safeInt(draft.gridSize.rows, CITY_GRID_ROWS, 8, 18) };
    const draftWidth = draft.city.grid_size.cols * CITY_CELL_SIZE, draftHeight = draft.city.grid_size.rows * CITY_CELL_SIZE;
    const margin = mode === "city" ? 0 : 0.075;
    svg.setAttribute("viewBox", `${-draftWidth * margin} ${-draftHeight * margin} ${draftWidth * (1 + 2 * margin)} ${draftHeight * (1 + 2 * margin)}`);
    svg.replaceChildren();
    const plotted = draft.city.buildings.map(b => ({ b, cells: getCityBuildingOccupiedCells(b) }));
    const skin = window.LivingWorldCityStyles.create(svg, getCitySceneView(draft.city), {
      ...draft.city.grid_size, step: CITY_CELL_SIZE, occupied: plotted.flatMap(item => item.cells), landmarks: draft.city.landmarks || []
    });
    window.LivingWorldTerrain.renderCityLayer(svg, draft.city, skin, true);
    plotted.forEach(({ b, cells }, index) => { if (cells.length) skin.building(svg, cells, b, false, index); });
    skin.finish();
    const placed = draft.city.buildings.length - draft.unplaced.length;
    const roads = draft.city.city_terrains.filter(terrain => terrain?.kind === "road").length;
    const landscapes = cityLandscapeCount(draft.city.city_terrains);
    apply.disabled = landscapes < 4;
    summary.textContent = draft.templateName + ` · ${draft.gridSize.cols}×${draft.gridSize.rows} · ` + placed + " 座已落位 · " + roads + " 条道路 · " + landscapes + " 处景观";
    review.textContent = [landscapes < 4 ? "可用空地不足，无法保留至少四处景观。请扩大网格或腾出地块后重试。" : "",
      draft.unplaced.length ? "待摆放 " + draft.unplaced.join("、") : "",
      draft.uncertain.length ? "简介待确认 " + draft.uncertain.join("、") : ""].filter(Boolean).join(" ｜ ");
    review.hidden = !review.textContent;
  }
  const reportError = err => {
    console.error("整城生成失败", err);
    showToast("整城生成失败，请重试。", "err");
  };
  function updatePreview(reroll) {
    let ready = false;
    try {
      preview(reroll);
      if (!dialog.open) {
        document.body.appendChild(dialog);
        dialog.showModal();
        cityGenerationDialog = dialog;
      }
      ready = true;
    } catch (err) {
      reportError(err);
    } finally {
      if (!ready) closeCityGenerationDialog(dialog);
    }
  }
  dialog.querySelector("[data-reroll]").onclick = () => updatePreview(true);
  dialog.querySelector("[data-cancel]").onclick = () => closeCityGenerationDialog(dialog);
  dialog.addEventListener("close", () => closeCityGenerationDialog(dialog), { once: true });
  apply.onclick = () => {
    try {
      if (getActiveInteriorCityObj() !== city || inputs() !== snapshot) {
        return showToast("城市或世界风格已修改，请重新生成预览。", "err");
      }
      const { buildings, city_terrains, grid_size } = draft.city;
      Object.assign(city, { buildings, city_terrains, grid_size, _lastLayoutTemplate: draft.lastLayoutTemplate });
      markPackDirty();
      syncCityGridSize(city);
      resetCityMapView();
      renderCityInterior();
      showToast(summary.textContent, draft.unplaced.length ? "info" : "ok");
    } catch (err) {
      reportError(err);
    } finally {
      closeCityGenerationDialog(dialog);
    }
  };
  updatePreview(forceReroll);
}

function previewCityRelayout() {
  const cityObj = getActiveInteriorCityObj();
  if (!cityObj || !(cityObj.buildings || []).length) return showToast("暂无城内建筑可排布。", "err");
  const sim = (cityObj.buildings || []).map(b => b.locked ? JSON.parse(JSON.stringify(b)) : { ...JSON.parse(JSON.stringify(b)), layout: null });
  const unlocked = sim.filter(b => !b.locked).sort((a, b) => (safeInt(b.w, 2) * safeInt(b.h, 2)) - (safeInt(a.w, 2) * safeInt(a.h, 2)));
  const mapOut = Object.create(null);
  let skipped = 0;
  unlocked.forEach(b => {
    const bw = safeInt(b.w, 2, 1, 6), bh = safeInt(b.h, 2, 1, 5);
    const slot = findFreeCityGridSlot(sim, bw, bh, b.id, b.shape_cells, cityObj, b.type);
    if (slot) { b.layout = slot; mapOut[b.id] = slot; }
    else { mapOut[b.id] = null; skipped += 1; }
  });
  cityLayoutPreviewMap = mapOut;
  cityLayoutPreviewCityName = String(cityObj.name || "");
  cityLayoutPreviewSnapshot = calcCityLayoutSnapshot(cityObj);
  const bn = document.getElementById("cityLayoutPreviewBanner"), bi = document.getElementById("cityLayoutPreviewInfo");
  if (bn) bn.style.display = "flex";
  if (bi) bi.textContent = `城内重新排布预览（大建筑优先、已避开不可建地形与锁定建筑${skipped ? `，${skipped} 座未放下` : ""}）`;
  let shown = false;
  try {
    renderCityInterior();
    shown = true;
  } catch (err) {
    console.error("城内重排预览失败", err);
    showToast("城内重排预览失败，请重试。", "err");
  } finally {
    if (!shown) cancelCityRelayoutPreview(true);
  }
}

function applyCityRelayoutPreview(silent = false) {
  const cityObj = getActiveInteriorCityObj();
  if (!cityObj || !cityLayoutPreviewMap) return false;
  if (cityObj.name !== cityLayoutPreviewCityName || calcCityLayoutSnapshot(cityObj) !== cityLayoutPreviewSnapshot) {
    cityLayoutPreviewMap = null;
    cityLayoutPreviewSnapshot = "";
    cityLayoutPreviewCityName = "";
    const bn = document.getElementById("cityLayoutPreviewBanner"); if (bn) bn.style.display = "none";
    renderCityInterior();
    showToast("检测到城内建筑或地形在预览后已被修改，旧重排预览已自动作废，请重新点击「贴路重排预览」。", "err");
    return false;
  }
  const unplacedNames = [];
  try {
    (cityObj.buildings || []).forEach(b => {
      if (b.locked || !hasOwnProp(cityLayoutPreviewMap, b.id)) return;
      const nextLay = cityLayoutPreviewMap[b.id];
      if (nextLay) b.layout = nextLay;
      else { delete b.layout; unplacedNames.push(b.name); }
    });
    markPackDirty();
  } finally {
    cancelCityRelayoutPreview(true);
  }
  renderCityInterior();
  if (!silent) showToast(unplacedNames.length ? `已应用城内排布；空间不足已移回待摆放：${unplacedNames.join("、")}` : "已应用城内排布到草稿。", "ok");
  return true;
}

function cancelCityRelayoutPreview(silent = false) {
  cityLayoutPreviewMap = null;
  cityLayoutPreviewSnapshot = "";
  cityLayoutPreviewCityName = "";
  const bn = document.getElementById("cityLayoutPreviewBanner"); if (bn) bn.style.display = "none";
  if (!silent) renderCityInterior();
}

function deleteSelectedBuilding() {
  const cityObj = getActiveInteriorCityObj(); if (!cityObj || !selectedBuildingId) return;
  const b = (cityObj.buildings || []).find(item => item.id === selectedBuildingId); if (!b) return;
  if (!confirm(`确定删除建筑「${b.name}」吗？`)) return;
  cityObj.buildings = cityObj.buildings.filter(item => item.id !== selectedBuildingId);
  setFormDirty("building", false); markPackDirty(); clearBuildingSelection(true);
}

function openSelectedBuildingFloors() {
  if (!activeInteriorCityName || !selectedBuildingId) return showToast("请先选中一座建筑。", "err");
  if (isFormDirty("building") && !confirm("进入内部楼层前有未提交表单修改，是否直接进入？")) return;
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.openBuildingEditor === "function") {
    window.LivingWorldFloorEditor.openBuildingEditor(activeInteriorCityName, selectedBuildingId);
  } else showToast("楼层编辑器脚本尚未加载，请检查 floor_editor.js。", "err");
}

function clientToCitySvgPoint(svg, cx, cy) { return mapClientWithInverseMatrix(svg, captureSvgInverseMatrix(svg), cx, cy, cityViewBox.x, cityViewBox.y, cityViewBox.w, cityViewBox.h); }

function editCityFeature(svg, feature) {
  if (!feature) return;
  cityInspectorCollapsed = true;
  syncCityWorkspaceButtons();
  const panel = document.createElement("form");
  panel.className = "card";
  const label = document.createElement("label");
  label.textContent = "风物名称";
  const name = document.createElement("input");
  name.value = feature.name || "";
  label.append(name);
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "保存风物";
  panel.append(label, save);
  panel.onsubmit = event => {
    event.preventDefault();
    feature.name = name.value.trim();
    markPackDirty();
    renderCityInteriorMap(true);
  };
  showStudioDrawer(svg.parentElement, [panel], "风物编辑");
}
function bindCityMapInteractions() {
  const svg = document.getElementById("cityMapSvg");
  if (!svg || cityMapInteractionBinding?.svg === svg) return;
  cityMapInteractionBinding?.controller.abort();
  const controller = new AbortController();
  cityMapInteractionBinding = { svg, controller };
  const { signal } = controller;
  svg.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomCityMapBy(ev.deltaY < 0 ? 1.18 : 0.85, clientToCitySvgPoint(svg, ev.clientX, ev.clientY)); }, { passive: false, signal });
  svg.addEventListener("mousedown", (ev) => {
    if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingCity === "function" && window.LivingWorldTerrain.isEditingCity()) {
      if (ev.button === 0 && typeof window.LivingWorldTerrain.handleCanvasClick === "function") {
        const pt = clientToCitySvgPoint(svg, ev.clientX, ev.clientY);
        window.LivingWorldTerrain.handleCanvasClick("city", pt.x, pt.y);
      }
      return;
    }
    if (ev.button !== 0 || buildingDragSession) return;
    const inv = captureSvgInverseMatrix(svg);
    cityPanSession = { startX: ev.clientX, startY: ev.clientY, origVbX: cityViewBox.x, origVbY: cityViewBox.y, invMatrix: inv, startSvgPt: mapClientWithInverseMatrix(svg, inv, ev.clientX, ev.clientY, cityViewBox.x, cityViewBox.y, cityViewBox.w, cityViewBox.h), moved: false };
    svg.classList.add("panning");
  }, { signal });
  window.addEventListener("mousemove", (ev) => {
    if (buildingDragSession) {
      const cityObj = getActiveInteriorCityObj(); if (!cityObj) return;
      const b = (cityObj.buildings || []).find(item => item.id === buildingDragSession.id); if (!b || !b.layout || b.locked) return;
      if (!buildingDragSession.moved && Math.hypot(ev.clientX - buildingDragSession.startX, ev.clientY - buildingDragSession.startY) <= 4) return;
      buildingDragSession.moved = true;
      const pt = clientToCitySvgPoint(svg, ev.clientX, ev.clientY), gx = Math.round((pt.x - buildingDragSession.offsetX) / CITY_CELL_SIZE), gy = Math.round((pt.y - buildingDragSession.offsetY) / CITY_CELL_SIZE);
      const w = b.layout.w || safeInt(b.w, 2, 1, 6), h = b.layout.h || safeInt(b.h, 2, 1, 5);
      const nx = Math.max(0, Math.min(CITY_GRID_COLS - w, gx)), ny = Math.max(0, Math.min(CITY_GRID_ROWS - h, gy));
      if ((nx !== b.layout.x || ny !== b.layout.y) && !isCityGridAreaOccupied(cityObj.buildings, nx, ny, w, h, b.id, b.shape_cells, cityObj, b.type)) {
        b.layout.x = nx; b.layout.y = ny; markPackDirty(); renderCityInterior();
      }
      return;
    }
    if (cityPanSession) {
      if (!cityPanSession.moved && Math.hypot(ev.clientX - cityPanSession.startX, ev.clientY - cityPanSession.startY) <= 3) return;
      cityPanSession.moved = true;
      const pt = mapClientWithInverseMatrix(svg, cityPanSession.invMatrix, ev.clientX, ev.clientY, cityPanSession.origVbX, cityPanSession.origVbY, cityViewBox.w, cityViewBox.h);
      cityViewBox.x = cityPanSession.origVbX - (pt.x - cityPanSession.startSvgPt.x);
      cityViewBox.y = cityPanSession.origVbY - (pt.y - cityPanSession.startSvgPt.y);
      applyCityMapViewBox();
    }
  }, { signal });
  window.addEventListener("mouseup", event => {
    if (cityPanSession) {
      const select = !cityPanSession.moved && event.target.closest?.("#cityMapSvg") === svg;
      cityPanSession = null;
      svg.classList.remove("panning");
      if (select) {
        const pt = clientToCitySvgPoint(svg, event.clientX, event.clientY);
        editCityFeature(svg, window.LivingWorldTerrain?.cityFeatureAt(getActiveInteriorCityObj(), pt.x, pt.y));
      }
    }
    if (!buildingDragSession) return;
    const sess = buildingDragSession; buildingDragSession = null;
    if (!sess.moved) selectCityBuilding(sess.id);
  }, { signal });
}

function renderCityInterior() {
  renderCityInteriorMap();
}

const sandboxLabels = {
  city: { title: "城市街区沙盘", generate: "一键整城生成", routes: "航线接驳", facilities: "建筑交通设施" },
  island: { title: "岛屿沙盘", generate: "一键整岛生成", routes: "空艇航路", facilities: "岛屿设施" },
  planet: { title: "星球沙盘", generate: "一键星球布局", routes: "跃迁航道", facilities: "星球设施" }
};

function activeSandboxMode() {
  const theme = window.LivingWorldStudioMapEngine?.getVisualState()?.theme;
  return window.LivingWorldMapStyles?.sandboxMode(theme) || "city";
}

function getCitySceneView(cityObj) {
  const engine = window.LivingWorldStudioMapEngine;
  const view = engine.getVisualState();
  const samples = engine.inspectCityEdges(cityObj);
  const climate = String(cityObj.climate || "");
  const surface = `${climate} ${cityObj.name || ""} ${cityObj.desc || ""}`;
  view.planetSurface = /polar|snow|冰|雪/u.test(surface) ? "ice" : /星都|都会|首都|metropol/u.test(surface) || cityObj.is_capital ? "metro" : "rock";
  const uniform = /stellaris_stars|deep_space/u.test(view.theme) ? "deep_space"
    : /cloud_sky_islands|cloud_sea/u.test(view.theme) ? "cloud_sea"
    : /polar|snow|冰|雪/u.test(climate) ? "snowfield"
    : /arid|desert|沙漠/u.test(climate) ? "desert" : "";
  const isCoast = samples.center?.kind === "ocean" || samples.edges.some(item => item?.kind === "ocean") || /coastal|海滨/u.test(climate);
  view.cityBiome = uniform || (isCoast ? "ocean" : samples.center?.kind);
  view.cityEdges = samples.edges.map((item, i) => uniform || (isCoast && i === 2 && !samples.edges.some(sample => sample?.kind === "ocean") ? "ocean" : item?.kind));
  return view;
}

function renderCityInteriorMap(visualOnly = false) {
  bindCityMapInteractions();
  const cityObj = getActiveInteriorCityObj(); if (!cityObj) return;
  if (!visualOnly) syncCityGridSize(cityObj);
  if (cityLayoutPreviewMap && (cityObj.name !== cityLayoutPreviewCityName || calcCityLayoutSnapshot(cityObj) !== cityLayoutPreviewSnapshot)) {
    cityLayoutPreviewMap = null;
    cityLayoutPreviewSnapshot = "";
    cityLayoutPreviewCityName = "";
    const bn = document.getElementById("cityLayoutPreviewBanner"); if (bn) bn.style.display = "none";
  }
  const buildings = Array.isArray(cityObj.buildings) ? cityObj.buildings : [];
  const mode = activeSandboxMode();
  const labels = sandboxLabels[mode];
  document.getElementById("cityInteriorHeaderTitle").textContent = `${cityObj.name} · ${labels.title}`;
  document.getElementById("citySandboxGenerate").textContent = labels.generate;
  document.getElementById("citySandboxFacilities").textContent = `${labels.facilities}能力（可自由添加或停用）`;
  document.getElementById("cityInteriorMetaBadge").textContent = `${cityObj.region || "未知大区"} ｜ 地标 ${(cityObj.landmarks || []).length} 处 ｜ 建筑 ${buildings.length} 座 ｜ 景观 ${cityLandscapeCount(cityObj.city_terrains)} 处`;

  const selB = buildings.find(b => b.id === selectedBuildingId);
  const badge = document.getElementById("cityInteriorMetaBadge");
  const linkedRoutes = cityRouteLinks(cityObj).map(link => {
    const hubs = buildings.filter(b => !b.is_ambient && link.tags.some(tag => b.name.includes(tag) || b.facilities?.some(item => (typeof item === "string" ? item : item?.tag || item?.name) === tag)));
    return `${link.peer} · ${link.label} → ${hubs.map(b => b.name).join("、") || "待接驳"}`;
  });
  if (badge && linkedRoutes.length) {
    badge.textContent += ` ｜ ${labels.routes} ${linkedRoutes.length} 项`;
    badge.title = linkedRoutes.join("\n");
  } else if (badge) badge.removeAttribute("title");
  const tb = document.getElementById("btnToggleBuildingOnMap"); if (tb) { tb.disabled = !selB; tb.textContent = (selB && selB.layout) ? "移回待摆放" : "摆上小地图"; }
  const fb = document.getElementById("btnEditBuildingFloors"); if (fb) { fb.disabled = !selB; const fc = (selB && Array.isArray(selB.floors)) ? selB.floors.length : 0; fb.textContent = fc ? `编辑内部楼层 (${fc}层)` : "编辑内部楼层"; }
  const upgrade = document.getElementById("btnUpgradeAmbient"); if (upgrade) upgrade.hidden = !selB?.is_ambient;

  const svg = document.getElementById("cityMapSvg");
  if (svg) {
    if (svg.dataset.sandboxMode !== mode) {
      svg.dataset.sandboxMode = mode;
      resetCityMapView();
    }
    const styleSelect = document.getElementById("cityMapStyle");
    if (styleSelect) styleSelect.value = window.LivingWorldCityStyles.getChoice();
    applyCityMapViewBox(); svg.innerHTML = "";
    const plotted = buildings.flatMap((b, index) => {
      const lay = (cityLayoutPreviewMap && hasOwnProp(cityLayoutPreviewMap, b.id)) ? cityLayoutPreviewMap[b.id] : b.layout;
      const cells = lay ? getCityBuildingOccupiedCells(b, lay) : [];
      return cells.length ? [{ b, index, lay, cells }] : [];
    });
    const sceneView = getCitySceneView(cityObj);
    const skin = window.LivingWorldCityStyles.create(svg, sceneView, {
      cols: CITY_GRID_COLS, rows: CITY_GRID_ROWS, step: CITY_CELL_SIZE, occupied: plotted.flatMap(item => item.cells),
      landmarks: cityObj.landmarks || [], hubTags: cityRouteLinks(cityObj).flatMap(link => link.tags)
    });

    // 城内街区仅在拖拽建筑或绘制地形时淡显辅助参考线
    const showCityGuides = Boolean(buildingDragSession) || Boolean(window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingCity === "function" && window.LivingWorldTerrain.isEditingCity());
    if (showCityGuides) {
      for (let x = 1; x < CITY_GRID_COLS; x += 1) {
        const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
        l.setAttribute("x1", x * CITY_CELL_SIZE); l.setAttribute("y1", 0); l.setAttribute("x2", x * CITY_CELL_SIZE); l.setAttribute("y2", CITY_GRID_ROWS * CITY_CELL_SIZE);
        l.setAttribute("stroke", "var(--border)"); l.setAttribute("stroke-opacity", "0.35"); l.setAttribute("stroke-dasharray", "2,3"); l.setAttribute("pointer-events", "none"); svg.appendChild(l);
      }
      for (let y = 1; y < CITY_GRID_ROWS; y += 1) {
        const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
        l.setAttribute("x1", 0); l.setAttribute("y1", y * CITY_CELL_SIZE); l.setAttribute("x2", CITY_GRID_COLS * CITY_CELL_SIZE); l.setAttribute("y2", y * CITY_CELL_SIZE);
        l.setAttribute("stroke", "var(--border)"); l.setAttribute("stroke-opacity", "0.35"); l.setAttribute("stroke-dasharray", "2,3"); l.setAttribute("pointer-events", "none"); svg.appendChild(l);
      }
    }
    if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.renderCityLayer === "function") {
      window.LivingWorldTerrain.renderCityLayer(svg, cityObj, skin);
    }
    plotted.forEach(({ b, index, lay, cells }) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "city-building-rect");
      const tip = document.createElementNS("http://www.w3.org/2000/svg", "title");
      tip.textContent = `${b.name} [${b.type || "场所"}]${b.is_ambient ? "（默认街屋，点击可改名或转正为地标）" : ""}`;
      g.appendChild(tip);
      skin.building(g, cells, b, b.id === selectedBuildingId, index);

      g.onmousedown = (ev) => {
        if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingCity === "function" && window.LivingWorldTerrain.isEditingCity()) return;
        ev.stopPropagation();
        const clickPt = clientToCitySvgPoint(svg, ev.clientX, ev.clientY);
        buildingDragSession = { id: b.id, startX: ev.clientX, startY: ev.clientY, offsetX: clickPt.x - lay.x * CITY_CELL_SIZE, offsetY: clickPt.y - lay.y * CITY_CELL_SIZE, moved: false };
      };
      svg.appendChild(g);
    });
    skin.finish();
    const presence = studioPresence();
    const base = pack.pack_meta.base_name;
    const buildingPoint = site => [(site.lay.x + site.lay.w / 2) * CITY_CELL_SIZE,
      Math.max(13, site.lay.y * CITY_CELL_SIZE + 2)];
    const homeHere = presence.subject === "character_solo" ? presence.home === cityObj.name : !presence.cruising && presence.city === cityObj.name;
    const homeSite = homeHere && (plotted.find(({ b }) => base && b.name === base)
      || plotted.find(({ b }) => /^(?:住所|基地|住宅)$/u.test(b.type || "") && !b.is_ambient));
    if (homeSite) {
      const [x, y] = homeSite.cells[0];
      studioBadge(svg, (x + 0.76) * CITY_CELL_SIZE, (y + 0.3) * CITY_CELL_SIZE, 9, base || homeSite.b.name, true);
    }
    if (!presence.cruising && presence.city === cityObj.name) {
      const site = plotted.find(({ b }) => b.name && presence.parts.includes(b.name)) || (presence.indoors || !presence.area ? homeSite : null);
      const feature = !site && (cityObj.city_terrains || []).find(item => item.name && presence.parts.includes(item.name) && item.points?.length);
      const point = site ? buildingPoint(site)
        : feature ? feature.points.reduce(([x, y], [a, b]) => [x + a / feature.points.length, y + b / feature.points.length], [0, 0]) : null;
      if (point) studioBadge(svg, point[0], point[1], 11, `${presence.area || site?.b.name || cityObj.name} · ${presence.status}`, false, svg, "", site?.b.id || feature?.id);
    }
    const buildingsByObject = new Map(plotted.map(site => [site.b, site]));
    const features = (cityObj.city_terrains || []).filter(item => item?.points?.length);
    const destinations = [...buildings, ...features];
    const regulars = plotted.flatMap(({ b }) => studioCityBuildingPeople(cityObj, b)
      .filter(row => row.presence_tag === "常出现"));
    drawStudioPeople(svg, 8, row => {
      if (row.location_type === "in_transit" || studioPersonCity(row, presence) !== cityObj.name) return null;
      if (row.location_type === "indoor") {
        return homeSite ? [...buildingPoint(homeSite), homeSite.b.id] : null;
      }
      const spot = String(row.spot || "").split(/\s*[·／/]\s*/u).filter(part => part.trim() !== cityObj.name).join("·");
      const place = studioPlace(destinations, spot, row.building_id);
      const site = buildingsByObject.get(place);
      if (site) return [...buildingPoint(site), site.b.id];
      if (!features.includes(place)) return null;
      return [...place.points.reduce(([x, y], [a, b]) => [x + a / place.points.length, y + b / place.points.length], [0, 0]), place.id];
    }, cityObj.name, regulars);
    const engine = window.LivingWorldStudioMapEngine;
    const quality = document.getElementById("citySceneQuality");
    if (quality) quality.value = engine.getMapQuality();
    if (engine.getMapQuality() === "3d" && svg.clientWidth && svg.clientHeight) {
      window.LivingWorldStudioSpatial?.update(svg, {
        scope: "city", name: cityObj.name, mode, visual: sceneView, style: window.LivingWorldCityStyles.getChoice(),
        dims: { w: CITY_GRID_COLS * CITY_CELL_SIZE, h: CITY_GRID_ROWS * CITY_CELL_SIZE }, step: CITY_CELL_SIZE,
        buildings: plotted, features, people: svg.studioAttendance, editing: showCityGuides || Boolean(cityLayoutPreviewMap),
        isLandmark: building => !building.is_ambient && /地标|枢纽|车站|机场|港口|码头|广场|博物馆|纪念馆|市政|观景塔|电梯|穹顶|landmark|station|terminal|plaza/iu.test(`${building.type || ""} ${building.name || ""}`),
        openFeature: id => {
          editCityFeature(svg, features.find(item => item.id === id));
        },
        close: () => closeStudioPeople(svg), open: id => {
          if (cityInspectorCollapsed) toggleCityInspectorCollapsed();
          selectCityBuilding(id);
        }
      });
    }
  }

  if (visualOnly) return;
  const buildingPeople = document.getElementById("buildingFormTitle")?.closest(".card");
  buildingPeople?.querySelector(".studio-building-people")?.remove();
  if (selB && buildingPeople) {
    const rows = studioCityBuildingPeople(cityObj, selB);
    if (rows.length) {
      const section = document.createElement("section");
      section.className = "studio-building-people";
      const heading = document.createElement("strong");
      heading.textContent = "在场与常出现人物";
      section.append(heading);
      for (const row of rows) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = row.name;
        button.onclick = () => {
          const svg = document.getElementById("cityMapSvg");
          if (svg) showStudioPersonDetail(svg, row);
        };
        section.append(button);
      }
      buildingPeople.append(section);
    }
  }
  const poolEl = document.getElementById("unplacedBuildingsPool");
  if (poolEl) {
    poolEl.innerHTML = "";
    const unplaced = buildings.filter(b => !b.layout);
    if (!buildings.length) poolEl.innerHTML = "<span class='hint'>（本城暂无建筑）</span>";
    else if (!unplaced.length) poolEl.innerHTML = "<span class='hint'>（所有建筑均已摆上地图）</span>";
    else unplaced.forEach(b => {
      const chip = document.createElement("div"); chip.className = "building-chip";
      const sp = document.createElement("span"); sp.textContent = `${b.name} (${b.type || "场所"})`;
      const btn = document.createElement("button"); btn.className = "primary"; btn.style.padding = "2px 8px"; btn.textContent = "摆上地图";
      btn.onclick = (e) => { e.stopPropagation(); toggleSelectedBuildingPlacement(b.id); };
      chip.onclick = () => selectCityBuilding(b.id); chip.appendChild(sp); chip.appendChild(btn); poolEl.appendChild(chip);
    });
  }

  const listEl = document.getElementById("cityBuildingList"), cntEl = document.getElementById("cityBuildingCount");
  if (cntEl) cntEl.textContent = `共 ${buildings.length} 座`;
  if (listEl) {
    listEl.innerHTML = "";
    if (!buildings.length) listEl.innerHTML = "<div class='hint'>本城尚未配置建筑。</div>";
    else buildings.forEach((b, idx) => {
      const posTag = b.layout ? `(${b.layout.x},${b.layout.y}) ${b.shape_cells ? "异形" : `${b.layout.w}×${b.layout.h}`}` : "未摆放";
      const facCnt = (b.facilities || []).length ? ` ｜ 设施:${b.facilities.map(f => f.name || f.tag).join("、")}` : "";
      const ambTag = b.is_ambient ? " [普通街屋]" : "";
      const tpBtn = document.createElement("button"); tpBtn.textContent = b.layout ? "移出" : "摆上";
      tpBtn.onclick = (e) => { e.stopPropagation(); toggleSelectedBuildingPlacement(b.id); };
      listEl.appendChild(makeListCard(`${b.name} [${b.type || "场所"}]${ambTag}${b.locked ? " [锁]" : ""}`, `${posTag}${facCnt}`, () => {
        if (!confirm(`确定删除建筑「${b.name}」吗？`)) return;
        const wasSel = selectedBuildingId === b.id; cityObj.buildings.splice(idx, 1); markPackDirty();
        if (wasSel) clearBuildingSelection(true); else renderCityInterior();
      }, () => selectCityBuilding(b.id), tpBtn));
    });
  }
}

// ---------- Tab 2 / 3 / 4 / 5 表单与列表（含同伴按需追踪与软偏好） ----------
let readZoneRoomFields = () => ({});
function fillZoneRoomFields(room) {
  const host = document.getElementById("zoneRoomSemantics");
  if (host) readZoneRoomFields = window.LivingWorldRooms.mountFields(host, room, pack.world_config.roster || [], () => setFormDirty("zone", true));
}

function clearZoneForm(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("zone") && !confirm("清空住所房间表单将丢弃未提交输入，是否继续？")) return;
  editingZoneName = null; setFormDirty("zone", false);
  fillZoneRoomFields(null);
  ["zoneName", "zoneAttr", "zoneTags", "zoneImageRef"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  if (document.getElementById("zoneWeight")) document.getElementById("zoneWeight").value = 2;
  if (document.getElementById("zoneNoiseLevel")) document.getElementById("zoneNoiseLevel").value = "normal";
  const lk = document.getElementById("zoneLocked"); if (lk) lk.checked = false;
}
function clearEventForm(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("event") && !confirm("清空事件表单将丢弃未提交输入，是否继续？")) return;
  editingEventName = null; setFormDirty("event", false);
  ["evName", "evDesc"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  if (document.getElementById("evWeight")) document.getElementById("evWeight").value = 3;
}
function clearFestForm() { setFormDirty("fest", false); ["festDate", "festName", "festFoods"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; }); }
let editingMutexRule = null;

function clearMutexForm() {
  editingMutexRule = null;
  setFormDirty("mutex", false);
  for (const id of ["mTarget", "mMutexWith", "mNote"]) document.getElementById(id).value = "";
  document.getElementById("mutexFormError").textContent = "";
  document.getElementById("mutexSaveButton").textContent = "添加互斥规则";
  document.getElementById("mutexCancelButton").hidden = true;
  document.querySelector("#mutexList .mutex-card-editing")?.classList.remove("mutex-card-editing");
  document.querySelector('#mutexList button[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
}

function addZone() {
  const name = document.getElementById("zoneName").value.trim(); if (!name) return studioAlert("请输入房间名称");
  const list = pack.world_config.indoor_zones, imgRef = (document.getElementById("zoneImageRef")?.value || "").trim(), locked = Boolean(document.getElementById("zoneLocked")?.checked);
  const noiseLevel = (document.getElementById("zoneNoiseLevel")?.value || "normal").trim();
  const roomFields = readZoneRoomFields();
  if (roomFields.room_owner_mode === "roster" && !roomFields.room_owner_name) return showToast("请选择专属常驻人物。", "err");
  if (editingZoneName) {
    if (name !== editingZoneName && list.some(z => z.name === name)) return studioAlert(`已存在名为【${name}】的房间！`);
    const idx = list.findIndex(z => z.name === editingZoneName), old = idx >= 0 ? list[idx] : {};
    const obj = { ...old, name, noise_level: noiseLevel, attr: document.getElementById("zoneAttr").value.trim(), tags: safeStrArr(document.getElementById("zoneTags").value), weight: safeNum(document.getElementById("zoneWeight").value, 2, 0.1) };
    if (imgRef) obj.image_ref = imgRef; else delete obj.image_ref;
    if (locked) obj.locked = true; else delete obj.locked;
    Object.assign(obj, roomFields);
    if (idx >= 0) list[idx] = obj; else list.push(obj);
  } else {
    if (list.some(z => z.name === name)) return studioAlert(`房间【${name}】已存在，请点击列表卡片编辑。`);
    const obj = { id: `z_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, name, noise_level: noiseLevel, attr: document.getElementById("zoneAttr").value.trim(), tags: safeStrArr(document.getElementById("zoneTags").value), weight: safeNum(document.getElementById("zoneWeight").value, 2, 0.1) };
    if (imgRef) obj.image_ref = imgRef;
    if (locked) obj.locked = true;
    Object.assign(obj, roomFields);
    list.push(obj);
  }
  clearZoneForm(true); markPackDirty(); renderZonesAndEvents();
}

function addEventSeed() {
  const name = document.getElementById("evName").value.trim(); if (!name) return studioAlert("请输入事件类型名");
  const list = pack.world_config.event_seeds;
  if (editingEventName) {
    if (name !== editingEventName && list.some(e => e.name === name)) return studioAlert(`已存在名为【${name}】的事件类型！`);
    const idx = list.findIndex(e => e.name === editingEventName), old = idx >= 0 ? list[idx] : {};
    const obj = { ...old, name, weight: safeNum(document.getElementById("evWeight").value, 2, 0.1), desc: document.getElementById("evDesc").value.trim() };
    if (idx >= 0) list[idx] = obj; else list.push(obj);
  } else {
    if (list.some(e => e.name === name)) return studioAlert(`事件类型【${name}】已存在，请点击列表卡片编辑。`);
    list.push({ name, weight: safeNum(document.getElementById("evWeight").value, 2, 0.1), desc: document.getElementById("evDesc").value.trim() });
  }
  clearEventForm(true); markPackDirty(); renderZonesAndEvents();
}

function renderZonesAndEvents() {
  const zEl = document.getElementById("zoneList"); zEl.innerHTML = "";
  (pack.world_config.indoor_zones || []).forEach((z, i) => {
    zEl.appendChild(makeListCard(`${z.name} (权重 ${z.weight})${z.locked ? " [锁]" : ""}`, `${z.attr || ""} | 标签: ${(z.tags || []).join(", ")}`, () => {
      if (editingZoneName === z.name) clearZoneForm(true);
      pack.world_config.indoor_zones.splice(i, 1); markPackDirty(); renderZonesAndEvents();
    }, () => {
      if (isFormDirty("zone") && editingZoneName !== z.name && !confirm(`切换到「${z.name}」将覆盖未提交输入，是否继续？`)) return;
      editingZoneName = z.name; document.getElementById("zoneName").value = z.name || ""; document.getElementById("zoneAttr").value = z.attr || "";
      fillZoneRoomFields(z);
      document.getElementById("zoneTags").value = (z.tags || []).join(","); document.getElementById("zoneWeight").value = safeNum(z.weight, 2, 0.1);
      const nl = document.getElementById("zoneNoiseLevel"); if (nl) nl.value = z.noise_level || "normal";
      const im = document.getElementById("zoneImageRef"); if (im) im.value = z.image_ref || "";
      const lk = document.getElementById("zoneLocked"); if (lk) lk.checked = Boolean(z.locked);
      setFormDirty("zone", false);
    }));
  });
  const eEl = document.getElementById("eventList"); eEl.innerHTML = "";
  (pack.world_config.event_seeds || []).forEach((e, i) => {
    eEl.appendChild(makeListCard(`${e.name} (权重 ${e.weight})`, e.desc || "", () => {
      if (editingEventName === e.name) clearEventForm(true);
      pack.world_config.event_seeds.splice(i, 1); markPackDirty(); renderZonesAndEvents();
    }, () => {
      if (isFormDirty("event") && editingEventName !== e.name && !confirm(`切换到「${e.name}」将覆盖未提交输入，是否继续？`)) return;
      editingEventName = e.name; document.getElementById("evName").value = e.name || ""; document.getElementById("evWeight").value = safeNum(e.weight, 2, 0.1); document.getElementById("evDesc").value = e.desc || "";
      setFormDirty("event", false);
    }));
  });
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refresh === "function") window.LivingWorldFloorEditor.refresh();
}

function addFestival() {
  const d = document.getElementById("festDate").value.trim(), n = document.getElementById("festName").value.trim();
  if (!isValidMonthDay(d)) return studioAlert("节日日期必须为 MM-DD"); if (!n) return studioAlert("请输入节日名称");
  pack.world_config.festivals[d] = { name: n, foods: [...new Set(safeStrArr(document.getElementById("festFoods").value))] };
  clearFestForm(); markPackDirty(); renderFestivals();
}
function renderFestivals() {
  renderEcologyCounts();
  const fEl = document.getElementById("festList"); fEl.innerHTML = "";
  Object.entries(pack.world_config.festivals || {}).forEach(([d, f]) => {
    if (!isPlainObj(f)) return;
    const card = makeListCard(f.name || "未命名节日", (f.foods || []).length ? `特供菜单：${f.foods.join("、")}` : "未设特供菜单", () => { delete pack.world_config.festivals[d]; markPackDirty(); renderFestivals(); });
    const stamp = document.createElement("span"); stamp.className = "journal-date";
    if (isValidMonthDay(d)) {
      const [month, day] = d.split("-").map(Number);
      const monthLabel = document.createElement("small"); monthLabel.textContent = `${month}月`;
      const dayLabel = document.createElement("strong"); dayLabel.textContent = String(day);
      stamp.append(monthLabel, dayLabel);
    } else stamp.textContent = d;
    card.classList.add("journal-leading");
    card.prepend(stamp);
    fEl.appendChild(card);
  });
}

function renderEcologyCounts() {
  const config = pack.world_config;
  const festivals = Object.values(config.festivals || {}).filter(isPlainObj).length;
  const counts = [config.base_meals?.length, config.carry_items?.length, config.backup_wardrobe?.length, config.weathers?.length, festivals];
  document.querySelectorAll("#ecologyCounts strong").forEach((el, i) => {
    const text = String(counts[i] || 0);
    if (el.textContent !== text) el.textContent = text;
  });
}

function ensureRosterTrackingControls() {
  const rName = document.getElementById("rName");
  const card = rName && rName.closest(".card");
  if (!card) return;

  // 1) 全包同伴行程策略 3 选 1
  if (!document.getElementById("awayTrackingPolicy")) {
    const h3 = card.querySelector("h3");
    const polBar = document.createElement("div");
    polBar.style.cssText = "margin-bottom:10px; padding:8px 10px; border-radius:8px; background:var(--card-soft); border:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;";
    polBar.innerHTML = `
      <span style="font-size:12.5px; font-weight:600;">同伴行程追踪策略（3选1）</span>
      <select id="awayTrackingPolicy" style="width:auto;" onchange="syncMeta()">
        <option value="by_character">按人物勾选开关追踪（推荐）</option>
        <option value="self_only">仅看自己（隐藏同伴行程与降噪）</option>
        <option value="all_ensemble">全员群像（所有常驻同伴参与行程追踪）</option>
      </select>
    `;
    if (h3 && h3.nextSibling) card.insertBefore(polBar, h3.nextSibling);
  }
  const polEl = document.getElementById("awayTrackingPolicy");
  if (polEl) polEl.value = (pack.pack_meta && pack.pack_meta.away_tracking_policy) || "by_character";

  // 2) 单个角色开关「模拟并追踪外出行程」+ 交通偏好
  if (!document.getElementById("rTrackAway")) {
    const saveBtn = card.querySelector("button[onclick='addOrUpdateRoster()']");
    const wrap = document.createElement("div");
    wrap.style.marginTop = "6px";
    wrap.innerHTML = `
      <div class="row">
        <div><label>交通软偏好（逗号分隔，如 sea,ferry,walk）</label><input id="rTransportPrefs" placeholder="例如：walk,rail（软偏好，不卡死）" /></div>
        <div class="checks" style="align-items:end; padding-bottom:6px;">
          <label><input type="checkbox" id="rTrackAway" /> 模拟并追踪外出行程</label>
        </div>
      </div>
    `;
    if (saveBtn) card.insertBefore(wrap, saveBtn);
  }
}

function clearRosterSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("roster") && !confirm("切回新建人物将丢弃未提交输入，是否继续？")) return;
  ensureRosterTrackingControls();
  editingRosterName = null; setFormDirty("roster", false);
  document.getElementById("rosterTitle").textContent = "日程轮换人物池（点击卡片可编辑）";
  ["rName", "rGroup", "rOnlyCities", "rTags", "rTransportPrefs"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  document.getElementById("rWeight").value = 2;
  const ta = document.getElementById("rTrackAway"); if (ta) ta.checked = false;
}
function loadRosterIntoForm(r) {
  if (isFormDirty("roster") && editingRosterName !== r.name && !confirm(`切换到「${r.name}」将覆盖未提交输入，是否继续？`)) return;
  ensureRosterTrackingControls();
  editingRosterName = r.name; setFormDirty("roster", false);
  document.getElementById("rosterTitle").textContent = `编辑人物：${r.name}`;
  document.getElementById("rName").value = r.name || ""; document.getElementById("rGroup").value = r.group || "";
  document.getElementById("rWeight").value = safeNum(r.weight, 2, 0.1); document.getElementById("rOnlyCities").value = (r.only_cities || []).join(",");
  const rt = document.getElementById("rTags"); if (rt) rt.value = (r.tags || []).join(",");
  const tp = document.getElementById("rTransportPrefs"); if (tp) tp.value = (r.transport_preferences || []).join(",");
  const ta = document.getElementById("rTrackAway"); if (ta) ta.checked = Boolean(r.track_away);
}
function addOrUpdateRoster() {
  ensureRosterTrackingControls();
  const name = document.getElementById("rName").value.trim(); if (!name) return studioAlert("请输入人物名");
  const list = pack.world_config.roster, oldObj = editingRosterName ? list.find(x => x.name === editingRosterName) : null;
  const obj = {
    ...(oldObj || {}), name,
    group: document.getElementById("rGroup").value.trim() || "常驻",
    weight: safeNum(document.getElementById("rWeight").value, 2, 0.1),
    only_cities: [...new Set(safeStrArr(document.getElementById("rOnlyCities").value))],
    tags: [...new Set(safeStrArr(document.getElementById("rTags")?.value || ""))],
    transport_preferences: [...new Set(safeStrArr(document.getElementById("rTransportPrefs")?.value || ""))],
    track_away: Boolean(document.getElementById("rTrackAway")?.checked)
  };
  if (editingRosterName) {
    if (name !== editingRosterName && list.some(x => x.name === name)) return studioAlert(`人物【${name}】已存在！`);
    const idx = list.findIndex(x => x.name === editingRosterName); if (idx >= 0) list[idx] = obj; else list.push(obj);
    if (name !== editingRosterName) cleanupMutexRulesForRosterChange(editingRosterName, name);
  } else {
    if (list.some(x => x.name === name)) return studioAlert(`人物【${name}】已存在，请点击列表卡片编辑！`);
    list.push(obj);
  }
  setFormDirty("roster", false); markPackDirty(); clearRosterSelection(true); renderRosterAndDict(); validateWorld();
  if (!hostConnected) renderOverview();
}

function loadMutexIntoForm(rule, card, edit) {
  if (editingMutexRule === rule) {
    document.getElementById("mTarget").focus();
    return;
  }
  clearMutexForm();
  editingMutexRule = rule;
  const target = document.getElementById("mTarget");
  target.value = rule.target;
  document.getElementById("mMutexWith").value = safeStrArr(rule.mutex_with).join(",");
  document.getElementById("mNote").value = rule.note || "";
  document.getElementById("mutexSaveButton").textContent = "保存规则修改";
  document.getElementById("mutexCancelButton").hidden = false;
  card.classList.add("mutex-card-editing");
  edit.setAttribute("aria-pressed", "true");
  target.focus();
}

function addMutex() {
  const target = document.getElementById("mTarget").value.trim(), mutex_with = [...new Set(safeStrArr(document.getElementById("mMutexWith").value).filter(x => x !== target))], note = document.getElementById("mNote").value.trim();
  const error = document.getElementById("mutexFormError");
  const fail = message => { error.textContent = message; };
  if (!target) return fail("请填写目标人物。");
  const rSet = new Set((pack.world_config.roster || []).map(r => r.name));
  if (!rSet.has(target)) return fail(`目标人物【${target}】不在人物池中。`);
  const bad = mutex_with.find(x => !rSet.has(x));
  if (bad) return fail(`互斥对象【${bad}】不在人物池中。`);
  if (!mutex_with.length && !note) return fail("请填写互斥对象或说明。");
  const rules = pack.world_config.mutex_rules;
  if (editingMutexRule && !rules.includes(editingMutexRule)) return fail("原规则已变更，请重新选择。");
  if (rules.some(rule => rule !== editingMutexRule && rule.target === target)) return fail(`目标人物【${target}】已有互斥规则。`);
  if (editingMutexRule) Object.assign(editingMutexRule, { target, mutex_with, note });
  else rules.push({ target, mutex_with, note });
  clearMutexForm(); markPackDirty(); renderRosterAndDict(); validateWorld();
}

function clearCharDictSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("charDict") && !confirm("切回新建词条将丢弃未提交输入，是否继续？")) return;
  editingCharDictName = null; setFormDirty("charDict", false);
  document.getElementById("charDictTitle").textContent = "全人物/外号快查字典（点击卡片可编辑）";
  ["cName", "cAliases", "cDesc"].forEach(id => { document.getElementById(id).value = ""; });
}
function loadCharDictIntoForm(c) {
  if (isFormDirty("charDict") && editingCharDictName !== c.name && !confirm(`切换到「${c.name}」将覆盖未提交输入，是否继续？`)) return;
  editingCharDictName = c.name; setFormDirty("charDict", false);
  document.getElementById("charDictTitle").textContent = `编辑词条：${c.name}`;
  document.getElementById("cName").value = c.name || ""; document.getElementById("cAliases").value = (c.aliases || []).join(","); document.getElementById("cDesc").value = c.desc || "";
}
function addCharDict() {
  const name = document.getElementById("cName").value.trim(); if (!name) return studioAlert("请填写标准名");
  const list = pack.characters_dict, oldObj = editingCharDictName ? list.find(x => x.name === editingCharDictName) : null;
  const obj = { ...(oldObj || {}), name, aliases: [...new Set(safeStrArr(document.getElementById("cAliases").value))], desc: document.getElementById("cDesc").value.trim() };
  if (editingCharDictName) {
    if (name !== editingCharDictName && list.some(x => x.name === name)) return studioAlert(`词条【${name}】已存在！`);
    const idx = list.findIndex(x => x.name === editingCharDictName); if (idx >= 0) list[idx] = obj; else list.push(obj);
  } else {
    if (list.some(x => x.name === name)) return studioAlert(`词条【${name}】已存在，请点击列表卡片编辑！`);
    list.push(obj);
  }
  setFormDirty("charDict", false); markPackDirty(); clearCharDictSelection(true); renderRosterAndDict();
}

function studioPersonActions(entry, entries, field = "avatar_ref") {
  const editingPack = pack;
  const actions = document.createElement("div");
  actions.className = "studio-person-actions";
  const chibi = field === "chibi_ref";
  const portrait = field === "portrait_ref";
  const title = chibi ? "Q 版小人" : portrait ? "全身立绘" : "头像";
  const profile = studioPersonProfile(entry.name);
  const ref = chibi ? profile.chibi_ref : portrait ? profile.portrait_ref : studioPersonRef(entry.name);
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".png,.jpg,.jpeg,.webp,.gif";
  picker.hidden = true;
  const upload = document.createElement("button");
  upload.type = "button";
  upload.textContent = chibi ? "Q↥" : portrait ? "立↥" : "↥";
  upload.title = `上传${title}（12 MiB）`;
  upload.setAttribute("aria-label", upload.title);
  upload.disabled = !hostConnected;
  if (!hostConnected) upload.title = `连接宿主后可上传${title}`;
  upload.onclick = () => picker.click();
  const clear = document.createElement("button");
  clear.type = "button";
  clear.textContent = "⊘";
  clear.title = `清除${title}`;
  clear.setAttribute("aria-label", clear.title);
  clear.disabled = !ref;
  const statusEl = document.createElement("span");
  statusEl.className = "hint";
  statusEl.style.cssText = "font-size:11px;margin:0;white-space:nowrap;";
  statusEl.hidden = true;
  const setActionStatus = (msg, tone = "") => {
    statusEl.hidden = !msg;
    statusEl.style.color = tone === "err" ? "var(--danger)" : tone === "ok" ? "var(--ok)" : "var(--muted)";
    statusEl.textContent = msg || "";
  };
  const update = nextRef => {
    if (pack !== editingPack || !entries.includes(entry)) throw new Error("人物已变更，请重新选择。");
    for (const list of [pack.world_config.roster, pack.characters_dict]) {
      const person = list.find(row => row.name === entry.name);
      if (!person) continue;
      if (nextRef) person[field] = nextRef;
      else delete person[field];
    }
    markPackDirty();
    renderRosterAndDict();
    renderStudioPeopleList();
    refreshStudioPresence(true);
    showToast(`${title}已${nextRef ? "更新" : "清除"}，请保存世界包。`, "ok");
  };
  clear.onclick = () => update("");
  picker.onchange = async () => {
    const file = picker.files[0];
    picker.value = "";
    if (!file) return;
    upload.disabled = clear.disabled = true;
    setActionStatus(`准备${title}…`);
    try {
      const blob = await prepareStudioImage(file);
      const nextRef = await uploadStudioImage(blob, chibi ? "chibi" : portrait ? "portrait" : "avatar", ({ phase, percent }) => {
        if (phase === "encoding") setActionStatus("编码中…");
        else if (phase === "uploading") setActionStatus(`上传中 ${percent}%`);
        else if (phase === "saving") setActionStatus("保存中…");
        else if (phase === "done") setActionStatus("上传成功！", "ok");
      });
      update(nextRef);
    } catch (err) {
      const errMsg = err.message || `${title}上传失败。`;
      setActionStatus(`失败：${errMsg}`, "err");
      showToast(errMsg, "err");
    } finally {
      upload.disabled = !hostConnected;
      clear.disabled = !ref;
    }
  };
  actions.append(upload, clear, statusEl, picker);
  if (chibi && ref) actions.prepend(studioPersonAvatar(entry.name, ref));
  if (field === "avatar_ref") {
    actions.append(studioPersonActions(entry, entries, "portrait_ref"));
    actions.append(studioPersonActions(entry, entries, "chibi_ref"));
  }
  return actions;
}

function journalBadge(text, tone = "") {
  const badge = document.createElement("span");
  badge.className = tone ? `tag ${tone}` : "tag";
  badge.textContent = text;
  return badge;
}

let rosterBatchMode = false;

function toggleRosterBatchMode() {
  rosterBatchMode = !rosterBatchMode;
  document.getElementById("rosterBatchToggle").setAttribute("aria-pressed", String(rosterBatchMode));
  document.getElementById("rosterBatchBar").hidden = !rosterBatchMode;
  renderRosterList();
  if (!rosterBatchMode) document.getElementById("rosterBatchToggle").focus();
}

function updateRosterTracking(rows, checked) {
  const changed = rows.filter(row => Boolean(row.track_away) !== checked);
  if (!changed.length) return;
  for (const row of changed) {
    row.track_away = checked;
    if (row.name === editingRosterName) document.getElementById("rTrackAway").checked = checked;
  }
  markPackDirty();
  showToast("有未保存修改，可点「保存世界包」。", "info");
  updateRosterBatchCount();
}

function updateRosterBatchCount() {
  const roster = pack.world_config.roster || [];
  const selected = roster.filter(row => row.track_away).length;
  document.getElementById("rosterBatchCount").textContent = `已勾选 ${selected} / ${roster.length} 人`;
}

function setFilteredRosterTracking(checked) {
  const rows = [];
  for (const checkbox of document.querySelectorAll("#rosterList .roster-batch-check input")) {
    if (checkbox.closest(".list-item").style.display === "none") continue;
    checkbox.checked = checked;
    rows.push(pack.world_config.roster[Number(checkbox.value)]);
  }
  updateRosterTracking(rows, checked);
}

function renderRosterList() {
  ensureRosterTrackingControls();
  const rEl = document.getElementById("rosterList");
  const scrollTop = rEl.scrollTop;
  rEl.replaceChildren();
  const tones = ["journal-indigo", "ok-tag", "warn-tag", "journal-rose"];
  (pack.world_config.roster || []).forEach((r, i) => {
    const oc = (r.only_cities && r.only_cities.length) ? `限定: ${r.only_cities.join(",")}` : "常驻住所";
    const trk = !rosterBatchMode && r.track_away ? " ｜ 已开行程追踪" : "";
    const pf = (r.transport_preferences && r.transport_preferences.length) ? ` ｜ 偏好: ${r.transport_preferences.join(",")}` : "";
    const group = r.group || "常驻";
    const badges = document.createElement("span"); badges.className = "journal-chips";
    const tone = tones[Array.from(group).reduce((sum, char) => sum + char.codePointAt(0), 0) % tones.length];
    badges.append(journalBadge(group, tone), journalBadge(`★ ${r.weight || 1}`, "warn-tag"));
    const card = makeListCard(r.name, `${oc}${trk}${pf}`, () => {
      if (editingRosterName === r.name) clearRosterSelection(true);
      pack.world_config.roster.splice(i, 1); cleanupMutexRulesForRosterChange(r.name, null); markPackDirty(); renderRosterAndDict(); validateWorld();
    }, rosterBatchMode ? null : () => loadRosterIntoForm(r), studioPersonActions(r, pack.world_config.roster));
    const avatar = studioPersonAvatar(r.name, studioPersonRef(r.name));
    avatar.classList.add(tone);
    card.classList.add("journal-leading");
    card.prepend(avatar);
    card.append(badges);
    if (rosterBatchMode) {
      const label = document.createElement("label");
      label.className = "roster-batch-check";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = i;
      checkbox.checked = Boolean(r.track_away);
      checkbox.setAttribute("aria-label", `${r.name}的行程追踪`);
      checkbox.onchange = () => updateRosterTracking([r], checkbox.checked);
      label.onclick = event => event.stopPropagation();
      label.append(checkbox, "追踪行程");
      card.prepend(label);
    }
    rEl.append(card);
  });
  filterRosterList(document.getElementById("rosterSearchInput").value);
  rEl.scrollTop = scrollTop;
  if (rosterBatchMode) updateRosterBatchCount();
}

function renderRosterAndDict() {
  renderRosterList();
  if (editingMutexRule && !(pack.world_config.mutex_rules || []).includes(editingMutexRule)) clearMutexForm();
  const mEl = document.getElementById("mutexList"); mEl.innerHTML = "";
  (pack.world_config.mutex_rules || []).forEach((m, i) => {
    const title = document.createElement("span"); title.className = "journal-chips";
    const name = document.createElement("strong"); name.textContent = m.target;
    title.append(name);
    if ((m.mutex_with || []).length) {
      const separator = document.createElement("span");
      separator.textContent = "✕";
      separator.setAttribute("aria-label", "互斥");
      title.append(separator, ...m.mutex_with.map(person => journalBadge(person, "journal-rose")));
    } else title.append(journalBadge("隔离说明"));
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "编辑";
    edit.setAttribute("aria-pressed", String(m === editingMutexRule));
    const select = () => loadMutexIntoForm(m, card, edit);
    const card = makeListCard(title, m.note || "", () => {
      if (m === editingMutexRule) clearMutexForm();
      pack.world_config.mutex_rules.splice(i, 1);
      markPackDirty();
      renderRosterAndDict();
      validateWorld();
    }, select, edit);
    edit.onclick = event => { event.stopPropagation(); select(); };
    card.classList.toggle("mutex-card-editing", m === editingMutexRule);
    mEl.appendChild(card);
  });
  const cEl = document.getElementById("charDictList"); cEl.innerHTML = "";
  (pack.characters_dict || []).forEach((c, i) => {
    const card = makeListCard(c.name, c.desc || "", () => {
      if (editingCharDictName === c.name) clearCharDictSelection(true);
      pack.characters_dict.splice(i, 1); markPackDirty(); renderRosterAndDict();
    }, () => loadCharDictIntoForm(c), studioPersonActions(c, pack.characters_dict));
    const avatar = studioPersonAvatar(c.name, studioPersonRef(c.name));
    const roster = (pack.world_config.roster || []).find(person => person.name === c.name);
    avatar.classList.add("journal-indigo");
    card.classList.add("journal-leading");
    card.prepend(avatar);
    const badges = document.createElement("span"); badges.className = "journal-chips";
    if (roster) badges.append(journalBadge(roster.group || "常驻", "journal-indigo"), journalBadge(`★ ${roster.weight || 1}`, "warn-tag"));
    for (const alias of c.aliases || []) badges.append(journalBadge(alias));
    if (badges.childElementCount) card.append(badges);
    cEl.append(card);
  });
}

// ---------- 世界书稳定 ID 编辑与风险审计操作 ----------
function generateNewLoreId() {
  const ex = new Set((pack.lore_entries || []).map(x => String(x && x.id || "")));
  let cand = "";
  do { cand = `lore_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`; } while (ex.has(cand));
  return cand;
}
function clearLoreSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("lore") && !confirm("切回新建世界书将丢弃未提交输入，是否继续？")) return;
  editingLoreId = null; editingLoreOrigKeysStr = ""; editingLoreOrigKeysArr = []; editingLoreOrigSecKeysStr = ""; editingLoreOrigSecKeysArr = [];
  setFormDirty("lore", false);
  const titleEl = document.getElementById("loreTitle"); if (titleEl) titleEl.textContent = "世界书条目（支持同名并存 · 点击条目可编辑）";
  const sv = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const sc = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  sv("lName", ""); sv("lPriority", 50); sv("lProb", 1); sv("lSticky", 3); sv("lCooldown", 0); sv("lDurSec", 0);
  sv("lKeys", ""); sv("lSecKeys", ""); sv("lLogic", "AND_ANY"); sv("lScopeUsers", ""); sv("lScopeGroups", ""); sv("lScopeSessions", ""); sv("lScopeAny", ""); sv("lScopeMatchMode", "all"); sv("lChatScope", "all");
  sc("lEnabled", true); sc("lConst", false); sc("lUseRegex", false); sc("lCase", false); sc("lWhole", false); sc("lExclRec", false); sc("lPrevRec", false); sv("lContent", "");
  const wb = document.getElementById("loreEditMetaHint"); if (wb) { wb.style.display = "none"; wb.textContent = ""; }
}
function addLore() {
  const name = (document.getElementById("lName")?.value || "").trim(), content = (document.getElementById("lContent")?.value || "").trim();
  if (!name || !content) return studioAlert("条目名和注入内容不能为空");
  const list = pack.lore_entries, oldIdx = editingLoreId ? list.findIndex(x => x && x.id === editingLoreId) : -1, oldObj = oldIdx >= 0 ? list[oldIdx] : null;
  const rawKeys = document.getElementById("lKeys")?.value || "", rawSec = document.getElementById("lSecKeys")?.value || "";
  const keys = (editingLoreId && rawKeys === editingLoreOrigKeysStr) ? [...editingLoreOrigKeysArr] : safeStrArr(rawKeys);
  const secondary_keys = (editingLoreId && rawSec === editingLoreOrigSecKeysStr) ? [...editingLoreOrigSecKeysArr] : safeStrArr(rawSec);
  let enabledNow = Boolean(document.getElementById("lEnabled")?.checked);
  let restrictedUnmapped = oldObj ? safeBool(oldObj.scope_restricted_unmapped, false) : false;
  let migrationStatus = oldObj ? String(oldObj.migration_status || "") : "";
  if (restrictedUnmapped && enabledNow) {
    if (confirm("该条目此前因含未映射限制被设为禁用草稿，确认已核对适用范围并解除隔离锁启用？")) { restrictedUnmapped = false; if (migrationStatus === "disabled_draft") migrationStatus = "converted"; }
    else enabledNow = false;
  }
  const scopeUsers = [...new Set(safeStrArr(document.getElementById("lScopeUsers")?.value || ""))];
  const scopeGroups = [...new Set(safeStrArr(document.getElementById("lScopeGroups")?.value || ""))];
  const scopeSessions = [...new Set(safeStrArr(document.getElementById("lScopeSessions")?.value || ""))];
  const scopeAny = [...new Set(safeStrArr(document.getElementById("lScopeAny")?.value || ""))];
  const chatScope = document.getElementById("lChatScope")?.value || "all";
  const hasExplicitScope = Boolean(scopeUsers.length || scopeGroups.length || scopeSessions.length || scopeAny.length || chatScope !== "all");
  const wasUnverifiedLegacyGlobal = Boolean(
    oldObj && !safeBool(oldObj.scope_verified, false)
    && !String(oldObj.source_format || "").trim()
    && !String(oldObj.source_id || "").trim()
    && !restrictedUnmapped
  );
  let scopeVerified = true;
  if (wasUnverifiedLegacyGlobal && !hasExplicitScope) {
    scopeVerified = confirm("该历史无来源条目未限定具体用户/群聊/会话范围，是否同时核准允许它按「全局范围」在所有聊天中触发？\n（点【取消】仅保存本次文字修改，保持隔离不全局生效）");
  }
  const entry = {
    ...(oldObj || {}), id: (oldObj && oldObj.id) ? oldObj.id : generateNewLoreId(), name, enabled: enabledNow,
    constant: Boolean(document.getElementById("lConst")?.checked), keys, secondary_keys,
    selective_logic: document.getElementById("lLogic")?.value || "AND_ANY", priority: safeInt(document.getElementById("lPriority")?.value, 50),
    probability: safeNum(document.getElementById("lProb")?.value, 1, 0, 1), sticky_turns: safeInt(document.getElementById("lSticky")?.value, 0, 0),
    duration_seconds: safeInt(document.getElementById("lDurSec")?.value, 0, 0, 31536000), cooldown_turns: safeInt(document.getElementById("lCooldown")?.value, 0, 0),
    scope_users: scopeUsers,
    scope_groups: scopeGroups,
    scope_sessions: scopeSessions,
    scope_any: scopeAny,
    scope_match_mode: String(document.getElementById("lScopeMatchMode")?.value || "all").toLowerCase() === "any" ? "any" : "all",
    scope_restricted_unmapped: restrictedUnmapped, scope_verified: scopeVerified,
    chat_scope: chatScope,
    use_regex: Boolean(document.getElementById("lUseRegex")?.checked), case_sensitive: Boolean(document.getElementById("lCase")?.checked),
    whole_word: Boolean(document.getElementById("lWhole")?.checked), exclude_recursion: Boolean(document.getElementById("lExclRec")?.checked),
    prevent_recursion: Boolean(document.getElementById("lPrevRec")?.checked), content
  };
  delete entry.disable; delete entry.disabled;
  if (migrationStatus) entry.migration_status = migrationStatus;
  if (!oldObj) entry.source_format = "manual";
  if (oldIdx >= 0) list[oldIdx] = entry; else list.push(entry);
  setFormDirty("lore", false); markPackDirty(); clearLoreSelection(true); renderLore(); validateWorld();
}
function loadLoreIntoForm(l) {
  if (!isPlainObj(l)) return;
  if (isFormDirty("lore") && editingLoreId !== l.id && !confirm(`切换到「${l.name}」将覆盖未提交输入，是否继续？`)) return;
  editingLoreId = l.id;
  editingLoreOrigKeysArr = Array.isArray(l.keys) ? [...l.keys] : safeStrArr(l.keys); editingLoreOrigKeysStr = editingLoreOrigKeysArr.join(",");
  editingLoreOrigSecKeysArr = Array.isArray(l.secondary_keys) ? [...l.secondary_keys] : safeStrArr(l.secondary_keys); editingLoreOrigSecKeysStr = editingLoreOrigSecKeysArr.join(",");
  setFormDirty("lore", false);
  const sv = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const sc = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  document.getElementById("loreTitle").textContent = `编辑世界书：${l.name} (${l.id})`;
  sv("lName", l.name || ""); sv("lPriority", safeInt(l.priority, 50)); sv("lProb", safeNum(l.probability, 1, 0, 1));
  sv("lSticky", l.sticky_turns === undefined || l.sticky_turns === null ? 0 : safeInt(l.sticky_turns, 0, 0));
  sv("lCooldown", safeInt(l.cooldown_turns, 0, 0)); sv("lDurSec", safeInt(l.duration_seconds, 0, 0));
  sv("lKeys", editingLoreOrigKeysStr); sv("lSecKeys", editingLoreOrigSecKeysStr); sv("lLogic", l.selective_logic || "AND_ANY");
  sv("lScopeUsers", (l.scope_users || []).join(",")); sv("lScopeGroups", (l.scope_groups || []).join(","));
  sv("lScopeSessions", (l.scope_sessions || []).join(",")); sv("lScopeAny", (l.scope_any || []).join(","));
  sv("lScopeMatchMode", l.scope_match_mode === "any" ? "any" : "all"); sv("lChatScope", l.chat_scope || "all");
  sc("lEnabled", safeBool(l.enabled, true)); sc("lConst", l.constant); sc("lUseRegex", l.use_regex); sc("lCase", l.case_sensitive);
  sc("lWhole", l.whole_word); sc("lExclRec", l.exclude_recursion); sc("lPrevRec", l.prevent_recursion); sv("lContent", l.content || "");
  const wb = document.getElementById("loreEditMetaHint");
  if (wb) {
    const notes = [];
    if (l.source_format) notes.push(`来源：${l.source_book || l.source_format}${l.source_id ? ` #${l.source_id}` : ""}`);
    if (l.scope_restricted_unmapped) notes.push("含导入隔离锁");
    if (Array.isArray(l.migration_warnings) && l.migration_warnings.length) notes.push(`迁移提示：${l.migration_warnings.join("；")}`);
    wb.textContent = notes.join(" ｜ "); wb.style.display = notes.length ? "block" : "none";
  }
}
function summarizeLoreScopeClient(l) {
  const parts = [];
  if (l.scope_restricted_unmapped) parts.push("未映射权限锁");
  if (l.chat_scope && l.chat_scope !== "all") parts.push(l.chat_scope === "group" ? "仅群聊" : "仅私聊");
  if ((l.scope_users || []).length) parts.push(`用户:${l.scope_users.length}`);
  if ((l.scope_groups || []).length) parts.push(`群:${l.scope_groups.length}`);
  if ((l.scope_sessions || []).length) parts.push(`会话:${l.scope_sessions.length}`);
  if ((l.scope_any || []).length) parts.push(`或匹配:${l.scope_any.length}`);
  return parts.length ? parts.join("/") + (l.scope_match_mode === "any" ? "(任一)" : "") : "全局";
}
function renderLore() {
  const lEl = document.getElementById("loreList"); if (!lEl) return;
  lEl.innerHTML = "";
  const entries = pack.lore_entries || [];
  if (!entries.length) { lEl.innerHTML = "<div class='hint'>暂无世界书条目。</div>"; return; }
  entries.forEach(l => {
    const dis = !safeBool(l.enabled, true) ? (l.migration_status === "disabled_draft" || l.scope_restricted_unmapped ? "[禁用草稿] " : "[已禁用] ") : "";
    const sub = `范围:${summarizeLoreScopeClient(l)} | 关键词:${(l.keys || []).join(",")} | 概率:${l.probability}`;
    const status = dis ? "off" : l.constant ? "pinned" : "triggered";
    const badges = document.createElement("span"); badges.className = "journal-chips";
    badges.append(journalBadge(`P${l.priority}`, "journal-indigo"), journalBadge(summarizeLoreScopeClient(l)),
      journalBadge(dis ? dis.trim().slice(1, -1) : l.constant ? "常驻" : "关键词激活", dis ? "journal-neutral" : l.constant ? "journal-indigo" : "ok-tag"));
    if (l.use_regex) badges.append(journalBadge("正则"));
    const card = makeListCard(l.name, `${l.source_book ? `${l.source_book} · ` : ""}${sub.slice(sub.indexOf(" | ") + 3)}`, () => {
      if (editingLoreId === l.id) clearLoreSelection(true);
      const idx = pack.lore_entries.findIndex(item => item && item.id === l.id); if (idx >= 0) pack.lore_entries.splice(idx, 1);
      markPackDirty(); renderLore(); validateWorld();
    }, () => loadLoreIntoForm(l));
    card.classList.add("journal-index", `journal-index-${status}`);
    card.append(badges);
    lEl.appendChild(card);
  });
}

async function batchActLore(action) {
  if (!hostConnected) return showToast("请连接宿主后执行批量世界书操作。", "info");
  if (writeOpInFlight) return showToast("上一笔请求正在处理中，请稍候。", "info");
  const isVerify = action === "verify_all_global";
  if (!confirm(isVerify ? "确认一键核准所有待核对的历史世界书条目按全局生效吗？" : "确认一键停用所有待核对的历史世界书条目吗？")) return;
  const myPackMut = ++packMutSeq, myStateMut = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "lore/batch_action", { action });
    bootstrapInvalidateSeq += 1;
    const pl = extractPayload(res);
    const canSync = !packDirty && !hasUnsavedFormInput() && !layoutPreviewPos && !cityLayoutPreviewMap;
    if (pl && myPackMut === packMutSeq) {
      applyBootstrapPayload(pl, { syncPack: canSync, updateApplied: true, updateEditorBaseVersion: canSync, applyLiveState: myStateMut === stateMutSeq });
    }
    showToast(res.message || "已完成批量操作。", "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally { inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false); }
}

function renderTab3WeatherList() {
  renderEcologyCounts();
  const host = document.getElementById("t3WeatherList");
  if (!host) return;
  host.innerHTML = "";
  const list = Array.isArray(pack.world_config && pack.world_config.weathers) ? pack.world_config.weathers : [];
  if (!list.length) { host.innerHTML = "<div class='hint'>暂无自定义天气，可点右上角新增。</div>"; return; }
  const catNames = { clear: "晴朗", rain_storm: "风雨", snow_cold: "寒雪", wind_dust_fog_hot: "风沙雾热", catastrophe: "灾害" };
  list.forEach((raw, idx) => {
    const parts = String(raw || "").split("|");
    const desc = parts[0].trim();
    const cat = parts[1] ? (catNames[parts[1].trim()] || parts[1].trim()) : "自动";
    const icon = document.createElement("span"); icon.className = "journal-weather-icon";
    icon.setAttribute("aria-hidden", "true");
    const glyphs = { clear: "☀️", rain_storm: "🌧️", snow_cold: "❄️", wind_dust_fog_hot: "🌪️", catastrophe: "🌪️" };
    icon.textContent = /雪|霜|冰雹/.test(desc) ? "❄️" : /龙卷|沙尘|台风|飓风|风沙|大风|狂风|浓雾/.test(desc) ? "🌪️"
      : /雨|雷/.test(desc) ? "🌧️" : /多云|阴天|云层/.test(desc) ? "🌤️" : /晴|阳光|日照/.test(desc) ? "☀️" : glyphs[parts[1]?.trim()] || "🌤️";
    const card = makeListCard(desc, `分类：${cat}`, () => {
      pack.world_config.weathers.splice(idx, 1);
      const area = document.getElementById("weathersArea");
      if (area) area.value = pack.world_config.weathers.join("\n");
      markPackDirty();
      renderTab3WeatherList();
    });
    card.classList.add("journal-leading");
    card.prepend(icon);
    host.appendChild(card);
  });
}
function toggleTab3WeatherAdd() {
  const box = document.getElementById("t3WeatherAddBox");
  if (box) box.style.display = box.style.display === "none" ? "block" : "none";
}
function addTab3WeatherItem() {
  const txt = (document.getElementById("t3NewWText")?.value || "").trim();
  if (!txt) return showToast("请输入天气描述。", "err");
  const cat = document.getElementById("t3NewWCat")?.value || "clear";
  if (!Array.isArray(pack.world_config.weathers)) pack.world_config.weathers = [];
  pack.world_config.weathers.unshift(`${txt}|${cat}`);
  const area = document.getElementById("weathersArea");
  if (area) area.value = pack.world_config.weathers.join("\n");
  document.getElementById("t3NewWText").value = "";
  document.getElementById("t3WeatherAddBox").style.display = "none";
  markPackDirty();
  renderTab3WeatherList();
  showToast(`已添加天气「${txt}」到草稿。`, "ok");
}

function filterRosterList(q) {
  const kw = String(q || "").trim().toLowerCase();
  document.querySelectorAll("#rosterList .list-item").forEach(el => {
    el.style.display = (!kw || (el.textContent || "").toLowerCase().includes(kw)) ? "" : "none";
  });
}
function filterCharDictList(q) {
  const kw = String(q || "").trim().toLowerCase();
  document.querySelectorAll("#charDictList .list-item").forEach(el => {
    el.style.display = (!kw || (el.textContent || "").toLowerCase().includes(kw)) ? "" : "none";
  });
}

async function runLoreAudit() {
  if (!hostConnected) return showToast("连接宿主后可执行完整世界书体检。", "info");
  try { const res = await apiCall("GET", "lore/audit"); const a = extractPayload(res); if (a) { renderLoreAuditPanel(a); showToast("已完成世界书来源与权限体检。", "ok"); } }
  catch (err) { showToast(err.message || String(err), "err"); }
}
async function actOnAuditLoreEntry(entryId, action) {
  if (writeOpInFlight) return showToast("上一笔请求正在处理中，请稍候。", "info");
  if (action === "verify_global" && !confirm("确认允许该无来源旧条目按「全局范围」在所有聊天中触发吗？")) return;
  const myPackMut = ++packMutSeq, myStateMut = ++stateMutSeq;
  bootstrapInvalidateSeq += 1; inFlightMutations += 1; setWriteBusy(true);
  try {
    const res = await apiCall("POST", "lore/action", { entry_id: entryId, action });
    bootstrapInvalidateSeq += 1;
    const payload = extractPayload(res);
    const canSyncLocalPack = !packDirty && !hasUnsavedFormInput() && !layoutPreviewPos && !cityLayoutPreviewMap;
    if (payload && myPackMut === packMutSeq) {
      applyBootstrapPayload(payload, {
        syncPack: canSyncLocalPack,
        updateApplied: true,
        updateEditorBaseVersion: canSyncLocalPack,
        applyLiveState: myStateMut === stateMutSeq
      });
    }
    showToast(res.message || "已更新条目权限状态。", "ok");
  } catch (err) { bootstrapInvalidateSeq += 1; showToast(err.message || String(err), "err"); }
  finally { inFlightMutations = Math.max(0, inFlightMutations - 1); setWriteBusy(false); }
}
function renderLoreAuditPanel(audit) {
  const sumEl = document.getElementById("loreAuditSummary"), listEl = document.getElementById("loreAuditList");
  if (!sumEl || !listEl || !isPlainObj(audit)) return;
  sumEl.innerHTML = ""; listEl.innerHTML = "";
  const bar = document.createElement("div"); bar.className = "journal-chips journal-health";
  [[`总条目 ${audit.total || 0}`, "tag"], [`已启用 ${audit.enabled_count || 0}`, "tag ok-tag"], [`禁用草稿 ${audit.disabled_draft_count || 0}`, audit.disabled_draft_count ? "tag draft" : "tag"], [`历史无来源全局(已隔离) ${audit.unverified_global_count || 0}`, audit.unverified_global_count ? "tag warn-tag" : "tag"]].forEach(([t, c]) => {
    const sp = document.createElement("span"); sp.className = c; sp.textContent = t; bar.appendChild(sp);
  });
  sumEl.appendChild(bar);
  const flagged = (audit.items || []).filter(it => isPlainObj(it) && (it.status === "disabled_draft" || it.status === "unverified_global" || (it.warnings || []).length));
  if (!flagged.length) { listEl.innerHTML = "<div class='ok'>当前没有禁用草稿或未核对的历史全局风险条目。</div>"; return; }
  flagged.forEach(it => {
    const row = document.createElement("div"); row.className = "preview-item";
    const head = document.createElement("div"); head.className = "list-head";
    const t = document.createElement("span"); t.style.cursor = "pointer"; t.style.color = "var(--primary)"; t.textContent = `${it.name || "-"} (${it.id || "-"})`;
    t.onclick = () => { const target = (pack.lore_entries || []).find(x => x && x.id === it.id); if (target) loadLoreIntoForm(target); };
    const acts = document.createElement("div"); acts.style.display = "flex"; acts.style.gap = "6px"; acts.style.alignItems = "center";
    const badge = document.createElement("span"); badge.className = it.status === "disabled_draft" ? "tag draft" : "tag warn-tag";
    badge.textContent = it.status === "disabled_draft" ? "禁用草稿" : (it.status === "unverified_global" ? "历史无来源已隔离" : "待核对");
    acts.appendChild(badge);
    if (it.status === "unverified_global") {
      const bOk = document.createElement("button"); bOk.className = "primary"; bOk.textContent = "确认允许全局"; bOk.onclick = () => actOnAuditLoreEntry(it.id, "verify_global");
      const bDis = document.createElement("button"); bDis.className = "danger"; bDis.textContent = "停用"; bDis.onclick = () => actOnAuditLoreEntry(it.id, "disable");
      acts.appendChild(bOk); acts.appendChild(bDis);
    }
    head.appendChild(t); head.appendChild(acts); row.appendChild(head);
    const sub = document.createElement("div"); sub.className = "hint"; sub.textContent = `启用：${it.enabled ? "开" : "关"} ｜ 范围：${it.scope_summary || "-"}`; row.appendChild(sub);
    if ((it.warnings || []).length) { const wd = document.createElement("div"); wd.className = "preview-warnings"; wd.textContent = it.warnings.join("；"); row.appendChild(wd); }
    listEl.appendChild(row);
  });
}

// ---------- 表单脏标绑定、全图校验、列表缩放、导入导出与启动接管 ----------
function bindCityFormDirtyListeners() {
  const bindGroup = (ids, formKey) => {
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el || el.dataset.dirtyBound) return;
      el.dataset.dirtyBound = "1";
      const onEdit = () => setFormDirty(formKey, true);
      el.addEventListener("input", onEdit); el.addEventListener("change", onEdit);
    });
  };
  bindGroup(["cityName", "cityRegion", "cityClimate", "cityDesc", "cityLandmarks", "cityFoods", "cityWeathers", "cityStayMin", "cityStayMax", "cityImageRef", "cityLocked"], "city");
  bindGroup(["bName", "bType", "bDesc", "bChars", "bImageRef", "bEvents", "bWidth", "bHeight", "bLocked", "bIsAmbient"], "building");
  bindGroup(["zoneName", "zoneWeight", "zoneAttr", "zoneTags", "zoneImageRef", "zoneLocked"], "zone");
  bindGroup(["evName", "evWeight", "evDesc"], "event");
  bindGroup(["festDate", "festName", "festFoods"], "fest");
  bindGroup(["rName", "rGroup", "rWeight", "rOnlyCities", "rTags", "rTransportPrefs", "rTrackAway"], "roster");
  bindGroup(["mTarget", "mMutexWith", "mNote"], "mutex");
  bindGroup(["cName", "cAliases", "cDesc"], "charDict");
  bindGroup(["lName", "lPriority", "lProb", "lSticky", "lCooldown", "lDurSec", "lKeys", "lSecKeys", "lLogic", "lScopeUsers", "lScopeGroups", "lScopeSessions", "lScopeAny", "lScopeMatchMode", "lChatScope", "lEnabled", "lConst", "lUseRegex", "lCase", "lWhole", "lExclRec", "lPrevRec", "lContent"], "lore");
}

function validateWorld(options = {}) {
  const ignoreOut = Boolean(options && options.ignoreOutOfBoundsWarn);
  const cities = (pack.world_config.cities || []).map(c => c.name), routes = pack.world_config.routes || [], mode = pack.pack_meta.travel_mode || "cruise", isLocal = mode === "local_daily";
  const msg = document.getElementById("validateMsg");
  const setStatus = (level, text) => { if (msg) { msg.className = level === "error" ? "warn" : (level === "warn" ? "amber" : "ok"); msg.textContent = text; } return { level, message: text }; };
  if (cities.length !== new Set(cities).size) return setStatus("error", "存在重复的同名城市。");
  if (!cities.length && mode === "cruise") return setStatus("error", "长途模式至少需要 1 座城市。");
  const citySet = new Set(cities);
  if (routes.some(r => !citySet.has(r.from) || !citySet.has(r.to) || r.from === r.to)) return setStatus("error", "存在无效航线端点。");
  const deg = getDegreeMap(), isolated = cities.filter(c => (deg[c] || 0) === 0);
  if (!isLocal && cities.length > 1 && isolated.length) return setStatus("error", `存在孤立城市：${isolated.join("、")}`);
  if (!(pack.world_config.event_seeds || []).length) return setStatus("error", "日常事件由头池为空。");
  if (!ignoreOut) {
    const dims = getMapWorldSize(), outB = (pack.world_config.cities || []).filter(c => { const p = nodePos[c.name] || normalizeCityPos(c.pos); return p && (p.x > dims.w || p.y > dims.h); });
    if (outB.length) return setStatus("warn", `有城市超出画布 (${dims.w}×${dims.h})：${outB.map(c => c.name).join("、")}`);
  }
  return setStatus("ok", isLocal ? `校验通过（当日直达模式，${cities.length} 处）。` : `世界地图校验通过（${cities.length} 座城市、${routes.length} 条海陆空航线）。`);
}

function renderAll() {
  if (!document.getElementById("zoneRoomSemantics")?.childElementCount) fillZoneRoomFields(null);
  const pm = pack.pack_meta || {};
  const outdoor = document.getElementById("residenceOutdoor");
  if (outdoor) outdoor.value = pm.residence_outdoor || "auto";
  document.getElementById("packName").value = pm.name || "";
  document.getElementById("packVersion").value = pm.version || "1.0.0";
  document.getElementById("packAuthor").value = pm.author || "";
  document.getElementById("packTravelMode").value = pm.travel_mode || "cruise";
  document.getElementById("packTravelSubject").value = pm.travel_subject === "character_solo" ? "character_solo" : "mobile_base";
  document.getElementById("packBaseName").value = pm.base_name || "";
  document.getElementById("packCharacterName").value = pm.character_name || "";
  const descEl = document.getElementById("packDesc"); if (descEl) descEl.value = pm.desc || "";
  const wsEl = document.getElementById("packWorldStyle"); if (wsEl) wsEl.value = pm.world_style || "modern";
  const avEl = document.getElementById("packAwayVerb"); if (avEl) avEl.value = pm.away_verb || "外出";
  const ct = document.getElementById("packCharacterTags"); if (ct) ct.value = safeStrArr(pm.character_tags).join(",");
  const wb = document.getElementById("packWorldMapImageRef"); if (wb) wb.value = pm.world_map_image_ref || "";
  const mw = document.getElementById("packMapWidth"), mh = document.getElementById("packMapHeight");
  if (mw) mw.value = pm.map_width ?? ""; if (mh) mh.value = pm.map_height ?? "";
  syncCarrierDropdowns();
  if (window.LivingWorldStudioMapEngine && typeof window.LivingWorldStudioMapEngine.syncFromPack === "function") {
    window.LivingWorldStudioMapEngine.syncFromPack();
  }

  // 历法、时区与计时写法表单回填
  const calEl = document.getElementById("packCalendarMode");
  if (calEl) calEl.value = pm.calendar_mode === "era" ? "era" : "real";
  const eraEl = document.getElementById("packEraLabel");
  if (eraEl) eraEl.value = pm.era_label || "";
  const emEl = document.getElementById("packEraMonth");
  if (emEl) emEl.value = pm.era_month !== undefined && pm.era_month !== null && pm.era_month !== "" ? pm.era_month : "";
  const edEl = document.getElementById("packEraDay");
  if (edEl) edEl.value = pm.era_day !== undefined && pm.era_day !== null && pm.era_day !== "" ? pm.era_day : "";
  const tzmEl = document.getElementById("packTimezoneMode");
  if (tzmEl) tzmEl.value = ["sync", "fixed", "offset"].includes(pm.timezone_mode) ? pm.timezone_mode : "sync";
  const tzoEl = document.getElementById("packTimezoneOffset");
  if (tzoEl) tzoEl.value = pm.timezone_offset_hours !== undefined && pm.timezone_offset_hours !== null && pm.timezone_offset_hours !== "" ? pm.timezone_offset_hours : 8;
  const tnEl = document.getElementById("packDefaultTimeNotation");
  if (tnEl) tnEl.value = pm.default_time_notation === "traditional" ? "traditional" : "numeric";

  document.getElementById("mealsArea").value = (pack.world_config.base_meals || []).join("\n");
  document.getElementById("weathersArea").value = (pack.world_config.weathers || []).join("\n");
  document.getElementById("carryArea").value = (pack.world_config.carry_items || []).join("\n");
  document.getElementById("wardrobeArea").value = (pack.world_config.backup_wardrobe || []).join("\n");
  document.getElementById("forbiddenInput").value = (pack.world_config.forbidden_characters || []).join(",");
  document.getElementById("splitGroup").value = (pack.persona_splits || {}).group_chat || "";
  document.getElementById("splitLate").value = (pack.persona_splits || {}).private_primary_late_night || "";
  document.getElementById("splitPriv").value = (pack.persona_splits || {}).private_general || "";
  document.getElementById("eggsArea").value = (pack.flavor_eggs || []).join("\n");
  renderRoutes(); renderMap(); renderZonesAndEvents(); renderFestivals(); renderTab3WeatherList(); renderRosterAndDict(); renderLore(); renderWorldviewSidebarInfo();
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refresh === "function") window.LivingWorldFloorEditor.refresh();
  if (window.LivingWorldStudioResidenceEnhanced && typeof window.LivingWorldStudioResidenceEnhanced.refreshVisualEnhancements === "function") window.LivingWorldStudioResidenceEnhanced.refreshVisualEnhancements();
  if (window.LivingWorldStudioResidenceEngine && typeof window.LivingWorldStudioResidenceEngine.refresh === "function") window.LivingWorldStudioResidenceEngine.refresh();
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.refresh === "function") window.LivingWorldTransportUI.refresh();
  if (detailCityName) renderCityDetailCard();
  if (activeInteriorCityName) renderCityInterior();
}

function initResizableLists() {
  document.querySelectorAll(".resizable-list[data-pref-key]").forEach(listEl => {
    if (listEl.id === "charLocList") return;
    if (listEl.dataset.resizeMounted) return;
    listEl.dataset.resizeMounted = "1";
    const prefKey = `lw_list_h_${listEl.getAttribute("data-pref-key")}`, defaultH = safeInt(listEl.getAttribute("data-default-h"), 220, 110, 1200), expandedH = Math.max(520, defaultH * 2);
    let savedH = defaultH; try { const raw = localStorage.getItem(prefKey); if (raw) savedH = safeInt(raw, defaultH, 110, 1200); } catch (_) {}
    const wrap = document.createElement("div"); wrap.className = "resizable-list-wrap";
    if (listEl.style.marginTop) { wrap.style.marginTop = listEl.style.marginTop; listEl.style.marginTop = "0"; }
    listEl.parentNode.insertBefore(wrap, listEl); wrap.appendChild(listEl);
    const bar = document.createElement("div"); bar.className = "list-resize-bar";
    const grip = document.createElement("span"); grip.textContent = "═══ 上下拖动调整框高 ═══";
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "list-resize-toggle";
    const setH = (h, persist = true) => {
      const ch = Math.max(110, Math.min(1200, Math.round(h)));
      listEl.style.maxHeight = `${ch}px`; listEl.style.height = `${ch}px`;
      if (persist) try { localStorage.setItem(prefKey, String(ch)); } catch (_) {}
      btn.textContent = ch > defaultH + 40 ? "恢复默认" : "展开列表";
    };
    btn.onclick = (e) => { e.stopPropagation(); setH((parseInt(listEl.style.maxHeight || defaultH, 10) || defaultH) > defaultH + 40 ? defaultH : expandedH, true); };
    bar.appendChild(grip); bar.appendChild(btn); wrap.appendChild(bar); setH(savedH, false);
    bar.addEventListener("mousedown", (ev) => {
      if (ev.target === btn) return; ev.preventDefault();
      const sy = ev.clientY, sh = listEl.getBoundingClientRect().height || defaultH;
      const onM = (m) => setH(sh + (m.clientY - sy), false);
      const onU = (u) => { window.removeEventListener("mousemove", onM); window.removeEventListener("mouseup", onU); setH(sh + (u.clientY - sy), true); };
      window.addEventListener("mousemove", onM); window.addEventListener("mouseup", onU);
    });
  });
}

let localFileImportSeq = 0;
document.getElementById("fileInput")?.addEventListener("change", (ev) => {
  const file = ev.target.files[0]; if (!file) return;
  if ((packDirty || hasUnsavedFormInput() || Boolean(layoutPreviewPos) || Boolean(cityLayoutPreviewMap)) && !confirm(`载入本地完整 JSON【${file.name}】将覆盖当前草稿，是否继续？`)) { ev.target.value = ""; return; }
  const myImportSeq = ++localFileImportSeq;
  const startPackSeq = packEditSeq;
  const startFormSeq = formEditSeq;
  const startPack = pack;
  const reader = new FileReader();
  const canApplyImport = () => myImportSeq === localFileImportSeq && pack === startPack
    && packEditSeq === startPackSeq && formEditSeq === startFormSeq && !writeOpInFlight;
  reader.onload = async (e) => {
    if (!canApplyImport()) return;
    try {
      const parsed = JSON.parse(e.target.result), err = validateFullPackStructure(parsed);
      if (err) return studioAlert(`导入失败：${err}`);
      const merged = deepNormalizePack(parsed); if (!merged) return studioAlert("导入失败：JSON 根结构无效。");
      const wizard = window.LivingWorldLoaderWizard;
      const layout = wizard?.chooseImportLayout ? await wizard.chooseImportLayout(merged) : "preserve";
      if (!layout) return;
      if (!canApplyImport()) return showToast("等待导入确认期间工作区已变化，请重新选择 JSON。", "info");
      const draft = wizard?.prepareMapDraft?.(merged, layout) ?? merged;
      clearAllFormDirtyFlags(); cancelLayoutPreview(true); cancelCityRelayoutPreview(true); closeCityDetailCard(); exitCityInteriorView(true);
      resetLinkModeState(); resetMapEditLock(); switchSidebarState("world");
      pack = draft; nodePos = Object.create(null); syncNodePosFromPack();
      window.LivingWorldTerrain?.resetModes?.();
      wizard?.updateLoaderCache?.(pack, worldState);
      clearCitySelection(true); clearZoneForm(true); clearEventForm(true); clearFestForm(); clearRosterSelection(true); clearMutexForm(); clearCharDictSelection(true); clearLoreSelection(true);
      markPackDirty(); renderAll(); fitAllCitiesInView(true); renderOverview(); validateWorld();
      showToast("已载入本地 JSON 到画布；请点「保存并应用世界包」写入服务器。", "ok");
    } catch (err) { studioAlert("导入 JSON 失败：" + err); }
  };
  reader.readAsText(file, "utf-8"); ev.target.value = "";
});

function exportPack() {
  if (window.LivingWorldStudioResidenceEngine) {
    window.LivingWorldStudioResidenceEngine.sanitizeDraft();
    const residenceCheck = window.LivingWorldStudioResidenceEngine.validateDraft();
    if (!residenceCheck.ok) return studioAlert(`住所导出已阻止：\n${residenceCheck.errors.join("\n")}`);
  }
  if (layoutPreviewPos) {
    if (confirm("当前有地区排布预览未应用，是否在导出前立即应用到草稿？\n（点【取消】将中止导出，方便你先核对）")) {
      applyLayoutPreview(true);
    } else {
      return;
    }
  }
  if (cityLayoutPreviewMap) {
    if (confirm("当前有城内排布预览未应用，是否在导出前立即应用到草稿？\n（点【取消】将中止导出，方便你先核对）")) {
      if (!applyCityRelayoutPreview(true)) return;
    } else {
      return;
    }
  }
  if (hasUnsavedFormInput()) {
    const dirtyForms = getDirtyFormNames();
    if (!confirm(`⚠️ 右侧【${dirtyForms.join("、")}】有尚未点击提交按钮的输入，导出文件将不包含这些未提交内容。\n是否仍要继续导出？`)) {
      return;
    }
  }
  const res = validateWorld(); if (res.level === "error") return studioAlert(`导出已阻止：\n${res.message}`);
  syncPackPosFromNodePos();
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `${(pack.pack_meta.name || "world_pack").replace(/[\\/:*?"<>|]/g, "_")}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function applyTheme(theme) {
  const t = String(theme || "").toLowerCase();
  const validThemes = ["parchment", "nightblue", "dark", "foggy", "forest", "dusk", "light"];
  let mapped = t;
  // Map legacy "dark" → "nightblue", "light" → "parchment"
  if (t === "dark") mapped = "nightblue";
  if (t === "light" || t === "") mapped = "parchment";
  if (!validThemes.includes(mapped)) mapped = "parchment";
  document.documentElement.setAttribute("data-theme", mapped === "nightblue" ? "dark" : mapped);
  document.documentElement.style.colorScheme = mapped === "nightblue" ? "dark" : "light";
}

let studioHostTheme;
let studioThemePreference;

function applyHostStudioTheme(theme) {
  studioHostTheme = theme;
  if (!studioThemePreference || studioThemePreference === "host") applyTheme(theme);
}

function bindFeedbackButtons() {
  document.querySelectorAll("#btnCopyDiag, [data-action='copy-diag']").forEach(b => {
    if (!b.dataset.bound) { b.dataset.bound = "1"; b.addEventListener("click", copyDesensitizedDiagnostics); }
  });
  document.querySelectorAll("#btnOpenIssues, [data-action='open-issues']").forEach(b => {
    if (!b.dataset.bound) { b.dataset.bound = "1"; b.addEventListener("click", openGitHubIssues); }
  });
}

async function initApp() {
  const transport = document.getElementById("templateTransportMount");
  const basics = document.querySelector(".map-page > .world-basics");
  if (transport && basics) (transport.previousElementSibling || transport).before(basics);
  const mapSvg = document.getElementById("mapSvg");
  if (mapSvg && typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      if (mapSvg.clientWidth && mapSvg.clientHeight) applyMapViewBox(false);
    }).observe(mapSvg);
  }
  initResizableLists(); bindCityFormDirtyListeners(); bindFeedbackButtons();
  syncCarrierDropdowns({ autoCorrectCarrier: false });
  if (window.LivingWorldStudioResidenceEngine && typeof window.LivingWorldStudioResidenceEngine.init === "function") window.LivingWorldStudioResidenceEngine.init();
  if (window.LivingWorldPageIO && typeof window.LivingWorldPageIO.init === "function") window.LivingWorldPageIO.init();
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.init === "function") window.LivingWorldTerrain.init();
  if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.init === "function") window.LivingWorldTransportUI.init();
  if (window.LivingWorldStudioResidenceEnhanced && typeof window.LivingWorldStudioResidenceEnhanced.init === "function") window.LivingWorldStudioResidenceEnhanced.init();


  const badge = document.getElementById("connBadge");
  const bridgeOptions = [window.AstrBotPluginView, window.AstrBotPluginPage];
  try {
    if (window.parent && window.parent !== window) {
      bridgeOptions.push(window.parent.AstrBotPluginPage, window.parent.AstrBotPluginView);
    }
  } catch (_) {}
  try {
    let bridgeFailure = null;
    for (const option of bridgeOptions) {
      if (!option || typeof option.ready !== "function" || typeof option.apiGet !== "function" || typeof option.apiPost !== "function") {
        continue;
      }
      try {
        // 第 1 毫秒瞬间接管宿主小圆圈，由我们的 260×260px 舞台接管加载态
        const ctx = await option.ready();
        hostBridge = option;
        hostConnected = true;
        if (badge) badge.textContent = "已连接宿主";
    if (ctx && ctx.theme) applyHostStudioTheme(ctx.theme); else if (typeof hostBridge.getTheme === "function") applyHostStudioTheme(hostBridge.getTheme());
    if (typeof hostBridge.onThemeChange === "function") hostBridge.onThemeChange(applyHostStudioTheme);
        const bootOk = await reloadFromServer({ initial: true });
        if (!bootOk) {
          renderAll(); renderOverview(); renderConfigPanel();
          if (badge) badge.textContent = "宿主已连接（接口拉取失败）";
        }
        return;
      } catch (err) {
        bridgeFailure = err;
      }
    }
    hostConnected = false;
    if (badge) badge.textContent = bridgeFailure ? "宿主桥接初始化失败" : "离线预览模式";
    if (bridgeFailure) showToast("宿主桥接初始化失败：" + (bridgeFailure.message || bridgeFailure), "err");
    const restored = restoreOfflineWorldDraft();
    offlineDraftReady = true;
    if (restored) {
      syncNodePosFromPack();
      restoreWorldMapViewPref();
      renderAll();
      renderOverview();
    } else {
      loadDemoModern(true);
    }
    renderConfigPanel();
    if (window.LivingWorldPageIO && typeof window.LivingWorldPageIO.refresh === "function") window.LivingWorldPageIO.refresh();
    if (window.LivingWorldTransportUI && typeof window.LivingWorldTransportUI.refresh === "function") window.LivingWorldTransportUI.refresh();
  } finally {
    if (window.LivingWorldLoaderWizard) {
      window.LivingWorldLoaderWizard.hideLoader();
      window.LivingWorldLoaderWizard.maybePromptFirstTime(pack);
    }
  }
}

const MOBILE_CARRIER_OPTIONS = [
  { value: "airship", label: "梭形飞空艇" },
  { value: "ship", label: "海船" },
  { value: "space_station", label: "空间站" },
  { value: "rv", label: "旅行房车" },
  { value: "train", label: "长途列车" },
  { value: "carrier", label: "移动基地" }
];

const FIXED_CARRIER_OPTIONS = [
  { value: "apartment", label: "普通住宅公寓" },
  { value: "courtyard", label: "回字四合院" },
  { value: "villa", label: "花园别墅" },
  { value: "tower", label: "渐缩塔楼" }
];

const OFFLINE_WORLD_DRAFT_KEY = "lw_world_studio_offline_draft_v1";
let offlineDraftReady = false;
let offlineDraftWriteFailed = false;

function saveOfflineWorldDraft() {
  if (!offlineDraftReady || hostConnected) return;
  try {
    syncPackPosFromNodePos();
    const meta = pack.pack_meta;
    if (!String(meta.terrain_seed ?? "").trim()) {
      meta.terrain_seed = window.LivingWorldStudioMapEngine?.getTerrainSeed?.(pack)
        || `${meta.name || "world"}:${meta.map_width || 2400}:${meta.map_height || 1500}`;
    }
    localStorage.setItem(OFFLINE_WORLD_DRAFT_KEY, JSON.stringify(pack));
    offlineDraftWriteFailed = false;
  } catch (err) {
    if (!offlineDraftWriteFailed) console.warn("无法保存世界工坊离线草稿", err);
    offlineDraftWriteFailed = true;
  }
}

function restoreOfflineWorldDraft() {
  try {
    const data = JSON.parse(localStorage.getItem(OFFLINE_WORLD_DRAFT_KEY) || "null");
    if (!isPlainObj(data?.pack_meta) || !isPlainObj(data?.world_config)) return false;
    const draft = deepNormalizePack(data);
    if (!draft) return false;
    pack = draft;
    nodePos = Object.create(null);
    return true;
  } catch (err) {
    console.warn("无法恢复世界工坊离线草稿", err);
    return false;
  }
}

function getCarrierOptionsForSubject(subj) {
  return subj === "character_solo" ? FIXED_CARRIER_OPTIONS : MOBILE_CARRIER_OPTIONS;
}

function normalizeResidenceCarrier(value) {
  const key = String(value ?? "").trim().toLowerCase();
  switch (key) {
    case "四层移动母舰":
    case "4层移动母舰基地":
    case "移动母舰基地":
    case "移动基地":
    case "mobile_base":
    case "mothership": return "carrier";
    case "fantasy":
    case "octagon": return "tower";
    case "fuselage": return "airship";
    case "yacht": return "ship";
    case "rect":
    case "modern_apartment":
    case "duplex": return "apartment";
    default: return key;
  }
}

function getCarrierLabelByValue(val) {
  const all = [...MOBILE_CARRIER_OPTIONS, ...FIXED_CARRIER_OPTIONS];
  const hit = all.find(o => o.value === val);
  return hit ? hit.label : String(val || "住所载体");
}

function syncHomeCitySelect() {
  const wrap = document.getElementById("packHomeCityWrap");
  const sel = document.getElementById("packHomeCity");
  const isFixed = (pack.pack_meta && pack.pack_meta.travel_subject) === "character_solo";
  if (wrap) wrap.style.display = isFixed ? "" : "none";
  if (!sel) return;
  const cities = Array.isArray(pack.world_config && pack.world_config.cities) ? pack.world_config.cities : [];
  sel.innerHTML = "";
  if (!cities.length) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "暂无城市，请先新建";
    sel.appendChild(opt);
    sel.value = "";
    return;
  }
  cities.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.name;
    opt.textContent = c.region ? `${c.name} · ${c.region}` : c.name;
    sel.appendChild(opt);
  });
  const savedHome = String((pack.pack_meta && pack.pack_meta.home_city) || "").trim();
  if (savedHome && cities.some(c => c.name === savedHome)) {
    sel.value = savedHome;
  } else {
    sel.value = cities[0].name;
  }
}

function populateCarrierSelectEl(sel, options, selectedVal) {
  if (!sel) return;
  sel.innerHTML = "";
  options.forEach(item => {
    const opt = document.createElement("option");
    opt.value = item.value;
    opt.textContent = item.label;
    sel.appendChild(opt);
  });
  sel.value = options.some(item => item.value === selectedVal) ? selectedVal : (options[0]?.value || "");
}

function syncCarrierDropdowns(opts = {}) {
  const meta = pack.pack_meta;
  let subj = meta.travel_subject === "character_solo" ? "character_solo" : "mobile_base";
  let curCarrier = normalizeResidenceCarrier(meta.carrier_type);
  if (!opts.respectSubject) {
    if (FIXED_CARRIER_OPTIONS.some(item => item.value === curCarrier)) subj = "character_solo";
    if (MOBILE_CARRIER_OPTIONS.some(item => item.value === curCarrier)) subj = "mobile_base";
  }
  const options = getCarrierOptionsForSubject(subj);
  if (!options.some(item => item.value === curCarrier)) curCarrier = options[0].value;
  if (opts.autoCorrectCarrier !== false) {
    meta.carrier_type = curCarrier;
    meta.travel_subject = subj;
  }
  const subjectSelect = document.getElementById("packTravelSubject");
  if (subjectSelect) subjectSelect.value = subj;

  const packSel = document.getElementById("packCarrierType");
  const craftSel = document.getElementById("carrierCraftType");
  populateCarrierSelectEl(packSel, options, curCarrier);
  populateCarrierSelectEl(craftSel, options, curCarrier);

  if (packSel && !packSel.dataset.bound) {
    packSel.dataset.bound = "1";
    packSel.addEventListener("change", () => syncCarrierTypeSelection(packSel.value));
  }
  if (craftSel && !craftSel.dataset.bound) {
    craftSel.dataset.bound = "1";
    craftSel.addEventListener("change", () => {
      cancelCarrierCraftConfirm();
      syncCarrierTypeSelection(craftSel.value);
    });
  }
  const styleSel = document.getElementById("carrierCraftStyle");
  if (styleSel && !styleSel.dataset.bound) {
    styleSel.dataset.bound = "1";
    styleSel.addEventListener("change", () => cancelCarrierCraftConfirm());
  }

  syncHomeCitySelect();
}

function syncCarrierTypeSelection(nextVal) {
  const val = normalizeResidenceCarrier(nextVal);
  if (!val) return;
  const isMobileVal = MOBILE_CARRIER_OPTIONS.some(o => o.value === val);
  const isFixedVal = FIXED_CARRIER_OPTIONS.some(o => o.value === val);
  if (!isMobileVal && !isFixedVal) return;

  pack.pack_meta.travel_subject = isMobileVal ? "mobile_base" : "character_solo";
  pack.pack_meta.carrier_type = val;
  syncCarrierDropdowns();
  markPackDirty();
  saveOfflineWorldDraft();
  window.LivingWorldStudioResidenceEngine?.refresh?.();
  window.LivingWorldFloorEditor?.refresh?.();
  renderWorldviewSidebarInfo();
  renderMap();
  if (!hostConnected) renderOverview();
}

window.onTravelSubjectChange = function () {
  const subjSel = document.getElementById("packTravelSubject");
  const nextSubj = (subjSel && subjSel.value === "character_solo") ? "character_solo" : "mobile_base";
  pack.pack_meta.travel_subject = nextSubj;
  syncCarrierDropdowns({ respectSubject: true });
  cancelCarrierCraftConfirm();
  syncMeta();
  window.LivingWorldStudioResidenceEngine?.refresh?.();
  window.LivingWorldFloorEditor?.refresh?.();
};

// 六主题选择器逻辑
window.toggleThemePicker = function () {
  const picker = document.getElementById("lwThemePicker");
  const backdrop = document.getElementById("lwThemeBackdrop");
  if (!picker) return;
  const isOpen = picker.classList.contains("open");
  if (isOpen) {
    picker.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
  } else {
    picker.classList.add("open");
    if (backdrop) backdrop.classList.add("open");
    updateThemePickerActive();
  }
};

window.closeThemePicker = function () {
  const picker = document.getElementById("lwThemePicker");
  const backdrop = document.getElementById("lwThemeBackdrop");
  if (picker) picker.classList.remove("open");
  if (backdrop) backdrop.classList.remove("open");
};

window.selectTheme = function (themeKey) {
  studioThemePreference = themeKey;
  applyTheme(themeKey === "host" ? studioHostTheme : themeKey);
  try {
    localStorage.setItem("lw_local_theme", themeKey);
    localStorage.setItem("lw_theme", themeKey);
  } catch (_) {}
  updateThemePickerActive();
  closeThemePicker();
  if (typeof renderMap === "function") renderMap();
  if (activeInteriorCityName) renderCityInterior();
};

function updateThemePickerActive() {
  const theme = document.documentElement.getAttribute("data-theme");
  const cur = !studioThemePreference || studioThemePreference === "host"
    ? "host"
    : (theme === "dark" ? "nightblue" : (theme || "parchment"));
  document.querySelectorAll(".lw-theme-opt").forEach((el) => {
    if (el.getAttribute("data-theme") === cur) {
      el.classList.add("active");
    } else {
      el.classList.remove("active");
    }
  });
}

// Legacy toggle for backward compatibility (now opens picker)
window.toggleLocalTheme = window.toggleThemePicker;


window.onSeasonPreviewChange = function (val) {
  const season = val || document.getElementById("seasonPreviewSelect")?.value || "auto";
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.setSeasonPreview === "function") {
    window.LivingWorldTerrain.setSeasonPreview(season);
  }
  renderMap();
};

window.craftCarrierLayoutServer = function () {
  const pop = document.getElementById("floorCraftConfirmPop");
  const txt = document.getElementById("floorCraftConfirmText");
  const topCarrier = document.getElementById("carrierCraftType") || document.getElementById("packCarrierType");
  const topStyle = document.getElementById("carrierCraftStyle");
  const carrierVal = (topCarrier && topCarrier.value) || (pack.pack_meta && pack.pack_meta.carrier_type) || "apartment";
  const carrierLabel = getCarrierLabelByValue(carrierVal);
  const styleVal = (topStyle && topStyle.value) || "grid";
  const styleLabel = styleVal === "organic" ? "曲径通廊" : "方正序格";
  if (txt) {
    txt.textContent = `确认按「${carrierLabel} · ${styleLabel}」重新拼合所有楼层吗？现有房间保留，未锁定房间将按新载体重新规划。`;
  }
  if (pop) {
    pop.style.display = "block";
    try { pop.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) {}
    return;
  }
  return window.confirmCarrierCraftServer();
};

window.cancelCarrierCraftConfirm = function () {
  const pop = document.getElementById("floorCraftConfirmPop");
  if (pop) pop.style.display = "none";
};

window.confirmCarrierCraftServer = function () {
  window.cancelCarrierCraftConfirm();
  const topCarrier = document.getElementById("carrierCraftType") || document.getElementById("packCarrierType");
  const topStyle = document.getElementById("carrierCraftStyle");
  const carrierVal = (topCarrier && topCarrier.value) || (pack.pack_meta && pack.pack_meta.carrier_type) || "apartment";
  const styleVal = (topStyle && topStyle.value) || "grid";
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor._setCraftStyle === "function") {
    window.LivingWorldFloorEditor._setCraftStyle(styleVal);
  }
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor._craftCarrier === "function") {
    return window.LivingWorldFloorEditor._craftCarrier({
      skipConfirm: true,
      carrier: carrierVal,
      style: styleVal
    });
  }
  showToast("楼层拼合工坊尚未加载。", "err");
};

window.generateResidenceFromBlueprint = function (blueprintId) {
  if (!blueprintId) {
    showToast("请选择住所蓝图类型。", "err");
    return false;
  }
  if (window.LivingWorldStudioResidenceEnhanced && typeof window.LivingWorldStudioResidenceEnhanced.generateRoomsFromBlueprint === "function") {
    const success = window.LivingWorldStudioResidenceEnhanced.generateRoomsFromBlueprint(blueprintId);
    if (success) {
      if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refresh === "function") {
        window.LivingWorldFloorEditor.refresh();
        window.LivingWorldFloorEditor.previewRelayout(false);
        window.LivingWorldFloorEditor.applyRelayout();
      }
      if (window.LivingWorldStudioResidenceEngine && typeof window.LivingWorldStudioResidenceEngine.refresh === "function") {
        window.LivingWorldStudioResidenceEngine.refresh();
      }
      return true;
    }
  }
  showToast("住所蓝图生成功能尚未加载。", "err");
  return false;
};

window.validateResidenceDraft = function () {
  if (window.LivingWorldStudioResidenceEnhanced && typeof window.LivingWorldStudioResidenceEnhanced.validateResidenceDraft === "function") {
    const result = window.LivingWorldStudioResidenceEnhanced.validateResidenceDraft();
    if (result.ok) {
      showToast("住所数据结构检查通过：所有房间均在 indoor_zones，楼层结构正常。", "ok");
    } else {
      showToast(`住所数据异常：${result.errors.join("；")}`, "err");
    }
    return result.ok;
  }
  showToast("住所验证功能尚未加载。", "err");
  return false;
};

window.syncAwayTrackingPolicy = function (val) {
  const pol = val || document.getElementById("awayTrackingPolicy")?.value || "by_character";
  pack.pack_meta.away_tracking_policy = ["by_character", "self_only", "all_ensemble"].includes(pol) ? pol : "by_character";
  markPackDirty();
  if (!hostConnected) renderOverview();
};

window.openGithubIssues = openGitHubIssues;

(function applySavedLocalTheme() {
  try {
    const saved = localStorage.getItem("lw_local_theme") || localStorage.getItem("lw_theme");
    studioThemePreference = saved;
    if (saved && saved !== "host") applyTheme(saved);
  } catch (_) {}
})();

initApp();
const residenceLook = document.getElementById("residenceLook");
if (residenceLook) {
  residenceLook.value = window.LivingWorldIndoorStyles.getChoice();
  residenceLook.addEventListener("change", () => {
    window.LivingWorldIndoorStyles.setChoice(residenceLook.value);
    window.LivingWorldFloorEditor?.refreshView?.();
  });
}
document.getElementById("cityMapStyle")?.addEventListener("change", () => window.LivingWorldFloorEditor?.refreshView?.());
document.getElementById("residenceOutdoor")?.addEventListener("change", event => {
  pack.pack_meta.residence_outdoor = event.currentTarget.value;
  markPackDirty();
  saveOfflineWorldDraft();
  window.LivingWorldFloorEditor?.refreshView?.();
});
let lastResidenceLight = "";
window.addEventListener("pagehide", saveOfflineWorldDraft);
setInterval(() => {
  if (hostConnected && !document.hidden) renderOverviewClockAndTimeline(true);
  if (!document.hidden && !dragSession && !buildingDragSession) refreshStudioPresence();
  const svg = document.getElementById("mapSvg");
  if (!document.hidden && svg?.getClientRects().length) syncWorldMapLighting(svg);
  const citySvg = document.getElementById("cityMapSvg");
  if (!document.hidden && activeInteriorCityName && citySvg?.getClientRects().length) {
    window.LivingWorldCityStyles.refreshLight(citySvg, window.LivingWorldStudioMapEngine.getVisualState());
  }
  if (!document.hidden && document.getElementById("feSvg")?.getClientRects().length) {
    const view = window.LivingWorldStudioMapEngine.getVisualState();
    const liveOutdoor = pack.pack_meta.residence_outdoor === "map_live" ? getResidenceMapScene().revision : "";
    const nextLight = `${view.season}/${view.hour}/${view.theme}/${liveOutdoor}`;
    if (lastResidenceLight !== nextLight) {
      lastResidenceLight = nextLight;
      window.LivingWorldFloorEditor?.refreshView?.();
    }
  }
}, 1000);
setInterval(refreshLiveOverview, 15000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLiveOverview();
});

// ---------- views/world-studio/app.js 全文件完整拼接完毕 ----------