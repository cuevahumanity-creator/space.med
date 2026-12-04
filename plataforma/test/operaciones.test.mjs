// Operaciones reales OADAC Mallorca: el motor portado reproduce el dossier, el traslado al modelo es coherente y nada se simula.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { Motor } from '../lib/motor.mjs';
import { calculate, defaults } from '../public/comun/dossier-finanzas.mjs';
import { operacion, registrarInteres, aportarEvidencia, decidirElemento, registrarCertificacion, avanzarCertificacion, resolverHallazgo } from '../lib/operaciones.mjs';

const abrir = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-op-')); const libro = new Libro(dir); return { dir, libro, soc: new Sociedad(dir, libro) }; };
const cerca = (a, b, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} ≉ ${b}`);
const atrapa = (fn) => { try { fn(); } catch (e) { return e; } assert.fail('se esperaba un error'); };
const DIR = { id: 'd', rol: 'direccion', nombre: 'Dirección (prueba)' };

test('el motor portado reproduce las cifras del dossier R04', () => {
  const b = calculate(defaults.base), a = calculate(defaults.alt);
  cerca(b.profit, 278725); cerca(b.total, 871275); cerca(b.margin, 24.2370, 0.001); cerca(b.peakDebt, 396317.76, 0.01); assert.equal(b.interestReserve, 25000);
  cerca(a.profit, 379650); cerca(a.total, 1520350); cerca(a.interest, 63635.80, 0.01); assert.equal(a.interestReserve, 70000); // el dossier: «63.635,80 € simulados → reserva 70.000 €»
  cerca(a.B.B01, 47600); cerca(a.A.A15, 2250); cerca(b.grossSale, 1265000); cerca(a.grossSale, 1045000);
});

test('las dos operaciones entran como reales, en estudio y sin abrir a inversión', () => {
  const { soc, libro } = abrir();
  const reales = soc.E.promociones.filter((p) => p.real);
  assert.deepEqual(reales.map((p) => p.id).sort(), ['BADIA-BLAVA', 'BELLAVISTA']);
  for (const t of soc.E.tramos.filter((x) => x.real)) assert.equal(t.estado, 'estudio');
  const cap = soc.tra.get('BELLAVISTA-CAP');
  assert.equal(cap.objetivo, 50000000);
  cerca(cap.hitos.reduce((s, h) => s + h.pct, 0), 100, 0.11);
  const obr = soc.tra.get('BADIA-BLAVA-OBR');
  cerca(obr.objetivo / 100, 965350, 1);
  assert.equal(atrapa(() => soc.prepararOrden('inv-i1', { tramo: 'BELLAVISTA-CAP', importe: 5000 })).estado, 409);
  assert.ok(libro.asientos.some((a) => a.tipo === 'operacion.dossier' && a.datos.huella.valor.startsWith('16246ac5')));
  assert.ok(libro.verificar().ok);
});

test('el motor de la demostración no mueve nada de las operaciones reales', () => {
  const { soc } = abrir();
  const m = new Motor(soc);
  for (let i = 0; i < 40; i++) m.paso();
  assert.equal(soc.E.piezas.filter((p) => p.promo === 'BELLAVISTA' || p.promo === 'BADIA-BLAVA').length, 0);
  assert.equal(soc.E.ordenes.filter((o) => o.promo === 'BELLAVISTA' || o.promo === 'BADIA-BLAVA').length, 0);
});

test('interés no vinculante, flujo de expediente CUEVA y certificaciones con su orden', () => {
  const { soc } = abrir();
  assert.equal(atrapa(() => registrarInteres(soc, 'inv-demo', 'BELLAVISTA', { importe: 20000 })).estado, 412);
  registrarInteres(soc, 'inv-demo', 'BELLAVISTA', { importe: 20000, consentimiento: ['no-vinculante'] });
  const op = operacion(soc, 'BELLAVISTA', { invId: 'inv-demo' });
  assert.equal(op.interes.total, 2000000);
  assert.equal(atrapa(() => decidirElemento(soc, DIR, 'BELLAVISTA', '01-titulo', { decision: 'aprobado' })).estado, 409);
  aportarEvidencia(soc, DIR, 'BELLAVISTA', '01-titulo', { referencia: 'Nota simple Registro de Palma nº X (prueba)' });
  assert.equal(decidirElemento(soc, DIR, 'BELLAVISTA', '01-titulo', { decision: 'aprobado' }).estado, 'aprobado');
  const c = registrarCertificacion(soc, DIR, 'BELLAVISTA', { mes: 7, importe: 45666.67, referencia: 'CERT-01' });
  assert.equal(atrapa(() => avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'aprobada' })).estado, 409);
  avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'revisada' });
  avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'aprobada' });
  assert.equal(atrapa(() => avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'pagada' })).estado, 400);
  avanzarCertificacion(soc, DIR, 'BELLAVISTA', c.id, { estado: 'pagada', referencia: 'Factura 2027/001 + justificante' });
  assert.equal(operacion(soc, 'BELLAVISTA', { staff: true }).expediente.pagado, 4566667);
  const h = soc.E.expedientes.BELLAVISTA.hallazgos[0];
  assert.equal(atrapa(() => resolverHallazgo(soc, DIR, 'BELLAVISTA', h.id, { resolucion: 'cerrado' })).estado, 400);
  assert.equal(resolverHallazgo(soc, DIR, 'BELLAVISTA', h.id, { resolucion: 'aceptado', nota: 'Riesgo asumido hasta la oferta bancaria' }).estado, 'aceptado');
});

test('financiación completa en la plataforma: sin capital de la promotora, cifras del dossier intactas', () => {
  const { soc, libro } = abrir();
  for (const id of ['BELLAVISTA', 'BADIA-BLAVA']) {
    const cap = soc.tra.get(`${id}-CAP`), obr = soc.tra.get(`${id}-OBR`);
    assert.equal(cap.nombre, 'Capital del proyecto');
    assert.match(obr.nombre, /inversores/);
    assert.ok(!JSON.stringify(cap).includes('de la promotora'));
    const r = calculate(soc.pro.get(id).parametros);
    cerca((cap.objetivo + obr.objetivo) / 100, r.preSale, 1);
  }
  assert.ok(libro.asientos.some((a) => a.tipo === 'operacion.estructura'));
  assert.equal(soc.E.expedientes.BELLAVISTA.hallazgos.find((h) => h.id.endsWith('-FIN')).titulo, 'Financiación completa por captar');
});
