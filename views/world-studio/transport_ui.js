// ---------- views/world-studio/transport_ui.js ----------
(function () {
  "use strict";

  const DEFAULT_FACILITIES_CATALOG = [
    "公交站", "高铁站", "客运码头", "机场", "城门", "驿站", "马厩", "官渡码头", "远洋帆船港", "空艇泊位", "传送法阵"
  ];

  const ROUTE_TYPE_LABELS = {
    land: "陆路",
    sea: "水运海航",
    air: "空运星海"
  };

  const SLOT_ROLE_LABELS = {
    currency: "金钱预算",
    supply: "日常补给",
    ammo: "弹药耗材",
    capacity: "容量状态"
  };

  let selectedTemplateId = "modern";
  let userPickedTemplate = false;
  let lastSyncedPackTpl = "";
  let editingModeId = null;
  let editingSlotId = null;
  let currentBuildingFacilities = []; // [{tag, name, enabled}]
  let activeRouteRef = null; // { from, to, oneWay }

  function isObj(v) {
    return Boolean(v && typeof v === "object" && !Array.isArray(v));
  }

  function safeList(v) {
    if (Array.isArray(v)) return v.map(x => String(x || "").trim()).filter(Boolean);
    if (typeof v === "string") return v.split(/[,，\r\n]+/).map(x => x.trim()).filter(Boolean);
    return [];
  }

  function getTemplates() {
    if (Array.isArray(window.worldTemplates) && window.worldTemplates.length) {
      return window.worldTemplates;
    }
    return [
      {
        id: "modern",
        name: "现代",
        desc: "现代都市日常与城际旅居：步行、汽车/房车、高铁、沿海渡轮与民航。",
        recommended_facilities: ["公交站", "高铁站", "客运码头", "公路服务区", "机场"]
      },
      {
        id: "ancient",
        name: "古代",
        desc: "古风九州与山河游历：徒步、轻骑快马、官道马车与画舫舟船。",
        recommended_facilities: ["城门", "驿站", "马厩", "官渡码头", "水路关隘"]
      },
      {
        id: "fantasy",
        name: "奇幻",
        desc: "奇幻大陆与云海远航：徒步、商队马车、远洋帆船、云海飞空艇与星辉传送阵。",
        recommended_facilities: ["城门", "驿站马厩", "远洋帆船港", "空艇泊位", "传送法阵"]
      }
    ];
  }

  function getActiveTemplateObj() {
    const tid = (window.pack && window.pack.pack_meta && window.pack.pack_meta.world_template) || selectedTemplateId || "modern";
    const list = getTemplates();
    return list.find(t => t.id === tid) || list[0];
  }

  function getAwayVerb() {
    const meta = (window.pack && window.pack.pack_meta) || {};
    if (meta.away_verb && String(meta.away_verb).trim()) return String(meta.away_verb).trim();
    const tid = String(meta.world_template || "modern").toLowerCase();
    if (tid === "ancient") return "游历";
    if (tid === "fantasy") return "历练";
    return "外出";
  }

  function mountTemplateTransportUI() {
    const host = document.getElementById("templateTransportMount");
    if (!host || host.dataset.mounted === "1") return;
    host.dataset.mounted = "1";
    host.innerHTML = `
      <div class="grid-2-eq map-resource-grid">
        <div class="card">
          <h3>
            <span><span data-lw-icon="route"></span>海陆空交通方式与软偏好</span>
            <button type="button" id="btnTmClear">清空新建</button>
          </h3>
          <div class="row">
            <div><label>交通名称</label><input id="tmName" placeholder="例如：沿海渡轮、飞空艇" /></div>
            <div><label>交通编号 · 留空自动生成</label><input id="tmId" placeholder="例如：ferry" /></div>
            <div><label>海陆空属性</label>
              <select id="tmRouteType">
                <option value="land">陆路</option>
                <option value="sea">水运海航</option>
                <option value="air">空运星海</option>
              </select>
            </div>
            <div><label>自定义速度（常规陆路 1.0×；已识别方式采用固定阶梯）</label><input id="tmSpeed" type="number" step="0.01" min="0.1" max="10" value="1.0" /></div>
          </div>
          <div class="row">
            <div><label>个人单日最大跳数</label><input id="tmHops" type="number" min="1" max="10" value="1" /></div>
            <div><label>起点所需设施</label><input id="tmOrigFac" placeholder="逗号分隔，例如：客运码头" /></div>
            <div><label>终点所需设施</label><input id="tmDestFac" placeholder="逗号分隔，例如：客运码头" /></div>
            <div><label>软偏好标签</label><input id="tmCharTags" placeholder="优先选用，例如：航海,乘风" /></div>
          </div>
          <div class="checks">
            <label class="lw-switch"><input type="checkbox" id="tmSubjBase" /><span>适用移动住所</span></label>
            <label class="lw-switch"><input type="checkbox" id="tmSubjSolo" checked /><span>适用个人出行</span></label>
            <label class="lw-switch"><input type="checkbox" id="tmReqSrv" checked /><span>需航线显式开通班次</span></label>
          </div>
          <button type="button" class="primary" style="margin-top:8px;" id="btnTmSave">保存 / 更新交通方式</button>
          <div id="transportModesList" class="resizable-list" data-pref-key="transportModesList" data-default-h="200" style="margin-top:10px;"></div>
        </div>
      <div class="card map-resource-card">
        <h3>
          <span><span data-lw-icon="layers"></span>物资与结余状态槽配置</span>
          <button type="button" id="btnSsClear">清空新建</button>
        </h3>
        <div class="hint" style="margin-bottom:8px;">支持普通容量条（如燃油、日常补给）与无上限库存（如金钱、弹药，不设封顶），将实时呈现在今日总览左栏并参与每日一结决策。</div>
        <div class="row">
          <div><label>状态槽名称</label><input id="ssName" placeholder="例如：零花钱、航行补给、弹药备量" /></div>
          <div><label>槽位用途</label>
            <select id="ssRole">
              <option value="currency">金钱预算</option>
              <option value="supply">日常补给</option>
              <option value="ammo">弹药耗材</option>
              <option value="capacity">容量状态</option>
            </select>
          </div>
          <div><label>计量单位</label><input id="ssUnit" placeholder="元 / % / 发" /></div>
          <div><label>初始数值</label><input id="ssValue" type="number" min="0" step="1" value="100" /></div>
          <div><label>容量上限</label><input id="ssMax" type="number" min="1" step="1" value="100" /></div>
        </div>
        <div class="row" style="margin-top:6px;">
          <div><label>每日基础消耗</label><input id="ssDailyCost" type="number" min="0" step="1" value="10" /></div>
          <div><label>基础日收入</label><input id="ssDailyIncome" type="number" min="0" step="1" value="0" /></div>
          <div><label>停靠自动补给</label><input id="ssDockRefill" type="number" min="0" step="1" value="25" /></div>
          <div><label>偏紧警戒线</label><input id="ssLowTh" type="number" min="0" step="1" value="20" /></div>
          <div><label>宽裕线</label><input id="ssRichTh" type="number" min="0" step="1" value="200" /></div>
        </div>
        <div class="row" style="margin-top:6px;">
          <div><label>余量偏紧提示</label><input id="ssLowHint" placeholder="例如：手头偏紧，建议接委托或进城补给" /></div>
          <div class="checks" style="align-items:end; padding-bottom:6px;">
            <label class="lw-switch"><input type="checkbox" id="ssUnbounded" /><span>无上限库存（金钱/弹药类）</span></label>
            <label class="lw-switch"><input type="checkbox" id="ssEnabled" checked /><span>启用该槽位</span></label>
          </div>
        </div>
        <button type="button" class="primary" style="margin-top:8px;" id="btnSsSave">保存 / 更新状态槽</button>
        <div id="statusSlotsEditorList" class="resizable-list" data-pref-key="statusSlotsEditorList" data-default-h="160" style="margin-top:10px;"></div>
      </div>
      </div>`;
    const resourceCard = host.querySelector(".map-resource-card");
    resourceCard.parentElement.prepend(resourceCard);
    window.hydrateLwIcons?.(host);
    document.getElementById("btnTmClear")?.addEventListener("click", clearTransportModeForm);
    document.getElementById("btnTmSave")?.addEventListener("click", saveTransportMode);
    document.getElementById("btnSsClear")?.addEventListener("click", clearStatusSlotForm);
    document.getElementById("btnSsSave")?.addEventListener("click", saveStatusSlot);
    document.getElementById("ssUnbounded")?.addEventListener("change", syncStatusSlotUnboundedUi);
    document.getElementById("ssRole")?.addEventListener("change", () => {
      const role = document.getElementById("ssRole")?.value;
      const unb = document.getElementById("ssUnbounded");
      if (!editingSlotId && unb) {
        unb.checked = (role === "currency" || role === "ammo");
        syncStatusSlotUnboundedUi();
      }
    });
    syncStatusSlotUnboundedUi();
  }

  function mountBuildingFacilitiesHost() {
    const host = document.getElementById("bFacilitiesHost");
    if (!host || host.dataset.mounted === "1") return;
    host.dataset.mounted = "1";
    host.innerHTML = `
      <div id="bFacilitiesChips" class="detail-chip-list" style="margin-top:4px;"></div>
      <div style="display:flex; gap:6px; margin-top:6px;">
        <input id="bFacilityCustomInput" placeholder="输入自定义交通设施名称（如：飞艇泊位），不受模板限制" />
        <button type="button" id="btnAddCustomFacility" style="white-space:nowrap;">+ 添加设施</button>
      </div>`;
    document.getElementById("btnAddCustomFacility")?.addEventListener("click", addCustomBuildingFacility);
    document.getElementById("bFacilityCustomInput")?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); addCustomBuildingFacility(); }
    });
  }

  function renderTemplatePanel() {
    mountTemplateTransportUI();
    const grid = document.getElementById("templateCardsGrid");
    if (!grid) return;
    const templates = getTemplates();
    const meta = (window.pack && window.pack.pack_meta) || {};
    const curPackTpl = String(meta.world_template || "").trim();
    if (curPackTpl !== lastSyncedPackTpl) {
      lastSyncedPackTpl = curPackTpl;
      userPickedTemplate = false;
    }
    if (!userPickedTemplate && curPackTpl && templates.some(t => t.id === curPackTpl)) {
      selectedTemplateId = curPackTpl;
    } else if (!templates.some(t => t.id === selectedTemplateId)) {
      selectedTemplateId = templates[0].id;
    }

    grid.innerHTML = "";
    templates.forEach(t => {
      const isSelected = selectedTemplateId === t.id;
      const card = document.createElement("div");
      card.className = "template-card" + (isSelected ? " active" : "");
      card.setAttribute("role", "button");
      card.tabIndex = 0;
      const pickThis = () => {
        selectedTemplateId = t.id;
        userPickedTemplate = true;
        const pBox = document.getElementById("templatePreviewBox");
        if (pBox) pBox.style.display = "none";
        const cBar = document.getElementById("tplOverwriteConfirmBar");
        if (cBar) cBar.style.display = "none";
        renderTemplatePanel();
      };
      card.onclick = pickThis;
      card.onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickThis(); } };

      const title = document.createElement("div");
      title.style.fontWeight = "700";
      title.style.fontSize = "13.5px";
      title.style.display = "flex";
      title.style.justifyContent = "space-between";
      title.style.alignItems = "center";
      title.style.gap = "6px";
      const nmSpan = document.createElement("span");
      nmSpan.textContent = t.name;
      title.appendChild(nmSpan);
      if (curPackTpl === t.id || isSelected) {
        const badge = document.createElement("span");
        badge.className = isSelected ? "tag ok-tag" : "tag";
        badge.textContent = curPackTpl === t.id ? (isSelected ? "当前 · 已选" : "当前") : "已选中";
        title.appendChild(badge);
      }
      const desc = document.createElement("div");
      desc.className = "hint";
      desc.textContent = t.desc || "";
      card.appendChild(title);
      card.appendChild(desc);
      grid.appendChild(card);
    });
  }

  async function previewTemplateApply() {
    const tplObj = getTemplates().find(t => t.id === selectedTemplateId) || getTemplates()[0];
    const box = document.getElementById("templatePreviewBox");
    if (!box) return;
    if (!window.hostConnected) {
      if (box && tplObj) {
        box.style.display = "block";
        box.innerHTML = `<div class="ok">离线预览 · 将按「${tplObj.name}」增补缺失的交通方式与推荐设施（保留已有自定义配置）</div>
          <div class="hint" style="margin-top:6px;">推荐设施：${(tplObj.recommended_facilities || []).join("、") || "常规交通设施"}</div>`;
      }
      return window.showToast("已展示离线模板增补预览；连接宿主后可同步完整后端差异。", "info");
    }
    const overwrite = Boolean(document.getElementById("tplOverwriteModes")?.checked);
    try {
      const res = await window.apiCall("POST", "template/preview", {
        template_id: selectedTemplateId,
        options: {},
        overwrite_existing: overwrite
      });
      const diff = window.extractPayload(res);
      if (box && isObj(diff)) {
        box.style.display = "block";
        box.innerHTML = "";
        const msg = document.createElement("div");
        msg.className = "ok";
        msg.textContent = diff.message || `已完成「${tplObj ? tplObj.name : selectedTemplateId}」差异预览`;
        box.appendChild(msg);
        if (Array.isArray(diff.modes_to_add) && diff.modes_to_add.length) {
          const owSet = new Set(Array.isArray(diff.modes_overwritten_ids) ? diff.modes_overwritten_ids : []);
          const list = document.createElement("div");
          list.className = "hint";
          list.style.marginTop = "6px";
          list.textContent = "将写入交通方式：" + diff.modes_to_add.map(m => {
            const rt = ROUTE_TYPE_LABELS[m.route_type || "land"] || "陆路";
            return `${m.name}·${rt}${owSet.has(m.id) ? "（覆盖同编号）" : "（新增）"}`;
          }).join("、");
          box.appendChild(list);
        }
        if (Array.isArray(diff.modes_kept_ids) && diff.modes_kept_ids.length) {
          const keptEl = document.createElement("div");
          keptEl.className = "hint";
          keptEl.textContent = "保留不动的既有交通方式：" + diff.modes_kept_ids.join("、");
          box.appendChild(keptEl);
        }
      }
    } catch (err) {
      window.showToast((err && err.message) || String(err), "err");
    }
  }

  async function applyTemplateToWorld(skipOverwriteConfirm = false) {
    if (!document.getElementById("templateCardsGrid")) return;
    const tplObj = getTemplates().find(t => t.id === selectedTemplateId) || getTemplates()[0];
    if (!window.hostConnected) {
      if (window.pack && window.pack.pack_meta && tplObj) {
        window.pack.pack_meta.world_template = tplObj.id;
        lastSyncedPackTpl = tplObj.id;
        userPickedTemplate = false;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        renderTemplatePanel();
        renderBuildingFacilitiesEditor();
        window.showToast(`离线预览：已切换推荐模板为「${tplObj.name}」。`, "ok");
      }
      return;
    }
    if (window.writeOpInFlight) {
      return window.showToast("上一笔写入操作正在处理中，请稍候完成后再试。", "info");
    }
    if (window.packDirty || (typeof window.hasUnsavedFormInput === "function" && window.hasUnsavedFormInput()) || Boolean(window.layoutPreviewPos) || Boolean(window.cityLayoutPreviewMap)) {
      const dirtyForms = (typeof window.getDirtyFormNames === "function") ? window.getDirtyFormNames() : [];
      const extra = dirtyForms.length ? `（未提交：${dirtyForms.join("、")}）` : "";
      window.showToast(`当前有未保存修改${extra}，请先点击顶部「保存世界包」后再套用模板。`, "err");
      return;
    }

    const overwrite = Boolean(document.getElementById("tplOverwriteModes")?.checked);
    if (overwrite && !skipOverwriteConfirm) {
      const cBar = document.getElementById("tplOverwriteConfirmBar");
      const cTxt = document.getElementById("tplOverwriteConfirmText");
      if (cTxt) cTxt.textContent = `确认套用「${tplObj ? tplObj.name : selectedTemplateId}」并覆盖同编号的既有交通方式吗？其余自定义交通保持不动。`;
      if (cBar) { cBar.style.display = "block"; return; }
    }

    const reqPackSeq = window.packEditSeq;
    const reqFormSeq = window.formEditSeq;
    const myPackMutSeq = ++window.packMutSeq;
    const myStateMutSeq = ++window.stateMutSeq;
    window.bootstrapInvalidateSeq += 1;
    window.inFlightMutations += 1;
    if (typeof window.setWriteBusy === "function") window.setWriteBusy(true);
    try {
      const res = await window.apiCall("POST", "template/apply", {
        template_id: selectedTemplateId,
        options: {},
        overwrite_existing: overwrite
      });
      window.bootstrapInvalidateSeq += 1;
      const payload = window.extractPayload(res);
      if (payload && myPackMutSeq === window.packMutSeq) {
        const editedDuringWait = (window.packEditSeq !== reqPackSeq) || (window.formEditSeq !== reqFormSeq) || window.packDirty;
        userPickedTemplate = false;
        if (editedDuringWait) {
          window.applyBootstrapPayload(payload, {
            syncPack: false, resetFormsOnSync: false, syncConfig: false,
            updateApplied: true, updateEditorBaseVersion: false,
            applyLiveState: (myStateMutSeq === window.stateMutSeq)
          });
          window.showToast("服务器已套用模板，但等待期间你有新编辑，本地草稿已保留。", "info");
        } else {
          window.applyBootstrapPayload(payload, {
            syncPack: true, resetFormsOnSync: false, syncConfig: false,
            updateApplied: true, updateEditorBaseVersion: true,
            applyLiveState: (myStateMutSeq === window.stateMutSeq)
          });
          window.showToast((res && res.message) || "已套用世界模板并保存！", "ok");
        }
      }
    } catch (err) {
      window.bootstrapInvalidateSeq += 1;
      window.showToast((err && err.message) || String(err), "err");
    } finally {
      window.inFlightMutations = Math.max(0, window.inFlightMutations - 1);
      if (typeof window.setWriteBusy === "function") window.setWriteBusy(false);
    }
  }

  // ---------- 物资与结余状态槽 CRUD ----------
  function syncStatusSlotUnboundedUi() {
    const unb = Boolean(document.getElementById("ssUnbounded")?.checked);
    const maxEl = document.getElementById("ssMax");
    if (maxEl) {
      maxEl.disabled = unb;
      maxEl.placeholder = unb ? "无上限" : "100";
    }
  }

  function clearStatusSlotForm() {
    editingSlotId = null;
    const sv = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    const sc = (id, v) => { const e = document.getElementById(id); if (e) e.checked = Boolean(v); };
    sv("ssName", "");
    sv("ssRole", "currency");
    sv("ssUnit", "元");
    sv("ssValue", "100");
    sv("ssMax", "100");
    sv("ssDailyCost", "10");
    sv("ssDailyIncome", "0");
    sv("ssDockRefill", "25");
    sv("ssLowTh", "20");
    sv("ssRichTh", "200");
    sv("ssLowHint", "");
    sc("ssUnbounded", true);
    sc("ssEnabled", true);
    syncStatusSlotUnboundedUi();
  }

  function saveStatusSlot() {
    if (!window.pack || !window.pack.world_config) return;
    const name = (document.getElementById("ssName")?.value || "").trim();
    if (!name) return window.showToast("请输入状态槽名称。", "err");
    const role = document.getElementById("ssRole")?.value || "capacity";
    const unbounded = Boolean(document.getElementById("ssUnbounded")?.checked);
    const maxVal = Math.max(1, Math.round(Number(document.getElementById("ssMax")?.value) || 100));
    const rawVal = Math.max(0, Math.round(Number(document.getElementById("ssValue")?.value) || 0));
    const val = unbounded ? rawVal : Math.min(maxVal, rawVal);

    const slotObj = {
      id: editingSlotId || `slot_${Date.now().toString(36).slice(-5)}`,
      name,
      slot_role: ["currency", "supply", "ammo", "capacity"].includes(role) ? role : "capacity",
      unbounded,
      unit: (document.getElementById("ssUnit")?.value || "").trim(),
      value: val,
      max: unbounded ? Math.max(maxVal, val, 100) : maxVal,
      daily_cost: Math.max(0, Math.round(Number(document.getElementById("ssDailyCost")?.value) || 0)),
      daily_income: Math.max(0, Math.round(Number(document.getElementById("ssDailyIncome")?.value) || 0)),
      dock_refill: Math.max(0, Math.round(Number(document.getElementById("ssDockRefill")?.value) || 0)),
      low_threshold: Math.max(0, Math.round(Number(document.getElementById("ssLowTh")?.value) || 0)),
      rich_threshold: Math.max(0, Math.round(Number(document.getElementById("ssRichTh")?.value) || 0)),
      low_hint: (document.getElementById("ssLowHint")?.value || "").trim(),
      enabled: Boolean(document.getElementById("ssEnabled")?.checked)
    };
    if (!Array.isArray(window.pack.world_config.status_slots)) window.pack.world_config.status_slots = [];
    const list = window.pack.world_config.status_slots;
    const idx = editingSlotId ? list.findIndex(s => s && s.id === editingSlotId) : -1;
    if (idx >= 0) list[idx] = { ...list[idx], ...slotObj };
    else list.push(slotObj);

    if (typeof window.markPackDirty === "function") window.markPackDirty();
    clearStatusSlotForm();
    renderStatusSlotsEditor();
    if (typeof window.renderStatusSlotsBar === "function") window.renderStatusSlotsBar();
    window.showToast(`已保存状态槽「${name}」（记得点击顶部保存世界包）。`, "ok");
  }

  function renderStatusSlotsEditor() {
    mountTemplateTransportUI();
    const el = document.getElementById("statusSlotsEditorList");
    if (!el) return;
    const list = (window.pack && window.pack.world_config && Array.isArray(window.pack.world_config.status_slots))
      ? window.pack.world_config.status_slots
      : [];
    el.innerHTML = "";
    if (!list.length) {
      el.innerHTML = "<div class='hint'>暂无状态槽配置，可在上方新增金钱、补给或弹药库存槽。</div>";
      return;
    }
    list.forEach((s, idx) => {
      if (!isObj(s)) return;
      const roleLbl = SLOT_ROLE_LABELS[s.slot_role] || "容量状态";
      const modeLbl = s.unbounded ? "无上限库存" : `上限 ${s.max || 100}${s.unit || ""}`;
      const incTxt = Number(s.daily_income || 0) > 0 ? ` ｜ 日收入 +${s.daily_income}` : "";
      const richTxt = Number(s.rich_threshold || 0) > 0 ? ` ｜ 宽裕线 ${s.rich_threshold}` : "";
      const disTag = s.enabled === false ? " · 已停用" : "";
      const sub = `${roleLbl} ｜ ${modeLbl} ｜ 日耗 ${s.daily_cost || 0}${incTxt} ｜ 警戒 ${s.low_threshold ?? 20}${richTxt}`;
      el.appendChild(window.makeListCard(
        `${s.name || s.id}（初始 ${s.value ?? 0}${s.unit || ""}）${disTag}`,
        sub,
        () => {
          list.splice(idx, 1);
          if (editingSlotId === s.id) clearStatusSlotForm();
          if (typeof window.markPackDirty === "function") window.markPackDirty();
          renderStatusSlotsEditor();
          if (typeof window.renderStatusSlotsBar === "function") window.renderStatusSlotsBar();
        },
        () => {
          editingSlotId = s.id;
          const sv = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
          const sc = (id, v) => { const e = document.getElementById(id); if (e) e.checked = Boolean(v); };
          sv("ssName", s.name || "");
          sv("ssRole", s.slot_role || "capacity");
          sv("ssUnit", s.unit || "");
          sv("ssValue", String(s.value ?? 0));
          sv("ssMax", String(s.max ?? 100));
          sv("ssDailyCost", String(s.daily_cost ?? 0));
          sv("ssDailyIncome", String(s.daily_income ?? 0));
          sv("ssDockRefill", String(s.dock_refill ?? 0));
          sv("ssLowTh", String(s.low_threshold ?? 20));
          sv("ssRichTh", String(s.rich_threshold ?? 200));
          sv("ssLowHint", s.low_hint || "");
          sc("ssUnbounded", Boolean(s.unbounded));
          sc("ssEnabled", s.enabled !== false);
          syncStatusSlotUnboundedUi();
        }
      ));
    });
  }

  // ---------- 海陆空交通方式 CRUD ----------
  function clearTransportModeForm() {
    editingModeId = null;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
    setVal("tmId", "");
    setVal("tmName", "");
    setVal("tmRouteType", "land");
    setChk("tmSubjBase", false);
    setChk("tmSubjSolo", true);
    setVal("tmSpeed", "1.0");
    setVal("tmHops", "1");
    setVal("tmOrigFac", "");
    setVal("tmDestFac", "");
    setVal("tmCharTags", "");
    setChk("tmReqSrv", true);
  }

  async function saveTransportMode() {
    if (!window.pack || !window.pack.world_config) return;
    const name = (document.getElementById("tmName")?.value || "").trim();
    if (!name) return window.studioAlert("请输入交通方式名称");
    let id = (document.getElementById("tmId")?.value || "").trim();
    if (!id) id = `mode_${Date.now().toString(36).slice(-5)}`;
    const subjs = [];
    if (document.getElementById("tmSubjBase")?.checked) subjs.push("mobile_base");
    if (document.getElementById("tmSubjSolo")?.checked) subjs.push("character_solo");
    if (!subjs.length) return window.studioAlert("请至少勾选一种适用主体（移动住所 或 个人出行）");

    const routeType = (document.getElementById("tmRouteType")?.value || "land").trim();
    const modeObj = {
      id,
      name,
      route_type: ["land", "sea", "air"].includes(routeType) ? routeType : "land",
      subjects: subjs,
      default_days: [1, 3],
      speed_multiplier: Math.max(0.1, Math.min(10, Number(document.getElementById("tmSpeed")?.value) || 1.0)),
      max_hops_per_day: Math.max(1, Math.min(10, parseInt(document.getElementById("tmHops")?.value || "1", 10) || 1)),
      required_origin_facilities: safeList(document.getElementById("tmOrigFac")?.value || ""),
      required_dest_facilities: safeList(document.getElementById("tmDestFac")?.value || ""),
      preferred_character_tags: safeList(document.getElementById("tmCharTags")?.value || ""),
      requires_route_service: Boolean(document.getElementById("tmReqSrv")?.checked)
    };
    if (!Array.isArray(window.pack.world_config.transport_modes)) {
      window.pack.world_config.transport_modes = [];
    }
    const list = window.pack.world_config.transport_modes;
    const idx = editingModeId ? list.findIndex(m => m.id === editingModeId) : list.findIndex(m => m.id === id);
    if (idx >= 0) list[idx] = modeObj;
    else list.push(modeObj);

    if (typeof window.markPackDirty === "function") window.markPackDirty();
    clearTransportModeForm();
    renderTransportModesList();
    window.showToast(`已保存交通方式「${name}」（记得点顶部保存世界包）。`, "ok");
  }

  function renderTransportModesList() {
    mountTemplateTransportUI();
    const el = document.getElementById("transportModesList");
    if (!el) return;
    const list = (window.pack && window.pack.world_config && Array.isArray(window.pack.world_config.transport_modes))
      ? window.pack.world_config.transport_modes
      : [];
    el.innerHTML = "";
    if (!list.length) {
      const hint = document.createElement("div");
      hint.className = "hint";
      hint.textContent = "未显式配置交通方式，当前沿用默认通行规则。可在上方新增海陆空交通方式。";
      el.appendChild(hint);
      return;
    }
    list.forEach((m, idx) => {
      const subjs = (m.subjects || []).map(s => s === "mobile_base" ? "移动住所" : "个人出行").join(" / ");
      const rt = ROUTE_TYPE_LABELS[m.route_type || "land"] || "陆路";
      const fac = [...(m.required_origin_facilities || []), ...(m.required_dest_facilities || [])];
      const prefs = m.preferred_character_tags || m.required_character_tags || [];
      const speed = estimateRouteDays([1, 1], m, m.route_type).speed;
      const subText = `${rt} ｜ ${subjs}${fac.length ? ` ｜ 需设施：${fac.join("、")}` : ""}${prefs.length ? ` ｜ 偏好：${prefs.join("、")}` : ""}`;
      const item = window.makeListCard(
        m.name,
        subText,
        () => {
          list.splice(idx, 1);
          if (editingModeId === m.id) clearTransportModeForm();
          if (typeof window.markPackDirty === "function") window.markPackDirty();
          renderTransportModesList();
        },
        () => {
          editingModeId = m.id;
          document.getElementById("tmId").value = m.id || "";
          document.getElementById("tmName").value = m.name || "";
          document.getElementById("tmRouteType").value = m.route_type || "land";
          document.getElementById("tmSubjBase").checked = (m.subjects || []).includes("mobile_base");
          document.getElementById("tmSubjSolo").checked = (m.subjects || []).includes("character_solo");
          document.getElementById("tmSpeed").value = String(estimateRouteDays([1, 1], m, m.route_type).speed || 1);
          document.getElementById("tmHops").value = String(m.max_hops_per_day ?? 1);
          document.getElementById("tmOrigFac").value = (m.required_origin_facilities || []).join(",");
          document.getElementById("tmDestFac").value = (m.required_dest_facilities || []).join(",");
          document.getElementById("tmCharTags").value = (m.preferred_character_tags || m.required_character_tags || []).join(",");
          document.getElementById("tmReqSrv").checked = m.requires_route_service !== false;
        }
      );
      const badge = document.createElement("span");
      badge.className = "lw-map-speed";
      badge.textContent = speed ? `速度 ${speed}×` : "瞬达";
      item.querySelector(".hint").append(" ", badge);
      el.appendChild(item);
    });
  }

  // ---------- 建筑设施编辑 ----------
  function setBuildingFacilities(rawList) {
    mountBuildingFacilitiesHost();
    currentBuildingFacilities = (Array.isArray(rawList) ? rawList : []).map(item => {
      if (typeof item === "string") return { tag: item.trim(), name: item.trim(), enabled: true };
      const tag = String((item && (item.tag || item.id || item.name)) || "").trim();
      return { tag, name: String((item && item.name) || tag).trim(), enabled: item ? item.enabled !== false : true };
    }).filter(x => x.tag);
    renderBuildingFacilitiesEditor();
  }

  function getBuildingFacilities() {
    return JSON.parse(JSON.stringify(currentBuildingFacilities));
  }

  function toggleBuildingFacility(tag, forceAdd = false) {
    const idx = currentBuildingFacilities.findIndex(f => f.tag === tag);
    if (idx < 0) {
      currentBuildingFacilities.push({ tag, name: tag, enabled: true });
    } else if (!forceAdd) {
      if (currentBuildingFacilities[idx].enabled) currentBuildingFacilities[idx].enabled = false;
      else currentBuildingFacilities.splice(idx, 1);
    }
    if (typeof window.setFormDirty === "function") window.setFormDirty("building", true);
    renderBuildingFacilitiesEditor();
  }

  function addCustomBuildingFacility() {
    const inp = document.getElementById("bFacilityCustomInput");
    const tag = (inp ? inp.value : "").trim();
    if (!tag) return;
    toggleBuildingFacility(tag, true);
    if (inp) inp.value = "";
  }

  function renderBuildingFacilitiesEditor() {
    mountBuildingFacilitiesHost();
    const host = document.getElementById("bFacilitiesChips");
    if (!host) return;
    host.innerHTML = "";
    const tpl = getActiveTemplateObj();
    const rec = Array.isArray(tpl.recommended_facilities) ? tpl.recommended_facilities : [];
    const catalog = [...new Set([...rec, ...DEFAULT_FACILITIES_CATALOG, ...currentBuildingFacilities.map(f => f.tag)])];

    catalog.forEach(tag => {
      const cur = currentBuildingFacilities.find(f => f.tag === tag);
      const chip = document.createElement("span");
      chip.className = "facility-chip" + (cur ? (cur.enabled ? " active" : " disabled-fac") : "");
      chip.title = cur ? (cur.enabled ? "点击切换为停用" : "已停用；点击移除") : "点击启用此设施";
      chip.textContent = cur ? (cur.enabled ? `✓ ${tag}` : `⏸ ${tag}(停用)`) : `+ ${tag}`;
      chip.onclick = () => toggleBuildingFacility(tag, false);
      host.appendChild(chip);
    });
  }

  // ---------- 路线详情：海陆空属性、沿途地形、动态封锁与三态服务 ----------
  function findRouteObj(from, to, oneWay) {
    const routes = (window.pack && window.pack.world_config && window.pack.world_config.routes) || [];
    return routes.find(r => (r.from === from && r.to === to) || (!oneWay && r.from === to && r.to === from)) || null;
  }

  function findActiveDisruptionForRoute(from, to) {
    const list = (window.pack && window.pack.world_config && Array.isArray(window.pack.world_config.route_disruptions))
      ? window.pack.world_config.route_disruptions
      : [];
    return list.find(d => d && d.active !== false && Number(d.remaining_days || 0) > 0 && ((d.from === from && d.to === to) || (d.from === to && d.to === from))) || null;
  }

  async function toggleRouteDisruption(from, to) {
    if (!window.pack || !window.pack.world_config) return;
    if (!Array.isArray(window.pack.world_config.route_disruptions)) window.pack.world_config.route_disruptions = [];
    const list = window.pack.world_config.route_disruptions;
    const idx = list.findIndex(d => d && d.active !== false && ((d.from === from && d.to === to) || (d.from === to && d.to === from)));
    if (idx >= 0) {
      list.splice(idx, 1);
      window.showToast(`已解除【${from} ↔ ${to}】的航线封锁。`, "ok");
    } else {
      const reason = await window.studioPrompt("请输入封锁原因（如：暴风雨封航 / 道路抢修）：", "暴风雨临时封航");
      if (reason === null) return;
      list.push({
        id: `dis_${Date.now().toString(36)}`,
        from,
        to,
        kind: "manual_blockade",
        reason: reason.trim() || "临时封锁",
        remaining_days: 2,
        active: true
      });
      window.showToast(`已设置【${from} ↔ ${to}】临时封锁（在途者走完，未出发者绕行）。`, "info");
    }
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    if (activeRouteRef) renderRouteServiceEditor(activeRouteRef.from, activeRouteRef.to, activeRouteRef.oneWay);
    if (typeof window.renderMap === "function") window.renderMap();
    refreshRouteDiagPanel();
  }

  async function refreshRouteDiagPanel() {
    const diagBox = document.getElementById("sbRouteTransportList");
    if (!diagBox || !activeRouteRef) return;
    const { from, to } = activeRouteRef;
    diagBox.innerHTML = "";

    if (window.packDirty) {
      const dirtyNote = document.createElement("div");
      dirtyNote.className = "amber";
      dirtyNote.textContent = "提示：当前画布有未保存草稿，下方后端诊断基于已保存数据；保存后即同步。";
      diagBox.appendChild(dirtyNote);
    }

    if (window.LivingWorldTerrain && typeof window.getDisplayNodePos === "function") {
      const p1 = window.getDisplayNodePos(from);
      const p2 = window.getDisplayNodePos(to);
      const wTerrains = (window.pack && window.pack.world_config && window.pack.world_config.world_terrains) || [];
      const hints = window.LivingWorldTerrain.getRouteTerrainHints(p1, p2, wTerrains);
      hints.forEach(h => {
        const div = document.createElement("div");
        div.className = "amber";
        div.textContent = h;
        diagBox.appendChild(div);
      });
    }

    const subjSel = document.getElementById("sbRouteDiagSubject");
    const chosenSubj = (subjSel && subjSel.value) || (window.pack && window.pack.pack_meta && window.pack.pack_meta.travel_subject) || "mobile_base";
    const subjects = chosenSubj === "character_solo"
      ? [["character_solo", "个人出行判定"], ["mobile_base", "移动住所判定"]]
      : [["mobile_base", "移动住所判定"], ["character_solo", "个人出行判定"]];

    for (const [subj, label] of subjects) {
      const card = document.createElement("div");
      card.className = "transport-diag-card";
      const hdr = document.createElement("div");
      hdr.style.fontWeight = "700";
      hdr.textContent = `${label}（${from} ➔ ${to}）`;
      card.appendChild(hdr);

      if (!window.hostConnected) {
        const h = document.createElement("div");
        h.className = "hint";
        h.textContent = "离线模式下暂不调用后端判定，保存并连接宿主后可查看实时诊断。";
        card.appendChild(h);
        diagBox.appendChild(card);
        continue;
      }

      try {
        const res = await window.apiCall("POST", "route/evaluate", { from_city: from, to_city: to, subject: subj });
        const ev = window.extractPayload(res);
        if (!isObj(ev)) continue;
        card.className = "transport-diag-card " + (ev.usable ? "ok" : "bad");
        const sum = document.createElement("div");
        sum.style.marginTop = "4px";
        sum.textContent = ev.summary_reason || "-";
        card.appendChild(sum);
        if (Array.isArray(ev.terrains) && ev.terrains.length) {
          const tLine = document.createElement("div");
          tLine.className = "hint";
          tLine.textContent = `沿途地貌：${ev.terrains.join("、")}`;
          card.appendChild(tLine);
        }
        (ev.available_services || []).forEach(s => {
          const line = document.createElement("div");
          line.className = "hint";
          const rtName = ROUTE_TYPE_LABELS[s.route_type || "land"] || "陆路";
          line.textContent = `✓ ${s.mode_name} · ${rtName}：${s.instant ? "瞬达" : `${s.effective_days[0]}~${s.effective_days[1]} 天（${s.speed_factor}×）`}${s.is_legacy ? " · 默认通行" : ""}`;
          card.appendChild(line);
        });
        (ev.unavailable_services || []).forEach(u => {
          const line = document.createElement("div");
          line.className = "hint";
          line.style.color = "var(--danger)";
          line.textContent = `✕ ${u.mode_name}：${(u.reasons || []).join("；")}`;
          card.appendChild(line);
        });
      } catch (err) {
        const eLine = document.createElement("div");
        eLine.className = "warn";
        eLine.textContent = (err && err.message) || String(err);
        card.appendChild(eLine);
      }
      diagBox.appendChild(card);
    }
  }

  const speedTiers = [
    [0, /传送|空间门|星门|任意门|\b(?:teleport\w*|portal|stargate|warp gate)\b/i],
    [4.2, /航空|飞机|客机|穿梭机|曲率飞船|\b(?:jet|airplane|airliner|aviation|shuttle|spacecraft|spaceship)\b/i],
    [3, /飞空艇|飞艇|骑龙|狮鹫|飞行坐骑|御剑|\b(?:airship|dragon|griffin|flying mount|sword flight)\b/i],
    [2, /铁路|列车|蒸汽干线|磁浮|磁悬浮|\b(?:rail\w*|train|maglev)\b/i],
    [1.45, /水路|水运|河船|海运|海船|轮渡|渡轮|海航|\b(?:sea|water|ship|boat|ferry|sailing)\b/i],
    [1.25, /骑马|轻骑|陆行坐骑|驿马|\b(?:horse\w*|cavalry|land mount)\b/i],
    [.75, /移动基地|陆行要塞|移动城|\b(?:carrier|mobile base|land fortress|mobile city|mothership)\b/i],
    [.6, /徒步|步行|重载商队|\b(?:walk\w*|foot|heavy caravan)\b/i],
    [1, /陆路|公路|汽车|房车|马车|官道|\b(?:road|car|rv|motorhome|carriage)\b/i],
  ];
  const inferSpeed = text => speedTiers.find(([, pattern]) => pattern.test(text.replace(/[_-]/g, " ")))?.[0];
  function estimateRouteDays(base, mode, type, carrier, manual) {
    const inferred = mode ? inferSpeed(`${mode.id || ""} ${mode.name || ""}`) : undefined;
    const carrierSpeed = inferSpeed(carrier === "airship" && type === "sea" ? "sea" : carrier || "");
    const speed = inferred === 0 ? 0 : carrierSpeed ?? inferred ?? (mode && !/^standard_(base|solo)$/.test(mode.id)
      ? Number(mode.speed_multiplier) || Math.round(100 / Math.max(.1, Math.min(5, Number(mode.speed_factor) || 1))) / 100
      : !carrier && type === "sea" ? 1.45 : !carrier && type === "air" ? 4.2 : 1);
    const days = manual == null ? (speed ? base.map(day => Math.max(1, Math.ceil(day / speed))) : [1, 1])
      : Array.isArray(manual) ? manual : [manual, manual];
    const instant = speed === 0 && days.at(-1) <= 1;
    return { days, speed, instant, label: instant ? "瞬达" : days[0] === days.at(-1) ? `${days[0]}天` : `${days[0]}–${days.at(-1)}天` };
  }

  function renderRouteServiceEditor(from, to, oneWay) {
    activeRouteRef = { from, to, oneWay: Boolean(oneWay) };
    const routeObj = findRouteObj(from, to, oneWay);
    const srvBox = document.getElementById("sbRouteServiceEditor");
    if (!srvBox) return;
    if (!routeObj) {
      srvBox.innerHTML = "<div class='hint'>未找到对应航线记录。</div>";
      return;
    }

    srvBox.innerHTML = "";

    // 1) 海陆空航线属性与沿途地形
    const rtLbl = document.createElement("div");
    rtLbl.className = "city-detail-label";
    rtLbl.textContent = "海陆空属性与沿途地形";
    srvBox.appendChild(rtLbl);

    const rtSel = document.createElement("select");
    Object.entries(ROUTE_TYPE_LABELS).forEach(([val, txt]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = txt;
      rtSel.appendChild(o);
    });
    rtSel.value = routeObj.route_type || "land";
    rtSel.onchange = () => {
      routeObj.route_type = rtSel.value;
      if (typeof window.markPackDirty === "function") window.markPackDirty();
      if (typeof window.renderMap === "function") window.renderMap();
      refreshRouteDiagPanel();
    };
    srvBox.appendChild(rtSel);

    const terrInfo = document.createElement("div");
    terrInfo.className = "hint";
    terrInfo.style.marginTop = "4px";
    const terrs = Array.isArray(routeObj.terrains) ? routeObj.terrains : [];
    terrInfo.textContent = `沿途识别地形：${terrs.length ? terrs.join("、") : "普通平地（保存时自动随地图地形刷新）"}`;
    srvBox.appendChild(terrInfo);

    const isWater = ["sea", "水路", "海运", "航船"].includes(String(routeObj.route_type || "").trim().toLowerCase());
    const hasWaypoints = Array.isArray(routeObj.waypoints) && routeObj.waypoints.length >= 1;
    if (isWater && !hasWaypoints) {
      const curveBox = document.createElement("div");
      curveBox.style.cssText = "margin-top:8px;padding:8px 10px;border-radius:8px;background:var(--card-soft);border:1px solid var(--border);display:grid;gap:4px;";
      const curveHead = document.createElement("div");
      curveHead.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;";
      const curveLbl = document.createElement("span");
      const fmtCurve = (v) => Math.abs(v) < 0.05 ? "自动外海绕行" : `${v > 0 ? "正向" : "反向"}偏移 ${Math.abs(v).toFixed(1)}`;
      curveLbl.textContent = `水路弯曲方向与弧度：${fmtCurve(Number(routeObj.sea_curve) || 0)}`;
      const curveReset = document.createElement("button");
      curveReset.type = "button";
      curveReset.textContent = "自动外海";
      curveReset.style.cssText = "padding:2px 8px;font-size:11px;";
      const curveRange = document.createElement("input");
      curveRange.type = "range";
      curveRange.min = "-2.5";
      curveRange.max = "2.5";
      curveRange.step = "0.1";
      curveRange.value = String(Number(routeObj.sea_curve) || 0);
      curveRange.oninput = () => {
        const val = Number(curveRange.value) || 0;
        if (Math.abs(val) < 0.05) delete routeObj.sea_curve;
        else routeObj.sea_curve = Math.round(val * 10) / 10;
        curveLbl.textContent = `水路弯曲方向与弧度：${fmtCurve(Number(routeObj.sea_curve) || 0)}`;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        if (typeof window.renderMap === "function") window.renderMap();
      };
      curveReset.onclick = () => {
        delete routeObj.sea_curve;
        curveRange.value = "0";
        curveLbl.textContent = `水路弯曲方向与弧度：${fmtCurve(0)}`;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        if (typeof window.renderMap === "function") window.renderMap();
      };
      curveHead.append(curveLbl, curveReset);
      curveBox.append(curveHead, curveRange);
      srvBox.appendChild(curveBox);
    }

    // 2) 动态航线封锁快捷管理
    const dis = findActiveDisruptionForRoute(from, to);
    const disRow = document.createElement("div");
    disRow.style.marginTop = "8px";
    disRow.style.display = "flex";
    disRow.style.alignItems = "center";
    disRow.style.justifyContent = "space-between";
    disRow.style.gap = "8px";
    const disTxt = document.createElement("span");
    disTxt.className = dis ? "warn" : "hint";
    disTxt.textContent = dis ? `临时封锁中：${dis.reason}（剩 ${dis.remaining_days} 天）` : "当前航线正常开放";
    const disBtn = document.createElement("button");
    disBtn.type = "button";
    disBtn.className = dis ? "" : "warn-btn";
    disBtn.textContent = dis ? "解除封锁" : "设临时封锁";
    disBtn.onclick = () => toggleRouteDisruption(from, to);
    disRow.appendChild(disTxt);
    disRow.appendChild(disBtn);
    srvBox.appendChild(disRow);

    // 3) 航线交通服务三态设置
    const lbl = document.createElement("div");
    lbl.className = "city-detail-label";
    lbl.style.marginTop = "12px";
    lbl.textContent = "本航线班次服务配置（三态语义）";
    srvBox.appendChild(lbl);

    const modes = (window.pack && window.pack.world_config && Array.isArray(window.pack.world_config.transport_modes))
      ? window.pack.world_config.transport_modes
      : [];
    const hasCustomServices = Object.prototype.hasOwnProperty.call(routeObj, "services") && Array.isArray(routeObj.services);
    const stateMode = !hasCustomServices ? "legacy" : (routeObj.services.length === 0 ? "suspended" : "custom");

    const modeSel = document.createElement("select");
    [
      ["legacy", "沿用默认通行规则"],
      ["suspended", "明确停运"],
      ["custom", "指定启用交通服务列表"]
    ].forEach(([v, txt]) => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = txt;
      modeSel.appendChild(opt);
    });
    modeSel.value = stateMode;
    modeSel.onchange = () => {
      if (modeSel.value === "legacy") delete routeObj.services;
      else if (modeSel.value === "suspended") routeObj.services = [];
      else {
        const initSrvs = modes.slice(0, 1).map(m => ({ mode_id: m.id, direction: "both", enabled: true }));
        if (!initSrvs.length) initSrvs.push({ mode_id: "standard_base", direction: "both", enabled: true });
        routeObj.services = initSrvs;
      }
      if (typeof window.markPackDirty === "function") window.markPackDirty();
      renderRouteServiceEditor(routeObj.from, routeObj.to, routeObj.one_way);
      if (typeof window.renderMap === "function") window.renderMap();
      refreshRouteDiagPanel();
    };
    srvBox.appendChild(modeSel);

    if (stateMode === "custom") {
      const list = document.createElement("div");
      list.className = "checks";
      list.style.marginTop = "8px";
      const pool = modes.length ? modes : [{ id: "standard_base", name: "常规移动住所通行" }, { id: "standard_solo", name: "常规个人出行" }];
      pool.forEach(m => {
        const cur = routeObj.services.find(s => (typeof s === "string" ? s === m.id : s.mode_id === m.id));
        const itemLbl = document.createElement("label");
        const chk = document.createElement("input");
        chk.type = "checkbox";
        chk.checked = Boolean(cur && (typeof cur === "string" || cur.enabled !== false));
        chk.onchange = () => {
          if (chk.checked) {
            if (!cur) routeObj.services.push({ mode_id: m.id, direction: "both", enabled: true });
            else if (typeof cur === "object") cur.enabled = true;
          } else {
            routeObj.services = routeObj.services.filter(s => (typeof s === "string" ? s !== m.id : s.mode_id !== m.id));
          }
          if (typeof window.markPackDirty === "function") window.markPackDirty();
          renderRouteServiceEditor(routeObj.from, routeObj.to, routeObj.one_way);
          if (typeof window.renderMap === "function") window.renderMap();
          refreshRouteDiagPanel();
        };
        itemLbl.appendChild(chk);
        const carrier = m.subjects?.includes("mobile_base") && window.pack.pack_meta?.travel_subject === "mobile_base"
          ? window.pack.pack_meta?.carrier_type : "";
        const estimate = estimateRouteDays(routeObj.days || [2, 4], m, routeObj.route_type, carrier, cur?.days);
        itemLbl.appendChild(document.createTextNode(`${m.name} · ${estimate.label}${estimate.speed ? `（${estimate.speed}×）` : ""}`));
        list.appendChild(itemLbl);
        if (chk.checked) {
          const input = document.createElement("input");
          input.placeholder = "自动，可填 3 或 2-4";
          input.setAttribute("aria-label", `${m.name}自定义实际天数`);
          input.value = cur?.days == null ? "" : Array.isArray(cur.days) ? cur.days.join("-") : String(cur.days);
          input.onchange = () => {
            const text = input.value.trim(), parsed = /^(\d{1,3})(?:\s*[-–~]\s*(\d{1,3}))?$/.exec(text);
            if (text && (!parsed || [parsed[1], parsed[2] || parsed[1]].some(n => +n < 1 || +n > 365))) {
              window.showToast("实际天数须为 1–365，留空使用速度估算。", "err");
              return;
            }
            const entry = typeof cur === "string" ? { mode_id: m.id, direction: "both", enabled: true } : cur;
            if (entry !== cur) routeObj.services[routeObj.services.indexOf(cur)] = entry;
            if (parsed) entry.days = [+parsed[1], +(parsed[2] || parsed[1])].sort((a, b) => a - b);
            else delete entry.days;
            window.markPackDirty?.();
            renderRouteServiceEditor(from, to, oneWay);
            window.renderMap?.();
            refreshRouteDiagPanel();
          };
          list.append(input);
        }
      });
      srvBox.appendChild(list);
    }
    const saveHint = document.createElement("div");
    saveHint.className = "hint";
    saveHint.textContent = "提示：修改航线属性或封锁后，请点顶部「保存并应用完整世界包」生效。";
    srvBox.appendChild(saveHint);
  }

  async function renderRouteSidebarDetails(from, to, oneWay) {
    const routeObj = findRouteObj(from, to, oneWay);
    const titleEl = document.getElementById("sbRouteTitle");
    const daysEl = document.getElementById("sbRouteDays");
    const dirEl = document.getElementById("sbRouteDirection");

    if (titleEl) titleEl.textContent = `${from} ${oneWay ? "➔" : "↔"} ${to}`;
    if (routeObj) {
      const d = window.safeRange ? window.safeRange(routeObj.days, 2, 4) : (routeObj.days || [2, 4]);
      if (daysEl) daysEl.textContent = `基础 ${d[0]} ~ ${d[1]} 天`;
      if (dirEl) dirEl.textContent = routeObj.one_way ? `单向通行 (${routeObj.from} ➔ ${routeObj.to})` : "双向互通";
    }
    renderRouteServiceEditor(from, to, oneWay);
    await refreshRouteDiagPanel();
  }

  // ---------- Tab 0 同伴行程按需追踪与智能隐藏 ----------
  function renderAwayTracks(worldState, isStale) {
    const box = document.getElementById("awayTrackList");
    const cntEl = document.getElementById("ovAwayCount");
    const cardWrap = document.getElementById("awayTrackCard") || (box ? box.closest(".card") : null);
    if (!box) return;
    box.innerHTML = "";

    const meta = (window.pack && window.pack.pack_meta) || {};
    const wc = (window.pack && window.pack.world_config) || {};
    const policy = String(meta.away_tracking_policy || "by_character");
    const roster = Array.isArray(wc.roster) ? wc.roster : [];
    const hasTrackedInRoster = policy === "all_ensemble"
      ? roster.length > 0
      : (policy === "by_character" && roster.some(r => r && r.track_away));

    const tracks = isStale
      ? []
      : (Array.isArray(worldState && worldState.away_tracks) ? worldState.away_tracks : []).filter(t => isObj(t) && t.status !== "returned");

    // 仅看主角自己或无任何追踪对象时严格自动隐藏同伴轨迹卡片
    const shouldHide = (policy === "self_only") || (!hasTrackedInRoster && tracks.length === 0);
    if (cardWrap) cardWrap.style.display = shouldHide ? "none" : "";
    if (shouldHide) return;

    const verb = getAwayVerb();
    if (cntEl) cntEl.textContent = isStale ? "今日尚未生成" : `共 ${tracks.length} 位${verb}中`;

    if (!tracks.length) {
      const h = document.createElement("div");
      h.className = "hint";
      h.textContent = isStale ? `今日同伴${verb}状态待刷新。` : `被追踪的同伴当前均未远行。`;
      box.appendChild(h);
      return;
    }

    const statusMap = {
      mission: [`${verb}中`, "tag away"],
      in_transit: ["途中", "tag departing"],
      waiting_rendezvous: ["等待会合", "tag waiting"],
      stranded: ["暂留原地", "tag stranded"],
      returned: ["已会合回归", "tag ok-tag"]
    };
    tracks.forEach(t => {
      const [lbl, cls] = statusMap[t.status] || [String(t.status || verb), "tag"];
      const item = document.createElement("div");
      item.className = "list-item";
      const head = document.createElement("div");
      head.className = "list-head";
      const nm = document.createElement("span");
      nm.textContent = `${t.name || "-"} · 当前位于 ${t.current_city || "-"}`;
      const badge = document.createElement("span");
      badge.className = cls;
      badge.textContent = lbl;
      head.appendChild(nm);
      head.appendChild(badge);
      item.appendChild(head);

      const sub = document.createElement("div");
      sub.className = "hint";
      const eta = t.eta_date ? ` ｜ 预计会合：${t.eta_date}` : "";
      const rdv = t.rendezvous_city ? ` ｜ 会合点：${t.rendezvous_city}` : "";
      sub.textContent = `${t.reason || ""}${rdv}${eta}`;
      item.appendChild(sub);
      box.appendChild(item);
    });
  }

  function refresh() {
    renderTransportModesList();
    renderStatusSlotsEditor();
    renderBuildingFacilitiesEditor();
  }

  function init() {
    mountTemplateTransportUI();
    mountBuildingFacilitiesHost();
    refresh();
  }

  window.LivingWorldTransportUI = {
    init,
    refresh,
    renderTemplatePanel,
    previewTemplateApply,
    applyTemplateToWorld,
    clearTransportModeForm,
    saveTransportMode,
    renderTransportModesList,
    renderBuildingFacilities: setBuildingFacilities,
    readBuildingFacilities: getBuildingFacilities,
    setBuildingFacilities,
    getBuildingFacilities,
    addCustomBuildingFacility,
    renderBuildingFacilitiesEditor,
    renderRouteServiceEditor,
    estimateRouteDays,
    refreshRouteDiagPanel,
    renderRouteSidebarDetails,
    renderAwayTracks
  };
})();