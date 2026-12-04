// secp256k1 + utilidades Ethereum (EIP-191 personal_sign, EIP-55, recuperación de la dirección). Sin dependencias.
// Mismo módulo en Node (verificar) y en el navegador (billetera de desarrollo «space.med dev» que firma en el dispositivo).
// Prueba conocida: clave privada 1 → 0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf (test/cripto.test.mjs).
import { keccak256, hex, deHex, aBytes } from './keccak.mjs';

const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

const mod = (a, m = P) => { const r = a % m; return r >= 0n ? r : r + m; };
function inv(a, m = P) {
  let [r0, r1] = [mod(a, m), m], [s0, s1] = [1n, 0n];
  while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  if (r0 !== 1n) throw new Error('sin inverso');
  return mod(s0, m);
}
function pow(b, e, m = P) { let r = 1n; b = mod(b, m); while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; }

// —— puntos en coordenadas jacobianas (X, Y, Z); el infinito tiene Z = 0 ——
const INF = [0n, 1n, 0n];
function dbl([X, Y, Z]) {
  if (Z === 0n || Y === 0n) return INF;
  const YY = mod(Y * Y), S = mod(4n * X * YY), M = mod(3n * X * X);
  const X3 = mod(M * M - 2n * S);
  return [X3, mod(M * (S - X3) - 8n * YY * YY), mod(2n * Y * Z)];
}
function add(p, q) {
  if (p[2] === 0n) return q; if (q[2] === 0n) return p;
  const [X1, Y1, Z1] = p, [X2, Y2, Z2] = q;
  const Z1Z1 = mod(Z1 * Z1), Z2Z2 = mod(Z2 * Z2);
  const U1 = mod(X1 * Z2Z2), U2 = mod(X2 * Z1Z1), S1 = mod(Y1 * Z2 * Z2Z2), S2 = mod(Y2 * Z1 * Z1Z1);
  if (U1 === U2) return S1 === S2 ? dbl(p) : INF;
  const H = mod(U2 - U1), R = mod(S2 - S1), HH = mod(H * H), HHH = mod(H * HH), V = mod(U1 * HH);
  const X3 = mod(R * R - HHH - 2n * V);
  return [X3, mod(R * (V - X3) - S1 * HHH), mod(H * Z1 * Z2)];
}
function mul(k, pt) { let r = INF, a = pt; while (k > 0n) { if (k & 1n) r = add(r, a); a = dbl(a); k >>= 1n; } return r; }
function afin([X, Y, Z]) { if (Z === 0n) return null; const zi = inv(Z), zi2 = mod(zi * zi); return [mod(X * zi2), mod(Y * zi2 * zi)]; }
const G = [GX, GY, 1n];

const bigDe = (b) => BigInt('0x' + (hex(b) || '0'));
const a32 = (n) => deHex(n.toString(16).padStart(64, '0'));

/** dirección (EIP-55) de una clave pública sin comprimir [x, y] */
function direccionDePub(x, y) {
  const pub = new Uint8Array(64); pub.set(a32(x), 0); pub.set(a32(y), 32);
  return checksum('0x' + hex(keccak256(pub).slice(12)));
}

/** EIP-55: mayúsculas según el keccak de la dirección en minúsculas */
export function checksum(dir) {
  const d = String(dir).toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{40}$/.test(d)) throw new TypeError('dirección no válida');
  const h = hex(keccak256(d));
  let o = '0x';
  for (let i = 0; i < 40; i++) o += parseInt(h[i], 16) >= 8 ? d[i].toUpperCase() : d[i];
  return o;
}
export const esDireccion = (d) => typeof d === 'string' && /^0x[0-9a-fA-F]{40}$/.test(d);

/** hash EIP-191 de personal_sign: keccak("\x19Ethereum Signed Message:\n" + len + mensaje) */
export function hashMensaje(mensaje) {
  const m = aBytes(mensaje);
  const pre = aBytes('\x19Ethereum Signed Message:\n' + m.length);
  const t = new Uint8Array(pre.length + m.length); t.set(pre); t.set(m, pre.length);
  return keccak256(t);
}

/** dirección a partir de una clave privada (hex 32 bytes) */
export function direccionDeClave(privHex) {
  const d = BigInt('0x' + String(privHex).replace(/^0x/, ''));
  if (d <= 0n || d >= N) throw new RangeError('clave fuera de rango');
  const [x, y] = afin(mul(d, G));
  return direccionDePub(x, y);
}

/** firma personal_sign → '0x' + r(32) s(32) v(1), s baja (EIP-2). k aleatorio del generador seguro del entorno. */
export function firmarMensaje(mensaje, privHex, aleatorio = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))) {
  const z = bigDe(hashMensaje(mensaje));
  const d = BigInt('0x' + String(privHex).replace(/^0x/, ''));
  for (;;) {
    const k = mod(bigDe(aleatorio(32)), N);
    if (k === 0n) continue;
    const [rx, ry] = afin(mul(k, G));
    const r = mod(rx, N); if (r === 0n) continue;
    let s = mod(inv(k, N) * (z + r * d), N); if (s === 0n) continue;
    let rec = Number(ry & 1n) | (rx >= N ? 2 : 0);
    if (s > N / 2n) { s = N - s; rec ^= 1; }
    return '0x' + hex(a32(r)) + hex(a32(s)) + (27 + rec).toString(16).padStart(2, '0');
  }
}

/** recupera la dirección que firmó `mensaje` con personal_sign (firma de 65 bytes, v 0/1/27/28) */
export function recuperarDireccion(mensaje, firmaHex) {
  const f = deHex(firmaHex);
  if (f.length !== 65) throw new TypeError('la firma debe tener 65 bytes');
  const r = bigDe(f.slice(0, 32)), s = bigDe(f.slice(32, 64));
  let v = f[64]; if (v >= 27) v -= 27;
  if (v > 3 || r <= 0n || r >= N || s <= 0n || s >= N) throw new RangeError('firma fuera de rango');
  const x = v & 2 ? r + N : r;
  if (x >= P) throw new RangeError('firma no válida');
  const alfa = mod(x * x * x + 7n);
  let y = pow(alfa, (P + 1n) / 4n);
  if (mod(y * y) !== alfa) throw new Error('firma no válida (R fuera de la curva)');
  if ((y & 1n) !== BigInt(v & 1)) y = P - y;
  const z = bigDe(hashMensaje(mensaje));
  const ri = inv(r, N);
  const Q = add(mul(mod(s * ri, N), [x, y, 1n]), mul(mod(-z * ri, N), G));
  const q = afin(Q); if (!q) throw new Error('firma no válida');
  return direccionDePub(q[0], q[1]);
}

/** ¿la firma es de esa dirección? (compara sin distinguir mayúsculas) */
export function verificarFirma(mensaje, firmaHex, direccion) {
  try { return recuperarDireccion(mensaje, firmaHex).toLowerCase() === String(direccion).toLowerCase(); } catch { return false; }
}

/** nueva clave privada aleatoria (hex) */
export function nuevaClave(aleatorio = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n))) {
  for (;;) { const d = bigDe(aleatorio(32)); if (d > 0n && d < N) return hex(a32(d)); }
}

/** mensaje SIWE (EIP-4361) para vincular una billetera: las billeteras lo reconocen y muestran el dominio */
export function mensajeSiwe({ dominio, direccion, uri, nonce, emitido, cadena = 1, declaracion }) {
  return `${dominio} wants you to sign in with your Ethereum account:\n${direccion}\n\n${declaracion}\n\nURI: ${uri}\nVersion: 1\nChain ID: ${cadena}\nNonce: ${nonce}\nIssued At: ${emitido}`;
}
