import test from 'node:test';
import assert from 'node:assert/strict';
import { keccakHex } from '../public/comun/cripto/keccak.mjs';
import { direccionDeClave, firmarMensaje, recuperarDireccion, verificarFirma, checksum, nuevaClave, hashMensaje } from '../public/comun/cripto/eth.mjs';
import { hex } from '../public/comun/cripto/keccak.mjs';

test('keccak256: vectores conocidos', () => {
  assert.equal(keccakHex(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(keccakHex('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  // bloque exacto de 136 bytes (relleno en bloque nuevo)
  assert.equal(keccakHex('a'.repeat(136)).length, 64);
  assert.notEqual(keccakHex('a'.repeat(135)), keccakHex('a'.repeat(136)));
});

test('secp256k1: clave 1 y 2 → direcciones conocidas', () => {
  assert.equal(direccionDeClave('01'.padStart(64, '0')), '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf');
  assert.equal(direccionDeClave('02'.padStart(64, '0')), '0x2B5AD5c4795c026514f8317c7a215E218DcCD6cF');
});

test('EIP-55: checksum de la especificación', () => {
  assert.equal(checksum('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed'), '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed');
  assert.equal(checksum('0xfb6916095ca1df60bb79ce92ce3ea74c37c5d359'), '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359');
});

test('EIP-191: hash de personal_sign de «hello world» (vector de ethers)', () => {
  assert.equal(hex(hashMensaje('hello world')), 'd9eba16ed0ecae432b71fe008c98cc872bb4cc214d3220a36f365326cf807d68');
});

test('firmar → recuperar la misma dirección; otra dirección o mensaje alterado no verifican', () => {
  const k = nuevaClave((n) => crypto.getRandomValues(new Uint8Array(n)));
  const dir = direccionDeClave(k);
  for (let i = 0; i < 6; i++) {
    const msg = `space.med prueba ${i} ✓`;
    const f = firmarMensaje(msg, k, (n) => crypto.getRandomValues(new Uint8Array(n)));
    assert.equal(recuperarDireccion(msg, f), dir);
    assert.ok(verificarFirma(msg, f, dir.toLowerCase()));
    assert.ok(!verificarFirma(msg + ' ', f, dir));
    assert.ok(!verificarFirma(msg, f, '0x7E5F4552091A69125d5DfCb7b8C2659029395Bdf'));
  }
});
