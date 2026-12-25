'use strict';
/**
 * Erfassen mit dem Handy im Hausnetz: Das Windows-Programm stellt eine kleine Seite bereit. Darüber meldet man unterwegs
 * einen Mangel (Raum, Text, Foto) oder trägt einen Zählerstand ein. Der Rechner legt die Meldung in einen Eingang auf der
 * Festplatte; die App übernimmt sie von dort in „Räume & Mängel“ bzw. „Zählerstände“.
 *
 * Schutz (wie bei der FRITZ!Box-Fernbedienung): aus, bis man es am Rechner einschaltet; nur Anfragen aus privaten
 * Adressbereichen; geheimer Zugangscode im Link (zeitkonstant verglichen); Schreiben nur per POST mit eigenem Kopf;
 * keine CORS-Freigabe; Größen- und Mengenbegrenzung. Die Seite kann: Mängel und Zählerstände ANLEGEN, einen offenen Mangel
 * als erledigt melden und einen Raum als „angesehen“ melden. Sie liest nur die Namen der Räume und Zähler, den letzten
 * Zählerstand, die offenen Mängel und je Gerät Name, Raum sowie letzte/nächste Prüfung (nur ansehen). Löschen oder Stammdaten ändern kann sie nicht.
 * Ohne Empfang sammelt die Seite Meldungen auf dem Handy (IndexedDB) und reicht sie nach; jede trägt eine Kennung,
 * damit eine doppelt gesendete Meldung nur einmal eingetragen wird.
 * Die Verbindung ist unverschlüsselt (http) und deshalb nur für das eigene WLAN gedacht.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { PRIVATE, sameToken } = require('./remote-core.cjs');

const PHONE_PORT = 47781;
const MAX_BODY = 9 * 1024 * 1024, MAX_PHOTO = 6 * 1024 * 1024, MAX_INBOX = 300, PER_MINUTE = 60;
/** so alt darf die Uhrzeit einer nachgereichten Meldung höchstens sein – ältere bekommen die Ankunftszeit */
const MAX_AGE = 14 * 86_400_000;
const CID = /^[a-z0-9-]{6,40}$/;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' };
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data: blob:; base-uri 'none'; form-action 'none'";
const isPort = (p) => Number.isInteger(p) && p >= 1024 && p <= 65535;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[A-Za-z0-9_-]{1,60}$/;

function page() {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Erfassen"><title>F.O.S – Erfassen</title>
<style>
:root{--bg:#f4f6f8;--card:#fff;--text:#16202b;--muted:#5c6b7a;--ok:#1d7a3d;--bad:#b3261e;--line:#d8dee5;--btn:#e9eef3;--pri:#1f6feb}
@media (prefers-color-scheme:dark){:root{--bg:#0f151c;--card:#18212b;--text:#e8edf2;--muted:#9aa8b6;--ok:#4cc27a;--bad:#ff8a80;--line:#2a3542;--btn:#243140;--pri:#4c8dff}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:17px/1.45 -apple-system,system-ui,"Segoe UI",sans-serif;padding:16px}
main{max-width:560px;margin:0 auto}h1{font-size:1.35rem;margin:.2rem 0 1rem}h2{font-size:1.1rem;margin:0 0 .6rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;margin-bottom:14px}.muted{color:var(--muted);font-size:.92rem}
label{display:block;font-weight:600;margin:.8rem 0 .25rem}input,select,textarea{width:100%;min-height:52px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:inherit;padding:.6rem .7rem}
textarea{min-height:96px}.row{display:flex;gap:10px;align-items:center}.row input[type=checkbox]{width:28px;min-height:28px;flex:none}
button{display:block;width:100%;min-height:58px;margin:12px 0 0;border-radius:14px;border:1px solid var(--line);background:var(--btn);color:var(--text);font:inherit;font-weight:700;cursor:pointer}
button.pri{background:var(--pri);border-color:var(--pri);color:#fff}button:disabled{opacity:.55}.tabs{display:flex;gap:10px;margin-bottom:14px}.tabs button{margin:0}.tabs button.on{background:var(--pri);border-color:var(--pri);color:#fff}
.room{border-top:1px solid var(--line);padding:12px 0}.room h3{margin:0;font-size:1.05rem}.room .sub{color:var(--muted);font-size:.9rem}.def{display:flex;gap:10px;align-items:center;margin-top:8px}.def span{flex:1}.def button,.room .acts button{margin:0;min-height:48px;width:auto;padding:0 14px}.room .acts{display:flex;gap:10px;margin-top:10px}.room .acts button{flex:1}.urg{color:var(--bad);font-weight:700}.done{opacity:.5}
.bar{position:sticky;top:8px;z-index:5;display:flex;gap:10px;align-items:center;background:var(--card);border:2px solid var(--pri);border-radius:14px;padding:10px 12px;margin-bottom:12px;font-weight:700}.bar span{flex:1}.bar button{margin:0;width:auto;min-height:44px;padding:0 14px}#fail{border-color:var(--bad)}#failL p{margin:.3rem 0;color:var(--bad)}
#msg{min-height:1.4em;margin:10px 0;font-weight:700}#msg.err{color:var(--bad)}#msg.ok{color:var(--ok)}img.prev{max-width:100%;border-radius:12px;margin-top:8px;display:none}.hide{display:none}
</style></head><body><main>
<h1>Erfassen für F.O.S</h1>
<div id="board" class="hide"></div>
<div id="bar" class="bar hide"><span id="barT"></span><button id="barB">Jetzt senden</button></div>
<div id="fail" class="card hide"><h2>Nicht übernommen</h2><div id="failL"></div><button id="failOk">Verstanden</button></div>
<div id="msg" role="status"></div>
<div class="tabs"><button id="tM" class="on">Mangel</button><button id="tR">Rundgang</button><button id="tZ">Zähler</button><button id="tG">Geräte</button><button id="tA">Maß</button></div>
<div class="card" id="cM"><h2>Mangel melden</h2>
<label for="mWho">Dein Name</label><input id="mWho" maxlength="40" autocomplete="name" placeholder="z. B. Anna"><p class="muted">Wird auf diesem Handy gemerkt – damit klar ist, wer gemeldet hat.</p>
<label for="mRoom">Wo?</label><select id="mRoom"></select>
<label for="mText">Was ist los?</label><textarea id="mText" maxlength="300" placeholder="z. B. Wasserhahn tropft"></textarea>
<div class="row" style="margin-top:.8rem"><input type="checkbox" id="mUrg"><label for="mUrg" style="margin:0">dringend</label></div>
<label for="mPhoto">Foto (freiwillig)</label><input type="file" id="mPhoto" accept="image/*" capture="environment"><img class="prev" id="mPrev" alt="">
<button class="pri" id="mSend">An den Rechner senden</button></div>
<div class="card hide" id="cZ"><h2>Zähler ablesen</h2>
<label for="zMeter">Welcher Zähler?</label><select id="zMeter"></select><p class="muted" id="zLast"></p>
<p class="muted">Tipp: Ins Feld „Zählerstand“ länger drücken – dort bietet das iPhone je nach iOS-Version „Text aus Kamera“ an. Dann die Kamera auf den Zähler halten; die Ziffern erscheinen im Feld. Bitte vor dem Senden mit dem Zähler vergleichen.</p>
<label for="zVal">Zählerstand</label><input id="zVal" inputmode="decimal" placeholder="z. B. 12345,6">
<label for="zDate">Datum</label><input type="date" id="zDate">
<label for="zNote">Notiz (freiwillig)</label><input id="zNote" maxlength="200">
<label for="zPhoto">Foto vom Zähler (freiwillig)</label><input type="file" id="zPhoto" accept="image/*" capture="environment"><img class="prev" id="zPrev" alt="">
<button class="pri" id="zSend">An den Rechner senden</button></div>
<div class="card hide" id="cG"><h2>Geräte ansehen</h2>
<label for="gQ">Gerät suchen (Name, Nummer oder gescannter Code)</label><input id="gQ" autocomplete="off" placeholder="z. B. Bohrmaschine oder 0042"><div id="gList"></div><p class="muted">Nur zum Ansehen. Prüfungen und Plaketten ändert man am Rechner.</p></div>
<div class="card hide" id="cA"><h2>Maß eintragen</h2>
<p class="muted">Mit der Maßband-App oder einer anderen Mess-App messen, dann hier die Zahl eintippen. Diese Seite misst nicht selbst.</p>
<label for="aRoom">Wo?</label><select id="aRoom"></select>
<label for="aWhat">Was wurde gemessen?</label><input id="aWhat" maxlength="80" placeholder="z. B. Türbreite">
<label for="aVal">Maß</label><input id="aVal" inputmode="decimal" placeholder="z. B. 88,5">
<label for="aUnit">Einheit</label><select id="aUnit"><option value="cm">cm</option><option value="mm">mm</option><option value="m">m</option></select>
<label for="aPhoto">Foto (freiwillig)</label><input type="file" id="aPhoto" accept="image/*" capture="environment"><img class="prev" id="aPrev" alt="">
<button class="pri" id="aSend">An den Rechner senden</button></div>
<div class="card hide" id="cR"><h2>Rundgang</h2>
<label for="rArea">Bereich</label><select id="rArea"></select><p class="muted" id="rSum"></p><div id="rList"></div></div>
<p class="muted">Diese Seite kommt vom Rechner mit F.O.S im Hausnetz. Ohne Empfang (z. B. im Keller) merkt sie sich deine Meldungen auf diesem Handy und sendet sie, sobald der Rechner wieder erreichbar ist – die Seite dafür offen lassen oder später im WLAN noch einmal öffnen. Tipp: „Teilen → Zum Home-Bildschirm“.</p>
</main><script>
const base=location.pathname.replace(/\\/$/,'');const $=(id)=>document.getElementById(id);let ctx={rooms:[],meters:[]};
// QR-Aufkleber an einem Raum: der Link endet auf #raum=<Kennung> – dieser Raum wird vorgewählt
let wantDev=(location.hash.match(/geraet=([A-Za-z0-9_-]{1,60})/)||[])[1]||'';let want=(location.hash.match(/raum=([A-Za-z0-9_-]{1,60})/)||[])[1]||'';

// Geräte ansehen: Suche nach Name, Nummer oder Text eines gescannten Codes (z. B. FOS:inv:…); nur Anzeige
const deDate=(d)=>d?d.split('-').reverse().join('.'):'';
function devs(){const host=$('gList');host.innerHTML='';const raw=$('gQ').value.trim().toLowerCase();const code=(raw.match(/^fos:[a-z]+:(.+)$/)||[])[1]||raw;const all=ctx.assets||[];
const list=all.filter(a=>!code||(a.name+' '+a.code+' '+a.room+' '+a.id).toLowerCase().includes(code)).slice(0,30);
if(!all.length){const p=document.createElement('p');p.className='muted';p.textContent='Am Rechner sind noch keine Geräte angelegt.';host.append(p);return}
if(!list.length){const p=document.createElement('p');p.className='muted';p.textContent='Nichts gefunden.';host.append(p);return}
const t=today();list.forEach(a=>{const box=document.createElement('div');box.className='room';const h=document.createElement('h3');h.textContent=a.code+' · '+a.name;const s=document.createElement('div');s.className='sub';s.textContent=[a.kind,a.room].filter(Boolean).join(' · ');box.append(h,s);
const p=document.createElement('p');if(a.checkDate){p.textContent=(a.checkType==='kalibrierung'?'Kalibriert':'Geprüft')+' am '+deDate(a.checkDate)+(a.checkBy?' von '+a.checkBy:'')+(a.checkResult==='nicht'?' – NICHT bestanden':a.checkResult==='bestanden'?' – bestanden':' – Ergebnis nicht angegeben')+(a.checkText?'. '+a.checkText:'')}else p.textContent='Keine dokumentierte Prüfung am Rechner.';box.append(p);
const n=document.createElement('p');if(a.nextDue){const over=a.nextDue<t;n.textContent='Nächste Prüfung: '+deDate(a.nextDue)+(over?' – überfällig':'');if(over||a.checkResult==='nicht')n.style.color='var(--bad)'}else n.textContent=a.checkDate?'Keine nächste Prüfung eingetragen.':'';if(n.textContent)box.append(n);host.append(box)})}

// Tafel-Modus (#tafel): nur lesen, aktualisiert sich selbst – z. B. ein iPad an der Wand
const tafel=/tafel/.test(location.hash);
function board(){document.querySelector('.tabs').classList.add('hide');['cM','cR','cZ','cG','cA'].forEach(x=>$(x).classList.add('hide'));const b=$('board');b.classList.remove('hide');b.innerHTML='';
const t=today(),soon=new Date(Date.now()+30*864e5),soonIso=soon.getFullYear()+'-'+String(soon.getMonth()+1).padStart(2,'0')+'-'+String(soon.getDate()).padStart(2,'0');
const card=(title,lines,bad)=>{const c=document.createElement('div');c.className='card';const h=document.createElement('h2');h.textContent=title;c.append(h);if(!lines.length){const p=document.createElement('p');p.className='muted';p.textContent='Nichts offen.';c.append(p)}lines.slice(0,12).forEach(x=>{const p=document.createElement('p');p.style.fontSize='1.25rem';p.textContent=x;if(bad)p.style.color='var(--bad)';c.append(p)});if(lines.length>12){const p=document.createElement('p');p.className='muted';p.textContent='… und '+(lines.length-12)+' weitere';c.append(p)}b.append(c)};
const rn=id=>{const r=(ctx.rooms||[]).find(x=>x.id===id);return r?r.name:'Raum'};
const hd=document.createElement('p');hd.className='muted';hd.textContent='Stand '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr – nur zum Ansehen, aktualisiert sich selbst';b.append(hd);
card('Offene Mängel ('+(ctx.defects||[]).length+')',(ctx.defects||[]).slice().sort((a,c)=>(c.urgent?1:0)-(a.urgent?1:0)).map(d=>(d.urgent?'DRINGEND · ':'')+rn(d.roomId)+': '+d.title),false);
const as=ctx.assets||[];card('Prüfung überfällig oder nicht bestanden',as.filter(a=>(a.nextDue&&a.nextDue<t)||a.checkResult==='nicht').map(a=>a.code+' · '+a.name+(a.checkResult==='nicht'?' – nicht bestanden':' – fällig seit '+deDate(a.nextDue))),true);
card('Prüfung in den nächsten 30 Tagen',as.filter(a=>a.nextDue&&a.nextDue>=t&&a.nextDue<=soonIso).sort((a,c)=>a.nextDue<c.nextDue?-1:1).map(a=>deDate(a.nextDue)+' · '+a.code+' · '+a.name),false)}
function say(t,c){$('msg').className=c||'';$('msg').textContent=t}
try{$('mWho').value=localStorage.getItem('fosName')||''}catch(e){}
function tab(k){['M','R','Z','G','A'].forEach(x=>{$('c'+x).classList.toggle('hide',x!==k);$('t'+x).classList.toggle('on',x===k)});say('');if(k==='R')round();if(k==='G')devs()}
$('tM').onclick=()=>tab('M');$('tR').onclick=()=>tab('R');$('tZ').onclick=()=>tab('Z');$('tG').onclick=()=>tab('G');$('tA').onclick=()=>tab('A');$('gQ').oninput=devs;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const num=(v)=>v==null?'':String(v).replace('.',',');
function fill(sel,items,label,empty){sel.innerHTML='';if(!items.length){const o=document.createElement('option');o.value='';o.textContent=empty;sel.append(o);return}
const groups={};items.forEach(i=>{(groups[i.area||'']=groups[i.area||'']||[]).push(i)});
Object.keys(groups).forEach(g=>{const host=g?document.createElement('optgroup'):sel;if(g){host.label=g;sel.append(host)}groups[g].forEach(i=>{const o=document.createElement('option');o.value=i.id;o.textContent=label(i);host.append(o)})})}
function last(){const m=ctx.meters.find(x=>x.id===$('zMeter').value);$('zLast').textContent=m?(m.last!=null?'Letzter Stand: '+num(m.last)+' '+m.unit+(m.lastDate?' am '+m.lastDate.split('-').reverse().join('.'):''):'Noch kein Stand eingetragen. Einheit: '+m.unit):''}
function show(){overlay();const keep=$('mRoom').value,keepZ=$('zMeter').value,keepA=$('aRoom').value;fill($('mRoom'),ctx.rooms||[],i=>i.name,'Am Rechner sind noch keine Räume angelegt');if(keep&&(ctx.rooms||[]).some(r=>r.id===keep))$('mRoom').value=keep;
if(wantDev){const wd=(ctx.assets||[]).find(a=>a.id===wantDev);if(wd){$('gQ').value=wd.id;wantDev='';tab('G')}}
if(want){const wr=(ctx.rooms||[]).find(r=>r.id===want);if(wr){$('mRoom').value=want;want='';tab('M');say('Meldung für: '+wr.name,'ok')}}
fill($('aRoom'),ctx.rooms||[],i=>i.name,'Am Rechner sind noch keine Räume angelegt');if(keepA&&(ctx.rooms||[]).some(r=>r.id===keepA))$('aRoom').value=keepA;
fill($('zMeter'),ctx.meters||[],i=>i.name+(i.number?' ('+i.number+')':''),'Am Rechner sind noch keine Zähler angelegt');if(keepZ&&(ctx.meters||[]).some(m=>m.id===keepZ))$('zMeter').value=keepZ;last();areas();if(!$('cR').classList.contains('hide'))round()}
async function load(){try{const r=await fetch(base+'/ctx',{cache:'no-store'});ctx=await r.json();if(!ctx.ready){say('Der Rechner ist noch nicht bereit – F.O.S dort öffnen.','err')}else{try{localStorage.setItem('fosCtx',JSON.stringify(ctx))}catch(e){}}show();if(tafel)board();flush()}
catch(e){if(!(ctx.rooms||[]).length&&!(ctx.meters||[]).length){try{ctx=JSON.parse(localStorage.getItem('fosCtx')||'null')||ctx}catch(x){}show()}
if(!ctx.ready)say('Rechner nicht erreichbar. Läuft F.O.S dort, und ist dieses Handy im selben WLAN?','err')}}
$('zMeter').onchange=last;$('zDate').value=today();
const dm=(iso)=>{if(!iso)return'noch nie angesehen';const d=new Date(iso);return'angesehen am '+d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})+(d.toDateString()===new Date().toDateString()?' (heute)':'')};
function areas(){const sel=$('rArea'),cur=sel.value;const list=[...new Set((ctx.rooms||[]).map(r=>r.area||''))];sel.innerHTML='';const all=document.createElement('option');all.value='*';all.textContent='Alle Bereiche';sel.append(all);list.forEach(a=>{const o=document.createElement('option');o.value=a;o.textContent=a||'ohne Bereich';sel.append(o)});if(cur&&[...sel.options].some(o=>o.value===cur))sel.value=cur}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
function round(){const host=$('rList');host.innerHTML='';const a=$('rArea').value||'*';const rooms=(ctx.rooms||[]).filter(r=>a==='*'||(r.area||'')===a);const defs=ctx.defects||[];
const todayN=rooms.filter(r=>r.lastCheck&&new Date(r.lastCheck).toDateString()===new Date().toDateString()).length;$('rSum').textContent=rooms.length?todayN+' von '+rooms.length+' heute angesehen':'Am Rechner sind noch keine Räume angelegt.';
rooms.forEach(r=>{const box=el('div','room');box.append(el('h3','',r.name));box.append(el('div','sub',dm(r.lastCheck)));
defs.filter(d=>d.roomId===r.id).forEach(d=>{const row=el('div','def');const t=el('span',d.urgent?'urg':'',(d.urgent?'Dringend: ':'')+d.title);const b=el('button','','Erledigt');b.onclick=()=>send('erledigt',{roomId:r.id,taskId:d.taskId},b,()=>{ctx.defects=(ctx.defects||[]).filter(x=>x.taskId!==d.taskId);row.classList.add('done');b.remove()});row.append(t,b);box.append(row)});
const acts=el('div','acts');const ok=el('button','pri','Angesehen ✓');ok.onclick=()=>send('geprueft',{roomId:r.id},ok,()=>{r.lastCheck=new Date().toISOString();round()});
const neu=el('button','','Mangel melden');neu.onclick=()=>{$('mRoom').value=r.id;tab('M');$('mText').focus()};acts.append(ok,neu);box.append(acts);host.append(box)})}
$('rArea').onchange=round;
function shrink(file){return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const k=Math.min(1,1600/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);res(c.toDataURL('image/jpeg',0.8))};img.onerror=()=>rej(new Error('Bild nicht lesbar'));img.src=URL.createObjectURL(file)})}
const pics={m:'',z:'',a:''};
async function pick(k,inp,prev){pics[k]='';prev.style.display='none';const f=inp.files&&inp.files[0];if(!f)return;try{pics[k]=await shrink(f);prev.src=pics[k];prev.style.display='block'}catch(e){say('Das Foto ließ sich nicht verarbeiten.','err')}}
$('mPhoto').onchange=()=>pick('m',$('mPhoto'),$('mPrev'));$('zPhoto').onchange=()=>pick('z',$('zPhoto'),$('zPrev'));$('aPhoto').onchange=()=>pick('a',$('aPhoto'),$('aPrev'));
const newCid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
let q=[],fails=[],dbp=null,kept=true,flushing=false;
try{fails=JSON.parse(localStorage.getItem('fosFails')||'[]')}catch(e){fails=[]}
function db(){return dbp=dbp||new Promise((res,rej)=>{try{const r=indexedDB.open('fos-handy',1);r.onupgradeneeded=()=>r.result.createObjectStore('q',{keyPath:'cid'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}})}
async function qLoad(){try{const d=await db();q=await new Promise((res,rej)=>{const r=d.transaction('q').objectStore('q').getAll();r.onsuccess=()=>res(r.result||[]);r.onerror=()=>rej(r.error)});q.sort((a,b)=>a.at-b.at)}catch(e){kept=false}bar()}
async function qPut(it){q.push(it);try{const d=await db();await new Promise((res,rej)=>{const t=d.transaction('q','readwrite');t.objectStore('q').put(it);t.oncomplete=res;t.onerror=()=>rej(t.error)})}catch(e){kept=false}bar()}
async function qDel(c){q=q.filter(x=>x.cid!==c);try{const d=await db();d.transaction('q','readwrite').objectStore('q').delete(c)}catch(e){}bar()}
function bar(){$('bar').classList.toggle('hide',!q.length);$('barT').textContent=q.length+(q.length===1?' Meldung wartet':' Meldungen warten')+' auf Empfang'+(kept?'':' – diese Seite nicht schließen');
$('fail').classList.toggle('hide',!fails.length);$('failL').innerHTML='';fails.forEach(f=>{const p=document.createElement('p');p.textContent=f;$('failL').append(p)})}
$('failOk').onclick=()=>{fails=[];try{localStorage.removeItem('fosFails')}catch(e){}bar()};
function label(what,b){const room=(ctx.rooms||[]).find(r=>r.id===b.roomId),rn=room?room.name:'Raum';if(what==='mangel')return'Mangel in '+rn+': '+b.title;if(what==='geprueft')return'Angesehen: '+rn;if(what==='mass')return'Maß in '+rn+': '+b.what+' '+num(b.value)+' '+b.unit;
if(what==='erledigt'){const d=(ctx.defects||[]).find(x=>x.taskId===b.taskId);return'Erledigt in '+rn+(d?': '+d.title:'')}const m=(ctx.meters||[]).find(x=>x.id===b.meterId);return'Zählerstand '+(m?m.name:'')+': '+num(b.value)}
async function post(what,body){const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),12000);try{const r=await fetch(base+'/'+what,{method:'POST',headers:{'X-FOS':'1','Content-Type':'application/json'},body:JSON.stringify(body),signal:ac.signal});if(r.status===429)return{wait:true};return await r.json()}finally{clearTimeout(tm)}}
async function send(what,body,btn,after){btn.disabled=true;say('Sende …');body.cid=newCid();body.at=Date.now();const lab=label(what,body);let j=null;
try{j=await post(what,body)}catch(e){j=null}
try{if(j&&j.error){say(j.error,'err')}else if(j&&j.ok){say('Am Rechner angekommen ✓','ok');after()}else{await qPut({cid:body.cid,at:body.at,what,body,label:lab});say('Kein Empfang – gemerkt. Wird von selbst gesendet, sobald der Rechner wieder erreichbar ist.','ok');after()}}finally{btn.disabled=false}}
async function flush(){if(flushing||!q.length)return;flushing=true;let sent=0;try{for(const it of q.slice()){let j;try{j=await post(it.what,it.body)}catch(e){break}if(!j||j.wait)break;
if(j.error){fails.push(it.label+' – '+j.error);try{localStorage.setItem('fosFails',JSON.stringify(fails.slice(-30)))}catch(e){}}else sent++;await qDel(it.cid)}
if(sent){say(sent+(sent===1?' gemerkte Meldung ist':' gemerkte Meldungen sind')+' am Rechner angekommen ✓','ok')}if(!q.length&&sent)setTimeout(load,1500)}finally{flushing=false;bar()}}
$('barB').onclick=flush;window.addEventListener('online',flush);document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='hidden')flush()});setInterval(flush,20000);
/* was noch wartet, zeigt die Seite schon als erledigt an */
function overlay(){q.forEach(it=>{const b=it.body;if(it.what==='geprueft'){const r=(ctx.rooms||[]).find(x=>x.id===b.roomId);if(r)r.lastCheck=new Date(it.at).toISOString()}
if(it.what==='erledigt')ctx.defects=(ctx.defects||[]).filter(d=>d.taskId!==b.taskId);if(it.what==='zaehler'){const m=(ctx.meters||[]).find(x=>x.id===b.meterId);if(m&&(m.last==null||b.value>m.last)){m.last=b.value;m.lastDate=b.date}}})}
$('mSend').onclick=()=>{const t=$('mText').value.trim(),who=$('mWho').value.trim();if(!who){$('mWho').focus();return say('Bitte oben deinen Namen eintragen.','err')}try{localStorage.setItem('fosName',who)}catch(e){}if(!$('mRoom').value)return say('Bitte einen Raum wählen.','err');if(!t)return say('Bitte kurz beschreiben, was los ist.','err');
send('mangel',{roomId:$('mRoom').value,title:t,urgent:$('mUrg').checked,by:who,photo:pics.m},$('mSend'),()=>{$('mText').value='';$('mUrg').checked=false;$('mPhoto').value='';pics.m='';$('mPrev').style.display='none'})};
$('aSend').onclick=()=>{const who=($('mWho').value||'').trim();if(!$('aRoom').value)return say('Bitte einen Raum wählen.','err');const w=$('aWhat').value.trim();if(!w)return say('Bitte eintragen, was gemessen wurde.','err');const v=Number($('aVal').value.replace(/\\s/g,'').replace(',','.'));if(!Number.isFinite(v)||v<=0)return say('Bitte das Maß als Zahl eingeben.','err');
send('mass',{roomId:$('aRoom').value,what:w,value:v,unit:$('aUnit').value,by:who,photo:pics.a},$('aSend'),()=>{$('aWhat').value='';$('aVal').value='';$('aPhoto').value='';pics.a='';$('aPrev').style.display='none'})};
$('zSend').onclick=()=>{const m=ctx.meters.find(x=>x.id===$('zMeter').value);if(!m)return say('Bitte einen Zähler wählen.','err');const v=Number($('zVal').value.replace(/\\s/g,'').replace(',','.'));
if(!$('zVal').value.trim()||!isFinite(v)||v<0)return say('Bitte den Zählerstand als Zahl eingeben.','err');if(m.last!=null&&v<m.last)return say('Der Wert ist kleiner als der letzte Stand ('+num(m.last)+'). Zählerwechsel bitte am Rechner eintragen.','err');
send('zaehler',{meterId:m.id,value:v,date:$('zDate').value||today(),note:$('zNote').value.trim(),photo:pics.z},$('zSend'),()=>{m.last=v;m.lastDate=$('zDate').value||today();$('zVal').value='';$('zNote').value='';$('zPhoto').value='';pics.z='';$('zPrev').style.display='none';last()})};
qLoad().then(load);setInterval(()=>{if(document.visibilityState!=='hidden'&&!q.length)load()},60000);
</script></body></html>`;
}

/** Eingang auf der Festplatte: eine JSON-Datei je Meldung (Foto als eigene Datei), damit nichts verloren geht, wenn die App gerade nicht zuhört */
function createInbox(dir) {
  const ensure = () => fs.mkdirSync(dir, { recursive: true });
  let seq = 0; // hält die Reihenfolge auch bei zwei Meldungen in derselben Millisekunde
  const files = () => { try { return fs.readdirSync(dir).filter((f) => /^[0-9]{13}-[0-9a-f]{8}\.json$/.test(f)).sort(); } catch { return []; } };
  return {
    count: () => files().length,
    add(item, photo) {
      ensure();
      const id = `${String(item.at).padStart(13, '0')}-${(seq++ & 0xffff).toString(16).padStart(4, '0')}${randomBytes(2).toString('hex')}`;
      if (photo) fs.writeFileSync(path.join(dir, `${id}.jpg`), photo);
      const tmp = path.join(dir, `${id}.teil`);
      fs.writeFileSync(tmp, JSON.stringify({ ...item, id, hasPhoto: !!photo }));
      fs.renameSync(tmp, path.join(dir, `${id}.json`));
      return id;
    },
    /** älteste zuerst, Foto als base64 */
    list(max = 20) {
      return files().slice(0, max).flatMap((f) => {
        try {
          const it = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
          const pic = path.join(dir, `${it.id}.jpg`);
          return [{ ...it, photo: it.hasPhoto && fs.existsSync(pic) ? fs.readFileSync(pic).toString('base64') : '' }];
        } catch { return []; }
      });
    },
    remove(id) {
      if (!/^[0-9]{13}-[0-9a-f]{8}$/.test(String(id))) return false;
      for (const ext of ['json', 'jpg']) { try { fs.unlinkSync(path.join(dir, `${id}.${ext}`)); } catch { /* schon weg */ } }
      return true;
    },
  };
}

/** data:image/jpeg;base64,… → Buffer; leer = kein Foto; wirft bei allem anderen */
function photoBuffer(v) {
  if (v === undefined || v === null || v === '') return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(v));
  if (!m) throw new Error('Das Foto hat ein unbekanntes Format.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('Das Foto ist kein JPEG.');
  if (buf.length > MAX_PHOTO) throw new Error('Das Foto ist zu groß.');
  return buf;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > MAX_BODY) { reject(new Error('zu groß')); try { req.destroy(); } catch { /* zu */ } } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * getContext(): { ready, rooms: [{id,name,area,lastCheck}], defects: [{roomId,taskId,title,urgent}], meters: [{id,name,number,unit,last,lastDate}] } – von der App geliefert.
 * inbox: createInbox(...). onItem(): Hinweis an die App, dass etwas im Eingang liegt.
 * body (nur Tests): Funktion, die den Anfragetext liefert.
 */
function createPhone({ token, getContext, inbox, onItem = () => {}, now = () => Date.now(), body = readBody }) {
  let stamps = [];
  // Kennungen bereits angenommener Meldungen: Kommt dieselbe noch einmal (Antwort ging im Funkloch verloren), wird sie nicht doppelt eingetragen
  const seen = new Set();
  const send = (res, status, data, type = 'application/json; charset=utf-8') => {
    res.writeHead(status, { ...HEADERS, 'Content-Type': type, ...(type.startsWith('text/html') ? { 'Content-Security-Policy': CSP } : {}) });
    res.end(typeof data === 'string' ? data : JSON.stringify(data));
  };
  const ctx = () => { const c = getContext() || {}; return { ready: !!c.ready, rooms: Array.isArray(c.rooms) ? c.rooms : [], meters: Array.isArray(c.meters) ? c.meters : [], defects: Array.isArray(c.defects) ? c.defects : [], assets: Array.isArray(c.assets) ? c.assets : [] }; };
  async function handler(req, res) {
    try {
      if (!PRIVATE(req.socket && req.socket.remoteAddress)) return send(res, 403, { error: 'Nur aus dem Hausnetz.' });
      const url = new URL(req.url || '/', 'http://x');
      const m = /^\/h\/([0-9a-f]+)(?:\/(ctx|mangel|zaehler|erledigt|geprueft|mass))?\/?$/.exec(url.pathname);
      if (!m || !sameToken(m[1], token)) return send(res, 404, { error: 'Nicht gefunden.' });
      const what = m[2] || '';
      if (!what) return req.method === 'GET' ? send(res, 200, page(), 'text/html; charset=utf-8') : send(res, 405, { error: 'Nicht erlaubt.' });
      if (what === 'ctx') return req.method === 'GET' ? send(res, 200, ctx()) : send(res, 405, { error: 'Nicht erlaubt.' });
      if (req.method !== 'POST' || req.headers['x-fos'] !== '1') return send(res, 405, { error: 'Nicht erlaubt.' });
      const t = now();
      stamps = stamps.filter((s) => t - s < 60_000);
      if (stamps.length >= PER_MINUTE) return send(res, 429, { error: 'Zu viele Meldungen in kurzer Zeit – bitte kurz warten.' });
      if (inbox.count() >= MAX_INBOX) return send(res, 200, { error: 'Der Eingang am Rechner ist voll. Bitte F.O.S am Rechner öffnen.' });
      let o;
      try { o = JSON.parse(await body(req)); } catch { return send(res, 200, { error: 'Die Meldung kam unvollständig an (Foto zu groß?).' }); }
      if (!o || typeof o !== 'object') return send(res, 200, { error: 'Ungültige Meldung.' });
      const cid = typeof o.cid === 'string' && CID.test(o.cid) ? o.cid : '';
      if (cid && seen.has(cid)) return send(res, 200, { ok: true, dup: true });
      // Zeit vom Handy übernehmen, wenn die Meldung nachgereicht wird – aber nie aus der Zukunft und nicht beliebig alt
      const at = typeof o.at === 'number' && Number.isFinite(o.at) && o.at <= t && t - o.at <= MAX_AGE ? Math.floor(o.at) : t;
      const c = ctx();
      if (!c.ready) return send(res, 200, { error: 'Der Rechner ist noch nicht bereit – F.O.S dort öffnen.' });
      let photo;
      try { photo = photoBuffer(o.photo); } catch (e) { return send(res, 200, { error: e.message }); }
      let item;
      if (what === 'mangel') {
        const title = String(o.title || '').trim().slice(0, 300);
        if (!ID.test(String(o.roomId)) || !c.rooms.some((r) => r.id === o.roomId)) return send(res, 200, { error: 'Diesen Raum gibt es am Rechner nicht (mehr). Seite neu laden.' });
        if (!title) return send(res, 200, { error: 'Bitte kurz beschreiben, was los ist.' });
        // Name der meldenden Person (freiwillig vom Handy, nur Text, kein Konto)
        const by = typeof o.by === 'string' ? o.by.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '';
        item = { type: 'mangel', at, roomId: o.roomId, title, urgent: o.urgent === true, ...(by ? { by } : {}) };
      } else if (what === 'mass') {
        // Ein am Handy (z. B. mit der Maßband-App) gemessenes Maß, von Hand eingetippt – wird dem Raum als Notiz angehängt
        if (!ID.test(String(o.roomId)) || !c.rooms.some((r) => r.id === o.roomId)) return send(res, 200, { error: 'Diesen Raum gibt es am Rechner nicht (mehr). Seite neu laden.' });
        const what2 = String(o.what || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 80);
        const value = typeof o.value === 'number' ? o.value : NaN;
        if (!what2) return send(res, 200, { error: 'Bitte kurz eintragen, was gemessen wurde (z. B. Türbreite).' });
        if (!Number.isFinite(value) || value <= 0 || value > 1e7) return send(res, 200, { error: 'Bitte das Maß als Zahl größer 0 eingeben.' });
        if (!['mm', 'cm', 'm'].includes(o.unit)) return send(res, 200, { error: 'Bitte die Einheit wählen (mm, cm oder m).' });
        const by = typeof o.by === 'string' ? o.by.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40) : '';
        item = { type: 'mass', at, roomId: o.roomId, what: what2, value, unit: o.unit, ...(by ? { by } : {}) };
      } else if (what === 'erledigt') {
        if (!ID.test(String(o.roomId)) || !ID.test(String(o.taskId)) || !c.defects.some((d) => d.roomId === o.roomId && d.taskId === o.taskId)) return send(res, 200, { error: 'Diesen Mangel gibt es am Rechner nicht (mehr) oder er ist schon erledigt.' });
        item = { type: 'erledigt', at, roomId: o.roomId, taskId: o.taskId };
        photo = null;
      } else if (what === 'geprueft') {
        if (!ID.test(String(o.roomId)) || !c.rooms.some((r) => r.id === o.roomId)) return send(res, 200, { error: 'Diesen Raum gibt es am Rechner nicht (mehr). Seite neu laden.' });
        item = { type: 'geprueft', at, roomId: o.roomId };
        photo = null;
      } else {
        const meter = ID.test(String(o.meterId)) ? c.meters.find((x) => x.id === o.meterId) : undefined;
        if (!meter) return send(res, 200, { error: 'Diesen Zähler gibt es am Rechner nicht (mehr). Seite neu laden.' });
        const value = typeof o.value === 'number' ? o.value : NaN;
        if (!Number.isFinite(value) || value < 0 || value > 1e12) return send(res, 200, { error: 'Bitte den Zählerstand als Zahl eingeben.' });
        if (typeof meter.last === 'number' && value < meter.last) return send(res, 200, { error: 'Der Wert ist kleiner als der letzte Stand. Zählerwechsel bitte am Rechner eintragen.' });
        if (!ISO_DATE.test(String(o.date)) || Number.isNaN(Date.parse(o.date))) return send(res, 200, { error: 'Bitte ein gültiges Datum wählen.' });
        if (Date.parse(o.date) > t + 36 * 3600 * 1000) return send(res, 200, { error: 'Das Datum liegt in der Zukunft.' });
        item = { type: 'zaehler', at, meterId: o.meterId, value, date: o.date, note: String(o.note || '').trim().slice(0, 200) };
      }
      stamps.push(t);
      const id = inbox.add(item, photo);
      if (cid) { seen.add(cid); if (seen.size > 2000) seen.delete(seen.values().next().value); }
      try { onItem(id); } catch { /* App hört gerade nicht zu – der Eingang bleibt liegen */ }
      return send(res, 200, { ok: true });
    } catch {
      try { send(res, 500, { error: 'Fehler am Rechner – nicht gespeichert.' }); } catch { /* Verbindung zu */ }
    }
  }
  return { handler, server: () => http.createServer((req, res) => { void handler(req, res); }) };
}

/** Einstellungen der Handy-Erfassung in einer eigenen Datei */
function createPhoneConfig(file) {
  const read = () => { try { const c = JSON.parse(fs.readFileSync(file, 'utf8')); return c && typeof c === 'object' ? c : {}; } catch { return {}; } };
  const get = () => { const r = read(); return { enabled: !!r.enabled, port: isPort(Number(r.port)) ? Number(r.port) : PHONE_PORT, token: typeof r.token === 'string' && /^[0-9a-f]{32}$/.test(r.token) ? r.token : '' }; };
  return {
    get,
    save(v) {
      const cur = get();
      const port = v.port === undefined || v.port === null || v.port === '' ? cur.port : Number(v.port);
      if (!isPort(port)) throw new Error('Der Anschluss (Port) muss eine ganze Zahl von 1024 bis 65535 sein.');
      const token = v.newToken || !cur.token ? randomBytes(16).toString('hex') : cur.token;
      const next = { enabled: !!v.enabled, port, token };
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(next, null, 2));
      return next;
    },
  };
}

module.exports = { createPhone, createInbox, createPhoneConfig, photoBuffer, page, PHONE_PORT };
