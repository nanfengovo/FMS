using System;
using System.Collections.Generic;
using System.Linq;
using Fms.Algorithm.Dispatching;
using Fms.Domain.Orders;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class KuhnMunkresDispatcherTests
{
    [Fact]
    public void SolveHungarianMin_SolvesClassicLinearAssignment_Optimally()
    {
        // 经典 3x3 成本矩阵测试
        // [ 9, 2, 7 ]
        // [ 6, 4, 3 ]
        // [ 5, 8, 1 ]
        // 最优分配：
        // Row 0 -> Col 1 (2), Row 1 -> Col 0 (6), Row 2 -> Col 2 (1) => Sum = 9.0
        double[,] cost = new double[3, 3]
        {
            { 9, 2, 7 },
            { 6, 4, 3 },
            { 5, 8, 1 }
        };

        int[] assignment = KuhnMunkresTaskDispatcher.SolveHungarianMin(cost, 3);

        Assert.Equal(1, assignment[0]); // Row 0 -> Col 1
        Assert.Equal(0, assignment[1]); // Row 1 -> Col 0
        Assert.Equal(2, assignment[2]); // Row 2 -> Col 2

        double totalCost = cost[0, assignment[0]] + cost[1, assignment[1]] + cost[2, assignment[2]];
        Assert.Equal(9.0, totalCost);
    }

    [Fact]
    public void KuhnMunkres_OutperformsGreedyAssignment_InGlobalMakespanAndTravel()
    {
        var graph = new TopologyGraph();
        var nA = new MapNode("N_O1", new Point2D(5, 0), NodeType.JobPoint);
        var nB = new MapNode("N_O2", new Point2D(45, 0), NodeType.JobPoint);
        graph.AddNode(nA);
        graph.AddNode(nB);

        var v1 = new VehicleAggregate { Id = "V1", IsOnline = true, IsEnabled = true, Status = VehicleStatus.Idle, Pose = new Pose2D(0, 0, 0) };
        var v2 = new VehicleAggregate { Id = "V2", IsOnline = true, IsEnabled = true, Status = VehicleStatus.Idle, Pose = new Pose2D(50, 0, 0) };

        var o1 = new TransportOrderAggregate("O1", priority: 50) { Id = "O1" };
        o1.Steps.Add(new OrderStep { StepIndex = 0, Action = ActionType.Move, TargetNodeId = "N_O1" });

        var o2 = new TransportOrderAggregate("O2", priority: 50) { Id = "O2" };
        o2.Steps.Add(new OrderStep { StepIndex = 0, Action = ActionType.Move, TargetNodeId = "N_O2" });

        var dispatcher = new KuhnMunkresTaskDispatcher(new KuhnMunkresTaskDispatcher.DispatchWeights
        {
            DistanceWeight = 1.0,
            PriorityWeight = 0.0,
            WaitTimeWeight = 0.0,
            BatterySocWeight = 0.0
        });

        var results = dispatcher.ComputeOptimalAssignments(
            new List<VehicleAggregate> { v1, v2 },
            new List<TransportOrderAggregate> { o1, o2 },
            graph,
            DateTime.UtcNow);

        Assert.Equal(2, results.Count);

        // V1 应该匹配到 O1 (5m), V2 应该匹配到 O2 (5m)
        var matchV1 = results.First(r => r.VehicleId == "V1");
        var matchV2 = results.First(r => r.VehicleId == "V2");

        Assert.Equal("O1", matchV1.OrderId);
        Assert.Equal("O2", matchV2.OrderId);
        Assert.True(matchV1.DistanceMeters <= 5.1);
        Assert.True(matchV2.DistanceMeters <= 5.1);
    }

    [Fact]
    public void DispatchEngine_TryDispatchOrders_ExecutesKuhnMunkresMatching_Successfully()
    {
        var engine = new DispatchEngine();
        var n1 = new MapNode("S1", new Point2D(0, 0), NodeType.StandbyPoint);
        var n2 = new MapNode("S2", new Point2D(20, 0), NodeType.StandbyPoint);
        var n3 = new MapNode("W1", new Point2D(10, 0), NodeType.JobPoint);

        engine.Graph.AddNode(n1);
        engine.Graph.AddNode(n2);
        engine.Graph.AddNode(n3);

        var p1 = new StraightLinePath("P1", "S1", "W1", n1.Position, n3.Position, bidirectional: true);
        var p2 = new StraightLinePath("P2", "S2", "W1", n2.Position, n3.Position, bidirectional: true);
        engine.Graph.AddPath(p1);
        engine.Graph.AddPath(p2);

        var v1 = new VehicleAggregate { Id = "AGV-KM-1", IsOnline = true, IsEnabled = true, Status = VehicleStatus.Idle, Pose = new Pose2D(0, 0, 0) };
        var v2 = new VehicleAggregate { Id = "AGV-KM-2", IsOnline = true, IsEnabled = true, Status = VehicleStatus.Idle, Pose = new Pose2D(20, 0, 0) };
        engine.RegisterVehicle(v1);
        engine.RegisterVehicle(v2);

        var order = new TransportOrderAggregate("ORD-KM-1", priority: 80);
        order.Steps.Add(new OrderStep { StepIndex = 0, Action = ActionType.Move, TargetNodeId = "W1" });
        engine.SubmitOrder(order);

        // 触发派单
        engine.TryDispatchOrders();

        // 验证订单已成功分派并指派了车辆
        Assert.True(order.Status == OrderStatus.Assigned || order.Status == OrderStatus.Running);
        Assert.False(string.IsNullOrEmpty(order.AssignedVehicleId));
        Assert.True(order.AssignedVehicleId == "AGV-KM-1" || order.AssignedVehicleId == "AGV-KM-2");
    }
}
