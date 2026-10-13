namespace Fms.Domain.Rcs;

public class RcsProfile
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string RcsBaseUrl { get; set; } = "http://127.0.0.1:9000";
    public string PushServerUrl { get; set; } = "http://127.0.0.1:9000/api/v1/dispatch/report_robot_status";
    public bool PushEnabled { get; set; } = true;

    /// <summary>
    /// 当任务类型带有下划线时（如 PA_14_get），回调路由是否拼接 /{type} 前缀（场景 A等项目要求）
    /// </summary>
    public bool UseTypePrefixOnCallback { get; set; } = false;

    /// <summary>
    /// 动作许可响应信封格式：DataNested (规范要求的 { data: { option_code, task_serial } }) 或 Root
    /// </summary>
    public string OptionCodeEnvelope { get; set; } = "DataNested";

    /// <summary>
    /// 放货前是否强制执行机械臂条码/RFID物料核验回调
    /// </summary>
    public bool EnableRfidCallback { get; set; } = true;

    /// <summary>
    /// Sandbox：RCS 不可达时自动放行；Connected：必须等真实 RCS 回 true，失败则闸住工步。
    /// </summary>
    public string HandshakeMode { get; set; } = "Sandbox";

    /// <summary>
    /// LiftUp/PutDown 即使 option_code=0,0 也请求动作放行（多数 RCS 工艺需要）。
    /// </summary>
    public bool AlwaysRequestActionPermission { get; set; } = true;

    /// <summary>
    /// 绑定的仿真地图包 Id（相对 benchmarks/maps 或内置目录）。
    /// </summary>
    public string MapPackId { get; set; } = string.Empty;

    /// <summary>
    /// RCS 点位号 → FMS NodeId 别名（JSON 对象序列化后存于 profile）。
    /// </summary>
    public Dictionary<string, string> NodeAliases { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// 预置车辆编号列表（与 RCS AGV_serial 对齐，如 "1","2"）。
    /// </summary>
    public List<string> DefaultVehicleSerials { get; set; } = new();

    /// <summary>
    /// 离线仿真沙箱模式：当上游 RCS 未启动或无法联通时，自动放行许可与RFID校验
    /// </summary>
    public bool AutoPermitInSimulation { get; set; } = true;
    public bool AutoRfidVerifiedInSimulation { get; set; } = true;

    public bool IsConnectedMode =>
        string.Equals(HandshakeMode, "Connected", StringComparison.OrdinalIgnoreCase);

    // 动力学与机构仿真参数
    public double CruiseSpeed { get; set; } = 1.2;
    public double TurningSpeed { get; set; } = 0.4;
    public double CreepSpeed { get; set; } = 0.15;
    public double LiftDurationSec { get; set; } = 3.0;
    public double PassBoxDwellSec { get; set; } = 4.0;
    public double ElevatorDwellSec { get; set; } = 10.0;
    public bool IsActive { get; set; } = false;

    public static List<RcsProfile> GetBuiltInProfiles()
    {
        return new List<RcsProfile>
        {
            new RcsProfile
            {
                Id = "standard",
                Name = "调度标准 (FMS TM-V1)",
                Description = "调度标准调度外部 HTTP 接口规范，根路径统一回调",
                RcsBaseUrl = "http://127.0.0.1:9000",
                PushServerUrl = "http://127.0.0.1:9000/api/v1/dispatch/report_robot_status",
                PushEnabled = true,
                UseTypePrefixOnCallback = false,
                OptionCodeEnvelope = "Root",
                EnableRfidCallback = false,
                HandshakeMode = "Sandbox",
                AlwaysRequestActionPermission = false,
                MapPackId = "default",
                AutoPermitInSimulation = true,
                AutoRfidVerifiedInSimulation = true,
                DefaultVehicleSerials = new List<string> { "1", "2", "3" },
                CruiseSpeed = 1.2,
                TurningSpeed = 0.4,
                CreepSpeed = 0.15,
                LiftDurationSec = 3.0,
                PassBoxDwellSec = 4.0,
                ElevatorDwellSec = 10.0,
                IsActive = false
            },
            new RcsProfile
            {
                Id = "site-a",
                Name = "场景 A (SITE-A-Crystal-Fab)",
                Description = "对接 场景 A/RCS（listen 44306，支持 /{type} 前缀与 RFID）。若用 SITE-A—RCS 产品线（:9000、无前缀），请关掉 UseTypePrefixOnCallback 并把 BaseUrl 改为 :9000",
                RcsBaseUrl = "http://127.0.0.1:44306",
                PushServerUrl = "http://127.0.0.1:44306/api/v1/dispatch/report_robot_status",
                PushEnabled = true,
                UseTypePrefixOnCallback = true,
                OptionCodeEnvelope = "DataNested",
                EnableRfidCallback = true,
                HandshakeMode = "Sandbox",
                AlwaysRequestActionPermission = true,
                MapPackId = "site-a",
                AutoPermitInSimulation = true,
                AutoRfidVerifiedInSimulation = true,
                DefaultVehicleSerials = new List<string> { "1", "2", "3", "4" },
                CruiseSpeed = 1.0,
                TurningSpeed = 0.35,
                CreepSpeed = 0.1,
                LiftDurationSec = 3.5,
                PassBoxDwellSec = 4.0,
                ElevatorDwellSec = 10.0,
                IsActive = true
            },
            new RcsProfile
            {
                Id = "site-b",
                Name = "场景 B (SITE-B e-Rack)",
                Description = "Erack RCS listen :9000；无 /PA/ 前缀、无 check_cargo_rfid；STKC/传递窗为并行 HTTP，不走 Dispatch",
                RcsBaseUrl = "http://127.0.0.1:9000",
                PushServerUrl = "http://127.0.0.1:9000/api/v1/dispatch/report_robot_status",
                PushEnabled = true,
                UseTypePrefixOnCallback = false,
                OptionCodeEnvelope = "DataNested",
                EnableRfidCallback = false,
                HandshakeMode = "Sandbox",
                AlwaysRequestActionPermission = true,
                MapPackId = "site-b",
                AutoPermitInSimulation = true,
                AutoRfidVerifiedInSimulation = true,
                DefaultVehicleSerials = new List<string> { "1", "2", "3" },
                CruiseSpeed = 1.2,
                TurningSpeed = 0.4,
                CreepSpeed = 0.12,
                LiftDurationSec = 3.2,
                PassBoxDwellSec = 5.0,
                ElevatorDwellSec = 10.0,
                IsActive = false
            },
            new RcsProfile
            {
                Id = "site-c",
                Name = "场景 C (SITE-C 跨楼层 MCS)",
                Description = "Dispatch 走 跨楼层/aspnet-core（:9000）；COP/MT WinForms 为 TCP 非本协议。无 /PA/、通常无 check_cargo_rfid；电梯走 OPC",
                RcsBaseUrl = "http://127.0.0.1:9000",
                PushServerUrl = "http://127.0.0.1:9000/api/v1/dispatch/report_robot_status",
                PushEnabled = true,
                UseTypePrefixOnCallback = false,
                OptionCodeEnvelope = "DataNested",
                EnableRfidCallback = false,
                HandshakeMode = "Sandbox",
                AlwaysRequestActionPermission = true,
                MapPackId = "site-c",
                AutoPermitInSimulation = true,
                AutoRfidVerifiedInSimulation = true,
                DefaultVehicleSerials = new List<string> { "1", "2", "3", "4", "5" },
                CruiseSpeed = 1.0,
                TurningSpeed = 0.3,
                CreepSpeed = 0.1,
                LiftDurationSec = 4.0,
                PassBoxDwellSec = 4.0,
                ElevatorDwellSec = 14.0,
                IsActive = false
            },
            new RcsProfile
            {
                Id = "site-d",
                Name = "场景 D (SITE-D Molding)",
                Description = "Molding_RCS listen :9000；RFID 成功码历史实现为 1/2（PDF 为 3/4，FMS 两侧均认）；无 /PA/ 前缀",
                RcsBaseUrl = "http://127.0.0.1:9000",
                PushServerUrl = "http://127.0.0.1:9000/api/v1/dispatch/report_robot_status",
                PushEnabled = true,
                UseTypePrefixOnCallback = false,
                OptionCodeEnvelope = "DataNested",
                EnableRfidCallback = true,
                HandshakeMode = "Sandbox",
                AlwaysRequestActionPermission = true,
                MapPackId = "site-d",
                AutoPermitInSimulation = true,
                AutoRfidVerifiedInSimulation = true,
                DefaultVehicleSerials = new List<string> { "1", "2", "3" },
                CruiseSpeed = 1.1,
                TurningSpeed = 0.38,
                CreepSpeed = 0.15,
                LiftDurationSec = 3.8,
                PassBoxDwellSec = 4.0,
                ElevatorDwellSec = 10.0,
                IsActive = false
            }
        };
    }
}
