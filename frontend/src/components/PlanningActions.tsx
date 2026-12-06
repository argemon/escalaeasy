import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ReuseTools } from "./ReuseTools";
import { useScheduleStore } from "../store/scheduleStore";
import { Button } from "./ui";
export function PlanningActions() {
  const { document, selectShift, undo, redo, undoCount, redoCount } = useScheduleStore();
  const [expanded, setExpanded] = useState(false);
  return <div className="planning-actions-section" data-expanded={expanded}>
    <button type="button" className="mobile-actions-toggle" aria-expanded={expanded} aria-controls="planning-actions-controls" onClick={() => setExpanded(!expanded)}>Editar turnos e histórico<ChevronDown className={`size-4 ${expanded ? "rotate-180" : ""}`} aria-hidden="true" /></button>
    <div id="planning-actions-controls" className="planning-actions flex flex-wrap items-center gap-2 border-b border-border bg-card">
      <Button type="button" disabled={!document.employees.length} onClick={() => selectShift({ employeeId: document.employees[0].id, date: document.planningPeriod.start })}>Criar turno</Button>
      <Button type="button" disabled={!undoCount} onClick={undo}>Desfazer ({undoCount})</Button>
      <Button type="button" disabled={!redoCount} onClick={redo}>Refazer ({redoCount})</Button>
      <ReuseTools />
      <details className="text-xs"><summary>Histórico da sessão</summary>Você pode desfazer até 20 alterações recentes nesta sessão, conforme o espaço disponível. Ao recarregar a página, importar ou restaurar um arquivo, esse histórico é reiniciado. Versões arquivadas são preservadas.</details>
    </div>
  </div>;
}
