"""不调用模型的今日人物行程与实时位置投影。"""

import hashlib
import re

from .room_semantics import room_access, room_function

PERIODS = (("06:00", "09:00"), ("09:00", "12:00"), ("12:00", "17:30"),
           ("17:30", "21:30"), ("21:30", "06:00"))
ROLES = {"on_duty": "今日在场", "returning": "已会合回归", "local_guests": "当地限定熟人"}
AFFINITIES = {
    "study": (r"阅读|读书|写作|安静|read|writ", "翻阅几页书，记下感兴趣的段落"),
    "workshop": (r"手作|手工|机械|实验|修理|craft|mechanic", "收拾材料，继续手边的小制作"),
    "dining": (r"美食|烹饪|茶|料理|cook|\btea\b", "尝点小食，慢慢喝杯茶"),
    "outdoor": (r"运动|园艺|散步|种植|garden|walk|sport", "活动一下身体，看看周围的草木"),
    "living": (r"社交|音乐|聊天|健谈|music|social", "歇歇脚，听一会儿音乐"),
}
PREFERENCES = (("dining", "bathroom", "bedroom", "outdoor"),
               ("study", "workshop", "general"),
               ("outdoor", "living", "dining", "study", "workshop"),
               ("living", "dining", "outdoor", "bedroom"),
               ("bedroom", "study", "living", "general"))


def resolve_npc_slot_at(schedule, hhmm):
    """查询半开时段，凌晨仍属于夜间段。

    Args:
        schedule: 单个 NPC 的五段行程。
        hhmm: 世界时钟的 HH:MM。

    Returns:
        对应行程字典；无匹配时返回 None。
    """
    if not isinstance(hhmm, str) or not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", hhmm):
        return None
    for slot in schedule or ():
        start, end = slot["start"], slot["end"]
        if (start <= hhmm < end if start < end else hhmm >= start or hhmm < end):
            return slot
    return None


def daily_cast(state):
    """从今日名单提取有效出场者及其身份标签。

    Args:
        state: 世界日状态。

    Returns:
        保留名单顺序的人名与标签映射。
    """
    roster = state.get("roster") or {}
    cast = {}
    for field, role in ROLES.items():
        for name in roster.get(field) or ():
            if isinstance(name, str) and name and name != state.get("character_name"):
                cast.setdefault(name, role)
    return cast


def last_minute(end):
    """将排程的排他结束时刻转换成最后一分钟。"""
    hour, minute = map(int, end.split(":"))
    hour, minute = divmod((hour * 60 + minute - 1) % 1440, 60)
    return f"{hour:02d}:{minute:02d}"


def same_place(slot, area, room_id="", building_id=""):
    """用房间或建筑标识匹配地点，缺少标识时使用完整名称。"""
    area = re.sub(r"\s*[·・]\s*", "·", str(area or "").strip())
    if slot["room_name"] and not building_id:
        return (slot["room_id"] == room_id if room_id else
                slot["room_name"] == area.rsplit("·", 1)[-1])
    if slot["building_name"] and not room_id:
        return (slot.get("building_id") == building_id if building_id else
                area in (slot["building_name"], f"{slot['city']}·{slot['building_name']}"))
    return False


def build_npc_schedules(state, wc, mutex, city_name, *, residence_city="", aliases=()):
    """依据世界日和重置序号分配地点；没有安全地点时不强行落位。

    Args:
        state: 当前世界日状态。
        wc: 已规范化的世界配置。
        mutex: 双向硬互斥映射。
        city_name: 今日可到达的城市；在途时为空。
        residence_city: 固定住所所在的城市（如有）。
        aliases: 核心用户称呼。

    Returns:
        人名到五段行程的映射。
    """
    cast = daily_cast(state)
    profiles = {row["name"]: row for row in wc.get("roster", [])}
    city = next((row for row in wc.get("cities", []) if row.get("name") == city_name), {})
    places = []
    for row in wc.get("indoor_zones", []):
        if row.get("name") and row.get("weight", 1) > 0:
            places.append(("indoor", row, room_function(row)))
    for row in city.get("buildings", []):
        if row.get("name") and not row.get("is_ambient"):
            places.append(("city", row, room_function({"name": row["name"], "attr": row.get("type")})))
    building_names = {row["name"] for kind, row, _ in places if kind == "city"}
    for name in city.get("landmarks", []):
        if name not in building_names:
            places.append(("city", {"name": name}, "outdoor"))

    schedules = {name: [] for name in cast}
    permissions = {(name, id(row)): room_access(row, name, profiles.values(), aliases=aliases)
                   for name in cast for kind, row, _ in places if kind == "indoor"}
    previous = {}
    for index, (start, end) in enumerate(PERIODS):
        occupied = {}
        seed = f"{state.get('date')}|{state.get('npc_schedule_revision', 0)}|{start}"
        order = sorted((hashlib.sha256(f"{seed}|{name}".encode()).digest(), name) for name in cast)
        for _, name in order:
            profile = profiles.get(name, {})
            traits = " ".join(str(profile.get(field) or "") for field in ("hobbies", "personality", "tags"))
            night_work = re.search(r"夜猫子|值夜|夜班|夜间值守|night owl|night shift", traits, re.I)
            candidates = []
            choices = {}
            for kind, row, function in places:
                access = permissions.get((name, id(row)), "public")
                own = access == "own"
                if access == "denied":
                    continue
                if kind == "indoor" and cast[name] == ROLES["local_guests"] and not own:
                    continue
                regular = kind == "city" and name in row.get("characters", [])
                if kind == "city" and index in (0, 4) and cast[name] != ROLES["local_guests"] and not (index == 4 and night_work and regular):
                    continue
                place_id = (kind, row.get("id") or row["name"])
                if occupied.get(place_id, set()) & mutex.get(name, set()):
                    continue
                preferences = PREFERENCES[index]
                score = 42 - 7 * preferences.index(function) if function in preferences else 0
                if index in (1, 2, 3) and function in AFFINITIES and re.search(AFFINITIES[function][0], traits, re.I):
                    score += 24 if index in (1, 2) else 12
                if regular:
                    score += (5, 35, 18, 12, 5)[index]
                if index == 4:
                    if own and function == "bedroom":
                        score += 300
                    elif access == "group":
                        score += 220
                    elif night_work and function in ("study", "workshop"):
                        score += 150
                    elif function == "bedroom" or "休息" in row["name"]:
                        score += 100
                    elif function == "living":
                        score += 20
                    elif function == "general" and "公共" in row["name"]:
                        score += 10
                    else:
                        continue
                if index == 0 and own and function == "bedroom":
                    score += 14
                if index != 4 and previous.get(name) == place_id:
                    score -= 23
                noise = hashlib.sha256(f"{seed}|{name}|{place_id}".encode()).digest()[0]
                if kind == "city" and residence_city and city_name != residence_city and cast[name] != ROLES["local_guests"]:
                    continue
                candidates.append((score * 256 + noise * 9, place_id))
                choices[place_id] = (row, function, own)
            slot = dict(start=start, end=end, location="暂离公共视野", room_id="", room_name="",
                        building_name="", activity="暂未安排公开活动")
            if not candidates and index == 4 and cast[name] != ROLES["local_guests"]:
                slot.update(location="公共生活区", room_name="公共生活区", activity="在公共生活区休息")
            if candidates:
                _, place_id = max(candidates)
                row, function, own = choices[place_id]
                occupied.setdefault(place_id, set()).add(name)
                previous[name] = place_id
                indoor = place_id[0] == "indoor"
                activity = ("整理随身物品，准备开始一天", "处理手边的事务", "午后走动，稍作休息",
                            "暂放手边的事，放松片刻", "回到安静处歇息")[index]
                if function == "dining":
                    activity = {0: "吃早餐，整理餐具", 2: "吃午饭，喝杯水", 3: "吃晚饭，收拾餐桌"}.get(index, activity)
                elif index == 0 and function in ("bedroom", "bathroom"):
                    activity = "起床整理床铺" if function == "bedroom" else "洗漱，准备出门"
                elif index == 4 and night_work and not own and function in ("study", "workshop"):
                    activity = "整理值班记录，留意夜间动静"
                elif index in (1, 2, 3) and function in AFFINITIES and (index != 1 or re.search(AFFINITIES[function][0], traits, re.I)):
                    activity = AFFINITIES[function][1]
                    if index == 2:
                        activity = "午饭后" + activity
                    elif index == 3:
                        activity = "晚饭后" + activity
                slot.update(location=row["name"] if indoor else f"{city_name} · {row['name']}",
                            activity=activity, room_id=str(row.get("id") or "") if indoor else "",
                            room_name=row["name"] if indoor else "", building_name="" if indoor else row["name"])
                if not indoor:
                    slot.update(city=city_name, building_id=str(row.get("id") or ""))
                elif residence_city:
                    slot["city"] = residence_city
            schedules[name].append(slot)
    return schedules


def project_npc_locations(state, schedules, hhmm):
    """沿用原出场顺序与外出轨迹，用行程覆盖在场者的位置。

    Args:
        state: 世界日状态。
        schedules: 今日 NPC 行程映射。
        hhmm: 当前世界时间。

    Returns:
        可用于状态接口及背景的轻量位置列表。
    """
    cast = daily_cast(state)
    rows = {row["name"]: dict(row) for row in state.get("character_locations") or [] if row.get("name")}
    for name, slots in schedules.items():
        slot = resolve_npc_slot_at(slots, hhmm)
        if not slot or name not in cast:
            continue
        row = rows.setdefault(name, {"name": name, "role": cast[name]})
        row.update(spot=slot["location"], zone_id=slot["room_id"], building_id=slot.get("building_id", ""),
                   city=slot.get("city") or row.get("city") or (state.get("travel") or {}).get("city") or state.get("base_name", ""),
                   activity=slot["activity"], location_type="indoor" if slot["room_name"] else
                   "city" if slot["building_name"] else "offstage")
    return list(rows.values())