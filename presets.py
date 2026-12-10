# -*- coding: utf-8 -*-
from __future__ import annotations

import copy
from typing import Any

from .room_semantics import label_default_rooms
from .world_templates import WORLD_TEMPLATES


def get_empty_preset() -> dict[str, Any]:
    return {
        "pack_meta": {
            "name": "空白通用世界",
            "version": "1.1.2",
            "author": "给TA的世界",
            "desc": "从零开始自由搭建的世界骨架，可自由添加城市、街区、多载体房屋与海陆空航线。",
            "travel_mode": "local_daily",
            "travel_subject": "character_solo",
            "world_template": "modern",
            "world_style": "modern",
            "away_verb": "外出",
            "carrier_type": "apartment",
            "away_tracking_policy": "by_character",
            "base_name": "小屋",
            "character_name": "",
        },
        "world_config": {
            "indoor_zones": [],
            "base_floors": [],
            "nations": [],
            "cities": [],
            "routes": [],
            "world_terrains": [],
            "transport_modes": [],
            "status_slots": [],
            "route_disruptions": [],
            "event_seeds": [
                {"name": "片刻小憩", "weight": 3, "desc": "找个舒服的角落坐一会儿喝口温水，不急着赶任何事"},
                {"name": "顺路闲聊", "weight": 3, "desc": "和身边碰见的人漫无目的地聊几句轻松日常"},
                {"name": "各忙各的", "weight": 2, "desc": "和熟人待在同一间屋子里安静看书或打理手头小事"},
                {"name": "慢享三餐", "weight": 2, "desc": "好好吃顿合胃口的饭，饭后慢慢散步消食"},
                {"name": "独处放空", "weight": 2, "desc": "看看窗外光线与天色变化，心里泛起轻柔思绪"},
            ],
            "weathers": [
                "晴朗微风，阳光温和|clear",
                "多云舒爽，天色清透|clear",
                "傍晚满天柔和晚霞|clear",
                "细雨微凉，空气清新|rain_storm",
                "夜晚星光清澈明亮|clear",
            ],
            "base_meals": ["家常热菜配米饭", "清爽汤面", "烤面包配热饮", "时令蔬果简餐"],
            "festivals": {},
            "carry_items": ["小记事本", "温热饮品", "随身小糖果"],
            "roster": [],
            "mutex_rules": [],
            "forbidden_characters": [],
            "backup_wardrobe": [],
            "voyage_encounters": [
                "沿途风物奇遇：路边视野突然开阔，微风吹过远方层叠的草坡与云影",
                "沿途风物奇遇：途经一处安静的小亭或站点，偶遇柔和的午后斜阳",
            ],
            "terrain_events": {
                "mountain": ["远望群山层峦叠翠，薄云在山腰缓缓流动"],
                "ocean": ["蔚蓝海面泛起细碎银光，微咸海风拂过耳畔"],
                "river": ["清亮河水沿着河湾流向远方，水鸟贴着水面掠过"],
                "forest": ["茂密林冠筛下斑驳日光，空气里满是清冽木香"],
                "grassland": ["辽阔草甸随风起伏如绿浪，视野一望无际"],
                "wetland": ["浅水芦苇轻轻摇曳，水波倒映着流动的云影"],
                "desert": ["辽远金色沙丘在阳光下勾出柔和弧线，天色格外高远"],
                "hill": ["连绵缓丘铺满草木与弯弯小径，微风清爽宜人"],
                "cloud_sea": ["脚下云海翻涌如絮，远方浮空岛瀑布化作银雾散入长风"],
                "deep_space": ["舷窗外星海深邃，远方淡紫星云与小行星带缓缓旋转"],
            },
        },
        "lore_entries": [],
        "characters_dict": [],
        "persona_splits": {},
        "flavor_eggs": [],
    }


def get_modern_daily_preset() -> dict[str, Any]:
    tmpl = WORLD_TEMPLATES["modern"]
    return {
        "pack_meta": {
            "name": "现代都市 · 晴窗日常",
            "version": "1.1.2",
            "author": "给TA的世界",
            "desc": "气候温和、烟火气十足的现代滨海与内陆相连都市圈：日常可居家休息、逛街角老书店与湿地公园，也可顺着海陆交通去邻近街区小逛。",
            "travel_mode": "local_daily",
            "travel_subject": "character_solo",
            "world_template": "modern",
            "world_style": "modern",
            "away_verb": "外出",
            "carrier_type": "apartment",
            "away_tracking_policy": "by_character",
            "base_name": "晴窗公寓",
            "character_name": "",
        },
        "world_config": {
            "base_floors": [
                {
                    "id": "f_1",
                    "name": "1层 · 起居层",
                    "level": 1,
                    "grid_cols": 16,
                    "grid_rows": 12,
                    "corridors": [
                        {"id": "cor_main", "label": "入户过道", "x": 2, "y": 5, "w": 13, "h": 2}
                    ],
                    "entrance": {"x": 0, "y": 5, "side": "left", "label": "主入户门"},
                    "stairs": [],
                }
            ],
            "indoor_zones": label_default_rooms([
                {
                    "id": "z_entry", "floor_id": "f_1", "name": "玄关", "room_function": "entryway",
                    "layout": {"x": 0, "y": 5, "w": 2, "h": 2},
                    "door": {"x": 1, "y": 5, "side": "right"},
                },
                {
                    "id": "z_living", "floor_id": "f_1", "name": "客厅沙发",
                    "room_function": "living",
                    "attr": "窝着休息、听歌、喝热饮、晒太阳", "tags": ["quiet", "caring", "social"],
                    "noise_level": "normal", "weight": 3, "w": 5, "h": 4,
                    "layout": {"x": 2, "y": 1, "w": 5, "h": 4},
                    "door": {"x": 4, "y": 4, "side": "bottom"},
                },
                {
                    "id": "z_kitchen", "floor_id": "f_1", "name": "厨房与餐桌",
                    "room_function": "dining",
                    "attr": "泡茶、做简单三餐、试做小点心", "tags": ["caring", "social"],
                    "noise_level": "normal", "weight": 2, "w": 5, "h": 4,
                    "layout": {"x": 8, "y": 1, "w": 5, "h": 4},
                    "door": {"x": 10, "y": 4, "side": "bottom"},
                },
                {
                    "id": "z_study", "floor_id": "f_1", "name": "卧室与书桌",
                    "room_function": "bedroom", "room_owner_mode": "protagonist",
                    "attr": "看书、整理笔记、听雨放空、午休", "tags": ["quiet", "scholarly"],
                    "noise_level": "quiet", "weight": 3, "w": 5, "h": 4,
                    "layout": {"x": 2, "y": 7, "w": 5, "h": 4},
                    "door": {"x": 4, "y": 7, "side": "top"},
                },
                {
                    "id": "z_balcony", "floor_id": "f_1", "name": "阳台小花架",
                    "room_function": "outdoor",
                    "attr": "给绿植浇水、吹风、看街景天色", "tags": ["quiet", "outdoor"],
                    "noise_level": "quiet", "weight": 2, "w": 3, "h": 4,
                    "layout": {"x": 8, "y": 7, "w": 3, "h": 4},
                    "door": {"x": 9, "y": 7, "side": "top"},
                },
                {
                    "id": "z_home_study", "floor_id": "f_1", "name": "书房", "room_function": "study",
                    "layout": {"x": 13, "y": 1, "w": 3, "h": 4},
                    "door": {"x": 14, "y": 4, "side": "bottom"},
                },
                {
                    "id": "z_home_bath", "floor_id": "f_1", "name": "洗漱间", "room_function": "bathroom",
                    "layout": {"x": 13, "y": 7, "w": 3, "h": 4},
                    "door": {"x": 14, "y": 7, "side": "top"},
                },
                {
                    "id": "z_home_workshop", "floor_id": "f_1", "name": "工坊", "room_function": "workshop",
                    "layout": {"x": 11, "y": 7, "w": 2, "h": 4},
                    "door": {"x": 12, "y": 7, "side": "top"},
                },
            ]),
            "cities": [
                {
                    "name": "市中心商业街",
                    "region": "市区",
                    "climate": "temperate",
                    "desc": "安静又不失烟火气的现代街区，街角老书店与烘焙咖啡馆相邻。",
                    "landmarks": ["街角老书店", "精品手冲咖啡馆", "露天步行街", "文具杂货铺"],
                    "foods": ["手冲咖啡与肉桂卷", "现烤芝士贝果", "日式蛋包饭", "抹茶千层"],
                    "local_npcs": [],
                    "stay_days": [1, 1],
                    "pos": {"x": 880, "y": 640},
                    "buildings": [
                        {
                            "id": "b_modern_bookstore", "name": "街角老书店", "type": "书店场馆",
                            "desc": "木质书架散发淡淡纸香，靠窗摆着两张阅读木椅。",
                            "events": ["在书店靠窗的位置翻了几页散文集"], "characters": ["书店店主"],
                            "w": 3, "h": 2, "layout": {"x": 3, "y": 3, "w": 3, "h": 2},
                            "facilities": [{"tag": "公交站", "name": "公交站", "enabled": True}],
                        },
                        {
                            "id": "b_modern_cafe", "name": "精品手冲咖啡馆", "type": "咖啡茶馆",
                            "desc": "玻璃橱窗透进暖阳，空气里飘着烘焙豆香与黄油气息。",
                            "events": ["点了一杯温热拿铁和刚出炉的肉桂卷"], "characters": [],
                            "w": 3, "h": 2, "layout": {"x": 7, "y": 3, "w": 3, "h": 2},
                        },
                    ],
                },
                {
                    "name": "城郊湿地公园",
                    "region": "近郊",
                    "climate": "temperate",
                    "desc": "临水木栈道与开阔草坪相连，微风吹过芦苇与湖面。",
                    "landmarks": ["湖畔木栈道", "长椅草坪", "林荫跑道", "观景小亭"],
                    "foods": ["三明治便当", "鲜榨果茶", "现烤鸡肉卷"],
                    "local_npcs": [],
                    "stay_days": [1, 1],
                    "pos": {"x": 1460, "y": 540},
                    "buildings": [
                        {
                            "id": "b_park_pavilion", "name": "观景小亭", "type": "城市公园",
                            "desc": "临水而建的木质观景亭，适合听风看水波。",
                            "events": ["在观景亭长椅上吹了会儿风"], "characters": [],
                            "w": 3, "h": 2, "layout": {"x": 6, "y": 3, "w": 3, "h": 2},
                            "facilities": [{"tag": "客运码头", "name": "客运码头", "enabled": True}],
                        }
                    ],
                },
                {
                    "name": "老街文化巷",
                    "region": "市区",
                    "climate": "temperate",
                    "desc": "青砖灰瓦保留着慢节奏，唱片行、陶艺坊与小吃摊沿巷展开。",
                    "landmarks": ["旧唱片行", "复古茶馆", "手工陶艺坊", "巷口小吃摊"],
                    "foods": ["现包鲜肉馄饨", "桂花酒酿圆子", "热豆浆配煎饼", "红烧牛肉面"],
                    "local_npcs": [],
                    "stay_days": [1, 1],
                    "pos": {"x": 1160, "y": 960},
                    "buildings": [
                        {
                            "id": "b_old_teahouse", "name": "复古茶馆", "type": "咖啡茶馆",
                            "desc": "天井摆着几盆绿植，热茶与桂花点心香气袅袅。",
                            "events": ["在茶馆临窗位喝了一壶桂花乌龙"], "characters": ["邻居林姐"],
                            "w": 3, "h": 2, "layout": {"x": 4, "y": 3, "w": 3, "h": 2},
                            "facilities": [{"tag": "公交站", "name": "公交站", "enabled": True}],
                        }
                    ],
                },
            ],
            "routes": [
                {"from": "市中心商业街", "to": "城郊湿地公园", "days": [1, 1], "route_type": "land", "terrains": ["hill", "wetland"]},
                {"from": "市中心商业街", "to": "老街文化巷", "days": [1, 1], "route_type": "land", "terrains": ["grassland"]},
                {"from": "老街文化巷", "to": "城郊湿地公园", "days": [1, 1], "route_type": "sea", "terrains": ["river", "wetland"]},
            ],
            "world_terrains": [
                {"id": "tr_mtn_1", "name": "翠微山脉", "kind": "mountain", "shape": "polygon", "points": [[560, 260], [740, 210], [920, 250], [880, 380], [640, 390]], "width": 20, "unbuildable": True},
                {"id": "tr_river_1", "name": "清溪河", "kind": "river", "shape": "polyline", "points": [[760, 340], [1040, 480], [1340, 620], [1660, 740], [1920, 820]], "width": 16, "unbuildable": True},
                {"id": "tr_lake_1", "name": "青岚湖", "kind": "lake", "shape": "polygon", "points": [[1860, 720], [2080, 700], [2160, 860], [2020, 980], [1840, 900]], "width": 18, "unbuildable": True},
                {"id": "tr_forest_1", "name": "北麓松林", "kind": "forest", "shape": "polygon", "points": [[1120, 290], [1360, 260], [1420, 410], [1160, 430]], "width": 18, "unbuildable": False},
            ],
            "transport_modes": copy.deepcopy(tmpl["recommended_transport_modes"]),
            "status_slots": copy.deepcopy(tmpl["default_status_slots"]),
            "route_disruptions": [],
            "event_seeds": [
                {"name": "纯坐会儿放空", "weight": 4, "desc": "没什么正事，找个舒服的位置坐十几分钟喝口温水"},
                {"name": "顺路闲聊几句", "weight": 3, "desc": "和身边认识的人随口聊聊天气或今天吃什么"},
                {"name": "各自做自己的事", "weight": 3, "desc": "待在同一个安静房间里看书、听歌或处理杂事"},
                {"name": "慢悠悠吃顿饭", "weight": 3, "desc": "换个新口味吃顿饭，饭后慢慢散步消食"},
                {"name": "看天色发呆", "weight": 2, "desc": "留意到今天的光线或风声很舒服，想起重要的人"},
                {"name": "顺手小采买", "weight": 2, "desc": "出门买一点日常用品、茶叶或新发现的小零食"},
                {"name": "小乌龙插曲", "weight": 1, "desc": "钥匙差点放错兜或出门发现多带了一把伞，笑笑过去"},
            ],
            "weathers": [
                "晴朗温和，带着干净微风|clear",
                "多云薄阳，空气干爽舒服|clear",
                "下午飘了一阵细细的阵雨，随后空气很清新|rain_storm",
                "傍晚满天橙粉色晚霞|clear",
                "微风微凉，很适合穿件薄外套|wind_dust_fog_hot",
                "夜晚星光清澈，抬头就能看到月亮|clear",
            ],
            "base_meals": [
                "番茄滑蛋盖饭配时蔬汤",
                "葱油拌面配煎蛋与小青菜",
                "蒜蓉西兰花配照烧鸡腿饭",
                "鲜虾小馄饨配烤吐司",
                "土豆牛腩炖饭",
                "香煎三文鱼配玉米浓汤",
                "菌菇鸡丝粥配小菜",
            ],
            "festivals": {
                "01-01": {"name": "元旦新年", "foods": ["热腾腾的手工水饺", "新年小甜点"]},
            },
            "carry_items": [
                "半包水果味润喉糖",
                "刚翻了几页的随身口袋书",
                "耳机和一张顺手叠起来的便签纸",
                "一杯温热的便携保温杯茶饮",
            ],
            "roster": [
                {"name": "邻居林姐", "group": "熟人", "tags": ["caring"], "weight": 2, "track_away": False, "transport_preferences": ["walk", "road_vehicle"]},
                {"name": "书店店主", "group": "街头", "tags": ["quiet"], "weight": 2, "track_away": False, "transport_preferences": ["walk"]},
            ],
            "mutex_rules": [],
            "forbidden_characters": [],
            "backup_wardrobe": [
                "浅米色宽松针织开衫配深色半身裙，显得松弛自然",
                "简约白色卫衣搭牛仔裤与帆布鞋，轻快休闲",
                "浅灰风衣内搭高领薄毛衣，适合有风的天气出门",
            ],
            "voyage_encounters": copy.deepcopy(tmpl["starter_pack_patch"]["world_config"]["voyage_encounters"]),
            "terrain_events": get_empty_preset()["world_config"]["terrain_events"],
        },
        "lore_entries": [],
        "characters_dict": [],
        "persona_splits": {
            "private_primary_late_night": "现在已进入深夜私聊时段，语气可以比白天更柔软坦率一点，适合收起白天在外面的防备，轻声聊一点日常心事。",
            "group_chat": "当前处于多人公开群聊：注意许多话并非对你说的，不硬抢每个话题；不把私聊中的私密情绪与约定直接泄露到公开群里。",
        },
        "flavor_eggs": [
            "刚刚顺手给自己泡了一杯热饮放在桌角",
            "刚才路过窗边的时候，觉得今天的光线格外舒服",
            "兜里还揣着早上出门顺手放进去的一颗糖",
        ],
    }