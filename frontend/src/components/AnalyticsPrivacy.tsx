import { useState } from "react";
import { analyticsAvailable, analyticsPreference, setAnalyticsPreference } from "../lib/analytics";

export function AnalyticsPrivacy() {
  const [preference, setPreference] = useState(analyticsPreference);
  const [open, setOpen] = useState(false);
  if (!analyticsAvailable()) return null;
  function choose(allow: boolean) { setAnalyticsPreference(allow); setPreference(allow ? "yes" : "no"); setOpen(false); }
  if (preference !== null && !open) return <button className="fixed bottom-2 right-2 z-40 rounded border border-border bg-card px-2 py-1 text-xs" onClick={() => setOpen(true)}>Privacidade</button>;
  return <aside aria-label="Privacidade e estatísticas" className="fixed bottom-3 right-3 z-50 max-w-md rounded-xl border border-border bg-card p-4 text-foreground shadow-lg">
    <p className="font-semibold">Ajude a melhorar o EscalaEasy</p>
    <p className="my-2 text-sm">Podemos coletar telas visitadas, uso dos recursos e erros técnicos? Não enviamos nomes, arquivos ou conteúdo das escalas. Os registros ficam em nosso servidor por até 30 dias. Você pode mudar sua escolha em Privacidade. O servidor também registra resultados técnicos das operações, sem o conteúdo enviado.</p>
    <div className="flex gap-3"><button className="rounded bg-primary px-3 py-2 text-white" onClick={() => choose(true)}>Permitir estatísticas</button><button className="rounded border border-border px-3 py-2" onClick={() => choose(false)}>Não permitir</button></div>
  </aside>;
}
