#!/usr/bin/env node
// Cliente MCP mínimo del laboratorio (JSON-RPC 2.0 sobre HTTP) para agentes externos y pruebas. El token se lee de
// datos/laboratorio/secretos.json y NUNCA se imprime. Cada llamada va en un lote [initialize con el nombre del agente,
// tools/call], así cada agente aparece como un nodo propio en /laboratorio/ aunque varios compartan el token.
//   node laboratorio/mcp-cliente.mjs --agente="Claude · Finanzas" --listar
//   node laboratorio/mcp-cliente.mjs --agente="Claude · Finanzas" simular '{"terreno":"T-0008","escenarios":300}'
//   node laboratorio/mcp-cliente.mjs --resumen          terrenos y proyectos del laboratorio (lectura del estado)
// Opciones: --url=http://127.0.0.1:8120/mcp/laboratorio · --datos=<carpeta de datos de space.med>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const op = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.length ? v.join('=') : true]; }));
const pos = args.filter((a) => !a.startsWith('--'));
const DATOS = path.resolve(RAIZ, typeof op.datos === 'string' ? op.datos : 'datos');
const URL_MCP = typeof op.url === 'string' ? op.url : 'http://127.0.0.1:8120/mcp/laboratorio';
const salir = (t, c = 0) => { process.stdout.write(t + '\n'); process.exit(c); };

if (op.resumen) {
  const e = JSON.parse(fs.readFileSync(path.join(DATOS, 'laboratorio', 'estado.json'), 'utf8'));
  const pct = (x) => (x == null ? '—' : (x * 100).toFixed(1) + ' %');
  const t = e.terrenos.filter((x) => x.clase !== 'RU').map((x) => `${x.id} ${x.evidencia} ${x.rc || 'sin RC'} ${x.superficie} m² ${x.zonaNombre}`);
  const p = e.proyectos.slice(-15).map((x) => `${x.id} [${x.estado}] ${x.genoma.terreno} «${x.genoma.modelo.nombre}» anual ${pct(x.simulacion?.anual)} CVaR ${pct(x.simulacion?.cvar5)} votos ${Object.keys(x.votos).length}`);
  salir(`TERRENOS (${t.length})\n${t.join('\n')}\nPROYECTOS (últimos ${p.length} de ${e.proyectos.length})\n${p.join('\n')}`);
}

let token;
try { token = JSON.parse(fs.readFileSync(path.join(DATOS, 'laboratorio', 'secretos.json'), 'utf8')).mcpToken; } catch { salir('No encuentro datos/laboratorio/secretos.json (¿arrancó el laboratorio?)', 1); }
const agente = String(op.agente || 'Agente externo').slice(0, 40);
const ini = { jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: agente, version: '1' } } };
const llamada = op.listar ? { jsonrpc: '2.0', id: 1, method: 'tools/list' }
  : { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: pos[0], arguments: pos[1] ? JSON.parse(pos[1]) : {} } };
if (!op.listar && !pos[0]) salir('Uso: --agente="Nombre" <herramienta> [json] · --listar · --resumen', 2);
const r = await fetch(URL_MCP, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify([ini, llamada]) }).catch((e) => salir('Sin conexión con ' + URL_MCP + ': ' + e.message, 1));
const j = await r.json().catch(() => null);
if (!r.ok || !Array.isArray(j)) salir(`HTTP ${r.status}: ${JSON.stringify(j)?.slice(0, 300)}`, 1);
const res = j.find((x) => x.id === 1);
if (res.error) salir('Error: ' + res.error.message, 1);
if (op.listar) salir(res.result.tools.map((t) => `${t.name}: ${t.description}`).join('\n'));
const out = res.result.structuredContent ?? res.result.content?.[0]?.text;
salir((res.result.isError ? 'ERROR: ' : '') + (typeof out === 'string' ? out : JSON.stringify(out, (k, v) => (k === 'histograma' || k === 'poligono' || k === 'debate' ? undefined : v))).slice(0, 2500), res.result.isError ? 1 : 0);
