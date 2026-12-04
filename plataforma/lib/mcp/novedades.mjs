// Novedades y lanzamientos con ACCESO ANTICIPADO para quien tiene un agente conectado, avisos del inversor (precio, hitos,
// novedades) y SOLICITUDES que deja un agente para que el inversor las confirme en la app.
// Lo publica la dirección (persona); cada novedad lleva fuente y evidencia; todo deja asiento.
import { fallo, ahora, eur } from '../util.mjs';
import { espacio, siguiente, tieneAgente } from './tokens.mjs';
import { registrarInteres } from '../operaciones.mjs';

export { tieneAgente };
export const VENTANA_HORAS = 48;
const EVIDENCIAS = ['documentado', 'validar', 'simulado', 'concepto'];
const H = 3600000;

// ———————————————————————————— novedades ————————————————————————————
export function crearNovedad(soc, actor, { titulo, texto = '', tipo = 'lanzamiento', ref = null, publicaEn, anticipadoHoras = VENTANA_HORAS, fuente, evidencia = 'concepto' }) {
  const A = espacio(soc);
  if (!titulo || String(titulo).trim().length < 4) fallo(400, 'Pon un título');
  if (!fuente || String(fuente).trim().length < 3) fallo(400, 'Cada novedad lleva su fuente');
  if (!EVIDENCIAS.includes(evidencia)) fallo(400, 'Evidencia: documentado, validar, simulado o concepto');
  if (!['lanzamiento', 'operacion', 'hito', 'aviso'].includes(tipo)) fallo(400, 'Tipo no válido');
  const pub = publicaEn ? Date.parse(publicaEn) : Date.now();
  if (!Number.isFinite(pub)) fallo(400, 'Fecha de publicación no válida');
  const ant = Math.max(0, Math.min(14 * 24, Math.round(Number(anticipadoHoras) || 0)));
  const n = { id: siguiente(A, 'nov', 'NOV'), titulo: String(titulo).trim().slice(0, 140), texto: String(texto).slice(0, 1200), tipo, ref: ref ? String(ref).slice(0, 40) : null,
    publicaEn: new Date(pub).toISOString(), anticipadoHoras: ant, fuente: String(fuente).slice(0, 200), evidencia, creada: ahora(), por: actor.nombre, estado: 'activa' };
  A.novedades.push(n);
  soc.libro.anotar('novedad.publicada', { actor, objeto: n.id, datos: { titulo: n.titulo, tipo, ref: n.ref, publicaEn: n.publicaEn, anticipadoHoras: ant, fuente: n.fuente, evidencia } });
  soc.guardar();
  return n;
}
export function retirarNovedad(soc, actor, id) {
  const n = espacio(soc).novedades.find((y) => y.id === id); if (!n) fallo(404, 'Novedad no encontrada');
  if (n.estado !== 'activa') fallo(409, 'Ya retirada');
  n.estado = 'retirada'; n.retirada = ahora();
  soc.libro.anotar('novedad.retirada', { actor, objeto: id, datos: {} });
  soc.guardar(); return n;
}
export const novedadesStaff = (soc) => espacio(soc).novedades.slice().reverse();

/** feed del inversor: novedades publicadas + anticipadas (si tiene agente) + sus notificaciones recientes */
export function novedadesPara(soc, invId, { anticipado = tieneAgente(soc, invId), limite = 40 } = {}) {
  const ya = Date.now();
  const cur = espacio(soc).novedades.filter((n) => n.estado === 'activa').map((n) => {
    const pub = Date.parse(n.publicaEn), desde = pub - n.anticipadoHoras * H;
    if (pub <= ya) return { ...n, anticipada: false, fecha: n.publicaEn };
    if (anticipado && desde <= ya) return { ...n, anticipada: true, fecha: new Date(desde).toISOString(), nota: `Acceso anticipado por tener un agente conectado: se publica para todos ${new Date(pub).toLocaleString('es-ES')}.` };
    return null;
  }).filter(Boolean);
  const notifs = (soc.E.notificaciones || []).filter((n) => n.inversor === invId).slice(-20).map((n) => ({ id: n.id, titulo: n.titulo, texto: n.texto, tipo: 'notificacion:' + n.tipo, ref: n.enlace || null,
    fecha: n.ts, anticipada: false, fuente: 'notificaciones de space.med', evidencia: 'documentado' }));
  const labs = (soc.E.derivados || []).filter((v) => v.estado === 'captando' && v.creado && ya - Date.parse(v.creado) < 30 * 24 * H).map((v) => ({ id: 'LABS-' + v.id, titulo: `Labs: «${v.nombre}» admite compromisos`, texto: v.lema || '', tipo: 'labs', ref: v.id,
    fecha: v.creado, anticipada: false, fuente: 'space.med Labs (compromisos beta no vinculantes)', evidencia: 'concepto' }));
  return { anticipado, ventanaHoras: VENTANA_HORAS, novedades: [...cur, ...labs, ...notifs].sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha)).slice(0, limite) };
}

// ———————————————————————————— avisos del inversor ————————————————————————————
const TIPOS_AVISO = {
  precio: 'Oferta del mercado secundario de un tramo por debajo (o por encima) de un % del nominal',
  hito: 'Un hito de un tramo queda aprobado (liberación por evidencia)',
  novedad: 'Nueva novedad o lanzamiento (con acceso anticipado si tienes agente)'
};
export { TIPOS_AVISO };
export function listarAvisos(soc, invId) { evaluarAvisos(soc); return espacio(soc).avisos.filter((a) => a.inversor === invId && a.estado !== 'borrado').slice().reverse(); }
export function crearAviso(soc, invId, { tipo, ref = null, condicion, umbral = null, origen = 'app', agente = null }) {
  const A = espacio(soc), x = soc.inv.get(invId); if (!x) fallo(404, 'Inversor no encontrado');
  if (!TIPOS_AVISO[tipo]) fallo(400, 'Tipo de aviso: precio, hito o novedad');
  let base = null;
  if (tipo === 'precio' || tipo === 'hito') { const t = soc.tra.get(ref); if (!t) fallo(404, 'Tramo no encontrado (ref = id del tramo, p. ej. BELLAVISTA-CAP)'); base = { aprobados: t.hitos.filter((h) => h.estado === 'aprobado').length }; }
  if (tipo === 'precio') { condicion ||= 'por-debajo'; if (!['por-debajo', 'por-encima'].includes(condicion)) fallo(400, 'Condición: por-debajo o por-encima'); umbral = Number(umbral); if (!(umbral >= 50 && umbral <= 150)) fallo(400, 'Umbral entre 50 y 150 (% del nominal)'); }
  if (A.avisos.filter((a) => a.inversor === invId && a.estado === 'activo').length >= 30) fallo(409, 'Como mucho 30 avisos activos');
  const a = { id: siguiente(A, 'avi', 'AVI'), inversor: invId, tipo, ref, condicion: condicion || null, umbral, base, origen, agente, creado: ahora(), estado: 'activo', disparos: [] };
  A.avisos.push(a);
  soc.libro.anotar('aviso.creado', { actor: { id: invId, rol: origen === 'agente' ? 'agente' : 'inversor', nombre: x.nombre + (agente ? ` (vía agente ${agente})` : '') }, objeto: a.id, datos: { tipo, ref, condicion: a.condicion, umbral } });
  soc.guardar(); return a;
}
export function borrarAviso(soc, invId, id) {
  const a = espacio(soc).avisos.find((y) => y.id === id && y.inversor === invId); if (!a) fallo(404, 'Aviso no encontrado');
  a.estado = 'borrado'; a.borrado = ahora(); soc.guardar(); return a;
}
/** comprueba los avisos activos y notifica al inversor la primera vez que se cumplen */
export function evaluarAvisos(soc) {
  const A = espacio(soc); let n = 0;
  for (const a of A.avisos.filter((y) => y.estado === 'activo')) {
    let hecho = null;
    if (a.tipo === 'precio') {
      const o = (soc.E.secundario || []).find((y) => y.estado === 'abierta' && y.tramo === a.ref && y.vendedor !== a.inversor && (a.condicion === 'por-debajo' ? y.precioPct <= a.umbral : y.precioPct >= a.umbral) && !a.disparos.some((d) => d.ref === y.id));
      if (o) hecho = { ref: o.id, texto: `Oferta ${o.id}: ${o.participaciones} participaciones de ${soc.tra.get(o.tramo)?.nombre} al ${o.precioPct} % del nominal (${eur(o.precio)}).` };
    } else if (a.tipo === 'hito') {
      const t = soc.tra.get(a.ref); const ap = t ? t.hitos.filter((h) => h.estado === 'aprobado') : [];
      if (ap.length > (a.base?.aprobados || 0) + a.disparos.length) { const h = ap[ap.length - 1]; hecho = { ref: h.id, texto: `${soc.pro.get(t.promo)?.nombre} · ${t.nombre}: hito «${h.nombre}» aprobado.` }; }
    } else if (a.tipo === 'novedad') {
      const l = novedadesPara(soc, a.inversor).novedades.filter((x) => !x.tipo.startsWith('notificacion') && Date.parse(x.fecha) > Date.parse(a.creado) && !a.disparos.some((d) => d.ref === x.id));
      if (l.length) hecho = { ref: l[0].id, texto: `${l[0].anticipada ? 'Acceso anticipado · ' : ''}${l[0].titulo}` };
    }
    if (hecho) {
      a.disparos.push({ ...hecho, ts: ahora() }); n++;
      soc.notificar([a.inversor], { tipo: 'aviso', titulo: 'Se ha cumplido tu aviso', texto: hecho.texto, enlace: '#/inicio' });
    }
  }
  if (n) soc.guardar();
  return n;
}

// ———————————————————————————— solicitudes del agente (las confirma la persona) ————————————————————————————
export function crearSolicitud(soc, t, { tipo, datos, resumen }) {
  const A = espacio(soc);
  if (A.solicitudes.filter((s) => s.inversor === t.inversor && s.estado === 'pendiente').length >= 20) fallo(409, 'Hay 20 solicitudes pendientes: que el inversor las revise antes');
  const s = { id: siguiente(A, 'sol', 'SOL'), tipo, inversor: t.inversor, agente: t.id, agenteNombre: t.nombre, datos, resumen, estado: 'pendiente', creada: ahora() };
  A.solicitudes.push(s);
  soc.libro.anotar('agente.solicitud', { actor: { id: t.inversor, rol: 'agente', nombre: `${soc.inv.get(t.inversor).nombre} · agente «${t.nombre}»` }, objeto: s.id, datos: { tipo, agente: t.id, ...datos } });
  soc.notificar([t.inversor], { tipo: 'agente', titulo: `Tu agente «${t.nombre}» te pide confirmar`, texto: resumen, enlace: '#/agentes' });
  soc.guardar(); return s;
}
export function solicitudesDe(soc, invId) { return espacio(soc).solicitudes.filter((s) => s.inversor === invId).slice().reverse(); }
export function confirmarSolicitud(soc, invId, id, { consentimiento = [] } = {}) {
  const s = espacio(soc).solicitudes.find((y) => y.id === id && y.inversor === invId); if (!s) fallo(404, 'Solicitud no encontrada');
  if (s.estado !== 'pendiente') fallo(409, 'La solicitud ya no está pendiente');
  if (Date.now() - Date.parse(s.creada) > 7 * 24 * H) { s.estado = 'caducada'; soc.guardar(); fallo(410, 'La solicitud ha caducado (7 días)'); }
  let resultado;
  if (s.tipo === 'interes') resultado = registrarInteres(soc, invId, s.datos.op, { tramo: s.datos.tramo, importe: s.datos.importe, consentimiento, nota: `${s.datos.nota || ''} (propuesto por el agente «${s.agenteNombre}», confirmado por el inversor)`.trim() });
  else fallo(400, 'Tipo de solicitud no soportado');
  s.estado = 'confirmada'; s.confirmada = ahora(); s.resultado = resultado.id;
  soc.libro.anotar('agente.solicitud-confirmada', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: s.id, datos: { tipo: s.tipo, resultado: resultado.id, consentimiento } });
  soc.guardar(); return { solicitud: s, resultado };
}
export function rechazarSolicitud(soc, invId, id) {
  const s = espacio(soc).solicitudes.find((y) => y.id === id && y.inversor === invId); if (!s) fallo(404, 'Solicitud no encontrada');
  if (s.estado !== 'pendiente') fallo(409, 'La solicitud ya no está pendiente');
  s.estado = 'rechazada'; s.rechazada = ahora();
  soc.libro.anotar('agente.solicitud-rechazada', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: s.id, datos: { tipo: s.tipo } });
  soc.guardar(); return s;
}
