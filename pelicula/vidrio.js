/* space.med · película · TARJETAS DE CRISTAL (sustituyen al portátil y al móvil con capturas): vistas de la plataforma dibujadas
   con datos de LAB-P-0221 (Natura, recálculo del laboratorio 0.8) a la resolución del vídeo. Las usa mundo.js. */
'use strict';
window.VIDRIO_TARJETAS = (() => {
  const P = window.PELI, PR = window.DATOS_PROYECTO, f = P.fmt, pct = (v, d = 1) => f(v * 100, d) + ' %';
  const fondo = (X, cw, ch, R, acento) => { const g = X.createLinearGradient(0, 0, cw, ch); g.addColorStop(0, 'rgba(70,115,190,0.42)'); g.addColorStop(0.45, 'rgba(18,40,80,0.62)'); g.addColorStop(1, 'rgba(8,24,52,0.74)');
    P.rr(10, 10, cw - 20, ch - 20, R); X.fillStyle = g; X.fill(); X.lineWidth = 3; X.strokeStyle = 'rgba(210,232,255,0.55)'; X.stroke();
    const h = X.createLinearGradient(0, 0, 0, ch * 0.5); h.addColorStop(0, 'rgba(255,255,255,0.10)'); h.addColorStop(1, 'rgba(255,255,255,0)'); P.rr(12, 12, cw - 24, ch * 0.5, R); X.fillStyle = h; X.fill();
    const a = X.createLinearGradient(0, 0, cw, 0); a.addColorStop(0, acento); a.addColorStop(0.6, P.hexA(acento, 0)); X.fillStyle = a; X.fillRect(R, 10, cw * 0.6, 5); };
  const cab = (titulo, sub, x, y, acento) => { P.txt(titulo, x, y, { s: 46, w: 700, f: 'g', c: '#F6FAFE' }); if (sub) P.txt(sub, x, y + 48, { s: 28, c: '#B9CCE3' }); P.punto(x - 30, y - 15, 9, acento, 18); };
  const donut = (X, cx, cy, r, partes, p, gr) => { const tot = partes.reduce((s, q) => s + q.v, 0); let a = -Math.PI / 2; X.save(); X.lineWidth = gr; X.strokeStyle = 'rgba(170,200,240,0.16)'; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.stroke();
    for (const q of partes) { const da = q.v / tot * Math.PI * 2 * P.Ez.out(p); X.strokeStyle = q.c; X.beginPath(); X.arc(cx, cy, r, a, a + Math.max(0, da - 0.03)); X.stroke(); a += da; } X.restore(); };
  window.VIDRIO_FONDO = fondo;
  const M = '#00D8A4', I = '#4D95FF', VI = '#A58BFF', AM = '#F0B429', RO = '#FF5D6C';
  return [
    { id: 'parcela', w: 1.72, h: 1.12, px: 640, pos: [-7.1, 1.95, -2.3], ry: 0.2, acento: I, entra: 50.2, sale: 53.4, dibujar(X, cw, ch, q) {
      cab('Parcela verificada', 'calle Pizarro 4 · Badia Gran (Llucmajor)', 70, 96, I);
      const ix = 70, iy = 160, iw = 560, ih = 380; P.imagen(window.IMG.ortoP, 700 - 300, 700 - 204, 600, 408, ix, iy, iw, ih, 22);
      const GP = window.DATOS_GEO_P; if (GP?.parcela) { X.save(); P.rr(ix, iy, iw, ih, 22); X.clip(); X.beginPath(); GP.parcela.forEach(([px, py], i) => { const x = ix + (px - 400) / 600 * iw, y = iy + (py - 496) / 408 * ih; i ? X.lineTo(x, y) : X.moveTo(x, y); }); X.closePath();
        X.fillStyle = P.hexA(M, 0.22 * P.Ez.out(q)); X.fill(); X.lineWidth = 6; X.strokeStyle = M; X.setLineDash([2000]); X.lineDashOffset = 2000 * (1 - P.Ez.out(q)); X.stroke(); X.restore(); }
      [['Referencia catastral', '8945405DD7684N'], ['Superficie', '605 m² · Catastro'], ['Precio de trabajo', '310.000 € · anuncio'], ['Ocupación', '21 % · 0,34 m²/m²']].forEach(([k, v], i) => { const y = 200 + i * 86; P.A(P.cl(q * 3 - i * 0.3), () => { P.txt(k, 670, y, { s: 25, c: '#8FA8C6' }); P.txt(v, 670, y + 40, { s: 33, w: 700, f: 'g', c: '#F6FAFE' }); }); });
      P.txt('ortofoto PNOA © IGN · solar vacío, ubicación exacta por dirección', 70, ch - 40, { s: 23, c: '#7F98B8' }); } },
    { id: 'mercado', w: 1.6, h: 1.0, px: 640, pos: [-6.8, 2.55, -3.3], ry: 0.18, acento: AM, entra: 50.5, sale: 53.6, dibujar(X, cw, ch, q) {
      cab('Mercado', 'casas comparables en venta · entorno', 70, 96, AM);
      P.txt(f(Math.round(6098 * P.Ez.out(q))) + ' €/m²', 70, 260, { s: 92, w: 700, f: 'g', c: '#F6FAFE' }); P.txt('mediana de 9 casas comparables (Idealista, 120–450 m²)', 74, 304, { s: 24, c: '#B9CCE3' });
      const x0 = 70, x1 = cw - 70, vx = (v) => x0 + (v - 3000) / 8500 * (x1 - x0), y = 420; X.fillStyle = 'rgba(170,200,240,0.18)'; P.rr(x0, y, x1 - x0, 14, 7); X.fill(); X.fillStyle = P.hexA(AM, 0.55); P.rr(vx(3259), y, vx(11032) - vx(3259), 14, 7); X.fill();
      [[4782, 'escriturado', '#8FA8C6', -1], [4922, 'oferta', '#B9CCE3', 1], [6098, 'referencia', AM, -1], [6196, 'venta prevista', M, 1]].forEach(([v, k, c, lado], i) => P.A(P.cl(q * 2.5 - i * 0.25), () => { P.punto(vx(v), y + 7, 11, c, 10); P.txt(`${k} ${f(v)}`, vx(v), lado < 0 ? y - 26 : y + 62, { s: 23, w: 700, c, a: 'center' }); }));
      P.txt('rango de los comparables: 3.259–11.032 €/m² · precio pedido', 70, ch - 40, { s: 23, c: '#7F98B8' }); } },
    { id: 'red', w: 1.6, h: 1.0, px: 640, pos: [-4.7, 2.45, -2.9], ry: 0.14, acento: VI, entra: 50.9, sale: 54.2, dibujar(X, cw, ch, q) {
      cab('Red neuronal', 'la criba del laboratorio', 70, 96, VI);
      const capas = [13, 22, 24, 24, 24, 4], x0 = 80, x1 = 560, y0 = 170, y1 = 520, pos = capas.map((n, l) => Array.from({ length: n }, (_, i) => [x0 + l * (x1 - x0) / 5, (y0 + y1) / 2 + (i - (n - 1) / 2) * Math.min(14, (y1 - y0) / n)]));
      X.save(); X.globalAlpha *= 0.18 * P.Ez.out(q); X.strokeStyle = VI; X.lineWidth = 1; for (let l = 0; l < 5; l++) for (const a of pos[l]) for (let k = 0; k < pos[l + 1].length; k += 3) { const b = pos[l + 1][k]; X.beginPath(); X.moveTo(a[0], a[1]); X.lineTo(b[0], b[1]); X.stroke(); } X.restore();
      pos.forEach((L, l) => L.forEach(([x, y]) => P.A(P.cl(q * 2 - l * 0.2), () => P.punto(x, y, 4, l === 5 ? M : '#9FC0FF', 6))));
      [['predicción', '10,0 %', '#9FC0FF'], ['Monte Carlo', '10,9 %', M], ['error', '0,9 puntos', '#F6FAFE']].forEach(([k, v, c], i) => { P.txt(k, 640, 220 + i * 110, { s: 25, c: '#8FA8C6' }); P.txt(v, 640, 270 + i * 110, { s: 44, w: 700, f: 'g', c }); });
      P.txt('arquitectura 13-22-24-24-24-4 · generación 5.616 · fiabilidad 0,66', 70, ch - 40, { s: 22, c: '#7F98B8' }); } },
    { id: 'estres', w: 1.55, h: 0.98, px: 640, pos: [-0.55, 2.45, -2.75], ry: 0.08, acento: RO, entra: 51.5, sale: 55.2, dibujar(X, cw, ch, q) {
      cab('Estrés', 'todo en contra a la vez', 70, 96, RO);
      const E = PR.estres, b = PR.sim.anual, bx = 70, by = 380, bw = 300, sc = 1300;
      [[b, 'base', M], [E.anual, 'estrés', RO]].forEach(([v, k, c], i) => { const h = v * sc * P.Ez.out(q); X.fillStyle = c; P.rr(bx + i * 170, by - h, 120, Math.max(4, h), 12); X.fill(); P.txt(pct(v), bx + i * 170 + 60, by - h - 18, { s: 34, w: 700, f: 'g', a: 'center', c }); P.txt(k, bx + i * 170 + 60, by + 40, { s: 25, a: 'center', c: '#B9CCE3' }); });
      [['P5', pct(E.p5)], ['CVaR 5 %', pct(E.cvar5)], ['P(pérdida)', pct(E.pp)]].forEach(([k, v], i) => { P.txt(k, 470, 200 + i * 88, { s: 25, c: '#8FA8C6' }); P.txt(v, 470, 244 + i * 88, { s: 40, w: 700, f: 'g', c: '#F6FAFE' }); });
      P.txt('venta −12 % · obra +10 % · +6 meses · tipo +1,5', 70, ch - 84, { s: 24, w: 600, c: RO }); P.txt('la venta puede caer un 27 % antes de perder', 70, ch - 40, { s: 23, c: '#8FA8C6' }); } },
    { id: 'montaje', w: 1.72, h: 1.1, px: 640, pos: [1.75, 0.68, -1.6], ry: -0.02, acento: I, entra: 52.8, sale: 99, dibujar(X, cw, ch, q) {
      const N = window.NATURA?.cab; cab('Montaje CUEVA', '365 piezas en 9 fases · la Natura del generador', 70, 96, I);

      if (N) { const F = N.fases, fin = N.fin, x0 = 470, x1 = cw - 70; F.forEach((fz, i) => { const t1 = i < F.length - 1 ? F[i + 1].t : fin, y = 176 + i * 50, w = (t1 - fz.t) / fin * (x1 - x0), x = x0 + fz.t / fin * (x1 - x0), e = P.Ez.out(P.cl(q * 1.6 - i * 0.07));
        X.fillStyle = P.hexA([I, I, I, I, VI, VI, VI, AM, M][i] || I, 0.9); P.rr(x, y, Math.max(6, w * e), 26, 8); X.fill(); P.txt(fz.nombre.replace('Planta baja · ', 'PB · ').replace('Planta primera · ', 'P1 · ').replace('Exteriores · ', ''), x0 - 16, y + 21, { s: 21, c: '#B9CCE3', a: 'right' }); }); }
      P.txt('calendario del montaje del propio generador', 70, ch - 40, { s: 23, c: '#7F98B8' }); } },
    { id: 'op', w: 3.3, h: 2.06, px: 640, pos: [-3.3, 1.2, -1.75], ry: 0.12, acento: M, entra: 51.1, sale: 55.0, dibujar(X, cw, ch, q) {
      cab('Operación LAB-P-0221', 'Natura · calle Pizarro 4, Badia Gran (Llucmajor) · 605 m²', 90, 110, M);
      P.chip(cw - 90 - P.ancho('aprobada por el consejo · en estudio', { s: 26, w: 700 }) - 32, 72, 'aprobada por el consejo · en estudio', { s: 26, c: M });
      P.imagen(window.IMG.naturaJardin, 230, 130, 1140, 760, 90, 210, 860, 573, 26);
      P.txt('Modelo Natura del generador CUEVA · 203,9 m² · 3 dormitorios', 90, 836, { s: 25, c: '#B9CCE3' });
      const x = 1030; P.txt('Rentabilidad anual simulada', x, 250, { s: 30, c: '#B9CCE3' }); P.txt(pct(PR.sim.anual * P.Ez.out(q)), x, 372, { s: 132, w: 700, f: 'g', c: M });
      [['P5', pct(PR.sim.p5)], ['CVaR 5 %', pct(PR.sim.cvar5)], ['P(pérdida)', pct(PR.sim.pp)]].forEach(([k, v], i) => { P.txt(k, x + i * 300, 452, { s: 27, c: '#8FA8C6' }); P.txt(v, x + i * 300, 500, { s: 46, w: 700, f: 'g', c: '#F6FAFE' }); });
      P.txt('Aportan ' + f(Math.round(PR.sim.aportado / 100) * 100) + ' € entre capital y préstamo', x, 572, { s: 29, w: 600, c: '#DCE8F6' });
      const H = PR.sim.h, n = H.h.length, mx = Math.max(...H.h), bx = x, by = 840, bw = 880, bh = 200, cw2 = bw / n;
      H.h.forEach((c, i) => { const v = H.desde + (i + 0.5) * (H.hasta - H.desde) / n, hh = c / mx * bh * P.Ez.out(P.cl(q * 1.4 - i / n * 0.4)); X.fillStyle = v < 0 ? RO : P.hexA(M, 0.55 + 0.45 * (c / mx)); P.rr(bx + i * cw2 + 3, by - hh, cw2 - 6, Math.max(2, hh), 5); X.fill(); });
      X.fillStyle = 'rgba(200,220,245,0.35)'; X.fillRect(bx, by + 6, bw, 2); P.txt('1.000 escenarios Monte Carlo · distribución de la rentabilidad anual', bx, by + 52, { s: 25, c: '#8FA8C6' });
      P.txt('Dinero y rentabilidades simulados · solo interés no vinculante', 90, ch - 70, { s: 25, c: '#7F98B8' }); } },
    { id: 'libro', w: 1.62, h: 1.16, px: 640, pos: [0.45, 1.85, -2.3], ry: 0.02, acento: I, entra: 52.3, sale: 56.2, dibujar(X, cw, ch, q) {
      cab('Libro mayor', 'auditoría de cada paso', 70, 96, I);
      P.txt(f(Math.round(18600 * P.Ez.out(q))), 70, 290, { s: 120, w: 700, f: 'g', c: I }); P.txt('asientos firmados (más de)', 74, 336, { s: 27, c: '#B9CCE3' });
      [['proyecto.propuesto', 'Vera'], ['proyecto.simulado', '1.000 escenarios'], ['debate.intervencion', '12 votos razonados'], ['proyecto.auditado', 'Telm · conforme'], ['proyecto.consejo', 'definitiva · 5 de 5']].forEach(([k, v], i) => {
        const y = 420 + i * 56; P.A(P.cl(q * 3 - i * 0.3), () => { P.check(86, y - 9, 12, 1, M); P.txt(k, 116, y, { s: 27, w: 600, c: '#E6EEF8' }); P.txt(v, cw - 70, y, { s: 25, c: '#8FA8C6', a: 'right' }); }); });
      ['SHA-256', 'Ed25519', 'Merkle · 388 sellos'].forEach((k, i) => P.chip(70 + [0, 190, 380][i], ch - 96, k, { s: 23, c: [I, VI, M][i] })); } },
    { id: 'consejo', w: 1.62, h: 1.02, px: 640, pos: [-0.85, 0.72, -1.35], ry: 0.06, acento: VI, entra: 51.9, sale: 55.6, dibujar(X, cw, ch, q) {
      cab('Comité y consejo', 'once agentes y cinco consejeros', 70, 96, VI);
      donut(X, 190, 330, 96, [{ v: PR.comite.f, c: M }, { v: PR.comite.ab, c: '#6F87A6' }], q, 30); P.txt(`${PR.comite.f}–${PR.comite.c}`, 190, 346, { s: 54, w: 700, f: 'g', c: '#F6FAFE', a: 'center' }); P.txt(`${PR.comite.ab} abstenciones`, 190, 470, { s: 24, c: '#8FA8C6', a: 'center' });
      PR.consejo.asientos.forEach((c, i) => { const y = 236 + i * 58; P.A(P.cl(q * 3 - i * 0.25), () => { P.check(370, y - 9, 12, 1, M); P.txt(c.n, 400, y, { s: 29, w: 700, c: '#E6EEF8' }); P.txt(c.t.replace(' (IA)', ''), 540, y, { s: 23, c: '#8FA8C6' }); }); });
      P.chip(70, ch - 92, `consejo ${PR.consejo.f} de 5 · aprobación definitiva`, { s: 25, c: M }); } },
    { id: 'obra', w: 1.72, h: 1.06, px: 640, pos: [2.5, 2.2, -2.7], ry: -0.08, acento: AM, entra: 53.3, sale: 99, dibujar(X, cw, ch, q) {
      const C2 = PR.cueva || { obraTotal: 409331, tramos: [{ tramo: 'FAB', importe: 286532 }, { tramo: 'LOG', importe: 40933 }, { tramo: 'MON', importe: 81866 }] };
      cab('Obra por tramos', 'se libera contra evidencia', 70, 96, AM); P.txt(f(Math.round(C2.obraTotal * P.Ez.out(q))) + ' €', 70, 268, { s: 96, w: 700, f: 'g', c: '#F6FAFE' }); P.txt('obra de la Natura con logística y montaje · 2.008 €/m²', 74, 314, { s: 25, c: '#B9CCE3' });
      const cols = { FAB: I, LOG: VI, MON: M }, nom = { FAB: 'fabricación', LOG: 'logística', MON: 'montaje' }; let x = 70; const bw = cw - 140;
      C2.tramos.forEach((tr) => { const w = bw * tr.importe / C2.obraTotal * P.Ez.out(q); X.fillStyle = cols[tr.tramo]; P.rr(x, 360, Math.max(0, w - 6), 44, 10); if (w > 8) X.fill(); x += w; });
      C2.tramos.forEach((tr, i) => { const y = 462 + i * 54; P.punto(84, y - 9, 9, cols[tr.tramo], 0); P.txt(`${tr.tramo} · ${nom[tr.tramo]}`, 110, y, { s: 29, w: 600, c: '#E6EEF8' }); P.txt(f(tr.importe) + ' €', cw - 70, y, { s: 29, w: 700, f: 'g', a: 'right', c: '#F6FAFE' }); });
      P.txt('cada tramo abre con una puerta GO/NO-GO del 60 %', 70, ch - 34, { s: 25, c: '#8FA8C6' }); } },
    { id: 'lab', w: 1.72, h: 1.0, px: 640, pos: [4.6, 2.35, -3.4], ry: -0.18, acento: M, entra: 54.1, sale: 99, dibujar(X, cw, ch, q) {
      cab('Laboratorio de IAs', 'del anuncio real al comité', 70, 96, M);
      [[135, 'terrenos reales en venta', I], [269, 'proyectos estudiados', '#B9CCE3'], [51, 'aprobados por las IAs', M]].forEach(([v, k, c], i) => { const x = 70 + i * 330; P.txt(f(Math.round(v * P.Ez.out(P.cl(q * 1.5 - i * 0.2)))), x, 290, { s: 100, w: 700, f: 'g', c }); P.parrafo(k, x + 4, 340, 290, { s: 26, c: '#B9CCE3', lh: 32 }); });
      for (let k = 0; k < 269; k++) { const on = (k * 37) % 269 < 51, vis = k / 269 < q; if (!vis) continue; X.fillStyle = on ? M : 'rgba(170,200,240,0.28)'; X.fillRect(70 + (k % 45) * 22, 418 + Math.floor(k / 45) * 18, 16, 11); }
      P.txt('fuentes: Idealista, Fotocasa y pisos.com · Catastro', 70, ch - 30, { s: 24, c: '#8FA8C6' }); } },
  ];
})();
window.VIDRIO_MOVIL = { w: 0.86, h: 1.78, px: 860, dibujar(X, cw, ch, q, t) {
  const P = window.PELI, PR = window.DATOS_PROYECTO, f = P.fmt, M = '#00D8A4';
  const g = X.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#0B1F3A'); g.addColorStop(1, '#04101F'); P.rr(0, 0, cw, ch, 70); X.fillStyle = g; X.fill();
  P.txt('space', 56, 112, { s: 40, w: 700, f: 'g', c: '#F6FAFE' }); P.txt('.', 56 + P.ancho('space', { s: 40, w: 700, f: 'g' }), 112, { s: 40, w: 700, f: 'g', c: M }); P.txt('med', 56 + P.ancho('space.', { s: 40, w: 700, f: 'g' }), 112, { s: 40, w: 700, f: 'g', c: '#F6FAFE' });
  P.chip(cw - 56 - P.ancho('demo', { s: 22, w: 700 }) - 32, 76, 'demo', { s: 22, c: '#4D95FF' });
  P.imagen(window.IMG.naturaAcceso, 300, 150, 1000, 700, 40, 160, cw - 80, 470, 34);
  P.txt('LAB-P-0221 · Natura', 56, 712, { s: 46, w: 700, f: 'g', c: '#F6FAFE' }); P.txt('Calle Pizarro 4 · Llucmajor · en estudio', 56, 758, { s: 27, c: '#B9CCE3' });
  P.txt(f(PR.sim.anual * 100 * P.Ez.out(q), 1) + ' %', 56, 900, { s: 118, w: 700, f: 'g', c: M }); P.txt('rentabilidad anual simulada', 60, 948, { s: 27, c: '#B9CCE3' });
  [['Aportan', f(Math.round(PR.sim.aportado / 100) * 100) + ' €'], ['P(pérdida)', f(PR.sim.pp * 100, 1) + ' %'], ['Obra', '409.331 € por tramos']].forEach(([k, v], i) => { const y = 1040 + i * 64; P.txt(k, 56, y, { s: 29, c: '#8FA8C6' }); P.txt(v, cw - 56, y, { s: 31, w: 700, f: 'g', a: 'right', c: '#F6FAFE' }); X.fillStyle = 'rgba(170,200,240,0.14)'; X.fillRect(56, y + 22, cw - 112, 2); });
  const b = 0.5 + 0.5 * Math.sin(t * 3.2); P.rr(56, 1270, cw - 112, 104, 52); X.fillStyle = P.hexA(M, 0.85 + 0.15 * b); X.fill(); P.txt('Registrar interés', cw / 2, 1336, { s: 36, w: 700, f: 'g', a: 'center', c: '#04131A' });
  P.txt('no vinculante · 4 días de reflexión', cw / 2, 1418, { s: 26, a: 'center', c: '#8FA8C6' }); P.txt('dinero simulado', cw / 2, 1460, { s: 26, a: 'center', c: '#6F87A6' });
} };
