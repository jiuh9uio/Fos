/**
 * Bildersuche bei Wikimedia Commons über die dokumentierte MediaWiki-Schnittstelle
 * (https://www.mediawiki.org/wiki/API:Search, API:Imageinfo; Zugriff aus dem Browser mit origin=*).
 * Commons enthält frei lizenzierte Bilder; Urheber und Lizenz werden mitgeliefert und am Bild angezeigt.
 */
export interface CommonsHit { title: string; thumb: string; page: string; license: string; artist: string }
export const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';
export const COMMONS_LIMIT = 12;

/** Suchadresse: nur Rasterbilder (Fotos, Zeichnungen), Vorschaubild 320 Pixel breit. */
export function commonsSearchUrl(query: string, limit = COMMONS_LIMIT): string {
  const p = new URLSearchParams({
    action: 'query', format: 'json', origin: '*',
    generator: 'search', gsrsearch: `filetype:bitmap ${query.trim()}`, gsrnamespace: '6', gsrlimit: String(limit),
    prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '320', iiextmetadatafilter: 'LicenseShortName|Artist',
  });
  return `${COMMONS_API}?${p.toString()}`;
}
const plain = (html: unknown) => (typeof html === 'string' ? html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) : '');
const isHttps = (u: unknown): u is string => typeof u === 'string' && /^https:\/\/(upload|commons)\.wikimedia\.org\//.test(u);

/** Antwort der Schnittstelle lesen; alles Unerwartete wird übersprungen (nur Bilder von wikimedia.org). */
export function parseCommons(json: unknown): CommonsHit[] {
  const pages = (json as { query?: { pages?: Record<string, unknown> } } | null)?.query?.pages;
  if (!pages || typeof pages !== 'object') return [];
  const out: (CommonsHit & { index: number })[] = [];
  for (const raw of Object.values(pages)) {
    const pg = raw as { title?: unknown; index?: unknown; imageinfo?: { thumburl?: unknown; descriptionurl?: unknown; mime?: unknown; extmetadata?: Record<string, { value?: unknown }> }[] };
    const ii = pg.imageinfo?.[0];
    if (!ii || !isHttps(ii.thumburl) || !isHttps(ii.descriptionurl)) continue;
    if (typeof ii.mime === 'string' && !/^image\/(jpeg|png|webp|gif)$/.test(ii.mime)) continue;
    out.push({
      title: typeof pg.title === 'string' ? pg.title.replace(/^File:/, '').replace(/\.[a-z]+$/i, '').replace(/_/g, ' ') : 'Bild',
      thumb: ii.thumburl, page: ii.descriptionurl,
      license: plain(ii.extmetadata?.LicenseShortName?.value), artist: plain(ii.extmetadata?.Artist?.value),
      index: typeof pg.index === 'number' ? pg.index : 999,
    });
  }
  return out.sort((a, b) => a.index - b.index).map(({ index: _i, ...h }) => h);
}
/** Quellenzeile am Bild. */
export const commonsCredit = (h: Pick<CommonsHit, 'artist' | 'license'>) => ['Bild:', h.artist || 'unbekannt', h.license ? `· ${h.license}` : '', '· Wikimedia Commons'].filter(Boolean).join(' ');

/** Sucht Bilder (braucht Internet). Wirft bei Netzfehler oder Ablehnung durch den Dienst. */
export async function searchCommons(query: string): Promise<CommonsHit[]> {
  const res = await fetch(commonsSearchUrl(query));
  if (!res.ok) throw new Error(res.status === 429 ? 'Der Bilderdienst lässt gerade keine weiteren Anfragen zu. Bitte in ein paar Minuten noch einmal versuchen.' : `Der Bilderdienst antwortet nicht (Fehler ${res.status}).`);
  return parseCommons(await res.json());
}
