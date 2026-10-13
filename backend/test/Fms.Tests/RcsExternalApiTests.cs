using System.Text.Json;
using Fms.Application;
using Fms.Application.Map;
using Fms.Application.Rcs;
using Fms.Domain.Orders;
using Fms.Domain.Rcs;
using Fms.Domain.Shared.Enums;
using Fms.Domain.Shared.Geometry;
using Fms.Domain.Topology;
using Fms.Domain.Vehicles;
using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class RcsExternalApiTests
{
    [Fact]
    public void ConfigurationService_Should_Parse_CustomSet_And_Apply_Type_Prefix()
    {
        var config = new RcsConfigurationService();
        config.SaveProfile(new RcsProfile
        {
            Id = "test-prefix",
            Name = "Test Prefix",
            RcsBaseUrl = "http://127.0.0.1:5000",
            PushServerUrl = "http://127.0.0.1:5000/api/v1/dispatch/report_robot_status",
            UseTypePrefixOnCallback = true,
            IsActive = true,
            HandshakeMode = "Sandbox"
        });

        Assert.NotNull(config.CustomIp);
        Assert.True(config.CustomPort > 0);

        string urlWithPrefix = config.GetEndpointUrl("task_info", "PA_14_get");
        Assert.Contains("/PA/api/v1/dispatch/task_info", urlWithPrefix);

        string urlWithoutPrefix = config.GetEndpointUrl("task_info", "MOVE");
        Assert.Contains("/api/v1/dispatch/task_info", urlWithoutPrefix);
        Assert.DoesNotContain("/MOVE/", urlWithoutPrefix);
    }

    [Fact]
    public void SetActiveProfile_Should_Sync_Push_Server_Url()
    {
        var config = new RcsConfigurationService();
        config.SaveProfile(new RcsProfile
        {
            Id = "sync-push",
            Name = "Sync Push",
            RcsBaseUrl = "http://10.0.0.8:8080",
            PushServerUrl = "http://10.0.0.8:8080/api/v1/dispatch/report_robot_status",
            PushEnabled = true,
            HandshakeMode = "Sandbox",
            IsActive = true
        });

        Assert.Equal("10.0.0.8", config.CustomIp);
        Assert.Equal(8080, config.CustomPort);
        Assert.Equal("10.0.0.8", config.PushServerIp);
        Assert.Equal(8080, config.PushServerPort);
        Assert.Contains("report_robot_status", config.GetStatusReportUrl());
    }

    [Fact]
    public void Connected_Mode_Disables_AutoPermit()
    {
        var config = new RcsConfigurationService();
        var profile = new RcsProfile
        {
            Id = "connected-test",
            Name = "Connected",
            RcsBaseUrl = "http://10.0.0.9:9000",
            PushServerUrl = "http://10.0.0.9:9000/api/v1/dispatch/report_robot_status",
            HandshakeMode = "Connected",
            AutoPermitInSimulation = true,
            AutoRfidVerifiedInSimulation = true,
            IsActive = true
        };
        config.SaveProfile(profile);

        Assert.True(config.ActiveProfile.IsConnectedMode);
        Assert.False(config.ActiveProfile.AutoPermitInSimulation);
        Assert.False(config.ActiveProfile.AutoRfidVerifiedInSimulation);
    }

    [Fact]
    public void DispatchEngine_Should_Trigger_Rcs_Task_Lifecycle_Events()
    {
        var engine = new DispatchEngine();

        var n1 = new MapNode("N1", new Point2D(0, 0), NodeType.JobPoint);
        var n2 = new MapNode("N2", new Point2D(10, 0), NodeType.JobPoint);
        engine.Graph.AddNode(n1);
        engine.Graph.AddNode(n2);
        engine.Graph.AddPath(new StraightLinePath("P1", "N1", "N2", n1.Position, n2.Position, bidirectional: true));

        var amr = new VehicleAggregate("AGV-1", "AGV-1", new Pose2D(0, 0, 0)) { CurrentNodeId = "N1" };
        engine.RegisterVehicle(amr);

        bool startedCalled = false;
        bool arrivedCalled = false;
        bool completedCalled = false;

        engine.OrderStarted += (_, e) =>
        {
            startedCalled = true;
            Assert.Equal("TASK-001", e.Order.OrderSerial);
            Assert.Equal("AGV-1", e.Vehicle.Id);
        };

        engine.OrderArrivedTarget += (_, e) =>
        {
            arrivedCalled = true;
            Assert.Equal("N2", e.TargetNodeId);
        };

        engine.OrderCompleted += (_, order) =>
        {
            completedCalled = true;
            Assert.Equal("TASK-001", order.OrderSerial);
        };

        var order = new TransportOrderAggregate("TASK-001", 50, "AGV-1")
        {
            TaskType = "PA_test"
        };
        order.Steps.Add(new OrderStep
        {
            StepIndex = 0,
            Action = ActionType.Move,
            TargetNodeId = "N2",
            GoalAction = 1,
            OptionCode = "0,0",
            CargoId = "CARGO-123"
        });

        engine.SubmitOrder(order);

        for (int i = 0; i < 200; i++)
        {
            engine.AdvanceTick(0.1);
        }

        Assert.True(startedCalled, "OrderStarted event should have been fired");
        Assert.True(arrivedCalled, "OrderArrivedTarget event should have been fired");
        Assert.True(completedCalled, "OrderCompleted event should have been fired");
    }

    [Fact]
    public void DispatchEngine_Should_Gate_On_Action_Permission_Until_Granted()
    {
        var engine = new DispatchEngine();
        var n1 = new MapNode("N1", new Point2D(0, 0), NodeType.JobPoint);
        engine.Graph.AddNode(n1);
        var amr = new VehicleAggregate("1", "AMR-1", new Pose2D(0, 0, 0)) { CurrentNodeId = "N1" };
        engine.RegisterVehicle(amr);

        int handshakeCalls = 0;
        engine.OrderActionExecuting += (_, e) =>
        {
            handshakeCalls++;
            // 模拟第二次回调才放行
            if (handshakeCalls >= 2)
            {
                e.Step.IsActionPermitted = true;
                e.Step.IsRfidVerified = true;
            }
        };

        var order = new TransportOrderAggregate("TASK-GATE", 50, "1");
        order.Steps.Add(new OrderStep
        {
            StepIndex = 0,
            Action = ActionType.LiftUp,
            TargetNodeId = "N1",
            DwellSec = 0.2,
            RequiresActionPermission = true,
            RequiresRfidVerify = false,
            OptionCode = "1,2"
        });
        engine.SubmitOrder(order);

        for (int i = 0; i < 5; i++) engine.AdvanceTick(0.1);
        Assert.False(order.IsFinished);
        Assert.True(handshakeCalls >= 1);

        for (int i = 0; i < 40; i++) engine.AdvanceTick(0.1);
        Assert.True(order.IsFinished, "Order should finish after permission granted");
        Assert.True(handshakeCalls >= 2);
    }

    [Fact]
    public void TaskFinished_Payload_Should_Track_WalkTime_And_CargoActionTime()
    {
        var order = new TransportOrderAggregate("TASK-FINISH-TEST", 50)
        {
            TotalWalkTimeCostSec = 12.5,
            TotalCargoActionTimeCostSec = 5.0,
            TotalWaitingTimeCostSec = 2.0,
            TotalOdomMeter = 18.0
        };

        Assert.Equal(12.5, order.TotalWalkTimeCostSec);
        Assert.Equal(5.0, order.TotalCargoActionTimeCostSec);
        Assert.Equal(2.0, order.TotalWaitingTimeCostSec);
        Assert.Equal(18.0, order.TotalOdomMeter);
    }

    [Fact]
    public void Rfid_Json_Should_Accept_Snake_Case_Result()
    {
        const string json = """{"Result":true,"ErrMsg":"","data":{"rfid_result":"3"}}""";
        var opts = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        var dto = JsonSerializer.Deserialize<RfidProbe>(json, opts);
        Assert.NotNull(dto);
        Assert.True(dto!.Result);
        Assert.Equal("3", dto.Data!.Rfid_Result);
    }

    private class RfidProbe
    {
        public bool Result { get; set; }
        public RfidProbeData? Data { get; set; }
    }

    private class RfidProbeData
    {
        [System.Text.Json.Serialization.JsonPropertyName("rfid_result")]
        public string Rfid_Result { get; set; } = string.Empty;
    }
}
