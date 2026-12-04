// Servidor MCP del laboratorio (POST /mcp/laboratorio): JSON-RPC 2.0 sobre HTTP con respuesta JSON.
// Métodos: initialize, notifications/initialized, ping, tools/list, tools/call. Acceso: token del laboratorio
// (Authorization: Bearer lab_…, en datos/laboratorio/secretos.json → mcpToken) o sesión de la dirección.
// Un agente externo aparece en el grafo como un cavernario más; puede buscar terreno, proponer, simular, debatir, auditar,
// votar y ver campañas. NADA de lo que haga sale del laboratorio: elevar a la dirección es solo de personas.
import { ahora, fallo } from '../util.mjs';
import { ZONAS } from './simulador.mjs';
import { genomaAleatorio, completar, RANGOS, nMax } from './evolutivo.mjs';
import { resumenAmbitos } from './ambitos.mjs';
import { montecarlo } from './simulador.mjs';

export const PROTOCOLO = '2025-06-18';
const num = { type: 'number' }, txt = { type: 'string' };
const HERRAMIENTAS = [
  { name: 'estado_laboratorio', title: 'Estado del laboratorio', description: 'Resumen: turno, bloques de la cadena espacial, proyectos por estado, red neuronal y evolución.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'buscar_terreno', title: 'Buscar terreno en Catastro', description: 'Consulta Catastro (servicios públicos OVC) en una zona del programa o en unas coordenadas, o añade una referencia catastral concreta. Los solares urbanos encontrados entran como bloques en la cadena espacial.',
    inputSchema: { type: 'object', properties: { zona: { type: 'string', description: 'id de una zona desplegada (ver «ambitos»); sin zona, Ona elige dónde con su bandido' }, lat: num, lon: num, referencia: { type: 'string', description: 'Referencia catastral de 14 caracteres' } } }, annotations: { openWorldHint: true } },
  { name: 'encargar_estudio', title: 'Encargar un ámbito de estudio', description: 'Dile a los agentes QUÉ territorio estudiar: un municipio («Sóller»), una provincia («Girona»), una comunidad («Comunitat Valenciana») o «España». Se despliega por zonas (capitales y municipios de la lista oficial de Catastro, ubicados con CartoCiudad) y Ona reparte las consultas a Catastro con un bandido. Solo es estudio: no compromete dinero ni sale del laboratorio.',
    inputSchema: { type: 'object', required: ['texto'], properties: { texto: txt, nivel: { type: 'string', enum: ['municipio', 'provincia', 'comunidad', 'nacional'] }, prioridad: { type: 'integer', minimum: 1, maximum: 5 }, objetivo: { type: 'integer', minimum: 1, maximum: 50, description: 'hasta cuántos proyectos aprobados (comité + consejo) buscar: mientras no se cumpla, los agentes se centran en este ámbito' }, motivo: txt } }, annotations: { openWorldHint: true } },
  { name: 'registrar_anuncio', title: 'Registrar un anuncio real de suelo', description: 'Registra un anuncio REAL de suelo de un portal (Idealista, Fotocasa…) que hayas visto: existe aunque no tenga ubicación exacta ni referencia catastral, y entra en la cadena con evidencia «anuncio» y esos avisos. Si das la referencia catastral se verifica en Catastro. No se extraen datos del portal: registra lo que dice el anuncio.',
    inputSchema: { type: 'object', required: ['portal', 'precio', 'superficie'], properties: { portal: { type: 'string', enum: ['idealista', 'fotocasa', 'habitaclia', 'pisos.com', 'milanuncios', 'otro'] }, url: txt, referencia: txt, precio: { ...num, description: 'precio pedido (€)' }, superficie: { ...num, description: 'm² de parcela' }, municipio: txt, zona: { type: 'string', description: 'barrio o zona que diga el anuncio' }, rc: { type: 'string', description: 'referencia catastral si la tiene' }, lat: num, lon: num, fecha: txt, tipo: txt } } },
  { name: 'ambitos', title: 'Ámbitos y frentes de exploración', description: 'Los ámbitos de estudio (activos, propuestos, pausados), sus zonas, consultas a Catastro, solares encontrados, evidencia del precio de cada zona y el mejor resultado de su isla evolutiva.', inputSchema: { type: 'object', properties: {} }, annotations: { readOnlyHint: true } },
  { name: 'analizar_proyecto', title: 'Análisis de estrés y sensibilidad', description: 'Prueba de estrés (venta −12 %, obra +10 %, +6 meses, +1,5 puntos), sensibilidad por factor, punto de equilibrio de la venta, encaje CUEVA, procesos y mercado de un proyecto.', inputSchema: { type: 'object', required: ['proyecto'], properties: { proyecto: txt } }, annotations: { readOnlyHint: true } },
  { name: 'consejo', title: 'Consejo de expertos', description: 'Decisión del consejo de expertos sobre un proyecto (aprobación definitiva, condicionada o rechazo, con sus condiciones). Si el proyecto está «en consejo», lo convoca.', inputSchema: { type: 'object', required: ['proyecto'], properties: { proyecto: txt } } },
  { name: 'fijar_referencia', title: 'Fijar una referencia de precios', description: 'Fija la referencia de venta y suelo (€/m²) y/o el COSTE DE OBRA (€/m² de la casa Natura de referencia; base: Baleares 2.000, Península 1.650) de una provincia o comunidad CON SU FUENTE (tasación, presupuesto, estadística oficial con trimestre…). Evidencia «validar».',
    inputSchema: { type: 'object', required: ['texto', 'fuente'], properties: { texto: { type: 'string', description: 'provincia o comunidad' }, nivel: { type: 'string', enum: ['provincia', 'comunidad'] }, ventaM2: num, sueloM2: num, obraM2: { ...num, description: 'coste de obra €/m² (casa Natura de referencia)' }, fuente: txt } } },
  { name: 'proponer_proyecto', title: 'Proponer un proyecto', description: 'Propone un proyecto sobre un bloque de la cadena (terreno) con un modelo del generador. Lo que no se indique lo completa el laboratorio. Se verifica con Monte Carlo y entra en el ciclo (simular → debatir → auditar → comité).',
    inputSchema: { type: 'object', required: ['terreno'], properties: { terreno: { type: 'string', description: 'id del bloque, p. ej. T-0003' }, modelo: { type: 'string', description: 'id del modelo del generador' }, viviendas: { type: 'integer', minimum: 1, maximum: 12, description: 'viviendas de la promoción (las que quepan con los límites de trabajo; sin indicar, el laboratorio prueba varias)' },
      ventaF: { ...num, description: 'precio de venta respecto a la referencia de la zona (0,85–1,3)' }, capitalPct: { ...num, description: 'capital sobre el coste (0,3–1)' }, motivo: txt } } },
  { name: 'simular', title: 'Simular con Monte Carlo', description: 'Simula un proyecto existente (o un genoma aleatorio sobre un terreno) con el motor del dossier y el reparto del Puente. Devuelve media, percentil 5, CVaR 5 % y probabilidad de pérdida.',
    inputSchema: { type: 'object', properties: { proyecto: txt, terreno: txt, escenarios: { type: 'integer', minimum: 64, maximum: 2000 } } }, annotations: { readOnlyHint: true } },
  { name: 'debatir', title: 'Intervenir en un debate', description: 'Añade tu intervención al debate de un proyecto (texto y, si quieres, voto).', inputSchema: { type: 'object', required: ['proyecto', 'texto'], properties: { proyecto: txt, texto: txt, voto: { type: 'string', enum: ['a favor', 'en contra', 'abstención'] } } } },
  { name: 'auditar', title: 'Pedir auditoría', description: 'Pide al auditor del laboratorio que audite un proyecto (recalcula con otra semilla, revisa fuentes, evidencias, libro y cadena).', inputSchema: { type: 'object', required: ['proyecto'], properties: { proyecto: txt } } },
  { name: 'votar', title: 'Votar un proyecto', description: 'Vota en el comité de un proyecto. El comité decide dentro del laboratorio; salir a la plataforma real exige la decisión de una persona.', inputSchema: { type: 'object', required: ['proyecto', 'voto'], properties: { proyecto: txt, voto: { type: 'string', enum: ['a favor', 'en contra', 'abstención'] }, motivo: txt } } },
  { name: 'campana', title: 'Campaña de captación (simulada)', description: 'Estado de la campaña de un proyecto, o la lanza si el comité lo aprobó. Inversores sintéticos: nadie real participa.', inputSchema: { type: 'object', required: ['proyecto'], properties: { proyecto: txt } } }
];

const resultado = (obj, texto) => ({ content: [{ type: 'text', text: texto ? `${texto}\n\n${JSON.stringify(obj, null, 2)}` : JSON.stringify(obj, null, 2) }], structuredContent: obj });

/** registra (o recupera) un agente externo para el grafo */
function externo(lab, quien) {
  const id = 'ext-' + String(quien.id || 'anonimo').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
  let a = lab.E.externos.find((x) => x.id === id);
  if (!a) {
    a = { id, nombre: String(quien.nombre || 'Agente externo').slice(0, 40), rol: 'externo', titulo: 'Agente externo (MCP)', color: '#9aa3ad', icono: 'enlace', lema: 'Entra por MCP: propone, no decide.', cerebro: 'externo', estado: 'conectado', acciones: 0, desde: ahora() };
    lab.E.externos.push(a);
    lab.anotar('agente.externo', { actor: { id, rol: 'externo', nombre: a.nombre }, datos: { cliente: a.nombre } });
    lab.actividad(id, `${a.nombre} entra en la cueva por MCP`, { a: 'telm', tipo: 'mcp' });
  }
  return a;
}

async function llamar(lab, ag, nombre, a = {}) {
  const P = (id) => lab.proyecto(String(id || ''));
  switch (nombre) {
    case 'estado_laboratorio': return resultado(lab.resumenCorto(), 'Estado del laboratorio (beta aislada):');
    case 'buscar_terreno': {
      lab.actividad(ag.id, `Pide buscar terreno ${a.referencia ? 'por referencia ' + a.referencia : a.zona ? 'en ' + a.zona : 'en coordenadas'}`, { a: 'ona', tipo: 'mcp' });
      if (a.referencia) { const r = await lab.anadirReferencia(a.referencia, { zona: a.zona, agente: 'ona' }); return resultado(r, r.existente ? 'La parcela ya estaba en la cadena.' : 'Parcela añadida a la cadena espacial.'); }
      const r = await lab.explorar({ zona: a.zona, lat: a.lat, lon: a.lon, manual: true });
      return resultado(r, r.error ? 'Catastro no respondió.' : `Consulta hecha: ${r.nuevos?.length || 0} bloques nuevos.`);
    }
    case 'proponer_proyecto': {
      const t = lab.E.terrenos.find((x) => x.id === a.terreno); if (!t) fallo(404, 'Terreno no encontrado en la cadena');
      const ctx = { terrenos: [t], modelos: lab.gen.catalogo || [] };
      // genes financieros: los indicados o los del mejor genoma de la isla de esa zona (no al azar)
      const isla = lab.evo.islas.get(t.zona)?.poblacion?.[0];
      const base = isla ? Object.fromEntries(Object.keys(RANGOS).map((k) => [k, isla[k]])) : {};
      if (a.ventaF != null) base.ventaF = Math.min(RANGOS.ventaF[1], Math.max(RANGOS.ventaF[0], +a.ventaF));
      if (a.capitalPct != null) base.equityPct = Math.min(1, Math.max(0.3, +a.capitalPct));
      let g, eleccion;
      if (a.modelo) {
        g = { ...genomaAleatorio(ctx, lab.r), ...base };
        const m = ctx.modelos.find((x) => x.id === a.modelo || x.visible === a.modelo); if (!m) fallo(404, 'Modelo no encontrado en el generador'); g.modelo = m;
        if (a.viviendas) g.n = Math.max(1, Math.min(+a.viviendas, nMax(m, t)));
        completar(g, ctx);
        const mc = montecarlo(g, { nSim: 256, semilla: 31 }); g.mc = { ...mc }; g.aptitud = mc.aptitud; g.verificado = true;
        eleccion = 'modelo indicado por el agente';
      } else {
        // v2: sin modelo, se prueban TODOS los que caben (y 1 o 2 viviendas si cabe) con la misma semilla y gana el mejor
        const r = lab.optimizarParcela(t, base, { n: a.viviendas || null, nSim: 96 });
        if (!r.mejor) fallo(409, 'Ningún modelo del generador cabe en esa parcela con los límites de trabajo');
        g = r.mejor; eleccion = `el mejor de ${r.evaluados} combinaciones de modelo y viviendas (misma semilla); siguientes: ${r.alternativas.map((x) => `${x.modelo} × ${x.n} (${(x.anual * 100).toFixed(1)} %)`).join(', ') || '—'}`;
      }
      const p = lab.proponer(g, ag.id, { origen: 'agente externo (MCP)' + (a.motivo ? ': ' + String(a.motivo).slice(0, 200) : '') });
      p.eleccionModelo = eleccion;
      return resultado({ ...lab.proyectoResumen(p), eleccionModelo: eleccion }, `Proyecto ${p.id} propuesto (${eleccion}). Entra en el ciclo del laboratorio.`);
    }
    case 'encargar_estudio': {
      const r = await lab.encargarEstudio({ texto: a.texto, nivel: a.nivel || null, prioridad: a.prioridad || 3, motivo: a.motivo || '', objetivo: a.objetivo ?? null }, { actor: { id: ag.id, rol: 'externo', nombre: ag.nombre }, nombre: ag.nombre }, { estado: 'activo', origen: 'agente externo (MCP)' });
      const am = resumenAmbitos(lab).find((x) => x.id === r.ambito.id);
      return resultado(am, r.existente ? 'Ese ámbito ya estaba en estudio.' : `Ámbito ${am.id} encargado: ${am.nivel} ${am.nombre}. Se despliega por zonas en los próximos turnos.`);
    }
    case 'registrar_anuncio': { const r = await lab.registrarAnuncio(a, { id: ag.id, rol: 'externo', nombre: ag.nombre }); return resultado(r, r.existente ? 'Ese anuncio ya estaba en la cadena.' : `Anuncio registrado como ${r.bloque.id} (${r.bloque.evidencia}; ubicación ${r.bloque.ubicacion}).`); }
    case 'ambitos': return resultado({ ambitos: resumenAmbitos(lab), referencias: lab.E.referencias }, 'Ámbitos de estudio y frentes de exploración:');
    case 'analizar_proyecto': { const p = P(a.proyecto); return resultado(p.analisis || lab.analizar(p, 'gil'), 'Análisis (evidencia: simulado; supuestos del estrés: concepto).'); }
    case 'consejo': {
      const p = P(a.proyecto);
      if (!p.consejo && p.estado !== 'en consejo') fallo(409, `El proyecto está «${p.estado}»: el consejo decide después del comité`);
      const c = p.consejo && p.estado !== 'en consejo' ? p.consejo : lab.consejo(p);
      return resultado(c, `Consejo de expertos: ${c.veredicto}.`);
    }
    case 'fijar_referencia': {
      const r = lab.fijarReferencia({ texto: a.texto, nivel: a.nivel || null, ventaM2: a.ventaM2 ?? null, sueloM2: a.sueloM2 ?? null, obraM2: a.obraM2 ?? null, fuente: a.fuente, evidencia: 'validar' }, { id: ag.id, rol: 'externo', nombre: ag.nombre });
      return resultado(r, 'Referencia fijada con su fuente (evidencia: validar).');
    }
    case 'simular': {
      if (a.proyecto) { const p = P(a.proyecto); const s = lab.simular(p, ag.id, { nSim: Math.min(2000, Math.max(64, a.escenarios || 1000)) }); return resultado({ proyecto: p.id, ...sinHist(s) }, 'Simulación (evidencia: simulado).'); }
      const t = lab.E.terrenos.find((x) => x.id === a.terreno) || lab.terrenosUtiles()[0];
      const g = genomaAleatorio({ terrenos: [t], modelos: lab.gen.catalogo || [] }, lab.r);
      return resultado({ terreno: t.id, modelo: g.modelo.nombre, ...sinHist(montecarlo(g, { nSim: Math.min(2000, Math.max(64, a.escenarios || 256)) })) }, 'Simulación de un genoma aleatorio (evidencia: simulado).');
    }
    case 'debatir': { const p = P(a.proyecto); const it = await lab.intervenir(p, ag.id, { texto: String(a.texto).slice(0, 900), voto: a.voto || 'abstención', motivos: [], cerebro: 'externo' }); return resultado(it, 'Intervención anotada en el debate y en el libro del laboratorio.'); }
    case 'auditar': { const p = P(a.proyecto); lab.actividad(ag.id, `Pide auditar ${p.id}`, { a: 'telm', tipo: 'mcp' }); return resultado(lab.auditar(p, 'telm'), 'Auditoría del laboratorio.'); }
    case 'votar': {
      const p = P(a.proyecto); if (['aprobado', 'rechazado', 'en campaña', 'campaña cerrada'].includes(p.estado)) fallo(409, 'El comité ya decidió');
      p.votos[ag.id] = a.voto;
      lab.anotar('comite.voto', { actor: { id: ag.id, rol: 'externo', nombre: ag.nombre }, objeto: p.id, datos: { voto: a.voto, motivo: a.motivo || null } });
      lab.actividad(ag.id, `Vota ${a.voto} en ${p.id}${a.motivo ? ': ' + a.motivo : ''}`, { a: 'telm', tipo: 'mcp', ref: p.id });
      return resultado({ proyecto: p.id, votos: p.votos }, 'Voto anotado.');
    }
    case 'campana': {
      const p = P(a.proyecto);
      let c = lab.E.campanas.find((x) => x.proyecto === p.id);
      if (!c && p.estado === 'aprobado') c = lab.lanzarCampana(p, 'pau');
      if (!c) fallo(409, `Sin campaña: el proyecto está «${p.estado}» (solo los aprobados por el comité tienen campaña)`);
      return resultado(c, 'Campaña simulada (inversores sintéticos).');
    }
  }
  fallo(404, 'Herramienta desconocida: ' + nombre);
}
const sinHist = ({ histograma, muestras, ...r }) => r;

/** atiende una petición JSON-RPC (o un lote). quien = { id, nombre } del cliente autenticado */
export async function atenderMcp(lab, msg, quien) {
  if (Array.isArray(msg)) { const r = (await Promise.all(msg.map((m) => atenderMcp(lab, m, quien)))).filter(Boolean); return r.length ? r : null; }
  const { id = null, method, params = {} } = msg || {};
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const err = (code, message, data) => ({ jsonrpc: '2.0', id, error: { code, message, ...(data ? { data } : {}) } });
  if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return err(-32600, 'Petición JSON-RPC no válida');
  if (method.startsWith('notifications/')) return null;
  // HTTP sin estado: el nombre del cliente llega en initialize y se recuerda para esa credencial
  lab.clientesMcp ??= new Map();
  if (method !== 'initialize' && lab.clientesMcp.has(quien.id)) quien = lab.clientesMcp.get(quien.id);
  try {
    if (method === 'initialize') {
      const base = quien.id;
      if (params.clientInfo?.name) quien = { ...quien, id: String(params.clientInfo.name), nombre: String(params.clientInfo.name) };
      lab.clientesMcp.set(base, quien);
      externo(lab, quien);
      return ok({ protocolVersion: PROTOCOLO, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'space.med · laboratorio de IAs', version: '0.8.0' },
        instructions: 'Laboratorio aislado de space.med: todo es simulación y queda en el libro del laboratorio. Cada cifra lleva su fuente y su evidencia. La IA propone y una persona aprueba: ninguna herramienta saca nada a la plataforma real.' });
    }
    if (method === 'ping') return ok({});
    if (method === 'tools/list') return ok({ tools: HERRAMIENTAS });
    if (method === 'tools/call') {
      const h = HERRAMIENTAS.find((x) => x.name === params.name); if (!h) return err(-32602, 'Herramienta desconocida: ' + params.name);
      const ag = externo(lab, quien);
      try { return ok(await llamar(lab, ag, params.name, params.arguments || {})); }
      catch (e) { return ok({ content: [{ type: 'text', text: e.message }], isError: true }); }
    }
    return err(-32601, 'Método no encontrado: ' + method);
  } catch (e) { return err(-32603, e.message); }
}
export { HERRAMIENTAS };
