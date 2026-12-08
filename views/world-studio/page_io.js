// ---------- views/world-studio/page_io.js ----------
(function () {
  "use strict";

  const SCOPE_DEFS = {
    world_map: {
      title: "本页数据：世界地图、地形与城市节点",
      hint: "仅导入/导出世界地图尺寸、地形图层、城市坐标与航线；不覆盖城内建筑、人物与世界书。",
      exportName: "slice_world_map.json",
      allowFormats: false
    },
    city_interior: {
      title: "本页数据：当前城市建筑、地形与街区布局",
      hint: "按稳定建筑 ID 合并当前城市内部布局；未提供异形字段时不抹除既有异形，不影响其他城市。",
      exportName: "slice_city_interior.json",
      allowFormats: false
    },
    template_transport: {
      title: "本页数据：世界模板、海陆空交通与航线服务",
      hint: "仅合并模板设定、交通方式、城市设施与航线服务；不删除既有城市或航线。",
      exportName: "slice_template_transport.json",
      allowFormats: false
    },
    residence_layout: {
      title: "本页数据：住所楼层、房间、走廊与家具布局",
      hint: "住所房间以 indoor_zones 为唯一权威来源；拒绝在 base_floors[].rooms 中携带房间，家具出界即阻断。",
      exportName: "slice_residence_layout.json",
      allowFormats: false
    },
    ecology_roster: {
      title: "本页数据：天气、事件、节日与人物名单",
      hint: "仅合并饮食、天气、事件由头、节日与人物名单/互斥规则；不动地图与世界书。",
      exportName: "slice_ecology_roster.json",
      allowFormats: false
    },
    lore_and_dict: {
      title: "本页数据：扩展世界书与人物快查字典",
      hint: "支持标准 YAML / JSON 扩展世界书与人物词典，只合并词条与字典，不动地图、航线与当天日程。",
      exportName: "slice_lore_and_dict.json",
      allowFormats: true
    },
    full_pack: {
      title: "完整世界包（整套替换）",
      hint: "完整世界包会替换整套世界数据，与分页面导入严格隔离。",
      exportName: "living_world_full_pack.json",
      allowFormats: false
    }
  };

  let instances = [];
  const instStates = Object.create(null);

  function getInstState(instKey) {
    if (!instStates[instKey]) {
      instStates[instKey] = {
        previewSeq: 0,
        sourceType: "",
        filename: "",
        rawText: "",
        formatHint: "auto",
        targetKey: "",
        lastPreview: null,
        expanded: false
      };
    }
    return instStates[instKey];
  }

  function isObj(v) {
    return Boolean(v && typeof v === "object" && !Array.isArray(v));
  }

  function getTargetKeyForScope(scope) {
    if (scope === "city_interior") {
      return (typeof window.getActiveInteriorCityName === "function")
        ? String(window.getActiveInteriorCityName() || "").trim()
        : String(window.activeInteriorCityName || "").trim();
    }
    return "";
  }

  function syncAllConfirmButtonsBusy(busy) {
    instances.forEach(inst => {
      const btn = inst.els && inst.els.btnConfirm;
      if (!btn) return;
      if (busy) {
        btn.disabled = true;
        btn.classList.add("is-loading");
      } else {
        btn.classList.remove("is-loading");
        const st = getInstState(inst.instKey);
        const pre = st.lastPreview;
        btn.disabled = !(pre && pre.can_import === true && !pre.needs_format_choice && isObj(pre.__snapshot));
      }
    });
  }

  function setBarExpanded(inst, expanded) {
    const st = getInstState(inst.instKey);
    st.expanded = Boolean(expanded);
    if (inst.els && inst.els.bodyWrap) {
      inst.els.bodyWrap.style.display = st.expanded ? "block" : "none";
    }
    if (inst.els && inst.els.toggleBtn) {
      inst.els.toggleBtn.textContent = st.expanded ? "收起导入/导出 ▲" : "导入 / 导出 ▾";
    }
    if (inst.els && inst.els.bar) {
      inst.els.bar.classList.toggle("is-expanded", st.expanded);
    }
  }

  function mountInstance(host, scope, idx) {
    const def = SCOPE_DEFS[scope];
    if (!host || !def) return null;
    const instKey = `${scope}__${idx}`;
    const customTitle = (host.getAttribute("data-page-title") || "").trim();
    const displayTitle = customTitle ? `本页数据：${customTitle}` : def.title;

    host.innerHTML = "";
    const bar = document.createElement("div");
    bar.className = "page-io-bar";

    const headerRow = document.createElement("div");
    headerRow.style.display = "flex";
    headerRow.style.alignItems = "center";
    headerRow.style.justifyContent = "space-between";
    headerRow.style.width = "100%";
    headerRow.style.gap = "10px";
    headerRow.style.flexWrap = "wrap";

    const left = document.createElement("div");
    left.className = "page-io-title";
    const tSpan = document.createElement("span");
    tSpan.textContent = displayTitle;
    const hSpan = document.createElement("span");
    hSpan.className = "hint";
    hSpan.textContent = def.hint;
    left.appendChild(tSpan);
    left.appendChild(hSpan);

    const headActions = document.createElement("div");
    headActions.style.display = "flex";
    headActions.style.gap = "6px";
    headActions.style.alignItems = "center";

    const quickExportBtn = document.createElement("button");
    quickExportBtn.type = "button";
    quickExportBtn.textContent = scope === "full_pack" ? "导出整包" : "导出本页";
    quickExportBtn.onclick = () => exportScope(scope);

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = "导入 / 导出 ▾";

    headActions.appendChild(quickExportBtn);
    headActions.appendChild(toggleBtn);
    headerRow.appendChild(left);
    headerRow.appendChild(headActions);

    const bodyWrap = document.createElement("div");
    bodyWrap.style.width = "100%";
    bodyWrap.style.marginTop = "8px";
    bodyWrap.style.display = "none";

    const ctrls = document.createElement("div");
    ctrls.className = "page-io-controls";

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,.yaml,.yml";
    fileInput.style.display = "none";
    ctrls.appendChild(fileInput);

    const srvSel = document.createElement("select");
    srvSel.title = "从服务器 imports 目录选择文件";
    ctrls.appendChild(srvSel);

    let fmtSel = null;
    if (def.allowFormats) {
      fmtSel = document.createElement("select");
      [
        ["auto", "自动识别（不猜混合格式）"],
        ["zhalslar_229", "标准 YAML 扩展世界书"],
        ["sillytavern", "标准 JSON 扩展世界书"],
        ["characters_dict", "人物快查字典"]
      ].forEach(([val, label]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = label;
        fmtSel.appendChild(opt);
      });
      ctrls.appendChild(fmtSel);
    }

    const btnLocal = document.createElement("button");
    btnLocal.type = "button";
    btnLocal.textContent = "本地预览";
    ctrls.appendChild(btnLocal);

    const btnSrv = document.createElement("button");
    btnSrv.type = "button";
    btnSrv.className = "primary";
    btnSrv.textContent = "预览服务器文件";
    ctrls.appendChild(btnSrv);

    const btnConfirm = document.createElement("button");
    btnConfirm.type = "button";
    btnConfirm.className = (scope === "full_pack" ? "warn-btn" : "success") + " page-io-busy-btn";
    btnConfirm.textContent = scope === "full_pack" ? "确认替换整套世界包" : "确认按预览合并";
    btnConfirm.disabled = true;
    ctrls.appendChild(btnConfirm);

    const btnClear = document.createElement("button");
    btnClear.type = "button";
    btnClear.textContent = "清空";
    ctrls.appendChild(btnClear);

    const previewBox = document.createElement("div");
    previewBox.className = "page-io-preview-box";
    previewBox.style.display = "none";

    bodyWrap.appendChild(ctrls);
    bodyWrap.appendChild(previewBox);
    bar.appendChild(headerRow);
    bar.appendChild(bodyWrap);
    host.appendChild(bar);

    const inst = {
      id: idx,
      instKey,
      scope,
      title: displayTitle,
      host,
      els: { bar, bodyWrap, toggleBtn, fileInput, srvSel, fmtSel, btnConfirm, previewBox }
    };

    toggleBtn.onclick = () => {
      const st = getInstState(inst.instKey);
      setBarExpanded(inst, !st.expanded);
    };
    fileInput.addEventListener("change", (ev) => onLocalFileSelected(inst, ev));
    srvSel.addEventListener("change", () => clearInstPreview(inst));
    if (fmtSel) {
      fmtSel.addEventListener("change", () => {
        const st = getInstState(inst.instKey);
        st.formatHint = fmtSel.value || "auto";
        if (st.sourceType) previewInst(inst, st.sourceType);
      });
    }
    btnLocal.onclick = () => fileInput.click();
    btnSrv.onclick = () => previewInst(inst, "server");
    btnConfirm.onclick = () => confirmInstImport(inst);
    btnClear.onclick = () => clearInstPreview(inst);

    return inst;
  }

  function refreshAllInstances() {
    const list = Array.isArray(window.importsFiles) ? window.importsFiles : [];
    const curCityTarget = getTargetKeyForScope("city_interior");
    instances.forEach(inst => {
      const sel = inst.els && inst.els.srvSel;
      if (sel) {
        const prev = sel.value;
        sel.innerHTML = "";
        if (!list.length) {
          const opt = document.createElement("option");
          opt.value = "";
          opt.textContent = "（imports 目录为空）";
          sel.appendChild(opt);
        } else {
          list.forEach(fn => {
            const opt = document.createElement("option");
            opt.value = fn;
            opt.textContent = fn;
            sel.appendChild(opt);
          });
          if (prev && list.includes(prev)) sel.value = prev;
        }
      }
      if (inst.scope === "city_interior") {
        const st = getInstState(inst.instKey);
        if (st.lastPreview && st.lastPreview.__snapshot && st.lastPreview.__snapshot.targetKey !== curCityTarget) {
          clearInstPreview(inst);
        }
      }
    });
  }

  function clearInstPreview(inst) {
    const st = getInstState(inst.instKey);
    st.previewSeq += 1;
    st.sourceType = "";
    st.filename = "";
    st.rawText = "";
    st.targetKey = "";
    st.lastPreview = null;
    renderInstPreview(inst, null);
  }

  function clearScopePreview(scope) {
    instances.filter(i => i.scope === scope).forEach(clearInstPreview);
  }

  function onLocalFileSelected(inst, ev) {
    const file = ev && ev.target && ev.target.files ? ev.target.files[0] : null;
    if (!file) return;
    setBarExpanded(inst, true);
    const st = getInstState(inst.instKey);
    const readToken = ++st.previewSeq;
    st.lastPreview = null;
    renderInstPreview(inst, null);

    const reader = new FileReader();
    reader.onload = async (e) => {
      if (readToken !== st.previewSeq) return;
      st.sourceType = "local";
      st.filename = file.name;
      st.rawText = String((e && e.target && e.target.result) || "");
      const fmtSel = inst.els.fmtSel;
      st.formatHint = fmtSel ? (fmtSel.value || "auto") : "auto";
      await previewInst(inst, "local");
    };
    reader.readAsText(file, "utf-8");
    ev.target.value = "";
  }

  async function previewInst(inst, mode) {
    setBarExpanded(inst, true);
    const scope = inst.scope;
    if (!window.hostConnected) {
      return window.showToast("导入预览需要连接后端。", "err");
    }
    const st = getInstState(inst.instKey);
    const fmtSel = inst.els.fmtSel;
    const snapFmt = fmtSel ? (fmtSel.value || "auto") : "auto";
    const snapTarget = getTargetKeyForScope(scope);
    if (scope === "city_interior" && !snapTarget) {
      return window.showToast("请先进入具体城市内部视图后再预览/导入该城建筑。", "err");
    }

    let snapSource = "";
    let snapFile = "";
    let snapText = "";
    let reqBody = null;

    if (mode === "server" || (mode !== "local" && st.sourceType !== "local")) {
      const sel = inst.els.srvSel;
      const fname = (sel ? sel.value : "") || st.filename;
      if (!fname) return window.showToast("请先选择服务器文件或点击本地上传。", "err");
      snapSource = "server";
      snapFile = fname;
      reqBody = { page_scope: scope, target_key: snapTarget, filename: fname, format_hint: snapFmt };
    } else {
      if (!st.rawText) return window.showToast("请先选择本地文件。", "err");
      snapSource = "local";
      snapFile = st.filename;
      snapText = st.rawText;
      reqBody = { page_scope: scope, target_key: snapTarget, raw_text: snapText, filename_hint: snapFile, format_hint: snapFmt };
    }

    const mySeq = ++st.previewSeq;
    st.sourceType = snapSource;
    st.filename = snapFile;
    st.rawText = snapText;
    st.formatHint = snapFmt;
    st.targetKey = snapTarget;
    st.lastPreview = null;

    if (inst.els.btnConfirm) inst.els.btnConfirm.disabled = true;

    try {
      const res = await window.apiCall("POST", "pack/preview_import", reqBody);
      if (mySeq !== st.previewSeq) return;
      const preview = window.extractPayload(res);
      if (!isObj(preview)) {
        st.lastPreview = null;
        renderInstPreview(inst, null, "后端未返回有效预览结果");
        return;
      }
      st.lastPreview = {
        ...preview,
        __snapshot: {
          pageScope: scope,
          targetKey: snapTarget,
          sourceType: snapSource,
          filename: snapFile,
          rawText: snapText,
          formatHint: snapFmt,
          resolvedFormat: String(preview.format || preview.resolved_format || ""),
          contentHash: String(preview.content_hash || ""),
          previewToken: String(preview.preview_token || "")
        }
      };
      renderInstPreview(inst, st.lastPreview);
      if (preview.needs_format_choice) {
        window.showToast("检测到混合或待确认格式，请在格式下拉框手动指定后重试。", "info");
      } else {
        window.showToast(preview.message || "预览完成（纯只读，尚未写入）。", preview.can_import ? "ok" : "err");
      }
    } catch (err) {
      if (mySeq !== st.previewSeq) return;
      st.lastPreview = null;
      const errMsg = err && err.message ? err.message : String(err);
      renderInstPreview(inst, null, errMsg);
      window.showToast(errMsg, "err");
    }
  }

  function formatLabelForUi(fmt) {
    if (fmt === "zhalslar_229") return "标准 YAML 扩展世界书";
    if (fmt === "sillytavern") return "标准 JSON 扩展世界书";
    if (fmt === "characters_dict") return "人物快查字典";
    if (fmt === "living_world_pack") return "完整世界包";
    return fmt || "-";
  }

  function renderInstPreview(inst, preview, errText = "") {
    const box = inst.els.previewBox;
    const btnConfirm = inst.els.btnConfirm;
    if (!box) return;
    box.innerHTML = "";

    const lockBtn = (enabled) => {
      if (!btnConfirm) return;
      btnConfirm.disabled = !enabled || Boolean(window.writeOpInFlight);
    };

    if (errText) {
      box.style.display = "block";
      const d = document.createElement("div");
      d.className = "warn";
      d.textContent = `预览失败：${errText}`;
      box.appendChild(d);
      lockBtn(false);
      return;
    }
    if (!isObj(preview)) {
      box.style.display = "none";
      lockBtn(false);
      return;
    }

    box.style.display = "block";
    const snap = isObj(preview.__snapshot) ? preview.__snapshot : {};
    const bar = document.createElement("div");
    bar.className = "preview-summary-bar";

    const fBadge = document.createElement("span");
    fBadge.className = inst.scope === "full_pack" ? "tag warn-tag" : "tag city";
    fBadge.textContent = `文件：${snap.filename || "-"} ｜ 格式：${formatLabelForUi(preview.resolved_format || preview.format)}`;
    bar.appendChild(fBadge);

    const c = isObj(preview.counts) ? preview.counts : (isObj(preview.summary) ? preview.summary : null);
    if (c) {
      const statsTxt = Object.entries(c).slice(0, 6).map(([k, v]) => `${k}:${v}`).join(" · ");
      if (statsTxt) {
        const sTag = document.createElement("span");
        sTag.className = "tag";
        sTag.textContent = statsTxt;
        bar.appendChild(sTag);
      }
    }
    box.appendChild(bar);

    if (preview.needs_format_choice) {
      const w = document.createElement("div");
      w.className = "amber";
      w.style.marginTop = "6px";
      w.textContent = preview.message || "无法自动判定格式，请在上方手动指定格式。";
      box.appendChild(w);
      lockBtn(false);
      return;
    }

    if (preview.message) {
      const m = document.createElement("div");
      m.className = preview.can_import === false ? "warn" : "hint";
      m.style.marginTop = "6px";
      m.textContent = String(preview.message);
      box.appendChild(m);
    }

    const items = Array.isArray(preview.items) ? preview.items : [];
    if (items.length) {
      const list = document.createElement("div");
      list.style.maxHeight = "210px";
      list.style.overflowY = "auto";
      list.style.marginTop = "8px";
      items.slice(0, 60).forEach(it => {
        const row = document.createElement("div");
        row.className = "preview-item";
        const head = document.createElement("div");
        head.className = "list-head";
        const nm = document.createElement("span");
        nm.textContent = `${it.index ? `#${it.index} ` : ""}${it.name || "-"}`;
        const tag = document.createElement("span");
        const act = String(it.action || "");
        tag.className = act === "conflict" ? "tag skip" : (act === "disable_draft" || act === "skip" ? "tag draft" : "tag ok-tag");
        tag.textContent = act || "预览";
        head.appendChild(nm);
        head.appendChild(tag);
        row.appendChild(head);

        if (it.reason || it.scope_summary) {
          const sub = document.createElement("div");
          sub.className = "hint";
          sub.textContent = it.reason || `范围：${it.scope_summary} ｜ 关键词：${it.keywords_preview || "（无）"}`;
          row.appendChild(sub);
        }
        if (Array.isArray(it.warnings) && it.warnings.length) {
          const w = document.createElement("div");
          w.className = "preview-warnings";
          w.textContent = it.warnings.join("；");
          row.appendChild(w);
        }
        list.appendChild(row);
      });
      box.appendChild(list);
    }

    lockBtn(preview.can_import === true && !preview.needs_format_choice && isObj(preview.__snapshot));
  }

  async function confirmInstImport(inst) {
    const scope = inst.scope;
    if (window.writeOpInFlight) {
      return window.showToast("上一笔写入操作正在处理中，请稍候完成后再试。", "info");
    }
    const st = getInstState(inst.instKey);
    const pre = st.lastPreview;
    const snap = pre && isObj(pre.__snapshot) ? pre.__snapshot : null;
    if (!pre || !snap || pre.needs_format_choice || pre.can_import !== true) {
      return window.showToast("请先完成有效预览且确保无阻断冲突，再点确认导入。", "err");
    }

    if (scope === "city_interior" && getTargetKeyForScope("city_interior") !== snap.targetKey) {
      clearInstPreview(inst);
      return window.showToast("当前查看的城市已变化，已作废旧预览，请重新预览后再导入。", "err");
    }

    if (window.packDirty || (typeof window.hasUnsavedFormInput === "function" && window.hasUnsavedFormInput()) || Boolean(window.layoutPreviewPos) || Boolean(window.cityLayoutPreviewMap)) {
      const dirtyForms = async (typeof window.getDirtyFormNames === "function") ? window.getDirtyFormNames() : [];
      const extra = dirtyForms.length ? `（未提交表单：${dirtyForms.join("、")}）` : "";
      await window.studioAlert(
        `检测到当前画布或表单有尚未保存的本地修改${extra}。\n\n` +
        `请先点击顶部「保存并应用完整世界包」保存当前修改（或点「刷新状态」放弃草稿），然后再执行导入。`
      );
      return;
    }

    let resetTravel = false;
    if (scope === "full_pack") {
      const okFull = await window.studioConfirm(
        `高危操作二次确认：即将导入完整世界包\n\n` +
        `文件：${snap.filename}\n` +
        `将会完整替换当前的全部世界地图、航线、房间、人物与世界书！\n\n` +
        `是否继续替换整套世界包？`
      );
      if (!okFull) return;
      resetTravel = await window.studioConfirm("完整世界包已确认替换。是否同时重置当前行程进度？\n（确定 = 重置行程；取消 = 尽量保留当前行程）");
    } else {
      const okSlice = await window.studioConfirm(
        `确认将文件【${snap.filename}】直接合并并保存到服务器吗？\n` +
        `（只合并本页对应数据，绝不删除未列出项目，不改动其他页面与当天日程。）`
      );
      if (!okSlice) return;
    }

    const reqPackSeq = window.packEditSeq;
    const reqFormSeq = window.formEditSeq;
    const myPackMutSeq = ++window.packMutSeq;
    const myStateMutSeq = ++window.stateMutSeq;
    window.bootstrapInvalidateSeq += 1;
    window.inFlightMutations += 1;
    window.setWriteBusy(true);

    try {
      const endpoint = snap.sourceType === "server" ? "pack/import_file" : "pack/import_text";
      const body = snap.sourceType === "server"
        ? {
            page_scope: scope,
            target_key: snap.targetKey,
            filename: snap.filename,
            format_hint: snap.formatHint,
            expected_preview_token: snap.previewToken,
            expected_content_hash: snap.contentHash,
            reset_travel: resetTravel
          }
        : {
            page_scope: scope,
            target_key: snap.targetKey,
            raw_text: snap.rawText,
            filename_hint: snap.filename,
            format_hint: snap.formatHint,
            expected_preview_token: snap.previewToken,
            expected_content_hash: snap.contentHash,
            reset_travel: resetTravel
          };
      const res = await window.apiCall("POST", endpoint, body);
      window.bootstrapInvalidateSeq += 1;
      const payload = window.extractPayload(res);
      if (payload && myPackMutSeq === window.packMutSeq) {
        const editedDuringWait = (window.packEditSeq !== reqPackSeq) || (window.formEditSeq !== reqFormSeq) || window.packDirty;
        if (editedDuringWait) {
          window.applyBootstrapPayload(payload, {
            syncPack: false, resetFormsOnSync: false, syncConfig: false,
            updateApplied: true, updateEditorBaseVersion: false,
            applyLiveState: (myStateMutSeq === window.stateMutSeq)
          });
          window.showToast("服务器已合并保存，但等待期间你有新编辑，本地草稿已保留。", "info");
        } else {
          window.applyBootstrapPayload(payload, {
            syncPack: true, resetFormsOnSync: (scope === "full_pack"), syncConfig: false,
            updateApplied: true, updateEditorBaseVersion: true,
            applyLiveState: (myStateMutSeq === window.stateMutSeq)
          });
          window.showToast((res && res.message) || "已合并并保存到服务器！", "ok");
        }
      }
      clearScopePreview(scope);
    } catch (err) {
      window.bootstrapInvalidateSeq += 1;
      window.showToast((err && err.message) || String(err), "err");
    } finally {
      window.inFlightMutations = Math.max(0, window.inFlightMutations - 1);
      window.setWriteBusy(false);
    }
  }

  async function exportScope(scope) {
    const def = SCOPE_DEFS[scope];
    if (!def) return;
    if (window.packDirty) {
      if (!await await window.studioConfirm("当前画布有尚未保存到服务器的本地草稿；导出将读取服务器上已保存的数据（若需导出本地草稿请先点顶部保存）。是否继续导出？")) {
        return;
      }
    }
    const targetKey = getTargetKeyForScope(scope);
    if (scope === "city_interior" && !targetKey) {
      return window.showToast("请先进入一座城市内部后再导出本城数据。", "err");
    }
    if (!window.hostConnected) {
      if (scope === "full_pack" && typeof window.exportPack === "function") {
        window.exportPack();
        return;
      }
      return window.showToast("分页面服务端导出需连接后端。", "err");
    }
    try {
      const res = await window.apiCall("POST", "pack/export_slice", { page_scope: scope, target_key: targetKey });
      const payload = window.extractPayload(res);
      const dataObj = (payload && payload.export_data) ? payload.export_data : null;
      if (!dataObj) throw new Error("后端未返回导出数据");
      const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const suffix = targetKey ? `_${targetKey.replace(/[\\/:*?"<>|]/g, "_")}` : "";
      a.download = def.exportName.replace(".json", `${suffix}.json`);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      window.showToast(`已导出：${a.download}`, "ok");
    } catch (err) {
      window.showToast((err && err.message) || String(err), "err");
    }
  }

  function initAllBars() {
    instances = [];
    document.querySelectorAll(".page-io-mount[data-page-scope]").forEach((host, idx) => {
      const scope = String(host.getAttribute("data-page-scope") || "").trim();
      const inst = mountInstance(host, scope, idx);
      if (inst) instances.push(inst);
    });
    refreshAllInstances();
  }

  window.LivingWorldPageIO = {
    init: initAllBars,
    refresh: refreshAllInstances,
    syncBusyState: syncAllConfirmButtonsBusy,
    initAllBars,
    refreshServerSelects: refreshAllInstances,
    clearScopePreview,
    exportScope,
    syncAllConfirmButtonsBusy
  };
})();