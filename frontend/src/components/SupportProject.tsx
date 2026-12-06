import { useEffect, useRef, useState } from "react";
import { Check, Copy, Heart, X } from "lucide-react";
import { Button, IconButton } from "./ui";

const pixKey = "69898235000149";

export function SupportProject() {
  const [open, setOpen] = useState(false);

  return <>
    <button
      type="button"
      aria-haspopup="dialog"
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      onClick={() => setOpen(true)}
    >
      <Heart className="size-3.5" aria-hidden="true" />Apoiar o projeto
    </button>
    {open && <SupportDialog onClose={() => setOpen(false)} />}
  </>;
}

function SupportDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copying" | "copied" | "error">("idle");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function copyKey() {
    setCopyStatus("copying");
    try {
      await navigator.clipboard.writeText(pixKey);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  }

  return <dialog
    ref={dialogRef}
    aria-labelledby="support-project-title"
    aria-describedby="support-project-description"
    onClose={onClose}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
        event.currentTarget.close();
      }
    }}
    className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-sm overflow-auto rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/60 sm:p-6"
  >
    <div className="flex items-start justify-between gap-3">
      <h2 id="support-project-title" className="pt-1 text-lg font-semibold">Apoie o EscalaEasy</h2>
      <IconButton type="button" autoFocus title="Fechar contribuição" onClick={() => dialogRef.current?.close()}>
        <X className="size-4" aria-hidden="true" />
      </IconButton>
    </div>
    <p id="support-project-description" className="mt-2 text-sm leading-relaxed text-muted-foreground">
      O EscalaEasy é totalmente gratuito. Se quiser, contribua com qualquer valor para apoiar o projeto.
    </p>
    <img
      src={`${import.meta.env.BASE_URL}pix-escalaeasy.png`}
      alt="QR Code Pix para contribuir com o EscalaEasy"
      width={912}
      height={912}
      className="mx-auto mt-4 w-56 max-w-full rounded-lg bg-white"
    />
    <p className="mt-2 text-center text-xs text-muted-foreground">Leia o QR Code no aplicativo do seu banco.</p>
    <label className="mt-4 block text-xs font-medium">
      Chave Pix · CNPJ
      <input
        readOnly
        value={pixKey}
        onFocus={event => event.currentTarget.select()}
        className="mt-1.5 h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm text-foreground"
      />
    </label>
    <Button type="button" disabled={copyStatus === "copying"} className="mt-3 w-full" onClick={() => void copyKey()}>
      {copyStatus === "copied" ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copyStatus === "copied" ? "Chave copiada!" : copyStatus === "copying" ? "Copiando…" : "Copiar chave Pix"}
    </Button>
    <p role="status" aria-live="polite" className="mt-2 text-xs text-muted-foreground">
      {copyStatus === "error" ? "Não foi possível copiar. Selecione a chave acima e copie manualmente." : copyStatus === "copied" ? "Cole a chave na opção Pix do seu banco." : "Favorecido: 69.898.235 EDSON GIMENEZ."}
    </p>
    <p className="mt-3 text-center text-xs text-muted-foreground">Obrigado por ajudar o projeto a continuar!</p>
  </dialog>;
}
