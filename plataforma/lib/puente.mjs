// PUENTE DE FONDOS (beta) · space.med como puente entre inversores, la sociedad del proyecto y la constructora/promotora.
//
// Principio: space.med NUNCA recibe ni custodia dinero. Flujo directo:
//   inversor ──transferencia──▶ cuenta de la SOCIEDAD DEL PROYECTO ──pago──▶ constructora / promotora / proveedores
// space.med orquesta: genera el compromiso, las instrucciones de pago con referencia única, concilia lo que confirma el banco,
// libera por evidencia (certificación aprobada) y lo anota todo en el libro. Cobra a la sociedad por esos servicios.
//
// Cómo se garantiza que el inversor ponga lo comprometido (en producción, en el acuerdo de inversión y el pacto de socios):
//  · SEÑAL: un % del compromiso se ingresa al firmar en la cuenta de la sociedad (bloqueada); se descuenta de las llamadas
//    y se ejecuta si el socio no paga una llamada (cláusula de socio incumplidor).
//  · DESEMBOLSO TOTAL EN GARANTÍA: todo el compromiso queda en la cuenta de la sociedad y se libera por hitos.
//  · AVAL BANCARIO o seguro de caución, para tickets grandes.
// Beta: el dinero es SIMULADO y los compromisos no tienen efectos jurídicos; todo lo demás (estados, reglas, libro) es real.
import { fallo, ahora, sha256, canon, eur, DIA } from './util.mjs';
import { recuperarDireccion, esDireccion } from '../public/comun/cripto/eth.mjs';
import { COMISIONES_DEF, SERVICIOS_DEF, reparto, parteLlamada } from '../public/comun/puente-finanzas.mjs';
import { economics, avanzarCertificacion } from './operaciones.mjs';

export const VIABILIDAD = [
  ['Flujo directo', 'space.med no recibe ni custodia fondos: el inversor transfiere a la cuenta de la sociedad del proyecto y esta paga a constructora y promotora. Así la plataforma no presta servicios de pago.', 'Real Decreto-ley 19/2018 de servicios de pago', 'validar'],
  ['Compromiso exigible', 'Acuerdo de inversión y pacto de socios con calendario de llamadas de capital, plazo de pago y cláusula de socio incumplidor (ejecución de la señal, dilución o recompra), formalizados ante notario.', 'Ley de Sociedades de Capital · pacto parasocial', 'validar'],
  ['Garantía del compromiso', 'Señal en la cuenta de la sociedad (bloqueada o en depósito en garantía), desembolso total en garantía liberado por hitos, o aval bancario / seguro de caución para tickets grandes.', 'práctica de mercado · propuesta de space.med', 'concepto'],
  ['Prevención del blanqueo', 'La promotora es sujeto obligado: puede apoyarse en el KYC hecho en la plataforma, conservando su responsabilidad.', 'Ley 10/2010, art. 2.1', 'validar'],
  ['Cómo cobra space.med', 'Mandato de servicios con la sociedad del proyecto: estructuración, seguimiento CUEVA, operaciones conciliadas y comisión de éxito, más servicios (marketing, registros, constitución, contabilidad, asesoría) facturados por space.med o por sociedades del grupo, según convenga. Facturas con IVA, deducible para la sociedad.', 'propuesta de space.med', 'concepto'],
  ['Operaciones vinculadas', 'Los servicios del grupo se facturan a precio de mercado, con contrato y alcance, se comunican a los inversores y se aprueban como conflicto de interés en el pacto de socios.', 'Ley del Impuesto sobre Sociedades, art. 18 · dossier D01 §02', 'validar'],
  ['Beneficio para los inversores', 'La promotora OADAC no retiene beneficio: tras el préstamo, el Impuesto de Sociedades y lo que cobra space.med, todo es para los inversores del capital.', 'decisión del promotor', 'documentado'],
  ['CNMV · hipótesis actual', 'Se trabaja como colocación privada a inversores conocidos, sin autorización. Si la captación pasa a ser pública y en línea, habría que actuar con un proveedor autorizado de financiación participativa o pedir la autorización.', 'Reglamento (UE) 2020/1503 · Ley 22/2014', 'validar'],
  ['Fiscalidad de las aportaciones', 'Constitución y ampliación de capital exentas de la modalidad de operaciones societarias; el reparto posterior tributa según el socio.', 'Ley del ITPAJD, art. 45.I.B.11', 'validar']
];

const N = (v) => Math.round(v);
function cfg(soc, op) {
  soc.E.puente ||= {};
  const p = soc.pro.get(op);
  return (soc.E.puente[op] ||= {
    modo: 'cuenta-sociedad',
    servicios: SERVICIOS_DEF.map((s) => ({ ...s })),
    cuentas: { sociedad: { titular: `OADAC ${p.nombre}, S.L. (sociedad del proyecto, a constituir)`, iban: 'ES·· ···· ···· ···· ···· (pendiente de apertura)', banco: 'por designar', firmas: 'mancomunadas: promotora + representante de los socios' },
      constructora: { titular: 'Constructora (por adjudicar)', iban: 'pendiente', banco: '—' } },
    garantias: { senalPct: 10, plazoPago: 10, ticketMinimo: 10000, avalDesde: 100000 },
    comisiones: { ...COMISIONES_DEF }
  });
}
const tramoCap = (soc, op) => soc.tra.get(`${op}-CAP`);
const tramosOp = (soc, op) => ['CAP', 'OBR'].map((c) => soc.tra.get(`${op}-${c}`)).filter(Boolean);
const activos = (soc, op) => soc.E.compromisos.filter((y) => y.op === op && ['firmado', 'garantizado', 'activo'].includes(y.estado));
const porTramo = (comps, tid) => comps.reduce((a, y) => a + (y.reparto || [{ tramo: y.op + '-CAP', importe: y.importe }]).filter((x) => x.tramo === tid).reduce((b, x) => b + x.importe, 0), 0);
const listas = (E) => { E.compromisos ||= []; E.llamadas ||= []; E.movSociedad ||= []; E.comisionesDev ||= []; for (const k of ['comp', 'llam', 'mov', 'fee']) E.contadores[k] ||= 0; };
const opReal = (soc, op) => { const p = soc.pro.get(op); if (!p?.real) fallo(404, 'Operación no encontrada'); return p; };

function movimiento(soc, op, tipo, concepto, importe, extra = {}) {
  const m = { id: `MOV-${String(++soc.E.contadores.mov).padStart(5, '0')}`, op, tipo, concepto, importe, ts: ahora(), simulado: true, ...extra };
  soc.E.movSociedad.push(m);
  // comisión por operación conciliada (la paga la sociedad a space.med)
  const c = cfg(soc, op).comisiones;
  devengar(soc, op, 'operaciones', `Operación conciliada ${m.id}`, importe, Math.max(1500, Math.round(importe * (c.operaciones / 100))));
  return m;
}
function devengar(soc, op, tipo, concepto, base, importe) {
  const f = { id: `FEE-${String(++soc.E.contadores.fee).padStart(5, '0')}`, op, tipo, concepto, base, importe, iva: Math.round(importe * 0.21), paga: 'sociedad del proyecto', cobra: 'space.med', ts: ahora() };
  soc.E.comisionesDev.push(f);
  soc.libro.anotar('puente.comision', { objeto: f.id, datos: { op, tipo, base, importe, iva: f.iva } });
  return f;
}
const saldo = (soc, op) => soc.E.movSociedad.filter((m) => m.op === op).reduce((a, m) => a + (m.tipo === 'entrada' ? m.importe : -m.importe), 0);

// ———————————————————————————— lectura ————————————————————————————
export function estadoPuente(soc, op, { invId = null, staff = false } = {}) {
  listas(soc.E); const p = opReal(soc, op); const c = cfg(soc, op);
  const { r } = economics(p.parametros);
  c.servicios ||= SERVICIOS_DEF.map((s) => ({ ...s }));
  const rep = reparto({ beneficio: r.profit, capital: r.p.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: r.p.n, servicios: c.servicios }, c.comisiones);
  rep.prestamo = { principal: r.principal, intereses: r.interest, tipo: r.p.rate, aPrestamistas: r.principal + r.interest, anual: r.p.rate / 100 };
  const comps = soc.E.compromisos.filter((x) => x.op === op && x.estado !== 'preparado' && x.estado !== 'anulado');
  const vis = staff ? comps : comps.filter((x) => x.inversor === invId);
  const llamadas = soc.E.llamadas.filter((l) => l.op === op).map((l) => ({ ...l, partes: staff ? l.partes.map((pt) => ({ ...pt, nombre: soc.inv.get(pt.inversor)?.nombre })) : l.partes.filter((pt) => pt.inversor === invId) }));
  const sum = (f) => comps.reduce((a, x) => a + f(x), 0);
  const trs = tramosOp(soc, op);
  return { op, servicios: c.servicios, prestadores: { 'space.med': 'space.med (directo)', grupo: 'sociedad del grupo space.med' }, financiacion: { total: trs.reduce((a, t) => a + t.objetivo, 0), tramos: trs.map((t) => ({ id: t.id, codigo: t.codigo, nombre: t.nombre, objetivo: t.objetivo, comprometido: porTramo(comps, t.id), retorno: t.retorno.valor })) }, modo: c.modo, cuentas: c.cuentas, garantias: c.garantias, comisiones: c.comisiones, viabilidad: VIABILIDAD, reparto: rep,
    hitos: trs.flatMap((t) => t.hitos.map((x) => ({ id: x.id, tramo: t.codigo, nombre: x.nombre, pct: x.pct, mes: x.mes, llamada: soc.E.llamadas.find((l) => l.op === op && l.hito === x.id)?.id || null }))),
    resumen: { objetivo: trs.reduce((a, t) => a + t.objetivo, 0), comprometido: sum((x) => x.importe), garantizado: sum((x) => (x.garantia.estado === 'constituida' ? x.garantia.importe || x.importe : 0)), desembolsado: sum((x) => x.desembolsado), compromisos: comps.length, incumplidos: comps.filter((x) => x.estado === 'incumplido').length,
      saldoSociedad: staff ? saldo(soc, op) : undefined, comisionesDevengadas: staff ? soc.E.comisionesDev.filter((f) => f.op === op).reduce((a, f) => a + f.importe, 0) : undefined },
    compromisos: vis.map((x) => ({ ...x, nombre: staff ? soc.inv.get(x.inversor)?.nombre : undefined })), llamadas,
    movimientos: staff ? soc.E.movSociedad.filter((m) => m.op === op).slice().reverse() : undefined,
    comisionesDev: staff ? soc.E.comisionesDev.filter((f) => f.op === op).slice().reverse() : undefined };
}

// ———————————————————————————— compromisos ————————————————————————————
export function prepararCompromiso(soc, invId, op, { importe, garantia = 'senal', tramo = 'COMPLETA' }) {
  listas(soc.E); const p = opReal(soc, op); const c = cfg(soc, op); const x = soc.inv.get(invId);
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado');
  if (x.tipo === 'minorista' && !x.test?.superado) fallo(403, 'Supera antes la prueba de conocimientos', { accion: 'test' });
  const imp = Math.round(Number(importe) * 100);
  if (!Number.isFinite(imp) || imp < c.garantias.ticketMinimo * 100) fallo(400, `El compromiso mínimo es de ${eur(c.garantias.ticketMinimo * 100)}`);
  if (!['senal', 'total', 'aval'].includes(garantia)) fallo(400, 'Garantía no válida');
  if (garantia === 'aval' && imp < c.garantias.avalDesde * 100) fallo(400, `El aval bancario es para compromisos desde ${eur(c.garantias.avalDesde * 100)}`);
  if (!['CAP', 'OBR', 'COMPLETA'].includes(tramo)) fallo(400, 'Tramo no válido');
  const trs = tramosOp(soc, op), act = activos(soc, op);
  const libres = trs.map((t) => ({ t, libre: t.objetivo - porTramo(act, t.id) }));
  let rep;
  if (tramo === 'COMPLETA') {
    const totLibre = libres.reduce((a, x) => a + Math.max(0, x.libre), 0);
    if (imp > totLibre) fallo(409, `Solo quedan ${eur(totLibre)} por comprometer en ${p.nombre}`);
    let resto = imp; rep = libres.filter((x) => x.libre > 0).map((x, i, arr) => { const v = i === arr.length - 1 ? resto : Math.round((imp * x.libre) / totLibre); resto -= v; return { tramo: x.t.id, codigo: x.t.codigo, importe: v }; });
  } else {
    const x = libres.find((y) => y.t.codigo === tramo);
    if (imp > x.libre) fallo(409, `Solo quedan ${eur(Math.max(0, x.libre))} por comprometer en ${x.t.nombre}`);
    rep = [{ tramo: x.t.id, codigo: tramo, importe: imp }];
  }
  const gImp = garantia === 'senal' ? Math.round(imp * (c.garantias.senalPct / 100)) : garantia === 'total' ? imp : 0;
  const id = `CMP-${String(++soc.E.contadores.comp).padStart(4, '0')}`;
  const llamadas = rep.flatMap((r) => soc.tra.get(r.tramo).hitos.map((h) => ({ tramo: r.codigo, hito: h.nombre, mes: h.mes, pct: h.pct, importe: Math.round((r.importe * h.pct) / 100) })));
  const texto = `space.med · Compromiso de aportación ${id} (BETA, sin efectos jurídicos)\n\nInversor: ${x.nombre} (${invId})\nSociedad del proyecto: ${c.cuentas.sociedad.titular}\nOperación: ${p.nombre} · programa OADAC Mallorca · dossier ${p.revision}\n\n` +
    `Me comprometo a aportar ${eur(imp)} a la sociedad del proyecto, repartidos así: ${rep.map((r) => `${{ CAP: 'capital del proyecto', OBR: 'préstamo de obra al 6 %' }[r.codigo]} ${eur(r.importe)}`).join(' y ')}. Los aportaré en las llamadas que la sociedad emita al cumplirse cada hito:\n` +
    llamadas.map((l) => `  · ${l.tramo} ${l.mes} — ${l.hito}: ${l.pct} % = ${eur(l.importe)}`).join('\n') +
    `\n\nGarantía: ${{ senal: `señal del ${c.garantias.senalPct} % (${eur(gImp)}) ingresada al firmar en la cuenta de la sociedad, que se descuenta de las llamadas y se ejecuta si no atiendo una llamada`, total: `desembolso total (${eur(gImp)}) en la cuenta de la sociedad, liberado por hitos`, aval: 'aval bancario o seguro de caución por el importe comprometido' }[garantia]}.\n` +
    `Plazo de pago de cada llamada: ${c.garantias.plazoPago} días naturales. Los fondos van directamente a la cuenta de la sociedad; space.med no los recibe.\n` +
    `Puedo perder todo o parte del capital. No hay garantía de rendimiento.\n`;
  const comp = { id, op, inversor: invId, importe: imp, tramo, reparto: rep, garantia: { tipo: garantia, importe: gImp, estado: 'pendiente', disponible: gImp }, llamadas, desembolsado: 0, estado: 'preparado', creado: ahora(), documento: { texto, huella: sha256(texto) } };
  soc.E.compromisos.push(comp);
  soc.guardar();
  return comp;
}

export function firmarCompromiso(soc, invId, id, { firma, direccion, consentimiento = [] }) {
  const comp = soc.E.compromisos.find((y) => y.id === id && y.inversor === invId); if (!comp) fallo(404, 'Compromiso no encontrado');
  if (comp.estado !== 'preparado') fallo(409, 'Ya está firmado o anulado');
  if (!consentimiento.includes('compromiso') || !consentimiento.includes('riesgo')) fallo(412, 'Acepta el compromiso y el aviso de riesgo', { aviso: 'compromiso' });
  const x = soc.inv.get(invId); const c = cfg(soc, comp.op);
  if (firma) {
    if (!esDireccion(direccion) || !x.billeteras.some((b) => b.verificada && b.direccion.toLowerCase() === direccion.toLowerCase())) fallo(403, 'Esa billetera no está verificada en tu cuenta');
    let rec; try { rec = recuperarDireccion(comp.documento.texto, firma); } catch (e) { fallo(400, 'Firma no válida: ' + e.message); }
    if (rec.toLowerCase() !== direccion.toLowerCase()) fallo(401, 'La firma no es de esa billetera');
    comp.firma = { tipo: 'eip191', direccion: rec, firma };
  } else comp.firma = { tipo: 'sesion' };
  comp.estado = 'firmado'; comp.firmado = ahora();
  comp.instruccion = comp.garantia.tipo === 'aval' ? { tipo: 'aval', texto: `Aporta el aval bancario o la póliza de caución por ${eur(comp.importe)} a favor de ${c.cuentas.sociedad.titular}.` }
    : { tipo: 'transferencia', beneficiario: c.cuentas.sociedad.titular, iban: c.cuentas.sociedad.iban, importe: comp.garantia.importe, referencia: `SM-${comp.op}-${comp.id}`, concepto: comp.garantia.tipo === 'senal' ? 'Señal del compromiso de aportación' : 'Desembolso total en garantía' };
  soc.libro.anotar('compromiso.firmado', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: id, datos: { op: comp.op, importe: comp.importe, garantia: comp.garantia.tipo, garantiaImporte: comp.garantia.importe, huellaDocumento: comp.documento.huella, firma: comp.firma.tipo, direccion: comp.firma.direccion, beta: true } });
  soc.guardar();
  return comp;
}

export function declararGarantia(soc, invId, id, { referencia = '' }) {
  const comp = soc.E.compromisos.find((y) => y.id === id && y.inversor === invId); if (!comp) fallo(404, 'Compromiso no encontrado');
  if (comp.estado !== 'firmado' || comp.garantia.estado !== 'pendiente') fallo(409, 'No hay garantía pendiente');
  comp.garantia.estado = 'declarada'; comp.garantia.declarada = { referencia, ts: ahora() };
  soc.libro.anotar('compromiso.garantia-declarada', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: id, datos: { referencia } });
  soc.guardar(); return comp;
}

/** el banco confirma (en beta, la dirección concilia a mano con la referencia del extracto) */
export function conciliarGarantia(soc, actor, id, { referencia }) {
  const comp = soc.E.compromisos.find((y) => y.id === id); if (!comp) fallo(404, 'Compromiso no encontrado');
  if (comp.estado !== 'firmado') fallo(409, 'El compromiso no espera garantía');
  if (!referencia?.trim()) fallo(400, comp.garantia.tipo === 'aval' ? 'Indica la referencia del aval' : 'Indica la referencia del extracto bancario');
  comp.garantia.estado = 'constituida'; comp.garantia.conciliada = { referencia, por: actor.nombre, ts: ahora() };
  comp.estado = 'garantizado';
  if (comp.garantia.importe) movimiento(soc, comp.op, 'entrada', `${comp.garantia.tipo === 'senal' ? 'Señal' : 'Desembolso en garantía'} de ${soc.inv.get(comp.inversor).nombre} (${comp.id})`, comp.garantia.importe, { referencia, compromiso: comp.id });
  soc.libro.anotar('compromiso.garantizado', { actor, objeto: id, datos: { op: comp.op, garantia: comp.garantia.tipo, importe: comp.garantia.importe, referencia } });
  soc.notificar([comp.inversor], { tipo: 'orden', titulo: 'Garantía recibida', texto: `La sociedad del proyecto ha recibido la garantía de tu compromiso ${comp.id}.`, enlace: '#/cartera' });
  soc.guardar(); return comp;
}

// ———————————————————————————— llamadas de capital ————————————————————————————
export function emitirLlamada(soc, actor, op, { hito }) {
  listas(soc.E); const p = opReal(soc, op); const c = cfg(soc, op);
  const tr = tramosOp(soc, op).find((t) => t.hitos.some((x) => x.id === hito)); if (!tr) fallo(404, 'Hito no encontrado');
  const h = tr.hitos.find((x) => x.id === hito);
  if (soc.E.llamadas.some((l) => l.op === op && l.hito === hito)) fallo(409, 'Ya hay una llamada para ese hito');
  const comps = soc.E.compromisos.filter((x) => x.op === op && x.estado === 'garantizado' && porTramo([x], tr.id) > 0);
  if (!comps.length) fallo(409, 'No hay compromisos con garantía constituida');
  const vence = new Date(Date.now() + c.garantias.plazoPago * DIA).toISOString();
  const l = { id: `LLC-${String(++soc.E.contadores.llam).padStart(4, '0')}`, op, hito, tramo: tr.codigo, nombre: h.nombre, mes: h.mes, pct: h.pct, emitida: ahora(), vence, por: actor.nombre, partes: [] };
  for (const comp of comps) {
    const total = comp.garantia.tipo === 'total';
    const pt = parteLlamada({ compromiso: porTramo([comp], tr.id), pct: h.pct, senalDisponible: total ? comp.garantia.disponible : comp.garantia.tipo === 'senal' ? comp.garantia.disponible : 0 });
    comp.garantia.disponible -= pt.senalAplicada;
    const parte = { compromiso: comp.id, inversor: comp.inversor, bruto: N(pt.bruto), senalAplicada: N(pt.senalAplicada), aPagar: N(pt.aPagar), referencia: `SM-${op}-${l.id}-${comp.id}`, estado: N(pt.aPagar) === 0 ? 'cubierta' : 'pendiente' };
    if (parte.estado === 'cubierta') comp.desembolsado += parte.bruto; else comp.desembolsado += parte.senalAplicada;
    l.partes.push(parte);
  }
  soc.E.llamadas.push(l);
  soc.libro.anotar('llamada.emitida', { actor, objeto: l.id, datos: { op, hito, pct: h.pct, vence, partes: l.partes.length, total: l.partes.reduce((a, x) => a + x.bruto, 0), aPagar: l.partes.reduce((a, x) => a + x.aPagar, 0) } });
  soc.notificar([...new Set(l.partes.filter((x) => x.estado === 'pendiente').map((x) => x.inversor))], { tipo: 'orden', titulo: `Llamada de capital · ${p.nombre}`, texto: `${h.nombre}. Transfiere a la cuenta de la sociedad antes del ${new Date(vence).toLocaleDateString('es-ES')}.`, enlace: '#/cartera' });
  soc.guardar(); return l;
}
const parteDe = (soc, llamId, compId) => { const l = soc.E.llamadas.find((y) => y.id === llamId); if (!l) fallo(404, 'Llamada no encontrada'); const pt = l.partes.find((x) => x.compromiso === compId); if (!pt) fallo(404, 'Parte no encontrada'); return { l, pt }; };
export function declararPago(soc, invId, llamId, { referencia = '' }) {
  const l = soc.E.llamadas.find((y) => y.id === llamId); if (!l) fallo(404, 'Llamada no encontrada');
  const pt = l.partes.find((x) => x.inversor === invId && x.estado === 'pendiente'); if (!pt) fallo(409, 'No tienes nada pendiente en esta llamada');
  pt.estado = 'declarada'; pt.declarada = { referencia, ts: ahora() };
  soc.libro.anotar('llamada.pago-declarado', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: llamId, datos: { compromiso: pt.compromiso, importe: pt.aPagar, referencia } });
  soc.guardar(); return pt;
}
export function conciliarPago(soc, actor, llamId, compId, { referencia }) {
  const { l, pt } = parteDe(soc, llamId, compId);
  if (!['pendiente', 'declarada'].includes(pt.estado)) fallo(409, 'Esta parte ya está cerrada');
  if (!referencia?.trim()) fallo(400, 'Indica la referencia del extracto bancario');
  pt.estado = 'pagada'; pt.conciliada = { referencia, por: actor.nombre, ts: ahora() };
  const comp = soc.E.compromisos.find((y) => y.id === compId); comp.desembolsado += pt.aPagar;
  movimiento(soc, l.op, 'entrada', `Llamada ${l.id} · ${soc.inv.get(pt.inversor).nombre}`, pt.aPagar, { referencia, llamada: l.id, compromiso: compId });
  soc.libro.anotar('llamada.pagada', { actor, objeto: llamId, datos: { compromiso: compId, importe: pt.aPagar, referencia } });
  soc.guardar(); return pt;
}
export function marcarImpago(soc, actor, llamId, compId, { nota = '' }) {
  const { l, pt } = parteDe(soc, llamId, compId);
  if (!['pendiente', 'declarada'].includes(pt.estado)) fallo(409, 'Esta parte ya está cerrada');
  pt.estado = 'impagada';
  const comp = soc.E.compromisos.find((y) => y.id === compId);
  comp.estado = 'incumplido'; comp.incumplimiento = { llamada: llamId, nota, ts: ahora(), senalEjecutada: comp.garantia.tipo === 'senal' ? comp.garantia.disponible : 0 };
  if (comp.garantia.tipo === 'senal') { comp.garantia.estado = 'ejecutada'; comp.garantia.disponible = 0; }
  soc.libro.anotar('compromiso.incumplido', { actor, objeto: compId, datos: { op: l.op, llamada: llamId, importe: pt.aPagar, senalEjecutada: comp.incumplimiento.senalEjecutada, nota } });
  soc.notificar([comp.inversor], { tipo: 'orden', titulo: 'Llamada de capital no atendida', texto: `Tu compromiso ${comp.id} queda en incumplimiento${comp.incumplimiento.senalEjecutada ? ' y se ejecuta la señal' : ''}, según el pacto de socios.`, enlace: '#/cartera' });
  soc.guardar(); return comp;
}

// ———————————————————————————— pagos de la sociedad ————————————————————————————
/** la sociedad paga directamente a constructora / promotora; si es obra, va ligado a una certificación aprobada */
export function pagarDesdeSociedad(soc, actor, op, { destinatario = 'constructora', concepto = '', importe, certificacion = null, referencia }) {
  listas(soc.E); opReal(soc, op); const c = cfg(soc, op);
  const imp = Math.round(Number(importe) * 100);
  if (!(imp > 0)) fallo(400, 'Importe no válido');
  if (!referencia?.trim()) fallo(400, 'Un pago se vincula a factura y justificante: indica la referencia');
  if (imp > saldo(soc, op)) fallo(409, `Saldo insuficiente en la cuenta de la sociedad (${eur(saldo(soc, op))})`);
  let cert = null;
  if (destinatario === 'constructora') {
    if (!certificacion) fallo(400, 'Un pago a la constructora va ligado a una certificación aprobada');
    cert = soc.E.expedientes[op].certificaciones.find((x) => x.id === certificacion); if (!cert) fallo(404, 'Certificación no encontrada');
    if (cert.estado !== 'aprobada') fallo(409, 'La certificación debe estar aprobada por la promotora');
    if (imp > cert.importe) fallo(409, 'El pago supera el importe certificado');
    avanzarCertificacion(soc, actor, op, cert.id, { estado: 'pagada', referencia });
  }
  const dest = destinatario === 'constructora' ? c.cuentas.constructora.titular : destinatario === 'promotora' ? 'Promotora (gastos propios)' : 'Proveedor';
  const m = movimiento(soc, op, 'salida', concepto || (cert ? `Pago de ${cert.id} (M${cert.mes})` : 'Pago'), imp, { destinatario: dest, referencia, certificacion: cert?.id || null });
  soc.libro.anotar('sociedad.pago', { actor, objeto: m.id, datos: { op, destinatario: dest, importe: imp, certificacion: cert?.id || null, referencia, simulado: true } });
  soc.guardar(); return m;
}

export function cerrarCaptacion(soc, actor, op) {
  listas(soc.E); opReal(soc, op); const c = cfg(soc, op);
  if (soc.E.comisionesDev.some((f) => f.op === op && f.tipo === 'estructuracion')) fallo(409, 'La captación ya está cerrada');
  const comp = soc.E.compromisos.filter((x) => x.op === op && ['garantizado', 'activo'].includes(x.estado)).reduce((a, x) => a + x.importe, 0);
  if (!comp) fallo(409, 'No hay compromisos garantizados');
  const f = devengar(soc, op, 'estructuracion', 'Estructuración al cierre de la captación', comp, Math.round(comp * (c.comisiones.estructuracion / 100)));
  soc.libro.anotar('puente.captacion-cerrada', { actor, objeto: op, datos: { comprometido: comp, comision: f.importe } });
  soc.guardar(); return f;
}

export function configurar(soc, actor, op, { comisiones = {}, garantias = {}, cuentas = {}, servicios = [] }) {
  const c = cfg(soc, op);
  c.servicios ||= SERVICIOS_DEF.map((s) => ({ ...s }));
  for (const x of servicios) { const s = c.servicios.find((y) => y.id === x.id); if (!s) continue; if ('activo' in x) s.activo = !!x.activo; if (['space.med', 'grupo'].includes(x.prestador)) s.prestador = x.prestador; if (Number.isFinite(+x.importe) && +x.importe >= 0 && s.modo !== 'linea') s.importe = +x.importe; if (Number.isFinite(+x.pct) && +x.pct >= 0 && +x.pct <= 100 && s.modo === 'linea') s.pct = +x.pct; }
  for (const [k, v] of Object.entries(comisiones)) if (k in c.comisiones && Number.isFinite(+v) && +v >= 0 && +v <= 50) c.comisiones[k] = +v;
  for (const [k, v] of Object.entries(garantias)) if (k in c.garantias && Number.isFinite(+v) && +v >= 0) c.garantias[k] = +v;
  for (const k of ['sociedad', 'constructora']) if (cuentas[k]) c.cuentas[k] = { ...c.cuentas[k], ...Object.fromEntries(Object.entries(cuentas[k]).map(([a, b]) => [a, String(b).slice(0, 120)])) };
  soc.libro.anotar('puente.configuracion', { actor, objeto: op, datos: { comisiones: c.comisiones, garantias: c.garantias, servicios: c.servicios.map((s) => ({ id: s.id, activo: s.activo, prestador: s.prestador, importe: s.importe, pct: s.pct })) } });
  soc.guardar(); return c;
}
