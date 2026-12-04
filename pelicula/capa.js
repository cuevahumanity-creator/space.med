/* space.med · película v4 · capa de datos sobre el mundo 3D: rótulos al compás, tarjetas con gráficos vivos y etiquetas ancladas. */
'use strict';
(() => {
const P = PELI, G = GUION, { W, H, C, cl, seg, lerp, Ez, fmt, hexA, A, rr, panel, txt, ancho, lineas, parrafo, chip, check, punto, linea } = P, t_ = G.t;
const PR = window.DATOS_PROYECTO, pct = (v, d = 1) => fmt(v * 100, d) + ' %';
const ent = (t, a, d = 0.6) => Ez.out(seg(t, a, a + d)), sal = (t, b, d = 0.45) => 1 - Ez.io(seg(t, b - d, b)), vida = (t, a, b) => Math.min(ent(t, a), sal(t, b));
const mu = (t, a, d = 0.7) => Ez.muelle(seg(t, a, a + d));
/* marca: «space.med» con el punto en menta */
function marca(cx, y, s) { const w1 = ancho('space', { s, w: 700, f: 'g' }), w2 = ancho('.', { s, w: 700, f: 'g' }), w3 = ancho('med', { s, w: 700, f: 'g' }), x0 = cx - (w1 + w2 + w3) / 2;
  txt('space', x0, y, { s, w: 700, f: 'g', c: C.titulo }); txt('.', x0 + w1, y, { s, w: 700, f: 'g', c: '#00C08F', glow: '#00D8A4', blur: 20 }); txt('med', x0 + w1 + w2, y, { s, w: 700, f: 'g', c: C.titulo }); }
/* —— gráficos —— */
function donut(cx, cy, r, partes, p, gr = 22) { const X = P.X, tot = partes.reduce((s, q) => s + q.v, 0); let a = -Math.PI / 2;
  X.save(); X.lineWidth = gr; X.strokeStyle = hexA(C.t3, 0.18); X.beginPath(); X.arc(cx, cy, r, 0, Math.PI * 2); X.stroke();
  for (const q of partes) { const da = (q.v / tot) * Math.PI * 2 * Ez.out(p); X.strokeStyle = q.c; X.lineCap = 'butt'; X.beginPath(); X.arc(cx, cy, r, a, a + Math.max(0, da - 0.02)); X.stroke(); a += da; } X.restore(); }
function barrasH(x, y, w, filas, p, o = {}) { const mx = o.max ?? Math.max(...filas.map((f) => f.v)), h = o.alto ?? 34;
  filas.forEach((f, i) => { const q = Ez.out(cl(p * 1.6 - i * 0.08)), yy = y + i * (h + 14); txt(f.n, x, yy + h * 0.68, { s: 19, c: C.t2 });
    const bx = x + (o.etiqueta ?? 250), bw = (w - (o.etiqueta ?? 250) - 90) * (f.v / mx) * q; P.X.save(); P.X.fillStyle = hexA(C.t3, 0.12); rr(bx, yy + 6, w - (o.etiqueta ?? 250) - 90, h - 12, (h - 12) / 2); P.X.fill(); P.X.fillStyle = f.c ?? C.menta; rr(bx, yy + 6, Math.max(h - 12, bw), h - 12, (h - 12) / 2); if (q > 0.01) P.X.fill(); P.X.restore();
    A(q, () => txt((o.fmt ?? fmt)(f.v * q), x + w, yy + h * 0.68, { s: 20, w: 700, f: 'g', a: 'right', c: C.titulo })); }); }
function tarjeta(x, y, w, h, a, o, fn) { if (a <= 0.001) return; A(cl(a * 1.4), () => { const X = P.X, k = lerp(0.92, 1, Math.min(1, a)); X.save(); X.translate(x + w / 2, y + h / 2); X.scale(k, k); X.translate(-(x + w / 2), -(y + h / 2)); panel(x, y, w, h, o); fn(); X.restore(); }); }
function etiqueta3d(nombre, t, a, titulo, sub, col, dx = 60, dy = -120, w = 380) { const p = MUNDO.proyectar(nombre, t); if (!p || a <= 0.01) return; const [x, y] = p, bx = x + dx, by = y + dy;
  A(cl(a * 1.5), () => { linea([[x, y], [bx + (dx > 0 ? 0 : w), by + 44]], cl(a), { c: col, lw: 2 }); punto(x, y, 7, col, 14); tarjeta(bx, by, w, 88, a, { r: 14, acento: col }, () => { txt(titulo, bx + 26, by + 36, { s: 20, w: 700, c: col }); if (sub) txt(sub, bx + 26, by + 66, { s: 19, c: C.t }); }); }); }
function contador(v, x, y, o) { txt(fmt(Math.round(v)), x, y, o); }
function lateral(t, a, b, ceja, titulo, sub, o = {}) { P.rotulo(t - a, { t0: 0, t1: b - a, ceja, titulo, sub, maxW: o.maxW ?? 720, s: o.s ?? 58, y: o.y }); }
function grande(t, a, b, ceja, titulo, sub, o = {}) { P.rotulo(t - a, { tipo: 'grande', t0: 0, t1: b - a, ceja, titulo, sub, s: o.s ?? 104, velo: o.velo ?? false, y: o.y }); }

/* —— calendario del consejo y de las pantallas (los lee el mundo 3D) —— */
const HABLAN = [['ona', 'Ona', 'suelo', 39.4, 'Parcela con referencia catastral 8945405DD7684N: 605 m², precio de trabajo 310.000 €.'], ['bru', 'Bru', 'arquitecto', 40.6, '«Natura»: 203,9 m², 3 dormitorios. Ocupación del 21 %: cabe con holgura.'],
  ['vera', 'Vera', 'financiera', 41.8, '1.000 escenarios: 10,9 % anual, CVaR 5 % del 2,4 % y probabilidad de pérdida del 1,0 %.'], ['gil', 'Gil', 'equipo rojo', 43.0, 'Con todo en contra a la vez: 3,7 % anual. La venta puede caer un 27 % antes de perder.'],
  ['pau', 'Pau', 'marketing', 44.2, 'Nada de prometer el 11 %: es una simulación.']];
window.HABLA = (t) => { for (const [id, , , c] of HABLAN) { const a = t_(c), b = a + t_(1.2); if (t >= a && t < b) return { id, p: Math.min(seg(t, a, a + 0.25), 1 - seg(t, b - 0.25, b)) }; } return null; };
window.TOMAS = []; const TOMAS_GALERIA = [{ t0: 0, t1: t_(1.5), titulo: 'Parcela, mercado y red', sub: 'Catastro, comparables en venta y la criba de la red' }, { t0: t_(1.5), t1: t_(2.6), titulo: 'La operación LAB-P-0221', sub: 'Natura · Monte Carlo de 1.000 escenarios y estrés' },
  { t0: t_(2.6), t1: t_(3.6), titulo: 'Comité, consejo y libro', sub: 'cada paso, un asiento firmado' }, { t0: t_(3.6), t1: t_(4.7), titulo: 'Montaje y obra por tramos', sub: '365 piezas · la obra se libera contra evidencia' }];
window.MOVILES = [{ t0: t_(5.2), t1: t_(6.6), titulo: 'La operación, en la app', sub: 'LAB-P-0221 con su casa y sus cifras' }, { t0: t_(6.6), t1: t_(8), titulo: 'Registrar interés', sub: 'no vinculante · 4 días de reflexión · dinero simulado' }];
const ETAPA = (t) => t < t_(10) ? null : t < t_(16) ? 0 : t < t_(24) ? 1 : t < t_(30) ? 2 : t < t_(38) ? 3 : t < t_(48) ? 4 : t < t_(51) ? 5 : t < t_(55) ? 6 : t < t_(59) ? 7 : t < t_(66) ? 8 : t < t_(70) ? 9 : null;
const CAP = (t) => t < t_(5.2) ? '' : t < t_(10) ? '· el problema' : t < t_(16) ? '· suelo real en venta' : t < t_(24) ? '· verificación de la parcela' : t < t_(30) ? '· el generador CUEVA' : t < t_(38) ? '· red neuronal y Monte Carlo' : t < t_(48) ? '· el consejo de IAs' : t < t_(51) ? '· decisión humana' : t < t_(59) ? '· la plataforma, en vivo' : t < t_(66) ? '· el dinero' : t < t_(70) ? '· libro auditado' : '';
const TEMA = (t) => (t < t_(16.6) || (t >= t_(31) && t < t_(59.5)) || t >= t_(67.5)) ? 'oscuro' : 'claro';

function capa(ctx, t) {
  P.usar(ctx); P.tema(TEMA(t)); const X = P.X;
  // —— INTRO ——
  A(vida(t, t_(1.2), t_(3.4)), () => txt('Una plataforma de inversión inmobiliaria', W / 2, 980, { s: 26, w: 500, f: 'g', c: C.t2, a: 'center', ls: 2 }));
  { const a = vida(t, t_(4), t_(5.3), 0.5); if (a > 0) A(a, () => { marca(W / 2, 900 + (1 - mu(t, t_(4))) * 30, 120); A(ent(t, t_(4.4)), () => txt('Del solar real a la vivienda terminada, con cada cifra demostrada.', W / 2, 970, { s: 30, w: 500, f: 'g', c: C.t2, a: 'center' })); }); }
  // —— PROBLEMA ——
  { const a = vida(t, t_(5.1), t_(9.9)); if (a > 0) { tarjeta(110, 150, 560, 260, a, { acento: C.naranja }, () => { txt('Déficit de vivienda en España', 146, 202, { s: 22, w: 700, f: 'g', c: C.naranja });
      contador(750000 * Ez.out(seg(t, t_(5.2), t_(6.6))), 146, 312, { s: 104, w: 700, f: 'g', c: C.titulo }); txt('viviendas acumuladas 2021–2025 · Banco de España', 146, 372, { s: 19, c: C.t2 }); }); } }
  { const a = vida(t, t_(7.2), t_(9.9)); const p1 = MUNDO.proyectar('colHog', t), p2 = MUNDO.proyectar('colViv', t);
    if (a > 0 && p1 && p2) { const e = Ez.out(seg(t, t_(7), t_(9))); A(a, () => { txt(fmt(240000 * e), p1[0], p1[1] - 18, { s: 40, w: 700, f: 'g', a: 'center', c: C.naranja }); txt('hogares nuevos', p1[0], p1[1] + 14, { s: 18, c: C.t2, a: 'center' });
      txt(fmt(92000 * e), p2[0], p2[1] - 18, { s: 40, w: 700, f: 'g', a: 'center', c: C.menta }); txt('viviendas terminadas', p2[0], p2[1] + 14, { s: 18, c: C.t2, a: 'center' }); }); } }
  { const a = vida(t, t_(8), t_(9.9)); tarjeta(110, 440, 560, 200, a, {}, () => { donut(210, 540, 58, [{ v: 38, c: C.menta }, { v: 62, c: C.naranja }], seg(t, t_(8), t_(8.8)), 20);
      txt('2025', 300, 506, { s: 20, w: 700, f: 'g', c: C.t2 }); txt('38 % con vivienda nueva', 300, 546, { s: 24, w: 700, c: C.menta }); txt('62 % sin ella', 300, 582, { s: 24, w: 700, c: C.naranja }); }); }
  lateral(t, t_(8.6), t_(10.2), 'Y quien quiere financiarlas', 'invierte a ciegas.', 'Un dossier con un suelo, un coste y una venta que nadie puede comprobar.', { s: 64 });
  // —— MAPA ——
  lateral(t, t_(10.4), t_(16), 'Ona · agente de suelo', `${window.DATOS_ANUNCIOS.anuncios.length} solares reales, en venta hoy.`, 'Cada columna es un anuncio de un portal; su altura, el precio pedido por m².', { maxW: 640 });
  { const a = vida(t, t_(11.2), t_(16.2)), n = Math.round(135 * Ez.out(seg(t, t_(11), t_(14.5)))); tarjeta(1450, 140, 360, 300, a, {}, () => { contador(n, 1480, 230, { s: 84, w: 700, f: 'g', c: C.menta }); txt('terrenos en venta', 1484, 266, { s: 19, c: C.t2 });
      donut(1540, 360, 44, [{ v: 88, c: '#3D8BFF' }, { v: 45, c: '#B7F05A' }, { v: 2, c: '#FF8A3D' }], seg(t, t_(12), t_(13)), 16);
      [['Fotocasa', 88, '#3D8BFF'], ['Idealista', 45, '#B7F05A'], ['pisos.com', 2, '#FF8A3D']].forEach(([k, v, c], i) => { punto(1610, 330 + i * 30, 6, c, 0); txt(`${k} · ${v}`, 1626, 337 + i * 30, { s: 18, c: C.t }); }); }); }
  { const a = vida(t, t_(12.4), t_(16.2)); tarjeta(1350, 470, 460, 470, a, {}, () => { txt('Precio pedido por zona', 1380, 516, { s: 22, w: 700, f: 'g', c: C.titulo }); txt('mediana €/m² de los anuncios', 1380, 544, { s: 17, c: C.t3 });
      barrasH(1380, 566, 400, [['Palma · Son Ferriol', 1222], ['Campos', 955], ['Santanyí', 954], ['Llucmajor núcleo', 921], ['Llucmajor · Badia', 645], ['Marratxí', 590], ['Las Rozas', 543], ['Las Matas', 435]].map(([n, v], i) => ({ n, v, c: i === 4 ? C.menta : hexA(C.ion, 0.85) })), seg(t, t_(12.6), t_(14)), { etiqueta: 170, alto: 30 }); }); }
  { const a = vida(t, t_(11.6), t_(16)); A(a, () => { const pm = MUNDO.proyectar('mallorca', t), pd = MUNDO.proyectar('madrid', t); if (pm) txt('Mallorca', pm[0], pm[1], { s: 26, w: 700, f: 'g', c: C.t, a: 'center' }); if (pd) txt('Madrid · Las Rozas', pd[0], pd[1], { s: 22, w: 700, f: 'g', c: C.t2, a: 'center' }); }); }
  { const a = vida(t, t_(14.6), t_(16.6)); etiqueta3d('SL', t, a, 'Sant Lluc 4 B · 2 anuncios', '318.000 – 339.600 € · ¿urbano o urbanizable?', C.menta, 70, -150, 470); }
  // —— SANT LLUC ——
  lateral(t, t_(17.2), t_(21.6), 'Verificación', 'Antes de que entre un euro, la parcela se comprueba.', 'Catastro por elementos, ortofoto, planeamiento y las casas del entorno.', { maxW: 680 });
  lateral(t, t_(21.8), t_(24.2), 'Resultado', 'El anuncio no contaba toda la historia.', 'Era la mitad sin edificar de una propiedad horizontal.', { maxW: 680 });
  for (const [va, vb] of [[17.4, 24.4], [25.4, 30.2], [59.6, 66]]) if (t > t_(va) && t < t_(vb)) { const g = X.createLinearGradient(0, 0, W * 0.58, 0); g.addColorStop(0, hexA('#F4F7FB', 0.9)); g.addColorStop(1, hexA('#F4F7FB', 0)); A(vida(t, t_(va), t_(vb)), () => { X.fillStyle = g; X.fillRect(0, 0, W, H); }); }
  { const a = vida(t, t_(18.4), t_(24.2)), capas = [['Catastro por elementos', 'urbano · propiedad horizontal', 18.8], ['Ortofoto PNOA', 'casa al sureste · resto vacío', 19.8], ['Planeamiento (MUIB)', 'urbana jardín A · 2 plantas · ocupación 60 %', 20.8], ['Casas del entorno', '6 del estilo en venta · 4.121 €/m²', 22.2]];
    tarjeta(110, 150, 680, 400, a, {}, () => { txt('Capas comprobadas', 144, 200, { s: 22, w: 700, f: 'g', c: C.t2 }); capas.forEach(([n, d, c], i) => { const yy = 258 + i * 80, q = seg(t, t_(c), t_(c) + 0.7);
      if (q > 0) check(170, yy - 8, 20, q); else { X.save(); X.strokeStyle = C.borde2; X.lineWidth = 2; X.beginPath(); X.arc(170, yy - 8, 20, 0, 7); X.stroke(); X.restore(); }
      A(0.45 + 0.55 * cl(q * 2), () => { txt(n, 210, yy - 12, { s: 24, w: 700, f: 'g', c: C.titulo }); txt(d, 210, yy + 18, { s: 19, c: C.t2 }); }); }); }); }
  etiqueta3d('casaSL', t, vida(t, t_(19.9), t_(21.6)), 'Elemento 0001', 'vivienda de 2008 · 282 m² · 50,5 %', C.ion, 70, -130);
  etiqueta3d('solarSL', t, vida(t, t_(20.3), t_(21.6)), 'Elemento 0002 · el solar en venta', 'suelo sin edificar · cuota 49,5 %', C.menta, 90, -260, 430);
  { const a = vida(t, t_(20.9), t_(22.4)); tarjeta(1450, 150, 360, 330, a, { acento: C.violeta }, () => { txt('Lo que permite el planeamiento', 1480, 192, { s: 18, w: 700, c: C.violeta });
      [['Suelo urbano', 'SU'], ['Calificación', 'UJ-A5N'], ['Plantas · altura', '2 · 7,5 m'], ['Ocupación', '60 %'], ['Edificabilidad', '1 m²/m²'], ['Solar por vivienda', '80 m²']].forEach(([k, v], i) => A(ent(t, t_(21) + i * 0.12), () => { txt(k, 1480, 240 + i * 38, { s: 19, c: C.t2 }); txt(v, 1786, 240 + i * 38, { s: 20, w: 700, f: 'g', a: 'right', c: C.titulo }); })); }); }
  { const a = vida(t, t_(22), t_(23.6)); tarjeta(1080, 810, 740, 170, a, {}, () => { const x = 1120, y = 900, w = 660, vx = (v) => x + ((v - 3000) / 5500) * w; txt('Precio de venta de referencia (€/m²)', x, 850, { s: 21, w: 700, f: 'g', c: C.t2 });
      X.fillStyle = hexA(C.t3, 0.2); rr(x, y, w, 10, 5); X.fill(); X.fillStyle = hexA(C.naranja, 0.8); rr(vx(5900), y - 4, vx(8000) - vx(5900), 18, 9); X.fill(); txt('simulado antes: 5.900–8.000 (costa)', vx(5900), y + 52, { s: 18, c: C.naranja, w: 600 });
      const v = lerp(6900, 4121, Ez.muelle(seg(t, t_(22.3), t_(23)))); punto(vx(v), y + 5, 13, C.menta, 16); txt(fmt(v) + ' €/m²', vx(v), y - 16, { s: 24, w: 700, f: 'g', a: 'center', c: C.menta }); txt('entorno real · 6 casas', x, y + 52, { s: 18, c: C.menta, w: 700 }); }); }
  if (t > t_(22.8) && t < t_(24.3)) { P.sello(1360, 600, 620, 160, C.naranja, 'CONDICIONADOS', '16 proyectos aprobados vuelven al consejo', seg(t, t_(22.8), t_(23.2)) * sal(t, t_(24.3))); }
  // —— PIZARRO ——
  { const a = vida(t, t_(24.3), t_(26.4)); tarjeta(1180, 150, 630, 190, a, { acento: C.menta }, () => { txt('Siguiente candidata · LAB-P-0221', 1214, 196, { s: 20, w: 700, f: 'g', c: C.menta }); txt('Calle Pizarro 4 · Badia Gran', 1214, 240, { s: 32, w: 700, f: 'g', c: C.titulo });
      txt('605 m² · 310.000 € (Idealista) · Catastro 8945405DD7684N', 1214, 280, { s: 19, c: C.t2 }); txt('solar vacío · ubicación exacta por dirección', 1214, 312, { s: 18, c: C.t3 }); }); }
  lateral(t, t_(25.6), t_(30.2), 'Bru · arquitecto con el generador', 'Una vivienda CUEVA real, pieza a pieza.', '126 modelos industrializados con su coste, su plano y su despiece.', { maxW: 640 });
  { const a = vida(t, t_(27), t_(30.2)); tarjeta(1420, 140, 400, 640, a, {}, () => { const x = 1446;
      if (window.IMG?.naturaAcceso) P.imagen(window.IMG.naturaAcceso, 330, 210, 940, 432, x, 160, 348, 160, 12);
      txt('Natura · generador CUEVA', x, 360, { s: 24, w: 700, f: 'g', c: C.titulo }); txt('203,9 m² · 3 dormitorios · 2 plantas', x, 390, { s: 18, c: C.t2 });
      const q = seg(t, t_(27.4), t_(28.4)); X.save(); X.lineWidth = 12; X.strokeStyle = hexA(C.t3, 0.18); X.beginPath(); X.arc(x + 60, 470, 46, 0, 7); X.stroke(); X.strokeStyle = C.menta; X.lineCap = 'round'; X.beginPath(); X.arc(x + 60, 470, 46, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.21 * Ez.out(q)); X.stroke(); X.restore();
      txt(Math.round(21 * Ez.out(q)) + ' %', x + 60, 478, { s: 24, w: 700, f: 'g', a: 'center', c: C.titulo }); txt('ocupación de la parcela', x + 128, 462, { s: 18, c: C.t2 }); txt('0,34 m²/m² · cabe', x + 128, 488, { s: 18, w: 700, c: C.menta });
      txt('Obra 409.331 € por tramos', x, 568, { s: 20, w: 700, f: 'g', c: C.titulo }); const tr = [[286532, C.ion, 'FAB'], [40933, C.violeta, 'LOG'], [81866, C.menta, 'MON']], tot = 409331, pq = Ez.out(seg(t, t_(28), t_(29)));
      let bx = x; tr.forEach(([v, c, k]) => { const w = 348 * v / tot * pq; X.fillStyle = c; rr(bx, 588, Math.max(0, w - 3), 22, 6); if (w > 4) X.fill(); bx += w; }); tr.forEach(([v, c, k], i) => A(pq, () => { punto(x + 6 + i * 118, 640, 6, c, 0); txt(`${k} ${fmt(v / 1000)} k€`, x + 18 + i * 118, 646, { s: 16, c: C.t2 }); }));
      txt('coste del generador · 1.825 €/m²', x, 700, { s: 16, c: C.t3 }); txt('obra con logística y montaje · 2.008 €/m²', x, 724, { s: 16, c: C.t3 }); }); }
  // —— CEREBRO ——
  lateral(t, t_(30.6), t_(34.2), 'Vera y Neura · laboratorio evolutivo', 'Miles de proyectos compiten.', 'Una red neuronal criba los mejores; su fiabilidad se mide en cada generación.', { maxW: 640 });
  { const a = vida(t, t_(31.4), t_(34.4)); tarjeta(1400, 150, 410, 300, a, {}, () => { [['generación', fmt(Math.round(lerp(5480, 5616, Ez.out(seg(t, t_(31.4), t_(33.6)))))), C.titulo], ['fiabilidad de la criba', '0,66', C.menta], ['predicción LAB-P-0221', '10,0 %', C.ion]].forEach(([k, v, c], i) => { txt(k, 1430, 196 + i * 84, { s: 18, c: C.t2 }); txt(v, 1430, 238 + i * 84, { s: 40, w: 700, f: 'g', c }); }); }); }
  lateral(t, t_(34.4), t_(38.2), 'Monte Carlo · LAB-P-0221', 'La cifra no la pone la red: la pone la simulación.', '1.000 escenarios, y un estrés con todo en contra a la vez.', { maxW: 640 });
  { const a = vida(t, t_(35.6), t_(38.2)), st = seg(t, t_(36.4), t_(37.2)); tarjeta(1380, 150, 440, 330, a, { acento: st > 0.5 ? C.naranja : C.menta }, () => { const base = st < 0.5;
      txt(base ? 'Escenario base' : 'Con estrés', 1410, 194, { s: 20, w: 700, f: 'g', c: base ? C.menta : C.naranja }); txt(base ? '10,9 %' : '3,7 %', 1410, 280, { s: 84, w: 700, f: 'g', c: base ? C.menta : C.naranja }); txt('rentabilidad anual simulada', 1414, 312, { s: 18, c: C.t2 });
      [['P5', base ? '4,6 %' : '−3,3 %'], ['CVaR 5 %', base ? '2,4 %' : '−6,2 %'], ['P(pérdida)', base ? '1,0 %' : '17,3 %']].forEach(([k, v], i) => { txt(k, 1410 + i * 140, 370, { s: 17, c: C.t3 }); txt(v, 1410 + i * 140, 408, { s: 28, w: 700, f: 'g', c: !base && i ? C.rojo : C.titulo }); });
      if (!base) txt('venta −12 % · obra +10 % · +6 meses · tipo +1,5', 1410, 452, { s: 16, c: C.naranja, w: 600 }); }); }
  { const a = vida(t, t_(37.2), t_(38.4)); tarjeta(1380, 510, 440, 170, a, { acento: C.rojo }, () => { txt('Gil · equipo rojo · a favor', 1410, 552, { s: 18, w: 700, c: C.rojo }); parrafo('«La venta puede caer un 27 % antes de perder dinero.»', 1410, 592, 390, { s: 22, c: C.t, lh: 30 }); }); }
  // —— CONSEJO ——
  lateral(t, t_(38.6), t_(45.4), 'Comité de agentes · LAB-P-0221', 'Once agentes discuten con datos.', 'Cada voto, razonado y guardado; su peso depende de su acierto.', { maxW: 600 });
  for (const [id, nom, rol, c, frase] of HABLAN) { const a = vida(t, t_(c), t_(c + 1.2), 0.3); if (a <= 0) continue; const p = MUNDO.proyectar('ag_' + id, t) || [W / 2, H / 2], x = cl(p[0] + 40, 700, W - 580), y = cl(p[1] - 190, 150, H - 340);
    A(a, () => { linea([p, [x, y + 60]], cl(a), { c: C.menta, lw: 2 }); tarjeta(x, y, 540, 160, a, { acento: C.menta }, () => { txt(`${nom} · ${rol}`, x + 30, y + 42, { s: 22, w: 700, f: 'g', c: C.menta }); parrafo(frase, x + 30, y + 80, 480, { s: 22, c: C.t, lh: 30 }); txt('vota a favor', x + 510, y + 42, { s: 16, w: 700, a: 'right', c: C.menta }); }); }); }
  { const a = vida(t, t_(39.4), t_(47.8)), k = Math.min(11, Math.floor(seg(t, t_(39.4), t_(45.4)) * 11.999)), fav = Math.round(9 * k / 11), abs = k >= 11 ? 2 : Math.max(0, k - 9); tarjeta(1560, 820, 260, 160, a, {}, () => {
      donut(1630, 900, 44, [{ v: fav, c: C.menta }, { v: abs, c: C.t3 }, { v: 11 - fav - abs, c: hexA(C.t3, 0.15) }], 1, 16); txt(`${fav}–0`, 1700, 894, { s: 34, w: 700, f: 'g', c: C.titulo }); txt(`${abs} abst.`, 1700, 924, { s: 17, c: C.t2 }); }); }
  { const a = vida(t, t_(45.2), t_(46.7), 0.3); tarjeta(700, 150, 640, 150, a, { acento: C.violeta }, () => { txt('Jordi · consejero de riesgos (IA) · a favor', 730, 192, { s: 20, w: 700, c: C.violeta }); parrafo('«Aguanta el estrés: 3,7 % anual. La venta puede caer un 27 % antes de perder.»', 730, 230, 580, { s: 22, c: C.t, lh: 30 }); }); }
  if (t > t_(46.7) && t < t_(48.6)) { P.sello(W / 2 + 160, 560, 680, 180, C.menta, 'DEFINITIVA', `consejo ${PR.consejo.f} de 5 · comité ${PR.comite.f}–${PR.comite.c}`, seg(t, t_(46.75), t_(47.1)) * sal(t, t_(48.6))); }
  // —— PERSONA: destello y paso al estudio ——
  { const f = Math.max(0, 1 - Math.abs(t - t_(49.2)) / 0.55); if (f > 0) A(f, () => { X.fillStyle = '#FFFFFF'; X.fillRect(0, 0, W, H); }); }
  grande(t, t_(49.3), t_(51.2), 'La regla de la casa', 'La IA propone. Una persona aprueba.', null, { s: 100, y: 430, velo: true });
  { const a = vida(t, t_(49.8), t_(51.2)); tarjeta(W / 2 - 380, 640, 760, 170, a, { acento: C.ion }, () => { const x = W / 2 - 350; txt('Dirección · elevación de LAB-P-0221 · Natura', x, 684, { s: 20, w: 700, f: 'g', c: C.ion });
      const hx = 'asiento en el libro · encadenado con SHA-256'; txt(hx.slice(0, Math.floor(hx.length * seg(t, t_(50), t_(50.8)))), x, 726, { s: 19, c: C.t2 }); A(seg(t, t_(50.7), t_(51)), () => { check(x + 680, 760, 16, 1); txt('firma Ed25519 de la persona que decide', x, 768, { s: 18, w: 700, c: C.menta }); }); }); }
  // —— PLATAFORMA ——
  lateral(t, t_(51.1), t_(52.4), 'La plataforma, en vivo', 'Todo esto ya funciona.', 'Las vistas de space.med 0.8, siguiendo a LAB-P-0221.', { maxW: 500, s: 54 });
  lateral(t, t_(56.1), t_(59), 'La app del inversor', 'Y el inversor lo sigue desde su móvil.', 'Su operación, en el móvil · cuenta de demostración · dinero simulado.', { maxW: 560 });
  { const lt = t - t_(51); for (const T of [...window.TOMAS, ...window.MOVILES]) { const a = vida(lt, T.t0 + 0.2, T.t1); if (a <= 0) continue; tarjeta(1180, 900, 640, 92, a, { r: 18, acento: C.menta }, () => { txt(T.titulo, 1210, 940, { s: 26, w: 700, f: 'g', c: C.titulo }); txt(T.sub, 1210, 972, { s: 19, c: C.t2 }); }); } }
  { const lt = t - t_(51); [['aviso a partir de 1.000 € o del 5 %', 5.5], ['4 días de reflexión', 5.9], ['su agente por MCP, sin permisos de dinero', 6.7], ['mercado secundario por tramos', 7.1]].forEach(([l, c], i) => { const a = vida(lt, t_(c), Math.min(t_(8), t_(c) + t_(1.6))); if (a <= 0) return; const w = ancho(l, { s: 22, w: 700 }) + 44, x = 110, y = 250 + (i % 2) * 76;
    A(a, () => { X.save(); X.translate((1 - a) * -30, 0); panel(x, y - 30, w, 54, { r: 27, blur: 16, dy: 5, stroke: hexA(C.menta, 0.5) }); txt(l, x + 22, y + 5, { s: 22, w: 700, c: C.titulo }); X.restore(); }); }); }
  // —— DINERO ——
  lateral(t, t_(59.6), t_(63.4), 'Puente de fondos · LAB-P-0221', 'El dinero no pasa por space.med.', 'Del inversor a la sociedad del proyecto; de ahí a la obra, por tramos y contra evidencia.', { maxW: 640 });
  { const a = vida(t, t_(59.8), t_(65.8)), e = Ez.out(seg(t, t_(60), t_(61.4)));
    etiqueta3d('d_inv', t, a, 'Inversores', 'capital + préstamo de obra', C.ion, -330, 90, 300);
    etiqueta3d('d_boveda', t, a, 'Sociedad del proyecto', fmt(941600 * e) + ' € · cuenta propia', C.menta, -150, -230, 360);
    [['fab', 'FAB · fabricación', 286532, 61], ['log', 'LOG · logística', 40933, 62.2], ['mon', 'MON · montaje', 81866, 63.4]].forEach(([k, n, v, c], i) => etiqueta3d('d_' + k, t, vida(t, t_(c), t_(65.8)), n, fmt(v) + ' € · puerta del 60 %', C.violeta, 60, [-260, -150, -40][i], 330));
    etiqueta3d('d_obra', t, vida(t, t_(61.6), t_(65.8)), 'Fábrica y obra', 'cobra contra certificación', C.ambar, 40, -200, 320); }
  { const a = vida(t, t_(63.6), t_(66.2)); tarjeta(110, 600, 640, 360, a, { acento: C.ambar }, () => { txt('Cómo gana space.med (cifras «concepto»)', 140, 646, { s: 20, w: 700, f: 'g', c: C.ambar });
      [['Estructuración', '2,5 % del capital'], ['Seguimiento CUEVA', '0,75 % anual'], ['Éxito', '10 % sobre un 8 % anual'], ['Inversor', '0 % · no paga comisiones']].forEach(([k, v], i) => A(ent(t, t_(63.8) + i * 0.15), () => { txt(k, 140, 696 + i * 48, { s: 21, c: C.t2 }); txt(v, 720, 696 + i * 48, { s: 22, w: 700, f: 'g', a: 'right', c: i === 3 ? C.ion : C.titulo }); }));
      txt('En LAB-P-0221 (simulación): 47.628 € para el grupo', 140, 906, { s: 20, w: 700, c: C.menta }); txt('sobre 289.065 € de beneficio simulado del proyecto', 140, 936, { s: 17, c: C.t3 }); }); }
  // —— LIBRO ——
  lateral(t, t_(66.4), t_(70.2), 'Libro auditado', 'Nada se borra. Todo se puede comprobar.', 'Cada asiento encadenado con SHA-256, firmado con Ed25519 y sellado en un árbol de Merkle.', { maxW: 640 });
  { const a = vida(t, t_(67.2), t_(70.2)); tarjeta(1420, 150, 400, 220, a, {}, () => { contador(18600 * Ez.out(seg(t, t_(67.2), t_(68.6))), 1450, 244, { s: 60, w: 700, f: 'g', c: C.menta }); txt('asientos en el libro (más de)', 1452, 276, { s: 18, c: C.t2 }); txt('388 sellos · prueba de inclusión en el móvil', 1452, 330, { s: 18, w: 700, c: C.t }); }); }
  // —— CIERRE ——
  { const a = vida(t, t_(70.1), t_(72.5)); if (a > 0) { A(a * 0.7, () => { X.fillStyle = '#030914'; X.fillRect(0, 0, W, H); });
    const TW = 520, TH = 260, GX = 36, x0 = (W - 3 * TW - 2 * GX) / 2, y0 = 230;
    const TILES = [
      [135, 'terrenos reales en venta', (x, y, q) => { const tr = [[88, C.ion, 'Fotocasa'], [45, '#B7F05A', 'Idealista'], [2, C.naranja, 'pisos.com']]; let bx = x; tr.forEach(([v, c]) => { const w = 440 * v / 135 * q; X.fillStyle = c; rr(bx, y, Math.max(0, w - 3), 16, 5); if (w > 4) X.fill(); bx += w; });
        tr.forEach(([v, c, n], k) => A(q, () => { punto(x + 6 + k * 150, y + 44, 5, c, 0); txt(`${n} ${v}`, x + 18 + k * 150, y + 50, { s: 16, c: C.t2 }); })); }],
      [269, 'proyectos estudiados', (x, y, q) => { for (let k = 0; k < 269; k++) { const cx = x + (k % 27) * 16.4, cy = y + Math.floor(k / 27) * 7.2 - 6, on = (k * 37) % 269 < 51, vis = k / 269 < q; if (!vis) continue; X.fillStyle = on ? C.menta : hexA(C.t3, 0.45); X.fillRect(cx, cy, 11, 4); } }],
      [51, 'aprobados por las IAs', (x, y, q) => { donut(x + 40, y + 16, 34, [{ v: 51, c: C.menta }, { v: 218, c: hexA(C.t3, 0.15) }], q, 12); txt('19 %', x + 40, y + 23, { s: 20, w: 700, f: 'g', a: 'center', c: C.titulo }); txt('de lo estudiado pasa', x + 96, y + 10, { s: 17, c: C.t2 }); txt('la criba y el comité', x + 96, y + 34, { s: 17, c: C.t2 }); }],
      [22, 'agentes con voto', (x, y, q) => { for (let k = 0; k < 22; k++) { const on = k / 22 < q; X.fillStyle = on ? [C.menta, C.ion, C.violeta, C.ambar][k % 4] : hexA(C.t3, 0.2); X.beginPath(); X.arc(x + 10 + k * 20, y + 16, 7, 0, 7); X.fill(); } }],
      [126, 'modelos de vivienda CUEVA', (x, y, q) => { for (let k = 0; k < 126; k++) { const on = k / 126 < q; X.fillStyle = on ? (k % 9 === 0 ? C.ion : hexA(C.ion, 0.55)) : hexA(C.t3, 0.15); X.fillRect(x + (k % 21) * 21, y + Math.floor(k / 21) * 7.4 - 8, 17, 5); } }],
      [1, 'operación en estudio', (x, y, q) => { const pu = 0.5 + 0.5 * Math.sin(t * 5); X.save(); X.globalAlpha *= q; X.strokeStyle = hexA(C.menta, 0.5 * (1 - pu)); X.lineWidth = 2; X.beginPath(); X.arc(x + 12, y + 16, 8 + pu * 14, 0, 7); X.stroke(); X.restore(); punto(x + 12, y + 16, 7, C.menta, 16); txt('LAB-P-0221 · Calle Pizarro 4', x + 40, y + 22, { s: 18, w: 700, c: C.titulo }); }]];
    TILES.forEach(([n, l, viz], k) => { const tx = x0 + (k % 3) * (TW + GX), ty = y0 + Math.floor(k / 3) * (TH + GX), e = ent(t, t_(70.2) + k * 0.09, 0.7), q = Ez.out(seg(t, t_(70.3) + k * 0.09, t_(71.3) + k * 0.09));
      if (e <= 0) return; A(e, () => { X.save(); X.translate(0, (1 - e) * 40); panel(tx, ty, TW, TH, { r: 22, acento: [C.ion, C.menta, C.menta, C.violeta, C.ion, C.ambar][k] });
        contador(n * q, tx + 40, ty + 104, { s: 84, w: 700, f: 'g', c: C.titulo }); txt(l, tx + 42, ty + 142, { s: 21, c: C.t2 }); X.save(); viz(tx + 42, ty + 190, q); X.restore(); X.restore(); }); }); } }
  { const a = ent(t, t_(72), 0.8); if (a > 0) A(a, () => { marca(W / 2, 880, 112); A(ent(t, t_(72.6)), () => txt('Del solar real a la vivienda terminada, con cada cifra demostrada.', W / 2, 960, { s: 32, w: 500, f: 'g', a: 'center', c: C.titulo }));
      A(ent(t, t_(73.6)), () => txt('space.med 0.8 · suelo, Catastro, anuncios y pantallas reales · dinero y rentabilidades simulados', W / 2, 1030, { s: 17, c: C.t3, a: 'center' })); }); }
  // indicadores
  { const cap = CAP(t), a = cap ? 0.95 : 0; if (a) { txt('space.med', 120, 92, { s: 22, w: 700, f: 'g', c: C.t }); txt(cap, 120 + ancho('space.med', { s: 22, w: 700, f: 'g' }) + 18, 92, { s: 22, w: 500, f: 'g', c: C.t3 }); } P.seguimiento(ETAPA(t), 0.95); }
}
window.CAPA = { capa };
})();
