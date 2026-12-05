using System.Globalization;
using System.Text.Json;
using EscalaEasy.Application.Telemetry;

namespace EscalaEasy.Infrastructure.Telemetry;

// Single API instance. Daily files bound disk usage; only one writer owns the journal.
public sealed class FileAnalyticsStore(string directory) : IAnalyticsStore
{
    public const long DailyLimit = 4 * 1024 * 1024;
    private readonly SemaphoreSlim gate = new(1, 1);
    private string FileFor(DateTimeOffset date) => Path.Combine(directory, date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + ".jsonl");

    public async Task AppendAsync(AnalyticsEvent entry, CancellationToken cancellation)
    {
        await gate.WaitAsync(cancellation);
        try
        {
            Directory.CreateDirectory(directory);
            string path = FileFor(entry.At);
            string json = JsonSerializer.Serialize(entry) + "\n";
            if (new FileInfo(path) is { Exists: true, Length: >= DailyLimit })
                throw new IOException("Analytics daily storage limit reached.");
            await File.AppendAllTextAsync(path, json, cancellation);
        }
        finally { gate.Release(); }
    }

    public async Task<IReadOnlyList<AnalyticsEvent>> ReadAsync(int days, CancellationToken cancellation)
    {
        var entries = new List<AnalyticsEvent>();
        // Copy a bounded daily snapshot under the writer lock; aggregate outside it.
        for (int i = Math.Clamp(days, 1, 30) - 1; i >= 0; i--)
        {
            string[] lines;
            await gate.WaitAsync(cancellation);
            try
            {
                string path = FileFor(DateTimeOffset.UtcNow.AddDays(-i));
                if (!File.Exists(path)) continue;
                if (new FileInfo(path).Length > DailyLimit + 4096) continue;
                lines = await File.ReadAllLinesAsync(path, cancellation);
            }
            finally { gate.Release(); }
            foreach (string line in lines)
            {
                try { if (JsonSerializer.Deserialize<AnalyticsEvent>(line) is { } entry) entries.Add(entry); }
                catch (JsonException) { /* A partial tail after a crash is ignored. */ }
            }
        }
        return entries;
    }

    public Task PruneAsync(CancellationToken cancellation)
    {
        if (!Directory.Exists(directory)) return Task.CompletedTask;
        foreach (string path in Directory.EnumerateFiles(directory, "*.jsonl"))
        {
            cancellation.ThrowIfCancellationRequested();
            if (DateOnly.TryParseExact(Path.GetFileNameWithoutExtension(path), "yyyy-MM-dd", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out var date) && date < DateOnly.FromDateTime(DateTime.UtcNow).AddDays(-29)) File.Delete(path);
        }
        return Task.CompletedTask;
    }
}
