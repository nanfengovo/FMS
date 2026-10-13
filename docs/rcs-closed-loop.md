# RCS ↔ FMS 仿真闭环联调手册

FMS 扮演调度调度（TM，监听 `9999`），External 下各 RCS 扮演上位机。  
**不要修改 External 源码**；仅改各 RCS 已有配置，把 TM BaseUrl 指到本机 FMS。

现场勘察结论见 [Explore External RCS APIs](75e6ed37-862e-4b22-b944-f746bba3cf43)：`device_ctrl` / `stk_apply_info` **不在** PDF，也 **不在** 任何 External RCS 代码里。

## 架构一览

```text
RCS (上位机, 多为 :9000)
  │  GET  /api/dispatch/heart_beat
  │  POST /api/v1/dispatch/task_add | task_delete
  ▼
FMS :9999  ──仿真引擎──► SignalR 10Hz ──► 前端地图动画
  │
  │  POST task_info / arrive / permiss [/ rfid] / finish
  │  POST report_robot_status (1Hz)
  ▼
RCS 回调接口
```

## FMS 侧步骤

1. 启动后端 `9999` 与前端（见仓库 `start.sh` 或 README）。
2. 打开 **系统 → RCS 联调台**（`/system/rcs`）。
3. 选择行业 Profile，确认 **RcsBaseUrl 端口与 RCS 实际 listen 一致**（见下表）。
4. 切换会同步：
   - 回调基址 `custom.set` → Profile.`RcsBaseUrl`
   - 车态推送 `push-config.xml` → Profile.`PushServerUrl`
   - 地图包 `benchmarks/maps/packs/<id>/`
5. 握手模式：
   - **Sandbox**：RCS 未启动也可跑通（自动放行）。
   - **Connected**：必须等真实 RCS 回 `Result=true`，失败则闸住取放货。
6. **`UseTypePrefixOnCallback`**：仅当 RCS 实现了 `/{type}/api/v1/dispatch/*`（如 `PA_14_put` → `/PA/...`）时打开；对 Erack / aspnet-core / SITE-C / SITE-A—RCS 打开会导致回调 404。

## 各 RCS 仅改配置（不改代码）

| Profile | External 工程 | RCS listen（默认） | 改 TM 指向 FMS | 配置键 |
|---------|-----------|-------------------|----------------|--------|
| `site-b` | `site-b-erack-rcs` | **9000** | `http://127.0.0.1:9999` | `ThirdParty:TM:URL` / `SimulationUrl` |
| `site-a` | `场景 A/RCS`（完整 TM） | **44306** | `http://127.0.0.1:9999` | `Tm:BaseUrl` |
| （同族） | `场景 A/SITE-A—RCS`（精简） | **9000** | 同上 | `Tm:BaseUrl`；并关 FMS 前缀、关 RFID |
| `site-d` | `site-d/Molding_RCS` | **9000** | `http://127.0.0.1:9999` | `TmOptions:BaseUrl`（可含 `/api/v1/dispatch` 后缀，以项目为准） |
| `site-c` | `SITE-C/跨楼层/aspnet-core` | **9000** | `http://127.0.0.1:9999` | `TmOptions:BaseUrl` / DB `AGV_API_IP` |
| `standard` | 模板 / 通用 | **9000** | `http://127.0.0.1:9999` | `ThirdParty:TM` |

**不走 Dispatch HTTP（勿用本闭环硬套）：** SITE-C COP、MT WinForms（TCP 控台）。

### 能力差异（避免 Connected 卡死）

| 项目 | `/PA/` 前缀 | `check_cargo_rfid` | `report_robot_status` | 备注 |
|------|-------------|--------------------|-----------------------|------|
| site-b Erack | 否 | **否** | 否* | *Profile 默认 Push 仍可配；STKC/WIN 并行 |
| 场景 A/RCS | **是** | 是 | 是 | 最完整；MES 用 `job_list` 不是 FMS `sub_task` |
| SITE-A—RCS | 否 | 否 | 否 | 出站基本只有 `task_add` |
| site-d | 否 | 是（码 **1/2**） | 是 | FMS 已认 1 与 3 为成功 |
| SITE-C 跨楼层 | 否 | 否 | 是 | 电梯 OPC；另有 `task_cancel` 等扩展名 |
| RCS_Template | **是** | 是 | 部分 | 与 Erack 同源能力面接近 |

## 首验清单（site-b）

1. FMS 激活 Profile `site-b`（回调 `http://127.0.0.1:9000`，**无 RFID、无前缀**）。
2. RCS `TM:URL` = `http://127.0.0.1:9999`，启动 Erack（:9000）。
3. 下发 `task_add`（点位可用 `23`/`22` → 映射 `STK-01`/`WB-01`）。
4. 期望：匿名心跳/下发成功 → 前端动画 → 回调 `task_info` → `arrive` → `permiss` → `finish`。
5. 日志中心可见 Inbound / Outbound。

## 地图包

路径：`benchmarks/maps/packs/<profileId>/`

- `meta.json`：`nodeAliases`、`usePresetBenchmark`
- 可选放入项目 `mapinfo.json` / `*.xmap` 覆盖预设图

## 接口契约

以 `External/site-b-erack-rcs/DOC/调度外部http接口.pdf` 的 **1–10** 为准。  
STKC / 传递窗 / 电梯 OPC 为 **并行集成**，不是 Dispatch 方法。
