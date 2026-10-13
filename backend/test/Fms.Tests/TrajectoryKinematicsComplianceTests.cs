using System;
using System.Collections.Generic;
using System.Linq;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class TrajectoryKinematicsComplianceTests
{
    private readonly VirtualAmrDynamics _dynamics = new();

    [Fact]
    public void StraightLineTrajectory_LateralDeviation_StrictlyLessThanFiveCentimeters()
    {
        var vehicle = new VehicleAggregate
        {
            Id = "AGV-TEST-01",
            IsOnline = true,
            Status = Domain.Shared.Enums.VehicleStatus.Running,
            Pose = new Pose2D(0, 0, 0)
        };

        // 直线轨迹：(0,0) -> (10,0)，采样步长 0.1m
        var waypoints = new List<Point2D>();
        for (double x = 0; x <= 10.0; x += 0.10)
        {
            waypoints.Add(new Point2D(x, 0));
        }
        vehicle.TrajectoryPoints = waypoints;
        vehicle.CurrentTrajectoryIndex = 0;

        double dt = 0.05;
        var now = DateTime.UtcNow;
        double maxLateralDeviation = 0.0;
        int steps = 0;

        while (vehicle.Status == Domain.Shared.Enums.VehicleStatus.Running && steps < 500)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(steps * dt));
            steps++;

            // 直线 y = 0，因此横向偏差为 |vehicle.Pose.Y|
            double lateralDev = Math.Abs(vehicle.Pose.Y);
            if (lateralDev > maxLateralDeviation)
            {
                maxLateralDeviation = lateralDev;
            }

            // 严格公差：横向欧氏距离 < 0.05m
            Assert.True(lateralDev < 0.05, $"横向偏差超标: {lateralDev:F4}m (上限 0.05m), 步数: {steps}, 坐标: ({vehicle.Pose.X:F3}, {vehicle.Pose.Y:F3})");

            // 姿态朝向不能倒退或突变（直线路段朝向角应保持在 0 弧度附近）
            double headingDiff = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - 0.0));
            Assert.True(headingDiff < 0.1, $"直线路段航向偏角异常: {headingDiff:F4} rad");
        }

        Assert.True(steps > 10, "车辆应实际发生运动仿真步进");
        Assert.Equal(Domain.Shared.Enums.VehicleStatus.Idle, vehicle.Status);
        Assert.True(vehicle.Pose.X >= 9.9, $"车辆应到达终点附近，当前 X={vehicle.Pose.X:F2}");
        Assert.True(maxLateralDeviation < 0.01, $"直线运动最大横向偏差应 < 0.01m，实测: {maxLateralDeviation:F5}m");
    }

    [Fact]
    public void CubicBezierTrajectory_LateralDeviation_StrictlyLessThanFiveCentimeters()
    {
        var p0 = new Point2D(0, 0);
        var p1 = new Point2D(0, 4);
        var p2 = new Point2D(4, 8);
        var p3 = new Point2D(8, 8);

        // 沿三次贝塞尔曲线高密度采样 (0.1m)
        var waypoints = BezierMath.SamplePoints(p0, p1, p2, p3, 0.10);

        var vehicle = new VehicleAggregate
        {
            Id = "AGV-TEST-BEZIER",
            IsOnline = true,
            Status = Domain.Shared.Enums.VehicleStatus.Running,
            Pose = new Pose2D(0, 0, Math.PI / 2.0), // 初始朝向正北，与 P0->P1 切线一致
            TrajectoryPoints = waypoints,
            CurrentTrajectoryIndex = 0
        };

        double dt = 0.05;
        var now = DateTime.UtcNow;
        double maxLateralDeviation = 0.0;
        double previousTheta = vehicle.Pose.ThetaRad;
        int steps = 0;

        while (vehicle.Status == Domain.Shared.Enums.VehicleStatus.Running && steps < 1000)
        {
            _dynamics.StepSimulation(vehicle, dt, now.AddSeconds(steps * dt));
            steps++;

            var pos = vehicle.Pose.Position;

            // 数学求解当前车辆点到理论三次贝塞尔曲线的最短欧氏距离
            double minDistToCurve = double.MaxValue;
            for (int i = 0; i <= 200; i++)
            {
                double t = i / 200.0;
                var curvePt = BezierMath.EvaluateCubic(p0, p1, p2, p3, t);
                double d = pos.DistanceTo(curvePt);
                if (d < minDistToCurve) minDistToCurve = d;
            }

            if (minDistToCurve > maxLateralDeviation)
            {
                maxLateralDeviation = minDistToCurve;
            }

            // 严格验证：任意瞬时位置到数学中心线欧氏距离 < 0.05m
            Assert.True(minDistToCurve < 0.05,
                $"贝塞尔弯道横向偏差超标: {minDistToCurve:F4}m (上限 0.05m), 步数: {steps}, 坐标: ({pos.X:F3}, {pos.Y:F3})");

            // 航向角连续性与平滑过渡：单步角度突变绝不可超过物理角速度限制 (MaxAngularSpeed * dt + 浮点公差)
            double maxDeltaTheta = vehicle.Kinematics.MaxAngularSpeed * dt + 0.01;
            double actualDeltaTheta = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - previousTheta));
            Assert.True(actualDeltaTheta <= maxDeltaTheta,
                $"航向角出现突变或跳跃: {actualDeltaTheta:F4} rad (物理上限 {maxDeltaTheta:F4} rad)");

            previousTheta = vehicle.Pose.ThetaRad;
        }

        Assert.Equal(Domain.Shared.Enums.VehicleStatus.Idle, vehicle.Status);
        Assert.True(posDistance(vehicle.Pose.Position, p3) < 0.05, $"车辆应到达贝塞尔终点 P3 附近，当前偏差 {posDistance(vehicle.Pose.Position, p3):F4}m");
        Assert.True(maxLateralDeviation < 0.035, $"贝塞尔曲线全流程最大偏差应 < 0.035m，实测: {maxLateralDeviation:F4}m");

        static double posDistance(Point2D a, Point2D b) => a.DistanceTo(b);
    }

    [Fact]
    public void SharpTurn_NoCrabWalking_TurnsBeforeTranslating()
    {
        // 初始朝向东 (Theta = 0)，但是下一个点在正北 (0, 3)（直角转弯场景）
        var vehicle = new VehicleAggregate
        {
            Id = "AGV-TEST-TURN",
            IsOnline = true,
            Status = Domain.Shared.Enums.VehicleStatus.Running,
            Pose = new Pose2D(0, 0, 0), // 车头朝东
            TrajectoryPoints = new List<Point2D> { new Point2D(0, 1), new Point2D(0, 2), new Point2D(0, 3) },
            CurrentTrajectoryIndex = 0
        };

        double dt = 0.05;
        var now = DateTime.UtcNow;

        // 第一步仿真：夹角 90 度 (> 60 度)
        _dynamics.StepSimulation(vehicle, dt, now);

        // 验证：杜绝蟹行（车身未转过来就向前平移），当夹角 > 60 度时，线速度应为 0，优先原地自旋
        Assert.True(Math.Abs(vehicle.Pose.Y) < 1e-4, $"大角度转弯第一步应原地自旋，不应发生横向平移，实际 Y={vehicle.Pose.Y}");
        Assert.True(vehicle.Pose.ThetaRad > 0, "车身朝向角应已开始逆时针旋转对齐正北");
    }
}
