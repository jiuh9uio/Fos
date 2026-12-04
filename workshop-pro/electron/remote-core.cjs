'use strict';
/**
 * FRITZ!Box-Fernbedienung im Hausnetz: Das Windows-Programm stellt eine kleine Seite bereit, die ein iPad oder Handy
 * im selben Netz öffnet. Der Rechner spricht dann wie gewohnt über TR-064 mit der FRITZ!Box – das klappt auch, wenn
 * das Internet ausgefallen ist, denn iPad, Rechner und Box sind im selben Hausnetz.
 *
 * Schutz: aus, bis man es am Rechner einschaltet; nur Anfragen aus privaten Adressbereichen; geheimer Zugangscode im Link
 * (zeitkonstant verglichen); Aktionen nur per POST mit eigenem Kopf (fremde Webseiten können ihn nicht ohne Erlaubnis senden);
 * keine CORS-Freigabe; höchstens eine Aktion je Minute. Kennwort der FRITZ!Box verlässt den Rechner nie.
 */
const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');

const PRIVATE = (addr) => {
  const a = String(addr || '').replace(/^::ffff:/, '');
  if (a === '127.0.0.1' || a === '::1') return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(a);
  if (m) { const x = Number(m[1]), y = Number(m[2]); return x === 10 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254); }
  return /^f[cd][0-9a-f]{2}:/i.test(a) || /^fe80:/i.test(a); // IPv6: eigene Adressen im Hausnetz
};
const sameToken = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && x.length >= 16 && timingSafeEqual(x, y); };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_r, rej) => setTimeout(() => rej(new Error('Die FRITZ!Box antwortet nicht.')), ms).unref?.())]);

const HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
};
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'";

/** Die Seite für iPad/Handy: groß, ruhig, ohne fremde Dateien (läuft ohne Internet). */
function page() {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="FRITZ!Box"><title>FRITZ!Box – FacilityOS</title>
<style>
:root{--bg:#f4f6f8;--card:#fff;--text:#16202b;--muted:#5c6b7a;--ok:#1d7a3d;--bad:#b3261e;--line:#d8dee5;--btn:#e9eef3}
@media (prefers-color-scheme:dark){:root{--bg:#0f151c;--card:#18212b;--text:#e8edf2;--muted:#9aa8b6;--ok:#4cc27a;--bad:#ff8a80;--line:#2a3542;--btn:#243140}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:17px/1.45 -apple-system,system-ui,"Segoe UI",sans-serif;padding:16px}
main{max-width:560px;margin:0 auto}h1{font-size:1.35rem;margin:.2rem 0 1rem}.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;margin-bottom:14px}
.state{display:flex;gap:12px;align-items:center;font-weight:700;font-size:1.15rem}.dot{width:16px;height:16px;border-radius:50%;background:var(--muted);flex:none}.ok .dot{background:var(--ok)}.bad .dot{background:var(--bad)}
.muted{color:var(--muted);font-size:.92rem}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:.6rem 0 0}dt{color:var(--muted)}dd{margin:0}
button{display:block;width:100%;min-height:58px;margin:10px 0 0;border-radius:14px;border:1px solid var(--line);background:var(--btn);color:var(--text);font:inherit;font-weight:700;cursor:pointer}
button.danger{background:var(--bad);border-color:var(--bad);color:#fff}button:disabled{opacity:.55}#msg{min-height:1.4em;margin-top:10px;font-weight:600}#msg.err{color:var(--bad)}#msg.ok{color:var(--ok)}
</style></head><body><main>
<h1>FRITZ!Box über den Rechner</h1>
<div class="card"><div id="net" class="state"><span class="dot"></span><span>Prüfe …</span></div><p class="muted" id="netsub"></p></div>
<div class="card"><div id="box" class="state"><span class="dot"></span><span>FRITZ!Box …</span></div><dl id="info"></dl><p class="muted" id="boxsub"></p>
<button id="reconnect">Internetverbindung neu aufbauen</button><button id="reboot" class="danger">FRITZ!Box neu starten</button><div id="msg" role="status"></div></div>
<p class="muted">Diese Seite kommt vom Rechner mit FacilityOS im Hausnetz – sie funktioniert auch ohne Internet, solange der Rechner läuft und iPad bzw. Handy im selben WLAN sind. Tipp: In Safari „Teilen → Zum Home-Bildschirm“, dann ist sie immer griffbereit.</p>
</main><script>
const base=location.pathname.replace(/\\/$/,'');const $=(id)=>document.getElementById(id);
const fmt=(iso)=>iso?new Date(iso).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'';
const up=(s)=>{if(s==null)return'';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?d+' Tg. '+h+' Std.':h?h+' Std. '+m+' Min.':m+' Min.'};
function set(el,cls,text){el.className='state '+cls;el.lastElementChild.textContent=text}
async function load(){try{const r=await fetch(base+'/status',{cache:'no-store'});const s=await r.json();
set($('net'),s.offline?'bad':'ok',s.offline?'Kein Internet':'Internet ist da');$('netsub').textContent=s.offline&&s.since?'weg seit '+fmt(s.since)+' (Prüfung des Rechners jede Minute)':'Prüfung des Rechners jede Minute';
const b=s.box;if(!b.configured){set($('box'),'bad','FRITZ!Box am Rechner noch nicht eingerichtet');$('info').innerHTML='';$('boxsub').textContent='Am Rechner: Internet → Verbindung → FRITZ!Box steuern.';['reconnect','reboot'].forEach(i=>$(i).disabled=true);return}
set($('box'),b.fresh?'ok':'bad',b.fresh?'FRITZ!Box antwortet':'FRITZ!Box antwortet gerade nicht');
const rows=[['Modell',b.model],['FRITZ!OS',b.version],['Internet laut Box',b.fresh?(b.connection==='Connected'?'verbunden':b.connection):''],['Läuft seit',b.fresh?up(b.uptimeSec):''],['Adresse',b.host]].filter(x=>x[1]);
$('info').innerHTML='';rows.forEach(([k,v])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;$('info').append(dt,dd)});
$('boxsub').textContent=b.fresh?'gerade gelesen':(b.error||'')+(b.readAt?' · Werte von '+fmt(b.readAt):'');['reconnect','reboot'].forEach(i=>$(i).disabled=false)}
catch(e){set($('net'),'bad','Rechner nicht erreichbar');$('netsub').textContent='Läuft FacilityOS am Rechner, und ist dieses Gerät im selben WLAN?'}}
async function act(a,q){if(!confirm(q))return;$('msg').className='';$('msg').textContent='Sende …';['reconnect','reboot'].forEach(i=>$(i).disabled=true);
try{const r=await fetch(base+'/'+a,{method:'POST',headers:{'X-FOS':'1'}});const j=await r.json();if(j.error){$('msg').className='err';$('msg').textContent=j.error}else{$('msg').className='ok';$('msg').textContent=a==='reboot'?'Die FRITZ!Box startet neu – Internet, WLAN und Telefon sind einige Minuten weg. Diese Seite ist dann kurz nicht erreichbar.':'Die Verbindung wird neu aufgebaut – meist unter einer Minute.'}}
catch(e){$('msg').className='err';$('msg').textContent='Keine Antwort vom Rechner.'}finally{setTimeout(load,4000)}}
$('reconnect').onclick=()=>act('reconnect','Internetverbindung trennen und neu aufbauen? Meist unter einer Minute.');
$('reboot').onclick=()=>act('reboot','FRITZ!Box neu starten? Internet, WLAN und Telefon fallen dabei einige Minuten aus.');
load();setInterval(()=>{if(document.visibilityState!=='hidden')load()},15000);
</script></body></html>`;
}

/**
 * net: { fritzGet, fritzInfo, fritzLast, fritzAction, alert }.
 * Liefert { server, handler } – handler ist für Tests ohne Netzwerk direkt aufrufbar.
 */
function createRemote({ net, token, now = () => Date.now(), minGapMs = 60_000, infoTimeoutMs = 5000 }) {
  let lastAction = 0;
  const send = (res, status, body, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { ...HEADERS, 'Content-Type': type, ...(type.startsWith('text/html') ? { 'Content-Security-Policy': CSP } : {}) });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  async function status() {
    const cfg = await net.fritzGet();
    const a = net.alert();
    const out = { offline: !!a.offline, since: a.since || null };
    if (!cfg.enabled || !cfg.hasPassword) return { ...out, box: { configured: false } };
    const last = net.fritzLast() || null;
    try {
      const info = await withTimeout(net.fritzInfo(), infoTimeoutMs);
      return { ...out, box: { configured: true, fresh: true, host: cfg.host, ...info, readAt: new Date(now()).toISOString() } };
    } catch (e) {
      return { ...out, box: { configured: true, fresh: false, host: cfg.host, error: e instanceof Error ? e.message : 'Fehler', ...(last || {}) } };
    }
  }
  async function handler(req, res) {
    try {
      if (!PRIVATE(req.socket && req.socket.remoteAddress)) return send(res, 403, { error: 'Nur aus dem Hausnetz.' });
      const url = new URL(req.url || '/', 'http://x');
      const m = /^\/f\/([0-9a-f]+)(?:\/(status|reconnect|reboot))?\/?$/.exec(url.pathname);
      if (!m || !sameToken(m[1], token)) return send(res, 404, { error: 'Nicht gefunden.' });
      const what = m[2] || '';
      if (!what) return req.method === 'GET' ? send(res, 200, page(), 'text/html; charset=utf-8') : send(res, 405, { error: 'Nicht erlaubt.' });
      if (what === 'status') return req.method === 'GET' ? send(res, 200, await status()) : send(res, 405, { error: 'Nicht erlaubt.' });
      if (req.method !== 'POST' || req.headers['x-fos'] !== '1') return send(res, 405, { error: 'Nicht erlaubt.' });
      if (now() - lastAction < minGapMs) return send(res, 429, { error: 'Gerade erst ausgeführt – bitte eine Minute warten.' });
      lastAction = now();
      try { await net.fritzAction(what); return send(res, 200, { ok: true }); }
      catch (e) { lastAction = 0; return send(res, 200, { error: e instanceof Error ? e.message : 'Die FRITZ!Box hat die Aktion abgelehnt.' }); }
    } catch {
      try { send(res, 500, { error: 'Fehler' }); } catch { /* Verbindung zu */ }
    }
  }
  return { handler, server: () => http.createServer((req, res) => { void handler(req, res); }) };
}

module.exports = { createRemote, PRIVATE, sameToken, page };
