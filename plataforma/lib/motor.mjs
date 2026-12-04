// Motor de la demostración (evidencia: SIMULADO). Hace de Manager y de lectores CUEVA:
// mueve piezas por los estados del Manager (solo hacia delante, cápsula proceso/estados-pieza), propone liberaciones cuando
// las piezas lo demuestran, cierra reflexiones vencidas, simula órdenes de otros inversores y propone rentas mensuales.
// En producción, las piezas llegarían del Manager real (GET /piezas, /piezas/<id>/historial-estados) y de las neuronas.
import { siguiente, faseDeEstado, ordenDe } from './cueva.mjs';
import { azar } from './util.mjs';

const LECTORES = {
  C02: { id: 'fab-madrid', nombre: 'Estación de fabricación · planta Madrid' },
  C03: { id: 'qg-r5', nombre: 'Quality gate · lector R5' },
  C04: { id: 'orbita-almacen', nombre: 'Almacén de fábrica · neurona Órbita' },
  C05: { id: 'camion-sm1', nombre: 'Camión SM-1 · lector UHF' },
  C06: { id: 'vector-obra', nombre: 'Neurona de obra · CUEVA Vector' },
  C07: { id: 'vector-poi', nombre: 'Operario CUEVA Vector · Proof of Installation' },
  C08: { id: 'df-cert', nombre: 'Dirección facultativa · certificado' }
};
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export class Motor {
  constructor(soc, { intervalo = 2500, emitir = () => {} } = {}) {
    this.soc = soc; this.intervalo = intervalo; this.emitir = emitir;
    this.r = azar(Date.now() & 0xffffffff);
    this.tick = 0; this.activo = false; this.t = null;
    this.mes = soc.E.distribuciones.length;
  }
  estado() { return { activo: this.activo, intervalo: this.intervalo, tick: this.tick, evidencia: 'simulado' }; }
  arrancar() { if (this.activo) return; this.activo = true; this.t = setInterval(() => { try { this.paso(); } catch (e) { console.error('[motor]', e); } }, this.intervalo); this.t.unref?.(); }
  parar() { this.activo = false; clearInterval(this.t); this.t = null; }

  paso() {
    const soc = this.soc, r = this.r, E = soc.E;
    this.tick++;
    const movidas = [];
    for (const p of E.promociones) {
      if (p.perfil === 'operando' || p.real) continue; // las operaciones reales nunca se simulan
      const st = soc.statsPromo(p);
      // puertas GO/NO-GO: anotar cuándo se abre cada una (una sola vez)
      p.puertasAbiertas ||= [];
      for (const g of st.puertas) if (g.abierta && !p.puertasAbiertas.includes(g.tramo)) {
        p.puertasAbiertas.push(g.tramo);
        soc.libro.anotar('regla.puerta-abierta', { actor: { id: 'motor', rol: 'sistema', nombre: 'Reglas GO/NO-GO' }, objeto: p.id, datos: { tramo: g.tramo, que: g.que, umbral: g.umbral, actual: +g.actual.toFixed(4) } });
        if (g.tramo === 'FAB' && p.perfil === 'captando') { p.perfil = 'fabricando'; soc.libro.anotar('fabrica.orden', { actor: { id: 'motor', rol: 'sistema', nombre: 'Motor de evidencias' }, objeto: p.id, datos: { motivo: `tramo FAB por encima del ${Math.round(g.umbral * 100)} %`, piezas: soc.piezasDe.get(p.id).length } }); }
        this.emitir({ tipo: 'promo', promo: p.id, puerta: g.tramo });
        soc.guardar();
      }
      if (p.perfil === 'captando') continue;
      const pend = soc.piezasDe.get(p.id).filter((x) => x.estado !== 'CERTIFICADA' && ordenDe(siguiente(x.estado)) <= st.maxOrden);
      if (st.porEstado.CERTIFICADA === st.piezas) {
        if (p.perfil !== 'entregando') { p.perfil = 'entregando'; soc.libro.anotar('promocion.obra-terminada', { objeto: p.id, datos: { nota: 'todas las piezas certificadas: lista para entrega (C08)' } }); soc.guardar(); }
        continue;
      }
      if (!pend.length) continue; // detenida por una puerta GO/NO-GO: el capital aún no cubre la siguiente fase
      // flujo secuencial: avanzan sobre todo las casas más adelantadas que aún no han terminado
      pend.sort((a, b) => a.casa - b.casa || ordenDe(b.estado) - ordenDe(a.estado));
      const frente = pend.slice(0, Math.min(pend.length, 70));
      const n = p.perfil === 'montando' ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const x = frente[Math.floor(r() * frente.length)];
        const nuevo = siguiente(x.estado);
        if (!nuevo) continue;
        const a = soc.avanzarPieza(x.id, nuevo, LECTORES[faseDeEstado(nuevo)] || LECTORES.C02);
        if (a) movidas.push({ id: x.id, promo: p.id, casa: x.casa, estado: nuevo, fase: faseDeEstado(nuevo), n: a.n });
      }
      // de vez en cuando, una lectura tardía intenta hacer retroceder una pieza: el libro la registra y la ignora
      if (r() < 0.03) { const x = frente[0]; const ant = x.hist.length > 1 ? x.hist[x.hist.length - 2][0] : null; if (ant) soc.avanzarPieza(x.id, ant, { id: 'lector-tardio', nombre: 'Lectura tardía duplicada' }); }
    }
    if (movidas.length) this.emitir({ tipo: 'piezas', movidas });

    for (const prop of soc.evaluarHitos()) this.emitir({ tipo: 'propuesta', propuesta: prop });
    if (soc.confirmarReflexiones()) this.emitir({ tipo: 'ordenes' });

    // actividad de otros inversores (simulada)
    if (this.tick % 7 === 3 && r() < 0.8) this.#ordenSimulada();

    // rentas: cada ~70 pasos se propone el mes siguiente de Delta Living
    if (this.tick % 70 === 20) {
      for (const t of E.tramos.filter((y) => y.codigo === 'OPE')) {
        const d = new Date(); d.setMonth(d.getMonth() - 6 + this.mes);
        const prop = soc.proponerDistribucion(t.id, `${MESES[d.getMonth()]} ${d.getFullYear()}`);
        if (prop) { this.mes++; this.emitir({ tipo: 'propuesta', propuesta: prop }); }
      }
    }
  }

  #ordenSimulada() {
    const soc = this.soc, r = this.r, E = soc.E;
    const abiertos = E.tramos.filter((t) => t.estado === 'abierto' && soc.statsTramo(t).disponible >= t.minimo);
    if (!abiertos.length) return;
    // la mitad de la actividad va a la promoción que capta (Horta Nord), así la puerta de fábrica se abre durante la demostración
    const horta = abiertos.filter((t) => t.promo === 'HORTA');
    const t = horta.length && r() < 0.55 ? horta[Math.floor(r() * horta.length)] : abiertos[Math.floor(r() * abiertos.length)];
    const cand = E.inversores.filter((x) => x.kyc.estado === 'verificado' && !x.demo && (x.tipo !== 'minorista' || x.test?.superado));
    const x = cand[Math.floor(r() * cand.length)];
    const disp = soc.statsTramo(t).disponible;
    let imp = x.tipo === 'institucional' ? (20 + Math.floor(r() * 120)) * 1000 : x.tipo === 'sofisticado' ? (2 + Math.floor(r() * 30)) * 1000 : (5 + Math.floor(r() * 40)) * 100;
    imp = Math.min(imp, Math.floor(disp / 100));
    if (imp * 100 < t.minimo) return;
    try {
      const o = soc.prepararOrden(x.id, { modalidad: 'tramo', tramo: t.id, importe: imp, metodo: 'sepa' });
      const cons = o.avisos.filter((a) => a.requiereConsentimiento).map((a) => a.id);
      soc.firmarOrden(x.id, o.id, { consentimiento: cons });
      this.emitir({ tipo: 'orden', orden: { id: o.id, inversor: x.nombre, tramo: t.id, importe: o.importe } });
    } catch { /* tramo lleno o reglas: se ignora en la simulación */ }
  }
}
