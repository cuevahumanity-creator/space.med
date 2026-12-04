// space.med · Sesión B · App del inversor de nueva generación (cuenta, mercado, rendimientos, lanzamientos, huchas,
// analítica, favoritos) y entrada sin contraseña con Sign-In with Ethereum (EIP-4361).
//
// Reglas de la casa que se respetan aquí:
//  · DINERO SIMULADO: añadir, retirar y mover dinero solo cambia saldos de demostración (evidencia «simulado»).
//  · La autoinversión de una hucha NUNCA invierte sola: las reglas PROPONEN y el inversor aprueba en la app; la orden pasa por
//    el circuito de siempre (KYC, prueba de conocimientos, avisos ECSP, reflexión de 4 días, firma y libro).
//  · Todo lo que cambia deja asiento en el libro (tipos «app.*» y «acceso.siwe»).
//  · Cada cifra calculada lleva su fuente y su evidencia.
// Estado propio en soc.E.app (se crea solo; no toca lo que ya existe).
import crypto from 'node:crypto';
import os from 'node:os';
import { recuperarDireccion, esDireccion, checksum, mensajeSiwe } from '../../public/comun/cripto/eth.mjs';
import { fallo, ahora, eur, DIA, sha256 } from '../util.mjs';

const ESTADOS_VIVOS = new Set(['viva', 'reflexion']);
const FRECUENCIAS = { semanal: 7, quincenal: 14, mensual: 30 };
const PERIODOS = { '1S': 7, '1M': 30, '3M': 91, '6M': 182, '1A': 365, TODO: null };
export const LIMITES = { ingresoMax: 5000000, retiradaMax: 5000000, huchasMax: 12, pujasMax: 20 };

// ———————————————————————————— espacio propio ————————————————————————————
export function espacioApp(soc) {
  const A = (soc.E.app ||= {});
  A.movs ||= []; A.huchas ||= []; A.pujas ||= []; A.reservas ||= []; A.favoritos ||= {}; A.propuestas ||= []; A.contadores ||= {};
  return A;
}
const sig = (A, k, pref) => `${pref}-${String((A.contadores[k] = (A.contadores[k] || 0) + 1)).padStart(4, '0')}`;
const invDe = (soc, invId) => { const x = soc.inv.get(invId); if (!x) fallo(404, 'Inversor no encontrado'); return x; };
const actorInv = (x) => ({ id: x.id, rol: 'inversor', nombre: x.nombre });
const centimos = (v, { min = 1, max = Infinity, que = 'Importe' } = {}) => {
  const c = Math.round(Number(String(v ?? '').replace(',', '.')) * 100);
  if (!Number.isFinite(c) || c < min * 100) fallo(400, `${que} no válido`);
  if (c > max) fallo(400, `${que}: como mucho ${eur(max)} por operación`);
  return c;
};
function anotarMov(soc, x, { tipo, importe, concepto, ref = null, metodo = null, hucha = null }) {
  const A = espacioApp(soc);
  const m = { id: sig(A, 'mov', 'MOV'), inversor: x.id, tipo, importe, concepto, ref, metodo, hucha, ts: ahora(), evidencia: 'simulado' };
  const a = soc.libro.anotar('app.cuenta.' + tipo, { actor: actorInv(x), objeto: m.id, datos: { importe, concepto, ref, metodo, hucha, simulado: true } });
  m.asiento = a?.n ?? null;
  A.movs.push(m);
  return m;
}

// ———————————————————————————— cuenta: acciones rápidas (simuladas) ————————————————————————————
export function ingresar(soc, invId, { importe, metodo = 'sepa' } = {}) {
  const x = invDe(soc, invId);
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para añadir dinero a tu cuenta.');
  if (!['sepa', 'eurc', 'tarjeta'].includes(metodo)) fallo(400, 'Método no válido (sepa, eurc o tarjeta)');
  if (metodo === 'eurc' && !x.billeteras.some((b) => b.verificada)) fallo(409, 'Para ingresar EURC vincula y verifica antes una billetera.', { accion: 'billetera' });
  const c = centimos(importe, { max: LIMITES.ingresoMax });
  x.saldo = (x.saldo || 0) + c;
  const m = anotarMov(soc, x, { tipo: 'ingreso', importe: c, concepto: { sepa: 'Transferencia SEPA recibida (simulada)', eurc: 'Ingreso EURC desde tu billetera (simulado)', tarjeta: 'Pago con tarjeta (simulado)' }[metodo], metodo });
  // criterio interno de origen de fondos: a partir de 10.000 € se pide justificante (concepto)
  if (c >= 1000000 && !x.origenFondos?.verificado) soc.nuevaAlerta?.('origen-fondos', 'media', x.id, `Ingreso de ${eur(c)} en la cuenta de la app sin justificante de origen de fondos (criterio interno, concepto).`);
  soc.guardar();
  return { movimiento: m, saldo: x.saldo };
}
export function retirar(soc, invId, { importe, destino = 'iban' } = {}) {
  const x = invDe(soc, invId);
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para retirar.');
  const c = centimos(importe, { max: LIMITES.retiradaMax });
  if ((x.saldo || 0) < c) fallo(409, `Saldo insuficiente: tienes ${eur(x.saldo || 0)} disponibles`);
  x.saldo -= c;
  const m = anotarMov(soc, x, { tipo: 'retirada', importe: -c, concepto: destino === 'eurc' ? 'Retirada a tu billetera en EURC (simulada)' : 'Retirada a tu cuenta bancaria (simulada)', metodo: destino });
  soc.guardar();
  return { movimiento: m, saldo: x.saldo };
}

// ———————————————————————————— huchas ————————————————————————————
const huchaDe = (soc, invId, id) => { const h = espacioApp(soc).huchas.find((y) => y.id === id && y.inversor === invId && y.estado !== 'cerrada'); if (!h) fallo(404, 'Hucha no encontrada'); return h; };
function normalizarReglas(r = {}) {
  const auto = !!r.autoinvertir;
  const umbral = auto ? centimos(r.umbral ?? 100, { min: 100, que: 'Umbral' }) : null;
  const riesgoMax = Math.max(1, Math.min(7, Math.round(Number(r.riesgoMax) || 4)));
  const plazoMax = Math.max(3, Math.min(240, Math.round(Number(r.plazoMax) || 24)));
  const porcentaje = Math.max(10, Math.min(100, Math.round(Number(r.porcentaje) || 100)));
  return { autoinvertir: auto, umbral, riesgoMax, plazoMax, porcentaje, soloFavoritos: !!r.soloFavoritos };
}
export function crearHucha(soc, invId, { nombre, objetivo, aportacion, frecuencia = 'mensual', reglas } = {}) {
  const x = invDe(soc, invId); const A = espacioApp(soc);
  if (!nombre || String(nombre).trim().length < 2) fallo(400, 'Pon un nombre a la hucha');
  if (A.huchas.filter((h) => h.inversor === invId && h.estado !== 'cerrada').length >= LIMITES.huchasMax) fallo(409, `Como mucho ${LIMITES.huchasMax} huchas`);
  if (!FRECUENCIAS[frecuencia]) fallo(400, 'Frecuencia: semanal, quincenal o mensual');
  const ap = aportacion ? centimos(aportacion, { que: 'Aportación', max: 1000000 }) : 0;
  const h = { id: sig(A, 'hucha', 'HUC'), inversor: invId, nombre: String(nombre).trim().slice(0, 40), objetivo: objetivo ? centimos(objetivo, { que: 'Objetivo' }) : null,
    saldo: 0, aportacion: ap ? { importe: ap, frecuencia, proxima: new Date(Date.now() + FRECUENCIAS[frecuencia] * DIA).toISOString(), activa: true } : null,
    reglas: normalizarReglas(reglas), creada: ahora(), estado: 'activa', evidencia: 'simulado' };
  A.huchas.push(h);
  soc.libro.anotar('app.hucha.creada', { actor: actorInv(x), objeto: h.id, datos: { nombre: h.nombre, objetivo: h.objetivo, aportacion: h.aportacion, reglas: h.reglas } });
  soc.guardar();
  return h;
}
export function configurarHucha(soc, invId, id, { aportacion, frecuencia, activa, reglas, objetivo, nombre } = {}) {
  const x = invDe(soc, invId); const h = huchaDe(soc, invId, id);
  if (nombre) h.nombre = String(nombre).trim().slice(0, 40);
  if (objetivo !== undefined) h.objetivo = objetivo ? centimos(objetivo, { que: 'Objetivo' }) : null;
  if (aportacion !== undefined || frecuencia || activa !== undefined) {
    const f = frecuencia || h.aportacion?.frecuencia || 'mensual'; if (!FRECUENCIAS[f]) fallo(400, 'Frecuencia no válida');
    const imp = aportacion !== undefined ? (aportacion ? centimos(aportacion, { que: 'Aportación', max: 1000000 }) : 0) : h.aportacion?.importe || 0;
    h.aportacion = imp ? { importe: imp, frecuencia: f, proxima: h.aportacion?.proxima || new Date(Date.now() + FRECUENCIAS[f] * DIA).toISOString(), activa: activa ?? h.aportacion?.activa ?? true } : null;
  }
  if (reglas) h.reglas = normalizarReglas(reglas);
  soc.libro.anotar('app.hucha.configurada', { actor: actorInv(x), objeto: h.id, datos: { aportacion: h.aportacion, reglas: h.reglas, objetivo: h.objetivo } });
  soc.guardar();
  return h;
}
/** mueve dinero de la cuenta a una hucha (+) o de la hucha a la cuenta (−) */
export function moverHucha(soc, invId, id, { importe, sentido = 'a-hucha', concepto } = {}) {
  const x = invDe(soc, invId); const h = huchaDe(soc, invId, id);
  const c = centimos(importe);
  if (sentido === 'a-hucha') {
    if ((x.saldo || 0) < c) fallo(409, `Saldo insuficiente en la cuenta: ${eur(x.saldo || 0)}`);
    x.saldo -= c; h.saldo += c;
    anotarMov(soc, x, { tipo: 'a-hucha', importe: -c, concepto: concepto || `A la hucha «${h.nombre}»`, hucha: h.id });
  } else if (sentido === 'a-cuenta') {
    if (h.saldo < c) fallo(409, `La hucha solo tiene ${eur(h.saldo)}`);
    h.saldo -= c; x.saldo = (x.saldo || 0) + c;
    anotarMov(soc, x, { tipo: 'desde-hucha', importe: c, concepto: concepto || `Desde la hucha «${h.nombre}»`, hucha: h.id });
  } else fallo(400, 'Sentido: a-hucha o a-cuenta');
  const prop = evaluarReglas(soc, h);
  soc.guardar();
  return { hucha: h, saldo: x.saldo, propuesta: prop };
}
export function cerrarHucha(soc, invId, id) {
  const x = invDe(soc, invId); const h = huchaDe(soc, invId, id);
  if (h.saldo > 0) moverHucha(soc, invId, id, { importe: h.saldo / 100, sentido: 'a-cuenta', concepto: `Cierre de la hucha «${h.nombre}»` });
  h.estado = 'cerrada'; h.cerrada = ahora();
  soc.libro.anotar('app.hucha.cerrada', { actor: actorInv(x), objeto: h.id, datos: {} });
  soc.guardar();
  return h;
}

/** productos invertibles hoy (tramos abiertos con hueco), con su ficha de producto */
export function productos(soc) {
  return soc.E.tramos.map((t) => {
    const p = soc.pro.get(t.promo); const s = soc.statsTramo(t);
    const banda = t.riesgo <= 3 ? 'prudente' : t.riesgo <= 5 ? 'equilibrado' : 'dinamico';
    const plazoBanda = t.plazo <= 12 ? 'corto' : t.plazo <= 24 ? 'medio' : 'largo';
    const accion = t.estado === 'abierto' && s.disponible > 0 ? 'invertir' : t.estado === 'estudio' ? 'lanzamiento' : ['cerrado', 'amortizado'].includes(t.estado) ? 'mercado' : 'ver';
    return { id: t.id, codigo: t.codigo, nombre: t.nombre, tipo: t.tipo, garantia: t.garantia, fases: t.fases, color: t.color, estado: t.estado, accion,
      promo: { id: p.id, nombre: p.nombre, lugar: p.lugar, real: !!p.real, perfil: p.perfil },
      retorno: t.retorno.valor, retornoFuente: t.retorno.fuente, retornoEvidencia: t.retorno.evidencia || 'concepto',
      plazo: t.plazo, riesgo: t.riesgo, banda, plazoBanda, minimo: t.minimo, participacion: t.participacion,
      objetivo: t.objetivo, captado: s.captado, disponible: s.disponible, pct: s.pct, inversores: s.inversores,
      evidencia: p.real ? 'validar' : 'simulado', nota: p.real ? 'operación real: captación no abierta' : 'promoción de demostración' };
  });
}
function elegirProducto(soc, h) {
  const favs = new Set(espacioApp(soc).favoritos[h.inversor] || []);
  const cands = productos(soc).filter((p) => p.accion === 'invertir' && p.riesgo <= h.reglas.riesgoMax && p.plazo <= h.reglas.plazoMax && (!h.reglas.soloFavoritos || favs.has(p.id) || favs.has(p.promo.id)));
  // mejor retorno ajustado por riesgo (retorno / riesgo), desempate por plazo corto
  return cands.sort((a, b) => b.retorno / b.riesgo - a.retorno / a.riesgo || a.plazo - b.plazo)[0] || null;
}
/** las reglas PROPONEN una inversión cuando la hucha llega al umbral; la persona la aprueba (o la descarta) en la app */
export function evaluarReglas(soc, h) {
  const A = espacioApp(soc);
  if (!h.reglas?.autoinvertir || h.estado !== 'activa' || h.saldo < h.reglas.umbral) return null;
  if (A.propuestas.some((p) => p.hucha === h.id && p.estado === 'pendiente')) return null;
  const prod = elegirProducto(soc, h);
  const importe = Math.floor((h.saldo * h.reglas.porcentaje) / 100 / 100) * 100;
  const base = { id: sig(A, 'auto', 'AUT'), inversor: h.inversor, hucha: h.id, creada: ahora(), estado: 'pendiente', propone: 'reglas de la hucha',
    motivo: `La hucha «${h.nombre}» llega a ${eur(h.saldo)} (umbral ${eur(h.reglas.umbral)}). Reglas: riesgo ≤ ${h.reglas.riesgoMax}/7, plazo ≤ ${h.reglas.plazoMax} meses${h.reglas.soloFavoritos ? ', solo favoritos' : ''}.` };
  let p;
  if (!prod || importe < (prod?.minimo || 0)) {
    p = { ...base, estado: 'sin-producto', texto: prod ? `El importe (${eur(importe)}) no llega al mínimo de ${prod.nombre} (${eur(prod.minimo)}).` : 'Ningún tramo abierto cumple tus reglas ahora mismo. El dinero sigue en la hucha.' };
    if (A.propuestas.some((y) => y.hucha === h.id && y.estado === 'sin-producto' && Date.now() - Date.parse(y.creada) < DIA)) return null;
  } else {
    p = { ...base, tramo: prod.id, promo: prod.promo.id, importe: Math.min(importe, prod.disponible), texto: `Invertir ${eur(Math.min(importe, prod.disponible))} en ${prod.promo.nombre} · ${prod.nombre} (${prod.retorno} % objetivo, ${prod.plazo} meses, riesgo ${prod.riesgo}/7).`,
      fuente: 'reglas de la hucha sobre los tramos abiertos (retorno ÷ riesgo)', evidencia: 'concepto' };
  }
  A.propuestas.push(p);
  soc.libro.anotar('app.autoinversion.propuesta', { actor: { id: 'reglas', rol: 'sistema', nombre: 'Reglas de la hucha (propone)' }, objeto: p.id, datos: { hucha: h.id, inversor: h.inversor, tramo: p.tramo || null, importe: p.importe || null, estado: p.estado } });
  if (p.estado === 'pendiente') soc.notificar?.([h.inversor], { tipo: 'orden', titulo: 'Tu hucha propone invertir', texto: p.texto + ' Tú decides: apruébala o descártala.', enlace: '#/huchas/' + h.id });
  return p;
}
/** el inversor acepta la propuesta: el dinero vuelve de la hucha a la cuenta y se PREPARA una orden con pago «saldo».
 *  La orden sigue el circuito normal (avisos ECSP, firma, reflexión). Si no se firma, el inversor puede devolverlo a la hucha. */
export function aceptarPropuesta(soc, invId, id) {
  const A = espacioApp(soc); const x = invDe(soc, invId);
  const p = A.propuestas.find((y) => y.id === id && y.inversor === invId); if (!p) fallo(404, 'Propuesta no encontrada');
  if (p.estado !== 'pendiente') fallo(409, 'La propuesta ya no está pendiente');
  const h = huchaDe(soc, invId, p.hucha);
  if (h.saldo < p.importe) { p.estado = 'caducada'; soc.guardar(); fallo(409, 'La hucha ya no tiene ese importe'); }
  const t = soc.tra.get(p.tramo);
  if (!t || t.estado !== 'abierto') { p.estado = 'caducada'; soc.guardar(); fallo(409, 'El tramo ya no está abierto'); }
  // valida antes de mover nada (KYC, prueba, límites) preparando la orden con el saldo que habrá
  h.saldo -= p.importe; x.saldo = (x.saldo || 0) + p.importe;
  let orden;
  try { orden = soc.prepararOrden(invId, { modalidad: 'tramo', tramo: p.tramo, importe: p.importe / 100, metodo: 'saldo' }); }
  catch (e) { h.saldo += p.importe; x.saldo -= p.importe; throw e; }
  anotarMov(soc, x, { tipo: 'desde-hucha', importe: p.importe, concepto: `Autoinversión aprobada desde «${h.nombre}» → orden ${orden.id}`, hucha: h.id, ref: orden.id });
  p.estado = 'aceptada'; p.orden = orden.id; p.aceptada = ahora();
  soc.libro.anotar('app.autoinversion.aceptada', { actor: actorInv(x), objeto: p.id, datos: { orden: orden.id, tramo: p.tramo, importe: p.importe } });
  soc.guardar();
  return { propuesta: p, orden };
}
export function descartarPropuesta(soc, invId, id) {
  const A = espacioApp(soc); const x = invDe(soc, invId);
  const p = A.propuestas.find((y) => y.id === id && y.inversor === invId); if (!p) fallo(404, 'Propuesta no encontrada');
  if (!['pendiente', 'sin-producto'].includes(p.estado)) fallo(409, 'La propuesta ya no está pendiente');
  p.estado = 'descartada'; p.descartada = ahora();
  soc.libro.anotar('app.autoinversion.descartada', { actor: actorInv(x), objeto: p.id, datos: {} });
  soc.guardar();
  return p;
}
/** aportaciones periódicas vencidas (la instrucción permanente la dio el inversor al crear la hucha) */
export function procesarHuchas(soc, ya = Date.now(), { forzar = null } = {}) {
  const A = espacioApp(soc); let n = 0;
  for (const h of A.huchas.filter((y) => y.estado === 'activa' && y.aportacion?.activa && (forzar ? y.id === forzar : Date.parse(y.aportacion.proxima) <= ya))) {
    const x = soc.inv.get(h.inversor); if (!x) continue;
    const imp = h.aportacion.importe;
    if ((x.saldo || 0) >= imp) {
      x.saldo -= imp; h.saldo += imp; n++;
      anotarMov(soc, x, { tipo: 'a-hucha', importe: -imp, concepto: `Aportación ${h.aportacion.frecuencia} a «${h.nombre}»`, hucha: h.id });
      h.ultimaAportacion = ahora();
    } else {
      h.ultimoFallo = ahora();
      soc.notificar?.([h.inversor], { tipo: 'orden', titulo: 'Aportación no realizada', texto: `No había saldo para aportar ${eur(imp)} a «${h.nombre}». Añade dinero a tu cuenta.`, enlace: '#/huchas/' + h.id });
      soc.libro.anotar('app.hucha.aportacion-fallida', { actor: { id: 'reglas', rol: 'sistema', nombre: 'Aportaciones periódicas' }, objeto: h.id, datos: { importe: imp, saldo: x.saldo || 0 } });
    }
    if (!forzar || Date.parse(h.aportacion.proxima) <= ya) h.aportacion.proxima = new Date(Math.max(ya, Date.parse(h.aportacion.proxima)) + FRECUENCIAS[h.aportacion.frecuencia] * DIA).toISOString();
    evaluarReglas(soc, h);
  }
  if (n || forzar) soc.guardar();
  return n;
}
export function huchasDe(soc, invId) {
  const A = espacioApp(soc);
  return { huchas: A.huchas.filter((h) => h.inversor === invId && h.estado !== 'cerrada').map((h) => ({ ...h, propuestas: A.propuestas.filter((p) => p.hucha === h.id).slice(-5).reverse(),
    movimientos: A.movs.filter((m) => m.hucha === h.id).slice(-12).reverse() })),
    propuestas: A.propuestas.filter((p) => p.inversor === invId && p.estado === 'pendiente') };
}

// ———————————————————————————— favoritos ————————————————————————————
export function alternarFavorito(soc, invId, ref) {
  const x = invDe(soc, invId); const A = espacioApp(soc);
  if (!soc.tra.get(ref) && !soc.pro.get(ref)) fallo(404, 'Solo se pueden marcar tramos o promociones');
  const l = (A.favoritos[invId] ||= []);
  const i = l.indexOf(ref); const ahoraFav = i < 0;
  if (ahoraFav) l.push(ref); else l.splice(i, 1);
  soc.libro.anotar('app.favorito', { actor: actorInv(x), objeto: ref, datos: { favorito: ahoraFav } });
  soc.guardar();
  return { ref, favorito: ahoraFav, favoritos: l.slice() };
}
export function favoritosDe(soc, invId) {
  const l = espacioApp(soc).favoritos[invId] || [];
  const prods = productos(soc);
  return l.map((ref) => { const t = prods.find((p) => p.id === ref); if (t) return { ref, tipo: 'tramo', producto: t, precio: ultimoPrecio(soc, ref) }; const p = soc.pro.get(ref); return p ? { ref, tipo: 'promocion', nombre: p.nombre, lugar: p.lugar, real: !!p.real } : null; }).filter(Boolean);
}

// ———————————————————————————— mercado: libro de órdenes sobre el secundario ————————————————————————————
function operacionesTramo(soc, tid) { return (soc.E.secundario || []).filter((o) => o.tramo === tid && o.estado === 'vendida').sort((a, b) => String(a.vendidaEn).localeCompare(String(b.vendidaEn))); }
export function ultimoPrecio(soc, tid) { const l = operacionesTramo(soc, tid); return l.length ? l.at(-1).precioPct : 100; }
function nivelesOrden(lista, lado) {
  const m = new Map();
  for (const o of lista) { const k = o.precioPct; const v = m.get(k) || { precioPct: k, participaciones: 0, ordenes: 0 }; v.participaciones += o.participaciones; v.ordenes++; m.set(k, v); }
  const l = [...m.values()].sort((a, b) => (lado === 'venta' ? a.precioPct - b.precioPct : b.precioPct - a.precioPct));
  let ac = 0; for (const n of l) { ac += n.participaciones; n.acumulado = ac; }
  return l;
}
export function libroOrdenes(soc, tid, invId = null) {
  const t = soc.tra.get(tid); if (!t) fallo(404, 'Tramo no encontrado');
  const p = soc.pro.get(t.promo);
  const ventas = (soc.E.secundario || []).filter((o) => o.tramo === tid && o.estado === 'abierta');
  const compras = espacioApp(soc).pujas.filter((b) => b.tramo === tid && b.estado === 'abierta');
  const ops = operacionesTramo(soc, tid);
  const desde = soc.E.posiciones.filter((x) => x.tramo === tid).map((x) => x.desde).sort()[0] || t.abierto || ahora();
  const serie = [[desde, 100], ...ops.map((o) => [o.vendidaEn, o.precioPct])];
  const ult = serie.at(-1)[1], ant = serie.length > 1 ? serie.at(-2)[1] : 100;
  serie.push([ahora(), ult]); // el precio vigente hasta hoy (sin operaciones nuevas, se mantiene el último)
  const hace30 = Date.now() - 30 * DIA;
  const mias = invId ? soc.E.posiciones.filter((x) => x.inversor === invId && x.tramo === tid && x.estado === 'viva').map((x) => ({ id: x.id, participaciones: x.participaciones,
    ofrecidas: ventas.filter((o) => o.posicion === x.id).reduce((a, o) => a + o.participaciones, 0), importe: x.importe })) : [];
  return {
    tramo: { id: t.id, codigo: t.codigo, nombre: t.nombre, retorno: t.retorno.valor, plazo: t.plazo, riesgo: t.riesgo, participacion: t.participacion, estado: t.estado, color: t.color },
    promo: { id: p.id, nombre: p.nombre, lugar: p.lugar, real: !!p.real },
    precio: ult, variacion: ant ? (ult - ant) / ant : 0, mejorVenta: ventas.length ? Math.min(...ventas.map((o) => o.precioPct)) : null, mejorCompra: compras.length ? Math.max(...compras.map((b) => b.precioPct)) : null,
    volumen30d: ops.filter((o) => Date.parse(o.vendidaEn) > hace30).reduce((a, o) => a + o.precio, 0), operaciones: ops.length,
    profundidad: { ventas: nivelesOrden(ventas, 'venta'), compras: nivelesOrden(compras, 'compra') },
    ofertas: ventas.map((o) => ({ id: o.id, participaciones: o.participaciones, precioPct: o.precioPct, precio: o.precio, mia: o.vendedor === invId, ts: o.ts })).sort((a, b) => a.precioPct - b.precioPct),
    pujas: compras.map((b) => ({ id: b.id, participaciones: b.participaciones, precioPct: b.precioPct, importe: Math.round((b.participaciones * t.participacion * b.precioPct) / 100), mia: b.inversor === invId, ts: b.ts })).sort((a, b) => b.precioPct - a.precioPct),
    serie, ultimas: ops.slice(-12).reverse().map((o) => ({ id: o.id, ts: o.vendidaEn, participaciones: o.participaciones, precioPct: o.precioPct, precio: o.precio })),
    mias, fuente: 'mercado secundario de space.med (transmisión real en el libro, pago simulado)', evidencia: 'simulado'
  };
}
export function mercado(soc, invId = null) {
  const favs = new Set(espacioApp(soc).favoritos[invId] || []);
  const ids = new Set([...(soc.E.secundario || []).map((o) => o.tramo), ...espacioApp(soc).pujas.filter((b) => b.estado === 'abierta').map((b) => b.tramo),
    ...soc.E.tramos.filter((t) => ['cerrado', 'amortizado', 'abierto'].includes(t.estado) && !soc.pro.get(t.promo).real).map((t) => t.id)]);
  return [...ids].map((id) => { const l = libroOrdenes(soc, id, invId); const { profundidad, ofertas, pujas, serie, ultimas, mias, ...r } = l;
    return { ...r, favorito: favs.has(id), ofertasAbiertas: ofertas.length, pujasAbiertas: pujas.length, mini: serie.slice(-20).map((s) => s[1]), mio: mias.length > 0 }; })
    .sort((a, b) => b.favorito - a.favorito || (b.ofertasAbiertas + b.pujasAbiertas) - (a.ofertasAbiertas + a.pujasAbiertas) || b.operaciones - a.operaciones);
}
/** orden de compra limitada (puja). Si ya hay ofertas de venta a ese precio o mejor que caben enteras, se casan al momento. */
export function pujar(soc, invId, tid, { participaciones, precioPct, consentimiento = [] } = {}, { comprarOferta } = {}) {
  const x = invDe(soc, invId); const t = soc.tra.get(tid); if (!t) fallo(404, 'Tramo no encontrado');
  if (soc.pro.get(t.promo).real) fallo(409, 'Las operaciones reales no tienen mercado secundario todavía');
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado');
  if (x.tipo === 'minorista' && !x.test?.superado) fallo(403, 'Supera antes la prueba de conocimientos', { accion: 'test' });
  if (!consentimiento.includes('mercado')) fallo(412, 'Confirma que entiendes que la orden se ejecuta sola si alguien vende a tu precio', { accion: 'consentimiento' });
  const n = Math.floor(Number(participaciones)); if (!(n >= 1 && n <= 100000)) fallo(400, 'Participaciones no válidas');
  const pct = Math.round(Number(precioPct) * 10) / 10; if (!(pct >= 50 && pct <= 150)) fallo(400, 'El precio debe estar entre el 50 % y el 150 % del nominal');
  const A = espacioApp(soc);
  if (A.pujas.filter((b) => b.inversor === invId && b.estado === 'abierta').length >= LIMITES.pujasMax) fallo(409, `Como mucho ${LIMITES.pujasMax} órdenes de compra abiertas`);
  const b = { id: sig(A, 'puja', 'PUJ'), inversor: invId, tramo: tid, participaciones: n, inicial: n, precioPct: pct, estado: 'abierta', ts: ahora(), consentimiento, ejecuciones: [] };
  A.pujas.push(b);
  soc.libro.anotar('app.mercado.puja', { actor: actorInv(x), objeto: b.id, datos: { tramo: tid, participaciones: n, precioPct: pct, simulado: true } });
  // casar con ofertas de venta existentes (más baratas primero), solo las que caben enteras
  if (comprarOferta) for (const o of (soc.E.secundario || []).filter((y) => y.tramo === tid && y.estado === 'abierta' && y.vendedor !== invId && y.precioPct <= pct).sort((a, c) => a.precioPct - c.precioPct)) {
    if (o.participaciones > b.participaciones) continue;
    try { comprarOferta(soc, invId, o.id); b.participaciones -= o.participaciones; b.ejecuciones.push({ oferta: o.id, participaciones: o.participaciones, precioPct: o.precioPct, ts: ahora() });
      soc.libro.anotar('app.mercado.casada', { actor: actorInv(x), objeto: b.id, datos: { oferta: o.id, participaciones: o.participaciones, precioPct: o.precioPct } }); } catch { /* la oferta ya no es válida: se ignora */ }
    if (!b.participaciones) break;
  }
  if (!b.participaciones) b.estado = 'ejecutada';
  soc.guardar();
  return b;
}
export function retirarPuja(soc, invId, id) {
  const x = invDe(soc, invId); const b = espacioApp(soc).pujas.find((y) => y.id === id && y.inversor === invId); if (!b) fallo(404, 'Orden no encontrada');
  if (b.estado !== 'abierta') fallo(409, 'La orden ya no está abierta');
  b.estado = 'retirada'; b.retirada = ahora();
  soc.libro.anotar('app.mercado.puja-retirada', { actor: actorInv(x), objeto: b.id, datos: {} });
  soc.guardar(); return b;
}
/** un titular vende a una puja: se crea su oferta al precio de la puja y la compra el pujador (transmisión real en el libro) */
export function venderAPuja(soc, invId, id, { posicion, participaciones } = {}, { crearOferta, comprarOferta, cancelarOferta }) {
  const x = invDe(soc, invId); const A = espacioApp(soc);
  const b = A.pujas.find((y) => y.id === id); if (!b || b.estado !== 'abierta') fallo(404, 'Orden de compra no disponible');
  if (b.inversor === invId) fallo(409, 'No puedes venderte a ti mismo');
  const comprador = soc.inv.get(b.inversor);
  if (comprador.kyc.estado !== 'verificado' || (comprador.tipo === 'minorista' && !comprador.test?.superado)) { b.estado = 'caducada'; soc.guardar(); fallo(409, 'El comprador ya no cumple los requisitos: su orden se ha cancelado'); }
  const pos = soc.E.posiciones.find((p) => p.id === posicion && p.inversor === invId && p.tramo === b.tramo);
  if (!pos) fallo(404, 'No tienes esa posición en este tramo');
  const n = Math.min(b.participaciones, Math.floor(Number(participaciones) || b.participaciones));
  const o = crearOferta(soc, invId, { posicion, participaciones: n, precioPct: b.precioPct });
  let r;
  try { r = comprarOferta(soc, b.inversor, o.id); } catch (e) { try { cancelarOferta(soc, invId, o.id); } catch {} throw e; }
  b.participaciones -= n; b.ejecuciones.push({ oferta: o.id, participaciones: n, precioPct: b.precioPct, ts: ahora(), vendedor: invId });
  if (!b.participaciones) b.estado = 'ejecutada';
  soc.libro.anotar('app.mercado.casada', { actor: actorInv(x), objeto: b.id, datos: { oferta: o.id, participaciones: n, precioPct: b.precioPct, vendedor: invId, comprador: b.inversor } });
  soc.notificar?.([b.inversor], { tipo: 'secundario', titulo: 'Tu orden de compra se ha ejecutado', texto: `${n} participaciones de ${soc.tra.get(b.tramo).nombre} al ${b.precioPct} % (pago simulado).`, enlace: '#/mercado/' + b.tramo });
  soc.guardar();
  return { puja: b, oferta: r.oferta, posicion: r.posicion };
}

// ———————————————————————————— lanzamientos (próximas operaciones, acceso anticipado) ————————————————————————————
export function lanzamientos(soc, invId, { tieneAgente = () => false, novedadesPara = null } = {}) {
  const anticipado = !!tieneAgente(soc, invId);
  const A = espacioApp(soc);
  const reservas = A.reservas.filter((r) => r.estado === 'activa');
  const propias = (ref) => reservas.find((r) => r.ref === ref && r.inversor === invId) || null;
  const ops = soc.E.promociones.filter((p) => p.real || ['captando', 'estudio', 'diseno'].includes(p.perfil)).map((p) => {
    const trs = soc.E.tramos.filter((t) => t.promo === p.id);
    const prox = trs.filter((t) => ['estudio', 'proximo', 'pendiente'].includes(t.estado));
    const abiertos = trs.filter((t) => t.estado === 'abierto');
    if (!prox.length && !abiertos.length) return null;
    const lista = reservas.filter((r) => r.ref === p.id).sort((a, b) => a.ts.localeCompare(b.ts));
    const mia = propias(p.id);
    return { id: p.id, nombre: p.nombre, lugar: p.lugar, real: !!p.real, perfil: p.perfil, imagen: p.imagenes?.portada || null, lema: p.lema,
      estado: abiertos.length ? 'abierta' : 'proximamente',
      tramos: [...abiertos, ...prox].map((t) => ({ id: t.id, codigo: t.codigo, nombre: t.nombre, retorno: t.retorno.valor, plazo: t.plazo, riesgo: t.riesgo, objetivo: t.objetivo, estado: t.estado })),
      objetivo: trs.reduce((a, t) => a + t.objetivo, 0), reservas: lista.length, reservado: lista.reduce((a, r) => a + r.importe, 0),
      miReserva: mia ? { ...mia, puesto: lista.findIndex((r) => r.id === mia.id) + 1 } : null,
      anticipado: prox.length > 0 && anticipado, evidencia: p.real ? 'validar' : 'simulado',
      nota: p.real ? 'Operación real en estudio: la reserva es una indicación no vinculante, sin pedir ni recibir fondos.' : 'Demostración.' };
  }).filter(Boolean).sort((a, b) => (a.estado === 'proximamente') - (b.estado === 'proximamente') || b.real - a.real);
  let novedades = [];
  if (novedadesPara) { try { novedades = novedadesPara(soc, invId, { anticipado }).novedades.filter((n) => ['lanzamiento', 'operacion'].includes(n.tipo)); } catch { novedades = []; } }
  return { anticipado, ventanaHoras: 48, operaciones: ops, novedades,
    regla: 'Acceso anticipado: quien tiene un agente conectado (token MCP activo) ve los lanzamientos y reserva plaza antes de que se publiquen para todos.' };
}
export function reservar(soc, invId, ref, { importe, consentimiento = [] } = {}, { tieneAgente = () => false } = {}) {
  const x = invDe(soc, invId); const A = espacioApp(soc);
  const p = soc.pro.get(ref); if (!p) fallo(404, 'Lanzamiento no encontrado');
  const trs = soc.E.tramos.filter((t) => t.promo === ref);
  if (!trs.some((t) => ['estudio', 'proximo', 'pendiente'].includes(t.estado))) fallo(409, 'Este lanzamiento ya está abierto: invierte directamente');
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para reservar plaza');
  if (!consentimiento.includes('no-vinculante')) fallo(412, 'Confirma que la reserva no es vinculante y que no se pide ni se recibe dinero', { accion: 'consentimiento' });
  if (A.reservas.some((r) => r.ref === ref && r.inversor === invId && r.estado === 'activa')) fallo(409, 'Ya tienes plaza reservada');
  const c = centimos(importe, { min: 100, que: 'Importe orientativo', max: 100000000 });
  const r = { id: sig(A, 'res', 'RES'), inversor: invId, ref, importe: c, ts: ahora(), estado: 'activa', anticipado: !!tieneAgente(soc, invId), vinculante: false };
  A.reservas.push(r);
  soc.libro.anotar('app.lanzamiento.reserva', { actor: actorInv(x), objeto: r.id, datos: { ref, importe: c, anticipado: r.anticipado, vinculante: false } });
  soc.guardar();
  return r;
}
export function anularReserva(soc, invId, id) {
  const x = invDe(soc, invId); const r = espacioApp(soc).reservas.find((y) => y.id === id && y.inversor === invId); if (!r || r.estado !== 'activa') fallo(404, 'Reserva no encontrada');
  r.estado = 'anulada'; r.anulada = ahora();
  soc.libro.anotar('app.lanzamiento.reserva-anulada', { actor: actorInv(x), objeto: r.id, datos: {} });
  soc.guardar(); return r;
}

// ———————————————————————————— cuenta: movimientos unificados ————————————————————————————
export function movimientos(soc, invId, { tipo = null, limite = 300 } = {}) {
  invDe(soc, invId); const E = soc.E; const l = [];
  const nombreTramo = (tid) => { const t = soc.tra.get(tid); const p = t && soc.pro.get(t.promo); return t ? `${p?.nombre} · ${t.nombre}` : tid; };
  for (const o of E.ordenes.filter((y) => y.inversor === invId && y.estado !== 'preparada')) {
    const pn = soc.pro.get(o.promo)?.nombre || o.promo;
    l.push({ id: o.id, ts: o.firmada || o.creada, tipo: 'orden', titulo: `Orden ${o.modalidad === 'completa' ? 'promoción completa' : 'de inversión'} · ${pn}`, detalle: `${o.reparto.map((r) => nombreTramo(r.tramo)).join(', ')} · pago ${o.metodo}`,
      importe: -o.importe, estado: o.estado, ref: o.id, asiento: o.asiento ?? null, enlace: '#/perfil', fuente: 'órdenes firmadas en space.med', evidencia: 'simulado' });
    if (o.estado === 'revocada') l.push({ id: o.id + '-R', ts: o.revocadaEn || o.firmada || o.creada, tipo: 'orden', titulo: `Devolución por revocación · ${pn}`, detalle: 'Derecho de reflexión (ECSP art. 22)', importe: o.importe, estado: 'devuelta', ref: o.id, fuente: 'órdenes', evidencia: 'simulado' });
  }
  const mias = new Map(E.posiciones.filter((p) => p.inversor === invId).map((p) => [p.id, p]));
  for (const d of E.distribuciones.filter((y) => y.estado === 'pagada')) {
    const imp = Object.entries(d.porPosicion || {}).filter(([pid]) => mias.has(pid)).reduce((a, [, v]) => a + v, 0);
    if (imp > 0) l.push({ id: d.id, ts: d.pagadaEn || d.ts, tipo: 'renta', titulo: `Renta · ${nombreTramo(d.tramo)}`, detalle: `Periodo ${d.periodo}`, importe: imp, estado: 'cobrada', ref: d.id, fuente: d.fuente, evidencia: d.evidencia || 'simulado' });
  }
  for (const c of (E.compromisos || []).filter((y) => y.inversor === invId && !['preparado', 'anulado'].includes(y.estado))) {
    const pn = soc.pro.get(c.op)?.nombre || c.op;
    l.push({ id: c.id, ts: c.firmado || c.creado, tipo: 'compromiso', titulo: `Compromiso firmado · ${pn}`, detalle: `Garantía ${c.garantia.tipo} (${c.garantia.estado}) · desembolsado ${eur(c.desembolsado || 0)}`, importe: 0, comprometido: c.importe, estado: c.estado, ref: c.id, enlace: '#/op/' + c.op, fuente: 'puente de fondos', evidencia: 'simulado' });
    if (c.garantia.tipo !== 'aval' && ['declarada', 'constituida'].includes(c.garantia.estado)) l.push({ id: c.id + '-G', ts: c.garantia.conciliada?.ts || c.garantia.declarada?.ts || c.firmado || c.creado, tipo: 'compromiso', titulo: `Garantía ${c.garantia.tipo === 'senal' ? 'señal' : 'desembolso total'} · ${pn}`, detalle: `A la cuenta de la sociedad del proyecto · ${c.garantia.estado}`, importe: -c.garantia.importe, estado: c.garantia.estado, ref: c.id, fuente: 'puente de fondos', evidencia: 'simulado' });
  }
  for (const ll of (E.llamadas || [])) for (const pt of ll.partes.filter((y) => y.inversor === invId)) {
    l.push({ id: ll.id + '-' + pt.compromiso, ts: pt.conciliada?.ts || pt.declarada?.ts || ll.emitida, tipo: 'llamada', titulo: `Llamada de capital · ${soc.pro.get(ll.op)?.nombre || ll.op}`, detalle: `${ll.nombre} (${ll.pct} %) · señal aplicada ${eur(pt.senalAplicada)} · ref. ${pt.referencia}`, importe: -pt.aPagar, estado: pt.estado, vence: ll.vence, ref: ll.id, enlace: '#/op/' + ll.op, fuente: 'puente de fondos', evidencia: 'simulado' });
  }
  // comisiones de space.med que paga la sociedad del proyecto: tu parte proporcional (informativa, reduce tu beneficio)
  const compsPorOp = {};
  for (const c of (E.compromisos || []).filter((y) => ['firmado', 'garantizado', 'activo', 'cumplido'].includes(y.estado))) { (compsPorOp[c.op] ||= { total: 0, mio: 0 }); compsPorOp[c.op].total += c.importe; if (c.inversor === invId) compsPorOp[c.op].mio += c.importe; }
  for (const f of (E.comisionesDev || [])) {
    const k = compsPorOp[f.op]; if (!k?.mio) continue;
    const parte = Math.round((f.importe * k.mio) / k.total);
    l.push({ id: f.id, ts: f.ts, tipo: 'comision', titulo: `Comisión space.med · ${f.concepto || f.tipo}`, detalle: `La paga la sociedad del proyecto ${soc.pro.get(f.op)?.nombre || f.op}: tu parte proporcional (${Math.round((k.mio / k.total) * 100)} %)`, importe: -parte, informativo: true, estado: 'devengada', ref: f.id, fuente: 'comisiones del puente (configurables)', evidencia: 'concepto' });
  }
  for (const o of (E.secundario || []).filter((y) => y.estado === 'vendida' && (y.comprador === invId || y.vendedor === invId))) {
    const compra = o.comprador === invId;
    l.push({ id: o.id, ts: o.vendidaEn, tipo: 'mercado', titulo: `${compra ? 'Compra' : 'Venta'} en el mercado · ${nombreTramo(o.tramo)}`, detalle: `${o.participaciones} participaciones al ${o.precioPct} % del nominal`, importe: compra ? -o.precio : o.precio, estado: 'liquidada', ref: o.id, enlace: '#/mercado/' + o.tramo, fuente: 'mercado secundario', evidencia: 'simulado' });
  }
  for (const m of espacioApp(soc).movs.filter((y) => y.inversor === invId)) l.push({ id: m.id, ts: m.ts, tipo: 'cuenta', subtipo: m.tipo, titulo: m.concepto, detalle: m.hucha ? 'Hucha ' + m.hucha : m.metodo ? 'Método ' + m.metodo : '', importe: m.importe, estado: 'hecho', ref: m.ref || m.id, asiento: m.asiento, fuente: 'cuenta de la app', evidencia: 'simulado' });
  const out = l.filter((m) => !tipo || m.tipo === tipo).sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
  const resumen = {}; for (const m of l) { const r = (resumen[m.tipo] ||= { n: 0, entradas: 0, salidas: 0 }); r.n++; if (!m.informativo) { if (m.importe > 0) r.entradas += m.importe; else r.salidas += -m.importe; } }
  return { movimientos: out.slice(0, limite), total: out.length, resumen, nota: 'Dinero simulado. Las comisiones que paga la sociedad del proyecto son informativas: no salen de tu cuenta, reducen tu beneficio.' };
}

// ———————————————————————————— inicio: saldo total y gráfico por periodos ————————————————————————————
function valorEn(soc, pos, ms) {
  const t = soc.tra.get(pos.tramo);
  const ini = Date.parse(pos.adquirida || pos.desde); if (ms < ini) return 0;
  if (pos.estado === 'transmitida' && pos.transmitidaEn && ms > Date.parse(pos.transmitidaEn)) return 0;
  if (pos.estado === 'amortizada' && pos.amortizadaEn && ms > Date.parse(pos.amortizadaEn)) return 0;
  if (pos.estado === 'revocada') return 0;
  const anos = Math.max(0, Math.min((ms - Date.parse(pos.desde)) / (365 * DIA), t.plazo / 12));
  return pos.importe + (pos.estado === 'reflexion' ? 0 : Math.round(pos.importe * (t.retorno.valor / 100) * anos));
}
export function resumen(soc, invId, { periodo = '3M', ya = Date.now() } = {}) {
  const x = invDe(soc, invId);
  const cart = soc.cartera(invId); const A = espacioApp(soc);
  const huchas = A.huchas.filter((h) => h.inversor === invId && h.estado !== 'cerrada').reduce((a, h) => a + h.saldo, 0);
  const pos = soc.E.posiciones.filter((p) => p.inversor === invId);
  const dias = PERIODOS[periodo] === undefined ? 91 : PERIODOS[periodo];
  const primero = pos.map((p) => Date.parse(p.adquirida || p.desde)).sort((a, b) => a - b)[0] ?? ya - 30 * DIA;
  const desde = dias ? ya - dias * DIA : Math.min(primero, ya - 7 * DIA);
  const N = 60, paso = (ya - desde) / (N - 1);
  // efectivo (cuenta + huchas) hacia atrás a partir de los movimientos de la app; antes de la app se asume el saldo inicial
  // efectivo = cuenta + huchas: entran/salen los ingresos y retiradas, y salen las órdenes pagadas con saldo (vuelven si se revocan)
  const externos = A.movs.filter((m) => m.inversor === invId && (m.tipo === 'ingreso' || m.tipo === 'retirada')).map((m) => [Date.parse(m.ts), m.importe]);
  const ordSaldo = soc.E.ordenes.filter((o) => o.inversor === invId && o.metodo === 'saldo' && o.firmada);
  const movs = [...externos, ...ordSaldo.map((o) => [Date.parse(o.firmada), -o.importe]), ...ordSaldo.filter((o) => o.revocadaEn).map((o) => [Date.parse(o.revocadaEn), o.importe])];
  const metodoDe = new Map(soc.E.ordenes.filter((o) => o.inversor === invId).map((o) => [o.id, o.metodo]));
  const efectivoAhora = (x.saldo || 0) + huchas;
  const efectivoEn = (ms) => efectivoAhora - movs.filter(([t]) => t > ms).reduce((a, [, v]) => a + v, 0);
  const serie = Array.from({ length: N }, (_, i) => { const ms = Math.round(desde + i * paso); return [new Date(ms).toISOString(), pos.reduce((a, p) => a + valorEn(soc, p, ms), 0) + Math.max(0, efectivoEn(ms))]; });
  const total = cart.total + efectivoAhora;
  serie[N - 1][1] = total;
  const inicio = serie[0][1];
  // dinero nuevo del periodo: ingresos − retiradas + posiciones nuevas pagadas desde fuera (no con el saldo, que ya estaba dentro)
  const aportado = externos.filter(([t]) => t > desde).reduce((a, [, v]) => a + v, 0)
    + pos.filter((p) => Date.parse(p.adquirida || p.desde) > desde && ESTADOS_VIVOS.has(p.estado) && (p.adquirida || metodoDe.get(p.orden) !== 'saldo')).reduce((a, p) => a + p.importe, 0);
  // rendimiento del periodo: lo que ha crecido el saldo SIN contar el dinero nuevo que entró (ingresos e inversiones nuevas)
  const variacion = total - inicio - aportado, base = inicio + Math.max(0, aportado);
  return { total, invertido: cart.invertido, devengado: cart.devengado, distribuido: cart.distribuido, cuenta: x.saldo || 0, huchas, posiciones: cart.posiciones.filter((p) => ESTADOS_VIVOS.has(p.estado)).length,
    periodo, desde: new Date(desde).toISOString(), serie, variacion, variacionPct: base ? variacion / base : 0, aportadoPeriodo: aportado, inicioPeriodo: inicio,
    fuente: 'valor de cada posición = importe + interés devengado al retorno objetivo (no realizado) + efectivo de la cuenta y las huchas', evidencia: 'simulado',
    aviso: 'Valoración orientativa: el retorno objetivo no está garantizado y el valor real depende de la obra y de la venta.' };
}

// ———————————————————————————— analítica ————————————————————————————
const REGION = (lugar = '') => { const l = lugar.toLowerCase(); if (/mallorca|menorca|ibiza|balear/.test(l)) return 'Illes Balears'; if (/alicante|val[eè]ncia|castell/.test(l)) return 'Comunitat Valenciana'; if (/tarragona|barcelona|girona|lleida/.test(l)) return 'Catalunya'; return lugar.split('·').pop().trim() || 'Otra'; };
export function analitica(soc, invId) {
  invDe(soc, invId);
  const c = soc.cartera(invId); const vivas = c.posiciones.filter((p) => ESTADOS_VIVOS.has(p.estado));
  const sumar = (f) => { const o = {}; for (const p of vivas) { const k = f(p); o[k] = (o[k] || 0) + p.importe; } return Object.entries(o).map(([k, v]) => ({ k, v, pct: c.invertido ? v / c.invertido : 0 })).sort((a, b) => b.v - a.v); };
  const porRiesgo = sumar((p) => (p.tramo.riesgo <= 3 ? 'Prudente (1–3)' : p.tramo.riesgo <= 5 ? 'Equilibrado (4–5)' : 'Dinámico (6–7)'));
  const porRegion = sumar((p) => REGION(p.promo.lugar));
  const porPromo = sumar((p) => p.promo.nombre);
  const porTramo = sumar((p) => p.tramo.codigo + ' · ' + p.tramo.nombre);
  const porFase = Object.entries(c.porFase).map(([k, v]) => ({ k, v: Math.round(v), pct: c.invertido ? v / c.invertido : 0 })).sort((a, b) => a.k.localeCompare(b.k));
  const hhi = porPromo.reduce((a, x) => a + x.pct * x.pct, 0);
  const retornoMedio = c.invertido ? vivas.reduce((a, p) => a + p.importe * p.tramo.retorno, 0) / c.invertido : 0;
  const riesgoMedio = c.invertido ? vivas.reduce((a, p) => a + p.importe * p.tramo.riesgo, 0) / c.invertido : 0;
  const liberado = vivas.reduce((a, p) => a + p.importe * Math.min(1, p.liberadoPct || 0), 0);
  const vencimientos = vivas.map((p) => ({ id: p.id, nombre: `${p.promo.nombre} · ${p.tramo.codigo}`, vence: new Date(Date.parse(p.desde) + p.tramo.plazo * 30.44 * DIA).toISOString(), importe: p.importe, valor: p.valor }))
    .sort((a, b) => a.vence.localeCompare(b.vence));
  return { invertido: c.invertido, total: c.total, devengado: c.devengado, posiciones: vivas.length, porFase, porRiesgo, porRegion, porPromo, porTramo,
    concentracion: { hhi: +hhi.toFixed(3), efectivas: hhi ? +(1 / hhi).toFixed(1) : 0, lectura: hhi > 0.5 ? 'muy concentrada' : hhi > 0.25 ? 'concentrada' : 'diversificada' },
    retornoMedio: +retornoMedio.toFixed(2), riesgoMedio: +riesgoMedio.toFixed(1), liberadoPorEvidencia: Math.round(liberado), custodia: Math.round(c.invertido - liberado), vencimientos,
    fuente: 'cartera del inversor en space.med (importes invertidos; retorno objetivo, no garantizado)', evidencia: 'simulado' };
}

// ———————————————————————————— Sign-In with Ethereum (entrar sin contraseña) ————————————————————————————
const RETOS = new Map();
export function retoSiwe({ direccion, host }) {
  if (!esDireccion(direccion)) fallo(400, 'Dirección no válida');
  for (const [k, r] of RETOS) if (r.caduca < Date.now()) RETOS.delete(k);
  if (RETOS.size > 5000) fallo(429, 'Demasiados retos pendientes; inténtalo en un minuto');
  const nonce = crypto.randomBytes(8).toString('hex');
  const mensaje = mensajeSiwe({ dominio: host, direccion: checksum(direccion), uri: `http://${host}`, nonce, emitido: ahora(),
    declaracion: 'Entrar en la app del inversor de space.med. Firmar no mueve fondos ni autoriza pagos.' });
  RETOS.set(direccion.toLowerCase(), { mensaje, nonce, caduca: Date.now() + 5 * 60000, host });
  return { mensaje, nonce };
}
export function comprobarSiwe(soc, { direccion, firma, host }) {
  if (!esDireccion(direccion)) fallo(400, 'Dirección no válida');
  const r = RETOS.get(String(direccion).toLowerCase());
  if (!r || r.caduca < Date.now()) fallo(410, 'El reto ha caducado: vuelve a intentarlo');
  if (host && r.host !== host) fallo(401, 'El reto se emitió para otro dominio');
  let rec; try { rec = recuperarDireccion(r.mensaje, firma); } catch (e) { fallo(400, 'Firma no válida: ' + e.message); }
  if (rec.toLowerCase() !== direccion.toLowerCase()) fallo(401, 'La firma no corresponde a esa dirección');
  RETOS.delete(direccion.toLowerCase());
  const x = soc.E.inversores.find((y) => y.billeteras.some((b) => b.verificada && b.direccion.toLowerCase() === rec.toLowerCase()));
  if (!x) fallo(404, 'Esta billetera no está vinculada a ningún inversor. Entra una vez y vincúlala desde «Billetera».', { accion: 'vincular' });
  return { inversor: x, direccion: rec, mensaje: r.mensaje };
}

// ———————————————————————————— rutas ————————————————————————————
export default async function (ctx) {
  const { ruta, soc, libro, cuerpo, yo, necesita, abrirSesion, emitir, DEV, VERSION } = ctx;
  espacioApp(soc);
  // enganches opcionales con la sesión C (agentes MCP y novedades) y Labs (mercado secundario)
  let tieneAgente = () => false, novedadesPara = null;
  try { ({ tieneAgente } = await import('../mcp/tokens.mjs')); } catch { /* sin módulo de agentes: nadie tiene acceso anticipado */ }
  try { ({ novedadesPara } = await import('../mcp/novedades.mjs')); } catch { /* sin feed de novedades */ }
  const sec = await import('../derivados.mjs');

  ruta('GET', '/api/app/acceso', () => ({ dev: DEV, siwe: true, version: VERSION, canal: 'app' }));
  // para abrir la app en un móvil de verdad: IPv4 de este equipo en la red local y si el servidor escucha en ella (--red)
  ruta('GET', '/api/app/red', ({ req }) => ({ red: !!ctx.ARG?.red, puerto: +(String(req.headers.host || '').split(':')[1] || ctx.ARG?.puerto || 8120), dev: DEV,
    ips: Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address),
    aviso: 'En desarrollo no hay contraseñas: ábrelo solo en tu propia red y apágalo (o arranca sin «red») al terminar.' }));
  ruta('POST', '/api/app/siwe/reto', async ({ req }) => { const b = await cuerpo(req); return retoSiwe({ direccion: b.direccion, host: req.headers.host }); });
  ruta('POST', '/api/app/siwe/entrar', async ({ req, res, url }) => {
    const b = await cuerpo(req);
    const r = comprobarSiwe(soc, { direccion: b.direccion, firma: b.firma, host: req.headers.host });
    const s = { id: r.inversor.id, perfil: 'inversor', inversor: r.inversor.id, nombre: r.inversor.nombre };
    abrirSesion(req, res, url, s, { modo: 'Sign-In with Ethereum (EIP-4361)' });
    libro.anotar('acceso.siwe', { actor: { id: s.id, rol: 'inversor', nombre: s.nombre }, objeto: s.id, datos: { direccion: r.direccion, huellaMensaje: sha256(r.mensaje), firma: b.firma } });
    return { ok: true, sesion: s };
  });

  ruta('GET', '/api/app/resumen', ({ s, url }) => resumen(soc, yo(s), { periodo: url.searchParams.get('periodo') || '3M' }));
  ruta('GET', '/api/app/movimientos', ({ s, url }) => movimientos(soc, yo(s), { tipo: url.searchParams.get('tipo') || null }));
  ruta('POST', '/api/app/cuenta/ingresar', async ({ s, req }) => ingresar(soc, yo(s), await cuerpo(req)));
  ruta('POST', '/api/app/cuenta/retirar', async ({ s, req }) => retirar(soc, yo(s), await cuerpo(req)));

  ruta('GET', '/api/app/productos', ({ s }) => { const id = yo(s); const favs = new Set(espacioApp(soc).favoritos[id] || []); return { productos: productos(soc).map((p) => ({ ...p, favorito: favs.has(p.id) })) }; });
  ruta('GET', '/api/app/lanzamientos', ({ s }) => lanzamientos(soc, yo(s), { tieneAgente, novedadesPara }));
  ruta('POST', '/api/app/lanzamientos/:id/reservar', async ({ s, p, req }) => { const r = reservar(soc, yo(s), p.id, await cuerpo(req), { tieneAgente }); emitir({ tipo: 'reserva', ref: p.id }, { soloStaff: true }); return r; });
  ruta('POST', '/api/app/reservas/:id/anular', ({ s, p }) => anularReserva(soc, yo(s), p.id));

  ruta('GET', '/api/app/mercado', ({ s }) => ({ tramos: mercado(soc, yo(s)), fuente: 'mercado secundario de space.med', evidencia: 'simulado' }));
  ruta('GET', '/api/app/mercado/:tramo', ({ s, p }) => { const id = yo(s); const l = libroOrdenes(soc, p.tramo, id); l.misPujas = espacioApp(soc).pujas.filter((b) => b.inversor === id && b.tramo === p.tramo).slice(-10).reverse(); l.favorito = (espacioApp(soc).favoritos[id] || []).includes(p.tramo); return l; });
  ruta('POST', '/api/app/mercado/:tramo/pujas', async ({ s, p, req }) => { const b = pujar(soc, yo(s), p.tramo, await cuerpo(req), { comprarOferta: sec.comprarOferta }); emitir({ tipo: 'secundario' }); return b; });
  ruta('POST', '/api/app/pujas/:id/retirar', ({ s, p }) => { const b = retirarPuja(soc, yo(s), p.id); emitir({ tipo: 'secundario' }); return b; });
  ruta('POST', '/api/app/pujas/:id/vender', async ({ s, p, req }) => { const r = venderAPuja(soc, yo(s), p.id, await cuerpo(req), sec); emitir({ tipo: 'secundario' }); return r; });

  ruta('GET', '/api/app/huchas', ({ s }) => huchasDe(soc, yo(s)));
  ruta('POST', '/api/app/huchas', async ({ s, req }) => crearHucha(soc, yo(s), await cuerpo(req)));
  ruta('POST', '/api/app/huchas/:id/configurar', async ({ s, p, req }) => configurarHucha(soc, yo(s), p.id, await cuerpo(req)));
  ruta('POST', '/api/app/huchas/:id/mover', async ({ s, p, req }) => moverHucha(soc, yo(s), p.id, await cuerpo(req)));
  ruta('POST', '/api/app/huchas/:id/aportar-ahora', ({ s, p }) => { const id = yo(s); const h = huchaDe(soc, id, p.id); if (!h.aportacion) fallo(409, 'Esta hucha no tiene aportación periódica'); procesarHuchas(soc, Date.now(), { forzar: h.id }); return huchasDe(soc, id).huchas.find((y) => y.id === h.id); });
  ruta('POST', '/api/app/huchas/:id/cerrar', ({ s, p }) => cerrarHucha(soc, yo(s), p.id));
  ruta('POST', '/api/app/propuestas/:id/aceptar', ({ s, p }) => aceptarPropuesta(soc, yo(s), p.id));
  ruta('POST', '/api/app/propuestas/:id/descartar', ({ s, p }) => descartarPropuesta(soc, yo(s), p.id));

  ruta('GET', '/api/app/analitica', ({ s }) => analitica(soc, yo(s)));
  ruta('GET', '/api/app/favoritos', ({ s }) => ({ favoritos: favoritosDe(soc, yo(s)) }));
  ruta('POST', '/api/app/favoritos', async ({ s, req }) => { const b = await cuerpo(req); return alternarFavorito(soc, yo(s), b.ref); });

  // aportaciones periódicas: se comprueban cada minuto (dinero simulado; la instrucción la dio el inversor)
  const t = setInterval(() => { try { procesarHuchas(soc); } catch (e) { console.error('  [app] huchas:', e.message); } }, 60000); t.unref?.();
  void necesita;
}
