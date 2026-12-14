(function () {
  "use strict";

  const looks = {
    plan: { floor: "#e4c7a4", tile: "#e6e2db", wall: "#404751", trim: "#bab5ac", cloth: "#a48672", radius: 3 },
    cottage: { floor: "#d99c5a", tile: "#ddbb97", wall: "#68422d", trim: "#f1c783", cloth: "#a55045", radius: 6 },
    deck: { floor: "#273d51", tile: "#344c62", wall: "#122437", trim: "#7adbe8", cloth: "#28a1b6", radius: 0 },
    pixel: { floor: "#dfa768", tile: "#86afa0", wall: "#48395b", trim: "#e8c38a", cloth: "#c55161", radius: 0 },
    bricks: { floor: "#e7ba52", tile: "#7fbacb", wall: "#245899", trim: "#f57651", cloth: "#d94456", radius: 4 }
  };
  const links = { watercolor: "plan", fantasy: "cottage", pixel: "pixel", bricks: "bricks", deck: "deck", modern_hd_3d: "plan", retro_fantasy_hand_drawn: "cottage", monster_pixel: "pixel", toy_bricks: "bricks", stellaris_stars: "deck", deep_space: "deck", tactical_dark: "deck" };
  const seasons = { spring: ["#bfce9a", "#e89aba", "#ffd4e7"], summer: ["#83aa66", "#488250", "#a4ce73"], autumn: ["#c7a56e", "#c48043", "#ffd17e"], winter: ["#dde8ee", "#91a9b6", "#fff"] };
  const preference = "lw_indoor_look";
  const materials = Object.freeze({
    auto: ["跟随画风默认"],
    wood_warm: ["暖色木地板", "#ded0b6", "#b8a78d", "M0 0H48M0 6H48M0 12H48M0 18H48M12 0V6M36 6V12M24 12V18M8 18V24M3 3q10-1 20 0M28 15h14"],
    tile_light: ["浅色格纹瓷砖", "#efede6", "#b4b3aa", "M0 0H24V24H0ZM2 22V2h20"],
    stone_slate: ["青石板", "#9da8a7", "#697873", "M0 0H24M0 11H24M7 0v11m10 0v13M9 4l5-2m-9 17 7-3"],
    metal_concrete: ["工业金属／混凝土", "#b1b8bd", "#717b85", "M0 0H24V24H0ZM3 3h2m14 0h2M3 21h2m14 0h2m-13-8 6-3"],
    carpet_warm: ["米暖地毯", "#e1c9aa", "#b28f6b", "M0 3h24M0 9h24M0 15h24M0 21h24"],
    carpet_cool: ["雾蓝地毯", "#bfcdd9", "#879dab", "M0 3h24M0 9h24M0 15h24M0 21h24"],
    courtyard: ["庭院石径／草坪", "#aebba0", "#d7d2bf", "M7 3h10l1 2v5l-2 1H7l-1-2V5ZM8 15h10l1 2v4H7l-1-2Z"]
  });
  const normalizeMaterial = value => Object.hasOwn(materials, value) ? value : "auto";
  let choice = "auto";
  let serial = 0;
  try { choice = window.localStorage.getItem(preference) || "auto"; } catch (_) {}

  function add(parent, tag, attrs) {
    const node = document.createElementNS(parent.namespaceURI, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    parent.appendChild(node);
    return node;
  }

  function create(svg, defs, carrier, view) {
    const city = window.LivingWorldCityStyles?.getChoice();
    const id = Object.hasOwn(looks, choice) ? choice : links[city] || links[view.theme] || "plan";
    const look = looks[id];
    const prefix = `lw-indoor-${++serial}-`;
    const night = view.light?.night || 0;
    svg.setAttribute("data-indoor-look", id);
    svg.setAttribute("shape-rendering", id === "pixel" ? "crispEdges" : "auto");
    const patterns = new Map();
    const metals = {};
    for (const name of ["lift", "across", "up"]) {
      const grad = add(defs, "linearGradient", { id: prefix + name, x2: name === "up" ? 0 : 1, y2: name === "up" ? 1 : 0 });
      const stops = name === "lift" ? ["#859aaa", "#ebf4fa", "#a6bac8", "#f5fbff", "#8197a9"] : ["#fff3d9", "#e6d3b5", "#baa98f"];
      stops.forEach((color, i) => add(grad, "stop", { offset: i / (stops.length - 1), "stop-color": color }));
      metals[name] = `url(#${prefix}${name})`;
    }
    const rect = (parent, x, y, width, height, fill, attrs = {}) => add(parent, "rect", { x, y, width, height, fill, ...attrs });
    const line = (parent, d, stroke, attrs = {}) => add(parent, "path", { d, stroke, fill: "none", ...attrs });
    const dot = (parent, cx, cy, r, fill, attrs = {}) => add(parent, "circle", { cx, cy, r, fill, ...attrs });

    function surface(pattern, color, edge) {
      const cacheId = JSON.stringify([pattern, color, edge]);
      if (patterns.has(cacheId)) return patterns.get(cacheId);
      const ref = prefix + patterns.size;
      const isStone = /grid|stone|checker|concrete/.test(pattern);
      const isWood = /wood|parquet/.test(pattern);
      const size = id === "bricks" ? 10 : id === "pixel" ? 16 : id === "deck" ? 32 : 24;
      const tile = add(defs, "pattern", { id: ref, width: size, height: size, patternUnits: "userSpaceOnUse" });
      rect(tile, 0, 0, size, size, color || (isStone ? look.tile : look.floor));
      if (pattern !== "solid") {
        if (id === "bricks") {
          dot(tile, 5, 6, 3.2, "#243756", { opacity: 0.38 });
          dot(tile, 5, 4.5, 2.8, "#fff4b1", { opacity: 0.62 });
        } else if (id === "pixel") {
          line(tile, "M0 0H16M0 8H16M4 0V8M12 8V16M6 3h4m-7 9h5", edge || look.wall, { opacity: .19 });
        } else if (id === "deck") {
          line(tile, "M0 0H32V32H0ZM8 2v6H2m28 16v6h-6M14 16h4m-2-2v4", edge || look.trim, { opacity: .18 });
        } else if (isStone || !isWood) {
          rect(tile, 1, 1, 22, 22, "#fff", { opacity: 0.14 });
          line(tile, "M0 0H24V24H0ZM2 20l8-8 5 1 8-10", edge || look.wall, { opacity: 0.18 });
        } else {
          line(tile, "M0 0H24M0 8H24M0 16H24M8 0V8m8 0v8M5 16v8", edge || look.wall, { opacity: .15 });
          line(tile, "M1 4q6-3 12 0t10 0M1 13q4-3 10 0t12 0M7 20q9-3 16 0", look.wall, { opacity: id === "cottage" ? .16 : .08 });
        }
      }
      const fill = `url(#${ref})`;
      patterns.set(cacheId, fill);
      return fill;
    }

    function liveGround({ x, y, w, h }) {
      const scene = window.getResidenceMapScene?.() || {};
      const kind = carrier === "station" ? "orbit" : scene.kind || "wild";
      const layer = add(svg, "g", { class: "fe-live-ground", "data-live-scene": kind, "pointer-events": "none", "shape-rendering": "geometricPrecision" });
      const clip = add(defs, "clipPath", { id: prefix + "ground-clip" });
      rect(clip, -140, -140, 380, 380, "white");
      const ground = add(layer, "g", { transform: `translate(${x} ${y}) scale(${w / 100} ${h / 100})`, "clip-path": `url(#${prefix}ground-clip)` });
      const oriented = ["rv", "train", "ship"].includes(kind) && h > w;
      const art = oriented ? add(ground, "g", { transform: "translate(100 0) rotate(90)" }) : ground;
      const group = name => add(art, "g", { "data-live-feature": name });
      const paint = (left, top, width, height, fill, attrs) => rect(art, left, top, width, height, fill, attrs);
      const ellipse = (parent, cx, cy, rx, ry, fill, attrs = {}) => add(parent, "ellipse", { cx, cy, rx, ry, fill, ...attrs });
      const gradient = (tag, name, stops, attrs = {}) => {
        const node = add(defs, tag, { id: prefix + name, ...attrs });
        stops.forEach(([offset, color, opacity = 1]) => add(node, "stop", { offset, "stop-color": color, "stop-opacity": opacity }));
        return `url(#${prefix}${name})`;
      };
      const tint = scene.cityStyle && scene.cityStyle !== "auto" ? scene.cityStyle : ({
        retro_fantasy_hand_drawn: "fantasy", monster_pixel: "pixel", toy_bricks: "bricks", stellaris_stars: "deck", deep_space: "deck"
      })[scene.theme];
      const [base, sidewalk, road, water, roofs] = ({
        fantasy: ["#b7ad80", "#d6bf96", "#8b7964", "#507f82", ["#a47050", "#79685d", "#a08459"]],
        pixel: ["#94ae71", "#dbc493", "#7e7774", "#407ea7", ["#bd5558", "#5479a5", "#aa7948"]],
        bricks: ["#8bae70", "#c6cbd2", "#657581", "#328dae", ["#c85e52", "#4b83a5", "#c99b55"]],
        deck: ["#344958", "#7994a1", "#304e61", "#17677e", ["#537397", "#548297", "#58668e"]]
      })[tint] || ["#a6b594", "#d8ccbb", "#606d75", "#397e99", ["#ac6857", "#6e8795", "#b28a67"]];
      const ivory = "#fff1ce", ink = "#253644";
      let seed = 0;
      for (const char of `${kind}|${scene.cityName || ""}|${Math.round(scene.point?.x || 0)}|${Math.round(scene.point?.y || 0)}`) {
        seed = Math.imul(seed, 31) + char.codePointAt(0) | 0;
      }
      const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      function tree(parent, cx, cy, r) {
        const season = ({ spring: ["#a36279", "#d492a7"], winter: ["#527174", "#c3d9d9"], autumn: ["#9b6441", "#d49a58"] })[view.season] || ["#496d4f", "#89a56b"];
        ellipse(parent, cx + r * .36, cy + r * .45, r * 1.08, r * .91, ink, { opacity: .22 });
        dot(parent, cx, cy, r, season[0]);
        dot(parent, cx - r * .32, cy - r * .13, r * .65, season[1]);
        dot(parent, cx + r * .35, cy - r * .38, r * .42, season[1], { opacity: .8 });
        line(parent, `M${cx-r*.65} ${cy}q${r*.13} ${-r*.55} ${r*.59} ${-r*.59}`, ivory, { "stroke-width": r * .12, opacity: .5 });
      }
      function roof(parent, left, top, width, height, i) {
        const color = roofs[i % roofs.length], mid = top + height * .48;
        rect(parent, left + 3, top + 4, width, height, ink, { opacity: .25 });
        rect(parent, left, top, width, height, color, { stroke: ink, "stroke-width": 1 });
        add(parent, "path", { d: `M${left} ${top}h${width}l${-width*.16} ${height*.48}h${-width*.68}Z`, fill: "#fff", opacity: .19 });
        line(parent, `M${left} ${top+height}l${width*.16} ${-height*.52}h${width*.68}L${left+width} ${top+height}`, ink, { "stroke-width": .7, opacity: .6 });
        rect(parent, left + width * .64, mid + 2, width * .15, height * .14, sidewalk, { stroke: ink, "stroke-width": .55 });
        const name = scene.names?.[i];
        if (name) add(parent, "title", {}).textContent = name;
      }
      function street(top, height, split = height / 2) {
        const row = group("street");
        rect(row, -140, top - 11, 380, height + 22, sidewalk);
        rect(row, -140, top, 380, height, road);
        for (const y of [top - 1, top + height + 1]) {
          line(row, `M-140 ${y}H240`, ink, { "stroke-width": 1.8 });
          line(row, `M-140 ${y}H240`, ivory, { "stroke-width": 1, "stroke-dasharray": "5 1", opacity: .8 });
        }
        line(row, `M-140 ${top+split}H240`, ivory, { "stroke-width": 1.25, "stroke-dasharray": "10 5" });
        for (const x of [-64, 160]) {
          line(row, `M${x} ${top+3}v${height-6}`, ivory, { "stroke-width": 8, "stroke-dasharray": "1.6 1.8", opacity: .85 });
        }
        return row;
      }
      function sign(parent, label, cx, cy, width) {
        const mark = add(parent, "g", { "data-live-feature": "site-sign" });
        rect(mark, cx - width / 2, cy - 7, width, 11, ink, { rx: 2, stroke: ivory, "stroke-width": .65 });
        const text = add(mark, "text", { x: cx, y: cy, fill: ivory, "text-anchor": "middle", "font-size": Math.min(5, (width - 5) / Math.max(1, Array.from(label).length)), "font-family": "system-ui", "font-weight": 700 });
        text.textContent = label;
      }
      function waves(parent, top, bottom) {
        let ripples = "", glints = "";
        for (let i = 0; i < 300; i++) {
          const x = -140 + random() * 380, y = top + random() * (bottom - top), s = 2 + random() * 9;
          ripples += `M${x.toFixed(2)} ${y.toFixed(2)}q${s/2} -1.3 ${s} 0`;
          if (i % 3 === 0) glints += `M${x.toFixed(2)} ${(y+1.6).toFixed(2)}h${s*.43}`;
        }
        line(parent, ripples, "#c9f0ea", { opacity: .42, "stroke-width": .6, "stroke-linecap": "round" });
        line(parent, glints, "#163f58", { opacity: .38, "stroke-width": .65 });
      }
      // 自定义图片不可读时仍保留同坐标的地面。
      paint(-140, -140, 380, 380, base);
      if (kind === "fixed" || kind === "rv") {
        const blocks = group("urban-rooftops"), trees = group("street-canopies");
        const rows = kind === "fixed" ? [-118, 18, 192] : [-118, 187];
        for (const top of rows) for (const left of [-118, -56, 7, 70, 138, 198]) {
          if (top === 18 && left > -45 && left < 125) continue;
          rect(blocks, left - 5, top - 6, 46, 44, sidewalk, { rx: 2, opacity: .83 });
          roof(blocks, left, top, 27 + random() * 12, 20 + random() * 10, (rows.indexOf(top) * 6 + (left + 118) / 60) | 0);
          tree(trees, left + 38, top + 32, 3.8);
        }
        if (kind === "fixed") {
          street(-59, 34);
          street(127, 36);
          const lot = group("residence-lot");
          rect(lot, -12, -12, 124, 124, base, { stroke: sidewalk, "stroke-width": 3 });
          rect(lot, 42, 99, 16, 29, sidewalk);
          for (const [cx, cy] of [[-7, 3], [107, 7], [-7, 104], [108, 105], [16, -8], [85, -8]]) tree(lot, cx, cy, 5);
          if (scene.landmark) sign(lot, scene.landmark, 50, -83, 75);
        } else {
          const lanes = street(-53, 172, 46);
          const bay = group("roadside-parking");
          rect(bay, -14, -1, 128, 116, "#727e85", { stroke: ivory, "stroke-width": 1.2 });
          line(bay, "M-140 1H-15M115 1H240M-14 104H114", ivory, { "stroke-width": 1, "stroke-dasharray": "7 4" });
          for (const x of [-106, 168]) line(lanes, `M${x} -29h16m-5 -4 5 4-5 4M${x+16} -4h-16m5 -4-5 4 5 4`, ivory, { "stroke-width": 1.4 });
          sign(bay, scene.landmark || "路边停车带", 50, 139, 72);
        }
      } else if (kind === "carrier") {
        const fringe = group("city-fringe"), pad = group("reinforced-apron");
        rect(fringe, -140, -140, 380, 74, sidewalk);
        for (let i = 0; i < 12; i++) roof(fringe, -135 + i * 32, -128 + random() * 16, 21 + random() * 6, 23 + random() * 8, i);
        street(-74, 27);
        paint(-140, -35, 380, 275, gradient("linearGradient", "outskirts", [[0, "#a79b7d"], [1, "#c6b58d"]]));
        for (let i = 0; i < 60; i++) {
          const x = -140 + random() * 380, y = -34 + random() * 274;
          line(art, `M${x} ${y}q5 -3 12 0t11 1`, i % 2 ? "#e7d3ad" : "#8f8265", { opacity: .43, "stroke-width": .8 });
        }
        art.appendChild(pad);
        rect(pad, -42, -22, 184, 158, "#9caaa9", { rx: 9, stroke: ink, "stroke-width": 2 });
        rect(pad, -34, -14, 168, 142, "none", { rx: 7, stroke: ivory, "stroke-width": 1.6, "stroke-dasharray": "9 4" });
        for (const x of [-28, 128]) for (const y of [6, 50, 94]) {
          const dir = x < 0 ? 1 : -1;
          line(pad, `M${x} ${y-5}l${dir*9} 5 ${-dir*9} 5`, "#ffe19b", { "stroke-width": 2.4 });
          dot(pad, x, y + 10, 1.6, ink);
        }
        for (const y of [14, 42, 70, 98]) line(pad, `M-38 ${y}H138`, ink, { opacity: .24, "stroke-width": .65 });
        sign(pad, scene.landmark || "城郊停泊场", 50, 121, 78);
      } else if (kind === "train") {
        const tracks = group("double-rail"), platforms = group("station-platform"), plaza = group("station-plaza");
        for (const cy of [50, -28]) {
          const gauge = cy === 50 ? 30 : 12;
          rect(tracks, -140, cy - gauge - 7, 380, gauge * 2 + 14, "#626164");
          line(tracks, `M-140 ${cy}H240`, "#907a68", { "stroke-width": gauge * 2 + 10, "stroke-dasharray": "2.7 3.3" });
          for (const y of [cy - gauge, cy + gauge]) {
            line(tracks, `M-140 ${y}H240`, ink, { "stroke-width": 2.7 });
            line(tracks, `M-140 ${y}H240`, "#d2dfe0", { "stroke-width": 1.15 });
          }
        }
        for (const top of [-8, 88]) {
          rect(platforms, -140, top, 380, 26, sidewalk, { stroke: ink, "stroke-width": 1 });
          line(platforms, `M-140 ${top+3}H240M-140 ${top+23}H240`, "#e6b150", { "stroke-width": 1.5, "stroke-dasharray": "2 1.2" });
          for (const x of [-100, -46, 130, 182]) roof(platforms, x, top + 8, 30, 10, 1);
        }
        rect(plaza, -111, 118, 322, 72, sidewalk, { stroke: ink, "stroke-width": .8 });
        for (let x = -104; x < 211; x += 12) line(plaza, `M${x} 118v72`, ink, { opacity: .16, "stroke-width": .5 });
        for (const x of [-84, -48, 148, 184]) tree(plaza, x, 171, 5);
        sign(platforms, scene.landmark || `${scene.cityName || "城市"}站`, 50, 107, 90);
        street(198, 27);
      } else if (kind === "ship") {
        const harbor = group("harbor-water"), pier = group("quay-moorings");
        rect(harbor, -140, -140, 380, 301, gradient("linearGradient", "harbor", [[0, water], [1, "#7ab2b1"]], { x2: 0, y2: 1 }));
        waves(harbor, -140, 161);
        rect(pier, -140, 106, 380, 65, sidewalk, { stroke: ink, "stroke-width": 1.2 });
        for (const x of [-90, 148]) {
          rect(pier, x, 18, 28, 90, roofs[2], { stroke: ink, "stroke-width": 1.3 });
          for (let y = 23; y < 107; y += 5) line(pier, `M${x} ${y}h28`, ink, { opacity: .45, "stroke-width": .55 });
        }
        for (let x = -124; x < 240; x += 18) {
          dot(pier, x, 111, 2.4, ink, { stroke: ivory, "stroke-width": .7 });
          rect(pier, x - 3, 103, 6, 3, ink, { rx: 1 });
        }
        line(pier, "M-140 122H240", ivory, { "stroke-width": 1.6, "stroke-dasharray": "6 2" });
        street(151, 32);
        sign(pier, scene.landmark || `${scene.cityName || "城市"}码头`, 50, 141, 83);
      } else if (kind === "airship") {
        const sky = group("airfield-sky"), helipad = group("circular-air-berth"), towers = group("mooring-towers");
        rect(sky, -140, -140, 380, 380, gradient("linearGradient", "sky-berthed", [[0, water], [.67, "#a9cad8"], [1, "#d3e2e8"]], { x2: 0, y2: 1 }));
        const distant = add(sky, "g", { opacity: .43 });
        for (let i = 0; i < 27; i++) roof(distant, -136 + (i % 9) * 42, 135 + Math.floor(i / 9) * 26 + random() * 8, 12 + random() * 12, 8 + random() * 9, i);
        const cloud = gradient("radialGradient", "air-cloud", [[0, "#fff", .88], [1, "#fff", 0]]);
        for (let i = 0; i < 15; i++) ellipse(sky, -140 + random() * 380, -135 + random() * 370, 27 + random() * 37, 10 + random() * 18, cloud);
        const aspect = w / h;
        const radius = 76;
        const rx = Math.min(radius, radius / aspect), ry = Math.min(radius, radius * aspect);
        ellipse(helipad, 56, 58, 88, 83, ink, { opacity: .25 });
        ellipse(helipad, 50, 50, 87, 82, sidewalk, { stroke: ink, "stroke-width": 2.3 });
        rect(helipad, -8, -6, 116, 112, road, { rx: 8, stroke: ivory, "stroke-width": 1.2 });
        ellipse(helipad, 50, 50, rx, ry, "none", { stroke: ivory, "stroke-width": 2, "stroke-dasharray": "8 3" });
        line(helipad, "M17 -10h66m-66 120h66M-28 50h20m116 0h20", "#ffda82", { "stroke-width": 2 });
        for (const x of [-24, 124]) for (const y of [17, 83]) {
          dot(towers, x + 4, y + 5, 8, ink, { opacity: .25 });
          dot(towers, x, y, 7, road, { stroke: ivory, "stroke-width": 1.1 });
          line(towers, `M${x-4} ${y-4}l8 8m0 -8-8 8`, ivory, { "stroke-width": .9 });
          dot(towers, x, y, 2, "#ffd27c");
        }
        sign(helipad, scene.landmark || `${scene.cityName || "城市"}空港`, 50, 120, 83);
      } else if (kind === "orbit" || kind === "space") {
        const stars = group("star-field");
        rect(stars, -140, -140, 380, 380, gradient("linearGradient", "orbit-sky", [[0, "#080e24"], [1, "#202c53"]], { x2: 0, y2: 1 }));
        for (let i = 0; i < 190; i++) {
          const sx = -140 + random() * 380, sy = -140 + random() * 380;
          dot(stars, sx, sy, i % 17 ? .23 + random() * .53 : 1.1, i % 3 ? "#d3e6ff" : "#ffe2bc", { opacity: .35 + random() * .61 });
        }
        if (kind === "orbit") {
          const planet = group("planet-limb");
          const glow = gradient("radialGradient", "atmosphere", [[.79, "#557ab8", 0], [.91, "#6b96ed", .48], [.95, "#a6d6ff", .7], [1, "#557ab8", 0]]);
          ellipse(planet, 58, 343, 320, 211, glow);
          const surface = gradient("linearGradient", "planet", [[0, "#477cb0"], [.19, "#243f65"], [.44, "#131d3c"]], { x2: 0, y2: 1 });
          ellipse(planet, 58, 343, 303, 192, surface);
          line(planet, "M-140 198Q50 110 240 193", "#b6ddff", { "stroke-width": 1.5, opacity: .45 });
          for (let i = 0; i < 9; i++) line(planet, `M${-130 + i * 36} ${202 + (i%3)*9}q20 -9 45 -5t40 -2`, "#a5c8e1", { opacity: .22, "stroke-width": 1.2 });
        }
      } else {
        const terrain = group("sampled-terrain");
        const terrainColors = { forest: "#657e54", grassland: "#8c9e6d", snowfield: "#d5e0dd", desert: "#bf9d70",
          ocean: "#417d97", lake: "#518c99", wetland: "#82966b", mountain: "#938d79", hill: "#a49a78", cloud_sea: "#8caac0", deep_space: "#293653" };
        const samples = scene.samples || Array.from({ length: 9 }, () => ({ biome: "grassland", elevation: .5 }));
        const biomeAt = (x, y) => samples[Math.min(2, Math.max(0, Math.round((y + 85) / 135))) * 3 + Math.min(2, Math.max(0, Math.round((x + 85) / 135)))].biome;
        const center = samples[4].biome;
        rect(terrain, -140, -140, 380, 380, terrainColors[center] || terrainColors.grassland);
        samples.forEach(({ biome, elevation }, i) => {
          const color = terrainColors[biome] || terrainColors.grassland;
          const blend = gradient("radialGradient", `terrain-${i}`, [[0, color], [.51, color, .88], [1, color, 0]]);
          ellipse(terrain, -85 + (i % 3) * 135, -85 + Math.floor(i / 3) * 135, 123, 121, blend);
          if (biome === "mountain" || biome === "hill") {
            const cx = -85 + (i % 3) * 135, cy = -85 + Math.floor(i / 3) * 135;
            for (let r = 10; r < 72; r += 6 + elevation * 4) ellipse(terrain, cx, cy, r, r * .6, "none", { stroke: "#595542", opacity: .25, "stroke-width": .65 });
          }
        });
        // 在局部底色上加细粒和低矮植被，细节保持在地面坐标中。
        let strokes = "", waterStrokes = "", bright = "";
        for (let i = 0; i < 530; i++) {
          const x = -140 + random() * 380, y = -140 + random() * 380;
          const biome = biomeAt(x, y), size = 1 + random() * 5;
          const move = `M${x.toFixed(2)} ${y.toFixed(2)}`;
          if (/ocean|lake|cloud_sea/.test(biome)) waterStrokes += `${move}q${size} -1.4 ${2*size} 0`;
          else if (!(x > -8 && x < 108 && y > -8 && y < 108)) {
            if (i % (biome === "forest" ? 3 : 17) === 0 && /forest|grassland|wetland|snowfield/.test(biome)) tree(terrain, x, y, 1.5 + size * .55);
            else if (i % 2) strokes += `${move}q${size*.5} -1 ${size} 0`;
            else bright += `${move}l${size} -.8`;
          }
        }
        line(terrain, strokes, "#383f35", { opacity: .26, "stroke-width": .5 });
        line(terrain, bright, "#fff3cc", { opacity: .35, "stroke-width": .55 });
        line(terrain, waterStrokes, "#d6f4f1", { opacity: .53, "stroke-width": .62 });
      }
      rect(ground, -140, -140, 380, 380, "#182242", { opacity: night * .35 });
    }

    function outdoor(w, h, cell, outline, preference = "auto", footprint = { x: 0, y: 0, w, h }) {
      if (preference === "map_live") return liveGround(footprint);
      const layer = add(svg, "g", { "pointer-events": "none" });
      const season = seasons[view.season] || seasons.summer;
      const mode = preference !== "auto" ? preference
        : /airship|sky/.test(carrier) ? "sky" : /^(ship|yacht|boat|sea_ship|ocean)/.test(carrier) ? "sea"
        : /landship|land_|rover|rhodes|train/.test(carrier) ? "plains" : /station|carrier|mothership|space/.test(carrier) ? "space"
        : view.season === "winter" ? "snow" : "garden";
      const rail = preference === "auto" && /train/.test(carrier);
      const colors = {
        space: ["#141731", "#293253"], sea: ["#3a82a1", "#75b6c4"], sky: ["#7ab0d7", "#daedf4"],
        plains: ["#b58e69", "#ddbd92"], snow: ["#eff5f7", "#b9ced9"], minimal: ["var(--fe-floor-bg)", "var(--fe-floor-bg)"]
      }[mode] || season;
      const pad = 100000;
      const gradient = add(defs, "linearGradient", { id: prefix + "sky", gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: -h * .5, y2: h * 1.5 });
      add(gradient, "stop", { offset: 0, "stop-color": colors[0] });
      add(gradient, "stop", { offset: 1, "stop-color": colors[1] });
      rect(layer, -pad, -pad, w + 2 * pad, h + 2 * pad, `url(#${prefix}sky)`);
      const texture = add(defs, "pattern", { id: prefix + "outdoor", width: 620, height: 430, patternUnits: "userSpaceOnUse" });
      const glow = add(defs, "radialGradient", { id: prefix + "haze" });
      add(glow, "stop", { offset: 0, "stop-color": mode === "space" ? "#bc8bfa" : "#fff", "stop-opacity": .64 });
      add(glow, "stop", { offset: 1, "stop-color": mode === "space" ? "#bc8bfa" : "#fff", "stop-opacity": 0 });
      const ellipse = (cx, cy, rx, ry, fill, opacity = 1) => add(texture, "ellipse", { cx, cy, rx, ry, fill, opacity });
      for (let i = 0; i < 48 && mode !== "minimal"; i++) {
        const x = (37 + i * 149) % 620, y = (67 + i * 83) % 430;
        if (i < 6 && (mode === "sky" || mode === "space")) {
          ellipse(x, y, 66 + i * 8, 19 + i * 3, `url(#${prefix}haze)`, .65);
          if (mode === "sky") ellipse(x + 29, y - 13, 38, 25, `url(#${prefix}haze)`);
        }
        if (mode === "space") dot(texture, x, y, .7 + i % 4 * .35, i % 4 ? "#d8e8ff" : season[2]);
        if (mode === "sea") line(texture, `M${x} ${y}q12-7 24 0t24 0`, "#e3f8ff", { opacity: .36 });
        if (mode === "plains") line(texture, `M${x} ${y}q22-11 40 2t52 0`, i % 2 ? "#825e46" : season[2], { opacity: .28 });
        if (mode === "snow") {
          ellipse(x, y + 8, 12, 5, "#708fa2", .24);
          line(texture, `M${x} ${y-15}l-8 14h4l-7 9h22l-7-9h4Z`, "#335f61", { fill: "#528375" });
          line(texture, `M${x-5} ${y-5}l5-9 5 9Z`, "#e9f5f8", { fill: "#e9f5f8" });
        }
        if (mode === "garden") {
          ellipse(x + 3, y + 4, 12, 9, "#354b30", .24);
          dot(texture, x, y, 8 + i % 4, season[1]);
          dot(texture, x - 3, y - 3, 5 + i % 3, season[2]);
        }
      }
      if (mode !== "minimal") rect(layer, -pad, -pad, w + 2 * pad, h + 2 * pad, `url(#${prefix}outdoor)`);
      if (mode === "sea" || mode === "plains") {
        for (const side of [-1, 1]) {
          line(layer, `M${w*.16} ${h*.5+side*cell}Q0 ${h*.5+side*cell*1.3} ${-w} ${h*.5+side*cell*3}`, mode === "sea" ? "#eeffff" : "#795a44", { opacity: .35, "stroke-width": 5 });
        }
      }
      if (rail) {
        rect(layer, -cell, -cell * 1.6, w + cell * 2, cell, "#707780");
        for (const y of [-cell * 2, h + cell]) {
          for (let x = -cell; x < w + cell; x += 12) rect(layer, x, y, 5, cell * 0.65, "#5f5652");
          line(layer, `M${-cell} ${y + 3}h${w + cell * 2}m${-w - cell * 2} ${cell * 0.45}h${w + cell * 2}`, "#aab9c1", { "stroke-width": 3 });
        }
      } else if (mode === "garden") {
        const middleOpen = outline && !outline.has(`${Math.floor(w / cell / 2)},${Math.floor(h / cell / 2)}`);
        const x = w * 0.5, y = carrier === "courtyard" && middleOpen ? h * 0.5 : h + cell * 0.75;
        add(layer, "ellipse", { cx: x, cy: y, rx: cell * 0.75, ry: cell * 0.48, fill: view.season === "winter" ? "#b4d6e5" : "#559ea6", stroke: "#ded2a9", "stroke-width": 3 });
        line(layer, `M${x-16} ${y}l8-16 9 8 4-5 12 13Z`, "#665e57", { fill: "#aba392" });
      }
      const [r, g, b] = view.light?.color || [24, 34, 66];
      if (mode !== "garden" && mode !== "minimal") rect(layer, -pad, -pad, w + 2 * pad, h + 2 * pad, season[2], { opacity: .08 });
      rect(layer, -pad, -pad, w + 2 * pad, h + 2 * pad, `rgb(${r},${g},${b})`, { opacity: Math.min(0.7, Math.max(night * 0.58, view.light?.opacity || 0)) });
    }

    function finishRoom(parent, cells, cell, withLight = true, opening = null) {
      const layer = add(parent, "g", { "pointer-events": "none" });
      const occupied = new Set(cells.map(([x, y]) => `${x},${y}`));
      const openings = opening?.openings || (opening ? Array.from({ length: Math.max(1, Math.min(8, Number(opening.span ?? (["top", "bottom"].includes(opening.side) ? opening.w : opening.h)) || 1)) }, (_, i) => ({ x: Number(opening.x) + (["top", "bottom"].includes(opening.side) ? i : 0), y: Number(opening.y) + (["left", "right"].includes(opening.side) ? i : 0), side: opening.side })) : []);
      const edges = [[0,-1,"top"],[1,0,"right"],[0,1,"bottom"],[-1,0,"left"]];
      const shadows = add(layer, "g", {});
      let bevel = "";
      for (const [x, y] of cells) {
        const left = x * cell, top = y * cell;
        for (const [dx, dy, side] of edges) {
          if (occupied.has(`${x + dx},${y + dy}`) || openings.some(p => p.side === side && p.x === x && p.y === y)) continue;
          const horizontal = !dx;
          const wx = left + (dx > 0 ? cell - 3 : 0), wy = top + (dy > 0 ? cell - 3 : 0);
          bevel += horizontal ? `M${left} ${wy + 1.5}h${cell}` : `M${wx + 1.5} ${top}v${cell}`;
          if (dy !== -1 || (x + y) % 3 !== 0) continue;
          rect(layer, left + cell * 0.2, top + 1, cell * 0.6, 4, id === "deck" ? "#5cf5ed" : "#bce4ee", { stroke: look.wall });
          line(layer, `M${left + cell * .2} ${top + 2}h${cell * .6}m0 2h${-cell * .6}m4 0 2-2m2 2 2-2`, "#fff", { "stroke-width": .85 });
          if (withLight && night < 0.75) {
            const shift = Math.max(-0.12, Math.min(0.12, ((view.hour || 12) - 12) * 0.025));
            add(layer, "polygon", { points: `${left + cell * .2},${top + 5} ${left + cell * .8},${top + 5} ${left + cell * (.88 + shift)},${top + cell} ${left + cell * (.15 + shift)},${top + cell}`, fill: "#fff0b5", opacity: (1 - night) * (id === "cottage" ? .45 : .26) });
          }
        }
      }
      if (bevel) {
        for (const [width, opacity, color] of [[10, .055, "#192639"], [6, .10, "#192639"], [2.6, .72, look.trim]]) {
          line(shadows, bevel, color, { "stroke-width": width, opacity });
        }
      }
    }

    function decorateFurniture(parent, kind, x, y, w, h) {
      if (id === "bricks") {
        for (let at = x + 6; at < x + w - 3; at += 9) dot(parent, at, y + 6, 2.5, "#fff", { opacity: 0.5, stroke: look.wall });
      } else if (id === "cottage" && /rug|carpet|bed/.test(kind)) {
        for (let at = y + 6; at < y + h - 4; at += 5) line(parent, `M${x + 2} ${at}q${w * .2} -3 ${w * .44} 0t${w * .48} 0`, look.wall, { opacity: 0.34, "stroke-dasharray": /rug|carpet/.test(kind) ? "3 2" : "none" });
      } else if (id === "deck") {
        line(parent, `M${x+2} ${y+h-6}v4h7m${w-13} 0h4v-4`, look.trim, { opacity: 0.8 });
      } else if (id === "pixel") {
        rect(parent, Math.round(x) + 3, Math.round(y) + 3, Math.max(2, Math.round(w) - 6), 2, "#fff", { opacity: 0.45 });
      }
      if (night > 0.04 && /lamp|fireplace|desk|console/.test(kind)) {
        const ref = `${prefix}glow-${defs.childElementCount}`;
        const light = add(defs, "radialGradient", { id: ref });
        add(light, "stop", { offset: 0, "stop-color": id === "deck" ? "#76fbff" : "#ffca69", "stop-opacity": night * 0.82 });
        add(light, "stop", { offset: 1, "stop-color": "#ffca69", "stop-opacity": 0 });
        dot(parent, 0, 0, Math.min(24, Math.max(w, h) * 0.54), `url(#${ref})`);
      }
    }

    function material(value, pattern, color, edge) {
      const name = normalizeMaterial(value);
      if (name === "auto") return surface(pattern, color, edge);
      if (patterns.has(name)) return patterns.get(name);
      const ref = prefix + patterns.size;
      const [, base, detail, path] = materials[name];
      const width = name === "wood_warm" ? 48 : 24;
      const tile = add(defs, "pattern", { id: ref, width, height: 24, patternUnits: "userSpaceOnUse" });
      rect(tile, 0, 0, width, 24, base);
      if (name === "courtyard") line(tile, "M2 3l1-2M3 13l1-2M21 7l1-2M22 19l1-2M2 23l1-2", "#829678", { opacity: .35, fill: "none" });
      line(tile, path, detail, { opacity: .39, fill: name === "courtyard" ? detail : "none",
        "stroke-dasharray": name.startsWith("carpet_") ? "1 2" : "none" });
      const fill = `url(#${ref})`;
      patterns.set(name, fill);
      return fill;
    }

    return { id, look, metals, surface, material, outdoor, finishRoom, decorateFurniture };
  }

  window.LivingWorldIndoorStyles = {
    create,
    materials,
    normalizeMaterial,
    getChoice: () => Object.hasOwn(looks, choice) ? choice : "auto",
    setChoice(value) {
      if (value !== "auto" && !Object.hasOwn(looks, value)) return;
      choice = value;
      try { window.localStorage.setItem(preference, value); } catch (_) {}
    }
  };
})();