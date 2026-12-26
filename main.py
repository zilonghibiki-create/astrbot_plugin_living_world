# -*- coding: utf-8 -*-
from __future__ import annotations

import asyncio
import datetime as dt
import hashlib
import inspect
import time
from pathlib import Path
from typing import Any

from astrbot.api import logger
from astrbot.api.event import AstrMessageEvent, filter
from astrbot.api.provider import ProviderRequest
from astrbot.core.config.astrbot_config import AstrBotConfig
from astrbot.core.star import Star
from astrbot.core.star.context import Context

_StarTools = None
for _mod in ("astrbot.api.star", "astrbot.core.star.star_tools"):
    try:
        _imported = __import__(_mod, fromlist=["StarTools"])
        _StarTools = getattr(_imported, "StarTools", None)
        if _StarTools is not None:
            break
    except Exception:
        continue

from .companion_snapshot_store import CompanionSnapshotStore
from .daily_context_contract import API_FAMILY, API_VERSION, SCHEMA_VERSION, _hash, persona_scope_hash, validate_companion_context
from .engine import LivingWorldEngine, clean_ai_city_choice
from .group_alias import MessageAuthors
from .schedule_ai_service import ScheduleAIService
from .service import OpenWorldBridge

try:
    from .web_api import register_living_world_web_api
except Exception as _web_imp_err:  # pragma: no cover
    register_living_world_web_api = None  # type: ignore[assignment]
    logger.warning(f"[astrbot_plugin_living_world] 导入 web_api 失败（面板接口将跳过）：{_web_imp_err}")


def _resolve_data_dir() -> Path:
    if _StarTools is not None:
        try:
            p = _StarTools.get_data_dir("astrbot_plugin_living_world")
            if p:
                return Path(p)
        except Exception:
            pass
    return (Path.cwd() / "data" / "plugin_data" / "astrbot_plugin_living_world").resolve()


async def _event_str(event: Any, name: str) -> str:
    """Read one event accessor that may be sync or async across adapters.

    Args:
        event: The live message event.
        name: Accessor name, such as ``get_platform_name``.

    Returns:
        The stripped string value, or an empty string when unavailable.
    """
    getter = getattr(event, name, None)
    if not callable(getter):
        return ""
    try:
        value = getter()
        if inspect.isawaitable(value):
            value = await value
    except Exception:
        return ""
    return str(value or "").strip()



class LivingWorldPlugin(Star):
    def __init__(self, context: Context, config: AstrBotConfig):
        super().__init__(context)
        self.config = config
        self.data_dir = _resolve_data_dir()
        self._message_authors = MessageAuthors()
        self.engine = LivingWorldEngine(
            config=config,
            data_dir=self.data_dir,
            defer_init_advance=True,
        )
        self._lifecycle_lock = asyncio.Lock()
        self._daily_advance_lock = asyncio.Lock()
        self._daily_refresh_task: asyncio.Task[Any] | None = None
        self._daily_refresh_interval: float = 60.0
        self._stopping = False
        self._ai_route_tried_date = ""
        self._last_umo = ""
        self._last_recent_msg = ""
        self._web_api_registered = False
        self._companion_projection_cache: tuple[Any, tuple, float, dict[str, Any] | None, str] | None = None
        self._companion_snapshot_store = CompanionSnapshotStore(self.data_dir)
        self._companion_members_cache: tuple[Any, int, float, dict[str, Any]] | None = None
        self.companion_snapshot_status = "尚未检查陪伴日程"
        self._companion_v7_detected = False
        self._memory_suggestion_capabilities: dict[int, Any] = {}
        self._memory_suggestion_timeout: float = 1.5
        self.open_world_bridge = OpenWorldBridge(self.engine)
        self.schedule_ai = ScheduleAIService(self)
        self._register_web_api_once()
        logger.info(f"[astrbot_plugin_living_world] 给TA的世界 · 动态世界引擎已加载，数据目录：{self.data_dir}")

    def _register_web_api_once(self) -> None:
        if self._web_api_registered or not callable(register_living_world_web_api):
            return
        try:
            self._web_api_registered = bool(register_living_world_web_api(self))
        except Exception as exc:
            logger.warning(f"[astrbot_plugin_living_world] 注册动态世界工坊 Web API 失败（不影响聊天本体）：{exc}")

    def bridge_lifecycle_status(self) -> dict[str, bool]:
        return {"active": not self._stopping and self.engine.enabled}

    def get_open_world_snapshot(self) -> dict[str, Any] | None:
        return self.open_world_bridge.snapshot() if self.bridge_lifecycle_status()["active"] else None

    def submit_open_world_event(self, event: dict, *, proof: str) -> dict:
        if not self.bridge_lifecycle_status()["active"]:
            raise PermissionError("世界插件未启用。")
        return self.open_world_bridge.submit(event, proof=proof)

    def _build_world_context(self, identity: dict[str, Any] | None) -> dict[str, Any] | None:
        """按原有授权发布只读背景；人物位置由引擎按世界时钟即时投影。

        Args:
            identity: 已接入的陪伴身份；未接入时为空。

        Returns:
            当前只读世界背景，或未授权时返回 None。
        """
        if not identity or not self.bridge_lifecycle_status()["active"] or not self.daily_context_bridge_enabled:
            return None
        sync = self.today_sync_enabled and identity.get("sync_today") is True
        if not sync and not (
            self.engine._cfg_bool("companion_bridge", "enable_daily_context_bridge", False)
            and self.engine._cfg_bool("companion_bridge", "publish_world_context", False)
        ):
            return None
        return self.engine.get_daily_context_v1(
            scope=identity["persona_scope_hash"], timezone_name=identity["timezone"], sync_today=sync,
        )

    def get_daily_context_v1(self, *, persona_scope: str, timezone_name: str) -> dict[str, Any] | None:
        if not self.bridge_lifecycle_status()["active"] or not self.daily_context_bridge_enabled:
            return None
        for _, identity in self._active_companion_apis():
            if (identity["persona_scope_hash"], identity["timezone"]) == (persona_scope, timezone_name):
                return self._build_world_context(identity)
        if self.companion_v7_detected():
            return self._build_world_context({
                "persona_scope_hash": str(persona_scope or ""),
                "timezone": str(timezone_name or ""),
                "sync_today": False,
            })
        return None

    def current_world_background(self) -> dict[str, Any] | None:
        if not self.daily_context_bridge_enabled or not self.bridge_lifecycle_status()["active"]:
            return None
        for _, identity in self._active_companion_apis():
            projection = self._build_world_context(identity)
            if projection is not None:
                return projection
        return None

    async def initialize(self):
        async with self._lifecycle_lock:
            self._stopping = False
            await self._cancel_daily_refresh_task()
            self.engine.reload(defer_advance=True)
            self._ai_route_tried_date = ""
            self._active_memory_apis()
            self._active_companion_apis(diagnostics=[])
            if self.engine.enabled:
                await self._run_daily_refresh_if_needed(
                    umo=self._last_umo,
                    recent_msg=self._last_recent_msg,
                )
                self.refresh_companion_context()
            self._daily_refresh_task = asyncio.create_task(self._daily_refresh_loop())

    async def terminate(self):
        async with self._lifecycle_lock:
            self._stopping = True
            await self._cancel_daily_refresh_task()
            await self.schedule_ai.close()
            self.engine.flush_sessions(force=True)

    async def _cancel_daily_refresh_task(self) -> None:
        task = self._daily_refresh_task
        self._daily_refresh_task = None
        if task is not None and not task.done():
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
            except Exception:
                pass

    async def _daily_refresh_loop(self) -> None:
        while not self._stopping:
            try:
                await asyncio.sleep(self._daily_refresh_interval)
                if self._stopping:
                    break
                if self.engine.enabled:
                    await self._run_daily_refresh_if_needed(
                        umo=self._last_umo,
                        recent_msg=self._last_recent_msg,
                    )
                    projection = self.refresh_companion_context()
                    self.schedule_ai.request(self.engine.get_schedule_ready_snapshot(),
                                             companion_active=self.companion_owns_schedule(projection))
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.warning(f"[astrbot_plugin_living_world] 后台每日刷新异常：{e}")

    def _has_permission(self, event: AstrMessageEvent) -> bool:
        if not self.engine.admin_only:
            return True
        if event.is_admin():
            return True
        return self.engine.is_primary_user(event.get_sender_id())

    def _build_text_result(self, event: AstrMessageEvent, text: str) -> Any:
        if hasattr(event, "plain_result"):
            return event.plain_result(text)
        return event.make_result().message(text)

    @property
    def daily_context_bridge_enabled(self) -> bool:
        return (
            self.engine._cfg_bool("companion_bridge", "companion_integration", True)
            and (self.today_sync_enabled or self.engine._cfg_bool("companion_bridge", "enable_daily_context_bridge", False))
        )

    @property
    def today_sync_enabled(self) -> bool:
        return self.engine._cfg_bool("companion_bridge", "sync_companion_today", False)

    def _active_companion_apis(self, *, relationships: bool = False, diagnostics: list[str] | None = None):
        self._companion_v7_detected = False
        candidates = []
        lookup = getattr(self.context, "get_registered_star", None)
        if callable(lookup):
            for name in ("astrbot_plugin_private_companion", "private_companion"):
                try:
                    candidates.append(lookup(name))
                except Exception:
                    continue
        registered_count = len(candidates)
        lookup_all = getattr(self.context, "get_all_stars", None)
        if callable(lookup_all):
            try:
                candidates.extend(lookup_all() or [])
            except Exception:
                pass

        seen = set()
        for index, entry in enumerate(candidates):
            if entry is None:
                continue
            registered = index < registered_count
            if not getattr(entry, "activated", True):
                if registered and diagnostics is not None:
                    diagnostics.append("陪伴插件未启用")
                continue
            instance = getattr(entry, "star_cls", entry)
            if instance is None:
                if registered and diagnostics is not None:
                    diagnostics.append("陪伴插件已注册，实例尚未加载")
                continue
            if id(instance) in seen:
                continue
            seen.add(id(instance))
            api = getattr(instance, "extension_api", None)
            instance_names = (type(instance).__name__, type(instance).__module__)
            api_names = (type(api).__name__, type(api).__module__) if api is not None else ()
            config = getattr(instance, "config", None)
            try:
                install_settings = config.get("installation") if config is not None else None
                legacy_settings = config.get("basic_config") if config is not None else None
            except Exception:
                install_settings, legacy_settings = None, None
            if install_settings is None:
                install_settings = getattr(config, "installation", None)
            if legacy_settings is None:
                legacy_settings = getattr(config, "basic_config", None)
            if not self.engine.primary_user_id and not getattr(self, "_companion_primary_user_id", ""):
                primary_user = install_settings.get("primary_user") if isinstance(install_settings, dict) else getattr(install_settings, "primary_user", None)
                if isinstance(primary_user, dict):
                    bound_user = primary_user.get("user_id") or primary_user.get("id")
                else:
                    bound_user = primary_user if isinstance(primary_user, str) else getattr(primary_user, "user_id", None) or getattr(primary_user, "id", None)
                old_targets = legacy_settings.get("target_user_ids") if isinstance(legacy_settings, dict) else getattr(legacy_settings, "target_user_ids", None)
                if not bound_user and isinstance(old_targets, (list, tuple)) and old_targets:
                    bound_user = old_targets[0]
                if bound_user:
                    self._companion_primary_user_id = str(bound_user).strip()
            companion_primary = getattr(self, "_companion_primary_user_id", "")
            if not self.engine._cfg("general", "primary_user_id", "") and companion_primary:
                self.engine._runtime_primary_user_id = companion_primary
            if api is None or any("unifiedcompanionextensionapi" in value.casefold() for value in api_names):
                primary_user = install_settings.get("primary_user") if isinstance(install_settings, dict) else getattr(install_settings, "primary_user", None)
                if any("unifiedcompanionextensionapi" in value.casefold() for value in (*instance_names, *api_names)) or primary_user is not None:
                    self._companion_v7_detected = True
                    if diagnostics is not None:
                        diagnostics.append(self.companion_v7_status_text)
                    continue
            identify = getattr(api, "daily_context_identity", None)
            lifecycle = getattr(api, "bridge_lifecycle_status", None)
            if not callable(identify) or not callable(lifecycle):
                if registered and diagnostics is not None:
                    diagnostics.append("陪伴插件实例缺少日程桥接接口")
                continue
            try:
                if lifecycle().get("active") is not True:
                    if diagnostics is not None:
                        diagnostics.append("陪伴插件桥接尚未就绪")
                    continue
                if relationships:
                    data = getattr(instance, "data", None)
                    if isinstance(data, dict) and not getattr(instance, "enable_proactive_only_mode", False):
                        yield api, data
                    continue
                identity = identify()
                if (
                    isinstance(identity, dict)
                    and isinstance(identity.get("persona_scope_hash"), str)
                    and isinstance(identity.get("timezone"), str)
                ):
                    yield api, identity
                elif diagnostics is not None:
                    diagnostics.append("陪伴端未提供桥接身份，请检查陪伴端日程共享设置")
            except Exception:
                if diagnostics is not None:
                    diagnostics.append("读取陪伴桥接身份失败")
                continue

    def _companion_relationship_source(self) -> tuple[Any, dict] | None:
        if not self.engine.enabled or self._stopping:
            return None
        if not self.engine._cfg_bool("companion_bridge", "companion_integration", True):
            return None
        return next(self._active_companion_apis(relationships=True), None)

    def companion_relationship_linked(self) -> bool:
        return self._companion_relationship_source() is not None

    def companion_v7_detected(self) -> bool:
        """检查是否存在陪伴 7.x 实例；不读取其私有日程或群友数据。"""
        self._companion_v7_detected = False
        self._companion_primary_user_id = ""
        next(self._active_companion_apis(diagnostics=[]), None)
        return self._companion_v7_detected

    @property
    def companion_v7_status(self) -> str:
        """返回陪伴 7.x 的只读降级说明。"""
        if not self.companion_v7_detected():
            return ""
        return self.companion_v7_status_text

    @property
    def companion_v7_status_text(self) -> str:
        """提供 7.x 面板诊断文案，不触发新的实例探测。"""
        return "已连接陪伴 7.x（单向世界背景已发布；因 7.x 未开放日程/群友外部只读接口，工坊自动使用世界原生 AI 日程与自有群友档案）"

    def companion_relationship_data(self, *, user_id: str | None = None) -> dict[str, Any] | None:
        source = self._companion_relationship_source()
        if source is None:
            self._companion_members_cache = None
            return None
        api, data = source
        now = time.monotonic()
        cached = self._companion_members_cache
        if cached and cached[0] is api and cached[1] == id(data) and now < cached[2]:
            profiles = cached[3]
        elif user_id is not None:
            return self.engine.companion_member_profiles(data, user_id=user_id)
        else:
            profiles = self.engine.companion_member_profiles(data)
            self._companion_members_cache = (api, id(data), now + 12.0, profiles)
        if user_id is not None:
            return {user_id: profiles[user_id]} if user_id in profiles else {}
        return profiles

    @staticmethod
    def _resident_companion_plan(
        api: Any, identity: dict[str, Any], date: str, sync: bool, now: dt.datetime, issues: list[str]
    ) -> dict[str, Any] | None:
        # 直接读已加载实例的数据。分段助手也会检查陪伴端日期，故只复用其时间计算方法。
        peer = getattr(api, "_plugin", None)
        data = getattr(peer, "data", None)
        get_persona = getattr(peer, "_primary_persona_id", None)
        get_starts = getattr(peer, "_normalized_plan_item_starts", None)
        get_end = getattr(peer, "_plan_item_end_minutes", None)
        if not isinstance(data, dict) or not all(map(callable, (get_persona, get_starts, get_end))):
            issues.append("陪伴端内存日程接口尚未就绪")
            return None
        scope = identity["persona_scope_hash"]
        if persona_scope_hash(str(get_persona() or "default")) != scope:
            issues.append("内存日程字段校验未通过：persona_scope_hash")
            return None
        plan = data.get("daily_plan")
        if not isinstance(plan, dict) or plan.get("date") != date:
            issues.append(f"陪伴端内存没有 {date} 的日程")
            return None
        if plan.get("target_user_id") or str(plan.get("source") or "").startswith(("living_world", "world_")):
            issues.append("内存日程字段校验未通过：daily_plan.source 或日程归属")
            return None
        if not isinstance(plan.get("items"), list) or not plan["items"]:
            issues.append("内存日程字段校验未通过：daily_plan.items 为空或格式错误")
            return None
        raw_items = plan["items"]
        timed_items = [(start, item) for start, item in zip(get_starts(raw_items), raw_items)
                       if type(start) is int and isinstance(item, dict)]
        items = []
        for index, (start, item) in enumerate(timed_items):
            ref = item.get("schedule_ref")
            if (item.get("target_user_id") or item.get("subject_actor_id") not in (None, "", "bot_self")
                    or item.get("actor_type") not in (None, "", "bot")
                    or (isinstance(ref, dict) and ref.get("target_user_id"))):
                continue
            next_start = timed_items[index + 1][0] if index + 1 < len(timed_items) else None
            items.append({
                "source": "private_companion",
                "start_minute": start,
                "end_minute": get_end(start, item, next_start=next_start),
                "status": item.get("lifecycle_status") or "planned",
                "activity": item.get("activity") or item.get("title"),
                **{field: item.get(field) for field in ("location", "description")},
            })
        if not items:
            issues.append("内存日程字段校验未通过：daily_plan.items 无可共享的时段")
            return None
        captured = now.astimezone(dt.timezone.utc)
        schedule = {"owner": "private_companion", "plan_date": date, "items": items}
        return {
            "api_family": API_FAMILY, "api_version": API_VERSION, "schema_version": SCHEMA_VERSION,
            "owner": "private_companion", "persona_scope_hash": scope, "timezone": identity["timezone"],
            "effective_date": now.date().isoformat(), "sync_today": sync, "schedule": schedule,
            "revision": _hash(schedule), "captured_at": captured.isoformat(),
            "stale_after": (captured + dt.timedelta(seconds=90)).isoformat(),
        }

    def _companion_clock_sources(self, diagnostics: list[str] | None = None) -> list[tuple[Any, dict[str, Any], dt.tzinfo]]:
        """先从已连接的桥接身份确定时区，日程缺失或快照过期时仍能对齐。"""
        sources = []
        if self.daily_context_bridge_enabled and self.bridge_lifecycle_status()["active"]:
            for api, identity in self._active_companion_apis(diagnostics=diagnostics):
                zone = self.engine.resolve_zone(identity["timezone"])
                if zone is not None:
                    sources.append((api, identity, zone))
                elif diagnostics is not None:
                    diagnostics.append("陪伴桥接提供了无效的 IANA 时区")
        self.engine.companion_zone = sources[0][2] if sources else None
        return sources

    def _get_active_companion_daily_context(self) -> dict[str, Any] | None:
        diagnostics: list[str] = []
        sources = self._companion_clock_sources(diagnostics)
        if not self.daily_context_bridge_enabled or not self.bridge_lifecycle_status()["active"]:
            self.companion_snapshot_status = "世界插件未启用" if not self.bridge_lifecycle_status()["active"] else "世界侧未启用陪伴日程桥接"
            return None
        world_day = self.engine.effective_day_key()
        for api, identity, zone in sources:
            try:
                scope = identity["persona_scope_hash"]
                sync = self.today_sync_enabled and identity.get("sync_today") is True
                if not sync and not self.engine._cfg_bool("companion_bridge", "enable_daily_context_bridge", False):
                    diagnostics.append("陪伴端未开启今日同步，世界侧也未启用每日上下文桥接")
                    continue
                timezone_name = identity["timezone"]
                now = dt.datetime.now(zone)
                today = now.date().isoformat()
                yesterday = (now.date() - dt.timedelta(days=1)).isoformat()
                previous_day = yesterday if world_day == yesterday else ""
                stamp = (scope, timezone_name, today, world_day, sync)
                read_at = time.monotonic()
                cached = self._companion_projection_cache
                if cached and cached[0] is api and cached[1] == stamp and read_at < cached[2]:
                    if cached[3] is not None:
                        self.companion_snapshot_status = cached[4]
                        return cached[3]
                    diagnostics.append(cached[4])
                    continue
                options = {"sync_today": True} if sync else {}
                raw = None
                issues: list[str] = []
                try:
                    raw = api.get_daily_context_v1(persona_scope=scope, **options)
                except Exception:
                    issues.append("调用陪伴端 v1 日程接口失败")
                invalid: list[str] = []
                projection = validate_companion_context(
                    raw,
                    expected_scope=scope,
                    expected_timezone=timezone_name,
                    previous_plan_date=previous_day,
                    invalid=invalid,
                )
                if projection and projection["sync_today"] != sync:
                    issues.append("字段校验未通过：sync_today")
                    projection = None
                if projection and projection["schedule"]["plan_date"] != world_day:
                    issues.append(f"陪伴端接口日程日期与世界日 {world_day} 不一致")
                    projection = None
                if raw is not None and invalid:
                    issues.append(f"字段校验未通过：{invalid[-1]}")
                if projection and not projection["schedule"]["items"]:
                    issues.append("字段校验未通过：schedule.items 无有效日程项")
                    projection = None
                status = "已同步陪伴日程"
                if projection is None and world_day in (today, yesterday):
                    try:
                        memory_plan = self._resident_companion_plan(api, identity, world_day, sync, now, issues)
                        invalid.clear()
                        projection = validate_companion_context(
                            memory_plan,
                            expected_scope=scope,
                            expected_timezone=timezone_name,
                            previous_plan_date=previous_day,
                            invalid=invalid,
                        )
                        if memory_plan is not None and invalid:
                            issues.append(f"内存日程字段校验未通过：{invalid[-1]}")
                        if projection and not projection["schedule"]["items"]:
                            issues.append("内存日程字段校验未通过：schedule.items 无有效日程项")
                            projection = None
                    except Exception:
                        issues.append("读取陪伴端内存日程失败")
                    if projection:
                        status = f"已读取陪伴端内存中的 {world_day} 日程"
                if projection:
                    self._companion_snapshot_store.save(world_day, projection)
                elif world_day in (today, yesterday):
                    projection = self._companion_snapshot_store.restore(world_day, scope, timezone_name, sync, now)
                    if projection:
                        status = f"陪伴端暂未提供有效日程，正在续用 {world_day} 历史快照"
                # 昨日快照只用于过渡展示，每次读取仍优先检查今日的实时日程。
                if projection is None and world_day == today:
                    projection = self._companion_snapshot_store.restore(yesterday, scope, timezone_name, sync, now)
                    if projection:
                        self.companion_snapshot_status = "陪伴端今日计划尚未就绪，正在沿用昨日计划"
                        return projection
                max_age = 12.0
                if projection is not None:
                    max_age = min(max_age, (dt.datetime.fromisoformat(projection["stale_after"]) - now).total_seconds())
                else:
                    if raw is None:
                        issues.append(f"陪伴端 {today} 未提供计划")
                    issues.append(f"无可用的 {world_day} 世界日历史快照")
                    status = "；".join(issues)
                self._companion_projection_cache = (api, stamp, read_at + max_age, projection, status)
                if projection is not None:
                    self.companion_snapshot_status = status
                    return projection
                diagnostics.append(status)
            except Exception:
                diagnostics.append("陪伴桥接字段校验未通过：timezone 或身份信息")
                continue
        self.companion_snapshot_status = "；".join(dict.fromkeys(diagnostics)) or "未找到陪伴插件实例"
        return None

    def refresh_companion_context(self) -> dict[str, Any] | None:
        projection = self._get_active_companion_daily_context()
        if projection and self.companion_owns_schedule(projection):
            self.engine.remember_companion_schedule(projection["schedule"])
        return projection

    def companion_owns_schedule(self, projection: dict[str, Any] | None) -> bool:
        """判断已校验的陪伴快照是否接管当日展示。"""
        return bool(projection and self.daily_context_bridge_enabled
                    and projection["schedule"]["items"]
                    and (projection.get("sync_today") is True or self.engine._cfg_bool(
                        "companion_bridge", "consume_companion_schedule", False)))

    # ================= 记忆建议双向接口（第 7 项） =================

    @property
    def consume_memory_suggestions(self) -> bool:
        return (
            self.engine._cfg_bool("companion_bridge", "companion_integration", True)
            and self.engine._cfg_bool("memory_suggestions", "consume_memory_suggestions", False)
        )

    @property
    def publish_world_suggestions(self) -> bool:
        return (
            self.engine._cfg_bool("companion_bridge", "companion_integration", True)
            and self.engine._cfg_bool("memory_suggestions", "publish_world_suggestions", False)
        )

    def _active_memory_apis(self, *, include_incompatible: bool = False):
        """查找宿主注册的活跃记忆桥接，按需报告缺少建议接口的插件。"""
        names = (
            "MemoryCompanion", "astrbot_plugin_memory_companion", "memory_companion",
            "astrbot_plugin_remember_you", "RememberYou", "我会牢牢记住你",
        )
        aliases = {name.casefold() for name in names} | {"memorycompanionplugin"}
        candidates = []
        lookup_all = getattr(self.context, "get_all_stars", None)
        if callable(lookup_all):
            try:
                candidates.extend((entry, False) for entry in lookup_all() or [])
            except Exception:
                pass
        lookup = getattr(self.context, "get_registered_star", None)
        if callable(lookup):
            for name in names:
                try:
                    candidates.append((lookup(name), True))
                except Exception:
                    continue

        seen = set()
        incompatible = False
        for entry, named_match in candidates:
            if entry is None or not getattr(entry, "activated", True):
                continue
            instance = getattr(entry, "star_cls", entry)
            module = getattr(entry, "module", None)
            identities = (
                getattr(entry, "name", None), getattr(entry, "display_name", None),
                getattr(entry, "root_dir_name", None), getattr(entry, "module_path", None),
                getattr(module, "__name__", None), type(instance).__module__, type(instance).__name__,
            )
            if not named_match and not any(
                isinstance(value, str) and aliases.intersection(value.strip().casefold().split("."))
                for value in identities
            ):
                continue
            for source in (instance, module):
                if source is None or id(source) in seen:
                    continue
                seen.add(id(source))
                api = getattr(source, "memory_companion", None)
                if api is None:
                    api = getattr(source, "memory_companion_bridge", None)
                if api is None:
                    for getter_name in ("get_memory_companion_bridge", "get_active_bridge"):
                        getter = getattr(source, getter_name, None)
                        if not callable(getter):
                            continue
                        try:
                            api = getter()
                        except Exception:
                            api = None
                        if api is not None:
                            break
                if api is None or id(api) in seen:
                    continue
                seen.add(id(api))
                try:
                    lifecycle = getattr(api, "bridge_lifecycle_status", None)
                    lifecycle_state = lifecycle() if callable(lifecycle) else None
                    if not isinstance(lifecycle_state, dict) or lifecycle_state.get("active") is not True:
                        continue
                    identify = getattr(api, "memory_suggestions_identity", None)
                    identity = identify() if callable(identify) else None
                except Exception:
                    continue
                if isinstance(identity, dict) and identity.get("active") is True:
                    yield api, identity
                    break
                incompatible = True
        if include_incompatible and incompatible:
            yield None, {}

    async def _try_connect_memory_bridge(self) -> list[tuple[Any, dict[str, Any]]]:
        """按需探测活跃记忆桥接并返回有效的建议接口身份。"""
        return list(self._active_memory_apis())

    async def _memory_bridge_call(self, method: Any, *, capability: Any, **kwargs: Any) -> Any:
        """按目标方法签名调用桥接，并在异步结果上施加超时保护。"""
        try:
            parameters = inspect.signature(method).parameters
        except (TypeError, ValueError):
            parameters = {}
        if capability is not None and "consumer_capability" in parameters:
            kwargs["consumer_capability"] = capability
        try:
            if inspect.iscoroutinefunction(method):
                result = method(**kwargs)
            else:
                result = await asyncio.wait_for(
                    asyncio.to_thread(method, **kwargs),
                    timeout=self._memory_suggestion_timeout,
                )
            if inspect.isawaitable(result):
                return await asyncio.wait_for(result, timeout=self._memory_suggestion_timeout)
            return result
        except Exception:
            return None

    def _memory_suggestion_capability(self, api: Any) -> Any:
        """Return the cached capability for one memory bridge, registering once."""
        cached = self._memory_suggestion_capabilities.get(id(api))
        if cached is not None:
            return cached
        register = getattr(api, "register_memory_suggestion_consumer", None)
        if not callable(register):
            return None
        try:
            parameters = inspect.signature(register).parameters
            accepts_consumer = "producer" in parameters or any(
                parameter.kind == inspect.Parameter.VAR_POSITIONAL
                for parameter in parameters.values()
            )
            result = register(self) if accepts_consumer else register()
            if inspect.isawaitable(result):
                return None
            capability = result
        except Exception:
            return None
        if capability is not None:
            self._memory_suggestion_capabilities[id(api)] = capability
        return capability

    async def _memory_suggestion_binding(self, event: AstrMessageEvent) -> dict[str, str] | None:
        """Resolve the bound private-session identity required on this side.

        Every field is required: a group event, a sender other than the bound
        core user, a missing platform/bot binding or an unfinished session id
        all refuse the suggestion channel instead of narrowing it.

        Args:
            event: The live message event of the current request.

        Returns:
            The binding dict when every field matches, otherwise ``None``.
        """
        if not self.engine.enabled:
            return None
        if str(event.get_group_id() or "").strip():
            return None
        binding = {
            "platform": await _event_str(event, "get_platform_name"),
            "bot_id": await _event_str(event, "get_self_id"),
            "session_id": str(event.unified_msg_origin or "").strip(),
            "user_id": str(event.get_sender_id() or "").strip(),
        }
        if not all(binding.values()):
            return None
        if "groupmessage" in binding["session_id"].lower():
            return None
        if not binding["session_id"].startswith(f"{binding['platform']}:"):
            return None
        if binding["session_id"].rsplit(":", 1)[-1] != binding["user_id"]:
            return None
        if not self.engine.primary_user_id and not getattr(self, "_companion_primary_user_id", ""):
            next(self._active_companion_apis(diagnostics=[]), None)
        primary_user_id = self.engine.primary_user_id or getattr(self, "_companion_primary_user_id", "")
        if binding["user_id"] != primary_user_id:
            return None
        bound_platform = str(self.engine._cfg("general", "primary_user_platform", "") or "").strip()
        bound_bot = str(self.engine._cfg("general", "primary_user_bot_id", "") or "").strip()
        if not bound_platform or not bound_bot:
            return None
        if binding["platform"] != bound_platform or binding["bot_id"] != bound_bot:
            return None
        return binding

    async def _fetch_memory_suggestions(
        self, event: AstrMessageEvent, query: str,
    ) -> list[dict[str, str]]:
        """Read at most three suggestions for this request; never persists them."""
        if not self.consume_memory_suggestions or not self.engine.enabled:
            return []
        binding = await self._memory_suggestion_binding(event)
        if binding is None:
            return []
        for api, _identity in await self._try_connect_memory_bridge():
            directions = _identity.get("directions") or {}
            if not _identity.get("bridge_enabled") or not directions.get("memory_to_world"):
                continue
            getter = getattr(api, "get_memory_suggestions_v1", None)
            if not callable(getter):
                continue
            capability = self._memory_suggestion_capability(api)
            try:
                requires_capability = "consumer_capability" in inspect.signature(getter).parameters
            except (TypeError, ValueError):
                requires_capability = True
            if requires_capability and capability is None:
                continue
            result = await self._memory_bridge_call(
                getter, capability=capability, event=event, query=query, top_k=3,
            )
            if not isinstance(result, dict) or result.get("ok") is not True:
                continue
            if result.get("binding") != binding:
                continue
            suggestions: list[dict[str, str]] = []
            for item in result.get("suggestions") or []:
                if not isinstance(item, dict):
                    continue
                text = str(item.get("text") or "").strip()
                ref = str(item.get("ref") or "").strip()
                if not text or not ref:
                    continue
                suggestions.append({"ref": ref, "text": text[:160]})
                if len(suggestions) >= 3:
                    break
            return suggestions
        return []

    async def _publish_world_memory_suggestion(
        self, event: AstrMessageEvent, *, city_name: str,
    ) -> None:
        """Submit one desensitized, idempotent route change for confirmation.

        Args:
            event: The live event that authorized the route change.
            city_name: Public destination city accepted by the world engine.
        """
        if not self.publish_world_suggestions or not self.engine.enabled:
            return
        binding = await self._memory_suggestion_binding(event)
        city = str(city_name or "").strip()
        if binding is None or not city:
            return
        suggestion = {
            "event_id": hashlib.sha256(
                f"{self.engine._effective_day_key()}:{binding['session_id']}:{city}".encode("utf-8")
            ).hexdigest()[:32],
            "event_type": "world_route_locked",
            "label": "世界行程已更新",
        }
        for api, _identity in await self._try_connect_memory_bridge():
            directions = _identity.get("directions") or {}
            if not _identity.get("bridge_enabled") or not directions.get("world_to_memory"):
                continue
            submit = getattr(api, "submit_world_memory_suggestion_v1", None)
            if not callable(submit):
                continue
            capability = self._memory_suggestion_capability(api)
            try:
                requires_capability = "consumer_capability" in inspect.signature(submit).parameters
            except (TypeError, ValueError):
                requires_capability = True
            if requires_capability and capability is None:
                continue
            result = await self._memory_bridge_call(
                submit, capability=capability, event=event, suggestion=suggestion,
            )
            if result is None:
                continue
            return

    def memory_suggestions_status(self) -> dict[str, Any]:
        """Describe bridge availability and directions without suggestion text."""
        status: dict[str, Any] = {
            "state": "not_detected",
            "version": 0,
            "bridge_enabled": False,
            "interface_ready": False,
            "consumer_registered": False,
            "consume_enabled": self.consume_memory_suggestions,
            "publish_enabled": self.publish_world_suggestions,
            "directions": {
                "memory_to_world": False,
                "world_to_memory": False,
            },
        }
        for api, identity in self._active_memory_apis(include_incompatible=True):
            if api is None:
                status["state"] = "incompatible"
                break
            directions = identity.get("directions") or {}
            bridge_enabled = bool(identity.get("bridge_enabled"))
            getter_ready = callable(getattr(api, "get_memory_suggestions_v1", None))
            submit_ready = callable(getattr(api, "submit_world_memory_suggestion_v1", None))
            interface_ready = getter_ready or submit_ready
            capability = self._memory_suggestion_capability(api) if interface_ready else None
            raw_version = identity.get("version") or 0
            try:
                version = int(raw_version)
            except (TypeError, ValueError):
                version = 0
            effective = {
                "memory_to_world": bool(bridge_enabled and self.consume_memory_suggestions
                                        and directions.get("memory_to_world")
                                        and getter_ready),
                "world_to_memory": bool(bridge_enabled and self.publish_world_suggestions
                                        and directions.get("world_to_memory")
                                        and submit_ready),
            }
            status.update({
                "state": "connected" if interface_ready and bridge_enabled else "enabled" if bridge_enabled else "disabled",
                "version": version,
                "version_label": f"建议接口 v{version}" if version else "",
                "bridge_enabled": bridge_enabled,
                "interface_ready": interface_ready,
                "consumer_registered": capability is not None,
                "consumer_capability": capability is not None,
                "directions": effective,
            })
            break
        return status

    def _resolve_provider(self, umo: str = "") -> Any:
        provider = None
        if umo:
            try:
                provider = self.context.get_using_provider(umo=umo)
            except TypeError:
                provider = None
            except Exception:
                provider = None
        if provider is None:
            try:
                provider = self.context.get_using_provider()
            except Exception:
                provider = None
        if provider is not None and hasattr(provider, "text_chat"):
            return provider
        return None

    async def _run_daily_refresh_if_needed(
        self,
        *,
        umo: str = "",
        recent_msg: str = "",
        stale_only: bool = False,
    ) -> None:
        if not self.bridge_lifecycle_status()["active"]:
            return
        self._companion_clock_sources()
        if stale_only and str(self.engine.world_state.get("date") or "") >= self.engine.effective_day_key():
            return
        async with self._daily_advance_lock:
            if stale_only and str(self.engine.world_state.get("date") or "") >= self.engine.effective_day_key():
                return
            if self.engine.is_today_seed_ready():
                return
            effective_umo = umo or self._last_umo
            effective_msg = recent_msg or self._last_recent_msg
            try:
                await self._maybe_ai_select_next_city_locked(
                    umo=effective_umo,
                    recent_msg=effective_msg,
                )
            except Exception as exc:
                logger.warning(f"[living_world] AI 择路失败，使用规则推进：{type(exc).__name__}")
            self.engine.ensure_today_state()

    def _call_apply_ai_route_choice(
        self,
        token: tuple,
        city: str,
        reason: str,
        mode_choice: str,
        candidates: list[dict[str, Any]] | None = None,
    ) -> bool:
        resolved_mode_id = str(mode_choice or "").strip()
        if resolved_mode_id and isinstance(candidates, list):
            cand = next((c for c in candidates if isinstance(c, dict) and c.get("name") == city), None)
            modes_list = (cand or {}).get("available_modes") or (cand or {}).get("modes") or []
            for m in modes_list:
                if not isinstance(m, dict):
                    continue
                mid = str(m.get("mode_id") or m.get("id") or "").strip()
                mname = str(m.get("mode_name") or m.get("name") or "").strip()
                if resolved_mode_id in {mid, mname} or (mname and resolved_mode_id in mname):
                    resolved_mode_id = mid or mname
                    break

        fn = self.engine.apply_ai_route_choice
        try:
            sig = inspect.signature(fn)
            params = sig.parameters
            kwargs: dict[str, Any] = {}
            if "mode_id" in params:
                kwargs["mode_id"] = resolved_mode_id
            elif "mode_name" in params:
                kwargs["mode_name"] = resolved_mode_id
            elif "mode_choice" in params:
                kwargs["mode_choice"] = resolved_mode_id
            elif "transport_mode" in params:
                kwargs["transport_mode"] = resolved_mode_id
            return bool(fn(token, city, reason, **kwargs))
        except (TypeError, ValueError):
            return bool(fn(token, city, reason))

    async def _maybe_ai_select_next_city_locked(self, *, umo: str = "", recent_msg: str = "") -> None:
        provider = self._resolve_provider(umo=umo)
        if provider is None:
            return
        total_budget = 8.0
        min_retry_budget = 1.5
        deadline = time.monotonic() + total_budget
        retry_note = ""
        for attempt in range(2):
            remaining = deadline - time.monotonic()
            if remaining < (min_retry_budget if attempt > 0 else 0.5):
                return
            cand_info = self.engine.get_ai_route_candidates()
            if not cand_info:
                return
            today = cand_info["token"][2]
            if self._ai_route_tried_date == today:
                return
            try:
                cand_lines_list: list[str] = []
                for c in cand_info["candidates"]:
                    modes_desc = c.get("modes_text") or c.get("days") or ""
                    cand_lines_list.append(f"- {c['name']}（可选方式与耗时：{modes_desc}）")
                cand_lines = "\n".join(cand_lines_list)
                mood = cand_info.get("mood") or {}
                prompt_text = (
                    f"目前在【{cand_info['current_city']}】的停留即将结束，准备启程前往下一站。\n"
                    f"当前心境参考：探索欲 {mood.get('exploration_urge', 55)}/100，社交电量 {mood.get('social_battery', 68)}/100。\n"
                    f"近期聊天提及：{str(recent_msg or '')[:120] or '（无特殊提及）'}\n"
                    f"请从下方周边可达城市中自主选择 1 座作为下一站，并选定一种合适的交通方式：\n{cand_lines}\n"
                    f"请严格按三行格式输出（不要多余解释）：\n"
                    f"第一行：城市准确全名\n"
                    f"第二行：选用的交通方式名称（若不确定可写「默认」）\n"
                    f"第三行：一句不超过20字的简短启程理由"
                    f"{retry_note}"
                )
                resp = await asyncio.wait_for(
                    provider.text_chat(prompt=prompt_text, system_prompt="你是行程决策助手，只输出指定格式的三行内容。"),
                    timeout=remaining,
                )
                raw = getattr(resp, "completion_text", None) or getattr(resp, "text", None) or str(resp or "")
                lines = [ln.strip() for ln in str(raw).splitlines() if ln.strip()]
                if not lines:
                    retry_note = "\n（注意：上一轮未返回有效内容，请第一行仅输出上方列表中的一个准确城市全名。）"
                    continue
                picked_clean = clean_ai_city_choice(lines[0])
                if not picked_clean:
                    retry_note = "\n（注意：上一轮输出格式无效，请第一行仅输出上方列表中的一个准确城市全名。）"
                    continue
                if len(lines) >= 3:
                    raw_mode = clean_ai_city_choice(lines[1])
                    mode_choice = "" if raw_mode in {"默认", "自动", "任意", "-"} else raw_mode
                    reason = lines[2]
                elif len(lines) == 2:
                    mode_choice = ""
                    reason = lines[1]
                else:
                    mode_choice = ""
                    reason = "顺路前往探索"

                if self._call_apply_ai_route_choice(cand_info["token"], picked_clean, reason, mode_choice, cand_info.get("candidates")):
                    self._ai_route_tried_date = today
                    logger.info(f"[astrbot_plugin_living_world] AI 自主选定下一站：{picked_clean}" + (f"（{mode_choice}）" if mode_choice else ""))
                    return
                latest = self.engine.get_ai_route_candidates()
                if not latest or latest["token"] != cand_info["token"]:
                    return
                retry_note = "\n（注意：上一轮输出未能精确匹配候选城市，请第一行仅输出上方列表中的一个准确城市全名，不要添加多余解释。）"
            except asyncio.TimeoutError:
                logger.debug(f"[astrbot_plugin_living_world] AI 自主选站第 {attempt + 1} 次超时（总预算已用尽，回退默认随机）")
                return
            except Exception as e:
                logger.debug(f"[astrbot_plugin_living_world] AI 自主选站第 {attempt + 1} 次尝试失败：{e}")
                retry_note = ""

    async def _observe_group_message(self, event: AstrMessageEvent):
        try:
            if not self.engine.enabled:
                return
            gid = await _event_str(event, "get_group_id")
            if not gid:
                return
            uid = await _event_str(event, "get_sender_id")
            incoming = getattr(event, "message_obj", None)
            raw = getattr(incoming, "raw_message", None)
            raw = raw if isinstance(raw, dict) else {}
            mid = str(getattr(incoming, "message_id", None) or raw.get("message_id") or "").strip()
            self._message_authors.remember(gid, mid, uid)
            parts = getattr(incoming, "message", None) or raw.get("message")
            if isinstance(parts, (list, tuple)):
                bot = str(getattr(incoming, "self_id", None) or raw.get("self_id") or "").strip()
                self.engine.observe_group_alias(gid, uid, bot, mid, self._message_authors.resolve(gid, parts))
        except Exception:
            logger.warning("[living_world] 被动群聊称呼观察失败，已跳过本条学习。")

    if hasattr(filter, "event_message_type") and hasattr(filter, "EventMessageType"):
        @filter.event_message_type(filter.EventMessageType.GROUP_MESSAGE, priority=205000)
        async def on_group_message(self, event: AstrMessageEvent):
            await self._observe_group_message(event)
    else:
        on_group_message = _observe_group_message

    # ================= 核心 LLM 请求钩子 =================

    @filter.on_llm_request(priority=-261000, desc="模型请求前刷新今日生态，并按会话范围注入动态世界背景、匹配的世界书和场景语气。")
    async def on_llm_request(self, event: AstrMessageEvent, req: ProviderRequest):
        try:
            if not self.engine.enabled:
                return
            msg = event.message_str or ""
            umo = event.unified_msg_origin
            if umo:
                self._last_umo = umo
            if msg:
                self._last_recent_msg = msg[:120]
            uid = str(event.get_sender_id() or "").strip()
            gid = str(event.get_group_id() or "").strip()
            is_group = bool(gid)
            incoming = getattr(event, "message_obj", None)
            raw = getattr(incoming, "raw_message", None)
            raw = raw if isinstance(raw, dict) else {}
            if is_group:
                parts = getattr(incoming, "message", None) or raw.get("message")
                if isinstance(parts, (list, tuple)):
                    bot = str(getattr(incoming, "self_id", None) or raw.get("self_id") or "").strip()
                    mid = str(getattr(incoming, "message_id", None) or raw.get("message_id") or "").strip()
                    try:
                        self.engine.observe_group_alias(gid, uid, bot, mid, parts)
                    except Exception:
                        logger.warning("[living_world] 群聊称呼观察失败，已跳过本条学习。")
            sender = raw.get("sender")
            sender = sender if isinstance(sender, dict) else {}
            member = getattr(incoming, "sender", None)
            sender_name = await _event_str(event, "get_sender_name")
            nickname = next(
                (name for value in (
                    sender.get("card"), getattr(member, "card", ""), sender.get("nickname"),
                    sender_name, getattr(member, "nickname", ""),
                ) if (name := str(value or "").strip()) and name != uid),
                "",
            )
            group_name = (
                str(getattr(incoming, "group_name", "") or raw.get("group_name") or "").strip()
                if is_group
                else ""
            )
            contexts = getattr(req, "contexts", None) or []

            raw_prompt = getattr(req, "prompt", None)
            cur_prompt = raw_prompt if isinstance(raw_prompt, str) else ""
            raw_system = getattr(req, "system_prompt", "")
            if raw_system is None:
                raw_system = ""
            elif not isinstance(raw_system, str):
                return

            memory_suggestions = await self._fetch_memory_suggestions(event, msg)

            await self._run_daily_refresh_if_needed(
                umo=umo,
                recent_msg=msg,
            )

            if not nickname and is_group:
                peer = (self.companion_relationship_data(user_id=uid) or {}).get(uid, {})
                nickname = peer.get("last_nickname", "")
            preferred_address_locked = bool(getattr(req, "_private_companion_preferred_address_locked", False))
            preferred_address = "" if is_group and not preferred_address_locked else str(getattr(req, "_private_companion_preferred_address", "") or "").strip()
            append_text = self.engine.process_llm_request(
                session_id=umo,
                user_id=uid,
                group_id=gid,
                is_group=is_group,
                current_msg=msg,
                contexts=contexts,
                system_prompt=raw_system,
                prompt=cur_prompt,
                nickname=nickname,
                group_name=group_name,
                companion_linked=self.companion_relationship_linked(),
                preferred_address=preferred_address,
                preferred_address_locked=preferred_address_locked,
            )
            if memory_suggestions:
                suggestion_lines = "\n".join(
                    f"- {item['text']}（引用 {item['ref']}）" for item in memory_suggestions
                )
                append_text += (
                    "\n\n[当前私聊的严格会话记忆建议，仅供本轮参考；不要将其写入世界状态或日程种子。]\n"
                    f"{suggestion_lines}"
                )
            if not append_text:
                return
            if hasattr(req, "extra_user_content_parts"):
                from astrbot.core.agent.message import TextPart

                marker = "\u2063living_world_context\u2063"
                append_text = append_text + "\n" + marker
                parts = req.extra_user_content_parts
                prior_index = next((index for index, item in enumerate(parts)
                                    if getattr(item, "_living_world_context", False)
                                    or marker in str(getattr(item, "text", ""))), None)
                part = TextPart(text=append_text)
                try:
                    part._living_world_context = True
                except Exception:
                    pass
                if callable(getattr(part, "make_as_temp", None)):
                    marked = part.make_as_temp()
                else:
                    marked = part.mark_as_temp()
                addition = part if marked is None else marked
                if prior_index is None:
                    parts.append(addition)
                else:
                    parts[prior_index] = addition
        except Exception as e:
            logger.error(f"[astrbot_plugin_living_world] on_llm_request 异常（已安全跳过防阻断）：{e}")

    # ================= 聊天改航线 LLM 工具 =================

    @filter.llm_tool(name="set_next_destination")
    async def llm_set_next_destination(
        self,
        event: AstrMessageEvent,
        city_name: str,
        reason: str = "",
        transport_mode: str = "",
    ) -> str:
        """Set or lock the next destination city on the world map when the primary user or admin discusses or agrees on where to go next.

        Args:
            city_name(string): Target destination city name on the world map.
            reason(string): Brief natural reason for heading to this city.
            transport_mode(string): Optional preferred transport mode name or id (e.g., rail, ferry, airship).
        """
        uid = str(event.get_sender_id() or "")
        if not self.engine.enabled or not self.engine._cfg_bool("travel_and_ecology", "enable_route_tool", True):
            return "行程决策工具当前未开启。"
        if not (self.engine.is_primary_user(uid) or event.is_admin()):
            return "只有核心绑定用户或管理员可以商定更改下一站目的地。"
        before_route = self.engine.get_readonly_state_snapshot().get("travel", {})
        before_destination = str(
            before_route.get("planned_next_city") or before_route.get("final_destination") or ""
        ) if isinstance(before_route, dict) else ""
        async with self._daily_advance_lock:
            fn = self.engine.set_next_destination
            try:
                sig = inspect.signature(fn)
                if "transport_mode" in sig.parameters:
                    ok, info = fn(city_name, reason=reason, transport_mode=transport_mode)
                else:
                    ok, info = fn(city_name, reason=reason)
            except (TypeError, ValueError):
                ok, info = fn(city_name, reason=reason)
        after_route = self.engine.get_readonly_state_snapshot().get("travel", {})
        after_destination = str(
            after_route.get("planned_next_city") or after_route.get("final_destination") or ""
        ) if isinstance(after_route, dict) else ""
        if ok and after_destination and after_destination != before_destination:
            await self._publish_world_memory_suggestion(event, city_name=city_name)
        return info

    # ================= 管理与调试指令 =================

    @filter.command("世界状态", desc="查看今日地点、行程、天气、饮食和在场人物。")
    async def cmd_world_status(self, event: AstrMessageEvent):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        if self.engine.enabled:
            await self._run_daily_refresh_if_needed(umo=event.unified_msg_origin)
        yield self._build_text_result(event, self.engine.format_status_report())

    @filter.command("世界关系", desc="管理员或核心绑定用户可在私聊中查看世界关系报告。")
    async def cmd_world_relationship(self, event: AstrMessageEvent):
        if event.get_group_id() or not (event.is_admin() or self.engine.is_primary_user(event.get_sender_id())):
            yield self._build_text_result(event, "关系报告仅管理员或核心绑定用户在私聊中可查看。")
            return
        yield self._build_text_result(event, self.engine.format_relationship_report())

    @filter.command("世界重抽", desc="重抽今日世界生态；加上「含航线」可同步推进一次行程。")
    async def cmd_world_reroll(self, event: AstrMessageEvent, mode: str = ""):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        advance = str(mode or "").strip() in {"航线", "含航线", "行程", "含行程"}
        async with self._daily_advance_lock:
            self.engine.ensure_today_state(force_reroll=True, advance_route=advance)
            state_ok, seed_ok = self.engine.last_save_status
        projection = self.refresh_companion_context()
        self.schedule_ai.request(self.engine.get_schedule_ready_snapshot(),
                                 companion_active=self.companion_owns_schedule(projection))
        tip = "（已同步推进一次行程路线）" if advance else "（保持当前所在城市与行程进度）"
        save_warn = ""
        if not state_ok:
            save_warn = "\n⚠️ 警告：世界状态存档写入失败，当前重抽仅在内存中生效。"
        elif not seed_ok:
            save_warn = "\n⚠️ 提示：世界状态已保存，但外部桥接日程种子暂未同步。"
        yield self._build_text_result(
            event,
            f"🎲 已重抽今日世界生态{tip}：{save_warn}\n\n{self.engine.format_status_report()}",
        )

    def _list_import_files(self) -> list[str]:
        try:
            return sorted(
                p.name
                for p in self.engine.imports_dir.iterdir()
                if p.suffix.lower() in (".json", ".yaml", ".yml")
                and p.is_file()
                and self.engine.resolve_safe_import_path(p.name) is not None
            )
        except OSError as exc:
            logger.warning(f"[living_world] 无法列出 imports 目录：{exc}")
            return []

    @filter.command("世界预设列表", desc="查看当前生效世界、条目统计及可导入文件。")
    async def cmd_world_presets(self, event: AstrMessageEvent):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        meta = self.engine.active_pack.get("pack_meta", {})
        wc = self.engine.active_pack.get("world_config", {})
        imports = self._list_import_files()
        msg = (
            f"📚 当前生效世界：{meta.get('name', '内置模板')}\n"
            f"- 住所房间：{len(wc.get('indoor_zones', []))} 个 | 城市节点：{len(wc.get('cities', []))} 座\n"
            f"- 人物字典：{len(self.engine.active_pack.get('characters_dict', []))} 条 | 世界书：{len(self.engine.active_pack.get('lore_entries', []))} 条\n"
            f"📂 imports 目录待导入文件：{', '.join(imports) if imports else '（空）'}\n"
            f"💡 把 json/yaml 放入 {self.engine.imports_dir} 后发送 `/导入世界包 文件名` 即可一键加载。"
        )
        yield self._build_text_result(event, msg)

    @filter.command("导入世界包", alias={"导入世界书"}, desc="导入完整世界包，或合并受支持的世界书和人物字典。")
    async def cmd_import_world_pack(self, event: AstrMessageEvent, filename: str = ""):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        raw_str = (event.message_str or "").lstrip()
        for command in ("/导入世界包", "/导入世界书", "导入世界包", "导入世界书"):
            if raw_str.startswith(command) and (len(raw_str) == len(command) or raw_str[len(command)].isspace()):
                raw_str = raw_str[len(command):].lstrip()
                break
        if raw_str.startswith(("{", "[")) or ("name:" in raw_str and "content:" in raw_str):
            ok, info = self.engine.import_from_text(raw_str)
            yield self._build_text_result(event, ("✅ " if ok else "❌ ") + info)
            return

        fname = str(filename or "").strip()
        if fname:
            target = self.engine.resolve_safe_import_path(fname)
            ok, info = self.engine.import_from_file(target)
            yield self._build_text_result(event, ("✅ " if ok else "❌ ") + info)
            return

        files = self._list_import_files()
        if len(files) == 1:
            target = self.engine.resolve_safe_import_path(files[0])
            ok, info = self.engine.import_from_file(target)
            yield self._build_text_result(event, ("✅ " if ok else "❌ ") + info)
            return

        yield self._build_text_result(
            event,
            f"请将 JSON/YAML 数据包放到目录：\n{self.engine.imports_dir}\n"
            f"然后发送：`/导入世界包 文件名`（当前目录文件：{', '.join(files) if files else '暂无'}）。",
        )

    @filter.command("导出世界包", alias={"导出世界书"}, desc="将当前生效的完整世界配置导出到插件数据目录的 imports 文件夹。")
    async def cmd_export_world_pack(self, event: AstrMessageEvent, filename: str = "living_world_export.json"):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        ok, res = self.engine.export_pack_file(filename)
        if ok:
            yield self._build_text_result(event, f"💾 已导出当前完整世界配置至：\n{res}")
        else:
            yield self._build_text_result(event, f"❌ {res}")

    @filter.command("世界测试", desc="按当前会话范围只读测试一段文字能否匹配世界书。")
    async def cmd_world_test(self, event: AstrMessageEvent, *, text: str = ""):
        if not self._has_permission(event):
            yield self._build_text_result(event, "该指令仅管理员或核心绑定用户可用。")
            return
        if not text:
            yield self._build_text_result(event, "用法：`/世界测试 一段模拟聊天的话`")
            return
        gid = str(event.get_group_id() or "")
        res = self.engine.test_match(
            text=text,
            user_id=str(event.get_sender_id() or ""),
            is_group=bool(gid),
            group_id=gid,
            session_id=str(event.unified_msg_origin or ""),
        )
        yield self._build_text_result(event, res)