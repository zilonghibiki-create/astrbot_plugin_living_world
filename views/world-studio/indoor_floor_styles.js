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
  let choice = "auto";
  let serial = 0;
  try { choice = localStorage.getItem(preference) || "auto"; } catch (_) {}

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
          line(tile, "M0 0H16M0 8H16M4 0V8M12 8V16M6 3h4m-7 9h5", edge || look.wall, { opacity: 0.35 });
        } else if (id === "deck") {
          line(tile, "M0 0H32V32H0ZM8 2v6H2m28 16v6h-6M14 16h4m-2-2v4", edge || look.trim, { opacity: 0.31 });
        } else if (isStone || !isWood) {
          rect(tile, 1, 1, 22, 22, "#fff", { opacity: 0.14 });
          line(tile, "M0 0H24V24H0ZM2 20l8-8 5 1 8-10", edge || look.wall, { opacity: 0.18 });
        } else {
          line(tile, "M0 0H24M0 8H24M0 16H24M8 0V8m8 0v8M5 16v8", edge || look.wall, { opacity: 0.29 });
          line(tile, "M1 4q6-3 12 0t10 0M1 13q4-3 10 0t12 0M7 20q9-3 16 0", look.wall, { opacity: id === "cottage" ? 0.29 : 0.13 });
        }
      }
      const fill = `url(#${ref})`;
      patterns.set(cacheId, fill);
      return fill;
    }

    function outdoor(w, h, cell, outline, preference = "auto") {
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
      const edges = [[0,-1,"top"],[1,0,"right"],[0,1,"bottom"],[-1,0,"left"]];
      for (const [x, y] of cells) {
        const left = x * cell, top = y * cell;
        for (const [dx, dy, side] of edges) {
          if (occupied.has(`${x + dx},${y + dy}`) || (opening?.side === side && opening.x === x && opening.y === y)) continue;
          const horizontal = !dx;
          const wx = left + (dx > 0 ? cell - 3 : 0), wy = top + (dy > 0 ? cell - 3 : 0);
          rect(layer, wx, wy, horizontal ? cell : 3, horizontal ? 3 : cell, look.trim, { opacity: 0.8 });
          if (dy !== -1 || (x + y) % 3 !== 0) continue;
          rect(layer, left + cell * 0.2, top + 1, cell * 0.6, 4, id === "deck" ? "#5cf5ed" : "#bce4ee", { stroke: look.wall });
          if (withLight && night < 0.75) {
            const shift = Math.max(-0.12, Math.min(0.12, ((view.hour || 12) - 12) * 0.025));
            add(layer, "polygon", { points: `${left + cell * .2},${top + 5} ${left + cell * .8},${top + 5} ${left + cell * (.88 + shift)},${top + cell} ${left + cell * (.15 + shift)},${top + cell}`, fill: "#fff0b5", opacity: (1 - night) * (id === "cottage" ? .45 : .26) });
          }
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

    return { id, look, surface, outdoor, finishRoom, decorateFurniture };
  }

  window.LivingWorldIndoorStyles = {
    create,
    getChoice: () => Object.hasOwn(looks, choice) ? choice : "auto",
    setChoice(value) {
      if (value !== "auto" && !Object.hasOwn(looks, value)) return;
      choice = value;
      try { localStorage.setItem(preference, value); } catch (_) {}
    }
  };
})();