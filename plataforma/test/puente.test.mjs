// Puente de fondos (beta): el dinero nunca pasa por space.med; compromiso → garantía → llamadas → pago a la constructora.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { registrarCertificacion, avanzarCertificacion } from '../lib/operaciones.mjs';
import { estadoPuente, prepararCompromiso, firmarCompromiso, declararGarantia, conciliarGarantia, emitirLlamada, declararPago, conciliarPago, marcarImpago, pagarDesdeSociedad, cerrarCaptacion } from '../lib/puente.mjs';
import { reparto } from '../public/comun/puente-finanzas.mjs';
import { nuevaClave, direccionDeClave, firmarMensaje } from '../public/comun/cripto/eth.mjs';

const abrir = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-puente-')); const libro = new Libro(dir); return { libro, soc: new Sociedad(dir, libro) }; };
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };
const DIR = { id: 'd', rol: 'direccion', nombre: 'Dirección (prueba)' };
const cerca = (a, b, t = 1) => assert.ok(Math.abs(a - b) <= t, `${a} ≉ ${b}`);

test('reparto: comisiones de space.med y cascada a los socios cuadran', () => {
  const r = reparto({ beneficio: 278725, capital: 500000, meses: 24, costeTotal: 871275 });
  cerca(r.comisiones.estructuracion, 12500); cerca(r.comisiones.seguimiento, 7500);
  cerca(r.aSocios + r.comisiones.exito, 500000 + r.neto, 0.01);
  assert.ok(r.multiplo > 1.3 && r.multiplo < 1.4, String(r.multiplo));
  const malo = reparto({ beneficio: 20000, capital: 500000, meses: 24, costeTotal: 871275 });
  assert.equal(malo.comisiones.exito, 0); // sin superar el preferente no hay comisión de éxito
});

test('ciclo completo: compromiso firmado con billetera, señal conciliada, llamada, pago e impago', () => {
  const { soc, libro } = abrir();
  // billetera verificada para firmar el compromiso
  const k = nuevaClave(), dir = direccionDeClave(k);
  soc.E.inversores.find((x) => x.id === 'inv-i1').billeteras.push({ direccion: dir, verificada: true, tipo: 'space-dev', red: 'Ethereum' });
  assert.equal(atrapa(() => prepararCompromiso(soc, 'inv-i1', 'BELLAVISTA', { importe: 5000 })).estado, 400); // ticket mínimo
  const a = prepararCompromiso(soc, 'inv-i1', 'BELLAVISTA', { importe: 300000, garantia: 'senal', tramo: 'CAP' });
  assert.equal(atrapa(() => firmarCompromiso(soc, 'inv-i1', a.id, {})).estado, 412);
  firmarCompromiso(soc, 'inv-i1', a.id, { firma: firmarMensaje(a.documento.texto, k), direccion: dir, consentimiento: ['compromiso', 'riesgo'] });
  assert.equal(a.firma.tipo, 'eip191');
  assert.equal(a.instruccion.importe, 3000000); // 10 % de 300.000 € en céntimos
  declararGarantia(soc, 'inv-i1', a.id, { referencia: 'transferencia 1' });
  conciliarGarantia(soc, DIR, a.id, { referencia: 'extracto 001' });
  assert.equal(a.estado, 'garantizado');
  const b = prepararCompromiso(soc, 'inv-i2', 'BELLAVISTA', { importe: 200000, garantia: 'total', tramo: 'CAP' });
  firmarCompromiso(soc, 'inv-i2', b.id, { consentimiento: ['compromiso', 'riesgo'] });
  conciliarGarantia(soc, DIR, b.id, { referencia: 'extracto 002' });
  assert.equal(atrapa(() => prepararCompromiso(soc, 'inv-i3', 'BELLAVISTA', { importe: 10000, tramo: 'CAP' })).estado, 409); // capital ya cubierto
  // el préstamo de obra sigue abierto y la operación completa reparte entre lo que queda (aquí, solo el préstamo)
  const d = prepararCompromiso(soc, 'inv-i3', 'BELLAVISTA', { importe: 100000, tramo: 'COMPLETA' });
  assert.deepEqual(d.reparto.map((x) => x.codigo), ['OBR']);
  const tot = estadoPuente(soc, 'BELLAVISTA', { staff: true }).financiacion;
  cerca(tot.total, 87392500, 1); // 100 % en la plataforma: 500.000 € de capital + 373.925 € de préstamo
  // llamada del hito 1 (suelo, ~65,5 %)
  const l = emitirLlamada(soc, DIR, 'BELLAVISTA', { hito: 'BELLAVISTA-CAP-H1' });
  const pa = l.partes.find((x) => x.compromiso === a.id), pb = l.partes.find((x) => x.compromiso === b.id);
  assert.equal(pa.senalAplicada, 3000000);                 // la señal se descuenta primero
  assert.equal(pb.estado, 'cubierta');                     // desembolso total: lo cubre la garantía
  declararPago(soc, 'inv-i1', l.id, { referencia: 'transferencia 2' });
  conciliarPago(soc, DIR, l.id, a.id, { referencia: 'extracto 003' });
  const st = estadoPuente(soc, 'BELLAVISTA', { staff: true });
  cerca(st.resumen.saldoSociedad, 3000000 + 20000000 + pa.aPagar, 1); // señal + total + llamada: todo en la cuenta de la sociedad
  // pago a la constructora: solo contra certificación aprobada
  const c = registrarCertificacion(soc, DIR, 'BELLAVISTA', { mes: 7, importe: 45666.67 });
  assert.equal(atrapa(() => pagarDesdeSociedad(soc, DIR, 'BELLAVISTA', { importe: 45666.67, certificacion: c.id, referencia: 'f1' })).estado, 409);
  avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'revisada' }); avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'aprobada' });
  pagarDesdeSociedad(soc, DIR, 'BELLAVISTA', { importe: 45666.67, certificacion: c.id, referencia: 'Factura 1 + justificante' });
  assert.equal(c.estado, 'pagada');
  assert.ok(estadoPuente(soc, 'BELLAVISTA', { staff: true }).resumen.comisionesDevengadas > 0);
  cerrarCaptacion(soc, DIR, 'BELLAVISTA');
  // impago en la segunda llamada
  const l2 = emitirLlamada(soc, DIR, 'BELLAVISTA', { hito: 'BELLAVISTA-CAP-H2' });
  marcarImpago(soc, DIR, l2.id, a.id, { nota: 'vencida sin pago' });
  assert.equal(a.estado, 'incumplido');
  // el inversor solo ve lo suyo
  const vista = estadoPuente(soc, 'BELLAVISTA', { invId: 'inv-i2' });
  assert.ok(vista.compromisos.every((x) => x.inversor === 'inv-i2'));
  assert.equal(vista.movimientos, undefined);
  assert.ok(libro.verificar().ok);
});

test('beneficio íntegro para los inversores y servicios del grupo space.med (directos o por sociedades del grupo)', async () => {
  const { calculate, defaults } = await import('../public/comun/dossier-finanzas.mjs');
  const { SERVICIOS_DEF } = await import('../public/comun/puente-finanzas.mjs');
  const r = calculate(defaults.base);
  const base = { beneficio: r.profit, capital: r.p.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: r.p.n };
  const x = reparto(base);
  assert.equal(x.promotora, 0);
  // los servicios que ya estaban en el presupuesto no reducen el beneficio; solo los nuevos (constitución + contabilidad)
  cerca(x.servicios.extra, 2500 + 200 * 24, 0.01);
  const sin = reparto({ ...base, servicios: SERVICIOS_DEF.map((s) => ({ ...s, activo: false })) });
  cerca(sin.beneficioTrasComisiones - x.beneficioTrasComisiones, 7300, 0.01);
  cerca(x.totalGrupo, x.comisiones.totalSpaceMed + x.servicios.total, 0.01);
  // todo lo que no cobra el grupo ni Hacienda es de los inversores del capital
  cerca(x.aSocios, r.p.equity + x.neto - x.comisiones.exito, 0.01);
});

test('OADAC es la promotora y el reparto con el promotor queda cerrado', () => {
  const { soc } = abrir();
  const txt = JSON.stringify(soc.E);
  assert.ok(!/nanca/i.test(txt));
  assert.ok(soc.E.promociones.filter((p) => p.real).every((p) => p.operador === 'OADAC (promotora)' && p.programa === 'OADAC-MALLORCA'));
  assert.equal(soc.E.expedientes.BELLAVISTA.hallazgos.find((h) => h.id.endsWith('-SOCIO')).estado, 'cerrado');
  assert.ok(soc.E.expedientes.BELLAVISTA.hallazgos.some((h) => h.id.endsWith('-VINC')));
  assert.ok(estadoPuente(soc, 'BELLAVISTA', { staff: true }).cuentas.sociedad.titular.startsWith('OADAC Bellavista'));
});
