// CEREBRO CLAUDE (opcional) de los agentes del laboratorio, por la API de Anthropic (Messages API con uso de herramientas).
//
// · Clave: datos/laboratorio/secretos.json → anthropic.apiKey (la escribe `node herramientas/clave-anthropic.mjs`, sin eco)
//   o la variable ANTHROPIC_API_KEY. Se relee sola cuando cambia el fichero: basta con poner la clave, sin reiniciar.
//   La clave NUNCA se devuelve, se imprime ni se anota: solo «presente/ausente» y de dónde sale.
// · Transporte: el SDK oficial (@anthropic-ai/sdk) si está instalado; si no, HTTP directo con fetch (space.med no tiene
//   dependencias). baseURL configurable (anthropic.baseURL o ANTHROPIC_BASE_URL) para probar contra un servidor local.
// · Turno con herramientas REALES del laboratorio (ver el proyecto, simular con Monte Carlo, consultar el libro, verificar el
//   libro y la cadena, ver la parcela). La respuesta final llega por la herramienta `emitir_intervencion` (strict).
// · Tope de gasto: antes de CADA llamada se reserva el peor caso (entrada estimada + max_tokens, a precio de Opus 4.8 por si
//   responde el modelo de respaldo); si no cabe, no se llama. Al llegar al tope el cerebro se apaga y vuelve el local.
//   Además, un máximo de llamadas por hora. Todo (llamadas, gasto, reservas denegadas, errores, apagado) va al libro.
// · Estrategia de modelos (skill claude-api): un solo modelo, claude-opus-5-5 (el más capaz de su gama y más barato que
//   Opus 5 / 4.8), con el ESFUERZO por rol: «high» para quien puede vetar (auditor y cumplimiento), «low» para el resto.
//   Un modelo = una caché y un comportamiento; el ahorro está en el esfuerzo. Se puede cambiar por rol en secretos.json.
import fs from 'node:fs';
import path from 'node:path';

export const MODELO = 'claude-opus-5-5';
export const VERSION_API = '2026-10-21';
const BETA_RESPALDO = 'server-side-fallback-2026-07-01';
/** $ por millón de tokens (entrada, salida). Tabla de la skill claude-api (2026-11). */
export const PRECIOS = { 'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25], 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5], 'claude-fable-5-2': [8, 40] };
const PEOR_CASO = [5, 25]; // reserva: el respaldo del servidor puede responder con Opus 4.8
export const ESTRATEGIA = {
  auditor: { esfuerzo: 'high', maxTokens: 6000, porque: 'puede vetar: revisa cifras, fuentes y libro' },
  compliance: { esfuerzo: 'high', maxTokens: 6000, porque: 'puede vetar: cumplimiento' },
  critico: { esfuerzo: 'high', maxTokens: 6000, porque: 'equipo rojo: busca cómo se rompe el proyecto (su análisis pesa en el consejo)' },
  defecto: { esfuerzo: 'low', maxTokens: 3000, porque: 'intervención breve con cifras del simulador' }
};
const VUELTAS = 5;

const SISTEMA = `Eres un agente del Laboratorio de IAs de space.med (beta aislada): una sociedad de inversión del modelo CUEVA (construcción industrializada en Mallorca, promotora OADAC). En el laboratorio nada toca dinero ni inversores reales: todo es simulación.
Reglas de la casa: cada cifra con su fuente y su evidencia (documentado, validar, simulado, concepto); la IA propone y una persona aprueba; no se promete rentabilidad; no es asesoramiento jurídico ni financiero.
Tienes herramientas del laboratorio: úsalas para comprobar lo que necesites (simular con otra semilla, consultar el libro, verificar la cadena). Cuando termines, llama a «emitir_intervencion» con tu intervención (en español, 2-4 frases, primera persona, desde tu rol, citando solo cifras del contexto o de las herramientas), tu voto y de 1 a 3 motivos.`;

export const HERRAMIENTA_FINAL = {
  name: 'emitir_intervencion', strict: true,
  description: 'Entrega tu intervención final en el debate del comité y tu voto. Llámala una vez, al terminar.',
  input_schema: { type: 'object', additionalProperties: false, required: ['texto', 'voto', 'motivos'],
    properties: { texto: { type: 'string' }, voto: { type: 'string', enum: ['a favor', 'en contra', 'abstención'] }, motivos: { type: 'array', items: { type: 'string' } } } }
};

export class CerebroClaude {
  /** dir: carpeta del laboratorio (para releer secretos.json) · estado: lo guardado · opciones: { fetchFn, sdk } (pruebas) */
  constructor(dir, estado = {}, { fetchFn = globalThis.fetch, sdk } = {}) {
    this.fich = dir ? path.join(dir, 'secretos.json') : null;
    this.fetch = fetchFn;
    this.sdk = sdk; // undefined = sin comprobar · null = no instalado
    this.E = Object.assign({ gastoUsd: 0, reservadoUsd: 0, llamadas: 0, errores: 0, ultima: null, ultimoError: null, apagadoPorTope: false, porAgente: {}, horas: {} }, estado);
    this.E.reservadoUsd = 0;
    this.mtime = -1; this.cfg = {};
    this.recargar();
  }

  /** relee secretos.json si ha cambiado. Devuelve { cambioClave } para que el laboratorio lo anote. */
  recargar() {
    let s = {}, m = 0;
    try { m = fs.statSync(this.fich).mtimeMs; if (m === this.mtime) return { cambioClave: false }; s = JSON.parse(fs.readFileSync(this.fich, 'utf8')); } catch { if (this.mtime === 0) return { cambioClave: false }; }
    this.mtime = m;
    const a = s.anthropic || {};
    const antes = this.clave?.presente;
    const deFichero = typeof a.apiKey === 'string' && a.apiKey.trim().length > 10;
    const deEntorno = !deFichero && !!process.env.ANTHROPIC_API_KEY;
    this.#apiKey = deFichero ? a.apiKey.trim() : deEntorno ? process.env.ANTHROPIC_API_KEY : null;
    this.clave = { presente: !!this.#apiKey, fuente: deFichero ? 'datos/laboratorio/secretos.json' : deEntorno ? 'variable ANTHROPIC_API_KEY' : null, guardada: a.guardada || null };
    this.cfg = {
      tope: Number.isFinite(+a.topeUsd) && +a.topeUsd >= 0 ? +a.topeUsd : 2,
      maxHora: Number.isFinite(+a.maxLlamadasHora) && +a.maxLlamadasHora > 0 ? +a.maxLlamadasHora : 40,
      baseURL: String(a.baseURL || process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, ''),
      transporte: ['sdk', 'fetch'].includes(a.transporte) ? a.transporte : 'auto',
      modelos: a.modelos && typeof a.modelos === 'object' ? a.modelos : {},
      asignacion: a.asignacion || null
    };
    if (this.E.apagadoPorTope && this.E.gastoUsd < this.cfg.tope) this.E.apagadoPorTope = false; // se subió el tope
    return { cambioClave: antes !== undefined && antes !== this.clave.presente };
  }
  #apiKey = null;

  async #cargarSdk() {
    if (this.sdk !== undefined) return this.sdk;
    try { const m = await import('@anthropic-ai/sdk'); this.sdk = m.default || m.Anthropic; } catch { this.sdk = null; }
    return this.sdk;
  }
  async transporte() { if (this.cfg.transporte === 'fetch') return 'fetch'; const sdk = await this.#cargarSdk(); if (sdk) return 'sdk'; return this.cfg.transporte === 'sdk' ? 'sdk (no instalado)' : 'fetch'; }

  /** modelo y esfuerzo de un agente (por id, por rol o por defecto) */
  plan(agente) {
    const e = ESTRATEGIA[agente.rol] || ESTRATEGIA.defecto;
    const modelo = this.cfg.modelos[agente.id] || this.cfg.modelos[agente.rol] || this.cfg.modelos.defecto || MODELO;
    return { modelo, esfuerzo: e.esfuerzo, maxTokens: e.maxTokens, porque: e.porque };
  }

  #llamadasUltimaHora() { const h = new Date().toISOString().slice(0, 13); for (const k of Object.keys(this.E.horas)) if (k !== h) delete this.E.horas[k]; return this.E.horas[h] || 0; }

  async estado() {
    this.recargar();
    const t = await this.transporte();
    const motivo = !this.clave.presente ? 'sin clave: ejecuta en tu consola «node herramientas/clave-anthropic.mjs» (la pide sin mostrarla)'
      : t === 'sdk (no instalado)' ? 'se pidió el SDK y no está instalado (npm install @anthropic-ai/sdk --no-save, o transporte «fetch»)'
        : this.E.gastoUsd >= this.cfg.tope ? `tope de gasto alcanzado (${this.cfg.tope} $): sube el tope con «node herramientas/clave-anthropic.mjs --tope=N»`
          : this.#llamadasUltimaHora() >= this.cfg.maxHora ? `máximo de ${this.cfg.maxHora} llamadas por hora alcanzado` : null;
    const host = (() => { try { return new URL(this.cfg.baseURL).host; } catch { return this.cfg.baseURL; } })();
    return { disponible: !motivo, motivo, clave: { ...this.clave }, transporte: t, servidor: host === 'api.anthropic.com' ? 'api.anthropic.com' : `${host} (personalizado)`,
      modelo: MODELO, estrategia: ESTRATEGIA, modelos: this.cfg.modelos, topeUsd: this.cfg.tope, maxLlamadasHora: this.cfg.maxHora, llamadasHora: this.#llamadasUltimaHora(),
      gastoUsd: this.E.gastoUsd, reservadoUsd: this.E.reservadoUsd, llamadas: this.E.llamadas, errores: this.E.errores, ultima: this.E.ultima, ultimoError: this.E.ultimoError,
      apagadoPorTope: this.E.apagadoPorTope, porAgente: this.E.porAgente, versionApi: VERSION_API };
  }

  async #llamar(cuerpo) {
    const t = await this.transporte();
    if (t === 'sdk') {
      const cliente = new this.sdk({ apiKey: this.#apiKey, baseURL: this.cfg.baseURL, maxRetries: 1, timeout: 120000 });
      const { betas, ...resto } = cuerpo;
      try { return await cliente.beta.messages.create({ ...resto, betas }); }
      catch (e) { throw new Error(e instanceof this.sdk.APIError ? `API ${e.status ?? ''}: ${String(e.message).slice(0, 200)}` : `red: ${e.message}`); }
    }
    const { betas, ...resto } = cuerpo;
    let r;
    try {
      r = await this.fetch(`${this.cfg.baseURL}/v1/messages`, { method: 'POST', signal: AbortSignal.timeout(120000),
        headers: { 'content-type': 'application/json', 'x-api-key': this.#apiKey, 'anthropic-version': VERSION_API, 'anthropic-beta': betas.join(',') }, body: JSON.stringify(resto) });
    } catch (e) { throw new Error(`red: ${e.cause?.code || e.message}`); }
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error(`API ${r.status}: ${String(j?.error?.message || j?.error?.type || 'error').slice(0, 200)}`);
    return j;
  }

  /**
   * Intervención de un agente con herramientas. herramientas = { definiciones: [...], ejecutar(nombre, entrada) }.
   * suceso(tipo, datos): para anotar en el libro. Devuelve { texto, voto, motivos, cerebro: 'claude', … } o null (→ local).
   */
  async intervenir(agente, contexto, herramientas = { definiciones: [], ejecutar: () => { throw new Error('sin herramientas'); } }, suceso = () => {}) {
    const st = await this.estado();
    if (!st.disponible) return null;
    const { modelo, esfuerzo, maxTokens } = this.plan(agente);
    const tools = [...herramientas.definiciones, HERRAMIENTA_FINAL];
    const messages = [{ role: 'user', content: `Tu papel: ${agente.nombre}, ${agente.titulo}. Tu lema: «${agente.lema}».\nContexto del proyecto (JSON):\n${JSON.stringify(contexto)}\n\nComprueba lo que necesites con las herramientas y termina llamando a «emitir_intervencion».` }];
    const usadas = []; let usd = 0;
    const pa = (this.E.porAgente[agente.id] ??= { gastoUsd: 0, llamadas: 0, errores: 0, ultima: null });
    const fallo = (motivo, extra = {}) => { this.E.errores++; pa.errores++; this.E.ultimoError = motivo; suceso('cerebro.error', { motivo, modelo, ...extra }); return null; };
    for (let vuelta = 0; vuelta < VUELTAS; vuelta++) {
      if (this.#llamadasUltimaHora() >= this.cfg.maxHora) return fallo(`máximo de ${this.cfg.maxHora} llamadas por hora`);
      const estimEntrada = Math.ceil((SISTEMA.length + JSON.stringify(tools).length + JSON.stringify(messages).length) / 3) + 500;
      const peor = (estimEntrada * PEOR_CASO[0] + maxTokens * PEOR_CASO[1]) / 1e6;
      if (this.E.gastoUsd + this.E.reservadoUsd + peor > this.cfg.tope) {
        suceso('cerebro.reserva.denegada', { peorCasoUsd: +peor.toFixed(6), gastoUsd: this.E.gastoUsd, topeUsd: this.cfg.tope, vuelta });
        this.E.ultimoError = 'la llamada podría superar el tope de gasto (reserva del peor caso denegada)';
        return null;
      }
      this.E.reservadoUsd += peor;
      const h = new Date().toISOString().slice(0, 13); this.E.horas[h] = (this.E.horas[h] || 0) + 1;
      let r;
      try {
        r = await this.#llamar({ model: modelo, max_tokens: maxTokens, betas: [BETA_RESPALDO], fallbacks: 'default', output_config: { effort: esfuerzo },
          system: SISTEMA, tools, tool_choice: { type: 'auto' }, messages });
      } catch (e) { this.E.reservadoUsd -= peor; return fallo(e.message, { vuelta }); }
      finally { this.E.reservadoUsd = Math.max(0, +(this.E.reservadoUsd).toFixed(9)); }
      this.E.reservadoUsd = Math.max(0, this.E.reservadoUsd - peor);
      const servido = r.model || modelo, [pi, po] = PRECIOS[servido] || PEOR_CASO;
      const ent = (r.usage?.input_tokens || 0) + (r.usage?.cache_creation_input_tokens || 0) * 1.25 + (r.usage?.cache_read_input_tokens || 0) * 0.1, sal = r.usage?.output_tokens || 0;
      const coste = (ent * pi + sal * po) / 1e6;
      usd += coste; this.E.gastoUsd = +(this.E.gastoUsd + coste).toFixed(6); this.E.llamadas++; this.E.ultima = new Date().toISOString();
      pa.gastoUsd = +(pa.gastoUsd + coste).toFixed(6); pa.llamadas++; pa.ultima = this.E.ultima;
      suceso('cerebro.llamada', { modelo, servido, esfuerzo, vuelta, entrada: r.usage?.input_tokens || 0, salida: sal, usd: +coste.toFixed(6), reservaUsd: +peor.toFixed(6), gastoUsd: this.E.gastoUsd, topeUsd: this.cfg.tope, parada: r.stop_reason });
      if (this.E.gastoUsd >= this.cfg.tope && !this.E.apagadoPorTope) { this.E.apagadoPorTope = true; suceso('cerebro.apagado', { gastoUsd: this.E.gastoUsd, topeUsd: this.cfg.tope, nota: 'Tope alcanzado: vuelve el cerebro local.' }); }
      if (r.stop_reason === 'refusal') return fallo('el modelo declinó la petición (refusal)', { categoria: r.stop_details?.category || null });
      if (r.stop_reason === 'max_tokens') return fallo('respuesta cortada por max_tokens');
      const bloques = Array.isArray(r.content) ? r.content : [];
      messages.push({ role: 'assistant', content: bloques });
      const usos = bloques.filter((b) => b.type === 'tool_use');
      const fin = usos.find((u) => u.name === HERRAMIENTA_FINAL.name);
      if (fin) {
        const j = fin.input || {};
        if (typeof j.texto !== 'string' || !j.texto.trim() || !['a favor', 'en contra', 'abstención'].includes(j.voto) || !Array.isArray(j.motivos)) return fallo('intervención final fuera del esquema');
        return { texto: j.texto.slice(0, 900), voto: j.voto, motivos: j.motivos.slice(0, 3).map(String), cerebro: 'claude', modelo: servido, esfuerzo, usd: +usd.toFixed(6), herramientas: usadas, vueltas: vuelta + 1 };
      }
      if (!usos.length) {
        if (vuelta === VUELTAS - 1) break;
        messages.push({ role: 'user', content: 'Termina llamando a la herramienta «emitir_intervencion» con tu intervención y tu voto.' });
        continue;
      }
      const resultados = [];
      for (const u of usos) {
        usadas.push(u.name);
        try { resultados.push({ type: 'tool_result', tool_use_id: u.id, content: JSON.stringify(await herramientas.ejecutar(u.name, u.input || {})) }); }
        catch (e) { resultados.push({ type: 'tool_result', tool_use_id: u.id, content: `Error: ${e.message}`, is_error: true }); }
      }
      messages.push({ role: 'user', content: resultados });
    }
    return fallo(`sin intervención final tras ${VUELTAS} vueltas`);
  }

  exportar() { const { reservadoUsd, ...r } = this.E; return { ...r, reservadoUsd: 0 }; }
}
