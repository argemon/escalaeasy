const storageKey = "escalaeasy-welcome-dismissed";
// Keep dismissal for this tab even when browser storage is unavailable.
let dismissed = false;

export function shouldShowFirstVisitGuide(): boolean {
  if (dismissed) return false;
  try { return window.localStorage.getItem(storageKey) !== "yes"; }
  catch { return true; }
}

export function dismissFirstVisitGuide(): void {
  dismissed = true;
  try { window.localStorage.setItem(storageKey, "yes"); }
  catch { /* Dismissing the guide must remain possible without storage. */ }
}
