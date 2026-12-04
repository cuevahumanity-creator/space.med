// Genera la marca de space.med (SVG): símbolo, logotipo horizontal claro/oscuro, favicon e icono de app.
//   node herramientas/marca.mjs
// El logotipo NO usa ninguna fuente: las letras son trazos geométricos monolínea dibujados aquí, así se ve igual en todas partes.
// Idea: el ARCO es a la vez la boca de la CUEVA, el sol sobre el Mediterráneo y una órbita (space); el PUNTO es el «.» de
// space.med y un satélite sobre esa órbita; las dos líneas son el horizonte y la trama de 0,75 m sobre la que se construye todo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'marca', 'v1');
fs.mkdirSync(DIR, { recursive: true });

const C = { ion: '#0068FF', cyan: '#00AEEA', mint: '#00D8A4', navy: '#071628', noche: '#040D18', blanco: '#E8F1FB', tinta: '#0B1B2E' };
const grad = (id) => `<linearGradient id="${id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${C.ion}"/><stop offset=".55" stop-color="${C.cyan}"/><stop offset="1" stop-color="${C.mint}"/></linearGradient>`;

// —— símbolo (64 × 64) ——
function simbolo({ fondo = true, linea = C.blanco, id = 'g' } = {}) {
  const cx = 32, cy = 39, r = 18;
  const ang = (-52 * Math.PI) / 180;
  const px = +(cx + r * Math.cos(ang)).toFixed(2), py = +(cy + r * Math.sin(ang)).toFixed(2);
  return `${fondo ? `<rect x="1" y="1" width="62" height="62" rx="17" fill="url(#${id}f)"/><rect x="1.5" y="1.5" width="61" height="61" rx="16.5" fill="none" stroke="url(#${id})" stroke-opacity=".45"/>` : ''}
  <path d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="url(#${id})" stroke-width="5.6" stroke-linecap="round"/>
  <path d="M10.5 ${cy + 6.5} H53.5" stroke="${linea}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M19 ${cy + 13.5} H45" stroke="${linea}" stroke-opacity=".5" stroke-width="3.6" stroke-linecap="round"/>
  <circle cx="${px}" cy="${py}" r="6.4" fill="${fondo ? C.navy : 'none'}"/>
  <circle cx="${px}" cy="${py}" r="4.3" fill="${C.mint}"/>`;
}
const defsSimbolo = (id) => `<defs>${grad(id)}<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B2340"/><stop offset="1" stop-color="${C.noche}"/></linearGradient></defs>`;

// —— logotipo monolínea: x-height 36 (y 24 → 60), trazo 7, cuencos de radio 15 ——
const T = 7, Y0 = 27.5, Y1 = 56.5, CY = 42, R = 14.5;
function letras() {
  let x = 0; const p = [];
  const avance = (w, gap = 8.5) => { const x0 = x; x += w + gap; return x0; };
  // s
  { const a = avance(25); p.push(`M${a + 23.5} ${Y0 + 4.2} C${a + 20} ${Y0 - 1.2} ${a + 2.5} ${Y0 - 1.8} ${a + 2.5} ${Y0 + 7.2} C${a + 2.5} ${CY - 1.5} ${a + 23} ${CY - 1} ${a + 23} ${CY + 7} C${a + 23} ${Y1 + 1.2} ${a + 4} ${Y1 + 1.8} ${a + 1} ${Y1 - 4}`); }
  // p
  { const a = avance(2 * R + 0.5) + 0.25; const cx = a + R; p.push(`M${cx - R} ${Y0 - 0} V${Y1 + 17}`, circ(cx, CY, R)); }
  // a
  { const a = avance(2 * R); const cx = a + R; p.push(circ(cx, CY, R), `M${cx + R} ${Y0} V${Y1 + 3.5}`); }
  // c
  { const a = avance(2 * R - 3); const cx = a + R; p.push(arco(cx, CY, R, 42, 318)); }
  // e
  { const a = avance(2 * R); const cx = a + R; p.push(`M${cx - R + 0.5} ${CY} H${cx + R}`, arco(cx, CY, R, 0, 318, true)); }
  // .
  const punto = avance(7, 8.5) + 3.5;
  // m
  { const a = avance(40) + 0; const w = 20; p.push(`M${a} ${Y1 + 3.5} V${Y0}`, `M${a} ${CY - 1} A${w / 2} ${w / 2} 0 0 1 ${a + w} ${CY - 1} V${Y1 + 3.5}`, `M${a + w} ${CY - 1} A${w / 2} ${w / 2} 0 0 1 ${a + 2 * w} ${CY - 1} V${Y1 + 3.5}`); }
  // e
  { const a = avance(2 * R); const cx = a + R; p.push(`M${cx - R + 0.5} ${CY} H${cx + R}`, arco(cx, CY, R, 0, 318, true)); }
  // d
  { const a = avance(2 * R, 0); const cx = a + R; p.push(circ(cx, CY, R), `M${cx + R} ${4} V${Y1 + 3.5}`); }
  return { d: p.join(' '), ancho: x, punto };
}
function circ(cx, cy, r) { return `M${cx - r} ${cy} A${r} ${r} 0 1 1 ${cx + r} ${cy} A${r} ${r} 0 1 1 ${cx - r} ${cy}`; }
/** arco desde el ángulo a0 hasta a1 (grados, 0 = derecha, sentido antihorario visual = hacia arriba) */
function arco(cx, cy, r, a0, a1, desdeDerecha = false) {
  const pt = (a) => [+(cx + r * Math.cos((-a * Math.PI) / 180)).toFixed(2), +(cy + r * Math.sin((-a * Math.PI) / 180)).toFixed(2)];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
  const grande = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M${x0} ${y0} A${r} ${r} 0 ${grande} 0 ${x1} ${y1}`;
}

function logotipo({ tinta, id }) {
  const L = letras();
  return { svg: `<g fill="none" stroke="${tinta}" stroke-width="${T}" stroke-linecap="round" stroke-linejoin="round"><path d="${L.d}"/></g><circle cx="${L.punto}" cy="${Y1 + 0.5}" r="5.4" fill="${C.mint}"/>`, ancho: L.ancho };
}

function horizontal({ tinta, fondo, nombre }) {
  const lg = logotipo({ tinta, id: 'lg' });
  const esc = 1.62, sep = 26;
  const ancho = Math.ceil(104 + sep + lg.ancho * 0.9 + 6);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} 104" width="${ancho * 2}" height="208" role="img" aria-label="space.med">
<title>space.med</title>${defsSimbolo('sm')}${fondo ? `<rect width="100%" height="100%" fill="${fondo}"/>` : ''}
<g transform="translate(0 0) scale(${esc})">${simbolo({ id: 'sm' })}</g>
<g transform="translate(${104 + sep - 4} 14) scale(.9)">${lg.svg}</g>
</svg>`;
  fs.writeFileSync(path.join(DIR, nombre), svg);
}

fs.writeFileSync(path.join(DIR, 'space-med-simbolo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" role="img" aria-label="space.med"><title>space.med</title>${defsSimbolo('sm')}${simbolo({ id: 'sm' })}</svg>`);
fs.writeFileSync(path.join(DIR, 'space-med-simbolo-linea.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256"><title>space.med</title>${defsSimbolo('sm')}${simbolo({ id: 'sm', fondo: false, linea: C.tinta })}</svg>`);
horizontal({ tinta: C.blanco, nombre: 'space-med-logo.svg' });
horizontal({ tinta: C.tinta, nombre: 'space-med-logo-claro.svg' });
{ const lg = logotipo({ tinta: C.blanco }); fs.writeFileSync(path.join(DIR, 'space-med-logotipo.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 ${Math.ceil(lg.ancho) + 8} 78" width="${(Math.ceil(lg.ancho) + 8) * 2}" height="156"><title>space.med</title>${lg.svg}</svg>`); }
{ const lg = logotipo({ tinta: C.tinta }); fs.writeFileSync(path.join(DIR, 'space-med-logotipo-claro.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 ${Math.ceil(lg.ancho) + 8} 78" width="${(Math.ceil(lg.ancho) + 8) * 2}" height="156"><title>space.med</title>${lg.svg}</svg>`); }
// icono de app (maskable: el símbolo dentro de la zona segura del 80 %)
fs.writeFileSync(path.join(DIR, 'icono-app.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512">${defsSimbolo('sm')}<rect width="64" height="64" fill="${C.noche}"/><g transform="translate(6.4 6.4) scale(.8)">${simbolo({ id: 'sm' })}</g></svg>`);

console.log('marca generada en', DIR, '· ancho del logotipo', letras().ancho.toFixed(1));
