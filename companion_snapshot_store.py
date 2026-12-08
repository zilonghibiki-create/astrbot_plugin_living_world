from __future__ import annotations

import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Any

from .daily_context_contract import API_FAMILY, API_VERSION, SCHEMA_VERSION, validate_companion_context


class CompanionSnapshotStore:
    """Keep the most recent validated schedule for the world's current day."""

    _MAX_BYTES = 24 * 1024

    def __init__(self, data_dir: Path):
        self.path = data_dir / "companion_schedule_snapshot.json"
        self.record: dict[str, Any] = {}
        try:
            with self.path.open("rb") as handle:
                raw = handle.read(self._MAX_BYTES + 1)
            if len(raw) <= self._MAX_BYTES:
                record = json.loads(raw)
                if isinstance(record, dict):
                    self.record = record
        except (OSError, ValueError, RecursionError):
            pass

    def save(self, world_day: str, snapshot: dict[str, Any]) -> None:
        schedule = snapshot["schedule"]
        if schedule["plan_date"] != world_day:
            return
        items = []
        for row in schedule["items"]:
            item = {"source": "private_companion", **row}
            for field, limit in (("activity", 120), ("location", 80), ("description", 180), ("summary", 120)):
                if field in item:
                    item[field] = item[field][:limit]
            if "events" in item:
                item["events"] = [
                    {field: value[:120] for field, value in event.items()}
                    for event in item["events"][:4]
                ]
            items.append(item)
        record = {
            "api_family": API_FAMILY,
            "api_version": API_VERSION,
            "schema_version": SCHEMA_VERSION,
            "owner": "private_companion",
            **{field: snapshot[field] for field in ("persona_scope_hash", "timezone", "sync_today", "revision")},
            "schedule": {"owner": "private_companion", "plan_date": world_day, "items": items},
        }
        if record == self.record:
            return
        raw = json.dumps(record, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        if len(raw) > self._MAX_BYTES:
            return
        temporary = None
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with NamedTemporaryFile(dir=self.path.parent, suffix=".tmp", delete=False) as handle:
                temporary = Path(handle.name)
                handle.write(raw)
            os.replace(temporary, self.path)
        except OSError:
            if temporary is not None:
                try:
                    temporary.unlink(missing_ok=True)
                except OSError:
                    pass
            return
        self.record = record

    def restore(
        self, world_day: str, scope: str, timezone_name: str, sync: bool, now: datetime
    ) -> dict[str, Any] | None:
        schedule = self.record.get("schedule")
        if (
            not isinstance(schedule, dict)
            or schedule.get("plan_date") != world_day
            or self.record.get("sync_today") is not sync
        ):
            return None
        captured = now.astimezone(timezone.utc)
        snapshot = validate_companion_context(
            {
                **self.record,
                "effective_date": now.date().isoformat(),
                "captured_at": captured.isoformat(),
                "stale_after": (captured + timedelta(seconds=90)).isoformat(),
            },
            expected_scope=scope,
            expected_timezone=timezone_name,
            previous_plan_date=world_day,
        )
        return snapshot if snapshot and snapshot["schedule"]["items"] else None