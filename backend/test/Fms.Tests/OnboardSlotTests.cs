using Fms.Domain.Orders;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class OnboardSlotTests
{
    private static (DispatchEngine engine, VehicleAggregate amr) BuildEngine()
    {
        var engine = new DispatchEngine();
        var n1 = new MapNode("N1", new Point2D(0, 0), NodeType.JobPoint);
        engine.Graph.AddNode(n1);
        var amr = new VehicleAggregate("1", "AMR-1", new Pose2D(0, 0, 0)) { CurrentNodeId = "N1" };
        engine.RegisterVehicle(amr);
        return (engine, amr);
    }

    private static OrderStep Action(int index, ActionType action, string cargo, double dwell = 1.0) => new()
    {
        StepIndex = index,
        Action = action,
        TargetNodeId = "N1",
        CargoId = cargo,
        DwellSec = dwell
    };

    [Fact]
    public void Slots_Track_Each_Carrier_And_Payload_Flag()
    {
        var amr = new VehicleAggregate("1", "AMR-1", new Pose2D(0, 0, 0));
        Assert.False(amr.HoldingPayload);
        Assert.Equal(0, amr.FirstEmptySlot());

        amr.LoadSlot(0, "MGZ-A");
        amr.LoadSlot(1, "MGZ-B");
        Assert.True(amr.HoldingPayload);
        Assert.Equal(2, amr.LoadedSlotCount);
        Assert.Equal("MGZ-B", amr.PayloadCarrierId);
        Assert.Equal(2, amr.FirstEmptySlot());

        // 按编码卸下较早装上的那个，车上仍有货
        Assert.Equal(0, amr.FindSlotForPlace("MGZ-A"));
        Assert.Equal("MGZ-A", amr.UnloadSlot(0));
        Assert.True(amr.HoldingPayload);
        Assert.Equal("MGZ-B", amr.PayloadCarrierId);

        Assert.Equal("MGZ-B", amr.UnloadSlot(1));
        Assert.False(amr.HoldingPayload);
        Assert.Null(amr.PayloadCarrierId);
    }

    [Fact]
    public void Engine_Publishes_Pick_And_Place_Phases_And_Fills_Slots()
    {
        var (engine, amr) = BuildEngine();
        var order = new TransportOrderAggregate("SLOT-1", 50, "1");
        order.Steps.Add(Action(0, ActionType.LiftUp, "MGZ-A", 1.0));
        order.Steps.Add(Action(1, ActionType.LiftUp, "MGZ-B", 1.0));
        order.Steps.Add(Action(2, ActionType.PutDown, "MGZ-A", 1.0));
        order.Steps.Add(Action(3, ActionType.PutDown, "MGZ-B", 1.0));
        engine.SubmitOrder(order);

        var phases = new HashSet<string>();
        int maxLoaded = 0;
        double sawProgress = 0;
        string?[] firstSnapshot = Array.Empty<string?>();
        for (int i = 0; i < 120 && !order.IsFinished; i++)
        {
            engine.AdvanceTick(0.1);
            phases.Add(amr.ActionPhase);
            maxLoaded = Math.Max(maxLoaded, amr.LoadedSlotCount);
            if (amr.ActionPhase == "LiftingUp") sawProgress = Math.Max(sawProgress, amr.ActionProgress);
            if (amr.LoadedSlotCount == 2 && firstSnapshot.Length == 0) firstSnapshot = (string?[])amr.OnboardSlots.Clone();
        }

        Assert.True(order.IsFinished);
        Assert.Contains("LiftingUp", phases);
        Assert.Contains("PuttingDown", phases);
        Assert.Equal(2, maxLoaded);
        Assert.True(sawProgress > 0.5, $"取货动作进度应随时间增长，实际最大 {sawProgress}");
        Assert.Equal("MGZ-A", firstSnapshot[0]);
        Assert.Equal("MGZ-B", firstSnapshot[1]);

        Assert.False(amr.HoldingPayload);
        Assert.Equal(0, amr.LoadedSlotCount);
        Assert.Equal("Idle", amr.ActionPhase);
        Assert.Equal(-1, amr.ActionSlotIndex);
    }

    [Fact]
    public void Legacy_Single_Payload_Is_Still_Released_By_PutDown()
    {
        var (engine, amr) = BuildEngine();
        // 旧语义：直接把载货标志置位，没有登记储位
        amr.HoldingPayload = true;
        amr.PayloadCarrierId = "LEGACY-1";

        var order = new TransportOrderAggregate("LEGACY-1", 50, "1");
        order.Steps.Add(Action(0, ActionType.PutDown, "LEGACY-1", 0.5));
        engine.SubmitOrder(order);

        for (int i = 0; i < 80 && !order.IsFinished; i++) engine.AdvanceTick(0.1);

        Assert.True(order.IsFinished);
        Assert.False(amr.HoldingPayload);
        Assert.Null(amr.PayloadCarrierId);
    }
}
