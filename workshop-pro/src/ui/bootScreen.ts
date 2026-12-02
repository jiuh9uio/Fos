/**
 * Startbildschirm (steht in index.html): zeigt die tatsächlichen Startschritte und blendet aus, sobald die Oberfläche
 * gezeichnet ist. Ohne den Startbildschirm (Tests, eingebettete Ansichten) tun die Funktionen nichts.
 */
const $ = (id: string) => (typeof document === 'undefined' ? null : document.getElementById(id));

/** Schritt anzeigen; `percent` ist der Anteil der erledigten Startschritte (keine Zeitschätzung). */
export function bootStep(text: string, percent: number): void {
  const s = $('boot-step'), b = $('boot-bar');
  if (s) s.textContent = text;
  if (b) b.style.width = `${Math.max(0, Math.min(100, percent))}%`;
}
export function bootVersion(v: string): void { const e = $('boot-ver'); if (e) e.textContent = `Version ${v}`; }

/** Ausblenden, sobald die Oberfläche zweimal gezeichnet wurde. Mindestens ~0,7 s ab Programmstart sichtbar, damit er nicht nur aufblitzt. */
export function bootDone(minMs = 700): void {
  const box = $('boot');
  if (!box) return;
  bootStep('Fertig', 100);
  const wait = Math.max(0, minMs - (typeof performance !== 'undefined' ? performance.now() : minMs));
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    box.classList.add('done');
    setTimeout(() => box.remove(), 450);
  }, wait)));
}

/** Start fehlgeschlagen: Meldung auf dem Startbildschirm statt einer leeren Seite. */
export function bootFailed(message: string): void {
  bootStep('Der Start ist fehlgeschlagen.', 100);
  const e = $('boot-err');
  if (e) { e.textContent = `Fehler beim Start: ${message}. Programm schließen und neu öffnen – deine Daten bleiben erhalten. Hilft das nicht: diese Meldung an den Entwickler schicken.`; e.style.display = 'block'; }
}
