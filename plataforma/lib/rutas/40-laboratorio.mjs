// Sesión A · rutas del LABORATORIO DE IAs (beta aislada): /api/laboratorio/*, SSE propio y servidor MCP /mcp/laboratorio.
// El laboratorio guarda todo en <datos>/laboratorio/ con su propio libro. De la plataforma real solo usa la cola de propuestas
// para ELEVAR (decisión de una persona de la dirección), y su aprobación también la toma una persona.
// Arranque: se crea al cargar el módulo. --sin-laboratorio lo desactiva; --laboratorio-sin-catastro no consulta Catastro.
import path from 'node:path';
import crypto from 'node:crypto';
import { Laboratorio } from '../laboratorio/laboratorio.mjs';
import { atenderMcp } from '../laboratorio/mcp.mjs';
import { entradaDossier, zona } from '../laboratorio/simulador.mjs';
import { publicarDesdeLaboratorio } from '../operaciones.mjs';

export default function (ctx) {
  const { ruta, soc, libro, necesita, cuerpo, actorDe, json, CABECERAS, DATOS, ARG, sesiones, fallo, ahora, emitir } = ctx;
  if (ARG['sin-laboratorio']) { console.log('  laboratorio desactivado (--sin-laboratorio)'); return; }
  const lab = new Laboratorio({ dir: path.join(DATOS, 'laboratorio'), real: { soc, libro }, catastro: !ARG['laboratorio-sin-catastro'],
    intervalo: +(ARG['laboratorio-intervalo'] || 3500), presupuestoCatastro: +(ARG['laboratorio-catastro-dia'] || 60), presupuestoFoco: +(ARG['laboratorio-catastro-foco'] || 150) });
  globalThis.__laboratorioSpaceMed = lab; // para depurar desde el REPL; nadie más lo usa

  // —— la consola aprueba o rechaza las elevaciones del laboratorio (propuestas tipo «laboratorio») ——
  const aprobar0 = soc.aprobarPropuesta.bind(soc), rechazar0 = soc.rechazarPropuesta.bind(soc);
  const decidir = (actor, id, nota, aprobar) => {
    const p = soc.E.propuestas.find((y) => y.id === id);
    if (!p || p.tipo !== 'laboratorio') return null;
    if (p.estado !== 'pendiente') fallo(409, 'La propuesta ya está decidida');
    lab.decidirElevacion(p.ref, actor, { aprobar, nota });
    if (aprobar) publicar(lab.E.elevaciones.find((x) => x.id === p.ref), actor);
    p.estado = aprobar ? 'aprobada' : 'rechazada'; p.decididaPor = actor.nombre; p.decididaEn = ahora(); p.nota = nota;
    libro.anotar(aprobar ? 'laboratorio.elevacion.aprobada' : 'laboratorio.elevacion.rechazada', { actor, objeto: p.id, datos: { elevacion: p.ref, nota } });
    soc.guardar();
    return p;
  };
  // —— publicar como operación «en estudio» lo que aprueba la dirección (antes la aprobación no daba de alta nada) ——
  const capital = (x) => String(x || '').toLowerCase().replace(/(^|\s|-)\p{L}/gu, (m) => m.toUpperCase());
  function publicar(e, actor) {
    if (!e || e.estado !== 'aprobada') return null;
    const pr = lab.E.proyectos.find((x) => x.id === e.proyecto); if (!pr) return null;
    const g = pr.genoma, t = pr.terreno, z = zona(g.zona), sim = pr.simulacion || g.mc || {}, m = lab.gen.modelo(g.modelo.id) || g.modelo;
    const id = 'LAB-' + pr.id, fObra = z.fuenteObra || 'dossier OADAC R04';
    const promo = publicarDesdeLaboratorio(soc, actor, { proyecto: pr.id, elevacion: e.id, nombre: pr.nombre, parametros: entradaDossier(g), modelo: g.modelo.nombre, modeloId: g.modelo.id, familia: g.modelo.familia,
      construida: g.modelo.construida, descripcion: m.descripcion, plantas: m.plantas, dormitorios: g.modelo.dormitorios, n: g.n, rc: t.rc, superficie: t.superficie, municipio: capital(t.municipio), zona: t.zonaNombre,
      lat: t.lat, lon: t.lon, urls: t.urls, ventaM2: g.ventaM2, costSqm: g.costSqm, obraRef: z.obraM2 || 2000, precioSuelo: g.precioSuelo, evidenciaPrecio: z.evidencia, fuentePrecio: z.fuente, evidenciaObra: z.evidenciaObra || 'validar', fuenteObra: fObra,
      fuentePrecioSuelo: t.fuentePrecio || 'precio de trabajo de la zona', huella: sim.huella || '', anual: sim.anual, cvar5: sim.cvar5, probPerdida: sim.probPerdida, nSim: sim.nSim,
      consejo: pr.consejo?.veredicto || 'sin consejo (elevada antes de la v2)', condiciones: pr.consejo?.condiciones || [], avisos: pr.consejo?.avisos || [], anuncio: t.anuncio || null, ubicacion: t.ubicacion || (t.rc ? 'exacta (Catastro)' : 'sin referencia catastral'), plano: `/api/operaciones-lab/${id}/plano`,
      fuentes: { LAB: { title: `Expediente del laboratorio ${pr.id}: Monte Carlo de ${sim.nSim} escenarios · huella ${String(sim.huella || '').slice(0, 16)}…` }, CAT: t.rc ? { title: `Catastro · referencia ${t.rc}`, url: t.urls?.datos || null } : { title: `Parcela sin referencia catastral (${t.ubicacion || t.fuente})`, url: null }, ...(t.anuncio ? { ANU: { title: `Anuncio en ${t.anuncio.portal}${t.anuncio.referencia ? ' · ref. ' + t.anuncio.referencia : ''} · ${t.anuncio.fecha} · ${t.anuncio.ubicacion}`, url: t.anuncio.url || null } } : {}),
        GEN: { title: `Motor del generador de modelos CUEVA · «${g.modelo.nombre}»` }, MER: { title: `Precio de venta de la zona (${z.evidencia}): ${z.fuente}` }, OBRA: { title: `Coste de obra: ${fObra}` } } });
    e.operacion = promo.id; lab.guardar();
    lab.actividad('pau', `${pr.id} publicado como operación en estudio ${promo.id}: ya aparece en la consola y en la app (captación no abierta, solo interés no vinculante).`, { tipo: 'elevacion', ref: pr.id });
    emitir?.({ tipo: 'promo' });
    return promo;
  }
  // lugar sin repetir el municipio (las dos primeras publicaciones salieron «Santanyi · Santanyí»)
  for (const pr of soc.E.promociones.filter((x) => x.origen === 'laboratorio')) { const sin = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); const partes = pr.lugar.split(' · '); const u = partes.filter((x, i) => partes.findIndex((y) => sin(y) === sin(x)) === i); if (u.length !== partes.length) pr.lugar = u.join(' · '); }
  lab.listo.then(() => { for (const e of lab.E.elevaciones.filter((x) => x.estado === 'aprobada' && !soc.pro.get('LAB-' + x.proyecto))) { try { publicar(e, { id: 'migracion', rol: 'sistema', nombre: `${e.decididaPor || 'la dirección'} (aprobación anterior, publicada al arrancar)` }); } catch (err) { console.error('[laboratorio] publicar', err); } } });
  // 0.8 · REGLA BASE (decisión del usuario, 3-dic-2026): solo terrenos reales en venta. Al arrancar por primera vez, lo
  // aprobado sobre parcelas que no están en venta (o con suelo de hipótesis) se retira sin borrar y se rehace el proceso.
  lab.listo.then(() => { if (!lab.E.reglaVenta) { try { const r = lab.retirarSinSueloReal(); lab.E.reglaVenta = { ts: new Date().toISOString(), ...r }; lab.guardar(); console.log('[laboratorio] regla de terrenos en venta aplicada', r); } catch (err) { console.error('[laboratorio] regla venta', err); } } });
  ruta('GET', '/api/operaciones-lab/:id/plano', async ({ p, res }) => {
    const pr = soc.pro.get(p.id); if (!pr?.laboratorio) fallo(404, 'Operación no encontrada');
    await lab.listo; const svg = await lab.gen.plano(pr.laboratorio.modeloId); if (!svg) fallo(404, 'Plano no disponible');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, max-age=3600', ...CABECERAS }); res.end(svg);
  });
  soc.aprobarPropuesta = (actor, id, o = {}) => decidir(actor, id, o.nota || '', true) || aprobar0(actor, id, o);
  soc.rechazarPropuesta = (actor, id, o = {}) => decidir(actor, id, o.nota || '', false) || rechazar0(actor, id, o);

  const staff = (s) => necesita(s, 'direccion', 'auditor');
  const direccion = (s) => necesita(s, 'direccion');

  // —— lectura ——
  ruta('GET', '/api/laboratorio/estado', async ({ s }) => { staff(s); await lab.listo; return lab.estado(); });
  ruta('GET', '/api/laboratorio/red', ({ s }) => { staff(s); return lab.resumenRed({ pesos: true }); });
  ruta('GET', '/api/laboratorio/red/explorar', ({ s, url }) => { staff(s); return lab.explorarRed({ miembro: url.searchParams.get('miembro'), ejemplo: url.searchParams.get('ejemplo') }); });
  ruta('GET', '/api/laboratorio/proyectos/:id', ({ s, p }) => { staff(s); return lab.proyectoResumen(lab.proyecto(p.id)); });
  ruta('GET', '/api/laboratorio/bloques/:id', ({ s, p }) => { staff(s); const b = lab.E.terrenos.find((x) => x.id === p.id); if (!b) fallo(404, 'Bloque no encontrado'); return { bloque: lab.bloquePublico(b), asiento: lab.libro.asientos[b.asiento] }; });
  ruta('GET', '/api/laboratorio/libro', ({ s, url }) => { staff(s); const q = Object.fromEntries(url.searchParams); return lab.libro.consultar({ tipo: q.tipo, objeto: q.objeto, q: q.q, limite: q.limite || 60 }); });
  ruta('GET', '/api/laboratorio/libro/verificar', ({ s }) => { staff(s); return { libro: lab.libro.verificar(), cadena: lab.verificarCadena() }; });
  ruta('GET', '/api/laboratorio/generador/modelos', async ({ s }) => { staff(s); await lab.listo; return { ...lab.gen.resumen(), modelos: lab.gen.catalogo }; });
  ruta('GET', '/api/laboratorio/generador/plano/:id', async ({ s, p, res, url }) => {
    staff(s); await lab.listo;
    const svg = await lab.gen.plano(p.id, +(url.searchParams.get('planta') || 0)); if (!svg) fallo(404, 'Modelo no encontrado');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, max-age=3600', ...CABECERAS }); res.end(svg);
  });
  ruta('GET', '/api/laboratorio/mcp', ({ s, req }) => {
    direccion(s);
    const url = `http://${req.headers.host}/mcp/laboratorio`;
    return { url, token: lab.secretos.mcpToken, cabecera: `Authorization: Bearer ${lab.secretos.mcpToken}`, claudeCode: `claude mcp add --transport http cueva-lab ${url} --header "Authorization: Bearer ${lab.secretos.mcpToken}"`,
      nota: 'Token del laboratorio (datos/laboratorio/secretos.json). Solo da acceso al laboratorio aislado.' };
  });

  // —— eventos en vivo (SSE propio del laboratorio) ——
  ruta('GET', '/api/laboratorio/eventos', ({ s, req, res }) => {
    staff(s);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', ...CABECERAS });
    res.write(`data: ${JSON.stringify({ tipo: 'hola', ts: ahora(), resumen: lab.resumenCorto() })}\n\n`);
    const fn = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
    const latido = setInterval(() => res.write(': latido\n\n'), 20000);
    lab.oyentes.add(fn);
    req.on('close', () => { lab.oyentes.delete(fn); clearInterval(latido); });
  });

  // —— control (solo la dirección) ——
  ruta('POST', '/api/laboratorio/control', async ({ s, req }) => {
    direccion(s); const b = await cuerpo(req);
    if (b.accion === 'pausar') lab.pausar(true);
    else if (b.accion === 'reanudar') lab.pausar(false);
    else if (b.accion === 'paso') await lab.turno();
    else fallo(400, 'Acción no válida (pausar, reanudar, paso)');
    lab.anotar('laboratorio.control', { actor: actorDe(s), datos: { accion: b.accion } });
    return lab.resumenCorto();
  });
  ruta('POST', '/api/laboratorio/explorar', async ({ s, req }) => { direccion(s); const b = await cuerpo(req); return lab.explorar({ zona: b.zona, lat: b.lat, lon: b.lon, manual: true }); });
  ruta('POST', '/api/laboratorio/catastro', async ({ s, req }) => { direccion(s); const b = await cuerpo(req); return lab.anadirReferencia(b.referencia, { zona: b.zona }); });
  ruta('POST', '/api/laboratorio/agentes/:id/cerebro', async ({ s, p, req }) => {
    // la persona de la dirección que lo pide es quien lo aprueba (queda en el libro). Sin clave se puede asignar: el agente
    // sigue con el cerebro local hasta que haya clave, y entonces usa Claude solo (con el tope de gasto).
    direccion(s); const b = await cuerpo(req);
    return lab.cambiarCerebro(p.id, b.cerebro, actorDe(s));
  });
  // —— v2: ámbitos de estudio, referencias de precio, análisis y consejo ——
  ruta('GET', '/api/laboratorio/ambitos', async ({ s }) => { staff(s); await lab.listo; const { resumenAmbitos } = await import('../laboratorio/ambitos.mjs'); return { ambitos: resumenAmbitos(lab), referencias: lab.E.referencias }; });
  ruta('POST', '/api/laboratorio/ambitos', async ({ s, req }) => {
    direccion(s); const b = await cuerpo(req); await lab.listo;
    const r = await lab.encargarEstudio({ texto: b.texto, nivel: b.nivel || null, prioridad: b.prioridad || 3, motivo: b.motivo || '', objetivo: b.objetivo ?? null }, { actor: actorDe(s), nombre: s.nombre }, { estado: 'activo', origen: 'persona (laboratorio)' });
    return r;
  });
  ruta('POST', '/api/laboratorio/ambitos/:id', async ({ s, p, req }) => { direccion(s); const b = await cuerpo(req); return lab.cambiarAmbito(p.id, { estado: b.estado, prioridad: b.prioridad }, actorDe(s)); });
  ruta('POST', '/api/laboratorio/mercado', async ({ s, req }) => { direccion(s); const b = await cuerpo(req); return lab.fijarMercado(b.zona, b, { id: 'mar', rol: 'mercado', nombre: `Mar · mercado e inversión (estudio de precios encargado por ${s.nombre})` }); });
  // 0.8 · criterios de búsqueda de suelo (generales o por ámbito) y observatorio del Notariado (Nora)
  ruta('POST', '/api/laboratorio/criterios-suelo', async ({ s, req }) => { direccion(s); await lab.listo; return lab.fijarCriteriosSuelo(await cuerpo(req), actorDe(s)); });
  ruta('POST', '/api/laboratorio/comparables', async ({ s, req }) => { direccion(s); await lab.listo; const b = await cuerpo(req); return lab.registrarComparables(b.zona, b.comparables, actorDe(s)); });
  ruta('POST', '/api/laboratorio/verificar-parcela', async ({ s, req }) => { direccion(s); await lab.listo; const b = await cuerpo(req); return lab.verificarParcela(b.terreno, b, actorDe(s)); });
  ruta('GET', '/api/laboratorio/observatorio', async ({ s }) => { staff(s); await lab.listo; return lab.observatorio(); });
  ruta('POST', '/api/laboratorio/observatorio', async ({ s, req }) => { direccion(s); await lab.listo; return lab.registrarNotariado(await cuerpo(req), actorDe(s)); });
  ruta('POST', '/api/laboratorio/anuncios', async ({ s, req }) => { direccion(s); await lab.listo; return lab.registrarAnuncio(await cuerpo(req), actorDe(s)); });
  ruta('POST', '/api/laboratorio/proyectos/:id/asociar', ({ s, p }) => { direccion(s); const pr = lab.proyecto(p.id); const n = lab.asociarParcelaReal(pr); lab.guardar(); return n ? { asociado: n.id } : { asociado: null, buscando: pr.buscandoParcela || null, motivo: pr.asociado ? 'ya estaba asociado' : 'aún no hay parcela real que encaje en la zona' }; });
  ruta('POST', '/api/laboratorio/referencias', async ({ s, req }) => { direccion(s); const b = await cuerpo(req); return lab.fijarReferencia(b, actorDe(s)); });
  ruta('POST', '/api/laboratorio/proyectos/:id/analizar', ({ s, p }) => { direccion(s); const pr = lab.proyecto(p.id); const a = lab.analizar(pr, 'gil'); lab.guardar(); return a; });
  ruta('POST', '/api/laboratorio/proyectos/:id/consejo', ({ s, p }) => {
    // una persona vuelve a convocar el consejo (p. ej. tras fijar una referencia de precio con fuente)
    direccion(s); const pr = lab.proyecto(p.id);
    if (!['en consejo', 'aprobado', 'en campaña', 'campaña cerrada'].includes(pr.estado)) fallo(409, `El proyecto está «${pr.estado}»: el consejo decide lo que aprobó el comité (y la comisión, si son 3 viviendas o más)`);
    if (pr.estado !== 'en consejo') lab.analizar(pr, 'gil');
    const c = lab.consejo(pr, { cambiarEstado: pr.estado === 'en consejo' }); lab.guardar(); return c;
  });

  ruta('GET', '/api/laboratorio/aprobados', async ({ s }) => { staff(s); await lab.listo; const l = lab.aprobados(); return { aprobados: l, ambitos: lab.E.ambitos.map((x) => ({ id: x.id, nombre: x.nombre, estado: x.estado })), total: l.length }; });
  ruta('GET', '/api/laboratorio/cerebros', async ({ s }) => {
    staff(s); lab.revisarSecretos();
    const st = await lab.claude.estado();
    return { ...st, agentes: lab.E.agentes.map((a) => ({ id: a.id, nombre: a.nombre, titulo: a.titulo, rol: a.rol, color: a.color, cerebro: a.cerebro, cambio: a.cerebroCambio || null, plan: lab.claude.plan(a), uso: st.porAgente[a.id] || { gastoUsd: 0, llamadas: 0, errores: 0 } })),
      instrucciones: { guardar: 'node herramientas/clave-anthropic.mjs', estado: 'node herramientas/clave-anthropic.mjs --estado', tope: 'node herramientas/clave-anthropic.mjs --tope=5', quitar: 'node herramientas/clave-anthropic.mjs --quitar', carpeta: 'space-med' } };
  });
  ruta('POST', '/api/laboratorio/proyectos/:id/elevar', async ({ s, p, req }) => {
    direccion(s); const b = await cuerpo(req); const e = lab.elevar(lab.proyecto(p.id), actorDe(s), { nota: b.nota || '' }); lab.guardar();
    // la consola se entera en vivo (antes la propuesta entraba en la cola sin avisar y se perdía entre las de rentas)
    const prop = e.propuesta && soc.E.propuestas.find((x) => x.id === e.propuesta);
    if (prop) emitir?.({ tipo: 'propuesta', propuesta: { id: prop.id, tipo: prop.tipo, texto: prop.texto } });
    return e;
  });
  /** sección «Elevadas a dirección» de la consola: cada elevación con su propuesta, el proyecto y lo que decidieron agentes y consejo */
  ruta('GET', '/api/laboratorio/elevaciones', ({ s }) => {
    staff(s);
    const lista = lab.E.elevaciones.slice().reverse().map((e) => {
      const prop = e.propuesta ? soc.E.propuestas.find((x) => x.id === e.propuesta) : null;
      const p = lab.E.proyectos.find((x) => x.id === e.proyecto);
      const r = p ? lab.proyectoResumen(p) : null;
      return { ...e, propuestaEstado: prop?.estado || null, propuestaTexto: prop?.texto || null,
        proyecto: r ? { id: r.id, nombre: r.nombre, estado: r.estado, terreno: r.terreno, modelo: { nombre: r.modelo.nombre, familia: r.modelo.familia, construida: r.modelo.construida, id: r.modelo.id }, n: r.n,
          ventaM2: r.ventaM2, costSqm: r.costSqm, equityPct: r.equityPct, rate: r.rate, sim: r.sim ? { ...r.sim, histograma: undefined } : null, votos: r.votos, comite: r.comite, consejo: r.consejo || null,
          auditoria: r.auditoria ? { veredicto: r.auditoria.veredicto, hallazgos: r.auditoria.hallazgos } : null, analisis: r.analisis || null, campana: lab.E.campanas.find((c) => c.proyecto === r.id) || null } : null };
    });
    return { elevaciones: lista, pendientes: lista.filter((e) => e.estado === 'pendiente').length };
  });
  ruta('POST', '/api/laboratorio/elevaciones/:id/decidir', async ({ s, p, req }) => {
    direccion(s); const b = await cuerpo(req);
    const e = lab.E.elevaciones.find((x) => x.id === p.id); if (!e) fallo(404, 'Elevación no encontrada');
    const prop = e.propuesta && soc.E.propuestas.find((x) => x.id === e.propuesta);
    if (prop) (b.aprobar ? soc.aprobarPropuesta : soc.rechazarPropuesta)(actorDe(s), prop.id, { nota: b.nota || '' });
    else lab.decidirElevacion(e.id, actorDe(s), { aprobar: !!b.aprobar, nota: b.nota || '' });
    lab.guardar();
    return lab.E.elevaciones.find((x) => x.id === p.id);
  });

  // —— MCP del laboratorio ——
  const tokenOk = (req) => {
    const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const a = Buffer.from(t), b = Buffer.from(lab.secretos.mcpToken);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  const quienSesion = (req) => { const tok = (req.headers.cookie || '').match(/sm_consola=([^;]+)/)?.[1]; const s = tok && sesiones.get(tok); return s && (s.perfil === 'direccion') ? s : null; };
  ruta('POST', '/mcp/laboratorio', async ({ req, res }) => {
    const s = quienSesion(req);
    if (!tokenOk(req) && !s) return json(res, 401, { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Falta el token del laboratorio (Authorization: Bearer lab_…) o una sesión de la dirección' } });
    await lab.listo;
    const msg = await cuerpo(req);
    const quien = s ? { id: 'direccion', nombre: s.nombre } : { id: 'externo', nombre: 'Agente externo' };
    const r = await atenderMcp(lab, msg, quien);
    if (r === null) { res.writeHead(202, CABECERAS); return res.end(); }
    return json(res, 200, r);
  });
  ruta('GET', '/mcp/laboratorio', ({ res }) => json(res, 405, { error: 'El MCP del laboratorio usa POST con JSON-RPC 2.0 (sin SSE).' }, { Allow: 'POST' }));

  const cerrar = () => { try { lab.parar(); } catch {} };
  process.on('SIGINT', cerrar); process.on('SIGTERM', cerrar);
}
