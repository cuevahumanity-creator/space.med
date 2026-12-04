// Laboratorio · ciclo completo (aislado), cadena espacial, salida solo con decisión humana, MCP y rutas en un servidor real.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Laboratorio } from '../lib/laboratorio/laboratorio.mjs';
import { atenderMcp } from '../lib/laboratorio/mcp.mjs';
import { Libro } from '../lib/libro.mjs';
import { Sociedad } from '../lib/sociedad.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
// el catálogo del generador se calcula una vez (≈3 s) y se copia a cada laboratorio de prueba
let catalogo = null;
async function nuevoLab(opciones = {}) {
  const dir = tmp('lab-ciclo-');
  if (catalogo) fs.copyFileSync(catalogo, path.join(dir, 'catalogo-generador.json'));
  const lab = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false, ...opciones });
  await lab.listo;
  catalogo ??= path.join(dir, 'catalogo-generador.json');
  return lab;
}
const PERSONA = { id: 'dev-direccion', rol: 'direccion', nombre: 'Dirección (prueba)' };
const fetchSolar = async (url) => {
  const u = String(url);
  const cuerpo = u.includes('Consulta_DNPRC')
    ? JSON.stringify({ consulta_dnprcResult: { control: { cudnp: 1 }, bico: { bi: { idbi: { cn: 'UR' }, dt: { nm: 'LLUCMAJOR', np: 'ILLES BALEARS' }, debi: { luso: 'Obras de urbanización y jardineria, suelos sin edificar', sfc: '0' } }, finca: { ldt: 'CL CIGNE 9 LLUCMAJOR', dff: { ss: '600' } } } } })
    : '<x><cp:areaValue uom="m2">600</cp:areaValue><cp:referencePoint><gml:pos>39.433132 2.753644</gml:pos></cp:referencePoint><gml:posList>39.4330 2.7535 39.4332 2.7535 39.4332 2.7538 39.4330 2.7535</gml:posList></x>';
  return { ok: true, status: 200, text: async () => cuerpo };
};

test('el laboratorio arranca aislado: libro propio, 11 agentes, parcelas de partida y catálogo del generador', async () => {
  const lab = await nuevoLab();
  assert.ok(fs.existsSync(path.join(lab.dir, 'libro.jsonl')) && fs.existsSync(path.join(lab.dir, 'secretos.json')));
  assert.equal(lab.E.agentes.length, 12, 'los 7 de la v1 + Roc, Nil, Mar, Gil y Nora (0.8)');
  assert.deepEqual(lab.E.agentes.map((a) => a.cerebro), Array(12).fill('local'));
  assert.equal(lab.E.ambitos[0].nivel, 'isla', 'el programa de Mallorca es el primer ámbito');
  assert.ok(lab.E.terrenos.length >= 7, 'parcela del dossier + parcelas tipo simuladas');
  assert.ok(lab.E.terrenos.every((t) => /^[0-9b-hjkmnp-z]{8}$/.test(t.geohash)));
  assert.equal(lab.E.terrenos.find((t) => t.evidencia === 'validar')?.superficie, 600, 'la parcela del dossier de Badia Blava');
  assert.ok(lab.gen.catalogo.length > 50, 'modelos del motor del generador');
  assert.ok(!lab.gen.catalogo.some((m) => /nanca/i.test(m.nombre + m.visible)), 'ningún nombre visible con la marca antigua');
  assert.ok(lab.verificarCadena().ok && lab.libro.verificar().ok);
});

test('ciclo completo dentro del laboratorio: evolución → propuesta → simulación → debate → auditoría → comité → campaña', async () => {
  const lab = await nuevoLab();
  for (let i = 0; i < 60; i++) await lab.turno();
  const ps = lab.E.proyectos;
  assert.ok(ps.length >= 2, 'Vera propone proyectos verificados');
  const p = ps[0];
  assert.ok(p.simulacion?.nSim === 1000 && p.simulacion.huella, 'simulación completa con huella');
  assert.ok(['vera', 'bru', 'roc', 'nil', 'ona', 'mar', 'neura', 'gil', 'lia', 'pau', 'telm'].every((a) => p.votos[a]), 'los once intervienen en el debate');
  assert.ok(p.auditoria && p.comite && p.analisis, 'analizado, auditado y decidido por el comité');
  assert.ok(ps.some((x) => x.consejo) || ps.every((x) => x.comite && !x.comite.aprobado), 'lo que aprueba el comité lo decide después el consejo');
  assert.ok(lab.E.campanas.length >= 1 || !ps.some((x) => x.consejo && x.consejo.veredicto !== 'rechazo'), 'campaña simulada para lo que aprueba el consejo');
  assert.ok(lab.E.campanas.every((c) => c.evidencia === 'simulado'));
  assert.ok(lab.evo.generacion >= 25 && lab.X.length > 300, 'evolución y escenarios para la red');
  assert.ok(lab.E.redHistoria.length > 30);
  const tipos = new Set(lab.libro.asientos.map((a) => a.tipo));
  for (const t of ['terreno.bloque', 'proyecto.propuesto', 'proyecto.simulado', 'proyecto.analizado', 'debate.intervencion', 'proyecto.auditado']) assert.ok(tipos.has(t), t);
  assert.ok(lab.libro.verificar().ok, 'libro del laboratorio íntegro');
  lab.guardar();
  const otra = new Laboratorio({ parcelasTipo: true, dir: lab.dir, auto: false, catastro: false }); await otra.listo;
  assert.equal(otra.E.proyectos.length, ps.length, 'el estado se conserva al reiniciar');
  assert.deepEqual(otra.red.arquitectura, lab.red.arquitectura);
});

test('cadena espacial: un bloque de Catastro encadenado y anotado; cualquier alteración se detecta', async () => {
  const lab = await nuevoLab({ catastro: true, fetchFn: fetchSolar });
  lab.catastro.intervalo = 0;
  const { bloque } = await lab.anadirReferencia('8950213DD7685S');
  assert.equal(bloque.evidencia, 'documentado'); assert.equal(bloque.superficie, 600); assert.equal(bloque.zona, 'badia');
  assert.equal(bloque.prev, lab.E.terrenos.at(-2).hash);
  assert.equal(lab.libro.asientos[bloque.asiento].datos.hashBloque, bloque.hash);
  assert.ok((await lab.anadirReferencia('8950213DD7685S')).existente);
  assert.ok(lab.verificarCadena().ok);
  lab.E.terrenos.at(-1).superficie = 6000;
  const v = lab.verificarCadena(); assert.equal(v.ok, false); assert.match(v.errores[0].error, /alterado/);
});

test('salir a la plataforma real exige personas: elevar crea una propuesta PENDIENTE y la decisión es humana', async () => {
  const dirReal = tmp('lab-real-'); const libroReal = new Libro(dirReal); const soc = new Sociedad(dirReal, libroReal);
  const lab = await nuevoLab({ catastro: true, fetchFn: fetchSolar, real: { soc, libro: libroReal } });
  lab.catastro.intervalo = 0;
  const { bloque } = await lab.anadirReferencia('8950213DD7685S');
  const sim = lab.E.terrenos.find((t) => t.evidencia === 'simulado');
  for (let i = 0; i < 6; i++) lab.generacion();
  const g = lab.evo.poblacion[0];
  const pSim = lab.proponer({ ...g, terreno: sim.id }, 'vera');
  const pReal = lab.proponer({ ...g, terreno: bloque.id, n: 1 }, 'vera');
  for (const p of [pSim, pReal]) { lab.simular(p); p.estado = 'aprobado'; }
  assert.throws(() => lab.elevar(pSim, PERSONA), /parcela tipo/);
  // v2: sin la aprobación DEFINITIVA del consejo no se eleva (este genoma, forzado a «aprobado», no la tiene)
  pReal.consejo = { veredicto: 'condicionada', condiciones: ['precio de venta con evidencia «concepto»'], vetos: [] };
  assert.throws(() => lab.elevar(pReal, PERSONA), /condicionada/);
  // para probar la MECÁNICA de la elevación se fija el veredicto del consejo
  pReal.consejo = { veredicto: 'definitiva', condiciones: [], vetos: [] };
  const nProp = soc.E.propuestas.length;
  const e = lab.elevar(pReal, PERSONA, { nota: 'prueba' });
  assert.equal(e.estado, 'pendiente');
  const prop = soc.E.propuestas.at(-1);
  assert.equal(soc.E.propuestas.length, nProp + 1); assert.equal(prop.tipo, 'laboratorio'); assert.equal(prop.estado, 'pendiente');
  assert.ok(libroReal.asientos.some((a) => a.tipo === 'laboratorio.elevacion'), 'la elevación queda en el libro real');
  assert.equal(soc.E.posiciones.filter((x) => x.tramo === prop.ref).length, 0, 'no toca posiciones ni dinero');
  assert.throws(() => lab.elevar(pReal, PERSONA), /ya está elevado/);
  lab.decidirElevacion(e.id, PERSONA, { aprobar: true, nota: 'estudiar' });
  assert.equal(e.estado, 'aprobada');
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'elevacion.aprobada' && a.actor.rol === 'direccion'));
  assert.throws(() => lab.decidirElevacion(e.id, PERSONA, { aprobar: false }), /ya está decidida/);
});

test('MCP del laboratorio: initialize, tools/list y herramientas (un agente externo propone, debate y vota)', async () => {
  const lab = await nuevoLab();
  const rpc = (method, params, id = 1) => atenderMcp(lab, { jsonrpc: '2.0', id, method, params }, { id: 'externo', nombre: 'Agente externo' });
  const ini = await rpc('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'cliente-prueba' }, capabilities: {} });
  assert.equal(ini.result.serverInfo.name, 'space.med · laboratorio de IAs');
  assert.equal(await atenderMcp(lab, { jsonrpc: '2.0', method: 'notifications/initialized' }, {}), null);
  const l = await rpc('tools/list');
  for (const n of ['buscar_terreno', 'proponer_proyecto', 'simular', 'debatir', 'auditar', 'votar', 'campana']) assert.ok(l.result.tools.some((t) => t.name === n), n);
  const terreno = lab.E.terrenos[0].id;
  const pr = await rpc('tools/call', { name: 'proponer_proyecto', arguments: { terreno, viviendas: 1, motivo: 'prueba' } });
  assert.ok(!pr.result.isError, pr.result.content?.[0]?.text);
  const id = pr.result.structuredContent.id;
  assert.equal(lab.proyecto(id).por, 'ext-cliente-prueba');
  assert.ok(lab.E.externos.some((a) => a.id === 'ext-cliente-prueba'), 'aparece en el grafo');
  assert.ok(!(await rpc('tools/call', { name: 'simular', arguments: { proyecto: id, escenarios: 200 } })).result.isError);
  assert.ok(!(await rpc('tools/call', { name: 'debatir', arguments: { proyecto: id, texto: 'Me parece prudente.', voto: 'a favor' } })).result.isError);
  assert.ok(!(await rpc('tools/call', { name: 'votar', arguments: { proyecto: id, voto: 'a favor', motivo: 'cola de riesgo baja' } })).result.isError);
  assert.equal((await rpc('tools/call', { name: 'auditar', arguments: { proyecto: id } })).result.structuredContent.veredicto != null, true);
  assert.ok((await rpc('tools/call', { name: 'campana', arguments: { proyecto: id } })).result.isError, 'sin aprobación del comité no hay campaña');
  assert.equal((await rpc('metodo/raro')).error.code, -32601);
  assert.equal((await atenderMcp(lab, { id: 1, method: 'ping' }, {})).error.code, -32600);
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'agente.externo') && lab.libro.verificar().ok);
});

test('rutas: servidor real con el módulo del laboratorio (estado, SSE, permisos y MCP con token)', async (t) => {
  const datos = tmp('lab-srv-');
  if (catalogo) { fs.mkdirSync(path.join(datos, 'laboratorio'), { recursive: true }); fs.copyFileSync(catalogo, path.join(datos, 'laboratorio', 'catalogo-generador.json')); }
  const puerto = 18100 + Math.floor(Math.random() * 800);
  const srv = spawn(process.execPath, ['server.mjs', '--dev', `--puerto=${puerto}`, `--datos=${datos}`, '--laboratorio-sin-catastro', '--laboratorio-intervalo=400'], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => srv.kill());
  await new Promise((ok, mal) => {
    let s = ''; const reloj = setTimeout(() => mal(new Error('tiempo agotado')), 30000);
    srv.stdout.on('data', (d) => { s += d; if (/space\.med \d+\.\d+/.test(s)) { clearTimeout(reloj); ok(); } });
    srv.on('exit', () => { clearTimeout(reloj); mal(new Error('el servidor no arrancó: ' + s)); });
  });
  const B = `http://127.0.0.1:${puerto}`;
  assert.equal((await fetch(B + '/api/laboratorio/estado')).status, 401, 'sin sesión no se ve');
  const r = await fetch(B + '/api/dev/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SM-Canal': 'consola' }, body: JSON.stringify({ perfil: 'direccion' }) });
  const cookie = r.headers.get('set-cookie').split(';')[0];
  const H = { cookie, 'X-SM-Canal': 'consola' };
  const e = await (await fetch(B + '/api/laboratorio/estado', { headers: H })).json();
  assert.equal(e.aislado, true); assert.equal(e.agentes.length, 12); assert.ok(e.ambitos.length >= 1 && e.consejo.length === 5); assert.ok(e.conectores.generador.modelos > 50);
  assert.equal(e.conectores.idealista.activo, false);
  const plano = await fetch(B + '/api/laboratorio/generador/plano/' + encodeURIComponent(e.conectores.generador.modelos ? (await (await fetch(B + '/api/laboratorio/generador/modelos', { headers: H })).json()).modelos[0].id : 'x'), { headers: H });
  assert.equal(plano.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  // SSE propio: llega un evento en vivo
  const ctrl = new AbortController();
  const sse = await fetch(B + '/api/laboratorio/eventos?canal=consola', { headers: { cookie }, signal: ctrl.signal });
  const lector = sse.body.getReader(); let txt = '';
  while (!txt.includes('"tipo":"actividad"') && !txt.includes('"tipo":"turno"')) txt += new TextDecoder().decode((await lector.read()).value);
  ctrl.abort();
  // MCP: sin token 401; con el token del laboratorio, funciona
  const sec = JSON.parse(fs.readFileSync(path.join(datos, 'laboratorio', 'secretos.json'), 'utf8'));
  const cuerpo = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  assert.equal((await fetch(B + '/mcp/laboratorio', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo })).status, 401);
  const m = await (await fetch(B + '/mcp/laboratorio', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sec.mcpToken }, body: cuerpo })).json();
  assert.ok(m.result.tools.length >= 7);
  // el auditor ve pero no manda
  const ra = await fetch(B + '/api/dev/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SM-Canal': 'consola' }, body: JSON.stringify({ perfil: 'auditor' }) });
  const Ha = { cookie: ra.headers.get('set-cookie').split(';')[0], 'X-SM-Canal': 'consola', 'Content-Type': 'application/json' };
  assert.equal((await fetch(B + '/api/laboratorio/estado', { headers: Ha })).status, 200);
  assert.equal((await fetch(B + '/api/laboratorio/control', { method: 'POST', headers: Ha, body: JSON.stringify({ accion: 'pausar' }) })).status, 403);
});

test('consola: aprobar o rechazar una propuesta tipo «laboratorio» decide la elevación y anota en los dos libros', async () => {
  const dirReal = tmp('lab-consola-'); const libroReal = new Libro(dirReal); const soc = new Sociedad(dirReal, libroReal);
  if (catalogo) { fs.mkdirSync(path.join(dirReal, 'laboratorio'), { recursive: true }); fs.copyFileSync(catalogo, path.join(dirReal, 'laboratorio', 'catalogo-generador.json')); }
  const { ErrorApi, fallo, ahora } = await import('../lib/util.mjs');
  const rutas = [];
  const modulo = (await import('../lib/rutas/40-laboratorio.mjs')).default;
  modulo({ ruta: (m, p, fn) => rutas.push({ m, p, fn }), soc, libro: libroReal, necesita: () => {}, cuerpo: async () => ({}), actorDe: (s) => s, json: () => {}, CABECERAS: {},
    DATOS: dirReal, ARG: { 'laboratorio-sin-catastro': true, 'laboratorio-intervalo': 60000 }, sesiones: new Map(), fallo, ahora });
  const lab = globalThis.__laboratorioSpaceMed; await lab.listo; lab.parar();
  assert.ok(rutas.some((r) => r.p === '/mcp/laboratorio') && rutas.some((r) => r.p === '/api/laboratorio/eventos'));
  // un proyecto aprobado por el comité sobre una parcela «documentada» (marcada a mano para la prueba)
  const t = lab.E.terrenos.find((x) => x.evidencia === 'validar');
  for (let i = 0; i < 4; i++) lab.generacion();
  const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: t.id, n: 1 }, 'vera'); lab.simular(p); p.estado = 'aprobado';
  p.terreno.evidencia = 'documentado';
  p.consejo = { veredicto: 'definitiva', condiciones: [], vetos: [] }; // veredicto fijado: aquí se prueba la decisión en la consola
  const e = lab.elevar(p, PERSONA);
  const prop = soc.E.propuestas.find((x) => x.id === e.propuesta);
  const r = soc.aprobarPropuesta(PERSONA, prop.id, { nota: 'aprobado en la consola (prueba)' });
  assert.equal(r.estado, 'aprobada'); assert.equal(e.estado, 'aprobada');
  assert.ok(libroReal.asientos.some((a) => a.tipo === 'laboratorio.elevacion.aprobada'));
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'elevacion.aprobada'));
  assert.throws(() => soc.aprobarPropuesta(PERSONA, prop.id, {}), (x) => x instanceof ErrorApi && x.estado === 409);
  // las demás propuestas siguen su camino de siempre
  const otra = soc.E.propuestas.find((x) => x.tipo === 'derivado' && x.estado === 'pendiente');
  if (otra) assert.equal(soc.aprobarPropuesta(PERSONA, otra.id, {}).estado, 'aprobada');
  assert.ok(libroReal.verificar().ok && lab.libro.verificar().ok);
});

test('aprobar una elevación la PUBLICA como operación en estudio (consola y app), con captación cerrada', async () => {
  const dirReal = tmp('lab-pub-'); const libroReal = new Libro(dirReal); const soc = new Sociedad(dirReal, libroReal);
  if (catalogo) { fs.mkdirSync(path.join(dirReal, 'laboratorio'), { recursive: true }); fs.copyFileSync(catalogo, path.join(dirReal, 'laboratorio', 'catalogo-generador.json')); }
  const { fallo, ahora } = await import('../lib/util.mjs');
  const { operaciones, operacion } = await import('../lib/operaciones.mjs');
  const rutas = [];
  (await import('../lib/rutas/40-laboratorio.mjs')).default({ ruta: (m, p, fn) => rutas.push({ m, p, fn }), soc, libro: libroReal, necesita: () => {}, cuerpo: async () => ({}), actorDe: (s) => s, json: () => {}, CABECERAS: {},
    DATOS: dirReal, ARG: { 'laboratorio-sin-catastro': true, 'laboratorio-intervalo': 60000 }, sesiones: new Map(), fallo, ahora });
  const lab = globalThis.__laboratorioSpaceMed; await lab.listo; lab.parar();
  const t = lab.E.terrenos.find((x) => x.evidencia === 'validar');
  for (let i = 0; i < 4; i++) lab.generacion();
  const p = lab.proponer({ ...lab.evo.poblacion[0], terreno: t.id, n: 1 }, 'vera'); lab.simular(p); p.estado = 'aprobado';
  p.terreno.evidencia = 'documentado'; p.terreno.rc = '8950213DD7685S';
  p.consejo = { veredicto: 'definitiva', condiciones: [], vetos: [] };
  const e = lab.elevar(p, PERSONA);
  const antes = operaciones(soc).operaciones.length;
  soc.aprobarPropuesta(PERSONA, e.propuesta, { nota: 'publicar' });
  const id = 'LAB-' + p.id, l = operaciones(soc).operaciones;
  assert.equal(l.length, antes + 1); const o = l.find((x) => x.id === id);
  assert.equal(o.origen, 'laboratorio'); assert.equal(o.estado, 'estudio'); assert.equal(o.tipologia, p.genoma.modelo.nombre);
  const det = operacion(soc, id, { staff: true });
  assert.equal(det.programa.id, 'LABORATORIO'); assert.equal(det.tramos.length, 2); assert.ok(det.tramos.every((x) => x.estado === 'estudio'), 'captación no abierta');
  assert.ok(det.expediente.hallazgos.some((h) => h.id.endsWith('-SIM')), 'avisa de que las cifras son simuladas');
  assert.deepEqual(det.calidades, []); assert.ok(det.condiciones.inversion.length >= 1);
  assert.ok(libroReal.asientos.some((a) => a.tipo === 'operacion.alta' && a.objeto === id && a.datos.origen === 'laboratorio'));
  assert.equal(e.operacion, id);
  assert.ok(rutas.some((r) => r.p === '/api/operaciones-lab/:id/plano'));
  assert.ok(libroReal.verificar().ok);
});
