import { useMemo } from "react";
import { datePart, displayClock, timePart } from "../lib/dateTime";
import { planningDays } from "../lib/planningPeriod";
import { weeklyCoverage } from "../lib/weeklyCoverage";
import { intervalNotice } from "../lib/intervalNotice";
import { authorizedHolidayShift, holidayOn } from "../lib/holidays";
import { outsideOperatingHours } from "../lib/coverageRules";
import { useScheduleStore } from "../store/scheduleStore";

export function MobileMonthAgenda({ onDayClick }: { onDayClick: (date: string) => void }) {
  const { document, selectShift } = useScheduleStore();
  const days = useMemo(() => planningDays(document).map(date => ({ date, shifts: weeklyCoverage(document, date) })), [document]);
  return <section className="mobile-month-agenda" aria-label="Escala mensal por dia">
    <h2 className="text-lg font-semibold">Escala mensal</h2>
    <p className="mb-4 text-xs text-muted-foreground">Todos os dias do período. Toque na data para configurar feriados ou em um turno salvo para editar. +1d: termina no dia seguinte.</p>
    {days.map(({ date, shifts }) => {
      const holiday = holidayOn(document.company, date);
      return <article key={date} className="mb-3 overflow-hidden rounded-xl border border-border bg-card">
        <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-border bg-primary/10 px-4 py-3 text-left text-sm font-semibold" onClick={() => onDayClick(date)} aria-label={`Configurar dia ${date}`}>
          <span>{new Date(date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}</span>
          <span className="text-xs font-normal">{holiday ? holiday.name + (holiday.closed ? " · Fechada" : " · Aberta") : "Configurar dia"}</span>
        </button>
        <div className="space-y-2 p-3">
          {shifts.map(shift => {
            const employee = document.employees.find(person => person.id === shift.employeeId);
            const notice = intervalNotice(document.company, employee, shift);
            const outside = !authorizedHolidayShift(document.company, shift) && outsideOperatingHours(document.company, new Date(shift.start).getDay(), timePart(shift.start), timePart(shift.end));
            return <button key={shift.id} type="button" className="block w-full rounded-lg border border-border p-3 text-left text-sm" onClick={() => shift.planned ? window.alert("Prévia estimada. Use Criar turno para salvar um horário explícito.") : selectShift({ id: shift.id, employeeId: shift.employeeId, date })}>
              <strong className="block">{shift.pinned && "🔒 "}{employee?.name ?? "Funcionário"}</strong>
              <span className="block text-xs text-muted-foreground">{shift.role}</span>
              <span className="mt-1 block font-semibold tabular-nums">{displayClock(shift.start)}–{displayClock(shift.end)}{datePart(shift.end) > datePart(shift.start) && " +1d"}</span>
              {shift.break && <span className="block text-xs text-muted-foreground">Intervalo {displayClock(shift.break.start)}–{displayClock(shift.break.end)}</span>}
              {notice && <span className="block text-xs text-amber-700 dark:text-amber-300" title={notice.description}>{notice.label}</span>}
              {outside && <span className="block text-xs text-amber-700 dark:text-amber-300">Fora do expediente</span>}
              {shift.planned && <span className="block text-xs text-muted-foreground">Prévia estimada</span>}
            </button>;
          })}
          {!shifts.length && <p className="text-sm text-muted-foreground">Sem turnos salvos ou previstos.</p>}
        </div>
      </article>;
    })}
  </section>;
}
