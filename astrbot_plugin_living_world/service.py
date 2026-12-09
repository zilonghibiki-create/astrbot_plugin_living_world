from __future__ import annotations

import copy
import hashlib
import hmac
import json
import math
import re
from typing import Any


MEMBER_SCORES = {"familiarity": 25, "warmth": 50, "tease_guard": 0}
PRIMARY_SCORES = {"trust": 82, "security": 78, "softness": 70, "pout": 10}
MOOD_SCORES = {"social_battery": 68, "playfulness": 62, "attachment_tension": 38,
               "leader_focus": 60, "exploration_urge": 55}


def studio_scores(body: dict, defaults: dict) -> dict:
    changes = {field: body[field] for field in defaults if field in body}
    if any(type(value) is not int or not 0 <= value <= 100 for value in changes.values()):
        raise ValueError("数值须为 0–100 的整数。")
    return changes


def parse_studio_object(raw_text: str) -> dict[str, Any] | None:
    """提取模型正文中的最外层 JSON 对象。"""
    decoder = json.JSONDecoder()
    text = re.sub(r"<think\b[^>]*>.*?</think\s*>", "", raw_text, flags=re.I | re.S).strip()
    end = 0
    # 从对象起点解码，围栏及前后说明会自然跳过。
    for match in re.finditer(r"[\[{]", text):
        if match.start() < end:
            continue
        try:
            parsed, end = decoder.raw_decode(text, match.start())
        except (ValueError, RecursionError):
            continue
        if isinstance(parsed, dict):
            return parsed
    return None


class OpenWorldBridge:
    def __init__(self, engine: Any) -> None:
        self.engine = engine
        self.context_stamp: tuple[str, str] | None = None
        self.rooms: dict[str, str] = {}
        self.interactions: list[dict[str, str]] = []

    def enabled(self) -> bool:
        return self.engine.enabled and self.engine._cfg_bool("open_world_bridge", "enabled", False)

    def authorize(self, proof: str) -> bool:
        if not self.enabled() or not self.engine._cfg_bool("open_world_bridge", "allow_events", False):
            return False
        digest = self.engine._cfg("open_world_bridge", "event_proof_digest", "")
        return bool(
            isinstance(digest, str)
            and re.fullmatch(r"[0-9a-f]{64}", digest)
            and isinstance(proof, str)
            and re.fullmatch(r"[\x21-\x7e]{32,128}", proof)
            and hmac.compare_digest(digest, hashlib.sha256(proof.encode("ascii")).hexdigest())
        )

    def snapshot(self) -> dict[str, Any] | None:
        with self.engine._lock:
            if not self.enabled():
                self.rooms.clear()
                self.interactions.clear()
                return None
            pack = self.engine.active_pack
            meta, world = pack.get("pack_meta", {}), pack.get("world_config", {})
            state = self.engine.world_state or {}
            day = self.engine.effective_day_key()
            current = state.get("date") == day and self.engine._is_pack_revision_current(state.get("pack_revision"))
            stamp = (day, self.engine._full_pack_revision)
            if self.context_stamp != stamp or not current or not self.engine._cfg_bool("open_world_bridge", "allow_events", False):
                self.rooms.clear()
                self.interactions.clear()
                self.context_stamp = stamp
            clock = self.engine.build_clock_snapshot(day)
            month = int(clock["calendar_date"][5:7])
            season = ("winter", "spring", "summer", "autumn")[(month % 12) // 3]
            cities = {row["name"]: row for row in world.get("cities", [])}
            zones = {row["id"]: row for row in world.get("indoor_zones", []) if row.get("id")}
            profiles = {}
            for row in [*pack.get("characters_dict", []), *world.get("roster", [])]:
                if row.get("name"):
                    profiles.setdefault(row["name"], {}).update({
                        field: row[field] for field in ("portrait_ref", "avatar_ref", "chibi_ref") if row.get(field)
                    })
            travel = state.get("travel", {}) if current else {}
            home = meta.get("home_city") or next(iter(cities), "")
            city = travel.get("city") or home
            mobile = (travel.get("subject") or meta.get("travel_subject")) != "character_solo"
            base, name = self.engine._subject_names("mobile_base" if mobile else "character_solo")
            cruising = travel.get("status") == "cruising"
            now = clock.get("time_numeric", "")
            slot = next((row for row in state.get("daily_schedule", []) if row.get("start", "") <= now < row.get("end", "")), {}) if current else {}
            routes = {}
            for track in state.get("away_tracks", []) if current else []:
                legs, index = track.get("route_legs") or [], track.get("current_leg_index", 0)
                if track.get("status") == "in_transit" and isinstance(index, int) and 0 <= index < len(legs):
                    routes[track.get("name")] = (legs[index].get("from"), legs[index].get("to"), track.get("leg_day"), track.get("leg_total_days"))

            def asset(value: Any) -> str | None:
                return value if isinstance(value, str) and re.fullmatch(r"assets/[0-9a-f]{32}\.(?:png|jpe?g|webp|gif)", value) else None

            def xy(value: Any) -> dict[str, float] | None:
                if not isinstance(value, dict):
                    return None
                x, y = value.get("x"), value.get("y")
                if all(type(part) in (int, float) and math.isfinite(part) for part in (x, y)):
                    return {"x": x, "y": y}
                return None

            def position(row: dict, ident: str, lead: bool = False) -> dict:
                spot = row.get("spot") or ""
                parts = re.split(r"\s*[·／/]\s*", spot)
                room = zones.get(row.get("zone_id")) or next((zone for zone in zones.values() if zone.get("name") in parts), None)
                indoors = row.get("location_type") == "indoor" or (
                    lead and (mobile or (not cruising and city == home))
                    and (room is not None or base in parts or slot.get("source") == "indoor")
                )
                room = (zones.get(self.rooms.get(ident)) or room) if indoors else None
                location_city = (city if mobile else home) if indoors else row.get("city")
                buildings = cities.get(location_city, {}).get("buildings", [])
                building = next((item for item in buildings if (row.get("building_id") and item.get("id") == row.get("building_id")) or item.get("name") in parts), {})
                if indoors:
                    building = next((item for item in buildings if item.get("name") == base), {})
                route = routes.get(row.get("name")) if not lead else None
                if cruising and (lead or (mobile and indoors)):
                    route = (travel.get("from_city"), city, travel.get("day"), travel.get("total_days"))
                world_pos = xy(cities.get(location_city, {}).get("pos"))
                leg = None
                if route:
                    origin, destination, elapsed, duration = route
                    start, end = xy(cities.get(origin, {}).get("pos")), xy(cities.get(destination, {}).get("pos"))
                    fraction = max(0.0, min(1.0, ((elapsed or 1) - 0.35) / max(1, duration or 1)))
                    world_pos = {axis: start[axis] + fraction * (end[axis] - start[axis]) for axis in ("x", "y")} if start and end else None
                    leg = {"from": origin, "to": destination, "progress": fraction}
                profile = profiles.get(row.get("name"), {})
                return {
                    "id": ident, "name": row.get("name"), "role": row.get("role"), "status": row.get("status") or row.get("role"),
                    "city": None if leg else location_city, "building": building.get("name") or (base if indoors else None),
                    "building_id": building.get("id"), "room": room.get("name") if room else None,
                    "room_id": room.get("id") if room else None, "indoors": indoors, "route": leg,
                    "coordinates": {"world": world_pos, "city_grid": xy(building.get("layout")), "floor_grid": xy(room.get("layout")) if room else None},
                    "floor_id": room.get("floor_id") if room else None,
                    "portrait_ref": asset(meta.get("character_portrait_ref") if lead else profile.get("portrait_ref")),
                    "avatar_ref": asset(meta.get("character_avatar_ref") if lead else profile.get("avatar_ref")),
                    "chibi_ref": asset(meta.get("character_chibi_ref") if lead else profile.get("chibi_ref")),
                }

            people = []
            if current:
                people.append(position({"name": name, "role": "主角 TA", "city": city, "spot": slot.get("area"), "status": slot.get("title")}, "ta", True))
                people.extend(position(row, f"npc:{row['name']}") for row in state.get("character_locations", []) if row.get("name"))
            return copy.deepcopy({
                "bridge_version": "1.0", "world": {field: meta.get(field) for field in ("name", "world_style", "base_name", "map_width", "map_height")},
                "world_revision": self.engine._full_pack_revision, "effective_date": day, "state_ready": current,
                "clock": clock, "season": season, "weather": {field: state.get(field) for field in ("weather", "weather_category", "temp_now", "temp_low", "temp_high")} if current else None,
                "characters": people, "indoor_zones": world.get("indoor_zones") or [], "recent_interactions": self.interactions,
            })

    def submit(self, event: dict, *, proof: str) -> dict:
        with self.engine._lock:
            if not self.authorize(proof):
                raise PermissionError("未授权写入开放世界事件。")
            if not isinstance(event, dict) or set(event) - {"type", "actor_id", "room_id", "furniture_id", "effective_date", "world_revision"}:
                raise ValueError("事件格式无效。")
            if any(not isinstance(value, str) or not 1 <= len(value) <= 160 for value in event.values()):
                raise ValueError("事件字段必须是非空短字符串。")
            action, actor, room_id = (event.get(field) for field in ("type", "actor_id", "room_id"))
            if action not in ("room_enter", "furniture_interact") or not actor or not room_id:
                raise ValueError("事件类型或位置无效。")
            snap = self.snapshot()
            if not snap or not snap["state_ready"] or any(event.get(field) != snap[field] for field in ("effective_date", "world_revision")):
                raise ValueError("世界快照已变化，请刷新后重试。")
            person = next((row for row in snap["characters"] if row["id"] == actor and row["indoors"]), None)
            zone = next((row for row in snap["indoor_zones"] if row.get("id") == room_id), None)
            if not person or zone is None:
                raise ValueError("角色当前不在住所，或房间不存在。")
            if action == "room_enter":
                if "furniture_id" in event:
                    raise ValueError("切换房间事件无需家具编号。")
                self.rooms[actor] = room_id
            else:
                furniture = event.get("furniture_id")
                if not furniture or person["room_id"] != room_id or not any(item.get("id") == furniture for item in zone.get("furniture") or []):
                    raise ValueError("角色当前不在该房间，或家具不存在。")
                self.interactions.append({"actor_id": actor, "room_id": room_id, "furniture_id": furniture, "time": snap["clock"]["time_numeric"]})
                del self.interactions[:-32]
            return {"bridge_version": "1.0", "accepted": True}

    def room_updates(self) -> dict[str, str]:
        with self.engine._lock:
            if not self.rooms:
                return {}
            snap = self.snapshot()
            if not snap:
                return {}
            return {
                row["id"]: row["room_id"]
                for row in snap["characters"]
                if row["id"] in self.rooms and row["room_id"] == self.rooms[row["id"]]
            }