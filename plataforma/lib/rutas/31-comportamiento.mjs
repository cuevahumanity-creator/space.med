// Sesión C · análisis de comportamiento de los inversores (autoencoder + k-medias). Solo la dirección y la auditoría lo ven.
import { analizar, ultimo, enviarAlertas, RASGOS } from '../mcp/comportamiento.mjs';

export default function ({ ruta, soc, necesita, cuerpo, actorDe, emitir }) {
  ruta('GET', '/api/comportamiento', ({ s }) => { necesita(s, 'direccion', 'auditor'); return { ...ultimo(soc), rasgos: RASGOS.map(([rasgo, nombre]) => ({ rasgo, nombre })) }; });
  ruta('POST', '/api/comportamiento/analizar', async ({ s, req }) => { necesita(s, 'direccion'); const r = analizar(soc, actorDe(s), await cuerpo(req)); emitir({ tipo: 'comportamiento' }, { soloStaff: true }); return r; });
  ruta('POST', '/api/comportamiento/alertas', async ({ s, req }) => { necesita(s, 'direccion'); const r = enviarAlertas(soc, actorDe(s), await cuerpo(req)); emitir({ tipo: 'alerta' }, { soloStaff: true }); return r; });
}
