/**
 * Bluetooth-Diagnose für den P-touch: wertet nur aus, was Windows meldet (Anschlüsse, Druckerliste).
 * Es wird nichts geöffnet, nichts gesendet und kein Treiber installiert – das kann und darf FacilityOS nicht.
 */
export interface DiagPort { id: string; name: string }
export interface DiagPrinter { name: string; displayName?: string; driver?: string }
export type DiagLevel = 'ok' | 'warn' | 'info';
export interface DiagLine { level: DiagLevel; text: string }
export interface BtDiagnosis { lines: DiagLine[]; port: string; hasPort: boolean; hasWinPrinter: boolean }

const modelRe = (model: string) => new RegExp(model.replace('PT-', 'PT-?'), 'i');
const comOf = (name: string) => /\((COM\d+)\)/i.exec(name)?.[1] ?? '';

/** ports === null: Liste nicht abrufbar (Browser oder altes Windows-Programm) */
export function btDiagnose(model: string, ports: DiagPort[] | null, printers: DiagPrinter[] | null): BtDiagnosis {
  const lines: DiagLine[] = [], re = modelRe(model);
  const mine = (ports ?? []).filter((p) => re.test(p.name)), bt = (ports ?? []).filter((p) => !re.test(p.name) && /bluetooth/i.test(p.name));
  const win = (printers ?? []).filter((w) => re.test(`${w.name} ${w.displayName ?? ''} ${w.driver ?? ''}`));
  let port = '';
  if (ports === null) lines.push({ level: 'warn', text: 'Die Anschlüsse lassen sich nur im Windows-Programm (FacilityOS.exe) abfragen.' });
  else if (mine.length) {
    port = comOf(mine[0].name) || mine[0].name;
    lines.push({ level: 'ok', text: `Windows meldet einen Bluetooth-Anschluss für den Drucker: ${mine.map((p) => `„${p.name}“`).join(', ')}. Mehr braucht FacilityOS für Bluetooth nicht – „Verbindung prüfen“ zeigt, ob der Drucker antwortet.` });
  } else if (bt.length) {
    port = comOf(bt[0].name) || bt[0].name;
    lines.push({ level: 'info', text: `Windows meldet Bluetooth-Anschlüsse, aber keinen mit dem Namen ${model}: ${bt.map((p) => `„${p.name}“`).join(', ')}. Einer davon kann der Drucker sein – nacheinander wählen und „Verbindung prüfen“.` });
  } else lines.push({ level: 'warn', text: `Windows meldet keinen Bluetooth-Anschluss für ${model}. Dann hat das Koppeln den seriellen Anschluss nicht angelegt – unten „So reparierst du die Kopplung“.` });
  if (printers !== null) {
    if (win.length) lines.push({ level: 'ok', text: `Der Brother-Druckertreiber ist da (Windows-Drucker „${win[0].displayName || win[0].name}“). Nimm den Weg „Über den Brother-Treiber“ – der druckt über diesen Windows-Drucker, auch per Bluetooth ohne Kabel.` });
    else lines.push({ level: 'info', text: `In der Windows-Druckerliste steht kein ${model}. Der Brother-Druckertreiber ist also nicht (vollständig) installiert. Dann bleibt nur „Bluetooth direkt“.` });
  }
  return { lines, port, hasPort: mine.length > 0, hasWinPrinter: win.length > 0 };
}
