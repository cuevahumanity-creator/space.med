// space.med · DENTRO DE LA RED NEURONAL del laboratorio: explorador interactivo de un miembro del conjunto.
// Neuronas y conexiones («hilos») con zoom y desplazamiento; al pasar por una neurona se iluminan sus hilos y aparece su tarjeta
// (sesgo, activación, de dónde le llega y adónde envía); en modo «flujo» los hilos se ven por su contribución (peso × activación)
// para el ejemplo elegido y la señal viaja de las entradas a la predicción. Solo lectura.
import { api, h, toast, num, pct, aplicarTema } from '/space.med/plataforma-en-linea/comun/sm.js';

const $ = (s) => document.querySelector(s);
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const S = { D: null, miembro: null, ejemplo: null, modo: 'pesos', umbral: 0.18, vista: { k: 1, tx: 0, ty: 0 }, hover: null, fijo: null, nodos: [], aristas: [], parts: [] };

// —— sesión (desarrollo: entra como dirección si hace falta, igual que el laboratorio) ——
async function pedir(ruta) {
  try { return await api(ruta); }
  catch (e) { if (e.estado !== 401) throw e; const s = await api('/space.med/plataforma-en-linea/api/salud'); if (!s.dev) throw e; await api('/space.med/plataforma-en-linea/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'direccion', como: 'laboratorio' } }); return api(ruta); }
}

// —— tema ——
const rotulo = () => { $('#bTema').textContent = document.documentElement.dataset.tema === 'dia' ? 'Modo oscuro' : 'Modo claro'; };
aplicarTema(); rotulo();
$('#bTema').onclick = () => { aplicarTema(document.documentElement.dataset.tema === 'dia' ? 'noche' : 'dia'); rotulo(); };

// —— datos ——
async function cargar() {
  const q = new URLSearchParams(); if (S.miembro) q.set('miembro', S.miembro); if (S.ejemplo) q.set('ejemplo', S.ejemplo);
  S.D = await pedir('/space.med/plataforma-en-linea/api/laboratorio/red/explorar?' + q);
  S.miembro = S.D.miembro; S.ejemplo = S.D.ejemplo?.id || null;
  $('#selMiembro').innerHTML = S.D.miembros.map((m) => `<option value="${m.id}" ${m.id === S.miembro ? 'selected' : ''}>${m.id} · ${m.arquitectura.join('-')}${m.mejor ? ' (la mejor)' : ''}</option>`).join('');
  $('#selEjemplo').innerHTML = S.D.ejemplos.map((e) => `<option value="${e.id}" ${e.id === S.ejemplo ? 'selected' : ''}>${esc(e.nombre)} · ${e.estado}</option>`).join('');
  S.fijo = null; S.hover = null; montar(); encuadrar(); pintarLado();
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
$('#selMiembro').onchange = (e) => { S.miembro = e.target.value; cargar(); };
$('#selEjemplo').onchange = (e) => { S.ejemplo = e.target.value; cargar(); };
$('#modo').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; S.modo = b.dataset.m; [...$('#modo').children].forEach((x) => x.classList.toggle('on', x === b)); S.parts = []; };
$('#umbral').oninput = (e) => { S.umbral = +e.target.value; };

// —— geometría (en coordenadas del «mundo»: 1000 de ancho) ——
const nombreNodo = (L, j) => { const D = S.D, nL = D.arquitectura.length; return L === 0 ? D.entradas[j] : L === nL - 1 ? D.salidas[j] : `oculta ${L} · n${j + 1}`; };
function montar() {
  const D = S.D, dims = D.arquitectura, nL = dims.length, W = 1000, Hm = Math.max(560, Math.max(...dims) * 26);
  const xs = dims.map((_, L) => 170 + (L * (W - 340)) / (nL - 1));
  S.nodos = []; S.alto = Hm;
  dims.forEach((n, L) => { for (let j = 0; j < n; j++) S.nodos.push({ L, j, x: xs[L], y: n === 1 ? Hm / 2 : 30 + (j * (Hm - 60)) / (n - 1), r: L === 0 || L === nL - 1 ? 8 : 6, nombre: nombreNodo(L, j) }); });
  const por = (L, j) => S.nodos.find((q) => q.L === L && q.j === j);
  S.aristas = [];
  D.capas.forEach((c, L) => {
    const act = D.ejemplo?.activaciones?.[L];
    let maxW = 1e-9; for (const w of c.W) maxW = Math.max(maxW, Math.abs(w));
    const contrib = [];
    for (let o = 0; o < c.nOut; o++) for (let i = 0; i < c.nIn; i++) { const w = c.W[o * c.nIn + i]; contrib.push(act ? w * act[i] : 0); }
    const maxC = Math.max(1e-9, ...contrib.map(Math.abs));
    for (let o = 0; o < c.nOut; o++) for (let i = 0; i < c.nIn; i++) {
      const w = c.W[o * c.nIn + i], ct = contrib[o * c.nIn + i];
      S.aristas.push({ L, i, o, w, a: Math.abs(w) / maxW, c: ct, ac: Math.abs(ct) / maxC, A: por(L, i), B: por(L + 1, o) });
    }
  });
  for (const n of S.nodos) n.act = D.ejemplo?.activaciones?.[n.L]?.[n.j];
}
const cv = $('#cv'), g = cv.getContext('2d');
function tam() { const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(r.width * dpr) || cv.height !== Math.round(r.height * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); } return { W: r.width, H: r.height, dpr }; }
function encuadrar() { const { W, H } = tam(); const k = Math.min(W / 1000, H / (S.alto || 600)) * 0.95; S.vista = { k, tx: (W - 1000 * k) / 2, ty: (H - (S.alto || 600) * k) / 2 }; }
const mundo = (mx, my) => [(mx - S.vista.tx) / S.vista.k, (my - S.vista.ty) / S.vista.k];

// —— interacción ——
let arrastre = null;
cv.addEventListener('wheel', (e) => { e.preventDefault(); const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; const f = Math.exp(-e.deltaY * 0.0015), V = S.vista; const k2 = Math.min(12, Math.max(0.2, V.k * f)); V.tx = mx - ((mx - V.tx) * k2) / V.k; V.ty = my - ((my - V.ty) * k2) / V.k; V.k = k2; }, { passive: false });
cv.addEventListener('mousedown', (e) => { arrastre = { x: e.clientX, y: e.clientY, tx: S.vista.tx, ty: S.vista.ty, movido: false }; cv.classList.add('arrastrando'); });
addEventListener('mouseup', () => { cv.classList.remove('arrastrando'); if (arrastre && !arrastre.movido) { S.fijo = S.hover; pintarTarjeta(); } arrastre = null; });
addEventListener('mousemove', (e) => {
  const r = cv.getBoundingClientRect();
  if (arrastre) { const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y; if (Math.abs(dx) + Math.abs(dy) > 3) arrastre.movido = true; S.vista.tx = arrastre.tx + dx; S.vista.ty = arrastre.ty + dy; return; }
  if (e.target !== cv) return;
  const [x, y] = mundo(e.clientX - r.left, e.clientY - r.top), tol = 6 / S.vista.k;
  let h0 = S.nodos.find((n) => Math.hypot(n.x - x, n.y - y) <= n.r + tol) || null;
  let hit = h0 ? { tipo: 'nodo', n: h0 } : null;
  if (!hit) { let mejor = null, d = tol; for (const a of visibles()) { const dd = distSeg(x, y, a.A.x, a.A.y, a.B.x, a.B.y); if (dd < d) { d = dd; mejor = a; } } if (mejor) hit = { tipo: 'arista', a: mejor }; }
  const clave = (q) => (q ? (q.tipo === 'nodo' ? `n${q.n.L}.${q.n.j}` : `a${q.a.L}.${q.a.i}.${q.a.o}`) : '');
  if (clave(hit) !== clave(S.hover)) { S.hover = hit; if (!S.fijo) pintarTarjeta(); }
});
cv.addEventListener('dblclick', () => { encuadrar(); S.fijo = null; pintarTarjeta(); });
function distSeg(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - t * dx, py - ay - t * dy); }
const intensidad = (a) => (S.modo === 'flujo' && S.D.ejemplo ? a.ac : a.a);
const visibles = () => S.aristas.filter((a) => intensidad(a) >= S.umbral);
const foco = () => S.fijo || S.hover;
const conectada = (a, f) => (f?.tipo === 'nodo' ? (a.A === f.n || a.B === f.n) : f?.tipo === 'arista' ? a === f.a : true);

// —— dibujo ——
function dibujar() {
  if (!S.D) return requestAnimationFrame(dibujar);
  const { W, H, dpr } = tam(), V = S.vista;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.setTransform(dpr * V.k, 0, 0, dpr * V.k, dpr * V.tx, dpr * V.ty);
  const f = foco(), ACC = css('--acc') || '#00aeea', NEG = css('--orange') || '#ff7a1a', T = css('--t') || '#e8f1fb', T2 = css('--t2') || '#9db4cf', LINEA = css('--line2') || 'rgba(120,170,230,.26)';
  const vs = visibles();
  for (const a of vs) {
    const on = conectada(a, f), it = intensidad(a), positivo = S.modo === 'flujo' && S.D.ejemplo ? a.c >= 0 : a.w >= 0;
    g.globalAlpha = f ? (on ? 0.25 + 0.75 * it : 0.025) : 0.06 + 0.5 * it;
    g.strokeStyle = positivo ? ACC : NEG; g.lineWidth = (0.4 + 2.6 * it) / Math.sqrt(V.k);
    g.beginPath(); g.moveTo(a.A.x, a.A.y); g.lineTo(a.B.x, a.B.y); g.stroke();
  }
  g.globalAlpha = 1;
  // partículas: la señal del ejemplo viaja por los hilos que más contribuyen
  if (S.modo === 'flujo' && S.D.ejemplo) {
    const fuertes = vs.filter((a) => a.ac > 0.35 && (!f || conectada(a, f)));
    if (fuertes.length && S.parts.length < 160) for (let i = 0; i < 3; i++) { const a = fuertes[Math.floor(Math.random() * fuertes.length)]; S.parts.push({ a, t: 0, v: 0.008 + 0.02 * a.ac }); }
    S.parts = S.parts.filter((p) => (p.t += p.v) < 1);
    for (const p of S.parts) { const { A, B } = p.a; g.fillStyle = p.a.c >= 0 ? ACC : NEG; g.beginPath(); g.arc(A.x + (B.x - A.x) * p.t, A.y + (B.y - A.y) * p.t, 2.2 / Math.sqrt(V.k), 0, Math.PI * 2); g.fill(); }
  }
  // neuronas
  for (const n of S.nodos) {
    const v = n.act ?? 0, m = Math.min(1, Math.abs(v)), resaltada = f && ((f.tipo === 'nodo' && f.n === n) || (f.tipo === 'arista' && (f.a.A === n || f.a.B === n)));
    g.fillStyle = n.act == null ? T2 : v >= 0 ? `rgba(0,216,164,${0.3 + 0.7 * m})` : `rgba(229,56,59,${0.3 + 0.7 * m})`;
    g.strokeStyle = resaltada ? T : LINEA; g.lineWidth = (resaltada ? 2.5 : 1) / Math.sqrt(V.k);
    g.beginPath(); g.arc(n.x, n.y, n.r, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // rótulos de entradas y salidas
  const nL = S.D.arquitectura.length; g.font = `${11 / Math.max(0.6, Math.sqrt(V.k))}px "Segoe UI", system-ui`; g.textBaseline = 'middle';
  for (const n of S.nodos) {
    if (n.L === 0) { g.fillStyle = T2; g.textAlign = 'right'; g.fillText(n.nombre, n.x - 14, n.y); }
    else if (n.L === nL - 1) { g.fillStyle = T; g.textAlign = 'left'; const pr = S.D.ejemplo?.prediccionMiembro; const val = pr ? [pr.margen, pr.anual, pr.probPerdida, pr.cvar5][n.j] : null; g.fillText(n.nombre + (val != null ? ` · ${pct(val, 1)}` : ''), n.x + 14, n.y); }
  }
  g.fillStyle = T2; g.textAlign = 'center';
  for (let L = 1; L < nL - 1; L++) { const n0 = S.nodos.find((q) => q.L === L); g.fillText(`oculta ${L} · ${S.D.arquitectura[L]}`, n0.x, S.alto - 6); }
  requestAnimationFrame(dibujar);
}

// —— tarjetas ——
function pintarTarjeta() {
  const f = foco(), D = S.D, E = D.ejemplo, nL = D.arquitectura.length;
  if (!f) { $('#tarjeta').innerHTML = '<div class="dim">Pasa el ratón por una neurona o por un hilo. Clic para fijar la tarjeta.</div>'; return; }
  if (f.tipo === 'arista') {
    const a = f.a;
    $('#tarjeta').innerHTML = String(h`<h3>Hilo</h3><div class="rx-fila"><span>de</span><b>${a.A.nombre}</b></div><div class="rx-fila"><span>a</span><b>${a.B.nombre}</b></div>
      <div class="rx-fila"><span>peso</span><b class="rx-num">${num(a.w, 4)}</b></div><div class="rx-fila"><span>fuerza relativa en su capa</span><b>${pct(a.a, 0)}</b></div>
      ${E ? h`<div class="rx-fila"><span>contribución en el ejemplo (peso × activación)</span><b class="rx-num">${num(a.c, 4)}</b></div>` : ''}
      <div class="dim" style="margin-top:6px">${a.w >= 0 ? 'Excitador: cuando la neurona de origen sube, empuja hacia arriba a la de destino.' : 'Inhibidor: cuando la neurona de origen sube, empuja hacia abajo a la de destino.'}</div>`);
    return;
  }
  const n = f.n, entran = S.aristas.filter((a) => a.B === n), salen = S.aristas.filter((a) => a.A === n);
  const b = n.L > 0 ? D.capas[n.L - 1].b[n.j] : null;
  const top = (l, k, fn) => l.slice().sort((x, y) => Math.abs(fn(y)) - Math.abs(fn(x))).slice(0, k);
  const imp = Math.sqrt(entran.reduce((s, a) => s + a.w * a.w, 0)) * Math.sqrt(salen.reduce((s, a) => s + a.w * a.w, 0));
  const fila = (t, v, cls = '') => h`<div class="rx-fila"><span>${t}</span><b class="rx-num ${cls}">${v}</b></div>`;
  let cuerpo;
  if (n.L === 0) {
    const sn = E?.sensibilidad?.[n.j];
    cuerpo = h`${E ? h`${fila('valor en el ejemplo', E.legible[n.j])}${fila('valor normalizado (lo que ve la red)', num(E.x[n.j], 3))}${sn ? fila('si sube 0,25, la TIR que predice el conjunto cambia', (sn.delta >= 0 ? '+' : '') + num(sn.delta * 100, 2) + ' pts', sn.delta >= 0 ? 'ok' : 'bad') : ''}` : ''}
      <div class="eti" style="margin-top:6px">Adónde envía con más fuerza</div>${top(salen, 6, (a) => (E ? a.c : a.w)).map((a) => fila(a.B.nombre, num(E ? a.c : a.w, 3)))}`;
  } else if (n.L === nL - 1) {
    const pr = E?.prediccionMiembro, pc = E?.prediccionConjunto, mc = E?.montecarlo, k = ['margen', 'anual', 'probPerdida', 'cvar5'][n.j];
    cuerpo = h`${fila('sesgo', num(b, 4))}${E ? h`${fila('salida normalizada', num(E.salidaNormalizada[n.j], 3))}${fila('predice esta red', pct(pr[k], 1))}${fila('predice el conjunto (5 redes)', pct(pc[k], 1))}${mc ? fila('Monte Carlo (' + num(mc.nSim || 0) + ' escenarios)', pct(mc[k], 1)) : ''}` : ''}
      <div class="eti" style="margin-top:6px">De dónde le llega más</div>${top(entran, 8, (a) => (E ? a.c : a.w)).map((a) => fila(a.A.nombre, num(E ? a.c : a.w, 3)))}`;
  } else {
    cuerpo = h`${fila('sesgo', num(b, 4))}${E ? fila('activación en el ejemplo (tanh)', num(n.act, 3), n.act >= 0 ? 'ok' : 'bad') : ''}${fila('importancia (‖entrada‖ · ‖salida‖)', num(imp, 3))}
      <div class="eti" style="margin-top:6px">De dónde le llega más</div>${top(entran, 6, (a) => (E ? a.c : a.w)).map((a) => fila(a.A.nombre, num(E ? a.c : a.w, 3)))}
      <div class="eti" style="margin-top:6px">Adónde envía con más fuerza</div>${top(salen, 6, (a) => a.w).map((a) => fila(a.B.nombre, num(a.w, 3)))}`;
  }
  $('#tarjeta').innerHTML = String(h`<h3>${n.nombre}</h3><div class="dim" style="margin-bottom:6px">${n.L === 0 ? 'entrada (rasgo del proyecto)' : n.L === nL - 1 ? 'salida (lo que predice)' : `neurona oculta de la capa ${n.L}`} · ${entran.length} hilos de entrada · ${salen.length} de salida${S.fijo ? ' · fijada (clic en vacío para soltar)' : ''}</div>${cuerpo}`);
}
function pintarLado() {
  const D = S.D, E = D.ejemplo, m = D.miembros.find((x) => x.id === D.miembro);
  $('#resumen').innerHTML = E ? String(h`<h3>Ejemplo · ${E.id}</h3><div class="dim">${E.nombre}${E.parcela ? h` · ${E.parcela.rc ? 'RC ' + E.parcela.rc : 'parcela ' + E.parcela.evidencia}` : ''}</div>
    <table class="tabla" style="margin-top:6px;font-size:12px"><thead><tr><th></th><th class="num">esta red</th><th class="num">conjunto ± σ</th><th class="num">Monte Carlo</th></tr></thead><tbody>
    ${[['TIR anual', 'anual', 1], ['P(pérdida)', 'probPerdida', 2], ['CVaR 5 %', 'cvar5', 3], ['margen', 'margen', 0]].map(([t, k, j]) => h`<tr><td>${t}</td><td class="num">${pct(E.prediccionMiembro[k], 1)}</td><td class="num">${pct(E.prediccionConjunto[k], 1)}</td><td class="num">${E.montecarlo ? pct(E.montecarlo[k], 1) : '—'}</td></tr>`)}</tbody></table>
    <div class="dim" style="font-size:11px;margin-top:4px">La red criba; Monte Carlo decide. Evidencia: simulado.</div>`) : '<div class="dim">Sin ejemplo.</div>';
  if (E) {
    const s = E.sensibilidad.slice().sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)), mx = Math.max(1e-6, ...s.map((x) => Math.abs(x.delta)));
    $('#sensibilidad').innerHTML = String(h`<h3>Qué mueve su predicción</h3><div class="dim" style="font-size:11px;margin-bottom:4px">Cambio de la TIR anual que predice el conjunto si cada rasgo sube 0,25 (en su escala).</div>
      ${s.map((x) => h`<div class="rx-barra"><span>${x.rasgo}</span><div class="b"><i class="${x.delta >= 0 ? 'pos' : 'neg'}" style="width:${(50 * Math.abs(x.delta)) / mx}%"></i></div><span class="rx-num ${x.delta >= 0 ? 'ok' : 'bad'}">${x.delta >= 0 ? '+' : ''}${num(x.delta * 100, 2)}</span></div>`)}`);
  } else $('#sensibilidad').innerHTML = '';
  $('#miembros').innerHTML = String(h`<h3>Las 5 redes del conjunto</h3><div class="dim" style="font-size:11px">Fiabilidad de la criba ${pct(D.fiabilidad, 0)} · R² fuera de bolsa ${pct(D.confianza, 0)} · ${num(D.muestras)} escenarios</div>
    <div style="margin:6px 0">${D.miembros.map((x) => h`<span class="rx-chip ${x.id === D.miembro ? 'on' : ''}" data-m="${x.id}" title="${x.origen}">${x.id} ${x.arquitectura.join('-')} · error ${x.val != null ? num(x.val, 3) : '—'}${x.mejor ? ' ★' : ''}</span>`)}</div>
    <div class="rx-fila"><span>esta red</span><b>${m.arquitectura.join('-')} · ${num(m.parametros)} parámetros</b></div><div class="rx-fila"><span>origen</span><b>${m.origen}</b></div>
    <div class="rx-fila"><span>aprendizaje</span><b>lr ${num(m.hp.lr, 4)} · decaimiento ${m.hp.wd}</b></div>
    <div class="eti" style="margin-top:8px">Últimos entrenamientos poblacionales (PBT)</div>${D.eventos.slice(-6).reverse().map((e) => h`<div class="rx-fila"><span>${e.sustituye} → ${e.a}</span><b style="font-weight:500">copia de ${e.de}: ${e.mutacion}</b></div>`)}`);
  pintarTarjeta();
}
$('#miembros').addEventListener('click', (e) => { const c = e.target.closest('[data-m]'); if (c) { S.miembro = c.dataset.m; cargar(); } });
addEventListener('resize', () => encuadrar());

const q = new URLSearchParams(location.search); S.ejemplo = q.get('ejemplo'); S.miembro = q.get('miembro');
cargar().then(() => requestAnimationFrame(dibujar)).catch((e) => { console.error(e); toast('No se pudo cargar la red: ' + e.message, 'bad', 9000); });
