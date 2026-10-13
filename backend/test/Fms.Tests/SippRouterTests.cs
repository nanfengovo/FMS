using System;
using System.Collections.Generic;
using Fms.Algorithm.Sipp;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Traffic;
using Fms.Domain.Vehicles;
using Xunit;

namespace Fms.Tests;

public class SippRouterTests
{
    private TopologyGraph CreateCorridorGraph()
    {
        // 走廊拓扑：
        // N1 (0,0) <---> N2 (10,0) <---> N3 (20,0)
        var graph = new TopologyGraph { Name = "Corridor-Grid" };

        var n1 = new MapNode("N1", new Point2D(0, 0), NodeType.Landmark);
        var n2 = new MapNode("N2", new Point2D(10, 0), NodeType.Landmark);
        var n3 = new MapNode("N3", new Point2D(20, 0), NodeType.Landmark);

        graph.AddNode(n1);
        graph.AddNode(n2);
        graph.AddNode(n3);

        var p1_fwd = new StraightLinePath("P1_fwd", "N1", "N2", n1.Position, n2.Position, bidirectional: true);
        var p1_bwd = new StraightLinePath("P1_bwd", "N2", "N1", n2.Position, n1.Position, bidirectional: true);
        var p2_fwd = new StraightLinePath("P2_fwd", "N2", "N3", n2.Position, n3.Position, bidirectional: true);
        var p2_bwd = new StraightLinePath("P2_bwd", "N3", "N2", n3.Position, n2.Position, bidirectional: true);

        graph.AddPath(p1_fwd);
        graph.AddPath(p1_bwd);
        graph.AddPath(p2_fwd);
        graph.AddPath(p2_bwd);

        return graph;
    }

    [Fact]
    public void ComputeSafeIntervals_CorrectlyPartitionsDynamicObstacleIntervals()
    {
        // 模拟一个动态障碍物在 [5.0, 10.0] 秒占用该资源
        var blocks = new List<SippRouter.TimeWindowBlock>
        {
            new("P1", "N1", "N2", 5.0, 10.0)
        };

        var intervals = SippRouter.ComputeSafeIntervals(blocks);

        // 应该生成两个安全区间：
        // Interval 0: [0.0, 5.0)
        // Interval 1: [10.0, Infinity)
        Assert.Equal(2, intervals.Count);

        Assert.Equal(0.0, intervals[0].StartTime);
        Assert.Equal(5.0, intervals[0].EndTime);

        Assert.Equal(10.0, intervals[1].StartTime);
        Assert.Equal(SafeInterval.Infinity, intervals[1].EndTime);
    }

    [Fact]
    public void SippRouter_PlansCollisionFreeItinerary_InContinuousTime()
    {
        var graph = CreateCorridorGraph();
        var sipp = new SippRouter();

        var kin = new VehicleKinematics
        {
            MaxSpeed = 1.0,
            MaxAngularSpeed = 1.5
        };

        var itinerary = sipp.PlanSippItinerary(graph, "N1", "N3", kin, plannedAtUtc: DateTime.UtcNow);

        Assert.NotNull(itinerary);
        Assert.Equal(2, itinerary.Segments.Count);
        Assert.Equal("N1", itinerary.StartNodeId);
        Assert.Equal("N3", itinerary.TargetNodeId);
        Assert.Equal(20.0, itinerary.TotalDistanceMeters, precision: 1);
        Assert.True(itinerary.TotalDurationSec > 0);
    }

    [Fact]
    public void SippRouter_ImplementsIRoutingAlgorithm_Seamlessly()
    {
        var graph = CreateCorridorGraph();
        Fms.Algorithm.Routing.IRoutingAlgorithm router = new SippRouter();

        var nodes = router.PlanRoute(graph, "N1", "N3", "AGV-01");

        Assert.NotNull(nodes);
        Assert.Equal(3, nodes.Count);
        Assert.Equal("N1", nodes[0].Id);
        Assert.Equal("N2", nodes[1].Id);
        Assert.Equal("N3", nodes[2].Id);
    }
}
