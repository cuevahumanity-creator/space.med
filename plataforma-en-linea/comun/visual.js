// space.med v0.2 · componentes visuales nuevos (Sankey, mapa del Mediterráneo, flujos de caja, líneas, deslizadores).
import { crudo, esc, eurK, faseColor, num, h } from '/space.med/plataforma-en-linea/comun/sm.js';

const PALETA = ['var(--acc)', 'var(--mint)', 'var(--amber)', 'var(--violet)', 'var(--ion)', 'var(--orange)', '#5c9bff'];
const COLOR_NODO = { Minoristas: 'var(--acc)', Sofisticados: '#5c9bff', Institucionales: 'var(--violet)', SUE: 'var(--violet)', DIS: '#5c9bff', FAB: 'var(--acc)', LOG: 'var(--amber)', MON: 'var(--mint)', COM: 'var(--orange)', OPE: '#7cf5d2', 'Liberado por evidencia': 'var(--mint)', 'En custodia': 'var(--acc)', 'En reflexión': 'var(--amber)' };

/** diagrama de Sankey: columnas de nodos y enlaces {de, a, v}; conserva el flujo y ordena los enlaces para que no se crucen dentro de un nodo */
export function sankey({ columnas, enlaces }, { w = 980, h: alto = 420, ancho = 12, hueco = 14 } = {}) {
  const nodos = new Map();
  columnas.forEach((col, c) => col.forEach((n, i) => nodos.set(n, { n, c, i, ent: 0, sal: 0 })));
  const L = enlaces.filter((e) => nodos.has(e.de) && nodos.has(e.a) && e.v > 0);
  for (const e of L) { nodos.get(e.de).sal += e.v; nodos.get(e.a).ent += e.v; }
  const valor = (x) => Math.max(x.ent, x.sal);
  const k = Math.min(...columnas.map((col) => { const vs = col.map((n) => valor(nodos.get(n))).filter((v) => v > 0); return vs.length ? (alto - 30 - hueco * (vs.length - 1)) / vs.reduce((a, b) => a + b, 0) : Infinity; }));
  const colores = new Map(); let pi = 0;
  columnas.forEach((col, c) => {
    const vis = col.map((n) => nodos.get(n)).filter((x) => valor(x) > 0);
    const tot = vis.reduce((a, x) => a + valor(x) * k, 0) + hueco * (vis.length - 1);
    let y = (alto - tot) / 2;
    const x = 150 + (c * (w - 390)) / (columnas.length - 1);
    for (const nd of vis) { nd.x = x; nd.y = y; nd.h = Math.max(1.5, valor(nd) * k); nd.os = 0; nd.oe = 0; y += nd.h + hueco; colores.set(nd.n, COLOR_NODO[nd.n] || PALETA[pi++ % PALETA.length]); }
  });
  L.sort((a, b) => nodos.get(a.de).c - nodos.get(b.de).c || nodos.get(a.a).y - nodos.get(b.a).y);
  let caminos = '';
  for (const e of L) {
    const s = nodos.get(e.de), t = nodos.get(e.a), g = e.v * k;
    const y0 = s.y + s.os, y1 = t.y + t.oe; s.os += g; t.oe += g;
    const x0 = s.x + ancho, x1 = t.x, xm = (x0 + x1) / 2;
    caminos += `<path d="M${x0},${y0} C${xm},${y0} ${xm},${y1} ${x1},${y1} L${x1},${y1 + g} C${xm},${y1 + g} ${xm},${y0 + g} ${x0},${y0 + g} Z" fill="${colores.get(e.de)}" fill-opacity=".26" class="sk-l"><title>${esc(e.de)} → ${esc(e.a)}: ${eurK(e.v)}</title></path>`;
  }
  let nds = '';
  for (const nd of nodos.values()) {
    if (nd.x === undefined) continue;
    const ult = nd.c === columnas.length - 1, pri = nd.c === 0;
    nds += `<rect x="${nd.x}" y="${nd.y}" width="${ancho}" height="${nd.h}" rx="3" fill="${colores.get(nd.n)}"><title>${esc(nd.n)}: ${eurK(valor(nd))}</title></rect>`;
    const tx = pri ? nd.x - 8 : nd.x + ancho + 7, anc = pri ? 'end' : 'start';
    if (nd.h > 9 || pri || ult) nds += `<text x="${tx}" y="${nd.y + nd.h / 2}" dominant-baseline="middle" text-anchor="${anc}" font-size="11.5" fill="var(--t)" font-weight="650">${esc(nd.n)}<tspan fill="var(--t3)" font-weight="500" dx="6">${eurK(valor(nd))}</tspan></text>`;
  }
  return crudo(`<svg viewBox="0 0 ${w} ${alto}" width="100%" style="display:block" class="sankey">${caminos}${nds}</svg>`);
}

// —— Mediterráneo español esquemático (contorno simplificado a mano a partir de puntos conocidos de la costa; no cartográfico) ——
const COSTA = [[42.0, 3.2], [41.85, 3.13], [41.67, 2.79], [41.54, 2.45], [41.38, 2.18], [41.26, 1.97], [41.23, 1.81], [41.11, 1.25], [41.07, 1.06], [40.88, 0.8], [40.79, 0.75], [40.72, 0.87], [40.62, 0.75], [40.57, 0.65], [40.55, 0.52], [40.47, 0.48], [40.36, 0.41], [40.09, 0.14], [39.97, 0.02], [39.88, -0.08], [39.66, -0.21], [39.46, -0.32], [39.36, -0.31], [39.16, -0.23], [38.99, -0.15], [38.84, 0.11], [38.8, 0.2], [38.73, 0.23], [38.64, 0.07], [38.6, -0.05], [38.53, -0.13], [38.5, -0.23], [38.34, -0.48], [38.25, -0.53]];
const ISLAS = {
  Mallorca: [[39.96, 3.21], [39.9, 3.08], [39.88, 3.2], [39.84, 3.13], [39.77, 3.15], [39.74, 3.27], [39.71, 3.48], [39.54, 3.34], [39.42, 3.27], [39.37, 3.23], [39.26, 3.05], [39.32, 2.99], [39.36, 2.79], [39.5, 2.75], [39.56, 2.63], [39.53, 2.57], [39.51, 2.47], [39.54, 2.39], [39.58, 2.35], [39.69, 2.51], [39.8, 2.69], [39.85, 2.8], [39.92, 3.06]],
  Menorca: [[40.0, 3.83], [40.09, 4.09], [40.06, 4.13], [39.89, 4.27], [39.81, 4.28], [39.9, 4.07], [39.94, 3.96], [39.92, 3.82]],
  Eivissa: [[38.98, 1.3], [39.11, 1.52], [38.98, 1.53], [38.91, 1.44], [38.84, 1.4], [38.89, 1.22]],
  Formentera: [[38.71, 1.45], [38.67, 1.58], [38.65, 1.4]]
};
export function mapaMed(promos, { w = 620, sel = null, ir = (p) => (p.real ? `#/operaciones/${p.id}` : `#/promociones/${p.id}`) } = {}) {
  const lon0 = -1.4, lon1 = 4.5, lat0 = 38.25, lat1 = 42.0, cs = Math.cos((40 * Math.PI) / 180), s = w / ((lon1 - lon0) * cs), alto = Math.round((lat1 - lat0) * s);
  const P = ([la, lo]) => [+((lo - lon0) * cs * s).toFixed(1), +((lat1 - la) * s).toFixed(1)];
  const tierra = [...COSTA.map(P), P([lat0, lon0]), P([lat1, lon0])].map((p) => p.join(',')).join(' ');
  let g = '';
  for (let lo = -1; lo <= 4; lo++) { const [x] = P([40, lo]); g += `<line x1="${x}" y1="0" x2="${x}" y2="${alto}"/><text x="${x + 3}" y="${alto - 6}">${lo}°</text>`; }
  for (let la = 39; la <= 41; la++) { const [, y] = P([la, 0]); g += `<line x1="0" y1="${y}" x2="${w}" y2="${y}"/><text x="4" y="${y - 4}">${la}°N</text>`; }
  const islas = Object.entries(ISLAS).map(([n, pts]) => `<polygon points="${pts.map(P).map((p) => p.join(',')).join(' ')}"><title>${n}</title></polygon>`).join('');
  const maxC = Math.max(...promos.map((p) => p.captado || 1));
  const fab = P([40.4, -1.4]);
  let rutas = '', nodos = '';
  const usados = [];
  for (const p of promos) {
    const [x, y0] = P(p.coords);
    let y = y0; while (usados.some((u) => Math.abs(u[0] - x) < 90 && Math.abs(u[1] - y) < 30)) y += 30; usados.push([x, y]);
    const r = 7 + Math.sqrt((p.captado || 0) / maxC) * 15;
    const activo = ['C02', 'C03', 'C04', 'C05', 'C06', 'C07'].includes(p.fase);
    if (activo) rutas += `<path d="M${fab[0]},${fab[1]} Q${(fab[0] + x) / 2},${Math.min(fab[1], y) - 60} ${x},${y}" class="ruta"><title>Piezas desde la planta (simulado)</title></path>`;
    const izq = x > w * 0.7;
    nodos += `<g class="nodo ${sel === p.id ? 'sel' : ''} ${p.real ? 'real' : ''}" data-ir="${ir(p)}" style="cursor:pointer"><circle cx="${x}" cy="${y}" r="${r + 10}" fill="${faseColor(p.fase)}" fill-opacity=".12" ${activo ? 'class="pulso"' : ''}/><circle cx="${x}" cy="${y}" r="${r}" fill="${faseColor(p.fase)}" fill-opacity=".3" stroke="${faseColor(p.fase)}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="3.2" fill="var(--t)"/>
      <text x="${izq ? x - r - 8 : x + r + 8}" y="${y - 3}" text-anchor="${izq ? 'end' : 'start'}" class="mn">${esc(p.nombre)}</text><text x="${izq ? x - r - 8 : x + r + 8}" y="${y + 12}" text-anchor="${izq ? 'end' : 'start'}" class="ms">${p.real ? 'REAL · en estudio' : esc(p.fase) + ' · ' + eurK(p.captado)}</text></g>`;
  }
  return crudo(`<svg viewBox="0 0 ${w} ${alto}" width="100%" class="mapa-med" role="img" aria-label="Mapa esquemático del Mediterráneo con las promociones">
    <defs><linearGradient id="marMed" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ion)" stop-opacity=".12"/><stop offset="1" stop-color="var(--mint)" stop-opacity=".06"/></linearGradient></defs>
    <rect width="${w}" height="${alto}" fill="url(#marMed)" rx="16"/><g class="grat">${g}</g>
    <polygon points="${tierra}" class="tierra"/><g class="tierra">${islas}</g>
    <g>${rutas}</g><text x="6" y="${fab[1] - 8}" class="ms">← planta CUEVA · Madrid (simulado)</text>${nodos}
  </svg>`);
}

/** barras de flujo de caja por año (positivas menta, negativas rojo); flujos en euros */
export function barrasFlujo(flujos, { alto = 170, w = 560, etiqueta = (i) => (i === 0 ? 'hoy' : 'a' + i) } = {}) {
  const max = Math.max(...flujos.map(Math.abs), 1), cero = alto * (flujos.some((f) => f < 0) ? 0.52 : 0.86), bw = (w - 20) / flujos.length;
  const alt = (v) => (Math.abs(v) / max) * (v >= 0 ? cero - 14 : alto - cero - 18);
  return crudo(`<svg viewBox="0 0 ${w} ${alto}" width="100%" style="display:block"><line x1="0" x2="${w}" y1="${cero}" y2="${cero}" stroke="var(--line2)"/>${flujos.map((f, i) => { const bh = alt(f), x = 10 + i * bw + bw * 0.18; return `<rect x="${x}" y="${f >= 0 ? cero - bh : cero}" width="${bw * 0.64}" height="${Math.max(1, bh)}" rx="3" fill="${f >= 0 ? 'var(--mint)' : 'var(--red)'}" fill-opacity="${f >= 0 ? 0.85 : 0.7}"><title>${etiqueta(i)}: ${eurK(f * 100)}</title></rect>${flujos.length <= 16 ? `<text x="${x + bw * 0.32}" y="${alto - 3}" text-anchor="middle" font-size="9.5" fill="var(--t3)">${etiqueta(i)}</text>` : ''}`; }).join('')}</svg>`);
}
/** varias líneas sobre los mismos ejes: series = [{n, c, v: [números en euros], disc}] */
export function lineas(series, { alto = 170, w = 560, fmt = (v) => eurK(v * 100) } = {}) {
  const todos = series.flatMap((s) => s.v), max = Math.max(...todos), min = Math.min(...todos) * 0.97, n = Math.max(...series.map((s) => s.v.length));
  const x = (i) => 8 + (i / Math.max(1, n - 1)) * (w - 16), y = (v) => alto - 18 - ((v - min) / Math.max(1e-9, max - min)) * (alto - 40);
  return crudo(`<svg viewBox="0 0 ${w} ${alto}" width="100%" style="display:block">${series.map((s) => `<polyline points="${s.v.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c}" stroke-width="2.4" stroke-linejoin="round" ${s.disc ? 'stroke-dasharray="5 5"' : ''}/><text x="${w - 6}" y="${y(s.v.at(-1)) - 7}" text-anchor="end" font-size="10.5" fill="${s.c}" font-weight="700">${esc(s.n)} · ${fmt(s.v.at(-1))}</text>`).join('')}</svg>`);
}
const dec = (paso) => (paso < 1 ? (paso < 0.1 ? 2 : 1) : 0);
/** deslizador con etiqueta y valor; data-p lleva el nombre del parámetro */
export function deslizador(p, etiqueta, v, min, max, paso = 1, unidad = '') {
  return h`<label class="desliza"><span class="fila sep"><span>${etiqueta}</span><b class="num" data-v="${p}" data-u="${unidad}">${num(v, dec(paso))} ${unidad}</b></span><input type="range" data-p="${p}" min="${min}" max="${max}" step="${paso}" value="${v}"></label>`;
}
/** lee los [data-p] de un contenedor y llama a fn(valores) en cada cambio (y una vez al empezar) */
export function enlazarDeslizadores(raiz, fn) {
  const leer = () => Object.fromEntries([...raiz.querySelectorAll('input[data-p]')].map((i) => [i.dataset.p, Number(i.value)]));
  raiz.addEventListener('input', (e) => {
    const i = e.target.closest('input[data-p]'); if (!i) return;
    const b = raiz.querySelector(`[data-v="${i.dataset.p}"]`); if (b) b.textContent = `${num(+i.value, dec(+i.step))} ${b.dataset.u}`;
    fn(leer());
  });
  fn(leer());
}
export const pctTir = (x) => (x == null || !Number.isFinite(x) ? '—' : num(x * 100, 1) + ' %');
export function metrica(v, tipo) {
  if (v == null || !Number.isFinite(v)) return '—';
  return { pct: () => num(v * 100, 2) + ' %', eur: () => eurK(v * 100), x: () => num(v, 2) + '×', anos: () => num(v, 1) + ' años' }[tipo]?.() ?? num(v, 2);
}

/** la cascada de pagos como filas con barra de cobertura */
export function filasCascada(c) {
  return h`${c.filas.map((f) => h`<div class="cascada-f"><b>${f.codigo}</b><div class="bar" title="cubre ${num(f.cobertura * 100, 1)} % de su derecho"><i style="width:${Math.min(1, f.capitalCubierto) * (f.principal / f.derecho) * 100}%;background:var(--mint)"></i><i style="width:${Math.max(0, f.cobertura * f.derecho - f.principal) / f.derecho * 100}%;background:var(--acc)"></i></div><span class="num" style="text-align:right">${eurK(f.cobra * 100)}</span><span class="num ${f.cobertura > 0.999 ? 'ok' : f.capitalCubierto > 0.999 ? 'warn' : 'bad'}" style="text-align:right">${num(f.cobertura * 100, 0)} %</span></div>`)}
    <div class="fila sep" style="font-size:12px;margin-top:8px"><span class="dim">Excedente para el promotor</span><b class="num">${eurK(c.excedente * 100)}</b></div>`;
}
