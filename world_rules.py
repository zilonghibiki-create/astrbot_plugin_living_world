# -*- coding: utf-8 -*-
"""给TA的世界 · 世界模板、海陆空三层交通与软偏好寻路、动态航线封锁、同伴行程追踪与多载体空间拼合工坊。"""
from __future__ import annotations

import copy
import datetime as dt
import hashlib
import heapq
import math
import random
import re
import unicodedata
from collections.abc import Mapping
from typing import Any

from .lore_service import _safe_bool, _safe_float, _safe_int, _safe_str_list
from .room_semantics import label_default_rooms, room_function
from .world_templates import (
    CARRIER_PROFILES,
    DEFAULT_ROOM_NAMES,
    WORLD_TEMPLATES,
    get_away_verb_for_pack,
    list_world_templates,
    normalize_carrier,
    resolve_template_id,
)

_VALID_SUBJECTS = frozenset({"mobile_base", "character_solo"})
_VALID_SERVICE_DIRS = frozenset({"both", "forward", "reverse"})
_VALID_ROUTE_TYPES = frozenset({"land", "sea", "air"})
_VALID_AWAY_POLICIES = frozenset({"by_character", "self_only", "all_ensemble"})


def normalize_dynamic_carry_items(items: Any, today: str) -> list[dict[str, Any]]:
    """清理动态随身物件并限制数量。

    Args:
        items: 持久化的候选物件列表。
        today: 当前世界日期，格式为 YYYY-MM-DD。

    Returns:
        过期、重复或格式无效项已移除的最多十二件物件。
    """
    if not isinstance(items, list):
        return []
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, Mapping):
            continue
        name = " ".join(str(item.get("name") or "").split())[:80]
        source_type = str(item.get("source_type") or "")
        expires_on = str(item.get("expires_on") or "")
        if not name or source_type not in {"gift", "bought"} or not expires_on or today > expires_on:
            continue
        normalized = unicodedata.normalize("NFKC", name).casefold()
        if normalized in seen:
            continue
        seen.add(normalized)
        try:
            ttl_days = int(item.get("ttl_days", 7))
        except (TypeError, ValueError):
            ttl_days = 7
        result.append({
            "id": str(item.get("id") or hashlib.sha256(f"{name}|{item.get('obtained_date', '')}".encode()).hexdigest()[:16]),
            "name": name, "source_type": source_type,
            "source_from": " ".join(str(item.get("source_from") or "").split())[:80],
            "location": " ".join(str(item.get("location") or "").split())[:80],
            "obtained_date": str(item.get("obtained_date") or today),
            "ttl_days": max(2, min(14, ttl_days)), "expires_on": expires_on,
            "consumable": item.get("consumable") is True,
            "note": " ".join(str(item.get("note") or "").split())[:160],
        })
    return result[-12:]

_ROUTE_TYPE_LABELS = {
    "land": "陆路",
    "sea": "水运/海航",
    "air": "空运/星海",
}

# 顺序用于消歧：飞空艇不是海船，曲率飞船也不是水运。
_SPEED_TIERS = (
    (None, "air", r"传送|空间门|星门|任意门|\b(?:teleport\w*|portal|stargate|warp gate)\b"),
    (4.2, "air", r"现代航空|航空|飞机|客机|穿梭机|曲率飞船|\b(?:jet|airplane|airliner|aviation|shuttle|spacecraft|spaceship)\b"),
    (3.0, "air", r"飞空艇|飞艇|骑龙|狮鹫|飞行坐骑|御剑|\b(?:airship|dragon|griffin|flying mount|sword flight)\b"),
    (2.0, "land", r"铁路|列车|蒸汽干线|磁浮|磁悬浮|\b(?:rail\w*|train|maglev)\b"),
    (1.45, "sea", r"水路|水运|河船|海运|海船|轮渡|渡轮|海航|\b(?:sea|water|ship|boat|ferry|sailing)\b"),
    (1.25, "land", r"骑马|轻骑|陆行坐骑|驿马|\b(?:horse\w*|cavalry|land mount)\b"),
    (0.75, "land", r"移动基地|陆行要塞|移动城|\b(?:carrier|mobile base|land fortress|mobile city|mothership)\b"),
    (0.6, "land", r"徒步|步行|重载商队|\b(?:walk\w*|foot|heavy caravan)\b"),
    (1.0, "land", r"陆路|公路|汽车|房车|马车|官道|\b(?:road|car|rv|motorhome|carriage)\b"),
)


def transport_tier(label: str) -> tuple[float | None, str] | None:
    """从通用名称或标识识别速度和航线类型。

    Args:
        label: 名称或载体标识。

    Returns:
        速度与航线类型；瞬达速度为 None，未识别时返回 None。
    """
    text = re.sub(r"[_-]", " ", label.lower())
    return next(((speed, route) for speed, route, pattern in _SPEED_TIERS if re.search(pattern, text)), None)

_LEGACY_FALLBACK_MODES: list[dict[str, Any]] = [
    {
        "id": "standard_base",
        "name": "常规移动住所通行",
        "route_type": "land",
        "subjects": ["mobile_base"],
        "default_days": [2, 4],
        "speed_factor": 1.0,
        "max_hops_per_day": 1,
        "required_origin_facilities": [],
        "required_dest_facilities": [],
        "requires_route_service": False,
        "is_default_legacy": True,
    },
    {
        "id": "standard_solo",
        "name": "常规个人出行",
        "route_type": "land",
        "subjects": ["character_solo"],
        "default_days": [1, 3],
        "speed_factor": 1.0,
        "max_hops_per_day": 1,
        "required_origin_facilities": [],
        "required_dest_facilities": [],
        "requires_route_service": False,
        "is_default_legacy": True,
    },
]


def _safe_days_range(val: Any, d1: int = 2, d2: int = 4) -> list[int]:
    if isinstance(val, (list, tuple)) and val:
        a = _safe_int(val[0], d1, 1, 365)
        b = _safe_int(val[-1], d2, 1, 365)
        return [min(a, b), max(a, b)]
    if isinstance(val, (int, float)) and not isinstance(val, bool):
        v = _safe_int(val, d1, 1, 365)
        return [v, v]
    return [min(d1, d2), max(d1, d2)]


def normalize_route_type(raw: Any, fallback: str = "land") -> str:
    s = str(raw or "").strip().lower()
    if s in _VALID_ROUTE_TYPES:
        return s
    if any(k in s for k in ("sea", "water", "ship", "boat", "ferry", "海", "水", "舟", "船", "渡")):
        return "sea"
    if any(k in s for k in ("air", "sky", "flight", "fly", "space", "空", "飞", "航", "云", "星", "传送")):
        return "air"
    return fallback if fallback in _VALID_ROUTE_TYPES else "land"


def normalize_facilities(raw_list: Any) -> list[dict[str, Any]]:
    """归一化建筑设施列表：支持字符串简写或 {tag, name, enabled} 对象，保留启用/停用状态。"""
    if not isinstance(raw_list, list):
        return []
    out: list[dict[str, Any]] = []
    seen_tags: set[str] = set()
    for item in raw_list:
        if isinstance(item, str):
            tag = item.strip()
            if not tag or tag in seen_tags:
                continue
            seen_tags.add(tag)
            out.append({"tag": tag, "name": tag, "enabled": True})
        elif isinstance(item, Mapping):
            tag = str(item.get("tag") or item.get("id") or item.get("name") or "").strip()
            if not tag or tag in seen_tags:
                continue
            seen_tags.add(tag)
            name = str(item.get("name") or tag).strip() or tag
            out.append({"tag": tag, "name": name, "enabled": _safe_bool(item.get("enabled"), True)})
    return out


def normalize_transport_modes(raw_modes: Any) -> list[dict[str, Any]]:
    """归一化交通方式：含海陆空属性 (route_type)，取消硬性能力锁改为软偏好体系。"""
    if not isinstance(raw_modes, list):
        return []
    out: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(raw_modes):
        if not isinstance(item, Mapping):
            continue
        name = str(item.get("name") or "").strip()
        mid = str(item.get("id") or f"mode_{idx + 1}").strip()
        if not name or not mid or mid in seen_ids:
            continue
        seen_ids.add(mid)
        raw_subjs = _safe_str_list(item.get("subjects"))
        subjs = [s for s in raw_subjs if s in _VALID_SUBJECTS] or ["character_solo"]
        max_hops = _safe_int(item.get("max_hops_per_day"), 1, 1, 10)
        if subjs == ["mobile_base"]:
            max_hops = 1
        tier = transport_tier(f"{mid} {name}")
        inferred_rt = normalize_route_type(item.get("route_type"), tier[1] if tier else "land")
        legacy_speed = 1 / _safe_float(item.get("speed_factor"), 1.0, 0.1, 5.0)
        speed = tier[0] if tier else round(_safe_float(
            item.get("speed_multiplier"),
            legacy_speed if item.get("speed_factor") is not None else 1.0,
            0.1, 10.0,
        ), 2)
        out.append({
            "id": mid,
            "name": name,
            "route_type": inferred_rt,
            "subjects": list(dict.fromkeys(subjs)),
            "default_days": _safe_days_range(item.get("default_days"), 2, 4),
            "speed_factor": speed if speed is not None else 1.0,
            "speed_multiplier": speed or 1.0,
            "instant": speed is None,
            "max_hops_per_day": max_hops,
            "required_origin_facilities": list(dict.fromkeys(_safe_str_list(item.get("required_origin_facilities")))),
            "required_dest_facilities": list(dict.fromkeys(_safe_str_list(item.get("required_dest_facilities")))),
            # 保留旧字段兼容展示，但已升级为软偏好不再作为硬锁阻断通行
            "preferred_character_tags": list(dict.fromkeys(_safe_str_list(item.get("preferred_character_tags") or item.get("required_character_tags")))),
            "requires_route_service": _safe_bool(item.get("requires_route_service"), True),
        })
    return out


def normalize_route_services(raw_services: Any) -> list[dict[str, Any]] | None:
    """保留三态语义：None=未写(沿用默认通行)，[]=明确停运，非空列表=仅允许列出的服务。"""
    if raw_services is None or not isinstance(raw_services, list):
        return None
    out: list[dict[str, Any]] = []
    seen_keys: set[tuple[str, str]] = set()
    for item in raw_services:
        if isinstance(item, str):
            mid = item.strip()
            if not mid or (mid, "both") in seen_keys:
                continue
            seen_keys.add((mid, "both"))
            out.append({"mode_id": mid, "direction": "both", "enabled": True})
        elif isinstance(item, Mapping):
            mid = str(item.get("mode_id") or item.get("id") or "").strip()
            if not mid:
                continue
            direction = str(item.get("direction") or "both").strip().lower()
            if direction not in _VALID_SERVICE_DIRS:
                direction = "both"
            if (mid, direction) in seen_keys:
                continue
            seen_keys.add((mid, direction))
            srv: dict[str, Any] = {
                "mode_id": mid,
                "direction": direction,
                "enabled": _safe_bool(item.get("enabled"), True),
            }
            if item.get("days") is not None:
                srv["days"] = _safe_days_range(item.get("days"), 1, 3)
            out.append(srv)
    return out


def normalize_route_disruptions(raw_list: Any) -> list[dict[str, Any]]:
    """归一化动态航线封锁与应急事件列表。"""
    if not isinstance(raw_list, list):
        return []
    out: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, item in enumerate(raw_list):
        if not isinstance(item, Mapping):
            continue
        frm = str(item.get("from") or "").strip()
        to = str(item.get("to") or "").strip()
        if not frm or not to or frm == to:
            continue
        did = str(item.get("id") or f"dis_{idx + 1}_{hashlib.sha1(f'{frm}|{to}'.encode('utf-8')).hexdigest()[:6]}").strip()
        if did in seen_ids:
            continue
        seen_ids.add(did)
        rem = _safe_int(item.get("remaining_days"), 1, 0, 30)
        out.append({
            "id": did,
            "from": frm,
            "to": to,
            "kind": str(item.get("kind") or "storm").strip() or "storm",
            "reason": str(item.get("reason") or "航线临时封锁").strip() or "航线临时封锁",
            "remaining_days": rem,
            "active": _safe_bool(item.get("active"), True) and rem > 0,
            "created_date": str(item.get("created_date") or "").strip(),
        })
    return out


_VALID_SLOT_ROLES = frozenset({"currency", "supply", "ammo", "capacity"})


def _infer_slot_role(sid: str, name: str, unit: str) -> str:
    txt = f"{sid} {name} {unit}".lower()
    if any(k in txt for k in ("budget", "money", "gold", "coin", "cash", "银", "钱", "元", "两", "币", "预算", "盘缠", "资金", "旅费")):
        return "currency"
    if any(k in txt for k in ("ammo", "bullet", "arrow", "弹", "箭", "符箓", "药剂")):
        return "ammo"
    if any(k in txt for k in ("supply", "food", "ration", "water", "补给", "干粮", "口粮", "物资")):
        return "supply"
    return "capacity"


def normalize_status_slots(raw_slots: Any) -> list[dict[str, Any]]:
    """归一化物资与状态槽：支持无上限库存型（金钱/弹药/物资）与有上限容量槽型（能源/魔力）。"""
    if not isinstance(raw_slots, list):
        return []
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for idx, item in enumerate(raw_slots):
        if not isinstance(item, Mapping):
            continue
        sid = str(item.get("id") or f"slot_{idx + 1}").strip()
        name = str(item.get("name") or "").strip()
        if not sid or not name or sid in seen:
            continue
        seen.add(sid)
        unit = str(item.get("unit") or "%").strip()[:8] or "%"
        raw_role = str(item.get("slot_role") or "").strip().lower()
        role = raw_role if raw_role in _VALID_SLOT_ROLES else _infer_slot_role(sid, name, unit)

        if "unbounded" in item and item.get("unbounded") is not None:
            unbounded = _safe_bool(item.get("unbounded"), False)
        else:
            unbounded = (role in {"currency", "ammo"}) and (unit != "%")

        if unbounded:
            mx = _safe_int(item.get("max"), 0, 0, 999_999_999)
            val = _safe_int(item.get("value"), 200, 0, 999_999_999)
            cost_cap = 999_999
            default_low = 50 if role == "currency" else 20
            low_th = _safe_int(item.get("low_threshold"), default_low, 0, 999_999_999)
            default_rich = max(low_th * 4, 240) if role == "currency" else max(low_th * 3, 120)
            rich_th = _safe_int(item.get("rich_threshold"), default_rich, low_th, 999_999_999)
        else:
            mx = _safe_int(item.get("max"), 100, 10, 99999)
            val = _safe_int(item.get("value"), mx, 0, mx)
            cost_cap = mx
            low_th = _safe_int(item.get("low_threshold"), max(10, mx // 4), 0, mx)
            rich_th = _safe_int(item.get("rich_threshold"), max(low_th + 10, int(mx * 0.75)), low_th, mx)

        out.append({
            "id": sid,
            "name": name,
            "unit": unit,
            "slot_role": role,
            "unbounded": unbounded,
            "value": val,
            "max": mx,
            "daily_cost": _safe_int(item.get("daily_cost"), 12 if unbounded and role == "currency" else 6, 0, cost_cap),
            "daily_income": _safe_int(item.get("daily_income"), 0, 0, 999_999),
            "dock_refill": _safe_int(item.get("dock_refill"), 60 if unbounded and role == "currency" else 30, 0, cost_cap),
            "low_threshold": low_th,
            "rich_threshold": rich_th,
            "enabled": _safe_bool(item.get("enabled"), True),
            "low_hint": str(item.get("low_hint") or f"{name}偏低，准备找机会补足").strip(),
            "realm_label": str(item.get("realm_label") or "").strip(),
        })
    return out


# ================= 沿途地形自动识别与海陆空推荐 =================

def _segments_intersect(a1: tuple[float, float], a2: tuple[float, float], b1: tuple[float, float], b2: tuple[float, float]) -> bool:
    def _ccw(p1: tuple[float, float], p2: tuple[float, float], p3: tuple[float, float]) -> bool:
        return (p3[1] - p1[1]) * (p2[0] - p1[0]) > (p2[1] - p1[1]) * (p3[0] - p1[0])
    return _ccw(a1, b1, b2) != _ccw(a2, b1, b2) and _ccw(a1, a2, b1) != _ccw(a1, a2, b2)


def _point_in_polygon(px: float, py: float, pts: list[list[float]]) -> bool:
    inside = False
    n = len(pts)
    if n < 3:
        return False
    j = n - 1
    for i in range(n):
        xi, yi = float(pts[i][0]), float(pts[i][1])
        xj, yj = float(pts[j][0]), float(pts[j][1])
        if ((yi > py) != (yj > py)) and (px < ((xj - xi) * (py - yi)) / ((yj - yi) or 1e-9) + xi):
            inside = not inside
        j = i
    return inside


def _dist_to_segment(px: float, py: float, x1: float, y1: float, x2: float, y2: float) -> float:
    dx, dy = x2 - x1, y2 - y1
    len2 = dx * dx + dy * dy
    if len2 <= 1e-6:
        return math.hypot(px - x1, py - y1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / len2))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


def detect_route_terrains(wc: Mapping[str, Any], from_city: str, to_city: str) -> tuple[list[str], str]:
    """根据世界大地图上的地形图层，自动识别一条航线沿途经过的地形，并推荐海陆空属性 (land/sea/air)。"""
    c1 = _find_city(wc, from_city)
    c2 = _find_city(wc, to_city)
    p1_raw = c1.get("pos") if isinstance(c1, Mapping) else None
    p2_raw = c2.get("pos") if isinstance(c2, Mapping) else None
    if not (isinstance(p1_raw, Mapping) and isinstance(p2_raw, Mapping)):
        return [], "land"
    try:
        x1, y1 = float(p1_raw["x"]), float(p1_raw["y"])
        x2, y2 = float(p2_raw["x"]), float(p2_raw["y"])
    except (KeyError, TypeError, ValueError):
        return [], "land"

    terrains = wc.get("world_terrains") if isinstance(wc.get("world_terrains"), list) else []
    hits: list[str] = []
    samples = 8
    sample_pts = [(x1 + (x2 - x1) * (i / samples), y1 + (y2 - y1) * (i / samples)) for i in range(samples + 1)]
    a1, a2 = (x1, y1), (x2, y2)

    for t in terrains:
        if not isinstance(t, Mapping):
            continue
        kind = str(t.get("kind") or "").strip().lower()
        pts = t.get("points")
        if not kind or not isinstance(pts, list) or len(pts) < 2:
            continue
        shape = str(t.get("shape") or ("polyline" if kind == "river" else "polygon")).lower()
        touched = False
        for i in range(len(pts) - 1):
            b1 = (float(pts[i][0]), float(pts[i][1]))
            b2 = (float(pts[i + 1][0]), float(pts[i + 1][1]))
            if _segments_intersect(a1, a2, b1, b2):
                touched = True
                break
        if not touched:
            if shape == "polygon" and len(pts) >= 3:
                if any(_point_in_polygon(sx, sy, pts) for sx, sy in sample_pts):
                    touched = True
            else:
                half_w = max(12.0, _safe_float(t.get("width"), 16.0) * 0.7)
                for sx, sy in sample_pts:
                    if any(_dist_to_segment(sx, sy, float(pts[i][0]), float(pts[i][1]), float(pts[i + 1][0]), float(pts[i + 1][1])) <= half_w for i in range(len(pts) - 1)):
                        touched = True
                        break
        if touched and kind not in hits:
            hits.append(kind)

    recommended = "land"
    if any(k in hits for k in ("cloud_sea", "deep_space")):
        recommended = "air"
    elif any(k in hits for k in ("ocean", "lake")):
        recommended = "sea"
    elif "river" in hits and not any(k in hits for k in ("mountain", "desert", "hill", "forest")):
        recommended = "sea"
    return hits, recommended


def sync_all_routes_terrains(wc: dict[str, Any]) -> None:
    """为缺失地形或 route_type 的航线自动补齐沿途地形与海陆空推荐类型。"""
    routes = wc.get("routes")
    if not isinstance(routes, list):
        return
    for r in routes:
        if not isinstance(r, dict):
            continue
        frm = str(r.get("from") or "").strip()
        to = str(r.get("to") or "").strip()
        if not frm or not to:
            continue
        detected, rec_type = detect_route_terrains(wc, frm, to)
        if detected and not r.get("terrains"):
            r["terrains"] = detected
        elif isinstance(r.get("terrains"), list):
            r["terrains"] = list(dict.fromkeys(_safe_str_list(r.get("terrains")) + detected))
        if not r.get("route_type"):
            r["route_type"] = rec_type
        else:
            r["route_type"] = normalize_route_type(r.get("route_type"), rec_type)


def validate_transport_and_facilities(wc: Mapping[str, Any]) -> tuple[bool, str]:
    """仅校验数据类型、ID 唯一性、引用与范围合法性，绝不因模板类型拒绝用户手动添加的设施或交通。"""
    raw_modes = wc.get("transport_modes")
    mode_ids: set[str] = set()
    if raw_modes is not None:
        if not isinstance(raw_modes, list):
            return False, "world_config.transport_modes 必须是数组。"
        for m in raw_modes:
            if not isinstance(m, Mapping):
                return False, "world_config.transport_modes 包含无效条目。"
            mid = str(m.get("id") or "").strip()
            mname = str(m.get("name") or "").strip()
            if not mid or not mname:
                return False, "交通方式必须包含非空 id 和 name。"
            if mid in mode_ids:
                return False, f"world_config.transport_modes 存在重复 ID「{mid}」。"
            mode_ids.add(mid)
            subjs = _safe_str_list(m.get("subjects"))
            if subjs and any(s not in _VALID_SUBJECTS for s in subjs):
                return False, f"交通方式「{mname}」的 subjects 只能包含 mobile_base 或 character_solo。"

    for city in wc.get("cities") or []:
        if not isinstance(city, Mapping):
            continue
        for b in city.get("buildings") or []:
            if not isinstance(b, Mapping):
                continue
            facs = b.get("facilities")
            if facs is not None and not isinstance(facs, list):
                return False, f"城市「{city.get('name')}」建筑「{b.get('name')}」的 facilities 必须是数组。"

    for r in wc.get("routes") or []:
        if not isinstance(r, Mapping) or "services" not in r or r.get("services") is None:
            continue
        srvs = r.get("services")
        if not isinstance(srvs, list):
            return False, f"路线 {r.get('from')} -> {r.get('to')} 的 services 必须是数组（或省略）。"
        for s in srvs:
            if isinstance(s, str):
                mid = s.strip()
            elif isinstance(s, Mapping):
                mid = str(s.get("mode_id") or s.get("id") or "").strip()
                d_val = str(s.get("direction") or "both").strip().lower()
                if d_val not in _VALID_SERVICE_DIRS:
                    return False, f"路线服务「{mid}」的方向 direction={d_val!r} 无效。"
            else:
                return False, f"路线 {r.get('from')} -> {r.get('to')} 的 services 包含无效项。"
            if not mid:
                return False, f"路线 {r.get('from')} -> {r.get('to')} 存在空 mode_id 服务。"
            if mode_ids and mid not in mode_ids and mid not in {"standard_base", "standard_solo"}:
                return False, f"路线 {r.get('from')} -> {r.get('to')} 引用了不存在的交通方式「{mid}」。"
    return True, ""


def preview_apply_template(
    pack: Mapping[str, Any],
    template_id: str,
    *,
    options: Mapping[str, Any] | None = None,
    overwrite_existing: bool = False,
) -> dict[str, Any]:
    """纯只读预览套用世界模板的差异：默认只补空项；开启覆盖时仅覆盖同 ID 条目，绝不删除其余自定义交通方式。"""
    tid = resolve_template_id(template_id)
    tmpl = WORLD_TEMPLATES.get(tid)
    if not tmpl:
        return {"ok": False, "message": f"未知的世界模板：{template_id}"}

    opts = dict(tmpl.get("default_gen_scope") or {})
    if isinstance(options, Mapping):
        for k in ("allow_dragon_mount", "allow_portals"):
            if k in options:
                opts[k] = _safe_bool(options[k], bool(opts.get(k, False)))
        if "custom_prompt" in options:
            opts["custom_prompt"] = str(options.get("custom_prompt") or "").strip()[:300]

    rec_modes = copy.deepcopy(tmpl.get("recommended_transport_modes") or [])
    rec_facs = list(tmpl.get("recommended_facilities") or [])

    wc = pack.get("world_config") if isinstance(pack.get("world_config"), Mapping) else {}
    existing_modes = normalize_transport_modes(wc.get("transport_modes"))
    existing_ids = {m["id"] for m in existing_modes}
    rec_ids = {m["id"] for m in rec_modes}

    modes_to_add = [m for m in rec_modes if overwrite_existing or m["id"] not in existing_ids]
    modes_overwritten_ids = [m["id"] for m in rec_modes if overwrite_existing and m["id"] in existing_ids]
    modes_kept = [m["id"] for m in existing_modes if (not overwrite_existing) or (m["id"] not in rec_ids)]

    new_only_count = sum(1 for m in modes_to_add if m["id"] not in existing_ids)
    ow_count = len(modes_overwritten_ids)
    msg_parts = [f"新增 {new_only_count} 种"]
    if ow_count:
        msg_parts.append(f"覆盖同 ID {ow_count} 种")
    return {
        "ok": True,
        "template_id": tid,
        "template_name": tmpl["name"],
        "template_desc": tmpl["desc"],
        "world_style": tmpl.get("world_style", "modern"),
        "away_verb": tmpl.get("away_verb", "外出"),
        "default_carrier": tmpl.get("default_carrier", "apartment"),
        "default_status_slots": copy.deepcopy(tmpl.get("default_status_slots") or []),
        "overwrite_existing": bool(overwrite_existing),
        "gen_scope": opts,
        "recommended_facilities_catalog": list(dict.fromkeys(rec_facs)),
        "recommended_building_types": list(tmpl.get("recommended_building_types") or []),
        "modes_to_add": modes_to_add,
        "modes_overwritten_ids": modes_overwritten_ids,
        "modes_kept_ids": modes_kept,
        "message": (
            f"预览套用【{tmpl['name']}】模板：将{'、'.join(msg_parts)}海陆空推荐交通方式"
            f"（完整保留其余 {len(modes_kept)} 种自定义/既有交通，不修改已有城市建筑/路线/存档）。"
        ),
    }


def apply_template_to_pack(
    pack: dict[str, Any],
    template_id: str,
    *,
    options: Mapping[str, Any] | None = None,
    overwrite_existing: bool = False,
) -> tuple[dict[str, Any], dict[str, Any]]:
    diff = preview_apply_template(pack, template_id, options=options, overwrite_existing=overwrite_existing)
    if not diff.get("ok"):
        return pack, diff
    out = copy.deepcopy(pack)
    meta = out.setdefault("pack_meta", {})
    meta["world_template"] = diff["template_id"]
    meta["world_style"] = diff["world_style"]
    meta["away_verb"] = diff["away_verb"]
    if not meta.get("carrier_type"):
        meta["carrier_type"] = diff["default_carrier"]
    meta["template_gen_scope"] = copy.deepcopy(diff["gen_scope"])
    wc = out.setdefault("world_config", {})

    cur_modes = normalize_transport_modes(wc.get("transport_modes"))
    cur_idx = {m["id"]: i for i, m in enumerate(cur_modes)}
    for m in diff["modes_to_add"]:
        mid = m["id"]
        if mid in cur_idx:
            if overwrite_existing:
                cur_modes[cur_idx[mid]] = copy.deepcopy(m)
        else:
            cur_idx[mid] = len(cur_modes)
            cur_modes.append(copy.deepcopy(m))
    wc["transport_modes"] = cur_modes

    # 仅当当前未配置状态槽时，按模板补入默认状态槽
    if not wc.get("status_slots") and diff.get("default_status_slots"):
        wc["status_slots"] = copy.deepcopy(diff["default_status_slots"])
    return out, diff


def validate_auto_generated_by_template(pack: Mapping[str, Any], candidate_names: list[str]) -> tuple[bool, list[str]]:
    """后端校验自动填入/向导生成内容是否越出当前模板允许范围（绝不用于阻止用户手动编辑）。"""
    meta = pack.get("pack_meta") if isinstance(pack.get("pack_meta"), Mapping) else {}
    tid = resolve_template_id(str(meta.get("world_template") or "modern"))
    tmpl = WORLD_TEMPLATES.get(tid) or WORLD_TEMPLATES["modern"]
    scope = dict(tmpl.get("default_gen_scope") or {})
    if isinstance(meta.get("template_gen_scope"), Mapping):
        scope.update(meta["template_gen_scope"])
    forbidden = list(scope.get("forbidden_auto_keywords") or [])
    if scope.get("allow_dragon_mount"):
        forbidden = [k for k in forbidden if "龙" not in k]
    if scope.get("allow_portals"):
        forbidden = [k for k in forbidden if "传送" not in k]
    blocked = [nm for nm in candidate_names if any(fk and fk in str(nm) for fk in forbidden)]
    return (len(blocked) == 0), blocked


def get_effective_transport_modes(wc: Mapping[str, Any]) -> list[dict[str, Any]]:
    modes = normalize_transport_modes(wc.get("transport_modes"))
    return modes if modes else copy.deepcopy(_LEGACY_FALLBACK_MODES)


def has_real_transport_enabled(wc: Mapping[str, Any]) -> bool:
    if normalize_transport_modes(wc.get("transport_modes")):
        return True
    for r in wc.get("routes") or []:
        if isinstance(r, Mapping) and "services" in r and r.get("services") is not None:
            return True
    return False


def get_city_facility_status(city_obj: Mapping[str, Any] | None) -> dict[str, str]:
    """返回城市设施状态映射：enabled（至少一栋启用）/ disabled（存在但全部停用）。"""
    status: dict[str, str] = {}
    if not isinstance(city_obj, Mapping):
        return status
    for b in city_obj.get("buildings") or []:
        if not isinstance(b, Mapping):
            continue
        for fac in normalize_facilities(b.get("facilities")):
            for key in (fac["tag"], fac["name"]):
                if not key:
                    continue
                if fac["enabled"]:
                    status[key] = "enabled"
                elif key not in status:
                    status[key] = "disabled"
    return status


def _city_aliases(city: Mapping[str, Any]) -> set[str]:
    """返回城市 ID、完整名称及区域前缀归一化后的名称别名。"""
    names = {str(city.get(field) or "").strip() for field in ("id", "city_id", "name", "short_name", "alias")}
    names.update(name.rsplit("·", 1)[-1].strip() for name in tuple(names) if "·" in name)
    names.discard("")
    return names


def _resolve_city_name(wc: Mapping[str, Any], name: str) -> str:
    """将城市 ID、完整名或简称解析为世界配置中的规范城市名。"""
    wanted = str(name or "").strip()
    if not wanted:
        return ""
    wanted_short = wanted.rsplit("·", 1)[-1].strip()
    cities = [c for c in wc.get("cities") or [] if isinstance(c, Mapping)]
    exact = [c for c in cities if wanted in _city_aliases(c)]
    matches = exact or [c for c in cities if wanted_short in _city_aliases(c)]
    if len(matches) == 1:
        return str(matches[0].get("name") or matches[0].get("id") or wanted).strip()
    return wanted


def _find_city(wc: Mapping[str, Any], name: str) -> Mapping[str, Any] | None:
    wanted = str(name or "").strip()
    cities = [c for c in wc.get("cities") or [] if isinstance(c, Mapping)]
    exact = [c for c in cities if wanted and wanted in {
        str(c.get(field) or "").strip() for field in ("id", "city_id", "name")
    }]
    if len(exact) == 1:
        return exact[0]
    matches = [c for c in cities if wanted and wanted in _city_aliases(c)]
    return matches[0] if len(matches) == 1 else None


def find_active_disruption(wc: Mapping[str, Any], from_city: str, to_city: str) -> dict[str, Any] | None:
    """检查两城之间是否存在生效中的动态航线封锁。"""
    for d in normalize_route_disruptions(wc.get("route_disruptions")):
        if not d.get("active") or d.get("remaining_days", 0) <= 0:
            continue
        df, dt = _resolve_city_name(wc, d["from"]), _resolve_city_name(wc, d["to"])
        frm, dst = _resolve_city_name(wc, from_city), _resolve_city_name(wc, to_city)
        if (df == frm and dt == dst) or (df == dst and dt == frm):
            return d
    return None


def tick_route_disruptions(
    wc: Mapping[str, Any],
    *,
    weather_cat: str,
    today_date: str,
    advance: bool,
    trigger_prob: float = 0.04,
) -> list[dict[str, Any]]:
    """跨日推进航线封锁剩余天数；在恶劣天气日可自然触发 1 条短期临时封锁（在途者走完，未出发者自动绕行）。"""
    cur = normalize_route_disruptions(wc.get("route_disruptions"))
    if not advance:
        return cur
    next_list: list[dict[str, Any]] = []
    for d in cur:
        rem = d["remaining_days"] - 1
        if rem > 0 and d.get("active", True):
            d["remaining_days"] = rem
            next_list.append(d)

    routes = [r for r in (wc.get("routes") or []) if isinstance(r, Mapping) and r.get("from") and r.get("to")]
    if routes and len(next_list) < 2 and weather_cat in {"catastrophe", "rain_storm", "snow_cold"}:
        eff_prob = min(0.35, trigger_prob * (4.0 if weather_cat == "catastrophe" else 1.5))
        if random.random() < eff_prob:
            cand = random.choice(routes)
            frm, to = str(cand["from"]).strip(), str(cand["to"]).strip()
            rt = normalize_route_type(cand.get("route_type"), "land")
            already = any(
                (x["from"] == frm and x["to"] == to) or (x["from"] == to and x["to"] == frm)
                for x in next_list
            )
            if not already:
                reason_map = {
                    "sea": "海上暴风雨与大浪导致渡航临时封锁",
                    "air": "高空强气流与雷暴云团导致航线临时停飞",
                    "land": "暴雨/风雪导致路段临时管制绕行",
                }
                next_list.append({
                    "id": f"dis_{today_date.replace('-', '')}_{random.randint(100, 999)}",
                    "from": frm,
                    "to": to,
                    "kind": "weather_blockade",
                    "reason": reason_map.get(rt, "极端天气导致航线临时封锁"),
                    "remaining_days": random.randint(1, 2),
                    "active": True,
                    "created_date": today_date,
                })
    return next_list


def evaluate_route_segment(
    wc: Mapping[str, Any],
    from_city: str,
    to_city: str,
    *,
    subject: str,
    character_tags: list[str] | None = None,
    transport_preferences: list[str] | None = None,
    ignore_disruption: bool = False,
) -> dict[str, Any]:
    """统一判断 from_city -> to_city 的路线海陆空类型、沿途地形、封锁状态、两端设施与软偏好排序。"""
    subj = subject if subject in _VALID_SUBJECTS else "mobile_base"
    from_city = _resolve_city_name(wc, from_city)
    to_city = _resolve_city_name(wc, to_city)
    pref_set = {p.strip().lower() for p in (_safe_str_list(transport_preferences) + _safe_str_list(character_tags)) if p.strip()}
    orig_city = _find_city(wc, from_city)
    dest_city = _find_city(wc, to_city)
    orig_facs = get_city_facility_status(orig_city)
    dest_facs = get_city_facility_status(dest_city)

    matched_routes: list[tuple[Mapping[str, Any], bool]] = []
    for r in wc.get("routes") or []:
        if not isinstance(r, Mapping):
            continue
        rf = _resolve_city_name(wc, str(r.get("from") or ""))
        rt = _resolve_city_name(wc, str(r.get("to") or ""))
        if rf == from_city and rt == to_city:
            matched_routes.append((r, True))
        elif rf == to_city and rt == from_city:
            matched_routes.append((r, False))

    if not matched_routes:
        return {
            "from": from_city, "to": to_city, "has_route": False, "legacy_mode": False,
            "route_type": "land", "terrains": [], "disrupted": False, "disruption_reason": "",
            "suspended": False, "usable": False, "available_services": [], "unavailable_services": [],
            "summary_reason": "两地之间没有已连接的路线",
        }

    # 检查动态封锁（未出发者绕行，在途者 ignore_disruption=True 可走完）
    disruption = None if ignore_disruption else find_active_disruption(wc, from_city, to_city)
    primary_route = matched_routes[0][0]
    detected_terrains, rec_type = detect_route_terrains(wc, from_city, to_city)
    route_terrains = list(dict.fromkeys(_safe_str_list(primary_route.get("terrains")) + detected_terrains))
    route_type = normalize_route_type(primary_route.get("route_type"), rec_type)

    if disruption is not None:
        return {
            "from": from_city, "to": to_city, "has_route": True, "legacy_mode": False,
            "route_type": route_type, "terrains": route_terrains,
            "disrupted": True, "disruption_reason": disruption["reason"],
            "disruption_remaining_days": disruption["remaining_days"],
            "suspended": False, "usable": False, "available_services": [],
            "unavailable_services": [{"mode_id": "_disruption", "mode_name": "动态封锁", "reasons": [f"{disruption['reason']}（预计剩余 {disruption['remaining_days']} 天）"]}],
            "summary_reason": f"航线临时封锁：{disruption['reason']}（剩余 {disruption['remaining_days']} 天，未出发者将自动绕行）",
        }

    modes = get_effective_transport_modes(wc)
    mode_map = {m["id"]: m for m in modes}
    for lm in _LEGACY_FALLBACK_MODES:
        mode_map.setdefault(lm["id"], lm)

    available: list[dict[str, Any]] = []
    unavailable: list[dict[str, Any]] = []
    any_legacy = False
    all_suspended = True
    all_wrong_dir = True

    def _pref_score(m: Mapping[str, Any]) -> int:
        score = 0
        mid_l = str(m.get("id") or "").lower()
        mnm_l = str(m.get("name") or "").lower()
        mrt = normalize_route_type(m.get("route_type"), "land")
        if mid_l in pref_set or mnm_l in pref_set or mrt in pref_set:
            score += 20
        for pt in _safe_str_list(m.get("preferred_character_tags")):
            if pt.lower() in pref_set:
                score += 10
        if mrt == route_type:
            score += 6
        return score

    def _check_mode_fit(m: Mapping[str, Any], base_days: list[int], is_legacy: bool, r_type: str, manual_days=None) -> None:
        reasons: list[str] = []
        if subj not in (m.get("subjects") or []):
            reasons.append("当前住所/主体类型不适用此交通方式")
        m_rt = normalize_route_type(m.get("route_type"), "land")

        if not m.get("instant") and not m.get("is_default_legacy") and m_rt != r_type:
            r_lbl = _ROUTE_TYPE_LABELS.get(r_type, r_type)
            m_lbl = _ROUTE_TYPE_LABELS.get(m_rt, m_rt)
            reasons.append(f"{r_lbl}航线无法使用{m_lbl}交通方式")

        for req_f in m.get("required_origin_facilities") or []:
            st = orig_facs.get(req_f)
            if st == "disabled":
                reasons.append(f"起点设施「{req_f}」已停用")
            elif st != "enabled":
                reasons.append(f"起点缺少设施「{req_f}」")
        for req_f in m.get("required_dest_facilities") or []:
            st = dest_facs.get(req_f)
            if st == "disabled":
                reasons.append(f"终点设施「{req_f}」已停用")
            elif st != "enabled":
                reasons.append(f"终点缺少设施「{req_f}」")
        if reasons:
            unavailable.append({"mode_id": m["id"], "mode_name": m["name"], "route_type": m_rt, "reasons": reasons})
            return
        instant = bool(m.get("instant"))
        sf = m.get("speed_multiplier", 1.0)
        if subj == "mobile_base" and not instant:
            carrier = str(wc.get("cruise_carrier") or "")
            # 通用船体布局同时用于海船和飞空艇，由航线介质消歧。
            tier = transport_tier("sea" if carrier == "airship" and r_type == "sea" else carrier)
            if tier and tier[0] is not None:
                sf = tier[0]
        if m.get("is_default_legacy") and subj == "character_solo":
            sf = {"sea": 1.45, "air": 4.2}.get(r_type, 1.0)
        effective = manual_days if manual_days is not None else (
            [1, 1] if instant else [max(1, math.ceil(day / sf)) for day in base_days])
        available.append({
            "mode_id": m["id"],
            "mode_name": m["name"],
            "route_type": m_rt,
            "days": list(base_days),
            "effective_days": effective,
            "instant": instant and effective[-1] <= 1,
            "speed_factor": sf,
            "max_hops_per_day": 1 if subj == "mobile_base" else _safe_int(m.get("max_hops_per_day"), 1, 1, 10),
            "preference_score": _pref_score(m),
            "is_legacy": is_legacy,
        })

    for r, is_forward in matched_routes:
        if (not is_forward) and _safe_bool(r.get("one_way"), False):
            unavailable.append({"mode_id": "_direction", "mode_name": "路线方向", "reasons": [f"该路线为单向（仅支持 {r.get('from')} ➔ {r.get('to')}）"]})
            continue
        all_wrong_dir = False
        r_days = _safe_days_range(r.get("days"), 2, 4)
        r_type = normalize_route_type(r.get("route_type"), route_type)
        srvs = normalize_route_services(r.get("services"))

        if srvs is None:
            any_legacy = True
            all_suspended = False
            custom_modes = normalize_transport_modes(wc.get("transport_modes"))
            free_modes = [
                m for m in modes
                if not _safe_bool(m.get("requires_route_service"), True)
                and (m.get("is_default_legacy") or normalize_route_type(m.get("route_type"), "land") == r_type)
            ]
            # 只有当作者未给该路线类型(如陆路)定义任何自定义交通方式时，才回退到旧版默认通行，绝不绕过 requires_route_service
            has_custom_for_type = any(normalize_route_type(m.get("route_type"), "land") == r_type for m in custom_modes)
            if not free_modes and not has_custom_for_type:
                free_modes = [lm for lm in _LEGACY_FALLBACK_MODES if subj in lm["subjects"]]
            for m in free_modes:
                _check_mode_fit(m, r_days, is_legacy=True, r_type=r_type)
            continue

        if len(srvs) == 0:
            unavailable.append({"mode_id": "_suspended", "mode_name": "路线服务", "reasons": ["该路线服务列表为空（已明确停运）"]})
            continue

        all_suspended = False
        for s in srvs:
            mid = s["mode_id"]
            m = mode_map.get(mid)
            mname = m["name"] if m else mid
            if not s.get("enabled", True):
                unavailable.append({"mode_id": mid, "mode_name": mname, "reasons": ["该交通班次已停运"]})
                continue
            sdir = s.get("direction", "both")
            if (is_forward and sdir == "reverse") or ((not is_forward) and sdir == "forward"):
                unavailable.append({"mode_id": mid, "mode_name": mname, "reasons": ["该交通服务仅开通反方向"]})
                continue
            if m is None:
                unavailable.append({"mode_id": mid, "mode_name": mname, "reasons": [f"未定义交通方式「{mid}」"]})
                continue
            _check_mode_fit(m, r_days, is_legacy=False, r_type=r_type, manual_days=s.get("days"))

    # 按软偏好高分优先、再按最短天数排序
    available.sort(key=lambda x: (-x["preference_score"], x["effective_days"][0], x["effective_days"][1], -x["max_hops_per_day"]))
    usable = len(available) > 0
    if usable:
        best = available[0]
        duration = "瞬达" if best["instant"] else f"{best['effective_days'][0]}~{best['effective_days'][1]} 天"
        summary = f"可用（推荐：{best['mode_name']} {duration}）"
    elif all_wrong_dir:
        summary = "不可通行：只有反方向单向路线"
    elif all_suspended:
        summary = "不可通行：路线已明确停运"
    elif unavailable:
        summary = "不可通行：" + "；".join(dict.fromkeys(r for u in unavailable for r in u.get("reasons") or []))[:120]

    else:
        summary = f"不可通行：当前没有匹配「{_ROUTE_TYPE_LABELS.get(route_type, route_type)}」的可用交通方式"

    return {
        "from": from_city,
        "to": to_city,
        "has_route": True,
        "legacy_mode": any_legacy,
        "route_type": route_type,
        "terrains": route_terrains,
        "disrupted": False,
        "disruption_reason": "",
        "suspended": (not any_legacy) and all_suspended and (not all_wrong_dir),
        "usable": usable,
        "available_services": available,
        "unavailable_services": unavailable,
        "summary_reason": summary,
    }


def find_adjacent_moves(
    wc: Mapping[str, Any],
    from_city: str,
    *,
    subject: str,
    character_tags: list[str] | None = None,
    transport_preferences: list[str] | None = None,
) -> list[dict[str, Any]]:
    """返回 from_city 所有合法且未封锁的相邻可达城市及全部可用交通方式。"""
    from_city = _resolve_city_name(wc, from_city)
    if not from_city or not _find_city(wc, from_city):
        return []
    candidates: set[str] = set()
    for r in wc.get("routes") or []:
        if not isinstance(r, Mapping):
            continue
        a, b = str(r.get("from") or "").strip(), str(r.get("to") or "").strip()
        a, b = _resolve_city_name(wc, a), _resolve_city_name(wc, b)
        if a == from_city and b != from_city:
            candidates.add(b)
        elif b == from_city and a != from_city:
            candidates.add(a)
    out: list[dict[str, Any]] = []
    for nb in sorted(candidates):
        ev = evaluate_route_segment(
            wc, from_city, nb, subject=subject,
            character_tags=character_tags, transport_preferences=transport_preferences,
        )
        if ev["usable"]:
            best = ev["available_services"][0]
            out.append({
                "city": nb,
                "route_type": ev["route_type"],
                "terrains": list(ev["terrains"]),
                "days": best["effective_days"],
                "mode_id": best["mode_id"],
                "mode_name": best["mode_name"],
                "max_hops_per_day": best["max_hops_per_day"],
                "speed_factor": best["speed_factor"],
                "instant": best["instant"],
                "is_legacy": best["is_legacy"],
                "available_modes": copy.deepcopy(ev["available_services"]),
            })
    return out


def find_shortest_path(
    wc: Mapping[str, Any],
    start_city: str,
    target_city: str,
    *,
    subject: str,
    character_tags: list[str] | None = None,
    transport_preferences: list[str] | None = None,
    _check_disruptions: bool = True,
) -> dict[str, Any]:
    """按海陆空规则、软偏好与封锁自动绕行计算最短路径（Dijkstra）。"""
    start_city = _resolve_city_name(wc, start_city)
    target_city = _resolve_city_name(wc, target_city)
    if not start_city or not target_city:
        return {"reachable": False, "direct": False, "legs": [], "total_min_days": 0, "total_max_days": 0, "reason": "起止城市为空"}
    if start_city == target_city:
        return {"reachable": True, "direct": True, "legs": [], "total_min_days": 0, "total_max_days": 0, "reason": "已在目标城市"}

    pq: list[tuple[int, int, str, list[dict[str, Any]]]] = [(0, 0, start_city, [])]
    best_cost: dict[str, tuple[int, int]] = {start_city: (0, 0)}
    while pq:
        cost_days, hops, cur, legs = heapq.heappop(pq)
        if cur == target_city:
            tot_min = sum(leg["days"][0] for leg in legs)
            tot_max = sum(leg["days"][-1] for leg in legs)
            return {
                "reachable": True,
                "direct": len(legs) == 1,
                "legs": legs,
                "total_min_days": tot_min,
                "total_max_days": tot_max,
                "reason": "直达" if len(legs) == 1 else f"需换乘/绕行 {len(legs) - 1} 次（共 {len(legs)} 段）",
            }
        if (cost_days, hops) > best_cost.get(cur, (10**9, 10**9)):
            continue
        for nb in find_adjacent_moves(
            wc, cur, subject=subject,
            character_tags=character_tags, transport_preferences=transport_preferences,
        ):
            nc = (cost_days + nb["days"][0], hops + 1)
            nxt = nb["city"]
            if nc < best_cost.get(nxt, (10**9, 10**9)):
                best_cost[nxt] = nc
                leg = {
                    "from": cur,
                    "to": nxt,
                    "route_type": nb["route_type"],
                    "terrains": list(nb.get("terrains") or []),
                    "mode_id": nb["mode_id"],
                    "mode_name": nb["mode_name"],
                    "days": list(nb["days"]),
                    "max_hops_per_day": nb["max_hops_per_day"],
                    "speed_factor": nb["speed_factor"],
                }
                heapq.heappush(pq, (nc[0], nc[1], nxt, legs + [leg]))

    physical_path = {"reachable": False, "legs": []}
    if _check_disruptions:
        physical_wc = dict(wc)
        physical_wc["route_disruptions"] = []
        physical_path = find_shortest_path(
            physical_wc, start_city, target_city, subject=subject,
            character_tags=character_tags, transport_preferences=transport_preferences,
            _check_disruptions=False,
        )
    disruptions = []
    if physical_path["reachable"]:
        for leg in physical_path["legs"]:
            disruption = find_active_disruption(wc, leg["from"], leg["to"])
            if disruption:
                disruptions.append(str(disruption.get("reason") or "动态封锁"))
    reason = f"可行航线均受真实封锁影响：{'；'.join(dict.fromkeys(disruptions))}" if disruptions else "地图未配置可用连通航线"
    return {"reachable": False, "direct": False, "legs": [], "total_min_days": 0, "total_max_days": 0, "reason": reason}


# ================= 同伴行程按需追踪与状态机 =================

def get_away_tracking_policy(pack: Mapping[str, Any] | None) -> str:
    meta = pack.get("pack_meta") if isinstance(pack, Mapping) and isinstance(pack.get("pack_meta"), Mapping) else {}
    pol = str(meta.get("away_tracking_policy") or "by_character").strip().lower()
    return pol if pol in _VALID_AWAY_POLICIES else "by_character"


def get_trackable_companion_names(pack: Mapping[str, Any]) -> set[str]:
    """根据全包 3 选 1 策略与人物开关，返回允许模拟并追踪外出行程的人物名集合。"""
    policy = get_away_tracking_policy(pack)
    if policy == "self_only":
        return set()
    wc = pack.get("world_config") if isinstance(pack.get("world_config"), Mapping) else {}
    out: set[str] = set()
    for r in wc.get("roster") or []:
        if not isinstance(r, Mapping):
            continue
        nm = str(r.get("name") or "").strip()
        if not nm:
            continue
        if policy == "all_ensemble" or _safe_bool(r.get("track_away"), False):
            out.add(nm)
    return out


def _add_days(date_str: str, days: int) -> str:
    try:
        base = dt.datetime.strptime(date_str, "%Y-%m-%d")
        return (base + dt.timedelta(days=max(0, int(days)))).strftime("%Y-%m-%d")
    except ValueError:
        return ""


def _estimate_track_eta(today_str: str, track: Mapping[str, Any]) -> str:
    status = str(track.get("status") or "")
    if status in {"returned", "stranded"}:
        return ""
    if status == "waiting_rendezvous":
        return today_str
    rem = 0
    if status == "mission":
        rem += max(0, _safe_int(track.get("mission_total_days"), 1, 1) - _safe_int(track.get("mission_day"), 1, 1))
        legs = track.get("route_legs") or []
        if legs:
            for leg in legs:
                if isinstance(leg, Mapping):
                    rem += _safe_days_range(leg.get("days"), 1, 2)[0]
        elif str(track.get("current_city") or "") != str(track.get("rendezvous_city") or ""):
            rem += max(1, _safe_int(track.get("outbound_min_days"), 1, 1))
    elif status == "in_transit":
        rem += max(0, _safe_int(track.get("leg_total_days"), 1, 1) - _safe_int(track.get("leg_day"), 1, 1))
        legs = track.get("route_legs") or []
        idx = _safe_int(track.get("current_leg_index"), 0, 0)
        if track.get("transit_phase") == "outbound":
            rem += _safe_int(track.get("mission_total_days"), 1, 1)
            out_min = _safe_days_range(legs[0].get("days"), 1, 2)[0] if (legs and isinstance(legs[0], Mapping)) else 1
            rem += max(1, out_min)
        else:
            for leg in legs[idx + 1:]:
                if isinstance(leg, Mapping):
                    rem += _safe_days_range(leg.get("days"), 1, 2)[0]
    return _add_days(today_str, max(1, rem))


def _roster_prefs_map(wc: Mapping[str, Any]) -> dict[str, tuple[list[str], list[str]]]:
    out: dict[str, tuple[list[str], list[str]]] = {}
    for r in wc.get("roster") or []:
        if isinstance(r, Mapping) and str(r.get("name") or "").strip():
            nm = str(r["name"]).strip()
            out[nm] = (_safe_str_list(r.get("tags")), _safe_str_list(r.get("transport_preferences")))
    return out


def register_departing_away_tracks(
    *,
    wc: Mapping[str, Any],
    prev_tracks: Any,
    new_departing: list[str],
    residence_travel: Mapping[str, Any],
    today_date: str,
    returned_today: list[str] | None = None,
    away_verb: str = "外出",
) -> list[dict[str, Any]]:
    """仅登记今日新出发的被追踪同伴（先进入去程在途阶段，NPC 按软偏好自主择路）。"""
    tracks: list[dict[str, Any]] = [
        copy.deepcopy(t) for t in (prev_tracks if isinstance(prev_tracks, list) else [])
        if isinstance(t, Mapping) and str(t.get("name") or "").strip() and t.get("status") != "returned"
    ]
    res_status = str(residence_travel.get("status") or "docked")
    res_city = str(residence_travel.get("city") or "").strip()
    if not res_city or res_status != "docked" or not new_departing:
        return tracks

    prefs_map = _roster_prefs_map(wc)
    tracked_names = {str(t.get("name")) for t in tracks}
    returned_set = set(_safe_str_list(returned_today))
    verb = str(away_verb or "外出").strip() or "外出"

    for nm in new_departing:
        nm_s = str(nm or "").strip()
        if not nm_s or nm_s in tracked_names or nm_s in returned_set:
            continue
        tags, prefs = prefs_map.get(nm_s, ([], []))
        adj = find_adjacent_moves(wc, res_city, subject="character_solo", character_tags=tags, transport_preferences=prefs)
        if not adj:
            continue
        chosen = random.choice(adj)
        target_c = chosen["city"]
        d_rng = _safe_days_range(chosen.get("days"), 1, 2)
        out_days = random.randint(d_rng[0], d_rng[1])
        m_days = random.randint(1, 2)
        out_leg = {
            "from": res_city,
            "to": target_c,
            "route_type": chosen.get("route_type", "land"),
            "terrains": list(chosen.get("terrains") or []),
            "mode_id": chosen["mode_id"],
            "mode_name": chosen["mode_name"],
            "days": list(d_rng),
            "max_hops_per_day": _safe_int(chosen.get("max_hops_per_day"), 1, 1, 10),
            "speed_factor": _safe_float(chosen.get("speed_factor"), 1.0, 0.1, 5.0),
        }
        new_tr: dict[str, Any] = {
            "name": nm_s,
            "status": "in_transit",
            "transit_phase": "outbound",
            "origin_city": res_city,
            "current_city": res_city,
            "target_city": target_c,
            "rendezvous_city": res_city,
            "outbound_min_days": d_rng[0],
            "mission_day": 0,
            "mission_total_days": m_days,
            "route_legs": [out_leg],
            "current_leg_index": 0,
            "leg_day": 1,
            "leg_total_days": out_days,
            "transport_mode_id": chosen["mode_id"],
            "transport_mode_name": chosen["mode_name"],
            "departed_date": today_date,
            "away_verb": verb,
            "reason": f"去程中（第 1/{out_days} 天）：乘{chosen['mode_name']}从【{res_city}】前往【{target_c}】{verb}",
        }
        new_tr["eta_date"] = _estimate_track_eta(today_date, new_tr)
        tracks.append(new_tr)
        tracked_names.add(nm_s)
    return tracks


def advance_away_tracks(
    *,
    wc: Mapping[str, Any],
    prev_tracks: Any,
    new_departing: list[str],
    residence_travel: Mapping[str, Any],
    today_date: str,
    advance: bool,
    away_verb: str = "外出",
) -> tuple[list[dict[str, Any]], list[str]]:
    """推进被追踪同伴行程轨迹并返回 (更新后 away_tracks, 今日实际会合回归的人物名列表)。"""
    prefs_map = _roster_prefs_map(wc)
    verb = str(away_verb or "外出").strip() or "外出"

    res_status = str(residence_travel.get("status") or "docked")
    res_city = str(residence_travel.get("city") or "").strip()
    target_rendezvous = res_city

    tracks: list[dict[str, Any]] = [
        copy.deepcopy(t) for t in (prev_tracks if isinstance(prev_tracks, list) else [])
        if isinstance(t, Mapping) and str(t.get("name") or "").strip() and t.get("status") != "returned"
    ]
    returned_today: list[str] = []

    if not advance and not any(t.get("status") == "stranded" for t in tracks):
        for t in tracks:
            t["eta_date"] = _estimate_track_eta(today_date, t)
        return tracks, returned_today

    def _try_plan_return(tr: dict[str, Any], from_c: str) -> None:
        from_c = _resolve_city_name(wc, from_c)
        rendezvous = _resolve_city_name(wc, target_rendezvous)
        if not target_rendezvous:
            tr["status"] = "stranded"
            tr["transit_phase"] = "return"
            tr["reason"] = "当前未设定会合城市，原地暂歇"
            return
        if from_c == rendezvous:
            if res_status == "docked":
                tr["status"] = "returned"
                tr["transit_phase"] = "return"
                tr["current_city"] = from_c
                tr["rendezvous_city"] = from_c
                tr["reason"] = f"已在【{from_c}】顺利会合回归"
                returned_today.append(tr["name"])
            else:
                tr["status"] = "waiting_rendezvous"
                tr["transit_phase"] = "return"
                tr["current_city"] = from_c
                tr["rendezvous_city"] = from_c
                tr["reason"] = f"已先抵达【{from_c}】，静候会合"
            return
        tags, prefs = prefs_map.get(tr["name"], ([], []))
        path = find_shortest_path(wc, from_c, rendezvous, subject="character_solo", character_tags=tags, transport_preferences=prefs)
        if path["reachable"] and not path["legs"]:
            if res_status == "docked":
                tr["status"] = "returned"
                tr["transit_phase"] = "return"
                tr["current_city"] = from_c
                tr["rendezvous_city"] = rendezvous
                tr["reason"] = f"已在【{from_c}】顺利会合回归"
                returned_today.append(tr["name"])
            else:
                tr["status"] = "waiting_rendezvous"
                tr["transit_phase"] = "return"
                tr["current_city"] = from_c
                tr["rendezvous_city"] = rendezvous
                tr["reason"] = f"已先抵达【{from_c}】，静候会合"
            return
        if not path["reachable"]:
            tr["current_city"] = from_c
            tr["rendezvous_city"] = rendezvous
            tr["transit_phase"] = "return"
            if path["reason"].startswith("可行航线均受真实封锁影响"):
                tr["status"] = "stranded"
                tr["route_legs"] = []
                tr["reason"] = f"暂留【{from_c}】：{path['reason']}"
                return
            tr["status"] = "in_transit"
            tr["route_legs"] = [{"from": from_c, "to": rendezvous, "route_type": "land", "terrains": [], "speed_factor": 1.0, "days": [1, 2],
                                 "mode_id": "independent_return", "mode_name": "自主返程",
                                 "max_hops_per_day": 1}]
            tr["current_leg_index"] = 0
            tr["leg_day"] = 1
            tr["leg_total_days"] = 1
            tr["transport_mode_id"] = "independent_return"
            tr["transport_mode_name"] = "自主返程"
            tr["reason"] = f"自主返程前往【{rendezvous}】：当地无已配置航线，正在安排替代交通"
            return
        first_leg = path["legs"][0]
        d_rng = _safe_days_range(first_leg.get("days"), 1, 2)
        tot_d = random.randint(d_rng[0], d_rng[1])
        tr["status"] = "in_transit"
        tr["transit_phase"] = "return"
        tr["current_city"] = from_c
        tr["rendezvous_city"] = target_rendezvous
        tr["route_legs"] = path["legs"]
        tr["current_leg_index"] = 0
        tr["leg_day"] = 1
        tr["leg_total_days"] = tot_d
        tr["transport_mode_id"] = first_leg["mode_id"]
        tr["transport_mode_name"] = first_leg["mode_name"]
        tr["reason"] = f"返程前往【{target_rendezvous}】（当前段：{first_leg['from']}➔{first_leg['to']} · {first_leg['mode_name']}，第 1/{tot_d} 天）"

    for tr in tracks:
        st = str(tr.get("status") or "mission")
        if not advance and st != "stranded":
            tr["eta_date"] = _estimate_track_eta(today_date, tr)
            continue
        cur_c = str(tr.get("current_city") or tr.get("target_city") or "")
        tr_verb = str(tr.get("away_verb") or verb)

        if st == "mission":
            md = _safe_int(tr.get("mission_day"), 1, 1)
            mt = _safe_int(tr.get("mission_total_days"), 1, 1)
            if md < mt:
                tr["mission_day"] = md + 1
                tr["reason"] = f"在【{cur_c}】{tr_verb}中（第 {md + 1}/{mt} 天，预计 {mt} 天后启程返回）"
            else:
                _try_plan_return(tr, cur_c)
        elif st == "in_transit":
            ld = _safe_int(tr.get("leg_day"), 1, 1)
            lt = _safe_int(tr.get("leg_total_days"), 1, 1)
            legs = tr.get("route_legs") if isinstance(tr.get("route_legs"), list) else []
            lidx = _safe_int(tr.get("current_leg_index"), 0, 0)
            phase = str(tr.get("transit_phase") or "return")
            if ld < lt:
                tr["leg_day"] = ld + 1
                if phase == "outbound":
                    tgt_c = str(tr.get("target_city") or "")
                    tr["reason"] = f"去程中（第 {ld + 1}/{lt} 天）：乘{tr.get('transport_mode_name') or '交通工具'}从【{tr.get('origin_city') or cur_c}】前往【{tgt_c}】{tr_verb}"
                elif 0 <= lidx < len(legs) and isinstance(legs[lidx], Mapping):
                    lg = legs[lidx]
                    tr["reason"] = f"返程前往【{target_rendezvous}】（当前段：{lg.get('from')}➔{lg.get('to')} · {lg.get('mode_name')}，第 {ld + 1}/{lt} 天）"
            else:
                arrived_c = (
                    str(legs[lidx].get("to") or tr.get("target_city") or cur_c)
                    if (0 <= lidx < len(legs) and isinstance(legs[lidx], Mapping))
                    else (str(tr.get("target_city") or cur_c) if phase == "outbound" else cur_c)
                )
                tr["current_city"] = arrived_c
                if phase == "outbound":
                    mt = _safe_int(tr.get("mission_total_days"), 1, 1)
                    tr["status"] = "mission"
                    tr["transit_phase"] = "mission"
                    tr["mission_day"] = 1
                    tr["route_legs"] = []
                    tr["current_leg_index"] = 0
                    tr["leg_day"] = 0
                    tr["leg_total_days"] = 0
                    tr["reason"] = f"已抵达【{arrived_c}】{tr_verb}（第 1/{mt} 天，预计 {mt} 天后启程返回）"
                else:
                    hops_budget = max(0, _safe_int((legs[lidx] if 0 <= lidx < len(legs) and isinstance(legs[lidx], Mapping) else {}).get("max_hops_per_day"), 1, 1, 5) - 1)
                    _try_plan_return(tr, arrived_c)
                    while hops_budget > 0 and tr.get("status") == "in_transit" and _safe_int(tr.get("leg_total_days"), 2, 1) <= 1:
                        sub_legs = tr.get("route_legs") or []
                        if not sub_legs or not isinstance(sub_legs[0], Mapping):
                            break
                        leg_hops = max(0, _safe_int(sub_legs[0].get("max_hops_per_day"), 1, 1, 5) - 1)
                        nxt_arr = str(sub_legs[0].get("to") or "")
                        if not nxt_arr:
                            break
                        hops_budget = min(hops_budget - 1, leg_hops)
                        tr["current_city"] = nxt_arr
                        _try_plan_return(tr, nxt_arr)
        elif st in {"waiting_rendezvous", "stranded"}:
            _try_plan_return(tr, cur_c)

        tr["eta_date"] = _estimate_track_eta(today_date, tr)

    if new_departing:
        tracks = register_departing_away_tracks(
            wc=wc,
            prev_tracks=tracks,
            new_departing=new_departing,
            residence_travel=residence_travel,
            today_date=today_date,
            returned_today=returned_today,
            away_verb=verb,
        )

    return tracks, returned_today


# ================= 房屋与多载体内部空间拼合工坊 =================

_QUIET_KEYWORDS = ("卧", "睡", "医务", "疗养", "书房", "书斋", "静室", "茶室", "禅", "休整")
_NOISY_KEYWORDS = ("动力", "引擎", "机房", "工坊", "锻造", "停机坪", "车库", "机车头", "锅炉", "重工")
_TOP_ONLY_KEYWORDS = ("停机坪", "观景露台", "露天", "观星台", "瞭望")
_BASEMENT_KEYWORDS = ("动力", "引擎", "机房", "地窖", "酒窖", "底舱", "蓄电池", "锅炉")
_GROUND_KEYWORDS = ("大堂", "客厅", "玄关", "车库", "厨房", "主厨", "食堂", "餐厅", "会客")


def infer_room_noise_level(room: Mapping[str, Any]) -> str:
    explicit = str(room.get("noise_level") or "").strip().lower()
    if explicit in {"quiet", "normal", "noisy"}:
        return explicit
    text = f"{room.get('name') or ''} {room.get('attr') or ''}"
    tags = set(_safe_str_list(room.get("tags")))
    if any(k in text for k in _NOISY_KEYWORDS) or "noisy" in tags:
        return "noisy"
    if any(k in text for k in _QUIET_KEYWORDS) or "quiet" in tags:
        return "quiet"
    return "normal"


def generate_floor_outline_cells(shape_kind: str, cols: int, rows: int) -> list[list[int]] | None:
    """为 6 大载体生成整层外轮廓有效格 floor.shape_cells（标准满矩形返回 None）。"""
    sk = str(shape_kind or "rect").strip().lower()
    if sk == "rect":
        return None
    cells: list[list[int]] = []
    if sk == "courtyard":
        # 回字四合院：中庭留白
        mx1, mx2 = max(3, cols // 3), min(cols - 4, cols - cols // 3 - 1)
        my1, my2 = max(3, rows // 3), min(rows - 4, rows - rows // 3 - 1)
        for y in range(rows):
            for x in range(cols):
                if mx1 <= x <= mx2 and my1 <= y <= my2:
                    continue
                cells.append([x, y])
        return cells
    if sk == "octagon":
        # 渐缩塔楼：切去四角成八边形
        cut = max(1, min(cols, rows) // 4)
        for y in range(rows):
            for x in range(cols):
                if (x + y < cut) or ((cols - 1 - x) + y < cut) or (x + (rows - 1 - y) < cut) or ((cols - 1 - x) + (rows - 1 - y) < cut):
                    continue
                cells.append([x, y])
        return cells
    if sk == "fuselage":
        # 梭形飞空艇/海船：两头流线收尖
        cx = (cols - 1) / 2.0
        cy = (rows - 1) / 2.0
        rx = max(2.0, cols / 2.0)
        ry = max(2.0, rows / 2.0)
        for y in range(rows):
            for x in range(cols):
                nx = (x - cx) / rx
                ny = (y - cy) / ry
                if (nx * nx * 0.88 + ny * ny * 1.05) <= 1.0:
                    cells.append([x, y])
        return cells
    if sk == "carrier":
        # 立体母舰轮廓：前部微斜收窄
        for y in range(rows):
            for x in range(cols):
                if x < 2 and (y == 0 or y == rows - 1):
                    continue
                if x == cols - 1 and (y == 0 or y == rows - 1):
                    continue
                cells.append([x, y])
        return cells
    if sk == "rv":
        # 旅行房车：车头右端微收圆角
        for y in range(rows):
            for x in range(cols):
                if x == cols - 1 and (y == 0 or y == rows - 1):
                    continue
                cells.append([x, y])
        return cells
    return None


def _room_actual_cells(room: Mapping[str, Any], lay: Mapping[str, int]) -> set[tuple[int, int]]:
    rx, ry, rw, rh = int(lay["x"]), int(lay["y"]), max(1, int(lay["w"])), max(1, int(lay["h"]))
    raw_sc = room.get("shape_cells")
    if isinstance(raw_sc, list) and raw_sc:
        pts: set[tuple[int, int]] = set()
        for c in raw_sc:
            if isinstance(c, (list, tuple)) and len(c) >= 2:
                try:
                    dx, dy = int(c[0]), int(c[1])
                    if 0 <= dx < rw and 0 <= dy < rh:
                        pts.add((rx + dx, ry + dy))
                except (TypeError, ValueError):
                    continue
        if pts:
            return pts
    return {(rx + dx, ry + dy) for dy in range(rh) for dx in range(rw)}


def _compute_door_toward_corridor(
    room_lay: Mapping[str, int],
    corridor_cells: set[tuple[int, int]],
    room: Mapping[str, Any] | None = None,
) -> dict[str, Any] | None:
    """严格基于房间实际占地格（避开 L/凹形缺角）检测与走廊共墙边，生成朝向走廊的房门。"""
    occ = _room_actual_cells(room or {}, room_lay)
    if not occ or not corridor_cells:
        return None
    for side, dx, dy in (("bottom", 0, 1), ("top", 0, -1), ("left", -1, 0), ("right", 1, 0)):
        hits = sorted(
            (cx, cy) for (cx, cy) in occ
            if (cx + dx, cy + dy) in corridor_cells and (cx + dx, cy + dy) not in occ
        )
        if hits:
            ax, ay = hits[len(hits) // 2]
            return {"x": ax, "y": ay, "side": side, "swing": "inward"}
    return None


def _contiguous_runs(coords: list[int]) -> list[tuple[int, int]]:
    if not coords:
        return []
    sorted_c = sorted(set(coords))
    runs: list[tuple[int, int]] = []
    start = prev = sorted_c[0]
    for v in sorted_c[1:]:
        if v == prev + 1:
            prev = v
        else:
            runs.append((start, prev - start + 1))
            start = prev = v
    runs.append((start, prev - start + 1))
    return runs


def _rooms_share_wall(lay_a: Mapping[str, int], lay_b: Mapping[str, int]) -> bool:
    ax1, ay1 = int(lay_a["x"]), int(lay_a["y"])
    ax2, ay2 = ax1 + int(lay_a["w"]), ay1 + int(lay_a["h"])
    bx1, by1 = int(lay_b["x"]), int(lay_b["y"])
    bx2, by2 = bx1 + int(lay_b["w"]), by1 + int(lay_b["h"])
    horiz_touch = (ax2 == bx1 or bx2 == ax1) and (min(ay2, by2) > max(ay1, by1))
    vert_touch = (ay2 == by1 or by2 == ay1) and (min(ax2, bx2) > max(ax1, bx1))
    return horiz_touch or vert_touch


def validate_floorplan_rules(base_floors: list[dict[str, Any]], indoor_zones: list[dict[str, Any]]) -> list[str]:
    """校验房屋拼合工坊物理规范：1F 入户门、多楼层对齐楼梯、无门房间提醒、安静区与重噪区动静隔离。"""
    warnings: list[str] = []
    if not base_floors:
        return warnings
    sorted_fl = sorted(base_floors, key=lambda f: _safe_int(f.get("level"), 1))
    has_ground = any(_safe_int(f.get("level"), 1) == 1 for f in sorted_fl)
    for f in sorted_fl:
        lvl = _safe_int(f.get("level"), 1)
        if lvl == 1 and not isinstance(f.get("entrance"), Mapping):
            warnings.append(f"一楼「{f.get('name')}」缺少主入户大门 (entrance)。")
        if len(sorted_fl) > 1 and not (isinstance(f.get("stairs"), list) and len(f["stairs"]) > 0):
            warnings.append(f"多层建筑的「{f.get('name')}」未绑定楼梯/升降梯 (stairs)。")
    if len(sorted_fl) > 1:
        for i in range(len(sorted_fl) - 1):
            st_a = {(int(s["x"]), int(s["y"])) for s in (sorted_fl[i].get("stairs") or []) if isinstance(s, Mapping) and "x" in s and "y" in s}
            st_b = {(int(s["x"]), int(s["y"])) for s in (sorted_fl[i + 1].get("stairs") or []) if isinstance(s, Mapping) and "x" in s and "y" in s}
            if st_a and st_b and not (st_a & st_b):
                warnings.append(f"跨层楼梯未对齐：「{sorted_fl[i].get('name')}」与「{sorted_fl[i + 1].get('name')}」的楼梯坐标未竖向连通。")
    if not has_ground:
        warnings.append("未找到 1 层（level=1）作为入户主层。")

    by_floor: dict[str, list[dict[str, Any]]] = {}
    for z in indoor_zones:
        if isinstance(z, dict) and isinstance(z.get("layout"), Mapping):
            by_floor.setdefault(str(z.get("floor_id") or ""), []).append(z)
    for fid, zlist in by_floor.items():
        for i in range(len(zlist)):
            n1 = infer_room_noise_level(zlist[i])
            if n1 == "normal":
                continue
            for j in range(i + 1, len(zlist)):
                n2 = infer_room_noise_level(zlist[j])
                if {n1, n2} == {"quiet", "noisy"} and _rooms_share_wall(zlist[i]["layout"], zlist[j]["layout"]):
                    warnings.append(f"动静隔离冲突：安静区「{zlist[i]['name']}」与重噪区「{zlist[j]['name']}」共墙相邻。")
    return warnings


def craft_carrier_floorplan(
    *,
    carrier_type: str = "apartment",
    style: str = "grid",
    existing_zones: list[dict[str, Any]] | None = None,
    world_style: str = "modern",
    existing_floors: list[dict[str, Any]] | None = None,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    """多载体内部空间拼合工坊：保留现有自定义房间与锁定房间、避让挖空中庭、接通入口与对齐楼梯。"""
    cid = normalize_carrier(carrier_type)
    profile = CARRIER_PROFILES.get(cid) or CARRIER_PROFILES["apartment"]
    organic = str(style or "grid").strip().lower() in {"organic", "free", "自由", "曲径通廊", "曲径"}

    floors: list[dict[str, Any]] = []
    floor_valid_sets: dict[str, set[tuple[int, int]]] = {}
    floor_defs = existing_floors if cid == "carrier" and existing_floors else profile["floors"]
    for fdef in floor_defs:
        cols = int(fdef["grid_cols"])
        rows = int(fdef["grid_rows"])
        lvl = int(fdef["level"])
        outline = fdef.get("shape")
        shape_cells = fdef.get("shape_cells")
        if not shape_cells and outline and cid != "carrier":
            shape_cells = generate_floor_outline_cells(outline, cols, rows)
        valid_set = {(c[0], c[1]) for c in shape_cells} if shape_cells else {(x, y) for y in range(rows) for x in range(cols)}
        floor_valid_sets[fdef["id"]] = valid_set

        # 严格分段生成走廊：绝不跨越回字四合院挖空中庭等轮廓外区域
        corridors: list[dict[str, Any]] = []
        mid_y = rows // 2
        cor_h = 1 if rows <= 6 else (2 if (not organic and rows >= 12) else 1)
        valid_xs_h = [
            x for x in range(cols)
            if all((x, mid_y + dy) in valid_set for dy in range(cor_h))
        ]
        if not valid_xs_h:
            cor_h = 1
            valid_xs_h = [x for x in range(cols) if (x, mid_y) in valid_set]
        for r_idx, (rx, rw) in enumerate(_contiguous_runs(valid_xs_h)):
            if rw >= 2:
                corridors.append({"id": f"cor_{fdef['id']}_h{r_idx + 1}", "label": "主走廊" if cid != "rv" else "中置微过道", "x": rx, "y": mid_y, "w": rw, "h": cor_h})

        if organic and rows >= 8:
            mid_x = cols // 2
            valid_ys_v = [y for y in range(rows) if (mid_x, y) in valid_set]
            for r_idx, (ry, rh) in enumerate(_contiguous_runs(valid_ys_v)):
                if rh >= 2:
                    corridors.append({"id": f"cor_{fdef['id']}_v{r_idx + 1}", "label": "联通支廊", "x": mid_x, "y": ry, "w": 1, "h": rh})

        # 若为四合院且中庭截断了主走廊，补上左右两段回廊保证连通
        if outline == "courtyard" and len(corridors) >= 2:
            top_ring_y = max(1, rows // 3 - 1)
            bot_ring_y = min(rows - 2, rows - rows // 3)
            for tag_y, y_val in (("n", top_ring_y), ("s", bot_ring_y)):
                xs_ring = [x for x in range(1, cols - 1) if (x, y_val) in valid_set]
                for r_idx, (rx, rw) in enumerate(_contiguous_runs(xs_ring)):
                    if rw >= 3:
                        corridors.append({"id": f"cor_{fdef['id']}_{tag_y}{r_idx + 1}", "label": "回字连廊", "x": rx, "y": y_val, "w": rw, "h": 1})

        fl_obj: dict[str, Any] = {
            "id": fdef["id"],
            "name": fdef["name"],
            "level": lvl,
            "grid_cols": cols,
            "grid_rows": rows,
            "carrier_type": cid,
            "corridors": corridors,
            "stairs": [],
        }
        if shape_cells:
            fl_obj["shape_cells"] = shape_cells
        if lvl == 1:
            if cid == "rv":
                door_x = cols // 2
                # 生成房车侧门向主走廊接驳的短过道，确保侧门直接连入走廊
                if (door_x, rows - 1) in valid_set:
                    corridors.append({"id": f"cor_{fdef['id']}_entry", "label": "侧门过道", "x": door_x, "y": mid_y, "w": 1, "h": max(1, rows - mid_y)})
                fl_obj["entrance"] = {"x": door_x, "y": rows - 1, "side": "bottom", "label": "房车侧门"}
                fl_obj["awning"] = {"x": max(2, door_x - 3), "y": rows - 1, "w": 6, "label": "户外伸缩遮阳篷"}
            elif cid in {"airship", "carrier"}:
                en_x = corridors[0]["x"] if corridors else 2
                en_y = corridors[0]["y"] if corridors else mid_y
                fl_obj["entrance"] = {"x": en_x, "y": en_y, "side": "left", "label": "主登船舷梯门" if cid == "airship" else "主入口"}
            else:
                en_x = corridors[0]["x"] if corridors else 1
                en_y = corridors[0]["y"] if corridors else mid_y
                fl_obj["entrance"] = {"x": en_x, "y": en_y, "side": "left", "label": "主入户大门"}
        floors.append(fl_obj)

    # 多楼层竖向对齐楼梯：寻找所有楼层交集内且尽量靠近走廊的共享坐标
    if len(floors) > 1:
        common_cells = set.intersection(*(floor_valid_sets[f["id"]] for f in floors))
        anchor_stair = None
        if common_cells:
            # 优先挑在 1F 走廊上的交集点
            f1 = next((f for f in floors if f["level"] == 1), floors[0])
            f1_cor = {(c["x"] + dx, c["y"] + dy) for c in f1["corridors"] for dy in range(c["h"]) for dx in range(c["w"])}
            hits = sorted(common_cells & f1_cor)
            anchor_stair = hits[len(hits) // 2] if hits else sorted(common_cells)[len(common_cells) // 2]
        for f in floors:
            vset = floor_valid_sets[f["id"]]
            if anchor_stair and anchor_stair in vset:
                sx, sy = anchor_stair
            else:
                cor0 = f["corridors"][0] if f["corridors"] else {"x": f["grid_cols"] // 2, "y": f["grid_rows"] // 2}
                sx, sy = cor0["x"], cor0["y"]
            f["stairs"] = [{"id": f"st_{f['id']}", "pair_id": "stair_main", "x": sx, "y": sy, "label": "主楼梯" if cid != "carrier" else "升降梯"}]

    zones_in = [
        copy.deepcopy(zone)
        for zone in (existing_zones or [])
        if isinstance(zone, Mapping) and str(zone.get("name") or "").strip()
    ]
    # 单间草稿仍可生成整套载体，保留已有房间和家具。
    if len(zones_in) < 2:
        existing_names = {str(zone["name"]).strip() for zone in zones_in}
        defaults = _default_rooms_for_carrier(cid, world_style)
        available = {room_function(room) for room in [*defaults, *zones_in]}
        defaults.extend({"id": f"z_home_{function}", "name": name, "room_function": function,
                         "w": 2, "h": 2, "weight": 1}
                        for function, name in DEFAULT_ROOM_NAMES.items() if function not in available)
        zones_in.extend(
            zone for zone in label_default_rooms(defaults)
            if str(zone.get("name") or "").strip() not in existing_names
        )

    if any(room_function(room) == "entryway" for room in zones_in) and not any(f["level"] == 1 for f in floors):
        ground, _, _ = craft_carrier_floorplan(carrier_type="apartment")
        first = next(f for f in ground if f["level"] == 1)
        first["id"] = next(f"f_entry_{i}" for i in range(len(floors) + 1) if all(f["id"] != f"f_entry_{i}" for f in floors))
        floors.append(first)
        floor_valid_sets[first["id"]] = {(x, y) for y in range(first["grid_rows"]) for x in range(first["grid_cols"])}
    sorted_floors = sorted(floors, key=lambda f: f["level"])
    floor_ids = {f["id"] for f in floors}
    basement_fl = next((f for f in sorted_floors if f["level"] < 0), None)
    ground_fl = next((f for f in sorted_floors if f["level"] == 1), sorted_floors[0])
    top_fl = sorted_floors[-1]
    mid_fls = [f for f in sorted_floors if f["level"] >= 2 and f is not top_fl] or [top_fl if top_fl is not ground_fl else ground_fl]

    zones_by_floor: dict[str, list[dict[str, Any]]] = {f["id"]: [] for f in floors}
    for idx, z in enumerate(zones_in):
        nm = str(z.get("name") or f"房间{idx + 1}").strip()
        txt = f"{nm} {z.get('attr') or ''}"
        noise = infer_room_noise_level(z)
        z["noise_level"] = noise
        if not z.get("id"):
            z["id"] = f"z_craft_{idx + 1}_{hashlib.sha1(nm.encode('utf-8')).hexdigest()[:6]}"

        if room_function(z) == "entryway":
            z["floor_id"] = ground_fl["id"]
            zones_by_floor[ground_fl["id"]].append(z)
            continue

        # 移动基地重排保留房间所属楼层，锁定房间也保留原坐标。
        if (_safe_bool(z.get("locked"), False) or (cid == "carrier" and existing_floors)) and str(z.get("floor_id") or "") in floor_ids:
            zones_by_floor[str(z["floor_id"])].append(z)
            continue

        if any(k in txt for k in _TOP_ONLY_KEYWORDS):
            target_fl = top_fl
        elif basement_fl is not None and (noise == "noisy" or any(k in txt for k in _BASEMENT_KEYWORDS)):
            target_fl = basement_fl
        elif any(k in txt for k in _GROUND_KEYWORDS):
            target_fl = ground_fl
        elif noise == "quiet":
            target_fl = mid_fls[0]
        else:
            target_fl = ground_fl if (len(zones_by_floor[ground_fl["id"]]) <= len(zones_by_floor[mid_fls[0]["id"]])) else mid_fls[0]
        z["floor_id"] = target_fl["id"]
        zones_by_floor[target_fl["id"]].append(z)

    final_zones: list[dict[str, Any]] = []
    notes: list[str] = []
    for fl in floors:
        fid = fl["id"]
        cols, rows = fl["grid_cols"], fl["grid_rows"]
        valid_set = floor_valid_sets[fid]
        cor_cells: set[tuple[int, int]] = set()
        fl_rooms = zones_by_floor.get(fid) or []
        entry_rooms = [rm for rm in fl_rooms if room_function(rm) == "entryway"]
        if entry_rooms and (fl.get("entrance") or {}).get("side") == "left":
            width = _safe_int(entry_rooms[0].get("w"), 3 if cols >= 14 else 2, 2, min(6, cols - 2))
            main = next(iter(fl["corridors"]), None)
            if main and main["w"] > width + 1:
                main["x"] += width
                main["w"] -= width
        for cor in fl["corridors"]:
            for dy in range(cor["h"]):
                for dx in range(cor["w"]):
                    cor_cells.add((cor["x"] + dx, cor["y"] + dy))
        occupied = set(cor_cells)
        placed_on_floor: list[dict[str, Any]] = []

        stair_cells = {(st["x"] + dx, st["y"] + dy) for st in fl.get("stairs", [])
                       for dx in range(st.get("w", 1)) for dy in range(st.get("h", 1))}
        exterior = {"left": (-1, 0, "right"), "right": (1, 0, "left"),
                    "top": (0, -1, "bottom"), "bottom": (0, 1, "top")}
        # 先锁定既有 locked 且不撞走廊/轮廓的房间，绝不移动它
        unlocked_rooms: list[dict[str, Any]] = []
        for rm in fl_rooms:
            if rm not in entry_rooms and _safe_bool(rm.get("locked"), False) and isinstance(rm.get("layout"), Mapping):
                l_cells = _room_actual_cells(rm, rm["layout"])
                if l_cells.issubset(valid_set) and not (l_cells & occupied):
                    occupied.update(l_cells)
                    placed_on_floor.append(rm)
                    door = _compute_door_toward_corridor(rm["layout"], cor_cells, rm)
                    if door:
                        rm["door"] = door
                    final_zones.append(rm)
                    continue
            unlocked_rooms.append(rm)

        unlocked_rooms.sort(key=lambda r: -1 if r in entry_rooms else (0 if r["noise_level"] == "noisy" else (1 if r["noise_level"] == "normal" else 2)))
        original_entrance = fl.get("entrance") or {}

        for rm in unlocked_rooms:
            rw = _safe_int(rm.get("w"), 3 if cols >= 14 else 2, 2, min(6, cols - 2))
            rh = _safe_int(rm.get("h"), 2 if rows <= 6 else 3, 2, min(5, max(2, rows // 2)))
            rm_noise = rm["noise_level"]
            best_slot = None
            entry = rm in entry_rooms
            entry_score = math.inf
            x_range = range(cols - rw, -1, -1) if (rm_noise == "quiet" and len(floors) == 1) else range(0, cols - rw + 1)
            for y in range(0, rows - rh + 1):
                for x in x_range:
                    lay = {"x": x, "y": y, "w": rw, "h": rh}
                    cells = _room_actual_cells(rm, lay)
                    if not cells.issubset(valid_set) or (cells & occupied):
                        continue
                    if entry:
                        if cells & stair_cells:
                            continue
                        for side, (dx, dy, inner_side) in exterior.items():
                            for ox, oy in cells:
                                if any((ox + dx * step, oy + dy * step) in valid_set for step in range(1, max(cols, rows))):
                                    continue
                                ix, iy = ox, oy
                                while (ix - dx, iy - dy) in cells:
                                    ix, iy = ix - dx, iy - dy
                                if (ix - dx, iy - dy) not in cor_cells:
                                    continue
                                score = abs(ox - original_entrance.get("x", 0)) + abs(oy - original_entrance.get("y", 0))
                                if score < entry_score:
                                    entry_score = score
                                    best_slot = (lay, {"x": ix, "y": iy, "side": inner_side}, cells)
                                    outer_door = {"x": ox, "y": oy, "side": side, "label": original_entrance.get("label", "主入户门")}
                        continue
                    conflict_noise = False
                    if rm_noise in {"quiet", "noisy"}:
                        for pr in placed_on_floor:
                            if {rm_noise, pr["noise_level"]} == {"quiet", "noisy"} and _rooms_share_wall(lay, pr["layout"]):
                                conflict_noise = True
                                break
                    if conflict_noise:
                        continue
                    door = _compute_door_toward_corridor(lay, cor_cells, rm)
                    if door is not None:
                        best_slot = (lay, door, cells)
                        break
                    if best_slot is None:
                        best_slot = (lay, None, cells)
                if not entry and best_slot and best_slot[1] is not None:
                    break
            if best_slot:
                lay, door, cells = best_slot
                if entry and rm is entry_rooms[0]:
                    fl["entrance"] = outer_door
                rm["w"], rm["h"], rm["layout"] = lay["w"], lay["h"], lay
                if door:
                    rm["door"] = door
                else:
                    rm.pop("door", None)
                    notes.append(f"楼层「{fl['name']}」的房间「{rm['name']}」未能紧贴走廊，暂未自动生成房门。")
                occupied.update(cells)
                placed_on_floor.append(rm)
            else:
                rm.pop("layout", None)
                rm.pop("door", None)
                notes.append(f"楼层「{fl['name']}」空间紧凑，房间「{rm['name']}」已留在待摆放区。")
            final_zones.append(rm)

    rule_warns = validate_floorplan_rules(floors, final_zones)
    return floors, final_zones, notes + rule_warns


def _default_rooms_for_carrier(carrier_type: str, world_style: str) -> list[dict[str, Any]]:
    if carrier_type == "rv":
        return [
            {"id": "z_rv_cab", "name": "驾驶与设备舱", "attr": "查看导航、调整车内供电", "tags": ["work", "noisy"], "noise_level": "noisy", "weight": 2, "w": 3, "h": 2},
            {"id": "z_rv_galley", "name": "迷你厨吧卡座", "attr": "手冲咖啡、简单烹饪、窗边用餐", "tags": ["caring", "social"], "noise_level": "normal", "weight": 3, "w": 4, "h": 2},
            {"id": "z_rv_bed", "name": "尾窗静谧卧铺", "attr": "听风小憩、窝着看书、观星", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 4, "h": 2},
        ]
    if carrier_type == "train":
        return [
            {"id": "z_tr_engine", "name": "前段动力机房", "attr": "检修动力炉与仪控", "tags": ["work", "noisy"], "noise_level": "noisy", "weight": 1, "w": 5, "h": 2},
            {"id": "z_tr_lounge", "name": "观景餐车沙龙", "attr": "边看流动风景边喝热茶闲聊", "tags": ["social", "caring"], "noise_level": "normal", "weight": 3, "w": 6, "h": 2},
            {"id": "z_tr_study", "name": "软座阅览包厢", "attr": "安静看书、写旅途日记", "tags": ["quiet", "scholarly"], "noise_level": "quiet", "weight": 3, "w": 5, "h": 2},
            {"id": "z_tr_sleeper", "name": "后段静谧卧铺", "attr": "枕着轻柔铁轨节拍休息", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 5, "h": 2},
        ]
    if carrier_type == "courtyard":
        return [
            {"id": "z_cy_hall", "name": "正房会客厅", "attr": "煮茶会客、看庭院竹影", "tags": ["social", "caring"], "noise_level": "normal", "weight": 3, "w": 4, "h": 3},
            {"id": "z_cy_study", "name": "东厢书斋", "attr": "研墨练字、翻阅古卷", "tags": ["quiet", "scholarly"], "noise_level": "quiet", "weight": 3, "w": 3, "h": 3},
            {"id": "z_cy_bed", "name": "西厢卧房", "attr": "听雨安眠、整理衣匣", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 3, "h": 3},
            {"id": "z_cy_kitchen", "name": "后院灶房", "attr": "炖汤熬粥、试做茶点", "tags": ["caring"], "noise_level": "normal", "weight": 2, "w": 4, "h": 3},
            {"id": "z_cy_cellar", "name": "地下茶酒窖", "attr": "存藏好茶、时令果酿与干货", "tags": ["work"], "noise_level": "noisy", "weight": 1, "w": 4, "h": 3},
        ]
    if carrier_type == "tower":
        return [
            {"id": "z_tw_workshop", "name": "地下炼金工坊", "attr": "调试器具、提炼香料草药", "tags": ["work", "noisy"], "noise_level": "noisy", "weight": 2, "w": 4, "h": 3},
            {"id": "z_tw_lobby", "name": "一楼迎宾大厅", "attr": "壁炉烤火、接待来客与喝茶", "tags": ["social", "caring"], "noise_level": "normal", "weight": 3, "w": 4, "h": 3},
            {"id": "z_tw_library", "name": "二楼藏书室", "attr": "翻阅秘典、整理星图手札", "tags": ["quiet", "scholarly"], "noise_level": "quiet", "weight": 3, "w": 4, "h": 3},
            {"id": "z_tw_bedroom", "name": "二楼静谧卧房", "attr": "安静休整、午后小憩", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 3, "h": 3},
            {"id": "z_tw_roof", "name": "顶层观星露台", "attr": "吹高空清风、观测夜空星象", "tags": ["outdoor", "quiet"], "noise_level": "quiet", "weight": 2, "w": 4, "h": 3},
        ]
    if carrier_type == "airship":
        return [
            {"id": "z_as_engine", "name": "动力轮机底舱", "attr": "巡检气囊阀与动力核心", "tags": ["work", "noisy"], "noise_level": "noisy", "weight": 1, "w": 5, "h": 3},
            {"id": "z_as_galley", "name": "生活客厅与餐厨", "attr": "热茶简餐、围坐聊天", "tags": ["social", "caring"], "noise_level": "normal", "weight": 3, "w": 5, "h": 3},
            {"id": "z_as_cabin", "name": "静谧舷窗卧舱", "attr": "听风小憩、翻看航海日志", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 4, "h": 3},
            {"id": "z_as_med", "name": "船舱医务室", "attr": "配制舒缓药茶、照料小伤", "tags": ["quiet", "caring"], "noise_level": "quiet", "weight": 2, "w": 4, "h": 3},
            {"id": "z_as_obs", "name": "顶层观景露台", "attr": "眺望云海流云与远方港湾", "tags": ["outdoor", "quiet"], "noise_level": "quiet", "weight": 3, "w": 5, "h": 3},
        ]
    if carrier_type == "carrier":
        return [
            {"id": "z_cr_power", "name": "底舱动力机房", "attr": "维护能源炉与重型机械", "tags": ["work", "noisy"], "noise_level": "noisy", "weight": 1, "w": 5, "h": 3},
            {"id": "z_cr_garage", "name": "一楼大厅与车库", "attr": "整备出行车辆、出入迎客", "tags": ["social", "work"], "noise_level": "normal", "weight": 2, "w": 5, "h": 3},
            {"id": "z_cr_mess", "name": "一楼公共食堂", "attr": "热气腾腾的三餐与点心吧台", "tags": ["caring", "social"], "noise_level": "normal", "weight": 3, "w": 5, "h": 3},
            {"id": "z_cr_med", "name": "二楼医务静室", "attr": "安静休养、调配热饮与药箱", "tags": ["quiet", "caring"], "noise_level": "quiet", "weight": 2, "w": 4, "h": 3},
            {"id": "z_cr_room", "name": "二楼舒适卧房", "attr": "看书、听歌、远离喧嚣的私人空间", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 5, "h": 3},
            {"id": "z_cr_helipad", "name": "顶层露天停机坪", "attr": "起降飞行器、傍晚吹风看晚霞", "tags": ["outdoor", "noisy"], "noise_level": "noisy", "weight": 2, "w": 6, "h": 3},
        ]
    # apartment 默认
    return [
        {"id": "z_ap_living", "name": "客厅沙发", "attr": "听歌、喝热饮、聊天晒太阳", "tags": ["social", "caring"], "noise_level": "normal", "weight": 3, "w": 5, "h": 3},
        {"id": "z_ap_kitchen", "name": "厨房与餐桌", "attr": "泡茶、做家常三餐、烤点心", "tags": ["caring"], "noise_level": "normal", "weight": 2, "w": 4, "h": 3},
        {"id": "z_ap_bed", "name": "二楼安静卧室", "attr": "午休、听雨、窝在被子里放空", "tags": ["quiet"], "noise_level": "quiet", "weight": 3, "w": 5, "h": 3},
        {"id": "z_ap_study", "name": "二楼窗边书房", "attr": "看书、写笔记、整理日常小物", "tags": ["quiet", "scholarly"], "noise_level": "quiet", "weight": 3, "w": 4, "h": 3},
    ]