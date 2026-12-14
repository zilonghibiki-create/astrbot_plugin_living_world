from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

SCHEMA_VERSION = 1
API_FAMILY = "daily_context"
API_VERSION = "1.1"


def _text(value: Any, limit: int = 160) -> str:
    return " ".join(value.split())[:limit] if isinstance(value, str) else ""


def _hash(value: Any) -> str:
    raw = json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), default=str
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def persona_scope_hash(persona: str) -> str:
    name = _text(persona, 180).removeprefix("persona:") or "default"
    return hashlib.sha256(name.encode("utf-8")).hexdigest()


def world_weather(state: dict[str, Any]) -> dict[str, Any]:
    weather = {"source": "living_world"}
    temperature = state.get("temp_now")
    if type(temperature) in (int, float) and -150 <= temperature <= 100:
        weather["temperature_c"] = temperature
    return weather


NAMED_COMPANION_GUIDANCE = "撰写日常行程提及同处一地偶遇或工作交接的同伴时，优先直接写出上述在场名单中的具体姓名，避免笼统写成‘值班同伴/同事/某人’。"


def build_world_context_projection(
    *,
    state: dict[str, Any],
    now: datetime,
    timezone_name: str,
    scope: str,
    world_now: datetime,
    sync_today: bool = False,
    presence_summary=None,
) -> dict[str, Any]:
    travel = state.get("travel")
    travel = travel if isinstance(travel, dict) else {}
    clock = world_now.strftime("%H:%M")
    slots = state.get("daily_schedule")
    area = ""
    for row in slots if isinstance(slots, list) else []:
        if not isinstance(row, dict):
            continue
        start, end = row.get("start"), row.get("end")
        if not isinstance(start, str) or not isinstance(end, str):
            continue
        if (start <= clock < end if start <= end else clock >= start or clock < end):
            area = row.get("area")
            break
    roster = state.get("roster")
    names = roster.get("social_safe_pool") if isinstance(roster, dict) else None
    if presence_summary is not None:
        names = presence_summary(area, current_msg="", line_limit=56, group_limit=6)
        if names:
            # v1 接收端只保留 8 条、每条 60 字；保留最后一条给写作引导。
            names = [*names[:7], "同地偶遇或工作交接时，优先使用上述具体姓名，避免写‘值班同伴/同事/某人’。"]
    weather = world_weather(state)
    weather["summary"] = _text(state.get("weather"), 120)
    weather["category"] = _text(state.get("weather_category"), 32) or "clear"
    world = {
        "location": {
            "city": _text(travel.get("city"), 100),
            "region": _text(travel.get("region"), 100),
            "area": _text(area, 100) or _text(state.get("base_name"), 100),
        },
        "travel": {
            "status": _text(travel.get("status")),
            "from_city": _text(travel.get("from_city"), 100),
            "destination": _text(travel.get("planned_next_city") or travel.get("destination") or travel.get("city"), 100),
            "final_destination": _text(travel.get("final_destination"), 100),
        },
        "weather": weather,
        "nearby_people": [_text(name, 60) for name in names[:8] if isinstance(name, str) and name.strip()]
        if isinstance(names, list) else [],
    }
    result = {
        "schema_version": SCHEMA_VERSION,
        "api_family": API_FAMILY,
        "api_version": API_VERSION,
        "owner": "living_world",
        "effective_date": now.date().isoformat(),
        "world_date": state["date"],
        "timezone": timezone_name,
        "persona_scope_hash": scope,
        "world": world,
    }
    result["sync_today"] = sync_today
    result["revision"] = _hash(result)
    captured = now.astimezone(timezone.utc)
    result["captured_at"] = captured.isoformat()
    result["stale_after"] = (captured + timedelta(seconds=90)).isoformat()
    return result


def validate_companion_context(
    value: Any,
    *,
    expected_scope: str,
    expected_timezone: str,
    previous_plan_date: str = "",
    invalid: list[str] | None = None,
) -> dict[str, Any] | None:
    """Accept only fresh v1 data from the active Companion persona."""
    def reject(field: str) -> None:
        if invalid is not None:
            invalid.append(field)

    if (
        not isinstance(value, dict)
        or type(value.get("schema_version")) is not int
        or value["schema_version"] != SCHEMA_VERSION
    ):
        return reject("schema_version")
    if (value.get("api_family"), value.get("api_version"), value.get("owner")) != (
        API_FAMILY,
        API_VERSION,
        "private_companion",
    ):
        return reject("api_family / api_version / owner")
    scope = value.get("persona_scope_hash")
    revision = value.get("revision")
    zone_name = value.get("timezone")
    if (
        not isinstance(scope, str)
        or re.fullmatch(r"[0-9a-f]{64}", scope) is None
        or scope != expected_scope
    ):
        return reject("persona_scope_hash")
    if not isinstance(revision, str) or re.fullmatch(r"[0-9a-f]{16}", revision) is None:
        return reject("revision")
    if (
        not isinstance(zone_name, str)
        or not 0 < len(zone_name) <= 64
        or zone_name != expected_timezone
    ):
        return reject("timezone")
    try:
        zone = ZoneInfo(zone_name)
        captured = datetime.fromisoformat(value["captured_at"])
        expires = datetime.fromisoformat(value["stale_after"])
        if captured.utcoffset() is None or expires.utcoffset() is None:
            return reject("captured_at / stale_after 缺少时区")
        captured = captured.astimezone(timezone.utc)
        expires = expires.astimezone(timezone.utc)
        captured_day = captured.astimezone(zone).date()
    except (KeyError, ValueError, TypeError, OverflowError, ZoneInfoNotFoundError):
        return reject("timezone / captured_at / stale_after 格式")
    now = datetime.now(timezone.utc)
    if (
        not timedelta(0) < expires - captured <= timedelta(seconds=90)
        or not now < expires
        or captured > now + timedelta(seconds=5)
    ):
        return reject("captured_at / stale_after 已失效或超出时间窗口")
    effective_day = now.astimezone(zone).date()
    today = effective_day.isoformat()
    yesterday = (effective_day - timedelta(days=1)).isoformat()
    allowed_dates = {today}
    if previous_plan_date == yesterday:
        allowed_dates.add(yesterday)
    if (
        not isinstance(value.get("effective_date"), str)
        or value["effective_date"] not in allowed_dates
        or captured_day != effective_day
    ):
        return reject("effective_date / captured_at 日期")

    result = {
        "owner": "private_companion",
        "schema_version": SCHEMA_VERSION,
        "effective_date": today,
        "timezone": zone_name,
        "persona_scope_hash": scope,
        "revision": revision,
        "captured_at": captured.isoformat(),
        "stale_after": expires.isoformat(),
    }
    result["sync_today"] = value.get("sync_today") is True
    schedule = value.get("schedule")
    if not isinstance(schedule, dict) or schedule.get("owner") != "private_companion":
        return reject("schedule.owner")
    plan_date = schedule.get("plan_date")
    if not isinstance(plan_date, str) or plan_date not in allowed_dates:
        return reject("schedule.plan_date")
    if value["effective_date"] == yesterday and plan_date != yesterday:
        return reject("effective_date / schedule.plan_date")
    raw_items = schedule.get("items")
    items = []
    if isinstance(raw_items, list):
        for row in raw_items:
            if not isinstance(row, dict) or row.get("source") != "private_companion":
                continue
            start, end = row.get("start_minute"), row.get("end_minute")
            if (
                type(start) is not int
                or type(end) is not int
                or not 0 <= start < end <= 4320
            ):
                continue
            activity = row.get("activity")
            if not isinstance(activity, str) or not activity.strip() or row.get("target_user_id"):
                continue
            item = {"start_minute": start, "end_minute": end, "activity": activity.strip()}
            for field in ("location", "description", "summary"):
                text = row.get(field)
                if isinstance(text, str) and text.strip():
                    item[field] = text.strip()
            events = row.get("events")
            if isinstance(events, list):
                item["events"] = [
                    {field: event[field].strip() for field in ("window", "event") if isinstance(event.get(field), str)}
                    for event in events if isinstance(event, dict) and not event.get("target_user_id")
                    and isinstance(event.get("event"), str) and event["event"].strip()
                ]
            status = row.get("status")
            if isinstance(status, str) and status in {
                "planned",
                "active",
                "completed",
                "cancelled",
                "deferred",
                "overridden",
            }:
                item["status"] = status
            items.append(item)
    result["schedule"] = {
        "owner": "private_companion",
        "plan_date": plan_date,
        "items": items,
    }
    return result
