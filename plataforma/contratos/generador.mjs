// GENERADOR DE CONTRATOS: plantilla + datos reales → texto con versión, huella SHA-256 y estado de firma.
// Flujo: borrador → pendiente de firma (lo emite la dirección) → firmado (todas las partes). Si cambian los datos, se regenera
// una versión nueva y las firmas anteriores dejan de valer para ella (la versión firmada queda en el historial).
// Firman PERSONAS: el inversor en la app (sesión o EIP-191 con su billetera) y la dirección registra la firma de las personas
// jurídicas con su referencia (notaría, protocolo). Un agente nunca firma. Todo deja asiento en el libro.
import { fallo, ahora, sha256, canon } from '../lib/util.mjs';
import { estadoPuente } from '../lib/puente.mjs';
import { PROGRAMA } from '../lib/operaciones.mjs';
import { recuperarDireccion, esDireccion } from '../public/comun/cripto/eth.mjs';
import { PLANTILLAS, AVISO } from './plantillas.mjs';

const espacio = (soc) => { const C = (soc.E.contratos ||= { lista: [], contador: 0 }); C.lista ||= []; return C; };

/** reúne los datos de la operación, el puente, el compromiso y el inversor (todo del estado real) */
export function datosContrato(soc, { tipo, op, inversor = null, compromiso = null }) {
  const pl = PLANTILLAS[tipo]; if (!pl) fallo(400, `Plantilla no válida: ${Object.keys(PLANTILLAS).join(', ')}`);
  let comp = null;
  if (compromiso) { comp = (soc.E.compromisos || []).find((c) => c.id === compromiso); if (!comp) fallo(404, 'Compromiso no encontrado'); op = comp.op; inversor = comp.inversor; }
  if (pl.necesita.includes('compromiso') && !comp) fallo(400, 'Esta plantilla necesita un compromiso');
  const p = soc.pro.get(op); if (!p?.real) fallo(404, 'Operación no encontrada');
  const x = inversor ? soc.inv.get(inversor) : null;
  if (pl.necesita.includes('inversor') && !x) fallo(400, 'Esta plantilla necesita un inversor');
  const ep = estadoPuente(soc, op, { staff: true });
  const tr = Object.fromEntries(ep.financiacion.tramos.map((t) => [t.codigo, t]));
  const sociosIds = [...new Set((soc.E.compromisos || []).filter((c) => c.op === op && ['firmado', 'garantizado', 'activo'].includes(c.estado)).map((c) => c.inversor))];
  return {
    op: { id: p.id, nombre: p.nombre, lugar: p.lugar, casas: p.casas, refCatastral: p.refCatastral || null },
    dossier: { titulo: PROGRAMA.titulo, revision: PROGRAMA.revision, fecha: PROGRAMA.fecha, huella: PROGRAMA.huella.valor },
    fin: { cap: (tr.CAP?.objetivo || 0) / 100, obr: (tr.OBR?.objetivo || 0) / 100, tipo: ep.reparto.prestamo.tipo },
    com: ep.comisiones, garantias: ep.garantias, cuentas: ep.cuentas,
    servicios: (ep.servicios || []).filter((s) => s.activo).map((s) => ({ id: s.id, nombre: s.nombre, prestador: s.prestador, linea: s.linea })),
    hitos: ep.hitos.map((h) => ({ tramo: h.tramo, mes: h.mes, nombre: h.nombre, pct: h.pct })),
    lectura: { multiplo: ep.reparto.multiplo, anual: ep.reparto.anual, totalGrupo: ep.reparto.totalGrupo },
    inversor: x ? { id: x.id, nombre: x.nombre, tipo: x.tipo, pais: x.pais } : null,
    socios: sociosIds.map((id) => ({ id, nombre: soc.inv.get(id)?.nombre })),
    compromiso: comp ? { id: comp.id, importe: comp.importe / 100, reparto: comp.reparto.map((r) => ({ codigo: r.codigo, importe: r.importe / 100 })), garantia: comp.garantia.tipo, garantiaImporte: comp.garantia.importe / 100,
      llamadas: comp.llamadas.map((l) => ({ tramo: l.tramo, mes: l.mes, hito: l.hito, pct: l.pct, importe: l.importe / 100 })), huella: comp.documento?.huella || '—' } : null
  };
}

function componer(c, d, v) {
  const pl = PLANTILLAS[c.tipo];
  const cl = pl.clausulas(d);
  const cab = `space.med · ${pl.nombre}\nContrato ${c.id} · versión ${v} · ${d.op.nombre} (programa OADAC Mallorca)\n${AVISO}\n`;
  const cuerpo = cl.map((x, i) => `${i + 1}. ${x.titulo}\n${x.texto}`).join('\n\n');
  const firmas = pl.firmantes(d).map(([rol, , nombre]) => `  · ${nombre} (${rol})`).join('\n');
  return { texto: `${cab}\n${cuerpo}\n\nFirmantes:\n${firmas}\n`, clausulas: cl.map(({ id, titulo, fuente, evidencia }) => ({ id, titulo, fuente, evidencia })), firmantes: pl.firmantes(d) };
}

export const plantillas = () => Object.entries(PLANTILLAS).map(([id, p]) => ({ id, nombre: p.nombre, necesita: p.necesita }));
const actorDeInv = (soc, id) => ({ id, rol: 'inversor', nombre: soc.inv.get(id)?.nombre });

export function generar(soc, actor, { tipo, op, inversor = null, compromiso = null }) {
  const C = espacio(soc);
  const d = datosContrato(soc, { tipo, op, inversor, compromiso });
  const ya = C.lista.find((c) => c.tipo === tipo && c.op === d.op.id && c.estado !== 'anulado' && (c.inversor || null) === (d.inversor?.id || null) && (c.compromiso || null) === (d.compromiso?.id || null));
  if (ya) fallo(409, `Ya existe ${ya.id} para eso: regenéralo en lugar de duplicarlo`);
  const c = { id: `CTR-${String(++C.contador).padStart(4, '0')}`, tipo, titulo: PLANTILLAS[tipo].nombre, op: d.op.id, inversor: d.inversor?.id || null, compromiso: d.compromiso?.id || null, creado: ahora(), estado: 'borrador', versiones: [], firmas: [] };
  nuevaVersion(soc, c, d, actor, 'generación inicial');
  C.lista.push(c);
  soc.libro.anotar('contrato.generado', { actor, objeto: c.id, datos: { tipo, op: c.op, inversor: c.inversor, compromiso: c.compromiso, version: 1, huella: c.versiones[0].huella, beta: true } });
  soc.guardar();
  return publico(soc, c, { texto: true });
}

function nuevaVersion(soc, c, d, actor, motivo) {
  const v = c.versiones.length + 1;
  const { texto, clausulas, firmantes } = componer(c, d, v);
  const reg = { v, ts: ahora(), por: actor.nombre, motivo, huella: sha256(texto), huellaDatos: sha256(canon(d)), texto, clausulas, firmantes: firmantes.map(([rol, id, nombre]) => ({ rol, id, nombre })) };
  c.versiones.push(reg); c.firmas = []; c.version = v;
  return reg;
}

export function regenerar(soc, actor, id, { motivo = '' } = {}) {
  const c = buscar(soc, id); if (c.estado === 'anulado') fallo(409, 'El contrato está anulado');
  const d = datosContrato(soc, { tipo: c.tipo, op: c.op, inversor: c.inversor, compromiso: c.compromiso });
  const actual = c.versiones.at(-1);
  if (sha256(canon(d)) === actual.huellaDatos) return { ...publico(soc, c, { texto: true }), sinCambios: true };
  const antes = c.estado;
  const v = nuevaVersion(soc, c, d, actor, motivo || 'datos actualizados');
  c.estado = 'borrador';
  soc.libro.anotar('contrato.version', { actor, objeto: c.id, datos: { version: v.v, huella: v.huella, anterior: actual.huella, estadoAnterior: antes, motivo: v.motivo } });
  soc.guardar();
  return publico(soc, c, { texto: true });
}

export function emitir(soc, actor, id) {
  const c = buscar(soc, id); if (c.estado !== 'borrador') fallo(409, 'Solo se emite un borrador');
  c.estado = 'pendiente-firma'; c.emitido = ahora();
  const v = c.versiones.at(-1);
  soc.libro.anotar('contrato.emitido', { actor, objeto: c.id, datos: { version: v.v, huella: v.huella, firmantes: v.firmantes.map((f) => f.rol + ':' + f.id) } });
  const invs = v.firmantes.filter((f) => f.rol === 'inversor').map((f) => f.id);
  if (invs.length) soc.notificar(invs, { tipo: 'contrato', titulo: `${c.titulo} para firmar`, texto: `${c.id} · ${soc.pro.get(c.op)?.nombre}: revisa el texto (huella ${v.huella.slice(0, 12)}…) y fírmalo en la app.`, enlace: '#/contratos' });
  soc.guardar();
  return publico(soc, c, { texto: true });
}

function registrarFirma(soc, c, firmante, firma, actor) {
  const v = c.versiones.at(-1);
  if (c.firmas.some((f) => f.rol === firmante.rol && f.id === firmante.id)) fallo(409, 'Esa parte ya ha firmado esta versión');
  const f = { rol: firmante.rol, id: firmante.id, nombre: firmante.nombre, version: v.v, huella: v.huella, ts: ahora(), ...firma };
  c.firmas.push(f);
  soc.libro.anotar('contrato.firma', { actor, objeto: c.id, datos: { version: v.v, huella: v.huella, parte: `${f.rol}:${f.id}`, tipo: f.tipo, direccion: f.direccion, referencia: f.referencia } });
  if (v.firmantes.every((x) => c.firmas.some((y) => y.rol === x.rol && y.id === x.id))) {
    c.estado = 'firmado'; c.firmado = ahora();
    soc.libro.anotar('contrato.firmado', { actor, objeto: c.id, datos: { version: v.v, huella: v.huella, firmas: c.firmas.length } });
  }
  soc.guardar();
  return publico(soc, c, { texto: true });
}

/** firma del inversor (en la app): consentimiento expreso; con billetera (EIP-191 sobre el texto exacto) o con su sesión */
export function firmarInversor(soc, invId, id, { consentimiento = [], firma, direccion } = {}) {
  const c = buscar(soc, id);
  if (c.estado !== 'pendiente-firma') fallo(409, c.estado === 'borrador' ? 'La dirección aún no lo ha emitido para firma' : 'No está pendiente de firma');
  const v = c.versiones.at(-1), yo = v.firmantes.find((f) => f.rol === 'inversor' && f.id === invId);
  if (!yo) fallo(403, 'No eres parte de este contrato');
  if (!consentimiento.includes('contrato')) fallo(412, 'Confirma que has leído el contrato y lo aceptas', { aviso: 'contrato' });
  let fd;
  if (firma) {
    const x = soc.inv.get(invId);
    if (!esDireccion(direccion) || !x.billeteras.some((b) => b.verificada && b.direccion.toLowerCase() === direccion.toLowerCase())) fallo(403, 'Esa billetera no está verificada en tu cuenta');
    let rec; try { rec = recuperarDireccion(v.texto, firma); } catch (e) { fallo(400, 'Firma no válida: ' + e.message); }
    if (rec.toLowerCase() !== direccion.toLowerCase()) fallo(401, 'La firma no es de esa billetera');
    fd = { tipo: 'eip191', direccion: rec, firma };
  } else fd = { tipo: 'sesion' };
  return registrarFirma(soc, c, yo, fd, actorDeInv(soc, invId));
}

/** la dirección registra la firma de una persona jurídica (sociedad, promotora, space.med) con su referencia */
export function firmarParte(soc, actor, id, { rol, referencia }) {
  const c = buscar(soc, id);
  if (c.estado !== 'pendiente-firma') fallo(409, 'No está pendiente de firma');
  if (rol === 'inversor') fallo(403, 'El inversor firma él mismo en la app');
  if (!referencia || String(referencia).trim().length < 3) fallo(400, 'Indica la referencia de la firma (notaría, protocolo, documento)');
  const f = c.versiones.at(-1).firmantes.find((x) => x.rol === rol); if (!f) fallo(404, 'Esa parte no firma este contrato');
  return registrarFirma(soc, c, f, { tipo: 'manual', referencia: String(referencia).slice(0, 160), registradaPor: actor.nombre }, actor);
}

export function anular(soc, actor, id, { motivo }) {
  const c = buscar(soc, id); if (c.estado === 'anulado') fallo(409, 'Ya anulado');
  if (!motivo || String(motivo).trim().length < 4) fallo(400, 'Indica el motivo');
  c.estado = 'anulado'; c.anulado = { ts: ahora(), motivo: String(motivo).slice(0, 200), por: actor.nombre };
  soc.libro.anotar('contrato.anulado', { actor, objeto: c.id, datos: { motivo: c.anulado.motivo } });
  soc.guardar(); return publico(soc, c);
}

/** generación automática de lo que falta en una operación: mandato, pacto y, por cada compromiso firmado, compromiso + acuerdo */
export function generarOperacion(soc, actor, op) {
  const C = espacio(soc), hechos = [];
  const existe = (tipo, inv = null, comp = null) => C.lista.some((c) => c.tipo === tipo && c.op === op && c.estado !== 'anulado' && (c.inversor || null) === inv && (c.compromiso || null) === comp);
  if (!existe('mandato-servicios')) hechos.push(generar(soc, actor, { tipo: 'mandato-servicios', op }));
  if (!existe('pacto-socios')) hechos.push(generar(soc, actor, { tipo: 'pacto-socios', op }));
  for (const comp of (soc.E.compromisos || []).filter((c) => c.op === op && ['firmado', 'garantizado', 'activo'].includes(c.estado))) {
    if (!existe('compromiso', comp.inversor, comp.id)) hechos.push(generar(soc, actor, { tipo: 'compromiso', compromiso: comp.id }));
    if (!existe('acuerdo-inversion', comp.inversor, null)) hechos.push(generar(soc, actor, { tipo: 'acuerdo-inversion', op, inversor: comp.inversor }));
  }
  return { generados: hechos.map((c) => c.id) };
}

function buscar(soc, id) { const c = espacio(soc).lista.find((y) => y.id === id); if (!c) fallo(404, 'Contrato no encontrado'); return c; }
export function publico(soc, c, { texto = false } = {}) {
  const v = c.versiones.at(-1);
  const out = { id: c.id, tipo: c.tipo, titulo: c.titulo, op: c.op, opNombre: soc.pro.get(c.op)?.nombre, inversor: c.inversor, nombreInversor: c.inversor ? soc.inv.get(c.inversor)?.nombre : null, compromiso: c.compromiso,
    estado: c.estado, creado: c.creado, emitido: c.emitido || null, firmado: c.firmado || null, anulado: c.anulado || null, version: v.v, huella: v.huella, clausulas: v.clausulas,
    firmantes: v.firmantes.map((f) => ({ ...f, firmado: c.firmas.find((y) => y.rol === f.rol && y.id === f.id) || null })),
    versiones: c.versiones.map(({ texto: _t, firmantes: _f, clausulas: _c, ...r }) => r), beta: true, aviso: AVISO };
  if (texto) out.texto = v.texto;
  return out;
}
export const lista = (soc, filtro = {}) => espacio(soc).lista.filter((c) => (!filtro.op || c.op === filtro.op) && (!filtro.inversor || c.versiones.at(-1).firmantes.some((f) => f.rol === 'inversor' && f.id === filtro.inversor))).slice().reverse().map((c) => publico(soc, c));
export const detalle = (soc, id) => publico(soc, buscar(soc, id), { texto: true });
export const textoVersion = (soc, id, v) => { const c = buscar(soc, id); const r = c.versiones.find((x) => x.v === +v); if (!r) fallo(404, 'Versión no encontrada'); return { id, v: r.v, huella: r.huella, texto: r.texto, ts: r.ts, motivo: r.motivo }; };
