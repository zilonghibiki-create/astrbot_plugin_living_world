// ---------- views/world-studio/app.js [Part 1/3] ----------
const GITHUB_REPO_URL = "https://github.com/your-org/astrbot_plugin_living_world";
const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues/new`;

// 安全时间常量（需在顶部声明以避免 ReferenceError）
const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = 86400000;

// 安全存储助手：沙箱环境（无 allow-same-origin）下连访问 localStorage/sessionStorage 属性本身都会抛 SecurityError，
// 所以必须在 try 块内部访问 window.localStorage / window.sessionStorage，失败时平滑降级到内存 Map。
const studioSafeStorageFallback = new Map();
const studioSafeSessionFallback = new Map();

function studioSafeStorageGet(handle, fallback) {
  try {
    const val = window.localStorage.getItem(handle);
    return val !== null ? val : fallback;
  } catch (_) {
    return studioSafeStorageFallback.has(handle) ? studioSafeStorageFallback.get(handle) : fallback;
  }
}
function studioSafeStorageSet(handle, val) {
  try {
    window.localStorage.setItem(handle, val);
  } catch (_) {
    studioSafeStorageFallback.set(handle, val);
  }
}
function studioSafeStorageRemove(handle) {
  try {
    window.localStorage.removeItem(handle);
  } catch (_) {
    studioSafeStorageFallback.delete(handle);
  }
}

function studioSafeSessionGet(handle, fallback) {
  try {
    const val = window.sessionStorage.getItem(handle);
    return val !== null ? val : fallback;
  } catch (_) {
    return studioSafeSessionFallback.has(handle) ? studioSafeSessionFallback.get(handle) : fallback;
  }
}
function studioSafeSessionSet(handle, val) {
  try {
    window.sessionStorage.setItem(handle, val);
  } catch (_) {
    studioSafeSessionFallback.set(handle, val);
  }
}

window.studioSafeStorageGet = studioSafeStorageGet;
window.studioSafeStorageSet = studioSafeStorageSet;
window.studioSafeStorageRemove = studioSafeStorageRemove;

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

document.querySelectorAll("[data-world-label-size]").forEach(input => {
  const value = Number(studioSafeStorageGet(`lw-world-label-${input.dataset.worldLabelSize}`, "100") || 100);
  if (Number.isFinite(value)) input.value = String(Math.max(60, Math.min(220, value)));
});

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
      characters: [...new Set([...safeStrArr(b.characters), ...safeStrArr(b.usual_npcs)])], w: bw, h: bh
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
        only_cities: [...new Set([...safeStrArr(r.only_cities), ...safeStrArr(r.limited_cities)])], tags: [...new Set(safeStrArr(r.tags))],
        track_away: safeBool(r.track_away, false),
        transport_preferences: [...new Set(safeStrArr(r.transport_preferences))]
      });
      delete rosterMap.get(nm).limited_cities;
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
      if (!await studioConfirm(`⚠️ 检测到当前${reasons.join("；")}。\n分页面导出读取的是服务器已保存版本，不包含上述未保存内容。\n\n确定仍要导出旧服务器数据吗？（建议先点取消并保存世界包）`)) {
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

function applyDynamicCarryResult(payload, promotedName) {
  worldState.dynamic_carry_items = payload.dynamic_carry_items;
  worldState.carry_item = payload.carry_item || "";
  if (!Array.isArray(payload.carry_items)) return;
  const pool = packDirty ? [...pack.world_config.carry_items] : [...payload.carry_items];
  if (payload.carry_items.includes(promotedName) && !pool.includes(promotedName)) pool.push(promotedName);
  pack.world_config.carry_items = pool;
  editorBasePackVersion = payload.pack_version;
  document.getElementById("carryArea").value = pool.join("\n");
  window.syncDietJournalCards?.();
  renderEcologyCounts();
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
    window.renderDynamicCarryItems?.();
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
    wantSyncPack = await studioConfirm(`当前有未保存的世界包修改${dirtyForms.length ? `（含：${dirtyForms.join("、")}）` : ""}。\n确定放弃草稿并重新同步服务器数据吗？`);
  }
  let wantSyncConfig = true;
  if (!initial && dirtyConfigFields.size > 0) wantSyncConfig = await studioConfirm("「6. 插件全局配置」有未保存修改，确定放弃并重新拉取吗？");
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
    if (isPlainObj(payload.three_day_overview)) {
      appliedThreeDayOverview = payload.three_day_overview;
      renderOverviewDayCards();
    }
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
    }).catch(() => "").then(src => {
      if (!src) studioAssetCache.delete(ref);
      return src;
    });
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
            const kind = ["portrait", "avatar", "icon", "chibi"][index];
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
  add("rect", { x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius, fill: "transparent" });
  drawIndoorPerson(layer, x, y, radius * .8, person, onOpen, 0, true);
  svg.appendChild(layer);
}

let showStudioPeople = true;
function setStudioPeople(visible) {
  showStudioPeople = visible;
  document.querySelectorAll("[data-studio-people]").forEach(control => { control.checked = visible; });
  refreshStudioPresence(true);
}

function studioPeople(clock = currentOverviewClock()) {
  const live = liveTimelineState || worldState || {};
  if (live.stale_day ?? isLiveStateStale()) return [];
  const rows = live.character_locations ?? worldState?.character_locations;
  if (!Array.isArray(rows)) return [];
  const zones = pack?.world_config?.indoor_zones || [];
  return rows.filter(row => isPlainObj(row) && typeof row.name === "string" && row.name.trim()).map(row => {
    const schedule = Object.hasOwn(live.npc_schedules || {}, row.name) ? live.npc_schedules[row.name] : null;
    const time = clock.time_numeric;
    const current = Array.isArray(schedule) && schedule.find(({ start, end }) =>
      start < end ? start <= time && time < end : time >= start || time < end);
    if (current) return { ...row, schedule, current,
      city: current.city || row.city, spot: current.location, activity: current.activity,
      zone_id: current.room_id, building_id: current.building_id || "",
      location_type: current.room_name ? "indoor" : current.building_name || current.building_id ? "city" : "offstage" };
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
  if (["in_transit", "offstage"].includes(row.location_type)) return "";
  if (presence.cruising && presence.subject === "mobile_base" && ["indoor", "departing"].includes(row.location_type)) return "";
  if (presence.subject === "character_solo" && ["indoor", "departing"].includes(row.location_type)) return presence.home;
  return studioPlace(pack.world_config.cities, row.city)?.name || "";
}

function studioMapPeople() {
  if (!showStudioPeople) return [];
  const config = pack.world_config;
  const excluded = new Set(safeStrArr(config.forbidden_characters));
  excluded.add(getSubjectDisplayInfo().charName);
  excluded.add(pack.pack_meta?.character_name);
  const live = liveTimelineState || worldState || {};
  const active = new Map();
  for (const row of studioPeople()) {
    const name = row.name.trim();
    if (!excluded.has(name) && !active.has(name)) active.set(name, { ...row, name });
  }
  // 实时位置已投影外出轨迹；仅在缺失时补取同日快照，途中也占用姓名。
  if (!(live.stale_day ?? isLiveStateStale())) {
    const tracks = live.away_tracks ?? (!live.character_locations && live.date === worldState?.date ? worldState?.away_tracks : []);
    for (const track of tracks || []) {
      const name = track?.name?.trim();
      if (!name || excluded.has(name) || track.status === "returned") continue;
      const row = active.get(name);
      if (row?.location_type === "in_transit") continue;
      if (row?.city === track.current_city && track.status !== "in_transit" && row.location_type !== "offstage") continue;
      active.set(name, { name, city: track.current_city, location_type: track.status, spot: track.reason });
    }
  }
  const people = [...active.values()];
  for (const profile of config.roster || []) {
    const name = profile?.name?.trim();
    if (!name || excluded.has(name) || active.has(name) || Number(profile.weight ?? 1) <= 0) continue;
    const cities = new Set([...safeStrArr(profile.only_cities), ...safeStrArr(profile.limited_cities)]);
    for (const city of cities) {
      if (!config.cities.some(item => item.name === city)) continue;
      people.push({ name, city, role: profile.role || "地区常驻", presence_tag: "地区常驻",
        status: profile.identity || profile.faction || "地区常驻" });
    }
  }
  return people;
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
  const group = make("g", compact ? { transform: `translate(${x},${y})`, "pointer-events": "none" } :
    { class: "studio-people-button", transform: `translate(${x},${y})`, style: "pointer-events:auto;cursor:pointer", role: "button", tabindex: 0, "aria-label": row.name });
  parent.append(group);
  const tip = make("title", {}); tip.textContent = `${row.name} · ${row.status || ""}`; group.append(tip);
  const visual = make("g", {}); group.append(visual);
  const avatarOnlyRef = profile.avatar_ref || (row.ref && row.ref !== profile.portrait_ref && row.ref !== profile.chibi_ref ? row.ref : "");
  const refs = [[profile.chibi_ref, "chibi"], [profile.portrait_ref, "portrait"], [avatarOnlyRef, "avatar"]].filter(([ref]) => ref);
  const render = async index => {
    visual.replaceChildren();
    visual.removeAttribute("transform");
    if (index >= refs.length) {
      const badgeW = compact ? radius * 2.2 : Math.max(radius * 2.2, Math.min(radius * 3.8, (row.name || "?").length * 8 + 12));
      visual.append(make("rect", { x: -badgeW / 2, y: -radius * .68, width: badgeW, height: radius * 1.36, rx: radius * .68, fill: "#475569", stroke: "#e2e8f0", "stroke-width": 1.4 }));
      const text = make("text", { y: compact ? radius * .33 : 3.5, fill: "white", "text-anchor": "middle", "font-size": compact ? radius : Math.max(9, radius * .72), "font-weight": 700 }); text.textContent = compact ? Array.from(row.name || "?")[0] : row.name || "?"; visual.append(text); return;
    }
    const [ref, mode] = refs[index];
    const src = await studioImageSrc(ref).catch(() => "");
    if (!group.isConnected) return;
    if (!src) return render(index + 1);
    if (mode === "chibi") {
      const foot = radius * (compact ? 1.05 : .7);
      const base = make("g", { transform: `translate(0,${foot})`, "pointer-events": "none" });
      const shadow = make("g", {});
      for (const scale of [1, .78, .55]) shadow.append(make("ellipse", {
        rx: radius * scale, ry: radius * .21 * scale, fill: "#132238", opacity: .13
      }));
      const image = make("image", { class: "fe-chibi", x: -radius, y: -2.2 * radius,
        width: 2 * radius, height: 2.2 * radius, preserveAspectRatio: "xMidYMax meet" });
      image.onerror = () => render(index + 1);
      image.onload = () => {
        if (!image.isConnected || compact) return;
        const width = Math.min(96, Array.from(label.textContent).length * 10 + 10);
        label.setAttribute("y", foot + 12);
        label.setAttribute("fill", "white");
        label.setAttribute("stroke", "none");
        if (width === 96) {
          label.setAttribute("textLength", 86);
          label.setAttribute("lengthAdjust", "spacingAndGlyphs");
        }
        group.insertBefore(make("rect", { x: -width / 2, y: foot + 1, width, height: 14, rx: 7,
          fill: "#17263e", "fill-opacity": .9, stroke: "#fff", "stroke-opacity": .85 }), label);
        group.dispatchEvent(new CustomEvent("fe-chibi-ready", { detail: { image, shadow } }));
      };
      base.append(shadow, image);
      visual.append(make("rect", { x: -radius, y: foot - 2.2 * radius, width: 2 * radius, height: 2.2 * radius, fill: "transparent" }), base);
      image.setAttribute("href", src);
      return;
    }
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
    if (compact) visual.setAttribute("transform", `translate(0,${radius * .44}) scale(.94)`);
    visual.append(make("ellipse", { cy: radius * .72, rx: radius * .82, ry: radius * .23, fill: "#334155", opacity: .28 }));
    if (mode === "portrait") {
      visual.append(make("rect", { x: -radius * .8, y: -radius * 1.68, width: radius * 1.6, height: radius * 2.38, rx: 4, fill: "#f8fafc", stroke: "#fff", "stroke-width": 2 }));
      visual.append(make("rect", { x: -radius * .5, y: radius * .64, width: radius * 1.0, height: radius * .14, rx: 2, fill: "#cbd5e1" }));
    }
    const image = make("image", {
      x: -radius * .74, y: -radius * 1.62, width: radius * 1.48, height: radius * 2.26,
      preserveAspectRatio: "xMidYMid meet"
    });
    image.onerror = () => render(index + 1); image.setAttribute("href", src); visual.append(image);
  };
  render(0);
  if (compact) return group;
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
  const applyStyle = (kind) => {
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
      hintLine.textContent = row.lead ? "暂无可用形象，可在主页上传" : "暂无可用形象，可在「人物与字典」上传";
      hintLine.hidden = false;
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
  card.append(title, mediaBox);
  const traits = renderRosterTraits(profile);
  if (traits) card.append(traits);
  card.append(detail);
  if (row.schedule) {
    const schedule = document.createElement("section");
    schedule.className = "studio-npc-schedule";
    schedule.dataset.person = row.name;
    card.append(schedule);
    renderStudioNpcSchedule(schedule, row);
  }
  panel.append(card); load();
}

function renderStudioNpcSchedule(section, row) {
  const stamp = JSON.stringify([row?.current, row?.schedule]);
  if (section.dataset.periodStamp === stamp) return;
  section.dataset.periodStamp = stamp;
  const now = document.createElement("p");
  now.textContent = row?.current ? `当前：${row.current.location} · ${row.current.activity}` : "当前行程待刷新";
  section.replaceChildren(now);
  if (!row?.schedule) return;
  const title = document.createElement("strong"); title.textContent = "今日分时段行程";
  const list = document.createElement("ul"); list.className = "hint";
  list.style.cssText = "list-style:none;margin:4px 0;padding:0;";
  for (const slot of row.schedule) {
    const item = document.createElement("li");
    item.textContent = `${slot.start}–${slot.end} · ${slot.location} · ${slot.activity}`;
    item.style.padding = "3px 5px";
    if (slot.start === row.current?.start) {
      item.setAttribute("aria-current", "time");
      item.style.cssText += ";font-weight:700;background:var(--card-soft);border-inline-start:3px solid currentColor";
    }
    list.append(item);
  }
  section.append(title, list);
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

function drawStudioPeople(svg, radius, locate, scope = svg.id, people = null) {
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
  const activeRows = showStudioPeople ? (people ?? studioPeople()) : [];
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
    rows.push({ ...row, presence_tag: row.presence_tag || (svg.id === "mapSvg" ? "巡航在场" : ""),
      ref: row.ref || studioPersonRef(row.name), floor: row.floor || pack.world_config.indoor_zones?.find(zone => zone.id === row.zone_id)?.floor_id, weight: Math.max(0.1, weight) });
  }
  const show = (id, rows) => {
    if (!panel) return;
    panel.dataset.studioPlace = id;
    panel.hidden = !rows;
    panel.replaceChildren();
    if (!rows) return;
    const heading = panel.closest(".studio-edit-drawer")?.querySelector(".studio-edit-head strong");
    if (heading && svg.id !== "feSvg") heading.textContent = `同点在场 · ${rows.length} 人`;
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
    const npcs = svg.id === "cityMapSvg" ? rows.filter(row => !row.lead) : [];
    const faces = npcs.length ? npcs : rows;
    let head = faces.find(row => row.lead) || faces.find(row => row.name === studioPeopleDraws.get(id));
    if (!head) {
      let draw = Math.random() * faces.reduce((sum, row) => sum + row.weight, 0);
      head = faces.find(row => (draw -= row.weight) < 0) || faces[faces.length - 1];
      if (faces.length > 1) studioPeopleDraws.set(id, head.name);
    }
    const badge = {
      label: `${studioPersonLabel(head)}${rows.length > 1 ? ` · 共 ${rows.length} 人` : ""}`,
      glyph: Array.from(head.name || "TA")[0], live: head.lead, person: !head.lead,
      source: head.ref ? studioImageSrc(head.ref) : null, extra: faces.length - 1,
      onOpen: () => {
        if (svg.id === "mapSvg") {
          const travelCard = document.getElementById("studioTravelCard");
          if (travelCard) travelCard.hidden = true;
        }
        if (panel && !panel.hidden && panel.dataset.studioPlace === id) return closeStudioPeople(svg);
        if (!panel) return;
        if (svg.id === "cityMapSvg") { cityInspectorCollapsed = true; syncCityWorkspaceButtons(); }
        show(id, rows);
        showStudioDrawer(svg.parentElement, [panel], svg.id === "feSvg" ? "人物互动详情" : `同点在场 · ${rows.length} 人`, () => {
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
  const scheduled = new Set(live.filter(row => row.schedule).map(row => row.name));
  for (const row of live) {
    if ((row.schedule && row.location_type !== "city") || row.location_type === "in_transit" || studioPersonCity(row, presence) !== city.name) continue;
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
    if (rows.has(name) || scheduled.has(name) || name === leadName) continue;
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
  const people = studioPeople();
  const stamp = JSON.stringify([pos.trip, pos.city, pos.area, pos.status, pos.desc, pos.indoors, pos.room?.id, people, studioPersonRoutes()]);
  if (!force && studioPresenceStamp === stamp) return;
  studioPresenceStamp = stamp;
  if (document.getElementById("mapSvg")?.getClientRects().length && !dragSession) renderMap();
  if (document.getElementById("cityMapSvg")?.getClientRects().length && !buildingDragSession) renderCityInteriorMap(true);
  if (document.getElementById("feSvg")?.getClientRects().length) window.LivingWorldFloorEditor?.refreshPresence?.();
  for (const section of document.querySelectorAll(".studio-npc-schedule")) {
    renderStudioNpcSchedule(section, people.find(row => row.name === section.dataset.person));
  }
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




const overviewToneFields = {
  group_chat: ["overviewToneGroup", "splitGroup"],
  private_primary_late_night: ["overviewToneLate", "splitLate"],
  private_general: ["overviewTonePrivate", "splitPriv"],
};


const memoryBridgeLabels = { connected: "已连接", enabled: "已启用", disabled: "未开启", not_detected: "未检测到", incompatible: "已检测到 · 建议接口不可用" };


let overviewCastSize = "10";
const saved = studioSafeStorageGet("lw_overview_cast", null);
if (["10", "20", "50", "100", "all"].includes(saved)) overviewCastSize = saved;




let studioModelsRequest;

let overviewCompanionLinked = false;


async function resetEmpty(skipConfirm = false) {
  if (!skipConfirm && !await studioConfirm("确定要清空当前全部编辑内容，重新建一份空白世界包吗？")) return;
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

async function loadDemoModern(skipConfirm = false) {
  if (!skipConfirm && !await studioConfirm("确定要载入「现代都市日常」示例包并覆盖当前画布内容吗？")) return;
  clearAllFormDirtyFlags(); cancelLayoutPreview(true); cancelCityRelayoutPreview(true); closeCityDetailCard(); exitCityInteriorView(true);
  resetLinkModeState(); resetMapEditLock();
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.resetModes === "function") window.LivingWorldTerrain.resetModes();
  switchSidebarState("world");
  pack = deepNormalizePack({
    pack_meta: {
      name: "现代都市 · 晴窗日常", version: "1.2.0", author: "给TA的世界",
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
  if (idx === 3) window.syncDietJournalCards?.();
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
  panels = (panels || []).filter(Boolean);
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


const NATION_COLOR_PALETTE = [
  "#2563eb", "#059669", "#d97706", "#7c3aed",
  "#dc2626", "#0891b2", "#db2777", "#65a30d"
];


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

function getDegreeMap() {
  const deg = Object.create(null);
  (pack.world_config.cities || []).forEach(c => { deg[c.name] = 0; });
  (pack.world_config.routes || []).forEach(r => { if (hasOwnProp(deg, r.from) && hasOwnProp(deg, r.to)) { deg[r.from] += 1; deg[r.to] += 1; } });
  return deg;
}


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

window.isMapBusyInteracting = () => Boolean(dragSession || panSession?.moved || linkMode || mobileOrbitPickMode);


const worldRouteStyles = {
  air: { label: "空航", color: "#a5e7ff", edge: "#345a86", dash: "1,6" },
  rail: { label: "铁路", color: "#d4dce8", edge: "#303846", dash: "2,6" },
  land: { label: "陆路", color: "#ffd094", edge: "#8c4829" },
  sea: { label: "水路", color: "#24a8ff", edge: "#153e71", dash: "9,5" }
};
let allMobileTracks = false;
let mobileTrackSelection = "";

window.getTerritoryOwnerAt = getTerritoryOwnerAt;


let worldBackdropChange = 0;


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

async function clearCitySelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("city") && !await studioConfirm("当前城市表单有未保存输入，切回新建将丢弃这些输入，是否继续？")) return;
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

async function selectCity(name, skipConfirm = false) {
  if (!skipConfirm && selectedCity === name && isFormDirty("city")) { switchSidebarState("city"); return; }
  if (!skipConfirm && isFormDirty("city") && selectedCity !== name && !await studioConfirm(`切换到【${name}】将覆盖当前城市表单未提交输入，是否继续？`)) return;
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

async function deleteSelectedCity() {
  if (!selectedCity) return;
  const delName = selectedCity;
  const affected = (pack.world_config.roster || []).filter(p => (p.only_cities || []).includes(delName) && (p.only_cities || []).filter(c => c !== delName).length === 0);
  if (affected.length > 0) {
    if (!await studioConfirm(`删除【${delName}】后，仅限定该城的人物【${affected.map(p => p.name).join("、")}】也将同步移出，是否继续？`)) return;
    const aset = new Set(affected.map(p => p.name));
    pack.world_config.roster = (pack.world_config.roster || []).filter(p => !aset.has(p.name));
    affected.forEach(p => cleanupMutexRulesForRosterChange(p.name, null));
    if (editingRosterName && aset.has(editingRosterName)) clearRosterSelection(true);
  } else if (!await studioConfirm(`确定删除城市【${delName}】及其相连路线吗？`)) return;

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

// ---------- Tab 2 / 3 / 4 / 5 表单与列表（含同伴按需追踪与软偏好） ----------
let readZoneRoomFields = () => ({});
function fillZoneRoomFields(room) {
  const host = document.getElementById("zoneRoomSemantics");
  if (host) readZoneRoomFields = window.LivingWorldRooms.mountFields(host, room, pack.world_config.roster || [], () => setFormDirty("zone", true));
}

async function clearZoneForm(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("zone") && !await studioConfirm("清空住所房间表单将丢弃未提交输入，是否继续？")) return;
  editingZoneName = null; setFormDirty("zone", false);
  fillZoneRoomFields(null);
  ["zoneName", "zoneAttr", "zoneTags", "zoneImageRef"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  if (document.getElementById("zoneWeight")) document.getElementById("zoneWeight").value = 2;
  if (document.getElementById("zoneNoiseLevel")) document.getElementById("zoneNoiseLevel").value = "normal";
  const lk = document.getElementById("zoneLocked"); if (lk) lk.checked = false;
}
async function clearEventForm(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("event") && !await studioConfirm("清空事件表单将丢弃未提交输入，是否继续？")) return;
  editingEventName = null; setFormDirty("event", false);
  ["evName", "evDesc"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  if (document.getElementById("evWeight")) document.getElementById("evWeight").value = 3;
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
  bindGroup(["rName", "rGroup", "rWeight", "rOnlyCities", "rTags", "rTransportPrefs", "rTrackAway", ...rosterTraitFields.map(([, id]) => id)], "roster");
  bindGroup(["mTarget", "mMutexWith", "mNote"], "mutex");
  bindGroup(["cName", "cAliases", "cDesc"], "charDict");
  bindGroup(["lName", "lPriority", "lProb", "lSticky", "lCooldown", "lDurSec", "lKeys", "lSecKeys", "lLogic", "lScopeUsers", "lScopeGroups", "lScopeSessions", "lScopeAny", "lScopeMatchMode", "lChatScope", "lEnabled", "lConst", "lUseRegex", "lCase", "lWhole", "lExclRec", "lPrevRec", "lContent"], "lore");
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
    }, async () => {
      if (isFormDirty("zone") && editingZoneName !== z.name && !await studioConfirm(`切换到「${z.name}」将覆盖未提交输入，是否继续？`)) return;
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
    }, async () => {
      if (isFormDirty("event") && editingEventName !== e.name && !await studioConfirm(`切换到「${e.name}」将覆盖未提交输入，是否继续？`)) return;
      editingEventName = e.name; document.getElementById("evName").value = e.name || ""; document.getElementById("evWeight").value = safeNum(e.weight, 2, 0.1); document.getElementById("evDesc").value = e.desc || "";
      setFormDirty("event", false);
    }));
  });
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.refresh === "function") window.LivingWorldFloorEditor.refresh();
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
  window.syncDietJournalCards?.();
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
    let savedH = defaultH;
    const raw = studioSafeStorageGet(prefKey, null);
    if (raw) savedH = safeInt(raw, defaultH, 110, 1200);
    const wrap = document.createElement("div"); wrap.className = "resizable-list-wrap";
    if (listEl.style.marginTop) { wrap.style.marginTop = listEl.style.marginTop; listEl.style.marginTop = "0"; }
    listEl.parentNode.insertBefore(wrap, listEl); wrap.appendChild(listEl);
    const bar = document.createElement("div"); bar.className = "list-resize-bar";
    const grip = document.createElement("span"); grip.textContent = "═══ 上下拖动调整框高 ═══";
    const btn = document.createElement("button"); btn.type = "button"; btn.className = "list-resize-toggle";
    const setH = (h, persist = true) => {
      const ch = Math.max(110, Math.min(1200, Math.round(h)));
      listEl.style.maxHeight = `${ch}px`; listEl.style.height = `${ch}px`;
      if (persist) studioSafeStorageSet(prefKey, String(ch));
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
document.getElementById("fileInput")?.addEventListener("change", async (ev) => {
  const file = ev.target.files[0]; if (!file) return;
  if ((packDirty || hasUnsavedFormInput() || Boolean(layoutPreviewPos) || Boolean(cityLayoutPreviewMap)) && !await studioConfirm(`载入本地完整 JSON【${file.name}】将覆盖当前草稿，是否继续？`)) { ev.target.value = ""; return; }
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

async function exportPack() {
  if (window.LivingWorldStudioResidenceEngine) {
    window.LivingWorldStudioResidenceEngine.sanitizeDraft();
    const residenceCheck = window.LivingWorldStudioResidenceEngine.validateDraft();
    if (!residenceCheck.ok) return studioAlert(`住所导出已阻止：\n${residenceCheck.errors.join("\n")}`);
  }
  if (layoutPreviewPos) {
    if (await studioConfirm("当前有地区排布预览未应用，是否在导出前立即应用到草稿？\n（点【取消】将中止导出，方便你先核对）")) {
      applyLayoutPreview(true);
    } else {
      return;
    }
  }
  if (cityLayoutPreviewMap) {
    if (await studioConfirm("当前有城内排布预览未应用，是否在导出前立即应用到草稿？\n（点【取消】将中止导出，方便你先核对）")) {
      if (!applyCityRelayoutPreview(true)) return;
    } else {
      return;
    }
  }
  if (hasUnsavedFormInput()) {
    const dirtyForms = getDirtyFormNames();
    if (!await studioConfirm(`⚠️ 右侧【${dirtyForms.join("、")}】有尚未点击提交按钮的输入，导出文件将不包含这些未提交内容。\n是否仍要继续导出？`)) {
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
  const aliases = { dark: "nightblue", light: "mint", forest: "mint", foggy: "azure", dusk: "indigo" };
  const validThemes = ["mint", "azure", "indigo", "parchment", "nightblue"];
  let mapped = aliases[t] || t || "mint";
  if (!validThemes.includes(mapped)) mapped = "mint";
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
    studioSafeStorageSet(OFFLINE_WORLD_DRAFT_KEY, JSON.stringify(pack));
    offlineDraftWriteFailed = false;
  } catch (err) {
    if (!offlineDraftWriteFailed) console.warn("无法保存世界工坊离线草稿", err);
    offlineDraftWriteFailed = true;
  }
}

function restoreOfflineWorldDraft() {
  try {
    const data = JSON.parse(studioSafeStorageGet(OFFLINE_WORLD_DRAFT_KEY, "null"));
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
  studioSafeStorageSet("lw_local_theme", themeKey);
  studioSafeStorageSet("lw_theme", themeKey);
  updateThemePickerActive();
  closeThemePicker();
  if (typeof renderMap === "function") renderMap();
  if (activeInteriorCityName) renderCityInterior();
};

function updateThemePickerActive() {
  const theme = document.documentElement.getAttribute("data-theme");
  const cur = !studioThemePreference || studioThemePreference === "host"
    ? "host"
    : ({ dark: "nightblue", light: "mint", forest: "mint", foggy: "azure", dusk: "indigo" }[theme] || theme || "mint");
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
  const saved = studioSafeStorageGet("lw_local_theme", null) || studioSafeStorageGet("lw_theme", null);
  studioThemePreference = saved;
  if (saved && saved !== "host") applyTheme(saved);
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