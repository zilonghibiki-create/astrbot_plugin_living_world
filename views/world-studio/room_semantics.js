(function () {
  "use strict";
  const labels = {
    auto: "自动推断", entryway: "玄关/门厅", bedroom: "卧室/寝室", dining: "厨房/餐厅",
    bathroom: "浴室/洗漱间", workshop: "工坊/兴趣室", study: "书房/工作区", living: "客厅/起居室",
    outdoor: "阳台/庭院/户外区", general: "通用空间"
  };
  const names = {
    entryway: /玄关|门厅|入口大厅|前厅|入户厅|门廊|\b(?:foyer|entryway|entrance hall|vestibule)\b/i,
    bedroom: /卧|寝|睡|床|休息舱|套房|套间|宿舍|人间$|厢房|客房|\b(?:bedrooms?|bunkroom|sleeping quarters)\b/i,
    dining: /餐|厨|食|灶房|膳|\b(?:dining|kitchen|galley|canteen)\b/i,
    bathroom: /浴|洗漱|盥洗|卫生间|洗手间|[主客]卫|^卫|\b(?:bathroom|washroom|restroom|lavatory)\b/i,
    workshop: /工坊|实验室|制作|炼金|修理间|工作台|\b(?:workshop|lab|laboratory|studio)\b/i,
    study: /书房|书斋|藏书|阅览|办公|工作|静室|\b(?:study|office|library|workspace)\b/i,
    living: /客厅|起居|会客|正房|沙龙|生活区|休息[区室]|大厅|\b(?:living|lounge|parlor)\b/i,
    outdoor: /阳台|露台|庭院|户外|前院|后院|花园|花圃|露天|\b(?:balcony|terrace|courtyard|outdoor|garden)\b/i
  };
  const ownerModes = ["public", "protagonist", "core_user", "roster"];
  const roomFields = ["room_function", "room_owner_mode", "room_owner_name", "exclusive_owner"];

  function validateRoomFields(room) {
    if (room.room_function != null && !Object.hasOwn(labels, room.room_function)) return "房间功能无效。";
    if (room.room_owner_mode != null && !ownerModes.includes(room.room_owner_mode)) return "专属归属无效。";
    if (room.room_owner_name != null && typeof room.room_owner_name !== "string") return "专属人物名必须是文本。";
    if (room.exclusive_owner != null && typeof room.exclusive_owner !== "string") return "专属归属必须是文本。";
    if (room.room_owner_mode === "roster" && !room.room_owner_name?.trim() && !room.exclusive_owner?.trim()) return "请选择专属常驻人物。";
    return "";
  }
  function roomFunction(room) {
    if (names.entryway.test(room?.name || "")) return "entryway";
    const value = room?.room_function;
    if (value !== "auto" && Object.hasOwn(labels, value)) return value;
    for (const text of [room?.name, room?.attr]) {
      const match = Object.entries(names).find(([id, pattern]) => id !== "entryway" && pattern.test(text || ""));
      if (match) return match[0];
    }
    return "general";
  }

  function labelDefaultRooms(rooms) {
    const bedrooms = rooms.filter(room => roomFunction(room) === "bedroom");
    const lead = bedrooms.find(room => room.name.includes("主卧")) || bedrooms[0];
    rooms.forEach(room => Object.assign(room, {
      room_function: roomFunction(room), room_owner_mode: room === lead ? "protagonist" : "public", room_owner_name: ""
    }));
    return rooms;
  }

  function mountFields(host, room, roster, onChange) {
    const fragment = document.getElementById("roomSemanticsFields").content.cloneNode(true);
    const [fn, mode, owner] = fragment.querySelectorAll("select");
    for (const [value, label] of Object.entries(labels).sort(([a], [b]) => (b === "auto") - (a === "auto"))) {
      fn.add(new Option(label, value));
    }
    const raw = String(room?.exclusive_owner || room?.room_owner_name || "").trim();
    const selected = roster.some(row => row.name === raw) ? [raw] : raw.split(/[,，、&＆/／和]/u).map(value => value.trim());
    const people = new Set([...roster.map(row => row?.name), ...selected].filter(name => name && !ownerModes.includes(name)));
    people.forEach(name => owner.add(new Option(name, name, false, selected.includes(name))));
    fn.value = room?.room_function || "auto";
    mode.value = ["protagonist", "core_user"].includes(room?.room_owner_mode) ? room.room_owner_mode
      : raw ? (ownerModes.includes(raw) ? raw : "roster") : room?.room_owner_mode || "public";
    const update = () => { owner.closest("label").hidden = mode.value !== "roster"; };
    const read = () => ({ room_function: fn.value || "auto", room_owner_mode: mode.value || "public",
      ...(room?.exclusive_owner != null ? { exclusive_owner: "" } : {}),
      room_owner_name: mode.value === "roster" ? Array.from(owner.selectedOptions, option => option.value).join("、") : "" });
    [fn, mode, owner].forEach(input => input.addEventListener("change", () => { update(); onChange(read()); }));
    update();
    host.replaceChildren(fragment);
    return read;
  }

  function hash(text) {
    let value = 2166136261;
    for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
    value ^= value >>> 16;
    return Math.imul(value, 2246822519) >>> 0;
  }

  function interiorPositions(roomsCells, blocked, furniture, people, stamp, roomName) {
    const tile = (x, y) => `${x},${y}`;
    const shape = new Set(roomsCells.map(([x, y]) => tile(x, y)));
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const touches = (f, x, y) => x >= f.x && x < f.x + f.ew && y >= f.y && y < f.y + f.eh;
    const open = roomsCells.filter(([x, y]) => !blocked.has(tile(x, y)) && !furniture.some(f => touches(f, x, y)));
    const interior = open.filter(([x, y]) => directions.every(([dx, dy]) => shape.has(tile(x + dx, y + dy))));
    const midpoint = roomsCells.reduce(([sx, sy], [x, y]) => [sx + x / roomsCells.length, sy + y / roomsCells.length], [0, 0]);
    const fallback = roomsCells.filter(([x, y]) => !blocked.has(tile(x, y)));
    const centerSorted = [...(fallback.length ? fallback : roomsCells)].sort((a, b) =>
      Math.hypot(a[0] - midpoint[0], a[1] - midpoint[1]) - Math.hypot(b[0] - midpoint[0], b[1] - midpoint[1]));
    const pool = open.length ? (interior.length >= people.length ? interior : open) : centerSorted;
    const divisions = Math.max(1, Math.ceil(Math.sqrt(people.length / Math.max(1, pool.length))));
    const points = pool.flatMap(([x, y]) => Array.from({ length: divisions ** 2 }, (_, i) => ({
      x, y, offsetX: (i % divisions + 0.5) / divisions, offsetY: (Math.floor(i / divisions) + 0.5) / divisions
    })));
    const affinity = [
      [/睡|就寝|午休|躺|起床|\b(?:sleep|nap|bedtime)\b/i, /床|卧榻|榻榻米|bed|bunk/i],
      [/学|写|办|读|工作|研发|制作|\b(?:read|study|work|write)\b/i, /书桌|办公桌|工作台|desk|workbench/i],
      [/吃|餐|茶|咖啡|做饭|\b(?:eat|dine|meal|tea|coffee)\b/i, /餐桌|茶几|吧台|dining|coffee.table|counter/i],
      [/聊|休|看|坐|会客|\b(?:chat|relax|watch)\b/i, /沙发|座椅|椅|凳|sofa|couch|chair/i]
    ];
    const used = new Set();
    const placements = [];
    for (const person of [...people].sort((a, b) => Number(Boolean(b.lead)) - Number(Boolean(a.lead)) || a.name.localeCompare(b.name))) {
      const free = points.filter(point => !used.has(point));
      if (!free.length) break;
      const options = free;
      const text = [person.status, person.activity, person.desc].filter(Boolean).join(" ");
      let chosen = options;
      for (const [verb, object] of affinity) {
        if (!verb.test(text)) continue;
        const related = furniture.filter(f => object.test(`${f.name || ""} ${f.kind || ""}`));
        const adjacent = options.filter(({ x, y }) => directions.some(([dx, dy]) => related.some(f => touches(f, x + dx, y + dy))));
        if (adjacent.length) { chosen = adjacent; break; }
      }
      const seed = hash(`${stamp}|${roomName}|${person.name}`);
      const point = chosen[open.length ? seed % chosen.length : 0];
      used.add(point);
      placements.push({ ...point, divisions, person });
    }
    return placements;
  }

  window.LivingWorldRooms = { roomFunction, labelDefaultRooms, mountFields, interiorPositions, roomFields, validateRoomFields };
})();