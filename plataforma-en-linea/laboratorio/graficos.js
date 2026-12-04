// space.med · Laboratorio: dibujos en canvas (grafo de agentes, red neuronal, pérdidas, mapa de la cadena espacial) y SVG
// (curva de evolución). Sin dependencias.
import { dibujarIcono } from '/space.med/plataforma-en-linea/laboratorio/iconos.js';
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

export function lienzo(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (!cv.dataset.alto) cv.dataset.alto = cv.getAttribute('height') || 300; // el atributo cambia al escalar: se guarda el original
  const W = cv.clientWidth || 600, H = +cv.dataset.alto;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  return { g, W, H };
}
const alfa = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

// —— GRAFO DE AGENTES ——
export class Grafo {
  constructor(cv, onClic) {
    this.cv = cv; this.nodos = []; this.aristas = []; this.pulsos = []; this.activo = new Map(); this.onClic = onClic;
    cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; const n = this.nodos.find((q) => Math.hypot(q.x - x, q.y - y) < q.r + 4); if (n) this.onClic?.(n.id); });
    const bucle = () => { this.dibujar(); requestAnimationFrame(bucle); };
    requestAnimationFrame(bucle);
  }
  set(agentes, externos, inter) {
    this.agentes = agentes; this.externos = externos || []; this.inter = inter || {};
  }
  pulso(de, a, color) { if (de && a) this.pulsos.push({ de, a, t: 0, color }); this.activo.set(de, performance.now()); }
  #pos(W, H) {
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36, R2 = Math.min(W, H) * 0.47;
    const ns = this.agentes.map((a, i) => { const ang = -Math.PI / 2 + (i / this.agentes.length) * Math.PI * 2; return { ...a, x: cx + Math.cos(ang) * R * (W > H ? 1.25 : 1), y: cy + Math.sin(ang) * R, r: 22 }; });
    this.externos.forEach((a, i) => { const ang = Math.PI / 4 + (i / Math.max(1, this.externos.length)) * Math.PI * 0.5; ns.push({ ...a, x: cx + Math.cos(ang) * R2 * 1.3, y: cy + Math.sin(ang) * R2, r: 15 }); });
    return ns;
  }
  dibujar() {
    if (!this.agentes) return;
    const { g, W, H } = lienzo(this.cv);
    const ns = (this.nodos = this.#pos(W, H)); const por = Object.fromEntries(ns.map((n) => [n.id, n]));
    const max = Math.max(1, ...Object.values(this.inter));
    for (const [k, v] of Object.entries(this.inter)) {
      const [a, b] = k.split('>'); const A = por[a], B = por[b]; if (!A || !B) continue;
      g.strokeStyle = alfa(A.color || '#9aa3ad', 0.12 + 0.35 * (v / max)); g.lineWidth = 0.6 + 4 * Math.sqrt(v / max);
      const mx = (A.x + B.x) / 2 + (B.y - A.y) * 0.12, my = (A.y + B.y) / 2 - (B.x - A.x) * 0.12;
      g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(mx, my, B.x, B.y); g.stroke();
    }
    const ahora = performance.now();
    this.pulsos = this.pulsos.filter((p) => p.t < 1);
    for (const p of this.pulsos) {
      const A = por[p.de], B = por[p.a]; if (!A || !B) { p.t = 1; continue; }
      p.t += 0.012;
      const t = p.t, mx = (A.x + B.x) / 2 + (B.y - A.y) * 0.12, my = (A.y + B.y) / 2 - (B.x - A.x) * 0.12;
      const x = (1 - t) ** 2 * A.x + 2 * (1 - t) * t * mx + t * t * B.x, y = (1 - t) ** 2 * A.y + 2 * (1 - t) * t * my + t * t * B.y;
      g.fillStyle = p.color || A.color; g.shadowColor = p.color || A.color; g.shadowBlur = 14;
      g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0;
    }
    for (const n of ns) {
      const act = ahora - (this.activo.get(n.id) || 0) < 2500;
      if (act) { g.fillStyle = alfa(n.color, 0.18); g.beginPath(); g.arc(n.x, n.y, n.r + 10 + 3 * Math.sin(ahora / 160), 0, Math.PI * 2); g.fill(); }
      g.fillStyle = n.color; g.beginPath(); g.arc(n.x, n.y, n.r, 0, Math.PI * 2); g.fill();
      if (n.cerebro === 'claude') { g.strokeStyle = css('--amber'); g.lineWidth = 2.5; g.stroke(); }
      dibujarIcono(g, n.id, n.x, n.y, n.r * 1.15, '#021220', 2.2); // icono del agente (o enlace si es externo)
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = css('--t'); g.font = '600 12px "Segoe UI", system-ui'; g.fillText(n.nombre, n.x, n.y + n.r + 12);
      g.fillStyle = css('--t3'); g.font = '10px "Segoe UI", system-ui'; g.fillText((n.titulo || '').split(' (')[0], n.x, n.y + n.r + 25);
    }
  }
}

// —— RED NEURONAL ——
export function dibujarRed(cv, red) {
  const { g, W, H } = lienzo(cv);
  if (!red?.capas) return;
  const dims = red.arquitectura, L = dims.length, mx = 92, my = 16;
  const xs = dims.map((_, i) => mx + (i * (W - 2 * mx)) / (L - 1));
  const ys = dims.map((n) => Array.from({ length: n }, (_, j) => (n === 1 ? H / 2 : my + (j * (H - 2 * my)) / (n - 1))));
  const act = red.ejemplo?.activaciones;
  red.capas.forEach((c, k) => {
    const wmax = Math.max(0.01, ...c.W.map(Math.abs));
    for (let o = 0; o < c.nOut; o++) for (let i = 0; i < c.nIn; i++) {
      const w = c.W[o * c.nIn + i], a = Math.abs(w) / wmax; if (a < 0.06) continue;
      g.strokeStyle = w > 0 ? `rgba(0,174,234,${0.08 + 0.55 * a})` : `rgba(255,122,26,${0.08 + 0.55 * a})`; g.lineWidth = 0.4 + 1.6 * a;
      g.beginPath(); g.moveTo(xs[k], ys[k][i]); g.lineTo(xs[k + 1], ys[k + 1][o]); g.stroke();
    }
  });
  dims.forEach((n, k) => ys[k].forEach((y, j) => {
    const v = act?.[k]?.[j] ?? 0, a = Math.min(1, Math.abs(v));
    g.fillStyle = v >= 0 ? `rgba(0,216,164,${0.25 + 0.75 * a})` : `rgba(229,56,59,${0.25 + 0.75 * a})`;
    g.strokeStyle = css('--line2'); g.lineWidth = 1;
    g.beginPath(); g.arc(xs[k], y, k === 0 || k === L - 1 ? 6 : 5, 0, Math.PI * 2); g.fill(); g.stroke();
  }));
  g.font = '10.5px "Segoe UI", system-ui'; g.fillStyle = css('--t2'); g.textBaseline = 'middle';
  g.textAlign = 'right'; (red.entradas || []).forEach((t, j) => g.fillText(t, xs[0] - 10, ys[0][j]));
  g.textAlign = 'left'; (red.salidas || []).forEach((t, j) => g.fillText(t, xs[L - 1] + 10, ys[L - 1][j]));
  g.textAlign = 'center'; g.fillStyle = css('--t3');
  for (let k = 1; k < L - 1; k++) g.fillText(`oculta ${k} · ${dims[k]}`, xs[k], H - 5);
}

export function dibujarPerdida(cv, historia) {
  const { g, W, H } = lienzo(cv);
  const h = historia || []; if (h.length < 2) { g.fillStyle = css('--t3'); g.font = '12px system-ui'; g.fillText('Reuniendo escenarios para entrenar…', 10, H / 2); return; }
  const vals = h.flatMap((p) => [p.ent, p.val]).filter((v) => v > 0);
  const lo = Math.log10(Math.min(...vals)), hi = Math.log10(Math.max(...vals)) + 0.05;
  const X = (i) => 34 + (i / (h.length - 1)) * (W - 44), Y = (v) => 8 + (1 - (Math.log10(Math.max(v, 1e-9)) - lo) / Math.max(0.1, hi - lo)) * (H - 24);
  g.strokeStyle = css('--line'); g.lineWidth = 1; g.beginPath(); g.moveTo(34, H - 16); g.lineTo(W - 10, H - 16); g.stroke();
  let ultRotulo = -1e9; // el PBT actúa a menudo: la línea siempre (tenue), el rótulo solo si cabe
  h.forEach((p, i) => { if (p.c) { const rot = X(i) - ultRotulo > 42; if (rot) ultRotulo = X(i); g.strokeStyle = rot ? 'rgba(240,164,0,.7)' : 'rgba(240,164,0,.22)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i), 4); g.lineTo(X(i), H - 16); g.stroke(); g.setLineDash([]); if (rot) { g.fillStyle = css('--amber'); g.font = '9.5px system-ui'; g.fillText(p.c === 'ancho' ? '+neuronas' : p.c === 'pbt' ? 'PBT' : '+capa', X(i) + 3, 12); } } });
  for (const [k, col] of [['ent', css('--acc')], ['val', css('--mint')]]) {
    g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); h.forEach((p, i) => (i ? g.lineTo(X(i), Y(p[k])) : g.moveTo(X(i), Y(p[k])))); g.stroke();
  }
  g.fillStyle = css('--t3'); g.font = '9.5px system-ui'; g.fillText('pérdida (log) · entrenamiento', 36, H - 3); g.fillStyle = css('--mint'); g.fillText('validación', 190, H - 3);
}

// —— CURVA DE EVOLUCIÓN (SVG) ——
export function dibujarEvo(svg, historia) {
  const h = historia || []; const W = 600, H = 200;
  if (h.length < 2) { svg.innerHTML = `<text x="16" y="100" fill="currentColor" opacity=".5" font-size="13">Esperando a la primera generación…</text>`; return; }
  const series = [['mejor', '#00d8a4', 'aptitud (mejor)'], ['media', '#00aeea', 'aptitud (media)'], ['anualMejor', '#f0a400', 'rentab. anual del mejor'], ['cvarMejor', '#8b6dff', 'CVaR 5 % del mejor']];
  const vals = h.flatMap((p) => series.map(([k]) => p[k])).filter(Number.isFinite);
  const lo = Math.min(0, ...vals), hi = Math.max(...vals) * 1.08 || 1;
  const X = (i) => 34 + (i / (h.length - 1)) * (W - 44), Y = (v) => 10 + (1 - (v - lo) / (hi - lo)) * (H - 34);
  const c3 = css('--t3') || '#5f7894', c2 = css('--t2') || '#9db4cf', cl = css('--line2') || 'rgba(120,170,230,.25)';
  let s = `<line x1="34" x2="${W - 10}" y1="${Y(0)}" y2="${Y(0)}" stroke="${cl}"/>`;
  for (const t of [lo, (lo + hi) / 2, hi]) s += `<text x="2" y="${Y(t) + 4}" font-size="9.5" fill="${c3}">${(t * 100).toFixed(0)}%</text>`;
  for (const [k, col] of series) s += `<path d="${h.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[k] ?? 0).toFixed(1)).join('')}" fill="none" stroke="${col}" stroke-width="1.8" vector-effect="non-scaling-stroke"/>`;
  series.forEach(([, col, t], i) => { s += `<rect x="${40 + i * 140}" y="${H - 14}" width="9" height="9" rx="2" fill="${col}"/><text x="${53 + i * 140}" y="${H - 6}" font-size="10" fill="${c2}">${t}</text>`; });
  s += `<text x="${W - 12}" y="16" text-anchor="end" font-size="10" fill="${c3}">generación ${h.at(-1).gen}</text>`;
  svg.innerHTML = s;
}

// —— MAPA DE LA CADENA ESPACIAL ——
// Contorno esquemático de Mallorca (lon, lat), solo para situar: no es cartografía.
const MALLORCA = [[2.35, 39.58], [2.47, 39.70], [2.59, 39.76], [2.69, 39.80], [2.80, 39.86], [2.95, 39.91], [3.07, 39.92], [3.21, 39.96], [3.13, 39.91], [3.08, 39.87], [3.13, 39.85], [3.19, 39.86], [3.15, 39.82],
  [3.13, 39.76], [3.20, 39.73], [3.32, 39.73], [3.36, 39.74], [3.48, 39.71], [3.46, 39.63], [3.33, 39.54], [3.27, 39.43], [3.18, 39.33], [3.05, 39.26], [2.98, 39.32], [2.92, 39.37], [2.79, 39.37], [2.74, 39.50],
  [2.64, 39.57], [2.53, 39.50], [2.50, 39.48], [2.43, 39.53], [2.37, 39.54]];
const COL_EV = { documentado: '#00d8a4', anuncio: '#e86fb0', validar: '#f0a400', simulado: '#8b6dff', concepto: '#5f7894' };
export class Mapa {
  constructor(cv, onSel) {
    this.cv = cv; this.onSel = onSel; this.terrenos = []; this.consultas = []; this.zonas = []; this.zona = null; this.sel = null; this.nuevos = new Map();
    cv.addEventListener('click', (e) => { const r = cv.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top; let mejor = null, d = 14; for (const p of this.puntos || []) { const dd = Math.hypot(p.x - x, p.y - y); if (dd < d) { d = dd; mejor = p; } } if (mejor) this.onSel?.(mejor.id); });
    const bucle = () => { this.dibujar(); requestAnimationFrame(bucle); }; requestAnimationFrame(bucle);
  }
  set({ terrenos, consultas, zonas }) { if (terrenos) this.terrenos = terrenos; if (consultas) this.consultas = consultas; if (zonas) this.zonas = zonas; }
  nuevo(id) { this.nuevos.set(id, performance.now()); }
  dibujar() {
    const { g, W, H } = lienzo(this.cv);
    let caja;
    const zSel = this.zona && this.zonas.find((q) => q.id === this.zona);
    if (zSel) { const z = zSel; const dLa = (z.radio * 1.6) / 111320, dLo = dLa / Math.cos((z.lat * Math.PI) / 180); caja = [z.lon - dLo, z.lat - dLa, z.lon + dLo, z.lat + dLa]; }
    else if (this.vista === 'todo' && this.zonas.length) {
      // v2: todas las zonas en estudio (Península, islas…): caja que las contiene con margen
      const act = this.activas ? this.zonas.filter((z) => this.activas.has(z.id)) : this.zonas;
      const la = act.map((z) => z.lat), lo = act.map((z) => z.lon), m = 0.25;
      caja = [Math.min(...lo) - m, Math.min(...la) - m, Math.max(...lo) + m, Math.max(...la) + m];
    }
    else caja = [2.3, 39.22, 3.52, 40.0];
    const kx = Math.cos((((caja[1] + caja[3]) / 2) * Math.PI) / 180);
    const esc = Math.min((W - 20) / ((caja[2] - caja[0]) * kx), (H - 20) / (caja[3] - caja[1]));
    const ox = (W - (caja[2] - caja[0]) * kx * esc) / 2, oy = (H - (caja[3] - caja[1]) * esc) / 2;
    const P = (lon, lat) => [ox + (lon - caja[0]) * kx * esc, oy + (caja[3] - lat) * esc];
    // isla
    g.fillStyle = 'rgba(0,174,234,.06)'; g.strokeStyle = 'rgba(0,174,234,.35)'; g.lineWidth = 1.2;
    g.beginPath(); MALLORCA.forEach(([lo, la], i) => { const [x, y] = P(lo, la); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke();
    // zonas (solo las que se estudian, si se sabe cuáles son)
    for (const z of this.activas ? this.zonas.filter((q) => this.activas.has(q.id)) : this.zonas) {
      const [x, y] = P(z.lon, z.lat), r = (z.radio / 111320) * esc;
      g.strokeStyle = 'rgba(157,180,207,.35)'; g.setLineDash([4, 4]); g.beginPath(); g.arc(x, y, Math.max(r, 6), 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      if (!this.zona) { g.fillStyle = css('--t3'); g.font = '10px system-ui'; g.textAlign = 'left'; g.fillText(z.nombre.split(' · ').pop(), x + Math.max(r, 6) + 3, y + 3); }
    }
    // consultas a Catastro
    g.fillStyle = 'rgba(157,180,207,.35)';
    for (const c of this.consultas) { const [x, y] = P(c.lon, c.lat); g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill(); }
    // bloques (y la cadena que los une)
    const ahora = performance.now();
    this.puntos = this.terrenos.map((t) => { const [x, y] = P(t.lon, t.lat); return { id: t.id, x, y, t }; });
    g.strokeStyle = 'rgba(0,174,234,.16)'; g.lineWidth = 1; g.beginPath(); this.puntos.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    for (const p of this.puntos) {
      const col = COL_EV[p.t.evidencia] || '#9db4cf';
      if (this.zona && p.t.poligono?.length > 2) { g.fillStyle = alfa(col, 0.25); g.strokeStyle = col; g.beginPath(); p.t.poligono.forEach(([la, lo], i) => { const [x, y] = P(lo, la); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); g.stroke(); }
      const tn = this.nuevos.get(p.id); if (tn && ahora - tn < 4000) { const k = (ahora - tn) / 4000; g.strokeStyle = alfa(col, 1 - k); g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 6 + 30 * k, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = col; g.beginPath();
      if (p.t.evidencia === 'simulado') { g.rect(p.x - 4, p.y - 4, 8, 8); } else g.arc(p.x, p.y, p.id === this.sel ? 7 : 5, 0, Math.PI * 2);
      g.fill(); if (p.id === this.sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    }
    g.textAlign = 'left'; g.font = '10px system-ui'; let lx = 10;
    for (const [k, c] of Object.entries(COL_EV)) { g.fillStyle = c; g.fillRect(lx, H - 14, 8, 8); g.fillStyle = css('--t3'); g.fillText(k, lx + 11, H - 6); lx += 78; }
    g.fillStyle = css('--t3'); g.textAlign = 'right'; g.fillText(this.zona ? 'zona ampliada · polígonos de Catastro' : 'contorno esquemático', W - 8, H - 6);
  }
}
