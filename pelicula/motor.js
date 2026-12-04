/* space.med · película v3 · motor de dibujo determinista con transiciones de cine, cámara por fotogramas clave,
   brillo (bloom) nocturno, temas por escena y titulares cinéticos. dibujar(ctx, t) depende solo de t. */
'use strict';
const W = 1920, H = 1080;
const TEMAS = {
  claro: { nombre: 'claro', f1: '#F7F9FC', f2: '#E3E9F1', b1: '#0068FF', b1a: 0.10, b2: '#08926F', b2a: 0.09, rejilla: 'rgba(16,40,70,0.04)', orbita: 'rgba(0,104,255,0.09)',
    panel: 'rgba(255,255,255,0.96)', panel2: '#FFFFFF', panelSuave: 'rgba(255,255,255,0.78)', panelHundido: '#EEF2F7', borde: 'rgba(16,40,70,0.10)', borde2: 'rgba(16,40,70,0.20)', sombra: 'rgba(16,40,70,0.13)',
    t: '#0B1B2E', t2: '#3F5670', t3: '#7A8CA2', titulo: '#081627', menta: '#08926F', mentaV: '#00C08F', ion: '#0068FF', cian: '#0079C2', violeta: '#5B3FD6', naranja: '#D65A00', rojo: '#C62828', ambar: '#B77800', lima: '#5C8A00',
    sobre: '#FFFFFF', velo: 'rgba(238,242,247,0.85)', vineta: 'rgba(16,40,70,0.09)', grano: 'multiply', granoA: 0.025, foto: 0, avatarT: '#FFFFFF' },
  oscuro: { nombre: 'oscuro', f1: '#071528', f2: '#02060D', b1: '#00D8A4', b1a: 0.11, b2: '#3D8BFF', b2a: 0.14, rejilla: 'rgba(120,170,230,0.04)', orbita: 'rgba(61,139,255,0.09)',
    panel: 'rgba(12,30,56,0.80)', panel2: '#0E2442', panelSuave: 'rgba(12,32,60,0.55)', panelHundido: '#081A31', borde: 'rgba(120,170,230,0.18)', borde2: 'rgba(120,170,230,0.32)', sombra: 'rgba(0,0,0,0.55)',
    t: '#EEF4FB', t2: '#A9BED6', t3: '#6F87A6', titulo: '#F6FAFE', menta: '#00D8A4', mentaV: '#00E5B0', ion: '#4D95FF', cian: '#00AEEA', violeta: '#A58BFF', naranja: '#FF8A3D', rojo: '#FF5D6C', ambar: '#F0B429', lima: '#C6F36A',
    sobre: '#04131A', velo: 'rgba(3,10,20,0.66)', vineta: 'rgba(0,0,0,0.6)', grano: 'overlay', granoA: 0.04, foto: 0.16, avatarT: '#041220' }
};
const C = { ...TEMAS.claro };
let TEMA_FORZADO = null; // el botón del reproductor puede forzar un tema para toda la película
function tema(n) { Object.assign(C, TEMAS[TEMA_FORZADO || n] || TEMAS.claro); }
function forzarTema(n) { TEMA_FORZADO = n; }
const FG = '"Space Grotesk", "Segoe UI", Arial, sans-serif', FI = 'Inter, "Segoe UI", Arial, sans-serif';

const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => cl((t - a) / (b - a));
const lerp = (a, b, p) => a + (b - a) * p;
const Ez = {
  out: (p) => 1 - Math.pow(1 - p, 3), in: (p) => p * p * p, io: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  back: (p) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
  expo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)), suave: (p) => p * p * (3 - 2 * p),
  muelle: (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(10.5 * p)), // rebote amortiguado
  quint: (p) => (p < 0.5 ? 16 * p ** 5 : 1 - Math.pow(-2 * p + 2, 5) / 2)
};
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const fmt = (n, d = 0) => { const s = Math.abs(n).toFixed(d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (n < 0 ? '−' : '') + s.join(','); };
const hexA = (hex, a) => { if (hex.startsWith('rgba')) return hex; const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

let X = null;
function A(a, fn) { if (a <= 0.001) return; X.save(); X.globalAlpha *= cl(a); fn(); X.restore(); }
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
/* tarjeta con elevación de dos sombras (ambiente + contacto), brillo superior y acento opcional */
function panel(x, y, w, h, o = {}) {
  const r = o.r ?? 22, claro = C.nombre === 'claro';
  if (!o.plano) { X.save(); X.shadowColor = o.glow ?? C.sombra; X.shadowBlur = o.blur ?? 46; X.shadowOffsetY = o.dy ?? 18; rr(x, y, w, h, r); X.fillStyle = o.fill ?? C.panel; X.fill(); X.restore();
    X.save(); X.shadowColor = claro ? 'rgba(16,40,70,0.10)' : 'rgba(0,0,0,0.4)'; X.shadowBlur = 6; X.shadowOffsetY = 2; rr(x, y, w, h, r); X.fillStyle = o.fill ?? C.panel; X.fill(); X.restore(); }
  else { X.save(); rr(x, y, w, h, r); X.fillStyle = o.fill ?? C.panel; X.fill(); X.restore(); }
  X.save(); rr(x, y, w, h, r); X.clip(); const g = X.createLinearGradient(x, y, x, y + Math.min(h, 160)); g.addColorStop(0, claro ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = g; X.fillRect(x, y, w, Math.min(h, 160));
  if (o.acento) { X.fillStyle = o.acento; X.fillRect(x, y, 6, h); } X.restore();
  if (o.stroke !== false) { X.save(); rr(x + 0.75, y + 0.75, w - 1.5, h - 1.5, r); X.strokeStyle = o.stroke ?? C.borde; X.lineWidth = o.lw ?? 1.5; X.stroke(); X.restore(); }
}
function font(o) { return `${o.w ?? 400} ${o.s ?? 28}px ${o.f === 'g' ? FG : FI}`; }
function txt(s, x, y, o = {}) { X.save(); X.font = font(o); X.fillStyle = o.c ?? C.t; X.textAlign = o.a ?? 'left'; X.textBaseline = o.b ?? 'alphabetic'; if (o.ls) X.letterSpacing = o.ls + 'px';
  if (o.glow) { X.shadowColor = o.glow; X.shadowBlur = o.blur ?? 24; } X.fillText(s, x, y); const w = X.measureText(s).width; X.restore(); return w; }
function ancho(s, o) { X.save(); X.font = font(o); if (o.ls) X.letterSpacing = o.ls + 'px'; const w = X.measureText(s).width; X.restore(); return w; }
function lineas(s, maxW, o) { X.save(); X.font = font(o); const out = []; let l = ''; for (const p of String(s).split(' ')) { const t = l ? l + ' ' + p : p; if (X.measureText(t).width > maxW && l) { out.push(l); l = p; } else l = t; } if (l) out.push(l); X.restore(); return out; }
function parrafo(s, x, y, maxW, o = {}) { const L = lineas(s, maxW, o), lh = o.lh ?? (o.s ?? 28) * 1.3; L.forEach((l, i) => txt(l, x, y + i * lh, o)); return L.length * lh; }
/* revelado palabra a palabra con subida, desenfoque y ligero muelle */
function revela(s, x, y, maxW, o, p) {
  const L = lineas(s, maxW, o), lh = o.lh ?? (o.s ?? 28) * 1.18; let k = 0; const total = s.split(' ').length;
  L.forEach((l, i) => { let cx = o.a === 'center' ? x - ancho(l, o) / 2 : x; for (const w of l.split(' ')) { const q = cl((p * (total + 5) - k) / 5), e = Ez.muelle(q);
    if (q > 0) { X.save(); X.globalAlpha *= cl(q * 2.2); if (q < 0.6) X.filter = `blur(${((0.6 - q) * 10).toFixed(1)}px)`; txt(w, cx, y + i * lh + (1 - e) * (o.s ?? 28) * 0.55, { ...o, a: 'left' }); X.restore(); }
    cx += ancho(w + ' ', o); k++; } });
  return L.length * lh;
}
function chip(x, y, s, o = {}) { const fs = o.s ?? 22, pad = o.pad ?? 16, w = ancho(s, { s: fs, w: o.w ?? 600, f: o.f }) + pad * 2, h = fs * 1.9, c = o.c ?? C.menta;
  X.save(); rr(x, y, w, h, h / 2); X.fillStyle = o.fill ?? hexA(c, C.nombre === 'claro' ? 0.10 : 0.16); X.fill(); X.strokeStyle = hexA(c, 0.5); X.lineWidth = 1.5; X.stroke(); X.restore();
  txt(s, x + pad, y + h / 2 + fs * 0.36, { s: fs, w: o.w ?? 600, c: o.tc ?? c, f: o.f }); return w; }
function check(x, y, r, p = 1, c = C.menta) { X.save(); X.strokeStyle = c; X.lineWidth = r * 0.16; X.lineCap = 'round'; X.lineJoin = 'round';
  X.beginPath(); X.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Ez.out(cl(p * 1.6))); X.stroke();
  const q = cl(p * 1.6 - 0.6); if (q > 0) { X.beginPath(); const pts = [[x - r * 0.42, y + r * 0.02], [x - r * 0.1, y + r * 0.34], [x + r * 0.46, y - r * 0.3]];
    X.moveTo(...pts[0]); if (q < 0.4) X.lineTo(lerp(pts[0][0], pts[1][0], q / 0.4), lerp(pts[0][1], pts[1][1], q / 0.4)); else { X.lineTo(...pts[1]); const u = (q - 0.4) / 0.6; X.lineTo(lerp(pts[1][0], pts[2][0], u), lerp(pts[1][1], pts[2][1], u)); } X.stroke(); } X.restore(); }
function punto(x, y, r, c, glow = 14) { X.save(); if (glow) { X.shadowColor = c; X.shadowBlur = C.nombre === 'claro' ? glow * 0.5 : glow; } X.fillStyle = c; X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2); X.fill(); X.restore(); }
function avatar(x, y, r, ini, c, o = {}) {
  X.save(); X.shadowColor = o.activo ? hexA(c, 0.7) : C.sombra; X.shadowBlur = o.activo ? 40 * o.activo : 14; X.shadowOffsetY = o.activo ? 0 : 5;
  const g = X.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, hexA(c, 1)); g.addColorStop(1, hexA(c, 0.75)); X.fillStyle = g; X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2); X.fill(); X.restore();
  X.save(); X.strokeStyle = C.nombre === 'claro' ? '#FFFFFF' : 'rgba(255,255,255,0.35)'; X.lineWidth = 3; X.beginPath(); X.arc(x, y, r, 0, Math.PI * 2); X.stroke(); X.restore();
  if (o.activo) A(o.activo * 0.7, () => { X.save(); X.strokeStyle = c; X.lineWidth = 2.5; X.beginPath(); X.arc(x, y, r + 9 + 5 * Math.sin((o.t || 0) * 6), 0, Math.PI * 2); X.stroke(); X.restore(); });
  txt(ini, x, y + r * 0.36, { s: r * 0.95, w: 700, f: 'g', a: 'center', c: '#FFFFFF' });
}
function linea(pts, p = 1, o = {}) { if (pts.length < 2) return; let tot = 0; const L = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
  let rest = tot * cl(p); X.save(); X.strokeStyle = o.c ?? C.menta; X.lineWidth = o.lw ?? 3; X.lineCap = 'round'; X.lineJoin = 'round';
  if (o.glow) { X.shadowColor = o.c ?? C.menta; X.shadowBlur = C.nombre === 'claro' ? o.glow * 0.4 : o.glow; } if (o.dash) X.setLineDash(o.dash);
  X.beginPath(); X.moveTo(...pts[0]); for (let i = 1; i < pts.length && rest > 0; i++) { const d = L[i - 1]; if (rest >= d) X.lineTo(...pts[i]); else { const u = rest / d; X.lineTo(lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)); } rest -= d; } X.stroke(); X.restore(); }
function enRuta(pts, p) { let tot = 0; const L = []; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
  let r = tot * cl(p); for (let i = 1; i < pts.length; i++) { if (r <= L[i - 1]) { const u = r / L[i - 1]; return [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)]; } r -= L[i - 1]; } return pts[pts.length - 1]; }
function casita(x, y, s, o = {}) { const c = o.c ?? C.ion, pl = o.plantas ?? 1, an = o.ancho ?? 1, w = 60 * s * an, d = 34 * s, h = 26 * s * pl; X.save(); X.lineJoin = 'round'; X.lineWidth = 1.5;
  const iso = (px, py, pz) => [x + (px - py) * 0.866, y + (px + py) * 0.5 - pz]; const cara = (pts, f) => { X.beginPath(); X.moveTo(...pts[0]); pts.slice(1).forEach((p) => X.lineTo(...p)); X.closePath(); X.fillStyle = f; X.fill(); X.strokeStyle = hexA(c, 0.9); X.stroke(); };
  cara([iso(0, 0, 0), iso(w, 0, 0), iso(w, 0, h), iso(0, 0, h)], hexA(c, 0.28)); cara([iso(w, 0, 0), iso(w, d, 0), iso(w, d, h), iso(w, 0, h)], hexA(c, 0.16));
  if (o.tejado === 'plano') cara([iso(0, 0, h), iso(w, 0, h), iso(w, d, h), iso(0, d, h)], hexA(c, 0.42)); else { const r = 16 * s; cara([iso(0, 0, h), iso(w, 0, h), iso(w, d / 2, h + r), iso(0, d / 2, h + r)], hexA(c, 0.45)); cara([iso(w, 0, h), iso(w, d, h), iso(w, d / 2, h + r)], hexA(c, 0.3)); }
  X.restore(); }
function imagen(img, sx, sy, sw, sh, dx, dy, dw, dh, r = 0) { if (!img) { X.save(); X.fillStyle = C.panelHundido; rr(dx, dy, dw, dh, r); X.fill(); X.restore(); return; } X.save(); rr(dx, dy, dw, dh, r); X.clip(); X.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh); X.restore(); }
function sello(cx, cy, w, h, c, titulo, sub, p, rot = -0.035) { const e = Ez.muelle(cl(p)); if (p <= 0) return; A(cl(p * 3), () => { X.save(); X.translate(cx, cy); X.rotate(rot * (1 + (1 - e))); const k = lerp(1.6, 1, cl(e)); X.scale(k, k);
  panel(-w / 2, -h / 2, w, h, { fill: C.nombre === 'claro' ? '#FFFFFF' : 'rgba(4,20,30,0.95)', stroke: c, lw: 3.5, glow: hexA(c, 0.4), blur: 40, dy: 0 });
  txt(titulo, 0, sub ? -4 : 18, { s: h * 0.34, w: 700, f: 'g', a: 'center', c, ls: 4 }); if (sub) txt(sub, 0, h * 0.3, { s: h * 0.15, a: 'center', c: C.t2, w: 600 }); X.restore(); }); }

/* —— recursos de dibujo —— */
let GRANO = null, BUF = null;
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function preparar() { GRANO = lienzo(512, 512); const g = GRANO.getContext('2d'), im = g.createImageData(512, 512), r = rng(99);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (r() - 0.5) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
  BUF = { a: lienzo(W, H), b: lienzo(W, H), p: lienzo(480, 270) }; BUF.ca = BUF.a.getContext('2d'); BUF.cb = BUF.b.getContext('2d'); BUF.cp = BUF.p.getContext('2d'); }
function fondo(t) {
  const g = X.createLinearGradient(0, 0, 0, H); g.addColorStop(0, C.f1); g.addColorStop(1, C.f2); X.fillStyle = g; X.fillRect(0, 0, W, H);
  const brillo = (cx, cy, rad, col, a) => { const rg = X.createRadialGradient(cx, cy, 0, cx, cy, rad); rg.addColorStop(0, hexA(col, a)); rg.addColorStop(1, hexA(col, 0)); X.fillStyle = rg; X.fillRect(0, 0, W, H); };
  brillo(W * (0.78 + 0.05 * Math.sin(t * 0.05)), H * (0.12 + 0.04 * Math.cos(t * 0.07)), 1000, C.b1, C.b1a); brillo(W * (0.1 + 0.04 * Math.cos(t * 0.04)), H * 0.95, 950, C.b2, C.b2a);
  X.save(); X.strokeStyle = C.rejilla; X.lineWidth = 1; const off = (t * 6) % 80; X.beginPath(); for (let x = -off; x < W; x += 80) { X.moveTo(x, 0); X.lineTo(x, H); } for (let y = 0; y < H; y += 80) { X.moveTo(0, y); X.lineTo(W, y); } X.stroke(); X.restore();
  X.save(); X.translate(W * 0.62, H * 0.52); X.rotate(-0.18 + t * 0.004); for (let i = 0; i < 3; i++) { X.strokeStyle = C.orbita; X.lineWidth = 1.5; X.setLineDash(i === 2 ? [2, 10] : []); X.beginPath(); X.ellipse(0, 0, 700 + i * 180, 260 + i * 80, 0, 0, Math.PI * 2); X.stroke(); } X.restore();
}
function bloom(ctx, fuerza = 0.42) { const c = BUF.cp; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.drawImage(ctx.canvas, 0, 0, 480, 270);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fuerza; ctx.filter = 'blur(7px)'; ctx.drawImage(BUF.p, 0, 0, W, H); ctx.filter = 'blur(22px)'; ctx.globalAlpha = fuerza * 0.6; ctx.drawImage(BUF.p, 0, 0, W, H); ctx.restore(); }
function acabado(t) { const v = X.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.05); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, C.vineta); X.fillStyle = v; X.fillRect(0, 0, W, H);
  if (GRANO) { X.save(); X.globalAlpha = C.granoA; X.globalCompositeOperation = C.grano; const f = Math.floor(t * 24), ox = (f * 137) % 512, oy = (f * 251) % 512; for (let x = -ox; x < W; x += 512) for (let y = -oy; y < H; y += 512) X.drawImage(GRANO, x, y); X.restore(); } }

/* —— rótulos: «lateral» (abajo a la izquierda) o «grande» (titular cinético centrado) —— */
function rotulo(lt, r) {
  const ent = Ez.out(seg(lt, r.t0, r.t0 + 0.9)), sal = 1 - Ez.io(seg(lt, r.t1 - 0.55, r.t1)), a = Math.min(ent, sal); if (a <= 0) return;
  if (r.tipo === 'grande') { const s = r.s ?? 104, maxW = r.maxW ?? 1500, L = lineas(r.titulo, maxW, { s, w: 700, f: 'g' }), y0 = (r.y ?? H / 2) - (L.length - 1) * s * 0.55 + s * 0.35;
    A(a, () => { if (r.velo !== false) { X.save(); X.fillStyle = C.nombre === 'claro' ? '#F4F7FB' : '#030A14'; X.globalAlpha *= 0.94 * ent; X.fillRect(0, 0, W, H); X.restore(); }
      if (r.ceja) A(ent, () => txt(r.ceja, W / 2, y0 - s * 1.05 - 24, { s: 28, w: 600, f: 'g', c: C.menta, a: 'center', ls: 1 }));
      X.save(); const k = lerp(1.06, 1, Ez.out(seg(lt, r.t0, r.t1))); X.translate(W / 2, y0); X.scale(k, k); X.translate(-W / 2, -y0);
      revela(r.titulo, W / 2, y0, maxW, { s, w: 700, f: 'g', c: C.titulo, lh: s * 1.08, a: 'center' }, seg(lt, r.t0, r.t0 + 1.4)); X.restore();
      if (r.sub) A(seg(lt, r.t0 + 0.7, r.t0 + 1.5), () => parrafoC(r.sub, W / 2, y0 + (L.length - 1) * s * 1.08 + 70, 1100, { s: 30, c: C.t2, lh: 42 })); });
    return; }
  const x = r.x ?? 120, maxW = r.maxW ?? 760, s = r.s ?? 58, lt2 = lineas(r.titulo, maxW, { s, w: 700, f: 'g' }).length, hsub = r.sub ? lineas(r.sub, maxW, { s: 26 }).length * 36 : 0;
  const yBase = (r.y ?? (H - 110)) - hsub - (r.sub ? 22 : 0) - (lt2 - 1) * s * 1.1;
  A(a, () => { if (r.ceja) A(ent, () => { X.save(); X.fillStyle = C.menta; X.fillRect(x, yBase - s - 34, 36 * Ez.out(ent), 3); X.restore(); txt(r.ceja, x + 50, yBase - s - 24, { s: 22, w: 600, f: 'g', c: C.menta, ls: 0.5 }); });
    revela(r.titulo, x, yBase, maxW, { s, w: 700, f: 'g', c: C.titulo, lh: s * 1.1 }, seg(lt, r.t0, r.t0 + 1.5));
    if (r.sub) A(seg(lt, r.t0 + 0.6, r.t0 + 1.5), () => parrafo(r.sub, x, yBase + (lt2 - 1) * s * 1.1 + 52, maxW, { s: 26, c: C.t2, lh: 36 })); });
}
function parrafoC(s, x, y, maxW, o) { lineas(s, maxW, o).forEach((l, i) => txt(l, x, y + i * (o.lh ?? 40), { ...o, a: 'center' })); }

const ETAPAS = ['Suelo', 'Verificación', 'Generador', 'Red y Monte Carlo', 'Consejo', 'Persona', 'Plataforma', 'Inversor', 'Dinero', 'Libro'];
function seguimiento(k, a) { if (k == null || a <= 0) return; A(a, () => { let x = W - 120; const y = 84, items = ETAPAS.map((n, i) => ({ n, w: i === k ? ancho(n, { s: 17, w: 700 }) + 30 : 14 })); x -= items.reduce((s, it) => s + it.w + 8, 0);
  items.forEach((it, i) => { if (i === k) { X.save(); rr(x, y - 14, it.w, 28, 14); X.fillStyle = C.menta; X.fill(); X.restore(); txt(it.n, x + 15, y + 6, { s: 17, w: 700, c: C.sobre }); } else punto(x + 7, y, i < k ? 5 : 4, i < k ? C.menta : C.borde2, 0); x += it.w + 8; }); }); }

/* —— película —— */
const ESCENAS = [];
function escena(e) { ESCENAS.push(e); }
function duracion() { const u = ESCENAS[ESCENAS.length - 1]; return u.ini + u.dur; }
function colocar() { let t = 0; ESCENAS.forEach((e, i) => { e.ini = t; e.reloj = t - (i > 0 ? (e.trans?.dur ?? 0.9) / 2 : 0); t += e.dur; }); }
function camaraDe(e, lt) { const k = e.camara; if (!k) return e.cam ? e.cam(lt) : { s: 1 + 0.025 * cl(lt / e.dur), x: 0, y: 0 };
  if (lt <= k[0][0]) return { s: k[0][1], x: k[0][2], y: k[0][3] }; for (let i = 1; i < k.length; i++) if (lt <= k[i][0]) { const p = Ez.io(seg(lt, k[i - 1][0], k[i][0])); return { s: lerp(k[i - 1][1], k[i][1], p), x: lerp(k[i - 1][2], k[i][2], p), y: lerp(k[i - 1][3], k[i][3], p) }; }
  const u = k[k.length - 1]; return { s: u[1], x: u[2], y: u[3] }; }
function dibujarEscena(e, lt) { const l = cl(lt, 0, e.dur); X.save(); const cam = camaraDe(e, l); X.translate(W / 2 + (cam.x || 0), H / 2 + (cam.y || 0)); X.scale(cam.s, cam.s); X.translate(-W / 2, -H / 2); e.dibujar(l, e); X.restore();
  for (const r of e.rotulos || []) rotulo(l, r); }
/* una escena completa en un lienzo: tema, fondo, contenido, indicadores, brillo y acabado */
function pintarEscena(ctx, e, lt, t) {
  X = ctx; X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none'; tema(e.tema || 'claro');
  fondo(t); dibujarEscena(e, lt);
  const a = Math.min(seg(lt, 0.4, 1.2), 1 - seg(lt, e.dur - 0.6, e.dur));
  if (e.capitulo) A(a * 0.95, () => { txt('space.med', 120, 92, { s: 22, w: 700, f: 'g', c: C.t }); txt(e.capitulo, 120 + ancho('space.med', { s: 22, w: 700, f: 'g' }) + 18, 92, { s: 22, w: 500, f: 'g', c: C.t3 }); });
  seguimiento(e.etapa, a * 0.95);
  if (e.destello) { const f = e.destello.find((d) => lt >= d && lt < d + 0.22); if (f != null) A(1 - (lt - f) / 0.22, () => { X.fillStyle = C.nombre === 'claro' ? '#FFFFFF' : '#D8FFF2'; X.fillRect(0, 0, W, H); }); }
  if (C.nombre === 'oscuro' && e.bloom !== false) bloom(ctx, e.bloom ?? 0.42);
  acabado(t);
}
/* transiciones entre la escena saliente (lienzo a) y la entrante (lienzo b) */
const TRANS = {
  fundido(ctx, a, b, p) { ctx.drawImage(a, 0, 0); ctx.globalAlpha = Ez.io(p); ctx.drawImage(b, 0, 0); },
  zoom(ctx, a, b, p) { const e = Ez.io(p); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 + 0.18 * e, 1 + 0.18 * e); ctx.translate(-W / 2, -H / 2); ctx.filter = `blur(${(14 * e).toFixed(1)}px)`; ctx.drawImage(a, 0, 0); ctx.restore();
    ctx.save(); ctx.globalAlpha = Ez.out(cl(p * 1.4 - 0.2)); const k = lerp(0.9, 1, Ez.out(p)); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2); ctx.filter = `blur(${(10 * (1 - e)).toFixed(1)}px)`; ctx.drawImage(b, 0, 0); ctx.restore(); },
  iris(ctx, a, b, p, o) { const e = Ez.quint(p), cx = o.cx ?? W / 2, cy = o.cy ?? H / 2, R = e * Math.hypot(W, H); ctx.drawImage(a, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, R), 0, Math.PI * 2); ctx.clip(); ctx.drawImage(b, 0, 0); ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(0,216,164,0.9)'; ctx.lineWidth = 6; ctx.shadowColor = '#00D8A4'; ctx.shadowBlur = 30; ctx.globalAlpha = 1 - e; ctx.beginPath(); ctx.arc(cx, cy, Math.max(0.1, R), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); },
  barrido(ctx, a, b, p) { const e = Ez.quint(p), x = lerp(-500, W + 300, e), sk = 380; ctx.drawImage(a, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(x + sk, -10); ctx.lineTo(x, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.clip(); ctx.drawImage(b, 0, 0); ctx.restore();
    ctx.save(); const g = ctx.createLinearGradient(x - 60, 0, x + 60, 0); g.addColorStop(0, 'rgba(0,216,164,0)'); g.addColorStop(0.5, 'rgba(0,216,164,0.95)'); g.addColorStop(1, 'rgba(0,216,164,0)');
    ctx.strokeStyle = '#7CF5D2'; ctx.lineWidth = 5; ctx.shadowColor = '#00D8A4'; ctx.shadowBlur = 40; ctx.beginPath(); ctx.moveTo(x + sk, -10); ctx.lineTo(x, H + 10); ctx.stroke(); ctx.restore(); },
  empuje(ctx, a, b, p) { const e = Ez.quint(p); ctx.save(); ctx.translate(-W * 0.32 * e, 0); ctx.drawImage(a, 0, 0); ctx.fillStyle = `rgba(0,10,20,${0.35 * e})`; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.translate(W * (1 - e), 0); ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 80; ctx.shadowOffsetX = -20; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.shadowColor = 'transparent'; ctx.drawImage(b, 0, 0); ctx.restore(); },
  corte(ctx, a, b, p) { ctx.drawImage(p < 0.5 ? a : b, 0, 0); const f = 1 - Math.abs(p - 0.5) / 0.18; if (f > 0) { ctx.globalAlpha = cl(f) * 0.9; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H); } }
};
function dibujar(ctx, t) {
  const n = ESCENAS.length; let i = ESCENAS.findIndex((e) => t >= e.ini && t < e.ini + e.dur); if (i < 0) i = t < 0 ? 0 : n - 1;
  // ¿estamos en la ventana de transición con la siguiente o la anterior?
  let a = null, b = null, p = 0;
  const sig = ESCENAS[i + 1], ant = ESCENAS[i - 1], cur = ESCENAS[i];
  const dSig = sig ? (sig.trans?.dur ?? 0.9) : 0, dCur = ant ? (cur.trans?.dur ?? 0.9) : 0;
  if (sig && t > sig.ini - dSig / 2) { a = cur; b = sig; p = (t - (sig.ini - dSig / 2)) / dSig; }
  else if (ant && t < cur.ini + dCur / 2) { a = ant; b = cur; p = (t - (cur.ini - dCur / 2)) / dCur; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  if (!a) { pintarEscena(ctx, cur, t - cur.reloj, t); return; }
  pintarEscena(BUF.ca, a, t - a.reloj, t); pintarEscena(BUF.cb, b, Math.max(0, t - b.reloj), t);
  X = ctx; ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); (TRANS[b.trans?.tipo || 'fundido'] || TRANS.fundido)(ctx, BUF.a, BUF.b, cl(p), b.trans || {}); ctx.restore();
}
function usar(ctx) { X = ctx; }
window.PELI = { usar, rotulo, seguimiento, fondoTema: fondo, acabado, W, H, C, TEMAS, tema, forzarTema, FG, FI, cl, seg, lerp, Ez, rng, gauss, fmt, hexA, A, rr, panel, txt, ancho, lineas, parrafo, parrafoC, revela, chip, check, punto, avatar, linea, enRuta, casita, imagen, sello,
  escena, ESCENAS, colocar, duracion, dibujar, dibujarEscena, preparar, get X() { return X; } };
