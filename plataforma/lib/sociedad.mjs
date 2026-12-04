// El estado vivo de space.med: promociones CUEVA, tramos, piezas, inversores, órdenes, posiciones, custodia y cumplimiento.
// Todo lo que cambia deja un asiento en el Libro (lib/libro.mjs). La IA y el motor PROPONEN; una persona APRUEBA (regla CUEVA).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { escribirAtomico, fallo, ahora, DIA, canon, sha256, eur } from './util.mjs';
import { ordenDe, puedeAvanzarDesde, faseDeEstado, FASES, ESTADOS, SECUENCIA, TRAMOS, PUERTAS } from './cueva.mjs';
import { raizMerkle } from './libro.mjs';
import { sembrar } from './semilla.mjs';
import { sembrarDerivados, sembrarPuenteOadac } from './derivados.mjs';
import { sembrarOperaciones, aplicarFinanciacionCompleta, aplicarOadac } from './operaciones.mjs';
import { recuperarDireccion, esDireccion, checksum, mensajeSiwe } from '../public/comun/cripto/eth.mjs';

export const REFLEXION_DIAS = 4;            // ECSP art. 22 (validar)
export const UMBRAL_AVISO_EUR = 1000;       // ECSP art. 21.7: el mayor de 1.000 € o el 5 % del patrimonio (validar)
export const UMBRAL_ORIGEN_FONDOS = 1000000; // 10.000 € en céntimos: pedir justificante (criterio interno, concepto)
const ESTADOS_VIVOS = new Set(['viva', 'reflexion']);

export const TEST = [
  { p: '¿Puedo perder todo el capital invertido en un tramo?', o: ['No, está garantizado', 'Sí, puedo perderlo todo o en parte', 'Solo si vendo antes'], ok: 1 },
  { p: 'Las inversiones de space.med, ¿están cubiertas por el Fondo de Garantía de Depósitos?', o: ['Sí', 'No'], ok: 1 },
  { p: '¿Puedo vender mi participación cuando quiera?', o: ['Sí, siempre hay comprador', 'No necesariamente: puede no haber liquidez antes del vencimiento'], ok: 1 },
  { p: 'Un tramo con riesgo 6 sobre 7, frente a uno con riesgo 3…', o: ['Tiene más probabilidad de pérdida', 'Es más seguro', 'Es igual'], ok: 0 },
  { p: 'Diversificar entre tramos y promociones…', o: ['Aumenta el riesgo', 'Reduce el riesgo de concentración'], ok: 1 },
  { p: 'Un retorno objetivo del 9 % anual es…', o: ['Un pago asegurado', 'Una previsión que puede no cumplirse'], ok: 1 },
  { p: 'En space.med el dinero de un tramo se libera al promotor…', o: ['Todo al principio', 'Por hitos, cuando las piezas y la obra lo demuestran'], ok: 1 },
  { p: 'Si soy inversor no sofisticado, tras firmar tengo…', o: ['4 días para revocar sin penalización', 'Ningún plazo'], ok: 0 },
  { p: 'Las cifras marcadas «concepto»…', o: ['Están auditadas', 'Son hipótesis sin fuente verificada todavía'], ok: 1 },
  { p: '¿Conviene invertir en esto el dinero que necesitaré a corto plazo?', o: ['Sí', 'No'], ok: 1 }
];

export class Sociedad {
  constructor(dir, libro) {
    this.dir = dir;
    this.libro = libro;
    this.fich = path.join(dir, 'estado.json');
    this.retos = new Map();
    this.sucio = false;
    if (fs.existsSync(this.fich)) {
      this.E = JSON.parse(fs.readFileSync(this.fich, 'utf8'));
    } else {
      const { E, asientosSemilla } = sembrar();
      this.E = E;
      this.libro.anotar('libro.genesis', { objeto: 'space.med', datos: { formato: 'spacemed-libro/1', clavePublica: this.libro.pubPem, nota: 'Apertura del libro mayor de space.med' } });
      for (const a of asientosSemilla) this.libro.anotar(a.tipo, { actor: { id: 'semilla', rol: 'sistema', nombre: 'Siembra de la demostración' }, objeto: a.objeto, datos: a.datos });
      this.#indices();
      this.#hitosIniciales();
      this.libro.sellar();
      this.guardar(true);
    }
    this.#indices();
    // migración v0.2 (Labs beta): añade vehículos derivados, mercado secundario y notificaciones sin tocar lo que ya hay
    this.E.contadores.not ||= 0;
    this.E.notificaciones ||= [];
    if (!this.E.derivados) {
      this.libro.anotar('sistema.migracion', { objeto: 'space.med', datos: { version: '0.2.0', que: 'Labs beta: modelos derivados, mercado secundario y notificaciones' } });
      sembrarDerivados(this);
      this.guardar(true);
    }
    // migración v0.3: operaciones reales del programa OADAC Mallorca (dossier R04)
    this.E.expedientes ||= {}; this.E.intereses ||= [];
    if (!this.E.promociones.some((p) => p.real)) {
      this.libro.anotar('sistema.migracion', { objeto: 'space.med', datos: { version: '0.3.0', que: 'Operaciones reales: Bellavista y Badia Blava (dossier OADAC Mallorca R04)' } });
      sembrarOperaciones(this);
    }
    // v0.4: decisión del promotor, financiación completa en la plataforma (sin capital de la promotora)
    if (!this.E.financiacionCompleta) aplicarFinanciacionCompleta(this);
    if (!this.E.derivados.some((v) => v.tipo === 'puente')) sembrarPuenteOadac(this);
    // v0.5: OADAC como promotora, beneficio íntegro a inversores y servicios del grupo space.med
    if (!this.E.oadac) aplicarOadac(this);
  }

  reindexar() { this.#indices(); }

  #indices() {
    const E = this.E;
    this.inv = new Map(E.inversores.map((x) => [x.id, x]));
    this.tra = new Map(E.tramos.map((x) => [x.id, x]));
    this.pro = new Map(E.promociones.map((x) => [x.id, x]));
    this.pie = new Map(E.piezas.map((x) => [x.id, x]));
    this.piezasDe = new Map();
    for (const p of E.piezas) { if (!this.piezasDe.has(p.promo)) this.piezasDe.set(p.promo, []); this.piezasDe.get(p.promo).push(p); }
  }

  guardar(ya = false) {
    this.sucio = true;
    if (ya) { escribirAtomico(this.fich, JSON.stringify(this.E)); this.sucio = false; return; }
    if (this.tGuardar) return;
    this.tGuardar = setTimeout(() => { this.tGuardar = null; if (this.sucio) { escribirAtomico(this.fich, JSON.stringify(this.E)); this.sucio = false; } }, 1500);
    this.tGuardar.unref?.();
  }

  // ———————————————————————————— proyecciones ————————————————————————————
  posicionesDeTramo(tid) { return this.E.posiciones.filter((p) => p.tramo === tid); }

  statsTramo(t) {
    let confirmado = 0, reflexion = 0; const invs = new Set();
    for (const p of this.E.posiciones) if (p.tramo === t.id) { if (p.estado === 'reflexion') reflexion += p.importe; else confirmado += p.importe; invs.add(p.inversor); }
    const captado = confirmado + reflexion;
    return { captado, confirmado, reflexion, liberado: t.liberado, custodia: Math.max(0, confirmado - t.liberado), inversores: invs.size,
      pct: t.objetivo ? Math.min(1, captado / t.objetivo) : 0, disponible: Math.max(0, t.objetivo - captado) };
  }

  tramoPublico(t) {
    const s = this.statsTramo(t);
    const progreso = this.progresoHitos(t);
    return { ...t, ...s, hitos: t.hitos.map((h, i) => ({ ...h, progreso: progreso[i] })) };
  }

  progresoHitos(t) {
    const piezas = this.piezasDe.get(t.promo) || [];
    return t.hitos.map((h) => {
      if (h.cond.tipo !== 'piezas') return { tipo: 'manual', que: h.cond.que, cumple: h.estado !== 'pendiente' };
      const umbral = ordenDe(h.cond.estado);
      const n = piezas.filter((p) => ordenDe(p.estado) >= umbral).length;
      const frac = piezas.length ? n / piezas.length : 0;
      return { tipo: 'piezas', estado: h.cond.estado, fraccion: h.cond.fraccion, actual: +frac.toFixed(4), piezas: n, total: piezas.length, cumple: frac >= h.cond.fraccion - 1e-9 };
    });
  }

  statsPromo(p) {
    const piezas = this.piezasDe.get(p.id) || [];
    const porEstado = {}, porFase = Object.fromEntries(FASES.map((f) => [f.code, 0]));
    let suma = 0;
    const casas = Array.from({ length: p.casas }, () => ({ suma: 0, n: 0 }));
    for (const x of piezas) {
      porEstado[x.estado] = (porEstado[x.estado] || 0) + 1;
      porFase[faseDeEstado(x.estado)]++;
      const o = ordenDe(x.estado); suma += o;
      casas[x.casa - 1].suma += o; casas[x.casa - 1].n++;
    }
    const progreso = piezas.length ? suma / (piezas.length * 17) : 0;
    let fase = 'C01';
    if (p.perfil === 'operando' || progreso >= 0.999) fase = p.modelo === 'renta' ? 'C09' : 'C08';
    else { const ordenadas = piezas.map((x) => ordenDe(x.estado)).sort((a, b) => a - b); const med = ordenadas[Math.floor(ordenadas.length / 2)] ?? 0; fase = faseDeEstado(SECUENCIA.find((e) => ordenDe(e) === med) || 'NO_ASIGNADA'); }
    const tramos = this.E.tramos.filter((t) => t.promo === p.id).map((t) => this.tramoPublico(t));
    const objetivo = tramos.reduce((a, t) => a + t.objetivo, 0), captado = tramos.reduce((a, t) => a + t.captado, 0);
    const liberado = tramos.reduce((a, t) => a + t.liberado, 0), custodia = tramos.reduce((a, t) => a + t.custodia, 0);
    const abiertos = tramos.filter((t) => t.estado === 'abierto' && t.disponible > 0);
    const pesoAb = abiertos.reduce((a, t) => a + t.disponible, 0);
    const retornoCompleta = pesoAb ? abiertos.reduce((a, t) => a + t.retorno.valor * t.disponible, 0) / pesoAb : null;
    const riesgoCompleta = pesoAb ? Math.round(abiertos.reduce((a, t) => a + t.riesgo * t.disponible, 0) / pesoAb) : null;
    const puertas = p.perfil === 'operando' || p.real ? [] : PUERTAS.map((g) => { const t = tramos.find((x) => x.codigo === g.tramo); const actual = t ? t.pct : 1; return { ...g, actual, abierta: actual >= g.umbral - 1e-9, limiteOrden: ordenDe(g.limite) }; });
    const maxOrden = Math.min(17, ...puertas.filter((g) => !g.abierta).map((g) => g.limiteOrden));
    const fab = puertas.find((g) => g.tramo === 'FAB');
    const puerta = fab && p.perfil === 'captando' ? { umbral: fab.umbral, actual: fab.actual, abierta: fab.abierta } : null;
    return {
      piezas: piezas.length, porEstado, porFase, progreso: +progreso.toFixed(4), fase,
      casasProgreso: casas.map((c) => (c.n ? +(c.suma / (c.n * 17)).toFixed(3) : 0)),
      objetivo, captado, liberado, custodia, pct: objetivo ? captado / objetivo : 0, inversores: new Set(this.E.posiciones.filter((x) => tramos.some((t) => t.id === x.tramo)).map((x) => x.inversor)).size,
      completa: abiertos.length ? { retorno: +retornoCompleta.toFixed(2), riesgo: riesgoCompleta, tramos: abiertos.map((t) => t.id), disponible: pesoAb, evidencia: 'concepto', fuente: 'media de los tramos abiertos ponderada por lo que queda por captar' } : null,
      puertaFabrica: puerta, puertas, maxOrden, tramos
    };
  }

  promocion(id, { piezas = false } = {}) {
    const p = this.pro.get(id); if (!p) fallo(404, 'Promoción no encontrada');
    const out = { ...p, ...this.statsPromo(p) };
    if (piezas) out.listaPiezas = (this.piezasDe.get(id) || []).map((x) => ({ id: x.id, casa: x.casa, tipo: x.tipo, nivel: x.nivel, formato: x.formato, nombreJ: x.nombreJ, estado: x.estado, orden: ordenDe(x.estado), tag: x.tag, ts: x.hist.at(-1)?.[1] }));
    return out;
  }
  promociones() { return this.E.promociones.map((p) => { const s = this.statsPromo(p); return { ...p, ...s, tramos: s.tramos.map(({ hitos, ...t }) => ({ ...t, hitosHechos: hitos.filter((h) => h.estado === 'aprobado').length, hitos: hitos.length })) }; }); }

  pieza(id) {
    const x = this.pie.get(id); if (!x) fallo(404, 'Pieza no encontrada');
    const p = this.pro.get(x.promo);
    const dpp = { formato: 'cueva-dpp/1', id: x.id, tag: x.tag, producto: `Placa ${x.nombreJ} · ${x.tipo}`, promocion: p.nombre, casa: x.casa, genoma: p.genoma, historial: x.hist };
    return { ...x, orden: ordenDe(x.estado), fase: faseDeEstado(x.estado), promocion: { id: p.id, nombre: p.nombre }, dpp, huellaDpp: sha256(canon(dpp)),
      asientos: this.libro.consultar({ tipo: 'pieza', objeto: x.id, limite: 30 }).asientos.map((a) => ({ n: a.n, ts: a.ts, tipo: a.tipo, datos: a.datos, hash: a.hash })) };
  }

  valorPosicion(pos) {
    const t = this.tra.get(pos.tramo);
    const fin = pos.estado === 'amortizada' ? Date.parse(pos.amortizadaEn) : Date.now();
    const anos = Math.max(0, Math.min((fin - Date.parse(pos.desde)) / (365 * DIA), t.plazo / 12));
    const devengado = pos.estado === 'reflexion' ? 0 : Math.round(pos.importe * (t.retorno.valor / 100) * anos);
    const distribuido = this.E.distribuciones.filter((d) => d.estado === 'pagada' && d.tramo === pos.tramo).reduce((a, d) => a + (d.porPosicion?.[pos.id] || 0), 0);
    return { devengado, distribuido, valor: pos.importe + devengado - (t.codigo === 'OPE' ? distribuido : 0) };
  }

  kpis() {
    const E = this.E;
    let captado = 0, liberado = 0, custodia = 0, reflexion = 0, objetivoAbierto = 0;
    for (const t of E.tramos) { const s = this.statsTramo(t); captado += s.captado; liberado += t.liberado; custodia += s.custodia; reflexion += s.reflexion; if (t.estado === 'abierto') objetivoAbierto += s.disponible; }
    const vivas = E.posiciones.filter((p) => ESTADOS_VIVOS.has(p.estado));
    const pesoR = vivas.reduce((a, p) => a + p.importe, 0);
    const retornoMedio = pesoR ? vivas.reduce((a, p) => a + p.importe * this.tra.get(p.tramo).retorno.valor, 0) / pesoR : 0;
    const activos = new Set(vivas.map((p) => p.inversor));
    const piezas = E.piezas.length, certificadas = E.piezas.filter((p) => p.estado === 'CERTIFICADA').length;
    const hoy = Date.now() - DIA;
    // serie de captación acumulada por semana (órdenes no revocadas)
    const ords = E.ordenes.filter((o) => o.estado !== 'revocada' && o.estado !== 'preparada').map((o) => [Date.parse(o.firmada || o.creada), o.importe]).sort((a, b) => a[0] - b[0]);
    const serie = []; let acc = 0, k = 0;
    const t0 = ords[0]?.[0] ?? Date.now();
    for (let t = t0 - (t0 % (7 * DIA)); t <= Date.now() + 7 * DIA; t += 7 * DIA) { while (k < ords.length && ords[k][0] <= t) acc += ords[k++][1]; serie.push([new Date(t).toISOString().slice(0, 10), acc]); }
    return {
      captado, liberado, custodia, reflexion, disponible: objetivoAbierto, retornoMedio: +retornoMedio.toFixed(2),
      inversores: E.inversores.length, inversoresActivos: activos.size, kycPendientes: E.inversores.filter((x) => x.kyc.estado !== 'verificado').length,
      alertasAbiertas: E.alertas.filter((a) => a.estado === 'abierta').length, propuestas: E.propuestas.filter((p) => p.estado === 'pendiente' && p.tipo !== 'laboratorio').length,
      elevaciones: E.propuestas.filter((p) => p.estado === 'pendiente' && p.tipo === 'laboratorio').length,
      ordenes24h: E.ordenes.filter((o) => Date.parse(o.creada) > hoy).length, piezas, certificadas, promociones: E.promociones.length,
      billeteras: E.inversores.reduce((a, x) => a + x.billeteras.length, 0), serie: serie.slice(-60),
      libro: { asientos: this.libro.asientos.length, sellos: this.libro.sellos.length, cabeza: this.libro.ultimo?.hash }
    };
  }

  inversorPublico(x, { detalle = false } = {}) {
    const pos = this.E.posiciones.filter((p) => p.inversor === x.id);
    const invertido = pos.filter((p) => ESTADOS_VIVOS.has(p.estado)).reduce((a, p) => a + p.importe, 0);
    const base = { id: x.id, nombre: x.nombre, alias: x.alias, email: x.email, pais: x.pais, tipo: x.tipo, kyc: x.kyc, pep: x.pep, origenFondos: x.origenFondos, test: x.test,
      billeteras: x.billeteras, alta: x.alta, color: x.color, demo: !!x.demo, invertido, posiciones: pos.length, saldo: x.saldo, patrimonio: x.patrimonio,
      alertas: this.E.alertas.filter((a) => a.inversor === x.id && a.estado === 'abierta').length };
    if (!detalle) return base;
    return { ...base, nota: x._nota, cartera: this.cartera(x.id), ordenes: this.E.ordenes.filter((o) => o.inversor === x.id).slice().reverse(),
      alertasLista: this.E.alertas.filter((a) => a.inversor === x.id), asientos: this.libro.consultar({ objeto: x.id, limite: 40 }).asientos.map((a) => ({ n: a.n, ts: a.ts, tipo: a.tipo, hash: a.hash, datos: a.datos })) };
  }

  cartera(invId) {
    const pos = this.E.posiciones.filter((p) => p.inversor === invId);
    const lista = pos.map((p) => {
      const t = this.tra.get(p.tramo), pr = this.pro.get(t.promo), v = this.valorPosicion(p);
      const st = this.statsTramo(t);
      const prog = this.progresoHitos(t);
      return { ...p, ...v, tramo: { id: t.id, codigo: t.codigo, nombre: t.nombre, retorno: t.retorno.valor, plazo: t.plazo, riesgo: t.riesgo, color: t.color, fases: t.fases, estado: t.estado },
        promo: { id: pr.id, nombre: pr.nombre, lugar: pr.lugar, genoma: pr.genoma },
        liberadoPct: st.confirmado ? t.liberado / st.confirmado : 0, hitos: t.hitos.map((h, i) => ({ nombre: h.nombre, pct: h.pct, estado: h.estado, progreso: prog[i] })),
        orden: this.E.ordenes.find((o) => o.id === p.orden) };
    });
    const vivas = lista.filter((p) => ESTADOS_VIVOS.has(p.estado));
    const total = vivas.reduce((a, p) => a + p.valor, 0), invertido = vivas.reduce((a, p) => a + p.importe, 0);
    const devengado = vivas.reduce((a, p) => a + p.devengado, 0), distribuido = lista.reduce((a, p) => a + p.distribuido, 0);
    const realizado = lista.filter((p) => p.estado === 'amortizada').reduce((a, p) => a + p.devengado, 0);
    const porFase = {};
    for (const p of vivas) for (const f of p.tramo.fases) porFase[f] = (porFase[f] || 0) + p.importe / p.tramo.fases.length;
    return { total, invertido, devengado, distribuido, realizado, posiciones: lista.reverse(), porFase };
  }

  // ———————————————————————————— órdenes (ECSP) ————————————————————————————
  /** reparte un importe entre tramos abiertos de una promoción en proporción a lo que queda por captar («promoción completa») */
  repartoCompleta(promoId, importe) {
    const abiertos = this.E.tramos.filter((t) => t.promo === promoId && t.estado === 'abierto').map((t) => [t, this.statsTramo(t).disponible]).filter(([, d]) => d > 0);
    const tot = abiertos.reduce((a, [, d]) => a + d, 0);
    if (!tot) fallo(409, 'La promoción no tiene tramos abiertos');
    if (importe > tot) fallo(409, `Solo quedan ${eur(tot)} por captar en la promoción`);
    let resto = importe;
    const rep = abiertos.map(([t, d], i) => { const v = i === abiertos.length - 1 ? resto : Math.round((importe * d) / tot / 100) * 100; resto -= v; return { tramo: t.id, importe: v }; }).filter((x) => x.importe > 0);
    return rep;
  }

  prepararOrden(invId, { modalidad = 'tramo', tramo, promo, importe, metodo = 'sepa' }) {
    const x = this.inv.get(invId); if (!x) fallo(404, 'Inversor no encontrado');
    importe = Math.round(Number(importe) * 100);
    if (!Number.isFinite(importe) || importe <= 0) fallo(400, 'Importe no válido');
    if (x.kyc.estado !== 'verificado') fallo(403, 'Tu identidad aún no está verificada (KYC). No puedes invertir todavía.');
    if (x.tipo === 'minorista' && !x.test?.superado) fallo(403, 'Antes de invertir tienes que superar la prueba de conocimientos (ECSP, art. 21).', { accion: 'test' });
    if (!['sepa', 'eurc', 'saldo'].includes(metodo)) fallo(400, 'Método de pago no válido');
    if (metodo === 'saldo' && x.saldo < importe) fallo(409, `Saldo insuficiente (${eur(x.saldo)})`);
    if (metodo === 'eurc' && !x.billeteras.some((b) => b.verificada)) fallo(409, 'Para pagar en EURC necesitas una billetera vinculada y verificada con tu firma.', { accion: 'billetera' });
    let reparto, promoId;
    if (modalidad === 'completa') { promoId = promo; if (!this.pro.get(promo)) fallo(404, 'Promoción no encontrada'); reparto = this.repartoCompleta(promo, importe); }
    else {
      const t = this.tra.get(tramo); if (!t) fallo(404, 'Tramo no encontrado');
      if (t.estado !== 'abierto') fallo(409, 'El tramo no admite órdenes (' + t.estado + ')');
      const s = this.statsTramo(t);
      if (importe < t.minimo) fallo(400, `El mínimo del tramo es ${eur(t.minimo)}`);
      if (importe > s.disponible) fallo(409, `Solo quedan ${eur(s.disponible)} por captar en este tramo`);
      reparto = [{ tramo: t.id, importe }]; promoId = t.promo;
    }
    const avisos = [];
    const umbral = Math.max(UMBRAL_AVISO_EUR * 100, Math.round(x.patrimonio * 0.05));
    const yaEnPromo = this.E.posiciones.filter((p) => p.inversor === invId && ESTADOS_VIVOS.has(p.estado) && this.tra.get(p.tramo).promo === promoId).reduce((a, p) => a + p.importe, 0);
    if (x.tipo === 'minorista' && importe + yaEnPromo > umbral) avisos.push({ id: 'ecsp-umbral', nivel: 'alto', requiereConsentimiento: true,
      texto: `Vas a invertir ${eur(importe + yaEnPromo)} en esta promoción, más que el mayor de 1.000 € o el 5 % de tu patrimonio declarado (${eur(umbral)}). Puedes perder todo o parte del capital. Necesitamos tu consentimiento expreso.`, fuente: 'Reglamento (UE) 2020/1503, art. 21.7', evidencia: 'validar' });
    if (x.tipo === 'minorista') avisos.push({ id: 'ecsp-reflexion', nivel: 'info', texto: `Tendrás ${REFLEXION_DIAS} días naturales de reflexión para revocar la orden sin penalización ni explicación.`, fuente: 'Reglamento (UE) 2020/1503, art. 22', evidencia: 'validar' });
    avisos.push({ id: 'capacidad-perdida', nivel: 'info', texto: `Simulación de capacidad de absorber pérdidas: el 10 % de tu patrimonio neto declarado son ${eur(Math.round(x.patrimonio * 0.1))}.`, fuente: 'Reglamento (UE) 2020/1503, art. 21.4', evidencia: 'validar' });
    if (importe >= UMBRAL_ORIGEN_FONDOS && !x.origenFondos) avisos.push({ id: 'origen-fondos', nivel: 'medio', texto: 'Para importes de 10.000 € o más te pediremos el justificante de origen de los fondos (Ley 10/2010).', fuente: 'Ley 10/2010 · criterio interno de space.med', evidencia: 'concepto' });
    const id = `ORD-${String(++this.E.contadores.orden).padStart(5, '0')}`;
    const o = { id, inversor: invId, modalidad, promo: promoId, reparto, importe, metodo, estado: 'preparada', creada: ahora(), avisos, nonce: crypto.randomBytes(8).toString('hex') };
    o.huella = sha256(canon({ id, inversor: invId, reparto, importe, metodo, nonce: o.nonce }));
    o.mensaje = this.mensajeOrden(o);
    this.E.ordenes.push(o);
    this.libro.anotar('orden.preparada', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: id, datos: { modalidad, promo: promoId, reparto, importe, metodo, huella: o.huella, avisos: avisos.map((a) => a.id) } });
    this.guardar();
    return o;
  }

  mensajeOrden(o) {
    const p = this.pro.get(o.promo);
    return `space.med · Orden de inversión ${o.id}\n\nPromoción: ${p.nombre} (${p.genoma})\n` +
      o.reparto.map((r) => `· ${this.tra.get(r.tramo).nombre}: ${eur(r.importe)}`).join('\n') +
      `\nTotal: ${eur(o.importe)} · Pago: ${{ sepa: 'transferencia SEPA', eurc: 'EURC (stablecoin)', saldo: 'saldo en cuenta' }[o.metodo]}\n\nHuella: ${o.huella}\nNonce: ${o.nonce}\n\nFirmar esta orden no mueve fondos de tu billetera: autoriza la orden en el libro de space.med.`;
  }

  firmarOrden(invId, id, { firma, direccion, consentimiento = [] } = {}) {
    const x = this.inv.get(invId);
    const o = this.E.ordenes.find((y) => y.id === id && y.inversor === invId);
    if (!o) fallo(404, 'Orden no encontrada');
    if (o.estado !== 'preparada') fallo(409, 'La orden ya no está pendiente de firma');
    if (Date.now() - Date.parse(o.creada) > 30 * 60000) { o.estado = 'caducada'; this.guardar(); fallo(410, 'La orden ha caducado (30 min). Prepárala de nuevo.'); }
    for (const a of o.avisos) if (a.requiereConsentimiento && !consentimiento.includes(a.id)) fallo(412, 'Falta tu consentimiento expreso al aviso de riesgo', { aviso: a.id });
    // revalidar capacidad (otro inversor pudo llenar el tramo mientras firmabas)
    for (const r of o.reparto) { const t = this.tra.get(r.tramo); if (t.estado !== 'abierto' || r.importe > this.statsTramo(t).disponible) fallo(409, `El tramo ${t.nombre} ya no tiene capacidad para esta orden`); }
    let fdatos;
    if (firma) {
      if (!esDireccion(direccion)) fallo(400, 'Dirección de billetera no válida');
      const b = x.billeteras.find((y) => y.direccion.toLowerCase() === direccion.toLowerCase() && y.verificada);
      if (!b) fallo(403, 'Esa billetera no está vinculada y verificada en tu cuenta');
      let rec; try { rec = recuperarDireccion(o.mensaje, firma); } catch (e) { fallo(400, 'Firma no válida: ' + e.message); }
      if (rec.toLowerCase() !== direccion.toLowerCase()) fallo(401, 'La firma no es de esa billetera');
      fdatos = { tipo: 'eip191', direccion: checksum(direccion), firma, recuperada: rec };
    } else {
      if (o.metodo === 'eurc') fallo(400, 'El pago en EURC se autoriza firmando con tu billetera');
      fdatos = { tipo: 'sesion', nota: 'confirmada en la app con la sesión del inversor' };
    }
    const minorista = x.tipo === 'minorista';
    o.firma = fdatos; o.firmada = ahora(); o.consentimiento = consentimiento;
    o.estado = minorista ? 'en_reflexion' : 'confirmada';
    o.reflexionHasta = minorista ? new Date(Date.now() + REFLEXION_DIAS * DIA).toISOString() : null;
    if (o.metodo === 'saldo') x.saldo -= o.importe;
    if (o.metodo === 'eurc') o.pago = { red: 'Ethereum (simulado)', activo: 'EURC', tx: '0x' + sha256(o.huella + 'tx').slice(0, 64), nota: 'Transferencia simulada a la cuenta de custodia del tramo: no se mueve nada en ninguna red.' };
    if (o.metodo === 'sepa') o.pago = { referencia: 'SM-' + o.id.slice(4) + '-' + o.nonce.slice(0, 4).toUpperCase(), iban: 'ES00 0000 0000 0000 0000 0000 (cuenta de custodia de demostración)', nota: 'Transferencia SEPA simulada.' };
    for (const r of o.reparto) {
      const t = this.tra.get(r.tramo);
      this.E.posiciones.push({ id: 'POS-' + o.id.slice(4) + (o.reparto.length > 1 ? '-' + t.codigo : ''), inversor: invId, tramo: t.id, importe: r.importe, participaciones: Math.floor(r.importe / t.participacion),
        desde: o.firmada, orden: o.id, estado: minorista ? 'reflexion' : 'viva' });
    }
    const a = this.libro.anotar(minorista ? 'orden.firmada' : 'orden.confirmada', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: o.id,
      datos: { huella: o.huella, firma: fdatos.tipo, direccion: fdatos.direccion, importe: o.importe, reparto: o.reparto, metodo: o.metodo, reflexionHasta: o.reflexionHasta, consentimiento } });
    o.asiento = a.n;
    this.#reglasAml(x, o);
    for (const r of o.reparto) this.#quizaCerrar(this.tra.get(r.tramo));
    this.guardar();
    return o;
  }

  revocarOrden(invId, id) {
    const o = this.E.ordenes.find((y) => y.id === id && y.inversor === invId);
    if (!o) fallo(404, 'Orden no encontrada');
    if (o.estado === 'preparada') { o.estado = 'anulada'; this.guardar(); return o; }
    if (o.estado !== 'en_reflexion') fallo(409, 'Solo se puede revocar durante el periodo de reflexión');
    if (Date.now() > Date.parse(o.reflexionHasta)) fallo(409, 'El periodo de reflexión ya terminó');
    o.estado = 'revocada'; o.revocadaEn = ahora();
    this.E.posiciones = this.E.posiciones.filter((p) => p.orden !== o.id);
    const x = this.inv.get(invId);
    if (o.metodo === 'saldo') x.saldo += o.importe;
    for (const r of o.reparto) { const t = this.tra.get(r.tramo); if (t.estado === 'cerrado' && this.statsTramo(t).disponible > 0) t.estado = 'abierto'; }
    this.libro.anotar('orden.revocada', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: o.id, datos: { importe: o.importe, motivo: 'derecho de reflexión (ECSP art. 22)', devolucion: o.metodo } });
    this.guardar();
    return o;
  }

  /** cierra las reflexiones vencidas (lo llama el motor) */
  confirmarReflexiones() {
    let n = 0;
    for (const o of this.E.ordenes) {
      if (o.estado === 'en_reflexion' && Date.now() >= Date.parse(o.reflexionHasta)) {
        o.estado = 'confirmada';
        for (const p of this.E.posiciones) if (p.orden === o.id) p.estado = 'viva';
        this.notificar([o.inversor], { tipo: 'orden', titulo: 'Orden confirmada', texto: `Terminó el periodo de reflexión de ${o.id} (${eur(o.importe)}).`, enlace: '#/cartera' });
        this.libro.anotar('orden.confirmada', { objeto: o.id, datos: { motivo: 'fin del periodo de reflexión', importe: o.importe } });
        n++;
      }
    }
    if (n) this.guardar();
    return n;
  }

  #quizaCerrar(t) {
    if (t.estado === 'abierto' && this.statsTramo(t).disponible <= 0) { t.estado = 'cerrado'; this.libro.anotar('tramo.cerrado', { objeto: t.id, datos: { objetivo: t.objetivo, motivo: 'objetivo alcanzado' } }); }
  }

  #reglasAml(x, o) {
    const alertas = [];
    if (o.importe >= UMBRAL_ORIGEN_FONDOS && !x.origenFondos) alertas.push(['origen-fondos', 'media', `Orden ${o.id} de ${eur(o.importe)} sin justificante de origen de fondos.`]);
    if (x.pep) alertas.push(['pep', 'alta', `Orden ${o.id} de una persona PEP: requiere aprobación de la dirección.`]);
    const dia = this.E.ordenes.filter((y) => y.inversor === x.id && y.estado !== 'preparada' && Date.now() - Date.parse(y.creada) < DIA);
    if (dia.length >= 4) alertas.push(['frecuencia', 'media', `${dia.length} órdenes en 24 h: patrón a revisar (posible fraccionamiento).`]);
    if (['AD'].includes(x.pais) && o.importe >= 500000) alertas.push(['pais', 'baja', `Orden de ${eur(o.importe)} desde ${x.pais}: diligencia reforzada por jurisdicción (criterio interno).`]);
    for (const [tipo, sev, texto] of alertas) this.nuevaAlerta(tipo, sev, x.id, texto, { orden: o.id });
  }

  nuevaAlerta(tipo, severidad, inversor, texto, extra = {}) {
    const a = { id: `ALR-${String(++this.E.contadores.alerta).padStart(4, '0')}`, tipo, severidad, inversor, texto, estado: 'abierta', ts: ahora(), ...extra };
    this.E.alertas.push(a);
    this.libro.anotar('cumplimiento.alerta', { objeto: a.id, datos: { tipo, severidad, inversor, orden: extra.orden } });
    this.guardar();
    return a;
  }

  resolverAlerta(actor, id, { resolucion, nota = '' }) {
    const a = this.E.alertas.find((y) => y.id === id); if (!a) fallo(404, 'Alerta no encontrada');
    if (a.estado !== 'abierta') fallo(409, 'La alerta ya está resuelta');
    if (!['descartada', 'resuelta', 'escalada'].includes(resolucion)) fallo(400, 'Resolución no válida');
    a.estado = resolucion; a.resueltaPor = actor.nombre; a.resueltaEn = ahora(); a.nota = nota;
    this.libro.anotar('cumplimiento.resuelta', { actor, objeto: id, datos: { resolucion, nota, inversor: a.inversor } });
    this.guardar();
    return a;
  }

  cambiarKyc(actor, invId, estado) {
    const x = this.inv.get(invId); if (!x) fallo(404, 'Inversor no encontrado');
    if (!['verificado', 'revision', 'rechazado', 'pendiente'].includes(estado)) fallo(400, 'Estado KYC no válido');
    const antes = x.kyc.estado;
    x.kyc = { ...x.kyc, estado, nivel: estado === 'verificado' ? Math.max(2, x.kyc.nivel) : x.kyc.nivel, fecha: ahora(), por: actor.nombre };
    this.libro.anotar('kyc.cambio', { actor, objeto: invId, datos: { de: antes, a: estado } });
    this.guardar();
    return x;
  }

  test(invId, respuestas) {
    const x = this.inv.get(invId);
    if (!Array.isArray(respuestas) || respuestas.length !== TEST.length) fallo(400, 'Responde a todas las preguntas');
    const puntos = TEST.reduce((a, q, i) => a + (Number(respuestas[i]) === q.ok ? 1 : 0), 0);
    x.test = { superado: puntos >= 7, puntos, de: TEST.length, fecha: ahora() };
    this.libro.anotar('ecsp.prueba', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: invId, datos: { puntos, de: TEST.length, superado: x.test.superado } });
    this.guardar();
    return { ...x.test, correccion: TEST.map((q, i) => ({ ok: Number(respuestas[i]) === q.ok, correcta: q.o[q.ok] })) };
  }

  // ———————————————————————————— billeteras ————————————————————————————
  retoBilletera(invId, direccion, { dominio, uri }) {
    if (!esDireccion(direccion)) fallo(400, 'Dirección no válida');
    const nonce = crypto.randomBytes(8).toString('hex');
    const mensaje = mensajeSiwe({ dominio, direccion: checksum(direccion), uri, nonce, emitido: ahora(),
      declaracion: 'Vincular esta billetera a mi cuenta de inversor de space.med. Firmar no mueve fondos ni autoriza pagos.' });
    this.retos.set(invId + ':' + direccion.toLowerCase(), { mensaje, caduca: Date.now() + 10 * 60000 });
    return { mensaje, nonce };
  }

  vincularBilletera(invId, { direccion, firma, tipo = 'metamask' }) {
    const x = this.inv.get(invId);
    const k = invId + ':' + String(direccion).toLowerCase();
    const reto = this.retos.get(k);
    if (!reto || reto.caduca < Date.now()) fallo(410, 'El reto ha caducado: pide uno nuevo');
    let rec; try { rec = recuperarDireccion(reto.mensaje, firma); } catch (e) { fallo(400, 'Firma no válida: ' + e.message); }
    if (rec.toLowerCase() !== direccion.toLowerCase()) fallo(401, 'La firma no corresponde a esa dirección');
    this.retos.delete(k);
    const otro = this.E.inversores.find((y) => y.id !== invId && y.billeteras.some((b) => b.direccion.toLowerCase() === rec.toLowerCase()));
    if (otro) { this.nuevaAlerta('billetera', 'alta', invId, `Intento de vincular una billetera que ya pertenece a otro inversor (${otro.id}).`); fallo(409, 'Esa billetera ya está vinculada a otra cuenta'); }
    let b = x.billeteras.find((y) => y.direccion.toLowerCase() === rec.toLowerCase());
    if (!b) { b = { direccion: rec, tipo: ['metamask', 'space-dev', 'walletconnect', 'coinbase', 'rabby'].includes(tipo) ? tipo : 'otra', red: 'Ethereum' }; x.billeteras.push(b); }
    Object.assign(b, { verificada: true, vinculada: ahora(), prueba: { mensaje: reto.mensaje, firma } });
    this.libro.anotar('billetera.vinculada', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: invId, datos: { direccion: rec, tipo: b.tipo, huellaMensaje: sha256(reto.mensaje), firma } });
    this.guardar();
    return b;
  }

  desvincularBilletera(invId, direccion) {
    const x = this.inv.get(invId);
    const i = x.billeteras.findIndex((y) => y.direccion.toLowerCase() === String(direccion).toLowerCase());
    if (i < 0) fallo(404, 'Billetera no encontrada');
    const [b] = x.billeteras.splice(i, 1);
    this.libro.anotar('billetera.desvinculada', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: invId, datos: { direccion: b.direccion } });
    this.guardar();
    return b;
  }

  // ———————————————————————————— piezas e hitos ————————————————————————————
  /** avanza una pieza respetando canAdvanceFrom (cápsula proceso/estados-pieza). Devuelve el asiento o null si se ignora. */
  avanzarPieza(id, nuevo, fuente) {
    const x = this.pie.get(id); if (!x) return null;
    if (!puedeAvanzarDesde(nuevo, x.estado) || nuevo === x.estado) {
      this.libro.anotar('pieza.ignorada', { objeto: id, datos: { de: x.estado, a: nuevo, observacion: 'IGNORADA_TRANSICION_REGRESIVA', fuente } });
      return null;
    }
    const de = x.estado; x.estado = nuevo; const ts = ahora(); x.hist.push([nuevo, ts]);
    this.guardar();
    return this.libro.anotar('pieza.estado', { actor: { id: fuente.id, rol: 'captura', nombre: fuente.nombre }, objeto: id, datos: { promo: x.promo, casa: x.casa, de, a: nuevo, fase: faseDeEstado(nuevo), tag: x.tag, lector: fuente.nombre } });
  }

  /** pasa a «propuesto» los hitos cuya condición de piezas ya se cumple (la persona aprueba la liberación) */
  evaluarHitos() {
    const nuevas = [];
    for (const t of this.E.tramos) {
      if (t.estado === 'amortizado') continue;
      const prog = this.progresoHitos(t);
      t.hitos.forEach((h, i) => {
        if (h.estado !== 'pendiente' || h.cond.tipo !== 'piezas' || !prog[i].cumple) return;
        if (i > 0 && t.hitos[i - 1].estado === 'pendiente') return; // en orden
        h.estado = 'propuesto'; h.propuestoEn = ahora();
        const s = this.statsTramo(t);
        const importe = Math.min(Math.round((s.confirmado * h.pct) / 100), Math.max(0, s.confirmado - t.liberado));
        const prop = { id: `PRP-${String(++this.E.contadores.prop).padStart(4, '0')}`, tipo: 'hito', ref: h.id, tramo: t.id, importe, estado: 'pendiente', ts: ahora(),
          texto: `Liberar ${eur(importe)} de «${t.nombre}» (${this.pro.get(t.promo).nombre}): ${h.nombre}.`, evidencia: this.evidenciaHito(t, h), propone: 'motor de evidencias' };
        this.E.propuestas.push(prop);
        this.libro.anotar('hito.propuesto', { actor: { id: 'motor', rol: 'sistema', nombre: 'Motor de evidencias' }, objeto: h.id, datos: { tramo: t.id, importe, evidencia: { raiz: prop.evidencia.raiz, piezas: prop.evidencia.piezas } } });
        nuevas.push(prop);
      });
    }
    if (nuevas.length) this.guardar();
    return nuevas;
  }

  evidenciaHito(t, h) {
    if (h.cond.tipo !== 'piezas') return { tipo: 'manual', que: h.cond.que };
    const umbral = ordenDe(h.cond.estado);
    const piezas = (this.piezasDe.get(t.promo) || []).filter((p) => ordenDe(p.estado) >= umbral);
    const hojas = piezas.map((p) => sha256(canon({ id: p.id, tag: p.tag, estado: p.estado, ts: p.hist.at(-1)[1] })));
    return { tipo: 'piezas', estado: h.cond.estado, piezas: piezas.length, total: (this.piezasDe.get(t.promo) || []).length, raiz: raizMerkle(hojas), muestra: piezas.slice(0, 6).map((p) => p.id) };
  }

  aprobarPropuesta(actor, id, { nota = '' } = {}) {
    const p = this.E.propuestas.find((y) => y.id === id); if (!p) fallo(404, 'Propuesta no encontrada');
    if (p.estado !== 'pendiente') fallo(409, 'La propuesta ya está decidida');
    if (p.tipo === 'hito') {
      const t = this.tra.get(p.tramo), h = t.hitos.find((y) => y.id === p.ref);
      const s = this.statsTramo(t);
      const importe = Math.min(p.importe, Math.max(0, s.confirmado - t.liberado));
      t.liberado += importe; h.estado = 'aprobado'; h.aprobadoEn = ahora(); h.liberado = importe; h.evidencia = p.evidencia;
      p.estado = 'aprobada'; p.decididaPor = actor.nombre; p.decididaEn = ahora(); p.importeFinal = importe;
      this.libro.anotar('hito.liberado', { actor, objeto: h.id, datos: { tramo: t.id, importe, evidencia: p.evidencia, nota, propuesta: p.id } });
      this.notificar(this.titularesDe(t.id), { tipo: 'hito', titulo: 'Tu capital avanza con evidencia', texto: `${this.pro.get(t.promo).nombre} · ${t.nombre}: «${h.nombre}». Liberado tras comprobar ${p.evidencia?.piezas ?? ''} piezas.`, enlace: '#/cartera' });
    } else if (p.tipo === 'distribucion') {
      const d = this.E.distribuciones.find((y) => y.id === p.ref);
      d.estado = 'pagada'; d.pagadaEn = ahora();
      p.estado = 'aprobada'; p.decididaPor = actor.nombre; p.decididaEn = ahora();
      this.libro.anotar('distribucion.pagada', { actor, objeto: d.id, datos: { tramo: d.tramo, total: d.total, posiciones: Object.keys(d.porPosicion).length, periodo: d.periodo } });
      for (const [pid, imp] of Object.entries(d.porPosicion)) { const pos = this.E.posiciones.find((x) => x.id === pid); if (pos) this.notificar([pos.inversor], { tipo: 'renta', titulo: 'Has cobrado rentas', texto: `${eur(imp)} de ${this.pro.get(this.tra.get(d.tramo).promo).nombre} (${d.periodo}).`, enlace: '#/cartera' }); }
    } else if (p.tipo === 'derivado') {
      const v = this.E.derivados.find((y) => y.id === p.ref);
      v.estado = 'captando'; v.aprobado = ahora();
      p.estado = 'aprobada'; p.decididaPor = actor.nombre; p.decididaEn = ahora();
      this.libro.anotar('derivado.aprobado', { actor, objeto: v.id, datos: { tipo: v.tipo, objetivo: v.objetivo, nota } });
      if (v.creador !== 'direccion') this.notificar([v.creador], { tipo: 'labs', titulo: 'Tu propuesta está abierta', texto: `La dirección ha aprobado «${v.nombre}». Ya admite socios.`, enlace: `#/labs/v/${v.id}` });
    }
    this.guardar();
    return p;
  }

  /** inversores con posición viva en un tramo */
  titularesDe(tid) { return [...new Set(this.E.posiciones.filter((x) => x.tramo === tid && (x.estado === 'viva' || x.estado === 'reflexion')).map((x) => x.inversor))]; }

  /** notificación a uno o varios inversores (la app la recibe al momento por SSE) */
  notificar(invIds, { tipo, titulo, texto, enlace }) {
    this.E.notificaciones ||= [];
    for (const inversor of invIds) {
      const n = { id: `NOT-${++this.E.contadores.not}`, inversor, tipo, titulo, texto, enlace, ts: ahora(), leida: false };
      this.E.notificaciones.push(n);
      this.onNotif?.(inversor, n);
    }
    if (this.E.notificaciones.length > 4000) this.E.notificaciones = this.E.notificaciones.slice(-3000);
  }

  rechazarPropuesta(actor, id, { nota = '' } = {}) {
    const p = this.E.propuestas.find((y) => y.id === id); if (!p) fallo(404, 'Propuesta no encontrada');
    if (p.estado !== 'pendiente') fallo(409, 'La propuesta ya está decidida');
    p.estado = 'rechazada'; p.decididaPor = actor.nombre; p.decididaEn = ahora(); p.nota = nota;
    if (p.tipo === 'hito') { const t = this.tra.get(p.tramo); const h = t.hitos.find((y) => y.id === p.ref); h.estado = 'retenido'; }
    if (p.tipo === 'distribucion') { const d = this.E.distribuciones.find((y) => y.id === p.ref); d.estado = 'rechazada'; }
    if (p.tipo === 'derivado') { const v = this.E.derivados.find((y) => y.id === p.ref); v.estado = 'rechazado'; if (v.creador !== 'direccion') this.notificar([v.creador], { tipo: 'labs', titulo: 'Propuesta no aprobada', texto: `«${v.nombre}»: ${nota || 'la dirección no la ha abierto'}.`, enlace: '#/labs' }); }
    this.libro.anotar('propuesta.rechazada', { actor, objeto: p.ref, datos: { propuesta: p.id, nota } });
    this.guardar();
    return p;
  }

  /** hito manual (documento): la persona lo aprueba aportando la referencia de la evidencia */
  aprobarHitoManual(actor, hitoId, { evidencia = '' }) {
    const t = this.E.tramos.find((y) => y.hitos.some((h) => h.id === hitoId)); if (!t) fallo(404, 'Hito no encontrado');
    const h = t.hitos.find((y) => y.id === hitoId);
    if (h.cond.tipo !== 'manual') fallo(409, 'Este hito se libera por evidencia de piezas, no a mano');
    if (h.estado === 'aprobado') fallo(409, 'Hito ya aprobado');
    if (!evidencia.trim()) fallo(400, `Indica la evidencia (${h.cond.que})`);
    const s = this.statsTramo(t);
    const importe = Math.min(Math.round((s.confirmado * h.pct) / 100), Math.max(0, s.confirmado - t.liberado));
    t.liberado += importe; h.estado = 'aprobado'; h.aprobadoEn = ahora(); h.liberado = importe; h.evidencia = { tipo: 'manual', que: h.cond.que, referencia: evidencia, huella: sha256(evidencia) };
    this.libro.anotar('hito.liberado', { actor, objeto: h.id, datos: { tramo: t.id, importe, evidencia: h.evidencia } });
    this.guardar();
    return h;
  }

  #hitosIniciales() {
    const semilla = { id: 'semilla', rol: 'sistema', nombre: 'Siembra de la demostración' };
    for (const t of this.E.tramos) {
      const promo = this.pro.get(t.promo);
      const prog = this.progresoHitos(t);
      t.hitos.forEach((h, i) => {
        const manualHecho = h.cond.tipo === 'manual' && promo.perfil !== 'captando' && (t.codigo !== 'COM' || promo.perfil === 'operando');
        if (!(manualHecho || (h.cond.tipo === 'piezas' && prog[i].cumple))) return;
        if (i > 0 && t.hitos[i - 1].estado !== 'aprobado') return;
        const s = this.statsTramo(t);
        const importe = Math.min(Math.round((s.confirmado * h.pct) / 100), Math.max(0, s.confirmado - t.liberado));
        t.liberado += importe; h.estado = 'aprobado'; h.aprobadoEn = promo.inicio; h.liberado = importe;
        h.evidencia = h.cond.tipo === 'manual' ? { tipo: 'manual', que: h.cond.que, referencia: `${h.cond.que} (demostración)` } : this.evidenciaHito(t, h);
        this.libro.anotar('hito.liberado', { actor: semilla, objeto: h.id, datos: { tramo: t.id, importe, evidencia: h.evidencia, origen: 'semilla' } });
      });
    }
  }

  // ———————————————————————————— distribuciones (rentas) ————————————————————————————
  proponerDistribucion(tramoId, periodo) {
    const t = this.tra.get(tramoId); const p = this.pro.get(t.promo);
    if (this.E.distribuciones.some((d) => d.tramo === tramoId && d.periodo === periodo)) return null;
    const renta = p.economia.rentaAnual?.valor ?? 0;
    const neto = Math.round((renta * 100 * (1 - (p.economia.gastosOperacion?.valor ?? 0.2))) / 12);
    const pos = this.E.posiciones.filter((x) => x.tramo === tramoId && x.estado === 'viva');
    const base = pos.reduce((a, x) => a + x.importe, 0);
    const porPosicion = Object.fromEntries(pos.map((x) => [x.id, Math.floor((neto * x.importe) / base)]));
    const d = { id: `DIS-${String(++this.E.contadores.dist).padStart(4, '0')}`, tramo: tramoId, periodo, total: neto, porPosicion, estado: 'propuesta', ts: ahora(),
      fuente: 'renta mensual × (1 − gastos) · hipótesis de space.med', evidencia: 'concepto' };
    this.E.distribuciones.push(d);
    const prop = { id: `PRP-${String(++this.E.contadores.prop).padStart(4, '0')}`, tipo: 'distribucion', ref: d.id, tramo: tramoId, importe: neto, estado: 'pendiente', ts: ahora(),
      texto: `Distribuir ${eur(neto)} de rentas de ${p.nombre} (${periodo}) entre ${pos.length} posiciones.`, propone: 'motor de rentas' };
    this.E.propuestas.push(prop);
    this.libro.anotar('distribucion.propuesta', { actor: { id: 'motor', rol: 'sistema', nombre: 'Motor de rentas' }, objeto: d.id, datos: { tramo: tramoId, total: neto, periodo } });
    this.guardar();
    return prop;
  }
}

export { ESTADOS, FASES, TRAMOS };
