// ---------- views/world-studio/floor_editor.js ----------
(function () {
  "use strict";

  const CELL = 34;
  const DEF_COLS = 16, DEF_ROWS = 12, MIN_COLS = 6, MAX_COLS = 64, MIN_ROWS = 4, MAX_ROWS = 48;
  const labelPercents = { room: 100, corridor: 100, furniture: 100 };
  function readLabelPreference(name) {
    try { return window.localStorage.getItem(name); }
    catch (_) { return null; }
  }

  function writeLabelPreference(name, value) {
    try { window.localStorage.setItem(name, value); }
    catch (_) {}
  }

  const labelDragPreference = "lw_floor_label_drag";
  let allowLockedLabelDrag = readLabelPreference(labelDragPreference) !== "0";
  const initializedLabelPercents = new Set();
  const labelLimits = { label_scale: [.6, 2.4], label_rx: [0, 1], label_ry: [0, 1] };
  const ROOM_DOOR_ARC_RADIUS = 13;
  let redrawFloorLabels, floorLabelFrame;
  let layoutLocked = true;
  let lastEditableRoomClick = null;
  let floorInteractionBinding;
  const ROOM_DEF_COLS = 12, ROOM_DEF_ROWS = 10;

  const TILE_PATTERNS = {
    solid:    { label: "纯色", render: null },
    grid:     { label: "方砖", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1;
      for (let x = 20; x < w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 20; y < h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }},
    large_grid: { label: "大方砖", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1.5;
      for (let x = 40; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 40; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }},
    brick:    { label: "错缝砖", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 0.8;
      for (let y = 0; y < h; y += 12) {
        const offset = ((y / 12) % 2) * 18;
        for (let x = -18 + offset; x < w; x += 36) ctx.strokeRect(x, y, 36, 12);
      }
    }},
    herringbone: { label: "人字纹", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 0.8;
      const bw = 14, bl = 28;
      for (let row = -1; row * bl < h + bl; row += 1) {
        for (let col = -1; col * bw * 2 < w + bw * 2; col += 1) {
          const ox = col * bw * 2, oy = row * bl;
          ctx.strokeRect(ox, oy, bw, bl);
          ctx.strokeRect(ox + bw, oy + bl / 2, bw, bl);
        }
      }
    }},
    checker:  { label: "棋盘格", render: (ctx, w, h, base, line) => {
      const size = 24;
      for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) {
        ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? base : line;
        ctx.fillRect(x, y, size, size);
      }
    }},
    diamond:  { label: "菱形格", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 0.8;
      const s = 20;
      for (let row = -1; row * s < h + s; row += 1) {
        for (let col = -1; col * s < w + s; col += 1) {
          const cx = col * s + (row % 2) * (s / 2), cy = row * s;
          ctx.beginPath(); ctx.moveTo(cx, cy - s / 2);
          ctx.lineTo(cx + s / 2, cy); ctx.lineTo(cx, cy + s / 2);
          ctx.lineTo(cx - s / 2, cy); ctx.closePath(); ctx.stroke();
        }
      }
    }},
    hexagon:  { label: "六角砖", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 0.8;
      const size = 16;
      for (let y = -size; y < h + size; y += size * 1.5) {
        for (let x = -size; x < w + size; x += size * Math.sqrt(3)) {
          const ox = x + ((y / (size * 1.5)) % 2) * size * Math.sqrt(3) / 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 3 * i;
            const px = ox + size * Math.cos(a), py = y + size * Math.sin(a);
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.stroke();
        }
      }
    }},
    wood:     { label: "木板", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1.4;
      const plankH = 50;
      const seed = 12345; // 固定种子，伪随机但确定
      let rng = seed;
      const pseudo = () => {
        rng = (rng * 9301 + 49297) % 233280;
        return rng / 233280;
      };
      for (let y = 0; y < h; y += plankH) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        const splits = Math.floor(pseudo() * 3) + 2;
        for (let i = 0; i < splits; i++) {
          const x = pseudo() * w;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(h, y + plankH)); ctx.stroke();
        }
      }
    }},
    parquet:  { label: "人字木地板", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1;
      const bw = 32, bh = 16; // 32x16 木板，人字纹排列
      for (let row = 0; row * bh < h; row += 1) {
        for (let col = 0; col * bw < w; col += 1) {
          const isEven = (row % 2) === 0;
          if (isEven) {
            ctx.strokeRect(col * bw, row * bh, bw, bh);
          } else {
            const x = col * bw - bw / 2;
            ctx.strokeRect(x, row * bh, bw, bh);
          }
        }
      }
    }},
    terrazzo: { label: "水磨石", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = line;
      let seed = 54321;
      const pseudo = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      for (let i = 0; i < 100; i++) {
        const x = pseudo() * w, y = pseudo() * h, r = pseudo() * 2.5 + 0.8;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
    }},
    marble:   { label: "大理石纹", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.6;
      // 规则的大理石网纹 — 平行波纹
      for (let y = 0; y < h; y += 12) {
        ctx.beginPath();
        for (let x = -10; x < w + 20; x += 3) {
          const offset = Math.sin(y / 8 + x / 20) * 3;
          if (x === -10) ctx.moveTo(x, y + offset);
          else ctx.lineTo(x, y + offset);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }},
    concrete: { label: "水泥地", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1.2;
      for (let x = 60; x < w; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 60; y < h; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    }},
    stone:    { label: "石板路", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1;
      // 确定性的石板排列 — 分块放置不规则矩形
      let seed = 99999;
      const pseudo = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      const blocks = [[0,0,45,25],[45,0,35,25],[80,0,60,25],[0,25,55,22],[55,25,75,22],[0,47,36,25],[36,47,50,25],[86,47,50,25]];
      blocks.forEach(([x, y, sw, sh]) => {
        ctx.strokeRect(x, y, sw, sh);
      });
    }},
    tatami:   { label: "榻榻米", render: (ctx, w, h, base, line) => {
      ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = line; ctx.lineWidth = 1;
      const tw = 48, th = 24;
      for (let row = 0; row * th < h; row += 1) {
        for (let col = 0; col * tw < w; col += 1) {
          const x = col * tw, y = row * th;
          ctx.strokeRect(x, y, tw, th);
          if ((row + col) % 2 === 0) {
            for (let lx = x+4; lx < x+tw-4; lx += 4) { ctx.beginPath(); ctx.moveTo(lx,y+2); ctx.lineTo(lx,y+th-2); ctx.stroke(); }
          } else {
            for (let ly = y+4; ly < y+th-4; ly += 4) { ctx.beginPath(); ctx.moveTo(x+2,ly); ctx.lineTo(x+tw-2,ly); ctx.stroke(); }
          }
        }
      }
    }},
  };

  // Generic furniture available in all rooms
  const FURNITURE_CATALOG = [
    { kind: "bed",             name: "床铺",     w: 2, h: 3, color: "#fef3c7", material: "fabric" },
    { kind: "sofa",            name: "沙发",     w: 3, h: 2, color: "#fde68a", material: "fabric" },
    { kind: "desk",            name: "书桌",     w: 2, h: 1, color: "#d6b896", material: "wood" },
    { kind: "table",           name: "餐桌",     w: 2, h: 2, color: "#d6b896", material: "wood" },
    { kind: "chair",           name: "座椅",     w: 1, h: 1, color: "#c8a97a", material: "wood" },
    { kind: "cabinet",         name: "储物柜",   w: 2, h: 1, color: "#c5aa8b", material: "wood" },
    { kind: "plant",           name: "绿植",     w: 1, h: 1, color: "#6aae6a", material: "organic" },
    { kind: "lamp",            name: "立灯",     w: 1, h: 1, color: "#fef08a", material: "metal" },
    { kind: "nightstand",      name: "床头柜",   w: 1, h: 1, color: "#d5b789", material: "wood" },
    { kind: "wardrobe",        name: "衣柜",     w: 3, h: 1, color: "#d6cbb7", material: "wood" },
    { kind: "bookshelf",       name: "书架",     w: 2, h: 1, color: "#c5a070", material: "wood" },
    { kind: "bath",            name: "浴缸",     w: 2, h: 1, color: "#bae6fd", material: "ceramic" },
    { kind: "toilet",          name: "马桶",     w: 1, h: 1, color: "#e2e8f0", material: "ceramic" },
    { kind: "sink",            name: "洗手台",   w: 1, h: 1, color: "#bfdbfe", material: "ceramic" },
    { kind: "kitchen-counter", name: "厨房台面", w: 3, h: 1, color: "#d1d5db", material: "stone" },
    { kind: "fridge",          name: "冰箱",     w: 1, h: 1, color: "#e2e8f0", material: "metal" },
    { kind: "stove",           name: "灶台",     w: 2, h: 1, color: "#9ca3af", material: "metal" },
    { kind: "tv",              name: "电视",     w: 2, h: 1, color: "#1e293b", material: "metal" },
    { kind: "rug",             name: "地毯",     w: 2, h: 2, color: "#c88b7d", material: "fabric" },
    { kind: "coffee-table",    name: "茶几",     w: 2, h: 1, color: "#c5a070", material: "wood" },
    { kind: "bench",           name: "长凳",     w: 2, h: 1, color: "#c8a97a", material: "wood" },
    { kind: "side-table",      name: "边桌",     w: 1, h: 1, color: "#d5b789", material: "wood" },
    { kind: "storage-box",     name: "储物箱",   w: 1, h: 1, color: "#a8927a", material: "wood" },
    { kind: "workbench",       name: "工作台",   w: 3, h: 1, color: "#a09070", material: "metal" },
    { kind: "bed-single",      name: "雾蓝单人床",    w: 1, h: 3, color: "#91afc9", shape: "single",   material: "fabric" },
    { kind: "bed-platform",    name: "杏色地台床",    w: 2, h: 2, color: "#d6a278", shape: "platform", material: "wood" },
    { kind: "sofa-round",      name: "苔绿圆角沙发",  w: 3, h: 2, color: "#93ad87", shape: "sofa",     material: "fabric" },
    { kind: "sofa-chaise",     name: "暮紫贵妃椅",    w: 3, h: 2, color: "#b39ac7", shape: "chaise",   material: "fabric" },
    { kind: "table-round",     name: "蜂蜜色圆桌",    w: 2, h: 2, color: "#c99964", shape: "round",    material: "wood" },
    { kind: "table-oval",      name: "烟灰色椭圆桌",  w: 3, h: 2, color: "#9b9fae", shape: "round",    material: "wood" },
    { kind: "shelf-open",      name: "白橡开放书架",  w: 2, h: 1, color: "#d5b789", shape: "panel",    material: "wood" },
    { kind: "cabinet-sideboard",name:"墨绿餐边柜",    w: 3, h: 1, color: "#76968a", shape: "panel",    material: "wood" },
    { kind: "stool-round",     name: "琥珀圆凳",      w: 1, h: 1, color: "#d5a66e", shape: "round",    material: "wood" },
    { kind: "ottoman",         name: "粉灰软墩",       w: 1, h: 1, color: "#ba9ba6", shape: "soft",     material: "fabric" },
    { kind: "console-low",     name: "矮电视柜",      w: 3, h: 1, color: "#ab8d73", shape: "panel",    material: "wood" },
    { kind: "bench-window",    name: "浅绿窗边长凳",  w: 2, h: 1, color: "#a9b68d", shape: "soft",     material: "fabric" }
  ];

  const ERA_FURNITURE = {
    "古典与传统": [
      ["wood-canopy-bed","雕花架子床",2,3,"#967355","single"],
      ["tatami-platform","榻榻米睡台",2,2,"#b9a574","platform"],
      ["lacquer-round-table","朱漆圆桌",2,2,"#a35d4b","round"],
      ["tea-low-table","竹木矮茶台",2,1,"#ba9a65","panel"],
      ["wood-screen","榫木折屏",3,1,"#aa8967","panel"],
      ["porcelain-display","瓷器博古架",3,1,"#956f57","panel"],
      ["herb-drawers","百子药柜",3,1,"#ad865e","panel"],
    ],
    "近代与蒸汽": [
      ["brass-bed","黄铜铁艺床",2,3,"#b19b73","single"],
      ["chesterfield","酒红皮革沙发",3,2,"#865662","sofa"],
      ["brass-reading-chair","铜脚阅读椅",1,1,"#a97859","soft"],
      ["drafting-table","机械绘图台",2,2,"#a09378","panel"],
      ["telegram-console","电报工作台",2,1,"#928471","panel"],
      ["map-chest","航线图柜",3,1,"#826d55","panel"],
    ],
    "现代与当代": [
      ["modular-sofa","烟灰组合沙发",3,2,"#80919b","chaise"],
      ["oak-desk","白橡升降桌",2,1,"#c5aa8b","panel"],
      ["clinic-bed","浅蓝诊疗床",1,3,"#91b5c6","single"],
      ["music-console","胡桃木音响台",2,1,"#987459","panel"],
      ["greenhouse-bench","植栽操作台",3,1,"#82a58e","panel"],
      ["specimen-case","标本玻璃柜",2,1,"#86a7a5","panel"],
      ["wardrobe-slider","奶白推门衣柜",3,1,"#d6cbb7","panel"],
    ],
    "科幻与星际": [
      ["sleep-pod","月白睡眠舱",1,3,"#a7c0cc","platform"],
      ["command-console","舰桥弧面指挥台",3,2,"#5b879c","round"],
      ["holo-table","全息推演台",2,2,"#75b8c0","round"],
      ["recovery-pod","静养恢复舱",2,2,"#94b2ad","soft"],
      ["lab-synth","药剂合成台",3,1,"#96a7c6","panel"],
      ["vault-drawers","档案数据柜",2,1,"#728499","panel"],
      ["flight-bench","甲板整备台",3,1,"#aa967e","panel"],
    ],
    "奇幻与架空": [
      ["alchemist-desk","炼药与制剂台",3,2,"#987bb3","panel"],
      ["enchanted-bed","藤木帷幔床",2,3,"#9d9b78","single"],
      ["star-orb","星象观测仪",1,1,"#8b92bc","round"],
      ["rune-workbench","符文工艺台",3,1,"#a48668","panel"],
      ["garden-terrarium","玻璃温室陈列柜",2,1,"#86ad91","panel"],
      ["scent-distiller","香料蒸馏台",2,1,"#bd9a72","panel"],
      ["bard-seat","琴角长椅",2,1,"#b37867","soft"],
    ],
  };
  for (const [era, entries] of Object.entries(ERA_FURNITURE)) {
    for (const [kind, name, w, h, color, shape] of entries) {
      FURNITURE_CATALOG.push({ kind, name, w, h, color, shape, era });
    }
  }
  // 旧存档中的地毯继续按原样显示。
  const LEGACY_FURNITURE = {
    "rug-round": { color: "#c88b7d", shape: "round" },
    "rug-runner": { color: "#8eaec2", shape: "panel" }
  };

  // Per-room-keyword furniture presets (matched against room.name)
  const ROOM_FURNITURE_PRESETS = [
    { match: ["训练室", "健身", "练功", "演练"],
      items: [{ kind: "bench", name: "训练凳", w: 2, h: 1 }, { kind: "rug", name: "训练垫", w: 2, h: 2 }, { kind: "shelf", name: "器材架", w: 3, h: 1 }] },
    { match: ["工房"],
      items: [{ kind: "workbench", name: "工作台", w: 3, h: 2 }, { kind: "cabinet", name: "工具柜", w: 2, h: 1 }, { kind: "lamp", name: "工作灯", w: 1, h: 1 }] },
    // 卧室 / 睡眠
    { match: ["卧室", "卧铺", "睡", "疗养", "休整"],
      items: [{ kind: "bed", name: "双人床", w: 2, h: 3 }, { kind: "wardrobe", name: "衣柜", w: 3, h: 1 }, { kind: "nightstand", name: "床头柜", w: 1, h: 1 }, { kind: "desk", name: "梳妆台", w: 2, h: 1 }] },
    // 客厅 / 起居
    { match: ["客厅", "起居", "会客"],
      items: [{ kind: "sofa", name: "主沙发", w: 3, h: 2 }, { kind: "sofa", name: "副沙发", w: 2, h: 1 }, { kind: "table", name: "茶几", w: 2, h: 1 }, { kind: "cabinet", name: "电视柜", w: 4, h: 1 }] },
    // 餐厅 / 餐厨
    { match: ["餐厅", "餐厨", "食堂", "餐车", "厨房"],
      items: [{ kind: "table", name: "长餐桌", w: 4, h: 2 }, { kind: "chair", name: "餐椅×4", w: 1, h: 1 }, { kind: "cabinet", name: "备餐台", w: 3, h: 1 }, { kind: "cabinet", name: "储物架", w: 2, h: 1 }] },
    // 书房 / 藏书
    { match: ["书房", "书斋", "藏书", "图书"],
      items: [{ kind: "desk", name: "写字台", w: 3, h: 1 }, { kind: "chair", name: "书椅", w: 1, h: 1 }, { kind: "bookshelf", name: "书架", w: 4, h: 1 }, { kind: "cabinet", name: "文件柜", w: 2, h: 1 }] },
    // 动力 / 机房
    { match: ["动力", "引擎", "机房", "锅炉", "发动机", "机车"],
      items: [{ kind: "engine", name: "主引擎台", w: 4, h: 3 }, { kind: "console", name: "控制台", w: 3, h: 1 }, { kind: "cabinet", name: "工具柜", w: 2, h: 1 }, { kind: "bench", name: "检修台", w: 3, h: 2 }] },
    // 舰桥 / 驾驶
    { match: ["舰桥", "桥", "驾驶", "操控", "指挥"],
      items: [{ kind: "console", name: "主操控台", w: 4, h: 2 }, { kind: "chair", name: "舰长椅", w: 2, h: 2 }, { kind: "console", name: "副控台", w: 2, h: 1 }, { kind: "screen", name: "全景屏", w: 4, h: 1 }] },
    // 医疗
    { match: ["医疗", "医务", "医", "疗"],
      items: [{ kind: "bed", name: "医疗床", w: 2, h: 3 }, { kind: "cabinet", name: "药品柜", w: 3, h: 1 }, { kind: "table", name: "诊疗桌", w: 2, h: 1 }, { kind: "cabinet", name: "器械柜", w: 2, h: 1 }] },
    // 工坊 / 锻造
    { match: ["工坊", "锻造", "制作", "作坊", "工厂"],
      items: [{ kind: "bench", name: "工作台", w: 4, h: 2 }, { kind: "anvil", name: "铁砧", w: 2, h: 2 }, { kind: "furnace", name: "熔炉", w: 2, h: 2 }, { kind: "cabinet", name: "材料架", w: 3, h: 1 }] },
    // 储藏 / 仓库
    { match: ["储藏", "仓", "货仓", "储物", "行李"],
      items: [{ kind: "cabinet", name: "大储柜", w: 3, h: 1 }, { kind: "shelf", name: "货架", w: 4, h: 1 }, { kind: "crate", name: "货箱堆", w: 2, h: 2 }, { kind: "shelf", name: "侧架", w: 2, h: 1 }] },
    // 庭院 / 花圃
    { match: ["庭院", "花圃", "花园", "园", "院"],
      items: [{ kind: "plant", name: "树木", w: 2, h: 2 }, { kind: "bench", name: "石凳", w: 2, h: 1 }, { kind: "table", name: "石桌", w: 2, h: 2 }, { kind: "plant", name: "花丛", w: 1, h: 1 }] },
    // 炼金 / 实验
    { match: ["炼金", "实验", "化学", "魔法", "星象"],
      items: [{ kind: "bench", name: "炼金台", w: 3, h: 2 }, { kind: "cabinet", name: "材料架", w: 2, h: 1 }, { kind: "furnace", name: "蒸馏炉", w: 2, h: 2 }, { kind: "table", name: "记录台", w: 2, h: 1 }] },
    // 卫浴
    { match: ["卫浴", "卫生", "浴室", "洗手间", "厕"],
      items: [{ kind: "bath", name: "浴缸", w: 2, h: 3 }, { kind: "sink", name: "洗手台", w: 2, h: 1 }, { kind: "toilet", name: "马桶", w: 1, h: 2 }, { kind: "cabinet", name: "镜柜", w: 2, h: 1 }] },
  ];

  const QUIET_KW = ["卧", "睡", "医务", "疗养", "书房", "书斋", "静室", "茶室", "禅", "休整", "卧室", "客卧", "次卧"];
  const NOISY_KW = ["动力", "引擎", "机房", "工坊", "锻造", "停机坪", "车库", "机车头", "锅炉", "重工", "炼金"];

  const MATERIAL_LIBRARY = {
    wood:    { label: "原木",   fill: "#d6b896", accent: "#a16207", stroke: "#78350f" },
    walnut:  { label: "胡桃木", fill: "#8b5e3c", accent: "#5c3a21", stroke: "#451a03" },
    enamel:  { label: "白漆", fill: "#f6f3e9", accent: "#c5cacf", stroke: "#64748b" },
    fabric:  { label: "布艺",   fill: "#e7dec8", accent: "#b45309", stroke: "#78350f" },
    leather: { label: "皮革",   fill: "#8c4f45", accent: "#5c2c24", stroke: "#3b1712" },
    metal:   { label: "金属",   fill: "#cbd5e1", accent: "#64748b", stroke: "#475569" },
    stone:   { label: "石材",   fill: "#d6d3d1", accent: "#78716c", stroke: "#57534e" },
    glass:   { label: "玻璃",   fill: "#bae6fd", accent: "#38bdf8", stroke: "#0284c7" },
    bamboo:  { label: "竹编",   fill: "#dfd3a7", accent: "#9a8244", stroke: "#6b5a2b" },
    ceramic: { label: "陶瓷",   fill: "#e0f2fe", accent: "#7dd3fc", stroke: "#0369a1" },
    organic: { label: "植栽",   fill: "#86efac", accent: "#16a34a", stroke: "#166534" }
  };

  const FURNITURE_COLOR_SWATCHES = [
    { hex: "#f5e6c8", tip: "米白" },
    { hex: "#d6b896", tip: "浅橡木" },
    { hex: "#8b5e3c", tip: "深胡桃" },
    { hex: "#93ad87", tip: "鼠尾草绿" },
    { hex: "#91afc9", tip: "雾霾蓝" },
    { hex: "#c88b7d", tip: "暖陶红" },
    { hex: "#b39ac7", tip: "暮霭紫" },
    { hex: "#cbd5e1", tip: "冷银灰" },
    { hex: "#334155", tip: "墨曜灰" }
  ];

  const state = {
    mode: "base", // "base" | "building"
    cityName: "",
    buildingId: "",
    floorIdx: 0,
    selectedRoomId: null,
    selectedCorridorId: null,
    selectedFurnId: null,
    selectedPortal: null,
    inRoomInterior: false,
    drawCorridorMode: false,
    corridorDraftStart: null,
    corridorHoverCell: null,
    craftStyle: "grid", // "grid" | "organic"
    outlineVariant: 0,
    designPatternIdx: 0,
    vb: { x: -48, y: -44, w: DEF_COLS * CELL + 96, h: DEF_ROWS * CELL + 88 },
    roomVb: { x: 0, y: 0, w: ROOM_DEF_COLS * CELL, h: ROOM_DEF_ROWS * CELL },
    relayoutPreview: null,
    relayoutResizePrompt: null,
    importPreview: null,
    drag: null,
    pan: null
  };

  const el = (id) => document.getElementById(id);
  const svgEl = (tag, attrs = {}) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    return node;
  };
  const clampInt = (v, def, mn, mx) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(mn, Math.min(mx, n)) : def;
  };
  const markDirty = () => { if (typeof window.markPackDirty === "function") window.markPackDirty(); };
  const toast = (m, k = "info") => { if (typeof window.showToast === "function") window.showToast(m, k); };

  function inferNoiseLevel(room) {
    if (!room) return "normal";
    const exp = String(room.noise_level || "").toLowerCase();
    if (["quiet", "normal", "noisy"].includes(exp)) return exp;
    const txt = `${room.name || ""} ${room.attr || ""}`;
    const tags = Array.isArray(room.tags) ? room.tags : [];
    if (NOISY_KW.some(k => txt.includes(k)) || tags.includes("noisy")) return "noisy";
    if (QUIET_KW.some(k => txt.includes(k)) || tags.includes("quiet")) return "quiet";
    return "normal";
  }

  function roomsShareWall(a, b) {
    if (!a || !b) return false;
    const ax1 = a.x, ay1 = a.y, ax2 = a.x + a.w, ay2 = a.y + a.h;
    const bx1 = b.x, by1 = b.y, bx2 = b.x + b.w, by2 = b.y + b.h;
    const horiz = (ax2 === bx1 || bx2 === ax1) && (Math.min(ay2, by2) > Math.max(ay1, by1));
    const vert = (ay2 === by1 || by2 === ay1) && (Math.min(ax2, bx2) > Math.max(ax1, bx1));
    return horiz || vert;
  }

  function hasNoiseConflict(room, candLay, floorRooms, overrideMap = null) {
    const n1 = inferNoiseLevel(room);
    if (n1 !== "quiet" && n1 !== "noisy") return false;
    for (const other of floorRooms) {
      if (!other || other.id === room.id) continue;
      const oLay = (overrideMap && overrideMap.get(other.id)) || other.layout;
      if (!oLay) continue;
      const n2 = inferNoiseLevel(other);
      if ((n1 === "quiet" && n2 === "noisy") || (n1 === "noisy" && n2 === "quiet")) {
        if (roomsShareWall(candLay, oLay)) return true;
      }
    }
    return false;
  }

  function normalizeShapeCells(raw, w, h) {
    if (!Array.isArray(raw)) return null;
    const seen = new Set();
    const out = [];
    raw.forEach(p => {
      if (!Array.isArray(p) || p.length < 2) return;
      const dx = Math.round(Number(p[0])), dy = Math.round(Number(p[1]));
      if (dx >= 0 && dx < w && dy >= 0 && dy < h) {
        const key = `${dx},${dy}`;
        if (!seen.has(key)) { seen.add(key); out.push([dx, dy]); }
      }
    });
    if (!out.length || out.length === w * h) return null;
    return out;
  }

  function rotateSelectedRoom() {
    const { floor, rooms } = getFloorsAndRooms(true);
    const room = rooms.find(item => item.id === state.selectedRoomId);
    if (!floor || !room || room.locked) return toast("请先选择未锁定的房间。", "err");
    const oldLayout = room.layout || { x: 0, y: 0, w: room.w || 1, h: room.h || 1 };
    const oldW = Math.max(1, Number(oldLayout.w) || 1), oldH = Math.max(1, Number(oldLayout.h) || 1);
    const nextW = oldH, nextH = oldW;
    const nextX = Math.max(0, Math.min((floor.grid_cols || DEF_COLS) - nextW, Number(oldLayout.x) || 0));
    const nextY = Math.max(0, Math.min((floor.grid_rows || DEF_ROWS) - nextH, Number(oldLayout.y) || 0));
    const sourceShape = normalizeShapeCells(room.shape_cells, oldW, oldH);
    const nextShape = sourceShape?.map(([x, y]) => [oldH - 1 - y, x]);
    const cells = getRoomOccupiedCells(room, { x: nextX, y: nextY, w: nextW, h: nextH }, nextShape);
    if (!isCellsFree(floor, rooms, cells, room.id) || hasNoiseConflict(room, { x: nextX, y: nextY, w: nextW, h: nextH }, rooms)) {
      return toast("旋转后会越界、重叠或违反动静分区，已保留原形状。", "err");
    }
    const rotatedRoom = { ...room, layout: { x: nextX, y: nextY, w: nextW, h: nextH }, shape_cells: nextShape };
    const furniture = fitFurnitureAfterResize(getRoomInteriorMetrics(floor, rotatedRoom), room.furniture || []);
    if (!furniture) return toast("旋转后无法安全容纳现有家具，已保留原形状。", "err");
    room.layout = { x: nextX, y: nextY, w: nextW, h: nextH };
    room.w = nextW;
    room.h = nextH;
    room.furniture = furniture;
    if (nextShape) room.shape_cells = nextShape; else delete room.shape_cells;
    const door = computeDoorTowardCorridor(floor, room.layout, [], room);
    if (door) room.door = door; else delete room.door;
    markDirty();
    renderAll();
  }

  function getFloorValidCellSet(floor) {
    const cols = clampInt(floor && floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor && floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const sc = normalizeShapeCells(floor && floor.shape_cells, cols, rows);
    if (!sc) return null;
    return new Set(sc.map(([x, y]) => `${x},${y}`));
  }

  function getRoomOccupiedCells(room, overrideLayout = null, overrideShape = undefined) {
    const lay = overrideLayout || (room && room.layout);
    if (!lay) return [];
    const gx = Math.round(Number(lay.x) || 0), gy = Math.round(Number(lay.y) || 0);
    const gw = Math.max(1, Math.round(Number(lay.w || (room && room.w) || 2)));
    const gh = Math.max(1, Math.round(Number(lay.h || (room && room.h) || 2)));
    const shape = overrideShape !== undefined ? overrideShape : normalizeShapeCells(room && room.shape_cells, gw, gh);
    if (!shape) {
      const res = [];
      for (let dy = 0; dy < gh; dy++) for (let dx = 0; dx < gw; dx++) res.push([gx + dx, gy + dy]);
      return res;
    }
    return shape.map(([dx, dy]) => [gx + dx, gy + dy]);
  }

  function checkFurnitureInsideRoom(room, candW, candH, candShapeCells) {
    const furns = Array.isArray(room && room.furniture) ? room.furniture : [];
    if (!furns.length) return [];
    const rc = clampInt(room.room_cols, ROOM_DEF_COLS, 6, 40);
    const rr = clampInt(room.room_rows, ROOM_DEF_ROWS, 6, 30);
    const normShape = normalizeShapeCells(candShapeCells, candW, candH);
    const occSet = normShape ? new Set(normShape.map(([dx, dy]) => `${dx},${dy}`)) : null;
    const out = [];
    furns.forEach(f => {
      if (!f) return;
      const rot = (Math.round(Number(f.rot ?? f.rotation ?? 0) / 90) * 90 + 360) % 360;
      const fw = Math.max(1, Math.round(Number(f.w) || 1)), fh = Math.max(1, Math.round(Number(f.h) || 1));
      const ew = (rot === 90 || rot === 270) ? fh : fw;
      const eh = (rot === 90 || rot === 270) ? fw : fh;
      const fx = Math.round(Number(f.x) || 0), fy = Math.round(Number(f.y) || 0);
      if (fx < 0 || fy < 0 || fx + ew > rc || fy + eh > rr) {
        out.push(f.name || "未命名家具");
        return;
      }
      if (occSet) {
        for (let py = fy; py < fy + eh; py++) {
          for (let px = fx; px < fx + ew; px++) {
            const dx = Math.min(candW - 1, Math.floor((px * candW) / rc));
            const dy = Math.min(candH - 1, Math.floor((py * candH) / rr));
            if (!occSet.has(`${dx},${dy}`)) {
              out.push(f.name || "未命名家具");
              return;
            }
          }
        }
      }
    });
    return [...new Set(out)];
  }

  function makeDefaultFloor(id, includeRooms = false) {
    const fl = {
      id,
      name: "1层",
      level: 1,
      grid_cols: DEF_COLS,
      grid_rows: DEF_ROWS,
      corridors: [{ id: "cor_1", label: "主走廊", x: 0, y: 5, w: DEF_COLS, h: 2 }],
      entrance: { x: 0, y: 5, side: "left", label: "主入户大门" },
      stairs: []
    };
    if (includeRooms) fl.rooms = [];
    return fl;
  }

  function getFloorsAndRooms(mutate = false) {
    if (!window.pack || !window.pack.world_config) return { floors: [], rooms: [], isBase: true };
    if (state.mode === "building" && state.cityName && state.buildingId) {
      const city = (window.pack.world_config.cities || []).find(c => c.name === state.cityName);
      const bld = city ? (city.buildings || []).find(b => b.id === state.buildingId) : null;
      if (!bld) return { floors: [], rooms: [], isBase: false };
      let floors;
      if (!Array.isArray(bld.floors) || !bld.floors.length) {
        const stableFloorId = `f_${String(bld.id || "bld").replace(/[^\w-]/g, "_")}_1`;
        if (mutate) {
          bld.floors = [makeDefaultFloor(stableFloorId, true)];
          floors = bld.floors;
        } else {
          const virtualFl = makeDefaultFloor(stableFloorId, true);
          virtualFl._virtual = true;
          floors = [virtualFl];
        }
      } else {
        floors = mutate
          ? bld.floors.sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1))
          : [...bld.floors].sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1));
      }
      const fl = floors[Math.max(0, Math.min(floors.length - 1, state.floorIdx))];
      if (mutate) {
        if (!Array.isArray(fl.rooms)) fl.rooms = [];
        if (!Array.isArray(fl.corridors)) fl.corridors = [];
      }
      const rooms = Array.isArray(fl.rooms) ? fl.rooms : [];
      return { floors, floor: fl, rooms, isBase: false, owner: bld };
    }

    const wc = window.pack.world_config;
    let floors;
    if (!Array.isArray(wc.base_floors) || !wc.base_floors.length) {
      if (mutate) {
        wc.base_floors = [makeDefaultFloor("f_base_1", false)];
        floors = wc.base_floors;
      } else {
        const virtualFl = makeDefaultFloor("f_base_1", false);
        virtualFl._virtual = true;
        floors = [virtualFl];
      }
    } else {
      floors = mutate
        ? wc.base_floors.sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1))
        : [...wc.base_floors].sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1));
    }
    const fl = floors[Math.max(0, Math.min(floors.length - 1, state.floorIdx))];
    const rawZones = Array.isArray(wc.indoor_zones) ? wc.indoor_zones : [];
    const validFloorIds = new Set(floors.map(f => f.id));
    if (mutate) {
      if (!Array.isArray(fl.corridors)) fl.corridors = [];
      if (!Array.isArray(wc.indoor_zones)) wc.indoor_zones = [];
      wc.indoor_zones.forEach((z, i) => {
        if (!z.id) z.id = `z_${i + 1}_${Date.now().toString(36)}`;
        if (!z.floor_id || !validFloorIds.has(z.floor_id)) z.floor_id = floors[0].id;
      });
      const rooms = wc.indoor_zones.filter(z => z.floor_id === fl.id);
      return { floors: wc.base_floors, floor: fl, rooms, isBase: true, allZones: wc.indoor_zones };
    }
    const firstFloorId = floors[0].id;
    const rooms = rawZones.filter(z => {
      if (!z) return false;
      const effFid = (z.floor_id && validFloorIds.has(z.floor_id)) ? z.floor_id : firstFloorId;
      return effFid === fl.id;
    });
    return { floors, floor: fl, rooms, isBase: true, allZones: rawZones };
  }

  function isCellsFree(floor, rooms, cells, ignoreRoomId = null, extraCorridors = []) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const validOutline = getFloorValidCellSet(floor);
    const blocked = new Set();
    [...(floor.corridors || []), ...extraCorridors].forEach(c => {
      for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) blocked.add(`${x},${y}`);
    });
    rooms.forEach(r => {
      if (r.id === ignoreRoomId || !r.layout) return;
      getRoomOccupiedCells(r).forEach(([x, y]) => blocked.add(`${x},${y}`));
    });
    return cells.every(([x, y]) =>
      x >= 0 && y >= 0 && x < cols && y < rows &&
      (!validOutline || validOutline.has(`${x},${y}`)) &&
      !blocked.has(`${x},${y}`)
    );
  }

  function getValidCorridorCellSet(floor, extraCorridors = []) {
    const validOutline = getFloorValidCellSet(floor);
    const corSet = new Set();
    [...(floor && floor.corridors ? floor.corridors : []), ...extraCorridors].forEach(c => {
      for (let y = c.y; y < c.y + c.h; y++) {
        for (let x = c.x; x < c.x + c.w; x++) {
          if (!validOutline || validOutline.has(`${x},${y}`)) corSet.add(`${x},${y}`);
        }
      }
    });
    return corSet;
  }

  function computeDoorTowardCorridor(floor, lay, extraCorridors = [], room = null) {
    if (!floor || !lay) return null;
    const corSet = getValidCorridorCellSet(floor, extraCorridors);
    if (!corSet.size) return null;
    const cells = getRoomOccupiedCells(room || { layout: lay }, lay);
    const occSet = new Set(cells.map(([x, y]) => `${x},${y}`));
    const dirs = [
      { side: "bottom", dx: 0, dy: 1 },
      { side: "top", dx: 0, dy: -1 },
      { side: "left", dx: -1, dy: 0 },
      { side: "right", dx: 1, dy: 0 }
    ];
    if (!cells.length) return null;
    const centerX = cells.reduce((sum, [x]) => sum + x, 0) / cells.length;
    const centerY = cells.reduce((sum, [, y]) => sum + y, 0) / cells.length;
    let door = null, longestRun = 0, nearestDistance = Infinity;
    for (const d of dirs) {
      const hits = cells
        .filter(([cx, cy]) => corSet.has(`${cx + d.dx},${cy + d.dy}`) && !occSet.has(`${cx + d.dx},${cy + d.dy}`))
        .sort((a, b) => d.dx ? (a[0] - b[0]) || (a[1] - b[1]) : (a[1] - b[1]) || (a[0] - b[0]));
      if (!hits.length) continue;
      // Group hits into contiguous runs along the wall axis
      const axis = d.dx ? 1 : 0;
      const runs = [];
      let cur = [hits[0]];
      for (let i = 1; i < hits.length; i++) {
        const prev = cur[cur.length - 1];
        if (hits[i][1 - axis] === prev[1 - axis] && hits[i][axis] === prev[axis] + 1) cur.push(hits[i]);
        else { runs.push(cur); cur = [hits[i]]; }
      }
      runs.push(cur);
      for (const run of runs) {
        const first = run[0], last = run[run.length - 1];
        const distance = Math.hypot((first[0] + last[0]) / 2 - centerX, (first[1] + last[1]) / 2 - centerY);
        if (run.length < longestRun || (run.length === longestRun && distance >= nearestDistance)) continue;
        const [x, y] = run[Math.floor(run.length / 2)];
        door = { x, y, side: d.side, swing: "inward" };
        longestRun = run.length;
        nearestDistance = distance;
      }
    }
    return door;
  }

  function isStoredDoorStillValid(floor, room, lay, extraCorridors = []) {
    const d = room && room.door;
    if (!d || d.x === undefined || d.y === undefined || !lay) return false;
    const dxMap = { bottom: [0, 1], top: [0, -1], left: [-1, 0], right: [1, 0] };
    const delta = dxMap[d.side];
    if (!delta) return false;
    const cells = getRoomOccupiedCells(room, lay);
    const occSet = new Set(cells.map(([x, y]) => `${x},${y}`));
    const gx = Number(d.x), gy = Number(d.y);
    if (!occSet.has(`${gx},${gy}`)) return false;
    const corSet = getValidCorridorCellSet(floor, extraCorridors);
    return roomDoorCells(d).every(([x, y]) => occSet.has(`${x},${y}`)
      && corSet.has(`${x + delta[0]},${y + delta[1]}`) && !occSet.has(`${x + delta[0]},${y + delta[1]}`));
  }

  function roomDoorCells(door) {
    if (!door) return [];
    const horizontal = door.side === "top" || door.side === "bottom";
    const span = clampInt(door.span ?? (horizontal ? door.w : door.h), 1, 1, 8);
    return Array.from({ length: span }, (_, i) => [Number(door.x) + (horizontal ? i : 0), Number(door.y) + (horizontal ? 0 : i)]);
  }

  function findRoomDoor(floor, room, x, y, requested, orientation = null) {
    const candidates = [];
    for (const [cx, cy] of getRoomOccupiedCells(room)) {
      for (const side of ["top", "bottom", "left", "right"]) {
        const horizontal = side === "top" || side === "bottom";
        if (orientation && horizontal !== (orientation === "horizontal")) continue;
        const door = { ...requested, x: cx, y: cy, side };
        if (!isStoredDoorStillValid(floor, { ...room, door }, room.layout)) continue;
        const metrics = getRoomInteriorMetrics(floor, { ...room, door });
        if ((room.furniture || []).some(f => !canPlaceFurniture(metrics, [], f, Number(f.x), Number(f.y), f.rot ?? f.rotation).ok)) continue;
        candidates.push({ door, distance: Math.hypot(cx - x, cy - y) + (side === requested.side ? 0 : 0.15) });
      }
    }
    candidates.sort((a, b) => a.distance - b.distance);
    return candidates[0] || null;
  }

  function findFreeSlot(floor, rooms, room, ignoreId = null, extraCorridors = [], checkNoise = true) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const w = Math.max(1, Math.min(cols, Math.round(Number((room.layout && room.layout.w) || room.w || 3))));
    const h = Math.max(1, Math.min(rows, Math.round(Number((room.layout && room.layout.h) || room.h || 3))));
    const shape = normalizeShapeCells(room.shape_cells, w, h);

    // 严格按正交四邻（上下左右）收集紧贴走廊的格，绝不含对角斜角
    const corSet = getValidCorridorCellSet(floor, extraCorridors);
    const corOrthoEdge = new Set();
    corSet.forEach(k => {
      const [cx, cy] = k.split(",").map(Number);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
        const nk = `${cx + dx},${cy + dy}`;
        if (!corSet.has(nk)) corOrthoEdge.add(nk);
      });
    });

    let fallback = null;
    for (let y = 0; y <= rows - h; y++) {
      for (let x = 0; x <= cols - w; x++) {
        const lay = { x, y, w, h };
        const cells = getRoomOccupiedCells(room, lay, shape);
        if (!isCellsFree(floor, rooms, cells, ignoreId, extraCorridors)) continue;
        if (checkNoise && hasNoiseConflict(room, lay, rooms)) continue;
        if (!fallback) fallback = lay;
        if (!corOrthoEdge.size || cells.some(([cx, cy]) => corOrthoEdge.has(`${cx},${cy}`))) {
          return lay;
        }
      }
    }
    return fallback;
  }

  function autoPlaceUnplaced() {
    const { floor, rooms } = getFloorsAndRooms(true);
    if (!floor) return;
    const unplaced = rooms.filter(r => !r.layout);
    if (!unplaced.length) return toast("当前楼层所有房间均已摆放在平面图上。", "info");
    unplaced.sort((a, b) => (Number(b.w || 3) * Number(b.h || 3)) - (Number(a.w || 3) * Number(a.h || 3)));
    let placed = 0;
    const skipped = [];
    unplaced.forEach(r => {
      const slot = findFreeSlot(floor, rooms, r, r.id, [], true);
      if (slot) {
        r.layout = slot;
        r.w = slot.w;
        r.h = slot.h;
        const door = computeDoorTowardCorridor(floor, slot, [], r);
        if (door) r.door = door; else delete r.door;
        placed += 1;
      } else {
        skipped.push(r.name);
      }
    });
    if (placed) markDirty();
    renderAll();
    toast(skipped.length ? `已补摆 ${placed} 间；放不下未改动：${skipped.join("、")}` : `已自动补摆 ${placed} 间房间并按实际占地开门！`, placed ? "ok" : "err");
  }

  /**
   * Build carrier-aware corridor segments for smart relayout.
   * Returns null when the carrier type does not need special treatment.
   *
   * Args:
   *   floor: The current floor object with grid_cols/grid_rows.
   *   carrierType: One of "airship", "train", "courtyard", "fantasy", etc.
   *   lockedCellSet: Set of "x,y" strings occupied by locked rooms.
   *
   * Returns:
   *   Array of corridor segment objects, or null for generic handling.
   */
  function buildCarrierCorridors(floor, carrierType, lockedCellSet) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const validOutline = getFloorValidCellSet(floor);
    const isOk = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows
      && (!validOutline || validOutline.has(`${x},${y}`)) && !lockedCellSet.has(`${x},${y}`);
    const segs = [];
    const ct = String(carrierType || "").toLowerCase();

    if (ct === "airship") {
      const gangY = Math.floor(rows / 2);
      let startX = -1;
      for (let x = 0; x <= cols; x++) {
        if (x < cols && isOk(x, gangY)) { if (startX < 0) startX = x; }
        else if (startX >= 0) {
          if (x - startX >= 3) segs.push({ id: `_preview_gang_${startX}`, label: "主舰道", x: startX, y: gangY, w: x - startX, h: 1 });
          startX = -1;
        }
      }
      const q1 = Math.floor(cols * 0.25), q3 = Math.floor(cols * 0.75);
      for (const qx of [q1, q3]) {
        if (!segs.some(segment => segment.y === gangY && qx >= segment.x && qx < segment.x + segment.w)) continue;
        let sy = gangY - 1; while (sy >= 0 && isOk(qx, sy)) sy--;
        const topStart = sy + 1;
        if (gangY - topStart >= 2) segs.push({ id: `_preview_spur_${qx}_up`, label: "支道", x: qx, y: topStart, w: 1, h: gangY - topStart });
        let dy = gangY + 1; while (dy < rows && isOk(qx, dy)) dy++;
        if (dy - gangY - 1 >= 2) segs.push({ id: `_preview_spur_${qx}_dn`, label: "支道", x: qx, y: gangY + 1, w: 1, h: dy - gangY - 1 });
      }
      return segs;
    }

    if (ct === "train") {
      const aisleY = Math.floor(rows / 2);
      let aStart = -1;
      for (let x = 0; x <= cols; x++) {
        if (x < cols && isOk(x, aisleY)) { if (aStart < 0) aStart = x; }
        else if (aStart >= 0) {
          segs.push({ id: `_aisle_${aStart}`, label: "车厢通道", x: aStart, y: aisleY, w: x - aStart, h: 1 });
          aStart = -1;
        }
      }
      return segs;
    }

    if (ct === "courtyard" || ct === "fantasy") {
      const mg = 1, iL = mg, iR = cols - 1 - mg, iT = mg, iB = rows - 1 - mg;
      if (iR < iL + 2 || iB < iT + 2) return null;
      const pushRow = (y, label, id) => {
        let rs = -1;
        for (let x = iL; x <= iR + 1; x++) {
          if (x <= iR && isOk(x, y)) { if (rs < 0) rs = x; }
          else if (rs >= 0) { if (x - rs >= 2) segs.push({ id, label, x: rs, y, w: x - rs, h: 1 }); rs = -1; }
        }
      };
      const pushCol = (x, label, id) => {
        let cs = -1;
        for (let y = iT + 1; y <= iB; y++) {
          if (y <= iB - 1 && isOk(x, y)) { if (cs < 0) cs = y; }
          else if (cs >= 0) { if (y - cs >= 2) segs.push({ id, label, x, y: cs, w: 1, h: y - cs }); cs = -1; }
        }
      };
      pushRow(iT, "前廊", "_cyd_top"); pushRow(iB, "后廊", "_cyd_bot");
      pushCol(iL, "西廊", "_cyd_left"); pushCol(iR, "东廊", "_cyd_right");
      return segs.length ? segs : null;
    }

    if (ct === "duplex" || ct === "villa") {
      const midX = Math.floor(cols / 2);
      let cs = -1;
      for (let y = 0; y <= rows; y++) {
        if (y < rows && isOk(midX, y)) { if (cs < 0) cs = y; }
        else if (cs >= 0) { if (y - cs >= 2) segs.push({ id: "_twr_v", label: "纵向通廊", x: midX, y: cs, w: 1, h: y - cs }); cs = -1; }
      }
      const midY = Math.floor(rows / 2);
      let hs = -1;
      for (let x = 0; x <= cols; x++) {
        if (x < cols && isOk(x, midY)) { if (hs < 0) hs = x; }
        else if (hs >= 0) { if (x - hs >= 3) segs.push({ id: "_twr_h", label: "横向通廊", x: hs, y: midY, w: x - hs, h: 1 }); hs = -1; }
      }
      return segs.length ? segs : null;
    }

    return null;
  }

  function buildPlannedCorridors(floor, organic, lockedCellSet) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const validOutline = getFloorValidCellSet(floor);
    const isOk = (x, y) => (!validOutline || validOutline.has(`${x},${y}`)) && !lockedCellSet.has(`${x},${y}`);
    const segs = [];

    const pushRowRuns = (ry, label, idPrefix) => {
      let s = -1, idx = 1;
      for (let x = 0; x <= cols; x++) {
        if (x < cols && isOk(x, ry)) {
          if (s < 0) s = x;
        } else if (s >= 0) {
          if (x - s >= 2) segs.push({ id: `${idPrefix}_${idx++}`, label, x: s, y: ry, w: x - s, h: 1 });
          s = -1;
        }
      }
    };
    const pushColRuns = (cx, yStart, yEnd, label, idPrefix) => {
      let s = -1, idx = 1;
      for (let y = yStart; y <= yEnd + 1; y++) {
        if (y <= yEnd && isOk(cx, y)) {
          if (s < 0) s = y;
        } else if (s >= 0) {
          if (y - s >= 2) segs.push({ id: `${idPrefix}_${idx++}`, label, x: cx, y: s, w: 1, h: y - s });
          s = -1;
        }
      }
    };

    if (!organic) {
      const midY = Math.floor(rows / 2);
      pushRowRuns(midY, "主通廊", "_preview_cor_h");
      if (rows >= 10 && segs.length === 1 && segs[0].w >= 6) {
        const s0 = segs[0];
        let canDouble = true;
        for (let x = s0.x; x < s0.x + s0.w; x++) {
          if (!isOk(x, midY - 1)) { canDouble = false; break; }
        }
        if (canDouble && midY >= 4 && rows - midY >= 4) {
          s0.y = midY - 1;
          s0.h = 2;
        }
      }
    } else {
      const yA = Math.max(2, Math.min(rows - 3, Math.floor(rows * 0.42)));
      const yB = Math.max(2, Math.min(rows - 3, Math.floor(rows * 0.58)));
      const midX = Math.max(2, Math.min(cols - 3, Math.floor(cols / 2)));
      let s = -1;
      for (let x = 0; x <= midX + 1; x++) {
        if (x <= midX && isOk(x, yA)) { if (s < 0) s = x; }
        else if (s >= 0) {
          if (x - s >= 2) segs.push({ id: "_preview_cor_l", label: "西曲廊", x: s, y: yA, w: x - s, h: 1 });
          s = -1;
        }
      }
      s = -1;
      for (let x = midX; x <= cols; x++) {
        if (x < cols && isOk(x, yB)) { if (s < 0) s = x; }
        else if (s >= 0) {
          if (x - s >= 2) segs.push({ id: "_preview_cor_r", label: "东曲廊", x: s, y: yB, w: x - s, h: 1 });
          s = -1;
        }
      }
      pushColRuns(midX, Math.max(1, Math.min(yA, yB) - 2), Math.min(rows - 2, Math.max(yA, yB) + 2), "折中连廊", "_preview_cor_v");
      if (!segs.length) pushRowRuns(Math.floor(rows / 2), "主通廊", "_preview_cor_h");
    }
    return segs;
  }

  function inferRoomFunctionProfile(room) {
    const functionId = window.LivingWorldRooms.roomFunction(room);
    if (functionId === "entryway") {
      return { role: "entry", targetW: 2, targetH: 2, levelHint: 1, floorKey: "ground" };
    }
    const txt = `${room?.name || ""} ${room?.attr || ""}`.toLowerCase();
    if (/舰桥|指挥|驾驶|停机坪|甲板|露天|观景|泳池/.test(txt)) {
      return { role: "deck", targetW: 4, targetH: 3, levelHint: 99, floorKey: "top" };
    }
    if (/动力|引擎|机房|锅炉|反应堆|发电/.test(txt)) {
      return { role: "engine", targetW: 4, targetH: 2, levelHint: -1, floorKey: "low" };
    }
    if (/地下|地窖|酒窖|仓库|储藏|车库|货仓|能源|重工|锻造|制造/.test(txt)) {
      return { role: "utility", targetW: 3, targetH: 2, levelHint: -1, floorKey: "low" };
    }
    if (/农场|农业|温室|草药|花圃|种植/.test(txt)) {
      return { role: "garden", targetW: 3, targetH: 2, levelHint: 0, floorKey: "low_or_top" };
    }
    if (/大厅|客厅|起居|会客|正房|沙龙|议事/.test(txt)) {
      return { role: "living", targetW: 4, targetH: 3, levelHint: 1, floorKey: "ground" };
    }
    if (/食堂|餐厅|餐厨|厨房|餐车|料理/.test(txt)) {
      return { role: "dining", targetW: 3, targetH: 2, levelHint: 1, floorKey: "ground" };
    }
    if (/医疗|医务|手术|诊疗|药房/.test(txt)) {
      return { role: "medical", targetW: 3, targetH: 2, levelHint: 1, floorKey: "ground" };
    }
    if (/卧室|主卧|套房|卧铺|厢房|客房|寝室|休息|休整|疗养|恢复/.test(txt)) {
      return { role: "bedroom", targetW: /主卧|套房|正房/.test(txt) ? 3 : 2, targetH: /主卧|套房|正房/.test(txt) ? 3 : 2, levelHint: 2, floorKey: "upper" };
    }
    if (/书房|书斋|藏书|图书|冥想|静室|实验室|炼金|星象/.test(txt)) {
      return { role: "study", targetW: 3, targetH: 2, levelHint: 2, floorKey: "upper" };
    }
    if (/卫浴|卫生|浴室|茶水|阳台|储物|守车|工具/.test(txt)) {
      return { role: "compact", targetW: 2, targetH: 2, levelHint: 1, floorKey: "any" };
    }
    return { role: "general", targetW: 3, targetH: 2, levelHint: 1, floorKey: "any" };
  }

  function inferExplicitRoomFloorLevel(room) {
    if (window.LivingWorldRooms.roomFunction(room) === "entryway") return 1;
    const txt = `${room?.name || ""} ${room?.attr || ""}`;
    const underground = txt.match(/(?:\bB\s*|地下\s*|负\s*)(\d+|[一二三四五六七八九])(?!\d)/i);
    const above = txt.match(/(?:\b(\d+)F\b|(\d+|[一二三四五六七八九])(?:层|楼))/i);
    const label = underground?.[1] || above?.[1] || above?.[2];
    if (label) {
      const level = Number(label) || "一二三四五六七八九".indexOf(label) + 1;
      if (level > 0) return underground ? -Math.min(level, 10) : Math.min(level, 99);
    }
    if (/地下|地窖|底舱/.test(txt)) return -1;
    if (/首层|底层/.test(txt)) return 1;
    if (/顶层|屋顶|露天|停机坪|甲板|舰桥|星象台|观景台|树冠露台/.test(txt)) return Infinity;
    return null;
  }

  function makeSafeResizedFurniture(room, nw, nh) {
    const furns = Array.isArray(room?.furniture) ? room.furniture : [];
    if (!furns.length) return [];
    const rc = clampInt(room.room_cols, ROOM_DEF_COLS, 6, 40);
    const rr = clampInt(room.room_rows, ROOM_DEF_ROWS, 6, 30);
    const nextShape = normalizeShapeCells(room.shape_cells, nw, nh);
    const occSet = nextShape ? new Set(nextShape.map(([dx, dy]) => `${dx},${dy}`)) : null;
    const isCellOk = (x, y) => {
      if (x < 0 || y < 0 || x >= rc || y >= rr) return false;
      if (!occSet) return true;
      const dx = Math.min(nw - 1, Math.floor((x * nw) / rc));
      const dy = Math.min(nh - 1, Math.floor((y * nh) / rr));
      return occSet.has(`${dx},${dy}`);
    };
    const placed = [];
    const copyList = JSON.parse(JSON.stringify(furns));
    copyList.forEach(f => {
      const { ew, eh, rot } = getFurnEffSize(f);
      let fx = clampInt(f.x, 0, 0, Math.max(0, rc - ew));
      let fy = clampInt(f.y, 0, 0, Math.max(0, rr - eh));
      const fitsAt = (cx, cy, curEw, curEh) => {
        for (let py = cy; py < cy + curEh; py += 1) {
          for (let px = cx; px < cx + curEw; px += 1) {
            if (!isCellOk(px, py)) return false;
            for (const p of placed) {
              const ps = getFurnEffSize(p);
              if (px >= p.x && px < p.x + ps.ew && py >= p.y && py < p.y + ps.eh) return false;
            }
          }
        }
        return true;
      };
      if (!fitsAt(fx, fy, ew, eh)) {
        let found = false;
        for (const candRot of [rot, (rot + 90) % 360]) {
          const sz = getFurnEffSize(f, candRot);
          for (let py = 0; py <= rr - sz.eh && !found; py += 1) {
            for (let px = 0; px <= rc - sz.ew && !found; px += 1) {
              if (fitsAt(px, py, sz.ew, sz.eh)) {
                fx = px; fy = py; f.rot = candRot;
                found = true;
              }
            }
          }
        }
        if (!found) {
          f.w = Math.min(f.w || 1, rc);
          f.h = Math.min(f.h || 1, rr);
          fx = 0; fy = 0;
        }
      }
      f.x = fx;
      f.y = fy;
      placed.push(f);
    });
    return placed;
  }

  function getActiveCarrierType() {
    const carrier = window.pack?.pack_meta?.carrier_type;
    return window.normalizeResidenceCarrier?.(carrier) || String(carrier || "apartment").trim().toLowerCase();
  }

  function getCarrierOutlineShapeKey(carrierType) {
    const ct = String(carrierType || "apartment").toLowerCase();
    if (ct === "courtyard") return "courtyard";
    if (ct === "tower" || ct === "fantasy") return "octagon";
    if (ct === "airship" || ct === "ship") return "fuselage";
    if (ct === "space_station") return "octagon";
    if (ct === "villa") return "villa";
    if (ct === "carrier") return "carrier";
    if (ct === "train") return "train";
    if (ct === "rv") return "rv";
    return "rect";
  }

  function buildCrossFloorPlan(floors, floor, rooms, allZones, organic, carrierType, allowResize) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const explicitLevels = allZones.map(r => inferExplicitRoomFloorLevel(r)).filter(v => v !== null);
    const needsBasement = allZones.some(r => {
      const exp = inferExplicitRoomFloorLevel(r);
      return (exp !== null && exp < 0) || inferRoomFunctionProfile(r).levelHint < 0;
    }) || floors.some(f => clampInt(f.level, 1, -10, 99) < 0);
    const maxExplicitLevel = Math.max(1, ...explicitLevels.filter(Number.isFinite));
    const hasTopOutdoor = explicitLevels.includes(Infinity) || allZones.some(r => inferRoomFunctionProfile(r).role === "deck");
    const avgCap = Math.max(4, Math.floor((cols * rows * 0.52) / 6));
    let desiredAboveCount = Math.max(
      floors.filter(f => clampInt(f.level, 1, -10, 99) >= 1).length,
      maxExplicitLevel,
      Math.ceil(allZones.length / avgCap)
    );
    if (hasTopOutdoor && desiredAboveCount < 2 && allZones.length >= 5) desiredAboveCount = 2;
    desiredAboveCount = Math.min(carrierType === "carrier" ? 99 : 5, desiredAboveCount);

    const existingByLevel = new Map();
    floors.forEach(f => existingByLevel.set(clampInt(f.level, 1, -10, 99), f));
    const makeVirtualFloor = (lvl) => {
      const ex = existingByLevel.get(lvl);
      const shapeKey = getCarrierOutlineShapeKey(carrierType);
      const outlineFn = window.LivingWorldStudioResidenceEnhanced?.generateOutlineCells;
      const shapeCells = ex?.shape_cells || (carrierType !== "carrier" && typeof outlineFn === "function" ? outlineFn(shapeKey, cols, rows, state.outlineVariant || 0) : null);
      const baseF = ex ? JSON.parse(JSON.stringify(ex)) : {
        id: `f_auto_${lvl < 0 ? "b" + Math.abs(lvl) : lvl}_${Date.now().toString(36)}`,
        name: lvl < 0 ? `B${Math.abs(lvl)} · 动力仓储层` : (lvl === 1 ? "1层 · 起居大厅" : (lvl === desiredAboveCount && hasTopOutdoor ? `${lvl}层 · 顶层甲板露台` : `${lvl}层 · 静谧起居层`)),
        level: lvl, grid_cols: cols, grid_rows: rows,
        ...(shapeCells ? { shape_cells: shapeCells } : {}), corridors: [], stairs: []
      };
      const lockedOnThis = allZones.filter(z => z.locked && z.layout && z.floor_id === baseF.id && window.LivingWorldRooms.roomFunction(z) !== "entryway");
      const lockSet = new Set();
      lockedOnThis.forEach(r => getRoomOccupiedCells(r).forEach(([x, y]) => lockSet.add(`${x},${y}`)));
      const cCor = buildCarrierCorridors(baseF, carrierType, lockSet);
      const pCor = (cCor && cCor.length) ? cCor : buildPlannedCorridors(baseF, organic, lockSet);
      baseF.corridors = pCor.length ? pCor : (baseF.corridors || []);
      if (lvl === 1 && (baseF.entrance?.side || "left") === "left") {
        const entry = allZones.find(room => window.LivingWorldRooms.roomFunction(room) === "entryway");
        const width = entry && (allowResize ? 2 : clampInt(entry.layout?.w || entry.w, 3, 1, 8));
        const main = baseF.corridors.find(c => c.x < width && c.w > width + 1);
        if (main) { main.w -= width - main.x; main.x = width; }
      }
      return { floor: baseF, isNew: !ex, lockedRooms: lockedOnThis };
    };

    const levels = new Set(carrierType === "carrier" ? existingByLevel.keys() : []);
    if (needsBasement && (carrierType !== "carrier" || ![...levels].some(level => level < 0))) levels.add(-1);
    if (carrierType === "carrier") {
      explicitLevels.filter(Number.isFinite).forEach(level => levels.add(level));
      const aboveCount = Math.max(1, Math.ceil(allZones.length / avgCap), hasTopOutdoor && allZones.length >= 5 ? 2 : 1);
      let remaining = aboveCount - [...levels].filter(level => level > 0).length;
      for (let lvl = 1; remaining > 0 && lvl <= 99; lvl += 1) {
        if (levels.has(lvl)) continue;
        levels.add(lvl);
        remaining -= 1;
      }
      desiredAboveCount = Math.max(...levels);
    } else {
      for (let lvl = 1; lvl <= desiredAboveCount; lvl += 1) levels.add(lvl);
    }
    if (allZones.some(room => window.LivingWorldRooms.roomFunction(room) === "entryway")) levels.add(1);
    const virtualFloors = [...levels].map(makeVirtualFloor);
    virtualFloors.sort((a, b) => a.floor.level - b.floor.level);
    return { virtualFloors, makeVirtualFloor, desiredAboveCount };
  }

  function simulateFloorPlacement(virtualFloor, lockedRooms, targetRooms) {
    const placements = new Map();
    const simRooms = lockedRooms.map(r => JSON.parse(JSON.stringify(r)));
    const overflow = [];
    let entrancePlaced = false;
    targetRooms.forEach(r => {
      const entry = window.LivingWorldRooms.roomFunction(r) === "entryway" && Number(virtualFloor.level) === 1;
      let slot;
      if (entry) {
        const cols = Number(virtualFloor.grid_cols) || DEF_COLS;
        const rows = Number(virtualFloor.grid_rows) || DEF_ROWS;
        const outline = getFloorValidCellSet(virtualFloor);
        const corridor = getValidCorridorCellSet(virtualFloor);
        const original = entranceList(virtualFloor)[0] || { x: 0, y: Math.floor(rows / 2) };
        const sides = [[-1, 0, "left", "right"], [1, 0, "right", "left"], [0, -1, "top", "bottom"], [0, 1, "bottom", "top"]];
        const valid = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && (!outline || outline.has(`${x},${y}`));
        const entranceVertical = ["left", "right"].includes(original.side);
        const entranceSpan = Math.max(2, Number(original.span) || Number(entranceVertical ? original.h : original.w) || 1);
        const entrySize = entry
          ? { w: entranceVertical ? 2 : entranceSpan, h: entranceVertical ? entranceSpan : 2 }
          : (r.layout || r);
        const w = Math.max(1, Number(entrySize.w) || 1), h = Math.max(1, Number(entrySize.h) || 1);
        let best = Infinity, exteriorDoor;
        for (let y = 0; y <= rows - h; y += 1) {
          for (let x = 0; x <= cols - w; x += 1) {
            const layout = { x, y, w, h };
            const cells = getRoomOccupiedCells(r, layout);
            if (!isCellsFree(virtualFloor, simRooms, cells, r.id)) continue;
            const shape = new Set(cells.map(cell => cell.join(",")));
            for (const [ox, oy] of cells) {
              for (const [dx, dy, side, innerSide] of sides) {
                let outside = true;
                for (let step = 1; step <= Math.max(cols, rows); step += 1) {
                  if (valid(ox + dx * step, oy + dy * step)) { outside = false; break; }
                }
                if (!outside) continue;
                let ix = ox, iy = oy;
                while (shape.has(`${ix - dx},${iy - dy}`)) { ix -= dx; iy -= dy; }
                if (!corridor.has(`${ix - dx},${iy - dy}`)) continue;
                const score = Math.abs(ox - original.x) + Math.abs(oy - original.y);
                if (score >= best) continue;
                best = score;
                slot = { ...layout, interiorDoor: { x: ix, y: iy, side: innerSide } };
                exteriorDoor = { ...original, x: ox, y: oy, side, w: entranceVertical ? 1 : entranceSpan, h: entranceVertical ? entranceSpan : 1, span: entranceSpan, orientation: side === "left" || side === "right" ? "vertical" : "horizontal", label: original.label || "主入户门" };
              }
            }
          }
        }
        if (slot && !entrancePlaced) {
          const existing = entranceList(virtualFloor);
          if (existing.length <= 1 && roomDoorCells(original).length <= 1) {
            virtualFloor.entrances = [exteriorDoor];
          } else virtualFloor.entrances = existing.map(p => ({ ...p }));
          virtualFloor.entrance = virtualFloor.entrances[0];
          entrancePlaced = true;
        }
      } else {
        slot = findFreeSlot(virtualFloor, simRooms, r, r.id, [], true) || findFreeSlot(virtualFloor, simRooms, r, r.id, [], false);
      }
      if (slot) {
        placements.set(r.id, slot);
        const copyR = JSON.parse(JSON.stringify(r));
        copyR.layout = slot;
        simRooms.push(copyR);
      } else {
        overflow.push(r);
      }
    });
    return { placements, overflow };
  }

  function previewSmartRelayout(allowResizeOpt = null) {
    if (allowResizeOpt !== null && state.afterResizeChoice) {
      const applyChoice = state.afterResizeChoice;
      state.afterResizeChoice = null;
      state.relayoutResizePrompt = false;
      return applyChoice(Boolean(allowResizeOpt));
    }
    if (state.inRoomInterior) return autoArrangeSelectedRoomFurniture();
    const { floors, floor, rooms, isBase } = getFloorsAndRooms();
    if (!floor) return toast("当前楼层暂无可排布内容。", "info");
    const allZones = isBase ? ((window.pack?.world_config?.indoor_zones) || rooms) : rooms;
    if (!allZones.length) return toast("当前暂无可排布房间。", "info");

    if (allowResizeOpt === null && isBase && el("feRelayoutResizeModal")) {
      state.relayoutResizePrompt = true;
      renderAll();
      return;
    }
    const allowResize = Boolean(allowResizeOpt);
    state.relayoutResizePrompt = false;

    const styleSel = el("carrierCraftStyle");
    if (styleSel && styleSel.value) state.craftStyle = styleSel.value === "organic" ? "organic" : "grid";
    const organic = state.craftStyle === "organic";
    const carrierType = getActiveCarrierType();

    if (!isBase) {
      const lockedRooms = rooms.filter(r => Boolean(r.locked) && r.layout);
      const lockedCellSet = new Set();
      lockedRooms.forEach(r => getRoomOccupiedCells(r).forEach(([x, y]) => lockedCellSet.add(`${x},${y}`)));
      const plannedCor = buildPlannedCorridors(floor, organic, lockedCellSet);
      const virtualFloor = { ...floor, corridors: plannedCor.length ? plannedCor : (floor.corridors || []) };
      const unlocked = rooms.filter(r => !(Boolean(r.locked) && r.layout));
      const simRes = simulateFloorPlacement(virtualFloor, lockedRooms, unlocked);
      state.relayoutPreview = {
        floorId: floor.id, snapshotBefore: calcFloorSnapshot(floor, rooms),
        placements: simRes.placements, suggestedCorridor: plannedCor, replaceCorridors: plannedCor.length > 0,
        multiFloorPlan: null, allowResize, unplacedNames: simRes.overflow.map(r => r.name)
      };
      renderAll();
      return;
    }

    const planRes = executeCrossFloorRelayoutSimulation(floors, floor, rooms, allZones, organic, carrierType, allowResize);
    state.relayoutPreview = planRes.preview;
    renderAll();
    toast(planRes.message, planRes.preview.unplacedNames.length ? "err" : "info");
  }

  function assignRoomsToVirtualFloors(virtualFloors, floor, allZones, desiredAboveCount, allowResize) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const floorByLevel = new Map(virtualFloors.map(vf => [vf.floor.level, vf]));
    const basementVf = virtualFloors.find(vf => vf.floor.level < 0) || null;
    const groundVf = floorByLevel.get(1) || virtualFloors[0];
    const topVf = virtualFloors[virtualFloors.length - 1];
    const midVfs = virtualFloors.filter(vf => vf.floor.level >= 2 && vf !== topVf);
    const quietPool = midVfs.length ? midVfs : (topVf !== groundVf ? [topVf] : [groundVf]);

    const buckets = new Map(virtualFloors.map(vf => [vf.floor.id, []]));
    const resizedSizes = new Map();
    allZones.forEach(z => {
      if (z.locked && z.layout && window.LivingWorldRooms.roomFunction(z) !== "entryway") {
        const hostVf = virtualFloors.find(vf => vf.floor.id === z.floor_id) || groundVf;
        buckets.get(hostVf.floor.id).push(z);
        return;
      }
      const prof = inferRoomFunctionProfile(z);
      let nw = clampInt((z.layout && z.layout.w) || z.w, 3, 1, Math.min(8, cols - 2));
      let nh = clampInt((z.layout && z.layout.h) || z.h, 2, 1, Math.min(6, rows - 2));
      if (allowResize) {
        nw = Math.min(cols - 2, Math.max(2, prof.targetW));
        nh = Math.min(rows - 2, Math.max(2, prof.targetH));
      }
      resizedSizes.set(z.id, { w: nw, h: nh });
      const expLvl = inferExplicitRoomFloorLevel(z);
      let chosenVf = groundVf;
      if (expLvl !== null) {
        chosenVf = floorByLevel.get(expLvl) || (expLvl > desiredAboveCount ? topVf : expLvl < 0 ? (basementVf || groundVf) : groundVf);
      } else if (prof.levelHint === 99) chosenVf = topVf;
      else if (prof.levelHint < 0 || inferNoiseLevel(z) === "noisy") chosenVf = basementVf || groundVf;
      else if (prof.floorKey === "ground") chosenVf = groundVf;
      else if (prof.floorKey === "upper" || inferNoiseLevel(z) === "quiet") {
        chosenVf = quietPool.reduce((b, c) => (buckets.get(c.floor.id).length < buckets.get(b.floor.id).length ? c : b), quietPool[0]);
      } else {
        chosenVf = virtualFloors.filter(vf => vf.floor.level >= 1).reduce((b, c) => (buckets.get(c.floor.id).length < buckets.get(b.floor.id).length ? c : b), groundVf);
      }
      buckets.get(chosenVf.floor.id).push(z);
    });
    return { buckets, resizedSizes, groundVf };
  }

  function executeCrossFloorRelayoutSimulation(floors, floor, rooms, allZones, organic, carrierType, allowResize) {
    const { virtualFloors, makeVirtualFloor, desiredAboveCount } = buildCrossFloorPlan(floors, floor, rooms, allZones, organic, carrierType, allowResize);
    const { buckets, resizedSizes, groundVf } = assignRoomsToVirtualFloors(virtualFloors, floor, allZones, desiredAboveCount, allowResize);
    const placementsByFloor = new Map();
    const roomTargetFloor = new Map();
    const overflowPool = [];
    virtualFloors.forEach(vf => {
      const sizedList = buckets.get(vf.floor.id).filter(r => !vf.lockedRooms.includes(r)).map(r => {
        const sz = resizedSizes.get(r.id) || { w: r.w || 3, h: r.h || 2 };
        const copyR = JSON.parse(JSON.stringify(r));
        copyR.w = sz.w; copyR.h = sz.h; copyR.layout = { x: 0, y: 0, w: sz.w, h: sz.h };
        return copyR;
      });
      sizedList.sort((a, b) => {
        const entryOrder = Number(window.LivingWorldRooms.roomFunction(b) === "entryway") - Number(window.LivingWorldRooms.roomFunction(a) === "entryway");
        if (entryOrder) return entryOrder;
        const na = inferNoiseLevel(a), nb = inferNoiseLevel(b);
        if (na !== nb) return na === "noisy" ? -1 : (nb === "noisy" ? 1 : (na === "quiet" ? 1 : -1));
        return ((b.w || 3) * (b.h || 2)) - ((a.w || 3) * (a.h || 2));
      });
      const res = simulateFloorPlacement(vf.floor, vf.lockedRooms, sizedList);
      const simRooms = vf.lockedRooms.map(r => JSON.parse(JSON.stringify(r)));
      res.placements.forEach((lay, rid) => {
        roomTargetFloor.set(rid, vf.floor.id);
        const orig = sizedList.find(x => x.id === rid);
        if (orig) { const c = JSON.parse(JSON.stringify(orig)); c.layout = lay; simRooms.push(c); }
      });
      placementsByFloor.set(vf.floor.id, { res, simRooms });
      res.overflow.forEach(r => overflowPool.push(r));
    });

    const stillOverflow = [];
    overflowPool.forEach(r => {
      if (window.LivingWorldRooms.roomFunction(r) === "entryway") { stillOverflow.push(r); return; }
      let placed = false;
      for (const vf of virtualFloors) {
        const entry = placementsByFloor.get(vf.floor.id);
        const slot = findFreeSlot(vf.floor, entry.simRooms, r, r.id, [], true) || findFreeSlot(vf.floor, entry.simRooms, r, r.id, [], false);
        if (slot) {
          entry.res.placements.set(r.id, slot);
          const c = JSON.parse(JSON.stringify(r)); c.layout = slot; entry.simRooms.push(c);
          roomTargetFloor.set(r.id, vf.floor.id); placed = true; break;
        }
      }
      const nextLvl = Math.max(...virtualFloors.map(v => v.floor.level)) + 1;
      if (!placed && (carrierType === "carrier" ? nextLvl <= 99 : virtualFloors.length < 6)) {
        const extraVf = makeVirtualFloor(nextLvl);
        extraVf.floor.name = `${nextLvl}层 · 扩展生活区`;
        virtualFloors.push(extraVf);
        const entry = { res: { placements: new Map(), overflow: [] }, simRooms: [] };
        placementsByFloor.set(extraVf.floor.id, entry);
        const slot = findFreeSlot(extraVf.floor, entry.simRooms, r, r.id, [], true) || findFreeSlot(extraVf.floor, entry.simRooms, r, r.id, [], false);
        if (slot) {
          entry.res.placements.set(r.id, slot);
          const c = JSON.parse(JSON.stringify(r)); c.layout = slot; entry.simRooms.push(c);
          roomTargetFloor.set(r.id, extraVf.floor.id); placed = true;
        }
      }
      if (!placed) stillOverflow.push(r);
    });

    let sharedStairPos = null;
    if (virtualFloors.length > 1) {
      const corSets = virtualFloors.map(vf => getValidCorridorCellSet(vf.floor));
      const commonCor = [...corSets[0]].filter(k => corSets.every(s => s.has(k)));
      if (commonCor.length) {
        const [sx, sy] = commonCor[Math.floor(commonCor.length / 2)].split(",").map(Number);
        sharedStairPos = { x: sx, y: sy };
      } else {
        const f1Cor = getValidCorridorCellSet(groundVf.floor);
        if (f1Cor.size) { const [sx, sy] = [...f1Cor][0].split(",").map(Number); sharedStairPos = { x: sx, y: sy }; }
      }
    }

    const curEntry = placementsByFloor.get(floor.id);
    const curVf = virtualFloors.find(vf => vf.floor.id === floor.id);
    const unplacedNames = stillOverflow.map(r => r.name);
    const newFloorCount = virtualFloors.filter(v => v.isNew).length;
    return {
      preview: {
        floorId: floor.id, snapshotBefore: calcFloorSnapshot(floor, rooms),
        placements: curEntry ? curEntry.res.placements : new Map(),
        suggestedCorridor: curVf ? curVf.floor.corridors : [], replaceCorridors: true,
        allowResize, resizedSizes,
        multiFloorPlan: { virtualFloors, placementsByFloor, roomTargetFloor, sharedStairPos, carrierType },
        unplacedNames, entryBlocked: stillOverflow.some(r => window.LivingWorldRooms.roomFunction(r) === "entryway")
      },
      message: `跨楼层智能重排预览已生成（共 ${virtualFloors.length} 层${newFloorCount ? `，含新建 ${newFloorCount} 层` : ""}，${allowResize ? "已按功能优化尺寸" : "保持原尺寸"}），请点「应用重排到草稿」生效。`
    };
  }

  function applyRelayoutPreview() {
    const readonlyCtx = getFloorsAndRooms(false);
    const pre = state.relayoutPreview;
    if (!pre || !readonlyCtx.floor || pre.floorId !== readonlyCtx.floor.id) return;
    if (pre.entryBlocked) return toast("首层外缘没有同时连通室外与走廊的玄关位置。请调整楼层轮廓或房间尺寸后重试。", "err");
    if (calcFloorSnapshot(readonlyCtx.floor, readonlyCtx.rooms) !== pre.snapshotBefore) {
      state.relayoutPreview = null;
      renderAll();
      toast("检测到预览后楼层已被修改，旧预览已自动作废，请重新点击「智能重排」。", "err");
      return;
    }
    const { floors, floor, rooms, isBase } = getFloorsAndRooms(true);
    if (!floor || pre.floorId !== floor.id) return;

    if (isBase && pre.multiFloorPlan) {
      const mfp = pre.multiFloorPlan;
      const wc = window.pack.world_config;
      const existingMap = new Map(floors.map(f => [f.id, f]));
      mfp.virtualFloors.forEach((vf, idx) => {
        let targetFl = existingMap.get(vf.floor.id);
        if (!targetFl) {
          targetFl = JSON.parse(JSON.stringify(vf.floor));
          delete targetFl.rooms;
          floors.push(targetFl);
          existingMap.set(targetFl.id, targetFl);
        } else {
          targetFl.corridors = vf.floor.corridors.map((c, ci) => ({ ...c, id: `cor_auto_${Date.now().toString(36)}_${idx}_${ci + 1}` }));
          targetFl.entrances = entranceList(vf.floor).map(p => ({ ...p }));
          if (vf.floor.shape_cells) targetFl.shape_cells = JSON.parse(JSON.stringify(vf.floor.shape_cells));
          else delete targetFl.shape_cells;
        }
        delete targetFl.rooms;
        if (mfp.virtualFloors.length > 1 && mfp.sharedStairPos && (targetFl.stairs || []).length <= 1) {
          const validSet = getFloorValidCellSet(targetFl);
          let sx = mfp.sharedStairPos.x, sy = mfp.sharedStairPos.y;
          if (validSet && !validSet.has(`${sx},${sy}`)) {
            const c0 = (targetFl.corridors && targetFl.corridors[0]) || { x: 1, y: 1 };
            sx = c0.x; sy = c0.y;
          }
          const oldSt = Array.isArray(targetFl.stairs) && targetFl.stairs[0] ? targetFl.stairs[0] : {};
          targetFl.stairs = [{
            id: oldSt.id || `st_align_${targetFl.id}`,
            x: sx, y: sy,
            w: oldSt.w || 1, h: oldSt.h || 1,
            kind: mfp.carrierType === "carrier" ? "elevator" : (oldSt.kind || "stairs"),
            orientation: oldSt.orientation || "horizontal",
            alignment_id: "stair_main",
            label: mfp.carrierType === "carrier" ? "升降梯" : "主楼梯"
          }];
        }
        if (clampInt(targetFl.level, 1, -10, 99) === 1 && !Array.isArray(targetFl.entrances) && !targetFl.entrance) {
          const c0 = (targetFl.corridors && targetFl.corridors[0]) || { x: 0, y: Math.floor((targetFl.grid_rows || DEF_ROWS) / 2) };
          targetFl.entrance = { x: c0.x, y: c0.y, side: "left", w: 1, h: 1, label: "主入户大门" };
        }
        targetFl.entrances = entranceList(targetFl).map(p => ({ ...p }));
        if (targetFl.entrances.length) targetFl.entrance = targetFl.entrances[0];
        else delete targetFl.entrance;
      });
      floors.sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1));

      const flObjMap = new Map(floors.map(f => [f.id, f]));
      (wc.indoor_zones || []).forEach(rm => {
        if (rm.locked && rm.layout && window.LivingWorldRooms.roomFunction(rm) !== "entryway") return;
        const tgtFid = mfp.roomTargetFloor.get(rm.id);
        const entry = tgtFid ? mfp.placementsByFloor.get(tgtFid) : null;
        const lay = entry ? entry.res.placements.get(rm.id) : null;
        if (tgtFid && lay) {
          rm.floor_id = tgtFid;
          rm.layout = { x: lay.x, y: lay.y, w: lay.w, h: lay.h };
          rm.w = lay.w; rm.h = lay.h;
          if (pre.allowResize && Array.isArray(rm.furniture) && rm.furniture.length) {
            rm.furniture = makeSafeResizedFurniture(rm, lay.w, lay.h);
          }
          const targetFl = flObjMap.get(tgtFid);
          const door = lay.interiorDoor || (targetFl ? computeDoorTowardCorridor(targetFl, lay, [], rm) : null);
          if (door) rm.door = door; else delete rm.door;
        }
      });

      state.floorIdx = Math.max(0, Math.min(floors.length - 1, state.floorIdx));
      state.relayoutPreview = null;
      fitFloorViewBox();
      markDirty();
      renderAll();
      toast(`已完成跨 ${floors.length} 层智能重排（楼梯已竖向对齐，房间以 indoor_zones 权威存储）！`, "ok");
      return;
    }

    if (pre.replaceCorridors && Array.isArray(pre.suggestedCorridor) && pre.suggestedCorridor.length) {
      floor.corridors = pre.suggestedCorridor.map((c, idx) => ({ ...c, id: `cor_auto_${Date.now().toString(36)}_${idx + 1}` }));
    }
    const occupied = new Set();
    (floor.corridors || []).forEach(c => {
      for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) occupied.add(`${x},${y}`);
    });
    rooms.forEach(r => {
      if (r.locked && r.layout) {
        getRoomOccupiedCells(r).forEach(([x, y]) => occupied.add(`${x},${y}`));
        return;
      }
      const p = pre.placements.get(r.id);
      if (p) {
        r.layout = { ...p }; r.w = p.w; r.h = p.h;
        getRoomOccupiedCells(r).forEach(([x, y]) => occupied.add(`${x},${y}`));
        const door = computeDoorTowardCorridor(floor, p, [], r);
        if (door) r.door = door; else delete r.door;
      }
    });
    state.relayoutPreview = null;
    markDirty();
    renderAll();
    toast("已应用排布到草稿，请记得点击顶部保存世界包。", "ok");
  }

  function cancelRelayoutPreview() {
    state.relayoutPreview = null;
    renderAll();
  }

  async function runServerCraftCarrier(arg1 = "", styleOverride = "") {
    if (state.mode !== "base") return toast("载体一键拼合仅适用于主住所平面图。", "info");
    const opts = async (arg1 && typeof arg1 === "object") ? arg1 : { carrier: arg1, style: styleOverride };
    const carrierType = String(
      opts.carrier ||
      (el("carrierCraftType") && el("carrierCraftType").value) ||
      (el("packCarrierType") && el("packCarrierType").value) ||
      (window.pack && window.pack.pack_meta && window.pack.pack_meta.carrier_type) ||
      "apartment"
    ).trim().toLowerCase();
    const style = String(
      opts.style ||
      (el("carrierCraftStyle") && el("carrierCraftStyle").value) ||
      state.craftStyle ||
      "grid"
    ).trim().toLowerCase();
    state.craftStyle = style === "organic" ? "organic" : "grid";

    // 若未经过网页内确认层，先打开网页内确认层，彻底告别原生阻塞 await window.studioConfirm()
    if (!opts.skipConfirm && typeof window.craftCarrierLayoutServer === "function" && el("floorCraftConfirmPop")) {
      return window.craftCarrierLayoutServer();
    }
    if (getFloorsAndRooms().allZones?.length) return previewSmartRelayout();

    if (window.hostConnected && typeof window.apiCall === "function") {
      try {
        const res = await window.apiCall("POST", "floor/craft", { carrier_type: carrierType, style: state.craftStyle });
        const payload = window.extractPayload(res);
        if (payload && typeof window.applyBootstrapPayload === "function") {
          window.applyBootstrapPayload(payload, {
            syncPack: true, resetFormsOnSync: true, syncConfig: false,
            updateApplied: true, updateEditorBaseVersion: true, applyLiveState: true
          });
        }
        state.floorIdx = 0;
        fitFloorViewBox();
        renderAll();
        toast((res && res.message) || "多载体空间拼合完成！", "ok");
      } catch (err) {
        toast((err && err.message) || String(err), "err");
      }
    } else {
      // 离线模式也能就地按载体轮廓与风格即时生成预览平面，确保 100% 响应
      previewSmartRelayout();
      toast("离线预览模式：已按所选风格就地规划当前楼层平面。", "ok");
    }
  }

  function countCorridorComponents(floor) {
    const corSet = getValidCorridorCellSet(floor);
    if (!corSet.size) return 0;
    const visited = new Set();
    let components = 0;
    corSet.forEach(startKey => {
      if (visited.has(startKey)) return;
      components += 1;
      const queue = [startKey];
      visited.add(startKey);
      while (queue.length) {
        const cur = queue.shift();
        const [cx, cy] = cur.split(",").map(Number);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
          const nk = `${cx + dx},${cy + dy}`;
          if (corSet.has(nk) && !visited.has(nk)) {
            visited.add(nk);
            queue.push(nk);
          }
        });
      }
    });
    return components;
  }

  function evaluatePhysicalRules(floors, floor, rooms) {
    const warns = [];
    if (!floor) return warns;
    const lvl = clampInt(floor.level, 1, -10, 99);
    if (lvl === 1 && !floor.entrance) {
      warns.push("一楼缺少主入户大门，建议点击「设一楼入户门」补全。");
    }
    if (floors.length > 1 && (!Array.isArray(floor.stairs) || !floor.stairs.length)) {
      warns.push("多层建筑本层尚未设置楼梯，建议点击「放/移楼梯」确保上下层连通。");
    }
    const corComps = countCorridorComponents(floor);
    if (corComps > 1) {
      warns.push(`当前楼层走廊分成 ${corComps} 段互不连通，建议绘制连廊将各走廊接通。`);
    }
    for (let i = 0; i < rooms.length; i++) {
      const r1 = rooms[i];
      if (!r1.layout) continue;
      const n1 = inferNoiseLevel(r1);
      if (n1 === "normal") continue;
      for (let j = i + 1; j < rooms.length; j++) {
        const r2 = rooms[j];
        if (!r2.layout) continue;
        const n2 = inferNoiseLevel(r2);
        if (((n1 === "quiet" && n2 === "noisy") || (n1 === "noisy" && n2 === "quiet")) && roomsShareWall(r1.layout, r2.layout)) {
          warns.push(`动静隔离违规：安静区「${r1.name}」与重噪区「${r2.name}」共墙相邻，请移开其中一间！`);
        }
      }
    }
    return warns;
  }

  function fitFloorViewBox() {
    const { floor } = getFloorsAndRooms();
    if (!floor) return;
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    state.vb = { x: -48, y: -44, w: cols * CELL + 96, h: rows * CELL + 88 };
    state.fitWidth = state.vb.w;
  }

  function applyFloorViewport(svg) {
    const { x, y, w, h } = state.vb;
    svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
    const badge = el("feZoomRatio");
    if (badge) badge.textContent = `${Math.round(100 * (state.fitWidth || w) / w)}%`;
  }

  let floorViewportFrame = 0;
  function scheduleFloorViewport(svg) {
    if (floorViewportFrame) return;
    floorViewportFrame = requestAnimationFrame(() => {
      floorViewportFrame = 0;
      if (state.inRoomInterior) {
        const { x, y, w, h } = state.roomVb;
        svg.setAttribute("viewBox", `${x} ${y} ${w} ${h}`);
      } else applyFloorViewport(svg);
    });
  }

  let floorZoomTimer;
  function zoomFloor(factor, point) {
    const svg = el("feSvg");
    if (!svg || state.inRoomInterior || state.drag || state.pan) return;
    const vb = state.vb;
    const base = state.fitWidth || vb.w;
    const ratio = Math.max(base / 3, Math.min(base * 2, vb.w / factor)) / vb.w;
    const anchor = point || { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 };
    state.vb = { x: anchor.x + (vb.x - anchor.x) * ratio, y: anchor.y + (vb.y - anchor.y) * ratio,
      w: vb.w * ratio, h: vb.h * ratio };
    scheduleFloorViewport(svg);
    clearTimeout(floorZoomTimer);
    floorZoomTimer = setTimeout(() => { if (!state.drag && !state.pan && !state.inRoomInterior) renderSvg(); }, 120);
  }

  function floorPeople(floors, isBase) {
    const byFloor = new Map();
    const lead = el("feLocateLead");
    const name = String(window.pack?.pack_meta?.character_name || el("packCharacterName")?.value || "").trim();
    if (lead) {
      lead.hidden = !isBase;
      lead.textContent = name ? `定位 ${name}` : "定位角色";
    }
    if (!isBase) return;
    const zones = getFloorsAndRooms().allZones?.filter(Boolean) || [];
    const add = (room, label, main) => {
      if (!room) return;
      const index = Math.max(0, floors.findIndex(floor => floor.id === room.floor_id));
      if (!byFloor.has(index)) byFloor.set(index, []);
      byFloor.get(index).push({ label, main });
    };
    const presence = window.studioPresence?.();
    add(presence?.room || (presence?.indoors && !zones.length ? { floor_id: floors[0]?.id } : null), name || "角色", true);
    for (const row of showStudioPeople ? window.studioPeople?.() || [] : []) {
      if (row.location_type === "indoor" || row.zone_id) add(window.studioPlace?.(zones, row.spot, row.zone_id), row.name, false);
    }
    el("feFloorTabs")?.querySelectorAll("button").forEach((button, index) => {
      button.querySelector(".fe-floor-presence")?.remove();
      const rows = byFloor.get(index);
      button.title = rows?.map(row => row.label).join("、") || "";
      if (!rows?.length) return;
      const mark = document.createElement("span");
      mark.className = `fe-floor-presence${rows.some(row => row.main) ? " fe-floor-lead" : ""}`;
      mark.textContent = `${rows.length}人`;
      button.append(mark);
    });
  }

  // ---------- 安全 Unicode 断行与像素级门/门弧/楼梯/邻室标签避让 ----------
  function rectsOverlapPx(a, b) {
    return !(a.x2 <= b.x1 || a.x1 >= b.x2 || a.y2 <= b.y1 || a.y1 >= b.y2);
  }

  function safeSliceCodePoints(str, maxLen) {
    if (!str) return "";
    const arr = Array.from(String(str));
    return arr.length <= maxLen ? String(str) : arr.slice(0, maxLen).join("");
  }

  function estimateCharWidth(ch, fontSize) {
    const cp = ch.codePointAt(0) || 0;
    if (cp > 0xff) return fontSize * 1.02;
    if ("WM@#%&".includes(ch)) return fontSize * 0.92;
    if ("ilI1.,|:;'`! ".includes(ch)) return fontSize * 0.36;
    return fontSize * 0.64;
  }

  function estimateLineWidth(line, fontSize) {
    return Array.from(String(line || "")).reduce((acc, c) => acc + estimateCharWidth(c, fontSize), 0);
  }

  function floorRoomLabelBase(cols, rows) {
    const largeSide = Math.max(cols, rows * DEF_COLS / DEF_ROWS);
    return Math.min(30, 15 + Math.max(0, largeSide - DEF_COLS) * .4);
  }

  function labelValue(field, value) {
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
    const n = Number(value), [min, max] = labelLimits[field];
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : null;
  }

  function labelFields(item, includeDefaults = false) {
    const fields = {};
    for (const field in labelLimits) {
      if (includeDefaults || Object.hasOwn(item, field)) fields[field] = labelValue(field, item[field]);
    }
    return fields;
  }

  function labelScale(item, kind) {
    return labelValue("label_scale", item.label_scale) ?? labelPercents[kind] / 100;
  }

  function requestLabelRedraw() {
    if (floorLabelFrame == null) floorLabelFrame = requestAnimationFrame(() => {
      floorLabelFrame = undefined;
      if (state.drag?.type !== "label") redrawFloorLabels?.();
    });
  }

  function mountLabelControls() {
    const template = el("feLabelControlsTemplate");
    if (!template) return;
    el("feViewportTools").appendChild(template.content.cloneNode(true));
    const popover = el("feLabelPopover"), toggle = el("feLabelToggle");
    popover.addEventListener("toggle", () => {
      if (popover.matches(":popover-open")) {
        const bounds = toggle.getBoundingClientRect();
        popover.style.left = `${Math.max(8, Math.min(bounds.left, window.innerWidth - popover.offsetWidth - 8))}px`;
        popover.style.top = `${bounds.bottom + popover.offsetHeight + 12 > window.innerHeight
          ? Math.max(8, bounds.top - popover.offsetHeight - 5) : bounds.bottom + 5}px`;
      }
    });
    const dragToggle = popover.querySelector("#feAllowLabelDrag");
    if (dragToggle) {
      dragToggle.checked = allowLockedLabelDrag;
      dragToggle.addEventListener("change", () => {
        allowLockedLabelDrag = dragToggle.checked;
        writeLabelPreference(labelDragPreference, allowLockedLabelDrag ? "1" : "0");
        requestLabelRedraw();
      });
    }
    for (const slider of popover.querySelectorAll("[data-label-category]")) {
      const kind = slider.dataset.labelCategory, output = slider.nextElementSibling;
      const pref = `lw_floor_${kind}_label_percent`;
      if (!initializedLabelPercents.has(kind)) {
        const saved = Number(readLabelPreference(pref));
        if (saved >= 70 && saved <= 220) labelPercents[kind] = saved;
        initializedLabelPercents.add(kind);
      }
      slider.value = labelPercents[kind];
      const sync = () => {
        labelPercents[kind] = slider.valueAsNumber;
        output.value = `${labelPercents[kind]}%`;
        slider.setAttribute("aria-valuetext", output.value);
      };
      sync();
      slider.addEventListener("input", () => {
        sync();
        writeLabelPreference(pref, String(labelPercents[kind]));
        el("feLabelScale")?.syncLabelScale?.();
        requestLabelRedraw();
      });
    }
  }

  const floorLabelSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  let floorLabelContext;

  // 测量字形墨迹而不是只按字符数估宽，同时把描边计入可用空间。
  function fitFloorLabel(name, box, targetSize, family, maxLines, minSize) {
    const width = box.x2 - box.x1, height = box.y2 - box.y1;
    if (width < 7 || height < 7) return null;
    const text = String(name).replace(/\s+/g, " ").trim();
    if (!text) return null;
    const ctx = floorLabelContext ??= document.createElement("canvas").getContext("2d");
    if (ctx) { ctx.font = `700 100px ${family}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; }
    const cache = new Map();
    const measure = str => {
      if (!cache.has(str)) {
        const m = ctx?.measureText(str);
        cache.set(str, {
          width: m ? Math.max(m.width / 2, m.actualBoundingBoxLeft || 0, m.actualBoundingBoxRight || 0) / 50 : estimateLineWidth(str, 1),
          ascent: m ? (m.actualBoundingBoxAscent ?? 85) / 100 : .85,
          descent: m ? (m.actualBoundingBoxDescent ?? 20) / 100 : .2
        });
      }
      return cache.get(str);
    };
    const makeLayout = (lines, size, complete) => {
      const stroke = Math.max(1.2, size * .115);
      let bottom = stroke / 2 + .5, inkWidth = 0;
      const positions = [];
      for (const line of lines) {
        const m = measure(line);
        inkWidth = Math.max(inkWidth, m.width * size + stroke + 1);
        if (inkWidth > width) return null;
        positions.push({ line, y: bottom + m.ascent * size });
        bottom += (m.ascent + m.descent) * size + stroke + 1;
      }
      bottom -= stroke / 2 + .5;
      return bottom <= height ? { box, size, stroke, positions, height: bottom, width: inkWidth, complete } : null;
    };
    let chars;
    const getChars = () => chars ??= floorLabelSegmenter
      ? Array.from(floorLabelSegmenter.segment(text), part => part.segment) : Array.from(text);
    const splitAtWidth = (start, limit, size, suffix = "") => {
      const parts = getChars();
      const inkWidth = width - Math.max(1.2, size * .115) - 1;
      let lo = start, hi = limit;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (measure(parts.slice(start, mid).join("").trimEnd() + suffix).width * size <= inkWidth) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    };

    let fallback = null;
    for (const ratio of [1, .9, .8, .7, .6, .5, 0]) {
      const size = Math.max(minSize, targetSize * ratio);
      const single = makeLayout([text], size, true);
      if (single) return single;
      const parts = getChars();
      const end = splitAtWidth(0, parts.length, size);
      if (maxLines === 2 && end > 0 && end < parts.length) {
        // 尽量在词间断开；没有空格时按完整字素断开。
        const wordEnd = parts.lastIndexOf(" ", end);
        for (const cut of new Set([wordEnd > end * .6 ? wordEnd : end, end])) {
          const first = parts.slice(0, cut).join("").trimEnd();
          const second = parts.slice(cut).join("").trimStart();
          const wrapped = makeLayout([first, second], size, true);
          if (wrapped) return wrapped;
          if (!fallback || fallback.size === size && fallback.positions.length === 1) {
            const restEnd = splitAtWidth(cut, parts.length, size, "…");
            if (restEnd > cut) fallback = makeLayout([first, parts.slice(cut, restEnd).join("").trim() + "…"], size, false) || fallback;
          }
        }
      }
      if (!fallback && (ratio <= .9 || size === minSize)) {
        const cut = splitAtWidth(0, parts.length, size, "…");
        if (cut > 0) fallback = makeLayout([parts.slice(0, cut).join("").trimEnd() + "…"], size, false);
      }
      if (size === minSize) break;
    }
    return fallback;
  }

  // 只在连续占用格组成的矩形内排字；门弧把矩形切出侧边或下方的候选区。
  function roomFloorLabelBoxes(cells, cellSet, northDoors, avatarTop) {
    const top = Math.min(...cells.map(([, y]) => y));
    const boxes = [];
    for (let y = top; y <= top + 1; y++) {
      const xs = cells.filter(([, cy]) => cy === y).map(([x]) => x).sort((a, b) => a - b);
      for (let i = 0; i < xs.length;) {
        const first = xs[i++];
        let last = first;
        while (xs[i] === last + 1) last = xs[i++];
        const width = (last - first + 1) * CELL, inset = Math.max(4, width * .06);
        const continues = Array.from({ length: last - first + 1 }, (_, j) => first + j).every(x => cellSet.has(`${x},${y + 1}`));
        const box = { x1: first * CELL + inset, x2: (last + 1) * CELL - inset,
          y1: y * CELL + 4, y2: Math.min(avatarTop, (y + (continues ? 2 : 1)) * CELL - 4) };
        if (box.y2 - box.y1 < 7) continue;
        let free = [box];
        for (const door of northDoors) {
          free = free.flatMap(area => rectsOverlapPx(area, door) ? [
            { ...area, x2: door.x1 }, { ...area, x1: door.x2 },
            { ...area, y1: door.y2 }
          ].filter(part => part.x2 - part.x1 >= 7 && part.y2 - part.y1 >= 7) : [area]);
        }
        boxes.push(...free);
      }
    }
    return boxes;
  }

  function labelRect(rect, inset = 0) {
    const x = Number(rect.x), y = Number(rect.y);
    return { x1: x * CELL + inset, y1: y * CELL + inset,
      x2: (x + Number(rect.w)) * CELL - inset, y2: (y + Number(rect.h)) * CELL - inset };
  }

  function labelSafeBoxes(cells, cellSet, inset, limit) {
    if (!cells.length) return [];
    const xs = cells.map(([x]) => x), ys = cells.map(([, y]) => y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    const boxes = [];
    const add = (x, y, w, h) => {
      const box = labelRect({ x, y, w, h }, inset);
      if (limit) {
        box.x1 = Math.max(box.x1, limit.x1); box.x2 = Math.min(box.x2, limit.x2);
        box.y1 = Math.max(box.y1, limit.y1); box.y2 = Math.min(box.y2, limit.y2);
      }
      if (box.x2 > box.x1 && box.y2 > box.y1) boxes.push(box);
    };
    if (cells.length === (right - left + 1) * (bottom - top + 1)) {
      add(left, top, right - left + 1, bottom - top + 1);
      return boxes;
    }
    // 枚举不可再向上下延长的连续矩形，允许跨内部格线但避开异形缺口。
    for (let y = top; y <= bottom; y++) {
      const heights = Array(right - left + 1).fill(true);
      for (let end = y; end <= bottom; end++) {
        let any = false;
        for (let i = 0; i < heights.length; i++) {
          heights[i] = heights[i] && cellSet.has(`${left + i},${end}`);
          any ||= heights[i];
        }
        if (!any) break;
        for (let i = 0; i < heights.length;) {
          if (!heights[i]) { i++; continue; }
          const start = i++;
          while (heights[i]) i++;
          let above = y > top, below = end < bottom;
          for (let j = start; j < i && (above || below); j++) {
            above &&= cellSet.has(`${left + j},${y - 1}`);
            below &&= cellSet.has(`${left + j},${end + 1}`);
          }
          if (!above && !below) add(left + start, y, i - start, end - y + 1);
        }
      }
    }
    return boxes;
  }

  function clampLabelCenter(point, layout, boxes, anchorBounds) {
    const hw = layout.width / 2, hh = layout.height / 2;
    let nearest = null, distance = Infinity;
    for (const box of boxes) {
      const x1 = Math.max(box.x1 + hw, anchorBounds.x1), x2 = Math.min(box.x2 - hw, anchorBounds.x2);
      const y1 = Math.max(box.y1 + hh, anchorBounds.y1), y2 = Math.min(box.y2 - hh, anchorBounds.y2);
      if (x2 < x1 || y2 < y1) continue;
      const x = Math.max(x1, Math.min(x2, point.x)), y = Math.max(y1, Math.min(y2, point.y));
      const d = (x - point.x) ** 2 + (y - point.y) ** 2;
      if (d < distance) { nearest = { x, y }; distance = d; }
    }
    return nearest;
  }

  function bestLabelLayout(name, boxes, size, family, lines, min) {
    let best;
    for (const box of boxes) {
      const layout = fitFloorLabel(name, box, size, family, lines, min);
      if (layout && (!best || (layout.complete !== best.complete ? layout.complete :
        layout.size > best.size || (layout.size === best.size && layout.positions.length < best.positions.length)))) best = layout;
      if (best?.complete && best.size === size && best.positions.length === 1) break;
    }
    return best;
  }

  function corridorLabelSpot(cor, stairs) {
    const { x1, y1, x2, y2 } = labelRect(cor);
    const center = { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
    const obstacles = stairs.filter(Boolean).map(st => labelRect({ ...st, w: Math.max(1, Number(st.w) || 1), h: Math.max(1, Number(st.h) || 1) }));
    const blocked = ({ x, y }) => obstacles.some(b => x >= b.x1 && x < b.x2 && y >= b.y1 && y < b.y2);
    if (!blocked(center)) return { center };
    const horizontal = Number(cor.w) >= Number(cor.h);
    const candidates = [];
    for (let y = y1 + CELL / 2; y < y2; y += CELL) for (let x = x1 + CELL / 2; x < x2; x += CELL) {
      if (!blocked({ x, y })) candidates.push({ x, y });
    }
    const axis = p => Math.abs(horizontal ? p.y - center.y : p.x - center.x);
    const distance = p => Math.hypot(p.x - center.x, p.y - center.y);
    candidates.sort((a, b) => axis(a) - axis(b) || distance(a) - distance(b));
    if (!candidates.length) return { center };
    const spot = candidates[0];
    let left = x1 + 4, right = x2 - 4, top = y1 + 4, bottom = y2 - 4;
    for (const b of obstacles) {
      if (horizontal && b.y1 < spot.y + CELL / 2 && b.y2 > spot.y - CELL / 2) {
        if (b.x2 <= spot.x) left = Math.max(left, b.x2 + 2);
        if (b.x1 >= spot.x) right = Math.min(right, b.x1 - 2);
      }
      if (!horizontal && b.x1 < spot.x + CELL / 2 && b.x2 > spot.x - CELL / 2) {
        if (b.y2 <= spot.y) top = Math.max(top, b.y2 + 2);
        if (b.y1 >= spot.y) bottom = Math.min(bottom, b.y1 - 2);
      }
    }
    if (horizontal) { top = Math.max(top, spot.y - CELL / 2); bottom = Math.min(bottom, spot.y + CELL / 2); }
    else { left = Math.max(left, spot.x - CELL / 2); right = Math.min(right, spot.x + CELL / 2); }
    return { center: spot, free: { x1: left, y1: top, x2: right, y2: bottom }, horizontal };
  }

  function drawFloorLabel(layer, layout, { svg, item, kind, bounds, safeBoxes, center, selected, badge, editable }) {
    if (!layout) return;
    const { box, size, stroke, positions, height } = layout;
    const badgeLayout = kind === "room" && badge && positions.length === 1
      ? fitFloorLabel(`[${badge}]`, { ...box, y1: box.y1 + height + 1 }, 8, getComputedStyle(svg).fontFamily || "sans-serif", 1, 8)
      : null;
    const visibleBadge = badgeLayout?.complete ? badgeLayout : null;
    const width = Math.max(layout.width, visibleBadge?.width || 0);
    const groupHeight = height + (visibleBadge ? visibleBadge.height + 1 : 0);
    const groupLayout = { width, height: groupHeight };
    const rx = labelValue("label_rx", item.label_rx), ry = labelValue("label_ry", item.label_ry);
    const fixed = rx !== null || ry !== null;
    const areas = safeBoxes || (() => [box]);
    const point = center || { x: (box.x1 + box.x2) / 2, y: box.y1 + groupHeight / 2 };
    const desired = { x: rx === null ? point.x : bounds.x1 + rx * (bounds.x2 - bounds.x1),
      y: ry === null ? point.y : bounds.y1 + ry * (bounds.y2 - bounds.y1) };
    const start = clampLabelCenter(desired, groupLayout, fixed ? areas() : [box], bounds);
    if (!start) return;
    const className = `fe-${kind}-label-txt`;
    const frame = svgEl("g", { "pointer-events": "none" });
    const place = ({ x, y }) => frame.setAttribute("transform", `translate(${x - width / 2} ${y - groupHeight / 2})`);
    place(start);
    if (kind === "room") frame.appendChild(svgEl("rect", { width, height: groupHeight, rx: Math.min(5, size / 3),
      fill: "var(--card)", "fill-opacity": positions.length > 1 ? .84 : .69, "pointer-events": "none" }));
    if (editable) {
      frame.setAttribute("data-fe-label", kind);
      const hit = svgEl("rect", { class: "fe-label-hit", width, height: groupHeight, rx: 3, "pointer-events": "all" });
      frame.appendChild(hit);
      const tip = svgEl("title");
      tip.textContent = item.name || item.label || (kind === "room" ? "房间" : kind === "corridor" ? "走廊" : "家具");
      frame.appendChild(tip);
      const startDrag = ev => {
        if (ev.button !== 0 || state.drag || state.pan) return;
        ev.preventDefault();
        ev.stopPropagation();
        lastEditableRoomClick = null;
        const vb = state.inRoomInterior ? state.roomVb : state.vb;
        const inv = captureSvgInv(svg);
        const from = mapClientWithInv(svg, inv, ev.clientX, ev.clientY, vb);
        const dragBoxes = areas();
        state.drag = { type: "label", input: ev.type === "mousedown" ? "mouse" : "pointer", pointer: ev.pointerId, startX: ev.clientX, startY: ev.clientY, moved: false,
          item, kind, bounds, point: start,
          move(event) {
            const to = mapClientWithInv(svg, inv, event.clientX, event.clientY, vb);
            this.point = clampLabelCenter({ x: start.x + to.x - from.x, y: start.y + to.y - from.y }, groupLayout, dragBoxes, bounds) || start;
            place(this.point);
          },
          release: () => frame.classList.remove("fe-label-dragging") };
        if (ev.pointerId != null) svg.setPointerCapture(ev.pointerId);
        frame.classList.add("fe-label-dragging");
      };
      frame.onpointerdown = startDrag;
      frame.onmousedown = ev => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        if (!state.drag) startDrag(ev);
      };
    }
    for (const { line, y } of positions) {
      const text = svgEl("text", { x: width / 2, y, "font-size": size, "stroke-width": stroke,
        class: `${className}${selected ? " fe-label-selected" : ""}`, "font-weight": 700, "text-anchor": "middle" });
      text.style.fontSize = `${size}px`;
      text.textContent = line;
      frame.appendChild(text);
    }
    if (visibleBadge) {
      const tag = svgEl("text", { x: width / 2, y: height + 1 + visibleBadge.positions[0].y, "font-size": 8, "stroke-width": visibleBadge.stroke,
        class: className, "font-weight": 700, "text-anchor": "middle" });
      tag.style.fontSize = "8px";
      tag.textContent = `[${badge}]`;
      frame.appendChild(tag);
    }
    layer.appendChild(frame);
  }

  function getFloorObstacleBoxes(floor, rooms, extraCorridors = [], previewPlacements = null) {
    const boxes = [];
    if (!floor) return boxes;
    (rooms || []).forEach(r => {
      if (!r) return;
      const lay = (previewPlacements && previewPlacements.get(r.id)) || r.layout;
      if (!lay) return;
      const d = (previewPlacements && previewPlacements.has(r.id))
        ? computeDoorTowardCorridor(floor, lay, extraCorridors, r)
        : (isStoredDoorStillValid(floor, r, lay, extraCorridors) ? r.door : computeDoorTowardCorridor(floor, lay, extraCorridors, r));
      if (d && d.x !== undefined && d.y !== undefined) {
        const dx = Number(d.x) * CELL, dy = Number(d.y) * CELL;
        boxes.push({ x1: dx - 2, y1: dy - 2, x2: dx + CELL + 2, y2: dy + CELL + 2 });
      }
    });
    for (const en of entranceList(floor)) {
      const ex = Number(en.x) * CELL, ey = Number(en.y) * CELL;
      boxes.push({ x1: ex - 2, y1: ey - 2, x2: ex + CELL * (en.w || 1) + 2, y2: ey + CELL * (en.h || 1) + 2 });
    }
    if (Array.isArray(floor.stairs)) {
      floor.stairs.forEach(st => {
        if (!st) return;
        const sx = Number(st.x) * CELL, sy = Number(st.y) * CELL;
        boxes.push({ x1: sx - 2, y1: sy - 2, x2: sx + CELL * (st.w || 1) + 2, y2: sy + CELL * (st.h || 1) + 2 });
      });
    }
    return boxes;
  }

  function isBoxInsideOutline(box, validOutline, cols, rows) {
    const corners = [
      [box.x1 + 1, box.y1 + 1], [box.x2 - 1, box.y1 + 1],
      [box.x1 + 1, box.y2 - 1], [box.x2 - 1, box.y2 - 1]
    ];
    return corners.every(([px, py]) => {
      const gx = Math.floor(px / CELL), gy = Math.floor(py / CELL);
      if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return false;
      return !validOutline || validOutline.has(`${gx},${gy}`);
    });
  }

  function computeSafeLabelAnchor(room, lay, door, floor, allObstacles, placedLabelBoxes) {
    const cells = getRoomOccupiedCells(room, lay);
    if (!cells.length) return null;
    const validOutline = getFloorValidCellSet(floor);
    const cols = clampInt(floor && floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor && floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);

    const blockedCellSet = new Set();
    if (door && door.x !== undefined && door.y !== undefined) blockedCellSet.add(`${Number(door.x)},${Number(door.y)}`);
    for (const en of entranceList(floor)) for (const [x, y] of roomDoorCells(en)) blockedCellSet.add(`${x},${y}`);
    if (floor && Array.isArray(floor.stairs)) {
      floor.stairs.forEach(st => { if (st) blockedCellSet.add(`${Number(st.x)},${Number(st.y)}`); });
    }

    // 方案 A：房间内部未被门弧/楼梯占用的最宽行段（双行满高 31px 判碰）
    const byRow = new Map();
    cells.forEach(([cx, cy]) => {
      if (blockedCellSet.has(`${cx},${cy}`)) return;
      if (!byRow.has(cy)) byRow.set(cy, []);
      byRow.get(cy).push(cx);
    });

    const candidates = [];
    byRow.forEach((xs, ry) => {
      xs.sort((a, b) => a - b);
      let s = xs[0], prev = xs[0];
      const pushRun = (startX, endX) => {
        const len = endX - startX + 1;
        const maxW = len * CELL - 8;
        if (maxW < 24) return;
        const cx = (startX + len / 2) * CELL;
        const bottomY = (ry + 1) * CELL - 2;
        const candBox = { x1: cx - maxW / 2 - 2, y1: bottomY - 31, x2: cx + maxW / 2 + 2, y2: bottomY };
        if (allObstacles.some(ob => rectsOverlapPx(candBox, ob))) return;
        if (placedLabelBoxes.some(lb => rectsOverlapPx(candBox, lb))) return;
        candidates.push({ ry, startX, len, cx, bottomY, maxW, box: candBox });
      };
      for (let i = 1; i < xs.length; i++) {
        if (xs[i] === prev + 1) prev = xs[i];
        else { pushRun(s, prev); s = prev = xs[i]; }
      }
      pushRun(s, prev);
    });

    if (candidates.length) {
      candidates.sort((a, b) => b.len - a.len);
      const best = candidates[0];
      placedLabelBoxes.push(best.box);
      return { mode: "inside", cx: best.cx, bottomY: best.bottomY, maxWidthPx: best.maxW };
    }

    // 方案 B：小房间外置短标签（按房间真实占位中心 + 31px 满高 + 四角均需在楼层轮廓内 + 零碰撞）
    let avgX = 0, avgY = 0;
    cells.forEach(([cx, cy]) => { avgX += cx; avgY += cy; });
    avgX /= cells.length; avgY /= cells.length;

    const estW = 54, estH = 31;
    const outerOpts = [
      { side: "top", cx: (avgX + 0.5) * CELL, bottomY: (avgY - 0.5) * CELL - 4 },
      { side: "bottom", cx: (avgX + 0.5) * CELL, bottomY: (avgY + 1.5) * CELL + estH + 2 },
      { side: "left", cx: (avgX - 0.5) * CELL - estW / 2 - 4, bottomY: (avgY + 0.5) * CELL + estH / 2 },
      { side: "right", cx: (avgX + 1.5) * CELL + estW / 2 + 4, bottomY: (avgY + 0.5) * CELL + estH / 2 }
    ];

    for (const opt of outerOpts) {
      if (door && opt.side === door.side) continue;
      const box = { x1: opt.cx - estW / 2 - 2, y1: opt.bottomY - estH, x2: opt.cx + estW / 2 + 2, y2: opt.bottomY };
      if (!isBoxInsideOutline(box, validOutline, cols, rows)) continue;
      if (allObstacles.some(ob => rectsOverlapPx(box, ob))) continue;
      if (placedLabelBoxes.some(lb => rectsOverlapPx(box, lb))) continue;
      placedLabelBoxes.push(box);
      return { mode: "outside_compact", cx: opt.cx, bottomY: opt.bottomY, maxWidthPx: estW };
    }

    // 方案 C：若方案 A/B 全满碰撞，优先找房间内不占门/楼梯/入口的角落极简短标，否则用细引线指示角落微标
    const freeCells = cells.filter(([cx, cy]) => !blockedCellSet.has(`${cx},${cy}`));
    if (freeCells.length) {
      let pick = freeCells[0];
      if (door && door.x !== undefined && door.y !== undefined) {
        let bestDist = -1;
        freeCells.forEach(c => {
          const d = Math.hypot(c[0] - Number(door.x), c[1] - Number(door.y));
          if (d > bestDist) { bestDist = d; pick = c; }
        });
      }
      const cx = (pick[0] + 0.5) * CELL;
      const bottomY = (pick[1] + 1) * CELL - 2;
      const box = { x1: cx - 15, y1: bottomY - 13, x2: cx + 15, y2: bottomY };
      placedLabelBoxes.push(box);
      return { mode: "corner_badge", cx, bottomY, maxWidthPx: 28 };
    }

    const anchorCell = cells[0];
    const roomCx = (anchorCell[0] + 0.5) * CELL;
    const roomCy = (anchorCell[1] + 0.5) * CELL;
    const oppOffset = {
      bottom: [0, -CELL * 0.42],
      top: [0, CELL * 0.42],
      left: [CELL * 0.42, 0],
      right: [-CELL * 0.42, 0]
    };
    const [ox, oy] = (door && oppOffset[door.side]) ? oppOffset[door.side] : [0, -CELL * 0.35];
    const lx = roomCx + ox;
    const ly = roomCy + oy;
    const box = { x1: lx - 14, y1: ly - 12, x2: lx + 14, y2: ly + 1 };
    placedLabelBoxes.push(box);
    return {
      mode: "callout_mini",
      cx: lx,
      bottomY: ly + 1,
      maxWidthPx: 26,
      fromX: roomCx,
      fromY: roomCy
    };
  }

  function renderShapePainter(room) {
    const box = el("feShapePainterBox");
    if (!box) return;
    box.innerHTML = "";
    if (!room) return;
    const gw = Math.max(1, Math.min(12, Math.round(Number((room.layout && room.layout.w) || room.w || 3))));
    const gh = Math.max(1, Math.min(10, Math.round(Number((room.layout && room.layout.h) || room.h || 3))));
    const shape = normalizeShapeCells(room.shape_cells, gw, gh);
    const activeSet = new Set(shape ? shape.map(([x, y]) => `${x},${y}`) : []);
    if (!shape) {
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) activeSet.add(`${x},${y}`);
    }

    const grid = document.createElement("div");
    grid.className = "fe-shape-grid";
    grid.style.gridTemplateColumns = `repeat(${gw}, 24px)`;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const key = `${x},${y}`;
        const cellBtn = document.createElement("button");
        cellBtn.type = "button";
        cellBtn.className = "fe-shape-cell" + (activeSet.has(key) ? " active" : "");
        cellBtn.textContent = activeSet.has(key) ? "■" : "";
        cellBtn.onclick = () => {
          const next = new Set(activeSet);
          if (next.has(key)) {
            if (next.size <= 1) return toast("异形房间至少保留 1 格占位。", "err");
            next.delete(key);
          } else {
            next.add(key);
          }
          const candShape = Array.from(next).map(k => k.split(",").map(Number));
          const badFurn = checkFurnitureInsideRoom(room, gw, gh, candShape);
          if (badFurn.length) {
            return toast(`无法擦除该格：以下家具会落在房间新形状外（${badFurn.join("、")}），已保留原形状。`, "err");
          }
          const { floor, rooms } = getFloorsAndRooms();
          if (room.layout && floor) {
            const cells = getRoomOccupiedCells(room, room.layout, normalizeShapeCells(candShape, gw, gh));
            if (!isCellsFree(floor, rooms, cells, room.id)) {
              return toast("该格越出楼层轮廓或与走廊/房间重叠。", "err");
            }
          }
          const norm = normalizeShapeCells(candShape, gw, gh);
          if (norm) room.shape_cells = norm;
          else delete room.shape_cells;
          if (room.layout && floor) {
            const newDoor = computeDoorTowardCorridor(floor, room.layout, [], room);
            if (newDoor) room.door = newDoor;
            else delete room.door;
          }
          markDirty();
          renderAll();
        };
        grid.appendChild(cellBtn);
      }
    }
    box.appendChild(grid);
  }

  function getFloorEnvironmentTheme() {
    const env = window.LivingWorldStudioResidenceEnhanced?.getResidenceEnvironmentState?.() || {};
    const carrier = getActiveCarrierType();
    const style = String(window.pack?.pack_meta?.world_style || env.style || "modern").toLowerCase();
    const season = env.season || "spring";
    const night = Number(env.night) || 0;
    const quality = env.quality || "hd";
    const isDarkTheme = document.documentElement.getAttribute("data-theme") === "dark";
    const foliageMap = {
      spring: { leaf: "#5fb46b", leafAlt: "#84cc76", petal: "#fbcfe8" },
      summer: { leaf: "#2f855a", leafAlt: "#48bb78", petal: "#fef08a" },
      autumn: { leaf: "#c96a38", leafAlt: "#e09f3e", petal: "#fed7aa" },
      winter: { leaf: "#648b82", leafAlt: "#cbd5e1", petal: "#e2e8f0" },
      dry:    { leaf: "#9aa156", leafAlt: "#c2b067", petal: "#fde68a" },
      wet:    { leaf: "#2e9670", leafAlt: "#5bb98b", petal: "#a7f3d0" }
    };
    return { carrier, style, season, night, quality, isDarkTheme, env, fol: foliageMap[season] || foliageMap.spring };
  }

  function getRoomFloorStyleByFunc(room, envTheme) {
    const txt = `${room?.name || ""} ${room?.attr || ""}`.toLowerCase();
    if (envTheme.isDarkTheme) {
      if (/卫浴|浴室|洗手|医|药|厨房|餐厨/.test(txt)) return { fill: "#1e2e3d", pat: "grid", line: "rgba(148,163,184,0.16)", icon: "medical" };
      if (/动力|引擎|机房|工坊|舰桥|甲板|车头|停机/.test(txt)) return { fill: "#232a36", pat: "concrete", line: "rgba(148,163,184,0.18)", icon: "gear" };
      if (/庭院|花圃|草药|阳台|露台|温室|前院|后院/.test(txt)) return { fill: "#1d3126", pat: "stone", line: "rgba(134,239,172,0.16)", icon: "leaf" };
      if (/卧|睡|客房|厢房|书房|茶室/.test(txt)) return { fill: "#2b2520", pat: "wood", line: "rgba(214,184,150,0.14)", icon: "bed" };
      return { fill: "#242c3c", pat: "parquet", line: "rgba(148,163,184,0.14)", icon: "sofa" };
    }
    if (/卫浴|浴室|洗手|医|药|手术/.test(txt)) return { fill: "#edf6fb", pat: "grid", line: "rgba(56,189,248,0.18)", icon: "medical" };
    if (/厨房|餐厨|餐厅|食堂|餐车/.test(txt)) return { fill: "#f7f3eb", pat: "checker", line: "rgba(217,119,6,0.10)", icon: "dining" };
    if (/动力|引擎|机房|工坊|锻造|锅炉|车头/.test(txt)) return { fill: "#e6e9ee", pat: "concrete", line: "rgba(71,85,105,0.18)", icon: "gear" };
    if (/舰桥|指挥|驾驶|停机坪|甲板|通道/.test(txt)) return { fill: "#e4ebf1", pat: "large_grid", line: "rgba(51,65,85,0.16)", icon: "helm" };
    if (/庭院|花圃|草药|阳台|露台|温室|前院|后院|泳池/.test(txt)) {
      const grassCol = envTheme.season === "autumn" ? "#ebe0c5" : (envTheme.season === "winter" ? "#e4edf2" : "#e3efe0");
      return { fill: grassCol, pat: "stone", line: "rgba(74,124,89,0.22)", icon: "leaf" };
    }
    if (/书房|书斋|藏书|图书|茶室|冥想/.test(txt)) return { fill: "#f2e7d5", pat: "wood", line: "rgba(146,100,52,0.16)", icon: "book" };
    if (/卧|睡|客房|厢房|卧铺|休整|疗养/.test(txt)) return { fill: "#f6ebdb", pat: "parquet", line: "rgba(161,115,66,0.15)", icon: "bed" };
    return { fill: "#f5efe5", pat: "wood", line: "rgba(146,110,72,0.14)", icon: "sofa" };
  }

  function appendRoomFunctionIcon(parent, iconKind, cx, cy, color) {
    const g = svgEl("g", { transform: `translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`, "pointer-events": "none", opacity: "0.78" });
    const s = { fill: "none", stroke: color, "stroke-width": 1.35, "stroke-linecap": "round", "stroke-linejoin": "round" };
    if (iconKind === "bed") {
      g.appendChild(svgEl("rect", { x: -6, y: -4, width: 12, height: 8, rx: 1.5, ...s }));
      g.appendChild(svgEl("line", { x1: -6, y1: -1, x2: 6, y2: -1, ...s }));
    } else if (iconKind === "sofa") {
      g.appendChild(svgEl("rect", { x: -6, y: -3, width: 12, height: 6, rx: 1.5, ...s }));
      g.appendChild(svgEl("line", { x1: -4, y1: 0, x2: 4, y2: 0, ...s }));
    } else if (iconKind === "book") {
      g.appendChild(svgEl("path", { d: "M -6 -4 H 0 V 4 H -6 Z M 0 -4 H 6 V 4 H 0 Z", ...s }));
    } else if (iconKind === "dining") {
      g.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 4.5, ...s }));
      g.appendChild(svgEl("line", { x1: -7, y1: -4, x2: -7, y2: 4, ...s }));
    } else if (iconKind === "medical") {
      g.appendChild(svgEl("path", { d: "M 0 -4.5 V 4.5 M -4.5 0 H 4.5", ...s }));
    } else if (iconKind === "gear" || iconKind === "helm") {
      g.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 4, ...s }));
      g.appendChild(svgEl("circle", { cx: 0, cy: 0, r: 1.4, fill: color }));
    } else if (iconKind === "leaf") {
      g.appendChild(svgEl("path", { d: "M -4 4 C -4 -2 1 -5 5 -5 C 5 -1 2 4 -4 4 Z", ...s }));
    } else {
      g.appendChild(svgEl("path", { d: "M -5 0 L 0 -5 L 5 0 V 5 H -5 Z", ...s }));
    }
    parent.appendChild(g);
  }

  function renderResidenceOutdoorBackdrop(svg, defs, floor, cols, rows, validOutline, envTheme) {
    const pad = 180;
    const bx = -pad, by = -pad, bw = cols * CELL + pad * 2, bh = rows * CELL + pad * 2;
    const { carrier, style, season, night, quality, isDarkTheme, fol } = envTheme;
    const bgLayer = svgEl("g", { class: "fe-outdoor-backdrop", "pointer-events": "none" });

    let bgFill = isDarkTheme ? "#101b27" : "#d9e6cf";
    if (carrier === "airship" || carrier === "carrier") {
      bgFill = envTheme.env.theme === "deep_space" ? "#0b1126" : (night > 0.45 ? "#162642" : "#bfe0f7");
    } else if (carrier === "train" || carrier === "rv") {
      bgFill = night > 0.45 ? "#1b2833" : (season === "autumn" ? "#e5d5b3" : (season === "winter" ? "#dce8ef" : "#cfe2c4"));
    } else if (carrier === "courtyard" || style === "ancient") {
      bgFill = night > 0.45 ? "#182224" : (season === "winter" ? "#e2e9ec" : "#d8e0cf");
    }
    bgLayer.appendChild(svgEl("rect", { x: bx, y: by, width: bw, height: bh, fill: bgFill }));

    if (carrier === "airship" || carrier === "carrier") {
      const waveStroke = night > 0.45 ? "rgba(148,197,255,0.22)" : "rgba(255,255,255,0.58)";
      for (let wy = -80; wy <= rows * CELL + 80; wy += 36) {
        const pathD = `M ${bx} ${wy} Q ${cols * CELL * 0.25} ${wy - 10} ${cols * CELL * 0.5} ${wy} T ${cols * CELL + pad} ${wy}`;
        bgLayer.appendChild(svgEl("path", { d: pathD, fill: "none", stroke: waveStroke, "stroke-width": 2.2 }));
      }
      if (quality === "hd") {
        for (let i = 0; i < 6; i += 1) {
          const cx = ((i * 137) % (cols * CELL + 80)) - 40;
          const cy = i % 2 === 0 ? -24 : rows * CELL + 24;
          bgLayer.appendChild(svgEl("ellipse", { cx, cy, rx: 32, ry: 11, fill: night > 0.45 ? "rgba(186,230,253,0.12)" : "rgba(255,255,255,0.46)" }));
        }
      }
    } else if (carrier === "train") {
      const midY = (rows * CELL) / 2;
      [midY - rows * CELL * 0.54 - 14, midY + rows * CELL * 0.54 + 14].forEach(ry => {
        bgLayer.appendChild(svgEl("line", { x1: bx, y1: ry, x2: bx + bw, y2: ry, stroke: "#64748b", "stroke-width": 2.2 }));
        bgLayer.appendChild(svgEl("line", { x1: bx, y1: ry + 8, x2: bx + bw, y2: ry + 8, stroke: "#64748b", "stroke-width": 2.2 }));
        for (let tx = bx; tx < bx + bw; tx += 18) {
          bgLayer.appendChild(svgEl("line", { x1: tx, y1: ry - 2, x2: tx, y2: ry + 10, stroke: "#78716c", "stroke-width": 2 }));
        }
      });
    } else {
      const treeSpots = [
        [-22, 18], [-22, rows * CELL - 24], [cols * CELL + 22, 22], [cols * CELL + 22, rows * CELL - 24],
        [cols * CELL * 0.25, -22], [cols * CELL * 0.75, -22], [cols * CELL * 0.3, rows * CELL + 22], [cols * CELL * 0.72, rows * CELL + 22]
      ];
      treeSpots.forEach(([tx, ty], i) => {
        const r = 11 + (i % 3) * 3;
        bgLayer.appendChild(svgEl("circle", { cx: tx + 2, cy: ty + 3, r, fill: "rgba(15,23,42,0.12)" }));
        bgLayer.appendChild(svgEl("circle", { cx: tx, cy: ty, r, fill: fol.leaf }));
        if (quality === "hd") bgLayer.appendChild(svgEl("circle", { cx: tx - 2.5, cy: ty - 2.5, r: r * 0.56, fill: fol.leafAlt }));
      });
    }

    if (validOutline) {
      const holeCells = [];
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          if (!validOutline.has(`${x},${y}`)) holeCells.push([x, y]);
        }
      }
      if (holeCells.length > 0 && carrier === "courtyard") {
        const hx0 = Math.min(...holeCells.map(c => c[0])) * CELL;
        const hy0 = Math.min(...holeCells.map(c => c[1])) * CELL;
        const hx1 = (Math.max(...holeCells.map(c => c[0])) + 1) * CELL;
        const hy1 = (Math.max(...holeCells.map(c => c[1])) + 1) * CELL;
        const hw = hx1 - hx0, hh = hy1 - hy0;
        const hcx = hx0 + hw / 2, hcy = hy0 + hh / 2;
        bgLayer.appendChild(svgEl("rect", {
          x: hx0, y: hy0, width: hw, height: hh,
          fill: season === "winter" ? "#d9e5ea" : (isDarkTheme ? "#1d3024" : "#cfe2c6")
        }));
        bgLayer.appendChild(svgEl("rect", { x: hcx - 7, y: hy0, width: 14, height: hh, fill: "#d6d3d1", opacity: "0.72" }));
        bgLayer.appendChild(svgEl("rect", { x: hx0, y: hcy - 7, width: hw, height: 14, fill: "#d6d3d1", opacity: "0.72" }));
        bgLayer.appendChild(svgEl("ellipse", {
          cx: hcx + hw * 0.16, cy: hcy + hh * 0.14, rx: Math.max(12, hw * 0.18), ry: Math.max(10, hh * 0.15),
          fill: night > 0.45 ? "#1e4b6e" : "#7dd3fc", stroke: "#94a3b8", "stroke-width": 1.6
        }));
        bgLayer.appendChild(svgEl("circle", { cx: hcx - hw * 0.22, cy: hcy - hh * 0.18, r: 10, fill: fol.leaf }));
        bgLayer.appendChild(svgEl("circle", { cx: hcx - hw * 0.22, cy: hcy - hh * 0.18, r: 5.5, fill: fol.petal }));
      }
    }
    svg.appendChild(bgLayer);
  }

  function renderEntranceArchitectureSvg(svg, floor, cols, rows, validOutline, envTheme) {
    for (const en of entranceList(floor)) {
    const cw = Math.max(1, Number(en.w) || 1), ch = Math.max(1, Number(en.h) || 1);
    const x = Number(en.x) * CELL, y = Number(en.y) * CELL;
    const w = cw * CELL, h = ch * CELL;
    const side = en.side || "left";
    const isScifi = ["scifi", "steam", "wasteland"].includes(envTheme.style) || ["airship", "carrier", "train"].includes(envTheme.carrier);

    const gEn = svgEl("g", { class: "fe-portal-hit", "data-portal-kind": "entrance", style: "cursor:grab" });
    const tTip = svgEl("title");
    tTip.textContent = `${en.label || "主入户大门"} (${cw}×${ch} · 拖动可调整位置)`;
    gEn.appendChild(tTip);

    gEn.appendChild(svgEl("rect", {
      x, y, width: w, height: h, rx: 3,
      fill: "rgba(14,165,233,0.12)",
      stroke: state.selectedPortal?.kind === "entrance" && state.selectedPortal.id === en.id ? "#0284c7" : "#0ea5e9",
      "stroke-width": state.selectedPortal?.kind === "entrance" && state.selectedPortal.id === en.id ? 2.2 : 1.1,
      "stroke-dasharray": "3,2"
    }));
    const thick = 5;
    if (Math.max(cw, ch) >= 3) {
      const vertical = side === "left" || side === "right";
      const edge = vertical ? (side === "left" ? x : x + w) : (side === "top" ? y : y + h);
      const dir = ["left", "top"].includes(side) ? -1 : 1;
      for (let i = 0; i <= Math.max(cw, ch); i++) {
        const pos = (vertical ? y : x) + i * CELL;
        gEn.appendChild(svgEl("path", { d: vertical ? `M${edge} ${pos}h${dir * 12}` : `M${pos} ${edge}v${dir * 12}`, stroke: "#64748b", "stroke-width": 1.4 }));
      }
      gEn.appendChild(svgEl("rect", { x: vertical ? edge - 3 : x, y: vertical ? y : edge - 3, width: vertical ? 6 : w, height: vertical ? h : 6, fill: "#64748b", rx: 2 }));
    } else if (side === "left" || side === "right") {
      const mx = side === "left" ? x : x + w - thick;
      gEn.appendChild(svgEl("rect", { x: mx, y: y + 2, width: thick, height: h - 4, fill: isScifi ? "#38bdf8" : "#92400e", rx: 1 }));
      const r = Math.min(w - 4, (h - 6) / (ch >= 2 ? 2 : 1));
      if (isScifi) {
        gEn.appendChild(svgEl("line", { x1: mx + 2, y1: y + 4, x2: mx + 2, y2: y + h - 4, stroke: "#0284c7", "stroke-width": 2.4 }));
      } else {
        const hx = side === "left" ? mx + thick : mx;
        const dir = side === "left" ? 1 : -1;
        gEn.appendChild(svgEl("path", { d: `M ${hx} ${y + 4} A ${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${hx + dir * r} ${y + 4 + r} L ${hx} ${y + 4 + r}`, fill: "rgba(14,165,233,0.15)", stroke: "#0284c7", "stroke-width": 1.3 }));
        if (ch >= 2) {
          gEn.appendChild(svgEl("path", { d: `M ${hx} ${y + h - 4} A ${r} ${r} 0 0 ${dir > 0 ? 0 : 1} ${hx + dir * r} ${y + h - 4 - r} L ${hx} ${y + h - 4 - r}`, fill: "rgba(14,165,233,0.15)", stroke: "#0284c7", "stroke-width": 1.3 }));
        }
      }
    } else {
      const my = side === "top" ? y : y + h - thick;
      gEn.appendChild(svgEl("rect", { x: x + 2, y: my, width: w - 4, height: thick, fill: isScifi ? "#38bdf8" : "#92400e", rx: 1 }));
      const r = Math.min(h - 4, (w - 6) / (cw >= 2 ? 2 : 1));
      if (isScifi) {
        gEn.appendChild(svgEl("line", { x1: x + 4, y1: my + 2, x2: x + w - 4, y2: my + 2, stroke: "#0284c7", "stroke-width": 2.4 }));
      } else {
        const hy = side === "top" ? my + thick : my;
        const dir = side === "top" ? 1 : -1;
        gEn.appendChild(svgEl("path", { d: `M ${x + 4} ${hy} A ${r} ${r} 0 0 ${dir > 0 ? 0 : 1} ${x + 4 + r} ${hy + dir * r} L ${x + 4 + r} ${hy}`, fill: "rgba(14,165,233,0.15)", stroke: "#0284c7", "stroke-width": 1.3 }));
        if (cw >= 2) {
          gEn.appendChild(svgEl("path", { d: `M ${x + w - 4} ${hy} A ${r} ${r} 0 0 ${dir > 0 ? 1 : 0} ${x + w - 4 - r} ${hy + dir * r} L ${x + w - 4 - r} ${hy}`, fill: "rgba(14,165,233,0.15)", stroke: "#0284c7", "stroke-width": 1.3 }));
        }
      }
    }
    const lbl = svgEl("text", {
      x: x + w / 2, y: y + h / 2 + 3.5, "font-size": 9, "font-weight": "700",
      fill: isScifi ? "#0369a1" : "#78350f", "text-anchor": "middle", "pointer-events": "none"
    });
    lbl.textContent = en.label || (cw >= 2 || ch >= 2 ? "主大门" : "入户");
    gEn.appendChild(lbl);

    gEn.dataset.floorPortal = "entrance";
    if (en.id) gEn.dataset.portalId = en.id;
    gEn.onpointerdown = (ev) => {
      if (ev.button !== 0 || state.relayoutPreview) return;
      ev.stopPropagation();
      const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
      state.selectedPortal = { kind: "entrance", id: en.id };
      state.selectedRoomId = null;
      state.selectedCorridorId = null;
      if (layoutLocked) {
        const inv = captureSvgInv(svg);
        state.pan = { sx: ev.clientX, sy: ev.clientY, ox: state.vb.x, oy: state.vb.y, inv, startSvgPt: pt, moved: false };
      } else state.drag = { type: "portal", portalKind: "entrance", portalId: en.id, startX: ev.clientX, startY: ev.clientY, offX: pt.x - Number(en.x) * CELL, offY: pt.y - Number(en.y) * CELL, moved: false };
      renderAll();
    };
    svg.appendChild(gEn);
    }
  }

  function entranceList(floor) {
    if (!floor) return [];
    return Array.isArray(floor.entrances) ? floor.entrances : floor.entrance ? [floor.entrance] : [];
  }

  function renderStairsArchitectureSvg(svg, floor, floors, skin) {
    const otherFloorStairs = [];
    (floors || []).forEach(of => {
      if (of.id !== floor.id && Array.isArray(of.stairs)) {
        of.stairs.forEach(os => { if (os) otherFloorStairs.push(os); });
      }
    });

    (floor.stairs || []).forEach(st => {
      const cw = Math.max(1, Number(st.w) || 1), ch = Math.max(1, Number(st.h) || 1);
      const x = Number(st.x) * CELL, y = Number(st.y) * CELL;
      const w = cw * CELL, h = ch * CELL;
      const isSel = state.selectedPortal?.kind === "stairs" && state.selectedPortal?.id === st.id;
      const platform = st.kind === "lift_platform";
      const isElev = platform || st.kind === "elevator";
      const horiz = (st.orientation || (w >= h ? "horizontal" : "vertical")) === "horizontal";

      otherFloorStairs.forEach(os => {
        const ox = (Number(os.x) + (Number(os.w) || 1) / 2) * CELL;
        const oy = (Number(os.y) + (Number(os.h) || 1) / 2) * CELL;
        const cx = x + w / 2, cy = y + h / 2;
        const aligned = Math.abs(ox - cx) < 2 && Math.abs(oy - cy) < 2;
        if (!aligned && (state.drag?.type === "portal" || isSel)) {
          svg.appendChild(svgEl("rect", {
            x: Number(os.x) * CELL + 3, y: Number(os.y) * CELL + 3,
            width: Math.max(1, Number(os.w) || 1) * CELL - 6, height: Math.max(1, Number(os.h) || 1) * CELL - 6,
            fill: "none", stroke: "#0ea5e9", "stroke-width": 1.4, "stroke-dasharray": "4,3", "pointer-events": "none"
          }));
          svg.appendChild(svgEl("line", {
            x1: cx, y1: cy, x2: ox, y2: oy,
            stroke: "#0ea5e9", "stroke-width": 1.2, "stroke-dasharray": "3,3", "pointer-events": "none"
          }));
        }
      });

      const gSt = svgEl("g", { class: "fe-portal-hit", "data-portal-kind": "stairs", style: "cursor:grab" });
      const tip = svgEl("title");
      tip.textContent = `${st.label || (isElev ? "升降梯" : "楼梯")} (${cw}×${ch} · 按住可拖动对齐上下层)`;
      gSt.appendChild(tip);

      gSt.appendChild(svgEl("rect", {
        x: x + 2, y: y + 2, width: w - 4, height: h - 4, rx: 3,
        fill: isElev ? skin.look.tile : skin.metals[horiz ? "across" : "up"],
        stroke: isSel ? "#2563eb" : skin.look.wall,
        "stroke-width": isSel ? 2.2 : 1.5
      }));

      if (isElev) {
        gSt.appendChild(svgEl("rect", { x: x + 5, y: y + 5, width: w - 10, height: h - 10, rx: 2, fill: skin.metals.lift, stroke: "#475569" }));
        const seam = platform ? `M${x+8} ${y+8}v${h-16}M${x+w-8} ${y+8}v${h-16}` : `M${x+w/2} ${y+5}v${h-10}`;
        gSt.appendChild(svgEl("path", { d: `${seam}M${x+w/2-8} ${y+h/2}l3-3 3 3m4 0 3 3 3-3`, fill: "none", stroke: "#34475a", "stroke-width": 1.4 }));
        gSt.appendChild(svgEl("path", { d: `M${x+6} ${y+6}h${w-12}M${x+6} ${y+h-6}h${w-12}`, stroke: "white", opacity: .85 }));
      } else {
        const treadCount = Math.max(4, Math.round((horiz ? w : h) / 7));
        const rails = horiz ? `M${x+4} ${y+5}h${w-8}M${x+4} ${y+h-5}h${w-8}` : `M${x+5} ${y+4}v${h-8}M${x+w-5} ${y+4}v${h-8}`;
        if (horiz) {
          for (let i = 1; i < treadCount; i += 1) {
            const lx = x + 3 + ((w - 6) / treadCount) * i;
            gSt.appendChild(svgEl("line", { x1: lx, y1: y + 3, x2: lx, y2: y + h - 3, stroke: "#8b6b43", "stroke-width": 1.1 }));
          }
          const midY = y + h / 2;
          gSt.appendChild(svgEl("line", { x1: x + 7, y1: midY, x2: x + w - 8, y2: midY, stroke: "#78350f", "stroke-width": 1.4 }));
          gSt.appendChild(svgEl("polyline", { points: `${x + w - 12},${midY - 3.5} ${x + w - 7},${midY} ${x + w - 12},${midY + 3.5}`, fill: "none", stroke: "#78350f", "stroke-width": 1.4 }));
        } else {
          for (let i = 1; i < treadCount; i += 1) {
            const ly = y + 3 + ((h - 6) / treadCount) * i;
            gSt.appendChild(svgEl("line", { x1: x + 3, y1: ly, x2: x + w - 3, y2: ly, stroke: "#8b6b43", "stroke-width": 1.1 }));
          }
          const midX = x + w / 2;
          gSt.appendChild(svgEl("line", { x1: midX, y1: y + h - 7, x2: midX, y2: y + 8, stroke: "#78350f", "stroke-width": 1.4 }));
          gSt.appendChild(svgEl("polyline", { points: `${midX - 3.5},${y + 12} ${midX},${y + 7} ${midX + 3.5},${y + 12}`, fill: "none", stroke: "#78350f", "stroke-width": 1.4 }));
        }
        gSt.appendChild(svgEl("path", { d: rails, stroke: skin.look.wall, "stroke-width": 2.2, "stroke-linecap": "round" }));
        gSt.appendChild(svgEl("path", { d: rails, stroke: "white", opacity: .65, "stroke-width": .7 }));
      }

      gSt.dataset.floorPortal = "stairs";
      gSt.dataset.portalId = st.id;
      gSt.onpointerdown = (ev) => {
        if (ev.button !== 0 || state.relayoutPreview) return;
        ev.stopPropagation();
        const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
        state.selectedPortal = { kind: "stairs", id: st.id };
        state.selectedRoomId = null;
        state.selectedCorridorId = null;
        if (layoutLocked) {
          const inv = captureSvgInv(svg);
          state.pan = { sx: ev.clientX, sy: ev.clientY, ox: state.vb.x, oy: state.vb.y, inv, startSvgPt: pt, moved: false };
        } else state.drag = { type: "portal", portalKind: "stairs", portalId: st.id, startX: ev.clientX, startY: ev.clientY, offX: pt.x - Number(st.x) * CELL, offY: pt.y - Number(st.y) * CELL, moved: false };
        renderAll();
      };
      svg.appendChild(gSt);
    });
  }

  function drawRoomWallsAndDoor(g, cells, cellSet, door, wallCol, wallW) {
    const opening = new Set(roomDoorCells(door).map(([x, y]) => `${x},${y}`));
    const isDoorEdge = (cx, cy, side) => door?.side === side && opening.has(`${cx},${cy}`);
    cells.forEach(([cx, cy]) => {
      const x0 = cx * CELL, y0 = cy * CELL, x1 = x0 + CELL, y1 = y0 + CELL;
      if (!cellSet.has(`${cx},${cy - 1}`)) {
        if (isDoorEdge(cx, cy, "top")) {
          g.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x0 + 6, y2: y0, stroke: wallCol, "stroke-width": wallW }));
          g.appendChild(svgEl("line", { x1: x1 - 6, y1: y0, x2: x1, y2: y0, stroke: wallCol, "stroke-width": wallW }));
        } else g.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x1, y2: y0, stroke: wallCol, "stroke-width": wallW, "stroke-linecap": "square" }));
      }
      if (!cellSet.has(`${cx},${cy + 1}`)) {
        if (isDoorEdge(cx, cy, "bottom")) {
          g.appendChild(svgEl("line", { x1: x0, y1: y1, x2: x0 + 6, y2: y1, stroke: wallCol, "stroke-width": wallW }));
          g.appendChild(svgEl("line", { x1: x1 - 6, y1: y1, x2: x1, y2: y1, stroke: wallCol, "stroke-width": wallW }));
        } else g.appendChild(svgEl("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: wallCol, "stroke-width": wallW, "stroke-linecap": "square" }));
      }
      if (!cellSet.has(`${cx - 1},${cy}`)) {
        if (isDoorEdge(cx, cy, "left")) {
          g.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x0, y2: y0 + 6, stroke: wallCol, "stroke-width": wallW }));
          g.appendChild(svgEl("line", { x1: x0, y1: y1 - 6, x2: x0, y2: y1, stroke: wallCol, "stroke-width": wallW }));
        } else g.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: wallCol, "stroke-width": wallW, "stroke-linecap": "square" }));
      }
      if (!cellSet.has(`${cx + 1},${cy}`)) {
        if (isDoorEdge(cx, cy, "right")) {
          g.appendChild(svgEl("line", { x1: x1, y1: y0, x2: x1, y2: y0 + 6, stroke: wallCol, "stroke-width": wallW }));
          g.appendChild(svgEl("line", { x1: x1, y1: y1 - 6, x2: x1, y2: y1, stroke: wallCol, "stroke-width": wallW }));
        } else g.appendChild(svgEl("line", { x1: x1, y1: y0, x2: x1, y2: y1, stroke: wallCol, "stroke-width": wallW, "stroke-linecap": "square" }));
      }
    });
  }

  function renderRoomArchitectureBlock(svg, defs, doorsLayer, roomLabels, floor, rooms, room, rIdx, previewPlacements, door, envTheme, avatarTop, hideDimBadge) {
    const previewLay = previewPlacements ? previewPlacements.get(room.id) : null;
    const lay = previewLay || room.layout;
    if (!lay) return;
    const cells = getRoomOccupiedCells(room, lay);
    if (!cells.length) return;
    const cellSet = new Set(cells.map(([cx, cy]) => `${cx},${cy}`));
    const isSel = state.selectedRoomId === room.id;
    const noise = inferNoiseLevel(room);
    const conflict = hasNoiseConflict(room, lay, rooms, previewPlacements);
    const rStyle = getRoomFloorStyleByFunc(room, envTheme);
    const clipId = `feClip_${rIdx}_${room.id.replace(/[^\w]/g, "_")}`;
    const cp = svgEl("clipPath", { id: clipId });
    cells.forEach(([cx, cy]) => cp.appendChild(svgEl("rect", { x: cx * CELL, y: cy * CELL, width: CELL, height: CELL })));
    defs.appendChild(cp);

    const g = svgEl("g", { "data-room-id": room.id, style: "cursor:pointer" });
    const titleTip = svgEl("title");
    titleTip.textContent = `${room.name || "房间"}${room.locked ? " [已锁定]" : ""}`;
    g.appendChild(titleTip);

    const skin = envTheme.skin;
    let roomFill = skin.material(room.floor_material, room.appearance?.tilePattern || rStyle.pat, room.appearance?.tileBase || room.appearance?.color, room.appearance?.tileLine);
    if (conflict) roomFill = "rgba(220,38,38,0.22)";
    else if (previewLay) roomFill = "rgba(22,163,74,0.20)";

    cells.forEach(([cx, cy]) => {
      g.appendChild(svgEl("rect", { x: cx * CELL - 0.3, y: cy * CELL - 0.3, width: CELL + 0.6, height: CELL + 0.6, fill: roomFill }));
    });
    if (isSel) {
      cells.forEach(([cx, cy]) => {
        g.appendChild(svgEl("rect", { x: cx * CELL, y: cy * CELL, width: CELL, height: CELL, fill: "rgba(37,99,235,0.12)", "pointer-events": "none" }));
      });
    }
    if (room.image_ref && window.LivingWorldIndoorStyles.normalizeMaterial(room.floor_material) === "auto") {
      const imgEl = svgEl("image", {
        href: room.image_ref, x: lay.x * CELL, y: lay.y * CELL,
        width: (lay.w || room.w || 2) * CELL, height: (lay.h || room.h || 2) * CELL,
        preserveAspectRatio: "xMidYMid slice", "clip-path": `url(#${clipId})`, "pointer-events": "none", opacity: "0.86"
      });
      imgEl.onerror = () => { imgEl.style.display = "none"; };
      g.appendChild(imgEl);
    }

    const wallCol = conflict ? "#dc2626" : (isSel ? "#2563eb" : (room.locked ? "#d97706" : skin.look.wall));
    drawRoomWallsAndDoor(g, cells, cellSet, door, wallCol, (isSel || conflict) ? 4.8 : 3.6);
    skin.finishRoom(g, cells, CELL, true, door);

    if (door) {
      const hit = svgEl("g", { style: "cursor:grab", "data-room-id": room.id });
      for (const [x, y] of roomDoorCells(door)) {
        renderDoorArcSvg(hit, { ...door, x, y }, skin.look.wall);
        const vertical = door.side === "left" || door.side === "right";
        hit.appendChild(svgEl("rect", { x: x * CELL + (door.side === "right" ? CELL - 12 : 0), y: y * CELL + (door.side === "bottom" ? CELL - 12 : 0), width: vertical ? 12 : CELL, height: vertical ? CELL : 12, fill: "transparent", "pointer-events": "all" }));
      }
      hit.dataset.floorPortal = "roomDoor";
      hit.dataset.portalId = room.id;
      hit.onpointerdown = ev => {
        if (ev.button !== 0 || state.drawCorridorMode || state.relayoutPreview) return;
        ev.stopPropagation();
        state.selectedRoomId = room.id;
        state.selectedCorridorId = null;
        state.selectedPortal = { kind: "roomDoor", id: room.id };
        if (!room.locked) state.drag = { type: "roomDoor", startX: ev.clientX, startY: ev.clientY, door, moved: false };
        renderAll();
      };
      doorsLayer.appendChild(hit);
    }
    g.onpointerdown = (ev) => {
      if (ev.button !== 0) return;
      ev.stopPropagation();
      if (state.drawCorridorMode) return;
      delete svg.parentElement.dataset.editSelection;
      state.selectedRoomId = room.id;
      state.selectedCorridorId = null;
      state.selectedPortal = null;
      const previous = lastEditableRoomClick;
      lastEditableRoomClick = { room, time: ev.timeStamp, x: ev.clientX, y: ev.clientY };
      if (previous?.room === room && ev.timeStamp - previous.time < 450
        && Math.hypot(ev.clientX - previous.x, ev.clientY - previous.y) < 8) {
        lastEditableRoomClick = null;
        window.LivingWorldFloorEditor._enterRoom();
        return;
      }
      if (!room.locked && !state.relayoutPreview) {
        const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
        state.drag = { type: "room", roomId: room.id, startX: ev.clientX, startY: ev.clientY, origX: lay.x, origY: lay.y, offX: pt.x - lay.x * CELL, offY: pt.y - lay.y * CELL, moved: false };
      }
      renderAll();
    };
    svg.appendChild(g);

    const northDoors = [];
    if (door?.side === "top") for (const [x, y] of roomDoorCells(door)) {
      const cx = (x + .5) * CELL;
      northDoors.push({ x1: cx - ROOM_DOOR_ARC_RADIUS / 2 - 2, x2: cx + ROOM_DOOR_ARC_RADIUS / 2 + 2,
        y1: y * CELL, y2: y * CELL + ROOM_DOOR_ARC_RADIUS + 3 });
    }
    for (const entry of entranceList(floor)) {
      if (entry.side !== "top") continue;
      const { x, y } = entry;
      const w = Number(entry.w) || 1, h = Number(entry.h) || 1;
      if (!roomDoorCells(entry).some(([cx, cy]) => cellSet.has(`${cx},${cy}`))) continue;
      const depth = Math.max(w, h) >= 3 ? 8 : 7 + Math.min(h * CELL - 4, (w * CELL - 6) / (w >= 2 ? 2 : 1));
      northDoors.push({ x1: x * CELL, x2: (Number(x) + w) * CELL, y1: y * CELL, y2: y * CELL + depth + 2 });
    }
    const boxes = roomFloorLabelBoxes(cells, cellSet, northDoors, avatarTop);
    const badge = hideDimBadge ? "" : `${room.locked ? "定" : ""}${noise === "quiet" ? "静" : (noise === "noisy" ? "噪" : "")}`;
    roomLabels.push({ item: room, boxes, selected: isSel, badge, bounds: labelRect(lay),
      safeBoxes: () => labelSafeBoxes(cells, cellSet, 4) });
  }

  function renderDoorArcSvg(layer, door, paint = "#2563eb") {
    if (!door || door.x === undefined || door.y === undefined) return;
    const x = Number(door.x) * CELL, y = Number(door.y) * CELL;
    const r = ROOM_DOOR_ARC_RADIUS;
    let hx, hy, arcPath;
    if (door.side === "bottom") {
      hx = x + CELL / 2 - r / 2; hy = y + CELL - 1;
      arcPath = `M ${hx} ${hy} L ${hx} ${hy - r} A ${r} ${r} 0 0 1 ${hx + r} ${hy}`;
    } else if (door.side === "top") {
      hx = x + CELL / 2 - r / 2; hy = y + 1;
      arcPath = `M ${hx} ${hy} L ${hx} ${hy + r} A ${r} ${r} 0 0 0 ${hx + r} ${hy}`;
    } else if (door.side === "left") {
      hx = x + 1; hy = y + CELL / 2 - r / 2;
      arcPath = `M ${hx} ${hy} L ${hx + r} ${hy} A ${r} ${r} 0 0 1 ${hx} ${hy + r}`;
    } else {
      hx = x + CELL - 1; hy = y + CELL / 2 - r / 2;
      arcPath = `M ${hx} ${hy} L ${hx - r} ${hy} A ${r} ${r} 0 0 0 ${hx} ${hy + r}`;
    }
    layer.appendChild(svgEl("path", {
      d: arcPath, fill: paint, "fill-opacity": .09, stroke: paint, "stroke-opacity": .55, "stroke-width": 1, "pointer-events": "none"
    }));
    const jamb = ["top", "bottom"].includes(door.side) ? `M${hx} ${hy-2}v4m${r} -4v4` : `M${hx-2} ${hy}h4m-4 ${r}h4`;
    layer.appendChild(svgEl("path", { d: arcPath.split(" A ")[0] + jamb, fill: "none", stroke: paint,
      "stroke-width": 2, "stroke-linecap": "round", "pointer-events": "none" }));
  }

  function layoutTarget(floor, rooms) {
    const room = rooms.find(item => item.id === state.selectedRoomId);
    if (room) return { item: room, kind: "room", rect: room.layout };
    const corridor = floor?.corridors?.find(item => item.id === state.selectedCorridorId);
    if (corridor) return { item: corridor, kind: "corridor", rect: corridor };
    return { item: floor, kind: "floor" };
  }

  function renderLayoutInspector(floor, rooms) {
    const panel = el("feLayoutInspector");
    if (!panel) return;
    const lock = el("feLayoutLockBtn");
    lock.hidden = state.inRoomInterior;
    lock.className = layoutLocked ? "warn-btn" : "primary";
    lock.textContent = layoutLocked ? "🔒 锁定布局" : "🔓 编辑布局";
    lock.setAttribute("aria-pressed", String(layoutLocked));
    panel.hidden = !floor;
    if (!floor) return;
    const { item, kind, rect } = layoutTarget(floor, rooms);
    el("feLayoutHeading").textContent = kind === "floor" ? "本层画幅" : kind === "room" ? "房间地板与尺寸" : "走廊地板与尺寸";
    const select = el("feFloorMaterial");
    const styles = window.LivingWorldIndoorStyles;
    if (!select.options.length) {
      for (const [value, [label]] of Object.entries(styles.materials)) select.add(new Option(label, value));
    }
    select.value = styles.normalizeMaterial(item.floor_material);
    el("feLayoutSize").hidden = state.inRoomInterior;
    const width = el("feLayoutWidth"), height = el("feLayoutHeight");
    width.min = kind === "floor" ? MIN_COLS : 1;
    height.min = kind === "floor" ? MIN_ROWS : 1;
    width.max = kind === "floor" ? MAX_COLS : floor.grid_cols || DEF_COLS;
    height.max = kind === "floor" ? MAX_ROWS : floor.grid_rows || DEF_ROWS;
    width.value = kind === "floor" ? floor.grid_cols || DEF_COLS : rect?.w || item.w || 3;
    height.value = kind === "floor" ? floor.grid_rows || DEF_ROWS : rect?.h || item.h || 3;
    width.disabled = height.disabled = kind === "room" && Boolean(item.locked);
    const labelPanel = el("feLabelInspector");
    const slider = el("feLabelScale"), output = el("feLabelScaleValue");
    const resetScale = el("feLabelScaleReset"), resetPosition = el("feLabelPositionReset");
    const target = () => {
      const ctx = getFloorsAndRooms();
      if (!state.inRoomInterior) return state.selectedPortal ? {} : layoutTarget(ctx.floor, ctx.rooms);
      const room = ctx.rooms.find(r => r.id === state.selectedRoomId);
      return { kind: "furniture", item: room?.furniture?.find(f => f.id === state.selectedFurnId) };
    };
    const sync = () => {
      const { item, kind } = target();
      labelPanel.hidden = !item || kind === "floor";
      if (labelPanel.hidden) return;
      const scale = labelValue("label_scale", item.label_scale);
      slider.value = Math.round(labelScale(item, kind) * 100);
      output.value = `${slider.value}%${scale === null ? "（跟随分类）" : ""}`;
      slider.setAttribute("aria-valuetext", output.value);
      resetScale.disabled = scale === null;
      resetPosition.disabled = labelValue("label_rx", item.label_rx) === null && labelValue("label_ry", item.label_ry) === null;
    };
    slider.syncLabelScale = sync;
    slider.oninput = () => {
      const { item, kind } = target();
      if (!item || kind === "floor") return;
      item.label_scale = slider.valueAsNumber / 100;
      sync();
      markDirty();
      requestLabelRedraw();
    };
    resetScale.onclick = () => {
      const { item } = target();
      if (!item) return;
      delete item.label_scale;
      sync(); markDirty(); requestLabelRedraw();
    };
    resetPosition.onclick = () => {
      const { item } = target();
      if (!item) return;
      delete item.label_rx; delete item.label_ry;
      sync(); markDirty(); requestLabelRedraw();
    };
    sync();
  }

  function planLayoutResize(floor, rooms, target, rect) {
    const { kind, item } = target;
    const { x, y, w, h } = rect;
    if (item.locked || w < 1 || h < 1 || (kind !== "room" && w * h < 2)) return null;
    if (x < 0 || y < 0 || x + w > (floor.grid_cols || DEF_COLS) || y + h > (floor.grid_rows || DEF_ROWS)) return null;
    const outline = getFloorValidCellSet(floor);
    const shape = kind === "room" ? normalizeShapeCells(item.shape_cells, w, h) : null;
    const candidate = { ...item, w, h, shape_cells: shape, layout: rect };
    if (kind === "room") {
      const previous = getRoomInteriorMetrics(floor, item);
      candidate.room_cols = clampInt(Math.round(previous.rc * w / previous.gw), ROOM_DEF_COLS, 6, 40);
      candidate.room_rows = clampInt(Math.round(previous.rr * h / previous.gh), ROOM_DEF_ROWS, 6, 30);
    }
    if (kind === "room" && !target.rect) {
      const metrics = getRoomInteriorMetrics(floor, { ...candidate, layout: null });
      const furniture = fitFurnitureAfterResize(metrics, item.furniture || []);
      return furniture && (() => {
        Object.assign(item, { w, h, furniture, room_cols: candidate.room_cols, room_rows: candidate.room_rows });
        if (shape) item.shape_cells = shape; else delete item.shape_cells;
        delete item.door;
      });
    }
    const occupied = new Set();
    for (const room of rooms) {
      if (room !== item && room.layout) for (const [cx, cy] of getRoomOccupiedCells(room)) occupied.add(`${cx},${cy}`);
    }
    for (const other of kind === "room" ? floor.corridors || [] : []) {
      if (other === item) continue;
      for (let cy = other.y; cy < other.y + other.h; cy++) {
        for (let cx = other.x; cx < other.x + other.w; cx++) occupied.add(`${cx},${cy}`);
      }
    }
    const cells = kind === "room" ? getRoomOccupiedCells(candidate) : null;
    const invalid = (cx, cy) => {
      const cell = `${cx},${cy}`;
      return occupied.has(cell) || (outline && !outline.has(cell));
    };
    if (cells) {
      if (cells.some(([cx, cy]) => invalid(cx, cy)) || hasNoiseConflict(candidate, rect, rooms)) return null;
    } else {
      for (let cy = y; cy < y + h; cy++) for (let cx = x; cx < x + w; cx++) if (invalid(cx, cy)) return null;
      const nextFloor = { ...floor, corridors: floor.corridors.map(corridor => corridor === item ? { ...item, ...rect } : corridor) };
      const doorUpdates = [];
      for (const room of rooms) {
        if (!room.layout || isStoredDoorStillValid(nextFloor, room, room.layout)) continue;
        const door = computeDoorTowardCorridor(nextFloor, room.layout, [], room);
        if (!door && !room.door) continue;
        const metrics = getRoomInteriorMetrics(nextFloor, { ...room, door });
        const furniture = fitFurnitureAfterResize(metrics, room.furniture || []);
        if (!furniture) return null;
        doorUpdates.push({ room, door, furniture });
      }
      return () => {
        Object.assign(item, rect);
        for (const { room, door, furniture } of doorUpdates) {
          if (door) room.door = door; else delete room.door;
          room.furniture = furniture;
        }
      };
    }
    if (!isStoredDoorStillValid(floor, candidate, rect)) {
      candidate.door = computeDoorTowardCorridor(floor, rect, [], candidate);
    }
    const furniture = fitFurnitureAfterResize(getRoomInteriorMetrics(floor, candidate), item.furniture || []);
    if (!furniture) return null;
    return () => {
      Object.assign(item, { w, h, layout: rect, furniture, room_cols: candidate.room_cols, room_rows: candidate.room_rows });
      if (shape) item.shape_cells = shape; else delete item.shape_cells;
      if (candidate.door) item.door = candidate.door; else delete item.door;
    };
  }

  function fitFurnitureAfterResize(metrics, furniture) {
    const result = [];
    for (const item of furniture) {
      const { ew, eh } = getFurnEffSize(item);
      const x = Math.max(0, Math.min(metrics.rc - ew, Math.round(Number(item.x) || 0)));
      const y = Math.max(0, Math.min(metrics.rr - eh, Math.round(Number(item.y) || 0)));
      const fits = (cx, cy) => canPlaceFurniture(metrics, result, item, cx, cy, item.rot ?? item.rotation ?? 0, null).ok;
      let position = fits(x, y) ? { x, y } : null;
      if (!position) {
        let distance = Infinity;
        for (let cy = 0; cy <= metrics.rr - eh; cy++) for (let cx = 0; cx <= metrics.rc - ew; cx++) {
          const steps = Math.abs(cx - x) + Math.abs(cy - y);
          if (steps < distance && fits(cx, cy)) { position = { x: cx, y: cy }; distance = steps; }
        }
      }
      if (!position) return null;
      result.push({ ...item, ...position });
    }
    return result;
  }

  function applyLayoutSize() {
    const { floor, rooms } = getFloorsAndRooms(true);
    if (!floor || state.inRoomInterior) return;
    const target = layoutTarget(floor, rooms);
    const width = el("feLayoutWidth"), height = el("feLayoutHeight");
    if (!Number.isFinite(width.valueAsNumber) || !Number.isFinite(height.valueAsNumber)) return;
    const w = clampInt(width.valueAsNumber, DEF_COLS, Number(width.min), Number(width.max));
    const h = clampInt(height.valueAsNumber, DEF_ROWS, Number(height.min), Number(height.max));
    if (target.kind === "floor") {
      const objects = [...rooms.map(room => room.layout), ...(floor.corridors || []), ...entranceList(floor), floor.awning, ...(floor.stairs || [])].filter(Boolean);
      if (objects.some(item => item.x + (item.w || 1) > w || item.y + (item.h || 1) > h)) {
        return toast("画幅太小，无法容纳本层已有布局。", "err");
      }
      const shape = normalizeShapeCells(floor.shape_cells, w, h);
      if (shape) floor.shape_cells = shape; else delete floor.shape_cells;
      floor.grid_cols = w;
      floor.grid_rows = h;
      fitFloorViewBox();
    } else {
      const x = target.rect?.x ?? 0, y = target.rect?.y ?? 0;
      const commit = planLayoutResize(floor, rooms, target, {
        x, y, w: Math.min(w, (floor.grid_cols || DEF_COLS) - x), h: Math.min(h, (floor.grid_rows || DEF_ROWS) - y)
      });
      if (!commit) return toast("此尺寸会重叠、越界或无法安全容纳家具。", "err");
      commit();
    }
    markDirty();
    renderAll();
  }

  let peopleMotion = null;
  let motionEnabled = !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  function renderSvg() {
    peopleMotion?.dispose();
    redrawFloorLabels = undefined;
    const svg = el("feSvg");
    if (!svg) return;
    bindLayoutGestures(svg);
    svg.innerHTML = "";
    svg.style.removeProperty("background-image");
    svg.setAttribute("data-residence-blueprint", "1");
    svg.toggleAttribute("data-room-interior", state.inRoomInterior);
    const { floors, floor, rooms, isBase } = getFloorsAndRooms();
    if (!floor) return;

    if (state.inRoomInterior) {
      renderRoomInteriorSvg(svg, rooms.find(r => r.id === state.selectedRoomId));
      return;
    }

    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    applyFloorViewport(svg);

    const defs = svgEl("defs");
    svg.appendChild(defs);

    const previewFloor = state.relayoutPreview?.multiFloorPlan?.virtualFloors.find(item => item.floor.id === floor.id)?.floor;
    let validOutline = getFloorValidCellSet(previewFloor || floor);
    const editOutline = validOutline;
    const showGuides = Boolean(state.drag) || Boolean(state.drawCorridorMode);
    const envTheme = getFloorEnvironmentTheme();
    envTheme.skin = window.LivingWorldIndoorStyles.create(svg, defs, isBase ? envTheme.carrier : "", window.LivingWorldStudioMapEngine.getVisualState());
    const outdoorMode = isBase ? window.pack?.pack_meta?.residence_outdoor : null;

    const activePrev = (state.relayoutPreview && state.relayoutPreview.floorId === floor.id) ? state.relayoutPreview : null;
    const previewPlacements = activePrev ? activePrev.placements : null;
    const previewCor = activePrev ? (activePrev.suggestedCorridor || []) : [];
    const renderCorridors = (activePrev && activePrev.replaceCorridors && previewCor.length)
      ? previewCor
      : [...(floor.corridors || []), ...previewCor];
    if (isBase) {
      if (envTheme.carrier === "carrier" && !validOutline) {
        const objects = [...rooms.map(room => previewPlacements?.get(room.id) || room.layout),
          ...renderCorridors, ...entranceList(floor), ...(floor.stairs || [])].filter(Boolean);
        if (objects.length) {
          const left = Math.max(0, Math.min(...objects.map(item => Number(item.x))) - 1);
          const top = Math.max(0, Math.min(...objects.map(item => Number(item.y))) - 1);
          const right = Math.min(cols, Math.max(...objects.map(item => Number(item.x) + (Number(item.w) || 1))) + 1);
          const bottom = Math.min(rows, Math.max(...objects.map(item => Number(item.y) + (Number(item.h) || 1))) + 1);
          validOutline = new Set();
          for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) validOutline.add(`${x},${y}`);
        }
      } else if (!validOutline && !previewFloor && !rooms.some(room => room.layout)) {
        const outline = window.LivingWorldStudioResidenceEnhanced.generateOutlineCells(getCarrierOutlineShapeKey(envTheme.carrier), cols, rows, envTheme.carrier === "villa" ? 1 : 0);
        if (outline) {
          validOutline = new Set(outline.map(([x, y]) => `${x},${y}`));
          for (const item of [...entranceList(floor), ...(floor.stairs || []), ...(floor.corridors || [])].filter(Boolean)) {
            for (let y = item.y; y < Number(item.y) + (Number(item.h) || 1); y++) for (let x = item.x; x < Number(item.x) + (Number(item.w) || 1); x++) validOutline.add(`${x},${y}`);
          }
        }
      }
      let footprint;
      if (outdoorMode === "map_live" && validOutline?.size) {
        let left = cols, top = rows, right = 0, bottom = 0;
        for (const cell of validOutline) {
          const [x, y] = cell.split(",").map(Number);
          left = Math.min(left, x);
          top = Math.min(top, y);
          right = Math.max(right, x + 1);
          bottom = Math.max(bottom, y + 1);
        }
        footprint = { x: left * CELL, y: top * CELL, w: (right - left) * CELL, h: (bottom - top) * CELL };
      }
      envTheme.skin.outdoor(cols * CELL, rows * CELL, CELL, validOutline, outdoorMode, footprint);
    }

    const floorAppearance = floor.appearance || {};
    const floorColor = floorAppearance.color || envTheme.skin.look.floor;
    const tilePattern = floorAppearance.tilePattern || "wood";
    const tileBase = floorAppearance.tileBase || floorColor;
    const tileLine = floorAppearance.tileLine || "rgba(0,0,0,0.06)";

    const floorFill = envTheme.skin.material(floor.floor_material, tilePattern, tileBase, tileLine);

    const outlineGroup = svgEl("g", { class: "fe-floor-footprint", "pointer-events": "none" });
    const wallOuterCol = envTheme.skin.look.wall;
    let perimeter = "", footprintPath = "";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (validOutline && !validOutline.has(`${x},${y}`)) continue;
        const x0 = x * CELL, y0 = y * CELL, x1 = x0 + CELL, y1 = y0 + CELL;
        footprintPath += `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
        const isOut = (nx, ny) => nx < 0 || ny < 0 || nx >= cols || ny >= rows || (validOutline && !validOutline.has(`${nx},${ny}`));
        if (isOut(x, y - 1)) perimeter += `M${x0} ${y0}H${x1}`;
        if (isOut(x, y + 1)) perimeter += `M${x0} ${y1}H${x1}`;
        if (isOut(x - 1, y)) perimeter += `M${x0} ${y0}V${y1}`;
        if (isOut(x + 1, y)) perimeter += `M${x1} ${y0}V${y1}`;
      }
    }
    for (const [offset, width, opacity] of [["4 7", 15, .10], ["2 4", 11, .19]]) {
      outlineGroup.appendChild(svgEl("path", { d: perimeter, transform: `translate(${offset})`, stroke: "#101c32", "stroke-width": width, "stroke-linecap": "round", opacity, fill: "none" }));
    }
    outlineGroup.appendChild(svgEl("path", { d: footprintPath, fill: floorFill }));
    outlineGroup.appendChild(svgEl("path", { d: perimeter, stroke: wallOuterCol, "stroke-width": 7.6, "stroke-linecap": "square", fill: "none" }));
    svg.appendChild(outlineGroup);

    const dotLayer = svgEl("g", { "pointer-events": "none" });
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (showGuides) {
          if (editOutline && !editOutline.has(`${x},${y}`)) continue;
          dotLayer.appendChild(svgEl("rect", {
            x: x * CELL, y: y * CELL, width: CELL, height: CELL,
            fill: "none", stroke: "var(--border)", "stroke-width": 0.55, "stroke-opacity": .24, "stroke-dasharray": "2,3"
          }));
        } else if (x > 0 && y > 0 && (!validOutline || validOutline.has(`${x},${y}`))) {
          dotLayer.appendChild(svgEl("circle", { cx: x * CELL, cy: y * CELL, r: 0.75, fill: envTheme.isDarkTheme ? "rgba(148,163,184,0.22)" : "rgba(100,116,139,0.20)" }));
        }
      }
    }
    svg.appendChild(dotLayer);

    if (floor.awning) {
      const aw = floor.awning;
      const ay = (Number(aw.y) + 1) * CELL + 2;
      svg.appendChild(svgEl("rect", {
        x: Number(aw.x) * CELL, y: ay, width: Number(aw.w) * CELL, height: 18, rx: 4,
        fill: "rgba(217,119,6,0.22)", stroke: "#d97706", "stroke-width": 1.2, "pointer-events": "none"
      }));
      const awTxt = svgEl("text", {
        x: (Number(aw.x) + Number(aw.w) / 2) * CELL, y: ay + 13,
        "font-size": 10, fill: "#92400e", "text-anchor": "middle", "pointer-events": "none"
      });
      awTxt.textContent = aw.label || "户外遮阳篷";
      svg.appendChild(awTxt);
    }

    // 相连走廊无缝拼合渲染（内部消除接缝，仅沿合并外轮廓描边）
    const corCellSet = new Set();
    const prevCellSet = new Set();
    const corridorMaterials = new Map();
    renderCorridors.forEach(cor => {
      const isPrev = String(cor.id || "").startsWith("_preview_");
      for (let y = cor.y; y < cor.y + cor.h; y++) {
        for (let x = cor.x; x < cor.x + cor.w; x++) {
          if (validOutline && !validOutline.has(`${x},${y}`)) continue;
          const k = `${x},${y}`;
          corCellSet.add(k);
          corridorMaterials.set(k, cor.floor_material);
          if (isPrev) prevCellSet.add(k);
        }
      }
    });

    const corVisualLayer = svgEl("g", { class: "fe-corridor-merged", "pointer-events": "none" });
    const corridorFloor = { ...(previewFloor || floor), corridors: renderCorridors };
    const doors = new Map();
    const openings = new Set();
    const directions = { top: [0, -1, "bottom"], bottom: [0, 1, "top"], left: [-1, 0, "right"], right: [1, 0, "left"] };
    for (const room of rooms) {
      const layout = previewPlacements?.get(room.id) || room.layout;
      const door = isStoredDoorStillValid(corridorFloor, room, layout) ? room.door : computeDoorTowardCorridor(corridorFloor, layout, [], room);
      if (!door) continue;
      doors.set(room.id, door);
      const [dx, dy, side] = directions[door.side];
      for (const [x, y] of roomDoorCells(door)) openings.add(`${x + dx},${y + dy},${side}`);
    }
    let corridorEdge = "";
    corCellSet.forEach(k => {
      const [cx, cy] = k.split(",").map(Number);
      const isPrevCell = prevCellSet.has(k);
      corVisualLayer.appendChild(svgEl("rect", {
        x: cx * CELL - 0.35, y: cy * CELL - 0.35, width: CELL + 0.7, height: CELL + 0.7,
        fill: isPrevCell ? "rgba(217,119,6,0.16)" : envTheme.skin.material(corridorMaterials.get(k), "grid",
          envTheme.isDarkTheme ? "rgba(71,85,105,0.34)" : "#e5e2dc")
      }));
      const x = cx * CELL, y = cy * CELL;
      if (!corCellSet.has(`${cx},${cy - 1}`) && !openings.has(`${cx},${cy},top`)) corridorEdge += `M${x} ${y}h${CELL}`;
      if (!corCellSet.has(`${cx},${cy + 1}`) && !openings.has(`${cx},${cy},bottom`)) corridorEdge += `M${x} ${y + CELL}h${CELL}`;
      if (!corCellSet.has(`${cx - 1},${cy}`) && !openings.has(`${cx},${cy},left`)) corridorEdge += `M${x} ${y}v${CELL}`;
      if (!corCellSet.has(`${cx + 1},${cy}`) && !openings.has(`${cx},${cy},right`)) corridorEdge += `M${x + CELL} ${y}v${CELL}`;
    });
    corVisualLayer.appendChild(svgEl("path", { d: corridorEdge, fill: "none", stroke: envTheme.skin.look.wall, "stroke-opacity": 0.38, "stroke-width": 1.1 }));
    svg.appendChild(corVisualLayer);

    const corridorLabels = [];
    // 走廊交互热区（支持点击选中属性与按住拖动）
    renderCorridors.forEach(cor => {
      const isPrev = String(cor.id || "").startsWith("_preview_");
      const isSel = state.selectedCorridorId === cor.id;
      const g = svgEl("g", { style: isPrev ? "" : "cursor:grab", "data-corridor-id": isPrev ? "" : cor.id });
      g.appendChild(svgEl("rect", {
        x: cor.x * CELL, y: cor.y * CELL,
        width: cor.w * CELL, height: cor.h * CELL,
        rx: 2,
        fill: isSel ? "rgba(37,99,235,0.12)" : "transparent",
        stroke: isSel ? "#2563eb" : "none",
        "stroke-width": isSel ? 2 : 0,
        "stroke-dasharray": isSel ? "5,3" : "none"
      }));
      const name = cor.label || "走廊";
      const tip = svgEl("title");
      tip.textContent = name;
      g.appendChild(tip);
      corridorLabels.push({ item: cor, name, selected: isSel, isPrev });
      if (!isPrev) {
        g.onpointerdown = (ev) => {
          if (ev.button !== 0 || state.drawCorridorMode) return;
          ev.stopPropagation();
          delete svg.parentElement.dataset.editSelection;
          state.selectedCorridorId = cor.id;
          state.selectedRoomId = null;
          state.selectedPortal = null;
          if (!state.relayoutPreview) {
            const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
            state.drag = {
              type: "corridor", corId: cor.id, startX: ev.clientX, startY: ev.clientY,
              origX: cor.x, origY: cor.y, offX: pt.x - cor.x * CELL, offY: pt.y - cor.y * CELL, moved: false
            };
          }
          renderAll();
        };
      }
      svg.appendChild(g);
    });

    const roomLabels = [];
    const labelsLayer = svgEl("g", { class: "fe-labels-layer", "pointer-events": "none" });
    const doorsLayer = svgEl("g", { class: "fe-doors-layer" });
    const rectSize = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 700 };
    const cellPx = Math.min((rectSize.width || 700) / state.vb.w, (rectSize.height || 470) / state.vb.h) * CELL;
    const hideDimBadge = cellPx < 22;
    const presenceMarkers = getFloorPresenceMarkers(isBase, rooms, previewPlacements);
    const avatarTops = new Map();
    for (const { room, cy, radius } of presenceMarkers) {
      avatarTops.set(room?.id, Math.min(avatarTops.get(room?.id) ?? Infinity, cy - radius - 2));
    }

    rooms.forEach((room, rIdx) => {
      renderRoomArchitectureBlock(
        svg, defs, doorsLayer, roomLabels, floor, rooms, room, rIdx,
        previewPlacements, doors.get(room.id), envTheme, avatarTops.get(room.id) ?? Infinity, hideDimBadge
      );
    });

    svg.appendChild(doorsLayer);
    renderEntranceArchitectureSvg(svg, floor, cols, rows, validOutline, envTheme);
    renderStairsArchitectureSvg(svg, floor, floors, envTheme.skin);

    if (isBase && outdoorMode !== "map_live" && envTheme.night > 0.15) {
      const overlayAlpha = Math.min(0.26, envTheme.night * 0.26);
      svg.appendChild(svgEl("rect", {
        x: -200, y: -200, width: cols * CELL + 400, height: rows * CELL + 400,
        fill: `rgba(15, 23, 42, ${overlayAlpha.toFixed(2)})`, "pointer-events": "none"
      }));
    }
    const family = getComputedStyle(svg).fontFamily || "sans-serif";
    const baseLabelSize = floorRoomLabelBase(cols, rows);
    redrawFloorLabels = () => {
      const editable = (!layoutLocked || allowLockedLabelDrag) && !state.drawCorridorMode && !state.relayoutPreview;
      labelsLayer.replaceChildren();
      for (const { item, name, selected, isPrev } of corridorLabels) {
        const bounds = labelRect(item), box = labelRect(item, 4);
        const size = baseLabelSize * labelScale(item, "corridor");
        const { center, free, horizontal } = corridorLabelSpot(item, floor.stairs || []);
        let layout;
        if (free) {
          const symmetric = { ...free };
          if (horizontal) {
            const radius = Math.min(center.x - free.x1, free.x2 - center.x);
            symmetric.x1 = center.x - radius; symmetric.x2 = center.x + radius;
          } else {
            const radius = Math.min(center.y - free.y1, free.y2 - center.y);
            symmetric.y1 = center.y - radius; symmetric.y2 = center.y + radius;
          }
          const centered = fitFloorLabel(name, symmetric, size, family, 2, 5);
          const nearby = fitFloorLabel(name, free, size, family, 2, 5);
          layout = !centered || (!centered.complete && nearby?.complete) ? nearby : centered;
        }
        layout ||= fitFloorLabel(name, box, size, family, 2, 5);
        drawFloorLabel(labelsLayer, layout, { svg, item, kind: "corridor", bounds, safeBoxes: () => [box],
          center, selected, editable: editable && !isPrev });
      }
      for (const { item, boxes, bounds, safeBoxes, selected, badge } of roomLabels) {
        const name = item.name || "房间", size = baseLabelSize * labelScale(item, "room");
        const layout = bestLabelLayout(name, boxes, size, family, 2, 5) || bestLabelLayout(name, safeBoxes(), size, family, 2, 5);
        drawFloorLabel(labelsLayer, layout, { svg, item, kind: "room", bounds, safeBoxes, selected, badge, editable });
      }
    };
    redrawFloorLabels();

    // 在房间、装饰及绘图预览之后追加在场标记。
    renderCorridorDraft(svg, cols, rows, editOutline);
    renderFloorPresence(svg, presenceMarkers);
    renderLayoutHandles(svg, floor, rooms);
    svg.appendChild(labelsLayer);
    if (isBase && outdoorMode === "map_live") {
      // 保留根 SVG 的 viewBox 手势；户外与建筑作为同一世界组的子节点。
      const world = svgEl("g", { class: "fe-floor-world" });
      while (defs.nextSibling) world.appendChild(defs.nextSibling);
      svg.appendChild(world);
    }
  }

  function buildingRoomPeople() {
    const groups = new Map();
    const city = window.pack.world_config.cities.find(item => item.name === state.cityName);
    if (!city) return groups;
    const presence = window.studioPresence();
    const { assigned, leadSite } = window.cityAttendance(city, presence);
    const { floors, floor } = getFloorsAndRooms();
    const ordered = [...floors].sort((a, b) => Math.abs(a.level - 1) - Math.abs(b.level - 1));
    const rooms = ordered.flatMap(item => item.rooms || []).filter(room => room.layout);
    if (!rooms.length) return groups;
    const first = ordered.find(item => item.rooms?.includes(rooms[0]));
    const lobby = first.rooms.find(room => room.layout && /主厅|大厅|门厅|前厅|接待/.test(room.name)) || rooms[0];
    const rows = [];
    if (leadSite?.b.id === state.buildingId) rows.push({ name: window.getSubjectDisplayInfo().charName || "TA",
      lead: true, ref: window.studioImageRef("character_avatar_ref"), status: presence.status, desc: presence.desc });
    for (const { row, site } of assigned.values()) {
      if (site.b.id === state.buildingId) rows.push({ ...row, ref: row.ref || window.studioPersonRef(row.name) });
    }
    for (const row of rows) {
      const room = window.studioPlace(rooms, row.current?.room_name || row.room_name || row.spot,
        row.current?.room_id || row.room_id) || lobby;
      if (!floor.rooms?.includes(room)) continue;
      if (!groups.has(room.id)) groups.set(room.id, []);
      groups.get(room.id).push(row);
    }
    return groups;
  }

  function getFloorPresenceMarkers(isBase, rooms, previewPlacements) {
    const markers = [];
    const presence = isBase && window.studioPresence?.();
    const groups = isBase ? new Map() : buildingRoomPeople();
    const add = (id, person) => {
      if (!groups.has(id)) groups.set(id, []);
      const people = groups.get(id);
      if (!people.some(row => row.name === person.name)) people.push(person);
    };
    if (presence?.room || (presence?.indoors && state.floorIdx === 0)) {
      add(presence.room?.id, { name: window.getSubjectDisplayInfo?.().charName || "TA",
        ref: window.studioImageRef?.("character_avatar_ref"), lead: true, status: presence.status, desc: presence.desc });
    }
    const zones = window.pack.world_config.indoor_zones || [];
    if (isBase && showStudioPeople) for (const row of window.studioPeople?.() || []) {
      if (!row.zone_id && row.location_type !== "indoor") continue;
      const zone = row.current ? zones.find(item => item.id === row.zone_id) : window.studioPlace?.(zones, row.spot, row.zone_id);
      if (zone) add(zone.id, { ...row, ref: row.ref || window.studioPersonRef?.(row.name) });
    }
    for (const [id, people] of groups) {
      const room = rooms.find(row => row.id === id);
      if (id && !room) continue;
      const cells = room ? getRoomOccupiedCells(room, previewPlacements?.get(id)) : [[0, 0]];
      if (!cells.length) continue;
      const top = Math.min(...cells.map(([, y]) => y));
      const bottom = Math.max(...cells.map(([, y]) => y));
      const lower = cells.filter(([, y]) => y >= Math.ceil((top + bottom) / 2));
      const columns = Math.ceil(Math.sqrt(Math.ceil(people.length / lower.length)));
      const narrow = room && top === bottom;
      const pitch = (narrow ? 7 : CELL - 6) / columns;
      people.forEach((person, index) => {
        const [x, y] = lower[index % lower.length];
        const slot = Math.floor(index / lower.length);
        const cx = x * CELL + (CELL - pitch * columns) / 2 + (slot % columns + .5) * pitch;
        const cy = y * CELL + (narrow ? 25 : 3) + (Math.floor(slot / columns) + .5) * pitch;
        markers.push({ cx, cy, radius: Math.min(13, pitch * (columns === 1 ? .465 : .40)), room, person });
      });
    }
    return markers;
  }

  function renderFloorPresence(svg, markers) {
    for (const { cx, cy, radius, person, room } of markers) {
      window.drawFloorPerson?.(svg, cx, cy, radius, person, () => {
        window.showStudioPersonDetail?.(svg, { ...person, spot: room?.name, floor: room?.floor_id });
      });
    }
  }

  function renderCorridorDraft(svg, cols, rows, validOutline) {
    if (state.drawCorridorMode) {
      const draftLayer = svgEl("g", { class: "fe-corridor-draft", "pointer-events": "none" });
      const stPt = state.corridorDraftStart;
      const hvPt = state.corridorHoverCell;
      if (stPt) {
        const endPt = hvPt || stPt;
        const x0 = Math.max(0, Math.min(cols - 1, Math.min(stPt.x, endPt.x)));
        const y0 = Math.max(0, Math.min(rows - 1, Math.min(stPt.y, endPt.y)));
        const x1 = Math.max(0, Math.min(cols - 1, Math.max(stPt.x, endPt.x)));
        const y1 = Math.max(0, Math.min(rows - 1, Math.max(stPt.y, endPt.y)));
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        let bad = false;
        for (let yy = y0; yy <= y1 && !bad; yy++) {
          for (let xx = x0; xx <= x1; xx++) {
            if (validOutline && !validOutline.has(`${xx},${yy}`)) { bad = true; break; }
          }
        }
        draftLayer.appendChild(svgEl("rect", {
          x: x0 * CELL + 1, y: y0 * CELL + 1, width: w * CELL - 2, height: h * CELL - 2, rx: 5,
          fill: bad ? "rgba(220,38,38,0.20)" : "rgba(37,99,235,0.20)",
          stroke: bad ? "#dc2626" : "#2563eb", "stroke-width": 2, "stroke-dasharray": "5,3"
        }));
        draftLayer.appendChild(svgEl("circle", {
          cx: (stPt.x + 0.5) * CELL, cy: (stPt.y + 0.5) * CELL, r: 6,
          fill: "#2563eb", stroke: "#ffffff", "stroke-width": 2
        }));
      } else if (hvPt && hvPt.x >= 0 && hvPt.y >= 0 && hvPt.x < cols && hvPt.y < rows) {
        draftLayer.appendChild(svgEl("rect", {
          x: hvPt.x * CELL + 2, y: hvPt.y * CELL + 2, width: CELL - 4, height: CELL - 4, rx: 4,
          fill: "rgba(37,99,235,0.16)", stroke: "#2563eb", "stroke-width": 1.6, "stroke-dasharray": "3,2"
        }));
      }
      svg.appendChild(draftLayer);
    }
  }

  function getRoomInteriorMetrics(floor, room) {
    const rc = clampInt(room && room.room_cols, ROOM_DEF_COLS, 6, 40);
    const rr = clampInt(room && room.room_rows, ROOM_DEF_ROWS, 6, 30);
    const gw = Math.max(1, (room && room.layout && room.layout.w) || (room && room.w) || 3);
    const gh = Math.max(1, (room && room.layout && room.layout.h) || (room && room.h) || 3);
    const shape = normalizeShapeCells(room && room.shape_cells, gw, gh);
    const occSet = shape ? new Set(shape.map(([dx, dy]) => `${dx},${dy}`)) : null;
    const isValidCell = (x, y) => {
      if (x < 0 || y < 0 || x >= rc || y >= rr) return false;
      if (!occSet) return true;
      const dx = Math.min(gw - 1, Math.floor((x * gw) / rc));
      const dy = Math.min(gh - 1, Math.floor((y * gh) / rr));
      return occSet.has(`${dx},${dy}`);
    };

    // 映射走廊房门位置与门前避让格（防堵门）
    const lay = room && room.layout;
    const door = (floor && lay)
      ? (isStoredDoorStillValid(floor, room, lay) ? room.door : computeDoorTowardCorridor(floor, lay, [], room))
      : null;
    const side = (door && door.side) || "bottom";
    let doorX = Math.floor(rc / 2), doorY = rr - 1;
    if (door && lay) {
      const rx = Math.max(0, Math.min(gw - 1, Number(door.x) - lay.x));
      const ry = Math.max(0, Math.min(gh - 1, Number(door.y) - lay.y));
      if (side === "top") { doorX = Math.floor(((rx + 0.5) / gw) * rc); doorY = 0; }
      else if (side === "bottom") { doorX = Math.floor(((rx + 0.5) / gw) * rc); doorY = rr - 1; }
      else if (side === "left") { doorX = 0; doorY = Math.floor(((ry + 0.5) / gh) * rr); }
      else { doorX = rc - 1; doorY = Math.floor(((ry + 0.5) / gh) * rr); }
    }
    if (!isValidCell(doorX, doorY)) {
      outer: for (let y = rr - 1; y >= 0; y--) {
        for (let x = 0; x < rc; x++) {
          if (isValidCell(x, y)) { doorX = x; doorY = y; break outer; }
        }
      }
    }
    const clearanceSet = new Set();
    const addClear = (x, y) => { if (isValidCell(x, y)) clearanceSet.add(`${x},${y}`); };
    addClear(doorX, doorY);
    if (side === "bottom") { addClear(doorX - 1, doorY); addClear(doorX, doorY - 1); }
    else if (side === "top") { addClear(doorX - 1, doorY); addClear(doorX, doorY + 1); }
    else if (side === "left") { addClear(doorX, doorY - 1); addClear(doorX + 1, doorY); }
    else { addClear(doorX, doorY - 1); addClear(doorX - 1, doorY); }
    const openings = [];
    for (const entry of [door, ...entranceList(floor)].filter(Boolean)) {
      if (!lay) continue;
      const side = entry.side || "left";
      const horizontal = side === "top" || side === "bottom";
      const depth = clampInt(horizontal ? entry.h : entry.w, 1, 1, 4) + 1;
      const roomCells = new Set(getRoomOccupiedCells(room).map(c => c.join(",")));
      for (const [x, y] of roomDoorCells(entry)) {
        if (!roomCells.has(`${x},${y}`)) continue;
        const from = horizontal ? Math.floor((x - lay.x) * rc / gw) : Math.floor((y - lay.y) * rr / gh);
        const to = horizontal ? Math.ceil((x - lay.x + 1) * rc / gw) : Math.ceil((y - lay.y + 1) * rr / gh);
        const edge = horizontal ? (side === "top" ? Math.ceil((y - lay.y) * rr / gh) : Math.ceil((y - lay.y + 1) * rr / gh) - 1)
          : (side === "left" ? Math.ceil((x - lay.x) * rc / gw) : Math.ceil((x - lay.x + 1) * rc / gw) - 1);
        for (let i = from; i < to; i++) {
          const ox = horizontal ? i : edge, oy = horizontal ? edge : i;
          if (isValidCell(ox, oy)) openings.push({ x: ox, y: oy, side });
        }
        for (let i = from; i < to; i++) for (let d = 0; d < depth; d++) {
          const inward = edge + (side === "top" || side === "left" ? d : -d);
          addClear(horizontal ? i : inward, horizontal ? inward : i);
        }
      }
    }

    if (!openings.length) openings.push({ x: doorX, y: doorY, side });
    return { rc, rr, gw, gh, isValidCell, doorInfo: { x: doorX, y: doorY, side, clearanceSet, openings } };
  }

  function getFurnEffSize(f, rotOverride = null) {
    const rot = (Math.round(Number(rotOverride !== null ? rotOverride : (f.rot ?? f.rotation ?? 0)) / 90) * 90 + 360) % 360;
    const fw = Math.max(1, Math.round(Number(f.w) || 1));
    const fh = Math.max(1, Math.round(Number(f.h) || 1));
    return {
      rot, fw, fh,
      ew: (rot === 90 || rot === 270) ? fh : fw,
      eh: (rot === 90 || rot === 270) ? fw : fh
    };
  }

  function canPlaceFurniture(metrics, furnList, f, nx, ny, rot, ignoreId = null) {
    if (!Number.isInteger(nx) || !Number.isInteger(ny)) return { ok: false, reason: "家具必须对齐有效格" };
    const { ew, eh } = getFurnEffSize(f, rot);
    const occ = new Set();
    for (let y = ny; y < ny + eh; y++) {
      for (let x = nx; x < nx + ew; x++) {
        if (!metrics.isValidCell(x, y)) return { ok: false, reason: "超出房间可用范围" };
        if (metrics.doorInfo.clearanceSet.has(`${x},${y}`)) return { ok: false, reason: "会堵住走廊房门出口" };
        occ.add(`${x},${y}`);
      }
    }
    for (const other of (furnList || [])) {
      if (!other || other.id === ignoreId) continue;
      const os = getFurnEffSize(other);
      const ox = Math.round(Number(other.x) || 0), oy = Math.round(Number(other.y) || 0);
      for (let y = oy; y < oy + os.eh; y++) {
        for (let x = ox; x < ox + os.ew; x++) {
          if (occ.has(`${x},${y}`)) return { ok: false, reason: `与「${other.name || "其他家具"}」重叠` };
        }
      }
    }
    return { ok: true };
  }

  function appendFurnBedOrSofa(art, kind, x0, y0, w, h, mainFill, accentFill, strokeMain, sw) {
    if (kind.includes("bed") || kind === "sleep-pod" || kind === "recovery-pod" || kind === "tatami-platform") {
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: 5, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: 8, rx: 3, fill: accentFill, "fill-opacity": 0.78 }));
      const pw = Math.max(9, w / 2 - 7);
      if (w >= CELL * 1.4) {
        art.appendChild(svgEl("rect", { x: x0 + 4, y: y0 + 10, width: pw, height: 12, rx: 4, fill: "#ffffff", stroke: "#cbd5e1", "stroke-width": 0.9 }));
        art.appendChild(svgEl("rect", { x: x0 + w - pw - 4, y: y0 + 10, width: pw, height: 12, rx: 4, fill: "#ffffff", stroke: "#cbd5e1", "stroke-width": 0.9 }));
      } else {
        art.appendChild(svgEl("rect", { x: x0 + 4, y: y0 + 10, width: w - 8, height: 11, rx: 4, fill: "#ffffff", stroke: "#cbd5e1", "stroke-width": 0.9 }));
      }
      const qy = y0 + 26;
      const quiltCol = kind === "sleep-pod" ? "#bae6fd" : (kind === "wood-canopy-bed" ? "#fca5a5" : "#93c5fd");
      art.appendChild(svgEl("rect", { x: x0 + 2, y: qy, width: w - 4, height: Math.max(14, h - 28), rx: 4, fill: quiltCol, "fill-opacity": 0.82, stroke: strokeMain, "stroke-width": 0.8 }));
      art.appendChild(svgEl("polygon", { points: `${(x0 + 2).toFixed(1)},${qy.toFixed(1)} ${(x0 + w * 0.48).toFixed(1)},${qy.toFixed(1)} ${(x0 + 2).toFixed(1)},${(qy + 15).toFixed(1)}`, fill: "#f8fafc", stroke: quiltCol, "stroke-width": 0.8 }));
      return true;
    }
    if (kind.includes("sofa") || kind === "chesterfield" || kind === "bard-seat" || kind === "bench-window" || kind === "ottoman") {
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: 7, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      art.appendChild(svgEl("rect", { x: x0 + 2, y: y0 + 2, width: w - 4, height: Math.max(9, h * 0.28), rx: 4, fill: accentFill, "fill-opacity": 0.55 }));
      if (w >= CELL * 1.5) {
        art.appendChild(svgEl("rect", { x: x0 + 2, y: y0 + 4, width: 8, height: h - 8, rx: 4, fill: accentFill, "fill-opacity": 0.45 }));
        art.appendChild(svgEl("rect", { x: x0 + w - 10, y: y0 + 4, width: 8, height: h - 8, rx: 4, fill: accentFill, "fill-opacity": 0.45 }));
        art.appendChild(svgEl("line", { x1: 0, y1: y0 + h * 0.30, x2: 0, y2: y0 + h - 3, stroke: strokeMain, "stroke-opacity": 0.32, "stroke-width": 1.1 }));
        art.appendChild(svgEl("rect", { x: x0 + 13, y: y0 + h * 0.35, width: 9, height: 9, rx: 2, transform: `rotate(14 ${x0 + 17} ${y0 + h * 0.35 + 4})`, fill: "#fef3c7", stroke: strokeMain, "stroke-width": 0.7 }));
        art.appendChild(svgEl("rect", { x: x0 + w - 22, y: y0 + h * 0.35, width: 9, height: 9, rx: 2, transform: `rotate(-14 ${x0 + w - 17} ${y0 + h * 0.35 + 4})`, fill: "#e0f2fe", stroke: strokeMain, "stroke-width": 0.7 }));
      }
      return true;
    }
    return false;
  }

  function appendFurnitureVectorArtwork(parent, f, isSel, envTheme = null) {
    const { rot, fw, fh, ew, eh } = getFurnEffSize(f);
    const cx = (f.x + ew / 2) * CELL, cy = (f.y + eh / 2) * CELL;
    const w = fw * CELL - 4, h = fh * CELL - 4;
    const x0 = -w / 2, y0 = -h / 2;
    const matKey = String(f.material || "").toLowerCase();
    const matSpec = MATERIAL_LIBRARY[matKey] || MATERIAL_LIBRARY.wood;
    const mainFill = f.color || matSpec.fill || "#d6b896";
    const accentFill = matSpec.accent || "#8b5e3c";
    const strokeMain = isSel ? "#2563eb" : (matSpec.stroke || "#57534e");
    const sw = isSel ? 2.2 : 1.25;
    const art = svgEl("g", { transform: `translate(${cx.toFixed(1)}, ${cy.toFixed(1)}) rotate(${rot})`, "pointer-events": "none" });
    const kind = String(f.kind || "").toLowerCase();
    const night = Number(envTheme?.night || 0);
    const isHd = !envTheme || envTheme.quality !== "smooth";

    art.appendChild(svgEl("rect", { x: x0 + 2, y: y0 + 2.5, width: w, height: h, rx: 5, fill: "rgba(15,23,42,0.14)" }));
    if (appendFurnBedOrSofa(art, kind, x0, y0, w, h, mainFill, accentFill, strokeMain, sw)) {
      envTheme?.skin?.decorateFurniture(art, kind, x0, y0, w, h);
      parent.appendChild(art);
      return;
    }
    if (kind.includes("desk") || kind.includes("console") || kind.includes("workbench") || kind.includes("bench") || kind.includes("table") || kind === "alchemist-desk") {
      const isRound = kind.includes("round") || kind.includes("oval") || kind === "holo-table";
      if (isRound) {
        art.appendChild(svgEl("ellipse", { cx: 0, cy: 0, rx: w / 2, ry: h / 2, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
        art.appendChild(svgEl("ellipse", { cx: 0, cy: 0, rx: Math.max(6, w * 0.32), ry: Math.max(6, h * 0.32), fill: "none", stroke: accentFill, "stroke-opacity": 0.38, "stroke-width": 1 }));
      } else {
        art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: 4, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      }
      if (kind.includes("console") || kind === "telegram-console" || kind === "command-console" || kind === "holo-table") {
        art.appendChild(svgEl("rect", { x: x0 + 6, y: y0 + 4, width: Math.max(12, w * 0.45), height: Math.max(8, h * 0.45), rx: 2, fill: "#38bdf8", "fill-opacity": night > 0.25 ? 0.92 : 0.65, stroke: "#0284c7", "stroke-width": 0.8 }));
        if (isHd && night > 0.25) art.appendChild(svgEl("circle", { cx: 0, cy: 0, r: Math.max(w, h) * 0.65, fill: "rgba(56,189,248,0.18)" }));
      } else if (kind.includes("desk")) {
        art.appendChild(svgEl("rect", { x: x0 + 6, y: y0 + 5, width: Math.min(18, w * 0.32), height: Math.max(9, h - 10), rx: 2, fill: "#f8fafc", stroke: "#64748b", "stroke-width": 0.8 }));
        art.appendChild(svgEl("circle", { cx: x0 + w - 12, cy: y0 + 10, r: 5.5, fill: night > 0.25 ? "#fde047" : "#fef08a", stroke: "#ca8a04", "stroke-width": 0.8 }));
        if (isHd && night > 0.25) art.appendChild(svgEl("circle", { cx: x0 + w - 12, cy: y0 + 10, r: 16, fill: "rgba(253,224,71,0.28)" }));
      }
    } else if (kind.includes("shelf") || kind.includes("book") || kind === "porcelain-display" || kind === "specimen-case") {
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: 3, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      const bookCols = ["#ef4444", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899"];
      const cnt = Math.max(4, Math.floor((w - 8) / 7));
      for (let i = 0; i < cnt; i += 1) {
        art.appendChild(svgEl("rect", { x: x0 + 4 + i * ((w - 8) / cnt), y: y0 + 3, width: Math.max(3, (w - 8) / cnt - 1.5), height: Math.max(6, h - 6), rx: 1, fill: bookCols[i % bookCols.length], "fill-opacity": 0.82 }));
      }
    } else if (kind.includes("cabinet") || kind.includes("wardrobe") || kind.includes("drawer") || kind.includes("chest") || kind === "kitchen-counter" || kind === "stove" || kind === "fridge") {
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: 3, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      art.appendChild(svgEl("line", { x1: x0 + 4, y1: y0 + h - 4, x2: x0 + w - 4, y2: y0 + h - 4, stroke: accentFill, "stroke-width": 1.6, "stroke-dasharray": "6,4" }));
      if (kind === "stove") {
        art.appendChild(svgEl("circle", { cx: x0 + w * 0.3, cy: 0, r: 6, fill: "#334155", stroke: "#94a3b8", "stroke-width": 1 }));
        art.appendChild(svgEl("circle", { cx: x0 + w * 0.7, cy: 0, r: 6, fill: "#334155", stroke: "#94a3b8", "stroke-width": 1 }));
      }
    } else {
      appendFurnGenericArtwork(art, kind, x0, y0, w, h, mainFill, accentFill, strokeMain, sw, matKey, night, isHd);
    }
    envTheme?.skin?.decorateFurniture(art, kind, x0, y0, w, h);
    parent.appendChild(art);
  }

  function appendFurnGenericArtwork(art, kind, x0, y0, w, h, mainFill, accentFill, strokeMain, sw, matKey, night, isHd) {
    if (kind.includes("plant") || kind.includes("garden") || kind === "greenhouse-bench") {
      art.appendChild(svgEl("rect", { x: x0 + 2, y: y0 + 2, width: w - 4, height: h - 4, rx: 6, fill: "#dcfce7", stroke: strokeMain, "stroke-width": sw }));
      const r = Math.min(w, h) * 0.36;
      [0, 60, 120, 180, 240, 300].forEach(deg => {
        const rad = (deg * Math.PI) / 180, lx = Math.cos(rad) * r * 0.45, ly = Math.sin(rad) * r * 0.45;
        art.appendChild(svgEl("ellipse", { cx: lx.toFixed(1), cy: ly.toFixed(1), rx: (r * 0.52).toFixed(1), ry: (r * 0.28).toFixed(1), transform: `rotate(${deg} ${lx.toFixed(1)} ${ly.toFixed(1)})`, fill: "#22c55e", "fill-opacity": 0.85, stroke: "#15803d", "stroke-width": 0.8 }));
      });
    } else if (kind.includes("lamp") || kind === "star-orb") {
      const r = Math.min(w, h) * 0.40;
      if (isHd) art.appendChild(svgEl("circle", { cx: 0, cy: 0, r: r * (night > 0.25 ? 2.1 : 1.2), fill: night > 0.25 ? "rgba(253,224,71,0.34)" : "rgba(250,204,21,0.22)" }));
      art.appendChild(svgEl("circle", { cx: 0, cy: 0, r: r * 0.72, fill: "#fef08a", stroke: strokeMain, "stroke-width": sw }));
      art.appendChild(svgEl("circle", { cx: 0, cy: 0, r: r * 0.24, fill: "#f59e0b" }));
    } else {
      art.appendChild(svgEl("rect", { x: x0, y: y0, width: w, height: h, rx: kind.includes("chair") || kind.includes("stool") || kind.includes("bath") ? 7 : 4, fill: mainFill, stroke: strokeMain, "stroke-width": sw }));
      if (kind.includes("bath") || kind === "toilet" || kind === "sink") {
        art.appendChild(svgEl("rect", { x: x0 + 5, y: y0 + 5, width: Math.max(6, w - 10), height: Math.max(6, h - 10), rx: 5, fill: "#bae6fd", stroke: "#0284c7", "stroke-width": 0.9 }));
      } else if (matKey === "wood" || matKey === "walnut" || matKey === "bamboo") {
        for (let i = 1; i < 4; i += 1) art.appendChild(svgEl("line", { x1: x0 + (w / 4) * i, y1: y0 + 3, x2: x0 + (w / 4) * i, y2: y0 + h - 3, stroke: accentFill, "stroke-opacity": 0.25, "stroke-width": 0.8 }));
      } else if (matKey === "metal" || matKey === "glass") {
        art.appendChild(svgEl("rect", { x: x0 + 2, y: y0 + 2, width: w - 4, height: Math.max(4, h * 0.25), rx: 3, fill: "rgba(255,255,255,0.34)" }));
      }
    }
  }

  function autoArrangeSelectedRoomFurniture() {
    const { floor, rooms } = getFloorsAndRooms(true);
    const rm = rooms.find(r => r.id === state.selectedRoomId);
    if (!rm) return toast("请先选中一间房。", "info");
    const furns = Array.isArray(rm.furniture) ? rm.furniture : [];
    if (!furns.length) return toast("当前房间暂无家具，请先在右侧添加家具后再整理。", "info");

    const metrics = getRoomInteriorMetrics(floor, rm);
    const wallKinds = new Set(["bed", "sofa", "cabinet", "desk"]);
    const sorted = [...furns].sort((a, b) => {
      const wa = wallKinds.has(a.kind) ? 1 : 0, wb = wallKinds.has(b.kind) ? 1 : 0;
      if (wa !== wb) return wb - wa;
      return ((b.w || 1) * (b.h || 1)) - ((a.w || 1) * (a.h || 1));
    });

    const placed = [];
    const skipped = [];
    const pickSlot = (f) => {
      const isWallPref = wallKinds.has(f.kind);
      const candidates = [];
      const rots = [0, 90, 180, 270];
      rots.forEach(rot => {
        const { ew, eh } = getFurnEffSize(f, rot);
        for (let y = 0; y <= metrics.rr - eh; y++) {
          for (let x = 0; x <= metrics.rc - ew; x++) {
            if (!canPlaceFurniture(metrics, placed, f, x, y, rot, f.id).ok) continue;
            // 计算贴墙得分（靠背朝墙且远离房门）
            const touchTop = y === 0 || !metrics.isValidCell(x, y - 1);
            const touchBottom = y + eh === metrics.rr || !metrics.isValidCell(x, y + eh);
            const touchLeft = x === 0 || !metrics.isValidCell(x - 1, y);
            const touchRight = x + ew === metrics.rc || !metrics.isValidCell(x + ew, y);
            let score = 0;
            if (isWallPref) {
              if ((rot === 0 && touchTop) || (rot === 180 && touchBottom) || (rot === 270 && touchLeft) || (rot === 90 && touchRight)) score += 40;
              if (touchTop || touchBottom || touchLeft || touchRight) score += 12;
            } else if (f.kind === "plant" || f.kind === "lamp") {
              const corners = (touchTop || touchBottom ? 1 : 0) + (touchLeft || touchRight ? 1 : 0);
              score += corners * 18;
            } else {
              // 餐桌/座椅优先室内居中开阔区
              const distC = Math.hypot(x + ew / 2 - metrics.rc / 2, y + eh / 2 - metrics.rr / 2);
              score += Math.max(0, 30 - distC * 4);
            }
            const doorDist = Math.hypot(x + ew / 2 - metrics.doorInfo.x, y + eh / 2 - metrics.doorInfo.y);
            score += Math.min(14, doorDist * 1.8);
            candidates.push({ x, y, rot, score });
          }
        }
      });
      candidates.sort((a, b) => b.score - a.score);
      return candidates[0] || null;
    };

    sorted.forEach(f => {
      const best = pickSlot(f);
      if (best) {
        f.x = best.x; f.y = best.y; f.rot = best.rot;
        placed.push(f);
      } else {
        skipped.push(f.name || "家具");
      }
    });
    markDirty();
    renderAll();
    toast(
      skipped.length
        ? `已整理 ${placed.length} 件家具（贴墙避门）；空间不足未能重排：${skipped.join("、")}`
        : `已自动贴墙避门整理室内 ${placed.length} 件家具！`,
      "ok"
    );
  }

  // 只在选点时检查路径。每段的扫掠矩形必须完全落在净空格中，斜线也不能切过墙角。
  function roomMotion(svg, cells, blocked, furniture) {
    const open = new Set();
    for (const [x, y] of cells) {
      const id = `${x},${y}`;
      if (!blocked.has(id) && !furniture.some(f => x >= f.x && x < f.x + f.ew && y >= f.y && y < f.y + f.eh)) open.add(id);
    }
    const actors = [];
    const events = new AbortController();
    const options = { signal: events.signal };
    let frame = null, last = null;
    const idle = () => 3 + Math.random() * 4.5;

    function clear(x, y, r, dx = 0, dy = 0) {
      const left = Math.floor((x + Math.min(0, dx) - r - 2) / CELL);
      const right = Math.floor((x + Math.max(0, dx) + r + 2) / CELL);
      const top = Math.floor((y + Math.min(0, dy) - 1.5 * r - 12) / CELL);
      const bottom = Math.floor((y + Math.max(0, dy) + .9 * r + 2) / CELL);
      for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) {
        if (!open.has(`${i},${j}`)) return false;
      }
      return true;
    }

    function chooseWalk(a) {
      a.wait = idle();
      if (!clear(a.x, a.y, a.r)) return;
      for (let attempt = 0; attempt < 28; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const distance = CELL * (.65 + Math.random() * 3.5);
        const dx = distance * Math.cos(angle), dy = distance * Math.sin(angle);
        const steps = Math.ceil(distance / (CELL / 5));
        const sx = dx / steps, sy = dy / steps;
        let safe = true;
        for (let i = 0; i < steps && safe; i++) {
          const x = a.x + sx * i, y = a.y + sy * i;
          safe = clear(x, y, a.r, sx, sy) && !actors.some(b => b !== a &&
            (Math.hypot(x + sx - b.x, y + sy - b.y) < a.r + b.r + 4 ||
             Math.hypot(x + sx - b.tx, y + sy - b.ty) < a.r + b.r + 4));
        }
        if (!safe) continue;
        a.tx = a.x + dx;
        a.ty = a.y + dy;
        a.face = dx < 0 ? -1 : 1;
        return;
      }
    }

    function tick(now) {
      frame = null;
      if (!svg.isConnected || !state.inRoomInterior || !svg.getClientRects().length) return dispose();
      const dt = last === null ? 0 : Math.min(.05, (now - last) / 1000);
      last = now;
      if (!state.drag && !state.pan && !state.selectedFurnId && !state.selectedPortal && !state.drawCorridorMode) {
        for (const a of actors) {
          if (!a.image) continue;
          const dx = a.tx - a.x, dy = a.ty - a.y;
          const distance = Math.hypot(dx, dy);
          if (distance) {
            const step = dt * CELL * .58;
            a.x = step >= distance ? a.tx : a.x + dx * step / distance;
            a.y = step >= distance ? a.ty : a.y + dy * step / distance;
            a.group.setAttribute("transform", `translate(${a.x},${a.y}) scale(${a.scale})`);
          } else if (!a.group.matches(":hover") && (a.wait -= dt) <= 0) chooseWalk(a);
          a.time += dt;
          const breath = Math.sin(a.time * 2.15);
          const stride = distance ? Math.sin(a.time * 10) : 0;
          const jump = a.jump > 0 ? a.height * Math.sin(Math.PI * a.jump / .36) : 0;
          a.jump = Math.max(0, a.jump - dt);
          const lift = jump + (distance ? 2.6 * Math.abs(stride) : .8 * (1 + breath));
          a.image.setAttribute("transform", `translate(0,${-lift}) rotate(${stride * 4}) scale(${a.face * (1 - breath * .009)},${1 + breath * .016})`);
          a.shadow.setAttribute("transform", `scale(${1 - lift * .026})`);
        }
      }
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = last = null;
      if (motionEnabled && !document.hidden && actors.some(a => a.image)) frame = requestAnimationFrame(tick);
    }
    function dispose() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      events.abort();
      actors.length = 0;
      peopleMotion = null;
    }
    document.addEventListener("visibilitychange", sync, options);
    return { sync, dispose, track(group, x, y, r, homeX, homeY) {
      const a = { group, x, y, tx: x, ty: y, r, face: 1, time: Math.random() * 3, wait: idle(), jump: 0 };
      actors.push(a);
      group.addEventListener("fe-chibi-ready", event => {
        Object.assign(a, event.detail);
        // 优先保留语义站位；空间不足时就近找净空，再缩小到单格内。
        const candidates = [[homeX, homeY], ...cells.map(([i, j]) => [(i + .5) * CELL, (j + .5) * CELL])];
        candidates.sort(([x1, y1], [x2, y2]) => Math.hypot(x1 - homeX, y1 - homeY) - Math.hypot(x2 - homeX, y2 - homeY));
        a.scale = 1;
        for (let size = Math.min(r, CELL); size >= Math.min(r, 9); size = Math.max(9, size * .8)) {
          const place = candidates.find(([cx, cy]) => clear(cx, cy + size * .3, size) &&
            !actors.some(b => b !== a && Math.hypot(cx - b.tx, cy + size * .3 - b.ty) < size + b.r + 2));
          if (place) {
            a.r = size;
            a.scale = size / r;
            a.tx = a.x = place[0];
            a.ty = a.y = place[1] + size * .3;
            break;
          }
          if (size <= 9) break;
        }
        group.setAttribute("transform", `translate(${a.x},${a.y}) scale(${a.scale})`);
        const bounce = height => {
          if (motionEnabled) { a.jump = .36; a.height = height; }
        };
        group.addEventListener("mouseenter", () => bounce(4), options);
        group.addEventListener("click", () => bounce(9), options);
        sync();
      }, options);
    } };
  }

  function renderRoomInteriorSvg(svg, room) {
    if (!room) return;
    const { floor } = getFloorsAndRooms();
    const metrics = getRoomInteriorMetrics(floor, room);
    const { rc, rr, isValidCell, doorInfo } = metrics;
    const showGuides = Boolean(state.drag && state.drag.type === "furniture");
    
    // 房间外观（优先使用房间设置，回退到楼层设置）
    const roomAppearance = room.appearance || {};
    const floorAppearance = floor && floor.appearance || {};
    const tilePattern = roomAppearance.tilePattern || floorAppearance.tilePattern || "solid";

    svg.setAttribute("viewBox", `${Math.round(state.roomVb.x)} ${Math.round(state.roomVb.y)} ${Math.round(state.roomVb.w)} ${Math.round(state.roomVb.h)}`);

    const defs = svgEl("defs");
    svg.appendChild(defs);
    const envTheme = getFloorEnvironmentTheme();
    envTheme.skin = window.LivingWorldIndoorStyles.create(svg, defs, envTheme.carrier, window.LivingWorldStudioMapEngine.getVisualState());
    const rStyle = getRoomFloorStyleByFunc(room, envTheme);
    const roomFill = envTheme.skin.material(room.floor_material, tilePattern === "solid" && !roomAppearance.tilePattern && !floorAppearance.tilePattern ? rStyle.pat : tilePattern,
      roomAppearance.tileBase || roomAppearance.color || floorAppearance.tileBase || floorAppearance.color, roomAppearance.tileLine || floorAppearance.tileLine);

    // 温馨室内地板底板（读取 room.appearance，回退到楼层外观）
    for (let y = 0; y < rr; y++) {
      for (let x = 0; x < rc; x++) {
        if (!isValidCell(x, y)) continue;
        svg.appendChild(svgEl("rect", {
          x: x * CELL - 0.3, y: y * CELL - 0.3, width: CELL + 0.6, height: CELL + 0.6,
          fill: roomFill, "pointer-events": "none"
        }));
      }
    }
    if (showGuides) {
      for (let y = 0; y < rr; y++) {
        for (let x = 0; x < rc; x++) {
          if (!isValidCell(x, y)) continue;
          svg.appendChild(svgEl("rect", {
            x: x * CELL, y: y * CELL, width: CELL, height: CELL,
            fill: "none", stroke: "var(--border)", "stroke-width": 0.7, "stroke-opacity": 0.45,
            "stroke-dasharray": "2,3", "pointer-events": "none"
          }));
        }
      }
    }
    // 室内白天自然采光斜影与厚墙轮廓
    const ws = envTheme.skin.look.wall;
    const paintedCells = [];
    for (let y = 0; y < rr; y++) {
      for (let x = 0; x < rc; x++) {
        if (!isValidCell(x, y)) continue;
        paintedCells.push([x, y]);
        const x0 = x * CELL, y0 = y * CELL, x1 = x0 + CELL, y1 = y0 + CELL;
        if (!isValidCell(x, y - 1)) svg.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x1, y2: y0, stroke: ws, "stroke-width": 4.2, "stroke-linecap": "square", "pointer-events": "none" }));
        if (!isValidCell(x, y + 1)) svg.appendChild(svgEl("line", { x1: x0, y1: y1, x2: x1, y2: y1, stroke: ws, "stroke-width": 4.2, "stroke-linecap": "square", "pointer-events": "none" }));
        if (!isValidCell(x - 1, y)) svg.appendChild(svgEl("line", { x1: x0, y1: y0, x2: x0, y2: y1, stroke: ws, "stroke-width": 4.2, "stroke-linecap": "square", "pointer-events": "none" }));
        if (!isValidCell(x + 1, y)) svg.appendChild(svgEl("line", { x1: x1, y1: y0, x2: x1, y2: y1, stroke: ws, "stroke-width": 4.2, "stroke-linecap": "square", "pointer-events": "none" }));
      }
    }

    envTheme.skin.finishRoom(svg, paintedCells, CELL, true, doorInfo);
    // 墙边走廊房门与防堵门禁区标示
    const doorLayer = svgEl("g", { class: "fe-interior-door", "pointer-events": "none" });
    doorInfo.clearanceSet.forEach(k => {
      const [dx, dy] = k.split(",").map(Number);
      doorLayer.appendChild(svgEl("rect", {
        x: dx * CELL + 2, y: dy * CELL + 2, width: CELL - 4, height: CELL - 4, rx: 4,
        fill: "rgba(37,99,235,0.09)", stroke: "#3b82f6", "stroke-width": 1, "stroke-dasharray": "3,3"
      }));
    });
    for (const opening of doorInfo.openings) renderDoorArcSvg(doorLayer, opening, envTheme.skin.look.wall);
    const dTxt = svgEl("text", {
      x: (doorInfo.x + 0.5) * CELL, y: (doorInfo.y + 0.5) * CELL + 3.5,
      "font-size": 9.5, "font-weight": "700", fill: "#2563eb", "text-anchor": "middle"
    });
    dTxt.textContent = "房门";
    doorLayer.appendChild(dTxt);
    svg.appendChild(doorLayer);

    // 俯视矢量家具（支持按住拖拽）
    const furnitureLabels = [];
    (room.furniture || []).forEach(f => {
      const { ew, eh } = getFurnEffSize(f);
      const isSel = state.selectedFurnId === f.id;
      const g = svgEl("g", { style: "cursor:grab" });
      const tip = svgEl("title");
      tip.textContent = `${f.name || "家具"} · 按住可拖动摆放`;
      g.appendChild(tip);

      g.appendChild(svgEl("rect", { x: f.x * CELL, y: f.y * CELL, width: ew * CELL, height: eh * CELL, fill: "transparent" }));
      appendFurnitureVectorArtwork(g, f, isSel, envTheme);

      furnitureLabels.push({ item: f, ew, eh, selected: isSel });

      g.onpointerdown = (ev) => {
        if (ev.button !== 0) return;
        ev.stopPropagation();
        delete svg.parentElement.dataset.editSelection;
        state.selectedFurnId = f.id;
        const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.roomVb);
        state.drag = { type: "furniture", furnId: f.id, startX: ev.clientX, startY: ev.clientY, offX: pt.x - f.x * CELL, offY: pt.y - f.y * CELL, moved: false };
        renderAll();
      };
      svg.appendChild(g);
    });

    if (envTheme.night > 0.25) {
      svg.appendChild(svgEl("rect", {
        x: 0, y: 0, width: rc * CELL, height: rr * CELL,
        fill: `rgba(15, 23, 42, ${Math.min(0.24, envTheme.night * 0.24).toFixed(2)})`, "pointer-events": "none"
      }));
    }

    const labelLayer = svgEl("g", { class: "fe-labels-layer", "pointer-events": "none" });
    const family = getComputedStyle(svg).fontFamily || "sans-serif";
    redrawFloorLabels = () => {
      const editable = !layoutLocked || allowLockedLabelDrag;
      labelLayer.replaceChildren();
      for (const { item, ew, eh, selected } of furnitureLabels) {
        const rect = { x: item.x, y: item.y, w: ew, h: eh };
        const bounds = labelRect(rect), box = labelRect(rect, 2);
        const size = 11 * labelScale(item, "furniture"), name = item.name || "家具";
        let layout = fitFloorLabel(name, box, size, family, 2, 5), boxes = [box];
        if (!editable && item.label_rx == null && item.label_ry == null
          && (ew === 1 || eh === 1) && (!layout?.complete || layout.size < size)) {
          const cells = [], limit = { x1: bounds.x1 - (ew === 1 ? CELL / 2 : 0), x2: bounds.x2 + (ew === 1 ? CELL / 2 : 0),
            y1: bounds.y1 - (eh === 1 ? CELL / 2 : 0), y2: bounds.y2 + (eh === 1 ? CELL / 2 : 0) };
          for (let y = Math.floor(limit.y1 / CELL); y < Math.ceil(limit.y2 / CELL); y++) {
            for (let x = Math.floor(limit.x1 / CELL); x < Math.ceil(limit.x2 / CELL); x++) {
              if (isValidCell(x, y)) cells.push([x, y]);
            }
          }
          const expanded = labelSafeBoxes(cells, new Set(cells.map(([x, y]) => `${x},${y}`)), 2, limit);
          const fit = bestLabelLayout(name, expanded, size, family, 2, 5);
          if (fit && (!layout || (fit.complete !== layout.complete ? fit.complete : fit.size > layout.size)) &&
            clampLabelCenter({ x: (bounds.x1 + bounds.x2) / 2, y: (bounds.y1 + bounds.y2) / 2 }, fit, [fit.box], bounds)) {
            layout = fit; boxes = expanded;
          }
        }
        drawFloorLabel(labelLayer, layout, { svg, item, kind: "furniture", bounds, safeBoxes: () => boxes, selected, editable,
          center: layout && { x: (bounds.x1 + bounds.x2) / 2, y: bounds.y2 - 4 - layout.height / 2 } });
      }
    };
    redrawFloorLabels();

    // 单房人物使用本地格坐标定位，在家具之后绘制。
    if (paintedCells.length) {
      const building = state.mode === "building";
      const presentPeople = building ? buildingRoomPeople().get(room.id) || [] : [];
      const pos = window.studioPresence?.();
      if (!building && pos?.room?.id === room.id) {
        const leadName = window.pack?.pack_meta?.character_name || window.getSubjectDisplayInfo?.().charName || "TA";
        const leadRef = window.studioImageRef?.("character_avatar_ref") || "";
        presentPeople.push({ name: leadName, status: pos.status || "在房内", desc: pos.desc, ref: leadRef, lead: true, role: "主角 TA" });
      }
      if (!building && (typeof showStudioPeople === "undefined" || showStudioPeople)) {
        const zones = window.pack?.world_config?.indoor_zones || [];
        for (const row of window.studioPeople?.() || []) {
          if (!(row.zone_id || row.location_type === "indoor")) continue;
          if (presentPeople.some(p => p.name === row.name)) continue;
          const zone = row.current ? zones.find(item => item.id === row.zone_id) : window.studioPlace?.(zones, row.spot, row.zone_id);
          if (zone?.id === room.id) {
            presentPeople.push({ ...row, status: row.status || "在房内", ref: row.ref || window.studioPersonRef?.(row.name) || "", lead: false });
          }
        }
      }
      if (presentPeople.length) {
        const furniture = (room.furniture || []).map(item => ({ ...item, ...getFurnEffSize(item) }));
        const blocked = new Set(doorInfo.clearanceSet);
        const portals = [...(floor?.stairs || []), ...entranceList(floor)];
        if (room.layout) {
          const lay = room.layout;
          for (const [x, y] of paintedCells) {
            const fx = lay.x + Math.floor(x * lay.w / rc), fy = lay.y + Math.floor(y * lay.h / rr);
            if (portals.some(p => fx >= p.x && fy >= p.y && fx < p.x + (p.w || 1) && fy < p.y + (p.h || 1))) blocked.add(`${x},${y}`);
          }
        }
        const positions = window.LivingWorldRooms.interiorPositions(paintedCells, blocked, furniture, presentPeople, pos?.placementStamp || "", room.name);
        const peopleLayer = svgEl("g", { class: "fe-interior-people", "pointer-events": "none" });
        if (svg.getClientRects().length) peopleMotion = roomMotion(svg, paintedCells, blocked, furniture);
        positions.sort((a, b) => a.y + a.offsetY - b.y - b.offsetY);
        positions.forEach(({ x, y, offsetX, offsetY, divisions, person }) => {
          const radius = Math.min(state.roomVb.h * .20 / 2.2, rc * CELL / 5) / divisions;
          const px = Math.max(radius * 1.9, Math.min(rc * CELL - radius * 1.9, (x + offsetX) * CELL));
          const py = Math.max(radius * 1.7, Math.min(rr * CELL - radius - 12, (y + offsetY) * CELL));
          const group = window.drawIndoorPerson(peopleLayer, px, py, radius, person, () => {
            window.showStudioPersonDetail(svg, { ...person, spot: room.name, floor: room.floor_id });
          });
          peopleMotion?.track(group, px, py, radius, (x + offsetX) * CELL, (y + offsetY) * CELL);
        });
        svg.appendChild(peopleLayer);
      }
    }
    svg.appendChild(labelLayer);
  }

  function captureSvgInv(svg) {
    try {
      const ctm = svg && svg.getScreenCTM && svg.getScreenCTM();
      return ctm && ctm.inverse ? ctm.inverse() : null;
    } catch (_) {
      return null;
    }
  }

  function mapClientWithInv(svg, inv, cx, cy, vb) {
    if (inv) {
      try {
        if (typeof DOMPoint === "function") {
          const pt = new DOMPoint(cx, cy).matrixTransform(inv);
          if (Number.isFinite(pt.x) && Number.isFinite(pt.y)) return { x: pt.x, y: pt.y };
        }
        if (svg && typeof svg.createSVGPoint === "function") {
          const pt = svg.createSVGPoint();
          pt.x = cx; pt.y = cy;
          const m = pt.matrixTransform(inv);
          if (Number.isFinite(m.x) && Number.isFinite(m.y)) return { x: m.x, y: m.y };
        }
      } catch (_) {}
    }
    const rect = svg.getBoundingClientRect();
    return {
      x: vb.x + ((cx - rect.left) / Math.max(1, rect.width)) * vb.w,
      y: vb.y + ((cy - rect.top) / Math.max(1, rect.height)) * vb.h
    };
  }

  function clientToSvg(svg, cx, cy, vb) {
    return mapClientWithInv(svg, captureSvgInv(svg), cx, cy, vb);
  }

  function canMoveCorridorTo(floor, rooms, cor, nx, ny) {
    const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    if (nx < 0 || ny < 0 || nx + cor.w > cols || ny + cor.h > rows) return false;
    const validOutline = getFloorValidCellSet(floor);
    const roomOcc = new Set();
    rooms.forEach(r => {
      if (!r || !r.layout) return;
      getRoomOccupiedCells(r).forEach(([x, y]) => roomOcc.add(`${x},${y}`));
    });
    for (let y = ny; y < ny + cor.h; y++) {
      for (let x = nx; x < nx + cor.w; x++) {
        if (validOutline && !validOutline.has(`${x},${y}`)) return false;
        if (roomOcc.has(`${x},${y}`)) return false;
      }
    }
    return true;
  }

  function entranceWall(x, y, w, h, cols, rows, outline, corridors, preferred, orientation) {
    const isOutside = (a, b) => a < 0 || b < 0 || a >= cols || b >= rows || (outline && !outline.has(`${a},${b}`));
    const sides = [...new Set([preferred, "left", "right", "top", "bottom"])].filter(Boolean);
    return sides.find(side => {
      const vertical = side === "left" || side === "right";
      if (orientation && vertical !== (orientation === "vertical")) return false;
      const edge = Array.from({ length: vertical ? h : w }, (_, i) => vertical
        ? [side === "left" ? x - 1 : x + w, y + i] : [x + i, side === "top" ? y - 1 : y + h]);
      if (!edge.every(([a, b]) => isOutside(a, b))) return false;
      for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) {
        if ([[a,b],[a+1,b],[a-1,b],[a,b+1],[a,b-1]].some(([i,j]) => corridors.has(`${i},${j}`))) return true;
      }
      return false;
    });
  }

  function bindSvgEvents() {
    const svg = el("feSvg");
    if (!svg || floorInteractionBinding?.svg === svg) return;
    floorInteractionBinding?.controller.abort();
    state.drag = null;
    state.pan = null;
    const controller = new AbortController();
    floorInteractionBinding = { svg, controller };
    const { signal } = controller;

    svg.addEventListener("wheel", ev => {
      if (state.inRoomInterior) return;
      ev.preventDefault();
      const delta = ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? svg.clientHeight : 1);
      zoomFloor(Math.exp(-Math.max(-150, Math.min(150, delta)) * 0.0025), clientToSvg(svg, ev.clientX, ev.clientY, state.vb));
    }, { passive: false });

    svg.addEventListener("dblclick", (ev) => {
      if (state.inRoomInterior) return;
      const g = ev.target.closest ? ev.target.closest("[data-room-id]") : null;
      if (g) {
        state.selectedRoomId = g.getAttribute("data-room-id");
        state.inRoomInterior = true;
        const { rooms } = getFloorsAndRooms();
        const rm = rooms.find(r => r.id === state.selectedRoomId);
        if (rm) state.roomVb = { x: 0, y: 0, w: clampInt(rm.room_cols, ROOM_DEF_COLS, 6, 40) * CELL, h: clampInt(rm.room_rows, ROOM_DEF_ROWS, 6, 30) * CELL };
        renderAll();
      }
    });

    const beginCanvasGesture = ev => {
      if (![0, 1].includes(ev.button) || state.drag || state.pan) return;
      if (ev.button === 1) ev.preventDefault();
      if (ev.button === 0 && ev.target.closest?.("[data-studio-anchor], [role='button']")) return;
      if (ev.button === 0 && state.drawCorridorMode && !state.inRoomInterior) {
        const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
        const { floor, rooms } = getFloorsAndRooms(true);
        if (!floor) return;
        const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
        const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
        const gx = Math.max(0, Math.min(cols - 1, Math.floor(pt.x / CELL)));
        const gy = Math.max(0, Math.min(rows - 1, Math.floor(pt.y / CELL)));
        if (!state.corridorDraftStart) {
          state.corridorDraftStart = { x: gx, y: gy };
          state.corridorHoverCell = { x: gx, y: gy };
          toast(`已标定走廊起点，请移动并点击终点格。`, "info");
          renderSvg();
        } else {
          const x = Math.max(0, Math.min(state.corridorDraftStart.x, gx));
          const y = Math.max(0, Math.min(state.corridorDraftStart.y, gy));
          const x2 = Math.min(cols - 1, Math.max(state.corridorDraftStart.x, gx));
          const y2 = Math.min(rows - 1, Math.max(state.corridorDraftStart.y, gy));
          const w = x2 - x + 1, h = y2 - y + 1;
          const validOutline = getFloorValidCellSet(floor);
          let outsideHole = false;
          for (let yy = y; yy < y + h && !outsideHole; yy++) {
            for (let xx = x; xx < x + w; xx++) {
              if (validOutline && !validOutline.has(`${xx},${yy}`)) { outsideHole = true; break; }
            }
          }
          if (outsideHole) {
            toast("走廊不能穿过楼层外轮廓空白区域。", "err");
          } else if (!canMoveCorridorTo(floor, rooms, { w, h }, x, y)) {
            toast("走廊不能与房间重叠。", "err");
          } else {
            const hadCorridors = Array.isArray(floor.corridors) && floor.corridors.length > 0;
            const newId = `cor_${Date.now().toString(36)}`;
            floor.corridors.push({ id: newId, label: "走廊", x, y, w, h });
            state.selectedCorridorId = newId;
            state.selectedRoomId = null;
            rooms.forEach(r => {
              if (!r.layout || isStoredDoorStillValid(floor, r, r.layout)) return;
              const d = computeDoorTowardCorridor(floor, r.layout, [], r);
              if (d) r.door = d;
            });
            const comps = countCorridorComponents(floor);
            if (hadCorridors && comps > 1) {
              toast(`已绘制走廊，当前有 ${comps} 段走廊尚未连通，可继续绘制连廊接通。`, "err");
            } else {
              toast("已绘制走廊并与通廊无缝拼合。", "ok");
            }
            markDirty();
          }
          state.corridorDraftStart = null;
          state.corridorHoverCell = null;
          renderAll();
        }
        return;
      }
      const vb = state.inRoomInterior ? state.roomVb : state.vb;
      const inv = captureSvgInv(svg);
      const startSvgPt = mapClientWithInv(svg, inv, ev.clientX, ev.clientY, vb);
      state.pan = { input: ev.type === "mousedown" ? "mouse" : "pointer",
        sx: ev.clientX, sy: ev.clientY, ox: vb.x, oy: vb.y, inv, startSvgPt, moved: false };
    };
    svg.addEventListener("pointerdown", beginCanvasGesture, { signal });
    svg.addEventListener("mousedown", ev => {
      if (layoutLocked && !state.drawCorridorMode) beginCanvasGesture(ev);
    }, { signal });

    svg.addEventListener("pointermove", (ev) => {
      if (!state.drawCorridorMode || state.inRoomInterior || state.drag) return;
      const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
      const gx = Math.floor(pt.x / CELL), gy = Math.floor(pt.y / CELL);
      if (!state.corridorHoverCell || state.corridorHoverCell.x !== gx || state.corridorHoverCell.y !== gy) {
        state.corridorHoverCell = { x: gx, y: gy };
        renderSvg();
      }
    });

    const moveLabel = ev => {
      const drag = state.drag;
      if (drag?.type !== "label") return;
      const input = ev.type === "mousemove" ? "mouse" : "pointer";
      if (input !== drag.input || ev.pointerId !== drag.pointer) return;
      ev.stopPropagation();
      if (!drag.moved && Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) <= 4) return;
      drag.moved = true;
      drag.move(ev);
    };
    svg.addEventListener("pointermove", moveLabel, { signal });
    const moveCanvasGesture = ev => {
      if (state.drag) {
        if (state.drag.type === "label") { moveLabel(ev); return; }
        if (ev.type === "mousemove") return;
        if (!state.drag.moved && Math.hypot(ev.clientX - state.drag.startX, ev.clientY - state.drag.startY) <= 4) return;
        state.drag.moved = true;
        lastEditableRoomClick = null;


        if (state.drag.type === "roomDoor") {
          const { floor, rooms } = getFloorsAndRooms(true);
          const room = rooms.find(item => item.id === state.selectedRoomId);
          if (!room || room.locked) return;
          const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
          const found = findRoomDoor(floor, room, Math.floor(pt.x / CELL), Math.floor(pt.y / CELL), state.drag.door);
          if (found && found.distance <= 2.2) { room.door = found.door; markDirty(); renderSvg(); }
          return;
        }
        if (state.drag.type === "portal") {
          if (layoutLocked) return;
          const { floor: portalFloor, rooms: portalRooms, floors: portalFloors } = getFloorsAndRooms(true);
          if (!portalFloor) return;
          const cols = clampInt(portalFloor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
          const rows = clampInt(portalFloor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
          const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);
          const portal = state.drag.portalKind === "entrance"
            ? entranceList(portalFloor).find(item => item.id === state.drag.portalId)
            : (portalFloor.stairs || []).find(item => item.id === state.drag.portalId);
          if (!portal) return;
          const limit = state.drag.portalKind === "entrance" ? 8 : 4;
           const pw = clampInt(portal.w, 1, 1, limit), ph = clampInt(portal.h, 1, 1, limit);
          let nx = Math.max(0, Math.min(cols - pw, Math.round((pt.x - state.drag.offX) / CELL)));
          let ny = Math.max(0, Math.min(rows - ph, Math.round((pt.y - state.drag.offY) / CELL)));
          const outline = getFloorValidCellSet(portalFloor);
          const occupied = new Set();
          portalRooms.forEach(room => getRoomOccupiedCells(room).forEach(([x, y]) => occupied.add(`${x},${y}`)));
          const otherPortals = [...entranceList(portalFloor), ...(portalFloor.stairs || [])].filter(item => item && item !== portal);
          const fits = (cx, cy) => {
            if (cx < 0 || cy < 0 || cx + pw > cols || cy + ph > rows) return false;
            for (let y = cy; y < cy + ph; y++) for (let x = cx; x < cx + pw; x++) {
              if ((outline && !outline.has(`${x},${y}`)) || occupied.has(`${x},${y}`)) return false;
              if (otherPortals.some(op => x >= Number(op.x) && x < Number(op.x) + (Number(op.w) || 1) && y >= Number(op.y) && y < Number(op.y) + (Number(op.h) || 1))) return false;
            }
            return true;
          };
          let side = portal.side;
          if (state.drag.portalKind === "entrance") {
            const corridors = getValidCorridorCellSet(portalFloor);
            const hits = [];
            for (let y = Math.max(0, ny - 2); y <= ny + 2; y++) for (let x = Math.max(0, nx - 2); x <= nx + 2; x++) {
              if (!fits(x, y)) continue;
              const edge = entranceWall(x, y, pw, ph, cols, rows, outline, corridors, side, pw === ph ? undefined : pw > ph ? "horizontal" : "vertical");
              if (edge) hits.push({ x, y, edge, distance: Math.hypot(x - nx, y - ny) });
            }
            hits.sort((a, b) => a.distance - b.distance);
            if (!hits.length) return;
            ({ x: nx, y: ny, edge: side } = hits[0]);
          } else {
            const index = portalFloors.indexOf(portalFloor);
            const anchors = [portalFloors[index - 1], portalFloors[index + 1]].flatMap(item => item?.stairs || [])
              .filter(item => (item.kind || "stairs") === (portal.kind || "stairs"))
              .map(item => ({ x: Math.round(Number(item.x) + ((Number(item.w) || 1) - pw) / 2), y: Math.round(Number(item.y) + ((Number(item.h) || 1) - ph) / 2) }))
              .filter(item => Math.hypot(item.x - nx, item.y - ny) <= 1 && fits(item.x, item.y));
            anchors.sort((a, b) => Math.hypot(a.x - nx, a.y - ny) - Math.hypot(b.x - nx, b.y - ny));
            if (anchors.length) ({ x: nx, y: ny } = anchors[0]);
          }
          if (fits(nx, ny) && (nx !== Number(portal.x) || ny !== Number(portal.y) || side !== portal.side)) {
            portal.x = nx; portal.y = ny;
            if (state.drag.portalKind === "entrance") {
              portal.side = side;
              portal.orientation = side === "left" || side === "right" ? "vertical" : "horizontal";
            }
            markDirty(); renderSvg();
          }
          return;
        }

        if (state.drag.type === "furniture") {
          const { floor, rooms } = getFloorsAndRooms(true);
          const rm = rooms.find(r => r.id === state.selectedRoomId);
          if (!rm || !Array.isArray(rm.furniture)) return;
          const f = rm.furniture.find(x => x.id === state.drag.furnId);
          if (!f) return;
          const metrics = getRoomInteriorMetrics(floor, rm);
          const { ew, eh, rot } = getFurnEffSize(f);
          const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.roomVb);
          const nx = Math.max(0, Math.min(metrics.rc - ew, Math.round((pt.x - state.drag.offX) / CELL)));
          const ny = Math.max(0, Math.min(metrics.rr - eh, Math.round((pt.y - state.drag.offY) / CELL)));
          if (nx !== f.x || ny !== f.y) {
            if (canPlaceFurniture(metrics, rm.furniture, f, nx, ny, rot, f.id).ok) {
              f.x = nx; f.y = ny;
              markDirty();
              renderSvg();
            }
          }
          return;
        }

        const { floor, rooms } = getFloorsAndRooms(true);
        if (!floor) return;
        const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
        const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
        const pt = clientToSvg(svg, ev.clientX, ev.clientY, state.vb);

        if (state.drag.type === "corridor") {
          const cor = (floor.corridors || []).find(c => c.id === state.drag.corId);
          if (!cor) return;
          const nx = Math.max(0, Math.min(cols - cor.w, Math.round((pt.x - state.drag.offX) / CELL)));
          const ny = Math.max(0, Math.min(rows - cor.h, Math.round((pt.y - state.drag.offY) / CELL)));
          if ((nx !== cor.x || ny !== cor.y) && canMoveCorridorTo(floor, rooms, cor, nx, ny)) {
            cor.x = nx; cor.y = ny;
            rooms.forEach(r => {
              if (!r.layout || isStoredDoorStillValid(floor, r, r.layout)) return;
              const d = computeDoorTowardCorridor(floor, r.layout, [], r);
              if (d) r.door = d; else delete r.door;
            });
            markDirty();
            renderSvg();
          }
          return;
        }

        const rm = rooms.find(r => r.id === state.drag.roomId);
        if (!rm || !rm.layout) return;
        const nx = Math.max(0, Math.min(cols - rm.layout.w, Math.round((pt.x - state.drag.offX) / CELL)));
        const ny = Math.max(0, Math.min(rows - rm.layout.h, Math.round((pt.y - state.drag.offY) / CELL)));
        if (nx !== rm.layout.x || ny !== rm.layout.y) {
          const candLay = { ...rm.layout, x: nx, y: ny };
          const cells = getRoomOccupiedCells(rm, candLay);
          if (isCellsFree(floor, rooms, cells, rm.id) && !hasNoiseConflict(rm, candLay, rooms)) {
            rm.layout.x = nx; rm.layout.y = ny;
            const door = computeDoorTowardCorridor(floor, rm.layout, [], rm);
            if (door) rm.door = door;
            else delete rm.door;
            markDirty();
            renderSvg();
          }
        }
        return;
      }
      if (state.pan?.input === (ev.type === "mousemove" ? "mouse" : "pointer")) {
        if (!state.pan.moved && Math.hypot(ev.clientX - state.pan.sx, ev.clientY - state.pan.sy) < 3) return;
        const vb = state.inRoomInterior ? state.roomVb : state.vb;
        const pt = mapClientWithInv(svg, state.pan.inv, ev.clientX, ev.clientY, { x: state.pan.ox, y: state.pan.oy, w: vb.w, h: vb.h });
        vb.x = state.pan.ox - (pt.x - state.pan.startSvgPt.x);
        vb.y = state.pan.oy - (pt.y - state.pan.startSvgPt.y);
        state.pan.moved = true;
        svg.classList.add("fe-panning");
        scheduleFloorViewport(svg);
      }
    };
    window.addEventListener("pointermove", moveCanvasGesture, { signal });
    window.addEventListener("mousemove", moveCanvasGesture, { signal, capture: true });

    const endDragOrPan = ev => {
      if (!state.drag && !state.pan) return;
      if (state.drag?.type === "label") {
        const drag = state.drag;
        const input = ev.type === "mouseup" ? "mouse" : "pointer";
        if (input !== drag.input || ev.pointerId !== drag.pointer) return;
        ev.stopPropagation();
        state.drag = null;
        drag.release();
        if (ev.pointerId != null && svg.hasPointerCapture(ev.pointerId)) svg.releasePointerCapture(ev.pointerId);
        if (ev.type === "pointerup" || ev.type === "mouseup") {
          if (drag.moved || Math.hypot(ev.clientX - drag.startX, ev.clientY - drag.startY) > 4) {
            drag.move(ev);
            const { bounds, point, item } = drag;
            item.label_rx = labelValue("label_rx", (point.x - bounds.x1) / (bounds.x2 - bounds.x1));
            item.label_ry = labelValue("label_ry", (point.y - bounds.y1) / (bounds.y2 - bounds.y1));
            markDirty();
          }
          if (drag.kind === "furniture") state.selectedFurnId = drag.item.id;
          else {
            state.selectedRoomId = drag.kind === "room" ? drag.item.id : null;
            state.selectedCorridorId = drag.kind === "corridor" ? drag.item.id : null;
            state.selectedPortal = null;
          }
          delete svg.parentElement.dataset.editSelection;
        }
        renderAll();
        return;
      }
      const hadMovedDrag = Boolean(state.drag && state.drag.moved);
      if (floorViewportFrame) {
        cancelAnimationFrame(floorViewportFrame);
        floorViewportFrame = 0;
      }
      if (state.pan) {
        if (state.inRoomInterior) {
          const vb = state.roomVb;
          svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
        } else applyFloorViewport(svg);
      }
      state.drag = null;
      state.pan = null;
      svg.classList.remove("fe-panning");
      if (hadMovedDrag) renderAll();
    };
    svg.addEventListener("pointerup", ev => {
      if (state.drag?.type === "label") endDragOrPan(ev);
    }, { signal });
    window.addEventListener("mouseup", ev => {
      if (state.drag?.type === "label" || state.pan?.input === "mouse") endDragOrPan(ev);
    }, { signal, capture: true });
    window.addEventListener("pointerup", endDragOrPan, { signal });
    window.addEventListener("pointercancel", endDragOrPan, { signal });
    svg.addEventListener("lostpointercapture", ev => {
      if (state.drag?.type === "label") endDragOrPan(ev);
    }, { signal });
  }

  function renderRoomAttendance(room, isBase) {
    const box = el("feRoomAttendance");
    if (!box) return;
    box.hidden = !room || !isBase || state.inRoomInterior;
    if (box.hidden) return;
    const pos = window.studioPresence();
    const rows = new Map();
    if (pos.indoors && pos.room?.id === room.id) {
      const name = getSubjectDisplayInfo().charName || "TA";
      rows.set(name, { name, status: pos.status, ref: studioImageRef("character_avatar_ref") || studioImageRef("character_portrait_ref") });
    }
    const zones = window.pack?.world_config?.indoor_zones || [];
    for (const row of window.studioPeople()) {
      if (!(row.zone_id || row.location_type === "indoor") || rows.has(row.name)) continue;
      const zone = row.zone_id ? zones.find(item => item?.id === row.zone_id) : window.studioPlace(zones, row.spot);
      if (zone?.id === room.id) rows.set(row.name, { ...row, ref: studioPersonRef(row.name) });
    }
    const list = el("feRoomAttendanceList");
    list.replaceChildren();
    if (!rows.size) list.textContent = "当前房内暂无人员";
    for (const row of rows.values()) {
      const item = document.createElement("div");
      item.className = "studio-people-row";
      const detail = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = row.name;
      const status = document.createElement("div");
      status.textContent = row.status || "在房内";
      detail.append(name, status);
      item.append(studioPersonAvatar(row.name, row.ref), detail);
      list.append(item);
    }
  }

  const layoutGestureBindings = new WeakSet();

  function renderLayoutHandles(svg, floor, rooms) {
    if (layoutLocked || state.drawCorridorMode || state.relayoutPreview) return;
    const { rect, item } = layoutTarget(floor, rooms);
    if (!rect || item.locked || state.selectedPortal) return;
    const layer = svgEl("g", { class: "fe-resize-handles" });
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
      if (!dx && !dy) continue;
      const x = (rect.x + (dx + 1) * rect.w / 2) * CELL;
      const y = (rect.y + (dy + 1) * rect.h / 2) * CELL;
      const cursor = dx && dy ? (dx === dy ? "nwse-resize" : "nesw-resize") : (dx ? "ew-resize" : "ns-resize");
      layer.appendChild(svgEl("rect", {
        x: x - 4, y: y - 4, width: 8, height: 8, rx: 2, fill: "#fff", stroke: "#2563eb",
        "stroke-width": 1.5, style: `cursor:${cursor}`, "data-layout-resize": `${dx},${dy}`
      }));
    }
    svg.appendChild(layer);
  }

  function resizeRect(rect, dx, dy, moveX, moveY, cols, rows, kind) {
    const min = kind === "room" ? 2 : 1;
    const left = dx < 0 ? Math.max(0, Math.min(rect.x + rect.w - min, rect.x + moveX)) : rect.x;
    const top = dy < 0 ? Math.max(0, Math.min(rect.y + rect.h - min, rect.y + moveY)) : rect.y;
    const right = dx > 0 ? Math.min(cols, Math.max(rect.x + min, rect.x + rect.w + moveX)) : rect.x + rect.w;
    const bottom = dy > 0 ? Math.min(rows, Math.max(rect.y + min, rect.y + rect.h + moveY)) : rect.y + rect.h;
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  function bindLayoutGestures(svg) {
    if (layoutGestureBindings.has(svg)) return;
    layoutGestureBindings.add(svg);
    let gesture = null, lastClick = null, suppressClick = false;
    svg.addEventListener("pointerdown", ev => {
      if (state.inRoomInterior || ev.button !== 0 || gesture || state.drag || state.pan) return;
      if (ev.target.closest?.("[data-fe-label]")) return;
      suppressClick = false;
      const handle = ev.target.closest("[data-layout-resize]");
      if (!layoutLocked && !handle && (state.drawCorridorMode || ev.target.closest(
        "[data-room-id], [data-corridor-id], [data-floor-portal], [data-floor-person]"
      ))) return;
      const { floor, rooms } = getFloorsAndRooms(Boolean(handle));
      if (!floor) return;
      const target = layoutTarget(floor, rooms);
      if (handle && !target.rect) return;
      const vb = { ...state.vb };
      const inv = captureSvgInv(svg);
      const start = mapClientWithInv(svg, inv, ev.clientX, ev.clientY, vb);
      gesture = {
        pointer: ev.pointerId, start, vb, inv, floor, rooms, target,
        openPerson: ev.target.closest("[data-floor-person]")?.openPerson,
        portal: ev.target.closest("[data-floor-portal]")?.dataset,
        clientX: ev.clientX, clientY: ev.clientY, moved: false,
        roomId: ev.target.closest("[data-room-id]")?.dataset.roomId || null,
        corridorId: ev.target.closest("[data-corridor-id]")?.dataset.corridorId || null,
        direction: handle?.dataset.layoutResize.split(",").map(Number)
      };
      ev.stopImmediatePropagation();
      svg.setPointerCapture(ev.pointerId);
    }, true);
    svg.addEventListener("pointermove", ev => {
      const g = gesture;
      if (!g || ev.pointerId !== g.pointer) return;
      ev.stopImmediatePropagation();
      if (!g.moved && Math.hypot(ev.clientX - g.clientX, ev.clientY - g.clientY) < 4) return;
      g.moved = true;
      const pt = mapClientWithInv(svg, g.inv, ev.clientX, ev.clientY, g.vb);
      const dx = pt.x - g.start.x, dy = pt.y - g.start.y;
      if (!g.direction) {
        state.vb.x = g.vb.x - dx;
        state.vb.y = g.vb.y - dy;
        applyFloorViewport(svg);
        return;
      }
      const rect = resizeRect(g.target.rect, ...g.direction, Math.round(dx / CELL), Math.round(dy / CELL),
        g.floor.grid_cols || DEF_COLS, g.floor.grid_rows || DEF_ROWS, g.target.kind);
      const signature = JSON.stringify(rect);
      if (signature === g.signature) return;
      g.signature = signature;
      if (!g.preview?.isConnected) {
        g.preview = svgEl("rect", { "pointer-events": "none", "stroke-width": 2, "stroke-dasharray": "5 3" });
        svg.appendChild(g.preview);
      }
      g.commit = signature === JSON.stringify(g.target.rect) ? null : planLayoutResize(g.floor, g.rooms, g.target, rect);
      const valid = Boolean(g.commit) || signature === JSON.stringify(g.target.rect);
      for (const [name, value] of Object.entries({
        x: rect.x * CELL, y: rect.y * CELL, width: rect.w * CELL, height: rect.h * CELL,
        fill: valid ? "rgba(37,99,235,.15)" : "rgba(220,38,38,.13)", stroke: valid ? "#2563eb" : "#dc2626"
      })) g.preview.setAttribute(name, value);
    }, true);
    const finish = ev => {
      const g = gesture;
      if (!g || ev.pointerId !== g.pointer) return;
      gesture = null;
      ev.stopImmediatePropagation();
      if (svg.hasPointerCapture(ev.pointerId)) svg.releasePointerCapture(ev.pointerId);
      g.preview?.remove();
      suppressClick = g.moved;
      if (ev.type !== "pointerup") return;
      if (g.direction) {
        if (g.commit) { g.commit(); markDirty(); }
        renderAll();
        return;
      }
      if (g.moved) { lastClick = null; return; }
      if (g.openPerson) { lastClick = null; suppressClick = true; g.openPerson(); return; }
      const doubleClick = g.roomId && lastClick?.id === g.roomId && ev.timeStamp - lastClick.time < 450
        && Math.hypot(ev.clientX - lastClick.x, ev.clientY - lastClick.y) < 8;
      state.selectedRoomId = g.roomId;
      state.selectedCorridorId = g.corridorId;
      state.selectedPortal = g.portal ? { kind: g.portal.floorPortal, id: g.portal.portalId } : null;
      delete svg.parentElement.dataset.editSelection;
      if (doubleClick) {
        lastClick = null;
        window.LivingWorldFloorEditor._enterRoom();
      } else {
        lastClick = { id: g.roomId, time: ev.timeStamp, x: ev.clientX, y: ev.clientY };
        renderAll();
      }
    };
    svg.addEventListener("pointerup", finish, true);
    svg.addEventListener("pointercancel", finish, true);
    svg.addEventListener("lostpointercapture", finish, true);
    svg.addEventListener("click", ev => {
      if (suppressClick) { suppressClick = false; ev.stopImmediatePropagation(); }
    }, true);
    svg.addEventListener("dblclick", ev => {
      if (layoutLocked) ev.stopImmediatePropagation();
    }, true);
  }

  function switchFloorHost(building) {
    state.selectedCorridorId = state.selectedPortal = state.drag = state.pan = null;
    state.drawCorridorMode = false;
    state.corridorDraftStart = state.corridorHoverCell = state.afterResizeChoice = null;
    document.querySelector(".fe-stage > .studio-edit-drawer.is-open")?.closeEditor();
    el("buildingFloorEditorHost").style.display = building ? "block" : "none";
    el("cityInteriorWorkspace").style.display = building ? "none" : "";
  }

  function renderAll() {
    peopleMotion?.dispose();
    const hostId = state.mode === "building" ? "buildingFloorEditorHost" : "baseFloorEditorHost";
    const host = el(hostId);
    if (!host) return;
    if (!el("feRoot")) buildShell(host);
    else if (el("feRoot").parentNode !== host) host.appendChild(el("feRoot"));
    const pageTools = el("fePageTools");
    const pageIo = document.querySelector('[data-page-scope="residence_layout"]');
    if (state.mode !== "building" && pageIo && pageIo.parentNode !== pageTools) pageTools.appendChild(pageIo);
    pageTools.hidden = state.mode === "building";

    const { floors, floor, rooms, isBase, owner } = getFloorsAndRooms();
    const titleEl = el("feHeaderTitle");
    if (titleEl) titleEl.textContent = isBase ? "住所楼层平面图与房间编辑器" : `城市建筑内部楼层 · ${state.cityName} · ${owner?.name || "未命名建筑"}`;
    const closeBldBtn = el("feCloseBuildingBtn");
    if (!isBase) el("cityInteriorHeaderTitle").parentElement.prepend(closeBldBtn);
    if (closeBldBtn) closeBldBtn.style.display = isBase ? "none" : "inline-flex";
    const peopleControl = el("feShowPeople");
    if (peopleControl) {
      peopleControl.parentElement.hidden = false;
      peopleControl.checked = showStudioPeople;
    }

    const tabsEl = el("feFloorTabs");
    if (tabsEl) {
      tabsEl.innerHTML = "";
      floors.forEach((f, idx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "fe-floor-tab" + (idx === state.floorIdx ? " active" : "");
        const lvlBadge = (Number(f.level) < 0) ? `[B${Math.abs(Number(f.level))}] ` : "";
        b.textContent = `${lvlBadge}${f.name}`;
        b.onclick = () => {
          state.floorIdx = idx; state.inRoomInterior = false; state.relayoutPreview = null; state.importPreview = null;
          fitFloorViewBox();
          renderAll();
        };
        tabsEl.appendChild(b);
      });
    }
    floorPeople(floors, isBase);
    el("feViewportTools")?.classList.toggle("fe-interior-tools", state.inRoomInterior);
    const back = el("feRoomBack");
    if (back) back.hidden = !state.inRoomInterior;
    const motion = el("fePeopleMotion");
    motion.hidden = !state.inRoomInterior;
    const updateMotion = () => {
      motion.textContent = `小人走动：${motionEnabled ? "开" : "关"}`;
      motion.setAttribute("aria-pressed", String(motionEnabled));
    };
    updateMotion();
    motion.onclick = () => {
      motionEnabled = !motionEnabled;
      updateMotion();
      peopleMotion?.sync();
    };
    renderLayoutInspector(floor, rooms);

    const alertEl = el("feRuleAlerts");
    if (alertEl) {
      const warns = evaluatePhysicalRules(floors, floor, rooms);
      alertEl.style.display = warns.length ? "block" : "none";
      alertEl.innerHTML = "";
      warns.forEach(w => {
        const div = document.createElement("div");
        div.textContent = `• ${w}`;
        alertEl.appendChild(div);
      });
    }

    if (state.relayoutPreview && floor && state.relayoutPreview.floorId === floor.id && state.relayoutPreview.snapshotBefore) {
      if (calcFloorSnapshot(floor, rooms) !== state.relayoutPreview.snapshotBefore) {
        state.relayoutPreview = null;
      }
    }
    const prevBar = el("fePreviewBar");
    const showRelayoutPrev = Boolean(state.relayoutPreview && floor && state.relayoutPreview.floorId === floor.id);
    if (prevBar) {
      prevBar.style.display = showRelayoutPrev ? "flex" : "none";
      const prevInfo = el("fePreviewInfoText");
      if (prevInfo && showRelayoutPrev) {
        const mfp = state.relayoutPreview.multiFloorPlan;
        prevInfo.textContent = mfp
          ? `正在预览跨 ${mfp.virtualFloors.length} 层智能重排（楼梯自动对齐，${state.relayoutPreview.allowResize ? "已优化尺寸" : "保持原尺寸"}）`
          : "正在预览智能重排（已遵守动静隔离，锁定房间保持不动）";
      }
    }
    const resizeModal = el("feRelayoutResizeModal");
    if (resizeModal) {
      resizeModal.style.display = state.relayoutResizePrompt ? "flex" : "none";
    }
    const impBar = el("feImportPreviewBar");
    if (impBar) {
      const showImp = Boolean(state.importPreview && floor && state.importPreview.floorId === floor.id);
      impBar.style.display = showImp ? "flex" : "none";
      const impInfo = el("feImportPreviewInfo");
      if (impInfo && showImp) impInfo.textContent = state.importPreview.summaryText;
    }

    const selRoom = rooms.find(r => r.id === state.selectedRoomId) || null;
    renderRoomAttendance(selRoom, isBase);
    const selCor = (floor && Array.isArray(floor.corridors)) ? (floor.corridors.find(c => c.id === state.selectedCorridorId) || null) : null;
    const selPortal = state.selectedPortal && floor
      ? (state.selectedPortal.kind === "roomDoor" ? (selRoom?.door || (selRoom?.layout && computeDoorTowardCorridor(floor, selRoom.layout, [], selRoom)))
        : state.selectedPortal.kind === "entrance" ? entranceList(floor).find(s => s.id === state.selectedPortal.id) : (floor.stairs || []).find(s => s.id === state.selectedPortal.id))
      : null;
    const roomPanel = el("feRoomInspector");
    const corPanel = el("feCorridorInspector");
    const furnPanel = el("feFurnInspector");
    if (roomPanel) roomPanel.style.display = (!state.inRoomInterior && selRoom) ? "block" : "none";
    if (corPanel) corPanel.style.display = (!state.inRoomInterior && !selRoom && selCor) ? "block" : "none";
    if (furnPanel) furnPanel.style.display = (state.inRoomInterior && selRoom) ? "block" : "none";
    // Refresh per-room furniture presets when entering a room
    if (state.inRoomInterior && selRoom) {
      refreshFurnPresets(selRoom);
      // 初始化家具面板内的地板外观控件
      const rmApp = selRoom.appearance || {};
      const ftpEl = el("feFurnTilePattern");
      if (ftpEl) {
        ftpEl.innerHTML = "";
        Object.entries(TILE_PATTERNS).forEach(([key, pat]) => {
          const opt = document.createElement("option");
          opt.value = key;
          opt.textContent = pat.label || key;
          opt.selected = key === (rmApp.tilePattern || "solid");
          ftpEl.appendChild(opt);
        });
      }
      // 构建地板底色色块组
      buildFloorColorSwatches("feFurnFloorColorSwatches", FLOOR_BASE_COLORS, rmApp.color || "#fafafa", (hex) => {
        window.LivingWorldFloorEditor._updateRoomAppearance("color", hex);
      });
      const fcEl = el("feFurnFloorColor");
      if (fcEl) fcEl.value = rmApp.color || "#fafafa";
      // 构建砖缝色色块组
      buildFloorColorSwatches("feFurnTileLineSwatches", FLOOR_LINE_COLORS, rmApp.tileLine || "#c8b89a", (hex) => {
        window.LivingWorldFloorEditor._updateRoomAppearance("tileLine", hex);
      });
      const ftlEl = el("feFurnTileLine");
      if (ftlEl) ftlEl.value = rmApp.tileLine || "#c8b89a";
      refreshFurnTilePreview(selRoom);
      // 刷新当前选中家具的材质与颜色编辑器
      const selFurn = (selRoom.furniture || []).find(f => f.id === state.selectedFurnId) || null;
      const furnEditBox = el("feSelectedFurnBox");
      if (furnEditBox) {
        furnEditBox.style.display = selFurn ? "block" : "none";
        if (selFurn) {
          const fnLbl = el("feSelFurnTitle");
          if (fnLbl) fnLbl.textContent = `${selFurn.name || "家具"} (${selFurn.w || 1}×${selFurn.h || 1})`;
          const matSel = el("feSelFurnMaterial");
          if (matSel) matSel.value = selFurn.material || "wood";
          const colIn = el("feSelFurnColor");
          if (colIn) colIn.value = selFurn.color || (MATERIAL_LIBRARY[selFurn.material || "wood"]?.fill || "#d6b896");
          buildFloorColorSwatches("feSelFurnColorSwatches", FURNITURE_COLOR_SWATCHES, colIn?.value || "", (hex) => {
            window.LivingWorldFloorEditor._updateSelectedFurnProp("color", hex);
          });
        }
      }
    }
    const portalPanel = el("fePortalInspector");
    if (portalPanel) portalPanel.style.display = (!state.inRoomInterior && selPortal) ? "block" : "none";
    const stage = el("feSvg")?.parentElement;
    const panel = selPortal && !state.inRoomInterior ? portalPanel
      : selRoom ? (state.inRoomInterior ? furnPanel : roomPanel) : selCor ? corPanel : floor ? el("feLayoutInspector") : null;
    const selection = panel ? [state.mode, floor?.id, panel.id, selRoom?.id, selCor?.id, state.selectedPortal?.id, state.selectedFurnId].join("/") : "";
    if (stage && stage.dataset.editSelection !== selection) {
      stage.dataset.editSelection = selection;
      if (panel) window.showStudioDrawer(stage, [...new Set([panel, el("feLayoutInspector"), el("feQuickSave")])], "平面图编辑");
      else {
        const drawer = stage.querySelector(".studio-edit-drawer.is-open");
        if (drawer && !drawer.contains(el("feSvgPeople"))) drawer.closeEditor();
      }
    }
    if (selPortal) {
      const kind = el("fePortalKind"), w = el("fePortalW"), h = el("fePortalH"), o = el("fePortalOrientation");
      if (kind) {
        const isEntrance = state.selectedPortal.kind !== "stairs";
        kind.value = isEntrance ? "entrance" : (selPortal.kind === "elevator" ? "elevator" : "stairs");
        kind.disabled = isEntrance;
        kind.querySelector('option[value="entrance"]').disabled = !isEntrance;
      }
      if (w) w.value = String(selPortal.w || 1); if (h) h.value = String(selPortal.h || 1);
      const exterior = state.selectedPortal.kind === "entrance";
      el("fePortalName").value = selPortal.label || "";
      el("fePortalSpan").value = String(selPortal.span || 1);
      el("fePortalSpanRow").hidden = !exterior;
      el("fePortalDelete").hidden = state.selectedPortal.kind === "roomDoor";
      if (o) o.value = selPortal.orientation || (selPortal.side ? (["left", "right"].includes(selPortal.side) ? "vertical" : "horizontal") : ((selPortal.w || 1) >= (selPortal.h || 1) ? "horizontal" : "vertical"));
    }

    const drawBtn = el("feDrawCorridorBtn");
    if (drawBtn) {
      drawBtn.textContent = state.drawCorridorMode ? "退出画走廊" : "绘制走廊";
      drawBtn.className = state.drawCorridorMode ? "warn-btn" : "";
    }
    const smartBtn = el("feSmartRelayoutBtn");
    if (smartBtn) {
      smartBtn.textContent = state.inRoomInterior ? "整理室内家具" : "智能重排";
    }

    if (selRoom && !state.inRoomInterior) {
      const suggested = ROOM_FURNITURE_PRESETS.filter(group => group.match.some(word => String(selRoom.name || "").includes(word)))
        .flatMap(group => group.items.map(item => item.name));
      const suggestions = el("feRoomSuggestions");
      if (suggestions) suggestions.textContent = suggested.length ? `推荐家具 · ${[...new Set(suggested)].slice(0, 6).join("、")}` : "推荐家具 · 沙发、茶几、绿植、立灯";
      el("feRmName").value = selRoom.name || "";
      const fields = el("feRmSemantics");
      if (fields && (fields.dataset.roomId !== selRoom.id || !fields.contains(document.activeElement))) {
        fields.dataset.roomId = selRoom.id;
        window.LivingWorldRooms.mountFields(fields, selRoom, window.pack?.world_config?.roster || [], values => {
          if (values.room_owner_mode === "roster" && !values.room_owner_name) return;
          Object.assign(selRoom, values);
          markDirty();
        });
      }
      el("feRmNoise").value = inferNoiseLevel(selRoom);
      el("feRmImg").value = selRoom.image_ref || "";
      el("feRmLocked").checked = Boolean(selRoom.locked);
      renderShapePainter(selRoom);
      // Update room header label: floor name + room name
      const lbl = el("feRmCurrentLabel");
      if (lbl) {
        const floorName = floor && typeof floor.name === "string" ? floor.name : (floor && floor.level !== undefined ? `${floor.level}F` : "-");
        lbl.textContent = `${floorName} · ${selRoom.name || "未命名"}`;
      }
      
      // 初始化房间外观控件（地板色控件已移至家具面板，此处只初始化样式选择器）
      const rmAppearance = selRoom.appearance || {};
      const tilePatternEl = el("feRmTilePattern");
      if (tilePatternEl) {
        tilePatternEl.innerHTML = "";
        Object.entries(TILE_PATTERNS).forEach(([key, pat]) => {
          const opt = document.createElement("option");
          opt.value = key;
          opt.textContent = pat.label || key;
          opt.selected = key === (rmAppearance.tilePattern || "solid");
          tilePatternEl.appendChild(opt);
        });
      }
      const tileBaseEl = el("feRmTileBase");
      if (tileBaseEl) tileBaseEl.value = rmAppearance.tileBase || (rmAppearance.color || "#fafafa");
      const tileLineEl = el("feRmTileLine");
      if (tileLineEl) tileLineEl.value = rmAppearance.tileLine || "rgba(0,0,0,0.08)";
    }

    if (selCor && !state.inRoomInterior) {
      const lblIn = el("feCorLabel");
      if (lblIn) lblIn.value = selCor.label || "走廊";
      const infoEl = el("feCorMetaHint");
      if (infoEl) infoEl.textContent = `尺寸：${selCor.w} × ${selCor.h} 格 · 按住画布中的走廊可直接拖动位置`;
      const warnEl = el("feCorDisconnectHint");
      if (warnEl) {
        const comps = countCorridorComponents(floor);
        warnEl.style.display = comps > 1 ? "block" : "none";
        warnEl.textContent = comps > 1 ? `提示：当前楼层走廊分成 ${comps} 段未连通，可拖近相接或绘制连廊无缝拼合。` : "";
      }
    }

    const unplacedEl = el("feUnplacedBox");
    if (unplacedEl) {
      unplacedEl.innerHTML = "";
      rooms.filter(r => !r.layout).forEach(r => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.textContent = `+ ${r.name}`;
        chip.onclick = () => {
          const ctx = getFloorsAndRooms(true);
          const targetRm = ctx.rooms.find(x => x.id === r.id || x.name === r.name);
          if (!ctx.floor || !targetRm) return;
          const slot = findFreeSlot(ctx.floor, ctx.rooms, targetRm, targetRm.id, [], true);
          if (!slot) return toast("当前楼层空间不足或会与对立噪音区共墙。", "err");
          targetRm.layout = slot;
          const door = computeDoorTowardCorridor(ctx.floor, slot, [], targetRm);
          if (door) targetRm.door = door; else delete targetRm.door;
          state.selectedRoomId = targetRm.id;
          markDirty();
          renderAll();
        };
        unplacedEl.appendChild(chip);
      });
    }

    bindSvgEvents();
    renderSvg();
  }

  function buildShell(host) {
    host.innerHTML = `
      <div id="feRoot" class="card fe-shell">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <strong id="feHeaderTitle">住所楼层平面图与房间编辑器</strong>
          <div class="toolbar">
            <button type="button" onclick="window.LivingWorldFloorEditor._addFloor(false)">+ 地上层</button>
            <button type="button" onclick="window.LivingWorldFloorEditor._addFloor(true)">+ 地下层</button>
            <button type="button" id="feLayoutLockBtn" class="warn-btn" aria-pressed="true" onclick="window.LivingWorldFloorEditor._toggleLayoutLock()">🔒 锁定布局</button>
            <button type="button" id="feDrawCorridorBtn" onclick="window.LivingWorldFloorEditor._toggleCorridor()">绘制走廊</button>
            <button type="button" onclick="window.LivingWorldFloorEditor._setEntrance()">添加出入口</button>
            <button type="button" onclick="window.LivingWorldFloorEditor._toggleStair()">添加楼梯</button>
            <button type="button" onclick="window.LivingWorldFloorEditor._toggleStair('elevator')">添加电梯</button>
            <button type="button" onclick="window.LivingWorldFloorEditor.autoPlace()">自动补摆</button>
            <button type="button" id="feSmartRelayoutBtn" class="warn-btn" onclick="window.LivingWorldFloorEditor.previewRelayout()">智能重排</button>
            <label class="studio-people-toggle"><input type="checkbox" id="feShowPeople" data-studio-people checked onchange="setStudioPeople(this.checked)" /> 显示 NPC</label>
            <button type="button" id="feCloseBuildingBtn" class="primary" style="display:none;" onclick="window.LivingWorldFloorEditor._closeBuildingEditor()">← 返回城市街区</button>
            <button type="button" id="feRoomBack" class="fe-room-back" hidden onclick="window.LivingWorldFloorEditor._exitRoom()">← 返回楼层</button>
            <button type="button" id="fePeopleMotion" hidden>小人走动</button>
            <details class="studio-more">
              <summary>⚙ 更多工具 ▾</summary>
              <div class="studio-more-panel">
                <button type="button" id="feRandomOutlineBtn" onclick="window.LivingWorldFloorEditor._switchOutlineTemplate()" title="按当前载体随机切换异形轮廓与模板">重随异形轮廓</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._triggerLocalImport()">局部导入本层</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._exportFloor()">导出本层</button>
                <div id="fePageTools"></div>
              </div>
            </details>
            <input type="file" id="feLocalImportFile" accept=".json" style="display:none" />
          </div>
        </div>
        <div id="feFloorTabs" class="fe-floor-tabs"></div>
        <dialog id="feFurnitureReplaceDialog" aria-label="替换家具">
          <form method="dialog">
            <p></p>
            <div class="toolbar"><button value="cancel">取消</button><button class="primary" value="apply">应用</button></div>
          </form>
        </dialog>
        <div id="feViewportTools" class="toolbar fe-viewport-tools">
          <button type="button" aria-label="放大" onclick="window.LivingWorldFloorEditor.zoom(1.25)">+</button>
          <button type="button" aria-label="缩小" onclick="window.LivingWorldFloorEditor.zoom(0.8)">−</button>
          <button type="button" onclick="window.LivingWorldFloorEditor.fit()">适应全图</button>
          <output id="feZoomRatio" class="tag" aria-label="缩放比例">100%</output>
          <button type="button" id="feLocateLead" onclick="window.LivingWorldFloorEditor.locate()">定位角色</button>
        </div>
        <div id="feRuleAlerts" class="amber" style="display:none; font-size:12px;"></div>
        <div id="feRelayoutResizeModal" class="map-preview-banner" style="display:none; border-color:var(--primary); background:var(--primary-soft);">
          <span>是否同时优化调整旧房间尺寸以适配新格局？优化方案需要预览并确认后才应用。</span>
          <div class="toolbar">
            <button type="button" class="primary" onclick="window.LivingWorldFloorEditor.previewRelayout(true)">允许优化尺寸</button>
            <button type="button" onclick="window.LivingWorldFloorEditor.previewRelayout(false)">保持原尺寸</button>
            <button type="button" onclick="window.LivingWorldFloorEditor._cancelResizePrompt()">取消</button>
          </div>
        </div>
        <div id="fePreviewBar" class="map-preview-banner" style="display:none;">
          <span id="fePreviewInfoText">正在预览智能重排（已遵守动静隔离，锁定房间保持不动）</span>
          <div class="toolbar">
            <button type="button" class="success" onclick="window.LivingWorldFloorEditor.applyRelayout()">应用重排到草稿</button>
            <button type="button" onclick="window.LivingWorldFloorEditor.cancelRelayout()">取消预览</button>
          </div>
        </div>
        <div id="feImportPreviewBar" class="map-preview-banner" style="display:none;">
          <span id="feImportPreviewInfo">局部导入本层预览</span>
          <div class="toolbar">
            <button type="button" class="success" onclick="window.LivingWorldFloorEditor.applyImportPreview()">确认合并到本层草稿</button>
            <button type="button" onclick="window.LivingWorldFloorEditor.cancelImportPreview()">取消导入</button>
          </div>
        </div>
        <div class="fe-workspace">
          <div>
            <div class="fe-stage"><svg id="feSvg" class="fe-svg" style="touch-action:none;"></svg></div>
            <div class="hint" style="margin-top:6px;">
              锁定时拖动画布平移；解锁后拖动名称只移动文字。双击房间进入室内，室内可直接拖动家具名称。
            </div>
            <div id="feUnplacedBox" class="unplaced-chips" style="margin-top:6px;"></div>
          </div>
          <div class="fe-sidebar">
            <div id="feQuickSave" class="card">
              <button type="button" class="success" onclick="savePackToServer(false)">保存世界包</button>
            </div>
            <section id="feSvgPeople" class="card studio-people-panel" hidden aria-live="polite"></section>
            <section id="feLayoutInspector" class="card" hidden>
              <h3 id="feLayoutHeading">平面图编辑</h3>
              <label for="feFloorMaterial">地板材质</label>
              <select id="feFloorMaterial" onchange="window.LivingWorldFloorEditor._setFloorMaterial(this.value)"></select>
              <div id="feLayoutSize">
                <div class="row">
                  <div><label for="feLayoutWidth">宽度（格）</label><input id="feLayoutWidth" type="number" step="1" /></div>
                  <div><label for="feLayoutHeight">高度（格）</label><input id="feLayoutHeight" type="number" step="1" /></div>
                </div>
                <button type="button" onclick="window.LivingWorldFloorEditor._applyLayoutSize()">应用尺寸</button>
              </div>
              <div id="feLabelInspector" class="fe-label-inspector" hidden>
                <label for="feLabelScale">所选对象字号</label>
                <div class="fe-label-scale-row">
                  <input id="feLabelScale" type="range" min="60" max="240" step="1" value="100" />
                  <output id="feLabelScaleValue" for="feLabelScale">100%</output>
                </div>
                <div class="toolbar">
                  <button type="button" id="feLabelScaleReset">恢复默认</button>
                  <button type="button" id="feLabelPositionReset">重置文字位置</button>
                </div>
              </div>
            </section>
            <div id="feCorridorInspector" class="card" style="display:none; margin-bottom:0;">
              <h3><span>选中走廊属性</span></h3>
              <label>走廊名称</label>
              <input id="feCorLabel" placeholder="例如：主通廊" onchange="window.LivingWorldFloorEditor._updateCorridorLabel(this.value)" />
              <div id="feCorMetaHint" class="hint" style="margin-top:6px;"></div>
              <div id="feCorDisconnectHint" class="amber" style="display:none; margin-top:6px; font-size:12px;"></div>
              <div style="margin-top:10px; display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="danger" onclick="window.LivingWorldFloorEditor._delCorridor()">删除此走廊</button>
              </div>
            </div>
            <div id="fePortalInspector" class="card" style="display:none; margin-bottom:0;">
              <h3><span>门 / 楼梯属性</span></h3>
              <label>名称</label><input id="fePortalName" type="text" />
              <div id="fePortalSpanRow"><label>出入口宽度（格）</label><input id="fePortalSpan" type="number" min="1" max="8" /></div>
              <button id="fePortalDelete" type="button" onclick="window.LivingWorldFloorEditor._deletePortal()">删除选中门梯</button>
              <div class="row"><div><label>宽度（格）</label><input id="fePortalW" type="number" min="1" max="4" /></div><div><label>高度（格）</label><input id="fePortalH" type="number" min="1" max="4" /></div></div>
              <div style="display:flex; gap:4px; flex-wrap:wrap; margin:6px 0;">
                <button type="button" style="font-size:11px; padding:3px 6px;" onclick="window.LivingWorldFloorEditor._quickPortalSize(1,1)">1×1</button>
                <button type="button" style="font-size:11px; padding:3px 6px;" onclick="window.LivingWorldFloorEditor._quickPortalSize(2,1)">2×1</button>
                <button type="button" style="font-size:11px; padding:3px 6px;" onclick="window.LivingWorldFloorEditor._quickPortalSize(1,2)">1×2</button>
                <button type="button" style="font-size:11px; padding:3px 6px;" onclick="window.LivingWorldFloorEditor._quickPortalSize(3,1)">3×1</button>
                <button type="button" style="font-size:11px; padding:3px 6px;" onclick="window.LivingWorldFloorEditor._quickPortalSize(2,2)">2×2</button>
              </div>
              <label>类型</label><select id="fePortalKind"><option value="entrance">入户门</option><option value="stairs">楼梯</option><option value="elevator">电梯</option></select>
              <label>方向</label><select id="fePortalOrientation"><option value="horizontal">横向</option><option value="vertical">纵向</option></select>
              <button type="button" class="primary" style="margin-top:6px;" onclick="window.LivingWorldFloorEditor._applyPortalProps()">应用门梯尺寸</button>
              <div class="hint" style="margin-top:6px;">可直接拖动画布中的门或楼梯；拖动楼梯时自动显示上下层对齐辅助线。</div>
            </div>
            <div id="feRoomInspector" class="card" style="display:none; margin-bottom:0;">
              <h3><span>选中房间 <small id="feRmCurrentLabel" style="font-weight:400; color:var(--muted); font-size:12px;"></small></span><button type="button" class="primary" onclick="window.LivingWorldFloorEditor._enterRoom()">进入摆家具</button></h3>
              <section id="feRoomAttendance" class="studio-room-attendance" hidden>
                <strong>当前房内人员</strong>
                <div id="feRoomAttendanceList" class="hint"></div>
              </section>
              <label>房间名称</label>
              <div id="feRoomSuggestions" class="hint" style="margin:5px 0;"></div>
              <button type="button" onclick="window.LivingWorldFloorEditor._designRoomOneClick()">✨ 一键设计本房</button>
              <input id="feRmName" onchange="window.LivingWorldFloorEditor._updateRoomProp('name', this.value)" />
              <div id="feRmSemantics"></div>
              <label>噪音分区属性</label>
              <select id="feRmNoise" onchange="window.LivingWorldFloorEditor._updateRoomProp('noise_level', this.value)">
                <option value="quiet">安静休息区</option>
                <option value="normal">常规生活区</option>
                <option value="noisy">高噪动力工坊区</option>
              </select>
              <label>编辑占地形状</label>
              <div id="feShapePainterBox"></div>
              <label>房间贴图引用</label>
              <input id="feRmImg" placeholder="可选相对文件名" onchange="window.LivingWorldFloorEditor._updateRoomProp('image_ref', this.value)" />
              <div class="checks"><label><input type="checkbox" id="feRmLocked" onchange="window.LivingWorldFloorEditor._updateRoomProp('locked', this.checked)" /> 锁定位置</label></div>
              <div style="margin-top:8px; display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" onclick="window.LivingWorldFloorEditor._unplaceRoom()">移回待摆放</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._resetRectShape()">恢复矩形</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._rotateRoom()">旋转 90°</button>
              </div>
            </div>
            <div id="feFurnInspector" class="card" style="display:none; margin-bottom:0;">
              <h3><span>家具 <small id="feFurnRoomLabel" style="font-weight:400; color:var(--muted); font-size:12px;"></small></span></h3>
              <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:8px;">
                <button type="button" class="primary" style="flex:1; font-weight:700;" onclick="window.LivingWorldFloorEditor._designRoomOneClick(false)">✨ 一键设计本房</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._designRoomOneClick(true)" title="换一套家具摆法与时代风格">🎲 换一套摆法</button>
              </div>
              <div class="hint" style="margin-bottom:6px;">按住家具可拖动摆放，自动防重叠并避开蓝色房门区；点击家具可切换材质与颜色。</div>
              <div id="feSelectedFurnBox" style="display:none; background:var(--primary-soft); border:1px solid var(--primary); border-radius:6px; padding:6px 8px; margin-bottom:8px;">
                <div style="font-size:11.5px; font-weight:700; color:var(--primary); margin-bottom:5px;" id="feSelFurnTitle">当前选中家具</div>
                <div style="display:flex; gap:4px; align-items:center; margin-bottom:5px;">
                  <span style="font-size:11px; color:var(--muted); min-width:34px;">材质</span>
                  <select id="feSelFurnMaterial" style="flex:1; font-size:11.5px;" onchange="window.LivingWorldFloorEditor._updateSelectedFurnProp('material', this.value)">
                    <option value="enamel">白漆</option>
                    <option value="wood">原木</option><option value="walnut">胡桃木</option><option value="fabric">布艺</option>
                    <option value="leather">皮革</option><option value="metal">金属</option><option value="stone">石材</option>
                    <option value="glass">玻璃</option><option value="bamboo">竹编</option><option value="ceramic">陶瓷</option><option value="organic">植栽</option>
                  </select>
                </div>
                <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center;">
                  <span style="font-size:11px; color:var(--muted); min-width:34px;">颜色</span>
                  <div id="feSelFurnColorSwatches" style="display:flex; gap:3px; flex-wrap:wrap;"></div>
                  <input id="feSelFurnColor" type="color" style="width:22px; height:22px; padding:0; border:1px solid var(--border); border-radius:3px; cursor:pointer;" onchange="window.LivingWorldFloorEditor._updateSelectedFurnProp('color', this.value)" />
                </div>
              </div>
              <div id="feFurnFloorAppearance" style="background:var(--card-soft); border:1px solid var(--border); border-radius:6px; padding:6px 8px; margin-bottom:8px;">
                <div style="font-size:11.5px; font-weight:700; color:var(--text); margin-bottom:5px;">本房间地板</div>
                <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center; margin-bottom:5px;">
                  <span style="font-size:11px; color:var(--muted); min-width:40px;">底色</span>
                  <div id="feFurnFloorColorSwatches" style="display:flex; gap:3px; flex-wrap:wrap;"></div>
                  <input id="feFurnFloorColor" type="color" style="width:22px; height:22px; padding:0; border:1px solid var(--border); border-radius:3px; cursor:pointer; flex-shrink:0;" title="自定义颜色" onchange="window.LivingWorldFloorEditor._updateRoomAppearance('color', this.value); window.LivingWorldFloorEditor._syncFloorSwatchSel('feFurnFloorColorSwatches', this.value)" />
                </div>
                <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center; margin-bottom:5px;">
                  <span style="font-size:11px; color:var(--muted); min-width:40px;">样式</span>
                  <select id="feFurnTilePattern" style="flex:1; min-width:90px; font-size:11.5px;" onchange="window.LivingWorldFloorEditor._updateRoomAppearance('tilePattern', this.value)"></select>
                </div>
                <div style="display:flex; gap:4px; flex-wrap:wrap; align-items:center; margin-bottom:5px;">
                  <span style="font-size:11px; color:var(--muted); min-width:40px;">砖缝</span>
                  <div id="feFurnTileLineSwatches" style="display:flex; gap:3px; flex-wrap:wrap;"></div>
                  <input id="feFurnTileLine" type="color" style="width:22px; height:22px; padding:0; border:1px solid var(--border); border-radius:3px; cursor:pointer; flex-shrink:0;" title="自定义砖缝色" onchange="window.LivingWorldFloorEditor._updateRoomAppearance('tileLine', this.value); window.LivingWorldFloorEditor._syncFloorSwatchSel('feFurnTileLineSwatches', this.value)" />
                </div>
                <canvas id="feFurnTilePreview" width="180" height="36" style="margin-top:2px; border-radius:4px; border:1px solid var(--border); display:block; width:100%; height:36px;"></canvas>
              </div>
              <div id="feFurnPresetSection" style="display:none;">
                <div style="font-size:11.5px; font-weight:700; color:var(--primary); text-transform:uppercase; letter-spacing:.04em; margin-bottom:6px;">本房间推荐</div>
                <div class="unplaced-chips fe-furn-presets" id="feFurnPresets"></div>
              </div>
              <div style="font-size:11.5px; font-weight:700; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; margin:10px 0 6px;">家具目录</div>
              <div style="margin-bottom:6px;"><input id="feFurnSearch" placeholder="搜索家具…" style="width:100%; padding:5px 8px; font-size:12px;" oninput="window.LivingWorldFloorEditor._filterFurniture(this.value)" /></div>
              <div style="margin-bottom:6px;"><select id="feFurnCategoryPicker" style="width:100%; font-size:12px;" onchange="window.LivingWorldFloorEditor._switchFurnCategory(this.value)"></select></div>
              <div id="feFurnCatalogList" class="fe-furn-catalog-list"></div>
              <div style="font-size:11.5px; font-weight:700; color:var(--muted); text-transform:uppercase; letter-spacing:.04em; margin:10px 0 4px;">自定义家具</div>
              <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:flex-end;">
                <div><label style="font-size:11px;">名称</label><input id="feCustomFurnName" style="width:88px;" placeholder="名称" /></div>
                <div><label style="font-size:11px;">宽</label><input id="feCustomFurnW" type="number" min="1" max="8" value="2" style="width:46px;" /></div>
                <div><label style="font-size:11px;">高</label><input id="feCustomFurnH" type="number" min="1" max="8" value="1" style="width:46px;" /></div>
                <button type="button" onclick="window.LivingWorldFloorEditor._addCustomFurn()" style="align-self:flex-end;">+ 添加</button>
              </div>
              <div style="margin-top:10px; display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="primary" onclick="window.LivingWorldFloorEditor._autoArrangeFurn()">智能贴墙整理</button>
                <button type="button" onclick="window.LivingWorldFloorEditor._rotateFurn()">旋转90°</button>
                <button type="button" class="danger" onclick="window.LivingWorldFloorEditor._delFurn()">删除家具</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    mountLabelControls();
    const categories = [
      { id: "all", label: "全部家具" },
      { id: "basic", label: "基础家具" },
      ...Object.keys(ERA_FURNITURE).map(era => ({ id: era, label: era })),
      ...ROOM_FURNITURE_PRESETS.map((p, i) => ({ id: `preset_${i}`, label: p.match[0] }))
    ];
    state.furnCatalog = FURNITURE_CATALOG;
    state.furnPresetGroups = ROOM_FURNITURE_PRESETS;
    state.furnSearchTerm = "";
    state.furnSelectedCategory = "all";

    const picker = el("feFurnCategoryPicker");
    if (picker) {
      picker.innerHTML = "";
      categories.forEach(cat => {
        const opt = document.createElement("option");
        opt.value = cat.id;
        opt.textContent = cat.label;
        picker.appendChild(opt);
      });
    }
    refreshFurnitureCatalogList();
    const impInput = el("feLocalImportFile");
    if (impInput) impInput.addEventListener("change", onLocalFloorImportFile);
    fitFloorViewBox();
  }

  // 地板底色预设色板（按材质归组）
  const FLOOR_BASE_COLORS = [
    { hex: "#f5e6c8", tip: "浅杏木" },
    { hex: "#e8d5b0", tip: "暖米色" },
    { hex: "#d4a96a", tip: "中棕木" },
    { hex: "#8b5e3c", tip: "深胡桃" },
    { hex: "#c8bfb0", tip: "青砖灰" },
    { hex: "#e8e8e8", tip: "水泥白" },
    { hex: "#d1cfc7", tip: "浅石板" },
    { hex: "#a0998c", tip: "深石板" },
    { hex: "#f0ece4", tip: "米白瓷" },
    { hex: "#b8d4c8", tip: "青瓷绿" },
  ];
  // 砖缝/纹理线色预设
  const FLOOR_LINE_COLORS = [
    { hex: "#c8b89a", tip: "浅沙色缝" },
    { hex: "#8c7355", tip: "深棕缝" },
    { hex: "#b0a898", tip: "灰缝" },
    { hex: "#666055", tip: "深灰缝" },
    { hex: "#f0ece4", tip: "白缝" },
    { hex: "#3a3530", tip: "近黑缝" },
  ];

  function buildFloorColorSwatches(containerId, colors, currentVal, onPickFn) {
    const box = el(containerId);
    if (!box) return;
    box.innerHTML = "";
    colors.forEach(({ hex, tip }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.title = tip;
      btn.style.cssText = `width:18px; height:18px; padding:0; border-radius:3px; border:2px solid ${currentVal && currentVal.toLowerCase() === hex.toLowerCase() ? "var(--primary)" : "transparent"}; background:${hex}; cursor:pointer; flex-shrink:0;`;
      btn.onclick = () => {
        onPickFn(hex);
        buildFloorColorSwatches(containerId, colors, hex, onPickFn);
        const inp = el(containerId === "feFurnFloorColorSwatches" ? "feFurnFloorColor" : "feFurnTileLine");
        if (inp) inp.value = hex;
      };
      box.appendChild(btn);
    });
  }

  // 渲染家具面板内地砖样式 canvas 预览条
  function refreshFurnTilePreview(room) {
    const canvas = el("feFurnTilePreview");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const app = (room && room.appearance) || {};
    const pattern = app.tilePattern || "solid";
    const base = app.color || "#fafafa"; // 砖背景用地板色
    const line = app.tileLine || "#c8b89a"; // 砖缝用预设的浅沙色
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (pattern === "solid" || !TILE_PATTERNS[pattern] || !TILE_PATTERNS[pattern].render) {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
    } else {
      TILE_PATTERNS[pattern].render(ctx, w, h, base, line);
    }
  }

  function refreshFurnitureCatalogList() {
    const listEl = el("feFurnCatalogList");
    if (!listEl) return;
    listEl.innerHTML = "";
    const cat = state.furnSelectedCategory || "all";
    const term = (state.furnSearchTerm || "").trim().toLowerCase();
    let items = [];
    if (cat === "all") {
      items = state.furnCatalog;
    } else if (cat === "basic") {
      items = state.furnCatalog.filter(item => !item.era);
    } else if (cat.startsWith("preset_")) {
      const idx = parseInt(cat.slice(7));
      items = state.furnPresetGroups[idx] ? state.furnPresetGroups[idx].items : [];
    } else {
      items = state.furnCatalog.filter(item => item.era === cat);
    }
    if (term) {
      items = items.filter(item => item.name.toLowerCase().includes(term));
    }
    items.forEach(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.style.cssText = "padding:4px 8px; font-size:11.5px; white-space:nowrap;";
      button.textContent = `+ ${item.name}`;
      if (item.color) {
        const swatch = document.createElement("span");
        swatch.className = "lw-theme-swatch";
        swatch.style.backgroundColor = item.color;
        swatch.setAttribute("aria-hidden", "true");
        button.prepend(swatch);
      }
      button.onclick = () => addFurniture(item);
      listEl.appendChild(button);
    });
  }

  function appendFurnitureGroup(container, label, items) {
    const group = document.createElement("details");
    group.className = "fe-furniture-group";
    const summary = document.createElement("summary");
    summary.textContent = label;
    const buttons = document.createElement("div");
    buttons.className = "unplaced-chips";
    for (const item of items) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `+ ${item.name}`;
      if (item.color) {
        const swatch = document.createElement("span");
        swatch.className = "lw-theme-swatch";
        swatch.style.backgroundColor = item.color;
        swatch.setAttribute("aria-hidden", "true");
        button.prepend(swatch);
      }
      button.onclick = () => addFurniture(item);
      buttons.appendChild(button);
    }
    group.append(summary, buttons);
    container.appendChild(group);
  }

  // Populate the room-specific furniture presets panel based on the current room name
  function refreshFurnPresets(room) {
    const section = el("feFurnPresetSection");
    const preEl = el("feFurnPresets");
    const lbl = el("feFurnRoomLabel");
    if (lbl) lbl.textContent = room ? room.name || "" : "";
    if (!section || !preEl) return;
    preEl.innerHTML = "";
    if (!room) { section.style.display = "none"; return; }
    const worldStyle = String(window.pack?.pack_meta?.world_style || "modern").toLowerCase();
    const eraHintMap = { ancient: "古典与传统", xianxia: "古典与传统", fantasy: "奇幻与架空", steam: "近代与蒸汽", scifi: "科幻与星际", modern: "现代与当代" };
    const preferredEra = eraHintMap[worldStyle] || "现代与当代";
    const name = String(room.name || "");
    const matched = ROOM_FURNITURE_PRESETS.filter(p => p.match.some(kw => name.includes(kw)));
    const eraExtras = (ERA_FURNITURE[preferredEra] || []).slice(0, 4).map(([kind, n, w, h, color]) => ({
      kind, name: n, w, h, color,
      material: preferredEra === "科幻与星际" ? "metal" : (preferredEra === "古典与传统" ? "walnut" : "wood")
    }));
    const combined = [];
    matched.forEach(group => group.items.forEach(item => combined.push({ ...item, isRec: true })));
    eraExtras.forEach(item => {
      if (!combined.some(x => x.kind === item.kind)) combined.push({ ...item, isRec: true });
    });
    if (!combined.length) { section.style.display = "none"; return; }
    section.style.display = "block";
    combined.forEach(item => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.borderColor = "var(--primary)";
      b.textContent = `+ ${item.name}`;
      b.onclick = () => addFurniture(item);
      preEl.appendChild(b);
    });
  }

  function addFurniture(tpl) {
    const { floor, rooms } = getFloorsAndRooms(true);
    const rm = rooms.find(r => r.id === state.selectedRoomId);
    if (!rm) return;
    if (!Array.isArray(rm.furniture)) rm.furniture = [];
    const metrics = getRoomInteriorMetrics(floor, rm);
    const cand = {
      id: `furn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: tpl.name, kind: tpl.kind, x: 0, y: 0, w: tpl.w, h: tpl.h, rot: 0,
      ...(tpl.material ? { material: tpl.material } : {}),
      ...(tpl.color ? { color: tpl.color } : {})
    };
    let placed = false;
    for (const rot of [0, 90]) {
      const { ew, eh } = getFurnEffSize(cand, rot);
      for (let y = 0; y <= metrics.rr - eh && !placed; y++) {
        for (let x = 0; x <= metrics.rc - ew && !placed; x++) {
          if (canPlaceFurniture(metrics, rm.furniture, cand, x, y, rot, null).ok) {
            cand.x = x; cand.y = y; cand.rot = rot;
            placed = true;
          }
        }
      }
      if (placed) break;
    }
    if (!placed) return toast("房间空闲区域不足（需避开房门与已有家具），放不下该家具。", "err");
    rm.furniture.push(cand);
    state.selectedFurnId = cand.id;
    markDirty();
    renderAll();
  }

  async function designSingleRoomOneClick(altPattern = false) {
    const { floor, rooms } = getFloorsAndRooms(true);
    const rm = rooms.find(r => r.id === state.selectedRoomId);
    if (!rm) return toast("请先进入一间房。", "info");
    if (!rm.layout) return toast("请先把房间摆上蓝图。", "info");
    if (altPattern) state.designPatternIdx = (state.designPatternIdx + 1) % 3;
    const worldStyle = String(window.pack?.pack_meta?.world_style || "modern").toLowerCase();
    const eraMatMap = { ancient: "walnut", xianxia: "walnut", fantasy: "wood", steam: "leather", scifi: "metal", modern: "wood" };
    const defaultMat = eraMatMap[worldStyle] || "wood";
    const name = String(rm.name || "");
    const matched = ROOM_FURNITURE_PRESETS.filter(p => p.match.some(kw => name.includes(kw)));
    let items = matched.length
      ? matched.flatMap(g => g.items).slice(0, 6)
      : [{ kind: "sofa", name: "沙发", w: 3, h: 2 }, { kind: "coffee-table", name: "茶几", w: 2, h: 1 }, { kind: "plant", name: "绿植", w: 1, h: 1 }, { kind: "lamp", name: "立灯", w: 1, h: 1 }];
    if (window.LivingWorldRooms.roomFunction(rm) === "entryway") {
      items = [{ kind: "cabinet", name: "收纳柜", w: 2, h: 1 }, { kind: "chair", name: "换鞋凳", w: 1, h: 1 }];
    }
    if (state.designPatternIdx === 1) items = [...items].reverse();
    else if (state.designPatternIdx === 2 && items.length > 2) items = [items[1], items[0], ...items.slice(2), { kind: "rug", name: "地毯", w: 2, h: 2 }];
    if (!items.some(i => i.kind === "lamp")) items.push({ kind: "lamp", name: "立灯", w: 1, h: 1 });
    if (!items.some(i => i.kind === "plant")) items.push({ kind: "plant", name: "绿植", w: 1, h: 1 });

    const metrics = getRoomInteriorMetrics(floor, rm);
    const nextFurns = [];
    const reachable = furniture => {
      const free = new Set();
      for (let y = 0; y < metrics.rr; y++) for (let x = 0; x < metrics.rc; x++) {
        if (metrics.isValidCell(x, y)) free.add(`${x},${y}`);
      }
      for (const item of furniture) {
        const { ew, eh } = getFurnEffSize(item);
        for (let y = item.y; y < item.y + eh; y++) for (let x = item.x; x < item.x + ew; x++) free.delete(`${x},${y}`);
      }
      const start = `${metrics.doorInfo.x},${metrics.doorInfo.y}`;
      if (!free.delete(start)) return 0;
      const queue = [start];
      for (let i = 0; i < queue.length; i++) {
        const [x, y] = queue[i].split(",").map(Number);
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const cell = `${x + dx},${y + dy}`;
          if (free.delete(cell)) queue.push(cell);
        }
      }
      return queue.length;
    };
    const wallKinds = new Set(["bed", "sofa", "cabinet", "desk", "wardrobe", "bookshelf", "kitchen-counter", "workbench"]);
    items.forEach((tpl, idx) => {
      const f = {
        id: `furn_auto_${Date.now().toString(36)}_${idx}`,
        name: tpl.name, kind: tpl.kind, x: 0, y: 0,
        w: Math.min(tpl.w || 1, metrics.rc), h: Math.min(tpl.h || 1, metrics.rr), rot: 0,
        material: tpl.material || (tpl.kind === "plant" ? "organic" : (tpl.kind === "lamp" ? "metal" : defaultMat))
      };
      const isWallPref = wallKinds.has(f.kind);
      const candidates = [];
      [0, 90, 180, 270].forEach(rot => {
        const { ew, eh } = getFurnEffSize(f, rot);
        for (let y = 0; y <= metrics.rr - eh; y += 1) {
          for (let x = 0; x <= metrics.rc - ew; x += 1) {
            if (!canPlaceFurniture(metrics, nextFurns, f, x, y, rot, null).ok) continue;
            const touchTop = y === 0 || !metrics.isValidCell(x, y - 1);
            const touchBottom = y + eh === metrics.rr || !metrics.isValidCell(x, y + eh);
            const touchLeft = x === 0 || !metrics.isValidCell(x - 1, y);
            const touchRight = x + ew === metrics.rc || !metrics.isValidCell(x + ew, y);
            let score = (touchTop || touchBottom || touchLeft || touchRight) ? (isWallPref ? 30 : 8) : 14;
            if (f.kind === "plant" || f.kind === "lamp") score += ((touchTop || touchBottom ? 1 : 0) + (touchLeft || touchRight ? 1 : 0)) * 16;
            const doorDist = Math.hypot(x + ew / 2 - metrics.doorInfo.x, y + eh / 2 - metrics.doorInfo.y);
            score += Math.min(18, doorDist * 2.2);
            if (state.designPatternIdx === 1) score += (x + y) * 0.4;
            candidates.push({ x, y, rot, score });
          }
        }
      });
      candidates.sort((a, b) => b.score - a.score);
      const available = reachable(nextFurns);
      const chosen = candidates.find(item => reachable([...nextFurns, { ...f, ...item }]) >= Math.max(2, available - f.w * f.h));
      if (chosen) {
        f.x = chosen.x; f.y = chosen.y; f.rot = chosen.rot;
        nextFurns.push(f);
      }
    });
    if (!nextFurns.length || nextFurns.some(f => !canPlaceFurniture(metrics, nextFurns, f, f.x, f.y, f.rot, f.id).ok)) {
      return toast("净空不足，未生成新方案，已保留现有家具。", "info");
    }
    if (rm.furniture?.length) {
      const dialog = el("feFurnitureReplaceDialog");
      if (dialog.open) return;
      const previous = JSON.stringify(rm.furniture);
      dialog.querySelector("p").textContent = `将用 ${nextFurns.length} 件新家具替换「${rm.name}」的现有家具。`;
      dialog.returnValue = "";
      const closed = new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
      dialog.showModal();
      await closed;
      if (dialog.returnValue !== "apply" || !getFloorsAndRooms().rooms.includes(rm) || JSON.stringify(rm.furniture) !== previous) return;
    }
    rm.furniture = nextFurns;
    state.selectedFurnId = nextFurns[0] ? nextFurns[0].id : null;
    markDirty();
    renderAll();
    toast(`已为「${rm.name}」摆放 ${nextFurns.length} 件家具，并保留房门通行净空。`, "ok");
  }

  function calcFloorSnapshot(floor, rooms) {
    if (!floor) return "";
    return JSON.stringify({
      id: floor.id,
      level: clampInt(floor.level, 1, -10, 99),
      grid_cols: clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS),
      grid_rows: clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS),
      shape_cells: floor.shape_cells || null,
      entrance: floor.entrance || null,
      entrances: entranceList(floor),
      stairs: floor.stairs || [],
      floor_material: floor.floor_material,
      corridors: (floor.corridors || []).map(c => ({ id: c.id, label: c.label, x: c.x, y: c.y, w: c.w, h: c.h, floor_material: c.floor_material, ...labelFields(c) })),
      rooms: (rooms || []).map(r => ({
        id: r.id, name: r.name, locked: Boolean(r.locked),
        room_function: r.room_function, room_owner_mode: r.room_owner_mode, room_owner_name: r.room_owner_name,
        floor_material: r.floor_material,
        ...labelFields(r),
        w: r.w, h: r.h, layout: r.layout || null,
        shape_cells: r.shape_cells || null,
        furniture: r.furniture || []
      }))
    });
  }

  function buildFloorImportPlan(floor, rooms, parsed, filename) {
    if (!floor || !parsed || !Array.isArray(parsed.rooms)) {
      return { ok: false, errors: ["局部楼层文件必须包含 rooms 数组。"] };
    }
    const byId = new Map(rooms.map(r => [r.id, r]));
    const nameToId = new Map(rooms.filter(r => r && r.name).map(r => [String(r.name).trim(), r.id]));
    const seenIds = new Set();
    const errors = [];
    const skippedLocked = [];
    const normalizeMaterial = window.LivingWorldIndoorStyles.normalizeMaterial;
    const floorMaterial = Object.hasOwn(parsed, "floor_material") ? normalizeMaterial(parsed.floor_material) : undefined;
    const cols = clampInt(parsed.grid_cols ?? floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
    const rows = clampInt(parsed.grid_rows ?? floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
    const validOutline = getFloorValidCellSet({ ...floor, grid_cols: cols, grid_rows: rows });
    for (const item of [...entranceList(floor), floor.awning, ...(floor.stairs || [])].filter(Boolean)) {
      if (item.x + (item.w || 1) > cols || item.y + (item.h || 1) > rows) errors.push("新画幅无法容纳现有门梯或遮阳篷。");
    }
    const updates = [];

    const nextCorridors = JSON.parse(JSON.stringify(Array.isArray(floor.corridors) ? floor.corridors : []));
    let mergedCorCount = 0;
    if (Array.isArray(parsed.corridors)) {
      const corIdx = new Map(nextCorridors.filter(c => c && c.id).map((c, i) => [c.id, i]));
      parsed.corridors.forEach((nc, cIdx) => {
        if (!nc || typeof nc !== "object") return;
        const cx = Math.round(Number(nc.x)), cy = Math.round(Number(nc.y));
        const cw = Math.round(Number(nc.w)), ch = Math.round(Number(nc.h));
        if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cw) || !Number.isFinite(ch) || cw < 1 || ch < 1 || cx < 0 || cy < 0 || cx + cw > cols || cy + ch > rows) {
          errors.push(`走廊 #${cIdx + 1} (${nc.label || "走廊"}) 坐标越出楼层范围 (${cols}×${rows})`);
          return;
        }
        if (validOutline) {
          for (let yy = cy; yy < cy + ch; yy++) {
            for (let xx = cx; xx < cx + cw; xx++) {
              if (!validOutline.has(`${xx},${yy}`)) {
                errors.push(`走廊 #${cIdx + 1} (${nc.label || "走廊"}) 超出载体异形楼层外轮廓范围`);
                return;
              }
            }
          }
        }
        const cleanCor = { ...nc, ...labelFields(nc), x: cx, y: cy, w: cw, h: ch };
        if (Object.hasOwn(nc, "floor_material")) cleanCor.floor_material = normalizeMaterial(nc.floor_material);
        if (nc.id && corIdx.has(nc.id)) nextCorridors[corIdx.get(nc.id)] = { ...nextCorridors[corIdx.get(nc.id)], ...cleanCor };
        else {
          if (!cleanCor.id) cleanCor.id = `cor_imp_${cIdx + 1}_${Date.now().toString(36)}`;
          corIdx.set(cleanCor.id, nextCorridors.length);
          nextCorridors.push(cleanCor);
        }
        mergedCorCount += 1;
      });
    }

    const simRooms = new Map(rooms.map(r => [r.id, JSON.parse(JSON.stringify(r))]));
    parsed.rooms.forEach(item => {
      if (!item || !item.id) { errors.push("存在缺少稳定 id 的房间条目"); return; }
      if (seenIds.has(item.id)) { errors.push(`重复房间 id: ${item.id}`); return; }
      seenIds.add(item.id);
      const target = byId.get(item.id);
      if (!target) { errors.push(`未知房间 id: ${item.id}（不会新增未匹配项目）`); return; }
      if (target.locked) { skippedLocked.push(target.name); return; }
      const roomFields = Object.fromEntries(window.LivingWorldRooms.roomFields.filter(field => Object.hasOwn(item, field)).map(field => [field, item[field]]));
      Object.assign(roomFields, labelFields(item));
      const roomError = window.LivingWorldRooms.validateRoomFields({ ...target, ...roomFields });
      if (roomError) { errors.push(`房间「${target.name}」${roomError}`); return; }
      if (item.name && nameToId.has(String(item.name).trim()) && nameToId.get(String(item.name).trim()) !== item.id) {
        errors.push(`存在同名不同 ID 的房间「${item.name}」`);
        return;
      }
      const nw = clampInt(item.w !== undefined ? item.w : ((item.layout && item.layout.w) || target.w || 3), target.w || 3, 1, cols);
      const nh = clampInt(item.h !== undefined ? item.h : ((item.layout && item.layout.h) || target.h || 3), target.h || 3, 1, rows);
      const hasLayoutField = ("layout" in item);
      let lay = target.layout ? { ...target.layout } : null;
      if (hasLayoutField) {
        if (item.layout === null) lay = null;
        else if (typeof item.layout === "object") {
          const lx = Math.round(Number(item.layout.x)), ly = Math.round(Number(item.layout.y));
          if (!Number.isFinite(lx) || !Number.isFinite(ly) || lx < 0 || ly < 0 || lx + nw > cols || ly + nh > rows) {
            errors.push(`房间「${target.name}」坐标越出楼层范围 (${cols}×${rows})`);
            return;
          }
          lay = { x: lx, y: ly, w: nw, h: nh };
        }
      } else if (lay) {
        // 局部导入仅修改 w/h 未传 layout 时，同步校验并更新已有 layout 的宽高
        const lx = Math.round(Number(lay.x)), ly = Math.round(Number(lay.y));
        if (!Number.isFinite(lx) || !Number.isFinite(ly) || lx < 0 || ly < 0 || lx + nw > cols || ly + nh > rows) {
          errors.push(`房间「${target.name}」更新尺寸 ${nw}×${nh} 后越出楼层范围 (${cols}×${rows})`);
          return;
        }
        lay = { x: lx, y: ly, w: nw, h: nh };
      }
      const candShape = ("shape_cells" in item) ? item.shape_cells : target.shape_cells;
      const badFurn = checkFurnitureInsideRoom(target, nw, nh, candShape);
      if (badFurn.length) {
        errors.push(`房间「${target.name}」家具将出界（已保留未删）：${badFurn.join("、")}`);
        return;
      }
      const simR = simRooms.get(target.id);
      simR.layout = lay; simR.w = nw; simR.h = nh;
      if ("shape_cells" in item) {
        const ns = normalizeShapeCells(candShape, nw, nh);
        if (ns) simR.shape_cells = ns; else delete simR.shape_cells;
      } else {
        const ns = normalizeShapeCells(candShape, nw, nh);
        if (ns) simR.shape_cells = ns; else delete simR.shape_cells;
      }
      const furnitureLabels = new Map((Array.isArray(item.furniture) ? item.furniture : [])
        .filter(f => f && typeof f.id === "string" && f.id).map(f => [f.id, labelFields(f)]));
      updates.push({ targetId: target.id, lay, hasLayoutField, nw, nh, candShape, hasShape: ("shape_cells" in item), roomFields, furnitureLabels,
        material: Object.hasOwn(item, "floor_material") ? normalizeMaterial(item.floor_material) : undefined });
    });

    const occMap = new Map();
    nextCorridors.forEach(cor => {
      if (cor.x + cor.w > cols || cor.y + cor.h > rows) errors.push(`走廊「${cor.label || "走廊"}」超出新画幅。`);
      for (let y = cor.y; y < cor.y + cor.h; y++) {
        for (let x = cor.x; x < cor.x + cor.w; x++) occMap.set(`${x},${y}`, `走廊(${cor.label || "走廊"})`);
      }
    });
    simRooms.forEach(sr => {
      if (!sr.layout) return;
      if (sr.layout.x + sr.layout.w > cols || sr.layout.y + sr.layout.h > rows) errors.push(`房间「${sr.name}」超出新画幅。`);
      for (const [cx, cy] of getRoomOccupiedCells(sr)) {
        const key = `${cx},${cy}`;
        if (validOutline && !validOutline.has(key)) {
          errors.push(`房间「${sr.name}」在格子 (${cx},${cy}) 超出载体异形楼层外轮廓范围`);
          break;
        }
        if (occMap.has(key)) {
          errors.push(`房间「${sr.name}」在格子 (${cx},${cy}) 与「${occMap.get(key)}」重叠`);
          break;
        }
        occMap.set(key, `房间「${sr.name}」`);
      }
    });

    return {
      ok: errors.length === 0, errors, skippedLocked, mergedCorCount, updates,
      nextCorridors: Array.isArray(parsed.corridors) ? nextCorridors : null, floorMaterial, cols, rows, filename
    };
  }

  function onLocalFloorImportFile(ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target.result || ""));
        const { floor, rooms } = getFloorsAndRooms();
        const plan = buildFloorImportPlan(floor, rooms, parsed, file.name);
        if (!plan.ok) {
          state.importPreview = null;
          renderAll();
          toast(`局部导入有冲突：${plan.errors.join("；")}`, "err");
          return;
        }
        if (!plan.updates.length && !plan.mergedCorCount && plan.floorMaterial === undefined
          && !Object.hasOwn(parsed, "grid_cols") && !Object.hasOwn(parsed, "grid_rows")) {
          return toast("未检测到可更新的未锁定房间或走廊。", "info");
        }
        const lockNote = plan.skippedLocked.length ? ` ｜ 跳过锁定 ${plan.skippedLocked.length} 间` : "";
        const corNote = plan.mergedCorCount ? ` ｜ 合并走廊 ${plan.mergedCorCount} 条` : "";
        state.importPreview = {
          floorId: floor.id, filename: file.name, parsedData: parsed,
          snapshotBefore: calcFloorSnapshot(floor, rooms),
          summaryText: `局部导入预览【${file.name} ➔ ${floor.name}】：将更新 ${plan.updates.length} 间房间${corNote}${lockNote}（请确认写入草稿，并记得点顶部保存）。`
        };
        renderAll();
        toast("局部导入校验通过，请在上方确认写入草稿。", "info");
      } catch (err) {
        window.studioAlert("解析局部楼层 JSON 失败：" + err);
      }
    };
    reader.readAsText(file, "utf-8");
    ev.target.value = "";
  }

  window.LivingWorldFloorEditor = {
    getRoomInteriorMetrics,
    _toggleLayoutLock: () => {
      layoutLocked = !layoutLocked;
      state.drag = null;
      state.pan = null;
      lastEditableRoomClick = null;
      state.drawCorridorMode = false;
      state.corridorDraftStart = null;
      state.corridorHoverCell = null;
      renderAll();
    },
    _setFloorMaterial: value => {
      const { floor, rooms } = getFloorsAndRooms(true);
      if (!floor) return;
      layoutTarget(floor, rooms).item.floor_material = window.LivingWorldIndoorStyles.normalizeMaterial(value);
      markDirty();
      renderAll();
    },
    _applyLayoutSize: applyLayoutSize,
    _rotateRoom: rotateSelectedRoom,
    resetOnPackSwitch: () => {
      if (state.mode === "building") switchFloorHost(false);
      state.mode = "base"; state.floorIdx = 0; state.selectedRoomId = null;
      state.inRoomInterior = false; state.relayoutPreview = null; state.importPreview = null;
      fitFloorViewBox();
      renderAll();
    },
    openBaseEditor: () => {
      if (state.mode === "building") switchFloorHost(false);
      state.selectedRoomId = null;
      state.mode = "base"; state.floorIdx = 0;
      state.inRoomInterior = false; state.relayoutPreview = null; state.importPreview = null;
      fitFloorViewBox();
      renderAll();
    },
    openBuildingEditor: (cityName, buildingId) => {
      state.mode = "building"; state.cityName = cityName; state.buildingId = buildingId;
      state.floorIdx = Math.max(0, getFloorsAndRooms().floors.findIndex(item => Number(item.level) === 1));
      state.selectedRoomId = null;
      state.inRoomInterior = false; state.relayoutPreview = null; state.importPreview = null;
      switchFloorHost(true);
      fitFloorViewBox();
      renderAll();
      el("cityInteriorView").scrollIntoView({ block: "start", behavior: "instant" });
    },
    refresh: () => renderAll(),
    refreshPresence: () => {
      const { floors, rooms, isBase } = getFloorsAndRooms();
      renderRoomAttendance(rooms.find(room => room.id === state.selectedRoomId), isBase);
      floorPeople(floors, isBase);
      if (!state.drag && !state.pan) renderSvg();
    },
    zoom: zoomFloor,
    fit: () => { fitFloorViewBox(); renderSvg(); },
    locate: () => {
      const { floors, isBase } = getFloorsAndRooms();
      const presence = isBase && window.studioPresence?.();
      if (!presence?.indoors || !floors.length) return toast("当前没有可定位的住所位置。", "info");
      const room = presence.room;
      state.floorIdx = Math.max(0, floors.findIndex(floor => floor.id === room?.floor_id));
      state.inRoomInterior = false;
      state.selectedRoomId = room?.id || null;
      state.selectedCorridorId = null;
      state.selectedPortal = null;
      state.drawCorridorMode = false;
      state.corridorDraftStart = null;
      state.corridorHoverCell = null;
      state.relayoutPreview = null;
      state.importPreview = null;
      fitFloorViewBox();
      const layout = room?.layout;
      const center = layout ? { x: (Number(layout.x) + Number(layout.w) / 2) * CELL,
        y: (Number(layout.y) + Number(layout.h) / 2) * CELL } : { x: CELL * 0.65, y: CELL * 0.65 };
      state.vb.w /= 1.8;
      state.vb.h /= 1.8;
      state.vb.x = center.x - state.vb.w / 2;
      state.vb.y = center.y - state.vb.h / 2;
      renderAll();
    },
    refreshView: () => { if (!state.drag && el("feSvg")?.getClientRects().length) { renderSvg(); bindSvgEvents(); } },
    autoPlace: autoPlaceUnplaced,
    previewRelayout: previewSmartRelayout,
    applyRelayout: applyRelayoutPreview,
    cancelRelayout: cancelRelayoutPreview,
    applyImportPreview: () => {
      const roCtx = getFloorsAndRooms(false);
      const pre = state.importPreview;
      if (!pre || !roCtx.floor || pre.floorId !== roCtx.floor.id) return;
      if (calcFloorSnapshot(roCtx.floor, roCtx.rooms) !== pre.snapshotBefore) {
        state.importPreview = null;
        renderAll();
        toast("当前楼层已修改，请重新预览导入。", "err");
        return;
      }
      const { floor, rooms } = getFloorsAndRooms(true);
      const recheck = buildFloorImportPlan(floor, rooms, pre.parsedData, pre.filename);
      if (!recheck.ok) {
        state.importPreview = null;
        renderAll();
        toast(`导入有冲突：${recheck.errors.join("；")}`, "err");
        return;
      }
      const roomById = new Map(rooms.map(r => [r.id, r]));
      recheck.updates.forEach(u => {
        const tgt = roomById.get(u.targetId);
        if (!tgt || tgt.locked) return;
        if (u.hasLayoutField) {
          if (u.lay === null) { delete tgt.layout; delete tgt.door; }
          else tgt.layout = { ...u.lay };
        } else if (tgt.layout && u.lay) {
          // 未传 layout 仅修改 w/h 时，同步更新已有 layout 的宽高
          tgt.layout = { ...tgt.layout, w: u.nw, h: u.nh };
        }
        tgt.w = u.nw; tgt.h = u.nh;
        if (u.material !== undefined) tgt.floor_material = u.material;
        Object.assign(tgt, u.roomFields);
        for (const f of tgt.furniture || []) {
          const labels = u.furnitureLabels.get(f.id);
          if (labels) Object.assign(f, labels);
        }
        const ns = normalizeShapeCells(u.hasShape ? u.candShape : tgt.shape_cells, u.nw, u.nh);
        if (ns) tgt.shape_cells = ns; else delete tgt.shape_cells;
      });
      if (Array.isArray(recheck.nextCorridors)) floor.corridors = recheck.nextCorridors;
      if (recheck.floorMaterial !== undefined) floor.floor_material = recheck.floorMaterial;
      if (Object.hasOwn(pre.parsedData, "grid_cols") || Object.hasOwn(pre.parsedData, "grid_rows")) {
        floor.grid_cols = recheck.cols;
        floor.grid_rows = recheck.rows;
        const shape = normalizeShapeCells(floor.shape_cells, recheck.cols, recheck.rows);
        if (shape) floor.shape_cells = shape; else delete floor.shape_cells;
        fitFloorViewBox();
      }
      rooms.forEach(rm => {
        if (!rm.layout) { delete rm.door; return; }
        const door = computeDoorTowardCorridor(floor, rm.layout, [], rm);
        if (door) rm.door = door; else delete rm.door;
      });
      state.importPreview = null;
      markDirty();
      renderAll();
      toast(`已合并本层 ${recheck.updates.length} 间房间到草稿（记得点顶部保存世界包）。`, "ok");
    },
    cancelImportPreview: () => {
      state.importPreview = null;
      renderAll();
      toast("已取消本层局部导入，原草稿未改动。", "info");
    },
    _setCraftStyle: (st) => {
      state.craftStyle = st === "organic" ? "organic" : "grid";
    },
    _craftCarrier: runServerCraftCarrier,
    _addFloor: (isBasement = false, optimize = null) => {
      const current = getFloorsAndRooms();
      if (optimize === null && current.isBase && current.allZones?.length) {
        state.afterResizeChoice = choice => window.LivingWorldFloorEditor._addFloor(isBasement, choice);
        state.relayoutResizePrompt = true;
        renderAll();
        return;
      }
      const { floors } = getFloorsAndRooms(true);
      let newLvl, newName;
      if (isBasement) {
        const minLvl = Math.min(0, ...floors.map(f => Number(f.level) || 1));
        newLvl = minLvl - 1;
        newName = `B${Math.abs(newLvl)} · 地下层`;
      } else {
        const maxLvl = Math.max(0, ...floors.map(f => Number(f.level) || 1));
        newLvl = maxLvl + 1;
        newName = `${newLvl}层`;
      }
      floors.push({
        id: `f_${Date.now().toString(36)}`, name: newName, level: newLvl,
        grid_cols: DEF_COLS, grid_rows: DEF_ROWS,
        corridors: [{ id: `cor_${Date.now().toString(36)}`, label: "主走廊", x: 0, y: Math.floor(DEF_ROWS / 2), w: DEF_COLS, h: 1 }],
        stairs: [{ id: `st_${Date.now().toString(36)}`, x: 2, y: Math.floor(DEF_ROWS / 2), label: "楼梯" }],
        ...(state.mode === "building" ? { rooms: [] } : {})
      });
      floors.sort((a, b) => (Number(a.level) || 1) - (Number(b.level) || 1));
      state.floorIdx = floors.findIndex(f => f.level === newLvl);
      fitFloorViewBox();
      markDirty();
      renderAll();
      if (optimize) previewSmartRelayout(true);
    },
    _setEntrance: () => {
      const roCtx = getFloorsAndRooms(false);
      if (!roCtx.floor) return;
      const cols = clampInt(roCtx.floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
      const rows = clampInt(roCtx.floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
      const validOutline = getFloorValidCellSet(roCtx.floor);
      const corSet = getValidCorridorCellSet(roCtx.floor);
      const isOut = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows || (validOutline && !validOutline.has(`${x},${y}`));

      let picked = null;
      const dirs = [["left", -1, 0], ["bottom", 0, 1], ["right", 1, 0], ["top", 0, -1]];
      for (const k of corSet) {
        const [cx, cy] = k.split(",").map(Number);
        if ([...entranceList(roCtx.floor), ...(roCtx.floor.stairs || [])].some(p => cx >= p.x && cx < p.x + (p.w || 1) && cy >= p.y && cy < p.y + (p.h || 1))) continue;
        for (const [side, dx, dy] of dirs) {
          if (isOut(cx + dx, cy + dy)) { picked = { x: cx, y: cy, side, label: "主入户大门" }; break; }
        }
        if (picked) break;
      }
      if (!picked) {
        return toast("找不到紧贴 1 层有效轮廓外沿的走廊格，无法设置主入户大门；请先在楼层边缘绘制走廊。", "err");
      }
      const { floor } = getFloorsAndRooms(true);
      picked = { ...picked, id: `en_${Date.now().toString(36)}`, span: 1, w: 1, h: 1 };
      floor.entrances = [...entranceList(floor), picked];
      floor.entrance = floor.entrances[0];
      state.selectedPortal = { kind: "entrance", id: picked.id };
      markDirty();
      renderAll();
      toast(`已在 1 层外沿 (${picked.x},${picked.y}) 设定朝外主入户大门。`, "ok");
    },
    _toggleStair: (kind = "stairs") => {
      const { floor, rooms } = getFloorsAndRooms(true);
      if (!floor) return;
      const blocked = new Set(rooms.flatMap(r => getRoomOccupiedCells(r).map(c => c.join(","))));
      const cell = [...getValidCorridorCellSet(floor)].find(c => {
        const [x,y] = c.split(",").map(Number);
        return !blocked.has(c) && ![...entranceList(floor), ...(floor.stairs || [])].some(p => x >= p.x && x < p.x + (p.w || 1) && y >= p.y && y < p.y + (p.h || 1));
      });
      if (!cell) return toast("没有空闲走廊格。", "err");
      const [x,y] = cell.split(",").map(Number);
      const id = `st_${Date.now().toString(36)}`;
      floor.stairs = [...(floor.stairs || []), { id, x, y, w: 1, h: 1, kind, label: kind === "elevator" ? "电梯" : "楼梯" }];
      state.selectedPortal = { kind: "stairs", id };
      markDirty();
      renderAll();
    },
    _deletePortal: () => {
      const { floor } = getFloorsAndRooms(true);
      const selected = state.selectedPortal;
      if (!floor || !selected || selected.kind === "roomDoor") return;
      if (selected.kind === "entrance") {
        floor.entrances = entranceList(floor).filter(p => p.id !== selected.id);
        if (floor.entrances.length) floor.entrance = floor.entrances[0];
        else delete floor.entrance;
      } else floor.stairs = (floor.stairs || []).filter(p => p.id !== selected.id);
      state.selectedPortal = null;
      markDirty(); renderAll();
    },
    _toggleCorridor: () => {
      if (state.inRoomInterior) return toast("请先返回楼层平面图再绘制走廊。", "info");
      layoutLocked = false;
      state.drawCorridorMode = !state.drawCorridorMode;
      state.corridorDraftStart = null;
      state.corridorHoverCell = null;
      renderAll();
      toast(state.drawCorridorMode ? "请在平面图依次点击走廊起点格与终点格，移动光标可实时预览范围。" : "已退出绘制走廊。", "info");
    },
    _updateCorridorLabel: (val) => {
      const { floor } = getFloorsAndRooms(true);
      if (!floor || !Array.isArray(floor.corridors)) return;
      const cor = floor.corridors.find(c => c.id === state.selectedCorridorId);
      if (!cor) return;
      cor.label = String(val || "").trim() || "走廊";
      markDirty();
      renderAll();
    },
    _delCorridor: () => {
      const { floor, rooms } = getFloorsAndRooms(true);
      if (!floor || !Array.isArray(floor.corridors)) return;
      const idx = floor.corridors.findIndex(c => c.id === state.selectedCorridorId);
      if (idx < 0) return;
      floor.corridors.splice(idx, 1);
      state.selectedCorridorId = null;
      rooms.forEach(r => {
        if (!r.layout) return;
        const d = computeDoorTowardCorridor(floor, r.layout, [], r);
        if (d) r.door = d; else delete r.door;
      });
      markDirty();
      renderAll();
      const comps = countCorridorComponents(floor);
      if (comps > 1) {
        toast(`已删除该走廊；注意当前剩余走廊分成 ${comps} 段未连通，建议补画连廊。`, "err");
      } else {
        toast("已删除选中的走廊。", "ok");
      }
    },
    _autoArrangeFurn: autoArrangeSelectedRoomFurniture,
    _designRoomOneClick: designSingleRoomOneClick,
    _cancelResizePrompt: () => {
      state.afterResizeChoice = null;
      state.relayoutResizePrompt = false;
      renderAll();
    },
    _switchOutlineTemplate: (optimize = null) => {
      const { floors, floor, rooms, isBase, allZones } = getFloorsAndRooms();
      if (!isBase || !floor) return toast("异形轮廓切换仅适用于主住所。", "info");
      if (optimize === null && allZones.length) {
        state.afterResizeChoice = choice => window.LivingWorldFloorEditor._switchOutlineTemplate(choice);
        state.relayoutResizePrompt = true;
        renderAll();
        return;
      }
      state.outlineVariant = ((state.outlineVariant || 0) + 1) % 3;
      const carrierType = getActiveCarrierType();
      const shapeKey = getCarrierOutlineShapeKey(carrierType);
      const outlineFn = window.LivingWorldStudioResidenceEnhanced?.generateOutlineCells;
      if (typeof outlineFn !== "function") return toast("异形轮廓引擎尚未就绪。", "err");
      const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS);
      const rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
      const nextCells = outlineFn(shapeKey, cols, rows, state.outlineVariant);
      const candidate = { ...floor, shape_cells: nextCells };
      const outline = getFloorValidCellSet(candidate);
      if (outline && rooms.some(room => room.locked && getRoomOccupiedCells(room).some(([x, y]) => !outline.has(`${x},${y}`)))) {
        renderAll();
        return toast("新轮廓会切到锁定房间，请换一个轮廓。", "err");
      }
      const planRes = executeCrossFloorRelayoutSimulation(floors.map(item => item.id === floor.id ? candidate : item), candidate, rooms, allZones, state.craftStyle === "organic", carrierType, Boolean(optimize));
      if (planRes.preview.unplacedNames.length) {
        renderAll();
        return toast("新轮廓无法容纳全部房间，已保留当前布局。", "err");
      }
      planRes.preview.snapshotBefore = calcFloorSnapshot(floor, rooms);
      state.relayoutPreview = planRes.preview;
      renderAll();
      toast(`已切换至「${carrierType}」轮廓模板 #${state.outlineVariant + 1}，请点「应用重排到草稿」落位房间。`, "ok");
    },
    _quickPortalSize: (qw, qh) => {
      if (el("fePortalW")) el("fePortalW").value = String(qw);
      if (el("fePortalH")) el("fePortalH").value = String(qh);
      if (el("fePortalOrientation") && state.selectedPortal?.kind === "stairs") el("fePortalOrientation").value = qw >= qh ? "horizontal" : "vertical";
      window.LivingWorldFloorEditor._applyPortalProps();
    },
    _updateSelectedFurnProp: (prop, val) => {
      const { rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      const f = rm && (rm.furniture || []).find(x => x.id === state.selectedFurnId);
      if (!f) return;
      if (prop === "material") {
        f.material = String(val || "wood");
        if (MATERIAL_LIBRARY[f.material]) f.color = MATERIAL_LIBRARY[f.material].fill;
      } else if (prop === "color") {
        f.color = String(val || "#d6b896");
      }
      markDirty();
      renderAll();
    },
    _applyPortalProps: () => {
      const { floor, rooms } = getFloorsAndRooms(true);
      if (!floor || !state.selectedPortal) return;
      if (state.selectedPortal.kind === "roomDoor") {
        const room = rooms.find(item => item.id === state.selectedPortal.id);
        if (!room?.layout || room.locked) return toast("请先解锁并摆放房间。", "err");
        const old = room.door || computeDoorTowardCorridor(floor, room.layout, [], room);
        if (!old) return;
        const orientation = el("fePortalOrientation").value;
        const found = findRoomDoor(floor, room, old.x, old.y, { ...old, w: clampInt(el("fePortalW").value, 1, 1, 4), h: clampInt(el("fePortalH").value, 1, 1, 4), orientation }, orientation);
        if (!found) return toast("没有可贴合的通廊墙面，或门前净空被家具占用。", "err");
        room.door = found.door;
        markDirty(); renderAll();
        return;
      }
      const portal = state.selectedPortal.kind === "entrance"
        ? entranceList(floor).find(item => item.id === state.selectedPortal.id)
        : (floor.stairs || []).find(item => item.id === state.selectedPortal.id);
      if (!portal) return;
      const exterior = state.selectedPortal.kind === "entrance";
      const span = clampInt(el("fePortalSpan").value, portal.span || 1, 1, 8);
      const vertical = ["left", "right"].includes(portal.side);
      const w = exterior ? (vertical ? 1 : span) : clampInt(el("fePortalW").value, portal.w || 1, 1, 4);
      const h = exterior ? (vertical ? span : 1) : clampInt(el("fePortalH").value, portal.h || 1, 1, 4);
      const orientation = el("fePortalOrientation").value === "vertical" ? "vertical" : "horizontal";
      const cols = clampInt(floor.grid_cols, DEF_COLS, MIN_COLS, MAX_COLS), rows = clampInt(floor.grid_rows, DEF_ROWS, MIN_ROWS, MAX_ROWS);
      const x = Number(portal.x), y = Number(portal.y);
      const outline = getFloorValidCellSet(floor);
      const occupied = new Set(rooms.flatMap(room => getRoomOccupiedCells(room).map(([rx, ry]) => `${rx},${ry}`)));
      const otherPortals = [...entranceList(floor), ...(floor.stairs || [])].filter(item => item && item !== portal);
      for (let gy = y; gy < y + h; gy++) {
        for (let gx = x; gx < x + w; gx++) {
          const key = `${gx},${gy}`;
          if (gx < 0 || gy < 0 || gx >= cols || gy >= rows || (outline && !outline.has(key))) {
            return toast("门梯尺寸超出楼层轮廓。", "err");
          }
          if (occupied.has(key) || otherPortals.some(item =>
            gx >= item.x && gx < Number(item.x) + (Number(item.w) || 1) &&
            gy >= item.y && gy < Number(item.y) + (Number(item.h) || 1))) {
            return toast("门梯与房间或其他门梯重叠。", "err");
          }
        }
      }
      if (state.selectedPortal.kind === "entrance") {
        const side = entranceWall(x, y, w, h, cols, rows, outline, getValidCorridorCellSet(floor), portal.side, orientation);
        if (!side) return toast("入户门须贴合楼层外墙并与走廊相接。", "err");
        portal.side = side;
      }
      portal.kind = state.selectedPortal.kind === "entrance"
        ? "entrance" : (el("fePortalKind").value === "elevator" ? "elevator" : "stairs");
      portal.w = w; portal.h = h; portal.orientation = orientation;
      portal.label = el("fePortalName").value.trim() || (exterior ? "入户门" : portal.kind === "elevator" ? "电梯" : "楼梯");
      if (exterior) {
        portal.span = span;
        floor.entrance = entranceList(floor)[0];
      }
      markDirty(); renderAll();
    },
    _triggerLocalImport: () => { const f = el("feLocalImportFile"); if (f) f.click(); },
    _exportFloor: () => {
      const { floor, rooms } = getFloorsAndRooms();
      if (!floor) return;
      const out = {
        floor_id: floor.id, floor_name: floor.name, level: floor.level,
        floor_material: floor.floor_material,
        grid_cols: floor.grid_cols, grid_rows: floor.grid_rows,
        corridors: (floor.corridors || []).map(c => ({ ...c, ...labelFields(c, true) })),
        entrances: entranceList(floor),
        stairs: floor.stairs || [],
        rooms: rooms.map(r => ({
          id: r.id, name: r.name, w: r.w, h: r.h, layout: r.layout || null,
          room_function: r.room_function || "auto", room_owner_mode: r.room_owner_mode || "public", room_owner_name: r.room_owner_name || "",
          floor_material: r.floor_material,
          ...labelFields(r, true),
          furniture: (r.furniture || []).filter(f => f.id).map(f => ({ id: f.id, ...labelFields(f, true) })),
          ...(r.shape_cells ? { shape_cells: r.shape_cells } : {})
        }))
      };
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = `floor_${floor.id}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    _enterRoom: () => {
      const { floor, rooms } = getFloorsAndRooms();
      const room = rooms.find(item => item.id === state.selectedRoomId);
      if (!room) return;
      const { rc, rr } = getRoomInteriorMetrics(floor, room);
      state.roomVb = { x: 0, y: 0, w: rc * CELL, h: rr * CELL };
      state.selectedPortal = null;
      state.inRoomInterior = true;
      renderAll();
    },
    _exitRoom: () => { state.inRoomInterior = false; state.selectedFurnId = null; renderAll(); },
    _addCustomFurn: () => {
      const name = (el("feCustomFurnName") && el("feCustomFurnName").value || "").trim();
      const w = clampInt(el("feCustomFurnW") && el("feCustomFurnW").value, 2, 1, 8);
      const h = clampInt(el("feCustomFurnH") && el("feCustomFurnH").value, 1, 1, 8);
      if (!name) return toast("请先填写自定义家具名称。", "err");
      addFurniture({ kind: "custom", name, w, h });
      el("feCustomFurnName").value = "";
    },
    _unplaceRoom: () => { const { rooms } = getFloorsAndRooms(true); const rm = rooms.find(r => r.id === state.selectedRoomId); if (rm) { delete rm.layout; delete rm.door; markDirty(); renderAll(); } },
    _resetRectShape: () => {
      const { floor, rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      if (!rm) return;
      delete rm.shape_cells;
      if (rm.layout && floor) {
        const d = computeDoorTowardCorridor(floor, rm.layout, [], rm);
        if (d) rm.door = d; else delete rm.door;
      }
      markDirty();
      renderAll();
    },
    _updateRoomProp: (k, v) => {
      const { rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      if (!rm) return;
      if (k === "image_ref") { if (String(v || "").trim()) rm.image_ref = String(v).trim(); else delete rm.image_ref; }
      else rm[k] = v;
      markDirty();
      renderAll();
    },
    _updateRoomAppearance: (k, v) => {
      const { rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      if (!rm) return;
      if (!rm.appearance) rm.appearance = {};
      if (k === "color") {
        rm.appearance.color = String(v || "");
        // 若砖底色未单独设置，则跟随地板色联动
        if (!rm.appearance.tileBase || rm.appearance.tileBase === (rm.appearance.color || "var(--card-soft)")) {
          rm.appearance.tileBase = String(v || "");
          const tileBaseEl = el("feRmTileBase");
          if (tileBaseEl) tileBaseEl.value = String(v || "");
          const ftbEl = el("feFurnTileBase");
          if (ftbEl) ftbEl.value = String(v || "");
        }
      } else if (k === "tilePattern") {
        if (String(v) === "solid" || !v) delete rm.appearance.tilePattern;
        else rm.appearance.tilePattern = String(v);
      } else if (k === "tileBase" || k === "tileLine") {
        if (String(v || "").trim()) rm.appearance[k] = String(v);
        else delete rm.appearance[k];
      }
      if (!Object.keys(rm.appearance).length) delete rm.appearance;
      // 刷新家具面板内的 canvas 预览
      if (state.inRoomInterior) refreshFurnTilePreview(rm);
      markDirty();
      renderAll();
    },
    _rotateFurn: () => {
      const roCtx = getFloorsAndRooms(false);
      const roRm = roCtx.rooms.find(r => r.id === state.selectedRoomId);
      const roF = roRm && (roRm.furniture || []).find(x => x.id === state.selectedFurnId);
      if (!roRm || !roF) return;
      const nextRot = ((Math.round(Number(roF.rot ?? roF.rotation ?? 0) / 90) * 90 + 90) % 360 + 360) % 360;
      const metrics = getRoomInteriorMetrics(roCtx.floor, roRm);
      const chk = canPlaceFurniture(metrics, roRm.furniture || [], roF, Math.round(Number(roF.x) || 0), Math.round(Number(roF.y) || 0), nextRot, roF.id);
      if (!chk.ok) {
        return toast(`旋转 90° 后「${roF.name || "家具"}」${chk.reason}，已阻止旋转。`, "err");
      }
      const { rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      const f = rm && (rm.furniture || []).find(x => x.id === state.selectedFurnId);
      if (!f) return;
      f.rot = nextRot;
      markDirty();
      renderAll();
    },
    _delFurn: () => {
      const { rooms } = getFloorsAndRooms(true);
      const rm = rooms.find(r => r.id === state.selectedRoomId);
      if (!rm || !Array.isArray(rm.furniture)) return;
      rm.furniture = rm.furniture.filter(x => x.id !== state.selectedFurnId);
      state.selectedFurnId = null;
      markDirty();
      renderAll();
    },
    _filterFurniture: (term) => {
      state.furnSearchTerm = term;
      refreshFurnitureCatalogList();
    },
    _switchFurnCategory: (category) => {
      state.furnSelectedCategory = category;
      refreshFurnitureCatalogList();
    },
    _closeBuildingEditor: () => {
      if (state.mode !== "building") return;
      window.LivingWorldFloorEditor.openBaseEditor();
      window.renderCityInteriorMap();
      el("cityInteriorView").scrollIntoView({ block: "start", behavior: "instant" });
    },
    _syncFloorSwatchSel: (containerId, hexVal) => {
      // 供自定义拾色器 onchange 时更新色块选中边框
      const colors = containerId === "feFurnFloorColorSwatches" ? FLOOR_BASE_COLORS : FLOOR_LINE_COLORS;
      buildFloorColorSwatches(containerId, colors, hexVal, (hex) => {
        window.LivingWorldFloorEditor._updateRoomAppearance(containerId === "feFurnFloorColorSwatches" ? "color" : "tileLine", hex);
      });
    }
  };
})();