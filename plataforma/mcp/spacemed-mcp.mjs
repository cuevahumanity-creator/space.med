#!/usr/bin/env node
// Puente stdio ⇄ HTTP del MCP de space.med, para Claude Desktop y Claude Code (Node ≥ 20, sin dependencias).
// Lee mensajes JSON-RPC (uno por línea) de stdin, los envía a POST <SPACEMED_URL> con el token personal y escribe la respuesta
// en stdout (una línea). Los registros van a stderr: stdout es solo protocolo.
//
//   SPACEMED_URL    http://127.0.0.1:8120/mcp   (por defecto)
//   SPACEMED_TOKEN  smk_…  (el token personal que creas en la app; también --token=smk_…)
//
// Un agente nunca mueve dinero ni firma: el servidor no expone herramientas para eso.
import readline from 'node:readline';

const ARG = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const URL_MCP = ARG.url || process.env.SPACEMED_URL || 'http://127.0.0.1:8120/mcp';
const TOKEN = ARG.token || process.env.SPACEMED_TOKEN || '';
const log = (...a) => process.stderr.write('[spacemed-mcp] ' + a.join(' ') + '\n');
const escribir = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');

if (!TOKEN) log('Aviso: falta SPACEMED_TOKEN (crea un token personal en la app de space.med → Perfil → Agentes).');
log(`conectado a ${URL_MCP}`);

let pendientes = 0, cerrado = false;
const salirSiToca = () => { if (cerrado && pendientes === 0) process.exit(0); };

async function reenviar(linea) {
  let msg;
  try { msg = JSON.parse(linea); } catch { return escribir({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON no válido' } }); }
  const ids = (Array.isArray(msg) ? msg : [msg]).filter((m) => m && 'id' in m).map((m) => m.id);
  try {
    const r = await fetch(URL_MCP, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(msg) });
    if (r.status === 202) return; // notificación aceptada
    const texto = await r.text();
    let cuerpo; try { cuerpo = JSON.parse(texto); } catch { cuerpo = null; }
    if (cuerpo && (cuerpo.jsonrpc || Array.isArray(cuerpo))) {
      // el servidor puede contestar 401 con id null: se lo devolvemos al cliente con su id
      if (!Array.isArray(cuerpo) && cuerpo.error && cuerpo.id == null && ids.length) return ids.forEach((id) => escribir({ ...cuerpo, id }));
      return escribir(cuerpo);
    }
    ids.forEach((id) => escribir({ jsonrpc: '2.0', id, error: { code: -32603, message: `space.med respondió ${r.status}` } }));
  } catch (e) {
    log('error de red:', e.message);
    ids.forEach((id) => escribir({ jsonrpc: '2.0', id, error: { code: -32603, message: `No se puede conectar con space.med en ${URL_MCP}: ${e.message}` } }));
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (l) => { if (!l.trim()) return; pendientes++; reenviar(l).finally(() => { pendientes--; salirSiToca(); }); });
rl.on('close', () => { cerrado = true; salirSiToca(); });
