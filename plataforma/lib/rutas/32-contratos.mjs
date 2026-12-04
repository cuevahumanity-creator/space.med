// Sesión C · CONTRATOS: generación desde plantillas (versiones, huella, firmas) y simulación de los contratos inteligentes.
import { plantillas, generar, regenerar, emitir as emitirContrato, firmarInversor, firmarParte, anular, generarOperacion, lista, detalle, textoVersion } from '../../contratos/generador.mjs';
import { simularOperacion, guardarSimulacion, simulaciones, simulacion, AVISO_SIM } from '../../contratos/simulador.mjs';
import fs from 'node:fs';
import path from 'node:path';

export default function ({ ruta, soc, necesita, yo, cuerpo, actorDe, emitir, RAIZ }) {
  const dirSol = path.join(RAIZ, 'contratos', 'sol');
  const staff = (s) => necesita(s, 'direccion', 'auditor');
  const avisa = () => emitir({ tipo: 'contratos' }, { soloStaff: true });

  ruta('GET', '/api/contratos/plantillas', ({ s }) => { necesita(s); return { plantillas: plantillas() }; });
  ruta('GET', '/api/contratos', ({ s, url }) => { staff(s); return { contratos: lista(soc, { op: url.searchParams.get('op') || null }) }; });
  ruta('POST', '/api/contratos', async ({ s, req }) => { necesita(s, 'direccion'); const r = generar(soc, actorDe(s), await cuerpo(req)); avisa(); return r; });
  ruta('POST', '/api/contratos/operacion/:op', ({ s, p }) => { necesita(s, 'direccion'); const r = generarOperacion(soc, actorDe(s), p.op); avisa(); return r; });
  ruta('GET', '/api/contratos/simulaciones', ({ s }) => { staff(s); return { simulaciones: simulaciones(soc), aviso: AVISO_SIM }; });
  ruta('GET', '/api/contratos/simulaciones/:id', ({ s, p }) => { staff(s); return simulacion(soc, p.id); });
  ruta('POST', '/api/contratos/simular/:op', ({ s, p }) => { necesita(s, 'direccion'); const r = guardarSimulacion(soc, actorDe(s), simularOperacion(soc, actorDe(s), p.op)); avisa(); return r; });
  ruta('GET', '/api/contratos/solidity', ({ s }) => {
    staff(s);
    const f = fs.existsSync(dirSol) ? fs.readdirSync(dirSol).filter((x) => x.endsWith('.sol')) : [];
    return { aviso: 'SIN DESPLEGAR · SIN AUDITAR · sin compilar en esta máquina', ficheros: f.map((n) => { const t = fs.readFileSync(path.join(dirSol, n), 'utf8'); return { nombre: n, lineas: t.split('\n').length, texto: t }; }) };
  });
  ruta('GET', '/api/contratos/:id', ({ s, p }) => { staff(s); return detalle(soc, p.id); });
  ruta('GET', '/api/contratos/:id/version/:v', ({ s, p }) => { staff(s); return textoVersion(soc, p.id, p.v); });
  ruta('POST', '/api/contratos/:id/regenerar', async ({ s, p, req }) => { necesita(s, 'direccion'); const r = regenerar(soc, actorDe(s), p.id, await cuerpo(req)); avisa(); return r; });
  ruta('POST', '/api/contratos/:id/emitir', ({ s, p }) => { necesita(s, 'direccion'); const r = emitirContrato(soc, actorDe(s), p.id); avisa(); return r; });
  ruta('POST', '/api/contratos/:id/firmas', async ({ s, p, req }) => { necesita(s, 'direccion'); const r = firmarParte(soc, actorDe(s), p.id, await cuerpo(req)); avisa(); return r; });
  ruta('POST', '/api/contratos/:id/anular', async ({ s, p, req }) => { necesita(s, 'direccion'); const r = anular(soc, actorDe(s), p.id, await cuerpo(req)); avisa(); return r; });

  // —— el inversor (en la app): sus contratos y su firma; un agente nunca firma ——
  ruta('GET', '/api/yo/contratos', ({ s }) => { const id = yo(s); return { contratos: lista(soc, { inversor: id }).map((c) => ({ ...c, texto: c.estado === 'anulado' ? undefined : detalle(soc, c.id).texto })) }; });
  ruta('POST', '/api/yo/contratos/:id/firmar', async ({ s, p, req }) => { const id = yo(s); const r = firmarInversor(soc, id, p.id, await cuerpo(req)); avisa(); return r; });
}
