# RCS 与 FMS 仿真联调

FMS 监听本机 9999 端口，RCS 通过 HTTP 下发任务，调度引擎通过回调接口上报任务和车辆状态。

## 接口

- 心跳使用 `GET /api/dispatch/heart_beat`。
- 下发和取消任务使用 `POST /api/v1/dispatch/task_add` 和 `POST /api/v1/dispatch/task_delete`。
- 上位系统接收 `/api/v1/dispatch/task_info`、`task_arrive_target`、`robot_permiss_start_action`、`check_cargo_rfid` 和 `task_finish` 回调。
- 车辆状态推送使用 `/api/v1/dispatch/report_robot_status`。
- 需要按任务类型分流时，开启 `UseTypePrefixOnCallback`，例如将 `PA_14_get` 对应的回调发送到 `/PA/api/v1/dispatch/...`。

## 联调

1. 启动前后端服务，打开“系统 → RCS 联调台”。
2. 选择配置，设置 RCS 回调地址和状态推送地址。沙箱模式可使用模拟回调，连接模式需要上位系统响应。
3. 根据上位系统支持的能力设置任务类型前缀和 RFID 回调。
4. 通过联调台发送示例任务，观察车辆、任务状态和接口日志。

`custom.set` 保存回调地址映射，`push-config.xml` 保存状态推送设置。激活配置可加载 `benchmarks/maps/packs/<id>/meta.json` 中的点位别名和示例地图设置。
