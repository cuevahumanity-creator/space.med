// space.med · app · gráficos SVG propios (sin dependencias) e iconos que faltan en /space.med/plataforma-en-linea/comun/sm.js.
import { crudo, esc, eur, eurK, num } from '/space.med/plataforma-en-linea/comun/sm.js';

const IC = {
  mercado: 'M3 3v18h18M7 14l3-3 3 2 5-6M18 7h-3M18 7v3',
  hucha: 'M19 11a7 6 0 1 1-13.6-2L4 6l3.2.6A8 8 0 0 1 12 5c4 0 7 2.7 7 6zM16 10h.01M2 13h2M9 17v3M15 17v3',
  cohete: 'M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.1 2.1 0 0 0-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22 22 0 0 1-4 2zM9 12H4s.5-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.5 4-2c1.1-1.6 0-5 0-5',
  estrella: 'm12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z',
  campana: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  cuenta: 'M2 7h20v12H2zM2 11h20M6 15h4',
  rendimiento: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  analitica: 'M21.2 15.9A10 10 0 1 1 8 2.8M22 12A10 10 0 0 0 12 2v10z',
  feed: 'M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16M5 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  robot: 'M12 8V4H8M4 8h16v12H4zM2 14h2M20 14h2M9 13v2M15 13v2',
  contrato: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4',
  mas: 'M12 5v14M5 12h14', menos: 'M5 12h14', flechas: 'M7 4v16M3 8l4-4 4 4M17 20V4M21 16l-4 4-4-4',
  retirar: 'M12 19V5M5 12l7 7 7-7', anadir: 'M12 5v14M19 12l-7-7-7 7', invertir: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  usuarios: 'M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6',
  menu: 'M3 6h18M3 12h18M3 18h18', filtro: 'M3 4h18l-7 8v7l-4 2v-9z', rayo: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z'
};
export const ico = (n, cls = '') => crudo(`<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n] || IC.mas}"/></svg>`);

const ID = () => 'g' + Math.random().toString(36).slice(2, 8);
const fechaCorta = (iso, larga) => new Date(iso).toLocaleDateString('es-ES', larga ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });

/** línea de valor con área y marcas de fecha. serie: [[iso, valor], …]. fmt: formateador del eje. */
export function lineaValor(serie, { w = 640, h = 200, fmt = eurK, color = 'var(--acc)', sube = null, eje = true, minCero = false } = {}) {
  if (!serie?.length) return crudo('<div class="vacio">Sin datos</div>');
  const vals = serie.map((p) => p[1]);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (minCero) min = Math.min(0, min);
  if (max - min < 1e-9) { max += Math.abs(max) * 0.02 || 1; min -= Math.abs(min) * 0.02 || 1; }
  const pad = (max - min) * 0.12; min -= minCero ? 0 : pad; max += pad;
  const L = 6, R = eje ? 58 : 6, T = 10, B = eje ? 22 : 6;
  const x = (i) => L + (i / Math.max(1, serie.length - 1)) * (w - L - R), y = (v) => T + (1 - (v - min) / (max - min)) * (h - T - B);
  const pts = serie.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`);
  const id = ID();
  const tono = sube === null ? color : sube ? 'var(--mint)' : 'var(--red)';
  const ticks = eje ? [0, 0.5, 1].map((f) => { const v = min + f * (max - min); return `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-dasharray="3 5"/><text x="${w - R + 6}" y="${y(v) + 3.5}" font-size="10.5" fill="var(--t3)">${esc(fmt(v))}</text>`; }).join('') : '';
  const larga = Date.parse(serie.at(-1)[0]) - Date.parse(serie[0][0]) > 300 * 864e5;
  const fechas = eje ? [0, Math.floor((serie.length - 1) / 2), serie.length - 1].map((i, k) => `<text x="${x(i)}" y="${h - 5}" text-anchor="${['start', 'middle', 'end'][k]}" font-size="10.5" fill="var(--t3)">${esc(fechaCorta(serie[i][0], larga))}</text>`).join('') : '';
  const datos = esc(JSON.stringify(serie.map((p) => [p[0], p[1]])));
  return crudo(`<svg class="graf-linea" viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="none" style="display:block;height:${h}px" data-serie="${datos}" data-l="${L}" data-r="${R}" data-w="${w}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tono}" stop-opacity=".32"/><stop offset="1" stop-color="${tono}" stop-opacity="0"/></linearGradient></defs>
    ${ticks}<path d="M${pts[0]} L${pts.join(' L')} L${x(serie.length - 1)},${h - B} L${x(0)},${h - B} Z" fill="url(#${id})"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="${tono}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${x(serie.length - 1)}" cy="${y(vals.at(-1))}" r="4" fill="${tono}"/>${fechas}
    <line class="cursor" x1="0" x2="0" y1="${T}" y2="${h - B}" stroke="var(--t3)" stroke-dasharray="2 3" visibility="hidden"/></svg>`);
}
/** muestra el valor bajo el puntero (escritorio y táctil) */
export function enlazarCursor(raiz, salida, fmt = (v) => eur(v, 2)) {
  for (const svg of raiz.querySelectorAll('.graf-linea')) {
    const serie = JSON.parse(svg.dataset.serie || '[]'); if (!serie.length) continue;
    const mover = (ev) => {
      const r = svg.getBoundingClientRect(); const px = ((ev.touches?.[0]?.clientX ?? ev.clientX) - r.left) / r.width * +svg.dataset.w;
      const L = +svg.dataset.l, R = +svg.dataset.r, w = +svg.dataset.w;
      const i = Math.max(0, Math.min(serie.length - 1, Math.round(((px - L) / (w - L - R)) * (serie.length - 1))));
      const cx = L + (i / Math.max(1, serie.length - 1)) * (w - L - R);
      const c = svg.querySelector('.cursor'); c.setAttribute('x1', cx); c.setAttribute('x2', cx); c.setAttribute('visibility', 'visible');
      if (salida) salida.textContent = `${fmt(serie[i][1])} · ${new Date(serie[i][0]).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}`;
    };
    const salir = () => { svg.querySelector('.cursor').setAttribute('visibility', 'hidden'); if (salida) salida.textContent = ''; };
    svg.addEventListener('pointermove', mover); svg.addEventListener('pointerleave', salir); svg.addEventListener('touchmove', mover, { passive: true });
  }
}

/** mini línea (sparkline) para listas de mercado */
export function chispa(vals, { w = 84, h = 28 } = {}) {
  if (!vals?.length) return crudo('');
  if (vals.length === 1) vals = [vals[0], vals[0]];
  const min = Math.min(...vals), max = Math.max(...vals), d = max - min || 1;
  const pts = vals.map((v, i) => `${((i / (vals.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 2 - ((v - min) / d) * (h - 4)).toFixed(1)}`).join(' ');
  const c = vals.at(-1) >= vals[0] ? 'var(--mint)' : 'var(--red)';
  return crudo(`<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
}

/** gráfico de profundidad: compras (verde, a la izquierda) y ventas (rojo, a la derecha) acumuladas por precio */
export function profundidad({ compras = [], ventas = [] }, { w = 560, h = 170, ref = 100 } = {}) {
  if (!compras.length && !ventas.length) return crudo('<div class="vacio" style="padding:20px">Libro vacío: nadie compra ni vende ahora mismo.</div>');
  const precios = [...compras.map((n) => n.precioPct), ...ventas.map((n) => n.precioPct), ref];
  let pmin = Math.min(...precios) - 1, pmax = Math.max(...precios) + 1;
  const amax = Math.max(1, ...compras.map((n) => n.acumulado), ...ventas.map((n) => n.acumulado));
  const T = 10, B = 22, L = 6, R = 6;
  const x = (p) => L + ((p - pmin) / (pmax - pmin)) * (w - L - R), y = (a) => T + (1 - a / amax) * (h - T - B);
  const escalera = (niv, lado) => {
    if (!niv.length) return '';
    let d = `M${x(niv[0].precioPct)},${h - B}`;
    for (const n of niv) d += ` L${x(n.precioPct)},${y(n.acumulado - n.participaciones)} L${x(n.precioPct)},${y(n.acumulado)}`;
    const fin = lado === 'compra' ? pmin : pmax;
    d += ` L${x(fin)},${y(niv.at(-1).acumulado)} L${x(fin)},${h - B} Z`;
    return `<path d="${d}" fill="${lado === 'compra' ? 'rgba(0,216,164,.22)' : 'rgba(229,56,59,.2)'}" stroke="${lado === 'compra' ? 'var(--mint)' : 'var(--red)'}" stroke-width="1.5"/>`;
  };
  const marcas = [pmin + 1, ref, pmax - 1].map((p, k) => `<text x="${x(p)}" y="${h - 5}" text-anchor="${['start', 'middle', 'end'][k]}" font-size="10.5" fill="var(--t3)">${num(p, 1)} %</text>`).join('');
  return crudo(`<svg viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="none" style="display:block;height:${h}px" role="img" aria-label="Profundidad del libro de órdenes">
    <line x1="${x(ref)}" x2="${x(ref)}" y1="${T}" y2="${h - B}" stroke="var(--t3)" stroke-dasharray="3 4"/>${escalera(compras, 'compra')}${escalera(ventas, 'venta')}${marcas}
    <text x="${L + 2}" y="${T + 10}" font-size="10.5" fill="var(--mint)">compras</text><text x="${w - R - 2}" y="${T + 10}" text-anchor="end" font-size="10.5" fill="var(--red)">ventas</text></svg>`);
}

/** barras horizontales con porcentaje (analítica) */
export function barrasH(filas, { color = (i) => `var(--${['acc', 'mint', 'violet', 'amber', 'ion', 'orange'][i % 6]})`, fmt = eurK } = {}) {
  if (!filas?.length) return crudo('<div class="vacio">Sin datos</div>');
  return crudo(filas.map((f, i) => `<div class="barra-h"><div class="fila sep"><span>${esc(f.k)}</span><span class="num"><b>${esc(fmt(f.v))}</b> <span class="dim">${num((f.pct || 0) * 100, 0)} %</span></span></div><div class="barra fina"><i style="width:${Math.max(1.5, (f.pct || 0) * 100)}%;background:${color(i, f)}"></i></div></div>`).join(''));
}

/** semáforo de riesgo compacto 1–7 */
export const nivelRiesgo = (n) => (n <= 3 ? { t: 'Prudente', c: 'mint' } : n <= 5 ? { t: 'Equilibrado', c: 'amber' } : { t: 'Dinámico', c: 'red' });
