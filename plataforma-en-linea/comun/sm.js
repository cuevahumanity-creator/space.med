// space.med · utilidades comunes de la consola y la app (módulo ES, sin dependencias).
export const CANAL = globalThis.document?.querySelector('meta[name="sm-canal"]')?.content || 'app';

// —— API ——
export async function api(ruta, { metodo = 'GET', cuerpo } = {}) {
  const r = await fetch(ruta, { method: metodo, headers: { 'X-SM-Canal': CANAL, ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined, credentials: 'same-origin' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || `Error ${r.status}`); e.estado = r.status; e.datos = j; throw e; }
  return j;
}

// —— plantillas seguras ——
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
class Crudo { constructor(s) { this.s = s; } toString() { return this.s; } }
export const crudo = (s) => new Crudo(s);
export function h(partes, ...vals) {
  let o = '';
  partes.forEach((p, i) => { o += p; if (i < vals.length) o += valor(vals[i]); });
  return new Crudo(o);
}
function valor(v) { if (v == null || v === false) return ''; if (v instanceof Crudo) return v.s; if (Array.isArray(v)) return v.map(valor).join(''); return esc(v); }
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// —— formatos ——
const nf = (d) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
export const eur = (c, d = 0) => nf(d).format((c || 0) / 100) + ' €';
export function eurK(c) {
  const v = (c || 0) / 100;
  if (Math.abs(v) >= 1e6) return nf(v >= 1e7 ? 1 : 2).format(v / 1e6) + ' M€';
  if (Math.abs(v) >= 1e4) return nf(0).format(v / 1e3) + ' k€';
  return nf(0).format(v) + ' €';
}
export const pct = (x, d = 0) => nf(d).format((x || 0) * 100) + ' %';
export const num = (x, d = 0) => nf(d).format(x || 0);
export const fecha = (iso) => iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const fechaHora = (iso) => iso ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
export const hora = (iso) => iso ? new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
export function rel(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000, f = s < 0, a = Math.abs(s);
  const t = a < 45 ? 'unos segundos' : a < 3600 ? `${Math.round(a / 60)} min` : a < 86400 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 86400)} días`;
  return f ? `en ${t}` : `hace ${t}`;
}
export const corto = (hx, n = 10) => hx ? (hx.startsWith('0x') ? hx.slice(0, n + 2) + '…' + hx.slice(-4) : hx.slice(0, n) + '…') : '—';
export const iniciales = (n) => String(n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

// —— iconos (trazos propios, 24 × 24) ——
const IC = {
  panel: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 9h8V3h-8z',
  casa: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  capas: 'm12 3 9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  personas: 'M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 20v-1.5a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  billetera: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16.5 14.5h.01',
  escudo: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3zM9 12l2 2 4-4',
  libro: 'M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5v-17zM4 21.5A2.5 2.5 0 0 1 6.5 19H20M8 7h8M8 11h6',
  rayo: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
  grafica: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  ok: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12', alerta: 'M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  fabrica: 'M2 20V9l6 4V9l6 4V5h4l1 4h3v11H2zM6 17h2M11 17h2M16 17h2',
  camion: 'M1 4h13v11H1zM14 8h4l4 4v3h-8zM5.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  grua: 'M5 21V4M5 4h15M5 4l4 4M14 4v6M12 10h4v3h-4zM3 21h6M9 4 5 8',
  llave: 'M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM12 11v10M12 17h3M12 14h2',
  enlace: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  cubo: 'm21 8-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8',
  sol: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  luna: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  buscar: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  flecha: 'M5 12h14M13 6l6 6-6 6', atras: 'M19 12H5M11 18l-6-6 6-6', arriba: 'm18 15-6-6-6 6', abajo: 'm6 9 6 6 6-6',
  ojo: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  descargar: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  play: 'M6 4l14 8-14 8z', pausa: 'M7 4h4v16H7zM14 4h4v16h-4z', paso: 'M5 4l10 8-10 8zM19 5v14',
  sello: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.2 13.9 7 22l5-3 5 3-1.2-8.1',
  doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6',
  mapa: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4zM8 2v16M16 6v16',
  salir: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  mas: 'M12 5v14M5 12h14', der: 'm9 18 6-6-6-6', izq: 'm15 18-6-6 6-6',
  euro: 'M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h9',
  candado: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  huella: 'M12 11v3a8 8 0 0 1-1.5 4.7M8 11a4 4 0 0 1 8 0v1.5M4.5 9a8 8 0 0 1 15 2v2.5M16 15.5a12 12 0 0 1-1 4.5M8 14.5a9 9 0 0 1-2.5 5',
  reloj: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  orbita: 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM4.9 19.1C1.5 15.7 3.4 8.3 9.1 4.6M19.1 4.9c3.4 3.4 1.5 10.8-4.2 14.5M2 12h1M21 12h1',
  chispa: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  ajustes: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  copiar: 'M9 9h12v12H9zM5 15H3V3h12v2'
};
export const icon = (n, cls = '') => crudo(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n] || IC.cubo}"/></svg>`);

// —— fases y estados CUEVA ——
export const FASE_VAR = { C01: '--f1', C02: '--f2', C03: '--f3', C04: '--f4', C05: '--f5', C06: '--f6', C07: '--f7', C08: '--f8', C09: '--f9' };
export const faseColor = (f) => `var(${FASE_VAR[f] || '--f1'})`;
export const FASE_NOMBRE = { C01: 'Definir', C02: 'Fabricar', C03: 'Verificar', C04: 'Almacenar', C05: 'Expedir', C06: 'Recibir obra', C07: 'Instalar · POI', C08: 'Entregar · DPP', C09: 'Operar · circular' };
const ORDEN = { NO_ASIGNADA: 0, ASIGNADA: 1, EN_FABRICACION: 2, FABRICADA: 3, EN_TRAZABILIDAD: 4, PLAZA_ASIGNADA: 5, EN_ALMACEN_FABRICA: 6, PLANIFICADA: 7, POR_CARGAR: 8, EN_CARGA: 9, CARGADA: 10, EN_TRANSPORTE: 11, EN_OBRA: 12, RECEPCION_CONFIRMADA_POR_OPERARIO: 13, POR_DESCARGAR: 14, EN_MONTAJE: 15, EN_INSTALACION: 15, MONTADA: 16, INSTALADA: 16, CERTIFICADA: 17 };
export const ordenDe = (e) => ORDEN[e] ?? 0;
export function faseDeEstado(e) { const o = ordenDe(e); if (o <= 1) return 'C01'; if (o <= 3) return 'C02'; if (o === 4) return 'C03'; if (o <= 6) return 'C04'; if (o <= 11) return 'C05'; if (o <= 14) return 'C06'; if (o <= 16) return 'C07'; return 'C08'; }
export const nombreEstado = (e) => String(e || '').toLowerCase().replace(/_/g, ' ').replace('recepcion confirmada por operario', 'recepción confirmada').replace('fabricacion', 'fabricación').replace('almacen', 'almacén').replace('instalacion', 'instalación');
export const TRAMO_COLOR = { violet: '--violet', ion: '--ion', acc: '--acc', amber: '--amber', mint: '--mint', orange: '--orange' };
export const tramoColor = (c) => `var(${TRAMO_COLOR[c] || '--acc'})`;

export function ev(evidencia, fuente = '') { return h`<span class="ev ${evidencia}" title="${(fuente ? fuente + ' · ' : '') + 'evidencia: ' + evidencia}">${{ documentado: 'doc', validar: 'validar', simulado: 'sim', concepto: 'concepto' }[evidencia] || evidencia}</span>`; }
export function riesgo(n) { return h`<span class="riesgo" title="Indicador de riesgo ${n} de 7 (concepto, escala tipo PRIIPs)">${Array.from({ length: 7 }, (_, i) => h`<i class="${i < n ? 'on' : ''}" style="${i < n ? `background:${['var(--mint)', 'var(--mint)', 'var(--acc)', 'var(--acc)', 'var(--amber)', 'var(--orange)', 'var(--red)'][n - 1]}` : ''}"></i>`)}</span>`; }

// —— avisos ——
export function toast(msg, tipo = '', ms = 4200) {
  let c = document.getElementById('toasts'); if (!c) { c = document.createElement('div'); c.id = 'toasts'; document.body.append(c); }
  const t = document.createElement('div'); t.className = 'toast ' + tipo;
  t.innerHTML = String(h`${icon(tipo === 'ok' ? 'ok' : tipo === 'bad' ? 'alerta' : 'chispa')}<div>${msg}</div>`);
  c.append(t); setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = 0; setTimeout(() => t.remove(), 320); }, ms);
}
export function modal(html, { ancho } = {}) {
  const v = document.createElement('div'); v.className = 'velo';
  v.innerHTML = `<div class="modal" role="dialog" aria-modal="true" ${ancho ? `style="width:min(${ancho}px,100%)"` : ''}>${html}</div>`;
  const cerrar = () => { v.remove(); document.removeEventListener('keydown', k); };
  const k = (e) => e.key === 'Escape' && cerrar();
  v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('[data-cerrar]')) cerrar(); });
  document.addEventListener('keydown', k);
  document.body.append(v);
  return { el: v.firstElementChild, cerrar };
}

// —— eventos en vivo ——
export function enVivo(fn, onEstado = () => {}) {
  let es, espera = 1000;
  const abrir = () => {
    es = new EventSource(`/space.med/plataforma-en-linea/api/eventos?canal=${CANAL}`);
    es.onopen = () => { espera = 1000; onEstado(true); };
    es.onmessage = (m) => { try { fn(JSON.parse(m.data)); } catch {} };
    es.onerror = () => { onEstado(false); es.close(); setTimeout(abrir, espera); espera = Math.min(espera * 2, 15000); };
  };
  abrir();
  return () => es?.close();
}

// —— tema ——
export function aplicarTema(t) { const v = t || (() => { try { return localStorage.getItem('sm-tema'); } catch { return null; } })() || 'noche'; document.documentElement.dataset.tema = v; try { localStorage.setItem('sm-tema', v); } catch {} return v; }

// —— gráficas SVG ——
export function area(serie, { w = 600, h = 180, pad = 4, eje = true } = {}) {
  if (!serie?.length) return crudo('');
  const vals = serie.map((p) => p[1]), max = Math.max(...vals, 1), min = 0;
  const x = (i) => pad + (i / Math.max(1, serie.length - 1)) * (w - 2 * pad), y = (v) => h - 22 - ((v - min) / (max - min)) * (h - 34);
  const pts = serie.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`);
  const id = 'a' + Math.random().toString(36).slice(2, 7);
  const ticks = eje ? [0, 0.5, 1].map((f) => { const v = min + f * (max - min); return `<line x1="${pad}" x2="${w - pad}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="${w - pad}" y="${y(v) - 4}" text-anchor="end" font-size="10" fill="var(--t3)">${eurK(v)}</text>`; }).join('') : '';
  const fechas = eje ? [0, Math.floor(serie.length / 2), serie.length - 1].map((i) => `<text x="${x(i)}" y="${h - 4}" text-anchor="${i === 0 ? 'start' : i === serie.length - 1 ? 'end' : 'middle'}" font-size="10" fill="var(--t3)">${new Date(serie[i][0]).toLocaleDateString('es-ES', { month: 'short', year: '2-digit' })}</text>`).join('') : '';
  return crudo(`<svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="none" style="display:block;height:${h}px"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acc)" stop-opacity=".38"/><stop offset="1" stop-color="var(--acc)" stop-opacity="0"/></linearGradient><linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#0068ff"/><stop offset=".55" stop-color="#00aeea"/><stop offset="1" stop-color="#00d8a4"/></linearGradient></defs>${ticks}<path d="M${pts[0]} L${pts.join(' L')} L${x(serie.length - 1)},${h - 22} L${x(0)},${h - 22} Z" fill="url(#${id})"/><polyline points="${pts.join(' ')}" fill="none" stroke="url(#${id}l)" stroke-width="2.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${x(serie.length - 1)}" cy="${y(vals.at(-1))}" r="4" fill="var(--mint)"/>${fechas}</svg>`);
}
export function donut(segs, { r = 54, grosor = 14, centro = '', sub = '' } = {}) {
  const tot = segs.reduce((a, s) => a + s.v, 0) || 1; let ac = 0; const c = 2 * Math.PI * r;
  const arcs = segs.filter((s) => s.v > 0).map((s) => { const l = (s.v / tot) * c; const o = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="${s.c}" stroke-width="${grosor}" stroke-dasharray="${Math.max(0, l - 2)} ${c}" stroke-dashoffset="${-ac}" transform="rotate(-90 70 70)"><title>${esc(s.n)}: ${esc(s.t ?? s.v)}</title></circle>`; ac += l; return o; }).join('');
  return crudo(`<svg viewBox="0 0 140 140" width="140" height="140"><circle r="${r}" cx="70" cy="70" fill="none" stroke="var(--s3)" stroke-width="${grosor}"/>${arcs}<text x="70" y="68" text-anchor="middle" font-size="17" font-weight="750" fill="var(--t)">${esc(centro)}</text><text x="70" y="86" text-anchor="middle" font-size="9.5" fill="var(--t3)" letter-spacing=".1em">${esc(sub)}</text></svg>`);
}
export function anillo(f, { tam = 46, grosor = 5, color = 'var(--acc)', texto } = {}) {
  const r = (tam - grosor) / 2, c = 2 * Math.PI * r;
  return crudo(`<svg width="${tam}" height="${tam}" viewBox="0 0 ${tam} ${tam}"><circle r="${r}" cx="${tam / 2}" cy="${tam / 2}" fill="none" stroke="var(--s3)" stroke-width="${grosor}"/><circle r="${r}" cx="${tam / 2}" cy="${tam / 2}" fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-dasharray="${(c * Math.min(1, f)).toFixed(1)} ${c}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-size="${tam * 0.24}" font-weight="750" fill="var(--t)">${esc(texto ?? Math.round(f * 100))}</text></svg>`);
}

/**
 * La casa EDRO en isométrico, panel a panel. Cada panel se pinta con la FASE de su pieza real (estado del Manager):
 * fantasma (plano) → fabricándose → en tránsito → instalada → certificada. Trama de 0,75 m en el suelo.
 * piezas: lista de {tipo, nivel, estado} de UNA casa (opcional). Sin piezas, usa `progreso` (0..1) para toda la casa.
 */
export function casaIso({ ancho = 7.5, fondo = 9, plantas = 2, piezas = null, progreso = 0, tam = 260, trama = true, brillo = true } = {}) {
  const H = plantas * 3, s = 12, c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  const P = (x, y, z) => [(x - y) * c30 * s, (x + y) * s30 * s - z * s];
  const poly = (pts) => pts.map((p) => P(...p).map((v) => v.toFixed(1)).join(',')).join(' ');
  const muros = piezas ? piezas.filter((p) => p.tipo === 'muro') : [];
  const cubierta = piezas ? piezas.filter((p) => p.tipo === 'cubierta') : [];
  const estadoProg = (f) => { const o = Math.round(f * 17); return Object.keys(ORDEN).find((k) => ORDEN[k] === o) || 'NO_ASIGNADA'; };
  const colorDe = (estado) => {
    const o = ordenDe(estado);
    if (o <= 1) return null;
    return faseColor(faseDeEstado(estado));
  };
  const panel = (pts, estado, opac, extra = '') => {
    const col = colorDe(estado);
    if (!col) return `<polygon points="${poly(pts)}" fill="var(--s2)" fill-opacity=".35" stroke="var(--line2)" stroke-dasharray="3 3" stroke-width="1"${extra}/>`;
    const cert = ordenDe(estado) >= 17;
    return `<polygon points="${poly(pts)}" fill="${col}" fill-opacity="${(opac * (ordenDe(estado) >= 15 ? 1 : 0.55)).toFixed(2)}" stroke="${cert && brillo ? 'var(--t)' : col}" stroke-opacity="${cert ? 0.55 : 0.9}" stroke-width="${cert ? 1.1 : 1}"${extra}><title>${nombreEstado(estado)}</title></polygon>`;
  };
  const cortes = (L) => { const o = [0]; let a = 0; while (a + 3 <= L + 1e-9) { a += 3; o.push(a); } if (L - a >= 0.75) o.push(L); return o; };
  const cx = cortes(ancho), cy = cortes(fondo);
  let svg = '';
  // trama del suelo (0,75 m) un poco más allá de la huella
  if (trama) {
    const m = 3; let g = '';
    for (let x = -m; x <= ancho + m + 1e-9; x += 0.75) g += `<line x1="${P(x, -m, 0)[0]}" y1="${P(x, -m, 0)[1]}" x2="${P(x, fondo + m, 0)[0]}" y2="${P(x, fondo + m, 0)[1]}"/>`;
    for (let y = -m; y <= fondo + m + 1e-9; y += 0.75) g += `<line x1="${P(-m, y, 0)[0]}" y1="${P(-m, y, 0)[1]}" x2="${P(ancho + m, y, 0)[0]}" y2="${P(ancho + m, y, 0)[1]}"/>`;
    svg += `<g stroke="var(--acc)" stroke-opacity=".10" stroke-width=".6">${g}</g>`;
    svg += `<polygon points="${poly([[0, 0, 0], [ancho, 0, 0], [ancho, fondo, 0], [0, fondo, 0]])}" fill="var(--acc)" fill-opacity=".06"/>`;
  }
  let k = 0;
  const estadoMuro = (planta, i) => { if (!piezas) return estadoProg(Math.min(1, progreso * (1.08 - planta * 0.08))); const delPiso = muros.filter((m) => m.nivel === 'P' + planta); return delPiso[i % Math.max(1, delPiso.length)]?.estado || 'NO_ASIGNADA'; };
  for (let pl = 0; pl < plantas; pl++) {
    const z0 = pl * 3, z1 = z0 + 3;
    // cara frontal (y = fondo) a lo largo de x
    for (let i = 0; i < cx.length - 1; i++) svg += panel([[cx[i], fondo, z0], [cx[i + 1], fondo, z0], [cx[i + 1], fondo, z1], [cx[i], fondo, z1]], estadoMuro(pl, i), 0.78);
    // cara lateral (x = ancho) a lo largo de y
    for (let j = 0; j < cy.length - 1; j++) svg += panel([[ancho, cy[j], z0], [ancho, cy[j + 1], z0], [ancho, cy[j + 1], z1], [ancho, cy[j], z1]], estadoMuro(pl, cx.length - 1 + j), 0.55);
    k++;
  }
  // cubierta en bandas a lo largo de x
  for (let i = 0; i < cx.length - 1; i++) {
    const est = piezas ? (cubierta[i]?.estado || 'NO_ASIGNADA') : estadoProg(Math.max(0, progreso * 1.1 - 0.1));
    svg += panel([[cx[i], 0, H], [cx[i + 1], 0, H], [cx[i + 1], fondo, H], [cx[i], fondo, H]], est, 0.95);
  }
  // huecos (ventanas) sugeridos en la fachada frontal
  for (let pl = 0; pl < plantas; pl++) for (let i = 0; i < cx.length - 1; i++) {
    if ((cx[i + 1] - cx[i]) < 3) continue;
    const a = cx[i] + 0.9, b = cx[i + 1] - 0.9, z0 = pl * 3 + (pl === 0 && i === 0 ? 0.05 : 0.9), z1 = pl * 3 + 2.3;
    svg += `<polygon points="${poly([[a, fondo, z0], [b, fondo, z0], [b, fondo, z1], [a, fondo, z1]])}" fill="var(--bg)" fill-opacity=".55" stroke="var(--t)" stroke-opacity=".12"/>`;
  }
  const pts = [[0, 0, 0], [ancho, 0, 0], [ancho, fondo, 0], [0, fondo, 0], [0, 0, H], [ancho, 0, H], [ancho, fondo, H], [0, fondo, H]].map((p) => P(...p));
  const m = trama ? 3 : 0;
  const ext = [[-m, -m, 0], [ancho + m, -m, 0], [ancho + m, fondo + m, 0], [-m, fondo + m, 0]].map((p) => P(...p));
  const xs = [...pts, ...ext].map((p) => p[0]), ys = [...pts, ...ext].map((p) => p[1]);
  const vb = [Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) - Math.min(...xs) + 8, Math.max(...ys) - Math.min(...ys) + 8];
  return crudo(`<svg class="casa-iso" viewBox="${vb.map((v) => v.toFixed(1)).join(' ')}" width="${tam}" style="max-width:100%;height:auto;overflow:visible" role="img" aria-label="Casa EDRO en isométrico">${svg}</svg>`);
}

/** «hace X» que se actualiza solo */
export function relojes() { for (const e of $$('[data-rel]')) e.textContent = rel(e.dataset.rel); }
setInterval(relojes, 15000);
