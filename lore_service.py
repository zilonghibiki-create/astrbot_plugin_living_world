# -*- coding: utf-8 -*-
"""给TA的世界 · 扩展世界书独立服务模块：格式识别、安全转换、权限隔离、四阶段运行与只读诊断。"""
from __future__ import annotations

import copy
import hashlib
import json
import math
import random
import re
import time
import uuid
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from astrbot.api import logger

try:
    import yaml  # type: ignore
except Exception:
    yaml = None

try:
    import regex as _regex_mod  # type: ignore
except Exception:
    _regex_mod = None

_REGEX_META_RE = re.compile(r"[\^\$\.\*\+\?\{\}\[\]\\\|\(\)]")
_ST_REGEX_KEY_RE = re.compile(r"^/(.+)/([gimsuy]*)$")
_REDOS_SUSPECT_RE = re.compile(
    r"(?:"
    r"\([^)]*[+*][^)]*\)\s*[+*?{]"           # 嵌套量词如 (a+)+
    r"|\([^)]*\|[^)]*\)\s*[+*?{]"            # 含分支组加量词如 (a|aa)+
    r"|(?:\.\*|\.\+).*?(?:\.\*|\.\+)"        # 多重通配量词叠加
    r"|\\[1-9]"                              # 反向引用（易触发指数回溯）
    r"|\(\?(?:=|!|<=|<!)"                    # 前后瞻断言
    r"|\{\s*\d{3,}"                          # 超大重复次数下界
    r"|\{\s*\d+\s*,\s*\d{3,}"                # 超大重复次数上界
    r")"
)
_REGEX_TIMEOUT_SEC = 0.05
_SELF_INJECTED_HEADER_RE = re.compile(
    r"(?:\A|(?:\r?\n[ \t]*){2,})[ \t]*"
    r"(?:\[动态世界参考(?:[（(][^\r\n\]]*[）)])?\][ \t]*\r?\n(?=[ \t]*(?:-[ \t]|\[))"
    r"|【当前发言人身份锁定】[ \t]*\r?\n(?=[ \t]*(?:-[ \t]|当前发言人))"
    r"|\[当前私聊的严格会话记忆建议，仅供本轮参考；不要将其写入世界状态或日程种子。\][ \t]*\r?\n(?=[ \t]*-[ \t]))"
)

_YAML_EXT_STRONG_KEYS = frozenset({
    "keywords", "template", "scope", "duration", "cron", "times",
    "max_times", "holiday_filter", "holidays", "holiday", "admin_only",
})
_JSON_EXT_STRONG_KEYS = frozenset({
    "key", "keysecondary", "selectiveLogic", "uid", "disable",
    "useProbability", "depth", "scanDepth", "characterFilter",
    "excludeRecursion", "preventRecursion", "preventFurtherRecursion",
    "matchWholeWords", "caseSensitive", "comment", "order",
})
_ADMIN_SCOPE_TOKENS = frozenset({
    "admin", "admins", "administrator", "superuser", "owner", "管理员", "role:admin",
})
_VALID_IMPORT_FORMATS = frozenset({
    "auto", "living_world_pack", "zhalslar_229", "sillytavern", "characters_dict",
})
_VALID_CHAT_SCOPES = frozenset({"all", "private", "group"})
_VALID_SCOPE_MATCH_MODES = frozenset({"all", "any"})
_VALID_SELECTIVE_LOGICS = frozenset({"AND_ANY", "AND_ALL", "NOT_ANY", "NOT_ALL"})


def _safe_bool(value: Any, default: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        v = value.strip().lower()
        if v in {"1", "true", "yes", "on"}:
            return True
        if v in {"0", "false", "no", "off", ""}:
            return False
    if isinstance(value, (int, float)) and value in (0, 1):
        return bool(value)
    return default


def _safe_int(val: Any, default: int, min_v: int | None = None, max_v: int | None = None) -> int:
    try:
        if isinstance(val, bool):
            out = default
        else:
            out = int(val)
    except Exception:
        out = default
    if min_v is not None:
        out = max(min_v, out)
    if max_v is not None:
        out = min(max_v, out)
    return out


def _safe_float(val: Any, default: float, min_v: float | None = None, max_v: float | None = None) -> float:
    try:
        if isinstance(val, bool):
            out = default
        else:
            out = float(val)
    except (TypeError, ValueError, OverflowError):
        out = default
    if not math.isfinite(out):
        out = default
    if min_v is not None:
        out = max(min_v, out)
    if max_v is not None:
        out = min(max_v, out)
    return out


def _safe_str_list(val: Any) -> list[str]:
    if isinstance(val, list):
        return [str(x).strip() for x in val if str(x).strip()]
    if isinstance(val, str) and val.strip():
        return [x.strip() for x in re.split(r"[,，\r\n]+", val) if x.strip()]
    return []


def find_duplicate_str_key_collision(
    obj: Any,
    path: str = "root",
    _active: set[int] | None = None,
    _depth: int = 0,
) -> str | None:
    """检测数字键与字符串键冲突，并拦截循环引用的 YAML 别名与超深嵌套。"""
    if _depth > 64:
        return f"YAML/数据节点 {path} 嵌套层级过深（超过 64 层），已拒绝导入。"
    if _active is None:
        _active = set()
    if isinstance(obj, Mapping):
        oid = id(obj)
        if oid in _active:
            return f"YAML/数据节点 {path} 检测到循环引用别名，为防止解析崩溃已拒绝导入。"
        _active.add(oid)
        try:
            seen: dict[str, Any] = {}
            for k, v in obj.items():
                ks = str(k)
                if ks in seen and type(seen[ks]) is not type(k):
                    return f"YAML/数据节点 {path} 同时存在冲突键 {seen[ks]!r} 与 {k!r}，为防止覆盖丢失已拒绝导入。"
                seen[ks] = k
                sub = find_duplicate_str_key_collision(v, f"{path}.{ks}", _active, _depth + 1)
                if sub:
                    return sub
        finally:
            _active.discard(oid)
    elif isinstance(obj, (list, tuple)):
        oid = id(obj)
        if oid in _active:
            return f"YAML/数据节点 {path} 检测到循环引用别名，为防止解析崩溃已拒绝导入。"
        _active.add(oid)
        try:
            for idx, item in enumerate(obj):
                sub = find_duplicate_str_key_collision(item, f"{path}[{idx}]", _active, _depth + 1)
                if sub:
                    return sub
        finally:
            _active.discard(oid)
    return None


def sanitize_for_hash(obj: Any, _active: set[int] | None = None, _depth: int = 0) -> Any:
    """将任意嵌套映射的键统一转为字符串；遇到循环引用或超深嵌套抛出 ValueError。"""
    if _depth > 64:
        raise ValueError("数据结构嵌套层级过深（超过 64 层）")
    if _active is None:
        _active = set()
    if isinstance(obj, Mapping):
        oid = id(obj)
        if oid in _active:
            raise ValueError("检测到循环引用的 YAML 别名")
        _active.add(oid)
        try:
            return {str(k): sanitize_for_hash(v, _active, _depth + 1) for k, v in obj.items()}
        finally:
            _active.discard(oid)
    if isinstance(obj, (list, tuple)):
        oid = id(obj)
        if oid in _active:
            raise ValueError("检测到循环引用的 YAML 别名")
        _active.add(oid)
        try:
            return [sanitize_for_hash(v, _active, _depth + 1) for v in obj]
        finally:
            _active.discard(oid)
    if isinstance(obj, (set, frozenset)):
        oid = id(obj)
        if oid in _active:
            raise ValueError("检测到循环引用的 YAML 别名")
        _active.add(oid)
        try:
            return sorted((sanitize_for_hash(v, _active, _depth + 1) for v in obj), key=lambda x: str(x))
        finally:
            _active.discard(oid)
    return obj


def calc_content_hash(raw_text: str) -> str:
    norm = str(raw_text or "").removeprefix("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:24]


def build_preview_token(
    *,
    page_scope: str,
    target_key: str,
    filename_hint: str,
    resolved_format: str,
    content_hash: str,
    pack_version: str,
) -> str:
    """将页面范围、目标节点、文件名、识别格式、内容摘要与当前世界包版本整体绑定为唯一校验令牌。"""
    raw = "|".join([
        str(page_scope or "").strip(),
        str(target_key or "").strip(),
        Path(str(filename_hint or "")).name,
        str(resolved_format or "").strip(),
        str(content_hash or "").strip(),
        str(pack_version or "").strip(),
    ])
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]


def compile_keyword_pattern(
    kw: str,
    case_sensitive: bool = False,
    whole_word: bool = False,
    *,
    allow_regex: bool = False,
) -> Any | None:
    """关键词默认严格按原文匹配；仅显式 allow_regex=True 且环境已安装带超时保护的 regex 模块时才启用正则匹配。
    缺少 regex 依赖时停用正则匹配（返回 None），普通关键词匹配不受影响。
    """
    kw = str(kw or "").strip()
    if not kw:
        return None
    flags = 0 if case_sensitive else re.IGNORECASE
    if allow_regex:
        if _regex_mod is None:
            return None
        if len(kw) > 120 or _REDOS_SUSPECT_RE.search(kw):
            return None
        try:
            return _regex_mod.compile(kw, flags)
        except Exception:
            return None
    try:
        escaped = re.escape(kw)
        if whole_word or (kw.isascii() and len(kw) <= 4 and kw.isalnum()):
            return re.compile(rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])", flags)
        return re.compile(escaped, flags)
    except re.error:
        return None


def _safe_pattern_search(pat: Any, text: str, *, is_regex: bool = False) -> tuple[bool | None, str]:
    """三态关键词搜索：(True, '') 命中 / (False, '') 未命中 / (None, 'timeout'|'error'|'unavailable') 异常中止。"""
    if pat is None:
        return None, "invalid"
    if not text:
        return False, ""
    if is_regex:
        if _regex_mod is None or not isinstance(pat, _regex_mod.Pattern):
            return None, "unavailable"
        try:
            return bool(pat.search(text[:2500], timeout=_REGEX_TIMEOUT_SEC)), ""
        except TimeoutError:
            logger.warning("[living_world] 正则关键词匹配超时（>50ms），已安全中止")
            return None, "timeout"
        except Exception:
            return None, "error"
    try:
        return bool(pat.search(text)), ""
    except Exception:
        return None, "error"


def strip_injected_world_blocks(text: str) -> str:
    """仅剥离文本末尾由本插件自行注入的 [动态世界参考...] / 【当前发言人身份锁定】区块，防止误删用户聊天中字面提及该标签后的正文。"""
    s = str(text or "")
    if match := _SELF_INJECTED_HEADER_RE.search(s):
        s = s[:match.start()]
    return s.strip()


def is_active_holiday_filter(val: Any) -> bool:
    """标准 YAML 世界书中 holiday_filter='ignore'（或 none/all/false/空）表示不限节假日。"""
    if val is None or val is False:
        return False
    if val is True:
        return True
    ignore_vals = {"", "ignore", "none", "all", "off", "false", "0", "any", "不限", "无", "忽略"}
    if isinstance(val, str):
        return val.strip().lower() not in ignore_vals
    if isinstance(val, list):
        return any(str(x or "").strip().lower() not in ignore_vals for x in val)
    if isinstance(val, Mapping):
        return bool(val)
    return True


def has_explicit_scope(entry: Mapping[str, Any]) -> bool:
    return bool(
        _safe_str_list(entry.get("scope_users"))
        or _safe_str_list(entry.get("scope_groups"))
        or _safe_str_list(entry.get("scope_sessions"))
        or _safe_str_list(entry.get("scope_any"))
        or str(entry.get("chat_scope") or "all").strip().lower() != "all"
    )


def is_unverified_legacy_global(entry: Mapping[str, Any]) -> bool:
    """判定是否为来源和范围均不明、且未经人工确认的历史全局条目。"""
    if _safe_bool(entry.get("scope_verified"), False):
        return False
    if str(entry.get("source_format") or "").strip():
        return False
    if str(entry.get("source_id") or "").strip():
        return False
    if has_explicit_scope(entry):
        return False
    if _safe_bool(entry.get("scope_restricted_unmapped"), False):
        return False
    return True


def summarize_lore_scope(entry: Mapping[str, Any]) -> str:
    parts: list[str] = []
    if _safe_bool(entry.get("scope_restricted_unmapped"), False):
        parts.append("未映射权限锁")
    c_scope = str(entry.get("chat_scope") or "all").strip().lower()
    if c_scope == "group":
        parts.append("仅群聊")
    elif c_scope == "private":
        parts.append("仅私聊")
    elif c_scope not in _VALID_CHAT_SCOPES:
        parts.append(f"非法会话范围({c_scope})")
    u = _safe_str_list(entry.get("scope_users"))
    g = _safe_str_list(entry.get("scope_groups"))
    s = _safe_str_list(entry.get("scope_sessions"))
    a = _safe_str_list(entry.get("scope_any"))
    if u:
        parts.append(f"用户:{','.join(u[:3])}{'…' if len(u) > 3 else ''}")
    if g:
        parts.append(f"群:{','.join(g[:3])}{'…' if len(g) > 3 else ''}")
    if s:
        parts.append(f"会话:{len(s)}个")
    if a:
        parts.append(f"或匹配:{','.join(a[:3])}{'…' if len(a) > 3 else ''}")
    if not parts:
        return "待核对全局(已隔离)" if is_unverified_legacy_global(entry) else "全局"
    suffix = "(任一命中)" if str(entry.get("scope_match_mode") or "all").lower() == "any" else ""
    return "/".join(parts) + suffix


def validate_lore_entries(entries: Any) -> tuple[bool, str]:
    """严格校验世界书条目列表：拒绝非法 chat_scope / scope_match_mode 与重复条目 ID。"""
    if not isinstance(entries, list):
        return False, "lore_entries 必须是数组。"
    seen_ids: set[str] = set()
    for le in entries:
        if not isinstance(le, Mapping) or not isinstance(le.get("name"), str) or not le["name"].strip() or not isinstance(le.get("content"), str):
            return False, "lore_entries 有无效条目或缺少标题/正文，现有世界未修改。"
        nm = le["name"].strip()
        if "id" in le and le.get("id") is not None:
            lid = str(le.get("id") or "").strip()
            if not lid:
                return False, f"世界书条目「{nm}」存在空 ID，现有世界未修改。"
            if lid in seen_ids:
                return False, f"lore_entries 存在重复条目 ID「{lid}」，现有世界未修改。"
            seen_ids.add(lid)
        if "chat_scope" in le and le.get("chat_scope") is not None:
            cs = str(le.get("chat_scope")).strip().lower()
            if cs not in _VALID_CHAT_SCOPES:
                return False, f"世界书条目「{nm}」的 chat_scope 值「{le.get('chat_scope')}」不合法（仅允许 all / private / group），为防放宽权限已拒绝。"
        if "scope_match_mode" in le and le.get("scope_match_mode") is not None:
            sm = str(le.get("scope_match_mode")).strip().lower()
            if sm not in _VALID_SCOPE_MATCH_MODES:
                return False, f"世界书条目「{nm}」的 scope_match_mode 值「{le.get('scope_match_mode')}」不合法（仅允许 all / any），已拒绝。"
        if "selective_logic" in le and le.get("selective_logic") is not None and str(le.get("selective_logic")).strip() != "":
            sl_val = str(le.get("selective_logic")).strip().upper()
            if sl_val not in _VALID_SELECTIVE_LOGICS:
                return False, f"世界书条目「{nm}」的 selective_logic 值「{le.get('selective_logic')}」不合法（仅允许 AND_ANY / AND_ALL / NOT_ANY / NOT_ALL），为防静默篡改触发逻辑已拒绝。"
        if "scan_depth" in le and le.get("scan_depth") is not None and le.get("scan_depth") != "":
            raw_sd = le.get("scan_depth")
            if isinstance(raw_sd, bool):
                return False, f"世界书条目「{nm}」的 scan_depth 必须是非负整数，不能为布尔值。"
            try:
                sd_f = float(raw_sd)
                if not math.isfinite(sd_f) or not sd_f.is_integer() or int(sd_f) < 0:
                    raise ValueError("invalid scan_depth")
            except (TypeError, ValueError):
                return False, f"世界书条目「{nm}」的 scan_depth 值「{raw_sd}」不合法（必须为非负整数），已拒绝。"
    return True, ""


def normalize_lore_entries(raw_entries: Any) -> list[dict[str, Any]]:
    """归一化世界书条目：赋予稳定唯一 ID，允许同名并存，绝不静默放宽非法 chat_scope / selective_logic / scan_depth。"""
    if not isinstance(raw_entries, list):
        return []
    out: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    for idx, raw in enumerate(raw_entries):
        if not isinstance(raw, Mapping):
            continue
        name = str(raw.get("name") or "").strip()
        if not name or not isinstance(raw.get("content"), str):
            continue
        raw_id = str(raw.get("id") or "").strip()
        if not raw_id or raw_id in seen_ids:
            digest = hashlib.sha1(f"{name}|{idx}".encode("utf-8")).hexdigest()[:8]
            cand = f"lore_{idx + 1}_{digest}"
            suf = 2
            while cand in seen_ids:
                cand = f"lore_{idx + 1}_{digest}_{suf}"
                suf += 1
            raw_id = cand
        seen_ids.add(raw_id)

        restricted_unmapped = _safe_bool(raw.get("scope_restricted_unmapped"), False)
        extra_warns = list(_safe_str_list(raw.get("migration_warnings")))
        raw_constraints: dict[str, Any] = (
            copy.deepcopy(dict(raw["import_raw_constraints"]))
            if isinstance(raw.get("import_raw_constraints"), Mapping)
            else {}
        )
        force_disabled = False

        raw_logic = raw.get("selective_logic")
        if raw_logic is None or str(raw_logic).strip() == "":
            logic = "AND_ANY"
        else:
            cand_logic = str(raw_logic).strip().upper()
            if cand_logic in _VALID_SELECTIVE_LOGICS:
                logic = cand_logic
            else:
                logic = "AND_ANY"
                restricted_unmapped = True
                force_disabled = True
                raw_constraints["selective_logic"] = raw_logic
                extra_warns.append(f"原条目 selective_logic={raw_logic!r} 不合法，为防改变触发逻辑已加隔离锁并降级为禁用草稿")

        parsed_scan_depth: int | None = None
        if "scan_depth" in raw and raw.get("scan_depth") is not None and raw.get("scan_depth") != "":
            raw_sd = raw.get("scan_depth")
            sd_ok = False
            if not isinstance(raw_sd, bool):
                try:
                    sd_f = float(raw_sd)
                    if math.isfinite(sd_f) and sd_f.is_integer() and int(sd_f) >= 0:
                        parsed_scan_depth = min(200, int(sd_f))
                        sd_ok = True
                except (TypeError, ValueError):
                    sd_ok = False
            if not sd_ok:
                restricted_unmapped = True
                force_disabled = True
                raw_constraints["scan_depth"] = raw_sd
                extra_warns.append(f"原条目 scan_depth={raw_sd!r} 不合法，为防扩大触发范围已加隔离锁并降级为禁用草稿")

        raw_cs = str(raw.get("chat_scope") if raw.get("chat_scope") is not None else "all").strip().lower()
        if raw_cs not in _VALID_CHAT_SCOPES:
            c_scope = "all"
            restricted_unmapped = True
            force_disabled = True
            extra_warns.append(f"原条目 chat_scope={raw_cs!r} 不合法，为防放宽为全局已加隔离锁并禁用")
            enabled = False
        else:
            c_scope = raw_cs
            enabled = (not force_disabled) and _safe_bool(raw.get("enabled"), True) and not (
                _safe_bool(raw.get("disabled"), False) or _safe_bool(raw.get("disable"), False)
            )

        sm_raw = str(raw.get("scope_match_mode") or "all").strip().lower()
        sm_mode = sm_raw if sm_raw in _VALID_SCOPE_MATCH_MODES else "all"

        item_out: dict[str, Any] = {
            "id": raw_id,
            "name": name,
            "enabled": enabled,
            "constant": _safe_bool(raw.get("constant"), False),
            "keys": _safe_str_list(raw.get("keys")),
            "secondary_keys": _safe_str_list(raw.get("secondary_keys")),
            "selective_logic": logic,
            "priority": _safe_int(raw.get("priority"), 50),
            "probability": _safe_float(raw.get("probability"), 1.0, 0.0, 1.0),
            "duration_seconds": _safe_int(raw.get("duration_seconds"), 0, 0, 31_536_000),
            "cooldown_turns": _safe_int(raw.get("cooldown_turns"), 0, 0),
            "scope_users": list(dict.fromkeys(_safe_str_list(raw.get("scope_users")))),
            "scope_groups": list(dict.fromkeys(_safe_str_list(raw.get("scope_groups")))),
            "scope_sessions": list(dict.fromkeys(_safe_str_list(raw.get("scope_sessions")))),
            "scope_any": list(dict.fromkeys(_safe_str_list(raw.get("scope_any")))),
            "scope_match_mode": sm_mode,
            "scope_restricted_unmapped": restricted_unmapped,
            "chat_scope": c_scope,
            "use_regex": _safe_bool(raw.get("use_regex"), False),
            "case_sensitive": _safe_bool(raw.get("case_sensitive"), False),
            "whole_word": _safe_bool(raw.get("whole_word"), False),
            "exclude_recursion": _safe_bool(raw.get("exclude_recursion"), False),
            "prevent_recursion": _safe_bool(raw.get("prevent_recursion"), False),
            "content": str(raw.get("content") or ""),
        }
        if parsed_scan_depth is not None:
            item_out["scan_depth"] = parsed_scan_depth
        if "sticky_turns" in raw and raw.get("sticky_turns") is not None:
            item_out["sticky_turns"] = _safe_int(raw.get("sticky_turns"), 0, 0)
        if _safe_bool(raw.get("scope_verified"), False) and not force_disabled:
            item_out["scope_verified"] = True
        for opt_str_key in ("source_format", "source_book", "source_id", "migration_status"):
            val_s = str(raw.get(opt_str_key) or "").strip()
            if val_s:
                item_out[opt_str_key] = val_s
        if force_disabled:
            item_out["migration_status"] = "disabled_draft"
        if extra_warns:
            item_out["migration_warnings"] = list(dict.fromkeys(extra_warns))
        if raw_constraints:
            item_out["import_raw_constraints"] = raw_constraints
        out.append(item_out)
    return out


def parse_import_raw_text(raw_text: str, filename_hint: str = "") -> tuple[Any, str]:
    data: Any = None
    hint = str(filename_hint or "").strip().lower()
    text = str(raw_text or "").removeprefix("\ufeff")
    if not text.strip():
        return None, "文件内容为空或无法解码。"
    if hint.endswith(".json") or text.lstrip().startswith(("{", "[")):
        try:
            data = json.loads(text)
        except (ValueError, RecursionError) as exc:
            if hint.endswith(".json"):
                return None, f"JSON 解析失败：{exc}"
    if data is None and yaml is not None and not hint.endswith(".json"):
        try:
            data = yaml.safe_load(text)
        except Exception as e:
            return None, f"YAML 解析失败：{e}"
    if data is None:
        return None, "无法解析为有效的 JSON 或 YAML 格式。"
    try:
        dup_err = find_duplicate_str_key_collision(data)
        if dup_err:
            return None, dup_err
        return sanitize_for_hash(data), ""
    except (RecursionError, ValueError) as exc:
        return None, f"数据结构异常（可能存在循环引用或嵌套过深）：{exc}"


def extract_raw_entries_iter(data: Any) -> list[dict[str, Any]]:
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    if isinstance(data, dict) and "entries" in data:
        raw_entries = data.get("entries")
        if isinstance(raw_entries, dict):
            return [x for x in raw_entries.values() if isinstance(x, dict)]
        if isinstance(raw_entries, list):
            return [x for x in raw_entries if isinstance(x, dict)]
    return []


def detect_import_format(data: Any, filename_hint: str = "") -> dict[str, Any]:
    """区分完整世界包、标准 YAML 扩展世界书、标准 JSON 扩展世界书与人物快查字典。"""
    if isinstance(data, dict) and "world_config" in data:
        return {
            "format": "living_world_pack",
            "confidence": "high",
            "candidates": ["living_world_pack"],
            "reason": "检测到 world_config 节点，识别为完整世界包。",
        }
    if isinstance(data, dict) and "characters_dict" in data and "entries" not in data and "page_scope" not in data:
        return {
            "format": "characters_dict",
            "confidence": "high",
            "candidates": ["characters_dict"],
            "reason": "检测到 characters_dict 节点，识别为人物快查字典。",
        }
    if isinstance(data, list):
        dict_items = [x for x in data if isinstance(x, dict)]
        if not dict_items:
            return {"format": "unknown", "confidence": "unknown", "candidates": [], "reason": "顶层列表为空或不含有效对象条目。"}
        if all("desc" in item and "content" not in item for item in dict_items):
            return {"format": "characters_dict", "confidence": "high", "candidates": ["characters_dict"], "reason": "顶层列表仅含 desc 且无 content，识别为人物快查字典。"}
    if (isinstance(data, dict) and "entries" in data) or isinstance(data, list):
        items = extract_raw_entries_iter(data)
        if not items:
            return {
                "format": "ambiguous",
                "confidence": "ambiguous",
                "candidates": ["zhalslar_229", "sillytavern"],
                "reason": "条目列表为空，无法自动区分标准 YAML 与标准 JSON 扩展世界书格式，请手动选择。",
            }
        yaml_hits = sum(1 for item in items if set(item.keys()) & _YAML_EXT_STRONG_KEYS)
        json_hits = sum(1 for item in items if set(item.keys()) & _JSON_EXT_STRONG_KEYS)
        if yaml_hits > 0 and json_hits == 0:
            return {"format": "zhalslar_229", "confidence": "high", "candidates": ["zhalslar_229"], "reason": f"检测到 {yaml_hits} 条标准 YAML 扩展世界书特征字段。"}
        if json_hits > 0 and yaml_hits == 0:
            return {"format": "sillytavern", "confidence": "high", "candidates": ["sillytavern"], "reason": f"检测到 {json_hits} 条标准 JSON 扩展世界书特征字段。"}
        if yaml_hits > 0 and json_hits > 0:
            return {"format": "ambiguous", "confidence": "ambiguous", "candidates": ["zhalslar_229", "sillytavern"], "reason": f"同时检测到两类扩展世界书特征字段（YAML:{yaml_hits} / JSON:{json_hits}），请手动选择解析格式。"}
        return {"format": "ambiguous", "confidence": "ambiguous", "candidates": ["zhalslar_229", "sillytavern"], "reason": "条目不含可区分的特征字段，无法自动判断，请手动选择格式。"}
    return {"format": "unknown", "confidence": "unknown", "candidates": ["living_world_pack", "zhalslar_229", "sillytavern", "characters_dict"], "reason": "未识别的数据结构，请手动选择格式或核对文件内容。"}


def convert_zhalslar_229_entry(item: Mapping[str, Any], idx: int, *, source_book: str = "") -> dict[str, Any]:
    """转换标准 YAML 扩展世界书条目。"""
    name = str(item.get("name") or item.get("title") or "").strip()
    content = str(item.get("content") or "").strip()
    raw_sid = item.get("id") if item.get("id") is not None else item.get("entry_id")
    source_id = str(raw_sid).strip() if raw_sid is not None and str(raw_sid).strip() != "" else ""
    enabled_before = _safe_bool(item.get("enabled"), True) and not (
        _safe_bool(item.get("disabled"), False) or _safe_bool(item.get("disable"), False)
    )
    if not name or not content:
        return {
            "action": "skip",
            "entry": None,
            "name": name or f"(第 {idx + 1} 条)",
            "source_id": source_id,
            "enabled_before": enabled_before,
            "enabled_after": False,
            "warnings": ["缺少标题 (name) 或正文 (content)，已跳过"],
        }

    warnings: list[str] = []
    force_disable_reasons: list[str] = []
    unmapped_constraints: dict[str, Any] = {}
    scope_restricted_unmapped = False

    tmpl = str(item.get("template") or "default").strip().lower()
    chat_scope = "all"
    is_constant = False
    if tmpl in {"", "default", "common", "normal"}:
        pass
    elif tmpl in {"resident", "always", "constant"}:
        is_constant = True
    elif tmpl == "group":
        chat_scope = "group"
    elif tmpl == "private":
        chat_scope = "private"
    elif tmpl in _ADMIN_SCOPE_TOKENS:
        unmapped_constraints["template"] = tmpl
        scope_restricted_unmapped = True
        force_disable_reasons.append(f"原条目模板为 {tmpl}（管理员专用），现有运行环境无法准确校验管理员权限，已降级为禁用草稿")
    elif tmpl in {"schedule", "cron", "holiday", "timer"}:
        unmapped_constraints["template"] = tmpl
        force_disable_reasons.append(f"原条目模板为 {tmpl}（定时/节假日类型），现有引擎不支持，已降级为禁用草稿")
    else:
        unmapped_constraints["template"] = tmpl
        force_disable_reasons.append(f"原条目包含未识别模板 template={tmpl}，为防放宽触发已降级为禁用草稿")

    if _safe_bool(item.get("admin_only"), False) or _safe_bool(item.get("require_admin"), False) or str(item.get("role") or "").strip().lower() in _ADMIN_SCOPE_TOKENS:
        unmapped_constraints["admin_only"] = True
        scope_restricted_unmapped = True
        force_disable_reasons.append("原条目包含管理员权限限制，现有运行环境无法准确校验，已降级为禁用草稿")

    for ck in ("cron", "schedule", "cron_expr"):
        raw_cron = item.get(ck)
        if raw_cron is None or raw_cron is False:
            continue
        if isinstance(raw_cron, str):
            if raw_cron.strip().lower() not in {"", "none", "ignore", "off", "false"}:
                unmapped_constraints[ck] = raw_cron.strip()
                force_disable_reasons.append(f"包含定时规则 {ck} ({raw_cron.strip()})，为防变成普通触发已降级为禁用草稿")
        elif isinstance(raw_cron, list):
            if any(str(x).strip() for x in raw_cron):
                unmapped_constraints[ck] = raw_cron
                force_disable_reasons.append(f"包含定时规则列表 {ck}，已降级为禁用草稿")
        elif isinstance(raw_cron, Mapping):
            if bool(raw_cron):
                unmapped_constraints[ck] = dict(raw_cron)
                force_disable_reasons.append(f"包含定时规则对象 {ck}，已降级为禁用草稿")
        else:
            unmapped_constraints[ck] = raw_cron
            force_disable_reasons.append(f"包含未支持的定时规则 {ck}={raw_cron}，已降级为禁用草稿")

    raw_times = item.get("times") if item.get("times") is not None else item.get("max_times")
    if raw_times is not None and raw_times != "":
        if isinstance(raw_times, bool):
            if raw_times:
                unmapped_constraints["times"] = raw_times
                force_disable_reasons.append("包含无效 times 限制值，已降级为禁用草稿")
        else:
            try:
                t_int = int(raw_times)
                if t_int > 0:
                    unmapped_constraints["times"] = t_int
                    force_disable_reasons.append(f"包含触发次数上限 times={t_int}，为防无限触发已降级为禁用草稿")
            except (TypeError, ValueError):
                unmapped_constraints["times"] = raw_times
                force_disable_reasons.append(f"包含无法解析的次数限制 times={raw_times}，已降级为禁用草稿")

    for cd_key in ("cooldown_seconds", "cooldown"):
        raw_cd = item.get(cd_key)
        if raw_cd is None or raw_cd is False or raw_cd == "":
            continue
        if isinstance(raw_cd, bool):
            unmapped_constraints[cd_key] = raw_cd
            force_disable_reasons.append(f"包含无法转换的冷却字段 {cd_key}={raw_cd}，已降级为禁用草稿")
        else:
            try:
                cd_num = float(raw_cd)
                if not math.isfinite(cd_num) or cd_num > 0:
                    unmapped_constraints[cd_key] = raw_cd
                    force_disable_reasons.append(f"包含按秒冷却限制 {cd_key}={raw_cd}，现有引擎按轮数冷却，为防连续触发已降级为禁用草稿")
            except (TypeError, ValueError):
                unmapped_constraints[cd_key] = raw_cd
                force_disable_reasons.append(f"包含无法解析的冷却限制 {cd_key}={raw_cd}，已降级为禁用草稿")

    for hk in ("holiday_filter", "holidays", "holiday"):
        if hk in item and is_active_holiday_filter(item.get(hk)):
            unmapped_constraints[hk] = item.get(hk)
            force_disable_reasons.append(f"包含节假日限制 {hk}={item.get(hk)}，为防平日误触发已降级为禁用草稿")

    for tw_key in ("start_time", "end_time", "valid_from", "valid_until", "expire_at", "time_range", "date_range"):
        tw_val = item.get(tw_key)
        if tw_val is not None and tw_val is not False and str(tw_val).strip() != "" and tw_val != [] and tw_val != {}:
            unmapped_constraints[tw_key] = tw_val
            force_disable_reasons.append(f"包含时间窗口限制 {tw_key}={tw_val}，为防提前或过期触发已降级为禁用草稿")

    scope_users: list[str] = []
    scope_groups: list[str] = []
    scope_sessions: list[str] = []
    scope_any: list[str] = []
    scope_match_mode = "all"

    raw_scope = item.get("scope")
    if raw_scope is not None and raw_scope != "" and raw_scope != []:
        if isinstance(raw_scope, Mapping):
            unmapped_constraints["scope"] = dict(raw_scope)
            scope_restricted_unmapped = True
            force_disable_reasons.append("原条目 scope 为复杂字典结构，无法安全自动映射，已降级为禁用草稿")
        else:
            tokens = [str(x).strip() for x in raw_scope if str(x).strip()] if isinstance(raw_scope, list) else [x.strip() for x in re.split(r"[,，\r\n]+", str(raw_scope)) if x.strip()]
            if len(tokens) == 1 and tokens[0].lower() in {"all", "*", "global", "any"}:
                tokens = []
            if tokens:
                scope_match_mode = "any"
                has_admin_tok = False
                invalid_prefix_toks: list[str] = []
                for tok in tokens:
                    low = tok.lower()
                    if low in _ADMIN_SCOPE_TOKENS or low.startswith("admin:"):
                        has_admin_tok = True
                        unmapped_constraints.setdefault("scope_admin", []).append(tok)
                    elif low.startswith(("user:", "uid:", "private:")):
                        val = tok.split(":", 1)[1].strip()
                        if val:
                            scope_users.append(val)
                        else:
                            invalid_prefix_toks.append(tok)
                    elif low.startswith(("group:", "gid:")):
                        val = tok.split(":", 1)[1].strip()
                        if val:
                            scope_groups.append(val)
                        else:
                            invalid_prefix_toks.append(tok)
                    elif low.startswith(("session:", "umo:", "conv:", "conversation:")):
                        val = tok.split(":", 1)[1].strip()
                        if val:
                            scope_sessions.append(val)
                        else:
                            invalid_prefix_toks.append(tok)
                    elif ":" in tok:
                        scope_sessions.append(tok)
                    else:
                        if tmpl == "group":
                            scope_groups.append(tok)
                        elif tmpl == "private":
                            scope_users.append(tok)
                        else:
                            scope_any.append(tok)
                if has_admin_tok:
                    scope_restricted_unmapped = True
                    force_disable_reasons.append("原条目 scope 包含管理员(admin)限制，现有运行环境无法准确校验，已降级为禁用草稿")
                if invalid_prefix_toks:
                    scope_restricted_unmapped = True
                    unmapped_constraints["scope_invalid"] = invalid_prefix_toks
                    force_disable_reasons.append(f"原条目 scope 包含空目标前缀项（{', '.join(invalid_prefix_toks)}），已降级为禁用草稿")
                if not has_admin_tok and not invalid_prefix_toks and not (scope_users or scope_groups or scope_sessions or scope_any):
                    scope_restricted_unmapped = True
                    unmapped_constraints["scope"] = raw_scope
                    force_disable_reasons.append("原条目 scope 含非空限制但未能解析出有效目标，已降级为禁用草稿")

    raw_dur = item.get("duration")
    duration_sec = _safe_int(raw_dur, 0, 0, 31_536_000)
    if raw_dur is not None and duration_sec == 0 and not is_constant:
        warnings.append("源条目显式 duration=0（不按时间过期）；本版保守设为 duration_seconds=0、sticky_turns=0")

    raw_prob = item.get("probability")
    if raw_prob is None or raw_prob == "":
        prob = 1.0
    else:
        pf = _safe_float(raw_prob, 1.0, 0.0, 100.0)
        prob = round(pf / 100.0, 4) if pf > 1.0 else round(pf, 4)

    keys_list = _safe_str_list(item.get("keywords"))
    if any(_REGEX_META_RE.search(k) for k in keys_list):
        warnings.append("部分关键词含特殊符号或正则字符，已默认按原文匹配（use_regex=false）保留；如需正则请手动勾选启用")

    case_sensitive = _safe_bool(item.get("case_sensitive") if "case_sensitive" in item else item.get("caseSensitive"), False)
    whole_word = _safe_bool(item.get("whole_word") if "whole_word" in item else item.get("matchWholeWords"), False)

    if not enabled_before:
        warnings.insert(0, "原条目处于禁用状态，已保持禁用")
    warnings.extend(force_disable_reasons)

    if force_disable_reasons:
        enabled_after = False
        action = "disable_draft"
        mig_status = "disabled_draft"
    else:
        enabled_after = enabled_before
        action = "convert"
        mig_status = "converted"

    entry_id = f"lore_yaml_{hashlib.sha1(f'{source_book}|{source_id}|{name}|{idx}'.encode('utf-8')).hexdigest()[:10]}"
    out: dict[str, Any] = {
        "id": entry_id,
        "name": name,
        "enabled": enabled_after,
        "constant": is_constant,
        "keys": keys_list,
        "secondary_keys": [],
        "selective_logic": "AND_ANY",
        "priority": _safe_int(item.get("priority"), 50),
        "probability": prob,
        "sticky_turns": 0,
        "duration_seconds": duration_sec,
        "cooldown_turns": 0,
        "scope_users": list(dict.fromkeys(scope_users)),
        "scope_groups": list(dict.fromkeys(scope_groups)),
        "scope_sessions": list(dict.fromkeys(scope_sessions)),
        "scope_any": list(dict.fromkeys(scope_any)),
        "scope_match_mode": scope_match_mode,
        "scope_restricted_unmapped": scope_restricted_unmapped,
        "scope_verified": not scope_restricted_unmapped,
        "chat_scope": chat_scope,
        "use_regex": False,
        "case_sensitive": case_sensitive,
        "whole_word": whole_word,
        "exclude_recursion": False,
        "prevent_recursion": False,
        "content": content,
        "source_format": "zhalslar_229",
        "migration_status": mig_status,
    }
    if source_book:
        out["source_book"] = source_book
    if source_id:
        out["source_id"] = source_id
    if warnings:
        out["migration_warnings"] = list(dict.fromkeys(warnings))
    if unmapped_constraints:
        out["import_raw_constraints"] = unmapped_constraints
    return {
        "action": action,
        "entry": out,
        "name": name,
        "source_id": source_id,
        "enabled_before": enabled_before,
        "enabled_after": enabled_after,
        "warnings": list(dict.fromkeys(warnings)),
    }


def convert_st_entry(item: Mapping[str, Any], idx: int, *, source_book: str = "") -> dict[str, Any]:
    """转换标准 JSON 扩展世界书条目。"""
    raw_uid = item.get("uid") if item.get("uid") is not None else item.get("id")
    source_id = str(raw_uid).strip() if raw_uid is not None and str(raw_uid).strip() != "" else ""
    content = str(item.get("content") or "").strip()
    name = str(item.get("comment") or item.get("name") or f"entry_{source_id or idx + 1}").strip()
    disabled_in = _safe_bool(item.get("disable"), False) or _safe_bool(item.get("disabled"), False)
    enabled_before = not disabled_in
    if not content:
        return {
            "action": "skip",
            "entry": None,
            "name": name,
            "source_id": source_id,
            "enabled_before": enabled_before,
            "enabled_after": False,
            "warnings": ["缺少正文 (content)，已跳过"],
        }

    warnings: list[str] = []
    force_disable_reasons: list[str] = []
    unmapped_constraints: dict[str, Any] = {}

    use_prob = _safe_bool(item.get("useProbability"), True) if "useProbability" in item else True
    if not use_prob:
        prob = 1.0
    else:
        raw_prob = item.get("probability")
        prob = 1.0 if (raw_prob is None or raw_prob == "") else round(_safe_float(raw_prob, 100.0, 0.0, 100.0) / 100.0, 4)

    delay_val = _safe_int(item.get("delay"), 0, 0)
    if delay_val > 0:
        unmapped_constraints["delay"] = delay_val
        force_disable_reasons.append(f"条目含延迟触发 delay={delay_val}，为防提前触发已降级为禁用草稿")

    char_filter = item.get("characterFilter")
    if isinstance(char_filter, Mapping) and (_safe_str_list(char_filter.get("names")) or _safe_str_list(char_filter.get("tags"))):
        unmapped_constraints["characterFilter"] = dict(char_filter)
        force_disable_reasons.append("条目含角色卡限定 characterFilter，为防放宽已降级为禁用草稿")

    triggers = _safe_str_list(item.get("triggers"))
    if triggers:
        unmapped_constraints["triggers"] = triggers
        force_disable_reasons.append(f"条目含特定触发限制 triggers={','.join(triggers)}，为防误触发已降级为禁用草稿")

    # 1) 严格处理单条扫描深度 scanDepth（真实保留并在运行管线生效；非法值降级为禁用草稿）
    parsed_scan_depth: int | None = None
    raw_scan_depth = item.get("scanDepth") if "scanDepth" in item else item.get("scan_depth")
    if raw_scan_depth is not None and raw_scan_depth != "":
        sd_ok = False
        if not isinstance(raw_scan_depth, bool):
            try:
                sd_f = float(raw_scan_depth)
                if math.isfinite(sd_f) and sd_f.is_integer() and int(sd_f) >= 0:
                    parsed_scan_depth = min(200, int(sd_f))
                    sd_ok = True
            except (TypeError, ValueError):
                sd_ok = False
        if sd_ok and parsed_scan_depth is not None:
            warnings.append(f"已保留单条扫描深度限制 scan_depth={parsed_scan_depth}（运行时仅扫描对应深度消息）")
        else:
            unmapped_constraints["scanDepth"] = raw_scan_depth
            force_disable_reasons.append(f"条目含无法解析的扫描深度 scanDepth={raw_scan_depth!r}，为防扩大触发范围已降级为禁用草稿")

    # 2) 识别并保守处理按聊天深度插队 depth（未指定非深度 position 或明确 position=4/at_depth/in_chat 时降级为禁用草稿）
    raw_depth = item.get("depth")
    if raw_depth is not None and raw_depth != "":
        raw_pos = item.get("position")
        pos_str = str(raw_pos).strip().lower() if raw_pos is not None else ""
        is_depth_active = (raw_pos is None or pos_str == "" or pos_str in {"4", "at_depth", "in_chat", "depth"})
        d_ok = False
        d_int = 0
        if not isinstance(raw_depth, bool):
            try:
                df = float(raw_depth)
                if math.isfinite(df) and df.is_integer() and int(df) >= 0:
                    d_int = int(df)
                    d_ok = True
            except (TypeError, ValueError):
                d_ok = False
        if not d_ok:
            unmapped_constraints["depth"] = raw_depth
            force_disable_reasons.append(f"条目含非法深度字段 depth={raw_depth!r}，为防误触发已降级为禁用草稿")
        elif is_depth_active:
            unmapped_constraints["depth"] = d_int
            if raw_pos is not None and pos_str != "":
                unmapped_constraints["position"] = raw_pos
            force_disable_reasons.append(f"条目指定按聊天深度插入 depth={d_int}，当前引擎统一于末尾背景段注入，为防改变注入层级已降级为禁用草稿")
        elif d_int != 4:
            warnings.append(f"源条目附带非生效 depth={d_int}（因 position={raw_pos} 非按深度模式，已按常规背景条目转换）")

    # 3) 严格校验 selectiveLogic：绝不将非法值静默改成 AND_ANY
    logic_map = {0: "AND_ANY", 1: "NOT_ALL", 2: "NOT_ANY", 3: "AND_ALL"}
    raw_logic = item.get("selectiveLogic")
    sel_logic = "AND_ANY"
    if raw_logic is None or raw_logic == "":
        sel_logic = "AND_ANY"
    elif isinstance(raw_logic, str):
        up_logic = raw_logic.strip().upper()
        if up_logic in _VALID_SELECTIVE_LOGICS:
            sel_logic = up_logic
        elif up_logic.isdigit() and int(up_logic) in logic_map:
            sel_logic = logic_map[int(up_logic)]
        else:
            unmapped_constraints["selectiveLogic"] = raw_logic
            force_disable_reasons.append(f"条目含无法识别的次级匹配逻辑 selectiveLogic={raw_logic!r}，为防改变触发逻辑已降级为禁用草稿")
    elif not isinstance(raw_logic, bool) and isinstance(raw_logic, (int, float)) and math.isfinite(float(raw_logic)) and float(raw_logic).is_integer() and int(raw_logic) in logic_map:
        sel_logic = logic_map[int(raw_logic)]
    else:
        unmapped_constraints["selectiveLogic"] = raw_logic
        force_disable_reasons.append(f"条目含无效的次级匹配逻辑 selectiveLogic={raw_logic!r}，为防改变触发逻辑已降级为禁用草稿")

    sticky_turns = _safe_int(item.get("sticky"), 0, 0) if item.get("sticky") is not None else 0
    keys_list = _safe_str_list(item.get("key"))
    sec_keys_list = _safe_str_list(item.get("keysecondary"))
    st_regex_keys = [k for k in (keys_list + sec_keys_list) if _ST_REGEX_KEY_RE.match(k)]
    if st_regex_keys:
        unmapped_constraints["regex_keys"] = st_regex_keys
        force_disable_reasons.append(
            f"条目包含标准 JSON 世界书正则关键词语法（{', '.join(st_regex_keys[:3])}{'…' if len(st_regex_keys) > 3 else ''}），"
            "当前引擎默认按字面匹配且不支持自动转换 JS 正则标志，为防改变触发语义已降级为禁用草稿；请核对改写或手动启用正则"
        )
    elif any(_REGEX_META_RE.search(k) for k in (keys_list + sec_keys_list)):
        warnings.append("部分关键词含特殊符号，已默认按原文匹配（use_regex=false）保留；如需正则请手动勾选启用")

    if disabled_in:
        warnings.insert(0, "原条目已禁用，已保持禁用")
    warnings.extend(force_disable_reasons)

    if force_disable_reasons:
        enabled_after = False
        action = "disable_draft"
        mig_status = "disabled_draft"
    else:
        enabled_after = enabled_before
        action = "convert"
        mig_status = "converted"

    entry_id = f"lore_json_{hashlib.sha1(f'{source_book}|{source_id}|{name}|{idx}'.encode('utf-8')).hexdigest()[:10]}"
    out: dict[str, Any] = {
        "id": entry_id,
        "name": name,
        "enabled": enabled_after,
        "constant": _safe_bool(item.get("constant"), False),
        "keys": keys_list,
        "secondary_keys": _safe_str_list(item.get("keysecondary")),
        "selective_logic": sel_logic,
        "priority": _safe_int(item.get("order"), 50),
        "probability": prob,
        "sticky_turns": sticky_turns,
        "duration_seconds": 0,
        "cooldown_turns": _safe_int(item.get("cooldown"), 0, 0),
        "scope_users": [],
        "scope_groups": [],
        "scope_sessions": [],
        "scope_any": [],
        "scope_match_mode": "all",
        "scope_restricted_unmapped": bool(force_disable_reasons),
        "scope_verified": not bool(force_disable_reasons),
        "chat_scope": "all",
        "use_regex": False,
        "case_sensitive": _safe_bool(item.get("caseSensitive"), False),
        "whole_word": _safe_bool(item.get("matchWholeWords"), False),
        "exclude_recursion": _safe_bool(item.get("excludeRecursion"), False),
        "prevent_recursion": _safe_bool(item.get("preventFurtherRecursion"), False) or _safe_bool(item.get("preventRecursion"), False),
        "content": content,
        "source_format": "sillytavern",
        "migration_status": mig_status,
    }
    if parsed_scan_depth is not None:
        out["scan_depth"] = parsed_scan_depth
    if source_book:
        out["source_book"] = source_book
    if source_id:
        out["source_id"] = source_id
    if warnings:
        out["migration_warnings"] = list(dict.fromkeys(warnings))
    if unmapped_constraints:
        out["import_raw_constraints"] = unmapped_constraints
    return {
        "action": action,
        "entry": out,
        "name": name,
        "source_id": source_id,
        "enabled_before": enabled_before,
        "enabled_after": enabled_after,
        "warnings": list(dict.fromkeys(warnings)),
    }


def plan_worldbook_import(
    data: Any,
    existing_entries: list[dict[str, Any]],
    *,
    fmt: str,
    filename_hint: str = "",
) -> dict[str, Any]:
    """预览与实际合并共用同一套合并计划：同书重复 source_id 绝不静默覆盖，预览数与最终写入数完全一致。"""
    source_book = Path(filename_hint).name if filename_hint else ""
    raw_items = extract_raw_entries_iter(data)

    existing_by_source: dict[tuple[str, str, str], int] = {}
    existing_by_name: dict[str, list[dict[str, Any]]] = {}
    for i, ex in enumerate(existing_entries):
        if not isinstance(ex, dict):
            continue
        ex_nm = str(ex.get("name") or "").strip()
        if ex_nm:
            existing_by_name.setdefault(ex_nm, []).append(ex)
        ex_sf = str(ex.get("source_format") or "").strip()
        ex_sb = str(ex.get("source_book") or "").strip()
        ex_sid = str(ex.get("source_id") or "").strip()
        if ex_sf and ex_sb and ex_sid and (ex_sf, ex_sb, ex_sid) not in existing_by_source:
            existing_by_source[(ex_sf, ex_sb, ex_sid)] = i

    batch_seen_sids: set[str] = set()
    preview_items: list[dict[str, Any]] = []
    operations: list[dict[str, Any]] = []
    counts = {
        "total": len(raw_items),
        "keep": 0,
        "convert": 0,
        "disable_draft": 0,
        "skip": 0,
        "new_count": 0,
        "update_count": 0,
        "coexist_count": 0,
        "duplicate_source_id_count": 0,
    }

    for idx, raw_item in enumerate(raw_items):
        res = (
            convert_zhalslar_229_entry(raw_item, idx, source_book=source_book)
            if fmt == "zhalslar_229"
            else convert_st_entry(raw_item, idx, source_book=source_book)
        )
        action = str(res["action"])
        if action in counts:
            counts[action] += 1
        entry = res.get("entry")
        warns = list(res.get("warnings") or [])
        merge_status = ""
        same_title_existing: list[dict[str, Any]] = []
        scope_summary = ""
        kw_preview = ""

        if isinstance(entry, dict):
            sid = str(entry.get("source_id") or "").strip()
            nm = str(entry.get("name") or "").strip()
            dup_in_batch = bool(sid and sid in batch_seen_sids)
            if sid:
                batch_seen_sids.add(sid)

            if dup_in_batch:
                counts["duplicate_source_id_count"] += 1
                counts["coexist_count"] += 1
                merge_status = "coexist_duplicate_source_id"
                warns.append(f"同文件内存在重复来源 ID「{sid}」，为防互相覆盖已按独立新条目并存（清除冲突 source_id）")
                entry.pop("source_id", None)
                entry["migration_warnings"] = list(dict.fromkeys(list(entry.get("migration_warnings") or []) + [warns[-1]]))
                operations.append({"op": "append", "entry": entry})
            else:
                match_idx = existing_by_source.get((fmt, source_book, sid)) if (source_book and sid) else None
                if match_idx is not None:
                    merge_status = "update_by_source_id"
                    counts["update_count"] += 1
                    entry["id"] = str(existing_entries[match_idx].get("id") or entry["id"])
                    operations.append({"op": "update", "target_index": match_idx, "entry": entry})
                elif nm in existing_by_name:
                    merge_status = "coexist_same_title"
                    counts["coexist_count"] += 1
                    operations.append({"op": "append", "entry": entry})
                else:
                    merge_status = "new"
                    counts["new_count"] += 1
                    operations.append({"op": "append", "entry": entry})

            if nm in existing_by_name:
                for ex in existing_by_name[nm]:
                    same_title_existing.append({
                        "id": str(ex.get("id") or ""),
                        "enabled": _safe_bool(ex.get("enabled"), True),
                        "scope_summary": summarize_lore_scope(ex),
                        "source_format": str(ex.get("source_format") or ""),
                    })
            scope_summary = summarize_lore_scope(entry)
            kw_list = entry.get("keys") or []
            kw_preview = ", ".join(kw_list[:6]) + ("…" if len(kw_list) > 6 else "")

        preview_items.append({
            "index": idx + 1,
            "id": str(entry.get("id") or "") if isinstance(entry, dict) else "",
            "source_id": str(res.get("source_id") or ""),
            "name": str(res.get("name") or ""),
            "action": action,
            "merge_status": merge_status,
            "enabled_before": bool(res.get("enabled_before")),
            "enabled_after": bool(res.get("enabled_after")),
            "scope_summary": scope_summary,
            "keywords_preview": kw_preview,
            "warnings": list(dict.fromkeys(warns)),
            "same_title_existing": same_title_existing,
        })

    return {"counts": counts, "items": preview_items, "operations": operations}


def apply_worldbook_plan(existing_entries: list[dict[str, Any]], plan: dict[str, Any]) -> tuple[list[dict[str, Any]], int, int]:
    """严格按 plan_worldbook_import 产出的操作计划执行合并，保证预览数与写入数完全一致。"""
    out = [copy.deepcopy(e) for e in existing_entries if isinstance(e, dict)]
    used_ids = {str(e.get("id") or "").strip() for e in out if str(e.get("id") or "").strip()}
    added = 0
    updated = 0
    for op in plan.get("operations") or []:
        entry = copy.deepcopy(op["entry"])
        if op["op"] == "update":
            idx = int(op["target_index"])
            if 0 <= idx < len(out):
                entry["id"] = str(out[idx].get("id") or entry["id"])
                out[idx] = entry
                updated += 1
                continue
        eid = str(entry.get("id") or "").strip()
        while not eid or eid in used_ids:
            eid = f"lore_{uuid.uuid4().hex[:10]}"
        entry["id"] = eid
        used_ids.add(eid)
        out.append(entry)
        added += 1
    return out, added, updated


def migrate_lore_sessions_by_id(
    lore_entries: list[dict[str, Any]],
    lore_sessions: dict[str, Any],
) -> tuple[bool, list[str]]:
    """旧会话按标题存储的状态：只迁移唯一匹配条目；遇到同名歧义或撞名绝不猜测串条。"""
    warnings: list[str] = []
    if not isinstance(lore_entries, list) or not isinstance(lore_sessions, dict):
        return False, warnings
    id_set: set[str] = set()
    name_to_ids: dict[str, list[str]] = {}
    for e in lore_entries:
        if not isinstance(e, dict):
            continue
        eid = str(e.get("id") or "").strip()
        nm = str(e.get("name") or "").strip()
        if eid:
            id_set.add(eid)
        if nm and eid:
            name_to_ids.setdefault(nm, []).append(eid)

    seen_warn: set[str] = set()
    migrated_any = False
    for sess_id, sess in lore_sessions.items():
        if not isinstance(sess, dict) or not isinstance(sess.get("entries"), dict):
            continue
        entry_states = sess["entries"]
        for key in list(entry_states.keys()):
            if key in id_set:
                if key in name_to_ids and key not in name_to_ids[key]:
                    w = f"会话「{sess_id}」中键「{key}」同时匹配某条目 ID 与另一条标题，为防串条保持原键未迁移。"
                    if w not in seen_warn:
                        seen_warn.add(w)
                        warnings.append(w)
                continue
            matched_ids = name_to_ids.get(key)
            if not matched_ids:
                continue
            if len(matched_ids) == 1:
                target_id = matched_ids[0]
                old_val = entry_states.pop(key)
                if target_id not in entry_states:
                    entry_states[target_id] = old_val
                migrated_any = True
            else:
                w = f"会话「{sess_id}」存在旧版按标题保存的状态「{key}」，当前有 {len(matched_ids)} 条同名条目，为防串条未自动迁移。"
                if w not in seen_warn:
                    seen_warn.add(w)
                    warnings.append(w)
    return migrated_any, warnings


def audit_lore_entries(
    lore_entries: list[dict[str, Any]],
    session_migration_warnings: list[str],
) -> dict[str, Any]:
    entries = [e for e in (lore_entries or []) if isinstance(e, dict)]
    items: list[dict[str, Any]] = []
    by_name: dict[str, list[str]] = {}
    enabled_count = 0
    disabled_draft_count = 0
    unverified_global_count = 0

    for e in entries:
        eid = str(e.get("id") or "").strip()
        nm = str(e.get("name") or "").strip()
        if nm:
            by_name.setdefault(nm, []).append(eid)
        en = _safe_bool(e.get("enabled"), True)
        if en:
            enabled_count += 1
        sf = str(e.get("source_format") or "").strip()
        sb = str(e.get("source_book") or "").strip()
        sid = str(e.get("source_id") or "").strip()
        mig = str(e.get("migration_status") or "").strip()
        restricted_unmapped = _safe_bool(e.get("scope_restricted_unmapped"), False)
        warns = list(_safe_str_list(e.get("migration_warnings")))
        if _safe_bool(e.get("use_regex"), False):
            if _regex_mod is None:
                warns.append("当前运行环境未安装带超时保护的 regex 模块，该条目的正则匹配已自动停用（请安装 regex 依赖或改用普通关键词）")
        else:
            raw_keys = _safe_str_list(e.get("keys")) + _safe_str_list(e.get("secondary_keys"))
            if any(_REGEX_META_RE.search(k) for k in raw_keys):
                warns.append("含特殊符号关键词（当前按原文精确匹配）；若旧规则本意为正则，请手动勾选「启用正则匹配」")

        if mig == "disabled_draft" or restricted_unmapped:
            status = "disabled_draft"
            disabled_draft_count += 1
        elif en and is_unverified_legacy_global(e):
            status = "unverified_global"
            unverified_global_count += 1
            warns.append(
                "来源与原范围均未记录的历史全局条目；运行时已自动隔离拦截（不会按全局触发），请在体检区核对后选择「确认允许全局」「停用」或「用原文件重导」。"
            )
        elif not en:
            status = "disabled_manual"
        else:
            status = "scoped" if has_explicit_scope(e) else "global_known"

        items.append({
            "id": eid,
            "name": nm,
            "enabled": en,
            "status": status,
            "source_format": sf,
            "source_book": sb,
            "source_id": sid,
            "scope_summary": summarize_lore_scope(e),
            "warnings": list(dict.fromkeys(warns)),
        })

    same_title_groups = [{"name": nm, "count": len(ids), "ids": ids} for nm, ids in by_name.items() if len(ids) > 1]
    return {
        "total": len(entries),
        "enabled_count": enabled_count,
        "disabled_draft_count": disabled_draft_count,
        "unverified_global_count": unverified_global_count,
        "same_title_groups": same_title_groups,
        "session_migration_warnings": list(session_migration_warnings or []),
        "items": items,
    }


def lore_signature(entries: list[dict[str, Any]]) -> tuple:
    """按条目顺序快照影响分桶的字段，识别原地修改。"""
    return tuple(
        (e.get("constant"), e.get("use_regex"), repr(e.get("keys")), repr(e.get("secondary_keys")))
        for e in entries
    )


def run_lore_pipeline(
    *,
    lore_entries: list[dict[str, Any]],
    characters_dict: list[dict[str, Any]],
    lore_sessions: dict[str, Any],
    compiled_cache: dict[str, Any],
    match_character_fn: Any,
    select_whole_fn: Any,
    session_id: str,
    user_id: str,
    group_id: str,
    is_group: bool,
    current_msg_text: str,
    history_text: str,
    docked_city_text: str,
    total_budget: int,
    header_len: int,
    core_eco_lines: list[str],
    extra_eco_lines: list[str],
    default_sticky: int,
    max_cnt: int,
    enable_recursion: bool,
    max_recursion_depth: int,
    system_prompt_existing: str = "",
    persist: bool = True,
    history_messages: list[str] | None = None,
    max_hits_per_turn: int | None = None,
    lore_index: Mapping[str, Any] | None = None,
    character_index: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """四阶段管线：先匹配 -> 先留真实世界预算并选入完整条目 -> 仅从已选入条目递归 -> 仅对最终注入条目提交粘性/冷却。"""
    now_ts = time.time()
    existing_sess = lore_sessions.get(session_id)
    has_existing_sess = isinstance(existing_sess, dict)
    cur_turn = (_safe_int(existing_sess.get("turn"), 0) + 1) if has_existing_sess else 1
    raw_es = existing_sess.get("entries") if has_existing_sess else None
    entry_states = copy.deepcopy(raw_es) if isinstance(raw_es, dict) else {}

    uid_s = str(user_id or "").strip()
    gid_s = str(group_id or "").strip()
    sid_s = str(session_id or "").strip()

    scan_segments: list[tuple[str, str]] = []
    if current_msg_text:
        scan_segments.append(("current_msg", current_msg_text))
    if history_text:
        scan_segments.append(("history", history_text))
    if docked_city_text:
        scan_segments.append(("current_city", docked_city_text))
    full_scan_text = "\n".join(txt for _, txt in scan_segments)[:4000]
    character_scan_text = "\n".join(
        part for part in (str(current_msg_text or "")[:600], str(history_text or "")[-200:]) if part
    )

    def _get_pat(kw: str, cs: bool, ww: bool, rx: bool) -> re.Pattern[str] | None:
        ck = f"{int(rx)}:{int(cs)}:{int(ww)}:{kw}"
        if ck not in compiled_cache:
            compiled_cache[ck] = compile_keyword_pattern(kw, cs, ww, allow_regex=rx)
        return compiled_cache[ck]

    char_hits: list[tuple[int, str, str]] = []
    char_hit_names: list[str] = []
    candidate_ids: set[int] = set()
    if isinstance(character_index, Mapping):
        for char in set(character_scan_text.casefold()):
            candidate_ids.update(character_index.get(char, ()))
        candidate_ids.update(character_index.get("__fallback__", ()))
    else:
        candidate_ids.update(range(len(characters_dict or [])))
    for char_idx in candidate_ids:
        try:
            ch = (characters_dict or [])[char_idx]
            if not isinstance(ch, dict) or not _safe_bool(ch.get("enabled"), True) or _safe_bool(ch.get("disabled")):
                continue
            aliases = _safe_str_list(ch.get("aliases"))
            names = [str(ch.get("name") or "").strip()] + aliases
            matched_names = []
            for kw in names:
                if not kw:
                    continue
                if len(kw) == 1:
                    quoted = any(f"{left}{kw}{right}" in character_scan_text for left, right in (("「", "」"), ("『", "』"), ('"', '"'), ("'", "'"), ("《", "》")))
                    if not quoted:
                        continue
                    matched_names.append(kw)
                    continue
                if match_character_fn(kw, character_scan_text):
                    matched_names.append(kw)
                elif kw in aliases and _REGEX_META_RE.search(kw) and _regex_mod is not None:
                    pat = _get_pat(kw, False, False, True)
                    if _safe_pattern_search(pat, character_scan_text, is_regex=True)[0]:
                        matched_names.append(kw)
            if matched_names:
                literal_aliases = [a for a in aliases if not _REGEX_META_RE.search(a)]
                alias_note = f"（常见外号：{'/'.join(literal_aliases)}）" if literal_aliases else ""
                desc = " ".join(str(ch.get("desc", "") or "").split())[:48]
                char_hits.append((0 if str(ch.get("name") or "").strip() in matched_names else 1,
                                  f"- {ch.get('name')}{alias_note}：{desc}", str(ch.get("name") or "")))
        except Exception as exc:
            logger.warning(f"[living_world] 人物快查词条异常已跳过：{exc}")

    def _check_scope(e: Mapping[str, Any]) -> tuple[bool, str, str]:
        if _safe_bool(e.get("scope_restricted_unmapped"), False):
            return False, "scope", "含未映射权限锁（导入受限草稿），运行时拒绝触发"
        if is_unverified_legacy_global(e):
            return False, "unverified_global", "历史无来源无范围条目未经核对确认，运行时已隔离拦截（请在世界书体检区确认或停用）"
        c_scope = str(e.get("chat_scope") or "all").strip().lower()
        if c_scope not in _VALID_CHAT_SCOPES:
            return False, "scope", f"非法会话范围 chat_scope={c_scope}，拒绝触发"
        if c_scope == "private" and is_group:
            return False, "scope", "仅限私聊生效，当前为群聊"
        if c_scope == "group" and not is_group:
            return False, "scope", "仅限群聊生效，当前为私聊"
        u_scope = _safe_str_list(e.get("scope_users"))
        u_scope_ids = {value[5:].strip() if value.lower().startswith("user:") else value.strip() for value in u_scope}
        u_scope_ids.discard("")
        g_scope = _safe_str_list(e.get("scope_groups"))
        s_scope = _safe_str_list(e.get("scope_sessions"))
        any_scope = _safe_str_list(e.get("scope_any"))
        sm_mode = str(e.get("scope_match_mode") or "all").strip().lower()
        if u_scope and (not uid_s or uid_s not in u_scope_ids):
            return False, "scope", f"未命中限定用户（当前：{uid_s or '空'}）"
        if sm_mode == "any":
            if not (u_scope or g_scope or s_scope or any_scope):
                return True, "", ""
            if (u_scope and uid_s and uid_s in u_scope_ids) or (g_scope and gid_s and gid_s in g_scope) or (s_scope and sid_s and sid_s in s_scope) or (any_scope and any(v and v in any_scope for v in (uid_s, gid_s, sid_s))):
                return True, "", ""
            return False, "scope", "未命中任一限定范围（用户/群聊/会话/scope_any）"
        if g_scope and gid_s not in g_scope:
            return False, "scope", f"未命中限定群号（当前：{gid_s or '空'}）"
        if s_scope and sid_s not in s_scope:
            return False, "scope", f"未命中限定会话（当前：{sid_s or '空'}）"
        if any_scope and not any(v and v in any_scope for v in (uid_s, gid_s, sid_s)):
            return False, "scope", "未命中 scope_any 限定列表"
        return True, "", ""

    def _match_kws(e: Mapping[str, Any], segments: list[tuple[str, str]]) -> tuple[bool, list[str], str, list[str]]:
        keys = _safe_str_list(e.get("keys"))
        if not keys:
            return False, [], "", []
        use_rx = _safe_bool(e.get("use_regex"), False)
        cs = _safe_bool(e.get("case_sensitive"), False)
        ww = _safe_bool(e.get("whole_word"), False)
        warns: list[str] = []
        if use_rx and _regex_mod is None:
            warns.append("当前运行环境未安装 regex 模块，为防止正则回溯阻塞已停用正则匹配（普通关键词条目不受影响）")
            return False, [], "", warns
        compiled: list[tuple[str, Any]] = []
        for k in keys:
            pat = _get_pat(k, cs, ww, use_rx)
            if pat is None:
                if use_rx:
                    warns.append(f"正则关键词「{k}」语法无效或存在慢匹配风险，已安全跳过")
                continue
            compiled.append((k, pat))
        if not compiled:
            return False, [], "", warns

        hit_kws: list[str] = []
        hit_src = ""
        for seg_name, seg_text in segments:
            if not seg_text:
                continue
            for k, pat in compiled:
                matched_flag, err_kind = _safe_pattern_search(pat, seg_text, is_regex=use_rx)
                if matched_flag is None:
                    if use_rx:
                        warns.append(f"主正则关键词「{k}」匹配{'超时' if err_kind == 'timeout' else '异常'}，已安全跳过")
                    continue
                if matched_flag:
                    if k not in hit_kws:
                        hit_kws.append(k)
                    if not hit_src:
                        hit_src = seg_name
            if hit_kws and seg_name == "current_msg":
                break
        if not hit_kws:
            return False, [], "", warns

        sec_keys = _safe_str_list(e.get("secondary_keys"))
        if not sec_keys:
            return True, hit_kws, hit_src, warns
        combined = "\n".join(txt for _, txt in segments if txt)
        logic = str(e.get("selective_logic") or "AND_ANY").strip().upper()
        if logic not in _VALID_SELECTIVE_LOGICS:
            warns.append(f"条目含非法次级匹配逻辑 selective_logic={logic!r}，已拒绝触发")
            return False, hit_kws, "", warns
        sec_hits: list[bool] = []
        sec_had_error = False
        for sk in sec_keys:
            pat = _get_pat(sk, cs, ww, use_rx)
            if pat is None:
                sec_had_error = True
                if use_rx:
                    warns.append(f"次级正则关键词「{sk}」语法无效或因回溯安全策略被拒绝，为防误放行按保守失败处理")
                continue
            matched_flag, err_kind = _safe_pattern_search(pat, combined, is_regex=use_rx)
            if matched_flag is None:
                sec_had_error = True
                if use_rx:
                    warns.append(f"次级正则关键词「{sk}」匹配{'超时' if err_kind == 'timeout' else '异常'}，为防误放行按保守失败处理")
                continue
            sec_hits.append(matched_flag)

        # Fail-closed：任何次级正则无效/超时/异常时，绝不允许 NOT_ANY / NOT_ALL / AND_ALL 误通过
        if sec_had_error and logic in {"NOT_ANY", "NOT_ALL", "AND_ALL"}:
            return False, hit_kws, "", warns
        if logic == "AND_ALL":
            ok_sec = bool(sec_hits) and all(sec_hits)
        elif logic == "NOT_ALL":
            ok_sec = not all(sec_hits)
        elif logic == "NOT_ANY":
            ok_sec = not any(sec_hits)
        else:  # AND_ANY
            ok_sec = any(sec_hits)
        return (True, hit_kws, hit_src, warns) if ok_sec else (False, hit_kws, "", warns)

    # 优先使用调用方传入的真实消息数组（每条多行消息仅占 1 个扫描深度位置）；未传时向后兼容按文本回退
    if history_messages is not None:
        history_msg_list = [str(m) for m in history_messages if str(m or "").strip()]
    elif history_text:
        history_msg_list = [seg.strip() for seg in re.split(r"\n{2,}", history_text) if seg.strip()]
    else:
        history_msg_list = []

    def _segments_for_entry(e: Mapping[str, Any]) -> list[tuple[str, str]]:
        raw_sd = e.get("scan_depth")
        if raw_sd is None or raw_sd == "":
            return scan_segments
        sd = _safe_int(raw_sd, 0, 0, 200)
        if sd <= 0:
            return []
        segs: list[tuple[str, str]] = []
        if current_msg_text:
            segs.append(("current_msg", current_msg_text))
        if sd > 1 and history_msg_list:
            trimmed_hist = "\n".join(history_msg_list[-(sd - 1):])
            if trimmed_hist:
                segs.append(("history", trimmed_hist))
        return segs

    all_entries = [e for e in (lore_entries or []) if isinstance(e, dict)]
    # 未传索引的只读诊断保留全量扫描，避免遗漏递归候选和未命中原因。
    signature = lore_signature(all_entries) if lore_index is not None else None
    if lore_index is not None and ("resident" not in lore_index or lore_index.get("signature") != signature):
        rebuilt: dict[str, Any] = {"resident": [], "fallback": set(), "signature": signature}
        for idx, entry in enumerate(all_entries):
            if _safe_bool(entry.get("constant"), False):
                rebuilt["resident"].append(idx)
            elif _safe_bool(entry.get("use_regex"), False):
                rebuilt["fallback"].add(idx)
            else:
                for field in ("keys", "secondary_keys"):
                    for phrase in _safe_str_list(entry.get(field)):
                        rebuilt.setdefault(phrase.casefold()[0], set()).add(idx)
        if isinstance(lore_index, dict):
            lore_index.clear()
            lore_index.update(rebuilt)
        lore_index = rebuilt
    def _lookup(text: str) -> set[int]:
        if lore_index is None:
            return set(range(len(all_entries)))
        hits = set(lore_index.get("fallback", ()))
        hits.update(lore_index.get("__fallback__", ()))
        for char in set(text.casefold()):
            hits.update(lore_index.get(char, ()))
        return hits

    lore_candidates = _lookup(full_scan_text)
    sticky_ids = {eid for eid, st in entry_states.items() if isinstance(st, dict) and (
        cur_turn <= _safe_int(st.get("sticky_until_turn"), 0)
        or now_ts <= _safe_float(st.get("sticky_until_ts"), 0.0))}
    if lore_index is not None:
        lore_candidates.update(lore_index["resident"])
        if sticky_ids:
            for idx, e in enumerate(all_entries):
                eid = str(e.get("id") or "").strip() or f"idx:{idx}:{str(e.get('name') or '').strip()}"
                if eid in sticky_ids:
                    lore_candidates.add(idx)
    diag_injected: list[dict[str, Any]] = []
    diag_missed: dict[str, dict[str, Any]] = {}

    def _miss(e: Mapping[str, Any], eid: str, kind: str, stage: str, reason: str, kws: list[str] | None = None, extra_w: list[str] | None = None) -> None:
        diag_missed[eid] = {
            "id": eid,
            "name": str(e.get("name") or "").strip(),
            "kind": kind,
            "stage": stage,
            "reason": reason,
            "matched_keywords": list(kws or []),
            "priority": _safe_int(e.get("priority"), 50),
            "probability": _safe_float(e.get("probability"), 1.0, 0.0, 1.0),
            "scope_summary": summarize_lore_scope(e),
            "warnings": list(dict.fromkeys(list(_safe_str_list(e.get("migration_warnings"))) + list(extra_w or []))),
        }

    core_fact_text = select_whole_fn(core_eco_lines, max(0, total_budget - header_len), sep="\n")
    core_reserved = (header_len + len(core_fact_text)) if core_fact_text else 0
    res_budget = max(0, total_budget - core_reserved - 2)

    resident_cands: list[tuple[int, int, str, dict[str, Any]]] = []
    dynamic_pool: list[tuple[int, str, dict[str, Any]]] = []

    def _preflight(idx: int) -> str:
        e = all_entries[idx]
        eid = str(e.get("id") or "").strip() or f"idx:{idx}:{str(e.get('name') or '').strip()}"
        is_const = _safe_bool(e.get("constant"), False)
        kind = "resident" if is_const else "dynamic"
        try:
            if not str(e.get("name") or "").strip() or not str(e.get("content") or "").strip():
                _miss(e, eid, kind, "disabled", "缺少标题或正文")
                return ""
            if not (_safe_bool(e.get("enabled"), True) and not (_safe_bool(e.get("disabled"), False) or _safe_bool(e.get("disable"), False))):
                _miss(e, eid, kind, "disabled", "导入降级为禁用草稿" if str(e.get("migration_status") or "") == "disabled_draft" else "条目已禁用")
                return ""
            ok_sc, sc_stage, sc_reason = _check_scope(e)
            if not ok_sc:
                _miss(e, eid, kind, sc_stage, sc_reason)
                return ""
            if is_const:
                prob = _safe_float(e.get("probability"), 1.0, 0.0, 1.0)
                if prob <= 0.0 or (prob < 1.0 and random.random() >= prob):
                    _miss(e, eid, "resident", "probability", f"常驻条目概率未通过（设定 {int(round(prob * 100))}%）")
                    return ""
                resident_cands.append((_safe_int(e.get("priority"), 50), idx, eid, e))
            else:
                return eid
        except Exception as exc:
            logger.warning(f"[living_world] 世界书条目 {eid} 预检异常已跳过：{exc}")
            _miss(e, eid, kind, "error", f"条目求值异常已跳过：{exc}")
        return ""

    for idx in sorted(lore_candidates):
        if eid := _preflight(idx):
            dynamic_pool.append((idx, eid, all_entries[idx]))

    resident_cands.sort(key=lambda x: (x[0], x[1]))
    selected_res: list[str] = []
    res_used = 0
    for prio, _, eid, e in resident_cands:
        block = f"[{str(e.get('name') or '').strip()}]\n{str(e.get('content') or '').strip()}"
        if system_prompt_existing and block in system_prompt_existing:
            _miss(e, eid, "resident", "duplicate_in_sys", "系统提示词已包含相同常驻内容")
            continue
        need = len(block) + (2 if selected_res else 0)
        if max_hits_per_turn is not None and len(selected_res) >= max_hits_per_turn:
            _miss(e, eid, "resident", "max_entries", f"超出单轮世界书总条数上限（{max_hits_per_turn} 条）")
            continue
        if res_used + need > res_budget:
            _miss(e, eid, "resident", "budget", f"超出常驻字数预算（需 {need} 字，剩 {max(0, res_budget - res_used)} 字）")
            continue
        selected_res.append(block)
        res_used += need
        diag_injected.append({
            "id": eid, "name": str(e.get("name") or "").strip(), "kind": "resident",
            "activation_mode": "constant", "matched_keywords": [], "hit_source": "constant",
            "depth": 0, "priority": prio, "chars": len(block),
            "scope_summary": summarize_lore_scope(e), "warnings": list(_safe_str_list(e.get("migration_warnings"))),
        })

    res_text = "\n\n".join(selected_res)
    if max_hits_per_turn is not None:
        max_cnt = min(max_cnt, max_hits_per_turn - len(selected_res))
    rem_after_res = max(0, total_budget - ((len(res_text) + 2) if res_text else 0))
    dyn_budget = max(0, rem_after_res - header_len)
    eco_block = select_whole_fn(core_eco_lines, dyn_budget, sep="\n")
    lore_dyn_budget = max(0, dyn_budget - ((len(eco_block) + 2) if eco_block else 0))

    selected_dyn_sections: list[str] = []
    used_dyn_chars = 0
    if char_hits:
        char_hits.sort(key=lambda row: (row[0], -len(row[2]), row[2]))
        char_hits = char_hits[:3 if is_group else 10]
        char_hit_names = [row[2] for row in char_hits]
        char_block = "[人物资料快查]\n" + "\n".join(row[1] for row in char_hits)
        if len(char_block) <= lore_dyn_budget:
            selected_dyn_sections.append(char_block)
            used_dyn_chars += len(char_block)

    round0_cands: list[dict[str, Any]] = []
    rec_pool: dict[int, str] = {}
    for idx, eid, e in dynamic_pool:
        try:
            entry_segs = _segments_for_entry(e)
            st = entry_states.get(eid)
            st = st if isinstance(st, dict) else {}
            if eid in sticky_ids:
                _, mkws, _, mw = _match_kws(e, entry_segs)
                round0_cands.append({
                    "idx": idx, "eid": eid, "entry": e, "priority": _safe_int(e.get("priority"), 50),
                    "activation_mode": "sticky_continue", "matched_keywords": mkws,
                    "hit_source": "sticky", "depth": 0, "extra_warns": mw,
                })
                continue
            cd_until = _safe_int(st.get("cooldown_until_turn"), 0)
            if cd_until > 0 and cur_turn < cd_until:
                _miss(e, eid, "dynamic", "cooldown", f"冷却中（还剩 {cd_until - cur_turn} 轮，第 {cd_until} 轮起恢复）")
                continue
            matched, mkws, hit_src, mw = _match_kws(e, entry_segs)
            if not matched:
                if not _safe_bool(e.get("exclude_recursion"), False):
                    rec_pool[idx] = eid
                sd_note = f"（受单条 scan_depth={e.get('scan_depth')} 限制）" if e.get("scan_depth") is not None else ""
                miss_reason = (
                    f"主关键词命中但次级条件不符{sd_note}"
                    if mkws
                    else ("未配置主关键词" if not _safe_str_list(e.get("keys")) else f"未命中关键词{sd_note}")
                )
                _miss(e, eid, "dynamic", "keyword", miss_reason, mkws, mw)
                continue
            prob = _safe_float(e.get("probability"), 1.0, 0.0, 1.0)
            if prob <= 0.0 or (prob < 1.0 and random.random() >= prob):
                _miss(e, eid, "dynamic", "probability", f"命中关键词但概率未通过（设定 {int(round(prob * 100))}%）", mkws, mw)
                continue
            round0_cands.append({
                "idx": idx, "eid": eid, "entry": e, "priority": _safe_int(e.get("priority"), 50),
                "activation_mode": "keyword_hit", "matched_keywords": mkws,
                "hit_source": hit_src or "current_msg", "depth": 0, "extra_warns": mw,
            })
        except Exception as exc:
            logger.warning(f"[living_world] 世界书条目 {eid} 匹配异常已跳过：{exc}")
            _miss(e, eid, "dynamic", "error", f"匹配异常已跳过：{exc}")

    selected_dyn: list[dict[str, Any]] = []
    selected_ids: set[str] = set()

    def _try_select(cand: dict[str, Any]) -> bool:
        nonlocal used_dyn_chars
        eid = cand["eid"]
        e = cand["entry"]
        if len(selected_dyn) >= max_cnt:
            _miss(e, eid, "dynamic", "max_entries", f"超出动态条目数上限（{max_cnt} 条；未注入不记冷却/粘性/递归）", cand.get("matched_keywords"), cand.get("extra_warns"))
            return False
        block = f"[{str(e.get('name') or '').strip()}]\n{str(e.get('content') or '').strip()}"
        need = len(block) + (2 if selected_dyn_sections else 0)
        if used_dyn_chars + need > lore_dyn_budget:
            _miss(e, eid, "dynamic", "budget", f"超出字数预算（需 {need} 字，剩 {max(0, lore_dyn_budget - used_dyn_chars)} 字；未注入不记冷却/粘性/递归）", cand.get("matched_keywords"), cand.get("extra_warns"))
            return False
        selected_dyn_sections.append(block)
        used_dyn_chars += need
        selected_dyn.append(cand)
        selected_ids.add(eid)
        diag_missed.pop(eid, None)
        diag_injected.append({
            "id": eid, "name": str(e.get("name") or "").strip(), "kind": "dynamic",
            "activation_mode": cand["activation_mode"], "matched_keywords": list(cand.get("matched_keywords") or []),
            "hit_source": cand["hit_source"], "depth": cand["depth"], "priority": cand["priority"],
            "chars": len(block), "scope_summary": summarize_lore_scope(e),
            "warnings": list(dict.fromkeys(list(_safe_str_list(e.get("migration_warnings"))) + list(cand.get("extra_warns") or []))),
        })
        return True

    round0_cands.sort(key=lambda c: (c["priority"], c["idx"]))
    cur_rec_sources: list[str] = []
    for cand in round0_cands:
        if _try_select(cand) and not _safe_bool(cand["entry"].get("prevent_recursion"), False):
            cur_rec_sources.append(str(cand["entry"].get("content") or "")[:600])

    if enable_recursion and cur_rec_sources:
        rolled_rec: set[str] = set()
        for depth in range(1, max(1, min(5, max_recursion_depth)) + 1):
            if not cur_rec_sources or len(selected_dyn) >= max_cnt or used_dyn_chars >= lore_dyn_budget:
                break
            pool_text = "\n".join(cur_rec_sources)[:2500]
            rec_cands: list[dict[str, Any]] = []
            for idx in sorted(_lookup(pool_text)):
                e = all_entries[idx]
                if idx not in lore_candidates:
                    lore_candidates.add(idx)
                    if _safe_bool(e.get("exclude_recursion"), False) or not (eid := _preflight(idx)):
                        continue
                    st = entry_states.get(eid)
                    if isinstance(st, dict) and cur_turn < _safe_int(st.get("cooldown_until_turn"), 0):
                        continue
                    rec_pool[idx] = eid
                eid = rec_pool.get(idx)
                if not eid or eid in selected_ids or eid in rolled_rec:
                    continue
                try:
                    matched, mkws, _, mw = _match_kws(e, [("recursion", pool_text)])
                    if not matched:
                        continue
                    rolled_rec.add(eid)
                    prob = _safe_float(e.get("probability"), 1.0, 0.0, 1.0)
                    if prob <= 0.0 or (prob < 1.0 and random.random() >= prob):
                        _miss(e, eid, "dynamic", "probability", f"递归命中但概率未通过（设定 {int(round(prob * 100))}%）", mkws, mw)
                        continue
                    rec_cands.append({
                        "idx": idx, "eid": eid, "entry": e, "priority": _safe_int(e.get("priority"), 50),
                        "activation_mode": "recursion_hit", "matched_keywords": mkws,
                        "hit_source": f"recursion_d{depth}", "depth": depth, "extra_warns": mw,
                    })
                except Exception as exc:
                    _miss(e, eid, "dynamic", "error", f"递归异常已跳过：{exc}")
            rec_cands.sort(key=lambda c: (c["priority"], c["idx"]))
            next_src: list[str] = []
            for cand in rec_cands:
                if _try_select(cand) and not _safe_bool(cand["entry"].get("prevent_recursion"), False):
                    next_src.append(str(cand["entry"].get("content") or "")[:600])
            cur_rec_sources = next_src

    extra_budget = dyn_budget - len(eco_block) - used_dyn_chars
    extra_budget -= (1 if eco_block else 0) + (2 if selected_dyn_sections else 0)
    extra_eco = select_whole_fn(extra_eco_lines, extra_budget, sep="\n")
    if extra_eco:
        eco_block = f"{eco_block}\n{extra_eco}" if eco_block else extra_eco

    dirty = False
    if persist:
        next_entry_states = copy.deepcopy(entry_states)
        had_active_before = False
        pruned_expired = False

        # 清理已彻底过期的历史粘性/冷却条目，并识别是否存在仍在运转的轮次状态
        for old_eid in list(next_entry_states.keys()):
            st_old = next_entry_states.get(old_eid)
            if not isinstance(st_old, dict):
                next_entry_states.pop(old_eid, None)
                pruned_expired = True
                continue
            s_turn = _safe_int(st_old.get("sticky_until_turn"), 0)
            s_ts = _safe_float(st_old.get("sticky_until_ts"), 0.0)
            c_turn = _safe_int(st_old.get("cooldown_until_turn"), 0)
            still_alive = (cur_turn <= s_turn) or (now_ts <= s_ts) or (c_turn > 0 and cur_turn < c_turn)
            if still_alive:
                had_active_before = True
            else:
                next_entry_states.pop(old_eid, None)
                pruned_expired = True

        wrote_new_entry = False
        for cand in selected_dyn:
            if cand["activation_mode"] not in {"keyword_hit", "recursion_hit"}:
                continue
            e = cand["entry"]
            eid = cand["eid"]
            raw_sticky = e.get("sticky_turns")
            sticky = default_sticky if raw_sticky is None else _safe_int(raw_sticky, 0, 0)
            duration = _safe_int(e.get("duration_seconds"), 0, 0, 31_536_000)
            cooldown = _safe_int(e.get("cooldown_turns"), 0, 0)
            if sticky <= 0 and duration <= 0 and cooldown <= 0:
                if eid in next_entry_states:
                    next_entry_states.pop(eid, None)
                    wrote_new_entry = True
                continue
            st = {
                "sticky_until_turn": (cur_turn + sticky) if sticky > 0 else 0,
                "sticky_until_ts": (now_ts + duration) if duration > 0 else 0.0,
                "cooldown_until_turn": (cur_turn + sticky + cooldown + 1) if cooldown > 0 else 0,
            }
            if next_entry_states.get(eid) != st:
                next_entry_states[eid] = st
                wrote_new_entry = True

        # 仅当会话状态确实发生写入变更（新增/更新条目、清理过期状态，或已有活跃轮次需推进 turn）时落盘
        if wrote_new_entry or pruned_expired or had_active_before:
            lore_sessions[session_id] = {
                "turn": cur_turn,
                "entries": next_entry_states,
            }
            dirty = True

    return {
        "resident_text": res_text,
        "resident_sections": selected_res,
        "dynamic_sections": selected_dyn_sections,
        "eco_block": eco_block,
        "dyn_budget": dyn_budget,
        "character_hits": char_hit_names,
        "sessions_dirty": dirty,
        "diagnostic": {
            "read_only": not persist,
            "simulated": not persist,
            "session_id": sid_s,
            "simulated_turn": cur_turn,
            "scan_summary": {
                "current_msg_chars": len(current_msg_text),
                "history_chars": len(history_text),
                "docked_city": docked_city_text,
            },
            "budget": {
                "total_max_chars": total_budget,
                "core_eco_reserved_chars": core_reserved,
                "eco_block_chars": len(eco_block),
                "resident_used_chars": res_used,
                "lore_dynamic_budget_chars": lore_dyn_budget,
                "lore_dynamic_used_chars": used_dyn_chars,
                "max_dynamic_entries": max_cnt,
                "selected_resident_count": len(selected_res),
                "selected_dynamic_count": len(selected_dyn),
            },
            "character_hits": char_hit_names,
            "injected": diag_injected,
            "not_injected": list(diag_missed.values()),
        },
    }