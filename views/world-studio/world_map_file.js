(function () {
  "use strict";

  const format = "living-world-map";
  const example = {
    format, version: 1, width: 2400, height: 1500,
    cities: [
      { name: "雾港", region: "北境海岸", climate: "oceanic", pos: { x: 540, y: 520 }, landmarks: ["旧灯塔"] },
      { name: "石桥镇", region: "北境海岸", pos: { x: 920, y: 710 } }
    ],
    routes: [{ from: "雾港", to: "石桥镇", route_type: "land" }],
    world_terrains: [
      { id: "north_forest", name: "北境林地", kind: "forest", shape: "polygon", points: [[680, 300], [1140, 380], [1060, 580], [730, 490]] },
      { id: "north_river", name: "石桥河", kind: "river", shape: "polyline", width: 22, points: [[1050, 340], [940, 680], [770, 950]] }
    ]
  };

  function fail(message) { throw new Error(message); }

  function readList(value, label) {
    if (value === undefined) return [];
    if (!Array.isArray(value)) fail(label + "必须是数组。");
    return value;
  }

  function readText(value, label) {
    if (typeof value !== "string" || !value.trim()) fail(label + "不能为空。");
    return value.trim();
  }

  function readOptionalText(target, entry, keys) {
    for (const key of keys) {
      if (typeof entry[key] === "string") target[key] = entry[key].trim();
    }
  }

  function readPoint(x, y, width, height, label) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > width || y > height) {
      fail(label + "的坐标超出地图范围。");
    }
    return [x, y];
  }

  function readTerrains(value, width, height, label) {
    const ids = new Set();
    return readList(value, label).map((entry, index) => {
      const itemLabel = label + "第 " + (index + 1) + " 项";
      const id = readText(entry?.id, itemLabel + "的 id");
      if (ids.has(id)) fail(itemLabel + "与前面的地形 ID 重复。");
      ids.add(id);
      const kind = readText(entry.kind, itemLabel + "的 kind");
      const shape = entry.shape;
      if (shape !== "polygon" && shape !== "polyline") fail(itemLabel + "的 shape 应为 polygon 或 polyline。");
      const points = readList(entry.points, itemLabel + "的 points").map(point => readPoint(point?.[0], point?.[1], width, height, itemLabel));
      if (points.length < (shape === "polygon" ? 3 : 2)) fail(itemLabel + "的坐标点不足。");
      const terrain = { id, kind, shape, points };
      readOptionalText(terrain, entry, ["name"]);
      if (Number.isFinite(entry.width) && entry.width > 0) terrain.width = entry.width;
      if (typeof entry.unbuildable === "boolean") terrain.unbuildable = entry.unbuildable;
      return terrain;
    });
  }

  function mergeBy(current, incoming, identify) {
    const entries = new Map((current || []).map(entry => [identify(entry), entry]));
    for (const entry of incoming) {
      const key = identify(entry);
      entries.set(key, { ...entries.get(key), ...entry });
    }
    return Array.from(entries.values());
  }

  const cityKey = city => city.name;
  const terrainKey = terrain => terrain.id;
  const routeKey = route => JSON.stringify([route.from, route.to, route.route_type || "land"]);

  function readMap(raw, config) {
    if (raw?.format !== format || raw.version !== 1) fail("请选择 living-world-map 第 1 版 JSON 文件。可先下载地图模板。");
    const width = raw.width, height = raw.height;
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
      fail("地图宽高必须是正整数。");
    }
    const knownNames = new Set((config.cities || []).map(city => city.name));
    const importedNames = new Set();
    const cities = readList(raw.cities, "cities").map((entry, index) => {
      const label = "第 " + (index + 1) + " 座城市";
      const name = readText(entry?.name, label + "的名称");
      if (importedNames.has(name)) fail("城市名称重复：" + name);
      knownNames.add(name);
      importedNames.add(name);
      const [x, y] = readPoint(entry.pos?.x, entry.pos?.y, width, height, name);
      const city = { name, pos: { x, y } };
      readOptionalText(city, entry, ["region", "climate", "desc"]);
      if (entry.landmarks !== undefined) {
        city.landmarks = readList(entry.landmarks, name + "的地标").map(value => readText(value, "地标名"));
      }
      if (entry.city_terrains !== undefined) {
        const existing = (config.cities || []).find(item => item.name === name);
        city.city_terrains = mergeBy(existing?.city_terrains, readTerrains(entry.city_terrains, 720, 480, name + "的城内地形"), terrainKey);
      }
      return city;
    });
    const routeIds = new Set();
    const routes = readList(raw.routes, "routes").map((entry, index) => {
      const label = "第 " + (index + 1) + " 条路线";
      const from = readText(entry?.from, label + "的起点");
      const to = readText(entry.to, label + "的终点");
      if (from === to || !knownNames.has(from) || !knownNames.has(to)) fail(label + "必须连接两座已存在或同时导入的城市。");
      const route = { from, to, route_type: readText(entry.route_type ?? "land", label + "的类型") };
      const key = routeKey(route);
      if (routeIds.has(key)) fail(label + "与前面的路线重复。");
      routeIds.add(key);
      if (typeof entry.one_way === "boolean") route.one_way = entry.one_way;
      return route;
    });
    return { width, height, cities, routes, terrains: readTerrains(raw.world_terrains, width, height, "世界地形") };
  }

  function downloadMap(name, data) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function attach() {
    const root = document.getElementById("worldMapFileControls");
    if (!root) return;
    root.innerHTML = '<details class="world-map-file"><summary>导入或导出地图 JSON</summary>'
      + '<p class="hint">坐标以左上角为原点。同名城市会更新坐标和文件中提供的设定，现有建筑及房间会保留。</p>'
      + '<div class="toolbar"><button type="button" data-template>下载地图模板</button>'
      + '<button type="button" data-export>导出地图</button><label>选择地图 JSON <input type="file" accept=".json,application/json"></label>'
      + '<button type="button" data-apply disabled>应用导入</button></div><p class="hint" role="status"></p></details>';
    const input = root.querySelector("input");
    const status = root.querySelector('[role="status"]');
    const apply = root.querySelector("[data-apply]");
    let raw = null;
    let selection = 0;
    root.querySelector("[data-template]").onclick = () => downloadMap("living-world-map-template.json", example);
    root.querySelector("[data-export]").onclick = () => {
      const pack = window.pack;
      if (!pack?.world_config) { status.textContent = "请先加载世界包。"; return; }
      const config = pack.world_config;
      const size = window.getActiveMapWorldSize?.() || { w: 2400, h: 1500 };
      downloadMap("living-world-map.json", {
        format, version: 1, width: size.w, height: size.h,
        cities: (config.cities || []).map(({ name, region, climate, pos, landmarks, desc, city_terrains }) =>
          ({ name, region, climate, pos: pos || window.getDisplayNodePos?.(name), landmarks, desc, city_terrains })),
        routes: config.routes || [], world_terrains: config.world_terrains || []
      });
    };
    input.onchange = async () => {
      const currentSelection = ++selection;
      raw = null;
      apply.disabled = true;
      const file = input.files[0];
      if (!file) { status.textContent = ""; return; }
      status.textContent = "正在检查地图文件…";
      try {
        const data = JSON.parse(await file.text());
        if (currentSelection !== selection) return;
        const preview = readMap(data, window.pack?.world_config || {});
        raw = data;
        apply.disabled = false;
        status.textContent = "待导入 " + preview.cities.length + " 座城市、" + preview.routes.length
          + " 条路线、" + preview.terrains.length + " 个世界地形。";
      } catch (error) {
        if (currentSelection === selection) status.textContent = "无法读取地图文件。 " + error.message;
      }
    };
    apply.onclick = () => {
      const pack = window.pack;
      if (!raw || !pack?.world_config || !pack.pack_meta) { status.textContent = "请先加载世界包。"; return; }
      let importedCities;
      try {
        const config = pack.world_config;
        const map = readMap(raw, config);
        const cities = mergeBy(config.cities, map.cities, cityKey);
        for (const city of cities) {
          if (city.pos) readPoint(city.pos.x, city.pos.y, map.width, map.height, city.name);
        }
        const routes = mergeBy(config.routes, map.routes, routeKey);
        const terrains = mergeBy(config.world_terrains, map.terrains, terrainKey);
        for (const terrain of terrains) {
          for (const [x, y] of terrain.points || []) readPoint(x, y, map.width, map.height, terrain.name || terrain.id);
        }
        Object.assign(config, { cities, routes, world_terrains: terrains });
        Object.assign(pack.pack_meta, { map_width: map.width, map_height: map.height });
        importedCities = map.cities;
      } catch (error) {
        status.textContent = "地图导入失败。 " + error.message;
        return;
      }
      raw = null;
      input.value = "";
      apply.disabled = true;
      window.markPackDirty?.();
      if (typeof window.refreshImportedWorldMap === "function") window.refreshImportedWorldMap(importedCities);
      else window.renderMap?.();
      status.textContent = "已导入到世界包草稿。";
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach, { once: true });
  else attach();
})();