const endpoint = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5003" : "")).replace(/\/$/, "") + "/telemetry/events";
const available = import.meta.env.VITE_ANALYTICS_ENABLED === "true";
const preferenceKey = "escalaeasy.analytics";
type Event = { name: string; session: string; detail: string; durationMs: number; source: string };
let enabled = false;
let session = "";
let queue: Event[] = [];
let started = 0;
let lastView = "";
function source() {
  try {
    if (!document.referrer) return "direct";
    const host = new URL(document.referrer).hostname;
    if (host === window.location.hostname) return "internal";
    if (/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com)$/.test(host)) return "search";
    if (/(^|\.)(facebook\.com|instagram\.com|linkedin\.com|t\.co|x\.com)$/.test(host)) return "social";
    return "referral";
  } catch { return "direct"; }
}

export function analyticsAvailable() { return available; }
export function analyticsPreference(): string | null {
  try { return localStorage.getItem(preferenceKey); } catch { return null; }
}
export function setAnalyticsPreference(allow: boolean) {
  try { localStorage.setItem(preferenceKey, allow ? "yes" : "no"); } catch { /* Still applies for this page. */ }
  enabled = available && allow;
  queue = [];
  if (enabled) { try { beginSession(); } catch { enabled = false; } }
}
function beginSession() {
  session = crypto.randomUUID().replaceAll("-", "");
  started = Date.now();
  track("session_started");
  if (lastView) { const view = lastView; lastView = ""; track("view_opened", view); }
}
export function track(name: string, detail = "", durationMs = 0) {
  try {
    if (name === "view_opened") { if (lastView === detail) return; lastView = detail; }
    if (!enabled || queue.length >= 20) return;
    queue.push({ name, session, detail, durationMs: Math.min(86400000, Math.max(0, Math.round(durationMs))), source: source() });
  } catch { /* Analytics never interrupts the product. */ }
}
export function flushAnalytics() {
  if (!enabled || !queue.length) return;
  const body = JSON.stringify(queue.splice(0, 20));
  try {
    void fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body,
      keepalive: true, signal: AbortSignal.timeout(5000), credentials: "omit" }).catch(() => {});
  } catch { /* Offline telemetry is discarded, never retried indefinitely. */ }
}
const errorKinds = new Set(["Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "URIError", "EvalError"]);
export function errorDetail(error: unknown, filename?: string, line = 0, column = 0): string {
  const name = error instanceof Error && errorKinds.has(error.name) ? error.name : "Unknown";
  // Messages and stacks can contain employee names or document values. Only retain a bundle location.
  if (filename) {
    try {
      const file = new URL(filename, window.location.href).pathname.split("/").pop() ?? "";
      if (/^[a-zA-Z0-9_.-]{1,80}\.js$/.test(file) && line >= 0 && line <= 9999999 && column >= 0 && column <= 9999999)
        return `${name}@${file}:${line}:${column}`;
    } catch { /* No raw URL fallback. */ }
  }
  return name;
}
export function startAnalytics() {
  if (!available) return;
  enabled = analyticsPreference() === "yes";
  if (enabled) { try { beginSession(); } catch { enabled = false; } }
  window.addEventListener("error", e => track("client_error", errorDetail(e.error, e.filename, e.lineno, e.colno)));
  window.addEventListener("unhandledrejection", e => track("client_rejection", errorDetail(e.reason)));
  window.addEventListener("pagehide", () => { track("session_ended", lastView, Date.now() - started); flushAnalytics(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushAnalytics(); });
  window.addEventListener("pageshow", e => { if (e.persisted && enabled) beginSession(); });
  window.setInterval(flushAnalytics, 10000);
  window.setInterval(() => {
    if (document.visibilityState === "visible") track("session_heartbeat", lastView, Date.now() - started);
  }, 60000);
}
