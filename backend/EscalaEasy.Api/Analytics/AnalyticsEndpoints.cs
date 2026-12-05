using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using EscalaEasy.Application.Telemetry;

namespace EscalaEasy.Api.Analytics;

public sealed record ClientAnalyticsEvent(string Name, string Session, string Detail = "", long DurationMs = 0, string Source = "direct");
public static partial class AnalyticsEndpoints
{
    private static readonly HashSet<string> Names = ["session_started", "view_opened", "session_ended", "session_heartbeat",
        "generation_started", "generation_applied", "generation_discarded", "generation_failed", "generation_cancelled",
        "native_export_started", "native_export_download", "native_export_failed", "native_import_started", "native_import_read", "native_import_failed",
        "pdf_started", "pdf_download", "pdf_failed", "pdf_cancelled", "client_error", "client_rejection", "react_error"];
    private static readonly HashSet<string> Views = ["", "timeline", "week", "month", "heatmap", "coverage", "solver"];
    [GeneratedRegex("^[a-f0-9]{32}$", RegexOptions.CultureInvariant)] private static partial Regex SessionPattern();
    [GeneratedRegex("^(Error|TypeError|RangeError|ReferenceError|SyntaxError|URIError|EvalError|Unknown)(@[a-zA-Z0-9_.-]{1,80}:[0-9]{1,7}:[0-9]{1,7})?$")]
    private static partial Regex ErrorPattern();

    public static bool IsValid(ClientAnalyticsEvent entry) => entry is not null && Names.Contains(entry.Name ?? "")
        && SessionPattern().IsMatch(entry.Session ?? "") && entry.DurationMs is >= 0 and <= 86400000
        && entry.Source is "direct" or "search" or "social" or "referral" or "internal"
        && (entry.Name is "client_error" or "client_rejection" or "react_error"
            ? ErrorPattern().IsMatch(entry.Detail ?? "") : Views.Contains(entry.Detail ?? ""));

    internal static bool Authorized(string authorization, string token)
    {
        if (token.Length < 32 || !authorization.StartsWith("Bearer ", StringComparison.Ordinal)) return false;
        return CryptographicOperations.FixedTimeEquals(SHA256.HashData(Encoding.UTF8.GetBytes(authorization[7..])),
            SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }

    public static void MapAnalytics(this WebApplication app)
    {
        app.MapPost("/telemetry/events", (ClientAnalyticsEvent[] entries, HttpContext context, AnalyticsOptions options, AnalyticsCollector collector) =>
        {
            if (!options.Enabled) return Results.NoContent();
            if (entries.Length is < 1 or > 20 || entries.Any(e => !IsValid(e))) return Results.BadRequest();
            string ua = context.Request.Headers.UserAgent.ToString();
            string device = ua.Contains("Mobile", StringComparison.OrdinalIgnoreCase) ? "mobile" : "desktop";
            string browser = ua.Contains("Edg/") ? "Edge" : ua.Contains("Firefox/") ? "Firefox" : ua.Contains("Chrome/") ? "Chrome" : ua.Contains("Safari/") ? "Safari" : "other";
            string os = ua.Contains("Android") ? "Android" : ua.Contains("iPhone") || ua.Contains("iPad") ? "iOS" : ua.Contains("Windows") ? "Windows" : ua.Contains("Mac OS") ? "macOS" : ua.Contains("Linux") ? "Linux" : "other";
            string country = options.TrustCountryHeader ? context.Request.Headers["X-Analytics-Country"].ToString() : "";
            if (country.Length != 2 || country.Any(c => c is < 'A' or > 'Z')) country = "unknown";
            foreach (var entry in entries) collector.Record(new(DateTimeOffset.UtcNow, entry.Name, entry.Session,
                entry.Detail, entry.DurationMs, device, browser, country, entry.Source, os));
            return Results.NoContent();
        }).WithMetadata(new RequestQuota(RequestQuotaKind.Telemetry));

        app.MapGet("/telemetry/summary", async (HttpContext context, AnalyticsOptions options, IAnalyticsStore store,
            AnalyticsCollector collector, int? days, CancellationToken cancellation) =>
        {
            if (!options.Enabled || !Authorized(context.Request.Headers.Authorization.ToString(), options.AdminToken)) return Results.Unauthorized();
            var entries = await store.ReadAsync(Math.Clamp(days ?? 7, 1, 30), cancellation);
            var sessions = entries.Where(e => e.Session.Length > 0).GroupBy(e => e.Session).ToArray();
            object Counts(IEnumerable<AnalyticsEvent> values, Func<AnalyticsEvent, string> key) => values.GroupBy(key)
                .Select(g => new { label = g.Key, count = g.Count() }).OrderByDescending(g => g.count).Take(100).ToArray();
            var errors = entries.Where(e => e.Name is "client_error" or "client_rejection" or "react_error" or "api_error" || e.Name.EndsWith("_failed"));
            return Results.Ok(new
            {
                sessions = sessions.Length,
                // Proxy for abandonment, not proof: old sessions that opened generation but never started it.
                generationDropoff = sessions.Count(g => g.Max(e => e.At) < DateTimeOffset.UtcNow.AddMinutes(-30)
                    && g.Any(e => e.Name == "view_opened" && e.Detail == "solver") && !g.Any(e => e.Name == "generation_started")),
                events = Counts(entries, e => e.Name),
                views = Counts(entries.Where(e => e.Name == "view_opened"), e => e.Detail),
                countries = Counts(entries.Where(e => e.Name == "session_started"), e => e.Country),
                devices = Counts(entries.Where(e => e.Name == "session_started"), e => e.Device),
                browsers = Counts(entries.Where(e => e.Name == "session_started"), e => e.Browser),
                sources = Counts(entries.Where(e => e.Name == "session_started"), e => e.Source),
                operatingSystems = Counts(entries.Where(e => e.Name == "session_started"), e => e.OperatingSystem),
                funnel = new[] { "session_started", "generation_started", "generation_applied", "native_export_download", "pdf_download" }
                    .Select(name => new { label = name, count = sessions.Count(g => g.Any(e => e.Name == name)) }),
                daily = Counts(entries.Where(e => e.Name == "session_started"), e => e.At.ToString("yyyy-MM-dd")),
                operations = entries.Where(e => e.Name is "calculation_completed" or "calculation_failed" or "export_completed" or "export_failed")
                    .GroupBy(e => e.Name + ": " + e.Detail).Select(g => new { label = g.Key, count = g.Count(), averageMs = (long)g.Average(e => e.DurationMs) }),
                errors = errors.GroupBy(e => e.Name + ": " + e.Detail).OrderByDescending(g => g.Count()).Take(50)
                    .Select(g => new { label = g.Key, count = g.Count(), sessions = g.Where(e => e.Session != "").Select(e => e.Session).Distinct().Count(), last = g.Max(e => e.At) }),
                savedSinceRestart = collector.Saved, droppedSinceRestart = collector.Dropped,
                retentionDays = 30, dailyStorageLimitBytes = 4 * 1024 * 1024
            });
        }).WithMetadata(new RequestQuota(RequestQuotaKind.Telemetry));
    }
}
