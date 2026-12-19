// Europa 2027 — app de viagem (roteiro, mapa, navegação a pé, gastos)
import { firebaseConfig, ALLOWED } from './config.js';
import { drawCover } from './cover.js';

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CATS = { turismo: 'Passeio', comida: 'Comida', viagem: 'Voo / trem / barco', desloc: 'Deslocamento', hotel: 'Hotel', livre: 'Livre / espera' };
const CATC = { turismo: '#ff5a3c', comida: '#1f9d55', viagem: '#2f6bff', desloc: '#e0a800', hotel: '#7a7f93', livre: '#b7a98c' };
const GC = { Comida: '#1f9d55', Transporte: '#2f6bff', Passeios: '#ff5a3c', Hospedagem: '#7a7f93', Compras: '#e0a800', Outros: '#b7a98c' };
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const S = { days: [], gastos: [], recargas: [], cfg: { chfEur: 1.06, eurBrl: 6.4 }, sel: null, view: 'roteiro', user: null };

const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => ymd(new Date());
const nowHM = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };
const ddmm = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
const fmt = (n, c = 'EUR') => (n < 0 ? '−' : '') + (c === 'BRL' ? 'R$ ' : c === 'CHF' ? 'CHF ' : '€ ') + Math.abs(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hasLL = i => typeof i?.lat === 'number' && typeof i?.lng === 'number';
const R = x => x * Math.PI / 180;
const hav = (a, b) => { const dl = R(b.lat - a.lat), dn = R(b.lng - a.lng); const s = Math.sin(dl / 2) ** 2 + Math.cos(R(a.lat)) * Math.cos(R(b.lat)) * Math.sin(dn / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
const km = d => d < 1 ? Math.round(d * 100) * 10 + ' m' : d.toLocaleString('pt-BR', { maximumFractionDigits: d < 10 ? 1 : 0 }) + ' km';
const mins = m => m < 60 ? Math.max(1, Math.round(m)) + ' min' : Math.floor(m / 60) + 'h' + String(Math.round(m % 60)).padStart(2, '0');
const sorted = d => [...(d?.items || [])].sort((a, b) => a.h.localeCompare(b.h));
let toastT;
const toast = m => { const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500); };

/* ---------------- Dados (Firebase ou modo local) ---------------- */
const Store = {
  mode: 'local', fs: null, db: null, subs: [],
  async init() {
    if (!firebaseConfig) return;
    const [{ initializeApp }, auth, fs] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    const app = initializeApp(firebaseConfig);
    this.auth = auth; this.A = auth.getAuth(app); this.A.languageCode = 'pt';
    this.fs = fs;
    this.db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    this.mode = 'firebase';
  },
  onUser(cb) {
    if (this.mode === 'local') return cb({ email: 'modo local', displayName: 'Modo local (sem Firebase)' });
    this.auth.onAuthStateChanged(this.A, cb);
  },
  async login() {
    const p = new this.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { await this.auth.signInWithPopup(this.A, p); }
    catch (e) { if (/popup/.test(e.code || '')) await this.auth.signInWithRedirect(this.A, p); else throw e; }
  },
  logout() { return this.mode === 'local' ? null : this.auth.signOut(this.A); },
  watch(col, cb) {
    if (this.mode === 'local') { cb(local.get(col)); return; }
    const { collection, onSnapshot } = this.fs;
    this.subs.push(onSnapshot(collection(this.db, col), { includeMetadataChanges: true }, s => {
      $('syncState').textContent = s.metadata.hasPendingWrites ? 'Alterações aguardando internet para sincronizar.' : s.metadata.fromCache ? 'Sem internet — mostrando dados guardados no aparelho.' : 'Tudo sincronizado.';
      cb(s.docs.map(d => ({ ...d.data(), id: d.id })));
    }, e => toast('Erro ao ler ' + col + ': ' + e.message)));
  },
  watchDoc(path, cb) {
    if (this.mode === 'local') { cb(local.get('config')[0] || null); return; }
    const { doc, onSnapshot } = this.fs;
    this.subs.push(onSnapshot(doc(this.db, path), s => cb(s.exists() ? s.data() : null), () => {}));
  },
  async set(col, id, data) {
    if (this.mode === 'local') return local.put(col, id, data);
    const { doc, setDoc } = this.fs;
    setDoc(doc(this.db, col, id), data).catch(e => toast('Não salvou: ' + e.message)); // offline: fica na fila e sincroniza depois
  },
  async del(col, id) {
    if (this.mode === 'local') return local.del(col, id);
    const { doc, deleteDoc } = this.fs;
    deleteDoc(doc(this.db, col, id)).catch(e => toast('Não excluiu: ' + e.message));
  },
  async batchSet(col, rows) {
    if (this.mode === 'local') { rows.forEach(r => local.put(col, r.id, r)); return; }
    const { doc, writeBatch } = this.fs;
    for (let i = 0; i < rows.length; i += 400) {
      const b = writeBatch(this.db);
      rows.slice(i, i + 400).forEach(r => { const { id, ...d } = r; b.set(doc(this.db, col, id), d); });
      await b.commit();
    }
  },
};
const local = {
  k: c => 'eu27-local-' + c,
  get(c) { try { return JSON.parse(localStorage.getItem(this.k(c)) || '[]'); } catch { return []; } },
  put(c, id, d) { const a = this.get(c).filter(x => x.id !== id); a.push({ ...d, id }); localStorage.setItem(this.k(c), JSON.stringify(a)); },
  del(c, id) { localStorage.setItem(this.k(c), JSON.stringify(this.get(c).filter(x => x.id !== id))); },
};
const reloadLocal = () => { if (Store.mode !== 'local') return; S.days = local.get('dias').sort((a, b) => a.date.localeCompare(b.date)); S.gastos = local.get('gastos'); S.recargas = local.get('recargas'); };

function saveDay(day) { Store.set('dias', day.date, { date: day.date, title: day.title, city: day.city, items: day.items.map(({ _n, ...x }) => x) }); reloadLocal(); renderAll(); }

/* ---------------- Interface geral ---------------- */
function show(v) {
  S.view = v;
  for (const b of document.querySelectorAll('.tabbar button')) b.setAttribute('aria-selected', b.dataset.v === v);
  for (const x of ['geral', 'roteiro', 'mapa', 'gastos', 'mais']) $('v-' + x).hidden = x !== v;
  $('topTitle').textContent = { geral: 'Roteiro geral', roteiro: 'Roteiro', mapa: 'Mapa', gastos: 'Gastos', mais: 'Mais' }[v];
  if (v === 'geral') drawGeral();
  $('days').style.display = v === 'roteiro' || v === 'mapa' ? '' : 'none';
  document.body.classList.toggle('mapmode', v === 'mapa');
  if (v === 'mapa') Map_.open();
  if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
}
document.querySelectorAll('.tabbar button').forEach(b => b.onclick = () => show(b.dataset.v));

function drawTop() {
  const t = today(), f = S.days[0]?.date, l = S.days.at(-1)?.date;
  let c = '';
  if (f && t < f) c = Math.round((pd(f) - pd(t)) / 864e5) + ' dias para embarcar';
  else if (f && t <= l) c = 'Dia ' + (Math.round((pd(t) - pd(f)) / 864e5) + 1) + ' de ' + S.days.length;
  $('chipCount').textContent = c;
  const rec = S.recargas.length;
  $('chipSaldo').textContent = rec ? 'C6 ' + fmt(saldo()) : '';
  $('topSub').textContent = 'Europa 2027' + (S.user?.displayName ? ' · ' + S.user.displayName.split(' ')[0] : '');
}

function drawDays() {
  const t = today();
  $('days').innerHTML = S.days.map(d => { const dt = pd(d.date); return `<button aria-pressed="${d.date === S.sel}" class="${d.date === t ? 'today' : ''}" data-d="${d.date}"><b>${ddmm(d.date)} ${WD[dt.getDay()]}</b><span>${esc(d.city)}</span></button>`; }).join('');
  $('days').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
$('days').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; S.sel = b.dataset.d; drawDays(); drawDay(); if (S.view === 'mapa') Map_.drawDay(true); };

const curDay = () => S.days.find(d => d.date === S.sel);
function nextItem(day) { // próxima atividade com local, pelo relógio (só no dia de hoje)
  const its = sorted(day).filter(hasLL);
  if (day.date !== today()) return null;
  const hm = nowHM();
  return its.find(i => i.h >= hm && !i.ok) || null;
}

function drawDay() {
  const day = curDay(); if (!day) { $('tl').innerHTML = '<li>Sem dados ainda. Importe o roteiro em “Mais”.</li>'; return; }
  const dt = pd(day.date), n = Math.round((dt - pd(S.days[0].date)) / 864e5) + 1;
  $('dsub').textContent = `Dia ${n} · ${WD[dt.getDay()]}, ${ddmm(day.date)} · ${day.city}`;
  $('dtitle').textContent = day.title;
  const its = sorted(day);
  const hm = nowHM(), isToday = day.date === today();
  let cur = -1; if (isToday) its.forEach((x, i) => { if (x.h <= hm) cur = i; });
  let num = 0, prev = null, html = '';
  its.forEach((it, i) => {
    if (hasLL(it)) {
      num++; it._n = num;
      if (prev && !(prev.lat === it.lat && prev.lng === it.lng)) {
        const d = hav(prev, it) * 1.3;
        html += `<li class="leg">${d <= 2.5 ? `🚶 ${km(d)} · ~${mins(d / 4.8 * 60)} a pé` : d <= 40 ? `🚇 ${km(d)} · transporte público ou táxi` : `🚆 ${km(d / 1.3)} em linha reta`}</li>`;
      }
      prev = it;
    }
    const nx = its[i + 1], fim = it.f || (nx && nx.h > it.h ? nx.h : '');
    html += `<li class="${it.ok ? 'done' : ''} ${i === cur ? 'now' : ''}" style="--c:var(--${it.c || 'livre'})"><span class="hr">${esc(it.h)}</span><i class="dot"></i>
      <div class="row"><input type="checkbox" class="chk" data-ok="${esc(it.id)}" ${it.ok ? 'checked' : ''} aria-label="Feito"><div>
      <div class="tt">${hasLL(it) ? `<span class="num">${it._n}</span>` : ''}${esc(it.t)}</div>
      <div class="meta">${esc(CATS[it.c] || '')}${fim ? ` · ${esc(it.h)}–${esc(fim)}` : ''}</div>
      ${it.nota ? `<div class="nota">${esc(it.nota)}</div>` : ''}
      ${hasLL(it) ? `<div class="acts2"><button class="pill" data-map="${esc(it.id)}">⌖ Mapa</button><button class="pill go" data-go="${esc(it.id)}">▶ Ir</button></div>` : ''}</div>
      <button class="ic" data-ed="${esc(it.id)}" aria-label="Editar">✎</button></div></li>`;
  });
  $('tl').innerHTML = html || '<li>Nenhuma atividade. Use “+ Atividade”.</li>';
  const nx = nextItem(day);
  $('nextcard').hidden = !nx;
  if (nx) $('nextcard').innerHTML = `<div><small>Próxima parada · ${esc(nx.h)}</small><b>${esc(nx.t)}</b></div><button class="btn blue" data-go="${esc(nx.id)}">▶ Ir agora</button>`;
}

$('tl').addEventListener('change', e => { const id = e.target.dataset.ok; if (!id) return; const day = curDay(); const it = day.items.find(i => i.id === id); it.ok = e.target.checked; saveDay(day); });
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { const it = curDay().items.find(i => i.id === g.dataset.go); Nav.ask(it); return; }
  const m = e.target.closest('[data-map]'); if (m) { const it = curDay().items.find(i => i.id === m.dataset.map); show('mapa'); Map_.focus(it); return; }
  const ed = e.target.closest('[data-ed]'); if (ed) openItem(ed.dataset.ed);
});


/* ---------------- Roteiro geral (onde estaremos + deslocamentos) ---------------- */
const BASE = { Girona: 'Barcelona', Como: 'Milão', Blausee: 'Zermatt' }; // bate-voltas ficam dentro da cidade-base
const CTRY = { Barcelona: ['#e0a800', 'Espanha'], Girona: ['#e0a800', 'Espanha'], 'Florença': ['#1f9d55', 'Itália'], 'Milão': ['#1f9d55', 'Itália'], Como: ['#1f9d55', 'Itália'], Zermatt: ['#da291c', 'Suíça'], Blausee: ['#da291c', 'Suíça'], Genebra: ['#da291c', 'Suíça'], Zurique: ['#da291c', 'Suíça'], Dublin: ['#169b62', 'Irlanda'], Brasil: ['#1f3bb3', 'Brasil'] };
const isMove = i => i.c === 'viagem' || (i.c === 'desloc' && /aeroporto|esta[cç][aã]o|rodovi/i.test(i.t));
const moveIcon = t => /voo|avi[aã]o|aeroporto|barajas|guarulhos|confins|el prat/i.test(t) ? '✈' : /barco|ferry/i.test(t) ? '⛴' : /trem|cercan|metr/i.test(t) ? '🚆' : '🚗';
function stays2() {
  const out = [];
  S.days.forEach((d, k) => {
    let base = BASE[d.city] || d.city;
    if (d.city === 'Brasil') base = k === 0 ? 'Brasil·ida' : 'Brasil·volta';
    const l = out.at(-1);
    if (l && l.base === base) l.days.push(d); else out.push({ base, days: [d] });
  });
  return out;
}
function drawGeral() {
  if (!S.days.length) { $('gtl').innerHTML = '<li class="note">Sem roteiro ainda.</li>'; return; }
  const t = today(), blocks = stays2();
  const nCities = new Set(blocks.map(b => b.base).filter(b => !b.startsWith('Brasil'))).size;
  $('gintro').textContent = `${ddmm(S.days[0].date)} a ${ddmm(S.days.at(-1).date)} · ${nCities} bases · toque num bloco para ver os dias.`;
  $('gtl').innerHTML = blocks.map(b => {
    const first = b.days[0].date, last = b.days.at(-1).date, isBr = b.base.startsWith('Brasil');
    const name = isBr ? (b.base.endsWith('ida') ? 'Saída do Brasil' : 'Volta para casa') : b.base;
    const [col, pais] = CTRY[isBr ? 'Brasil' : b.base] || ['#7a7f93', ''];
    const now = t >= first && t <= last, past = t > last;
    const hotelIt = b.days.flatMap(d => d.items).find(i => i.c === 'hotel' && /check-?in/i.test(i.t) && /\s[—–]\s/.test(i.t));
    const hotel = hotelIt ? hotelIt.t.split(/\s[—–]\s/).pop() : '';
    const sides = [...new Set(b.days.map(d => d.city).filter(c => BASE[c]))];
    const wd = s => WD[pd(s).getDay()];
    const moves = b.days.flatMap(d => sorted(d).filter(isMove).map(i => ({ d, i })));
    return `<li class="gst${now ? ' now' : ''}${past ? ' past' : ''}" style="--c:${col}">
      <span class="pin">${isBr ? '✈' : esc(b.base[0])}</span>
      <div class="gcard" data-goday="${esc(first)}">
        <h3>${esc(name)}${now ? '<span class="gnow">agora</span>' : ''}<small>${esc(pais)}</small></h3>
        <div class="gdates">${ddmm(first)} ${wd(first)}${first !== last ? ` → ${ddmm(last)} ${wd(last)}` : ''} · ${b.days.length} ${b.days.length > 1 ? 'dias' : 'dia'}</div>
        ${isBr ? '' : `<div class="ghotel">🏨 ${hotel ? esc(hotel) : 'Hotel a definir'}${sides.length ? ` · bate-volta: ${sides.map(esc).join(', ')}` : ''}</div>`}
        ${moves.length ? `<ul class="gmv">${moves.map(({ d, i }) => `<li class="${BASE[d.city] ? 'side' : ''}" data-goday="${esc(d.date)}"><span class="t">${esc(i.h)}${i.f ? `–${esc(i.f)}` : ''}<small>${ddmm(d.date)} ${wd(d.date)}</small></span><span class="d"><b>${moveIcon(i.t)} ${esc(i.t)}</b>${i.nota ? `<span>${esc(i.nota)}</span>` : ''}</span></li>`).join('')}</ul>` : ''}
      </div></li>`;
  }).join('');
  if (!drawGeral.done) { drawGeral.done = true; $('gtl').querySelector('.now')?.scrollIntoView({ block: 'center' }); }
}
$('gtl').onclick = e => { const el = e.target.closest('[data-goday]'); if (!el) return; S.sel = el.dataset.goday; show('roteiro'); drawDays(); drawDay(); };

/* --- editar atividade --- */
let editing = null;
function parseLL(s) { s = (s || '').trim(); if (!s) return null; const m = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || s.match(/[?&](?:q|query|destination|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || s.match(/^(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)$/); return m ? { lat: +m[1], lng: +m[2] } : 'bad'; }
function openItem(id) {
  const day = curDay(); if (!day) return; const it = id ? day.items.find(i => i.id === id) : { h: '', t: '', c: 'turismo' }; editing = { day, it, isNew: !id };
  $('fititle').textContent = id ? 'Editar atividade' : 'Nova atividade — ' + ddmm(day.date);
  $('fh').value = it.h || ''; $('ff').value = it.f || ''; $('ft').value = it.t || ''; $('fc').value = it.c || 'turismo'; $('fn').value = it.nota || ''; $('fl').value = hasLL(it) ? it.lat + ', ' + it.lng : ''; $('fdel').hidden = !id;
  $('dlg').showModal();
}
$('additem').onclick = () => openItem(null);
$('fcancel').onclick = () => $('dlg').close();
$('fl').oninput = () => $('fl').setCustomValidity('');
$('fi').onsubmit = e => {
  e.preventDefault(); const { day, it, isNew } = editing; const ll = parseLL($('fl').value);
  if (ll === 'bad') { $('fl').setCustomValidity('Não reconheci — cole um link do Google Maps com @lat,lng ou digite "lat, lng"'); $('fl').reportValidity(); return; }
  Object.assign(it, { h: $('fh').value, t: $('ft').value.trim(), c: $('fc').value });
  const f = $('ff').value, n = $('fn').value.trim(); if (f) it.f = f; else delete it.f; if (n) it.nota = n; else delete it.nota;
  if (ll) { it.lat = ll.lat; it.lng = ll.lng; } else { delete it.lat; delete it.lng; }
  if (isNew) { it.id = 'i' + uid(); it.ok = false; day.items.push(it); }
  $('dlg').close(); saveDay(day);
};
$('fdel').onclick = () => { const { day, it } = editing; day.items = day.items.filter(i => i !== it); $('dlg').close(); saveDay(day); };

/* ---------------- Mapa ---------------- */
const STYLE = matchMedia('(prefers-color-scheme: dark)').matches ? 'https://tiles.openfreemap.org/styles/dark' : 'https://tiles.openfreemap.org/styles/liberty';
const Map_ = {
  m: null, markers: [], me: null, watch: null, pos: null, follow: false,
  open() {
    const hh = document.querySelector('.top').offsetHeight;
    $('v-mapa').style.top = (document.body.classList.contains('navmode') ? 0 : hh) + 'px';
    if (!this.m) {
      if (!window.maplibregl) { $('map').innerHTML = '<p style="padding:20px">Mapa indisponível sem internet na primeira vez.</p>'; return; }
      this.m = new maplibregl.Map({ container: 'map', style: STYLE, center: [2.17, 41.387], zoom: 12, attributionControl: { compact: true } });
      this.m.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
      this.m.on('load', () => { this.ready = true; this.drawDay(true); });
      this.m.on('dragstart', () => { if (Nav.on) Nav.follow = false; });
    } else { this.m.resize(); this.drawDay(false); }
  },
  clear() { this.markers.forEach(m => m.remove()); this.markers = []; for (const id of ['dayline', 'route', 'navroute']) { if (this.m.getLayer(id)) this.m.removeLayer(id); if (this.m.getSource(id)) this.m.removeSource(id); } $('legs').hidden = true; },
  line(id, coords, color, width, dash) {
    const src = { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } };
    if (this.m.getSource(id)) { this.m.getSource(id).setData(src.data); return; }
    this.m.addSource(id, src);
    this.m.addLayer({ id, type: 'line', source: id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...(dash ? { 'line-dasharray': dash } : {}), 'line-opacity': .9 } });
  },
  dayPoints() {
    const day = curDay(); if (!day) return [];
    drawDay(); // garante numeração
    const pts = []; sorted(day).forEach(it => { if (hasLL(it)) { const l = pts.at(-1); if (l && l.lat === it.lat && l.lng === it.lng) l.its.push(it); else pts.push({ lat: it.lat, lng: it.lng, its: [it] }); } });
    return pts;
  },
  drawDay(fit) {
    if (!this.m || !this.ready || Nav.on) return;
    this.clear();
    const pts = this.dayPoints(); if (!pts.length) return;
    // enquadra o "miolo" do dia (ignora aeroporto/outra cidade a mais de 25 km)
    const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const c = { lat: med(pts.map(p => p.lat)), lng: med(pts.map(p => p.lng)) };
    const core = pts.filter(p => hav(p, c) <= 25);
    const use = core.length > 1 ? core : pts;
    this.line('dayline', use.map(p => [p.lng, p.lat]), '#14161f', 2.5, [1.5, 2]);
    pts.forEach(p => {
      const it = p.its[0], el = document.createElement('div');
      el.className = 'pin'; el.style.setProperty('--c', CATC[it.c] || '#888'); el.textContent = p.its.map(x => x._n).join('·');
      const pop = new maplibregl.Popup({ offset: 18 }).setHTML(p.its.map(x => `<b>${esc(x.h)} · ${esc(x.t)}</b>`).join('<br>') + `<div style="margin-top:8px"><button class="btn blue" style="min-height:36px;padding:6px 12px" data-go="${esc(it.id)}">▶ Ir até aqui</button></div>`);
      this.markers.push(new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).setPopup(pop).addTo(this.m));
    });
    if (fit) {
      if (use.length === 1) this.m.jumpTo({ center: [use[0].lng, use[0].lat], zoom: 14 });
      else { const b = new maplibregl.LngLatBounds(); use.forEach(p => b.extend([p.lng, p.lat])); this.m.fitBounds(b, { padding: { top: 60, bottom: 200, left: 50, right: 50 }, maxZoom: 16, duration: 0 }); }
    }
  },
  focus(it) { const go = () => { this.drawDay(false); this.m.flyTo({ center: [it.lng, it.lat], zoom: 16 }); }; if (this.ready) go(); else this.m?.once('load', go); },
  async routeDay() {
    const pts = this.dayPoints(); const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
    const c = { lat: med(pts.map(p => p.lat)), lng: med(pts.map(p => p.lng)) };
    const use = pts.filter(p => hav(p, c) <= 25);
    if (use.length < 2) return toast('Poucos pontos com local neste dia.');
    $('btnRotaDia').textContent = 'Calculando…';
    try {
      const r = await route(use.map(p => ({ lat: p.lat, lng: p.lng })));
      this.line('route', r.coords, '#2f6bff', 6);
      if (this.m.getLayer('dayline')) this.m.setLayoutProperty('dayline', 'visibility', 'none');
      $('legs').innerHTML = r.legs.map((l, i) => `<div><span>${use[i].its.at(-1)._n} → ${use[i + 1].its[0]._n} · ${esc(use[i + 1].its[0].t)}</span><b>${km(l.km)} · ${mins(l.min)}</b></div>`).join('') + `<div><span>Total a pé</span><b>${km(r.km)} · ${mins(r.min)}</b></div>`;
      $('legs').hidden = false;
    } catch (e) { toast('Não consegui calcular a rota agora (sem internet?).'); }
    $('btnRotaDia').textContent = 'Rota a pé do dia';
  },
  startGPS(cb) {
    if (!navigator.geolocation) return toast('Este aparelho não informa a localização.');
    if (this.watch != null) { if (cb) this.cbs.add(cb); return; }
    this.cbs = new Set(cb ? [cb] : []);
    this.watch = navigator.geolocation.watchPosition(p => {
      this.pos = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, head: p.coords.heading };
      this.setMe(this.pos);
      this.cbs.forEach(f => f(this.pos));
    }, e => toast(e.code === 1 ? 'Permita o acesso à localização nas configurações do navegador.' : 'Não consegui pegar sua localização.'), { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
  },
  setMe(pos) {
    if (!this.m) return;
    if (!this.me) { const el = document.createElement('div'); el.className = 'me'; this.me = new maplibregl.Marker({ element: el }).setLngLat([pos.lng, pos.lat]).addTo(this.m); }
    else this.me.setLngLat([pos.lng, pos.lat]);
  },
  stopGPS() { if (this.watch != null) navigator.geolocation.clearWatch(this.watch); this.watch = null; this.me?.remove(); this.me = null; },
};
$('btnRotaDia').onclick = () => Map_.routeDay();
$('btnLoc').onclick = () => {
  const on = $('btnLoc').getAttribute('aria-pressed') !== 'true';
  $('btnLoc').setAttribute('aria-pressed', on);
  if (on) Map_.startGPS(function first(p) { Map_.m?.flyTo({ center: [p.lng, p.lat], zoom: 16 }); Map_.cbs.delete(first); });
  else if (!Nav.on) Map_.stopGPS();
};

/* --- roteamento a pé (Valhalla / OpenStreetMap, gratuito) --- */
function decode6(s) { let i = 0, lat = 0, lng = 0; const out = []; while (i < s.length) { for (const k of [0, 1]) { let b, sh = 0, r = 0; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lng += d; else lat += d; } out.push([lng / 1e6, lat / 1e6]); } return out; }
async function route(locs, costing = 'pedestrian') {
  const q = { locations: locs.map(l => ({ lat: l.lat, lon: l.lng })), costing, directions_options: { language: 'pt-BR', units: 'kilometers' } };
  const r = await fetch('https://valhalla1.openstreetmap.de/route?json=' + encodeURIComponent(JSON.stringify(q)));
  if (!r.ok) throw new Error('rota ' + r.status);
  const j = await r.json();
  const legs = j.trip.legs.map(l => ({ km: l.summary.length, min: l.summary.time / 60, shape: decode6(l.shape), man: l.maneuvers }));
  return { legs, coords: legs.flatMap(l => l.shape), km: j.trip.summary.length, min: j.trip.summary.time / 60 };
}

/* ---------------- Navegação (tipo Waze, a pé) ---------------- */
const ARROWS = { 0: '↑', 1: '⚑', 2: '⚑', 3: '⚑', 4: '⚑', 5: '⚑', 6: '⚑', 7: '↑', 8: '↑', 9: '↗', 10: '↱', 11: '↱', 12: '↶', 13: '↶', 14: '↰', 15: '↰', 16: '↖', 17: '↑', 18: '↗', 19: '↖', 20: '↗', 21: '↖', 22: '↑', 23: '↗', 24: '↖', 25: '↑', 26: '⟳', 27: '⟳' };
const Nav = {
  on: false, dest: null, r: null, step: 0, voice: true, follow: true, lastReroute: 0, spoken: new Set(), wake: null,
  async start(it, mode = 'pedestrian') {
    this.mode = mode;
    if (!hasLL(it)) return;
    this.on = true; this.dest = it; this.step = 0; this.spoken.clear(); this.follow = true; this.r = null; this.announced = false; this.far = false; $('navHint').hidden = true;
    document.body.classList.add('navmode'); $('nav').hidden = false; $('mapbar').hidden = true; $('legs').hidden = true;
    $('navInstr').textContent = 'Procurando sua localização…'; $('navDist').textContent = it.t; $('navLeft').textContent = '—'; $('navEta').textContent = '';
    $('navGmaps').href = `https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}&travelmode=${mode === 'auto' ? 'driving' : 'walking'}`;
    $('navMode').textContent = mode === 'auto' ? '🚗' : '🚶';
    $('navWaze').href = `https://waze.com/ul?ll=${it.lat},${it.lng}&navigate=yes`;
    Map_.open();
    const wait = () => new Promise(ok => { if (Map_.ready) ok(); else Map_.m.once('load', ok); });
    await wait();
    Map_.clear();
    const el = document.createElement('div'); el.className = 'pin'; el.style.setProperty('--c', CATC[it.c] || '#ff5a3c'); el.textContent = '★';
    Map_.markers.push(new maplibregl.Marker({ element: el }).setLngLat([it.lng, it.lat]).addTo(Map_.m));
    try { this.wake = await navigator.wakeLock?.request('screen'); } catch { }
    Map_.startGPS(this.tick);
  },
  stop() {
    this.on = false; this.r = null; window.speechSynthesis?.cancel();
    document.body.classList.remove('navmode'); $('nav').hidden = true; $('mapbar').hidden = false;
    try { this.wake?.release(); } catch { } this.wake = null;
    Map_.cbs?.delete(this.tick);
    if ($('btnLoc').getAttribute('aria-pressed') !== 'true') Map_.stopGPS();
    Map_.open(); Map_.drawDay(true);
  },
  say(t) { if (!this.voice || !t) return; speak(t); },
  async reroute(p) {
    this.lastReroute = Date.now();
    try {
      const r = await route([p, this.dest], this.mode);
      this.r = { coords: r.coords, man: r.legs[0].man, km: r.km, min: r.min };
      $('navHint').hidden = false; $('navHint').textContent = this.mode === 'auto' ? '🚗 De carro. Para trânsito em tempo real, use o Waze.' : '🚶 A pé';
      this.step = 0; this.spoken.clear();
      Map_.line('navroute', r.coords, '#2f6bff', 7);
      if (!this.announced) { this.say(this.r.man[0]?.verbal_pre_transition_instruction || this.r.man[0]?.instruction); this.announced = true; }
    } catch { $('navInstr').textContent = 'Sem rota (internet?) — siga pela seta'; this.r = null; }
  },
  tick: null,
};
Nav.tick = async p => {
  if (!Nav.on) return;
  const d = Nav.dest, left = hav(p, d);
  if (left < 0.025) { $('navInstr').textContent = 'Você chegou!'; $('navDist').textContent = d.t; $('navArrow').textContent = '★'; $('navLeft').textContent = '0 m'; if (!Nav.spoken.has('fim')) { Nav.spoken.add('fim'); Nav.say('Você chegou: ' + d.t); } return; }
  if (left > 300) {
    $('navArrow').textContent = '✈'; $('navInstr').textContent = 'Você está a ' + km(left) + ' daqui';
    $('navDist').textContent = d.t; $('navLeft').textContent = km(left); $('navEta').textContent = 'A navegação começa quando você estiver na cidade.';
    if (Nav.follow) { Nav.follow = false; Map_.m.flyTo({ center: [d.lng, d.lat], zoom: 15 }); }
    return;
  }
  if (!Nav.r && Date.now() - Nav.lastReroute > 8000) await Nav.reroute(p);
  if (Nav.r) {
    // ponto da rota mais próximo → saber em que passo estamos e se saímos da rota
    let best = 1e9, bi = 0; Nav.r.coords.forEach((c, i) => { const x = hav(p, { lat: c[1], lng: c[0] }); if (x < best) { best = x; bi = i; } });
    if (best > (Nav.mode === 'auto' ? 0.08 : 0.04) && Date.now() - Nav.lastReroute > 10000) { $('navInstr').textContent = 'Recalculando…'; Nav.announced = true; await Nav.reroute(p); return; }
    const man = Nav.r.man; let k = 0; man.forEach((m, i) => { if (m.begin_shape_index <= bi) k = i; });
    const nxt = man[k + 1] || man[k];
    const tc = Nav.r.coords[nxt.begin_shape_index] || [d.lng, d.lat];
    const toTurn = hav(p, { lat: tc[1], lng: tc[0] });
    $('navArrow').textContent = ARROWS[nxt.type] || '↑';
    $('navInstr').textContent = nxt.instruction;
    $('navDist').textContent = 'em ' + km(toTurn);
    if (toTurn < (Nav.mode === 'auto' ? 0.25 : 0.035) && !Nav.spoken.has(k + 1)) { Nav.spoken.add(k + 1); Nav.say(nxt.verbal_pre_transition_instruction || nxt.instruction); }
    // distância restante pela rota
    let rest = 0; for (let i = bi; i < Nav.r.coords.length - 1; i++) rest += hav({ lat: Nav.r.coords[i][1], lng: Nav.r.coords[i][0] }, { lat: Nav.r.coords[i + 1][1], lng: Nav.r.coords[i + 1][0] });
    const mn = Nav.r.km ? rest * Nav.r.min / Nav.r.km : rest / 4.8 * 60, eta = new Date(Date.now() + mn * 6e4);
    $('navLeft').textContent = km(rest) + ' · ' + mins(mn);
    const atraso = d.h && eta.toTimeString().slice(0, 5) > d.h && curDay()?.date === today();
    $('navEta').textContent = 'chegada ~' + eta.toTimeString().slice(0, 5) + (d.h ? ` · atividade às ${d.h}${atraso ? ' — vai atrasar' : ''}` : '');
  } else {
    $('navLeft').textContent = km(left) + ' em linha reta';
  }
  if (Nav.follow) Map_.m.easeTo({ center: [p.lng, p.lat], zoom: Nav.mode === 'auto' ? 15.5 : 17, bearing: p.head ?? Map_.m.getBearing(), duration: 600 });
};
$('navStop').onclick = () => Nav.stop();
$('navMode').onclick = () => {
  Nav.mode = Nav.mode === 'auto' ? 'pedestrian' : 'auto';
  $('navMode').textContent = Nav.mode === 'auto' ? '🚗' : '🚶';
  const d = Nav.dest; $('navGmaps').href = `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}&travelmode=${Nav.mode === 'auto' ? 'driving' : 'walking'}`;
  Nav.r = null; Nav.lastReroute = 0; Nav.announced = false; Nav.spoken.clear();
  $('navInstr').textContent = 'Recalculando…'; if (Map_.pos) Nav.tick(Map_.pos);
};

/* --- escolher a forma de deslocamento antes de navegar --- */
Nav.ask = it => {
  if (!hasLL(it)) return;
  $('modeDest').textContent = 'Até: ' + it.t;
  $('mTransit').href = `https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}&travelmode=transit`;
  $('mWaze').href = `https://waze.com/ul?ll=${it.lat},${it.lng}&navigate=yes`;
  // estimativa a partir da última posição conhecida ou da atividade anterior do dia
  const its = sorted(curDay()).filter(hasLL), k = its.findIndex(i => i.id === it.id);
  const from = Map_.pos || its.slice(0, Math.max(k, 0)).reverse().find(i => !(i.lat === it.lat && i.lng === it.lng));
  const d = from ? hav(from, it) * 1.3 : null;
  $('mPe').textContent = d != null && d < 300 ? `~${km(d)} · ${mins(d / 4.8 * 60)}` : '';
  $('mAu').textContent = d != null && d < 300 ? `~${km(d)} · ${mins(d / 30 * 60 + 3)}` : '';
  document.querySelectorAll('#modeDlg .opt').forEach(b => b.classList.toggle('rec', d != null && b.dataset.mode === (d > 3 ? 'auto' : 'pedestrian')));
  $('modeDlg').showModal();
};
document.querySelectorAll('#modeDlg [data-mode]').forEach(b => b.onclick = () => { const it = Nav.pendingIt; $('modeDlg').close(); show('mapa'); Nav.start(it, b.dataset.mode); });
$('mTransit').onclick = $('mWaze').onclick = () => $('modeDlg').close();
$('mCancel').onclick = () => $('modeDlg').close();
{ const ask = Nav.ask; Nav.ask = it => { Nav.pendingIt = it; ask(it); }; }

/* --- voz da navegação (escolhida por aparelho) --- */
let VOICES = [], VOICE = null;
const isBR = v => /pt[-_]BR/i.test(v.lang);
function loadVoices() {
  if (!window.speechSynthesis) { $('voiceNote').textContent = 'Este navegador não tem voz.'; $('voiceSel').disabled = $('voiceTest').disabled = true; return; }
  VOICES = speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)).sort((a, b) => isBR(b) - isBR(a) || /natural|online/i.test(b.name) - /natural|online/i.test(a.name) || a.name.localeCompare(b.name));
  let saved = ''; try { saved = localStorage.getItem('eu27-voice') || ''; } catch { }
  VOICE = VOICES.find(v => v.voiceURI === saved) || VOICES.find(v => isBR(v) && /francisca|antonio|thalita|natural/i.test(v.name)) || VOICES.find(v => isBR(v) && /google|luciana|felipe|maria|daniel|brasil|brazil/i.test(v.name)) || VOICES.find(isBR) || VOICES[0] || null;
  $('voiceSel').innerHTML = VOICES.map(v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} — ${isBR(v) ? 'Brasil' : /PT$/i.test(v.lang) ? 'Portugal' : esc(v.lang)}</option>`).join('') || '<option>Nenhuma voz em português</option>';
  if (VOICE) $('voiceSel').value = VOICE.voiceURI;
  $('voiceNote').textContent = !VOICES.length ? 'Nenhuma voz em português instalada. Instale "Português (Brasil)" nas configurações de idioma/voz do aparelho.'
    : !VOICES.some(isBR) ? 'Este navegador só tem vozes de Portugal. No PC, abra o app no Edge (vozes Francisca e Antonio, bem naturais) ou no Chrome (Google português do Brasil) — o Brave não traz essas vozes. No celular: Android → Configurações › Idioma › Saída de texto para voz › Google › Português (Brasil); iPhone → Ajustes › Acessibilidade › Conteúdo Falado › Vozes › Português (Brasil).'
    : VOICES.length + ' vozes em português encontradas.';
}
function speak(t) {
  if (!window.speechSynthesis || !t) return;
  const u = new SpeechSynthesisUtterance(t);
  if (VOICE) { u.voice = VOICE; u.lang = VOICE.lang; } else u.lang = 'pt-BR';
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
if (window.speechSynthesis) { loadVoices(); speechSynthesis.addEventListener?.('voiceschanged', loadVoices); }
$('voiceSel').onchange = () => { VOICE = VOICES.find(v => v.voiceURI === $('voiceSel').value) || VOICE; try { localStorage.setItem('eu27-voice', VOICE?.voiceURI || ''); } catch { } speak('Vire à direita na próxima rua.'); };
$('voiceTest').onclick = () => speak('Em cem metros, vire à esquerda na Rambla de Catalunya.');
$('navVoice').onclick = () => { Nav.voice = !Nav.voice; $('navVoice').setAttribute('aria-pressed', Nav.voice); $('navVoice').textContent = Nav.voice ? '🔊' : '🔇'; };

/* ---------------- Gastos (sempre em €; por pessoa, com divisão) ---------------- */
const P2 = ['Thiago', 'Tais'];
const num = s => { s = String(s ?? '').trim().replace(/\s/g, ''); if (!s) return 0; if (/,\d{1,2}$/.test(s) || (s.includes(',') && !s.includes('.'))) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = parseFloat(s); return isNaN(n) ? 0 : n; };
const brn = n => (+n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const valOf = g => g.moeda && g.moeda !== 'EUR' ? (g.moeda === 'CHF' ? (g.eur ? +g.eur : +g.valor * S.cfg.chfEur) : 0) : +g.valor || 0; // registros antigos
const quemOf = g => g.quem || 'Thiago';
const meioOf = g => /dinheiro/i.test(g.meio || '') ? 'Dinheiro' : 'Cartão';
const share = (g, p) => {
  if (quemOf(g) === p) return valOf(g);
  if (quemOf(g) !== 'Dividido') return 0;
  const s = g.split; if (!s) return valOf(g) / 2;
  return s.modo === 'val' ? +s[p] || 0 : valOf(g) * (+s[p] || 0) / 100;
};
const eurOf = g => valOf(g);
const entradas = (p, tipo) => S.recargas.filter(r => (r.pessoa || 'Thiago') === p && (r.tipo || 'Cartão') === tipo);
const sumE = a => a.reduce((s, r) => s + (+r.eur || 0), 0), sumB = a => a.reduce((s, r) => s + (+r.brl || 0), 0);
const medio = p => { const a = entradas(p, 'Cartão'), e = sumE(a), b = sumB(a); return e && b ? b / e : S.cfg.eurBrl; };
function conta(p) {
  const ce = sumE(entradas(p, 'Cartão')), cb = sumB(entradas(p, 'Cartão'));
  const de = sumE(entradas(p, 'Dinheiro')), db = sumB(entradas(p, 'Dinheiro'));
  const sc = S.gastos.filter(g => meioOf(g) === 'Cartão').reduce((s, g) => s + share(g, p), 0);
  const sd = S.gastos.filter(g => meioOf(g) === 'Dinheiro').reduce((s, g) => s + share(g, p), 0);
  return { ce, cb, de, db, sc, sd, saldoC: ce - sc, saldoD: de - sd, medio: medio(p), medioD: de && db ? db / de : 0 };
}
const saldo = () => P2.reduce((s, p) => s + conta(p).saldoC, 0);
const rate = () => medio('Thiago');
const cityOf = date => S.days.find(d => d.date === date)?.city || 'Antes/depois';
const TIPOC = { 'Alimentação': '#1f9d55', Transporte: '#2f6bff', Turismo: '#ff5a3c', Compras: '#e0a800', Presente: '#c2366b', Hospedagem: '#7a7f93', Outros: '#b7a98c' };
const tipoOf = g => ({ Comida: 'Alimentação', Passeios: 'Turismo' }[g.cat] || g.cat || 'Outros');
function bars(el, by, colors) { const mx = Math.max(1, ...Object.values(by)); el.innerHTML = Object.keys(by).sort((a, b) => by[b] - by[a]).map(c => `<div style="--c:${colors?.[c] || '#2f6bff'}"><span>${esc(c)}</span><i style="width:${(by[c] / mx * 100).toFixed(1)}%"></i><em>${fmt(by[c])}</em></div>`).join('') || '<p class="note">Nada ainda.</p>'; }
function kv(c, p) {
  const cls = n => n < 0 ? 'neg' : 'pos';
  let o = `<span>Entrada no cartão</span><b>${fmt(c.ce)}</b><span>Pago em reais</span><b>${fmt(c.cb, 'BRL')}</b><span>Euro médio</span><b>R$ ${c.medio.toFixed(2).replace('.', ',')}</b>
    <span>Saída cartão</span><b class="neg">${fmt(-c.sc)}</b><span>Saldo cartão</span><b class="${cls(c.saldoC)}">${fmt(c.saldoC)}</b>`;
  if (c.de || c.sd) o += `<i class="sep"></i><span>Entrada dinheiro</span><b>${fmt(c.de)}</b><span>Saída dinheiro</span><b class="neg">${fmt(-c.sd)}</b><span>Saldo dinheiro</span><b class="${cls(c.saldoD)}">${fmt(c.saldoD)}</b>`;
  o += `<i class="sep"></i><span>Gasto total (≈ R$)</span><b>${fmt((c.sc + c.sd) * c.medio, 'BRL')}</b>`;
  return o;
}
function drawGastos() {
  const th = conta('Thiago'), ta = conta('Tais');
  $('g-th').textContent = fmt(th.saldoC); $('g-ta').textContent = fmt(ta.saldoC); $('g-tot').textContent = fmt(th.saldoC + ta.saldoC);
  $('g-cash').textContent = th.de || th.sd ? fmt(th.saldoD) : '—';
  $('kvTh').innerHTML = kv(th, 'Thiago'); $('kvTa').innerHTML = kv(ta, 'Tais');
  const bc = {}, bcity = {}; S.gastos.forEach(g => { const t = tipoOf(g); bc[t] = (bc[t] || 0) + valOf(g); const c = cityOf(g.data); bcity[c] = (bcity[c] || 0) + valOf(g); });
  bars($('gbars'), bc, TIPOC); bars($('gcity'), bcity);
  $('glist').innerHTML = [...S.gastos].sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.ts || 0) - (a.ts || 0)).map(g => {
    const q = quemOf(g);
    return `<li><span>${ddmm(g.data)}</span><span><span class="who ${q}">${q === 'Dividido' ? (g.split && g.split.modo === 'pct' && +g.split.Thiago !== 50 ? `${+g.split.Thiago}/${+g.split.Tais}` : g.split && g.split.modo === 'val' ? 'dividido' : '½ ½') : esc(q)}</span>${esc(g.desc)}<small>${esc(tipoOf(g))} · ${meioOf(g)}${q === 'Dividido' ? ` · Thiago ${fmt(share(g, 'Thiago'))} · Tais ${fmt(share(g, 'Tais'))}` : ''}${g.src === 'excel' ? ' · veio da planilha' : ''}</small></span><b>${fmt(valOf(g))}</b><button class="x" data-dg="${esc(g.id)}" aria-label="Excluir">✕</button></li>`;
  }).join('') || '<li class="note">Nenhum gasto lançado ainda.</li>';
  $('rlist').innerHTML = [...S.recargas].sort((a, b) => (a.data || '').localeCompare(b.data || '')).map(r => `<li><span>${ddmm(r.data)}</span><span><span class="who ${esc(r.pessoa || 'Thiago')}">${esc(r.pessoa || 'Thiago')}</span>${fmt(+r.eur)} · ${esc(r.tipo || 'Cartão')}<small>${r.brl ? fmt(+r.brl, 'BRL') + ' · R$ ' + (r.brl / r.eur).toFixed(2).replace('.', ',') + ' por €' : ''}${r.src === 'excel' ? ' · da planilha' : ''}</small></span><b></b><button class="x" data-dr="${esc(r.id)}" aria-label="Excluir">✕</button></li>`).join('') || '<li class="note">Nenhuma entrada ainda.</li>';
  $('xchf').value = S.cfg.chfEur; $('xbrl').value = S.cfg.eurBrl;
}
let quem = 'Thiago';
let sMode = 'pct';
function splitVals() { // devolve {modo, Thiago, Tais, ok, msg}
  const v = num($('gv').value), a = num($('sTh').value), b = num($('sTa').value);
  if (sMode === 'pct') { const ok = Math.abs(a + b - 100) < 0.01; return { modo: 'pct', Thiago: a, Tais: b, ok, msg: ok ? (v ? `Thiago ${fmt(v * a / 100)} · Tais ${fmt(v * b / 100)}` : '') : `As porcentagens somam ${a + b}% — precisam dar 100%.` }; }
  const ok = v > 0 && Math.abs(a + b - v) < 0.01; return { modo: 'val', Thiago: Math.round(a * 100) / 100, Tais: Math.round(b * 100) / 100, ok, msg: ok ? `${Math.round(a / v * 100)}% / ${Math.round(b / v * 100)}%` : `Os valores somam ${fmt(a + b)} — o gasto é ${fmt(v)}.` };
}
const splitNote = () => {
  $('gsplit').hidden = quem !== 'Dividido'; if (quem !== 'Dividido') return;
  $('sTu').textContent = $('sTau').textContent = sMode === 'pct' ? '%' : '€';
  const s = splitVals(); $('sNote').textContent = s.msg; $('sNote').classList.toggle('bad', !s.ok && !!s.msg);
};
const fill = (src, dst) => { const v = num($('gv').value), x = num($(src).value); const tot = sMode === 'pct' ? 100 : v; if (tot) $(dst).value = brn(Math.max(0, tot - x)).replace(/,00$/, ''); splitNote(); };
$('sTh').oninput = () => fill('sTh', 'sTa'); $('sTa').oninput = () => fill('sTa', 'sTh');
document.querySelectorAll('.seg2 [data-m]').forEach(b => b.onclick = () => {
  const v = num($('gv').value), a = num($('sTh').value), c = num($('sTa').value);
  if (b.dataset.m === sMode) return; sMode = b.dataset.m; document.querySelectorAll('.seg2 [data-m]').forEach(x => x.setAttribute('aria-pressed', x === b));
  if (sMode === 'val') { $('sTh').value = v ? brn(v * a / 100) : ''; $('sTa').value = v ? brn(v * c / 100) : ''; } else { $('sTh').value = v && a + c ? Math.round(a / (a + c) * 100) : 50; $('sTa').value = 100 - num($('sTh').value); }
  splitNote();
});
$('sq').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const pc = +b.dataset.p, v = num($('gv').value);
  if (sMode === 'pct') { $('sTh').value = pc; $('sTa').value = 100 - pc; } else { $('sTh').value = brn(v * pc / 100); $('sTa').value = brn(v - Math.round(v * pc) / 100); } splitNote(); };
$('gq').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; quem = b.dataset.q; $('gq').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('gp').disabled = false; splitNote(); };
$('gv').oninput = splitNote;
$('gdt').value = $('rd').value = today();
$('fg').onsubmit = e => {
  e.preventDefault();
  const v = num($('gv').value); if (!(v > 0)) { $('gv').setCustomValidity('Digite um valor maior que zero'); $('gv').reportValidity(); return; }
  const g = { valor: Math.round(v * 100) / 100, desc: $('gd').value.trim(), quem, cat: $('gc').value, meio: $('gp').value, data: $('gdt').value, ts: Date.now(), por: S.user?.email || '', exp: {} };
  if (quem === 'Dividido') { const s = splitVals(); if (!s.ok) { toast(s.msg || 'Confira a divisão'); return; } g.split = { modo: s.modo, Thiago: s.Thiago, Tais: s.Tais }; }
  Store.set('gastos', 'g' + uid(), g); if (Store.mode === 'local') { reloadLocal(); renderAll(); }
  $('gv').value = $('gd').value = ''; if (sMode === 'val') document.querySelector('.seg2 [data-m=pct]').click(); $('sTh').value = 50; $('sTa').value = 50; splitNote(); toast(quem === 'Dividido' ? `Dividido: Thiago ${fmt(share(g, 'Thiago'))} · Tais ${fmt(share(g, 'Tais'))}` : 'Gasto salvo'); $('gv').focus();
};
$('gv').oninput = () => { $('gv').setCustomValidity(''); if (quem === 'Dividido' && sMode === 'val') fill('sTh', 'sTa'); else splitNote(); };
// sugere o Tipo pela descrição (até a pessoa escolher manualmente)
let tipoManual = false;
const TIPO_RE = [[/uber|taxi|táxi|cabify|metr[oô]|trem|train|renfe|bus|ônibus|onibus|tram|bolt|ferry|barco|funic/i, 'Transporte'], [/pizza|gelato|caf[eé]|restaur|almo[cç]o|jantar|lanche|mercado|carrefour|lidl|agua|água|bar|pub|crepe|krispy|starbucks|burger|tapas|padaria/i, 'Alimentação'], [/zara|h&m|bershka|primark|penneys|nike|adidas|loja|outlet|roupa/i, 'Compras'], [/museu|ingresso|tour|zoo|est[aá]dio|camp nou|san siro|ticket|coliseu|bal[bv]ianello|gornergrat|glacier/i, 'Turismo'], [/presente|souvenir|lembran/i, 'Presente'], [/hotel|airbnb|taxa tur|city tax|hostel/i, 'Hospedagem']];
$('gd').addEventListener('input', () => { if (tipoManual) return; const t = TIPO_RE.find(([re]) => re.test($('gd').value)); if (t) $('gc').value = t[1]; });
$('gc').addEventListener('change', () => tipoManual = true);
$('fg').addEventListener('submit', () => { tipoManual = false; });
$('fr').onsubmit = e => {
  e.preventDefault(); const eur = num($('re').value); if (!(eur > 0)) return;
  Store.set('recargas', 'r' + uid(), { pessoa: $('rp').value, tipo: $('rt').value, eur, brl: num($('rb').value), data: $('rd').value, ts: Date.now() });
  if (Store.mode === 'local') { reloadLocal(); renderAll(); } $('re').value = $('rb').value = ''; toast('Entrada salva');
};
$('glist').onclick = e => { const id = e.target.dataset.dg; if (id) { Store.del('gastos', id); reloadLocal(); renderAll(); } };
$('rlist').onclick = e => { const id = e.target.dataset.dr; if (id) { Store.del('recargas', id); reloadLocal(); renderAll(); } };
$('fx').onchange = () => { S.cfg = { chfEur: num($('xchf').value) || S.cfg.chfEur, eurBrl: num($('xbrl').value) || S.cfg.eurBrl }; Store.set('config', 'geral', S.cfg); renderAll(); };

/* --- trazer da planilha "Cartão C6" --- */
let pendC6 = null;
$('impC6').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; $('impC6Msg').textContent = 'Lendo…'; $('impC6Ok').hidden = true; pendC6 = null;
  try {
    const X = await loadX(), wb = X.read(await f.arrayBuffer(), { cellDates: true });
    const name = wb.SheetNames.includes('2027') ? '2027' : wb.SheetNames.at(-1), ws = wb.Sheets[name];
    if (ws['!ref']) { const rg = X.utils.decode_range(ws['!ref']); rg.s.r = 0; rg.s.c = 0; ws['!ref'] = X.utils.encode_range(rg); } // conta linhas/colunas a partir de A1
    const A = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    const cell = (r, c) => A[r]?.[c];
    // entradas: rótulos na coluna B (índice 1), valores na C (índice 2)
    const ent = { Thiago: { Cartão: [], Dinheiro: [] }, Tais: { Cartão: [], Dinheiro: [] } };
    let sec = 'Cartão';
    for (let r = 0; r < Math.min(A.length, 60); r++) {
      const lab = String(cell(r, 1) || '').trim(); if (/^dinheiro/i.test(lab)) sec = 'Dinheiro';
      const m = lab.match(/^Entrada(?:\s*\((Thiago|Tais)\))?/i); if (!m) continue;
      const p = m[1] ? (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) : (sec === 'Dinheiro' ? (String(A.slice(0, r).reverse().find(x => /dinheiro/i.test(x[1] || ''))?.[1] || '').match(/Tais/i) ? 'Tais' : 'Thiago') : 'Thiago');
      const v = +cell(r, 2) || 0; ent[p][sec].push(v);
    }
    const rec = [];
    for (const p of P2) for (const t of ['Cartão', 'Dinheiro']) { const [eur, brl] = ent[p][t]; if (eur) rec.push({ id: `c6-${p}-${t}`.toLowerCase().replace('ã', 'a'), pessoa: p, tipo: t, eur: Math.round(eur * 100) / 100, brl: Math.round((brl || 0) * 100) / 100, data: today(), src: 'excel' }); }
    // tabelas: cabeçalho na linha com "Descrição"; blocos TAIS/THIAGO pela linha de cima
    const hr = A.findIndex(r => r.some(v => /^Descri/i.test(String(v)))); if (hr < 0) throw new Error('Não achei as tabelas (cabeçalho "Descrição").');
    const blocks = []; A[hr].forEach((v, c) => { if (/^Descri/i.test(String(v))) { let who = ''; for (let k = c; k >= 0 && !who; k--) { const t = String(A[hr - 1]?.[k] || ''); if (/tais/i.test(t)) who = 'Tais'; else if (/thiago/i.test(t)) who = 'Thiago'; } if (who) blocks.push({ who, c }); } });
    const col = (b, re) => { for (let k = b.c; k < b.c + 8; k++) if (re.test(String(A[hr][k] || '').trim())) return k; return -1; };
    const have = new Set(S.gastos.flatMap(g => P2.filter(p => share(g, p)).map(p => `${p}|${norm(g.desc)}|${g.data}|${share(g, p).toFixed(2)}`)));
    const novos = [];
    for (const b of blocks.filter((b, i, a) => a.findIndex(x => x.who === b.who) === i)) {
      const cV = col(b, /^Valor$/i), cD = col(b, /^Dia$/i), cT = col(b, /^Tipo$/i), cP = col(b, /^Pagamento$/i);
      for (let r = hr + 1; r < A.length; r++) {
        const desc = String(A[r][b.c] || '').trim(), v = +A[r][cV] || 0; if (!desc && !v) continue;
        const d = toD(A[r][cD]) || '';
        const k = `${b.who}|${norm(desc)}|${d}|${v.toFixed(2)}`; if (have.has(k)) continue;
        novos.push({ id: `x-${b.who}-${r + 1}`.toLowerCase(), valor: Math.round(v * 100) / 100, desc, quem: b.who, cat: cT >= 0 && A[r][cT] ? String(A[r][cT]) : 'Outros', meio: cP >= 0 && /dinheiro/i.test(A[r][cP]) ? 'Dinheiro' : 'Cartão', data: d, ts: Date.now(), src: 'excel', exp: { [b.who]: true } });
      }
    }
    pendC6 = { rec, novos };
    $('impC6Msg').textContent = `Aba ${name}: ${rec.map(r => `${r.pessoa} ${r.tipo.toLowerCase()} ${fmt(r.eur)} (${fmt(r.brl, 'BRL')})`).join(' · ') || 'nenhuma entrada'}; ${novos.length} lançamento${novos.length === 1 ? '' : 's'} que ainda não estão no app.`;
    $('impC6Ok').hidden = false;
  } catch (err) { $('impC6Msg').textContent = 'Erro: ' + (err.message || err); }
};
$('impC6Go').onclick = async () => {
  if (!pendC6) return; $('impC6Go').disabled = true;
  try {
    // entradas vindas da planilha substituem as anteriores da planilha
    S.recargas.filter(r => r.src === 'excel').forEach(r => Store.del('recargas', r.id));
    await Store.batchSet('recargas', pendC6.rec);
    if (pendC6.novos.length) await Store.batchSet('gastos', pendC6.novos);
    $('impC6Msg').textContent = 'Pronto! Entradas e lançamentos da planilha estão no app.'; $('impC6Ok').hidden = true; pendC6 = null;
    reloadLocal(); renderAll();
  } catch (e) { $('impC6Msg').textContent = 'Erro ao gravar: ' + e.message; }
  $('impC6Go').disabled = false;
};


/* --- espelho para o Excel (Power Query lê um link secreto, só leitura) --- */
const FB_PROJECT = firebaseConfig?.projectId || '';
let XKEY = null, xTimer = null, xLast = '';
const pubURL = k => `https://firestore.googleapis.com/v1/projects/${FB_PROJECT}/databases/(default)/documents/pub/${k}`;
function rulesText(k) {
  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null
        && request.auth.token.email_verified == true
        && request.auth.token.email in [${ALLOWED.map(e => `'${e}'`).join(', ')}];
    }
    // link secreto, só leitura, usado pelo Excel
    match /pub/{key} {
      allow read: if key == '${k}';
    }
  }
}`;
}
const mq = (k, lista, cols, tipos) => `let
    Fonte = Json.Document(Web.Contents("${pubURL(k)}")),
    Dados = Json.Document(Fonte[fields][json][stringValue]),
    Tabela = Table.FromRecords(Dados[${lista}], {${cols.map(c => `"${c}"`).join(', ')}}, MissingField.UseNull),
    Tipos = Table.TransformColumnTypes(Tabela, {${tipos}}, "en-US")
in
    Tipos`;
function drawXL() {
  $('xlOff').hidden = !!XKEY; $('xlSetup').hidden = !XKEY; if (!XKEY) return;
  $('xlRules').textContent = rulesText(XKEY);
  $('xlQTa').textContent = mq(XKEY, 'tais', ['Descrição', 'Valor', 'Valor 2', 'Dia', 'Obs'], '{"Descrição", type text}, {"Valor", type number}, {"Valor 2", type number}, {"Dia", type date}, {"Obs", type text}');
  $('xlQTh').textContent = mq(XKEY, 'thiago', ['Descrição', 'Valor', 'Valor 2', 'Tipo', 'Dia', 'Pagamento', 'Obs'], '{"Descrição", type text}, {"Valor", type number}, {"Valor 2", type number}, {"Tipo", type text}, {"Dia", type date}, {"Pagamento", type text}, {"Obs", type text}');
  $('xlQEn').textContent = mq(XKEY, 'entradas', ['Pessoa', 'Onde', 'Euros', 'Reais', 'Data'], '{"Pessoa", type text}, {"Onde", type text}, {"Euros", type number}, {"Reais", type number}, {"Data", type date}');
}
document.addEventListener('click', async e => { const b = e.target.closest('[data-copy]'); if (!b) return; try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); toast('Copiado!'); } catch { toast('Não consegui copiar — selecione o texto e copie.'); } });
$('xlOn').onclick = () => {
  if (Store.mode !== 'firebase') return toast('Disponível só com o Firebase ligado.');
  const k = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 28);
  Store.set('config', 'export', { key: k, criado: Date.now() }); XKEY = k; drawXL(); pushXL(true);
};
function xlPayload() {
  const sorted_ = [...S.gastos].sort((a, b) => (a.data || '').localeCompare(b.data || '') || (a.ts || 0) - (b.ts || 0));
  const obs = (g, p) => quemOf(g) !== 'Dividido' ? '' : !g.split || (g.split.modo === 'pct' && +g.split[p] === 50) ? `dividido 50/50 de € ${brn(valOf(g))}` : g.split.modo === 'pct' ? `dividido ${+g.split[p]}% de € ${brn(valOf(g))}` : `dividido (por valor) de € ${brn(valOf(g))}`;
  const cc = { Thiago: conta('Thiago'), Tais: conta('Tais') };
  const r2 = n => Math.round(n * 100) / 100;
  const rows = p => sorted_.filter(g => share(g, p)).map(g => { const v = share(g, p), din = meioOf(g) === 'Dinheiro'; return { 'Descrição': g.desc || '', Valor: r2(v), 'Valor 2': r2(v * (din ? (cc[p].medioD || cc[p].medio) : cc[p].medio)), Tipo: tipoOf(g), Dia: g.data || null, Pagamento: meioOf(g), Obs: obs(g, p) }; });
  return { atualizado: new Date().toISOString(), tais: rows('Tais').map(({ Tipo, Pagamento, ...r }) => r), thiago: rows('Thiago'), entradas: S.recargas.map(r => ({ Pessoa: r.pessoa || 'Thiago', Onde: r.tipo || 'Cartão', Euros: +r.eur || 0, Reais: +r.brl || 0, Data: r.data || null })) };
}
function pushXL(now) {
  if (!XKEY || Store.mode !== 'firebase' || !S.gotG || !S.gotR) return;
  clearTimeout(xTimer);
  xTimer = setTimeout(() => {
    const p = xlPayload(), sig = JSON.stringify({ ...p, atualizado: 0 });
    if (sig === xLast) return; xLast = sig;
    Store.set('pub', XKEY, { json: JSON.stringify(p) });
    $('xlStatus').textContent = `✓ Ativo. Última atualização enviada: ${new Date().toLocaleString('pt-BR')} · ${p.tais.length} linhas da Tais, ${p.thiago.length} do Thiago.`;
  }, now ? 0 : 2500);
}

/* ---------------- Mapas offline ---------------- */
const t2 = (lat, lng, z) => { const n = 2 ** z; return [Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(R(lat)) + 1 / Math.cos(R(lat))) / Math.PI) / 2 * n)]; };
$('btnOffline').onclick = async () => {
  const reg = await navigator.serviceWorker?.ready; if (!reg?.active) return toast('Abra o app pelo navegador (https) para baixar mapas.');
  $('offMsg').textContent = 'Preparando…';
  try {
    const style = await (await fetch(STYLE)).json();
    const tj = await (await fetch(Object.values(style.sources).find(s => s.type === 'vector').url)).json();
    const tpl = tj.tiles[0], urls = new Set([STYLE, Object.values(style.sources).find(s => s.type === 'vector').url]);
    const groups = {}; S.days.forEach(d => d.items.filter(hasLL).forEach(i => { (groups[d.city] ||= []).push(i); }));
    for (const pts of Object.values(groups)) {
      const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]; const c = { lat: med(pts.map(p => p.lat)), lng: med(pts.map(p => p.lng)) };
      const core = pts.filter(p => hav(p, c) <= 25);
      const la = core.map(p => p.lat), lo = core.map(p => p.lng);
      const b = [Math.min(...la) - .01, Math.min(...lo) - .015, Math.max(...la) + .01, Math.max(...lo) + .015];
      for (let z = 10; z <= 14; z++) { const [x0, y1] = t2(b[0], b[1], z), [x1, y0] = t2(b[2], b[3], z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) urls.add(tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y)); }
    }
    const ch = new MessageChannel();
    ch.port1.onmessage = e => { const m = e.data; $('offMsg').textContent = m.end ? `Pronto: ${m.total - m.fail} partes do mapa guardadas${m.fail ? ` (${m.fail} falharam — tente de novo)` : ''}. Textos e ícones do mapa ficam guardados quando você abre cada cidade uma vez.` : `Baixando… ${Math.round(m.done / m.total * 100)}%`; };
    reg.active.postMessage({ type: 'prefetch', urls: [...urls] }, [ch.port2]);
  } catch (e) { $('offMsg').textContent = 'Não consegui baixar: ' + e.message; }
};

/* ---------------- Excel ---------------- */
let XL = null;
const loadX = () => XL || (XL = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = no; document.head.appendChild(s); }));
$('btnExp').onclick = async () => {
  try {
    const X = await loadX(), wb = X.utils.book_new();
    const ro = [['Data', 'Cidade', 'Título do dia', 'Início', 'Fim', 'Atividade', 'Tipo', 'Notas', 'Latitude', 'Longitude', 'Feito', 'ID']];
    S.days.forEach(d => sorted(d).forEach(i => ro.push([d.date, d.city, d.title, i.h, i.f || '', i.t, CATS[i.c] || i.c, i.nota || '', hasLL(i) ? i.lat : '', hasLL(i) ? i.lng : '', i.ok ? 'Sim' : 'Não', i.id])));
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(ro), 'Roteiro App');
    const ga = [['Data', 'Cidade', 'Descrição', 'De quem', 'Tipo', 'Pagamento', 'Valor (€)', 'Thiago (€)', 'Tais (€)', 'ID']]; S.gastos.forEach(g => ga.push([g.data, cityOf(g.data), g.desc, quemOf(g), tipoOf(g), meioOf(g), +valOf(g).toFixed(2), +share(g, 'Thiago').toFixed(2), +share(g, 'Tais').toFixed(2), g.id]));
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(ga), 'Gastos');
    const re = [['Data', 'Quem', 'Onde', 'EUR', 'R$', 'ID']]; S.recargas.forEach(r => re.push([r.data, r.pessoa || 'Thiago', r.tipo || 'Cartão', +r.eur, +r.brl || '', r.id]));
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(re), 'Recargas');
    X.writeFile(wb, 'Europa 2027 - app.xlsx');
  } catch (e) { toast('Não foi possível gerar: ' + (e.message || e)); }
};
let pending = null;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const toD = v => { if (v instanceof Date) return ymd(v); if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); } if (typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v)) return v.slice(0, 10); const m = String(v || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const toHM = v => { if (v instanceof Date) return String(v.getHours()).padStart(2, '0') + ':' + String(v.getMinutes()).padStart(2, '0'); if (typeof v === 'number') { const m = Math.round((v % 1) * 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); } const m = String(v || '').match(/(\d{1,2})[:h](\d{2})/); return m ? m[1].padStart(2, '0') + ':' + m[2] : ''; };
$('imp').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; $('impMsg').textContent = 'Lendo…'; $('impOk').hidden = true; pending = null;
  try {
    const head = new Uint8Array(await f.slice(0, 2).arrayBuffer());
    if (!(head[0] === 0x50 && head[1] === 0x4b)) { // não é zip/xlsx → JSON
      const j = JSON.parse(await f.text());
      pending = { dias: j.dias || [], gastos: j.gastos || [], recargas: j.recargas || [], config: j.config || null };
    } else {
      const X = await loadX(), wb = X.read(await f.arrayBuffer(), { cellDates: true }), rev = Object.fromEntries(Object.entries(CATS).map(([k, v]) => [v, k]));
      const sh = wb.Sheets['Roteiro App']; if (!sh) throw new Error('A planilha precisa ter a aba "Roteiro App" (gerada pelo botão Baixar Excel).');
      const by = {};
      X.utils.sheet_to_json(sh, { raw: true }).forEach(r => {
        const d = toD(r['Data']); if (!d || !r['Atividade']) return;
        const day = by[d] ||= { date: d, title: r['Título do dia'] || '', city: r['Cidade'] || '', items: [] };
        const it = { id: r['ID'] || 'i' + uid(), h: toHM(r['Início']), t: String(r['Atividade']).trim(), c: rev[r['Tipo']] || 'turismo', ok: /sim/i.test(r['Feito'] || '') };
        const fi = toHM(r['Fim']); if (fi) it.f = fi; if (r['Notas']) it.nota = String(r['Notas']);
        if (r['Latitude'] !== '' && r['Latitude'] != null && !isNaN(+r['Latitude'])) { it.lat = +r['Latitude']; it.lng = +r['Longitude']; }
        day.items.push(it);
      });
      pending = { dias: Object.values(by) };
    }
    const n = pending.dias.reduce((s, d) => s + d.items.length, 0);
    $('impMsg').textContent = `Encontrei ${pending.dias.length} dias e ${n} atividades` + (pending.gastos ? `, ${pending.gastos.length} gastos e ${pending.recargas.length} recargas` : '') + '. Aplicar substitui o roteiro do app.';
    $('impOk').hidden = false;
  } catch (err) { $('impMsg').textContent = 'Erro: ' + (err.message || err); }
};
$('impGo').onclick = async () => {
  if (!pending) return; $('impGo').disabled = true; $('impMsg').textContent = 'Gravando…';
  try {
    await Store.batchSet('dias', pending.dias.map(d => ({ ...d, id: d.date })));
    if (pending.gastos) await Store.batchSet('gastos', pending.gastos);
    if (pending.recargas) await Store.batchSet('recargas', pending.recargas);
    if (pending.config) Store.set('config', 'geral', pending.config);
    $('impMsg').textContent = 'Pronto! Dados atualizados para vocês dois.'; $('impOk').hidden = true; pending = null;
    reloadLocal(); renderAll();
  } catch (e) { $('impMsg').textContent = 'Erro ao gravar: ' + e.message; }
  $('impGo').disabled = false;
};
$('btnOut').onclick = () => Store.logout();

/* ---------------- Início ---------------- */
function renderAll() { pushXL(); drawCoverNow(); if (S.view === 'geral') drawGeral(); drawTop(); drawDays(); drawDay(); drawGastos(); if (S.view === 'mapa' && !Nav.on) Map_.drawDay(false); }
function pickSel() { if (S.sel && S.days.some(d => d.date === S.sel)) return; S.sel = S.days.find(d => d.date === today())?.date || S.days[0]?.date || null; }

function showDenied(email) {
  $('deniedMsg').textContent = `A conta ${email || ''} não tem permissão para usar este app. Entre com um dos e-mails liberados ou peça ao Thiago para incluir o seu.`;
  $('denied').hidden = false; $('loginErr').textContent = '';
  $('app').hidden = true; $('login').hidden = false;
}
/* ---------------- Capa ---------------- */
const TRIPC = { Barcelona: 'es', Girona: 'es', Madrid: 'es', 'Florença': 'it', 'Milão': 'it', Como: 'it', Zermatt: 'ch', Blausee: 'ch', Genebra: 'ch', Zurique: 'ch', Dublin: 'ie' };
function stays() {
  const out = [];
  S.days.forEach(d => { const l = out.at(-1); if (l && l.city === d.city) l.to = d.date; else out.push({ city: d.city, from: d.date, to: d.date }); });
  // junta estadias repetidas da mesma cidade (ex.: Barcelona antes e depois de Girona)
  const by = {}; out.forEach(s => { if (!by[s.city]) by[s.city] = { ...s }; else by[s.city].to = s.to; });
  return Object.values(by);
}
function phase() { const t = today(), f = S.days[0]?.date, l = S.days.at(-1)?.date; return !f ? 'none' : t < f ? 'before' : t > l ? 'after' : 'during'; }
function showCover() {
  $('app').hidden = true; $('cover').hidden = false; document.body.classList.remove('navmode');
  if (location.hash !== '#capa') history.replaceState(null, '', '#capa');
  drawCoverNow();
}
function drawCoverNow() {
  if ($('cover').hidden) return;
  const ph = phase(), t = today(), d = S.days.find(x => x.date === t);
  const cities = new Set(S.days.map(x => x.city).filter(c => TRIPC[c])), ctry = new Set([...cities].map(c => TRIPC[c]));
  $('cvLine').textContent = S.days.length ? `${ctry.size} países · ${cities.size} cidades · ${S.days.length} dias` : 'Carregando roteiro…';
  if (S.days.length) $('cvSub').textContent = `${ddmm(S.days[0].date)} a ${ddmm(S.days.at(-1).date)} · ${S.days[0].date.slice(0, 4)}`;
  let now = '';
  if (ph === 'before') { const n = Math.round((pd(S.days[0].date) - pd(t)) / 864e5); now = `<small>Faltam</small><b>${n} ${n === 1 ? 'dia' : 'dias'} para embarcar</b>`; $('cvGo').textContent = 'Ver o roteiro →'; }
  else if (ph === 'during' && d) {
    const n = Math.round((pd(t) - pd(S.days[0].date)) / 864e5) + 1, nx = sorted(d).find(i => i.h >= nowHM() && !i.ok);
    now = `<small>Hoje · Dia ${n} · ${esc(d.city)}</small><b>${esc(d.title)}</b>${nx ? `<small style="margin-top:6px">Próximo: ${esc(nx.h)} · ${esc(nx.t)}</small>` : ''}`;
    $('cvGo').textContent = 'Ir para hoje →';
  } else if (ph === 'after') { now = '<small>Viagem concluída</small><b>Que viagem! ✈</b>'; $('cvGo').textContent = 'Rever o roteiro →'; }
  $('cvNow').innerHTML = now;
  drawCover($('cvMap'), stays(), ph === 'during' ? d?.city : null);
}
function enterApp(sel) {
  $('cover').hidden = true; $('app').hidden = false;
  if (sel) S.sel = sel; else { S.sel = null; pickSel(); }
  show(sel || phase() === 'during' ? 'roteiro' : 'geral'); renderAll();
}
$('cvGo').onclick = () => enterApp(null);
$('toCover').onclick = () => showCover();
$('cvMap').addEventListener('click', e => { const c = e.target.closest('[data-city]')?.dataset.city; if (!c) return; const d = S.days.find(x => x.city === c); if (d) enterApp(d.date); });

async function boot() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  try { await Store.init(); } catch (e) { $('login').hidden = false; $('loginErr').textContent = 'Sem internet para o primeiro acesso.'; return; }
  const loginErr = e => { const c = e.code || ''; $('loginErr').textContent = /popup-closed|cancelled/.test(c) ? 'Login cancelado.' : /popup-blocked/.test(c) ? 'O navegador bloqueou a janela de login. Libere pop-ups para este site e tente de novo.' : /network/.test(c) ? 'Sem internet para entrar.' : /unauthorized-domain/.test(c) ? 'Este endereço não está autorizado no Firebase.' : 'Não entrou: ' + (e.message || c); };
  $('btnLogin').onclick = () => { $('loginErr').textContent = ''; Store.login().catch(loginErr); };
  $('btnOther').onclick = () => { $('denied').hidden = true; try { sessionStorage.removeItem('eu27-denied'); } catch { } Store.login().catch(loginErr); };
  try { const d = sessionStorage.getItem('eu27-denied'); if (d) showDenied(d); } catch { }
  Store.onUser(u => {
    if (!u) { $('app').hidden = true; $('login').hidden = false; return; }
    if (Store.mode === 'firebase' && !ALLOWED.includes((u.email || '').toLowerCase())) { try { sessionStorage.setItem('eu27-denied', u.email || ''); } catch { } showDenied(u.email); Store.logout(); return; }
    try { sessionStorage.removeItem('eu27-denied'); } catch { } $('denied').hidden = true;
    S.user = u; $('login').hidden = true;
    $('who').textContent = (u.displayName || '') + ' · ' + (u.email || '');
    if (Store.mode === 'local') $('syncState').textContent = 'Modo local: Firebase ainda não configurado — dados só neste aparelho.';
    Store.watch('dias', rows => { S.days = rows.map(d => ({ ...d, date: d.date || d.id, items: (d.items || []).map(x => ({ ...x })) })).sort((a, b) => a.date.localeCompare(b.date)); pickSel(); renderAll(); });
    Store.watch('gastos', rows => { S.gastos = rows; S.gotG = true; renderAll(); });
    Store.watch('recargas', rows => { S.recargas = rows; S.gotR = true; renderAll(); });
    Store.watchDoc('config/geral', c => { if (c) { S.cfg = { ...S.cfg, ...c }; drawGastos(); } });
    Store.watchDoc('config/export', c => { XKEY = c?.key || null; drawXL(); if (XKEY) pushXL(true); });
    const h = location.hash.slice(1); if (['geral', 'roteiro', 'mapa', 'gastos', 'mais'].includes(h)) { $('app').hidden = false; show(h); } else showCover();
  });
  setInterval(() => { if (S.view === 'roteiro') drawDay(); drawTop(); }, 60000);
}
boot();
