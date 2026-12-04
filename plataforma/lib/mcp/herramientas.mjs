// Herramientas MCP del cliente. Cada una declara su alcance y su esquema; ninguna mueve dinero ni firma (regla CUEVA):
// las que «hacen» algo dejan una PROPUESTA (Labs, que aprueba la dirección) o una SOLICITUD que el inversor confirma en la app.
// Importes de entrada y salida en euros; cada cifra con su fuente y su evidencia.
import { fallo } from '../util.mjs';
import { operaciones } from '../operaciones.mjs';
import { MODELOS, proyectar, proponer } from '../derivados.mjs';
import { calculate, lecturaCapital } from '../../public/comun/promocion-finanzas.mjs';
import { reparto, COMISIONES_DEF, SERVICIOS_DEF } from '../../public/comun/puente-finanzas.mjs';
import { CLUB_DEF, POOL_DEF, OPC_DEF, VAL_DEF, CIRC_DEF } from '../../public/comun/finanzas.mjs';
import { novedadesPara, listarAvisos, crearAviso, borrarAviso, crearSolicitud, solicitudesDe, TIPOS_AVISO } from './novedades.mjs';

const E2 = (c) => Math.round(c) / 100;                 // céntimos → euros
const R2 = (v) => Math.round(v * 100) / 100;            // euros con 2 decimales
const P = (x, d = 2) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10 ** (d + 2)) / 10 ** d); // fracción → % redondeado
const cifra = (valor, unidad, fuente, evidencia) => ({ valor, unidad, fuente, evidencia });
const AVISO_LEGAL = 'Información y simulaciones para el inversor; no es asesoramiento. Puedes perder todo o parte del capital. Dinero simulado en beta.';
export const PROHIBIDO = 'Un agente nunca mueve dinero ni firma: no hay herramientas para invertir, firmar, pagar ni transferir. Lo que propone lo confirma la persona en la app.';

const opReal = (soc, id) => { const p = soc.pro.get(String(id || '').toUpperCase()); if (!p?.real) fallo(404, 'Operación no encontrada (BELLAVISTA o BADIA-BLAVA)'); return p; };
const BASES = { 'club-alquiler': CLUB_DEF, hipoteca: POOL_DEF, 'opcion-compra': { ...OPC_DEF, unidades: 2 }, valor: VAL_DEF, circular: { ...CIRC_DEF, dotacion: 250000 } };
function parametrosModelo(tipo, parametros = {}) {
  const def = MODELOS[tipo], base = BASES[tipo];
  if (!def || !base) fallo(400, `Modelo no válido. Disponibles: ${Object.keys(BASES).join(', ')}`);
  const out = { ...base };
  for (const [k, v] of Object.entries(parametros || {})) {
    if (k === 'comprador' && typeof v === 'object') { out[k] = v; continue; }
    const lim = def.param[k]; if (!lim && !(k in base)) continue;
    const n = Number(v); if (!Number.isFinite(n)) fallo(400, `Parámetro ${k} no válido`);
    if (lim && (n < lim[0] || n > lim[1])) fallo(400, `${k} debe estar entre ${lim[0]} y ${lim[1]} ${lim[2]}`);
    out[k] = n;
  }
  return out;
}
const claveLegible = (clave) => clave.map(([n, v, t]) => ({ indicador: n, valor: t === 'pct' ? P(v) : t === 'eur' ? R2(v) : R2(v), unidad: t === 'pct' ? '%' : t === 'eur' ? '€' : t === 'x' ? 'x' : t }));

// ———————————————————————————— definiciones ————————————————————————————
export const HERRAMIENTAS = [
  {
    name: 'mi_cartera', alcance: 'lectura', title: 'Mi cartera en space.med',
    description: 'Resumen de la cartera del inversor dueño del token: valor, capital invertido, rendimientos devengados y distribuidos, posiciones por tramo, compromisos del puente de fondos, indicaciones de interés en operaciones reales y vehículos de Labs. Importes en euros.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    ejecutar({ soc, x }) {
      const c = soc.cartera(x.id);
      const fuente = 'estado y libro mayor de space.med';
      return {
        inversor: { id: x.id, nombre: x.nombre, tipo: x.tipo, kyc: x.kyc?.estado, pruebaConocimientos: !!x.test?.superado },
        resumen: { valor: cifra(E2(c.total), '€', fuente, 'simulado'), invertido: cifra(E2(c.invertido), '€', fuente, 'simulado'), devengado: cifra(E2(c.devengado), '€', 'devengo lineal al retorno del tramo (concepto)', 'concepto'), distribuido: cifra(E2(c.distribuido), '€', fuente, 'simulado') },
        posiciones: c.posiciones.slice(0, 60).map((p) => ({ id: p.id, promocion: p.promo.nombre, demostracion: !soc.pro.get(p.promo.id)?.real, tramo: `${p.tramo.codigo} · ${p.tramo.nombre}`, tramoId: p.tramo.id, estado: p.estado,
          importe: E2(p.importe), valor: E2(p.valor), devengado: E2(p.devengado), retornoAnualPct: p.tramo.retorno, riesgo: `${p.tramo.riesgo}/7`, liberadoPorEvidenciaPct: P(p.liberadoPct, 1) })),
        compromisosPuente: (soc.E.compromisos || []).filter((y) => y.inversor === x.id && y.estado !== 'preparado').map((y) => ({ id: y.id, operacion: y.op, importe: E2(y.importe), garantia: y.garantia.tipo, estado: y.estado, desembolsado: E2(y.desembolsado) })),
        interesesOperacionesReales: (soc.E.intereses || []).filter((i) => i.inversor === x.id && i.estado === 'registrado').map((i) => ({ id: i.id, operacion: i.op, tramo: i.tramo, importe: E2(i.importe), vinculante: false })),
        labs: (soc.E.derivados || []).filter((v) => v.miembros.some((m) => m.inversor === x.id) || v.creador === x.id).map((v) => ({ id: v.id, nombre: v.nombre, modelo: MODELOS[v.tipo]?.corto, estado: v.estado, miCompromiso: E2(v.miembros.filter((m) => m.inversor === x.id).reduce((a, m) => a + m.importe, 0)) })),
        nota: 'Las promociones marcadas como demostración son simuladas; Bellavista y Badia Blava son operaciones reales en estudio (captación no abierta). ' + AVISO_LEGAL
      };
    }
  },
  {
    name: 'oportunidades', alcance: 'lectura', title: 'Oportunidades abiertas',
    description: 'Oportunidades para el inversor: operaciones reales del programa OADAC Mallorca (en estudio: solo indicación de interés no vinculante), tramos abiertos de las promociones de demostración y vehículos de Labs que admiten compromisos. Cada cifra con fuente y evidencia.',
    inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['todas', 'reales', 'demostracion', 'labs'], description: 'Filtro (por defecto, todas)' } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    ejecutar({ soc, x }, { tipo = 'todas' } = {}) {
      const out = {};
      if (tipo === 'todas' || tipo === 'reales') {
        const o = operaciones(soc, x.id);
        out.operacionesReales = o.operaciones.map((p) => ({ id: p.id, nombre: p.nombre, lugar: p.lugar, viviendas: p.casas, estado: 'en estudio · captación no abierta',
          ventas: cifra(R2(p.ventas), '€', `dossier ${p.revision} (motor del dossier)`, 'documentado'), beneficio: cifra(R2(p.beneficio), '€', `dossier ${p.revision}`, 'documentado'),
          margenPct: cifra(R2(p.margen), '%', `dossier ${p.revision}`, 'documentado'), capitalInversores: cifra(R2(p.capital), '€', `dossier ${p.revision}`, 'documentado'),
          anualTrasISPct: cifra(P(p.anualTrasIS), '%', 'lectura de space.med: beneficio tras IS 25 % sobre capital, antes de comisiones', 'concepto'),
          interesRegistrado: { total: E2(p.interes.total), personas: p.interes.personas, mio: E2(p.interes.mio || 0) },
          comoParticipar: 'indicar_interes (no vinculante; lo confirmas tú en la app)' }));
      }
      if (tipo === 'todas' || tipo === 'demostracion') {
        out.tramosDemostracion = soc.E.tramos.filter((t) => t.estado === 'abierto' && !soc.pro.get(t.promo)?.real).map((t) => ({ t, s: soc.statsTramo(t) })).filter(({ s }) => s.disponible > 0).slice(0, 30)
          .map(({ t, s }) => ({ id: t.id, promocion: soc.pro.get(t.promo).nombre, tramo: `${t.codigo} · ${t.nombre}`, retornoAnualPct: cifra(t.retorno.valor, '%', t.retorno.fuente || 'hipótesis de la demostración', t.retorno.evidencia || 'concepto'),
            plazoMeses: t.plazo, riesgo: `${t.riesgo}/7`, disponible: E2(s.disponible), minimo: E2(t.minimo), demostracion: true }));
      }
      if (tipo === 'todas' || tipo === 'labs') {
        out.labs = (soc.E.derivados || []).filter((v) => ['captando', 'interes'].includes(v.estado)).map((v) => { const pr = proyectar(v); const cap = v.miembros.reduce((a, m) => a + m.importe, 0);
          return { id: v.id, nombre: v.nombre, modelo: MODELOS[v.tipo]?.corto, estado: v.estado, objetivo: E2(v.objetivo), comprometido: E2(cap), tirProyectadaPct: cifra(P(pr.tir), '%', 'motor financiero de space.med (finanzas.mjs)', 'concepto'), vinculante: false }; });
      }
      out.nota = AVISO_LEGAL;
      return out;
    }
  },
  {
    name: 'novedades', alcance: 'lectura', title: 'Novedades y lanzamientos (acceso anticipado)',
    description: 'Feed de novedades del inversor: lanzamientos y avisos que publica la dirección (con ACCESO ANTICIPADO antes de su publicación general por tener un agente conectado), vehículos nuevos de Labs y sus notificaciones recientes.',
    inputSchema: { type: 'object', properties: { limite: { type: 'integer', minimum: 1, maximum: 60 } }, additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false },
    ejecutar({ soc, x }, { limite = 25 } = {}) { return novedadesPara(soc, x.id, { anticipado: true, limite: Math.min(60, Math.max(1, +limite || 25)) }); }
  },
  {
    name: 'simular_operacion', alcance: 'lectura', title: 'Simular una inversión en una operación real',
    description: 'Simula con el motor del dossier (sin cambios) y el reparto de space.med cuánto recibiría una aportación al capital (CAP) o al préstamo de obra (OBR) de Bellavista o Badia Blava, con escenarios de precio de venta, coste de obra y retraso. No crea nada.',
    inputSchema: { type: 'object', required: ['operacion', 'importe'], additionalProperties: false, properties: {
      operacion: { type: 'string', enum: ['BELLAVISTA', 'BADIA-BLAVA'] }, importe: { type: 'number', minimum: 1000, description: 'Euros' },
      tramo: { type: 'string', enum: ['CAP', 'OBR'], description: 'CAP = capital del proyecto; OBR = préstamo de obra de los inversores' },
      ventaPct: { type: 'number', minimum: -40, maximum: 40, description: 'Variación del precio de venta, %' }, costePct: { type: 'number', minimum: -30, maximum: 60, description: 'Variación del coste de obra por m², %' },
      retrasoMeses: { type: 'integer', minimum: 0, maximum: 24 } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
    ejecutar({ soc }, { operacion, importe, tramo = 'CAP', ventaPct = 0, costePct = 0, retrasoMeses = 0 }) {
      const p = opReal(soc, operacion);
      const imp = Number(importe); if (!(imp >= 1000)) fallo(400, 'Importe mínimo: 1.000 €');
      if (!['CAP', 'OBR'].includes(tramo)) fallo(400, 'Tramo: CAP u OBR');
      const cfg = soc.E.puente?.[p.id] || {};
      const escenario = (v, c, d) => {
        const par = { ...p.parametros, sale: Math.round(p.parametros.sale * (1 + v / 100)), costSqm: Math.round(p.parametros.costSqm * (1 + c / 100)), delay: Math.round(d) };
        let r; try { r = calculate(par); } catch (e) { fallo(400, e.message); }
        const rep = reparto({ beneficio: r.profit, capital: r.p.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: r.p.n, servicios: cfg.servicios || SERVICIOS_DEF }, cfg.comisiones || COMISIONES_DEF);
        const anos = r.months / 12;
        let recibe;
        if (tramo === 'CAP') recibe = rep.aSocios * (imp / r.p.equity);
        else recibe = r.principal > 0 ? imp * (1 + r.interest / r.principal) : imp;
        const mult = recibe / imp;
        return { supuestos: { precioVentaVivienda: R2(par.sale), costeObraM2: par.costSqm, retrasoMeses: par.delay, meses: r.months }, beneficioProyecto: R2(r.profit), margenPct: R2(r.margin), deudaMaxima: R2(r.peakDebt),
          recibe: R2(recibe), ganancia: R2(recibe - imp), multiplo: R2(mult), anualPct: P(mult > 0 ? Math.pow(mult, 1 / anos) - 1 : -1), lectura: tramo === 'CAP' ? { anualProyectoTrasISPct: P(lecturaCapital(r).anual), comisionesGrupo: R2(rep.totalGrupo) } : { tipoPrestamoPct: r.p.rate } };
      };
      return { operacion: p.id, nombre: p.nombre, tramo, importe: imp,
        base: escenario(0, 0, 0), escenario: escenario(+ventaPct || 0, +costePct || 0, +retrasoMeses || 0),
        estres: { ventaMenos15: escenario(-15, 0, 0), costeMas20: escenario(0, 20, 0), retraso6: escenario(0, 0, 6) },
        fuente: `motor del dossier ${p.revision} portado sin cambios (dossier-finanzas.mjs) + reparto y comisiones de space.med (puente-finanzas.mjs, configuración vigente de la operación)`,
        evidencia: 'simulado', prelacion: 'El préstamo de obra (OBR) cobra antes que el capital (CAP).', nota: AVISO_LEGAL };
    }
  },
  {
    name: 'simular_modelo', alcance: 'lectura', title: 'Simular un modelo de Labs',
    description: 'Proyecta un modelo de negocio derivado de Labs (club-alquiler, hipoteca, opcion-compra, valor, circular) con el motor financiero de space.med y los parámetros que indiques (los que faltan, por defecto). No crea nada.',
    inputSchema: { type: 'object', required: ['tipo'], additionalProperties: false, properties: { tipo: { type: 'string', enum: Object.keys(BASES) }, parametros: { type: 'object', description: 'Parámetros del modelo (ver límites en la respuesta)' } } },
    annotations: { readOnlyHint: true, openWorldHint: false },
    ejecutar(_c, { tipo, parametros = {} }) {
      const par = parametrosModelo(tipo, parametros);
      const pr = proyectar({ tipo, parametros: par });
      return { tipo, modelo: MODELOS[tipo].nombre, parametros: par, limites: Object.fromEntries(Object.entries(MODELOS[tipo].param).map(([k, [a, b, u]]) => [k, { min: a, max: b, unidad: u }])),
        objetivo: R2(pr.objetivo), tirPct: P(pr.tir), indicadores: claveLegible(pr.clave), riesgos: MODELOS[tipo].riesgos, marco: MODELOS[tipo].marco.map(([t, e]) => ({ texto: t, evidencia: e })),
        fuente: 'motor financiero de space.med (public/comun/finanzas.mjs)', evidencia: 'concepto', nota: AVISO_LEGAL };
    }
  },
  {
    name: 'proponer_modelo', alcance: 'propuestas', title: 'Proponer un vehículo a Labs',
    description: 'Propone un vehículo de Labs sobre una o varias promociones. Queda «propuesto» en la cola de la dirección, que lo aprueba o lo rechaza (la IA propone, una persona aprueba). No compromete dinero.',
    inputSchema: { type: 'object', required: ['tipo', 'nombre', 'promociones'], additionalProperties: false, properties: {
      tipo: { type: 'string', enum: Object.keys(BASES) }, nombre: { type: 'string', minLength: 4, maxLength: 80 }, lema: { type: 'string', maxLength: 200 },
      promociones: { type: 'array', items: { type: 'string' }, minItems: 1, description: 'Ids de promoción (p. ej. BELLAVISTA)' }, parametros: { type: 'object' } } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    ejecutar({ soc, x, t }, { tipo, nombre, lema = '', promociones, parametros = {} }) {
      parametrosModelo(tipo, parametros);
      const v = proponer(soc, { id: x.id, rol: 'inversor', nombre: `${x.nombre} (vía agente «${t.nombre}»)` }, { tipo, nombre, lema, promos: promociones, parametros });
      const prop = soc.E.propuestas.find((y) => y.tipo === 'derivado' && y.ref === v.id);
      return { vehiculo: v.id, nombre: v.nombre, estado: v.estado, objetivo: E2(v.objetivo), propuesta: prop?.id, siguientePaso: 'La dirección de space.med revisa la propuesta y decide si la abre a compromisos (beta, no vinculantes).' };
    }
  },
  {
    name: 'indicar_interes', alcance: 'propuestas', title: 'Indicar interés en una operación real',
    description: 'Prepara una indicación de interés NO VINCULANTE en Bellavista o Badia Blava. No se registra hasta que el inversor la confirma en la app (el agente nunca actúa en su nombre). No pide ni recibe fondos.',
    inputSchema: { type: 'object', required: ['operacion', 'importe'], additionalProperties: false, properties: {
      operacion: { type: 'string', enum: ['BELLAVISTA', 'BADIA-BLAVA'] }, tramo: { type: 'string', enum: ['CAP', 'OBR', 'COMPLETA'] }, importe: { type: 'number', minimum: 1000, description: 'Euros' }, nota: { type: 'string', maxLength: 300 } } },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    ejecutar({ soc, x, t }, { operacion, tramo = 'CAP', importe, nota = '' }) {
      const p = opReal(soc, operacion);
      if (x.kyc?.estado !== 'verificado') fallo(403, 'El inversor necesita el KYC verificado');
      if (!['CAP', 'OBR', 'COMPLETA'].includes(tramo)) fallo(400, 'Tramo: CAP, OBR o COMPLETA');
      const imp = Number(importe); if (!(imp >= 1000)) fallo(400, 'Indica al menos 1.000 €');
      const s = crearSolicitud(soc, t, { tipo: 'interes', datos: { op: p.id, tramo, importe: imp, nota: String(nota).slice(0, 300) },
        resumen: `Indicar interés no vinculante de ${imp.toLocaleString('es-ES')} € en ${p.nombre} (${tramo}).` });
      return { solicitud: s.id, estado: 'pendiente de tu confirmación en la app', registrado: false, siguientePaso: 'El inversor la confirma (o la rechaza) en la app de space.med; hasta entonces no consta ningún interés.' };
    }
  },
  {
    name: 'alertas', alcance: 'lectura', title: 'Mis avisos (precio, hitos y novedades)',
    description: 'Lista, crea o borra avisos del inversor: «precio» (oferta del secundario de un tramo por debajo/encima de un % del nominal), «hito» (un hito del tramo queda aprobado) y «novedad». Crear y borrar requiere el alcance «propuestas». También muestra las solicitudes del agente pendientes de confirmar.',
    inputSchema: { type: 'object', additionalProperties: false, properties: {
      accion: { type: 'string', enum: ['listar', 'crear', 'borrar'] }, tipo: { type: 'string', enum: Object.keys(TIPOS_AVISO) }, ref: { type: 'string', description: 'Id del tramo (precio/hito), p. ej. BELLAVISTA-CAP' },
      condicion: { type: 'string', enum: ['por-debajo', 'por-encima'] }, umbral: { type: 'number', minimum: 50, maximum: 150, description: '% del nominal' }, id: { type: 'string', description: 'Aviso a borrar' } } },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    ejecutar({ soc, x, t }, { accion = 'listar', tipo, ref, condicion, umbral, id } = {}) {
      if (accion !== 'listar' && !t.alcances.includes('propuestas')) fallo(403, 'Crear o borrar avisos requiere el alcance «propuestas»');
      if (accion === 'crear') return { aviso: crearAviso(soc, x.id, { tipo, ref, condicion, umbral, origen: 'agente', agente: t.id }) };
      if (accion === 'borrar') return { aviso: borrarAviso(soc, x.id, id) };
      return { avisos: listarAvisos(soc, x.id), tipos: TIPOS_AVISO, solicitudesPendientes: solicitudesDe(soc, x.id).filter((s) => s.estado === 'pendiente') };
    }
  }
];
export const porNombre = new Map(HERRAMIENTAS.map((h) => [h.name, h]));
export const listaPublica = (alcances) => HERRAMIENTAS.filter((h) => alcances.includes(h.alcance)).map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations }));
