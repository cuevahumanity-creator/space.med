// Sesión C · rutas de los AGENTES DEL CLIENTE (MCP): POST /mcp, tokens personales, solicitudes, novedades anticipadas y avisos.
import { atender } from '../mcp/servidor.mjs';
import { espacio, crearToken, revocarToken, tokensDe, tieneAgente, autenticar, controlarRitmo, agentesStaff, ALCANCES } from '../mcp/tokens.mjs';
import { crearNovedad, retirarNovedad, novedadesStaff, novedadesPara, listarAvisos, crearAviso, borrarAviso, evaluarAvisos, solicitudesDe, confirmarSolicitud, rechazarSolicitud, TIPOS_AVISO } from '../mcp/novedades.mjs';
import { HERRAMIENTAS } from '../mcp/herramientas.mjs';
import { ErrorApi } from '../util.mjs';

export default function (ctx) {
  const { ruta, soc, necesita, yo, cuerpo, actorDe, emitir, json, CABECERAS, RAIZ } = ctx;
  espacio(soc);
  setInterval(() => { try { evaluarAvisos(soc); } catch (e) { console.error('[avisos]', e.message); } }, 60000).unref();

  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
  const instrucciones = (host) => {
    const url = `http://${host}/mcp`, puente = `${RAIZ.replace(/\\/g, '/')}/mcp/spacemed-mcp.mjs`;
    return { url, protocolo: 'MCP · JSON-RPC 2.0 · HTTP con respuesta JSON', cabecera: 'Authorization: Bearer <tu token smk_…>',
      claudeCode: `claude mcp add --transport http spacemed ${url} --header "Authorization: Bearer <token>"`,
      claudeCodeStdio: `claude mcp add spacemed -e SPACEMED_URL=${url} -e SPACEMED_TOKEN=<token> -- node "${puente}"`,
      claudeDesktop: { mcpServers: { spacemed: { command: 'node', args: [puente], env: { SPACEMED_URL: url, SPACEMED_TOKEN: '<token>' } } } },
      alcances: ALCANCES, herramientas: HERRAMIENTAS.map((h) => ({ nombre: h.name, alcance: h.alcance, que: h.title })),
      regla: 'Un agente nunca mueve dinero ni firma: propone y tú confirmas en la app.' };
  };

  // —— el punto MCP ——
  ruta('POST', '/mcp', async ({ req, res }) => {
    const envia = (codigo, obj, extra = {}) => { res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CABECERAS, ...extra }); res.end(obj === null ? '' : JSON.stringify(obj)); };
    const origen = req.headers.origin;
    if (origen) { let h = ''; try { h = new URL(origen).host; } catch {} if (!(LOCAL.test(h) || h === req.headers.host)) return envia(403, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Origen no permitido' } }); }
    let auth;
    try { auth = autenticar(soc, req.headers.authorization); controlarRitmo(auth.t.id); }
    catch (e) { const c = e instanceof ErrorApi ? e.estado : 500; return envia(c, { jsonrpc: '2.0', id: null, error: { code: -32001, message: e.message } }, c === 401 ? { 'WWW-Authenticate': 'Bearer realm="space.med", error="invalid_token"' } : {}); }
    let texto = ''; for await (const c of req) { texto += c; if (texto.length > 2e5) return envia(413, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Petición demasiado grande' } }); }
    let msg; try { msg = JSON.parse(texto); } catch { return envia(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON no válido' } }); }
    const c = { soc, ...auth };
    if (Array.isArray(msg)) { const r = msg.slice(0, 20).map((m) => atender(m, c)).filter(Boolean); return r.length ? envia(200, r) : envia(202, null); }
    const r = atender(msg, c);
    if (r && msg.method === 'tools/call') emitir({ tipo: 'agentes' }, { soloStaff: true });
    return r ? envia(200, r) : envia(202, null);
  });
  const noSse = ({ res }) => { res.writeHead(405, { Allow: 'POST', 'Content-Type': 'application/json; charset=utf-8', ...CABECERAS }); res.end(JSON.stringify({ error: 'Este servidor MCP solo admite POST con respuesta JSON (sin SSE)' })); };
  ruta('GET', '/mcp', noSse);
  ruta('DELETE', '/mcp', noSse);

  // —— el inversor: sus agentes ——
  ruta('GET', '/api/yo/agentes', ({ s, req }) => { const id = yo(s); return { conectado: tieneAgente(soc, id), tokens: tokensDe(soc, id), solicitudes: solicitudesDe(soc, id).slice(0, 40), mcp: instrucciones(req.headers.host) }; });
  ruta('POST', '/api/yo/agentes', async ({ s, req }) => { const id = yo(s); const r = crearToken(soc, id, await cuerpo(req)); emitir({ tipo: 'agentes' }, { soloStaff: true }); return { ...r, mcp: instrucciones(req.headers.host) }; });
  ruta('POST', '/api/yo/agentes/:id/revocar', ({ s, p }) => { const id = yo(s); const r = revocarToken(soc, actorDe(s), p.id, { invId: id }); emitir({ tipo: 'agentes' }, { soloStaff: true }); return r; });
  ruta('GET', '/api/yo/agentes/solicitudes', ({ s }) => ({ solicitudes: solicitudesDe(soc, yo(s)) }));
  ruta('POST', '/api/yo/agentes/solicitudes/:id/confirmar', async ({ s, p, req }) => { const id = yo(s); const r = confirmarSolicitud(soc, id, p.id, await cuerpo(req)); emitir({ tipo: 'interes' }, { soloStaff: true }); return r; });
  ruta('POST', '/api/yo/agentes/solicitudes/:id/rechazar', ({ s, p }) => rechazarSolicitud(soc, yo(s), p.id));
  ruta('GET', '/api/yo/novedades', ({ s }) => novedadesPara(soc, yo(s)));
  ruta('GET', '/api/yo/avisos', ({ s }) => ({ avisos: listarAvisos(soc, yo(s)), tipos: TIPOS_AVISO }));
  ruta('POST', '/api/yo/avisos', async ({ s, req }) => crearAviso(soc, yo(s), { ...(await cuerpo(req)), origen: 'app', agente: null }));
  ruta('POST', '/api/yo/avisos/:id/borrar', ({ s, p }) => borrarAviso(soc, yo(s), p.id));

  // —— la dirección ——
  ruta('GET', '/api/agentes', ({ s }) => { necesita(s, 'direccion', 'auditor'); return { ...agentesStaff(soc), novedades: novedadesStaff(soc) }; });
  ruta('POST', '/api/agentes/:id/revocar', async ({ s, p, req }) => { necesita(s, 'direccion'); const b = await cuerpo(req); return revocarToken(soc, actorDe(s), p.id, { motivo: b.motivo }); });
  ruta('POST', '/api/novedades', async ({ s, req }) => { necesita(s, 'direccion'); const n = crearNovedad(soc, actorDe(s), await cuerpo(req)); emitir({ tipo: 'novedad', id: n.id }); return n; });
  ruta('POST', '/api/novedades/:id/retirar', ({ s, p }) => { necesita(s, 'direccion'); return retirarNovedad(soc, actorDe(s), p.id); });
}
