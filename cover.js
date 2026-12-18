// Capa: mapa caricato da viagem — pontos turísticos desenhados, bandeiras tremulando,
// aviãozinho e trenzinho animados pelo trajeto.
import G from './cover-geo.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;

const COUNTRY = { es: { fill: 'var(--cv-es)', name: 'Espanha' }, it: { fill: 'var(--cv-it)', name: 'Itália' }, ch: { fill: 'var(--cv-ch)', name: 'Suíça' }, ie: { fill: 'var(--cv-ie)', name: 'Irlanda' } };
const OTHER = { fr: 'França', pt: 'Portugal', gb: 'Reino Unido' };

/* ---------- bandeiras tremulando ---------- */
const STRIPES = {
  es: '<rect width="40" height="7" fill="#c60b1e"/><rect y="7" width="40" height="12" fill="#ffc400"/><rect y="19" width="40" height="7" fill="#c60b1e"/>',
  it: '<rect width="14" height="26" fill="#009246"/><rect x="13" width="14" height="26" fill="#fff"/><rect x="26" width="14" height="26" fill="#ce2b37"/>',
  ie: '<rect width="14" height="26" fill="#169b62"/><rect x="13" width="14" height="26" fill="#fff"/><rect x="26" width="14" height="26" fill="#ff883e"/>',
  ch: '<rect width="40" height="26" fill="#da291c"/><rect x="17" y="5" width="6" height="16" fill="#fff"/><rect x="12" y="10" width="16" height="6" fill="#fff"/>',
};
const W1 = 'M0 0 Q10 -4 20 0 T40 0 V26 Q30 22 20 26 T0 26 Z', W2 = 'M0 0 Q10 4 20 0 T40 0 V26 Q30 30 20 26 T0 26 Z';
const wave = () => MOTION ? `<animate attributeName="d" dur="1.6s" repeatCount="indefinite" values="${W1};${W2};${W1}"/>` : '';
const flag = (k, x, y, n) => `<g class="flag" transform="translate(${x},${y})">
  <rect x="-3" y="-4" width="3.5" height="52" rx="1.5" class="pole"/><circle cx="-1.2" cy="-6" r="3.5" class="knob"/>
  <clipPath id="fw${n}"><path d="${W1}">${wave()}</path></clipPath>
  <g clip-path="url(#fw${n})">${STRIPES[k]}</g><path d="${W1}" class="fline">${wave()}</path></g>`;

/* ---------- desenhos dos pontos turísticos (caixa -50..50) ---------- */
const sky = (c = '#bfe3ff') => `<rect x="-60" y="-60" width="120" height="120" fill="${c}"/>`;
const sun = (x, y) => `<circle cx="${x}" cy="${y}" r="9" fill="#ffd34d"/>`;
const ART = {
  // Camp Nou com a Sagrada Família ao fundo
  Barcelona: () => sky() + sun(30, -30) +
    `<g fill="#d9a85f" stroke="#8a6a3a" stroke-width="1.2"><path d="M-30 -2 L-25 -40 L-20 -2Z"/><path d="M-19 -2 L-13 -48 L-7 -2Z"/><path d="M-6 -2 L-1 -42 L4 -2Z"/><path d="M5 -2 L9 -34 L13 -2Z"/></g>
    <g fill="#8a6a3a"><circle cx="-25" cy="-40" r="2"/><circle cx="-13" cy="-48" r="2.2"/><circle cx="-1" cy="-42" r="2"/></g>
    <ellipse cx="0" cy="24" rx="48" ry="24" fill="#7a0030"/><ellipse cx="0" cy="20" rx="46" ry="21" fill="#a50044"/>
    <g fill="#004d98"><path d="M-40 14 A42 17 0 0 1 -24 3 L-20 8 A36 13 0 0 0 -33 17Z"/><path d="M-12 1 A42 17 0 0 1 12 1 L10 6 A36 13 0 0 0 -10 6Z"/><path d="M24 3 A42 17 0 0 1 40 14 L33 17 A36 13 0 0 0 20 8Z"/></g>
    <ellipse cx="0" cy="22" rx="30" ry="11" fill="#3fae4a"/><ellipse cx="0" cy="22" rx="30" ry="11" fill="none" stroke="#fff" stroke-width="1.2"/>
    <path d="M0 11 V33" stroke="#fff" stroke-width="1.2"/><circle cx="0" cy="22" r="3.5" fill="none" stroke="#fff" stroke-width="1.2"/>
    <circle cx="8" cy="24" r="1.8" fill="#fff"/>`,
  // casinhas coloridas sobre o rio Onyar
  Girona: () => sky() + `<path d="M-6 -46 V-20 H6 V-46 L0 -52Z" fill="#c9a77a"/>` +
    [['#f4b942', -50, -14], ['#e8643c', -34, -22], ['#f7e3a1', -18, -12], ['#d1495b', -2, -24], ['#f29e4c', 14, -16], ['#9bc4a8', 30, -20]].map(([c, x, y]) =>
      `<rect x="${x}" y="${y}" width="17" height="${40 - y}" fill="${c}" stroke="#5b4636" stroke-width="1"/><rect x="${x + 4}" y="${y + 6}" width="4" height="6" fill="#4a6fa5"/><rect x="${x + 10}" y="${y + 6}" width="4" height="6" fill="#4a6fa5"/><rect x="${x + 4}" y="${y + 18}" width="4" height="6" fill="#4a6fa5"/><rect x="${x + 10}" y="${y + 18}" width="4" height="6" fill="#4a6fa5"/>`).join('') +
    `<rect x="-60" y="26" width="120" height="40" fill="#3d8fd1"/><path d="M-50 34 q8 -4 16 0 t16 0 M-10 40 q8 -4 16 0 t16 0" stroke="#bfe3ff" stroke-width="2" fill="none"/>`,
  // Duomo (cúpula de Brunelleschi) e o campanário
  'Florença': () => sky('#ffe0b8') + sun(-32, -30) +
    `<rect x="-50" y="18" width="100" height="40" fill="#e9d8b8"/>
    <rect x="22" y="-34" width="14" height="56" fill="#f3ead8" stroke="#7a6a52" stroke-width="1"/><rect x="22" y="-22" width="14" height="3" fill="#4f8a5b"/><rect x="22" y="-6" width="14" height="3" fill="#c25b4e"/><rect x="21" y="-38" width="16" height="5" fill="#f3ead8" stroke="#7a6a52"/>
    <rect x="-34" y="2" width="52" height="20" fill="#f3ead8" stroke="#7a6a52" stroke-width="1"/>
    <path d="M-28 4 Q-26 -32 -8 -34 Q10 -32 12 4Z" fill="#d9662b" stroke="#8a3a16" stroke-width="1.5"/>
    <path d="M-8 -34 V4 M-18 -30 Q-22 -14 -21 4 M2 -30 Q6 -14 5 4" stroke="#fff" stroke-width="2" fill="none"/>
    <rect x="-11" y="-42" width="6" height="8" fill="#f3ead8" stroke="#7a6a52"/><path d="M-11 -42 L-8 -48 L-5 -42Z" fill="#d9662b"/>`,
  // Duomo de Milão e o San Siro
  'Milão': () => sky('#d7ecff') +
    `<g fill="#f6f2ea" stroke="#8d8577" stroke-width="1.1"><rect x="-44" y="-6" width="58" height="34"/>
    ${[-42, -33, -24, -15, -6, 3, 12].map((x, i) => `<path d="M${x} -6 L${x + 2} ${i === 3 ? -42 : -24 - (i % 2) * 6} L${x + 4} -6Z"/>`).join('')}
    <path d="M-30 28 V10 Q-25 2 -20 10 V28Z M-10 28 V10 Q-5 2 0 10 V28Z" fill="#c9c0ae"/></g>
    <circle cx="-13" cy="-44" r="2.6" fill="#ffc400"/>
    <rect x="14" y="8" width="40" height="22" fill="#9aa3ad"/><path d="M14 8 L54 8" stroke="#d0021b" stroke-width="3"/>
    <path d="M16 30 L24 8 M26 30 L34 8 M36 30 L44 8 M46 30 L54 8" stroke="#d0021b" stroke-width="2"/>
    <circle cx="16" cy="19" r="6" fill="#b5bdc6" stroke="#6d7681"/><circle cx="52" cy="19" r="6" fill="#b5bdc6" stroke="#6d7681"/>
    <rect x="-60" y="30" width="120" height="30" fill="#8fbf6a"/>`,
  // lago entre montanhas com barquinho
  Como: () => sky() + `<path d="M-60 6 L-34 -30 L-10 4 L12 -24 L40 8 L60 -10 V60 H-60Z" fill="#5f9e6e"/><path d="M-34 -30 L-28 -22 L-38 -22Z" fill="#fff"/>
    <rect x="-60" y="10" width="120" height="50" fill="#3f8fd8"/><path d="M-40 24 q6 -3 12 0 t12 0 M10 34 q6 -3 12 0 t12 0" stroke="#bfe3ff" stroke-width="2" fill="none"/>
    <path d="M-12 20 H18 L12 28 H-6Z" fill="#fff" stroke="#3a3a3a"/><path d="M2 20 V4 L14 18Z" fill="#ff5a3c"/>`,
  // Matterhorn com chalé
  Zermatt: () => sky('#cde9ff') + `<path d="M-60 40 L-22 -6 L-6 -48 L4 -36 L16 -10 L60 40Z" fill="#7d8796"/><path d="M-6 -48 L4 -36 L1 -30 L-3 -36 L-8 -28 L-14 -26 Z" fill="#fff"/>
    <path d="M-22 -6 L-14 -16 L-10 -8 Z" fill="#fff"/><rect x="-60" y="30" width="120" height="30" fill="#7bbf62"/>
    <path d="M14 40 V22 L26 12 L38 22 V40Z" fill="#a0632e"/><path d="M10 24 L26 10 L42 24" stroke="#5a3415" stroke-width="3" fill="none"/><rect x="22" y="28" width="7" height="12" fill="#5a3415"/>
    <g fill="#2f6b3a"><path d="M-44 40 L-38 22 L-32 40Z"/><path d="M-34 40 L-28 26 L-22 40Z"/></g>`,
  // lago azul-turquesa entre pinheiros
  Blausee: () => sky('#d8f0ff') + `<ellipse cx="0" cy="22" rx="52" ry="22" fill="#19b5b0"/><ellipse cx="-8" cy="18" rx="22" ry="7" fill="#7fe0da" opacity=".7"/>
    <g fill="#2f6b3a">${[-48, -36, -22, 22, 34, 46].map((x, i) => `<path d="M${x - 8} 12 L${x} ${-30 + (i % 2) * 8} L${x + 8} 12Z"/>`).join('')}</g>`,
  // Jet d'Eau sobre o lago Léman
  Genebra: () => sky() + `<path d="M-60 0 L-30 -16 L0 -4 L30 -20 L60 -2 V60 H-60Z" fill="#9db7c9"/><rect x="-60" y="10" width="120" height="50" fill="#3f8fd8"/>
    <path d="M-2 12 Q-4 -20 0 -48 Q4 -20 2 12Z" fill="#fff"/><path d="M0 -46 Q10 -40 12 -26" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="0" cy="14" rx="10" ry="3" fill="#fff" opacity=".8"/><rect x="-40" y="22" width="22" height="4" fill="#6d6d6d"/>`,
  // pint de cerveja escura com trevo
  Dublin: () => sky('#bfe8c6') + `<g transform="translate(-8,0)"><path d="M-14 -30 H14 L10 34 H-10Z" fill="#1d1410" stroke="#3a2a20" stroke-width="1.5"/><path d="M-14 -30 H14 L13 -18 H-13Z" fill="#f3e6c8"/><path d="M-12 -24 Q0 -36 12 -24" fill="#f3e6c8"/></g>
    <g transform="translate(26,14)" fill="#169b62"><circle cx="0" cy="-9" r="8"/><circle cx="-8" cy="0" r="8"/><circle cx="8" cy="0" r="8"/><path d="M0 0 Q3 12 8 18" stroke="#169b62" stroke-width="3" fill="none"/></g>`,
};

/* ---------- posição das figurinhas [x, y, raio] ---------- */
const STK = {
  Dublin: [92, 92, 52], Barcelona: [300, 624, 52], Girona: [420, 520, 36], 'Florença': [520, 612, 52],
  'Milão': [558, 330, 46], Como: [556, 222, 32], Zermatt: [430, 230, 50], Blausee: [318, 262, 34], Genebra: [262, 392, 40],
};
const LEGS = [['BH', 'Madrid', 'fly'], ['Madrid', 'Barcelona', 'train'], ['Barcelona', 'Florença', 'fly'], ['Florença', 'Milão', 'train'], ['Milão', 'Zermatt', 'train'], ['Zermatt', 'Genebra', 'train'], ['Genebra', 'Dublin', 'fly']];
const curve = (a, b, bend) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1]; return `M${a[0]} ${a[1]} Q${mx - dy * bend} ${my + dx * bend} ${b[0]} ${b[1]}`; };
const PLANE = '<g transform="scale(1.3)"><ellipse rx="9" ry="2.6" fill="#fff" stroke="#14161f"/><path d="M2 -1 L-3 -9 L0 -9 L7 -1Z M2 1 L-3 9 L0 9 L7 1Z M-9 0 L-11 -4 L-8 -4 L-6 0Z" fill="#fff" stroke="#14161f" stroke-linejoin="round"/></g>';
const TRAIN = '<rect x="-11" y="-5" width="22" height="10" rx="4" fill="#ff5a3c" stroke="#14161f"/><rect x="-6" y="-3" width="4" height="3" fill="#fff"/><rect x="0" y="-3" width="4" height="3" fill="#fff"/>';

/**
 * Desenha a capa.
 * @param {SVGElement} svg
 * @param {{city:string, from:string, to:string}[]} stays  períodos por cidade
 * @param {string|null} now  cidade de hoje (destaque), ou null
 */
export function drawCover(svg, stays, now) {
  const { w, h, c, xy, labels } = G;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const when = city => { const s = stays.find(x => x.city === city); if (!s) return ''; const a = s.from.slice(8, 10), b = s.to.slice(8, 10), m = s.to.slice(5, 7); return a === b ? `${a}/${m}` : `${a}–${b}/${m}`; };
  const P = k => k === 'BH' ? [10, h - 10] : xy[k];
  let o = `<defs><filter id="sk"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
    <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity=".28"/></filter></defs>
  <rect width="${w}" height="${h}" class="sea"/>
  <g class="waves">${[[40, 330], [200, 120], [520, 700], [80, 560], [250, 470], [560, 470]].map(([x, y]) => `<path d="M${x} ${y} q8 -5 16 0 t16 0 t16 0"/>`).join('')}</g>
  <g filter="url(#sk)">${c.map(p => `<path d="${p.d}" class="land ${COUNTRY[p.k] ? 'trip' : ''}" style="${COUNTRY[p.k] ? `fill:${COUNTRY[p.k].fill}` : ''}"/>`).join('')}</g>`;
  for (const [k, n] of Object.entries(OTHER)) if (labels[k]) o += `<text class="cn" x="${labels[k][0]}" y="${labels[k][1]}">${n}</text>`;
  // trajeto + veículos animados
  o += '<g class="route">';
  LEGS.forEach(([a, b, t], i) => {
    const A = P(a), B = P(b); if (!A || !B) return;
    const d = curve(A, B, a === 'BH' ? -.2 : t === 'fly' ? .22 : .1);
    o += `<path id="lg${i}" d="${d}" class="leg ${t}"/>`;
    if (MOTION) o += `<g class="veh">${t === 'fly' ? PLANE : TRAIN}<animateMotion dur="${t === 'fly' ? 5 : 7}s" begin="${-i * .9}s" repeatCount="indefinite" rotate="auto"><mpath href="#lg${i}"/></animateMotion></g>`;
  });
  o += '</g>';
  // linhas das figurinhas até as cidades + pontos
  for (const [k, [sx, sy]] of Object.entries(STK)) { const p = xy[k]; if (p) o += `<path d="M${p[0]} ${p[1]} L${sx} ${sy}" class="lead"/>`; }
  for (const k of ['Madrid', ...Object.keys(STK)]) { const p = xy[k]; if (p) o += `<circle cx="${p[0]}" cy="${p[1]}" r="${k === now ? 7 : 5}" class="dot${k === now ? ' now' : ''}" data-city="${esc(k)}"/>`; }
  o += `<text class="mad" x="${xy.Madrid[0] - 10}" y="${xy.Madrid[1] - 10}" text-anchor="end">Madrid</text>`;
  // bandeiras e nomes dos países
  let n = 0;
  const FL = { es: labels.es, it: labels.it, ie: labels.ie, ch: [xy.Genebra[0] + 6, xy.Genebra[1] - 18] };
  for (const [k, v] of Object.entries(COUNTRY)) {
    const L = FL[k]; if (!L) continue;
    o += `<g class="cname">${k === 'es' ? flag(k, xy.Madrid[0] - 14, xy.Madrid[1] - 100, n++) : flag(k, L[0] - 20, L[1] - (k === 'ch' ? 50 : 74), n++)}${k === 'ch' ? '' : `<text x="${L[0]}" y="${L[1]}">${v.name}</text>`}</g>`;
  }
  o += `<text class="bh" x="30" y="${h - 16}">✈ de BH</text>`;
  // figurinhas
  Object.entries(STK).forEach(([k, [x, y, r]], i) => {
    const on = now === k, d = when(k), tw = k.length * 11 + 22;
    o += `<g class="stk${on ? ' now' : ''}" data-city="${esc(k)}" transform="translate(${x},${y})"><g class="bob" style="animation-delay:${-i * .45}s">
      ${on ? `<circle r="${r + 12}" class="halo"/>` : ''}
      <circle r="${r + 4}" class="rim" filter="url(#sh)"/>
      <clipPath id="sc${i}"><circle r="${r}"/></clipPath>
      <g clip-path="url(#sc${i})"><g transform="scale(${r / 50})">${ART[k]()}</g></g>
      <circle r="${r}" class="ring"/>
      <g transform="translate(0,${r + 6})"><rect x="${-tw / 2}" y="-13" width="${tw}" height="${d ? 38 : 26}" rx="13" class="tag"/>
      <text class="cl" y="5">${esc(k)}</text>${d ? `<text class="cd" y="20">${d}</text>` : ''}</g>
    </g></g>`;
  });
  o += `<g class="rose" transform="translate(${w - 30},34)"><circle r="18"/><path d="M0 -14 L4 0 L0 14 L-4 0Z"/><path d="M0 -14 L4 0 L-4 0Z" class="n"/></g>`;
  svg.innerHTML = o;
}
