// Conexión con el MOTOR DEL GENERADOR DE MODELOS (copia del laboratorio en space-med/laboratorio/generador/).
// Se usa como librería, nunca se arranca su servidor ni se toca el original: catálogo de modelos estándar (familias Basic,
// Line, Natura, My Way, tipologías, culturas…), reglas y superficies (core/reglas.mjs → validar), presupuesto orientativo
// (core/presupuesto.mjs) y planos SVG (core/planos.mjs). El agente arquitecto elige con esto qué casa cabe en cada parcela.
// El catálogo se calcula una vez (≈3,5 s, a trozos para no parar el servidor) y se guarda en datos/laboratorio/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { escribirAtomico, sha256 } from '../util.mjs';

export const DIR_GENERADOR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../laboratorio/generador');
const url = (rel) => pathToFileURL(path.join(DIR_GENERADOR, rel)).href;
const FAMILIAS = { basic: 'Basic', line: 'Line', natura: 'Natura', myway: 'My Way' };
/** el id del generador lleva el nombre comercial antiguo como prefijo: aquí se muestra neutro */
export const idVisible = (id) => String(id).replace(/^nanca-/i, 'base-');
const limpiar = (s) => String(s ?? '').replace(/nanca/gi, 'CUEVA');

let mods = null;
async function modulos() {
  if (!mods) mods = Promise.all([import(url('core/estandar.mjs')), import(url('core/reglas.mjs')), import(url('core/presupuesto.mjs')), import(url('core/planos.mjs')), import(url('core/montaje_cueva.mjs'))])
    .then(([e, r, p, pl, mc]) => ({ modelosEstandar: e.modelosEstandar, validar: r.validar, presupuesto: p.presupuesto, plazos: p.plazos, planoPlanta: pl.planoPlanta, despieceCueva: mc.despieceCueva, compatibleCueva: mc.compatibleCueva }));
  return mods;
}

/** huella del motor (para saber si la caché del catálogo sigue valiendo) */
function huellaMotor() {
  const dir = path.join(DIR_GENERADOR, 'core');
  if (!fs.existsSync(dir)) return null;
  // v2 del catálogo (3-dic-2026): añade toneladas y piezas del despiece CUEVA (logística)
  return sha256('catalogo-v2|' + fs.readdirSync(dir).sort().map((f) => f + ':' + fs.statSync(path.join(dir, f)).size).join('|')).slice(0, 16);
}

export class Generador {
  constructor(dirDatos) { this.fich = path.join(dirDatos, 'catalogo-generador.json'); this.catalogo = null; this.estado = 'sin cargar'; this.error = null; this.modelos = null; }

  get disponible() { return fs.existsSync(path.join(DIR_GENERADOR, 'core', 'estandar.mjs')); }

  /** carga el catálogo (de la caché si el motor no ha cambiado) sin bloquear el bucle de eventos */
  async cargar() {
    if (this.catalogo) return this.catalogo;
    if (!this.disponible) { try { const c = JSON.parse(fs.readFileSync(this.fich, 'utf8')); if (c.modelos?.length) { this.estado = 'listo (catálogo calculado; el motor del generador no se publica)'; return (this.catalogo = c.modelos); } } catch {} this.estado = 'sin copia del generador'; return (this.catalogo = []); }
    const huella = huellaMotor();
    try { const c = JSON.parse(fs.readFileSync(this.fich, 'utf8')); if (c.huella === huella && c.modelos?.length) { this.estado = 'listo (caché)'; return (this.catalogo = c.modelos); } } catch {}
    this.estado = 'calculando catálogo';
    try {
      const M = await modulos();
      const lista = M.modelosEstandar(); const out = [];
      for (const m of lista) {
        await new Promise((r) => setImmediate(r));
        try {
          const v = M.validar(m), S = v.superficies, p = M.presupuesto(m);
          // peso de las piezas del despiece CUEVA (placas, baños, paneles…): cuántos camiones hacen falta
          let toneladas = null, piezasCueva = null;
          try { if (M.compatibleCueva(m)) { const pz = M.despieceCueva(m).piezas || []; const t = pz.reduce((a, q) => a + (q.peso || 0) * (q.cuenta || 1), 0); if (t > 0) { toneladas = +t.toFixed(1); piezasCueva = pz.length; } } } catch {}
          if (v.errores || !(S.construida >= 50 && S.construida <= 500)) continue;
          // el motor del dossier es de vivienda unifamiliar (1 o 2 casas): fuera bloques plurifamiliares e interpretaciones de obras de autor
          if (/\b\d+\s+viviendas\b/i.test(m.nombre) || /^Interpretaci/i.test(m.nombre)) continue;
          out.push({ id: m.id, visible: idVisible(m.id), nombre: limpiar(m.nombre), familia: FAMILIAS[m.familia] || m.familia, coleccion: m.coleccion || 'estándar',
            construida: +S.construida.toFixed(2), util: +S.util.toFixed(2), huella: +S.huella.toFixed(2), dormitorios: S.dormitorios, banos: S.banos, plantas: S.nPlantas,
            presupuesto: Math.round(p.total), pem: Math.round(p.pem), costeM2: Math.round(p.total / S.construida), meses: M.plazos(m).total, toneladas, piezasCueva,
            descripcion: limpiar(m.descripcion || '').slice(0, 220) });
        } catch { /* un modelo que no pasa las reglas no entra */ }
      }
      escribirAtomico(this.fich, JSON.stringify({ huella, calculado: new Date().toISOString(), fuente: 'laboratorio/generador/core (estandar, reglas, presupuesto)', modelos: out }));
      this.estado = 'listo';
      return (this.catalogo = out);
    } catch (e) { this.estado = 'error'; this.error = e.message; return (this.catalogo = []); }
  }

  modelo(id) { return this.catalogo?.find((m) => m.id === id || m.visible === id) || null; }

  /**
   * modelos que caben en una parcela: huella × viviendas ≤ 40 % de la parcela y construida × viviendas ≤ 0,7 m²/m²
   * (hipótesis, validar con el planeamiento). Prefiere las familias pedidas y superficies que el motor del dossier admite (50–500 m²).
   */
  queCaben(superficie, { n = 1, familias = null, ocupacion = 0.4, edificabilidad = 0.7, max = 24 } = {}) {
    const c = (this.catalogo || []).filter((m) => m.huella * n <= superficie * ocupacion && m.construida * n <= superficie * edificabilidad && m.construida >= 70 && (!familias || familias.includes(m.familia)));
    return c.sort((a, b) => b.construida - a.construida).slice(0, max);
  }

  /** plano de una planta en SVG (directo del motor del generador) */
  async plano(id, planta = 0) {
    const m0 = this.modelo(id); if (!m0) return null;
    const M = await modulos();
    const m = M.modelosEstandar().find((x) => x.id === m0.id); if (!m) return null;
    const p = M.planoPlanta(m, Math.min(planta, (m.plantas?.length || 1) - 1));
    return limpiar(p.svg);
  }

  resumen() { return { estado: this.estado, error: this.error, modelos: this.catalogo?.length || 0, carpeta: 'laboratorio/generador', familias: [...new Set((this.catalogo || []).map((m) => m.familia))] }; }
}
