// ---------- views/world-studio/wizard_presets.js ----------
(function () {
  "use strict";

  const options = (...labels) => labels.map(label => [label, label]);
  const field = (key, label, choices, extra = {}) => ({ key, label, choices, ...extra });
  const text = (key, label, extra) => field(key, label, null, extra);
  const when = (key, ...values) => ({ when: { key, values } });

  const themes = [
    ["modern", "🏙️", "现代", "modern", "modern", "外出"],
    ["ancient", "🏺", "古代", "ancient", "ancient", "游历"],
    ["xianxia", "☯️", "仙侠", "xianxia", "ancient", "历练"],
    ["fantasy", "🔮", "奇幻", "fantasy", "fantasy", "历练"],
    ["future", "🤖", "未来", "modern", "modern", "出行"],
    ["interstellar", "🪐", "星际", "scifi", "scifi", "远航"],
    ["wasteland", "🏜️", "废土", "wasteland", "steam", "巡游"],
    ["custom", "✨", "自定义 / 混合", "fantasy", "fantasy", "探索"]
  ].map(([id, icon, label, legacy, style, away]) => ({ id, icon, label, legacy, style, away }));
  const reality = [["real", "参照现实地球"], ["fictional", "架空平行世界"]];
  const races = field("races", "种族", options("人类", "精灵", "矮人", "兽人亚人", "龙族", "魔族", "天使", "亡灵", "侏儒"), { multiple: true });
  const gods = field("gods", "神明真实性与显圣规则", options("精神符号无神", "真神少显圣", "常显圣迹"));
  const danger = label => field("danger_level", label, [["peaceful", "全域安宁"], ["layered", "明暗分层，标注高危区"], ["high_danger", "高危动荡"]]);
  const legendary = field("legendary", "传奇人物交互层级", options("仅背景传说大能", "可偶遇交互"));
  const societies = {
    modern: ["社区与市政", "企业与商会", "城市自治联盟"],
    ancient_east: ["王朝与诸侯", "世家与商帮", "书院与门庭"],
    ancient_west: ["城邦与教廷", "王国与封建领主", "商贸同盟"],
    ancient_mixed: ["多文明帝国", "边贸联盟", "自治城邦"],
    xianxia: ["宗门林立", "仙朝统领", "散修盟与灵族共治"],
    fantasy: ["王国与骑士领", "魔导行会", "浮空商贸联盟"],
    future: ["财团竞争", "联邦统筹", "自治都市网络"],
    interstellar: ["星际联邦", "自由星港同盟", "拓荒企业与殖民地"],
    wasteland: ["避难所互助", "移动城邦", "补给商队与哨站"],
    custom: ["帝国与联盟", "自治聚落", "行会与教团"]
  };
  const occupations = {
    modern: ["社区医生", "自由职业者", "教师", "通勤职员", "旅行摄影师"],
    ancient_east: ["书院先生", "行商", "驿卒", "医者", "工匠"],
    ancient_west: ["行会匠人", "领主侍从", "骑士", "修道士", "航海商人"],
    ancient_mixed: ["译员", "行商", "使节", "医者"],
    xianxia: ["宗门弟子", "散修", "炼丹师", "仙朝使者"],
    fantasy: ["骑士", "冒险者", "魔导师", "飞艇技师"],
    future: ["生态工程师", "仿生维护员", "潜行向导", "城市规划师"],
    interstellar: ["领航员", "观测站研究员", "星港商人", "考古队员"],
    wasteland: ["搜集者", "巡路员", "车队技师", "避难所医师"],
    custom: ["旅人", "研究者", "工匠", "使节"]
  };
  const themePages = {
    modern: [
      ["时代与世界局势", [
        field("period", "时代切片", options("80～90 年代", "千禧年代", "当代")), text("year", "具体年份（选填）"),
        field("reality", "真实度", reality),
        field("culture", "地域文化圈", options("东亚", "南亚", "欧洲", "美洲", "非洲", "大洋洲", "跨文化"), when("reality", "real")),
        field("supernatural", "超自然浓度", options("写实", "微弱都市传说", "公开异能")),
        field("world_order", "世界局势", options("和平", "暗流", "局部冲突"))
      ]],
      ["城市生活", [
        field("city_style", "城市风貌", options("海滨小城", "商业都会", "校园小镇", "近郊旅居")),
        field("pace", "生活节奏", options("慢生活", "规律通勤", "昼夜繁忙"))
      ]]
    ],
    ancient: [
      ["文化区与历史", [
        field("culture", "文化区", [["east", "东方古代"], ["west", "西方古代"], ["mixed", "多文明交融"]]),
        field("east_period", "东方时代分期", options("先秦上古", "大一统盛世", "乱世割据（如三国／日本战国）", "近古商贸"), when("culture", "east", "mixed")),
        field("west_period", "西方时代分期", options("远古城邦神话期（如苏美尔／古埃及）", "古典奴隶制（希腊／罗马）", "中世纪封建领主", "文艺复兴与大航海"), when("culture", "west", "mixed")),
        field("reality", "历史真实度", [["real", "参照真实历史"], ["fictional", "架空古代"]]),
        field("historical_anchor", "历史锚点", "history", { ...when("reality", "real"), multiple: true, custom: true })
      ]],
      ["古代社会", []]
    ],
    xianxia: [
      ["灵气纪元", [
        field("qi_era", "灵气纪元", [["sect", "宗门鼎盛"], ["decline", "末法余晖"], ["revival", "灵气复苏"], ["mythic", "洪荒神话世界（先天生灵・圣人众神）"]]),
        field("mythic_cast", "包含经典神话人物", [["yes", "包含"], ["no", "自创人物"]], when("qi_era", "mythic")),
        { ...legendary, when: [{ key: "qi_era", values: ["mythic"] }, { key: "mythic_cast", values: ["yes"] }] }
      ]],
      ["宗门与道统", []]
    ],
    fantasy: [
      ["流派与魔法", [
        field("fantasy_style", "奇幻流派", [["chivalry", "剑与魔法领主骑士"], ["arcane", "魔导复兴"], ["steam", "蒸汽朋克"], ["mobile", "矿石能源与移动城"], ["urban", "都市异能"]]),
        field("magic", "魔法浓度", options("罕见低魔", "普及魔法", "高魔社会"))
      ]],
      ["种族与神明", [{ ...races, custom: true }, gods, danger("地区危险度")]],
      ["势力与日常", []]
    ],
    future: [
      ["科技与都市", [
        field("tech", "科技分支", options("生态都市", "赛博霓虹", "AI 共生", "虚拟潜行")),
        field("reality", "世界原型", [["real", "地球推演"], ["fictional", "架空都市圈"]])
      ]],
      ["财团与联邦", []]
    ],
    interstellar: [
      ["文明与星域", [
        field("civilization", "文明尺度", options("单星系", "多个星系", "跨银河")),
        field("ecology", "宇宙生态", options("人类殖民", "外星多族", "古文明遗迹"), { multiple: true }),
        danger("星域危险度")
      ]],
      ["星海势力", []]
    ],
    wasteland: [
      ["灾变与重建", [
        field("disaster", "灾变原因", options("天灾矿物", "核辐射", "失控机械", "极寒", "生物异变")),
        field("recovery", "时代阶段", options("避难所", "移动城邦", "重建")),
        danger("荒原危险度")
      ]],
      ["废土社会", []]
    ],
    custom: [
      ["混搭题材", [
        field("mix", "题材积木", themes.filter(theme => theme.id !== "custom").map(theme => [theme.id, theme.label]), { multiple: true, custom: true }),
        text("tech", "科技规则"), text("supernatural", "超自然规则")
      ]],
      ["种族与传奇", [{ ...races, custom: true }, { ...gods, custom: true }, { ...legendary, custom: true }, { ...danger("地区危险度"), custom: true }]],
      ["势力与日常", []]
    ]
  };
  const history = {
    east: options("先秦列国", "汉唐", "唐宋明", "三国", "日本战国"),
    west: options("吉尔伽美什", "古埃及", "希腊城邦", "罗马帝国", "神圣罗马帝国", "大航海时代")
  };
  const societyFields = [
    field("faction_pattern", "主要势力格局", "societies", { custom: true }),
    text("faction_names", "势力名称（选填，Q6 可由 AI 构思）"),
    field("belief", "信仰 / 国教 / 思潮", options("一家独大", "百家争鸣", "世俗实用"), { custom: true }),
    field("occupation", "TA 的社会身份 / 职业", "occupations", { custom: true }),
    field("tone", "叙事基调", [["cozy", "温馨日常"], ["slice_adventure", "风物探索"], ["romantic", "慢节奏浪漫"], ["serious_frontier", "沉稳纪实"]])
  ];
  const land = ["modern", "ancient", "xianxia", "fantasy", "future", "wasteland"];
  const plates = [
    ["pangaea", "盘古大陆", "continental", land],
    ["continents", "多块大陆", "continental", land],
    ["continents_islands", "大陆与岛屿", "coastal_archipelago", land],
    ["archipelago", "群岛海洋", "coastal_archipelago", ["modern", "ancient", "fantasy"]],
    ["fractal", "分形破碎", "coastal_archipelago", ["fantasy", "future", "wasteland"]],
    ["inland_sea", "内海环陆", "coastal_archipelago", ["modern", "ancient", "fantasy"]],
    ["highlands", "高地山原", "continental", ["ancient", "xianxia", "fantasy", "wasteland"]],
    ["wetlands", "千湖湿地", "continental", ["modern", "xianxia", "future"]],
    ["sky_islands", "云海浮空群岛", "sky_islands", ["xianxia", "fantasy", "future"]],
    ["deep_space", "深空星海星图", "deep_space", ["interstellar"]]
  ];
  const styles = [
    ["retro_fantasy_hand_drawn", "复古奇幻手绘"], ["anime_terraced", "二次元清新台地"],
    ["modern_hd_3d", "现代高清 3D"], ["cloud_sky_islands", "云海浮空岛"],
    ["monster_pixel", "宝可梦像素"], ["toy_bricks", "乐高积木"], ["stellaris_stars", "群星星空"]
  ];
  const climates = [
    ["four_seasons", "分明四季", land],
    ["eternal_spring", "四季如春", ["modern", "xianxia", "fantasy", "future", "sky"]],
    ["coastal_monsoon", "海洋季风", ["coast"]],
    ["harsh_frontier", "风沙与霜雪", ["ancient", "fantasy", "wasteland"]],
    ["polar", "极地长冬", ["wasteland", "future"]],
    ["arid_desert", "干旱少雨", ["ancient", "wasteland"]],
    ["cloud_cycle", "云潮与风季", ["sky"], "four_seasons"],
    ["orbital_cycle", "轨道昼夜与人工季节", ["space"], "eternal_spring"]
  ];
  const transport = [
    ["rail", "高铁 / 公路", "land", ["modern", "future"]],
    ["coach_east", "驿马 / 官道", "land", ["ancient_east", "ancient_mixed"]],
    ["coach_west", "马车 / 商旅大道", "land", ["ancient_west", "ancient_mixed"]],
    ["river_boat", "画舫 / 渡船", "sea", ["ancient_east"]],
    ["sail", "帆船 / 商船", "sea", ["ancient_west", "ancient_mixed", "fantasy"]],
    ["ferry", "轮渡 / 海航", "sea", ["modern", "coast"]],
    ["flying_sword", "御剑 / 飞舟", "air", ["xianxia"]],
    ["arcane_gate", "魔导传送门", "air", ["fantasy"]],
    ["airship", "飞艇 / 云海航路", "air", ["fantasy", "sky"]],
    ["maglev", "磁悬浮 / 穹轨", "land", ["future"]],
    ["warp", "跃迁 / 星海航道", "air", ["interstellar", "space"]],
    ["convoy", "越野车队 / 补给公路", "land", ["wasteland"]],
    ["mixed", "多种交通互通", "mixed", []]
  ];
  const carriers = [
    ["apartment", "城市公寓", false, ["modern", "future"]],
    ["courtyard", "四合院 / 宅院", false, ["ancient_east", "ancient_mixed", "xianxia"]],
    ["manor", "庄园 / 行会住宅", false, ["ancient_west", "ancient_mixed", "fantasy"], "courtyard"],
    ["tower", "塔楼 / 工坊", false, ["ancient_west", "fantasy", "xianxia", "future"]],
    ["habitat", "太空居住舱", false, ["interstellar"], "apartment"],
    ["shelter", "避难所 / 营地", false, ["wasteland"], "apartment"],
    ["rv", "旅居房车 / 补给车", true, ["modern", "wasteland"]],
    ["train", "长途列车", true, ["modern", "future", "wasteland"]],
    ["barge", "旅居画舫", true, ["ancient_east", "ancient_mixed"], "airship"],
    ["sailing_home", "远洋帆船", true, ["ancient_west", "ancient_mixed", "fantasy"], "airship"],
    ["airship", "飞舟 / 飞艇", true, ["xianxia", "fantasy"]],
      ["carrier", "移动基地", true, ["interstellar", "future", "wasteland"]]
  ];
  const cityNames = {
    modern: ["晴海湾", "云溪城", "南山镇", "东港", "枫桥里"],
    ancient_east: ["沧浦县", "清河渡", "岚关镇", "明州埠", "槐阴驿"],
    ancient_west: ["灰鹿堡", "白石郡", "金狮港", "松林领", "圣桥城"],
    ancient_mixed: ["双河关", "银帆城", "舶来港", "万商郡", "连桥坊"],
    xianxia: ["沧溟坊", "碧溪渡", "照雪峰", "听潮阁", "栖鹤谷"],
    fantasy: ["银帆港", "鹿溪堡", "霜脊镇", "晨潮湾", "金穗城"],
    future: ["镜潮都会", "青穹城", "磁环站", "新辰湾", "序光城"],
    interstellar: ["天琴站", "辉弧星", "银尘港", "蔚蓝穹顶", "星帆枢纽"],
    wasteland: ["旧堤港", "绿渠站", "石脊哨", "灯塔湾", "集雨城"],
    custom: ["星桥城", "遥湾", "两界关", "云轮港", "荧石镇"]
  };
  const realCities = {
    modern: {
      "东亚": ["东京", "上海", "首尔", "台北", "京都", "横滨", "釜山", "杭州", "名古屋", "大阪", "南京", "神户", "香港", "福冈", "青岛"],
      "南亚": ["德里", "孟买", "达卡", "加德满都", "科伦坡", "卡拉奇", "斋浦尔", "加尔各答", "班加罗尔", "拉合尔", "勒克瑙", "浦那", "海得拉巴", "金奈", "亭可马里"],
      "欧洲": ["巴黎", "伦敦", "罗马", "柏林", "马德里", "维也纳", "布拉格", "华沙", "阿姆斯特丹", "里斯本", "奥斯陆", "赫尔辛基", "雅典", "都柏林", "布鲁塞尔"],
      "美洲": ["纽约", "墨西哥城", "多伦多", "利马", "圣保罗", "蒙特利尔", "波士顿", "芝加哥", "波哥大", "圣地亚哥", "哈瓦那", "基多", "温哥华", "迈阿密", "洛杉矶"],
      "非洲": ["开罗", "内罗毕", "达喀尔", "拉各斯", "开普敦", "突尼斯", "亚的斯亚贝巴", "卡萨布兰卡", "基加利", "坎帕拉", "卢萨卡", "马普托", "罗安达", "阿克拉", "阿尔及尔"],
      "大洋洲": ["悉尼", "墨尔本", "奥克兰", "惠灵顿", "苏瓦", "堪培拉", "珀斯", "阿德莱德", "布里斯班", "达尔文", "基督城", "但尼丁", "凯恩斯", "霍巴特", "莫尔兹比港"],
      "跨文化": ["上海", "新加坡", "伦敦", "伊斯坦布尔", "悉尼", "纽约", "温哥华", "迪拜", "开罗", "巴黎", "蒙特利尔", "吉隆坡", "约翰内斯堡", "里斯本", "鹿特丹"]
    },
    ancient: {
      "先秦列国": ["洛邑", "咸阳", "临淄", "邯郸", "大梁", "郢", "蓟", "新郑", "曲阜", "即墨"],
      "汉唐": ["长安", "洛阳", "成都", "扬州", "广州", "晋阳", "杭州", "泉州", "幽州", "汴州"],
      "唐宋明": ["长安", "洛阳", "成都", "扬州", "广州", "开封", "临安", "泉州", "太原", "苏州"],
      "三国": ["洛阳", "许昌", "成都", "建业", "襄阳", "江陵", "汉中", "寿春", "邺", "武昌"],
      "日本战国": ["京都", "堺", "安土", "小田原", "甲府", "岐阜", "清洲", "春日山", "骏府", "博多"],
      "吉尔伽美什": ["乌鲁克", "乌尔", "基什", "埃里都", "尼普尔", "拉格什", "温马", "舒鲁帕克", "拉尔萨", "伊辛"],
      "古埃及": ["孟菲斯", "底比斯", "赫利奥波利斯", "阿拜多斯", "埃德富", "登德拉", "赫尔莫波利斯", "赛斯", "布巴斯提斯", "阿斯旺"],
      "希腊城邦": ["雅典", "斯巴达", "科林斯", "底比斯", "阿尔戈斯", "米利都", "以弗所", "麦加拉", "锡拉库萨", "埃伊纳"],
      "罗马帝国": ["罗马", "庞贝", "那不勒斯", "亚历山大港", "安条克", "迦太基", "卢格杜努姆", "雅典", "尼科米底亚", "以弗所"],
      "神圣罗马帝国": ["亚琛", "美因茨", "科隆", "纽伦堡", "布拉格", "维也纳", "奥格斯堡", "雷根斯堡", "法兰克福", "班贝格"],
      "大航海时代": ["里斯本", "塞维利亚", "威尼斯", "热那亚", "安特卫普", "阿姆斯特丹", "波尔图", "伦敦", "布里斯托尔", "加的斯"]
    }
  };
  const geology = [
    ["mountain_age", "山脉纪龄", [["young", "年轻"], ["standard", "标准"], ["old", "古老"]]],
    ["rainfall", "降水量", [["low", "偏干"], ["standard", "标准"], ["high", "湿润"]]],
    ["sea_level", "海平面", [["low", "低"], ["standard", "标准"], ["high", "高"]]]
  ];
  function starterResidence() {
    const floor = { id: "f_1", name: "1层", level: 1, grid_cols: 16, grid_rows: 12,
      corridors: [{ id: "cor_1", label: "主走廊", x: 2, y: 5, w: 13, h: 2 }],
      entrance: { x: 0, y: 5, side: "left", label: "主入户门" }, stairs: [] };
    const specs = [
      ["entryway", "玄关", 0, 5, 2, 2, "right"], ["living", "起居室", 2, 1, 4, 4, "bottom"],
      ["dining", "餐厨", 7, 1, 4, 4, "bottom"], ["bathroom", "洗漱间", 12, 1, 3, 4, "bottom"],
      ["bedroom", "主卧", 2, 7, 4, 4, "top"], ["study", "书房", 7, 7, 4, 4, "top"],
      ["workshop", "工坊", 12, 7, 3, 4, "top"]
    ];
    const rooms = specs.map(([id, name, x, y, w, h, side]) => ({
      id: `z_${id}`, name, floor_id: floor.id, weight: 2, w, h, layout: { x, y, w, h },
      room_function: id, room_owner_mode: id === "bedroom" ? "protagonist" : "public", room_owner_name: "",
      door: { x: side === "right" ? x + w - 1 : x + Math.floor(w / 2), y: side === "bottom" ? y + h - 1 : y, side }
    }));
    return { base_floors: [floor], indoor_zones: rooms };
  }

  window.LivingWorldWizardPresets = {
    themes, themePages, history, societies, occupations, societyFields,
    plates, styles, climates, transport, carriers, cityNames, realCities, geology, starterResidence
  };
})();