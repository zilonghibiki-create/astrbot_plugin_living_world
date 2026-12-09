# -*- coding: utf-8 -*-
"""给TA的世界 · 分页面独立导入导出服务：格式隔离、只读预览令牌绑定、按稳定 ID 深层合并与异形占位校验。"""
from __future__ import annotations

import copy
import datetime as dt
import math
from collections.abc import Mapping
from typing import Any

from . import lore_service as ls
from .room_semantics import validate_room_fields
from . import world_rules as wr

ROSTER_TRAIT_LIMIT = 200
ROSTER_TRAIT_FIELDS = ("personality", "hobbies", "speech_style")


def normalize_roster_traits(row: Mapping[str, Any]) -> dict[str, str]:
    """规范化人物池的可选人设字段。

    Args:
        row: 人物记录或润色结果。

    Returns:
        三个有长度限制的单行字符串，非字符串视作未填写。
    """
    return {
        field: " ".join(value.split())[:ROSTER_TRAIT_LIMIT].rstrip() if isinstance(value := row.get(field), str) else ""
        for field in ROSTER_TRAIT_FIELDS
    }


VALID_PAGE_SCOPES = frozenset({
    "world_map",
    "city_interior",
    "residence_layout",
    "ecology_roster",
    "lore_and_dict",
    "template_transport",
    "full_pack",
})

_PAGE_LABELS: dict[str, str] = {
    "world_map": "1. 世界地图、地形与城市节点",
    "city_interior": "1B. 城市内部建筑与街区布局",
    "residence_layout": "2. 住所楼层、房间、走廊与家具布局",
    "ecology_roster": "3/4. 天气、事件、节日与人物名单",
    "lore_and_dict": "5/4. 扩展世界书与人物快查字典",
    "template_transport": "1C. 世界模板、交通方式与路线服务",
    "full_pack": "完整世界包（高危全量替换）",
}


def normalize_shape_cells(raw_cells: Any, w: int, h: int) -> list[list[int]] | None:
    """归一化异形相对占地格 [[dx, dy], ...]；全占满矩形或为空时返回 None 以保持旧矩形兼容。"""
    if raw_cells is None or not isinstance(raw_cells, list):
        return None
    pts: set[tuple[int, int]] = set()
    for item in raw_cells:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            try:
                dx = int(item[0])
                dy = int(item[1])
            except (TypeError, ValueError):
                continue
            if 0 <= dx < w and 0 <= dy < h:
                pts.add((dx, dy))
    if not pts or len(pts) == w * h:
        return None
    return [[x, y] for y in range(h) for x in range(w) if (x, y) in pts]


def get_item_occupied_cells(item: Mapping[str, Any], max_cols: int, max_rows: int) -> set[tuple[int, int]]:
    """计算建筑或房间的实际占用网格集合（严格按异形占地，绝不用外接矩形代替）。"""
    lay = item.get("layout")
    if not isinstance(lay, Mapping):
        return set()
    try:
        gx = int(round(float(lay.get("x", 0))))
        gy = int(round(float(lay.get("y", 0))))
        gw = max(1, int(round(float(lay.get("w", item.get("w", 2))))))
        gh = max(1, int(round(float(lay.get("h", item.get("h", 2))))))
    except (TypeError, ValueError, OverflowError):
        return set()
    cells_rel = normalize_shape_cells(item.get("shape_cells"), gw, gh)
    if cells_rel is None:
        return {
            (gx + dx, gy + dy)
            for dy in range(gh)
            for dx in range(gw)
            if 0 <= gx + dx < max_cols and 0 <= gy + dy < max_rows
        }
    return {
        (gx + dx, gy + dy)
        for dx, dy in cells_rel
        if 0 <= gx + dx < max_cols and 0 <= gy + dy < max_rows
    }


def check_furniture_inside_shape(room: Mapping[str, Any]) -> list[str]:
    """检查房间内所有家具是否均落在房间实际占地形状内部，返回出界家具名称列表。"""
    furns = room.get("furniture")
    if not isinstance(furns, list) or not furns:
        return []
    lay = room.get("layout") if isinstance(room.get("layout"), Mapping) else None
    gw = max(1, ls._safe_int((lay or {}).get("w") or room.get("w"), 3, 1, 40))
    gh = max(1, ls._safe_int((lay or {}).get("h") or room.get("h"), 3, 1, 28))
    rc = ls._safe_int(room.get("room_cols"), 12, 6, 40)
    rr = ls._safe_int(room.get("room_rows"), 10, 6, 30)
    shape_rel = normalize_shape_cells(room.get("shape_cells"), gw, gh)
    occ_rel = {(c[0], c[1]) for c in shape_rel} if shape_rel is not None else None

    out_names: list[str] = []
    for f in furns:
        if not isinstance(f, Mapping):
            continue
        fname = str(f.get("name") or "未命名家具").strip()
        rot = ls._safe_int(f.get("rot") if f.get("rot") is not None else f.get("rotation"), 0) % 360
        fw = ls._safe_int(f.get("w"), 1, 1, max(rc, rr))
        fh = ls._safe_int(f.get("h"), 1, 1, max(rc, rr))
        eff_w = fh if rot in (90, 270) else fw
        eff_h = fw if rot in (90, 270) else fh
        fx = ls._safe_int(f.get("x"), 0)
        fy = ls._safe_int(f.get("y"), 0)
        if fx < 0 or fy < 0 or fx + eff_w > rc or fy + eff_h > rr:
            out_names.append(fname)
            continue
        if occ_rel is not None:
            bad = False
            for py in range(fy, fy + eff_h):
                for px in range(fx, fx + eff_w):
                    dx = min(gw - 1, int(px * gw / rc))
                    dy = min(gh - 1, int(py * gh / rr))
                    if (dx, dy) not in occ_rel:
                        bad = True
                        break
                if bad:
                    break
            if bad:
                out_names.append(fname)
    return list(dict.fromkeys(out_names))


def normalize_label_fields(raw: Mapping, *, include_defaults: bool = False) -> dict[str, float | None]:
    fields = {}
    for field, (minimum, maximum) in (("label_scale", (0.6, 2.4)), ("label_rx", (0.0, 1.0)), ("label_ry", (0.0, 1.0))):
        value = raw.get(field)
        try:
            number = float(value) if isinstance(value, (int, float, str)) and not isinstance(value, bool) else math.nan
        except (ValueError, OverflowError):
            number = math.nan
        if math.isfinite(number):
            fields[field] = max(minimum, min(maximum, number))
        elif include_defaults:
            fields[field] = None
    return fields


def _export_label_defaults(items: Any, children: str | None = None) -> list:
    # 显式空值用于重置；旧切片省略字段时仍按现有合并规则保留目标设置。
    rows = copy.deepcopy(items or [])
    for row in rows:
        if not isinstance(row, dict):
            continue
        if children != "corridors":
            row.update(normalize_label_fields(row, include_defaults=True))
        if children and isinstance(row.get(children), list):
            row[children] = _export_label_defaults(row[children])
    return rows


def _merge_corridors_list(old_list: Any, new_list: Any) -> list[dict[str, Any]]:
    old_items = [copy.deepcopy(dict(c)) for c in (old_list or []) if isinstance(c, Mapping)]
    by_id = {str(c.get("id")): i for i, c in enumerate(old_items) if c.get("id")}
    for c in new_list or []:
        if not isinstance(c, Mapping):
            continue
        cid = str(c.get("id") or "").strip()
        if cid and cid in by_id:
            merged = old_items[by_id[cid]]
            for k, v in c.items():
                merged[k] = copy.deepcopy(v)
        else:
            if cid:
                by_id[cid] = len(old_items)
            old_items.append(copy.deepcopy(dict(c)))
    return old_items


def _merge_furniture_list(old_list: Any, new_list: Any) -> list[dict[str, Any]]:
    old_items = [copy.deepcopy(dict(f)) for f in (old_list or []) if isinstance(f, Mapping)]
    by_id = {str(f.get("id")): i for i, f in enumerate(old_items) if f.get("id")}
    for f in new_list or []:
        if not isinstance(f, Mapping):
            continue
        fid = str(f.get("id") or "").strip()
        if fid and fid in by_id:
            merged = old_items[by_id[fid]]
            for k, v in f.items():
                merged[k] = copy.deepcopy(v)
        else:
            if fid:
                by_id[fid] = len(old_items)
            old_items.append(copy.deepcopy(dict(f)))
    return old_items


def _merge_room_obj(old_room: Mapping[str, Any] | None, new_room: Mapping[str, Any]) -> dict[str, Any]:
    out = copy.deepcopy(dict(old_room or {}))
    for k, v in new_room.items():
        if k == "furniture":
            if isinstance(v, list):
                out["furniture"] = _merge_furniture_list(out.get("furniture"), v)
        else:
            out[k] = copy.deepcopy(v)
    if "shape_cells" not in new_room and old_room and "shape_cells" in old_room:
        out["shape_cells"] = copy.deepcopy(old_room["shape_cells"])
    return out


def _merge_floor_obj(old_floor: Mapping[str, Any] | None, new_floor: Mapping[str, Any], *, merge_rooms: bool = False) -> dict[str, Any]:
    out = copy.deepcopy(dict(old_floor or {}))
    for k, v in new_floor.items():
        if k == "corridors":
            if isinstance(v, list):
                out["corridors"] = _merge_corridors_list(out.get("corridors"), v)
        elif k == "rooms":
            if merge_rooms and isinstance(v, list):
                old_rooms = [copy.deepcopy(dict(r)) for r in (out.get("rooms") or []) if isinstance(r, Mapping)]
                r_by_id = {str(r.get("id")): i for i, r in enumerate(old_rooms) if r.get("id")}
                used_names = {str(r.get("name") or "").strip(): str(r.get("id") or "") for r in old_rooms if str(r.get("name") or "").strip()}
                for rm in v:
                    if not isinstance(rm, Mapping):
                        continue
                    rid = str(rm.get("id") or "").strip()
                    rnm = str(rm.get("name") or "").strip()
                    if not rid:
                        continue
                    if rid in r_by_id:
                        idx = r_by_id[rid]
                        if ls._safe_bool(old_rooms[idx].get("locked"), False):
                            continue
                        if rnm and rnm in used_names and used_names[rnm] != rid:
                            continue
                        old_nm = str(old_rooms[idx].get("name") or "").strip()
                        merged_rm = _merge_room_obj(old_rooms[idx], rm)
                        old_rooms[idx] = merged_rm
                        new_nm = str(merged_rm.get("name") or "").strip()
                        if old_nm and old_nm != new_nm and used_names.get(old_nm) == rid:
                            used_names.pop(old_nm, None)
                        if new_nm:
                            used_names[new_nm] = rid
                    else:
                        if rnm and rnm in used_names:
                            continue
                        r_by_id[rid] = len(old_rooms)
                        if rnm:
                            used_names[rnm] = rid
                        old_rooms.append(copy.deepcopy(dict(rm)))
                out["rooms"] = old_rooms
        else:
            out[k] = copy.deepcopy(v)
    if "entrances" not in new_floor and "entrance" in new_floor:
        door = new_floor["entrance"]
        out["entrances"] = [copy.deepcopy(door)] if isinstance(door, Mapping) else []
    if isinstance(out.get("entrances"), list):
        if out["entrances"]:
            out["entrance"] = copy.deepcopy(out["entrances"][0])
        else:
            out.pop("entrance", None)
    return out


def _merge_building_obj(old_bld: Mapping[str, Any] | None, new_bld: Mapping[str, Any]) -> dict[str, Any]:
    out = copy.deepcopy(dict(old_bld or {}))
    for k, v in new_bld.items():
        if k == "floors":
            if isinstance(v, list):
                old_floors = [copy.deepcopy(dict(f)) for f in (out.get("floors") or []) if isinstance(f, Mapping)]
                f_by_id = {str(f.get("id")): i for i, f in enumerate(old_floors) if f.get("id")}
                used_fnames = {str(f.get("name") or "").strip(): str(f.get("id") or "") for f in old_floors if str(f.get("name") or "").strip()}
                for fl in v:
                    if not isinstance(fl, Mapping):
                        continue
                    fid = str(fl.get("id") or "").strip()
                    fnm = str(fl.get("name") or "").strip()
                    if not fid:
                        continue
                    if fid in f_by_id:
                        idx = f_by_id[fid]
                        if ls._safe_bool(old_floors[idx].get("locked"), False):
                            continue
                        if fnm and fnm in used_fnames and used_fnames[fnm] != fid:
                            continue
                        old_fnm = str(old_floors[idx].get("name") or "").strip()
                        merged_fl = _merge_floor_obj(old_floors[idx], fl, merge_rooms=True)
                        old_floors[idx] = merged_fl
                        new_fnm = str(merged_fl.get("name") or "").strip()
                        if old_fnm and old_fnm != new_fnm and used_fnames.get(old_fnm) == fid:
                            used_fnames.pop(old_fnm, None)
                        if new_fnm:
                            used_fnames[new_fnm] = fid
                    else:
                        if fnm and fnm in used_fnames:
                            continue
                        f_by_id[fid] = len(old_floors)
                        if fnm:
                            used_fnames[fnm] = fid
                        old_floors.append(copy.deepcopy(dict(fl)))
                out["floors"] = old_floors
        elif k == "facilities":
            if isinstance(v, list):
                cur_facs = wr.normalize_facilities(out.get("facilities"))
                fac_idx = {f["tag"]: i for i, f in enumerate(cur_facs)}
                for nf in wr.normalize_facilities(v):
                    if nf["tag"] in fac_idx:
                        cur_facs[fac_idx[nf["tag"]]] = nf
                    else:
                        fac_idx[nf["tag"]] = len(cur_facs)
                        cur_facs.append(nf)
                out["facilities"] = cur_facs
        else:
            out[k] = copy.deepcopy(v)
    if "shape_cells" not in new_bld and old_bld and "shape_cells" in old_bld:
        out["shape_cells"] = copy.deepcopy(old_bld["shape_cells"])
    return out


def _unwrap_slice_payload(data: Any, expected_scope: str) -> tuple[bool, Any, str]:
    """校验并解包页面级导入结构：绝不把其他页面的文件或错误类型导入当前页面。"""
    if not isinstance(data, Mapping):
        return False, None, "导入内容必须是 JSON/YAML 对象或兼容列表。"
    if "living_world_slice" in data or "page_scope" in data:
        ps = str(data.get("page_scope") or "").strip()
        if ps != expected_scope:
            got_label = _PAGE_LABELS.get(ps, ps or "未知页面")
            exp_label = _PAGE_LABELS.get(expected_scope, expected_scope)
            return False, None, f"文件页面类型不匹配：该文件属于【{got_label}】，不能导入到【{exp_label}】。"
        inner = data.get("data")
        if not isinstance(inner, Mapping):
            return False, None, "页面数据包缺少 data 对象。"
        return True, dict(inner), ""
    if "world_config" in data and expected_scope != "full_pack":
        return False, None, (
            "检测到这是【给TA的世界 完整世界包】，不是单页数据包。"
            "为防止误替换整套世界数据，请改用「完整世界包导入」入口，或使用本页导出格式。"
        )
    return True, dict(data), ""


def export_page_slice(pack: Mapping[str, Any], page_scope: str, target_key: str = "") -> tuple[bool, dict[str, Any], str]:
    """导出指定页面的独立数据包或完整世界包。"""
    if page_scope not in VALID_PAGE_SCOPES:
        return False, {}, f"未知导出页面：{page_scope}"
    if page_scope == "full_pack":
        return True, copy.deepcopy(dict(pack)), ""

    meta = pack.get("pack_meta") if isinstance(pack.get("pack_meta"), Mapping) else {}
    wc = pack.get("world_config") if isinstance(pack.get("world_config"), Mapping) else {}
    data_out: dict[str, Any] = {}

    if page_scope == "world_map":
        data_out = {
            "desc": meta.get("desc", ""),
            "world_style": meta.get("world_style", "modern"),
            "map_width": meta.get("map_width"),
            "map_height": meta.get("map_height"),
            "world_map_image_ref": meta.get("world_map_image_ref", ""),
            "nations": copy.deepcopy(wc.get("nations") or []),
            "world_terrains": copy.deepcopy(wc.get("world_terrains") or []),
            "cities": [
                {
                    k: copy.deepcopy(c[k])
                    for k in ("name", "region", "nation_id", "is_capital", "is_mobile", "mobile_orbit", "climate", "desc", "landmarks", "foods", "weathers", "local_npcs", "stay_days", "pos", "image_ref", "locked")
                    if k in c
                }
                for c in (wc.get("cities") or [])
                if isinstance(c, Mapping)
            ],
            "routes": copy.deepcopy(wc.get("routes") or []),
            "route_disruptions": copy.deepcopy(wc.get("route_disruptions") or []),
        }
    elif page_scope == "city_interior":
        cname = str(target_key or "").strip()
        city_obj = next((c for c in (wc.get("cities") or []) if isinstance(c, Mapping) and c.get("name") == cname), None)
        if not city_obj:
            return False, {}, f"找不到要导出的城市【{cname or '未指定'}】。"
        data_out = {
            "city_name": cname,
            "city_image_ref": city_obj.get("image_ref", ""),
            "city_terrains": copy.deepcopy(city_obj.get("city_terrains") or []),
            "landmarks": copy.deepcopy(city_obj.get("landmarks") or []),
            "buildings": copy.deepcopy(city_obj.get("buildings") or []),
        }
    elif page_scope == "residence_layout":
        data_out = {
            "travel_subject": meta.get("travel_subject", "mobile_base"),
            "carrier_type": meta.get("carrier_type", "apartment"),
            "base_name": meta.get("base_name", ""),
            "base_floors": _export_label_defaults(wc.get("base_floors"), "corridors"),
            "indoor_zones": _export_label_defaults(wc.get("indoor_zones"), "furniture"),
        }
    elif page_scope == "ecology_roster":
        data_out = {
            "away_tracking_policy": meta.get("away_tracking_policy", "by_character"),
            "away_verb": meta.get("away_verb", "外出"),
            "event_seeds": copy.deepcopy(wc.get("event_seeds") or []),
            "weathers": copy.deepcopy(wc.get("weathers") or []),
            "breakfast_meals": copy.deepcopy(wc.get("breakfast_meals") or []),
            "base_meals": copy.deepcopy(wc.get("base_meals") or []),
            "carry_items": copy.deepcopy(wc.get("carry_items") or []),
            "backup_wardrobe": copy.deepcopy(wc.get("backup_wardrobe") or []),
            "festivals": copy.deepcopy(wc.get("festivals") or {}),
            "terrain_events": copy.deepcopy(wc.get("terrain_events") or {}),
            "weather_events": copy.deepcopy(wc.get("weather_events") or {}),
            "status_slots": copy.deepcopy(wc.get("status_slots") or []),
            "roster": [
                {**copy.deepcopy(dict(row)), **normalize_roster_traits(row)}
                for row in (wc.get("roster") or []) if isinstance(row, Mapping)
            ],
            "mutex_rules": copy.deepcopy(wc.get("mutex_rules") or []),
            "forbidden_characters": copy.deepcopy(wc.get("forbidden_characters") or []),
        }
    elif page_scope == "lore_and_dict":
        data_out = {
            "lore_entries": copy.deepcopy(pack.get("lore_entries") or []),
            "characters_dict": copy.deepcopy(pack.get("characters_dict") or []),
            "persona_splits": copy.deepcopy(pack.get("persona_splits") or {}),
            "flavor_eggs": copy.deepcopy(pack.get("flavor_eggs") or []),
        }
    elif page_scope == "template_transport":
        data_out = {
            "world_template": meta.get("world_template", "modern"),
            "template_gen_scope": copy.deepcopy(meta.get("template_gen_scope") or {}),
            "transport_modes": copy.deepcopy(wc.get("transport_modes") or []),
            "city_facilities": {
                str(c.get("name")): [
                    {"id": b.get("id"), "name": b.get("name"), "facilities": copy.deepcopy(b.get("facilities") or [])}
                    for b in (c.get("buildings") or [])
                    if isinstance(b, Mapping) and b.get("facilities")
                ]
                for c in (wc.get("cities") or [])
                if isinstance(c, Mapping) and any(isinstance(b, Mapping) and b.get("facilities") for b in (c.get("buildings") or []))
            },
            "route_services": [
                {
                    "from": r.get("from"), "to": r.get("to"), "one_way": bool(r.get("one_way")),
                    "route_type": r.get("route_type", "land"), "terrains": copy.deepcopy(r.get("terrains") or []),
                    "services": copy.deepcopy(r.get("services")),
                }
                for r in (wc.get("routes") or [])
                if isinstance(r, Mapping) and ("services" in r or r.get("route_type"))
            ],
        }

    envelope = {
        "living_world_slice": 1,
        "page_scope": page_scope,
        "page_label": _PAGE_LABELS.get(page_scope, page_scope),
        "target_key": str(target_key or "").strip(),
        "exported_at": dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "data": data_out,
    }
    return True, envelope, ""


def preview_and_plan_page_import(
    *,
    active_pack: Mapping[str, Any],
    pack_version: str,
    page_scope: str,
    raw_text: str,
    filename_hint: str = "",
    format_hint: str = "auto",
    target_key: str = "",
    validate_full_pack_fn: Any = None,
) -> dict[str, Any]:
    """统一纯只读导入预览：产出绑定版本与内容指纹的 preview_token 以及零歧义合并计划。"""
    if page_scope not in VALID_PAGE_SCOPES:
        return {"ok": False, "message": f"未知页面类型：{page_scope}"}

    data, parse_err = ls.parse_import_raw_text(raw_text, filename_hint=filename_hint)
    if parse_err:
        return {"ok": False, "message": parse_err}
    content_hash = ls.calc_content_hash(raw_text)

    if page_scope == "full_pack":
        fmt_h = ls.normalize_format_hint(format_hint)
        if fmt_h not in {"auto", "living_world_pack"}:
            return {"ok": False, "message": f"完整世界包入口仅允许导入完整世界包，不支持格式 {fmt_h}。"}
        if not (isinstance(data, Mapping) and "world_config" in data):
            return {"ok": False, "message": "所选文件不是完整世界包（缺少 world_config）。"}
        if callable(validate_full_pack_fn):
            ok_v, err_v = validate_full_pack_fn(data)
            if not ok_v:
                return {"ok": False, "message": err_v}
        wc = data.get("world_config", {})
        counts = {
            "cities": len(wc.get("cities") or []),
            "routes": len(wc.get("routes") or []),
            "zones": len(wc.get("indoor_zones") or []),
            "lore_entries": len(data.get("lore_entries") or []),
            "characters_dict": len(data.get("characters_dict") or []),
        }
        tok = ls.build_preview_token(
            page_scope="full_pack", target_key="", filename_hint=filename_hint,
            resolved_format="living_world_pack", content_hash=content_hash, pack_version=pack_version,
        )
        return {
            "ok": True,
            "page_scope": "full_pack",
            "needs_format_choice": False,
            "can_import": True,
            "is_high_risk": True,
            "format": "living_world_pack",
            "resolved_format": "living_world_pack",
            "content_hash": content_hash,
            "preview_token": tok,
            "pack_version": pack_version,
            "counts": counts,
            "summary": counts,
            "items": [],
            "message": (
                f"高危操作：完整世界包【{(data.get('pack_meta') or {}).get('name', '未命名')}】将完整替换现有地图、路线、房间、人物与世界书"
                f"（含城市 {counts['cities']} 座、路线 {counts['routes']} 条、房间 {counts['zones']} 个、世界书 {counts['lore_entries']} 条）。"
            ),
        }

    if page_scope == "lore_and_dict":
        fmt_h = ls.normalize_format_hint(format_hint)
        if isinstance(data, Mapping) and ("living_world_slice" in data or "page_scope" in data):
            ok_u, inner, err_u = _unwrap_slice_payload(data, "lore_and_dict")
            if not ok_u:
                return {"ok": False, "message": err_u}
            lore_in = inner.get("lore_entries") or []
            ok_lv, err_lv = ls.validate_lore_entries(lore_in)
            if not ok_lv:
                return {"ok": False, "message": err_lv}
            norm_lore = ls.normalize_lore_entries(lore_in)
            tok = ls.build_preview_token(
                page_scope="lore_and_dict", target_key="", filename_hint=filename_hint,
                resolved_format="page_slice_lore", content_hash=content_hash, pack_version=pack_version,
            )
            counts = {"total": len(norm_lore), "characters_dict": len(inner.get("characters_dict") or []), "convert": len(norm_lore), "disable_draft": 0, "skip": 0, "new_count": 0, "update_count": 0, "coexist_count": 0}
            existing_ids = {str(e.get("id") or "") for e in (active_pack.get("lore_entries") or []) if isinstance(e, Mapping)}
            for it in norm_lore:
                if it["id"] in existing_ids:
                    counts["update_count"] += 1
                else:
                    counts["new_count"] += 1
            return {
                "ok": True, "page_scope": "lore_and_dict", "needs_format_choice": False, "can_import": True,
                "format": "page_slice_lore", "resolved_format": "page_slice_lore",
                "content_hash": content_hash, "preview_token": tok, "pack_version": pack_version,
                "counts": counts, "summary": counts, "items": [],
                "message": f"扩展世界书页面数据包：含词条 {len(norm_lore)} 条（新增 {counts['new_count']} / 按ID更新 {counts['update_count']}）、人物快查 {counts['characters_dict']} 条（不动地图与日程）。",
                "_slice_inner": inner,
            }

        detected = ls.detect_import_format(data, filename_hint=filename_hint)
        if fmt_h == "auto":
            if detected["confidence"] != "high":
                return {
                    "ok": True, "page_scope": "lore_and_dict", "needs_format_choice": True, "can_import": False,
                    "format": detected["format"], "resolved_format": detected["format"],
                    "content_hash": content_hash, "preview_token": "", "pack_version": pack_version,
                    "candidates": detected.get("candidates") or ["zhalslar_229", "sillytavern"],
                    "counts": {}, "summary": {}, "items": [], "message": detected["reason"],
                }
            resolved_fmt = detected["format"]
        else:
            resolved_fmt = fmt_h

        if resolved_fmt == "living_world_pack":
            return {"ok": False, "message": "世界书页面仅合并词条与人物字典，不接受完整世界包。若需替换整包请使用「完整世界包导入」入口。"}
        if resolved_fmt == "characters_dict":
            raw_chars = data.get("characters_dict") if isinstance(data, Mapping) else data
            if not isinstance(raw_chars, list):
                return {"ok": False, "message": "所选格式为人物字典，但文件不是人物列表或不含 characters_dict。"}
            valid = [x for x in raw_chars if isinstance(x, Mapping) and str(x.get("name") or "").strip()]
            tok = ls.build_preview_token(
                page_scope="lore_and_dict", target_key="", filename_hint=filename_hint,
                resolved_format="characters_dict", content_hash=content_hash, pack_version=pack_version,
            )
            counts = {"total": len(valid), "keep": len(valid), "convert": 0, "disable_draft": 0, "skip": len(raw_chars) - len(valid)}
            return {
                "ok": True, "page_scope": "lore_and_dict", "needs_format_choice": False, "can_import": bool(valid),
                "format": "characters_dict", "resolved_format": "characters_dict",
                "content_hash": content_hash, "preview_token": tok, "pack_version": pack_version,
                "counts": counts, "summary": counts, "items": [],
                "message": f"人物快查字典：共 {len(valid)} 条有效词条（仅合并新增词条与外号，不动地图与日程）。",
                "_characters_raw": valid,
            }
        if resolved_fmt in {"zhalslar_229", "sillytavern"}:
            if not ((isinstance(data, Mapping) and "entries" in data) or isinstance(data, list)):
                return {"ok": False, "message": "所选扩展世界书文件不包含 entries 或条目列表。"}
            plan = ls.plan_worldbook_import(data, active_pack.get("lore_entries") or [], fmt=resolved_fmt, filename_hint=filename_hint)
            c = plan["counts"]
            tok = ls.build_preview_token(
                page_scope="lore_and_dict", target_key="", filename_hint=filename_hint,
                resolved_format=resolved_fmt, content_hash=content_hash, pack_version=pack_version,
            )
            label = "标准 YAML 扩展世界书" if resolved_fmt == "zhalslar_229" else "标准 JSON 扩展世界书"
            return {
                "ok": True, "page_scope": "lore_and_dict", "needs_format_choice": False,
                "can_import": len(plan["operations"]) > 0,
                "format": resolved_fmt, "resolved_format": resolved_fmt,
                "content_hash": content_hash, "preview_token": tok, "pack_version": pack_version,
                "counts": c, "summary": c, "items": plan["items"],
                "message": (
                    f"按【{label}】预览：共 {c['total']} 条，转换 {c['convert']} 条、禁用草稿 {c['disable_draft']} 条、跳过 {c['skip']} 条"
                    f"（新增 {c['new_count']} / 同书按ID更新 {c['update_count']} / 同名并存 {c['coexist_count']}）。导入不动地图与当天日程。"
                ),
                "_worldbook_plan": plan,
            }
        return {"ok": False, "message": "未识别的世界书格式。"}

    ok_u, inner, err_u = _unwrap_slice_payload(data, page_scope)
    if not ok_u:
        return {"ok": False, "message": err_u}

    items_preview: list[dict[str, Any]] = []
    counts = {"total": 0, "new_count": 0, "update_count": 0, "conflict_count": 0, "skip_count": 0}
    wc_cur = active_pack.get("world_config") if isinstance(active_pack.get("world_config"), Mapping) else {}
    can_import = True

    if page_scope == "world_map":
        in_cities = [c for c in (inner.get("cities") or []) if isinstance(c, Mapping) and str(c.get("name") or "").strip()]
        in_routes = [r for r in (inner.get("routes") or []) if isinstance(r, Mapping)]
        in_terr = [t for t in (inner.get("world_terrains") or []) if isinstance(t, Mapping)]
        cur_cities = {str(c.get("name")): c for c in (wc_cur.get("cities") or []) if isinstance(c, Mapping)}
        counts["total"] = len(in_cities) + len(in_routes) + len(in_terr)
        for c in in_cities:
            cn = str(c["name"]).strip()
            ex = cur_cities.get(cn)
            if ex and ls._safe_bool(ex.get("locked"), False):
                counts["conflict_count"] += 1
                items_preview.append({"name": f"城市：{cn}", "action": "skip", "reason": "目标城市已锁定(locked)，将跳过位置覆盖"})
            elif ex:
                counts["update_count"] += 1
                items_preview.append({"name": f"城市：{cn}", "action": "update", "reason": "合并城市坐标与属性（保留已有城内建筑与设施）"})
            else:
                counts["new_count"] += 1
                items_preview.append({"name": f"城市：{cn}", "action": "add", "reason": "新增城市节点"})
        msg = f"世界地图页预览：城市 {len(in_cities)} 座、路线 {len(in_routes)} 条、地形 {len(in_terr)} 块（不覆盖城内建筑、人物与世界书）。"

    elif page_scope == "city_interior":
        cname = str(target_key or inner.get("city_name") or "").strip()
        city_obj = next((c for c in (wc_cur.get("cities") or []) if isinstance(c, Mapping) and c.get("name") == cname), None)
        if not city_obj:
            return {"ok": False, "message": f"找不到目标城市【{cname or '未指定'}】，无法预览城内布局。"}
        in_blds = [b for b in (inner.get("buildings") or []) if isinstance(b, Mapping)]
        cur_blds = [b for b in (city_obj.get("buildings") or []) if isinstance(b, Mapping)]
        by_id = {str(b.get("id")): b for b in cur_blds if b.get("id")}
        bld_name_to_id = {str(ob.get("name") or "").strip(): str(ob.get("id") or "") for ob in cur_blds if str(ob.get("name") or "").strip()}
        seen_in_ids: set[str] = set()
        sim_blds = {str(b.get("id")): copy.deepcopy(dict(b)) for b in cur_blds if b.get("id")}
        counts["total"] = len(in_blds)

        for idx, b in enumerate(in_blds):
            bid = str(b.get("id") or "").strip()
            raw_bnm = str(b.get("name") or "").strip()
            bnm = raw_bnm or f"建筑#{idx + 1}"
            if not bid:
                counts["skip_count"] += 1
                items_preview.append({"name": bnm, "action": "skip", "reason": "缺少稳定 id，不能仅凭名称覆盖，已跳过"})
                continue
            if bid not in by_id and not raw_bnm:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": bnm, "action": "conflict", "reason": "新增建筑缺少有效名称(name)，为防保存后被丢弃已阻止"})
                continue
            if bid in seen_in_ids:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{bnm} ({bid})", "action": "conflict", "reason": "导入文件内存在重复建筑 id"})
                continue
            seen_in_ids.add(bid)
            ex = by_id.get(bid)
            if ex and ls._safe_bool(ex.get("locked"), False):
                counts["conflict_count"] += 1
                items_preview.append({"name": bnm, "action": "skip", "reason": "现有建筑已锁定(locked)，保留原位置与形状"})
                continue
            if bnm and bnm in bld_name_to_id and bld_name_to_id[bnm] != bid:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{bnm} ({bid})", "action": "conflict", "reason": f"存在同名不同 ID 的建筑 ({bld_name_to_id[bnm]})，已阻止冲突"})
                continue
            old_bnm = str((ex or {}).get("name") or "").strip()
            if old_bnm and old_bnm != bnm and bld_name_to_id.get(old_bnm) == bid:
                bld_name_to_id.pop(old_bnm, None)
            if bnm:
                bld_name_to_id[bnm] = bid

            if isinstance(b.get("floors"), list):
                ex_floors = [f for f in ((ex or {}).get("floors") or []) if isinstance(f, Mapping)]
                ex_fl_by_id = {str(f.get("id")): f for f in ex_floors if f.get("id")}
                ex_fl_by_name = {str(f.get("name") or "").strip(): str(f.get("id") or "") for f in ex_floors if str(f.get("name") or "").strip()}
                seen_fl_ids: set[str] = set()
                floor_err = False
                for fl_idx, fl in enumerate(b["floors"]):
                    if not isinstance(fl, Mapping):
                        continue
                    fid = str(fl.get("id") or "").strip()
                    raw_fnm = str(fl.get("name") or "").strip()
                    fnm = raw_fnm or f"楼层#{fl_idx + 1}"
                    if not fid:
                        counts["skip_count"] += 1
                        items_preview.append({"name": f"{bnm} · {fnm}", "action": "skip", "reason": "内部楼层缺少稳定 id，已跳过"})
                        continue
                    if fid not in ex_fl_by_id and not raw_fnm:
                        counts["conflict_count"] += 1
                        can_import = False
                        floor_err = True
                        items_preview.append({"name": f"{bnm} · {fnm}", "action": "conflict", "reason": "新增内部楼层缺少有效名称(name)，已阻止"})
                        continue
                    if fid in seen_fl_ids:
                        counts["conflict_count"] += 1
                        can_import = False
                        floor_err = True
                        items_preview.append({"name": f"{bnm} · {fnm} ({fid})", "action": "conflict", "reason": "内部存在重复楼层 id"})
                        continue
                    seen_fl_ids.add(fid)
                    ex_fl = ex_fl_by_id.get(fid)
                    if ex_fl and ls._safe_bool(ex_fl.get("locked"), False):
                        items_preview.append({"name": f"{bnm} · {fnm}", "action": "skip", "reason": "内部楼层已锁定(locked)，将保留原样"})
                        continue
                    if fnm and fnm in ex_fl_by_name and ex_fl_by_name[fnm] != fid:
                        counts["conflict_count"] += 1
                        can_import = False
                        floor_err = True
                        items_preview.append({"name": f"{bnm} · {fnm} ({fid})", "action": "conflict", "reason": f"内部存在同名不同 ID 的楼层 ({ex_fl_by_name[fnm]})，已阻止冲突或静默丢弃"})
                        continue
                    old_fnm = str((ex_fl or {}).get("name") or "").strip()
                    if old_fnm and old_fnm != fnm and ex_fl_by_name.get(old_fnm) == fid:
                        ex_fl_by_name.pop(old_fnm, None)
                    if fnm:
                        ex_fl_by_name[fnm] = fid

                    ex_rms = [r for r in ((ex_fl or {}).get("rooms") or []) if isinstance(r, Mapping)]
                    merged_fl_sim = _merge_floor_obj(ex_fl, fl, merge_rooms=False)
                    f_cols = ls._safe_int(merged_fl_sim.get("grid_cols"), 20, 6, 64)
                    f_rows = ls._safe_int(merged_fl_sim.get("grid_rows"), 14, 4, 48)
                    fl_shape_rel = normalize_shape_cells(merged_fl_sim.get("shape_cells"), f_cols, f_rows)
                    fl_outline = {(c[0], c[1]) for c in fl_shape_rel} if fl_shape_rel is not None else None
                    sim_rms = {str(r.get("id") or f"__old_{i}"): copy.deepcopy(dict(r)) for i, r in enumerate(ex_rms)}
                    if isinstance(fl.get("rooms"), list):
                        ex_rm_by_id = {str(r.get("id")): r for r in ex_rms if r.get("id")}
                        ex_rm_by_name = {str(r.get("name") or "").strip(): str(r.get("id") or "") for r in ex_rms if str(r.get("name") or "").strip()}
                        seen_rm_ids: set[str] = set()
                        for rm_idx, rm in enumerate(fl["rooms"]):
                            if not isinstance(rm, Mapping):
                                continue
                            rid = str(rm.get("id") or "").strip()
                            raw_rnm = str(rm.get("name") or "").strip()
                            rnm = raw_rnm or f"房间#{rm_idx + 1}"
                            if not rid:
                                counts["skip_count"] += 1
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm}", "action": "skip", "reason": "内部房间缺少稳定 id，不能按名称匹配，已跳过"})
                                continue
                            if rid not in ex_rm_by_id and not raw_rnm:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm}", "action": "conflict", "reason": "新增内部房间缺少有效名称(name)，为防保存后被静默丢弃已阻止"})
                                continue
                            if rid in seen_rm_ids:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm} ({rid})", "action": "conflict", "reason": "内部存在重复房间 id"})
                                continue
                            seen_rm_ids.add(rid)
                            ex_rm = ex_rm_by_id.get(rid)
                            if ex_rm and ls._safe_bool(ex_rm.get("locked"), False):
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm}", "action": "skip", "reason": "内部房间已锁定(locked)，将保留原布局"})
                                continue
                            if rnm and rnm in ex_rm_by_name and ex_rm_by_name[rnm] != rid:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm} ({rid})", "action": "conflict", "reason": f"存在同名不同 ID 的房间 ({ex_rm_by_name[rnm]})，已阻止覆盖或静默丢弃"})
                                continue
                            old_rnm = str((ex_rm or {}).get("name") or "").strip()
                            if old_rnm and old_rnm != rnm and ex_rm_by_name.get(old_rnm) == rid:
                                ex_rm_by_name.pop(old_rnm, None)
                            if rnm:
                                ex_rm_by_name[rnm] = rid
                            cand_rm = _merge_room_obj(ex_rm, rm)
                            bad_rf = check_furniture_inside_shape(cand_rm)
                            if bad_rf:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{rnm}", "action": "conflict", "reason": f"家具将落在新形状外：{'、'.join(bad_rf)}"})
                                continue
                            sim_rms[rid] = cand_rm

                    # 未传 rooms 时照常校验走廊越界及与已有房间碰撞
                    fl_cells: dict[tuple[int, int], str] = {}
                    for cor_idx, cor in enumerate(merged_fl_sim.get("corridors") or []):
                        if not isinstance(cor, Mapping):
                            continue
                        try:
                            cx, cy = int(cor.get("x", 0)), int(cor.get("y", 0))
                            cw, ch = int(cor.get("w", 1)), int(cor.get("h", 1))
                        except (TypeError, ValueError):
                            counts["conflict_count"] += 1
                            can_import = False
                            floor_err = True
                            items_preview.append({"name": f"{bnm}·{fnm}·走廊#{cor_idx + 1}", "action": "conflict", "reason": "走廊坐标格式无效"})
                            continue
                        if cx < 0 or cy < 0 or cw < 1 or ch < 1 or cx + cw > f_cols or cy + ch > f_rows:
                            counts["conflict_count"] += 1
                            can_import = False
                            floor_err = True
                            items_preview.append({"name": f"{bnm}·{fnm}·{cor.get('label', '走廊')}", "action": "conflict", "reason": f"走廊越出楼层范围 ({f_cols}×{f_rows})"})
                            continue
                        cor_out = False
                        for dy in range(ch):
                            for dx in range(cw):
                                if fl_outline is not None and (cx + dx, cy + dy) not in fl_outline:
                                    cor_out = True
                                    break
                                fl_cells[(cx + dx, cy + dy)] = f"走廊({cor.get('label', '走廊')})"
                            if cor_out:
                                break
                        if cor_out:
                            counts["conflict_count"] += 1
                            can_import = False
                            floor_err = True
                            items_preview.append({"name": f"{bnm}·{fnm}·{cor.get('label', '走廊')}", "action": "conflict", "reason": "走廊超出楼层异形外轮廓范围"})
                            continue

                    for s_rid, s_rm in sim_rms.items():
                        r_lay = s_rm.get("layout")
                        if isinstance(r_lay, Mapping):
                            rx, ry = ls._safe_int(r_lay.get("x"), -1), ls._safe_int(r_lay.get("y"), -1)
                            rw, rh = ls._safe_int(r_lay.get("w"), 0), ls._safe_int(r_lay.get("h"), 0)
                            if rx < 0 or ry < 0 or rw < 1 or rh < 1 or rx + rw > f_cols or ry + rh > f_rows:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{s_rm.get('name') or s_rid}", "action": "conflict", "reason": f"内部房间越出楼层范围 ({f_cols}×{f_rows})"})
                                continue
                        for cell in get_item_occupied_cells(s_rm, f_cols, f_rows):
                            if fl_outline is not None and cell not in fl_outline:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{s_rm.get('name') or s_rid}", "action": "conflict", "reason": f"内部房间在格子 {cell} 超出楼层异形外轮廓范围"})
                                break
                            if cell in fl_cells:
                                counts["conflict_count"] += 1
                                can_import = False
                                floor_err = True
                                items_preview.append({"name": f"{bnm}·{fnm}·{s_rm.get('name') or s_rid}", "action": "conflict", "reason": f"内部房间在格子 {cell} 与「{fl_cells[cell]}」冲突"})
                                break
                            fl_cells[cell] = str(s_rm.get("name") or s_rid)
                if floor_err:
                    continue

            cand = _merge_building_obj(ex, b)
            lay = cand.get("layout")
            if isinstance(lay, Mapping):
                try:
                    lx, ly = int(lay["x"]), int(lay["y"])
                    lw, lh = int(lay.get("w", cand.get("w", 2))), int(lay.get("h", cand.get("h", 2)))
                except Exception:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": bnm, "action": "conflict", "reason": "网格坐标格式无效"})
                    continue
                if lx < 0 or ly < 0 or lw < 1 or lh < 1 or lx + lw > 18 or ly + lh > 12:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": bnm, "action": "conflict", "reason": f"建筑越出 18×12 城内网格 ({lx},{ly},{lw}×{lh})"})
                    continue
            sim_blds[bid] = cand
            if ex:
                counts["update_count"] += 1
                items_preview.append({"name": bnm, "action": "update", "reason": "按稳定 ID 合并坐标、形状与建筑属性"})
            else:
                counts["new_count"] += 1
                items_preview.append({"name": bnm, "action": "add", "reason": "新增城内建筑"})

        placed_cells: dict[tuple[int, int], str] = {}
        for bid, b in sim_blds.items():
            for cell in get_item_occupied_cells(b, 18, 12):
                if cell in placed_cells:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": str(b.get("name") or bid), "action": "conflict", "reason": f"实际占地在格子 {cell} 与「{placed_cells[cell]}」重叠"})
                    break
                placed_cells[cell] = str(b.get("name") or bid)
        msg = f"城内布局预览【{cname}】：共 {len(in_blds)} 座建筑（新增 {counts['new_count']} / 更新 {counts['update_count']} / 跳过 {counts['skip_count']} / 冲突 {counts['conflict_count']}），不影响其他城市与日常。"

    elif page_scope == "residence_layout":
        in_floors = [f for f in (inner.get("base_floors") or []) if isinstance(f, Mapping)]
        if any(isinstance(f.get("rooms"), list) and len(f.get("rooms")) > 0 for f in in_floors):
            return {"ok": False, "message": "住所房间唯一权威来源为 indoor_zones；拒绝在 base_floors[].rooms 中携带房间数据。"}
        in_zones = [z for z in (inner.get("indoor_zones") or []) if isinstance(z, Mapping)]
        cur_zones = [z for z in (wc_cur.get("indoor_zones") or []) if isinstance(z, Mapping)]
        cur_floors = [f for f in (wc_cur.get("base_floors") or []) if isinstance(f, Mapping)]
        fl_map = {str(f.get("id")): copy.deepcopy(dict(f)) for f in cur_floors if f.get("id")}
        fl_name_to_id = {str(f.get("name") or "").strip(): str(f.get("id") or "") for f in cur_floors if str(f.get("name") or "").strip()}
        seen_fl_ids: set[str] = set()
        for f in in_floors:
            fid_s = str(f.get("id") or "").strip()
            fnm_s = str(f.get("name") or "").strip()
            if not fid_s:
                counts["skip_count"] += 1
                items_preview.append({"name": fnm_s or "未命名楼层", "action": "skip", "reason": "楼层缺少稳定 id，已跳过"})
                continue
            if fid_s in seen_fl_ids:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{fnm_s or fid_s} ({fid_s})", "action": "conflict", "reason": "导入文件内存在重复楼层 id"})
                continue
            seen_fl_ids.add(fid_s)
            ex_fl = fl_map.get(fid_s)
            if ex_fl and ls._safe_bool(ex_fl.get("locked"), False):
                items_preview.append({"name": fnm_s or fid_s, "action": "skip", "reason": "现有楼层已锁定(locked)，保留原样"})
                continue
            if fnm_s and fnm_s in fl_name_to_id and fl_name_to_id[fnm_s] != fid_s:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{fnm_s} ({fid_s})", "action": "conflict", "reason": f"存在同名不同 ID 的楼层 ({fl_name_to_id[fnm_s]})，已阻止覆盖"})
                continue
            old_fl_nm = str((ex_fl or {}).get("name") or "").strip()
            if old_fl_nm and old_fl_nm != fnm_s and fl_name_to_id.get(old_fl_nm) == fid_s:
                fl_name_to_id.pop(old_fl_nm, None)
            fl_map[fid_s] = _merge_floor_obj(ex_fl, f, merge_rooms=False)
            if fnm_s:
                fl_name_to_id[fnm_s] = fid_s
        by_id = {str(z.get("id")): z for z in cur_zones if z.get("id")}
        z_name_to_id = {str(z.get("name") or "").strip(): str(z.get("id") or "") for z in cur_zones if str(z.get("name") or "").strip()}
        sim_zones = {str(z.get("id")): copy.deepcopy(dict(z)) for z in cur_zones if z.get("id")}
        seen_ids: set[str] = set()
        counts["total"] = len(in_zones)
        for idx, z in enumerate(in_zones):
            zid = str(z.get("id") or "").strip()
            znm = str(z.get("name") or f"房间#{idx + 1}").strip()
            if not zid:
                counts["skip_count"] += 1
                items_preview.append({"name": znm, "action": "skip", "reason": "缺少稳定 id，已跳过"})
                continue
            if zid in seen_ids:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{znm} ({zid})", "action": "conflict", "reason": "存在重复房间 id"})
                continue
            seen_ids.add(zid)
            ex = by_id.get(zid)
            if ex and ls._safe_bool(ex.get("locked"), False):
                counts["conflict_count"] += 1
                items_preview.append({"name": znm, "action": "skip", "reason": "现有房间已锁定(locked)，保留原位置与形状"})
                continue
            if znm and znm in z_name_to_id and z_name_to_id[znm] != zid:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": f"{znm} ({zid})", "action": "conflict", "reason": f"存在同名不同 ID 的房间 ({z_name_to_id[znm]})，已阻止覆盖或静默丢弃"})
                continue
            old_znm = str((ex or {}).get("name") or "").strip()
            if old_znm and old_znm != znm and z_name_to_id.get(old_znm) == zid:
                z_name_to_id.pop(old_znm, None)
            if znm:
                z_name_to_id[znm] = zid
            cand = _merge_room_obj(ex, z)
            if room_error := validate_room_fields(cand):
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": znm, "action": "conflict", "reason": room_error})
                continue
            fid = str(cand.get("floor_id") or "").strip()
            if fid and fid not in fl_map:
                avail_hint = f"当前楼层：{', '.join(fl_map.keys())}" if fl_map else "当前尚无楼层列表(base_floors)"
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({
                    "name": znm,
                    "action": "conflict",
                    "reason": f"房间指定了不存在的楼层 ID「{fid}」（{avail_hint}），已拦截以防错落楼层",
                })
                continue
            if fl_map and not fid:
                if len(fl_map) == 1:
                    fid = next(iter(fl_map.keys()))
                    cand["floor_id"] = fid
                else:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({
                        "name": znm,
                        "action": "conflict",
                        "reason": f"当前存在多个楼层（{', '.join(fl_map.keys())}），房间缺少 floor_id，请明确指定所在楼层",
                    })
                    continue

            fl = fl_map.get(fid)
            cols = ls._safe_int((fl or {}).get("grid_cols"), 20, 6, 64)
            rows = ls._safe_int((fl or {}).get("grid_rows"), 14, 4, 48)
            lay = cand.get("layout")
            if isinstance(lay, Mapping):
                lx, ly = ls._safe_int(lay.get("x"), -1), ls._safe_int(lay.get("y"), -1)
                lw, lh = ls._safe_int(lay.get("w"), 0), ls._safe_int(lay.get("h"), 0)
                if lx < 0 or ly < 0 or lw < 1 or lh < 1 or lx + lw > cols or ly + lh > rows:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": znm, "action": "conflict", "reason": f"房间越出所在楼层范围 ({cols}×{rows})"})
                    continue
            bad_furn = check_furniture_inside_shape(cand)
            if bad_furn:
                counts["conflict_count"] += 1
                can_import = False
                items_preview.append({"name": znm, "action": "conflict", "reason": f"以下家具将落在新形状外：{'、'.join(bad_furn)}"})
                continue
            sim_zones[zid] = cand
            if ex:
                counts["update_count"] += 1
                items_preview.append({"name": znm, "action": "update", "reason": "按稳定 ID 合并房间与家具"})
            else:
                counts["new_count"] += 1
                items_preview.append({"name": znm, "action": "add", "reason": "新增住所房间"})

        # 按楼层检查走廊、房间与载体外轮廓 (floor.shape_cells) 及实际占位重叠
        by_floor_cells: dict[str, dict[tuple[int, int], str]] = {}
        by_floor_outlines: dict[str, set[tuple[int, int]] | None] = {}
        for fl in fl_map.values():
            fid = str(fl.get("id") or "")
            cols = ls._safe_int(fl.get("grid_cols"), 20, 6, 64)
            rows = ls._safe_int(fl.get("grid_rows"), 14, 4, 48)
            sh_rel = normalize_shape_cells(fl.get("shape_cells"), cols, rows)
            fl_out = {(c[0], c[1]) for c in sh_rel} if sh_rel is not None else None
            by_floor_outlines[fid] = fl_out
            cmap = by_floor_cells.setdefault(fid, {})
            for cor_idx, cor in enumerate(fl.get("corridors") or []):
                if isinstance(cor, Mapping):
                    cx, cy = ls._safe_int(cor.get("x"), -1), ls._safe_int(cor.get("y"), -1)
                    cw, ch = ls._safe_int(cor.get("w"), 0), ls._safe_int(cor.get("h"), 0)
                    if cx < 0 or cy < 0 or cw < 1 or ch < 1 or cx + cw > cols or cy + ch > rows:
                        counts["conflict_count"] += 1
                        can_import = False
                        items_preview.append({"name": f"{fl.get('name') or fid}·{cor.get('label', f'走廊#{cor_idx + 1}')}", "action": "conflict", "reason": f"走廊越出楼层范围 ({cols}×{rows})"})
                        continue
                    cor_out = False
                    for dy in range(ch):
                        for dx in range(cw):
                            if fl_out is not None and (cx + dx, cy + dy) not in fl_out:
                                cor_out = True
                                break
                            cmap[(cx + dx, cy + dy)] = f"走廊({cor.get('label', '走廊')})"
                        if cor_out:
                            break
                    if cor_out:
                        counts["conflict_count"] += 1
                        can_import = False
                        items_preview.append({"name": f"{fl.get('name') or fid}·{cor.get('label', f'走廊#{cor_idx + 1}')}", "action": "conflict", "reason": "走廊超出载体异形楼层外轮廓范围"})
                        continue
        for zid, z in sim_zones.items():
            fid = str(z.get("floor_id") or "").strip()
            if fl_map and fid not in fl_map:
                fid = next(iter(fl_map.keys()))
            fl = fl_map.get(fid)
            cols = ls._safe_int((fl or {}).get("grid_cols"), 20, 6, 64)
            rows = ls._safe_int((fl or {}).get("grid_rows"), 14, 4, 48)
            fl_out = by_floor_outlines.get(fid)
            z_lay = z.get("layout")
            if isinstance(z_lay, Mapping):
                zx, zy = ls._safe_int(z_lay.get("x"), -1), ls._safe_int(z_lay.get("y"), -1)
                zw, zh = ls._safe_int(z_lay.get("w"), 0), ls._safe_int(z_lay.get("h"), 0)
                if zx < 0 or zy < 0 or zw < 1 or zh < 1 or zx + zw > cols or zy + zh > rows:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": str(z.get("name") or zid), "action": "conflict", "reason": f"房间越出所属楼层范围 ({cols}×{rows})"})
                    continue
            cmap = by_floor_cells.setdefault(fid, {})
            for cell in get_item_occupied_cells(z, cols, rows):
                if fl_out is not None and cell not in fl_out:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": str(z.get("name") or zid), "action": "conflict", "reason": f"房间在格子 {cell} 超出载体异形楼层外轮廓范围"})
                    break
                if cell in cmap:
                    counts["conflict_count"] += 1
                    can_import = False
                    items_preview.append({"name": str(z.get("name") or zid), "action": "conflict", "reason": f"实际占地在格子 {cell} 与「{cmap[cell]}」冲突"})
                    break
                cmap[cell] = str(z.get("name") or zid)
        msg = f"住所布局预览：楼层 {len(in_floors)} 层、房间 {len(in_zones)} 间（新增 {counts['new_count']} / 更新 {counts['update_count']} / 冲突 {counts['conflict_count']}）。"

    elif page_scope == "ecology_roster":
        expected_keys = {
            "event_seeds", "weathers", "breakfast_meals", "base_meals", "carry_items",
            "backup_wardrobe", "festivals", "terrain_events", "weather_events",
            "status_slots", "roster", "mutex_rules", "forbidden_characters",
            "away_tracking_policy", "away_verb",
        }
        matched = [k for k in expected_keys if k in inner]
        if not matched:
            return {"ok": False, "message": "未检测到天气、饮食、状态槽、节日或人物名单相关字段。"}
        counts["total"] = len(matched)
        counts["update_count"] = len(matched)
        msg = f"生态与人物配置预览：包含 {len(matched)} 项，仅合并对应字段，不动地图、建筑与世界书。"

    elif page_scope == "template_transport":
        modes = wr.normalize_transport_modes(inner.get("transport_modes"))
        city_facs = inner.get("city_facilities") if isinstance(inner.get("city_facilities"), Mapping) else {}
        route_srvs = inner.get("route_services") if isinstance(inner.get("route_services"), list) else []
        counts["total"] = len(modes) + len(city_facs) + len(route_srvs)
        counts["update_count"] = counts["total"]
        msg = f"模板与交通配置预览：交通方式 {len(modes)} 种、城市建筑设施 {len(city_facs)} 城、路线服务 {len(route_srvs)} 条（不删原有城市与路线）。"

    tok = ls.build_preview_token(
        page_scope=page_scope,
        target_key=str(target_key or inner.get("city_name") or "").strip(),
        filename_hint=filename_hint,
        resolved_format=f"page_slice_{page_scope}",
        content_hash=content_hash,
        pack_version=pack_version,
    )
    return {
        "ok": True,
        "page_scope": page_scope,
        "target_key": str(target_key or inner.get("city_name") or "").strip(),
        "needs_format_choice": False,
        "can_import": can_import,
        "format": f"page_slice_{page_scope}",
        "resolved_format": f"page_slice_{page_scope}",
        "content_hash": content_hash,
        "preview_token": tok,
        "pack_version": pack_version,
        "counts": counts,
        "summary": counts,
        "items": items_preview,
        "message": msg,
        "_slice_inner": inner,
    }


def apply_page_import_to_pack(
    *,
    base_pack: Mapping[str, Any],
    preview_res: Mapping[str, Any],
    target_key: str = "",
) -> tuple[bool, dict[str, Any], str]:
    """根据已通过校验的 preview_res 合并数据到 base_pack 副本中（绝不删除未列出的既有条目）。"""
    if preview_res.get("can_import") is False:
        return False, dict(base_pack), str(preview_res.get("message") or "预览存在冲突，已拒绝执行合并。")
    page_scope = str(preview_res.get("page_scope") or "")
    out = copy.deepcopy(dict(base_pack))
    wc = out.setdefault("world_config", {})
    meta = out.setdefault("pack_meta", {})

    if page_scope == "lore_and_dict":
        fmt = str(preview_res.get("resolved_format") or "")
        if fmt in {"zhalslar_229", "sillytavern"}:
            plan = preview_res.get("_worldbook_plan")
            merged, added, updated = ls.apply_worldbook_plan(out.get("lore_entries") or [], plan)
            out["lore_entries"] = merged
            c = plan["counts"]
            return True, out, f"已按预览导入扩展世界书：新增 {added} 条、按同书来源ID更新 {updated} 条（禁用草稿 {c['disable_draft']} 条、跳过 {c['skip']} 条；地图与日程未改动）。"
        if fmt == "characters_dict":
            entries = out.setdefault("characters_dict", [])
            by_name = {str(x.get("name")): x for x in entries if isinstance(x, dict) and x.get("name")}
            added = 0
            for raw in preview_res.get("_characters_raw") or []:
                nm = str(raw["name"]).strip()
                if nm in by_name:
                    by_name[nm]["aliases"] = list(dict.fromkeys(ls._safe_str_list(by_name[nm].get("aliases")) + ls._safe_str_list(raw.get("aliases"))))
                    if not str(by_name[nm].get("desc") or "").strip() and raw.get("desc"):
                        by_name[nm]["desc"] = raw["desc"]
                else:
                    item = dict(raw, name=nm, aliases=ls._safe_str_list(raw.get("aliases")))
                    entries.append(item)
                    by_name[nm] = item
                    added += 1
            return True, out, f"已合并人物字典：新增 {added} 条（地图与日程未改动）。"
        inner = preview_res.get("_slice_inner") or {}
        if isinstance(inner.get("lore_entries"), list):
            ex_list = [copy.deepcopy(e) for e in (out.get("lore_entries") or []) if isinstance(e, dict)]
            by_id = {str(e.get("id")): i for i, e in enumerate(ex_list) if e.get("id")}
            for raw_e in ls.normalize_lore_entries(inner["lore_entries"]):
                eid = raw_e["id"]
                if eid in by_id:
                    ex_list[by_id[eid]] = raw_e
                else:
                    by_id[eid] = len(ex_list)
                    ex_list.append(raw_e)
            out["lore_entries"] = ex_list
        if isinstance(inner.get("characters_dict"), list):
            ex_c = out.setdefault("characters_dict", [])
            c_map = {str(x.get("name")): x for x in ex_c if isinstance(x, dict) and x.get("name")}
            for rc in inner["characters_dict"]:
                if isinstance(rc, Mapping) and str(rc.get("name") or "").strip() and str(rc["name"]).strip() not in c_map:
                    ex_c.append(copy.deepcopy(dict(rc)))
        if isinstance(inner.get("persona_splits"), Mapping):
            out.setdefault("persona_splits", {}).update({k: v for k, v in inner["persona_splits"].items() if str(v or "").strip()})
        if isinstance(inner.get("flavor_eggs"), list):
            out["flavor_eggs"] = list(dict.fromkeys(ls._safe_str_list(out.get("flavor_eggs")) + ls._safe_str_list(inner["flavor_eggs"])))
        return True, out, "已合并世界书与人物词典页面数据（不动地图与日程）。"

    inner = preview_res.get("_slice_inner") or {}

    if page_scope == "world_map":
        if inner.get("desc"):
            meta["desc"] = str(inner["desc"])
        if inner.get("world_style"):
            meta["world_style"] = str(inner["world_style"])
        if inner.get("map_width") is not None:
            meta["map_width"] = inner["map_width"]
        if inner.get("map_height") is not None:
            meta["map_height"] = inner["map_height"]
        if inner.get("world_map_image_ref"):
            meta["world_map_image_ref"] = inner["world_map_image_ref"]
        if isinstance(inner.get("nations"), list):
            ex_n = {str(n.get("id")): i for i, n in enumerate(wc.get("nations") or []) if isinstance(n, Mapping) and n.get("id")}
            n_list = list(wc.get("nations") or [])
            for n in inner["nations"]:
                if isinstance(n, Mapping) and n.get("id"):
                    nid = str(n["id"])
                    if nid in ex_n:
                        n_list[ex_n[nid]] = copy.deepcopy(dict(n))
                    else:
                        ex_n[nid] = len(n_list)
                        n_list.append(copy.deepcopy(dict(n)))
            wc["nations"] = n_list
        if isinstance(inner.get("world_terrains"), list):
            ex_t = {str(t.get("id")): i for i, t in enumerate(wc.get("world_terrains") or []) if isinstance(t, Mapping) and t.get("id")}
            t_list = list(wc.get("world_terrains") or [])
            for t in inner["world_terrains"]:
                if isinstance(t, Mapping) and t.get("id"):
                    tid = str(t["id"])
                    if tid in ex_t:
                        t_list[ex_t[tid]] = copy.deepcopy(dict(t))
                    else:
                        ex_t[tid] = len(t_list)
                        t_list.append(copy.deepcopy(dict(t)))
            wc["world_terrains"] = t_list
        cur_cities = list(wc.get("cities") or [])
        c_by_name = {str(c.get("name")): i for i, c in enumerate(cur_cities) if isinstance(c, Mapping) and c.get("name")}
        for c in inner.get("cities") or []:
            if not isinstance(c, Mapping) or not str(c.get("name") or "").strip():
                continue
            cn = str(c["name"]).strip()
            if cn in c_by_name:
                old_c = copy.deepcopy(dict(cur_cities[c_by_name[cn]]))
                if ls._safe_bool(old_c.get("locked"), False):
                    continue
                for k, v in c.items():
                    if k not in {"buildings", "city_terrains"}:
                        old_c[k] = copy.deepcopy(v)
                cur_cities[c_by_name[cn]] = old_c
            else:
                cur_cities.append(copy.deepcopy(dict(c)))
        wc["cities"] = cur_cities
        if isinstance(inner.get("routes"), list):
            cur_r = list(wc.get("routes") or [])
            route_idx: dict[tuple[str, str], int] = {}
            for i, r in enumerate(cur_r):
                if isinstance(r, Mapping) and r.get("from") and r.get("to"):
                    rf, rt = str(r["from"]).strip(), str(r["to"]).strip()
                    route_idx[(rf, rt)] = i
                    if not ls._safe_bool(r.get("one_way"), False):
                        route_idx[(rt, rf)] = i
            for r in inner["routes"]:
                if not isinstance(r, Mapping) or not r.get("from") or not r.get("to"):
                    continue
                rf, rt = str(r["from"]).strip(), str(r["to"]).strip()
                hit = route_idx.get((rf, rt))
                if hit is not None:
                    ex_r = copy.deepcopy(dict(cur_r[hit]))
                    for k, v in r.items():
                        if k == "services" and "services" in ex_r and ex_r["services"] is not None:
                            continue
                        ex_r[k] = copy.deepcopy(v)
                    cur_r[hit] = ex_r
                else:
                    idx_new = len(cur_r)
                    cur_r.append(copy.deepcopy(dict(r)))
                    route_idx[(rf, rt)] = idx_new
                    if not ls._safe_bool(r.get("one_way"), False):
                        route_idx[(rt, rf)] = idx_new
            wc["routes"] = cur_r
        if isinstance(inner.get("route_disruptions"), list):
            wc["route_disruptions"] = wr.normalize_route_disruptions(inner["route_disruptions"])
        return True, out, "已合并世界地图、地形与城市节点（保留原有建筑、人物与世界书）。"

    if page_scope == "city_interior":
        cname = str(target_key or inner.get("city_name") or "").strip()
        city_obj = next((c for c in (wc.get("cities") or []) if isinstance(c, dict) and c.get("name") == cname), None)
        if not city_obj:
            return False, dict(base_pack), f"找不到城市【{cname}】"
        if inner.get("city_image_ref"):
            city_obj["image_ref"] = inner["city_image_ref"]
        if isinstance(inner.get("landmarks"), list):
            city_obj["landmarks"] = list(dict.fromkeys(ls._safe_str_list(city_obj.get("landmarks")) + ls._safe_str_list(inner["landmarks"])))
        if isinstance(inner.get("city_terrains"), list):
            t_list = list(city_obj.get("city_terrains") or [])
            ex_t = {str(t.get("id")): i for i, t in enumerate(t_list) if isinstance(t, Mapping) and t.get("id")}
            for t in inner["city_terrains"]:
                if isinstance(t, Mapping) and t.get("id"):
                    tid = str(t["id"])
                    if tid in ex_t:
                        merged_t = copy.deepcopy(dict(t_list[ex_t[tid]]))
                        merged_t.update({k: copy.deepcopy(v) for k, v in t.items()})
                        t_list[ex_t[tid]] = merged_t
                    else:
                        t_list.append(copy.deepcopy(dict(t)))
            city_obj["city_terrains"] = t_list
        b_list = list(city_obj.get("buildings") or [])
        by_id = {str(b.get("id")): i for i, b in enumerate(b_list) if isinstance(b, Mapping) and b.get("id")}
        for b in inner.get("buildings") or []:
            if not isinstance(b, Mapping) or not str(b.get("id") or "").strip():
                continue
            bid = str(b["id"]).strip()
            if bid in by_id:
                ex = b_list[by_id[bid]]
                if ls._safe_bool(ex.get("locked"), False):
                    continue
                b_list[by_id[bid]] = _merge_building_obj(ex, b)
            else:
                b_list.append(copy.deepcopy(dict(b)))
        city_obj["buildings"] = b_list
        return True, out, f"已合并城市【{cname}】内部建筑与地形布局（保留未列出的楼层、设施与房间）。"

    if page_scope == "residence_layout":
        if inner.get("carrier_type"):
            meta["carrier_type"] = str(inner["carrier_type"])
        if isinstance(inner.get("base_floors"), list):
            f_list = list(wc.get("base_floors") or [])
            f_by_id = {str(f.get("id")): i for i, f in enumerate(f_list) if isinstance(f, Mapping) and f.get("id")}
            for f in inner["base_floors"]:
                if isinstance(f, Mapping) and f.get("id"):
                    fid = str(f["id"])
                    if fid in f_by_id:
                        if ls._safe_bool(f_list[f_by_id[fid]].get("locked"), False):
                            continue
                        f_list[f_by_id[fid]] = _merge_floor_obj(f_list[f_by_id[fid]], f, merge_rooms=False)
                    else:
                        f_by_id[fid] = len(f_list)
                        f_list.append(copy.deepcopy(dict(f)))
            wc["base_floors"] = f_list
        if isinstance(inner.get("indoor_zones"), list):
            z_list = list(wc.get("indoor_zones") or [])
            z_by_id = {str(z.get("id")): i for i, z in enumerate(z_list) if isinstance(z, Mapping) and z.get("id")}
            for z in inner["indoor_zones"]:
                if not isinstance(z, Mapping) or not str(z.get("id") or "").strip():
                    continue
                zid = str(z["id"]).strip()
                if zid in z_by_id:
                    ex = z_list[z_by_id[zid]]
                    if ls._safe_bool(ex.get("locked"), False):
                        continue
                    z_list[z_by_id[zid]] = _merge_room_obj(ex, z)
                else:
                    z_list.append(copy.deepcopy(dict(z)))
            wc["indoor_zones"] = z_list
        return True, out, "已合并住所楼层、房间与家具布局（保留未列出的走廊与家具，不动其他页面）。"

    if page_scope == "ecology_roster":
        if inner.get("away_tracking_policy"):
            meta["away_tracking_policy"] = str(inner["away_tracking_policy"])
        if inner.get("away_verb"):
            meta["away_verb"] = str(inner["away_verb"])
        for lk in ("weathers", "breakfast_meals", "base_meals", "carry_items", "backup_wardrobe", "forbidden_characters"):
            if isinstance(inner.get(lk), list):
                wc[lk] = list(dict.fromkeys(ls._safe_str_list(wc.get(lk)) + ls._safe_str_list(inner[lk])))
        if isinstance(inner.get("status_slots"), list):
            cur_slots = wr.normalize_status_slots(wc.get("status_slots"))
            s_idx = {s["id"]: i for i, s in enumerate(cur_slots)}
            for ns in wr.normalize_status_slots(inner["status_slots"]):
                if ns["id"] in s_idx:
                    cur_slots[s_idx[ns["id"]]] = ns
                else:
                    s_idx[ns["id"]] = len(cur_slots)
                    cur_slots.append(ns)
            wc["status_slots"] = cur_slots
        if isinstance(inner.get("event_seeds"), list):
            e_list = [copy.deepcopy(dict(e)) for e in (wc.get("event_seeds") or []) if isinstance(e, Mapping)]
            e_map = {str(e.get("name")): i for i, e in enumerate(e_list) if e.get("name")}
            for ev in inner["event_seeds"]:
                if isinstance(ev, Mapping) and (enm := str(ev.get("name") or "").strip()):
                    if enm in e_map:
                        e_list[e_map[enm]].update({k: copy.deepcopy(v) for k, v in ev.items()})
                    else:
                        e_map[enm] = len(e_list)
                        e_list.append(copy.deepcopy(dict(ev)))
            wc["event_seeds"] = e_list
        if isinstance(inner.get("festivals"), Mapping):
            f_dict = wc.setdefault("festivals", {})
            for fk, fv in inner["festivals"].items():
                if isinstance(fv, Mapping) and isinstance(f_dict.get(fk), Mapping):
                    merged_fv = copy.deepcopy(dict(f_dict[fk]))
                    for k, v in fv.items():
                        if k == "foods" and isinstance(v, list):
                            merged_fv["foods"] = list(dict.fromkeys(ls._safe_str_list(merged_fv.get("foods")) + ls._safe_str_list(v)))
                        else:
                            merged_fv[k] = copy.deepcopy(v)
                    f_dict[fk] = merged_fv
                else:
                    f_dict[fk] = copy.deepcopy(fv)
        for ev_map_key in ("terrain_events", "weather_events"):
            if isinstance(inner.get(ev_map_key), Mapping):
                tgt_map = wc.setdefault(ev_map_key, {})
                for mk, mv in inner[ev_map_key].items():
                    if isinstance(mv, list):
                        tgt_map[mk] = list(dict.fromkeys(ls._safe_str_list(tgt_map.get(mk)) + ls._safe_str_list(mv)))
        if isinstance(inner.get("roster"), list):
            r_list = [copy.deepcopy(dict(r)) for r in (wc.get("roster") or []) if isinstance(r, Mapping)]
            r_map = {str(r.get("name")): i for i, r in enumerate(r_list) if r.get("name")}
            for r in inner["roster"]:
                if isinstance(r, Mapping) and (rn := str(r.get("name") or "").strip()):
                    traits = normalize_roster_traits(r)
                    if rn in r_map:
                        ex_r = r_list[r_map[rn]]
                        for k, v in r.items():
                            if k in {"only_cities", "tags", "transport_preferences"} and isinstance(v, list):
                                ex_r[k] = list(dict.fromkeys(ls._safe_str_list(ex_r.get(k)) + ls._safe_str_list(v)))
                            elif k in traits:
                                ex_r[k] = traits[k]
                            else:
                                ex_r[k] = copy.deepcopy(v)
                    else:
                        r_map[rn] = len(r_list)
                        r_list.append({**copy.deepcopy(dict(r)), **traits})
            wc["roster"] = r_list
        if isinstance(inner.get("mutex_rules"), list):
            m_list = [copy.deepcopy(dict(m)) for m in (wc.get("mutex_rules") or []) if isinstance(m, Mapping)]
            m_map = {str(m.get("target")): i for i, m in enumerate(m_list) if m.get("target")}
            for m in inner["mutex_rules"]:
                if isinstance(m, Mapping) and (mt := str(m.get("target") or "").strip()):
                    if mt in m_map:
                        ex_m = m_list[m_map[mt]]
                        for k, v in m.items():
                            if k == "mutex_with" and isinstance(v, list):
                                ex_m[k] = list(dict.fromkeys(ls._safe_str_list(ex_m.get(k)) + ls._safe_str_list(v)))
                            else:
                                ex_m[k] = copy.deepcopy(v)
                    else:
                        m_map[mt] = len(m_list)
                        m_list.append(copy.deepcopy(dict(m)))
            wc["mutex_rules"] = m_list
        return True, out, "已合并天气、事件、状态槽、节日与人物名单配置（不动地图与世界书）。"

    if page_scope == "template_transport":
        if inner.get("world_template"):
            meta["world_template"] = wr.resolve_template_id(str(inner["world_template"]))
        if isinstance(inner.get("template_gen_scope"), Mapping):
            meta.setdefault("template_gen_scope", {}).update(copy.deepcopy(dict(inner["template_gen_scope"])))
        if isinstance(inner.get("transport_modes"), list):
            cur_modes = wr.normalize_transport_modes(wc.get("transport_modes"))
            m_idx = {m["id"]: i for i, m in enumerate(cur_modes)}
            for raw_m in inner["transport_modes"]:
                if not isinstance(raw_m, Mapping):
                    continue
                mid = str(raw_m.get("id") or "").strip()
                if mid and mid in m_idx:
                    merged_raw = copy.deepcopy(cur_modes[m_idx[mid]])
                    merged_raw.update({k: copy.deepcopy(v) for k, v in raw_m.items()})
                    norm_one = wr.normalize_transport_modes([merged_raw])
                    if norm_one:
                        cur_modes[m_idx[mid]] = norm_one[0]
                else:
                    for nm in wr.normalize_transport_modes([raw_m]):
                        m_idx[nm["id"]] = len(cur_modes)
                        cur_modes.append(nm)
            wc["transport_modes"] = cur_modes
        if isinstance(inner.get("city_facilities"), Mapping):
            c_map = {str(c.get("name")): c for c in (wc.get("cities") or []) if isinstance(c, dict) and c.get("name")}
            for cn, fac_entries in inner["city_facilities"].items():
                city_obj = c_map.get(str(cn))
                if not city_obj or not isinstance(fac_entries, list):
                    continue
                b_by_id = {str(b.get("id")): b for b in (city_obj.get("buildings") or []) if isinstance(b, dict) and b.get("id")}
                for fe in fac_entries:
                    if isinstance(fe, Mapping) and fe.get("id") and str(fe["id"]) in b_by_id:
                        bld = b_by_id[str(fe["id"])]
                        cur_facs = wr.normalize_facilities(bld.get("facilities"))
                        fac_idx = {f["tag"]: i for i, f in enumerate(cur_facs)}
                        for nf in wr.normalize_facilities(fe.get("facilities")):
                            if nf["tag"] in fac_idx:
                                cur_facs[fac_idx[nf["tag"]]] = nf
                            else:
                                fac_idx[nf["tag"]] = len(cur_facs)
                                cur_facs.append(nf)
                        bld["facilities"] = cur_facs
        if isinstance(inner.get("route_services"), list):
            r_map = {(str(r.get("from")), str(r.get("to"))): r for r in (wc.get("routes") or []) if isinstance(r, dict)}
            for rs in inner["route_services"]:
                if isinstance(rs, Mapping):
                    rt = r_map.get((str(rs.get("from")), str(rs.get("to"))))
                    if rt:
                        if rs.get("route_type"):
                            rt["route_type"] = wr.normalize_route_type(rs.get("route_type"), "land")
                        if isinstance(rs.get("terrains"), list):
                            rt["terrains"] = list(dict.fromkeys(ls._safe_str_list(rs.get("terrains"))))
                        if "services" in rs:
                            srvs = wr.normalize_route_services(rs.get("services"))
                            if srvs is None:
                                rt.pop("services", None)
                            else:
                                rt["services"] = srvs
        return True, out, "已合并世界模板、交通方式、建筑设施与路线服务设置。"

    return False, dict(base_pack), f"不支持的页面导入类型：{page_scope}"