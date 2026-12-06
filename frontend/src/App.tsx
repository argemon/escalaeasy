import { ShiftEditor } from "./components/ShiftEditor";
import { PlanningActions } from "./components/PlanningActions";
import { IntervalNotices } from "./components/IntervalNotices";
import { lazy, Suspense, useEffect, useState } from "react";
import { ChevronDown, Settings2 } from "lucide-react";
import { EmployeeDrawer } from "./components/EmployeeDrawer";
import { GlobalHeader } from "./components/GlobalHeader";
import { OperationalSidebar } from "./components/OperationalSidebar";
import { OperationalTimeline } from "./components/OperationalTimeline";
import { SolverPanel } from "./components/SolverPanel";
import { useScheduleStore } from "./store/scheduleStore";
import { AnalyticsPrivacy } from "./components/AnalyticsPrivacy";
import { track } from "./lib/analytics";

const ScheduleCalendar = lazy(() => import("./components/ScheduleCalendar").then(module => ({ default: module.ScheduleCalendar })));

export default function App() {
  const [mobileSetupOpen, setMobileSetupOpen] = useState(false);
  const viewMode = useScheduleStore((state) => state.viewMode);
  useEffect(() => { track("view_opened", viewMode); }, [viewMode]);
  const periodKey = useScheduleStore(state => state.document.id+state.document.planningPeriod.start+state.document.planningPeriod.end);
  const companyName = useScheduleStore(state => state.document.company.name);
  useEffect(() => { document.title = companyName === "EscalaEasy" ? companyName : `${companyName} · EscalaEasy`; }, [companyName]);
  const theme = useScheduleStore((state) => state.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <div className="app-shell relative flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <GlobalHeader onNavigate={() => setMobileSetupOpen(false)} />
      <AnalyticsPrivacy />
      <PlanningActions />
      <IntervalNotices />
      <div className="mobile-workspace-switch">
        <button type="button" aria-expanded={mobileSetupOpen} aria-controls="workspace-settings" onClick={() => setMobileSetupOpen(!mobileSetupOpen)}>
          <Settings2 className="size-5" aria-hidden="true" />
          <span>{mobileSetupOpen ? "Voltar para a escala" : "Configure sua escala"}<small>Empresa, funções, cobertura e equipe</small></span>
          <ChevronDown className={`ml-auto size-5 ${mobileSetupOpen ? "rotate-180" : ""}`} aria-hidden="true" />
        </button>
      </div>
      <div className="workspace-grid grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-auto p-3 lg:grid-cols-[280px_minmax(0,1fr)]" data-configuring={mobileSetupOpen}>
        <div id="workspace-settings" className="workspace-sidebar min-h-0 overflow-auto rounded-2xl border border-border">
          <OperationalSidebar onOpenSetup={() => setMobileSetupOpen(true)} onShowSchedule={() => setMobileSetupOpen(false)} />
        </div>
        {viewMode === "week" || viewMode === "month" ? <Suspense fallback={<p role="status" className="p-4">Carregando calendário…</p>}><ScheduleCalendar key={viewMode+periodKey} /></Suspense> : viewMode === "solver" ? <SolverPanel key={periodKey} /> : <OperationalTimeline />}

      </div>
      <EmployeeDrawer />
      <ShiftEditor />
    </div>
  );
}
