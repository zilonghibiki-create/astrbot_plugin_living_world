// 城市沙盘画风。所有图元都从现有几何生成，画风偏好仅保存在当前浏览器。
(function () {
  "use strict";

  const looks = {
    celadon: { ground: "#dce8d7", road: "#adc8bf", curb: "#587e7c", plaza: "#f2dfbc", ink: "#244958", wall: "#fff0cc", roofs: ["#318e89", "#bc5841", "#40658b", "#62a992"], water: "#298ea1", gleam: "#cefdf0", sign: "#fff8df", lamp: "#ffdf83", font: "system-ui", round: 2 },
    watercolor: { ground: "#f3e8d5", road: "#d8d5d1", curb: "#aaa39b", plaza: "#e5dac9", ink: "#625446", wall: "#bd9d83", roofs: ["#ac6857", "#6e8795", "#b28a67"], water: "#75adb9", gleam: "#e3f8f5", sign: "#fff6e5", lamp: "#ffdc9c", font: "system-ui", round: 2 },
    pixel: { ground: "#9ac969", road: "#d7ba85", curb: "#8c785c", plaza: "#edce96", ink: "#30403a", wall: "#f0d8a5", roofs: ["#bd393e", "#365cbb", "#aa493e"], water: "#387bce", gleam: "#9ce7ff", sign: "#fff0c5", lamp: "#ffdf70", font: "monospace", round: 0 },
    bricks: { ground: "#79af53", road: "#959ca6", curb: "#586471", plaza: "#c6cbd2", ink: "#354352", wall: "#f0c54f", roofs: ["#ce4941", "#2876ba", "#e49a32"], water: "#248eca", gleam: "#a4e5ff", sign: "#f9e05b", lamp: "#ffd998", font: "system-ui", round: 3 },
    fantasy: { ground: "#e9d6aa", road: "#c9ae82", curb: "#967955", plaza: "#d6bf96", ink: "#59402e", wall: "#d5b78f", roofs: ["#a47050", "#79685d", "#a08459"], water: "#6d9590", gleam: "#d8e7d0", sign: "#f0dbaf", lamp: "#ffca76", font: "Georgia, serif", round: 1 },
    deck: { ground: "#203444", road: "#304e61", curb: "#122739", plaza: "#395e70", ink: "#83bfd0", wall: "#334d65", roofs: ["#385371", "#3d637e", "#465784"], water: "#17677e", gleam: "#79fcf4", sign: "#142b3d", lamp: "#75f8ff", font: "monospace", round: 1 }
  };
  const linked = { retro_fantasy_hand_drawn: "fantasy", monster_pixel: "pixel", toy_bricks: "bricks", stellaris_stars: "deck", modern_hd_3d: "watercolor", anime_terraced: "watercolor", cloud_sky_islands: "watercolor" };
  const foliage = {
    spring: ["#8e506c", "#c97698", "#ee9fbc", "#ffdde7", "#c8b99b"],
    summer: ["#305d46", "#578352", "#83a765", "#a9c782", "#b7c799"],
    autumn: ["#8f542f", "#bc713e", "#d99b4d", "#f2c878", "#d4bb83"],
    winter: ["#526f72", "#77929a", "#c5d7dd", "#f0f6f4", "#cfdbdc"],
    dry: ["#586846", "#7c8752", "#a8ad71", "#cdcc91", "#cbbe8b"]
  };
  const greenKinds = new Set(["forest", "garden", "park", "herb_garden", "grove", "bio_dome", "atrium", "tree"]);
  const preference = "lw_city_look";
  let choice = "auto";
  let sceneSerial = 0;
  try { choice = window.localStorage.getItem(preference) || "auto"; } catch (_) {}
  if (!Object.hasOwn(looks, choice)) choice = "auto";

  function add(parent, tag, attrs) {
    const node = document.createElementNS(parent.namespaceURI, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    parent.appendChild(node);
    return node;
  }

  function rect(parent, x, y, width, height, fill, extra = {}) {
    return add(parent, "rect", { x, y, width, height, fill, ...extra });
  }

  function path(parent, d, fill, stroke = "none", extra = {}) {
    return add(parent, "path", { d, fill, stroke, ...extra });
  }

  function refreshLight(svg, view) {
    const shade = svg.querySelector(".city-light-wash");
    if (!shade) return;
    const { color, opacity, night } = view.light;
    // 星际世界底图有专用衰减，城市仍完整继承同一小时的光照曲线。
    shade.setAttribute("fill", `rgb(${color.join(",")})`);
    shade.setAttribute("opacity", Math.min(0.59, opacity / (view.theme === "stellaris_stars" || view.theme === "deep_space" ? 0.12 : 1)));
    svg.style.setProperty("--lw-city-night", String(Math.min(1, night * 1.3)));
    const darkTextSurface = night >= 0.42 || svg.getAttribute("data-city-look") === "deck";
    svg.style.setProperty("--lw-city-label-ink", darkTextSurface ? "#fff1dc" : "#282630");
    svg.style.setProperty("--lw-city-label-halo", darkTextSurface ? "#253247" : "#fffbf3");
  }

  function create(svg, view, { cols, rows, step, occupied, landmarks = [], hubTags = [] }) {
    const id = choice === "auto" ? (linked[view.theme] || (view.theme === "deep_space" ? "deck" : "watercolor")) : choice;
    const look = looks[id];
    svg.setAttribute("data-city-look", id);
    const hd = view.quality === "hd";
    const colors = foliage[view.season] || foliage.summer;
    const width = cols * step, height = rows * step;
    const hard = id === "pixel";
    const lamps = [];
    const cellBoxes = new Set(occupied.map(([x, y]) => y * cols + x));
    const defs = add(svg, "defs", {});
    const prefix = `lw-city-${++sceneSerial}-`;
    const sheet = add(svg, "g", { "pointer-events": "none", "shape-rendering": hard ? "crispEdges" : "auto" });
    const patterns = new Map();
    const wash = (name, stops) => {
      const paint = add(defs, "linearGradient", { id: prefix + name, x2: ".32", y2: "1" });
      stops.forEach(([color, alpha], i) => add(paint, "stop", { offset: i / (stops.length - 1), "stop-color": color, "stop-opacity": alpha }));
      return `url(#${prefix}${name})`;
    };
    const sun = wash("sun", [["#fff5d8", .46], ["#fff", .09]]);
    const shade = wash("shade", [["#332338", .08], ["#263144", .32]]);
    const panes = wash("panes", [[look.ink, 1], ["#f2c08e", 1], ["#fff1c9", 1]]);
    const meadow = wash("meadow", [[colors[3], 1], [colors[1], 1], [colors[0], 1]]);

    // 每套材质只创建少量可复用的平铺纹样，流畅档省略细纹和高光。
    const pattern = (name, size, paint) => {
      if (patterns.has(name)) return patterns.get(name);
      const ref = prefix + name;
      paint(add(defs, "pattern", { id: ref, width: size, height: size, patternUnits: "userSpaceOnUse" }), size);
      const fill = `url(#${ref})`;
      patterns.set(name, fill);
      return fill;
    };
    const studs = (name, base, size) => pattern(name, size, (tile, s) => {
      rect(tile, 0, 0, s, s, base);
      add(tile, "circle", { cx: s / 2, cy: s / 2 + 0.7, r: s * 0.28, fill: "#172539", opacity: 0.26 });
      add(tile, "circle", { cx: s / 2, cy: s / 2, r: s * 0.24, fill: "#fff", opacity: 0.28 });
    });
    const tileSurface = (name, base, size) => pattern(name, size, (tile, s) => {
      if (id === "celadon" && name === "plaza") {
        rect(tile, 0, 0, s, s, base);
        path(tile, "M0 6L6 0L12 6L6 12Z", "#fff6db", "#d3aa6b", { "stroke-width": .65 });
        path(tile, "M3 6L6 4L9 6L6 8Z", look.roofs[0]);
        return;
      }
      rect(tile, 0, 0, s, s, base);
      path(tile, `M0 0H${s}M0 0V${s}M0 ${s / 2}H${s}M${s / 2} 0V${s / 2}`, "none", look.ink, { opacity: id === "deck" ? .32 : .13 });
      if (hd) path(tile, `M2 ${s - 2}h${s / 3}`, "none", "white", { opacity: 0.22 });
    });
    const ground = id === "deck" ? look.ground : view.season === "winter" ? "#e3e9e5" : look.ground;
    const groundFill = id === "bricks" ? studs("ground", ground, hd ? 10 : 14)
      : id === "deck" ? tileSurface("ground", ground, 40)
      : pattern("ground", hard ? 16 : 64, (tile, s) => {
        rect(tile, 0, 0, s, s, ground);
        if (hard) {
          path(tile, "M0 10h4v2H0zM8 4h4v2H8zM12 14h2v2h-2z", colors[1], "none", { opacity: 0.31 });
        } else if (hd) {
          const grain = Array.from({ length: 45 }, (_, i) => `M${(37 * i) % s} ${(53 * i + i * i) % s}l${i % 5 + 1} ${i % 2}`).join("");
          path(tile, grain, "none", look.ink, { opacity: id === "fantasy" ? 0.22 : 0.13, "stroke-width": 0.55 });
        }
      });
    const roadColor = id === "watercolor" ? "#9c9da7" : look.road;
    const roadFill = id === "bricks" ? studs("road", roadColor, hd ? 8 : 12) : tileSurface("road", roadColor, id === "deck" ? 28 : 12);
    const plazaFill = id === "bricks" ? studs("plaza", look.plaza, 8) : tileSurface("plaza", id === "watercolor" ? "#d2b38c" : look.plaza, 12);
    const waterColor = ({ ocean: view.colors?.water, desert: "#478e85", snowfield: "#a3cede", cloud_sea: "#b0c8df", deep_space: "#275882" })[view.cityBiome] || look.water;
    const waterFill = id === "bricks" ? studs("water", waterColor, 7) : pattern("water", 16, tile => {
      rect(tile, 0, 0, 16, 16, hard ? waterColor : wash("depth", [[waterColor, 1], [look.gleam, 1], [waterColor, 1]]));
      if (!hard) rect(tile, 0, 0, 16, 16, waterColor, { opacity: .84 });
      if (hd && !hard) path(tile, "M2 9q3-1 6 0m2-6h3", "none", "#fff", { opacity: .48, "stroke-width": .6 });
      path(tile, hard ? "M0 0h16v1H0zM0 0h1v16H0zM5 9h6v2H5z" : "M1 6q4 -3 8 0m2 7h4", hard ? look.gleam : "none", hard ? "none" : look.gleam, { opacity: hd ? 0.56 : 0.32 });
    });
    const lawnFill = id === "bricks" ? studs("lawn", colors[4], 10) : id === "deck" || hard ? tileSurface("lawn", colors[4], 16) : colors[4];
    if (view.cityBiome === "cloud_sea" || view.cityBiome === "deep_space") {
      const island = view.cityBiome === "cloud_sea";
      const backdrop = add(sheet, "g", { transform: `scale(${width / 100} ${height / 100})` });
      const sky = add(defs, "linearGradient", { id: prefix + "horizon", x2: "0%", y2: "100%" });
      add(sky, "stop", { offset: "0%", "stop-color": island ? "#56acec" : "#070d29" });
      add(sky, "stop", { offset: "100%", "stop-color": island ? "#d7f5ff" : "#313a6f" });
      rect(backdrop, -120, -120, 340, 340, `url(#${prefix}horizon)`);
      if (island) {
        for (let i = 0; i < 16; i++) {
          const cx = (31 * i) % 135 - 17, cy = (19 * i) % 132 - 16;
          add(backdrop, "ellipse", { cx, cy, rx: 13 + i % 8, ry: 1.9 + i % 4, fill: "#f2fbff", opacity: 0.7 });
        }
        const rim = "M-2 26L1 5 13-3 28 1 39-4 55 0 68-4 83 0 94-2 102 9 105 31 101 54 105 71 99 92 94 102 80 98 68 105 53 99 39 103 25 99 12 103-2 91 0 70-4 51Z";
        path(backdrop, rim, "#6e504e", "#473e4c", { transform: "translate(1 6)", "stroke-width": 1 });
        path(backdrop, rim, "#98b578", "#cde2a7", { "stroke-width": 1.2 });
        for (const x of [14, 53, 88]) {
          path(backdrop, `M${x} 96q-2 7-1 15`, "none", "#86d5f0", { "stroke-width": 2.6 });
          path(backdrop, `M${x} 97q-2 7-1 14`, "none", "#e2faff", { "stroke-width": 0.8 });
        }
        const clip = add(defs, "clipPath", { id: prefix + "island-rim" });
        path(clip, rim, "white", "none", { transform: `scale(${width / 100} ${height / 100})` });
        rect(sheet, 0, 0, width, height, groundFill, { "clip-path": `url(#${prefix}island-rim)` });
      } else {
        for (let i = 0; i < 70; i++) add(backdrop, "circle", { cx: (37 * i) % 159 - 30, cy: (21 * i + i * i) % 143 - 22,
          r: i % 7 === 0 ? 0.3 : 0.12, fill: "#def3ff" });
        const palette = view.planetSurface === "ice" ? ["#7aa4c6", "#e1f8ff"] : view.planetSurface === "metro" ? ["#34557a", "#7bd9ff"] : ["#a3564a", "#e7a178"];
        add(backdrop, "ellipse", { cx: 50, cy: 51, rx: 64, ry: 61, fill: palette[0], stroke: palette[1], "stroke-width": 0.6 });
        for (let i = 0; i < 7; i++) {
          path(backdrop, `M${7 + 13 * i} -2l5-4 7 3m-8 105 6 5 5-3`, "none", palette[1], { "stroke-width": 0.7 });
        }
        add(backdrop, "ellipse", { cx: 50, cy: 50, rx: 77, ry: 44, transform: "rotate(-23 50 50)", fill: "none", stroke: "#a9e9ff", "stroke-width": 1.1, opacity: 0.7 });
        rect(sheet, 0, 0, width, height, groundFill);
      }
    } else rect(sheet, 0, 0, width, height, groundFill);
    const edgeColors = {
      ocean: [waterColor, look.gleam], desert: [view.colors?.desert || "#d8b47a", "#f6dca8"],
      snowfield: ["#b4cbd4", "#f4fbff"], cloud_sea: ["#788299", "#ebf5ff"],
      deep_space: ["#17253c", look.gleam], mountain: [view.colors?.rock || look.wall, look.curb],
      forest: [colors[1], colors[3]], wetland: [look.water, colors[3]]
    };
    (view.cityEdges || []).forEach((kind, side) => {
      if (kind === "cloud_sea" || kind === "deep_space") return;
      const palette = edgeColors[kind];
      if (!palette) return;
      const turns = ["", `translate(${width} 0) rotate(90)`, `translate(${width} ${height}) rotate(180)`, `translate(0 ${height}) rotate(-90)`];
      const edge = add(sheet, "g", { transform: turns[side], opacity: kind === "deep_space" ? 0.92 : 0.8 });
      const length = side % 2 ? height : width;
      const shape = Array.from({ length: 13 }, (_, i) => `${i * length / 12} ${kind === "deep_space" ? 14 : 10 + (i * 17 + i * i) % 20}`).join("L");
      path(edge, `M0 0H${length}L${shape.split("L").reverse().join("L")}Z`, palette[0]);
      path(edge, `M${shape}`, "none", palette[1], { "stroke-width": kind === "cloud_sea" ? 7 : 2, "stroke-dasharray": kind === "deep_space" ? "12 7" : "none" });
      for (let x = 22; x < length - 12; x += 37) {
        const mark = kind === "ocean" ? `M${x} 5q5-3 10 0` : kind === "deep_space" ? `M${x} 4v6h7` : `M${x} 7l5-3 8 4`;
        path(edge, mark, "none", palette[1], { opacity: 0.75 });
      }
    });

    function tree(parent, x, y, size, variant = 0) {
      const g = add(parent, "g", { transform: `translate(${Math.round(x)} ${Math.round(y)}) scale(${size / 10})`, "pointer-events": "none" });
      const [deep, middle, top, pale] = colors;
      add(g, "ellipse", { cx: 4, cy: 7, rx: 10, ry: 5, fill: deep, opacity: .21 });
      add(g, "ellipse", { cx: 1, cy: 7, rx: 6, ry: 3, fill: look.ink, opacity: .19 });
      if (id === "celadon") {
        path(g, "M-9 1L-5-7L2-10L9-4L10 3L4 8L-4 7Z", middle, deep);
        path(g, "M-9 1L-5-7L2-10L0 0L-4 7Z", top);
        path(g, "M0 0L9-4L10 3L4 8Z", deep, "none", { opacity: .56 });
        path(g, "M-5-7L2-10L0 0Z", pale);
        if (hd) path(g, "M-6-2L0 0L4-5M0 0L3 6", "none", "#ffe4a2", { "stroke-width": .65 });
        return;
      }
      if (id === "watercolor") {
        const crown = "M-9 2Q-12-3-7-6Q-6-11-1-9Q4-12 7-7Q12-7 10-2Q14 4 7 6Q4 10-1 7Q-8 10-9 2Z";
        path(g, crown, deep, "none", { opacity: 0.65 });
        path(g, crown, middle, "none", { transform: "translate(-1 -2) scale(.84)", opacity: 0.88 });
        path(g, crown, top, "none", { transform: "translate(-3 -4) scale(.61)", opacity: 0.76 });
        if (hd) path(g, crown, pale, "none", { transform: `translate(${variant % 3 - 4} -5) scale(.36)`, opacity: 0.66 });
        path(g, "M1 9V0m0 4-5-4m5 2 4-5m-8 4-1-4", "none", look.ink, { opacity: 0.64, "stroke-width": 0.8 });
      } else if (hard) {
        path(g, "M-5-9H5v2h3v3h2v9H6v2H2v3h-4V7h-4V5h-4v-9h2v-3h3Z", deep);
        path(g, "M-4-7h8v2h3v7H5v2H-6V2h-2v-6h4Z", middle);
        path(g, "M-4-6h7v3H0v3h-5v-4h1Z", top);
        rect(g, -2, 7, 4, 3, look.wall);
      } else if (id === "bricks") {
        rect(g, -2, 2, 4, 9, "#885438", { rx: 0.8 });
        [[-9, -2, 18, deep], [-7, -6, 14, middle], [-4, -10, 8, top]].forEach(([left, topY, span, fill]) => {
          rect(g, left, topY, span, 5, fill, { rx: 1, stroke: look.ink, "stroke-width": 0.55 });
          add(g, "ellipse", { cx: 0, cy: topY, rx: span / 5, ry: 1.3, fill: pale, opacity: 0.77 });
        });
      } else if (id === "fantasy") {
        path(g, "M-9 3Q-12-3-7-5Q-6-10-1-8Q4-12 7-7Q11-6 9-1Q12 4 6 6L2 6 2 10-2 10-2 6Q-8 8-9 3Z", top, look.ink);
        path(g, "M0 9V0m0 4-5-4m5 2 5-6m-11 2 3-3m6 0 2-2m1 10 2-2", "none", look.ink, { "stroke-width": 0.8 });
        if (hd) path(g, "M-7 1l2-3m7-3 2-3m2 9 2-3M-4 5l2-2", "none", deep, { opacity: 0.7 });
      } else {
        path(g, "M-10 2Q-8-10 0-10Q8-10 10 2L7 6H-7Z", deep, look.gleam, { "fill-opacity": 0.72 });
        path(g, "M-8 1H8L5 5H-5ZM-6 9H6", middle, look.gleam, { "stroke-width": 0.85 });
        path(g, "M-6 0Q-4-8 0-8T6 0M0-8V1", "none", pale, { opacity: 0.74, "stroke-width": 0.8 });
      }
    }

    function drawLabel(parent, cx, cy, span, depth, caption, vertical = false, wrap = true, fontLimit = 10) {
      const glyphs = Array.from(caption);
      const lineCount = vertical ? glyphs.length : (wrap && depth >= 23 && glyphs.length * 10 > span - 6 ? 2 : 1);
      const split = Math.ceil(glyphs.length / lineCount);
      const font = Math.min(fontLimit, ((vertical ? depth : span) - 4) / Math.max(1, split), ((vertical ? span : depth) - 4) / (lineCount * 1.18));
      if (!Number.isFinite(font) || font <= 0) return;
      const w = Math.min(vertical ? depth : span, split * font + 8);
      const h = Math.min(vertical ? span : depth, lineCount * font * 1.18 + 4);
      rect(parent, cx - w / 2, cy - h / 2, w, h, "var(--lw-city-label-halo)", {
        rx: Math.min(7, w / 2, h / 2), "fill-opacity": .88, stroke: "var(--lw-city-label-ink)", "stroke-opacity": .16, "stroke-width": .7 });
      if (id === "celadon") rect(parent, cx - w / 2, cy - h / 2, w, h, "none", { rx: 4, stroke: "#d9a248", "stroke-width": 1.1 });
      for (let i = 0; i < lineCount; i += 1) {
        add(parent, "text", { x: cx, y: cy + (i - (lineCount - 1) / 2) * font * 1.18,
          "dominant-baseline": "central", "font-family": "system-ui, sans-serif", "font-size": font,
          "font-weight": 700, "text-anchor": "middle", fill: "var(--lw-city-label-ink)",
        }).textContent = glyphs.slice(i * split, (i + 1) * split).join("");
      }
    }

    function building(parent, cells, model, selected, index) {
      const left = Math.min(...cells.map(([x]) => x)), right = Math.max(...cells.map(([x]) => x));
      const top = Math.min(...cells.map(([, y]) => y)), bottom = Math.max(...cells.map(([, y]) => y));
      const span = (right - left + 1) * step - 8, depth = (bottom - top + 1) * step - 13;
      const flat = cells.length === (right - left + 1) * (bottom - top + 1);
      const body = add(parent, "g", { "shape-rendering": hard ? "crispEdges" : "auto" });
      const type = `${model.type || ""} ${model.name || ""}`;
      const civic = /神殿|教堂|广场|temple|plaza/iu.test(type);
      const skylight = /图书馆|学校|library|school/iu.test(type);
      const terrace = /疗养|医院|旅馆|clinic|hotel/iu.test(type);
      const store = /商铺|商店|市场|shop|market/iu.test(type);
      const tone = civic ? 1 : skylight ? 2 : terrace ? 3 : store ? 0 : model.source_landmark ? 1 : index;
      const roof = look.roofs[tone % look.roofs.length];
      const tower = id === "deck" && !model.is_ambient;
      const chapel = id === "fantasy" && /教堂|神殿|塔|chapel|church/iu.test(type);
      const castle = id === "fantasy" && /堡|宫|城垣|castle/iu.test(type);
      // 异形建筑按真实占格绘制，空出的格子可正常点击和摆放。
      (flat ? [[left, top]] : cells).forEach(([gx, gy]) => {
        const x = gx * step + 3, y = gy * step + 2;
        const w = flat ? span : step - 8, h = flat ? depth : step - 13;
        if (/公园|花园|绿地|\bpark\b/iu.test(type)) {
          rect(body, x, y, w, h + 7, hard ? colors[1] : meadow, { rx: look.round, stroke: selected ? "#f4b925" : look.ink });
          tree(body, x + w * .3, y + h * .45, Math.min(w, h) * .26, index);
          tree(body, x + w * .72, y + h * .62, Math.min(w, h) * .27, index + 1);
          return;
        }
        const ridge = y + h * 0.44;
        path(body, `M${x} ${y + h + 8}h${w}v${-h - 6}l5 5v${h + 6}h${-w}Z`, look.ink, "none", { opacity: .19, "pointer-events": "none" });
        rect(body, x, y + 4, w, h + 6, look.wall, { rx: look.round, stroke: look.ink });
        rect(body, x, y, w, h, roof, { rx: look.round, stroke: selected ? "#f4b925" : look.ink, "stroke-width": selected ? 2.5 : 1.2 });
        if (id === "celadon") {
          const gold = "#ffda86", hip = Math.min(w * .32, h * .54);
          const a = x + hip, b = x + w - hip, end = x + w, base = y + h;
          const face = add(body, "g", { "pointer-events": "none", class: "city-glaze" });
          path(face, `M${x} ${y}H${end}L${b} ${ridge}H${a}Z`, sun);
          path(face, `M${end} ${y}V${base}H${x}L${a} ${ridge}H${b}Z`, shade);
          path(face, `M${end} ${y}V${base}L${b} ${ridge}Z`, look.ink, "none", { opacity: .36 });
          if (hd) {
            const scales = pattern("scales", 8, tile => {
              path(tile, "M0 0Q4 7 8 0M-4 4Q0 11 4 4Q8 11 12 4", "none", "#f3ffed", { opacity: .42, "stroke-width": .65 });
            });
            rect(face, x + 1, y + 1, w - 2, h - 2, scales);
          }
          path(face, `M${x+1} ${y+1}L${a} ${ridge}H${b}L${end-1} ${y+1}M${x+1} ${base-1}L${a} ${ridge}M${b} ${ridge}L${end-1} ${base-1}`, "none", gold, { "stroke-width": 1.3 });
          path(face, `M${x} ${base}h${w}v2h${-w}Z`, look.ink);
          if (hd && h >= 20) {
            const cx = x + w / 2, cy = base - 3;
            path(face, `M${cx-6} ${cy}v-5l6-5 6 5v5Z`, look.wall, look.ink);
            path(face, `M${cx-8} ${cy-4}l8-7 8 7`, "none", gold, { "stroke-width": 2 });
            rect(face, cx-3, cy-5, 6, 5, look.water, { stroke: look.ink });
            lamps.push([cx-3, cy-5, 6, 5]);
          }
        } else
        if (hard) {
          path(body, `M${x + 2} ${y + h - 4}v-6h4v-6h4v-6h${w - 20}v6h4v6h4v6Z`, roof, look.ink);
          rect(body, x + 10, y + h - 21, w - 20, 3, "#fff", { opacity: 0.36 });
        } else if (id === "bricks") {
          for (const offset of [2, 6]) rect(body, x + 1, y + h + offset, w - 2, 3, offset === 2 ? roof : look.wall, { stroke: look.ink, "stroke-width": 0.7 });
          rect(body, x + 2, y + 2, w - 4, h - 4, studs(`roof-${tone % look.roofs.length}`, roof, hd ? 8 : 12));
        } else if (id === "deck") {
          rect(body, x + 4, y + 4, w - 8, h - 8, look.ground, { stroke: look.gleam, "stroke-width": 0.8 });
          const cx = x + w / 2, cy = y + h / 2;
          path(body, tower ? `M${cx - 8} ${cy + 5}h16l-8-16ZM${cx - 7} ${cy + 8}h14` : `M${x + 7} ${cy}h${w - 14}`, tower ? look.water : "none", look.gleam);
          if (tower && hd) add(body, "ellipse", { cx, cy, rx: 11, ry: 3, fill: "none", stroke: look.gleam, opacity: 0.7 });
        } else {
          const inset = chapel ? w / 2 - 1 : 4;
          path(body, `M${x + 1} ${y + 1}H${x + w - 1}L${x + w - inset} ${ridge}H${x + inset}Z`, sun);
          path(body, `M${x + inset} ${ridge}H${x + w - inset}L${x + w - 1} ${y + h - 1}H${x + 1}Z`, shade);
          path(body, `M${x + inset} ${ridge - 1}H${x + w - inset}M${x + 2} ${y + h - 2}h${w - 4}`, "none", "#fff4cf", { opacity: .71, "stroke-width": civic ? 1.4 : .8, "stroke-dasharray": store ? "4 2" : "none" });
          if (skylight) rect(body, x + 5, y + 3, 9, 5, look.water, { rx: 1, stroke: "#fff5da" });
          if (terrace) rect(body, x + 4, y + 3, 12, 5, meadow, { rx: 2.5, stroke: colors[0] });
          path(body, chapel ? `M${x + 2} ${y + h - 1}L${x + w / 2} ${y + 2}L${x + w - 2} ${y + h - 1}Z` : `M${x + 3} ${ridge}h${w - 6}`, "none", look.ink);
          if (castle) path(body, `M${x + 2} ${y + 6}v-4h4v4h4v-4h4v4H${x + w - 2}v-4`, "none", look.ink, { "stroke-width": 2 });
          if (hd) {
            const hatch = Array.from({ length: Math.floor((w - 8) / 5) }, (_, i) => `M${x + 4 + i * 5} ${ridge + 2}l-2 ${Math.min(h * 0.35, 9)}`).join("");
            path(body, hatch, "none", look.ink, { opacity: 0.32, "stroke-width": 0.7 });
          }
        }
        if (view.season === "winter") path(body, `M${x + 2} ${y + 2}h${w - 4}v4l-${w * 0.34} 2-${w * 0.36} -2-${w * 0.18} 2Z`, colors[3], "none", { opacity: id === "deck" ? 0.35 : 0.8 });
        const count = hd ? Math.min(9, Math.max(2, Math.floor(w / 12))) : 2;
        for (let i = 0; i < count; i += 1) {
          const wx = Math.round(x + (i + 1) * w / (count + 1) - 2), wy = y + h + (id === "bricks" ? 5 : 3);
          rect(body, wx, wy, tower ? 6 : 4, 4, hard || tower ? look.ink : panes, { rx: hard ? 0 : .9, stroke: look.ink, "stroke-width": .55, "pointer-events": "none" });
          lamps.push([wx, wy, tower ? 6 : 4, 4]);
        }
      });
      const featured = !model.is_ambient && (model.source_landmark || landmarks.includes(model.name)
        || /地标|枢纽|车站|机场|码头|港口|港区|空港|星港|公园|广场|园林|花园|landmark|station|terminal|airport|harbor|park|plaza/iu.test(type)
        || hubTags.some(tag => model.name?.includes(tag) || model.facilities?.some(item => (typeof item === "string" ? item : item?.tag || item?.name) === tag)));
      if (model.name && (selected || featured)) {
        const foot = cells.filter(([, y]) => y === bottom).map(([x]) => x).sort((a, b) => a - b);
        let end = 0;
        while (foot[end + 1] === foot[end] + 1) end += 1;
        const signW = (end + 1) * step - 8;
        const full = `${model.name}${model.locked ? " [锁]" : ""}`;
        // 名牌最后绘制，避免被夜间色层遮挡。
        const upright = flat && depth > span * 1.4;
        signs.push(upright ? [(left + right + 1) * step / 2, top * step + 2 + depth / 2, depth, span, full, true, false]
          : [foot[0] * step + 3 + signW / 2, bottom * step + 2 + Math.min(depth, step - 13) / 2, signW, Math.min(24, depth), full]);
      }
    }

    const signs = [];
    const streetLamps = [];
    const featureLabels = [];

    function fountain(parent, x, y, r) {
      if (id === "fantasy") {
        add(parent, "ellipse", { cx: x, cy: y + 3, rx: r, ry: r * 0.63, fill: look.wall, stroke: look.ink, "stroke-width": 1.4 });
        add(parent, "ellipse", { cx: x, cy: y, rx: r, ry: r * 0.58, fill: plazaFill, stroke: look.ink, "stroke-width": 1.4 });
        add(parent, "ellipse", { cx: x, cy: y, rx: r * 0.66, ry: r * 0.38, fill: waterFill, stroke: look.ink });
        path(parent, `M${x - r * 0.72} ${y + 2}v4m${r * 0.6} -3v4m${r * 0.65} -5v4`, "none", look.ink, { "stroke-width": 0.8 });
        return;
      }
      rect(parent, x - r, y - r, r * 2, r * 2, plazaFill, { rx: look.round, stroke: look.ink });
      rect(parent, x - r + 3, y - r + 3, r * 2 - 6, r * 2 - 6, waterFill, { stroke: id === "deck" ? look.gleam : look.curb });
      if (hard) path(parent, `M${x - 2} ${y + 3}v-7h2v-3h2v3h2v7Z`, look.gleam);
      else if (id === "bricks") {
        add(parent, "ellipse", { cx: x, cy: y, rx: 5, ry: 3, fill: "#61cfff", opacity: 0.85 });
        rect(parent, x - 2.5, y - 8, 5, 8, "#abdfff", { rx: 1.5, opacity: 0.78 });
      } else path(parent, `M${x - 5} ${y + 3}q1-7 5-7t5 7M${x} ${y + 3}v-10`, "none", look.gleam, { "stroke-width": 1.4 });
    }

    function terrain(parent, features, config) {
      const g = add(parent, "g", { "shape-rendering": hard ? "crispEdges" : "auto" });
      const items = features.flatMap(model => {
        if (!Array.isArray(model?.points) || model.points.length < 2 || !model.points.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))) return [];
        const { kind, points } = model;
        const preset = config.defaults[kind] || config.defaults.river;
        const polygon = (model.shape || preset.shape) === "polygon" && points.length >= 3;
        const size = Math.max(4, Number(model.width) || preset.width);
        const d = "M" + points.map(p => p.join(" ")).join("L") + (polygon ? "Z" : "");
        return [{ model, kind, points, polygon, size, d }];
      });
      const road = items.filter(item => !item.polygon && (item.kind === "road" || item.kind === "bridge"));
      const segments = items.flatMap(item => item.polygon ? [] : item.points.slice(1).map(([x, y], i) => {
        const [a, b] = item.points[i];
        const len = Math.hypot(x - a, y - b);
        return { item, a, b, x, y, len, ux: (x - a) / len, uy: (y - b) / len };
      }).filter(seg => seg.len > 0));
      const inside = (x, y, points) => {
        let hit = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          const [a, b] = points[i], [c, d] = points[j];
          if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) hit = !hit;
        }
        return hit;
      };
      const distance = (x, y, seg) => {
        const t = Math.max(0, Math.min(seg.len, (x - seg.a) * seg.ux + (y - seg.b) * seg.uy));
        return Math.hypot(x - seg.a - t * seg.ux, y - seg.b - t * seg.uy);
      };
      const crossingAt = (seg, other) => {
        const cross = seg.ux * other.uy - seg.uy * other.ux;
        if (Math.abs(cross) < 0.001) return null;
        const dx = other.a - seg.a, dy = other.b - seg.b;
        const at = (dx * other.uy - dy * other.ux) / cross;
        const side = (dx * seg.uy - dy * seg.ux) / cross;
        return at >= -0.01 && at <= seg.len + 0.01 && side >= -0.01 && side <= other.len + 0.01 ? [at, Math.abs(cross)] : null;
      };
      const fits = (x, y, r) => {
        if (x < r || y < r || x > width - r || y > height - r) return false;
        for (let gy = Math.floor((y - r) / step); gy <= Math.min(rows - 1, Math.floor((y + r) / step)); gy += 1) {
          for (let gx = Math.floor((x - r) / step); gx <= Math.min(cols - 1, Math.floor((x + r) / step)); gx += 1) {
            if (cellBoxes.has(gy * cols + gx)) return false;
          }
        }
        return !segments.some(seg => distance(x, y, seg) < seg.item.size / 2 + r);
      };
      const polygons = items.filter(item => item.polygon);
      const free = (x, y, r) => fits(x, y, r) && !polygons.some(item => inside(x, y, item.points) || item.points.some(([a, b], i) => {
        const [c, d] = item.points[(i + 1) % item.points.length];
        const len = Math.hypot(c - a, d - b);
        return len > 0 && distance(x, y, { a, b, len, ux: (c - a) / len, uy: (d - b) / len }) < r;
      }));

      // 用相邻的空地网格组成连片城郊林带，仅绘制确有空间的地块。
      const woodland = new Map();
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          const band = Math.min(gx, gy, cols - gx - 1, rows - gy - 1);
          const x = (gx + 0.5) * step, y = (gy + 0.5) * step;
          if (band < 2 && free(x, y, step * 0.49)) woodland.set(`${gx},${gy}`, [gx, gy]);
        }
      }
      const trees = [];
      const woodTiles = [];
      for (const [gx, gy] of woodland.values()) {
        if (![[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]].some(pair => woodland.has(pair.join(",")))) continue;
        woodTiles.push(`M${gx * step} ${gy * step}h${step}v${step}h-${step}Z`);
        const offsets = hd ? [[0.27, 0.3], [0.7, 0.46], [0.42, 0.75]] : [[0.32, 0.35], [0.67, 0.69]];
        offsets.forEach(([dx, dy], n) => trees.push([(gx + dx) * step, (gy + dy) * step, 8 + (gx + gy + n) % 3]));
      }
      if (woodTiles.length) path(g, woodTiles.join(""), lawnFill);

      for (const item of polygons) {
        const { kind, points, d } = item;
        const isGreen = greenKinds.has(kind);
        path(g, d, isGreen ? lawnFill : kind === "pond" ? waterFill : plazaFill, kind === "pond" ? look.gleam : look.curb, { "stroke-width": kind === "pond" ? 2.6 : 1 });
        const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
        const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
        const cx = (left + right) / 2, cy = (top + bottom) / 2;
        if (isGreen) {
          const gap = hd ? 20 : 28;
          for (let y = Math.max(8, top + gap / 2); y < Math.min(height - 8, bottom - 6); y += gap) {
            for (let x = Math.max(8, left + gap / 2); x < Math.min(width - 8, right - 6); x += gap) {
              if (fits(x, y, 8) && [[-8, -8], [8, -8], [-8, 8], [8, 8]].every(([dx, dy]) => inside(x + dx, y + dy, points))) trees.push([x, y, 7.5]);
            }
          }
        }
        if (kind === "well" || kind === "plaza") {
          const r = Math.min(12, (right - left) * 0.24, (bottom - top) * 0.24);
          if (r >= 4 && fits(cx, cy, r) && [[-r, -r], [r, -r], [-r, r], [r, r]].every(([dx, dy]) => inside(cx + dx, cy + dy, points))) fountain(g, cx, cy, r);
        }
      }

      for (const item of items) {
        if (item.polygon || road.includes(item)) continue;
        path(g, item.d, "none", look.curb, { "stroke-width": item.size + 4, "stroke-linecap": "round", "stroke-linejoin": "round" });
        path(g, item.d, "none", waterFill, { "stroke-width": item.size, "stroke-linecap": "round", "stroke-linejoin": "round" });
      }
      for (const kind of ["road", "bridge"]) {
        const run = road.filter(item => item.kind === kind);
        for (const item of run) path(g, item.d, "none", look.curb, { "stroke-width": item.size + 4, "stroke-linejoin": "round" });
        for (const item of run) path(g, item.d, "none", "#fff6df", { "stroke-width": item.size + 2.5, "stroke-linejoin": "round", "stroke-dasharray": kind === "bridge" ? "12 1" : "6 1", opacity: kind === "bridge" ? .86 : .44 });
        for (const item of run) path(g, item.d, "none", id === "fantasy" && item.size > 18 && kind === "road" ? look.road : roadFill, { "stroke-width": item.size, "stroke-linejoin": "round" });
        if (id === "deck" || kind === "bridge") {
          for (const item of run) path(g, item.d, "none", id === "deck" ? look.gleam : look.ink, { "stroke-width": id === "deck" ? 1.6 : 2.2, "stroke-dasharray": id === "deck" ? "10 6" : "2 5", opacity: 0.85 });
        }
      }

      const bridgeMarks = new Set();
      for (const seg of segments) {
        if (seg.item.kind !== "road") continue;
        for (const other of segments) {
          if (other.item.kind !== "river" && other.item.kind !== "stream") continue;
          const crossing = crossingAt(seg, other);
          if (!crossing) continue;
          const [at, skew] = crossing;
          const x = seg.a + seg.ux * at, y = seg.b + seg.uy * at;
          const spot = `${Math.round(x)},${Math.round(y)}`;
          if (bridgeMarks.has(spot)) continue;
          bridgeMarks.add(spot);
          const span = Math.min(other.item.size * 3, (other.item.size + 8) / Math.max(0.45, skew));
          const deck = add(g, "g", { transform: `translate(${x} ${y}) rotate(${Math.atan2(seg.uy, seg.ux) * 180 / Math.PI})` });
          const edge = seg.item.size / 2 + 2;
          rect(deck, -span / 2, -edge, span, edge * 2, roadFill, { stroke: look.curb });
          path(deck, `M${-span / 2} ${-edge + 1}h${span}m${-span} ${edge * 2 - 2}h${span}`, "none", id === "deck" ? look.gleam : look.ink, { "stroke-width": 1.6 });
        }
      }

      for (const seg of segments) {
        if (seg.item.kind !== "road" || seg.item.size < 15 || seg.len < 35) continue;
        const crossing = [];
        for (const other of segments) {
          if (other.item === seg.item || other.item.kind !== "road") continue;
          const intersection = crossingAt(seg, other);
          if (!intersection || intersection[1] < 0.35) continue;
          const [at] = intersection;
          crossing.push(at);
          if (id === "watercolor" || hard) {
            for (const sign of [-1, 1]) {
              const d = at + sign * (other.item.size / 2 + 5);
              if (d < 5 || d > seg.len - 5) continue;
              const stripes = add(g, "g", { transform: `translate(${seg.a + seg.ux * d} ${seg.b + seg.uy * d}) rotate(${Math.atan2(seg.uy, seg.ux) * 180 / Math.PI})` });
              for (let p = -seg.item.size / 2 + 2; p < seg.item.size / 2 - 2; p += 4) rect(stripes, -3, p, 6, 2, "#fff7e6", { stroke: "#64616c", "stroke-width": 0.35 });
            }
          }
        }
        const count = Math.max(1, Math.floor(seg.len / 29));
        for (let i = 0; i < count; i += 1) {
          const at = (i + 0.5) * seg.len / count;
          if (crossing.some(pos => Math.abs(pos - at) < 24)) continue;
          const offset = seg.item.size / 2 + 12;
          for (const side of [-1, 1]) {
            const x = seg.a + seg.ux * at - side * seg.uy * offset;
            const y = seg.b + seg.uy * at + side * seg.ux * offset;
            if (free(x, y, 9) && !trees.some(t => Math.hypot(t[0] - x, t[1] - y) < 13)) trees.push([x, y, 7]);
            const lx = x + seg.ux * 10 + side * seg.uy * 4, ly = y + seg.uy * 10 - side * seg.ux * 4;
            if (i % 2 === 0 && free(lx, ly, 4) && !streetLamps.some(p => Math.hypot(p[0] - lx, p[1] - ly) < 20)) streetLamps.push([lx, ly]);
          }
        }
      }
      trees.sort((a, b) => a[1] - b[1]).forEach(([x, y, size], i) => tree(g, x, y, size, i));
      for (const [x, y] of streetLamps) {
        const bend = id === "fantasy" ? "q0-3 3-3" : "h3";
        path(g, `M${x} ${y + 2}v-9${bend}`, "none", look.ink, { "stroke-width": id === "bricks" ? 2 : 1.3 });
        rect(g, x + 1, y - (id === "fantasy" ? 11 : 9), id === "deck" ? 7 : 4, 3.5, look.sign, { rx: look.round, stroke: look.ink });
      }

      for (const item of items) {
        const { model, d, polygon, size, points } = item;
        const picked = config.selected === model.id;
        const hit = path(g, d, polygon ? "transparent" : "none", picked ? "#ef6e48" : "transparent", { "stroke-width": polygon ? 2 : size, "pointer-events": config.interactive ? (polygon ? "visibleFill" : "visibleStroke") : "none", "stroke-opacity": picked && !polygon ? 0.42 : 1 });
        if (config.interactive) {
          hit.style.cursor = "pointer";
          hit.onmousedown = event => { event.stopPropagation(); config.select(model.id); };
        }
        if (model.name) {
          add(hit, "title", {}).textContent = model.name;
          if (road.includes(item)) {
            const run = segments.filter(seg => seg.item === item).sort((a, b) => b.len - a.len);
            if (run.length) featureLabels.push({ caption: String(model.name), run, size, bridge: item.kind === "bridge" });
          } else if (picked || greenKinds.has(item.kind) || /^(plaza|pond|courtyard|ruins|oasis)$/u.test(item.kind)) {
            const [cx, cy] = points.reduce(([x, y], [a, b]) => [x + a / points.length, y + b / points.length], [0, 0]);
            const span = Math.max(25, Math.max(...points.map(p => p[0])) - Math.min(...points.map(p => p[0])));
            featureLabels.push({ cx, cy, caption: String(model.name), span });
          }
        }
      }
    }

    function finish() {
      rect(svg, 0, 0, width, height, "none", { class: "city-light-wash", "pointer-events": "none" });
      const glow = add(svg, "g", { "pointer-events": "none", opacity: "var(--lw-city-night, 0)", "shape-rendering": hard ? "crispEdges" : "auto" });
      for (const [x, y, w, h] of lamps) rect(glow, x, y, w, h, look.lamp);
      const halo = !hard ? add(defs, "radialGradient", { id: prefix + "halo" }) : null;
      if (halo) {
        add(halo, "stop", { offset: 0, "stop-color": look.lamp, "stop-opacity": .9 });
        add(halo, "stop", { offset: .42, "stop-color": "#ffbf68", "stop-opacity": .35 });
        add(halo, "stop", { offset: 1, "stop-color": look.lamp, "stop-opacity": 0 });
      }
      for (const [x, y] of streetLamps) {
        const sy = y - (id === "fantasy" ? 11 : 9);
        if (halo) add(glow, "circle", { cx: x + 3, cy: sy + 2, r: 11, fill: `url(#${prefix}halo)` });
        rect(glow, x + 1, sy, id === "deck" ? 7 : 4, 3.5, look.lamp);
      }
      const labelLayer = add(svg, "g", { "pointer-events": "none" });
      const placed = [];
      const collides = ([x, y, w, h]) => placed.some(([a, b, u, v]) => Math.abs(x - a) < (w + u) / 2 && Math.abs(y - b) < (h + v) / 2);
      const signed = new Set();
      const paths = featureLabels.filter(label => label.run).sort((a, b) => Number(b.bridge) - Number(a.bridge) || b.run[0].len - a.run[0].len);
      for (const { caption, run, size, bridge } of paths) {
        const id = `${bridge}:${caption}`;
        if (signed.has(id)) continue;
        const count = Array.from(caption).length;
        for (const seg of run) {
          const vertical = Math.abs(seg.uy) > Math.abs(seg.ux);
          const spacing = vertical ? 1.18 : 1.06;
          const font = Math.min(10, (size - 4) / 1.18, (seg.len - 4) * Math.max(Math.abs(seg.ux), Math.abs(seg.uy)) / (count * spacing));
          if (font < 5) continue;
          const span = count * font * spacing + 4, depth = font * 1.18 + 4;
          const room = Math.max(0, (seg.len - span) / 2);
          for (const offset of [0, -0.25, 0.25, -0.5, 0.5, -0.75, 0.75, -1, 1]) {
            const at = seg.len / 2 + room * offset;
            const x = seg.a + seg.ux * at, y = seg.b + seg.uy * at;
            const box = [x, y, vertical ? depth : span, vertical ? span : depth];
            if (collides(box)) continue;
            drawLabel(labelLayer, x, y, span, depth, caption, vertical, false, font);
            placed.push(box);
            signed.add(id);
            break;
          }
          if (signed.has(id)) break;
        }
      }
      for (const sign of signs) {
        const [x, y, span, depth, , vertical] = sign;
        const box = [x, y, vertical ? depth : span, vertical ? span : depth];
        if (collides(box)) continue;
        drawLabel(labelLayer, ...sign);
        placed.push(box);
      }
      for (const { cx, cy, caption, span: limit } of featureLabels) {
        if (!limit) continue;
        const span = Math.min(width, limit, Math.max(25, Array.from(caption).length * 10 + 6));
        for (const dy of [0, -25, 25, -50, 50]) {
          const x = Math.max(0, Math.min(width - span, cx - span / 2)), y = Math.max(0, Math.min(height - 24, cy + dy - 12));
          if ([[x, y], [x + span, y], [x, y + 24], [x + span, y + 24]].some(([a, b]) => cellBoxes.has(Math.floor(b / step) * cols + Math.min(cols - 1, Math.floor(a / step))))) continue;
          const box = [x + span / 2, y + 12, span, 24];
          if (collides(box) || (dy !== 0 && Math.abs(dy) > limit / 4)) continue;
          placed.push(box);
          drawLabel(labelLayer, box[0], box[1], span, 24, caption);
          break;
        }
      }
      refreshLight(svg, view);
    }

    return { building, terrain, finish };
  }

  window.LivingWorldCityStyles = {
    create,
    refreshLight,
    getChoice: () => choice,
    setChoice: value => {
      if (value !== "auto" && !Object.hasOwn(looks, value)) return false;
      choice = value;
      try { window.localStorage.setItem(preference, value); } catch (_) {}
      return true;
    }
  };
})();