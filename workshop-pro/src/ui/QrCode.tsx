import qrcode from 'qrcode-generator';

/** QR-Code als SVG (Fehlerkorrektur M). Gibt null zurück, wenn der Inhalt zu lang ist. */
export function qrMatrix(text: string): boolean[][] | null {
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
  } catch {
    return null;
  }
}

export function QrCode({ text, sizeMm, className }: { text: string; sizeMm?: number; className?: string }) {
  const m = qrMatrix(text);
  if (!m) return <span className="muted small">QR-Code nicht darstellbar (Inhalt zu lang).</span>;
  const n = m.length;
  const q = 2; // Ruhezone
  let d = '';
  m.forEach((row, r) => row.forEach((dark, c) => { if (dark) d += `M${c + q} ${r + q}h1v1h-1z`; }));
  return (
    <svg className={className ?? 'qr'} viewBox={`0 0 ${n + 2 * q} ${n + 2 * q}`} style={sizeMm ? { width: `${sizeMm}mm`, height: `${sizeMm}mm` } : undefined} role="img" aria-label="QR-Code" shapeRendering="crispEdges">
      <rect width={n + 2 * q} height={n + 2 * q} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
