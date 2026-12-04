// keccak-256 (el de Ethereum, relleno 0x01 · no el SHA3-256 del NIST, relleno 0x06). Sin dependencias.
// Sirve igual en Node y en el navegador: el servidor verifica y la billetera de desarrollo firma con el mismo código.
// Prueba: keccak256('') = c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470 (test/cripto.test.mjs).
const M = (1n << 64n) - 1n;
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n
];
// desplazamientos r[x + 5y]
const R = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const rot = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & M);

function f1600(A) {
  const C = new Array(5), B = new Array(25);
  for (let ronda = 0; ronda < 24; ronda++) {
    for (let x = 0; x < 5; x++) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
    for (let x = 0; x < 5; x++) {
      const D = C[(x + 4) % 5] ^ rot(C[(x + 1) % 5], 1);
      for (let y = 0; y < 25; y += 5) A[x + y] ^= D;
    }
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) B[y + 5 * ((2 * x + 3 * y) % 5)] = rot(A[x + 5 * y], R[x + 5 * y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) A[x + 5 * y] = B[x + 5 * y] ^ (~B[(x + 1) % 5 + 5 * y] & M & B[(x + 2) % 5 + 5 * y]);
    A[0] ^= RC[ronda];
  }
}

const enc = new TextEncoder();
export function aBytes(d) {
  if (d instanceof Uint8Array) return d;
  if (typeof d === 'string') return enc.encode(d);
  throw new TypeError('keccak: se esperan bytes o texto');
}

/** keccak256(bytes|texto) → Uint8Array(32) */
export function keccak256(datos) {
  const msg = aBytes(datos);
  const tasa = 136;
  const largo = Math.floor(msg.length / tasa) * tasa + tasa;
  const p = new Uint8Array(largo);
  p.set(msg);
  p[msg.length] ^= 0x01;
  p[largo - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let off = 0; off < largo; off += tasa) {
    for (let i = 0; i < tasa / 8; i++) {
      let v = 0n;
      for (let b = 7; b >= 0; b--) v = (v << 8n) | BigInt(p[off + i * 8 + b]);
      A[i] ^= v;
    }
    f1600(A);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) { let v = A[i]; for (let b = 0; b < 8; b++) { out[i * 8 + b] = Number(v & 0xffn); v >>= 8n; } }
  return out;
}

export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export function deHex(h) {
  h = String(h).replace(/^0x/i, '');
  if (h.length % 2 || /[^0-9a-f]/i.test(h)) throw new TypeError('hex no válido');
  const o = new Uint8Array(h.length / 2);
  for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16);
  return o;
}
export const keccakHex = (d) => hex(keccak256(d));
