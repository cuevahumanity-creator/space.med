#!/usr/bin/env node
// Guarda la clave de la API de Anthropic para los cerebros Claude del laboratorio de space.med.
//
//   node herramientas/clave-anthropic.mjs                 pide la clave SIN ECO, el tope de gasto y qué agentes usan Claude
//   node herramientas/clave-anthropic.mjs --estado        dice si hay clave (nunca la muestra), el tope y el gasto
//   node herramientas/clave-anthropic.mjs --tope=5        cambia el tope de gasto en dólares (sin tocar la clave)
//   node herramientas/clave-anthropic.mjs --asignar=todos|vetos|ninguno|ona,telm…   qué agentes usan Claude
//   node herramientas/clave-anthropic.mjs --quitar        borra la clave (todos vuelven al cerebro local)
//   --datos=<carpeta>   carpeta de datos de space.med (por defecto space-med/datos) · --nombre="Quién aprueba"
//
// La clave se guarda en <datos>/laboratorio/secretos.json y NUNCA se imprime ni se pasa como argumento (quedaría en el
// historial de la consola). También se puede dar por tubería (una línea). El servidor la lee solo, sin reiniciar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ARG = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.length ? v.join('=') : true]; }));
const DATOS = path.resolve(RAIZ, typeof ARG.datos === 'string' ? ARG.datos : 'datos');
const FICH = path.join(DATOS, 'laboratorio', 'secretos.json');
const AGENTES = ['ona', 'bru', 'vera', 'telm', 'lia', 'pau', 'neura'];
const GRUPOS = { todos: AGENTES, vetos: ['telm', 'lia'], auditor: ['telm'], ninguno: [] };
const decir = (t = '') => process.stdout.write(t + '\n');

if (ARG.clave || ARG.key || ARG['api-key']) { decir('Por seguridad la clave no se admite como argumento (quedaría en el historial). Ejecuta el script sin argumentos y pégala cuando la pida.'); process.exit(2); }

function leer() { try { return JSON.parse(fs.readFileSync(FICH, 'utf8')); } catch { return {}; } }
function escribir(s) {
  fs.mkdirSync(path.dirname(FICH), { recursive: true });
  const tmp = FICH + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FICH);
  try { fs.chmodSync(FICH, 0o600); } catch {}
}
function gastado() { try { const e = JSON.parse(fs.readFileSync(path.join(DATOS, 'laboratorio', 'estado.json'), 'utf8')); return e.claude?.gastoUsd ?? 0; } catch { return 0; } }
function asignacion(txt) {
  const t = String(txt).trim().toLowerCase();
  const ids = GRUPOS[t] ?? t.split(/[,\s]+/).filter(Boolean);
  const malos = ids.filter((x) => !AGENTES.includes(x));
  if (malos.length) throw new Error(`Agentes desconocidos: ${malos.join(', ')} (válidos: ${AGENTES.join(', ')}; o todos, vetos, ninguno)`);
  return ids;
}
const nombre = () => (typeof ARG.nombre === 'string' && ARG.nombre.trim()) || (() => { try { return os.userInfo().username; } catch { return 'persona en su consola'; } })();

function estado() {
  const a = leer().anthropic || {};
  const hay = typeof a.apiKey === 'string' && a.apiKey.trim().length > 10;
  decir(`Fichero: ${FICH}`);
  decir(`Clave de Anthropic: ${hay ? `presente (guardada ${a.guardada || 'sin fecha'})` : process.env.ANTHROPIC_API_KEY ? 'no está en el fichero; hay una en la variable ANTHROPIC_API_KEY' : 'AUSENTE'}`);
  decir(`Tope de gasto: ${a.topeUsd ?? 2} $ · gastado hasta ahora: ${gastado().toFixed(4)} $`);
  decir(`Servidor: ${a.baseURL ? 'personalizado' : 'api.anthropic.com'} · agentes asignados en la última asignación: ${a.asignacion ? (a.asignacion.agentes.join(', ') || 'ninguno') : '—'}`);
}

/** lee una línea sin mostrar lo que se escribe (en consola) o de una tubería */
function leerOculto(pregunta) {
  return new Promise((ok, mal) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) { let t = ''; stdin.setEncoding('utf8'); stdin.on('data', (d) => { t += d; }); stdin.on('end', () => ok(t.split(/\r?\n/)[0] || '')); return; }
    process.stdout.write(pregunta);
    let v = '';
    const fin = (e) => { stdin.removeListener('data', alPulsar); stdin.setRawMode(false); stdin.pause(); process.stdout.write('\n'); e ? mal(e) : ok(v); };
    const alPulsar = (trozo) => {
      for (const c of trozo) {
        if (c === '\r' || c === '\n') return fin();
        if (c === '\u0003') return fin(new Error('Cancelado.'));
        if (c === '\u007f' || c === '\b') v = v.slice(0, -1); else if (c >= ' ') v += c;
      }
    };
    stdin.setRawMode(true); stdin.setEncoding('utf8'); stdin.resume(); stdin.on('data', alPulsar);
  });
}
async function preguntar(texto) {
  if (!process.stdin.isTTY) return '';
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const r = await new Promise((ok) => rl.question(texto, ok)); rl.close(); return r.trim();
}

async function main() {
  if (ARG.estado) return estado();
  const s = leer(); s.anthropic ??= {};
  if (ARG.quitar) { delete s.anthropic.apiKey; s.anthropic.guardada = null; escribir(s); decir('Clave borrada. Todos los agentes vuelven al cerebro local.'); return; }
  const soloAjustes = ARG.tope !== undefined || ARG.asignar !== undefined || ARG['base-url'] !== undefined || ARG.transporte !== undefined;
  if (!soloAjustes || ARG['pedir-clave']) {
    decir('Clave de la API de Anthropic para los cerebros del laboratorio de space.med.');
    decir('Pégala y pulsa Intro: no se verá en pantalla ni se guardará en el historial.');
    const k = (await leerOculto('Clave: ')).trim();
    if (!k) { decir('No se ha escrito ninguna clave: no cambio nada.'); process.exitCode = 1; return; }
    if (/\s/.test(k) || k.length < 20) { decir('Eso no parece una clave de API (es muy corta o tiene espacios): no la guardo.'); process.exitCode = 1; return; }
    if (!k.startsWith('sk-ant-')) decir('Aviso: las claves de Anthropic suelen empezar por «sk-ant-». La guardo igualmente.');
    s.anthropic.apiKey = k; s.anthropic.guardada = new Date().toISOString();
    if (!soloAjustes && process.stdin.isTTY) {
      const t = await preguntar(`Tope de gasto en dólares [${s.anthropic.topeUsd ?? 2}]: `);
      if (t) ARG.tope = t;
      const as = await preguntar('¿Qué agentes usan Claude? todos / vetos (auditor y cumplimiento) / ninguno [todos]: ');
      ARG.asignar = as || 'todos';
    }
  }
  if (ARG.tope !== undefined) {
    const t = Number(String(ARG.tope).replace(',', '.'));
    if (!Number.isFinite(t) || t < 0 || t > 1000) { decir('Tope no válido (entre 0 y 1000 $).'); process.exitCode = 1; return; }
    s.anthropic.topeUsd = t;
  }
  s.anthropic.topeUsd ??= 2;
  if (ARG.asignar !== undefined && ARG.asignar !== true) {
    try { s.anthropic.asignacion = { id: new Date().toISOString(), agentes: asignacion(ARG.asignar), por: nombre() }; }
    catch (e) { decir(e.message); process.exitCode = 1; return; }
  }
  if (typeof ARG['base-url'] === 'string') { if (ARG['base-url']) s.anthropic.baseURL = ARG['base-url']; else delete s.anthropic.baseURL; }
  if (['sdk', 'fetch', 'auto'].includes(ARG.transporte)) s.anthropic.transporte = ARG.transporte;
  escribir(s);
  decir(`Guardado en ${FICH}.`);
  decir(`Clave: ${s.anthropic.apiKey ? 'presente' : 'ausente'} · tope: ${s.anthropic.topeUsd} $${s.anthropic.asignacion ? ` · agentes con Claude: ${s.anthropic.asignacion.agentes.join(', ') || 'ninguno'} (aprueba: ${s.anthropic.asignacion.por})` : ''}`);
  decir('El servidor lo lee solo en unos segundos (no hace falta reiniciar). Míralo en /laboratorio/ → Cerebros.');
}
main().catch((e) => { decir('Error: ' + e.message); process.exit(1); });
