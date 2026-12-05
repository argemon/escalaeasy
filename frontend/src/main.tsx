import React from "react";
import ReactDOM from "react-dom/client";
import { lazy, Suspense } from "react";
import { startAnalytics } from "./lib/analytics";
import { AppErrorBoundary } from "./components/AppErrorBoundary";
import "./styles/globals.css";

const admin = window.location.pathname.replace(/\/$/, "") === "/analytics";
const Screen = admin ? lazy(() => import("./components/AnalyticsDashboard")) : lazy(() => import("./App"));
if (!admin) startAnalytics();
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppErrorBoundary><Suspense fallback={<p role="status">Carregando…</p>}><Screen /></Suspense></AppErrorBoundary>
  </React.StrictMode>
);
