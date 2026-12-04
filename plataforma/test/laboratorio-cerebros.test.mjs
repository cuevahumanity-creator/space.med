// Laboratorio · cerebros Claude de punta a punta SIN clave real: un servidor local imita la Messages API de Anthropic
// (uso de herramientas incluido) y el cerebro apunta a él por configuración (anthropic.baseURL).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Laboratorio } from '../lib/laboratorio/laboratorio.mjs';
import { montecarlo } from '../lib/laboratorio/simulador.mjs';
import { MODELO, VERSION_API } from '../lib/laboratorio/cerebro-claude.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLAVE = 'sk-ant-prueba-local-falsa-0123456789abcdef'; // valor de prueba: no es una clave real
const PERSONA = { id: 'dev-direccion', rol: 'direccion', nombre: 'Dirección (prueba)' };
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

// —— servidor que imita POST /v1/messages ——
async function servidorFalso() {
  const S = { peticiones: [], guion: [] };
  const srv = http.createServer(async (req, res) => {
    let t = ''; for await (const c of req) t += c;
    const body = JSON.parse(t || '{}');
    S.peticiones.push({ url: req.url, headers: req.headers, body });
    const paso = S.guion.shift() || ((b) => ({ content: [{ type: 'tool_use', id: 'toolu_fin', name: 'emitir_intervencion', input: { texto: 'Conforme con las cifras.', voto: 'a favor', motivos: ['reproducible'] } }], usage: { input_tokens: 800, output_tokens: 150 } }));
    const r = typeof paso === 'function' ? paso(body) : paso;
    if (r.http) { res.writeHead(r.http, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Sobrecargado (simulado)' } })); }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ id: 'msg_' + S.peticiones.length, type: 'message', role: 'assistant', model: r.model || body.model, content: r.content, stop_reason: r.stop_reason || (r.content.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn'), usage: r.usage }));
  });
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  S.url = `http://127.0.0.1:${srv.address().port}`;
  S.cerrar = () => new Promise((ok) => srv.close(ok));
  return S;
}

let catalogo = null;
async function labCon(anthropic, dir = tmp('lab-cer-')) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'secretos.json'), JSON.stringify({ mcpToken: 'lab_prueba', anthropic }));
  if (catalogo) fs.copyFileSync(catalogo, path.join(dir, 'catalogo-generador.json'));
  const lab = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false });
  await lab.listo;
  catalogo ??= path.join(dir, 'catalogo-generador.json');
  for (let i = 0; i < 3; i++) lab.generacion();
  const p = lab.proponer(lab.evo.poblacion[0], 'vera'); lab.simular(p);
  return { lab, p, dir };
}
const tipos = (lab) => lab.libro.asientos.map((a) => a.tipo);
const secretos = (dir, cambia) => { const f = path.join(dir, 'secretos.json'); const s = JSON.parse(fs.readFileSync(f, 'utf8')); cambia(s); fs.writeFileSync(f, JSON.stringify(s)); };

test('turno de punta a punta: el auditor usa herramientas REALES del laboratorio, paga lo que gasta y todo queda en el libro', async (t) => {
  const api = await servidorFalso(); t.after(api.cerrar);
  const { lab, p } = await labCon({ apiKey: CLAVE, baseURL: api.url, topeUsd: 2, transporte: 'fetch' });
  lab.cambiarCerebro('telm', 'claude', PERSONA);
  api.guion.push(
    { content: [{ type: 'text', text: 'Compruebo.' }, { type: 'tool_use', id: 'toolu_1', name: 'simular', input: { escenarios: 200, semilla: 9 } }, { type: 'tool_use', id: 'toolu_2', name: 'consultar_libro', input: { limite: 5 } }], usage: { input_tokens: 1000, output_tokens: 200 } },
    (b) => {
      const res = b.messages.at(-1).content; // los tool_result de la vuelta anterior
      const sim = JSON.parse(res.find((x) => x.tool_use_id === 'toolu_1').content);
      return { content: [{ type: 'tool_use', id: 'toolu_3', name: 'emitir_intervencion', input: { texto: `Recalculado con otra semilla: ${(sim.anual * 100).toFixed(1)} % anual.`, voto: 'a favor', motivos: ['reproducible', 'libro íntegro'] } }], usage: { input_tokens: 1500, output_tokens: 300 } };
    });
  const it = await lab.intervenir(p, 'telm');
  assert.equal(it.cerebro, 'claude'); assert.equal(it.voto, 'a favor'); assert.deepEqual(it.herramientas, ['simular', 'consultar_libro']);
  // la herramienta «simular» ejecutó el Monte Carlo de verdad
  const real = montecarlo(p.genoma, { nSim: 200, semilla: 9 });
  assert.match(it.texto, new RegExp((real.anual * 100).toFixed(1).replace('.', '\\.')));
  const [a, b] = api.peticiones;
  assert.equal(a.url, '/v1/messages'); assert.equal(a.headers['x-api-key'], CLAVE); assert.equal(a.headers['anthropic-version'], VERSION_API);
  assert.match(a.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(a.body.model, MODELO); assert.equal(a.body.output_config.effort, 'high', 'el auditor (puede vetar) va con esfuerzo alto'); assert.equal(a.body.fallbacks, 'default');
  assert.equal(a.body.temperature, undefined); assert.equal(a.body.tool_choice.type, 'auto');
  assert.ok(a.body.tools.some((x) => x.name === 'emitir_intervencion' && x.strict === true));
  assert.equal(b.body.messages[1].role, 'assistant'); assert.equal(b.body.messages[2].content[0].type, 'tool_result');
  const gasto = (1000 * 4 + 200 * 20) / 1e6 + (1500 * 4 + 300 * 20) / 1e6;
  assert.ok(Math.abs(lab.claude.E.gastoUsd - gasto) < 1e-9, `gasto ${lab.claude.E.gastoUsd} = ${gasto}`);
  assert.ok(Math.abs(lab.claude.E.porAgente.telm.gastoUsd - gasto) < 1e-9); assert.equal(lab.claude.E.reservadoUsd, 0, 'la reserva se libera');
  const ll = lab.libro.asientos.filter((x) => x.tipo === 'cerebro.llamada');
  assert.equal(ll.length, 2); assert.ok(ll.every((x) => x.datos.reservaUsd > x.datos.usd), 'se reservó el peor caso antes de cada llamada');
  assert.ok(tipos(lab).includes('agente.cerebro'));
  const deb = lab.libro.asientos.filter((x) => x.tipo === 'debate.intervencion').at(-1);
  assert.equal(deb.datos.cerebro, 'claude'); assert.equal(deb.datos.herramientas, 'simular,consultar_libro');
  // la clave no aparece en el libro, ni en el estado, ni en lo que se guarda
  lab.guardar();
  assert.ok(!fs.readFileSync(path.join(lab.dir, 'libro.jsonl'), 'utf8').includes(CLAVE));
  assert.ok(!fs.readFileSync(path.join(lab.dir, 'estado.json'), 'utf8').includes(CLAVE));
  assert.ok(!JSON.stringify(await lab.estado()).includes(CLAVE));
  assert.ok(lab.libro.verificar().ok);
});

test('reserva del peor caso: si la llamada podría pasar del tope, no se llama y vuelve el cerebro local', async (t) => {
  const api = await servidorFalso(); t.after(api.cerrar);
  const { lab, p } = await labCon({ apiKey: CLAVE, baseURL: api.url, topeUsd: 0.05, transporte: 'fetch' });
  lab.cambiarCerebro('telm', 'claude', PERSONA);
  const it = await lab.intervenir(p, 'telm');
  assert.equal(api.peticiones.length, 0, 'ninguna petición');
  assert.equal(it.cerebro, 'local'); assert.match(it.respaldo, /tope/);
  const r = lab.libro.asientos.find((x) => x.tipo === 'cerebro.reserva.denegada');
  assert.ok(r && r.datos.peorCasoUsd > 0.05);
});

test('apagado al llegar al tope, vuelta al local y reactivación al subir el tope', async (t) => {
  const api = await servidorFalso(); t.after(api.cerrar);
  const { lab, p, dir } = await labCon({ apiKey: CLAVE, baseURL: api.url, topeUsd: 0.13, transporte: 'fetch' });
  lab.cambiarCerebro('pau', 'claude', PERSONA);
  api.guion.push({ content: [{ type: 'tool_use', id: 't1', name: 'emitir_intervencion', input: { texto: 'Se puede contar con evidencia.', voto: 'a favor', motivos: ['historia clara'] } }], usage: { input_tokens: 5000, output_tokens: 5500 } });
  const a = await lab.intervenir(p, 'pau');
  assert.equal(a.cerebro, 'claude'); assert.equal((await lab.claude.estado()).disponible, false);
  assert.ok(tipos(lab).includes('cerebro.apagado'));
  const b = await lab.intervenir(p, 'pau');
  assert.equal(b.cerebro, 'local'); assert.match(b.respaldo, /tope/); assert.equal(api.peticiones.length, 1);
  // la persona sube el tope (lo que hace el script con --tope) → se reactiva sin reiniciar
  secretos(dir, (s) => { s.anthropic.topeUsd = 1; });
  lab.revisarSecretos();
  assert.equal((await lab.claude.estado()).disponible, true);
  assert.equal((await lab.intervenir(p, 'pau')).cerebro, 'claude');
});

test('errores de red, HTTP y rechazos: siempre vuelve el cerebro local y queda en el libro', async (t) => {
  const api = await servidorFalso(); t.after(api.cerrar);
  const { lab, p, dir } = await labCon({ apiKey: CLAVE, baseURL: 'http://127.0.0.1:9', topeUsd: 2, transporte: 'fetch' });
  lab.cambiarCerebro('vera', 'claude', PERSONA);
  const r1 = await lab.intervenir(p, 'vera');
  assert.equal(r1.cerebro, 'local'); assert.match(r1.respaldo, /red/);
  secretos(dir, (s) => { s.anthropic.baseURL = api.url; }); lab.revisarSecretos();
  api.guion.push({ http: 529 });
  const r2 = await lab.intervenir(p, 'vera'); assert.equal(r2.cerebro, 'local'); assert.match(r2.respaldo, /API 529/);
  api.guion.push({ content: [], stop_reason: 'refusal', usage: { input_tokens: 100, output_tokens: 0 } });
  const r3 = await lab.intervenir(p, 'vera'); assert.equal(r3.cerebro, 'local'); assert.match(r3.respaldo, /declinó/);
  api.guion.push({ content: [{ type: 'tool_use', id: 'x', name: 'emitir_intervencion', input: { texto: 'x', voto: 'quizá', motivos: [] } }], usage: { input_tokens: 100, output_tokens: 20 } });
  const r4 = await lab.intervenir(p, 'vera'); assert.equal(r4.cerebro, 'local'); assert.match(r4.respaldo, /esquema/);
  const errores = lab.libro.asientos.filter((x) => x.tipo === 'cerebro.error');
  assert.equal(errores.length, 4); assert.equal(lab.claude.E.porAgente.vera.errores, 4);
  assert.ok(lab.libro.verificar().ok);
});

test('sin clave: se puede asignar Claude (espera usando el local); al guardar la clave con el script, se activa solo', async (t) => {
  const api = await servidorFalso(); t.after(api.cerrar);
  // el script trabaja sobre <datos>/laboratorio: el laboratorio de la prueba vive en una carpeta de datos propia
  const base = tmp('lab-datos-'); const dirLab = path.join(base, 'laboratorio');
  const { lab: lab2, p: p2 } = await labCon({ apiKey: '', topeUsd: 2, baseURL: api.url, transporte: 'fetch' }, dirLab);
  assert.equal((await lab2.claude.estado()).clave.presente, false);
  lab2.cambiarCerebro('telm', 'claude', PERSONA);
  const r = await lab2.intervenir(p2, 'telm'); assert.equal(r.cerebro, 'local'); assert.match(r.respaldo, /sin clave/);
  // la persona ejecuta el script en su consola (aquí, la clave llega por tubería) y elige qué agentes usan Claude
  const s = spawnSync(process.execPath, ['herramientas/clave-anthropic.mjs', `--datos=${base}`, '--pedir-clave', '--asignar=vetos', '--nombre=Persona de prueba'], { cwd: RAIZ, input: CLAVE + '\n', encoding: 'utf8' });
  assert.equal(s.status, 0, s.stdout + s.stderr);
  assert.ok(!s.stdout.includes(CLAVE) && !s.stderr.includes(CLAVE), 'el script nunca imprime la clave');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dirLab, 'secretos.json'), 'utf8')).anthropic.apiKey, CLAVE);
  lab2.revisarSecretos();
  const C = await lab2.claude.estado();
  assert.equal(C.clave.presente, true); assert.equal(C.disponible, true); assert.ok(!JSON.stringify(C).includes(CLAVE));
  assert.ok(lab2.libro.asientos.some((a) => a.tipo === 'cerebro.clave' && a.datos.presente === true));
  const lia = lab2.libro.asientos.filter((a) => a.tipo === 'agente.cerebro' && a.objeto === 'lia').at(-1);
  assert.ok(lia && /Persona de prueba/.test(lia.actor.nombre) && lia.datos.a === 'claude', 'la asignación la aprueba la persona del script');
  assert.equal(lab2.E.agentes.find((a) => a.id === 'lia').cerebro, 'claude');
  assert.equal((await lab2.intervenir(p2, 'telm')).cerebro, 'claude');
});

test('script de la clave: estado sin revelarla, tope, quitar y nunca como argumento', () => {
  const base = tmp('lab-script-');
  const corre = (args, input) => spawnSync(process.execPath, ['herramientas/clave-anthropic.mjs', `--datos=${base}`, ...args], { cwd: RAIZ, input, encoding: 'utf8' });
  assert.equal(corre([`--clave=${CLAVE}`]).status, 2, 'no se admite como argumento');
  assert.equal(corre([], 'corta\n').status, 1, 'una clave que no lo parece no se guarda');
  const g = corre([], CLAVE + '\n'); assert.equal(g.status, 0); assert.ok(!g.stdout.includes(CLAVE));
  const e = corre(['--estado']); assert.match(e.stdout, /presente/); assert.ok(!e.stdout.includes(CLAVE));
  assert.equal(corre(['--tope=7,5']).status, 0);
  const s = JSON.parse(fs.readFileSync(path.join(base, 'laboratorio', 'secretos.json'), 'utf8'));
  assert.equal(s.anthropic.topeUsd, 7.5); assert.equal(s.anthropic.apiKey, CLAVE, 'cambiar el tope no toca la clave');
  assert.equal(corre(['--quitar']).status, 0);
  assert.match(corre(['--estado']).stdout, /AUSENTE|variable/);
});

test('transporte: sin SDK instalado usa fetch; con el SDK (aquí uno de prueba) le pasa betas, respaldo y baseURL', async () => {
  const { lab } = await labCon({ apiKey: CLAVE, topeUsd: 2, baseURL: 'http://127.0.0.1:1' });
  let sdkInstalado = true; try { await import('@anthropic-ai/sdk'); } catch { sdkInstalado = false; }
  if (!sdkInstalado) assert.equal(await lab.claude.transporte(), 'fetch', 'sin dependencia: HTTP directo');
  const vistos = [];
  class SdkFalso { constructor(o) { vistos.push({ opciones: o }); this.beta = { messages: { create: async (b) => { vistos.push({ cuerpo: b }); return { model: b.model, content: [{ type: 'tool_use', id: 'f', name: 'emitir_intervencion', input: { texto: 'Desde el SDK.', voto: 'abstención', motivos: ['prueba'] } }], stop_reason: 'tool_use', usage: { input_tokens: 10, output_tokens: 10 } }; } } }; } }
  SdkFalso.APIError = class extends Error {};
  const dir = tmp('lab-sdk-'); fs.writeFileSync(path.join(dir, 'secretos.json'), JSON.stringify({ mcpToken: 'x', anthropic: { apiKey: CLAVE, baseURL: 'http://127.0.0.1:4555' } }));
  fs.copyFileSync(catalogo, path.join(dir, 'catalogo-generador.json'));
  const lab2 = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false, sdkClaude: SdkFalso }); await lab2.listo;
  for (let i = 0; i < 2; i++) lab2.generacion();
  const p = lab2.proponer(lab2.evo.poblacion[0], 'vera'); lab2.simular(p);
  lab2.cambiarCerebro('bru', 'claude', PERSONA);
  assert.equal(await lab2.claude.transporte(), 'sdk');
  const it = await lab2.intervenir(p, 'bru');
  assert.equal(it.cerebro, 'claude');
  assert.equal(vistos[0].opciones.baseURL, 'http://127.0.0.1:4555'); assert.equal(vistos[0].opciones.apiKey, CLAVE);
  assert.deepEqual(vistos[1].cuerpo.betas, ['server-side-fallback-2026-07-01']); assert.equal(vistos[1].cuerpo.output_config.effort, 'low');
});
