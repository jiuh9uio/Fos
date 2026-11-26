/**
 * Text für die Suche vereinheitlichen: klein, ohne Akzente, ß → ss und Umlaute gleich ob „ü“ oder „ue“ getippt
 * (beide Schreibweisen werden zu „u“). Auf Suchtext und Suchbegriff gleich anwenden.
 */
export const fold = (s: string) =>
  s.toLowerCase().replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
