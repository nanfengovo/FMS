using Fms.Application.Logging;
using Xunit;

namespace Fms.Tests.Logging;

public class TelemetryFilterTests
{
    [Theory]
    [InlineData("/api/v1/dispatch/report_robot_status")]
    [InlineData("/api/v1/dispatch/report_robot_status?robotId=AMR-01")]
    [InlineData("http://127.0.0.1:9999/api/v1/dispatch/report_robot_status")]
    [InlineData("/API/V1/DISPATCH/REPORT_ROBOT_STATUS")]
    [InlineData("/api/fms/simulation/summary")]
    [InlineData("/api/fms/simulation/summary?live=true")]
    [InlineData("/API/FMS/SIMULATION/SUMMARY")]
    [InlineData("/api/fms/simulation/state")]
    [InlineData("/api/fms/simulation/state?details=1")]
    [InlineData("/api/fms/workflows/live")]
    [InlineData("/api/fms/workflows/live?limit=10")]
    public void High_frequency_telemetry_paths_are_recognized(string path)
    {
        Assert.True(LogCenterService.IsHighFrequencyTelemetry(path));
    }

    [Theory]
    [InlineData("/api/orders")]
    [InlineData("/api/vehicles")]
    [InlineData("/api/logs")]
    [InlineData("/api/logs/text")]
    [InlineData("/api/fms/simulation/start")]
    [InlineData("/api/fms/simulation/stop")]
    [InlineData("/api/v1/dispatch/task_add")]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    public void Normal_business_and_control_paths_are_not_filtered(string? path)
    {
        Assert.False(LogCenterService.IsHighFrequencyTelemetry(path));
    }
}
