#!/usr/bin/env node
// Puente stdio → MCP del laboratorio (POST /mcp/laboratorio) para Claude Code y Claude Desktop. Lee el token de
// datos/laboratorio/secretos.json en el propio equipo: no hay que copiarlo en ninguna configuración ni se muestra.
//   claude mcp add cueva-laboratorio -- node "<ruta>/space-med/laboratorio/mcp-stdio.mjs"
//   Claude Desktop: { "mcpServers": { "cueva-laboratorio": { "command": "node", "args": ["<ruta>/space-med/laboratorio/mcp-stdio.mjs"] } } }
// Variables opcionales: CUEVA_LAB_URL (por defecto http://127.0.0.1:8120/mcp/laboratorio) · CUEVA_LAB_DATOS · CUEVA_LAB_AGENTE
// Cada petición va en lote con el initialize del cliente, para que el agente conserve su nombre en el grafo.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_MCP = process.env.CUEVA_LAB_URL || 'http://127.0.0.1:8120/mcp/laboratorio';
const DATOS = path.resolve(RAIZ, process.env.CUEVA_LAB_DATOS || 'datos');
const token = () => JSON.parse(fs.readFileSync(path.join(DATOS, 'laboratorio', 'secretos.json'), 'utf8')).mcpToken;
let ini = null;
const enviar = (o) => process.stdout.write(JSON.stringify(o) + '\n');

readline.createInterface({ input: process.stdin }).on('line', async (linea) => {
  if (!linea.trim()) return;
  let m; try { m = JSON.parse(linea); } catch { return enviar({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON no válido' } }); }
  if (m.method === 'initialize') {
    ini = { ...m, id: '__ini', params: { ...m.params, clientInfo: { ...(m.params?.clientInfo || {}), name: process.env.CUEVA_LAB_AGENTE || m.params?.clientInfo?.name || 'Claude (MCP)' } } };
  }
  if (m.id === undefined) return; // notificaciones: nada que responder
  try {
    const lote = m.method === 'initialize' || !ini ? [m.method === 'initialize' ? { ...ini, id: m.id } : m] : [ini, m];
    const r = await fetch(URL_MCP, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify(lote) });
    const j = await r.json();
    const res = Array.isArray(j) ? j.find((x) => x.id === m.id) : j;
    enviar(res || { jsonrpc: '2.0', id: m.id, error: { code: -32603, message: `HTTP ${r.status}` } });
  } catch (e) { enviar({ jsonrpc: '2.0', id: m.id, error: { code: -32603, message: 'Laboratorio no disponible: ' + e.message } }); }
});
