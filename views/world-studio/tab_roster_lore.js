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
    if (saveBtn) saveBtn.parentElement.before(wrap);
  }
}

const rosterTraitFields = [
  ["personality", "rPersonality", "性格"], ["hobbies", "rHobbies", "爱好"], ["speech_style", "rSpeechStyle", "语风"]
];
let rosterFormRevision = 0;

function readRosterTraits() {
  return Object.fromEntries(rosterTraitFields.map(([field, id]) => [field, document.getElementById(id).value.trim()]));
}

function renderRosterTraits(row, compact = false) {
  const summary = document.createElement("div");
  summary.className = "hint";
  summary.style.overflowWrap = "anywhere";
  for (const [field, , label] of rosterTraitFields) {
    const value = typeof row[field] === "string" ? row[field].trim() : "";
    if (!value) continue;
    const text = document.createElement(compact ? "span" : "div");
    text.textContent = `${label}：${compact && value.length > 30 ? value.slice(0, 30) + "…" : value}`;
    if (compact) { text.title = value; text.style.marginInlineEnd = "8px"; }
    summary.append(text);
  }
  return summary.childElementCount ? summary : null;
}

async function polishRosterWithAI() {
  const button = document.getElementById("rosterPolishButton");
  const status = document.getElementById("rosterPolishStatus");
  if (button.disabled) return;
  const snapshot = () => ({
    name: document.getElementById("rName").value.trim(),
    group: document.getElementById("rGroup").value.trim() || "常驻",
    tags: safeStrArr(document.getElementById("rTags").value),
    world_name: pack.pack_meta.name, world_style: pack.pack_meta.world_style, world_desc: pack.pack_meta.desc,
    ...readRosterTraits(),
  });
  const body = snapshot();
  if (!body.name) return studioAlert("请先填写人物名，再润色人设。");
  if (!hostConnected) return studioAlert("连接 AstrBot 后才能使用工坊 AI 润色。");
  const revision = rosterFormRevision, sourcePack = pack;
  const unchanged = () => revision === rosterFormRevision && pack === sourcePack && JSON.stringify(body) === JSON.stringify(snapshot());
  const label = button.textContent;
  button.disabled = true;
  button.textContent = "正在润色…";
  status.textContent = "";
  let timer;
  try {
    const res = await Promise.race([
      apiCall("POST", "roster/polish", body),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("等待工坊模型超时，请稍后重试。")), 100000); }),
    ]);
    const traits = extractPayload(res);
    if (!rosterTraitFields.every(([field]) => typeof traits?.[field] === "string" && traits[field].trim())) {
      throw new Error("工坊模型未返回完整人设，请重试。");
    }
    if (!unchanged()) return showToast("编辑内容已变更，本次润色未回填。", "info");
    for (const [field, id] of rosterTraitFields) document.getElementById(id).value = traits[field];
    setFormDirty("roster", true);
    status.textContent = "已填入人设草稿，请确认后保存人物。";
  } catch (err) {
    if (unchanged()) studioAlert(err.message || "暂时无法润色人设，请稍后重试。");
  } finally {
    clearTimeout(timer);
    button.disabled = false;
    button.textContent = label;
  }
}

async function clearRosterSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("roster") && !await studioConfirm("切回新建人物将丢弃未提交输入，是否继续？")) return;
  ensureRosterTrackingControls();
  editingRosterName = null; setFormDirty("roster", false);
  rosterFormRevision += 1;
  document.getElementById("rosterPolishStatus").textContent = "";
  for (const [, id] of rosterTraitFields) document.getElementById(id).value = "";
  document.getElementById("rosterTitle").textContent = "日程轮换人物池";
  ["rName", "rGroup", "rOnlyCities", "rTags", "rTransportPrefs"].forEach(id => { const el = document.getElementById(id); if (el) el.value = ""; });
  document.getElementById("rWeight").value = 2;
  const ta = document.getElementById("rTrackAway"); if (ta) ta.checked = false;
}
async function loadRosterIntoForm(r) {
  if (isFormDirty("roster") && editingRosterName !== r.name && !await studioConfirm(`切换到「${r.name}」将覆盖未提交输入，是否继续？`)) return;
  ensureRosterTrackingControls();
  editingRosterName = r.name; setFormDirty("roster", false);
  rosterFormRevision += 1;
  document.getElementById("rosterPolishStatus").textContent = "";
  for (const [field, id] of rosterTraitFields) document.getElementById(id).value = typeof r[field] === "string" ? r[field] : "";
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
    ...readRosterTraits(),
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

async function clearCharDictSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("charDict") && !await studioConfirm("切回新建词条将丢弃未提交输入，是否继续？")) return;
  editingCharDictName = null; setFormDirty("charDict", false);
  document.getElementById("charDictTitle").textContent = "全人物 / 外号快查字典";
  ["cName", "cAliases", "cDesc"].forEach(id => { document.getElementById(id).value = ""; });
}
async function loadCharDictIntoForm(c) {
  if (isFormDirty("charDict") && editingCharDictName !== c.name && !await studioConfirm(`切换到「${c.name}」将覆盖未提交输入，是否继续？`)) return;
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
let rosterBatchMode = false;
const rosterPage = { initial: 24, limit: 24 };
const lorePage = { initial: 25, limit: 25 };

function renderStudioListPager(id, page, total, render) {
  const footer = document.getElementById(id);
  if (!footer) return;
  const visible = Math.min(page.limit, total);
  footer.replaceChildren();
  const count = document.createElement("span");
  count.className = "hint";
  count.setAttribute("aria-live", "polite");
  count.textContent = `已显示 ${visible} / ${total}`;
  footer.append(count);
  for (const [label, limit, show] of [
    ["展开更多（+30）", visible + 30, visible < total],
    ["展开全部", Infinity, visible < total],
    ["收起", page.initial, page.limit > page.initial],
  ]) {
    if (!show) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = () => { page.limit = limit; render(); };
    footer.append(button);
  }
}

function toggleRosterBatchMode() {
  rosterBatchMode = !rosterBatchMode;
  rosterPage.limit = rosterPage.initial;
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
  updateRosterTracking(filteredRosterRows().map(({ row }) => row), checked);
  renderRosterList();
}

function filteredRosterRows() {
  const query = (document.getElementById("rosterSearchInput")?.value || "").trim().toLowerCase();
  return (pack.world_config.roster || []).map((row, index) => ({ row, index })).filter(({ row }) =>
    !query || [row.name, row.group || "常驻", ...(row.aliases || []),
      (row.only_cities || []).join(",") || "常驻住所", (row.transport_preferences || []).join(","),
      row.weight || 1, row.track_away && !rosterBatchMode ? "已开行程追踪" : "", rosterBatchMode ? "追踪行程" : "",
    ].join(" ").toLowerCase().includes(query));
}

function renderRosterList() {
  ensureRosterTrackingControls();
  const rEl = document.getElementById("rosterList");
  const scrollTop = rEl.scrollTop;
  rEl.replaceChildren();
  const tones = ["journal-indigo", "ok-tag", "warn-tag", "journal-rose"];
  const rows = filteredRosterRows();
  rows.slice(0, rosterPage.limit).forEach(({ row: r, index: i }) => {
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
    const traits = renderRosterTraits(r, true);
    if (traits) card.querySelector(".hint").append(traits);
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
  renderStudioListPager("rosterPager", rosterPage, rows.length, renderRosterList);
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
async function clearLoreSelection(skipConfirm = false) {
  if (!skipConfirm && isFormDirty("lore") && !await studioConfirm("切回新建世界书将丢弃未提交输入，是否继续？")) return;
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
async function addLore() {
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
    if (await studioConfirm("该条目此前因含未映射限制被设为禁用草稿，确认已核对适用范围并解除隔离锁启用？")) { restrictedUnmapped = false; if (migrationStatus === "disabled_draft") migrationStatus = "converted"; }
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
    scopeVerified = await studioConfirm("该历史无来源条目未限定具体用户/群聊/会话范围，是否同时核准允许它按「全局范围」在所有聊天中触发？\n（点【取消】仅保存本次文字修改，保持隔离不全局生效）");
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
async function loadLoreIntoForm(l) {
  if (!isPlainObj(l)) return;
  if (isFormDirty("lore") && editingLoreId !== l.id && !await studioConfirm(`切换到「${l.name}」将覆盖未提交输入，是否继续？`)) return;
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
  const scrollTop = lEl.scrollTop;
  const query = (document.getElementById("loreSearchInput")?.value || "").trim().toLowerCase();
  const category = document.getElementById("loreCategoryFilter")?.value || "";
  const rows = entries.filter(l => {
    const status = !safeBool(l.enabled, true) ? "off" : l.constant ? "pinned" : "triggered";
    return (!category || category === status) && (!query ||
      [l.name, l.source_book, l.content, ...(l.keys || [])].join(" ").toLowerCase().includes(query));
  });
  if (!rows.length) lEl.innerHTML = `<div class='hint'>${entries.length ? "没有匹配的世界书条目。" : "暂无世界书条目。"}</div>`;
  rows.slice(0, lorePage.limit).forEach(l => {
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
  lEl.scrollTop = scrollTop;
  renderStudioListPager("lorePager", lorePage, rows.length, renderLore);
}

function filterLoreList() {
  lorePage.limit = lorePage.initial;
  document.getElementById("loreList").scrollTop = 0;
  renderLore();
}

async function batchActLore(action) {
  if (!hostConnected) return showToast("请连接宿主后执行批量世界书操作。", "info");
  if (writeOpInFlight) return showToast("上一笔请求正在处理中，请稍候。", "info");
  const isVerify = action === "verify_all_global";
  if (!await studioConfirm(isVerify ? "确认一键核准所有待核对的历史世界书条目按全局生效吗？" : "确认一键停用所有待核对的历史世界书条目吗？")) return;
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
    const category = parts[1]?.trim() || "自动";
    const cat = Object.hasOwn(catNames, category) ? catNames[category] : category;
    const icon = document.createElement("span"); icon.className = "diet-weather-icon";
    icon.setAttribute("aria-hidden", "true");
    const glyphs = { clear: "sun", rain_storm: "cloud-rain", snow_cold: "snowflake", wind_dust_fog_hot: "wind", catastrophe: "alert-triangle" };
    const detail = desc.match(/微雨|小雨|多云|晴冷|晴朗|细雪|薄雾/)?.[0];
    const label = category !== "catastrophe" && Object.hasOwn(catNames, category) && detail ? detail : cat;
    const symbol = category === "catastrophe" ? "alert-triangle" : /雪|霜|晴冷/.test(desc) ? "snowflake"
      : /雨|雷/.test(desc) ? "cloud-rain" : /多云|阴天/.test(desc) ? "cloud-sun"
      : Object.hasOwn(glyphs, category) ? glyphs[category] : "cloud-sun";
    icon.innerHTML = window.lwIcon(symbol);
    const card = makeListCard(desc, label, () => {
      pack.world_config.weathers.splice(idx, 1);
      const area = document.getElementById("weathersArea");
      if (area) area.value = pack.world_config.weathers.join("\n");
      markPackDirty();
      renderTab3WeatherList();
    });
    card.querySelector(".hint").title = `分类：${cat}`;
    const remove = card.querySelector("button");
    remove.setAttribute("aria-label", `删除天气：${desc}`);
    remove.innerHTML = window.lwIcon("trash-2");
    card.prepend(icon);
    host.appendChild(card);
  });
}
function toggleTab3WeatherAdd() {
  const box = document.getElementById("t3WeatherAddBox");
  if (box) box.style.display = box.style.display === "none" ? "grid" : "none";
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

function filterRosterList() {
  rosterPage.limit = rosterPage.initial;
  document.getElementById("rosterList").scrollTop = 0;
  renderRosterList();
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
  if (action === "verify_global" && !await studioConfirm("确认允许该无来源旧条目按「全局范围」在所有聊天中触发吗？")) return;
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
