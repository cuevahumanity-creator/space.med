// TERRITORIO del laboratorio (v2, 3-dic-2026): de Mallorca a toda España.
// Una persona (o un agente por MCP) encarga «estudia Sóller», «amplía a Girona», «toda la Comunitat Valenciana» o «a nivel
// nacional». Este módulo resuelve el texto a un ámbito y lo DESPLIEGA en zonas de exploración:
//   · comunidades y provincias: tabla propia con códigos INE y la capital de cada provincia (coordenadas de la capital)
//   · municipios: geocodificador oficial CartoCiudad (IGN · Ministerio de Transportes), polígono del núcleo urbano
//   · lista de municipios de una provincia: Catastro (OVC, ConsultaMunicipio) → código INE → CartoCiudad
// Catastro de la DGC no cubre Álava, Gipuzkoa, Bizkaia ni Navarra (catastros forales propios): ahí no se explora solo.
// PRECIOS fuera del programa de Mallorca: referencias de trabajo «concepto» por comunidad (orden de magnitud del laboratorio,
// NO dato oficial). La consulta automática a las estadísticas oficiales falló el 3-dic-2026 (Ministerio: 503/404; INE:
// certificado), así que una persona puede fijar una referencia con fuente (evidencia «validar») y el consejo no da
// aprobación definitiva con precio «concepto».
import fs from 'node:fs';
import path from 'node:path';
import { escribirAtomico } from '../util.mjs';

export const FUENTE_CONCEPTO = 'orden de magnitud del laboratorio para vivienda unifamiliar nueva y suelo urbano (NO es dato oficial: sustituir por valor tasado del Ministerio de Vivienda, una tasación o la API de Idealista)';
export const FUENTE_CARTOCIUDAD = 'CartoCiudad (IGN · Ministerio de Transportes), geocodificador oficial';
export const FUENTE_CAPITALES = 'tabla del laboratorio: capitales de provincia (códigos INE)';

/** comunidades autónomas (código INE) con referencias de trabajo «concepto» (€/m² venta obra nueva unifamiliar · €/m² suelo) */
export const CCAA = [
  { codigo: '01', nombre: 'Andalucía', alias: ['andalucia'], ventaM2: 2300, sueloM2: 180 },
  { codigo: '02', nombre: 'Aragón', alias: ['aragon'], ventaM2: 1900, sueloM2: 120 },
  { codigo: '03', nombre: 'Principado de Asturias', alias: ['asturias'], ventaM2: 2000, sueloM2: 130 },
  { codigo: '04', nombre: 'Illes Balears', alias: ['baleares', 'illes balears', 'islas baleares', 'balears'], ventaM2: 4500, sueloM2: 400, isla: true },
  { codigo: '05', nombre: 'Canarias', alias: ['canarias', 'islas canarias'], ventaM2: 2700, sueloM2: 220, isla: true },
  { codigo: '06', nombre: 'Cantabria', alias: ['cantabria'], ventaM2: 2200, sueloM2: 150 },
  { codigo: '07', nombre: 'Castilla y León', alias: ['castilla y leon', 'castilla leon'], ventaM2: 1700, sueloM2: 100 },
  { codigo: '08', nombre: 'Castilla-La Mancha', alias: ['castilla la mancha', 'castillalamancha'], ventaM2: 1400, sueloM2: 80 },
  { codigo: '09', nombre: 'Cataluña', alias: ['cataluna', 'catalunya', 'cataluña'], ventaM2: 3000, sueloM2: 300 },
  { codigo: '10', nombre: 'Comunitat Valenciana', alias: ['comunitat valenciana', 'comunidad valenciana', 'valenciana', 'pais valencia'], ventaM2: 2200, sueloM2: 180 },
  { codigo: '11', nombre: 'Extremadura', alias: ['extremadura'], ventaM2: 1300, sueloM2: 70 },
  { codigo: '12', nombre: 'Galicia', alias: ['galicia'], ventaM2: 1900, sueloM2: 110 },
  { codigo: '13', nombre: 'Comunidad de Madrid', alias: ['comunidad de madrid'], ventaM2: 3800, sueloM2: 450 },
  { codigo: '14', nombre: 'Región de Murcia', alias: ['region de murcia'], ventaM2: 1700, sueloM2: 120 },
  { codigo: '15', nombre: 'Comunidad Foral de Navarra', alias: ['navarra', 'comunidad foral de navarra'], ventaM2: 2300, sueloM2: 160, foral: true },
  { codigo: '16', nombre: 'País Vasco', alias: ['pais vasco', 'euskadi', 'euskal herria'], ventaM2: 3500, sueloM2: 350, foral: true },
  { codigo: '17', nombre: 'La Rioja', alias: ['comunidad de la rioja'], ventaM2: 1800, sueloM2: 110 },
  { codigo: '18', nombre: 'Ceuta', alias: ['ciudad de ceuta'], ventaM2: 2200, sueloM2: 200 },
  { codigo: '19', nombre: 'Melilla', alias: ['ciudad de melilla'], ventaM2: 2100, sueloM2: 200 }
];

/** provincias (código INE) · comunidad · capital y sus coordenadas · nombre en Catastro (null = catastro foral) */
export const PROVINCIAS = [
  ['01', 'Araba/Álava', '16', 'Vitoria-Gasteiz', 42.8467, -2.6727, null, ['alava', 'araba']],
  ['02', 'Albacete', '08', 'Albacete', 38.9943, -1.8585, 'ALBACETE'],
  ['03', 'Alicante/Alacant', '10', 'Alicante', 38.3452, -0.481, 'ALACANT', ['alicante', 'alacant']],
  ['04', 'Almería', '01', 'Almería', 36.8381, -2.4597, 'ALMERIA'],
  ['05', 'Ávila', '07', 'Ávila', 40.6566, -4.6818, 'AVILA'],
  ['06', 'Badajoz', '11', 'Badajoz', 38.8794, -6.9707, 'BADAJOZ'],
  ['07', 'Illes Balears', '04', 'Palma', 39.5696, 2.6502, 'ILLES BALEARS', ['baleares', 'mallorca']],
  ['08', 'Barcelona', '09', 'Barcelona', 41.3874, 2.1686, 'BARCELONA'],
  ['09', 'Burgos', '07', 'Burgos', 42.3439, -3.6969, 'BURGOS'],
  ['10', 'Cáceres', '11', 'Cáceres', 39.4753, -6.3724, 'CACERES'],
  ['11', 'Cádiz', '01', 'Cádiz', 36.5271, -6.2886, 'CADIZ'],
  ['12', 'Castellón/Castelló', '10', 'Castellón de la Plana', 39.9864, -0.0513, 'CASTELLO', ['castellon', 'castello']],
  ['13', 'Ciudad Real', '08', 'Ciudad Real', 38.9848, -3.9274, 'CIUDAD REAL'],
  ['14', 'Córdoba', '01', 'Córdoba', 37.8882, -4.7794, 'CORDOBA'],
  ['15', 'A Coruña', '12', 'A Coruña', 43.3623, -8.4115, 'A CORUÑA', ['la coruna', 'coruna', 'a coruna']],
  ['16', 'Cuenca', '08', 'Cuenca', 40.0704, -2.1374, 'CUENCA'],
  ['17', 'Girona', '09', 'Girona', 41.9794, 2.8214, 'GIRONA', ['gerona']],
  ['18', 'Granada', '01', 'Granada', 37.1773, -3.5986, 'GRANADA'],
  ['19', 'Guadalajara', '08', 'Guadalajara', 40.6333, -3.1667, 'GUADALAJARA'],
  ['20', 'Gipuzkoa', '16', 'Donostia/San Sebastián', 43.3183, -1.9812, null, ['guipuzcoa']],
  ['21', 'Huelva', '01', 'Huelva', 37.2614, -6.9447, 'HUELVA'],
  ['22', 'Huesca', '02', 'Huesca', 42.1401, -0.4089, 'HUESCA'],
  ['23', 'Jaén', '01', 'Jaén', 37.7796, -3.7849, 'JAEN'],
  ['24', 'León', '07', 'León', 42.5987, -5.5671, 'LEON'],
  ['25', 'Lleida', '09', 'Lleida', 41.6176, 0.62, 'LLEIDA', ['lerida']],
  ['26', 'La Rioja', '17', 'Logroño', 42.4627, -2.445, 'LA RIOJA', ['rioja']],
  ['27', 'Lugo', '12', 'Lugo', 43.0097, -7.5568, 'LUGO'],
  ['28', 'Madrid', '13', 'Madrid', 40.4168, -3.7038, 'MADRID'],
  ['29', 'Málaga', '01', 'Málaga', 36.7213, -4.4214, 'MALAGA'],
  ['30', 'Murcia', '14', 'Murcia', 37.9922, -1.1307, 'MURCIA'],
  ['31', 'Navarra', '15', 'Pamplona/Iruña', 42.8125, -1.6458, null],
  ['32', 'Ourense', '12', 'Ourense', 42.3358, -7.8639, 'OURENSE', ['orense']],
  ['33', 'Asturias', '03', 'Oviedo', 43.3614, -5.8493, 'ASTURIAS'],
  ['34', 'Palencia', '07', 'Palencia', 42.0095, -4.5288, 'PALENCIA'],
  ['35', 'Las Palmas', '05', 'Las Palmas de Gran Canaria', 28.1235, -15.4363, 'LAS PALMAS', ['gran canaria']],
  ['36', 'Pontevedra', '12', 'Pontevedra', 42.431, -8.6446, 'PONTEVEDRA'],
  ['37', 'Salamanca', '07', 'Salamanca', 40.9701, -5.6635, 'SALAMANCA'],
  ['38', 'Santa Cruz de Tenerife', '05', 'Santa Cruz de Tenerife', 28.4636, -16.2518, 'S.C. TENERIFE', ['tenerife', 'sc tenerife']],
  ['39', 'Cantabria', '06', 'Santander', 43.4623, -3.8099, 'CANTABRIA'],
  ['40', 'Segovia', '07', 'Segovia', 40.9429, -4.1088, 'SEGOVIA'],
  ['41', 'Sevilla', '01', 'Sevilla', 37.3891, -5.9845, 'SEVILLA'],
  ['42', 'Soria', '07', 'Soria', 41.7666, -2.479, 'SORIA'],
  ['43', 'Tarragona', '09', 'Tarragona', 41.1189, 1.2445, 'TARRAGONA'],
  ['44', 'Teruel', '02', 'Teruel', 40.3456, -1.1065, 'TERUEL'],
  ['45', 'Toledo', '08', 'Toledo', 39.8628, -4.0273, 'TOLEDO'],
  ['46', 'Valencia/València', '10', 'València', 39.4699, -0.3763, 'VALENCIA', ['valencia']],
  ['47', 'Valladolid', '07', 'Valladolid', 41.6523, -4.7245, 'VALLADOLID'],
  ['48', 'Bizkaia', '16', 'Bilbao', 43.263, -2.935, null, ['vizcaya']],
  ['49', 'Zamora', '07', 'Zamora', 41.5034, -5.7467, 'ZAMORA'],
  ['50', 'Zaragoza', '02', 'Zaragoza', 41.6488, -0.8891, 'ZARAGOZA'],
  ['51', 'Ceuta', '18', 'Ceuta', 35.8894, -5.3213, 'CEUTA'],
  ['52', 'Melilla', '19', 'Melilla', 35.2923, -2.9381, 'MELILLA']
].map(([codigo, nombre, ccaa, capital, lat, lon, catastro, alias = []]) => ({ codigo, nombre, ccaa, capital, lat, lon, catastro, alias }));

export const ccaa = (c) => CCAA.find((x) => x.codigo === c) || null;
export const provincia = (c) => PROVINCIAS.find((x) => x.codigo === c) || null;
export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const NACIONAL = ['espana', 'nacional', 'todo el pais', 'toda espana', 'pais', 'nivel nacional'];
export const NIVELES = ['zona', 'municipio', 'provincia', 'comunidad', 'nacional', 'isla'];

/** resuelve el texto con la tabla propia (sin red). Devuelve candidatos { nivel, codigo, nombre } */
export function resolverLocal(texto, nivel = null) {
  const q = normalizar(texto), out = [];
  if ((!nivel || nivel === 'nacional') && NACIONAL.includes(q)) out.push({ nivel: 'nacional', codigo: 'ES', nombre: 'España' });
  if (!nivel || nivel === 'comunidad') for (const c of CCAA) if ([c.nombre, ...c.alias].some((a) => normalizar(a) === q)) out.push({ nivel: 'comunidad', codigo: c.codigo, nombre: c.nombre });
  if (!nivel || nivel === 'provincia') for (const p of PROVINCIAS) if ([p.nombre, ...p.nombre.split('/'), ...p.alias].some((a) => normalizar(a) === q)) out.push({ nivel: 'provincia', codigo: p.codigo, nombre: p.nombre });
  return out;
}

/** referencia de precios de una zona nueva: la que haya fijado una persona (provincia o comunidad) o la «concepto» de su comunidad */
export function referenciaPrecio({ provincia: pc, ccaa: cc }, referencias = []) {
  const vivas = referencias.filter((r) => !r.retirada && r.ventaM2);
  const r = vivas.filter((x) => x.nivel === 'provincia' && x.codigo === pc).at(-1) || vivas.filter((x) => x.nivel === 'comunidad' && x.codigo === cc).at(-1);
  if (r) return { ventaM2: r.ventaM2, sueloM2: r.sueloM2, evidencia: r.evidencia || 'validar', fuente: `${r.fuente} (fijada por ${r.por} el ${String(r.ts).slice(0, 10)})` };
  const c = ccaa(cc);
  return c ? { ventaM2: c.ventaM2, sueloM2: c.sueloM2, evidencia: 'concepto', fuente: `${c.nombre}: ${FUENTE_CONCEPTO}` } : { ventaM2: 2000, sueloM2: 150, evidencia: 'concepto', fuente: FUENTE_CONCEPTO };
}

// —— COSTE DE OBRA POR REGIÓN (3-dic-2026) ——————————————————————————————————————————————————————
// €/m² de obra de la casa de referencia (Natura, 203 m²); cada modelo escala con su coste del generador (1.825 €/m² la Natura).
//  · Baleares: 2.000 €/m², presupuesto del dossier OADAC R04 (evidencia «validar»).
//  · Península: 1.650 €/m², base fijada por la dirección el 3-dic-2026 «donde no tengamos referencias fiables y reales de
//    mercado» (evidencia «validar»). Una persona la sustituye con un presupuesto regional con fuente.
//  · Canarias, Ceuta y Melilla: sin referencia; se usa la de Baleares como «concepto» hasta tener un presupuesto.
export const COSTE_GENERADOR_NATURA = 1825;
export const OBRA_BALEARES = { obraM2: 2000, evidencia: 'validar', fuente: 'dossier OADAC R04: 2.000 €/m² de obra (Natura, 203 m²)' };
export const OBRA_PENINSULA = { obraM2: 1650, evidencia: 'validar', fuente: 'grandes capitales (Madrid, Barcelona, Bilbao, San Sebastián, Valencia, Málaga y su área de 25 km): base fijada por la dirección el 3-dic-2026 a falta de presupuestos regionales reales' };
export const OBRA_RESTO = { obraM2: 1200, evidencia: 'validar', fuente: 'resto de la Península (capitales y municipios no equiparables a Madrid, Barcelona, Bilbao…): base fijada por la dirección el 3-dic-2026 a falta de presupuestos reales' };
/** grandes capitales «equiparables» (decisión de la dirección: Madrid, Barcelona, Bilbao «etc.»): provincia, capital y radio del área (km) */
export const GRANDES_CAPITALES = [
  { provincia: '28', nombre: 'Madrid', lat: 40.4168, lon: -3.7038 }, { provincia: '08', nombre: 'Barcelona', lat: 41.3874, lon: 2.1686 },
  { provincia: '48', nombre: 'Bilbao', lat: 43.263, lon: -2.935 }, { provincia: '20', nombre: 'Donostia/San Sebastián', lat: 43.3183, lon: -1.9812 },
  { provincia: '46', nombre: 'València', lat: 39.4699, lon: -0.3763 }, { provincia: '29', nombre: 'Málaga', lat: 36.7213, lon: -4.4214 }
].map((c) => ({ ...c, radioKm: 25 }));
const OBRA_SIN_REF = { obraM2: 2000, evidencia: 'concepto', fuente: 'sin presupuesto en esta región: se usa el de Baleares (dossier OADAC R04) como orden de magnitud' };
const NO_PENINSULA = ['04', '05', '18', '19'];
const kmEntre = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
/** ¿está la zona en el área de una gran capital? (si no hay coordenadas, basta con ser la capital de esa provincia) */
export function granCapital({ provincia: pc, lat, lon }) {
  return GRANDES_CAPITALES.find((c) => c.provincia === pc && (lat == null || lon == null || kmEntre(lat, lon, c.lat, c.lon) <= c.radioKm)) || null;
}
/** referencia de coste de obra de una zona: la que fijó una persona (provincia o comunidad) o la base de su región */
export function referenciaObra({ provincia: pc, ccaa: cc, lat = null, lon = null }, referencias = []) {
  const vivas = referencias.filter((r) => !r.retirada && r.obraM2);
  const r = vivas.filter((x) => x.nivel === 'provincia' && x.codigo === pc).at(-1) || vivas.filter((x) => x.nivel === 'comunidad' && x.codigo === cc).at(-1);
  if (r) return { obraM2: r.obraM2, evidencia: r.evidencia || 'validar', fuente: `${r.fuenteObra || r.fuente} (fijada por ${r.por} el ${String(r.ts).slice(0, 10)})` };
  if (cc === '04') return { ...OBRA_BALEARES };
  if (cc && !NO_PENINSULA.includes(cc)) return granCapital({ provincia: pc, lat, lon }) ? { ...OBRA_PENINSULA } : { ...OBRA_RESTO };
  return { ...OBRA_SIN_REF };
}

// —— RED DE PRODUCCIÓN CUEVA (Cerebro de CUEVA: fichas «red:*», evidencia «validar») ———————————————————————
// Solo los nodos con planta activa o en implantación; los «territorios libres» (Valencia, Bilbao, Sevilla, Zaragoza, Málaga,
// A Coruña) no fabrican. Coordenadas: Hub de Menorca (ficha del proyecto, precisión de parcela); Plasencia y Madrid, centro
// urbano (la ficha solo da coordenadas de diagrama).
export const RED_PRODUCCION = [
  { id: 'plasencia', nombre: 'Plasencia', estado: 'activo', lat: 40.0312, lon: -6.0882, nota: 'fabricó las 29 piezas de Piedrahita (136 km, 5 camiones)', fuente: 'Cerebro CUEVA · red:plasencia y caso:piedrahita' },
  { id: 'menorca', nombre: 'Hub de Menorca (Ciutadella)', estado: 'activo', lat: 40.0081144, lon: 3.876585, isla: 'menorca', nota: 'licencia territorial; capacidad 12.000 m²/año', fuente: 'Cerebro CUEVA · red:menorca y proyecto:hub-menorca' },
  { id: 'madrid', nombre: 'Madrid', estado: 'en implantación', lat: 40.4168, lon: -3.7038, nota: 'nave identificada, pendiente de molde (obra Navalcarnero)', fuente: 'Cerebro CUEVA · red:madrid' }
];
/** caso Piedrahita (documentado): 43,34 m³ de hormigón en 5 camiones → ≈ 21,7 t por camión (HA a 2,5 t/m³) */
export const T_POR_CAMION = +((43.34 * 2.5) / 5).toFixed(1);
const haversine = (a, b, c, d) => { const R = 6371, r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
/** nodo de producción más cercano (por carretera ≈ 1,25 × línea recta, «concepto»); avisa si hay que cruzar el mar */
export function logistica(lat, lon, { isla = null } = {}) {
  const opciones = RED_PRODUCCION.map((n) => { const km = haversine(lat, lon, n.lat, n.lon) * 1.25; const mar = !!(isla || n.isla) && (n.isla || null) !== (isla || null); return { ...n, km: Math.round(km), mar }; })
    .sort((a, b) => (a.mar - b.mar) || (a.estado === 'activo' ? 0 : 1) - (b.estado === 'activo' ? 0 : 1) || a.km - b.km);
  return { nodo: opciones[0], alternativas: opciones.slice(1) };
}

/** caja de un MULTIPOLYGON WKT → centro y radio (m) */
export function cajaWkt(wkt) {
  const n = String(wkt || '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) || [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  if (!Number.isFinite(x0)) return null;
  const lat = (y0 + y1) / 2, lon = (x0 + x1) / 2;
  const alto = (y1 - y0) * 111320, ancho = (x1 - x0) * 111320 * Math.cos((lat * Math.PI) / 180);
  return { lat: +lat.toFixed(6), lon: +lon.toFixed(6), radio: Math.round(Math.min(4000, Math.max(350, Math.min(alto, ancho) / 2))) };
}

/** conector CartoCiudad + lista de municipios de Catastro, con cola, ritmo y caché en disco */
export class Geografo {
  constructor(dir, { fetchFn = globalThis.fetch, intervalo = 1100, timeout = 15000 } = {}) {
    this.fich = path.join(dir, 'cache-territorio.json'); this.fetch = fetchFn; this.intervalo = intervalo; this.timeout = timeout;
    this.cola = Promise.resolve(); this.ultima = 0; this.stats = { peticiones: 0, errores: 0, cache: 0, ultimaError: null };
    try { this.cache = JSON.parse(fs.readFileSync(this.fich, 'utf8')); } catch { this.cache = {}; }
  }
  guardar() { if (this.sucio) { escribirAtomico(this.fich, JSON.stringify(this.cache)); this.sucio = false; } }
  async #pedir(url) {
    if (this.cache[url]) { this.stats.cache++; return this.cache[url]; }
    if (!this.fetch) throw new Error('sin conexión configurada');
    const turno = this.cola.then(async () => {
      const espera = this.ultima + this.intervalo - Date.now(); if (espera > 0) await new Promise((r) => setTimeout(r, espera));
      this.ultima = Date.now(); this.stats.peticiones++;
      const r = await this.fetch(url, { headers: { 'User-Agent': 'space.med-laboratorio/0.7 (estudio de suelo)' }, signal: AbortSignal.timeout(this.timeout) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const t = await r.text(); this.cache[url] = t; this.sucio = true; return t;
    });
    this.cola = turno.catch(() => {});
    try { return await turno; } catch (e) { this.stats.errores++; this.stats.ultimaError = e.message; throw e; }
  }
  #jsonp(t) { return JSON.parse(String(t).trim().replace(/^callback\(/, '').replace(/\);?\s*$/, '')); }

  /** busca un municipio o población por nombre; prefiere el NÚCLEO (población) con el mismo nombre que su municipio */
  async municipio(texto, { provincia: pc = null } = {}) {
    const base = 'https://www.cartociudad.es/geocoder/api/geocoder';
    const cands = this.#jsonp(await this.#pedir(`${base}/candidatesJsonp?q=${encodeURIComponent(texto)}&limit=10`)).filter((c) => ['poblacion', 'Municipio'].includes(c.type) && (!pc || c.provinceCode === pc));
    if (!cands.length) return null;
    const q = normalizar(texto);
    const pob = cands.find((c) => c.type === 'poblacion' && normalizar(c.poblacion) === normalizar(c.muni) && normalizar(c.muni) === q) || cands.find((c) => c.type === 'poblacion' && normalizar(c.poblacion) === q);
    const mun = cands.find((c) => c.type === 'Municipio' && normalizar(c.muni) === q) || cands.find((c) => c.type === 'Municipio');
    const elegido = pob || mun || cands[0];
    return this.#ficha(elegido.id, elegido.type, elegido);
  }
  /** otros núcleos de población del mismo municipio (urbanizaciones, pedanías): [{ id, nombre }] */
  async nucleos(texto, ine) {
    const base = 'https://www.cartociudad.es/geocoder/api/geocoder';
    const vistos = new Set(), out = [];
    for (const q of [...new Set([texto, String(texto).replace(/s+des+.*$/i, '')])]) {
      try { for (const c of this.#jsonp(await this.#pedir(`${base}/candidatesJsonp?q=${encodeURIComponent(q)}&limit=15`))) if (c.type === 'poblacion' && c.muniCode === ine && !vistos.has(c.id)) { vistos.add(c.id); out.push({ id: c.id, nombre: c.poblacion, c }); } } catch {}
    }
    return out;
  }
  /**
   * ubica la DIRECCIÓN de un anuncio con el geocodificador oficial de CartoCiudad (IGN), dentro de un municipio:
   *  · calle y número → el portal (punto exacto y, si lo trae, la referencia catastral de la parcela del portal);
   *  · solo la calle → el centro de la calle;  · solo el barrio o la urbanización → el centro del núcleo.
   * Devuelve { lat, lon, tipo: 'portal'|'calle'|'nucleo', rc, texto } o null.
   */
  async direccion(texto, { ine = null, municipio = '' } = {}) {
    const base = 'https://www.cartociudad.es/geocoder/api/geocoder', q = [texto, municipio].filter(Boolean).join(', ');
    let cands = [];
    try { cands = this.#jsonp(await this.#pedir(`${base}/candidatesJsonp?q=${encodeURIComponent(q)}&limit=8`)); } catch { return null; }
    if (ine) cands = cands.filter((c) => c.muniCode === ine);
    const num = String(texto).match(/,[ ]*([0-9]+)/)?.[1] || String(texto).match(/ ([0-9]{1,4})(?![0-9])/)?.[1];
    const portal = cands.find((c) => c.type === 'portal' && c.lat != null && (!num || String(c.portalNumber) === num));
    if (portal && num) return { lat: portal.lat, lon: portal.lng, tipo: 'portal', rc: portal.refCatastral || null, texto: portal.address };
    for (const c of cands.filter((x) => ['callejero', 'poblacion', 'toponimo'].includes(x.type))) {
      try { const f = await this.#ficha(c.id, c.type, c); if (f?.lat != null) return { lat: f.lat, lon: f.lon, tipo: c.type === 'callejero' ? 'calle' : 'nucleo', rc: null, texto: c.address || c.poblacion || q }; } catch {}
    }
    return null;
  }
  /** ficha de un núcleo de población por su id de CartoCiudad */
  poblacion(id, c = {}) { return this.#ficha(id, 'poblacion', c); }
  /** municipio por código INE (5 cifras) y nombre: núcleo con el mismo nombre si existe, si no el término municipal */
  async municipioPorCodigo(ine, nombre) {
    const base = 'https://www.cartociudad.es/geocoder/api/geocoder';
    let elegido = null;
    try {
      const cands = this.#jsonp(await this.#pedir(`${base}/candidatesJsonp?q=${encodeURIComponent(nombre)}&limit=10`));
      elegido = cands.find((c) => c.type === 'poblacion' && c.muniCode === ine && normalizar(c.poblacion) === normalizar(c.muni)) || null;
    } catch {}
    return elegido ? this.#ficha(elegido.id, 'poblacion', elegido) : this.#ficha(ine, 'Municipio', { muniCode: ine, muni: nombre });
  }
  async #ficha(id, tipo, c) {
    const url = `https://www.cartociudad.es/geocoder/api/geocoder/findJsonp?id=${encodeURIComponent(id)}&type=${encodeURIComponent(tipo)}`;
    const f = this.#jsonp(await this.#pedir(url));
    const caja = cajaWkt(f.geom);
    if (!caja) return null;
    return { nombre: f.muni || c.muni, nucleo: tipo === 'poblacion' ? f.poblacion || c.poblacion : null, ine: f.muniCode || c.muniCode, provincia: f.provinceCode || c.provinceCode, provinciaNombre: f.province || c.province,
      ccaa: f.comunidadAutonomaCode || c.comunidadAutonomaCode, ccaaNombre: f.comunidadAutonoma || c.comunidadAutonoma, ...caja, tipo, fuente: FUENTE_CARTOCIUDAD, url };
  }
  /** municipios de una provincia según Catastro (nombre y código INE) */
  async municipiosCatastro(prov) {
    const p = provincia(prov); if (!p?.catastro) return [];
    const x = await this.#pedir(`https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/ConsultaMunicipio?Provincia=${encodeURIComponent(p.catastro)}&Municipio=`);
    return [...x.matchAll(/<muni>([\s\S]*?)<\/muni>/g)].map((m) => {
      const nm = (m[1].match(/<nm>([^<]+)</) || [])[1], cp = (m[1].match(/<loine>\s*<cp>(\d+)</) || [])[1], cm = (m[1].match(/<loine>[\s\S]*?<cm>(\d+)</) || [])[1];
      return nm && cp && cm ? { nombre: nm, ine: cp.padStart(2, '0') + cm.padStart(3, '0') } : null;
    }).filter(Boolean);
  }
}
