(function () {
  "use strict";

  const sources = ["mealsArea", "carryArea", "wardrobeArea"];

  function renderSource(id) {
    const source = document.getElementById(id);
    const host = document.querySelector(`.lw-tab-diet [data-diet-cards="${id}"] .diet-entries`);
    if (!source || !host) return;
    const entries = source.value.split("\n");
    host.replaceChildren();
    entries.forEach((entry, index) => {
      if (!entry.trim()) return;
      const row = document.createElement("div");
      row.className = id === "mealsArea" ? "diet-chip" : id === "carryArea" ? "diet-check-row" : "diet-outfit-row";
      if (id === "wardrobeArea") {
        const match = entry.match(/^(?:【([^】]+)】|\[([^\]]+)\])(.*)$/);
        if (match) {
          const badge = document.createElement("span");
          badge.className = "diet-outfit-badge";
          badge.textContent = match[1] || match[2];
          const body = document.createElement("span");
          body.className = "diet-outfit-body";
          body.textContent = match[3];
          row.append(badge, body);
        } else row.textContent = entry;
      } else {
        const text = document.createElement("span");
        text.textContent = entry;
        if (id === "carryArea") text.title = entry;
        row.append(text);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "diet-remove";
      remove.setAttribute("aria-label", `移除第 ${index + 1} 项`);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        const current = source.value.split("\n");
        if (current[index] !== entry) return renderSource(id);
        current.splice(index, 1);
        source.value = current.join("\n");
        source.dispatchEvent(new Event("input", { bubbles: true }));
        source.dispatchEvent(new Event("change", { bubbles: true }));
      });
      row.append(remove);
      host.append(row);
    });
  }

  function mountForm(id, source, host) {
    const list = document.createElement("div");
    list.className = "diet-entries";
    const form = document.createElement("form");
    form.className = "diet-inline-add";
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = id === "mealsArea" ? "输入一道新菜品，回车添加..." : id === "carryArea" ? "输入随身小物，回车添加..." : "输入穿搭描述，回车添加...";
    input.setAttribute("aria-label", input.placeholder);
    const button = document.createElement("button");
    button.type = "submit";
    button.className = "diet-soft-button";
    button.textContent = "+ 添加";
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      source.value += (source.value ? "\n" : "") + input.value;
      input.value = "";
      source.dispatchEvent(new Event("input", { bubbles: true }));
      source.dispatchEvent(new Event("change", { bubbles: true }));
      queueMicrotask(() => { list.scrollTop = list.scrollHeight; });
      input.focus();
    });
    form.append(input, button);
    host.append(list, form);
  }

  function syncDietJournalCards() {
    sources.forEach(renderSource);
    renderDynamicCarryItems();
  }

  function renderDynamicCarryItems() {
    const host = document.getElementById("dynamicCarryArea");
    if (!host) return;
    host.replaceChildren();
    const items = Array.isArray(worldState?.dynamic_carry_items) ? worldState.dynamic_carry_items : [];
    const heading = document.createElement("div");
    heading.className = "dynamic-carry-heading";
    heading.textContent = "近期获赠 / 购入（动态物件）";
    host.append(heading);
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "dynamic-carry-empty";
      empty.textContent = "暂无近期获赠或购入的物件";
      host.append(empty);
      return;
    }
    const today = String(worldState?.date || "");
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "dynamic-carry-row";
      const badge = document.createElement("span");
      badge.className = "dynamic-carry-badge";
      badge.textContent = item.source_type === "gift" ? "🎁 获赠" : "🛍️ 购入";
      const detail = document.createElement("span");
      detail.className = "dynamic-carry-detail";
      const remaining = Math.max(0, Math.ceil((Date.parse(`${item.expires_on}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000));
      const lifetime = Number.isFinite(remaining) ? `剩余 ${remaining} 天` : "有效期未知";
      detail.textContent = `${item.name} · ${item.source_type === "gift" ? `${item.source_from}赠送` : `在${item.source_from}购入`} · ${lifetime}`;
      const promote = document.createElement("button");
      promote.type = "button";
      promote.className = "diet-soft-button";
      promote.textContent = "转入常备";
      promote.addEventListener("click", () => mutateDynamicCarryItem(item.id, "promote", row));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "diet-remove";
      remove.textContent = "移除";
      remove.setAttribute("aria-label", `移除${item.name}`);
      remove.addEventListener("click", () => mutateDynamicCarryItem(item.id, "remove", row));
      row.append(badge, detail, promote, remove);
      host.append(row);
    });
  }

  async function mutateDynamicCarryItem(id, action, row) {
    const buttons = row.querySelectorAll("button");
    if (buttons[0]?.disabled) return;
    buttons.forEach(button => { button.disabled = true; });
    try {
      const item = worldState?.dynamic_carry_items?.find(entry => entry.id === id);
      if (!item) return;
      const body = { id, action };
      if (action === "promote") body.expected_pack_version = editorBasePackVersion;
      const result = await apiCall("POST", "action/dynamic_carry", body);
      applyDynamicCarryResult(extractPayload(result) || result, item?.name);
      if (action === "remove") renderDynamicCarryItems();
    } catch (error) {
      showToast(error.message || "动态物件操作失败", "err");
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  window.syncDietJournalCards = syncDietJournalCards;
  window.renderDynamicCarryItems = renderDynamicCarryItems;

  function mount() {
    sources.forEach(id => {
      const source = document.getElementById(id);
      const group = document.querySelector(`.lw-tab-diet [data-diet-switch="${id}"]`);
      const host = document.querySelector(`.lw-tab-diet [data-diet-cards="${id}"]`);
      if (!source || !group || !host) return;
      mountForm(id, source, host);
      let pending = false;
      const refresh = () => {
        if (pending) return;
        pending = true;
        queueMicrotask(() => { pending = false; renderSource(id); });
      };
      source.addEventListener("input", refresh);
      source.addEventListener("change", refresh);
      group.addEventListener("click", event => {
        const button = event.target.closest("[data-diet-view]");
        if (!button) return;
        const cardMode = button.dataset.dietView === "cards";
        group.querySelectorAll("[data-diet-view]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        group.closest(".diet-source-card")?.classList.toggle("diet-text-mode", !cardMode);
        if (cardMode) renderSource(id);
        else if (window.navigator?.userActivation?.isActive !== false) source.focus();
      });
    });
    window.syncDietJournalCards?.();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();