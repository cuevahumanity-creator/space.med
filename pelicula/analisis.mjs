import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'an-')); const ch = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--enable-unsafe-swiftshader', '--remote-debugging-port=9338', `--user-data-dir=${perfil}`, 'about:blank'], { stdio: 'ignore' });
const espera = (ms) => new Promise((r) => setTimeout(r, ms)); let lista; for (let i = 0; i < 40; i++) { try { lista = await (await fetch('http://127.0.0.1:9338/json')).json(); if (lista.length) break; } catch {} await espera(250); }
const ws = new WebSocket(lista.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const pend = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d.result); pend.delete(d.id); } };
const cmd = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await cmd('Page.enable'); await cmd('Page.navigate', { url: 'http://127.0.0.1:8794/analisis.html' });
for (let i = 0; i < 120; i++) { const r = await cmd('Runtime.evaluate', { expression: 'document.title' }); if (r?.result?.value === 'listo') break; await espera(500); }
console.log((await cmd('Runtime.evaluate', { expression: "document.getElementById('log').textContent" })).result.value); ch.kill(); process.exit(0);
