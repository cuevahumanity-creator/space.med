// ANÁLISIS de un proyecto y CONSEJO DE EXPERTOS del laboratorio (v2, 3-dic-2026).
// Todas las cifras salen del simulador (motor del dossier + reparto del Puente) y del modelo CUEVA de la plataforma
// (lib/cueva.mjs): nada se inventa. Evidencia de todo: «simulado». Supuestos del estrés: «concepto» (ver ESTRES).
import { montecarlo, resultadoEscenario, ESTRES, zona, ZONAS_BASE, islaDe } from './simulador.mjs';
import { logistica, T_POR_CAMION } from './territorio.mjs';
import { mesesVenta } from '../../public/comun/promocion-finanzas.mjs';
/** mediana del despiece CUEVA del catálogo (t por m² construido) para los modelos sin despiece completo */
const T_M2_MEDIANA = 0.207;
import { REPARTO_OBRA, PUERTAS } from '../cueva.mjs';

const FAMILIAS_CUEVA = ['Basic', 'Line', 'Natura', 'My Way'];

/** análisis completo: estrés, sensibilidad, equilibrio, encaje CUEVA, procesos y mercado */
export function analizar(p, { activos = 0, capacidad = 4 } = {}) {
  const g = p.genoma, s = p.simulacion || g.mc || {};
  const estres = montecarlo(g, { nSim: 400, semilla: 9191, estres: true });
  const base = resultadoEscenario(g, {});
  const sensibilidad = [['venta −10 %', { venta: 0.9 }], ['obra +10 %', { obra: 1.1 }], ['retraso +6 meses', { delay: 6 }], ['tipo +2 puntos', { rate: g.rate + 2 }], ['suelo +20 %', { suelo: 1.2 }]]
    .map(([factor, f]) => { const r = resultadoEscenario(g, f); return { factor, anual: r.anual, delta: r.anual - base.anual, perdida: r.perdida }; })
    .sort((a, b) => a.delta - b.delta);
  // punto de equilibrio: hasta dónde puede caer la venta (con todo lo demás igual) sin que los inversores pierdan
  let caidaVentaMax = null;
  if (resultadoEscenario(g, { venta: 1 }).multiplo >= 1) {
    let lo = 0.3, hi = 1;
    if (resultadoEscenario(g, { venta: lo }).multiplo >= 1) caidaVentaMax = 0.7;
    else { for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (resultadoEscenario(g, { venta: m }).multiplo >= 1) hi = m; else lo = m; } caidaVentaMax = 1 - hi; }
  } else caidaVentaMax = 0;
  // encaje en el sistema CUEVA: tramos de liberación por evidencia y puertas GO/NO-GO de la plataforma
  const obraTotal = Math.round(g.costSqm * g.modelo.construida * g.n);
  const tramos = Object.entries(REPARTO_OBRA).map(([tramo, f]) => { const pu = PUERTAS.find((x) => x.tramo === tramo); return { tramo, importe: Math.round(obraTotal * f), puerta: pu ? `${Math.round(pu.umbral * 100)} % antes de ${pu.que}` : null }; });
  const motivosCueva = [];
  if (!FAMILIAS_CUEVA.includes(g.modelo.familia)) motivosCueva.push(`familia «${g.modelo.familia}» fuera del catálogo industrializado estándar`);
  if (g.modelo.construida > 400) motivosCueva.push('más de 400 m²: fuera del rango industrializado habitual');
  if (g.modelo.construida < 70) motivosCueva.push('menos de 70 m²');
  if ((g.modelo.plantas ?? 1) > 3) motivosCueva.push('más de 3 plantas');
  const z = zona(g.zona), isla = !!(z.isla ?? ZONAS_BASE.has(z.id));
  // logística: nodo de producción CUEVA más cercano y camiones (peso del despiece / 21,7 t por camión, caso Piedrahita)
  const L = logistica(z.lat, z.lon, { isla: islaDe(z) });
  const toneladas = +((g.modelo.toneladas ?? T_M2_MEDIANA * g.modelo.construida) * g.n).toFixed(1);
  const log = { nodo: L.nodo.nombre, estado: L.nodo.estado, km: L.nodo.km, mar: L.nodo.mar, fuenteNodo: L.nodo.fuente, toneladas, pesoEvidencia: g.modelo.toneladas != null ? 'despiece CUEVA del generador' : 'estimado con la mediana del despiece (0,207 t/m²)',
    camiones: Math.ceil(toneladas / T_POR_CAMION), tPorCamion: T_POR_CAMION, fuenteCamion: 'caso Piedrahita: 43,34 m³ en 5 camiones (documentado)' };
  const retraso = sensibilidad.find((x) => x.factor.startsWith('retraso'));
  return {
    ts: new Date().toISOString(), evidencia: 'simulado',
    estres: { anual: estres.anual, cvar5: estres.cvar5, p5: estres.p5, probPerdida: estres.probPerdida, nSim: estres.nSim, semilla: 9191, supuestos: ESTRES },
    base: { anual: base.anual, multiplo: base.multiplo, meses: base.meses },
    sensibilidad, equilibrio: { caidaVentaMax },
    cueva: { obraTotal, tramos, encaja: !motivosCueva.length, motivos: motivosCueva, familia: g.modelo.familia, plazoGenerador: g.modelo.meses ?? null, fuente: 'lib/cueva.mjs (REPARTO_OBRA, PUERTAS) · plazos del motor del generador' },
    procesos: { plazoGenerador: g.modelo.meses ?? null, mesesDossier: base.meses, isla, carga: activos, capacidad, retrasoDelta: retraso?.delta ?? 0, retrasoPierde: !!retraso?.perdida,
      obraRefM2: z.obraM2 ?? 2000, obraM2: g.costSqm, evidenciaObra: z.evidenciaObra || 'validar', fuenteObra: z.fuenteObra || 'dossier OADAC R04', logistica: log },
    mercado: { zona: z.nombre, ventaRef: z.ventaM2, evidenciaPrecio: z.evidencia, fuente: z.fuente, contraste: z.mercado || null, sobreMercado: z.mercado?.mercado ? g.ventaM2 / z.mercado.mercado - 1 : null, sobreprecio: Math.max(0, g.ventaM2 / (g.ventaRefM2 || z.ventaM2) - 1), primaSobrePrestamo: (s.anual ?? base.anual) - g.rate / 100 }
  };
}

/** el consejo de expertos (IA): cinco asientos con criterio explícito; riesgos y legal pueden vetar */
export const CONSEJO = [
  { id: 'presidencia', nombre: 'Àngela', titulo: 'Presidencia independiente (IA)', color: '#d9e2ec' },
  { id: 'riesgos', nombre: 'Jordi', titulo: 'Consejero de riesgos (IA)', color: '#ff8a5b', veto: true },
  { id: 'tecnica', nombre: 'Marta', titulo: 'Consejera técnica CUEVA (IA)', color: '#c8a26b' },
  { id: 'inversion', nombre: 'Xisco', titulo: 'Consejero de inversión (IA)', color: '#f2c14e' },
  { id: 'legal', nombre: 'Carme', titulo: 'Consejera legal y de cumplimiento (IA)', color: '#e5655b', veto: true }
];
const pc = (x, d = 1) => `${((x || 0) * 100).toFixed(d).replace('.', ',')} %`;

/**
 * Decisión del consejo. Requiere comité, auditoría, cumplimiento y análisis. Devuelve
 * { veredicto: 'definitiva' | 'condicionada' | 'rechazo', asientos[], condiciones[], vetos[] }.
 * · definitiva: mayoría cualificada (4 de 5), sin veto y con evidencia suficiente (parcela de Catastro, precio de venta
 *   «validar» o «documentado», auditoría sin hallazgos graves) → se puede elevar a la dirección.
 * · condicionada: los números aguantan pero falta evidencia → se dice qué falta; no se eleva hasta resolverlo.
 */
export function decidirConsejo(p) {
  const s = p.simulacion || p.genoma.mc, A = p.analisis, t = p.terreno;
  const graves = (p.auditoria?.hallazgos || []).filter((h) => h.nivel === 'grave').length;
  const condiciones = [], vetos = [], asientos = [];
  const voto = (id, v, texto, extra = {}) => { const c = CONSEJO.find((x) => x.id === id); asientos.push({ id, nombre: c.nombre, titulo: c.titulo, voto: v, texto, ...extra }); };
  // riesgos
  const E = A.estres, eq = A.equilibrio.caidaVentaMax;
  if (E.probPerdida > 0.4 || s.probPerdida > 0.15) { voto('riesgos', 'en contra', `Bajo estrés la P(pérdida) llega al ${pc(E.probPerdida)} (base ${pc(s.probPerdida)}). No lo sostengo.`, { veto: true }); vetos.push('riesgos: el estrés rompe el proyecto'); }
  else if (E.probPerdida <= 0.25 && E.cvar5 >= -0.15 && s.probPerdida <= 0.08 && eq >= 0.1) voto('riesgos', 'a favor', `Aguanta el estrés (venta −12 %, obra +10 %, +6 meses, +1,5 puntos): ${pc(E.anual)} anual, CVaR ${pc(E.cvar5)}, P(pérdida) ${pc(E.probPerdida)}. La venta puede caer un ${pc(eq, 0)} antes de perder.`);
  else voto('riesgos', 'en contra', `Margen de seguridad corto: bajo estrés P(pérdida) ${pc(E.probPerdida)} y la venta solo puede caer un ${pc(eq, 0)}.`);
  // técnica CUEVA
  if (A.cueva.encaja) voto('tecnica', 'a favor', `Encaja en el sistema CUEVA (${A.cueva.familia}): obra ${Math.round(A.cueva.obraTotal / 1000)} k€ liberada por tramos ${A.cueva.tramos.map((x) => x.tramo).join('/')} con puertas GO/NO-GO.`);
  else voto('tecnica', 'en contra', `No encaja en la industrialización CUEVA: ${A.cueva.motivos.join('; ')}.`);
  // inversión
  if (A.mercado.evidenciaPrecio === 'concepto') condiciones.push(`precio de venta de ${A.mercado.zona} con evidencia «concepto»: hace falta tasación o dato oficial (fijar referencia con fuente)`);
  if (s.anual >= 0.1 && A.mercado.primaSobrePrestamo >= 0.03) voto('inversion', 'a favor', `${pc(s.anual)} anual simulado: ${pc(A.mercado.primaSobrePrestamo)} por encima del préstamo de obra de la propia plataforma.`);
  else if (s.anual >= 0.07) voto('inversion', 'abstención', `${pc(s.anual)} anual: poca prima (${pc(A.mercado.primaSobrePrestamo)}) sobre el préstamo de obra.`);
  else voto('inversion', 'en contra', `${pc(s.anual)} anual simulado no compensa el riesgo.`);
  // legal y cumplimiento
  const vetoCumpl = (p.cumplimiento || []).find((c) => c.nivel === 'veto');
  if (vetoCumpl) { voto('legal', 'en contra', `Impedimento: ${vetoCumpl.texto}.`, { veto: true }); vetos.push('legal: ' + vetoCumpl.texto); }
  else voto('legal', 'a favor', 'Sin impedimentos en la lectura de diseño; nota simple, planeamiento y licencia se validan en el estudio de la plataforma.');
  // parcela: tipo (hipotética) → condición; anuncio real sin RC o sin ubicación exacta → AVISO (existe: se puede proponer)
  const avisos = [];
  if (t.evidencia === 'simulado') condiciones.push('parcela tipo (hipotética): hay que asociar la oferta a una parcela real');
  else if (t.evidencia === 'anuncio') avisos.push(`parcela de un anuncio real (${t.anuncio?.portal || 'portal'})${t.anuncio?.sinRC !== false ? ' sin referencia catastral' : ''}${t.anuncio?.ubicacionExacta ? '' : ' y sin ubicación exacta'}: localizarla y verificarla antes de comprometer`);
  else if (t.evidencia === 'validar') avisos.push('parcela descrita en el dossier, sin referencia catastral: verificar');
  // REGLA BASE (3-dic-2026): solo se aprueba sobre un TERRENO REAL EN VENTA (anuncio de un portal)
  if (t.evidencia !== 'simulado' && !t.anuncio) condiciones.push('la parcela no consta en venta: solo se aprueba sobre terrenos reales en venta con anuncio (Fotocasa, habitaclia, pisos.com, Idealista…)');
  if (t.evidenciaPrecio === 'anuncio') avisos.push('precio del suelo: el pedido en el anuncio (negociable)');
  // CRUCE DE PORTALES (0.8): señales para verificar y para negociar
  const ma = t.mercadoAnuncios;
  if (ma) {
    avisos.push(`la parcela se anuncia ${ma.anuncios} veces (${ma.portales.join(', ')}): de ${Math.round(ma.min).toLocaleString('es-ES')} a ${Math.round(ma.max).toLocaleString('es-ES')} €; se trabaja con el mínimo y se negocia desde ahí`);
    if (ma.claseDudosa && !t.verificacion?.clase) condiciones.push(`la clase de suelo no coincide entre anuncios (${ma.clases.join(' / ')}): verificar en Catastro y en el planeamiento`);
    else if (ma.claseDudosa) avisos.push(`los anuncios no coinciden en la clase de suelo (${ma.clases.join(' / ')}), pero está VERIFICADA: ${t.verificacion.clase} (Catastro ${t.verificacion.rc || '—'}${t.verificacion.planeamiento?.clasificacion ? ', planeamiento ' + t.verificacion.planeamiento.clasificacion : ''})`);
    if (ma.direcciones > 1) avisos.push('los anuncios de la misma parcela dan direcciones distintas: localizarla antes de negociar');
  }
  // VERIFICACIÓN DE LA PARCELA (Catastro, planeamiento y casas comparables del entorno): sus límites y condiciones mandan
  const vf = t.verificacion;
  if (vf) {
    const u = vf.urbanismo || {}, m = p.genoma.modelo || {}, n = p.genoma.n || 1, eu = (x) => Math.round(x).toLocaleString('es-ES');
    if (vf.clase && vf.clase !== 'urbano') condiciones.push(`clase de suelo verificada: ${vf.clase} (no es solar urbano)`);
    for (const h of vf.hallazgos || []) avisos.push(`verificación de la parcela: ${h}`);
    for (const c of vf.condiciones || []) condiciones.push(c);
    if (u.plantasMax && m.plantas > u.plantasMax) condiciones.push(`el modelo tiene ${m.plantas} plantas y el planeamiento de la parcela permite ${u.plantasMax}: no cabe tal cual`);
    if (u.edificable && (m.construida || 0) * n > u.edificable) condiciones.push(`${n} × ${eu(m.construida)} m² = ${eu(m.construida * n)} m² construidos superan la edificabilidad de trabajo de la parcela (${eu(u.edificable)} m², evidencia «${u.evidencia || 'validar'}»; el detalle está en la verificación de la parcela)`);
    if (u.ocupable && (m.huella || 0) * n > u.ocupable) condiciones.push(`${n} × ${eu(m.huella)} m² de huella = ${eu(m.huella * n)} m² superan la ocupación disponible (${eu(u.ocupable)} m²)`);
    if (u.viviendasMax && n > u.viviendasMax) condiciones.push(`${n} viviendas superan el máximo de la parcela (${u.viviendasMax})`);
    const ve = vf.ventaEntorno;
    if (ve && p.genoma.ventaM2 > ve.m2 * 1.15) condiciones.push(`venta simulada ${eu(p.genoma.ventaM2)} €/m²: un ${Math.round((p.genoma.ventaM2 / ve.m2 - 1) * 100)} % por encima de las casas comparables del entorno (${eu(ve.m2)} €/m², mediana de ${ve.n} en venta): rehacer con la venta del entorno`);
  }
  // OBSERVATORIO DEL NOTARIADO (Nora): lo escriturado frente a lo que simulamos
  const ob = p.observatorio;
  if (ob && !ob.sinDatos) {
    const L = ob.lectura, eu = (x) => Math.round(x).toLocaleString('es-ES');
    for (const a of ob.alertas || []) condiciones.push(`ALERTA de mercado de Nora: ${a}; una persona debe revisar el precio de venta antes de aprobar`);
    if (ob.brechaVenta != null && ob.brechaVenta > 0.25 && !(ob.alertas || []).length) avisos.push(`la venta simulada de la zona está un ${Math.round(ob.brechaVenta * 100)} % por encima de lo escriturado ante notario (${L.nombre}, ${ob.filtro}: ${eu(L.precioM2)} €/m², ${L.periodo})`);
    if (ob.mercadoEstrecho) avisos.push(`mercado estrecho según el Notariado: ${L.compraventas} compraventas de ${ob.filtro} en ${L.nombre} en ${L.periodo}`);
    if (ob.tendencia?.precio != null && ob.tendencia.precio < -0.05) avisos.push(`el precio escriturado baja un ${Math.round(-ob.tendencia.precio * 100)} % desde la lectura anterior (${ob.tendencia.desde})`);
    if (ob.tendencia?.compraventas != null && ob.tendencia.compraventas < -0.15) avisos.push(`las compraventas escrituradas bajan un ${Math.round(-ob.tendencia.compraventas * 100)} % desde la lectura anterior`);
    if (ob.caducada) avisos.push(`la lectura del Notariado tiene ${ob.dias} días: Nora debe actualizarla`);
  } else if (ob?.sinDatos) avisos.push('sin lectura del Notariado para este municipio: Nora debe leerla');
  // SUELO REAL (decisión del usuario, 3-dic-2026): el precio del suelo sale de anuncios reales de solares de la zona
  const sz = t.sueloZona;
  if (t.evidenciaPrecio !== 'anuncio') {
    if (!sz || sz.evidencia === 'concepto' || t.evidenciaPrecio === 'concepto') condiciones.push('precio del suelo sin anuncios reales de solares urbanos en la zona: registrar al menos 3 (Fotocasa, habitaclia, pisos.com, Idealista…)');
    else if (sz.evidencia === 'anuncio' && !sz.suficiente) condiciones.push(`precio del suelo con solo ${sz.anuncios} anuncio${sz.anuncios > 1 ? 's' : ''} real${sz.anuncios > 1 ? 'es' : ''} en la zona: hacen falta al menos 3`);
    else if (sz.evidencia === 'anuncio') avisos.push(`precio del suelo: mediana de ${sz.anuncios} anuncios reales de solares de la zona (${sz.m2} €/m², precio pedido y negociable)`);
  }
  if (A.mercado.contraste && A.mercado.sobreMercado > 0.25) avisos.push(`venta a ${Math.round(A.mercado.sobreMercado * 100)} % por encima del precio de mercado de la zona (${A.mercado.contraste.mercado} €/m²: ${A.mercado.contraste.criterio}); obra nueva puede justificar parte, pero hay que defenderlo con tasación`);
  if (A.procesos.evidenciaObra === 'concepto') condiciones.push('coste de obra sin presupuesto en esta región: hace falta un presupuesto regional con fuente');
  if (graves) condiciones.push(`la auditoría tiene ${graves} hallazgo${graves > 1 ? 's' : ''} grave${graves > 1 ? 's' : ''}`);
  // presidencia: se suma a la mayoría si el proceso está completo
  const otros = asientos.filter((x) => x.voto === 'a favor').length;
  if (p.comision) for (const c of p.comision.condiciones || []) avisos.push('comisión de promociones: ' + c);
  const proceso = p.comite?.aprobado && p.auditoria && p.auditoria.veredicto !== 'no conforme' && (p.genoma.n < UMBRAL_COMISION || p.comision?.autoriza);
  voto('presidencia', proceso && otros >= 3 ? 'a favor' : 'en contra', proceso ? `Proceso completo (comité ${p.comite.motivo}; auditoría ${p.auditoria.veredicto}). ${otros} de 4 consejeros a favor.` : 'El proceso no está completo (comité o auditoría).');
  const favor = asientos.filter((x) => x.voto === 'a favor').length;
  const aprobado = !vetos.length && favor >= 4;
  const veredicto = !aprobado ? 'rechazo' : condiciones.length ? 'condicionada' : 'definitiva';
  return { ts: new Date().toISOString(), veredicto, favor, contra: asientos.filter((x) => x.voto === 'en contra').length, asientos, condiciones, vetos, avisos,
    nota: veredicto === 'definitiva' ? 'Aprobación definitiva del laboratorio: una persona puede elevarlo a la dirección.' : veredicto === 'condicionada' ? 'Los números aguantan, pero falta evidencia: no se eleva hasta resolver las condiciones.' : 'Rechazado por el consejo.' };
}

// ———————————————————————————— COMISIÓN DE PROMOCIONES (3-dic-2026) ————————————————————————————
// Decisión del usuario: las promociones grandes (3 viviendas o más) pasan por una capa más de agentes especializados que las
// autorizan ANTES del consejo de expertos. Criterios explícitos; los umbrales son «concepto» del laboratorio (a validar).
export const UMBRAL_COMISION = 3;
export const COMISION = [
  { id: 'sira', nombre: 'Sira', titulo: 'Urbanismo y división (IA)', color: '#7cc4ff', veto: true },
  { id: 'iu', nombre: 'Iu', titulo: 'Comercial y absorción (IA)', color: '#ffb86b' },
  { id: 'marti', nombre: 'Martí', titulo: 'Producción e industrialización (IA)', color: '#a3e07c' },
  { id: 'aina', nombre: 'Aina', titulo: 'Riesgo y financiación estructurada (IA)', color: '#ff8fb1', veto: true },
  { id: 'ot', nombre: 'Ot', titulo: 'Normativa y licencias (IA)', color: '#c9a7ff', veto: true }
];
export const CRITERIOS_COMISION = { m2ParcelaMin: 150, capacidadHubM2Ano: 12000, limiteAportado: 5e6, apalancamientoMax: 0.8, perdidaEstresMax: 0.3 };

export function decidirComision(p) {
  const g = p.genoma, t = p.terreno, s = p.simulacion || g.mc || {}, A = p.analisis, C = CRITERIOS_COMISION, n = g.n;
  const asientos = [], vetos = [], condiciones = [];
  const voto = (id, v, texto, extra = {}) => { const c = COMISION.find((x) => x.id === id); asientos.push({ id, nombre: c.nombre, titulo: c.titulo, voto: v, texto, ...extra }); };
  // Sira · urbanismo
  const porViv = t.superficie / n;
  if (porViv < C.m2ParcelaMin) { voto('sira', 'en contra', `${Math.round(porViv)} m² de parcela por vivienda: por debajo de ${C.m2ParcelaMin} m² no hay división razonable.`, { veto: true }); vetos.push('urbanismo: parcela por vivienda insuficiente'); }
  else voto('sira', 'a favor', `${n} viviendas sobre ${Math.round(t.superficie)} m² (${Math.round(porViv)} m² por vivienda) caben con los límites de trabajo (40 % de ocupación, 0,7 m²/m²).`);
  condiciones.push(n >= 5 ? 'división o segregación autorizada y proyecto de urbanización interior (viales, servicios)' : 'división horizontal o segregación autorizada');
  // Iu · comercial y absorción
  const extra = mesesVenta(n), lenta = resultadoEscenario(g, { delay: extra + 6 });
  const sobreM = A?.mercado?.sobreMercado;
  if (lenta.anual < 0) voto('iu', 'en contra', `Vender ${n} viviendas lleva ${extra} meses más que una; si además se retrasa 6 meses, la rentabilidad cae a ${pc(lenta.anual)}.`);
  else if (lenta.anual >= 0.04 && (sobreM == null || sobreM <= 0.15)) voto('iu', 'a favor', `${n} viviendas a 2 por mes: ${extra} meses más de venta; con 6 de retraso aún da ${pc(lenta.anual)}.${sobreM != null ? ` Precio a ${pc(sobreM, 0)} del mercado.` : ''}`);
  else voto('iu', 'abstención', `Absorción justa: con ${extra + 6} meses más de venta queda en ${pc(lenta.anual)}${sobreM != null ? ` y el precio va a ${pc(sobreM, 0)} del mercado` : ''}.`);
  if (n > 6) condiciones.push('preventas de al menos el 30 % de las viviendas antes de iniciar la obra');
  // Martí · producción
  const m2 = Math.round(g.modelo.construida * n), L = A?.procesos?.logistica;
  if (L?.mar && L?.nodo?.includes('Menorca') && m2 > C.capacidadHubM2Ano * 0.75) voto('marti', 'en contra', `${m2} m² en 9 meses superan el 75 % de la capacidad anual del Hub de Menorca (${C.capacidadHubM2Ano} m²/año).`);
  else { voto('marti', 'a favor', `${m2} m² industrializados (${L ? `${L.camiones} camiones desde ${L.nodo}${L.mar ? ', con travesía' : ''}` : 'logística por confirmar'}).`); if (!L?.nodo?.includes('Menorca')) condiciones.push('confirmar la capacidad de la planta de la red CUEVA para el calendario de obra'); }
  // Aina · riesgo y financiación
  const ap = s.aportado || 0, apal = A?.base ? null : null; void apal;
  const r = resultadoEscenario(g, {}), estres = A?.estres;
  if (ap > C.limiteAportado) { voto('aina', 'en contra', `Necesita ${Math.round(ap / 1000)} k€: por encima de ${C.limiteAportado / 1e6} M€ por operación (límite ECSP y concentración).`, { veto: true }); vetos.push('financiación: operación demasiado grande para una sola captación'); }
  else if ((estres?.probPerdida ?? 0) > C.perdidaEstresMax) voto('aina', 'en contra', `Bajo estrés la P(pérdida) es ${pc(estres.probPerdida)}: demasiado para una promoción de ${n} viviendas.`);
  else voto('aina', 'a favor', `${Math.round(ap / 1000)} k€ entre capital y préstamo, dentro del límite; bajo estrés P(pérdida) ${pc(estres?.probPerdida ?? 0)}; múltiplo base ${r.multiplo.toFixed(2).replace('.', ',')}.`);
  // Ot · normativa y licencias: lista de comprobación (lectura de diseño, NO asesoramiento jurídico; validar con abogado y arquitecto)
  const norma = ['licencia de obra mayor y proyecto conforme al Código Técnico de la Edificación (RD 314/2006)', 'seguro decenal del promotor (Ley 38/1999 de Ordenación de la Edificación, art. 19)'];
  if (n >= 3) norma.push('régimen de propiedad horizontal o licencia de segregación o parcelación según la normativa urbanística autonómica');
  if (n > 6) norma.push('garantía de las cantidades anticipadas por los compradores en las preventas (Ley 38/1999, disposición adicional primera)');
  if (n >= 5) norma.push('comprobar si es una actuación de urbanización (podría exigir reserva de suelo para vivienda protegida; texto refundido de la Ley de Suelo, art. 20)');
  if (t.clase === 'RU') { voto('ot', 'en contra', 'Suelo rústico según Catastro: no admite una promoción de viviendas.', { veto: true }); vetos.push('normativa: suelo rústico'); }
  else if (t.evidencia === 'simulado' || (t.evidencia === 'anuncio' && !t.rc)) voto('ot', 'abstención', `Sin referencia catastral no puedo comprobar la clase de suelo ni el planeamiento. Lista a cumplir: ${norma.join('; ')}.`);
  else voto('ot', 'a favor', `Suelo urbano (${t.clase || 'según la fuente'}). Lista a cumplir antes de comprometer: ${norma.join('; ')}.`);
  condiciones.push(...norma.map((x) => 'normativa: ' + x));
  const favor = asientos.filter((x) => x.voto === 'a favor').length;
  const autoriza = !vetos.length && favor >= 3;
  return { ts: new Date().toISOString(), autoriza, favor, contra: asientos.filter((x) => x.voto === 'en contra').length, asientos, vetos, condiciones,
    nota: autoriza ? 'Autorizada por la comisión de promociones: pasa al consejo de expertos.' : 'No autorizada por la comisión de promociones.' };
}
