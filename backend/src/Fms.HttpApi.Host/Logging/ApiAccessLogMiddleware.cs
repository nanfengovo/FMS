using System.Diagnostics;
using Fms.Application.Logging;
using Fms.Domain.Logging;

namespace Fms.HttpApi.Host.Logging;

public class ApiAccessLogMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogSink _sink;

    public ApiAccessLogMiddleware(RequestDelegate next, ILogSink sink)
    {
        _next = next;
        _sink = sink;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value ?? "";
        var watch = Stopwatch.StartNew();
        await _next(context);
        if (!path.StartsWith("/api", StringComparison.OrdinalIgnoreCase)) return;
        if (HttpMethods.IsGet(context.Request.Method) && path.StartsWith("/api/logs", StringComparison.OrdinalIgnoreCase)) return;

        var status = context.Response.StatusCode;
        if (status < 400 && IsHighFrequencyTelemetry(path))
        {
            return;
        }

        var inbound = path.Contains("dispatch", StringComparison.OrdinalIgnoreCase) || path.StartsWith("/api/v1", StringComparison.OrdinalIgnoreCase);
        var fullPath = path + context.Request.QueryString;
        var message = $"{context.Request.Method} {path} -> {status}";
        var actor = context.User.Identity?.Name ?? "anonymous";
        var traceId = context.TraceIdentifier;
        _sink.Enqueue(new LogWrite
        {
            Category = inbound ? LogCategory.Inbound : LogCategory.Api,
            Level = status >= 500 ? "Error" : status >= 400 ? "Warning" : "Information",
            Source = inbound ? "Inbound" : "Api",
            Actor = actor,
            Message = message,
            Method = context.Request.Method,
            Path = fullPath,
            StatusCode = status,
            DurationMs = watch.ElapsedMilliseconds,
            TraceId = traceId,
            Success = status < 400,
            TaskSerial = LogCorrelation.TaskSerialOf(traceId, actor, message, fullPath, null),
            VehicleId = LogCorrelation.VehicleIdOf(traceId, actor, message, fullPath, null)
        });
    }

    public static bool IsHighFrequencyTelemetry(string path) =>
        LogCenterService.IsHighFrequencyTelemetry(path);
}
