// ÁMBITOS DE ESTUDIO del laboratorio (v2, 3-dic-2026): qué territorio estudian los agentes y cómo reparten el esfuerzo.
//
//   ámbito ─ nivel: isla (el programa original de Mallorca) · municipio · provincia · comunidad · nacional
//     └─ zonas desplegadas poco a poco (capitales primero; luego municipios de la lista oficial de Catastro)
//          └─ bloques de la cadena espacial (parcelas de Catastro) → islas de la evolutiva → proyectos
//
// · Encargar un ámbito lo hace una persona (laboratorio o consola) o un agente por MCP: es solo ESTUDIO (consultas a
//   Catastro con tope diario), no compromete dinero ni sale del laboratorio. Las ampliaciones que sugiere Mar (mercado)
//   entran «propuestas» y las activa una persona.
// · Cada zona nueva recibe una parcela TIPO simulada (no existe) para que la evolutiva estime su economía antes de gastar
//   consultas; las parcelas reales de Catastro la sustituyen en su isla en cuanto aparecen.
// · Reparto de las consultas: muestreo de THOMPSON (bandido multibrazo). Cada zona es un brazo con Beta(1 + solares,
//   1 + consultas sin solar), multiplicado por la prioridad del ámbito y por el potencial económico de su isla. Así Ona
//   explora lo prometedor sin abandonar lo que aún no conoce.
import { ahora, fallo } from '../util.mjs';
import { ZONAS, ZONAS_BASE, registrarZona, zona as zonaDe } from './simulador.mjs';
import { CCAA, PROVINCIAS, ccaa, provincia, resolverLocal, referenciaPrecio, referenciaObra, FUENTE_CAPITALES, normalizar } from './territorio.mjs';

const MAX_ZONAS = { isla: 6, municipio: 1, provincia: 10, comunidad: 14, nacional: 20 };
const PRIORIDAD = [1, 2, 3, 4, 5];

/** estado inicial / migración: el programa de Mallorca pasa a ser el primer ámbito */
export function migrarAmbitos(lab) {
  const E = lab.E;
  E.zonas ??= []; E.frentes ??= {}; E.referencias ??= []; E.contadores.ambito ??= 0;
  for (const z of E.zonas) {
    // sin coste o con una base (no fijada por una persona): se recalcula con la regla vigente (grandes capitales 1.650 €/m², resto 1.200)
    if (z.obraM2 == null || !String(z.fuenteObra || '').includes('(fijada por')) { const o = referenciaObra({ provincia: z.provincia, ccaa: z.ccaa, lat: z.lat, lon: z.lon }, E.referencias); Object.assign(z, { obraM2: o.obraM2, evidenciaObra: o.evidencia, fuenteObra: o.fuente }); }
    registrarZona(z);
  }
  if (!E.ambitos) {
    E.ambitos = [{ id: 'A-' + String(++E.contadores.ambito).padStart(4, '0'), nivel: 'isla', nombre: 'Mallorca · programa OADAC', codigo: '07', provincia: '07', ccaa: '04', estado: 'activo', prioridad: 3,
      por: 'programa original', origen: 'dossier OADAC R04 (6 zonas de trabajo)', motivo: 'Programa con el que nació el laboratorio', ts: ahora(), zonas: [...ZONAS_BASE], pendientes: [], provinciasPorListar: [], maxZonas: 6 }];
    // el historial de consultas alimenta al bandido desde el primer turno
    for (const c of E.consultas || []) { const f = (E.frentes[c.zona] ??= { consultas: 0, parcelas: 0, solares: 0 }); f.consultas++; f.parcelas += c.parcelas || 0; }
    for (const t of E.terrenos) if (t.evidencia === 'documentado') (E.frentes[t.zona] ??= { consultas: 0, parcelas: 0, solares: 0 }).solares++;
  }
}

export const ambitosActivos = (lab) => lab.E.ambitos.filter((a) => a.estado === 'activo');
/** zonas que estudian ahora los agentes (las de ámbitos activos) */
export function zonasActivas(lab) { return new Set(ambitosActivos(lab).flatMap((a) => a.zonas)); }
/** peso de cada zona para la evolutiva y para el bandido: la prioridad de su ámbito (el mayor si está en varios) */
export function pesos(lab) {
  const p = {};
  for (const a of ambitosActivos(lab)) for (const z of a.zonas) p[z] = Math.max(p[z] || 0, a.prioridad);
  return p;
}

/** crea una zona desplegada (y su parcela tipo simulada en la cadena) */
function crearZona(lab, amb, d) {
  const E = lab.E;
  if (ZONAS.some((z) => z.id === d.id)) { if (!amb.zonas.includes(d.id)) amb.zonas.push(d.id); return zonaDe(d.id); }
  const ref = referenciaPrecio({ provincia: d.provincia, ccaa: d.ccaa }, E.referencias), ob = referenciaObra({ provincia: d.provincia, ccaa: d.ccaa, lat: d.lat, lon: d.lon }, E.referencias);
  const c = ccaa(d.ccaa), p = provincia(d.provincia);
  const z = { id: d.id, nombre: d.nombre, lat: d.lat, lon: d.lon, radio: d.radio, ventaM2: ref.ventaM2, sueloM2: ref.sueloM2, fuente: ref.fuente, evidencia: ref.evidencia,
    obraM2: ob.obraM2, evidenciaObra: ob.evidencia, fuenteObra: ob.fuente,
    provincia: d.provincia, ccaa: d.ccaa, ine: d.ine || null, isla: !!c?.isla, foral: !p?.catastro, ambito: amb.id, ubicacion: d.fuente, creada: ahora() };
  registrarZona(z); E.zonas.push(z); amb.zonas.push(z.id);
  lab.anotar('zona.desplegada', { actor: lab.actor('ona'), objeto: z.id, datos: { ambito: amb.id, nombre: z.nombre, lat: z.lat, lon: z.lon, radio: z.radio, ventaM2: z.ventaM2, sueloM2: z.sueloM2, evidenciaPrecio: z.evidencia, fuenteUbicacion: d.fuente } });
  // parcela tipo HIPOTÉTICA: la evolutiva estudia la zona; la oferta se asocia después a una parcela real (Catastro o anuncio)
  if (lab.parcelasTipo && !z.foral) lab.parcelaTipo(z);
  lab.actividad('ona', `Despliego la zona ${z.nombre} (${amb.nombre}): radio ${z.radio} m, referencia ${z.ventaM2} €/m² venta (${z.evidencia}), ${z.sueloM2} €/m² suelo y obra ${z.obraM2} €/m² (${z.evidenciaObra})${z.foral ? ' · catastro foral: no puedo consultar solares aquí' : ''}`, { a: 'mar', tipo: 'ambito' });
  return z;
}

const capitalComo = (p) => ({ tipo: 'capital', id: 'c-' + p.codigo, nombre: `${p.capital} (capital de ${p.nombre})`, lat: p.lat, lon: p.lon, radio: 2500, provincia: p.codigo, ccaa: p.ccaa, fuente: FUENTE_CAPITALES });

/** baraja determinista (para que dos arranques desplieguen igual) */
function barajar(lista, r) { const a = lista.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/**
 * Encarga un ámbito de estudio. texto: «Sóller», «Girona», «Comunitat Valenciana», «España»… nivel opcional.
 * quien = { actor (para el libro), nombre } · estado: 'activo' (persona o MCP) | 'propuesto' (sugerencia de un agente)
 */
export async function encargar(lab, { texto, nivel = null, prioridad = 3, motivo = '', objetivo = null }, quien, { estado = 'activo', origen = 'persona' } = {}) {
  objetivo = objetivo == null || objetivo === '' ? null : Math.round(+objetivo);
  if (objetivo != null && !(objetivo >= 1 && objetivo <= 50)) fallo(400, 'El objetivo es de 1 a 50 proyectos aprobados');
  const E = lab.E;
  texto = String(texto || '').trim().slice(0, 80); if (!texto) fallo(400, 'Indica qué estudiar: un municipio, una provincia, una comunidad o «España»');
  if (nivel && !['zona', 'municipio', 'provincia', 'comunidad', 'nacional'].includes(nivel)) fallo(400, 'Nivel no válido (municipio, provincia, comunidad o nacional)');
  prioridad = PRIORIDAD.includes(+prioridad) ? +prioridad : 3;
  let r = ['zona', 'municipio'].includes(nivel) ? [] : resolverLocal(texto, nivel);
  if (!nivel && r.length > 1) r = [r.find((x) => x.nivel === 'comunidad') || r[0]];
  let geo = null;
  if (!r.length) {
    try { geo = await lab.geo.municipio(texto); } catch (e) { fallo(502, `No puedo localizar «${texto}»: CartoCiudad no responde (${e.message})`); }
    if (!geo) fallo(404, `No encuentro «${texto}» ni como comunidad, provincia o municipio`);
  }
  const res = geo ? { nivel: 'municipio', codigo: geo.ine, nombre: geo.nombre } : r[0];
  const ya = E.ambitos.find((a) => a.nivel === res.nivel && a.codigo === res.codigo && a.estado !== 'cerrado');
  if (ya) {
    if (estado === 'activo' && ya.estado !== 'activo') { ya.estado = 'activo'; ya.prioridad = Math.max(ya.prioridad, prioridad); lab.anotar('ambito.activado', { actor: quien.actor, objeto: ya.id, datos: { prioridad: ya.prioridad } }); }
    if (objetivo) { ya.objetivo = { aprobados: objetivo, ts: ahora(), por: quien.nombre }; ya.prioridad = Math.max(ya.prioridad, prioridad); lab.anotar('ambito.objetivo', { actor: quien.actor, objeto: ya.id, datos: { aprobados: objetivo } }); }
    return { ambito: ya, existente: true };
  }
  const a = { id: 'A-' + String(++E.contadores.ambito).padStart(4, '0'), nivel: res.nivel, nombre: res.nombre, codigo: res.codigo, provincia: null, ccaa: null, estado, prioridad,
    por: quien.nombre, origen, motivo: String(motivo || '').slice(0, 300), ts: ahora(), zonas: [], pendientes: [], provinciasPorListar: [], maxZonas: MAX_ZONAS[res.nivel],
    objetivo: objetivo ? { aprobados: objetivo, ts: ahora(), por: quien.nombre } : null };
  E.ambitos.push(a);
  if (res.nivel === 'municipio') {
    a.provincia = geo.provincia; a.ccaa = geo.ccaa; a.pendientes.push({ tipo: 'municipio', id: 'm-' + geo.ine, nombre: geo.nucleo || geo.nombre, lat: geo.lat, lon: geo.lon, radio: geo.radio, provincia: geo.provincia, ccaa: geo.ccaa, ine: geo.ine, fuente: geo.fuente });
    // los demás núcleos del municipio (urbanizaciones, pedanías): más suelo donde buscar
    try { for (const n of (await lab.geo.nucleos(texto, geo.ine)).filter((x) => normalizar(x.nombre) !== normalizar(geo.nucleo || geo.nombre)).slice(0, 4)) a.pendientes.push({ tipo: 'nucleo', id: `m-${geo.ine}-${n.id}`, cartoId: n.id, nombre: n.nombre, provincia: geo.provincia, ccaa: geo.ccaa, ine: geo.ine, c: n.c }); } catch {}
    a.maxZonas = a.pendientes.length;
  }
  else if (res.nivel === 'provincia') { const p = provincia(res.codigo); a.provincia = p.codigo; a.ccaa = p.ccaa; a.pendientes.push(capitalComo(p)); a.provinciasPorListar = [p.codigo]; }
  else if (res.nivel === 'comunidad') { a.ccaa = res.codigo; const ps = PROVINCIAS.filter((p) => p.ccaa === res.codigo); a.pendientes.push(...ps.map(capitalComo)); a.provinciasPorListar = ps.filter((p) => p.catastro).map((p) => p.codigo); }
  else if (res.nivel === 'nacional') { a.pendientes.push(...barajar(PROVINCIAS.filter((p) => p.catastro), lab.r).map(capitalComo)); }
  lab.anotar(estado === 'activo' ? 'ambito.encargado' : 'ambito.propuesto', { actor: quien.actor, objeto: a.id, datos: { nivel: a.nivel, nombre: a.nombre, codigo: a.codigo, prioridad, motivo: a.motivo || null, origen, objetivo } });
  lab.actividad(quien.actor?.id?.startsWith?.('ext-') ? quien.actor.id : 'mar', estado === 'activo'
    ? `${quien.nombre} encarga estudiar ${a.nivel === 'nacional' ? 'todo el país' : `${a.nivel} ${a.nombre}`} (prioridad ${prioridad}${objetivo ? `, objetivo: hasta ${objetivo} proyectos aprobados` : ''}). Lo despliego por zonas: ${a.pendientes.length} por desplegar${a.provinciasPorListar.length ? ` y los municipios de ${a.provinciasPorListar.length} provincia${a.provinciasPorListar.length > 1 ? 's' : ''}` : ''}.`
    : `Propongo estudiar ${a.nivel} ${a.nombre}: ${a.motivo}. Espera a que una persona lo active.`, { a: 'ona', tipo: 'ambito' });
  if (estado === 'activo') await desplegar(lab, a);
  return { ambito: a, existente: false };
}

/** despliega UNA zona más de un ámbito (si le quedan y no ha llegado a su tope) */
export async function desplegar(lab, a) {
  if (a.estado !== 'activo' || a.zonas.length >= a.maxZonas) return null;
  if (!a.pendientes.length && a.provinciasPorListar.length) {
    // lista oficial de municipios de la provincia más prometedora (por los solares y la economía de su capital)
    const fr = lab.E.frentes, isla = (z) => lab.evo?.islas?.get?.(z)?.poblacion?.[0]?.aptitud ?? -1;
    const orden = a.provinciasPorListar.slice().sort((x, y) => (isla('c-' + y) + (fr['c-' + y]?.solares || 0) * 0.02) - (isla('c-' + x) + (fr['c-' + x]?.solares || 0) * 0.02));
    const pc = orden[0]; a.provinciasPorListar = a.provinciasPorListar.filter((x) => x !== pc);
    try {
      const lista = (await lab.geo.municipiosCatastro(pc)).filter((m) => !a.zonas.includes('m-' + m.ine) && normalizar(m.nombre) !== normalizar(provincia(pc).capital));
      a.pendientes.push(...barajar(lista, lab.r).slice(0, 40).map((m) => ({ tipo: 'municipio-catastro', id: 'm-' + m.ine, nombre: m.nombre, ine: m.ine, provincia: pc, ccaa: provincia(pc).ccaa })));
      lab.actividad('ona', `Catastro me da ${lista.length} municipios de ${provincia(pc).nombre}: dejo 40 en cola para desplegar poco a poco.`, { tipo: 'ambito' });
    } catch (e) { lab.actividad('ona', `No consigo la lista de municipios de ${provincia(pc).nombre} (${e.message}); lo intentaré más tarde.`, { tipo: 'error' }); a.provinciasPorListar.push(pc); return null; }
  }
  const d = a.pendientes.shift(); if (!d) return null;
  if (d.tipo === 'nucleo') {
    try { const g = await lab.geo.poblacion(d.cartoId, d.c || {}); if (!g) return null; return crearZona(lab, a, { id: d.id, nombre: g.nucleo || d.nombre, lat: g.lat, lon: g.lon, radio: g.radio, provincia: d.provincia, ccaa: d.ccaa, ine: d.ine, fuente: g.fuente }); }
    catch (e) { a.pendientes.push(d); lab.actividad('ona', `CartoCiudad no responde (${e.message}); vuelvo a intentarlo más tarde.`, { tipo: 'error' }); return null; }
  }
  if (d.tipo === 'municipio-catastro') {
    try {
      const g = await lab.geo.municipioPorCodigo(d.ine, d.nombre);
      if (!g) { lab.actividad('ona', `CartoCiudad no da el núcleo de ${d.nombre}; lo salto.`, { tipo: 'ambito' }); return null; }
      return crearZona(lab, a, { id: d.id, nombre: `${g.nucleo || g.nombre}`, lat: g.lat, lon: g.lon, radio: g.radio, provincia: d.provincia, ccaa: d.ccaa, ine: d.ine, fuente: g.fuente });
    } catch (e) { a.pendientes.push(d); lab.actividad('ona', `CartoCiudad no responde (${e.message}); vuelvo a intentarlo más tarde.`, { tipo: 'error' }); return null; }
  }
  return crearZona(lab, a, d);
}

/** un turno de despliegue: una zona por ámbito activo, empezando por el de más prioridad */
export async function turnoDespliegue(lab) {
  const hechos = [];
  for (const a of ambitosActivos(lab).sort((x, y) => y.prioridad - x.prioridad)) { const z = await desplegar(lab, a); if (z) hechos.push(z.id); }
  return hechos;
}

/** proyectos APROBADOS (comité + consejo, definitiva o condicionada) en las zonas de un ámbito */
export function aprobadosDe(lab, a) {
  const zs = new Set(a.zonas);
  return lab.E.proyectos.filter((p) => zs.has(p.genoma.zona) && ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) && p.terreno.evidencia !== 'simulado' && !lab.retirada?.(p.genoma.terreno) && (!p.consejo || p.consejo.veredicto !== 'rechazo') && Date.parse(p.creado) >= Date.parse(a.objetivo?.ts || a.ts));
}
/** ámbito en FOCO: el activo de más prioridad con un objetivo de aprobados sin cumplir */
export function foco(lab) {
  return ambitosActivos(lab).filter((a) => a.objetivo && !a.objetivo.cumplido).sort((x, y) => y.prioridad - x.prioridad)[0] || null;
}
/** comprueba el objetivo del foco: si se cumple, queda en el libro y los agentes vuelven al reparto normal */
export function revisarObjetivo(lab, a) {
  if (!a?.objetivo || a.objetivo.cumplido) return null;
  const n = aprobadosDe(lab, a).length; a.objetivo.progreso = n;
  if (n >= a.objetivo.aprobados) {
    a.objetivo.cumplido = ahora();
    lab.anotar('ambito.objetivo.cumplido', { actor: lab.actor('vera'), objeto: a.id, datos: { aprobados: n, objetivo: a.objetivo.aprobados } });
    lab.actividad('vera', `Objetivo cumplido en ${a.nombre}: ${n} proyectos aprobados por el comité y el consejo. Vuelvo al reparto normal entre ámbitos.`, { a: 'mar', tipo: 'ambito' });
  }
  return n;
}

/** muestreo de Thompson: ¿dónde consulta Ona ahora? (solo zonas con catastro de la DGC; soloZonas restringe al foco) */
export function elegirZona(lab, { soloZonas = null } = {}) {
  const P = pesos(lab), r = lab.r;
  const beta = (a, b) => { const x = gamma(r, a), y = gamma(r, b); return x / (x + y); };
  let mejor = null, mejorV = -1;
  for (const [id, prio] of Object.entries(P)) {
    if (soloZonas && !soloZonas.includes(id)) continue;
    const z = zonaDe(id); if (z.id !== id || z.foral) continue;
    const f = lab.E.frentes[id] || { consultas: 0, solares: 0 };
    const potencial = lab.evo?.islas?.get?.(id)?.poblacion?.[0]?.aptitud;
    // demanda: ofertas aprobadas sobre parcela tipo que esperan su parcela real en esta zona
    const v = beta(1 + f.solares, 1 + Math.max(0, f.consultas - f.solares)) * prio * (1 + Math.max(-0.5, Math.min(1, (potencial ?? 0) * 4))) * (1 + Math.min(2, (lab.E.demanda?.[id] || 0) * 0.25));
    if (v > mejorV) { mejorV = v; mejor = id; }
  }
  return mejor;
}
// Gamma(k, 1) por Marsaglia–Tsang (k ≥ 1; para k < 1 se usa el truco de la potencia)
function gamma(r, k) {
  if (k < 1) return gamma(r, k + 1) * Math.pow(r(), 1 / k);
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { const u1 = r() || 1e-12, u2 = r(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
}

/** registra el resultado de una consulta de Ona en el frente de la zona */
export function anotarConsulta(lab, zid, { parcelas = 0, solares = 0 } = {}) {
  const f = (lab.E.frentes[zid] ??= { consultas: 0, parcelas: 0, solares: 0 });
  f.consultas++; f.parcelas += parcelas; f.solares += solares; f.ultima = ahora();
}

/** cambia estado o prioridad de un ámbito (lo decide una persona) */
export function cambiar(lab, id, { estado, prioridad }, persona) {
  const a = lab.E.ambitos.find((x) => x.id === id); if (!a) fallo(404, 'Ámbito no encontrado');
  if (estado && !['activo', 'pausado', 'cerrado'].includes(estado)) fallo(400, 'Estado no válido (activo, pausado o cerrado)');
  if (prioridad != null && !PRIORIDAD.includes(+prioridad)) fallo(400, 'Prioridad de 1 a 5');
  const antes = { estado: a.estado, prioridad: a.prioridad };
  if (estado) a.estado = estado; if (prioridad != null) a.prioridad = +prioridad;
  lab.anotar('ambito.cambio', { actor: persona, objeto: a.id, datos: { antes, despues: { estado: a.estado, prioridad: a.prioridad } } });
  lab.actividad('mar', `${persona.nombre}: ${a.nombre} pasa a ${a.estado}${prioridad != null ? `, prioridad ${a.prioridad}` : ''}`, { tipo: 'ambito' });
  return a;
}

/**
 * Una persona fija una referencia de precios con su fuente para una provincia o comunidad (evidencia «validar» por
 * defecto). Actualiza las zonas desplegadas de ese territorio (no toca las del programa original, que vienen del dossier).
 */
export function fijarReferencia(lab, { nivel, codigo, texto, ventaM2, sueloM2, obraM2, fuente, evidencia = 'validar' }, persona) {
  if (!codigo && texto) { const r = resolverLocal(texto, nivel); if (!r.length) fallo(404, `No encuentro la ${nivel || 'provincia o comunidad'} «${texto}»`); ({ nivel, codigo } = r[0]); }
  if (!['provincia', 'comunidad'].includes(nivel)) fallo(400, 'La referencia se fija por provincia o por comunidad');
  if ((nivel === 'provincia' && !provincia(codigo)) || (nivel === 'comunidad' && !ccaa(codigo))) fallo(404, 'Territorio no encontrado');
  const conPrecio = ventaM2 != null && ventaM2 !== '' , conObra = obraM2 != null && obraM2 !== '';
  if (!conPrecio && !conObra) fallo(400, 'Indica la venta y el suelo (€/m²), el coste de obra (€/m²) o ambos');
  if (conPrecio) { ventaM2 = +ventaM2; sueloM2 = +sueloM2; if (!(ventaM2 >= 500 && ventaM2 <= 20000)) fallo(400, 'Venta entre 500 y 20.000 €/m²'); if (!(sueloM2 >= 10 && sueloM2 <= 5000)) fallo(400, 'Suelo entre 10 y 5.000 €/m²'); }
  else { ventaM2 = null; sueloM2 = null; }
  if (conObra) { obraM2 = +obraM2; if (!(obraM2 >= 600 && obraM2 <= 6000)) fallo(400, 'Obra entre 600 y 6.000 €/m² (casa de referencia Natura, 203 m²)'); } else obraM2 = null;
  fuente = String(fuente || '').trim(); if (fuente.length < 8) fallo(400, 'Hace falta la fuente (tasación, estadística oficial con trimestre, API…)');
  if (!['validar', 'documentado'].includes(evidencia)) fallo(400, 'Evidencia: validar o documentado');
  const ref = { nivel, codigo, nombre: nivel === 'provincia' ? provincia(codigo).nombre : ccaa(codigo).nombre, ventaM2, sueloM2, obraM2, fuente: fuente.slice(0, 300), fuenteObra: obraM2 ? fuente.slice(0, 300) : null, evidencia, por: persona.nombre, ts: ahora() };
  lab.E.referencias.push(ref);
  const tocadas = [];
  for (const z of lab.E.zonas) {
    if (ZONAS_BASE.has(z.id)) continue;
    if ((nivel === 'provincia' && z.provincia === codigo) || (nivel === 'comunidad' && z.ccaa === codigo)) {
      if (ventaM2) { const p = referenciaPrecio({ provincia: z.provincia, ccaa: z.ccaa }, lab.E.referencias.filter((r) => r.ventaM2)); Object.assign(z, { ventaM2: p.ventaM2, sueloM2: p.sueloM2, evidencia: p.evidencia, fuente: p.fuente }); }
      if (obraM2) { const o = referenciaObra({ provincia: z.provincia, ccaa: z.ccaa, lat: z.lat, lon: z.lon }, lab.E.referencias); Object.assign(z, { obraM2: o.obraM2, evidenciaObra: o.evidencia, fuenteObra: o.fuente }); }
      registrarZona(z); tocadas.push(z.id);
    }
  }
  lab.anotar('referencia.precio', { actor: persona, objeto: `${nivel}:${codigo}`, datos: { ventaM2, sueloM2, obraM2, fuente: ref.fuente, evidencia, zonas: tocadas } });
  lab.actividad(obraM2 && !ventaM2 ? 'nil' : 'mar', `${persona.nombre} fija la referencia de ${ref.nombre}: ${[ventaM2 ? `${ventaM2} €/m² venta y ${sueloM2} €/m² suelo` : null, obraM2 ? `obra ${obraM2} €/m²` : null].filter(Boolean).join(' · ')} (${evidencia}; ${ref.fuente}). Actualizo ${tocadas.length} zona${tocadas.length === 1 ? '' : 's'}; las parcelas ya registradas conservan su precio en la cadena.`, { tipo: 'ambito' });
  return { referencia: ref, zonas: tocadas };
}

/**
 * Mar (mercado) revisa los frentes: si una zona de un ámbito amplio (comunidad o nacional) da buenos números y su provincia
 * aún no se estudia a fondo, PROPONE un ámbito provincial (lo activa una persona). Devuelve la sugerencia o null.
 */
export async function sugerirAmpliacion(lab) {
  const amplios = ambitosActivos(lab).filter((a) => ['comunidad', 'nacional'].includes(a.nivel));
  const candidatas = [];
  for (const a of amplios) for (const zid of a.zonas) {
    const e = lab.evo?.islas?.get?.(zid), m = e?.poblacion?.[0]; const z = zonaDe(zid);
    if (!m || z.id !== zid || !z.provincia) continue;
    if (lab.E.ambitos.some((x) => x.nivel === 'provincia' && x.codigo === z.provincia && x.estado !== 'cerrado')) continue;
    if (m.mc?.anual >= 0.1 && m.mc?.probPerdida <= 0.08) candidatas.push({ z, m });
  }
  if (!candidatas.length) return null;
  candidatas.sort((x, y) => y.m.aptitud - x.m.aptitud);
  const { z, m } = candidatas[0], p = provincia(z.provincia);
  const r = await encargar(lab, { texto: p.nombre.split('/')[0], nivel: 'provincia', prioridad: 3,
    motivo: `en ${z.nombre} la evolutiva encuentra ${(m.mc.anual * 100).toFixed(1)} % anual simulado con P(pérdida) ${(m.mc.probPerdida * 100).toFixed(1)} % (precio ${z.evidencia}); merece estudiar el resto de la provincia` },
    { actor: lab.actor('mar'), nombre: 'Mar · mercado e inversión' }, { estado: 'propuesto', origen: 'sugerencia de Mar' });
  return r.existente ? null : r.ambito;
}

/** resumen para la interfaz y el MCP */
export function resumenAmbitos(lab) {
  return lab.E.ambitos.map((a) => {
    const zs = a.zonas.map((id) => { const z = zonaDe(id); const f = lab.E.frentes[id] || { consultas: 0, parcelas: 0, solares: 0 }; const m = lab.evo?.islas?.get?.(id)?.poblacion?.[0];
      return { id, nombre: z.id === id ? z.nombre : id, evidenciaPrecio: z.evidencia, ventaM2: z.ventaM2, sueloM2: z.sueloM2, evidenciaSuelo: z.evidenciaSuelo || 'concepto', fuenteSuelo: z.fuenteSuelo || null, anunciosSuelo: z.suelo?.anuncios || 0, obraM2: z.obraM2, evidenciaObra: z.evidenciaObra, fuenteObra: z.fuenteObra, foral: !!z.foral, ...f, mejor: m ? { anual: m.mc?.anual, probPerdida: m.mc?.probPerdida, aptitud: m.aptitud, modelo: m.modelo.nombre } : null }; });
    return { id: a.id, nivel: a.nivel, nombre: a.nombre, estado: a.estado, prioridad: a.prioridad, por: a.por, origen: a.origen, motivo: a.motivo, ts: a.ts, maxZonas: a.maxZonas,
      objetivo: a.objetivo ? { ...a.objetivo, progreso: aprobadosDe(lab, a).length } : null,
      pendientes: a.pendientes.length, provinciasPorListar: a.provinciasPorListar.length, zonas: zs,
      totales: { consultas: zs.reduce((s, z) => s + z.consultas, 0), solares: zs.reduce((s, z) => s + z.solares, 0), mejorAnual: Math.max(-1, ...zs.map((z) => z.mejor?.anual ?? -1)) } };
  });
}
export { CCAA, PROVINCIAS };
