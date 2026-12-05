# Open World Bridge v1 对接说明

## 开启与鉴权

在 AstrBot 插件配置或世界工坊的「全局配置与诊断 → 开放世界联动 v1」开启 `open_world_bridge.enabled`。默认关闭。HTTP 接口沿用 AstrBot 已认证的插件 Web API 通道。请通过宿主的插件路由前缀访问，以下路径为向 AstrBot 注册的路径。

| 方法 | 注册路径 | 用途 |
| --- | --- | --- |
| `GET` | `/astrbot_plugin_living_world/open_bridge/state` | 获取当前世界快照 |
| `POST` | `/astrbot_plugin_living_world/open_bridge/event` | 提交获授权的轻量事件 |

## 读取世界快照

成功响应为 `{"ok":true,"payload":{...}}`。`payload.bridge_version` 当前为字符串 `"1.0"`。

| 字段 | 含义 |
| --- | --- |
| `world`, `world_revision` | 世界名称、题材、住所名称、地图尺寸及当前世界包版本 |
| `clock`, `season`, `weather` | 世界时钟、季节代码及实时天气。`state_ready` 为 `false` 时天气为 `null`，人物列表为空。读取不会触发新一天生成 |
| `effective_date` | 世界引擎生效日期。与 `world_revision` 一起原样回传以避免对过期场景写入 |
| `characters` | TA（`id: "ta"`）与今日出场 NPC（`id: "npc:姓名"`）。每项包含姓名、角色、状态、城市、建筑、房间及楼层。途中提供航段起终点和进度 |
| `characters[].coordinates` | `world` 使用世界地图坐标。航段坐标为起终点的线性估算。`city_grid`、`floor_grid` 使用布局左上角的格点坐标。缺少对应布局时返回 `null` |
| `characters[].portrait_ref`, `avatar_ref` | `assets/文件名` 形式的插件资产引用。无已登记资源时为 `null`。可通过同一插件的 `assets/file?id=文件名` 读取 |
| `indoor_zones` | 住所房间的完整结构，含已配置的布局、楼层关联和家具 |
| `recent_interactions` | 最近最多 32 条授权家具互动记录 |

## 回写事件

另行开启 `open_world_bridge.allow_events` 并填写 `event_proof_digest`。生成长度为 32–128 字符的高熵可见 ASCII 口令，将其 SHA-256 小写十六进制摘要写入配置。授权调用方通过 `X-World-Bridge-Proof` 头提交原始口令。HTTP 请求使用 `Content-Type: application/json`，请求体上限 4 KiB。

```json
{
  "type": "room_enter",
  "actor_id": "npc:小林",
  "room_id": "living_room",
  "world_revision": "从快照复制",
  "effective_date": "2026-12-04"
}
```

`room_enter` 只接受当前在住所内的角色和有效房间。`furniture_interact` 使用相同字段并增加 `furniture_id`，家具必须属于角色当前所在的房间。返回 `payload.accepted: true` 后可重新读取快照。房间更新也会随工坊实时轮询显示。回写保留在当天的内存运行态，在世界包切换或进程重启后失效。

## 插件内调用

通过宿主查询已启用的 `astrbot_plugin_living_world`，从其 `StarMetadata.star_cls` 获取插件实例。以下方法均为同步调用。

- `instance.get_open_world_snapshot()` 返回独立的快照字典。关闭桥接时返回 `None`。
- `instance.submit_open_world_event(event, proof=原始口令)` 使用相同事件结构和权限规则。未授权抛出 `PermissionError`，参数无效或快照过期抛出 `ValueError`。