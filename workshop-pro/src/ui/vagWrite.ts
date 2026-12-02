/**
 * Ablauf „Codierung schreiben“ für ein Steuergerät des VW-Konzerns – mit Vorab-Tests.
 * Arbeitet nur über die Funktion `send` (Befehl → Antwort des Adapters) und ist damit ohne Fahrzeug prüfbar.
 */
import { asHex, flowControl, isoTpFrames, parseAck, parseRead, targetCommands, writePayload, type UdsAck, writeBlocked } from '../calc/vagCoding';

export type Send = (cmd: string, timeoutMs?: number) => Promise<string>;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const rxOf = (tx: number) => (tx === 0x7e0 || tx === 0x7e1 ? tx + 8 : tx + 0x6a);

export async function target(send: Send, tx: number): Promise<void> {
  for (const c of targetCommands(tx, rxOf(tx))) await send(c, 1500);
  await send('ATCAF1', 1500); await send('ATR1', 1500); await send('ATAT1', 1500); await send('ATSTFF', 1500);
}
export async function readCoding(send: Send): Promise<number[] | null> {
  const r = parseRead(await send('220600', 6000), '0600');
  return r.kind === 'ok' && r.data.length ? r.data : null;
}

/** Eine UDS-Nachricht senden – kurz als Einzelrahmen, lang von Hand zerlegt. Liefert die Quittung des Steuergeräts. */
export async function sendUds(send: Send, payload: number[]): Promise<UdsAck> {
  const service = payload[0];
  if (payload.length <= 7) return parseAck(await send(asHex(payload), 6000), service);
  const frames = isoTpFrames(payload);
  await send('ATCAF0', 1500);
  try {
    const fc = flowControl(await send(frames[0], 3000));
    if (fc?.kind === 'warten') throw new Error('Das Steuergerät ist gerade beschäftigt – später erneut versuchen.');
    if (!fc) throw new Error('Das Steuergerät hat die mehrteilige Nachricht nicht angenommen (keine Flusskontrolle).');
    if (fc.kind !== 'weiter') throw new Error('Das Steuergerät hat die Übertragung abgebrochen.');
    let { block, gapMs } = fc, inBlock = 0, last = '';
    for (let k = 1; k < frames.length; k++) {
      const isLast = k === frames.length - 1, blockEnd = block > 0 && ++inBlock === block && !isLast;
      await wait(Math.max(gapMs, 5));
      // nur beim letzten Rahmen (oder am Blockende) auf eine Antwort warten
      await send(isLast || blockEnd ? 'ATR1' : 'ATR0', 1500);
      last = await send(frames[k], isLast ? 6000 : 2000);
      if (blockEnd) { const next = flowControl(last); if (!next || next.kind !== 'weiter') throw new Error('Das Steuergerät hat die Übertragung mittendrin angehalten.'); block = next.block; gapMs = next.gapMs; inBlock = 0; }
    }
    return parseAck(last, service);
  } finally { await send('ATR1', 1500).catch(() => ''); await send('ATCAF1', 1500).catch(() => ''); }
}

export interface Precheck { key: 'lesen' | 'spannung' | 'motor' | 'sitzung' | 'probe'; title: string; ok: boolean; text: string }
/**
 * Vorab-Tests, bevor Schreiben freigegeben wird. Der letzte schreibt die UNVERÄNDERTE Codierung zurück:
 * Nimmt das Steuergerät das an und liefert danach denselben Wert, funktioniert der Schreibweg – ohne dass sich etwas ändert.
 */
export async function runPrechecks(send: Send, tx: number, backup: number[], volt: number | null, rpm: number | null): Promise<Precheck[]> {
  const lock = writeBlocked({ tx });
  if (lock) return [{ key: 'lesen', title: 'Steuergerät', ok: false, text: lock }];
  const out: Precheck[] = [];
  const stop = (p: Precheck) => { out.push(p); return out; };
  await target(send, tx);
  const a = await readCoding(send), b = await readCoding(send);
  const stable = !!a && !!b && asHex(a) === asHex(b) && asHex(a) === asHex(backup);
  if (!stable) return stop({ key: 'lesen', title: 'Codierung stabil lesbar', ok: false, text: a && b && asHex(a) === asHex(b) ? 'Die Codierung im Fahrzeug stimmt nicht mehr mit der Sicherung überein – bitte neu sichern.' : 'Zwei Lesungen hintereinander liefern nicht dasselbe – Verbindung unzuverlässig.' });
  out.push({ key: 'lesen', title: 'Codierung stabil lesbar', ok: true, text: `Zweimal gelesen, beide Male gleich und identisch mit der Sicherung (${backup.length} Byte).` });
  if (volt === null || volt < 12.0) return stop({ key: 'spannung', title: 'Bordspannung ausreichend', ok: false, text: volt === null ? 'Bordspannung nicht messbar.' : `Nur ${String(volt).replace('.', ',')} V – Batterie laden oder Ladegerät anschließen (mindestens 12,0 V).` });
  out.push({ key: 'spannung', title: 'Bordspannung ausreichend', ok: true, text: `${String(volt).replace('.', ',')} V.` });
  if (rpm !== null && rpm > 0) return stop({ key: 'motor', title: 'Motor aus', ok: false, text: 'Der Motor läuft – abstellen, Zündung an lassen.' });
  out.push({ key: 'motor', title: 'Motor aus', ok: true, text: rpm === null ? 'Drehzahl nicht gemeldet – bitte selbst sicherstellen, dass der Motor aus ist.' : 'Drehzahl 0.' });
  const s = parseAck(await send('1003', 4000), 0x10);
  if (s.kind !== 'ok') return stop({ key: 'sitzung', title: 'Erweiterte Diagnosesitzung', ok: false, text: s.kind === 'nein' ? `Vom Steuergerät abgelehnt: ${s.text}.` : 'Keine Antwort.' });
  out.push({ key: 'sitzung', title: 'Erweiterte Diagnosesitzung', ok: true, text: 'Vom Steuergerät geöffnet.' });
  let ack: UdsAck;
  try { ack = await sendUds(send, writePayload(backup)); } catch (e) { await send('1001', 3000).catch(() => ''); return stop({ key: 'probe', title: 'Probe: unveränderte Codierung zurückschreiben', ok: false, text: e instanceof Error ? e.message : String(e) }); }
  await send('1001', 3000).catch(() => '');
  await target(send, tx);
  const after = await readCoding(send);
  const same = !!after && asHex(after) === asHex(backup);
  out.push({ key: 'probe', title: 'Probe: unveränderte Codierung zurückschreiben', ok: ack.kind === 'ok' && same,
    text: !same ? 'ACHTUNG: Nach der Probe liest sich die Codierung anders als vorher. Nicht weitermachen – Sicherung bereithalten und eine Werkstatt aufsuchen.' : ack.kind === 'ok' ? 'Vom Steuergerät angenommen, Rücklesen identisch. Der Schreibweg funktioniert bei diesem Steuergerät.' : ack.kind === 'nein' ? `Vom Steuergerät abgelehnt: ${ack.text}. Dieses Steuergerät lässt sich so nicht codieren (meist fehlt die Freischaltung oder der Werkstattcode). Es wurde nichts verändert.` : 'Keine Quittung vom Steuergerät. Es wurde nichts verändert.' });
  return out;
}

export interface WriteResult { status: 'bestaetigt' | 'abgelehnt' | 'unveraendert' | 'unklar'; text: string; now: number[] | null }
/** Neue Codierung schreiben und durch Rücklesen bestätigen. Bricht ab, wenn das Fahrzeug nicht mehr zur Sicherung passt. */
export async function writeCoding(send: Send, tx: number, backup: number[], next: number[]): Promise<WriteResult> {
  const lock = writeBlocked({ tx });
  if (lock) return { status: 'abgelehnt', text: `${lock} Es wurde nichts gesendet.`, now: null };
  if (next.length !== backup.length) throw new Error('Die neue Codierung muss genauso lang sein wie die bisherige.');
  await target(send, tx);
  const cur = await readCoding(send);
  if (!cur || (asHex(cur) !== asHex(backup) && asHex(cur) !== asHex(next))) throw new Error('Die Codierung im Fahrzeug passt nicht (mehr) zur Sicherung – abgebrochen, nichts geschrieben.');
  const s = parseAck(await send('1003', 4000), 0x10);
  if (s.kind !== 'ok') return { status: 'abgelehnt', text: 'Das Steuergerät öffnet die erweiterte Sitzung nicht. Nichts geschrieben.', now: cur };
  let ack: UdsAck = { kind: 'stumm' }, err = '';
  try { ack = await sendUds(send, writePayload(next)); } catch (e) { err = e instanceof Error ? e.message : String(e); }
  await send('1001', 3000).catch(() => '');
  await target(send, tx);
  const now = await readCoding(send);
  const hx = now ? asHex(now) : '';
  if (hx === asHex(next)) return { status: 'bestaetigt', text: 'Geschrieben und durch Rücklesen bestätigt.', now };
  if (hx === asHex(backup)) return { status: ack.kind === 'nein' ? 'abgelehnt' : 'unveraendert', text: ack.kind === 'nein' ? `Vom Steuergerät abgelehnt: ${ack.text}. Die alte Codierung ist unverändert.` : `${err || 'Keine Quittung vom Steuergerät.'} Die alte Codierung ist unverändert.`, now };
  return { status: 'unklar', text: 'ACHTUNG: Die Codierung im Fahrzeug entspricht weder dem alten noch dem neuen Wert. Sofort „Sicherung zurückschreiben“ versuchen; gelingt das nicht, Zündung aus, Sicherungsdatei bereithalten und eine Werkstatt aufsuchen.', now };
}
