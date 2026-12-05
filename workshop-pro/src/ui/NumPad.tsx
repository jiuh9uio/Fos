import { Delete } from 'lucide-react';

/** Nur Ziffern und ein Komma, höchstens `max` Zeichen – so wie auf einem Taschenrechner eingetippt */
export function padPress(value: string, key: string, max = 6): string {
  if (key === 'del') return value.slice(0, -1);
  if (key === ',') return value.includes(',') || value.length >= max ? value : `${value || '0'},`;
  if (!/^\d$/.test(key) || value.length >= max) return value;
  return value === '0' ? key : value + key;
}
/** Eingetippten Text in eine Zahl wandeln (Komma oder Punkt); leer oder ungültig → undefined */
export function padNumber(value: string): number | undefined {
  const t = value.trim().replace(',', '.');
  if (!/^\d+(\.\d*)?$/.test(t)) return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Zahlenfeld wie beim Taschenrechner: 1–9, Komma, 0, Löschen. Große Tasten für Finger und Handschuh. */
export function NumPad({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'];
  return (
    <div className="numpad" role="group" aria-label={label} data-numpad>
      {keys.map((k) => (
        <button key={k} type="button" className="numpad-key" data-numpad-key={k} aria-label={k === 'del' ? 'letzte Ziffer löschen' : k === ',' ? 'Komma' : k} onClick={() => onChange(padPress(value, k))}>
          {k === 'del' ? <Delete size={20} aria-hidden /> : k}
        </button>
      ))}
    </div>
  );
}
