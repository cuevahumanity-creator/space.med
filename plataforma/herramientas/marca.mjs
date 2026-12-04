// Marca space.med · v2 (la v1 queda en public/marca/v1 y herramientas/v1/marca-v1.mjs).
//   node herramientas/marca.mjs
// Evolución del símbolo:
//  · el ARCO ya no es un trazo: son CINCO DOVELAS separadas, piezas prefabricadas que juntas forman la bóveda. Es la idea de
//    space.med (capital convertido en piezas con identidad) y sigue siendo la boca de la CUEVA y el sol sobre el Mediterráneo;
//  · una ÓRBITA fina rodea la bóveda y el PUNTO menta viaja por ella: el «.» de space.med, el satélite, el activo que se ve desde arriba;
//  · las dos líneas siguen siendo el horizonte y la trama de 0,75 m.
// El logotipo sigue siendo monolínea dibujado (sin fuentes), algo más fino y con más aire. Se añaden: logo animado (las dovelas se
// colocan una a una y el punto entra en órbita), imagen generativa «Órbitas sobre la trama» y la imagen para compartir (OG).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'marca');
fs.mkdirSync(DIR, { recursive: true });
const C = { ion: '#0068FF', cyan: '#00AEEA', mint: '#00D8A4', navy: '#071628', noche: '#040D18', blanco: '#E8F1FB', tinta: '#0B1B2E' };
const f2 = (n) => +n.toFixed(2);
const grad = (id, x1 = 0, y1 = 1, x2 = 1, y2 = 0) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${C.ion}"/><stop offset=".55" stop-color="${C.cyan}"/><stop offset="1" stop-color="${C.mint}"/></linearGradient>`;
const defs = (id) => `<defs>${grad(id)}<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0C2647"/><stop offset="1" stop-color="${C.noche}"/></linearGradient><radialGradient id="${id}g" cx=".72" cy=".28" r=".5"><stop offset="0" stop-color="${C.mint}" stop-opacity=".28"/><stop offset="1" stop-color="${C.mint}" stop-opacity="0"/></radialGradient></defs>`;

// —— geometría del símbolo (64 × 64) ——
const CX = 32, CY = 39, RI = 12.6, RE = 19.4, HUECO = 3.2, ORB = 24.5, ANG_PUNTO = -47;
function dovela(a0, a1) {
  const p = (r, a) => [f2(CX + r * Math.cos((a * Math.PI) / 180)), f2(CY - r * Math.sin((a * Math.PI) / 180))];
  const [x0, y0] = p(RE, a0), [x1, y1] = p(RE, a1), [x2, y2] = p(RI, a1), [x3, y3] = p(RI, a0);
  return `M${x0} ${y0} A${RE} ${RE} 0 0 0 ${x1} ${y1} L${x2} ${y2} A${RI} ${RI} 0 0 1 ${x3} ${y3} Z`;
}
const DOVELAS = Array.from({ length: 5 }, (_, i) => { const paso = 180 / 5; return dovela(i * paso + (i ? HUECO / 2 : 0), (i + 1) * paso - (i < 4 ? HUECO / 2 : 0)); });
const PUNTO = [f2(CX + ORB * Math.cos((ANG_PUNTO * Math.PI) / 180)), f2(CY - 2 + ORB * Math.sin((ANG_PUNTO * Math.PI) / 180))];

function simbolo({ id = 'sm', fondo = true, linea = C.blanco, animado = false } = {}) {
  const anim = animado ? ' class="dv"' : '';
  return `${fondo ? `<rect x="1" y="1" width="62" height="62" rx="18" fill="url(#${id}f)"/><rect x="1" y="1" width="62" height="62" rx="18" fill="url(#${id}g)"/><rect x="1.5" y="1.5" width="61" height="61" rx="17.5" fill="none" stroke="url(#${id})" stroke-opacity=".5"/>` : ''}
  <circle cx="${CX}" cy="${CY - 2}" r="${ORB}" fill="none" stroke="${linea}" stroke-opacity="${fondo ? 0.13 : 0.25}" stroke-width=".9"${animado ? ' class="orb"' : ''}/>
  <g fill="url(#${id})">${DOVELAS.map((d, i) => `<path d="${d}"${anim} style="${animado ? `animation-delay:${0.15 + i * 0.12}s` : ''}"/>`).join('')}</g>
  <path d="M10.5 ${CY + 6.2} H53.5" stroke="${linea}" stroke-width="3.4" stroke-linecap="round"${animado ? ' class="ln"' : ''}/>
  <path d="M19.5 ${CY + 12.6} H44.5" stroke="${linea}" stroke-opacity=".45" stroke-width="3.4" stroke-linecap="round"${animado ? ' class="ln l2"' : ''}/>
  <g${animado ? ' class="sat"' : ''}><circle cx="${PUNTO[0]}" cy="${PUNTO[1]}" r="6.2" fill="${fondo ? C.navy : 'none'}"/><circle cx="${PUNTO[0]}" cy="${PUNTO[1]}" r="4.1" fill="${C.mint}"/><circle cx="${PUNTO[0]}" cy="${PUNTO[1]}" r="4.1" fill="none" stroke="${C.mint}" stroke-opacity=".35" stroke-width="3"/></g>`;
}

// —— logotipo monolínea v2: x-height 34, trazo 6,4 ——
const T = 6.4, Y0 = 28, Y1 = 56, CYL = 42, R = 14;
const circ = (cx, cy, r) => `M${cx - r} ${cy} A${r} ${r} 0 1 1 ${cx + r} ${cy} A${r} ${r} 0 1 1 ${cx - r} ${cy}`;
function arco(cx, cy, r, a0, a1) {
  const pt = (a) => [f2(cx + r * Math.cos((-a * Math.PI) / 180)), f2(cy + r * Math.sin((-a * Math.PI) / 180))];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
  return `M${x0} ${y0} A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 0 ${x1} ${y1}`;
}
function letras() {
  let x = 0; const p = []; const av = (w, g = 9) => { const a = x; x += w + g; return a; };
  { const a = av(23.5); p.push(`M${a + 22} ${Y0 + 4} C${a + 18.5} ${Y0 - 1.2} ${a + 2.4} ${Y0 - 1.6} ${a + 2.4} ${Y0 + 6.8} C${a + 2.4} ${CYL - 1.2} ${a + 21.6} ${CYL - 0.6} ${a + 21.6} ${CYL + 6.8} C${a + 21.6} ${Y1 + 1.1} ${a + 3.6} ${Y1 + 1.7} ${a + 0.9} ${Y1 - 3.8}`); }
  { const a = av(2 * R); const cx = a + R; p.push(`M${cx - R} ${Y0} V${Y1 + 15}`, circ(cx, CYL, R)); }
  { const a = av(2 * R); const cx = a + R; p.push(circ(cx, CYL, R), `M${cx + R} ${Y0} V${Y1 + 3.2}`); }
  { const a = av(2 * R - 3); const cx = a + R; p.push(arco(cx, CYL, R, 42, 318)); }
  { const a = av(2 * R); const cx = a + R; p.push(`M${cx - R + 0.5} ${CYL} H${cx + R}`, arco(cx, CYL, R, 0, 318)); }
  const punto = av(6, 9) + 3;
  { const a = av(38); const w = 19; p.push(`M${a} ${Y1 + 3.2} V${Y0}`, `M${a} ${CYL - 1} A${w / 2} ${w / 2} 0 0 1 ${a + w} ${CYL - 1} V${Y1 + 3.2}`, `M${a + w} ${CYL - 1} A${w / 2} ${w / 2} 0 0 1 ${a + 2 * w} ${CYL - 1} V${Y1 + 3.2}`); }
  { const a = av(2 * R); const cx = a + R; p.push(`M${cx - R + 0.5} ${CYL} H${cx + R}`, arco(cx, CYL, R, 0, 318)); }
  { const a = av(2 * R, 0); const cx = a + R; p.push(circ(cx, CYL, R), `M${cx + R} 6 V${Y1 + 3.2}`); }
  return { d: p.join(' '), ancho: x, punto };
}
const L = letras();
const logotipo = (tinta) => `<g fill="none" stroke="${tinta}" stroke-width="${T}" stroke-linecap="round" stroke-linejoin="round"><path d="${L.d}"/></g><circle cx="${L.punto}" cy="${Y1 + 0.3}" r="5" fill="${C.mint}"/>`;

function horizontal({ tinta, fondo, nombre, lema = false }) {
  const esc = 1.62, sep = 24, ancho = Math.ceil(104 + sep + L.ancho * 0.9 + 6), alto = lema ? 128 : 104;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho * 2}" height="${alto * 2}" role="img" aria-label="space.med">
<title>space.med</title>${defs('sm')}${fondo ? `<rect width="100%" height="100%" fill="${fondo}"/>` : ''}
<g transform="scale(${esc})">${simbolo({ id: 'sm' })}</g>
<g transform="translate(${104 + sep - 4} 13) scale(.9)">${logotipo(tinta)}</g>
${lema ? `<text x="${104 + sep}" y="${alto - 8}" font-family="Segoe UI Variable Text, Segoe UI, Inter, system-ui, sans-serif" font-size="13.5" font-weight="700" letter-spacing="3.4" fill="${tinta}" fill-opacity=".62">CAPITAL QUE SE LIBERA CON EVIDENCIA</text>` : ''}
</svg>`;
  fs.writeFileSync(path.join(DIR, nombre), svg);
}

const escribe = (n, s) => fs.writeFileSync(path.join(DIR, n), s);
escribe('space-med-simbolo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" role="img" aria-label="space.med"><title>space.med</title>${defs('sm')}${simbolo()}</svg>`);
escribe('space-med-simbolo-linea.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256"><title>space.med</title>${defs('sm')}${simbolo({ fondo: false, linea: C.tinta })}</svg>`);
horizontal({ tinta: C.blanco, nombre: 'space-med-logo.svg' });
horizontal({ tinta: C.tinta, nombre: 'space-med-logo-claro.svg' });
horizontal({ tinta: C.blanco, nombre: 'space-med-logo-lema.svg', lema: true });
horizontal({ tinta: C.tinta, nombre: 'space-med-logo-lema-claro.svg', lema: true });
for (const [n, t] of [['space-med-logotipo.svg', C.blanco], ['space-med-logotipo-claro.svg', C.tinta]]) escribe(n, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 0 ${Math.ceil(L.ancho) + 8} 76" width="${(Math.ceil(L.ancho) + 8) * 2}" height="152"><title>space.med</title>${logotipo(t)}</svg>`);
escribe('icono-app.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512">${defs('sm')}<rect width="64" height="64" fill="${C.noche}"/><rect width="64" height="64" fill="url(#smg)"/><g transform="translate(6.4 6.4) scale(.8)">${simbolo()}</g></svg>`);
fs.copyFileSync(path.join(DIR, 'space-med-simbolo.svg'), path.join(DIR, '..', 'favicon.svg'));

// —— logo animado: las dovelas se colocan una a una, se trazan el horizonte y la trama y el punto entra en órbita ——
escribe('space-med-simbolo-animado.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="256" height="256" role="img" aria-label="space.med"><title>space.med</title>${defs('sm')}
<style>
.dv{opacity:0;transform-box:fill-box;transform-origin:50% 100%;animation:dv .55s cubic-bezier(.2,1.4,.4,1) forwards}
@keyframes dv{from{opacity:0;transform:translateY(-7px) scale(.7)}to{opacity:1;transform:none}}
.ln{stroke-dasharray:44;stroke-dashoffset:44;animation:ln .7s .9s ease-out forwards}.l2{animation-delay:1.05s}
@keyframes ln{to{stroke-dashoffset:0}}
.orb{stroke-dasharray:154;stroke-dashoffset:154;animation:ln 1.1s .5s ease-in-out forwards}
.sat{transform-origin:${CX}px ${CY - 2}px;animation:sat 1.3s 1.1s cubic-bezier(.3,.9,.3,1) both}
@keyframes sat{from{transform:rotate(-210deg);opacity:0}30%{opacity:1}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.dv,.ln,.orb,.sat{animation:none;opacity:1;stroke-dashoffset:0}}
</style>${simbolo({ animado: true })}</svg>`);

// —— imagen generativa «Órbitas sobre la trama» (determinista) ——
function prng(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function orbitas(W, H, semilla, { conLogo = false } = {}) {
  const r = prng(semilla), cx = W * 0.72, cy = H * 1.02;
  let g = '';
  const paso = 24; // la trama (0,75 m a escala)
  for (let x = 0; x <= W; x += paso) g += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke-opacity="${x % (paso * 4) ? 0.035 : 0.07}"/>`;
  for (let y = 0; y <= H; y += paso) g += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke-opacity="${y % (paso * 4) ? 0.035 : 0.07}"/>`;
  let arcos = '', puntos = '';
  for (let i = 0; i < 9; i++) {
    const rad = 170 + i * 92 + r() * 30, a0 = 182 + r() * 20, a1 = 300 + r() * 55;
    const p = (a) => [f2(cx + rad * Math.cos((a * Math.PI) / 180)), f2(cy + rad * Math.sin((a * Math.PI) / 180))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    arcos += `<path d="M${x0} ${y0} A${rad} ${rad} 0 0 1 ${x1} ${y1}" fill="none" stroke="url(#oG)" stroke-width="${i % 3 === 0 ? 2.4 : 1.1}" stroke-opacity="${0.25 + (i % 3 === 0 ? 0.5 : 0.15)}" stroke-dasharray="${i % 2 ? '2 7' : 'none'}"/>`;
    if (i % 2 === 0) { const a = a0 + (a1 - a0) * (0.35 + r() * 0.5); const [px, py] = p(a); puntos += `<circle cx="${px}" cy="${py}" r="${3 + r() * 4}" fill="${r() < 0.6 ? C.mint : C.cyan}"/><circle cx="${px}" cy="${py}" r="14" fill="${C.mint}" fill-opacity=".08"/>`; }
  }
  // la gran bóveda de dovelas al fondo
  const big = Array.from({ length: 5 }, (_, i) => { const R0 = 150, R1 = 232, a0 = i * 36 + (i ? 1.6 : 0), a1 = (i + 1) * 36 - (i < 4 ? 1.6 : 0); const q = (rr, a) => [f2(cx + rr * Math.cos((-a * Math.PI) / 180)), f2(cy - 40 + rr * Math.sin((-a * Math.PI) / 180))]; const [x0, y0] = q(R1, a0), [x1, y1] = q(R1, a1), [x2, y2] = q(R0, a1), [x3, y3] = q(R0, a0); return `<path d="M${x0} ${y0} A${R1} ${R1} 0 0 0 ${x1} ${y1} L${x2} ${y2} A${R0} ${R0} 0 0 1 ${x3} ${y3} Z" fill="url(#oG)" fill-opacity=".16" stroke="url(#oG)" stroke-opacity=".35"/>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>${grad('oG', 0, 1, 1, 0)}<radialGradient id="oR" cx=".72" cy=".9" r=".75"><stop offset="0" stop-color="#0B3D8C" stop-opacity=".75"/><stop offset=".55" stop-color="#062046" stop-opacity=".4"/><stop offset="1" stop-color="${C.noche}" stop-opacity="0"/></radialGradient>${defs('sm').replace(/^<defs>|<\/defs>$/g, '')}</defs>
<rect width="${W}" height="${H}" fill="${C.noche}"/><rect width="${W}" height="${H}" fill="url(#oR)"/>
<g stroke="${C.cyan}">${g}</g>${big}${arcos}${puntos}
<line x1="0" y1="${H - 120}" x2="${W}" y2="${H - 120}" stroke="${C.blanco}" stroke-opacity=".18"/>
${conLogo ? `<g transform="translate(80 ${H / 2 - 120}) scale(2.2)">${simbolo({ id: 'sm' })}</g><g transform="translate(252 ${H / 2 - 104}) scale(1.62)">${logotipo(C.blanco)}</g>
<text x="84" y="${H / 2 + 82}" font-family="Segoe UI Variable Display, Segoe UI, Inter, system-ui, sans-serif" font-size="46" font-weight="750" fill="${C.blanco}" letter-spacing="-1">Capital que se libera con evidencia.</text>
<text x="86" y="${H / 2 + 128}" font-family="Segoe UI Variable Text, Segoe UI, Inter, system-ui, sans-serif" font-size="21" font-weight="600" fill="${C.blanco}" fill-opacity=".6" letter-spacing="4">SOCIEDAD DE INVERSIÓN · MODELO CUEVA</text>` : ''}
</svg>`;
}
escribe('imagen-orbitas.svg', orbitas(1600, 900, 2026));
escribe('og-space-med.svg', orbitas(1200, 630, 7, { conLogo: true }));
console.log('marca v2 generada en', DIR, '· ancho del logotipo', L.ancho.toFixed(1));
