/** Grobe Einschätzung eines WLAN-Kennworts – rein lokal im Programm, es wird nichts gespeichert oder gesendet. Keine Zeitangaben zum „Knacken“. */
export type PwRating = 'zu-kurz' | 'schwach' | 'mittel' | 'gut';
const COMMON = ['12345678', '123456789', '1234567890', 'password', 'passwort', 'qwertz', 'qwerty', 'willkommen', 'fritzbox', 'wlan', 'gast', 'internet', 'hallo', 'test', 'geheim'];
export function wlanPassword(pw: string): { rating: PwRating; text: string; tips: string[] } {
  const tips: string[] = [];
  if (pw.length < 8) return { rating: 'zu-kurz', text: 'Zu kurz – WLAN-Kennwörter brauchen mindestens 8 Zeichen.', tips: ['Besser mindestens 16 Zeichen, z. B. vier zufällige Wörter hintereinander.'] };
  const low = pw.toLowerCase();
  const common = COMMON.some((c) => low.includes(c));
  const sequence = /(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwert|asdf|yxcv)/i.test(pw);
  const repeat = /(.)\1{3,}/.test(pw);
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (common) tips.push('Enthält ein sehr häufiges Wort oder eine bekannte Zahlenfolge.');
  if (sequence) tips.push('Enthält eine Tastatur- oder Zahlenreihe.');
  if (repeat) tips.push('Enthält vier gleiche Zeichen hintereinander.');
  if (pw.length < 16) tips.push('Länge hilft am meisten: mindestens 16 Zeichen.');
  if (classes < 2) tips.push('Nur eine Art Zeichen – mischen hilft, Länge noch mehr.');
  if (common || sequence || repeat || pw.length < 10 || classes < 2) return { rating: 'schwach', text: 'Schwach – vermutlich leicht zu erraten.', tips };
  if (pw.length < 16) return { rating: 'mittel', text: 'Mittel – brauchbar, länger ist besser.', tips };
  return { rating: 'gut', text: 'Gut – lang und ohne die einfachen Muster, die dieser Test kennt. Eine Garantie ist das nicht.', tips };
}
