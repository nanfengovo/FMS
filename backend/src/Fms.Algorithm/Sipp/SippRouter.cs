using System;
using System.Collections.Generic;
using System.Linq;
using Fms.Algorithm.Routing;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Traffic;
using Fms.Domain.Vehicles;

namespace Fms.Algorithm.Sipp;

/// <summary>
/// 安全时间间隔定义 [StartTime, EndTime)
/// 参考文献：Phillips, M., & Likhachev, M. (2011). SIPP: Safe interval path planning for dynamic environments. ICRA.
/// </summary>
public record SafeInterval(double StartTime, double EndTime, int IntervalIndex)
{
    public const double Infinity = 1e9;

    public bool Contains(double t) => t >= StartTime && t < EndTime;

    public bool Overlaps(double start, double end) => Math.Max(StartTime, start) < Math.Min(EndTime, end);
}

/// <summary>
/// SIPP 搜索状态三元组 (节点, 安全间隔编号, 离散航向扇区)
/// </summary>
public readonly struct SippSearchState : IEquatable<SippSearchState>
{
    public readonly string NodeId;
    public readonly int IntervalIndex;
    public readonly int HeadingSector;

    public SippSearchState(string nodeId, int intervalIndex, int headingSector)
    {
        NodeId = nodeId;
        IntervalIndex = intervalIndex;
        HeadingSector = headingSector;
    }

    public bool Equals(SippSearchState other) =>
        NodeId == other.NodeId && IntervalIndex == other.IntervalIndex && HeadingSector == other.HeadingSector;

    public override bool Equals(object? obj) => obj is SippSearchState other && Equals(other);

    public override int GetHashCode() => HashCode.Combine(NodeId, IntervalIndex, HeadingSector);
}

/// <summary>
/// 基于连续时间安全时间间隔的 SIPP (Safe Interval Path Planning) 多车无冲突路径规划器
/// 相比传统空间-时间网格 A* (Space-Time A*) 的状态空间爆炸问题，SIPP 将时间连续聚类为安全区间，
/// 具备理论完备性 (Completeness)、时间最优性与极高搜索效率。
/// </summary>
public class SippRouter : IRoutingAlgorithm
{
    public string AlgorithmName => "SIPP (Safe Interval Path Planning)";

    private class SippNodeRecord
    {
        public SippSearchState State { get; set; }
        public double EarliestArrivalTime { get; set; } = double.PositiveInfinity;
        public double FScore { get; set; } = double.PositiveInfinity;
        public double HeadingRad { get; set; }
        public double DepartureTime { get; set; }
        public MapPath? PrecedingPath { get; set; }
        public SippSearchState? PrecedingState { get; set; }
    }

    /// <summary>
    /// IRoutingAlgorithm 接口实现：规划无冲突拓扑节点序列
    /// </summary>
    public List<MapNode> PlanRoute(TopologyGraph graph, string startNodeId, string targetNodeId, string vehicleId)
    {
        var itinerary = PlanSippItinerary(graph, startNodeId, targetNodeId, vehicleId: vehicleId);
        if (itinerary == null || itinerary.Segments.Count == 0)
        {
            var startNode = graph.GetNode(startNodeId);
            return startNode != null ? new List<MapNode> { startNode } : new List<MapNode>();
        }

        var result = new List<MapNode>();
        var firstNode = graph.GetNode(itinerary.Segments[0].FromNodeId);
        if (firstNode != null) result.Add(firstNode);

        foreach (var seg in itinerary.Segments)
        {
            var node = graph.GetNode(seg.ToNodeId);
            if (node != null) result.Add(node);
        }

        return result;
    }

    /// <summary>
    /// SIPP 高阶时空行程规划：输出包含连续时间进出时间窗、精确等待时长与航向的完整行程 (Itinerary)
    /// </summary>
    public Itinerary? PlanSippItinerary(
        TopologyGraph graph,
        string startNodeId,
        string targetNodeId,
        VehicleKinematics? kinematics = null,
        double? targetHeadingRad = null,
        DateTime? plannedAtUtc = null,
        ResourceReservationManager? reservationManager = null,
        string? vehicleId = null,
        double? initialHeadingRad = null)
    {
        var startNode = graph.GetNode(startNodeId);
        var targetNode = graph.GetNode(targetNodeId);
        if (startNode == null || targetNode == null) return null;

        var baseTimeUtc = plannedAtUtc ?? DateTime.UtcNow;
        double maxSpeed = kinematics?.MaxSpeed ?? 1.2;

        if (startNodeId == targetNodeId)
        {
            return new Itinerary
            {
                StartNodeId = startNodeId,
                TargetNodeId = targetNodeId,
                TargetHeadingRad = targetHeadingRad,
                PlannedAtUtc = baseTimeUtc,
                TotalDistanceMeters = 0.0,
                TotalDurationSec = 0.0,
                Segments = new List<ItinerarySegment>()
            };
        }

        // 1. 从资源管理器预先构建各关键边与节点的动态占用时间段（按相对秒数计算）
        var (edgeReservations, nodeReservations) = ExtractReservations(reservationManager, baseTimeUtc, vehicleId);

        // 2. 计算起点的安全区间序列
        var startIntervals = ComputeSafeIntervals(nodeReservations.GetValueOrDefault(startNodeId));
        if (startIntervals.Count == 0) return null;

        double startHeading = initialHeadingRad ?? (startNode.HeadingDeg * Math.PI / 180.0);
        int startSector = AStarRouter.SearchState.AngleToSector(startHeading);

        var openSet = new PriorityQueue<SippSearchState, double>();
        var records = new Dictionary<SippSearchState, SippNodeRecord>();
        var closedSet = new HashSet<SippSearchState>();

        var startState = new SippSearchState(startNodeId, 0, startSector);
        var startRecord = new SippNodeRecord
        {
            State = startState,
            EarliestArrivalTime = 0.0,
            DepartureTime = 0.0,
            HeadingRad = startHeading,
            FScore = Heuristic(startNode.Position, targetNode.Position, maxSpeed)
        };
        records[startState] = startRecord;
        openSet.Enqueue(startState, startRecord.FScore);

        while (openSet.Count > 0)
        {
            var currentState = openSet.Dequeue();
            var currentRecord = records[currentState];

            if (currentState.NodeId == targetNodeId)
            {
                return ReconstructItinerary(graph, records, currentState, startNodeId, targetHeadingRad, baseTimeUtc, maxSpeed);
            }

            if (!closedSet.Add(currentState)) continue;

            var currentNodeIntervals = ComputeSafeIntervals(nodeReservations.GetValueOrDefault(currentState.NodeId));
            if (currentState.IntervalIndex >= currentNodeIntervals.Count) continue;
            var currentInterval = currentNodeIntervals[currentState.IntervalIndex];

            foreach (var path in graph.GetOutgoingPaths(currentState.NodeId))
            {
                if (path.IsBlocked) continue;

                string neighborId = path.FromNodeId == currentState.NodeId ? path.ToNodeId : path.FromNodeId;
                var neighborNode = graph.GetNode(neighborId);
                if (neighborNode == null || neighborNode.IsBlocked) continue;

                // 运动学时间开销与切线航向
                var pts = path.Sample(0.10);
                if (path.FromNodeId != currentState.NodeId && path.Bidirectional)
                {
                    pts.Reverse();
                }

                double edgeHeading = currentRecord.HeadingRad;
                if (pts.Count >= 2)
                {
                    edgeHeading = Math.Atan2(pts[1].Y - pts[0].Y, pts[1].X - pts[0].X);
                }

                bool isBackward = path.Direction.Equals("backward", StringComparison.OrdinalIgnoreCase);
                double effectiveHeading = isBackward ? Pose2D.NormalizeAngle(edgeHeading + Math.PI) : edgeHeading;

                double turnDiff = Math.Abs(Pose2D.NormalizeAngle(effectiveHeading - currentRecord.HeadingRad));
                double turnDuration = turnDiff / (kinematics?.MaxAngularSpeed ?? 1.5);
                double moveDuration = path.Length / Math.Max(0.3, isBackward ? Math.Min(path.MaxSpeed, maxSpeed) * 0.75 : Math.Min(path.MaxSpeed, maxSpeed));
                double traverseDuration = turnDuration + moveDuration;

                // 获取目标节点的所有安全时间区间
                var neighborIntervals = ComputeSafeIntervals(nodeReservations.GetValueOrDefault(neighborId));

                // 遍历邻居节点的所有安全时间区间，应用 SIPP 状态转移方程
                for (int nextIntIdx = 0; nextIntIdx < neighborIntervals.Count; nextIntIdx++)
                {
                    var targetInterval = neighborIntervals[nextIntIdx];

                    // SIPP 转移方程：最早可能出发时间
                    double minDep = currentRecord.EarliestArrivalTime;
                    double earliestDep = Math.Max(minDep, targetInterval.StartTime - traverseDuration);

                    // 必须能够在当前节点的安全区间内出发
                    if (earliestDep > currentInterval.EndTime)
                    {
                        continue; // 超出当前节点安全窗口
                    }

                    // 检查边在行进区间 [tDep, tDep + traverseDuration] 是否安全（无对向车辆等占用）
                    double feasibleDep = FindFeasibleEdgeDeparture(
                        path.Id,
                        currentState.NodeId,
                        neighborId,
                        earliestDep,
                        traverseDuration,
                        currentInterval.EndTime,
                        edgeReservations.GetValueOrDefault(path.Id)
                    );

                    if (double.IsPositiveInfinity(feasibleDep))
                    {
                        continue; // 在当前区间内无可行无碰撞出发窗口
                    }

                    double arrivalTime = feasibleDep + traverseDuration;
                    if (arrivalTime >= targetInterval.EndTime)
                    {
                        continue; // 到达时已超出目标节点安全区间
                    }

                    int nextSector = AStarRouter.SearchState.AngleToSector(effectiveHeading);
                    var nextState = new SippSearchState(neighborId, nextIntIdx, nextSector);

                    if (closedSet.Contains(nextState)) continue;

                    double fScore = arrivalTime + Heuristic(neighborNode.Position, targetNode.Position, maxSpeed);

                    if (!records.TryGetValue(nextState, out var existingRecord) || arrivalTime < existingRecord.EarliestArrivalTime)
                    {
                        var newRecord = new SippNodeRecord
                        {
                            State = nextState,
                            EarliestArrivalTime = arrivalTime,
                            DepartureTime = feasibleDep,
                            HeadingRad = effectiveHeading,
                            FScore = fScore,
                            PrecedingPath = path,
                            PrecedingState = currentState
                        };
                        records[nextState] = newRecord;
                        openSet.Enqueue(nextState, fScore);
                    }
                }
            }
        }

        return null; // 未找到无碰撞可行解
    }

    /// <summary>
    /// 在当前节点停留窗口内，寻找能够安全穿越航道无对向冲突的出发时刻
    /// </summary>
    private static double FindFeasibleEdgeDeparture(
        string pathId,
        string fromNode,
        string toNode,
        double earliestDep,
        double duration,
        double maxDepAllowed,
        List<TimeWindowBlock>? edgeBlocks)
    {
        if (edgeBlocks == null || edgeBlocks.Count == 0)
        {
            return earliestDep;
        }

        double dep = earliestDep;
        bool adjusted = true;

        while (adjusted && dep <= maxDepAllowed)
        {
            adjusted = false;
            double arr = dep + duration;

            foreach (var block in edgeBlocks)
            {
                // 对向冲突或排他冲突重叠检测
                if (block.IsOpposing(fromNode, toNode) && Math.Max(dep, block.StartSec) < Math.Min(arr, block.EndSec))
                {
                    dep = block.EndSec; // 推迟到冲突阻挡物离开该边
                    adjusted = true;
                    break;
                }
            }
        }

        return dep <= maxDepAllowed ? dep : double.PositiveInfinity;
    }

    /// <summary>
    /// 将障碍物繁忙区间反向分割出连续的安全可用时间区间集合
    /// </summary>
    public static List<SafeInterval> ComputeSafeIntervals(List<TimeWindowBlock>? blocks)
    {
        var result = new List<SafeInterval>();
        if (blocks == null || blocks.Count == 0)
        {
            result.Add(new SafeInterval(0.0, SafeInterval.Infinity, 0));
            return result;
        }

        // 按起始时间升序排列合并重叠区间
        var sorted = blocks.OrderBy(b => b.StartSec).ToList();
        double currentStart = 0.0;
        int idx = 0;

        foreach (var b in sorted)
        {
            if (b.StartSec > currentStart)
            {
                result.Add(new SafeInterval(currentStart, b.StartSec, idx++));
            }
            if (b.EndSec > currentStart)
            {
                currentStart = b.EndSec;
            }
        }

        if (currentStart < SafeInterval.Infinity)
        {
            result.Add(new SafeInterval(currentStart, SafeInterval.Infinity, idx++));
        }

        return result;
    }

    public record TimeWindowBlock(string ResourceId, string FromNode, string ToNode, double StartSec, double EndSec)
    {
        public bool IsOpposing(string from, string to)
        {
            return (FromNode == to && ToNode == from);
        }
    }

    private static (Dictionary<string, List<TimeWindowBlock>> Edges, Dictionary<string, List<TimeWindowBlock>> Nodes)
        ExtractReservations(ResourceReservationManager? mgr, DateTime baseTimeUtc, string? excludeVehId)
    {
        var edges = new Dictionary<string, List<TimeWindowBlock>>();
        var nodes = new Dictionary<string, List<TimeWindowBlock>>();

        if (mgr == null) return (edges, nodes);

        foreach (var lease in mgr.GetActiveLeases())
        {
            if (!lease.IsActive || (!string.IsNullOrEmpty(excludeVehId) && lease.VehicleId == excludeVehId))
                continue;

            double startSec = Math.Max(0.0, (lease.StartTimeUtc - baseTimeUtc).TotalSeconds);
            double endSec = Math.Max(startSec + 0.5, (lease.EndTimeUtc - baseTimeUtc).TotalSeconds);

            var block = new TimeWindowBlock(lease.ResourceId, lease.FromNodeId ?? "", lease.ToNodeId ?? "", startSec, endSec);

            if (lease.ResourceType == ResourceType.PathEdge)
            {
                if (!edges.TryGetValue(lease.ResourceId, out var list))
                {
                    list = new List<TimeWindowBlock>();
                    edges[lease.ResourceId] = list;
                }
                list.Add(block);
            }
            else if (lease.ResourceType == ResourceType.StationNode)
            {
                if (!nodes.TryGetValue(lease.ResourceId, out var list))
                {
                    list = new List<TimeWindowBlock>();
                    nodes[lease.ResourceId] = list;
                }
                list.Add(block);
            }
        }

        return (edges, nodes);
    }

    private static double Heuristic(Point2D from, Point2D to, double maxSpeed)
    {
        return from.DistanceTo(to) / Math.Max(0.5, maxSpeed);
    }

    private static Itinerary ReconstructItinerary(
        TopologyGraph graph,
        Dictionary<SippSearchState, SippNodeRecord> records,
        SippSearchState goalState,
        string startNodeId,
        double? targetHeadingRad,
        DateTime baseTimeUtc,
        double maxSpeed)
    {
        var segs = new List<ItinerarySegment>();
        var curr = goalState;
        double totalDist = 0.0;
        int segIndex = 0;

        while (records.TryGetValue(curr, out var rec) && rec.PrecedingState.HasValue && rec.PrecedingPath != null)
        {
            var pState = rec.PrecedingState.Value;
            var path = rec.PrecedingPath;

            bool isBw = path.Direction.Equals("backward", StringComparison.OrdinalIgnoreCase);
            double speed = isBw ? Math.Min(path.MaxSpeed, maxSpeed) * 0.75 : Math.Min(path.MaxSpeed, maxSpeed);

            var pts = path.Sample(0.10);
            if (path.FromNodeId != pState.NodeId && path.Bidirectional)
            {
                pts.Reverse();
            }

            var seg = new ItinerarySegment
            {
                SegmentIndex = segIndex++,
                PathId = path.Id,
                FromNodeId = pState.NodeId,
                ToNodeId = curr.NodeId,
                LengthMeters = path.Length,
                RecommendedSpeed = speed,
                MaxAllowedSpeed = path.MaxSpeed,
                EstimatedEntryTimeUtc = baseTimeUtc.AddSeconds(rec.DepartureTime),
                EstimatedExitTimeUtc = baseTimeUtc.AddSeconds(rec.EarliestArrivalTime),
                EstimatedDurationSec = Math.Max(0.1, rec.EarliestArrivalTime - rec.DepartureTime),
                StartHeadingRad = records.TryGetValue(pState, out var prevRec) ? prevRec.HeadingRad : rec.HeadingRad,
                EndHeadingRad = rec.HeadingRad,
                MotionMode = isBw ? SegmentMotionMode.Backward : SegmentMotionMode.Forward,
                TrajectoryPoints = pts,
                TrajectoryBackwardFlags = Enumerable.Repeat(isBw, pts.Count).ToList()
            };

            segs.Add(seg);
            totalDist += path.Length;
            curr = pState;
        }

        segs.Reverse();

        double totalDuration = segs.Count > 0
            ? (segs[^1].EstimatedExitTimeUtc - baseTimeUtc).TotalSeconds
            : 0.0;

        return new Itinerary
        {
            StartNodeId = startNodeId,
            TargetNodeId = goalState.NodeId,
            TargetHeadingRad = targetHeadingRad,
            PlannedAtUtc = baseTimeUtc,
            TotalDistanceMeters = totalDist,
            TotalDurationSec = totalDuration,
            Segments = segs
        };
    }
}
