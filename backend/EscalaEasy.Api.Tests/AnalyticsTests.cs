using EscalaEasy.Api.Analytics;
using EscalaEasy.Application.Telemetry;
using EscalaEasy.Infrastructure.Telemetry;

namespace EscalaEasy.Api.Tests;

public sealed class AnalyticsTests
{
    [Fact]
    public void RejectsUnknownEventsRawMessagesAndDocumentIdentifiers()
    {
        string session = new('a', 32);
        Assert.True(AnalyticsEndpoints.IsValid(new("view_opened", session, "solver")));
        Assert.True(AnalyticsEndpoints.IsValid(new("client_error", session, "TypeError@app-ab12.js:10:2")));
        Assert.False(AnalyticsEndpoints.IsValid(new("document_saved", session)));
        Assert.False(AnalyticsEndpoints.IsValid(new("view_opened", session, "Employee Alice")));
        Assert.False(AnalyticsEndpoints.IsValid(new("client_error", session, "Alice: failed to parse document")));
        Assert.False(AnalyticsEndpoints.IsValid(new("session_started", "document-id")));
        Assert.False(AnalyticsEndpoints.IsValid(new("session_ended", session, DurationMs: -1)));
        Assert.False(AnalyticsEndpoints.IsValid(new("session_started", session, Source: "https://private.example/alice")));
    }

    [Fact]
    public void AdminRequiresExactBearerAndStrongConfiguredToken()
    {
        string token = new('x', 48);
        Assert.True(AnalyticsEndpoints.Authorized("Bearer " + token, token));
        Assert.False(AnalyticsEndpoints.Authorized("Bearer " + new string('y', 48), token));
        Assert.False(AnalyticsEndpoints.Authorized(token, token));
        Assert.False(AnalyticsEndpoints.Authorized("Bearer short", "short"));
    }

    [Fact]
    public async Task JournalSurvivesNewInstanceIgnoresPartialTailAndPrunesOnlyOldDailyFiles()
    {
        string folder = Path.Combine(Path.GetTempPath(), "escalaeasy-analytics-" + Guid.NewGuid().ToString("N"));
        try
        {
            var store = new FileAnalyticsStore(folder);
            var entry = new AnalyticsEvent(DateTimeOffset.UtcNow, "session_started", new string('a', 32));
            await store.AppendAsync(entry, default);
            string current = Path.Combine(folder, entry.At.ToString("yyyy-MM-dd") + ".jsonl");
            await File.AppendAllTextAsync(current, "{partial\n");
            Assert.Single(await new FileAnalyticsStore(folder).ReadAsync(7, default));
            string old = Path.Combine(folder, DateTimeOffset.UtcNow.AddDays(-30).ToString("yyyy-MM-dd") + ".jsonl");
            string unrelated = Path.Combine(folder, "keep.jsonl");
            await File.WriteAllTextAsync(old, "old"); await File.WriteAllTextAsync(unrelated, "keep");
            await store.PruneAsync(default);
            Assert.False(File.Exists(old)); Assert.True(File.Exists(current)); Assert.True(File.Exists(unrelated));
        }
        finally { if (Directory.Exists(folder)) Directory.Delete(folder, true); }
    }

    [Fact]
    public async Task JournalRefusesDailyOverflow()
    {
        string folder = Path.Combine(Path.GetTempPath(), "escalaeasy-analytics-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        try
        {
            var entry = new AnalyticsEvent(DateTimeOffset.UtcNow, "session_started");
            await using (var file = File.Create(Path.Combine(folder, entry.At.ToString("yyyy-MM-dd") + ".jsonl"))) file.SetLength(FileAnalyticsStore.DailyLimit);
            await Assert.ThrowsAsync<IOException>(() => new FileAnalyticsStore(folder).AppendAsync(entry, default));
        }
        finally { Directory.Delete(folder, true); }
    }
}
