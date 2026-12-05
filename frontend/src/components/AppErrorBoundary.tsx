import { Component, type ReactNode } from "react";
import { errorDetail, flushAnalytics, track } from "../lib/analytics";

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { track("react_error", errorDetail(error)); flushAnalytics(); }
  render() {
    return this.state.failed ? <main className="p-8"><h1>Não foi possível exibir o EscalaEasy.</h1><p>Recarregue a página para tentar recuperar o planejamento salvo neste navegador.</p><button className="mt-4 rounded border p-2" onClick={() => window.location.reload()}>Recarregar</button></main> : this.props.children;
  }
}
