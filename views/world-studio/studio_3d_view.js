(function () {
  "use strict";

  const entry = document.currentScript;
  const entryUrl = entry?.dataset?.localSrc ? new URL(entry.dataset.localSrc, document.baseURI) : entry?.src;
  const tau = Math.PI * 2;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const globeSpan = [264 / 360, 108 / 180];
  const globeCoast = .145;
  let active, pending, libraries, relief = false;
  const imageCache = new Map();
  const modelCache = new Map();
  let modelCatalog, modelLoader, modelHintShown, showLandmarks = true;
  let showPlaces = true;

  function getBackdropState(data) {
    const cfg = data?.backdrop;
    const url = String(cfg?.url || "").trim();
    if (!url) return null;
    const mode = window.LivingWorldStudioMapEngine.normalizeBackdropMode(cfg.mode);
    const reliefGain = clamp(Number(cfg?.reliefGain ?? 1.0), 0, 2.5);
    const record = cfg.record;
    return record?.status === "ready" ? { ...record, mode, reliefGain } : null;
  }

  function artCanvas(width, height = width) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  // 使用与 SVG 相同的地图坐标绘制，交给各地表的 UV 映射。
  function paintRegions(brush, territory, galaxy = false, island = false) {
    if (!territory) return;
    const tinted = territory.mode === "tinted";
    brush.save();
    brush.lineJoin = brush.lineCap = "round";
    if (tinted) for (const region of territory.regions) {
      if (!region.fill) continue;
      const area = new Path2D(galaxy ? region.outline || region.fill : region.fill);
      brush.globalAlpha = galaxy ? .44 : .24;
      brush.fillStyle = region.color;
      brush.fill(area);
      if (galaxy && region.anchor) {
        const { x, y } = region.anchor;
        const glow = brush.createRadialGradient(x, y, 0, x, y, 220);
        glow.addColorStop(0, "#e4efff");
        glow.addColorStop(1, "transparent");
        brush.fillStyle = glow;
        brush.fill(area);
      }
    }
    brush.setLineDash(tinted ? [] : [10, 6]);
    brush.lineWidth = galaxy ? 4.5 : 3.8;
    for (const region of territory.regions) {
      if (!region.outline) continue;
      const edge = new Path2D(region.outline);
      brush.strokeStyle = "#172337";
      brush.globalAlpha = .56;
      brush.stroke(edge);
      brush.lineWidth -= 1.5;
      brush.strokeStyle = region.color;
      brush.globalAlpha = .93;
      brush.stroke(edge);
      brush.lineWidth += 1.5;
    }
    brush.setLineDash([]);
    brush.font = `bold ${island ? 30 : 38}px Georgia, "Songti SC", SimSun, serif`;
    brush.textAlign = "center";
    brush.textBaseline = "middle";
    brush.lineWidth = 4;
    for (const { anchor, name, color, labelScale = 1 } of territory.regions) {
      if (!anchor || !name) continue;
      brush.font = `bold ${(island ? 30 : 38) * labelScale * (window.getWorldLabelScale?.("nation") || 1)}px Georgia, "Songti SC", SimSun, serif`;
      brush.strokeStyle = "#182333";
      brush.globalAlpha = island ? .64 : .86;
      brush.strokeText(name, anchor.x, anchor.y);
      brush.fillStyle = galaxy ? "#e5eeff" : color;
      brush.fillText(name, anchor.x, anchor.y);
    }
    brush.restore();
  }

  function softMap(view, style) {
    if (view.art.has(style)) return view.art.get(style);
    let canvas = imageCache.get(style);
    if (!canvas) {
      canvas = style === "shell" ? artCanvas(512, 256) : artCanvas(128);
      const ctx = canvas.getContext("2d");
      if (style === "shell") {
        const { width, height } = canvas;
        const pixels = ctx.createImageData(width, height);
        let state = 126781;
        const noise = Float32Array.from({ length: 32 ** 3 }, () => {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          return state / 4294967296;
        });
        const curve = t => t * t * (3 - 2 * t);
        const field = (x, y, z) => {
          const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z);
          const u = curve(x - a), v = curve(y - b), w = curve(z - c);
          const cell = (i, j, k) => noise[(i & 31) + (j & 31) * 32 + (k & 31) * 1024];
          const row = (j, k) => cell(a, j, k) * (1 - u) + cell(a + 1, j, k) * u;
          return (row(b, c) * (1 - v) + row(b + 1, c) * v) * (1 - w)
            + (row(b, c + 1) * (1 - v) + row(b + 1, c + 1) * v) * w;
        };
        const longitude = Array.from({ length: width }, (_, x) => [(x + .5) / width * tau, x * 4]);
        for (let y = 0; y < height; y++) {
          const lat = y / (height - 1) * Math.PI, span = Math.sin(lat) * 6.5;
          for (const [angle, x] of longitude) {
            const a = span * Math.cos(angle), b = Math.cos(lat) * 12.5, c = span * Math.sin(angle);
            const curl = field(a * .55, b * .55, c * .55) * 1.65;
            const density = field(a + curl, b - curl, c) * .63
              + field(a * 2.3, b * 2.3, c * 2.3) * .26 + field(a * 4.7, b * 4.7, c * 4.7) * .11;
            const offset = y * width * 4 + x;
            pixels.data[offset] = pixels.data[offset + 1] = pixels.data[offset + 2] = 255;
            pixels.data[offset + 3] = 255 * curve(clamp((density - .46) / .31, 0, 1));
          }
        }
        ctx.putImageData(pixels, 0, 0);
      } else if (style === "cloud") {
        for (let i = 0; i < 22; i++) {
          const angle = i * 2.399963;
          const spread = Math.sqrt(i / 22);
          const x = 64 + Math.cos(angle) * spread * 39;
          const y = 62 + Math.sin(angle) * spread * 24;
          const radius = 19 + 10 * (1 - spread);
          const shade = (y - 38) / 48;
          const fog = ctx.createRadialGradient(x, y, 0, x, y, radius);
          fog.addColorStop(0, `rgba(${Math.round(255 - shade * 65)},${Math.round(251 - shade * 52)},${Math.round(234 - shade * 4)},.78)`);
          fog.addColorStop(0.52, "rgba(222,229,252,.38)");
          fog.addColorStop(1, "rgba(210,221,248,0)");
          ctx.fillStyle = fog;
          ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
        }
      } else {
        const pixels = ctx.createImageData(128, 128);
        for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
          const dx = (x - 63.5) / 63.5, dy = (y - 63.5) / 63.5;
          const r = Math.hypot(dx, dy);
          const envelope = Math.max(0, 1 - r);
          const opacity = style === "cross" ? envelope ** 1.8 * (Math.exp(-Math.abs(dx) * 55) + Math.exp(-Math.abs(dy) * 70))
            : envelope ** (style === "mist" ? 2 : 3.5);
          const offset = (y * 128 + x) * 4;
          pixels.data.set([255, 255, 255, Math.round(255 * Math.min(1, opacity))], offset);
        }
        ctx.putImageData(pixels, 0, 0);
      }
      imageCache.set(style, canvas);
    }
    const texture = new view.T.CanvasTexture(canvas);
    texture.encoding = view.T.sRGBEncoding;
    if (style === "shell") texture.wrapS = view.T.RepeatWrapping;
    view.art.set(style, texture);
    return texture;
  }

  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const local = new URL(path, entryUrl);
      const script = document.createElement("script");
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error("本地 3D 组件加载失败"));
      };
      script.src = local;
      document.head.append(script);
    });
  }

  function clearScene(view) {
    const geometries = new Set(), materials = new Set(), textures = new Set(view.art?.values());
    view.stuff?.traverse(object => {
      if (object.isInstancedMesh) object.dispose();
      if (object.geometry) geometries.add(object.geometry);
      for (const material of [].concat(object.material || [])) {
        if (!material || materials.has(material)) continue;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) textures.add(value);
        }
        for (const uniform of Object.values(material.uniforms || {})) {
          for (const value of [].concat(uniform.value)) {
            if (value?.isTexture) textures.add(value);
          }
        }
      }
    });
    // 缓存模型保留 CPU 数据，重新入场时由渲染器上传其几何与纹理。
    geometries.forEach(item => item.dispose());
    materials.forEach(item => item.dispose());
    textures.forEach(item => item.dispose());
    view.scene.remove(view.stuff);
    view.stuff = new view.T.Group();
    view.scene.add(view.stuff);
    view.picks = [];
    view.landmarks = [];
    for (const { label } of view.places || []) view.observer.unobserve(label);
    view.places = [];
    view.placeOrder = [];
    view.placeTargets = [];
    view.overPlace = null;
    view.names.replaceChildren();
    view.hoverLabel.hidden = true;
    view.effects = [];
    view.windows = [];
    view.art = new Map();
    view.glowPaint = new Map();
    view.findIsland = null;
    view.spin = null;
    view.islandStone = null;
    view.tickAt = null;
    view.lightAt = null;
  }

  function stop() {
    pending = null;
    if (!active) return;
    const view = active;
    active = null;
    cancelAnimationFrame(view.frame);
    view.observer?.disconnect();
    view.listeners.abort();
    view.controls?.dispose();
    clearScene(view);
    view.sun.shadow.map?.dispose();
    view.renderer.dispose();
    view.renderer.forceContextLoss();
    view.host.remove();
  }

  function fallback(message) {
    stop();
    window.LivingWorldStudioMapEngine?.setQuality("hd");
    window.showToast?.(message, "info");
  }

  function createView(svg) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: true });
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(43, 1, 0.1, 220);
    const sun = new T.DirectionalLight(0xffe6ba, 1.15);
    const fill = new T.HemisphereLight(0xc9e7ff, 0x555074, 0.55);
    scene.add(sun, fill);
    const host = document.createElement("div");
    const overlay = document.createElement("div");
    const tools = document.createElement("div");
    const names = document.createElement("div");
    const hoverLabel = document.createElement("span");
    host.className = "studio-spatial";
    overlay.className = "studio-spatial-overlay";
    tools.className = "studio-spatial-tools";
    names.className = "studio-spatial-overlay";
    hoverLabel.className = "studio-spatial-name studio-spatial-hover";
    hoverLabel.hidden = true;
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .92;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.append(canvas, names, overlay, hoverLabel, tools);
    svg.after(host);
    const view = active = { T, svg, renderer, scene, camera, sun, fill, host, overlay, tools, names, hoverLabel };
    view.listeners = new AbortController();
    const { signal } = view.listeners;
    const controls = view.controls = new T.OrbitControls(camera, canvas);
    controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: -1 };
    canvas.addEventListener("contextmenu", event => event.preventDefault(), { signal });
    canvas.addEventListener("pointerdown", event => {
      if (event.pointerType !== "mouse") return;
      if (event.button === 2) { event.stopImmediatePropagation(); return; }
      const modified = event.shiftKey || event.ctrlKey || event.metaKey;
      // OrbitControls 会反转带修饰键的映射，中键始终保留平移。
      controls.mouseButtons.LEFT = view.panMode && !modified ? T.MOUSE.PAN : T.MOUSE.ROTATE;
      controls.mouseButtons.MIDDLE = modified ? T.MOUSE.ROTATE : T.MOUSE.PAN;
    }, { capture: true, signal });
    controls.enableDamping = true;
    controls.minDistance = 1.7;
    controls.maxDistance = 75;
    view.ray = new T.Raycaster();
    let press;
    let lastWidth = 0, lastHeight = 0, lastRatio = 0;
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = host;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      if (!width || !height || (width === lastWidth && height === lastHeight && ratio === lastRatio)) return;
      lastWidth = width;
      lastHeight = height;
      if (ratio !== lastRatio) renderer.setPixelRatio(ratio);
      lastRatio = ratio;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const pick = (event, targets = view.picks) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      resize();
      view.ray.setFromCamera(new T.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
        1 - (event.clientY - rect.top) / rect.height * 2), camera);
      return view.ray.intersectObjects(targets, false).find(({ object }) => {
        const foot = object.userData.placeMark?.foot;
        return !view.globe || !foot || foot.dot(camera.position) > foot.lengthSq();
      })?.object;
    };
    let worldPress;
    canvas.addEventListener("pointerdown", event => {
      worldPress = event.button === 0 ? [event.clientX, event.clientY] : null;
    }, { signal });
    canvas.addEventListener("click", event => {
      if (view.data?.scope !== "world" || !worldPress
          || Math.hypot(event.clientX - worldPress[0], event.clientY - worldPress[1]) > 5) return;
      if (!pick(event, view.placeTargets)) view.data.nodes[0]?.clearTrack();
    }, { signal });
    canvas.addEventListener("pointermove", event => {
      if (view.data.scope === "world") {
        view.overPlace = showPlaces && !event.buttons ? pick(event, view.placeTargets)?.userData.placeMark : null;
        return;
      }
      if (view.data.scope !== "city" || event.buttons) { hoverLabel.hidden = true; return; }
      const name = pick(event)?.userData.placeName;
      hoverLabel.hidden = !name;
      if (!name) return;
      const rect = host.getBoundingClientRect();
      hoverLabel.textContent = name;
      hoverLabel.style.left = `${event.clientX - rect.left}px`;
      hoverLabel.style.top = `${event.clientY - rect.top - 10}px`;
    }, { signal });
    canvas.addEventListener("pointerleave", event => {
      hoverLabel.hidden = true;
      if (!view.overPlace?.label.contains(event.relatedTarget)) view.overPlace = null;
    }, { signal });
    canvas.addEventListener("pointerdown", event => {
      view.overPlace = null;
      press = event.isPrimary && event.button === 0 ? [event.clientX, event.clientY] : null;
    }, { signal });
    canvas.addEventListener("pointercancel", () => { press = null; }, { signal });
    canvas.addEventListener("pointerup", event => {
      const start = press;
      press = null;
      if (!start || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 5) return;
      view.data.close();
      const hit = pick(event);
      hit?.userData.open?.(view.data);
    }, { signal });
    view.lost = event => {
      event.preventDefault();
      if (active === view) fallback("3D 图形上下文已断开，已切回高清地图。");
    };
    canvas.addEventListener("webglcontextlost", view.lost, { signal });
    view.observer = new ResizeObserver(entries => {
      for (const { target } of entries) {
        if (target === host) continue;
        const size = view.sizes.get(target);
        if (size) {
          size.w = target.offsetWidth;
          size.h = target.offsetHeight;
        }
      }
      if (entries.some(({ target }) => target === host)) resize();
    });
    view.sizes = new WeakMap();
    view.toolSize = { w: 0, h: 0 };
    view.sizes.set(tools, view.toolSize);
    view.observer.observe(tools);
    view.observer.observe(host);
    resize();
    view.visibility = () => {
      cancelAnimationFrame(view.frame);
      if (!document.hidden && active === view) view.frame = requestAnimationFrame(time => animate(view, time));
    };
    document.addEventListener("visibilitychange", view.visibility, { signal });
    return view;
  }

  function mesh(view, geometry, material, position, open) {
    const object = new view.T.Mesh(geometry, material);
    object.position.copy(position);
    view.stuff.add(object);
    if (open) { object.userData.open = open; view.picks.push(object); }
    return object;
  }

  function luminousLine(view, points, color, opacities, additive = true) {
    const { T } = view;
    const geometry = new T.BufferGeometry().setFromPoints(points);
    geometry.setAttribute("strength", new T.Float32BufferAttribute(opacities, 1));
    const object = new T.Line(geometry, new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(color) }, offsets: { value: new T.Vector2() } },
      transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
      vertexShader: `attribute float strength; attribute float travel; uniform vec2 offsets; varying float opacity;
        void main(){ opacity=strength; vec3 p=position; p.y+=mix(offsets.x,offsets.y,travel);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform vec3 tint; varying float opacity;
        void main(){ gl_FragColor=vec4(tint,opacity);
        #include <encodings_fragment>
        }`
    }));
    geometry.setAttribute("travel", new T.Float32BufferAttribute(points.map((point, i) => i / (points.length - 1)), 1));
    view.stuff.add(object);
    return object;
  }

  function glowSprite(view, style, color, opacity, position, width, height = width, additive = true) {
    const { T } = view;
    const label = `${style}/${color}/${opacity}/${additive}`;
    if (!view.glowPaint.has(label)) view.glowPaint.set(label, new T.SpriteMaterial({
      map: softMap(view, style), color, opacity, transparent: true, depthWrite: false,
      blending: additive ? T.AdditiveBlending : T.NormalBlending
    }));
    const sprite = new T.Sprite(view.glowPaint.get(label));
    sprite.position.copy(position);
    sprite.scale.set(width, height, 1);
    view.stuff.add(sprite);
    return sprite;
  }

  function starField(view, count = 2800) {
    const { T } = view;
    const palette = [0xfff9ef, 0xc3d9ff, 0xffdfae].map(tint => new T.Color(tint));
    for (let layer = 0; layer < 3; layer++) {
      const points = [], colors = [];
      const total = layer === 0 ? Math.floor(count * 0.79) : layer === 1 ? Math.floor(count * 0.17) : count - Math.floor(count * 0.79) - Math.floor(count * 0.17);
      for (let i = 0; i < total; i++) {
        const angle = i * 2.39996323 + layer * 1.7;
        const y = 2 * (i + 0.5) / total - 1;
        const radial = 98 * Math.sqrt(1 - y * y);
        points.push(radial * Math.cos(angle), y * 98, radial * Math.sin(angle));
        const tint = palette[(i * 7 + Math.floor(i / 11)) % 3];
        const brightness = 0.39 + 0.61 * ((i * 0.618034) % 1);
        colors.push(tint.r * brightness, tint.g * brightness, tint.b * brightness);
      }
      addPoints(view, points, colors, [0.27, 0.47, 0.8][layer], [0.55, 0.72, 0.88][layer]);
    }
  }

  function addPoints(view, points, colors, size, opacity) {
    const { T } = view;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    if (colors) geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const cloud = new T.Points(geometry, new T.PointsMaterial({ size, vertexColors: !!colors,
      map: softMap(view, "spot"), transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending }));
    view.stuff.add(cloud);
    return cloud;
  }

  function sampleGrid(grid, values, u, v) {
    const { columns, rows } = grid;
    const x = clamp(u, 0, 1) * (columns - 1), y = clamp(v, 0, 1) * (rows - 1);
    const col = Math.min(columns - 2, Math.floor(x)), row = Math.min(rows - 2, Math.floor(y));
    const at = row * columns + col, dx = x - col, dy = y - row;
    return (values[at] * (1 - dx) + values[at + 1] * dx) * (1 - dy)
      + (values[at + columns] * (1 - dx) + values[at + columns + 1] * dx) * dy;
  }

  function smoothstep(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function fractalField(x, y, z, scale) {
    const hash = (a, b, c) => {
      let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1442695041);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
    };
    let sum = 0, weight = .52;
    for (let octave = 0; octave < 5; octave++, scale *= 2.03, weight *= .49) {
      const px = x * scale + 17.4, py = y * scale + 9.6, pz = z * scale + 23.1;
      const a = Math.floor(px), b = Math.floor(py), c = Math.floor(pz);
      const u = smoothstep(px - a), v = smoothstep(py - b), w = smoothstep(pz - c);
      const plane = k => (hash(a, b, k) * (1 - u) + hash(a + 1, b, k) * u) * (1 - v)
        + (hash(a, b + 1, k) * (1 - u) + hash(a + 1, b + 1, k) * u) * v;
      sum += weight * (plane(c) * (1 - w) + plane(c + 1) * w);
    }
    return sum;
  }

  function backdropFeather(u, v, land) {
    const edgeDistance = Math.min(u, 1 - u, v, 1 - v);
    if (edgeDistance <= 0) return 0;
    if (edgeDistance >= globeCoast * 1.4) return 1;
    const waves = fractalField(u, v, .72, 13);
    return smoothstep(edgeDistance / (globeCoast * (.68 + waves * .7) * (1 - .67 * land)));
  }

  function sampleWrappedBackdrop(field, values, u, v) {
    const sample = sampleGrid(field, values, u, v);
    const seam = (1 - smoothstep(Math.min(u, 1 - u) / .024)) * .5;
    return seam ? sample * (1 - seam) + sampleGrid(field, values, 1 - u, v) * seam : sample;
  }

  function globeTerrain(data, customBackdrop = null) {
    const source = data.surface.terrain;
    const options = source?.options || {};
    const seaLevel = customBackdrop ? .02 : (options.terrain_sea_level ?? source?.seaLevel ?? .48);
    const reliefGain = options.terrain_relief ?? .72;
    const landmass = options.terrain_landmass ?? .62;
    const moisture = options.terrain_moisture ?? .58;
    const columns = 385, rows = 193;
    const planetElevation = new Float32Array(columns * rows);
    const humidity = new Float32Array(planetElevation.length), snow = new Float32Array(planetElevation.length);
    const ice = new Float32Array(planetElevation.length), floes = new Float32Array(planetElevation.length);
    const iceShade = new Float32Array(planetElevation.length);
    const seabed = new Float32Array(planetElevation.length);
    const islands = new Float32Array(planetElevation.length);
    const polarRange = clamp(Number(window.pack?.pack_meta?.polar_ice_range ?? .4), 0, 1);
    const waterMask = customBackdrop?.field ? new Float32Array(planetElevation.length) : null;
    const bf = customBackdrop?.field || null;
    const bfPlanet = customBackdrop?.mode === "full_planet";
    const bfGain = customBackdrop?.reliefGain ?? 1.0;
    let stamp = 0;
    for (const letter of String(source?.seed || "")) stamp = Math.imul(stamp, 31) + letter.codePointAt(0) | 0;
    const phase = (stamp >>> 0) / 4294967296 * tau;
    const smooth = value => {
      const t = clamp(value, 0, 1);
      return t * t * (3 - 2 * t);
    };
    const field = (x, y, z, scale) => (
      Math.sin(scale * (x + y * .41 - z * .82) + phase) * Math.cos(scale * (z + y * .73) - phase)
      + .48 * Math.cos(scale * (z * 1.91 - x * 1.44 + y * .9)) * Math.sin(scale * (y * 2.13 + x) + phase)
    ) / 1.48;
    const longitudes = Array.from({ length: columns }, (_, col) => {
      const angle = (col % (columns - 1)) / (columns - 1) * tau;
      return [-Math.cos(angle), Math.sin(angle)];
    });
    for (let row = 0; row < rows; row++) {
      const v = row / (rows - 1), lat = Math.PI * (.5 - v);
      const degrees = Math.abs(lat) * 180 / Math.PI;
      const ny = Math.sin(lat), span = row === 0 || row === rows - 1 ? 0 : Math.cos(lat);
      const mapV = bfPlanet ? v : .5 + (v - .5) / globeSpan[1];
      const fadeV = bfPlanet ? 1 : smooth(Math.min(mapV, 1 - mapV) / globeCoast);
      for (let col = 0; col < columns; col++) {
        const u = col / (columns - 1);
        const [cx, cz] = longitudes[col];
        const nx = cx * span, nz = cz * span;
        const broad = field(nx, ny, nz, 5.2), detail = field(nx, ny, nz, 16);
        const at = row * columns + col;
        const polarEdge = 90 - polarRange * 40;
        if (polarRange > 0 && degrees > polarEdge - 13) {
          const fractal = fractalField(nx, ny, nz, 11);
          const texture = fractalField(nz + 1.2, nx, ny, 68);
          const edge = degrees - polarEdge + (fractal - .49) * 18;
          const melt = smoothstep((edge + 1) / 11);
          ice[at] = melt * (.81 + texture * .19);
          floes[at] = smoothstep((edge + 10) / 12) * (1 - melt) * smoothstep((texture - .36) / .29);
          iceShade[at] = .68 * texture + .32 * fractal;
        }
        if (bf) {
          const mapU = bfPlanet ? u : .5 + (u - .5) * 1 / globeSpan[0];
          const read = bfPlanet ? sampleWrappedBackdrop : sampleGrid;
          const land = read(bf, bf.landMask, mapU, mapV);
          const w = bfPlanet ? 1 : backdropFeather(mapU, mapV, land);
          const elev = w > 0 ? Math.min(.67, read(bf, bf.values, mapU, mapV) * bfGain) * smoothstep(land * 1.7) : 0;
          const isWater = w > 0 ? 1 - land : 1;
          if (!bfPlanet) {
            seabed[at] = fractalField(nx + .7, ny, nz, 5.7);
            if (customBackdrop.mode === "continent_islands") {
              const farSide = smoothstep(((-nx) - .16) / .38);
              const landform = fractalField(nx, ny + 4.2, nz, 10);
              islands[at] = farSide * smoothstep((landform - .62) / .19) * (1 - w);
            }
          }
          planetElevation[at] = w * elev + islands[at] * .32;
          waterMask[at] = clamp(1 - w + w * isWater - smoothstep(islands[at] * 4), 0, 1);
          continue;
        }
        if (customBackdrop) continue;
        // 两块大陆核分布在背面南北半球，多频场负责细化海岸和山脊。
        const mass = Math.max(-nx * .69 + ny * .62 + nz * .37, -nx * .68 - ny * .61 - nz * .40);
        const ridge = (1 - Math.abs(detail)) ** 4 * smooth((mass + broad * .1 - .83) / .15);
        const backElev = clamp(.48 + (mass - .84) * .63 + broad * .085 + detail * .023
          + reliefGain * ridge * .30 + (landmass - .62) * .24, .04, .98);
        const backWet = clamp(.52 + (moisture - .5) * .70 + .32 * field(nz, nx, ny, 8) - .15 * Math.abs(ny), 0, 1);
        const mapU = .5 + (u - .5) / globeSpan[0];
        const w = source?.values ? fadeV * smooth(Math.min(mapU, 1 - mapU) / globeCoast) : 0;
        planetElevation[at] = w ? w * sampleGrid(source, source.values, mapU, mapV) + (1 - w) * backElev : backElev;
        humidity[at] = w ? w * sampleGrid(source, source.humidity, mapU, mapV) + (1 - w) * backWet : backWet;
        snow[at] = w && source.snow ? w * sampleGrid(source, source.snow, mapU, mapV) : 0;
      }
    }
    return { columns, rows, values: planetElevation, humidity, snow, ice, floes, iceShade, seabed, islands, polarRange,
      waterMask, seaLevel, seed: source?.seed,
      dims: bfPlanet ? { w: data.dims.w, h: data.dims.h } : { w: data.dims.w / globeSpan[0], h: data.dims.h / globeSpan[1] } };
  }

  const blendRgb = (a, b, t) => a.map((channel, i) => channel + (b[i] - channel) * t);

  function paintBackdropOcean(brush, width, height, terrain, field) {
    const image = brush.createImageData(width, height);
    const [deep, mid, shallow, low, hill, snow] = field.palette;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const u = x / (width - 1), v = y / (height - 1);
        const bed = sampleGrid(terrain, terrain.seabed, u, v);
        const island = sampleGrid(terrain, terrain.islands, u, v);
        let color = blendRgb(deep, mid, smoothstep((bed - .18) / .52));
        color = blendRgb(color, shallow, smoothstep((bed - .57) / .32) * .61 + smoothstep(island * 5) * .14);
        if (island > 0) {
          const upland = blendRgb(low, hill, smoothstep((island - .15) / .58));
          const peaks = blendRgb(upland, snow, smoothstep((island - .60) / .32));
          color = blendRgb(color, peaks, smoothstep((island - .035) / .35) * .90);
        }
        const grain = (Math.sin(x * 2.23 + y * 4.13) * Math.cos(y * 1.93 - x * .71)) * field.grain * .47;
        const i = 4 * (y * width + x);
        image.data[i] = color[0] + grain;
        image.data[i + 1] = color[1] + grain;
        image.data[i + 2] = color[2] + grain;
        image.data[i + 3] = 255;
      }
    }
    brush.putImageData(image, 0, 0);
  }

  function paintPolarIce(brush, width, height, terrain, palette) {
    if (!terrain.polarRange) return;
    const band = Math.min(height / 2, Math.ceil(height * (terrain.polarRange * 40 + 15) / 180));
    for (const start of [0, height - band]) {
      let image;
      try {
        image = brush.getImageData(0, start, width, band);
      } catch (error) {
        if (error.name === "SecurityError") return;
        throw error;
      }
      for (let y = 0; y < band; y++) {
        const v = (start + y + .5) / height;
        for (let x = 0; x < width; x++) {
          const u = (x + .5) / width;
          const cap = sampleGrid(terrain, terrain.ice, u, v);
          const drift = sampleGrid(terrain, terrain.floes, u, v);
          const shade = sampleGrid(terrain, terrain.iceShade, u, v);
          const alpha = clamp(cap * .94 + drift * .62, 0, .96);
          if (alpha < .005) continue;
          const i = 4 * (y * width + x), snow = palette[5], shallows = palette[2];
          const strength = clamp(.23 + cap * .74 + shade * .19, 0, 1);
          for (let c = 0; c < 3; c++) {
            const ice = shallows[c] + (snow[c] - shallows[c]) * strength + (shade - .5) * 25;
            image.data[i + c] += (ice - image.data[i + c]) * alpha;
          }
        }
      }
      brush.putImageData(image, 0, start);
    }
  }

  function readAtlasColor(color, fallback) {
    if (typeof color !== "string") return fallback;
    const probe = artCanvas(1).getContext("2d");
    probe.fillStyle = color;
    probe.fillRect(0, 0, 1, 1);
    return Array.from(probe.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }

  function samplePolarPalette(canvas, terrain) {
    const probe = artCanvas(64, 32);
    const brush = probe.getContext("2d");
    brush.drawImage(canvas, 0, 0, probe.width, probe.height);
    const { data } = brush.getImageData(0, 0, probe.width, probe.height);
    const water = [], land = [];
    for (let y = 0; y < probe.height; y++) {
      for (let x = 0; x < probe.width; x++) {
        const u = (x + .5) / probe.width, v = (y + .5) / probe.height;
        const height = sampleGrid(terrain, terrain.values, u, v) - terrain.seaLevel;
        const offset = 4 * (y * probe.width + x);
        const color = Array.from(data.subarray(offset, offset + 3));
        if (height < 0 && height >= -.1) water.push(color);
        else if (height > .12) land.push(color);
      }
    }
    const sum = color => color[0] + color[1] + color[2];
    water.sort((a, b) => sum(a) - sum(b));
    land.sort((a, b) => sum(a) - sum(b));
    return {
      water: water[Math.floor(water.length * .65)] || [129, 169, 174],
      snow: land[Math.floor(land.length * .9)]?.map(value => value * .35 + 255 * .65) || [237, 241, 234]
    };
  }

  function blendAtlasSeam(brush, width, height) {
    const band = Math.max(2, Math.round(width * .024));
    let west, east;
    try {
      west = brush.getImageData(0, 0, band, height);
      east = brush.getImageData(width - band, 0, band, height);
    } catch (error) {
      if (error.name === "SecurityError") return;
      throw error;
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < band; x++) {
        const alpha = (1 - smoothstep(x / (band - 1))) * .5;
        const a = (y * band + x) * 4, b = (y * band + band - 1 - x) * 4;
        for (let c = 0; c < 3; c++) {
          const delta = (east.data[b + c] - west.data[a + c]) * alpha;
          west.data[a + c] += delta;
          east.data[b + c] -= delta;
        }
      }
    }
    brush.putImageData(west, 0, 0);
    brush.putImageData(east, width - band, 0);
  }

  function globeSurface(view, geometry, radius, data, terrain, customBackdrop = null) {
    const { T } = view;
    const source = data.surface.terrain;
    const visual = { ...data.visual, terrainPreview: source?.preview === true };
    const pixel = visual.theme === "monster_pixel", bricks = visual.theme === "toy_bricks";
    const width = visual.terrainPreview ? 512 : visual.quality === "smooth" ? 1024 : 2048;
    const height = width / 2, pitch = pixel ? width / 256 : bricks ? width / 128 : 1;
    const canvas = artCanvas(width, height), brush = canvas.getContext("2d", { alpha: false });
    const hasCustom = Boolean(customBackdrop?.image);
    const isPlanetCustom = Boolean(hasCustom && customBackdrop.mode === "full_planet");
    if (hasCustom) {
      if (isPlanetCustom) {
        brush.drawImage(customBackdrop.image, 0, 0, width, height);
        blendAtlasSeam(brush, width, height);
      } else {
        const field = customBackdrop.field;
        if (field) paintBackdropOcean(brush, width, height, terrain, field);
        const mw = Math.round(width * globeSpan[0]), mh = Math.round(height * globeSpan[1]);
        const mx = Math.round((width - mw) / 2), my = Math.round((height - mh) / 2);
        const featherCanvas = artCanvas(mw, mh);
        const fctx = featherCanvas.getContext("2d");
        fctx.drawImage(customBackdrop.image, 0, 0, mw, mh);
        const mask = artCanvas(384, 256);
        const mctx = mask.getContext("2d");
        const pixels = mctx.createImageData(mask.width, mask.height);
        for (let y = 0; y < mask.height; y++) {
          for (let x = 0; x < mask.width; x++) {
            const u = x / (mask.width - 1), v = y / (mask.height - 1);
            const land = field ? sampleGrid(field, field.landMask, u, v) : 0;
            pixels.data[(y * mask.width + x) * 4 + 3] = 255 * backdropFeather(u, v, land);
          }
        }
        mctx.putImageData(pixels, 0, 0);
        fctx.globalCompositeOperation = "destination-in";
        fctx.drawImage(mask, 0, 0, mw, mh);
        brush.drawImage(featherCanvas, mx, my);
      }
    } else {
      const riverLines = [];
      // 按全球地形格的半格距离检查河道，在首次入海处收口。
      for (const river of [...(source?.previewRivers || source?.riverLines || []), ...(source?.brushRivers || []), ...(source?.extraRivers || [])]) {
        const points = [], flows = [];
        const mapped = river.points.map(([u, v]) => [.5 + (u - .5) * globeSpan[0], .5 + (v - .5) * globeSpan[1]]);
        for (let i = 1; i < mapped.length; i++) {
          const [u, v] = mapped[i - 1], [endU, endV] = mapped[i];
          const du = endU - u, dv = endV - v;
          const steps = Math.max(1, Math.ceil(2 * Math.hypot(du * terrain.columns, dv * terrain.rows)));
          const startFlow = river.flows?.[i - 1] ?? (i - 1) / (mapped.length - 1);
          const endFlow = river.flows?.[i] ?? i / (mapped.length - 1);
          let submerged = false;
          for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
            let t = j / steps;
            submerged = sampleGrid(terrain, terrain.values, u + t * du, v + t * dv) < terrain.seaLevel;
            if (submerged) {
              if (!points.length) continue;
              let low = (j - 1) / steps, high = t;
              for (let k = 0; k < 8; k++) {
                const mid = (low + high) / 2;
                if (sampleGrid(terrain, terrain.values, u + mid * du, v + mid * dv) >= terrain.seaLevel) low = mid;
                else high = mid;
              }
              t = low;
            }
            points.push([u + t * du, v + t * dv]);
            flows.push(startFlow + t * (endFlow - startFlow));
            if (submerged) break;
          }
          if (submerged && points.length) break;
        }
        if (points.length > 1) riverLines.push({ ...river, points, flows });
      }
      window.LivingWorldMapStyles.renderTerrainBuffer(brush, { ...terrain, riverLines }, width, height, visual, { atlas: true, pitch });
    }
    if (terrain.polarRange) {
      let icePalette = customBackdrop?.field?.palette;
      if (!icePalette) {
        const style = window.LivingWorldStudioMapEngine?.getThemePalette(visual.theme);
        const sampled = samplePolarPalette(canvas, terrain);
        icePalette = {
          2: readAtlasColor(style?.shallow || style?.water, sampled.water),
          5: readAtlasColor(style?.snow, sampled.snow)
        };
      }
      paintPolarIce(brush, width, height, terrain, icePalette);
    }
    if (data.territory) {
      brush.save();
      if (!isPlanetCustom) {
        brush.translate(width * (1 - globeSpan[0]) / 2, height * (1 - globeSpan[1]) / 2);
        brush.scale(width * globeSpan[0] / data.dims.w, height * globeSpan[1] / data.dims.h);
      } else {
        brush.scale(width / data.dims.w, height / data.dims.h);
      }
      paintRegions(brush, data.territory);
      brush.restore();
    }
    const atlas = new T.CanvasTexture(canvas);
    atlas.encoding = T.sRGBEncoding;
    atlas.wrapS = T.RepeatWrapping;
    if (pixel && !hasCustom) {
      atlas.magFilter = T.NearestFilter;
      atlas.minFilter = T.NearestMipmapNearestFilter;
    } else atlas.anisotropy = Math.min(8, view.renderer.capabilities.getMaxAnisotropy());
    const lights = artCanvas(1024, 512), ctx = lights.getContext("2d");
    for (const { x, y, capital } of data.nodes) {
      for (let i = 0; i < (capital ? 75 : 32); i++) {
        const angle = i * 2.399963, spread = Math.sqrt(i) * (capital ? 0.86 : 0.61);
        const px = x / data.dims.w * lights.width + Math.cos(angle) * spread;
        const py = y / data.dims.h * lights.height + Math.sin(angle) * spread;
        ctx.fillStyle = `rgba(255,215,146,${i === 0 ? 1 : 0.18 + (i % 7) * 0.09})`;
        ctx.fillRect(px, py, i === 0 ? 2 : 1, i === 0 ? 2 : 1);
      }
    }
    const lamps = new T.CanvasTexture(lights);
    let waterTexCanvas = null;
    if (terrain.waterMask) {
      waterTexCanvas = artCanvas(terrain.columns, terrain.rows);
      const wctx = waterTexCanvas.getContext("2d");
      const wimg = wctx.createImageData(terrain.columns, terrain.rows);
      for (let i = 0; i < terrain.waterMask.length; i++) {
        const v = Math.round(clamp(terrain.waterMask[i], 0, 1) * 255);
        wimg.data[i * 4] = v; wimg.data[i * 4 + 1] = v; wimg.data[i * 4 + 2] = v; wimg.data[i * 4 + 3] = 255;
      }
      wctx.putImageData(wimg, 0, 0);
    }
    const waterMap = waterTexCanvas ? new T.CanvasTexture(waterTexCanvas) : null;
    const solar = { value: new T.Vector3(1, 0, 0) };
    view.effects.push(() => solar.value.copy(view.sun.position).normalize());
    const vertexShader = `varying vec3 direction; varying vec3 eyeRay; varying vec2 tex;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); direction=normalize(w.xyz);
        eyeRay=cameraPosition-w.xyz; tex=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
    const ground = mesh(view, geometry, new T.ShaderMaterial({
      uniforms: { solar, lamps: { value: lamps }, atlas: { value: atlas },
        waterMap: { value: waterMap || lamps }, hasWaterMap: { value: waterMap ? 1.0 : 0.0 },
        mapSpan: { value: new T.Vector2(isPlanetCustom ? 1 : globeSpan[0], isPlanetCustom ? 1 : globeSpan[1]) } }, vertexShader,
      fragmentShader: `uniform vec3 solar; uniform sampler2D lamps, atlas, waterMap;
        uniform float hasWaterMap;
        uniform vec2 mapSpan;
        varying vec3 direction; varying vec3 eyeRay; varying vec2 tex;
        void main(){ vec3 n=normalize(direction); vec3 v=normalize(eyeRay); float light=dot(n,solar);
          vec3 terrain=texture2D(atlas,tex).rgb;
          float lamp=0.;
          vec2 mapAt=(tex-.5)/mapSpan+.5;
          if(all(greaterThan(mapAt,vec2(0.))) && all(lessThan(mapAt,vec2(1.)))) lamp=texture2D(lamps,mapAt).a;
          float day=smoothstep(-.23,.38,light);
          vec3 rgb=terrain*(mix(vec3(.24,.34,.58),vec3(.78,.89,1.),day)+max(light,0.)*.28);
          if(hasWaterMap>.5){
            float isWater=texture2D(waterMap,tex).r;
            vec3 h=normalize(solar+v);
            float spec=pow(max(dot(n,h),0.),42.)*isWater*day*.26;
            rgb+=vec3(.72,.88,1.)*spec;
          }
          rgb+=vec3(.01,.023,.067)*(1.-day);
          float twilight=(light+.035)*6.;
          rgb+=terrain*vec3(.37,.13,.025)*exp(-twilight*twilight);
          rgb+=lamp*vec3(1.,.62,.29)*(1.-smoothstep(-.43,.04,light))*1.08;
          rgb+=vec3(.045,.15,.37)*pow(1.-max(0.,dot(n,v)),4.)*(.48+.52*day);
          gl_FragColor=vec4(rgb,1.);
          #include <encodings_fragment>
        }`
    }), new T.Vector3());
    // 云纹理以三维球面方向采样，旋转时经线和两极都连续。
    const shell = mesh(view, new T.SphereGeometry(radius + 0.51, 96, 56), new T.ShaderMaterial({
      uniforms: { solar, mist: { value: softMap(view, "shell") }, drift: { value: 0 } }, vertexShader, transparent: true, depthWrite: false,
      fragmentShader: `uniform vec3 solar; uniform sampler2D mist; uniform float drift; varying vec3 direction; varying vec2 tex;
        void main(){ vec3 n=normalize(direction);
          float f=texture2D(mist,vec2(tex.x+drift,tex.y)).a;
          float day=smoothstep(-.28,.45,dot(n,solar));
          float clearPole=1.-smoothstep(.86,.95,abs(n.y));
          gl_FragColor=vec4(mix(vec3(.13,.21,.38),vec3(.88,.94,1.),day),f*(.11+day*.48)*clearPole);
          #include <encodings_fragment>
        }`
    }), new T.Vector3());
    view.effects.push(time => { shell.material.uniforms.drift.value = (time * .0045) % 1; });
    mesh(view, new T.SphereGeometry(radius + 0.58, 96, 56), new T.ShaderMaterial({
      uniforms: { solar }, vertexShader, side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      fragmentShader: `uniform vec3 solar; varying vec3 direction; varying vec3 eyeRay;
        void main(){ vec3 n=normalize(direction); float rim=pow(1.-abs(dot(n,normalize(eyeRay))),3.7);
          float light=dot(n,solar); float twilight=(light+.04)*5.; float dusk=exp(-twilight*twilight);
          vec3 tint=mix(vec3(.14,.43,.88),vec3(1.,.55,.22),dusk*.68);
          gl_FragColor=vec4(tint,rim*(.36+.44*smoothstep(-.55,.38,light)));
          #include <encodings_fragment>
        }`
    }), new T.Vector3());
    return ground;
  }

  function skyScene(view, width, depth, floating = true) {
    const { T } = view;
    const sky = mesh(view, new T.SphereGeometry(114, 40, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { solar: { value: new T.Vector3() }, night: { value: 0 }, sunset: { value: 0 } },
      vertexShader: `varying vec3 ray;
        void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 solar; uniform float night,sunset; varying vec3 ray;
        void main(){ vec3 d=normalize(ray); float h=smoothstep(-.30,.9,d.y);
          vec3 day=mix(vec3(.48,.83,.94),vec3(.035,.31,.76),h);
          float facing=pow(max(0.,dot(normalize(vec3(d.x,.12,d.z)),solar)),4.);
          day=mix(day,vec3(1.,.50,.25),(1.-h)*sunset*(.35+.65*facing));
          vec3 dark=mix(vec3(.068,.13,.28),vec3(.008,.024,.083),h);
          gl_FragColor=vec4(mix(day,dark,night),1.);
          #include <encodings_fragment>
        }`
    }), new T.Vector3());
    sky.renderOrder = -10;
    starField(view, 650);
    const stars = view.stuff.children.slice(-3);
    const clouds = [];
    for (let i = 0; i < (floating ? 100 : 0); i++) {
      const layer = Math.floor(i / 25), angle = i * 2.399963, r = Math.sqrt((i % 25 + 0.6) / 25);
      const x = Math.cos(angle) * r * (width * .88 + layer * 3);
      const z = Math.sin(angle) * r * (depth * .9 + layer * 3);
      const y = -3.1 - layer * 1.85 + Math.sin(i * 1.71) * 0.76;
      const size = 5.1 + (i % 9) * .46 + layer * 1.18;
      const cloud = glowSprite(view, "cloud", [0xfff1de, 0xeff4ff, 0xd8e8ff, 0xdedafa][layer],
        [0.82, 0.77, 0.69, 0.6][layer], new T.Vector3(x, y, z), size, size * 0.68, false);
      clouds.push(cloud);
      view.effects.push(time => {
        cloud.position.x = x + Math.sin(time * .047 + layer + i * .12) * 1.1;
        cloud.position.z = z + Math.cos(time * .032 + i) * 0.52;
      });
    }
    const paint = [...new Set(clouds.map(cloud => cloud.material))].map(material => [material, material.color.clone()]);
    const dusk = new T.Color(0xf6b995), shade = new T.Color(0x53688e);
    let night = 0, sunset = 0;
    view.effects.push((time, step) => {
      const ease = 1 - Math.exp(-step * 4);
      night += (view.night - night) * ease;
      sunset += (view.sunset - sunset) * ease;
      sky.material.uniforms.solar.value.copy(view.sun.position).normalize();
      sky.material.uniforms.night.value = night;
      sky.material.uniforms.sunset.value = sunset;
      stars.forEach((field, i) => { field.material.opacity = night ** 3 * [0.55, .72, .88][i]; });
      for (const [material, color] of paint) material.color.copy(color).lerp(dusk, sunset * .55).lerp(shade, night * .8);
    });
    if (floating) polarDial(view, Math.min(width, depth) * .64, -2.65, true);
  }

  function polarDial(view, radius, altitude, brass = false) {
    const { T } = view;
    const dial = mesh(view, new T.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Color(brass ? 0xf8d49a : 0x7bbaff) }, strength: { value: brass ? .2 : .31 } },
      side: T.DoubleSide, depthWrite: false, transparent: true,
      blending: brass ? T.NormalBlending : T.AdditiveBlending,
      vertexShader: `varying vec2 p; void main(){ p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 tint; uniform float strength; varying vec2 p;
        void main(){ float r=length(p), a=atan(p.y,p.x+.00001);
          float circle=1.-smoothstep(.007,.027,abs(fract(r*5.+.5)-.5));
          float ticks=(1.-smoothstep(.021,.065,abs(fract(a*7.63944+.5)-.5)))*smoothstep(.75,.78,r)*(1.-smoothstep(.81,.825,r));
          float rays=(1.-smoothstep(.005,.025,abs(sin(a*6.))))*smoothstep(.10,.29,r)*.28;
          float edge=1.-smoothstep(.67,1.,r);
          gl_FragColor=vec4(tint,(circle*.58+ticks+rays+exp(-r*4.)*.20)*edge*strength);
          #include <encodings_fragment>
        }`
    }), new T.Vector3(0, altitude, 0));
    dial.renderOrder = -2;
  }

  function cloudDeck(view) {
    const { T } = view;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 38; i++) {
      const x = (i * 67) % 256, y = (i * 113) % 256, r = 28 + i % 23;
      const fog = ctx.createRadialGradient(x, y, 0, x, y, r);
      fog.addColorStop(0, "rgba(241,249,255,.55)");
      fog.addColorStop(1, "rgba(235,246,255,0)");
      ctx.fillStyle = fog;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(3, 3);
    for (let i = 0; i < 3; i++) {
      const cloud = mesh(view, new T.PlaneGeometry(43, 35), new T.MeshBasicMaterial({ map: texture, transparent: true,
        opacity: 0.3 + i * 0.07, side: T.DoubleSide, depthWrite: false }), new T.Vector3(0, -4.1 - i * 0.68, 0));
      cloud.rotation.x = -Math.PI / 2;
      view.effects.push(time => { cloud.position.x = Math.sin(time * 0.12 + i) * 1.5; cloud.position.z = Math.cos(time * 0.08 + i) * 1.2; });
    }
  }

  function island(view, rim, center, depth, texture, dims) {
    const { T } = view;
    const top = [], uv = [], rock = [];
    const tip = center.clone().add(new T.Vector3(0.3, -depth, -0.2));
    const middle = rim.map(({ point }, i) => point.clone().lerp(tip, 0.26 + 0.045 * Math.sin(i * 1.7)));
    const put = (array, ...points) => points.forEach(point => array.push(point.x, point.y, point.z));
    const centerU = rim.reduce((sum, item) => sum + item.x, 0) / rim.length / dims.w;
    const centerV = 1 - rim.reduce((sum, item) => sum + item.y, 0) / rim.length / dims.h;
    for (let i = 0; i < rim.length; i++) {
      const next = (i + 1) % rim.length;
      const a = rim[i], b = rim[next];
      put(top, center, b.point, a.point);
      uv.push(centerU, centerV, b.x / dims.w, 1 - b.y / dims.h, a.x / dims.w, 1 - a.y / dims.h);
      put(rock, a.point, b.point, middle[i], b.point, middle[next], middle[i], middle[i], middle[next], tip);
    }
    for (const [coordinates, map, color] of [[top, texture, texture ? 0xffffff : 0x6da577], [rock, null, 0x8e7275]]) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(coordinates, 3));
      if (map) geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      mesh(view, geo, new T.MeshStandardMaterial({ color, map, side: T.DoubleSide, flatShading: !map }), new T.Vector3()).receiveShadow = true;
    }
    const lip = rim[Math.floor(rim.length / 5)].point;
    const drop = new T.Vector3(lip.x * 1.02, lip.y - depth * 1.38, lip.z + 0.19);
    const fall = new T.CatmullRomCurve3([lip, lip.clone().lerp(drop, 0.24), drop]);
    mesh(view, new T.TubeGeometry(fall, 12, 0.074, 6, false),
      new T.MeshBasicMaterial({ color: 0xb7eaff, transparent: true, opacity: 0.62, depthWrite: false }), new T.Vector3());
    const spray = mesh(view, new T.SphereGeometry(0.083, 8, 6), new T.MeshBasicMaterial({ color: 0xebfaff }), lip);
    view.effects.push(time => spray.position.copy(fall.getPoint((time * 0.58) % 1)));
  }

  function insideRim(x, y, outline) {
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [a, b] = outline[i], [c, d] = outline[j];
      if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
    }
    return inside;
  }

  function traceIslandRims(terrain, dims) {
    const values = terrain?.skyView?.values;
    if (!values) return [];
    const { columns, rows, seaLevel } = terrain;
    const stride = 2 * columns + 3, edges = new Map();
    const cases = [[], [3,0], [0,1], [3,1], [1,2], [3,0,1,2], [0,2], [3,2],
      [2,3], [2,0], [0,1,2,3], [2,1], [1,3], [1,0], [0,3], []];
    const solid = (x, y) => x >= 0 && y >= 0 && x < columns && y < rows && values[y * columns + x] > seaLevel;
    for (let y = -1; y < rows; y++) for (let x = -1; x < columns; x++) {
      const flags = Number(solid(x, y)) + 2 * solid(x + 1, y) + 4 * solid(x + 1, y + 1) + 8 * solid(x, y + 1);
      if (!cases[flags].length) continue;
      const base = (2 * y + 2) * stride + 2 * x + 2;
      const sides = [base + 1, base + stride + 2, base + stride * 2 + 1, base + stride];
      for (let i = 0; i < cases[flags].length; i += 2) {
        const a = sides[cases[flags][i]], b = sides[cases[flags][i + 1]];
        if (!edges.has(a)) edges.set(a, []);
        if (!edges.has(b)) edges.set(b, []);
        edges.get(a).push(b);
        edges.get(b).push(a);
      }
    }
    // 分离陆地掩码的各条等值线，独立处理每座岛及其内湖。
    const rings = [];
    for (const [start] of edges) {
      let current = start, previous = -1;
      const chain = [];
      do {
        chain.push([current % stride - 2, Math.floor(current / stride) - 2]);
        const next = edges.get(current)?.find(id => id !== previous);
        edges.delete(current);
        previous = current;
        current = next;
      } while (current !== start && current != null);
      if (current !== start || chain.length < 4) continue;
      const corners = chain.filter(([x, y], i) => {
        const [a, b] = chain[(i + chain.length - 1) % chain.length];
        const [c, d] = chain[(i + 1) % chain.length];
        return (x - a) * (d - y) !== (y - b) * (c - x);
      });
      const smooth = corners.flatMap(([x, y], i) => {
        const [a, b] = corners[(i + 1) % corners.length];
        return [.24, .76].map(t => [clamp((x + (a - x) * t) / (2 * (columns - 1)), 0, 1) * dims.w,
          clamp((y + (b - y) * t) / (2 * (rows - 1)), 0, 1) * dims.h]);
      }).filter(([x, y], i, points) => {
        const [a, b] = points[(i + 1) % points.length];
        return x !== a || y !== b;
      });
      if (smooth.length < 3) continue;
      const area = Math.abs(smooth.reduce((sum, [x, y], i) => {
        const [a, b] = smooth[(i + 1) % smooth.length];
        return sum + x * b - a * y;
      }, 0)) * .5;
      if (area > 0) rings.push({ outline: smooth, area, holes: [] });
    }
    rings.sort((a, b) => b.area - a.area);
    const islands = [];
    for (const [i, ring] of rings.entries()) {
      const [x, y] = ring.outline[0];
      let parent;
      for (let j = i - 1; j >= 0; j--) {
        if (insideRim(x, y, rings[j].outline)) { parent = rings[j]; break; }
      }
      ring.hole = !!parent && !parent.hole;
      if (ring.hole) parent.holes.push(ring.outline);
      else islands.push(ring);
    }
    return islands;
  }

  function shapeIsland(T, rim, nodes, index) {
    const { outline, holes } = rim;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const [x, y] of outline) {
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    const origin = new T.Vector2((left + right) / 2, (top + bottom) / 2);
    const a = (right - left) / 2, b = (bottom - top) / 2;
    const ports = nodes.filter(({ x, y }) => insideRim(x, y, outline) && !holes.some(hole => insideRim(x, y, hole)));
    // 在归一化椭圆上塑形，让窄岛也能保留平滑的岬角与海湾。
    const phase = index * 2.399963;
    const radiusAt = angle => .72 + .14 * Math.sin(2 * angle + phase) + .11 * Math.cos(3 * angle - phase)
      + .078 * Math.sin(5 * angle + phase * .7) + .045 * Math.cos(7 * angle + phase * 1.3);
    const support = ports.map(({ x, y }) => {
      const u = (x - origin.x) / a, v = (y - origin.y) / b;
      const angle = Math.atan2(v, u);
      return { angle, lift: Math.max(0, Math.hypot(u, v) + .09 - radiusAt(angle)) };
    });
    const count = 64;
    const points = Array.from({ length: count }, (_, i) => {
      const angle = i * tau / count;
      const lift = support.reduce((height, port) => Math.max(height,
        port.lift * Math.exp((Math.cos(angle - port.angle) - 1) / .025)), 0);
      const radius = radiusAt(angle) + lift;
      return new T.Vector2(origin.x + a * Math.cos(angle) * radius, origin.y + b * Math.sin(angle) * radius);
    });
    const shape = new T.Shape();
    shape.moveTo(points[0].x, points[0].y);
    points.forEach((p, i) => {
      const prev = points[(i + count - 1) % count], next = points[(i + 1) % count], after = points[(i + 2) % count];
      shape.bezierCurveTo(p.x + (next.x - prev.x) / 6, p.y + (next.y - prev.y) / 6,
        next.x - (after.x - p.x) / 6, next.y - (after.y - p.y) / 6, next.x, next.y);
    });
    const coast = shape.getPoints(3).slice(0, -1).map(p => [p.x, p.y]);
    rim.holes = holes.filter(hole => hole.every(([x, y]) => insideRim(x, y, coast)));
    rim.outline = coast;
    rim.x = origin.x;
    rim.y = origin.y;
  }

  function sculptIsland(view, rim, planar, texture, dims, index, fixed = false, overlay = null, customBackdrop = null) {
    const { T } = view;
    const { outline, holes, altitude, x, y, area } = rim;
    const center = planar(x, y, altitude);
    const coast = outline.map(([a, b]) => planar(a, b, altitude).sub(center));
    const shape = new T.Shape(coast.map(point => new T.Vector2(point.x, -point.z)));
    for (const hole of holes) shape.holes.push(new T.Path(hole.map(([a, b]) => {
      const p = planar(a, b, altitude).sub(center);
      return new T.Vector2(p.x, -p.z);
    })));
    const span = 19 * Math.sqrt(area) / dims.w;
    const bevel = clamp(span * .024, .006, .064), thickness = clamp(span * .085, .045, .32);
    const top = new T.ExtrudeGeometry(shape, { depth: thickness, bevelThickness: bevel, bevelSize: bevel,
      bevelSegments: 2, bevelEnabled: true, steps: 1 }).translate(0, 0, -thickness - bevel).rotateX(-Math.PI / 2);
    const pos = top.attributes.position, uv = top.attributes.uv;
    const scale = 19 / dims.w;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (x + pos.getX(i) / scale) / dims.w, 1 - (y + pos.getZ(i) / scale) / dims.h);
    const group = new T.Group();
    group.position.copy(center);
    const cap = new T.Mesh(top, [new T.MeshStandardMaterial({ map: texture, color: texture ? 0xffffff : 0x7dbfaa, roughness: .88 }),
      new T.MeshStandardMaterial({ color: 0x84a777, roughness: 1 })]);
    group.add(cap);
    const lip = coast.reduce((best, point) => point.z > best.z ? point : best, coast[0]);
    const volume = clamp(span * .055, .025, .16);
    if (!fixed) {
      // 保留原边缘及内湖，细分原顶面三角形并抬升内部顶点。
      const outline2 = coast.map(p => new T.Vector2(p.x, -p.z));
      const holes2 = shape.holes.map(path => path.getPoints());
      const vertices = outline2.concat(...holes2);
      const faces = T.ShapeUtils.triangulateShape(outline2, holes2);
      const ports = rim.ports || [];
      const positions = [], colors = [], coords = [], indices = [], margins = [], lookup = new Map();
      const extent = Math.max(.05, ...coast.map(p => p.length()));
      const edges = [outline2, ...holes2].flatMap(loop => loop.map((p, i) => [p, loop[(i + 1) % loop.length]]));
      const tint = new T.Color();
      const meadow = new T.Color(0xa6c775), forest = new T.Color(0x407953);
      const stoneTint = new T.Color(0x858782), snowTint = new T.Color(0xf0f5f6);
      const peakScale = Math.max(.1, Math.min(span * .56, 1.7));
      const add = (p) => {
        const id = `${p.x.toFixed(6)},${p.y.toFixed(6)}`;
        if (lookup.has(id)) return lookup.get(id);
        let distance = Infinity;
        for (const [a, b] of edges) {
          const d = b.clone().sub(a);
          distance = Math.min(distance, p.distanceTo(a.clone().addScaledVector(d, clamp(p.clone().sub(a).dot(d) / Math.max(1e-10, d.lengthSq()), 0, 1))));
        }
        const u = p.x / extent, v = -p.y / extent;
        const ridge = Math.exp(-5 * ((u - .19 * Math.sin(index)) ** 2 + (v + .15) ** 2));
        const hills = .55 + .28 * Math.sin(u * 12 + index) * Math.cos(v * 9) + .17 * Math.cos(u * 19 + v * 14);
        let h = Math.min(span * .56, 1.7) * clamp(distance / (extent * .23), 0, 1) * (.72 * ridge + .28 * hills);
        for (const port of ports) {
          const d = Math.hypot(p.x - (port.x - x) * scale, -p.y - (port.y - y) * scale);
          h *= clamp((d - .17) / .38, 0, 1);
        }
        const at = positions.length / 3;
        lookup.set(id, at);
        margins.push(distance);
        positions.push(p.x, h + .002, -p.y);
        coords.push((x + p.x / scale) / dims.w, 1 - (y - p.y / scale) / dims.h);
        tint.copy(meadow).lerp(forest, clamp(hills * 1.4 - .2, 0, 1));
        tint.lerp(stoneTint, clamp((h / peakScale - .36) * 4, 0, 1));
        tint.lerp(snowTint, clamp((h / peakScale - .62) * 3, 0, 1));
        colors.push(tint.r, tint.g, tint.b);
        return at;
      };
      for (const [ia, ib, ic] of faces) {
        const a = vertices[ia], b = vertices[ib], c = vertices[ic];
        const split = 8, rows = [];
        for (let i = 0; i <= split; i++) {
          rows.push([]);
          for (let j = 0; j <= split - i; j++) rows[i].push(add(a.clone().addScaledVector(b.clone().sub(a), i / split).addScaledVector(c.clone().sub(a), j / split)));
        }
        for (let i = 0; i < split; i++) for (let j = 0; j < split - i; j++) {
          indices.push(rows[i][j], rows[i+1][j], rows[i][j+1]);
          if (j < split - i - 1) indices.push(rows[i+1][j], rows[i+1][j+1], rows[i][j+1]);
        }
      }
      const terrain = new T.BufferGeometry();
      terrain.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      terrain.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
      terrain.setIndex(indices);
      terrain.computeVertexNormals();
      const customImage = customBackdrop?.image || null;
      const surface = artCanvas(512), brush = surface.getContext("2d");
      if (customImage) {
        brush.drawImage(customImage, 0, 0, 512, 512);
      } else {
        brush.fillStyle = "#f6f6f6";
        brush.fillRect(0, 0, 512, 512);
        let state = index + 317;
        const sample = () => {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
          return state / 4294967296;
        };
        for (let i = 0; i < 19000; i++) {
          brush.fillStyle = i % 3 ? "rgba(44,54,45,.13)" : "rgba(255,255,255,.52)";
          brush.fillRect(sample() * 512, sample() * 512, 1 + sample() * 5, .6 + sample() * 1.2);
        }
      }
      const combined = overlay ? artCanvas(overlay.width, overlay.height) : surface;
      if (overlay) {
        const ink = combined.getContext("2d");
        ink.drawImage(surface, 0, 0, combined.width, combined.height);
        ink.drawImage(overlay, 0, 0);
      }
      const surfaceArt = new T.CanvasTexture(combined);
      surfaceArt.encoding = T.sRGBEncoding;
      const paint = new T.MeshStandardMaterial({ map: surfaceArt, vertexColors: !customImage, roughness: customImage ? .92 : 1, side: T.DoubleSide });
      const ground = new T.Mesh(terrain, paint);
      group.add(ground);
      rim.ground = ground;

      // 在局部 UV 中绘制溪流。沿岛缘向内找连续的谷地采样，确保河口与瀑布重合。
      const boundary = xz => insideRim(x + xz[0] / scale, y + xz[1] / scale, outline)
        && !holes.some(hole => insideRim(x + xz[0] / scale, y + xz[1] / scale, hole));
      const shore = [lip.x, lip.z];
      let head = shore;
      const probe = new T.Raycaster(), down = new T.Vector3(0, -1, 0), above = new T.Vector3();
      let bestValley = -Infinity;
      for (const reach of [.34, .49, .64, .19]) {
        for (const turn of [0, -.32, .32, -.65, .65]) {
          const angle = Math.atan2(-lip.z, -lip.x) + turn;
          const option = [lip.x + Math.cos(angle) * reach * extent, lip.z + Math.sin(angle) * reach * extent];
          if (!Array.from({ length: 24 }, (_, j) => (j + 1) / 24).every(t =>
            boundary(shore.map((value, axis) => value + (option[axis] - value) * t)))) continue;
          if (ports.some(port => Math.hypot(option[0] - (port.x - x) * scale, option[1] - (port.y - y) * scale) < .23)) continue;
          probe.set(above.set(option[0], peakScale + 1, option[1]), down);
          const height = probe.intersectObject(ground)[0]?.point.y;
          if (height === undefined) continue;
          const score = reach - Math.abs(height / peakScale - .23) * 1.8;
          if (score > bestValley) {
            head = option;
            bestValley = score;
          }
        }
      }
      const river = Array.from({ length: 33 }, (_, i) => {
        const t = i / 32, wave = Math.sin(t * tau * 2) * Math.sin(t * Math.PI);
        const point = shore.map((value, axis) => value + (head[axis] - value) * t);
        const bend = [point[0] + (head[1] - shore[1]) * wave * .15, point[1] - (head[0] - shore[0]) * wave * .15];
        return boundary(bend) ? bend : point;
      });
      for (let i = 0; i < coords.length; i += 2) {
        coords[i] = .5 + positions[i / 2 * 3] / (2 * extent);
        coords[i + 1] = .5 - positions[i / 2 * 3 + 2] / (2 * extent);
      }
      terrain.attributes.uv.array.set(coords);
      const waterMask = artCanvas(512), ink = waterMask.getContext("2d");
      ink.beginPath();
      river.forEach(([px, pz], i) => ink[i ? "lineTo" : "moveTo"](256 + px * 256 / extent, 256 + pz * 256 / extent));
      ink.lineCap = ink.lineJoin = "round";
      ink.lineWidth = clamp(volume * 145 / extent, 4, 13);
      ink.strokeStyle = "#238bc0";
      ink.stroke();
      ink.lineWidth *= .46;
      ink.strokeStyle = "#7adaee";
      ink.stroke();
      const waterArt = new T.CanvasTexture(waterMask);
      waterArt.encoding = T.sRGBEncoding;
      const water = new T.Mesh(terrain, new T.MeshBasicMaterial({ map: waterArt, alphaTest: .48, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      group.add(water);

      // 按可用三角形的投影面积抽样，重心插值直接给出实际渲染面高度。
      const patches = [];
      let total = 0;
      for (let i = 0; i < indices.length; i += 3) {
        const face = indices.slice(i, i + 3);
        const points = face.map(at => new T.Vector3().fromBufferAttribute(terrain.attributes.position, at));
        const [a, b, c] = points;
        const normal = b.clone().sub(a).cross(c.clone().sub(a));
        if (Math.abs(normal.y) < normal.length() * .83 || Math.abs(normal.y) < 1e-9) continue;
        total += Math.abs(normal.y);
        patches.push({ face, points, total });
      }
      const amount = Math.round(clamp(165 + span * 23, 165, 280));
      const miniSize = clamp(extent * .024, .006, .061);
      const paintwork = new T.MeshStandardMaterial({ roughness: 1, flatShading: true });
      const grove = [new T.ConeGeometry(.54, 1.7, 5).translate(0, .85, 0),
        new T.IcosahedronGeometry(.66, 0).translate(0, .63, 0), new T.DodecahedronGeometry(.66, 0)]
        .map((geometry, i) => new T.InstancedMesh(geometry, paintwork, i === 2 ? 16 : amount));
      grove.forEach(batch => { batch.count = 0; });
      const form = new T.Object3D();
      const season = view.data.visual.season;
      const tones = { spring: [0x3d8256, 0x76a94a], summer: [0x275f45, 0x468b47], autumn: [0x56774a, 0xc6893a], winter: [0x537d70, 0xa2b5ac] };
      let planted = 0;
      for (let i = 0; i < amount * 30 && planted < amount && total > 0; i++) {
        const pick = sample() * total;
        let lo = 0, hi = patches.length - 1;
        while (lo < hi) {
          const mid = (lo + hi) >>> 1;
          if (pick < patches[mid].total) hi = mid;
          else lo = mid + 1;
        }
        const { face, points: [a, b, c] } = patches[lo];
        const root = Math.sqrt(sample()), along = sample();
        const wa = 1 - root, wb = root * (1 - along), wc = root * along;
        const point = form.position.copy(a).multiplyScalar(wa).addScaledVector(b, wb).addScaledVector(c, wc);
        if (face.reduce((sum, at, j) => sum + margins[at] * [wa, wb, wc][j], 0) < miniSize * 2 || point.y > peakScale * .61) continue;
        if (ports.some(port => Math.hypot(point.x - (port.x - x) * scale, point.z - (port.y - y) * scale) < .29 + miniSize)) continue;
        if (river.some(([px, pz]) => Math.hypot(point.x - px, point.z - pz) < Math.max(miniSize * 1.5, ink.lineWidth * extent / 80))) continue;
        const rock = i % 17 === 0 && grove[2].count < 16;
        const kind = rock ? 2 : Number(sample() > .62);
        const batch = grove[kind], size = miniSize * (.65 + sample() * 1.1);
        form.scale.set(size, size * (rock ? .69 : 1.2), size);
        form.rotation.y = sample() * tau;
        if (rock) point.y += size * .17;
        form.updateMatrix();
        batch.setMatrixAt(batch.count, form.matrix);
        tint.setHex(rock ? 0xb2b8bc : (tones[season] || tones.summer)[kind]).multiplyScalar(.76 + sample() * .43);
        batch.setColorAt(batch.count++, tint);
        if (!rock) planted++;
      }
      group.add(...grove);
    }
    const bottom = [], shades = [], tint = new T.Color();
    const drop = clamp(span * .86, .24, 3.45);
    const layers = [[1, 0], [.83, .16], [.59, .38], [.29, .61]].map(([shrink, height], layer) => coast.map(p => {
      const angle = Math.atan2(p.z, p.x);
      const ridge = layer ? Math.sin(angle * 9 + layer + index) * .075 + Math.cos(angle * 17 + layer) * .039 : 0;
      return [p.x * (shrink + ridge), -thickness - bevel * 2 - drop * (height + ridge), p.z * (shrink + ridge)];
    }));
    for (let j = 0; j < coast.length; j++) {
      const next = (j + 1) % coast.length;
      for (let layer = 1; layer < layers.length; layer++) {
        const a = layers[layer - 1], b = layers[layer];
        bottom.push(...a[j], ...a[next], ...b[j], ...b[j], ...a[next], ...b[next]);
      }
      const last = layers[layers.length - 1], a = last[j], b = last[next];
      const angle = Math.atan2(a[2], a[0]);
      const tip = [(a[0] + b[0]) * .43, -thickness - drop * (.87 + .18 * Math.cos(angle * 7 + index)), (a[2] + b[2]) * .43];
      const core = [0, -thickness - drop * .67, 0];
      bottom.push(...a, ...b, ...tip, ...b, ...core, ...tip, ...core, ...a, ...tip);
      for (let face = 0; face < 9; face++) {
        tint.setHSL(.57 + .06 * Math.sin(angle * 6 + face * .38), .19, .33 + .08 * Math.cos(angle * 11 + face * .69));
        for (let v = 0; v < 3; v++) shades.push(tint.r, tint.g, tint.b);
      }
    }
    const cliffs = new T.BufferGeometry();
    cliffs.setAttribute("position", new T.Float32BufferAttribute(bottom, 3));
    cliffs.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
    cliffs.computeVertexNormals();
    group.add(new T.Mesh(cliffs, new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 1 })));
    view.stuff.add(group);
    if (!fixed) view.effects.push(time => { group.position.y = altitude + Math.sin(time * .62 + index * 1.7) * .15; });
    rim.group = group;
    const stone = view.islandStone ||= {
      geometry: new T.DodecahedronGeometry(1, 0),
      material: new T.MeshStandardMaterial({ color: 0x726f88, flatShading: true, roughness: 1 })
    };
    for (let i = 0; i < 3 + index % 4; i++) {
      const ledge = coast[Math.floor((i + .4) * coast.length / (3 + index % 4))];
      const fragment = new T.Mesh(stone.geometry, stone.material);
      const size = drop * (.06 + i % 3 * .027);
      const base = -thickness - drop * (.65 + i * .11);
      const taper = .48 - i * .043;
      fragment.position.set(ledge.x * taper, base, ledge.z * taper);
      fragment.scale.set(size, size * (1.3 + i % 3 * .4), size * .82);
      fragment.rotation.set(i * .83, i * 2.4, i * .65);
      group.add(fragment);
      view.effects.push(time => { fragment.position.y = base + Math.sin(time * .86 + i * 1.4) * size * .74; });
    }
    const fall = new T.CubicBezierCurve3(lip.clone().add(new T.Vector3(0, .013, -volume * .6)),
      lip.clone().add(new T.Vector3(0, -.12, volume * 3)),
      lip.clone().add(new T.Vector3(volume, -drop, volume * 4)),
      lip.clone().add(new T.Vector3(volume * 3, -drop * 1.55, volume * 7)));
    const ribbon = new T.TubeGeometry(fall, 22, volume * .53, 5, false);
    group.add(new T.Mesh(ribbon, new T.ShaderMaterial({
      uniforms: { flow: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float flow; varying vec2 p;
        void main(){float streak=.59+.21*sin(p.x*48.-flow*4.+p.y*9.)+.15*sin(p.x*140.-flow*12.);
          gl_FragColor=vec4(.76,.92,1.,streak*(1.-smoothstep(.40,1.,p.x)));
          #include <encodings_fragment>
        }`
    })));
    const stream = group.children[group.children.length - 1];
    const mist = Array.from({ length: 5 }, (_, i) => glowSprite(view, "mist", 0xe7f7ff, .43, fall.v3,
      volume * (5 + i), volume * (3 + i), false));
    group.add(...mist);
    view.effects.push(time => {
      stream.material.uniforms.flow.value = time;
      mist.forEach((puff, i) => {
        const progress = (time * .23 + i * .2) % 1;
        fall.getPoint(.63 + progress * .37, puff.position);
        puff.position.x += Math.sin(i * 2.4) * progress * volume * 3;
        puff.scale.set(volume * (2 + 8 * Math.sin(progress * Math.PI)), volume * (2 + 4 * Math.sin(progress * Math.PI)), 1);
      });
    });
  }

  function celestialWonders(view, outer, sample) {
    const { T } = view;
    const core = new T.Vector3(0, -.16, 0);
    const system = new T.Group();
    system.position.copy(core);
    system.scale.setScalar(.24);
    const disk = new T.Group();
    disk.rotation.set(.31, 0, -.26);
    view.stuff.add(system);
    system.add(disk);
    system.add(new T.Mesh(new T.SphereGeometry(.79, 32, 20), new T.MeshBasicMaterial({ color: 0 })));
    const diskPaint = new T.ShaderMaterial({
      uniforms: { spin: { value: 0 } }, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float spin; varying vec2 p;
        void main(){float r=length(p), a=atan(p.y,p.x);
          float fade=smoothstep(.83,1.1,r)*(1.-smoothstep(1.48,2.48,r));
          float stream=.65+.22*sin(r*32.-a*3.+spin)+.13*sin(r*63.+a*5.-spin*1.7);
          vec3 heat=mix(vec3(.56,.81,1.),vec3(1.,.31,.05),smoothstep(1.11,1.9,r));
          heat=mix(heat,vec3(1.,.84,.42),.4*(.5+.5*cos(r*23.+a*2.)));
          gl_FragColor=vec4(heat,fade*stream*(.66+.29*cos(a-spin*.46)));
          #include <encodings_fragment>
        }`
    });
    const ring = new T.Mesh(new T.RingGeometry(.82, 2.5, 112), diskPaint);
    ring.rotation.x = -Math.PI / 2;
    disk.add(ring);
    const lens = mesh(view, new T.RingGeometry(.79, 1.16, 80), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p; void main(){p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; void main(){float r=length(p);
        float f=smoothstep(.79,.88,r)*(1.-smoothstep(.89,1.16,r));
        gl_FragColor=vec4(.65,.80,1.,f*(.31+.32*max(0.,p.y)));
        #include <encodings_fragment>
      }`
    }), new T.Vector3());
    system.add(lens);
    const beamPaint = new T.ShaderMaterial({
      uniforms: { phase: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p; void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float phase; varying vec2 p; void main(){
        float flow=.67+.20*cos(p.y*22.+phase)+.13*cos(p.y*48.+phase*1.7+p.x*12.56637);
        float fade=smoothstep(0.,.19,p.y)*(1.-smoothstep(.28,1.,p.y));
        gl_FragColor=vec4(mix(vec3(.13,.49,1.),vec3(.71,.91,1.),p.y),flow*fade*.52);
        #include <encodings_fragment>
      }`
    });
    for (const [i, at] of [core, new T.Vector3(outer * -.87, .7, outer * .56), new T.Vector3(outer * .86, .25, -outer * .68)].entries()) {
      const emitter = i ? new T.Group() : system;
      if (i) {
        emitter.position.copy(at);
        view.stuff.add(emitter);
        emitter.add(new T.Mesh(new T.SphereGeometry(.16, 14, 10), new T.MeshBasicMaterial({ color: 0xd6f3ff })));
        emitter.add(glowSprite(view, "cross", 0x7ce2ff, .77, new T.Vector3(), 1.6));
      }
      const axis = new T.Group(), length = i ? 2.45 : 4.5;
      const plume = new T.CylinderGeometry(i ? .06 : .16, i ? .32 : .55, length, 16, 1, true);
      for (const sign of [-1, 1]) {
        const stream = new T.Mesh(plume, beamPaint);
        stream.position.y = sign * (length / 2 + (i ? .08 : .48));
        stream.rotation.x = sign < 0 ? Math.PI : 0;
        axis.add(stream);
      }
      emitter.add(axis);
      if (i) view.effects.push(time => { axis.rotation.set(.97, time * (i === 1 ? 1.54 : -1.22), .23, "YXZ"); });
    }
    const eye = new T.Vector3(), forward = new T.Vector3(0, 0, 1), parentTurn = new T.Quaternion();
    view.effects.push((time, step) => {
      diskPaint.uniforms.spin.value = (diskPaint.uniforms.spin.value + step * 2.7) % (tau * 10);
      beamPaint.uniforms.phase.value = (time * 4.8) % (tau * 10);
      system.getWorldPosition(eye);
      lens.quaternion.setFromUnitVectors(forward, eye.subVectors(view.camera.position, eye).normalize());
      lens.quaternion.premultiply(system.getWorldQuaternion(parentTurn).invert());
    });
    // 背景星系各用一批粒子，碎石环则用一次实例绘制。
    const distant = [[-.94, -.71, 1.33], [-1.52, -1.26, -1.30], [.19, -1.50, -2.29]];
    for (let g = 0; g < distant.length; g++) {
      const points = [], colors = [], tint = new T.Color([0x9ebcff, 0xe8a9f9, 0xffc28a][g]);
      for (let i = 0; i < 320; i++) {
        const r = 3.05 * sample() ** 1.25;
        const a = (i % 2) * Math.PI + 1.66 * Math.log(Math.max(.08, r)) + (sample() - .5) * .64;
        points.push(r * Math.cos(a), (sample() - .5) * .31, r * Math.sin(a));
        const light = .84 - .17 * r;
        colors.push(tint.r * light, tint.g * light, tint.b * light);
      }
      const dwarf = addPoints(view, points, colors, .33, .76);
      dwarf.position.fromArray(distant[g]).multiplyScalar(outer);
      dwarf.rotation.set(.74 + g * .61, .35 * g, -.39 + g * .34);
      glowSprite(view, "mist", [0x8fafff, 0xc992e9, 0xffae82][g], .21, dwarf.position, 6.4, 3.6);
    }
  }

  function galaxyScene(view, width, depth, territory, dims) {
    const { T } = view;
    starField(view, 2500);
    const disk = new T.Group();
    view.stuff.add(disk);
    view.spin = disk;
    const outer = Math.hypot(width, depth) * .78;
    let seed = 164031;
    const sample = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const palette = [0x91baff, 0xe5efff, 0xffe3ab, 0xffad83, 0xffdb9a, 0xfff0cc].map(color => new T.Color(color));
    const spiralPoint = (radius, branch, sway, height) => {
      const angle = branch * tau / 4 + 1.62 * Math.log(Math.max(.07, radius)) + sway;
      return new T.Vector3(Math.cos(angle) * radius * outer, height - .16, Math.sin(angle) * radius * outer);
    };
    for (let layer = 0; layer < 3; layer++) {
      const points = [], colors = [], total = [3400, 1240, 560][layer];
      for (let i = 0; i < total; i++) {
        const core = sample() < .15;
        const radius = core ? .24 * sample() ** 1.5 : .08 + 1.08 * sample() ** .94;
        const spread = sample() + sample() + sample() - 1.5;
        const y = (sample() + sample() - 1) * (core ? 1.25 : .34);
        const p = spiralPoint(radius, i % 4, core ? sample() * tau : spread * (.15 + radius * .30), y);
        points.push(p.x, p.y, p.z);
        const tint = palette[core ? 4 + i % 2 : (i % 4 + Math.floor(radius * 7) + Math.floor(sample() * 2)) % 4];
        const strength = (.33 + sample() * .67) * (1 - .42 * radius) * (1 - clamp((radius - .85) / .35, 0, 1));
        colors.push(tint.r * strength, tint.g * strength, tint.b * strength);
      }
      addPoints(view, points, colors, [.14, .28, .54][layer], [.83, .67, .43][layer]);
    }
    glowSprite(view, "mist", 0xffa454, .23, new T.Vector3(0, -1.95, 0), outer * .66, outer * .35);
    for (let i = 0; i < 48; i++) {
      const radius = .18 + .83 * (Math.floor(i / 4) + .45) / 12;
      const p = spiralPoint(radius, i % 4, (sample() - .5) * .34, (sample() - .5) * .84);
      const size = 2.4 + sample() * 4.2;
      glowSprite(view, "mist", [0x506fee, 0x65dfcb, 0x9469f2, 0xea79bb, 0xffc078][(i + Math.floor(radius * 8)) % 5], .15, p, size, size * .66);
    }
    celestialWonders(view, outer, sample);
    disk.add(...view.stuff.children.slice(view.stuff.children.indexOf(disk) + 1));
    if (territory) {
      const sheet = artCanvas(2048, Math.round(2048 * dims.h / dims.w));
      const brush = sheet.getContext("2d");
      brush.scale(sheet.width / dims.w, sheet.height / dims.h);
      paintRegions(brush, territory, true);
      const map = new T.CanvasTexture(sheet);
      map.encoding = T.sRGBEncoding;
      const airspace = new T.Mesh(new T.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide }));
      airspace.position.y = -.19;
      disk.add(airspace);
    }
    view.effects.push((time, step) => { disk.rotation.y += step * .021; });
  }

  function greatCircleSamples(T, start, end, radius) {
    const a = start.clone().normalize(), b = end.clone().normalize();
    const cosine = clamp(a.dot(b), -1, 1);
    const angle = Math.acos(cosine);
    if (angle < 1e-7) return [];
    let axis = a.clone().cross(b);
    if (axis.lengthSq() < 1e-12) {
      const fallback = Math.abs(a.y) < .9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
      axis = a.clone().cross(fallback);
    }
    axis.normalize();
    const steps = Math.max(12, Math.ceil(angle * 40));
    const scale = Math.min(radius * .08, radius * (.025 + .06 * angle / Math.PI));
    const lead = Math.min(start.length(), radius * 1.085);
    const tail = Math.min(end.length(), radius * 1.085);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const surface = lead + (tail - lead) * t;
      const radial = Math.min(radius * 1.085, surface + scale * 4 * t * (1 - t));
      return { point: (i === steps ? b.clone() : a.clone().applyAxisAngle(axis, angle * t)).multiplyScalar(radial) };
    });
  }

  function worldPathSamples(view, from, to, dims, type, lateral = 0, raised = 0, routeSamples = null) {
    const fit = (value, max) => clamp(Number.isFinite(value) ? value : 0, 0, max);
    const position = (x, y) => view.globe ? [fit(x, dims.w), fit(y, dims.h)] : [x, y];
    const onSurface = (x, y, lift) => {
      const point = view.worldSurfacePoint(x, y, lift);
      return view.globe ? point.clampLength(0, view.routeSphereRadius * 1.09) : point;
    };
    if (view.globe && type === "air") {
      return greatCircleSamples(view.T, view.worldSurfacePoint(...position(from.x, from.y), .022),
        view.worldSurfacePoint(...position(to.x, to.y), .022), view.routeSphereRadius);
    }
    if (type === "sea" && Array.isArray(routeSamples) && routeSamples.length < 2) return [];
    if (Array.isArray(routeSamples) && routeSamples.length >= 2) {
      const samples = [];
      for (let i = 0; i < routeSamples.length; i++) {
        const pt = routeSamples[i];
        const prev = routeSamples[Math.max(0, i - 1)];
        const next = routeSamples[Math.min(routeSamples.length - 1, i + 1)];
        const dx = next.x - prev.x, dy = next.y - prev.y;
        const len = Math.max(1e-5, Math.hypot(dx, dy));
        const ox = -dy / len * lateral * dims.w / 19;
        const oy = dx / len * lateral * dims.w / 19;
        const [x, y] = position(pt.x + ox, pt.y + oy);
        if (type === "sea") {
          samples.push({ point: view.worldSeaPoint(x, y, .028 + raised) });
          continue;
        }
        const island = view.worldIslandAt(x, y);
        const lift = type === "track" ? .067 : .022;
        const point = onSurface(x, y, lift + raised);
        samples.push({ point, island: island?.group, baseY: island?.group?.position.y });
      }
      return samples;
    }
    const [fromX, fromY] = position(from.x, from.y);
    const [toX, toY] = position(to.x, to.y);
    const dx = toX - fromX, dy = toY - fromY;
    const distance = Math.hypot(dx, dy);
    if (distance < .01) return [];
    const span = distance * 19 / dims.w;
    const steps = Math.max(8, Math.ceil(span / (type === "air" ? .15 : .045)));
    const ox = -dy / distance * lateral * dims.w / 19;
    const oy = dx / distance * lateral * dims.w / 19;
    const samples = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const [x, y] = position(fromX + dx * t + ox, fromY + dy * t + oy);
      if (type === "sea") {
        samples.push({ point: view.worldSeaPoint(x, y, .028) });
        continue;
      }
      const island = view.worldIslandAt(x, y);
      const lift = type === "air" ? .045 + 4 * t * (1 - t) * Math.min(3.4, .44 + span * .18)
        : type === "track" ? .067 : .022;
      const point = onSurface(x, y, lift + raised);
      samples.push({ point, island: island?.group, baseY: island?.group?.position.y });
    }
    return samples;
  }

  function worldMapGeometry(view, samples) {
    const geometry = new view.T.BufferGeometry().setFromPoints(samples.map(sample => sample.point));
    if (samples.some(sample => sample.island)) {
      const positions = geometry.attributes.position;
      view.effects.push(() => {
        samples.forEach(({ point, island, baseY }, i) => {
          if (island) positions.setY(i, point.y + island.position.y - baseY);
        });
        positions.needsUpdate = true;
      });
    }
    return geometry;
  }

  function worldMapLine(view, group, samples, color, dash = 0, gap = 0, segments = false, opacity = 1) {
    if (samples.length < 2) return;
    const { T } = view;
    const options = { color, opacity, transparent: opacity < 1, toneMapped: false };
    const paint = dash ? new T.LineDashedMaterial({ ...options, dashSize: dash, gapSize: gap }) : new T.LineBasicMaterial(options);
    const object = new (segments ? T.LineSegments : T.Line)(worldMapGeometry(view, samples), paint);
    if (dash) object.computeLineDistances();
    group.add(object);
  }

  function worldMapRibbon(view, group, left, right, color) {
    if (left.length < 2) return;
    const samples = left.flatMap((sample, i) => [sample, right[i]]);
    const geometry = worldMapGeometry(view, samples);
    const indices = [];
    for (let i = 2; i < samples.length; i += 2) {
      indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    geometry.setIndex(indices);
    const { T } = view;
    group.add(new T.Mesh(geometry, new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false })));
  }

  function drawWorldTransport(view, { from, to, type, style, samples: routeSamples }, dims, wrap) {
    const group = new view.T.Group();
    (view.spin || view.stuff).add(group);
    const { color, edge } = style;
    if (type === "air" || type === "sea") {
      const samples = worldPathSamples(view, from, to, dims, type, 0, 0, routeSamples);
      if (!view.globe && wrap && type === "sea" && Array.isArray(routeSamples)) {
        let start = 0;
        for (let i = 1; i < routeSamples.length; i++) {
          const pt = routeSamples[i], prev = routeSamples[i - 1];
          if (Math.abs(pt.x - prev.x) > dims.w / 2) {
            worldMapLine(view, group, samples.slice(start, i), color, .15, .095);
            start = i;
          }
        }
        worldMapLine(view, group, samples.slice(start), color, .15, .095);
        return;
      }
      worldMapLine(view, group, samples, color, type === "sea" ? .15 : .075, type === "sea" ? .095 : .064);
      return;
    }
    const side = (offset, raised) => worldPathSamples(view, from, to, dims, type, offset, raised, routeSamples);
    if (type === "rail") {
      for (const offset of [-.033, .033]) worldMapRibbon(view, group, side(offset - .009), side(offset + .009), edge);
      const left = side(-.063, -.007), right = side(.063, -.007);
      const ties = left.flatMap((sample, index) => index % 3 === 1 ? [sample, right[index]] : []);
      worldMapLine(view, group, ties, color, 0, 0, true);
    } else {
      worldMapRibbon(view, group, side(-.053), side(.053), edge);
      for (const sign of [-1, 1]) worldMapLine(view, group, side(sign * .035, .009), color);
    }
  }

  function drawWorldMobileTrack(view, node, dims) {
    const orbit = node.track;
    if (!Array.isArray(orbit.waypoints)) return;
    const points = orbit.waypoints.filter(p => Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1]))
      .map(([x, y]) => ({ x: +x, y: +y }));
    if (points.length < 2) return;
    if (orbit.loop !== false && orbit.mode !== "pingpong" && orbit.mode !== "ping_pong") points.push(points[0]);
    const group = new view.T.Group();
    (view.spin || view.stuff).add(group);
    const color = 0xe9b4ff;
    const opacity = .98;
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1], to = points[i];
      const samples = worldPathSamples(view, from, to, dims, "track");
      if (samples.length < 2) continue;
      worldMapLine(view, group, samples, color, .12, .08, false, opacity);
      const j = Math.floor(samples.length / 2);
      const tip = samples[j];
      const look = tip.point.clone().sub(samples[j - 1].point).normalize();
      const up = view.globe ? tip.point.clone().normalize() : new view.T.Vector3(0, 1, 0);
      const side = up.cross(look).normalize();
      const wing = sign => ({ ...tip, point: tip.point.clone().addScaledVector(look, -.11).addScaledVector(side, sign * .059) });
      worldMapLine(view, group, [wing(-1), tip, wing(1)], color, 0, 0, false, opacity);
    }
    const sync = () => {
      const { visible, focused } = node.trackState();
      group.visible = visible;
      for (const line of group.children) line.material.opacity = focused ? opacity : .46;
    };
    sync();
    view.effects.push(sync);
  }

  function buildWorld(view, data) {
    const { T } = view;
    const { mode, dims, surface } = data;
    const globe = mode === "city" && !relief;
    const sx = 19, sz = 19 * dims.h / dims.w, radius = 5.4;
    view.routeSphereRadius = radius;
    const planar = (x, y, lift = 0) => new T.Vector3((x / dims.w - 0.5) * sx, lift, (y / dims.h - 0.5) * sz);
    const terrain = surface.terrain;
    const customBackdrop = getBackdropState(data);
    const hasCustomArt = Boolean(customBackdrop?.image);
    const isPlanetCustom = Boolean(hasCustomArt && customBackdrop.mode === "full_planet");
    const customGain = customBackdrop?.reliefGain ?? 1.0;
    let flatArt = hasCustomArt ? customBackdrop.image : surface.canvas;
    if (mode === "island" && flatArt?.width && flatArt?.height) {
      const limit = Math.min(2048, view.renderer.capabilities.maxTextureSize);
      const width = flatArt.naturalWidth || flatArt.width, height = flatArt.naturalHeight || flatArt.height;
      const scale = limit / Math.max(width, height);
      if (scale < 1) {
        const reduced = artCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
        reduced.getContext("2d").drawImage(flatArt, 0, 0, reduced.width, reduced.height);
        flatArt = reduced;
      }
    }
    if (!globe && mode === "city" && (data.territory || hasCustomArt)) {
      const base = flatArt;
      flatArt = artCanvas(2048, Math.round(2048 * dims.h / dims.w));
      const brush = flatArt.getContext("2d");
      if (base?.width && base?.height) brush.drawImage(base, 0, 0, flatArt.width, flatArt.height);
      else {
        brush.fillStyle = "#56898e";
        brush.fillRect(0, 0, flatArt.width, flatArt.height);
      }
      if (data.territory) {
        brush.scale(flatArt.width / dims.w, flatArt.height / dims.h);
        paintRegions(brush, data.territory);
      }
    }
    const texture = !globe && mode !== "planet" && flatArt?.width && flatArt?.height
      ? new T.CanvasTexture(flatArt) : null;
    if (texture) {
      texture.encoding = T.sRGBEncoding;
      texture.anisotropy = Math.min(8, view.renderer.capabilities.getMaxAnisotropy());
      view.art.set("terrain", texture);
    }
    const sampleHeight = (u, v) => {
      if (customBackdrop?.field) {
        return Math.max(0, sampleGrid(customBackdrop.field, customBackdrop.field.values, u, v)) * customGain * 0.68;
      }
      if (!terrain?.values) return 0;
      return Math.max(0, sampleGrid(terrain, terrain.values, u, v) - terrain.seaLevel);
    };
    const globalTerrain = globe ? globeTerrain(data, customBackdrop) : null;
    // 球面网格与城标共用地表半径。
    const globeRadius = (u, v) => radius + .56 * Math.max(0, sampleGrid(globalTerrain, globalTerrain.values, u, v) - globalTerrain.seaLevel)
      + .072 * sampleGrid(globalTerrain, globalTerrain.ice, u, v);
    const rims = mode === "island" ? traceIslandRims(terrain, dims) : [];
    rims.forEach((rim, i) => {
      shapeIsland(T, rim, data.nodes, i);
      rim.ports = data.nodes.filter(({ x, y }) => insideRim(x, y, rim.outline));
      rim.altitude = .32 + Math.sin(i * 2.4) * .94;
    });
    view.findIsland = mode === "island" ? (x, y) => {
      let nearest, distance = Infinity;
      for (const rim of rims) {
        if (insideRim(x, y, rim.outline) && !rim.holes.some(hole => insideRim(x, y, hole))) return rim;
        const d = Math.hypot(rim.x - x, rim.y - y);
        if (d < distance) { distance = d; nearest = rim; }
      }
      return nearest;
    } : null;
    const spherePoint = (u, v, r) => {
      const p = u * tau, t = v * Math.PI;
      return new T.Vector3(-r * Math.cos(p) * Math.sin(t), r * Math.cos(t), r * Math.sin(p) * Math.sin(t));
    };
    const focus = data.nodes.find(node => node.capital);
    const toGlobeUV = (x, y) => isPlanetCustom
      ? [x / dims.w, y / dims.h]
      : [.5 + (x / dims.w - .5) * globeSpan[0], .5 + (y / dims.h - .5) * globeSpan[1]];
    const [focusU, focusV] = toGlobeUV(focus?.x ?? dims.w / 2, focus?.y ?? dims.h / 2);
    view.globeFocus = globe ? spherePoint(focusU, focusV, 17.8) : null;
    const surfaceRay = new T.Raycaster();
    const down = new T.Vector3(0, -1, 0);
    const above = new T.Vector3();
    const islandAt = (x, y) => rims.find(rim => insideRim(x, y, rim.outline) && !rim.holes.some(hole => insideRim(x, y, hole)));
    view.worldIslandAt = islandAt;
    view.anchor = (x, y, lift = 0) => {
      if (mode === "planet") return planar(x, y, -.12 + Math.sin(x * .03 + y * .024) * .14 + lift);
      if (mode === "island") return planar(x, y, (view.findIsland(x, y)?.altitude ?? 0) + lift);
      const u = x / dims.w, v = y / dims.h;
      if (!globe) return planar(x, y, sampleHeight(u, v) * 2.25 + lift);
      const [globeU, globeV] = toGlobeUV(x, y);
      return spherePoint(globeU, globeV, globeRadius(globeU, globeV) + lift);
    };
    view.worldSurfacePoint = (x, y, lift = 0) => {
      if (mode === "city" && !globe) {
        // 与 PlaneGeometry 使用相同的三角形插值，避免在格点间切入地表。
        const u = clamp(x / dims.w, 0, 1) * 120, v = clamp(y / dims.h, 0, 1) * 74;
        const i = Math.min(119, Math.floor(u)), j = Math.min(73, Math.floor(v));
        const fx = u - i, fy = v - j;
        const a = sampleHeight(i / 120, j / 74), b = sampleHeight(i / 120, (j + 1) / 74);
        const c = sampleHeight((i + 1) / 120, (j + 1) / 74), d = sampleHeight((i + 1) / 120, j / 74);
        const height = fx + fy <= 1 ? a + (d - a) * fx + (b - a) * fy : c + (b - c) * (1 - fx) + (d - c) * (1 - fy);
        return planar(x, y, height * 2.25 + lift);
      }
      if (mode !== "island") return view.anchor(x, y, lift);
      const point = planar(x, y);
      const rim = islandAt(x, y);
      if (!rim?.ground) return point.setY((view.findIsland(x, y)?.altitude ?? 0) + lift);
      surfaceRay.set(above.set(point.x, 12, point.z), down);
      const yHit = surfaceRay.intersectObject(rim.ground, false)[0]?.point.y;
      return point.setY((yHit ?? rim.group.position.y) + lift);
    };
    view.worldSeaPoint = (x, y, lift) => {
      if (globe) {
        const [globeU, globeV] = toGlobeUV(x, y);
        return spherePoint(globeU, globeV, radius + lift);
      }
      return planar(x, y, (mode === "island" ? -4.1 : mode === "planet" ? -.16 : 0) + lift);
    };
    view.globe = globe;
    if (mode === "planet") {
      galaxyScene(view, sx, sz, data.territory, dims);
    } else if (mode === "island") {
      skyScene(view, sx, sz);
      const overlay = data.territory ? artCanvas(1024, Math.round(1024 * dims.h / dims.w)) : null;
      if (overlay) {
        const brush = overlay.getContext("2d");
        brush.scale(overlay.width / dims.w, overlay.height / dims.h);
        paintRegions(brush, data.territory, false, true);
      }
      rims.forEach((rim, i) => sculptIsland(view, rim, planar, texture, dims, i, false, overlay, customBackdrop));
      view.stuff.updateMatrixWorld(true);
    } else {
      starField(view);
      const geo = globe ? new T.SphereGeometry(radius, 192, 96) : new T.PlaneGeometry(sx, sz, 120, 74).rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv, pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = 1 - uv.getY(i);
        if (globe) {
          const scale = globeRadius(u, v) / radius;
          pos.setXYZ(i, pos.getX(i) * scale, pos.getY(i) * scale, pos.getZ(i) * scale);
        } else pos.setY(i, sampleHeight(u, v) * 2.25);
      }
      if (globe) view.picks.push(globeSurface(view, geo, radius, data, globalTerrain, customBackdrop));
      else {
        geo.computeVertexNormals();
        mesh(view, geo, new T.MeshStandardMaterial({ map: texture, color: texture ? 0xffffff : 0x56898e, roughness: hasCustomArt ? .92 : .96 }), new T.Vector3());
      }
    }

    const galaxy = mode === "planet";
    if (data.nodes.length) {
      const dial = new T.TorusGeometry(1, .045, 5, 32).rotateX(-Math.PI / 2);
      const spire = new T.ConeGeometry(1, 1, 5);
      const lens = new T.OctahedronGeometry(1, 0);
      const pickup = new T.SphereGeometry(1, 10, 7);
      const invisible = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, visible: false });
      const white = new T.MeshBasicMaterial({ color: 0xfffcf4 });
      const brass = new T.MeshStandardMaterial({ color: 0xa57952, metalness: .34, roughness: .46 });
      const tower = mode === "island" ? new T.CylinderGeometry(.56, 1, 1, 6) : null;
      const paints = [galaxy ? 0x67c7ff : 0x69edeb, galaxy ? 0xffba79 : 0xf8cd76].map(color => ({ color,
        ring: new T.MeshBasicMaterial({ color, transparent: true, opacity: galaxy ? .46 : .84, depthWrite: false }),
        point: new T.MeshBasicMaterial({ color })
      }));
      const previousPositions = view.mobileCityPositions;
      view.mobileCityPositions = new Map();
      data.nodes.forEach(({ x, y, capital, mobile, preview, name, worldName }, index) => {
        const { color, ring, point } = paints[Number(!!capital)];
        const at = mobile ? view.worldSurfacePoint : view.anchor;
        const foot = at(x, y, .045), up = globe ? foot.clone().normalize() : new T.Vector3(0, 1, 0);
        const height = galaxy ? .095 : capital ? .44 : .32;
        const head = foot.clone().addScaledVector(up, height);
        const perch = view.findIsland?.(x, y)?.group;
        const start = view.stuff.children.length;
        const hoop = mesh(view, dial, ring, galaxy ? head : foot);
        hoop.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up);
        if (galaxy) hoop.rotation.set(.19 + .19 * Math.sin(index), .11, -.23);
        hoop.scale.setScalar(galaxy ? (capital ? .4 : .29) : (capital ? .23 : .16));
        if (galaxy) {
          glowSprite(view, "spot", color, .86, head, capital ? 1.45 : 1.12);
          glowSprite(view, "cross", color, .83, head, capital ? .91 : .73);
          luminousLine(view, [new T.Vector3(head.x, foot.y - .09, head.z), head], color, [0, .09]);
        } else {
          const stem = mesh(view, tower || spire, tower ? brass : point, foot.clone().addScaledVector(up, height / 2));
          stem.scale.set(tower ? .075 : .037, height, tower ? .075 : .037);
          stem.quaternion.copy(hoop.quaternion);
          glowSprite(view, "spot", color, .69, head, capital ? .62 : .45);
        }
        const tip = mesh(view, lens, white, head);
        tip.scale.setScalar(galaxy ? .095 : .043);
        const target = mesh(view, pickup, invisible, foot.clone().lerp(head, .67), current => current.nodes[index]?.open());
        target.scale.setScalar(capital ? .34 : .29);
        if (mobile) {
          const badge = mesh(view, dial, new T.MeshBasicMaterial({ color: 0xd8a6ff }), foot.clone().addScaledVector(up, .11));
          badge.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up);
          badge.scale.set(.27, .23, .18);
          tip.material = new T.MeshBasicMaterial({ color: 0xf2c5ff });
          tip.scale.multiplyScalar(1.55);
          const marker = new T.Group();
          const vertical = new T.Vector3(0, 1, 0);
          const inverse = new T.Quaternion().setFromUnitVectors(vertical, up).invert();
          const pieces = view.stuff.children.slice(start);
          for (const piece of pieces) {
            piece.position.sub(foot).applyQuaternion(inverse);
            piece.quaternion.premultiply(inverse);
          }
          marker.add(...pieces);
          (view.spin || view.stuff).add(marker);
          const id = JSON.stringify([worldName, name, dims.w, dims.h]);
          const current = previousPositions?.get(id) || new T.Vector2(x, y);
          view.mobileCityPositions.set(id, current);
          const next = new T.Vector2(x, y);
          let lastDay = Number(window.mobilePreviewDays) || 0;
          let lastNode = data.nodes[index];
          const update = (time, step) => {
            const day = Number(window.mobilePreviewDays) || 0;
            const node = view.data.nodes[index];
            if (day !== lastDay || node !== lastNode) {
              const pos = (node?.preview || preview)?.(day);
              if (pos) next.set(pos.x, pos.y);
              lastNode = node;
              lastDay = day;
            }
            current.lerp(next, 1 - Math.exp(-24 * step));
            if (current.distanceToSquared(next) < .0001) current.copy(next);
            foot.copy(at(current.x, current.y, .045));
            marker.position.copy(foot);
            if (globe) marker.quaternion.setFromUnitVectors(vertical, up.copy(foot).normalize());
          };
          update(0, 0);
          view.effects.push(update);
        } else if (perch) {
          const pieces = view.stuff.children.slice(start);
          pieces.forEach(piece => piece.position.sub(perch.position));
          perch.add(...pieces);
        } else if (view.spin) view.spin.add(...view.stuff.children.slice(start));
        const label = document.createElement("button");
        label.type = "button";
        label.className = "studio-spatial-place";
        if (mobile) label.dataset.mobile = "true";
        label.onclick = () => { view.data.close(); target.userData.open(view.data); };
        const mark = { index, foot, tip, label, w: 0, h: 0 };
        label.addEventListener("pointerleave", event => {
          if (view.overPlace === mark && event.relatedTarget !== view.renderer.domElement) view.overPlace = null;
        });
        target.userData.placeMark = mark;
        view.places.push(mark);
        view.placeTargets.push(target);
        view.names.append(label);
        view.sizes.set(label, mark);
        view.observer.observe(label);
      });
      if (galaxy) { spire.dispose(); brass.dispose(); paints.forEach(paint => paint.point.dispose()); }
      if (tower) { spire.dispose(); paints.forEach(paint => paint.point.dispose()); }
      else if (!galaxy) brass.dispose();
      paints.forEach((paint, i) => {
        if (!data.nodes.some(node => Number(!!node.capital) === i)) { paint.ring.dispose(); paint.point.dispose(); }
      });
      if (data.nodes.every(node => node.mobile)) white.dispose();
    }
    for (const route of data.routes) {
      drawWorldTransport(view, route, dims, isPlanetCustom);
    }
    for (const node of data.nodes) {
      if (node.track) drawWorldMobileTrack(view, node, dims);
    }
  }
  function placeModel(view, category, pattern, index, parcel) {
    const root = new URL("./vendor/models/", entryUrl);
    const group = view.stuff;
    const unavailable = () => {
      if (view.stuff !== group || active !== view || modelHintShown) return;
      modelHintShown = true;
      window.showToast?.(location.protocol === "file:" ? "当前使用程序化模型。部署 HTTP 宿主后自动加载全部 3D 模型。"
        : "部分 3D 模型加载失败，已使用程序化模型。", "info");
    };
    if (location.protocol === "file:") { unavailable(); return; }
    modelCatalog ||= fetch(new URL("models_manifest.json", root)).then(response => {
      if (!response.ok) throw new Error("3D 模型清单不可用");
      return response.json();
    }).catch(error => { modelCatalog = null; throw error; });
    modelLoader ||= (async () => {
      if (!view.T.GLTFLoader) await loadScript(entry.dataset.gltf);
      const manager = new view.T.LoadingManager();
      let replacement;
      manager.setURLModifier(url => {
        if (!url.startsWith(root.href) || !url.endsWith("/Textures/colormap.png")) return url;
        if (replacement) return replacement;
        // 部分本地模型缺少原始色板，按 UV 色格提供替代配色。
        const canvas = artCanvas(128), ctx = canvas.getContext("2d");
        const tones = ["#e1c4a4", "#627f87", "#a46658", "#eee1c6", "#6e8474", "#a58364", "#a6c3ca", "#7b6d84",
          "#e8c67d", "#8398aa", "#cb927b", "#455665", "#baa990", "#799a7b", "#e3d4d7", "#594b4e"];
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          ctx.fillStyle = tones[(x * 7 + y * 11 + (y >> 2)) % tones.length];
          ctx.fillRect(x * 8, y * 8, 8, 8);
        }
        return replacement = canvas.toDataURL();
      });
      return new view.T.GLTFLoader(manager);
    })().catch(error => { modelLoader = null; throw error; });
    Promise.all([modelCatalog, modelLoader]).then(([catalog, loader]) => {
      if (view.stuff !== group || active !== view) return;
      const choices = catalog[category]?.filter(name => pattern.test(name));
      if (!choices?.length) throw new Error("没有匹配的 3D 模型");
      const url = new URL(`${category}/${choices[index % choices.length]}`, root).href;
      if (!modelCache.has(url)) modelCache.set(url, new Promise((resolve, reject) => {
        loader.load(url, result => resolve(result.scene), undefined, reject);
      }).catch(error => { modelCache.delete(url); throw error; }));
      return modelCache.get(url).then(source => {
        if (view.stuff !== group || active !== view) return;
        const { T } = view;
        const model = source.clone(true);
        model.rotation.y = parcel.rotation;
        model.updateMatrixWorld(true);
        const bounds = new T.Box3().setFromObject(model);
        const size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3());
        if (bounds.isEmpty() || ![size.x, size.y, size.z].every(n => Number.isFinite(n) && n > 0)) {
          throw new Error("3D 模型尺寸无效");
        }
        const scale = Math.min(parcel.width / size.x, parcel.depth / size.z, parcel.height / size.y);
        model.scale.multiplyScalar(scale);
        model.position.set(parcel.point.x - center.x * scale, parcel.point.y - bounds.min.y * scale,
          parcel.point.z - center.z * scale);
        const meshes = [];
        model.traverse(object => {
          if (!object.isMesh) return;
          const part = new T.Box3().setFromObject(object).getCenter(new T.Vector3());
          const adjust = original => {
            const paint = original.clone();
            if (paint.isMeshStandardMaterial || paint.isMeshPhysicalMaterial) {
              paint.metalness = Math.min(paint.metalness, .22);
              paint.roughness = Math.max(paint.roughness, .58);
              paint.roughnessMap = null;
              paint.envMapIntensity = Math.min(paint.envMapIntensity, .28);
            }
            if (parcel.warm && paint.color) {
              const tint = part.y > bounds.min.y + size.y * .7 ? 0xa86549 : index % 2 ? 0xc4a27a : 0xe8d5b1;
              paint.color.lerp(new T.Color(tint), paint.map ? .32 : .58);
            }
            paint.vertexColors = !!object.geometry.getAttribute("color");
            const label = `${object.name} ${original.name}`.toLowerCase();
            const dark = paint.color && Math.max(paint.color.r, paint.color.g, paint.color.b) < .12;
            if (paint.color && (dark || !paint.map && !paint.vertexColors)) {
              if (category === "nature") {
                const rock = /rock|stone/.test(`${url} ${label}`);
                const bark = /trunk|stem|wood|bark/.test(label) || (!/leaf|crown|foliage|bush/.test(label) && part.y < bounds.min.y + size.y * .28);
                const tones = { spring: 0xe8a9c2, summer: 0x62ba6e, autumn: 0xdba64d, winter: 0xe4eef4 };
                const tint = () => paint.color.setHex(rock ? 0x9aa3ad : bark ? 0x7c583a : tones[view.data.visual.season] || 0x4ea85b);
                tint();
                if (!rock && !bark) view.effects.push(tint);
              } else if (category === "space") {
                const lamp = /window|light|glow|energy/.test(label);
                paint.color.setHex(lamp ? (index % 2 ? 0xf59e0b : 0x38bdf8) : /frame|support|beam/.test(label) ? 0x4a5d75 : index % 2 ? 0xb8c7d9 : 0xdce5f0);
                if (lamp && paint.emissive) { paint.emissive.copy(paint.color); paint.emissiveIntensity = .42; }
              }
            }
            paint.needsUpdate = true;
            return paint;
          };
          object.material = Array.isArray(object.material) ? object.material.map(adjust) : adjust(object.material);
          object.castShadow = object.receiveShadow = true;
          if (parcel.open) {
            object.userData.open = parcel.open;
            object.userData.placeName = parcel.name;
            meshes.push(object);
          }
        });
        group.add(model);
        model.updateMatrixWorld(true);
        const replaced = new Set();
        for (const object of parcel.preview) {
          group.remove(object);
          object.traverse(piece => replaced.add(piece));
        }
        for (const piece of replaced) {
          for (const resource of [piece.geometry, ...[].concat(piece.material || [])]) {
            const count = group.previewUses.get(resource);
            if (count > 1) group.previewUses.set(resource, count - 1);
            else if (count === 1) {
              group.previewUses.delete(resource);
              resource.dispose();
            }
          }
        }
        view.picks = view.picks.filter(object => !replaced.has(object)).concat(meshes);
        parcel.ready?.(parcel.point.y + size.y * scale);
      });
    }).catch(unavailable);
  }

  function cityName(view, name, point) {
    if (!name) return;
    const label = document.createElement("span");
    label.className = "studio-spatial-name";
    label.textContent = name;
    label.hidden = true;
    view.names.append(label);
    view.landmarks.push({ label, point });
  }

  function buildCityWater(view, features, at, unit, cell, space, heights) {
    const { T } = view;
    let water, bank;
    const surface = (outline, level, paint) => {
      const shape = new T.Shape(outline.map(p => new T.Vector2(p.x, -p.z)));
      const layer = mesh(view, new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), paint, new T.Vector3(0, level, 0));
      layer.receiveShadow = true;
    };
    for (const feature of features) {
      const points = feature.points.map(([x, y]) => at(x, y));
      const closed = feature.shape !== "polyline";
      if (points.length < (closed ? 3 : 2)) continue;
      water ||= new T.MeshPhongMaterial({ color: 0x409fb4, specular: 0x9bebff, shininess: 96, emissive: 0x1e8099 });
      bank ||= new T.MeshStandardMaterial({ color: space ? 0x526d82 : 0xa69d88, roughness: .9 });
      const half = Math.max(.04, (Number(feature.width) || (feature.kind === "stream" ? 13 : 26)) * unit / 2);
      const trace = points.filter((p, i) => !i || p.distanceToSquared(points[i - 1]) > 1e-8);
      if (closed && trace[0].distanceToSquared(trace[trace.length - 1]) < 1e-8) trace.pop();
      if (trace.length < (closed ? 3 : 2)) continue;
      const normal = (a, b) => new T.Vector3(a.z - b.z, 0, b.x - a.x).normalize();
      const offset = (distance) => trace.map((p, i) => {
        const before = trace[i - 1] || (closed ? trace[trace.length - 1] : p);
        const after = trace[i + 1] || (closed ? trace[0] : p);
        const left = normal(before, p), right = normal(p, after);
        const miter = left.clone().add(right).normalize();
        return p.clone().addScaledVector(miter, distance / Math.max(.5, miter.dot(i === 0 && !closed ? right : left)));
      });
      const level = .061;
      const rims = closed ? [trace] : [offset(half), offset(-half)];
      surface(closed ? trace : rims[0].concat(rims[1].slice().reverse()), level, water);
      // 驳岸顶高于水面，坡面向水侧收低。
      const stones = [];
      for (const rim of rims) {
        for (let i = 0; i < rim.length - (closed ? 0 : 1); i++) {
          const a = rim[i], b = rim[(i + 1) % rim.length];
          const shift = normal(a, b).multiplyScalar(cell * .055);
          const corners = [a.clone().sub(shift).setY(level), b.clone().sub(shift).setY(level),
            b.clone().setY(level + cell * .085), a.clone().setY(level + cell * .085),
            a.clone().add(shift).setY(level), b.clone().add(shift).setY(level)];
          for (const index of [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4]) stones.push(...corners[index].toArray());
        }
      }
      const edge = new T.BufferGeometry();
      edge.setAttribute("position", new T.Float32BufferAttribute(stones, 3));
      edge.computeVertexNormals();
      bank.side = T.DoubleSide;
      mesh(view, edge, bank, new T.Vector3()).receiveShadow = true;
      if (feature.id) heights.set(feature.id, level);
    }
    if (water) {
      const tones = { spring: 0x489fb2, summer: 0x38aaba, autumn: 0x458fa2, winter: 0x76b5cf, wet: 0x3e9caa, dry: 0x55afba };
      const nightTint = new T.Color(0x285478);
      view.effects.push(time => {
        const { season, light } = view.data.visual;
        water.color.setHex(tones[season] || tones.spring).lerp(nightTint, light.night * .55);
        water.shininess = 76 - light.night * 22 + Math.sin(time * 1.4) * 6;
        water.emissiveIntensity = .08 + light.night * .25;
      });
    }
  }

  function buildCity(view, data) {
    const { T } = view;
    const { dims, step, mode } = data;
    const unit = 17 / dims.w, width = dims.w * unit, depth = dims.h * unit;
    const cell = step * unit;
    const at = (x, y, lift = 0) => new T.Vector3((x - dims.w / 2) * unit, lift, (y - dims.h / 2) * unit);
    const material = color => new T.MeshStandardMaterial({ color });
    const green = material(0x578d53);
    const lit = new T.MeshStandardMaterial({ color: 0x789aad, emissive: 0xffc478 });
    const style = data.style === "auto" ? view.svg.getAttribute("data-city-look") || data.visual.theme : data.style;
    const floating = mode === "island";
    const space = mode === "planet" || /deck|space|sci.?fi/u.test(style);
    const fantasy = !space && (floating || /fantasy/u.test(style));
    const floor = material(space ? 0x29394d : fantasy ? 0xb4ae80 : 0x89aa7b);
    const road = material(space ? 0x435268 : fantasy ? 0xa69a82 : 0xaaa9aa);
    skyScene(view, width, depth, floating);
    const profile = /pixel/u.test(style) ? "pixel" : /bricks/u.test(style) ? "brick" : /modern|deck/u.test(style) ? "glass"
      : /fantasy/u.test(style) ? "spire" : "roof";
    const heights = new Map();
    const streets = [];
    const marking = space ? new T.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: .45 }) : material(0xf4eee2);
    const bark = material(0x805241);
    const door = material(0x594054);
    const lamp = new T.MeshStandardMaterial({ color: 0xffcb74, emissive: 0xffbc5b });
    const box = (w, h, d, p, paint, open) => {
      const object = mesh(view, new T.BoxGeometry(w, h, d), paint, p, open);
      object.castShadow = object.receiveShadow = true;
      return object;
    };
    const tree = (p, size, open) => {
      mesh(view, new T.CylinderGeometry(size * .07, size * .1, size * .65, 7), bark,
        p.clone().setY(p.y + size * .325), open).castShadow = true;
      for (let i = 0; i < 4; i++) {
        const angle = i * 2.4;
        mesh(view, new T.SphereGeometry(size * (i ? .31 : .42), 8, 6), green,
          p.clone().add(new T.Vector3(Math.cos(angle) * size * .2, size * (.91 - i * .08), Math.sin(angle) * size * .2)), open).castShadow = true;
      }
    };
    if (floating) {
      const outline = [[-dims.w, -dims.h], [2 * dims.w, -dims.h], [2 * dims.w, 2 * dims.h], [-dims.w, 2 * dims.h]];
      const rim = { outline, holes: [], altitude: -.025, area: dims.w * dims.h };
      const supports = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        supports.push({ x: u * dims.w, y: 0 }, { x: u * dims.w, y: dims.h },
          { x: 0, y: u * dims.h }, { x: dims.w, y: u * dims.h });
      }
      shapeIsland(T, rim, supports, 0);
      sculptIsland(view, rim, at, null, dims, 0, true);
    } else {
      box(width, 0.3, depth, new T.Vector3(0, -0.16, 0), floor);
      if (space) {
        for (let x = -width / 2; x < width / 2; x += cell) luminousLine(view, [new T.Vector3(x, -.005, -depth / 2), new T.Vector3(x, -.005, depth / 2)], 0x92b4cf, [.17, .17]);
        for (let z = -depth / 2; z < depth / 2; z += cell) luminousLine(view, [new T.Vector3(-width / 2, -.005, z), new T.Vector3(width / 2, -.005, z)], 0x92b4cf, [.17, .17]);
      }
      if (mode === "planet") {
        const base = mesh(view, new T.SphereGeometry(Math.hypot(width, depth) * 0.53, 38, 22), floor, new T.Vector3(0, -2.4, 0));
        base.scale.y = 0.23;
      }
    }
    const isWater = feature => /^(river|stream|pond|water|lake|ocean|coast|coastline|shore)$/u.test(feature.kind)
      || /穿城河道|清浅小溪|园林池塘|水景池|海滨岸线/u.test(feature.name);
    const waterFeatures = data.features.filter(isWater);
    // 海滨边缘与二维沙盘使用同一条十三点岸线。
    (data.visual.cityEdges || []).forEach((kind, side) => {
      if (kind !== "ocean") return;
      const { w, h } = dims;
      const length = side % 2 ? h : w;
      const turn = (x, y) => [[x, y], [w - y, x], [w - x, h - y], [y, h - x]][side];
      const rim = Array.from({ length: 13 }, (_, i) => turn(i * length / 12, 10 + (i * 17 + i * i) % 20));
      waterFeatures.push({ kind, shape: "polygon", points: [turn(0, 0), turn(length, 0), ...rim.reverse()] });
    });
    buildCityWater(view, waterFeatures, at, unit, cell, space, heights);

    const bridgeSpans = [];
    const bridgeDeck = data.features.some(feature => feature.kind === "bridge") ? material(space ? 0x607e94 : 0xb4a18a) : null;
    const bridgeGlass = space && bridgeDeck ? new T.MeshPhongMaterial({ color: 0x83d8ef, transparent: true, opacity: .42, depthWrite: false, shininess: 105 }) : null;
    for (const feature of data.features.filter(item => item.kind === "bridge")) {
      const points = feature.points.map(([x, y]) => at(x, y, .048));
      const breadth = Math.max(cell * .32, (Number(feature.width) || 20) * unit);
      const rail = space ? marking : bark;
      const open = feature.id ? current => current.openFeature?.(feature.id) : null;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], length = a.distanceTo(b);
        if (length < .001) continue;
        const along = b.clone().sub(a).normalize(), side = new T.Vector3(-along.z, 0, along.x);
        const yaw = -Math.atan2(along.z, along.x);
        const rise = Math.min(cell * .34, length * .26);
        const deckAt = t => a.clone().lerp(b, t).setY(.048 + Math.sin(Math.PI * t) * rise);
        bridgeSpans.push({ a, b, breadth });
        const before = view.stuff.children.length;
        const count = 12;
        for (let n = 0; n < count; n++) {
          const start = deckAt(n / count), end = deckAt((n + 1) / count);
          const tilt = Math.atan2(end.y - start.y, length / count);
          const mid = start.clone().lerp(end, .5);
          const deck = box(start.distanceTo(end) + .008, cell * .085, breadth, mid, bridgeDeck, open);
          deck.rotation.set(0, yaw, tilt, "YXZ");
          if (!space) {
            const thickness = cell * .14 * (1 - Math.sin(Math.PI * (n + .5) / count));
            const arch = box(length / count + .006, thickness + .026, breadth * .91,
              mid.clone().setY(mid.y - cell * .04 - thickness / 2), bridgeDeck, open);
            arch.rotation.copy(deck.rotation);
          }
          for (const sign of [-1, 1]) {
            const p = mid.clone().addScaledVector(side, sign * breadth * .48);
            const bar = box(start.distanceTo(end) + .008, cell * .043, cell * .035, p.clone().setY(p.y + cell * .24), rail, open);
            bar.rotation.copy(deck.rotation);
            if (bridgeGlass) {
              const pane = box(start.distanceTo(end) + .004, cell * .15, cell * .018, p.clone().setY(p.y + cell * .14), bridgeGlass, open);
              pane.rotation.copy(deck.rotation);
              pane.castShadow = false;
            }
          }
        }
        for (const t of [0, .25, .5, .75, 1]) for (const sign of [-1, 1]) {
          const p = deckAt(t).addScaledVector(side, sign * breadth * .48);
          const entrance = t === 0 || t === 1;
          const post = cell * (entrance ? .39 : .25);
          box(cell * .055, post, cell * .055, p.clone().setY(p.y + post / 2), space ? bridgeDeck : bark, open);
          if (entrance) {
            box(cell * .12, cell * .15, cell * .13, p.clone().setY(.04), bridgeDeck, open);
            mesh(view, new T.SphereGeometry(cell * .045, 8, 6), space ? marking : lamp, p.clone().setY(p.y + post), open);
          }
        }
        for (const part of view.stuff.children.slice(before)) part.userData.placeName = feature.name;
        if (i === Math.ceil((points.length - 1) / 2)) {
          if (feature.name) cityName(view, feature.name, deckAt(.5).setY(.048 + rise + cell * .54));
          heights.set(feature.id, .048 + rise);
        }
      }
    }
    if (!bridgeSpans.length) { bridgeDeck?.dispose(); bridgeGlass?.dispose(); }
    for (const feature of data.features) {
      if (feature.kind === "bridge" || isWater(feature)) continue;
      const points = feature.points.map(([x, y]) => at(x, y, 0.025));
      if (feature.shape === "polyline") {
        for (let i = 1; i < points.length; i++) {
          const start = points[i - 1], end = points[i];
          const segment = end.clone().sub(start);
          const squared = segment.lengthSq();
          if (squared < 1e-6) continue;
          const ranges = [];
          if (feature.kind === "road") for (const span of bridgeSpans) {
            const runs = [span.a, span.b].map(point => {
              const delta = point.clone().sub(start).setY(0);
              const t = delta.dot(segment) / squared;
              return Math.abs(delta.cross(segment).y) / Math.sqrt(squared) < span.breadth * .35 ? t : NaN;
            });
            if (runs.every(Number.isFinite) && Math.max(...runs) > 0 && Math.min(...runs) < 1) {
              ranges.push(runs.sort((a, b) => a - b).map(t => clamp(t, 0, 1)));
            }
          }
          ranges.sort((a, b) => a[0] - b[0]);
          let cursor = 0;
          const parts = [];
          for (const [from, to] of ranges) {
            if (from > cursor) parts.push([cursor, from]);
            cursor = Math.max(cursor, to);
          }
          if (cursor < 1) parts.push([cursor, 1]);
          for (const [from, to] of parts) {
          const a = start.clone().addScaledVector(segment, from), b = start.clone().addScaledVector(segment, to);
          const length = a.distanceTo(b), breadth = Math.max(.08, (Number(feature.width) || 12) * unit);
          if (length < .001) continue;
          const mid = a.clone().lerp(b, .5);
          const path = box(length, .045, breadth, mid, road);
          path.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
          const along = b.clone().sub(a).normalize(), side = new T.Vector3(-along.z, 0, along.x);
          if (feature.kind === "road") {
            streets.push({ a, b });
            if (space) for (const sign of [-1, 1]) {
              const shift = breadth * .39 * sign;
              luminousLine(view, [a.clone().addScaledVector(side, shift).setY(.055), b.clone().addScaledVector(side, shift).setY(.055)], 0x38bdf8, [.65, .65]);
            }
            else if (length > cell * 1.6) for (let stripe = -2; stripe <= 2; stripe++) {
              const p = a.clone().addScaledVector(along, cell * .42).addScaledVector(side, stripe * breadth * .17);
              box(cell * .18, .008, breadth * .095, p.setY(.052), marking).rotation.y = path.rotation.y;
            }
            if (length > cell * 3 && i % 2 === 1) {
              const litAt = mid.clone().addScaledVector(side, breadth * .57);
              box(.035, cell * .54, .035, litAt.clone().setY(cell * .27), bark);
              mesh(view, new T.SphereGeometry(cell * .062, 8, 6), lamp, litAt.clone().setY(cell * .55));
              const planted = a.clone().lerp(b, .72).addScaledVector(side, -breadth * .63).setY(0);
              const before = view.stuff.children.length;
              tree(planted, cell * .58);
              placeModel(view, "nature", /^tree_/u, i + streets.length, { point: planted, width: cell * .54,
                depth: cell * .54, height: cell * .78, rotation: i, preview: view.stuff.children.slice(before) });
            }
          }
          }
        }
      } else if (points.length >= 3) {
        const shape = new T.Shape(points.map(p => new T.Vector2(p.x, -p.z)));
        const land = mesh(view, new T.ShapeGeometry(shape).rotateX(-Math.PI / 2),
          material(/water|river|lake/u.test(feature.kind) ? 0x49a0bd : /plaza/u.test(feature.kind) ? 0xb9a797 : 0x77ae69), new T.Vector3(0, 0.04, 0));
        land.receiveShadow = true;
        const center = points.reduce((point, next) => point.addScaledVector(next, 1 / points.length), new T.Vector3());
        const park = /park|green|garden|forest|公园|绿地/u.test(`${feature.kind} ${feature.name}`);
        const plaza = /plaza|广场/u.test(`${feature.kind} ${feature.name}`);
        if (park || plaza) cityName(view, feature.name, center.clone().setY(cell * .6));
        if (park) {
          const outline = points.map(p => [p.x, p.z]);
          if (space && insideRim(center.x, center.z, outline)) {
            const size = Math.min(...points.map(p => p.distanceTo(center)));
            const dome = mesh(view, new T.SphereGeometry(size, 28, 14, 0, tau, 0, Math.PI / 2),
              new T.MeshPhongMaterial({ color: 0x9edfff, transparent: true, opacity: .18, depthWrite: false, shininess: 65, side: T.DoubleSide }), center.clone().setY(.045));
            dome.scale.y = .78;
          }
          for (let i = 0; i < Math.min(points.length, 6); i++) {
            const p = center.clone().lerp(points[i], .62).setY(.045);
            if (!insideRim(p.x, p.z, outline)) continue;
            const before = view.stuff.children.length;
            tree(p, cell * .63);
            placeModel(view, "nature", i === 0 ? /^rock_/u : i === 1 ? /^plant_bush/u : /^tree_/u, i,
              { point: p, width: cell * .68, depth: cell * .68, height: cell * .9, rotation: i, preview: view.stuff.children.slice(before) });
          }
        }
        if (plaza && insideRim(center.x, center.z, points.map(p => [p.x, p.z]))) {
          const before = view.stuff.children.length;
          const water = material(0x56b6ce);
          mesh(view, new T.CylinderGeometry(cell * .27, cell * .29, cell * .12, 20), marking, center.clone().setY(.09));
          mesh(view, new T.CylinderGeometry(cell * .229, cell * .229, .02, 20), water, center.clone().setY(.09 + cell * .06));
          mesh(view, new T.CylinderGeometry(cell * .018, cell * .047, cell * .32, 10), water, center.clone().setY(.09 + cell * .18));
          placeModel(view, "fantasy", /^fountain-/u, points.length, { point: center.clone().setY(.045), width: cell * .62,
            depth: cell * .62, height: cell * .66, rotation: 0, preview: view.stuff.children.slice(before) });
        }
      }
    }
    const palette = [0xc6a188, 0xa2b9cd, 0xd7b879, 0xc98d88, 0xa89bca];
    data.buildings.forEach(({ b, cells, lay }, index) => {
      if (!cells.length) return;
      const open = current => current.open(b.id);
      const label = `${b.name} ${b.type || ""}`;
      const sceneKind = /沙滩|beach/iu.test(label) ? "beach" : /栈道|boardwalk/iu.test(label) ? "walk"
        : /露天舞台|open.air stage/iu.test(label) ? "stage" : /纪念园|memorial/iu.test(label) ? "memorial"
        : /水果摊|fruit stall/iu.test(label) ? "stall" : /灯塔|lighthouse/iu.test(label) ? "light"
        : /公园|绿地|花园|\bpark\b/iu.test(label) && !/穹顶/u.test(label) ? "park" : "";
      if (sceneKind) {
        const beforeScene = view.stuff.children.length;
        const deck = material(sceneKind === "beach" ? 0xdcc18a : /park|memorial/.test(sceneKind) ? 0x75925a : 0x9c714d);
        const cloth = ["beach", "stage", "stall", "light"].includes(sceneKind) ? material(0xc15e49) : null;
        const ivory = ["stall", "memorial", "light"].includes(sceneKind) ? material(0xe9dbba) : null;
        for (const [x, y] of cells) {
          const p = at((x + .5) * step, (y + .5) * step, .04 * cell);
          box(cell * .98, cell * .08, cell * .98, p, deck, open);
          if (sceneKind === "walk") {
            for (const z of [-.42, .42]) box(cell, cell * .08, cell * .06, p.clone().add(new T.Vector3(0, cell * .24, z * cell)), bark, open);
          } else if (sceneKind === "park" || sceneKind === "memorial") {
            const beforeTree = view.stuff.children.length;
            const planted = p.clone().setY(.08 * cell);
            tree(planted, cell * .56, open);
            if (sceneKind === "park") {
              placeModel(view, "nature", /^tree_/u, index, { point: planted, width: cell * .68,
                depth: cell * .68, height: cell * .74, rotation: index, name: b.name, open,
                preview: view.stuff.children.slice(beforeTree) });
            }
          }
        }
        const [px, py] = cells[Math.floor(cells.length / 2)] || [lay.x, lay.y];
        const p = at((px + .5) * step, (py + .5) * step, 0);
        const part = (geometry, paint, y) => mesh(view, geometry, paint, p.clone().setY(cell * y), open);
        let top = .65;
        if (sceneKind === "beach") {
          part(new T.CylinderGeometry(cell * .025, cell * .025, cell * .53, 8), bark, .32);
          part(new T.ConeGeometry(cell * .34, cell * .16, 10), cloth, .64);
        } else if (sceneKind === "stage" || sceneKind === "stall") {
          const stage = sceneKind === "stage";
          box(cell * .82, cell * .17, cell * .65, p.clone().setY(cell * (stage ? .15 : .3)), stage ? deck : ivory, open);
          for (const x of [-.37, .37]) box(cell * .055, cell * .65, cell * .055, p.clone().add(new T.Vector3(x * cell, cell * .38, -.23 * cell)), bark, open);
          if (stage) box(cell * .80, cell * .48, cell * .06, p.clone().add(new T.Vector3(0, cell * .45, -.28 * cell)), cloth, open);
          else {
            for (let i = 0; i < 6; i++) box(cell * .14, cell * .065, cell * .61, p.clone().add(new T.Vector3((i - 2.5) * .14 * cell, cell * .72, 0)), i % 2 ? cloth : ivory, open);
            for (let i = 0; i < 4; i++) mesh(view, new T.SphereGeometry(cell * .065, 8, 6), i % 2 ? cloth : material(0xde9b45), p.clone().add(new T.Vector3((i - 1.5) * cell * .16, cell * .43, cell * .1)), open);
          }
          top = .78;
        } else if (sceneKind === "memorial") {
          part(new T.CylinderGeometry(cell * .24, cell * .29, cell * .16, 8), ivory, .16);
          part(new T.CylinderGeometry(cell * .07, cell * .16, cell * .55, 4), ivory, .47);
          top = .8;
        } else if (sceneKind === "light") {
          for (let i = 0; i < 4; i++) part(new T.CylinderGeometry(cell * (.24 - i * .025), cell * (.265 - i * .025), cell * .31, 14), i % 2 ? cloth : ivory, .22 + i * .31);
          part(new T.CylinderGeometry(cell * .145, cell * .145, cell * .19, 10), lamp, 1.39);
          part(new T.ConeGeometry(cell * .24, cell * .24, 12), cloth, 1.59);
          top = 1.72;
        }
        for (const object of view.stuff.children.slice(beforeScene)) object.traverse(piece => {
          if (piece.isMesh) piece.userData.placeName = b.name;
        });
        heights.set(b.id, cell * top);
        if (data.isLandmark?.(b) || sceneKind !== "walk") cityName(view, b.name, p.clone().setY(cell * (top + .16)));
        return;
      }
      const landmark = data.isLandmark?.(b);
      const small = /摊|小店|书店|咖啡|诊所|公园|栈道|沙滩/u.test(label);
      const tall = !small && /市政厅|大厦|塔|中心|枢纽|服务区|广场/u.test(label);
      const commercial = !small && (tall || /商业|商店|办公|酒店|商场|餐厅|公司|市场|医院|学校|图书馆|博物馆/u.test(label));
      const before = view.stuff.children.length;
      const height = cell * (small ? .8 : (b.is_ambient ? 0.88 : 1.7) + index % 4 * 0.24);
      heights.set(b.id, height);
      const wall = material(profile === "glass" ? 0x4c7996 : fantasy ? [0xd6bd95, 0xb69470, 0xd9ceb6][index % 3] : palette[index % palette.length]);
      const roof = material(profile === "brick" ? 0xd64b4d : profile === "pixel" ? 0x567fad : fantasy ? 0x96583f : 0x795b68);
      const occupied = new Set(cells.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of cells) {
        const p = at((x + 0.5) * step, (y + 0.5) * step, height / 2);
        box(cell * 0.97, height, cell * 0.97, p, wall, open);
        const top = p.clone().setY(height);
        if (profile === "brick") {
          for (const a of [-0.23, 0.23]) for (const c of [-0.23, 0.23]) {
            mesh(view, new T.CylinderGeometry(cell * 0.11, cell * 0.11, cell * 0.12, 10), roof,
              top.clone().add(new T.Vector3(a * cell, cell * 0.06, c * cell)), open);
          }
        } else if (!space) {
          const rise = cell * (fantasy ? .32 + index % 3 * .12 : .44);
          const cap = mesh(view, new T.ConeGeometry(cell * .7, rise, 4), roof, top.clone().setY(height + rise / 2), open);
          cap.rotation.y = Math.PI / 4;
        } else {
          const cap = mesh(view, new T.SphereGeometry(cell * .43, 12, 8, 0, tau, 0, Math.PI / 2), roof, top, open);
          cap.scale.y = .56;
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (occupied.has(`${x + dx},${y + dy}`)) continue;
          box(dx ? .028 : cell * .23, cell * .28, dy ? .028 : cell * .23,
            p.clone().setY(cell * .14).add(new T.Vector3(dx * cell * .49, 0, dy * cell * .49)), door, open);
          for (let h = cell * 0.38; h < height - cell * 0.1; h += cell * 0.47) {
            box(dx ? 0.024 : cell * 0.44, cell * 0.17, dy ? 0.024 : cell * 0.44,
              p.clone().setY(h).add(new T.Vector3(dx * cell * 0.492, 0, dy * cell * 0.492)), lit, open);
          }
        }
      }
      const center = at((lay.x + lay.w / 2) * step, (lay.y + lay.h / 2) * step, height);
      if (fantasy && /风车/u.test(label)) {
        const blades = new T.Group();
        blades.position.copy(center).add(new T.Vector3(0, cell * 0.5, cell * 0.5));
        view.stuff.add(blades);
        for (let i = 0; i < 4; i++) {
          const angle = i * Math.PI / 2;
          const blade = new T.Mesh(new T.BoxGeometry(cell * 0.16, cell * 0.75, cell * 0.08), roof);
          blade.position.set(-Math.sin(angle) * cell * 0.44, Math.cos(angle) * cell * 0.44, 0);
          blade.rotation.z = angle;
          blades.add(blade);
        }
        view.effects.push(time => { blades.rotation.z = time * 0.45; });
      } else if (mode === "island" && /空艇|泊位/u.test(label)) {
        const ship = mesh(view, new T.SphereGeometry(cell * 0.48, 16, 10), material(0xeeb671), center.clone().setY(height + cell * 0.52), open);
        ship.scale.set(2.4, 0.55, 0.8);
      } else if (space) {
        const glow = new T.MeshBasicMaterial({ color: 0x7be6ff, transparent: true, opacity: 0.58, depthWrite: false });
        const size = cell * Math.max(0.7, Math.min(lay.w, lay.h) * 0.65);
        if (/穹顶/u.test(label)) {
          for (let i = 0; i < 7; i++) {
            const angle = i * 2.4;
            mesh(view, new T.IcosahedronGeometry(size * 0.13, 0), green,
              center.clone().add(new T.Vector3(Math.cos(angle) * size * 0.58, size * 0.16, Math.sin(angle) * size * 0.58)), open);
          }
          mesh(view, new T.SphereGeometry(size, 24, 12, 0, tau, 0, Math.PI / 2), glow, center, open);
        } else if (/聚变/u.test(label)) {
          mesh(view, new T.IcosahedronGeometry(size * 0.6, 1), glow, center.clone().setY(height + size * 0.8), open);
        } else if (/电梯/u.test(label)) {
          mesh(view, new T.CylinderGeometry(0.06, 0.22, 8, 12), glow, center.clone().setY(height + 4), open);
        } else if (/港/u.test(label)) {
          mesh(view, new T.CylinderGeometry(size, size, 0.2, 6), glow, center, open);
        }
        if (!/穹顶|聚变|电梯|港/u.test(label)) glow.dispose();
      }
      const preview = view.stuff.children.slice(before);
      const bounds = new T.Box3();
      for (const piece of preview) {
        bounds.expandByObject(piece);
        piece.traverse(object => {
          if (object.isMesh) {
            if (!object.userData.open) { object.userData.open = open; view.picks.push(object); }
            object.userData.placeName = b.name;
          }
        });
      }
      const roofPoint = new T.Vector3(center.x, (bounds.isEmpty() ? height : bounds.max.y) + cell * .16, center.z);
      heights.set(b.id, roofPoint.y - cell * .16);
      if (landmark) cityName(view, b.name, roofPoint);
      if (cells.length !== lay.w * lay.h || !cells.length || (space && /穹顶|电梯|聚变/u.test(label))) return;
      let rotation = 0, nearest = Infinity;
      for (const { a, b: end } of streets) {
        const segment = end.clone().sub(a);
        const offset = center.clone().setY(a.y).sub(a);
        const position = a.clone().addScaledVector(segment, clamp(offset.dot(segment) / segment.lengthSq(), 0, 1)).sub(center);
        const distance = position.lengthSq();
        if (distance < nearest) { nearest = distance; rotation = Math.atan2(position.x, position.z); }
      }
      const ornament = fantasy && (/风车/u.test(label) ? /^windmill/u : /水车|磨坊/u.test(label) ? /^watermill/u : /喷泉/u.test(label) ? /^fountain-/u : null);
      const useShop = commercial || fantasy && !small && index % 4 === 0;
      const category = space ? "space" : ornament ? "fantasy" : useShop ? "commercial" : "suburban";
      const pattern = space ? (/飞船|港|泊位/u.test(label) ? /^craft_/u
        : /雷达|天线/u.test(label) ? /^satelliteDish/u : /停机坪|平台/u.test(label) ? /^platform_large/u : /^hangar_/u)
        : ornament || (useShop ? (!fantasy && tall ? /^building-skyscraper-/u : /^building-[a-n]\.glb$/u) : /^building-type-/u);
      if (pattern) placeModel(view, category, pattern, index, { point: center.clone().setY(0), width: lay.w * cell * .94,
        depth: lay.h * cell * .94, height: Math.max(cell * .9, roofPoint.y), rotation, preview, name: b.name, open, warm: fantasy && !ornament,
        ready: top => { roofPoint.y = top + cell * .16; heights.set(b.id, top); } });
    });
    // 在异步模型挂载前统计程序化场景的引用，共享资源仅在最后一次替换时释放。
    const uses = view.stuff.previewUses = new WeakMap();
    view.stuff.traverse(piece => {
      for (const resource of [piece.geometry, ...[].concat(piece.material || [])]) {
        if (resource) uses.set(resource, (uses.get(resource) || 0) + 1);
      }
    });
    view.windows.push(lit, lamp);
    for (const paint of [floor, road, green, lit, marking, bark, door, lamp]) {
      if (!view.stuff.children.some(object => object.material === paint)) paint.dispose();
    }
    view.anchor = (x, y, lift = 0, place) => at(x, y, (heights.get(place) || 0) + lift);
    view.globe = false;
  }

  function setPeople(view, people) {
    const hasCarrier = people.some(item => item.place === "studio-travel");
    const baseRef = hasCarrier ? studioImageRef("residence_icon_ref") : "";
    const baseName = hasCarrier ? pack.pack_meta.base_name || "移动基地" : "";
    const stamp = JSON.stringify([baseRef, baseName, people.map(({ x, y, place, label, glyph, extra }) => [x, y, place, label, glyph, extra])]);
    if (stamp === view.attendanceStamp) return;
    view.attendanceStamp = stamp;
    for (const { button } of view.badges || []) view.observer.unobserve(button);
    view.overlay.replaceChildren();
    view.badges = people.map((item, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "studio-spatial-person";
      button.title = item.label;
      button.setAttribute("aria-label", item.label);
      const face = document.createElement("span");
      face.className = "studio-person-avatar";
      face.textContent = item.glyph;
      button.append(face);
      const carrier = item.place === "studio-travel";
      if (carrier) {
        button.classList.add("studio-spatial-carrier");
        const caption = document.createElement("span");
        caption.textContent = baseName;
        button.append(caption);
        if (view.data.scope === "world") {
          const emblem = document.createElementNS(view.svg.namespaceURI, "svg");
          emblem.setAttribute("viewBox", "-16 -16 32 32");
          window.LivingWorldMapStyles.drawNodeEmblem(emblem, 0, 0, 1, view.data.mode, "#c5edff");
          face.replaceChildren(emblem);
        }
      }
      (carrier && baseRef ? studioImageSrc(baseRef) : item.source)?.then(src => {
        if (!src || !face.isConnected) return;
        const img = document.createElement("img");
        img.alt = "";
        img.onload = () => face.replaceChildren(img);
        img.src = src;
      });
      if (item.extra > 0) {
        const count = document.createElement("small");
        count.textContent = `+${item.extra}`;
        button.append(count);
      }
      button.onclick = () => view.data.people[index]?.onOpen();
      view.overlay.append(button);
      const badge = { button, point: view.anchor(item.x, item.y, 0.51, item.place), rim: view.findIsland?.(item.x, item.y), w: 0, h: 0, extra: item.extra };
      view.sizes.set(button, badge);
      view.observer.observe(button);
      return badge;
    });
  }

  function setPlaces(view, data) {
    // 与 2D 地图共用草稿城市、徽标画法和上传图片解析器。
    const cities = new Map((pack.world_config.cities || []).map(city => [city.name, city]));
    const degree = getDegreeMap();
    const presence = studioPresence();
    for (const mark of view.places) {
      const { name, capital } = data.nodes[mark.index];
      const city = cities.get(name);
      const ref = String(city?.image_ref || "").trim();
      const source = /^(?:data|blob|javascript):/iu.test(ref) ? "" : ref;
      const mobile = Boolean(city?.is_mobile);
      mark.name = name;
      mark.rank = !presence.cruising && presence.city === name ? 3 : capital ? 2 : degree[name] >= 3 ? 1 : 0;
      const stamp = JSON.stringify([name, capital, mobile, source]);
      if (stamp === mark.stamp) continue;
      mark.stamp = stamp;
      const { label } = mark;
      const art = document.createElement("span");
      art.className = "studio-spatial-place-art";
      const emblem = document.createElementNS(view.svg.namespaceURI, "svg");
      emblem.setAttribute("viewBox", "-20 -20 40 40");
      window.LivingWorldMapStyles.drawNodeEmblem(emblem, 0, 0, 1.15, data.mode, capital ? "#ffe2a1" : "#c5edff");
      art.append(emblem);
      if (source) studioImageSrc(source).then(src => {
        if (!src || !art.isConnected) return;
        const image = document.createElement("img");
        image.alt = "";
        image.onload = () => {
          emblem.style.visibility = "hidden";
          art.insertBefore(image, emblem.nextSibling);
        };
        image.src = src;
      });
      if (capital || mobile) {
        const flags = document.createElementNS(view.svg.namespaceURI, "svg");
        flags.setAttribute("viewBox", "-20 -20 40 40");
        flags.innerHTML = (capital ? '<path d="M-19-17l4 2 3-4 3 4 4-2-2 8h-10Z" fill="#ffd779" stroke="#523617"/>' : "")
          + (mobile ? '<ellipse cx="11" cy="10" rx="8" ry="3.5" transform="rotate(-32 11 10)" fill="none" stroke="#77e8ff" stroke-width="1.6"/><circle cx="16" cy="6" r="2" fill="#c6fbff"/>' : "");
        art.append(flags);
      }
      const caption = document.createElement("span");
      caption.textContent = name;
      label.replaceChildren(art, caption);
    }
    view.placeOrder = view.places.slice();
  }

  function layout(view, data) {
    view.data = data;
    const customBackdrop = data.scope === "world" ? getBackdropState(data) : null;
    const structure = data.scope === "world" ? [data.surface.revision, data.visual.season, data.nodes.map(({ x, y, name, capital }) => [x, y, name, capital]), data.routes, relief, data.territory?.revision, data.territory?.mode, data.territory?.regions.map(region => [region.name, region.color, region.anchor, region.labelScale]), data.backdrop?.url, data.backdrop?.mode, data.backdrop?.reliefGain, Boolean(customBackdrop?.image)]
      : [data.name, data.style, data.visual.cityEdges, data.buildings.map(({ b, lay, cells }) => [b.id, b.name, b.type, b.is_ambient, lay, cells]), data.features];
    if (data.scope === "world") structure.push(Boolean(customBackdrop?.field), window.pack?.pack_meta?.polar_ice_range ?? .4);
    const identity = JSON.stringify([data.scope, data.name, data.mode, data.visual.theme, data.dims, data.scope === "world" && data.mode === "city" && relief]);
    const signature = JSON.stringify([identity, structure]);
    if (signature !== view.signature) {
      view.signature = signature;
      cancelAnimationFrame(view.frame);
      clearScene(view);
      view.attendanceStamp = null;
      view.scene.background = new view.T.Color(data.mode === "island" ? 0x567999 : 0x080f22);
      if (data.scope === "world") buildWorld(view, data);
      else buildCity(view, data);
      view.renderer.shadowMap.enabled = data.scope === "city";
      view.sun.castShadow = data.scope === "city";
      if (!view.sun.castShadow && view.sun.shadow.map) {
        view.sun.shadow.map.dispose();
        view.sun.shadow.map = null;
      }
      Object.assign(view.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, far: 70 });
      view.sun.shadow.camera.updateProjectionMatrix();
      view.sun.shadow.mapSize.set(1024, 1024);
      view.sun.shadow.normalBias = 0.03;
      view.visibility();
    }
    if (identity !== view.identity) {
      view.identity = identity;
      if (view.globe) view.camera.position.copy(view.globeFocus);
      else if (view.spin) view.camera.position.set(9.5, 23, 24);
      else view.camera.position.set(14, 16, 21);
      view.controls.target.set(0, 0, 0);
      view.controls.minDistance = view.globe ? 6.35 : 1.7;
      view.controls.update();
      view.tools.replaceChildren();
      if (data.scope === "world" && data.mode === "city") {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.textContent = relief ? "3D 球体" : "3D 浮雕沙盘";
        toggle.onclick = () => { relief = !relief; layout(view, view.data); };
        view.tools.append(toggle);
      }
      {
        const toggle = document.createElement("button");
        toggle.type = "button";
        const world = data.scope === "world";
        toggle.textContent = world ? "节点图标" : "地标名";
        toggle.setAttribute("aria-pressed", String(world ? showPlaces : showLandmarks));
        toggle.onclick = () => {
          if (world) {
            showPlaces = !showPlaces;
            view.overPlace = null;
            view.names.hidden = !showPlaces;
          } else showLandmarks = !showLandmarks;
          toggle.setAttribute("aria-pressed", String(world ? showPlaces : showLandmarks));
        };
        view.names.hidden = world && !showPlaces;
        view.tools.append(toggle);
      }
      const hint = document.createElement("span");
      hint.className = "hint";
      const mode = document.createElement("button");
      mode.type = "button";
      mode.setAttribute("aria-label", "切换左键平移模式");
      const syncMode = () => {
        mode.textContent = view.panMode ? "平移 / 旋转" : "旋转 / 平移";
        mode.setAttribute("aria-pressed", String(Boolean(view.panMode)));
        hint.textContent = view.panMode ? "左键平移 · 滚轮缩放" : "左键旋转 · 中键/Shift平移 · 滚轮缩放";
      };
      mode.onclick = () => { view.panMode = !view.panMode; syncMode(); };
      syncMode();
      view.tools.append(mode, hint);
    }
    setPeople(view, data.people || []);
    if (data.scope === "world") setPlaces(view, data);
  }

  function projectPlaces(view, width, height, projected, occupied) {
    const { camera, placeOrder, overPlace } = view;
    const closeUp = camera.position.distanceTo(view.controls.target) < (view.globe ? 11 : 17);
    const tools = view.toolSize;
    const { offsetLeft: left, offsetTop: top } = view.tools;
    occupied.push({ left, right: left + tools.w, top, bottom: top + tools.h });
    for (const mark of placeOrder) {
      mark.score = mark === overPlace || mark.label === document.activeElement ? 8
        : mark.name === detailCityName || mark.name === selectedCity ? 7 : mark.rank;
    }
    placeOrder.sort((a, b) => b.score - a.score || a.index - b.index);
    // 缩近后缩小安全间距并增加错位位置，始终为头像和工具条保留空间。
    for (const mark of placeOrder) {
      const { foot, tip, label, w, h, score } = mark;
      let fit = false;
      if (w && h && (!view.globe || foot.dot(camera.position) > foot.lengthSq())) {
        projected.setFromMatrixPosition(tip.matrixWorld).project(camera);
        if (Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && Math.abs(projected.z) < 1) {
          const x = (projected.x + 1) * width / 2;
          const y = (1 - projected.y) * height / 2;
          const pad = closeUp ? 2 : 4;
          const half = w / 2 + pad;
          const tries = score === 8 ? 18 : closeUp || score >= 2 ? 12 : score === 1 ? 6 : 3;
          for (let i = 0; i < tries; i++) {
            const lane = i % 3;
            const row = Math.floor(i / 3);
            const shift = row < 2 ? Math.min(w / 2, 26) : Math.min(w / 2 + 12, 64);
            const atX = clamp(x + (lane === 0 ? 0 : (lane === 1 ? -shift : shift)), half, width - half);
            const raised = y - 5 - row * (h + 4);
            const atY = row >= 3 || raised - h - pad < 0 ? y + h + 5 + (row % 3) * (h + 4) : raised;
            const left = atX - half, right = atX + half, top = atY - h - pad, bottom = atY + pad;
            if (left < 0 || right > width || top < 0 || bottom > height ||
              occupied.some(rect => left < rect.right && right > rect.left && top < rect.bottom && bottom > rect.top)) continue;
            occupied.push({ left, right, top, bottom });
            label.style.transform = `translate3d(${Math.round(atX - w / 2)}px,${Math.round(atY - h)}px,0)`;
            fit = true;
            break;
          }
        }
      }
      label.style.visibility = fit ? "visible" : "hidden";
    }
  }

  function animate(view, now) {
    if (active !== view || document.hidden) return;
    if (!view.svg.clientWidth || !view.svg.clientHeight) { stop(); return; }
    const { camera, sun, renderer, controls, scene } = view;
    const step = view.tickAt == null ? 1 / 60 : clamp((now - view.tickAt) / 1000, 0, 0.05);
    view.tickAt = now;
    if (!view.lightAt || now - view.lightAt > 600) {
      view.lightAt = now;
      const visual = window.LivingWorldStudioMapEngine.getVisualState();
      const angle = (visual.hour - 6) / 24 * tau;
      view.night = visual.light.night;
      view.sunset = Math.exp(-((Math.sin(angle) * 3.4) ** 2));
      if (view.globe) sun.position.set(7, Math.sin(angle) * 17, -Math.cos(angle) * 19);
      else sun.position.set(Math.cos(angle) * 19, Math.max(.35, Math.sin(angle)) * 17, 7);
      const cityLight = view.data.scope === "city";
      sun.intensity = view.globe ? 1.62 : .14 + (1 - visual.light.night) * (cityLight ? .76 : 1.34);
      view.fill.intensity = view.globe ? .44 : cityLight ? .29 + (1 - visual.light.night) * .18 : .57 + (1 - visual.light.night) * .44;
      sun.color.setHex(view.globe ? 0xffe6ba : visual.light.night > .65 ? 0xa2c8ff : view.sunset > .55 ? 0xffbd83 : 0xffecd4);
      for (const material of view.windows) material.emissiveIntensity = visual.light.night * 1.35;
    }
    for (const effect of view.effects) effect(now / 1000, step);
    controls.update();
    renderer.render(scene, camera);
    const width = view.host.clientWidth, height = view.host.clientHeight;
    const projected = view.projected ||= new view.T.Vector3();
    const placed = [];
    for (const { label, point } of view.landmarks) {
      projected.copy(point).project(camera);
      if (!showLandmarks || Math.abs(projected.x) >= 1 || Math.abs(projected.y) >= 1 || Math.abs(projected.z) >= 1) {
        label.style.visibility = "hidden";
        continue;
      }
      label.hidden = false;
      const x = (projected.x + 1) * width / 2, y = (1 - projected.y) * height / 2;
      const half = label.offsetWidth / 2 + 5, line = label.offsetHeight + 4;
      const left = x - half, right = x + half;
      let fit = false;
      for (let i = 0; i < 3; i++) {
        const bottom = y - i * line, top = bottom - line;
        if (left < 0 || right > width || top < 0 || bottom > height ||
          placed.some(r => left < r.right && right > r.left && top < r.bottom && bottom > r.top)) continue;
        placed.push({ left, right, top, bottom });
        label.style.left = `${x}px`;
        label.style.top = `${bottom}px`;
        fit = true;
        break;
      }
      label.style.visibility = fit ? "visible" : "hidden";
    }
    const showWorldPlaces = showPlaces && view.data.scope === "world";
    const occupied = showWorldPlaces ? [] : null;
    for (const { button, point, rim, w, h, extra } of view.badges) {
      projected.copy(point);
      if (rim?.group) projected.y += rim.group.position.y - rim.altitude;
      if (view.spin) projected.applyMatrix4(view.spin.matrixWorld);
      projected.project(camera);
      const seen = (!view.globe || point.dot(camera.position) > point.lengthSq() * 0.94)
        && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1 && Math.abs(projected.z) < 1;
      button.hidden = !seen;
      if (seen) {
        const x = (projected.x + 1) * width / 2;
        let y = (1 - projected.y) * height / 2;
        if (occupied && w && h) {
          const rect = { left: x - w / 2 - 3, right: x + w / 2 + (extra ? 21 : 3),
            top: y - h / 2 - (extra ? 8 : 3), bottom: y + h / 2 + 3 };
          if (button.classList.contains("studio-spatial-carrier")) {
            for (let i = 0; i < 3; i++) {
              const clash = occupied.find(other => rect.left < other.right && rect.right > other.left && rect.top < other.bottom && rect.bottom > other.top);
              if (!clash || clash.bottom + 2 + rect.bottom - rect.top > height) break;
              const gap = clash.bottom + 2 - rect.top;
              y += gap;
              rect.top += gap;
              rect.bottom += gap;
            }
          }
          occupied.push(rect);
        }
        button.style.left = `${x}px`;
        button.style.top = `${y}px`;
      }
    }
    if (showWorldPlaces) projectPlaces(view, width, height, projected, occupied);
    view.frame = requestAnimationFrame(time => animate(view, time));
  }

  function update(svg, data) {
    if (data.editing) {
      fallback("编辑地图时已切回高清 2D，完成后可重新选择 3D 立体。");
      return;
    }
    if (active?.svg === svg) {
      try { layout(active, data); }
      catch (error) { console.warn("更新 3D 地图失败", error); fallback("3D 地图无法更新，已切回高清地图。"); }
      return;
    }
    if (pending?.svg === svg) { pending.data = data; return; }
    stop();
    const request = pending = { svg, data };
    if (!libraries) {
      libraries = (async () => {
        if (!window.THREE) await loadScript(entry.dataset.three);
        if (!window.THREE?.OrbitControls) await loadScript(entry.dataset.orbit);
        if (!window.THREE?.OrbitControls) throw new Error("3D 控制组件不可用");
      })().catch(error => { libraries = null; throw error; });
    }
    libraries.then(() => {
      if (pending !== request) return;
      if (!svg.clientWidth || !svg.clientHeight) { pending = null; return; }
      pending = null;
      const view = createView(svg);
      layout(view, request.data);
      view.visibility();
    }).catch(error => {
      if (pending !== request && active?.svg !== svg && (pending || active)) return;
      if (window.LivingWorldStudioMapEngine.getMapQuality() !== "3d") return;
      console.warn("启动 3D 地图失败", error);
      fallback("当前浏览器无法启动 3D 地图，请检查 WebGL 支持。已切回高清地图。");
    });
  }

  window.LivingWorldStudioSpatial = { update, stop };
})();