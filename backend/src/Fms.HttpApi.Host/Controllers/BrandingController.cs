using System.Text.Json;
using System.Xml;
using Fms.Application.Logging;
using Fms.Domain.Identity;
using Fms.EntityFrameworkCore;
using Fms.HttpApi.Host.Authorization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Fms.HttpApi.Host.Controllers;

[ApiController]
[Route("api/fms/branding")]
public class BrandingController : ControllerBase
{
    private const string LogoKey = "branding-logo-v1";
    private const long MaxLogoBytes = 10 * 1024 * 1024;
    private readonly FmsDbContext _db;
    private readonly IAuditLogService _auditLog;

    public BrandingController(FmsDbContext db, IAuditLogService auditLog)
    {
        _db = db;
        _auditLog = auditLog;
    }

    [AllowAnonymous]
    [HttpGet("logo")]
    public async Task<IActionResult> GetLogo(CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "no-store, max-age=0";
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.ContentSecurityPolicy = "sandbox; default-src 'none'; style-src 'unsafe-inline'";

        var stored = await _db.AppStates.AsNoTracking()
            .FirstOrDefaultAsync(state => state.Key == LogoKey, cancellationToken);
        if (stored != null)
        {
            try
            {
                var logo = JsonSerializer.Deserialize<StoredLogo>(stored.Value);
                if (logo != null)
                {
                    var bytes = Convert.FromBase64String(logo.Data);
                    string? contentType = DetectContentType(bytes);
                    if (bytes.Length <= MaxLogoBytes && contentType != null && contentType == logo.ContentType)
                    {
                        return File(bytes, contentType);
                    }
                }
            }
            catch (Exception ex) when (ex is JsonException or FormatException or ArgumentNullException)
            {
                // A damaged saved logo falls back to the bundled image.
            }
        }

        string defaultLogo = Path.Combine(AppContext.BaseDirectory, "default-logo.png");
        if (!System.IO.File.Exists(defaultLogo)) return NotFound();
        return PhysicalFile(defaultLogo, "image/png");
    }

    [Authorize]
    [RequiresPermission(FmsPermissions.System)]
    [HttpPut("logo")]
    [RequestSizeLimit(MaxLogoBytes + 65536)]
    public async Task<IActionResult> UploadLogo(IFormFile? file, CancellationToken cancellationToken)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { message = "请选择图片文件" });
        if (file.Length > MaxLogoBytes)
            return BadRequest(new { message = "Logo 文件不能超过 10 MB" });

        await using var buffer = new MemoryStream();
        await file.CopyToAsync(buffer, cancellationToken);
        byte[] bytes = buffer.ToArray();
        string? contentType = DetectContentType(bytes);
        if (contentType == null)
            return BadRequest(new { message = "请选择有效的 PNG、JPG、WebP、GIF、SVG、ICO、AVIF 或 BMP 图片" });

        string value = JsonSerializer.Serialize(new StoredLogo(contentType, Convert.ToBase64String(bytes)));
        await _db.Database.ExecuteSqlInterpolatedAsync($@"
            INSERT INTO Fms_AppState (Key, Value) VALUES ({LogoKey}, {value})
            ON CONFLICT(Key) DO UPDATE SET Value = excluded.Value", cancellationToken);
        _auditLog.Log(User.Identity?.Name ?? "Admin", "UPDATE_CONFIG", "branding", "更新平台 Logo");
        return Ok(new { success = true });
    }

    [Authorize]
    [RequiresPermission(FmsPermissions.System)]
    [HttpDelete("logo")]
    public async Task<IActionResult> ResetLogo(CancellationToken cancellationToken)
    {
        await _db.AppStates.Where(state => state.Key == LogoKey).ExecuteDeleteAsync(cancellationToken);
        _auditLog.Log(User.Identity?.Name ?? "Admin", "UPDATE_CONFIG", "branding", "恢复默认 Logo");
        return Ok(new { success = true });
    }

    private static string? DetectContentType(byte[] bytes)
    {
        ReadOnlySpan<byte> data = bytes;
        if (data.StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 })) return "image/png";
        if (data.StartsWith(new byte[] { 255, 216, 255 })) return "image/jpeg";
        if (data.StartsWith("GIF87a"u8) || data.StartsWith("GIF89a"u8)) return "image/gif";
        if (data.Length >= 12 && data.StartsWith("RIFF"u8) && data.Slice(8, 4).SequenceEqual("WEBP"u8)) return "image/webp";
        if (data.StartsWith(new byte[] { 0, 0, 1, 0 })) return "image/x-icon";
        if (data.StartsWith("BM"u8)) return "image/bmp";
        if (data.Length >= 12 && data.Slice(4, 4).SequenceEqual("ftyp"u8) &&
            (data.Slice(8, 4).SequenceEqual("avif"u8) || data.Slice(8, 4).SequenceEqual("avis"u8))) return "image/avif";

        try
        {
            var settings = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = MaxLogoBytes };
            using var stream = new MemoryStream(bytes, writable: false);
            using var reader = XmlReader.Create(stream, settings);
            reader.MoveToContent();
            bool isSvg = reader.LocalName == "svg" && (reader.NamespaceURI == "http://www.w3.org/2000/svg" || reader.NamespaceURI == "");
            while (reader.Read()) { }
            return isSvg ? "image/svg+xml" : null;
        }
        catch (XmlException)
        {
            return null;
        }
    }

    private sealed record StoredLogo(string ContentType, string Data);
}
