import { useState, type FormEvent } from "react";
const api = (import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? "http://localhost:5003" : "")).replace(/\/$/, "");
type Row = { label: string; count: number; averageMs?: number; sessions?: number; last?: string };
type Summary = { sessions: number; generationDropoff: number; droppedSinceRestart: number; savedSinceRestart: number;
  events: Row[]; views: Row[]; countries: Row[]; devices: Row[]; browsers: Row[]; sources: Row[]; operatingSystems: Row[]; funnel: Row[]; daily: Row[]; operations: Row[]; errors: Row[] };
const labels: Record<string, string> = { session_started: "Sessões iniciadas", generation_started: "Gerações solicitadas",
  generation_applied: "Escalas aplicadas", generation_failed: "Falhas na geração", generation_cancelled: "Gerações canceladas",
  native_export_download: "Downloads .escalaeasy iniciados", pdf_download: "Downloads PDF iniciados", pdf_failed: "Falhas no PDF",
  view_opened: "Telas abertas", session_ended: "Saídas observadas", session_heartbeat: "Sinais de atividade",
  generation_discarded: "Resultados não aplicados", native_export_started: "Exportações .escalaeasy solicitadas",
  native_export_failed: "Falhas ao exportar .escalaeasy", native_import_started: "Importações solicitadas",
  native_import_read: "Arquivos lidos", native_import_failed: "Falhas na importação", pdf_started: "PDFs solicitados",
  pdf_cancelled: "PDFs cancelados", client_error: "Erros de JavaScript", client_rejection: "Promessas rejeitadas",
  react_error: "Erros de interface", api_error: "Erros da API", calculation_completed: "Cálculos concluídos",
  calculation_failed: "Falhas de cálculo", export_completed: "Exportações concluídas", export_failed: "Falhas de exportação",
  direct: "Acesso direto", search: "Busca", social: "Redes sociais", referral: "Indicação de outro site", internal: "Navegação interna",
  desktop: "Computador", mobile: "Celular", other: "Outro",
  timeline: "Dia", week: "Semana", month: "Mês", coverage: "Cobertura", heatmap: "Lacunas", solver: "Gerador", unknown: "Não disponível" };

function Breakdown({ title, rows }: { title: string; rows: Row[] }) {
  return <section className="rounded-xl border border-border bg-card p-4"><h2 className="mb-3 text-lg font-semibold">{title}</h2>
    {rows.length === 0 ? <p className="text-sm text-muted-foreground">Sem registros neste período.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-border"><th className="py-2">Indicador</th><th>Quantidade</th>{rows.some(r => r.averageMs !== undefined) && <th>Média</th>}{rows.some(r => r.last) && <th>Última ocorrência</th>}</tr></thead>
      <tbody>{rows.map(row => <tr className="border-b border-border" key={row.label}><td className="break-all py-2 pr-3">{labels[row.label] ?? row.label}</td><td>{row.count}</td>{row.averageMs !== undefined && <td>{(row.averageMs / 1000).toFixed(2)} s</td>}{row.last && <td className="whitespace-nowrap">{new Date(row.last).toLocaleString("pt-BR")}</td>}</tr>)}</tbody></table></div>}
  </section>;
}
export default function AnalyticsDashboard() {
  const [token, setToken] = useState("");
  const [days, setDays] = useState(7);
  const [summary, setSummary] = useState<Summary>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(event?: FormEvent) {
    event?.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`${api}/telemetry/summary?days=${days}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000), cache: "no-store", credentials: "omit" });
      if (!response.ok) throw Error(response.status === 401 ? "Credencial inválida ou analytics desativado no servidor." : "Não foi possível carregar os dados.");
      setSummary(await response.json());
    } catch (failure) { setSummary(undefined); setError(failure instanceof Error ? failure.message : "Falha de conexão."); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen bg-background p-4 text-foreground md:p-8"><div className="mx-auto max-w-7xl">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">EscalaEasy · Analytics</h1><p className="text-sm text-muted-foreground">Painel privado de uso e saúde do sistema</p></div><a className="underline" href="/">Abrir EscalaEasy</a></header>
    <form onSubmit={load} className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4">
      <label className="flex flex-col gap-1 text-sm">Credencial administrativa<input autoComplete="off" type="password" required value={token} onChange={e => setToken(e.target.value)} className="rounded border border-border bg-background px-3 py-2" /></label>
      <label className="flex flex-col gap-1 text-sm">Período<select value={days} onChange={e => setDays(Number(e.target.value))} className="rounded border border-border bg-background px-3 py-2"><option value={1}>Hoje (UTC)</option><option value={7}>7 dias (UTC)</option><option value={30}>30 dias (UTC)</option></select></label>
      <button disabled={busy} className="rounded bg-primary px-4 py-2 text-white">{busy ? "Carregando…" : "Consultar / atualizar"}</button>
      {summary && <button type="button" className="rounded border border-border px-4 py-2" onClick={() => { setToken(""); setSummary(undefined); }}>Sair</button>}
    </form>
    {error && <p role="alert" className="mb-4 text-red-600">{error}</p>}
    {summary && <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">{[["Sessões observadas", summary.sessions], ["Possível desistência antes de gerar", summary.generationDropoff], ["Registros perdidos desde reinício", summary.droppedSinceRestart]].map(([label, count]) => <section key={label} className="rounded-xl border border-border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-semibold">{count}</p></section>)}</div>
      <p className="mb-5 text-sm text-muted-foreground">Sessões contam aberturas da aplicação com estatísticas permitidas; recarregar inicia outra sessão. Desistência estima sessões inativas há 30 minutos que abriram o gerador sem solicitar cálculo. Downloads indicam início, sem confirmar gravação ou impressão. País depende da configuração GeoIP do servidor. Retenção: 30 dias, até aproximadamente 4 MiB por dia. Dados podem levar alguns segundos para aparecer.</p>
      <div className="grid gap-4 lg:grid-cols-2"><Breakdown title="Sessões por etapa de uso" rows={summary.funnel} /><Breakdown title="Uso dos recursos" rows={summary.events} /><Breakdown title="Cálculos e exportações no servidor" rows={summary.operations} /><Breakdown title="Erros agrupados" rows={summary.errors} /><Breakdown title="Visualizações" rows={summary.views} /><Breakdown title="Sessões por dia" rows={[...summary.daily].sort((a,b) => a.label.localeCompare(b.label))} /><Breakdown title="Países aproximados" rows={summary.countries} /><Breakdown title="Origem dos acessos" rows={summary.sources} /><Breakdown title="Dispositivos" rows={summary.devices} /><Breakdown title="Navegadores" rows={summary.browsers} /><Breakdown title="Sistemas operacionais" rows={summary.operatingSystems} /></div>
    </>}
  </div></main>;
}
