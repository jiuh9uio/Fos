import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, RotateCcw, Send as SendIcon } from 'lucide-react';
import { ASSISTANT_MODEL, runTurn, type AssistantMessage, type Send, type StopKind } from '../assistant/loop';
import type { ToolOutcome } from '../assistant/tools';
import { useAssetDb } from '../store/assets';
import { Card, Notice, PageHeader } from '../ui/components';

/** Der Schlüssel liegt bewusst außerhalb des „wp.“-Bereichs: Er ist nicht Teil der Datensicherung. */
import { KEY_STORAGE } from '../assistant/deviceResearch';
const readKey = () => { try { return localStorage.getItem(KEY_STORAGE) ?? ''; } catch { return ''; } };

interface Bubble { role: 'user' | 'assistant' | 'info'; text: string; calls?: ToolOutcome[] }
const STOP_NOTE: Record<Exclude<StopKind, 'fertig'>, string> = {
  abgelehnt: 'Die Anfrage wurde vom Modell aus Richtliniengründen nicht beantwortet.',
  abgeschnitten: 'Die Antwort wurde wegen der Längenbegrenzung abgeschnitten.',
  zu_viele_schritte: 'Der Assistent hat zu viele Zwischenschritte gebraucht und wurde angehalten. Bitte die Frage enger fassen.',
};

/** Antworttext mit App-Links der Form [Titel](#/pfad) und Absätzen darstellen – kein HTML aus der Antwort. */
function Rich({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]\n]+\]\(#\/[^)\s]*\))/g);
  return (
    <div className="pre">
      {parts.map((p, i) => {
        const m = /^\[([^\]]+)\]\(#(\/[^)]*)\)$/.exec(p);
        return m ? <Link key={i} to={m[2]}>{m[1]}</Link> : <span key={i}>{p.replace(/\*\*/g, '')}</span>;
      })}
    </div>
  );
}

async function describeError(e: unknown): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  if (e instanceof Anthropic.AuthenticationError) return 'Der API-Schlüssel wurde abgelehnt. Bitte den Schlüssel prüfen.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Der Schlüssel hat keine Berechtigung für dieses Modell.';
  if (e instanceof Anthropic.RateLimitError) return 'Zu viele Anfragen oder Kontingent erschöpft. Bitte kurz warten und erneut versuchen.';
  if (e instanceof Anthropic.APIConnectionError) return 'Keine Verbindung zur Schnittstelle – der Assistent braucht Internet.';
  if (e instanceof Anthropic.APIError) return `Die Schnittstelle meldet einen Fehler (${e.status ?? '–'}): ${e.message}`;
  return e instanceof Error ? e.message : 'Unbekannter Fehler.';
}

export default function AssistantPage() {
  const [key, setKey] = useState(readKey);
  const [draftKey, setDraftKey] = useState('');
  const [share, setShare] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [live, setLive] = useState<string[]>([]);
  const history = useRef<AssistantMessage[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const assets = useAssetDb().assets;
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [bubbles, live]);

  const ask = async (question: string) => {
    if (!question.trim() || busy || !key) return;
    setBusy(true);
    setInput('');
    setLive([]);
    setBubbles((b) => [...b, { role: 'user', text: question }]);
    try {
      // Das SDK wird erst hier geladen – ohne Assistent bleibt die App davon unberührt.
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
      const send: Send = (params) => client.beta.messages.create(params);
      const r = await runTurn(send, history.current, question, { assets, shareInventory: share }, (c) => setLive((l) => [...l, c.summary]));
      history.current = r.messages;
      setBubbles((b) => [...b, { role: 'assistant', text: r.text || '(keine Textantwort)', calls: r.calls }, ...(r.stop !== 'fertig' ? [{ role: 'info' as const, text: STOP_NOTE[r.stop] }] : [])]);
    } catch (e) {
      const text = await describeError(e);
      setBubbles((b) => [...b, { role: 'info', text }]);
    } finally {
      setBusy(false);
      setLive([]);
    }
  };

  return (
    <>
      <PageHeader moduleId="assistent" title="KI-Assistent" subtitle="Fragen in normaler Sprache – der Assistent findet den passenden Rechner, führt ihn aus und erklärt das Ergebnis" />
      {!key ? (
        <Card title="Einrichten">
          <p>Der Assistent nutzt das Sprachmodell Claude von Anthropic. Dafür brauchst du einen eigenen API-Schlüssel aus der Anthropic Console; die Nutzung wird dort nach Verbrauch abgerechnet.</p>
          <form className="savebar" onSubmit={(e) => { e.preventDefault(); const k = draftKey.trim(); if (!k) return; try { localStorage.setItem(KEY_STORAGE, k); } catch { /* nur für diese Sitzung */ } setKey(k); setDraftKey(''); }}>
            <input type="password" value={draftKey} autoComplete="off" placeholder="API-Schlüssel (sk-ant-…)" aria-label="API-Schlüssel" onChange={(e) => setDraftKey(e.target.value)} />
            <button className="btn primary" type="submit"><KeyRound size={16} /> Speichern</button>
          </form>
          <Notice kind="warn">Der Schlüssel wird nur auf diesem Gerät gespeichert und ist nicht Teil der Datensicherung. Wer Zugriff auf dieses Gerät und den Browser hat, kann ihn auslesen – auf gemeinsam genutzten Geräten nicht hinterlegen und in der Anthropic Console ein Ausgabenlimit setzen.</Notice>
        </Card>
      ) : (
        <>
          <Card>
            <div className="chat" aria-live="polite">
              {bubbles.length === 0 && (
                <div>
                  <p className="muted">Beispiele:</p>
                  <div className="variants">
                    {['Wie groß ist der Spannungsfall bei 35 m Leitung, 16 A und 2,5 mm²?', 'Ab welcher Oberflächentemperatur gibt es Tauwasser bei 21 °C und 60 % Luftfeuchte?', 'Was wiegt ein Rechteckrohr 60 × 40 × 3 aus Stahl mit 6 m Länge?', 'Welcher Dübel für eine Lochziegelwand?'].map((q) => <button key={q} className="btn small" disabled={busy} onClick={() => ask(q)}>{q}</button>)}
                  </div>
                </div>
              )}
              {bubbles.map((b, i) => (
                <div key={i} className={`bubble ${b.role}`}>
                  {b.role === 'info' ? <Notice kind="warn">{b.text}</Notice> : <Rich text={b.text} />}
                  {b.calls && b.calls.length > 0 && (
                    <details className="steps"><summary>{b.calls.length} Schritt(e) in der App ausgeführt</summary><ul>{b.calls.map((c, j) => <li key={j}>{c.link ? <Link to={c.link}>{c.summary}</Link> : c.summary}{c.isError ? ' (abgelehnt)' : ''}</li>)}</ul></details>
                  )}
                </div>
              ))}
              {busy && <div className="bubble assistant muted">{live.length ? live[live.length - 1] : 'Denkt nach'} …</div>}
              <div ref={end} />
            </div>
            <form className="savebar" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
              <input type="text" value={input} placeholder="Frage stellen …" aria-label="Frage an den Assistenten" disabled={busy} onChange={(e) => setInput(e.target.value)} />
              <button className="btn primary" type="submit" disabled={busy || !input.trim()}><SendIcon size={16} /> Senden</button>
              <button className="btn ghost" type="button" title="Neues Gespräch" aria-label="Neues Gespräch" disabled={busy} onClick={() => { history.current = []; setBubbles([]); }}><RotateCcw size={16} /></button>
            </form>
            <label className="check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Inventar- und Wartungsdaten für Fragen freigeben (z. B. „Fasse meine fälligen Wartungen zusammen“)</label>
          </Card>
          <Card title="So arbeitet der Assistent">
            <ul>
              <li><strong>Zahlen kommen aus den Rechnern der App</strong>, nicht aus dem Sprachmodell: Der Assistent ruft dieselbe geprüfte Rechenlogik auf wie die Oberfläche. Unter jeder Antwort steht, welche Rechner gelaufen sind.</li>
              <li><strong>Erklärungen und Auswahl stammen vom Sprachmodell</strong> und können falsch sein. Normwerte, Produktdaten und Freigaben gibt er nicht – dafür gelten Datenblatt, Zulassung und Norm.</li>
              <li><strong>Datenschutz:</strong> Deine Fragen und die Ergebnisse der aufgerufenen Rechner werden zur Verarbeitung an Anthropic übertragen. Inventardaten nur, wenn du sie oben freigibst. Projekte, Lager und Kalkulationen sieht der Assistent nicht.</li>
              <li><strong>Internet nötig.</strong> Alle anderen Funktionen der App bleiben offline nutzbar. Modell: {ASSISTANT_MODEL}.</li>
            </ul>
            <button className="btn small danger" onClick={() => { if (!confirm('Den gespeicherten API-Schlüssel von diesem Gerät entfernen?')) return; try { localStorage.removeItem(KEY_STORAGE); } catch { /* ignorieren */ } setKey(''); history.current = []; setBubbles([]); }}>API-Schlüssel entfernen</button>
          </Card>
        </>
      )}
    </>
  );
}
