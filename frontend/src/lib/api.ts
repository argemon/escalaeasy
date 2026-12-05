import { normalizeResultTimes } from "./dateTime";
import { track } from "./analytics";
import { calculationDocument, restoreCalculationLabels } from "./calculationDocument";
import { downloadText, nativeFilename, readNativeFile, serializeNative } from "./nativeDocument";
export { serializeNative } from "./nativeDocument";
import type { EscalaEasyDocument, ScheduleResult } from "../types/schedule";

export const API_URL = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5003" : "")).replace(/\/$/, "");
export { planningPeriod } from "./analysis";
import { planningPeriod } from "./analysis";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
  errors: { code: string; message: string; target?: string }[];
  warnings: { code: string; message: string; target?: string }[];
  metadata: Record<string, unknown>;
};

export async function solveSchedule(document: EscalaEasyDocument): Promise<ScheduleResult> {
  const local = document;
  document = calculationDocument(document);
  // Measure the exact serialized UTF-8 body before opening the connection.
  const body = JSON.stringify({ document, ...planningPeriod(document) });
  if (new TextEncoder().encode(body).byteLength > 2 * 1024 * 1024)
    throw new Error("O planejamento é maior que o limite de 2 MB.");
  let response: Response;
  try {
    response = await fetch(API_URL + "/solve", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body, signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError")
      throw new Error("O servidor demorou para responder. Aguarde e tente novamente.");
    throw new Error("Não foi possível conectar ao serviço de escalas. Tente novamente em alguns instantes.");
  }
  const retry = Number(response.headers.get("Retry-After"));
  const wait = Number.isFinite(retry) && retry > 0 ? Math.ceil(retry) + " segundos" : "alguns segundos";
  if (response.status === 429 || response.status === 503)
    throw new Error("O serviço está ocupado ou o limite de solicitações foi atingido. Aguarde " + wait + " e tente novamente.");
  if (response.status === 504)
    throw new Error("O cálculo atingiu o tempo limite. Reduza o período ou as regras e tente novamente.");
  if (response.status === 413) throw new Error("O planejamento é maior que o limite de 2 MB.");
  let envelope: ApiEnvelope<ScheduleResult>;
  try { envelope = await response.json(); }
  catch { throw new Error("O serviço está temporariamente indisponível. Tente novamente em alguns instantes."); }
  if (!response.ok || !envelope.success || !envelope.data) {
    throw new Error(envelope.errors?.map(error => error.message).join(", ") || "Não foi possível gerar a escala (HTTP " + response.status + ").");
  }

  return restoreCalculationLabels(normalizeResultTimes(envelope.data,document.company?.timeZone),local);
}

export function exportNative(document: EscalaEasyDocument) {
  track("native_export_started");
  try { downloadText(serializeNative(document), nativeFilename(document)); track("native_export_download"); }
  catch (error) { track("native_export_failed"); throw error; }
}

export async function importNative(file: File): Promise<EscalaEasyDocument> {
  track("native_import_started");
  try { const document = await readNativeFile(file); track("native_import_read"); return document; }
  catch (error) { track("native_import_failed"); throw error; }
}
