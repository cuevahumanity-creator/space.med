// EJECUCIÓN SIMULADA de los contratos inteligentes de contratos/sol/ (sin cadena, sin gas, sin desplegar): mismas reglas y
// mismos eventos que ParticipacionesCUEVA.sol y CustodiaHitosCUEVA.sol, con criptografía real (keccak-256, secp256k1, EIP-191)
// para la firma del oráculo CUEVA. Se enlaza con el PUENTE DE FONDOS: compromisos → depósitos, hitos del tramo CAP → hitos de la
// custodia, llamadas conciliadas → evidencia que atestigua el oráculo. DINERO SIMULADO. Sin auditar.
import fs from 'node:fs';
import path from 'node:path';
import { fallo, ahora, sha256, canon, DIA } from '../lib/util.mjs';
import { keccak256, deHex, hex } from '../public/comun/cripto/keccak.mjs';
import { direccionDeClave, firmarMensaje, recuperarDireccion, checksum, nuevaClave } from '../public/comun/cripto/eth.mjs';

export const AVISO_SIM = 'Ejecución SIMULADA en JS de contratos sin desplegar ni auditar. No hay cadena ni dinero real.';
const CERO = '0x' + '0'.repeat(40);
class Revertido extends Error {}
const exigir = (c, m) => { if (!c) throw new Revertido(m); };
const claveDe = (etiqueta) => sha256('spacemed-sim:' + etiqueta); // determinista (claves de demostración, no secretas)
const dir = (clave) => direccionDeClave(clave);
const u256 = (n) => { const b = new Uint8Array(32); let v = BigInt(n); for (let i = 31; i >= 0; i--) { b[i] = Number(v & 0xffn); v >>= 8n; } return b; };
const empaquetar = (...partes) => { const t = partes.reduce((a, p) => a + p.length, 0), o = new Uint8Array(t); let k = 0; for (const p of partes) { o.set(p, k); k += p.length; } return o; };
export const bytes32 = (texto) => '0x' + hex(keccak256(texto));

/** cadena simulada: reloj, eventos y transacciones (una tx que revierte no cambia el estado: se comprueba todo antes de escribir) */
export class CadenaSim {
  constructor({ chainId = 31337, inicio = Date.now() } = {}) { this.chainId = chainId; this.ts = Math.floor(inicio / 1000); this.bloque = 1; this.eventos = []; this.txs = []; this.n = 0; }
  emitir(contrato, evento, args) { this.eventos.push({ bloque: this.bloque, contrato: contrato.nombre, evento, args }); }
  tx(desde, contrato, fn, ...args) {
    const h = '0x' + hex(keccak256(canon({ n: ++this.n, desde, contrato: contrato.direccion, fn, args: args.map(String) })));
    try { const r = contrato[fn](desde, ...args); this.txs.push({ hash: h, bloque: this.bloque++, desde, contrato: contrato.nombre, fn, ok: true }); return { ok: true, r, hash: h }; }
    catch (e) { if (!(e instanceof Revertido)) throw e; this.txs.push({ hash: h, bloque: this.bloque++, desde, contrato: contrato.nombre, fn, ok: false, motivo: e.message }); return { ok: false, motivo: e.message, hash: h }; }
  }
  avanzar(segundos) { this.ts += segundos; }
}

/** stablecoin de pruebas (EURC simulado), céntimos */
export class EurcSim {
  constructor(c) { this.c = c; this.nombre = 'EURC (simulado)'; this.direccion = dir(claveDe('eurc')); this.saldo = {}; this.permiso = {}; }
  acunar(_d, a, v) { this.saldo[a] = (this.saldo[a] || 0) + v; this.c.emitir(this, 'Transfer', { de: CERO, a, valor: v }); }
  approve(d, s, v) { (this.permiso[d] ||= {})[s] = v; this.c.emitir(this, 'Approval', { titular: d, gastador: s, valor: v }); return true; }
  transfer(d, a, v) { exigir((this.saldo[d] || 0) >= v, 'EURC: saldo insuficiente'); this.saldo[d] -= v; this.saldo[a] = (this.saldo[a] || 0) + v; this.c.emitir(this, 'Transfer', { de: d, a, valor: v }); return true; }
  transferFrom(gastador, de, a, v) { exigir((this.permiso[de]?.[gastador] || 0) >= v, 'EURC: sin permiso'); exigir((this.saldo[de] || 0) >= v, 'EURC: saldo insuficiente'); this.permiso[de][gastador] -= v; this.saldo[de] -= v; this.saldo[a] = (this.saldo[a] || 0) + v; this.c.emitir(this, 'Transfer', { de, a, valor: v }); return true; }
  balanceOf(a) { return this.saldo[a] || 0; }
}

/** espejo de ParticipacionesCUEVA.sol */
export class ParticipacionesSim {
  constructor(c, propietario, { nombre, simbolo, maxTitulares = 0, maxPorInversor = 0 }) {
    Object.assign(this, { c, nombre: 'ParticipacionesCUEVA', name: nombre, symbol: simbolo, propietario, maxTitulares, maxPorInversor });
    this.direccion = dir(claveDe('participaciones:' + simbolo)); this.totalSupply = 0; this.balanceOf = {}; this.titulares = 0; this.esAgente = { [propietario]: true };
    this.identidad = {}; this.paisBloqueado = {}; this.bloqueadoHasta = {}; this.congelada = {}; this.congeladas = {}; this.pausado = false; this.allowance = {};
    c.emitir(this, 'AgenteCambiado', { cuenta: propietario, activo: true });
  }
  #agente(d) { exigir(this.esAgente[d], 'NoAutorizado'); }
  verificado(a) { const i = this.identidad[a]; return !!i && i.verificada && i.validaHasta >= this.c.ts && !this.paisBloqueado[i.pais]; }
  puedeTransmitir(de, a, v) {
    const B = (x) => this.balanceOf[x] || 0;
    if (this.pausado) return [false, 'token en pausa'];
    if (!this.verificado(a)) return [false, 'destinatario sin identidad verificada'];
    if (this.congelada[a]) return [false, 'destinatario congelado'];
    if (de !== CERO) {
      if (this.congelada[de]) return [false, 'origen congelado'];
      if ((this.bloqueadoHasta[de] || 0) > this.c.ts) return [false, 'en periodo de reflexion'];
      if (B(de) < v + (this.congeladas[de] || 0)) return [false, 'saldo libre insuficiente'];
    }
    if (this.maxPorInversor && B(a) + v > this.maxPorInversor) return [false, 'supera el tope por inversor'];
    if (this.maxTitulares && B(a) === 0 && this.titulares >= this.maxTitulares && !(de !== CERO && B(de) === v)) return [false, 'supera el tope de titulares'];
    return [true, ''];
  }
  registrarIdentidad(d, inv, pais, validaHasta, resumenKyc) { this.#agente(d); this.identidad[inv] = { verificada: true, pais, validaHasta, resumenKyc }; this.c.emitir(this, 'IdentidadRegistrada', { inversor: inv, pais, validaHasta, resumenKyc }); }
  fijarBloqueo(d, inv, hasta) { this.#agente(d); this.bloqueadoHasta[inv] = hasta; }
  congelar(d, cuenta, valor) { this.#agente(d); this.congelada[cuenta] = !!valor; this.c.emitir(this, 'Congelacion', { cuenta, congelada: !!valor, parcial: this.congeladas[cuenta] || 0 }); }
  emitir(d, a, v) { this.#agente(d); exigir(!this.pausado, 'Pausado'); this.#transmitir(CERO, a, v); }
  transfer(d, a, v) { exigir(!this.pausado, 'Pausado'); this.#transmitir(d, a, v); return true; }
  transmisionForzada(d, de, a, v, motivo) { this.#agente(d); exigir(this.verificado(a), 'destinatario sin identidad verificada'); exigir((this.balanceOf[de] || 0) >= v, 'saldo insuficiente'); this.#mover(de, a, v); this.c.emitir(this, 'TransmisionForzada', { de, a, valor: v, motivo }); }
  #transmitir(de, a, v) { const [ok, m] = this.puedeTransmitir(de, a, v); exigir(ok, 'NoCumple: ' + m); this.#mover(de, a, v); }
  #mover(de, a, v) {
    if (de === CERO) this.totalSupply += v; else { this.balanceOf[de] -= v; if (this.balanceOf[de] === 0 && v > 0) this.titulares--; }
    if (a === CERO) this.totalSupply -= v; else { if (!(this.balanceOf[a] > 0) && v > 0) this.titulares++; this.balanceOf[a] = (this.balanceOf[a] || 0) + v; }
    this.c.emitir(this, 'Transfer', { de, a, valor: v });
  }
}

/** espejo de CustodiaHitosCUEVA.sol */
export class CustodiaSim {
  constructor(c, { activo, registro, sociedad, oraculo, aprobador, plazo, hitos, etiqueta }) {
    exigir(hitos.length && hitos.reduce((a, h) => a + h.pctBps, 0) === 10000, 'los hitos deben sumar 100 %');
    Object.assign(this, { c, nombre: 'CustodiaHitosCUEVA', activo, registro, sociedad, oraculo, aprobador, plazo });
    this.direccion = dir(claveDe('custodia:' + etiqueta));
    this.hitos = hitos.map((h) => ({ nombre: h.nombre, pctBps: h.pctBps, evidencia: null, atestado: false, aprobado: false, liberado: false }));
    this.aportado = {}; this.totalAportado = 0; this.base = 0; this.liberado = 0; this.captacionCerrada = false; this.cancelada = false; this.reembolsado = {};
  }
  depositar(d, v) {
    exigir(!this.captacionCerrada && !this.cancelada, 'Estado: captacion cerrada'); exigir(this.registro.verificado(d), 'identidad no verificada'); exigir(v > 0, 'importe');
    this.activo.transferFrom(this.direccion, d, this.direccion, v);
    this.aportado[d] = (this.aportado[d] || 0) + v; this.totalAportado += v; this.c.emitir(this, 'Deposito', { inversor: d, valor: v });
  }
  cerrarCaptacion(d) { exigir(d === this.aprobador, 'NoAutorizado'); exigir(!this.captacionCerrada && !this.cancelada, 'Estado: ya cerrada'); this.captacionCerrada = true; this.base = this.totalAportado; this.c.emitir(this, 'CaptacionCerrada', { base: this.base }); }
  /** keccak256(abi.encodePacked(address(this), block.chainid, i, evidencia)) */
  resumenAtestacion(i, evidencia) { return keccak256(empaquetar(deHex(this.direccion), u256(this.c.chainId), u256(i), deHex(evidencia))); }
  atestarHito(_d, i, evidencia, firma) {
    exigir(this.captacionCerrada && !this.cancelada, 'Estado: custodia no activa');
    const h = this.hitos[i]; exigir(h, 'hito inexistente'); exigir(!h.atestado, 'Estado: ya atestado'); exigir(evidencia && !/^0x0+$/.test(evidencia), 'evidencia vacia');
    let rec = null; try { rec = recuperarDireccion(this.resumenAtestacion(i, evidencia), firma); } catch { rec = null; }
    exigir(rec && rec.toLowerCase() === this.oraculo.toLowerCase(), 'firma del oraculo no valida');
    h.evidencia = evidencia; h.atestado = true; this.c.emitir(this, 'HitoAtestado', { hito: i, evidencia, oraculo: this.oraculo });
  }
  aprobarHito(d, i) { exigir(d === this.aprobador, 'NoAutorizado'); const h = this.hitos[i]; exigir(h.atestado, 'Estado: sin atestacion del oraculo'); exigir(!h.aprobado, 'Estado: ya aprobado'); h.aprobado = true; this.c.emitir(this, 'HitoAprobado', { hito: i, aprobador: d }); }
  liberar(_d, i) {
    const h = this.hitos[i]; exigir(h.aprobado && !h.liberado && !this.cancelada, 'Estado: no liberable');
    const ultimo = this.hitos.every((x, k) => k === i || x.liberado);
    const v = ultimo ? this.base - this.liberado : Math.floor((this.base * h.pctBps) / 10000);
    exigir(this.activo.balanceOf(this.direccion) >= v, 'saldo de la custodia insuficiente');
    h.liberado = true;
    this.liberado += v; this.activo.transfer(this.direccion, this.sociedad, v); this.c.emitir(this, 'Liberacion', { hito: i, sociedad: this.sociedad, valor: v });
  }
  cancelar(d, motivo) { exigir(!this.cancelada, 'Estado: ya cancelada'); exigir(d === this.aprobador || this.c.ts > this.plazo, 'NoAutorizado'); this.cancelada = true; this.c.emitir(this, 'Cancelacion', { motivo }); }
  reembolsar(d) {
    exigir(this.cancelada, 'Estado: no cancelada'); exigir(!this.reembolsado[d] && this.aportado[d] > 0, 'nada que reembolsar');
    this.reembolsado[d] = true; const total = this.captacionCerrada ? this.base : this.totalAportado;
    const v = Math.floor((this.aportado[d] * (total - this.liberado)) / total);
    this.activo.transfer(this.direccion, d, v); this.c.emitir(this, 'Reembolso', { inversor: d, valor: v });
  }
}

// ———————————————————————————— enlace con el puente de fondos ————————————————————————————
const PAIS = { ES: 724, AD: 20, FR: 250, DE: 276, PT: 620, IT: 380, GB: 826, NL: 528, CH: 756, US: 840 };
function claveOraculo(soc) {
  const f = path.join(soc.dir, 'secretos', 'oraculo-cueva-sim.json');
  if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8')).clave;
  const clave = nuevaClave(); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ clave, direccion: direccionDeClave(clave), nota: 'Clave del oráculo CUEVA para la SIMULACIÓN de contratos. Sin valor: no se usa en ninguna cadena.', creada: ahora() }, null, 1));
  return clave;
}

/** evidencia de un hito según el puente: la llamada de capital del hito con todas sus partes pagadas o cubiertas */
function evidenciaHito(soc, op, hito) {
  const l = (soc.E.llamadas || []).find((y) => y.op === op && y.hito === hito.id);
  if (!l) return { ok: false, motivo: 'sin llamada de capital emitida para el hito' };
  const pend = l.partes.filter((p) => !['pagada', 'cubierta'].includes(p.estado));
  if (pend.length) return { ok: false, motivo: `${pend.length} parte(s) de la llamada ${l.id} sin conciliar` };
  const datos = { op, hito: hito.id, llamada: l.id, partes: l.partes.map((p) => ({ c: p.compromiso, b: p.bruto, e: p.estado, ref: p.conciliada?.referencia || null })) };
  return { ok: true, llamada: l.id, evidencia: bytes32(canon(datos)), datos };
}

/**
 * Simula el ciclo en cadena de una operación real: despliegue, identidades, depósitos de los compromisos del tramo CAP,
 * cierre, atestación del oráculo CUEVA (solo con evidencia del puente), aprobación de la persona y liberaciones; y prueba
 * que las reglas se cumplen (firma falsa, transmisión en reflexión, destinatario sin KYC).
 */
export function simularOperacion(soc, actor, op) {
  const p = soc.pro.get(op); if (!p?.real) fallo(404, 'Operación no encontrada');
  const cap = soc.tra.get(`${op}-CAP`); if (!cap) fallo(404, 'La operación no tiene tramo CAP');
  const c = new CadenaSim({ chainId: 31337 });
  const kOr = claveOraculo(soc), oraculo = dir(kOr);
  const kDir = claveDe('direccion:' + op), direccion = dir(kDir), sociedad = dir(claveDe('sociedad:' + op));
  const eurc = new EurcSim(c);
  const part = new ParticipacionesSim(c, direccion, { nombre: `Participaciones ${p.nombre}`, simbolo: `P-${op}`, maxTitulares: 149, maxPorInversor: 0 });
  // participantes: compromisos del puente con parte CAP; si no hay, indicaciones de interés; si tampoco, hipotéticos
  let fuente = 'compromisos del puente de fondos';
  let base = (soc.E.compromisos || []).filter((x) => x.op === op && ['firmado', 'garantizado', 'activo'].includes(x.estado))
    .map((x) => ({ inversor: x.inversor, importe: (x.reparto || []).filter((r) => r.codigo === 'CAP').reduce((a, r) => a + r.importe, 0), ref: x.id, firmado: x.firmado })).filter((x) => x.importe > 0);
  if (!base.length) { fuente = 'indicaciones de interés (hipótesis: como si fueran compromisos)'; base = (soc.E.intereses || []).filter((i) => i.op === op && i.estado === 'registrado' && /CAP|COMPLETA/.test(i.tramo)).map((i) => ({ inversor: i.inversor, importe: i.importe, ref: i.id, firmado: i.ts })); }
  if (!base.length) { fuente = 'inversores verificados de la demostración (hipótesis)'; base = soc.E.inversores.filter((x) => x.kyc?.estado === 'verificado').slice(0, 3).map((x, k) => ({ inversor: x.id, importe: [5000000, 3000000, 2000000][k], ref: 'hipotesis', firmado: ahora() })); }
  const cuentas = base.map((b) => { const x = soc.inv.get(b.inversor); const bv = x.billeteras?.find((w) => w.verificada); return { ...b, nombre: x.nombre, tipo: x.tipo, pais: x.pais, direccion: bv ? checksum(bv.direccion) : dir(claveDe('inv:' + b.inversor)), billetera: bv ? 'vinculada' : 'derivada para la simulación' }; });
  // identidades (el agente es la dirección: una persona)
  for (const k of cuentas) {
    c.tx(direccion, part, 'registrarIdentidad', k.direccion, PAIS[k.pais] || 0, c.ts + 365 * 86400, bytes32('kyc:' + k.inversor));
    if (k.tipo === 'minorista') c.tx(direccion, part, 'fijarBloqueo', k.direccion, Math.floor(Date.parse(k.firmado || ahora()) / 1000) + 4 * 86400);
  }
  const pcts = cap.hitos.map((h) => Math.round(h.pct * 100)); pcts[pcts.length - 1] += 10000 - pcts.reduce((a, b) => a + b, 0);
  const cus = new CustodiaSim(c, { activo: eurc, registro: part, sociedad, oraculo, aprobador: direccion, plazo: c.ts + (cap.plazo || 24) * 30 * 86400, hitos: cap.hitos.map((h, i) => ({ nombre: h.nombre, pctBps: pcts[i] })), etiqueta: op });
  for (const k of cuentas) {
    eurc.acunar(null, k.direccion, k.importe);
    c.tx(k.direccion, eurc, 'approve', cus.direccion, k.importe);
    c.tx(k.direccion, cus, 'depositar', k.importe);
    c.tx(direccion, part, 'emitir', k.direccion, Math.floor(k.importe / (cap.participacion || 5000)));
  }
  c.tx(direccion, cus, 'cerrarCaptacion');
  // pruebas de reglas (deben revertir)
  const reglas = [];
  const intruso = dir(claveDe('intruso'));
  const falsa = firmarMensaje(cus.resumenAtestacion(0, bytes32('falsa')), claveDe('intruso'));
  reglas.push(['Atestación firmada por quien no es el oráculo', c.tx(intruso, cus, 'atestarHito', 0, bytes32('falsa'), falsa)]);
  reglas.push(['Liberar sin atestación ni aprobación', c.tx(intruso, cus, 'liberar', 0)]);
  if (cuentas[0]) reglas.push(['Transmitir participaciones a una cuenta sin KYC', c.tx(cuentas[0].direccion, part, 'transfer', intruso, 1)]);
  const minor = cuentas.find((k) => k.tipo === 'minorista' && (part.bloqueadoHasta[k.direccion] || 0) > c.ts);
  if (minor && cuentas.find((k) => k !== minor)) reglas.push(['Transmitir durante la reflexión (ECSP art. 22)', c.tx(minor.direccion, part, 'transfer', cuentas.find((k) => k !== minor).direccion, 1)]);
  reglas.push(['Aprobar un hito quien no es el aprobador', c.tx(intruso, cus, 'aprobarHito', 0)]);
  // hitos: el oráculo solo firma con evidencia del puente; la persona (quien lanza la simulación) aprueba; se libera
  const hitos = cap.hitos.map((h, i) => {
    const e = evidenciaHito(soc, op, h);
    if (!e.ok) return { i, id: h.id, nombre: h.nombre, pct: h.pct, estado: 'esperando evidencia', motivo: e.motivo };
    const firma = firmarMensaje(cus.resumenAtestacion(i, e.evidencia), kOr);
    const a = c.tx(intruso, cus, 'atestarHito', i, e.evidencia, firma); // cualquiera puede enviar la atestación: vale la firma
    const b = a.ok ? c.tx(direccion, cus, 'aprobarHito', i) : a;
    const l = b.ok ? c.tx(direccion, cus, 'liberar', i) : b;
    return { i, id: h.id, nombre: h.nombre, pct: h.pct, estado: l.ok ? 'liberado' : 'revertido', motivo: l.motivo, llamada: e.llamada, evidencia: e.evidencia, tx: l.hash };
  });
  const r = {
    id: null, op, nombre: p.nombre, ts: ahora(), por: actor.nombre, aviso: AVISO_SIM, fuenteParticipantes: fuente, chainId: c.chainId,
    contratos: { participaciones: part.direccion, custodia: cus.direccion, eurc: eurc.direccion }, roles: { direccionYAprobador: direccion, sociedad, oraculo },
    participantes: cuentas.map((k) => ({ inversor: k.inversor, nombre: k.nombre, direccion: k.direccion, billetera: k.billetera, aportado: k.importe, participaciones: part.balanceOf[k.direccion] || 0, bloqueadoHasta: part.bloqueadoHasta[k.direccion] ? new Date(part.bloqueadoHasta[k.direccion] * 1000).toISOString() : null })),
    custodia: { base: cus.base, liberado: cus.liberado, saldo: eurc.balanceOf(cus.direccion), sociedad: eurc.balanceOf(sociedad) },
    participaciones: { emitidas: part.totalSupply, titulares: part.titulares },
    hitos, reglas: reglas.map(([que, t]) => ({ que, revertida: !t.ok, motivo: t.motivo || null, ok: !t.ok })),
    puente: { saldoSociedadPuente: (soc.E.movSociedad || []).filter((m) => m.op === op).reduce((a, m) => a + (m.tipo === 'entrada' ? m.importe : -m.importe), 0), llamadas: (soc.E.llamadas || []).filter((l) => l.op === op).length },
    txs: c.txs, eventos: c.eventos.slice(0, 400)
  };
  r.huellaEventos = sha256(canon(c.eventos));
  return r;
}

export function guardarSimulacion(soc, actor, r) {
  const C = (soc.E.contratos ||= { lista: [], contador: 0 });
  C.simulaciones ||= []; C.contSim = (C.contSim || 0) + 1;
  r.id = `SIM-${String(C.contSim).padStart(4, '0')}`;
  C.simulaciones.push(r); if (C.simulaciones.length > 10) C.simulaciones = C.simulaciones.slice(-10);
  soc.libro.anotar('contrato.simulacion', { actor, objeto: r.id, datos: { op: r.op, fuente: r.fuenteParticipantes, participantes: r.participantes.length, base: r.custodia.base, liberado: r.custodia.liberado,
    hitosLiberados: r.hitos.filter((h) => h.estado === 'liberado').length, reglasOk: r.reglas.every((x) => x.ok), txs: r.txs.length, huellaEventos: r.huellaEventos, simulado: true } });
  soc.guardar();
  return r;
}
export const simulaciones = (soc) => (soc.E.contratos?.simulaciones || []).slice().reverse().map(({ eventos, txs, ...r }) => ({ ...r, txs: txs.length, eventos: eventos.length }));
export const simulacion = (soc, id) => { const r = (soc.E.contratos?.simulaciones || []).find((x) => x.id === id); if (!r) fallo(404, 'Simulación no encontrada'); return r; };
