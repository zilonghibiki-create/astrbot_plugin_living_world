"""住所房间标签、归属和日程语义。"""

import re


ROOM_LABELS = {
    "auto": "自动推断", "entryway": "玄关/门厅", "bedroom": "卧室/寝室",
    "dining": "厨房/餐厅", "bathroom": "浴室/洗漱间", "workshop": "工坊/兴趣室",
    "study": "书房/工作区", "living": "客厅/起居室", "outdoor": "阳台/庭院",
    "general": "通用空间",
}
OWNER_MODES = {"public", "protagonist", "roster"}
ENTRY_NAMES = re.compile(r"玄关|门厅|入口大厅|前厅|入户厅|门廊|\b(?:foyer|entryway|entrance hall|vestibule)\b", re.I)
ROOM_NAMES = {
    "bedroom": r"卧|寝|睡|床|休息舱|套房|厢房|客房|\b(?:bedrooms?|bunkroom|sleeping quarters)\b",
    "dining": r"餐|厨|食|灶房|膳|\b(?:dining|kitchen|galley|canteen)\b",
    "bathroom": r"浴|洗漱|盥洗|卫生间|洗手间|[主客]卫|^卫|\b(?:bathroom|washroom|restroom|lavatory)\b",
    "workshop": r"工坊|实验室|制作|炼金|修理间|工作台|\b(?:workshop|lab|laboratory|studio)\b",
    "study": r"书房|书斋|藏书|阅览|办公|工作|静室|\b(?:study|office|library|workspace)\b",
    "living": r"客厅|起居|会客|正房|沙龙|生活区|大厅|\b(?:living|lounge|parlor)\b",
    "outdoor": r"阳台|露台|庭院|户外|前院|后院|花园|花圃|露天|\b(?:balcony|terrace|courtyard|outdoor|garden)\b",
}
ACTIVITIES = {
    "bedroom": r"睡|就寝|午休|起床|醒来|入眠|\b(?:sleep|sleeping|bedtime|nap|wake up|waking up)\b",
    "dining": r"早餐|午餐|晚餐|用餐|吃饭|做饭|烹饪|下厨|\b(?:meal|breakfast|lunch|dinner|cook)\b",
    "bathroom": r"洗漱|沐浴|洗澡|刷牙|淋浴|泡澡|\b(?:shower|bathe|wash up)\b",
    "workshop": r"手工|研发|制作|实验|修理|\b(?:craft|fabricate|experiment)\b",
    "study": r"办公|工作|学习|阅读|读书|看书|写作|\b(?:work|study|read|write)\b",
    "living": r"休闲|会客|闲聊|聊天|放松|小憩|\b(?:relax|chat|socialize)\b",
}


def room_function(room):
    name = str(room.get("name") or "")
    value = str(room.get("room_function") or "auto").strip().lower()
    if ENTRY_NAMES.search(name):
        return "entryway"
    if value in ROOM_LABELS and value != "auto":
        return value
    for text in (name, str(room.get("attr") or "")):
        for function, pattern in ROOM_NAMES.items():
            if re.search(pattern, text, re.I):
                return function
    return "general"


def normalize_room_fields(room):
    function = str(room.get("room_function") or "auto").strip().lower()
    mode = str(room.get("room_owner_mode") or "public").strip().lower()
    name = str(room.get("room_owner_name") or "").strip()
    mode = mode if mode in OWNER_MODES and (mode != "roster" or name) else "public"
    return {"room_function": function if function in ROOM_LABELS else "auto",
            "room_owner_mode": mode, "room_owner_name": name if mode == "roster" else ""}


def label_default_rooms(rooms):
    bedrooms = [room for room in rooms if room_function(room) == "bedroom"]
    lead = next((room for room in bedrooms if "主卧" in room["name"]), bedrooms[0] if bedrooms else None)
    for room in rooms:
        room.update(room_function=room_function(room), room_owner_mode="protagonist" if room is lead else "public", room_owner_name="")
    return rooms


def validate_room_fields(room):
    for field, allowed in (("room_function", ROOM_LABELS), ("room_owner_mode", OWNER_MODES)):
        value = room.get(field)
        if value is not None and (not isinstance(value, str) or value not in allowed):
            return f"{field} 的值无效。"
    name = room.get("room_owner_name")
    if name is not None and not isinstance(name, str):
        return "专属人物名必须是文本。"
    if room.get("room_owner_mode") == "roster" and not (name or "").strip():
        return "指定常驻人物专属时必须选择人物。"
    return ""


def activity_function(title, description):
    for text in (title, description):
        for function, pattern in ACTIVITIES.items():
            if re.search(pattern, text, re.I):
                return function
    return ""


def protagonist_bedroom(rooms):
    """优先主角专属卧室；没有专属卧室时按配置顺序选第一间。

    Args:
        rooms: 世界包住所房间列表。

    Returns:
        选中的房间，或在没有卧室时返回 None。
    """
    bedrooms = [room for room in rooms if room_function(room) == "bedroom"]
    return next((room for room in bedrooms if room.get("room_owner_mode") == "protagonist"),
                bedrooms[0] if bedrooms else None)


def room_summary(rooms):
    items = []
    for room in rooms:
        mode = room.get("room_owner_mode")
        owner = "主角专属" if mode == "protagonist" else (room.get("room_owner_name") if mode == "roster" else "公共")
        items.append(f"{room['name']}（{ROOM_LABELS[room_function(room)]}，{owner}）")
    return "《住所房间功能与归属摘要》" + "、".join(items)