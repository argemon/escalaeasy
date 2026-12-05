using System.Threading.Channels;
using EscalaEasy.Application.Telemetry;

namespace EscalaEasy.Api.Analytics;

public sealed class AnalyticsOptions
{
    public bool Enabled { get; set; }
    public string AdminToken { get; set; } = "";
    public string Directory { get; set; } = "analytics-data";
    public bool TrustCountryHeader { get; set; }
}

public sealed class AnalyticsCollector(IAnalyticsStore store, AnalyticsOptions options,
    ILogger<AnalyticsCollector> logger) : BackgroundService
{
    private readonly Channel<AnalyticsEvent> pending = Channel.CreateBounded<AnalyticsEvent>(2048);
    private long dropped, saved;
    private DateTimeOffset warningAfter;
    private void WarnStorage(Exception error)
    {
        if (DateTimeOffset.UtcNow < warningAfter) return;
        warningAfter = DateTimeOffset.UtcNow.AddMinutes(1);
        logger.LogWarning("Analytics storage unavailable ({Type}); events may be discarded", error.GetType().Name);
    }
    public long Dropped => Interlocked.Read(ref dropped);
    public long Saved => Interlocked.Read(ref saved);
    public void Record(string name, string detail = "", long durationMs = 0) =>
        Record(new(DateTimeOffset.UtcNow, name, Detail: detail, DurationMs: durationMs));
    public void Record(AnalyticsEvent entry)
    {
        if (options.Enabled && !pending.Writer.TryWrite(entry)) Interlocked.Increment(ref dropped);
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        pending.Writer.TryComplete();
        await base.StopAsync(cancellationToken);
        while (pending.Reader.TryRead(out var entry))
        {
            try { await store.AppendAsync(entry, cancellationToken); Interlocked.Increment(ref saved); }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException or OperationCanceledException)
            { Interlocked.Increment(ref dropped); }
        }
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled) return;
        DateTimeOffset pruneAt = DateTimeOffset.MinValue;
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                if (DateTimeOffset.UtcNow >= pruneAt)
                { await store.PruneAsync(stoppingToken); pruneAt = DateTimeOffset.UtcNow.AddHours(1); }
                while (pending.Reader.TryRead(out var entry))
                {
                    try { await store.AppendAsync(entry, stoppingToken); Interlocked.Increment(ref saved); }
                    catch (Exception error) when (error is IOException or UnauthorizedAccessException)
                    { Interlocked.Increment(ref dropped); WarnStorage(error); }
                }
                await Task.Delay(1000, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
            catch (Exception error) when (error is IOException or UnauthorizedAccessException)
            { WarnStorage(error); await Task.Delay(1000, stoppingToken); }
        }
    }
}
