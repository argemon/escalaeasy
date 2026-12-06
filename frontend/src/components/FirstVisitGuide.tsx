import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { dismissFirstVisitGuide, shouldShowFirstVisitGuide } from "../lib/firstVisitGuide";
import { Button, IconButton } from "./ui";

const steps = [
  { title: "Comece pela empresa", description: "Em Configure sua escala, clique em Configurar empresa e informe os dias e horários de funcionamento. Depois, siga as etapas Funções → Cobertura → Equipe." },
  { title: "Gere e revise sua escala", description: "No topo, abra Período, escolha as datas e clique em Aplicar período. Com os cadastros prontos, use Gerar Escala e confira os turnos e os avisos." },
  { title: "Salve para continuar depois", description: "Em Dados e opções → Exportar, baixe seu arquivo .escalaeasy. Para continuar de onde parou, abra esse arquivo em Importar. O planejamento também fica salvo neste navegador." },
  { title: "Imprima ou comece de novo", description: "No topo, use Baixar PDF para obter a escala para impressão. Para recomeçar, abra Dados e opções → Limpar tudo. Exporte uma cópia antes se quiser guardar o trabalho." },
];

export function FirstVisitGuide({ onStart }: { onStart: () => void }) {
  const [open, setOpen] = useState(shouldShowFirstVisitGuide);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  function dismiss() {
    dismissFirstVisitGuide();
    setOpen(false);
  }

  if (!open) return null;
  return createPortal(
    <dialog ref={dialogRef} aria-labelledby="first-visit-title" aria-describedby="first-visit-description" onClose={dismiss}
      className="m-auto max-h-[85dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-auto rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/60 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Boas-vindas ao EscalaEasy</p>
          <h2 id="first-visit-title" className="mt-1 text-xl font-semibold">Sua primeira escala começa aqui</h2>
          <p id="first-visit-description" className="mt-2 text-sm text-muted-foreground">Um caminho rápido para se orientar antes de começar.</p>
        </div>
        <IconButton title="Fechar boas-vindas" onClick={dismiss}><X className="size-4" aria-hidden="true" /></IconButton>
      </div>
      <ol className="my-5 space-y-4">
        {steps.map((step, index) => <li key={step.title} className="flex gap-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">{index + 1}</span>
          <div><h3 className="text-sm font-semibold">{step.title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.description}</p></div>
        </li>)}
      </ol>
      <p className="border-t border-border pt-3 text-sm text-muted-foreground">Precisa consultar depois? O guia completo fica em <strong>Como usar</strong>, no topo.</p>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button className="bg-card text-foreground dark:bg-card dark:text-foreground" onClick={dismiss}>Explorar por conta própria</Button>
        <Button autoFocus onClick={() => { dismiss(); onStart(); }}>Começar pela empresa</Button>
      </div>
    </dialog>, document.body
  );
}
