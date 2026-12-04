#!/usr/bin/env node
// Cliente MCP mínimo (sin dependencias) para probar el servidor de space.med como lo haría un agente real.
//   node mcp/cliente-minimo.mjs --token=smk_… [--url=http://127.0.0.1:8120/mcp] [--stdio] [--herramienta=mi_cartera] [--args='{"…"}']
// Con --stdio arranca el puente mcp/spacemed-mcp.mjs y habla con él por stdin/stdout (como Claude Desktop);
// sin --stdio habla HTTP directo (como Claude Code con --transport http).
import { spawn } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

export class ClienteMcp {
  constructor({ url, token, stdio = false }) { this.url = url; this.token = token; this.stdio = stdio; this.n = 0; this.espera = new Map(); }
  async abrir() {
    if (this.stdio) {
      const puente = path.join(path.dirname(fileURLToPath(import.meta.url)), 'spacemed-mcp.mjs');
      this.pr = spawn(process.execPath, [puente], { env: { ...process.env, SPACEMED_URL: this.url, SPACEMED_TOKEN: this.token }, stdio: ['pipe', 'pipe', 'pipe'] });
      this.errores = ''; this.pr.stderr.on('data', (d) => { this.errores += d; });
      readline.createInterface({ input: this.pr.stdout }).on('line', (l) => { const m = JSON.parse(l); const f = this.espera.get(m.id); if (f) { this.espera.delete(m.id); f(m); } });
    }
    const ini = await this.pedir('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'cliente-minimo-spacemed', version: '1.0.0' } });
    await this.notificar('notifications/initialized');
    return ini;
  }
  async pedir(method, params) {
    const msg = { jsonrpc: '2.0', id: ++this.n, method, params };
    if (this.stdio) return new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('sin respuesta del puente: ' + this.errores)), 15000); this.espera.set(msg.id, (m) => { clearTimeout(t); ok(m); }); this.pr.stdin.write(JSON.stringify(msg) + '\n'); });
    const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${this.token}` }, body: JSON.stringify(msg) });
    return r.json();
  }
  async notificar(method, params) {
    const msg = { jsonrpc: '2.0', method, ...(params ? { params } : {}) };
    if (this.stdio) { this.pr.stdin.write(JSON.stringify(msg) + '\n'); return; }
    const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` }, body: JSON.stringify(msg) });
    return r.status;
  }
  herramientas() { return this.pedir('tools/list', {}); }
  llamar(name, args = {}) { return this.pedir('tools/call', { name, arguments: args }); }
  cerrar() { if (this.pr) { this.pr.stdin.end(); return new Promise((ok) => this.pr.on('exit', ok)); } }
}

// —— uso por línea de órdenes ——
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ARG = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  const c = new ClienteMcp({ url: ARG.url || process.env.SPACEMED_URL || 'http://127.0.0.1:8120/mcp', token: ARG.token || process.env.SPACEMED_TOKEN, stdio: !!ARG.stdio });
  const ini = await c.abrir();
  if (ini.error) { console.error('initialize:', ini.error.message); process.exit(1); }
  console.log(`servidor: ${ini.result.serverInfo.title} · protocolo ${ini.result.protocolVersion}`);
  const { result } = await c.herramientas();
  console.log('herramientas:', result.tools.map((t) => t.name).join(', '));
  if (ARG.herramienta) { const r = await c.llamar(ARG.herramienta, ARG.args ? JSON.parse(ARG.args) : {}); console.log(JSON.stringify(r.result ?? r.error, null, 1)); }
  await c.cerrar();
}
