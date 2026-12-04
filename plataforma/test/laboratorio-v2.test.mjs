// Laboratorio v2 (3-dic-2026): conjunto de redes, archipiélago, ámbitos de estudio, equipo ampliado, consejo y migración.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Laboratorio } from '../lib/laboratorio/laboratorio.mjs';
import { atenderMcp } from '../lib/laboratorio/mcp.mjs';
import { Red, Conjunto, spearman } from '../lib/laboratorio/red.mjs';
import { Archipielago, Evolucion } from '../lib/laboratorio/evolutivo.mjs';
import { rasgos, ampliarRasgos, NOMBRES_RASGOS, montecarlo } from '../lib/laboratorio/simulador.mjs';
import { resolverLocal, cajaWkt, referenciaPrecio } from '../lib/laboratorio/territorio.mjs';
import { decidirConsejo } from '../lib/laboratorio/analisis.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const catalogo = [path.join(RAIZ, 'datos', 'laboratorio', 'catalogo-generador.json')].find((f) => fs.existsSync(f));
async function nuevoLab(opts = {}) {
  const dir = tmp('lab2-');
  if (catalogo) fs.copyFileSync(catalogo, path.join(dir, 'catalogo-generador.json'));
  const lab = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false, ...opts }); await lab.listo; return lab;
}
const PERSONA = { id: 'dev-direccion', rol: 'direccion', nombre: 'Dirección (prueba)' };

// CartoCiudad y Catastro falsos (sin red): Sóller y la lista de municipios de Girona
const POLI = (x, y) => `MULTIPOLYGON(((${x} ${y},${x + 0.02} ${y},${x + 0.02} ${y + 0.015},${x} ${y + 0.015},${x} ${y})))`;
const fetchFalso = async (url) => {
  let cuerpo = '';
  if (url.includes('candidatesJsonp')) {
    const q = decodeURIComponent(url.match(/q=([^&]+)/)[1]).toLowerCase();
    const c = q.includes('soller') || q.includes('sóller') ? [{ id: '400000031', type: 'poblacion', muni: 'Sóller', muniCode: '07061', poblacion: 'Sóller', province: 'Illes Balears', provinceCode: '07', comunidadAutonoma: 'Illes Balears', comunidadAutonomaCode: '04' }]
      : q.includes('agullana') ? [{ id: '900001', type: 'poblacion', muni: 'Agullana', muniCode: '17001', poblacion: 'Agullana', province: 'Girona', provinceCode: '17', comunidadAutonoma: 'Cataluña/Catalunya', comunidadAutonomaCode: '09' }] : [];
    cuerpo = `callback(${JSON.stringify(c)})`;
  } else if (url.includes('findJsonp')) {
    const id = url.match(/id=([^&]+)/)[1];
    const f = id === '400000031' ? { muni: 'Sóller', muniCode: '07061', poblacion: 'Sóller', provinceCode: '07', province: 'Illes Balears', comunidadAutonomaCode: '04', comunidadAutonoma: 'Illes Balears', geom: POLI(2.70, 39.76) }
      : { muni: 'Agullana', muniCode: '17001', poblacion: 'Agullana', provinceCode: '17', province: 'Girona', comunidadAutonomaCode: '09', comunidadAutonoma: 'Cataluña', geom: POLI(2.84, 42.39) };
    cuerpo = `callback(${JSON.stringify(f)})`;
  } else if (url.includes('ConsultaMunicipio')) {
    cuerpo = '<x><muni><nm>AGULLANA</nm><loine><cp>17</cp><cm>1</cm></loine></muni><muni><nm>GIRONA</nm><loine><cp>17</cp><cm>79</cm></loine></muni></x>';
  } else return { ok: false, status: 404, text: async () => '' };
  return { ok: true, status: 200, text: async () => cuerpo };
};

test('red v2: crecer en entradas y reescalar conservan la función; el conjunto ordena y mide su incertidumbre', () => {
  const r = new Red({ entradas: 3, salidas: 2, ocultas: [5] }); const x = [0.3, -0.2, 0.7];
  const a = r.predecir(x); r.crecerEntradas(2); const b = r.predecir([...x, 0.9, -0.4]);
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-12));
  const c0 = r.predecir([...x, 0, 0]); r.reescalarSalida([2, 0.5], [1, -1]); const c1 = r.predecir([...x, 0, 0]);
  assert.ok(Math.abs(c1[0] - (2 * c0[0] + 1)) < 1e-12 && Math.abs(c1[1] - (0.5 * c0[1] - 1)) < 1e-12);
  const q = new Red({ entradas: 2, salidas: 1, ocultas: [10] }); assert.equal(q.podar(0, 3), 3); assert.deepEqual(q.arquitectura, [2, 7, 1]);
  const X = [], Y = [], ids = [];
  for (let i = 0; i < 500; i++) { const p = [Math.sin(i * 1.7) , Math.cos(i * 0.37)]; X.push(p); Y.push([Math.sin(3 * p[0]) + 4 * p[1] * p[1] + (i % 97 === 0 ? 40 : 0)]); ids.push(i); }
  const C = new Conjunto({ entradas: 2, salidas: 1, pbtCada: 4 }); let d;
  for (let t = 0; t < 30; t++) d = C.entrenar(X, Y, ids, { epocas: 2 });
  assert.ok(C.eventos.length > 0, 'hay entrenamiento poblacional');
  assert.ok(spearman(X.slice(0, 200).map((x, i) => [C.predecir(x)[0], Y[i][0]])) > 0.8, 'ordena como la función real pese a las colas');
  assert.ok(C.incertidumbre(X[0]).sd[0] >= 0);
  const C2 = Conjunto.importar(JSON.parse(JSON.stringify(C.exportar())));
  assert.ok(Math.abs(C2.predecir(X[3])[0] - C.predecir(X[3])[0]) < 1e-9, 'se guarda y se recupera igual');
  assert.ok(d.r2.length === 1);
});

test('rasgos v2: 13 rasgos y los escenarios de la v1 se amplían sin perder nada', () => {
  assert.equal(NOMBRES_RASGOS.length, 13);
  const g = { n: 1, precioSuelo: 265000, modelo: { construida: 203 }, ventaM2: 5665, costSqm: 2000, equityPct: 0.4, rate: 6, estructuracion: 2.5, exito: 10, preferente: 8, zona: 'palma', ventaRefM2: 5665 };
  const x = rasgos(g); assert.equal(x.length, 13);
  const v1 = x.slice(0, 11), v2 = ampliarRasgos(v1);
  v2.forEach((v, i) => assert.ok(Math.abs(v - x[i]) < 1e-9, `rasgo ${i}`));
});

test('migración de un laboratorio v1: la red histórica entra en el conjunto, la población se reparte en islas, rasgos saneados', async () => {
  const lab = await nuevoLab(); const dir = lab.dir;
  // estado v1 simulado: red única, 11 rasgos, población única y rasgos saturados
  const vieja = new Red({ entradas: 11, salidas: 4, ocultas: [26, 26] });
  const X = Array.from({ length: 40 }, (_, i) => Array.from({ length: 11 }, (_, j) => Math.sin(i + j) * 0.5)), Y = X.map((x) => [x[0], x[1], 0.1, x[2]]);
  fs.writeFileSync(path.join(dir, 'red.json'), JSON.stringify({ red: vieja.exportar(), politica: {}, X, Y }));
  for (let i = 0; i < 4; i++) lab.generacion();
  const pob = lab.evo.poblacion.slice(0, 6);
  const E = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8'));
  E.evolucion = { semilla: 1, generacion: 478, poblacion: pob, historia: [] }; E.agentes = E.agentes.slice(0, 7); E.agentes[0].rasgos = { audacia: 0, rigor: 1, optimismo: 1 };
  delete E.ambitos; E.migraciones = []; E.turno = 957;
  fs.writeFileSync(path.join(dir, 'estado.json'), JSON.stringify(E));
  const otra = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false }); await otra.listo;
  assert.ok(fs.existsSync(path.join(dir, 'red-v1.json')), 'copia de la red v1');
  assert.ok(otra.red.miembros[0].origen.startsWith('red histórica v1'), 'la red histórica es un miembro');
  assert.equal(otra.X[0].length, 13, 'escenarios ampliados a 13 rasgos');
  const x0 = X[0], ex = ampliarRasgos(x0);
  assert.ok(Math.abs(otra.red.miembros[0].red.predecir(ex)[0] - vieja.predecir(x0)[0]) < 1e-9, 'misma función tras ampliar entradas');
  assert.equal(otra.evo.generacion, 478); assert.ok(otra.evo.islas.size >= 1 && otra.evo.poblacion.length === 6, 'población repartida por islas');
  assert.equal(otra.E.agentes.length, 12);
  const R = otra.E.agentes[0].rasgos; assert.ok(R.audacia >= 0.05 && R.rigor <= 0.95, 'rasgos saturados saneados');
  assert.ok(otra.libro.asientos.some((a) => a.tipo === 'red.migracion') && otra.libro.verificar().ok);
});

test('archipiélago: islas por zona, nichos (sin colapso) y migración de genes financieros', async () => {
  const lab = await nuevoLab();
  for (let i = 0; i < 30; i++) lab.generacion();
  assert.ok(lab.evo.islas.size >= 3, 'varias islas (una por zona)');
  for (const e of lab.evo.islas.values()) { const k = new Map(); for (const g of e.poblacion) { const n = `${g.terreno}|${g.modelo.id}|${g.n}`; k.set(n, (k.get(n) || 0) + 1); } assert.ok(e.poblacion.length < 6 || k.size >= 2, `la isla ${e.zona} no colapsa en un solo proyecto`); }
  assert.ok(lab.evo.migraciones >= 1);
  assert.ok(lab.evo.historia.at(-1).diversidad > 1);
  const copia = new Archipielago().importar(JSON.parse(JSON.stringify(lab.evo.exportar())));
  assert.equal(copia.generacion, lab.evo.generacion); assert.equal(copia.islas.size, lab.evo.islas.size);
});

test('ámbitos: provincia, comunidad y nacional sin red (capitales); municipio y lista de Catastro con CartoCiudad', async () => {
  assert.deepEqual(resolverLocal('Comunitat Valenciana').map((x) => x.nivel), ['comunidad']);
  assert.deepEqual(resolverLocal('España').map((x) => x.nivel), ['nacional']);
  assert.equal(resolverLocal('Alacant')[0].codigo, '03');
  assert.ok(cajaWkt(POLI(2.7, 39.76)).radio >= 350);
  assert.equal(referenciaPrecio({ provincia: '17', ccaa: '09' }).evidencia, 'concepto');
  const lab = await nuevoLab({ fetchFn: fetchFalso });
  lab.geo.intervalo = 0;
  const yo = { actor: PERSONA, nombre: PERSONA.nombre };
  const m = await lab.encargarEstudio({ texto: 'Sóller', prioridad: 4 }, yo);
  assert.equal(m.ambito.nivel, 'municipio'); assert.equal(m.ambito.zonas[0], 'm-07061');
  assert.ok(lab.E.terrenos.some((t) => t.zona === 'm-07061' && t.evidencia === 'simulado'), 'parcela tipo de la zona nueva');
  const p = await lab.encargarEstudio({ texto: 'Girona' }, yo);
  assert.equal(p.ambito.nivel, 'provincia'); assert.ok(p.ambito.zonas.includes('c-17'), 'capital desplegada');
  const { turnoDespliegue, elegirZona, zonasActivas } = await import('../lib/laboratorio/ambitos.mjs');
  await turnoDespliegue(lab);
  assert.ok(p.ambito.zonas.includes('m-17001'), 'municipio de la lista de Catastro ubicado con CartoCiudad');
  const n = await lab.encargarEstudio({ texto: 'España' }, yo);
  assert.equal(n.ambito.nivel, 'nacional'); assert.equal(n.ambito.zonas.length, 1); assert.ok(n.ambito.pendientes.length >= 40, 'capitales de las 47 provincias de régimen común');
  assert.ok(!n.ambito.pendientes.some((x) => ['c-01', 'c-20', 'c-31', 'c-48'].includes(x.id)), 'sin catastros forales');
  const c = await lab.encargarEstudio({ texto: 'Comunitat Valenciana' }, yo);
  assert.equal(c.ambito.nivel, 'comunidad');
  assert.ok((await lab.encargarEstudio({ texto: 'Girona' }, yo)).existente, 'no se duplica');
  assert.ok(zonasActivas(lab).has(elegirZona(lab)), 'el bandido elige una zona activa');
  // referencia con fuente para Girona: la zona deja de ser «concepto»
  lab.fijarReferencia({ nivel: 'provincia', codigo: '17', ventaM2: 3200, sueloM2: 280, fuente: 'tasación de prueba T-001 (dic 2026)' }, PERSONA);
  assert.equal((await import('../lib/laboratorio/simulador.mjs')).zona('c-17').evidencia, 'validar');
  assert.throws(() => lab.fijarReferencia({ nivel: 'provincia', codigo: '17', ventaM2: 3200, sueloM2: 280, fuente: '' }, PERSONA), /fuente/);
  // pausar un ámbito saca sus zonas del estudio
  lab.cambiarAmbito(m.ambito.id, { estado: 'pausado' }, PERSONA);
  assert.ok(!zonasActivas(lab).has('m-07061'));
  const ctx = lab.contextoEvo(); assert.ok(ctx.terrenos.every((t) => zonasActivas(lab).has(t.zona)));
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'ambito.encargado') && lab.libro.asientos.some((a) => a.tipo === 'zona.desplegada') && lab.libro.verificar().ok && lab.verificarCadena().ok);
  // sin red: un municipio no se puede localizar (error claro), pero las capitales sí
  const sin = await nuevoLab();
  await assert.rejects(sin.encargarEstudio({ texto: 'Sóller' }, yo), /CartoCiudad|localizar/);
  assert.equal((await sin.encargarEstudio({ texto: 'Madrid' }, yo)).ambito.zonas[0], 'c-28');
});

test('equipo ampliado, análisis, consejo y calibración por acierto', async () => {
  const lab = await nuevoLab();
  for (let i = 0; i < 8; i++) lab.generacion();
  const p = lab.proponer(lab.evo.poblacion[0], 'vera'); lab.simular(p);
  const A = lab.analizar(p);
  assert.ok(A.estres.anual < p.simulacion.anual, 'el estrés empeora la rentabilidad');
  assert.ok(A.equilibrio.caidaVentaMax >= 0 && A.sensibilidad.length === 5 && A.cueva.tramos.length === 3);
  for (const id of ['roc', 'nil', 'mar', 'gil']) { const it = await lab.intervenir(p, id); assert.ok(it.texto.length > 40 && ['a favor', 'en contra', 'abstención'].includes(it.voto), id); }
  // consejo: con el proceso completo y una parcela simulada, como mucho condicionada
  p.comite = { aprobado: true, motivo: 'prueba' }; p.auditoria = lab.auditar(p); p.estado = 'en consejo';
  const c = lab.consejo(p);
  assert.ok(['condicionada', 'rechazo'].includes(c.veredicto), 'sin parcela real no hay aprobación definitiva');
  if (c.veredicto === 'condicionada') assert.ok(c.condiciones.some((x) => /parcela/.test(x)));
  assert.equal(c.asientos.length, 5);
  assert.ok(lab.E.agentes.some((a) => a.calibracion.votos > 0), 'los votos se puntúan contra el consejo');
  assert.ok(lab.E.agentes.every((a) => Object.values(a.rasgos).every((v) => v >= 0.05 && v <= 0.95)));
  // un consejo con estrés que rompe → veto de riesgos
  const roto = decidirConsejo({ ...p, simulacion: { ...p.simulacion, probPerdida: 0.3 } });
  assert.equal(roto.veredicto, 'rechazo'); assert.ok(roto.vetos.length >= 1);
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'proyecto.consejo') && lab.libro.asientos.some((a) => a.tipo === 'proyecto.analizado'));
});

test('MCP v2: proponer sin modelo elige el MEJOR (no al azar); encargar estudio, análisis, consejo y referencias', async () => {
  const lab = await nuevoLab();
  for (let i = 0; i < 4; i++) lab.generacion();
  const rpc = (name, args) => atenderMcp(lab, { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, { id: 'externo', nombre: 'Agente externo' });
  const l = await atenderMcp(lab, { jsonrpc: '2.0', id: 1, method: 'tools/list' }, { id: 'externo' });
  for (const n of ['encargar_estudio', 'ambitos', 'analizar_proyecto', 'consejo', 'fijar_referencia']) assert.ok(l.result.tools.some((t) => t.name === n), n);
  const t = lab.E.terrenos.find((x) => x.superficie >= 600);
  const r1 = await rpc('proponer_proyecto', { terreno: t.id }), r2 = await rpc('proponer_proyecto', { terreno: t.id });
  assert.ok(!r1.result.isError, r1.result.content?.[0]?.text);
  const p1 = lab.proyecto(r1.result.structuredContent.id), p2 = lab.proyecto(r2.result.structuredContent.id);
  assert.equal(p1.genoma.modelo.id, p2.genoma.modelo.id, 'determinista: misma parcela y genes → mismo modelo');
  assert.match(r1.result.structuredContent.eleccionModelo, /mejor de \d+ combinaciones/);
  // el elegido es al menos tan bueno como cualquier modelo al azar con los mismos genes y la misma semilla
  const azar = lab.optimizarParcela(t, Object.fromEntries(['ventaF', 'factorObra', 'equityPct', 'rate', 'estructuracion', 'exito', 'preferente'].map((k) => [k, p1.genoma[k]])), { nSim: 96 });
  assert.ok(p1.genoma.aptitud >= azar.mejor.aptitud - 1e-9);
  assert.ok(!(await rpc('analizar_proyecto', { proyecto: p1.id })).result.isError);
  assert.ok((await rpc('consejo', { proyecto: p1.id })).result.isError, 'el consejo va después del comité');
  const am = await rpc('ambitos', {}); assert.ok(am.result.structuredContent.ambitos.length >= 1);
  const e = await rpc('encargar_estudio', { texto: 'Valencia', nivel: 'provincia', prioridad: 2, motivo: 'probar' });
  assert.ok(!e.result.isError, e.result.content?.[0]?.text); assert.equal(e.result.structuredContent.nivel, 'provincia');
  assert.ok((await rpc('fijar_referencia', { texto: 'Valencia', nivel: 'provincia', ventaM2: 2600, sueloM2: 200, fuente: 'x' })).result.isError, 'sin fuente no');
  assert.ok(!(await rpc('fijar_referencia', { texto: 'Valencia', nivel: 'provincia', ventaM2: 2600, sueloM2: 200, fuente: 'estadística de prueba 3T 2026' })).result.isError);
});

test('evolución: la criba con conjunto usa incertidumbre y verifica siempre 2 hijos al azar (medición honesta)', () => {
  const MODELOS = [{ id: 'm1', nombre: 'Natura', familia: 'Natura', construida: 203, huella: 126, costeM2: 1825, dormitorios: 3 }, { id: 'm2', nombre: 'Line', familia: 'Line', construida: 140, huella: 90, costeM2: 2370, dormitorios: 2 }];
  const ctx = { terrenos: [{ id: 'T1', zona: 'badia', superficie: 600, precio: 300000 }, { id: 'T2', zona: 'palma', superficie: 450, precio: 265000 }], modelos: MODELOS };
  const ev = new Evolucion({ semilla: 3, tam: 8, hijos: 16, verificar: 6, nSim: 60 });
  const C = new Conjunto({ entradas: NOMBRES_RASGOS.length, salidas: 4 });
  let r; for (let i = 0; i < 3; i++) r = ev.paso(ctx, C, { confianzaRed: 0.9 });
  assert.equal(r.resumen.cribadoPor, 'red neuronal');
  assert.equal(r.resumen.verificados, 6); assert.equal(r.resumen.pares.length, 6, 'todos los verificados dan un par predicción/realidad');
  assert.ok(Number.isFinite(montecarlo(ev.poblacion[0], { nSim: 50, estres: true }).anual));
});

test('coste de obra regional: Mallorca igual que siempre, Península 1.650 €/m², resto «concepto»; logística desde la red CUEVA', async () => {
  const { zona, ZONAS } = await import('../lib/laboratorio/simulador.mjs');
  const { completar } = await import('../lib/laboratorio/evolutivo.mjs');
  const { referenciaObra, logistica, T_POR_CAMION } = await import('../lib/laboratorio/territorio.mjs');
  assert.equal(referenciaObra({ provincia: '28', ccaa: '13' }).obraM2, 1650);
  assert.equal(referenciaObra({ provincia: '28', ccaa: '13' }).evidencia, 'validar');
  assert.equal(referenciaObra({ provincia: '07', ccaa: '04' }).obraM2, 2000);
  assert.equal(referenciaObra({ provincia: '35', ccaa: '05' }).evidencia, 'concepto', 'Canarias sin presupuesto');
  assert.equal(T_POR_CAMION, 21.7, 'caso Piedrahita');
  const lab = await nuevoLab();
  const yo = { actor: PERSONA, nombre: PERSONA.nombre };
  await lab.encargarEstudio({ texto: 'Madrid' }, yo); await lab.encargarEstudio({ texto: 'Las Palmas', nivel: 'provincia' }, yo);
  assert.equal(zona('c-28').obraM2, 1650); assert.equal(zona('c-35').evidenciaObra, 'concepto');
  // misma casa y genes: en Mallorca el coste de siempre (2.000/1.825), en Madrid un 17,5 % menos
  const m = lab.gen.catalogo.find((x) => x.construida > 150 && x.construida < 250);
  const base = { id: 'G-x', n: 1, modelo: m, ventaF: 1, factorObra: 1.1, equityPct: 0.5, rate: 6, estructuracion: 2.5, exito: 10, preferente: 8 };
  const tP = lab.E.terrenos.find((t) => t.zona === 'palma'), tM = lab.E.terrenos.find((t) => t.zona === 'c-28');
  const gP = completar({ ...base, terreno: tP.id }, { terrenos: [tP], modelos: lab.gen.catalogo }), gM = completar({ ...base, terreno: tM.id }, { terrenos: [tM], modelos: lab.gen.catalogo });
  assert.equal(gP.costSqm, Math.round(m.costeM2 * (2000 / 1825) * 1.1));
  assert.ok(Math.abs(gM.costSqm / gP.costSqm - 1650 / 2000) < 0.01);
  // logística: Mallorca → Hub de Menorca por mar; Madrid → planta activa por carretera
  const lp = logistica(zona('palma').lat, zona('palma').lon, { isla: 'mallorca' });
  assert.equal(lp.nodo.id, 'menorca'); assert.equal(lp.nodo.mar, true);
  const lm = logistica(40.4168, -3.7038); assert.equal(lm.nodo.mar, false); assert.equal(lm.nodo.estado, 'activo');
  assert.ok(lab.gen.catalogo.some((x) => x.toneladas > 0), 'el catálogo trae el peso del despiece CUEVA');
  // análisis y consejo: con obra «concepto» (Canarias) el consejo lo pide como condición
  for (let i = 0; i < 6; i++) lab.generacion();
  const tC = lab.E.terrenos.find((t) => t.zona === 'c-35');
  const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: tC.id, n: 1 }, 'vera'); lab.simular(p); const A = lab.analizar(p);
  assert.equal(A.procesos.evidenciaObra, 'concepto'); assert.ok(A.procesos.logistica.camiones >= 1 && A.procesos.logistica.mar);
  p.comite = { aprobado: true, motivo: 'prueba' }; p.auditoria = lab.auditar(p); p.estado = 'en consejo';
  const c = lab.consejo(p);
  if (c.veredicto !== 'rechazo') assert.ok(c.condiciones.some((x) => /coste de obra/.test(x)));
  // una persona fija un presupuesto de obra para Canarias: solo cambia la obra, no el precio de venta
  const antes = zona('c-35').evidencia;
  lab.fijarReferencia({ nivel: 'comunidad', codigo: '05', obraM2: 1900, fuente: 'presupuesto de prueba P-123 (dic 2026)' }, PERSONA);
  assert.equal(zona('c-35').obraM2, 1900); assert.equal(zona('c-35').evidenciaObra, 'validar'); assert.equal(zona('c-35').evidencia, antes, 'la venta no cambia de evidencia');
  // y una zona de Mallorca por su id
  lab.fijarReferencia({ nivel: 'zona', codigo: 'campos', obraM2: 1950, fuente: 'presupuesto de prueba Campos' }, PERSONA);
  assert.equal(zona('campos').obraM2, 1950);
  Object.assign(ZONAS.find((z) => z.id === 'campos'), { obraM2: 2000, evidenciaObra: 'validar' }); // deja las zonas base como estaban para otras pruebas
});

test('obra: grandes capitales y su área 1.650 €/m²; resto de la Península 1.200 €/m²', async () => {
  const { referenciaObra, granCapital } = await import('../lib/laboratorio/territorio.mjs');
  assert.equal(referenciaObra({ provincia: '28', ccaa: '13', lat: 40.4168, lon: -3.7038 }).obraM2, 1650, 'Madrid');
  assert.equal(referenciaObra({ provincia: '08', ccaa: '09', lat: 41.45, lon: 2.25 }).obraM2, 1650, 'Badalona: área de Barcelona');
  assert.equal(referenciaObra({ provincia: '48', ccaa: '16', lat: 43.263, lon: -2.935 }).obraM2, 1650, 'Bilbao');
  assert.equal(referenciaObra({ provincia: '17', ccaa: '09', lat: 41.9794, lon: 2.8214 }).obraM2, 1200, 'Girona no es equiparable');
  assert.equal(referenciaObra({ provincia: '08', ccaa: '09', lat: 41.93, lon: 2.25 }).obraM2, 1200, 'Vic: provincia de Barcelona pero fuera del área');
  assert.equal(referenciaObra({ provincia: '41', ccaa: '01', lat: 37.3891, lon: -5.9845 }).obraM2, 1200, 'Sevilla');
  assert.equal(referenciaObra({ provincia: '07', ccaa: '04' }).obraM2, 2000, 'Baleares no cambia');
  assert.ok(granCapital({ provincia: '29', lat: 36.72, lon: -4.42 }));
  const lab = await nuevoLab();
  await lab.encargarEstudio({ texto: 'Girona' }, { actor: PERSONA, nombre: PERSONA.nombre });
  assert.equal((await import('../lib/laboratorio/simulador.mjs')).zona('c-17').obraM2, 1200);
});

test('objetivo por ámbito: foco hasta N aprobados; galería de aprobados con su economía', async () => {
  const Amb = await import('../lib/laboratorio/ambitos.mjs');
  const lab = await nuevoLab();
  const yo = { actor: PERSONA, nombre: PERSONA.nombre };
  await assert.rejects(lab.encargarEstudio({ texto: 'Madrid', objetivo: 99 }, yo), /objetivo/);
  const { ambito: a } = await lab.encargarEstudio({ texto: 'Madrid', prioridad: 5, objetivo: 2 }, yo);
  assert.equal(a.objetivo.aprobados, 2); assert.equal(Amb.foco(lab)?.id, a.id, 'en foco');
  assert.ok(Amb.elegirZona(lab, { soloZonas: a.zonas }) === 'c-28');
  // dos proyectos aprobados en su zona cumplen el objetivo
  for (let i = 0; i < 6; i++) lab.generacion();
  const t = lab.E.terrenos.find((x) => x.zona === 'c-28');
  for (const n of [1, 1]) { const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: t.id, n }, 'vera'); lab.simular(p); p.estado = 'aprobado'; p.terreno.evidencia = 'documentado'; p.consejo = { veredicto: 'condicionada', condiciones: ['x'], vetos: [] }; } // como si fuera de Catastro
  assert.equal(Amb.revisarObjetivo(lab, a), 2); assert.ok(a.objetivo.cumplido, 'objetivo cumplido');
  assert.equal(Amb.foco(lab), null, 'sale del foco');
  assert.ok(lab.libro.asientos.some((x) => x.tipo === 'ambito.objetivo.cumplido'));
  const L = lab.aprobados();
  assert.ok(L.length >= 2 && L.every((p) => p.beneficio != null && p.ventas > 0 && p.ambitos.length >= 1));
  assert.equal(Amb.resumenAmbitos(lab).find((x) => x.id === a.id).objetivo.progreso, 2);
});

test('parcelas tipo HIPOTÉTICAS: se estudian, pero la oferta solo sale asociada a una parcela real; las retiradas vuelven', async () => {
  const lab = await nuevoLab();
  for (let i = 0; i < 6; i++) lab.generacion();
  const tipo = lab.E.terrenos.find((t) => t.evidencia === 'simulado' && t.zona === 'badia') || lab.E.terrenos.find((t) => t.evidencia === 'simulado');
  const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: tipo.id, n: 1 }, 'vera'); lab.simular(p); p.estado = 'aprobado';
  p.consejo = { veredicto: 'definitiva', condiciones: [], vetos: [], avisos: [] };
  assert.throws(() => lab.elevar(p, PERSONA), /parcela tipo/, 'no se eleva sobre parcela tipo');
  assert.equal(lab.asociarParcelaReal(p), null, 'aún no hay parcela real'); assert.ok(p.buscandoParcela && lab.E.demanda[p.genoma.zona] >= 1);
  // aparece una parcela real (anuncio) en la zona → la oferta se asocia y se vuelve a estudiar sobre ella
  const z = (await import('../lib/laboratorio/simulador.mjs')).zona(p.genoma.zona);
  const r = await lab.registrarAnuncio({ portal: 'fotocasa', url: 'https://www.fotocasa.es/es/comprar/terreno/ejemplo/123', precio: 280000, superficie: tipo.superficie, municipio: 'Llucmajor', lat: z.lat + 0.001, lon: z.lon + 0.001, clase: 'Urbano (solar)' }, PERSONA);
  assert.equal(r.bloque.evidencia, 'anuncio'); assert.equal(r.bloque.anuncio.sinRC, true); assert.match(r.bloque.ubicacion, /aproximada/);
  assert.ok((await lab.registrarAnuncio({ portal: 'fotocasa', url: 'https://www.fotocasa.es/es/comprar/terreno/ejemplo/123', precio: 1, superficie: 1 }, PERSONA)).existente, 'no se duplica');
  await assert.rejects(lab.registrarAnuncio({ portal: 'x', precio: 1e5, superficie: 500 }, PERSONA), /Portal/);
  const n = lab.asociarParcelaReal(p);
  assert.ok(n, 'asociada'); assert.equal(n.genoma.terreno, r.bloque.id); assert.equal(n.asociadoDe, p.id); assert.equal(p.asociado.proyecto, n.id);
  assert.equal(n.genoma.precioSuelo, 280000, 'el suelo es el precio pedido del anuncio');
  assert.throws(() => lab.elevar(p, PERSONA), new RegExp(n.id), 'se eleva la versión real');
  // el consejo sobre parcela de anuncio: AVISO (no bloquea), no condición
  lab.simular(n); n.comite = { aprobado: true, motivo: 'prueba' }; n.auditoria = lab.auditar(n); n.estado = 'en consejo';
  const c = lab.consejo(n);
  assert.ok(c.avisos.some((x) => /anuncio/.test(x))); assert.ok(!c.condiciones.some((x) => /parcela tipo|anuncio/.test(x)));
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'proyecto.asociado') && lab.libro.asientos.some((a) => a.tipo === 'anuncio.registrado'));
  assert.ok(lab.verificarCadena().ok && lab.libro.verificar().ok);
  const L = lab.aprobados(); assert.ok(L.find((x) => x.id === p.id)?.asociado, 'la galería sabe que está asociada');
  // las parcelas tipo que se retiraron con la regla anterior vuelven como hipotéticas, con sus proyectos
  const viejo = await nuevoLab();
  for (let i = 0; i < 4; i++) viejo.generacion();
  const s0 = viejo.E.terrenos.find((t) => t.evidencia === 'simulado');
  const q = viejo.proponer({ ...viejo.evo.poblacion[0], terreno: s0.id, n: 1 }, 'vera'); viejo.simular(q); q.estado = 'aprobado';
  viejo.retirarInventadas();
  assert.equal(q.estado, 'retirado'); viejo.guardar();
  const otra = new Laboratorio({ dir: viejo.dir, auto: false, catastro: false }); await otra.listo; // por defecto: se trabaja con parcelas tipo
  assert.ok(!otra.retirada(s0.id), 'reactivada'); assert.equal(otra.proyecto(q.id).estado, 'aprobado', 'recupera su estado');
  assert.ok(otra.libro.asientos.some((a) => a.tipo === 'terreno.reactivado') && otra.verificarCadena().ok);
});

test('precio de mercado: media de escriturado y oferta; en zonas con precio del dossier solo se contrasta', async () => {
  const { zona } = await import('../lib/laboratorio/simulador.mjs');
  const lab = await nuevoLab();
  const MAR = { id: 'mar', rol: 'mercado', nombre: 'Mar (prueba)' };
  assert.throws(() => lab.fijarMercado('campos', { escriturado: { valor: 2748 }, aplicar: true }, MAR), /fuente/);
  const r = lab.fijarMercado('campos', { escriturado: { valor: 2600, tipo: 'casas', periodo: '12 meses', fuente: 'Notariado' }, oferta: [{ valor: 3000, periodo: 'nov 2026', fuente: 'Fotocasa' }, { valor: 3200, periodo: 'nov 2026', fuente: 'Idealista (prensa)' }], aplicar: true }, MAR);
  assert.equal(r.mercado, Math.round((2600 + 3100) / 2)); assert.equal(zona('campos').ventaM2, r.mercado); assert.equal(zona('campos').evidencia, 'validar');
  const antes = zona('palma').ventaM2;
  lab.fijarMercado('palma', { escriturado: { valor: 2135, tipo: 'casas', periodo: '12 meses', fuente: 'Notariado' }, oferta: [{ valor: 4343, periodo: 'nov 2026', fuente: 'Fotocasa' }], aplicar: false }, MAR);
  assert.equal(zona('palma').ventaM2, antes, 'el precio del dossier no cambia'); assert.ok(zona('palma').mercado.mercado > 0);
  assert.ok(lab.libro.asientos.filter((a) => a.tipo === 'mercado.fijado').length === 2);
  Object.assign(zona('campos'), { ventaM2: 3900, evidencia: 'concepto' }); delete zona('campos').mercado; delete zona('palma').mercado; // deja las zonas base como estaban
});

test('promociones de N viviendas: con 1 o 2 es el dossier al céntimo; con más, la evolutiva y el optimizador las estudian', async () => {
  const P = await import('../public/comun/promocion-finanzas.mjs');
  const D = await import('../public/comun/dossier-finanzas.mjs');
  for (const k of ['base', 'alt']) {
    const a = D.calculate(D.defaults[k]), b = P.calcularGeneral(D.defaults[k]), c = P.calculate(D.defaults[k]);
    for (const campo of ['total', 'profit', 'peakDebt', 'principal', 'interest', 'preSale', 'months']) { assert.ok(Math.abs(a[campo] - b[campo]) < 1e-6, `${k}.${campo} general`); assert.equal(a[campo], c[campo]); }
  }
  const r8 = P.calculate({ ...D.defaults.alt, n: 8 });
  assert.equal(r8.months, 24 + P.mesesVenta(8)); assert.equal(r8.A.A13, 4000 * 7); assert.ok(r8.extension.evidencia === 'concepto');
  assert.throws(() => P.calculate({ ...D.defaults.alt, n: 13 }), /fuera de rango/);
  // laboratorio: una parcela grande admite varias viviendas y el optimizador las prueba
  const { nMax, optimizarModelo, genomaAleatorio } = await import('../lib/laboratorio/evolutivo.mjs');
  const lab = await nuevoLab();
  const t = { id: 'TG', zona: 'palma', superficie: 4000, precio: 1800000, evidencia: 'documentado' };
  const m = lab.gen.catalogo.find((x) => x.construida >= 120 && x.construida <= 220);
  assert.ok(nMax(m, t) >= 6, 'en 4.000 m² caben varias');
  const o = lab.optimizarParcela(t, {}, { nSim: 40 }); void optimizarModelo;
  assert.ok(o.mejor && o.evaluados > 20);
  const ns = new Set(); const { azar } = await import('../lib/util.mjs'); const r = azar(5);
  for (let i = 0; i < 40; i++) ns.add(genomaAleatorio({ terrenos: [t], modelos: lab.gen.catalogo }, r).n);
  assert.ok([...ns].some((n) => n > 2), 'la evolutiva genera promociones de más de 2 viviendas');
});

test('comisión de promociones: 3+ viviendas pasan por urbanismo, absorción, producción, riesgo y normativa antes del consejo', async () => {
  const { decidirComision, COMISION } = await import('../lib/laboratorio/analisis.mjs');
  assert.equal(COMISION.length, 5); assert.ok(COMISION.find((c) => c.id === 'ot').veto, 'normativa puede vetar');
  const lab = await nuevoLab();
  for (let i = 0; i < 6; i++) lab.generacion();
  const t = lab.E.terrenos.find((x) => x.superficie >= 600) || lab.E.terrenos[0];
  const m = lab.gen.catalogo.find((x) => x.construida <= 140 && x.huella <= 90) || lab.gen.catalogo[0];
  const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: t.id, modelo: m, n: 3 }, 'vera'); lab.simular(p); lab.analizar(p);
  p.estado = 'auditado'; p.auditoria = lab.auditar(p); p.cumplimiento = null;
  for (const id of ['vera', 'bru', 'roc', 'nil', 'ona', 'mar', 'gil', 'lia', 'pau', 'telm']) p.votos[id] = 'a favor';
  lab.comite(p);
  assert.equal(p.estado, 'en comisión', 'el comité la manda a la comisión');
  const c = lab.comision(p);
  assert.equal(c.asientos.length, 5); assert.ok(c.condiciones.some((x) => /normativa/.test(x)) && c.condiciones.some((x) => /horizontal|segregaci/.test(x)));
  assert.ok(['en consejo', 'rechazado'].includes(p.estado));
  // parcela por vivienda demasiado pequeña: veto de urbanismo
  const v = decidirComision({ ...p, genoma: { ...p.genoma, n: 12 }, terreno: { ...p.terreno, superficie: 900 } });
  assert.equal(v.autoriza, false); assert.ok(v.vetos.some((x) => /urbanismo/.test(x)));
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'proyecto.comision'));
});
