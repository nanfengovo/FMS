using Fms.Application.Logging;
using Fms.Domain.Logging;
using Fms.EntityFrameworkCore;
using Fms.EntityFrameworkCore.Entities;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fms.Tests.Logging;

public class LogCenterBoundaryTests
{
    private static readonly DateTime BaseTime = new(2026, 10, 12, 12, 0, 0, DateTimeKind.Utc);

    private async Task<(FmsDbContext db, SqliteConnection connection)> CreateTestDbAsync(int count = 50)
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<FmsDbContext>()
            .UseSqlite(connection)
            .Options;

        var db = new FmsDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var logs = new List<LogEventRecord>();
        for (int i = 0; i < count; i++)
        {
            var cat = (i % 5) switch
            {
                0 => "Inbound",
                1 => "Outbound",
                2 => "Api",
                3 => "Runtime",
                _ => "UserOperation"
            };

            var lvl = (i % 4) switch
            {
                0 => "Information",
                1 => "Warning",
                2 => "Error",
                _ => "Debug"
            };

            logs.Add(new LogEventRecord
            {
                Id = $"b-log-{i:D3}",
                Timestamp = BaseTime.AddMinutes(-i),
                Category = cat,
                Level = lvl,
                Source = cat,
                Actor = i % 2 == 0 ? "AGV-01" : "system",
                Message = $"Boundary test event {i} processing",
                PayloadJson = i == 0 ? """{"task_serial":"TSK-M1-BOUND","vehicleId":"AGV-01"}""" : null,
                TraceId = i == 0 ? "trace-b-001" : $"trace-{i}",
                Method = "GET",
                Path = $"/api/test/{i}",
                StatusCode = lvl == "Error" ? 500 : lvl == "Warning" ? 400 : 200,
                DurationMs = 5 + i,
                Success = lvl != "Error" && lvl != "Warning"
            });
        }

        db.LogEvents.AddRange(logs);
        await db.SaveChangesAsync();
        return (db, connection);
    }

    [Theory]
    [InlineData(0, 1)]     // page <= 0 clamped to 1
    [InlineData(-1, 1)]    // negative page clamped to 1
    [InlineData(-999, 1)]  // deep negative clamped to 1
    public async Task QueryAsync_Clamps_Invalid_Page_To_Page_1(int inputPage, int expectedPage)
    {
        var (db, conn) = await CreateTestDbAsync(30);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);
            var result = await service.QueryAsync(
                category: null, keyword: null, from: null, to: null,
                page: inputPage, pageSize: 10);

            Assert.Equal(30, result.Total);
            Assert.Equal(10, result.Items.Count);
            // Must equal page 1 first item
            var page1 = await service.QueryAsync(
                category: null, keyword: null, from: null, to: null,
                page: expectedPage, pageSize: 10);
            Assert.Equal(page1.Items[0].Id, result.Items[0].Id);
        }
    }

    [Theory]
    [InlineData(0, 1)]     // pageSize 0 clamped to 1
    [InlineData(-5, 1)]    // negative pageSize clamped to 1
    [InlineData(1, 1)]     // minimum allowed pageSize
    [InlineData(200, 200)] // maximum allowed pageSize
    [InlineData(500, 200)] // pageSize > 200 clamped to 200
    [InlineData(9999, 200)]// huge pageSize clamped to 200
    public async Task QueryAsync_Clamps_PageSize_Correctly(int inputSize, int expectedItems)
    {
        var (db, conn) = await CreateTestDbAsync(250);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);
            var result = await service.QueryAsync(
                category: null, keyword: null, from: null, to: null,
                page: 1, pageSize: inputSize);

            Assert.Equal(250, result.Total);
            Assert.Equal(expectedItems, result.Items.Count);
        }
    }

    [Fact]
    public async Task QueryAsync_Deep_Page_Beyond_Total_Returns_Empty_Items_Gracefully()
    {
        var (db, conn) = await CreateTestDbAsync(30);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);
            var result = await service.QueryAsync(
                category: null, keyword: null, from: null, to: null,
                page: 50, pageSize: 10); // total 30, page 50 has 0 items

            Assert.Equal(30, result.Total);
            Assert.Empty(result.Items);
            Assert.Empty(result.Lines);
        }
    }

    [Fact]
    public async Task QueryAsync_Multi_Parameter_Filters_Combined()
    {
        var (db, conn) = await CreateTestDbAsync(100);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            // Filter by category + level + keyword + date range
            var result = await service.QueryAsync(
                category: "Inbound",
                keyword: "Boundary",
                from: BaseTime.AddMinutes(-60),
                to: BaseTime,
                page: 1,
                pageSize: 50,
                level: "Information");

            Assert.True(result.Total >= 1);
            Assert.All(result.Items, item =>
            {
                Assert.Equal("Inbound", item.Category);
                Assert.Equal("Information", item.Level);
                Assert.Contains("Boundary", item.Message);
                Assert.InRange(item.Timestamp, BaseTime.AddMinutes(-60), BaseTime);
            });
        }
    }

    [Fact]
    public async Task QueryAsync_Inverted_DateRange_Returns_Zero_Records()
    {
        var (db, conn) = await CreateTestDbAsync(50);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            // from > to (impossible time window)
            var result = await service.QueryAsync(
                category: null,
                keyword: null,
                from: BaseTime,
                to: BaseTime.AddDays(-1),
                page: 1,
                pageSize: 50);

            Assert.Equal(0, result.Total);
            Assert.Empty(result.Items);
        }
    }

    [Theory]
    [InlineData("info", "Information")]
    [InlineData("INFORMATION", "Information")]
    [InlineData("warn", "Warning")]
    [InlineData("WARNING", "Warning")]
    [InlineData("error", "Error")]
    [InlineData("ERROR", "Error")]
    public async Task QueryAsync_Level_Aliases_Work_Correctly(string levelInput, string expectedLevel)
    {
        var (db, conn) = await CreateTestDbAsync(40);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            var result = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50,
                level: levelInput);

            Assert.True(result.Total > 0);
            Assert.All(result.Items, item => Assert.Equal(expectedLevel, item.Level));
        }
    }

    [Theory]
    [InlineData("' OR '1'='1")]
    [InlineData("\"; DROP TABLE Fms_LogEvents; --")]
    [InlineData("%_%")]
    [InlineData("   ")]
    [InlineData("🤖🚀")]
    public async Task QueryAsync_SpecialChars_And_SqlInjection_Do_Not_Crash(string specialInput)
    {
        var (db, conn) = await CreateTestDbAsync(20);
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            // Test as keyword
            var r1 = await service.QueryAsync(category: null, keyword: specialInput, from: null, to: null, page: 1, pageSize: 10);
            Assert.NotNull(r1);

            // Test as category
            var r2 = await service.QueryAsync(category: specialInput, keyword: null, from: null, to: null, page: 1, pageSize: 10);
            Assert.NotNull(r2);

            // Test as taskSerial
            var r3 = await service.QueryAsync(category: null, keyword: null, from: null, to: null, page: 1, pageSize: 10, taskSerial: specialInput);
            Assert.NotNull(r3);
        }
    }

    [Theory]
    [InlineData("/api/v1/dispatch/report_robot_status", true)]
    [InlineData("/api/v1/dispatch/report_robot_status?serial=123", true)]
    [InlineData("/api/fms/simulation/summary", true)]
    [InlineData("/api/fms/simulation/summary?live=true", true)]
    [InlineData("/api/fms/simulation/state", true)]
    [InlineData("/api/fms/simulation/state?details=true", true)]
    [InlineData("/api/fms/workflows/live", true)]
    [InlineData("/api/fms/workflows/live?page=1", true)]
    [InlineData("/api/orders", false)]
    [InlineData("/api/vehicles/list", false)]
    [InlineData("/api/logs", false)]
    [InlineData("/api/v1/dispatch/task_add", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsHighFrequencyTelemetry_Discriminates_Accurately(string? path, bool expected)
    {
        Assert.Equal(expected, LogCenterService.IsHighFrequencyTelemetry(path));
    }
}
