# -*- coding: utf-8 -*-
"""给TA的世界 · 精品世界模板（现代/古代/奇幻）、6 大载体空间蓝图、加载舞台文案与 9 步向导题库。"""
from __future__ import annotations

import copy
from typing import Any

RESIDENCE_LAYOUT_GUIDANCE = (
    "玄关或门厅（含气闸门厅）必须位于首层外墙边缘，外侧直接连通入户门，内侧设门连接主走廊或客厅。"
    "保留通行净空，并避免楼梯、家具和房门互相阻挡。"
)

DEFAULT_ROOM_NAMES = {
    "entryway": "玄关", "bedroom": "主卧", "living": "起居室", "study": "书房",
    "dining": "餐厨", "bathroom": "洗漱间", "workshop": "工坊",
}

# 兼容旧世界包可能保存过的模板 ID
TEMPLATE_ALIASES: dict[str, str] = {
    "modern_daily": "modern",
    "coastal_rv": "modern",
    "trans_rail": "modern",
    "ancient_china": "ancient",
    "xianxia": "ancient",
    "western_fantasy": "fantasy",
    "magic": "fantasy",
    "arcane_tower": "fantasy",
    "steam_airship": "fantasy",
    "azure_archipelago": "fantasy",
    "mobile_carrier": "modern",
    "wasteland_convoy": "modern",
    "deep_space": "fantasy",
    "border_outpost": "modern",
    "custom": "modern",
}

WORLD_TEMPLATES: dict[str, dict[str, Any]] = {
    "modern": {
        "id": "modern",
        "name": "现代",
        "subtitle": "现代都市日常与城际旅居",
        "desc": "贴近现代日常的城市街区、公路铁路渡轮与航班网络，支持居家公寓、旅居房车或城际列车等多种生活载体。",
        "world_style": "modern",
        "away_verb": "外出",
        "default_carrier": "apartment",
        "default_travel_subject": "character_solo",
        "default_travel_mode": "local_daily",
        "default_gen_scope": {
            "allow_dragon_mount": False,
            "allow_portals": False,
            "forbidden_auto_keywords": ["龙巢", "骑龙", "传送门", "传送阵", "飞剑"],
        },
        "default_status_slots": [
            {"id": "budget", "name": "旅费资金", "unit": "元", "slot_role": "currency", "unbounded": True, "value": 360, "max": 0, "daily_cost": 25, "daily_income": 40, "dock_refill": 80, "low_threshold": 60, "rich_threshold": 300, "enabled": True, "low_hint": "手头开销偏紧，盘算着接点零工外快并自己做顿实惠饭"},
            {"id": "supply", "name": "随行补给", "unit": "份", "slot_role": "supply", "unbounded": True, "value": 80, "max": 0, "daily_cost": 8, "daily_income": 0, "dock_refill": 35, "low_threshold": 20, "rich_threshold": 70, "enabled": True, "low_hint": "随身零食与日用补给快见底了，打算顺路去集市补货"},
            {"id": "fuel", "name": "出行电量", "unit": "%", "slot_role": "capacity", "unbounded": False, "value": 88, "max": 100, "daily_cost": 10, "daily_income": 0, "dock_refill": 45, "low_threshold": 22, "rich_threshold": 75, "enabled": False, "low_hint": "车辆电量偏低，计划在下一个服务区顺路补满"},
        ],
        "recommended_facilities": ["公交站", "高铁站", "客运码头", "公路服务区", "机场"],
        "recommended_building_types": ["咖啡茶馆", "商贸街区", "市政机构", "书店场馆", "交通枢纽", "社区诊所", "城市公园", "临街住宅"],
        "recommended_transport_modes": [
            {
                "id": "walk", "name": "步行漫步", "route_type": "land",
                "subjects": ["character_solo"], "default_days": [1, 1], "speed_factor": 1.1, "max_hops_per_day": 1,
                "required_origin_facilities": [], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "road_vehicle", "name": "自驾汽车/旅行房车", "route_type": "land",
                "subjects": ["mobile_base", "character_solo"], "default_days": [1, 2], "speed_factor": 0.9, "max_hops_per_day": 2,
                "required_origin_facilities": [], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "rail", "name": "城际高铁/列车", "route_type": "land",
                "subjects": ["mobile_base", "character_solo"], "default_days": [1, 1], "speed_factor": 0.5, "max_hops_per_day": 3,
                "required_origin_facilities": ["高铁站"], "required_dest_facilities": ["高铁站"], "requires_route_service": True,
            },
            {
                "id": "ferry", "name": "沿海渡轮/客船", "route_type": "sea",
                "subjects": ["mobile_base", "character_solo"], "default_days": [1, 3], "speed_factor": 1.0, "max_hops_per_day": 1,
                "required_origin_facilities": ["客运码头"], "required_dest_facilities": ["客运码头"], "requires_route_service": True,
            },
            {
                "id": "flight", "name": "民航客机", "route_type": "air",
                "subjects": ["character_solo"], "default_days": [1, 1], "speed_factor": 0.35, "max_hops_per_day": 3,
                "required_origin_facilities": ["机场"], "required_dest_facilities": ["机场"], "requires_route_service": True,
            },
        ],
        "starter_pack_patch": {
            "pack_meta": {
                "name": "现代都市日常",
                "desc": "一座气候宜人、街巷烟火气十足的现代海滨与内陆相连都市圈，日常可散步逛老街书店，也可乘列车与渡轮去近郊海湾小住。",
                "world_style": "modern",
                "away_verb": "外出",
                "carrier_type": "apartment",
                "base_name": "晴窗公寓",
            },
            "world_config": {
                "weathers": [
                    "晴朗温和，微风拂过行道树梢|clear",
                    "多云舒爽，天光柔和通透|clear",
                    "午后落下一阵清凉细雨，空气里满是青草气息|rain_storm",
                    "傍晚漫天橙粉与浅紫交织的晚霞|clear",
                    "清晨带起柔和薄雾，太阳升起后逐渐放晴|wind_dust_fog_hot",
                ],
                "base_meals": [
                    "番茄滑蛋盖饭配时蔬清汤",
                    "葱油拌面配溏心煎蛋",
                    "蒜蓉西兰花配照烧鸡腿饭",
                    "鲜虾小馄饨配烤吐司",
                    "土豆牛腩炖饭",
                    "菌菇鸡丝粥配爽口小菜",
                ],
                "carry_items": ["薄荷水果糖", "随身小记事本", "降噪耳机", "保温杯里的温热花茶"],
                "voyage_encounters": [
                    "沿途风物奇遇：车窗外掠过成片起伏的绿丘与远山，夕阳把云层边缘染成蜜糖色",
                    "沿途风物奇遇：途经一处安静的临水小站，站台边开满白色野菊",
                    "沿途风物奇遇：公路服务区飘来现烤红薯与热咖啡的香味，顺路歇了十分钟脚",
                ],
            },
        },
    },
    "ancient": {
        "id": "ancient",
        "name": "古代",
        "subtitle": "华夏古风九州与山河游历",
        "desc": "青砖黛瓦的坊市茶肆、官道驿站与江南画舫水路，适配四合院宅邸或行舟车队，感受四季节气与江湖烟火。",
        "world_style": "ancient",
        "away_verb": "游历",
        "default_carrier": "courtyard",
        "default_travel_subject": "character_solo",
        "default_travel_mode": "cruise",
        "default_gen_scope": {
            "allow_dragon_mount": False,
            "allow_portals": False,
            "forbidden_auto_keywords": ["高铁", "机场", "公交", "汽车", "传送门"],
        },
        "default_status_slots": [
            {"id": "budget", "name": "盘缠银两", "unit": "两", "slot_role": "currency", "unbounded": True, "value": 180, "max": 0, "daily_cost": 10, "daily_income": 15, "dock_refill": 40, "low_threshold": 30, "rich_threshold": 150, "enabled": True, "low_hint": "行囊里的碎银不多了，盘算着进城顺路接点书画药材小活添补盘缠"},
            {"id": "supply", "name": "干粮茶水", "unit": "份", "slot_role": "supply", "unbounded": True, "value": 75, "max": 0, "daily_cost": 8, "daily_income": 0, "dock_refill": 35, "low_threshold": 20, "rich_threshold": 65, "enabled": True, "low_hint": "随身糕饼与茶叶快用完了，准备在下一处集镇市集补足"},
            {"id": "spirit", "name": "灵气内息", "unit": "%", "slot_role": "capacity", "unbounded": False, "value": 92, "max": 100, "daily_cost": 4, "daily_income": 0, "dock_refill": 30, "low_threshold": 25, "rich_threshold": 75, "enabled": False, "low_hint": "连日奔波气机微滞，寻一处清幽茶室静坐调息半日"},
        ],
        "recommended_facilities": ["城门", "驿站", "马厩", "官渡码头", "水路关隘"],
        "recommended_building_types": ["茶楼酒肆", "坊市商铺", "官署书院", "寺观园林", "驿站渡口", "回春医馆", "青瓦民居"],
        "recommended_transport_modes": [
            {
                "id": "walk", "name": "徒步游历", "route_type": "land",
                "subjects": ["character_solo"], "default_days": [2, 4], "speed_factor": 1.2, "max_hops_per_day": 1,
                "required_origin_facilities": [], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "horse", "name": "轻骑快马", "route_type": "land",
                "subjects": ["character_solo"], "default_days": [1, 2], "speed_factor": 0.7, "max_hops_per_day": 2,
                "required_origin_facilities": ["马厩"], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "carriage", "name": "官道马车", "route_type": "land",
                "subjects": ["mobile_base", "character_solo"], "default_days": [2, 4], "speed_factor": 1.0, "max_hops_per_day": 1,
                "required_origin_facilities": ["驿站"], "required_dest_facilities": ["驿站"], "requires_route_service": True,
            },
            {
                "id": "river_boat", "name": "画舫舟船", "route_type": "sea",
                "subjects": ["mobile_base", "character_solo"], "default_days": [2, 5], "speed_factor": 1.0, "max_hops_per_day": 1,
                "required_origin_facilities": ["官渡码头"], "required_dest_facilities": ["官渡码头"], "requires_route_service": True,
            },
        ],
        "starter_pack_patch": {
            "pack_meta": {
                "name": "古风九州行记",
                "desc": "山川锦绣、河网密布的古风九州大地：北有边城关隘与秋霜古道，南有烟雨画舫与青瓦长街。",
                "world_style": "ancient",
                "away_verb": "游历",
                "carrier_type": "courtyard",
                "base_name": "听雨小院",
            },
            "world_config": {
                "weathers": [
                    "惠风和畅，日色穿过檐角竹影|clear",
                    "江南烟雨蒙蒙，青石巷浸润得发亮|rain_storm",
                    "秋水长天，清风拂过柳堤|clear",
                    "山岚薄雾笼罩远峰，午后渐散|wind_dust_fog_hot",
                    "飞雪落檐，炉火温茶正暖|snow_cold",
                ],
                "base_meals": [
                    "清炖竹笋鸡汤配粳米饭",
                    "桂花糖藕配阳春细面",
                    "葱烧鲫鱼配时令青蔬",
                    "枣泥山药糕配温热碧螺春",
                    "莲子百合粥配酱瓜小菜",
                ],
                "carry_items": ["素面折扇", "桂花油纸包点心", "随身小玉佩", "手抄游记册"],
                "voyage_encounters": [
                    "沿途风物奇遇：山道转角忽见满坡野杏初开，溪水叮咚绕过青石古桥",
                    "沿途风物奇遇：渡口老茶摊支起布帘，几盏粗茶配着远江帆影格外惬意",
                    "沿途风物奇遇：林间晚风送来远寺钟声，归鸟成群掠过黛色群山",
                ],
            },
        },
    },
    "fantasy": {
        "id": "fantasy",
        "name": "奇幻",
        "subtitle": "奇幻大陆、魔导高塔与云海远航",
        "desc": "山海辽阔的奇幻与魔导世界：涵盖马车、远洋帆船、云海飞空艇与秘法传送，可自由搭建高塔、飞艇或海船载具。",
        "world_style": "fantasy",
        "away_verb": "历练",
        "default_carrier": "airship",
        "default_travel_subject": "mobile_base",
        "default_travel_mode": "cruise",
        "default_gen_scope": {
            "allow_dragon_mount": True,
            "allow_portals": True,
            "forbidden_auto_keywords": ["高铁", "地铁", "写字楼"],
        },
        "default_status_slots": [
            {"id": "budget", "name": "旅费金币", "unit": "枚", "slot_role": "currency", "unbounded": True, "value": 260, "max": 0, "daily_cost": 15, "daily_income": 20, "dock_refill": 60, "low_threshold": 40, "rich_threshold": 220, "enabled": True, "low_hint": "行囊金币见少，打算去冒险公会接一单顺路委托"},
            {"id": "supply", "name": "旅途补给", "unit": "份", "slot_role": "supply", "unbounded": True, "value": 86, "max": 0, "daily_cost": 9, "daily_income": 0, "dock_refill": 40, "low_threshold": 25, "rich_threshold": 70, "enabled": True, "low_hint": "储藏室里的干果、清水和麦包所剩不多，靠岸后先去集市补货"},
            {"id": "fuel", "name": "魔导能源", "unit": "%", "slot_role": "capacity", "unbounded": False, "value": 85, "max": 100, "daily_cost": 10, "daily_income": 0, "dock_refill": 45, "low_threshold": 22, "rich_threshold": 75, "enabled": True, "low_hint": "晶石储量偏低，需要寻一处工坊或补给港充能检修"},
            {"id": "spirit", "name": "魔力灵韵", "unit": "%", "slot_role": "capacity", "unbounded": False, "value": 90, "max": 100, "daily_cost": 5, "daily_income": 0, "dock_refill": 35, "low_threshold": 25, "rich_threshold": 75, "enabled": False, "low_hint": "魔力波动略显疲乏，泡一杯安神花草茶静坐片刻恢复状态"},
        ],
        "recommended_facilities": ["城门", "驿站马厩", "远洋帆船港", "空艇泊位", "传送法阵"],
        "recommended_building_types": ["旅人酒馆", "冒险公会", "魔导工坊", "秘典书馆", "港口泊位", "疗愈神殿", "石砌街屋"],
        "recommended_transport_modes": [
            {
                "id": "walk", "name": "徒步探险", "route_type": "land",
                "subjects": ["character_solo"], "default_days": [2, 4], "speed_factor": 1.15, "max_hops_per_day": 1,
                "required_origin_facilities": [], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "carriage", "name": "商队马车", "route_type": "land",
                "subjects": ["mobile_base", "character_solo"], "default_days": [2, 4], "speed_factor": 1.0, "max_hops_per_day": 1,
                "required_origin_facilities": [], "required_dest_facilities": [], "requires_route_service": False,
            },
            {
                "id": "sailing_ship", "name": "远洋帆船", "route_type": "sea",
                "subjects": ["mobile_base", "character_solo"], "default_days": [2, 5], "speed_factor": 1.0, "max_hops_per_day": 1,
                "required_origin_facilities": ["远洋帆船港"], "required_dest_facilities": ["远洋帆船港"], "requires_route_service": True,
            },
            {
                "id": "airship", "name": "云海飞空艇", "route_type": "air",
                "subjects": ["mobile_base", "character_solo"], "default_days": [1, 3], "speed_factor": 0.65, "max_hops_per_day": 2,
                "required_origin_facilities": ["空艇泊位"], "required_dest_facilities": ["空艇泊位"], "requires_route_service": True,
            },
            {
                "id": "portal", "name": "星辉传送阵", "route_type": "air",
                "subjects": ["character_solo"], "default_days": [1, 1], "speed_factor": 0.25, "max_hops_per_day": 3,
                "required_origin_facilities": ["传送法阵"], "required_dest_facilities": ["传送法阵"], "requires_route_service": True,
            },
        ],
        "starter_pack_patch": {
            "pack_meta": {
                "name": "星辉奇幻旅途",
                "desc": "群峰与蔚蓝群岛环抱的奇幻大陆：既有繁华港城与秘典高塔，也有云海之上的飞艇航道与古老遗迹。",
                "world_style": "fantasy",
                "away_verb": "历练",
                "carrier_type": "airship",
                "base_name": "微风号飞艇",
            },
            "world_config": {
                "weathers": [
                    "晴空澄澈，高空流云如银丝般舒展|clear",
                    "微风拂过海湾与绿谷，空气里满是松脂清香|clear",
                    "阵雨敲打着石板广场，雨后天边升起双层彩虹|rain_storm",
                    "海雾与云岚轻笼港口灯塔，带着朦胧星辉|wind_dust_fog_hot",
                    "北风卷起细碎霜雪，远方雪峰泛着清冷微光|snow_cold",
                ],
                "base_meals": [
                    "蜂蜜黄油烤麦包配奶油蘑菇浓汤",
                    "香草烤海鱼配柑橘沙拉",
                    "慢炖蔬菜牛肉煲配热红茶",
                    "莓果松饼配温热牛奶",
                    "香料烤禽配烤土豆块",
                ],
                "carry_items": ["星象黄铜罗盘", "装满星辉花干的玻璃小瓶", "旅途手绘风物册", "温热花果茶壶"],
                "voyage_encounters": [
                    "沿途风物奇遇：云海裂隙中倾泻下金色日光柱，远山瀑布像悬在半空的银带",
                    "沿途风物奇遇：夜航时遇见成片发光浮游星尘掠过船舷，微光如碎钻般闪烁",
                    "沿途风物奇遇：在路边古老石碑旁发现了前人留下的风景素描与友善祝愿",
                ],
            },
        },
    },
}

# 6 大多载体内部空间规格
def normalize_carrier(value: Any) -> str:
    """将旧版移动基地名称归并到原有载体标识。"""
    carrier = str(value or "apartment").strip().lower()
    if carrier in {"四层移动母舰", "4层移动母舰基地", "移动母舰基地", "移动基地", "mobile_base", "mothership"}:
        return "carrier"
    return carrier


CARRIER_PROFILES: dict[str, dict[str, Any]] = {
    "apartment": {
        "id": "apartment",
        "name": "普通住宅公寓",
        "desc": "规整舒适的 1~2 层居家格局，入户玄关连通客厅、厨房与安静卧室。",
        "default_subject": "character_solo",
        "floors": [
            {"id": "f_1", "name": "1层 · 起居层", "level": 1, "grid_cols": 16, "grid_rows": 12, "shape": "rect"},
            {"id": "f_2", "name": "2层 · 静谧卧房", "level": 2, "grid_cols": 16, "grid_rows": 12, "shape": "rect"},
        ],
    },
    "courtyard": {
        "id": "courtyard",
        "name": "回字四合院",
        "desc": "中庭留白天井的传统回字合院，正房书斋、东西厢房与后院灶房围绕中庭。",
        "default_subject": "character_solo",
        "floors": [
            {"id": "f_1", "name": "1层 · 回字庭院", "level": 1, "grid_cols": 18, "grid_rows": 14, "shape": "courtyard"},
            {"id": "f_b1", "name": "B1 · 地窖藏室", "level": -1, "grid_cols": 12, "grid_rows": 8, "shape": "rect"},
        ],
    },
    "tower": {
        "id": "tower",
        "name": "渐缩塔楼",
        "desc": "逐层收窄的经典高塔结构：底层迎宾大厅、中层藏书与卧室、顶层观星露台。",
        "default_subject": "character_solo",
        "floors": [
            {"id": "f_b1", "name": "B1 · 地下工坊", "level": -1, "grid_cols": 14, "grid_rows": 12, "shape": "octagon"},
            {"id": "f_1", "name": "1层 · 塔基大厅", "level": 1, "grid_cols": 14, "grid_rows": 12, "shape": "octagon"},
            {"id": "f_2", "name": "2层 · 藏书起居", "level": 2, "grid_cols": 12, "grid_rows": 10, "shape": "octagon"},
            {"id": "f_3", "name": "3层 · 观星顶层", "level": 3, "grid_cols": 10, "grid_rows": 8, "shape": "octagon"},
        ],
    },
    "rv": {
        "id": "rv",
        "name": "旅行房车",
        "desc": "14×5 紧凑流线车厢，配备中置微过道、右侧侧门入户与户外伸缩遮阳篷。",
        "default_subject": "mobile_base",
        "floors": [
            {"id": "f_1", "name": "车厢主层（含侧门与遮阳篷）", "level": 1, "grid_cols": 14, "grid_rows": 5, "shape": "rv"},
        ],
    },
    "train": {
        "id": "train",
        "name": "长途列车",
        "desc": "32×5 串联车厢，前端动力隔音、中段餐车与沙龙、后段静谧卧铺包厢。",
        "default_subject": "mobile_base",
        "floors": [
            {"id": "f_1", "name": "贯通车厢层", "level": 1, "grid_cols": 32, "grid_rows": 5, "shape": "train"},
        ],
    },
    "airship": {
        "id": "airship",
        "name": "梭形飞空艇/海船",
        "desc": "经典梭形船体三层布局：底舱动力储藏、中层生活舱室、顶层观景上层。",
        "default_subject": "mobile_base",
        "floors": [
            {"id": "f_b1", "name": "B1 · 动力底舱", "level": -1, "grid_cols": 22, "grid_rows": 9, "shape": "fuselage"},
            {"id": "f_1", "name": "1层 · 主生活层", "level": 1, "grid_cols": 24, "grid_rows": 10, "shape": "fuselage"},
            {"id": "f_2", "name": "2层 · 顶层观景露台", "level": 2, "grid_cols": 20, "grid_rows": 8, "shape": "fuselage"},
        ],
    },
    "carrier": {
        "id": "carrier",
        "name": "移动基地",
        "desc": "可按需要配置地上与地下楼层的移动住所。",
        "default_subject": "mobile_base",
        "floors": [
            {"id": "f_b1", "name": "B1 · 动力与仓储层", "level": -1, "grid_cols": 26, "grid_rows": 12, "shape": "carrier"},
            {"id": "f_1", "name": "1层 · 主大厅与车库层", "level": 1, "grid_cols": 26, "grid_rows": 12, "shape": "carrier"},
            {"id": "f_2", "name": "2层 · 休整与医疗静区", "level": 2, "grid_cols": 24, "grid_rows": 10, "shape": "carrier"},
            {"id": "f_3", "name": "3层 · 露天停机坪与观景层", "level": 3, "grid_cols": 24, "grid_rows": 10, "shape": "carrier"},
        ],
    },
}

# 5 大世界观舞台加载文案
WORLD_STYLE_LOADERS: dict[str, dict[str, Any]] = {
    "modern": {
        "style": "modern",
        "label": "现代旅行罗盘",
        "titles": ["少女祈祷中 · · ·", "正在整理今日行程 · · ·"],
        "subtitles": [
            "校准罗盘指针，同步{world_name}的今日微风与阳光",
            "正在打开{base_name}的窗帘，查看{city_name}的街角天气",
            "清点随身小物与三餐灵感，准备迎接{city_name}的新一天",
        ],
    },
    "ancient": {
        "style": "ancient",
        "label": "古风水墨星宿",
        "titles": ["少女祈祷中 · · ·", "正在展卷观星 · · ·"],
        "subtitles": [
            "研墨铺纸，细描{world_name}的山川水脉与四时云烟",
            "推开{base_name}雕花窗棂，遥望{city_name}檐外天色",
            "流云过处星宿初明，正为你铺开{city_name}今日风物",
        ],
    },
    "fantasy": {
        "style": "fantasy",
        "label": "西幻双六芒星法阵",
        "titles": ["少女祈祷中 · · ·", "星辉法阵共鸣中 · · ·"],
        "subtitles": [
            "共鸣{world_name}的星轨坐标，点亮远方港城灯火",
            "正在唤醒{base_name}的魔导沙盘，同步{city_name}风讯",
            "星辉落入沙盘海湾，正在编织{city_name}的沿途风物奇遇",
        ],
    },
    "steam": {
        "style": "steam",
        "label": "蒸汽咬合双齿轮",
        "titles": ["少女祈祷中 · · ·", "黄铜齿轮咬合校准中 · · ·"],
        "subtitles": [
            "气压稳定，正为{world_name}绘制今日云海航图",
            "检查{base_name}仪表与风向标，确认{city_name}泊位状态",
            "穿过翻涌白云与蒸汽薄雾，驶向{city_name}的晨光",
        ],
    },
    "scifi": {
        "style": "scifi",
        "label": "星际全息雷达",
        "titles": ["少女祈祷中 · · ·", "星图全息阵列扫描中 · · ·"],
        "subtitles": [
            "正在同步{world_name}的跃迁信标与深空星图",
            "连接{base_name}环境传感矩阵，读取{city_name}气象数据",
            "星云航路校验完成，正在载入{city_name}实时态势",
        ],
    },
}

# 9 步新手建世界向导题库（不含任何第三方或特定作品举例，纯建空间骨架）
WIZARD_CATALOG: dict[str, Any] = {
    "q2_eras": [
        {"id": "modern", "label": "现代日常 / 旅居", "template_id": "modern", "style": "modern", "away_verb": "外出"},
        {"id": "ancient", "label": "古风九州 / 历史架空", "template_id": "ancient", "style": "ancient", "away_verb": "游历"},
        {"id": "xianxia", "label": "东方修仙 / 洞天福地", "template_id": "ancient", "style": "ancient", "away_verb": "历练"},
        {"id": "fantasy", "label": "西幻魔法 / 冒险大陆", "template_id": "fantasy", "style": "fantasy", "away_verb": "历练"},
        {"id": "steam", "label": "蒸汽朋克 / 云海空岛", "template_id": "fantasy", "style": "steam", "away_verb": "航行"},
        {"id": "scifi", "label": "星际科幻 / 深空远征", "template_id": "fantasy", "style": "scifi", "away_verb": "远航"},
        {"id": "wasteland", "label": "战火废土 / 边境哨站", "template_id": "modern", "style": "steam", "away_verb": "巡逻"},
    ],
    "q3_era_specific": {
        "modern": [
            {"key": "city_vibe", "title": "城市生活风貌", "presets": ["海滨慢生活", "繁华商业都市", "安静校园小镇", "公路自驾旅居"]},
            {"key": "social_rhythm", "title": "日常工作与社交节奏", "presets": ["自由职业/远程", "咖啡店与书店日常", "轻松通勤打卡"]},
        ],
        "ancient": [
            {"key": "dynasty", "title": "朝代国号与制度背景", "presets": ["盛世大一统王朝", "江南商埠繁华", "诸侯列国并立", "偏安一隅古镇"]},
            {"key": "jianghu", "title": "江湖势力与门庭", "presets": ["名门书院与茶社", "侠客商帮镖局", "寻常市井百姓"]},
        ],
        "xianxia": [
            {"key": "realm_tier", "title": "境界阶梯设定", "presets": ["炼气/筑基/金丹/元婴", "凡尘/入道/长生", "轻灵气低魔日常"]},
            {"key": "sect_market", "title": "仙门与坊市格局", "presets": ["灵山宗门与山下坊市", "散修云游洞天", "丹坊灵田隐居"]},
        ],
        "fantasy": [
            {"key": "guild_magic", "title": "公会与魔法体系", "presets": ["冒险者公会与元素魔法", "魔导学院与炼金术", "低魔中世纪商旅"]},
            {"key": "races_gods", "title": "种族与神明氛围", "presets": ["多元奇幻种族共存", "古老星神庇佑", "人类王国为主"]},
        ],
        "steam": [
            {"key": "sky_ecology", "title": "云海空岛与蒸汽科技", "presets": ["浮空群岛与飞艇航道", "发条钟表工业都城", "高空灯塔与贸易港"]},
            {"key": "guild_order", "title": "商会与航协秩序", "presets": ["自由飞艇船长联盟", "皇家气象与航运公会", "独立工匠聚落"]},
        ],
        "scifi": [
            {"key": "polity", "title": "星际政体与企业格局", "presets": ["星际联邦与自由港", "跨星系科研考察团", "多元空间站城邦"]},
            {"key": "ftl_tech", "title": "航行科技与生态", "presets": ["跃迁门航道网络", "曲率巡航飞船", "生态穹顶殖民星"]},
        ],
        "wasteland": [
            {"key": "blockade", "title": "封锁线与安全掩体", "presets": ["高墙安全区与前哨站", "移动补给车队", "地下避难城邦"]},
            {"key": "ration", "title": "配给与秩序基调", "presets": ["以物易物补给站", "互助重建聚落", "严密哨卡巡防"]},
        ],
    },
    "q4_geography": [
        {"id": "continental", "label": "辽阔大陆（群山、大河与内陆盆地）"},
        {"id": "coastal_archipelago", "label": "沿海与蔚蓝群岛（港湾、海峡与灯塔）"},
        {"id": "sky_islands", "label": "浮空群岛（云海深谷、飞瀑与风道）"},
        {"id": "deep_space", "label": "深空星海（星系枢纽、星云与小行星带）"},
        {"id": "metro_basin", "label": "都市盆地与近郊湿地（现代河道与公园）"},
    ],
    "q5_climate": [
        {"id": "four_seasons", "label": "分明四季（春夏秋冬随真实月份自动换色）"},
        {"id": "eternal_spring", "label": "四季如春（温暖舒爽、多晴风与轻雨）"},
        {"id": "coastal_monsoon", "label": "海洋季风（夏有阵雨彩虹、冬润微凉）"},
        {"id": "harsh_frontier", "label": "霜雪与风沙并存（显著温差与多变气候）"},
    ],
    "q6_carriers": [
        {"id": "apartment", "label": "普通住宅公寓（固定住所）", "subject": "character_solo"},
        {"id": "courtyard", "label": "回字四合院（固定住所）", "subject": "character_solo"},
        {"id": "tower", "label": "渐缩塔楼（固定住所）", "subject": "character_solo"},
        {"id": "rv", "label": "旅行房车 14×5（移动住所）", "subject": "mobile_base"},
        {"id": "train", "label": "长途列车 32×5（移动住所）", "subject": "mobile_base"},
        {"id": "airship", "label": "梭形飞空艇 / 海船（移动住所）", "subject": "mobile_base"},
        {"id": "carrier", "label": "移动基地", "subject": "mobile_base"},
    ],
    "q7_scope": [
        {"id": "local_daily", "label": "同城与近郊日常（当日往返，悠闲生活）", "city_count": 3},
        {"id": "regional_cruise", "label": "跨省/大区巡游（5~6座风格迥异的城市）", "city_count": 5},
        {"id": "grand_voyage", "label": "宏大远征版图（7~8座枢纽，多条支线）", "city_count": 7},
    ],
    "q8_transport": [
        {"id": "land", "label": "陆路为主（公路/铁路/官道/马车）"},
        {"id": "sea", "label": "水运海航为主（渡轮/画舫/远洋帆船）"},
        {"id": "air", "label": "空中/星海为主（航班/飞空艇/跃迁航道）"},
        {"id": "mixed", "label": "海陆空立体互通（自动按沿途地形择路）"},
    ],
    "q9_tones": [
        {"id": "cozy", "label": "治愈温馨日常"},
        {"id": "slice_adventure", "label": "轻冒险与风物探索"},
        {"id": "romantic", "label": "细腻陪伴与慢节奏浪漫"},
        {"id": "serious_frontier", "label": "沉稳纪实与边境守望"},
    ],
}


def resolve_template_id(raw_id: str) -> str:
    tid = str(raw_id or "").strip().lower()
    if tid in WORLD_TEMPLATES:
        return tid
    return TEMPLATE_ALIASES.get(tid, "modern")


def get_world_template(template_id: str) -> dict[str, Any]:
    return copy.deepcopy(WORLD_TEMPLATES[resolve_template_id(template_id)])


def list_world_templates() -> list[dict[str, Any]]:
    return [copy.deepcopy(v) for v in WORLD_TEMPLATES.values()]


def get_away_verb_for_pack(pack: dict[str, Any] | None) -> str:
    meta = pack.get("pack_meta") if isinstance(pack, dict) and isinstance(pack.get("pack_meta"), dict) else {}
    custom = str(meta.get("away_verb") or "").strip()
    if custom:
        return custom
    tid = resolve_template_id(str(meta.get("world_template") or "modern"))
    return str(WORLD_TEMPLATES.get(tid, {}).get("away_verb") or "外出")


# 多套通用基础美学开屏舞台（当世界观无法匹配特定题材时作为小彩蛋轮换展示）
BASIC_FALLBACK_LOADERS: list[dict[str, Any]] = [
    {
        "style": "basic_starlight",
        "label": "星轨微光",
        "titles": ["少女祈祷中 · · ·", "星光漫卷时 · · ·"],
        "subtitles": [
            "循着柔和星轨展开{world_name}的今日风物",
            "晚风掠过窗沿，正在翻开{city_name}的新一页",
        ],
    },
    {
        "style": "basic_clouds",
        "label": "晴空流云",
        "titles": ["少女祈祷中 · · ·", "云卷云舒间 · · ·"],
        "subtitles": [
            "推开{base_name}的小窗，看一看{city_name}此刻天色",
            "流云缓缓拂过山海，正为你同步今日气息",
        ],
    },
    {
        "style": "basic_lantern",
        "label": "暖灯书页",
        "titles": ["少女祈祷中 · · ·", "案前暖灯初明 · · ·"],
        "subtitles": [
            "点亮案头小灯，整理{world_name}的今日点滴",
            "备好温热茶盏，静待{city_name}的新一天开启",
        ],
    },
]

# 按世界观定制的气象准度、预报表达腔调、专属增补天气与屏蔽违和词
WORLD_STYLE_WEATHER_RULES: dict[str, dict[str, Any]] = {
    "modern": {
        "forecast_accuracy": 0.92,
        "forecast_source": "气象雷达预报",
        "exclude_keywords": ["灵雾", "魔导", "恒星风", "辐射", "尘墙"],
        "extra_weathers": [
            ("晴空微风，阳光洒在街角橱窗上暖融融的", "clear"),
            ("阵雨过后空气清新，路面映着柔和天光", "rain_storm"),
        ],
        "precursors": {
            "rain_storm": "高空卷云逐渐铺厚，气压缓缓走低，空气湿度正在上升",
            "snow_cold": "锋前短暂回暖后北风渐起，云层压低透出冷意",
            "wind_dust_fog_hot": "风力较昨日明显增强，空气略显燥热或起薄雾",
            "catastrophe": "气象雷达监测到强对流云团逼近，气压骤降风势渐猛",
        },
        "work_beats": [
            ("兼职零工", "手头预算偏紧，顺路接了半天整理资料与代送快件的轻松兼职赚点旅费"),
            ("手作小摊", "趁午后人流不错，摆出自己整理的明信片和手绘小卡赚了笔外快"),
        ],
        "shop_beats": [
            ("老街淘物", "预算宽裕心情轻快，在街角小店挑中一枚精致书签和当季手工点心"),
            ("探店散心", "手头充裕，去人气咖啡馆点了招牌甜品慢慢度过惬意午后"),
        ],
    },
    "ancient": {
        "forecast_accuracy": 0.72,
        "forecast_source": "观云农谚",
        "exclude_keywords": ["雷达", "地铁", "恒星", "辐射", "空调"],
        "extra_weathers": [
            ("天朗气清，微风吹动檐角铜铃作响", "clear"),
            ("烟雨如丝，青石板街浸润得清亮温润", "rain_storm"),
            ("晨起山岚薄雾萦绕远山，日出后渐散", "wind_dust_fog_hot"),
        ],
        "precursors": {
            "rain_storm": "日落胭脂泛红、天边生出薄晕，晚风带着湿润水汽",
            "snow_cold": "暖风忽停转作朔风，云脚低垂隐有霜雪寒意",
            "wind_dust_fog_hot": "天际云色微黄，山谷间阵风比昨日紧了几分",
            "catastrophe": "天色骤暗飞鸟低掠，气压闷沉似有大风雨将至",
        },
        "work_beats": [
            ("坊市接活", "盘缠见少，进城替书肆抄录了几卷诗札赚些碎银贴补路费"),
            ("药铺帮手", "顺路去回春堂帮忙分拣晒干药材，得了店主一笔酬劳"),
        ],
        "shop_beats": [
            ("市集添置", "盘缠宽裕，在长街挑了一把素面竹骨折扇和油纸包桂花糕"),
            ("茶楼听曲", "手头宽绰，登上临水茶楼要了一壶好茶听书赏景"),
        ],
    },
    "fantasy": {
        "forecast_accuracy": 0.82,
        "forecast_source": "观星仪与气压观测",
        "exclude_keywords": ["高铁", "地铁", "辐射", "办公楼"],
        "extra_weathers": [
            ("澄澈晴空浮着淡淡星辉余韵，海风和煦", "clear"),
            ("微凉星雨轻落石阶，空气里泛着青草与松脂香", "rain_storm"),
        ],
        "precursors": {
            "rain_storm": "观星仪指针微偏，魔导气压计缓降，远空云层正在聚拢",
            "snow_cold": "北方冷流先推来半日暖意，随后寒风渐起霜气逼人",
            "wind_dust_fog_hot": "高空风带活跃，云雾在山谷与港湾间加速流动",
            "catastrophe": "水晶风向标剧烈震颤，强风暴气团正从远海逼近",
        },
        "work_beats": [
            ("公会委托", "行囊金币偏紧，去冒险公会接了一单轻松的城郊采药与护送委托"),
            ("工坊协理", "帮魔导工坊校准了几枚常规晶石，换得一袋旅费酬金"),
        ],
        "shop_beats": [
            ("集市寻宝", "旅费充裕，在港口奇货摊淘到一枚漂亮星象挂坠和香料甜饼"),
            ("酒馆尝鲜", "预算宽裕，去旅人酒馆点了招牌慢炖锅与果酒犒劳自己"),
        ],
    },
    "steam": {
        "forecast_accuracy": 0.84,
        "forecast_source": "空艇气象台气压计",
        "exclude_keywords": ["地铁", "辐射"],
        "extra_weathers": [
            ("高空云海平阔如絮，顺风平稳舒适", "clear"),
            ("细密蒸汽薄雾拂过铜塔与飞艇栈桥", "wind_dust_fog_hot"),
        ],
        "precursors": {
            "rain_storm": "黄铜气压表指针明显左偏，低空云壁开始发暗变厚",
            "snow_cold": "暖流过后高空急剧降温，风速表读数持续攀升",
            "wind_dust_fog_hot": "云海翻涌加剧，侧风与浓雾正在航道聚集",
            "catastrophe": "空艇气象台拉响强乱流预警，云层深处隐有雷光",
        },
        "work_beats": [
            ("航协短活", "预算偏紧，去空坞帮忙校对了几份货运航图赚取酬劳"),
            ("齿轮检修", "帮商队调试了小型蒸汽风向仪，顺手进账一笔维修费"),
        ],
        "shop_beats": [
            ("钟表集市", "手头宽裕，在蒸汽长街挑中一枚精致发条怀表和热苹果派"),
            ("云台下午茶", "预算充裕，在观云茶座点了红茶与黄油烤饼看飞艇起降"),
        ],
    },
    "scifi": {
        "forecast_accuracy": 0.95,
        "forecast_source": "轨道环境传感阵列",
        "exclude_keywords": ["农谚", "马车", "画舫"],
        "extra_weathers": [
            ("生态穹顶维持清朗晴空模式，微风循环舒爽", "clear"),
            ("穹顶启动温润模拟细雨清洁空气，光线柔和", "rain_storm"),
            ("深空星光通透，观测窗外星云色彩格外分明", "clear"),
        ],
        "precursors": {
            "rain_storm": "环境监测阵列提示湿度曲线上扬，穹顶即将进入降雨调节周期",
            "snow_cold": "外层温控区出现冷锋波动，体感温度正稳步下调",
            "wind_dust_fog_hot": "空间站监测到轻微恒星风扰动，外部航道需留意微粒流",
            "catastrophe": "深空雷达检测到强磁暴潮锋面逼近，外部跃迁航道预警中",
        },
        "work_beats": [
            ("数据整理委托", "信用点余额偏紧，接了一单空间站星图档案校对赚取报酬"),
            ("物资盘点协理", "帮自由港补给站完成了库存核验，领到一笔补贴"),
        ],
        "shop_beats": [
            ("自由港采买", "预算充裕，在商业环廊买了一枚星云投影小摆件与特调果饮"),
            ("观景舱休整", "手头宽裕，在穹顶全景餐厅享用了一顿丰盛餐点"),
        ],
    },
    "wasteland": {
        "forecast_accuracy": 0.65,
        "forecast_source": "哨站残余气象雷达",
        "exclude_keywords": ["春风拂面", "草木嫩芽", "桂花", "花果香"],
        "extra_weathers": [
            ("难得的清澈晴空，远方荒原视野格外开阔", "clear"),
            ("天色灰黄干冷，干燥阵风掠过铁皮屋檐", "wind_dust_fog_hot"),
            ("低沉厚云压在荒原上空，空气带着砂石气息", "wind_dust_fog_hot"),
        ],
        "precursors": {
            "rain_storm": "老旧气压传感器断续报警，西边云层黑沉发闷",
            "snow_cold": "白昼莫名偏暖半日，入暮后北风骤冷温差剧烈",
            "wind_dust_fog_hot": "地平线泛起灰黄色尘线，大气静电读数缓慢抬升",
            "catastrophe": "哨站雷达传回断续警报，厚重沙尘壁正朝安全区推进",
        },
        "work_beats": [
            ("哨站协防与搬运", "手头物资紧张，去补给站帮忙整理净水滤芯与零件换取报酬"),
            ("商队护送短工", "顺路帮过境车队核对货箱清单，赚到一笔辛苦费"),
        ],
        "shop_beats": [
            ("绿洲集市换物", "手头宽裕，在安全区小摊换了一罐珍贵水果罐头与暖手炭炉"),
            ("安稳加餐", "物资充裕，买了新鲜烤馕和热腾腾的肉汤好好吃了一顿"),
        ],
    },
}


def get_weather_rule_for_style(style: str) -> dict[str, Any]:
    s = str(style or "modern").strip().lower()
    if s in WORLD_STYLE_WEATHER_RULES:
        return WORLD_STYLE_WEATHER_RULES[s]
    if s == "xianxia":
        return WORLD_STYLE_WEATHER_RULES["ancient"]
    return WORLD_STYLE_WEATHER_RULES["modern"]


def get_wizard_catalog() -> dict[str, Any]:
    return {
        "templates": list_world_templates(),
        "carriers": [copy.deepcopy(v) for v in CARRIER_PROFILES.values()],
        "loaders": copy.deepcopy(WORLD_STYLE_LOADERS),
        "fallback_loaders": copy.deepcopy(BASIC_FALLBACK_LOADERS),
        "wizard": copy.deepcopy(WIZARD_CATALOG),
    }