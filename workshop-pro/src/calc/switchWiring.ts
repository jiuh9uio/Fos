/**
 * Lichtschaltungen: Verdrahtung als Daten (Geräte, Klemmen, Drähte) plus eine Durchgangsrechnung.
 * Die Rechnung verfolgt nur, welche Klemmen leitend verbunden sind – sie ist eine Funktions-Veranschaulichung
 * der gezeichneten Schaltung und KEINE Sicherheitsprüfung einer echten Anlage.
 * Klemmenbezeichnungen und Aderfarben der Schaltdrähte sind je Hersteller und Anlage verschieden – es gilt der Aufdruck und die Messung.
 */
export type WireRole = 'L' | 'geschaltet' | 'korrespondierend' | 'taster' | 'N' | 'PE';
export type DeviceKind = 'aus' | 'serie' | 'wechsel' | 'kreuz' | 'taster' | 'relais' | 'lampe' | 'melder' | 'steckdose' | 'kontroll' | 'dimmer';
export interface SwDevice { id: string; kind: DeviceKind; label: string; x: number; y: number; /** Wechselschalter gespiegelt zeichnen (Abgänge links) */ flip?: boolean }
export interface SwWire { from: string; to: string; role: WireRole; pts: [number, number][]; /** Verbindungspunkt (Abzweig) am Anfang zeichnen */ dot?: boolean }
export interface SwCircuit {
  id: string; title: string; ask: string; what: string;
  devices: SwDevice[]; wires: SwWire[];
  /** Ausgangsstellung fürs Bild (Lampe aus) */ start?: SwState;
  /** welche Leiter wohin müssen – in Worten */ needs: string[];
  /** typische Fehler */ traps: string[];
}

export const ROLE: Record<WireRole, { label: string; color: string; note: string }> = {
  L: { label: 'Außenleiter L (Dauerstrom)', color: '#7a4a21', note: 'meist braun, in alten Anlagen auch schwarz' },
  geschaltet: { label: 'geschalteter Draht zur Lampe', color: '#222222', note: 'Farbe nicht festgelegt – oft schwarz oder grau' },
  korrespondierend: { label: 'Korrespondierende (zwischen den Schaltern)', color: '#8a8f98', note: 'Farbe nicht festgelegt – oft schwarz und grau' },
  taster: { label: 'Tasterdraht zur Spule', color: '#c2571a', note: 'Farbe nicht festgelegt' },
  N: { label: 'Neutralleiter N', color: '#1f6fd0', note: 'blau' },
  PE: { label: 'Schutzleiter PE', color: '#3f9b3a', note: 'grün-gelb – darf für nichts anderes benutzt werden' },
};
export const RAIL = { L: 40, N: 70, PE: 380, x1: 30, x2: 700 };
export const BOX = { w: 70, h: 60 };
export const VIEW = { w: 730, h: 410 };

const lamp = (id: string, label: string, x: number, y: number, nx: number): { dev: SwDevice; wires: SwWire[] } => ({
  dev: { id, kind: 'lampe', label, x, y },
  wires: [
    { from: `${id}.N`, to: 'N', role: 'N', pts: [[x + 18, y], [nx, y], [nx, RAIL.N]] },
    { from: `${id}.PE`, to: 'PE', role: 'PE', pts: [[x, y + 18], [x, RAIL.PE]] },
  ],
});
const feed = (to: string, x: number, y: number): SwWire => ({ from: 'L', to, role: 'L', pts: [[x - 25, RAIL.L], [x - 25, y + 30], [x, y + 30]] });

function build(): SwCircuit[] {
  const a = lamp('E1', 'Lampe', 500, 220, 545);
  const s1 = lamp('E1', 'Lampe 1', 460, 180, 500), s2 = lamp('E2', 'Lampe 2', 540, 260, 580);
  const w = lamp('E1', 'Lampe', 560, 220, 605);
  const k = lamp('E1', 'Lampe', 640, 220, 680);
  const t = lamp('E1', 'Lampe', 580, 205, 620);
  const bm = lamp('E1', 'Lampe', 500, 220, 545);
  const sd = lamp('E1', 'Lampe', 500, 180, 545);
  const ko = lamp('E1', 'Lampe', 500, 220, 545), dm = lamp('E1', 'Lampe', 500, 220, 545);
  return [
    {
      id: 'aus', title: 'Ausschaltung', ask: 'Eine Lampe von einer Stelle schalten', what: 'Ein Schalter unterbricht den Außenleiter zur Lampe. Das ist die einfachste Schaltung.',
      devices: [{ id: 'S1', kind: 'aus', label: 'Schalter', x: 200, y: 190 }, a.dev],
      wires: [feed('S1.L', 200, 190), { from: 'S1.1', to: 'E1.L', role: 'geschaltet', pts: [[270, 220], [482, 220]] }, ...a.wires],
      needs: ['Zum Schalter: Außenleiter L hin, geschalteter Draht zurück.', 'Zur Lampe: geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Der Schalter muss den Außenleiter L unterbrechen, nie den Neutralleiter – sonst steht die Lampenfassung auch bei „aus“ unter Spannung.'],
    },
    {
      id: 'serie', title: 'Serienschaltung', ask: 'Zwei Lampen getrennt von einer Stelle schalten', what: 'Ein Serienschalter hat zwei Wippen in einem Gerät. Jede Wippe schaltet ihre eigene Lampe.',
      devices: [{ id: 'S1', kind: 'serie', label: 'Serienschalter', x: 200, y: 190 }, s1.dev, s2.dev],
      wires: [feed('S1.L', 200, 190),
        { from: 'S1.1', to: 'E1.L', role: 'geschaltet', pts: [[270, 205], [300, 205], [300, 180], [442, 180]] },
        { from: 'S1.2', to: 'E2.L', role: 'geschaltet', pts: [[270, 235], [300, 235], [300, 260], [522, 260]] }, ...s1.wires, ...s2.wires],
      needs: ['Zum Schalter: Außenleiter L hin, zwei geschaltete Drähte zurück.', 'Zu jeder Lampe: ihr geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Die beiden geschalteten Drähte nicht vertauschen – sonst schaltet die falsche Wippe.', 'Ein Serienschalter ist kein Wechselschalter, auch wenn beide drei Klemmen haben.'],
    },
    {
      id: 'wechsel', start: { S2: 1 }, title: 'Wechselschaltung', ask: 'Eine Lampe von zwei Stellen schalten', what: 'Zwei Wechselschalter sind über zwei Drähte verbunden (die Korrespondierenden). Jeder Schalter kann die Lampe ein- und ausschalten, egal wie der andere steht.',
      devices: [{ id: 'S1', kind: 'wechsel', label: 'Wechselschalter 1', x: 160, y: 190 }, { id: 'S2', kind: 'wechsel', label: 'Wechselschalter 2', x: 360, y: 190, flip: true }, w.dev],
      wires: [feed('S1.L', 160, 190),
        { from: 'S1.1', to: 'S2.1', role: 'korrespondierend', pts: [[230, 205], [360, 205]] },
        { from: 'S1.2', to: 'S2.2', role: 'korrespondierend', pts: [[230, 235], [360, 235]] },
        { from: 'S2.L', to: 'E1.L', role: 'geschaltet', pts: [[430, 220], [542, 220]] }, ...w.wires],
      needs: ['Zum ersten Schalter: Außenleiter L an die Eingangsklemme.', 'Zwischen den Schaltern: zwei Korrespondierende.', 'Vom zweiten Schalter: geschalteter Draht von der Eingangsklemme zur Lampe.', 'Zur Lampe außerdem Neutralleiter N und Schutzleiter PE.'],
      traps: ['L und der geschaltete Draht gehören an die Eingangsklemme (oft „L“ oder „P“), die Korrespondierenden an die beiden Pfeil-Klemmen. Liegt ein Korrespondierender auf der Eingangsklemme, geht das Licht nur in bestimmten Stellungen.', 'Reicht die Aderzahl nicht, darf der grün-gelbe Leiter trotzdem nie als Schaltdraht benutzt werden.'],
    },
    {
      id: 'kreuz', start: { S3: 1 }, title: 'Kreuzschaltung', ask: 'Eine Lampe von drei oder mehr Stellen schalten', what: 'Zwischen zwei Wechselschaltern sitzt ein Kreuzschalter. Er vertauscht die beiden Korrespondierenden. Für jede weitere Schaltstelle kommt ein weiterer Kreuzschalter dazwischen.',
      devices: [{ id: 'S1', kind: 'wechsel', label: 'Wechselschalter', x: 110, y: 190 }, { id: 'S2', kind: 'kreuz', label: 'Kreuzschalter', x: 290, y: 190 }, { id: 'S3', kind: 'wechsel', label: 'Wechselschalter', x: 470, y: 190, flip: true }, k.dev],
      wires: [feed('S1.L', 110, 190),
        { from: 'S1.1', to: 'S2.1', role: 'korrespondierend', pts: [[180, 205], [290, 205]] },
        { from: 'S1.2', to: 'S2.2', role: 'korrespondierend', pts: [[180, 235], [290, 235]] },
        { from: 'S2.3', to: 'S3.1', role: 'korrespondierend', pts: [[360, 205], [470, 205]] },
        { from: 'S2.4', to: 'S3.2', role: 'korrespondierend', pts: [[360, 235], [470, 235]] },
        { from: 'S3.L', to: 'E1.L', role: 'geschaltet', pts: [[540, 220], [622, 220]] }, ...k.wires],
      needs: ['Außen sitzen zwei Wechselschalter, dazwischen der Kreuzschalter.', 'Vom ersten Wechselschalter zwei Korrespondierende zum Kreuzschalter, vom Kreuzschalter zwei weiter zum zweiten Wechselschalter.', 'Zur Lampe: geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Am Kreuzschalter gehören die zwei ankommenden Drähte auf ein Klemmenpaar, die zwei abgehenden auf das andere. Welche Klemmen ein Paar bilden, zeigt der Aufdruck (Pfeile) – das ist je Hersteller verschieden.', 'Bei vielen Schaltstellen ist die Tasterschaltung meist einfacher.'],
    },
    {
      id: 'taster', title: 'Tasterschaltung mit Stromstoßschalter', ask: 'Eine Lampe von vielen Stellen schalten', what: 'Beliebig viele Taster sind parallel geschaltet. Jeder Druck gibt einen Stromstoß auf die Spule des Stromstoßschalters im Verteiler; der schaltet die Lampe um.',
      devices: [{ id: 'T1', kind: 'taster', label: 'Taster 1', x: 120, y: 190 }, { id: 'T2', kind: 'taster', label: 'Taster 2', x: 120, y: 285 }, { id: 'R1', kind: 'relais', label: 'Stromstoßschalter', x: 360, y: 190 }, t.dev],
      wires: [feed('T1.L', 120, 190),
        { from: 'T1.L', to: 'T2.L', role: 'L', dot: true, pts: [[95, 220], [95, 315], [120, 315]] },
        { from: 'T1.1', to: 'R1.A1', role: 'taster', pts: [[190, 220], [250, 220], [250, 235], [360, 235]] },
        { from: 'T2.1', to: 'R1.A1', role: 'taster', pts: [[190, 315], [250, 315], [250, 235]] },
        { from: 'L', to: 'R1.1', role: 'L', pts: [[378, RAIL.L], [378, 190]] },
        { from: 'R1.2', to: 'E1.L', role: 'geschaltet', pts: [[430, 205], [562, 205]] },
        { from: 'R1.A2', to: 'N', role: 'N', pts: [[430, 235], [450, 235], [450, 300], [650, 300], [650, RAIL.N]] }, ...t.wires],
      needs: ['Zu den Tastern: Außenleiter L hin, ein gemeinsamer Tasterdraht zurück zur Spule (A1).', 'Am Stromstoßschalter: Spule zwischen Tasterdraht (A1) und Neutralleiter (A2); Kontakt zwischen Außenleiter L und dem geschalteten Draht zur Lampe.', 'Zur Lampe: geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Gezeichnet ist ein Stromstoßschalter mit 230-V-Spule. Es gibt auch Geräte mit Kleinspannungs-Spule und solche mit anderer Klemmenbelegung – es gilt das Anschlussbild des Herstellers.', 'Taster mit Glimmlampe: Der Hersteller gibt an, wie viele beleuchtete Taster sein Stromstoßschalter verträgt.'],
    },
    {
      id: 'melder', title: 'Bewegungsmelder (3-Leiter)', ask: 'Licht geht von selbst an, wenn jemand kommt', what: 'Der Bewegungsmelder sitzt anstelle des Schalters im Außenleiter zur Lampe. Erkennt er Bewegung, schaltet er die Lampe ein und nach der eingestellten Zeit wieder aus. Ein 3-Leiter-Gerät braucht zusätzlich den Neutralleiter für seine eigene Elektronik.',
      devices: [{ id: 'B1', kind: 'melder', label: 'Bewegungsmelder', x: 220, y: 190 }, bm.dev],
      wires: [feed('B1.L', 220, 190),
        { from: 'B1.N', to: 'N', role: 'N', pts: [[255, 190], [255, RAIL.N]] },
        { from: 'B1.1', to: 'E1.L', role: 'geschaltet', pts: [[290, 220], [482, 220]] }, ...bm.wires],
      needs: ['Zum Bewegungsmelder: Außenleiter L und Neutralleiter N.', 'Vom Bewegungsmelder: geschalteter Draht zur Lampe.', 'Zur Lampe außerdem Neutralleiter N und Schutzleiter PE.'],
      traps: ['In einer alten Schalterdose liegt oft kein Neutralleiter. Dann passt ein 3-Leiter-Gerät dort nicht; es gibt 2-Leiter-Geräte, für die der Hersteller aber eine Mindestlast und geeignete Leuchtmittel vorgibt.', 'Die Klemmen heißen je Hersteller anders (der geschaltete Ausgang oft mit Pfeil oder L′). Es gilt das Anschlussbild in der Anleitung.', 'Welche Leuchtmittel und welche Last das Gerät schalten darf, steht in den Herstellerdaten – LED-Lampen zählen dabei oft anders als Glühlampen.'],
    },
    {
      id: 'steckdose', title: 'Ausschaltung mit Steckdose', ask: 'Schalter und Steckdose an einer Stelle', what: 'Unter dem Schalter sitzt eine Steckdose. Sie hängt am Dauerstrom und hat immer Spannung – der Schalter schaltet nur die Lampe.',
      devices: [{ id: 'S1', kind: 'aus', label: 'Schalter', x: 200, y: 150 }, { id: 'X1', kind: 'steckdose', label: 'Steckdose', x: 200, y: 270 }, sd.dev],
      wires: [feed('S1.L', 200, 150),
        { from: 'S1.L', to: 'X1.L', role: 'L', dot: true, pts: [[175, 180], [175, 300], [200, 300]] },
        { from: 'S1.1', to: 'E1.L', role: 'geschaltet', pts: [[270, 180], [482, 180]] },
        { from: 'X1.N', to: 'N', role: 'N', pts: [[270, 300], [320, 300], [320, RAIL.N]] },
        { from: 'X1.PE', to: 'PE', role: 'PE', pts: [[235, 330], [235, RAIL.PE]] }, ...sd.wires],
      needs: ['Zur Schalterstelle: Außenleiter L, Neutralleiter N und Schutzleiter PE.', 'Der Außenleiter L geht auf den Schalter und weiter (gebrückt) auf die Steckdose.', 'Zur Steckdose außerdem Neutralleiter N und Schutzleiter PE.', 'Vom Schalter: geschalteter Draht zur Lampe; zur Lampe außerdem N und PE.'],
      traps: ['Die Steckdose darf nicht am geschalteten Draht hängen – sonst hat sie nur Strom, wenn das Licht an ist.', 'Liegen an der Schalterstelle nur L und der geschaltete Draht, lässt sich dort keine Steckdose nachrüsten: Neutralleiter und Schutzleiter fehlen.', 'Ob Leitung, Sicherung und Fehlerstromschutz für eine zusätzliche Steckdose passen, muss für den Stromkreis geprüft werden.'],
    },
    {
      id: 'kontroll', title: 'Kontrollschaltung', ask: 'Am Schalter sehen, ob das Licht an ist', what: 'Ein Kontrollschalter ist ein Ausschalter mit eingebauter Kontrolllampe. Sie leuchtet, wenn die Lampe eingeschaltet ist – praktisch, wenn man die Lampe vom Schalter aus nicht sieht (Keller, Dachboden, Außenlicht).',
      devices: [{ id: 'S1', kind: 'kontroll', label: 'Kontrollschalter', x: 220, y: 190 }, ko.dev],
      wires: [feed('S1.L', 220, 190),
        { from: 'S1.N', to: 'N', role: 'N', pts: [[255, 190], [255, RAIL.N]] },
        { from: 'S1.1', to: 'E1.L', role: 'geschaltet', pts: [[290, 220], [482, 220]] }, ...ko.wires],
      needs: ['Zum Schalter: Außenleiter L hin, geschalteter Draht zurück – und zusätzlich der Neutralleiter N für die Kontrolllampe.', 'Zur Lampe: geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Ohne Neutralleiter an der Schalterstelle leuchtet die Kontrolllampe nicht. In alten Schalterdosen liegt oft keiner.', 'Nicht verwechseln mit einem Schalter mit Orientierungslicht (beleuchteter Schalter): Der leuchtet, wenn die Lampe AUS ist, und braucht keinen Neutralleiter.', 'Wo die Kontrolllampe angeklemmt wird und wie die Klemme heißt, zeigt das Anschlussbild des Herstellers.'],
    },
    {
      id: 'dimmer', title: 'Dimmer statt Schalter', ask: 'Licht heller und dunkler stellen', what: 'Ein Dimmer sitzt an der Stelle des Ausschalters im Außenleiter zur Lampe. Er schaltet ein und aus und stellt die Helligkeit ein. Im Bild ist nur Ein/Aus zu sehen.',
      devices: [{ id: 'S1', kind: 'dimmer', label: 'Dimmer', x: 200, y: 190 }, dm.dev],
      wires: [feed('S1.L', 200, 190), { from: 'S1.1', to: 'E1.L', role: 'geschaltet', pts: [[270, 220], [482, 220]] }, ...dm.wires],
      needs: ['Wie bei der Ausschaltung: zum Dimmer Außenleiter L hin, geschalteter Draht zurück.', 'Manche Dimmer brauchen zusätzlich den Neutralleiter N – das steht im Anschlussbild des Herstellers.', 'Zur Lampe: geschalteter Draht, Neutralleiter N und Schutzleiter PE.'],
      traps: ['Die Lampe muss dimmbar sein (Aufdruck auf Leuchtmittel oder Verpackung). Nicht dimmbare LED-Lampen flackern oder gehen kaputt.', 'Dimmer und Leuchtmittel müssen zusammenpassen: Mindest- und Höchstlast und die Dimm-Art (Phasenanschnitt oder -abschnitt) stehen beim Dimmer und beim Leuchtmittel – beide Angaben vergleichen, nicht raten.', 'Glimmt oder flackert die LED im ausgeschalteten Zustand, ist oft die Mindestlast unterschritten – Abhilfe nur nach Herstellerangabe.'],
    },
  ];
}
export const SWITCH_CIRCUITS: SwCircuit[] = build();
export const switchCircuit = (id: string) => SWITCH_CIRCUITS.find((c) => c.id === id);

/** Klemmen eines Geräts mit Zeichenposition */
export function terminals(d: SwDevice): { id: string; name: string; x: number; y: number }[] {
  const { x, y } = d, r = x + BOX.w, m = y + 30, t = y + 15, b = y + 45;
  const T = (n: string, tx: number, ty: number) => ({ id: `${d.id}.${n}`, name: n, x: tx, y: ty });
  switch (d.kind) {
    case 'aus': case 'taster': case 'dimmer': return [T('L', x, m), T('1', r, m)];
    case 'serie': return [T('L', x, m), T('1', r, t), T('2', r, b)];
    case 'wechsel': return d.flip ? [T('1', x, t), T('2', x, b), T('L', r, m)] : [T('L', x, m), T('1', r, t), T('2', r, b)];
    case 'kreuz': return [T('1', x, t), T('2', x, b), T('3', r, t), T('4', r, b)];
    case 'relais': return [T('1', x + 18, y), T('2', r, t), T('A1', x, b), T('A2', r, b)];
    case 'lampe': return [T('L', x - 18, y), T('N', x + 18, y), T('PE', x, y + 18)];
    case 'melder': case 'kontroll': return [T('L', x, m), T('N', x + BOX.w / 2, y), T('1', r, m)];
    case 'steckdose': return [T('L', x, m), T('N', r, m), T('PE', x + BOX.w / 2, y + BOX.h)];
  }
}
/** Stellungen je Gerät: Schalter 0/1, Serienschalter 0–3 (Bit 0 = Wippe 1, Bit 1 = Wippe 2), Taster 1 = gedrückt, Stromstoßschalter 1 = Kontakt zu */
export type SwState = Record<string, number>;
/** leitende Brücken im Gerät bei gegebener Stellung */
export function contacts(d: SwDevice, pos: number): [string, string][] {
  const p = (n: string) => `${d.id}.${n}`;
  switch (d.kind) {
    case 'aus': case 'taster': case 'melder': case 'kontroll': case 'dimmer': return pos ? [[p('L'), p('1')]] : [];
    case 'steckdose': return [];
    case 'serie': return [...(pos & 1 ? [[p('L'), p('1')] as [string, string]] : []), ...(pos & 2 ? [[p('L'), p('2')] as [string, string]] : [])];
    case 'wechsel': return [[p('L'), p(pos ? '2' : '1')]];
    case 'kreuz': return pos ? [[p('1'), p('4')], [p('2'), p('3')]] : [[p('1'), p('3')], [p('2'), p('4')]];
    case 'relais': return pos ? [[p('1'), p('2')]] : [];
    case 'lampe': return [];
  }
}
export interface SwResult { /** je Lampe: leuchtet */ lamps: Record<string, boolean>; /** Kontrolllampe im Kontrollschalter: leuchtet (zwischen Klemme 1 und N) */ pilots: Record<string, boolean>; /** Klemmen/Schienen, die mit L verbunden sind */ live: Set<string>; /** Spule des Stromstoßschalters bekommt Spannung */ coil: boolean; /** L und N oder L und PE sind direkt verbunden */ short: boolean }
export function simulate(c: SwCircuit, state: SwState): SwResult {
  const parent = new Map<string, string>();
  const find = (a: string): string => { if (!parent.has(a)) parent.set(a, a); const q = parent.get(a)!; if (q === a) return a; const r = find(q); parent.set(a, r); return r; };
  const join = (a: string, b: string) => { parent.set(find(a), find(b)); };
  for (const w of c.wires) join(w.from, w.to);
  for (const d of c.devices) for (const [a, b] of contacts(d, state[d.id] ?? 0)) join(a, b);
  const all = new Set<string>(['L', 'N', 'PE', ...c.wires.flatMap((w) => [w.from, w.to]), ...c.devices.flatMap((d) => terminals(d).map((t) => t.id))]);
  const l = find('L'), n = find('N');
  const live = new Set([...all].filter((x) => find(x) === l));
  const lamps: Record<string, boolean> = {};
  for (const d of c.devices) if (d.kind === 'lampe') lamps[d.id] = find(`${d.id}.L`) === l && find(`${d.id}.N`) === n;
  const pilots: Record<string, boolean> = {};
  for (const d of c.devices) if (d.kind === 'kontroll') pilots[d.id] = find(`${d.id}.1`) === l && find(`${d.id}.N`) === n;
  const coil = c.devices.some((d) => d.kind === 'relais' && find(`${d.id}.A1`) === l && find(`${d.id}.A2`) === n);
  return { lamps, pilots, live, coil, short: l === n || l === find('PE') };
}
/** Bedienen eines Geräts: Schalter kippt, Wippe kippt, Taster gibt einen Stromstoß (Stromstoßschalter schaltet um, wenn die Spule Spannung bekommt) */
export function operate(c: SwCircuit, state: SwState, deviceId: string, rocker: 1 | 2 = 1): SwState {
  const d = c.devices.find((x) => x.id === deviceId);
  if (!d) return state;
  const cur = state[d.id] ?? 0;
  if (d.kind === 'serie') return { ...state, [d.id]: cur ^ rocker };
  if (d.kind === 'taster') {
    if (!simulate(c, { ...state, [d.id]: 1 }).coil) return state;
    const next = { ...state };
    for (const r of c.devices) if (r.kind === 'relais') next[r.id] = (state[r.id] ?? 0) ? 0 : 1;
    return next;
  }
  if (d.kind === 'aus' || d.kind === 'wechsel' || d.kind === 'kreuz' || d.kind === 'melder' || d.kind === 'kontroll' || d.kind === 'dimmer') return { ...state, [d.id]: cur ? 0 : 1 };
  return state;
}
