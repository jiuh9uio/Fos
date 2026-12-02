import { Component, type ReactNode } from 'react';
import { logError } from '../store/diag';

/** Fängt Fehler einer Seite ab: Statt eines leeren Fensters erscheint eine verständliche Meldung; der Rest der App bleibt bedienbar. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { logError(`Seite ${location.hash || location.pathname}`, error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card" role="alert" data-error-boundary>
        <h2>Dieser Bereich konnte nicht angezeigt werden</h2>
        <p>Es ist ein Programmfehler aufgetreten. Deine gespeicherten Daten sind davon nicht betroffen. Der Fehler steht im Fehlerprotokoll (Einstellungen).</p>
        <p className="small muted">{this.state.error.message}</p>
        <p className="row-actions">
          <button type="button" className="btn primary" onClick={() => location.reload()}>Neu laden</button>
          <a className="btn" href="#/">Zur Startseite</a>
        </p>
      </div>
    );
  }
}
