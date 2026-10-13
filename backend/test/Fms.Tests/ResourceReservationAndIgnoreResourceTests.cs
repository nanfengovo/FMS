using System;
using System.Collections.Generic;
using System.Linq;
using Fms.Algorithm;
using Fms.Domain.Orders;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Traffic;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class ResourceReservationAndIgnoreResourceTests
{
    private TopologyGraph CreateSampleGraph()
    {
        var graph = new TopologyGraph { Name = "Test-Grid" };

        var n1 = new MapNode("N1", new Point2D(0, 0), NodeType.Landmark);
        var n2 = new MapNode("N2", new Point2D(10, 0), NodeType.StandbyPoint);
        var n3 = new MapNode("N3", new Point2D(20, 0), NodeType.Landmark);

        graph.AddNode(n1);
        graph.AddNode(n2);
        graph.AddNode(n3);

        // N1 <-> N2
        var p1 = new StraightLinePath("P1_forward", "N1", "N2", n1.Position, n2.Position, bidirectional: true);
        var p1_rev = new StraightLinePath("P1_backward", "N2", "N1", n2.Position, n1.Position, bidirectional: true);

        // N2 <-> N3
        var p2 = new StraightLinePath("P2_forward", "N2", "N3", n2.Position, n3.Position, bidirectional: true);
        var p2_rev = new StraightLinePath("P2_backward", "N3", "N2", n3.Position, n2.Position, bidirectional: true);

        graph.AddPath(p1);
        graph.AddPath(p1_rev);
        graph.AddPath(p2);
        graph.AddPath(p2_rev);

        // 互斥区（MutexZone）：包含 N2 站点
        var zone = new MutexZone("ZONE_N2", "Zone Around N2", 1, 100);
        zone.Polygon.AddRange(new[]
        {
            new Point2D(5, -5),
            new Point2D(15, -5),
            new Point2D(15, 5),
            new Point2D(5, 5)
        });
        graph.AddZone(zone);

        return graph;
    }

    [Fact]
    public void OnlineVehicle_OccupiesEdgeAndZone_BlocksOpposingVehicle()
    {
        var graph = CreateSampleGraph();
        var resManager = new ResourceReservationManager();
        var now = DateTime.UtcNow;

        var v1 = new VehicleAggregate { Id = "AGV-01", IsOnline = true, Status = VehicleStatus.Running };
        var v2 = new VehicleAggregate { Id = "AGV-02", IsOnline = true, Status = VehicleStatus.Running };

        var segV1 = new ItinerarySegment
        {
            PathId = "P1_forward",
            FromNodeId = "N1",
            ToNodeId = "N2",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        // AGV-01 申请 P1_forward 和 ZONE_N2
        var claim1 = resManager.TryClaimSegment(v1, segV1, now, 10.0, null, graph);
        Assert.True(claim1.Success, "AGV-01 应当成功申请路段租约");

        // 验证 AGV-01 已排他占用路段与互斥区
        var edgeOcc = resManager.GetActiveEdgeOccupancies();
        Assert.True(edgeOcc.ContainsKey("P1_forward"));
        Assert.Equal("AGV-01", edgeOcc["P1_forward"]);

        var zoneOcc = resManager.GetActiveZoneOccupancies();
        Assert.True(zoneOcc.ContainsKey("ZONE_N2"));
        Assert.Equal("AGV-01", zoneOcc["ZONE_N2"]);

        // AGV-02 试图从相反方向申请 P1_backward (对向冲突)
        var segV2 = new ItinerarySegment
        {
            PathId = "P1_forward", // 同一物理边
            FromNodeId = "N2",
            ToNodeId = "N1",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        var claim2 = resManager.TryClaimSegment(v2, segV2, now, 10.0, null, graph);
        Assert.False(claim2.Success, "AGV-02 应因对向冲突或交管区容量达到上限被排他性阻挡");
        Assert.Equal("AGV-01", claim2.BlockedByVehicleId);
    }

    [Fact]
    public void OfflineVehicle_ReleasesResources_AllowsOtherVehicleToPass()
    {
        var graph = CreateSampleGraph();
        var resManager = new ResourceReservationManager();
        var now = DateTime.UtcNow;

        var v1 = new VehicleAggregate { Id = "AGV-01", IsOnline = true, Status = VehicleStatus.Running };
        var v2 = new VehicleAggregate { Id = "AGV-02", IsOnline = true, Status = VehicleStatus.Running };

        var segV1 = new ItinerarySegment
        {
            PathId = "P1_forward",
            FromNodeId = "N1",
            ToNodeId = "N2",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        // 初始：AGV-01 占有资源
        resManager.TryClaimSegment(v1, segV1, now, 10.0, null, graph);

        // 离线处理：AGV-01 离线，释放所有资源租约
        v1.IsOnline = false;
        resManager.ReleaseAll(v1.Id);

        // 验证占用列表清空
        var edgeOcc = resManager.GetActiveEdgeOccupancies();
        Assert.False(edgeOcc.ContainsKey("P1_forward"));

        var zoneOcc = resManager.GetActiveZoneOccupancies();
        Assert.False(zoneOcc.ContainsKey("ZONE_N2"));

        // AGV-02 再次申请，应当顺利通过，不再被阻挡
        var segV2 = new ItinerarySegment
        {
            PathId = "P1_forward",
            FromNodeId = "N2",
            ToNodeId = "N1",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        var claim2 = resManager.TryClaimSegment(v2, segV2, now, 10.0, null, graph);
        Assert.True(claim2.Success, "离线车辆释放资源后，AGV-02 应能顺利获得路权");
    }

    [Fact]
    public void FaultedVehicle_OnlineWithIgnoreResource_ReleasesLocks_AllowsOtherVehiclePass()
    {
        var graph = CreateSampleGraph();
        var resManager = new ResourceReservationManager();
        var now = DateTime.UtcNow;

        // AGV-01 故障但在系统中保持在线 (IsOnline = true, Status = Fault)
        var v1 = new VehicleAggregate
        {
            Id = "AGV-01",
            IsOnline = true,
            Status = VehicleStatus.Fault
        };
        var v2 = new VehicleAggregate
        {
            Id = "AGV-02",
            IsOnline = true,
            Status = VehicleStatus.Running
        };

        var segV1 = new ItinerarySegment
        {
            PathId = "P1_forward",
            FromNodeId = "N1",
            ToNodeId = "N2",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        // 初始：AGV-01 占有资源
        resManager.TryClaimSegment(v1, segV1, now, 10.0, null, graph);

        // 人工已将故障车移走，系统设置该车“免占资源” (IgnoreResourceReservation = true)
        v1.IgnoreResourceReservation = true;
        resManager.ReleaseAll(v1.Id); // 虚拟释放所有拓扑占用

        // 验证租约已清空
        Assert.Empty(resManager.GetActiveEdgeOccupancies());
        Assert.Empty(resManager.GetActiveZoneOccupancies());

        // AGV-02 申请该路段通行
        var segV2 = new ItinerarySegment
        {
            PathId = "P1_forward",
            FromNodeId = "N1",
            ToNodeId = "N2",
            RequiredZoneId = "ZONE_N2",
            EstimatedDurationSec = 10.0
        };

        var claim2 = resManager.TryClaimSegment(v2, segV2, now, 10.0, null, graph);
        Assert.True(claim2.Success, "在开启免占资源后，AGV-02 应能顺利借道通行");
    }

    [Fact]
    public void DispatchEngine_SetVehicleIgnoreResourceReservation_UnblocksWaitingFollower()
    {
        var engine = new DispatchEngine();
        var v1 = new VehicleAggregate { Id = "AGV-01", IsOnline = true, Status = VehicleStatus.Fault };
        var v2 = new VehicleAggregate { Id = "AGV-02", IsOnline = true, Status = VehicleStatus.Running, BlockedByVehicleId = "AGV-01" };

        engine.Vehicles["AGV-01"] = v1;
        engine.Vehicles["AGV-02"] = v2;

        Assert.Equal("AGV-01", v2.BlockedByVehicleId);

        // 设置 AGV-01 免占资源
        bool ok = engine.SetVehicleIgnoreResourceReservation("AGV-01", true);
        Assert.True(ok);
        Assert.True(v1.IgnoreResourceReservation);

        // 验证被阻挡的车辆 AGV-02 被自动解除阻挡 (BlockedByVehicleId 清空)
        Assert.Null(v2.BlockedByVehicleId);
        Assert.Null(engine.GetBlockerId(v2));
    }
}
