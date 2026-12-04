// LIBRO MAYOR AUDITADO de space.med — la fuente de verdad de la auditoría.
//
// · Solo se añade (append-only, libro.jsonl). Nada se borra ni se reescribe: una corrección es un asiento nuevo.
// · Cada asiento se encadena con el anterior: hash = SHA-256(JSON canónico de {n, ts, tipo, actor, objeto, datos, prev}).
// · Cada asiento va firmado con la clave Ed25519 de la sociedad (la pública se publica en /api/libro/clave).
// · Cada bloque de asientos se SELLA con su raíz de Merkle (sellos.jsonl, también firmados y encadenados). Con una prueba de
//   inclusión, un inversor comprueba en su móvil que su orden está en un sello sin ver el resto del libro.
// · La raíz de un sello está lista para anclarse en una cadena pública (anclaje: concepto, no se envía nada a ninguna red).
//
// Mismo espíritu que el diario sellado del Nexo (nexo-cueva/lib/diario.mjs) y su escritura digital (Ed25519 + Merkle).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { canon, sha256, sha256Bytes, ahora, escribirAtomico } from './util.mjs';

export const FORMATO = 'spacemed-libro/1';
const GENESIS = '0'.repeat(64);

export function raizMerkle(hojas) {
  if (!hojas.length) return GENESIS;
  let nivel = hojas.map((h) => Buffer.from(h, 'hex'));
  while (nivel.length > 1) {
    const sig = [];
    for (let i = 0; i < nivel.length; i += 2) sig.push(sha256Bytes(Buffer.concat([nivel[i], nivel[i + 1] ?? nivel[i]])));
    nivel = sig;
  }
  return nivel[0].toString('hex');
}
export function pruebaMerkle(hojas, i) {
  const camino = [];
  let nivel = hojas.map((h) => Buffer.from(h, 'hex'));
  while (nivel.length > 1) {
    const par = i ^ 1;
    const hermano = nivel[par] ?? nivel[i];
    camino.push({ lado: i % 2 ? 'i' : 'd', h: hermano.toString('hex') });
    const sig = [];
    for (let k = 0; k < nivel.length; k += 2) sig.push(sha256Bytes(Buffer.concat([nivel[k], nivel[k + 1] ?? nivel[k]])));
    nivel = sig; i = Math.floor(i / 2);
  }
  return camino;
}
export function comprobarPrueba(hoja, camino, raiz) {
  let h = Buffer.from(hoja, 'hex');
  for (const p of camino) { const o = Buffer.from(p.h, 'hex'); h = sha256Bytes(p.lado === 'i' ? Buffer.concat([o, h]) : Buffer.concat([h, o])); }
  return h.toString('hex') === raiz;
}

export class Libro {
  constructor(dir, { cadaSello = 48 } = {}) {
    this.dir = dir;
    this.fich = path.join(dir, 'libro.jsonl');
    this.fichSellos = path.join(dir, 'sellos.jsonl');
    this.cadaSello = cadaSello;
    this.asientos = [];
    this.sellos = [];
    this.oyentes = new Set();
    fs.mkdirSync(dir, { recursive: true });
    this.#claves();
    this.#cargar();
  }

  #claves() {
    const f = path.join(this.dir, 'secretos', 'clave-libro.json');
    if (!fs.existsSync(f)) {
      const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
      escribirAtomico(f, JSON.stringify({
        aviso: 'Clave privada de firma del libro de space.med. No se comparte ni se sube a ningún repositorio.',
        privada: privateKey.export({ type: 'pkcs8', format: 'pem' }), publica: publicKey.export({ type: 'spki', format: 'pem' }), creada: ahora()
      }, null, 2));
    }
    const k = JSON.parse(fs.readFileSync(f, 'utf8'));
    this.priv = crypto.createPrivateKey(k.privada);
    this.pub = crypto.createPublicKey(k.publica);
    this.pubPem = k.publica;
    this.huellaClave = sha256(this.pub.export({ type: 'spki', format: 'der' })).slice(0, 16);
  }

  #cargar() {
    const leer = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
    this.asientos = leer(this.fich);
    this.sellos = leer(this.fichSellos);
  }

  get ultimo() { return this.asientos[this.asientos.length - 1]; }
  get selladoHasta() { return this.sellos.length ? this.sellos[this.sellos.length - 1].hasta : -1; }

  #firmar(hash) { return crypto.sign(null, Buffer.from(hash, 'hex'), this.priv).toString('base64'); }
  #okFirma(hash, firma) { try { return crypto.verify(null, Buffer.from(hash, 'hex'), this.pub, Buffer.from(firma, 'base64')); } catch { return false; } }

  /** anota un asiento y lo devuelve. actor = {id, rol, nombre}; objeto = id del activo/orden/persona afectado */
  anotar(tipo, { actor = { id: 'sistema', rol: 'sistema' }, objeto = null, datos = {} } = {}) {
    const n = this.asientos.length;
    const cuerpo = { n, ts: ahora(), tipo, actor, objeto, datos, prev: this.ultimo?.hash ?? GENESIS };
    const hash = sha256(canon(cuerpo));
    const a = { ...cuerpo, hash, firma: this.#firmar(hash) };
    fs.appendFileSync(this.fich, JSON.stringify(a) + '\n');
    this.asientos.push(a);
    for (const fn of this.oyentes) { try { fn(a); } catch {} }
    if (n - this.selladoHasta >= this.cadaSello) this.sellar();
    return a;
  }

  /** sella los asientos pendientes con su raíz de Merkle */
  sellar() {
    const desde = this.selladoHasta + 1, hasta = this.asientos.length - 1;
    if (hasta < desde) return null;
    const hojas = this.asientos.slice(desde, hasta + 1).map((a) => a.hash);
    const prev = this.sellos.length ? this.sellos[this.sellos.length - 1].hash : GENESIS;
    const cuerpo = { s: this.sellos.length, desde, hasta, raiz: raizMerkle(hojas), ultimoAsiento: this.asientos[hasta].hash, ts: ahora(), prev,
      anclaje: { estado: 'listo', red: null, nota: 'Raíz lista para anclar en una cadena pública. Concepto: no se envía nada a ninguna red.' } };
    const hash = sha256(canon(cuerpo));
    const s = { ...cuerpo, hash, firma: this.#firmar(hash) };
    fs.appendFileSync(this.fichSellos, JSON.stringify(s) + '\n');
    this.sellos.push(s);
    for (const fn of this.oyentes) { try { fn({ tipo: 'libro.sello', sello: s }); } catch {} }
    return s;
  }

  /** recorre TODO el libro: cadena, hashes, firmas, sellos y raíces. Devuelve el informe. */
  verificar() {
    const t0 = performance.now();
    const errores = [];
    let prev = GENESIS;
    for (let i = 0; i < this.asientos.length; i++) {
      const a = this.asientos[i];
      const { hash, firma, ...cuerpo } = a;
      if (a.n !== i) errores.push({ n: i, error: 'numeración rota' });
      if (a.prev !== prev) errores.push({ n: i, error: 'encadenado roto (prev no coincide)' });
      if (sha256(canon(cuerpo)) !== hash) errores.push({ n: i, error: 'el contenido no coincide con su hash (alterado)' });
      if (!this.#okFirma(hash, firma)) errores.push({ n: i, error: 'firma Ed25519 no válida' });
      prev = hash;
    }
    let prevS = GENESIS;
    for (const s of this.sellos) {
      const { hash, firma, ...cuerpo } = s;
      if (s.prev !== prevS) errores.push({ sello: s.s, error: 'cadena de sellos rota' });
      if (sha256(canon(cuerpo)) !== hash) errores.push({ sello: s.s, error: 'sello alterado' });
      if (!this.#okFirma(hash, firma)) errores.push({ sello: s.s, error: 'firma del sello no válida' });
      const raiz = raizMerkle(this.asientos.slice(s.desde, s.hasta + 1).map((a) => a.hash));
      if (raiz !== s.raiz) errores.push({ sello: s.s, error: 'la raíz de Merkle no coincide con los asientos' });
      prevS = hash;
    }
    return {
      ok: errores.length === 0, formato: FORMATO, asientos: this.asientos.length, sellos: this.sellos.length,
      sinSellar: this.asientos.length - 1 - this.selladoHasta, cabeza: this.ultimo?.hash ?? GENESIS, huellaClave: this.huellaClave,
      errores: errores.slice(0, 50), ms: Math.round(performance.now() - t0), ts: ahora()
    };
  }

  /** prueba de inclusión del asiento n en su sello (para verificar en el dispositivo del inversor) */
  prueba(n) {
    const a = this.asientos[n];
    if (!a) return null;
    const s = this.sellos.find((x) => x.desde <= n && n <= x.hasta);
    if (!s) return { asiento: a, sellado: false, nota: 'Aún no está en un sello: se sellará en el próximo bloque.' };
    const hojas = this.asientos.slice(s.desde, s.hasta + 1).map((x) => x.hash);
    return { asiento: a, sellado: true, sello: s, camino: pruebaMerkle(hojas, n - s.desde) };
  }

  consultar({ tipo, objeto, actor, q, desde = 0, limite = 100, orden = 'desc' } = {}) {
    let r = this.asientos;
    if (tipo) r = r.filter((a) => a.tipo === tipo || a.tipo.startsWith(tipo + '.'));
    if (objeto) r = r.filter((a) => a.objeto === objeto || (a.datos && canon(a.datos).includes(objeto)));
    if (actor) r = r.filter((a) => a.actor?.id === actor);
    if (q) { const t = q.toLowerCase(); r = r.filter((a) => canon(a).toLowerCase().includes(t)); }
    const total = r.length;
    if (orden === 'desc') r = r.slice().reverse();
    return { total, asientos: r.slice(desde, desde + Math.min(+limite || 100, 500)) };
  }
}
