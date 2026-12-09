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
function isMapEditUnlocked() { return !mapEditLocked; }
function getWorldLabelScale(kind) {
  const value = Number(studioSafeStorageGet(`lw-world-label-${kind}`, "100") || 100);
  return Number.isFinite(value) ? Math.max(0.6, Math.min(2.2, value / 100)) : 1;
}
function setWorldLabelScale(kind, value) {
  const scale = Math.max(60, Math.min(220, Number(value) || 100));
  studioSafeStorageSet(`lw-world-label-${kind}`, String(scale));
  cachedTerritoryResult = null;
  renderMap();
}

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

  const labelScaleRow = document.createElement("div");
  labelScaleRow.className = "toolbar";
  const labelScale = document.createElement("input"); labelScale.type = "range"; labelScale.min = "60"; labelScale.max = "220"; labelScale.value = String(Math.round((Number(nat.label_scale) || getWorldLabelScale("nation")) * 100)); labelScale.setAttribute("aria-label", "国家名字号");
  labelScale.oninput = () => { nat.label_scale = Number(labelScale.value) / 100; markPackDirty(); renderMap(); };
  const resetLabel = document.createElement("button"); resetLabel.type = "button"; resetLabel.textContent = "恢复默认"; resetLabel.onclick = () => { delete nat.label_scale; markPackDirty(); renderMap(); renderNationEditorCard(); };
  const resetPosition = document.createElement("button"); resetPosition.type = "button"; resetPosition.textContent = "重置文字位置"; resetPosition.onclick = () => { delete nat.label_x; delete nat.label_y; markPackDirty(); cachedTerritoryResult = null; renderMap(); };
  labelScaleRow.append(labelScale, resetLabel, resetPosition);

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

  editorBox.append(nameLbl, nameInp, descLbl, descInp, labelScaleRow, colLbl, colRow, capLbl, capSel, assignLbl, assignBox, actRow);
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

function getMapViewPrefKey() {
  const nm = String((pack.pack_meta && pack.pack_meta.name) || "default").trim();
  return `lw_world_vb_${makeSimpleHashHex(nm)}`;
}
function saveWorldMapViewPref() {
  if (layoutPreviewPos) return;
  if (mapPrefSaveTimer) clearTimeout(mapPrefSaveTimer);
  mapPrefSaveTimer = setTimeout(() => {
    studioSafeStorageSet(getMapViewPrefKey(), JSON.stringify({ x: Math.round(mapViewBox.x), y: Math.round(mapViewBox.y), w: Math.round(mapViewBox.w), h: Math.round(mapViewBox.h) }));
  }, 180);
}
function restoreWorldMapViewPref() {
  try {
    const parsed = JSON.parse(studioSafeStorageGet(getMapViewPrefKey(), "null"));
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
async function focusCurrentTravelOnMap() {
  const tr = isPlainObj(worldState.travel) ? worldState.travel : {};
  const initCity = String(pack?.pack_meta?.initial_position?.city || "").trim();
  const homeCity = String(pack?.pack_meta?.home_city || "").trim();
  const target = (!isLiveStateStale() ? (tr.city || tr.from_city) : "") || initCity || homeCity || selectedCity;
  if (!target || !getDisplayNodePos(target)) { fitAllCitiesInView(); return showToast("当前无特定停留城市，已适应全图。", "info"); }
  if (selectedCity !== target && (!isFormDirty("city") || await studioConfirm(`切换定位到【${target}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(target, true);
  openCityDetailCard(target); focusCityOnMap(target, 760);
}
async function onMapSearchInput(val) {
  const exact = (pack.world_config.cities || []).find(c => c.name === String(val || "").trim());
  if (!exact) return;
  openCityDetailCard(exact.name);
    if (selectedCity !== exact.name && (!isFormDirty("city") || await studioConfirm(`定位到【${exact.name}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(exact.name, true);
  focusCityOnMap(exact.name, 700);
}
function updateCitySearchDatalist() {
  const dl = document.getElementById("mapCityDatalist");
  if (!dl) return;
  dl.innerHTML = "";
  (pack.world_config.cities || []).forEach(c => { const o = document.createElement("option"); o.value = c.name; o.label = c.region || ""; dl.appendChild(o); });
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
    sp.onclick = async () => {
      if (isFormDirty("city") && !await studioConfirm("进入城市内部将丢弃城市表单未保存输入，是否继续？")) return;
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
async function enterDetailCityView() { if (detailCityName && (!isFormDirty("city") || await studioConfirm("进入城市将丢弃城市表单未保存输入，是否继续？"))) { selectCity(detailCityName, true); enterSelectedCityView(); } }
function editDetailCityInForm() {
  if (!detailCityName) return;
  selectCity(detailCityName, false);
}
function focusDetailCityOnMap() { if (detailCityName) focusCityOnMap(detailCityName, 720); }

function clientToSvgPoint(svg, cx, cy) { return mapClientWithInverseMatrix(svg, captureSvgInverseMatrix(svg), cx, cy, mapViewBox.x, mapViewBox.y, mapViewBox.w, mapViewBox.h); }

function bindMapInteractions() {
  const svg = document.getElementById("mapSvg");
  if (!svg || mapInteractionBinding?.svg === svg) return;
  mapInteractionBinding?.controller.abort();
  const controller = new AbortController();
  mapInteractionBinding = { svg, controller };
  const { signal } = controller;
  svg.addEventListener("wheel", (ev) => { ev.preventDefault(); zoomMapBy(ev.deltaY < 0 ? 1.18 : 0.85, clientToSvgPoint(svg, ev.clientX, ev.clientY)); }, { passive: false, signal });
  svg.addEventListener("mousedown", (ev) => {
    const label = ev.target.closest?.("[data-world-label]");
    if (!mapEditLocked && ev.button === 0 && label) {
      ev.preventDefault(); ev.stopPropagation();
      const tag = label.dataset.worldLabel, id = label.dataset.labelId;
      const nation = tag === "nation" ? (pack.world_config.nations || []).find(item => item.id === id) : null;
      const terrain = tag === "terrain" ? (pack.world_config.world_terrains || []).find(item => item.id === id) : null;
      const bounds = terrain?.points?.length ? { minX: Math.min(...terrain.points.map(point => point[0])), maxX: Math.max(...terrain.points.map(point => point[0])), minY: Math.min(...terrain.points.map(point => point[1])), maxY: Math.max(...terrain.points.map(point => point[1])) } : null;
      dragSession = { type: tag, id, startX: ev.clientX, startY: ev.clientY, moved: false, bounds, nation, terrain, territory: cachedTerritoryResult };
      return;
    }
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
      if (dragSession.type) {
        const session = dragSession; let next = { x: svgPt.x, y: svgPt.y };
        if (session.terrain) {
          const box = session.bounds; next.x = Math.max(box.minX, Math.min(box.maxX, next.x)); next.y = Math.max(box.minY, Math.min(box.maxY, next.y));
          if (session.terrain.shape === "polygon" && !window.LivingWorldTerrain?.isPointInTerrain?.(next.x, next.y, session.terrain)) {
            let nearest = session.terrain.points[0];
            for (const point of session.terrain.points) if (Math.hypot(point[0] - next.x, point[1] - next.y) < Math.hypot(nearest[0] - next.x, nearest[1] - next.y)) nearest = point;
            next = { x: nearest[0], y: nearest[1] };
          }
          session.terrain.label_x = Math.round(next.x * 10) / 10; session.terrain.label_y = Math.round(next.y * 10) / 10;
        } else if (session.nation) {
          const result = session.territory, index = result?.nationIndexById?.get(session.id);
          if (result && index !== undefined && result.ownerGrid[Math.max(0, Math.min(result.GH - 1, Math.floor(next.y / dims.h * result.GH))) * result.GW + Math.max(0, Math.min(result.GW - 1, Math.floor(next.x / dims.w * result.GW)))] !== index) {
            let best = result.anchors[index], distance = Infinity;
            for (let iy = 0; iy < result.GH; iy += 1) for (let ix = 0; ix < result.GW; ix += 1) {
              if (result.ownerGrid[iy * result.GW + ix] !== index) continue;
              const point = { x: (ix + .5) * dims.w / result.GW, y: (iy + .5) * dims.h / result.GH }, gap = Math.hypot(point.x - next.x, point.y - next.y);
              if (gap < distance) { best = point; distance = gap; }
            }
            next = best || { x: 0, y: 0 };
          }
          session.nation.label_x = Math.round(next.x * 10) / 10; session.nation.label_y = Math.round(next.y * 10) / 10;
        }
        markPackDirty(); renderMap(); return;
      }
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
  window.addEventListener("mouseup", async () => {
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
          if (!isFormDirty("city") || await studioConfirm(`当前城市表单【${selectedCity || "新增城市"}】有未保存修改，查看风物将离开表单，是否继续？`)) {
            if (window.LivingWorldTerrain.handleBrowseClick(pt.x, pt.y)) return;
          } else {
            return;
          }
        }
        if (!isFormDirty("city") || await studioConfirm(`当前城市表单【${selectedCity || "新增城市"}】有未保存修改，切回总览将离开表单，是否继续？`)) {
          closeCityDetailCard();
          switchSidebarState("world");
        }
      }
    }
    if (!dragSession) return;
    const session = dragSession; dragSession = null;
    if (session.type) {
      if (session.moved) renderMap();
      else if (session.nation) openNationEditor(session.nation.id);
      return;
    }
    if (session.moved) { validateWorld(); return; }
    openCityDetailCard(session.name);
    if (selectedCity === session.name) return;
    if (isFormDirty("city") && !await studioConfirm(`当前城市表单有未提交修改，切换到【${session.name}】将覆盖表单，是否继续？`)) return;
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
    nations.map(n => [n.id, n.name, n.color, n.capital, n.label_x, n.label_y, n.label_scale]),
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

  cachedTerritoryResult = { sig, GW, GH, dims, ownerGrid, anchors, nations, nationIndexById };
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

function renderOrganicTerritoriesLayer(svg, cities, dims, getCityKnow, isRoleView, isZoomedFar) {
  const nations = syncNationsFromPack();
  const terr = buildOrganicTerritories(cities, nations, dims, getCityKnow, isRoleView);
  if (worldBorderMode === "hidden" && !layoutPreviewPos) return;
  const regions = nations.map(nat => ({ color: nat.color || "#3b82f6", name: nat.name, labelScale: Number.isFinite(Number(nat.label_scale)) ? Math.max(0.6, Math.min(2.2, Number(nat.label_scale))) : 1 }));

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
      if (Number.isFinite(Number(nat.label_x)) && Number.isFinite(Number(nat.label_y))) anchor = { x: Number(nat.label_x), y: Number(nat.label_y) };
      const ownerAt = (x, y) => {
        const gx = Math.max(0, Math.min(GW - 1, Math.floor(x / dims.w * GW)));
        const gy = Math.max(0, Math.min(GH - 1, Math.floor(y / dims.h * GH)));
        return ownerGrid[gy * GW + gx] === idx;
      };
      if (!ownerAt(anchor.x, anchor.y)) {
        let closest = anchors[idx] || anchor, distance = Infinity;
        for (let gy = 0; gy < GH; gy += 1) for (let gx = 0; gx < GW; gx += 1) {
          if (ownerGrid[gy * GW + gx] !== idx) continue;
          const point = { x: (gx + .5) * cellW, y: (gy + .5) * cellH };
          const nextDistance = Math.hypot(point.x - anchor.x, point.y - anchor.y);
          if (nextDistance < distance) { closest = point; distance = nextDistance; }
        }
        anchor = closest;
        if (Number.isFinite(Number(nat.label_x))) { nat.label_x = anchor.x; nat.label_y = anchor.y; }
      }
      regions[idx].anchor = anchor;
      regions[idx].labelScale = Number.isFinite(Number(nat.label_scale)) ? Math.max(0.6, Math.min(2.2, Number(nat.label_scale))) : 1;
      const wg = document.createElementNS(svg.namespaceURI, "g");
      wg.setAttribute("class", "nation-watermark-hit");
      wg.dataset.worldLabel = "nation";
      wg.dataset.labelId = nat.id;
      wg.onmousedown = (ev) => { if (ev.button === 0 && !mapEditLocked) ev.stopPropagation(); };
      wg.onclick = (ev) => { ev.stopPropagation(); if (!mapEditLocked) return; openNationEditor(nat.id); };
      const tip = document.createElementNS(svg.namespaceURI, "title");
      tip.textContent = `点击管理国家「${nat.name}」疆域与城市归属`;
      wg.appendChild(tip);

      const wt = document.createElementNS(svg.namespaceURI, "text");
      wt.setAttribute("x", anchor.x.toFixed(1));
      wt.setAttribute("y", anchor.y.toFixed(1));
      const size = (isZoomedFar ? 26 : 22) * getWorldLabelScale("nation") * regions[idx].labelScale;
      wt.setAttribute("font-size", String(size));
      wt.style.fontSize = `${size}px`;
      wt.setAttribute("font-weight", "800");
      wt.setAttribute("letter-spacing", "3");
      wt.setAttribute("text-anchor", "middle");
      wt.setAttribute("fill", "#46382d");
      wt.setAttribute("stroke", "#f7ecd3");
      wt.setAttribute("stroke-width", "3.6");
      wt.setAttribute("paint-order", "stroke");
      wt.setAttribute("stroke-linejoin", "round");
      wt.textContent = nat.name;
      if (!mapEditLocked) { wg.style.cursor = "grab"; wt.style.cursor = "grab"; }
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
    return { mode: worldBorderMode, revision: JSON.stringify([terr.sig, regions.map(region => [region.anchor, region.labelScale]), getWorldLabelScale("nation")]), regions };
  }
}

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
  const dims = getActiveMapWorldSize();
  const studioEngine = window.LivingWorldStudioMapEngine;
  const declaredBackdrop = studioEngine?.activeBackdropRef() ?? studioImageRef("world_map_image_ref");
  const backdropRecord = studioEngine?.preloadBackdrop(declaredBackdrop);
  const backdropPending = backdropRecord?.status === "loading";
  if (backdropPending && studioEngine.getMapQuality() === "3d") {
    window.LivingWorldStudioSpatial?.stop();
  }
  const rawBackdropRef = backdropRecord?.status === "error" ? "" : declaredBackdrop;
  const backdropRef = window.LivingWorldStudioMapEngine?.getMapQuality() !== "3d"
    && backdropRecord?.status === "ready" ? backdropRecord.url : "";
  svg.classList.remove("has-custom-backdrop");
  if (rawBackdropRef && backdropRecord?.status === "ready") svg.classList.add("has-custom-backdrop");
  if (rawBackdropRef && backdropPending) {
    const loadingBase = document.createElementNS(svg.namespaceURI, "rect");
    for (const [attr, value] of Object.entries({ x: 0, y: 0, width: dims.w, height: dims.h, fill: "#d9e2e5", "pointer-events": "none" })) loadingBase.setAttribute(attr, value);
    loadingBase.dataset.worldBackdropLoading = "1";
    svg.querySelector("defs").after(loadingBase);
  }
  if (rawBackdropRef) {
    if (backdropRef) {
      const image = document.createElementNS(svg.namespaceURI, "image");
      for (const [attr, value] of Object.entries({ x: 0, y: 0, width: dims.w, height: dims.h, preserveAspectRatio: "none", visibility: "visible", opacity: 1, "pointer-events": "none" })) image.setAttribute(attr, value);
      image.dataset.worldBackdrop = "1";
      svg.querySelector("defs").after(image);
      image.setAttribute("href", backdropRef);
    }
  }
  // 世界地图的编辑图层以及程序化底图不可用时的地貌
  if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.renderWorldLayer === "function") {
    window.LivingWorldTerrain.renderWorldLayer(svg);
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
      open: async () => {
      if (selectedCity !== c.name && isFormDirty("city") && !await studioConfirm("切换城市将覆盖当前表单未提交的输入，是否继续？")) return;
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

    g.onmousedown = async (ev) => {
      if (window.LivingWorldTerrain && typeof window.LivingWorldTerrain.isEditingWorld === "function" && window.LivingWorldTerrain.isEditingWorld()) return;
      ev.stopPropagation();
      if (linkMode) { handleLinkClick(c.name); return; }
      if (mapEditLocked || c.locked) {
        openCityDetailCard(c.name);
        if (selectedCity !== c.name && (!isFormDirty("city") || await studioConfirm(`切换到【${c.name}】将覆盖当前城市表单未保存输入，是否继续？`))) selectCity(c.name, true);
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
      const size = (isMajor ? 12 : 11) * getWorldLabelScale("city");
      lbl.setAttribute("x", p.x); lbl.setAttribute("y", p.y + 32.5); lbl.setAttribute("font-size", String(size));
      lbl.style.fontSize = `${size}px`;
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
  if (spatial && !backdropPending && svg.clientWidth && svg.clientHeight) {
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
