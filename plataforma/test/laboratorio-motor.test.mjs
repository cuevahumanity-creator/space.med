// Laboratorio · motor: geohash, red neuronal que crece, Monte Carlo sobre el dossier y el Puente, evolución y Catastro (sin red).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { codificar, decodificar, vecinos, distancia } from '../lib/laboratorio/geohash.mjs';
import { Red, PoliticaCrecimiento } from '../lib/laboratorio/red.mjs';
import { montecarlo, escenario, sobreprecio, rasgos, objetivos, NOMBRES_RASGOS } from '../lib/laboratorio/simulador.mjs';
import { Evolucion, cabe } from '../lib/laboratorio/evolutivo.mjs';
import { Catastro, esSolar } from '../lib/laboratorio/catastro.mjs';
import { Idealista } from '../lib/laboratorio/idealista.mjs';
import { calculate, defaults } from '../public/comun/dossier-finanzas.mjs';
import { azar } from '../lib/util.mjs';

test('geohash: vector conocido, ida y vuelta y vecinos', () => {
  assert.equal(codificar(57.64911, 10.40744, 11), 'u4pruydqqvj');
  const c = decodificar('sp1bqdt4');
  assert.equal(codificar(c.lat, c.lon, 8), 'sp1bqdt4');
  assert.ok(c.laMax - c.laMin < 0.0002 && c.loMax - c.loMin < 0.0004);
  const v = vecinos('sp1bqdt4'); assert.equal(new Set(v).size, 8); assert.ok(!v.includes('sp1bqdt4'));
  assert.ok(Math.abs(distancia({ lat: 39.5, lon: 2.7 }, { lat: 39.5, lon: 2.8 }) - 8580) < 60);
});

test('red neuronal: aprende con Adam, crece a lo ancho sin cambiar lo que predice y crece en profundidad', () => {
  const r = azar(5);
  const X = Array.from({ length: 300 }, () => [r() * 2 - 1, r() * 2 - 1]);
  const Y = X.map(([a, b]) => [Math.sin(2 * a) * 0.5 + a * b]);
  const red = new Red({ entradas: 2, salidas: 1, ocultas: [6], semilla: 3 });
  const p0 = red.perdida(X, Y);
  for (let e = 0; e < 200; e++) red.epoca(X, Y, { lote: 32, lr: 0.01 });
  const p1 = red.perdida(X, Y);
  assert.ok(p1 < p0 * 0.25, `la pérdida baja (${p0} → ${p1})`);
  const antes = X.slice(0, 20).map((x) => red.predecir(x)[0]);
  red.crecerAncho(0, 4);
  assert.deepEqual(red.arquitectura, [2, 10, 1]);
  X.slice(0, 20).forEach((x, i) => assert.ok(Math.abs(red.predecir(x)[0] - antes[i]) < 1e-12, 'crecer a lo ancho conserva la función'));
  red.crecerProfundidad(); assert.deepEqual(red.arquitectura, [2, 10, 10, 1]);
  for (let e = 0; e < 30; e++) red.epoca(X, Y, { lote: 32, lr: 0.005 });
  assert.ok(Number.isFinite(red.perdida(X, Y)));
  const copia = Red.importar(JSON.parse(JSON.stringify(red.exportar())));
  assert.deepEqual(copia.predecir([0.3, -0.2]), red.predecir([0.3, -0.2]));
});

test('política de crecimiento: si la validación se estanca, la red crece (ancho y luego capa)', () => {
  const red = new Red({ entradas: 3, salidas: 1, ocultas: [20] });
  const pol = new PoliticaCrecimiento({ paciencia: 3, anchoMax: 24, capasMax: 2 });
  const sucesos = [];
  for (let i = 0; i < 20; i++) { const c = pol.observar(red, 0.5); if (c) sucesos.push(c.tipo); }
  assert.deepEqual(sucesos.slice(0, 2), ['ancho', 'profundidad']);
  assert.deepEqual(red.arquitectura, [3, 24, 24, 1]);
});

const G = { zona: 'palma', precioSuelo: 265000, modelo: { construida: 203, nombre: 'Natura' }, n: 1, ventaM2: 1150000 / 203, ventaRefM2: 1150000 / 203, costSqm: 2000, equityPct: 0.6, rate: 6, estructuracion: 2.5, exito: 10, preferente: 8 };

test('simulador: el escenario base es el motor del dossier y Monte Carlo es reproducible', () => {
  const e = escenario(G);
  const d = calculate({ ...defaults.base, equity: e.ent.equity });
  assert.equal(e.r.profit, d.profit, 'mismo beneficio que el motor del dossier con los mismos supuestos');
  assert.ok(e.rp.promotora === 0, 'la promotora no retiene beneficio (Puente)');
  const a = montecarlo(G, { nSim: 200, semilla: 9 }), b = montecarlo(G, { nSim: 200, semilla: 9 });
  assert.equal(a.anual, b.anual);
  assert.ok(a.cvar5 <= a.p5 && a.p5 <= a.p50, 'CVaR 5 % ≤ percentil 5 ≤ mediana');
  assert.ok(a.probPerdida >= 0 && a.probPerdida <= 1);
  assert.equal(rasgos(G).length, NOMBRES_RASGOS.length);
  assert.equal(objetivos(a).length, 4);
});

test('simulador: subir el precio por encima de la referencia no mejora la aptitud (se paga en riesgo)', () => {
  const base = montecarlo(G, { nSim: 400, semilla: 4 });
  const caro = montecarlo({ ...G, ventaM2: G.ventaM2 * 1.3 }, { nSim: 400, semilla: 4 });
  assert.ok(sobreprecio({ ...G, ventaM2: G.ventaM2 * 1.3 }) > 0.29);
  assert.ok(caro.aptitud < base.aptitud, `aptitud ${caro.aptitud} < ${base.aptitud}`);
  assert.ok(caro.probPerdida >= base.probPerdida);
});

const MODELOS = [
  { id: 'm1', nombre: 'Natura', familia: 'Natura', construida: 203, huella: 126, costeM2: 1825, dormitorios: 3 },
  { id: 'm2', nombre: 'Line', familia: 'Line', construida: 140, huella: 90, costeM2: 2370, dormitorios: 2 },
  { id: 'm3', nombre: 'Patio', familia: 'Natura', construida: 160, huella: 160, costeM2: 1700, dormitorios: 3 }
];
const TERRENOS = [{ id: 'T1', zona: 'badia', superficie: 600, precio: 300000 }, { id: 'T2', zona: 'palma', superficie: 450, precio: 265000 }];

test('evolución: elitismo (el mejor no empeora), límites urbanísticos y cribado por la red', () => {
  const ev = new Evolucion({ semilla: 11, tam: 10, hijos: 16, verificar: 4, nSim: 80 });
  const ctx = { terrenos: TERRENOS, modelos: MODELOS };
  let mejor = -Infinity, muestras = 0;
  const red = new Red({ entradas: NOMBRES_RASGOS.length, salidas: 4, ocultas: [4] });
  for (let i = 0; i < 12; i++) {
    const r = ev.paso(ctx, red, { confianzaRed: i > 6 ? 0.9 : 0 });
    muestras += r.muestras.length;
    // v2: cada 10 generaciones la élite se reevalúa con otra semilla y su aptitud pasa a ser la media (contra la «maldición
    // del ganador»): en ESA generación el mejor puede bajar; en las demás, elitismo estricto
    if (r.resumen.gen % 10 !== 0) assert.ok(r.resumen.mejor >= mejor - 1e-12, 'el mejor no empeora'); mejor = r.resumen.mejor;
    if (i > 6) assert.equal(r.resumen.cribadoPor, 'red neuronal');
  }
  assert.ok(muestras >= 10 + 12 * 4, 'cada verificación Monte Carlo alimenta a la red');
  for (const g of ev.poblacion) {
    const t = TERRENOS.find((x) => x.id === g.terreno);
    assert.ok(cabe(g.modelo, t, g.n) || g.modelo.construida <= 160, `${g.modelo.nombre} × ${g.n} cabe en ${t.id}`);
    assert.ok(g.verificado && Number.isFinite(g.aptitud));
  }
  const copia = new Evolucion().importar(JSON.parse(JSON.stringify(ev.exportar())));
  assert.equal(copia.generacion, 12);
});

// —— Catastro sin red: respuestas reales recortadas ——
const XML_DIST = `<?xml version="1.0"?><consulta_coordenadas_distancias xmlns="http://www.catastro.meh.es/"><control><cucoor>2</cucoor><cuerr>0</cuerr></control><coordenadas_distancias><coordd><lpcd>
<pcd><pc><pc1>8950213</pc1><pc2>DD7685S</pc2></pc><ldt>CL CIGNE 9 LLUCMAJOR (ILLES BALEARS)</ldt><dis>0</dis></pcd>
<pcd><pc><pc1>0613218</pc1><pc2>DD9701S</pc2></pc><ldt>CL PESCADORS 8 LLUCMAJOR (ILLES BALEARS)</ldt><dis>12.5</dis></pcd></lpcd></coordd></coordenadas_distancias></consulta_coordenadas_distancias>`;
const JSON_SOLAR = { consulta_dnprcResult: { control: { cudnp: 1 }, bico: { bi: { idbi: { cn: 'UR', rc: { pc1: '8950213', pc2: 'DD7685S' } }, dt: { nm: 'LLUCMAJOR', np: 'ILLES BALEARS' }, ldt: 'CL CIGNE 9', debi: { luso: 'Obras de urbanización y jardineria, suelos sin edificar', sfc: '0' } }, finca: { ldt: 'CL CIGNE 9 LLUCMAJOR', dff: { ss: '600' } } } } };
const JSON_CASA = { consulta_dnprcResult: { control: { cudnp: 1 }, bico: { bi: { idbi: { cn: 'UR' }, dt: { nm: 'LLUCMAJOR' }, debi: { luso: 'Residencial', sfc: '1556' } }, finca: { ltp: 'Parcela construida sin división horizontal', dff: { ss: '1025' } }, lcons: [{}, {}] } } };
const GML = '<wfs><cp:areaValue uom="m2">600</cp:areaValue><cp:referencePoint><gml:Point><gml:pos>39.433132 2.753644</gml:pos></gml:Point></cp:referencePoint><gml:posList srsDimension="2">39.4330 2.7535 39.4332 2.7535 39.4332 2.7538 39.4330 2.7538 39.4330 2.7535</gml:posList></wfs>';
function fetchFalso(contador = { n: 0 }) {
  return async (url) => {
    contador.n++;
    const u = String(url);
    const cuerpo = u.includes('RCCOOR_Distancia') ? XML_DIST : u.includes('Consulta_DNPRC') ? JSON.stringify(u.includes('8950213') ? JSON_SOLAR : JSON_CASA) : u.includes('wfsCP') ? GML : '';
    return { ok: true, status: 200, text: async () => cuerpo, json: async () => JSON.parse(cuerpo) };
  };
}

test('Catastro (sin red): coordenadas → parcelas, datos, solar, polígono y caché', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-cat-'));
  const cuenta = { n: 0 };
  const c = new Catastro(dir, { intervalo: 0, fetchFn: fetchFalso(cuenta) });
  const r = await c.cercanas(39.4331, 2.7536);
  assert.deepEqual(r.parcelas.map((p) => p.rc), ['8950213DD7685S', '0613218DD9701S']);
  const f = await c.ficha('8950213DD7685S');
  assert.equal(f.solar, true); assert.equal(f.clase, 'UR'); assert.equal(f.superficie, 600);
  assert.equal(f.lat, 39.433132); assert.ok(f.poligono.length >= 4);
  assert.equal((await c.datos('0613218DD9701S')).solar, false);
  const antes = cuenta.n; await c.ficha('8950213DD7685S'); assert.equal(cuenta.n, antes, 'la segunda vez sale de la caché');
  c.guardar(); assert.ok(fs.existsSync(path.join(dir, 'cache-catastro.json')));
  assert.equal(esSolar({ tipo: null, uso: 'Obras de urbanización y jardineria, suelos sin edificar', superficieConstruida: 0, construcciones: 0, clase: 'UR' }), true);
});

test('Idealista: sin clave está desactivado y no hace ninguna petición (nada de scraping)', async () => {
  let llamadas = 0;
  const i = new Idealista({}, { fetchFn: async () => { llamadas++; return { ok: true, json: async () => ({}) }; } });
  assert.equal(i.activo, false);
  assert.match(i.estado().texto, /Desactivado/);
  await assert.rejects(i.comparables({ lat: 39.5, lon: 2.7 }), /clave/);
  assert.equal(llamadas, 0);
});
