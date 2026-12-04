// Simulador Monte Carlo del laboratorio sobre los motores REALES de space.med:
//   · public/comun/dossier-finanzas.mjs (motor del dossier OADAC, portado sin cambios): costes, caja, deuda, beneficio.
//   · public/comun/puente-finanzas.mjs (Puente de fondos): comisiones y servicios del grupo, cascada de reparto al socio.
// Un «genoma» describe un proyecto candidato (parcela, modelo del generador, nº de viviendas, precio, capital/préstamo,
// comisiones). Cada escenario perturba precio de venta, coste de obra, retraso y tipo; el resultado es la distribución de
// la rentabilidad anual del socio: media, percentil 5, CVaR 5 % y probabilidad de pérdida. Evidencia: «simulado».
// motor del dossier ampliado a N viviendas (con 1 o 2 es el del dossier al céntimo)
import { calculate, limits, NMAX } from '../../public/comun/promocion-finanzas.mjs';
export { NMAX };
import { reparto } from '../../public/comun/puente-finanzas.mjs';
import { azar } from '../util.mjs';

/** zonas de búsqueda (programa OADAC Mallorca). Precios: referencias de trabajo, NO tasaciones. */
export const ZONAS = [
  { id: 'palma', nombre: 'Palma · Son Ferriol', lat: 39.5855, lon: 2.7165, radio: 900, ventaM2: 5665, sueloM2: 550,
    fuente: 'dossier OADAC R04 · Bellavista (1.150.000 € / 203 m²); suelo: hipótesis del laboratorio', evidencia: 'validar' },
  { id: 'badia', nombre: 'Llucmajor · Badia Blava (entorno)', lat: 39.437, lon: 2.749, radio: 900, ventaM2: 4680, sueloM2: 500,
    fuente: 'dossier OADAC R04 · Badia Blava (950.000 € / 203 m²; 300.000 € / 600 m² de suelo)', evidencia: 'validar' },
  { id: 'llucmajor', nombre: 'Llucmajor · núcleo', lat: 39.4905, lon: 2.8905, radio: 800, ventaM2: 3800, sueloM2: 320,
    fuente: 'hipótesis del laboratorio (validar con tasación o con la API de Idealista)', evidencia: 'concepto' },
  { id: 'marratxi', nombre: 'Marratxí · Pòrtol', lat: 39.6265, lon: 2.7605, radio: 800, ventaM2: 4200, sueloM2: 380,
    fuente: 'hipótesis del laboratorio (validar con tasación o con la API de Idealista)', evidencia: 'concepto' },
  { id: 'campos', nombre: 'Campos', lat: 39.4305, lon: 3.0195, radio: 800, ventaM2: 3900, sueloM2: 260,
    fuente: 'hipótesis del laboratorio (validar con tasación o con la API de Idealista)', evidencia: 'concepto' },
  { id: 'santanyi', nombre: 'Santanyí', lat: 39.3545, lon: 3.1285, radio: 800, ventaM2: 5200, sueloM2: 420,
    fuente: 'hipótesis del laboratorio (validar con tasación o con la API de Idealista)', evidencia: 'concepto' }
];
/** zonas del programa original (Mallorca); el resto las añade el laboratorio al desplegar ámbitos de estudio */
export const ZONAS_BASE = new Set(ZONAS.map((z) => z.id));
// coste de obra de Mallorca: el del dossier (la calibración de siempre: 2.000 €/m² la Natura)
for (const z of ZONAS) Object.assign(z, { obraM2: 2000, evidenciaObra: 'validar', fuenteObra: 'dossier OADAC R04: 2.000 €/m² de obra (Natura, 203 m²)', ccaa: '04', provincia: '07', isla: 'mallorca', lat: z.lat, lon: z.lon });
/** isla de una zona (para la logística: cruzar el mar o no) */
export const islaDe = (z) => (typeof z.isla === 'string' ? z.isla : z.isla ? (z.ccaa === '05' ? 'canarias' : z.lon > 3.75 ? 'menorca' : z.lon < 1.7 ? 'pitiusas' : 'mallorca') : null);
/** registra (o actualiza) una zona de estudio desplegada fuera del programa original */
export function registrarZona(z) {
  const i = ZONAS.findIndex((x) => x.id === z.id);
  if (i >= 0) Object.assign(ZONAS[i], z); else ZONAS.push({ ...z });
  return ZONAS.find((x) => x.id === z.id);
}
export const zona = (id) => ZONAS.find((z) => z.id === id) || ZONAS[0];

const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const lim = (v, [a, b]) => Math.min(b, Math.max(a, v));
const red = (v, m = 1000) => Math.round(v / m) * m;

/** genoma → entrada del motor del dossier (con el capital como fracción del coste antes de ventas) */
export function entradaDossier(g, sobre = {}) {
  const n = Math.max(1, Math.min(NMAX, Math.round(g.n || 1)));
  const area = lim(g.modelo.construida, limits.area);
  const base = { id: 'lab', n, land: lim(g.precioSuelo, limits.land), area, sale: lim(g.ventaM2 * area, limits.sale), costSqm: lim(g.costSqm, limits.costSqm),
    equity: 1e7, rate: lim(g.rate, limits.rate), delay: 0, segTech: n >= 2 ? 4000 : 0, segLegal: n >= 2 ? 2000 : 0, ...sobre };
  const previo = calculate({ ...base, equity: 1e7 }); // coste sin deuda: sirve para fijar el capital
  base.equity = lim(red(previo.preSale * g.equityPct), limits.equity);
  return base;
}

const COMISIONES = (g) => ({ estructuracion: g.estructuracion, exito: g.exito, preferente: g.preferente });

/** un escenario: resultado del dossier + reparto del puente */
export function escenario(g, sobre = {}) {
  const ent = entradaDossier(g, sobre);
  const r = calculate(ent);
  const rp = reparto({ beneficio: r.profit, capital: ent.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: ent.n }, COMISIONES(g));
  return { ent, r, rp };
}

/** sobreprecio respecto a la referencia de la zona: la evolución no puede «ganar» subiendo precios sin pagarlo en riesgo */
export const sobreprecio = (g) => Math.max(0, g.ventaM2 / (g.ventaRefM2 || zona(g.zona).ventaM2) - 1);

/**
 * Monte Carlo: nSim escenarios con perturbaciones. Devuelve el resumen y (opcional) las muestras.
 * «anual» es la rentabilidad anual equivalente del CONJUNTO de inversores (capital + préstamo de obra, ambos en la plataforma);
 * «anualCapital», la del tramo de capital (apalancado).
 * Supuestos de las perturbaciones (concepto, documentados para el auditor):
 *  venta ~ N(0, 9 %) − 90 % del sobreprecio, con σ que crece con el sobreprecio · obra ~ +2 % ± 6 % (sesgo a sobrecoste) ·
 *  retraso: 35 % de los escenarios entre 1 y 9 meses · tipo del préstamo ± 0,6 puntos.
 */
/**
 * Resultado de UN escenario para el conjunto de inversores (capital + préstamo de obra, ambos en la plataforma).
 * f = { venta, obra, delay, rate, suelo } (factores sobre el genoma; delay en meses, rate en puntos). Lo usan Monte Carlo,
 * la prueba de estrés, la sensibilidad y el punto de equilibrio: una sola fórmula para todo.
 */
export function resultadoEscenario(g, { venta = 1, obra = 1, delay = 0, rate = g.rate, suelo = 1 } = {}, ent0 = entradaDossier(g)) {
  const { ent, r: d, rp } = escenario(g, { sale: lim(ent0.sale * venta, limits.sale), costSqm: lim(g.costSqm * obra, limits.costSqm), delay: lim(Math.round(delay), limits.delay), rate: lim(rate, [0, 25]), land: lim(ent0.land * suelo, limits.land) });
  // los inversores ponen TODO (capital + préstamo de obra): la aptitud mira al conjunto, no solo al capital apalancado.
  // Si el capital no alcanza a cubrir la pérdida, el déficit recae en el préstamo.
  const salCapital = rp.aSocios, deficit = Math.max(0, -salCapital);
  const salPrestamo = Math.max(0, d.principal + d.interest - deficit), aportado = ent.equity + d.principal;
  const mult = (Math.max(0, salCapital) + salPrestamo) / aportado;
  const anual = mult > 0 ? Math.pow(mult, 12 / d.months) - 1 : -1;
  return { margen: d.profit / d.sales, anual, anualCapital: rp.anual, multiplo: mult, perdida: mult < 1, deuda: d.peakDebt, prestamoCubierto: deficit <= 0, beneficio: d.profit, grupo: rp.totalGrupo, aportado, meses: d.months };
}

/**
 * Escenario de ESTRÉS (para el auditor crítico y el consejo): desplaza toda la distribución. Supuestos «concepto»
 * documentados: venta −12 %, obra +10 %, 6 meses más de retraso y +1,5 puntos de tipo, a la vez.
 */
export const ESTRES = { venta: -0.12, obra: 0.10, retraso: 6, tipo: 1.5 };

export function montecarlo(g, { nSim = 256, semilla = 7, muestras = false, estres = null } = {}) {
  const r = azar(semilla), sp = sobreprecio(g);
  const ent0 = entradaDossier(g);
  const E = estres === true ? ESTRES : estres || { venta: 0, obra: 0, retraso: 0, tipo: 0 };
  const sal = [];
  for (let i = 0; i < nSim; i++) {
    const fv = Math.max(0.45, 1 + gauss(r) * 0.09 * (1 + 3 * sp) - 0.9 * sp + E.venta);
    const fc = Math.max(0.8, 1 + 0.02 + gauss(r) * 0.06 + E.obra);
    const delay = (r() < 0.35 ? 1 + Math.floor(r() * 9) : 0) + E.retraso;
    const rate = lim(g.rate + gauss(r) * 0.6 + E.tipo, [0, 25]);
    sal.push(resultadoEscenario(g, { venta: fv, obra: fc, delay, rate }, ent0));
  }
  const ord = sal.map((s) => s.anual).sort((a, b) => a - b);
  const k = Math.max(1, Math.floor(nSim * 0.05));
  const media = (f) => sal.reduce((a, s) => a + f(s), 0) / nSim;
  const res = {
    nSim, semilla,
    anual: media((s) => s.anual), p5: ord[k - 1], p50: ord[Math.floor(nSim / 2)], cvar5: ord.slice(0, k).reduce((a, b) => a + b, 0) / k,
    probPerdida: media((s) => (s.perdida ? 1 : 0)), margen: media((s) => s.margen), multiplo: media((s) => s.multiplo), anualCapital: media((s) => s.anualCapital), aportado: media((s) => s.aportado),
    deudaPico: media((s) => s.deuda), prestamoCubierto: media((s) => (s.prestamoCubierto ? 1 : 0)), beneficio: media((s) => s.beneficio), grupo: media((s) => s.grupo),
    capital: ent0.equity, sobreprecio: sp,
    histograma: histograma(ord, 24)
  };
  res.aptitud = aptitud(res);
  if (muestras) res.muestras = sal;
  return res;
}

/** aptitud ajustada al riesgo: pesa más la cola (CVaR 5 %) que la media y castiga la probabilidad de pérdida */
export const aptitud = ({ anual, cvar5, probPerdida }) => 0.4 * anual + 0.6 * cvar5 - 0.5 * probPerdida;

function histograma(ord, cubos) {
  const a = Math.max(-0.4, ord[0]), b = Math.min(0.8, ord.at(-1)); const w = (b - a) / cubos || 1;
  const h = Array(cubos).fill(0);
  for (const v of ord) h[Math.min(cubos - 1, Math.max(0, Math.floor((v - a) / w)))]++;
  return { desde: a, hasta: b, h };
}

// —— rasgos y objetivos de la red neuronal ——
// v2 (3-dic-2026): dos rasgos ADIMENSIONALES que explican la economía en cualquier región (no solo en Mallorca):
// el peso del suelo sobre las ventas y la relación venta/coste de obra. Se calculan desde los 11 primeros, así que los
// escenarios ya guardados se amplían sin perder nada (ver ampliarRasgos).
export const NOMBRES_RASGOS = ['viviendas', 'suelo', 'superficie', 'venta/m²', 'obra/m²', 'capital %', 'tipo', 'estructuración', 'éxito', 'preferente', 'sobreprecio', 'suelo/ventas', 'venta/coste'];
export const NOMBRES_OBJETIVOS = ['margen', 'TIR anual', 'P(pérdida)', 'CVaR 5 %'];
const derivados = (n, suelo, construida, ventaM2, costSqm) => [Math.min(3, suelo / Math.max(1, ventaM2 * construida * n)) * 4 - 1, Math.min(4, ventaM2 / Math.max(1, costSqm)) - 2];
/** viviendas como rasgo: igual que antes para 1 y 2 (−0,5 y 0,5) y logarítmico a partir de ahí (3 → 0,79 · 12 → 1,79) */
export const rasgoN = (n) => (n <= 2 ? n - 1.5 : 0.5 + Math.log2(n / 2) * 0.5);
export const rasgos = (g) => [rasgoN(g.n), g.precioSuelo / 5e5 - 1, g.modelo.construida / 200 - 1, g.ventaM2 / 5000 - 1, g.costSqm / 2000 - 1, g.equityPct * 2 - 1,
  g.rate / 6 - 1, g.estructuracion / 2.5 - 1, g.exito / 10 - 1, g.preferente / 8 - 1, sobreprecio(g) * 3,
  ...derivados(g.n, g.precioSuelo, g.modelo.construida, g.ventaM2, g.costSqm)];
/** amplía un vector de rasgos de la v1 (11) a la v2 (13) deshaciendo la normalización de los 5 primeros */
export function ampliarRasgos(x) {
  if (x.length >= NOMBRES_RASGOS.length) return x;
  const n = x[0] + 1.5, suelo = (x[1] + 1) * 5e5, construida = (x[2] + 1) * 200, ventaM2 = (x[3] + 1) * 5000, costSqm = (x[4] + 1) * 2000;
  return [...x, ...derivados(n, suelo, construida, ventaM2, costSqm)];
}
export const objetivos = (mc) => [mc.margen * 4, Math.max(-1, mc.anual) * 4, mc.probPerdida * 2, Math.max(-1, mc.cvar5) * 4];
export const desdeObjetivos = (y) => ({ margen: y[0] / 4, anual: y[1] / 4, probPerdida: Math.min(1, Math.max(0, y[2] / 2)), cvar5: y[3] / 4 });
/** aptitud que predice la red: la misma fórmula sobre su predicción */
export const aptitudPredicha = (p) => aptitud(p);
