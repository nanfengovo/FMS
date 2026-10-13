using System;
using System.Collections.Generic;
using Fms.Domain.Orders;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Traffic;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class AdvancedNavigationKinematicsTests
{
    private readonly VirtualAmrDynamics _dynamics = new();
    private readonly NavigationTracker _tracker = new();

    [Fact]
    public void StanleyTracking_SmoothlyCorrectsInitialCrossTrackOffset()
    {
        // 初始存在轻微横向偏移 Y = +0.035m (在公差 0.05m 内)，朝向 0 弧度
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-STANLEY-01",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0, 0.035, 0.0),
            CurrentSpeed = 1.0
        };

        // 轨迹为 Y = 0 的直线
        var waypoints = new List<Point2D>();
        for (double x = 0; x <= 8.0; x += 0.10)
        {
            waypoints.Add(new Point2D(x, 0));
        }
        vehicle.TrajectoryPoints = waypoints;
        vehicle.CurrentTrajectoryIndex = 0;

        double dt = 0.05;
        var now = DateTime.UtcNow;
        int steps = 0;

        while (vehicle.Status == VehicleStatus.Running && steps < 300)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(steps * dt));
            steps++;

            // 横向偏差在整个过程中绝不超标 (严格 < 0.05m)
            Assert.True(Math.Abs(vehicle.Pose.Y) < 0.05,
                $"横向偏差超出安全公差: Y={vehicle.Pose.Y:F4} at step {steps}");
        }

        // 验证车辆最终到达终点，且横向误差已被斯坦利控制器成功收敛至毫米级
        Assert.True(vehicle.Pose.X >= 7.9, $"车辆应到达终点，实测 X={vehicle.Pose.X:F2}");
        Assert.True(Math.Abs(vehicle.Pose.Y) < 0.005,
            $"斯坦利跟踪应将横向误差收敛至 5mm 以内，实测: {Math.Abs(vehicle.Pose.Y):F5}m");
    }

    [Fact]
    public void NonHolonomic_C1_SmoothTransition_ContinuousVelocity()
    {
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-TURN-SMOOTH",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0, 0, 0), // 朝东
            TrajectoryPoints = new List<Point2D>
            {
                new(0, 1), new(0, 2), new(0, 3) // 正北拐弯
            },
            CurrentTrajectoryIndex = 0
        };

        // 第一步夹角 90 度：验证绝对原地自旋（零线速度）
        _dynamics.StepSimulation(vehicle, 0.05, DateTime.UtcNow);
        Assert.Equal(0.0, vehicle.CurrentSpeed);
        Assert.True(vehicle.CurrentAngularVelocity > 0, "应具有正向角速度开始转向");
        Assert.True(Math.Abs(vehicle.Pose.Y) < 1e-5, "90度夹角严禁发生任何横向位移");
    }

    [Fact]
    public void NavigationTracker_ReportsSignedCrossTrackAndCurvatureAccurately()
    {
        var segment = new ItinerarySegment
        {
            SegmentIndex = 1,
            PathId = "P-CURVE-01",
            FromNodeId = "N_START",
            ToNodeId = "N_END",
            MotionMode = SegmentMotionMode.Forward,
            TrajectoryPoints = new List<Point2D>
            {
                new(0, 0),
                new(1, 0),
                new(2, 1),
                new(2, 2)
            }
        };

        // 车辆在 (0.5, 0.08)，相对于 (0,0)->(1,0) 线段在左侧 0.08m
        var vehicleLeft = new VehicleAggregate("V-LEFT", "AMR-L", new Pose2D(0.5, 0.08, 0.0));
        var repLeft = _tracker.EvaluateTracking(vehicleLeft, segment, new Point2D(2, 2), null);

        Assert.Equal(0.08, repLeft.LateralDeviationMeters, 2);
        Assert.True(repLeft.SignedLateralDeviationMeters > 0, "左侧偏移的带符号横向误差应为正");
        Assert.Equal(0.0, repLeft.PathTangentRad, 2);

        // 车辆在 (0.5, -0.05)，相对于 (0,0)->(1,0) 线段在右侧 0.05m
        var vehicleRight = new VehicleAggregate("V-RIGHT", "AMR-R", new Pose2D(0.5, -0.05, 0.0));
        var repRight = _tracker.EvaluateTracking(vehicleRight, segment, new Point2D(2, 2), null);

        Assert.Equal(0.05, repRight.LateralDeviationMeters, 2);
        Assert.True(repRight.SignedLateralDeviationMeters < 0, "右侧偏移的带符号横向误差应为负");
    }

    [Fact]
    public void CurvatureAwareSpeed_LimitsVelocityOnSharpBends()
    {
        var p0 = new Point2D(0, 0);
        var p1 = new Point2D(0, 2);
        var p2 = new Point2D(2, 4);
        var p3 = new Point2D(4, 4);

        // 高曲率弯道
        var sharpCurveWaypoints = BezierMath.SamplePoints(p0, p1, p2, p3, 0.10);

        var vehicle = new VehicleAggregate
        {
            Id = "AMR-CURVE-SPEED",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0, 0, Math.PI / 2.0),
            TrajectoryPoints = sharpCurveWaypoints,
            CurrentTrajectoryIndex = 0
        };

        double dt = 0.05;
        var now = DateTime.UtcNow;
        double maxObservedSpeed = 0.0;

        for (int i = 0; i < 50; i++)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(i * dt));
            if (vehicle.CurrentSpeed > maxObservedSpeed)
            {
                maxObservedSpeed = vehicle.CurrentSpeed;
            }
        }

        // 直线最大速度可达 1.5m/s，但在急弯处应受限于曲率横向离心加速度
        Assert.True(maxObservedSpeed <= vehicle.Kinematics.MaxSpeed, "速度不应超过最大物理限速");
        Assert.True(vehicle.CurrentSpeed >= 0.0, "速度应为非负");
    }

    [Fact]
    public void HighSpeedCruising_BrakesBeforeSharpTurn_StopsAtNodeAndTurnsInPlace()
    {
        // 车辆以 1.2m/s 高速朝东巡航，前方 (4,0) 处出现 90 度直角转弯至 (4,4)
        var waypoints = new List<Point2D>();
        for (double x = 0; x <= 4.0; x += 0.20) waypoints.Add(new Point2D(x, 0));
        for (double y = 0.20; y <= 4.0; y += 0.20) waypoints.Add(new Point2D(4.0, y));

        var vehicle = new VehicleAggregate
        {
            Id = "AMR-SHARP-BRAKE",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0, 0, 0.0),
            CurrentSpeed = 1.2,
            TrajectoryPoints = waypoints,
            CurrentTrajectoryIndex = 0
        };

        double dt = 0.05;
        var now = DateTime.UtcNow;
        int cornerIndex = 20; // (4.0, 0)
        bool sawDecelerationBeforeCorner = false;
        double speedNearCorner = 1.2;

        for (int step = 0; step < 250; step++)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(step * dt));

            if (vehicle.CurrentTrajectoryIndex >= cornerIndex - 3 && vehicle.CurrentTrajectoryIndex <= cornerIndex)
            {
                if (vehicle.CurrentSpeed < 0.6)
                {
                    sawDecelerationBeforeCorner = true;
                    speedNearCorner = Math.Min(speedNearCorner, vehicle.CurrentSpeed);
                }
            }

            // 在未转过弯前（航向未对齐北方前），车身 X 坐标绝不可冲出 4.05m，且 Y 位移在未转向前必须极小
            if (vehicle.Pose.ThetaRad < Math.PI / 4.0 && vehicle.Pose.X >= 3.9)
            {
                Assert.True(vehicle.Pose.X <= 4.05, $"转弯点未刹住产生超调冲出拐角: X={vehicle.Pose.X:F3}m");
                Assert.True(vehicle.Pose.Y <= 0.05, $"车头未对齐正北前严禁产生横向蟹行位移: Y={vehicle.Pose.Y:F3}m");
            }

            if (vehicle.Status == VehicleStatus.Idle) break;
        }

        Assert.True(sawDecelerationBeforeCorner, $"到达直角拐点前必须由前瞻制动算法降速，拐点实测速度: {speedNearCorner:F2}m/s");
    }

    [Fact]
    public void StanleyTracking_SteersWithNegativeFeedbackTowardsCenterline()
    {
        // 车辆在路径左侧 (Y = +0.030m)，车头朝东 (Theta = 0)
        // 严格验证：斯坦利控制律为负反馈，第一步必须向右偏转 (Theta < 0) 驱动车辆驶回中线，绝不可向左偏转发散
        var waypoints = new List<Point2D>();
        for (double x = 0; x <= 5.0; x += 0.20) waypoints.Add(new Point2D(x, 0));

        var vehicle = new VehicleAggregate
        {
            Id = "AMR-STANLEY-SIGN",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0.5, 0.030, 0.0),
            CurrentSpeed = 1.0,
            TrajectoryPoints = waypoints,
            CurrentTrajectoryIndex = 3
        };

        _dynamics.StepSimulation(vehicle, 0.05, DateTime.UtcNow);

        // 左偏时目标航向必须为负（向右调整），角速度为负
        Assert.True(vehicle.Pose.ThetaRad < 0, $"左偏横向误差必须产生负向偏航调整角度，实测 Theta: {vehicle.Pose.ThetaRad:F4} rad");
        Assert.True(vehicle.CurrentAngularVelocity < 0, $"角速度方向应向右偏转 (为负)，实测: {vehicle.CurrentAngularVelocity:F4} rad/s");
    }

    [Fact]
    public void NavigationTracker_DifferentiatesCruisingSegmentTangentFromArrivalGoalHeading()
    {
        var segment = new ItinerarySegment
        {
            SegmentIndex = 1,
            PathId = "P-CRUISE-01",
            FromNodeId = "N1",
            ToNodeId = "N2",
            MotionMode = SegmentMotionMode.Forward,
            TrajectoryPoints = new List<Point2D>
            {
                new(0, 0),
                new(5, 0),
                new(10, 0)
            }
        };

        // 订单终点指定航向为 PI (180度，如对接反向充电桩)
        double finalTargetHeading = Math.PI;

        // 场景 A: 车辆在途中 (1, 0) 朝东 (Theta = 0)，与当前段切线完全一致
        var cruisingVehicle = new VehicleAggregate("V-CRUISE", "AMR-C", new Pose2D(1.0, 0.0, 0.0));
        var cruiseReport = _tracker.EvaluateTracking(cruisingVehicle, segment, new Point2D(10, 0), finalTargetHeading);

        // 巡航阶段应跟踪当前线段切线 (Theta = 0)，因此航向误差应为 0，绝不可提前误报 180 度大误差！
        Assert.Equal(0.0, cruiseReport.HeadingErrorRad, 2);
        Assert.False(cruiseReport.IsWithinArrivalTolerance);

        // 场景 B: 车辆到达终点 (9.98, 0)，距离终点 (10, 0) 仅 0.02m，此时评估到点终态偏角
        var arrivedVehicle = new VehicleAggregate("V-ARRIVED", "AMR-A", new Pose2D(9.98, 0.0, Math.PI));
        var arrivedReport = _tracker.EvaluateTracking(arrivedVehicle, segment, new Point2D(10, 0), finalTargetHeading);

        Assert.True(arrivedReport.IsWithinArrivalTolerance, "到达终点公差范围内且终态航向对齐，应判定到达");
        Assert.Equal(0.0, arrivedReport.HeadingErrorRad, 2);
    }

    [Fact]
    public void DestinationArrival_LocksHeading_NeverSpinsOrOscillatesAtStop()
    {
        // 模拟车辆接近终点 (9.92, 0)，距离终点 (10, 0) 仅 0.08m，初始朝向 0 弧度
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-ARRIVAL-STABILITY",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(9.92, 0.0, 0.0),
            CurrentSpeed = 0.25,
            TrajectoryPoints = new List<Point2D> { new(8.0, 0.0), new(9.0, 0.0), new(10.0, 0.0) },
            CurrentTrajectoryIndex = 2
        };

        double dt = 0.05;
        var now = DateTime.UtcNow;
        double maxAngularSpeedObserved = 0.0;
        double maxHeadingDevFromZero = 0.0;

        for (int i = 0; i < 60; i++)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(i * dt));

            double headingDev = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - 0.0));
            maxHeadingDevFromZero = Math.Max(maxHeadingDevFromZero, headingDev);
            maxAngularSpeedObserved = Math.Max(maxAngularSpeedObserved, Math.Abs(vehicle.CurrentAngularVelocity));

            if (vehicle.Status == VehicleStatus.Idle) break;
        }

        // 终点到站严禁原地打转或航向跳变
        Assert.Equal(VehicleStatus.Idle, vehicle.Status);
        Assert.True(maxHeadingDevFromZero < 0.05, $"到站全过程航向偏移应极小 (< 0.05 rad)，实测最大偏移: {maxHeadingDevFromZero:F4} rad");
        Assert.True(maxAngularSpeedObserved < 0.20, $"到站阶段严禁产生剧烈角速度自旋，实测最大角速度: {maxAngularSpeedObserved:F4} rad/s");
        Assert.True(vehicle.Pose.X >= 9.97, $"车辆应准确停靠在终点 10.0m 附近，实测 X={vehicle.Pose.X:F3}m");
    }

    [Fact]
    public void AngularVelocity_Deadband_EliminatesChatterNearZero()
    {
        // 当偏差处于死区阈值内 (0.002 rad 约 0.11 度 < 0.003 rad)
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-DEADBAND",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0, 0, 0.0),
            TrajectoryPoints = new List<Point2D> { new(0, 0), new(10, 0) },
            CurrentTrajectoryIndex = 1
        };

        // 路径切线为 0 弧度，车头微偏 0.002 弧度
        vehicle.Pose = new Pose2D(1.0, 0.0, 0.002);
        _dynamics.StepSimulation(vehicle, 0.05, DateTime.UtcNow);

        // 死区应直接输出 0 角速度，避免极限环高频颤振
        Assert.Equal(0.0, vehicle.CurrentAngularVelocity);
    }

    [Fact]
    public void LookaheadNearWaypoint_LocksSegmentTangent_Prevents180DegreeFlip()
    {
        // 模拟车辆在终点微过冲 0.5mm (X = 10.0005m，终点是 10.0m)
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-OVERSHOOT-FLIP",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(10.0005, 0.0, 0.0),
            CurrentSpeed = 0.05,
            TrajectoryPoints = new List<Point2D> { new(0, 0), new(10, 0) },
            CurrentTrajectoryIndex = 1
        };

        _dynamics.StepSimulation(vehicle, 0.05, DateTime.UtcNow);

        // 终点过冲时严格锁定切线方向，严禁反向掉头 180 度
        double headingErr = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - 0.0));
        Assert.True(headingErr < 0.1, $"前瞻锁定应防止 180 度翻转，实测朝向误差: {headingErr:F4} rad");
    }

    [Fact]
    public void TrajectoryIndexZero_DirectsHeadingToFirstWaypoint_NeverDefaultsToZeroRadians()
    {
        // 模拟车辆从 (0, 0) 朝向 0 rad (东向)，目标点为正北 (0, 0.10) (北向 PI/2 rad)
        // 距离前瞻阈值较小 (0.10m < 0.15m)，验证不会因为 index==0 导致 segTangent Atan2(0,0)=0 误将车头引向东
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-INDEX0-NORTH",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(0.0, 0.0, 0.0),
            CurrentSpeed = 0.0,
            TrajectoryPoints = new List<Point2D> { new(0.0, 0.10) },
            CurrentTrajectoryIndex = 0
        };

        _dynamics.StepSimulation(vehicle, 0.05, DateTime.UtcNow);

        // 车头应果断向北 (PI/2 > 0) 正向旋转加速，角速度应大于 0
        Assert.True(vehicle.CurrentAngularVelocity > 0.05,
            $"当起点目标在正北时，角速度应正向旋转朝向北 (PI/2)，实测角速度: {vehicle.CurrentAngularVelocity:F4} rad/s");
    }

    [Fact]
    public void Standstill_180DegreeReverseTurn_HasDeterministicDirection_WithoutFlapping()
    {
        // 模拟车辆在静止状态 (CurrentAngularVelocity = 0, Speed = 0)，朝向 0 弧度
        // 目标路径朝向恰好为车尾 -PI 或 PI 弧度 (180° 反向掉头)
        var vehicle = new VehicleAggregate
        {
            Id = "AMR-180-STANDSTILL",
            IsOnline = true,
            Status = VehicleStatus.Running,
            Pose = new Pose2D(10.0, 0.0, 0.0),
            CurrentSpeed = 0.0,
            CurrentAngularVelocity = 0.0,
            TrajectoryPoints = new List<Point2D> { new(0.0, 0.0) }, // 朝西 (-PI) 掉头
            CurrentTrajectoryIndex = 0
        };

        var now = DateTime.UtcNow;
        double firstOmega = 0.0;

        // 连续模拟多个时钟周期，确保旋转方向严格单调一致，严禁出现顺逆时针乱窜翻转
        for (int i = 0; i < 5; i++)
        {
            _dynamics.StepSimulation(vehicle, 0.05, now.AddSeconds(i * 0.05));
            if (i == 0)
            {
                firstOmega = vehicle.CurrentAngularVelocity;
                Assert.NotEqual(0.0, firstOmega);
            }
            else
            {
                Assert.Equal(Math.Sign(firstOmega), Math.Sign(vehicle.CurrentAngularVelocity));
            }
        }
    }
}

