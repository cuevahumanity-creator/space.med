// Adaptador de la API OFICIAL de Idealista (https://developers.idealista.com). PREPARADO y DESACTIVADO hasta que el usuario
// aporte su clave en datos/laboratorio/secretos.json → { "idealista": { "apiKey": "...", "secreto": "..." } }.
// · Autenticación OAuth 2.0 de cliente (client_credentials): POST https://api.idealista.com/oauth/token (Basic apiKey:secreto).
// · Búsqueda: POST https://api.idealista.com/3.5/es/search (formulario) con center, distance, operation, propertyType…
// · Uso en el laboratorio: COMPARABLES de precio (€/m² de vivienda en venta alrededor de cada parcela) → referencia de venta con
//   evidencia «validar». Los tipos de inmueble que admite la API dependen del acuerdo con Idealista: se configura en secretos.
// · NADA DE SCRAPING: el portal lo prohíbe en sus condiciones. Sin clave, este adaptador no hace ninguna petición.

export const FUENTE = 'API oficial de Idealista (developers.idealista.com)';
const BASE = 'https://api.idealista.com';

export class Idealista {
  constructor(secretos = {}, { fetchFn = globalThis.fetch, limiteMes = 100 } = {}) {
    const s = secretos.idealista || {};
    this.apiKey = s.apiKey || process.env.IDEALISTA_API_KEY || null;
    this.secreto = s.secreto || process.env.IDEALISTA_SECRET || null;
    this.propertyType = s.propertyType || 'homes';
    this.fetch = fetchFn; this.token = null; this.caduca = 0;
    this.limiteMes = s.limiteMes || limiteMes; this.usadas = 0;
  }

  get activo() { return !!(this.apiKey && this.secreto); }
  estado() {
    return this.activo
      ? { activo: true, texto: `Activo (API oficial, ${this.usadas}/${this.limiteMes} peticiones este arranque)`, propertyType: this.propertyType }
      : { activo: false, texto: 'Desactivado: falta la clave de la API oficial (datos/laboratorio/secretos.json → idealista.apiKey y idealista.secreto). Sin scraping.' };
  }

  async #token() {
    if (this.token && Date.now() < this.caduca) return this.token;
    const basic = Buffer.from(`${encodeURIComponent(this.apiKey)}:${encodeURIComponent(this.secreto)}`).toString('base64');
    const r = await this.fetch(`${BASE}/oauth/token`, { method: 'POST', headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: 'grant_type=client_credentials&scope=read', signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`Idealista: autenticación rechazada (HTTP ${r.status})`);
    const j = await r.json();
    this.token = j.access_token; this.caduca = Date.now() + Math.max(60, (j.expires_in || 3600) - 60) * 1000;
    return this.token;
  }

  /** comparables en venta a `distancia` metros de un punto. Devuelve €/m² mediano y los anuncios (id, precio, m², url). */
  async comparables({ lat, lon, distancia = 1500, maxItems = 50 }) {
    if (!this.activo) throw Object.assign(new Error(this.estado().texto), { estado: 412 });
    if (this.usadas >= this.limiteMes) throw new Error('Idealista: alcanzado el tope de peticiones configurado');
    const token = await this.#token();
    const form = new URLSearchParams({ country: 'es', operation: 'sale', propertyType: this.propertyType, center: `${lat},${lon}`, distance: String(distancia), maxItems: String(maxItems), numPage: '1', locale: 'es', order: 'distance', sort: 'asc' });
    this.usadas++;
    const r = await this.fetch(`${BASE}/3.5/es/search`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: form, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`Idealista: búsqueda rechazada (HTTP ${r.status})`);
    const j = await r.json();
    const anuncios = (j.elementList || []).filter((e) => e.price > 0 && e.size > 0).map((e) => ({ id: e.propertyCode, precio: e.price, m2: e.size, eurM2: e.price / e.size, url: e.url, tipo: e.propertyType, municipio: e.municipality }));
    const ord = anuncios.map((a) => a.eurM2).sort((a, b) => a - b);
    return { fuente: FUENTE, evidencia: 'validar', n: anuncios.length, medianaEurM2: ord.length ? ord[Math.floor(ord.length / 2)] : null, anuncios, consultado: new Date().toISOString() };
  }
}
