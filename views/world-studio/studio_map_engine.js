// ---------- views/world-studio/studio_map_engine.js ----------
(function () {
  "use strict";

  // 大地图、城市沙盘与住所共用的画质、色板和光照配置。
  const QUALITY_LEVELS = {
    hd: { width: 1500, height: 938, maxDpr: 2, particles: true },
    smooth: { width: 720, height: 450, maxDpr: 1, particles: false }
  };
  const STUDIO_MAP_COLORS = {
    parchment: {
      deepWater: "#3b5d75", water: "#6b99a8", shallow: "#b7dad0", lowland: "#dfd0a6",
      forest: "#356f49", grass: "#c6b46d", wetland: "#7aa696", desert: "#dfba7c",
      hill: "#8d9c6c", rock: "#927256", snow: "#f7f1de", contour: "#494e43",
      river: "#4f92a6", coast: "#d1f1f3", paper: "#efe0b9", ink: "#3d3326"
    },
    bright_sand: {
      deepWater: "#174b8c", water: "#2a96cb", shallow: "#8dece3", lowland: "#d7e396",
      forest: "#278b59", grass: "#9ad062", wetland: "#57c4ad", desert: "#f3cf86",
      hill: "#7ab46f", rock: "#9e856d", snow: "#f5fbff", contour: "#2b526e",
      river: "#33b4e0", coast: "#c4fff9", paper: "#effbff", ink: "#214663"
    },
    tactical_dark: {
      deepWater: "#0d3257", water: "#1b6fa0", shallow: "#6ec4d8", lowland: "#b8ce8b",
      forest: "#21613b", grass: "#87b45c", wetland: "#46998a", desert: "#dec084",
      hill: "#7a9163", rock: "#877667", snow: "#f7fbff", contour: "#384c5c",
      river: "#2b94cc", coast: "#b7ecf7", paper: "#edf4f8", ink: "#1e3447"
    },
    cloud_sea: {
      deepWater: "#7c98cb", water: "#bdd3ee", shallow: "#f8fcff", rock: "#68627a",
      snow: "#ffffff", paper: "#e8f4ff", ink: "#33476d"
    },
    deep_space: {
      deepWater: "#05091e", water: "#3f2f75", shallow: "#3d7cb0", snow: "#e6f5ff",
      paper: "#070b22", ink: "#cbe0ff"
    }
  };
  const SEASON_COLORS = {
    spring: { forest: "#55a56f", grass: "#a3cc74", strength: 0.3 },
    summer: { forest: "#227b59", grass: "#87bd5f", strength: 0.15 },
    autumn: { forest: "#b96a45", grass: "#c5a368", strength: 0.65 },
    winter: { forest: "#2f7557", grass: "#c3a76e", strength: 0.24 },
    dry: { forest: "#829456", grass: "#c3a76e", strength: 0.52 },
    wet: { forest: "#3c9670", grass: "#89b76a", strength: 0.38 }
  };
  const LIGHT_STOPS = [
    { hour: 0, color: [28, 42, 106], opacity: 0.61, night: 1 },
    { hour: 4, color: [41, 57, 124], opacity: 0.52, night: 0.85 },
    { hour: 6, color: [245, 157, 151], opacity: 0.32, night: 0.15 },
    { hour: 9, color: [255, 242, 208], opacity: 0.03, night: 0 },
    { hour: 15, color: [255, 242, 208], opacity: 0.03, night: 0 },
    { hour: 18, color: [252, 119, 76], opacity: 0.34, night: 0.16 },
    { hour: 21, color: [31, 46, 109], opacity: 0.59, night: 0.98 },
    { hour: 24, color: [28, 42, 106], opacity: 0.61, night: 1 }
  ];
  const visual = { quality: "hd", theme: "auto", season: "auto", previewHour: null };
  let mapQuality = "hd";
  const LAMP_COLOR = "#ffcb88";

  const DEFAULT_TERRAIN_OPTIONS = {
    terrain_seed: "",
    terrain_style: "auto",
    terrain_landmass: 0.62,
    terrain_sea_level: 0.48,
    terrain_relief: 0.72,
    terrain_moisture: 0.58,
    backdrop_3d_mode: "continent_islands",
    backdrop_relief_gain: 1.0
  };

  const state = {
    canvas: null,
    buffer: null,
    bufferContext: null,
    lastSignature: "",
    terrain: null,
    edits: null,
    options: { ...DEFAULT_TERRAIN_OPTIONS },
    viewport: null
  };
  let terrainPainted = false;
  let lastRenderError = "";
  let lastProjection = "";
  let terrainDraft = null;
  let terrainDelay = 0;
  let terrainFrame = 0;
  let terrainBuild = null;

  function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function blend(from, to, value) { return smooth(clamp((value - from) / (to - from), 0, 1)); }

  function getVisualState() {
    const meta = window.pack?.pack_meta || {};
    const profile = window.LivingWorldLoaderWizard?.readMapProfile?.(window.pack);
    const explicitClimate = profile?.climate || meta.climate || meta.wizard_answers?.climate || meta.climate_rule;
    const climate = explicitClimate || String(meta.desc || "").match(/气候：([a-z_]+)/)?.[1];
    const stylesMod = window.LivingWorldMapStyles;
    let theme = "retro_fantasy_hand_drawn";
    if (stylesMod) {
      const requested = visual.theme === "auto"
        ? stylesMod.resolveAutomaticStyleId(window.pack)
        : stylesMod.normalizeStyleId(visual.theme);
      theme = requested === "auto" ? stylesMod.resolveAutomaticStyleId(window.pack) : requested;
    } else {
      const era = profile?.era || meta.era || meta.wizard_answers?.era || meta.world_style;
      const geography = profile?.geography || meta.geography || meta.wizard_answers?.geography || String(meta.desc || "").match(/地理：([a-z_]+)/)?.[1];
      let automaticTheme = "bright_sand";
      if (["ancient", "xianxia", "fantasy", "steam"].includes(era)) automaticTheme = "parchment";
      if (meta.terrain_style === "tactical_dark" || era === "wasteland") automaticTheme = "tactical_dark";
      if (geography === "sky_islands" || (!geography && era === "steam")) automaticTheme = "cloud_sea";
      if (geography === "deep_space" || (!geography && era === "scifi")) automaticTheme = "deep_space";
      theme = visual.theme === "auto" ? automaticTheme : visual.theme;
    }
    const clock = typeof window.currentOverviewClock === "function" ? window.currentOverviewClock() : null;
    const now = new Date();
    const month = Number(clock?.calendar_date?.slice(5, 7)) || now.getMonth() + 1;
    const time = /^([0-9]{1,2}):([0-9]{2})$/.exec(clock?.time_numeric || "");
    const liveHour = time && Number(time[1]) < 24 && Number(time[2]) < 60
      ? Number(time[1]) + Number(time[2]) / 60 : now.getHours() + now.getMinutes() / 60;
    const hour = visual.previewHour ?? liveHour;
    let season = month >= 3 && month <= 5 ? "spring" : month >= 6 && month <= 8 ? "summer" : month >= 9 && month <= 11 ? "autumn" : "winter";
    if (climate === "eternal_spring") season = "spring";
    if (["coastal_monsoon", "arid_desert", "desert"].includes(climate)) season = month >= 5 && month <= 9 ? "wet" : "dry";
    if (visual.season !== "auto") season = visual.season;
    let lightHour = hour % 24;
    if (visual.previewHour === null && ["polar", "polar_ice"].includes(climate)) {
      if (season === "winter") lightHour = 0;
      if (season === "summer") lightHour = 12;
    }
    const upper = LIGHT_STOPS.findIndex(stop => stop.hour > lightHour);
    const a = LIGHT_STOPS[upper - 1], b = LIGHT_STOPS[upper];
    const t = blend(a.hour, b.hour, lightHour);
    const palette = stylesMod
      ? { ...stylesMod.getStyleMeta(theme).palette }
      : { ...(STUDIO_MAP_COLORS[theme] || STUDIO_MAP_COLORS.parchment) };
    const isSpace = theme === "stellaris_stars" || theme === "deep_space";
    return {
      ...visual, theme, season, hour, climate,
      colors: palette, qualityOptions: { ...QUALITY_LEVELS[visual.quality] },
      light: { color: a.color.map((c, i) => Math.round(lerp(c, b.color[i], t))), opacity: lerp(a.opacity, b.opacity, t) * (isSpace ? 0.12 : 1), night: lerp(a.night, b.night, t), lampColor: LAMP_COLOR }
    };
  }

  function suggestCitySize(city, worldStyle) {
    const text = `${city?.name || ""} ${city?.desc || ""} ${city?.region || ""}`;
    if (city?.grid_size) return { cols: clamp(Number(city.grid_size.cols) || 18, 12, 28), rows: clamp(Number(city.grid_size.rows) || 12, 8, 18) };
    if (/村|营地|前哨|边境|聚落|小镇/u.test(text)) return { cols: 14, rows: 10 };
    if (/首府|帝都|巨型|大都会|主城|星际|空间站|母舰/u.test(text) || ["scifi", "wasteland"].includes(worldStyle)) return { cols: 24, rows: 16 };
    return { cols: 18, rows: 12 };
  }

  function hashText(value) {
    let result = 2166136261;
    const text = String(value || "");
    for (let index = 0; index < text.length; index += 1) {
      result ^= text.charCodeAt(index);
      result = Math.imul(result, 16777619) >>> 0;
    }
    return result >>> 0;
  }

  function randomSource(seed) {
    let value = hashText(seed) || 1;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function createFbmSampler(seed, octaves, minX, minY, maxX, maxY) {
    const layers = [];
    let amplitude = 0.5, frequency = 1, weight = 0;
    for (let octave = 0; octave < octaves; octave += 1) {
      // 每层格点只计算一次，保留原有哈希输入和双精度插值顺序。
      const left = Math.floor(minX * frequency), top = Math.floor(minY * frequency);
      const width = Math.floor(maxX * frequency) - left + 2;
      const height = Math.floor(maxY * frequency) - top + 2;
      const samples = new Float64Array(width * height);
      for (let row = 0; row < height; row += 1) {
        for (let col = 0; col < width; col += 1) {
          let value = hashText(`${seed}:${octave}:${left + col}:${top + row}`) || 1;
          value = Math.imul(value ^ (value >>> 16), 2246822519) >>> 0;
          value = Math.imul(value ^ (value >>> 13), 3266489917) >>> 0;
          samples[row * width + col] = ((value ^ (value >>> 16)) >>> 0) / 4294967296;
        }
      }
      layers.push({ left, top, width, samples, amplitude, frequency });
      weight += amplitude;
      amplitude *= 0.5;
      frequency *= 2;
    }
    return (x, y) => {
      let total = 0;
      for (const layer of layers) {
        const px = x * layer.frequency, py = y * layer.frequency;
        const ix = Math.floor(px), iy = Math.floor(py);
        const fx = smooth(px - ix), fy = smooth(py - iy);
        const index = (iy - layer.top) * layer.width + ix - layer.left;
        const { samples, width } = layer;
        const upper = lerp(samples[index], samples[index + 1], fx);
        const lower = lerp(samples[index + width], samples[index + width + 1], fx);
        total += lerp(upper, lower, fy) * layer.amplitude;
      }
      return total / weight;
    };
  }

  function normalizeOptions(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const result = { ...DEFAULT_TERRAIN_OPTIONS };
    result.terrain_seed = String(input.terrain_seed ?? "").trim();
    const rawStyle = input.art_style_tpl || input.terrain_style || "auto";
    result.terrain_style = window.LivingWorldMapStyles
      ? window.LivingWorldMapStyles.normalizeStyleId(rawStyle)
      : (rawStyle === "tactical_dark" ? "tactical_dark" : "parchment");
    ["terrain_landmass", "terrain_sea_level", "terrain_relief", "terrain_moisture"].forEach((name) => {
      const value = Number(input[name]);
      result[name] = Number.isFinite(value) ? clamp(value, 0, 1) : DEFAULT_TERRAIN_OPTIONS[name];
    });
    result.backdrop_3d_mode = normalizeBackdropMode(input.backdrop_3d_mode);
    const bGain = Number(input.backdrop_relief_gain);
    result.backdrop_relief_gain = Number.isFinite(bGain) ? clamp(bGain, 0, 2.5) : 1.0;
    return result;
  }

  function ensureSeed(options, meta = window.pack?.pack_meta || {}) {
    if (options.terrain_seed) return options.terrain_seed;
    return `${meta.name || "world"}:${meta.map_width || 2400}:${meta.map_height || 1500}`;
  }

  function getTerrainSeed(pack = window.pack) {
    const meta = pack?.pack_meta || {};
    return ensureSeed(normalizeOptions(meta), meta);
  }

  function makeDimensions() {
    if (typeof window.getActiveMapWorldSize === "function") return window.getActiveMapWorldSize();
    return { w: 2400, h: 1500 };
  }

  function gridIndex(x, y, columns) { return y * columns + x; }

  function buildTerrainForPack(pack, dims = window.getMapWorldSize?.(pack?.pack_meta) || { w: 2400, h: 1500 }, { protectCities = false } = {}) {
    const meta = pack?.pack_meta || {};
    const options = normalizeOptions(meta);
    options.terrain_seed = getTerrainSeed(pack);
    options.geography = readTerrainGeography(pack);
    return buildTerrain(options, dims, readTerrainEdits(pack, dims, protectCities));
  }

  function readTerrainGeography(pack) {
    const meta = pack?.pack_meta || {};
    return window.LivingWorldLoaderWizard?.readMapProfile?.(pack)?.geography || meta.geography || meta.wizard_answers?.geography
      || String(meta.desc || "").match(/地理：([a-z_]+)/)?.[1] || "";
  }

  const TERRAIN_NOTE_MARKER = "[LW 地貌 v1] ";
  const BRUSH_KINDS = new Set(["mountain", "ocean", "forest", "desert", "snowfield", "river"]);

  function readTerrainEdits(pack, dims, protectCities) {
    const config = pack?.world_config;
    const terrainList = Array.isArray(config?.world_terrains) ? config.world_terrains : [];
    const brushes = [];
    for (const terrain of terrainList) {
      if (terrain?.shape !== "polyline" || !Array.isArray(terrain.points) || terrain.points.length < 2) continue;
      let kind = terrain.kind;
      let brush = terrain.brush === true;
      let sampled = terrain.sampled === true;
      if (typeof terrain.note === "string" && terrain.note.startsWith(TERRAIN_NOTE_MARKER)) {
        try {
          const info = JSON.parse(terrain.note.slice(TERRAIN_NOTE_MARKER.length));
          kind = info?.kind || kind;
          brush = info?.brush === true;
          sampled ||= info?.sampled === true;
        } catch (_) { continue; }
      }
      if ((!brush || !BRUSH_KINDS.has(kind)) && !(protectCities && kind === "river")) continue;
      if (sampled && !brush) continue;
      if (!terrain.points.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) continue;
      brushes.push({ id: terrain.id, kind, brush, width: clamp(Number(terrain.width) || 18, 4, 160),
        points: terrain.points.map(([x, y]) => [clamp(x, 0, dims.w), clamp(y, 0, dims.h)]) });
    }
    const cities = Array.isArray(config?.cities) ? config.cities : [];
    const anchors = protectCities ? cities.map(city => city?.pos).filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.y)
      && p.x >= 0 && p.x <= dims.w && p.y >= 0 && p.y <= dims.h).map(p => [p.x, p.y]) : [];
    return { brushes, anchors };
  }

  function blendTerrainEdits(terrain, { brushes, anchors }) {
    const { columns, rows, dims, values, humidity, snow, seaLevel } = terrain;
    const cellW = dims.w / (columns - 1), cellH = dims.h / (rows - 1);
    const coverage = new Float32Array(values.length);
    const stamp = (from, to, radius, apply) => {
      const [x, y] = from;
      const dx = to[0] - x, dy = to[1] - y;
      const lengthSquared = dx * dx + dy * dy;
      const left = Math.max(0, Math.floor((Math.min(x, to[0]) - radius) / cellW));
      const right = Math.min(columns - 1, Math.ceil((Math.max(x, to[0]) + radius) / cellW));
      const top = Math.max(0, Math.floor((Math.min(y, to[1]) - radius) / cellH));
      const bottom = Math.min(rows - 1, Math.ceil((Math.max(y, to[1]) + radius) / cellH));
      for (let row = top; row <= bottom; row += 1) {
        for (let col = left; col <= right; col += 1) {
          const px = col * cellW - x, py = row * cellH - y;
          const fraction = lengthSquared ? clamp((px * dx + py * dy) / lengthSquared, 0, 1) : 0;
          const distance = Math.hypot(px - dx * fraction, py - dy * fraction);
          if (distance < radius) apply(gridIndex(col, row, columns), 1 - blend(radius * 0.18, radius, distance));
        }
      }
    };

    // 先为海上的旧城补陆，再应用显式笔迹，允许手工覆盖自动适配。
    for (const point of anchors) {
      const col = Math.round(point[0] / cellW), row = Math.round(point[1] / cellH);
      if (values[gridIndex(col, row, columns)] >= seaLevel + 0.025) continue;
      stamp(point, point, Math.max(72, cellW * 4, cellH * 4), (i, weight) => {
        values[i] = lerp(values[i], Math.max(values[i], seaLevel + 0.055), weight);
      });
    }
    for (const { id, kind, brush, points, width } of brushes) {
      if (!brush) {
        if (terrain.airspace) terrain.extraRivers.push({ points: points.map(([x, y]) => [x / dims.w, y / dims.h]), width, manual: true });
        continue;
      }
      const radius = Math.max(width * (kind === "river" ? 0.32 : 0.7), Math.max(cellW, cellH) * 1.35);
      coverage.fill(0);
      for (let index = 1; index < points.length; index += 1) {
        stamp(points[index - 1], points[index], radius, (i, weight) => { coverage[i] = Math.max(coverage[i], weight); });
      }
      for (let i = 0; i < values.length; i += 1) {
        const weight = coverage[i];
        if (!weight) continue;
        if (kind === "mountain") values[i] = lerp(values[i], Math.max(values[i], 0.84), weight);
        if (kind === "ocean") values[i] = lerp(values[i], Math.min(values[i], seaLevel - 0.14), weight);
        if (kind === "river" && values[i] > seaLevel + 0.004) values[i] = Math.max(seaLevel + 0.004, values[i] - weight * 0.085);
        if (kind === "forest") humidity[i] = lerp(humidity[i], 0.86, weight);
        if (kind === "desert") humidity[i] = lerp(humidity[i], 0.12, weight);
        if (kind === "snowfield") snow[i] = Math.max(snow[i], weight);
      }
      terrain.appliedBrushIds.add(id);
      if (kind === "river") terrain.brushRivers.push({ points: points.map(([x, y]) => [x / dims.w, y / dims.h]), width, manual: true });
    }
  }

  function buildTerrain(options, dims, edits, preview = false) {
    const stages = buildTerrainStages(options, dims, edits, preview);
    let stage = stages.next();
    while (!stage.done) stage = stages.next();
    return stage.value;
  }

  function* buildTerrainStages(options, dims, edits, preview) {
    // 高度场与离屏画布独立采样，避免按高清画布的像素数重复计算域扭曲。
    const longest = Math.max(dims.w, dims.h);
    const resolution = preview ? 176 : 448;
    const columns = Math.max(48, Math.round(dims.w * resolution / longest));
    const rows = Math.max(48, Math.round(dims.h * resolution / longest));
    const seed = options.terrain_seed;
    const { geography } = options;
    const random = randomSource(`${seed}:features`);
    const shapeRandom = randomSource(`${seed}:shape`);
    const basinCenter = [0.45 + shapeRandom() * 0.1, 0.42 + shapeRandom() * 0.13];
    const islands = geography === "coastal_archipelago" ? Array.from({ length: 7 }, (_, i) => {
      const angle = i * Math.PI * 2 / 7 + (shapeRandom() - 0.5) * 0.25;
      const orbit = 0.19 + shapeRandom() * 0.1;
      return {
        x: 0.5 + Math.cos(angle) * orbit, y: 0.5 + Math.sin(angle) * orbit * 1.16,
        rx: 0.09 + shapeRandom() * 0.043, ry: 0.11 + shapeRandom() * 0.045
      };
    }) : [];
    const seaLevel = clamp(options.terrain_sea_level + (0.62 - options.terrain_landmass) * 0.28, 0.28, 0.68);
    const values = new Float32Array(columns * rows);
    const humidity = new Float32Array(columns * rows);
    const coastDistance = new Float32Array(columns * rows);
    const ranges = [];
    const rangeCount = 3 + Math.floor(random() * 4);
    for (let index = 0; index < rangeCount; index += 1) {
      const horizontal = random() > 0.42;
      const offset = 0.18 + 0.64 * random();
      const phase = random() * Math.PI * 2;
      const start = 0.05 + random() * 0.28, end = start + 0.32 + random() * 0.28;
      const points = Array.from({ length: 24 }, (_, step) => {
        const along = lerp(start, end, step / 23);
        const across = offset + Math.sin(along * 8 + phase) * 0.088;
        return horizontal ? [along * (columns - 1), across * (rows - 1)] : [across * (columns - 1), along * (rows - 1)];
      });
      ranges.push({ horizontal, offset, phase, start, end, points });
    }

    const sampleContinent = createFbmSampler(`${seed}:continent`, 5, -0.5, -0.5, 3.0, 3.0);
    const sampleRidge = createFbmSampler(`${seed}:ridge`, 4, -0.8, -0.8, 4.2, 4.2);
    const sampleDetail = createFbmSampler(`${seed}:detail`, 4, -1.5, -1.5, 10.5, 10.5);
    const sampleWind = createFbmSampler(`${seed}:wind`, 4, 9, -4, 9 + 2.6, 2.6 - 4);
    const sampleWarpX = createFbmSampler(`${seed}:warp-x`, 3, -0.4, -0.4, 2.8, 2.8);
    const sampleWarpY = createFbmSampler(`${seed}:warp-y`, 3, -0.4, -0.4, 2.8, 2.8);
    const sampleWarp2X = createFbmSampler(`${seed}:warp2-x`, 3, -0.6, -0.6, 4.8, 4.8);
    const sampleWarp2Y = createFbmSampler(`${seed}:warp2-y`, 3, -0.6, -0.6, 4.8, 4.8);
    for (let y = 0; y < rows; y += 1) {
      if (y % 8 === 0) yield;
      for (let x = 0; x < columns; x += 1) {
        const nx = x / Math.max(1, columns - 1), ny = y / Math.max(1, rows - 1);
        // 双重域扭曲（Dual Domain Warping）消除网格感与机械直线
        const qx = nx + (sampleWarpX(nx * 2.2, ny * 2.2) - 0.5) * 0.14;
        const qy = ny + (sampleWarpY(nx * 2.2, ny * 2.2) - 0.5) * 0.14;
        const warpedX = preview ? qx : qx + (sampleWarp2X(qx * 3.6, qy * 3.6) - 0.5) * 0.065;
        const warpedY = preview ? qy : qy + (sampleWarp2Y(qx * 3.6, qy * 3.6) - 0.5) * 0.065;
        const continent = sampleContinent(warpedX * 2.2, warpedY * 2.2);
        const ridge = 1 - Math.abs(sampleRidge(warpedX * 3, warpedY * 3) * 2 - 1);
        const detail = sampleDetail(warpedX * 8, warpedY * 8);
        const interior = blend(0, 0.36, Math.min(nx, 1 - nx, ny, 1 - ny));
        let uplift = 0;
        for (const range of ranges) {
          const along = range.horizontal ? warpedX : warpedY;
          const across = range.horizontal ? warpedY : warpedX;
          const distance = Math.abs(across - range.offset - Math.sin(along * 8 + range.phase) * 0.088);
          const envelope = blend(range.start, range.start + 0.08, along) * (1 - blend(range.end - 0.08, range.end, along));
          uplift = Math.max(uplift, (1 - blend(0, 0.085, distance)) * envelope);
        }
        const relief = uplift * (0.19 + ridge * 0.35) * options.terrain_relief;
        const landBias = (options.terrain_landmass - 0.5) * 0.22;
        let height = 0.31 + (continent - 0.5) * 0.75 + interior * 0.24 + (detail - 0.5) * 0.23 + relief + landBias;
        let basinFloor = 0;
        if (geography === "continental") {
          const mainland = blend(0.02, 0.26, Math.min(nx, 1 - nx, ny, 1 - ny));
          height += mainland * 0.13 - (1 - mainland) * 0.055;
        } else if (geography === "coastal_archipelago") {
          let shelf = 0;
          const warpX = nx + (continent - 0.5) * 0.16;
          const warpY = ny + (detail - 0.5) * 0.13;
          for (const island of islands) {
            const distance = Math.hypot((warpX - island.x) / island.rx, (warpY - island.y) / island.ry);
            shelf = Math.max(shelf, 1 - blend(0.16, 1.23, distance));
          }
          height = 0.29 + shelf * 0.34 + (continent - 0.5) * 0.26 + (detail - 0.5) * 0.19 + relief * shelf * 0.65 + landBias;
        } else if (geography === "metro_basin") {
          const distance = Math.hypot((nx - basinCenter[0]) / 0.44, (ny - basinCenter[1]) / 0.40);
          const foothills = blend(0.35, 0.88, distance) * (1 - blend(0.9, 1.4, distance));
          basinFloor = 1 - blend(0.25, 0.76, distance);
          height = lerp(height, 0.54 + (detail - 0.5) * 0.09 + landBias, basinFloor)
            + foothills * (0.10 + 0.10 * ridge) * options.terrain_relief;
        }
        const elevation = clamp(height, 0, 1);
        const wind = sampleWind(nx * 2.3 + 9, ny * 2.3 - 4);
        const rawHumidity = clamp(0.5 + (options.terrain_moisture - 0.5) * 0.7 + (wind - 0.5) * 1.42
          + (0.52 - elevation) * 0.3 + basinFloor * 0.15, 0, 1);
        const index = gridIndex(x, y, columns);
        values[index] = elevation;
        humidity[index] = rawHumidity;
      }
    }

    const terrain = {
      columns, rows, dims, seed, geography, seaLevel, values, humidity, coastDistance, options, preview,
      riverLines: [], lakes: [], ranges: ranges.map(range => range.points), snow: new Float32Array(values.length),
      appliedBrushIds: new Set(), brushRivers: [], extraRivers: [], airspace: Boolean(options.airspace)
    };
    blendTerrainEdits(terrain, edits);
    if (options.airspace) terrain.skyView = window.LivingWorldTerrain?.shapeSkyLand(terrain, edits.anchors, options);
    if (preview) return terrain;

    // 先求每行的最近水格，再合并上下五行，得到同一邻域内的精确欧氏距离。
    const sideways = new Uint8Array(values.length);
    for (let y = 0; y < rows; y += 1) {
      let distance = 6;
      const start = y * columns;
      for (let x = 0; x < columns; x += 1) {
        const i = start + x;
        distance = values[i] < seaLevel ? 0 : Math.min(6, distance + 1);
        sideways[i] = distance;
      }
      distance = 6;
      for (let x = columns - 1; x >= 0; x -= 1) {
        const i = start + x;
        distance = values[i] < seaLevel ? 0 : Math.min(6, distance + 1);
        sideways[i] = Math.min(sideways[i], distance);
      }
    }
    const distances = Array.from({ length: 51 }, (_, i) => Math.sqrt(i));
    for (let y = 0; y < rows; y += 1) {
      if (y % 16 === 0) yield;
      for (let x = 0; x < columns; x += 1) {
        const i = gridIndex(x, y, columns);
        if (!sideways[i]) continue;
        let nearest = 51;
        for (let row = Math.max(0, y - 5); row <= Math.min(rows - 1, y + 5); row += 1) {
          const dx = sideways[row * columns + x], dy = y - row;
          if (dx <= 5) nearest = Math.min(nearest, dx * dx + dy * dy);
        }
        coastDistance[i] = distances[nearest] ?? 99;
      }
    }

    const riverCount = clamp(Math.round((dims.w * dims.h) / 720000 + options.terrain_moisture * 4), 4, 9);
    yield;
    yield* buildDrainage(terrain, riverCount, random);
    return terrain;
  }

  function* buildDrainage(terrain, riverCount, random) {
    const { columns, rows, values, humidity, seaLevel, coastDistance } = terrain;
    const totalCells = columns * rows;
    const outlet = new Uint8Array(totalCells);

    // 1) 在高湿、远离海岸的内陆低洼盆地选址积水成湖，保证湖体和中心点严格落在陆上
    const lakeSites = [];
    const lakeLimit = clamp(Math.round(riverCount * 0.55), 2, 4);
    const minLakeDist = Math.max(24, Math.round(columns * 0.12));
    const minCoastCell = Math.max(5.2, columns * 0.015);
    for (let site = 0; site < lakeLimit; site += 1) {
      yield;
      let best = null;
      for (let y = 8; y < rows - 8; y += 3) {
        for (let x = 8; x < columns - 8; x += 3) {
          const i = gridIndex(x, y, columns);
          if (values[i] <= seaLevel + 0.045 || coastDistance[i] < minCoastCell) continue;
          if (lakeSites.some(p => Math.hypot(p.x - x, p.y - y) < minLakeDist)) continue;
          // 检测周围 4 格是否均为陆地且形成盆地落差
          const rim = (values[i - 4] + values[i + 4] + values[i - columns * 4] + values[i + columns * 4]) / 4;
          if (rim <= values[i]) continue;
          const score = (rim - values[i]) * 5.2 + humidity[i] * 0.35 - (values[i] - seaLevel) * 0.7;
          if (!best || score > best.score) best = { x, y, score };
        }
      }
      if (!best) break;
      lakeSites.push(best);
      const { x, y } = best;
      const stretch = 0.78 + random() * 0.28;
      const baseRx = clamp(columns * 0.012 + random() * 2.5, 3.2, 8.5);
      const points = Array.from({ length: 24 }, (_, idx) => {
        const angle = (idx * Math.PI * 2) / 24;
        const lobe = 0.8 + 0.35 * Math.sin(angle * 3 + idx * 0.6) + random() * 0.16;
        const px = clamp(x + Math.cos(angle) * baseRx * lobe, 2, columns - 3);
        const py = clamp(y + Math.sin(angle) * baseRx * stretch * lobe, 2, rows - 3);
        // 防止湖岸顶点越过海岸线落到海里
        const cellIdx = gridIndex(Math.round(px), Math.round(py), columns);
        if (values[cellIdx] < seaLevel + 0.012) {
          return [(x + (px - x) * 0.45) / (columns - 1), (y + (py - y) * 0.45) / (rows - 1)];
        }
        return [px / (columns - 1), py / (rows - 1)];
      });
      const center = [x / (columns - 1), y / (rows - 1)];
      terrain.lakes.push({ points, center });
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const lx = x + dx, ly = y + dy;
          if (lx >= 0 && ly >= 0 && lx < columns && ly < rows) outlet[gridIndex(lx, ly, columns)] = 1;
        }
      }
    }

    // 2) Priority-Flood 优先级淹没回溯：填平洼地微梯度并建立向低处溢流的流向网，彻底防止半路断头河
    const level = new Float64Array(totalCells).fill(Infinity);
    const downstream = new Int32Array(totalCells).fill(-1);
    const distance = new Uint32Array(totalCells);
    const heap = [];
    const enqueue = (i) => {
      let slot = heap.length;
      heap.push(i);
      while (slot > 0) {
        const parent = (slot - 1) >> 1;
        if (level[heap[parent]] <= level[i]) break;
        heap[slot] = heap[parent];
        slot = parent;
      }
      heap[slot] = i;
    };
    const popHeap = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        let slot = 0;
        while (slot * 2 + 1 < heap.length) {
          let child = slot * 2 + 1;
          if (child + 1 < heap.length && level[heap[child + 1]] < level[heap[child]]) child += 1;
          if (level[last] <= level[heap[child]]) break;
          heap[slot] = heap[child];
          slot = child;
        }
        heap[slot] = last;
      }
      return top;
    };

    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        const i = gridIndex(x, y, columns);
        const onEdge = x === 0 || y === 0 || x === columns - 1 || y === rows - 1;
        if (values[i] < seaLevel || outlet[i] || onEdge) {
          level[i] = outlet[i] ? values[i] : Math.min(values[i], seaLevel);
          enqueue(i);
        }
      }
    }
    const order = [];
    while (heap.length) {
      if (order.length % 2048 === 0) yield;
      const current = popHeap();
      order.push(current);
      const cx = current % columns, cy = Math.floor(current / columns);
      for (let y = Math.max(0, cy - 1); y <= Math.min(rows - 1, cy + 1); y += 1) {
        for (let x = Math.max(0, cx - 1); x <= Math.min(columns - 1, cx + 1); x += 1) {
          const i = gridIndex(x, y, columns);
          if (level[i] !== Infinity) continue;
          // 微小斜率偏置保证在被填平的平坦洼地内部依然沿最短路径寻低点溢流
          const stepEps = (x !== cx && y !== cy ? 1.414 : 1) * 0.000012;
          level[i] = Math.max(values[i], level[current] + stepEps);
          downstream[i] = current;
          distance[i] = distance[current] + 1;
          enqueue(i);
        }
      }
    }

    // 3) 拓扑逆序计算上游汇流量（Flow Accumulation）
    const flowAccum = new Float32Array(totalCells);
    for (let i = 0; i < totalCells; i += 1) {
      flowAccum[i] = values[i] >= seaLevel ? (0.35 + humidity[i] * 0.9) : 0;
    }
    for (let k = order.length - 1; k >= 0; k -= 1) {
      const cell = order[k];
      const next = downstream[cell];
      if (next >= 0 && values[next] >= seaLevel) {
        flowAccum[next] += flowAccum[cell];
      }
    }

    // 4) 选取高海拔高湿源头提取主干河与支流，附带每段汇流量权重以实现上游细->下游渐粗
    const sources = [];
    for (let i = 0; i < totalCells; i += 1) {
      if (distance[i] < Math.max(6, Math.round(columns * 0.025))) continue;
      if (values[i] < seaLevel + 0.08) continue;
      sources.push({
        i,
        score: Math.min(distance[i], 90) * 0.015 + values[i] * 1.45 + humidity[i] * 0.28 + random() * 0.08
      });
    }
    sources.sort((a, b) => b.score - a.score);
    yield;
    const occupied = new Uint8Array(totalCells);
    const mainSources = [];
    let tributaryCount = 0;
    const minSourceSep = Math.max(10, Math.round(columns * 0.045));
    const minMainLen = Math.max(10, Math.round(columns * 0.04));
    const maxFlowRef = Math.max(40, columns * 1.6);
    const acceptSpacing = window.LivingWorldTerrain?.riverSpacing(columns, rows);
    const channelPoints = new Map();

    for (const minLen of [minMainLen, Math.max(6, Math.round(minMainLen * 0.72)), 4]) {
      const tributary = minLen !== minMainLen;
      for (const { i } of sources) {
        if (tributary ? tributaryCount >= mainSources.length * 1.4 : mainSources.length >= riverCount) break;
        if (occupied[i]) continue;
        if (!tributary && mainSources.some(s => Math.hypot((i % columns) - (s % columns), Math.floor(i / columns) - Math.floor(s / columns)) < minSourceSep)) {
          continue;
        }
        const path = [i];
        let cursor = i;
        let guard = 0;
        while (downstream[cursor] !== -1 && guard < totalCells) {
          guard += 1;
          cursor = downstream[cursor];
          path.push(cursor);
          if (occupied[cursor] || values[cursor] < seaLevel || outlet[cursor]) break;
        }
        if (path.length < minLen || Boolean(occupied[cursor]) !== tributary || (acceptSpacing && !acceptSpacing(path))) continue;
        for (const cell of path.slice(0, -1)) occupied[cell] = 1;
        if (!tributary) mainSources.push(i);

        // 保留汇流节点，避免下采样后支流末端落在主河道之外。
        const points = path.map((cell, idx) => {
          if (channelPoints.has(cell)) return channelPoints.get(cell);
          const prev = path[idx - 1] ?? cell, next = path[idx + 1] ?? cell;
          const x = cell % columns, y = Math.floor(cell / columns);
          const point = idx > 0 && idx < path.length - 2
            ? [(x * 0.6 + (prev % columns + next % columns) * 0.2) / (columns - 1),
              (y * 0.6 + (Math.floor(prev / columns) + Math.floor(next / columns)) * 0.2) / (rows - 1)]
            : [x / (columns - 1), y / (rows - 1)];
          channelPoints.set(cell, point);
          return point;
        });
        const flows = path.map((cell, idx) => {
          const accRatio = Math.sqrt(flowAccum[cell] / maxFlowRef);
          const posRatio = idx / Math.max(1, path.length - 1);
          return clamp(accRatio * 0.75 + posRatio * 0.45, 0.08, 2.2);
        });
        terrain.riverLines.push({
          points,
          flows,
          width: tributary ? 1.15 : 1.75 + random() * 0.85,
          tributary
        });
        if (tributary) tributaryCount += 1;
      }
    }
  }

  function drawTerrain(view) {
    const { buffer, bufferContext: context, terrain } = state;
    const { width, height } = buffer;
    if (window.LivingWorldMapStyles?.renderTerrainBuffer) {
      window.LivingWorldMapStyles.renderTerrainBuffer(context, terrain, width, height, view, {
        randomSource,
        clamp,
        lerp,
        blend
      });
      return;
    }
    context.fillStyle = view.colors.deepWater;
    context.fillRect(0, 0, width, height);
  }

  let residenceTerrainSurface = null;
  function getResidenceTerrainSurface() {
    const terrain = state.lastSignature && state.terrain;
    if (!terrain || !window.LivingWorldMapStyles?.renderTerrainBuffer) return state.buffer;
    if (residenceTerrainSurface?.revision === state.lastSignature) return residenceTerrainSurface.canvas;
    const canvas = document.createElement("canvas");
    const scale = 2560 / Math.max(terrain.dims.w, terrain.dims.h);
    canvas.width = Math.max(1, Math.round(terrain.dims.w * scale));
    canvas.height = Math.max(1, Math.round(terrain.dims.h * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) return state.buffer;
    const view = { ...getVisualState(), qualityOptions: QUALITY_LEVELS.hd };
    window.LivingWorldMapStyles.renderTerrainBuffer(context, terrain, canvas.width, canvas.height, view,
      { randomSource, clamp, lerp, blend });
    residenceTerrainSurface = { revision: state.lastSignature, canvas };
    return canvas;
  }

  function inspectTerrainAt(wx, wy) {
    if (activeBackdropRef()) {
      const field = getBackdrop()?.field;
      if (!field || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
      const dims = makeDimensions();
      if (wx < 0 || wy < 0 || wx > dims.w || wy > dims.h) return null;
      const x = Math.min(field.columns - 1, Math.floor(wx / dims.w * field.columns));
      const y = Math.min(field.rows - 1, Math.floor(wy / dims.h * field.rows));
      const i = y * field.columns + x;
      return { kind: field.waterMask[i] && !field.ocean[i] ? "lake" : ["ocean", "ocean", "grassland", "forest", "desert", "mountain", "snowfield"][field.semanticGrid[i]],
        isWater: Boolean(field.waterMask[i]), elevation: field.values[i] };
    }
    const terrain = state.terrain;
    if (!terrain || !Number.isFinite(wx) || !Number.isFinite(wy)) return null;
    const view = getVisualState();
    const sky = view.theme === "cloud_sky_islands" || view.theme === "cloud_sea";
    const { columns, rows, dims, humidity, snow, seaLevel, coastDistance } = terrain;
    const values = (sky && terrain.skyView?.values) || terrain.values;
    const fx = clamp(wx / Math.max(1, dims.w), 0, 1);
    const fy = clamp(wy / Math.max(1, dims.h), 0, 1);
    const gx = fx * (columns - 1);
    const gy = fy * (rows - 1);
    const col = clamp(Math.round(gx), 0, columns - 1);
    const row = clamp(Math.round(gy), 0, rows - 1);
    const idx = gridIndex(col, row, columns);
    let elevation = values[idx];
    if (sky && terrain.skyView) {
      const left = Math.min(columns - 2, Math.floor(gx)), top = Math.min(rows - 2, Math.floor(gy));
      const i = gridIndex(left, top, columns);
      elevation = lerp(lerp(values[i], values[i + 1], gx - left),
        lerp(values[i + columns], values[i + columns + 1], gx - left), gy - top);
    }
    const moisture = humidity[idx];
    const snowVal = snow ? snow[idx] : 0;
    const coastDist = coastDistance ? coastDistance[idx] : 0;
    const snowLine = (view.season === "winter" ? 0.75 : 0.86) + fy * 0.1;

    let kind = "grassland";
    if (view.theme === "stellaris_stars") {
      kind = "deep_space";
    } else if (elevation < seaLevel) {
      kind = sky ? "cloud_sea" : "ocean";
    } else if (snowVal > 0.45 || elevation >= snowLine) {
      kind = "snowfield";
    } else if (elevation >= 0.65) {
      kind = "mountain";
    } else if (elevation >= 0.56) {
      kind = "hill";
    } else if (moisture < 0.34) {
      kind = "desert";
    } else if (moisture > 0.68 && elevation < seaLevel + 0.08) {
      kind = "wetland";
    } else if (moisture > 0.55) {
      kind = "forest";
    }
    return { kind, elevation, moisture, coastDist, isWater: elevation < seaLevel };
  }

  function syncCanvasSize() {
    const svg = document.getElementById("mapSvg");
    if (!svg || !state.canvas || !svg.clientWidth || !svg.clientHeight) return false;
    const ratio = Math.min(QUALITY_LEVELS[visual.quality].maxDpr, Math.max(1, window.devicePixelRatio || 1));
    const width = Math.round(svg.clientWidth * ratio);
    const height = Math.round(svg.clientHeight * ratio);
    if (state.canvas.width !== width || state.canvas.height !== height) {
      state.canvas.width = width;
      state.canvas.height = height;
      lastProjection = "";
    }
    return true;
  }

  function normalizeBackdropMode(mode) {
    const name = String(mode || "").trim().toLowerCase();
    if (name === "continent" || name === "continent_ocean") return "continent_ocean";
    if (name === "planet" || name === "full_planet") return "full_planet";
    return "continent_islands";
  }

  const backdrops = new Map();
  const backdropFields = new Map();
  const worldMapVisible = () => !document.hidden && Boolean(document.getElementById("mapSvg")?.clientWidth);
  const residenceMapVisible = () => !document.hidden && window.pack?.pack_meta?.residence_outdoor === "map_live"
    && Boolean(document.getElementById("feSvg")?.clientWidth);

  let backdropPreview = false;
  let mountedBackdrop = "";
  let backdropTheme = "auto";
  function activeBackdropRef() {
    return window.studioImageRef?.("world_map_image_ref") || "";
  }

  function isBackdropVector() {
    return Boolean(activeBackdropRef() && (backdropPreview || window.pack?.pack_meta?.backdrop_terrain_layer === "vector"));
  }

  function getBackdrop(ref = activeBackdropRef()) {
    return backdrops.get(ref) || null;
  }

  function analyzeLoadedBackdrop(record) {
    if (record.status !== "ready" || record.analysisPending || backdropFields.has(record.url) || !worldMapVisible()) return;
    record.analysisPending = true;
    const analyze = () => {
      record.analysisPending = false;
      if (!worldMapVisible() || record.ref !== activeBackdropRef()) return;
      if (!backdropFields.has(record.url)) {
        let field = null;
        try { field = estimateBackdropTerrain(record.image); }
        catch (error) { console.warn("无法读取底图像素", error); }
        backdropFields.set(record.url, field);
      }
      window.renderMap?.();
      renderBackdropHeightPreview();
    };
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(analyze, { timeout: 500 });
    else setTimeout(analyze, 0);
  }

  function preloadBackdrop(ref = activeBackdropRef()) {
    if (!ref) return null;
    const cached = getBackdrop(ref);
    if (cached) {
      analyzeLoadedBackdrop(cached);
      return cached;
    }
    if (!worldMapVisible() && !residenceMapVisible()) return null;
    const record = {
      ref, status: "loading", image: null, url: "", analysisPending: false,
      get field() { return backdropFields.get(this.url) ?? null; }
    };
    backdrops.set(ref, record);
    if (backdrops.size > 6) backdrops.delete(backdrops.keys().next().value);
    const complete = status => {
      record.status = status;
      if (record.ref !== activeBackdropRef()) return;
      if (residenceMapVisible()) window.LivingWorldFloorEditor?.refreshPresence?.();
      if (!worldMapVisible()) return;
      if (status === "error") window.showToast?.("自定义地图加载失败，已切回默认地图。");
      window.renderMap?.();
      if (status === "ready") analyzeLoadedBackdrop(record);
    };
    Promise.resolve().then(() => window.studioImageSrc(ref)).then(url => {
      if (!url) { complete("error"); return; }
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onerror = () => complete("error");
      image.onload = () => {
        record.image = image;
        complete("ready");
      };
      record.url = url;
      image.src = url;
    }, () => complete("error"));
    return record;
  }

  function legacyBackdropTerrain(data, cols, rows) {
    const total = cols * rows;
    const values = new Float32Array(total);
    const waterMask = new Uint8Array(total);
    const landMask = new Uint8Array(total);
    const ocean = new Uint8Array(total);
    const semanticGrid = new Uint8Array(total);
    const distance = new Uint16Array(total).fill(65535);
    const colors = Array.from({ length: total }, (_, i) => Array.from(data.subarray(i * 4, i * 4 + 3)));
    const luminance = ([r, g, b]) => .299 * r + .587 * g + .114 * b;
    const light = colors.map(luminance);
    const edgeIndices = [];
    const bins = new Map();
    const isEdge = i => i % cols === 0 || i % cols === cols - 1 || i < cols || i >= total - cols;
    const isBlue = ([r, g, b]) => b > r + 10 && g > r + 3 && b > g - 12;
    let blueEdge = 0;
    for (let i = 0; i < total; i++) {
      if (!isEdge(i) || data[i * 4 + 3] < 32) continue;
      edgeIndices.push(i);
      if (isBlue(colors[i])) blueEdge++;
      const bin = colors[i].map(v => v >> 4).join(",");
      const group = bins.get(bin) || [];
      group.push(i);
      bins.set(bin, group);
    }
    const dominantEdge = [...bins.values()].reduce((best, group) => group.length > best.length ? group : best, []);
    const waterColor = colors[dominantEdge[0]] || [0, 0, 0];
    const edgeModel = dominantEdge.length >= Math.max(1, edgeIndices.length * .28);
    const blueModel = blueEdge >= Math.max(1, edgeIndices.length * .12);
    const neighbors = i => [
      i % cols ? i - 1 : -1, i % cols < cols - 1 ? i + 1 : -1,
      i >= cols ? i - cols : -1, i < total - cols ? i + cols : -1
    ];
    const seaCandidates = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const [r, g, b] = colors[i];
      const [wr, wg, wb] = waterColor;
      seaCandidates[i] = data[i * 4 + 3] < 32 || (blueModel ? isBlue(colors[i])
        : edgeModel && Math.hypot(r - wr, g - wg, b - wb) < 31) ? 1 : 0;
    }
    const flood = [];
    const seedWater = i => {
      if (i < 0 || !seaCandidates[i] || ocean[i]) return;
      ocean[i] = 1;
      flood.push(i);
    };
    for (let i = 0; i < total; i++) if (isEdge(i)) seedWater(i);
    for (let k = 0; k < flood.length; k++) neighbors(flood[k]).forEach(seedWater);
    const fromLand = [];
    for (let i = 0; i < total; i++) {
      waterMask[i] = blueModel ? seaCandidates[i] : ocean[i];
      landMask[i] = 1 - waterMask[i];
      if (!landMask[i]) continue;
      distance[i] = 0;
      fromLand.push(i);
    }
    for (let k = 0; k < fromLand.length; k++) {
      const i = fromLand[k];
      for (const next of neighbors(i)) {
        if (next < 0 || distance[next] !== 65535) continue;
        distance[next] = distance[i] + 1;
        fromLand.push(next);
      }
    }
    const water = [], land = [], near = [], low = [], middle = [], high = [];
    let grain = 0;
    for (let i = 0; i < total; i++) {
      if (waterMask[i]) {
        semanticGrid[i] = distance[i] <= 3 ? 1 : 0;
        if (data[i * 4 + 3] >= 32) {
          water.push(i);
          if (semanticGrid[i]) near.push(i);
          if (i % cols && waterMask[i - 1]) grain += Math.abs(light[i] - light[i - 1]);
        }
        continue;
      }
      land.push(i);
      const [r, g, b] = colors[i], lum = light[i];
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const contrast = Math.max(...neighbors(i).map(j => j < 0 || waterMask[j] ? 0 : Math.abs(lum - light[j])));
      const kind = lum > 208 && chroma < 52 ? 6 : g > r + 7 && g > b + 7 ? 3
        : r > b + 24 && lum > 143 ? 4 : contrast > 24 || (lum < 108 && chroma < 75) ? 5 : 2;
      semanticGrid[i] = kind;
      values[i] = [0, 0, .15, .24, .32, .61, .82][kind] * (.85 + .3 * (1 - lum / 255));
      (kind === 6 ? high : kind >= 4 ? middle : low).push(i);
    }
    const samples = water.length ? water : edgeIndices.length ? edgeIndices : land;
    const landSamples = land.length ? land : samples;
    const quantile = (indices, q, fallback) => {
      const sorted = (indices.length ? indices : fallback).slice().sort((a, b) => light[a] - light[b]);
      return colors[sorted[Math.round(q * (sorted.length - 1))]] || [0, 0, 0];
    };
    const palette = [
      quantile(samples, .18, landSamples), quantile(samples, .50, landSamples),
      quantile(near, .72, samples), quantile(low, .48, landSamples),
      quantile(middle, .50, landSamples), quantile(high, .88, landSamples)
    ];
    return { columns: cols, rows, values, waterMask, landMask, ocean, semanticGrid, coastDistance: distance,
      palette, grain: clamp(grain / Math.max(1, water.length), 1, 22), edgeSeaColor: palette[1] };
  }

  function analyzeBackdropPixels(data, columns, rows) {
    const count = columns * rows;
    const colors = Array.from({ length: count }, (_, i) => Array.from(data.subarray(4 * i, 4 * i + 3)));
    const light = colors.map(([r, g, b]) => .299 * r + .587 * g + .114 * b);
    const transparent = i => data[4 * i + 3] < 32;
    const border = i => i < columns || i >= count - columns || i % columns === 0 || i % columns === columns - 1;
    const adjacent = i => [
      i % columns ? i - 1 : -1, i % columns < columns - 1 ? i + 1 : -1,
      i >= columns ? i - columns : -1, i < count - columns ? i + columns : -1
    ];
    const blue = ([r, g, b]) => b > r + 10 && (g > r + 3 || b > g + 14) && b > g - 12;
    const edge = [], bins = new Map();
    let blueCount = 0;
    colors.forEach((color, i) => {
      if (!border(i) || transparent(i)) return;
      edge.push(i);
      if (blue(color)) blueCount++;
      const bucket = color.map(channel => channel >> 4).join(",");
      const group = bins.get(bucket) || [];
      group.push(i);
      bins.set(bucket, group);
    });
    const dominant = Array.from(bins.values()).sort((a, b) => b.length - a.length)[0] || [];
    const base = colors[dominant[0]] || [0, 0, 0];
    const blueWater = blueCount >= Math.max(1, edge.length * .12);
    const edgeWater = dominant.length >= Math.max(1, edge.length * .28);
    const candidate = colors.map((color, i) => transparent(i) || (blueWater ? blue(color) : edgeWater
      && Math.hypot(color[0] - base[0], color[1] - base[1], color[2] - base[2]) < 31));
    const ocean = new Uint8Array(count), waterMask = new Uint8Array(count), landMask = new Uint8Array(count);
    const coastDistance = new Uint16Array(count).fill(65535);
    const waterQueue = [], landQueue = [];
    const flood = i => {
      if (i < 0 || !candidate[i] || ocean[i]) return;
      waterQueue.push(i);
      ocean[i] = 1;
    };
    for (let i = 0; i < count; i++) if (border(i)) flood(i);
    for (let head = 0; head < waterQueue.length; head++) adjacent(waterQueue[head]).forEach(flood);
    for (let i = 0; i < count; i++) {
      waterMask[i] = ocean[i] || transparent(i) || (blueWater && candidate[i]) ? 1 : 0;
      landMask[i] = 1 - waterMask[i];
      if (!landMask[i]) continue;
      coastDistance[i] = 0;
      landQueue.push(i);
    }
    for (let head = 0; head < landQueue.length; head++) {
      const i = landQueue[head];
      for (const next of adjacent(i)) {
        if (next < 0 || coastDistance[next] !== 65535) continue;
        coastDistance[next] = coastDistance[i] + 1;
        landQueue.push(next);
      }
    }
    const semanticGrid = new Uint8Array(count), values = new Float32Array(count);
    const water = [], shore = [], land = [], low = [], hill = [], high = [];
    let grain = 0;
    for (let i = 0; i < count; i++) {
      const lum = light[i], [r, g, b] = colors[i];
      if (waterMask[i]) {
        semanticGrid[i] = coastDistance[i] <= 3 ? 1 : 0;
        if (transparent(i)) continue;
        water.push(i);
        if (semanticGrid[i]) shore.push(i);
        if (i % columns && waterMask[i - 1] && !transparent(i - 1)) grain += Math.abs(lum - light[i - 1]);
        continue;
      }
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const contrast = Math.max(...adjacent(i).map(j => j < 0 || waterMask[j] ? 0 : Math.abs(lum - light[j])));
      const bright = lum > 208 && chroma < 52;
      let highlight = 2;
      if (bright) {
        const x = i % columns, y = Math.floor(i / columns);
        const polar = Math.abs((y + .5) / rows - .5) >= .36;
        let coastal = false, rocky = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (x + dx < 0 || x + dx >= columns || y + dy < 0 || y + dy >= rows) continue;
          const j = i + dy * columns + dx;
          if (waterMask[j]) coastal = true;
          else if (light[j] < 137 && Math.max(...colors[j]) - Math.min(...colors[j]) < 62) rocky++;
        }
        highlight = polar || (!coastal && rocky >= 8) ? 6 : coastal ? 4 : 2;
      }
      const kind = bright ? highlight : g > r + 7 && g > b + 7 ? 3
        : r > b + 24 && lum > 143 ? 4 : contrast > 24 || (lum < 108 && chroma < 75) ? 5 : 2;
      semanticGrid[i] = kind;
      values[i] = [0, 0, .15, .24, .32, .61, .82][kind] * (1.15 - .3 * lum / 255);
      land.push(i);
      (kind === 6 ? high : kind >= 4 ? hill : low).push(i);
    }
    const sea = water.length ? water : edge.length ? edge : land;
    const terrain = land.length ? land : sea;
    const pick = (indices, fallback, q) => {
      const sorted = (indices.length ? indices : fallback).slice().sort((a, b) => light[a] - light[b]);
      return colors[sorted[Math.round(q * (sorted.length - 1))]] || base;
    };
    const palette = [pick(sea, terrain, .18), pick(sea, terrain, .50), pick(shore, sea, .72),
      pick(low, terrain, .45), pick(hill, terrain, .62), pick(high, terrain, .88)];
    return { columns, rows, values, waterMask, landMask, ocean, semanticGrid, coastDistance, palette,
      grain: clamp(grain / Math.max(1, water.length), 1, 22), edgeSeaColor: palette[1] };
  }

  function estimateBackdropTerrain(image, cols = 192, rows = 120) {
    if (!image) return null;
    const w = image.naturalWidth || image.videoWidth || image.width || 0;
    const h = image.naturalHeight || image.videoHeight || image.height || 0;
    if (!w || !h) return null;
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(image, 0, 0, cols, rows);
    return analyzeBackdropPixels(ctx.getImageData(0, 0, cols, rows).data, cols, rows);
  }

  function backdropLoadingLayer(svg, dims, spatial, preserveContent = false) {
    const make = (tag, attrs) => {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      return el;
    };
    const layer = make("g", { role: "status", "aria-label": "正在加载自定义地图…" });
    const box = svg.viewBox.baseVal;
    const w = box.width || dims.w, h = box.height || dims.h, x = box.x || 0, y = box.y || 0;
    layer.append(make("rect", { x, y, width: w, height: h, fill: spatial ? "#101b27" : "#e4ebec" }));
    if (spatial) {
      const radius = Math.min(w, h) * .25;
      layer.append(make("circle", { cx: x + w / 2, cy: y + h * .43, r: radius * 1.04,
        fill: "#223948", stroke: "#587886", "stroke-width": radius * .018 }));
      layer.append(make("circle", { cx: x + w / 2, cy: y + h * .43, r: radius * .98, fill: "#18303f" }));
    }
    const label = make("text", { x: x + w / 2, y: y + h * (spatial ? .77 : .5), "text-anchor": "middle",
      "font-size": Math.min(w, h) * .035, fill: spatial ? "#d2e0e3" : "#364e59" });
    label.textContent = "正在加载自定义地图…";
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      label.animate?.([{ opacity: .6 }, { opacity: 1 }, { opacity: .6 }], { duration: 1600, iterations: Infinity });
    }
    layer.append(label);
    if (preserveContent) svg.append(layer);
    else svg.replaceChildren(layer);
  }

  function drawBackdropTerrain(svg, dims, field, mode) {
    if (!field || !["overlay", "vector"].includes(mode)) return;
    window.LivingWorldMapStyles?.renderBackdropVectors(svg, dims, field, getVisualState().theme, mode);
  }

  const seaPaths = new WeakMap();
  function backdropSeaPath(field, from, to, dims, wrap = false) {
    let paths = seaPaths.get(field);
    if (!paths) {
      paths = new Map();
      seaPaths.set(field, paths);
    }
    const id = [from.x, from.y, to.x, to.y, dims.w, dims.h, wrap].join("/");
    if (paths.has(id)) return paths.get(id);
    const points = findBackdropSeaPath(field, from, to, dims, wrap);
    paths.set(id, points);
    if (paths.size > 256) paths.delete(paths.keys().next().value);
    return points;
  }

  function findBackdropSeaPath(field, from, to, dims, wrap) {
    const { columns, rows, ocean, landMask } = field;
    const canSail = i => landMask ? landMask[i] === 0 : Boolean(ocean[i]);
    const total = columns * rows;
    const nearest = point => {
      const x = clamp(point.x / dims.w, 0, 1) * columns - .5;
      const y = clamp(point.y / dims.h, 0, 1) * rows - .5;
      let chosen = -1, best = Infinity;
      for (let i = 0; i < total; i++) {
        if (!canSail(i)) continue;
        const dx = Math.abs(i % columns - x), dy = Math.floor(i / columns) - y;
        const score = (wrap ? Math.min(dx, columns - dx) : dx) ** 2 + dy ** 2;
        if (score < best) { best = score; chosen = i; }
      }
      return chosen;
    };
    const start = nearest(from), goal = nearest(to);
    if (start < 0 || goal < 0) return [];
    const visited = new Int32Array(total).fill(-1);
    visited[start] = start;
    const queue = [start];
    for (let head = 0; head < queue.length && visited[goal] < 0; head++) {
      const at = queue[head], x = at % columns, y = Math.floor(at / columns);
      const neighbors = [
        x > 0 ? at - 1 : wrap ? at + columns - 1 : -1,
        x < columns - 1 ? at + 1 : wrap ? at - columns + 1 : -1,
        y > 0 ? at - columns : -1, y < rows - 1 ? at + columns : -1
      ];
      for (const next of neighbors) {
        if (next < 0 || !canSail(next) || visited[next] >= 0) continue;
        visited[next] = at;
        queue.push(next);
      }
    }
    if (visited[goal] < 0) return [];
    const points = [];
    for (let at = goal;; at = visited[at]) {
      points.push({ x: ((at % columns) + .5) / columns * dims.w,
        y: (Math.floor(at / columns) + .5) / rows * dims.h });
      if (at === start) return points.reverse();
    }
  }

  function ensureControls() {
    const toolbar = document.getElementById("worldProceduralTerrainControls");
    if (!toolbar || toolbar.dataset.studioMapEngineReady) return;
    toolbar.dataset.studioMapEngineReady = "1";
    const fold = document.createElement("details");
    fold.className = "studio-map-controls";
    fold.innerHTML = `<summary>地貌参数与昼夜光影</summary><div class="studio-map-control-grid">
      <label>昼夜预览 <output data-studio-time-label></output><input data-studio-time type="range" min="0" max="1439" step="1"></label>
      <button type="button" data-studio-live-time>跟随世界时钟</button>
      <label>世界格局<input data-studio-terrain="terrain_landmass" type="range" min="0" max="1" step="0.01"></label>
      <label>海平面<input data-studio-terrain="terrain_sea_level" type="range" min="0.28" max="0.68" step="0.01"></label>
      <label>山脉起伏<input data-studio-terrain="terrain_relief" type="range" min="0" max="1" step="0.01"></label>
      <label>气候湿润<input data-studio-terrain="terrain_moisture" type="range" min="0" max="1" step="0.01"></label>
      <div class="studio-backdrop-3d-controls" data-studio-backdrop-box hidden style="grid-column:1 / -1;display:grid;gap:6px;padding-top:6px;border-top:1px dashed var(--border);">
        <label>底图3D模式<select data-studio-backdrop="backdrop_3d_mode">
          <option value="continent_islands">大陆模式 · 同画风未知群岛</option>
          <option value="continent_ocean">大陆模式 · 纯同色深海</option>
          <option value="full_planet">完整星球 · 360° 无缝包覆</option>
        </select></label>
        <label>底图地貌绘制层<select data-studio-semantic>
          <option value="hidden">隐藏（仅看原图）</option>
          <option value="overlay">半透明地貌校验层</option>
          <option value="vector">矢量地貌重绘图</option>
        </select></label>
        <label>底图浮雕强度 <output data-studio-relief-label>1.00</output><input data-studio-backdrop="backdrop_relief_gain" type="range" min="0" max="2.5" step="0.05"></label>
        <div style="display:flex;gap:6px;align-items:center;">
          <button type="button" data-studio-height-preview>高度图预览</button>
        </div>
        <canvas data-studio-height-canvas width="180" height="112" hidden style="width:100%;height:auto;border-radius:6px;border:1px solid var(--border);"></canvas>
      </div>
    </div><div class="studio-map-control-actions"><button type="button" data-studio-reroll>重随地貌</button></div>`;
    toolbar.prepend(fold);
    const polar = document.createElement("label");
    polar.innerHTML = '极地冰盖范围<input type="range" min="0" max="1" step="0.01" data-studio-polar>';
    fold.querySelector(".studio-map-control-grid").prepend(polar);
    polar.querySelector("input").addEventListener("change", event => {
      if (!window.pack?.pack_meta) return;
      window.pack.pack_meta.polar_ice_range = Number(event.target.value);
      window.markPackDirty?.();
      window.saveOfflineWorldDraft?.();
      window.renderMap?.();
    });
    toolbar.querySelector("[data-studio-semantic]").addEventListener("change", event => {
      if (!window.pack?.pack_meta) return;
      window.pack.pack_meta.backdrop_terrain_layer = event.target.value;
      window.markPackDirty?.();
      window.saveOfflineWorldDraft?.();
      window.renderMap?.();
    });
    toolbar.querySelectorAll("[data-studio-terrain]").forEach((input) => {
      input.addEventListener("input", () => {
        const spatial = mapQuality === "3d";
        if (spatial && terrainDelay) return;
        clearTimeout(terrainDelay);
        const currentPack = window.pack;
        terrainDelay = setTimeout(() => {
          terrainDelay = 0;
          if (window.pack !== currentPack) return;
          cancelAnimationFrame(terrainFrame);
          terrainBuild = null;
          terrainDraft = spatial ? Object.fromEntries(Array.from(toolbar.querySelectorAll("[data-studio-terrain]"),
            field => [field.dataset.studioTerrain, field.value])) : { [input.dataset.studioTerrain]: input.value };
          render();
          if (mapQuality === "3d" && terrainPainted) toolbar.dispatchEvent(new Event("studio-terrain-ready"));
        }, spatial ? 60 : 120);
      });
      input.addEventListener("change", () => setOptions({ [input.dataset.studioTerrain]: input.value }));
    });
    toolbar.querySelector("[data-studio-reroll]")?.addEventListener("click", reroll);
    toolbar.querySelector("[data-studio-time]")?.addEventListener("input", event => setTimeOfDay(Number(event.target.value) / 60));
    toolbar.querySelector("[data-studio-live-time]")?.addEventListener("click", () => setTimeOfDay(null));
    toolbar.querySelectorAll("[data-studio-backdrop]").forEach((input) => {
      let reliefDelay = 0;
      const applyBackdropOption = (event) => {
        const key = input.dataset.studioBackdrop;
        const raw = input.value;
        if (input.tagName === "SELECT") {
          if (!window.pack?.pack_meta) return;
          const mode = normalizeBackdropMode(raw);
          if (window.pack.pack_meta.backdrop_3d_mode === mode) return;
          window.pack.pack_meta.backdrop_3d_mode = mode;
          window.markPackDirty?.();
          window.saveOfflineWorldDraft?.();
          window.renderMap?.();
          return;
        }
        const val = key === "backdrop_relief_gain" ? clamp(Number(raw) || 0, 0, 2.5) : (raw === "planet" ? "planet" : "continent");
        if (window.pack?.pack_meta) {
          window.pack.pack_meta[key] = val;
          if (event.type === "change") {
            window.markPackDirty?.();
            window.saveOfflineWorldDraft?.();
          }
        }
        if (key === "backdrop_relief_gain") {
          const out = toolbar.querySelector("[data-studio-relief-label]");
          if (out) out.textContent = Number(val).toFixed(2);
        }
        if (event.type === "change" && reliefDelay) return;
        clearTimeout(reliefDelay);
        const currentPack = window.pack;
        reliefDelay = setTimeout(() => {
          reliefDelay = 0;
          if (window.pack !== currentPack) return;
          renderBackdropHeightPreview();
          window.renderMap?.();
        }, 100);
      };
      input.addEventListener("input", applyBackdropOption);
      input.addEventListener("change", applyBackdropOption);
    });
    const heightBtn = toolbar.querySelector("[data-studio-height-preview]");
    const heightCanvas = toolbar.querySelector("[data-studio-height-canvas]");
    heightBtn?.addEventListener("click", () => {
      if (!heightCanvas) return;
      heightCanvas.hidden = !heightCanvas.hidden;
      heightBtn.textContent = heightCanvas.hidden ? "高度图预览" : "收起高度图";
      if (!heightCanvas.hidden) renderBackdropHeightPreview();
    });
    syncControlValues();
  }

  let backdropPreviewTimer = 0;
  function renderBackdropHeightPreview() {
    const toolbar = document.getElementById("worldProceduralTerrainControls");
    const canvas = toolbar?.querySelector("[data-studio-height-canvas]");
    if (!canvas || canvas.hidden) return;
    const ref = typeof window.studioImageRef === "function" ? window.studioImageRef("world_map_image_ref") : "";
    if (!ref || typeof window.studioImageSrc !== "function") return;
    clearTimeout(backdropPreviewTimer);
    backdropPreviewTimer = setTimeout(() => {
      const field = preloadBackdrop(ref)?.field;
      if (!field || !canvas.isConnected || canvas.hidden || ref !== activeBackdropRef()) return;
      const gain = clamp(Number(window.pack?.pack_meta?.backdrop_relief_gain ?? 1.0), 0, 2.5);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const out = ctx.createImageData(canvas.width, canvas.height);
      const pixelCount = canvas.width * canvas.height;
      for (let i = 0; i < pixelCount; i++) {
        const x = Math.floor((i % canvas.width) * field.columns / canvas.width);
        const y = Math.floor(Math.floor(i / canvas.width) * field.rows / canvas.height);
        const source = y * field.columns + x;
        const level = Math.round(45 + clamp(field.values[source] * (.4 + gain * .6), 0, 1) * 210);
        const color = field.waterMask[source] ? field.palette[field.semanticGrid[source] ? 2 : 0]
          : [level, Math.round(level * .96), Math.round(level * .85)];
        out.data.set([...color, 255], i * 4);
      }
      ctx.putImageData(out, 0, 0);
    }, 40);
  }

  function render(force = false, defer = false) {
    try {
      terrainPainted = paintTerrain(force, defer);
      lastRenderError = "";
    } catch (error) {
      terrainPainted = false;
      state.lastSignature = "";
      lastProjection = "";
      const message = String(error);
      if (message !== lastRenderError) console.error("世界地形绘制失败", error);
      lastRenderError = message;
    }
  }

  function paintTerrain(force, defer) {
    if (!state.canvas) return false;
    const stageVisible = syncCanvasSize();
    const residenceVisible = !document.hidden && document.getElementById("feSvg")?.getClientRects().length;
    if (!stageVisible && !(residenceVisible && window.pack?.pack_meta?.residence_outdoor === "map_live")) return false;
    ensureControls();
    if (activeBackdropRef()) {
      preloadBackdrop();
      terrainBuild = null;
      state.canvas.getContext("2d")?.clearRect(0, 0, state.canvas.width, state.canvas.height);
      state.lastSignature = "";
      return false;
    }
    const view = getVisualState();
    const preview = terrainDraft !== null;
    if (preview) {
      view.terrainPreview = true;
      view.qualityOptions = { ...QUALITY_LEVELS.smooth, width: 460, height: 288 };
    }
    const options = normalizeOptions({ ...window.pack?.pack_meta, ...terrainDraft });
    options.terrain_seed = ensureSeed(options);
    options.geography = readTerrainGeography(window.pack);
    options.airspace = view.theme === "cloud_sky_islands" || view.theme === "cloud_sea";
    const dims = makeDimensions();
    // 拖城期间沿用上一帧地形，松手后再根据已提交坐标更新。
    const movingCity = typeof dragSession !== "undefined" && dragSession?.moved;
    const edits = movingCity && state.edits ? state.edits : readTerrainEdits(window.pack, dims, true);
    const geometry = JSON.stringify([options.terrain_seed, options.terrain_landmass, options.terrain_sea_level,
      options.terrain_relief, options.terrain_moisture, options.geography, options.airspace, dims.w, dims.h, edits, preview]);
    if (terrainBuild && terrainBuild.geometry !== geometry) terrainBuild = null;
    const isSpace = view.theme === "stellaris_stars" || view.theme === "deep_space";
    const signature = JSON.stringify([geometry, view.theme, isSpace ? null : view.season, view.quality]);
    const redraw = force || signature !== state.lastSignature;
    const svgViewport = document.getElementById("mapSvg")?.viewBox?.baseVal;
    const viewport = svgViewport?.width > 0 && svgViewport.height > 0
      ? { x: svgViewport.x, y: svgViewport.y, w: svgViewport.width, h: svgViewport.height } : state.viewport;
    const projection = JSON.stringify([viewport?.x, viewport?.y, viewport?.w, viewport?.h, view.light.color, view.light.opacity, view.light.night, window.mobilePreviewDays || 0]);
    if (terrainPainted && !redraw && projection === lastProjection) return true;
    if (redraw) {
      if (geometry !== state.terrain?.signature) {
        if (terrainBuild?.geometry === geometry) return terrainPainted;
        terrainBuild = null;
        if (defer && !preview) {
          const currentPack = window.pack;
          const stages = buildTerrainStages(options, dims, edits, false);
          const pending = terrainBuild = { geometry };
          const step = () => {
            if (terrainBuild !== pending) return;
            if (window.pack !== currentPack) {
              terrainBuild = null;
              return;
            }
            try {
              const deadline = performance.now() + 7;
              let stage = stages.next();
              while (!stage.done && performance.now() < deadline) stage = stages.next();
              if (!stage.done) {
                terrainFrame = requestAnimationFrame(step);
                return;
              }
              terrainFrame = requestAnimationFrame(() => {
                if (terrainBuild !== pending) return;
                terrainBuild = null;
                if (window.pack !== currentPack) return;
                state.terrain = stage.value;
                state.terrain.signature = geometry;
                state.edits = edits;
                render();
                document.getElementById("worldProceduralTerrainControls")?.dispatchEvent(new Event("studio-terrain-ready"));
              });
            } catch (error) {
              terrainBuild = null;
              console.error("世界地形绘制失败", error);
            }
          };
          terrainFrame = requestAnimationFrame(step);
          return terrainPainted;
        }
        const previous = state.terrain;
        state.terrain = buildTerrain(options, dims, edits, preview);
        if (preview && mapQuality === "3d" && previous?.seed === options.terrain_seed
          && previous.dims.w === dims.w && previous.dims.h === dims.h) {
          state.terrain.previewRivers = previous.previewRivers || previous.riverLines;
        }
        state.terrain.signature = geometry;
        state.edits = edits;
      }
      if (!state.buffer) state.buffer = document.createElement("canvas");
      const target = view.qualityOptions;
      const samples = Math.max(target.width / dims.w, target.height / dims.h);
      state.buffer.width = Math.round(dims.w * samples);
      state.buffer.height = Math.round(dims.h * samples);
      state.bufferContext = state.buffer.getContext("2d", { alpha: false });
      if (!state.bufferContext) return false;
      drawTerrain(view);
      state.lastSignature = signature;
    }
    state.options = options;
    if (!stageVisible) return true;
    const context = state.canvas.getContext("2d");
    if (!context) return false;
    const { width, height } = state.canvas;
    const isPixelStyle = view.theme === "monster_pixel";
    context.imageSmoothingEnabled = !isPixelStyle;
    context.imageSmoothingQuality = isPixelStyle ? "low" : (visual.quality === "smooth" ? "low" : "high");
    // 先铺满全画布无边界延展背景，确保放大/宽屏/缩小时大地图完全铺满画布。
    if (window.LivingWorldMapStyles?.fillExtendedStageBackdrop) {
      window.LivingWorldMapStyles.fillExtendedStageBackdrop(context, width, height, view, options.terrain_seed);
    } else {
      context.fillStyle = view.colors.deepWater;
      context.fillRect(0, 0, width, height);
    }
    if (viewport && viewport.w > 0 && viewport.h > 0) {
      const cssWidth = state.canvas.clientWidth, cssHeight = state.canvas.clientHeight;
      const scale = Math.max(cssWidth / viewport.w, cssHeight / viewport.h);
      const scaleX = width / cssWidth, scaleY = height / cssHeight;
      const left = ((cssWidth - viewport.w * scale) / 2 - viewport.x * scale) * scaleX;
      const top = ((cssHeight - viewport.h * scale) / 2 - viewport.y * scale) * scaleY;
      context.drawImage(state.buffer, left, top, dims.w * scale * scaleX, dims.h * scale * scaleY);
    } else {
      context.drawImage(state.buffer, 0, 0, width, height);
    }
    const [red, green, blue] = view.light.color;
    context.fillStyle = `rgba(${red}, ${green}, ${blue}, ${view.light.opacity})`;
    context.fillRect(0, 0, width, height);
    if (view.light.night > 0.12 && view.theme !== "stellaris_stars" && view.theme !== "deep_space") {
      const cities = window.pack?.world_config?.cities || [];
      const activeView = viewport?.w > 0 && viewport?.h > 0
        ? viewport : { x: 0, y: 0, w: dims.w, h: dims.h };
      const cssWidth = state.canvas.clientWidth, cssHeight = state.canvas.clientHeight;
      const scale = Math.max(cssWidth / activeView.w, cssHeight / activeView.h);
      const scaleX = width / cssWidth, scaleY = height / cssHeight;
      const offsetX = ((cssWidth - activeView.w * scale) / 2 - activeView.x * scale) * scaleX;
      const offsetY = ((cssHeight - activeView.h * scale) / 2 - activeView.y * scale) * scaleY;
      const worldScaleX = scale * scaleX, worldScaleY = scale * scaleY;
      context.save();
      context.globalCompositeOperation = "screen";
      cities.forEach((city) => {
        const position = typeof window.getDisplayNodePos === "function" ? (window.getDisplayNodePos(city.name) || city?.pos) : city?.pos;
        if (!position || !Number.isFinite(Number(position.x)) || !Number.isFinite(Number(position.y))) return;
        const x = offsetX + Number(position.x) * worldScaleX;
        const y = offsetY + Number(position.y) * worldScaleY;
        const radius = Math.max(10, Math.min(38, 12 + Math.sqrt(Math.max(0, Number(city.population) || 16))));
        const glow = context.createRadialGradient(x, y, 0, x, y, radius);
        glow.addColorStop(0, `rgba(255, 216, 132, ${0.78 * view.light.night})`);
        glow.addColorStop(0.22, `rgba(255, 177, 83, ${0.42 * view.light.night})`);
        glow.addColorStop(1, "rgba(255, 160, 70, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `rgba(255, 231, 171, ${0.88 * view.light.night})`;
        context.beginPath();
        context.arc(x, y, 1.7, 0, Math.PI * 2);
        context.fill();
      });
      context.restore();
    }
    lastProjection = projection;
    return true;
  }

  function attach() {
    if (state.canvas) return;
    state.canvas = document.getElementById("mapTerrainCanvas");
    if (!state.canvas) return;
    ensureControls();
    syncCanvasSize();
    window.addEventListener("resize", () => render(), { passive: true });
    window.addEventListener("mouseup", () => {
      if (state.canvas.offsetParent !== null) window.requestAnimationFrame(() => render());
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        if (state.canvas.offsetParent !== null) render();
      });
      ro.observe(state.canvas.parentElement || state.canvas);
    }
    window.setInterval(() => {
      if (document.hidden || state.canvas.offsetParent === null || visual.previewHour !== null) return;
      render();
      syncVisualControls();
    }, 5000);
    render(true);
  }

  function reroll() {
    const options = normalizeOptions((window.pack && window.pack.pack_meta) || {});
    options.terrain_seed = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    setOptions(options, true);
  }

  function setOptions(next, showPreview = false) {
    const options = normalizeOptions({ ...window.pack?.pack_meta, ...(next || {}) });
    if (!showPreview && next?.terrain_style) visual.theme = options.terrain_style;
    if (window.pack && window.pack.pack_meta) window.pack.pack_meta = { ...window.pack.pack_meta, ...options };
    clearTimeout(terrainDelay);
    terrainDelay = 0;
    cancelAnimationFrame(terrainFrame);
    terrainBuild = null;
    const currentPack = window.pack;
    terrainDraft = {};
    terrainFrame = requestAnimationFrame(() => {
      if (window.pack !== currentPack) return;
      if (showPreview || mapQuality === "3d") {
        render();
        if (mapQuality === "3d" && terrainPainted) {
          document.getElementById("worldProceduralTerrainControls")?.dispatchEvent(new Event("studio-terrain-ready"));
        }
      }
      terrainFrame = requestAnimationFrame(() => {
        if (window.pack !== currentPack) return;
        terrainDraft = null;
        render(false, true);
      });
    });
    syncControlValues();
    window.markPackDirty?.();
    window.saveOfflineWorldDraft?.();
  }

  function syncFromPack() {
    clearTimeout(terrainDelay);
    terrainDelay = 0;
    cancelAnimationFrame(terrainFrame);
    terrainBuild = null;
    terrainDraft = null;
    const meta = window.pack?.pack_meta || {};
    const explicit = meta.art_style_tpl || meta.terrain_style;
    backdropPreview = false;
    visual.theme = "auto";
    if (explicit && window.LivingWorldMapStyles) {
      const norm = window.LivingWorldMapStyles.normalizeStyleId(explicit);
      visual.theme = norm === "auto" ? "auto" : (meta.art_style_tpl || (meta.terrain_style !== "parchment" ? norm : "auto"));
    }
    backdropTheme = visual.theme;
    state.lastSignature = "";
    ensureControls();
    syncControlValues();
    render(true);
  }

  function setViewport(viewport) {
    state.viewport = viewport && typeof viewport === "object" ? { ...viewport } : null;
    render(false);
  }

  function setQuality(quality) {
    if (!["hd", "smooth", "3d"].includes(quality)) return;
    if (quality === "3d" && isBackdropVector()) quality = "hd";
    if (quality === "3d" && !window.LivingWorldStudioSpatial) {
      quality = "hd";
      window.showToast?.("3D 模块不可用，已切回高清地图。", "info");
    }
    mapQuality = quality;
    if (quality !== "3d") window.LivingWorldStudioSpatial?.stop();
    visual.quality = quality === "3d" ? "hd" : quality;
    render();
    syncVisualControls();
    if (typeof window.renderMap === "function") window.renderMap();
    if (window.getActiveInteriorCityName?.()) window.renderCityInteriorMap?.(true);
    if (typeof window.LivingWorldFloorEditor?.refresh === "function") window.LivingWorldFloorEditor.refresh();
  }

  function setSeason(season) {
    if (season !== "auto" && !Object.hasOwn(SEASON_COLORS, season)) return;
    visual.season = season;
    render();
    if (typeof window.renderCityInterior === "function" && window.getActiveInteriorCityName?.()) window.renderCityInterior();
    if (typeof window.LivingWorldFloorEditor?.refresh === "function") window.LivingWorldFloorEditor.refresh();
  }

  function setTimeOfDay(hour) {
    if (hour !== null && (!Number.isFinite(hour) || hour < 0 || hour > 24)) return;
    visual.previewHour = hour === 24 ? 0 : hour;
    render();
    syncVisualControls();
    if (typeof window.renderCityInterior === "function" && window.getActiveInteriorCityName?.()) window.renderCityInterior();
    if (typeof window.LivingWorldFloorEditor?.refresh === "function") window.LivingWorldFloorEditor.refresh();
  }

  function setThemeStyle(theme) {
    const stylesMod = window.LivingWorldMapStyles;
    const hasBackdrop = Boolean(window.studioImageRef?.("world_map_image_ref"));
    if (theme === "custom" && !hasBackdrop) return;
    const norm = theme === "custom" ? backdropTheme : stylesMod ? stylesMod.normalizeStyleId(theme) : theme;
    if (norm !== "auto" && !(stylesMod ? stylesMod.getStyleMeta(norm) : Object.hasOwn(STUDIO_MAP_COLORS, norm))) return;
    visual.theme = norm;
    backdropPreview = hasBackdrop && theme !== "custom";
    if (isBackdropVector() && mapQuality === "3d") setQuality("hd");
    // 切换画风不改变 terrain_seed 与城市坐标，仅记录画风偏好并快速重绘皮肤
    if (!hasBackdrop && window.pack && window.pack.pack_meta) {
      if (norm === "auto") {
        delete window.pack.pack_meta.art_style_tpl;
      } else {
        window.pack.pack_meta.art_style_tpl = norm;
        window.pack.pack_meta.terrain_style = norm;
      }
      window.markPackDirty?.();
    }
    if (norm === "stellaris_stars") {
      window.showToast?.("适合星际文明，不修改原有地形与城市数据", "info");
    }
    render();
    syncVisualControls();
    if (typeof window.renderMap === "function") window.renderMap();
    if (window.getActiveInteriorCityName?.()) window.renderCityInteriorMap?.(true);
    if (typeof window.LivingWorldFloorEditor?.refresh === "function") window.LivingWorldFloorEditor.refresh();
  }

  function syncVisualControls() {
    const toolbar = document.getElementById("worldProceduralTerrainControls");
    if (!toolbar?.dataset.studioMapEngineReady) return;
    const view = getVisualState();
    const minutes = Math.floor(view.hour * 60 + 1e-6);
    const hoursText = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minutesText = String(minutes % 60).padStart(2, "0");
    const cityQuality = document.getElementById("citySceneQuality");
    if (cityQuality) cityQuality.value = mapQuality;
    const timeEl = toolbar.querySelector("[data-studio-time]");
    if (timeEl) timeEl.value = String(minutes);
    const timeLbl = toolbar.querySelector("[data-studio-time-label]");
    if (timeLbl) timeLbl.textContent = `${hoursText}:${minutesText}`;
    const liveBtn = toolbar.querySelector("[data-studio-live-time]");
    if (liveBtn) liveBtn.disabled = visual.previewHour === null;
    // 同步右上角快捷画质/画风切换按钮（若存在）
    const quickQuality = document.getElementById("mapQuickQualityBtn");
    if (quickQuality) quickQuality.value = mapQuality;
    syncBackdropStyle(document.getElementById("mapQuickStyleSelect"));
    const hasCustomBackdrop = Boolean(activeBackdropRef());
    const backdropBox = toolbar.querySelector("[data-studio-backdrop-box]");
    const polarInput = toolbar.querySelector("[data-studio-polar]");
    if (polarInput) polarInput.value = String(window.pack?.pack_meta?.polar_ice_range ?? .4);
    if (backdropBox) {
      backdropBox.style.display = hasCustomBackdrop ? "grid" : "none";
      const semantic = backdropBox.querySelector("[data-studio-semantic]");
      if (semantic) semantic.value = window.pack?.pack_meta?.backdrop_terrain_layer || "hidden";
      backdropBox.hidden = !hasCustomBackdrop;
      if (hasCustomBackdrop) {
        const meta = normalizeOptions((window.pack && window.pack.pack_meta) || {});
        const modeSel = backdropBox.querySelector('[data-studio-backdrop="backdrop_3d_mode"]');
        if (modeSel && modeSel.value !== meta.backdrop_3d_mode) modeSel.value = meta.backdrop_3d_mode;
        const gainEl = backdropBox.querySelector('[data-studio-backdrop="backdrop_relief_gain"]');
        if (gainEl && gainEl.value !== String(meta.backdrop_relief_gain)) gainEl.value = String(meta.backdrop_relief_gain);
        const gainLbl = backdropBox.querySelector("[data-studio-relief-label]");
        if (gainLbl) gainLbl.textContent = Number(meta.backdrop_relief_gain).toFixed(2);
        renderBackdropHeightPreview();
      }
    }
  }

  function syncBackdropStyle(select) {
    const ref = window.studioImageRef?.("world_map_image_ref") || "";
    if (ref !== mountedBackdrop) {
      if (!mountedBackdrop && ref) backdropTheme = visual.theme;
      if (mountedBackdrop && !ref && backdropPreview) visual.theme = backdropTheme;
      mountedBackdrop = ref;
      backdropPreview = false;
    }
    if (!select) return;
    const option = select.querySelector('[value="custom"]');
    if (option) {
      option.hidden = option.disabled = !ref;
      option.textContent = window.LivingWorldTerrain?.customBackdropLabel(
        readTerrainGeography(window.pack), backdropTheme === "auto"
          ? window.LivingWorldMapStyles?.resolveAutomaticStyleId(window.pack) : backdropTheme) || "自定义（地图）";
    }
    select.value = ref && !backdropPreview ? "custom" : visual.theme;
  }

  function syncControlValues() {
    const meta = normalizeOptions((window.pack && window.pack.pack_meta) || {});
    document.querySelectorAll("[data-studio-terrain]").forEach((input) => {
      const value = meta[input.dataset.studioTerrain];
      if (value !== undefined && input.value !== String(value)) input.value = String(value);
    });
    syncVisualControls();
  }

  let badgeSerial = 0;
  function drawImageBadge(parent, x, y, radius, { label, glyph, live, person, source, extra = 0, onOpen, nodeMode, imageOnly }) {
    const add = (container, tag, attrs = {}) => {
      const node = document.createElementNS(parent.namespaceURI, tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      container.appendChild(node);
      return node;
    };
    const group = add(parent, "g", { class: "studio-image-badge", transform: `translate(${x} ${y})` });
    if (parent.id === "cityMapSvg" || parent.ownerSVGElement?.id === "cityMapSvg") {
      add(group, "circle", { cy: 2, r: radius + 1, fill: "#14253e", opacity: .25, "pointer-events": "none" });
    }
    add(group, "title").textContent = label;
    if (live) add(group, "circle", { r: radius + 3, class: "studio-image-pulse", "pointer-events": "none" });
    if (!imageOnly) add(group, "circle", { r: radius, fill: live ? "#426281" : person ? "#788aa6" : nodeMode === "planet" ? "#18254e" : nodeMode === "island" ? "#4c9bc1" : "#986c35", "pointer-events": "visiblePainted" });
    const text = add(group, "text", { y: radius * 0.34, "text-anchor": "middle", "font-size": radius * 1.06,
      "font-weight": "700", fill: "white", "pointer-events": "none" });
    text.textContent = nodeMode || imageOnly ? "" : glyph;
    const emblem = nodeMode ? window.LivingWorldMapStyles?.drawNodeEmblem(group, 0, 0, radius / 14, nodeMode, "#fff5d6") : null;
    const ring = add(group, "circle", { r: radius, fill: "none", stroke: imageOnly ? "none" : live ? "#d2f3ff" : "white",
      "stroke-opacity": person ? 0.85 : 1, "stroke-width": live ? 2.2 : person ? 1.4 : 1.8, "pointer-events": "none" });
    if (extra > 0) {
      const count = `+${extra}`;
      const width = Math.max(16, 5 + count.length * 5.5);
      add(group, "rect", { x: radius - 5, y: -radius - 6, width, height: 13, rx: 6.5, class: "studio-people-count" });
      add(group, "text", { x: radius - 5 + width / 2, y: -radius + 3, "text-anchor": "middle", class: "studio-people-count-text" }).textContent = count;
    }
    if (onOpen) {
      group.classList.add("studio-people-button");
      group.setAttribute("role", "button");
      group.setAttribute("tabindex", "0");
      group.setAttribute("aria-label", label);
      for (const event of ["mousedown", "pointerdown", "dblclick"]) group.addEventListener(event, ev => ev.stopPropagation());
      group.addEventListener("click", ev => { ev.stopPropagation(); onOpen(); });
      group.addEventListener("keydown", ev => {
        if (ev.code !== "Enter" && ev.code !== "Space") return;
        ev.preventDefault();
        ev.stopPropagation();
        onOpen();
      });
    }
    if (source) source.then(src => {
      if (!src || !group.isConnected) return;
      const clipId = `studio-image-clip-${++badgeSerial}`;
      const clip = add(group, "clipPath", { id: clipId });
      add(clip, "circle", { r: radius });
      const image = add(group, "image", { x: -radius, y: -radius, width: radius * 2, height: radius * 2,
        "clip-path": `url(#${clipId})`, preserveAspectRatio: "xMidYMid slice", "pointer-events": "none" });
      group.insertBefore(image, ring);
      image.addEventListener("load", () => { text.remove(); emblem?.remove(); }, { once: true });
      image.addEventListener("error", () => image.remove(), { once: true });
      image.setAttribute("href", src);
    });
    return group;
  }

  function buildThemedSandbox(city, mode, step, variant = 0) {
    if (mode !== "island" && mode !== "planet") return null;
    const island = mode === "island";
    const facilities = island ? [
      ["骑空艇港", "交通枢纽", "云帆泊位与升降栈桥", 2, 5, 3, 2, ["空艇泊位", "飞空港"]],
      ["崖边风车", "工坊作坊", "借云海上升气流研磨风麦", 3, 1, 2, 2],
      ["岛心小镇", "商贸街区", "石屋之间设有云帆早市", 7, 5, 4, 2],
      ["森林矿脉", "工坊作坊", "林下可见露出地面的青辉晶矿", 13, 1, 3, 2],
      ["浮石观景台", "地标建筑", "从系缆浮石俯看云瀑", 13, 8, 3, 2]
    ] : [
      ["太空港", "交通枢纽", "穿梭艇与轨道接驳平台", 2, 5, 3, 2, ["星港", "航天港"]],
      ["轨道电梯", "交通枢纽", "连接地表站与同步轨道", 3, 1, 2, 2],
      ["生态绿化穹顶", "城市公园", "低重力植物与再生水景观", 7, 5, 4, 2],
      ["聚变能源核心", "工坊作坊", "为殖民地分配光热", 13, 1, 3, 2],
      ["科研前哨", "文化场馆", "测绘地层和极光活动", 13, 8, 3, 2]
    ];
    const cols = Math.max(18, Math.min(28, Number(city.grid_size?.cols) || 18));
    const rows = Math.max(12, Math.min(18, Number(city.grid_size?.rows) || 12));
    const mirror = variant % 2 === 1;
    const reflect = x => mirror ? cols - x : x;
    const existing = (city.buildings || []).filter(Boolean);
    const occupied = new Set();
    const reserve = ({ x, y, w, h }) => {
      for (let iy = y; iy < y + h; iy++) for (let ix = x; ix < x + w; ix++) occupied.add(`${ix},${iy}`);
    };
    existing.filter(item => item.locked && item.layout).forEach(item => reserve(item.layout));
    reserve({ x: 0, y: 4, w: cols, h: 1 });
    reserve({ x: mirror ? cols - 7 : 6, y: 1, w: 1, h: rows - 2 });
    const landscape = [[1, 1], [8, 1], [2, 8], [8, 8]];
    landscape.forEach(([x, y]) => reserve({ x: mirror ? cols - x - 2 : x, y, w: 2, h: 2 }));
    const place = (item, x, y, w, h) => {
      if (item.locked) return { ...item };
      const candidates = [];
      for (let iy = 1; iy + h < rows; iy++) for (let ix = 1; ix + w < cols; ix++) {
        candidates.push({ x: ix, y: iy, w, h });
      }
      candidates.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const layout = candidates.find(box => Array.from({ length: w * h }, (_, index) =>
        `${box.x + index % w},${box.y + Math.floor(index / w)}`).every(cell => !occupied.has(cell)));
      if (layout) reserve(layout);
      return { ...item, w, h, layout: layout || null };
    };
    const buildings = facilities.map(([name, type, desc, x, y, w, h, connections], index) => {
      const prior = existing.find(item => item.id === `b_sandbox_${mode}_${index}` || item.name === name);
      const item = prior || { id: `b_sandbox_${mode}_${index}`, name, type, desc, ...(connections ? { facilities: [name, ...connections] } : {}) };
      return place(item, mirror ? cols - x - w : x, y, Number(item.w) || w, Number(item.h) || h);
    });
    const included = new Set(buildings.map(item => item.id));
    for (const item of existing.filter(item => !included.has(item.id))) {
      buildings.push(place(item, item.layout?.x ?? 10, item.layout?.y ?? 8,
        Number(item.layout?.w ?? item.w) || 2, Number(item.layout?.h ?? item.h) || 2));
    }
    const terrain = (name, kind, points, index) => ({ id: `ct_sandbox_${mode}_${index}`, name, kind,
      shape: kind === "road" ? "polyline" : "polygon", width: kind === "road" ? 18 : 2, unbuildable: true,
      points: points.map(([x, y]) => [reflect(x) * step, y * step]) });
    const words = island ? ["云苔花园", "风麦草坪", "岚杉林地", "悬泉广场"] : ["极光花园", "银轨广场", "晨星绿洲", "晶尘林地"];
    const city_terrains = [
      terrain(island ? "石板山道" : "磁浮连廊", "road", [[0.5, 4.5], [cols - 0.5, 4.5]], 0),
      terrain(island ? "听风巡岛径" : "曙光殖民道", "road", [[6.5, 1.5], [6.5, rows - 1.5]], 1),
      ...landscape.map(([x, y], i) => terrain(words[(i + variant) % words.length], ["garden", "plaza", "park", "forest"][i],
        [[x + 0.1, y + 0.1], [x + 1.9, y + 0.1], [x + 1.9, y + 1.9], [x + 0.1, y + 1.9]], i + 2))
    ];
    const gridSize = { cols, rows };
    return { city: { ...city, buildings, city_terrains, grid_size: gridSize }, gridSize,
      templateName: island ? "云海浮岛布局" : "星际殖民地布局", lastLayoutTemplate: `${mode}_${variant % 2}`,
      unplaced: buildings.filter(item => !item.layout).map(item => item.name), uncertain: [] };
  }

  function expose() {
    window.LivingWorldStudioMapEngine = {
      drawImageBadge,
      buildThemedSandbox,
      getVisualState,
      getMapQuality: () => isBackdropVector() && mapQuality === "3d" ? "hd" : mapQuality,
      getThemeChoice: () => visual.theme,
      activeBackdropRef,
      syncBackdropStyle,
      getFlatSurface: () => ({ canvas: state.lastSignature ? state.buffer : null, terrain: state.terrain, revision: state.lastSignature }),
      getResidenceTerrainSurface,
      readTerrainGeography,
      getTerrainSeed,
      attach, render, reroll, setOptions, syncCanvasSize, syncFromPack, setViewport,
      setQuality, setSeason, setTimeOfDay, setThemeStyle,
      buildTerrainForPack,
      inspectTerrainAt,
      inspectCityEdges: city => {
        const pos = window.getDisplayNodePos?.(city?.name) || city?.pos;
        const dims = state.terrain?.dims;
        const radius = Math.min(dims?.w || 2400, dims?.h || 1500) * 0.042;
        const center = inspectTerrainAt(pos?.x, pos?.y);
        const edges = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) =>
          inspectTerrainAt(pos?.x + dx * radius, pos?.y + dy * radius));
        return { center, edges };
      },
      isBrushRendered: id => terrainPainted && Boolean(state.terrain?.appliedBrushIds.has(id))
        && !["deep_space", "stellaris_stars"].includes(getVisualState().theme),
      getThemePalette: theme => {
        if (window.LivingWorldMapStyles) return { ...window.LivingWorldMapStyles.getStyleMeta(theme).palette };
        return Object.hasOwn(STUDIO_MAP_COLORS, theme) ? { ...STUDIO_MAP_COLORS[theme] } : null;
      },
      suggestCitySize,
      estimateBackdropTerrain,
      analyzeBackdropPixels,
      normalizeBackdropMode,
      preloadBackdrop,
      getBackdrop,
      backdropLoadingLayer,
      drawBackdropTerrain,
      backdropSeaPath,
      isProceduralBaseActive: () => !activeBackdropRef() && terrainPainted,
      isBackdropVector,
      getState: () => ({ options: { ...state.options }, terrain: state.terrain })
    };
  }

  expose();
  window.LivingWorldCityEngine = {
    suggestSize: suggestCitySize,
    nameFromStem(stem, suffix, group, isRoad, cityName = "") {
      const directions = ["", "东", "西", "南", "北", "上", "下"];
      const cycle = isRoad ? directions.length : 1;
      const prefix = isRoad ? directions[group % cycle] : "";
      const edition = group >= cycle ? `·${Math.floor(group / cycle) + 1}` : "";
      let caption = suffix.startsWith(stem) || (cityName && suffix.startsWith(cityName)) ? suffix : `${stem}${suffix}`;
      const cityStem = cityName.replace(/[市城]$/u, "") || cityName;
      for (const part of new Set([cityName, cityStem, stem])) {
        while (part && caption.startsWith(part + part)) caption = caption.slice(part.length);
      }
      return `${prefix && !caption.startsWith(prefix) ? prefix : ""}${caption}${edition}`;
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach, { once: true });
  else attach();
})();

// ---------- Residence blueprint enhancements (kept separate from map/city engines) ----------
(function () {
  "use strict";

  const TEMPLATE_ROOMS = {
    // apartment 变体
    apartment:        ["玄关", "客厅", "餐厨", "主卧", "次卧", "书房", "卫浴", "阳台"],
    apartment_studio: ["玄关", "客厅", "餐厨一体", "主卧", "卫浴"],
    apartment_family: ["玄关", "客厅", "餐厅", "厨房", "主卧", "次卧A", "次卧B", "主卫", "客卫", "阳台"],
    // courtyard 变体
    courtyard:        ["前院", "正房", "东厢房", "西厢房", "后院", "厨房", "书房", "客房"],
    courtyard_study:  ["前院", "正房", "书房", "藏书室", "茶室", "后院", "厨房"],
    courtyard_vault:  ["前院", "正房", "东厢房", "西厢房", "地窖", "厨房", "书房", "后院"],
    // tower/fantasy 变体
    fantasy:          ["起居室", "厨房", "卧室", "储藏室", "炼金室", "藏书室", "星象台", "花圃"],
    fantasy_wizard:   ["大厅", "炼金室", "阵法室", "卧室", "藏书室", "星象台"],
    fantasy_nature:   ["起居室", "草药园", "厨房", "卧室", "冥想室", "树冠露台"],
    // duplex 变体
    duplex:           ["玄关", "客厅", "餐厨", "卫浴", "主卧", "次卧", "书房", "露台"],
    duplex_loft:      ["开放式起居", "厨房", "餐厅", "卫浴", "卧室夹层", "阳台"],
    // villa 变体
    villa:            ["玄关", "客厅", "餐厨", "客卫", "主卧", "次卧", "书房", "庭院", "车库"],
    villa_compact:    ["玄关", "客厅", "餐厨", "卫浴", "主卧", "书房", "庭院"],
    villa_pool:       ["玄关", "客厅", "餐厅", "厨房", "客卫", "主卧", "主卫", "次卧A", "次卧B", "泳池露台", "车库"],
    // rv 变体
    rv:               ["驾驶舱", "过道", "卧铺", "卫浴", "储物舱"],
    rv_workshop:      ["驾驶舱", "工作台", "过道", "卧铺", "储物舱"],
    // train 变体
    train:            ["动力车头", "行李车", "餐车", "公共休息车", "卧铺包厢", "医疗车", "观景尾车"],
    train_express:    ["动力车头", "商务休息车", "卧铺包厢A", "卧铺包厢B", "观景尾车"],
    train_cargo:      ["动力车头", "驾驶室", "货仓A", "货仓B", "工具车", "守车"],
    // airship 变体
    airship:          ["动力能源舱", "货仓", "生活区", "医疗舱", "食堂", "卧室", "舰桥", "露天甲板"],
    airship_scout:    ["动力舱", "驾驶舱", "物资舱", "休息舱", "甲板"],
    airship_luxury:   ["动力舱", "大厅沙龙", "餐厅", "客舱A", "客舱B", "套房", "舰桥", "露天观景台"],
    // carrier 变体
    carrier:          ["动力能源舱", "货仓", "停机坪", "食堂", "医疗舱", "会议室", "卧室区", "指挥中心"],
    carrier_medical:  ["动力舱", "手术室", "医疗舱A", "医疗舱B", "恢复室", "药房", "值班室", "停机坪"],
    carrier_research: ["动力舱", "实验室A", "实验室B", "数据室", "休息区", "会议室", "停机坪", "指挥中心"],
  };
  const TEMPLATE_ALIASES = {
    apartment: "现代公寓（两居室）", apartment_studio: "紧凑单居室", apartment_family: "三居室家庭户",
    courtyard: "传统四合院", courtyard_study: "书斋院落", courtyard_vault: "带地窖院落",
    fantasy: "奇幻法师塔", fantasy_wizard: "巫师炼金塔", fantasy_nature: "自然系精灵居",
    duplex: "现代复式", duplex_loft: "工业 Loft 复式",
    villa: "现代别墅", villa_compact: "紧凑别墅", villa_pool: "泳池别墅",
    rv: "双人旅居房车", rv_workshop: "移动工作室房车",
    train: "长途卧铺列车", train_express: "高速快车", train_cargo: "货运列车",
    airship: "远航生活艇", airship_scout: "轻型侦察艇", airship_luxury: "豪华观景客艇",
    carrier: "综合生活基地", carrier_medical: "医疗救援基地", carrier_research: "科研探索基地",
  };
  const state = { mounted: false, lastSignature: "" };

  function worldConfig() {
    return window.pack && window.pack.world_config && typeof window.pack.world_config === "object"
      ? window.pack.world_config : null;
  }

  function floors() {
    const wc = worldConfig();
    return wc && Array.isArray(wc.base_floors) ? wc.base_floors : [];
  }

  function int(value, fallback, min, max) {
    const n = Math.round(Number(value));
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function normalizePortal(raw, kind) {
    if (!raw || typeof raw !== "object") return null;
    const out = { ...raw };
    out.x = int(out.x, 0, -64, 64); out.y = int(out.y, 0, -48, 48);
    out.w = int(out.w, 1, 1, 4); out.h = int(out.h, 1, 1, 4);
    out.kind = String(out.kind || kind);
    out.orientation = ["horizontal", "vertical"].includes(out.orientation)
      ? out.orientation : (out.w >= out.h ? "horizontal" : "vertical");
    if (kind === "entrance") {
      out.side = ["left", "right", "top", "bottom"].includes(out.side) ? out.side : "left";
      const vertical = ["left", "right"].includes(out.side);
      out.span = int(raw.span ?? (vertical ? raw.h : raw.w) ?? 1, 1, 1, 8);
      out.w = vertical ? 1 : out.span;
      out.h = vertical ? out.span : 1;
      out.orientation = vertical ? "vertical" : "horizontal";
    }
    if (kind === "stairs") out.alignment_id = String(out.alignment_id || out.id || "stairs_core");
    return out;
  }

  function sanitizeDraft() {
    const wc = worldConfig();
    if (!wc) return { removedLegacyRooms: 0, changed: false };
    let removedLegacyRooms = 0;
    (Array.isArray(wc.base_floors) ? wc.base_floors : []).forEach((floor) => {
      if (!floor || typeof floor !== "object") return;
      if (Array.isArray(floor.rooms)) { removedLegacyRooms += floor.rooms.length; delete floor.rooms; }
      if (Array.isArray(floor.entrances) || floor.entrance) {
        floor.entrances = (Array.isArray(floor.entrances) ? floor.entrances : [floor.entrance]).map((item, i) => {
          const portal = normalizePortal(item, "entrance");
          if (portal) portal.id = String(portal.id || `en_${i + 1}`);
          return portal;
        }).filter(Boolean);
        if (floor.entrances.length) floor.entrance = floor.entrances[0];
        else delete floor.entrance;
      }
      if (Array.isArray(floor.stairs)) floor.stairs = floor.stairs.map((item) => normalizePortal(item, "stairs")).filter(Boolean);
    });
    return { removedLegacyRooms, changed: removedLegacyRooms > 0 };
  }

  function validateDraft() {
    const wc = worldConfig();
    if (!wc) return { ok: true, errors: [] };
    const fs = floors(), floorIds = new Set(fs.map((f) => String(f && f.id || ""))), errors = [];
    if (fs.some((f) => f && Array.isArray(f.rooms) && f.rooms.length)) errors.push("base_floors 不得携带 rooms，住所房间必须来自 indoor_zones。");
    for (const floor of fs.filter(Boolean)) {
      const cols = int(floor.grid_cols ?? 16, 16, 6, 64), rows = int(floor.grid_rows ?? 12, 12, 4, 48);
      const outline = floor.shape_cells?.length ? new Set(floor.shape_cells.map(c => c.join(","))) : null;
      const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && (!outline || outline.has(`${x},${y}`));
      const occupied = new Set();
      const portals = [...(floor.entrances ?? (floor.entrance ? [floor.entrance] : [])).map(p => normalizePortal(p, "entrance")), ...(floor.stairs || []).map(p => normalizePortal(p, "stairs"))].filter(Boolean);
      for (const p of portals) {
        for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
          const cell = `${x},${y}`;
          if (!inside(x, y) || occupied.has(cell)) errors.push(`楼层「${floor.name || floor.id}」门梯「${p.label || p.id || p.kind}」越界或重叠。`);
          occupied.add(cell);
        }
      }
    }
    (Array.isArray(wc.indoor_zones) ? wc.indoor_zones : []).forEach((room) => {
      if (!room || typeof room !== "object") return;
      if (room.floor_id && floorIds.size && !floorIds.has(String(room.floor_id))) errors.push(`房间「${room.name || room.id || "未命名"}」引用了不存在的楼层。`);
      const floor = fs.find((f) => String(f && f.id || "") === String(room.floor_id || ""));
      // 与楼层编辑器和后端使用相同网格范围，不按楼层编号或走廊数量限制住所。
      const cols = int(floor?.grid_cols ?? 16, 16, 6, 64), rows = int(floor?.grid_rows ?? 12, 12, 4, 48);
      const name = room.name || room.id || "未命名";
      const metrics = window.LivingWorldFloorEditor?.getRoomInteriorMetrics(floor, room);
      if (room.layout) {
        const { x, y, w, h } = room.layout;
        const left = Math.round(Number(x ?? 0)), top = Math.round(Number(y ?? 0));
        const width = Math.round(Number(w ?? 3)), height = Math.round(Number(h ?? 3));
        if (![left, top, width, height].every(Number.isFinite) || left < 0 || top < 0
            || width < 1 || height < 1 || left + width > cols || top + height > rows) {
          errors.push(`房间「${name}」超出楼层「${floor?.name || room.floor_id || "默认楼层"}」的 ${cols}×${rows} 网格（位置 ${left},${top}；尺寸 ${width}×${height}）。`);
        }
      }
      (Array.isArray(room.furniture) ? room.furniture : []).forEach((item) => {
        const x = Number(item?.x), y = Number(item?.y);
        let w = Math.max(1, Math.round(Number(item?.w) || 1)), h = Math.max(1, Math.round(Number(item?.h) || 1));
        if (Math.abs(Math.round(Number(item?.rot ?? item?.rotation ?? 0) / 90)) % 2 === 1) [w, h] = [h, w];
        const rw = int(room.room_cols ?? 12, 12, 6, 40), rh = int(room.room_rows ?? 10, 10, 6, 30);
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x + w > rw || y + h > rh) {
          errors.push(`房间「${name}」的家具「${item?.name || item?.id || "未命名"}」超出 ${rw}×${rh} 网格（位置 ${x},${y}；占地 ${w}×${h}）。`);
        } else if (metrics) {
          for (let fy = y; fy < y + h; fy++) for (let fx = x; fx < x + w; fx++) {
            if (metrics.doorInfo.clearanceSet.has(`${fx},${fy}`)) errors.push(`房间「${name}」的家具「${item?.name || item?.id || "未命名"}」堵住门前净空。`);
          }
        }
      });
    });
    return { ok: errors.length === 0, errors: [...new Set(errors)] };
  }

  function inferTemplate() {
    const meta = window.pack && window.pack.pack_meta || {};
    const carrier = window.normalizeResidenceCarrier?.(meta.carrier_type) || String(meta.carrier_type || "").trim().toLowerCase();
    if (carrier === "tower") return "fantasy";
    if (Object.hasOwn(TEMPLATE_ROOMS, carrier)) return carrier;
    const text = `${carrier} ${meta.world_style || ""} ${meta.base_name || ""}`.toLowerCase();
    // 优先按 carrier_type 精确匹配，再按文本关键词兜底
    if (carrier === "train" || /train|列车|火车/.test(text)) return "train";
    if (carrier === "airship" || /airship|ship|舰|船|飞空/.test(text)) return "airship";
    if (carrier === "carrier" || /carrier|母舰/.test(text)) return "carrier";
    if (carrier === "rv" || /rv|房车/.test(text)) return "rv";
    if (carrier === "courtyard" || /courtyard|古代|府邸|四合院/.test(text)) return "courtyard";
    if (carrier === "tower" || /tower|fantasy|奇幻|法师|木屋/.test(text)) return "fantasy";
    if (carrier === "villa" || /villa|别墅/.test(text)) return "villa";
    if (carrier === "duplex" || /duplex|复式/.test(text)) return "duplex";
    return "apartment";
  }

  function generateTemplate(template = inferTemplate(), replace = false) {
    const wc = worldConfig();
    if (!wc) return { ok: false, message: "世界包尚未加载。" };
    const key = TEMPLATE_ROOMS[template] ? template : "apartment";
    if (!Array.isArray(wc.indoor_zones)) wc.indoor_zones = [];
    if (replace) wc.indoor_zones = wc.indoor_zones.filter((room) => room && room.locked);

    // 按载体类型分配楼层：单层载体全放首层，多层载体按房间语义分配
    // 变体模板（如 airship_scout）通过前缀匹配到基础载体的楼层规格
    const FLOOR_SPECS = {
      airship: [
        { id: "f_airship_low",  name: "底舱",   level: -1, label: /动力|货仓|物资/ },
        { id: "f_airship_mid",  name: "生活层",  level:  1, label: /生活|医疗|食堂|休息|沙龙|餐厅|客舱/ },
        { id: "f_airship_high", name: "起居层",  level:  2, label: /卧室|套房|书房|储物/ },
        { id: "f_airship_top",  name: "顶舱",   level:  3, label: /舰桥|驾驶|甲板|观景|露台/ }
      ],
      carrier: [
        { id: "f_carrier_low",  name: "动力层",  level: -1, label: /动力|货仓/ },
        { id: "f_carrier_mid",  name: "生活层",  level:  1, label: /生活|医疗|食堂|手术|药房|实验|数据/ },
        { id: "f_carrier_high", name: "起居层",  level:  2, label: /卧室|书房|休息|恢复|值班|会议/ },
        { id: "f_carrier_top",  name: "指挥层",  level:  3, label: /舰桥|甲板|观景|停机|指挥/ }
      ],
      train: [
        { id: "f_train_front", name: "车头区",  level: 1, label: /动力|行李|驾驶/ },
        { id: "f_train_mid",   name: "公共区",  level: 1, label: /餐车|休息|商务|货仓|工具/ },
        { id: "f_train_rear",  name: "卧铺区",  level: 1, label: /卧铺|医疗|观景|守车/ }
      ],
      fantasy: [
        { id: "f_fantasy_low",  name: "塔底",   level:  1, label: /炼金|储藏|起居|厨房|大厅|阵法|草药/ },
        { id: "f_fantasy_high", name: "塔中",   level:  2, label: /卧室|藏书|冥想/ },
        { id: "f_fantasy_top",  name: "塔顶",   level:  3, label: /星象|花圃|露台/ }
      ],
      villa: [
        { id: "f_villa_b1",  name: "地下层",  level: -1, label: /车库|储藏/ },
        { id: "f_villa_1",   name: "1层",    level:  1, label: /玄关|客厅|餐|客卫|庭院|泳池|厨房/ },
        { id: "f_villa_2",   name: "2层",    level:  2, label: /主卧|次卧|书房|主卫/ }
      ],
      duplex: [
        { id: "f_duplex_1", name: "1层", level: 1, label: /玄关|客厅|餐|卫浴|起居|厨房/ },
        { id: "f_duplex_2", name: "2层", level: 2, label: /主卧|次卧|书房|露台|夹层|阳台/ }
      ]
    };
    // 变体模板通过前缀复用父级楼层规格（如 airship_scout → airship）
    const baseKey = key.includes("_") ? key.split("_")[0] : key;

    let targetFloors = [];
    if (FLOOR_SPECS[baseKey]) {
      if (!Array.isArray(wc.base_floors)) wc.base_floors = [];
      FLOOR_SPECS[baseKey].forEach(spec => {
        const existing = wc.base_floors.find(f => f.id === spec.id || (f.level || 1) === spec.level);
        if (!existing) {
          const newFloor = { id: spec.id, name: spec.name, level: spec.level, grid_cols: 16, grid_rows: 12, corridors: [], stairs: [] };
          if (FLOOR_SPECS[baseKey].length > 1) {
            const cor = Array.isArray(newFloor.corridors) && newFloor.corridors[0];
            const sx = cor ? Math.floor(cor.x + (cor.w || 1) / 2) : 7;
            const sy = cor ? cor.y : 5;
            newFloor.stairs = [{ id: ("st_"+spec.id+"_core"), x: sx, y: sy, w: 1, h: 2, kind: "stairs", alignment_id: (key+"_core") }];
          }
          wc.base_floors.push(newFloor);
        }
        const fl = wc.base_floors.find(f => f.id === spec.id || (f.level || 1) === spec.level);
        if (fl && Array.isArray(fl.stairs) && Array.isArray(fl.corridors) && fl.corridors.length) {
          fl.stairs.forEach(st => {
            if (!st) return;
            const inCor = fl.corridors.some(c => st.x >= c.x && st.x < c.x + (c.w||1) && st.y >= c.y && st.y < c.y + (c.h||1));
            if (!inCor) { const c0=fl.corridors[0]; st.x=Math.floor(c0.x+(c0.w||1)/2); st.y=c0.y; }
          });
        }
        targetFloors.push({ ...spec, floorObj: fl });
      });
      wc.base_floors.sort((a, b) => (Number(a.level)||1) - (Number(b.level)||1));
    } else {
      // 单层载体（apartment/courtyard）
      if (!Array.isArray(wc.base_floors)) wc.base_floors = [];
      if (!wc.base_floors.length) {
        wc.base_floors.push({ id: "f_base_1", name: "1层", level: 1, grid_cols: 16, grid_rows: 12, corridors: [{ id: "cor_1", label: "主走廊", x: 0, y: 5, w: 16, h: 2 }], entrance: { x: 0, y: 5, side: "left", label: "主入户大门" }, stairs: [] });
      }
      targetFloors = [{ label: null, floorObj: wc.base_floors[0] }];
    }

    const existing = new Set(wc.indoor_zones.map((room) => String(room && room.name || "")));
    // 房间宽高查表
    const ROOM_SIZES = {
      "玄关": [2,1], "客厅": [4,3], "餐厨": [3,2], "餐厨一体": [3,2], "餐厅": [3,2], "主卧": [3,2], "次卧": [2,2],
      "次卧A": [2,2], "次卧B": [2,2], "书房": [2,2], "卫浴": [2,1], "主卫": [2,1], "客卫": [2,1],
      "阳台": [2,1], "露台": [2,1], "庭院": [3,2], "车库": [3,2], "储藏室": [2,2], "泳池露台": [4,2],
      "正房": [4,3], "东厢房": [3,2], "西厢房": [3,2], "前院": [3,2], "后院": [2,2], "厨房": [2,2],
      "客房": [2,2], "茶室": [2,2], "地窖": [2,2], "藏书室": [2,2],
      "动力能源舱": [3,2], "货仓": [3,2], "生活区": [4,2], "医疗舱": [2,2], "食堂": [3,2],
      "卧室": [2,2], "舰桥": [3,2], "露天甲板": [3,2], "物资舱": [2,2], "休息舱": [2,2], "甲板": [3,2],
      "大厅沙龙": [3,2], "客舱A": [2,2], "客舱B": [2,2], "套房": [3,2], "露天观景台": [3,2],
      "动力舱": [3,2], "驾驶舱": [2,2],
      "停机坪": [4,2], "会议室": [2,2], "卧室区": [3,2], "指挥中心": [3,2],
      "手术室": [3,2], "医疗舱A": [2,2], "医疗舱B": [2,2], "恢复室": [2,2], "药房": [2,2], "值班室": [2,2],
      "实验室A": [3,2], "实验室B": [3,2], "数据室": [2,2], "休息区": [2,2],
      "动力车头": [2,2], "行李车": [2,2], "餐车": [3,2], "公共休息车": [3,2], "卧铺包厢": [2,2],
      "卧铺包厢A": [2,2], "卧铺包厢B": [2,2], "商务休息车": [3,2], "货仓A": [3,2], "货仓B": [3,2],
      "工具车": [2,2], "守车": [2,2], "医疗车": [2,2], "观景尾车": [2,2], "驾驶室": [2,2],
      "起居室": [3,2], "炼金室": [2,2], "星象台": [2,2], "花圃": [2,2],
      "大厅": [4,2], "阵法室": [2,2], "草药园": [3,2], "冥想室": [2,2], "树冠露台": [3,2],
      "驾驶舱": [2,2], "过道": [2,1], "卧铺": [2,2], "储物舱": [2,2], "工作台": [3,2],
      "开放式起居": [4,3], "卧室夹层": [3,2],
    };

    const labeled = window.LivingWorldRooms.labelDefaultRooms(TEMPLATE_ROOMS[key].map(name => ({ name })));
    labeled.forEach(({ name, ...roomFields }, index) => {
      if (existing.has(name)) return;
      // 确定目标楼层
      let floorObj = targetFloors[0].floorObj;
      if (FLOOR_SPECS[baseKey]) {
        for (const spec of targetFloors) {
          if (spec.label && spec.label.test(name)) { floorObj = spec.floorObj; break; }
        }
      }
      if (!floorObj) floorObj = wc.base_floors[0];
      const cols = floorObj.grid_cols || 16;
      const [rw, rh] = ROOM_SIZES[name] || [2, 3];
      // 按楼层内已有房间数量排布位置
      const floorRooms = wc.indoor_zones.filter(z => z.floor_id === floorObj.id).length;
      const perRow = Math.max(1, Math.floor((cols - 2) / (rw + 1)));
      const col = floorRooms % perRow, row = Math.floor(floorRooms / perRow);
      const x = 1 + col * (rw + 1), y = 1 + row * (rh + 1);
      const isNoisy = /动力|车头|炼金|锅炉|机房/.test(name);
      wc.indoor_zones.push({
        id: `z_${Date.now().toString(36)}_${index}`,
        name, attr: `${TEMPLATE_ALIASES[key]}功能区`,
        ...roomFields,
        tags: /卧|睡|书|静|茶/.test(name) ? ["quiet"] : (/社交|客厅|食堂/.test(name) ? ["social"] : []),
        noise_level: isNoisy ? "noisy" : (/卧|睡|书|静|茶|医疗/.test(name) ? "quiet" : "normal"),
        weight: /客厅|主卧|舰桥|正房/.test(name) ? 3 : 2,
        floor_id: floorObj.id, w: rw, h: rh,
        layout: { x: Math.min(x, cols - rw - 1), y: Math.min(y, (floorObj.grid_rows || 12) - rh - 1), w: rw, h: rh },
        furniture: []
      });
    });
    sanitizeDraft();
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    return { ok: true, template: key, count: TEMPLATE_ROOMS[key].length };
  }

  function buildTemplateOptions(selectEl) {
    const rawCarrier = window.pack?.pack_meta?.carrier_type;
    const carrierType = window.normalizeResidenceCarrier?.(rawCarrier) || String(rawCarrier || "apartment").trim().toLowerCase();
    const inferredTemplate = inferTemplate();
    // 每个载体对应一组蓝图键（基础模板 + 变体）
    const CARRIER_TEMPLATES = {
      apartment: ["apartment", "apartment_studio", "apartment_family"],
      courtyard: ["courtyard", "courtyard_study", "courtyard_vault"],
      tower:     ["fantasy", "fantasy_wizard", "fantasy_nature"],
      duplex:    ["duplex", "duplex_loft"],
      villa:     ["villa", "villa_compact", "villa_pool"],
      rv:        ["rv", "rv_workshop"],
      train:     ["train", "train_express", "train_cargo"],
      airship:   ["airship", "airship_scout", "airship_luxury"],
      carrier:   ["carrier", "carrier_medical", "carrier_research"],
    };
    // 匹配当前载体；无匹配时兜底显示 apartment 组
    const keys = CARRIER_TEMPLATES[carrierType] || CARRIER_TEMPLATES.apartment;
    const selected = keys.includes(selectEl.value) ? selectEl.value : keys.includes(inferredTemplate) ? inferredTemplate : keys[0];
    selectEl.innerHTML = "";
    keys.forEach(key => {
      if (!TEMPLATE_ROOMS[key]) return;
      const optEl = document.createElement("option");
      optEl.value = key;
      optEl.textContent = TEMPLATE_ALIASES[key] || key;
      optEl.selected = key === inferredTemplate || key === keys[0];
      selectEl.appendChild(optEl);
    });
    // 确保始终有一个选中项
    selectEl.value = selected;
  }

  function ensureGuide() {
    const host = document.getElementById("baseFloorEditorHost");
    if (!host) return;
    let card = document.querySelector("[data-residence-guide='1']");
    if (!card) {
      card = document.createElement("div"); card.className = "lw-residence-guide"; card.dataset.residenceGuide = "1";
      card.innerHTML = `<strong>住所蓝图增强</strong><span class="lw-residence-guide-text"></span><div class="lw-residence-guide-actions"><select class="lw-residence-template"></select><button type="button" class="primary lw-residence-generate">生成模板</button><button type="button" class="lw-residence-clean">清理并检查</button></div><div class="lw-residence-validation" role="status"></div>`;
      host.parentNode.insertBefore(card, host);
      card.querySelector(".lw-residence-generate").onclick = () => {
        const result = generateTemplate(card.querySelector(".lw-residence-template").value, false);
        if (result.ok && window.LivingWorldFloorEditor) {
          window.LivingWorldFloorEditor.refresh();
          window.LivingWorldFloorEditor.previewRelayout(false);
          window.LivingWorldFloorEditor.applyRelayout();
        }
        refresh();
      };
      card.querySelector(".lw-residence-clean").onclick = () => {
        sanitizeDraft();
        const result = validateDraft();
        const box = card.querySelector(".lw-residence-validation");
        box.textContent = result.ok ? "住所数据检查通过。" : result.errors.join("；");
        box.className = `lw-residence-validation ${result.ok ? "ok" : "error"}`;
      };
      state.mounted = true;
    }
    buildTemplateOptions(card.querySelector(".lw-residence-template"));
  }

  function refresh() {
    ensureGuide();
    const card = document.querySelector("[data-residence-guide='1']");
    if (!card) return;
    const wc = worldConfig(), count = wc && Array.isArray(wc.indoor_zones) ? wc.indoor_zones.length : 0;
    const text = card.querySelector(".lw-residence-guide-text");
    if (text) text.textContent = count ? `当前 ${count} 个房间；保存前自动保护 indoor_zones 唯一来源。` : "当前住所为空，可按载体类型生成可继续编辑的房间模板。";
    const result = validateDraft(), box = card.querySelector(".lw-residence-validation");
    if (box && !box.textContent) { box.textContent = result.ok ? "数据结构待保存前检查。" : result.errors.join("；"); box.className = `lw-residence-validation ${result.ok ? "" : "error"}`; }
  }

  window.LivingWorldStudioResidenceEngine = { sanitizeDraft, validateDraft, generateTemplate, inferTemplate, refresh, init: refresh };
})();

// ========== 住所户型图增强模块 ==========
(function () {
  "use strict";
  const CELL = 34, DEF_COLS = 16, DEF_ROWS = 12;
  
  function worldConfig() { return window.pack?.world_config || null; }
  function getBaseFloors() { const wc = worldConfig(); return Array.isArray(wc?.base_floors) ? wc.base_floors : []; }
  function getIndoorZones() { const wc = worldConfig(); return Array.isArray(wc?.indoor_zones) ? wc.indoor_zones : []; }
  function getCarrierType() { return String(window.pack?.pack_meta?.carrier_type || "apartment").toLowerCase(); }
  function getWorldStyle() { return String(window.pack?.pack_meta?.world_style || "modern").toLowerCase(); }
  
  const BLUEPRINTS = {
    modern_apartment: {
      id: "modern_apartment", label: "现代公寓", carrier: ["apartment"], style: ["modern", "scifi"],
      layoutMode: "grid", levels: 1, density: "medium", wallStyle: "modern", floorStyle: "wood",
      roomTemplates: [
        { name: "玄关", attr: "入户区", tags: [], noise: "normal", w: 2, h: 1, priority: "high", floorHint: 1 },
        { name: "客厅", attr: "会客休闲", tags: ["social"], noise: "normal", w: 4, h: 3, priority: "high", floorHint: 1 },
        { name: "餐厨一体", attr: "烹饪用餐", tags: [], noise: "normal", w: 3, h: 2, priority: "high", floorHint: 1 },
        { name: "主卧", attr: "主人卧室", tags: ["quiet"], noise: "quiet", w: 3, h: 2, priority: "high", floorHint: 1 },
        { name: "次卧", attr: "客房", tags: ["quiet"], noise: "quiet", w: 2, h: 2, priority: "medium", floorHint: 1 },
        { name: "书房", attr: "工作学习", tags: ["scholarly", "quiet"], noise: "quiet", w: 2, h: 2, priority: "medium", floorHint: 1 },
        { name: "卫浴", attr: "盥洗", tags: [], noise: "normal", w: 2, h: 1, priority: "high", floorHint: 1 },
        { name: "阳台", attr: "晾晒观景", tags: ["outdoor"], noise: "normal", w: 2, h: 1, priority: "low", floorHint: 1 }
      ]
    },
    ancient_courtyard: {
      id: "ancient_courtyard", label: "古代四合院", carrier: ["courtyard"], style: ["ancient", "fantasy"],
      layoutMode: "organic", levels: 1, density: "medium", wallStyle: "ancient", floorStyle: "brick",
      roomTemplates: [
        { name: "正房", attr: "主人起居", tags: ["quiet"], noise: "quiet", w: 4, h: 3, priority: "high" },
        { name: "东厢房", attr: "客房", tags: ["quiet"], noise: "quiet", w: 3, h: 2, priority: "medium" },
        { name: "西厢房", attr: "客房", tags: ["quiet"], noise: "quiet", w: 3, h: 2, priority: "medium" },
        { name: "书房", attr: "读书写字", tags: ["scholarly", "quiet"], noise: "quiet", w: 2, h: 2, priority: "medium" }
      ]
    }
  };
  
  function inferBlueprintFromContext() {
    const carrier = getCarrierType(), style = getWorldStyle();
    const blueprints = getFullBlueprintsLibrary();
    for (const bp of Object.values(blueprints)) {
      if (bp.carrier.includes(carrier) && bp.style.includes(style)) return bp;
    }
    for (const bp of Object.values(blueprints)) {
      if (bp.carrier.includes(carrier)) return bp;
    }
    return BLUEPRINTS.modern_apartment;
  }

  function renderDoorEnhanced(svg, floor, entrance) {
    if (!entrance || entrance.x === undefined || entrance.y === undefined) return;
    const x = entrance.x * CELL, y = entrance.y * CELL;
    const vertical = !entrance.side || ["left", "right"].includes(entrance.side);
    const span = Math.max(1, Math.min(8, Number(entrance.span ?? (vertical ? entrance.h : entrance.w)) || 1));
    const w = (vertical ? 1 : span) * CELL, h = (vertical ? span : 1) * CELL;
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.setAttribute("class", "fe-door-enhanced");
    g.setAttribute("data-door-id", entrance.id || "entrance");
    g.setAttribute("pointer-events", "none");
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x); rect.setAttribute("y", y);
    rect.setAttribute("width", w); rect.setAttribute("height", h);
    rect.setAttribute("fill", "#e8f4f8"); rect.setAttribute("stroke", "#0ea5e9");
    rect.setAttribute("stroke-width", "2"); rect.setAttribute("rx", "4");
    g.appendChild(rect);
    // 开门弧线
    if (!entrance.swing || entrance.swing !== "sliding") {
      const arc = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const side = entrance.side || "left";
      let d = "";
      if (side === "left")        d = `M ${x} ${y + h} A ${w} ${h} 0 0 1 ${x + w} ${y}`;
      else if (side === "right")  d = `M ${x + w} ${y} A ${w} ${h} 0 0 1 ${x} ${y + h}`;
      else if (side === "top")    d = `M ${x} ${y} A ${w} ${h} 0 0 1 ${x + w} ${y + h}`;
      else                        d = `M ${x + w} ${y + h} A ${w} ${h} 0 0 1 ${x} ${y}`;
      arc.setAttribute("d", d); arc.setAttribute("fill", "none");
      arc.setAttribute("stroke", "#0ea5e9"); arc.setAttribute("stroke-width", "1");
      arc.setAttribute("stroke-dasharray", "3,2"); arc.setAttribute("opacity", "0.5");
      g.appendChild(arc);
    }
    const lbl = document.createElementNS("http://www.w3.org/2000/svg", "text");
    lbl.setAttribute("x", x + w / 2); lbl.setAttribute("y", y + h / 2);
    lbl.setAttribute("text-anchor", "middle"); lbl.setAttribute("dominant-baseline", "middle");
    lbl.setAttribute("font-size", "11"); lbl.setAttribute("fill", "#0369a1");
    lbl.textContent = "门"; g.appendChild(lbl); svg.appendChild(g);
  }

  function renderStairsEnhanced(svg, floor, stairs) {
    if (!Array.isArray(stairs)) return;
    stairs.forEach(st => {
      if (!st || st.x === undefined || st.y === undefined) return;
      const x = st.x * CELL, y = st.y * CELL;
      const w = (st.w || 1) * CELL, h = (st.h || 1) * CELL;
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "fe-stairs-enhanced");
      g.setAttribute("data-stair-id", st.id || "");
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", x); rect.setAttribute("y", y);
      rect.setAttribute("width", w); rect.setAttribute("height", h);
      rect.setAttribute("fill", "#fef3c7"); rect.setAttribute("stroke", "#f59e0b");
      rect.setAttribute("stroke-width", "2"); rect.setAttribute("rx", "4");
      g.appendChild(rect);
      // 踏步线
      const steps = Math.max(3, Math.min(6, Math.round(h / 8)));
      for (let i = 1; i < steps; i++) {
        const ly = y + (h / steps) * i;
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", x); line.setAttribute("y1", ly);
        line.setAttribute("x2", x + w); line.setAttribute("y2", ly);
        line.setAttribute("stroke", "#d97706"); line.setAttribute("stroke-width", "1");
        line.setAttribute("opacity", "0.5"); g.appendChild(line);
      }
      const arrow = document.createElementNS("http://www.w3.org/2000/svg", "text");
      arrow.setAttribute("x", x + w / 2); arrow.setAttribute("y", y + h / 2);
      arrow.setAttribute("text-anchor", "middle"); arrow.setAttribute("dominant-baseline", "middle");
      arrow.setAttribute("font-size", "16"); arrow.setAttribute("fill", "#92400e");
      arrow.textContent = "↕"; g.appendChild(arrow); svg.appendChild(g);
    });
  }

  function refreshVisualEnhancements() {
    const svg = document.querySelector(".fe-svg");
    if (!svg) return;
    svg.querySelectorAll(".fe-door-enhanced, .fe-stairs-enhanced").forEach(el => el.remove());
    const floors = getBaseFloors();
    if (!floors.length) return;
    const floorIdx = (typeof window.LivingWorldFloorEditor?.getFloorIndex === "function")
      ? window.LivingWorldFloorEditor.getFloorIndex() : 0;
    const floor = floors[Math.max(0, Math.min(floors.length - 1, floorIdx))];
    if (!floor) return;
    for (const entrance of floor.entrances ?? (floor.entrance ? [floor.entrance] : [])) renderDoorEnhanced(svg, floor, entrance);
    if (Array.isArray(floor.stairs)) renderStairsEnhanced(svg, floor, floor.stairs);
  }

  function init() {
    console.log("[LivingWorldStudioResidenceEnhanced] 住所户型图增强模块已加载");
  }

  function getFullBlueprintsLibrary() {
    return {
      ...BLUEPRINTS,
      modern_duplex: {
        id: "modern_duplex", label: "现代复式", carrier: ["apartment"], style: ["modern"],
        layoutMode: "grid", levels: 2, density: "medium", wallStyle: "modern", floorStyle: "wood",
        roomTemplates: [
          { name: "玄关", attr: "入户区", tags: [], noise: "normal", w: 2, h: 1, priority: "high", floorHint: 1 },
          { name: "客厅", attr: "会客休闲", tags: ["social"], noise: "normal", w: 4, h: 3, priority: "high", floorHint: 1 },
          { name: "餐厨", attr: "烹饪用餐", tags: [], noise: "normal", w: 3, h: 2, priority: "high", floorHint: 1 },
          { name: "客卫", attr: "公共卫浴", tags: [], noise: "normal", w: 2, h: 1, priority: "high", floorHint: 1 },
          { name: "主卧", attr: "主人卧室", tags: ["quiet"], noise: "quiet", w: 3, h: 2, priority: "high", floorHint: 2 },
          { name: "次卧", attr: "客房", tags: ["quiet"], noise: "quiet", w: 2, h: 2, priority: "medium", floorHint: 2 },
          { name: "书房", attr: "工作学习", tags: ["scholarly", "quiet"], noise: "quiet", w: 2, h: 2, priority: "medium", floorHint: 2 },
          { name: "阳台", attr: "晾晒观景", tags: ["outdoor"], noise: "normal", w: 2, h: 1, priority: "low", floorHint: 2 }
        ]
      },
      airship: {
        id: "airship", label: "飞空艇/舰船", carrier: ["airship", "carrier"], style: ["modern", "scifi"],
        layoutMode: "organic", levels: 4, density: "high", wallStyle: "metal", floorStyle: "metal",
        roomTemplates: [
          { name: "动力舱", attr: "引擎", tags: [], noise: "noisy", w: 3, h: 2, priority: "high", floorHint: -1 },
          { name: "生活舱", attr: "起居", tags: ["social"], noise: "normal", w: 4, h: 2, priority: "high", floorHint: 1 },
          { name: "卧室A", attr: "休息", tags: ["quiet"], noise: "quiet", w: 2, h: 2, priority: "high", floorHint: 2 },
          { name: "舰桥", attr: "指挥", tags: [], noise: "normal", w: 3, h: 2, priority: "high", floorHint: 3 }
        ]
      },
      train: {
        id: "train", label: "长途列车", carrier: ["train"], style: ["modern"],
        layoutMode: "grid", levels: 1, density: "high", wallStyle: "metal", floorStyle: "metal",
        roomTemplates: [
          { name: "车头", attr: "驾驶", tags: [], noise: "noisy", w: 2, h: 2, priority: "high", floorHint: 1 },
          { name: "餐车", attr: "用餐", tags: ["social"], noise: "normal", w: 3, h: 2, priority: "high", floorHint: 1 },
          { name: "卧铺A", attr: "卧铺", tags: ["quiet"], noise: "quiet", w: 2, h: 2, priority: "high", floorHint: 1 }
        ]
      },
      fantasy: {
        id: "fantasy", label: "奇幻住所", carrier: ["tower"], style: ["fantasy"],
        layoutMode: "organic", levels: 3, density: "medium", wallStyle: "stone", floorStyle: "stone",
        roomTemplates: [
          { name: "炼金室", attr: "实验", tags: [], noise: "noisy", w: 2, h: 2, priority: "medium", floorHint: 1 },
          { name: "起居室", attr: "起居", tags: ["social"], noise: "normal", w: 3, h: 2, priority: "high", floorHint: 2 },
          { name: "星象台", attr: "观星", tags: ["outdoor"], noise: "normal", w: 2, h: 2, priority: "low", floorHint: 3 }
        ]
      }
    };
  }

  const FLOOR_LEVEL_KEYWORDS = {
    basement: ["地下", "地窖", "底层", "仓库", "车库", "储藏"],
    ground: ["一层", "首层", "玄关", "客厅", "大厅"],
    top: ["顶层", "屋顶", "甲板", "舰桥", "星象台", "露台"],
    lowfloor: ["能源", "动力", "引擎", "工坊"],
    highfloor: ["卧室", "书房", "休息", "静室"]
  };

  function inferRoomFloorLevel(roomName, roomAttr, roomTags) {
    const text = `${roomName} ${roomAttr || ""}`.toLowerCase();
    if (FLOOR_LEVEL_KEYWORDS.basement.some(k => text.includes(k))) return -1;
    if (FLOOR_LEVEL_KEYWORDS.top.some(k => text.includes(k))) return 999;
    if (FLOOR_LEVEL_KEYWORDS.ground.some(k => text.includes(k))) return 1;
    if (FLOOR_LEVEL_KEYWORDS.lowfloor.some(k => text.includes(k))) return 0;
    if (FLOOR_LEVEL_KEYWORDS.highfloor.some(k => text.includes(k))) return 2;
    return 1;
  }

  function generateRoomsFromBlueprint(blueprintId) {
    const allBlueprints = getFullBlueprintsLibrary();
    const blueprint = allBlueprints[blueprintId] || allBlueprints.modern_apartment;
    const wc = worldConfig();
    if (!wc) return false;

    // 确保 base_floors 和 indoor_zones 存在
    if (!Array.isArray(wc.base_floors) || !wc.base_floors.length) {
      wc.base_floors = [{ id: "f_base_1", name: "1层", level: 1, grid_cols: DEF_COLS, grid_rows: DEF_ROWS, corridors: [], stairs: [] }];
    }
    if (!Array.isArray(wc.indoor_zones)) wc.indoor_zones = [];

    const zones = wc.indoor_zones;
    const existingNames = new Set(zones.map(z => z.name));
    const roomsByLevel = {};

    const labeled = window.LivingWorldRooms.labelDefaultRooms(blueprint.roomTemplates.map(tmpl => ({ ...tmpl })));
    labeled.forEach(tmpl => {
      if (existingNames.has(tmpl.name)) return;
      const level = tmpl.room_function === "entryway" ? 1 : (tmpl.floorHint ?? inferRoomFloorLevel(tmpl.name, tmpl.attr, tmpl.tags));
      if (!roomsByLevel[level]) roomsByLevel[level] = [];
      roomsByLevel[level].push(tmpl);
    });

    const levels = Object.keys(roomsByLevel).map(Number).sort((a, b) => a - b);

    levels.forEach(level => {
      let floor = wc.base_floors.find(f => (f.level || 1) === level);
      if (!floor) {
        const absLevel = Math.abs(level);
        const isB = level < 0;
        floor = {
          id: `f_gen_${isB ? "b" + absLevel : level}_${Date.now().toString(36)}`,
          name: isB ? `地下${absLevel}层` : `${level}层`,
          level: level,
          grid_cols: DEF_COLS,
          grid_rows: DEF_ROWS,
          corridors: [],
          stairs: [{ id: `st_gen_${level}_${Date.now().toString(36)}`, x: 7, y: 5, w: 1, h: 2, kind: "stairs", alignment_id: `${blueprintId}_core` }]
        };
        wc.base_floors.push(floor);
        wc.base_floors.sort((a, b) => (a.level || 1) - (b.level || 1));
      }

      roomsByLevel[level].forEach((tmpl, idx) => {
        const floorRooms = zones.filter(z => z.floor_id === floor.id).length;
        const perRow = Math.max(1, Math.floor((DEF_COLS - 2) / ((tmpl.w || 3) + 1)));
        const col = floorRooms % perRow, row = Math.floor(floorRooms / perRow);
        const x = 1 + col * ((tmpl.w || 3) + 1);
        const y = 1 + row * ((tmpl.h || 3) + 1);
        zones.push({
          id: `z_gen_${level}_${idx}_${Date.now().toString(36)}`,
          name: tmpl.name,
          room_function: tmpl.room_function, room_owner_mode: tmpl.room_owner_mode, room_owner_name: tmpl.room_owner_name,
          attr: tmpl.attr || "",
          tags: Array.isArray(tmpl.tags) ? [...tmpl.tags] : [],
          noise_level: tmpl.noise || "normal",
          weight: tmpl.priority === "high" ? 3 : (tmpl.priority === "low" ? 1 : 2),
          floor_id: floor.id,
          w: tmpl.w || 3,
          h: tmpl.h || 3,
          layout: { x: Math.min(x, DEF_COLS - (tmpl.w || 3) - 1), y: Math.min(y, DEF_ROWS - (tmpl.h || 3) - 1), w: tmpl.w || 3, h: tmpl.h || 3 },
          furniture: []
        });
      });
    });

    wc.indoor_zones = zones;
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    return true;
  }

  function validateResidenceDraft() {
    const wc = worldConfig();
    if (!wc) return { ok: false, errors: ["世界配置缺失"] };
    
    const errors = [];
    const floors = Array.isArray(wc.base_floors) ? wc.base_floors : [];
    const zones = Array.isArray(wc.indoor_zones) ? wc.indoor_zones : [];
    
    floors.forEach((fl, idx) => {
      if (Array.isArray(fl.rooms) && fl.rooms.length > 0) {
        errors.push(`第 ${idx + 1} 层 base_floors[].rooms 应为空，所有房间应在 indoor_zones`);
      }
    });
    
    const validFloorIds = new Set(floors.map(f => f.id));
    zones.forEach(z => {
      if (z.floor_id && !validFloorIds.has(z.floor_id)) {
        errors.push(`房间 "${z.name}" 的 floor_id 无效`);
      }
    });
    
    return { ok: errors.length === 0, errors };
  }



  function generateOutlineCells(shapeKind, cols, rows, variant = 0) {
    const sk = String(shapeKind || "rect").trim().toLowerCase();
    const v = ((Number(variant) || 0) % 3 + 3) % 3;
    if (sk === "rect" && v === 0) return null;
    const cells = [];
    if (sk === "rect" || sk === "apartment" || sk === "duplex" || sk === "villa") {
      // L 形或凹凸精装户型轮廓
      if (v === 0) return null;
      const cutW = Math.max(2, Math.floor(cols * (v === 1 ? 0.34 : 0.28)));
      const cutH = Math.max(2, Math.floor(rows * (v === 1 ? 0.38 : 0.34)));
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (v === 1 && x >= cols - cutW && y < cutH) continue;
          if (v === 2 && x < cutW && y >= rows - cutH) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "courtyard") {
      // 回字四合院 / 二进合院 / 游廊小院（保留中庭空白）
      const mx1 = Math.max(3, Math.floor(cols * (v === 1 ? 0.28 : 0.33)));
      const mx2 = Math.min(cols - 4, cols - mx1 - 1);
      const my1 = Math.max(3, Math.floor(rows * (v === 2 ? 0.26 : 0.33)));
      const my2 = Math.min(rows - 4, rows - my1 - 1);
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (x >= mx1 && x <= mx2 && y >= my1 && y <= my2) continue;
          if (v === 2 && (y === 0 || y === rows - 1) && (x < 2 || x >= cols - 2)) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "octagon" || sk === "tower" || sk === "fantasy") {
      // 圆形/八角法师塔或林间异形木屋
      if (v === 2) {
        // 凹凸木屋+前院露台轮廓
        for (let y = 0; y < rows; y += 1) {
          for (let x = 0; x < cols; x += 1) {
            if ((x < 2 || x >= cols - 2) && y < 2) continue;
            cells.push([x, y]);
          }
        }
        return cells;
      }
      const cut = Math.max(1, Math.floor(Math.min(cols, rows) / (v === 1 ? 3.2 : 3.8)));
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if ((x + y < cut) || ((cols - 1 - x) + y < cut) || (x + (rows - 1 - y) < cut) || ((cols - 1 - x) + (rows - 1 - y) < cut)) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "fuselage" || sk === "airship") {
      const cx = (cols - 1) / 2, cy = (rows - 1) / 2;
      const rx = Math.max(2, cols / 2), ry = Math.max(2, rows / 2);
      const xFactor = v === 1 ? 0.82 : (v === 2 ? 0.96 : 0.88);
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const nx = (x - cx) / rx, ny = (y - cy) / ry;
          if (nx * nx * xFactor + ny * ny * 1.05 <= 1.0) cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "carrier") {
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const taper = v === 1 ? 3 : 2;
          if (x < taper && (y === 0 || y === rows - 1)) continue;
          if (x >= cols - (v === 2 ? 2 : 1) && (y === 0 || y === rows - 1)) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "rv") {
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (x === cols - 1 && (y === 0 || y === rows - 1)) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    if (sk === "train") {
      // 多节车厢：车厢连接处收窄 1 格形成真列车轮廓
      const segLen = Math.max(6, Math.floor(cols / 3));
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (x === 0 && (y === 0 || y === rows - 1)) continue;
          if (x > 2 && x < cols - 2 && x % segLen === 0 && (y === 0 || y === rows - 1)) continue;
          cells.push([x, y]);
        }
      }
      return cells;
    }
    return null;
  }

  function getResidenceEnvironmentState() {
    const mapEngine = window.LivingWorldStudioMapEngine;
    const view = mapEngine.getVisualState();
    const meta = window.pack?.pack_meta || {};
    const carrier = String(meta.carrier_type || "apartment").toLowerCase();
    const style = String(meta.world_style || "modern").toLowerCase();
    const geography = mapEngine.readTerrainGeography(window.pack);
    return {
      carrier, style, geography,
      theme: view.theme,
      season: view.season,
      hour: view.hour,
      night: view.light.night,
      lightColor: view.light.color,
      lightOpacity: view.light.opacity,
      lampColor: view.light.lampColor,
      quality: view.quality,
      colors: view.colors
    };
  }

  window.LivingWorldStudioResidenceEnhanced = {
    init,
    inferBlueprintFromContext,
    refreshVisualEnhancements,
    getFullBlueprintsLibrary,
    generateRoomsFromBlueprint,
    inferRoomFloorLevel,
    validateResidenceDraft,
    generateOutlineCells,
    getResidenceEnvironmentState,
    BLUEPRINTS
  };
})();

