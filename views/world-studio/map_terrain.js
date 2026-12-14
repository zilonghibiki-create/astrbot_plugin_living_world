// ---------- views/world-studio/map_terrain.js ----------
(function () {
  "use strict";

  const WORLD_TERRAIN_DEFS = {
    mountain: { label: "山脉", shape: "polygon", width: 22, unbuildable: true, swatch: "#78716c" },
    ocean: { label: "海洋", shape: "polygon", width: 24, unbuildable: true, swatch: "#1e40af" },
    river: { label: "大河", shape: "polyline", width: 18, unbuildable: true, swatch: "#0ea5e9" },
    lake: { label: "湖泊", shape: "polygon", width: 20, unbuildable: true, swatch: "#38bdf8" },
    forest: { label: "森林", shape: "polygon", width: 20, unbuildable: false, swatch: "#22c55e" },
    grassland: { label: "草原", shape: "polygon", width: 20, unbuildable: false, swatch: "#84cc16" },
    wetland: { label: "湿地/沼泽", shape: "polygon", width: 18, unbuildable: false, swatch: "#14b8a6" },
    desert: { label: "沙漠", shape: "polygon", width: 20, unbuildable: false, swatch: "#fbbf24" },
    hill: { label: "丘陵", shape: "polygon", width: 18, unbuildable: false, swatch: "#a3a380" },
    cloud_sea: { label: "空岛云海", shape: "polygon", width: 24, unbuildable: true, swatch: "#cbd5e1" },
    deep_space: { label: "星际深空", shape: "polygon", width: 24, unbuildable: false, swatch: "#312e81" },
    sky_island: { label: "浮空岛", shape: "polygon", width: 24, unbuildable: false, swatch: "#619982" },
    star_region: { label: "星区", shape: "polygon", width: 24, unbuildable: false, swatch: "#8d8de1" },
    snowfield: { label: "雪原", shape: "polygon", width: 24, unbuildable: false, swatch: "#d7efff" }
  };
  const BRUSHES = { mountain: "抬高成山", ocean: "压低成海", forest: "刷森林", desert: "刷沙漠", snowfield: "刷雪原", river: "画河流" };
  const STORED_TERRAIN_KINDS = { __proto__: null, sky_island: "hill", star_region: "deep_space", snowfield: "grassland" };
  const TERRAIN_NOTE_MARKER = "[LW 地貌 v1] ";
  const LEGACY_WORLD_TERRAIN_IDS = new Set([
    "tr_wiz_cloud", "tr_wiz_mtn", "tr_wiz_riv", "tr_wiz_space", "tr_wiz_forest", "tr_wiz_ocean", "tr_wiz_wetland",
    "tr_d_mtn", "tr_d_riv", "tr_d_lake", "tr_mtn_1", "tr_river_1", "tr_lake_1", "tr_forest_1"
  ]);
  const LOCAL_LANDMARKS = {
    mountain: ["霁石 岚脊 云岭 照雪", "背阴处积雪消融较晚，岩隙可见雪雀。"],
    ocean: ["沧澜 镜潮 碧渊 远汐", "浅滩随潮汐显露，候鸟常沿海湾停歇。"],
    lake: ["苇镜 澄波 月汀 碧潭", "芦苇围着清浅水岸，偶有水鸟掠过。"],
    river: ["银汀 泠溪 回澜 清漪", "浅湾留下细沙与卵石，常可见白鹭涉水。"],
    forest: ["松萝 翠幕 眠鹿 风栖", "林下生着苔藓与蕨类，清晨偶见野鹿。"],
    grassland: ["长风 牧星 青芒 芳野", "风掠过连片草穗，草甸边缘常有云雀起落。"],
    wetland: ["芦影 浮苇 浅汀 烟渚", "雨后水位渐涨，浅汊里的蛙鸣与鸟声此起彼伏。"],
    desert: ["鸣沙 烟脊 金汀 赤纹", "风扫过细碎沙脊，入夜偶见小型蜥蜴。"],
    hill: ["风丘 栎坡 夕岚 叠翠", "缓坡上散生栎树，落叶间可见松鼠藏起的坚果。"],
    cloud_sea: ["叠霞 云汐 流白 风幕", "云层随气流起伏，低层云隙偶尔露出远处的浮岩。"],
    deep_space: ["遥辉 星缕 玄环 微芒", "淡色星云沿尘埃带展开，远处可见疏落的恒星。"],
    snowfield: ["寒镜 白苔 霜澜 静雪", "风在雪面留下细密纹路，偶见雪兔足迹。"],
    sky_island: ["流岚 云栖 浮羽 霞屿", "薄云从浮岩下掠过，崖边常见盘旋的风燕。"],
    star_region: ["紫潮 辉环 静弧 银幕", "稀薄尘埃在恒星光下闪烁，可观测到短暂的光学弧。"]
  };

  const CITY_TERRAIN_DEFS = {
    road:         { label: "街区道路", shape: "polyline", width: 20, unbuildable: true,  swatch: "#94a3b8" },
    river:        { label: "穿城河道", shape: "polyline", width: 26, unbuildable: true,  swatch: "#0284c7" },
    stream:       { label: "清浅小溪", shape: "polyline", width: 13, unbuildable: true,  swatch: "#38bdf8" },
    bridge:       { label: "石桥",     shape: "polyline", width: 20, unbuildable: false, swatch: "#b45309" },
    pond:         { label: "园林池塘", shape: "polygon",  width: 16, unbuildable: true,  swatch: "#7dd3fc" },
    hill:         { label: "缓坡高地", shape: "polygon",  width: 18, unbuildable: false, swatch: "#a8a29e" },
    forest:       { label: "行道林木", shape: "polygon",  width: 18, unbuildable: false, swatch: "#22c55e" },
    garden:       { label: "街角花园", shape: "polygon",  width: 16, unbuildable: false, swatch: "#4ade80" },
    park:         { label: "街心绿地", shape: "polygon",  width: 18, unbuildable: false, swatch: "#16a34a" },
    plaza:        { label: "小广场",   shape: "polygon",  width: 16, unbuildable: false, swatch: "#e2b96f" },
    courtyard:    { label: "庭院",     shape: "polygon",  width: 14, unbuildable: false, swatch: "#c8a97a" },
    well:         { label: "公共水井", shape: "polygon",  width: 10, unbuildable: false, swatch: "#7dd3fc" },
    herb_garden:  { label: "药草园",   shape: "polygon",  width: 14, unbuildable: false, swatch: "#a3e635" },
    ritual_circle:{ label: "仪式圆阵", shape: "polygon",  width: 14, unbuildable: false, swatch: "#c084fc" },
    grove:        { label: "林荫地",   shape: "polygon",  width: 18, unbuildable: false, swatch: "#15803d" },
    bio_dome:     { label: "生态穹顶", shape: "polygon",  width: 18, unbuildable: false, swatch: "#34d399" },
    platform:     { label: "观景台",   shape: "polygon",  width: 14, unbuildable: false, swatch: "#94a3b8" },
    atrium:       { label: "中庭花园", shape: "polygon",  width: 14, unbuildable: false, swatch: "#6ee7b7" },
    tree:         { label: "街角树阵", shape: "polygon",  width: 12, unbuildable: false, swatch: "#86efac" }
  };

  const WATER_KINDS = new Set(["river", "stream", "pond", "lake", "ocean"]);

  const SEASON_PALETTES = {
    spring: {
      name: "春",
      bgTint: "rgba(236, 253, 245, 0.35)",
      meadow: "rgba(134, 239, 172, 0.24)",
      forestFill: "rgba(34, 197, 94, 0.24)",
      forestStroke: "#16a34a",
      forestDot: "rgba(74, 222, 128, 0.55)",
      forestBlossom: "rgba(244, 114, 182, 0.52)",
      grassFill: "rgba(163, 230, 53, 0.20)",
      grassStroke: "#65a30d",
      hillFill: "rgba(163, 210, 120, 0.22)",
      hillStroke: "#65a30d",
      mountainColors: ["rgba(101, 130, 108, 0.26)", "rgba(120, 145, 122, 0.34)", "rgba(148, 163, 145, 0.44)", "rgba(226, 232, 240, 0.58)"],
      mountainStroke: "#4d6b57",
      wetlandFill: "rgba(45, 212, 191, 0.22)",
      wetlandStroke: "#0d9488",
      desertFill: "rgba(253, 224, 138, 0.32)",
      desertStroke: "#d97706",
      waterMain: "#0ea5e9",
      waterLight: "#bae6fd",
      oceanFill: "rgba(30, 64, 175, 0.26)"
    },
    summer: {
      name: "夏",
      bgTint: "rgba(240, 253, 244, 0.28)",
      meadow: "rgba(74, 222, 128, 0.24)",
      forestFill: "rgba(21, 128, 61, 0.28)",
      forestStroke: "#15803d",
      forestDot: "rgba(22, 163, 74, 0.55)",
      forestBlossom: null,
      grassFill: "rgba(132, 204, 22, 0.24)",
      grassStroke: "#4d7c0f",
      hillFill: "rgba(132, 180, 96, 0.24)",
      hillStroke: "#4d7c0f",
      mountainColors: ["rgba(71, 107, 82, 0.28)", "rgba(87, 122, 95, 0.36)", "rgba(120, 140, 122, 0.44)", "rgba(203, 213, 225, 0.45)"],
      mountainStroke: "#3f624d",
      wetlandFill: "rgba(20, 184, 166, 0.24)",
      wetlandStroke: "#0f766e",
      desertFill: "rgba(252, 211, 77, 0.36)",
      desertStroke: "#b45309",
      waterMain: "#0284c7",
      waterLight: "#7dd3fc",
      oceanFill: "rgba(29, 78, 216, 0.28)"
    },
    autumn: {
      name: "秋",
      bgTint: "rgba(255, 251, 235, 0.36)",
      meadow: "rgba(251, 191, 36, 0.20)",
      forestFill: "rgba(217, 119, 6, 0.24)",
      forestStroke: "#b45309",
      forestDot: "rgba(245, 158, 11, 0.52)",
      forestBlossom: "rgba(239, 68, 68, 0.44)",
      grassFill: "rgba(234, 179, 8, 0.20)",
      grassStroke: "#a16207",
      hillFill: "rgba(180, 142, 92, 0.24)",
      hillStroke: "#92400e",
      mountainColors: ["rgba(120, 96, 78, 0.28)", "rgba(146, 112, 82, 0.36)", "rgba(168, 134, 102, 0.45)", "rgba(226, 215, 200, 0.55)"],
      mountainStroke: "#78543a",
      wetlandFill: "rgba(13, 148, 136, 0.22)",
      wetlandStroke: "#115e59",
      desertFill: "rgba(245, 158, 11, 0.32)",
      desertStroke: "#b45309",
      waterMain: "#0369a1",
      waterLight: "#bae6fd",
      oceanFill: "rgba(30, 58, 138, 0.28)"
    },
    winter: {
      name: "冬",
      bgTint: "rgba(241, 245, 249, 0.45)",
      meadow: "rgba(211, 190, 121, 0.25)",
      forestFill: "rgba(24, 92, 59, 0.28)",
      forestStroke: "#175b3b",
      forestDot: "rgba(52, 135, 83, 0.48)",
      forestBlossom: "rgba(235, 244, 250, 0.58)",
      grassFill: "rgba(214, 184, 105, 0.25)",
      grassStroke: "#9a762c",
      hillFill: "rgba(151, 119, 86, 0.25)",
      hillStroke: "#795d43",
      mountainColors: ["rgba(117, 86, 61, 0.30)", "rgba(145, 112, 81, 0.38)", "rgba(202, 210, 215, 0.52)", "rgba(248, 250, 252, 0.82)"],
      mountainStroke: "#70523b",
      wetlandFill: "rgba(71, 132, 128, 0.24)",
      wetlandStroke: "#326d69",
      desertFill: "rgba(226, 211, 179, 0.30)",
      desertStroke: "#a16207",
      waterMain: "#38bdf8",
      waterLight: "#e0f2fe",
      oceanFill: "rgba(30, 64, 175, 0.24)"
    }
  };

  let previewSeason = "auto"; // "auto" | "spring" | "summer" | "autumn" | "winter"

  const editState = {
    world: { active: false, kind: "river", width: 18, name: "", unbuildable: true, draftPts: [], selectedId: null, previewTerrains: null, previewSnapshot: "", brush: "", brushSize: 76 },
    city: { active: false, kind: "road", width: 20, name: "", unbuildable: true, draftPts: [], selectedId: null, previewRoads: null, previewCityName: "", previewSnapshot: "" }
  };

  function calcWorldTerrainPreviewSnapshot() {
    const dims = typeof window.getActiveMapWorldSize === "function" ? window.getActiveMapWorldSize() : { w: 2400, h: 1500 };
    const meta = (window.pack && window.pack.pack_meta) || {};
    const cities = getCityPositionsList().map(c => ({ name: c.name, x: c.x, y: c.y }));
    const terrains = getTerrainsArray("world", false).map(t => ({
      id: t && t.id, kind: t && t.kind, shape: t && t.shape, name: t && t.name,
      width: t && t.width, unbuildable: t && t.unbuildable, points: t && t.points
    }));
    return JSON.stringify({
      w: dims.w, h: dims.h,
      world_style: String(meta.world_style || ""),
      terrain: window.LivingWorldStudioMapEngine?.getState()?.terrain?.signature,
      theme: window.LivingWorldStudioMapEngine?.getVisualState()?.theme,
      cities,
      terrains
    });
  }

  function calcCityRoadsPreviewSnapshot(cityObj) {
    if (!cityObj) return "";
    const terrains = getTerrainsArray("city", false, cityObj).map(t => ({
      id: t && t.id, kind: t && t.kind, shape: t && t.shape,
      width: t && t.width, unbuildable: t && t.unbuildable, points: t && t.points
    }));
    const buildings = (Array.isArray(cityObj.buildings) ? cityObj.buildings : []).map(b => ({
      id: b && b.id, layout: b && b.layout || null, shape_cells: b && b.shape_cells || null
    }));
    return JSON.stringify({
      city: String(cityObj.name || ""),
      grid: cityObj.grid_size,
      terrains,
      buildings
    });
  }

  function invalidateStalePreviews(scope, cityObjOverride = null) {
    if (scope === "world") {
      if (Array.isArray(editState.world.previewTerrains) && editState.world.previewTerrains.length) {
        if (calcWorldTerrainPreviewSnapshot() !== editState.world.previewSnapshot) {
          editState.world.previewTerrains = null;
          editState.world.previewSnapshot = "";
          return true;
        }
      }
      return false;
    }
    if (scope === "city") {
      if (Array.isArray(editState.city.previewRoads) && editState.city.previewRoads.length) {
        const cityObj = cityObjOverride || ((typeof window.getActiveInteriorCityObj === "function") ? window.getActiveInteriorCityObj() : null);
        if (!cityObj || cityObj.name !== editState.city.previewCityName || calcCityRoadsPreviewSnapshot(cityObj) !== editState.city.previewSnapshot) {
          editState.city.previewRoads = null;
          editState.city.previewCityName = "";
          editState.city.previewSnapshot = "";
          return true;
        }
      }
      return false;
    }
    return false;
  }

  function getEffectiveSeason() {
    if (previewSeason && SEASON_PALETTES[previewSeason]) return previewSeason;
    const shared = window.LivingWorldStudioMapEngine?.getVisualState()?.season;
    if (SEASON_PALETTES[shared]) return shared;
    if (shared === "wet" || shared === "dry") return shared === "wet" ? "spring" : "autumn";
    const m = new Date().getMonth() + 1;
    if (m >= 3 && m <= 5) return "spring";
    if (m >= 6 && m <= 8) return "summer";
    if (m >= 9 && m <= 11) return "autumn";
    return "winter";
  }

  function getPalette() {
    return SEASON_PALETTES[getEffectiveSeason()] || SEASON_PALETTES.spring;
  }

  function setPreviewSeason(season) {
    const s = String(season || "auto").toLowerCase();
    previewSeason = (s === "auto" || SEASON_PALETTES[s]) ? s : "auto";
    window.LivingWorldStudioMapEngine?.setSeason(previewSeason);
    const mainSel = document.getElementById("seasonPreviewSelect");
    if (mainSel && mainSel.value !== previewSeason) mainSel.value = previewSeason;
    syncToolbarUi("world");
    syncToolbarUi("city");
    rerenderScopeMap("world");
    rerenderScopeMap("city");
  }

  // 零实时滤镜开销的程序化 Canvas 纸纹 / 星海 / 城内石板纹缓存
  const _texCache = Object.create(null);
  function getProceduralTextureUrl(kind, isDark) {
    const cacheKey = `${kind}_${isDark ? "dark" : "light"}`;
    if (_texCache[cacheKey]) return _texCache[cacheKey];
    try {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext("2d");
      if (!ctx) return "";
      if (kind === "parchment") {
        ctx.fillStyle = isDark ? "#1a2234" : "#f5efe1";
        ctx.fillRect(0, 0, 160, 160);
        for (let i = 0; i < 420; i += 1) {
          const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
          const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
          const px = Math.abs(x) * 160, py = Math.abs(y) * 160;
          ctx.fillStyle = isDark
            ? (i % 2 === 0 ? "rgba(148,163,184,0.035)" : "rgba(15,23,42,0.12)")
            : (i % 2 === 0 ? "rgba(161,130,86,0.055)" : "rgba(255,252,244,0.18)");
          ctx.fillRect(px, py, 2 + (i % 3), 1.5);
        }
        ctx.strokeStyle = isDark ? "rgba(148,163,184,0.04)" : "rgba(146,118,78,0.05)";
        ctx.lineWidth = 0.8;
        for (let row = 16; row < 160; row += 32) {
          ctx.beginPath();
          ctx.moveTo(0, row);
          ctx.quadraticCurveTo(80, row + (row % 64 === 16 ? 3 : -3), 160, row);
          ctx.stroke();
        }
      } else if (kind === "space") {
        ctx.fillStyle = "#0b1121";
        ctx.fillRect(0, 0, 160, 160);
        for (let i = 0; i < 95; i += 1) {
          const px = Math.abs((Math.sin(i * 31.7) * 43758.5453) % 1) * 160;
          const py = Math.abs((Math.sin(i * 59.3) * 19283.123) % 1) * 160;
          const r = (i % 7 === 0) ? 1.5 : 0.85;
          ctx.fillStyle = i % 5 === 0 ? "rgba(147,197,253,0.72)" : (i % 9 === 0 ? "rgba(253,230,138,0.65)" : "rgba(226,232,240,0.48)");
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === "city_stone") {
        ctx.fillStyle = isDark ? "#1e2636" : "#ece7dc";
        ctx.fillRect(0, 0, 160, 160);
        const tileW = 40, tileH = 20;
        for (let ry = 0; ry < 8; ry += 1) {
          const off = (ry % 2) * 20;
          for (let rx = -1; rx < 5; rx += 1) {
            const x = rx * tileW + off, y = ry * tileH;
            const shade = ((rx * 7 + ry * 13) & 3);
            ctx.fillStyle = isDark
              ? (shade === 0 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.05)")
              : (shade === 0 ? "rgba(255,255,255,0.22)" : (shade === 1 ? "rgba(168,155,134,0.09)" : "rgba(120,113,108,0.04)"));
            ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);
            ctx.strokeStyle = isDark ? "rgba(148,163,184,0.09)" : "rgba(148,136,118,0.16)";
            ctx.lineWidth = 0.8;
            ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, tileH - 1);
          }
        }
      }
      const url = c.toDataURL("image/png");
      _texCache[cacheKey] = url;
      return url;
    } catch (_) {
      return "";
    }
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function pseudoRand(seed, idx) {
    const x = Math.sin(seed * 0.001 + idx * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  // ---------- 有机闭合与平滑路径生成 ----------
  function smoothClosedPath(pts) {
    if (!Array.isArray(pts) || pts.length < 3) return "";
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    let d = `M ${m0[0].toFixed(1)} ${m0[1].toFixed(1)}`;
    for (let i = 0; i < n; i += 1) {
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const m = mid(curr, next);
      d += ` Q ${curr[0].toFixed(1)} ${curr[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
    }
    return d + " Z";
  }

  function smoothOpenPath(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return "";
    if (pts.length === 2) {
      return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} L ${pts[1][0].toFixed(1)} ${pts[1][1].toFixed(1)}`;
    }
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
    return d;
  }

  // 道路专用直线路径（不使用曲线，确保端点精确）
  function straightPath(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return "";
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i += 1) {
      d += ` L ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
    }
    return d;
  }

  function appendTerrainDefs(svg) {
    const pal = getPalette();
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = createSvgEl("defs");
      svg.prepend(defs);
    }
    // 清理旧的季节性纹理以实时换色与响应主题切换
    defs.querySelectorAll("[data-lw-seasonal='1']").forEach(el => el.remove());

    const parchUrl = getProceduralTextureUrl("parchment", isDark);
    const spaceUrl = getProceduralTextureUrl("space", true);
    const stoneUrl = getProceduralTextureUrl("city_stone", isDark);

    const patterns = [
      `<pattern id="lwPatParchment" data-lw-seasonal="1" width="160" height="160" patternUnits="userSpaceOnUse">${parchUrl ? `<image href="${parchUrl}" width="160" height="160"/>` : `<rect width="160" height="160" fill="${isDark ? "#1a2234" : "#f5efe1"}"/>`}</pattern>`,
      `<pattern id="lwPatCityStone" data-lw-seasonal="1" width="160" height="160" patternUnits="userSpaceOnUse">${stoneUrl ? `<image href="${stoneUrl}" width="160" height="160"/>` : `<rect width="160" height="160" fill="${isDark ? "#1e2636" : "#ece7dc"}"/>`}</pattern>`,
      `<pattern id="lwPatOcean" data-lw-seasonal="1" width="42" height="22" patternUnits="userSpaceOnUse"><rect width="42" height="22" fill="${pal.oceanFill}"/><path d="M0 11 Q10.5 6 21 11 T42 11" fill="none" stroke="rgba(186,230,253,0.42)" stroke-width="1.3"/><path d="M6 18 Q16 14 26 18" fill="none" stroke="rgba(147,197,253,0.28)" stroke-width="1"/></pattern>`,
      `<pattern id="lwPatLake" data-lw-seasonal="1" width="28" height="16" patternUnits="userSpaceOnUse"><rect width="28" height="16" fill="rgba(56, 189, 248, 0.28)"/><path d="M0 8 Q7 4 14 8 T28 8" fill="none" stroke="rgba(224,242,254,0.55)" stroke-width="1.1"/></pattern>`,
      `<pattern id="lwPatDesert" data-lw-seasonal="1" width="28" height="20" patternUnits="userSpaceOnUse"><rect width="28" height="20" fill="${pal.desertFill}"/><path d="M2 14 Q14 8.5 26 14" fill="none" stroke="rgba(180,83,9,0.24)" stroke-width="1.2"/><circle cx="7" cy="6" r="1" fill="rgba(180,83,9,0.28)"/></pattern>`,
      `<pattern id="lwPatForest" data-lw-seasonal="1" width="26" height="26" patternUnits="userSpaceOnUse"><rect width="26" height="26" fill="${pal.forestFill}"/><circle cx="7" cy="9" r="3.8" fill="${pal.forestDot}" opacity="0.5"/><circle cx="18" cy="18" r="3.2" fill="${pal.forestDot}" opacity="0.45"/>${pal.forestBlossom ? `<circle cx="16" cy="7" r="1.6" fill="${pal.forestBlossom}"/>` : ""}</pattern>`,
      `<pattern id="lwPatGrass" data-lw-seasonal="1" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${pal.grassFill}"/><path d="M5 15 L7 10 M7 15 L9 11 M15 11 L16 7" stroke="${pal.grassStroke}" stroke-opacity="0.30" stroke-width="1.1" stroke-linecap="round"/></pattern>`,
      `<pattern id="lwPatWetland" data-lw-seasonal="1" width="26" height="18" patternUnits="userSpaceOnUse"><rect width="26" height="18" fill="${pal.wetlandFill}"/><path d="M4 13 L4 7 M7 13 L8 6 M17 14 Q20 11 23 14" fill="none" stroke="${pal.wetlandStroke}" stroke-opacity="0.44" stroke-width="1.2"/></pattern>`,
      `<pattern id="lwPatHill" data-lw-seasonal="1" width="32" height="18" patternUnits="userSpaceOnUse"><rect width="32" height="18" fill="${pal.hillFill}"/><path d="M3 13 Q16 3 29 13" fill="none" stroke="${pal.hillStroke}" stroke-opacity="0.36" stroke-width="1.3"/></pattern>`,
      `<pattern id="lwPatCloudSea" data-lw-seasonal="1" width="60" height="36" patternUnits="userSpaceOnUse"><rect width="60" height="36" fill="rgba(226, 232, 240, 0.42)"/><path d="M0 24 Q15 10 30 22 T60 22" fill="rgba(255,255,255,0.55)" stroke="rgba(148,163,184,0.35)" stroke-width="1.2"/></pattern>`,
      `<pattern id="lwPatDeepSpace" data-lw-seasonal="1" width="160" height="160" patternUnits="userSpaceOnUse">${spaceUrl ? `<image href="${spaceUrl}" width="160" height="160"/>` : `<rect width="160" height="160" fill="#0b1121"/>`}</pattern>`,
      `<radialGradient id="lwVisionGrad" data-lw-seasonal="1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000000" stop-opacity="1"/><stop offset="68%" stop-color="#000000" stop-opacity="1"/><stop offset="100%" stop-color="#000000" stop-opacity="0"/></radialGradient>`,
      `<radialGradient id="lwVisionRumoredGrad" data-lw-seasonal="1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000000" stop-opacity="0.62"/><stop offset="65%" stop-color="#000000" stop-opacity="0.44"/><stop offset="100%" stop-color="#000000" stop-opacity="0"/></radialGradient>`,
      `<radialGradient id="lwNebulaPurple" data-lw-seasonal="1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="rgba(139,92,246,0.22)"/><stop offset="100%" stop-color="rgba(139,92,246,0)"/></radialGradient>`,
      `<radialGradient id="lwNebulaCyan" data-lw-seasonal="1" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="rgba(56,189,248,0.18)"/><stop offset="100%" stop-color="rgba(56,189,248,0)"/></radialGradient>`
    ];
    patterns.forEach(raw => {
      const tmp = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      tmp.innerHTML = raw;
      const pNode = tmp.firstElementChild;
      if (pNode) defs.appendChild(pNode);
    });
  }

  function getTerrainsArray(scope, create = false, cityObjOverride = null) {
    if (scope === "world") {
      if (!window.pack || !window.pack.world_config) return [];
      if (create && !Array.isArray(window.pack.world_config.world_terrains)) {
        window.pack.world_config.world_terrains = [];
      }
      return Array.isArray(window.pack.world_config.world_terrains) ? window.pack.world_config.world_terrains : [];
    }
    const cityObj = cityObjOverride || ((typeof window.getActiveInteriorCityObj === "function") ? window.getActiveInteriorCityObj() : null);
    if (!cityObj) return [];
    if (create && !Array.isArray(cityObj.city_terrains)) cityObj.city_terrains = [];
    return Array.isArray(cityObj.city_terrains) ? cityObj.city_terrains : [];
  }

  function getSelectedTerrain(scope) {
    const st = editState[scope];
    if (!st.selectedId) return null;
    const list = getTerrainsArray(scope, false);
    const found = list.find(t => t && t.id === st.selectedId) || null;
    if (!found) st.selectedId = null;
    return found;
  }

  const DANGER_LEVEL_LABELS = {
    peaceful: "安宁（常规）",
    low: "低危（偶有险阻）",
    medium: "中危（需作防备）",
    high: "高危（凶险秘境）",
    forbidden: "禁区（极度危险）"
  };

  function readFeatureNote(terrain) {
    const note = typeof terrain.note === "string" ? terrain.note : "";
    if (note.startsWith(TERRAIN_NOTE_MARKER)) {
      try {
        const data = JSON.parse(note.slice(TERRAIN_NOTE_MARKER.length));
        if (data && typeof data === "object" && !Array.isArray(data)) {
          return {
            kind: Object.hasOwn(WORLD_TERRAIN_DEFS, data.kind) ? data.kind : undefined,
            description: typeof data.description === "string" ? data.description : "",
            legacy_note: typeof data.legacy_note === "string" ? data.legacy_note : undefined,
            event_tags: Array.isArray(data.event_tags) ? data.event_tags.filter(tag => typeof tag === "string") : [],
            danger_level: Object.hasOwn(DANGER_LEVEL_LABELS, data.danger_level) ? data.danger_level : "peaceful",
            lakeCenter: Array.isArray(data.lakeCenter) && data.lakeCenter.length === 2 ? data.lakeCenter : undefined,
            sampled: data.sampled === true,
            brush: data.brush === true,
            show_overlay: data.show_overlay === true ? true : undefined
          };
        }
      } catch (_) { /* 无法识别的旧备注仍按原文保留。 */ }
    }
    const description = typeof terrain.description === "string" && terrain.description.trim() ? terrain.description : note;
    return {
      description,
      legacy_note: note && note !== description ? note : undefined,
      event_tags: Array.isArray(terrain.event_tags) ? terrain.event_tags : [],
      danger_level: Object.hasOwn(DANGER_LEVEL_LABELS, terrain.danger_level) ? terrain.danger_level : "peaceful",
      sampled: terrain.sampled,
      brush: terrain.brush
    };
  }

  function updateFeatureNote(terrain, changes) {
    const note = { ...readFeatureNote(terrain), ...changes };
    const displayKind = note.kind || terrain.kind;
    terrain.kind = STORED_TERRAIN_KINDS[displayKind] || displayKind;
    terrain.note = TERRAIN_NOTE_MARKER + JSON.stringify(note);
    return terrain;
  }

  function rerenderScopeMap(scope) {
    if (scope === "world" && typeof window.renderMap === "function") window.renderMap();
    if (scope === "city" && typeof window.renderCityInterior === "function") window.renderCityInterior();
  }

  // ---------- 1) 世界生态特殊背景 & 城市周边生态基底 ----------
  function getActiveWorldBiomeStyle() {
    const shared = window.LivingWorldStudioMapEngine?.getVisualState()?.theme;
    if (shared) {
      if (shared === "deep_space" || shared === "stellaris_stars") return "deep_space";
      if (shared === "cloud_sea" || shared === "cloud_sky_islands") return "cloud_sea";
      return "normal";
    }
    const meta = (window.pack && window.pack.pack_meta) || {};
    const terrains = getTerrainsArray("world", false);
    const ws = String(meta.world_style || "").toLowerCase();
    if (ws === "scifi" || terrains.some(t => t && t.kind === "deep_space")) return "deep_space";
    if (ws === "steam" || terrains.some(t => t && t.kind === "cloud_sea")) return "cloud_sea";
    return "normal";
  }

  function appendVintageCompassRose(parent, cx, cy, isSpace, isDark) {
    const colMain = isSpace ? "rgba(147,197,253,0.52)" : (isDark ? "rgba(203,213,225,0.42)" : "rgba(120,94,58,0.45)");
    const colSub = isSpace ? "rgba(196,181,253,0.34)" : (isDark ? "rgba(148,163,184,0.28)" : "rgba(146,118,78,0.28)");
    const g = createSvgEl("g", { transform: `translate(${cx}, ${cy})`, "pointer-events": "none" });
    g.appendChild(createSvgEl("circle", { cx: 0, cy: 0, r: 54, fill: "none", stroke: colMain, "stroke-width": 1.2 }));
    g.appendChild(createSvgEl("circle", { cx: 0, cy: 0, r: 47, fill: "none", stroke: colSub, "stroke-width": 0.9, "stroke-dasharray": "3 4" }));
    // 次方位暗芒
    [45, 135, 225, 315].forEach(deg => {
      const rad = (deg * Math.PI) / 180;
      const tipX = Math.cos(rad) * 34, tipY = Math.sin(rad) * 34;
      const lRad = ((deg - 18) * Math.PI) / 180, rRad = ((deg + 18) * Math.PI) / 180;
      g.appendChild(createSvgEl("polygon", {
        points: `0,0 ${(Math.cos(lRad) * 9).toFixed(1)},${(Math.sin(lRad) * 9).toFixed(1)} ${tipX.toFixed(1)},${tipY.toFixed(1)} ${(Math.cos(rRad) * 9).toFixed(1)},${(Math.sin(rRad) * 9).toFixed(1)}`,
        fill: colSub
      }));
    });
    // 主方位四芒星
    [[0, -50], [50, 0], [0, 50], [-50, 0]].forEach(([tx, ty], i) => {
      const a1 = ((i * 90 - 90 - 20) * Math.PI) / 180;
      const a2 = ((i * 90 - 90 + 20) * Math.PI) / 180;
      g.appendChild(createSvgEl("polygon", {
        points: `0,0 ${(Math.cos(a1) * 11).toFixed(1)},${(Math.sin(a1) * 11).toFixed(1)} ${tx},${ty}`,
        fill: colMain
      }));
      g.appendChild(createSvgEl("polygon", {
        points: `0,0 ${(Math.cos(a2) * 11).toFixed(1)},${(Math.sin(a2) * 11).toFixed(1)} ${tx},${ty}`,
        fill: colSub
      }));
    });
    g.appendChild(createSvgEl("circle", { cx: 0, cy: 0, r: 5.5, fill: colMain }));
    [["N", 0, -59], ["S", 0, 68], ["W", -64, 4], ["E", 64, 4]].forEach(([ch, x, y]) => {
      const t = createSvgEl("text", { x, y, "font-size": 11, "font-weight": 800, fill: colMain, "text-anchor": "middle", "font-family": "Georgia, serif" });
      t.textContent = ch;
      g.appendChild(t);
    });
    parent.appendChild(g);
  }

  function renderWorldBiomeBackdrop(svg, dims) {
    const pal = getPalette();
    const biome = getActiveWorldBiomeStyle();
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const bgLayer = createSvgEl("g", { class: "lw-biome-backdrop", "pointer-events": "none" });
    if (biome === "deep_space") {
      bgLayer.appendChild(createSvgEl("rect", {
        x: -200, y: -200, width: dims.w + 400, height: dims.h + 400,
        fill: "url(#lwPatDeepSpace)"
      }));
      bgLayer.appendChild(createSvgEl("ellipse", {
        cx: dims.w * 0.65, cy: dims.h * 0.42, rx: dims.w * 0.30, ry: dims.h * 0.20,
        fill: "url(#lwNebulaPurple)"
      }));
      bgLayer.appendChild(createSvgEl("ellipse", {
        cx: dims.w * 0.30, cy: dims.h * 0.68, rx: dims.w * 0.24, ry: dims.h * 0.16,
        fill: "url(#lwNebulaCyan)"
      }));
      bgLayer.appendChild(createSvgEl("path", {
        d: `M ${dims.w * 0.12} ${dims.h * 0.85} Q ${dims.w * 0.50} ${dims.h * 0.20} ${dims.w * 0.90} ${dims.h * 0.55}`,
        fill: "none", stroke: "rgba(148, 163, 184, 0.24)", "stroke-width": 14, "stroke-dasharray": "4 14"
      }));
    } else if (biome === "cloud_sea") {
      bgLayer.appendChild(createSvgEl("rect", {
        x: -200, y: -200, width: dims.w + 400, height: dims.h + 400,
        fill: "url(#lwPatParchment)"
      }));
      bgLayer.appendChild(createSvgEl("rect", {
        x: -200, y: -200, width: dims.w + 400, height: dims.h + 400,
        fill: isDark ? "rgba(30, 58, 138, 0.24)" : "rgba(224, 242, 254, 0.42)"
      }));
      for (let i = 0; i < 6; i += 1) {
        const cy = dims.h * (0.18 + i * 0.15);
        bgLayer.appendChild(createSvgEl("path", {
          d: `M -100 ${cy} Q ${dims.w * 0.3} ${cy - 45} ${dims.w * 0.6} ${cy + 25} T ${dims.w + 150} ${cy - 10}`,
          fill: "none", stroke: isDark ? "rgba(203, 213, 225, 0.16)" : "rgba(255, 255, 255, 0.68)", "stroke-width": 36 + (i % 2) * 18, "stroke-linecap": "round"
        }));
      }
    } else {
      // 文明6羊皮纸战略海图基底
      bgLayer.appendChild(createSvgEl("rect", {
        x: -200, y: -200, width: dims.w + 400, height: dims.h + 400,
        fill: "url(#lwPatParchment)"
      }));
      bgLayer.appendChild(createSvgEl("rect", {
        x: -200, y: -200, width: dims.w + 400, height: dims.h + 400,
        fill: pal.bgTint, opacity: isDark ? "0.22" : "0.45"
      }));
      // 淡雅海图经纬航向装饰线
      const latCol = isDark ? "rgba(148,163,184,0.09)" : "rgba(146,118,78,0.12)";
      for (let x = 240; x < dims.w; x += 360) {
        bgLayer.appendChild(createSvgEl("line", { x1: x, y1: 24, x2: x, y2: dims.h - 24, stroke: latCol, "stroke-width": 0.9, "stroke-dasharray": "6 8" }));
      }
      for (let y = 220; y < dims.h; y += 300) {
        bgLayer.appendChild(createSvgEl("line", { x1: 24, y1: y, x2: dims.w - 24, y2: y, stroke: latCol, "stroke-width": 0.9, "stroke-dasharray": "6 8" }));
      }
      // 柔和自然草甸起伏色块（若已挂载自定义底图则跳过，保持高清底图干净完整）
    if (!window.LivingWorldStudioMapEngine?.activeBackdropRef()) {
        for (let i = 0; i < 8; i += 1) {
          const rx = dims.w * (0.12 + ((i * 0.23) % 0.78));
          const ry = dims.h * (0.16 + ((i * 0.31) % 0.70));
          bgLayer.appendChild(createSvgEl("ellipse", {
            cx: rx, cy: ry, rx: 220 + (i % 3) * 70, ry: 130 + (i % 2) * 55,
            fill: i % 2 === 0 ? pal.meadow : pal.hillFill,
            "fill-opacity": isDark ? 0.18 : 0.34
          }));
        }
      }
    }
    // 复古海图双线边框与罗盘玫瑰
    const borderCol = biome === "deep_space" ? "rgba(147,197,253,0.25)" : (isDark ? "rgba(148,163,184,0.22)" : "rgba(146,118,78,0.28)");
    bgLayer.appendChild(createSvgEl("rect", { x: 18, y: 18, width: dims.w - 36, height: dims.h - 36, fill: "none", stroke: borderCol, "stroke-width": 1.6 }));
    bgLayer.appendChild(createSvgEl("rect", { x: 25, y: 25, width: dims.w - 50, height: dims.h - 50, fill: "none", stroke: borderCol, "stroke-width": 0.8 }));
    appendVintageCompassRose(bgLayer, Math.max(120, dims.w - 118), Math.max(120, dims.h - 118), biome === "deep_space", isDark);
    svg.appendChild(bgLayer);
  }

  function renderCityEcologicalBases(svg) {
    const cities = (window.pack && window.pack.world_config && window.pack.world_config.cities) || [];
    if (!cities.length) return;
    const biome = getActiveWorldBiomeStyle();
    if (biome === "deep_space") return;
    const pal = getPalette();
    const layer = createSvgEl("g", { class: "lw-city-eco-base", "pointer-events": "none" });

    cities.forEach(c => {
      const p = typeof window.getDisplayNodePos === "function" ? window.getDisplayNodePos(c.name) : c.pos;
      if (!p) return;
      const sd = hashSeed(c.name);
      const lobes = 7;
      const pts = [];
      const baseR = 115 + (sd % 30);
      for (let i = 0; i < lobes; i += 1) {
        const ang = (i / lobes) * Math.PI * 2;
        const r = baseR * (0.82 + pseudoRand(sd, i) * 0.36);
        pts.push([p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r * 0.85]);
      }
      const clim = String(c.climate || "temperate");
      const baseFill = clim === "arid_desert" ? pal.desertFill : (clim === "coastal" || clim === "tropical_coastal" ? pal.wetlandFill : pal.meadow);
      layer.appendChild(createSvgEl("path", {
        d: smoothClosedPath(pts),
        fill: baseFill,
        stroke: "none"
      }));

      // 周边疏林/缓丘/浅滩点缀
      for (let k = 0; k < 5; k += 1) {
        const ang = pseudoRand(sd + 77, k) * Math.PI * 2;
        const dist = 54 + pseudoRand(sd + 31, k) * 58;
        const dx = p.x + Math.cos(ang) * dist;
        const dy = p.y + Math.sin(ang) * dist * 0.85;
        if (k % 2 === 0) {
          layer.appendChild(createSvgEl("circle", { cx: dx, cy: dy, r: 5 + (k % 3), fill: pal.forestDot, opacity: "0.65" }));
        } else {
          layer.appendChild(createSvgEl("path", {
            d: `M ${dx - 11} ${dy + 3} Q ${dx} ${dy - 7} ${dx + 11} ${dy + 3}`,
            fill: "none", stroke: pal.hillStroke, "stroke-width": 1.4, "stroke-opacity": "0.35"
          }));
        }
      }
    });
    svg.appendChild(layer);
  }

  function renderSpecialCityLandings(layer, dims, biome, terrains) {
    if (biome !== 'deep_space') return;
    const cities = window.pack?.world_config?.cities || [];
    const covered = (terrains || []).filter(t => t && Array.isArray(t.points) && t.points.length >= 3);
    cities.forEach(city => {
      const position = window.getDisplayNodePos?.(city.name) || city.pos;
      if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
      if (window.getMapCityKnowledge?.(city) === 'unknown') return;
      const inFeature = covered.some(feature => pointInPolygon(position.x, position.y, feature.points));
      if (inFeature) return;
      const seed = hashSeed(`${biome}:${city.name}`);
      {
        const radius = 35 + seed % 12;
        const orbit = `M ${position.x - radius * 1.45} ${position.y + 4} Q ${position.x} ${position.y - radius * 0.48} ${position.x + radius * 1.45} ${position.y + 4}`;
        layer.appendChild(createSvgEl('path', {
          d: orbit, fill: 'none', stroke: '#88dfff', 'stroke-width': '2.2', 'stroke-opacity': '0.44', 'stroke-dasharray': '5 7', 'pointer-events': 'none'
        }));
        layer.appendChild(createSvgEl('path', {
          d: `M ${position.x - radius * 0.82} ${position.y + 5} Q ${position.x} ${position.y + radius * 0.36} ${position.x + radius * 0.82} ${position.y + 5}`,
          fill: 'none', stroke: '#f1d8ff', 'stroke-width': '1.4', 'stroke-opacity': '0.38', 'stroke-linecap': 'round', 'pointer-events': 'none'
        }));
      }
    });
  }

  // ---------- 2) 连绵阴影立体山脉群、多层次树冠林海 & 100% 物理闭环水系 ----------
  function renderContourMountain(layer, t, isSel, interactive) {
    const pal = getPalette();
    const pts = t.points;
    if (pts.length < 3) return;
    let cx = 0, cy = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
      cx += p[0]; cy += p[1];
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    });
    cx /= pts.length; cy /= pts.length;

    const g = createSvgEl("g", { style: interactive ? "cursor:pointer" : "" });
    // 山麓柔和等高线基座
    [1.0, 0.72].forEach((sc, idx) => {
      const scaled = pts.map(p => [cx + (p[0] - cx) * sc, cy + (p[1] - cy) * sc]);
      g.appendChild(createSvgEl("path", {
        d: smoothClosedPath(scaled),
        fill: pal.mountainColors[idx] || pal.mountainColors[0],
        stroke: isSel && idx === 0 ? "#ef4444" : pal.mountainStroke,
        "stroke-width": idx === 0 ? (isSel ? 3 : 1.3) : 0.9,
        "stroke-opacity": idx === 0 ? 0.65 : 0.35,
        "pointer-events": interactive ? "visibleFill" : "none"
      }));
    });

    // 连绵立体阴影山峰群（按 y 排序实现前后景深遮挡）
    const sd = hashSeed(t.id || t.name || "mtn");
    const spanW = Math.max(80, maxX - minX), spanH = Math.max(60, maxY - minY);
    const peakCount = Math.max(3, Math.min(9, Math.round((spanW * spanH) / 11000)));
    const peaks = [];
    for (let i = 0; i < peakCount * 3 && peaks.length < peakCount; i += 1) {
      const px = minX + spanW * (0.18 + pseudoRand(sd + 11, i) * 0.64);
      const py = minY + spanH * (0.24 + pseudoRand(sd + 29, i) * 0.56);
      if (pointInPolygon(px, py, pts)) {
        const h = 28 + pseudoRand(sd + 53, i) * 34;
        const hw = h * (0.95 + pseudoRand(sd + 71, i) * 0.45);
        peaks.push({ x: px, y: py, h, hw });
      }
    }
    if (!peaks.length) peaks.push({ x: cx, y: cy + 8, h: 42, hw: 46 });
    peaks.sort((a, b) => a.y - b.y);

    const isWinter = getEffectiveSeason() === "winter";
    const litFill = pal.mountainColors[1] || "#a8a29e";
    const shadeFill = pal.mountainStroke;
    const snowFill = isWinter ? "rgba(248,250,252,0.92)" : "rgba(241,245,249,0.72)";

    peaks.forEach(pk => {
      const apexX = pk.x, apexY = pk.y - pk.h;
      const leftX = pk.x - pk.hw, rightX = pk.x + pk.hw, baseY = pk.y + 4;
      const ridgeX = pk.x + pk.hw * 0.08, ridgeY = pk.y + 6;
      // 柔和山脚投影
      g.appendChild(createSvgEl("ellipse", {
        cx: pk.x + 8, cy: baseY + 2, rx: pk.hw * 0.92, ry: 7,
        fill: "rgba(15,23,42,0.14)", "pointer-events": "none"
      }));
      // 受光左坡
      g.appendChild(createSvgEl("polygon", {
        points: `${leftX.toFixed(1)},${baseY.toFixed(1)} ${apexX.toFixed(1)},${apexY.toFixed(1)} ${ridgeX.toFixed(1)},${ridgeY.toFixed(1)}`,
        fill: litFill, "fill-opacity": 0.92, stroke: shadeFill, "stroke-width": 0.9, "pointer-events": "none"
      }));
      // 背光右坡阴影
      g.appendChild(createSvgEl("polygon", {
        points: `${ridgeX.toFixed(1)},${ridgeY.toFixed(1)} ${apexX.toFixed(1)},${apexY.toFixed(1)} ${rightX.toFixed(1)},${baseY.toFixed(1)}`,
        fill: shadeFill, "fill-opacity": 0.62, stroke: shadeFill, "stroke-width": 0.9, "pointer-events": "none"
      }));
      // 山顶积雪冠（冬季全部覆雪，其余季节高主峰覆雪）
      if (isWinter || pk.h >= 40) {
        const sRat = isWinter ? 0.44 : 0.30;
        const slx = apexX + (leftX - apexX) * sRat, sly = apexY + (baseY - apexY) * sRat;
        const srx = apexX + (rightX - apexX) * sRat, sry = apexY + (baseY - apexY) * sRat;
        const smx = apexX + (ridgeX - apexX) * (sRat * 1.1), smy = apexY + (ridgeY - apexY) * (sRat * 0.85);
        g.appendChild(createSvgEl("polygon", {
          points: `${apexX.toFixed(1)},${apexY.toFixed(1)} ${slx.toFixed(1)},${sly.toFixed(1)} ${smx.toFixed(1)},${smy.toFixed(1)} ${srx.toFixed(1)},${sry.toFixed(1)}`,
          fill: snowFill, "pointer-events": "none"
        }));
      }
    });

    if (interactive) {
      g.onmousedown = (ev) => {
        ev.stopPropagation();
        editState.world.selectedId = t.id;
        editState.world.draftPts = [];
        syncToolbarUi("world");
        rerenderScopeMap("world");
      };
    }
    layer.appendChild(g);
  }

  function renderForestCanopy(layer, t, isSel, interactive) {
    const pal = getPalette();
    const pts = t.points;
    if (pts.length < 3) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    });
    const g = createSvgEl("g", { style: interactive ? "cursor:pointer" : "" });
    g.appendChild(createSvgEl("path", {
      d: smoothClosedPath(pts),
      fill: "url(#lwPatForest)",
      stroke: isSel ? "#ef4444" : pal.forestStroke,
      "stroke-width": isSel ? 3 : 1.2,
      "stroke-opacity": 0.55,
      "pointer-events": interactive ? "visibleFill" : "none"
    }));
    const sd = hashSeed(t.id || t.name || "forest");
    const spanW = Math.max(60, maxX - minX), spanH = Math.max(50, maxY - minY);
    const treeCount = Math.max(8, Math.min(28, Math.round((spanW * spanH) / 3600)));
    const trees = [];
    for (let i = 0; i < treeCount * 3 && trees.length < treeCount; i += 1) {
      const tx = minX + spanW * (0.1 + pseudoRand(sd + 17, i) * 0.8);
      const ty = minY + spanH * (0.1 + pseudoRand(sd + 41, i) * 0.8);
      if (pointInPolygon(tx, ty, pts)) {
        trees.push({ x: tx, y: ty, r: 8 + pseudoRand(sd + 67, i) * 7 });
      }
    }
    trees.sort((a, b) => a.y - b.y);
    trees.forEach((tr, idx) => {
      g.appendChild(createSvgEl("ellipse", {
        cx: tr.x + 2, cy: tr.y + tr.r * 0.65, rx: tr.r * 0.88, ry: tr.r * 0.42,
        fill: "rgba(15,23,42,0.16)", "pointer-events": "none"
      }));
      g.appendChild(createSvgEl("circle", {
        cx: tr.x, cy: tr.y, r: tr.r,
        fill: pal.forestStroke, "fill-opacity": 0.52, "pointer-events": "none"
      }));
      g.appendChild(createSvgEl("circle", {
        cx: tr.x - tr.r * 0.22, cy: tr.y - tr.r * 0.22, r: tr.r * 0.68,
        fill: (pal.forestBlossom && idx % 4 === 0) ? pal.forestBlossom : pal.forestDot,
        "fill-opacity": 0.82, "pointer-events": "none"
      }));
    });
    if (interactive) {
      g.onmousedown = (ev) => {
        ev.stopPropagation();
        editState.world.selectedId = t.id;
        editState.world.draftPts = [];
        syncToolbarUi("world");
        rerenderScopeMap("world");
      };
    }
    layer.appendChild(g);
  }

  function renderClosedWaterRiver(layer, t, allTerrains, isSel, interactive, scope) {
    const pal = getPalette();
    const pts = t.points.map(p => [p[0], p[1]]);
    if (pts.length < 2) return;
    const baseW = Math.max(6, Number(t.width) || 18);
    const biome = getActiveWorldBiomeStyle();

    if (scope === "world") {
      // 确保河口 100% 汇入外海、内陆大湖或空岛云海，绝不悬空断流
      const last = pts[pts.length - 1];
      const waterSinks = (allTerrains || []).filter(
        o => o && o.id !== t.id && (o.kind === "ocean" || o.kind === "lake" || o.kind === "cloud_sea") && Array.isArray(o.points) && o.points.length >= 3
      );
      let connectedToSink = false;
      let nearestSinkPt = null;
      let nearestDist = Infinity;

      waterSinks.forEach(sink => {
        if (pointInPolygon(last[0], last[1], sink.points)) {
          connectedToSink = true;
        }
        sink.points.forEach(sp => {
          const d = Math.hypot(sp[0] - last[0], sp[1] - last[1]);
          if (d < nearestDist) { nearestDist = d; nearestSinkPt = sp; }
        });
      });

      if (!connectedToSink && nearestSinkPt && nearestDist <= baseW * 1.5) {
        pts.push([nearestSinkPt[0], nearestSinkPt[1]]);
        connectedToSink = true;
      }

      const mouth = pts[pts.length - 1];
      // 河口三角洲湿地（若汇入湖海）或自然汇入内陆蓄水湖
      if (biome !== "cloud_sea") {
        const deltaPts = [];
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          const r = baseW * (1.2 + (i % 2) * 0.5);
          deltaPts.push([mouth[0] + Math.cos(a) * r, mouth[1] + Math.sin(a) * r * 0.75]);
        }
        layer.appendChild(createSvgEl("path", {
          d: smoothClosedPath(deltaPts),
          fill: pal.wetlandFill,
          stroke: pal.wetlandStroke,
          "stroke-width": 1,
          "stroke-opacity": 0.45,
          "pointer-events": "none"
        }));
        if (!connectedToSink) {
          // 未临近大海时，在河口自然形成一座内陆汇水湖泊，保证水系物理 100% 闭环
          const lakePts = [];
          for (let i = 0; i < 7; i += 1) {
            const a = (i / 7) * Math.PI * 2;
            const r = baseW * (2.1 + (i % 2) * 0.6);
            lakePts.push([mouth[0] + Math.cos(a) * r, mouth[1] + Math.sin(a) * r * 0.72]);
          }
          layer.appendChild(createSvgEl("path", {
            d: smoothClosedPath(lakePts),
            fill: "url(#lwPatLake)",
            stroke: pal.waterMain,
            "stroke-width": 1.6,
            "pointer-events": "none"
          }));
        }
      } else {
        // 空岛世界：河口化为悬空飞瀑散入云海
        for (let k = -1; k <= 1; k += 1) {
          layer.appendChild(createSvgEl("path", {
            d: `M ${mouth[0] + k * 6} ${mouth[1]} Q ${mouth[0] + k * 10} ${mouth[1] + 24} ${mouth[0] + k * 14} ${mouth[1] + 48}`,
            fill: "none", stroke: pal.waterLight, "stroke-width": 3, "stroke-linecap": "round", "stroke-dasharray": "6 4",
            "pointer-events": "none"
          }));
        }
      }
    }

    // 河岸、水面和高光共用同一条中心线。圆角描边不会在折返处翻转并连到另一岸。
    const riverPath = straightPath(pts);
    if (scope === "city") {
      layer.appendChild(createSvgEl("path", {
        d: riverPath,
        fill: "none",
        stroke: "#a8a29e",
        "stroke-width": baseW + 8,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-opacity": 0.72,
        "pointer-events": "none"
      }));
      layer.appendChild(createSvgEl("path", {
        d: riverPath,
        fill: "none",
        stroke: "#d6d3d1",
        "stroke-width": baseW + 4,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-opacity": 0.78,
        "pointer-events": "none"
      }));
    } else {
      layer.appendChild(createSvgEl("path", {
        d: riverPath,
        fill: "none",
        stroke: pal.waterLight,
        "stroke-width": baseW + 8,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
        "stroke-opacity": 0.34,
        "pointer-events": "none"
      }));
    }
    const node = createSvgEl("path", {
      d: riverPath,
      fill: "none",
      "stroke-opacity": 0.8,
      stroke: isSel ? "#ef4444" : pal.waterMain,
      "stroke-width": baseW,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "pointer-events": interactive ? "stroke" : "none"
    });
    if (interactive) {
      node.style.cursor = "pointer";
      node.onmousedown = (ev) => {
        ev.stopPropagation();
        editState[scope].selectedId = t.id;
        editState[scope].draftPts = [];
        syncToolbarUi(scope);
        rerenderScopeMap(scope);
      };
    }
    layer.appendChild(node);

    // 河心水光流线
    layer.appendChild(createSvgEl("path", {
      d: riverPath,
      fill: "none",
      stroke: pal.waterLight,
      "stroke-width": Math.max(1.5, baseW * 0.18),
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "stroke-opacity": 0.72,
      "pointer-events": "none"
    }));
  }


  function getCityThemeRoadColors() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const view = window.LivingWorldStudioMapEngine?.getVisualState?.();
    const night = Math.max(view?.light?.night || 0, isDark ? 0.55 : 0);
    if (night > 0.35 || isDark) {
      return { curb: "#324156", surface: "#475569", dash: "rgba(226, 232, 240, 0.36)" };
    }
    return { curb: "#b8b0a0", surface: "#8a857a", dash: "rgba(255, 252, 244, 0.58)" };
  }

  function renderCityPlazaFeature(g, rx, ry, w, h, cx, cy, kind, isSel, interactive, isDark) {
    if (kind === "plaza" || kind === "platform") {
      g.appendChild(createSvgEl("rect", { x: rx + 1, y: ry + 2, width: w, height: h, rx: 3, fill: "rgba(15,23,42,0.16)", "pointer-events": "none" }));
      g.appendChild(createSvgEl("rect", {
        x: rx, y: ry, width: w, height: h, rx: 3,
        fill: isDark ? "#334155" : "#ddd3bf",
        stroke: isSel ? "#ef4444" : (isDark ? "#64748b" : "#9c8f78"),
        "stroke-width": isSel ? 2.5 : 1.5, "pointer-events": interactive ? "visibleFill" : "none"
      }));
      const step = Math.max(10, Math.min(14, w / 5));
      for (let gx = rx + step; gx < rx + w - 4; gx += step) {
        g.appendChild(createSvgEl("line", { x1: gx, y1: ry + 2, x2: gx, y2: ry + h - 2, stroke: isDark ? "rgba(148,163,184,0.22)" : "rgba(120,106,84,0.25)", "stroke-width": 0.9, "pointer-events": "none" }));
      }
      for (let gy = ry + step; gy < ry + h - 4; gy += step) {
        g.appendChild(createSvgEl("line", { x1: rx + 2, y1: gy, x2: rx + w - 2, y2: gy, stroke: isDark ? "rgba(148,163,184,0.22)" : "rgba(120,106,84,0.25)", "stroke-width": 0.9, "pointer-events": "none" }));
      }
      const fr = Math.max(8, Math.min(w, h) * 0.24);
      g.appendChild(createSvgEl("circle", { cx, cy, r: fr + 2.5, fill: isDark ? "#64748b" : "#c7bfb0", stroke: isDark ? "#475569" : "#8c8270", "stroke-width": 1.2, "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx, cy, r: fr, fill: "#38bdf8", "fill-opacity": 0.85, "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx, cy, r: fr * 0.56, fill: "none", stroke: "#bae6fd", "stroke-width": 1.1, "stroke-dasharray": "4 3", "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx, cy, r: fr * 0.28, fill: "#f0f9ff", "pointer-events": "none" }));
      const benchCol = isDark ? "#92400e" : "#854d0e";
      [[rx + 5, ry + 5], [rx + w - 15, ry + 5], [rx + 5, ry + h - 8.5], [rx + w - 15, ry + h - 8.5]].forEach(([bx, by]) => {
        g.appendChild(createSvgEl("rect", { x: bx, y: by, width: 10, height: 3.5, rx: 1, fill: benchCol, stroke: "#451a03", "stroke-width": 0.6, "pointer-events": "none" }));
      });
      return;
    }
    g.appendChild(createSvgEl("rect", {
      x: rx, y: ry, width: w, height: h, rx: kind === "courtyard" ? 2 : 6,
      fill: isDark ? "#283548" : "#d9ceb8",
      stroke: isSel ? "#ef4444" : (kind === "ritual_circle" ? "#a855f7" : (isDark ? "#64748b" : "#94846b")),
      "stroke-width": isSel ? 2.5 : 1.5, "pointer-events": interactive ? "visibleFill" : "none"
    }));
    const cr = Math.max(7, Math.min(w, h) * 0.22);
    g.appendChild(createSvgEl("circle", { cx, cy, r: cr + 2, fill: isDark ? "#475569" : "#b8b0a0", "pointer-events": "none" }));
    g.appendChild(createSvgEl("circle", { cx, cy, r: cr, fill: kind === "ritual_circle" ? "#a855f7" : "#38bdf8", "fill-opacity": 0.72, "pointer-events": "none" }));
  }

  function renderCityGardenFeature(g, rx, ry, w, h, cx, cy, kind, isSel, interactive, isDark) {
    const season = window.LivingWorldStudioMapEngine?.getVisualState?.()?.season || "spring";
    const lawnFill = isDark ? "#1e3a2f" : (season === "autumn" ? "#a8b46b" : (season === "winter" ? "#7ea18c" : "#6fb475"));
    const curbCol = isDark ? "#475569" : "#b8af9e";
    const treeDark = season === "autumn" ? "#9e4722" : (season === "winter" ? "#244c3d" : "#1d5939");
    const treeMid = season === "autumn" ? "#d68d28" : (season === "winter" ? "#3a6b57" : "#389158");
    const treeLit = season === "autumn" ? "#ecc054" : (season === "spring" ? "#84d68c" : "#64be78");
    const flowerCol = season === "autumn" ? "#f59e0b" : (season === "winter" ? "#e2e8f0" : "#f472b6");

    g.appendChild(createSvgEl("rect", {
      x: rx - 2, y: ry - 2, width: w + 4, height: h + 4, rx: 5,
      fill: curbCol, stroke: isSel ? "#ef4444" : (isDark ? "#64748b" : "#8b816f"),
      "stroke-width": isSel ? 2.5 : 1.4, "pointer-events": interactive ? "visibleFill" : "none"
    }));
    g.appendChild(createSvgEl("rect", { x: rx + 2, y: ry + 2, width: w - 4, height: h - 4, rx: 3, fill: lawnFill, "pointer-events": "none" }));
    g.appendChild(createSvgEl("path", {
      d: `M ${rx + 4} ${cy} Q ${cx} ${cy - 4} ${rx + w - 4} ${cy} M ${cx} ${ry + 4} Q ${cx + 3} ${cy} ${cx} ${ry + h - 4}`,
      fill: "none", stroke: isDark ? "rgba(148,163,184,0.45)" : "rgba(235,227,210,0.85)", "stroke-width": 4, "stroke-linecap": "round", "pointer-events": "none"
    }));
    [[-0.26, -0.24, 8.5], [0.26, -0.20, 7.2], [-0.24, 0.25, 7.6], [0.25, 0.24, 8.0]].forEach(([ox, oy, tr], idx) => {
      const tx = cx + ox * w, ty = cy + oy * h;
      g.appendChild(createSvgEl("ellipse", { cx: tx + 2.2, cy: ty + 2.8, rx: tr * 0.95, ry: tr * 0.65, fill: "rgba(15,23,42,0.22)", "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx: tx, cy: ty, r: tr, fill: treeDark, "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx: tx - tr * 0.22, cy: ty - tr * 0.2, r: tr * 0.68, fill: treeMid, "pointer-events": "none" }));
      g.appendChild(createSvgEl("circle", { cx: tx - tr * 0.3, cy: ty - tr * 0.28, r: tr * 0.4, fill: (season === "spring" && idx % 2 === 1) ? "#f9a8d4" : treeLit, "pointer-events": "none" }));
    });
    [[-0.08, -0.32], [0.14, 0.34], [-0.34, 0.04], [0.34, -0.04], [0.06, -0.10]].forEach(([fx, fy], idx) => {
      g.appendChild(createSvgEl("circle", { cx: cx + fx * w, cy: cy + fy * h, r: idx % 2 === 0 ? 1.8 : 1.4, fill: idx % 3 === 0 ? "#fde047" : flowerCol, "pointer-events": "none" }));
    });
    if (kind === "bio_dome") {
      g.appendChild(createSvgEl("ellipse", { cx, cy, rx: w * 0.42, ry: h * 0.42, fill: "rgba(103, 232, 249, 0.14)", stroke: "#5eead4", "stroke-width": 1.2, "pointer-events": "none" }));
    }
  }

  function renderCityLandscapeFeature(layer, t, isSel, interactive) {
    const pts = t.points;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, sx = 0, sy = 0;
    pts.forEach(([x, y]) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      sx += x; sy += y;
    });
    const cx = sx / pts.length, cy = sy / pts.length;
    const w = Math.max(40, maxX - minX), h = Math.max(40, maxY - minY);
    const rx = minX + (maxX - minX - w) * 0.5, ry = minY + (maxY - minY - h) * 0.5;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const g = createSvgEl("g", { class: `city-landscape-${t.kind}`, style: interactive ? "cursor:pointer" : "" });
    if (["plaza", "platform", "courtyard", "well", "ritual_circle"].includes(t.kind)) {
      renderCityPlazaFeature(g, rx, ry, w, h, cx, cy, t.kind, isSel, interactive, isDark);
    } else {
      renderCityGardenFeature(g, rx, ry, w, h, cx, cy, t.kind, isSel, interactive, isDark);
    }
    if (interactive) {
      g.onmousedown = (ev) => {
        ev.stopPropagation();
        editState.city.selectedId = t.id;
        editState.city.draftPts = [];
        syncToolbarUi("city");
        rerenderScopeMap("city");
      };
    }
    layer.appendChild(g);
    return { cx, cy };
  }

  // 在道路交叉口绘制填充方块，消除路段拼接处的白色缝隙
  function renderCityRoadIntersections(layer, terrains) {
    const roads = (terrains || []).filter(t => t && t.kind === "road" && Array.isArray(t.points) && t.points.length >= 2);
    if (roads.length < 2) return;
    const roadColors = getCityThemeRoadColors();
    for (let i = 0; i < roads.length; i += 1) {
      for (let j = i + 1; j < roads.length; j += 1) {
        const rd1 = roads[i], rd2 = roads[j];
        const w1 = Number(rd1.width) || 20, w2 = Number(rd2.width) || 20;
        const half = Math.max(w1, w2) / 2 + 2;
        for (let a = 0; a < rd1.points.length - 1; a += 1) {
          for (let b = 0; b < rd2.points.length - 1; b += 1) {
            const inter = segmentIntersectionPoint(rd1.points[a], rd1.points[a + 1], rd2.points[b], rd2.points[b + 1]);
            if (!inter) continue;
            const ix = inter[0], iy = inter[1];
            layer.appendChild(createSvgEl("rect", {
              x: ix - half, y: iy - half,
              width: half * 2, height: half * 2,
              fill: roadColors.surface, stroke: roadColors.surface, "stroke-width": 2,
              rx: 0, "pointer-events": "none"
            }));
            [[rd1.points[a], rd1.points[a + 1]], [rd2.points[b], rd2.points[b + 1]]].forEach(([p1, p2]) => {
              const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
              const len = Math.max(1e-3, Math.hypot(dx, dy));
              const ux = dx / len * half, uy = dy / len * half;
              layer.appendChild(createSvgEl("line", {
                x1: ix - ux, y1: iy - uy, x2: ix + ux, y2: iy + uy,
                stroke: roadColors.dash, "stroke-width": 1.4,
                "stroke-dasharray": "8 8", "pointer-events": "none"
              }));
            });
          }
        }
      }
    }
  }


  function renderCityStreetBridges(layer, terrains) {
    const roads = (terrains || []).filter(t => t && t.kind === "road" && Array.isArray(t.points) && t.points.length >= 2);
    const waters = (terrains || []).filter(t => t && (t.kind === "river" || t.kind === "stream") && Array.isArray(t.points) && t.points.length >= 2);
    roads.forEach(rd => {
      waters.forEach(wt => {
        for (let i = 0; i < rd.points.length - 1; i += 1) {
          for (let j = 0; j < wt.points.length - 1; j += 1) {
            const inter = segmentIntersectionPoint(rd.points[i], rd.points[i + 1], wt.points[j], wt.points[j + 1]);
            if (inter) {
              const dx = rd.points[i + 1][0] - rd.points[i][0];
              const dy = rd.points[i + 1][1] - rd.points[i][1];
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
              const bw = Math.max(24, (Number(wt.width) || 16) + 12);
              const bh = Math.max(16, (Number(rd.width) || 18) + 4);
const g = createSvgEl("g", { transform: `translate(${inter[0].toFixed(1)}, ${inter[1].toFixed(1)}) rotate(${angle.toFixed(1)})`, "pointer-events": "none" });
              // 水面桥影
              g.appendChild(createSvgEl("rect", { x: -bw / 2 + 2, y: -bh / 2 + 4, width: bw, height: bh, rx: 4, fill: "rgba(15,23,42,0.22)" }));
              // 石板桥身与两侧石栏
              g.appendChild(createSvgEl("rect", { x: -bw / 2, y: -bh / 2, width: bw, height: bh, rx: 4, fill: "#e7e5e4", stroke: "#78716c", "stroke-width": 1.8 }));
              g.appendChild(createSvgEl("line", { x1: -bw / 2 + 3, y1: -bh / 2 + 2.5, x2: bw / 2 - 3, y2: -bh / 2 + 2.5, stroke: "#57534e", "stroke-width": 2.2 }));
              g.appendChild(createSvgEl("line", { x1: -bw / 2 + 3, y1: bh / 2 - 2.5, x2: bw / 2 - 3, y2: bh / 2 - 2.5, stroke: "#57534e", "stroke-width": 2.2 }));
              // 桥面石砖缝与四季望柱
              for (let sx = -bw / 2 + 7; sx < bw / 2 - 5; sx += 7) {
                g.appendChild(createSvgEl("line", { x1: sx, y1: -bh / 2 + 4, x2: sx, y2: bh / 2 - 4, stroke: "rgba(120,113,108,0.35)", "stroke-width": 0.9 }));
              }
              [[-bw / 2 + 2, -bh / 2 + 2], [bw / 2 - 2, -bh / 2 + 2], [-bw / 2 + 2, bh / 2 - 2], [bw / 2 - 2, bh / 2 - 2]].forEach(([px, py]) => {
                g.appendChild(createSvgEl("circle", { cx: px, cy: py, r: 2.3, fill: "#d6d3d1", stroke: "#57534e", "stroke-width": 1 }));
              });
              layer.appendChild(g);
            }
          }
        }
      });
    });
  }

  function segmentIntersectionPoint(p1, p2, p3, p4) {
    const x1 = p1[0], y1 = p1[1], x2 = p2[0], y2 = p2[1];
    const x3 = p3[0], y3 = p3[1], x4 = p4[0], y4 = p4[1];
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    }
    return null;
  }

  function renderWorldFeature(layer, t, { selected, interactive, editMode, visualsOnly, hasProceduralBase, paintedBrush }) {
    const points = t.points;
    const def = WORLD_TERRAIN_DEFS[t.kind];
    const area = (t.shape || def?.shape) === "polygon" && points.length >= 3;
    const path = area ? smoothClosedPath(points) : t.kind === "river" ? straightPath(points) : smoothOpenPath(points);
    const width = Math.max(4, Math.min(240, Number(t.width) || def?.width || 16));
    const view = window.LivingWorldStudioMapEngine?.getVisualState();
    const colors = view?.colors || {};
    const tint = ({ mountain: colors.rock, ocean: colors.water, river: colors.river, lake: colors.water,
      forest: colors.forest, desert: colors.desert, snowfield: colors.snow, wetland: colors.wetland })[t.kind]
      || def?.swatch || "#71978f";
    // 旧模板的示意地块保留名称和命中区，高清底图可用时默认省略大面积填色。
    const hideLegacyOverlay = hasProceduralBase && LEGACY_WORLD_TERRAIN_IDS.has(t.id)
      && !t.show_overlay && !t.brush && t.kind !== "sky_island" && t.kind !== "star_region";
    const airspace = view?.theme === "cloud_sky_islands" || view?.theme === "cloud_sea";
    // 空域由高度场统一着色，登记地貌只提供名称与命中区，避免面状标注覆盖云海。
    const canvasOnly = airspace && (hasProceduralBase || ["sky_island", "cloud_sea", "ocean", "river"].includes(t.kind));
    if (!canvasOnly && !paintedBrush && !hideLegacyOverlay && (!t.sampled || visualsOnly || !hasProceduralBase || t.show_overlay)) {
      if (t.kind === "star_region" && area) {
        const center = visualsOnly ? t.visualCenter : null;
        const cx = center?.x ?? points.reduce((sum, p) => sum + p[0], 0) / points.length;
        const cy = center?.y ?? points.reduce((sum, p) => sum + p[1], 0) / points.length;
        const seed = hashSeed(t.id || t.name || "星区");
        const star = seed % 3 === 0;
        const radius = center ? 36 : 19 + seed % 9;
        const surface = star ? "lwStarSurface" : seed % 2 ? "lwPlanetBlue" : "lwPlanetViolet";
        layer.appendChild(createSvgEl("circle", {
          cx, cy, r: radius * (star ? 3 : 1.55),
          fill: star ? "url(#lwStarHalo)" : "url(#lwNebulaCyan)", "pointer-events": "none"
        }));
        layer.appendChild(createSvgEl("circle", { cx, cy, r: radius, fill: `url(#${surface})`, "pointer-events": "none" }));
      } else if (editMode) {
        layer.appendChild(createSvgEl("path", {
          d: path, fill: area ? tint : "none", stroke: area ? "none" : tint, "stroke-width": width, class: "world-terrain-wash",
          "stroke-linecap": "round", "stroke-linejoin": "round", filter: "url(#lwWorldTerrainFeather)",
          opacity: visualsOnly ? 0.35 : area ? 0.45 : 0.72, "pointer-events": "none"
        }));
      }
    }
    if (!editMode && !visualsOnly) {
      layer.appendChild(createSvgEl("path", {
        d: path, fill: area ? "transparent" : "none", stroke: "transparent",
        "stroke-width": area ? 2 : Math.max(width, 12), "stroke-linecap": "round", "stroke-linejoin": "round",
        opacity: 0, "pointer-events": area ? "fill" : "stroke"
      }));
    }
    if (interactive && !visualsOnly) {
      const hit = createSvgEl("path", {
        d: path, fill: area ? "transparent" : "none", stroke: "transparent",
        "stroke-width": area ? 2 : Math.max(width, 12), "stroke-linecap": "round", "stroke-linejoin": "round",
        "pointer-events": area ? "fill" : "stroke", cursor: "pointer"
      });
      hit.onmousedown = ev => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        const st = editState.world;
        st.selectedId = t.id;
        st.draftPts = [];
        syncToolbarUi("world");
        rerenderScopeMap("world");
      };
      layer.appendChild(hit);
      if (selected && !(airspace && t.kind === "river")) {
        // 选中提示独立于命中区，宽画笔也只显示一条细线。
        layer.appendChild(createSvgEl("path", {
          d: path, fill: "none", stroke: "#fff2bd", "stroke-width": 2,
          "stroke-dasharray": "4 6", "stroke-linecap": "round", "stroke-linejoin": "round",
          "vector-effect": "non-scaling-stroke", "pointer-events": "none"
        }));
      }
    }
    if (t.name && !visualsOnly && (!t.brush || selected)) {
      let anchor = area ? points.reduce(([x, y], p) => [x + p[0] / points.length, y + p[1] / points.length], [0, 0])
        : points[Math.floor(points.length / 2)];
      const engine = window.LivingWorldStudioMapEngine;
      if (t.kind === "lake" && area) {
        if (Array.isArray(t.lakeCenter) && t.lakeCenter.length === 2 && pointInPolygon(t.lakeCenter[0], t.lakeCenter[1], points)) {
          anchor = t.lakeCenter;
        } else if (!pointInPolygon(anchor[0], anchor[1], points) || engine?.inspectTerrainAt?.(anchor[0], anchor[1])?.kind === "ocean") {
          // 凹形或近海湖泊若质心飘到外边/海面，退而挑选湖框内最近的陆上内点
          const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
          const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
          let foundAnchor = null;
          for (let sy = 0.25; sy <= 0.75 && !foundAnchor; sy += 0.25) {
            for (let sx = 0.25; sx <= 0.75 && !foundAnchor; sx += 0.25) {
              const cx = minX + (maxX - minX) * sx;
              const cy = minY + (maxY - minY) * sy;
              if (pointInPolygon(cx, cy, points) && engine?.inspectTerrainAt?.(cx, cy)?.kind !== "ocean") {
                foundAnchor = [cx, cy];
              }
            }
          }
          if (foundAnchor) anchor = foundAnchor;
        }
      }
      if (t.label_x != null && t.label_y != null && Number.isFinite(Number(t.label_x)) && Number.isFinite(Number(t.label_y))) {
        anchor = [Number(t.label_x), Number(t.label_y)];
      }
      if (area) {
        const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
        anchor = [Math.max(Math.min(...xs), Math.min(Math.max(...xs), anchor[0])), Math.max(Math.min(...ys), Math.min(Math.max(...ys), anchor[1]))];
        if (!pointInPolygon(anchor[0], anchor[1], points)) {
          let nearest = points[0];
          for (const point of points) if (Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) < Math.hypot(nearest[0] - anchor[0], nearest[1] - anchor[1])) nearest = point;
          anchor = [...nearest];
        }
      }
      const oceanAreas = window.pack?.world_config?.world_terrains || [];
      const labelOnOceanPolygon = t.kind === "lake" && oceanAreas.some(ocean => ocean && ocean.kind === "ocean"
        && Array.isArray(ocean.points) && ocean.points.length >= 3 && pointInPolygon(anchor[0], anchor[1], ocean.points));
      const labelOnProceduralOcean = t.kind === "lake" && engine?.isProceduralBaseActive?.()
        && engine?.inspectTerrainAt?.(anchor[0], anchor[1])?.kind === "ocean";
      const fogMasked = getRoleFogStatusAt(anchor[0], anchor[1]) === "unknown";
      if (!labelOnOceanPolygon && !labelOnProceduralOcean && !fogMasked) {
        const editable = window.isMapEditUnlocked?.();
        const scale = (window.getWorldLabelScale?.("terrain") ?? 1)
          * (t.label_scale != null && Number.isFinite(Number(t.label_scale)) ? Math.max(0.6, Math.min(2.2, Number(t.label_scale))) : 1);
        const size = 13 * scale;
        const label = createSvgEl("text", {
          x: anchor[0], y: anchor[1], fill: "#fffaf0", stroke: "#213449", "stroke-opacity": 0.8,
          "stroke-width": 2.5, "paint-order": "stroke", "stroke-linejoin": "round", "font-size": size,
          "text-anchor": "middle", "pointer-events": editable ? "visiblePainted" : "none",
          "data-world-label": "terrain", "data-label-id": String(t.id || "")
        });
        label.style.fontSize = `${size}px`;
        if (editable) label.style.cursor = "grab";
        label.textContent = t.name;
        layer.appendChild(label);
      }
    }
  }

  function renderTerrainLayer(svg, terrains, scope, defsMap, cityObjOverride = null, citySkin = null) {
    if (!citySkin) appendTerrainDefs(svg);
    const invalidated = invalidateStalePreviews(scope, cityObjOverride);
    if (invalidated) syncToolbarUi(scope);
    const st = editState[scope];
    const pal = getPalette();
    const engine = scope === "world" ? window.LivingWorldStudioMapEngine : null;
    const hasProceduralBase = Boolean(engine?.isProceduralBaseActive());
    const customBackdrop = engine?.getBackdrop()?.status === "ready";
    const dims = scope === "world" ? window.getActiveMapWorldSize?.() || { w: 2400, h: 1500 } : null;
    const biome = scope === "world" ? getActiveWorldBiomeStyle() : "normal";

    if (scope === "world") {
      if (!customBackdrop && !hasProceduralBase) {
        renderWorldBiomeBackdrop(svg, dims);
      }
      const defs = svg.querySelector("defs");
      defs.querySelector("#lwWorldTerrainFeather")?.remove();
      const feather = createSvgEl("filter", { id: "lwWorldTerrainFeather", filterUnits: "userSpaceOnUse", x: -90, y: -90, width: dims.w + 180, height: dims.h + 180, "color-interpolation-filters": "sRGB" });
      feather.appendChild(createSvgEl("feGaussianBlur", { stdDeviation: 4.5 }));
      defs.appendChild(feather);
      const gradients = [
        ["lwStarHalo", [[0, "#ffdd96", 0.85], [0.43, "#ff9a61", 0.35], [1, "#ff9a61", 0]]],
        ["lwStarSurface", [[0, "#fffef3"], [0.55, "#ffedb2"], [1, "#f7a355"]]],
        ["lwPlanetBlue", [[0, "#d6fbff"], [0.36, "#6bccdd"], [0.73, "#2c639d"], [1, "#111a3c"]]],
        ["lwPlanetViolet", [[0, "#f4e7ff"], [0.36, "#c299e2"], [0.73, "#6a4e9f"], [1, "#1a153d"]]]
      ];
      for (const [id, stops] of gradients) {
        defs.querySelector(`#${id}`)?.remove();
        const lit = id.startsWith("lwPlanet");
        const attrs = lit ? { id, cx: "36%", cy: "32%", r: "66%" } : { id };
        const gradient = createSvgEl("radialGradient", attrs);
        for (const [offset, color, opacity = 1] of stops) {
          gradient.appendChild(createSvgEl("stop", { offset, "stop-color": color, "stop-opacity": opacity }));
        }
        defs.appendChild(gradient);
      }
    }

    const layer = createSvgEl("g", { class: `terrain-layer terrain-layer-${scope}` });
    const interactive = Boolean(st.active);
    const rawList = Array.isArray(terrains) ? terrains.filter(item => scope !== "city" || !st.previewRoads?.length || !st.previewDrop?.includes(item)) : [];
    const previewExtras = customBackdrop ? [] : scope === "world"
      ? (Array.isArray(st.previewTerrains) ? st.previewTerrains : [])
      : (Array.isArray(st.previewRoads) ? st.previewRoads : []);
    let autoVisualBackdrop = (scope === "world" && !customBackdrop && biome === "normal" && !hasProceduralBase && rawList.length < 2 && previewExtras.length === 0)
      ? buildAutoWorldTerrainsList(rawList)
      : [];
    if (dims && !customBackdrop && biome === "deep_space") {
      autoVisualBackdrop = buildSpecialWorldBackdrop(biome, dims, [...rawList, ...previewExtras]);
    }
    const allList = [...autoVisualBackdrop, ...rawList, ...previewExtras];
    if (scope === 'world' && biome === 'deep_space') renderSpecialCityLandings(layer, dims, biome, allList);

    if (citySkin) {
      citySkin.terrain(layer, cityTerrainCaptions(allList, cityObjOverride), {
        defaults: defsMap,
        selected: st.selectedId,
        interactive,
        select: id => { st.selectedId = id; st.draftPts = []; syncToolbarUi(scope); rerenderScopeMap(scope); }
      });
    } else {
    const fillMap = {
      ocean: "url(#lwPatOcean)",
      lake: "url(#lwPatLake)",
      pond: scope === "city" ? "rgba(56,189,248,0.32)" : "url(#lwPatLake)",
      desert: "url(#lwPatDesert)",
      hill: "url(#lwPatHill)",
      forest: scope === "city" ? "var(--city-green-fill, #b8cea6)" : "url(#lwPatForest)",
      grassland: "url(#lwPatGrass)",
      wetland: "url(#lwPatWetland)",
      cloud_sea: "url(#lwPatCloudSea)",
      deep_space: "url(#lwPatDeepSpace)",
      // 城市景观类型
      garden:        "rgba(74,222,128,0.30)",
      park:          "rgba(34,197,94,0.28)",
      plaza:         "rgba(251,191,36,0.22)",
      courtyard:     "rgba(217,119,6,0.20)",
      well:          "rgba(125,211,252,0.35)",
      herb_garden:   "rgba(163,230,53,0.28)",
      ritual_circle: "rgba(192,132,252,0.26)",
      grove:         "rgba(21,128,61,0.30)",
      bio_dome:      "rgba(52,211,153,0.28)",
      platform:      "rgba(148,163,184,0.26)",
      atrium:        "rgba(110,231,183,0.28)",
      tree:          "rgba(134,239,172,0.28)"
    };
    const strokeMap = {
      ocean: pal.waterMain,
      lake: pal.waterMain,
      pond: pal.waterMain,
      desert: pal.desertStroke,
      hill: pal.hillStroke,
      forest: pal.forestStroke,
      grassland: pal.grassStroke,
      // 城市景观描边
      garden: "#16a34a", park: "#15803d", plaza: "#d97706", courtyard: "#b45309",
      well: "#0ea5e9", herb_garden: "#65a30d", ritual_circle: "#9333ea",
      grove: "#166534", bio_dome: "#059669", platform: "#64748b",
      atrium: "#10b981", tree: "#4ade80",
      wetland: pal.wetlandStroke,
      cloud_sea: "#94a3b8",
      deep_space: "#6366f1",
      road: "#64748b",
      bridge: "#92400e"
    };

    const roadColors = scope === "city" ? getCityThemeRoadColors() : null;
    const roadSurfaces = [];
    const cityLabelRequests = [];
    const CITY_LANDSCAPE_KINDS = new Set(["plaza", "platform", "courtyard", "well", "ritual_circle", "garden", "park", "herb_garden", "grove", "bio_dome", "atrium", "tree", "forest"]);
    allList.forEach(t => {
      if (!t || !Array.isArray(t.points) || t.points.length < 2) return;
      if (scope === "world" || t.kind !== "road") return;
      const def = defsMap[t.kind] || defsMap.river || { shape: "polyline", width: 16 };
      if ((t.shape || def.shape) !== "polyline") return;
      const w = Math.max(4, Number(t.width) || def.width || 16);
      layer.appendChild(createSvgEl("path", {
        d: straightPath(t.points), fill: "none", stroke: roadColors.curb, "stroke-width": w + 4, "stroke-linecap": "butt", "pointer-events": "none"
      }));
    });

    allList.forEach(t => {
      if (!t || !Array.isArray(t.points) || t.points.length < 2) return;
      if (scope === "world") {
        if (t.points.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) {
          const info = readFeatureNote(t);
          const committed = rawList.includes(t);
          renderWorldFeature(layer, { ...t, ...info, kind: info.kind || t.kind }, {
            selected: committed && st.selectedId === t.id,
            interactive: committed && interactive && !st.brush,
            editMode: interactive,
            visualsOnly: autoVisualBackdrop.includes(t),
            hasProceduralBase,
            paintedBrush: Boolean(committed && info.brush && hasProceduralBase && engine?.isBrushRendered?.(t.id))
          });
        }
        return;
      }
      const def = defsMap[t.kind] || defsMap.river || { shape: "polyline", width: 16 };
      const isSel = st.selectedId === t.id;
      const shape = t.shape || def.shape;

      if ((t.kind === "river" || t.kind === "stream") && shape === "polyline") {
        renderClosedWaterRiver(layer, t, allList, isSel, interactive, scope);
      } else if (shape === "polygon" && t.points.length >= 3 && scope === "city" && CITY_LANDSCAPE_KINDS.has(t.kind)) {
        const box = renderCityLandscapeFeature(layer, t, isSel, interactive);
        if (t.name) cityLabelRequests.push({ name: t.name, x: box.cx, y: box.cy, kind: t.kind });
        return;
      } else if (shape === "polygon" && t.points.length >= 3) {
        const dPath = smoothClosedPath(t.points);
        if (t.kind === "ocean" || t.kind === "lake" || t.kind === "pond") {
          layer.appendChild(createSvgEl("path", { d: dPath, fill: "none", stroke: pal.waterLight, "stroke-width": t.kind === "ocean" ? 16 : 10, "stroke-opacity": 0.30, "pointer-events": "none" }));
          layer.appendChild(createSvgEl("path", { d: dPath, fill: "none", stroke: pal.waterMain, "stroke-width": t.kind === "ocean" ? 7 : 4.5, "stroke-opacity": 0.25, "pointer-events": "none" }));
        }
        const node = createSvgEl("path", {
          d: dPath, fill: fillMap[t.kind] || "rgba(148,163,184,0.2)",
          stroke: isSel ? "#ef4444" : (strokeMap[t.kind] || "#64748b"),
          "stroke-width": isSel ? 3 : 1.5, "pointer-events": interactive ? "visibleFill" : "none"
        });
        if (interactive) {
          node.style.cursor = "pointer";
          node.onmousedown = (ev) => { ev.stopPropagation(); st.selectedId = t.id; st.draftPts = []; syncToolbarUi(scope); rerenderScopeMap(scope); };
        }
        layer.appendChild(node);
      } else {
        const w = Math.max(4, Number(t.width) || def.width || 16);
        const pathD = t.kind === "road" ? straightPath(t.points) : smoothOpenPath(t.points);
        const node = createSvgEl("path", {
          d: pathD, fill: "none",
          stroke: isSel ? "#ef4444" : (t.kind === "road" ? roadColors.surface : (strokeMap[t.kind] || "#0284c7")),
          "stroke-width": w, "stroke-linecap": t.kind === "road" ? "butt" : "round",
          "stroke-linejoin": "round", "stroke-opacity": t.kind === "road" ? 0.96 : 0.72,
          "pointer-events": interactive ? "visibleStroke" : "none"
        });
        if (t.kind === "road") {
          roadSurfaces.push(node);
          roadSurfaces.push(createSvgEl("path", { d: pathD, fill: "none", stroke: roadColors.dash, "stroke-width": 1.4, "stroke-dasharray": "8 8", "pointer-events": "none" }));
        } else {
          layer.appendChild(node);
        }
        if (interactive) {
          node.style.cursor = "pointer";
          node.onmousedown = (ev) => { ev.stopPropagation(); st.selectedId = t.id; st.draftPts = []; syncToolbarUi(scope); rerenderScopeMap(scope); };
        }
      }

      if (t.name && !(scope === "city" && t.kind === "road")) {
        const mid = t.points[Math.floor(t.points.length / 2)];
        if (scope === "city") {
          cityLabelRequests.push({ name: t.name, x: mid[0], y: mid[1] - 6, kind: t.kind });
        } else {
          const lbl = createSvgEl("text", {
            x: mid[0], y: mid[1] - 8, "font-size": "13", "font-weight": "600",
            fill: strokeMap[t.kind] || "#475569", "text-anchor": "middle", "pointer-events": "none",
            "paint-order": "stroke", stroke: "rgba(15, 23, 42, 0.72)", "stroke-width": 2.4, "stroke-linejoin": "round", opacity: "0.85"
          });
          lbl.textContent = t.name;
          layer.appendChild(lbl);
        }
      }
    });

    roadSurfaces.forEach(el => layer.appendChild(el));

    if (scope === "city") {
      renderCityRoadIntersections(layer, allList);
      renderCityStreetBridges(layer, allList);
      svg.__lwCityTerrainLabels = cityLabelRequests;
    }
    }

    // 绘制中的草稿顶点
    if (st.active && st.draftPts.length > 0) {
      const def = defsMap[st.kind] || defsMap.river || { shape: "polyline", width: 14 };
      const ptsStr = st.draftPts.map(p => `${p[0]},${p[1]}`).join(" ");
      if (def.shape === "polygon" && st.draftPts.length >= 3) {
        layer.appendChild(createSvgEl("polygon", {
          points: ptsStr, fill: "rgba(245, 158, 11, 0.22)", stroke: "#f59e0b", "stroke-width": 2, "stroke-dasharray": "5,4", "pointer-events": "none"
        }));
      } else {
        layer.appendChild(createSvgEl("polyline", {
          points: ptsStr, fill: "none", stroke: "#f59e0b", "stroke-width": Math.max(4, Number(st.width) || 12), "stroke-dasharray": "6,4", "stroke-linecap": "round", "pointer-events": "none"
        }));
      }
      st.draftPts.forEach(pt => {
        layer.appendChild(createSvgEl("circle", {
          cx: pt[0], cy: pt[1], r: 5, fill: "#f59e0b", stroke: "#fff", "stroke-width": 1.5, "pointer-events": "none"
        }));
      });
    }

    svg.appendChild(layer);
  }

  // ---------- 3) 角色感知迷雾（上帝视角退去迷雾；未知城以柔和分层云雾自然遮蔽，绝不写字） ----------
  function renderWorldFogLayer(svg, opts = {}) {
    svg.querySelector(".lw-fog-of-war")?.remove();
    let defs = svg.querySelector("defs");
    defs?.querySelector("#lwFogOfWarMask")?.remove();
    defs?.querySelector("#lwFogSoftEdge")?.remove();

    // 上帝视角：彻底退去迷雾方便编辑全图
    if (opts && opts.perspective === "god") return;

    const backdrop = window.LivingWorldStudioMapEngine?.getBackdrop();
    const hasCustomBackdrop = backdrop?.status === "ready";
    const cities = (window.pack && window.pack.world_config && window.pack.world_config.cities) || [];
    if (!cities.length) return;
    if (!defs) {
      defs = createSvgEl("defs");
      svg.prepend(defs);
    }
    const dims = typeof window.getActiveMapWorldSize === "function" ? window.getActiveMapWorldSize() : { w: 2400, h: 1500 };
    const biome = getActiveWorldBiomeStyle();
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const knowledgeMap = (opts && opts.knowledgeMap && typeof opts.knowledgeMap === "object")
      ? opts.knowledgeMap
      : ((window.worldState && window.worldState.city_knowledge) || {});

    const mask = createSvgEl("mask", { id: "lwFogOfWarMask" });
    mask.appendChild(createSvgEl("rect", { x: -400, y: -400, width: dims.w + 800, height: dims.h + 800, fill: "#ffffff" }));

    const visionR = Math.max(300, Math.min(460, Math.round(Math.min(dims.w, dims.h) * 0.27)));
    const unknownSpots = [];

    cities.forEach(c => {
      const p = typeof window.getDisplayNodePos === "function" ? window.getDisplayNodePos(c.name) : c.pos;
      if (!p) return;
      const know = String(
        Object.prototype.hasOwnProperty.call(knowledgeMap, c.name)
          ? knowledgeMap[c.name]
          : (c.initial_knowledge || "visited")
      );
      if (know === "unknown") {
        unknownSpots.push(p);
        return;
      }
      if (know === "rumored") {
        mask.appendChild(createSvgEl("circle", {
          cx: p.x, cy: p.y, r: Math.round(visionR * 0.68),
          fill: "url(#lwVisionRumoredGrad)"
        }));
        return;
      }
      mask.appendChild(createSvgEl("circle", {
        cx: p.x, cy: p.y, r: visionR,
        fill: "url(#lwVisionGrad)"
      }));
    });
    if (hasCustomBackdrop && !unknownSpots.length) return;
    defs.appendChild(mask);
    if (unknownSpots.length) {
      const fogSoftEdge = createSvgEl("filter", { id: "lwFogSoftEdge", x: "-35%", y: "-35%", width: "170%", height: "170%" });
      fogSoftEdge.appendChild(createSvgEl("feGaussianBlur", { stdDeviation: "18" }));
      defs.appendChild(fogSoftEdge);
    }

    const fogGroup = createSvgEl("g", {
      class: "lw-fog-of-war",
      mask: "url(#lwFogOfWarMask)",
      "pointer-events": "none"
    });
    const fogColor = (biome === "deep_space" || isDark) ? "rgba(15, 23, 42, 0.70)" : "rgba(241, 245, 249, 0.74)";
    const cloudMain = (biome === "deep_space" || isDark) ? "rgba(51, 65, 85, 0.45)" : "rgba(255, 255, 255, 0.74)";
    const cloudSoft = (biome === "deep_space" || isDark) ? "rgba(71, 85, 105, 0.28)" : "rgba(248, 250, 252, 0.56)";
    const unknownCore = (biome === "deep_space" || isDark) ? "rgba(2, 6, 23, 0.68)" : "rgba(226, 232, 240, 0.58)";
    const unknownEdge = (biome === "deep_space" || isDark) ? "rgba(30, 41, 59, 0.28)" : "rgba(255, 255, 255, 0.38)";

    fogGroup.appendChild(createSvgEl("rect", {
      x: -400, y: -400, width: dims.w + 800, height: dims.h + 800,
      fill: fogColor
    }));

    // 边缘柔和云层 + 对未知城市覆盖多层蓬松云雾（有自定义底图时隐藏边缘装饰白云圆斑）
    const cloudCenters = [
      ...(hasCustomBackdrop ? [] : [
        [140, 120, 1.0], [dims.w - 140, 130, 1.05],
        [160, dims.h - 110, 1.0], [dims.w - 160, dims.h - 120, 1.08],
      ]),
      ...unknownSpots.map(p => [p.x, p.y, 0.92])
    ];
    cloudCenters.forEach(([cx, cy, sc]) => {
      fogGroup.appendChild(createSvgEl("ellipse", { cx: cx - 36 * sc, cy: cy + 12 * sc, rx: 118 * sc, ry: 66 * sc, fill: cloudSoft }));
      fogGroup.appendChild(createSvgEl("ellipse", { cx: cx + 42 * sc, cy: cy + 8 * sc, rx: 110 * sc, ry: 62 * sc, fill: cloudSoft }));
      fogGroup.appendChild(createSvgEl("ellipse", { cx, cy: cy - 10 * sc, rx: 96 * sc, ry: 58 * sc, fill: cloudMain }));
    });

    // 未知城专用的分层雾核：扩大遮蔽范围但保留软边，不覆盖可编辑命中区。
    unknownSpots.forEach(({ x, y }) => {
      const radius = Math.max(170, Math.min(260, Math.round(visionR * 0.62)));
      fogGroup.appendChild(createSvgEl("ellipse", {
        cx: x - radius * 0.34, cy: y + radius * 0.08, rx: radius * 0.86, ry: radius * 0.54,
        fill: unknownEdge, filter: "url(#lwFogSoftEdge)"
      }));
      fogGroup.appendChild(createSvgEl("ellipse", {
        cx: x + radius * 0.18, cy: y - radius * 0.06, rx: radius * 0.66, ry: radius * 0.48,
        fill: unknownCore, filter: "url(#lwFogSoftEdge)"
      }));
      if (biome === "deep_space") {
        for (let i = 0; i < 7; i += 1) {
          const angle = (i / 7) * Math.PI * 2;
          const distance = radius * (0.66 + (i % 2) * 0.12);
          fogGroup.appendChild(createSvgEl("circle", {
            cx: x + Math.cos(angle) * distance, cy: y + Math.sin(angle) * distance * 0.62,
            r: 1.3 + (i % 3) * 0.6, fill: "rgba(15, 23, 42, 0.45)"
          }));
        }
      }
    });

    svg.appendChild(fogGroup);
  }
  
  function toggleTerrainEditMode(scope) {
    const st = editState[scope];
    st.active = !st.active;
    st.draftPts = [];
    if (!st.active) {
      st.selectedId = null;
      if (scope === "world") st.brush = "";
    }
    syncToolbarUi(scope);
    rerenderScopeMap(scope);
    if (typeof window.showToast === "function") {
      window.showToast(
        st.active ? "已进入地形编辑：点击画布逐点绘制并点「✅ 完成绘制」；或点击已有地形直接修改/删除。" : "已退出地形编辑。",
        "info"
      );
    }
  }

  function handleCanvasClick(scope, svgX, svgY) {
    const st = editState[scope];
    if (!st || !st.active) return false;
    if (scope === "world" && st.brush) return true;
    if (st.selectedId && st.draftPts.length === 0) {
      st.selectedId = null;
    }
    st.draftPts.push([Math.round(svgX * 10) / 10, Math.round(svgY * 10) / 10]);
    syncToolbarUi(scope);
    rerenderScopeMap(scope);
    return true;
  }

  function bindWorldBrush(svg) {
    if (svg.dataset.lwBrushBound) return;
    svg.dataset.lwBrushBound = "1";
    let stroke = null;
    const pointAt = ev => {
      const matrix = svg.getScreenCTM();
      if (!matrix) return null;
      const point = svg.createSVGPoint();
      point.x = ev.clientX; point.y = ev.clientY;
      const local = point.matrixTransform(matrix.inverse());
      const dims = window.getActiveMapWorldSize?.() || { w: 2400, h: 1500 };
      return local.x >= 0 && local.y >= 0 && local.x <= dims.w && local.y <= dims.h
        ? [Math.round(local.x * 10) / 10, Math.round(local.y * 10) / 10] : null;
    };
    svg.addEventListener("pointerdown", ev => {
      const st = editState.world;
      if (!st.active || !st.brush || ev.button !== 0 || stroke || window.writeOpInFlight) return;
      const point = pointAt(ev);
      if (!point) return;
      ev.preventDefault();
      const width = st.brushSize;
      const mark = createSvgEl("path", { fill: "none", stroke: WORLD_TERRAIN_DEFS[st.brush].swatch,
        "stroke-width": width, "stroke-linecap": "round", opacity: 0.65,
        filter: "url(#lwWorldTerrainFeather)", "pointer-events": "none" });
      svg.querySelector(".terrain-layer-world")?.appendChild(mark);
      mark.setAttribute("d", `M ${point.join(" ")} l 0.01 0`);
      stroke = { pack: window.pack, pointerId: ev.pointerId, kind: st.brush, points: [point], width, mark };
      svg.setPointerCapture(ev.pointerId);
    }, true);
    svg.addEventListener("pointermove", ev => {
      if (!stroke || ev.pointerId !== stroke.pointerId || stroke.points.length >= 512) return;
      const point = pointAt(ev), last = stroke.points.at(-1);
      if (!point || Math.hypot(point[0] - last[0], point[1] - last[1]) < stroke.width * 0.13) return;
      stroke.points.push(point);
      stroke.mark.setAttribute("d", smoothOpenPath(stroke.points));
    });
    const finish = (ev, commit) => {
      if (!stroke || ev.pointerId !== stroke.pointerId) return;
      const { pack, kind, points, width, mark } = stroke;
      stroke = null;
      mark.remove();
      if (!commit || pack !== window.pack || !editState.world.active || editState.world.brush !== kind) return;
      if (points.length === 1 && kind === "river") return;
      // 非河流笔迹也用线和宽度持久化，点击笔迹即可编辑或删除。
      if (points.length === 1) points.push([points[0][0] + (points[0][0] >= 1 ? -0.1 : 0.1), points[0][1]]);
      const id = `brush_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const terrain = { id, kind, shape: "polyline", width, points, unbuildable: WORLD_TERRAIN_DEFS[kind].unbuildable };
      const { name, ...note } = localLandmark(terrain);
      terrain.name = name;
      updateFeatureNote(terrain, { ...note, kind, brush: true });
      getTerrainsArray("world", true).push(terrain);
      window.markPackDirty?.();
      syncToolbarUi("world");
      rerenderScopeMap("world");
    };
    svg.addEventListener("pointerup", ev => finish(ev, true));
    svg.addEventListener("pointercancel", ev => finish(ev, false));
    svg.addEventListener("lostpointercapture", ev => finish(ev, false));
  }

  function finishDraftTerrain(scope) {
    const st = editState[scope];
    const defsMap = scope === "world" ? WORLD_TERRAIN_DEFS : CITY_TERRAIN_DEFS;
    const def = defsMap[st.kind] || defsMap.river;
    const minPts = def.shape === "polygon" ? 3 : 2;
    if (st.draftPts.length < minPts) {
      return window.showToast(`${def.label}至少需要点击 ${minPts} 个顶点。`, "err");
    }
    const list = getTerrainsArray(scope, true);
    const id = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const terrain = {
      id,
      name: (st.name || "").trim() || def.label,
      kind: st.kind,
      shape: def.shape,
      points: st.draftPts.map(p => [p[0], p[1]]),
      width: Math.max(4, Math.min(120, Number(st.width) || def.width)),
      unbuildable: Boolean(st.unbuildable)
    };
    if (scope === "world" && STORED_TERRAIN_KINDS[terrain.kind]) updateFeatureNote(terrain, { kind: terrain.kind });
    list.push(terrain);
    st.draftPts = [];
    st.selectedId = id;
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    syncToolbarUi(scope);
    rerenderScopeMap(scope);
    window.showToast(`已添加地形「${def.label}」（记得点击顶部保存世界包）。`, "ok");
  }

  function deleteSelectedTerrain(scope) {
    const st = editState[scope];
    if (!st.selectedId) return window.showToast("请先点击选中一块地形。", "info");
    const list = getTerrainsArray(scope, false);
    const idx = list.findIndex(t => t && t.id === st.selectedId);
    if (idx < 0) return;
    list.splice(idx, 1);
    st.selectedId = null;
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    syncToolbarUi(scope);
    rerenderScopeMap(scope);
  }

  function getCityPositionsList() {
    const cities = (window.pack && window.pack.world_config && window.pack.world_config.cities) || [];
    return cities.map(c => {
      const p = typeof window.getDisplayNodePos === "function" ? window.getDisplayNodePos(c.name) : c.pos;
      return p ? { name: c.name, x: Number(p.x), y: Number(p.y) } : null;
    }).filter(Boolean);
  }

  function isFarFromAllCities(x, y, cityPts, minDist = 170) {
    return cityPts.every(c => Math.hypot(c.x - x, c.y - y) >= minDist);
  }

  function makeBlobPolygon(cx, cy, rx, ry, seedStr, lobes = 7) {
    const sd = hashSeed(seedStr);
    const pts = [];
    for (let i = 0; i < lobes; i += 1) {
      const a = (i / lobes) * Math.PI * 2;
      const scale = 0.78 + pseudoRand(sd, i) * 0.42;
      pts.push([Math.round(cx + Math.cos(a) * rx * scale), Math.round(cy + Math.sin(a) * ry * scale)]);
    }
    return pts;
  }

  function buildSpecialWorldBackdrop(biome, dims, existing) {
    const sky = biome === "cloud_sea";
    const kind = sky ? "sky_island" : "star_region";
    const areas = existing.filter(t => t && (readFeatureNote(t).kind || t.kind) === kind
      && t.shape === "polygon" && Array.isArray(t.points) && t.points.length >= 3
      && t.points.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])));
    const meta = window.pack?.pack_meta || {};
    const seed = window.LivingWorldStudioMapEngine?.getTerrainSeed?.(window.pack) || String(meta.terrain_seed ?? "").trim()
      || `${meta.name || "world"}:${meta.map_width || 2400}:${meta.map_height || 1500}`;
    const backdrop = areas.length ? [] : sampleWorldLandmarks({ dims, seed }, biome);
    const occupied = [...areas, ...backdrop].map(feature => ({
      points: feature.points,
      x: feature.points.reduce((sum, p) => sum + p[0], 0) / feature.points.length,
      y: feature.points.reduce((sum, p) => sum + p[1], 0) / feature.points.length,
      radius: 19 + hashSeed(feature.id || feature.name || "星区") % 9
    }));
    // 补景跟随显示坐标，角色视角沿用城市节点的感知规则。
    for (const city of window.pack?.world_config?.cities || []) {
      if (!city || window.getMapCityKnowledge?.(city) === "unknown") continue;
      const pos = window.getDisplayNodePos?.(city.name) || city.pos;
      if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)
        || pos.x < 0 || pos.x > dims.w || pos.y < 0 || pos.y > dims.h) continue;
      const covered = occupied.some(feature => sky ? pointInPolygon(pos.x, pos.y, feature.points)
        : Math.hypot(pos.x - feature.x, pos.y - feature.y) < feature.radius);
      if (covered) continue;
      const id = `city_backdrop_${hashSeed(`${seed}:${kind}:${city.name}`)}`;
      const points = makeBlobPolygon(pos.x, pos.y, sky ? 77 : 39, sky ? 53 : 39, id, 12);
      backdrop.push({ id, kind, shape: "polygon", points, visualCenter: sky ? undefined : { x: pos.x, y: pos.y } });
      occupied.push({ points, x: pos.x, y: pos.y, radius: 36 });
    }
    return backdrop;
  }

  function localLandmark(terrain) {
    const label = WORLD_TERRAIN_DEFS[terrain.kind]?.label || "地貌";
    const [words, description] = LOCAL_LANDMARKS[terrain.kind] || ["风栖 晓雾 暮云 远岚", "随季节可见不同的天光与景色。"];
    const names = words.split(" ");
    return { name: names[hashSeed(terrain.id) % names.length] + label, description, event_tags: [terrain.kind] };
  }

  function fillLocalWorldLore(list, selection = list) {
    const occupied = new Set(list.map(item => String(item?.name || "").trim()).filter(Boolean));
    let changed = 0;
    for (const feature of selection) {
      if (!feature || typeof feature !== "object" || !Array.isArray(feature.points) || feature.points.length < 2) continue;
      const current = readFeatureNote(feature);
      const kind = current.kind || feature.kind;
      if (!Object.hasOwn(WORLD_TERRAIN_DEFS, kind)) continue;
      const label = WORLD_TERRAIN_DEFS[kind].label;
      const name = String(feature.name || "").trim();
      const fillName = !name || name === label || name === kind;
      const fillDescription = !current.description.trim();
      const fillTags = !current.event_tags.some(tag => typeof tag === "string" && tag.trim());
      if (!fillName && !fillDescription && !fillTags) continue;
      const local = localLandmark({ ...feature, kind });
      if (fillName) {
        let candidate = local.name;
        for (let suffix = 2; occupied.has(candidate); suffix += 1) candidate = `${local.name} ${suffix}`;
        feature.name = candidate;
        occupied.add(candidate);
      }
      if (fillDescription || fillTags) {
        // 沿用现有备注格式，保留后端用于航线判断的原始地貌类型。
        feature.note = updateFeatureNote({ ...feature }, {
          description: fillDescription ? local.description : current.description,
          event_tags: fillTags ? local.event_tags : current.event_tags
        }).note;
      }
      changed += 1;
    }
    return changed;
  }

  function shapeSkyLand(terrain, anchors, options) {
    const { dims, columns, rows, seaLevel, seed } = terrain;
    const values = terrain.values.slice();
    const unit = Math.min(dims.w, dims.h);
    const cellW = dims.w / (columns - 1), cellH = dims.h / (rows - 1);
    const salt = hashSeed(seed);
    const target = 6 + salt % 3;
    const padding = Math.max(unit * 0.022, 2 * Math.max(cellW, cellH));
    const gap = Math.max(unit * 0.029, 3 * Math.max(cellW, cellH));
    const cores = anchors.map(([x, y]) => ({ x, y, inner: padding }));

    // 合并彼此过近的城址，用包围圆保留同簇所有城市的岛基。
    while (cores.length > 1) {
      let best = Infinity, first = 0, second = 1, distance = 0;
      for (let a = 0; a < cores.length - 1; a += 1) {
        for (let b = a + 1; b < cores.length; b += 1) {
          const u = cores[a], v = cores[b];
          const span = Math.hypot(v.x - u.x, v.y - u.y);
          const clearance = span - u.inner - v.inner;
          if (clearance < best) {
            best = clearance;
            first = a;
            second = b;
            distance = span;
          }
        }
      }
      if (best >= gap && cores.length <= target) break;
      const a = cores[first], b = cores[second];
      if (a.inner < distance + b.inner && b.inner < distance + a.inner) {
        const inner = (distance + a.inner + b.inner) * 0.5;
        const shift = (inner - a.inner) / distance;
        cores[first] = { x: a.x + (b.x - a.x) * shift, y: a.y + (b.y - a.y) * shift, inner };
      } else if (b.inner > a.inner) {
        cores[first] = b;
      }
      cores.splice(second, 1);
    }

    while (cores.length < target) {
      let best = null;
      for (let i = 0; i < 520; i += 1) {
          const x = (0.08 + pseudoRand(salt, i + 1000) * 0.84) * dims.w;
          const y = (0.09 + pseudoRand(salt, i + 2000) * 0.76) * dims.h;
          let room = Math.min(x, dims.w - x, y, dims.h - y);
          for (const core of cores) room = Math.min(room, Math.hypot(core.x - x, core.y - y) - core.inner - gap);
          if (room < padding) continue;
          const elevation = values[Math.round(y / cellH) * columns + Math.round(x / cellW)];
          const score = room / unit + elevation * 0.07 + pseudoRand(salt, i + 3000) * 0.055;
          if (!best || score > best.score) best = { x, y, inner: padding, score };
      }
      if (!best) break;
      cores.push(best);
    }

    const outlines = cores.length === target ? cores.map((core, index) => {
      const { x, y, inner } = core;
      let room = Math.max(inner, Math.min(x, dims.w - x, y, dims.h - y) - unit * 0.018);
      for (const other of cores) {
        if (other === core) continue;
        const spare = Math.hypot(other.x - x, other.y - y) - inner - other.inner - gap;
        room = Math.min(room, inner + Math.max(0, spare) * 0.5);
      }
      // 两核之间均分可用余量，裂谷保留固定宽度。低频扰动只作用于各自的岸线。
      const desired = Math.max(inner, unit * (0.091 + options.terrain_landmass * 0.071
        - (options.terrain_sea_level - 0.48) * 0.14 + pseudoRand(salt, index + 40) * 0.027));
      const radius = Math.min(room, desired);
      const phase = pseudoRand(salt, index + 80) * Math.PI * 2;
      return { x, y, rx: radius, ry: radius * (0.78 + pseudoRand(salt, index + 140) * 0.22), phase,
        sites: anchors.filter(([ax, ay]) => Math.hypot(ax - x, ay - y) <= inner - padding + 0.001) };
    }) : splitSkyLand(anchors, dims, target, padding, gap, salt);

    const land = new Uint8Array(values.length);
    const islandRims = outlines.map(({ x, y, rx, ry, phase, sites }) => {
      const organic = angle => {
        const wave = 0.81 + 0.11 * Math.sin(angle * 3 + phase) + 0.055 * Math.cos(angle * 5 - phase)
          + 0.024 * Math.sin(angle * 9 + phase * 2);
        return wave / Math.hypot(Math.cos(angle) / rx, Math.sin(angle) / ry);
      };
      const bumps = sites.map(([ax, ay]) => {
        const angle = Math.atan2(ay - y, ax - x);
        const reach = Math.hypot(ax - x, ay - y);
        return { angle, rise: Math.max(0, reach + padding * 0.62 - organic(angle)) };
      }).filter(bump => bump.rise > 0);
      const rim = angle => organic(angle) + Math.max(0, ...bumps.map(bump =>
        bump.rise * Math.exp((Math.cos(angle - bump.angle) - 1) / 0.052)));
      const radius = Math.max(rx, ry) + Math.max(0, ...bumps.map(bump => bump.rise));
      const right = Math.min(columns - 1, Math.ceil((x + radius) / cellW));
      const bottom = Math.min(rows - 1, Math.ceil((y + radius) / cellH));
      for (let row = Math.max(0, Math.floor((y - radius) / cellH)); row <= bottom; row += 1) {
        const dy = row * cellH - y;
        for (let col = Math.max(0, Math.floor((x - radius) / cellW)); col <= right; col += 1) {
          const dx = col * cellW - x;
          const distance = Math.hypot(dx, dy);
          if (distance > radius) continue;
          const edge = rim(Math.atan2(dy, dx));
          if (distance >= edge) continue;
          const i = row * columns + col;
          const fade = Math.min(1, (edge - distance) / (unit * 0.037));
          const relief = Math.max(0.11, Math.min(1 - seaLevel, 0.17 + (values[i] - 0.44) * 0.53));
          values[i] = seaLevel + Math.max(0.002, fade * relief);
          land[i] = 1;
        }
      }
      return Array.from({ length: 64 }, (_, i) => {
        const angle = i * Math.PI / 32;
        const radius = rim(angle);
        return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
      });
    });
    for (let i = 0; i < values.length; i += 1) {
      if (!land[i]) values[i] = Math.min(values[i], seaLevel - 0.045);
    }
    return { values, islandRims };
  }

  function splitSkyLand(anchors, dims, count, padding, gap, salt) {
    // 密集城市的包围圆可能吞掉相邻空域。此时沿城际间隙分区，每区保留自己的岛基。
    const regions = [{ bounds: [-padding, -padding, dims.w + padding, dims.h + padding], anchors }];
    const minSpan = Math.min(dims.w, dims.h) * 0.065;
    while (regions.length < count) {
      let best = null;
      for (const region of regions) {
        const { bounds } = region;
        for (let axis = 0; axis < 2; axis += 1) {
          const start = bounds[axis], end = bounds[axis + 2];
          const breadth = bounds[3 - axis] - bounds[1 - axis];
          const stops = [start, ...region.anchors.map(point => point[axis]).sort((a, b) => a - b), end];
          for (let i = 1; i < stops.length; i += 1) {
            const width = stops[i] - stops[i - 1];
            if (width < padding * 2.25) continue;
            const pos = Math.max(stops[i - 1] + padding, Math.min(stops[i] - padding, (start + end) * 0.5));
            const halfGap = Math.min(gap * 0.5, width * 0.22);
            const span = Math.min(pos - start, end - pos) - halfGap;
            if (span < minSpan) continue;
            const score = span * Math.sqrt(breadth) + Math.min(width, gap * 2) * 4;
            if (!best || score > best.score) best = { region, axis, pos, halfGap, score };
          }
        }
      }
      if (!best) break;
      const { region, axis, pos, halfGap } = best;
      const first = [...region.bounds], second = [...region.bounds];
      first[axis + 2] = pos - halfGap;
      second[axis] = pos + halfGap;
      regions.splice(regions.indexOf(region), 1,
        { bounds: first, anchors: region.anchors.filter(point => point[axis] < pos) },
        { bounds: second, anchors: region.anchors.filter(point => point[axis] >= pos) });
    }
    return regions.map(({ bounds, anchors }, index) => {
      let [left, top, right, bottom] = bounds;
      const xs = anchors.map(([x]) => x), ys = anchors.map(([, y]) => y);
      const insetX = (right - left) * 0.11, insetY = (bottom - top) * 0.12;
      left = Math.min(left + insetX, Math.min(...xs) - padding * 0.4);
      top = Math.min(top + insetY, Math.min(...ys) - padding * 0.4);
      right = Math.max(right - insetX, Math.max(...xs) + padding * 0.4);
      bottom = Math.max(bottom - insetY, Math.max(...ys) + padding * 0.4);
      const x = left + (right - left) * (0.43 + pseudoRand(salt, 4000 + index) * 0.14);
      const y = top + (bottom - top) * (0.39 + pseudoRand(salt, 4100 + index) * 0.22);
      return { x, y, rx: Math.min(x - left, right - x), ry: Math.min(y - top, bottom - y), sites: anchors,
        phase: pseudoRand(salt, 4200 + index) * Math.PI * 2 };
    });
  }

  function riverSpacing(columns, rows) {
    const radius = Math.max(2, Math.round(columns * 0.008));
    const owner = new Int32Array(columns * rows);
    const vectors = [[0, 0]];
    function direction(path, index) {
      const a = path[Math.max(0, index - 2)], b = path[Math.min(path.length - 1, index + 2)];
      const dx = b % columns - a % columns, dy = Math.floor(b / columns) - Math.floor(a / columns);
      const length = Math.hypot(dx, dy) || 1;
      return [dx / length, dy / length];
    }
    return path => {
      const directions = path.map((_, index) => direction(path, index));
      let parallel = 0;
      for (let i = 0; i < path.length - 1; i += 1) {
        const [dx, dy] = directions[i];
        const [ax, ay] = vectors[owner[path[i]]];
        parallel = Math.abs(dx * ax + dy * ay) > 0.86 ? parallel + 1 : 0;
        if (parallel >= Math.max(3, radius)) return false;
      }
      // 用最近已有河段的方向占用邻域，允许夹角明显的支流在共用节点汇入。
      for (let i = 0; i < path.length - 1; i += 1) {
        const x = path[i] % columns, y = Math.floor(path[i] / columns);
        const id = vectors.push(directions[i]) - 1;
        for (let row = Math.max(0, y - radius); row <= Math.min(rows - 1, y + radius); row += 1) {
          for (let col = Math.max(0, x - radius); col <= Math.min(columns - 1, x + radius); col += 1) {
            if ((col - x) ** 2 + (row - y) ** 2 > radius ** 2) continue;
            const j = row * columns + col;
            if (!owner[j] || j === path[i]) owner[j] = id;
          }
        }
      }
      return true;
    };
  }

  function sampleWorldLandmarks(terrain, biome) {
    const { dims, seed, columns, rows, seaLevel, values, humidity } = terrain;
    const items = [];
    const add = (kind, index, shape, points, width, sampled = true, extraNote = null) => {
      const id = `nature_${hashSeed(seed).toString(36)}_${kind}_${index}`;
      const item = { id, kind, shape, points, width, sampled, unbuildable: WORLD_TERRAIN_DEFS[kind].unbuildable };
      const { name, ...note } = localLandmark(item);
      item.name = name;
      if (extraNote && Array.isArray(extraNote.lakeCenter)) item.lakeCenter = extraNote.lakeCenter;
      items.push(updateFeatureNote(item, { ...note, ...(extraNote || {}), kind, sampled }));
    };
    if (biome === "deep_space" || (biome === "cloud_sea" && !values)) {
      const sky = biome === "cloud_sea";
      const spots = [[0.16, 0.26], [0.42, 0.19], [0.73, 0.27], [0.85, 0.54], [0.56, 0.56], [0.27, 0.67], [0.69, 0.82]];
      spots.forEach(([x, y], i) => {
        const salt = hashSeed(`${seed}:${biome}`);
        const cx = dims.w * (x + (pseudoRand(salt, i) - 0.5) * 0.09);
        const cy = dims.h * (y + (pseudoRand(salt, i + 33) - 0.5) * 0.11);
        const size = 0.7 + pseudoRand(salt, i + 80) * 0.6;
        add(sky ? "sky_island" : "star_region", i, "polygon",
          makeBlobPolygon(cx, cy, dims.w * size * 0.068, dims.h * size * 0.071, `${seed}:${i}`, 12), 24, false);
      });
      return items;
    }
    (terrain.ranges || []).forEach((range, i) => {
      const points = range.filter(([x, y]) => {
        const ix = Math.max(0, Math.min(columns - 1, Math.round(x)));
        const iy = Math.max(0, Math.min(rows - 1, Math.round(y)));
        return values[iy * columns + ix] > seaLevel + 0.1;
      }).map(([x, y]) => [x * dims.w / (columns - 1), y * dims.h / (rows - 1)]);
      if (points.length >= 2) add("mountain", i, "polyline", points, 95);
    });
    const toWorld = points => points.map(([x, y]) => [x * dims.w, y * dims.h]);
    (terrain.islandRims || []).forEach((rim, i) => add("sky_island", i, "polygon", rim, 24));
    (terrain.riverLines || []).forEach((river, i) => add("river", i, "polyline", toWorld(river.points), 12));
    (Array.isArray(terrain.lakes) ? terrain.lakes : []).forEach((lake, i) => {
      const pts = window.LivingWorldTerrain.lakePolygonPoints(lake);
      if (!pts.length) return;
      const center = Array.isArray(lake?.center) && Number.isFinite(lake.center[0]) && Number.isFinite(lake.center[1])
        ? [Math.round(lake.center[0] * dims.w * 10) / 10, Math.round(lake.center[1] * dims.h * 10) / 10]
        : undefined;
      add("lake", i, "polygon", toWorld(pts), 15, true, center ? { lakeCenter: center } : null);
    });
    const zones = { forest: [], ocean: [] };
    // 取样识别主要林区与海域，空间去重后保存为独立可编辑条目。
    for (let y = 6; y < rows - 6; y += 4) {
      for (let x = 6; x < columns - 6; x += 4) {
        const i = y * columns + x;
        const kind = values[i] < seaLevel - 0.08 ? "ocean"
          : values[i] > seaLevel + 0.03 && values[i] < 0.67 && humidity[i] > 0.66 ? "forest" : "";
        if (!kind) continue;
        const radius = kind === "ocean" ? 5 : 4;
        if (x < radius || x + radius >= columns || y < radius || y + radius >= rows) continue;
        if (![-radius, radius].every(d => [i + d, i + d * columns].every(n => kind === "ocean" ? values[n] < seaLevel : values[n] > seaLevel && humidity[n] > 0.58))) continue;
        zones[kind].push({ x, y, score: kind === "ocean" ? -values[i] : humidity[i] });
      }
    }
    for (const [kind, candidates] of Object.entries(zones)) {
      const picked = [];
      candidates.sort((a, b) => b.score - a.score);
      for (const spot of candidates) {
        if (picked.length >= 3) break;
        if (picked.some(p => Math.hypot((p.x - spot.x) / columns, (p.y - spot.y) / rows) < 0.18)) continue;
        const i = picked.length;
        picked.push(spot);
        const radius = kind === "ocean" ? 5 : 4;
        add(kind === "ocean" && biome === "cloud_sea" ? "cloud_sea" : kind, i, "polygon", makeBlobPolygon(spot.x * dims.w / (columns - 1), spot.y * dims.h / (rows - 1),
          radius * dims.w / columns, radius * dims.h / rows, `${seed}:${kind}:${i}`, 12), 16);
      }
    }
    return items;
  }

  function buildAutoWorldTerrainsList(existingList) {
    const dims = typeof window.getActiveMapWorldSize === "function" ? window.getActiveMapWorldSize() : { w: 2400, h: 1500 };
    const cityPts = getCityPositionsList();
    const existing = Array.isArray(existingList) ? existingList : [];
    const biome = getActiveWorldBiomeStyle();
    const generated = [];
    const stamp = Date.now().toString(36);

    const hasKind = (k) => existing.some(t => t && t.kind === k);
    const tryPickSpot = (candPts, minDist) => candPts.find(([x, y]) => isFarFromAllCities(x, y, cityPts, minDist));

    if (biome === "deep_space") {
      if (!hasKind("deep_space")) {
        generated.push({
          id: `tr_auto_space_${stamp}`,
          name: "外环星云带", kind: "deep_space", shape: "polygon",
          points: makeBlobPolygon(dims.w * 0.72, dims.h * 0.35, 340, 220, "space1"),
          width: 24, unbuildable: false
        });
      }
    } else if (biome === "cloud_sea") {
      if (!hasKind("cloud_sea")) {
        generated.push({
          id: `tr_auto_cloud_${stamp}`,
          name: "无垠云海", kind: "cloud_sea", shape: "polygon",
          points: [[60, Math.round(dims.h * 0.74)], [dims.w - 60, Math.round(dims.h * 0.74)], [dims.w - 60, dims.h - 40], [60, dims.h - 40]],
          width: 24, unbuildable: true
        });
      }
      if (!hasKind("mountain")) {
        const mPt = tryPickSpot([[dims.w * 0.25, dims.h * 0.26], [dims.w * 0.75, dims.h * 0.26], [dims.w * 0.50, dims.h * 0.22]], 170);
        if (mPt) {
          generated.push({
            id: `tr_auto_mtn_${stamp}`,
            name: "浮空主峰", kind: "mountain", shape: "polygon",
            points: makeBlobPolygon(mPt[0], mPt[1], 190, 125, "skymtn"),
            width: 22, unbuildable: true
          });
        }
      }
    } else {
      let mtnCenter = null;
      if (!hasKind("mountain")) {
        mtnCenter = tryPickSpot([
          [dims.w * 0.26, dims.h * 0.24], [dims.w * 0.74, dims.h * 0.24],
          [dims.w * 0.50, dims.h * 0.20], [dims.w * 0.22, dims.h * 0.72]
        ], 185);
        if (mtnCenter) {
          generated.push({
            id: `tr_auto_mtn_${stamp}`,
            name: "翠岭山脉", kind: "mountain", shape: "polygon",
            points: makeBlobPolygon(mtnCenter[0], mtnCenter[1], 210, 130, "mtn_main"),
            width: 22, unbuildable: true
          });
        }
      }
      let sinkPt = null;
      if (!hasKind("ocean") && !hasKind("lake")) {
        const oceanCenter = tryPickSpot([
          [dims.w * 0.86, dims.h * 0.62], [dims.w * 0.14, dims.h * 0.66], [dims.w * 0.82, dims.h * 0.26]
        ], 200);
        if (oceanCenter) {
          sinkPt = oceanCenter;
          generated.push({
            id: `tr_auto_lake_${stamp}`,
            name: "澄碧大湖", kind: "lake", shape: "polygon",
            points: makeBlobPolygon(oceanCenter[0], oceanCenter[1], 200, 145, "lake_main"),
            width: 20, unbuildable: true
          });
        }
      }
      if (!hasKind("river") && mtnCenter) {
        const endPt = sinkPt || [Math.min(dims.w - 160, mtnCenter[0] + 680), Math.min(dims.h - 140, mtnCenter[1] + 420)];
        const midPt = [(mtnCenter[0] + endPt[0]) / 2 + 45, (mtnCenter[1] + endPt[1]) / 2 - 40];
        generated.push({
          id: `tr_auto_riv_${stamp}`,
          name: "清源长河", kind: "river", shape: "polyline",
          points: [[Math.round(mtnCenter[0]), Math.round(mtnCenter[1] + 40)], [Math.round(midPt[0]), Math.round(midPt[1])], [Math.round(endPt[0]), Math.round(endPt[1])]],
          width: 18, unbuildable: true
        });
      }
      [
        ["forest", "青翠林海", [[dims.w * 0.48, dims.h * 0.30], [dims.w * 0.34, dims.h * 0.74], [dims.w * 0.66, dims.h * 0.74]], 180, 120],
        ["grassland", "丰茂草原", [[dims.w * 0.60, dims.h * 0.48], [dims.w * 0.36, dims.h * 0.48], [dims.w * 0.50, dims.h * 0.78]], 210, 130],
        ["hill", "舒缓丘陵", [[dims.w * 0.18, dims.h * 0.45], [dims.w * 0.78, dims.h * 0.48], [dims.w * 0.42, dims.h * 0.22]], 170, 110]
      ].forEach(([kind, label, spots, rx, ry], idx) => {
        if (hasKind(kind)) return;
        const pt = tryPickSpot(spots, 165);
        if (pt) {
          generated.push({
            id: `tr_auto_${kind}_${stamp}_${idx}`,
            name: label, kind, shape: "polygon",
            points: makeBlobPolygon(pt[0], pt[1], rx, ry, `${kind}_${idx}`),
            width: 18, unbuildable: false
          });
        }
      });
    }
    return generated;
  }

  function previewAutoWorldTerrains() {
    if (window.LivingWorldStudioMapEngine?.activeBackdropRef?.()) {
      return window.showToast("自定义底图不使用随机地貌，可手动绘制真实地形区。", "info");
    }
    const current = getTerrainsArray("world", false);
    const existing = new Set(current.map(t => t?.id));
    const terrain = window.LivingWorldStudioMapEngine?.getState()?.terrain;
    const generated = terrain ? sampleWorldLandmarks(terrain, getActiveWorldBiomeStyle()).filter(t => !existing.has(t.id))
      : buildAutoWorldTerrainsList(current);
    if (!generated.length) {
      return window.showToast("当前地图已有同类地形或城市分布较密，无需再自动补铺。", "info");
    }
    editState.world.previewTerrains = generated;
    editState.world.previewSnapshot = calcWorldTerrainPreviewSnapshot();
    syncToolbarUi("world");
    rerenderScopeMap("world");
    window.showToast(`已生成 ${generated.length} 处自然地貌预览，满意请点击「应用地形到草稿」。`, "info");
  }

  function applyWorldTerrainPreview() {
    if (!Array.isArray(editState.world.previewTerrains) || !editState.world.previewTerrains.length) return;
    if (calcWorldTerrainPreviewSnapshot() !== editState.world.previewSnapshot) {
      editState.world.previewTerrains = null;
      editState.world.previewSnapshot = "";
      syncToolbarUi("world");
      rerenderScopeMap("world");
      return window.showToast("检测到世界地图城市或地形在预览后已变动，旧地形预览已自动作废，请重新生成预览。", "err");
    }
    const list = getTerrainsArray("world", true);
    list.push(...editState.world.previewTerrains);
    editState.world.previewTerrains = null;
    editState.world.previewSnapshot = "";
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    syncToolbarUi("world");
    rerenderScopeMap("world");
    window.showToast("已将自动铺设的自然地形写入草稿（保存后同步航线识别）。", "ok");
  }

  function cancelWorldTerrainPreview() {
    editState.world.previewTerrains = null;
    editState.world.previewSnapshot = "";
    syncToolbarUi("world");
    rerenderScopeMap("world");
  }

  function previewAutoCityRoads() {
    const cityObj = (typeof window.getActiveInteriorCityObj === "function") ? window.getActiveInteriorCityObj() : null;
    if (!cityObj) return;
    const terrains = getTerrainsArray("city", false, cityObj);
    const st = editState.city;
    const previous = st.previewCityName === cityObj.name ? st.previewLayout : cityObj._lastLayoutTemplate;
    const draft = window.buildCityGenerationDraft({ ...cityObj, _lastLayoutTemplate: previous }, window.pack?.pack_meta?.world_style, true, true);
    const next = draft.city.city_terrains;
    const roads = next.filter(item => !terrains.includes(item));
    if (!roads.some(item => item.kind === "road")) return window.showToast("现有建筑或地形挡住了可接驳的路网，草稿未改动。", "info");
    st.previewRoads = roads;
    st.previewDrop = terrains.filter(item => !next.includes(item));
    st.previewLayout = draft.lastLayoutTemplate;
    editState.city.previewCityName = String(cityObj.name || "");
    editState.city.previewSnapshot = calcCityRoadsPreviewSnapshot(cityObj);
    syncToolbarUi("city");
    rerenderScopeMap("city");
    window.showToast(`${draft.templateName} · ${roads.filter(r => r.kind === "bridge").length} 座跨水桥`, "info");
  }

  function applyCityRoadsPreview() {
    if (!Array.isArray(editState.city.previewRoads) || !editState.city.previewRoads.length) return;
    const cityObj = (typeof window.getActiveInteriorCityObj === "function") ? window.getActiveInteriorCityObj() : null;
    if (!cityObj || cityObj.name !== editState.city.previewCityName || calcCityRoadsPreviewSnapshot(cityObj) !== editState.city.previewSnapshot) {
      editState.city.previewRoads = null;
      editState.city.previewCityName = "";
      editState.city.previewSnapshot = "";
      syncToolbarUi("city");
      rerenderScopeMap("city");
      return window.showToast("检测到城内建筑或地形在预览后已变动，旧路网预览已自动作废，请重新生成预览。", "err");
    }
    const list = getTerrainsArray("city", true);
    list.splice(0, list.length, ...list.filter(item => !editState.city.previewDrop.includes(item)), ...editState.city.previewRoads);
    cityObj._lastLayoutTemplate = editState.city.previewLayout;
    editState.city.previewRoads = null;
    editState.city.previewCityName = "";
    editState.city.previewSnapshot = "";
    if (typeof window.markPackDirty === "function") window.markPackDirty();
    syncToolbarUi("city");
    rerenderScopeMap("city");
    window.showToast("已应用街区路网到草稿！可点击「贴路重排预览」让建筑紧贴街道排布。", "ok");
  }

  function cancelCityRoadsPreview() {
    editState.city.previewRoads = null;
    editState.city.previewCityName = "";
    editState.city.previewSnapshot = "";
    syncToolbarUi("city");
    rerenderScopeMap("city");
  }

  function syncToolbarUi(scope) {
    const bar = document.getElementById(scope === "world" ? "worldTerrainToolbar" : "cityTerrainToolbar");
    if (!bar) return;
    const st = editState[scope];
    const defsMap = scope === "world" ? WORLD_TERRAIN_DEFS : CITY_TERRAIN_DEFS;
    const sel = st.active ? getSelectedTerrain(scope) : null;
    bar.innerHTML = "";
    const more = document.getElementById(scope === "world" ? "worldTerrainMore" : "cityTerrainMore") || bar;
    if (more !== bar) more.replaceChildren();

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = st.active ? "warn-btn" : "";
    toggleBtn.textContent = st.active ? "退出地形编辑" : "绘制地形图层";
    toggleBtn.onclick = () => toggleTerrainEditMode(scope);
    const toggleSlot = document.querySelector(`[data-terrain-toggle="${scope}"]`);
    (toggleSlot || bar).replaceChildren(toggleBtn);

    if (scope === "world") {
      if (Array.isArray(st.previewTerrains) && st.previewTerrains.length) {
        const applyBtn = document.createElement("button");
        applyBtn.type = "button";
        applyBtn.className = "success";
        applyBtn.textContent = "应用地形到草稿";
        applyBtn.onclick = applyWorldTerrainPreview;
        bar.appendChild(applyBtn);

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.textContent = "取消地形预览";
        cancelBtn.onclick = cancelWorldTerrainPreview;
        bar.appendChild(cancelBtn);
      } else {
        const autoBtn = document.createElement("button");
        autoBtn.type = "button";
        autoBtn.textContent = "提取自然地貌";
        autoBtn.onclick = previewAutoWorldTerrains;
        more.appendChild(autoBtn);
      }
      const fillBtn = document.createElement("button");
      fillBtn.type = "button";
      fillBtn.textContent = "批量补全风物（本地词库）";
      fillBtn.onclick = () => {
        if (window.writeOpInFlight) return;
        const changed = fillLocalWorldLore(getTerrainsArray("world", false));
        if (changed) {
          window.markPackDirty?.();
          syncToolbarUi("world");
          rerenderScopeMap("world");
        }
        window.showToast?.(changed ? `已补全 ${changed} 处地貌的风物资料，保存世界包后生效。` : "已收录地貌没有需要补全的风物资料。", changed ? "ok" : "info");
      };
      more.appendChild(fillBtn);
      const routes = window.pack?.world_config?.routes || [];
      bar.dataset.lwRoutes = JSON.stringify(routes.map(route => [route?.from, route?.to, route?.one_way]));
      if (routes.length) {
        const routeSelect = document.createElement("select");
        routeSelect.style.width = "auto";
        routeSelect.setAttribute("aria-label", "预览航线沿途地貌");
        const placeholder = document.createElement("option");
        placeholder.textContent = "预览航线沿途地貌";
        placeholder.value = "";
        routeSelect.appendChild(placeholder);
        routes.forEach((route, index) => {
          if (!route?.from || !route?.to) return;
          const option = document.createElement("option");
          option.value = String(index);
          option.textContent = `${route.from} → ${route.to}`;
          routeSelect.appendChild(option);
        });
        const result = document.createElement("output");
        result.setAttribute("aria-live", "polite");
        routeSelect.onchange = () => {
          const route = routeSelect.value === "" ? null : window.pack?.world_config?.routes?.[Number(routeSelect.value)];
          if (!route) { result.textContent = ""; return; }
          const positions = getCityPositionsList();
          const a = positions.find(p => p.name === route.from), b = positions.find(p => p.name === route.to);
          if (!a || !b) { result.textContent = "航线端点缺少地图坐标"; return; }
          const regions = [...getTerrainsArray("world", false), ...(st.previewTerrains || [])];
          const engine = window.LivingWorldStudioMapEngine;
          const terrain = engine?.isProceduralBaseActive?.() ? engine.getState()?.terrain : null;
          if (terrain) {
            const savedById = new Map(regions.filter(Boolean).map(feature => [feature.id, feature]));
            for (const feature of sampleWorldLandmarks(terrain, getActiveWorldBiomeStyle())) {
              if (!savedById.has(feature.id)) regions.push(feature);
            }
          }
          const hits = getRoutePreviewTerrainHints(a, b, route.route_type, regions);
          result.textContent = hits.length ? hits.join("；") : "航线弧线未经过可识别的地貌";
        };
        more.append(routeSelect, result);
      }
    } else if (scope === "city") {
      if (Array.isArray(st.previewRoads) && st.previewRoads.length) {
        const applyBtn = document.createElement("button");
        applyBtn.type = "button";
        applyBtn.className = "success";
        applyBtn.textContent = "应用路网到草稿";
        applyBtn.onclick = applyCityRoadsPreview;
        bar.appendChild(applyBtn);

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.textContent = "换一套路网";
        nextBtn.onclick = previewAutoCityRoads;
        bar.appendChild(nextBtn);

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.textContent = "取消路网预览";
        cancelBtn.onclick = cancelCityRoadsPreview;
        bar.appendChild(cancelBtn);
      } else {
        const roadBtn = document.createElement("button");
        roadBtn.type = "button";
        roadBtn.textContent = "自动铺设街区路网";
        roadBtn.onclick = previewAutoCityRoads;
        more.appendChild(roadBtn);
      }
    }

    if (!st.active) return;

    if (scope === "world") {
      const brush = document.createElement("select");
      brush.style.width = "auto";
      brush.setAttribute("aria-label", "地形绘制工具");
      for (const [value, title] of [["", "逐点绘制 / 选择地貌"], ...Object.entries(BRUSHES)]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = title;
        brush.appendChild(option);
      }
      brush.value = st.brush;
      brush.onchange = () => {
        st.brush = brush.value;
        st.selectedId = null;
        st.draftPts = [];
        syncToolbarUi(scope);
        rerenderScopeMap(scope);
      };
      bar.appendChild(brush);
      if (st.brush) {
        const size = document.createElement("input");
        size.type = "range";
        size.min = "12";
        size.max = "120";
        size.value = String(st.brushSize);
        size.setAttribute("aria-label", "柔边画笔宽度");
        size.oninput = () => { st.brushSize = Number(size.value); };
        bar.appendChild(size);
        return;
      }
    }

    if (sel) {
      const modeTag = document.createElement("span");
      modeTag.className = "tag city";
      modeTag.textContent = `编辑中：${sel.name || sel.kind}`;
      bar.appendChild(modeTag);

      const newBtn = document.createElement("button");
      newBtn.type = "button";
      newBtn.textContent = "+ 画新地形";
      newBtn.onclick = () => {
        st.selectedId = null;
        st.draftPts = [];
        syncToolbarUi(scope);
        rerenderScopeMap(scope);
      };
      bar.appendChild(newBtn);
    }

    const feature = scope === "world" && sel ? readFeatureNote(sel) : null;
    const activeKind = sel ? (feature?.kind || sel.kind || st.kind) : st.kind;
    const activeDef = defsMap[activeKind] || defsMap.river;
    const activeName = sel ? String(sel.name || "") : st.name;
    const activeWidth = sel ? Number(sel.width || activeDef.width || 14) : Number(st.width || activeDef.width || 14);
    const activeUnbuildable = sel
      ? (sel.unbuildable !== undefined ? Boolean(sel.unbuildable) : Boolean(activeDef.unbuildable))
      : Boolean(st.unbuildable);

    if (scope === "world" && sel) {
      const scaleRow = document.createElement("span");
      scaleRow.className = "toolbar";
      const scaleInput = document.createElement("input"); scaleInput.type = "range"; scaleInput.min = "60"; scaleInput.max = "220"; scaleInput.value = String(Math.round((Number(sel.label_scale) || window.getWorldLabelScale?.("terrain") || 1) * 100)); scaleInput.setAttribute("aria-label", "地形名字号");
      scaleInput.oninput = () => { sel.label_scale = Number(scaleInput.value) / 100; window.markPackDirty?.(); rerenderScopeMap(scope); };
      const defaultBtn = document.createElement("button"); defaultBtn.type = "button"; defaultBtn.textContent = "恢复默认"; defaultBtn.onclick = () => { delete sel.label_scale; window.markPackDirty?.(); syncToolbarUi(scope); rerenderScopeMap(scope); };
      const positionBtn = document.createElement("button"); positionBtn.type = "button"; positionBtn.textContent = "重置文字位置"; positionBtn.onclick = () => { delete sel.label_x; delete sel.label_y; window.markPackDirty?.(); rerenderScopeMap(scope); };
      const scaleLabel = document.createElement("span"); scaleLabel.textContent = "地形名字号";
      scaleRow.append(scaleLabel, scaleInput, defaultBtn, positionBtn); bar.appendChild(scaleRow);
    }

    const kindSel = document.createElement("select");
    kindSel.style.width = "auto";
    Object.entries(defsMap).forEach(([k, d]) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = d.label;
      kindSel.appendChild(opt);
    });
    kindSel.value = activeKind;
    kindSel.onchange = () => {
      const nextKind = kindSel.value;
      const d = defsMap[nextKind] || defsMap.river;
      if (sel) {
        if (!feature?.brush && d.shape === "polygon" && (!Array.isArray(sel.points) || sel.points.length < 3)) {
          kindSel.value = activeKind;
          return window.showToast(`「${d.label}」为闭合区域地形，当前选中地形不足 3 个顶点。`, "err");
        }
        if (feature) updateFeatureNote(sel, { kind: nextKind, sampled: false });
        else sel.kind = nextKind;
        if (!feature?.brush) sel.shape = d.shape;
        sel.unbuildable = Boolean(d.unbuildable);
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        syncToolbarUi(scope);
        rerenderScopeMap(scope);
        return;
      }
      st.kind = nextKind;
      st.width = d.width;
      st.unbuildable = Boolean(d.unbuildable);
      st.draftPts = [];
      syncToolbarUi(scope);
      rerenderScopeMap(scope);
    };
    bar.appendChild(kindSel);

    const nameInput = document.createElement("input");
    nameInput.style.width = "120px";
    nameInput.placeholder = "名称(可选)";
    nameInput.value = activeName;
    nameInput.oninput = () => {
      if (sel) {
        sel.name = nameInput.value;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        rerenderScopeMap(scope);
      } else {
        st.name = nameInput.value;
      }
    };
    bar.appendChild(nameInput);

    if (feature) {
      for (const [field, title] of [["description", "风物与动物介绍"], ["event_tags", "事件标签（逗号分隔）"]]) {
        const input = document.createElement(field === "description" ? "textarea" : "input");
        input.placeholder = title;
        input.setAttribute("aria-label", title);
        input.value = field === "event_tags" && Array.isArray(feature[field]) ? feature[field].join("，") : String(feature[field] || "");
        input.oninput = () => {
          const value = field === "event_tags" ? [...new Set(input.value.split(/[,，\n]+/).map(tag => tag.trim()).filter(Boolean))] : input.value;
          updateFeatureNote(sel, { [field]: value });
          window.markPackDirty?.();
        };
        bar.appendChild(input);
      }
      const localBtn = document.createElement("button");
      localBtn.type = "button";
      localBtn.textContent = "用本地词库补全风物";
      localBtn.onclick = () => {
        if (window.writeOpInFlight || !fillLocalWorldLore(getTerrainsArray("world", false), [sel])) return;
        window.markPackDirty?.();
        syncToolbarUi(scope);
        rerenderScopeMap(scope);
      };
      bar.appendChild(localBtn);
      if (LEGACY_WORLD_TERRAIN_IDS.has(sel.id) && !feature.brush && activeKind !== "sky_island" && activeKind !== "star_region") {
        const overlayLabel = document.createElement("label");
        const overlay = document.createElement("input");
        overlay.type = "checkbox";
        overlay.checked = Boolean(feature.show_overlay);
        overlay.onchange = () => {
          if (window.writeOpInFlight) { overlay.checked = Boolean(readFeatureNote(sel).show_overlay); return; }
          sel.note = updateFeatureNote({ ...sel }, { show_overlay: overlay.checked || undefined }).note;
          window.markPackDirty?.();
          rerenderScopeMap(scope);
        };
        overlayLabel.append(overlay, document.createTextNode("在高清底图上显示旧地貌填色"));
        bar.appendChild(overlayLabel);
      }
      const geometryInput = document.createElement("textarea");
      geometryInput.setAttribute("aria-label", "地貌覆盖范围坐标");
      geometryInput.title = "世界坐标 [[x,y],…]，编辑后移出输入框以提交";
      geometryInput.value = JSON.stringify(sel.points);
      geometryInput.onchange = () => {
        try {
          const points = JSON.parse(geometryInput.value);
          const { w, h } = window.getActiveMapWorldSize?.() || { w: 2400, h: 1500 };
          const minimum = sel.shape === "polygon" ? 3 : 2;
          if (!Array.isArray(points) || points.length < minimum || points.length > 2048 || !points.every(p =>
            Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h)) {
            throw new Error("无效的地貌坐标");
          }
          sel.points = points;
          updateFeatureNote(sel, { sampled: false });
          window.markPackDirty?.();
          rerenderScopeMap(scope);
        } catch (_) {
          geometryInput.value = JSON.stringify(sel.points);
          window.showToast?.("请填写地图边界内的坐标，区域至少 3 个顶点，线条至少 2 个。", "err");
        }
      };
      bar.appendChild(geometryInput);
    }

    const widthInput = document.createElement("input");
    widthInput.type = "number";
    widthInput.min = "4";
    widthInput.max = "120";
    widthInput.style.width = "64px";
    widthInput.title = "线宽";
    widthInput.value = String(activeWidth);
    widthInput.oninput = () => {
      const val = Math.max(4, Math.min(120, Number(widthInput.value) || 14));
      if (sel) {
        sel.width = val;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        rerenderScopeMap(scope);
      } else {
        st.width = val;
      }
    };
    bar.appendChild(widthInput);

    const unbuildLbl = document.createElement("label");
    unbuildLbl.style.display = "inline-flex";
    unbuildLbl.style.alignItems = "center";
    unbuildLbl.style.gap = "4px";
    unbuildLbl.style.margin = "0";
    const unbuildChk = document.createElement("input");
    unbuildChk.type = "checkbox";
    unbuildChk.style.width = "auto";
    unbuildChk.checked = activeUnbuildable;
    unbuildChk.onchange = () => {
      if (sel) {
        sel.unbuildable = unbuildChk.checked;
        if (typeof window.markPackDirty === "function") window.markPackDirty();
        rerenderScopeMap(scope);
      } else {
        st.unbuildable = unbuildChk.checked;
      }
    };
    unbuildLbl.appendChild(unbuildChk);
    unbuildLbl.appendChild(document.createTextNode("不可建区"));
    bar.appendChild(unbuildLbl);

    if (!sel) {
      const finishBtn = document.createElement("button");
      finishBtn.type = "button";
      finishBtn.className = "success";
      finishBtn.textContent = `完成绘制 (${st.draftPts.length}点)`;
      finishBtn.onclick = () => finishDraftTerrain(scope);
      bar.appendChild(finishBtn);

      const undoBtn = document.createElement("button");
      undoBtn.type = "button";
      undoBtn.textContent = "撤回点";
      undoBtn.disabled = st.draftPts.length === 0;
      undoBtn.onclick = () => { st.draftPts.pop(); syncToolbarUi(scope); rerenderScopeMap(scope); };
      bar.appendChild(undoBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "danger";
    delBtn.textContent = "删除选中";
    delBtn.disabled = !st.selectedId;
    delBtn.onclick = () => deleteSelectedTerrain(scope);
    bar.appendChild(delBtn);
  }

  function renderLegend(containerId, scope) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const defsMap = scope === "world" ? WORLD_TERRAIN_DEFS : CITY_TERRAIN_DEFS;
    el.innerHTML = "";
    Object.values(defsMap).forEach(d => {
      const item = document.createElement("span");
      item.className = "terrain-legend-item";
      const sw = document.createElement("span");
      sw.className = "terrain-swatch";
      sw.style.background = d.swatch;
      item.appendChild(sw);
      item.appendChild(document.createTextNode(d.label));
      el.appendChild(item);
    });
  }

  // ---------- 几何避让与沿途地形检测 ----------
  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 <= 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function pointInPolygon(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1];
      const xj = pts[j][0], yj = pts[j][1];
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function isPointInTerrain(px, py, t) {
    if (!t || !Array.isArray(t.points) || t.points.length < 2) return false;
    if ((t.shape === "polygon" || t.kind === "pond") && t.points.length >= 3) {
      return pointInPolygon(px, py, t.points);
    }
    const halfW = Math.max(8, (Number(t.width) || 16) / 2);
    for (let i = 0; i < t.points.length - 1; i += 1) {
      if (distToSegment(px, py, t.points[i][0], t.points[i][1], t.points[i + 1][0], t.points[i + 1][1]) <= halfW) {
        return true;
      }
    }
    return false;
  }

  function isTerrainUnbuildable(t) {
    if (!t) return false;
    if (typeof t.unbuildable === "boolean") return t.unbuildable;
    return WATER_KINDS.has(t.kind); // Roads are now buildable by default
  }

  function isCityCellUnbuildable(cityObj, gx, gy, buildingType = "", cellSize = 40) {
    const terrains = Array.isArray(cityObj && cityObj.city_terrains) ? cityObj.city_terrains : [];
    if (!terrains.length) return false;
    const cx = (gx + 0.5) * cellSize;
    const cy = (gy + 0.5) * cellSize;

    // 1) 同格存在可通行桥梁时优先放行，防止跨河石桥被同格道路/河道误挡
    const hasPassableBridge = terrains.some(
      t => t && t.kind === "bridge" && t.unbuildable !== true && isPointInTerrain(cx, cy, t)
    );
    if (hasPassableBridge) return false;

    // 2) 非水域不可建地形（如道路及显式不可建高地/林木）
    const blockedByNonWater = terrains.some(
      t => t && !WATER_KINDS.has(t.kind) && isTerrainUnbuildable(t) && isPointInTerrain(cx, cy, t)
    );
    if (blockedByNonWater) return true;

    // 3) 显式可通行道路覆盖水域时放行
    const hasPassableRoad = terrains.some(
      t => t && t.kind === "road" && t.unbuildable !== true && isPointInTerrain(cx, cy, t)
    );
    if (hasPassableRoad) return false;

    // 4) 不可建水域阻挡
    return terrains.some(t => t && WATER_KINDS.has(t.kind) && isTerrainUnbuildable(t) && isPointInTerrain(cx, cy, t));
  }

  function isCityCellNearWater(cityObj, gx, gy, cellSize = 40) {
    const terrains = Array.isArray(cityObj && cityObj.city_terrains) ? cityObj.city_terrains : [];
    if (!terrains.length || isCityCellUnbuildable(cityObj, gx, gy, "", cellSize)) return false;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isCityCellUnbuildable(cityObj, gx + dx, gy + dy, "", cellSize));
  }

  function segmentsIntersect(a1, a2, b1, b2) {
    const EPS = 1e-6;
    const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const onSegment = (p, q, r) => (
      q[0] >= Math.min(p[0], r[0]) - EPS && q[0] <= Math.max(p[0], r[0]) + EPS &&
      q[1] >= Math.min(p[1], r[1]) - EPS && q[1] <= Math.max(p[1], r[1]) + EPS
    );
    const d1 = cross(a1, a2, b1);
    const d2 = cross(a1, a2, b2);
    const d3 = cross(b1, b2, a1);
    const d4 = cross(b1, b2, a2);
    if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) &&
        ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) {
      return true;
    }
    if (Math.abs(d1) <= EPS && onSegment(a1, b1, a2)) return true;
    if (Math.abs(d2) <= EPS && onSegment(a1, b2, a2)) return true;
    if (Math.abs(d3) <= EPS && onSegment(b1, a1, b2)) return true;
    if (Math.abs(d4) <= EPS && onSegment(b1, a2, b2)) return true;
    return false;
  }

  function getRouteTerrainHints(p1, p2, worldTerrains, includeWidth = false) {
    if (!p1 || !p2 || !Array.isArray(worldTerrains)) return [];
    return getTerrainHintsAlongPath([[p1.x, p1.y], [p2.x, p2.y]], worldTerrains, includeWidth);
  }

  function getRoutePreviewTerrainHints(p1, p2, routeType, worldTerrains) {
    if (!p1 || !p2 || ![p1.x, p1.y, p2.x, p2.y].every(Number.isFinite) || !Array.isArray(worldTerrains)) return [];
    // 与世界大地图的 SVG 二次贝塞尔航线使用相同的控制点及坐标精度。
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const bend = (routeType === "air" ? -0.18 : routeType === "sea" ? 0.14 : 0.08) * Math.min(360, length);
    const round = value => Number(value.toFixed(1));
    const start = [round(p1.x), round(p1.y)], end = [round(p2.x), round(p2.y)];
    const control = [round((p1.x + p2.x) / 2 - dy * bend / length), round((p1.y + p2.y) / 2 + dx * bend / length)];
    const segments = Math.max(1, Math.ceil(Math.sqrt(2 * Math.abs(bend))));
    const path = Array.from({ length: segments + 1 }, (_, index) => {
      const t = index / segments, s = 1 - t;
      return start.map((value, axis) => s * s * value + 2 * s * t * control[axis] + t * t * end[axis]);
    });
    return getTerrainHintsAlongPath(path, worldTerrains, true);
  }

  function getTerrainHintsAlongPath(path, worldTerrains, includeWidth) {
    const hits = [];
    worldTerrains.forEach(t => {
      if (!t || !Array.isArray(t.points) || t.points.length < 2) return;
      const pts = t.points;
      if (!pts.every(p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite))) return;
      const area = t.shape === "polygon" && pts.length >= 3;
      const halfWidth = includeWidth && t.shape === "polyline" ? (Number(t.width) || 16) / 2 : 0;
      for (let step = 1; step < path.length; step += 1) {
        const a = path[step - 1], b = path[step];
        let crossed = area && (pointInPolygon(...a, pts) || pointInPolygon(...b, pts));
        const edgeCount = area ? pts.length : pts.length - 1;
        for (let i = 0; !crossed && i < edgeCount; i += 1) {
          const start = pts[i], end = pts[(i + 1) % pts.length];
          crossed = segmentsIntersect(a, b, start, end);
          if (!crossed && halfWidth > 0) {
            const distance = Math.min(distToSegment(...a, start[0], start[1], end[0], end[1]),
              distToSegment(...b, start[0], start[1], end[0], end[1]),
              distToSegment(start[0], start[1], ...a, ...b), distToSegment(end[0], end[1], ...a, ...b));
            crossed = distance <= halfWidth;
          }
        }
        if (!crossed) continue;
        const kind = readFeatureNote(t).kind || t.kind;
        const label = WORLD_TERRAIN_DEFS[kind]?.label || kind;
        hits.push({ step, text: `沿途经过${label}「${t.name || label}」` });
        break;
      }
    });
    hits.sort((a, b) => a.step - b.step);
    return [...new Set(hits.map(hit => hit.text))];
  }

  function init() {
    syncToolbarUi("world");
    renderLegend("worldTerrainLegend", "world");
    syncToolbarUi("city");
    renderLegend("cityTerrainLegend", "city");
    const controls = document.getElementById("worldProceduralTerrainControls");
    if (controls && !controls.dataset.lwFeatureRefreshBound) {
      controls.dataset.lwFeatureRefreshBound = "1";
      controls.addEventListener("change", ev => {
        if (ev.target.matches("[data-studio-theme], [data-studio-terrain]")) rerenderScopeMap("world");
      });
      controls.addEventListener("click", ev => {
        if (ev.target.closest("[data-studio-reroll]")) rerenderScopeMap("world");
      });
    }
  }

  function renderWorldLayer(svg) {
    bindWorldBrush(svg);
    bindWorldBrowseHover(svg);
    const terrains = getTerrainsArray("world", false);
    renderTerrainLayer(svg, terrains, "world", WORLD_TERRAIN_DEFS);
    const bar = document.getElementById("worldTerrainToolbar");
    const routes = window.pack?.world_config?.routes || [];
    const routeSnapshot = JSON.stringify(routes.map(route => [route?.from, route?.to, route?.one_way]));
    if (bar && (bar.childElementCount === 0 || bar.dataset.lwRoutes !== routeSnapshot)) syncToolbarUi("world");
    renderLegend("worldTerrainLegend", "world");
  }

  function renderCityOverlayLabels(svg, cityObj) {
    if (!svg || !Array.isArray(svg.__lwCityTerrainLabels) || !svg.__lwCityTerrainLabels.length) return;
    const ns = svg.namespaceURI;
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const cols = typeof CITY_GRID_COLS !== "undefined" ? CITY_GRID_COLS : (Number(cityObj?.grid_size?.cols) || 18);
    const rows = typeof CITY_GRID_ROWS !== "undefined" ? CITY_GRID_ROWS : (Number(cityObj?.grid_size?.rows) || 12);
    const step = typeof CITY_CELL_SIZE !== "undefined" ? CITY_CELL_SIZE : 40;
    const mapW = cols * step, mapH = rows * step;
    const buildingBoxes = [];
    ((cityObj && cityObj.buildings) || []).forEach(b => {
      const lay = b && b.layout;
      if (!lay) return;
      const x1 = Number(lay.x) * step, y1 = Number(lay.y) * step;
      const x2 = x1 + (Number(lay.w || b.w || 2)) * step, y2 = y1 + (Number(lay.h || b.h || 2)) * step;
      buildingBoxes.push({ x1, y1, x2, y2 });
    });
    const overlapsBuilding = (cx, cy, hw = 26, hh = 8) => buildingBoxes.some(
      b => cx + hw > b.x1 && cx - hw < b.x2 && cy + hh > b.y1 && cy - hh < b.y2
    );

    const lblLayer = createSvgEl("g", { class: "city-terrain-labels-top", "pointer-events": "none" });
    const placed = [];
    svg.__lwCityTerrainLabels.forEach(item => {
      if (!item || !item.name) return;
      let lx = Math.max(28, Math.min(mapW - 28, Number(item.x) || 0));
      let ly = Math.max(12, Math.min(mapH - 8, Number(item.y) || 0));
      const candidates = [[0, 0], [0, -14], [0, 14], [-22, 0], [22, 0]];
      for (const [dx, dy] of candidates) {
        const cx = Math.max(28, Math.min(mapW - 28, lx + dx));
        const cy = Math.max(12, Math.min(mapH - 8, ly + dy));
        if (!overlapsBuilding(cx, cy) && !placed.some(p => Math.abs(p.x - cx) < 42 && Math.abs(p.y - cy) < 15)) {
          lx = cx;
          ly = cy;
          break;
        }
      }
      placed.push({ x: lx, y: ly });
      const textW = Math.max(32, Math.min(82, item.name.length * 10 + 10));
      lblLayer.appendChild(createSvgEl("rect", {
        x: (lx - textW * 0.5).toFixed(1),
        y: (ly - 8.5).toFixed(1),
        width: textW.toFixed(1),
        height: "14",
        rx: "3",
        fill: isDark ? "rgba(15, 23, 42, 0.82)" : "rgba(255, 252, 245, 0.88)",
        stroke: isDark ? "rgba(148, 163, 184, 0.35)" : "rgba(146, 130, 102, 0.38)",
        "stroke-width": "0.8"
      }));
      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", lx.toFixed(1));
      txt.setAttribute("y", (ly + 1.5).toFixed(1));
      txt.setAttribute("font-size", "9.5");
      txt.setAttribute("font-weight", "700");
      txt.setAttribute("text-anchor", "middle");
      txt.setAttribute("fill", isDark ? "#e2e8f0" : "#3f382e");
      txt.textContent = item.name.length > 7 ? item.name.slice(0, 6) + "…" : item.name;
      lblLayer.appendChild(txt);
    });
    svg.appendChild(lblLayer);
  }

  function cityTerrainCaptions(list, city) {
    const place = String(city?.name || "").trim();
    const stem = place.replace(/[市城]$/u, "");
    return list.map(item => {
      let caption = String(item.name || "");
      for (const part of [place, stem]) {
        while (part && caption.startsWith(part + part)) caption = caption.slice(part.length);
      }
      return caption && caption !== item.name ? { ...item, name: caption } : item;
    });
  }

  function renderCityLayer(svg, cityObj, citySkin, preview = false) {
    const terrains = getTerrainsArray("city", false, cityObj);
    if (preview) {
      citySkin.terrain(svg, cityTerrainCaptions(terrains, cityObj), { defaults: CITY_TERRAIN_DEFS, interactive: false });
      return;
    }
    renderTerrainLayer(svg, terrains, "city", CITY_TERRAIN_DEFS, cityObj, citySkin);
    const bar = document.getElementById("cityTerrainToolbar");
    if (bar && bar.childElementCount === 0) syncToolbarUi("city");
    renderLegend("cityTerrainLegend", "city");
  }

  // ---------- 4) 平时浏览直接交互风物（悬停轻提示 + 右侧风物/危险度卡片 + 一键登记 + AI 润色） ----------
  const KIND_ICONS = {
    mountain: "🏔️", river: "〰️", lake: "💧", forest: "🌲",
    get ocean() { return window.lwIcon("waves", { size: 16 }); },
    grassland: "🌾", wetland: "🪷", desert: "🏜️", hill: "⛰️",
    cloud_sea: "☁️", deep_space: "🌌", sky_island: "🏝️", star_region: "✨", snowfield: "❄️"
  };
  let activeInspectedFeature = null;
  let featureEditOpen = false;
  let hoverLastAt = 0;

  function getRoleFogStatusAt(wx, wy) {
    if (window.mapPerspectiveMode !== "role") return "visible";
    const cities = window.pack?.world_config?.cities || [];
    if (!cities.length) return "visible";
    const dims = typeof window.getActiveMapWorldSize === "function" ? window.getActiveMapWorldSize() : { w: 2400, h: 1500 };
    const visionR = Math.max(300, Math.min(460, Math.round(Math.min(dims.w, dims.h) * 0.27)));
    const knowledgeMap = (window.worldState && window.worldState.city_knowledge) || {};
    let best = "unknown";
    for (const c of cities) {
      const p = typeof window.getDisplayNodePos === "function" ? window.getDisplayNodePos(c.name) : c.pos;
      if (!p) continue;
      const know = String(Object.prototype.hasOwnProperty.call(knowledgeMap, c.name) ? knowledgeMap[c.name] : (c.initial_knowledge || "visited"));
      if (know === "unknown") continue;
      const dist = Math.hypot(wx - p.x, wy - p.y);
      if (know === "visited" && dist <= visionR * 0.94) return "visible";
      if (know === "rumored" && dist <= visionR * 0.66) best = "rumored";
    }
    return best;
  }

  function ensureHoverTooltipEl(svg) {
    const stage = svg?.closest(".world-map-stage");
    if (!stage) return null;
    let tip = stage.querySelector("#worldFeatureHoverTip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "worldFeatureHoverTip";
      tip.className = "lw-feature-hover-tip";
      tip.style.display = "none";
      stage.appendChild(tip);
    }
    return tip;
  }

  function hideHoverTooltip() {
    const tip = document.getElementById("worldFeatureHoverTip");
    if (tip) tip.style.display = "none";
    document.getElementById("lwWorldHoverOutline")?.remove();
  }

  function inspectWorldPoint(wx, wy) {
    const fogStatus = getRoleFogStatusAt(wx, wy);
    if (fogStatus === "unknown") {
      return { fogStatus: "unknown", wx, wy };
    }
    const savedList = getTerrainsArray("world", false).filter(t => t && Array.isArray(t.points) && t.points.length >= 2);
    const engine = window.LivingWorldStudioMapEngine;
    const biome = getActiveWorldBiomeStyle();
    const customBackdrop = Boolean(engine?.activeBackdropRef?.());
    const terrainState = !customBackdrop && engine?.isProceduralBaseActive?.() ? engine.getState()?.terrain : null;
    const sampled = terrainState ? sampleWorldLandmarks(terrainState, biome) : [];
    const savedIds = new Set(savedList.map(t => t.id));
    const candidates = [
      ...savedList.map(t => ({ feature: t, saved: true })),
      ...sampled.filter(t => !savedIds.has(t.id)).map(t => ({ feature: t, saved: false }))
    ];
    // 优先命中线性河流/湖泊/特殊区域，其次陆地地貌，最后大范围海洋
    const priorityOrder = (item) => {
      const k = readFeatureNote(item.feature).kind || item.feature.kind;
      if (k === "river" || k === "lake") return 0;
      if (k === "sky_island" || k === "star_region") return 1;
      if (k !== "ocean" && k !== "cloud_sea" && k !== "deep_space") return 2;
      return 3;
    };
    candidates.sort((a, b) => (a.saved === b.saved ? priorityOrder(a) - priorityOrder(b) : (a.saved ? -1 : 1)));

    const ownerNation = typeof window.getTerritoryOwnerAt === "function" ? window.getTerritoryOwnerAt(wx, wy) : null;
    const baseHit = engine?.inspectTerrainAt?.(wx, wy);
    for (const entry of candidates) {
      const feat = entry.feature;
      const info = readFeatureNote(feat);
      const effKind = info.kind || feat.kind;
      if (!customBackdrop && biome === "cloud_sea" && baseHit && (baseHit.isWater
        ? effKind !== "cloud_sea" : effKind === "cloud_sea" || effKind === "ocean" || effKind === "sky_island")) continue;
      if (isPointInTerrain(wx, wy, { ...feat, kind: effKind })) {
        return { fogStatus, saved: entry.saved, feature: feat, info, kind: effKind, ownerNation, wx, wy };
      }
    }

    if (customBackdrop && !baseHit) return null;
    const baseKind = baseHit?.kind || "grassland";
    return { fogStatus, unregistered: true, kind: baseKind, ownerNation, wx, wy };
  }

  function bindWorldBrowseHover(svg) {
    if (!svg || svg.dataset.lwBrowseHoverBound) return;
    svg.dataset.lwBrowseHoverBound = "1";
    svg.addEventListener("mousemove", ev => {
      const tip = ensureHoverTooltipEl(svg);
      if (!tip) return;
      if (editState.world.active || (typeof window.isMapBusyInteracting === "function" && window.isMapBusyInteracting())) {
        tip.style.display = "none";
        document.getElementById("lwWorldHoverOutline")?.remove();
        return;
      }
      const target = ev.target;
      if (target && target.closest && (target.closest(".city-node-group") || target.closest(".route-hit-area") || target.closest(".nation-watermark-hit") || target.closest(".mobile-waypoint-hit"))) {
        tip.style.display = "none";
        document.getElementById("lwWorldHoverOutline")?.remove();
        return;
      }
      const now = performance.now();
      if (now - hoverLastAt < 38) return;
      hoverLastAt = now;
      const ctm = svg.getScreenCTM?.();
      if (!ctm) return;
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const worldPt = pt.matrixTransform(ctm.inverse());
      const dims = typeof window.getActiveMapWorldSize === "function" ? window.getActiveMapWorldSize() : { w: 2400, h: 1500 };
      if (worldPt.x < 0 || worldPt.y < 0 || worldPt.x > dims.w || worldPt.y > dims.h) {
        tip.style.display = "none";
        document.getElementById("lwWorldHoverOutline")?.remove();
        return;
      }
      const hit = inspectWorldPoint(worldPt.x, worldPt.y);
      if (!hit) {
        tip.style.display = "none";
        document.getElementById("lwWorldHoverOutline")?.remove();
        return;
      }
      const prevOutline = document.getElementById("lwWorldHoverOutline");
      if (hit.fogStatus !== "unknown" && !hit.unregistered && hit.feature && Array.isArray(hit.feature.points) && hit.feature.points.length >= 2) {
        const feat = hit.feature;
        const def = WORLD_TERRAIN_DEFS[hit.kind];
        const isArea = (feat.shape || def?.shape) === "polygon" && feat.points.length >= 3;
        const outlineD = isArea ? smoothClosedPath(feat.points) : (hit.kind === "river" ? straightPath(feat.points) : smoothOpenPath(feat.points));
        const outlineNode = prevOutline || createSvgEl("path", { id: "lwWorldHoverOutline", "pointer-events": "none" });
        outlineNode.setAttribute("d", outlineD);
        outlineNode.setAttribute("fill", isArea ? "rgba(255, 242, 189, 0.08)" : "none");
        outlineNode.setAttribute("stroke", "#fff2bd");
        outlineNode.setAttribute("stroke-width", isArea ? "2" : String(Math.max(4, Math.min(24, Number(feat.width) || def?.width || 10))));
        outlineNode.setAttribute("stroke-opacity", isArea ? "0.85" : "0.45");
        outlineNode.setAttribute("stroke-dasharray", "6 5");
        outlineNode.setAttribute("stroke-linecap", "round");
        outlineNode.setAttribute("stroke-linejoin", "round");
        outlineNode.setAttribute("vector-effect", "non-scaling-stroke");
        if (!outlineNode.parentNode) {
          const terrainLayer = svg.querySelector(".terrain-layer-world");
          if (terrainLayer) terrainLayer.appendChild(outlineNode);
          else svg.appendChild(outlineNode);
        }
      } else if (prevOutline) {
        prevOutline.remove();
      }
      if (hit.fogStatus === "unknown") {
        tip.textContent = "🌫️ 迷雾笼罩的未知领域（探索后可见风物）";
      } else if (hit.unregistered) {
        const def = WORLD_TERRAIN_DEFS[hit.kind] || { label: "地貌" };
        const icon = KIND_ICONS[hit.kind] || "🗺️";
        const nationText = hit.ownerNation?.name ? ` · 所属：${hit.ownerNation.name}` : (hit.kind === "ocean" ? " · 公共海域" : " · 无主荒野");
        tip.innerHTML = icon;
        tip.append(` ${def.label}${nationText}（点击可登记风物）`);
      } else {
        const def = WORLD_TERRAIN_DEFS[hit.kind] || { label: "地貌" };
        const icon = KIND_ICONS[hit.kind] || "🗺️";
        const name = hit.feature.name || def.label;
        const dangerTag = hit.fogStatus === "rumored" ? "传闻区域" : (DANGER_LEVEL_LABELS[hit.info?.danger_level || "peaceful"] || "安宁");
        tip.innerHTML = icon;
        tip.append(` ${name} · ${def.label}（${dangerTag} · 点击查看）`);
      }
      const stageRect = svg.closest(".world-map-stage").getBoundingClientRect();
      const left = Math.max(10, Math.min(stageRect.width - 240, ev.clientX - stageRect.left + 14));
      const top = Math.max(10, Math.min(stageRect.height - 42, ev.clientY - stageRect.top + 14));
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
      tip.style.display = "block";
    });
    svg.addEventListener("mouseleave", hideHoverTooltip);
  }

  function renderFeatureSidebarCard() {
    const host = document.getElementById("sidebarFeatureCardBody");
    if (!host) return;
    host.innerHTML = "";
    const hit = activeInspectedFeature;
    if (!hit) {
      host.innerHTML = "<div class='hint'>点击世界地图上的山脉、森林、湖海或草原，即可查看风物与危险等级。</div>";
      return;
    }
    if (hit.fogStatus === "unknown") {
      host.innerHTML = `<div class="stat-box"><div class="stat-label">🌫️ 未知迷雾领域</div><div class="hint" style="margin-top:6px; line-height:1.6;">当前处于角色感知视角下的未探索区域，暂不展示此处风物名称、危险等级与隐藏秘密。前往邻近城市探索或切换为上帝视角即可查看。</div></div>`;
      return;
    }

    const def = WORLD_TERRAIN_DEFS[hit.kind] || { label: "自然地貌" };
    const icon = KIND_ICONS[hit.kind] || "🗺️";
    const ownerName = hit.ownerNation?.name || (hit.kind === "ocean" ? "公共海域" : "无主荒野");

    if (hit.unregistered) {
      const box = document.createElement("div");
      box.className = "stat-box";
      box.innerHTML = `<div class="stat-label">未命名自然地貌</div>
        <div class="stat-val" style="margin-top:4px;">${icon} 普通${def.label}</div>
        <div class="hint" style="margin-top:6px;">所属国家 / 区域：<strong>${ownerName}</strong></div>
        <div class="hint" style="margin-top:4px;">该处尚无独立风物志记录，可直接登记为命名地貌并撰写风物设定。</div>`;
      const regBtn = document.createElement("button");
      regBtn.type = "button";
      regBtn.className = "primary";
      regBtn.style.cssText = "width:100%; margin-top:10px;";
      regBtn.textContent = "✨ 一键登记为命名地貌";
      regBtn.onclick = () => registerUnnamedFeature(hit);
      host.append(box, regBtn);
      return;
    }

    const feat = hit.feature;
    const info = readFeatureNote(feat);
    const isRumored = hit.fogStatus === "rumored";
    const dangerId = info.danger_level || "peaceful";
    const dangerLabel = DANGER_LEVEL_LABELS[dangerId] || DANGER_LEVEL_LABELS.peaceful;

    const headBox = document.createElement("div");
    headBox.className = "stat-box";
    const badgeCol = dangerId === "forbidden" || dangerId === "high" ? "#dc2626" : dangerId === "medium" ? "#d97706" : "#16a34a";
    headBox.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
      <span class="stat-label">${icon} ${def.label} · ${ownerName}</span>
      <span class="tag" style="border-color:${badgeCol}; color:${badgeCol};">${isRumored ? "传闻·未知险阻" : dangerLabel}</span>
    </div>
    <div class="stat-val" style="margin-top:4px;">${feat.name || def.label}</div>
    <div class="hint" style="margin-top:6px; line-height:1.6;">${isRumored ? "仅在传闻中略有耳闻，具体风光与潜在危险尚待实地踏勘。" : (info.description || "暂无风物描述，可点击「✏️ 编辑」或「✨ AI润色」补充。")}</div>`;
    host.appendChild(headBox);

    if (!isRumored && Array.isArray(info.event_tags) && info.event_tags.length) {
      const tagRow = document.createElement("div");
      tagRow.className = "detail-chip-list";
      tagRow.style.marginTop = "8px";
      info.event_tags.forEach(tg => {
        const sp = document.createElement("span");
        sp.className = "detail-chip";
        sp.textContent = `#${tg}`;
        tagRow.appendChild(sp);
      });
      host.appendChild(tagRow);
    }

    if (!isRumored) {
      const actRow = document.createElement("div");
      actRow.style.cssText = "display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.textContent = featureEditOpen ? "收起编辑" : "✏️ 编辑";
      editBtn.onclick = () => {
        featureEditOpen = !featureEditOpen;
        renderFeatureSidebarCard();
      };
      const aiBtn = document.createElement("button");
      aiBtn.type = "button";
      aiBtn.className = "primary";
      aiBtn.textContent = "✨ AI润色";
      aiBtn.onclick = () => polishFeatureWithAI(hit);
      actRow.append(editBtn, aiBtn);
      host.appendChild(actRow);
    }

    if (!isRumored && featureEditOpen) {
      const form = document.createElement("div");
      form.style.cssText = "margin-top:10px; padding-top:10px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:6px;";
      const nmInput = document.createElement("input");
      nmInput.value = String(feat.name || "");
      nmInput.placeholder = "地貌名称";

      const dangerSel = document.createElement("select");
      Object.entries(DANGER_LEVEL_LABELS).forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        dangerSel.appendChild(opt);
      });
      dangerSel.value = dangerId;

      const descInput = document.createElement("textarea");
      descInput.rows = 3;
      descInput.value = String(info.description || "");
      descInput.placeholder = "风物与生物见闻描述";

      const tagInput = document.createElement("input");
      tagInput.value = (info.event_tags || []).join("，");
      tagInput.placeholder = "事件标签（逗号分隔）";

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "success";
      saveBtn.textContent = "保存风物设定";
      saveBtn.onclick = () => {
        const list = getTerrainsArray("world", true);
        if (!list.includes(feat)) list.push(feat);
        feat.name = nmInput.value.trim() || def.label;
        const tags = [...new Set(tagInput.value.split(/[,，\n]+/).map(s => s.trim()).filter(Boolean))];
        updateFeatureNote(feat, {
          kind: hit.kind,
          description: descInput.value.trim(),
          danger_level: dangerSel.value,
          event_tags: tags,
          sampled: false
        });
        hit.saved = true;
        featureEditOpen = false;
        window.markPackDirty?.();
        rerenderScopeMap("world");
        renderFeatureSidebarCard();
        window.showToast?.(`已更新地貌「${feat.name}」。`, "ok");
      };
      form.append(
        document.createTextNode("名称"), nmInput,
        document.createTextNode("危险等级"), dangerSel,
        document.createTextNode("风物介绍"), descInput,
        document.createTextNode("事件标签"), tagInput,
        saveBtn
      );
      host.appendChild(form);
    }
  }

  function registerUnnamedFeature(hit) {
    const def = WORLD_TERRAIN_DEFS[hit.kind] || WORLD_TERRAIN_DEFS.grassland;
    const id = `tr_reg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const pts = makeBlobPolygon(hit.wx, hit.wy, hit.kind === "ocean" ? 150 : 120, hit.kind === "ocean" ? 115 : 88, id, 10);
    const feat = {
      id,
      name: "",
      kind: hit.kind,
      shape: "polygon",
      points: pts,
      width: def.width || 18,
      unbuildable: Boolean(def.unbuildable)
    };
    const local = localLandmark(feat);
    feat.name = local.name;
    updateFeatureNote(feat, {
      kind: hit.kind,
      description: local.description,
      event_tags: local.event_tags,
      danger_level: "peaceful",
      sampled: false
    });
    getTerrainsArray("world", true).push(feat);
    window.markPackDirty?.();
    activeInspectedFeature = {
      fogStatus: hit.fogStatus,
      saved: true,
      feature: feat,
      info: readFeatureNote(feat),
      kind: hit.kind,
      ownerNation: hit.ownerNation,
      wx: hit.wx,
      wy: hit.wy
    };
    featureEditOpen = true;
    rerenderScopeMap("world");
    renderFeatureSidebarCard();
    window.showToast?.(`已登记新地貌「${feat.name}」，可继续编辑名称与危险等级。`, "ok");
  }

  async function polishFeatureWithAI(hit) {
    const feat = hit?.feature;
    if (!feat) return;
    const list = getTerrainsArray("world", true);
    const info = readFeatureNote(feat);
    const def = WORLD_TERRAIN_DEFS[hit.kind] || { label: "地貌" };
    if (!window.hostConnected || typeof window.apiCall !== "function") {
      if (!list.includes(feat)) list.push(feat);
      const local = localLandmark({ ...feat, kind: hit.kind });
      feat.name = feat.name || local.name;
      const nationHint = hit.ownerNation?.name ? `地处${hit.ownerNation.name}境内，` : "";
      updateFeatureNote(feat, {
        kind: hit.kind,
        description: `${nationHint}${local.description}`,
        event_tags: [...new Set([...(info.event_tags || []), ...local.event_tags])],
        danger_level: info.danger_level || "peaceful",
        sampled: false
      });
      hit.saved = true;
      window.markPackDirty?.();
      rerenderScopeMap("world");
      renderFeatureSidebarCard();
      window.showToast?.("离线模式：已用扩展风物词库完成润色。", "ok");
      return;
    }
    try {
      window.showToast?.(`正在调用模型润色「${feat.name || def.label}」风物设定…`, "info");
      const meta = window.pack?.pack_meta || {};
      const res = await window.apiCall("POST", "terrain/polish", {
        world_name: String(meta.name || ""),
        world_style: String(meta.world_style || "modern"),
        world_desc: String(meta.desc || ""),
        terrain_name: String(feat.name || def.label),
        terrain_kind: String(def.label),
        owner_nation: String(hit.ownerNation?.name || ""),
        danger_level: String(info.danger_level || "peaceful"),
        description: String(info.description || ""),
        event_tags: info.event_tags || []
      });
      const pl = window.extractPayload?.(res);
      if (!pl || !pl.description) throw new Error("AI 返回风物数据为空");
      if (!list.includes(feat)) list.push(feat);
      if (pl.name) feat.name = String(pl.name).trim();
      updateFeatureNote(feat, {
        kind: hit.kind,
        description: String(pl.description).trim(),
        danger_level: Object.hasOwn(DANGER_LEVEL_LABELS, pl.danger_level) ? pl.danger_level : (info.danger_level || "peaceful"),
        event_tags: Array.isArray(pl.event_tags) ? pl.event_tags.filter(Boolean) : info.event_tags,
        sampled: false
      });
      hit.saved = true;
      window.markPackDirty?.();
      rerenderScopeMap("world");
      renderFeatureSidebarCard();
      window.showToast?.(`已完成「${feat.name}」的风物 AI 润色！`, "ok");
    } catch (err) {
      window.showToast?.(`风物 AI 润色失败：${err?.message || err}`, "err");
    }
  }

  function handleBrowseClick(wx, wy) {
    if (editState.world.active) return false;
    const hit = inspectWorldPoint(wx, wy);
    if (!hit) return false;
    activeInspectedFeature = hit;
    featureEditOpen = false;
    if (typeof window.closeCityDetailCard === "function") window.closeCityDetailCard();
    if (typeof window.switchSidebarState === "function") window.switchSidebarState("feature");
    renderFeatureSidebarCard();
    return true;
  }

  window.LivingWorldTerrain = {
    customBackdropLabel(geography, theme) {
      const form = geography || theme;
      if (["sky_islands", "cloud_sea", "cloud_sky_islands"].includes(form)) return "自定义（空岛）";
      if (["deep_space", "stellaris_stars", "galaxy", "galactic"].includes(form)) return "自定义（星系）";
      return "自定义（地图）";
    },
    init,
    cityFeatureAt(city, x, y) {
      return (city?.city_terrains || []).findLast(feature => {
        const points = feature?.points;
        if (!Array.isArray(points) || points.length < 2) return false;
        const preset = CITY_TERRAIN_DEFS[feature.kind];
        if ((feature.shape || preset?.shape) === "polygon") return pointInPolygon(x, y, points);
        if (feature.kind === "road") return false;
        const distance = Math.max(5, (Number(feature.width) || preset?.width || 10) / 2);
        return points.some(([ax, ay], i) => i > 0 && distToSegment(x, y, ax, ay, ...points[i - 1]) <= distance);
      });
    },
    isEditingWorld: () => Boolean(editState.world.active),
    isPointInTerrain: (x, y, terrain) => Array.isArray(terrain?.points) && pointInPolygon(x, y, terrain.points),
    isEditingCity: () => Boolean(editState.city.active),
    isEditing: (scope) => Boolean(editState[scope] && editState[scope].active),
    renderWorldLayer,
    renderWorldFogLayer,
    renderCityLayer,
    renderCityOverlayLabels,
    renderWorldTerrains: (svg, terrains) => {
      renderTerrainLayer(svg, terrains, "world", WORLD_TERRAIN_DEFS);
      syncToolbarUi("world");
      renderLegend("worldTerrainLegend", "world");
    },
    renderCityTerrains: (svg, terrains) => {
      renderTerrainLayer(svg, terrains, "city", CITY_TERRAIN_DEFS);
      syncToolbarUi("city");
      renderLegend("cityTerrainLegend", "city");
    },
    handleCanvasClick,
    handleBrowseClick,
    bindWorldBrowseHover,
    inspectWorldPoint,
    renderFeatureSidebarCard,
    isCityCellUnbuildable,
    isCityCellBlockedByWater: (cityObj, gx, gy, cellSize = 40) => isCityCellUnbuildable(cityObj, gx, gy, "", cellSize),
    isCityCellNearWater,
    getRouteTerrainHints,
    getRoutePreviewTerrainHints,
    sampleWorldLandmarks,
    lakePolygonPoints(lake) {
      const rings = Array.isArray(lake) ? [lake] : [lake?.points, lake?.polygon, lake?.ring];
      for (const points of rings) {
        if (Array.isArray(points) && points.length >= 3 && points.findIndex(point =>
          !Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) === -1) return points;
      }
      const { cx, cy, r } = lake || {};
      if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r) || r <= 0) return [];
      return Array.from({ length: 24 }, (_, index) => {
        const angle = index * Math.PI * 2 / 24;
        return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
      });
    },
    shapeSkyLand,
    riverSpacing,
    getSeason: getEffectiveSeason,
    getPreviewSeason: () => previewSeason,
    setPreviewSeason,
    setSeasonPreview: setPreviewSeason,
    previewAutoWorldTerrains,
    previewAutoCityRoads,
    resetCityMode: () => {
      editState.city.previewRoads = null;
      editState.city.previewCityName = "";
      editState.city.previewSnapshot = "";
      editState.city.active = false;
      editState.city.draftPts = [];
      editState.city.selectedId = null;
      syncToolbarUi("city");
    },
    resetModes: () => {
      editState.world.previewTerrains = null;
      editState.world.previewSnapshot = "";
      editState.world.brush = "";
      editState.city.previewRoads = null;
      editState.city.previewCityName = "";
      editState.city.previewSnapshot = "";
      editState.world.active = false; editState.world.draftPts = []; editState.world.selectedId = null;
      editState.city.active = false; editState.city.draftPts = []; editState.city.selectedId = null;
      syncToolbarUi("world");
      syncToolbarUi("city");
    }
  };
})();