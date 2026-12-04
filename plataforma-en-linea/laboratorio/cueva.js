// space.med · LA CUEVA DE AGENTES (v2): escena en vivo del laboratorio con profundidad, fuego de verdad y el proceso a la vista.
//  · los 11 agentes en anillo, en perspectiva (los del fondo más pequeños), con sombra en el suelo, aro de reputación, nivel,
//    bocadillo con lo que hacen, votos que flotan y rayos con estela cuando se dirigen a otro (actividad real del libro);
//  · la hoguera ilumina la cueva; a su alrededor, el ANILLO DEL PROCESO: cada proyecto vivo es una esfera de luz en su etapa
//    (propuesto → simulado → debate → auditado → comisión → consejo → aprobado); clic para abrir su expediente;
//  · arriba, dos estrados: el CONSEJO DE EXPERTOS y la COMISIÓN DE PROMOCIONES, que se encienden al deliberar;
//  · abajo, la línea de las últimas decisiones (gemas); los agentes externos (MCP) como satélites; paralaje con el ratón.
import { api, num, pct, rel, aplicarTema, toast } from '/space.med/plataforma-en-linea/comun/sm.js';
import { dibujarIcono, svgIcono } from '/space.med/plataforma-en-linea/laboratorio/iconos.js';

const $ = (s) => document.querySelector(s);
const S = { E: null, pos: new Map(), ultima: new Map(), rayos: [], brasas: [], flot: [], orbes: [], gemas: [], sel: null, hover: null, raton: [0.5, 0.5], delibera: { consejo: 0, comision: 0 }, t0: performance.now() };
const VOTO = { 'a favor': ['favor', '#00d8a4'], 'en contra': ['contra', '#e5383b'], 'abstención': ['abs', '#9db4cf'] };
const ETAPAS = [['propuesto', 'propuesto', '#5b8def'], ['simulado', 'simulado', '#41b8d5'], ['en debate', 'debate', '#f0a400'], ['auditado', 'auditado', '#9b7be8'], ['en comisión', 'comisión', '#ffb86b'], ['en consejo', 'consejo', '#ffd36b'], ['aprobado', 'aprobado', '#00d8a4']];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function pedir(ruta) {
  try { return await api(ruta); }
  catch (e) { if (e.estado !== 401) throw e; const s = await api('/space.med/plataforma-en-linea/api/salud'); if (!s.dev) throw e; await api('/space.med/plataforma-en-linea/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'direccion', como: 'laboratorio' } }); return api(ruta); }
}
const rotulo = () => { $('#bTema').textContent = document.documentElement.dataset.tema === 'dia' ? 'Modo oscuro' : 'Modo claro'; };
aplicarTema(); rotulo();
$('#bTema').onclick = () => { aplicarTema(document.documentElement.dataset.tema === 'dia' ? 'noche' : 'dia'); rotulo(); };

// —— datos ——
async function cargar() {
  S.E = await pedir('/space.med/plataforma-en-linea/api/laboratorio/estado');
  for (const it of S.E.actividad.slice(-40)) S.ultima.set(it.de, { texto: it.texto, ts: Date.parse(it.ts) - 60000 });
  pintarCabecera(); pintarTicker();
}
function pintarCabecera() {
  const r = S.E.resumen, vivos = S.E.proyectos.filter((p) => ETAPAS.slice(0, 6).some(([e]) => e === p.estado)).length;
  const k = (v, t) => `<div><b>${v}</b>${t}</div>`;
  $('#kpis').innerHTML = k(num(r.turno), 'turno') + k(num(vivos), 'en curso') + k(num(r.aprobados), 'aprobados') + k(`${num(r.islas)} · ${num(r.zonasActivas)}`, 'islas · zonas') + k(pct(r.fiabilidad, 0), 'fiabilidad de la red');
}
const nombre = (id) => S.E?.agentes.find((a) => a.id === id)?.nombre || S.E?.externos.find((a) => a.id === id)?.nombre || ({ consejo: 'Consejo', comision: 'Comisión' })[id] || id;
function pintarTicker() { $('#ticker').innerHTML = S.E.actividad.slice(-6).reverse().map((it) => `<span><b>${esc(nombre(it.de))}</b>${it.a ? ' → ' + esc(nombre(it.a)) : ''}: ${esc(it.texto.slice(0, 110))}</span>`).join(''); }
const colorDe = (id) => S.E.agentes.find((a) => a.id === id)?.color || '#9aa3ad';

function escuchar() {
  const es = new EventSource('/space.med/plataforma-en-linea/api/laboratorio/eventos?canal=consola');
  es.onopen = () => $('#vivo').classList.remove('off');
  es.onerror = () => { $('#vivo').classList.add('off'); es.close(); setTimeout(escuchar, 3000); };
  es.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.tipo === 'actividad') {
      const it = e.it; S.E.actividad.push(it); if (S.E.actividad.length > 120) S.E.actividad.shift();
      S.ultima.set(it.de, { texto: it.texto, ts: Date.now() });
      if (it.a && S.pos.has(it.de) && S.pos.has(it.a)) S.rayos.push({ de: it.de, a: it.a, t: 0, color: colorDe(it.de), estela: [] });
      if (it.de === 'consejo' || it.de === 'comision') S.delibera[it.de] = Date.now();
      pintarTicker(); if (S.sel === it.de) pintarPerfil();
    } else if (e.tipo === 'debate') { const p = S.pos.get(e.it.agente); if (p) { const [, col] = VOTO[e.it.voto] || ['', '#9db4cf']; S.flot.push({ x: p.x, y: p.y - p.r - 18, texto: e.it.voto, color: col, t: 0 }); } }
    else if (e.tipo === 'turno') { S.E.resumen = e.resumen; pintarCabecera(); }
    else if (e.tipo === 'proyecto') refrescar();
  };
}
let tRef = 0;
async function refrescar() { if (Date.now() - tRef < 2500) return; tRef = Date.now(); try { const E = await pedir('/space.med/plataforma-en-linea/api/laboratorio/estado'); E.actividad = S.E.actividad; S.E = E; pintarCabecera(); if (S.sel) pintarPerfil(); } catch {} }
setInterval(refrescar, 12000);

// —— escena ——
const cv = $('#cv'), g = cv.getContext('2d');
function tam() { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); S.roca = null; } g.setTransform(dpr, 0, 0, dpr, 0, 0); return { W: r.width, H: r.height }; }
const alfa = (hex, a) => { const n = parseInt(String(hex).replace('#', ''), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function rr(x, y, w, hh, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function envolver(texto, ancho, maxL) { const pal = texto.split(' '), l = []; let a = ''; for (const p of pal) { const t = a ? a + ' ' + p : p; if (g.measureText(t).width > ancho && a) { l.push(a); a = p; if (l.length === maxL) break; } else a = t; } if (l.length < maxL && a) l.push(a); if (l.length === maxL && pal.join(' ').length > l.join(' ').length) l[maxL - 1] = l[maxL - 1].replace(/.{0,2}$/, '…'); return l; }
// rocas: estalactitas arriba y estalagmitas a los lados (fijas para cada tamaño)
function rocas(W, H) {
  if (S.roca && S.roca.W === W && S.roca.H === H) return S.roca;
  let sem = 7; const r = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  const arriba = [[0, 0]]; for (let x = 0; x <= W; x += 18 + r() * 26) { arriba.push([x, 6 + r() * 18]); if (r() < 0.32) { const w = 8 + r() * 14; arriba.push([x + w / 2, 30 + r() * 70], [x + w, 8 + r() * 14]); } } arriba.push([W, 0]);
  const izq = [[0, H]]; for (let y = H; y > H * 0.45; y -= 22 + r() * 30) izq.push([10 + r() * 40, y]); izq.push([0, H * 0.45]);
  const der = [[W, H]]; for (let y = H; y > H * 0.45; y -= 22 + r() * 30) der.push([W - 10 - r() * 40, y]); der.push([W, H * 0.45]);
  return (S.roca = { W, H, arriba, izq, der });
}
const poli = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };

function llama(cx, cy, t, escala) {
  for (let k = 0; k < 6; k++) {
    const fase = t * (5 + k) + k * 1.7, w = (26 - k * 3) * escala, hh = (70 + 26 * Math.sin(fase) + k * 8) * escala, dx = Math.sin(t * 3 + k) * 6 * escala + (k - 2.5) * 5 * escala;
    const gr = g.createLinearGradient(cx, cy, cx, cy - hh);
    gr.addColorStop(0, k < 2 ? 'rgba(255,240,180,.95)' : 'rgba(255,190,80,.85)'); gr.addColorStop(0.5, 'rgba(255,120,30,.55)'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx + dx - w, cy);
    g.bezierCurveTo(cx + dx - w, cy - hh * 0.4, cx + dx - w * 0.2, cy - hh * 0.7, cx + dx + Math.sin(fase * 1.3) * 6, cy - hh);
    g.bezierCurveTo(cx + dx + w * 0.2, cy - hh * 0.7, cx + dx + w, cy - hh * 0.4, cx + dx + w, cy); g.closePath(); g.fill();
  }
}

function dibujar() {
  if (!S.E) return requestAnimationFrame(dibujar);
  const { W, H } = tam(), t = (performance.now() - S.t0) / 1000, claro = document.documentElement.dataset.tema === 'dia';
  const T = claro ? '#1d1408' : '#eef4fb', T2 = claro ? '#5a4a33' : '#9db4cf', px = (S.raton[0] - 0.5) * 14, py = (S.raton[1] - 0.5) * 8;
  // —— disposición ——
  const yConsejo = 34, yComision = 116, R0 = Math.max(16, Math.min(30, Math.min(W, H) / 25));
  const top = yComision + 70, bot = H - 104, cx = W / 2 + px * 0.3;
  const ry = Math.max(90, Math.min(260, (bot - top) / 2 - R0)), cy = top + ry + R0 * 0.6, rx = Math.max(150, Math.min(600, (W - (W > 950 ? 300 : 140)) / 2));
  // —— fondo de cueva ——
  const fondo = g.createRadialGradient(cx, cy, 30, cx, cy, Math.max(W, H) * 0.8);
  if (claro) { fondo.addColorStop(0, '#fff3dd'); fondo.addColorStop(0.5, '#ead8b8'); fondo.addColorStop(1, '#b89c74'); }
  else { fondo.addColorStop(0, '#2a1a0a'); fondo.addColorStop(0.3, '#120f14'); fondo.addColorStop(1, '#010205'); }
  g.fillStyle = fondo; g.fillRect(0, 0, W, H);
  // suelo
  const suelo = g.createRadialGradient(cx, cy + ry * 0.2, 10, cx, cy + ry * 0.2, rx * 1.3);
  suelo.addColorStop(0, claro ? 'rgba(255,214,150,.55)' : 'rgba(255,140,50,.20)'); suelo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = suelo; g.beginPath(); g.ellipse(cx, cy + ry * 0.15, rx * 1.25, ry * 1.25, 0, 0, Math.PI * 2); g.fill();
  // rocas con paralaje
  const RO = rocas(W, H); g.save(); g.translate(px * 0.6, py * 0.4);
  g.fillStyle = claro ? '#8a6e4a' : '#05070b'; poli(RO.arriba); g.fill(); poli(RO.izq); g.fill(); poli(RO.der); g.fill(); g.restore();
  // —— estrados: consejo y comisión ——
  const estrado = (lista, y, tipo, etiqueta, icono) => {
    const enc = Date.now() - S.delibera[tipo] < 9000, paso = Math.min(108, (W - 80) / Math.max(1, lista.length));
    g.fillStyle = enc ? '#f0a400' : T2; g.font = '600 10.5px "Segoe UI", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(enc ? `${etiqueta} DELIBERA` : etiqueta, W / 2, y - 22);
    lista.forEach((c, i) => {
      const x = W / 2 + (i - (lista.length - 1) / 2) * paso + px * 0.2, r = 15;
      if (enc) { const hal = g.createRadialGradient(x, y, 4, x, y, 34); hal.addColorStop(0, alfa(c.color || '#ffd36b', 0.55)); hal.addColorStop(1, alfa(c.color || '#ffd36b', 0)); g.fillStyle = hal; g.beginPath(); g.arc(x, y, 34, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = alfa(c.color || '#d9e2ec', enc ? 0.95 : 0.4); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      dibujarIcono(g, icono, x, y, 15, '#021220', 2);
      g.fillStyle = T; g.font = '600 10px "Segoe UI", system-ui'; g.fillText(c.nombre, x, y + 24);
      g.fillStyle = T2; g.font = '9px "Segoe UI", system-ui'; g.fillText(c.titulo.replace(' (IA)', '').replace(/^Consejer[oa] (de )?/, '').replace('Presidencia independiente', 'presidencia').slice(0, 26), x, y + 35);
    });
  };
  estrado(S.E.consejo || [], yConsejo, 'consejo', 'CONSEJO DE EXPERTOS', 'consejo');
  estrado(S.E.comision || [], yComision, 'comision', 'COMISIÓN DE PROMOCIONES (3+ viviendas)', 'consejo');
  // —— anillo del proceso y esferas de los proyectos ——
  const rpx = rx * 0.42, rpy = ry * 0.42, n = ETAPAS.length, a0 = Math.PI * 0.62;
  const angEtapa = (i) => a0 + (i / n) * Math.PI * 2;
  ETAPAS.forEach(([, et, col], i) => {
    g.strokeStyle = alfa(col, 0.35); g.lineWidth = 6; g.beginPath(); g.ellipse(cx, cy, rpx, rpy, 0, angEtapa(i) + 0.03, angEtapa(i + 1) - 0.03); g.stroke();
    const am = (angEtapa(i) + angEtapa(i + 1)) / 2; g.fillStyle = alfa(col, 0.9); g.font = '600 9.5px "Segoe UI", system-ui'; g.fillText(et, cx + Math.cos(am) * (rpx + 16), cy + Math.sin(am) * (rpy + 12));
  });
  const vivos = S.E.proyectos.filter((p) => ETAPAS.some(([e]) => e === p.estado) && (p.estado !== 'aprobado' || Date.now() - Date.parse(p.creado) < 6 * 3600e3)).slice(-14);
  S.orbes = vivos.map((p, k) => {
    const i = ETAPAS.findIndex(([e]) => e === p.estado), mismos = vivos.filter((q) => q.estado === p.estado), j = mismos.indexOf(p);
    const am = angEtapa(i) + ((j + 1) / (mismos.length + 1)) * (angEtapa(i + 1) - angEtapa(i));
    return { p, x: cx + Math.cos(am) * rpx, y: cy + Math.sin(am) * rpy, col: ETAPAS[i][2], k };
  });
  for (const o of S.orbes) {
    const pul = 1 + 0.15 * Math.sin(t * 3 + o.k);
    const hal = g.createRadialGradient(o.x, o.y, 1, o.x, o.y, 16 * pul); hal.addColorStop(0, alfa(o.col, 0.95)); hal.addColorStop(1, alfa(o.col, 0));
    g.fillStyle = hal; g.beginPath(); g.arc(o.x, o.y, 16 * pul, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(o.x, o.y, 3.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = T; g.font = '600 9.5px "Segoe UI", system-ui'; g.fillText(o.p.id, o.x, o.y - 14);
  }
  // —— hoguera ——
  const luz = g.createRadialGradient(cx, cy, 6, cx, cy, 170); luz.addColorStop(0, 'rgba(255,210,120,.55)'); luz.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = luz; g.beginPath(); g.arc(cx, cy, 170, 0, Math.PI * 2); g.fill();
  g.fillStyle = claro ? '#5a3a12' : '#2b1608'; g.beginPath(); g.ellipse(cx, cy + 6, 26, 7, 0, 0, Math.PI * 2); g.fill(); // leña
  llama(cx, cy + 4, t, Math.max(0.55, Math.min(1, ry / 220)));
  if (S.brasas.length < 80) S.brasas.push({ x: cx + (Math.random() - 0.5) * 40, y: cy - 10, v: 0.5 + Math.random() * 1.4, r: 0.8 + Math.random() * 1.8, vida: 1 });
  for (const b of S.brasas) { b.y -= b.v; b.x += Math.sin((b.y + t * 40) / 26) * 0.5; b.vida -= 0.007; }
  S.brasas = S.brasas.filter((b) => b.vida > 0);
  for (const b of S.brasas) { g.fillStyle = `rgba(255,${150 + Math.round(80 * b.vida)},60,${b.vida * 0.85})`; g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); }
  // —— agentes en perspectiva ——
  const ags = S.E.agentes; S.pos.clear();
  ags.forEach((a, i) => {
    const ang = -Math.PI / 2 + (i / ags.length) * Math.PI * 2 + 0.2, x = cx + Math.cos(ang) * rx, y = cy + Math.sin(ang) * ry;
    const prof = (y - (cy - ry)) / (2 * ry), s = 0.74 + 0.36 * prof;
    S.pos.set(a.id, { x: x + px * (0.4 + prof), y, r: R0 * s, s, prof, a });
  });
  if (W > 950) S.E.externos.forEach((a, i) => S.pos.set(a.id, { x: 92, y: top + 30 + i * 74, r: 15, s: 0.8, prof: 0.5, a, ext: true }));
  else if (S.E.externos.length) { g.fillStyle = T2; g.font = '11px "Segoe UI", system-ui'; g.textAlign = 'right'; g.fillText(`+ ${S.E.externos.length} agentes externos por MCP`, W - 14, H - 54); g.textAlign = 'center'; }
  // rayos con estela
  S.rayos = S.rayos.filter((r) => (r.t += 0.016) < 1.3);
  for (const r of S.rayos) {
    const A = S.pos.get(r.de), B = S.pos.get(r.a); if (!A || !B) continue;
    const mx = (A.x + B.x) / 2 + (cy - (A.y + B.y) / 2) * 0.4, my = (A.y + B.y) / 2 - (cx - (A.x + B.x) / 2) * 0.4 - 30, k = Math.min(1, r.t);
    g.strokeStyle = alfa(r.color, 0.35 * (1.3 - r.t)); g.lineWidth = 1.5; g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(mx, my, B.x, B.y); g.stroke();
    const x = (1 - k) ** 2 * A.x + 2 * (1 - k) * k * mx + k * k * B.x, y = (1 - k) ** 2 * A.y + 2 * (1 - k) * k * my + k * k * B.y;
    r.estela.push([x, y]); if (r.estela.length > 18) r.estela.shift();
    r.estela.forEach(([ex, ey], i) => { g.fillStyle = alfa(r.color, (i / r.estela.length) * 0.7 * (1.3 - r.t)); g.beginPath(); g.arc(ex, ey, 1 + (i / r.estela.length) * 4, 0, Math.PI * 2); g.fill(); });
  }
  // de atrás hacia delante
  const orden = [...S.pos.entries()].sort((a, b) => a[1].y - b[1].y);
  for (const [id, p] of orden) {
    const a = p.a, u = S.ultima.get(id), activo = u && Date.now() - u.ts < 4500, sel = S.sel === id, hov = S.hover === id;
    const bob = Math.sin(t * 1.5 + p.x * 0.01) * 3 * p.s, y = p.y + bob, col = a.color || '#9aa3ad';
    // sombra en el suelo, alejándose del fuego
    if (!p.ext) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1; g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(p.x + (dx / d) * p.r * 0.7, p.y + p.r * 0.95 + (dy / d) * p.r * 0.25, p.r * 0.95, p.r * 0.3, Math.atan2(dy, dx), 0, Math.PI * 2); g.fill(); }
    if (activo || sel || hov) { const hal = g.createRadialGradient(p.x, y, p.r * 0.5, p.x, y, p.r * 2.6); hal.addColorStop(0, alfa(col, 0.5)); hal.addColorStop(1, alfa(col, 0)); g.fillStyle = hal; g.beginPath(); g.arc(p.x, y, p.r * 2.6, 0, Math.PI * 2); g.fill(); }
    if (!p.ext) { const rep = a.reputacion ?? 0.5, c2 = rep < 0.45 ? '#e5383b' : rep < 0.6 ? '#f0a400' : '#00d8a4'; g.lineWidth = 3.5 * p.s; g.strokeStyle = claro ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(p.x, y, p.r + 6 * p.s, 0, Math.PI * 2); g.stroke(); g.strokeStyle = c2; g.beginPath(); g.arc(p.x, y, p.r + 6 * p.s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rep); g.stroke(); }
    // cuerpo con luz del fuego (lado que mira a la hoguera más claro)
    const ang = Math.atan2(cy - p.y, cx - p.x), cuerpo = g.createRadialGradient(p.x + Math.cos(ang) * p.r * 0.45, y + Math.sin(ang) * p.r * 0.45, p.r * 0.1, p.x, y, p.r * 1.05);
    cuerpo.addColorStop(0, '#fff6e0'); cuerpo.addColorStop(0.25, col); cuerpo.addColorStop(1, alfa(col, 0.75));
    g.globalAlpha = 0.55 + 0.45 * p.prof; g.fillStyle = cuerpo; g.shadowColor = col; g.shadowBlur = activo ? 24 : 6; g.beginPath(); g.arc(p.x, y, p.r, 0, Math.PI * 2); g.fill(); g.shadowBlur = 0; g.globalAlpha = 1;
    if (sel || hov) { g.strokeStyle = T; g.lineWidth = 2; g.stroke(); }
    dibujarIcono(g, p.ext ? 'externo' : id, p.x, y, p.r * 1.1, '#021220', 2.2);
    if (!p.ext) { g.fillStyle = claro ? '#fff' : '#0b1626'; g.beginPath(); g.arc(p.x + p.r * 0.78, y - p.r * 0.78, 9 * p.s + 2, 0, Math.PI * 2); g.fill(); g.fillStyle = T; g.font = `700 ${Math.round(10 * p.s)}px "Segoe UI", system-ui`; g.fillText(String(a.nivel || 1), p.x + p.r * 0.78, y - p.r * 0.78 + 0.5); }
    g.fillStyle = T; g.font = `700 ${Math.round((p.ext ? 11 : 13) * (0.85 + 0.2 * p.prof))}px "Segoe UI", system-ui`; g.fillText(p.ext && a.nombre.length > 24 ? a.nombre.slice(0, 23) + '…' : a.nombre, p.x, y + p.r + 16 * p.s);
    if (!p.ext) { g.fillStyle = T2; g.font = `${Math.round(10.5 * (0.85 + 0.2 * p.prof))}px "Segoe UI", system-ui`; g.fillText((a.titulo || '').split(' (')[0], p.x, y + p.r + 29 * p.s); if (a.cerebro === 'claude') { g.fillStyle = '#f0a400'; g.font = '700 9px "Segoe UI", system-ui'; g.fillText('CLAUDE', p.x, y + p.r + 41 * p.s); } }
    if (activo && !hov) {
      g.font = '11.5px "Segoe UI", system-ui'; const lin = envolver(u.texto, 210, 3), w = 228, hh = 14 + lin.length * 15, bx = Math.min(W - w - 8, Math.max(8, p.x - w / 2)), by = y - p.r - 16 - hh;
      g.globalAlpha = Math.min(1, (4500 - (Date.now() - u.ts)) / 800);
      g.fillStyle = claro ? 'rgba(255,255,255,.95)' : 'rgba(10,22,38,.94)'; g.strokeStyle = alfa(col, 0.8); g.lineWidth = 1.2; rr(bx, by, w, hh, 10); g.fill(); g.stroke();
      g.fillStyle = T; g.textAlign = 'left'; lin.forEach((l, i) => g.fillText(l, bx + 9, by + 14 + i * 15)); g.textAlign = 'center'; g.globalAlpha = 1;
    }
  }
  // votos que flotan
  S.flot = S.flot.filter((f) => (f.t += 0.012) < 1);
  for (const f of S.flot) { g.globalAlpha = 1 - f.t; g.fillStyle = f.color; g.font = '700 12px "Segoe UI", system-ui'; const w = g.measureText(f.texto).width + 16; rr(f.x - w / 2, f.y - 40 * f.t - 10, w, 20, 10); g.fill(); g.fillStyle = '#021220'; g.fillText(f.texto, f.x, f.y - 40 * f.t); g.globalAlpha = 1; }
  // línea de decisiones (gemas)
  const dec = S.E.proyectos.filter((p) => ['aprobado', 'en campaña', 'campaña cerrada', 'rechazado'].includes(p.estado)).slice(-26);
  const yG = H - 42, pasoG = Math.min(28, (W - 200) / Math.max(1, dec.length));
  g.fillStyle = T2; g.font = '600 10px "Segoe UI", system-ui'; g.textAlign = 'left'; g.fillText('ÚLTIMAS DECISIONES', 16, yG); g.textAlign = 'center';
  S.gemas = dec.map((p, i) => ({ p, x: 140 + i * pasoG, y: yG }));
  for (const gm of S.gemas) {
    const ok = gm.p.estado !== 'rechazado', col = ok ? (gm.p.consejo?.veredicto === 'definitiva' ? '#00d8a4' : '#7fe3c4') : '#e5383b';
    g.save(); g.translate(gm.x, gm.y); g.rotate(Math.PI / 4); g.fillStyle = col; g.shadowColor = col; g.shadowBlur = S.hover === gm.p.id ? 14 : 4; g.fillRect(-5, -5, 10, 10); g.restore(); g.shadowBlur = 0;
  }
  // tarjeta rápida al pasar
  const hv = S.hover && (S.pos.get(S.hover) || S.orbes.find((o) => o.p.id === S.hover) || S.gemas.find((x) => x.p.id === S.hover));
  if (hv) {
    const lines = hv.a ? [hv.a.nombre + ' · ' + (hv.a.titulo || '').split(' (')[0], hv.a.reputacion != null ? `reputación ${pct(hv.a.reputacion, 0)} · nivel ${hv.a.nivel || 1} · ${num(hv.a.acciones || 0)} acciones` : 'agente externo (MCP)', hv.a.cerebro ? `cerebro ${hv.a.cerebro}` : '']
      : [hv.p.id + ' · ' + hv.p.estado, hv.p.nombre.slice(0, 46), hv.p.sim ? `${pct(hv.p.sim.anual, 1)} anual · P(pérdida) ${pct(hv.p.sim.probPerdida, 1)}` : '', 'clic: abrir el expediente'];
    g.font = '11.5px "Segoe UI", system-ui'; const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 20, hh = 10 + lines.filter(Boolean).length * 16;
    const bx = Math.min(W - w - 8, (hv.x || 0) + 18), by = Math.max(8, (hv.y || 0) - hh - 10);
    g.fillStyle = claro ? 'rgba(255,255,255,.97)' : 'rgba(8,18,32,.96)'; g.strokeStyle = 'rgba(240,164,0,.6)'; rr(bx, by, w, hh, 9); g.fill(); g.stroke();
    g.fillStyle = T; g.textAlign = 'left'; lines.filter(Boolean).forEach((l, i) => { g.font = i ? '11.5px "Segoe UI", system-ui' : '700 12px "Segoe UI", system-ui'; g.fillText(l, bx + 10, by + 14 + i * 16); }); g.textAlign = 'center';
  }
  requestAnimationFrame(dibujar);
}

// —— interacción ——
function bajo(x, y) {
  for (const [id, p] of [...S.pos.entries()].sort((a, b) => b[1].y - a[1].y)) if (Math.hypot(p.x - x, p.y - y) < p.r + 8) return id;
  for (const o of S.orbes) if (Math.hypot(o.x - x, o.y - y) < 12) return o.p.id;
  for (const gm of S.gemas) if (Math.abs(gm.x - x) < 9 && Math.abs(gm.y - y) < 9) return gm.p.id;
  return null;
}
cv.addEventListener('mousemove', (e) => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; S.raton = [x / r.width, y / r.height]; S.hover = bajo(x, y); cv.style.cursor = S.hover ? 'pointer' : 'default'; });
cv.addEventListener('mouseleave', () => { S.hover = null; });
cv.addEventListener('click', (e) => {
  const r = cv.getBoundingClientRect(), id = bajo(e.clientX - r.left, e.clientY - r.top);
  if (id && /^P-\d+/.test(id)) { open('/space.med/plataforma-en-linea/laboratorio/#' + id, '_blank'); return; }
  S.sel = id; pintarPerfil();
});

// —— ficha del agente ——
function radar(R, color) {
  const ejes = ['audacia', 'rigor', 'optimismo'], c = 70, rad = 56, pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; return [c + Math.cos(a) * rad * v, c + Math.sin(a) * rad * v]; };
  const p = (vals) => vals.map((v, i) => pt(i, v).join(',')).join(' ');
  return `<svg viewBox="0 0 140 150" width="180" height="190">${[0.33, 0.66, 1].map((k) => `<polygon points="${p([k, k, k])}" fill="none" stroke="currentColor" stroke-opacity=".15"/>`).join('')}
    <polygon points="${p(ejes.map((k) => R[k] ?? 0.5))}" fill="${color}" fill-opacity=".35" stroke="${color}" stroke-width="2"/>
    ${ejes.map((k, i) => { const [x, y] = pt(i, 1.22); return `<text x="${x}" y="${y + 3}" font-size="10" text-anchor="middle" fill="currentColor">${k} ${Math.round((R[k] ?? 0) * 100)}</text>`; }).join('')}</svg>`;
}
function pintarPerfil() {
  const el = $('#perfil'), id = S.sel; if (!id) { el.hidden = true; return; }
  const a = S.E.agentes.find((x) => x.id === id) || S.E.externos.find((x) => x.id === id); if (!a) { el.hidden = true; return; }
  const acts = S.E.actividad.filter((x) => x.de === id).slice(-8).reverse();
  const votos = S.E.proyectos.slice(-12).reverse().map((p) => ({ p, d: p.debate.filter((d) => d.agente === id).at(-1) })).filter((x) => x.d).slice(0, 8);
  const cal = a.calibracion || { votos: 0, aciertos: 0 };
  el.hidden = false;
  el.innerHTML = `<button class="btn fant peq cerrar" id="cerrarPerfil">Cerrar</button>
    <div class="cab"><div class="av" style="--c:${a.color}">${svgIcono(a.rol === 'externo' ? 'externo' : id, 30, '#021220')}</div><div><div class="eti">${esc(a.titulo || '')}</div><h2>${esc(a.nombre)}</h2></div></div>
    <div class="lema">«${esc(a.lema || '')}»</div>
    ${a.rasgos ? `<div style="display:flex;justify-content:center;color:var(--t2)">${radar(a.rasgos, a.color)}</div>
      <div class="fila"><span>Reputación (aciertos frente al consejo)</span><b>${pct(a.reputacion ?? 0.5, 0)} · ${cal.aciertos}/${cal.votos}</b></div>
      <div class="fila"><span>Peso de su voto en el comité</span><b>× ${num(0.5 + (a.reputacion ?? 0.5), 2)}</b></div>
      <div class="fila"><span>Nivel · experiencia</span><b>${a.nivel || 1} · ${num(a.experiencia || 0)}</b></div>
      <div class="fila"><span>Cerebro</span><b>${a.cerebro === 'claude' ? 'Claude' : 'local'}</b></div>` : ''}
    <div class="fila"><span>Acciones</span><b>${num(a.acciones || 0)}</b></div>
    <div class="eti" style="margin-top:10px">Votos recientes</div><div>${votos.length ? votos.map(({ p, d }) => `<span class="voto-c ${(VOTO[d.voto] || ['abs'])[0]}" title="${esc(p.nombre)}">${p.id} · ${esc(d.voto)}</span>`).join('') : '<span class="dim">—</span>'}</div>
    <div class="eti" style="margin-top:10px">Lo último que ha hecho</div>${acts.map((x) => `<div class="act">${esc(x.texto)}<div class="t">${rel(x.ts)}${x.a ? ' · con ' + esc(nombre(x.a)) : ''}</div></div>`).join('') || '<div class="dim">—</div>'}`;
  $('#cerrarPerfil').onclick = () => { S.sel = null; pintarPerfil(); };
}

cargar().then(() => { escuchar(); requestAnimationFrame(dibujar); }).catch((e) => { console.error(e); toast('No se pudo cargar la cueva: ' + e.message, 'bad', 9000); });
