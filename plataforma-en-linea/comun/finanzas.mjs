// Motor financiero de space.med (sin dependencias). El MISMO módulo calcula en el navegador (simuladores instantáneos) y en el
// servidor (que recalcula y guarda). Importes en euros salvo que se diga. Todas las salidas son orientativas: evidencia «concepto».
//
// Supuestos por defecto (hipótesis a validar con un asesor financiero y fiscal):
//  · Gastos de compra de obra nueva ≈ 11,5 % (IVA 10 % + AJD ~1,5 % según comunidad) — validar por comunidad autónoma.
//  · Hipoteca de vivienda habitual: financiación hasta el 80 % del valor y cuota ≤ 35 % de los ingresos netos (práctica bancaria).
//  · Sistema de amortización francés (cuota constante), tipo nominal anual.

const r2 = (x) => Math.round(x * 100) / 100;

/** cuota mensual (sistema francés) */
export function cuotaFrancesa(principal, tasaAnualPct, anos) {
  const n = Math.round(anos * 12), r = tasaAnualPct / 100 / 12;
  if (principal <= 0 || n <= 0) return 0;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}
/** saldo pendiente tras `meses` pagos */
export function saldoTras(principal, tasaAnualPct, anos, meses) {
  const r = tasaAnualPct / 100 / 12, c = cuotaFrancesa(principal, tasaAnualPct, anos), k = Math.min(meses, Math.round(anos * 12));
  if (r === 0) return Math.max(0, principal - c * k);
  return Math.max(0, principal * Math.pow(1 + r, k) - (c * (Math.pow(1 + r, k) - 1)) / r);
}
/** valor actual neto */
export const van = (tasa, flujos) => flujos.reduce((a, f, t) => a + f / Math.pow(1 + tasa, t), 0);
/** tasa interna de retorno de flujos anuales (bisección robusta); null si no hay cambio de signo */
export function tir(flujos) {
  if (!flujos.some((f) => f < 0) || !flujos.some((f) => f > 0)) return null;
  let lo = -0.99, hi = 1, flo = van(lo, flujos), fhi = van(hi, flujos);
  while (flo * fhi > 0 && hi < 100) { hi *= 2; fhi = van(hi, flujos); }
  if (flo * fhi > 0) return null;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2, fm = van(m, flujos); if (Math.abs(fm) < 1e-7) return m; if (flo * fm < 0) { hi = m; fhi = fm; } else { lo = m; flo = fm; } }
  return (lo + hi) / 2;
}

// ———————————————————————————— 1 · Club de explotación en alquiler ————————————————————————————
export const CLUB_DEF = { unidades: 6, precio: 235000, descuentoClub: 5, gastosCompra: 11.5, ltv: 50, tipo: 3.6, plazo: 25, renta: 950, rentaCrec: 2,
  ocupacion: 95, gastos: 22, revalorizacion: 2.5, horizonte: 10, costeVenta: 3 };
export function proyectarClub(entrada = {}) {
  const p = { ...CLUB_DEF, ...entrada };
  const precioClub = p.precio * (1 - p.descuentoClub / 100);
  const compra = p.unidades * precioClub, deuda0 = compra * (p.ltv / 100), gastosC = compra * (p.gastosCompra / 100);
  const equity = compra - deuda0 + gastosC;
  const servicio = 12 * cuotaFrancesa(deuda0, p.tipo, p.plazo);
  const anos = [], flujos = [-equity];
  for (let t = 1; t <= p.horizonte; t++) {
    const rentaBruta = p.unidades * p.renta * 12 * (p.ocupacion / 100) * Math.pow(1 + p.rentaCrec / 100, t - 1);
    const gastos = rentaBruta * (p.gastos / 100), noi = rentaBruta - gastos, serv = t <= p.plazo ? servicio : 0;
    const deuda = saldoTras(deuda0, p.tipo, p.plazo, t * 12);
    const valor = p.unidades * p.precio * Math.pow(1 + p.revalorizacion / 100, t);
    let flujo = noi - serv;
    const venta = t === p.horizonte ? valor * (1 - p.costeVenta / 100) - deuda : 0;
    flujo += venta;
    anos.push({ a: t, rentaBruta: r2(rentaBruta), gastos: r2(gastos), noi: r2(noi), servicio: r2(serv), flujo: r2(flujo), venta: r2(venta), deuda: r2(deuda), valor: r2(valor), patrimonio: r2(valor - deuda) });
    flujos.push(flujo);
  }
  const t = tir(flujos);
  const a1 = anos[0];
  return { parametros: p, compra: r2(compra), deuda: r2(deuda0), gastosCompra: r2(gastosC), equity: r2(equity), servicioAnual: r2(servicio), anos, flujos: flujos.map(r2),
    tir: t, yieldBruto: a1.rentaBruta / compra, yieldNeto: a1.noi / (compra + gastosC), cashOnCash: (a1.noi - a1.servicio) / equity,
    dscr: servicio ? a1.noi / servicio : null, multiplo: flujos.slice(1).reduce((a, f) => a + f, 0) / equity, plusvaliaEntrada: r2(p.unidades * p.precio - compra) };
}

// ———————————————————————————— 2 · Hipoteca para compradores ————————————————————————————
export const HIPO_DEF = { precio: 235000, ahorro: 52000, ingresos: 3400, plazo: 30, tipo: 3.45, gastosCompra: 11.5, ltvMax: 80, dtiMax: 35 };
export function simularHipoteca(entrada = {}) {
  const p = { ...HIPO_DEF, ...entrada };
  const gastos = p.precio * (p.gastosCompra / 100);
  const principal = Math.max(0, p.precio + gastos - p.ahorro);
  const ltv = principal / p.precio, cuota = cuotaFrancesa(principal, p.tipo, p.plazo), dti = p.ingresos ? cuota / p.ingresos : 1;
  const motivos = [];
  if (ltv > p.ltvMax / 100 + 1e-9) motivos.push(`Financia el ${(ltv * 100).toFixed(0)} % del precio: el máximo habitual es el ${p.ltvMax} %. Necesitas ${Math.ceil(p.precio * (1 - p.ltvMax / 100) + gastos - p.ahorro).toLocaleString('es-ES')} € más de ahorro.`);
  if (dti > p.dtiMax / 100 + 1e-9) motivos.push(`La cuota sería el ${(dti * 100).toFixed(0)} % de tus ingresos: el máximo prudente es el ${p.dtiMax} %. Harían falta ${Math.ceil(cuota / (p.dtiMax / 100)).toLocaleString('es-ES')} €/mes de ingresos o más plazo.`);
  if (p.ahorro < gastos) motivos.push(`Tu ahorro no cubre los gastos de compra (${Math.round(gastos).toLocaleString('es-ES')} €), que los bancos no suelen financiar.`);
  const cuadro = [];
  for (let a = 1; a <= p.plazo; a++) { const s0 = saldoTras(principal, p.tipo, p.plazo, (a - 1) * 12), s1 = saldoTras(principal, p.tipo, p.plazo, a * 12); cuadro.push({ a, capital: r2(s0 - s1), intereses: r2(cuota * 12 - (s0 - s1)), saldo: r2(s1) }); }
  return { parametros: p, gastos: r2(gastos), principal: r2(principal), ltv, cuota: r2(cuota), dti, apto: motivos.length === 0, motivos,
    totalIntereses: r2(cuota * p.plazo * 12 - principal), ahorroNecesario: r2(p.precio * (1 - p.ltvMax / 100) + gastos), cuadro };
}
export const POOL_DEF = { importe: 1500000, tipoComprador: 3.45, plazo: 30, servicio: 0.35, provision: 0.5, prepago: 4 };
/** pool hipotecario: el inversor financia préstamos a compradores y cobra el tipo menos servicio y provisión de morosidad */
export function proyectarPool(entrada = {}) {
  const p = { ...POOL_DEF, ...entrada };
  const neto = p.tipoComprador - p.servicio - p.provision;
  let saldo = p.importe; const anos = [], flujos = [-p.importe];
  const cuota = 12 * cuotaFrancesa(p.importe, p.tipoComprador, p.plazo);
  let vida = 0;
  for (let t = 1; t <= p.plazo && saldo > 1; t++) {
    const interes = saldo * (p.tipoComprador / 100), capitalProg = Math.min(saldo, Math.max(0, cuota * (saldo / p.importe) - interes));
    const prepago = Math.min(saldo - capitalProg, (saldo - capitalProg) * (p.prepago / 100));
    const costes = saldo * ((p.servicio + p.provision) / 100);
    const flujo = interes - costes + capitalProg + prepago;
    vida += t * (capitalProg + prepago);
    saldo -= capitalProg + prepago;
    if (t === p.plazo) { flujos.push(flujo + saldo); vida += t * saldo; saldo = 0; } else flujos.push(flujo);
    anos.push({ a: t, intereses: r2(interes - costes), principal: r2(capitalProg + prepago), saldo: r2(saldo), flujo: r2(flujos.at(-1)) });
  }
  return { parametros: p, rendimientoNeto: neto / 100, tir: tir(flujos), vidaMedia: vida / p.importe, anos, flujos: flujos.map(r2) };
}

// ———————————————————————————— 3 · Alquiler con opción a compra ————————————————————————————
export const OPC_DEF = { precio: 235000, gastosCompra: 11.5, renta: 1050, abono: 40, anos: 5, prima: 8, probEjercicio: 65, revalorizacion: 2.5, gastos: 15, costeVenta: 3 };
export function proyectarOpcion(entrada = {}) {
  const p = { ...OPC_DEF, ...entrada };
  const inversion = p.precio * (1 + p.gastosCompra / 100);
  const rentaNeta = p.renta * 12 * (1 - p.gastos / 100);
  const abonado = p.renta * 12 * p.anos * (p.abono / 100);
  const precioOpcion = p.precio * (1 + p.prima / 100);
  const pagaInquilino = precioOpcion - abonado;
  const valorMercado = p.precio * Math.pow(1 + p.revalorizacion / 100, p.anos);
  const base = [-inversion, ...Array.from({ length: p.anos }, () => rentaNeta)];
  const fEj = base.slice(); fEj[p.anos] += pagaInquilino;
  const fNo = base.slice(); fNo[p.anos] += valorMercado * (1 - p.costeVenta / 100);
  const q = p.probEjercicio / 100;
  const fEsp = base.map((f, i) => (i === p.anos ? q * fEj[i] + (1 - q) * fNo[i] : f));
  return { parametros: p, inversion: r2(inversion), abonado: r2(abonado), precioOpcion: r2(precioOpcion), pagaInquilino: r2(pagaInquilino), valorMercado: r2(valorMercado),
    ventajaInquilino: r2(valorMercado - pagaInquilino - abonado), tirEjercicio: tir(fEj), tirNoEjercicio: tir(fNo), tirEsperada: tir(fEsp),
    hipotecaInquilino: simularHipoteca({ precio: precioOpcion, ahorro: abonado + 0.115 * precioOpcion * 0.4, ingresos: p.renta / 0.3 }) };
}

// ———————————————————————————— 4 · Cartera Viva: mantener el valor ————————————————————————————
export const VAL_DEF = { viviendas: 22, valorMedio: 420000, cuota: 0.9, costeOperativo: 62, capex: 180000, ahorroEnergetico: 21000, partAhorro: 70, uplift: 4, partUplift: 50, anos: 8, depSinPlan: 1.0 };
export function proyectarValor(entrada = {}) {
  const p = { ...VAL_DEF, ...entrada };
  const valor = p.viviendas * p.valorMedio;
  const margenCuota = valor * (p.cuota / 100) * (1 - p.costeOperativo / 100);
  const anual = margenCuota + p.ahorroEnergetico * (p.partAhorro / 100);
  const flujos = [-p.capex, ...Array.from({ length: p.anos }, () => anual)];
  flujos[p.anos] += valor * (p.uplift / 100) * (p.partUplift / 100);
  const sinPlan = valor * Math.pow(1 - p.depSinPlan / 100, p.anos), conPlan = valor * (1 + p.uplift / 100);
  return { parametros: p, valorCartera: valor, ingresoAnual: r2(anual), tir: tir(flujos), flujos: flujos.map(r2), valorPreservado: r2(conPlan - sinPlan),
    serie: Array.from({ length: p.anos + 1 }, (_, t) => ({ a: t, sinPlan: r2(valor * Math.pow(1 - p.depSinPlan / 100, t)), conPlan: r2(valor * (1 + (p.uplift / 100) * (t / p.anos))) })) };
}

// ———————————————————————————— 5 · Reserva circular de piezas (C09) ————————————————————————————
export const CIRC_DEF = { valorFabricacion: 1650000, reutilizable: 70, precioReuso: 55, costeDesmontaje: 12, vida: 60, ano: 25, margenReserva: 20 };
export function valorCircular(entrada = {}) {
  const p = { ...CIRC_DEF, ...entrada };
  const serie = Array.from({ length: Math.ceil(p.vida / 5) + 1 }, (_, i) => { const t = i * 5; const f = Math.max(0.35, 1 - (t / p.vida) * 0.65); return { a: t, valor: r2(p.valorFabricacion * (p.reutilizable / 100) * Math.max(0, p.precioReuso / 100 * f - p.costeDesmontaje / 100)) }; });
  const enAno = serie.reduce((a, s) => (Math.abs(s.a - p.ano) < Math.abs(a.a - p.ano) ? s : a), serie[0]);
  return { parametros: p, serie, valorResidual: enAno.valor, compraReserva: r2(enAno.valor * (1 - p.margenReserva / 100)), margen: r2(enAno.valor * (p.margenReserva / 100)) };
}

// ———————————————————————————— cascada de pagos y estrés de una promoción ————————————————————————————
/** orden de prelación: deuda garantizada por piezas/obra primero, luego participativo, luego capital y margen */
export const PRELACION = ['FAB', 'LOG', 'MON', 'DIS', 'SUE', 'COM'];
/**
 * promo: { economia: {ventas, comercial, obra} en €, tramos: [{codigo, objetivo (€), retorno (%), plazo (meses)}] }
 * escenario: { precio (% variación), absorcion (% vendido), retraso (meses), sobrecoste (% de la obra) }
 */
export function cascada(promo, esc = {}) {
  const e = { precio: 0, absorcion: 100, retraso: 0, sobrecoste: 0, ...esc };
  const ventas = promo.economia.ventas || 0, obra = promo.economia.obra || 0;
  const extra = obra * (e.sobrecoste / 100);
  // los costes (suelo, proyecto, obra, comercialización) ya los financian los tramos: los ingresos de venta pagan sus derechos
  const ingresos = ventas * (1 + e.precio / 100) * (e.absorcion / 100) - extra;
  let quedan = ingresos, acumulado = 0;
  const filas = PRELACION.map((c) => promo.tramos.find((t) => t.codigo === c)).filter(Boolean).map((t) => {
    const intereses = t.objetivo * (t.retorno / 100) * ((t.plazo + e.retraso) / 12);
    const derecho = t.objetivo + intereses;
    const cobra = Math.max(0, Math.min(derecho, quedan));
    quedan -= cobra;
    const necesario = acumulado + t.objetivo;
    acumulado += derecho;
    const caidaMax = ventas ? ((necesario + extra) / (ventas * (e.absorcion / 100)) - 1) * 100 : null;
    return { codigo: t.codigo, nombre: t.nombre, principal: r2(t.objetivo), intereses: r2(intereses), derecho: r2(derecho), cobra: r2(cobra), cobertura: derecho ? cobra / derecho : 1,
      capitalCubierto: Math.min(1, cobra / t.objetivo), colchonPrecio: caidaMax };
  });
  return { escenario: e, ingresos: r2(ingresos), sobrecoste: r2(extra), excedente: r2(Math.max(0, quedan)), filas };
}
/** estrés de una promoción en renta: la rentabilidad del tramo OPE con otra renta y otra ocupación */
export function estresRenta({ rentaAnual, gastos = 0.2, capital }, { renta = 0, ocupacion = 100 } = {}) {
  const neta = rentaAnual * (1 + renta / 100) * (ocupacion / 100) * (1 - gastos);
  return { rentaNeta: r2(neta), rendimiento: capital ? neta / capital : 0 };
}
