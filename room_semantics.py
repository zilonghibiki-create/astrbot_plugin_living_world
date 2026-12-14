"""住所房间标签、归属和日程语义。"""

import re


ROOM_LABELS = {
    "auto": "自动推断", "entryway": "玄关/门厅", "bedroom": "卧室/寝室",
    "dining": "厨房/餐厅", "bathroom": "浴室/洗漱间", "workshop": "工坊/兴趣室",
    "study": "书房/工作区", "living": "客厅/起居室", "outdoor": "阳台/庭院",
    "general": "通用空间",
}
OWNER_MODES = {"public", "protagonist", "core_user", "roster"}
ROOM_HINT = re.compile(r"^(.*?)(?:的)?(?:专属)?(?:单人间|双人间|[多一二三四五六七八九十\d]+人间|卧室|寝室|宿舍|套间|套房|起居室|客房|休息室|房间)$")
ENTRY_NAMES = re.compile(r"玄关|门厅|入口大厅|前厅|入户厅|门廊|\b(?:foyer|entryway|entrance hall|vestibule)\b", re.I)
ROOM_NAMES = {
    "bedroom": r"卧|寝|睡|床|休息舱|套房|套间|宿舍|人间$|厢房|客房|\b(?:bedrooms?|bunkroom|sleeping quarters)\b",
    "dining": r"餐|厨|食|灶房|膳|\b(?:dining|kitchen|galley|canteen)\b",
    "bathroom": r"浴|洗漱|盥洗|卫生间|洗手间|[主客]卫|^卫|\b(?:bathroom|washroom|restroom|lavatory)\b",
    "workshop": r"工坊|实验室|制作|炼金|修理间|工作台|\b(?:workshop|lab|laboratory|studio)\b",
    "study": r"书房|书斋|藏书|阅览|办公|工作|静室|\b(?:study|office|library|workspace)\b",
    "living": r"客厅|起居|会客|正房|沙龙|生活区|休息[区室]|大厅|\b(?:living|lounge|parlor)\b",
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
    name = str(room.get("exclusive_owner") or room.get("room_owner_name") or "").strip()
    if mode not in ("protagonist", "core_user") and name:
        mode = name if name in ("protagonist", "core_user", "public") else "roster"
    mode = mode if mode in OWNER_MODES and (mode != "roster" or name) else "public"
    return {"room_function": function if function in ROOM_LABELS else "auto",
            "room_owner_mode": mode, "room_owner_name": name if mode == "roster" else ""}


def room_access(room, name="", roster=(), *, lead=False, aliases=()):
    """按显式归属、房名和名册分组判断权限，未知专属对象默认拒绝。

    Args:
        room: 房间配置。
        name: 当前人物名，空值用于判断公共空间。
        roster: 名册及分组。
        lead: 是否为主角。
        aliases: 核心用户称呼。

    Returns:
        专属、分组、公共或禁止进入的标记。
    """
    fields = normalize_room_fields(room)
    mode = fields["room_owner_mode"]
    if mode in ("protagonist", "core_user"):
        return "own" if lead and mode == "protagonist" else "denied"
    owner = fields["room_owner_name"]
    title = str(room.get("name") or "").strip()
    if not owner:
        hint = ROOM_HINT.match(title)
        owner = hint[1].strip() if hint else ""
        if owner in aliases:
            return "denied"
        if hint and re.search(r"人间$", title):
            # 分组或人名末尾也可能有数字，先匹配完整名称，再识别剩余容量。
            for person in roster:
                for field in ("name", "group"):
                    prefix = str(person.get(field) or "").strip()
                    if len(prefix) > len(owner) and title.startswith(prefix) and re.fullmatch(
                            r"(?:单|双|[多一二三四五六七八九十\d]+)人间", title[len(prefix):]):
                        owner = prefix
        if owner in ("", "公共", "通用", "共用", "集体", "普通", "共享", "标准", "公用", "访客"):
            return "public"
    if owner in aliases:
        return "denied"
    if owner in ("核心用户", "core_user", "主角", "protagonist"):
        return "own" if lead and owner in ("主角", "protagonist") else "denied"
    if not name:
        return "denied"
    if any(person.get("name") == owner for person in roster):
        return "own" if name == owner else "denied"
    if mode == "public" and re.search(r"宿舍|寝室|人间$", title):
        group = owner.removesuffix("集体").strip()
        if any(person.get("group") == group for person in roster):
            return "group" if any(person.get("name") == name and person.get("group") == group for person in roster) else "denied"
    owners = {part.strip() for part in re.split(r"[,，、&＆/／和]", owner)}
    return "own" if name in owners else "denied"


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


def protagonist_bedroom(rooms, name=""):
    """优先主角专属卧室；没有专属卧室时只选公共卧室。

    Args:
        rooms: 世界包住所房间列表。
        name: 主角名。

    Returns:
        选中的房间，或在没有卧室时返回 None。
    """
    bedrooms = [room for room in rooms if room_function(room) == "bedroom"]
    return next((room for access in ("own", "public") for room in bedrooms
                 if room_access(room, name, lead=True) == access), None)


def room_summary(rooms):
    items = []
    for room in rooms:
        fields = normalize_room_fields(room)
        owner = {"protagonist": "主角专属", "core_user": "核心用户专属"}.get(fields["room_owner_mode"])
        owner = owner or fields["room_owner_name"] or ("公共" if room_access(room) == "public" else "按房名限定")
        items.append(f"{room['name']}（{ROOM_LABELS[room_function(room)]}，{owner}）")
    return "《住所房间功能与归属摘要》" + "、".join(items)