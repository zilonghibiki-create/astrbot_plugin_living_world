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


def build_world_context_projection(
    *,
    state: dict[str, Any],
    now: datetime,
    timezone_name: str,
    scope: str,
    world_now: datetime,
    sync_today: bool = False,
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
    weather = world_weather(state)
    weather["summary"] = _text(state.get("weather"), 120)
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
) -> dict[str, Any] | None:
    """Accept only fresh v1 data from the active Companion persona."""
    if (
        not isinstance(value, dict)
        or type(value.get("schema_version")) is not int
        or value["schema_version"] != SCHEMA_VERSION
    ):
        return None
    if (value.get("api_family"), value.get("api_version"), value.get("owner")) != (
        API_FAMILY,
        API_VERSION,
        "private_companion",
    ):
        return None
    scope = value.get("persona_scope_hash")
    revision = value.get("revision")
    zone_name = value.get("timezone")
    if (
        not isinstance(scope, str)
        or re.fullmatch(r"[0-9a-f]{64}", scope) is None
        or scope != expected_scope
    ):
        return None
    if not isinstance(revision, str) or re.fullmatch(r"[0-9a-f]{16}", revision) is None:
        return None
    if (
        not isinstance(zone_name, str)
        or not 0 < len(zone_name) <= 64
        or zone_name != expected_timezone
    ):
        return None
    try:
        zone = ZoneInfo(zone_name)
        captured = datetime.fromisoformat(value["captured_at"])
        expires = datetime.fromisoformat(value["stale_after"])
        if captured.utcoffset() is None or expires.utcoffset() is None:
            return None
        captured = captured.astimezone(timezone.utc)
        expires = expires.astimezone(timezone.utc)
        captured_day = captured.astimezone(zone).date()
    except (KeyError, ValueError, TypeError, OverflowError, ZoneInfoNotFoundError):
        return None
    now = datetime.now(timezone.utc)
    if (
        not timedelta(0) < expires - captured <= timedelta(seconds=90)
        or not now < expires
        or captured > now + timedelta(seconds=5)
    ):
        return None
    effective_day = now.astimezone(zone).date()
    if (
        value.get("effective_date") != effective_day.isoformat()
        or captured_day != effective_day
    ):
        return None

    result = {
        "owner": "private_companion",
        "schema_version": SCHEMA_VERSION,
        "effective_date": effective_day.isoformat(),
        "timezone": zone_name,
        "persona_scope_hash": scope,
        "revision": revision,
        "captured_at": captured.isoformat(),
        "stale_after": expires.isoformat(),
    }
    result["sync_today"] = value.get("sync_today") is True
    schedule = value.get("schedule")
    if not isinstance(schedule, dict) or schedule.get("owner") != "private_companion":
        return None
    plan_date = schedule.get("plan_date")
    if plan_date != effective_day.isoformat():
        return None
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
