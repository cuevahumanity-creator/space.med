// Algoritmo evolutivo de proyectos y modelos del laboratorio.
// Genoma = parcela (bloque de la cadena espacial) + modelo del generador + nº de viviendas + venta €/m² + factor de obra +
// reparto capital/préstamo + tipo del préstamo + comisiones del Puente. Aptitud = rentabilidad del socio ajustada al riesgo
// (0,4·media + 0,6·CVaR 5 % − 0,5·P(pérdida)). Cada generación: torneo → cruce → mutación → CRIBADO por la red neuronal
// (barato) → VERIFICACIÓN Monte Carlo de los mejores (caro) → elitismo. Solo se propone lo verificado por Monte Carlo.
import { azar, idAleatorio } from '../util.mjs';
import { montecarlo, rasgos, objetivos, desdeObjetivos, aptitudPredicha, zona, NMAX } from './simulador.mjs';

export const RANGOS = {
  ventaF: [0.85, 1.3], factorObra: [1, 1.3], equityPct: [0.3, 1], rate: [5, 8], estructuracion: [1.5, 4], exito: [8, 20], preferente: [6, 10]
};
const lim = (v, [a, b]) => Math.min(b, Math.max(a, v));
const entre = (r, [a, b]) => a + r() * (b - a);
const red2 = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * Calibración del coste del generador con el dossier OADAC R04: el dossier presupuesta la Natura (203 m²) a 2.000 €/m² y el
 * presupuesto orientativo del generador da 1.825 €/m² para el mismo modelo → factor 1,096 sobre cualquier modelo (validar).
 * Venta de referencia: €/m² de la zona, corregido por calidad (factor de obra) y por tamaño ((203 / m²)^0,25: una casa más
 * grande se vende a menos €/m²; hipótesis «concepto»).
 */
export const CALIBRACION_OBRA = 2000 / 1825;

/** completa los campos derivados (precio de referencia y coste de obra) de un genoma */
export function completar(g, ctx) {
  const t = ctx.terrenos.find((x) => x.id === g.terreno) || ctx.terrenos[0];
  const m = ctx.modelos.find((x) => x.id === g.modelo?.id) || g.modelo;
  const z = zona(t.zona);
  g.zona = t.zona; g.precioSuelo = t.precio; g.superficieParcela = t.superficie;
  g.modelo = { id: m.id, visible: m.visible, nombre: m.nombre, familia: m.familia, construida: m.construida, huella: m.huella, costeM2: m.costeM2, dormitorios: m.dormitorios, plantas: m.plantas ?? null, meses: m.meses ?? null, toneladas: m.toneladas ?? null };
  // coste de obra REGIONAL (3-dic-2026): la referencia de la zona (Baleares 2.000 €/m², Península 1.650 €/m², o el
  // presupuesto que fije una persona) sobre el coste del generador de la Natura (1.825 €/m²); en Mallorca da lo de siempre
  g.costSqm = Math.round(m.costeM2 * ((z.obraM2 || 2000) / 1825) * g.factorObra);
  g.obraRefM2 = z.obraM2 || 2000; g.evidenciaObra = z.evidenciaObra || 'validar';
  // venta de referencia: la de las casas comparables del ENTORNO de la parcela si está verificada (≥5), si no la de la zona
  const ve = t.verificacion?.ventaEntorno?.m2; g.ventaEntorno = ve ? true : undefined;
  g.ventaRefM2 = Math.round((ve || z.ventaM2) * (1 + 0.5 * (g.factorObra - 1)) * Math.pow(203 / Math.max(60, m.construida), 0.25));
  g.ventaM2 = Math.round(g.ventaRefM2 * g.ventaF);
  return g;
}

/** límites urbanísticos de trabajo (hipótesis «concepto», validar con el planeamiento de cada municipio) */
export const URBANISMO = { ocupacion: 0.4, edificabilidad: 0.7 };
// con la parcela VERIFICADA (Catastro + planeamiento) mandan sus límites: plantas, m² edificables y ocupables, nº de viviendas
export const cabe = (m, t, n) => {
  const u = t.verificacion?.urbanismo || {};
  if (u.plantasMax && m.plantas && m.plantas > u.plantasMax) return false;
  if (u.viviendasMax && n > u.viviendasMax) return false;
  return m.huella * n <= (u.ocupable ?? t.superficie * URBANISMO.ocupacion) && m.construida * n <= (u.edificable ?? t.superficie * URBANISMO.edificabilidad);
};
/** cuántas viviendas de un modelo caben como mucho en una parcela (límites de trabajo y tope del motor) */
export function nMax(m, t) { let n = 1; while (n < NMAX && cabe(m, t, n + 1)) n++; return n; }
export function modelosPara(t, n, ctx) {
  const c = ctx.modelos.filter((m) => cabe(m, t, n) && m.construida >= 70 && m.construida <= 500);
  return c.length ? c : ctx.modelos.slice().sort((a, b) => a.construida - b.construida).filter((m) => m.construida >= 60).slice(0, 4);
}

export function genomaAleatorio(ctx, r) {
  const t = r.de(ctx.terrenos);
  // promociones de N viviendas: el modelo primero y luego cuántas caben (más probable cuanto más grande sea la parcela)
  const m = r.de(modelosPara(t, 1, ctx)), max = nMax(m, t);
  const n = Math.max(1, Math.min(max, Math.round(1 + Math.pow(r(), 0.8) * (max - 1))));
  const g = { id: 'G-' + idAleatorio(4), terreno: t.id, n, modelo: m, ventaF: entre(r, [0.9, 1.15]), factorObra: entre(r, RANGOS.factorObra), equityPct: entre(r, RANGOS.equityPct),
    rate: entre(r, RANGOS.rate), estructuracion: entre(r, RANGOS.estructuracion), exito: entre(r, RANGOS.exito), preferente: entre(r, RANGOS.preferente), padres: [] };
  return completar(redondear(g), ctx);
}
function redondear(g) { for (const k of Object.keys(RANGOS)) g[k] = red2(g[k], k === 'equityPct' || k === 'ventaF' || k === 'factorObra' ? 3 : 2); return g; }

export function mutar(g0, ctx, r, fuerza = 1) {
  // mutación AUTOADAPTATIVA (estrategias evolutivas): cada genoma lleva su σ, que también muta; los linajes que mejoran
  // con pasos grandes o pequeños los conservan.
  const sigma = Math.min(3, Math.max(0.2, (g0.sigma || 1) * Math.exp(0.3 * (r() + r() + r() - 1.5))));
  const g = { ...g0, id: 'G-' + idAleatorio(4), padres: [g0.id], sigma, evals: 1, mc: undefined, verificado: false, aptitudPred: undefined, pred: undefined };
  for (const [k, rg] of Object.entries(RANGOS)) if (r() < 0.35) g[k] = lim(g[k] + (r() * 2 - 1) * (rg[1] - rg[0]) * 0.12 * fuerza * sigma, rg);
  const terr = () => ctx.terrenos.find((x) => x.id === g.terreno) || ctx.terrenos[0];
  if (r() < 0.08) { const t = r.de(ctx.terrenos); g.terreno = t.id; }
  if (r() < 0.15) g.modelo = r.de(modelosPara(terr(), g.n, ctx));
  if (r() < 0.14) { const salto = (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2 * sigma)); g.n = Math.max(1, (g.n || 1) + salto); }
  // que la casa quepa: si no, menos viviendas o un modelo que quepa
  { const t = terr(); const mx = nMax(g.modelo, t); if (!cabe(g.modelo, t, 1)) { g.modelo = r.de(modelosPara(t, 1, ctx)); } g.n = Math.max(1, Math.min(g.n || 1, nMax(g.modelo, t))); void mx; }
  return completar(redondear(g), ctx);
}

export function cruzar(a, b, ctx, r) {
  const g = { id: 'G-' + idAleatorio(4), padres: [a.id, b.id], sigma: Math.sqrt((a.sigma || 1) * (b.sigma || 1)) };
  const base = r() < 0.5 ? a : b;
  g.terreno = base.terreno; g.n = base.n; g.modelo = base.modelo;
  for (const k of Object.keys(RANGOS)) g[k] = r() < 0.5 ? a[k] : b[k];
  return completar(redondear(g), ctx);
}

const nicho = (g) => `${g.terreno}|${g.modelo.id}|${g.n}`;
const MAX_POR_NICHO = 3;

export class Evolucion {
  /**
   * v2 (3-dic-2026). Lo que se vio en 478 generaciones de la v1: desde la 79 toda la población era la MISMA parcela con el
   * MISMO modelo (diversidad 1) y la aptitud apenas se movía. Cambios:
   *  · NICHOS: como mucho 3 individuos por (parcela, modelo, viviendas) → la población no colapsa en un solo proyecto.
   *  · NÚMEROS ALEATORIOS COMUNES: todos los hijos de una generación se verifican con la misma semilla → se comparan entre
   *    sí sin que el ruido de Monte Carlo decida; la élite se reevalúa cada 10 generaciones con otra semilla y su aptitud
   *    es la MEDIA (contra la «maldición del ganador»).
   *  · CRIBA CON INCERTIDUMBRE: si la red es fiable, los hijos se ordenan por predicción + κ·incertidumbre (cota superior
   *    de confianza) y, además, 2 hijos al azar se verifican siempre: así se mide honestamente si la red ordena bien.
   */
  constructor({ semilla = 20261202, tam = 20, hijos = 40, verificar = 6, nSim = 160, explorar = 2, kappa = 0.5 } = {}) {
    Object.assign(this, { tam, hijos, verificar, nSim, explorar, kappa });
    this.r = azar(semilla); this.semilla = semilla;
    this.poblacion = []; this.generacion = 0; this.historia = []; this.zona = null;
  }

  /** evalúa un genoma con Monte Carlo y devuelve la muestra para la red */
  verificarMC(g, semilla) {
    const mc = montecarlo(g, { nSim: this.nSim, semilla });
    g.mc = resumenMC(mc, semilla);
    g.aptitud = mc.aptitud; g.verificado = true; g.evals = 1;
    return { x: rasgos(g), y: objetivos(mc) };
  }
  /** reevaluación con otra semilla: la aptitud pasa a ser la media de todas sus evaluaciones */
  reevaluar(g, semilla) {
    const mc = montecarlo(g, { nSim: this.nSim, semilla });
    g.evals = (g.evals || 1) + 1;
    g.aptitud += (mc.aptitud - g.aptitud) / g.evals;
    return { x: rasgos(g), y: objetivos(mc) };
  }

  /** una generación. red: Red o Conjunto (o null). Devuelve { muestras para la red, resumen } */
  paso(ctx, red = null, { confianzaRed = 0 } = {}) {
    if (!ctx.terrenos.length || !ctx.modelos.length) return { muestras: [], resumen: null };
    const muestras = [];
    const semGen = 100000 + this.generacion * 13 + (this.semilla % 997);
    if (!this.poblacion.length) {
      for (let i = 0; i < this.tam; i++) { const g = genomaAleatorio(ctx, this.r); muestras.push(this.verificarMC(g, semGen)); this.poblacion.push(g); }
    }
    // los terrenos o modelos pueden haber cambiado: se recompletan
    this.poblacion = this.poblacion.filter((g) => ctx.terrenos.some((t) => t.id === g.terreno)).map((g) => completar(g, ctx));
    while (this.poblacion.length < 4) { const g = genomaAleatorio(ctx, this.r); muestras.push(this.verificarMC(g, semGen)); this.poblacion.push(g); }
    this.poblacion.sort((a, b) => b.aptitud - a.aptitud);
    if (this.generacion % 10 === 9) for (const g of this.poblacion.slice(0, 3)) muestras.push(this.reevaluar(g, semGen + 7));
    const torneo = () => { const a = this.r.de(this.poblacion), b = this.r.de(this.poblacion); return a.aptitud >= b.aptitud ? a : b; };
    const fuerza = 1 + Math.max(0, 3 - this.generacion / 10) * 0.3;
    const hijos = [];
    for (let i = 0; i < this.hijos; i++) {
      const h = this.r() < 0.6 ? mutar(cruzar(torneo(), torneo(), ctx, this.r), ctx, this.r, fuerza * 0.5) : mutar(torneo(), ctx, this.r, fuerza);
      hijos.push(this.r() < 0.1 ? genomaAleatorio(ctx, this.r) : h);
    }
    // cribado: la red ordena (con su incertidumbre si es un conjunto) y solo los mejores pasan a Monte Carlo
    let cribadoPor = 'azar (la red aún no es fiable)', elegidos;
    if (red && confianzaRed > 0.3) {
      for (const h of hijos) {
        const x = rasgos(h);
        if (red.incertidumbre) {
          const { media, sd } = red.incertidumbre(x);
          h.pred = desdeObjetivos(media); h.aptitudPred = aptitudPredicha(h.pred);
          h.incertidumbre = 0.4 * sd[1] / 4 + 0.6 * sd[3] / 4 + 0.5 * sd[2] / 2; // misma combinación que la aptitud
        } else { h.pred = desdeObjetivos(red.predecir(x)); h.aptitudPred = aptitudPredicha(h.pred); h.incertidumbre = 0; }
        h.puntua = h.aptitudPred + this.kappa * h.incertidumbre;
      }
      hijos.sort((a, b) => b.puntua - a.puntua);
      const nExp = Math.min(this.explorar, Math.max(0, this.verificar - 1));
      const top = hijos.slice(0, this.verificar - nExp), resto = hijos.slice(this.verificar - nExp);
      for (let i = 0; i < nExp && resto.length; i++) top.push(resto.splice(Math.floor(this.r() * resto.length), 1)[0]);
      elegidos = top;
      cribadoPor = 'red neuronal';
    } else {
      for (let i = hijos.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [hijos[i], hijos[j]] = [hijos[j], hijos[i]]; }
      elegidos = hijos.slice(0, this.verificar);
    }
    elegidos.forEach((h) => muestras.push(this.verificarMC(h, semGen)));
    // precisión del cribado: ¿ordena la red como Monte Carlo? (Pearson y Spearman sobre los verificados)
    const pares = elegidos.filter((h) => h.aptitudPred != null).map((h) => [h.aptitudPred, h.aptitud]);
    const corr = pares.length > 2 ? correlacion(pares) : null;
    // selección con NICHOS: como mucho MAX_POR_NICHO por (parcela, modelo, viviendas)
    const pool = [...this.poblacion, ...elegidos].sort((a, b) => b.aptitud - a.aptitud).filter(unicos());
    const cuenta = new Map(), sel = [], resto = [];
    for (const g of pool) { const k = nicho(g), c = cuenta.get(k) || 0; if (c < MAX_POR_NICHO) { sel.push(g); cuenta.set(k, c + 1); } else resto.push(g); }
    this.poblacion = [...sel, ...resto].slice(0, this.tam).sort((a, b) => b.aptitud - a.aptitud);
    this.generacion++;
    const m = this.poblacion[0];
    const resumen = { gen: this.generacion, ts: new Date().toISOString(), mejor: m.aptitud, media: this.poblacion.reduce((a, g) => a + g.aptitud, 0) / this.poblacion.length,
      anualMejor: m.mc.anual, cvarMejor: m.mc.cvar5, probMejor: m.mc.probPerdida, cribados: hijos.length, verificados: elegidos.length, cribadoPor, correlacionRed: corr, mejorId: m.id,
      diversidad: new Set(this.poblacion.map(nicho)).size, sigmaMedia: this.poblacion.reduce((a, g) => a + (g.sigma || 1), 0) / this.poblacion.length, pares, isla: this.zona };
    this.historia.push({ ...resumen, pares: undefined }); if (this.historia.length > 400) this.historia.shift();
    return { muestras, resumen };
  }

  /** candidatos que superan los umbrales para proponerse */
  candidatos({ anualMin = 0.1, cvarMin = -0.02, probMax = 0.08 } = {}) {
    return this.poblacion.filter((g) => g.verificado && g.mc.anual >= anualMin && g.mc.cvar5 >= cvarMin && g.mc.probPerdida <= probMax);
  }

  exportar() { return { semilla: this.semilla, generacion: this.generacion, poblacion: this.poblacion, historia: this.historia, zona: this.zona }; }
  importar(j) { if (j) { this.generacion = j.generacion || 0; this.poblacion = j.poblacion || []; this.historia = j.historia || []; this.zona = j.zona ?? this.zona; this.r = azar((j.semilla || this.semilla) + this.generacion); } return this; }
}

const resumenMC = (mc, semilla) => ({ anual: mc.anual, anualCapital: mc.anualCapital, aportado: mc.aportado, prestamoCubierto: mc.prestamoCubierto, p5: mc.p5, cvar5: mc.cvar5, probPerdida: mc.probPerdida,
  margen: mc.margen, multiplo: mc.multiplo, capital: mc.capital, deudaPico: mc.deudaPico, grupo: mc.grupo, sobreprecio: mc.sobreprecio, histograma: mc.histograma, nSim: mc.nSim, semilla });

/** los genes financieros de un genoma (los que pueden viajar entre islas) se trasplantan sobre la parcela de otro */
export function trasplantar(donante, base, ctx, r) {
  const g = { ...base, id: 'G-' + idAleatorio(4), padres: [donante.id, base.id], sigma: donante.sigma || 1, evals: 1, mc: undefined, verificado: false };
  for (const k of Object.keys(RANGOS)) g[k] = donante[k];
  return mutar(completar(g, ctx), ctx, r, 0.3);
}

/**
 * ARCHIPIÉLAGO: una población por ZONA (modelo de islas). Cada isla evoluciona con sus parcelas (las reales primero; las
 * simuladas solo donde aún no hay reales) y cada 6 generaciones hay MIGRACIÓN: los genes financieros del mejor de otra isla
 * se prueban en esta. Así el laboratorio puede estudiar a la vez Mallorca, una provincia o todo el país sin que una zona
 * con números fáciles se coma a las demás, y lo aprendido en una zona viaja a las otras.
 */
export class Archipielago {
  constructor({ semilla = 20261202, tam = 14, hijos = 32, verificar = 6, nSim = 160 } = {}) {
    this.opciones = { tam, hijos, verificar, nSim };
    this.semilla = semilla; this.r = azar(semilla + 1);
    this.islas = new Map(); this.generacion = 0; this.historia = []; this.migraciones = 0;
  }
  isla(z) {
    if (!this.islas.has(z)) { let h = 0; for (const c of String(z)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const e = new Evolucion({ ...this.opciones, semilla: this.semilla + (h % 100000) }); e.zona = z; this.islas.set(z, e); }
    return this.islas.get(z);
  }
  /** población de todas las islas, de mejor a peor */
  get poblacion() { return [...this.islas.values()].flatMap((e) => e.poblacion).sort((a, b) => b.aptitud - a.aptitud); }

  /** ctx = { terrenos, modelos, pesos: { zona: peso } }. Evoluciona UNA isla (elegida por peso) y, a veces, migra. */
  paso(ctx, red = null, opts = {}) {
    const porZona = new Map();
    for (const t of ctx.terrenos) { if (!porZona.has(t.zona)) porZona.set(t.zona, []); porZona.get(t.zona).push(t); }
    const zonas = [...porZona.keys()];
    if (!zonas.length || !ctx.modelos.length) return { muestras: [], resumen: null };
    const terrenosDe = (z) => { const ts = porZona.get(z), reales = ts.filter((t) => t.anuncio) /* terrenos reales en venta */; return reales.length ? reales : ts; };
    const peso = (z) => Math.max(0.05, ctx.pesos?.[z] ?? 1);
    const total = zonas.reduce((a, z) => a + peso(z), 0);
    let u = this.r() * total, z = zonas[0];
    for (const q of zonas) { u -= peso(q); if (u <= 0) { z = q; break; } }
    const e = this.isla(z), ctxZ = { terrenos: terrenosDe(z), modelos: ctx.modelos };
    const res = e.paso(ctxZ, red, opts);
    if (!res.resumen) return res;
    this.generacion++;
    let migracion = null;
    if (this.generacion % 6 === 0) {
      const otras = [...this.islas.values()].filter((x) => x !== e && x.poblacion.length);
      if (otras.length && e.poblacion.length) {
        const don = this.r.de(otras).poblacion[0];
        const g = trasplantar(don, e.poblacion[0], ctxZ, this.r);
        res.muestras.push(e.verificarMC(g, 100000 + e.generacion * 13));
        e.poblacion = [...e.poblacion, g].sort((a, b) => b.aptitud - a.aptitud).slice(0, e.tam);
        migracion = { de: don.zona || otras[0].zona, a: z, aptitud: g.aptitud, entra: e.poblacion.includes(g) };
        this.migraciones++;
      }
    }
    const pob = this.poblacion, m = pob[0];
    const resumen = { ...res.resumen, gen: this.generacion, genIsla: res.resumen.gen, isla: z, islas: this.islas.size, migracion,
      mejor: m.aptitud, media: pob.slice(0, 20).reduce((a, g) => a + g.aptitud, 0) / Math.min(20, pob.length), anualMejor: m.mc.anual, cvarMejor: m.mc.cvar5, probMejor: m.mc.probPerdida, mejorId: m.id,
      diversidad: new Set(pob.map(nicho)).size };
    this.historia.push({ ...resumen, pares: undefined }); if (this.historia.length > 400) this.historia.shift();
    return { muestras: res.muestras, resumen };
  }
  candidatos(o) { return [...this.islas.values()].flatMap((e) => e.candidatos(o)); }
  /** quita de todas las islas los genomas que no cumplan fn (p. ej. los de parcelas retiradas) */
  purgar(fn) { for (const e of this.islas.values()) e.poblacion = e.poblacion.filter(fn); }
  resumenIslas() {
    return [...this.islas.values()].map((e) => { const m = e.poblacion[0]; return { zona: e.zona, generacion: e.generacion, individuos: e.poblacion.length, nichos: new Set(e.poblacion.map(nicho)).size,
      mejor: m ? { id: m.id, aptitud: m.aptitud, anual: m.mc?.anual, cvar5: m.mc?.cvar5, probPerdida: m.mc?.probPerdida, modelo: m.modelo.nombre, terreno: m.terreno } : null }; })
      .sort((a, b) => (b.mejor?.aptitud ?? -9) - (a.mejor?.aptitud ?? -9));
  }
  exportar() { return { formato: 'archipielago/1', semilla: this.semilla, generacion: this.generacion, historia: this.historia, migraciones: this.migraciones, islas: Object.fromEntries([...this.islas].map(([z, e]) => [z, e.exportar()])) }; }
  /** importa el archipiélago o, si llega la población única de la v1, la reparte por zonas */
  importar(j) {
    if (!j) return this;
    this.generacion = j.generacion || 0; this.historia = j.historia || []; this.migraciones = j.migraciones || 0;
    if (j.formato === 'archipielago/1') { for (const [z, x] of Object.entries(j.islas || {})) this.isla(z).importar(x); }
    else for (const g of j.poblacion || []) this.isla(g.zona || 'palma').poblacion.push(g);
    for (const e of this.islas.values()) e.poblacion.sort((a, b) => b.aptitud - a.aptitud);
    return this;
  }
}

/**
 * Elige el MEJOR modelo del generador (y nº de viviendas) para una parcela, con los genes financieros dados: prueba todos
 * los que caben con Monte Carlo y la MISMA semilla (comparación justa). Corrige el fallo de la v1, en la que
 * proponer_proyecto elegía un modelo al azar si no se indicaba.
 */
export function optimizarModelo(t, base, modelos, { n = null, nSim = 96, semilla = 31, max = 40 } = {}) {
  const ctx = { terrenos: [t], modelos };
  const evaluados = [];
  const lista = modelosPara(t, 1, ctx).slice().sort((a, b) => b.construida - a.construida);
  const paso = Math.max(1, Math.ceil(lista.length / max));
  for (let i = 0; i < lista.length; i += paso) {
    // cuántas viviendas probar: la indicada, o 1, 2, la mitad y el máximo que cabe
    const mx = nMax(lista[i], t);
    const ns = n ? [Math.min(n, mx)] : [...new Set([1, Math.min(2, mx), Math.ceil(mx / 2), mx])];
    for (const nn of ns) {
      const g = completar({ ...base, id: 'G-' + idAleatorio(4), terreno: t.id, n: nn, modelo: lista[i], padres: [], sigma: 1 }, ctx);
      const mc = montecarlo(g, { nSim, semilla });
      g.mc = resumenMC(mc, semilla); g.aptitud = mc.aptitud; g.verificado = true; g.evals = 1;
      evaluados.push(g);
    }
  }
  evaluados.sort((a, b) => b.aptitud - a.aptitud);
  return { mejor: evaluados[0] || null, evaluados: evaluados.length, alternativas: evaluados.slice(1, 4).map((g) => ({ modelo: g.modelo.nombre, id: g.modelo.id, n: g.n, aptitud: g.aptitud, anual: g.mc.anual, probPerdida: g.mc.probPerdida })) };
}

const unicos = () => { const vistos = new Set(); return (g) => { const k = [g.terreno, g.modelo.id, g.n, g.ventaF.toFixed(2), g.equityPct.toFixed(2), g.factorObra.toFixed(2)].join('|'); if (vistos.has(k)) return false; vistos.add(k); return true; }; };
function correlacion(p) {
  const n = p.length, mx = p.reduce((a, q) => a + q[0], 0) / n, my = p.reduce((a, q) => a + q[1], 0) / n;
  let sxy = 0, sx = 0, sy = 0; for (const [x, y] of p) { sxy += (x - mx) * (y - my); sx += (x - mx) ** 2; sy += (y - my) ** 2; }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : 0;
}
