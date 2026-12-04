// Agentes del cliente por MCP: servidor real en un puerto temporal, token personal, cliente MCP mínimo por HTTP y por el puente stdio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { ClienteMcp } from '../mcp/cliente-minimo.mjs';

const RAIZ = path.join(import.meta.dirname, '..');
function arrancar() {
  return new Promise((ok, ko) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spacemed-mcp-'));
    const puerto = 19600 + Math.floor(Math.random() * 1500);
    const pr = spawn(process.execPath, ['server.mjs', '--dev', `--puerto=${puerto}`, `--datos=${dir}`], { cwd: RAIZ });
    const t = setTimeout(() => ko(new Error('el servidor no arrancó')), 20000);
    pr.stdout.on('data', (d) => { if (String(d).includes('space.med 0.')) { clearTimeout(t); ok({ pr, url: `http://127.0.0.1:${puerto}` }); } });
  });
}
async function entrar(url, perfil, inversor, canal) {
  const r = await fetch(url + '/api/dev/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SM-Canal': canal }, body: JSON.stringify({ perfil, inversor }) });
  const ck = r.headers.get('set-cookie').split(';')[0];
  return async (ruta, cuerpo, metodo = cuerpo ? 'POST' : 'GET') => { const x = await fetch(url + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', 'X-SM-Canal': canal, cookie: ck }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }); return { estado: x.status, j: await x.json().catch(() => null) }; };
}
const rpc = (url, token, cuerpo, extra = {}) => fetch(url + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...extra }, body: JSON.stringify(cuerpo) });

test('MCP del cliente: token personal, alcances, herramientas, solicitudes, acceso anticipado y revocación', async (t) => {
  const { pr, url } = await arrancar();
  t.after(() => pr.kill());
  const laura = await entrar(url, 'inversor', 'inv-demo', 'app');
  const otro = await entrar(url, 'inversor', 'inv-i2', 'app');
  const dir = await entrar(url, 'direccion', null, 'consola');

  // sin token o con token falso: 401
  assert.equal((await rpc(url, null, { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })).status, 401);
  assert.equal((await rpc(url, 'smk_falso', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })).status, 401);
  // crear tokens: el secreto solo sale una vez
  assert.equal((await laura('/api/yo/agentes', { alcances: ['firmar'] })).estado, 400);
  const { j: tk } = await laura('/api/yo/agentes', { nombre: 'Claude de prueba', alcances: ['lectura', 'propuestas'] });
  assert.match(tk.token, /^smk_/);
  const { j: lista } = await laura('/api/yo/agentes');
  assert.equal(lista.conectado, true);
  assert.ok(!JSON.stringify(lista).includes(tk.token), 'el secreto no se vuelve a mostrar');
  const { j: tkLect } = await otro('/api/yo/agentes', { nombre: 'Solo lectura', alcances: ['lectura'] });

  // origen ajeno: 403 (protección frente a DNS rebinding)
  assert.equal((await rpc(url, tk.token, { jsonrpc: '2.0', id: 1, method: 'ping' }, { Origin: 'https://malicioso.example' })).status, 403);

  // cliente MCP mínimo por HTTP
  const c = new ClienteMcp({ url: url + '/mcp', token: tk.token });
  const ini = await c.abrir();
  assert.equal(ini.result.protocolVersion, '2025-06-18');
  assert.match(ini.result.instructions, /nunca mueve dinero ni firma/);
  const { result: { tools } } = await c.herramientas();
  const nombres = tools.map((x) => x.name);
  assert.deepEqual(nombres.sort(), ['alertas', 'indicar_interes', 'mi_cartera', 'novedades', 'oportunidades', 'proponer_modelo', 'simular_modelo', 'simular_operacion'].sort());
  assert.ok(!nombres.some((n) => /orden|firm|pag|transf|invert|retir/.test(n)), 'ninguna herramienta mueve dinero ni firma');
  assert.equal((await c.llamar('firmar_orden', {})).error.code, -32602);
  assert.equal((await c.pedir('metodo/raro', {})).error.code, -32601);

  const cart = (await c.llamar('mi_cartera')).result;
  assert.equal(cart.isError, false);
  assert.equal(cart.structuredContent.inversor.id, 'inv-demo');
  assert.ok(cart.structuredContent.resumen.valor.fuente && cart.structuredContent.resumen.valor.evidencia);
  const sim = (await c.llamar('simular_operacion', { operacion: 'BELLAVISTA', importe: 50000, tramo: 'CAP' })).result.structuredContent;
  assert.ok(Math.abs(sim.base.multiplo - 1.35) < 0.011, 'Bellavista: 1,35× como en el README 0.5');
  assert.ok(sim.estres.ventaMenos15.recibe < sim.base.recibe);
  assert.ok((await c.llamar('simular_modelo', { tipo: 'club-alquiler', parametros: { unidades: 3 } })).result.structuredContent.indicadores.length);
  assert.equal((await c.llamar('simular_modelo', { tipo: 'club-alquiler', parametros: { unidades: 999 } })).result.isError, true);
  const op = (await c.llamar('oportunidades', { tipo: 'reales' })).result.structuredContent;
  assert.deepEqual(op.operacionesReales.map((o) => o.id).sort(), ['BADIA-BLAVA', 'BELLAVISTA']);

  // proponer un modelo: va a Labs como propuesto y a la cola de la dirección
  const pm = (await c.llamar('proponer_modelo', { tipo: 'opcion-compra', nombre: 'Opción propuesta por agente', promociones: ['BELLAVISTA'], parametros: { unidades: 1 } })).result.structuredContent;
  assert.equal(pm.estado, 'propuesto');
  const { j: props } = await dir('/api/propuestas');
  assert.ok(props.propuestas.some((p) => p.id === pm.propuesta && p.estado === 'pendiente' && /vía agente/.test(p.propone)));

  // indicar interés: NO se registra hasta que la persona confirma
  const ii = (await c.llamar('indicar_interes', { operacion: 'BADIA-BLAVA', importe: 25000, tramo: 'CAP' })).result.structuredContent;
  assert.equal(ii.registrado, false);
  const { j: opAntes } = await laura('/api/operaciones/BADIA-BLAVA');
  assert.equal(opAntes.intereses.length, 0);
  assert.equal((await laura(`/api/yo/agentes/solicitudes/${ii.solicitud}/confirmar`, {})).estado, 412);
  const conf = await laura(`/api/yo/agentes/solicitudes/${ii.solicitud}/confirmar`, { consentimiento: ['no-vinculante'] });
  assert.equal(conf.estado, 200);
  const { j: opDespues } = await laura('/api/operaciones/BADIA-BLAVA');
  assert.equal(opDespues.intereses.length, 1);
  assert.equal(opDespues.intereses[0].importe, 2500000);

  // alcance de lectura: no puede proponer
  const c2 = new ClienteMcp({ url: url + '/mcp', token: tkLect.token }); await c2.abrir();
  assert.equal((await c2.herramientas()).result.tools.some((x) => x.name === 'proponer_modelo'), false);
  assert.match((await c2.llamar('indicar_interes', { operacion: 'BELLAVISTA', importe: 5000 })).error.message, /alcance/);
  assert.equal((await c2.llamar('alertas', { accion: 'crear', tipo: 'novedad' })).result.isError, true);

  // avisos
  const av = (await c.llamar('alertas', { accion: 'crear', tipo: 'hito', ref: 'BELLAVISTA-CAP' })).result.structuredContent.aviso;
  assert.equal(av.origen, 'agente');
  assert.equal((await laura('/api/yo/avisos')).j.avisos.length, 1);

  // novedad con publicación futura: la ve antes quien tiene agente, no el resto
  const fut = new Date(Date.now() + 24 * 3600e3).toISOString();
  assert.equal((await dir('/api/novedades', { titulo: 'Lanzamiento de prueba', fuente: 'prueba', evidencia: 'concepto', publicaEn: fut, anticipadoHoras: 48 })).estado, 200);
  const nov = (await c.llamar('novedades')).result.structuredContent;
  assert.ok(nov.novedades.some((n) => n.titulo === 'Lanzamiento de prueba' && n.anticipada));
  const sinAgente = await entrar(url, 'inversor', 'inv-i3', 'app');
  assert.ok(!(await sinAgente('/api/yo/novedades')).j.novedades.some((n) => n.titulo === 'Lanzamiento de prueba'));

  // libro: cada llamada deja asiento; la dirección lo ve
  const { j: ag } = await dir('/api/agentes');
  assert.ok(ag.llamadas.length >= 8);
  assert.ok(ag.tokens.every((x) => !('huella' in x) && !('token' in x)));

  // revocación por el inversor: el token deja de funcionar al momento
  await laura(`/api/yo/agentes/${tk.id}/revocar`, {});
  assert.equal((await rpc(url, tk.token, { jsonrpc: '2.0', id: 9, method: 'ping' })).status, 401);
  // y por la dirección
  assert.equal((await dir(`/api/agentes/${tkLect.id}/revocar`, { motivo: 'prueba' })).estado, 200);
  assert.equal((await rpc(url, tkLect.token, { jsonrpc: '2.0', id: 9, method: 'ping' })).status, 401);
  // notificaciones sin respuesta (202) y GET sin SSE (405)
  const { j: tk3 } = await laura('/api/yo/agentes', { nombre: 'otro', alcances: ['lectura'] });
  assert.equal((await rpc(url, tk3.token, { jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  assert.equal((await fetch(url + '/mcp')).status, 405);
});

test('puente stdio (Claude Desktop / Claude Code) con el cliente MCP mínimo', async (t) => {
  const { pr, url } = await arrancar();
  t.after(() => pr.kill());
  const laura = await entrar(url, 'inversor', 'inv-demo', 'app');
  const { j: tk } = await laura('/api/yo/agentes', { nombre: 'stdio', alcances: ['lectura'] });
  const c = new ClienteMcp({ url: url + '/mcp', token: tk.token, stdio: true });
  const ini = await c.abrir();
  assert.equal(ini.result.serverInfo.name, 'space.med');
  assert.equal((await c.herramientas()).result.tools.length, 6); // solo las de lectura
  const r = await c.llamar('mi_cartera');
  assert.equal(r.result.structuredContent.inversor.nombre, 'Laura Ferrer');
  await c.cerrar();
  // token malo por stdio: error JSON-RPC con el id del cliente
  const malo = new ClienteMcp({ url: url + '/mcp', token: 'smk_no', stdio: true });
  const e = await malo.abrir();
  assert.equal(e.id, 1); assert.match(e.error.message, /Token no válido/);
  await malo.cerrar();
});
