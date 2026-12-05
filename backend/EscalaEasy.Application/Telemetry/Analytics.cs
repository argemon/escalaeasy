namespace EscalaEasy.Application.Telemetry;

// Operational metadata only. Never put document data, URLs or exception messages here.
public sealed record AnalyticsEvent(DateTimeOffset At, string Name, string Session = "",
    string Detail = "", long DurationMs = 0, string Device = "", string Browser = "", string Country = "",
    string Source = "", string OperatingSystem = "");
public interface IAnalyticsStore
{
    Task AppendAsync(AnalyticsEvent entry, CancellationToken cancellation);
    Task<IReadOnlyList<AnalyticsEvent>> ReadAsync(int days, CancellationToken cancellation);
    Task PruneAsync(CancellationToken cancellation);
}
