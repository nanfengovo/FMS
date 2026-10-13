using Fms.Application.Logging;
using Fms.EntityFrameworkCore;
using Fms.EntityFrameworkCore.Entities;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Fms.Tests.Logging;

public class LogCenterOptimizationTests
{
    private static readonly DateTime BaseTestTime = new(2026, 10, 12, 12, 0, 0, DateTimeKind.Utc);

    private async Task<(FmsDbContext db, SqliteConnection connection)> CreateInMemoryDbAsync()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        await connection.OpenAsync();

        var options = new DbContextOptionsBuilder<FmsDbContext>()
            .UseSqlite(connection)
            .Options;

        var db = new FmsDbContext(options);
        await db.Database.EnsureCreatedAsync();

        // Seed 60 log events
        var now = BaseTestTime;
        var logs = new List<LogEventRecord>();

        for (int i = 0; i < 60; i++)
        {
            var category = i < 25 ? "Runtime" : i < 50 ? "Inbound" : "UserOperation";
            var level = i % 10 == 0 ? "Error" : i % 5 == 0 ? "Warning" : "Information";
            var taskSerial = i == 3 ? "TSK-20261012-001" : null;
            var vehicle = i == 5 ? "AGV-01" : i == 6 ? "AMR-02" : "system";

            logs.Add(new LogEventRecord
            {
                Id = $"log-{i:D3}",
                Timestamp = now.AddMinutes(-i), // strictly descending order
                Category = category,
                Level = level,
                Source = category,
                Actor = vehicle,
                Message = i == 3 ? "Task dispatch completed for TSK-20261012-001" : $"Event {i} occurred in subsystem",
                PayloadJson = i == 3 ? """{"task_serial":"TSK-20261012-001","vehicleId":"AGV-01"}""" : null,
                TraceId = i == 3 ? "trace-task-001" : $"trace-{i}",
                Method = "POST",
                Path = $"/api/fms/action/{i}",
                StatusCode = level == "Error" ? 500 : 200,
                DurationMs = 10 + i,
                Success = level != "Error"
            });
        }

        db.LogEvents.AddRange(logs);
        await db.SaveChangesAsync();

        return (db, connection);
    }

    [Fact]
    public async Task QueryAsync_Page1_SmallResult_ReturnsExactTotalWithoutCount()
    {
        var (db, conn) = await CreateInMemoryDbAsync();
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            // "UserOperation" only has 10 records (< pageSize of 50)
            var result = await service.QueryAsync(
                category: "UserOperation",
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50);

            Assert.Equal(10, result.Total);
            Assert.Equal(10, result.Items.Count);
            // Verify items are ordered by Timestamp DESC
            for (int i = 0; i < result.Items.Count - 1; i++)
            {
                Assert.True(result.Items[i].Timestamp >= result.Items[i + 1].Timestamp);
            }
        }
    }

    [Fact]
    public async Task QueryAsync_Pagination_SplitsAcrossPagesAccurately()
    {
        var (db, conn) = await CreateInMemoryDbAsync();
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            // Total is 60 records, page 1 with pageSize 50 should return 50
            var page1 = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50);

            Assert.Equal(60, page1.Total);
            Assert.Equal(50, page1.Items.Count);

            // Page 2 should return remaining 10
            var page2 = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 2,
                pageSize: 50);

            Assert.Equal(60, page2.Total);
            Assert.Equal(10, page2.Items.Count);

            // Check that IDs between page 1 and page 2 do not overlap
            var page1Ids = page1.Items.Select(x => x.Id).ToHashSet();
            Assert.All(page2.Items, item => Assert.DoesNotContain(item.Id, page1Ids));
        }
    }

    [Fact]
    public async Task QueryAsync_Filters_By_TaskSerial_And_VehicleId()
    {
        var (db, conn) = await CreateInMemoryDbAsync();
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            var taskResult = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50,
                taskSerial: "TSK-20261012-001");

            Assert.True(taskResult.Total >= 1);
            Assert.Contains(taskResult.Items, x => x.Message.Contains("TSK-20261012-001"));

            var vehicleResult = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50,
                vehicleId: "AGV-01");

            Assert.True(vehicleResult.Total >= 1);
        }
    }

    [Fact]
    public async Task QueryAsync_Filters_By_Level_And_DateRange()
    {
        var (db, conn) = await CreateInMemoryDbAsync();
        using (conn)
        using (db)
        {
            var service = new LogCenterService(db);

            var errorResult = await service.QueryAsync(
                category: null,
                keyword: null,
                from: null,
                to: null,
                page: 1,
                pageSize: 50,
                level: "Error");

            Assert.Equal(6, errorResult.Total);
            Assert.All(errorResult.Items, item => Assert.Equal("Error", item.Level));

            var timeResult = await service.QueryAsync(
                category: null,
                keyword: null,
                from: BaseTestTime.AddMinutes(-10),
                to: BaseTestTime.AddMinutes(1),
                page: 1,
                pageSize: 50);

            Assert.Equal(11, timeResult.Total);
        }
    }
}
