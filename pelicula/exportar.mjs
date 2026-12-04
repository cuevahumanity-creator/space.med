// Sirve la película, abre Chrome sin ventana en exportar.html y guarda el MP4 que la página envía.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const RAIZ = path.dirname(fileURLToPath(import.meta.url)), SALIDA = process.argv[2], PUERTO = 8791;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.jpeg': 'image/jpeg' };
let chrome = null;
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/progreso') { console.log(new Date().toISOString().slice(11, 19), u.searchParams.get('m')); r.end('ok'); return; }
  if (u.pathname === '/guardar' && q.method === 'POST') { const ch = []; q.on('data', (d) => ch.push(d)); q.on('end', () => { fs.writeFileSync(SALIDA, Buffer.concat(ch)); console.log('GUARDADO', SALIDA, fs.statSync(SALIDA).size); r.end('ok'); setTimeout(() => { chrome?.kill(); srv.close(); process.exit(0); }, 500); }); return; }
  const f = path.join(RAIZ, decodeURIComponent(u.pathname === '/' ? '/exportar.html' : u.pathname)); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.statusCode = 404; r.end(); return; }
  r.setHeader('Content-Type', TIPOS[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
srv.listen(PUERTO, '127.0.0.1', () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-export-'));
  chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', `--user-data-dir=${perfil}`, '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `http://127.0.0.1:${PUERTO}/exportar.html${process.argv[3] ? '?tema=' + process.argv[3] : ''}`], { stdio: 'ignore' });
  console.log('Chrome lanzado; exportando a', SALIDA);
  setTimeout(() => { console.log('TIEMPO AGOTADO'); chrome?.kill(); process.exit(2); }, 40 * 60 * 1000);
});
