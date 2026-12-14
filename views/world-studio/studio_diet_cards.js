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
  }

  window.syncDietJournalCards = syncDietJournalCards;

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