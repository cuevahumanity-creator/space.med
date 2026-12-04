// Autoencoder propio (sin dependencias): perceptrón simétrico d → … → latente → … → d, tanh en las capas ocultas y salida
// lineal, error cuadrático medio, retropropagación y Adam. Determinista con semilla (mulberry32 de util.mjs).
// Y k-medias++ con reinicios para segmentar en el espacio latente, más una PCA 2D para dibujarlo.
import { azar, sha256 } from '../util.mjs';

export class Autoencoder {
  /** tam: p. ej. [15, 10, 3, 10, 15]; la capa más estrecha es la latente */
  constructor(tam, { semilla = 20261202 } = {}) {
    this.tam = tam; this.r = azar(semilla);
    this.lat = tam.indexOf(Math.min(...tam));
    this.W = []; this.b = [];
    for (let l = 0; l < tam.length - 1; l++) {
      const a = Math.sqrt(6 / (tam[l] + tam[l + 1]));
      this.W.push(Array.from({ length: tam[l + 1] }, () => Array.from({ length: tam[l] }, () => (this.r() * 2 - 1) * a)));
      this.b.push(new Array(tam[l + 1]).fill(0));
    }
    this.adam = { t: 0, mW: this.W.map((m) => m.map((f) => f.map(() => 0))), vW: this.W.map((m) => m.map((f) => f.map(() => 0))), mb: this.b.map((v) => v.map(() => 0)), vb: this.b.map((v) => v.map(() => 0)) };
  }
  adelante(x) {
    const a = [x]; const L = this.W.length;
    for (let l = 0; l < L; l++) {
      const W = this.W[l], b = this.b[l], prev = a[l], out = new Array(W.length);
      for (let i = 0; i < W.length; i++) { let s = b[i]; const f = W[i]; for (let j = 0; j < f.length; j++) s += f[j] * prev[j]; out[i] = l < L - 1 ? Math.tanh(s) : s; }
      a.push(out);
    }
    return a;
  }
  reconstruir(x) { return this.adelante(x).at(-1); }
  codificar(x) { return this.adelante(x)[this.lat]; }
  /** error por rasgo (cuadrado) y medio */
  errores(x) { const y = this.reconstruir(x); const e = x.map((v, i) => (v - y[i]) ** 2); return { porRasgo: e, medio: e.reduce((s, v) => s + v, 0) / e.length, y }; }

  /** recorte: fracción de ejemplos con más error que, tras el calentamiento, no aportan gradiente (autoencoder robusto: así no
   *  «memoriza» a los atípicos que luego tiene que señalar) */
  entrenar(X, { epocas = 600, lr = 0.01, lote = 16, b1 = 0.9, b2 = 0.999, eps = 1e-8, l2 = 1e-4, cada = 10, recorte = 0, calentamiento = 0.2 } = {}) {
    const historia = []; const L = this.W.length, n = X.length, d = this.tam[0];
    const idx = X.map((_, i) => i);
    for (let ep = 0; ep < epocas; ep++) {
      let limite = Infinity;
      if (recorte > 0 && ep >= epocas * calentamiento) { const e = X.map((x) => this.errores(x).medio).sort((a, b) => a - b); limite = e[Math.min(e.length - 1, Math.floor((1 - recorte) * e.length))]; }
      for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      for (let k = 0; k < n; k += lote) {
        const gW = this.W.map((m) => m.map((f) => f.map(() => 0))), gb = this.b.map((v) => v.map(() => 0));
        const B = idx.slice(k, k + lote).filter((s) => limite === Infinity || this.errores(X[s]).medio < limite);
        if (!B.length) continue;
        for (const s of B) {
          const a = this.adelante(X[s]);
          let delta = a[L].map((y, i) => (2 * (y - X[s][i])) / d);
          for (let l = L - 1; l >= 0; l--) {
            const prev = a[l];
            for (let i = 0; i < delta.length; i++) { gb[l][i] += delta[i]; const g = gW[l][i]; for (let j = 0; j < prev.length; j++) g[j] += delta[i] * prev[j]; }
            if (l > 0) { const nd = new Array(prev.length).fill(0); for (let i = 0; i < delta.length; i++) { const f = this.W[l][i]; for (let j = 0; j < prev.length; j++) nd[j] += f[j] * delta[i]; } delta = nd.map((v, j) => v * (1 - prev[j] * prev[j])); }
          }
        }
        // Adam
        const A = this.adam; A.t++;
        const c1 = 1 - b1 ** A.t, c2 = 1 - b2 ** A.t;
        for (let l = 0; l < L; l++) {
          for (let i = 0; i < this.W[l].length; i++) {
            for (let j = 0; j < this.W[l][i].length; j++) {
              const g = gW[l][i][j] / B.length + l2 * this.W[l][i][j];
              A.mW[l][i][j] = b1 * A.mW[l][i][j] + (1 - b1) * g; A.vW[l][i][j] = b2 * A.vW[l][i][j] + (1 - b2) * g * g;
              this.W[l][i][j] -= (lr * (A.mW[l][i][j] / c1)) / (Math.sqrt(A.vW[l][i][j] / c2) + eps);
            }
            const g = gb[l][i] / B.length;
            A.mb[l][i] = b1 * A.mb[l][i] + (1 - b1) * g; A.vb[l][i] = b2 * A.vb[l][i] + (1 - b2) * g * g;
            this.b[l][i] -= (lr * (A.mb[l][i] / c1)) / (Math.sqrt(A.vb[l][i] / c2) + eps);
          }
        }
      }
      if (ep % cada === 0 || ep === epocas - 1) historia.push([ep, X.reduce((s, x) => s + this.errores(x).medio, 0) / n]);
    }
    return historia;
  }
  huella() { return sha256(JSON.stringify({ tam: this.tam, W: this.W, b: this.b })); }
  parametros() { return this.W.reduce((s, m, l) => s + m.length * m[0].length + this.b[l].length, 0); }
}

const dist2 = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

/** k-medias++ con varios reinicios; devuelve la mejor (menor inercia) */
export function kmedias(P, k, { semilla = 7, reinicios = 6, iter = 60 } = {}) {
  const r = azar(semilla); let mejor = null;
  if (P.length <= k) return { k: P.length, asignacion: P.map((_, i) => i), centros: P.map((p) => p.slice()), inercia: 0 };
  for (let rep = 0; rep < reinicios; rep++) {
    const C = [P[Math.floor(r() * P.length)].slice()];
    while (C.length < k) {
      const d = P.map((p) => Math.min(...C.map((c) => dist2(p, c)))); const tot = d.reduce((a, b) => a + b, 0);
      let u = r() * tot, i = 0; while (i < d.length - 1 && (u -= d[i]) > 0) i++; C.push(P[i].slice());
    }
    let asig = new Array(P.length).fill(-1);
    for (let it = 0; it < iter; it++) {
      const nueva = P.map((p) => { let m = 0, md = Infinity; C.forEach((c, j) => { const dd = dist2(p, c); if (dd < md) { md = dd; m = j; } }); return m; });
      const cambio = nueva.some((v, i) => v !== asig[i]); asig = nueva;
      for (let j = 0; j < k; j++) { const m = P.filter((_, i) => asig[i] === j); if (m.length) C[j] = m[0].map((_, d) => m.reduce((s, p) => s + p[d], 0) / m.length); }
      if (!cambio) break;
    }
    const inercia = P.reduce((s, p, i) => s + dist2(p, C[asig[i]]), 0);
    if (!mejor || inercia < mejor.inercia) mejor = { k, asignacion: asig, centros: C, inercia };
  }
  return mejor;
}

/** silueta media (calidad de la segmentación, de −1 a 1) */
export function silueta(P, asig) {
  const k = Math.max(...asig) + 1; if (k < 2) return 0;
  const s = P.map((p, i) => {
    const media = (j) => { const m = P.filter((_, x) => asig[x] === j && x !== i); return m.length ? m.reduce((t, q) => t + Math.sqrt(dist2(p, q)), 0) / m.length : 0; };
    const a = media(asig[i]); let b = Infinity; for (let j = 0; j < k; j++) if (j !== asig[i]) { const m = media(j); if (m > 0) b = Math.min(b, m); }
    return !Number.isFinite(b) || Math.max(a, b) === 0 ? 0 : (b - a) / Math.max(a, b);
  });
  return s.reduce((a, b) => a + b, 0) / s.length;
}

/** PCA a 2D por iteración de potencias (para dibujar el espacio latente) */
export function pca2(P) {
  const d = P[0].length, n = P.length, mu = P[0].map((_, j) => P.reduce((s, p) => s + p[j], 0) / n);
  const X = P.map((p) => p.map((v, j) => v - mu[j]));
  const C = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => X.reduce((s, x) => s + x[i] * x[j], 0) / n));
  const comp = []; let M = C.map((f) => f.slice());
  for (let c = 0; c < Math.min(2, d); c++) {
    let v = Array.from({ length: d }, (_, i) => 1 / Math.sqrt(d) + i * 1e-3);
    for (let it = 0; it < 200; it++) { const w = M.map((f) => f.reduce((s, x, j) => s + x * v[j], 0)); const nn = Math.hypot(...w) || 1; v = w.map((x) => x / nn); }
    const lam = v.reduce((s, x, i) => s + x * M[i].reduce((t, y, j) => t + y * v[j], 0), 0);
    comp.push(v); M = M.map((f, i) => f.map((x, j) => x - lam * v[i] * v[j]));
  }
  return X.map((x) => comp.map((v) => x.reduce((s, y, j) => s + y * v[j], 0)));
}
