// LABORATORIO DE IAs de space.med (beta aislada): la «Cueva de agentes».
//
// Plataforma gemela AISLADA: estado, libro (SHA-256 + Ed25519 + Merkle) y secretos propios en datos/laboratorio/. Nada de lo
// que pasa aquí toca inversores, posiciones ni dinero de la plataforma real. Para que algo salga, una persona de la dirección
// lo eleva y otra decisión humana lo aprueba (cola de propuestas de la consola).
//
// Ciclo: buscar terreno (Catastro) → cadena espacial (bloque con geohash) → evolución + cribado por la red + verificación
// Monte Carlo → proponer → simular (Monte Carlo completo) → debatir (7 agentes) → auditar → comité → campaña (simulada).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Libro } from '../libro.mjs';
import { escribirAtomico, sha256, canon, azar, ahora, fallo } from '../util.mjs';
import { codificar, decodificar } from './geohash.mjs';
import { Red, Conjunto, spearman } from './red.mjs';
import { ZONAS, zona, montecarlo, rasgos, objetivos, desdeObjetivos, ampliarRasgos, entradaDossier, NOMBRES_RASGOS, NOMBRES_OBJETIVOS } from './simulador.mjs';
import { calculate } from '../../public/comun/promocion-finanzas.mjs';
import { Archipielago, genomaAleatorio, mutar, completar, cabe, optimizarModelo, URBANISMO } from './evolutivo.mjs';
import { Generador, idVisible } from './generador.mjs';
import { Catastro, FUENTE as FUENTE_CATASTRO } from './catastro.mjs';
import { Idealista } from './idealista.mjs';
import { CerebroClaude } from './cerebro-claude.mjs';
import * as Observatorio from './observatorio.mjs';
import { AGENTES_BASE, intervenirLocal, revisarCumplimiento, mensajesCampana, aprender, calibrar, pesoVoto, sanearRasgos, pct, eur, num } from './agentes.mjs';
import { Geografo } from './territorio.mjs';
import * as Ambitos from './ambitos.mjs';
import { analizar, decidirConsejo, CONSEJO, decidirComision, COMISION, UMBRAL_COMISION } from './analisis.mjs';

export const FORMATO = 'cueva-laboratorio/1';
/** versión interna del laboratorio: 2 = conjunto de redes, archipiélago, ámbitos, equipo ampliado y consejo (3-dic-2026) */
export const VERSION_LAB = 2;
export const ESTADOS = ['propuesto', 'simulado', 'en debate', 'auditado', 'en comisión', 'en consejo', 'aprobado', 'en campaña', 'campaña cerrada', 'rechazado', 'retirado'];
const ORDEN_DEBATE = ['vera', 'bru', 'roc', 'nil', 'ona', 'mar', 'neura', 'gil', 'lia', 'pau'];
const MOTOR_PROMOCIONES = 'n-viviendas'; // versión del motor con la que se propuso (3-dic-2026)
const VIVOS = ['propuesto', 'simulado', 'en debate', 'auditado', 'en comisión', 'en consejo'];
const SIS = { id: 'laboratorio', rol: 'sistema', nombre: 'Laboratorio (beta aislada)' };

export class Laboratorio {
  /**
   * dir: carpeta de datos del laboratorio · auto: arranca el bucle · intervalo: ms entre turnos · red: consultar Catastro
   * fetchFn: para pruebas (Catastro sin red) · real: { soc, libro } de la plataforma (solo para elevar, nunca para escribir)
   */
  constructor({ dir, auto = true, intervalo = 3500, catastro = true, fetchFn, presupuestoCatastro = 60, presupuestoFoco = 150, real = null, sdkClaude, parcelasTipo = true } = {}) {
    // parcelas tipo HIPOTÉTICAS para estudiar una zona; un proyecto sobre ellas no sale hasta asociarle una parcela real
    this.parcelasTipo = parcelasTipo;
    this.dir = dir; fs.mkdirSync(dir, { recursive: true });
    this.intervalo = intervalo; this.conCatastro = catastro; this.presupuestoCatastro = presupuestoCatastro; this.presupuestoFoco = presupuestoFoco; this.real = real;
    this.libro = new Libro(dir);
    this.secretos = this.#secretos();
    this.gen = new Generador(dir);
    this.catastro = new Catastro(dir, { fetchFn });
    this.idealista = new Idealista(this.secretos, { fetchFn });
    // CartoCiudad y la lista de municipios de Catastro: sin red en las pruebas (sin Catastro y sin fetch propio)
    this.geo = new Geografo(dir, { fetchFn: fetchFn ?? (catastro ? globalThis.fetch : null) });
    this.oyentes = new Set();
    this.E = this.#cargar();
    this.claude = new CerebroClaude(dir, this.E.claude, { sdk: sdkClaude });
    this.E.asignacionesAplicadas ??= [];
    this.r = azar(20261202 + this.E.turno);
    this.#migrar();
    this.#cargarRed();
    this.evo = new Archipielago({ semilla: 20261202 }).importar(this.E.evolucion);
    this.ocupado = { explorar: false, debate: false, despliegue: false };
    this.listo = this.gen.cargar().then(() => { this.#sembrar(); this.#reactivarTipo(); this.emitir({ tipo: 'estado' }); });
    if (auto) this.listo.then(() => this.arrancar());
  }

  // —— persistencia ——
  #secretos() {
    const f = path.join(this.dir, 'secretos.json');
    let s = {};
    try { s = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    if (!s.mcpToken) {
      s = { aviso: 'Secretos del laboratorio. No se comparten ni se suben a ningún repositorio.', mcpToken: 'lab_' + crypto.randomBytes(24).toString('hex'),
        anthropic: { apiKey: '', topeUsd: 2 }, idealista: { apiKey: '', secreto: '', propertyType: 'homes' }, ...s };
      escribirAtomico(f, JSON.stringify(s, null, 2));
    }
    return s;
  }
  #cargar() {
    try { const e = JSON.parse(fs.readFileSync(path.join(this.dir, 'estado.json'), 'utf8')); if (e.formato === FORMATO) return e; } catch {}
    return { formato: FORMATO, creado: ahora(), turno: 0, pausado: false, agentes: AGENTES_BASE.map((a) => ({ ...a, rasgos: { ...a.rasgos }, cerebro: 'local', estado: 'despertando', experiencia: 0, nivel: 1, acciones: 0 })),
      externos: [], terrenos: [], consultas: [], proyectos: [], campanas: [], actividad: [], interacciones: {}, elevaciones: [], redHistoria: [], dataset: { n: 0 },
      catastroDia: { fecha: null, n: 0 }, contadores: { terreno: 0, proyecto: 0, campana: 0, elevacion: 0 }, claude: {}, evolucion: null };
  }
  /** migraciones del estado (idempotentes; cada una queda en el libro una sola vez) */
  #migrar() {
    const E = this.E; E.migraciones ??= [];
    const hecha = (id) => E.migraciones.includes(id), marcar = (id, datos) => { E.migraciones.push(id); this.libro.asientos.length && this.anotar('laboratorio.migracion', { datos: { migracion: id, ...datos } }); };
    // equipo ampliado: Roc (CUEVA), Nil (procesos), Mar (mercado) y Gil (auditor crítico)
    const nuevos = AGENTES_BASE.filter((a) => !E.agentes.some((x) => x.id === a.id));
    for (const a of nuevos) E.agentes.push({ ...a, rasgos: { ...a.rasgos }, cerebro: 'local', estado: 'despertando', experiencia: 0, nivel: 1, acciones: 0 });
    if (nuevos.length && E.turno > 0) marcar('equipo-v2:' + nuevos.map((a) => a.id).join(','), { agentes: nuevos.map((a) => a.id) });
    // rasgos saturados de la v1 → mitad base, mitad aprendido (la v1 premiaba coincidir con la mayoría)
    if (!hecha('rasgos-v2')) { for (const a of E.agentes) sanearRasgos(a); if (E.turno > 0) marcar('rasgos-v2', { nota: 'rasgos acotados a 0,05–0,95 con reversión a la base; se premia acertar, no coincidir' }); else E.migraciones.push('rasgos-v2'); }
    for (const a of E.agentes) { a.reputacion ??= 0.5; a.calibracion ??= { votos: 0, aciertos: 0 }; }
    E.cribado ??= [];
    // al guardar en JSON, la elevación del proyecto y la de la lista se separan: se vuelven a enlazar (la de la lista manda)
    for (const p of E.proyectos) if (p.elevacion) { const e = E.elevaciones.find((x) => x.id === p.elevacion.id); if (e) p.elevacion = e; }
    Ambitos.migrarAmbitos(this);
    for (const [id, v] of Object.entries(E.zonasAjustadas || {})) { const z = ZONAS.find((x) => x.id === id); if (z) Object.assign(z, v); }
    for (const [id, m] of Object.entries(E.mercado || {})) this.#aplicarMercado(id, m);
    for (const [id, L] of Object.entries(E.cruces || {})) { const t = E.terrenos.find((x) => x.id === id); if (!t) continue; const malos = L.filter((c) => Math.abs(c.precio / t.precio - 1) > 0.25);
      if (malos.length) { E.cruces[id] = L.filter((c) => !malos.includes(c)); (E.crucesDescartados ??= []).push(...malos.map((c) => ({ ...c, deTerreno: id, motivo: 'precio muy distinto: no es la misma parcela' }))); } }
    for (const z of ZONAS) this.recalcularSuelo(z.id, { silencioso: true });
    for (const z of ZONAS) this.recalcularVenta(z.id, { silencioso: true });
  }

  /**
   * PRECIO DE MERCADO de una zona (Mar, 3-dic-2026). Criterio acordado con la dirección: lo ESCRITURADO (Notariado, puede estar
   * declarado por debajo) y la OFERTA de los portales (Fotocasa, Idealista citado en prensa; lleva margen de negociación) se
   * cruzan: mercado = media de ambos. Si la zona ya tiene un precio fiable (dossier), no se cambia: queda la comparación como aviso.
   * m = { escriturado: { valor, tipo, periodo, fuente, url }, oferta: [{ valor, periodo, fuente, url }], tasado?: [...], aplicar: bool, nota }
   */
  fijarMercado(zid, m, persona) {
    const z = ZONAS.find((x) => x.id === zid); if (!z) fallo(404, 'Zona no encontrada');
    const esc = m.escriturado, ofs = (m.oferta || []).filter((o) => o.valor > 0);
    if (!(esc?.valor > 0) && !ofs.length) fallo(400, 'Hace falta al menos el escriturado o una oferta, con su fuente');
    for (const x of [esc, ...ofs, ...(m.tasado || [])].filter(Boolean)) if (!x.fuente || !x.periodo) fallo(400, 'Cada cifra necesita fuente y periodo');
    const oferta = ofs.length ? Math.round(ofs.reduce((a, o) => a + o.valor, 0) / ofs.length) : null;
    const valor = Math.round(esc?.valor > 0 && oferta ? (esc.valor + oferta) / 2 : esc?.valor > 0 ? esc.valor : oferta);
    const reg = { ...m, mercado: valor, ofertaMedia: oferta, brecha: esc?.valor > 0 && oferta ? oferta / esc.valor - 1 : null, criterio: esc?.valor > 0 && oferta ? 'media de escriturado y oferta' : esc?.valor > 0 ? 'solo escriturado' : 'solo oferta', por: persona.nombre, ts: ahora() };
    (this.E.mercado ??= {})[zid] = reg;
    this.#aplicarMercado(zid, reg);
    this.anotar('mercado.fijado', { actor: persona, objeto: 'zona:' + zid, datos: { mercado: valor, escriturado: esc?.valor ?? null, oferta, brecha: reg.brecha, aplicado: !!reg.aplicar, criterio: reg.criterio, fuentes: [esc, ...ofs, ...(m.tasado || [])].filter(Boolean).map((x) => `${x.fuente} (${x.periodo})`) } });
    const pc = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)} %`;
    this.actividad('mar', reg.aplicar
      ? `Precio de mercado de ${z.nombre}: ${num(valor)} €/m² (${reg.criterio}: escriturado ${esc?.valor ? num(esc.valor) : '—'} · oferta ${oferta ? num(oferta) : '—'}${reg.brecha != null ? `, brecha ${pc(reg.brecha)}` : ''}). Sustituye a la referencia «concepto».`
      : `Contraste de mercado de ${z.nombre}: el precio de trabajo es ${num(z.ventaM2)} €/m² y el mercado da ${num(valor)} €/m² (${pc(z.ventaM2 / valor - 1)}). No lo cambio (viene del dossier), pero lo aviso.`, { tipo: 'ambito' });
    this.guardar(); this.emitir({ tipo: 'estado' });
    return { zona: zid, ...reg, ventaM2: z.ventaM2 };
  }
  #aplicarMercado(zid, m) {
    const z = ZONAS.find((x) => x.id === zid); if (!z) return;
    z.mercado = { mercado: m.mercado, escriturado: m.escriturado?.valor ?? null, oferta: m.ofertaMedia, brecha: m.brecha, criterio: m.criterio, aplicado: !!m.aplicar, fuentes: [m.escriturado, ...(m.oferta || [])].filter(Boolean).map((x) => `${x.fuente} (${x.periodo})`).join(' · ') };
    if (m.aplicar) Object.assign(z, { ventaM2: m.mercado, evidencia: 'validar', fuente: `precio de mercado (${m.criterio}): ${z.mercado.fuentes}; fijado por ${m.por} el ${String(m.ts).slice(0, 10)}` });
  }
  /**
   * PRECIO DEL SUELO de una zona (decisión del usuario, 3-dic-2026): sale de ANUNCIOS REALES de solares urbanos publicados en
   * portales (Fotocasa, habitaclia, pisos.com, Idealista con su API…) registrados en la zona: mediana del precio pedido por m².
   * Con 3 o más anuncios es la referencia de la zona (evidencia «anuncio»); con 1 o 2 se usa pero el consejo lo condiciona; sin
   * anuncios queda la hipótesis anterior como «concepto» y nada sobre esa zona se puede elevar ni publicar.
   */
  anunciosSuelo(zid) {
    // solo los anuncios CERCANOS al centro de la zona (el registro acepta hasta 8 km; el precio del suelo es más local)
    const z = ZONAS.find((x) => x.id === zid), lim = Math.max(2.5, ((z?.radio || 1000) * 3) / 1000);
    const km = (t) => (z ? Math.hypot((t.lat - z.lat) * 111.32, (t.lon - z.lon) * 111.32 * Math.cos((z.lat * Math.PI) / 180)) : 0);
    return this.E.terrenos.filter((t) => t.zona === zid && t.evidenciaPrecio === 'anuncio' && t.anuncio && !this.retirada(t.id) && t.superficie >= 100 && t.precio > 0
      && t.clase !== 'RU' && /solar|terreno|parcela|urban|residencial/i.test(t.anuncio.tipo || 'solar') && km(t) <= lim && this.claseSuelo(t) === 'urbano');
  }
  recalcularSuelo(zid, { silencioso = false } = {}) {
    const z = ZONAS.find((x) => x.id === zid); if (!z) return null;
    const an = this.anunciosSuelo(zid), v = an.map((t) => t.precio / t.superficie).sort((a, b) => a - b);
    if (!v.length) {
      if (!['anuncio', 'validar'].includes(z.evidenciaSuelo)) { z.evidenciaSuelo = 'concepto'; z.fuenteSuelo = `sin anuncios reales de solares en la zona: ${num(z.sueloM2)} €/m² es una hipótesis del laboratorio (no vale para aprobar)`; }
      z.suelo = { m2: z.sueloM2, anuncios: 0, suficiente: false, evidencia: z.evidenciaSuelo };
      return z.suelo;
    }
    const med = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2, antes = z.sueloM2;
    const portales = [...new Set(an.map((t) => t.anuncio.portal))].join(', ');
    z.sueloM2 = Math.round(med); z.evidenciaSuelo = 'anuncio';
    z.fuenteSuelo = `mediana de ${v.length} anuncio${v.length > 1 ? 's' : ''} real${v.length > 1 ? 'es' : ''} de solares urbanos en la zona (${portales}): ${num(Math.round(v[0]))}–${num(Math.round(v.at(-1)))} €/m²; precio pedido, negociable`;
    z.suelo = { m2: z.sueloM2, anuncios: v.length, min: Math.round(v[0]), max: Math.round(v.at(-1)), portales, suficiente: v.length >= 3, evidencia: 'anuncio', ids: an.map((t) => t.id) };
    const ext = this.E.zonas?.find((x) => x.id === zid); if (ext && ext !== z) Object.assign(ext, { sueloM2: z.sueloM2, evidenciaSuelo: z.evidenciaSuelo, fuenteSuelo: z.fuenteSuelo, suelo: z.suelo });
    if (!silencioso && antes !== z.sueloM2) {
      this.anotar('suelo.recalculado', { actor: this.actor('ona'), objeto: 'zona:' + zid, datos: { sueloM2: z.sueloM2, antes, anuncios: v.length, min: z.suelo.min, max: z.suelo.max, terrenos: z.suelo.ids } });
      this.actividad('ona', `Suelo de ${z.nombre}: ${num(z.sueloM2)} €/m² (mediana de ${v.length} anuncio${v.length > 1 ? 's' : ''} real${v.length > 1 ? 'es' : ''}, antes ${num(antes)}).${v.length < 3 ? ' Aún hacen falta al menos 3 anuncios para aprobar.' : ''}`, { a: 'mar', tipo: 'ambito' });
    }
    return z.suelo;
  }
  /** ¿hay ya un terreno en venta que sea la MISMA parcela? (superficie ±6 %, precio ±25 % y a menos de 3 km) */
  #buscarGemela({ lat, lon, superficie, precio }) {
    if (lat == null || lon == null) return null;
    const km = (t) => Math.hypot((t.lat - lat) * 111.32, (t.lon - lon) * 111.32 * Math.cos((lat * Math.PI) / 180));
    const cands = this.E.terrenos.filter((t) => t.anuncio && !this.retirada(t.id)).map((t) => ({ t, ds: Math.abs(t.superficie / superficie - 1), dp: Math.abs(t.precio / precio - 1), d: km(t) }))
      .filter((x) => x.ds <= 0.06 && x.dp <= 0.25 && x.d <= 3) // el precio SIEMPRE tiene que parecerse (misma superficie no basta).sort((a, b) => a.ds + a.dp - (b.ds + b.dp));
    return cands[0]?.t || null;
  }
  /** todos los anuncios de una parcela (el suyo y los cruzados): precios, portales, bajadas y contradicciones */
  mercadoParcela(t) {
    const a = t.anuncio || {}, L = [{ portal: a.portal, precio: t.precio, superficie: t.superficie, clase: a.clasePortal, direccion: t.direccion, bajada: a.bajada, antiguedad: a.antiguedad, particular: a.particular, url: a.url }, ...(this.E.cruces?.[t.id] || [])];
    const precios = L.map((x) => x.precio).filter((x) => x > 0), clases = [...new Set(L.map((x) => x.clase).filter(Boolean))];
    const noUrbano = clases.some((c) => /no urbanizable|r[uú]stic/i.test(c)), soloUrbanizable = clases.length > 0 && clases.every((c) => /urbanizable/i.test(c));
    return { anuncios: L.length, portales: [...new Set(L.map((x) => x.portal))], min: Math.min(...precios), max: Math.max(...precios), dispersion: Math.max(...precios) / Math.min(...precios) - 1,
      bajadas: L.filter((x) => x.bajada).map((x) => ({ portal: x.portal, bajada: x.bajada })), clases, claseDudosa: clases.length > 1, noUrbano: noUrbano || soloUrbanizable,
      particular: L.some((x) => x.particular), antiguedad: L.map((x) => x.antiguedad).filter(Boolean), direcciones: [...new Set(L.map((x) => x.direccion).filter(Boolean))], lista: L };
  }
  /** ¿lo que dicen los portales permite tratarla como SOLAR URBANO? (si alguno dice no urbanizable o rústico, o todos urbanizable: no) */
  /**
   * CLASE DE SUELO de un terreno en venta (decisión del usuario, 3-dic-2026): solo es «urbano» si un portal lo declara urbano
   * (p. ej. «Urbano (solar)» en Idealista) o si Catastro lo verifica por su referencia; «residencial» o «urbanizable» NO son urbano.
   */
  claseSuelo(t) {
    if (!t) return 'sin clase'; if (t.evidencia === 'simulado') return 'tipo';
    if (t.verificacion?.clase) return t.verificacion.clase; // verificada en Catastro y planeamiento: manda sobre los portales
    const cl = t.anuncio ? this.mercadoParcela(t).clases : [];
    if (cl.some((c) => /no urbanizable|r[uú]stic/i.test(c)) || t.clase === 'RU') return 'no urbano';
    if (cl.some((c) => /^urbano/i.test(c)) || (t.rc && t.evidencia === 'documentado' && t.clase === 'UR')) return 'urbano';
    if (cl.some((c) => /urbanizable/i.test(c))) return 'urbanizable';
    return 'sin clase';
  }
  /** criterios con los que buscan los agentes de suelo: los del ámbito de la zona si los tiene, si no los generales */
  criteriosDe(zonaId) {
    const base = (this.E.criteriosSuelo ??= { clases: ['urbano'], m2Min: 250, m2Max: 5000, precioM2Max: null, soloConRC: false, por: 'regla base (3-dic-2026)' });
    const amb = Ambitos.ambitosActivos(this).find((a) => a.zonas.includes(zonaId) && a.criteriosSuelo);
    return amb ? { ...base, ...amb.criteriosSuelo, ambito: amb.id } : base;
  }
  cumpleCriterios(t) {
    if (!t) return false; if (t.evidencia === 'simulado') return true;
    const c = this.criteriosDe(t.zona), cl = this.claseSuelo(t);
    return c.clases.includes(cl) && t.superficie >= (c.m2Min || 0) && t.superficie <= (c.m2Max || 1e9) && (!c.precioM2Max || t.precio / t.superficie <= c.precioM2Max) && (!c.soloConRC || !!t.rc);
  }
  /** fija los criterios (generales o de un ámbito): clases ['urbano','urbanizable'], m2Min, m2Max, precioM2Max, soloConRC */
  fijarCriteriosSuelo(d, persona) {
    const CL = ['urbano', 'urbanizable'], clases = (d.clases || ['urbano']).filter((x) => CL.includes(x));
    if (!clases.length) fallo(400, 'Clases: urbano y/o urbanizable');
    const c = { clases, m2Min: Math.max(0, +d.m2Min || 0), m2Max: +d.m2Max || 5000, precioM2Max: +d.precioM2Max || null, soloConRC: !!d.soloConRC, por: persona.nombre, ts: ahora() };
    if (c.m2Max <= c.m2Min) fallo(400, 'm2Max debe ser mayor que m2Min');
    if (d.ambito) { const a = this.E.ambitos.find((x) => x.id === d.ambito); if (!a) fallo(404, 'Ámbito no encontrado'); a.criteriosSuelo = c; } else this.E.criteriosSuelo = c;
    for (const z of ZONAS) this.recalcularSuelo(z.id);
    this.anotar('suelo.criterios', { actor: persona, objeto: d.ambito || 'general', datos: c });
    this.actividad('ona', `${persona.nombre} fija los criterios de búsqueda de suelo${d.ambito ? ' del ámbito ' + d.ambito : ''}: ${c.clases.join(' y ')}, ${num(c.m2Min)}–${num(c.m2Max)} m²${c.precioM2Max ? ', hasta ' + num(c.precioM2Max) + ' €/m²' : ''}${c.soloConRC ? ', solo con referencia catastral' : ''}.`, { tipo: 'ambito' });
    this.guardar(); this.emitir({ tipo: 'estado' });
    return c;
  }
  esUrbanaSegunAnuncios(t) { return this.cumpleCriterios(t); }
  /**
   * PRECIO DE VENTA (decisión del usuario, 3-dic-2026): el mercado lo marcan las CASAS COMPARABLES EN VENTA en los portales
   * (Idealista, Fotocasa…), de un tamaño parecido al nuestro (120–450 m²) y en la zona: mediana del €/m² pedido (con 5 o más;
   * si hay 5 o más de obra nueva, solo esas). El Notariado (Nora) es el contraste y la alarma de burbuja o enfriamiento.
   */
  registrarComparables(zid, lista, persona) {
    const z = ZONAS.find((x) => x.id === zid); if (!z) fallo(404, 'Zona no encontrada');
    const L = ((this.E.comparables ??= {})[zid] ??= []); let n = 0;
    for (const c of lista || []) {
      const precio = Math.round(+c.precio), m2 = Math.round(+c.m2);
      if (!(precio >= 50000 && m2 >= 40) || !c.portal || (!c.url && !c.referencia)) continue;
      if (L.some((x) => (c.url && x.url === c.url) || (c.referencia && x.portal === c.portal && x.referencia === c.referencia))) continue;
      L.push({ portal: String(c.portal).slice(0, 20), url: c.url || null, referencia: c.referencia ? String(c.referencia).slice(0, 40) : null, precio, m2, nueva: !!c.nueva,
        texto: c.texto ? String(c.texto).slice(0, 80) : null, fecha: String(c.fecha || ahora().slice(0, 10)).slice(0, 10) }); n++;
    }
    this.anotar('venta.comparables', { actor: persona, objeto: 'zona:' + zid, datos: { nuevos: n, total: L.length } });
    const r = this.recalcularVenta(zid); this.guardar(); this.emitir({ tipo: 'estado' });
    return { zona: zid, nuevos: n, total: L.length, venta: r };
  }
  recalcularVenta(zid, { silencioso = false } = {}) {
    const z = ZONAS.find((x) => x.id === zid); if (!z) return null;
    const todos = (this.E.comparables?.[zid] || []).filter((c) => c.m2 >= 120 && c.m2 <= 450), nuevas = todos.filter((c) => c.nueva);
    const usar = nuevas.length >= 5 ? nuevas : todos; if (usar.length < 5) return z.ventaComparables || null;
    const v = usar.map((c) => c.precio / c.m2).sort((a, b) => a - b), med = Math.round(v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2);
    const antes = z.ventaM2, portales = [...new Set(usar.map((c) => c.portal))].join(', ');
    z.ventaComparables = { m2: med, n: usar.length, nuevas: nuevas.length, soloNuevas: usar === nuevas, min: Math.round(v[0]), max: Math.round(v.at(-1)), portales };
    Object.assign(z, { ventaM2: med, evidencia: 'anuncio', fuente: `mediana de ${usar.length} casas comparables en venta${usar === nuevas ? ' de obra nueva' : ''} (${portales}; 120–450 m²): ${num(Math.round(v[0]))}–${num(Math.round(v.at(-1)))} €/m²; precio pedido` });
    const ext = this.E.zonas?.find((x) => x.id === zid); if (ext && ext !== z) Object.assign(ext, { ventaM2: z.ventaM2, evidencia: z.evidencia, fuente: z.fuente, ventaComparables: z.ventaComparables });
    if (!silencioso && antes !== med) {
      this.anotar('venta.recalculada', { actor: this.actor('mar'), objeto: 'zona:' + zid, datos: { ventaM2: med, antes, ...z.ventaComparables } });
      this.actividad('mar', `Precio de venta de ${z.nombre}: ${num(med)} €/m² (mediana de ${usar.length} casas comparables en venta, antes ${num(antes)}).`, { a: 'nora', tipo: 'ambito' });
    }
    return z.ventaComparables;
  }
  /**
   * VERIFICACIÓN DE UNA PARCELA EN VENTA (0.8 · 3-dic-2026): lo que dicen Catastro (referencia, clase, construcciones), el
   * planeamiento (MUIB/PGOU: clasificación, calificación y parámetros) y las casas comparables del ENTORNO INMEDIATO (decisión
   * del usuario: viviendas «del estilo en parcelas del estilo» en venta). Manda sobre las etiquetas de los portales:
   *  · clase verificada → claseSuelo() la usa (p. ej. «urbanizable» mal puesto en un anuncio deja de condicionar);
   *  · urbanismo { plantasMax, edificable, ocupable, viviendasMax } → límites de la evolutiva para ESA parcela;
   *  · ventaEntorno { comparables[] } (≥5) → precio de venta de referencia de esa parcela en vez del de la zona;
   *  · condiciones[] → lo que el consejo exige antes de elevar (p. ej. nota simple, cédula urbanística).
   * No borra nada: queda en la cadena (asiento parcela.verificada) y lo vigente sobre ella vuelve al consejo.
   */
  verificarParcela(tid, d, persona) {
    const t = this.E.terrenos.find((x) => x.id === tid); if (!t) fallo(404, 'Terreno no encontrado');
    if (d.clase && !['urbano', 'urbanizable', 'no urbano'].includes(d.clase)) fallo(400, 'Clase verificada: urbano, urbanizable o no urbano');
    if (d.rc && !/^[0-9A-Z]{14}$/.test(String(d.rc))) fallo(400, 'Referencia catastral de parcela: 14 caracteres');
    const lista = (d.ventaEntorno?.comparables || []).filter((c) => +c.precio >= 50000 && +c.m2 >= 40 && c.portal && (c.url || c.referencia));
    const v = lista.map((c) => c.precio / c.m2).sort((a, b) => a - b);
    const med = v.length ? Math.round(v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
    const ventaEntorno = v.length >= 5 ? { m2: med, n: v.length, min: Math.round(v[0]), max: Math.round(v.at(-1)), criterio: String(d.ventaEntorno.criterio || '').slice(0, 200), comparables: lista } : null;
    const u = d.urbanismo || {};
    const punto = d.punto?.lat != null && d.punto?.lon != null && Number.isFinite(+d.punto.lat) && Number.isFinite(+d.punto.lon) ? { lat: +(+d.punto.lat).toFixed(6), lon: +(+d.punto.lon).toFixed(6) } : null;
    const V = {
      fecha: String(d.fecha || ahora().slice(0, 10)).slice(0, 10), rc: d.rc || t.rc || null, clase: d.clase || null, punto,
      catastro: d.catastro || null, planeamiento: d.planeamiento || null,
      urbanismo: { plantasMax: u.plantasMax ?? null, edificable: u.edificable ?? null, ocupable: u.ocupable ?? null, viviendasMax: u.viviendasMax ?? null, evidencia: u.evidencia || 'validar', nota: u.nota || null },
      ventaEntorno, hallazgos: (d.hallazgos || []).map(String), condiciones: (d.condiciones || []).map(String), fuentes: d.fuentes || [], por: persona.nombre, ts: ahora()
    };
    // el bloque está SELLADO en la cadena: la verificación va a su lado con su propio hash y su asiento (vigente() la superpone al leer)
    const hash = sha256(canon(V));
    const a = this.anotar('parcela.verificada', { actor: persona, objeto: t.id, datos: { rc: V.rc, clase: V.clase, punto, urbanismo: V.urbanismo, ventaEntorno: ventaEntorno && { m2: ventaEntorno.m2, n: ventaEntorno.n }, hallazgos: V.hallazgos, condiciones: V.condiciones, hashVerificacion: hash, hashBloque: t.hash } });
    t.verificacion = { ...V, hash, asiento: a.n };
    this.actividad('ona', `Parcela ${t.id} verificada${V.rc ? ` (Catastro ${V.rc})` : ''}: clase ${V.clase || '—'}${V.urbanismo.edificable ? `, edificable de trabajo ${num(V.urbanismo.edificable)} m²` : ''}${V.urbanismo.plantasMax ? `, ${V.urbanismo.plantasMax} plantas` : ''}${ventaEntorno ? `, venta del entorno ${num(ventaEntorno.m2)} €/m² (${ventaEntorno.n} casas comparables)` : ''}.${V.hallazgos.length ? ' ' + V.hallazgos.join(' ') : ''}`, { a: 'mar', tipo: 'catastro', ref: t.id });
    // lo vigente sobre esta parcela vuelve al consejo con la verificación (sin cambiar su estado ni recalibrar votos)
    const VIG = ['en consejo', 'aprobado', 'en campaña', 'campaña cerrada'], reconsejo = [];
    for (const p of this.E.proyectos.filter((x) => VIG.includes(x.estado) && x.terreno?.id === t.id)) { const c = this.consejo(p, { cambiarEstado: false, calibrar: false }); reconsejo.push({ id: p.id, veredicto: c.veredicto, condiciones: c.condiciones }); }
    this.guardar(); this.emitir({ tipo: 'estado' });
    return { terreno: t.id, verificacion: V, reconsejo };
  }
  // —— observatorio del Notariado (Nora) ——
  registrarNotariado(d, persona) { const r = Observatorio.registrarLectura(this, d, persona); this.guardar(); this.emitir({ tipo: 'estado' }); return r; }
  observatorio() { return Observatorio.resumenObservatorio(this); }
  /** parcela con su precio VIGENTE: la de un anuncio con su precio pedido; la de Catastro, superficie × suelo de la zona */
  /** el bloque tal como rige hoy: el sellado más lo que añadió su verificación (referencia, punto exacto), sin tocar el bloque */
  vigente(t) {
    const V = t?.verificacion; if (!V) return t;
    const r = { ...t, rc: t.rc || V.rc || null, ...(V.punto ? { lat: V.punto.lat, lon: V.punto.lon } : {}) };
    if (t.anuncio) r.anuncio = { ...t.anuncio, ...(V.rc ? { sinRC: false } : {}), ...(V.punto ? { ubicacionExacta: true } : {}) };
    return r;
  }
  valorarTerreno(t) {
    t = this.vigente(t);
    if (t?.anuncio) {
      const m = this.mercadoParcela(t); if (m.anuncios < 2) return t;
      return { ...t, precio: m.min, precioBloque: t.precio, fuentePrecio: `mínimo publicado entre ${m.anuncios} anuncios de la misma parcela (${m.portales.join(', ')}): ${eur(m.min)}–${eur(m.max)}; negociable`,
        mercadoAnuncios: { anuncios: m.anuncios, portales: m.portales, min: m.min, max: m.max, dispersion: m.dispersion, bajadas: m.bajadas.length, claseDudosa: m.claseDudosa, clases: m.clases, direcciones: m.direcciones.length, particular: m.particular } };
    }
    if (!t || t.evidenciaPrecio === 'anuncio' || !/^superficie ×/.test(t.fuentePrecio || '')) return t;
    const z = ZONAS.find((x) => x.id === t.zona); if (!z) return t;
    const s = z.suelo || { anuncios: 0, suficiente: false, evidencia: z.evidenciaSuelo || 'concepto' };
    return { ...t, precio: Math.round((t.superficie * z.sueloM2) / 1000) * 1000, precioBloque: t.precio, evidenciaPrecio: s.evidencia === 'concepto' ? 'concepto' : 'validar',
      fuentePrecio: `superficie × ${num(z.sueloM2)} €/m² de suelo de la zona (${z.fuenteSuelo || 'sin fuente'})`, sueloZona: { m2: z.sueloM2, anuncios: s.anuncios || 0, evidencia: s.evidencia, suficiente: !!s.suficiente } };
  }
  /**
   * DECISIÓN DEL USUARIO (3-dic-2026): lo aprobado con suelo que no sale de anuncios reales NO VALE y se rehace el proceso.
   * Retira (sin borrar: queda en la cadena y en el libro) los proyectos cuyo suelo no viene de anuncios reales, también los
   * elevados y sus operaciones publicadas, y reinicia la evolutiva para que vuelva a buscar con los precios reales.
   */
  retirarSinSueloReal(persona = { id: 'direccion', rol: 'direccion', nombre: 'Dirección (decisión del 3-dic-2026)' }) {
    const E = this.E, motivo = 'la parcela no es un terreno real en venta (Catastro o hipótesis, con suelo de hipótesis): se rehace el proceso sobre terrenos en venta con anuncio real';
    const VIGENTES = [...VIVOS, 'aprobado', 'en campaña', 'campaña cerrada'];
    const afectados = E.proyectos.filter((p) => VIGENTES.includes(p.estado) && !p.terreno?.anuncio);
    let elev = 0, ops = 0;
    for (const p of afectados) {
      p.estadoAntes = p.estado; p.estado = 'retirado'; p.retiro = { ts: ahora(), motivo, por: persona.nombre }; p.historia.push({ ts: ahora(), estado: 'retirado', por: persona.nombre });
      const c = E.campanas.find((x) => x.proyecto === p.id && x.estado === 'activa'); if (c) { c.estado = 'cerrada'; c.resultado = 'retirada: suelo sin anuncios reales'; c.fin = ahora(); }
      const e = p.elevacion && E.elevaciones.find((x) => x.id === p.elevacion.id);
      if (e && e.estado !== 'rechazada' && e.estado !== 'retirada') { e.estadoAntes = e.estado; e.estado = 'retirada'; e.retiro = { ts: ahora(), motivo, por: persona.nombre }; elev++; }
      const soc = this.real?.soc, op = soc?.pro?.get?.('LAB-' + p.id);
      if (op && op.real && !op.retirada) {
        op.retirada = { ts: ahora(), motivo, por: persona.nombre }; ops++; // sigue siendo real (el motor no la simula); sale de los listados
        soc.libro?.anotar?.('operacion.retirada', { actor: persona, objeto: op.id, datos: { origen: 'laboratorio', proyecto: p.id, motivo } });
      }
    }
    if (ops) this.real?.soc?.guardar?.();
    this.evo.purgar?.(() => false);
    this.anotar('laboratorio.suelo-real', { actor: persona, datos: { proyectosRetirados: afectados.length, elevacionesRetiradas: elev, operacionesRetiradas: ops, motivo } });
    this.actividad('telm', `Retiro ${afectados.length} proyectos (${elev} elevados y ${ops} operaciones publicadas) porque no están sobre terrenos reales en venta (y su suelo era una hipótesis). La evolutiva vuelve a empezar: solo se aprobará sobre terrenos en venta con anuncio real, y con el suelo de esos anuncios.`, { tipo: 'control' });
    this.guardar(); this.emitir({ tipo: 'estado' });
    return { proyectos: afectados.length, elevaciones: elev, operaciones: ops };
  }
  #cargarRed() {
    const f = path.join(this.dir, 'red.json');
    let j = null; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch {}
    const opciones = { entradas: NOMBRES_RASGOS.length, salidas: NOMBRES_OBJETIVOS.length, nombres: { entradas: NOMBRES_RASGOS, salidas: NOMBRES_OBJETIVOS } };
    if (j?.formato === 'cueva-lab-red/2') {
      this.red = Conjunto.importar(j.conjunto); this.X = j.X || []; this.Y = j.Y || []; this.ids = j.ids || this.X.map((_, i) => i); this.sigId = j.sigId ?? this.X.length;
    } else if (j?.red) {
      // v1 → v2: se guarda la red histórica aparte, entra en el conjunto como un miembro más y los escenarios ganan los 2 rasgos nuevos
      try { fs.copyFileSync(f, path.join(this.dir, 'red-v1.json')); } catch {}
      const vieja = Red.importar(j.red);
      this.red = Conjunto.desdeRed(vieja, opciones);
      this.X = (j.X || []).map(ampliarRasgos); this.Y = j.Y || []; this.ids = this.X.map((_, i) => i); this.sigId = this.X.length;
      this.E.migraciones.push('red-v2'); if (this.E.turno > 0) this.anotar('red.migracion', { actor: this.actor('neura'), datos: { de: `red única ${vieja.arquitectura.join('-')}`, a: `conjunto de ${this.red.miembros.length} redes`, escenarios: this.X.length, copia: 'red-v1.json' } });
    } else {
      this.red = new Conjunto(opciones); this.X = []; this.Y = []; this.ids = []; this.sigId = 0;
    }
  }
  guardar() {
    this.E.evolucion = this.evo.exportar(); this.E.claude = this.claude.exportar();
    escribirAtomico(path.join(this.dir, 'estado.json'), JSON.stringify(this.E));
    escribirAtomico(path.join(this.dir, 'red.json'), JSON.stringify({ formato: 'cueva-lab-red/2', conjunto: this.red.exportar(), X: this.X, Y: this.Y, ids: this.ids, sigId: this.sigId }));
    this.catastro.guardar(); this.geo.guardar();
  }

  // —— eventos en vivo ——
  emitir(ev) { for (const fn of this.oyentes) { try { fn(ev); } catch {} } }
  anotar(tipo, { actor = SIS, objeto = null, datos = {} } = {}) {
    const a = this.libro.anotar(tipo, { actor, objeto, datos });
    this.emitir({ tipo: 'asiento', a: { n: a.n, ts: a.ts, tipo: a.tipo, objeto: a.objeto, actor: a.actor?.nombre, hash: a.hash.slice(0, 16) } });
    return a;
  }
  agente(id) { return this.E.agentes.find((a) => a.id === id) || this.E.externos.find((a) => a.id === id); }
  actor(id) { const a = this.agente(id); return a ? { id: a.id, rol: a.rol, nombre: `${a.nombre} · ${a.titulo}` } : SIS; }
  /** deja constancia de una acción en la actividad (y, si hay destinatario, una interacción en el grafo) */
  actividad(de, texto, { a = null, tipo = 'accion', ref = null } = {}) {
    const ag = this.agente(de);
    if (ag) { ag.acciones = (ag.acciones || 0) + 1; ag.ultima = ahora(); ag.estado = texto.slice(0, 80); }
    const it = { ts: ahora(), de, a, texto, tipo, ref };
    this.E.actividad.push(it); if (this.E.actividad.length > 300) this.E.actividad.shift();
    if (a) { const k = de + '>' + a; this.E.interacciones[k] = (this.E.interacciones[k] || 0) + 1; }
    this.emitir({ tipo: 'actividad', it });
    return it;
  }

  // —— semilla: parcelas de trabajo (simuladas) y la parcela del dossier de Badia Blava ——
  #sembrar() {
    if (this.E.terrenos.length) return;
    this.anotar('laboratorio.creado', { datos: { formato: FORMATO, aislado: true, nota: 'Libro propio del laboratorio: nada de aquí toca la plataforma real.' } });
    const bb = zona('badia');
    this.registrarBloque({ zona: 'badia', lat: bb.lat, lon: bb.lon, superficie: 600, precio: 300000, rc: null, municipio: 'LLUCMAJOR', direccion: 'Badia Blava (ubicación aproximada)', clase: 'UR',
      fuente: 'dossier OADAC R04 (operaciones/oadac-mallorca-r04.json): 600 m² y 300.000 €', evidencia: 'validar', evidenciaSuperficie: 'validar', evidenciaPrecio: 'validar',
      nota: 'Parcela de la operación real Badia Blava tal como la describe el dossier; sin referencia catastral en el dossier. Ubicación aproximada.' }, 'ona');
    // parcelas tipo HIPOTÉTICAS (no existen): sirven para estudiar la zona; un proyecto sobre ellas no se eleva ni se publica
    // hasta que Ona le asocie una parcela real (Catastro o anuncio)
    for (const z of this.parcelasTipo ? ZONAS : []) {
      const sup = [480, 620, 800][this.E.contadores.terreno % 3];
      this.registrarBloque({ zona: z.id, lat: z.lat + (this.r() - 0.5) * 0.004, lon: z.lon + (this.r() - 0.5) * 0.004, superficie: sup, precio: Math.round(sup * z.sueloM2 / 1000) * 1000, rc: null,
        municipio: null, direccion: `${z.nombre} · parcela tipo`, clase: 'UR', fuente: 'parcela tipo HIPOTÉTICA del laboratorio (no existe): hay que asociar una parcela real antes de publicar', evidencia: 'simulado',
        evidenciaSuperficie: 'simulado', evidenciaPrecio: 'concepto', nota: 'Sirve para arrancar la evolución mientras Ona encuentra parcelas reales en Catastro.' }, 'ona');
    }
    this.guardar();
  }

  // —— CADENA DE BLOQUES ESPACIAL ——
  /** registra un terreno como bloque geoindexado y encadenado (hash del bloque anterior + asiento del libro) */
  registrarBloque(d, agenteId = 'ona') {
    const z = zona(d.zona);
    const id = `T-${String(++this.E.contadores.terreno).padStart(4, '0')}`;
    const prev = this.E.terrenos.at(-1)?.hash || '0'.repeat(64);
    const cuerpo = { id, geohash: codificar(d.lat, d.lon, 8), lat: +d.lat.toFixed(6), lon: +d.lon.toFixed(6), zona: z.id, zonaNombre: z.nombre, rc: d.rc || null,
      superficie: Math.round(d.superficie), precio: Math.round(d.precio), clase: d.clase || null, uso: d.uso || null, tipo: d.tipo || null, municipio: d.municipio || null,
      direccion: d.direccion || null, fuente: d.fuente, evidencia: d.evidencia, evidenciaSuperficie: d.evidenciaSuperficie || d.evidencia, evidenciaPrecio: d.evidenciaPrecio || 'concepto',
      fuentePrecio: d.fuentePrecio || `superficie × ${num(z.sueloM2)} €/m² de referencia de la zona (${z.fuenteSuelo || z.fuente})`, urls: d.urls || null, poligono: d.poligono || null, nota: d.nota || null, prev,
      ...(d.anuncio ? { anuncio: d.anuncio } : {}), ...(d.ubicacion ? { ubicacion: d.ubicacion } : {}) };
    const hash = sha256(canon(cuerpo));
    const a = this.anotar('terreno.bloque', { actor: this.actor(agenteId), objeto: id, datos: { geohash: cuerpo.geohash, rc: cuerpo.rc, superficie: cuerpo.superficie, precio: cuerpo.precio, evidencia: cuerpo.evidencia, fuente: cuerpo.fuente, hashBloque: hash, prev } });
    const b = { ...cuerpo, hash, asiento: a.n, ts: a.ts, por: agenteId };
    this.E.terrenos.push(b);
    this.actividad(agenteId, `Nuevo bloque ${id} (${cuerpo.geohash}): ${num(cuerpo.superficie)} m² en ${cuerpo.municipio || z.nombre} · ${cuerpo.evidencia}`, { tipo: 'bloque', ref: id });
    this.emitir({ tipo: 'bloque', b: this.bloquePublico(b) });
    return b;
  }
  /**
   * Reparación (4-dic-2026): la primera verificación (T-0155) escribió dentro del bloque sellado (rc, lat/lon y marcas del anuncio)
   * y la cadena dejó de verificar. Devuelve el bloque a sus valores sellados (comprobando que reproducen su hash), pasa lo corregido
   * a la verificación sellada aparte y lo anota en el libro (asiento cadena.reparada). No borra nada.
   */
  repararBloqueVerificado(tid, originales, persona, motivo) {
    const t = this.E.terrenos.find((x) => x.id === tid); if (!t) fallo(404, 'Terreno no encontrado');
    if (!t.verificacion) fallo(400, 'El bloque no tiene verificación');
    const antes = { rc: t.rc ?? null, lat: t.lat, lon: t.lon, anuncio: t.anuncio ? { sinRC: t.anuncio.sinRC, ubicacionExacta: t.anuncio.ubicacionExacta } : null };
    const prueba = structuredClone(t);
    for (const [k, v] of Object.entries(originales)) { if (k === 'anuncio') Object.assign(prueba.anuncio, v); else prueba[k] = v; }
    const { hash, asiento, ts, por, verificacion, ...cuerpo } = prueba;
    if (sha256(canon(cuerpo)) !== t.hash) fallo(409, 'Los valores originales no reproducen el hash sellado del bloque');
    const { hash: _h, asiento: _a, ...viejo } = t.verificacion;
    const V = { ...viejo, rc: viejo.rc || antes.rc, punto: viejo.punto || (antes.lat !== originales.lat || antes.lon !== originales.lon ? { lat: +(+antes.lat).toFixed(6), lon: +(+antes.lon).toFixed(6) } : null) };
    const hv = sha256(canon(V));
    const a = this.anotar('cadena.reparada', { actor: persona, objeto: t.id, datos: { motivo: String(motivo || '').slice(0, 400), restaurados: originales, corregidosEnVerificacion: antes, hashBloque: t.hash, hashVerificacion: hv } });
    for (const [k, v] of Object.entries(originales)) { if (k === 'anuncio') Object.assign(t.anuncio, v); else t[k] = v; }
    t.verificacion = { ...V, hash: hv, asiento: a.n };
    this.guardar(); this.emitir({ tipo: 'estado' });
    return { terreno: t.id, cadena: this.verificarCadena() };
  }
  bloquePublico(b) { const { poligono, ...r } = this.vigente(b); return { ...r, poligono: poligono || null, retirado: this.retirada(b.id) }; }
  /** comprueba el encadenado de bloques (cada uno referencia el hash del anterior y su contenido coincide) */
  verificarCadena() {
    let prev = '0'.repeat(64); const errores = [];
    for (const b of this.E.terrenos) {
      const { hash, asiento, ts, por, verificacion, ...cuerpo } = b;
      if (b.prev !== prev) errores.push({ id: b.id, error: 'encadenado roto' });
      if (sha256(canon(cuerpo)) !== hash) errores.push({ id: b.id, error: 'contenido alterado' });
      const a = this.libro.asientos[asiento];
      if (!a || a.datos?.hashBloque !== hash) errores.push({ id: b.id, error: 'el asiento del libro no coincide' });
      // la verificación no forma parte del bloque, pero también está sellada: su hash y su asiento propios
      if (verificacion) {
        const { hash: hv, asiento: av, ...cv } = verificacion, va = this.libro.asientos[av];
        if (sha256(canon(cv)) !== hv) errores.push({ id: b.id, error: 'verificación alterada' });
        if (!va || va.objeto !== b.id || va.datos?.hashVerificacion !== hv) errores.push({ id: b.id, error: 'el asiento de la verificación no coincide' });
      }
      prev = hash;
    }
    return { ok: !errores.length, bloques: this.E.terrenos.length, cabeza: prev, errores };
  }
  /**
   * 3-dic-2026 (decisión del usuario, segunda): se PUEDE trabajar con parcelas tipo, pero hay que buscar la parcela real a la que
   * asociar cada oferta antes de publicarla. Las parcelas tipo retiradas por la primera decisión vuelven como HIPOTÉTICAS y sus
   * proyectos recuperan su estado, marcados como pendientes de parcela real. Las zonas sin ninguna parcela reciben su parcela tipo.
   */
  #reactivarTipo() {
    const E = this.E; if (!this.parcelasTipo) return;
    const ret = Object.entries(E.retirados || {}).filter(([, r]) => /inventada/.test(r.motivo || ''));
    if (ret.length) {
      const ids = new Set(ret.map(([id]) => id)); let n = 0;
      for (const [id] of ret) { delete E.retirados[id]; this.anotar('terreno.reactivado', { actor: SIS, objeto: id, datos: { como: 'parcela tipo hipotética', motivo: 'se puede trabajar con parcelas tipo; asociar una parcela real antes de publicar' } }); }
      for (const p of E.proyectos.filter((x) => x.estado === 'retirado' && ids.has(x.genoma.terreno))) {
        const antes = p.estadoAntes || p.historia.slice(0, -1).reverse().find((h) => h.estado !== 'retirado')?.estado || 'aprobado'; delete p.estadoAntes;
        p.estado = antes; p.historia.push({ ts: ahora(), estado: antes, por: 'reactivación (parcela tipo hipotética)' }); n++;
      }
      this.anotar('laboratorio.parcelas-tipo', { actor: SIS, datos: { reactivadas: ret.length, proyectos: n, regla: 'trabajar con parcelas tipo; publicar solo con parcela real (Catastro o anuncio) asociada' } });
      this.actividad('telm', `Reactivo ${ret.length} parcelas tipo como HIPOTÉTICAS y ${n} proyectos: se pueden estudiar, pero no se elevan ni se publican hasta asociarles una parcela real.`, { tipo: 'control' });
    }
    for (const z of E.zonas || []) if (!E.terrenos.some((t) => t.zona === z.id) && !z.foral) this.parcelaTipo(z);
    this.guardar();
  }
  /** parcela tipo HIPOTÉTICA de una zona (no existe) */
  parcelaTipo(z, sup = 600) {
    return this.registrarBloque({ zona: z.id, lat: z.lat, lon: z.lon, superficie: sup, precio: Math.round((sup * z.sueloM2) / 1000) * 1000, rc: null, municipio: null, direccion: `${z.nombre} · parcela tipo`, clase: 'UR',
      fuente: 'parcela tipo HIPOTÉTICA del laboratorio (no existe): hay que asociar una parcela real antes de publicar', evidencia: 'simulado', evidenciaSuperficie: 'simulado', evidenciaPrecio: z.evidencia === 'concepto' ? 'concepto' : 'validar',
      nota: 'Sirve para estudiar la economía de la zona; la oferta se asocia después a una parcela real (Catastro o anuncio).' }, 'ona');
  }
  /** parcelas reales: Catastro (documentado), anuncio registrado o la del dossier */
  esReal(t) { return ['documentado', 'anuncio', 'validar'].includes(t?.evidencia); }

  /**
   * Busca la parcela REAL para una oferta hecha sobre parcela tipo: misma zona, el modelo cabe, superficie parecida (0,6–1,8×) y
   * libre. Si la encuentra, propone la MISMA oferta sobre la parcela real (vuelve a pasar simulación, debate, auditoría, comité y
   * consejo con el precio real del suelo). Si no, la zona sube de prioridad para Ona (demanda de parcela).
   */
  asociarParcelaReal(p) {
    if (p.terreno.evidencia !== 'simulado' || p.asociado) return null;
    const g = p.genoma, t0 = p.terreno;
    const ocupadas = new Set(this.E.proyectos.filter((x) => x.estado !== 'rechazado' && x.estado !== 'retirado' && x.id !== p.id).map((x) => x.genoma.terreno));
    const cands = this.terrenosUtiles().filter((t) => t.anuncio && t.zona === g.zona && !ocupadas.has(t.id) && cabe(g.modelo, t, g.n) && t.superficie >= t0.superficie * 0.6 && t.superficie <= t0.superficie * 1.8)
      .sort((a, b) => Math.abs(Math.log(a.superficie / t0.superficie)) - Math.abs(Math.log(b.superficie / t0.superficie)) || (a.evidencia === 'documentado' ? -1 : 1));
    if (!cands.length) {
      p.buscandoParcela = { desde: p.buscandoParcela?.desde || ahora(), intentos: (p.buscandoParcela?.intentos || 0) + 1, zona: g.zona };
      (this.E.demanda ??= {})[g.zona] = (this.E.demanda[g.zona] || 0) + 1;
      if (p.buscandoParcela.intentos === 1) this.actividad('ona', `Busco parcela real para ${p.id} (${g.n} × «${g.modelo.nombre}», unos ${num(t0.superficie)} m² en ${zona(g.zona).nombre}): aún no hay ninguna en Catastro ni en los anuncios registrados; priorizo esa zona.`, { a: 'mar', tipo: 'catastro', ref: p.id });
      return null;
    }
    const t = cands[0];
    const nuevo = this.proponer({ ...g, terreno: t.id, mc: undefined, verificado: false }, 'ona', { origen: `oferta de ${p.id} (parcela tipo) asociada a la parcela real ${t.rc || t.anuncio?.referencia || t.id}` });
    nuevo.asociadoDe = p.id; p.asociado = { proyecto: nuevo.id, terreno: t.id, rc: t.rc || null, evidencia: t.evidencia, ts: ahora() }; delete p.buscandoParcela;
    const a = this.anotar('proyecto.asociado', { actor: this.actor('ona'), objeto: p.id, datos: { a: nuevo.id, terreno: t.id, rc: t.rc || null, evidencia: t.evidencia, superficieTipo: t0.superficie, superficieReal: t.superficie } });
    p.asientos.push(a.n);
    this.actividad('ona', `Asocio la oferta de ${p.id} a la parcela real ${t.rc ? 'RC ' + t.rc : 'del anuncio ' + (t.anuncio?.portal || '')} (${num(t.superficie)} m², ${t.evidencia}): la vuelvo a estudiar como ${nuevo.id} con el precio real del suelo.`, { a: 'vera', tipo: 'catastro', ref: nuevo.id });
    return nuevo;
  }
  /** un turno de asociación: las ofertas aprobadas sobre parcela tipo, de mejor a peor */
  asociarPendientes(max = 1) {
    const pend = this.E.proyectos.filter((p) => ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) && p.terreno.evidencia === 'simulado' && !p.asociado && Ambitos.zonasActivas(this).has(p.genoma.zona))
      .sort((a, b) => (b.consejo?.veredicto === 'definitiva') - (a.consejo?.veredicto === 'definitiva') || (b.simulacion?.anual ?? 0) - (a.simulacion?.anual ?? 0));
    const hechos = [];
    for (const p of pend) { if (hechos.length >= max) break; const n = this.asociarParcelaReal(p); if (n) hechos.push(n.id); }
    return hechos;
  }

  /**
   * ANUNCIO REAL de suelo (Idealista, Fotocasa u otro portal) registrado por una persona o por su agente: existe aunque no tenga
   * ubicación exacta ni referencia catastral; entra en la cadena con evidencia «anuncio» y lo dice. Si trae referencia catastral,
   * se verifica en Catastro (ubicación exacta). Nada de extraer datos del portal: se registran los datos del anuncio.
   */
  async registrarAnuncio(d, persona) {
    const PORTALES = ['idealista', 'fotocasa', 'habitaclia', 'pisos.com', 'milanuncios', 'otro'];
    const portal = String(d.portal || '').toLowerCase(); if (!PORTALES.includes(portal)) fallo(400, 'Portal: ' + PORTALES.join(', '));
    const url = String(d.url || '').trim(), referencia = String(d.referencia || '').trim().slice(0, 60);
    if (!/^https?:\/\//i.test(url) && !referencia) fallo(400, 'Hace falta el enlace del anuncio o su referencia en el portal');
    const ya = this.E.terrenos.find((t) => t.anuncio && ((url && t.anuncio.url === url) || (referencia && t.anuncio.portal === portal && t.anuncio.referencia === referencia)));
    if (ya) return { bloque: this.bloquePublico(ya), existente: true };
    const yaCruzado = Object.entries(this.E.cruces || {}).find(([, L]) => L.some((c) => (url && c.url === url) || (referencia && c.portal === portal && c.referencia === referencia)));
    if (yaCruzado) { const t = this.E.terrenos.find((x) => x.id === yaCruzado[0]); if (t) return { bloque: this.bloquePublico(t), existente: true, cruce: true }; }
    const precio = Math.round(+d.precio), superficie = Math.round(+d.superficie);
    if (!(precio >= 10000 && precio <= 2e7)) fallo(400, 'Precio pedido entre 10.000 y 20.000.000 €');
    if (!(superficie >= 100 && superficie <= 20000)) fallo(400, 'Superficie de parcela entre 100 y 20.000 m²');
    const fecha = String(d.fecha || ahora().slice(0, 10)).slice(0, 10);
    const anuncio = { portal, url: url || null, referencia: referencia || null, fecha, tipo: String(d.tipo || 'solar').slice(0, 40), sinRC: true, ubicacionExacta: false, registradoPor: persona.nombre,
      // señales para la NEGOCIACIÓN (tal como las publica el portal): bajada de precio, antigüedad del anuncio, particular o agencia
      clasePortal: d.clase ? String(d.clase).slice(0, 40) : null, bajada: Math.max(0, Math.round(+d.bajada || 0)) || null, antiguedad: d.antiguedad ? String(d.antiguedad).slice(0, 40) : null, particular: !!d.particular, anunciante: d.anunciante ? String(d.anunciante).slice(0, 80) : null };
    let lat = d.lat != null ? +d.lat : null, lon = d.lon != null ? +d.lon : null, rc = null, f = null, ubicacion;
    const rcIn = String(d.rc || '').toUpperCase().replace(/\s+/g, '');
    if (/^[0-9A-Z]{14}$/.test(rcIn) && this.conCatastro) {
      f = await this.catastro.ficha(rcIn).catch(() => null);
      if (f && !f.error && f.lat != null) { rc = rcIn; lat = f.lat; lon = f.lon; anuncio.sinRC = false; anuncio.ubicacionExacta = true; ubicacion = 'exacta (Catastro)'; }
    }
    // 0.8 · dirección del anuncio (calle y número, calle o barrio) → CartoCiudad (IGN); si da el portal con su referencia
    // catastral, se verifica en Catastro (superficie y clase) y queda como ubicación EXACTA deducida de la dirección
    if (!ubicacion && (lat == null || lon == null) && (d.direccion || d.zona) && d.municipio && this.geo?.direccion) {
      let dir = null; try { dir = await this.geo.direccion(String(d.direccion || d.zona), { municipio: String(d.municipio), ine: d.ine || null }); } catch {}
      if (dir) {
        lat = dir.lat; lon = dir.lon;
        if (dir.tipo === 'portal' && dir.rc && this.conCatastro) {
          f = await this.catastro.ficha(dir.rc).catch(() => null);
          const cuadra = f && !f.error && f.superficie && Math.abs(f.superficie / superficie - 1) <= 0.35;
          if (cuadra) { rc = dir.rc; lat = f.lat ?? lat; lon = f.lon ?? lon; anuncio.sinRC = false; anuncio.rcDeducida = true; anuncio.ubicacionExacta = true; ubicacion = `exacta (dirección del anuncio «${dir.texto}» → CartoCiudad → Catastro ${dir.rc}; superficie ${f.superficie} m² frente a ${superficie} m² del anuncio)`; }
          else { f = null; anuncio.ubicacionExacta = false; ubicacion = `aproximada (portal «${dir.texto}» de CartoCiudad; su parcela catastral ${dir.rc} no cuadra con la superficie del anuncio)`; }
        } else ubicacion = dir.tipo === 'portal' ? `aproximada (portal «${dir.texto}», CartoCiudad)` : `aproximada (${dir.tipo === 'calle' ? 'centro de la calle' : 'centro del barrio'} «${dir.texto}», CartoCiudad)`;
      }
    }
    if (!ubicacion && lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon)) { ubicacion = d.exacta ? 'exacta (anuncio)' : 'aproximada (punto del anuncio)'; anuncio.ubicacionExacta = !!d.exacta; }
    if (!ubicacion) {
      const texto = [d.zona, d.municipio].filter(Boolean).join(', ') || d.municipio;
      if (!texto) fallo(400, 'Sin referencia catastral ni coordenadas: indica al menos el municipio (y la zona o barrio si el anuncio lo dice)');
      let g = null; try { g = await this.geo.municipio(String(d.municipio || texto)); } catch {}
      if (!g) fallo(404, `No puedo ubicar «${texto}»`);
      lat = g.lat; lon = g.lon; ubicacion = `aproximada (centro de ${g.nucleo || g.nombre}${d.zona ? '; el anuncio dice «' + String(d.zona).slice(0, 60) + '»' : ''})`;
    }
    anuncio.ubicacion = ubicacion;
    const dist = (z) => Math.hypot((z.lat - lat) * 111.32, (z.lon - lon) * 111.32 * Math.cos((lat * Math.PI) / 180));
    const activas = Ambitos.zonasActivas(this);
    const zs = ZONAS.filter((z) => activas.has(z.id)).map((z) => ({ z, km: dist(z) })).sort((a, b) => a.km - b.km);
    const z = zs.find((x) => x.km <= Math.max(8, (x.z.radio || 1000) / 1000 * 3))?.z;
    if (!z) fallo(409, 'No hay ninguna zona en estudio cerca de ese anuncio: encarga antes el ámbito (municipio, provincia…)');
    // CRUCE ENTRE PORTALES (0.8): la misma parcela anunciada en otro portal o por otra agencia no es un terreno nuevo:
    // se guarda como otro anuncio de esa parcela (señales de selección y de negociación)
    const gemela = this.#buscarGemela({ lat, lon, superficie, precio, municipio: d.municipio });
    if (gemela) {
      const c = { portal, url: url || null, referencia: referencia || null, precio, superficie, fecha, clase: anuncio.clasePortal, direccion: d.direccion || d.zona || null,
        bajada: anuncio.bajada, antiguedad: anuncio.antiguedad, particular: anuncio.particular, ts: ahora() };
      ((this.E.cruces ??= {})[gemela.id] ??= []).push(c);
      this.anotar('anuncio.cruzado', { actor: persona, objeto: gemela.id, datos: { portal, url: url || null, referencia: referencia || null, precio, superficie, clase: c.clase } });
      const m = this.mercadoParcela(gemela);
      this.actividad('ona', `La parcela ${gemela.id} también se anuncia en ${portal} (${eur(precio)}, ${num(superficie)} m²): ${m.anuncios} anuncios en ${m.portales.length} portal${m.portales.length > 1 ? 'es' : ''}, de ${eur(m.min)} a ${eur(m.max)}${m.claseDudosa ? ' · OJO: la clase de suelo no coincide entre anuncios' : ''}.`, { a: 'mar', tipo: 'catastro', ref: gemela.id });
      this.recalcularSuelo(gemela.zona); this.guardar();
      return { bloque: this.bloquePublico(gemela), existente: true, cruce: true, mercado: m };
    }
    const nota = [anuncio.sinRC ? 'sin referencia catastral' : null, anuncio.ubicacionExacta ? null : 'sin ubicación exacta', 'precio pedido (negociable)'].filter(Boolean).join(' · ');
    const b = this.registrarBloque({ zona: z.id, lat, lon, superficie: f?.superficie || superficie, precio, rc, clase: f?.clase || 'UR', uso: f?.uso || null, tipo: f?.tipo || anuncio.tipo, municipio: f?.municipio || (d.municipio ? String(d.municipio).toUpperCase() : null),
      direccion: f?.direccion || [d.zona, d.municipio].filter(Boolean).join(', ') || null, fuente: `Anuncio en ${portal}${referencia ? ' (ref. ' + referencia + ')' : ''}${url ? ': ' + url : ''} · ${fecha}`,
      evidencia: rc ? 'documentado' : 'anuncio', evidenciaSuperficie: f?.superficie ? 'documentado' : 'anuncio', evidenciaPrecio: 'anuncio', fuentePrecio: `precio pedido en el anuncio (${portal}, ${fecha}); negociable`,
      urls: { anuncio: url || null, ...(f ? { datos: f.urlDatos, parcela: f.urlParcela } : {}) }, poligono: f?.poligono || null, nota, anuncio, ubicacion }, persona.id === 'ona' ? 'ona' : 'ona');
    this.anotar('anuncio.registrado', { actor: persona, objeto: b.id, datos: { portal, url: url || null, referencia: referencia || null, precio, superficie, ubicacion, rc } });
    this.recalcularSuelo(z.id);
    this.actividad('ona', `Registro un anuncio real de ${portal} en ${z.nombre}: ${num(superficie)} m² por ${eur(precio)} (${nota}). Entra en la cadena como ${b.id}.`, { a: 'mar', tipo: 'catastro', ref: b.id });
    this.guardar(); this.emitir({ tipo: 'bloque', b: this.bloquePublico(b) });
    return { bloque: this.bloquePublico(b), existente: false };
  }

  /** parcelas con las que se trabaja: nunca las retiradas (inventadas) */
  /**
   * parcelas con las que trabajan los agentes. REGLA BASE (decisión del usuario, 3-dic-2026): solo TERRENOS REALES EN VENTA
   * (anuncio de un portal, con o sin referencia catastral) y las parcelas tipo hipotéticas de cada zona (que no se aprueban hasta
   * asociarse a un terreno en venta). Las parcelas de Catastro que no constan en venta solo sirven para localizar y verificar.
   */
  terrenosUtiles() { return this.E.terrenos.filter((t) => (t.anuncio || t.evidencia === 'simulado') && this.cumpleCriterios(t) && t.superficie <= 20000 && !this.retirada(t.id)).map((t) => this.valorarTerreno(t)); }
  /** ¿la parcela es un terreno real en venta? */
  enVenta(t) { return !!t?.anuncio; }
  retirada(id) { return !!this.E.retirados?.[id]; }
  /**
   * Retira las parcelas INVENTADAS (evidencia «simulado»): siguen en la cadena (solo se añade, no se borra) pero quedan
   * fuera de la evolución, de las propuestas y de las galerías; sus proyectos no elevados pasan a «retirado».
   * Decisión del usuario (3-dic-2026): «no quiero nada inventado».
   */
  retirarInventadas(persona = { id: 'direccion', rol: 'direccion', nombre: 'Dirección (decisión del 3-dic-2026)' }) {
    const E = this.E; E.retirados ??= {};
    const nuevas = E.terrenos.filter((t) => t.evidencia === 'simulado' && !E.retirados[t.id]);
    if (!nuevas.length) return { parcelas: 0, proyectos: 0 };
    for (const t of nuevas) {
      E.retirados[t.id] = { ts: ahora(), motivo: 'parcela inventada por el laboratorio (no existe): retirada por decisión de la dirección', por: persona.nombre };
      this.anotar('terreno.retirado', { actor: persona, objeto: t.id, datos: { hashBloque: t.hash, motivo: E.retirados[t.id].motivo } });
    }
    const ids = new Set(nuevas.map((t) => t.id)); let n = 0;
    for (const p of E.proyectos.filter((x) => ids.has(x.genoma.terreno) && x.estado !== 'retirado')) {
      if (p.elevacion && p.elevacion.estado !== 'rechazada') continue; // lo elevado lo decide una persona
      p.estadoAntes = p.estado; p.estado = 'retirado'; p.historia.push({ ts: ahora(), estado: 'retirado', por: persona.nombre }); n++;
      const c = E.campanas.find((x) => x.proyecto === p.id && x.estado === 'activa'); if (c) { c.estado = 'cerrada'; c.resultado = 'retirada: parcela inventada'; c.fin = ahora(); }
    }
    this.evo.purgar?.((g) => !ids.has(g.terreno));
    this.anotar('laboratorio.sin-inventos', { actor: persona, datos: { parcelasRetiradas: nuevas.length, proyectosRetirados: n } });
    this.actividad('telm', `Retiro ${nuevas.length} parcelas inventadas («parcela tipo») y ${n} proyectos hechos sobre ellas: desde ahora solo se trabaja con parcelas reales de Catastro y la del dossier.`, { tipo: 'control' });
    this.guardar(); this.emitir({ tipo: 'estado' });
    return { parcelas: nuevas.length, proyectos: n };
  }

  // —— EXPLORACIÓN (Ona, Catastro) ——
  /** consulta un punto (o uno al azar de una zona) en Catastro y registra los solares urbanos que encuentre */
  async explorar({ zona: zid, lat, lon, manual = false, foco = null } = {}) {
    if (!this.conCatastro) return { omitido: 'Catastro desactivado en este arranque' };
    const hoy = ahora().slice(0, 10);
    if (this.E.catastroDia.fecha !== hoy) this.E.catastroDia = { fecha: hoy, n: 0, foco: 0 };
    // el ámbito en foco (objetivo encargado por una persona) tiene su propio cupo diario, con el mismo ritmo educado
    if (foco) { if ((this.E.catastroDia.foco || 0) >= this.presupuestoFoco) return { omitido: `cupo diario del foco agotado (${this.presupuestoFoco})` }; this.E.catastroDia.foco = (this.E.catastroDia.foco || 0) + 1; zid = zid || Ambitos.elegirZona(this, { soloZonas: foco.zonas }); }
    else if (!manual && this.E.catastroDia.n >= this.presupuestoCatastro) return { omitido: `presupuesto diario de consultas automáticas agotado (${this.presupuestoCatastro})` };
    // sin zona pedida: la elige el bandido (muestreo de Thompson sobre los frentes de los ámbitos activos)
    const z = zid ? zona(zid) : zona(Ambitos.elegirZona(this) || ZONAS[this.E.turno % ZONAS.length].id);
    if (z.foral) return { omitido: `${z.nombre}: catastro foral (País Vasco o Navarra), fuera de los servicios de la DGC` };
    if (!foco) this.E.catastroDia.n++;
    if (lat == null) { const ang = this.r() * 2 * Math.PI, d = Math.sqrt(this.r()) * z.radio; lat = z.lat + (d * Math.cos(ang)) / 111320; lon = z.lon + (d * Math.sin(ang)) / (111320 * Math.cos((z.lat * Math.PI) / 180)); }
    this.actividad('ona', `Consulto Catastro en ${z.nombre} (${lat.toFixed(4)}, ${lon.toFixed(4)})`, { tipo: 'catastro' });
    const nuevos = [], vistas = [];
    try {
      const { parcelas, aviso, url } = await this.catastro.cercanas(lat, lon);
      this.E.consultas.push({ ts: ahora(), lat: +lat.toFixed(5), lon: +lon.toFixed(5), zona: z.id, parcelas: parcelas.length, url }); if (this.E.consultas.length > 400) this.E.consultas.shift();
      if (aviso) this.actividad('ona', `Catastro: ${aviso}`, { tipo: 'catastro' });
      for (const p of parcelas.slice(0, 5)) {
        if (this.E.terrenos.some((t) => t.rc === p.rc)) continue;
        const f = await this.catastro.ficha(p.rc);
        vistas.push({ rc: p.rc, tipo: f.tipo, solar: f.solar, superficie: f.superficie, error: f.error });
        if (f.error || !f.solar || f.clase === 'RU' || !(f.superficie >= 250 && f.superficie <= 5000) || f.lat == null) continue;
        nuevos.push(this.registrarBloque({ zona: z.id, lat: f.lat, lon: f.lon, superficie: f.superficie, precio: Math.round((f.superficie * z.sueloM2) / 1000) * 1000, rc: p.rc, clase: f.clase, uso: f.uso, tipo: f.tipo,
          municipio: f.municipio, direccion: f.direccion || p.direccion, fuente: FUENTE_CATASTRO, evidencia: 'documentado', evidenciaSuperficie: 'documentado', evidenciaPrecio: 'validar',
          urls: { datos: f.urlDatos, parcela: f.urlParcela, cartografia: f.cartografia }, poligono: f.poligono }, 'ona'));
      }
      Ambitos.anotarConsulta(this, z.id, { parcelas: parcelas.length, solares: nuevos.length });
      const txt = nuevos.length ? `${nuevos.length} solar${nuevos.length > 1 ? 'es' : ''} urbano${nuevos.length > 1 ? 's' : ''} nuevo${nuevos.length > 1 ? 's' : ''} en la cadena` : `${parcelas.length} parcela${parcelas.length === 1 ? '' : 's'} cerca; ${vistas.length ? 'ninguna es solar urbano útil (' + vistas.map((v) => v.tipo || v.error).filter(Boolean).slice(0, 2).join(' · ') + ')' : 'ya estaban vistas o no hay'}`;
      this.actividad('ona', `Catastro en ${z.nombre}: ${txt}`, { a: nuevos.length ? 'vera' : null, tipo: 'catastro' });
      this.emitir({ tipo: 'consulta', c: this.E.consultas.at(-1) });
      return { zona: z.id, lat, lon, parcelas: parcelas.length, vistas, nuevos: nuevos.map((b) => this.bloquePublico(b)) };
    } catch (e) {
      this.actividad('ona', `Catastro no responde: ${e.message}. Lo intentaré más tarde.`, { tipo: 'error' });
      return { error: e.message };
    }
  }
  /** añade una referencia catastral concreta (la pide una persona o un agente externo) */
  async anadirReferencia(rc, { zona: zid, agente = 'ona' } = {}) {
    rc = String(rc || '').toUpperCase().replace(/\s+/g, '').slice(0, 14);
    if (!/^[0-9A-Z]{14}$/.test(rc)) fallo(400, 'La referencia catastral debe tener 14 caracteres');
    const ya = this.E.terrenos.find((t) => t.rc === rc); if (ya) return { bloque: this.bloquePublico(ya), existente: true };
    const f = await this.catastro.ficha(rc);
    if (f.error) fallo(404, 'Catastro: ' + f.error);
    if (f.lat == null) fallo(502, 'Catastro no devuelve la ubicación de la parcela');
    const z = zid ? zona(zid) : ZONAS.slice().sort((a, b) => Math.hypot(a.lat - f.lat, a.lon - f.lon) - Math.hypot(b.lat - f.lat, b.lon - f.lon))[0];
    const b = this.registrarBloque({ zona: z.id, lat: f.lat, lon: f.lon, superficie: f.superficie, precio: Math.round((f.superficie * z.sueloM2) / 1000) * 1000, rc, clase: f.clase, uso: f.uso, tipo: f.tipo,
      municipio: f.municipio, direccion: f.direccion, fuente: FUENTE_CATASTRO, evidencia: 'documentado', evidenciaSuperficie: 'documentado', evidenciaPrecio: 'validar',
      urls: { datos: f.urlDatos, parcela: f.urlParcela, cartografia: f.cartografia }, poligono: f.poligono, nota: f.solar ? null : `Parcela ${f.tipo || 'no vacía'}: candidata solo a sustitución` }, agente);
    return { bloque: this.bloquePublico(b), existente: false };
  }

  // —— RED NEURONAL (Neura) ——
  muestrasExploracion(n = 6) {
    const ctx = this.contextoEvo(); if (!ctx.terrenos.length || !ctx.modelos.length) return 0;
    for (let i = 0; i < n; i++) { const g = genomaAleatorio(ctx, this.r); const mc = montecarlo(g, { nSim: 96, semilla: this.r.ent(1, 1e9) }); this.#muestra(rasgos(g), objetivos(mc)); }
    return n;
  }
  #muestra(x, y) { this.X.push(x); this.Y.push(y); this.ids.push(this.sigId++); if (this.X.length > 1600) { this.X.shift(); this.Y.shift(); this.ids.shift(); } this.E.dataset.n++; }
  /**
   * FIABILIDAD DE LA CRIBA: correlación de rangos (Spearman) entre la aptitud que predijo la red y la que dio Monte Carlo
   * en los últimos hijos verificados (incluidos los 2 que se verifican al azar en cada generación). Es la medida que
   * importa para cribar; mientras no hay 20 pares, se usa la mitad del R² fuera de bolsa (prudente).
   */
  fiabilidad() {
    // DENTRO de cada generación (los hijos de una misma isla, parecidos entre sí): mezclar generaciones de islas distintas
    // inflaría la medida (ordenar Palma frente a Campos es fácil; lo difícil, y lo que importa, es ordenar hermanos)
    const G = (this.E.cribadoG || []).slice(-30).map((x) => spearman(x.p)).filter((v) => v != null);
    if (G.length >= 5) return Math.max(0, G.reduce((a, b) => a + b, 0) / G.length);
    return Math.max(0, Math.min(0.5, (this.E.redConfianza || 0) * 0.5));
  }
  entrenar(epocas = 2) {
    const d = this.red.entrenar(this.X, this.Y, this.ids, { epocas });
    if (!d) return null;
    const confianza = Math.max(0, Math.min(1, d.r2medio));
    this.E.redConfianza = confianza;
    const fiab = this.fiabilidad(); this.E.redFiabilidad = fiab;
    const ev = d.evento;
    const h = { ts: ahora(), turno: this.E.turno, ent: +(d.ent || 0).toFixed(5), val: +(d.val || 0).toFixed(5), confianza: +confianza.toFixed(3), fiabilidad: +fiab.toFixed(3), r2: d.r2.map((v) => +v.toFixed(3)),
      arquitectura: this.red.arquitectura, parametros: this.red.parametros, muestras: this.X.length, crecimiento: ev ? { tipo: 'pbt', mutacion: ev.mutacion } : null };
    this.E.redHistoria.push(h); if (this.E.redHistoria.length > 600) this.E.redHistoria.shift();
    if (ev) {
      this.actividad('neura', `Entrenamiento poblacional: ${ev.sustituye} (error ${num(ev.valPeor, 3)}) se sustituye por una copia de ${ev.de} (${num(ev.valMejor, 3)}) con ${ev.mutacion} → ${ev.a} ${ev.arquitectura.join('-')}, lr ${num(ev.hp.lr, 4)}, decaimiento ${ev.hp.wd.toExponential(0)}`, { a: 'vera', tipo: 'red' });
      this.anotar('red.pbt', { actor: this.actor('neura'), datos: { ...ev, arquitectura: ev.arquitectura.join('-'), fiabilidad: fiab, r2: h.r2 } });
    }
    this.emitir({ tipo: 'red', h });
    return h;
  }

  // —— EVOLUCIÓN (Vera) ——
  /** parcelas de las zonas que se estudian ahora (ámbitos activos) y el peso de cada zona */
  contextoEvo() {
    const activas = Ambitos.zonasActivas(this);
    return { terrenos: this.terrenosUtiles().filter((t) => activas.has(t.zona)), modelos: this.gen.catalogo || [], pesos: Ambitos.pesos(this) };
  }
  generacion() {
    const ctx = this.contextoEvo();
    const { muestras, resumen } = this.evo.paso(ctx, this.red, { confianzaRed: this.fiabilidad() });
    for (const m of muestras) this.#muestra(m.x, m.y);
    if (!resumen) return null;
    if (resumen.pares?.length) {
      this.E.cribado.push(...resumen.pares); if (this.E.cribado.length > 240) this.E.cribado.splice(0, this.E.cribado.length - 240);
      if (resumen.pares.length >= 4) { (this.E.cribadoG ??= []).push({ g: resumen.gen, isla: resumen.isla, p: resumen.pares }); if (this.E.cribadoG.length > 60) this.E.cribadoG.shift(); }
    }
    delete resumen.pares;
    this.emitir({ tipo: 'generacion', g: resumen });
    if (resumen.gen % 5 === 1) this.anotar('evolucion.generacion', { actor: this.actor('vera'), datos: { gen: resumen.gen, isla: resumen.isla, islas: resumen.islas, mejor: resumen.mejor, anualMejor: resumen.anualMejor, cvarMejor: resumen.cvarMejor, cribadoPor: resumen.cribadoPor, diversidad: resumen.diversidad, migracion: resumen.migracion } });
    const z = zona(resumen.isla);
    this.actividad('vera', `Generación ${resumen.gen} (isla ${z.id === resumen.isla ? z.nombre : resumen.isla}): ${resumen.cribados} hijos cribados por ${resumen.cribadoPor}, ${resumen.verificados} verificados con Monte Carlo. Mejor global: ${pct(resumen.anualMejor)} anual, CVaR ${pct(resumen.cvarMejor)} · ${resumen.diversidad} nichos en ${resumen.islas} islas${resumen.migracion ? ` · migración desde ${resumen.migracion.de}` : ''}`, { a: resumen.cribadoPor === 'red neuronal' ? 'neura' : null, tipo: 'evolucion' });
    return resumen;
  }
  /** mejor modelo del generador para una parcela con unos genes financieros (MCP y estudio de parcelas reales) */
  optimizarParcela(t, base = {}, { n = null, nSim = 96 } = {}) {
    const def = genomaAleatorio({ terrenos: [t], modelos: this.gen.catalogo || [] }, this.r);
    return optimizarModelo(t, { ...def, ...base }, this.gen.catalogo || [], { n, nSim, semilla: 31 });
  }

  // —— ÁMBITOS (encargos de estudio: zona, municipio, provincia, comunidad, nacional) ——
  encargarEstudio(datos, quien, opts) { return Ambitos.encargar(this, datos, quien, opts).then((r) => { this.guardar(); this.emitir({ tipo: 'estado' }); return r; }); }
  cambiarAmbito(id, datos, persona) { const a = Ambitos.cambiar(this, id, datos, persona); this.guardar(); this.emitir({ tipo: 'estado' }); return a; }
  fijarReferencia(datos, persona) {
    if (datos.nivel === 'zona') { // una zona concreta (también las del programa de Mallorca)
      const z = ZONAS.find((x) => x.id === datos.codigo); if (!z) fallo(404, 'Zona no encontrada');
      const f = String(datos.fuente || '').trim(); if (f.length < 8) fallo(400, 'Hace falta la fuente (tasación, presupuesto, estadística oficial con trimestre…)');
      const hayPrecio = datos.ventaM2 != null && datos.ventaM2 !== '', hayObra = datos.obraM2 != null && datos.obraM2 !== '';
      if (!hayPrecio && !hayObra) fallo(400, 'Indica la venta y el suelo, el coste de obra o ambos');
      const ev = datos.evidencia === 'documentado' ? 'documentado' : 'validar', fuente = `${f.slice(0, 300)} (fijada por ${persona.nombre} el ${ahora().slice(0, 10)})`;
      const cambio = {};
      if (hayPrecio) { const v = +datos.ventaM2, s = +datos.sueloM2; if (!(v >= 500 && v <= 20000) || !(s >= 10 && s <= 5000)) fallo(400, 'Venta 500–20.000 €/m² y suelo 10–5.000 €/m²'); Object.assign(cambio, { ventaM2: v, sueloM2: s, evidencia: ev, fuente, evidenciaSuelo: 'validar', fuenteSuelo: fuente }); }
      if (hayObra) { const o = +datos.obraM2; if (!(o >= 600 && o <= 6000)) fallo(400, 'Obra 600–6.000 €/m² (casa de referencia Natura, 203 m²)'); Object.assign(cambio, { obraM2: o, evidenciaObra: ev, fuenteObra: fuente }); }
      Object.assign(z, cambio);
      const ext = this.E.zonas.find((x) => x.id === z.id); if (ext) Object.assign(ext, cambio); else (this.E.zonasAjustadas ??= {})[z.id] = { ...(this.E.zonasAjustadas?.[z.id] || {}), ...cambio };
      this.anotar('referencia.precio', { actor: persona, objeto: 'zona:' + z.id, datos: { ...cambio } });
      this.actividad(hayObra && !hayPrecio ? 'nil' : 'mar', `${persona.nombre} fija la referencia de ${z.nombre}: ${[hayPrecio ? `${num(cambio.ventaM2)} €/m² venta y ${num(cambio.sueloM2)} €/m² suelo` : null, hayObra ? `obra ${num(cambio.obraM2)} €/m²` : null].filter(Boolean).join(' · ')} (${ev}).`, { tipo: 'ambito' });
      this.guardar(); return { zona: z };
    }
    const r = Ambitos.fijarReferencia(this, datos, persona); this.guardar(); return r;
  }

  // —— PROYECTOS ——
  /** crea un proyecto a partir de un genoma (verificado o no). por: id de agente */
  proponer(genoma, por = 'vera', { origen = 'evolución' } = {}) {
    const t = this.valorarTerreno(this.E.terrenos.find((x) => x.id === genoma.terreno)); if (!t) fallo(404, 'Terreno no encontrado');
    if (this.retirada(t.id)) fallo(409, `La parcela ${t.id} está retirada (era inventada): solo se proponen proyectos sobre parcelas reales`);
    const ctx = this.contextoEvo();
    const g = completar(JSON.parse(JSON.stringify(genoma)), { terrenos: [t], modelos: ctx.modelos });
    const id = `P-${String(++this.E.contadores.proyecto).padStart(4, '0')}`;
    const pr = this.E.redConfianza > 0 ? desdeObjetivos(this.red.predecir(rasgos(g))) : null;
    const p = { id, nombre: `${g.modelo.nombre} · ${t.municipio ? capital(t.municipio) : t.zonaNombre}`, estado: 'propuesto', creado: ahora(), por, origen, motor: MOTOR_PROMOCIONES, genoma: g, terreno: this.bloquePublico(t),
      prediccionRed: pr, simulacion: null, debate: [], votos: {}, auditoria: null, cumplimiento: null, campana: null, elevacion: null, historia: [{ ts: ahora(), estado: 'propuesto', por }] };
    this.E.proyectos.push(p);
    const a = this.anotar('proyecto.propuesto', { actor: this.actor(por), objeto: id, datos: { terreno: t.id, geohash: t.geohash, modelo: g.modelo.nombre, n: g.n, ventaM2: g.ventaM2, equityPct: g.equityPct, origen, anualVerificado: g.mc?.anual ?? null } });
    p.asientos = [a.n];
    this.actividad(por, `Propongo ${id} «${p.nombre}»: ${g.n} vivienda${g.n > 1 ? 's' : ''}, venta ${eur(g.ventaM2)}/m², capital ${pct(g.equityPct, 0)} del coste`, { a: 'bru', tipo: 'proyecto', ref: id });
    this.emitir({ tipo: 'proyecto', p: this.proyectoResumen(p) });
    return p;
  }
  proyecto(id) { const p = this.E.proyectos.find((x) => x.id === id); if (!p) fallo(404, 'Proyecto no encontrado'); return p; }
  #estado(p, estado, por) { p.estado = estado; p.historia.push({ ts: ahora(), estado, por }); this.emitir({ tipo: 'proyecto', p: this.proyectoResumen(p) }); }

  /** simulación completa (1.000 escenarios) con huella de los resultados en el libro */
  simular(p, por = 'vera', { nSim = 1000 } = {}) {
    const mc = montecarlo(p.genoma, { nSim, semilla: 424242 });
    p.simulacion = { ...mc, ts: ahora(), por };
    const huella = sha256(canon({ genoma: p.genoma, nSim, semilla: 424242, anual: mc.anual, cvar5: mc.cvar5, probPerdida: mc.probPerdida }));
    p.simulacion.huella = huella;
    const a = this.anotar('proyecto.simulado', { actor: this.actor(por), objeto: p.id, datos: { nSim, anual: mc.anual, anualCapital: mc.anualCapital, cvar5: mc.cvar5, probPerdida: mc.probPerdida, huella, evidencia: 'simulado' } });
    p.asientos.push(a.n);
    if (p.estado === 'propuesto') this.#estado(p, 'simulado', por);
    this.actividad(por, `${p.id} simulado (${num(nSim)} escenarios): ${pct(mc.anual)} anual, CVaR 5 % ${pct(mc.cvar5)}, P(pérdida) ${pct(mc.probPerdida)}`, { a: 'telm', tipo: 'simulacion', ref: p.id });
    return p.simulacion;
  }

  /** una intervención en el debate (local, Claude o externa) */
  async intervenir(p, agenteId, externa = null) {
    const ag = this.agente(agenteId); if (!ag) fallo(404, 'Agente no encontrado');
    let r = externa, respaldo = null;
    if (!p.analisis && ['cueva', 'procesos', 'mercado', 'critico'].includes(ag.rol)) this.analizar(p);
    if (!r && ag.cerebro === 'claude') {
      this.revisarSecretos();
      r = await this.claude.intervenir(ag, contextoProyecto(p), this.herramientasCerebro(p),
        (tipo, datos) => this.anotar(tipo, { actor: this.actor(ag.id), objeto: p.id, datos: { agente: ag.id, ...datos } }));
      if (!r) respaldo = this.claude.E.ultimoError || (await this.claude.estado()).motivo || 'el cerebro Claude no respondió';
    }
    if (!r) r = intervenirLocal(ag, { p, lab: { red: { arquitectura: this.red.arquitectura } } });
    const it = { ts: ahora(), agente: ag.id, nombre: ag.nombre, rol: ag.titulo, texto: r.texto, voto: r.voto, motivos: r.motivos || [], cerebro: r.cerebro || 'externo',
      ...(r.cerebro === 'claude' ? { modelo: r.modelo, esfuerzo: r.esfuerzo, usd: r.usd, herramientas: r.herramientas } : {}), ...(respaldo ? { respaldo } : {}) };
    if (respaldo) this.actividad(ag.id, `Cerebro Claude no disponible (${respaldo}): intervengo con el cerebro local`, { tipo: 'cerebro', ref: p.id });
    p.debate.push(it); p.votos[ag.id] = r.voto;
    if (p.estado === 'simulado') this.#estado(p, 'en debate', agenteId);
    this.anotar('debate.intervencion', { actor: this.actor(agenteId), objeto: p.id, datos: { voto: r.voto, cerebro: it.cerebro, modelo: it.modelo || null, usd: it.usd ?? null, herramientas: it.herramientas?.join(',') || null, respaldo: respaldo || null, huellaTexto: sha256(r.texto).slice(0, 16) } });
    const previo = p.debate.at(-2);
    this.actividad(agenteId, `${p.id}: ${r.voto}. ${r.texto.slice(0, 160)}${r.texto.length > 160 ? '…' : ''}`, { a: previo?.agente && previo.agente !== agenteId ? previo.agente : null, tipo: 'debate', ref: p.id });
    this.emitir({ tipo: 'debate', id: p.id, it });
    return it;
  }

  // —— CEREBROS ——
  /** herramientas REALES del laboratorio que puede usar un cerebro externo durante su turno (lectura y simulación) */
  herramientasCerebro(p) {
    const ent = (a, k, [mn, mx], def) => { const v = a[k] ?? def; if (!Number.isInteger(v) || v < mn || v > mx) throw new Error(`«${k}» debe ser un entero entre ${mn} y ${mx}`); return v; };
    const definiciones = [
      { name: 'ver_proyecto', description: 'Datos del proyecto en debate: parcela, casa, economía, simulación, auditoría y debate previo, con fuente y evidencia.', input_schema: { type: 'object', additionalProperties: false, properties: {} } },
      { name: 'simular', description: 'Monte Carlo sobre el motor del dossier y el reparto del Puente con la semilla que elijas (evidencia: simulado). Devuelve la media anual del conjunto y del capital, el percentil 5, el CVaR 5 % y la P(pérdida).',
        input_schema: { type: 'object', additionalProperties: false, required: ['escenarios', 'semilla'], properties: { escenarios: { type: 'integer', description: '64 a 2000' }, semilla: { type: 'integer', description: '1 a 1000000' } } } },
      { name: 'consultar_libro', description: 'Últimos asientos del libro del laboratorio sobre este proyecto (tipo, actor y datos), con su hash.', input_schema: { type: 'object', additionalProperties: false, required: ['limite'], properties: { limite: { type: 'integer', description: '1 a 30' } } } },
      { name: 'verificar_libro', description: 'Verifica el libro del laboratorio (SHA-256, Ed25519, Merkle) y la cadena espacial de bloques.', input_schema: { type: 'object', additionalProperties: false, properties: {} } },
      { name: 'ver_parcela', description: 'El bloque de la cadena espacial de la parcela: referencia catastral, superficie, precio de trabajo, fuentes, evidencias y hash.', input_schema: { type: 'object', additionalProperties: false, properties: {} } },
      { name: 'ver_analisis', description: 'Análisis del proyecto: prueba de estrés (venta −12 %, obra +10 %, +6 meses, +1,5 puntos), sensibilidad por factor, punto de equilibrio de la venta, encaje en el sistema CUEVA (tramos y puertas), procesos y mercado (evidencia del precio de la zona).', input_schema: { type: 'object', additionalProperties: false, properties: {} } }
    ];
    const ejecutar = (nombre, a) => {
      if (nombre === 'ver_proyecto') return contextoProyecto(p);
      if (nombre === 'simular') { const { histograma, muestras, ...m } = montecarlo(p.genoma, { nSim: ent(a, 'escenarios', [64, 2000]), semilla: ent(a, 'semilla', [1, 1e6]) }); return { evidencia: 'simulado', ...m }; }
      if (nombre === 'consultar_libro') return this.libro.consultar({ objeto: p.id, limite: ent(a, 'limite', [1, 30], 10) }).asientos.map((x) => ({ n: x.n, tipo: x.tipo, actor: x.actor?.nombre, datos: x.datos, hash: x.hash.slice(0, 16) }));
      if (nombre === 'verificar_libro') { const l = this.libro.verificar(), c = this.verificarCadena(); return { libro: { ok: l.ok, asientos: l.asientos, sellos: l.sellos, errores: l.errores.length }, cadena: { ok: c.ok, bloques: c.bloques } }; }
      if (nombre === 'ver_parcela') { const { poligono, ...t } = p.terreno; return t; }
      if (nombre === 'ver_analisis') return p.analisis || this.analizar(p);
      throw new Error('herramienta desconocida: ' + nombre);
    };
    return { definiciones, ejecutar };
  }
  /** relee secretos.json: anota si la clave aparece o desaparece (nunca su valor) y aplica la asignación que dejó una persona */
  revisarSecretos() {
    const { cambioClave } = this.claude.recargar();
    if (cambioClave) {
      this.anotar('cerebro.clave', { datos: { presente: this.claude.clave.presente, fuente: this.claude.clave.fuente } });
      this.actividad('telm', this.claude.clave.presente ? 'Clave de Anthropic presente: los agentes con cerebro Claude ya pueden usarlo (con tope de gasto).' : 'Clave de Anthropic retirada: todos vuelven al cerebro local.', { tipo: 'cerebro' });
    }
    const as = this.claude.cfg.asignacion;
    if (as?.id && !this.E.asignacionesAplicadas.includes(as.id) && Array.isArray(as.agentes)) {
      this.E.asignacionesAplicadas.push(as.id);
      const persona = { id: 'persona-consola', rol: 'direccion', nombre: String(as.por || 'Persona en su consola').slice(0, 60) + ' (herramientas/clave-anthropic.mjs)' };
      for (const a of this.E.agentes) { const nuevo = as.agentes.includes(a.id) ? 'claude' : 'local'; if (a.cerebro !== nuevo) this.cambiarCerebro(a.id, nuevo, persona); }
    }
  }
  /** cambia el cerebro de un agente: lo decide una persona y queda en el libro */
  cambiarCerebro(id, cerebro, persona) {
    const a = this.E.agentes.find((x) => x.id === id); if (!a) fallo(404, 'Agente no encontrado');
    if (!['local', 'claude'].includes(cerebro)) fallo(400, 'Cerebro no válido (local o claude)');
    if (!persona?.nombre) fallo(400, 'Hace falta la persona que lo aprueba');
    const antes = a.cerebro; a.cerebro = cerebro; a.cerebroCambio = { de: antes, a: cerebro, por: persona.nombre, rol: persona.rol, ts: ahora() };
    const plan = this.claude.plan(a);
    this.anotar('agente.cerebro', { actor: { id: persona.id, rol: persona.rol, nombre: persona.nombre }, objeto: a.id, datos: { de: antes, a: cerebro, modelo: cerebro === 'claude' ? plan.modelo : null, esfuerzo: cerebro === 'claude' ? plan.esfuerzo : null, aprueba: persona.nombre } });
    this.actividad(a.id, `${persona.nombre} me asigna el cerebro ${cerebro === 'claude' ? `Claude (${plan.modelo}, esfuerzo ${plan.esfuerzo})` : 'local'}${cerebro === 'claude' && !this.claude.clave.presente ? ': esperaré a que haya clave; mientras, sigo con el local' : ''}`, { tipo: 'cerebro' });
    this.guardar();
    this.emitir({ tipo: 'estado' });
    return { id: a.id, cerebro: a.cerebro, cambio: a.cerebroCambio };
  }

  /** auditoría (Telm): recalcula con otra semilla, revisa fuentes y evidencias, el libro y la cadena */
  auditar(p, por = 'telm') {
    if (!p.simulacion) this.simular(p, 'vera');
    const s = p.simulacion, re = montecarlo(p.genoma, { nSim: 600, semilla: 777 });
    const h = [];
    const dif = Math.abs(re.anual - s.anual);
    if (dif > 0.015) h.push({ nivel: 'grave', texto: `no reproducible: ${pct(dif)} de diferencia con otra semilla` });
    if (p.terreno.evidencia === 'simulado') h.push({ nivel: 'leve', texto: 'la parcela es simulada (sin referencia catastral): no podrá salir del laboratorio' });
    else if (p.terreno.evidenciaSuperficie !== 'documentado') h.push({ nivel: 'leve', texto: `superficie con evidencia «${p.terreno.evidenciaSuperficie}»` });
    h.push({ nivel: 'leve', texto: `precio del suelo con evidencia «${p.terreno.evidenciaPrecio}» (${p.terreno.fuentePrecio || 'referencia de zona'})` });
    h.push({ nivel: 'leve', texto: `venta de referencia de la zona: ${zona(p.terreno.zona).evidencia} (${zona(p.terreno.zona).fuente})` });
    if (p.genoma.mc?.sobreprecio > 0.1) h.push({ nivel: 'leve', texto: `precio ${pct(p.genoma.mc.sobreprecio, 0)} por encima de la referencia` });
    if (p.prediccionRed && Math.abs(p.prediccionRed.anual - s.anual) > 0.05) h.push({ nivel: 'leve', texto: `la red se desvió ${num(Math.abs(p.prediccionRed.anual - s.anual) * 100, 1)} puntos (Monte Carlo manda)` });
    const lv = this.libro.verificar(); if (!lv.ok) h.push({ nivel: 'grave', texto: 'el libro del laboratorio no verifica' });
    const cv = this.verificarCadena(); if (!cv.ok) h.push({ nivel: 'grave', texto: 'la cadena espacial no verifica' });
    if (!cabe(p.genoma.modelo, p.terreno, p.genoma.n)) h.push({ nivel: 'grave', texto: `el modelo no cabe con los límites de trabajo (${pct(URBANISMO.ocupacion, 0)} de ocupación y ${num(URBANISMO.edificabilidad, 1)} m²/m²)` });
    const graves = h.filter((x) => x.nivel === 'grave').length;
    const veredicto = graves ? 'no conforme' : 'conforme con hallazgos';
    p.auditoria = { ts: ahora(), por, veredicto, hallazgos: h, recalculo: { anual: re.anual, cvar5: re.cvar5, probPerdida: re.probPerdida, nSim: 600, semilla: 777 }, libro: { ok: lv.ok, asientos: lv.asientos }, cadena: { ok: cv.ok, bloques: cv.bloques } };
    p.cumplimiento = revisarCumplimiento(p);
    const a = this.anotar('proyecto.auditado', { actor: this.actor(por), objeto: p.id, datos: { veredicto, graves, leves: h.length - graves, recalculoAnual: re.anual } });
    p.asientos.push(a.n);
    this.actividad(por, `Auditoría de ${p.id}: ${veredicto} (${graves} grave${graves === 1 ? '' : 's'}, ${h.length - graves} leve${h.length - graves === 1 ? '' : 's'})`, { a: 'lia', tipo: 'auditoria', ref: p.id });
    if (p.estado === 'en debate') this.#estado(p, 'auditado', por);
    return p.auditoria;
  }

  /** comité de agentes: mayoría a favor y sin veto de auditoría ni de cumplimiento → aprobado (DENTRO del laboratorio) */
  comite(p) {
    const v = Object.values(p.votos);
    const favor = v.filter((x) => x === 'a favor').length, contra = v.filter((x) => x === 'en contra').length;
    // v2: el voto pesa según la reputación de cada agente (sus aciertos frente al consejo), entre 0,5 y 1,5
    const peso = (voto) => Object.entries(p.votos).filter(([, x]) => x === voto).reduce((a, [id]) => a + pesoVoto(this.agente(id)), 0);
    const pesoFavor = peso('a favor'), pesoContra = peso('en contra');
    // pueden vetar: auditoría no conforme, cumplimiento y la financiera (si la cola de riesgo o la rentabilidad no aguantan)
    const veto = p.auditoria?.veredicto === 'no conforme' ? 'auditoría no conforme' : (p.cumplimiento || []).find((c) => c.nivel === 'veto')?.texto
      || (p.votos.vera === 'en contra' ? 'la financiera no lo sostiene (' + (p.debate.filter((d) => d.agente === 'vera').at(-1)?.motivos || []).join('; ') + ')' : null);
    const minimo = Math.min(4, Math.max(3, Math.ceil(v.length * 0.35)));
    const aprobado = !veto && pesoFavor > pesoContra && favor >= minimo;
    const motivo = veto ? `veto: ${veto}` : aprobado ? `${favor} a favor, ${contra} en contra (peso ${num(pesoFavor, 1)} frente a ${num(pesoContra, 1)})` : `sin mayoría suficiente (${favor} a favor, ${contra} en contra; hacen falta ${minimo})`;
    p.comite = { ts: ahora(), favor, contra, abstenciones: v.length - favor - contra, pesoFavor, pesoContra, veto: veto || null, aprobado, motivo, nota: 'Aprobación del comité de agentes DENTRO del laboratorio (simulación). Después decide el consejo de expertos; no sale a la plataforma sin la decisión de una persona.' };
    const a = this.anotar(aprobado ? 'proyecto.aprobado.comite' : 'proyecto.rechazado.comite', { actor: SIS, objeto: p.id, datos: { favor, contra, pesoFavor: +pesoFavor.toFixed(3), pesoContra: +pesoContra.toFixed(3), veto: veto || null } });
    p.asientos.push(a.n);
    // promociones de 3 viviendas o más: antes del consejo, la COMISIÓN DE PROMOCIONES (decisión del usuario, 3-dic-2026)
    this.#estado(p, aprobado ? (p.genoma.n >= UMBRAL_COMISION ? 'en comisión' : 'en consejo') : 'rechazado', 'comité');
    this.actividad('telm', `Comité sobre ${p.id}: ${aprobado ? 'aprobado; pasa al consejo de expertos' : 'rechazado'} (${motivo})`, { a: aprobado ? 'gil' : 'vera', tipo: 'comite', ref: p.id });
    if (!aprobado) {
      // la «verdad» para calibrar no es el rechazo del comité (puede ser un veto equivocado) sino lo que diría el CONSEJO
      // con los números: se le consulta en la sombra, sin cambiar el estado del proyecto
      if (!p.analisis) this.analizar(p);
      const sombra = decidirConsejo({ ...p, cumplimiento: p.cumplimiento || revisarCumplimiento(p), comite: { aprobado: true, motivo: 'consulta en la sombra para calibrar' } });
      p.consejoSombra = { veredicto: sombra.veredicto, favor: sombra.favor, vetos: sombra.vetos };
      this.#calibrarVotos(p, sombra.veredicto !== 'rechazo', 'consejo en la sombra');
    }
    return p.comite;
  }

  /** cada voto de los agentes se puntúa contra la decisión final (consejo o, si no llegó, comité) */
  #calibrarVotos(p, aprobado, quien) {
    const r = [];
    for (const [id, voto] of Object.entries(p.votos)) { const ag = this.E.agentes.find((x) => x.id === id); if (!ag) continue; const ok = calibrar(ag, voto, aprobado); if (ok != null) { r.push(`${ag.nombre} ${ok ? '✓' : '✗'}`); aprender(ag, { exito: ok }); } }
    p.calibracion = { ts: ahora(), aprobado, quien, resultado: r };
    return r;
  }

  /** análisis completo del proyecto (estrés, sensibilidad, equilibrio, CUEVA, procesos y mercado), con huella en el libro */
  analizar(p, por = 'gil') {
    if (!p.simulacion) this.simular(p, 'vera');
    p.analisis = analizar(p, { activos: this.E.proyectos.filter((x) => VIVOS.includes(x.estado)).length });
    const a = this.anotar('proyecto.analizado', { actor: this.actor(por), objeto: p.id, datos: { estresAnual: p.analisis.estres.anual, estresPerdida: p.analisis.estres.probPerdida, caidaVentaMax: p.analisis.equilibrio.caidaVentaMax, encajaCueva: p.analisis.cueva.encaja, evidenciaPrecio: p.analisis.mercado.evidenciaPrecio, huella: sha256(canon(p.analisis)).slice(0, 32), evidencia: 'simulado' } });
    p.asientos.push(a.n);
    return p.analisis;
  }

  /** COMISIÓN DE PROMOCIONES (3 viviendas o más): urbanismo, absorción, producción, riesgo y normativa autorizan antes del consejo */
  comision(p) {
    if (!p.analisis) this.analizar(p);
    const c = decidirComision(p); p.comision = c;
    const a = this.anotar('proyecto.comision', { actor: { id: 'comision', rol: 'comision', nombre: 'Comisión de promociones del laboratorio' }, objeto: p.id, datos: { autoriza: c.autoriza, favor: c.favor, vetos: c.vetos, condiciones: c.condiciones, votos: Object.fromEntries(c.asientos.map((x) => [x.id, x.voto])), viviendas: p.genoma.n } });
    p.asientos.push(a.n);
    this.#estado(p, c.autoriza ? 'en consejo' : 'rechazado', 'comisión');
    if (!c.autoriza) { const sombra = decidirConsejo({ ...p, comision: { autoriza: true, condiciones: [] } }); p.consejoSombra = { veredicto: sombra.veredicto, favor: sombra.favor, vetos: sombra.vetos }; }
    this.actividad('comision', `Comisión de promociones sobre ${p.id} (${p.genoma.n} viviendas): ${c.autoriza ? 'AUTORIZA; pasa al consejo' : 'no autoriza'} (${c.favor} de ${c.asientos.length} a favor${c.vetos.length ? '; veto: ' + c.vetos.join('; ') : ''}).`, { a: c.autoriza ? 'gil' : 'vera', tipo: 'comite', ref: p.id });
    return c;
  }

  /** CONSEJO DE EXPERTOS: aprobación definitiva, condicionada o rechazo (dentro del laboratorio) */
  consejo(p, { cambiarEstado = true, calibrar = true } = {}) {
    if (!p.analisis) this.analizar(p);
    if (!p.cumplimiento) p.cumplimiento = revisarCumplimiento(p);
    // la verificación de la parcela (Catastro, planeamiento, entorno) se mira como está HOY
    { const tv = p.terreno && this.vigente(this.E.terrenos.find((x) => x.id === p.terreno.id)); if (tv?.verificacion) { p.terreno.verificacion = structuredClone(tv.verificacion); if (tv.rc) p.terreno.rc = tv.rc; if (tv.anuncio && p.terreno.anuncio) p.terreno.anuncio = { ...p.terreno.anuncio, sinRC: tv.anuncio.sinRC, ubicacionExacta: tv.anuncio.ubicacionExacta }; /* copias: nunca escribir en el bloque sellado */ } }
    // el suelo se mira como está HOY en la zona (anuncios reales registrados), no como estaba al proponer
    if (p.terreno && p.terreno.evidenciaPrecio !== 'anuncio') { const v = this.valorarTerreno(this.E.terrenos.find((x) => x.id === p.terreno.id)); if (v?.sueloZona) p.terreno.sueloZona = v.sueloZona; }
    p.observatorio = Observatorio.observatorioDe(this, p.genoma.zona);
    const c = decidirConsejo(p);
    p.consejo = c;
    const a = this.anotar('proyecto.consejo', { actor: { id: 'consejo', rol: 'consejo', nombre: 'Consejo de expertos del laboratorio' }, objeto: p.id, datos: { veredicto: c.veredicto, favor: c.favor, contra: c.contra, vetos: c.vetos, condiciones: c.condiciones, votos: Object.fromEntries(c.asientos.map((x) => [x.id, x.voto])) } });
    p.asientos.push(a.n);
    const aprobado = c.veredicto !== 'rechazo';
    const cal = calibrar ? this.#calibrarVotos(p, aprobado, 'consejo') : [];
    if (cambiarEstado) this.#estado(p, aprobado ? 'aprobado' : 'rechazado', 'consejo');
    this.actividad('consejo', `Consejo sobre ${p.id}: ${c.veredicto === 'definitiva' ? 'APROBACIÓN DEFINITIVA' : c.veredicto === 'condicionada' ? 'aprobación condicionada' : 'rechazo'} (${c.favor} a favor${c.vetos.length ? ', veto: ' + c.vetos.join('; ') : ''})${c.condiciones.length ? '. Falta: ' + c.condiciones.join(' · ') : ''}. Calibración: ${cal.join(', ') || '—'}`, { a: aprobado ? 'pau' : 'vera', tipo: 'comite', ref: p.id });
    return c;
  }

  // —— CAMPAÑAS (Pau): captación SIMULADA con inversores sintéticos, dentro del laboratorio ——
  lanzarCampana(p, por = 'pau') {
    if (p.estado !== 'aprobado') fallo(409, 'Solo se lanza campaña de un proyecto aprobado por el comité');
    const objetivo = Math.round(p.simulacion.aportado / 1000) * 1000;
    const c = { id: `C-${String(++this.E.contadores.campana).padStart(4, '0')}`, proyecto: p.id, nombre: p.nombre, estado: 'activa', inicio: ahora(), turnos: 0, objetivo, captado: 0,
      inversores: 0, variantes: mensajesCampana(p).map((v) => ({ ...v, impactos: 0, interesados: 0, compromisos: 0 })), serie: [], evidencia: 'simulado',
      nota: 'Inversores sintéticos del laboratorio: nadie real ve esta campaña ni compromete dinero.' };
    this.E.campanas.push(c); p.campana = c.id;
    const a = this.anotar('campana.lanzada', { actor: this.actor(por), objeto: c.id, datos: { proyecto: p.id, objetivo, variantes: c.variantes.map((v) => v.id), evidencia: 'simulado' } });
    p.asientos.push(a.n);
    this.#estado(p, 'en campaña', por);
    this.actividad(por, `Lanzo la campaña ${c.id} de ${p.id}: objetivo ${eur(objetivo)} (simulada), variantes A/B`, { a: 'lia', tipo: 'campana', ref: c.id });
    this.emitir({ tipo: 'campana', c });
    return c;
  }
  avanzarCampanas() {
    for (const c of this.E.campanas.filter((x) => x.estado === 'activa')) {
      const p = this.E.proyectos.find((x) => x.id === c.proyecto);
      const atractivo = Math.max(0.2, Math.min(1.6, 0.6 + (p.simulacion.anual - 0.06) * 6 - p.simulacion.probPerdida * 3));
      c.turnos++;
      for (const v of c.variantes) {
        const imp = 40 + Math.floor(this.r() * 60);
        const conv = (v.id === 'A' ? 0.06 : 0.08) * atractivo;
        const int = binomial(this.r, imp, conv), comp = binomial(this.r, int, 0.35);
        v.impactos += imp; v.interesados += int; v.compromisos += comp;
        for (let i = 0; i < comp && c.captado < c.objetivo; i++) { c.captado += Math.round((5000 + this.r() * 45000) / 500) * 500; c.inversores++; }
      }
      c.captado = Math.min(c.captado, c.objetivo);
      c.serie.push({ t: c.turnos, captado: c.captado }); if (c.serie.length > 120) c.serie.shift();
      if (c.captado >= c.objetivo || c.turnos >= 60) {
        c.estado = 'cerrada'; c.fin = ahora(); c.resultado = c.captado >= c.objetivo ? 'objetivo alcanzado (simulado)' : `parcial: ${pct(c.captado / c.objetivo, 0)} (simulado)`;
        const mejor = c.variantes.slice().sort((a, b) => b.compromisos / Math.max(1, b.impactos) - a.compromisos / Math.max(1, a.impactos))[0];
        c.ganadora = mejor.id;
        this.anotar('campana.cerrada', { actor: this.actor('pau'), objeto: c.id, datos: { proyecto: p.id, captado: c.captado, objetivo: c.objetivo, inversores: c.inversores, ganadora: mejor.id, evidencia: 'simulado' } });
        this.#estado(p, 'campaña cerrada', 'pau');
        this.actividad('pau', `Campaña ${c.id} cerrada: ${c.resultado}. Gana la variante ${mejor.id}. ${p.id} queda listo para que una persona decida si lo eleva a la dirección.`, { a: 'vera', tipo: 'campana', ref: c.id });
        aprender(this.agente('pau'), { exito: c.captado >= c.objetivo });
      }
      this.emitir({ tipo: 'campana', c });
    }
  }

  // —— SALIDA A LA PLATAFORMA REAL: solo con decisión humana ——
  /** una persona de la dirección eleva un proyecto: crea una propuesta pendiente en la cola de la consola */
  elevar(p, persona, { nota = '' } = {}) {
    if (!['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado)) fallo(409, 'Solo se eleva un proyecto aprobado por el comité del laboratorio');
    if (p.elevacion && p.elevacion.estado !== 'rechazada') fallo(409, 'Este proyecto ya está elevado');
    if (p.terreno.evidencia === 'simulado') fallo(409, p.asociado ? `Esta oferta está sobre una parcela tipo: se eleva su versión sobre la parcela real, ${p.asociado.proyecto}` : 'Proyecto sobre una parcela tipo (hipotética): antes hay que asociarle una parcela real (Ona la busca en Catastro y en los anuncios registrados)');
    // v2: solo con la APROBACIÓN DEFINITIVA del consejo de expertos (los proyectos aprobados antes del consejo lo convocan ahora)
    if (!p.consejo) this.consejo(p, { cambiarEstado: false });
    if (p.consejo.veredicto !== 'definitiva') fallo(409, p.consejo.veredicto === 'condicionada' ? `El consejo dio una aprobación condicionada: falta ${p.consejo.condiciones.join('; ')}. Resuélvelo y vuelve a convocarlo.` : `El consejo de expertos lo rechazó${p.consejo.vetos.length ? ' (' + p.consejo.vetos.join('; ') + ')' : ''}.`);
    const e = { id: `E-${String(++this.E.contadores.elevacion).padStart(4, '0')}`, proyecto: p.id, estado: 'pendiente', ts: ahora(), por: persona.nombre, nota,
      resumen: { nombre: p.nombre, rc: p.terreno.rc, geohash: p.terreno.geohash, anual: p.simulacion.anual, cvar5: p.simulacion.cvar5, probPerdida: p.simulacion.probPerdida, aportado: p.simulacion.aportado, huellaSimulacion: p.simulacion.huella } };
    let prop = null;
    if (this.real?.soc) {
      const soc = this.real.soc;
      prop = { id: `PRP-${String(++soc.E.contadores.prop).padStart(4, '0')}`, tipo: 'laboratorio', ref: e.id, estado: 'pendiente', ts: ahora(), propone: `Laboratorio de IAs · elevado por ${persona.nombre}`,
        texto: `Laboratorio: estudiar «${p.nombre}» (${p.terreno.rc}). Simulado: ${pct(p.simulacion.anual)} anual para el conjunto de inversores, CVaR 5 % ${pct(p.simulacion.cvar5)}. No abre inversión: pasa a estudio.`,
        evidencia: { tipo: 'laboratorio', proyecto: p.id, huella: p.simulacion.huella, evidencia: 'simulado' } };
      soc.E.propuestas.push(prop); soc.guardar();
      this.real.libro?.anotar('laboratorio.elevacion', { actor: { id: persona.id, rol: persona.rol, nombre: persona.nombre }, objeto: prop.id, datos: { elevacion: e.id, proyecto: p.id, rc: p.terreno.rc, huellaSimulacion: p.simulacion.huella } });
      e.propuesta = prop.id;
    }
    this.E.elevaciones.push(e); p.elevacion = e;
    const a = this.anotar('proyecto.elevado', { actor: { id: persona.id, rol: persona.rol, nombre: persona.nombre }, objeto: p.id, datos: { elevacion: e.id, propuesta: e.propuesta || null, nota } });
    p.asientos.push(a.n);
    this.actividad('telm', `${persona.nombre} eleva ${p.id} a la dirección (${e.propuesta || 'sin cola real en este arranque'}). Espera la decisión de una persona.`, { tipo: 'elevacion', ref: p.id });
    this.emitir({ tipo: 'proyecto', p: this.proyectoResumen(p) });
    return e;
  }
  /** decisión humana sobre una elevación (desde la consola o desde el laboratorio) */
  decidirElevacion(idElev, persona, { aprobar, nota = '' }) {
    const e = this.E.elevaciones.find((x) => x.id === idElev); if (!e) fallo(404, 'Elevación no encontrada');
    if (e.estado !== 'pendiente') fallo(409, 'La elevación ya está decidida');
    e.estado = aprobar ? 'aprobada' : 'rechazada'; e.decididaPor = persona.nombre; e.decididaEn = ahora(); e.notaDecision = nota;
    const p = this.E.proyectos.find((x) => x.id === e.proyecto);
    this.anotar(aprobar ? 'elevacion.aprobada' : 'elevacion.rechazada', { actor: { id: persona.id, rol: persona.rol, nombre: persona.nombre }, objeto: e.id, datos: { proyecto: e.proyecto, nota } });
    this.actividad('telm', `La dirección ${aprobar ? 'APRUEBA estudiar' : 'no aprueba'} ${e.proyecto} (${persona.nombre}). ${aprobar ? 'Pasa a estudio de la plataforma: no abre inversión.' : ''}`, { tipo: 'elevacion', ref: e.proyecto });
    if (p) this.emitir({ tipo: 'proyecto', p: this.proyectoResumen(p) });
    return e;
  }

  // —— EL TURNO: lo que hace cada agente en cada vuelta ——
  async turno() {
    this.E.turno++;
    this.revisarSecretos();
    const T = this.E.turno;
    for (const a of this.E.agentes) if (!a.ultima) a.estado = 'trabajando';
    // Neura: muestras de exploración y entrenamiento
    if (this.X.length < 400 || T % 4 === 0) this.muestrasExploracion(this.X.length < 400 ? 8 : 3);
    const h = this.entrenar(3);
    if (h && T % 6 === 0) this.actividad('neura', `Entreno la red ${h.arquitectura.join('-')} con ${num(h.muestras)} escenarios: validación ${num(h.val, 4)}, confianza ${pct(h.confianza, 0)}`, { a: 'vera', tipo: 'red' });
    // Vera: una generación cada 2 turnos
    if (T % 2 === 0) this.generacion();
    // FOCO: un ámbito con objetivo de aprobados sin cumplir concentra a Ona y a Vera hasta cumplirlo
    const F = Ambitos.foco(this);
    if (F) Ambitos.revisarObjetivo(this, F);
    const enFoco = F && !F.objetivo.cumplido ? F : null;
    // Ona: explora Catastro (asíncrono, sin bloquear el turno) donde diga el bandido; en foco, cada 2 turnos y en sus zonas
    if ((enFoco ? T % 2 === 1 : T % 5 === 1) && !this.ocupado.explorar) { this.ocupado.explorar = true; this.explorar(enFoco ? { foco: enFoco } : {}).finally(() => { this.ocupado.explorar = false; }); }
    // Ona: despliega una zona más de cada ámbito activo (capitales, luego municipios de Catastro con CartoCiudad)
    if (T % 6 === 2 && !this.ocupado.despliegue) { this.ocupado.despliegue = true; Ambitos.turnoDespliegue(this).catch((e) => console.error('[laboratorio] despliegue', e)).finally(() => { this.ocupado.despliegue = false; }); }
    // Mar: revisa los frentes y PROPONE ampliaciones (las activa una persona)
    if (T % 25 === 13) Ambitos.sugerirAmpliacion(this).catch(() => {});
    // Vera: propone el mejor candidato verificado si hay hueco
    const activos = this.E.proyectos.filter((p) => VIVOS.includes(p.estado));
    const zonasFoco = enFoco ? new Set(enFoco.zonas) : null;
    if (T % 3 === 0 && activos.length < (enFoco ? 3 : 2)) {
      // primero las parcelas reales (las simuladas no pueden salir del laboratorio), luego por aptitud
      // 0.8: «real» = terreno EN VENTA que cumple los criterios de suelo (urbano por defecto)
      // terreno real EN VENTA que cumple los criterios = 1; parcela tipo (hipotética: se estudia, pero no se aprueba hasta
      // asociarla a un terreno en venta) = 0,5 y va detrás; Catastro sin anuncio = 0 y no se propone
      const real = (g) => { const t = this.E.terrenos.find((x) => x.id === g.terreno); return t?.anuncio && this.cumpleCriterios(t) ? 1 : t?.evidencia === 'simulado' ? 0.5 : 0; };
      const cands = this.evo.candidatos({ anualMin: 0.06 + 0.04 * this.agente('vera').rasgos.rigor }).sort((a, b) => real(b) - real(a) || b.aptitud - a.aptitud)
        .filter((g) => real(g) && !this.E.proyectos.some((p) => p.genoma.terreno === g.terreno && p.genoma.modelo.id === g.modelo.id));
      // el foco (encargo de una persona) tiene prioridad; si allí no hay candidato, pasan las demás zonas activas
      // (siempre antes un terreno en venta que una parcela tipo, esté donde esté)
      const activas = Ambitos.zonasActivas(this), elegir = (L) => (zonasFoco && L.find((g) => zonasFoco.has(g.zona))) || L.find((g) => activas.has(g.zona));
      const c = elegir(cands.filter((g) => real(g) === 1)) || elegir(cands.filter((g) => real(g) < 1));
      if (c) this.proponer(c, 'vera');
    }
    // Vera estudia las parcelas reales: si ninguna tiene proyecto en curso, lleva la mejor al comité (aunque no llegue al umbral)
    if (enFoco ? T % 3 === 1 && activos.length < 3 : T % 9 === 0 && activos.length < 3) this.estudiarParcelasReales(enFoco ? { zonas: enFoco.zonas } : {});
    // Ona: cada 7 turnos busca la parcela REAL para una oferta aprobada sobre parcela tipo (Catastro o anuncio registrado)
    if (T % 7 === 4) this.asociarPendientes(1);
    // el ciclo de cada proyecto avanza un paso por turno
    if (!this.ocupado.debate) { this.ocupado.debate = true; try { await this.#avanzarProyectos(); } finally { this.ocupado.debate = false; } }
    this.avanzarCampanas();
    if (T % 3 === 0) this.guardar();
    this.emitir({ tipo: 'turno', turno: T, resumen: this.resumenCorto() });
  }
  /** optimización rápida sobre las parcelas documentadas en Catastro (muestreo + mutación + Monte Carlo) */
  /**
   * estudio de las parcelas documentadas en Catastro de las zonas activas: para las 2 primeras libres, prueba TODOS los
   * modelos que caben (y 1 o 2 viviendas) con los genes financieros del mejor genoma de su isla, con la misma semilla
   * (comparación justa), y lleva la mejor combinación al comité.
   */
  // una parcela estudiada con el motor antiguo (1 o 2 viviendas) se vuelve a estudiar UNA vez con el de promociones de N
  estudiarParcelasReales({ zonas = null } = {}) {
    const activas = zonas ? new Set(zonas) : Ambitos.zonasActivas(this);
    const reales = this.terrenosUtiles().filter((t) => t.anuncio && activas.has(t.zona)); // terrenos reales EN VENTA
    const libres = reales.filter((t) => !this.E.proyectos.some((p) => p.genoma.terreno === t.id && (VIVOS.includes(p.estado) || (p.origen.startsWith('estudio') && p.motor === MOTOR_PROMOCIONES))));
    if (!libres.length || !this.gen.catalogo?.length) return null;
    let mejor = null, evaluados = 0;
    for (const t of libres.slice(0, 2)) {
      const base = this.evo.islas.get(t.zona)?.poblacion?.[0] || this.evo.poblacion[0] || {};
      const { ventaF, factorObra, equityPct, rate, estructuracion, exito, preferente } = base;
      const r = this.optimizarParcela(t, Object.fromEntries(Object.entries({ ventaF, factorObra, equityPct, rate, estructuracion, exito, preferente }).filter(([, v]) => v != null)), { nSim: 64 });
      evaluados += r.evaluados;
      if (r.mejor) { this.#muestra(rasgos(r.mejor), objetivos(r.mejor.mc)); if (!mejor || r.mejor.aptitud > mejor.aptitud) mejor = r.mejor; }
    }
    if (!mejor) return null;
    const t = this.E.terrenos.find((x) => x.id === mejor.terreno);
    this.actividad('vera', `Estudio las parcelas reales libres (${libres.slice(0, 2).map((x) => x.rc).join(', ')}): pruebo ${evaluados} combinaciones de modelo y viviendas con la misma semilla. La mejor: «${mejor.modelo.nombre}» × ${mejor.n} sobre ${t.rc}, ${pct(mejor.mc.anual)} anual con CVaR ${pct(mejor.mc.cvar5)}. La llevo al comité para que se decida con cifras.`, { a: 'ona', tipo: 'evolucion' });
    return this.proponer(mejor, 'vera', { origen: 'estudio de parcela real (Catastro)' });
  }

  async #avanzarProyectos() {
    for (const p of this.E.proyectos) {
      if (p.estado === 'propuesto') { this.actividad('bru', revisionArquitecto(p), { a: 'vera', tipo: 'arquitectura', ref: p.id }); this.simular(p, 'vera'); this.analizar(p, 'gil'); return; }
      if (p.estado === 'simulado' || p.estado === 'en debate') {
        const sig = ORDEN_DEBATE.find((id) => !p.votos[id] && this.E.agentes.some((a) => a.id === id));
        if (sig) { await this.intervenir(p, sig); return; }
        this.auditar(p, 'telm'); await this.intervenir(p, 'telm'); return;
      }
      if (p.estado === 'auditado') { if (!p.votos.lia || p.debate.filter((d) => d.agente === 'lia').length < 2) await this.intervenir(p, 'lia'); this.comite(p); return; }
      if (p.estado === 'en comisión') { this.comision(p); return; }
      if (p.estado === 'en consejo') { this.consejo(p); return; }
      if (p.estado === 'aprobado' && !p.campana) { this.lanzarCampana(p, 'pau'); return; }
    }
  }

  arrancar() { if (this.reloj) return; this.reloj = setInterval(() => { if (!this.E.pausado) this.turno().catch((e) => console.error('[laboratorio]', e)); }, this.intervalo); this.reloj.unref?.(); }
  parar() { clearInterval(this.reloj); this.reloj = null; this.guardar(); }
  pausar(si) { this.E.pausado = !!si; this.actividad('telm', si ? 'Laboratorio en pausa (decisión de una persona)' : 'Laboratorio en marcha', { tipo: 'control' }); this.guardar(); this.emitir({ tipo: 'estado' }); }

  // —— vistas ——
  proyectoResumen(p) {
    const s = p.simulacion || p.genoma.mc || {};
    return { id: p.id, nombre: p.nombre, estado: p.estado, creado: p.creado, por: p.por, origen: p.origen, terreno: { id: p.terreno.id, rc: p.terreno.rc, geohash: p.terreno.geohash, superficie: p.terreno.superficie, evidencia: p.terreno.evidencia, municipio: p.terreno.municipio, zonaNombre: p.terreno.zonaNombre },
      modelo: { ...p.genoma.modelo, visible: p.genoma.modelo.visible || idVisible(p.genoma.modelo.id) }, n: p.genoma.n, ventaM2: p.genoma.ventaM2, costSqm: p.genoma.costSqm, equityPct: p.genoma.equityPct, rate: p.genoma.rate,
      comisiones: { estructuracion: p.genoma.estructuracion, exito: p.genoma.exito, preferente: p.genoma.preferente },
      sim: s.anual != null ? { anual: s.anual, anualCapital: s.anualCapital, p5: s.p5, cvar5: s.cvar5, probPerdida: s.probPerdida, margen: s.margen, capital: s.capital, aportado: s.aportado, grupo: s.grupo, nSim: s.nSim, histograma: s.histograma, huella: s.huella || null } : null,
      prediccionRed: p.prediccionRed, debate: p.debate, votos: p.votos, auditoria: p.auditoria, cumplimiento: p.cumplimiento, comite: p.comite || null, campana: p.campana, elevacion: p.elevacion, asientos: p.asientos,
      analisis: p.analisis || null, comision: p.comision || null, consejo: p.consejo || null, consejoSombra: p.consejoSombra || null, calibracion: p.calibracion || null, zona: p.genoma.zona, eleccionModelo: p.eleccionModelo || null };
  }
  /**
   * Proyectos APROBADOS por los agentes (comité y, desde la v2, consejo definitivo o condicionado), con su economía del
   * motor del dossier y su riesgo, para la galería de la consola (ordenar y filtrar). Cifras: estimación Monte Carlo.
   */
  aprobados() {
    const ok = this.E.proyectos.filter((p) => ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) && (!p.consejo || p.consejo.veredicto !== 'rechazo') && !this.retirada(p.genoma.terreno));
    const ambitosDe = (zid) => this.E.ambitos.filter((a) => a.zonas.includes(zid)).map((a) => ({ id: a.id, nombre: a.nombre }));
    return ok.map((p) => {
      const g = p.genoma, s = p.simulacion || g.mc || {}, z = zona(g.zona), t = p.terreno;
      let r = null; try { r = calculate(entradaDossier(g)); } catch {}
      return { id: p.id, nombre: p.nombre, estado: p.estado, creado: p.creado, zona: g.zona, zonaNombre: z.id === g.zona ? z.nombre : g.zona, ambitos: ambitosDe(g.zona),
        municipio: t.municipio, rc: t.rc, superficie: t.superficie, parcela: t.evidencia, anuncio: t.anuncio || null, ubicacion: t.ubicacion || (t.rc ? 'exacta (Catastro)' : null),
        asociado: p.asociado || null, asociadoDe: p.asociadoDe || null, buscandoParcela: p.buscandoParcela || null, modelo: { id: g.modelo.id, nombre: g.modelo.nombre, familia: g.modelo.familia, construida: g.modelo.construida, dormitorios: g.modelo.dormitorios }, n: g.n,
        ventaM2: g.ventaM2, costSqm: g.costSqm, evidenciaPrecio: z.evidencia, evidenciaObra: z.evidenciaObra || 'validar',
        ventas: r?.sales ?? null, coste: r?.total ?? null, beneficio: r?.profit ?? null, margen: r?.margin ?? null, meses: r?.months ?? null,
        aportado: s.aportado, anual: s.anual, anualCapital: s.anualCapital, cvar5: s.cvar5, p5: s.p5, probPerdida: s.probPerdida, nSim: s.nSim,
        estres: p.analisis ? { anual: p.analisis.estres.anual, probPerdida: p.analisis.estres.probPerdida } : null, caidaVentaMax: p.analisis?.equilibrio?.caidaVentaMax ?? null,
        consejo: p.consejo ? { veredicto: p.consejo.veredicto, condiciones: p.consejo.condiciones, favor: p.consejo.favor } : null, comision: p.comision ? { autoriza: p.comision.autoriza, favor: p.comision.favor } : null, comite: p.comite ? { favor: p.comite.favor, contra: p.comite.contra } : null,
        elevacion: (() => { const e = this.E.elevaciones.filter((x) => x.proyecto === p.id).at(-1); return e ? { id: e.id, estado: e.estado, operacion: e.operacion || null } : null; })() };
    });
  }
  /**
   * EXPLORADOR DE LA RED: un miembro del conjunto con todos sus pesos y sesgos, y (si se elige) un ejemplo (proyecto o genoma)
   * con sus activaciones capa a capa, la predicción del miembro y del conjunto, lo que dio Monte Carlo y la sensibilidad
   * de la predicción a cada rasgo. Solo lectura.
   */
  explorarRed({ miembro = null, ejemplo = null } = {}) {
    const C = this.red, m = C.miembros.find((x) => x.id === miembro) || C.mejor;
    const r4 = (v) => +v.toFixed(4);
    const ejemplos = [
      ...this.E.proyectos.filter((p) => !['rechazado', 'retirado'].includes(p.estado)).slice(-30).reverse().map((p) => ({ id: p.id, tipo: 'proyecto', nombre: `${p.id} · ${p.nombre}`, estado: p.estado })),
      ...this.evo.poblacion.slice(0, 12).map((g) => ({ id: g.id, tipo: 'genoma', nombre: `${g.id} · ${g.modelo.nombre} (${zona(g.zona).nombre})`, estado: 'población' }))
    ];
    const out = { miembro: m.id, miembros: C.resumenMiembros(), entradas: NOMBRES_RASGOS, salidas: NOMBRES_OBJETIVOS, norm: C.norm, eventos: C.eventos.slice(-20),
      fiabilidad: this.fiabilidad(), confianza: this.E.redConfianza || 0, muestras: this.X.length, ejemplos,
      capas: m.red.capas.map((c) => ({ nIn: c.nIn, nOut: c.nOut, W: c.W.map(r4), b: c.b.map(r4) })), arquitectura: m.red.arquitectura, hp: m.hp, origen: m.origen, val: m.val, ent: m.ent };
    const id = ejemplo || this.E.proyectos.filter((p) => ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado)).at(-1)?.id || this.evo.poblacion[0]?.id;
    const p = this.E.proyectos.find((x) => x.id === id), g = p ? p.genoma : this.evo.poblacion.find((x) => x.id === id);
    if (g) {
      const x = rasgos(g), A = m.red.adelante(x);
      const denorm = (yn) => yn.map((v, j) => v * C.norm.sy[j] + C.norm.my[j]);
      const predM = desdeObjetivos(denorm(A.at(-1))), u = C.incertidumbre(x), predC = desdeObjetivos(u.media);
      const s = p?.simulacion || g.mc || null;
      // sensibilidad: cuánto cambia la TIR anual que predice el conjunto si el rasgo sube 0,25 (en su escala normalizada)
      const sens = x.map((_, i) => { const x2 = x.slice(); x2[i] += 0.25; return { rasgo: NOMBRES_RASGOS[i], delta: desdeObjetivos(C.predecir(x2)).anual - predC.anual }; });
      const legible = [`${g.n} vivienda${g.n > 1 ? 's' : ''}`, `${num(g.precioSuelo)} € de suelo`, `${num(g.modelo.construida, 0)} m² construidos`, `${num(g.ventaM2)} €/m² de venta`, `${num(g.costSqm)} €/m² de obra`,
        `${pct(g.equityPct, 0)} de capital`, `${num(g.rate, 2)} % de tipo`, `${num(g.estructuracion, 2)} % de estructuración`, `${num(g.exito, 1)} % de éxito`, `${num(g.preferente, 1)} % de preferente`,
        `${pct(Math.max(0, g.ventaM2 / (g.ventaRefM2 || g.ventaM2) - 1), 0)} sobre la referencia`, `suelo ${pct(g.precioSuelo / Math.max(1, g.ventaM2 * g.modelo.construida * g.n), 1)} de las ventas`, `venta ${num(g.ventaM2 / Math.max(1, g.costSqm), 2)} × la obra`];
      out.ejemplo = { id, tipo: p ? 'proyecto' : 'genoma', nombre: p ? p.nombre : `${g.modelo.nombre} · ${zona(g.zona).nombre}`, parcela: p ? { rc: p.terreno.rc, evidencia: p.terreno.evidencia, superficie: p.terreno.superficie } : null,
        x: x.map(r4), legible, activaciones: A.map((a) => a.map(r4)), salidaNormalizada: A.at(-1).map(r4), prediccionMiembro: predM, prediccionConjunto: predC, sd: u.sd.map(r4),
        montecarlo: s ? { anual: s.anual, probPerdida: s.probPerdida, cvar5: s.cvar5, margen: s.margen, nSim: s.nSim } : null, sensibilidad: sens.map((q) => ({ ...q, delta: +q.delta.toFixed(5) })) };
    }
    return out;
  }
  resumenRed({ pesos = false } = {}) {
    const ult = this.E.redHistoria.at(-1), C = this.red;
    const o = { arquitectura: C.arquitectura, parametros: C.parametros, confianza: this.E.redConfianza || 0, fiabilidad: this.fiabilidad(), paresCriba: (this.E.cribado || []).length, muestras: this.X.length,
      entradas: NOMBRES_RASGOS, salidas: NOMBRES_OBJETIVOS, r2: ult?.r2 || null, miembros: C.resumenMiembros(), eventos: C.eventos.slice(-12), norm: C.norm,
      ultima: ult || null, historia: this.E.redHistoria.slice(-240).map((h) => ({ t: h.turno, ent: h.ent, val: h.val, f: h.fiabilidad ?? null, c: h.crecimiento ? h.crecimiento.tipo : null, a: h.arquitectura.join('-') })) };
    if (pesos) {
      o.capas = C.capas.map((c) => ({ nIn: c.nIn, nOut: c.nOut, W: c.W.map((w) => +w.toFixed(3)) }));
      const mejor = this.evo.poblacion[0];
      if (mejor) { const x = rasgos(mejor), u = C.incertidumbre(x); o.ejemplo = { genoma: mejor.id, x, activaciones: C.adelante(x).map((a) => a.map((v) => +v.toFixed(3))), prediccion: desdeObjetivos(u.media), sd: u.sd.map((v) => +v.toFixed(4)), mc: mejor.mc ? { anual: mejor.mc.anual, probPerdida: mejor.mc.probPerdida, cvar5: mejor.mc.cvar5 } : null }; }
    }
    return o;
  }
  resumenCorto() {
    const ag = (e) => this.E.proyectos.filter((p) => p.estado === e).length;
    return { turno: this.E.turno, pausado: this.E.pausado, bloques: this.E.terrenos.length, reales: this.E.terrenos.filter((t) => t.evidencia === 'documentado').length, consultas: this.E.consultas.length,
      proyectos: this.E.proyectos.length, aprobados: ag('aprobado') + ag('en campaña') + ag('campaña cerrada'), rechazados: ag('rechazado'), enConsejo: ag('en consejo'), campanasActivas: this.E.campanas.filter((c) => c.estado === 'activa').length,
      generacion: this.evo.generacion, islas: this.evo.islas.size, red: this.red.arquitectura.join('-'), miembrosRed: this.red.miembros.length, confianza: this.E.redConfianza || 0, fiabilidad: this.fiabilidad(),
      ambitosActivos: Ambitos.ambitosActivos(this).length, zonasActivas: Ambitos.zonasActivas(this).size, asientos: this.libro.asientos.length, sellos: this.libro.sellos.length };
  }
  async estado() {
    const claude = await this.claude.estado();
    return {
      formato: FORMATO, aislado: true, resumen: this.resumenCorto(), intervalo: this.intervalo,
      agentes: this.E.agentes.map((a) => ({ id: a.id, nombre: a.nombre, rol: a.rol, titulo: a.titulo, color: a.color, icono: a.icono, lema: a.lema, rasgos: a.rasgos, cerebro: a.cerebro, cerebroCambio: a.cerebroCambio || null,
        plan: this.claude.plan(a), estado: a.estado, nivel: a.nivel, experiencia: a.experiencia, acciones: a.acciones, ultima: a.ultima, reputacion: a.reputacion ?? 0.5, calibracion: a.calibracion || null })),
      externos: this.E.externos, interacciones: this.E.interacciones, actividad: this.E.actividad.slice(-80),
      criteriosSuelo: this.criteriosDe(null), observatorio: this.observatorio(),
      terrenos: this.E.terrenos.map((b) => ({ ...this.bloquePublico(b), claseSuelo: this.claseSuelo(b), enBase: this.cumpleCriterios(b) })), consultas: this.E.consultas.slice(-200), zonas: ZONAS, zonasActivas: [...Ambitos.zonasActivas(this)],
      ambitos: Ambitos.resumenAmbitos(this), referencias: this.E.referencias, consejo: CONSEJO, comision: COMISION,
      proyectos: this.E.proyectos.slice(-40).map((p) => this.proyectoResumen(p)), campanas: this.E.campanas.slice(-20), elevaciones: this.E.elevaciones,
      evolucion: { generacion: this.evo.generacion, migraciones: this.evo.migraciones, islas: this.evo.resumenIslas(), historia: this.evo.historia.slice(-200),
        poblacion: this.evo.poblacion.slice(0, 8).map((g) => ({ id: g.id, terreno: g.terreno, zona: g.zona, modelo: g.modelo.nombre, n: g.n, aptitud: g.aptitud, evals: g.evals || 1, sigma: g.sigma || 1, anual: g.mc?.anual, cvar5: g.mc?.cvar5, probPerdida: g.mc?.probPerdida, ventaM2: g.ventaM2, equityPct: g.equityPct })) },
      red: this.resumenRed(), cadena: this.verificarCadena(), libro: { asientos: this.libro.asientos.length, sellos: this.libro.sellos.length, huellaClave: this.libro.huellaClave },
      conectores: { catastro: { activo: this.conCatastro, fuente: FUENTE_CATASTRO, ...this.catastro.stats, hoy: this.E.catastroDia, presupuestoDiario: this.presupuestoCatastro }, idealista: this.idealista.estado(), generador: this.gen.resumen(), claude,
        territorio: { fuente: 'CartoCiudad (IGN) y lista de municipios de Catastro', activo: !!this.geo.fetch, ...this.geo.stats } },
      urbanismo: URBANISMO
    };
  }
}

// —— utilidades ——
function varianza(Y) {
  if (!Y.length) return 1; const k = Y[0].length; let s = 0;
  for (let j = 0; j < k; j++) { const m = Y.reduce((a, y) => a + y[j], 0) / Y.length; s += Y.reduce((a, y) => a + (y[j] - m) ** 2, 0) / Y.length; }
  return s / k;
}
function binomial(r, n, p) { let k = 0; for (let i = 0; i < n; i++) if (r() < p) k++; return k; }
const capital = (s) => String(s).toLowerCase().replace(/(^|\s|-)\p{L}/gu, (m) => m.toUpperCase());
function revisionArquitecto(p) {
  const m = p.genoma.modelo, t = p.terreno;
  return `Reviso ${p.id} con el motor del generador: «${m.nombre}» (${m.familia}) ${num(m.construida, 1)} m², huella ${num(m.huella, 1)} m², ${m.dormitorios} dorm. × ${p.genoma.n} sobre ${num(t.superficie)} m². Coste del generador ${eur(m.costeM2)}/m².`;
}
/** lo que se le pasa a un cerebro externo (Claude): solo cifras del simulador y del libro, con su evidencia */
export function contextoProyecto(p) {
  const s = p.simulacion || p.genoma.mc || {};
  return { proyecto: p.id, nombre: p.nombre, estado: p.estado,
    terreno: { rc: p.terreno.rc, superficie_m2: p.terreno.superficie, evidencia_superficie: p.terreno.evidenciaSuperficie, precio_eur: p.terreno.precio, evidencia_precio: p.terreno.evidenciaPrecio, municipio: p.terreno.municipio, clase: p.terreno.clase, fuente: p.terreno.fuente },
    casa: { modelo: p.genoma.modelo.nombre, familia: p.genoma.modelo.familia, construida_m2: p.genoma.modelo.construida, viviendas: p.genoma.n, fuente: 'motor del generador (copia del laboratorio)' },
    economia: { venta_eur_m2: p.genoma.ventaM2, obra_eur_m2: p.genoma.costSqm, capital_pct_coste: p.genoma.equityPct, tipo_prestamo_pct: p.genoma.rate, comisiones: { estructuracion: p.genoma.estructuracion, exito: p.genoma.exito, preferente: p.genoma.preferente } },
    simulacion: { evidencia: 'simulado', escenarios: s.nSim, rentabilidad_anual_conjunto: s.anual, rentabilidad_anual_capital: s.anualCapital, percentil5: s.p5, cvar5: s.cvar5, prob_perdida: s.probPerdida, aportado_eur: s.aportado, grupo_spacemed_eur: s.grupo },
    auditoria: p.auditoria ? { veredicto: p.auditoria.veredicto, hallazgos: p.auditoria.hallazgos.map((h) => h.texto) } : null,
    analisis: p.analisis ? { evidencia: 'simulado', estres: p.analisis.estres, caida_venta_max: p.analisis.equilibrio.caidaVentaMax, sensibilidad: p.analisis.sensibilidad.map((x) => ({ factor: x.factor, delta_anual: x.delta })),
      encaja_cueva: p.analisis.cueva.encaja, motivos_cueva: p.analisis.cueva.motivos, precio_zona: { referencia_eur_m2: p.analisis.mercado.ventaRef, evidencia: p.analisis.mercado.evidenciaPrecio, fuente: p.analisis.mercado.fuente } } : null,
    debate_previo: p.debate.slice(-6).map((d) => ({ agente: d.nombre, voto: d.voto, texto: d.texto.slice(0, 300) })) };
}
export { decodificar };
