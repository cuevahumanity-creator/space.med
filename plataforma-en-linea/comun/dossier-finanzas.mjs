// Motor económico del dossier «OADAC Mallorca · Bellavista y Badia Blava» (revisión R04, 2-dic-2026), PORTADO SIN CAMBIOS
// de su script «Finance» a módulo ES. No se altera ninguna regla: así space.med reproduce al céntimo las cifras del dossier
// (prueba en test/operaciones.test.mjs). Mismo módulo en el navegador (simulador del inversor) y en el servidor.
//
// Reglas del dossier (resumen): costes A (suelo, obra y legalización) y B (reservas y gestión) por vivienda; fondos propios
// primero y deuda después al tipo anual sobre el saldo con disposiciones; obra entre M7 y M15; ventas al cierre de M24 (+ retraso);
// IVA del suelo (21 %) adelantado en caja hasta la venta; reserva de intereses = interés simulado + 10 % redondeado a 5.000 €.
export const defaults = {
  base: { id: 'base', n: 1, land: 265000, area: 203, sale: 1150000, costSqm: 2000, equity: 500000, rate: 6, delay: 0, segTech: 0, segLegal: 0 },
  alt: { id: 'alt', n: 2, land: 300000, area: 203, sale: 950000, costSqm: 2000, equity: 500000, rate: 6, delay: 0, segTech: 4000, segLegal: 2000 }
};
export const limits = { land: [0, 10000000], area: [50, 500], sale: [100000, 10000000], costSqm: [500, 10000], equity: [0, 10000000], rate: [0, 25], delay: [0, 24], segTech: [0, 100000], segLegal: [0, 100000] };
const fixed = { A03: 3000, A05: 25000, A06: 25000, A07: 20000, A08: 5000, A09: 4500, A10: 16000, A11: 6000, A12: 5000 };

export function validate(p) {
  const errors = [];
  for (const [k, [min, max]] of Object.entries(limits)) if (!Number.isFinite(+p[k]) || +p[k] < min || +p[k] > max) errors.push(k);
  if (![1, 2].includes(p.n) || !Number.isInteger(+p.delay)) errors.push('unitsOrMonths');
  return errors;
}

export function calculate(input) {
  const p = { ...input }; for (const k of Object.keys(limits)) p[k] = +p[k];
  if (validate(p).length) throw new Error('Supuestos fuera de rango: ' + validate(p).join(', '));
  const n = p.n, T = 24 + p.delay, sales = p.sale * n;
  const A = { A01: p.land, A02: p.land * 0.015, A03: fixed.A03, A04: p.area * p.costSqm * n };
  for (const k of Object.keys(fixed)) if (k !== 'A03') A[k] = fixed[k] * n;
  A.A13 = n === 2 ? p.segTech : 0; A.A14 = n === 2 ? p.segLegal : 0; A.A15 = n === 2 ? p.land * 0.5 * 0.015 : 0;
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
    grossSale: p.sale * 1.1, taxes, breakEvenUnit: (total - B.B04) / 0.98 / n };
}

// —— capa de lectura de space.med (no cambia el motor): indicadores para el inversor, marcados como concepto ——
/** resultado sobre fondos propios del proyecto y su equivalente anual; NO es la rentabilidad del socio (instrumento por acordar) */
export function lecturaCapital(r, tipoIS = 25) {
  const neto = r.profit - Math.max(r.profit, 0) * (tipoIS / 100);
  const anos = r.months / 12;
  const sobreCapital = r.p.equity ? neto / r.p.equity : 0;
  return { netoTrasIS: neto, sobreCapital, anual: sobreCapital > -1 ? Math.pow(1 + sobreCapital, 1 / anos) - 1 : -1, tipoIS, anos,
    apalancamiento: r.preSale ? r.principal / r.preSale : 0, colchonVenta: r.p.sale ? 1 - r.breakEvenUnit / r.p.sale : 0 };
}
