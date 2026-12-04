import test from 'node:test';
import assert from 'node:assert/strict';
import { cuotaFrancesa, saldoTras, tir, van, proyectarClub, simularHipoteca, proyectarPool, proyectarOpcion, proyectarValor, cascada } from '../public/comun/finanzas.mjs';

const cerca = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

test('cuota francesa: 200.000 € a 30 años al 3 % = 843,21 €/mes (fórmula de referencia)', () => {
  cerca(cuotaFrancesa(200000, 3, 30), 843.21, 0.01);
  cerca(cuotaFrancesa(120000, 0, 10), 1000, 1e-9);
  cerca(saldoTras(200000, 3, 30, 360), 0, 0.01);
  cerca(saldoTras(200000, 3, 30, 0), 200000, 1e-6);
});

test('TIR: casos de libro', () => {
  cerca(tir([-100, 110]), 0.10, 1e-6);
  cerca(tir([-1000, 0, 0, 1331]), 0.10, 1e-6);
  cerca(tir([-100, 60, 60]), 0.130662, 1e-5);
  assert.equal(tir([100, 50]), null);
  cerca(van(0.1, [-1000, 0, 0, 1331]), 0, 1e-6);
});

test('club en alquiler: cuadra equity, deuda y TIR razonable', () => {
  const c = proyectarClub();
  cerca(c.compra, 6 * 235000 * 0.95, 0.01);
  cerca(c.equity, c.compra * 0.5 + c.compra * 0.115, 0.01);
  assert.equal(c.anos.length, 10);
  assert.ok(c.tir > 0.02 && c.tir < 0.2, String(c.tir));
  assert.ok(c.anos.at(-1).venta > 0);
});

test('hipoteca: apto con 80 % LTV y DTI bajo; no apto si la cuota supera el 35 %', () => {
  const ok = simularHipoteca({ precio: 200000, ahorro: 63000, ingresos: 4000, plazo: 30, tipo: 3, gastosCompra: 11.5 });
  assert.ok(ok.apto, ok.motivos.join(' | '));
  cerca(ok.principal, 200000 + 23000 - 63000, 0.01);
  const no = simularHipoteca({ precio: 200000, ahorro: 63000, ingresos: 1500, plazo: 30, tipo: 3 });
  assert.equal(no.apto, false);
  assert.ok(no.motivos.some((m) => /ingresos/.test(m)));
  cerca(ok.cuadro.reduce((a, x) => a + x.capital, 0), ok.principal, 0.5);
});

test('pool hipotecario: TIR ≈ tipo − servicio − provisión', () => {
  const p = proyectarPool({ prepago: 0 });
  cerca(p.tir, (3.45 - 0.35 - 0.5) / 100, 0.004);
});

test('opción a compra y cartera viva devuelven TIR finitas', () => {
  const o = proyectarOpcion();
  assert.ok(Number.isFinite(o.tirEsperada) && o.tirEsperada > 0);
  assert.ok(o.pagaInquilino < o.precioOpcion);
  const v = proyectarValor();
  assert.ok(Number.isFinite(v.tir) && v.valorPreservado > 0);
});

test('cascada: la deuda de fábrica cobra antes que el suelo; con caída fuerte el suelo pierde y la fábrica no', () => {
  const promo = { economia: { ventas: 4380000, comercial: 131400, obra: 1650000 }, tramos: [
    { codigo: 'SUE', objetivo: 1680000, retorno: 13.5, plazo: 30 }, { codigo: 'DIS', objetivo: 115500, retorno: 11, plazo: 18 },
    { codigo: 'FAB', objetivo: 1155000, retorno: 9, plazo: 12 }, { codigo: 'LOG', objetivo: 165000, retorno: 7, plazo: 6 },
    { codigo: 'MON', objetivo: 330000, retorno: 8.5, plazo: 8 }, { codigo: 'COM', objetivo: 131400, retorno: 10, plazo: 12 }] };
  const base = cascada(promo);
  assert.ok(base.filas.every((f) => f.cobertura > 0.999));
  const mal = cascada(promo, { precio: -35 });
  assert.equal(mal.filas[0].codigo, 'FAB');
  assert.ok(mal.filas.find((f) => f.codigo === 'FAB').cobertura > 0.999);
  assert.ok(mal.filas.find((f) => f.codigo === 'SUE').capitalCubierto < 1);
  assert.ok(base.filas.find((f) => f.codigo === 'FAB').colchonPrecio < base.filas.find((f) => f.codigo === 'SUE').colchonPrecio);
});
