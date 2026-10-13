using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Vehicles;

namespace Fms.Domain.Traffic;

public record NavigationTrackingReport(
    string VehicleId,
    int CurrentSegmentIndex,
    double LateralDeviationMeters,
    double LongitudinalDistanceToGoal,
    double HeadingErrorRad,
    bool IsWithinArrivalTolerance,
    bool RequiresReroute,
    string? Message = null,
    double SignedLateralDeviationMeters = 0.0,
    double PathTangentRad = 0.0,
    double Curvature = 0.0
);

/// <summary>
/// 车辆轨迹跟踪与导航偏差评估器：独立于搜路，高精度监控横向偏差、带符号横向误差、切线角、局部曲率、到点精度与自旋航向
/// </summary>
public class NavigationTracker
{
    public double LateralToleranceMeters { get; set; } = 0.05;
    public double ArrivalDistanceToleranceMeters { get; set; } = 0.05;
    public double ArrivalHeadingToleranceRad { get; set; } = 0.15; // 约 8.6 度

    public NavigationTrackingReport EvaluateTracking(
        VehicleAggregate vehicle,
        ItinerarySegment? currentSegment,
        Point2D targetPoint,
        double? targetHeadingRad = null)
    {
        var pos = vehicle.Pose.Position;
        double distToGoal = pos.DistanceTo(targetPoint);

        double lateralDev = 0.0;
        double signedLateralDev = 0.0;
        double pathTangent = 0.0;
        double curvature = 0.0;

        // 计算横向偏差与多段轨迹几何投影
        if (currentSegment != null && currentSegment.TrajectoryPoints.Count >= 2)
        {
            var poly = currentSegment.TrajectoryPoints;
            var match = ProjectPointToPolyline(pos, poly);
            lateralDev = match.Distance;
            signedLateralDev = match.SignedCrossTrack;
            pathTangent = match.Tangent;
            curvature = match.Curvature;
        }

        // 航向偏差评估：
        // 1. 若到达目标点附近且指定了终点航向 targetHeadingRad，评估到点终态偏角
        // 2. 若外部直接传入 targetHeadingRad，按指定朝向计算偏角
        // 3. 行进过程中（未指定或未到达），按路径切线方向（考虑倒车反向）评估巡航航向偏角
        double headingErr;
        if (distToGoal <= ArrivalDistanceToleranceMeters && targetHeadingRad.HasValue)
        {
            headingErr = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - targetHeadingRad.Value));
        }
        else if (currentSegment != null && currentSegment.TrajectoryPoints.Count >= 2)
        {
            double nominalHeading = currentSegment.MotionMode == SegmentMotionMode.Backward
                ? Pose2D.NormalizeAngle(pathTangent + Math.PI)
                : pathTangent;
            headingErr = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - nominalHeading));
        }
        else if (targetHeadingRad.HasValue)
        {
            headingErr = Math.Abs(Pose2D.NormalizeAngle(vehicle.Pose.ThetaRad - targetHeadingRad.Value));
        }
        else
        {
            headingErr = 0.0;
        }

        bool isArrived = distToGoal <= ArrivalDistanceToleranceMeters &&
            (!targetHeadingRad.HasValue || headingErr <= ArrivalHeadingToleranceRad);
        bool requiresReroute = lateralDev > LateralToleranceMeters;

        return new NavigationTrackingReport(
            vehicle.Id,
            currentSegment?.SegmentIndex ?? 0,
            Math.Round(lateralDev, 3),
            Math.Round(distToGoal, 3),
            Math.Round(headingErr, 3),
            isArrived,
            requiresReroute,
            requiresReroute ? $"车辆横向偏差 {lateralDev:F2}m 超过安全阈值 {LateralToleranceMeters:F2}m，请求调度动态重规划" : null,
            Math.Round(signedLateralDev, 3),
            Math.Round(pathTangent, 4),
            Math.Round(curvature, 4)
        );
    }

    private record PolylineMatch(double Distance, double SignedCrossTrack, double Tangent, double Curvature);

    private static PolylineMatch ProjectPointToPolyline(Point2D pt, IReadOnlyList<Point2D> polyline)
    {
        double minDistance = double.MaxValue;
        double bestSigned = 0.0;
        double bestTangent = 0.0;
        int bestIdx = 0;

        for (int i = 0; i < polyline.Count - 1; i++)
        {
            var a = polyline[i];
            var b = polyline[i + 1];
            double dx = b.X - a.X;
            double dy = b.Y - a.Y;
            double lenSq = dx * dx + dy * dy;

            double dist;
            double signedCross;
            double segTangent = Math.Atan2(dy, dx);

            if (lenSq < 1e-6)
            {
                dist = pt.DistanceTo(a);
                signedCross = 0.0;
            }
            else
            {
                double t = Math.Clamp(((pt.X - a.X) * dx + (pt.Y - a.Y) * dy) / lenSq, 0.0, 1.0);
                var proj = new Point2D(a.X + t * dx, a.Y + t * dy);
                dist = pt.DistanceTo(proj);
                double len = Math.Sqrt(lenSq);
                signedCross = (dx * (pt.Y - a.Y) - dy * (pt.X - a.X)) / len;
            }

            if (dist < minDistance)
            {
                minDistance = dist;
                bestSigned = signedCross;
                bestTangent = segTangent;
                bestIdx = i;
            }
        }

        // 估算匹配段局部 Menger 曲率
        double curvature = 0.0;
        if (bestIdx > 0 && bestIdx < polyline.Count - 1)
        {
            var p0 = polyline[bestIdx - 1];
            var p1 = polyline[bestIdx];
            var p2 = polyline[bestIdx + 1];
            double d01 = p0.DistanceTo(p1);
            double d12 = p1.DistanceTo(p2);
            double d02 = p0.DistanceTo(p2);
            double denom = d01 * d12 * d02;
            if (denom >= 1e-6)
            {
                double cross = Math.Abs((p1.X - p0.X) * (p2.Y - p0.Y) - (p1.Y - p0.Y) * (p2.X - p0.X));
                curvature = (2.0 * cross) / denom;
            }
        }

        return new PolylineMatch(minDistance, bestSigned, bestTangent, curvature);
    }
}
