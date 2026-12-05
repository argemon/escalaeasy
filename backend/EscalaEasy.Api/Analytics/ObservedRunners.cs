using System.Diagnostics;
using EscalaEasy.Application.Contracts;

namespace EscalaEasy.Api.Analytics;

public sealed class ObservedCalculationRunner(CalculationWorker worker, AnalyticsCollector analytics) : ICalculationRunner
{
    public async Task<ScheduleResult> RunAsync(string operation, ScheduleRequest request, CancellationToken cancellation)
    {
        var clock = Stopwatch.StartNew();
        try
        {
            var result = await worker.RunAsync(operation, request, cancellation);
            analytics.Record("calculation_completed", operation + ":" + (result.Optimization?.Status ?? "analyzed"), clock.ElapsedMilliseconds);
            return result;
        }
        catch (Exception error)
        {
            analytics.Record("calculation_failed", operation + ":" + FailureCode(error), clock.ElapsedMilliseconds);
            throw;
        }
    }
    internal static string FailureCode(Exception error) => error switch
    { OperationCanceledException => "cancelled", ApiFailure failure => failure.Code, _ => "internalError" };
}

public sealed class ObservedExportRunner(ExportWorker worker, AnalyticsCollector analytics) : IExportRunner
{
    public async Task<ExportResult> RunAsync(ExportRequest request, CancellationToken cancellation)
    {
        var clock = Stopwatch.StartNew();
        string format = request.Format?.ToLowerInvariant() is "pdf" ? "pdf" : "xlsx";
        try
        {
            var result = await worker.RunAsync(request, cancellation);
            analytics.Record("export_completed", format, clock.ElapsedMilliseconds);
            return result;
        }
        catch (Exception error)
        {
            analytics.Record("export_failed", format + ":" + ObservedCalculationRunner.FailureCode(error), clock.ElapsedMilliseconds);
            throw;
        }
    }
}
