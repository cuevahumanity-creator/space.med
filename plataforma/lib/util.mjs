// Utilidades comunes de space.med (sin dependencias).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/** JSON canónico: claves ordenadas a todos los niveles (lo que se firma y se encadena) */
export function canon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
}
export const sha256 = (d) => crypto.createHash('sha256').update(d).digest('hex');
export const sha256Bytes = (b) => crypto.createHash('sha256').update(b).digest();

export function escribirAtomico(fich, texto) {
  fs.mkdirSync(path.dirname(fich), { recursive: true });
  const tmp = fich + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, texto);
  fs.renameSync(tmp, fich);
}

export const ahora = () => new Date().toISOString();
export const idAleatorio = (n = 8) => crypto.randomBytes(n).toString('hex');

/** PRNG determinista (mulberry32) para que la demostración salga igual en cada siembra */
export function azar(semilla = 20261202) {
  let a = semilla >>> 0;
  const r = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.ent = (min, max) => min + Math.floor(r() * (max - min + 1));
  r.de = (arr) => arr[Math.floor(r() * arr.length)];
  r.bytes = (n) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = Math.floor(r() * 256); return o; };
  return r;
}

export class ErrorApi extends Error {
  constructor(estado, mensaje, extra) { super(mensaje); this.estado = estado; this.extra = extra; }
}
export const fallo = (estado, mensaje, extra) => { throw new ErrorApi(estado, mensaje, extra); };

/** céntimos → «1.234,56 €» */
export const eur = (c) => (c / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
export const DIA = 86400000;
