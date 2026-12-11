using Fms.Engine;
using Xunit;

namespace Fms.Tests;

public class FleetBenchmarkStressTests
{
    [Fact]
    public void FleetBenchmark_25Vehicles_ExecutesUnderRealtimeLimit()
    {
        var engine = new DispatchEngine();

        // 构建合成拓扑用于压力测试。
        for (int i = 0; i < 50; i++)
        {
            engine.Graph.AddNode(new Domain.Topology.MapNode($"NODE-{i}", new Domain.Shared.Geometry.Point2D(i * 5, (i % 5) * 5)));
        }
        for (int i = 0; i < 49; i++)
        {
            var p1 = new Domain.Shared.Geometry.Point2D(i * 5, (i % 5) * 5);
            var p2 = new Domain.Shared.Geometry.Point2D((i + 1) * 5, ((i + 1) % 5) * 5);
            engine.Graph.AddPath(new Domain.Topology.StraightLinePath($"P-{i}", $"NODE-{i}", $"NODE-{i+1}", p1, p2));
        }

        // 运行 25 台车高并发压力基准测试 (50 拍 100ms 推进)
        var report = engine.RunFleetStressBenchmark(vehicleCount: 25, simulatedTicks: 50);

        Assert.NotNull(report);
        Assert.Equal(25, report.VehicleCount);
        Assert.Equal(50, report.TotalTicksExecuted);
        Assert.True(report.AvgTickDurationMs < 50.0, $"Avg tick duration {report.AvgTickDurationMs}ms exceeded 50ms limit");
        Assert.True(report.P95TickDurationMs < 50.0, $"P95 tick duration {report.P95TickDurationMs}ms exceeded 50ms limit");
        Assert.True(report.PassedRealtimeThreshold);
    }
}
