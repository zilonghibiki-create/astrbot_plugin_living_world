# -*- coding: utf-8 -*-
from __future__ import annotations

import asyncio
import hashlib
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

from .daily_context_contract import validate_companion_context
from .engine import LivingWorldEngine, clean_ai_city_choice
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
        self._memory_suggestion_capabilities: dict[int, Any] = {}
        self._memory_suggestion_timeout: float = 1.5
        self.open_world_bridge = OpenWorldBridge(self.engine)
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
            if self.engine.enabled:
                await self._run_daily_refresh_if_needed(
                    umo=self._last_umo,
                    recent_msg=self._last_recent_msg,
                )
            self._daily_refresh_task = asyncio.create_task(self._daily_refresh_loop())

    async def terminate(self):
        async with self._lifecycle_lock:
            self._stopping = True
            await self._cancel_daily_refresh_task()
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

    def _active_companion_apis(self):
        candidates = []
        lookup = getattr(self.context, "get_registered_star", None)
        if callable(lookup):
            for name in ("astrbot_plugin_private_companion", "private_companion"):
                try:
                    candidates.append(lookup(name))
                except Exception:
                    continue
        lookup_all = getattr(self.context, "get_all_stars", None)
        if callable(lookup_all):
            try:
                candidates.extend(lookup_all() or [])
            except Exception:
                pass

        seen = set()
        for entry in candidates:
            if entry is None or not getattr(entry, "activated", True):
                continue
            instance = getattr(entry, "star_cls", entry)
            if instance is None or id(instance) in seen:
                continue
            seen.add(id(instance))
            api = getattr(instance, "extension_api", None)
            identify = getattr(api, "daily_context_identity", None)
            lifecycle = getattr(api, "bridge_lifecycle_status", None)
            if not callable(identify) or not callable(lifecycle):
                continue
            try:
                if lifecycle().get("active") is not True:
                    continue
                identity = identify()
                if (
                    isinstance(identity, dict)
                    and isinstance(identity.get("persona_scope_hash"), str)
                    and isinstance(identity.get("timezone"), str)
                ):
                    yield api, identity
            except Exception:
                continue

    def _get_active_companion_daily_context(self) -> dict[str, Any] | None:
        if not self.daily_context_bridge_enabled or not self.bridge_lifecycle_status()["active"]:
            return None
        for api, identity in self._active_companion_apis():
            try:
                scope = identity["persona_scope_hash"]
                sync = self.today_sync_enabled and identity.get("sync_today") is True
                if not sync and not self.engine._cfg_bool("companion_bridge", "enable_daily_context_bridge", False):
                    continue
                # Only pass the flag to a peer that advertises support and opted in.
                options = {"sync_today": True} if sync else {}
                projection = validate_companion_context(
                    api.get_daily_context_v1(persona_scope=scope, **options),
                    expected_scope=scope,
                    expected_timezone=identity["timezone"],
                )
                if projection is not None and bool(projection.get("sync_today")) == sync:
                    return projection
            except Exception:
                continue
        return None

    def refresh_companion_context(self) -> dict[str, Any] | None:
        return self._get_active_companion_daily_context()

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
                    getter = getattr(source, "get_memory_companion_bridge", None)
                    if not callable(getter):
                        getter = getattr(source, "get_active_bridge", None)
                    try:
                        api = getter() if callable(getter) else None
                    except Exception:
                        continue
                if api is None or id(api) in seen:
                    continue
                seen.add(id(api))
                try:
                    lifecycle = getattr(api, "bridge_lifecycle_status", None)
                    if callable(lifecycle) and lifecycle().get("active") is not True:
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

    def _memory_suggestion_capability(self, api: Any) -> Any:
        """Return the cached capability for one memory bridge, registering once."""
        cached = self._memory_suggestion_capabilities.get(id(api))
        if cached is not None:
            return cached
        register = getattr(api, "register_memory_suggestion_consumer", None)
        if not callable(register):
            return None
        try:
            capability = register(self)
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
        if binding["user_id"] != self.engine.primary_user_id:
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
        for api, _identity in self._active_memory_apis():
            directions = _identity.get("directions") or {}
            if not _identity.get("bridge_enabled") or not directions.get("memory_to_world"):
                continue
            capability = self._memory_suggestion_capability(api)
            if capability is None:
                continue
            getter = getattr(api, "get_memory_suggestions_v1", None)
            if not callable(getter):
                continue
            try:
                result = await asyncio.wait_for(
                    getter(event=event, query=query, top_k=3, consumer_capability=capability),
                    timeout=self._memory_suggestion_timeout,
                )
            except Exception:
                continue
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
        for api, _identity in self._active_memory_apis():
            directions = _identity.get("directions") or {}
            if not _identity.get("bridge_enabled") or not directions.get("world_to_memory"):
                continue
            capability = self._memory_suggestion_capability(api)
            submit = getattr(api, "submit_world_memory_suggestion_v1", None)
            if capability is None or not callable(submit):
                continue
            try:
                await asyncio.wait_for(
                    submit(event=event, suggestion=suggestion, consumer_capability=capability),
                    timeout=self._memory_suggestion_timeout,
                )
            except Exception:
                continue
            return

    def memory_suggestions_status(self) -> dict[str, Any]:
        """Describe bridge availability and directions without suggestion text."""
        status: dict[str, Any] = {
            "state": "not_detected",
            "version": 0,
            "bridge_enabled": False,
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
            effective = {
                "memory_to_world": bool(bridge_enabled and self.consume_memory_suggestions
                                        and directions.get("memory_to_world")
                                        and callable(getattr(api, "get_memory_suggestions_v1", None))),
                "world_to_memory": bool(bridge_enabled and self.publish_world_suggestions
                                        and directions.get("world_to_memory")
                                        and callable(getattr(api, "submit_world_memory_suggestion_v1", None))),
            }
            status.update({
                "state": "connected" if any(effective.values()) else "enabled" if bridge_enabled else "disabled",
                "version": int(identity.get("version") or 0),
                "bridge_enabled": bridge_enabled,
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
    ) -> None:
        async with self._daily_advance_lock:
            if self.engine.is_today_seed_ready():
                return
            effective_umo = umo or self._last_umo
            effective_msg = recent_msg or self._last_recent_msg
            await self._maybe_ai_select_next_city_locked(
                umo=effective_umo,
                recent_msg=effective_msg,
            )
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

    # ================= 核心 LLM 请求钩子 =================

    @filter.on_llm_request(desc="模型请求前刷新今日生态，并按会话范围注入动态世界背景、匹配的世界书和场景语气。")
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
            uid = str(event.get_sender_id() or "")
            gid = str(event.get_group_id() or "")
            is_group = bool(gid)
            nickname = group_name = ""
            if is_group:
                incoming = getattr(event, "message_obj", None)
                raw = getattr(incoming, "raw_message", None)
                raw = raw if isinstance(raw, dict) else {}
                sender = raw.get("sender")
                sender = sender if isinstance(sender, dict) else {}
                member = getattr(incoming, "sender", None)
                nickname = str(sender.get("card") or getattr(member, "nickname", "") or sender.get("nickname") or "").strip()
                group_name = str(getattr(incoming, "group_name", "") or raw.get("group_name") or "").strip()
            contexts = getattr(req, "contexts", None) or []

            raw_prompt = getattr(req, "prompt", None)
            prompt_writable = isinstance(raw_prompt, str)
            cur_prompt = raw_prompt if prompt_writable else ""
            raw_system = getattr(req, "system_prompt", "")
            if raw_system is not None and not isinstance(raw_system, str):
                return

            memory_suggestions = await self._fetch_memory_suggestions(event, msg)

            await self._run_daily_refresh_if_needed(
                umo=umo,
                recent_msg=msg,
            )

            if memory_suggestions:
                suggestion_lines = "\n".join(
                    f"- {item['text']}（引用 {item['ref']}）" for item in memory_suggestions
                )
                raw_system = (
                    f"{raw_system.rstrip()}\n\n"
                    "[当前私聊的严格会话记忆建议，仅供本轮参考；不要将其写入世界状态或日程种子。]\n"
                    f"{suggestion_lines}"
                ).strip()

            new_sys, new_prompt = self.engine.process_llm_request(
                session_id=umo,
                user_id=uid,
                group_id=gid,
                is_group=is_group,
                current_msg=msg,
                contexts=contexts,
                system_prompt=raw_system or "",
                prompt=cur_prompt,
                prompt_writable=prompt_writable,
                nickname=nickname,
                group_name=group_name,
            )
            req.system_prompt = new_sys
            if prompt_writable:
                try:
                    req.prompt = new_prompt
                except Exception:
                    base = cur_prompt.rstrip()
                    if new_prompt != cur_prompt and new_prompt.startswith(base):
                        extra = new_prompt[len(base):].strip()
                        if extra:
                            req.system_prompt = f"{new_sys.rstrip()}\n\n{extra}".strip()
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