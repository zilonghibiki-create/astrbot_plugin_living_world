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
    if (await studioConfirm(`Provider ID：${model}。尚未连接 AstrBot，无法调用宿主模型。是否用本地词库补全通用路名、街屋与景观名？`)) {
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
  const origLabel = Array.from(btn?.childNodes || []);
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
      btn.replaceChildren(...origLabel);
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
  let guide = null, entered = false;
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
    if (studioSafeSessionGet("lwCityGuideSkipped", "") === "1") guideSkipped = true;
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
        studioSafeSessionSet("lwCityGuideSkipped", "1");
        guide.close();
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

async function exitCityInteriorView(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("building") && !await studioConfirm("返回大地图将丢弃建筑表单未提交输入，是否继续？")) return;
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
    btn.onclick = async () => {
      if (isFormDirty("building") && !await studioConfirm("带入地标将覆盖当前建筑表单未提交输入，是否继续？")) return;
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

async function clearBuildingSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("building") && !await studioConfirm("切回新建建筑将丢弃未提交输入，是否继续？")) return;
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

async function deleteSelectedBuilding() {
  const cityObj = getActiveInteriorCityObj(); if (!cityObj || !selectedBuildingId) return;
  const b = (cityObj.buildings || []).find(item => item.id === selectedBuildingId); if (!b) return;
  if (!await studioConfirm(`确定删除建筑「${b.name}」吗？`)) return;
  cityObj.buildings = cityObj.buildings.filter(item => item.id !== selectedBuildingId);
  setFormDirty("building", false); markPackDirty(); clearBuildingSelection(true);
}

async function openSelectedBuildingFloors() {
  if (!activeInteriorCityName || !selectedBuildingId) return showToast("请先选中一座建筑。", "err");
  const building = getActiveInteriorCityObj()?.buildings?.find(b => b.id === selectedBuildingId);
  if (isFormDirty("building") && !await studioConfirm("进入内部楼层前有未提交表单修改，是否直接进入？")) return;
  if (!building || building.id !== selectedBuildingId || !getActiveInteriorCityObj()?.buildings?.includes(building)) return showToast("建筑已变更，请重新选择。", "err");
  if (window.LivingWorldFloorEditor && typeof window.LivingWorldFloorEditor.openBuildingEditor === "function") {
    if (!Array.isArray(building.floors) || !building.floors.length) {
      ensureCityInteriorSkeleton(building);
      markPackDirty();
    }
    cityInspectorCollapsed = true;
    syncCityWorkspaceButtons();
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

function cityAttendance(cityObj, presence = studioPresence()) {
  const buildings = cityObj.buildings || [];
  const base = pack.pack_meta.base_name;
  const plotted = buildings.flatMap((b, index) => {
    const lay = (cityLayoutPreviewMap && hasOwnProp(cityLayoutPreviewMap, b.id)) ? cityLayoutPreviewMap[b.id] : b.layout;
    const cells = lay ? getCityBuildingOccupiedCells(b, lay) : [];
    return cells.length ? [{ b, index, lay, cells }] : [];
  });
  const homeHere = presence.subject === "character_solo" ? presence.home === cityObj.name : !presence.cruising && presence.city === cityObj.name;
  const homeSite = homeHere && (plotted.find(({ b }) => base && b.name === base)
    || plotted.find(({ b }) => /^(?:住所|基地|住宅)$/u.test(b.type || "") && !b.is_ambient));
  let leadSite = null;
  if (!presence.cruising && presence.city === cityObj.name) {
    leadSite = plotted.find(({ b }) => b.name && presence.parts.includes(b.name)) || (presence.indoors || !presence.area ? homeSite : null);
  }
  const destinations = plotted.map(site => site.b);
  const ordinary = plotted.filter(site => !site.b.is_ambient);
  const assigned = new Map();
  for (const row of studioMapPeople()) {
    if (!plotted.length || assigned.has(row.name)
        || studioPersonCity(row, presence) !== cityObj.name) continue;
    const spot = String(row.spot || "").split(/\s*[·／/]\s*/u).filter(part => part.trim() !== cityObj.name).join("·");
    const buildingId = row.current?.building_id || row.building_id;
    const buildingName = row.current?.building_name || row.building_name;
    // 住所房名不能模糊匹配城市建筑，也不能随机分配到街屋。
    const atHome = !buildingId && !buildingName && (row.zone_id || row.current?.room_name);
    const place = !atHome && studioPlace(destinations, buildingName || spot, buildingId);
    let site = plotted.find(item => item.b === place) || ((atHome || row.location_type === "indoor") && homeSite);
    if (atHome && !site) continue;
    if (!site) {
      const explicit = plotted.filter(({ b }) => safeStrArr(b.usual_npcs).includes(row.name)
        || safeStrArr(b.characters).includes(row.name));
      const pool = ordinary.length ? ordinary : plotted;
      const profile = pack.world_config.roster?.find(person => person.name === row.name);
      const types = safeStrArr(row.preferred_building_types || profile?.preferred_building_types);
      const preferred = plotted.filter(({ b }) => types.includes(b.type));
      const choices = explicit.length ? explicit : preferred.length ? preferred : pool;
      const hash = makeSimpleHashHex(`${cityObj.name}|${row.name}|${row.current?.start || ""}`);
      site = choices[parseInt(hash.slice(0, 8), 16) % choices.length];
    }
    assigned.set(row.name, { row, site });
  }
  return { plotted, homeSite, leadSite, assigned };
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
    const presence = studioPresence();
    const { plotted, homeSite, leadSite, assigned } = cityAttendance(cityObj, presence);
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
    const base = pack.pack_meta.base_name;
    const buildingPoint = site => [(site.lay.x + site.lay.w / 2) * CITY_CELL_SIZE,
      Math.max(13, site.lay.y * CITY_CELL_SIZE + 2)];
    if (homeSite) {
      const [x, y] = homeSite.cells[0];
      studioBadge(svg, (x + 0.76) * CITY_CELL_SIZE, (y + 0.3) * CITY_CELL_SIZE, 9, base || homeSite.b.name, true);
    }
    if (!presence.cruising && presence.city === cityObj.name) {
      const site = leadSite;
      const feature = !site && (cityObj.city_terrains || []).find(item => item.name && presence.parts.includes(item.name) && item.points?.length);
      const point = site ? buildingPoint(site)
        : feature ? feature.points.reduce(([x, y], [a, b]) => [x + a / feature.points.length, y + b / feature.points.length], [0, 0]) : null;
      if (point) studioBadge(svg, point[0], point[1], 11, `${presence.area || site?.b.name || cityObj.name} · ${presence.status}`, false, svg, "", site?.b.id || feature?.id);
    }
    const features = (cityObj.city_terrains || []).filter(item => item?.points?.length);
    drawStudioPeople(svg, 8, row => {
      const { site } = assigned.get(row.name);
      return [...buildingPoint(site), site.b.id];
    }, cityObj.name, Array.from(assigned.values(), item => item.row));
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
      listEl.appendChild(makeListCard(`${b.name} [${b.type || "场所"}]${ambTag}${b.locked ? " [锁]" : ""}`, `${posTag}${facCnt}`, async () => {
        if (!await studioConfirm(`确定删除建筑「${b.name}」吗？`)) return;
        const wasSel = selectedBuildingId === b.id; cityObj.buildings.splice(idx, 1); markPackDirty();
        if (wasSel) clearBuildingSelection(true); else renderCityInterior();
      }, () => selectCityBuilding(b.id), tpBtn));
    });
  }
}

