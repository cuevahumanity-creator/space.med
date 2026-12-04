// space.med · iconos de los agentes del laboratorio (trazos de 24 × 24, estilo línea). Sirven para canvas (Path2D) y para SVG.
export const ICONOS = {
  ona: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',                                   // exploradora: mapa
  bru: 'M3 11l9-8 9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6',                                         // arquitecto: casa
  vera: 'M3 3v18h18 M7 15l4-4 3 3 6-7 M16 7h4v4',                                                // financiera: gráfica
  telm: 'M12 2.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 15.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z M8 22h8',     // auditor: sello
  lia: 'M12 2l8 3.5V12c0 5-3.4 8.8-8 10-4.6-1.2-8-5-8-10V5.5z M8.5 12l2.5 2.5 4.5-5',            // cumplimiento: escudo
  pau: 'M3 10v4h4l7 5V5l-7 5z M17.5 9a4 4 0 0 1 0 6 M20 6.5a8 8 0 0 1 0 11',                     // marketing: megáfono
  neura: 'M4 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M4 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M16 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M10 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M10 20a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M8 7h2.2 M8 16.5l2.3 2.2 M13.6 5.4l3 5 M13.6 18.6l3-5 M8 7.6l2.4 10.8',
  roc: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5 M3 17l9 5 9-5',                                         // especialista CUEVA: capas
  nil: 'M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1', // procesos: engranaje
  mar: 'M3 17l6-6 4 4 8-8 M15 7h6v6 M3 21h18',                                                   // mercado: tendencia
  nora: 'M3 20h18 M5 16l4-5 4 3 6-8 M15 6h4v4',                                             // observatorio del Notariado: tendencia
  gil: 'M10 3a7 7 0 1 0 0.01 0z M20.5 20.5l-5.2-5.2 M10 6.5v4.5 M10 13.6v.4',                    // auditor crítico: lupa con alerta
  consejo: 'M3 21h18 M5 21V10 M9.5 21V10 M14.5 21V10 M19 21V10 M2 10l10-6 10 6z',                 // consejo: columnas
  externo: 'M10 13.5a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 10.5a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7' // agente externo (MCP)
};
export const icono = (id) => ICONOS[id] || (String(id).startsWith('ext-') ? ICONOS.externo : ICONOS.consejo);
const cache = new Map();
/** dibuja el icono de un agente en un canvas, centrado en (x, y), de lado `lado` píxeles */
export function dibujarIcono(g, id, x, y, lado, color = '#fff', grosor = 2) {
  const d = icono(id); let p = cache.get(d); if (!p) { p = new Path2D(d); cache.set(d, p); }
  g.save(); g.translate(x - lado / 2, y - lado / 2); g.scale(lado / 24, lado / 24);
  g.strokeStyle = color; g.lineWidth = grosor; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); g.restore();
}
/** el mismo icono como SVG en línea */
export const svgIcono = (id, lado = 22, color = 'currentColor') => `<svg viewBox="0 0 24 24" width="${lado}" height="${lado}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icono(id)}"/></svg>`;
