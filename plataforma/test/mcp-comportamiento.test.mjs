// Análisis de comportamiento: el autoencoder aprende, detecta un atípico sembrado y solo alerta cuando una persona lo decide.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';
import { Autoencoder, kmedias, silueta } from '../lib/mcp/autoencoder.mjs';
import { analizar, enviarAlertas, rasgos } from '../lib/mcp/comportamiento.mjs';
import { azar } from '../lib/util.mjs';

const abrir = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-comp-')); const libro = new Libro(dir); return { libro, soc: new Sociedad(dir, libro) }; };
const DIR = { id: 'd', rol: 'direccion', nombre: 'Dirección (prueba)' };

test('autoencoder: baja la pérdida, es determinista y separa un punto fuera de la variedad', () => {
  const r = azar(3);
  const X = Array.from({ length: 80 }, () => { const a = r() * 2 - 1, b = r() * 2 - 1; return [a, b, a + b, a - b, 0.5 * a]; });
  const red = new Autoencoder([5, 6, 2, 6, 5], { semilla: 1 });
  const h = red.entrenar(X, { epocas: 300 });
  assert.ok(h.at(-1)[1] < h[0][1] * 0.5, `la pérdida baja: ${h[0][1]} → ${h.at(-1)[1]}`);
  const red2 = new Autoencoder([5, 6, 2, 6, 5], { semilla: 1 }); red2.entrenar(X, { epocas: 300 });
  assert.equal(red.huella(), red2.huella());
  const normal = red.errores([0.3, -0.2, 0.1, 0.5, 0.15]).medio, raro = red.errores([0.3, -0.2, 1.8, -1.6, -0.9]).medio;
  assert.ok(raro > 5 * normal, `${raro} ≫ ${normal}`);
  const km = kmedias([[0, 0], [0.1, 0], [0, 0.1], [5, 5], [5.1, 5], [5, 5.1]], 2);
  assert.equal(new Set(km.asignacion.slice(0, 3)).size, 1); assert.notEqual(km.asignacion[0], km.asignacion[3]);
  assert.ok(silueta([[0, 0], [0.1, 0], [0, 0.1], [5, 5], [5.1, 5], [5, 5.1]], km.asignacion) > 0.9);
});

test('comportamiento: rasgos, atípico sembrado (ráfaga de revocaciones de madrugada) y alertas solo con decisión humana', () => {
  const { soc, libro } = abrir();
  assert.equal(rasgos(soc).length, soc.E.inversores.length);
  // siembra un comportamiento extraño: 12 órdenes revocadas a las 3 de la madrugada en un día
  const x = soc.E.inversores.find((y) => y.id === 'inv-0005') || soc.E.inversores[5];
  const base = new Date(); base.setHours(3, 0, 0, 0);
  for (let i = 0; i < 12; i++) soc.E.ordenes.push({ id: 'ORD-X' + i, inversor: x.id, importe: 990000 + i, metodo: 'eurc', estado: 'revocada', creada: new Date(base.getTime() + i * 60000).toISOString(), firmada: new Date(base.getTime() + i * 60000).toISOString(), reparto: [] });
  const alertasAntes = soc.E.alertas.length;
  const r = analizar(soc, DIR, { epocas: 400 });
  assert.equal(soc.E.alertas.length, alertasAntes, 'analizar no crea alertas: solo propone');
  const yo = r.inversores.find((y) => y.id === x.id);
  assert.ok(yo.anomalo, 'el inversor sembrado sale atípico');
  assert.ok(yo.explicacion.some((e) => ['revocaciones', 'rafaga', 'nocturnas', 'frecuencia', 'eurc', 'importeMedio', 'dispersion'].includes(e.rasgo)));
  assert.ok(r.k >= 3 && r.segmentos.length === r.k);
  assert.ok(libro.asientos.some((a) => a.tipo === 'comportamiento.analisis' && a.objeto === r.id));
  const normal = r.inversores.find((y) => !y.anomalo);
  assert.throws(() => enviarAlertas(soc, DIR, { inversores: [normal.id] }), /no supera el umbral/);
  const { creadas } = enviarAlertas(soc, DIR, { inversores: [x.id] });
  assert.equal(creadas.length, 1); assert.equal(creadas[0].tipo, 'comportamiento');
  assert.equal(enviarAlertas(soc, DIR, { inversores: [x.id] }).creadas.length, 0, 'no duplica alertas abiertas');
});
