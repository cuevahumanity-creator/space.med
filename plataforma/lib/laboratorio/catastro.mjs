// Conector del CATASTRO (Sede Electrónica del Catastro · servicios OVC y WFS INSPIRE públicos, sin clave).
//   · Consulta_RCCOOR_Distancia (coordenadas → parcelas a menos de 50 m)
//   · Consulta_DNPRC (referencia → datos no protegidos: clase, uso, superficie de suelo y construida, tipo de finca)
//   · WFS INSPIRE GetParcel (referencia → superficie gráfica, punto de referencia y polígono en EPSG:4326)
// Solo datos NO protegidos (los públicos de la Sede). Peticiones en cola, una cada ~1,2 s, con caché en disco: el laboratorio
// no martillea el servicio. Evidencia de lo que sale de aquí: «documentado» (fuente: Catastro, con la URL consultada).
import fs from 'node:fs';
import path from 'node:path';
import { escribirAtomico } from '../util.mjs';

const OVC = 'https://ovc.catastro.meh.es';
const UA = { 'User-Agent': 'space.med-laboratorio/0.5 (consulta de datos no protegidos)' };
export const FUENTE = 'Sede Electrónica del Catastro (OVC y WFS INSPIRE, datos no protegidos)';

export class Catastro {
  constructor(dirDatos, { intervalo = 1200, timeout = 15000, fetchFn = globalThis.fetch } = {}) {
    this.fich = path.join(dirDatos, 'cache-catastro.json');
    this.intervalo = intervalo; this.timeout = timeout; this.fetch = fetchFn;
    this.cola = Promise.resolve(); this.ultima = 0;
    this.stats = { peticiones: 0, errores: 0, cache: 0, ultimaError: null, ultimaOk: null };
    try { this.cache = JSON.parse(fs.readFileSync(this.fich, 'utf8')); } catch { this.cache = {}; }
    this.sucio = false;
  }

  guardar() { if (this.sucio) { escribirAtomico(this.fich, JSON.stringify(this.cache)); this.sucio = false; } }

  /** GET con cola, ritmo y caché */
  async #pedir(url, { json = false } = {}) {
    if (this.cache[url]) { this.stats.cache++; return this.cache[url]; }
    const turno = this.cola.then(async () => {
      const espera = this.ultima + this.intervalo - Date.now();
      if (espera > 0) await new Promise((r) => setTimeout(r, espera));
      this.ultima = Date.now(); this.stats.peticiones++;
      const r = await this.fetch(url, { headers: UA, signal: AbortSignal.timeout(this.timeout) });
      if (!r.ok) throw new Error(`HTTP ${r.status} en ${new URL(url).pathname}`);
      const t = await r.text();
      const v = json ? JSON.parse(t) : t;
      this.cache[url] = v; this.sucio = true; this.stats.ultimaOk = new Date().toISOString();
      return v;
    });
    this.cola = turno.catch(() => {});
    try { return await turno; } catch (e) { this.stats.errores++; this.stats.ultimaError = e.message; throw e; }
  }

  /** parcelas a menos de 50 m de un punto (WGS84) */
  async cercanas(lat, lon) {
    const url = `${OVC}/ovcservweb/OVCSWLocalizacionRC/OVCCoordenadas.asmx/Consulta_RCCOOR_Distancia?SRS=EPSG:4326&Coordenada_X=${lon.toFixed(6)}&Coordenada_Y=${lat.toFixed(6)}`;
    const x = await this.#pedir(url);
    const err = (x.match(/<des>([^<]+)<\/des>/) || [])[1];
    if (/<cuerr>[1-9]/.test(x) && err) return { url, parcelas: [], aviso: err };
    const parcelas = [...x.matchAll(/<pcd>([\s\S]*?)<\/pcd>/g)].map((m) => ({
      rc: ((m[1].match(/<pc1>([^<]+)</) || [])[1] || '') + ((m[1].match(/<pc2>([^<]+)</) || [])[1] || ''),
      direccion: (m[1].match(/<ldt>([^<]+)</) || [])[1] || null, distancia: +((m[1].match(/<dis>([^<]+)</) || [])[1] || 0)
    })).filter((p) => p.rc.length === 14);
    return { url, parcelas };
  }

  /** datos no protegidos de una referencia catastral (14 caracteres) */
  async datos(rc) {
    rc = String(rc).toUpperCase().slice(0, 14);
    const url = `${OVC}/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/Consulta_DNPRC?RefCat=${rc}`;
    const j = (await this.#pedir(url, { json: true }))?.consulta_dnprcResult || {};
    if (j.lerr?.length || j.control?.cuerr) return { rc, url, error: j.lerr?.[0]?.des || 'Catastro no devuelve datos' };
    if (j.lrcdnp) { // varios inmuebles: finca con división horizontal (no es un solar)
      const l = j.lrcdnp.rcdnp || [];
      const d = l[0]?.dt || {};
      return { rc, url, inmuebles: l.length, divisionHorizontal: true, municipio: d.nm, provincia: d.np, clase: l[0]?.rc?.cn || null, tipo: 'Finca con varios inmuebles', solar: false };
    }
    const bi = j.bico?.bi || {}, finca = j.bico?.finca || {}, debi = bi.debi || {}, dt = bi.dt || {};
    const out = { rc, url, clase: bi.idbi?.cn || null, uso: debi.luso || null, superficieConstruida: +(debi.sfc || 0), superficieSuelo: +(finca.dff?.ss || 0),
      tipo: finca.ltp || null, ano: debi.ant ? +debi.ant : null, municipio: dt.nm || null, provincia: dt.np || null, direccion: finca.ldt || bi.ldt || null,
      construcciones: (j.bico?.lcons || []).length, cartografia: finca.infgraf?.igraf || null };
    out.solar = esSolar(out);
    return out;
  }

  /** superficie gráfica, punto de referencia y polígono (WFS INSPIRE, EPSG:4326 → orden lat lon) */
  async parcela(rc) {
    rc = String(rc).toUpperCase().slice(0, 14);
    const url = `${OVC}/INSPIRE/wfsCP.aspx?service=wfs&version=2&request=getfeature&STOREDQUERIE_ID=GetParcel&refcat=${rc}&srsname=EPSG::4326`;
    const g = await this.#pedir(url);
    const area = +((g.match(/<cp:areaValue[^>]*>([\d.]+)</) || [])[1] || 0);
    const ref = (g.match(/referencePoint>[\s\S]*?<gml:pos>([^<]+)</) || [])[1];
    const [lat, lon] = ref ? ref.trim().split(/\s+/).map(Number) : [null, null];
    const pos = (g.match(/<gml:posList[^>]*>([^<]+)</) || [])[1];
    const poligono = [];
    if (pos) { const n = pos.trim().split(/\s+/).map(Number); for (let i = 0; i + 1 < n.length; i += 2) poligono.push([+n[i].toFixed(6), +n[i + 1].toFixed(6)]); }
    return { rc, url, area, lat, lon, poligono: simplificar(poligono, 40) };
  }

  /** ficha completa de una referencia: datos + parcela */
  async ficha(rc) {
    const d = await this.datos(rc);
    if (d.error) return d;
    let p = {};
    try { p = await this.parcela(rc); } catch (e) { p = { avisoParcela: e.message }; }
    return { ...d, ...p, urlDatos: d.url, urlParcela: p.url, superficie: d.superficieSuelo || p.area || 0, url: undefined };
  }
}

/** un solar: suelo sin edificar (o sin construcciones), urbano. RU (rústico) no se trata como solar. */
export function esSolar(d) {
  const t = `${d.tipo || ''} ${d.uso || ''}`.toLowerCase();
  if (/suelos? sin edif|solar/.test(t)) return true;
  return d.superficieConstruida === 0 && d.construcciones === 0 && d.clase !== 'RU';
}

function simplificar(p, max) { if (p.length <= max) return p; const paso = p.length / max; return Array.from({ length: max }, (_, i) => p[Math.floor(i * paso)]); }
