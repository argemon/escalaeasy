import { displayTemporalText } from "../lib/displayTime";
import { useState } from "react";
import { CalendarRange, ChevronDown } from "lucide-react";
import { periodError } from "../lib/planningPeriod";
import { useScheduleStore } from "../store/scheduleStore";
import { Button } from "./ui";

export function PlanningPeriodEditor() {
  const period = useScheduleStore(state => state.document.planningPeriod);
  const setPeriod = useScheduleStore(state => state.setPlanningPeriod);
  const [draft, setDraft] = useState(period);
  const [expanded, setExpanded] = useState(false);
  const error = periodError(draft);
  return <div className="planning-period-section" data-expanded={expanded}>
    <button type="button" className="mobile-period-toggle" aria-expanded={expanded} aria-controls="planning-period-form" onClick={() => setExpanded(!expanded)}><CalendarRange className="size-4" aria-hidden="true" /><span>Período · {period.start.split("-").reverse().join("/")} a {period.end.split("-").reverse().join("/")}</span><ChevronDown className={`ml-auto size-4 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" /></button>
    <form id="planning-period-form" className="planning-period" aria-label="Período de planejamento" onSubmit={e => {e.preventDefault(); if (!error) { setPeriod(draft); setExpanded(false); }}}>
    <span className="self-center text-sm font-medium">Período</span>
    {(["start", "end"] as const).map(field => <label key={field} className="text-xs">{field === "start" ? "Início" : "Fim (inclusive)"}<input type="date" required min="1900-01-01" max="2100-12-31" value={draft[field]} onChange={e => setDraft({...draft,[field]:e.target.value})} className="ml-2 rounded border border-border bg-background p-1 text-sm" /></label>)}
    <Button type="submit" className="h-8 text-xs" disabled={!!error || (draft.start === period.start && draft.end === period.end)}>Aplicar período</Button>
    <span className="period-hint text-xs text-muted-foreground" title="Calendário, cobertura e geração usam estas datas.">Até 31 dias</span>
    {error && <p role="alert" className="text-xs text-red-600">{displayTemporalText(error)}</p>}
  </form></div>;
}
