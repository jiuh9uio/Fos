'use strict';
/**
 * Automatische Sicherung in einen frei gewählten Ordner (USB-Stick, zweite Festplatte, Netzlaufwerk).
 * Anders als die Sicherungsstände in der App liegt diese Sicherung AUSSERHALB des Programmspeichers und
 * übersteht damit eine defekte Festplatte oder ein neu aufgesetztes Windows – sofern der Ordner woanders liegt.
 *
 * Aufbau im gewählten Ordner:
 *   FacilityOS-Sicherung/Sicherung-JJJJ-MM-TT_HH-MM.json   vollständige Datensicherung (gleiches Format wie in der App)
 *   FacilityOS-Sicherung/Fotos/<id>.jpg                     jedes Foto einmal (wird nur ergänzt, nie gelöscht)
 *   FacilityOS-Sicherung/Fotos/fotos.json                   Verzeichnis: id, Zuordnung, Name, Datum
 *
 * Geschrieben wird erst in eine Zwischendatei und dann umbenannt, damit ein Abbruch keine halbe Sicherung hinterlässt.
 */
const fs = require('node:fs');
const path = require('node:path');

const SUB = 'FacilityOS-Sicherung', PHOTOS = 'Fotos', INDEX = 'fotos.json';
const KEEP = 10, MAX_JSON = 300 * 1024 * 1024, MAX_PHOTO = 12 * 1024 * 1024;
const ID = /^[a-z0-9][a-z0-9-]{0,59}$/i;
const FILE = /^Sicherung-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}(?:-\d{2})?\.json$/;
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;

function createFolderBackup({ file, now = () => new Date() }) {
  const read = () => { try { const c = JSON.parse(fs.readFileSync(file, 'utf8')); return c && typeof c === 'object' ? c : {}; } catch { return {}; } };
  const save = (c) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(c, null, 2)); };
  const root = () => { const d = read().dir; if (typeof d !== 'string' || !d || !path.isAbsolute(d)) throw new Error('Es ist noch kein Sicherungsordner gewählt.'); return path.join(d, SUB); };
  const atomic = (dest, data) => { const tmp = `${dest}.teil`; fs.writeFileSync(tmp, data); fs.renameSync(tmp, dest); };
  const list = () => { try { return fs.readdirSync(root()).filter((f) => FILE.test(f)).sort(); } catch { return []; } };
  const index = () => { try { const a = JSON.parse(fs.readFileSync(path.join(root(), PHOTOS, INDEX), 'utf8')); return Array.isArray(a) ? a.filter((p) => p && ID.test(String(p.id))) : []; } catch { return []; } };

  return {
    get() {
      const c = read();
      const dir = typeof c.dir === 'string' ? c.dir : '';
      let reachable = false;
      if (dir) { try { reachable = fs.statSync(dir).isDirectory(); } catch { reachable = false; } }
      return { dir, reachable, last: c.last && typeof c.last === 'object' ? c.last : null, error: typeof c.error === 'string' ? c.error : '', files: dir && reachable ? list().length : 0 };
    },
    setDir(dir) {
      if (dir === '') { const c = read(); save({ ...c, dir: '', error: '' }); return this.get(); }
      if (typeof dir !== 'string' || !path.isAbsolute(dir)) throw new Error('Bitte einen Ordner wählen.');
      if (!fs.statSync(dir).isDirectory()) throw new Error('Das ist kein Ordner.');
      // Schreibprobe: lieber jetzt eine klare Meldung als später eine stille Lücke
      const probe = path.join(dir, SUB);
      fs.mkdirSync(path.join(probe, PHOTOS), { recursive: true });
      atomic(path.join(probe, '.schreibprobe'), 'ok'); fs.unlinkSync(path.join(probe, '.schreibprobe'));
      save({ ...read(), dir, error: '' });
      return this.get();
    },
    /** Datensicherung schreiben und alte Dateien bis auf die neuesten KEEP entfernen */
    write(json, photos = 0) {
      try {
        if (typeof json !== 'string' || json.length < 2 || json.length > MAX_JSON) throw new Error('Die Sicherung ist leer oder zu groß.');
        JSON.parse(json);
        const dir = root();
        fs.mkdirSync(path.join(dir, PHOTOS), { recursive: true });
        const name = `Sicherung-${stamp(now())}.json`;
        atomic(path.join(dir, name), json);
        if (fs.statSync(path.join(dir, name)).size < 2) throw new Error('Die Sicherungsdatei ließ sich nicht vollständig schreiben.');
        const all = list();
        for (const old of all.slice(0, Math.max(0, all.length - KEEP))) { try { fs.unlinkSync(path.join(dir, old)); } catch { /* bleibt liegen */ } }
        const last = { at: now().toISOString(), file: name, bytes: Buffer.byteLength(json), photos: Number.isFinite(photos) ? photos : 0 };
        save({ ...read(), last, error: '' });
        return last;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Fehler beim Schreiben';
        try { save({ ...read(), error: `${now().toISOString()}: ${msg}` }); } catch { /* Einstellungsdatei nicht schreibbar */ }
        throw new Error(msg);
      }
    },
    photoHave() { try { return fs.readdirSync(path.join(root(), PHOTOS)).filter((f) => f.endsWith('.jpg')).map((f) => f.slice(0, -4)).filter((id) => ID.test(id)); } catch { return []; } },
    photoPut(p) {
      if (!p || !ID.test(String(p.id)) || typeof p.b64 !== 'string') throw new Error('Ungültiges Foto.');
      const buf = Buffer.from(p.b64, 'base64');
      if (!buf.length || buf.length > MAX_PHOTO) throw new Error('Foto leer oder zu groß.');
      const dir = path.join(root(), PHOTOS);
      fs.mkdirSync(dir, { recursive: true });
      atomic(path.join(dir, `${p.id}.jpg`), buf);
      return true;
    },
    photoIndex(items) {
      const clean = (Array.isArray(items) ? items : []).filter((p) => p && ID.test(String(p.id))).map((p) => ({ id: String(p.id), owner: String(p.owner || '').slice(0, 120), name: String(p.name || '').slice(0, 200), createdAt: String(p.createdAt || '').slice(0, 40) }));
      const dir = path.join(root(), PHOTOS);
      fs.mkdirSync(dir, { recursive: true });
      atomic(path.join(dir, INDEX), JSON.stringify(clean, null, 1));
      return clean.length;
    },
    /** Verzeichnis der gesicherten Fotos, nur Einträge, deren Datei wirklich da ist */
    photoList() { const have = new Set(this.photoHave()); return index().filter((p) => have.has(p.id)); },
    photoRead(id) {
      if (!ID.test(String(id))) throw new Error('Ungültiges Foto.');
      return fs.readFileSync(path.join(root(), PHOTOS, `${id}.jpg`)).toString('base64');
    },
    /** neueste Sicherungsdatei als Text – zum Zurückholen auf einem neuen Rechner */
    latest() { const all = list(); if (!all.length) throw new Error('In diesem Ordner liegt keine Sicherung.'); const name = all[all.length - 1]; return { file: name, json: fs.readFileSync(path.join(root(), name), 'utf8') }; },
  };
}

module.exports = { createFolderBackup, SUB, KEEP };
