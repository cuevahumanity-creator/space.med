// Red neuronal propia del laboratorio (sin dependencias): perceptrón multicapa con retropropagación y Adam, que CRECE.
//
// · Capas ocultas con tanh; salida lineal (los objetivos llegan ya normalizados desde el simulador).
// · Adam (β1 0,9 · β2 0,999 · ε 1e-8) por minilotes; pérdida: error cuadrático medio.
// · Crecer a lo ancho conserva la función: las neuronas nuevas entran con pesos de salida a cero (la red predice lo mismo
//   justo después de crecer y gana capacidad). Crecer en profundidad inserta una capa casi identidad (se anota el salto).
// · La política de crecimiento (cuándo) está en PoliticaCrecimiento: si la validación no mejora un 1,5 % en «paciencia»
//   épocas, crece. Todo queda en la historia (pérdidas, arquitectura) para dibujarla.
import { azar } from '../util.mjs';

const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export class Red {
  constructor({ entradas, salidas, ocultas = [8], semilla = 20261202, nombres = {} } = {}) {
    this.r = azar(semilla);
    this.semilla = semilla;
    this.nombres = { entradas: nombres.entradas || [], salidas: nombres.salidas || [] };
    this.capas = [];
    const dims = [entradas, ...ocultas, salidas];
    for (let i = 0; i < dims.length - 1; i++) this.capas.push(this.#capaNueva(dims[i], dims[i + 1]));
    this.t = 0;
    this.#adamCero();
  }

  #capaNueva(nIn, nOut) {
    const esc = Math.sqrt(1 / nIn);
    return { nIn, nOut, W: Array.from({ length: nOut * nIn }, () => gauss(this.r) * esc), b: Array(nOut).fill(0) };
  }
  #adamCero() { this.adam = this.capas.map((c) => ({ mW: Array(c.W.length).fill(0), vW: Array(c.W.length).fill(0), mb: Array(c.nOut).fill(0), vb: Array(c.nOut).fill(0) })); this.t = 0; }

  get arquitectura() { return [this.capas[0].nIn, ...this.capas.map((c) => c.nOut)]; }
  get parametros() { return this.capas.reduce((a, c) => a + c.W.length + c.b.length, 0); }

  /** devuelve las activaciones de todas las capas (la primera es la entrada) */
  adelante(x) {
    const A = [x];
    let a = x;
    this.capas.forEach((c, k) => {
      const z = new Array(c.nOut);
      for (let o = 0; o < c.nOut; o++) { let s = c.b[o]; const f = o * c.nIn; for (let i = 0; i < c.nIn; i++) s += c.W[f + i] * a[i]; z[o] = s; }
      a = k < this.capas.length - 1 ? z.map(Math.tanh) : z;
      A.push(a);
    });
    return A;
  }
  predecir(x) { return this.adelante(x).at(-1); }

  /** error cuadrático medio */
  perdida(X, Y) {
    if (!X.length) return NaN;
    let s = 0, n = 0;
    for (let k = 0; k < X.length; k++) { const p = this.predecir(X[k]); for (let j = 0; j < p.length; j++) { s += (p[j] - Y[k][j]) ** 2; n++; } }
    return s / n;
  }

  /**
   * una época de Adam por minilotes; devuelve la pérdida media de entrenamiento.
   * wd: decaimiento de pesos desacoplado (AdamW) · huber: δ de la pérdida de Huber (null = cuadrática) · idx: subconjunto
   */
  epoca(X, Y, { lote = 32, lr = 0.004, wd = 0, huber = null, idx: sub = null } = {}) {
    const idx = sub ? sub.slice() : X.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    let total = 0;
    for (let ini = 0; ini < idx.length; ini += lote) {
      const sel = idx.slice(ini, ini + lote);
      const gW = this.capas.map((c) => new Array(c.W.length).fill(0)), gb = this.capas.map((c) => new Array(c.nOut).fill(0));
      for (const k of sel) {
        const A = this.adelante(X[k]);
        const sal = A.at(-1);
        // Huber: cuadrática cerca de cero, lineal en las colas (un escenario extremo no arrastra a toda la red)
        let d = sal.map((p, j) => { const e = p - Y[k][j]; return (huber && Math.abs(e) > huber ? 2 * huber * Math.sign(e) : 2 * e) / sal.length; });
        total += sal.reduce((a, p, j) => { const e = Math.abs(p - Y[k][j]); return a + (huber && e > huber ? huber * (2 * e - huber) : e * e); }, 0) / sal.length;
        for (let L = this.capas.length - 1; L >= 0; L--) {
          const c = this.capas[L], ent = A[L];
          for (let o = 0; o < c.nOut; o++) { gb[L][o] += d[o]; const f = o * c.nIn; for (let i = 0; i < c.nIn; i++) gW[L][f + i] += d[o] * ent[i]; }
          if (L > 0) {
            const dPrev = new Array(c.nIn).fill(0);
            for (let o = 0; o < c.nOut; o++) { const f = o * c.nIn; for (let i = 0; i < c.nIn; i++) dPrev[i] += c.W[f + i] * d[o]; }
            d = dPrev.map((v, i) => v * (1 - ent[i] * ent[i])); // derivada de tanh
          }
        }
      }
      this.#pasoAdam(gW, gb, sel.length, lr, wd);
    }
    return total / Math.max(1, idx.length);
  }

  #pasoAdam(gW, gb, n, lr, wd = 0, b1 = 0.9, b2 = 0.999, eps = 1e-8) {
    this.t++;
    const c1 = 1 - b1 ** this.t, c2 = 1 - b2 ** this.t;
    this.capas.forEach((c, L) => {
      const s = this.adam[L];
      for (let i = 0; i < c.W.length; i++) { const g = gW[L][i] / n; s.mW[i] = b1 * s.mW[i] + (1 - b1) * g; s.vW[i] = b2 * s.vW[i] + (1 - b2) * g * g; c.W[i] -= (lr * (s.mW[i] / c1)) / (Math.sqrt(s.vW[i] / c2) + eps) + lr * wd * c.W[i]; }
      for (let i = 0; i < c.nOut; i++) { const g = gb[L][i] / n; s.mb[i] = b1 * s.mb[i] + (1 - b1) * g; s.vb[i] = b2 * s.vb[i] + (1 - b2) * g * g; c.b[i] -= (lr * (s.mb[i] / c1)) / (Math.sqrt(s.vb[i] / c2) + eps); }
    });
  }

  /** añade k neuronas a la capa oculta h (0 = la primera). Conserva la función: pesos de salida nuevos a cero. */
  crecerAncho(h, k = 4) {
    if (h < 0 || h >= this.capas.length - 1) throw new Error('Capa oculta no válida');
    const c = this.capas[h], sig = this.capas[h + 1], esc = Math.sqrt(1 / c.nIn) * 0.5;
    for (let j = 0; j < k; j++) { for (let i = 0; i < c.nIn; i++) c.W.push(gauss(this.r) * esc); c.b.push(0); }
    c.nOut += k;
    const W2 = [];
    for (let o = 0; o < sig.nOut; o++) { for (let i = 0; i < sig.nIn; i++) W2.push(sig.W[o * sig.nIn + i]); for (let j = 0; j < k; j++) W2.push(0); }
    sig.W = W2; sig.nIn += k;
    this.#adamCero();
  }

  /** inserta una capa oculta nueva (identidad) antes de la salida */
  crecerProfundidad() {
    const ult = this.capas.length - 1, n = this.capas[ult].nIn;
    const W = Array(n * n).fill(0); for (let i = 0; i < n; i++) W[i * n + i] = 1;
    this.capas.splice(ult, 0, { nIn: n, nOut: n, W, b: Array(n).fill(0) });
    this.#adamCero();
  }

  /** añade k entradas con pesos a cero: la red calcula EXACTAMENTE lo mismo y puede aprender a usarlas */
  crecerEntradas(k) {
    if (k <= 0) return;
    const c = this.capas[0], W = [];
    for (let o = 0; o < c.nOut; o++) { for (let i = 0; i < c.nIn; i++) W.push(c.W[o * c.nIn + i]); for (let j = 0; j < k; j++) W.push(0); }
    c.W = W; c.nIn += k;
    this.nombres.entradas = this.nombres.entradas || [];
    this.#adamCero();
  }

  /** poda las k neuronas menos importantes de la capa oculta h (importancia = ‖pesos de entrada‖ · ‖pesos de salida‖) */
  podar(h, k = 2) {
    if (h < 0 || h >= this.capas.length - 1) throw new Error('Capa oculta no válida');
    const c = this.capas[h], sig = this.capas[h + 1];
    const quita = Math.min(k, c.nOut - 4); if (quita <= 0) return 0;
    const imp = Array.from({ length: c.nOut }, (_, j) => {
      let a = 0, b = 0; for (let i = 0; i < c.nIn; i++) a += c.W[j * c.nIn + i] ** 2; for (let o = 0; o < sig.nOut; o++) b += sig.W[o * sig.nIn + j] ** 2;
      return { j, v: Math.sqrt(a) * Math.sqrt(b) };
    }).sort((x, y) => x.v - y.v).slice(0, quita).map((x) => x.j);
    const fuera = new Set(imp), quedan = [...Array(c.nOut).keys()].filter((j) => !fuera.has(j));
    c.W = quedan.flatMap((j) => c.W.slice(j * c.nIn, (j + 1) * c.nIn)); c.b = quedan.map((j) => c.b[j]); c.nOut = quedan.length;
    const W2 = []; for (let o = 0; o < sig.nOut; o++) for (const j of quedan) W2.push(sig.W[o * sig.nIn + j]);
    sig.W = W2; sig.nIn = quedan.length;
    this.#adamCero();
    return quita;
  }

  /** transforma la salida y → a·y + c (por componente) sin reentrenar: se usa al cambiar la normalización de objetivos */
  reescalarSalida(a, c) {
    const L = this.capas.at(-1);
    for (let o = 0; o < L.nOut; o++) { for (let i = 0; i < L.nIn; i++) L.W[o * L.nIn + i] *= a[o]; L.b[o] = L.b[o] * a[o] + c[o]; }
    this.#adamCero();
  }

  exportar() { return { formato: 'cueva-lab-red/1', semilla: this.semilla, nombres: this.nombres, capas: this.capas.map((c) => ({ nIn: c.nIn, nOut: c.nOut, W: c.W, b: c.b })) }; }
  static importar(j) {
    const r = new Red({ entradas: j.capas[0].nIn, salidas: j.capas.at(-1).nOut, ocultas: [], semilla: j.semilla, nombres: j.nombres });
    r.capas = j.capas.map((c) => ({ nIn: c.nIn, nOut: c.nOut, W: [...c.W], b: [...c.b] }));
    r.#adamCero();
    return r;
  }
}

/** decide cuándo crece la red: la validación se estanca → más neuronas; ancho al tope → otra capa; todo al tope → madura */
export class PoliticaCrecimiento {
  constructor({ paciencia = 25, mejoraMin = 0.015, anchoMax = 24, capasMax = 4 } = {}) {
    Object.assign(this, { paciencia, mejoraMin, anchoMax, capasMax });
    this.mejor = Infinity; this.sinMejora = 0;
  }
  /** devuelve null o { tipo: 'ancho'|'profundidad', capa } tras aplicar el crecimiento a la red */
  observar(red, perdidaVal) {
    if (!Number.isFinite(perdidaVal)) return null;
    if (perdidaVal < this.mejor * (1 - this.mejoraMin)) { this.mejor = perdidaVal; this.sinMejora = 0; return null; }
    if (++this.sinMejora < this.paciencia) return null;
    this.sinMejora = 0; this.mejor = perdidaVal;
    const ocultas = red.capas.slice(0, -1);
    const h = ocultas.reduce((m, c, i) => (c.nOut < ocultas[m].nOut ? i : m), 0);
    if (ocultas[h].nOut < this.anchoMax) { red.crecerAncho(h, 4); return { tipo: 'ancho', capa: h, neuronas: 4 }; }
    if (ocultas.length < this.capasMax) { red.crecerProfundidad(); return { tipo: 'profundidad', capa: ocultas.length }; }
    return null;
  }
  exportar() { return { mejor: this.mejor, sinMejora: this.sinMejora }; }
  importar(j) { if (j) { this.mejor = j.mejor ?? Infinity; this.sinMejora = j.sinMejora || 0; } return this; }
}

// ————————————————————————————————————————————————————————————————————————————————————————————————————————————————
// CONJUNTO DE REDES (v2, 3-dic-2026) — lo que aprendió el laboratorio con 957 turnos de la red única:
//  · la red decía 99 % de «confianza» (1 − error/varianza en TODO el conjunto) pero, donde decide (los hijos de la élite,
//    todos parecidos), su criba casi no se parecía a Monte Carlo (correlación media 0,02). La confianza global engañaba.
//  · creció hasta el tope (4 capas de 26) y sobreajustaba (validación 3× el error de entrenamiento); el margen tiene
//    colas de hasta −9 desviaciones que dominaban el error cuadrático.
// Respuesta:
//  · K redes con remuestreo (cada escenario cae «dentro» o «fuera» de cada red según un hash estable): cada una se valida
//    con lo que NO ha visto (fuera de bolsa) → error honesto, y la dispersión entre redes mide la INCERTIDUMBRE.
//  · objetivos normalizados con estadísticos robustos (mediana e IQR) y pérdida de Huber: las colas no mandan.
//  · AdamW (decaimiento de pesos) contra el sobreajuste.
//  · ENTRENAMIENTO POBLACIONAL (PBT): cada cierto número de entrenamientos, la peor red se sustituye por una copia de la
//    mejor con hiperparámetros mutados y una mutación de arquitectura decidida por el diagnóstico: si la mejor sobreajusta
//    → poda y más decaimiento; si va justa → crece (ancho o profundidad) dentro de un tope de parámetros que depende de
//    cuántos escenarios hay. La arquitectura ya no solo crece: evoluciona.
//  · la red histórica (v1) NO se pierde: entra como miembro con sus entradas ampliadas a cero (misma función).
// ————————————————————————————————————————————————————————————————————————————————————————————————————————————————
const bolsa = (id, k) => { const s = Math.sin(id * 12.9898 + (k + 1) * 78.233) * 43758.5453; return s - Math.floor(s); };
const ARQ_INICIALES = [[12], [16], [12, 8], [20, 10], [8]];

export class Conjunto {
  constructor({ entradas, salidas, K = 5, semilla = 20261203, nombres = {}, huber = 1, pbtCada = 8, sinMiembros = false } = {}) {
    Object.assign(this, { entradas, salidas, K, semilla, huber, pbtCada });
    this.nombres = { entradas: nombres.entradas || [], salidas: nombres.salidas || [] };
    this.r = azar(semilla);
    this.norm = { my: Array(salidas).fill(0), sy: Array(salidas).fill(1) };
    this.miembros = []; this.entrenos = 0; this.eventos = []; this.diag = null; this.siguienteId = 0;
    if (!sinMiembros) for (let k = 0; k < K; k++) this.miembros.push(this.#nuevo(ARQ_INICIALES[k % ARQ_INICIALES.length]));
  }

  #nuevo(ocultas, origen = 'inicial') {
    const id = 'M' + ++this.siguienteId;
    return { id, red: new Red({ entradas: this.entradas, salidas: this.salidas, ocultas, semilla: this.semilla + this.siguienteId * 7919, nombres: this.nombres }),
      hp: { lr: 0.003, wd: 1e-4, lote: 32 }, val: null, ent: null, edad: 0, origen };
  }

  /** crea el conjunto a partir de la red histórica (v1): entra como un miembro más, con las entradas nuevas a cero */
  static desdeRed(red, opciones = {}) {
    const c = new Conjunto({ ...opciones, sinMiembros: true });
    const vieja = Red.importar(red.exportar());
    vieja.crecerEntradas(c.entradas - vieja.capas[0].nIn);
    vieja.nombres = c.nombres;
    c.miembros.push({ id: 'M' + ++c.siguienteId, red: vieja, hp: { lr: 0.002, wd: 1e-4, lote: 32 }, val: null, ent: null, edad: 0, origen: `red histórica v1 (${red.arquitectura.join('-')})` });
    for (let k = 1; k < c.K; k++) c.miembros.push(c.#nuevo(ARQ_INICIALES[(k - 1) % ARQ_INICIALES.length]));
    return c;
  }

  /** el mejor miembro (menor error fuera de bolsa) */
  get mejor() { return this.miembros.reduce((m, x) => ((x.val ?? Infinity) < (m.val ?? Infinity) ? x : m), this.miembros[0]); }
  get arquitectura() { return this.mejor.red.arquitectura; }
  get parametros() { return this.miembros.reduce((a, m) => a + m.red.parametros, 0); }
  get capas() { return this.mejor.red.capas; }
  /** activaciones del mejor miembro (para dibujarlas; su salida va normalizada) */
  adelante(x) { return this.mejor.red.adelante(x); }

  #desnorm(yn) { return yn.map((v, j) => v * this.norm.sy[j] + this.norm.my[j]); }
  predecirTodos(x) { return this.miembros.map((m) => this.#desnorm(m.red.predecir(x))); }
  predecir(x) { const P = this.predecirTodos(x); return P[0].map((_, j) => P.reduce((a, p) => a + p[j], 0) / P.length); }
  /** media y desviación entre miembros (la incertidumbre del conjunto) */
  incertidumbre(x) {
    const P = this.predecirTodos(x), media = P[0].map((_, j) => P.reduce((a, p) => a + p[j], 0) / P.length);
    return { media, sd: media.map((m, j) => Math.sqrt(P.reduce((a, p) => a + (p[j] - m) ** 2, 0) / P.length)) };
  }

  /** normalización robusta de los objetivos; si cambia, reescala la salida de cada miembro para que no cambie su función */
  #normalizar(Y) {
    const my = [], sy = [];
    for (let j = 0; j < this.salidas; j++) {
      const v = Y.map((y) => y[j]).sort((a, b) => a - b), q = (p) => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1)))];
      my.push(q(0.5)); sy.push(Math.max(1e-3, (q(0.75) - q(0.25)) / 1.349));
    }
    const cambia = my.some((m, j) => Math.abs(m - this.norm.my[j]) > 0.02 * this.norm.sy[j] || Math.abs(sy[j] / this.norm.sy[j] - 1) > 0.02);
    if (!cambia) return;
    const a = sy.map((s, j) => this.norm.sy[j] / s), c = my.map((m, j) => (this.norm.my[j] - m) / sy[j]);
    for (const m of this.miembros) m.red.reescalarSalida(a, c);
    this.norm = { my, sy };
  }

  /**
   * entrena todos los miembros. X, Y: escenarios; ids: identificador estable de cada escenario (decide la bolsa).
   * Devuelve el diagnóstico: error fuera de bolsa del conjunto, R² por salida y el evento de PBT si lo hubo.
   */
  entrenar(X, Y, ids, { epocas = 2 } = {}) {
    if (X.length < 24) return null;
    this.#normalizar(Y);
    const Yn = Y.map((y) => y.map((v, j) => Math.max(-6, Math.min(6, (v - this.norm.my[j]) / this.norm.sy[j]))));
    const oobSuma = X.map(() => Array(this.salidas).fill(0)), oobN = X.map(() => 0);
    this.miembros.forEach((m, k) => {
      const dentro = [], fuera = [];
      ids.forEach((id, i) => (bolsa(id, k) < 0.8 ? dentro : fuera).push(i));
      let ent = 0; for (let e = 0; e < epocas; e++) ent = m.red.epoca(X, Yn, { lote: m.hp.lote, lr: m.hp.lr, wd: m.hp.wd, huber: this.huber, idx: dentro });
      let s = 0, n = 0;
      for (const i of fuera) { const p = m.red.predecir(X[i]); p.forEach((v, j) => { s += (v - Yn[i][j]) ** 2; n++; oobSuma[i][j] += v; }); oobN[i]++; }
      const val = n ? s / n : null;
      m.val = val == null ? m.val : m.val == null ? val : 0.7 * m.val + 0.3 * val; m.ent = ent; m.edad++;
    });
    // error fuera de bolsa del CONJUNTO y R² por salida
    const r2 = [], conOob = X.map((_, i) => i).filter((i) => oobN[i] > 0);
    let sse = 0, cuenta = 0;
    for (let j = 0; j < this.salidas; j++) {
      const ys = conOob.map((i) => Yn[i][j]), media = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
      let e = 0, t = 0; conOob.forEach((i, q) => { const p = oobSuma[i][j] / oobN[i]; e += (p - ys[q]) ** 2; t += (ys[q] - media) ** 2; });
      r2.push(t > 0 ? 1 - e / t : 0); sse += e; cuenta += conOob.length;
    }
    this.entrenos++;
    const evento = this.entrenos % this.pbtCada === 0 ? this.#pbt(X.length) : null;
    this.diag = { ent: this.miembros.reduce((a, m) => a + (m.ent || 0), 0) / this.miembros.length, val: cuenta ? sse / cuenta : null, r2, r2medio: r2.reduce((a, b) => a + b, 0) / r2.length, evento,
      miembros: this.resumenMiembros() };
    return this.diag;
  }

  resumenMiembros() { const mj = this.mejor; return this.miembros.map((m) => ({ id: m.id, arquitectura: m.red.arquitectura, parametros: m.red.parametros, val: m.val, ent: m.ent, hp: m.hp, edad: m.edad, origen: m.origen, mejor: m === mj })); }

  /** PBT: explota (copia la mejor sobre la peor) y explora (muta hiperparámetros y arquitectura según el diagnóstico) */
  #pbt(nMuestras) {
    const orden = this.miembros.filter((m) => m.val != null).sort((a, b) => a.val - b.val);
    if (orden.length < 2) return null;
    const mejor = orden[0], peor = orden.at(-1);
    if (peor.val < mejor.val * 1.05) return null; // todas igual de buenas: nada que explotar
    const red = Red.importar(mejor.red.exportar()); red.r = azar(this.r.ent(1, 1e9));
    const hp = { lr: clamp(mejor.hp.lr * (this.r() < 0.5 ? 0.75 : 1.35), 3e-4, 0.02), wd: clamp(mejor.hp.wd * (this.r() < 0.5 ? 0.5 : 2), 1e-6, 1e-2), lote: this.r() < 0.2 ? (mejor.hp.lote === 32 ? 16 : 32) : mejor.hp.lote };
    const brecha = mejor.val / Math.max(1e-9, mejor.ent || mejor.val), tope = Math.max(300, nMuestras * 1.5);
    const ocultas = red.capas.slice(0, -1);
    let mutacion = 'hiperparámetros';
    if (brecha > 1.8 && ocultas.some((c) => c.nOut > 6)) { const h = ocultas.reduce((m, c, i) => (c.nOut > ocultas[m].nOut ? i : m), 0); red.podar(h, 2); hp.wd = clamp(hp.wd * 2, 1e-6, 1e-2); mutacion = `poda (sobreajuste ${brecha.toFixed(1)}×)`; }
    else if (brecha < 1.3 && red.parametros < tope) {
      const h = ocultas.reduce((m, c, i) => (c.nOut < ocultas[m].nOut ? i : m), 0);
      if (ocultas[h].nOut < 24) { red.crecerAncho(h, 4); mutacion = 'crece a lo ancho (va justa)'; } else if (ocultas.length < 3) { red.crecerProfundidad(); mutacion = 'crece en profundidad (va justa)'; }
    }
    const id = 'M' + ++this.siguienteId;
    const ev = { ts: new Date().toISOString(), entreno: this.entrenos, tipo: 'pbt', de: mejor.id, sustituye: peor.id, a: id, mutacion, arquitectura: red.arquitectura, valMejor: mejor.val, valPeor: peor.val, hp };
    Object.assign(peor, { id, red, hp, val: mejor.val, ent: mejor.ent, edad: 0, origen: `copia de ${mejor.id}: ${mutacion}` });
    this.eventos.push(ev); if (this.eventos.length > 60) this.eventos.shift();
    return ev;
  }

  exportar() {
    return { formato: 'cueva-lab-conjunto/1', entradas: this.entradas, salidas: this.salidas, K: this.K, semilla: this.semilla, nombres: this.nombres, huber: this.huber, pbtCada: this.pbtCada,
      norm: this.norm, entrenos: this.entrenos, siguienteId: this.siguienteId, eventos: this.eventos, diag: this.diag ? { ...this.diag, miembros: undefined } : null,
      miembros: this.miembros.map((m) => ({ id: m.id, hp: m.hp, val: m.val, ent: m.ent, edad: m.edad, origen: m.origen, red: m.red.exportar() })) };
  }
  static importar(j) {
    const c = new Conjunto({ entradas: j.entradas, salidas: j.salidas, K: j.K, semilla: j.semilla, nombres: j.nombres, huber: j.huber, pbtCada: j.pbtCada, sinMiembros: true });
    Object.assign(c, { norm: j.norm, entrenos: j.entrenos || 0, siguienteId: j.siguienteId || 0, eventos: j.eventos || [], diag: j.diag || null });
    c.miembros = j.miembros.map((m) => ({ ...m, red: Red.importar(m.red) }));
    return c;
  }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** correlación de rangos de Spearman: ¿ordena la red como Monte Carlo? (lo que importa para cribar) */
export function spearman(pares) {
  const n = pares.length; if (n < 3) return null;
  const rangos = (k) => { const o = pares.map((p, i) => [p[k], i]).sort((a, b) => a[0] - b[0]); const r = Array(n); let i = 0; while (i < n) { let j = i; while (j + 1 < n && o[j + 1][0] === o[i][0]) j++; for (let q = i; q <= j; q++) r[o[q][1]] = (i + j) / 2; i = j + 1; } return r; };
  const a = rangos(0), b = rangos(1), ma = (n - 1) / 2;
  let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - ma); saa += (a[i] - ma) ** 2; sbb += (b[i] - ma) ** 2; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
}
