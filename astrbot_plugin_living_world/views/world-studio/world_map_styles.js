// ---------- views/world-studio/world_map_styles.js ----------
// 世界大地图 7 套画风渲染包：数据与画风彻底分离，切换画风绝不改变地形种子与城市坐标。
(function () {
  "use strict";

  const STYLE_LIST = [
    {
      id: "retro_fantasy_hand_drawn",
      label: "复古奇幻手绘",
      badge: "羊皮纸 · 钢笔排线",
      pixelated: false,
      isSpace: false,
      isCloud: false,
      palette: {
        deepWater: "#3b5d75", water: "#6b99a8", shallow: "#b7dad0", lowland: "#dfd0a6",
        forest: "#356f49", grass: "#c6b46d", wetland: "#7aa696", desert: "#dfba7c",
        hill: "#8d9c6c", rock: "#927256", snow: "#f7f1de", contour: "#494e43",
        river: "#4f92a6", coast: "#2e352e", paper: "#efe0b9", ink: "#3d3326"
      }
    },
    {
      id: "anime_terraced",
      label: "二次元清新台地",
      badge: "提瓦特 · 5层台地",
      pixelated: false,
      isSpace: false,
      isCloud: false,
      palette: {
        deepWater: "#174b8c", water: "#2a96cb", shallow: "#8dece3", lowland: "#d7e396",
        forest: "#278b59", grass: "#9ad062", wetland: "#57c4ad", desert: "#f3cf86",
        hill: "#7ab46f", rock: "#9e856d", snow: "#f5fbff", contour: "#2b526e",
        river: "#33b4e0", coast: "#c4fff9", paper: "#effbff", ink: "#214663"
      }
    },
    {
      id: "modern_hd_3d",
      label: "现代高清 3D",
      badge: "浮雕法线 · 真实高程",
      pixelated: false,
      isSpace: false,
      isCloud: false,
      palette: {
        deepWater: "#0d3257", water: "#1b6fa0", shallow: "#6ec4d8", lowland: "#b8ce8b",
        forest: "#21613b", grass: "#87b45c", wetland: "#46998a", desert: "#dec084",
        hill: "#7a9163", rock: "#877667", snow: "#f7fbff", contour: "#384c5c",
        river: "#2b94cc", coast: "#b7ecf7", paper: "#edf4f8", ink: "#1e3447"
      }
    },
    {
      id: "cloud_sky_islands",
      label: "云海浮空岛",
      badge: "流云层叠 · 悬崖岩锥",
      pixelated: false,
      isSpace: false,
      isCloud: true,
      palette: {
        deepWater: "#388dcc", water: "#68bddd", shallow: "#bdeff3", lowland: "#e1eba9",
        forest: "#398b61", grass: "#abd174", wetland: "#72bd9b", desert: "#efd29a",
        hill: "#87ae78", rock: "#a18d82", snow: "#fffdf7", contour: "#536c67",
        river: "#54b5de", coast: "#fff6ce", paper: "#e8f4ff", ink: "#33476d"
      }
    },
    {
      id: "monster_pixel",
      label: "宝可梦像素",
      badge: "点阵像素 · 复古图鉴",
      pixelated: true,
      isSpace: false,
      isCloud: false,
      palette: {
        deepWater: "#1c54b2", water: "#3680e8", shallow: "#78c8f8", lowland: "#e8d888",
        forest: "#288038", grass: "#68c058", wetland: "#48a088", desert: "#f0c868",
        hill: "#88a850", rock: "#987050", snow: "#f8f8f8", contour: "#202838",
        river: "#40a8f8", coast: "#183868", paper: "#f0f4d8", ink: "#1c2430"
      }
    },
    {
      id: "toy_bricks",
      label: "乐高积木",
      badge: "6层砖块 · 凸起颗粒",
      pixelated: false,
      isSpace: false,
      isCloud: false,
      palette: {
        deepWater: "#0055bf", water: "#0078d7", shallow: "#4dc3ff", lowland: "#f6d75b",
        forest: "#00852b", grass: "#4b9f4a", wetland: "#28a395", desert: "#f5b82e",
        hill: "#70a83b", rock: "#8a929a", snow: "#ffffff", contour: "#1f2b38",
        river: "#23a6f0", coast: "#d8f2ff", paper: "#eef5fa", ink: "#1b2836"
      }
    },
    {
      id: "stellaris_stars",
      label: "群星星空",
      badge: "深空星云 · 跃迁航道",
      pixelated: false,
      isSpace: true,
      isCloud: false,
      palette: {
        deepWater: "#05091e", water: "#3f2f75", shallow: "#3d7cb0", lowland: "#2b426b",
        forest: "#2f6b7d", grass: "#3d6a96", wetland: "#4d5999", desert: "#6c4b75",
        hill: "#4d678f", rock: "#68739c", snow: "#e6f5ff", contour: "#7fb4ff",
        river: "#59c4ff", coast: "#9de3ff", paper: "#070b22", ink: "#cbe0ff"
      }
    }
  ];

  // 兼容旧制图主题名称映射至 7 套标准画风
  const LEGACY_STYLE_ALIASES = {
    __proto__: null,
    parchment: "retro_fantasy_hand_drawn",
    bright_sand: "anime_terraced",
    tactical_dark: "modern_hd_3d",
    cloud_sea: "cloud_sky_islands",
    deep_space: "stellaris_stars"
  };

  const SEASON_TINTS = {
    spring: { forest: "#55a86f", grass: "#a8d274", strength: 0.28 },
    summer: { forest: "#217a56", grass: "#86bc5c", strength: 0.14 },
    autumn: { forest: "#be6a41", grass: "#c9a262", strength: 0.62 },
    winter: { forest: "#2f7458", grass: "#c4ab75", strength: 0.22 },
    dry: { forest: "#879454", grass: "#caa669", strength: 0.48 },
    wet: { forest: "#399672", grass: "#87b96b", strength: 0.34 }
  };

  const STYLE_BY_ID = Object.create(null);
  STYLE_LIST.forEach((item) => {
    STYLE_BY_ID[item.id] = item;
  });

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function blend(from, to, v) { return smooth(clamp((v - from) / (to - from), 0, 1)); }

  function parseHexRgb(hex) {
    const clean = String(hex || "#808080").replace("#", "");
    const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, "$1$1") : clean, 16) || 0;
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function buildRgbTable(palette, seasonName, styleId) {
    const out = Object.create(null);
    Object.entries(palette).forEach(([slot, hex]) => {
      out[slot] = parseHexRgb(hex);
    });
    // 像素与积木画风保留饱和亮色，仅做轻微季节调色。
    const tintCfg = SEASON_TINTS[seasonName];
    if (tintCfg && styleId !== "stellaris_stars") {
      const factor = (styleId === "toy_bricks" || styleId === "monster_pixel") ? tintCfg.strength * 0.45 : tintCfg.strength;
      for (const slot of ["grass", "forest"]) {
        const tgt = parseHexRgb(tintCfg[slot]);
        out[slot] = out[slot].map((ch, idx) => Math.round(lerp(ch, tgt[idx], factor)));
      }
    }
    return out;
  }

  function normalizeStyleId(rawId) {
    const text = String(rawId || "").trim();
    if (!text || text === "auto") return "auto";
    if (STYLE_BY_ID[text]) return text;
    if (LEGACY_STYLE_ALIASES[text]) return LEGACY_STYLE_ALIASES[text];
    return "retro_fantasy_hand_drawn";
  }

  function resolveAutomaticStyleId(pack) {
    const meta = pack?.pack_meta || {};
    const profile = window.LivingWorldLoaderWizard?.readMapProfile?.(pack);
    const explicitArt = normalizeStyleId(meta.art_style_tpl || profile?.art_style_tpl);
    if (explicitArt && explicitArt !== "auto" && STYLE_BY_ID[explicitArt]) return explicitArt;
    const explicitTheme = normalizeStyleId(meta.terrain_style);
    if (explicitTheme && explicitTheme !== "auto" && STYLE_BY_ID[explicitTheme] && meta.terrain_style !== "parchment") {
      return explicitTheme;
    }
    const era = String(profile?.era || meta.era || meta.wizard_answers?.era || meta.world_style || "").toLowerCase();
    const geography = String(profile?.geography || meta.geography || meta.wizard_answers?.geography || "").toLowerCase()
      || (String(meta.desc || "").match(/地理：([a-z_]+)/)?.[1] || "");
    if (geography === "deep_space" || (!geography && era === "scifi")) return "stellaris_stars";
    if (geography === "sky_islands" || (!geography && era === "steam")) return "cloud_sky_islands";
    if (["ancient", "xianxia", "fantasy"].includes(era)) return "retro_fantasy_hand_drawn";
    if (era === "wasteland") return "modern_hd_3d";
    return "anime_terraced";
  }

  function getStyleMeta(rawId) {
    const norm = normalizeStyleId(rawId);
    return STYLE_BY_ID[norm] || STYLE_LIST[0];
  }

  function listStyles() {
    return STYLE_LIST.map((item) => ({ ...item, palette: { ...item.palette } }));
  }

  // 双线性采样高程、湿度、雪盖与海岸距
  function sampleTerrainAt(terrain, fxNorm, fyNorm, minimum = -Infinity) {
    const { columns, rows, values, humidity, snow } = terrain;
    const gx = clamp(fxNorm, 0, 1) * (columns - 1);
    const gy = clamp(fyNorm, 0, 1) * (rows - 1);
    const col = Math.min(columns - 2, Math.max(0, Math.floor(gx)));
    const row = Math.min(rows - 2, Math.max(0, Math.floor(gy)));
    const fx = gx - col;
    const fy = gy - row;
    const i = row * columns + col;
    const upper = lerp(values[i], values[i + 1], fx);
    const lower = lerp(values[i + columns], values[i + columns + 1], fx);
    const elevation = lerp(upper, lower, fy);
    if (elevation < minimum) return null;
    const moisture = lerp(
      lerp(humidity[i], humidity[i + 1], fx),
      lerp(humidity[i + columns], humidity[i + columns + 1], fx),
      fy
    );
    const paintedSnow = snow
      ? lerp(lerp(snow[i], snow[i + 1], fx), lerp(snow[i + columns], snow[i + columns + 1], fx), fy)
      : 0;
    const dx = lerp(values[i + 1] - values[i], values[i + columns + 1] - values[i + columns], fy);
    const dy = lower - upper;
    return { elevation, moisture, paintedSnow, dx, dy };
  }

  // 整数坐标快速哈希，用于材质颗粒、点阵树木与星点
  function hash2D(ix, iy, salt) {
    let h = Math.imul(ix + 37, 374761393) ^ Math.imul(iy + 17, 668265263) ^ Math.imul(salt + 1, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // 绘出渐粗平滑河流与湖泊（统一水文渲染，不同画风调整颜色与质感）
  function drawStyledHydrology(context, terrain, width, height, styleMeta, view, helpers) {
    const colors = styleMeta.palette;
    const styleId = styleMeta.id;
    const isPixel = styleId === "monster_pixel";
    const isCloud = styleId === "cloud_sky_islands";
    const isSpace = styleId === "stellaris_stars";
    const isHand = styleId === "retro_fantasy_hand_drawn";
    const isAnime = styleId === "anime_terraced";
    const isLego = styleId === "toy_bricks";
    if (isSpace) return;

    context.save();
    // 湖泊绘制
    (Array.isArray(terrain.lakes) ? terrain.lakes : []).forEach(lake => {
      const points = window.LivingWorldTerrain.lakePolygonPoints(lake);
      if (!points.length) return;
      context.beginPath();
      points.forEach(([x, y], index) => {
        const px = isPixel ? Math.round(x * width / 4) * 4 : x * width;
        const py = isPixel ? Math.round(y * height / 4) * 4 : y * height;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      });
      context.closePath();
      context.fillStyle = isLego ? "#0078d7" : colors.water;
      context.globalAlpha = isLego ? 0.96 : 0.9;
      context.fill();
      context.strokeStyle = isHand ? "#3b5663" : isPixel ? "#183868" : colors.coast;
      context.lineWidth = isPixel ? 2 : isAnime ? 2.8 : 2;
      context.globalAlpha = isHand ? 0.55 : isAnime ? 0.72 : 0.38;
      context.stroke();
    });

    // 河流绘制：沿原始线段插值流量，避免急弯时样条甩出支线。
    const allRivers = [...(terrain.riverLines || []), ...(terrain.brushRivers || []), ...(terrain.extraRivers || [])];
    allRivers.forEach((river) => {
      const points = river.points;
      if (!Array.isArray(points) || points.length < 2) return;
      const baseWidth = river.manual
        ? Math.max(1.2, river.width * width / terrain.dims.w * 0.35)
        : Math.max(0.8, river.width * width / 1200);
      const flows = Array.isArray(river.flows) ? river.flows : null;

      const samples = [];
      for (let idx = 0; idx < points.length - 1; idx += 1) {
        const p1 = points[idx];
        const p2 = points[idx + 1];
        const f1 = flows ? flows[idx] : idx / Math.max(1, points.length - 1);
        const f2 = flows ? flows[idx + 1] : (idx + 1) / Math.max(1, points.length - 1);
        const segSteps = isPixel ? 2 : 3;
        for (let step = 0; step < segSteps; step += 1) {
          const t = step / segSteps;
          samples.push({ x: lerp(p1[0], p2[0], t), y: lerp(p1[1], p2[1], t), flow: lerp(f1, f2, t) });
        }
      }
      const tailPt = points[points.length - 1];
      samples.push({ x: tailPt[0], y: tailPt[1], flow: flows ? flows[flows.length - 1] : 1 });

      context.save();
      context.lineCap = isPixel ? "square" : "round";
      context.lineJoin = isPixel ? "miter" : "round";

      // 柔光岸边 / 手绘外墨线
      if (isAnime || isCloud || isHand) {
        context.beginPath();
        samples.forEach((pt, idx) => (idx ? context.lineTo(pt.x * width, pt.y * height) : context.moveTo(pt.x * width, pt.y * height)));
        context.strokeStyle = isHand ? "rgba(62, 54, 42, 0.38)" : colors.coast;
        context.lineWidth = baseWidth * (isAnime ? 2.4 : 1.9);
        context.globalAlpha = isAnime ? 0.52 : 0.45;
        context.stroke();
      }

      // 分段按汇流量从上游细到下游粗渐变绘制
      for (let idx = 1; idx < samples.length; idx += 1) {
        const a = samples[idx - 1];
        const b = samples[idx];
        const progress = idx / Math.max(1, samples.length - 1);
        const flowGain = clamp(Math.sqrt(Math.max(0.05, b.flow || progress)), 0.35, 1.95);
        let segW = baseWidth * (0.45 + 0.65 * progress + 0.55 * flowGain);
        if (isPixel) segW = Math.max(2, Math.round(segW / 2) * 2);
        context.beginPath();
        context.moveTo(a.x * width, a.y * height);
        context.lineTo(b.x * width, b.y * height);
        context.lineWidth = segW;
        context.strokeStyle = isHand ? "#4e8b9e" : isLego ? "#129bf0" : colors.river;
        context.globalAlpha = isCloud ? 0.82 : 0.9;
        context.stroke();

        // 中心浅亮高光水脉（二次元/3D）
        if ((isAnime || styleId === "modern_hd_3d") && segW > 2.2) {
          context.beginPath();
          context.moveTo(a.x * width, a.y * height);
          context.lineTo(b.x * width, b.y * height);
          context.lineWidth = Math.max(0.8, segW * 0.28);
          context.strokeStyle = "rgba(235, 252, 255, 0.45)";
          context.stroke();
        }
      }
      context.restore();
    });
    context.restore();
  }

  // 1) 复古奇幻手绘补充钢笔排线、林海树冠树冠与雕花边框
  function drawRetroFantasyOverlays(context, terrain, width, height, view, palette, atlas) {
    const { columns, rows, values, humidity, seaLevel } = terrain;
    const salt = (terrain.seed || "").length * 131 + 7;
    context.save();

    // 钢笔排线山脊斜影
    context.strokeStyle = "rgba(56, 44, 31, 0.34)";
    context.lineWidth = Math.max(0.8, width / 1200);
    const step = Math.max(6, Math.round(width / 150));
    for (let py = step; py < height - step; py += step) {
      const fy = py / (height - 1);
      for (let px = step; px < width - step; px += step) {
        const fx = px / (width - 1);
        const s = sampleTerrainAt(terrain, fx, fy);
        if (s.elevation < 0.62) continue;
        // 在背阳（东南坡）画短排线
        const slopeSun = s.dx + s.dy;
        if (slopeSun > -0.002 && s.elevation > 0.65) {
          const len = step * (0.45 + (s.elevation - 0.62) * 1.4);
          context.beginPath();
          context.moveTo(px - len * 0.3, py - len * 0.3);
          context.lineTo(px + len * 0.45, py + len * 0.45);
          context.stroke();
        }
        // 山巅手绘人字尖角
        if (s.elevation > 0.74 && hash2D(px, py, salt) > 0.76) {
          const h = step * 1.15;
          context.beginPath();
          context.strokeStyle = "rgba(58, 43, 28, 0.55)";
          context.moveTo(px - h * 0.75, py + h * 0.45);
          context.lineTo(px, py - h * 0.55);
          context.lineTo(px + h * 0.8, py + h * 0.48);
          context.stroke();
          context.strokeStyle = "rgba(56, 44, 31, 0.34)";
        }
      }
    }

    // 成片手绘林海（疏密自然的圆形小树冠）
    const treeStep = Math.max(7, Math.round(width / 135));
    for (let py = treeStep; py < height - treeStep; py += treeStep) {
      const fy = py / (height - 1);
      for (let px = treeStep; px < width - treeStep; px += treeStep) {
        const fx = px / (width - 1);
        const s = sampleTerrainAt(terrain, fx, fy);
        if (s.elevation <= seaLevel + 0.02 || s.elevation >= 0.67 || s.moisture < 0.56) continue;
        if (hash2D(px, py, salt + 19) < 0.58) continue;
        const jx = px + (hash2D(px, py, salt + 31) - 0.5) * treeStep * 0.65;
        const jy = py + (hash2D(px, py, salt + 47) - 0.5) * treeStep * 0.65;
        const r = treeStep * (0.32 + hash2D(px, py, salt + 61) * 0.22);
        context.beginPath();
        context.arc(jx, jy, r, 0, Math.PI * 2);
        context.fillStyle = view.season === "autumn" ? "rgba(182, 92, 46, 0.42)" : "rgba(43, 98, 60, 0.40)";
        context.fill();
        context.strokeStyle = "rgba(42, 48, 34, 0.38)";
        context.lineWidth = 0.8;
        context.stroke();
      }
    }

    if (atlas) {
      context.restore();
      return;
    }
    // 淡雅羊皮纸经纬线与雕花双框
    context.strokeStyle = "rgba(74, 58, 38, 0.14)";
    context.lineWidth = 0.8;
    const gridN = 6;
    for (let i = 1; i < gridN; i += 1) {
      const gx = (width * i) / gridN;
      const gy = (height * i) / gridN;
      context.beginPath();
      context.moveTo(gx, 0);
      context.lineTo(gx, height);
      context.moveTo(0, gy);
      context.lineTo(width, gy);
      context.stroke();
    }
    const pad = Math.max(8, Math.round(width * 0.01));
    context.strokeStyle = "rgba(68, 50, 31, 0.55)";
    context.lineWidth = Math.max(1.8, width / 600);
    context.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    context.lineWidth = Math.max(0.9, width / 1100);
    context.strokeRect(pad + 5, pad + 5, width - (pad + 5) * 2, height - (pad + 5) * 2);
    context.restore();
  }

  function paintCloudPuff(context, x, y, rx, ry, color, opacity) {
    context.save();
    context.translate(x, y);
    context.scale(rx, ry);
    const wash = context.createRadialGradient(-0.13, -0.18, 0, 0, 0, 1);
    wash.addColorStop(0, color);
    wash.addColorStop(0.48, color + "dc");
    wash.addColorStop(0.78, color + "62");
    wash.addColorStop(1, color + "00");
    context.globalAlpha = opacity;
    context.fillStyle = wash;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }

  function drawSkyBackdrop(context, width, height, rand, preview = false) {
    const unit = Math.min(width, height);
    const sky = context.createLinearGradient(0, height, width * 0.24, 0);
    sky.addColorStop(0, "#c9f1f5");
    sky.addColorStop(0.52, "#78cbe9");
    sky.addColorStop(1, "#388dcc");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    const bank = (x, y, size, opacity) => {
      for (let i = 0; i < 5; i += 1) {
        const rx = size * (0.19 + rand() * 0.27);
        const ry = rx * (0.28 + rand() * 0.32);
        const cx = x + (i - 2) * size * 0.25;
        const cy = y + (rand() - 0.5) * size * 0.25;
        paintCloudPuff(context, cx, cy + ry * 0.28, rx * 1.18, ry, "#A9C5E8", opacity);
        paintCloudPuff(context, cx - rx * 0.13, cy - ry * 0.3, rx, ry * 1.15, "#FFFDF7", opacity);
      }
    };
    for (let layer = 0; layer < (preview ? 1 : 3); layer += 1) {
      for (let i = 0; i < 10; i += 1) {
        bank(rand() * width, rand() * height, unit * (0.18 + 0.08 * layer + rand() * 0.12), 0.40 + layer * 0.2);
      }
    }
    for (let x = 0; x <= width + unit * 0.14; x += unit * 0.14) {
      bank(x, -unit * 0.015, unit * 0.29, 0.94);
      bank(x, height + unit * 0.008, unit * 0.34, 0.98);
    }
    for (let y = unit * 0.11; y < height; y += unit * 0.14) {
      bank(-unit * 0.04, y, unit * 0.26, 0.89);
      bank(width + unit * 0.035, y, unit * 0.26, 0.89);
    }

    context.save();
    context.translate(width * 0.72, height * 0.32);
    context.strokeStyle = "rgba(159, 112, 48, 0.22)";
    context.fillStyle = "rgba(255, 229, 161, 0.22)";
    context.lineWidth = Math.max(0.7, unit * 0.0012);
    const radius = unit * 0.106;
    for (const factor of [0.69, 1, 1.08]) {
      context.beginPath();
      context.arc(0, 0, radius * factor, 0, Math.PI * 2);
      context.stroke();
    }
    for (let i = 0; i < 8; i += 1) {
      const tip = radius * (i % 2 ? 0.82 : 1.38);
      context.beginPath();
      context.moveTo(0, -tip);
      context.lineTo(radius * 0.13, -radius * 0.12);
      context.lineTo(0, 0);
      context.lineTo(-radius * 0.13, -radius * 0.12);
      context.closePath();
      context.fill();
      context.stroke();
      context.beginPath();
      context.moveTo(0, -radius * 1.48);
      context.lineTo(0, -unit * 0.52);
      context.stroke();
      context.rotate(Math.PI / 4);
    }
    context.restore();
  }

  // 以同一切面生成岛顶、临空轮廓和水系裁切区。
  function drawCloudSkyIslands(context, terrain, width, height, view, styleMeta, helpers) {
    const sky = terrain.skyView;
    if (sky) terrain = { ...terrain, values: sky.values };
    const rand = helpers.randomSource(`${terrain.seed}:cloud_sky_islands`);
    const { seaLevel, dims } = terrain;
    const rgb = buildRgbTable(styleMeta.palette, view.season, styleMeta.id);
    const unit = Math.min(width, height);
    const preview = view.terrainPreview === true;
    drawSkyBackdrop(context, width, height, helpers.randomSource(`${terrain.seed}:clouds`), preview);
    const surface = document.createElement("canvas");
    surface.width = width;
    surface.height = height;
    const surfaceContext = surface.getContext("2d");
    const image = surfaceContext.createImageData(width, height);
    const data = image.data;
    const land = new Uint8Array(width * height);
    const shape = new Path2D();
    const slopeX = 570 * (terrain.columns - 1) / dims.w;
    const slopeY = 570 * (terrain.rows - 1) / dims.h;
    const cell = Math.max(5, Math.round(unit / 98));
    const marks = [];
    for (let y = 0; y < height; y += 1) {
      let start = -1;
      const fy = (y + 0.5) / height;
      const snowline = (view.season === "winter" ? 0.76 : 0.87) + fy * 0.06;
      const grainPhase = Math.sin(y * 0.07);
      for (let x = 0; x <= width; x += 1) {
        const s = x < width ? sampleTerrainAt(terrain, (x + 0.5) / width, fy, seaLevel) : null;
        if (!s) {
          if (start >= 0) shape.rect(start, y, x - start, 1);
          start = -1;
          continue;
        }
        if (start < 0) start = x;
        const idx = y * width + x;
        land[idx] = 1;
        const nx = s.dx * slopeX, ny = s.dy * slopeY;
        const shade = clamp(0.89 + 0.36 * (nx + ny) / Math.hypot(1, nx, ny), 0.63, 1.16);
        const grain = (hash2D(x, y, 83) - 0.5) * 9 + Math.sin(x * 0.08 + grainPhase) * 2;
        const forest = blend(0.48, 0.72, s.moisture);
        const peak = blend(0.63, 0.82, s.elevation);
        const snow = Math.max(s.paintedSnow, blend(snowline - 0.06, snowline, s.elevation));
        const rim = 1 - blend(seaLevel + 0.002, seaLevel + 0.017, s.elevation);
        for (let c = 0; c < 3; c += 1) {
          let color = lerp(rgb.grass[c], rgb.forest[c], forest);
          color = lerp(color, rgb.desert[c], (1 - blend(0.20, 0.35, s.moisture)) * 0.7);
          color = lerp(lerp(color, rgb.rock[c], peak), rgb.snow[c], snow);
          data[idx * 4 + c] = lerp(color * shade + grain, rgb.coast[c], rim * 0.69);
        }
        data[idx * 4 + 3] = 255;
        if (!preview && x % cell === 0 && y % cell === 0 && rim < 0.2 && hash2D(x, y, 47) > 0.49) {
          if (peak > 0.32 || forest > 0.55) marks.push([x, y, peak, snow]);
        }
      }
    }

    surfaceContext.putImageData(image, 0, 0);
    context.drawImage(surface, 0, 0);
    const air = new Path2D(shape);
    air.rect(0, 0, width, height);
    context.save();
    context.clip(air, "evenodd");
    const rims = (sky?.islandRims || []).map(rim => rim.map(([x, y]) => [x * width / dims.w, y * height / dims.h]));
    const falls = [];
    for (const rim of rims) {
      const left = Math.min(...rim.map(([x]) => x));
      const right = Math.max(...rim.map(([x]) => x));
      const top = Math.min(...rim.map(([, y]) => y));
      const bottom = Math.max(...rim.map(([, y]) => y));
      const south = x => {
        let edge = top;
        for (let i = 0; i < rim.length; i += 1) {
          const [ax, ay] = rim[i], [bx, by] = rim[(i + 1) % rim.length];
          if ((ax <= x && x < bx) || (bx <= x && x < ax)) edge = Math.max(edge, lerp(ay, by, (x - ax) / (bx - ax)));
        }
        return edge;
      };
      const count = 3 + Math.floor(rand() * 2);
      const span = (right - left) / count;
      const center = (left + right) / 2;
      const drop = Math.min(unit * 0.15, Math.max(unit * 0.044, (bottom - top) * 0.67));
      paintCloudPuff(context, center + span * 0.2, bottom + drop * 0.91, (right - left) * 0.53, drop * 0.29, "#385f86", 0.45);
      // 南侧先铺连贯的岩壁，再叠加分面的岩脊，避免细碎尖锥之间露出天空。
      context.beginPath();
      for (let i = 0; i <= 48; i += 1) {
        const x = lerp(left + 0.01, right - 0.01, i / 48);
        if (i) context.lineTo(x, south(x) - 4);
        else context.moveTo(x, south(x) - 4);
      }
      context.lineTo(center + span * 0.72, bottom + drop * 0.72);
      context.lineTo(center + span * 0.15, bottom + drop);
      context.lineTo(center - span * 0.87, bottom + drop * 0.66);
      context.closePath();
      const rock = context.createLinearGradient(left, bottom - drop * 0.4, right, bottom + drop);
      rock.addColorStop(0, "#b38f73");
      rock.addColorStop(0.58, "#776e78");
      rock.addColorStop(1, "#4e587200");
      context.fillStyle = rock;
      context.fill();
      for (let i = 0; i < count; i += 1) {
        const x = left + (i + 0.35 + rand() * 0.3) * span;
        const ax = Math.max(left + 1, x - span * 0.66);
        const bx = Math.min(right - 1, x + span * 0.66);
        const y = south(x);
        const depth = drop * (0.49 + rand() * 0.50);
        const foot = y + depth;
        const lean = lerp(x, center, 0.48) + span * (rand() - 0.5) * 0.27;
        const seam = x + span * 0.07;
        const ridge = [seam, south(seam) - 3];
        const leftFace = [[ax, south(ax) - 3], [x - span * 0.26, south(x - span * 0.26) - 3], ridge,
          [lean, foot], [lean - span * 0.48, y + depth * 0.75]];
        const rightFace = [ridge, [x + span * 0.28, south(x + span * 0.28) - 3], [bx, south(bx) - 3],
          [lean + span * 0.40, y + depth * 0.72], [lean, foot]];
        for (const [face, color, mid, line] of [
          [leftFace, "#bd905f", "#997452", "#f6d6a3"], [rightFace, "#71839e", "#596884", "#a8bad4"]
        ]) {
          context.beginPath();
          face.forEach(([px, py], index) => index ? context.lineTo(px, py) : context.moveTo(px, py));
          context.closePath();
          const stone = context.createLinearGradient(0, y, 0, foot);
          stone.addColorStop(0, color);
          stone.addColorStop(0.42, mid);
          stone.addColorStop(1, mid + "00");
          context.fillStyle = stone;
          context.fill();
          context.save();
          context.clip();
          context.strokeStyle = line + "55";
          context.lineWidth = Math.max(0.65, unit * 0.001);
          for (const t of [0.17, 0.31, 0.49]) {
            context.beginPath();
            context.moveTo(ax, y + depth * t - span * 0.14);
            context.lineTo(bx, y + depth * t + span * 0.14);
            context.stroke();
          }
          context.restore();
        }
      }
      paintCloudPuff(context, center, bottom + drop * 0.76, (right - left) * 0.67, drop * 0.52, "#FFFDF7", 0.64);
      if (rand() < 0.77) {
        const x = lerp(left, right, 0.29 + rand() * 0.41);
        falls.push([x, south(x)]);
      }
      if (rand() < 0.65) {
        const x = right + span * 0.23, y = bottom + span * 0.24;
        const size = Math.min(span * 0.17, unit * 0.009);
        context.beginPath();
        context.moveTo(x - size, y);
        context.lineTo(x - size * 0.25, y - size * 0.55);
        context.lineTo(x + size, y - size * 0.12);
        context.lineTo(x + size * 0.26, y + size);
        context.closePath();
        context.fillStyle = "#8b8492";
        context.fill();
      }
    }
    context.restore();

    // 飞瀑只从实际的陆转空交点落下。先画飞瀑，再将河道严格裁切在岛面内。
    const overLand = (x, y) => x >= 0 && y >= 0 && x < width && y < height && land[Math.floor(y) * width + Math.floor(x)];
    for (const river of [...terrain.riverLines, ...terrain.brushRivers, ...(terrain.extraRivers || [])]) {
      for (let i = 1; i < river.points.length; i += 1) {
        const [ax, ay] = river.points[i - 1], [bx, by] = river.points[i];
        const steps = Math.max(1, Math.ceil(Math.hypot((bx - ax) * width, (by - ay) * height)));
        let onLand = overLand(ax * width, ay * height);
        for (let step = 1; step <= steps; step += 1) {
          const x = lerp(ax, bx, step / steps) * width, y = lerp(ay, by, step / steps) * height;
          const next = overLand(x, y);
          if (onLand && !next && x >= 0 && x < width && y >= 0 && y < height
            && falls.every(([px, py]) => Math.hypot(x - px, y - py) > unit * 0.014)) falls.push([x, y]);
          onLand = next;
        }
      }
    }
    context.save();
    context.clip(air, "evenodd");
    for (const [x, y] of falls) {
      const drop = unit * (0.041 + rand() * 0.042);
      const water = context.createLinearGradient(x, y, x, y + drop);
      water.addColorStop(0, "#fffdf7");
      water.addColorStop(0.60, "#eaf9ffdc");
      water.addColorStop(1, "#eaf9ff00");
      context.fillStyle = water;
      const half = Math.max(1.2, unit * 0.003);
      context.beginPath();
      context.moveTo(x - half, y - 1);
      context.quadraticCurveTo(x - half, y + drop * 0.64, x + half * 0.5, y + drop);
      context.lineTo(x + half * 3.2, y + drop);
      context.quadraticCurveTo(x + half, y + drop * 0.48, x + half, y - 1);
      context.closePath();
      context.fill();
      paintCloudPuff(context, x + half, y + drop * 0.81, half * 7, drop * 0.22, "#FFFDF7", 0.86);
    }
    context.restore();

    context.save();
    context.clip(shape);
    for (const [x, y, peak, snow] of marks) {
      const size = cell * (0.32 + hash2D(x, y, 49) * 0.32);
      if (peak > 0.32) {
        context.beginPath();
        context.moveTo(x - size, y + size * 0.44);
        context.lineTo(x, y - size);
        context.lineTo(x + size * 0.89, y + size * 0.39);
        context.lineTo(x + size * 0.14, y + size * 0.12);
        context.closePath();
        context.fillStyle = snow > 0.3 ? "#fffdf7aa" : "#fae4c583";
        context.fill();
        context.strokeStyle = "#536c6768";
        context.lineWidth = Math.max(0.7, unit * 0.0012);
        context.stroke();
      } else {
        context.beginPath();
        context.ellipse(x, y, size, size * 0.62, -0.25, 0, Math.PI * 2);
        context.fillStyle = "#2d74504d";
        context.fill();
        context.beginPath();
        context.ellipse(x - size * 0.27, y - size * 0.22, size * 0.72, size * 0.41, -0.25, 0, Math.PI * 2);
        context.fillStyle = view.season === "autumn" ? "#e3b96a73" : "#c8e59065";
        context.fill();
      }
    }
    drawStyledHydrology(context, terrain, width, height, styleMeta, view, helpers);
    context.restore();
  }

  // 7) 群星深空星图：星云带 + 恒星闪烁 + 坐标星域网格
  function drawStellarisSpace(context, terrain, width, height, view, styleMeta, helpers) {
    const colors = styleMeta.palette;
    const rand = helpers.randomSource(`${terrain.seed}:stellaris_stars`);
    context.fillStyle = colors.deepWater;
    context.fillRect(0, 0, width, height);

    // 绚丽深空星云带
    const nebulaTones = ["#3b2a72", "#2b5c8f", "#5e2f6e", "#1d4e73"];
    for (let i = 0; i < 26; i += 1) {
      const x = rand() * width;
      const y = rand() * height;
      const r = (0.14 + rand() * 0.28) * height;
      const tone = nebulaTones[i % nebulaTones.length];
      context.save();
      context.translate(x, y);
      context.rotate((rand() - 0.5) * 1.4);
      context.scale(1.65, 0.85);
      const glow = context.createRadialGradient(0, 0, 0, 0, 0, r);
      glow.addColorStop(0, `${tone}78`);
      glow.addColorStop(0.55, `${tone}2c`);
      glow.addColorStop(1, `${tone}00`);
      context.fillStyle = glow;
      context.fillRect(-r, -r, r * 2, r * 2);
      context.restore();
    }

    // 微弱星图坐标网格
    context.save();
    context.strokeStyle = "rgba(110, 175, 255, 0.11)";
    context.lineWidth = 0.8;
    const cols = 8;
    const rows = 5;
    for (let c = 1; c < cols; c += 1) {
      const gx = (width * c) / cols;
      context.beginPath();
      context.moveTo(gx, 0);
      context.lineTo(gx, height);
      context.stroke();
    }
    for (let r = 1; r < rows; r += 1) {
      const gy = (height * r) / rows;
      context.beginPath();
      context.moveTo(0, gy);
      context.lineTo(width, gy);
      context.stroke();
    }

    // 层次繁星与亮星十字芒
    const starCount = view.quality === "smooth" ? 320 : 680;
    for (let i = 0; i < starCount; i += 1) {
      const x = rand() * width;
      const y = rand() * height;
      const radius = (0.35 + rand() ** 3 * (i % 17 === 0 ? 2.4 : 1.1)) * (height / 750);
      context.globalAlpha = 0.25 + rand() * 0.72;
      context.fillStyle = i % 11 === 0 ? "#ffe1a6" : i % 7 === 0 ? "#a9e4ff" : "#eff7ff";
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
      if (i % 43 === 0) {
        context.strokeStyle = "rgba(180, 226, 255, 0.55)";
        context.lineWidth = 0.8;
        context.beginPath();
        context.moveTo(x - radius * 3.5, y);
        context.lineTo(x + radius * 3.5, y);
        context.moveTo(x, y - radius * 3.5);
        context.lineTo(x, y + radius * 3.5);
        context.stroke();
      }
    }
    context.restore();
  }

  // 5) 宝可梦复古像素：硬边块状像素 + 1px 海岸描边 + 像素山峰与松树
  function drawPokemonPixel(context, terrain, width, height, view, styleMeta, helpers) {
    const rgb = buildRgbTable(styleMeta.palette, view.season, styleMeta.id);
    const { seaLevel } = terrain;
    const cell = helpers?.pitch || Math.max(4, Math.round(width / 160));
    const cols = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    const gridKind = new Array(cols * rows);
    const gridElev = new Float32Array(cols * rows);
    const salt = (terrain.seed || "").length * 97 + 13;

    context.save();
    context.imageSmoothingEnabled = false;
    for (let gy = 0; gy < rows; gy += 1) {
      const fy = (gy + 0.5) / rows;
      for (let gx = 0; gx < cols; gx += 1) {
        const fx = (gx + 0.5) / cols;
        const s = sampleTerrainAt(terrain, fx, fy);
        const depth = seaLevel - s.elevation;
        gridElev[gy * cols + gx] = s.elevation;
        let kind = "grass";
        let color = rgb.grass;
        if (depth > 0.14) { kind = "deepWater"; color = rgb.deepWater; }
        else if (depth > 0.04) { kind = "water"; color = rgb.water; }
        else if (depth > 0) { kind = "shallow"; color = rgb.shallow; }
        else if (s.elevation < seaLevel + 0.025) { kind = "sand"; color = rgb.lowland; }
        else if (s.elevation > 0.80 || s.paintedSnow > 0.5) { kind = "snow"; color = rgb.snow; }
        else if (s.elevation > 0.67) { kind = "rock"; color = rgb.rock; }
        else if (s.elevation > 0.57) { kind = "hill"; color = rgb.hill; }
        else if (s.moisture < 0.34) { kind = "desert"; color = rgb.desert; }
        else if (s.moisture > 0.58) { kind = "forest"; color = rgb.forest; }
        gridKind[gy * cols + gx] = kind;
        context.fillStyle = `rgb(${color[0]},${color[1]},${color[2]})`;
        context.fillRect(gx * cell, gy * cell, cell, cell);
      }
    }

    // 1px 像素海岸描边与水波块
    context.fillStyle = styleMeta.palette.coast;
    for (let gy = 0; gy < rows; gy += 1) {
      for (let gx = 0; gx < cols; gx += 1) {
        const isLand = gridElev[gy * cols + gx] >= seaLevel;
        if (!isLand) {
          if ((gx + gy) % 7 === 0 && hash2D(gx, gy, salt) > 0.72) {
            context.fillStyle = "rgba(255,255,255,0.32)";
            context.fillRect(gx * cell + 1, gy * cell + Math.floor(cell * 0.4), Math.max(2, cell - 2), 1);
            context.fillStyle = styleMeta.palette.coast;
          }
          continue;
        }
        if (gy > 0 && gridElev[(gy - 1) * cols + gx] < seaLevel) context.fillRect(gx * cell, gy * cell, cell, 1);
        if (gy + 1 < rows && gridElev[(gy + 1) * cols + gx] < seaLevel) context.fillRect(gx * cell, (gy + 1) * cell - 1, cell, 1);
        if (gx > 0 && gridElev[gy * cols + gx - 1] < seaLevel) context.fillRect(gx * cell, gy * cell, 1, cell);
        if (gx + 1 < cols && gridElev[gy * cols + gx + 1] < seaLevel) context.fillRect((gx + 1) * cell - 1, gy * cell, 1, cell);
      }
    }

    // 像素河流与湖泊
    drawStyledHydrology(context, terrain, width, height, styleMeta, view, helpers);

    // 像素三角山与像素松树
    for (let gy = 1; gy < rows - 1; gy += 1) {
      for (let gx = 1; gx < cols - 1; gx += 1) {
        const k = gridKind[gy * cols + gx];
        const px = gx * cell;
        const py = gy * cell;
        if (k === "forest" && (gx + gy * 2) % 3 === 0 && hash2D(gx, gy, salt + 5) > 0.35) {
          // 像素松树
          context.fillStyle = "#184d23";
          context.fillRect(px + Math.floor(cell * 0.35), py + Math.floor(cell * 0.7), Math.max(2, Math.floor(cell * 0.3)), Math.max(2, Math.floor(cell * 0.3)));
          context.fillStyle = "#2da848";
          context.fillRect(px + 1, py + Math.floor(cell * 0.35), cell - 2, Math.floor(cell * 0.4));
          context.fillStyle = "#5ad46c";
          context.fillRect(px + Math.floor(cell * 0.25), py + 1, Math.max(2, Math.floor(cell * 0.5)), Math.floor(cell * 0.35));
        } else if ((k === "rock" || k === "snow") && (gx * 3 + gy) % 4 === 0 && hash2D(gx, gy, salt + 11) > 0.42) {
          // 像素三角山峰
          context.fillStyle = "#3a2e25";
          context.fillRect(px, py + cell - 2, cell, 2);
          context.fillStyle = k === "snow" ? "#e4eef7" : "#7b583d";
          context.fillRect(px + 1, py + Math.floor(cell * 0.45), cell - 2, Math.floor(cell * 0.45));
          context.fillStyle = k === "snow" ? "#ffffff" : "#aa7e58";
          context.fillRect(px + Math.floor(cell * 0.3), py + 1, Math.max(2, Math.floor(cell * 0.4)), Math.floor(cell * 0.45));
        }
      }
    }
    context.restore();
  }

  // 6) 乐高立体积木：6 层台阶塑料砖 + 月牙高光阴影圆形凸起颗粒（Studs）
  function drawLegoBricks(context, terrain, width, height, view, styleMeta, helpers) {
    const rgb = buildRgbTable(styleMeta.palette, view.season, styleMeta.id);
    const { seaLevel } = terrain;
    const pitch = helpers?.pitch || Math.max(9, Math.round(width / 82));
    const cols = Math.ceil(width / pitch);
    const rows = Math.ceil(height / pitch);
    const tierGrid = new Uint8Array(cols * rows);
    const colGrid = new Array(cols * rows);

    for (let gy = 0; gy < rows; gy += 1) {
      const fy = (gy + 0.5) / rows;
      for (let gx = 0; gx < cols; gx += 1) {
        const fx = (gx + 0.5) / cols;
        const s = sampleTerrainAt(terrain, fx, fy);
        const depth = seaLevel - s.elevation;
        let tier = 0;
        let baseRgb = rgb.water;
        if (depth > 0.12) { tier = 0; baseRgb = rgb.deepWater; }
        else if (depth > 0.02) { tier = 0; baseRgb = rgb.water; }
        else if (depth > 0) { tier = 0; baseRgb = rgb.shallow; }
        else {
          // 6 层台阶量化（1..6）
          const normLand = clamp((s.elevation - seaLevel) / Math.max(0.15, 0.92 - seaLevel), 0, 1);
          tier = 1 + Math.min(5, Math.floor(normLand * 6));
          if (tier === 1) baseRgb = s.moisture < 0.36 ? rgb.desert : rgb.lowland;
          else if (tier === 2) baseRgb = s.moisture > 0.56 ? rgb.forest : rgb.grass;
          else if (tier === 3) baseRgb = s.moisture > 0.60 ? rgb.forest : rgb.hill;
          else if (tier === 4) baseRgb = rgb.hill;
          else if (tier === 5) baseRgb = rgb.rock;
          else baseRgb = rgb.snow;
        }
        tierGrid[gy * cols + gx] = tier;
        colGrid[gy * cols + gx] = baseRgb;
      }
    }

    context.save();
    for (let gy = 0; gy < rows; gy += 1) {
      for (let gx = 0; gx < cols; gx += 1) {
        const idx = gy * cols + gx;
        const tier = tierGrid[idx];
        const c = colGrid[idx];
        const px = gx * pitch;
        const py = gy * pitch;
        const lift = tier * Math.max(1, Math.round(pitch * 0.14));

        // 砖块底层侧面厚度阴影（南侧比周围高时显出塑料砖厚度壁）
        const lowerNeighbor = gy + 1 < rows ? tierGrid[(gy + 1) * cols + gx] : 0;
        if (tier > lowerNeighbor) {
          const wallH = Math.min(pitch, (tier - lowerNeighbor) * Math.max(2, Math.round(pitch * 0.2)));
          context.fillStyle = `rgb(${Math.round(c[0] * 0.56)},${Math.round(c[1] * 0.56)},${Math.round(c[2] * 0.56)})`;
          context.fillRect(px, py + pitch - lift, pitch, wallH);
        }

        // 砖面底色 + 微弱接缝线
        context.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        context.fillRect(px, py - lift, pitch, pitch);
        context.strokeStyle = "rgba(15, 23, 42, 0.14)";
        context.lineWidth = 0.7;
        context.strokeRect(px + 0.3, py - lift + 0.3, pitch - 0.6, pitch - 0.6);

        // 圆形凸起颗粒（Stud）：底部月牙阴影 + 顶圆 + 左上月牙高光
        const cx = px + pitch * 0.5;
        const cy = py - lift + pitch * 0.5;
        const studR = Math.max(2.1, pitch * 0.27);
        context.beginPath();
        context.arc(cx + studR * 0.18, cy + studR * 0.26, studR, 0, Math.PI * 2);
        context.fillStyle = "rgba(0, 0, 0, 0.26)";
        context.fill();

        context.beginPath();
        context.arc(cx, cy, studR, 0, Math.PI * 2);
        context.fillStyle = `rgb(${Math.min(255, c[0] + 14)},${Math.min(255, c[1] + 14)},${Math.min(255, c[2] + 14)})`;
        context.fill();

        // 月牙高光弧
        context.beginPath();
        context.arc(cx, cy, studR * 0.78, Math.PI * 0.95, Math.PI * 1.65);
        context.strokeStyle = "rgba(255, 255, 255, 0.68)";
        context.lineWidth = Math.max(0.8, studR * 0.28);
        context.stroke();
      }
    }
    drawStyledHydrology(context, terrain, width, height, styleMeta, view, helpers);
    context.restore();
  }

  // 主地形像素渲染（适配 1.复古奇幻手绘 / 2.二次元清新台地 / 3.现代高清 3D）
  function drawRasterTerrainStyle(context, terrain, width, height, view, styleMeta, helpers) {
    const styleId = styleMeta.id;
    const rgb = buildRgbTable(styleMeta.palette, view.season, styleId);
    const { columns, rows, values, humidity, snow: snowMask, seaLevel, dims } = terrain;
    const stepX = (columns - 1) / Math.max(1, width - 1);
    const stepY = (rows - 1) / Math.max(1, height - 1);
    const image = context.createImageData(width, height);
    const isAnime = styleId === "anime_terraced";
    const is3D = styleId === "modern_hd_3d";
    const isHand = styleId === "retro_fantasy_hand_drawn";

    for (let y = 0; y < height; y += 1) {
      const gy = y * stepY;
      const row = Math.min(rows - 2, Math.floor(gy));
      const fy = gy - row;
      const latitude = y / Math.max(1, height - 1);
      for (let x = 0; x < width; x += 1) {
        const gx = x * stepX;
        const col = Math.min(columns - 2, Math.floor(gx));
        const fx = gx - col;
        const i = row * columns + col;
        const upper = lerp(values[i], values[i + 1], fx);
        const lower = lerp(values[i + columns], values[i + columns + 1], fx);
        let elevation = lerp(upper, lower, fy);
        const moisture = lerp(
          lerp(humidity[i], humidity[i + 1], fx),
          lerp(humidity[i + columns], humidity[i + columns + 1], fx),
          fy
        );

        const depth = seaLevel - elevation;
        const land = blend(-0.002, 0.004, -depth);

        // 二次元清新台地：将陆地高程分 5 层利落阶梯，同时在台地交界产生明暗落影
        let terraceEdgeShade = 1;
        if (isAnime && land > 0.25) {
          const normLand = clamp((elevation - seaLevel) / Math.max(0.15, 0.92 - seaLevel), 0, 1);
          const stepPos = normLand * 5;
          const stepIdx = Math.floor(stepPos);
          const frac = stepPos - stepIdx;
          // 平坦台面 + 台阶边缘高光/阴影
          const steppedNorm = (stepIdx + smooth(clamp((frac - 0.78) / 0.22, 0, 1))) / 5;
          elevation = seaLevel + steppedNorm * Math.max(0.15, 0.92 - seaLevel);
          if (frac < 0.09) terraceEdgeShade = 0.80;
          else if (frac > 0.88) terraceEdgeShade = 1.11;
        }

        const dx = lerp(values[i + 1] - values[i], values[i + columns + 1] - values[i + columns], fy);
        const dy = lower - upper;
        const slopeScale = is3D ? 680 : isAnime ? 410 : 500;
        const slopeX = dx * slopeScale * (columns - 1) / dims.w;
        const slopeY = dy * slopeScale * (rows - 1) / dims.h;
        const light = (0.7071 + 0.5 * (slopeX + slopeY)) / Math.sqrt(1 + slopeX * slopeX + slopeY * slopeY);
        const shade = lerp(
          1,
          clamp((is3D ? 0.42 : 0.51) + (is3D ? 0.82 : 0.68) * light, is3D ? 0.40 : 0.50, is3D ? 1.26 : 1.20) * terraceEdgeShade,
          land
        );

        const pixelSlope = Math.hypot(dx * stepX, dy * stepY);
        const contourInterval = isAnime ? 0.085 : 0.062;
        const contourDistance = Math.abs(elevation - Math.round(elevation / contourInterval) * contourInterval);
        const contourAlpha = isHand ? 0.24 : isAnime ? 0.22 : 0.14;
        const contour = land * (1 - blend(0, Math.max(0.00035, pixelSlope * 1.1), contourDistance))
          * blend(seaLevel + 0.015, seaLevel + 0.10, elevation) * contourAlpha;

        const ripple = Math.sin(x * 0.042 + y * 0.036) * 0.0018;
        const wave = isAnime
          ? (1 - blend(0, 0.007, Math.abs(depth - 0.012 + ripple))) * 0.72 + (1 - blend(0, 0.006, Math.abs(depth - 0.034 + ripple))) * 0.34
          : (1 - blend(0, 0.005, Math.abs(depth - 0.011 + ripple))) * 0.42 + (1 - blend(0, 0.006, Math.abs(depth - 0.029 + ripple))) * 0.20;
        const waterDepth = blend(0.025, 0.24, depth);
        const shelf = blend(0, 0.075, depth);

        const dry = 1 - blend(0.24, 0.43, moisture + latitude * 0.045);
        const forest = blend(0.53, 0.69, moisture);
        const wetland = blend(0.64, 0.82, moisture) * (1 - blend(seaLevel + 0.027, seaLevel + 0.105, elevation));
        const hill = blend(0.55, 0.69, elevation);
        const rock = blend(0.65, 0.81, elevation);
        const snowLine = (view.season === "winter" ? 0.75 : 0.86) + latitude * 0.10;
        const paintedSnow = lerp(
          lerp(snowMask[i], snowMask[i + 1], fx),
          lerp(snowMask[i + columns], snowMask[i + columns + 1], fx),
          fy
        );
        const snow = Math.max(paintedSnow, blend(snowLine - 0.045, snowLine + 0.035, elevation + (moisture - 0.5) * 0.08));
        const grainStrength = isHand ? 7 : is3D ? 1.5 : 1;
        const grain = grainStrength * ((((Math.imul(x + 13, 374761393) ^ Math.imul(y + 7, 668265263)) >>> 14) & 255) / 255 - 0.5);

        const pixel = (y * width + x) * 4;
        for (let ch = 0; ch < 3; ch += 1) {
          const sea = lerp(lerp(rgb.shallow[ch], rgb.water[ch], shelf), rgb.deepWater[ch], waterDepth);
          let ground = lerp(rgb.grass[ch], rgb.forest[ch], forest);
          ground = lerp(lerp(ground, rgb.desert[ch], dry), rgb.wetland[ch], wetland);
          ground = lerp(rgb.lowland[ch], ground, blend(seaLevel, seaLevel + 0.038, elevation));
          ground = lerp(lerp(lerp(ground, rgb.hill[ch], hill), rgb.rock[ch], rock), rgb.snow[ch], snow);
          const shore = helpers?.atlas && isHand ? 1 - blend(.001, .007, Math.abs(depth)) : 0;
          const lit = lerp(lerp(lerp(sea, rgb.coast[ch], wave), ground * shade, land), rgb.ink[ch], shore * .86);
          image.data[pixel + ch] = clamp(Math.round(lerp(lit, rgb.contour[ch], contour) + grain), 0, 255);
        }
        image.data[pixel + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    drawStyledHydrology(context, terrain, width, height, styleMeta, view, helpers);
    if (isHand) drawRetroFantasyOverlays(context, terrain, width, height, view, styleMeta.palette, helpers?.atlas);
  }

  // 统一入口：渲染任意 7 套画风到离屏缓冲
  const backdropVectors = new WeakMap();

  // 平滑标量场上插值提取闭合等值线；补一圈零值，让贴边大陆也能正确填充。
  function backdropContour(field, mask, threshold) {
    const { columns: w, rows: h } = field, stride = w + 2;
    const grid = new Float32Array(stride * (h + 2));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        sum += mask(clamp(y + dy, 0, h - 1) * w + clamp(x + dx, 0, w - 1)) * (dx ? 1 : 2) * (dy ? 1 : 2);
      }
      grid[(y + 1) * stride + x + 1] = sum / 16;
    }
    const nodes = new Map();
    function edge(a, b) {
      const id = Math.min(a, b) * 2 + Number(Math.abs(a - b) !== 1);
      if (!nodes.has(id)) {
        const t = (threshold - grid[a]) / (grid[b] - grid[a]);
        nodes.set(id, { x: lerp(a % stride, b % stride, t) - .5, y: lerp(Math.floor(a / stride), Math.floor(b / stride), t) - .5, links: [] });
      }
      return nodes.get(id);
    }
    for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) {
      const a = y * stride + x, corners = [a, a + 1, a + stride + 1, a + stride];
      const hits = [];
      corners.forEach((p, j) => {
        const q = corners[(j + 1) % 4];
        if ((grid[p] > threshold) !== (grid[q] > threshold)) hits.push(edge(p, q));
      });
      if (hits.length === 4) {
        const middle = corners.reduce((sum, p) => sum + grid[p], 0) / 4 > threshold;
        if (middle !== (grid[a] > threshold)) hits.push(hits.shift());
      }
      for (let j = 0; j < hits.length; j += 2) {
        hits[j].links.push(hits[j + 1]); hits[j + 1].links.push(hits[j]);
      }
    }
    const paths = [];
    const xy = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
    const mid = (a, b) => xy((a.x + b.x) / 2, (a.y + b.y) / 2);
    for (const start of nodes.values()) {
      if (start.used) continue;
      const points = [];
      let current = start, previous;
      while (current && !current.used) {
        points.push(current); current.used = true;
        const next = current.links.find(node => node !== previous);
        previous = current; current = next;
      }
      if (current !== start || points.length < 3) continue;
      paths.push(`M${mid(points.at(-1), start)}` + points.map((p, i) =>
        `Q${xy(p.x, p.y)} ${mid(p, points[(i + 1) % points.length])}`).join("") + "Z");
    }
    return paths.join("");
  }

  function renderBackdropVectors(svg, dims, field, theme, mode) {
    const { columns: w, rows: h, semanticGrid, landMask, values } = field;
    const style = getStyleMeta(theme), p = style.palette;
    let geometry = backdropVectors.get(field);
    if (!geometry) {
      geometry = {
        coast: backdropContour(field, i => landMask[i], .47),
        regions: [1, 3, 4, 5, 6].map(kind => backdropContour(field, i => Number(semanticGrid[i] === kind), .31)),
        relief: [.39, .54, .68].map(height => backdropContour(field, i => values[i], height)),
      };
      backdropVectors.set(field, geometry);
    }
    const make = (tag, attrs, parent) => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (parent) parent.append(node);
      return node;
    };
    const viewport = make("svg", { width: dims.w, height: dims.h, viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none",
      "pointer-events": "none", opacity: mode === "overlay" ? .48 : 1 });
    const path = (d, fill, stroke, width, opacity = 1) => {
      if (d) make("path", { d, fill, stroke, "stroke-width": width, "fill-rule": "evenodd",
        "stroke-linejoin": "round", "stroke-linecap": "round", opacity }, viewport);
    };
    if (mode === "vector") make("rect", { width: w, height: h, fill: p.water }, viewport);
    path(geometry.regions[0], p.shallow, "none", 0, .68);
    path(geometry.coast, p.grass, p.shallow, 1.05);
    [p.forest, p.desert, p.rock, p.snow].forEach((color, i) => path(geometry.regions[i + 1], color, "none", 0));
    geometry.relief.forEach(d => path(d, "none", p.contour, .19, .48));
    path(geometry.coast, "none", p.coast, style.isSpace ? .48 : .25, .86);
    const motifs = [[], [], [], [], [], [], []];
    const scale = Math.max(.75, w / 192);
    for (let y = 3; y < h - 3; y += 4) for (let x = 3; x < w - 3; x += 4) {
      const n = ((x * 131 + y * 73) % 101) / 101;
      const u = x + n * 2, v = y + (1 - n) * 2;
      const kind = semanticGrid[Math.floor(v) * w + Math.floor(u)];
      if (![0, 3, 4, 5, 6].includes(kind) || (kind === 0 && n > .42)) continue;
      const s = (.48 + n * .55) * scale;
      const shape = kind === 0 ? (style.isSpace ? `m${-s} 0h${2*s}m${-s} ${-s}v${2*s}` : `q${s} ${-s} ${2*s} 0t${2*s} 0`)
        : kind === 3 ? (style.pixelated ? `v${-s}h${s}v${s}z` : `l${s} ${-2*s} ${s} ${2*s}z m${-s} 0v${s}`)
          : kind === 4 ? `q${s} ${-1.1*s} ${3*s} 0` : `q${s} ${-s} ${2*s} ${-2.4*s}l${1.5*s} ${2.4*s} m${-1.5*s} ${-2.4*s}l${.2*s} ${1.9*s}`;
      motifs[kind].push(`M${u.toFixed(2)} ${v.toFixed(2)}${shape}`);
    }
    motifs.forEach((d, i) => path(d.join(""), "none", i === 0 ? p.shallow : p.ink, i === 3 ? .32 : .23, i === 0 ? .52 : .64));
    (svg.querySelector("[data-world-backdrop]") || svg.querySelector("defs"))?.after(viewport);
    if (!viewport.parentNode) svg.append(viewport);
  }

  function renderTerrainBuffer(context, terrain, width, height, view, helpers) {
    const styleMeta = getStyleMeta(view.theme);
    if (styleMeta.id === "stellaris_stars") {
      drawStellarisSpace(context, terrain, width, height, view, styleMeta, helpers);
    } else if (styleMeta.id === "cloud_sky_islands") {
      drawCloudSkyIslands(context, terrain, width, height, view, styleMeta, helpers);
    } else if (styleMeta.id === "monster_pixel") {
      drawPokemonPixel(context, terrain, width, height, view, styleMeta, helpers);
    } else if (styleMeta.id === "toy_bricks") {
      drawLegoBricks(context, terrain, width, height, view, styleMeta, helpers);
    } else {
      drawRasterTerrainStyle(context, terrain, width, height, view, styleMeta, helpers);
    }
  }

  // 全画布无边界延展底图（保证大地图完全铺满 #mapTerrainCanvas，缩放平移或宽屏容器不留呆板黑边）
  function fillExtendedStageBackdrop(context, width, height, view, terrainSeed) {
    const styleMeta = getStyleMeta(view.theme);
    const pal = styleMeta.palette;
    context.save();
    if (styleMeta.id === "stellaris_stars") {
      context.fillStyle = pal.deepWater;
      context.fillRect(0, 0, width, height);
    } else if (styleMeta.id === "cloud_sky_islands") {
      const grad = context.createLinearGradient(0, height, width * 0.24, 0);
      grad.addColorStop(0, "#c9f1f5");
      grad.addColorStop(0.52, "#78cbe9");
      grad.addColorStop(1, "#388dcc");
      context.fillStyle = grad;
      context.fillRect(0, 0, width, height);
    } else if (styleMeta.id === "retro_fantasy_hand_drawn") {
      context.fillStyle = pal.deepWater;
      context.fillRect(0, 0, width, height);
      context.fillStyle = "rgba(239, 224, 185, 0.08)";
      context.fillRect(0, 0, width, height);
    } else {
      context.fillStyle = pal.deepWater;
      context.fillRect(0, 0, width, height);
    }
    // 在边外区域加微弱海域波纹 / 羊皮纸质感
    if (styleMeta.id === "retro_fantasy_hand_drawn" || styleMeta.id === "anime_terraced") {
      context.strokeStyle = styleMeta.id === "anime_terraced" ? "rgba(196, 255, 249, 0.08)" : "rgba(255, 244, 214, 0.07)";
      context.lineWidth = 1;
      const step = 44;
      for (let y = 20; y < height; y += step) {
        context.beginPath();
        for (let x = 0; x <= width; x += 40) {
          const wy = y + Math.sin(x * 0.03 + y * 0.05) * 4;
          if (x === 0) context.moveTo(x, wy);
          else context.lineTo(x, wy);
        }
        context.stroke();
      }
    }
    context.restore();
  }

  // 为城市 SVG 节点提供画风专属形状与装饰
  function getCityNodeStylePatch(styleId, worldStyle) {
    const norm = normalizeStyleId(styleId);
    if (norm === "monster_pixel") {
      return { shape: "pixel_town", radius: 13, roofColor: "#dc2626", altRoofColor: "#2563eb" };
    }
    if (norm === "toy_bricks") {
      return { shape: "lego_castle", radius: 14, brickColor: "#ef4444", studAccent: "#fde047" };
    }
    if (norm === "stellaris_stars") {
      return { shape: "star_system", radius: 13 };
    }
    if (norm === "cloud_sky_islands") {
      return { shape: "sky_dock", radius: 13 };
    }
    if (norm === "retro_fantasy_hand_drawn") {
      return { shape: "fantasy_crest", radius: 13, worldStyle };
    }
    if (norm === "anime_terraced") {
      return { shape: "anime_waypoint", radius: 13 };
    }
    return { shape: "modern_3d", radius: 13, worldStyle };
  }

  function sandboxMode(style) {
    const normalized = normalizeStyleId(style);
    return normalized === "cloud_sky_islands" ? "island" : normalized === "stellaris_stars" ? "planet" : "city";
  }

  function drawNodeEmblem(parent, x, y, scale, mode, ink = "#2563eb") {
    const group = document.createElementNS(parent.namespaceURI, "g");
    group.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
    group.setAttribute("pointer-events", "none");
    const art = {
      island: '<path d="M-11-1 11-1 6 6 1 12-3 8-8 5Z" fill="#936b59"/><path d="M-11-1-7-5-2-4 2-8 8-5 11-1 5 2-6 2Z" fill="#8ade88"/><path d="M-10 2C-23 10 0 9 10 5Q17 2 11 1" fill="none" stroke="#e5f8ff" stroke-width="1.8"/>',
      planet: '<circle r="10" fill="#7dd3fc" opacity=".23"/><circle r="7" fill="#818cf8" stroke="#b9f2ff"/><path d="M-4-4Q-2-6 2-5" fill="none" stroke="#fff" stroke-linecap="round"/><ellipse rx="12" ry="3.4" transform="rotate(-24)" fill="none" stroke="#a5f3fc" stroke-width="1.4"/><path d="M8-9h6m-3-3v6" stroke="#fff6ba" stroke-linecap="round"/>',
      city: '<path d="M-9 7V0l4-4 4 4v7m1 0V-8h5v6h4v9ZM-10 8h20" fill="currentColor" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M-5 1v2M3-5v2M5 2h2" stroke="#fff" stroke-width="1.4"/>'
    };
    group.style.color = ink;
    group.innerHTML = art[mode] || art.city;
    parent.append(group);
    return group;
  }

  window.LivingWorldMapStyles = {
    sandboxMode,
    drawNodeEmblem,
    STYLE_LIST,
    listStyles,
    getStyleMeta,
    normalizeStyleId,
    resolveAutomaticStyleId,
    renderTerrainBuffer,
    renderBackdropVectors,
    fillExtendedStageBackdrop,
    getCityNodeStylePatch
  };
})();
