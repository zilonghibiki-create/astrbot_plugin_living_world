// ---------- views/world-studio/loading_wizard.js ----------
(function () {
  "use strict";

  const CACHE_KEY = "lw_loader_cache_v1";
  const FALLBACK_IDX_KEY = "lw_fallback_loader_idx_v1";
  const WIZARD_PROMPTED_KEY = "lw_wizard_prompted_v1";
  const CUSTOM_TITLE_KEY = "lw_custom_loader_title_v1";

  const BASIC_FALLBACK_LOADERS = {
    starlight_orbit: {
      style: "starlight_orbit",
      label: "星轨微光",
      titles: ["少女祈祷中 · · ·", "星轨轻转，世界苏醒中 · · ·"],
      subtitles: [
        "微光沿着星环缓缓流转，正在唤醒{world_name}的今日风貌",
        "拾起散落星尘，正在同步{base_name}与{city_name}的晨昏节奏"
      ]
    },
    clear_clouds: {
      style: "clear_clouds",
      label: "晴空流云",
      titles: ["少女祈祷中 · · ·", "清风拂云，画卷展开中 · · ·"],
      subtitles: [
        "澄净晴空下云影轻移，正在载入{world_name}的实时天候",
        "推开窗扉迎向微风，正为你铺开{city_name}的新一天"
      ]
    },
    warm_booklamp: {
      style: "warm_booklamp",
      label: "暖灯书页",
      titles: ["少女祈祷中 · · ·", "暖灯轻映，翻开今日新页 · · ·"],
      subtitles: [
        "台灯漫出柔和暖光，正在整理{world_name}的今日见闻与日程",
        "书页轻翻墨香未散，正在点亮{base_name}里的温馨灯火"
      ]
    }
  };
  const FALLBACK_ORDER = ["starlight_orbit", "clear_clouds", "warm_booklamp"];

  const STYLE_LOADERS = {
    modern: {
      style: "modern",
      label: "现代旅行罗盘",
      titles: ["少女祈祷中 · · ·", "正在整理今日行程 · · ·"],
      subtitles: [
        "校准罗盘指针，同步{world_name}的今日微风与阳光",
        "正在打开{base_name}的窗帘，查看{city_name}的街角天气",
        "清点随身小物与三餐灵感，准备迎接{city_name}的新一天"
      ]
    },
    ancient: {
      style: "ancient",
      label: "古风水墨星宿",
      titles: ["少女祈祷中 · · ·", "正在展卷观星 · · ·"],
      subtitles: [
        "研墨铺纸，细描{world_name}的山川水脉与四时云烟",
        "推开{base_name}雕花窗棂，遥望{city_name}檐外天色",
        "流云过处星宿初明，正为你铺开{city_name}今日风物"
      ]
    },
    fantasy: {
      style: "fantasy",
      label: "西幻双六芒星法阵",
      titles: ["少女祈祷中 · · ·", "星辉法阵共鸣中 · · ·"],
      subtitles: [
        "共鸣{world_name}的星轨坐标，点亮远方港城灯火",
        "正在唤醒{base_name}的魔导沙盘，同步{city_name}风讯",
        "星辉落入沙盘海湾，正在编织{city_name}的沿途风物奇遇"
      ]
    },
    steam: {
      style: "steam",
      label: "蒸汽咬合双齿轮",
      titles: ["少女祈祷中 · · ·", "黄铜齿轮咬合校准中 · · ·"],
      subtitles: [
        "气压稳定，正为{world_name}绘制今日云海航图",
        "检查{base_name}仪表与风向标，确认{city_name}泊位状态",
        "穿过翻涌白云与蒸汽薄雾，驶向{city_name}的晨光"
      ]
    },
    scifi: {
      style: "scifi",
      label: "星际全息雷达",
      titles: ["少女祈祷中 · · ·", "星图全息阵列扫描中 · · ·"],
      subtitles: [
        "正在同步{world_name}的跃迁信标与深空星图",
        "连接{base_name}环境传感矩阵，读取{city_name}气象数据",
        "星云航路校验完成，正在载入{city_name}实时态势"
      ]
    }
  };

  const DEFAULT_WIZARD_CATALOG = {
    q2_eras: [
      { id: "modern", label: "现代日常 / 旅居", desc: "都市街区、海滨公寓、房车自驾或城际列车", template_id: "modern", style: "modern", away_verb: "外出" },
      { id: "ancient", label: "古风九州 / 历史架空", desc: "青砖坊市、驿站官道、画舫水乡与四合院", template_id: "ancient", style: "ancient", away_verb: "游历" },
      { id: "xianxia", label: "东方修仙 / 洞天福地", desc: "灵山仙门、山下坊市、洞天静修与灵脉云游", template_id: "ancient", style: "ancient", away_verb: "历练" },
      { id: "fantasy", label: "西幻魔法 / 冒险大陆", desc: "冒险者公会、港口帆船、魔导高塔与星辉大陆", template_id: "fantasy", style: "fantasy", away_verb: "历练" },
      { id: "steam", label: "蒸汽朋克 / 云海空岛", desc: "浮空群岛、齿轮飞艇、云瀑灯塔与空中贸易港", template_id: "fantasy", style: "steam", away_verb: "航行" },
      { id: "scifi", label: "星际科幻 / 深空远征", desc: "空间站枢纽、星云航道、星海巡航与生态穹顶", template_id: "fantasy", style: "scifi", away_verb: "远航" },
      { id: "wasteland", label: "战火废土 / 边境哨站", desc: "安全区聚落、补给车队、封锁哨卡与荒原守望", template_id: "modern", style: "steam", away_verb: "巡逻" }
    ],
    q3_era_specific: {
      modern: [
        { key: "城市风貌", title: "城市生活风貌", presets: ["海滨慢生活", "繁华商业都市", "安静校园小镇", "公路自驾旅居"] },
        { key: "生活节奏", title: "日常工作与社交节奏", presets: ["自由职业与居家", "咖啡馆与书店日常", "规律通勤打卡"] }
      ],
      ancient: [
        { key: "朝代制度", title: "朝代国号与制度政策", presets: ["盛世大一统王朝", "江南商埠繁华", "诸侯列国并立", "偏安一隅古镇"] },
        { key: "江湖势力", title: "江湖势力与门庭", presets: ["名门书院与茶社", "侠客商帮镖局", "寻常市井百姓"] }
      ],
      xianxia: [
        { key: "境界阶梯", title: "境界阶梯设定", presets: ["炼气/筑基/金丹/元婴", "凡尘/入道/长生", "轻灵气低魔日常"] },
        { key: "仙门坊市", title: "仙门坊市与灵石流通", presets: ["灵山宗门与山下坊市", "散修云游洞天", "丹坊灵田隐居"] }
      ],
      fantasy: [
        { key: "公会魔法", title: "公会与魔法体系", presets: ["冒险者公会与元素魔法", "魔导学院与炼金术", "低魔中世纪商旅"] },
        { key: "神明种族", title: "神明信仰与种族构成", presets: ["多元奇幻种族共存", "古老星神庇佑", "人类王国为主"] }
      ],
      steam: [
        { key: "空岛生态", title: "云海空岛与蒸汽科技", presets: ["浮空群岛与飞艇航道", "发条钟表工业都城", "高空灯塔与贸易港"] },
        { key: "商会秩序", title: "商会与航协秩序", presets: ["自由飞艇船长联盟", "气象与航运公会", "独立工匠聚落"] }
      ],
      scifi: [
        { key: "政体企业", title: "星际政体与企业格局", presets: ["星际联邦与自由港", "跨星系科研考察团", "多元空间站城邦"] },
        { key: "航行科技", title: "航行科技与通讯方式", presets: ["跃迁门航道网络", "曲率巡航飞船", "生态穹顶殖民星"] }
      ],
      wasteland: [
        { key: "封锁掩体", title: "封锁线与安全掩体", presets: ["高墙安全区与前哨站", "移动补给车队", "地下避难城邦"] },
        { key: "配给秩序", title: "配给制度与生活基调", presets: ["以物易物补给站", "互助重建聚落", "严密哨卡巡防"] }
      ]
    },
    q4_geography: [
      { id: "continental", label: "辽阔大陆（群山、大河与内陆盆地）" },
      { id: "coastal_archipelago", label: "沿海与蔚蓝群岛（港湾、海峡与灯塔）" },
      { id: "sky_islands", label: "浮空群岛（云海深谷、飞瀑与风道）" },
      { id: "deep_space", label: "深空星海（星系枢纽、星云与小行星带）" },
      { id: "metro_basin", label: "都市盆地与近郊湿地（现代河道与公园）" }
    ],
    q5_climate: [
      { id: "four_seasons", label: "分明四季（春夏秋冬随真实月份自动换色）" },
      { id: "eternal_spring", label: "四季如春（温暖舒爽、多晴风与轻雨）" },
      { id: "coastal_monsoon", label: "海洋季风（夏有阵雨彩虹、冬润微凉）" },
      { id: "harsh_frontier", label: "霜雪与风沙并存（显著温差与多变气候）" }
    ],
    q6_carriers: [
      { id: "apartment", label: "普通住宅公寓 · 固定住所", subject: "character_solo" },
      { id: "courtyard", label: "回字四合院 · 固定住所", subject: "character_solo" },
      { id: "tower", label: "渐缩塔楼 · 固定住所", subject: "character_solo" },
      { id: "rv", label: "旅行房车 · 移动住所", subject: "mobile_base" },
      { id: "train", label: "长途列车 · 移动住所", subject: "mobile_base" },
      { id: "airship", label: "梭形飞空艇 / 海船 · 移动住所", subject: "mobile_base" },
      { id: "carrier", label: "四层移动母舰 · 移动住所", subject: "mobile_base" }
    ],
    q7_scope: [
      { id: "local_daily", label: "同城与近郊日常 · 当日往返悠闲生活", city_count: 3 },
      { id: "regional_cruise", label: "跨省与大区巡游 · 5座风格迥异的城市", city_count: 5 },
      { id: "grand_voyage", label: "宏大远征版图 · 7座枢纽立体互通", city_count: 7 }
    ],
    q8_transport: [
      { id: "land", label: "陆路为主（公路 / 铁路 / 官道 / 马车）" },
      { id: "sea", label: "水运海航为主（渡轮 / 画舫 / 远洋帆船）" },
      { id: "air", label: "空中或星海为主（航班 / 飞空艇 / 跃迁航道）" },
      { id: "mixed", label: "海陆空立体互通（自动识别沿途地形择路）" }
    ],
    q9_tones: [
      { id: "cozy", label: "治愈温馨日常" },
      { id: "slice_adventure", label: "轻冒险与风物探索" },
      { id: "romantic", label: "细腻陪伴与慢节奏浪漫" },
      { id: "serious_frontier", label: "沉稳纪实与边境守望" }
    ],
    avoid_presets: ["高强度虐心", "突发末日毁灭", "强行全员悲剧", "过度现代工业元素", "过度超自然神怪"]
  };

  let loaderOverlayEl = null;
  let loaderShownAt = Date.now();
  let loaderHidden = false;
  let loaderFailsafeTimer = null;

  let wizardModalEl = null;
  let promptAskEl = null;
  let wizardStep = 1;
  let wizardBusy = false;
  let geographyChosen = false;

  const wizAnswers = {
    creation_mode: "original",
    world_name: "",
    fandom_work: "",
    fandom_ref: "",
    base_name: "",
    character_name: "",
    era: "modern",
    era_label: "",
    era_details: {},
    era_custom: {},
    era_excluded: {},
    geography: "coastal_archipelago",
    climate: "four_seasons",
    carrier: "apartment",
    floor_style: "grid",
    scope: "regional_cruise",
    transport: "mixed",
    tone: "cozy",
    avoid_list: []
  };

  function ensureInjectedStyles() {
    if (document.getElementById("lwLoaderWizardStyles")) return;
    const style = document.createElement("style");
    style.id = "lwLoaderWizardStyles";
    style.textContent = `
      @keyframes lwSpinSlow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes lwSpinRev { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
      @keyframes lwPulseGlow { 0%, 100% { opacity: 0.55; transform: scale(0.98); } 50% { opacity: 1; transform: scale(1.03); } }
      @keyframes lwFloatDrift { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
      @keyframes lwNeedleSwing { 0%, 100% { transform: rotate(-8deg); } 50% { transform: rotate(10deg); } }
      @keyframes lwGearA { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes lwGearB { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
      @keyframes lwNebulaBreathe { 0%, 100% { opacity: 0.52; transform: scale(0.95); } 50% { opacity: 0.92; transform: scale(1.06); } }
      @keyframes lwDustTwinkle { 0%, 100% { opacity: 0.25; transform: translateY(0px) scale(0.85); } 50% { opacity: 0.95; transform: translateY(-5px) scale(1.22); } }
      @keyframes lwShimmerSlide { 0% { transform: translateX(-110%); } 100% { transform: translateX(260%); } }

      .lw-boot-overlay {
        position: fixed; inset: 0; z-index: 9999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: var(--bg, #f7f4ef); color: var(--text, #23201c);
        transition: opacity 0.38s ease, visibility 0.38s ease;
        padding: 20px; text-align: center;
      }
      .lw-boot-overlay.is-hidden { opacity: 0; visibility: hidden; pointer-events: none; }
      .lw-stage-box {
        position: relative; width: 260px; height: 260px;
        display: flex; align-items: center; justify-content: center; margin-bottom: 14px;
      }
      .lw-stage-nebula {
        position: absolute; inset: 12px; border-radius: 50%; pointer-events: none;
        background:
          radial-gradient(circle at 38% 36%, rgba(99, 102, 241, 0.20), transparent 62%),
          radial-gradient(circle at 66% 64%, rgba(56, 189, 248, 0.18), transparent 60%),
          radial-gradient(circle at 50% 50%, rgba(245, 158, 11, 0.12), transparent 70%);
        filter: blur(14px);
        animation: lwNebulaBreathe 4.8s ease-in-out infinite;
      }
      .lw-stage-svg { position: relative; z-index: 1; width: 260px; height: 260px; overflow: visible; }
      .lw-spin-slow { transform-origin: 130px 130px; animation: lwSpinSlow 24s linear infinite; }
      .lw-spin-rev { transform-origin: 130px 130px; animation: lwSpinRev 18s linear infinite; }
      .lw-pulse { transform-origin: 130px 130px; animation: lwPulseGlow 3.2s ease-in-out infinite; }
      .lw-float { animation: lwFloatDrift 4s ease-in-out infinite; }
      .lw-needle { transform-origin: 130px 130px; animation: lwNeedleSwing 3.6s ease-in-out infinite; }
      .lw-gear-a { transform-origin: 108px 134px; animation: lwGearA 9s linear infinite; }
      .lw-gear-b { transform-origin: 168px 110px; animation: lwGearB 6s linear infinite; }
      .lw-dust { animation: lwDustTwinkle 3.4s ease-in-out infinite; }
      .lw-dust-d2 { animation: lwDustTwinkle 4.2s ease-in-out 0.9s infinite; }
      .lw-dust-d3 { animation: lwDustTwinkle 3.8s ease-in-out 1.7s infinite; }
      .lw-boot-title { font-size: 19px; font-weight: 700; letter-spacing: 0.12em; margin-bottom: 8px; }
      .lw-boot-sub { font-size: 13px; color: var(--muted, #6b645c); max-width: 420px; line-height: 1.6; }
      .lw-boot-progress-track {
        width: 220px; height: 3px; border-radius: 999px; margin-top: 14px; overflow: hidden;
        background: var(--border, #e2dbd0); position: relative;
      }
      .lw-boot-progress-bar {
        width: 46%; height: 100%; border-radius: 999px;
        background: linear-gradient(90deg, transparent, var(--primary, #2563eb), #38bdf8, transparent);
        animation: lwShimmerSlide 1.7s cubic-bezier(0.4, 0, 0.2, 1) infinite;
      }
      .lw-boot-badge {
        margin-top: 12px; font-size: 11.5px; padding: 3px 10px; border-radius: 999px;
        border: 1px solid var(--border, #e2dbd0); color: var(--muted, #6b645c); background: var(--card, #ffffff);
      }

      .lw-modal-backdrop {
        position: fixed; inset: 0; z-index: 9500;
        background: rgba(15, 23, 42, 0.56); backdrop-filter: blur(6px);
        display: none; align-items: center; justify-content: center; padding: 16px;
      }
      .lw-modal-backdrop.open { display: flex; }
      .lw-wizard-dialog {
        width: min(720px, 100%); max-height: 90vh; display: flex; flex-direction: column;
        background: var(--card, #ffffff); color: var(--text, #1e293b);
        border: 1px solid var(--border, #dfe5f0); border-radius: 16px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.28); overflow: hidden;
      }
      .lw-wiz-head {
        padding: 14px 18px; border-bottom: 1px solid var(--border, #dfe5f0);
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .lw-wiz-progress-track { height: 4px; background: var(--card-soft, #f1f5f9); width: 100%; }
      .lw-wiz-progress-fill { height: 100%; background: var(--primary, #2563eb); transition: width 0.25s ease; }
      .lw-wiz-body { padding: 18px 20px; overflow-y: auto; flex: 1; }
      .lw-wiz-foot {
        padding: 12px 18px; border-top: 1px solid var(--border, #dfe5f0);
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
        background: var(--card-soft, #f8fafc);
      }
      .lw-wiz-qtitle { font-size: 16.5px; font-weight: 700; margin-bottom: 6px; }
      .lw-wiz-qhint { font-size: 12.5px; color: var(--muted, #64748b); margin-bottom: 14px; line-height: 1.5; }
      .lw-opt-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
      .lw-opt-grid.lw-theme-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      .lw-theme-grid .lw-opt-card { min-height: 66px; text-align: center; }
      .lw-dynamic-wizard .lw-chip-row, .lw-dynamic-wizard details { margin-bottom: 12px; }
      .lw-dynamic-wizard label { display: block; margin: 8px 0 12px; }
      .lw-dynamic-wizard details summary { cursor: pointer; }
      @media (max-width: 520px) {
        .lw-opt-grid.lw-theme-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      .lw-opt-card {
        border: 1.5px solid var(--border, #dfe5f0); background: var(--card-soft, #f8fafc);
        border-radius: 11px; padding: 11px 13px; cursor: pointer; text-align: left;
        transition: border-color 0.15s, background 0.15s, transform 0.1s;
      }
      .lw-opt-card:hover { border-color: var(--primary, #2563eb); }
      .lw-opt-card.active {
        border-color: var(--primary, #2563eb); background: var(--primary-soft, #e0ecff);
      }
      .lw-opt-card-title { font-weight: 700; font-size: 13.5px; margin-bottom: 3px; }
      .lw-opt-card-desc { font-size: 12px; color: var(--muted, #64748b); line-height: 1.45; }
      .lw-chip-row { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 6px; }
      .lw-chip-btn {
        border: 1px solid var(--border, #dfe5f0); background: var(--card, #ffffff); color: var(--text, #1e293b);
        padding: 5px 11px; border-radius: 999px; font-size: 12.5px; cursor: pointer;
      }
      .lw-chip-btn.active { background: var(--primary, #2563eb); color: #fff; border-color: var(--primary, #2563eb); }
      .lw-chip-btn.exclude.active { background: #dc2626; color: #fff; border-color: #dc2626; }
      .lw-q3-block {
        border: 1px solid var(--border, #dfe5f0); border-radius: 10px; padding: 11px 13px; margin-bottom: 10px;
        background: var(--card-soft, #f8fafc);
      }
      .lw-ask-card {
        width: min(460px, 100%); background: var(--card, #ffffff); color: var(--text, #1e293b);
        border: 1px solid var(--border, #dfe5f0); border-radius: 16px; padding: 20px 22px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
      }
    `;
    document.head.appendChild(style);
  }

  function inferLoaderStyleFromPack(packObj) {
    if (!packObj || typeof packObj !== "object") return "fallback";
    const meta = packObj.pack_meta || {};
    const profile = readMapProfile(packObj);
    if (profile.geography === "sky_islands") return "steam";
    if (profile.geography === "deep_space") return "scifi";
    const eraStyle = getCatalog().q2_eras.find(era => era.id === profile.era)?.style;
    if (eraStyle && STYLE_LOADERS[eraStyle]) return eraStyle;
    const wc = packObj.world_config || {};
    const citySample = Array.isArray(wc.cities) ? wc.cities.slice(0, 6).map(c => `${c && c.name || ""} ${c && c.desc || ""}`).join(" ") : "";
    const text = `${meta.name || ""} ${meta.desc || ""} ${meta.description || ""} ${meta.base_name || ""} ${citySample}`.toLowerCase();

    const rules = [
      ["scifi", ["星际", "深空", "跃迁", "联邦", "星海", "空间站", "曲率", "星舰", "赛博", "母舰", "机甲", "星云", "穹顶", "科幻", "太空"]],
      ["steam", ["蒸汽", "齿轮", "空岛", "飞空艇", "飞艇", "浮空", "黄铜", "发条", "云海", "废土", "哨站", "朋克"]],
      ["fantasy", ["魔法", "魔导", "公会", "精灵", "巨龙", "炼金", "法阵", "星辉", "勇者", "王国", "奇幻", "异世界", "大陆", "冒险"]],
      ["ancient", ["古风", "九州", "江湖", "仙门", "修仙", "灵脉", "朝代", "宗门", "客栈", "书院", "画舫", "长安", "四合院", "官道", "驿站", "洞天", "武侠", "古镇"]],
      ["modern", ["现代", "都市", "公寓", "地铁", "咖啡", "商业街", "高铁", "校园", "滨海", "房车", "自驾", "写字楼", "便利店", "晴窗", "公园"]]
    ];
    let bestStyle = "";
    let bestScore = 0;
    rules.forEach(([st, kws]) => {
      let score = 0;
      kws.forEach(kw => { if (text.includes(kw)) score += 1; });
      if (score > bestScore) { bestScore = score; bestStyle = st; }
    });
    if (bestScore > 0 && STYLE_LOADERS[bestStyle]) return bestStyle;
    // 未命中任何题材关键词时，启用 3 套通用基础美学舞台轮换彩蛋
    return "fallback";
  }

  function readMapProfile(packObj, answers = {}) {
    const meta = packObj?.pack_meta || {};
    const saved = meta.wizard_answers || {};
    const catalog = getCatalog();
    const description = String(meta.desc || meta.description || "");
    const readChoice = (choices, explicit, legacyId, legacyLabel) => {
      for (const value of [...explicit, legacyId, legacyLabel]) {
        if (typeof value !== "string" || !value.trim()) continue;
        const match = choices.find(item => item.id === value || item.label === value);
        if (match) return match.id;
      }
      return "";
    };
    const era = readChoice(catalog.q2_eras, [answers.era, meta.era, saved.era], "", description.match(/【世界题材】([^；\n]+)/)?.[1]);
    const geography = readChoice(catalog.q4_geography, [answers.geography, meta.geography, saved.geography],
      description.match(/地理：([a-z_]+)/)?.[1], description.match(/【地理版图】([^；\n]+)/)?.[1]);
    const legacyTerrains = Array.isArray(packObj?.world_config?.world_terrains) ? packObj.world_config.world_terrains : [];
    const shape = geography || (legacyTerrains.some(t => t?.kind === "deep_space") || meta.world_style === "scifi" ? "deep_space"
      : legacyTerrains.some(t => t?.kind === "cloud_sea") || meta.world_style === "steam" ? "sky_islands" : "");
    const climate = readChoice([...catalog.q5_climate, ...["arid_desert", "desert", "polar", "polar_ice"].map(id => ({ id }))],
      [answers.climate, meta.climate, saved.climate, meta.climate_rule], description.match(/气候：([a-z_]+)/)?.[1], description.match(/【季节气候】([^；\n]+)/)?.[1]);
    return { era, geography: shape, climate, era_label: String(answers.era_label || meta.era_label || saved.era_label || "").trim().slice(0, 80) };
  }

  function pickNextFallbackLoaderKey() {
    const order = (window.wizardCatalog && Array.isArray(window.wizardCatalog.basic_fallback_loaders) && window.wizardCatalog.basic_fallback_loaders.length)
      ? window.wizardCatalog.basic_fallback_loaders.map(x => String((x && (x.style || x.id)) || "")).filter(k => Boolean(BASIC_FALLBACK_LOADERS[k]))
      : FALLBACK_ORDER;
    const pool = order.length ? order : FALLBACK_ORDER;
    let idx = 0;
    try {
      const saved = parseInt(localStorage.getItem(FALLBACK_IDX_KEY) || "0", 10);
      if (Number.isFinite(saved) && saved >= 0) idx = saved % pool.length;
      localStorage.setItem(FALLBACK_IDX_KEY, String((idx + 1) % pool.length));
    } catch (_) {
      idx = Math.floor(Math.random() * pool.length);
    }
    return pool[idx];
  }

  function readLoaderCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return {
      world_style: "fallback",
      world_name: "新世界",
      base_name: "温馨住所",
      city_name: "起始之地"
    };
  }

  function updateLoaderCache(packObj, worldStateObj) {
    if (!packObj || typeof packObj !== "object") return;
    const meta = packObj.pack_meta || {};
    const wc = packObj.world_config || {};
    const tr = (worldStateObj && worldStateObj.travel) || {};
    const firstCity = Array.isArray(wc.cities) && wc.cities[0] ? wc.cities[0].name : "起始之地";
    const inferred = inferLoaderStyleFromPack(packObj);
    const cache = {
      world_style: inferred,
      world_name: String(meta.name || "当前世界").trim() || "当前世界",
      base_name: String(meta.base_name || "住所").trim() || "住所",
      city_name: String(tr.city || firstCity || "起始之地").trim() || "起始之地"
    };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (_) {}
  }

  function formatSubtitle(tpl, cache) {
    return String(tpl || "")
      .replace(/\{world_name\}/g, cache.world_name || "当前世界")
      .replace(/\{base_name\}/g, cache.base_name || "住所")
      .replace(/\{city_name\}/g, cache.city_name || "附近街区");
  }

  function buildStardustLayerHtml() {
    return `<g class="lw-stardust-layer" pointer-events="none">
      <circle class="lw-dust" cx="42" cy="58" r="2.2" fill="var(--primary, #3b82f6)"/>
      <circle class="lw-dust-d2" cx="218" cy="54" r="1.8" fill="#f59e0b"/>
      <circle class="lw-dust-d3" cx="226" cy="186" r="2.4" fill="var(--primary, #3b82f6)"/>
      <circle class="lw-dust" cx="38" cy="194" r="1.9" fill="#38bdf8"/>
      <circle class="lw-dust-d2" cx="130" cy="16" r="2.1" fill="#f59e0b"/>
      <circle class="lw-dust-d3" cx="196" cy="228" r="1.6" fill="currentColor" opacity="0.6"/>
      <circle class="lw-dust" cx="72" cy="226" r="1.8" fill="var(--primary, #3b82f6)"/>
      <circle class="lw-dust-d2" cx="242" cy="126" r="1.5" fill="#38bdf8"/>
    </g>`;
  }

  function buildStageSvgHtml(style) {
    const dust = buildStardustLayerHtml();
    if (style === "starlight_orbit") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <radialGradient id="lwStarCore" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
            <stop offset="60%" stop-color="var(--primary, #2563eb)" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="var(--primary, #2563eb)" stop-opacity="0"/>
          </radialGradient>
        </defs>
        ${dust}
        <circle cx="130" cy="130" r="96" fill="url(#lwStarCore)"/>
        <g class="lw-spin-slow" fill="none" stroke="var(--primary, #2563eb)">
          <ellipse cx="130" cy="130" rx="104" ry="44" transform="rotate(-24 130 130)" stroke-width="1.5" stroke-opacity="0.58"/>
          <circle cx="222" cy="89" r="4.5" fill="#38bdf8" stroke="none"/>
        </g>
        <g class="lw-spin-rev" fill="none" stroke="#f59e0b">
          <ellipse cx="130" cy="130" rx="92" ry="38" transform="rotate(32 130 130)" stroke-width="1.3" stroke-opacity="0.52" stroke-dasharray="6 6"/>
          <circle cx="52" cy="82" r="3.8" fill="#f59e0b" stroke="none"/>
        </g>
        <circle cx="130" cy="130" r="68" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.1" stroke-dasharray="2 6"/>
        <g class="lw-pulse">
          <polygon points="130,96 138,122 164,130 138,138 130,164 122,138 96,130 122,122" fill="var(--primary, #2563eb)" fill-opacity="0.88"/>
          <circle cx="130" cy="130" r="9" fill="#ffffff" fill-opacity="0.9"/>
        </g>
      </svg>`;
    }
    if (style === "clear_clouds") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <radialGradient id="lwSunHalo" cx="50%" cy="46%" r="48%">
            <stop offset="0%" stop-color="#fde68a" stop-opacity="0.65"/>
            <stop offset="65%" stop-color="#38bdf8" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
          </radialGradient>
        </defs>
        ${dust}
        <circle cx="130" cy="118" r="94" fill="url(#lwSunHalo)"/>
        <g class="lw-spin-slow" fill="none" stroke="#f59e0b" stroke-opacity="0.45">
          <circle cx="130" cy="116" r="56" stroke-width="1.3" stroke-dasharray="5 7"/>
          <circle cx="130" cy="116" r="76" stroke-width="1" stroke-opacity="0.28"/>
        </g>
        <g class="lw-pulse">
          <circle cx="130" cy="116" r="30" fill="#fde68a" fill-opacity="0.82" stroke="#f59e0b" stroke-width="1.8"/>
        </g>
        <g class="lw-float">
          <path d="M58 166 Q58 148 78 148 Q88 130 112 135 Q128 124 146 140 Q168 138 172 166 Z" fill="var(--card, #ffffff)" fill-opacity="0.92" stroke="#38bdf8" stroke-width="1.5"/>
          <path d="M116 184 Q116 170 134 170 Q144 156 164 160 Q182 154 194 168 Q210 170 210 184 Z" fill="var(--card, #ffffff)" fill-opacity="0.86" stroke="var(--primary, #2563eb)" stroke-opacity="0.48" stroke-width="1.3"/>
          <path d="M84 86 Q92 78 100 86 Q108 78 116 86" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.6"/>
          <path d="M156 76 Q162 70 168 76 Q174 70 180 76" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.5"/>
        </g>
      </svg>`;
    }
    if (style === "warm_booklamp") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <radialGradient id="lwLampWarm" cx="50%" cy="42%" r="52%">
            <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.48"/>
            <stop offset="65%" stop-color="#f59e0b" stop-opacity="0.14"/>
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
          </radialGradient>
        </defs>
        ${dust}
        <circle cx="130" cy="116" r="102" fill="url(#lwLampWarm)"/>
        <circle cx="130" cy="130" r="98" fill="none" stroke="#d97706" stroke-opacity="0.28" stroke-width="1.2" stroke-dasharray="8 6"/>
        <g class="lw-pulse">
          <path d="M104 86 L156 86 L168 116 L92 116 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round"/>
          <line x1="130" y1="64" x2="130" y2="86" stroke="#b45309" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="130" cy="120" r="8" fill="#fbbf24" fill-opacity="0.9"/>
        </g>
        <g class="lw-float">
          <path d="M68 168 Q98 152 130 166 Q162 152 192 168 L186 196 Q158 182 130 194 Q102 182 74 196 Z" fill="var(--card, #ffffff)" fill-opacity="0.94" stroke="#b45309" stroke-width="1.7" stroke-linejoin="round"/>
          <line x1="130" y1="166" x2="130" y2="194" stroke="#b45309" stroke-width="1.5"/>
          <path d="M84 174 Q104 166 122 174 M138 174 Q156 166 176 174" fill="none" stroke="#d97706" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round"/>
        </g>
      </svg>`;
    }

    const st = STYLE_LOADERS[style] ? style : "modern";
    if (st === "ancient") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <radialGradient id="lwAncGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="currentColor" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="currentColor" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="130" cy="130" r="112" fill="url(#lwAncGlow)"/>
        <g class="lw-spin-slow" fill="none" stroke="currentColor">
          <circle cx="130" cy="130" r="102" stroke-width="1.2" stroke-opacity="0.32" stroke-dasharray="10 6 2 6"/>
          <circle cx="130" cy="130" r="84" stroke-width="1.5" stroke-opacity="0.5"/>
          <circle cx="130" cy="36" r="3" fill="currentColor" opacity="0.7"/>
          <circle cx="212" cy="84" r="2.5" fill="currentColor" opacity="0.7"/>
          <circle cx="212" cy="176" r="3" fill="currentColor" opacity="0.7"/>
          <circle cx="130" cy="224" r="2.5" fill="currentColor" opacity="0.7"/>
          <circle cx="48" cy="176" r="3" fill="currentColor" opacity="0.7"/>
          <circle cx="48" cy="84" r="2.5" fill="currentColor" opacity="0.7"/>
        </g>
        <g class="lw-spin-rev" fill="none" stroke="currentColor" stroke-opacity="0.62">
          <polyline points="82,98 114,76 156,88 182,126 154,170 100,164 82,98" stroke-width="1.2" stroke-dasharray="3 4"/>
          <circle cx="130" cy="130" r="56" stroke-width="1" stroke-opacity="0.35"/>
        </g>
        <g class="lw-float" fill="none" stroke="currentColor">
          <path d="M56 150 Q78 134 102 146 T148 144 T198 150" stroke-width="2.2" stroke-linecap="round" stroke-opacity="0.55"/>
          <path d="M74 166 Q98 154 122 164 T176 164" stroke-width="1.6" stroke-linecap="round" stroke-opacity="0.38"/>
          <circle cx="130" cy="118" r="16" stroke-width="1.8" stroke-opacity="0.8"/>
          <circle cx="130" cy="118" r="4" fill="currentColor" opacity="0.85"/>
        </g>
      </svg>`;
    }
    if (st === "fantasy") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <g class="lw-spin-slow" fill="none" stroke="var(--primary, #2563eb)">
          <circle cx="130" cy="130" r="108" stroke-width="1.4" stroke-opacity="0.45"/>
          <circle cx="130" cy="130" r="96" stroke-width="1.2" stroke-opacity="0.35" stroke-dasharray="4 6"/>
          <polygon points="130,30 216,180 44,180" stroke-width="1.8" stroke-opacity="0.75"/>
          <polygon points="130,230 216,80 44,80" stroke-width="1.8" stroke-opacity="0.75"/>
        </g>
        <g class="lw-spin-rev" fill="none" stroke="var(--primary, #2563eb)">
          <circle cx="130" cy="130" r="68" stroke-width="1.5" stroke-opacity="0.65" stroke-dasharray="12 5"/>
          <polygon points="130,68 184,162 76,162" stroke-width="1.3" stroke-opacity="0.55"/>
          <polygon points="130,192 184,98 76,98" stroke-width="1.3" stroke-opacity="0.55"/>
        </g>
        <g class="lw-pulse">
          <circle cx="130" cy="130" r="22" fill="var(--primary, #2563eb)" fill-opacity="0.14" stroke="var(--primary, #2563eb)" stroke-width="1.8"/>
          <polygon points="130,114 135,125 146,130 135,135 130,146 125,135 114,130 125,125" fill="var(--primary, #2563eb)" fill-opacity="0.85"/>
        </g>
      </svg>`;
    }
    if (st === "steam") {
      const gearPath = (cx, cy, rOut, rIn, teeth) => {
        let d = "";
        for (let i = 0; i < teeth; i += 1) {
          const a0 = (i / teeth) * Math.PI * 2;
          const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
          const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
          const a3 = ((i + 0.75) / teeth) * Math.PI * 2;
          const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
          d += (i === 0 ? "M" : "L") + p(rIn, a0) + "L" + p(rOut, a1) + "L" + p(rOut, a2) + "L" + p(rIn, a3);
        }
        return d + "Z";
      };
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <circle cx="130" cy="130" r="106" fill="none" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="6 6"/>
        <g class="lw-gear-a" fill="none" stroke="#b45309">
          <path d="${gearPath(108, 134, 48, 39, 12)}" stroke-width="2.2" fill="rgba(217,119,6,0.12)"/>
          <circle cx="108" cy="134" r="18" stroke-width="2"/>
          <circle cx="108" cy="134" r="6" fill="#b45309"/>
        </g>
        <g class="lw-gear-b" fill="none" stroke="#b45309">
          <path d="${gearPath(168, 110, 32, 25, 8)}" stroke-width="2" fill="rgba(217,119,6,0.14)"/>
          <circle cx="168" cy="110" r="10" stroke-width="1.8"/>
        </g>
        <g class="lw-float" fill="var(--card, #ffffff)" fill-opacity="0.92" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5">
          <path d="M62 186 Q62 172 78 172 Q86 158 106 162 Q122 154 136 168 Q154 166 156 186 Z"/>
          <path d="M126 198 Q126 186 140 186 Q148 174 166 178 Q182 172 194 184 Q206 186 206 198 Z"/>
        </g>
      </svg>`;
    }
    if (st === "scifi") {
      return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <linearGradient id="lwRadarBeam" x1="50%" y1="50%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--primary, #3b82f6)" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="var(--primary, #3b82f6)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <circle cx="130" cy="130" r="106" fill="none" stroke="var(--primary, #3b82f6)" stroke-opacity="0.32" stroke-width="1.4"/>
        <circle cx="130" cy="130" r="74" fill="none" stroke="var(--primary, #3b82f6)" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="4 4"/>
        <circle cx="130" cy="130" r="42" fill="none" stroke="var(--primary, #3b82f6)" stroke-opacity="0.35" stroke-width="1.2"/>
        <line x1="20" y1="130" x2="240" y2="130" stroke="var(--primary, #3b82f6)" stroke-opacity="0.2" stroke-width="1"/>
        <line x1="130" y1="20" x2="130" y2="240" stroke="var(--primary, #3b82f6)" stroke-opacity="0.2" stroke-width="1"/>
        <g class="lw-spin-slow">
          <path d="M130,130 L130,24 A106,106 0 0,1 218,72 Z" fill="url(#lwRadarBeam)"/>
          <line x1="130" y1="130" x2="130" y2="24" stroke="var(--primary, #3b82f6)" stroke-width="2" stroke-opacity="0.85"/>
        </g>
        <g class="lw-pulse">
          <circle cx="172" cy="86" r="4" fill="var(--primary, #3b82f6)"/>
          <circle cx="88" cy="158" r="3" fill="var(--primary, #3b82f6)" opacity="0.75"/>
          <circle cx="130" cy="130" r="6" fill="var(--primary, #3b82f6)"/>
        </g>
      </svg>`;
    }
    return `<svg class="lw-stage-svg" viewBox="0 0 260 260" aria-hidden="true">
      <g class="lw-spin-slow" fill="none" stroke="currentColor">
        <circle cx="130" cy="130" r="102" stroke-width="1.4" stroke-opacity="0.36" stroke-dasharray="3 7"/>
        <circle cx="130" cy="130" r="88" stroke-width="1.6" stroke-opacity="0.55"/>
        <line x1="130" y1="32" x2="130" y2="46" stroke-width="2.2" stroke-opacity="0.7"/>
        <line x1="130" y1="214" x2="130" y2="228" stroke-width="2.2" stroke-opacity="0.7"/>
        <line x1="32" y1="130" x2="46" y2="130" stroke-width="2.2" stroke-opacity="0.7"/>
        <line x1="214" y1="130" x2="228" y2="130" stroke-width="2.2" stroke-opacity="0.7"/>
      </g>
      <g class="lw-needle">
        <polygon points="130,62 140,130 130,144 120,130" fill="var(--primary, #2563eb)" fill-opacity="0.85"/>
        <polygon points="130,198 140,130 130,116 120,130" fill="currentColor" fill-opacity="0.28"/>
        <circle cx="130" cy="130" r="7" fill="var(--card, #ffffff)" stroke="var(--primary, #2563eb)" stroke-width="2.5"/>
      </g>
      <g class="lw-float" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-opacity="0.65">
        <path d="M74 84 Q84 74 94 84 Q104 74 114 84"/>
        <path d="M162 72 Q169 65 176 72 Q183 65 190 72"/>
      </g>
    </svg>`;
  }

  function findExistingLoaderOverlay() {
    return document.querySelector(
      "#lwBootOverlay, #lwLoadingOverlay, #bootOverlay, #loadingOverlay, [data-lw-loader], .lw-boot-overlay, .lw-loading-overlay"
    );
  }

  function showBootLoader() {
    ensureInjectedStyles();
    if (!document.body) return;
    const cache = readLoaderCache();
    let activeStyleKey = String(cache.world_style || "fallback").toLowerCase();
    let stInfo = STYLE_LOADERS[activeStyleKey] || BASIC_FALLBACK_LOADERS[activeStyleKey];
    if (!stInfo) {
      activeStyleKey = pickNextFallbackLoaderKey();
      stInfo = BASIC_FALLBACK_LOADERS[activeStyleKey] || BASIC_FALLBACK_LOADERS.starlight_orbit;
    }
    let customTitle = "";
    try { customTitle = localStorage.getItem(CUSTOM_TITLE_KEY) || ""; } catch (_) {}
    const title = customTitle.trim() || stInfo.titles[Math.floor(Math.random() * stInfo.titles.length)] || "少女祈祷中 · · ·";
    const subTpl = stInfo.subtitles[Math.floor(Math.random() * stInfo.subtitles.length)];
    const subtitle = formatSubtitle(subTpl, cache);

    loaderShownAt = Date.now();
    loaderHidden = false;
    loaderOverlayEl = findExistingLoaderOverlay();
    if (!loaderOverlayEl) {
      loaderOverlayEl = document.createElement("div");
      loaderOverlayEl.id = "lwBootOverlay";
      loaderOverlayEl.className = "lw-boot-overlay";
      document.body.prepend(loaderOverlayEl);
    } else {
      loaderOverlayEl.classList.add("lw-boot-overlay");
      loaderOverlayEl.classList.remove("is-hidden");
      loaderOverlayEl.style.display = "flex";
    }

    loaderOverlayEl.innerHTML = `
      <div class="lw-stage-box">
        <div class="lw-stage-nebula" aria-hidden="true"></div>
        ${buildStageSvgHtml(activeStyleKey)}
      </div>
      <div class="lw-boot-title">${escapeHtml(title)}</div>
      <div class="lw-boot-sub">${escapeHtml(subtitle)}</div>
      <div class="lw-boot-progress-track" aria-hidden="true"><div class="lw-boot-progress-bar"></div></div>
      <div class="lw-boot-badge">${escapeHtml(stInfo.label)} · 给TA的世界</div>
    `;

    if (loaderFailsafeTimer) clearTimeout(loaderFailsafeTimer);
    loaderFailsafeTimer = setTimeout(() => hideBootLoader(true), 12000);
  }

  function hideBootLoader(immediate = false) {
    if (loaderHidden) return;
    loaderHidden = true;
    if (loaderFailsafeTimer) { clearTimeout(loaderFailsafeTimer); loaderFailsafeTimer = null; }
    const el = loaderOverlayEl || findExistingLoaderOverlay();
    if (!el) return;
    const elapsed = Date.now() - loaderShownAt;
    const minVisibleMs = immediate ? 0 : 320;
    const delay = Math.max(0, minVisibleMs - elapsed);
    setTimeout(() => {
      el.classList.add("is-hidden");
      setTimeout(() => { el.style.display = "none"; }, 420);
    }, delay);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getCatalog() {
    const wc = window.wizardCatalog && typeof window.wizardCatalog === "object" ? window.wizardCatalog : null;
    if (wc && wc.wizard) {
      return {
        ...DEFAULT_WIZARD_CATALOG,
        ...wc.wizard,
        carriers: Array.isArray(wc.carriers) && wc.carriers.length ? wc.carriers : DEFAULT_WIZARD_CATALOG.q6_carriers
      };
    }
    return DEFAULT_WIZARD_CATALOG;
  }

  function hasUnsavedDraftChanges() {
    return Boolean(
      window.packDirty ||
      (typeof window.hasUnsavedFormInput === "function" && window.hasUnsavedFormInput()) ||
      window.layoutPreviewPos ||
      window.cityLayoutPreviewMap
    );
  }

  function confirmOverwriteDraft(actionLabel) {
    if (!hasUnsavedDraftChanges()) return true;
    const dirtyForms = (typeof window.getDirtyFormNames === "function") ? window.getDirtyFormNames() : [];
    const extra = dirtyForms.length ? `\n未提交表单：${dirtyForms.join("、")}` : "";
    return confirm(
      `检测到当前画布或表单有尚未保存的修改${extra}。\n\n` +
      `继续执行「${actionLabel}」将会替换当前世界并丢弃这些未保存草稿。\n` +
      `建议先点「取消」返回顶部保存世界包，或点「确定」直接覆盖草稿。`
    );
  }

  // ---------- 首次进入弹窗询问 + 9 步单卡问答向导 ----------

  function shouldPromptFirstTime(packObj) {
    try {
      if (localStorage.getItem(WIZARD_PROMPTED_KEY) === "1") return false;
    } catch (_) {}
    if (!packObj || !packObj.pack_meta) return true;
    const wc = packObj.world_config || {};
    const cities = Array.isArray(wc.cities) ? wc.cities.length : 0;
    const isStarter = packObj.pack_meta.author === "给TA的世界" || packObj.pack_meta.author === "LivingWorld" || cities <= 3;
    return isStarter && !packObj.pack_meta.wizard_completed;
  }

  function markWizardPrompted() {
    try { localStorage.setItem(WIZARD_PROMPTED_KEY, "1"); } catch (_) {}
  }

  function showFirstVisitAskModal() {
    ensureInjectedStyles();
    if (!promptAskEl) {
      promptAskEl = document.createElement("div");
      promptAskEl.className = "lw-modal-backdrop";
      promptAskEl.innerHTML = `
        <div class="lw-ask-card">
          <div style="font-size:17px; font-weight:700; margin-bottom:8px;">欢迎来到「给TA的世界」</div>
          <div style="font-size:13px; color:var(--muted, #64748b); line-height:1.6; margin-bottom:16px;">
            选择题材、安排城市和住所，为 TA 搭建世界地图与居住空间。
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">
            <button type="button" class="primary" id="lwAskStartBtn">✨ 开始定制我的世界</button>
            <button type="button" id="lwAskModernBtn">🏙️ 直接用「现代都市日常」体验</button>
            <button type="button" id="lwAskSkipBtn">跳过，先自己随便看看</button>
          </div>
        </div>
      `;
      document.body.appendChild(promptAskEl);
      promptAskEl.querySelector("#lwAskStartBtn").onclick = () => {
        markWizardPrompted();
        promptAskEl.classList.remove("open");
        promptAskEl.style.display = "none";
        openWizard();
      };
      promptAskEl.querySelector("#lwAskModernBtn").onclick = () => {
        if (!confirmOverwriteDraft("载入现代都市日常体验")) return;
        markWizardPrompted();
        promptAskEl.classList.remove("open");
        promptAskEl.style.display = "none";
        if (typeof window.loadDemoModern === "function") window.loadDemoModern(true);
        if (typeof window.showToast === "function") window.showToast("已载入「现代都市日常」体验模板，随时可重开建世界向导。", "ok");
      };
      promptAskEl.querySelector("#lwAskSkipBtn").onclick = () => {
        markWizardPrompted();
        promptAskEl.classList.remove("open");
        promptAskEl.style.display = "none";
      };
    }
    promptAskEl.style.display = "flex";
    promptAskEl.classList.add("open");
  }

  function ensureWizardModal() {
    ensureInjectedStyles();
    if (wizardModalEl) return wizardModalEl;
    const existing = document.querySelector("#lwWizardModal, #wizardModal");
    if (existing) {
      wizardModalEl = existing;
      wizardModalEl.className = "lw-modal-backdrop";
    } else {
      wizardModalEl = document.createElement("div");
      wizardModalEl.id = "lwWizardModal";
      wizardModalEl.className = "lw-modal-backdrop";
      document.body.appendChild(wizardModalEl);
    }
    wizardModalEl.innerHTML = `
      <div class="lw-wizard-dialog">
        <div class="lw-wiz-head">
          <div>
            <strong id="lwWizHeaderTitle">新建世界向导</strong>
            <span id="lwWizStepBadge" class="tag" style="margin-left:8px;">第 1 / 9 步</span>
          </div>
          <div class="toolbar">
            <button type="button" class="success" id="lwWizDirectGenBtn" title="按当前选择立即生成空间骨架">⚡ 直接生成</button>
            <button type="button" id="lwWizCloseBtn">✕ 关闭</button>
          </div>
        </div>
        <div class="lw-wiz-progress-track"><div id="lwWizProgressFill" class="lw-wiz-progress-fill" style="width:11%"></div></div>
        <div id="lwWizBody" class="lw-wiz-body"></div>
        <div class="lw-wiz-foot">
          <button type="button" id="lwWizPrevBtn">← 上一题</button>
          <span class="hint" id="lwWizFootHint">向导只建立空间骨架与背景简介，世界书由你亲自编写或导入。</span>
          <button type="button" class="primary" id="lwWizNextBtn">下一题 →</button>
        </div>
      </div>
    `;
    wizardModalEl.querySelector("#lwWizCloseBtn").onclick = closeWizard;
    wizardModalEl.querySelector("#lwWizPrevBtn").onclick = () => {
      if (wizardStep > 1) { wizardStep -= 1; renderWizardStep(); }
    };
    wizardModalEl.querySelector("#lwWizNextBtn").onclick = () => {
      if (wizardStep < 9) { wizardStep += 1; renderWizardStep(); }
      else submitWizardGenerate();
    };
    wizardModalEl.querySelector("#lwWizDirectGenBtn").onclick = submitWizardGenerate;
    return wizardModalEl;
  }

  function openWizard() {
    markWizardPrompted();
    ensureWizardModal();
    wizardStep = 1;
    if (presets) resetWizardFlow();
    // 显式覆写可能存在的内联 display:none
    wizardModalEl.style.display = "flex";
    wizardModalEl.classList.add("open");
    renderWizardStep();
  }

  function closeWizard() {
    if (wizardModalEl) {
      wizardModalEl.classList.remove("open");
      wizardModalEl.style.display = "none";
    }
  }

  function renderWizardStep() {
    if (presets) return renderWizardFlow();
    const cat = getCatalog();
    const body = wizardModalEl.querySelector("#lwWizBody");
    const badge = wizardModalEl.querySelector("#lwWizStepBadge");
    const fill = wizardModalEl.querySelector("#lwWizProgressFill");
    const prevBtn = wizardModalEl.querySelector("#lwWizPrevBtn");
    const nextBtn = wizardModalEl.querySelector("#lwWizNextBtn");

    badge.textContent = `第 ${wizardStep} / 9 步`;
    fill.style.width = `${Math.round((wizardStep / 9) * 100)}%`;
    prevBtn.disabled = wizardStep <= 1;
    nextBtn.textContent = wizardStep === 9 ? "✨ 完成并生成世界骨架" : "下一题 →";
    body.innerHTML = "";

    if (wizardStep === 1) {
      body.innerHTML = `
        <div class="lw-wiz-qtitle">Q1. 请选择本次创作模式</div>
        <div class="lw-wiz-qhint">无论选择哪种模式，向导都只生成城市、地形、交通与房屋骨架，不会越俎代庖乱写角色世界书。</div>
        <div class="lw-opt-grid">
          <div class="lw-opt-card ${wizAnswers.creation_mode === "original" ? "active" : ""}" data-mode="original">
            <div class="lw-opt-card-title">🎬 原创世界</div>
            <div class="lw-opt-card-desc">从零构建你与TA的原创世界版图、气候法则与生活载具。</div>
          </div>
          <div class="lw-opt-card ${wizAnswers.creation_mode === "fandom" ? "active" : ""}" data-mode="fandom">
            <div class="lw-opt-card-title">📚 同人世界</div>
            <div class="lw-opt-card-desc">默认按原作世界观与地理基准还原，自动放宽特色交通限制。</div>
          </div>
        </div>
        <div id="lwQ1Fields" style="margin-top:14px;"></div>
      `;
      body.querySelectorAll("[data-mode]").forEach(card => {
        card.onclick = () => {
          wizAnswers.creation_mode = card.getAttribute("data-mode");
          renderWizardStep();
        };
      });
      const fBox = body.querySelector("#lwQ1Fields");
      if (wizAnswers.creation_mode === "fandom") {
        fBox.innerHTML = `
          <label>原作作品名称（必填，用于对齐基础世界观）</label>
          <input id="lwWizFandomWork" placeholder="请输入你想还原的作品全称" value="${escapeHtml(wizAnswers.fandom_work)}" />
          <label>可选粘贴百科/设定参考文本（仅用于汇总世界简介，不写世界书）</label>
          <textarea id="lwWizFandomRef" rows="3" placeholder="可选：粘贴一段地理、势力或交通方式参考文本">${escapeHtml(wizAnswers.fandom_ref)}</textarea>
          <div class="row" style="margin-top:6px;">
            <div><label>世界展示名（留空自动生成）</label><input id="lwWizWorldName" placeholder="例如：专属旅居世界" value="${escapeHtml(wizAnswers.world_name)}" /></div>
            <div><label>住所名称（可选）</label><input id="lwWizBaseName" placeholder="例如：移动营地 / 温馨小屋" value="${escapeHtml(wizAnswers.base_name)}" /></div>
            <div><label>TA 的称呼/名字（可选）</label><input id="lwWizCharName" placeholder="可选" value="${escapeHtml(wizAnswers.character_name)}" /></div>
          </div>
        `;
        fBox.querySelector("#lwWizFandomWork").oninput = (e) => { wizAnswers.fandom_work = e.target.value; };
        fBox.querySelector("#lwWizFandomRef").oninput = (e) => { wizAnswers.fandom_ref = e.target.value; };
      } else {
        fBox.innerHTML = `
          <div class="row">
            <div><label>世界名称（可选）</label><input id="lwWizWorldName" placeholder="例如：晴风群岛" value="${escapeHtml(wizAnswers.world_name)}" /></div>
            <div><label>住所名称（可选）</label><input id="lwWizBaseName" placeholder="例如：晴窗公寓 / 微风号" value="${escapeHtml(wizAnswers.base_name)}" /></div>
            <div><label>TA 的称呼/名字（可选）</label><input id="lwWizCharName" placeholder="可选" value="${escapeHtml(wizAnswers.character_name)}" /></div>
          </div>
        `;
      }
      fBox.querySelector("#lwWizWorldName").oninput = (e) => { wizAnswers.world_name = e.target.value; };
      fBox.querySelector("#lwWizBaseName").oninput = (e) => { wizAnswers.base_name = e.target.value; };
      fBox.querySelector("#lwWizCharName").oninput = (e) => { wizAnswers.character_name = e.target.value; };
      return;
    }

    if (wizardStep === 2) {
      body.innerHTML = `
        <div class="lw-wiz-qtitle">Q2. 请选择世界的题材与纪元</div>
        <div class="lw-wiz-qhint">选择后，下一题将自动展开该题材的专属设定卡，外出称谓与加载舞台特效也会随题材切换。</div>
        <div class="lw-opt-grid"></div>
      `;
      const grid = body.querySelector(".lw-opt-grid");
      cat.q2_eras.forEach(item => {
        const card = document.createElement("div");
        card.className = "lw-opt-card" + (wizAnswers.era === item.id ? " active" : "");
        card.innerHTML = `<div class="lw-opt-card-title">${escapeHtml(item.label)}</div><div class="lw-opt-card-desc">${escapeHtml(item.desc || "")}</div>`;
        card.onclick = () => {
          wizAnswers.era = item.id;
          if (!geographyChosen) wizAnswers.geography = item.id === "steam" ? "sky_islands" : item.id === "scifi" ? "deep_space" : "coastal_archipelago";
          if (item.id === "ancient" || item.id === "xianxia") wizAnswers.carrier = "courtyard";
          else if (item.id === "steam" || item.id === "fantasy") wizAnswers.carrier = "airship";
          else if (item.id === "scifi") wizAnswers.carrier = "carrier";
          else if (item.id === "wasteland") wizAnswers.carrier = "rv";
          else wizAnswers.carrier = "apartment";
          renderWizardStep();
        };
        grid.appendChild(card);
      });
      const eraLabel = document.createElement("label");
      eraLabel.textContent = "自定义纪年（可选，例如星历 342 年）";
      const eraInput = document.createElement("input");
      eraInput.maxLength = 80;
      eraInput.value = wizAnswers.era_label;
      eraInput.oninput = () => { wizAnswers.era_label = eraInput.value; };
      eraLabel.appendChild(eraInput);
      body.appendChild(eraLabel);
      return;
    }

    if (wizardStep === 3) {
      const eraObj = cat.q2_eras.find(e => e.id === wizAnswers.era) || cat.q2_eras[0];
      const questions = (cat.q3_era_specific && cat.q3_era_specific[wizAnswers.era]) || cat.q3_era_specific.modern;
      body.innerHTML = `
        <div class="lw-wiz-qtitle">Q3. 【${escapeHtml(eraObj.label)}】专属背景细化</div>
        <div class="lw-wiz-qhint">点击高频预设标签快速点选；选择「🚫 不涉及」会将该项加入负向避讳清单，确保绝不乱塞不想要的设定；也可自行补充手填。</div>
      `;
      questions.forEach(q => {
        const block = document.createElement("div");
        block.className = "lw-q3-block";
        const curArr = Array.isArray(wizAnswers.era_details[q.key]) ? wizAnswers.era_details[q.key] : [];
        const isExcluded = Boolean(wizAnswers.era_excluded[q.key]);
        const customVal = String(wizAnswers.era_custom[q.key] || "");

        const title = document.createElement("div");
        title.style.fontWeight = "700";
        title.style.fontSize = "13.5px";
        title.textContent = q.title;
        block.appendChild(title);

        const chipRow = document.createElement("div");
        chipRow.className = "lw-chip-row";

        q.presets.forEach(p => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "lw-chip-btn" + (!isExcluded && curArr.includes(p) ? " active" : "");
          btn.textContent = p;
          btn.onclick = () => {
            wizAnswers.era_excluded[q.key] = false;
            const set = new Set(Array.isArray(wizAnswers.era_details[q.key]) ? wizAnswers.era_details[q.key] : []);
            if (set.has(p)) set.delete(p); else set.add(p);
            wizAnswers.era_details[q.key] = Array.from(set);
            renderWizardStep();
          };
          chipRow.appendChild(btn);
        });

        const exclBtn = document.createElement("button");
        exclBtn.type = "button";
        exclBtn.className = "lw-chip-btn exclude" + (isExcluded ? " active" : "");
        exclBtn.textContent = "🚫 不涉及";
        exclBtn.onclick = () => {
          wizAnswers.era_excluded[q.key] = !isExcluded;
          if (wizAnswers.era_excluded[q.key]) {
            wizAnswers.era_details[q.key] = ["不涉及"];
            wizAnswers.era_custom[q.key] = "";
          } else {
            wizAnswers.era_details[q.key] = [];
          }
          renderWizardStep();
        };
        chipRow.appendChild(exclBtn);
        block.appendChild(chipRow);

        const custInput = document.createElement("input");
        custInput.style.marginTop = "8px";
        custInput.placeholder = `✏️ 自定义补充「${q.title}」（可选）`;
        custInput.value = customVal;
        custInput.disabled = isExcluded;
        custInput.oninput = (e) => { wizAnswers.era_custom[q.key] = e.target.value; };
        block.appendChild(custInput);
        body.appendChild(block);
      });
      return;
    }

    if (wizardStep === 4) {
      return renderSimpleCardChoice(body, "Q4. 请选择大板块与核心地貌", "决定世界大地图的地形基底与水系风格（含云海飞瀑与深空星海特殊生态）。", cat.q4_geography, "geography");
    }
    if (wizardStep === 5) {
      return renderSimpleCardChoice(body, "Q5. 初始气候与全球季节法则", "开启四季法则后，地图植被与山峰将随真实月份自动换上春夏秋冬皮肤。", cat.q5_climate, "climate");
    }
    if (wizardStep === 6) {
      body.innerHTML = `
        <div class="lw-wiz-qtitle">Q6. 住所模式、载体形态与内部风格</div>
        <div class="lw-wiz-qhint">选择你们居住或旅居的载体形态，内部拼合工坊将自动按载体轮廓、入户门/楼梯与动静隔离生成平面图。</div>
        <div style="display:flex; gap:8px; margin-bottom:10px;">
          <button type="button" class="lw-chip-btn ${wizAnswers.floor_style === "grid" ? "active" : ""}" data-fstyle="grid">📐 方正序格</button>
          <button type="button" class="lw-chip-btn ${wizAnswers.floor_style === "organic" ? "active" : ""}" data-fstyle="organic">🌿 曲径通廊</button>
        </div>
        <div class="lw-opt-grid"></div>
      `;
      body.querySelectorAll("[data-fstyle]").forEach(b => {
        b.onclick = () => { wizAnswers.floor_style = b.getAttribute("data-fstyle"); renderWizardStep(); };
      });
      const grid = body.querySelector(".lw-opt-grid");
      cat.q6_carriers.forEach(c => {
        const card = document.createElement("div");
        card.className = "lw-opt-card" + (wizAnswers.carrier === c.id ? " active" : "");
        card.innerHTML = `<div class="lw-opt-card-title">${escapeHtml(c.label)}</div>`;
        card.onclick = () => { wizAnswers.carrier = c.id; renderWizardStep(); };
        grid.appendChild(card);
      });
      return;
    }
    if (wizardStep === 7) {
      return renderSimpleCardChoice(body, "Q7. 请选择日常活动与远行版图范围", "影响初始生成的城市数量与跨城旅途节奏。", cat.q7_scope, "scope");
    }
    if (wizardStep === 8) {
      return renderSimpleCardChoice(body, "Q8. 海陆空主导交通方式", "决定航线网络偏好，后续仍可在地图页自由增删并自动识别沿途地形。", cat.q8_transport, "transport");
    }
    if (wizardStep === 9) {
      body.innerHTML = `
        <div class="lw-wiz-qtitle">Q9. 叙事基调与避讳清单</div>
        <div class="lw-wiz-qhint">确认整体氛围基调与不想出现的要素；点击生成后将自动汇总为「世界背景介绍」，可随时在地图页修改。</div>
        <div class="lw-opt-grid" id="lwQ9Tones"></div>
        <div style="margin-top:14px;">
          <label>避讳关键词清单（点击快速添加，或逗号分隔手填）</label>
          <div class="lw-chip-row" id="lwQ9AvoidChips"></div>
          <input id="lwQ9AvoidInput" style="margin-top:8px;" placeholder="例如：高强度虐心, 强行冲突" value="${escapeHtml(wizAnswers.avoid_list.join(", "))}" />
        </div>
      `;
      const toneGrid = body.querySelector("#lwQ9Tones");
      cat.q9_tones.forEach(t => {
        const card = document.createElement("div");
        card.className = "lw-opt-card" + (wizAnswers.tone === t.id ? " active" : "");
        card.innerHTML = `<div class="lw-opt-card-title">${escapeHtml(t.label)}</div>`;
        card.onclick = () => { wizAnswers.tone = t.id; renderWizardStep(); };
        toneGrid.appendChild(card);
      });
      const avoidRow = body.querySelector("#lwQ9AvoidChips");
      cat.avoid_presets.forEach(ap => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "lw-chip-btn exclude" + (wizAnswers.avoid_list.includes(ap) ? " active" : "");
        b.textContent = ap;
        b.onclick = () => {
          const s = new Set(wizAnswers.avoid_list);
          if (s.has(ap)) s.delete(ap); else s.add(ap);
          wizAnswers.avoid_list = Array.from(s);
          renderWizardStep();
        };
        avoidRow.appendChild(b);
      });
      body.querySelector("#lwQ9AvoidInput").oninput = (e) => {
        wizAnswers.avoid_list = String(e.target.value || "").split(/[,，\r\n]+/).map(s => s.trim()).filter(Boolean);
      };
    }
  }

  function renderSimpleCardChoice(body, title, hint, options, answerKey) {
    body.innerHTML = `
      <div class="lw-wiz-qtitle">${escapeHtml(title)}</div>
      <div class="lw-wiz-qhint">${escapeHtml(hint)}</div>
      <div class="lw-opt-grid"></div>
    `;
    const grid = body.querySelector(".lw-opt-grid");
    options.forEach(opt => {
      const card = document.createElement("div");
      card.className = "lw-opt-card" + (wizAnswers[answerKey] === opt.id ? " active" : "");
      card.innerHTML = `<div class="lw-opt-card-title">${escapeHtml(opt.label)}</div>`;
      if (wizardStep === 4) card.addEventListener("click", () => { geographyChosen = true; });
      card.onclick = () => { wizAnswers[answerKey] = opt.id; renderWizardStep(); };
      grid.appendChild(card);
    });
  }

  function buildPayloadAnswers() {
    const mergedDetails = {};
    Object.keys(wizAnswers.era_details).forEach(k => {
      if (wizAnswers.era_excluded[k]) return;
      const arr = [...(wizAnswers.era_details[k] || [])];
      const cust = String(wizAnswers.era_custom[k] || "").trim();
      if (cust) arr.push(cust);
      if (arr.length) mergedDetails[k] = arr;
    });
    const extraAvoid = [];
    Object.entries(wizAnswers.era_excluded).forEach(([k, flag]) => {
      if (flag) extraAvoid.push(`不涉及${k}`);
    });
    return {
      creation_mode: wizAnswers.creation_mode,
      world_name: wizAnswers.world_name,
      fandom_work: wizAnswers.fandom_work,
      fandom_ref: wizAnswers.fandom_ref,
      base_name: wizAnswers.base_name,
      character_name: wizAnswers.character_name,
      era: wizAnswers.era,
      era_label: wizAnswers.era_label.trim(),
      era_details: mergedDetails,
      geography: wizAnswers.geography,
      climate: wizAnswers.climate,
      carrier: wizAnswers.carrier,
      floor_style: wizAnswers.floor_style,
      scope: wizAnswers.scope,
      transport: wizAnswers.transport,
      tone: wizAnswers.tone,
      avoid_list: [...new Set([...(wizAnswers.avoid_list || []), ...extraAvoid])]
    };
  }

  function prepareMapDraft(packObj, mode, answers = {}) {
    if (mode !== "preserve" && mode !== "relayout") return packObj;
    if (!packObj?.pack_meta || !packObj.world_config) return packObj;
    const profile = readMapProfile(packObj, answers);
    const meta = { ...packObj.pack_meta };
    for (const [field, value] of Object.entries(profile)) {
      if (value) meta[field] = value;
    }
    if (answers.era_label) meta.calendar_mode = "era";
    if (answers.era) meta.wizard_completed = true;
    const result = { ...packObj, pack_meta: meta };
    if (mode !== "relayout") return result;

    const config = packObj.world_config;
    const cities = Array.isArray(config.cities) ? config.cities : [];
    if (!cities.length) return result;
    const dims = typeof window.getMapWorldSize === "function" ? window.getMapWorldSize(meta) : { w: 2400, h: 1500 };
    const biome = profile.geography === "sky_islands" ? "cloud_sea" : profile.geography === "deep_space" ? "deep_space" : "normal";
    const seed = String(meta.terrain_seed || "").trim() || `${meta.name || "world"}:${meta.map_width || 2400}:${meta.map_height || 1500}`;
    // 使用待排布世界包自己的种子、尺寸和笔迹，地形采样不依赖地图面板是否可见。
    const terrain = biome === "normal" ? window.LivingWorldStudioMapEngine?.buildTerrainForPack?.(result, dims) : null;
    if (biome === "normal" && !terrain) throw new Error("地形引擎未就绪，无法按地理条件重新排布城市。");
    const landmarks = window.LivingWorldTerrain?.sampleWorldLandmarks?.(terrain || { dims, seed }, biome) || [];
    const site = (points) => points.reduce((center, [x, y]) => ({ x: center.x + x / points.length, y: center.y + y / points.length }), { x: 0, y: 0 });
    const existing = Array.isArray(config.world_terrains) ? config.world_terrains : [];
    const existingById = new Map(existing.filter(Boolean).map(t => [t.id, t]));
    const water = [...existing, ...landmarks].filter(t => ["ocean", "river", "lake"].includes(t?.kind) && Array.isArray(t.points));
    const waterSegments = water.flatMap(feature => {
      const { points, kind } = feature;
      const count = Math.max(0, points.length - (feature.shape === "polygon" ? 0 : 1));
      return Array.from({ length: count }, (_, i) => {
        const a = points[i], b = points[(i + 1) % points.length];
        if (!Array.isArray(a) || !Array.isArray(b) || ![a[0], a[1], b[0], b[1]].every(Number.isFinite)) return null;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        return { kind, x: a[0], y: a[1], dx, dy, lengthSquared: dx * dx + dy * dy || 1 };
      }).filter(Boolean);
    });
    const candidates = biome !== "normal" ? landmarks.map(t => existingById.get(t.id) || t)
      .filter(t => Array.isArray(t.points) && t.points.length >= 3 && t.points.every(p =>
        Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])))
      .map(t => ({ ...site(t.points), altitude: 0.18, coast: 0, river: 0, slope: 0 })) : [];
    if (biome === "normal") {
      const { columns, rows, values, seaLevel, coastDistance } = terrain;
      const floodedAreas = [...(terrain.lakes || []).map(lake => lake.map(([x, y]) => [x * dims.w, y * dims.h])),
        ...existing.filter(t => t && ["ocean", "lake"].includes(t.kind) && t.shape === "polygon" &&
          Array.isArray(t.points) && t.points.length >= 3 && t.points.every(p =>
            Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))).map(t => t.points)];
      for (let row = 3; row < rows - 3; row += 2) {
        for (let col = 3; col < columns - 3; col += 2) {
          const nx = col / (columns - 1), ny = row / (rows - 1);
          const x = nx * dims.w, y = ny * dims.h, index = row * columns + col;
          const altitude = values[index] - seaLevel;
          if (altitude < 0.025) continue;
          if (floodedAreas.some(points => {
            let inside = false;
            for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
              const [ax, ay] = points[i], [bx, by] = points[j];
              if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
            }
            return inside;
          })) continue;
          const slope = Math.hypot(values[index + 1] - values[index - 1], values[index + columns] - values[index - columns]);
          const distances = { ocean: Infinity, river: Infinity, lake: Infinity };
          for (const segment of waterSegments) {
            const dx = x - segment.x, dy = y - segment.y;
            const fraction = Math.max(0, Math.min(1, (dx * segment.dx + dy * segment.dy) / segment.lengthSquared));
            const distance = Math.hypot(dx - segment.dx * fraction, dy - segment.dy * fraction);
            distances[segment.kind] = Math.min(distances[segment.kind], distance / dims.h);
          }
          candidates.push({ x, y, altitude, slope, coast: Math.min(coastDistance[index] * 0.025, distances.ocean, 0.4),
            river: Math.min(distances.river, distances.lake, 0.4) });
        }
      }
    }

    const placed = cities.filter(city => city.locked && !answers.era && city.pos).map(city => city.pos);
    const regions = [...new Set(cities.map(city => String(city.region || "")))];
    const relocated = cities.map((city, index) => {
      if (city.locked && !answers.era && city.pos) return city;
      const region = regions.indexOf(String(city.region || ""));
      const angle = region * 2.4 + 0.6;
      const targetX = 0.5 + 0.27 * Math.cos(angle), targetY = 0.5 + 0.27 * Math.sin(angle);
      const coast = /coast|海|港|湾|岛/i.test(`${city.climate || ""} ${city.name || ""}`) || answers.transport === "sea";
      const valley = /rainy|河|渡|溪|谷/i.test(`${city.climate || ""} ${city.name || ""}`);
      const foothill = /alpine|山|岭|峰/i.test(`${city.climate || ""} ${city.name || ""}`);
      let choice = null, bestScore = -Infinity;
      let closestFit = null, widestGap = 0;
      for (const candidate of candidates) {
        const gap = placed.reduce((min, p) => Math.min(min, Math.hypot((p.x - candidate.x) / dims.w, (p.y - candidate.y) / dims.h)), 1);
        // 可用陆地狭窄时，优先缩小城距，避免回落到旧的海上坐标。
        if (gap > widestGap) {
          closestFit = candidate;
          widestGap = gap;
        }
        if (gap < Math.min(0.095, 0.48 / Math.sqrt(cities.length))) continue;
        const location = Math.hypot(candidate.x / dims.w - targetX, candidate.y / dims.h - targetY);
        const terrainScore = biome !== "normal" ? 0 : coast ? -3.2 * candidate.coast - candidate.altitude
          : valley ? -2.3 * candidate.river - candidate.altitude : -2.4 * Math.abs(candidate.altitude - (foothill ? 0.21 : 0.11));
        const score = terrainScore - 1.4 * location - 2 * candidate.slope + Math.min(gap, 0.25) * 2;
        if (score > bestScore) { choice = candidate; bestScore = score; }
      }
      if (biome === "normal" && !choice) choice = closestFit;
      if (!choice) {
        if (city.pos) { placed.push(city.pos); return city; }
        const bearing = index * 2.39996, radius = 0.30 * Math.sqrt((index + 1) / cities.length);
        choice = { x: dims.w * (0.5 + radius * Math.cos(bearing)), y: dims.h * (0.5 + radius * Math.sin(bearing)) };
      }
      const pos = { x: Math.round(choice.x * 10) / 10, y: Math.round(choice.y * 10) / 10 };
      placed.push(pos);
      return { ...city, pos };
    });
    const routes = Array.isArray(config.routes) ? config.routes : [];
    let nextRoutes = routes;
    if (answers.era && !routes.length && relocated.length > 1) {
      const links = relocated.map(() => []);
      for (let from = 0; from < relocated.length; from += 1) {
        for (let to = from + 1; to < relocated.length; to += 1) {
          const a = relocated[from].pos, b = relocated[to].pos;
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          let routeType = answers.transport === "sea" ? "sea" : "land";
          let cost = distance;
          if (biome !== "normal" || answers.transport === "air") {
            routeType = "air";
          } else {
            let wet = 0;
            const steps = Math.max(8, Math.ceil(distance / 20));
            for (let step = 1; step < steps; step += 1) {
              const x = Math.round((a.x + (b.x - a.x) * step / steps) / dims.w * (terrain.columns - 1));
              const y = Math.round((a.y + (b.y - a.y) * step / steps) / dims.h * (terrain.rows - 1));
              if (terrain.values[y * terrain.columns + x] < terrain.seaLevel) wet += 1;
            }
            const waterShare = wet / (steps - 1);
            if (answers.transport === "mixed" && waterShare >= 0.22) routeType = "sea";
            cost *= routeType === "sea" ? 1 + (1 - waterShare) * 1.5 : 1 + waterShare * 4;
          }
          links[from].push({ to, cost, routeType });
          links[to].push({ to: from, cost, routeType });
        }
      }
      const linked = new Set([0]);
      nextRoutes = [];
      while (linked.size < relocated.length) {
        let best = null;
        for (const from of linked) {
          for (const link of links[from]) {
            if (linked.has(link.to)) continue;
            if (!best || link.cost < best.cost) best = { ...link, from };
          }
        }
        nextRoutes.push({ from: relocated[best.from].name, to: relocated[best.to].name, days: [1, 2], one_way: false, route_type: best.routeType });
        linked.add(best.to);
      }
    }
    return { ...result, world_config: { ...config, cities: relocated, routes: nextRoutes,
      world_terrains: [...existing, ...landmarks.filter(t => !existingById.has(t.id))] } };
  }

  function chooseImportLayout(packObj) {
    if (!packObj?.world_config?.cities?.length) return Promise.resolve("preserve");
    const dialog = document.createElement("dialog");
    dialog.className = "lw-ask-card";
    dialog.setAttribute("aria-labelledby", "lwImportLayoutTitle");
    dialog.innerHTML = `
      <form method="dialog" style="display:grid; gap:10px;">
        <strong id="lwImportLayoutTitle">如何导入世界地图？</strong>
        <button type="submit" value="preserve">保留世界包原坐标</button>
        <button type="submit" value="relayout">按大区与地貌重新排布</button>
        <small>重新排布会保留锁定城市、原有城市资料与航线设置。</small>
        <button type="submit" value="cancel" autofocus>取消导入</button>
      </form>`;
    document.body.appendChild(dialog);
    return new Promise(resolve => {
      dialog.addEventListener("close", () => {
        const choice = dialog.returnValue;
        dialog.remove();
        resolve(choice === "preserve" || choice === "relayout" ? choice : null);
      }, { once: true });
      dialog.showModal();
    });
  }


  const presets = window.LivingWorldWizardPresets;
  let flowDraft;
  let flowStep = "mode";
  let flowAiRequest = 0;
  let flowPreview = null;
  let flowNotice = "";

  function resetWizardFlow() {
    flowDraft = {
      mode: "original", route: "restore", theme: "modern", details: Object.create(null),
      world_name: "", base_name: "", character_name: "", fandom_work: "", fandom_ref: "",
      lookup: true, scope: "world", outland: false, outland_text: "", cast: "rumor",
      plans: Object.create(null), allow_mobile: false, scale: 3, start_mode: "home"
    };
    flowStep = "mode";
    flowPreview = null;
    flowNotice = "";
    flowAiRequest += 1;
  }

  const cleanWizardText = (value, length = 80) => String(value ?? "").trim().slice(0, length);
  const wizardNames = value => [...new Set(String(value || "").split(/[,，、\n]+/).map(item => cleanWizardText(item)).filter(Boolean))];
  const currentTheme = () => presets.themes.find(theme => theme.id === flowDraft.theme) || presets.themes[0];
  const currentDetails = () => flowDraft.details[flowDraft.theme] ||= {};
  const culturalKey = () => flowDraft.theme === "ancient" ? "ancient_" + (currentDetails().culture || "east") : flowDraft.theme;
  const isRestoreFlow = () => flowDraft.mode === "fandom" && flowDraft.route === "restore";
  const realityMode = () => ["modern", "ancient", "future"].includes(flowDraft.theme) && currentDetails().reality === "real";

  function wizardSteps() {
    if (isRestoreFlow()) return ["mode", "canon", "preview"];
    return ["mode", "theme", ...presets.themePages[flowDraft.theme].map((_, index) => "detail_" + index), "map", "climate", "nations", "home"];
  }

  function wizardNode(parent, tag, value = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = value;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function wizardButton(parent, label, action, className = "") {
    const button = wizardNode(parent, "button", label, className);
    button.type = "button";
    button.onclick = action;
    return button;
  }

  function invalidateWizardIdeas() {
    flowAiRequest += 1;
    flowNotice = "";
  }

  function wizardInput(parent, label, value, update, settings = {}) {
    const group = wizardNode(parent, "label", label);
    const input = wizardNode(group, settings.multiline ? "textarea" : "input");
    if (settings.multiline) input.rows = 2;
    if (settings.number) {
      input.type = "number";
      input.min = String(settings.min ?? 0);
      input.max = String(settings.max);
    } else {
      input.maxLength = settings.max ?? 80;
    }
    input.value = value ?? "";
    input.oninput = () => {
      if (!settings.number) {
        invalidateWizardIdeas();
        update(input.value);
        wizardModalEl?.querySelector("#lwWizBody > [role=status]")?.remove();
      }
    };
    if (settings.number) input.onchange = () => {
      const value = Math.floor(Number(input.value) || 0);
      invalidateWizardIdeas();
      update(Math.max(Number(input.min), Math.min(Number(input.max), value)));
      renderWizardFlow();
    };
    return input;
  }

  function wizardChoices(parent, label, options, value, update, { multiple = false, grid = "" } = {}) {
    if (label) wizardNode(parent, "div", label, "lw-wiz-qtitle");
    const list = wizardNode(parent, "div", "", grid || "lw-chip-row");
    options.forEach(([id, name]) => {
      const selected = multiple ? (value || []).includes(id) : value === id;
      const button = wizardButton(list, name, () => {
        invalidateWizardIdeas();
        const next = multiple ? (selected ? value.filter(item => item !== id) : [...(value || []), id]) : id;
        update(next);
        renderWizardFlow();
      }, (grid ? "lw-opt-card" : "lw-chip-btn") + (selected ? " active" : ""));
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function wizardToggle(parent, label, value, update) {
    wizardChoices(parent, label, [[true, "开启"], [false, "关闭"]], value, update);
  }

  function wizardFold(parent, label, build) {
    const fold = wizardNode(parent, "details");
    wizardNode(fold, "summary", label);
    build(fold);
  }

  function wizardFiltered(parent, label, options, preferred, selected, update, foldLabel = "显示其他跨题材选项") {
    const visible = options.filter(row => flowDraft.theme === "custom" || preferred(row) || row[0] === selected);
    const hidden = options.filter(row => !visible.includes(row));
    wizardChoices(parent, label, visible, selected, update);
    if (hidden.length) wizardFold(parent, foldLabel, fold => wizardChoices(fold, "", hidden, selected, update));
  }

  function activePlate() {
    return presets.plates.find(row => row[0] === flowDraft.plate)
      || presets.plates.find(row => row[3].includes(flowDraft.theme)) || presets.plates[0];
  }

  function mapTags() {
    const geography = activePlate()[2];
    if (geography === "deep_space") return ["space", flowDraft.theme, culturalKey()];
    if (geography === "sky_islands") return ["sky", flowDraft.theme, culturalKey()];
    return [flowDraft.theme, culturalKey(), ...(geography === "coastal_archipelago" ? ["coast"] : [])];
  }

  function activeClimate() {
    const special = activePlate()[2] === "deep_space" ? "space" : activePlate()[2] === "sky_islands" ? "sky" : "";
    return presets.climates.find(row => row[0] === flowDraft.climate)
      || presets.climates.find(row => row[2].includes(special)) || presets.climates[0];
  }

  function activeTransport() {
    const special = activePlate()[2] === "deep_space" ? "space" : activePlate()[2] === "sky_islands" ? "sky" : "";
    return presets.transport.find(row => row[0] === flowDraft.transport)
      || presets.transport.find(row => row[3].includes(special))
      || presets.transport.find(row => row[3].includes(culturalKey())) || presets.transport.at(-1);
  }

  function activeCarrier() {
    const explicit = presets.carriers.find(row => row[0] === flowDraft.carrier);
    if (explicit) return explicit;
    const suitable = presets.carriers.filter(row => row[3].includes(culturalKey()));
    const identity = currentDetails().occupation_custom || currentDetails().occupation || "";
    if (/领航|飞艇|车队|驿卒|航海|旅人/.test(identity)) {
      return suitable.find(row => row[2]) || suitable[0] || presets.carriers[0];
    }
    return suitable[0] || presets.carriers[0];
  }

  function draftNations() {
    return flowDraft.plans[flowDraft.theme] ||= [{ name: "", count: 3, mobile_count: 0, cities: [] }];
  }

  function buildWizardPlan() {
    const detail = currentDetails();
    const names = presets.cityNames[culturalKey()] || presets.cityNames.custom;
    const explicit = wizardNames(flowDraft.real_cities);
    const anchors = detail.historical_anchor || [];
    const realPool = flowDraft.theme === "ancient"
      ? [...new Set((anchors.length ? anchors : [detail.culture === "west" ? "神圣罗马帝国" : "唐宋明"])
        .flatMap(anchor => presets.realCities.ancient[anchor] || []))]
      : presets.realCities.modern[detail.culture] || presets.realCities.modern["跨文化"];
    const groups = realityMode()
      ? [{ name: cleanWizardText(detail.historical_anchor_custom || (anchors.length ? anchors.join(" / ") : detail.culture)) || "现实大区",
        count: explicit.length || flowDraft.scale, cities: (explicit.length ? explicit : realPool).map(name => ({ name })) }]
      : draftNations();
    const usedCities = new Set();
    const usedNations = new Set();

    function unique(base, used) {
      let name = base;
      let suffix = 2;
      while (used.has(name)) name = base.slice(0, 74) + " " + suffix++;
      used.add(name);
      return name;
    }

    return groups.map((group, groupIndex) => {
      const name = unique(cleanWizardText(group.name) || "第 " + (groupIndex + 1) + " 大区", usedNations);
      const count = Math.min(realityMode() ? 60 : 15, Math.max(1, group.count || group.cities.length));
      const mobileCount = flowDraft.allow_mobile ? Math.min(count, group.mobile_count || 0) : 0;
      const flagged = group.cities.map((city, index) => city.is_mobile && index < count ? index : -1).filter(index => index >= 0);
      const movable = new Set([...new Set([...flagged, ...Array.from({ length: count }, (_, index) => index)])].slice(0, mobileCount));
      const cities = Array.from({ length: count }, (_, index) => {
        const city = group.cities[index] || {};
        const defaultName = names[index % names.length] + (index >= names.length || groupIndex ? " " + (groupIndex + 1) + "-" + (index + 1) : "");
        return { ...city, name: unique(cleanWizardText(city.name) || defaultName, usedCities), is_mobile: movable.has(index) };
      });
      return { name, cities };
    });
  }

  function wizardPosition(plan, carrier) {
    const cities = plan.flatMap(country => country.cities);
    const city = cleanWizardText(flowDraft.custom_start) || (cities.some(row => row.name === flowDraft.start_city) ? flowDraft.start_city : cities[0]?.name);
    const state = !carrier[2] && ["docked", "in_transit"].includes(flowDraft.start_mode) ? "home" : flowDraft.start_mode;
    const next = state === "in_transit" ? cities.find(row => row.name === flowDraft.next_city && row.name !== city)?.name
      || cities.find(row => row.name !== city)?.name : "";
    return { city, state: state === "in_transit" && !next ? "docked" : state, ...(next ? { next_city: next } : {}) };
  }

  function wizardAnswersV2() {
    const theme = currentTheme();
    const details = currentDetails();
    const climate = activeClimate();
    const transport = activeTransport();
    const carrier = activeCarrier();
    const plan = buildWizardPlan();
    const plate = activePlate();
    const era = theme.id === "fantasy" && details.fantasy_style === "steam" ? "steam" : theme.legacy;
    const visibleDetails = presets.themePages[theme.id].flatMap(page => page[1]).concat(presets.societyFields)
      .filter(field => isVisibleWizardField(field, details));
    const eraDetails = {};
    visibleDetails.forEach(field => {
      const values = Array.isArray(details[field.key]) ? details[field.key] : [details[field.key]];
      const choices = wizardFieldOptions(field);
      const labels = values.filter(Boolean).map(value => choices?.find(row => row[0] === value)?.[1] || value);
      if (field.custom && details[field.key + "_custom"]) {
        const custom = details[field.key + "_custom"];
        labels.push(...(field.multiple ? wizardNames(custom) : [custom]));
      }
      if (labels.length) eraDetails[field.label] = labels;
    });
    const intro = cleanWizardText(flowDraft.world_intro, 1200);
    const factions = wizardNames(details.faction_names ?? flowDraft.factions);
    const start = wizardPosition(plan, carrier);
    return {
      creation_mode: flowDraft.mode,
      fandom_route: flowDraft.mode === "fandom" ? flowDraft.route : "",
      fandom_work: flowDraft.mode === "fandom" ? cleanWizardText(flowDraft.fandom_work, 120) : "",
      fandom_ref: flowDraft.mode === "fandom" ? cleanWizardText(flowDraft.fandom_ref, 1500) : "",
      fandom_stage: isRestoreFlow() ? cleanWizardText(flowDraft.fandom_stage) : "",
      fandom_cast: isRestoreFlow() ? flowDraft.cast : "",
      world_name: cleanWizardText(flowDraft.world_name),
      base_name: cleanWizardText(flowDraft.base_name),
      character_name: cleanWizardText(flowDraft.character_name),
      theme: theme.id,
      era,
      era_label: cleanWizardText(details.year || details.historical_anchor_custom),
      era_details: eraDetails,
      geography: plate[2],
      plate_shape: plate[0],
      geology: Object.fromEntries(presets.geology.map(([key]) => [key, flowDraft[key] || "standard"])),
      climate: climate[3] || climate[0],
      climate_law: climate[0],
      transport: transport[2],
      primary_transport: transport[0],
      carrier: carrier[4] || carrier[0],
      carrier_preset: carrier[0],
      floor_style: flowDraft.floor_style || "grid",
      scope: plan.flatMap(group => group.cities).length <= 3 ? "local_daily" : "regional_cruise",
      tone: details.tone || "cozy",
      art_style_tpl: flowDraft.art_style_tpl || (plate[2] === "deep_space" ? "stellaris_stars" : plate[2] === "sky_islands" ? "cloud_sky_islands" : theme.id === "modern" || theme.id === "future" ? "modern_hd_3d" : "retro_fantasy_hand_drawn"),
      residence_art_style_tpl: flowDraft.residence_art_style_tpl || "",
      view_scope: flowDraft.scope,
      outland_realms: flowDraft.scope === "regional" && flowDraft.outland ? parseOutlandRumors() : [],
      allow_mobile_cities: flowDraft.allow_mobile,
      nations: plan,
      danger_level: details.danger_level || "peaceful",
      initial_position: start,
      character_occupation: cleanWizardText(details.occupation_custom || details.occupation),
      world_intro: intro,
      factions,
      background_characters: flowDraft.mode === "fandom" ? flowDraft.background_characters || [] : [],
      note: cleanWizardText(flowDraft.note, 240)
    };
  }

  function parseOutlandRumors() {
    return String(flowDraft.outland_text || "").split(/[\n,，]+/).map(line => {
      const [name, ...description] = line.split(/[:：]/);
      return { name: cleanWizardText(name), hint: cleanWizardText(description.join("："), 240) };
    }).filter((item, index, all) => item.name && all.findIndex(other => other.name === item.name) === index).slice(0, 12);
  }

  function isVisibleWizardField(field, details) {
    return !field.when || [field.when].flat().every(({ key, values }) => values.includes(details[key] ?? wizardDefault(key)));
  }

  function wizardDefault(key) {
    return { culture: "east", reality: "fictional", qi_era: "sect", mythic_cast: "no", tone: "cozy", danger_level: "peaceful" }[key];
  }

  function wizardFieldOptions(field) {
    const culture = currentDetails().culture || "east";
    if (field.choices === "history") return culture === "mixed" ? [...presets.history.east, ...presets.history.west] : presets.history[culture];
    if (typeof field.choices === "string") return presets[field.choices][culturalKey()].map(value => [value, value]);
    return field.choices;
  }

  function renderWizardField(body, field) {
    const details = currentDetails();
    if (!isVisibleWizardField(field, details)) return;
    const choices = wizardFieldOptions(field);
    const update = value => {
      details[field.key] = value;
      if (field.key === "culture" && flowDraft.theme === "ancient") {
        delete details.historical_anchor;
        delete details.occupation;
        delete details.faction_pattern;
        delete flowDraft.carrier;
        delete flowDraft.transport;
      }
    };
    if (choices) {
      wizardChoices(body, field.label, choices, details[field.key] ?? wizardDefault(field.key), update, field);
      if (field.custom) wizardInput(body, "自定义" + field.label, details[field.key + "_custom"], value => { details[field.key + "_custom"] = value; });
    } else {
      wizardInput(body, field.label, details[field.key], update);
    }
  }

  async function requestWizardAI(task, apply, fallback) {
    const request = ++flowAiRequest;
    const draft = flowDraft;
    const step = flowStep;
    const isCurrent = () => request === flowAiRequest && draft === flowDraft && step === flowStep
      && wizardModalEl?.classList.contains("open");
    flowNotice = "AI 正在构思…";
    renderWizardFlow();
    try {
      if (!window.hostConnected || typeof window.apiCall !== "function") throw new Error("当前处于离线模式，可继续本地生成。");
      const answers = wizardAnswersV2();
      if (task.startsWith("fandom_")) {
        delete answers.nations;
        delete answers.initial_position;
        if (!flowDraft.carrier) delete answers.carrier;
        if (!flowDraft.art_style_tpl) delete answers.art_style_tpl;
      } else if (task === "brainstorm") {
        answers.nations = draftNations().map(group => ({
          name: cleanWizardText(group.name),
          city_count: group.count,
          mobile_city_count: flowDraft.allow_mobile ? group.mobile_count : 0,
          cities: Array.from({ length: group.count }, (_, index) => ({
            name: cleanWizardText(group.cities[index]?.name),
            is_mobile: flowDraft.allow_mobile && group.cities[index]?.is_mobile === true
          }))
        }));
      }
      const res = await window.apiCall("POST", "wizard/ai_" + task, { answers, lookup: flowDraft.lookup });
      if (!isCurrent()) return;
      const payload = window.extractPayload(res);
      if (!payload || res?.ok === false || res?.success === false) throw new Error(res?.message || "AI 暂时无法构思。");
      if (task === "fandom_restore" && !payload.nations?.length) throw new Error("AI 没有生成可用的原作城市。");
      flowNotice = "";
      apply(payload);
    } catch (err) {
      if (!isCurrent()) return;
      flowNotice = err?.message || "AI 暂时无法构思，可以继续手动设置。";
      fallback?.();
    }
    renderWizardFlow();
  }

  function applyWizardSuggestions(data, preservePlan = false) {
    if (data.world_intro && !flowDraft.world_intro) flowDraft.world_intro = data.world_intro;
    if (Array.isArray(data.factions) && !flowDraft.factions) flowDraft.factions = data.factions.join("、");
    if (Array.isArray(data.background_characters)) flowDraft.background_characters = data.background_characters;
    if (!Array.isArray(data.nations) || !data.nations.length) return;
    if (!preservePlan) {
      flowDraft.plans[flowDraft.theme] = data.nations.map(group => ({
        name: group.name, count: group.cities.length, mobile_count: group.cities.filter(city => city.is_mobile).length, cities: group.cities
      }));
      if (data.nations.some(group => group.cities.some(city => city.is_mobile))) flowDraft.allow_mobile = true;
      if (data.initial_city) flowDraft.start_city = data.initial_city;
      return;
    }
    draftNations().forEach((group, index) => {
      const suggestion = data.nations.find(item => item.name === group.name) || data.nations[index];
      if (!suggestion) return;
      group.name ||= suggestion.name;
      group.cities = Array.from({ length: group.count }, (_, cityIndex) => {
        const saved = group.cities[cityIndex] || {};
        return { ...suggestion.cities[cityIndex], ...saved, name: saved.name || suggestion.cities[cityIndex]?.name || "" };
      });
    });
  }

  function setWizardPreview(data = null) {
    const answers = wizardAnswersV2();
    if (data?.nations?.length) {
      const theme = presets.themes.find(item => item.id === data.theme);
      const legacy = theme?.legacy || answers.era;
      answers.theme = theme?.id || answers.theme;
      answers.era = legacy;
      if (!flowDraft.art_style_tpl && legacy === "scifi") answers.art_style_tpl = "stellaris_stars";
      if (legacy === "scifi") {
        answers.geography = "deep_space";
        answers.plate_shape = "deep_space";
        answers.transport = "air";
        answers.primary_transport = "warp";
      }
      if (!flowDraft.carrier && theme) {
        const key = theme.id === "ancient" ? "ancient_east" : theme.id;
        const match = presets.carriers.find(row => row[3].includes(key));
        if (match) {
          answers.carrier_preset = match[0];
          answers.carrier = match[4] || match[0];
        }
      }
      const names = new Set();
      if (flowDraft.cast === "rumor") {
        for (const group of data.nations) for (const city of group.cities) for (const character of city.npcs || []) names.add(character);
      }
      answers.nations = data.nations.map(group => ({
        name: group.name,
        cities: group.cities.map(city => ({ ...city, npcs: flowDraft.cast === "encounter" ? city.npcs : [] }))
      }));
      answers.allow_mobile_cities = answers.nations.some(group => group.cities.some(city => city.is_mobile));
      answers.world_intro = data.world_intro;
      answers.factions = data.factions || [];
      answers.background_characters = [...new Set([...(data.background_characters || []), ...names])];
      answers.outland_realms = answers.view_scope === "regional" ? data.outland_realms || [] : [];
      const cities = answers.nations.flatMap(group => group.cities);
      answers.initial_position = { city: cities.find(city => city.name === data.initial_city)?.name || cities[0].name, state: "home" };
    }
    flowPreview = answers;
    flowStep = "preview";
  }

  function allowWizardWork() {
    if (flowDraft.mode !== "fandom" || cleanWizardText(flowDraft.fandom_work)) return true;
    flowStep = "mode";
    flowNotice = "请填写原作作品名称。";
    renderWizardFlow();
    return false;
  }

  function selectWizardTheme(theme) {
    if (!presets.themes.some(item => item.id === theme) || theme === flowDraft.theme) return;
    flowDraft.theme = theme;
    for (const key of ["plate", "climate", "transport", "carrier", "start_city", "next_city", "custom_start"]) delete flowDraft[key];
  }

  function renderWizardMode(body) {
    wizardChoices(body, "创作模式", [["original", "原创世界"], ["fandom", "同人世界"]], flowDraft.mode, value => { flowDraft.mode = value; }, { grid: "lw-opt-grid" });
    for (const [key, label] of [["world_name", "世界名称"], ["base_name", "住所名称"], ["character_name", "TA 的称呼 / 名字"]]) {
      wizardInput(body, label + "（选填）", flowDraft[key], value => { flowDraft[key] = value; });
    }
    if (flowDraft.mode !== "fandom") return;
    wizardInput(body, "原作作品名称", flowDraft.fandom_work, value => { flowDraft.fandom_work = value; }, { max: 120 });
    wizardChoices(body, "同人路线", [["restore", "按原作描写还原"], ["au", "自定义同人（IF 改写 / 跨题材 AU）"]], flowDraft.route, value => { flowDraft.route = value; });
    wizardToggle(body, "联网检索公开百科词条", flowDraft.lookup, value => { flowDraft.lookup = value; });
    if (flowDraft.route === "au") wizardButton(body, "🔍 AI 检索原作并预填默认设定", () => {
      if (!allowWizardWork()) return;
      requestWizardAI("fandom_prefill", data => {
        selectWizardTheme(data.theme);
        applyWizardSuggestions(data);
        flowStep = "theme";
        flowNotice = "已预填原作背景、势力与城市，可继续修改。";
      });
    });
  }

  function renderWizardCanon(body) {
    wizardNode(body, "div", "原作设定补充", "lw-wiz-qtitle");
    wizardInput(body, "所处原作时间点 / 剧情阶段", flowDraft.fandom_stage, value => { flowDraft.fandom_stage = value; });
    wizardInput(body, "原作补充说明与重点要求", flowDraft.fandom_ref, value => { flowDraft.fandom_ref = value; }, { multiline: true, max: 1500 });
    wizardChoices(body, "还原范围", [["world", "全原作版图"], ["regional", "局部重点地区"]], flowDraft.scope, value => { flowDraft.scope = value; });
    wizardChoices(body, "原作其他角色", [["encounter", "各地可偶遇 NPC"], ["rumor", "仅作背景传闻"]], flowDraft.cast, value => { flowDraft.cast = value; });
    wizardChoices(body, "初始住所（选填）", [["", "自动匹配"], ...presets.carriers], flowDraft.carrier || "", value => { flowDraft.carrier = value; });
    wizardChoices(body, "默认地图画风（选填）", [["", "自动匹配"], ...presets.styles], flowDraft.art_style_tpl || "", value => { flowDraft.art_style_tpl = value; });
  }

  function renderWizardPreview(body) {
    wizardNode(body, "div", "世界骨架预览", "lw-wiz-qtitle");
    if (!flowPreview) {
      wizardNode(body, "p", "请返回设定页生成预览。");
      return;
    }
    if (flowPreview.world_intro) wizardNode(body, "p", flowPreview.world_intro);
    const list = wizardNode(body, "ul");
    flowPreview.nations.forEach(group => wizardNode(list, "li", group.name + " · " + group.cities.map(city => city.name + (city.is_mobile ? "（移动城）" : "")).join("、")));
    wizardNode(body, "p", "初始位置 · " + flowPreview.initial_position.city);
  }

  function renderWizardMap(body) {
    wizardChoices(body, "视野范围", [["world", "🌐 整个世界"], ["regional", "📍 局部范围"]], flowDraft.scope, value => { flowDraft.scope = value; });
    if (flowDraft.scope === "regional") {
      wizardChoices(body, "范围外是否存在其他国度 / 城市？", [[true, "有"], [false, "暂无"]], flowDraft.outland, value => { flowDraft.outland = value; });
      if (flowDraft.outland) {
        wizardInput(body, "域外传闻国度（每行填名称和传闻）", flowDraft.outland_text, value => { flowDraft.outland_text = value; }, { multiline: true, max: 3500 });
        wizardButton(body, "✨ AI 补全域外传闻", () => requestWizardAI("outland_rumors", data => {
          const realms = [...parseOutlandRumors(), ...(data.outland_realms || [])];
          flowDraft.outland_text = realms.filter((item, index) => realms.findIndex(other => other.name === item.name) === index)
            .slice(0, 12).map(item => item.name + "：" + item.hint).join("\n");
        }));
      }
    }
    wizardFiltered(body, "世界板块", presets.plates, row => row[3].includes(flowDraft.theme), activePlate()[0], value => {
      flowDraft.plate = value;
      delete flowDraft.climate;
      delete flowDraft.transport;
    });
    for (const [key, label, options] of presets.geology) {
      wizardChoices(body, label, options, flowDraft[key] || "standard", value => { flowDraft[key] = value; });
    }
    wizardChoices(body, "默认世界画风", presets.styles, wizardAnswersV2().art_style_tpl, value => { flowDraft.art_style_tpl = value; });
    if (wizardAnswersV2().art_style_tpl === "stellaris_stars") wizardNode(body, "p", "群星星空画风适合星际文明。", "lw-wiz-qhint");
  }

  function renderWizardClimate(body) {
    const tags = mapTags();
    wizardFiltered(body, "气候与季节", presets.climates, row => row[2].some(tag => tags.includes(tag)), activeClimate()[0], value => { flowDraft.climate = value; });
    wizardFiltered(body, "主导交通方式", presets.transport, row => !row[3].length || row[3].some(tag => tags.includes(tag)), activeTransport()[0], value => { flowDraft.transport = value; });
    wizardToggle(body, "允许生成可移动城市（移动城邦 / 漂流岛 / 巡航城）", flowDraft.allow_mobile, value => { flowDraft.allow_mobile = value; });
  }

  function renderWizardNations(body) {
    wizardNode(body, "div", "国家与城市", "lw-wiz-qtitle");
    wizardInput(body, "世界简介（选填）", flowDraft.world_intro, value => { flowDraft.world_intro = value; }, { multiline: true, max: 1200 });
    const details = currentDetails();
    wizardInput(body, "势力名称（选填）", details.faction_names ?? flowDraft.factions, value => { details.faction_names = value; }, { max: 600 });
    if (flowDraft.background_characters?.length) {
      wizardInput(body, "背景人物（选填）", flowDraft.background_characters.join("、"), value => { flowDraft.background_characters = wizardNames(value); }, { max: 600 });
    }
    if (realityMode()) {
      wizardChoices(body, "城市规模", [[3, "1～3 城"], [6, "5～8 城"], [10, "10～15 城"]], flowDraft.scale, value => { flowDraft.scale = value; });
      wizardInput(body, "真实城市名（可选，逗号或换行分隔）", flowDraft.real_cities, value => { flowDraft.real_cities = value; }, { multiline: true, max: 1800 });
      return;
    }
    const groups = draftNations();
    wizardInput(body, "国家 / 大区数量", groups.length, count => {
      while (groups.length < count) groups.push({ name: "", count: 3, mobile_count: 0, cities: [] });
      groups.length = count;
    }, { number: true, min: 1, max: 12 });
    wizardButton(body, "✨ AI 一键构思", () => requestWizardAI("brainstorm", data => applyWizardSuggestions(data, true)));
    const normalized = buildWizardPlan();
    groups.forEach((group, groupIndex) => {
      const section = wizardNode(body, "div", "", "lw-q3-block");
      wizardInput(section, "国家 / 大区 " + (groupIndex + 1), group.name, value => { group.name = value; }).placeholder = normalized[groupIndex].name;
      wizardInput(section, "城市数", group.count, value => {
        group.count = value;
        group.mobile_count = Math.min(group.mobile_count, value);
      }, { number: true, min: 1, max: 15 });
      const mobileInput = flowDraft.allow_mobile
        ? wizardInput(section, "其中可移动城市数", group.mobile_count, value => { group.mobile_count = value; }, { number: true, max: group.count })
        : null;
      wizardFold(section, "编辑城名及移动标记", fold => {
        normalized[groupIndex].cities.forEach((city, cityIndex) => {
          const edit = group.cities[cityIndex] ||= {};
          wizardInput(fold, "城市 " + (cityIndex + 1), edit.name, value => { edit.name = value; }).placeholder = city.name;
          if (flowDraft.allow_mobile) {
            const label = wizardNode(fold, "label", "可移动");
            const checkbox = wizardNode(label, "input");
            checkbox.type = "checkbox";
            checkbox.checked = city.is_mobile;
            checkbox.onchange = () => {
              invalidateWizardIdeas();
              normalized[groupIndex].cities.forEach((row, index) => {
                group.cities[index] ||= {};
                group.cities[index].is_mobile = row.is_mobile;
              });
              edit.is_mobile = checkbox.checked;
              group.mobile_count = group.cities.slice(0, group.count).filter(row => row?.is_mobile).length;
              if (mobileInput) mobileInput.value = group.mobile_count;
            };
          }
        });
      });
    });
  }

  function wizardCitySelect(body, label, plan, value, update, placeholder, exclude = "") {
    const select = wizardNode(wizardNode(body, "label", label), "select");
    wizardNode(select, "option", placeholder).value = "";
    plan.forEach(country => {
      const group = wizardNode(select, "optgroup");
      group.label = country.name;
      country.cities.filter(city => city.name !== exclude).forEach(city => {
        wizardNode(group, "option", city.name).value = city.name;
      });
    });
    select.value = value || "";
    select.onchange = () => update(select.value);
  }

  function renderWizardHome(body) {
    const carrier = activeCarrier();
    wizardFiltered(body, "住所载体", presets.carriers, row => row[3].includes(culturalKey()), carrier[0], value => { flowDraft.carrier = value; }, "显示其他题材载体");
    wizardChoices(body, "住所初始画风", [["", "沿用世界画风"], ...presets.styles], flowDraft.residence_art_style_tpl || "", value => { flowDraft.residence_art_style_tpl = value; });
    wizardChoices(body, "室内布局", [["grid", "方正序格"], ["organic", "曲径通廊"]], flowDraft.floor_style || "grid", value => { flowDraft.floor_style = value; });
    const plan = buildWizardPlan();
    const position = wizardPosition(plan, carrier);
    wizardCitySelect(body, "TA 的初始驻留城市", plan, flowDraft.start_city, value => {
      flowDraft.start_city = value;
      flowDraft.custom_start = "";
      renderWizardFlow();
    }, "默认首府 · " + plan[0].cities[0].name);
    wizardInput(body, "手填初始城市（选填）", flowDraft.custom_start, value => { flowDraft.custom_start = value; });
    const states = [["home", "在家中休整"], ["city_wander", "在城中游历"]];
    if (carrier[2]) {
      states.push(["docked", "停靠该城"]);
      if (plan.flatMap(group => group.cities).length > 1) states.push(["in_transit", "正在驶往下一站的旅途中"]);
    }
    wizardChoices(body, "开局状态", states, position.state, value => { flowDraft.start_mode = value; });
    if (position.state === "in_transit") wizardCitySelect(body, "下一站", plan, flowDraft.next_city, value => { flowDraft.next_city = value; }, "默认 · " + (position.next_city || ""), position.city);
    wizardInput(body, "补充说明（选填）", flowDraft.note, value => { flowDraft.note = value; }, { max: 240 });
  }

  function renderWizardFlow() {
    const steps = wizardSteps();
    const index = Math.max(0, steps.indexOf(flowStep));
    flowStep = steps[index];
    const body = wizardModalEl.querySelector("#lwWizBody");
    body.replaceChildren();
    body.classList.add("lw-dynamic-wizard");
    if (flowNotice) {
      const notice = wizardNode(body, "p", flowNotice, "lw-wiz-qhint");
      notice.setAttribute("role", "status");
    }
    wizardModalEl.querySelector("#lwWizStepBadge").textContent = "第 " + (index + 1) + " / " + steps.length + " 步";
    wizardModalEl.querySelector("#lwWizProgressFill").style.width = ((index + 1) / steps.length * 100) + "%";
    const previous = wizardModalEl.querySelector("#lwWizPrevBtn");
    previous.disabled = index === 0 || wizardBusy;
    previous.onclick = () => {
      flowAiRequest += 1;
      flowNotice = "";
      flowStep = steps[index - 1];
      renderWizardFlow();
    };
    const next = wizardModalEl.querySelector("#lwWizNextBtn");
    next.disabled = wizardBusy;
    next.textContent = ({
      canon: "✨ AI 检索原作并生成世界骨架", preview: "确认并写入世界包", home: "✨ 完成并生成世界骨架"
    })[flowStep] || "下一题 →";
    next.onclick = () => {
      if (!allowWizardWork()) return;
      if (flowStep === "canon") {
        requestWizardAI("fandom_restore", data => setWizardPreview(data), () => {
          setWizardPreview();
          flowNotice += " 下方为本地草稿预览。";
        });
      } else if (flowStep === "preview" || flowStep === "home") {
        submitWizardFlow();
      } else {
        flowAiRequest += 1;
        flowNotice = "";
        flowStep = steps[index + 1];
        renderWizardFlow();
      }
    };
    wizardModalEl.querySelector("#lwWizDirectGenBtn").onclick = () => {
      if (!allowWizardWork()) return;
      if (isRestoreFlow()) {
        if (flowStep === "preview") submitWizardFlow();
        else requestWizardAI("fandom_restore", data => setWizardPreview(data), () => {
          setWizardPreview();
          flowNotice += " 下方为本地草稿预览。";
        });
      } else submitWizardFlow();
    };

    const renderers = { mode: renderWizardMode, canon: renderWizardCanon, preview: renderWizardPreview, map: renderWizardMap, climate: renderWizardClimate, nations: renderWizardNations, home: renderWizardHome };
    if (renderers[flowStep]) return renderers[flowStep](body);
    if (flowStep === "theme") {
      return wizardChoices(body, "世界题材", presets.themes.map(theme => [theme.id, theme.icon + " " + theme.label]),
        flowDraft.theme, selectWizardTheme, { grid: "lw-opt-grid lw-theme-grid" });
    }
    const pages = presets.themePages[flowDraft.theme];
    const pageIndex = Number(flowStep.split("_")[1]);
    const [title, fields] = pages[pageIndex];
    wizardNode(body, "div", title, "lw-wiz-qtitle");
    const visible = pageIndex === pages.length - 1 ? [...fields, ...presets.societyFields] : fields;
    visible.forEach(field => renderWizardField(body, field));
  }

  function submitWizardFlow() {
    invalidateWizardIdeas();
    const answers = flowStep === "preview" ? flowPreview : wizardAnswersV2();
    if (answers) submitWizardGenerate(answers);
  }


  function applyWizardWorldPlan(packObj, answers) {
    if (!answers.nations) return packObj;
    const meta = packObj.pack_meta;
    const config = packObj.world_config;
    const groups = answers.nations.map(group => ({ name: group.name, cities: [...group.cities] }));
    if (!groups.length) throw new Error("请至少保留一座初始城市。");
    if (!groups.some(group => group.cities.some(city => city.name === answers.initial_position.city))) {
      groups[0].cities.push({ name: answers.initial_position.city, is_mobile: false });
    }

    const templates = buildOfflineSkeleton(answers).world_config.cities;
    const outland = answers.outland_realms.filter(realm => !groups.some(group =>
      group.name === realm.name || group.cities.some(city => city.name === realm.name)));
    const climate = index => answers.climate === "eternal_spring" ? "temperate"
      : ["arid_desert", "polar"].includes(answers.climate) ? answers.climate : templates[index % templates.length].climate;
    const theme = presets.themes.find(item => item.id === answers.theme);
    const label = theme?.label || "自定义";
    const culture = answers.era_details["文化区"]?.[0];
    const west = culture === "西方古代" || (culture === "多文明交融" && answers.carrier_preset === "manor");
    const settlement = west ? ["市集", "石砌民居"] : ({
      ancient: ["坊市", "青瓦民居"], xianxia: ["灵市", "山间居所"], fantasy: ["行会广场", "街巷民居"],
      interstellar: ["星港观测厅", "居住舱"], wasteland: ["补给站", "庇护屋"], future: ["公共枢纽", "生态住宅"]
    })[answers.theme] || ["广场", "临街住宅"];
    const nations = groups.map((group, index) => ({
      id: "nation_" + (index + 1), name: group.name, capital: group.cities[0].name
    }));

    let cityIndex = 0;
    const cities = groups.flatMap((group, groupIndex) => group.cities.map((city, index) => {
      const serial = cityIndex++;
      const template = templates[serial % templates.length];
      const dangerLevel = city.danger_level || (answers.danger_level === "layered"
        ? (index > 0 && index === group.cities.length - 1 ? "high_danger" : "peaceful") : answers.danger_level);
      const landmark = city.name + settlement[0];
      const npcs = Array.isArray(city.npcs) ? city.npcs : [];
      return {
        ...template,
        name: city.name,
        region: group.name,
        nation_id: nations[groupIndex].id,
        is_capital: index === 0,
        is_mobile: city.is_mobile === true,
        danger_level: dangerLevel,
        climate: climate(serial),
        desc: city.is_mobile ? "居民以航行与沿途补给维持城市生活。" : "居民在" + landmark + "一带聚集往来。",
        landmarks: [landmark],
        buildings: template.buildings.map((building, number) => ({
          ...building,
          id: "wizard_b_" + (serial + 1) + "_" + (number + 1),
          name: number === 0 ? landmark : settlement[1],
          ...(number === 0 ? { characters: npcs } : { type: settlement[1] })
        }))
      };
    }));

    const worldDetails = Object.entries(answers.era_details).filter(([key]) =>
      !["TA 的社会身份 / 职业", "势力名称（选填，Q6 可由 AI 构思）"].includes(key)
    ).map(([key, values]) => key + "：" + values.join("、"));
    const intro = [
      answers.world_intro || meta.desc,
      worldDetails.length ? worldDetails.join("。") + "。" : "",
      answers.fandom_stage ? "原作阶段：" + answers.fandom_stage : "",
      answers.note,
      answers.factions.length ? "主要势力：" + answers.factions.join("、") : "",
      outland.length ? "域外传闻：" + outland.map(item => item.name + (item.hint ? "（" + item.hint + "）" : "")).join("、") : "",
      answers.background_characters.length ? "背景传闻人物：" + answers.background_characters.join("、") : ""
    ].filter(Boolean).join("\n");
    return {
      ...packObj,
      pack_meta: {
        ...meta,
        name: answers.world_name || (answers.fandom_work ? answers.fandom_work + "世界" : label + "世界"),
        desc: intro,
        wizard_completed: true,
        wizard_answers: { ...meta.wizard_answers, ...answers, nations: groups, outland_realms: outland },
        theme: answers.theme,
        plate_shape: answers.plate_shape,
        geology: answers.geology,
        climate_law: answers.climate_law,
        primary_transport: answers.primary_transport,
        art_style_tpl: answers.art_style_tpl,
        residence_art_style_tpl: answers.residence_art_style_tpl || answers.art_style_tpl,
        view_scope: answers.view_scope,
        outland_realms: outland,
        allow_mobile_cities: answers.allow_mobile_cities,
        mobile_city_flag: cities.some(city => city.is_mobile),
        danger_level: answers.danger_level,
        initial_position: answers.initial_position,
        character_occupation: answers.character_occupation,
        carrier_preset: answers.carrier_preset
      },
      world_config: { ...config, nations, cities, routes: [] }
    };
  }

  async function submitWizardGenerate(flowAnswers) {
    if (wizardBusy || window.writeOpInFlight) return;
    if (!flowAnswers?.nations && wizAnswers.creation_mode === "fandom" && !String(wizAnswers.fandom_work || "").trim()) {
      wizardStep = 1;
      renderWizardStep();
      if (typeof window.showToast === "function") window.showToast("同人模式请填写原作作品名称。", "err");
      return;
    }
    if (!confirmOverwriteDraft("向导生成全新世界骨架")) return;

    const answers = flowAnswers?.nations ? flowAnswers : buildPayloadAnswers();
    const plannedCities = answers.nations?.flatMap(nation => nation.cities) || [];
    const extraStart = answers.initial_position && !plannedCities.some(city => city.name === answers.initial_position.city) ? 1 : 0;
    if (plannedCities.length + extraStart > 60) {
      window.showToast?.("一次最多生成 60 座城市，请调整各国城市数。", "err");
      return;
    }
    const buildDraft = source => {
      const draft = prepareMapDraft(applyWizardWorldPlan(source, answers), "relayout", answers);
      const styles = window.LivingWorldMapStyles;
      const mode = styles.sandboxMode(styles.resolveAutomaticStyleId(draft));
      if (mode === "city") return draft;
      const cities = draft.world_config.cities.map(city =>
        window.LivingWorldStudioMapEngine.buildThemedSandbox(city, mode, 40).city);
      return { ...draft, world_config: { ...draft.world_config, cities } };
    };
    const genBtn = wizardModalEl.querySelector("#lwWizDirectGenBtn");
    const nextBtn = wizardModalEl.querySelector("#lwWizNextBtn");
    const online = window.hostConnected && typeof window.apiCall === "function";
    wizardBusy = true;
    if (genBtn) genBtn.disabled = true;
    if (nextBtn) nextBtn.disabled = true;

    try {
      if (online) {
        window.bootstrapInvalidateSeq += 1;
        window.inFlightMutations += 1;
        window.setWriteBusy?.(true);
        const res = await window.apiCall("POST", "wizard/generate", { answers });
        const payload = window.extractPayload(res);
        if (!payload?.active_pack || typeof window.applyBootstrapPayload !== "function") throw new Error("向导未返回可用的世界包。");
        window.applyBootstrapPayload(payload, {
          syncPack: true,
          resetFormsOnSync: true,
          syncConfig: false,
          updateApplied: true,
          updateEditorBaseVersion: true,
          applyLiveState: true
        });
        const current = window.pack;
        const draft = buildDraft(current);
        if (draft !== current) {
          window.pack = draft;
          window.syncNodePosFromPack?.();
          window.markPackDirty?.();
          window.renderAll?.();
          window.fitAllCitiesInView?.(true);
          window.validateWorld?.();
        }
        updateLoaderCache(window.pack, answers.initial_position ? { travel: answers.initial_position } : payload.world_state);
        closeWizard();
        window.showToast?.("世界骨架已生成。地图排布已写入草稿，请保存世界包。", "ok");
      } else {
        const offlinePack = buildDraft(buildOfflineSkeleton(answers));
        if (typeof window.applyOfflineGeneratedPack === "function") {
          window.applyOfflineGeneratedPack(offlinePack);
        } else {
          window.pack = offlinePack;
          if (typeof window.clearPackDirty === "function") window.clearPackDirty();
          if (typeof window.clearAllFormDirtyFlags === "function") window.clearAllFormDirtyFlags();
          if (typeof window.renderAll === "function") window.renderAll();
        }
        window.markPackDirty?.();
        updateLoaderCache(offlinePack, answers.initial_position ? { travel: answers.initial_position } : {});
        closeWizard();
        if (typeof window.showToast === "function") window.showToast("离线模式：已在本地生成世界空间骨架！", "ok");
      }
    } catch (err) {
      if (typeof window.showToast === "function") window.showToast((err && err.message) || String(err), "err");
    } finally {
      if (online) {
        window.inFlightMutations = Math.max(0, window.inFlightMutations - 1);
        window.setWriteBusy?.(false);
      }
      wizardBusy = false;
      if (genBtn) genBtn.disabled = false;
      if (nextBtn) nextBtn.disabled = false;
    }
  }

  const OFFLINE_CITY_NAMES = {
    modern: ["晴海湾", "云溪城", "南山镇", "东港", "枫桥里", "北岭站", "白沙屿"],
    ancient: ["沧浦县", "清河渡", "岚关镇", "明州埠", "槐阴驿", "云岭寨", "白鹭洲"],
    xianxia: ["沧溟坊", "碧溪渡", "照雪峰", "听潮阁", "栖鹤谷", "紫岩台", "浮光屿"],
    fantasy: ["银帆港", "鹿溪堡", "霜脊镇", "晨潮湾", "金穗城", "灰岩隘", "珊瑚屿"],
    steam: ["铜帆港", "铃溪坞", "铁脊镇", "汽笛湾", "黄铜城", "风轮关", "铆钉屿"],
    scifi: ["蓝弧港", "微光渠城", "雪脊观测城", "晨星湾", "赤道枢纽", "天线岭", "珊瑚穹顶"],
    wasteland: ["旧堤港", "绿渠站", "石脊哨", "灯塔湾", "集雨城", "灰岭站", "白盐屿"],
    sky_islands: ["云栖港", "风弦台", "浮岩城", "晨雾岛", "岚穹塔", "云瀑坞", "霞桥屿"],
    deep_space: ["天琴站", "辉弧星", "银尘港", "蔚蓝穹顶", "星帆枢纽", "潮汐环站", "远日观测站"]
  };

  function buildOfflineSkeleton(ans) {
    const cat = getCatalog();
    const eraInfo = cat.q2_eras.find(e => e.id === ans.era) || cat.q2_eras[0];
    const cityCnt = (cat.q7_scope.find(s => s.id === ans.scope) || { city_count: 3 }).city_count;
    const sky = ans.geography === "sky_islands", space = ans.geography === "deep_space";
    const names = (OFFLINE_CITY_NAMES[sky || space ? ans.geography : eraInfo.id] || OFFLINE_CITY_NAMES.modern).slice(0, cityCnt);
    const landscapes = ["海港", "河谷", "山麓", "滨海湾区", "平原枢纽", "丘陵", "近海岛岸"];
    const climates = ["coastal", "rainy_basin", "temperate", "coastal", "temperate", "temperate", "coastal"];
    const landmark = space ? "观测厅" : sky ? "风向塔" : ["ancient", "xianxia"].includes(eraInfo.id) ? "集市" : "广场";
    const dwelling = space ? "居住舱" : sky ? "泊台街屋" : ["ancient", "xianxia"].includes(eraInfo.id) ? "青瓦民居" : "临街住宅";
    const cities = names.map((nm, i) => ({
      name: nm,
      region: (space ? ["内环星区", "外环星区"] : sky ? ["上层云海", "下层云海"] : ["沿海大区", "内陆大区"])[[0, 3, 6].includes(i) ? 0 : 1],
      climate: sky || space || ans.climate === "eternal_spring" ? "temperate" : climates[i],
      desc: space ? "居民沿观测窗与生活舱往来，主通道连接星区航站。" : sky ? "浮岩边的泊台接引空艇，街巷沿背风坡展开。" : `沿${landscapes[i]}展开的聚落，日常往来汇聚在${landmark}一带。`,
      landmarks: [`${nm}${landmark}`],
      foods: [],
      stay_days: cityCnt <= 3 ? [1, 1] : [2, 3],
      buildings: [
        { id: `b_${i}_1`, name: `${nm}${landmark}`, type: "地标建筑", desc: "居民日常聚集的公共空间。", events: [], characters: [], w: 3, h: 2, layout: { x: 4, y: 4, w: 3, h: 2 } },
        { id: `b_${i}_h1`, name: dwelling, type: dwelling, desc: "居民日常起居的住所。", is_ambient: true, events: [], characters: [], w: 2, h: 2, layout: { x: 8, y: 4, w: 2, h: 2 } }
      ]
    }));
    return {
      pack_meta: {
        name: ans.world_name || `${eraInfo.label.split("/")[0].trim()}世界`,
        version: "1.0.0",
        author: "给TA的世界 · 向导构建",
        desc: `题材：${eraInfo.label}；地理：${ans.geography}；气候：${ans.climate}；载体：${ans.carrier}`,
        world_template: eraInfo.template_id,
        world_style: eraInfo.style,
        away_verb: eraInfo.away_verb,
        carrier_type: ans.carrier,
        travel_subject: ["apartment", "courtyard", "tower"].includes(ans.carrier) ? "character_solo" : "mobile_base",
        travel_mode: cityCnt <= 3 ? "local_daily" : "cruise",
        base_name: ans.base_name || "小屋",
        character_name: ans.character_name || ""
      },
      world_config: {
        base_floors: [{ id: "f_1", name: "1层", level: 1, grid_cols: 16, grid_rows: 12, corridors: [{ id: "cor_1", label: "主走廊", x: 1, y: 5, w: 14, h: 2 }], entrance: { x: 1, y: 5, side: "left", label: "主入户大门" }, stairs: [] }],
        indoor_zones: [
          { id: "z_1", floor_id: "f_1", name: "客厅", attr: "喝茶聊天", tags: ["social"], weight: 3, w: 5, h: 4, layout: { x: 2, y: 1, w: 5, h: 4 }, door: { x: 4, y: 4, side: "bottom" } },
          { id: "z_2", floor_id: "f_1", name: "静谧卧室", attr: "休整看书", tags: ["quiet"], noise_level: "quiet", weight: 3, w: 5, h: 4, layout: { x: 2, y: 7, w: 5, h: 4 }, door: { x: 4, y: 7, side: "top" } }
        ],
        cities,
        routes: [],
        world_terrains: [],
        transport_modes: [],
        status_slots: [],
        route_disruptions: [],
        event_seeds: [{ name: "片刻小憩", weight: 3, desc: "找个舒服的角落坐一会儿喝口水" }],
        weathers: ["晴朗微风|clear", "细雨微凉|rain_storm"],
        base_meals: ["家常热菜配米饭", "清汤面"],
        festivals: {},
        carry_items: ["随身小记事本"],
        roster: [],
        mutex_rules: [],
        forbidden_characters: [],
        backup_wardrobe: []
      },
      lore_entries: [],
      characters_dict: [],
      persona_splits: { group_chat: "", private_primary_late_night: "", private_general: "" },
      flavor_eggs: []
    };
  }

  function bindTriggers() {
    document.querySelectorAll("#btnOpenWizard, #btnReopenWizard, [data-open-wizard], [data-action='open-wizard']").forEach(btn => {
      if (btn.dataset.wizBound) return;
      btn.dataset.wizBound = "1";
      btn.addEventListener("click", openWizard);
    });
  }

  if (document.body) {
    showBootLoader();
    bindTriggers();
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      showBootLoader();
      bindTriggers();
    });
  }

  const apiObj = {
    readMapProfile,
    chooseImportLayout,
    prepareMapDraft,
    open: openWizard,
    close: closeWizard,
    openWizard,
    closeWizard,
    showLoader: showBootLoader,
    hideLoader: hideBootLoader,
    updateLoaderCache,
    maybePromptFirstTime: (packObj) => {
      bindTriggers();
      if (shouldPromptFirstTime(packObj)) showFirstVisitAskModal();
    },
    setCustomLoaderTitle: (title) => {
      try {
        if (title) localStorage.setItem(CUSTOM_TITLE_KEY, String(title).trim());
        else localStorage.removeItem(CUSTOM_TITLE_KEY);
      } catch (_) {}
    }
  };

  window.LivingWorldLoaderWizard = apiObj;
  window.LivingWorldWizard = apiObj;
  window.LivingWorldLoader = apiObj;
  window.openWorldWizard = openWizard;
  window.openNewWorldWizard = openWizard;
})();