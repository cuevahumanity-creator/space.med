// Servidor MCP del cliente: JSON-RPC 2.0 sobre HTTP con respuesta JSON (transporte «Streamable HTTP» sin SSE).
// Métodos: initialize, notifications/initialized, ping, tools/list, tools/call. Sin estado: cada petición lleva el token.
import { ErrorApi } from '../util.mjs';
import { porNombre, listaPublica, PROHIBIDO } from './herramientas.mjs';
import { marcarUso } from './tokens.mjs';

export const VERSIONES = ['2025-06-18', '2025-03-26', '2024-11-05'];
export const SERVIDOR = { name: 'space.med', title: 'space.med · agente del inversor', version: '1.0.0' };
export const INSTRUCCIONES = 'Eres el agente personal de un inversor de space.med (sociedad de inversión del modelo CUEVA). Puedes leer su cartera, ' +
  'oportunidades y novedades (con acceso anticipado), simular operaciones y modelos de Labs, proponer modelos a Labs, preparar indicaciones de interés ' +
  'y gestionar sus avisos. ' + PROHIBIDO + ' Cita siempre la fuente y la evidencia de cada cifra (documentado · validar · simulado · concepto) y ' +
  'recuerda que no es asesoramiento. Responde en español.';

const err = (id, code, message, data) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });
const ok = (id, result) => ({ jsonrpc: '2.0', id, result });

/** atiende UN mensaje JSON-RPC; devuelve la respuesta o null si era una notificación */
export function atender(msg, ctx) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(msg?.id, -32600, 'Petición JSON-RPC no válida');
  const notificacion = !('id' in msg);
  const { method, params = {}, id } = msg;
  if (notificacion) return null; // notifications/initialized, notifications/cancelled… no requieren respuesta
  switch (method) {
    case 'initialize': {
      const pedida = params?.protocolVersion;
      return ok(id, { protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSIONES[0], capabilities: { tools: { listChanged: false } }, serverInfo: SERVIDOR, instructions: INSTRUCCIONES });
    }
    case 'ping': return ok(id, {});
    case 'tools/list': return ok(id, { tools: listaPublica(ctx.t.alcances) });
    case 'tools/call': return llamar(id, params, ctx);
    default: return err(id, -32601, `Método no soportado: ${method}`);
  }
}

function llamar(id, params, ctx) {
  const { soc, t, x } = ctx;
  const nombre = params?.name, args = params?.arguments || {};
  const h = porNombre.get(nombre);
  if (!h) return err(id, -32602, `Herramienta desconocida: ${nombre}. ${PROHIBIDO}`);
  if (!t.alcances.includes(h.alcance)) return err(id, -32602, `El token no tiene el alcance «${h.alcance}» que necesita ${nombre}`);
  if (typeof args !== 'object' || Array.isArray(args)) return err(id, -32602, 'arguments debe ser un objeto');
  const t0 = Date.now();
  const actor = { id: x.id, rol: 'agente', nombre: `${x.nombre} · agente «${t.nombre}»` };
  try {
    const r = h.ejecutar(ctx, args);
    soc.libro.anotar('agente.herramienta', { actor, objeto: t.id, datos: { herramienta: nombre, ok: true, ms: Date.now() - t0, argumentos: resumenArgs(args) } });
    marcarUso(soc, t);
    return ok(id, { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r, isError: false });
  } catch (e) {
    if (!(e instanceof ErrorApi)) { console.error('[mcp]', e); }
    const mensaje = e instanceof ErrorApi ? e.message : 'Error interno de la herramienta';
    soc.libro.anotar('agente.herramienta', { actor, objeto: t.id, datos: { herramienta: nombre, ok: false, error: mensaje.slice(0, 160), ms: Date.now() - t0 } });
    marcarUso(soc, t);
    // errores de la herramienta: resultado con isError (el modelo los ve y puede corregir)
    return ok(id, { content: [{ type: 'text', text: mensaje }], isError: true });
  }
}
const resumenArgs = (a) => Object.fromEntries(Object.entries(a).slice(0, 8).map(([k, v]) => [k, v == null || typeof v !== 'object' ? (typeof v === 'string' ? v.slice(0, 80) : v) : '[objeto]']));
