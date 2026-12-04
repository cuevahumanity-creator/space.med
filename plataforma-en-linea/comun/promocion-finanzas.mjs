// EXTENSIÓN del motor del dossier a promociones de N viviendas (3-dic-2026). El motor del dossier (dossier-finanzas.mjs)
// sigue PORTADO SIN CAMBIOS y solo admite 1 o 2 viviendas: con 1 o 2, esta extensión lo LLAMA TAL CUAL (mismas cifras al
// céntimo). Con 3 o más aplica las mismas reglas generalizadas; lo que el dossier no fija se marca como «concepto»:
//  · partidas por vivienda (A05–A12, B03, B05, B06) × N, como en el dossier;
//  · provisiones del conjunto del dossier para 2 viviendas (A13 técnica, A14 jurídica, A15 AJD de la porción segregada)
//    escaladas por cada finca adicional: A13 × (N−1), A14 × (N−1), A15 = 1,5 % sobre (N−1)/N del suelo («concepto»);
//  · VENTAS ESCALONADAS: el dossier vende todo al cierre del mes 24; con N viviendas se venden 2 por mes desde entonces, así
//    que la operación dura ⌈(N−2)/2⌉ meses más (con sus intereses y gastos mensuales) («concepto», ritmo de absorción a validar);
//  · la obra industrializada sigue entre M7 y M15 (montaje en paralelo; a validar con la red de producción).
import { calculate as calcularDossier, limits, defaults, lecturaCapital } from './dossier-finanzas.mjs';

export { limits, defaults, lecturaCapital };
export const NMAX = 12;
export const RITMO_VENTAS = 2; // viviendas vendidas por mes tras el mes 24 («concepto»)
const fixed = { A03: 3000, A05: 25000, A06: 25000, A07: 20000, A08: 5000, A09: 4500, A10: 16000, A11: 6000, A12: 5000 };

/** meses extra de comercialización para N viviendas */
export const mesesVenta = (n) => Math.max(0, Math.ceil((n - 2) / RITMO_VENTAS));

export function validate(p) {
  const errors = [];
  for (const [k, [min, max]] of Object.entries(limits)) if (!Number.isFinite(+p[k]) || +p[k] < min || +p[k] > max) errors.push(k);
  if (!Number.isInteger(+p.n) || +p.n < 1 || +p.n > NMAX || !Number.isInteger(+p.delay)) errors.push('unitsOrMonths');
  return errors;
}

/** mismas reglas que el dossier, con N viviendas (para N ≤ 2 devuelve exactamente lo del motor del dossier) */
export function calculate(input) {
  const n0 = +input.n;
  if (n0 === 1 || n0 === 2) return calcularDossier(input);
  return calcularGeneral(input);
}
/** la regla general (también vale para 1 y 2: las pruebas comprueban que coincide al céntimo con el dossier) */
export function calcularGeneral(input) {
  const n0 = +input.n;
  const p = { ...input }; for (const k of Object.keys(limits)) p[k] = +p[k]; p.n = n0;
  if (validate(p).length) throw new Error('Supuestos fuera de rango: ' + validate(p).join(', '));
  const n = p.n, extra = mesesVenta(n), T = 24 + p.delay + extra, sales = p.sale * n;
  const A = { A01: p.land, A02: p.land * 0.015, A03: fixed.A03, A04: p.area * p.costSqm * n };
  for (const k of Object.keys(fixed)) if (k !== 'A03') A[k] = fixed[k] * n;
  A.A13 = n >= 2 ? p.segTech * (n - 1) : 0; A.A14 = n >= 2 ? p.segLegal * (n - 1) : 0; A.A15 = n >= 2 ? p.land * ((n - 1) / n) * 0.015 : 0;
  const B = { B01: (A.A04 + A.A05 + A.A06 + A.A07) * 0.05, B02: 6000, B03: 3000 * n, B04: sales * 0.02, B05: 125 * n * T, B06: 3000 * n };
  const payments = Array(T + 1).fill(0);
  payments[0] = A.A01 + A.A02 + A.A03 + p.land * 0.21;
  payments[1] = A.A09 + A.A13 + A.A14 + A.A15;
  payments[6] = A.A10 + B.B02 / 2; payments[7] = A.A05 + B.B06;
  for (let m = 7; m <= 15; m++) payments[m] += (A.A04 + A.A08) / 9;
  for (const m of [14, 15]) payments[m] += (A.A06 + A.A07) / 2;
  payments[15] += B.B01 + B.B02 / 2 + A.A11; payments[16] += B.B03;
  for (let m = 1; m <= T; m++) payments[m] += B.B05 / T;
  let cash = p.equity, debt = 0, interest = 0, principal = 0, equityUsed = 0;
  const monthly = payments.map((out, m) => {
    const eq = Math.min(cash, out); cash -= eq; equityUsed += eq;
    const draw = out - eq, fee = m ? (debt + draw / 2) * (p.rate / 1200) : 0;
    principal += draw; interest += fee; debt += draw + fee;
    return { month: m, payment: out, equityUsed: eq, equityLeft: cash, draw, interest: fee, debt };
  });
  B.B07 = Math.max(0, Math.ceil((interest * 1.10 - 1e-8) / 5000) * 5000);
  const totalA = Object.values(A).reduce((a, b) => a + b, 0), totalB = Object.values(B).reduce((a, b) => a + b, 0), total = totalA + totalB, profit = sales - total;
  const taxMicro = Math.min(Math.max(profit, 0), 50000) * 0.17 + Math.max(profit - 50000, 0) * 0.20;
  const taxes = [{ label: 'Microempresa, si cumple', tax: taxMicro, net: profit - taxMicro }, { label: 'Tipo del 21 %', tax: Math.max(profit, 0) * 0.21, net: profit - Math.max(profit, 0) * 0.21 }, { label: 'Tipo del 25 %', tax: Math.max(profit, 0) * 0.25, net: profit - Math.max(profit, 0) * 0.25 }];
  return { p, A, B, totalA, totalB, total, sales, profit, perUnit: total / n, profitUnit: profit / n, landUnit: p.land / n, margin: (profit / sales) * 100, returnCost: (profit / total) * 100,
    interest, interestReserve: B.B07, peakDebt: debt, principal, equityUsed, equityLeft: cash, monthly, months: T, preSale: payments.reduce((a, b) => a + b, 0), closing: A.A12 + B.B04,
    grossSale: p.sale * 1.1, taxes, breakEvenUnit: (total - B.B04) / 0.98 / n, extension: { motor: 'promocion-finanzas (extensión del dossier a N viviendas)', mesesVentaExtra: extra, ritmoVentas: RITMO_VENTAS, evidencia: 'concepto' } };
}
