// OPERACIONES REALES de space.med · programa OADAC Mallorca (dossier R04, 2-dic-2026): Bellavista y Badia Blava.
//
// Cómo se traslada el dossier al modelo de space.med (y qué NO se inventa):
//  · Estructura del dossier: socios → space.med (sociedad inversora) → promotora por proyecto (titular del suelo, contrata y vende)
//    → constructora (producción y montaje en Mallorca). Necesidad de capital: 500.000 € de fondos propios por operación + deuda al 6 %.
//  · Tramo CAP «Capital de la promotora» = esos fondos propios. Se liberan por hitos con evidencia que salen del calendario de caja
//    del propio dossier (M0 suelo · M1–M6 estudios/licencia · M7 inicio de obra). Instrumento, ticket y reparto: POR FORMALIZAR.
//  · Tramo OBR «Financiación de obra» = la deuda que el dossier modeliza al 6 % (no comprometida). El dossier prevé banca; space.med
//    PROPONE (concepto) poder abrirla también a inversores, liberada certificación a certificación (así lo pide el dossier: pagos por
//    certificación mensual revisada por la dirección facultativa y aprobada por la promotora).
//  · NADA está abierto a inversión: ambos tramos están «en estudio». Solo se admite registrar INTERÉS NO VINCULANTE (sin pedir fondos).
//  · El motor de la demostración NO toca estas operaciones; no hay piezas hasta que el despiece real exista.
//  · Cifras: del dossier (fuente con su código D01, D02, H01…) con evidencia «validar»; lecturas propias de space.med, «concepto».
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fallo, ahora, sha256, eur } from './util.mjs';
import { cifra, EV } from './cueva.mjs';
import { defaults as PARAMS, calculate, lecturaCapital } from '../public/comun/promocion-finanzas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DOSSIER = JSON.parse(fs.readFileSync(path.join(RAIZ, 'operaciones', 'oadac-mallorca-r04.json'), 'utf8'));
const FUENTE = `Dossier OADAC Mallorca ${DOSSIER.revision} (${DOSSIER.fecha})`;
const fmt = (n) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' }).format(Math.round(n));

export const PROGRAMA = {
  id: 'OADAC-MALLORCA', nombre: 'OADAC Mallorca', titulo: DOSSIER.titulo, revision: DOSSIER.revision, fecha: DOSSIER.fecha, huella: DOSSIER.huella, archivo: DOSSIER.archivo,
  relacion: 'Dos operaciones diferenciadas: el dossier no presupone ejecutar ambas simultáneamente.',
  estructura: [['Inversores de la plataforma', 'El 100 % de la financiación: capital del proyecto y préstamo de obra'], ['space.med · plataforma y puente', 'Compromisos, llamadas de capital, conciliación y CUEVA como sistema auditor. No custodia fondos'], ['Promotora OADAC · sociedad del proyecto (a constituir)', 'Titular del suelo: contrata, paga a la constructora y vende. No retiene beneficio'], ['Constructora', 'Producción y montaje en Mallorca · margen propio']],
  financiacion: 'Decisión del promotor (2-dic-2026): la operación se financia al 100 % en la plataforma, sin capital de la promotora ni deuda bancaria. El dossier R04 preveía 500.000 € de fondos propios y deuda al 6 %: el reparto se mantiene, pero ambos tramos los aportan inversores de la plataforma, así que las cifras del dossier no cambian.',
  aviso: 'La presentación expone una estructura y unos términos propuestos. No acredita capital captado, financiación concedida, permisos obtenidos ni acuerdos firmados.'
};

const OPS = [
  { id: 'BELLAVISTA', clave: 'base', nombre: 'Bellavista', lugar: 'Palma · Mallorca', coords: [39.575, 2.655], casas: 1,
    lema: 'Una vivienda Natura original: sin garaje, con la pérgola original de lamas y carpintería exterior blanca.', fuentes: ['D01', 'H01'] },
  { id: 'BADIA-BLAVA', clave: 'alt', nombre: 'Badia Blava', lugar: 'Llucmajor · Mallorca', coords: [39.437, 2.728], casas: 2,
    lema: 'Dos viviendas Natura sobre una parcela de estudio de 600 m², con piscina por vivienda y segregación previa.', fuentes: ['D02', 'H01', 'G02'], refCatastral: '8755923DD7685N' }
];

/** texto de la regla de cada partida, como lo explica el dossier (función rule() del dossier, reproducida) */
function regla(r, k) {
  const n2 = r.p.n === 2;
  const m = { A01: `${fmt(r.p.land)} € de suelo; repercusión ${n2 ? '50/50' : 'del 100 %'}.`, A02: `Hipótesis de AJD: 1,5 % sobre ${fmt(r.p.land)} €.`, A04: `${r.p.n} × ${r.p.area} m² × ${fmt(r.p.costSqm)} €/m². Proyecto y pérgola original incluidos.`,
    A13: `Provisión de ${fmt(r.p.segTech)} € para el conjunto.`, A14: `Provisión de ${fmt(r.p.segLegal)} € para el conjunto.`, A15: `1,5 % sobre ${fmt(r.p.land / 2)} € de porción segregada antes de edificar; base a comprobar.`,
    B01: `5 % de ${fmt(r.A.A04 + r.A.A05 + r.A.A06 + r.A.A07)} €. Su utilización no duplica el coste.`, B04: `2 % de ${fmt(r.sales)} € de ventas sin IVA.`, B05: `${fmt(125 * r.p.n)} €/mes durante ${r.months} meses.`,
    B07: `${r.interest.toLocaleString('es-ES', { maximumFractionDigits: 2 })} € simulados + 10 %, redondeados al siguiente tramo de 5.000 €.` };
  return m[k] || DOSSIER.rules[k]?.[n2 ? 1 : 0] || '';
}
const evidenciaPartida = (k) => (['A01'].includes(k) ? EV.VAL : EV.VAL);

/** todo lo económico de una operación con el motor del dossier */
export function economics(params) {
  const r = calculate(params);
  const lect = lecturaCapital(r, 25);
  const partidas = (g) => Object.entries(r[g]).filter(([k, v]) => v !== 0 || !['A13', 'A14', 'A15'].includes(k)).map(([k, v]) => ({ codigo: k, concepto: DOSSIER.labels[k], importe: v, porVivienda: v / r.p.n, regla: regla(r, k), evidencia: evidenciaPartida(k) }));
  return { r, lect, presupuesto: { A: partidas('A'), B: partidas('B'), totalA: r.totalA, totalB: r.totalB, total: r.total } };
}

function tramosDe(op, r) {
  const p = r.p;
  const mes = (a, b) => r.monthly.filter((q) => q.month >= a && q.month <= b).reduce((s, q) => s + q.equityUsed, 0);
  const m0 = mes(0, 0), m16 = mes(1, 6), resto = p.equity - m0 - m16;
  const pc = (x) => Math.round((x / p.equity) * 1000) / 10;
  const lect = lecturaCapital(r, 25);
  const cap = { id: `${op.id}-CAP`, promo: op.id, codigo: 'CAP', nombre: 'Capital del proyecto', fases: ['C01', 'C02', 'C07', 'C08'], color: 'violet', real: true,
    tipo: 'Participación de los inversores en la sociedad del proyecto: cobra el beneficio tras el préstamo · instrumento por formalizar',
    retorno: cifra(+(lect.anual * 100).toFixed(2), `Lectura de space.med: beneficio de la sociedad del proyecto tras IS al 25 % (${fmt(lect.netoTrasIS)} €) sobre ${fmt(p.equity)} € de capital de inversores, anualizado en ${r.months} meses, antes de comisiones. Reparto y comisiones por acordar (D01 §04)`, EV.CON),
    plazo: r.months, riesgo: 6, garantia: 'Participación en la sociedad del proyecto, titular del suelo. Cobra después del préstamo de obra. Sin garantía de capital ni de rendimiento.', ticket: 'por formalizar (D01 §01)',
    objetivo: Math.round(p.equity * 100), minimo: 10000, participacion: 5000, estado: 'estudio', liberado: 0,
    hitos: [
      { id: `${op.id}-CAP-H1`, nombre: 'Suelo escriturado: título, cargas y comprobación urbanística', pct: pc(m0), cond: { tipo: 'manual', que: 'escritura de compra, nota simple y comprobación urbanística (expediente 01)' }, estado: 'pendiente', mes: 'M0' },
      { id: `${op.id}-CAP-H2`, nombre: op.casas >= 2 ? 'Segregación o división, estudios, proyecto y licencia solicitada' : 'Estudios, proyecto y licencia solicitada', pct: pc(m16), cond: { tipo: 'manual', que: op.casas >= 2 ? 'segregación o división autorizada, topografía y geotecnia, solicitud de licencia' : 'topografía y geotecnia, solicitud de licencia' }, estado: 'pendiente', mes: 'M1–M6' },
      { id: `${op.id}-CAP-H3`, nombre: 'Acta de inicio de obra firmada', pct: Math.round((100 - pc(m0) - pc(m16)) * 10) / 10, cond: { tipo: 'manual', que: 'acta de inicio: proyecto, permisos, terreno y condiciones de implantación (obra §03)' }, estado: 'pendiente', mes: 'M7' }
    ] };
  const draws = r.monthly.filter((q) => q.draw > 0);
  const primera = draws[0]?.month ?? 7;
  const obraDraws = draws.filter((q) => q.month <= 15);
  const tot = r.principal;
  const hitosObr = obraDraws.map((q) => ({ id: `${op.id}-OBR-M${q.month}`, nombre: `Certificación de obra M${q.month} revisada por la DF y aprobada por la promotora`, pct: Math.round((q.draw / tot) * 1000) / 10, cond: { tipo: 'certificacion', mes: q.month }, estado: 'pendiente', mes: `M${q.month}` }));
  hitosObr.push({ id: `${op.id}-OBR-CIERRE`, nombre: 'Piscina, exteriores, contingencia, obra nueva y gastos hasta la venta (facturas conciliadas)', pct: Math.round((100 - hitosObr.reduce((a, h) => a + h.pct, 0)) * 10) / 10, cond: { tipo: 'manual', que: 'facturas y justificantes conciliados con el presupuesto vigente' }, estado: 'pendiente', mes: `M16–M${r.months}` });
  const obr = { id: `${op.id}-OBR`, promo: op.id, codigo: 'OBR', nombre: 'Préstamo de obra de los inversores', fases: ['C02', 'C05', 'C07'], color: 'acc', real: true,
    tipo: 'Préstamo de inversores de la plataforma con disposiciones por certificación: intereses capitalizados y devolución con la venta (sustituye a la deuda bancaria del dossier)',
    retorno: cifra(p.rate, `D01 §03 · ${p.rate} % anual sobre el saldo dispuesto, el tipo que el dossier preveía para la deuda; ahora lo cobran los inversores del préstamo`, EV.VAL),
    plazo: r.months - primera + 1, riesgo: 4, garantia: 'Cobra antes que el capital. Primera disposición cuando se ha aplicado el capital del proyecto. Garantías propuestas: hipoteca sobre el suelo a favor de los prestamistas y prenda sobre las piezas fabricadas e identificadas (concepto).', ticket: 'por formalizar',
    objetivo: Math.round(r.principal * 100), minimo: 10000, participacion: 5000, estado: 'estudio', liberado: 0, hitos: hitosObr, prelacion: 1 };
  cap.prelacion = 2;
  return [obr, cap];
}

function expedienteDe(op) {
  const it = (id, nombre, ref) => ({ id, nombre, ref, estado: 'pendiente', evidencias: [] });
  const hitos = [
    { id: '01', nombre: 'Suelo y capacidad', desc: 'Título, cargas, topografía y comprobación urbanística' + (op.casas === 2 ? '; segregación' : '') + '.', items: [
      it('01-titulo', 'Título de propiedad y nota simple', 'D01'), it('01-cargas', 'Cargas, gravámenes y situación registral', 'L2'), it('01-topo', 'Topografía y geotecnia', 'A09'),
      it('01-urb', 'Comprobación urbanística (ocupación, edificabilidad, retranqueos, accesos)', 'U02'),
      ...(op.casas === 2 ? [it('01-seg', 'Segregación de 600 m² en dos fincas: parcela y fachada mínimas, autorización', 'U01'), it('01-cat', 'Referencia catastral 8755923DD7685N y superficie conciliada (600 / 603 / 606,545 m²)', 'G02')] : [it('01-cat', 'Referencia catastral y ortofoto de la parcela', 'D01')])] },
    { id: '02', nombre: 'Producto y contrato', desc: 'Proyecto, mediciones, muestras, oferta cerrada y calendario.', items: [
      it('02-proy', 'Proyecto básico y de ejecución de Natura', 'S27'), it('02-med', 'Mediciones y conciliación de superficie (203 m² frente a 193,278 m² del motor)', 'G02'),
      it('02-mues', 'Muestras: fachada mineral rosada, carpintería blanca (RAL 9016 propuesto), pérgola', 'D03'), it('02-oferta', 'Oferta cerrada de construcción conciliada con la memoria R04', 'S10'), it('02-cal', 'Calendario contractual de fabricación, montaje y entrega', 'S10')] },
    { id: '03', nombre: 'Capital y financiación', desc: 'Vehículos, pacto, instrumento, derechos, garantías y oferta bancaria.', items: [
      it('03-veh', 'Constitución de la promotora de proyecto y participación de space.med', 'D01'), it('03-pacto', 'Pacto de socios: órganos, mayorías, decisiones reservadas y conflictos', 'D01'),
      it('03-instr', 'Instrumento, ticket, participación económica y prioridades de reparto', 'F11'), it('03-banco', 'Oferta bancaria: importe, garantías, calendario y liberación de cargas', 'H01'), it('03-regul', 'Encaje regulatorio de la captación (PSFP/ECSP, ECR/SICC)', 'F8')] },
    { id: '04', nombre: 'Puesta en servicio CUEVA', desc: 'Expediente cargado, permisos de acceso, circuito de certificación e informes.', items: [
      it('04-exp', 'Expediente real cargado en CUEVA', 'C01'), it('04-perm', 'Permisos de acceso por función probados', 'C01'), it('04-cert', 'Circuito completo de una certificación validado', 'C01'), it('04-inf', 'Primer cierre mensual e informe al socio', 'C01')] }
  ];
  return { op: op.id, hitos, certificaciones: [], hallazgos: [], contratado: 0, facturado: 0, pagado: 0 };
}

function hallazgosDe(op, r, otra) {
  const H = [];
  const add = (id, severidad, titulo, detalle, { impacto = null, responsable = 'promotora', fuente, origen = 'dossier', evidencia = EV.VAL } = {}) => H.push({ id: `${op.id}-${id}`, severidad, titulo, detalle, impacto, responsable, fuente, origen, evidencia, estado: 'abierto', ts: ahora() });
  const ivaSuelo = r.p.land * 0.21;
  add('FIN', 'alta', 'Financiación completa por captar', `La operación se financia al 100 % en la plataforma: ${eur(Math.round(r.p.equity * 100))} de capital del proyecto y ${eur(Math.round(r.principal * 100))} de préstamo de obra (saldo máximo ${eur(Math.round(r.peakDebt * 100))} con intereses). Total a comprometer: ${eur(Math.round(r.preSale * 100))}. Hasta tenerlo garantizado no debe firmarse la compra del suelo.`, { impacto: r.preSale, responsable: 'financiero', fuente: 'Decisión del promotor 2-dic-2026 · caja del dossier' });
  add('REG', 'media', 'Encaje regulatorio de la captación (hipótesis: no se necesita)', 'Se trabaja como colocación privada a inversores conocidos, sin autorización de la CNMV y sin que space.med toque los fondos. Si la captación se abre al público en línea, revisar el Reglamento (UE) 2020/1503 (financiación participativa) y la Ley 22/2014; si la plataforma llegara a recibir fondos, el Real Decreto-ley 19/2018 de servicios de pago.', { responsable: 'jurídico', fuente: 'F8 · F11 · decisión del promotor' });
  add('SOCIO', 'baja', 'Reparto: todo el beneficio para los inversores', 'Decidido: la promotora OADAC no retiene beneficio; tras el préstamo, el Impuesto de Sociedades y lo que cobra space.med (comisiones y servicios), todo es para los inversores del capital. Falta fijar en el pacto de socios el retorno preferente y los importes.', { responsable: 'jurídico', fuente: 'Decisión del promotor 2-dic-2026 · D01 §04' });
  add('VINC', 'media', 'Servicios del grupo space.med: operaciones vinculadas', 'Marketing, registros, constitución, contabilidad y asesoría prestados por space.med o por sociedades del grupo: precio de mercado, contrato con alcance, información a los inversores y aprobación del conflicto de interés en el pacto de socios.', { responsable: 'jurídico', fuente: 'Ley del Impuesto sobre Sociedades, art. 18 · D01 §02', evidencia: EV.VAL });
  add('OFERTA', 'media', 'Precio de construcción pendiente de oferta cerrada', `${fmt(r.p.costSqm)} €/m² es un precio objetivo con proyecto. La memoria de calidades R04 debe conciliarse con la oferta cerrada antes de comprometer el presupuesto.`, { impacto: r.A.A04, responsable: 'técnico', fuente: 'Obra §01 · D03' });
  add('SUP', 'media', 'Superficie por conciliar', `Economics con ${r.p.area} m² por vivienda; el motor del generador da 193,278 m² (diferencia 9,722 m², 4,8 %). A ${fmt(r.p.costSqm)} €/m² son ${fmt(9.722 * r.p.costSqm * r.p.n)} € en la operación.`, { impacto: 9.722 * r.p.costSqm * r.p.n, responsable: 'técnico', fuente: 'G02 · análisis space.med', origen: 'analisis' });
  add('IVA', 'media', 'El IVA del suelo inmoviliza fondos propios', `El 21 % de IVA del suelo (${eur(Math.round(ivaSuelo * 100))}) se paga en M0 y no se recupera hasta la venta en el modelo: es el ${Math.round((ivaSuelo / r.p.equity) * 100)} % de los fondos propios. Estudiar con el asesor fiscal la devolución mensual (REDEME) o la solicitud de devolución para liberar caja y retrasar la primera disposición de deuda.`, { impacto: ivaSuelo, responsable: 'fiscal', fuente: 'Caja del dossier (M0) · F1 · análisis space.med', origen: 'analisis' });
  add('CAJA', 'baja', 'Caja parcial', 'La caja incluye el IVA del suelo pero no el del resto de facturas (obra y servicios): la financiación transitoria real será algo mayor que la modelizada.', { responsable: 'financiero', fuente: 'D01 §03' });
  add('IS', 'baja', 'Tipo del Impuesto sobre Sociedades por confirmar', 'Comprobar el tipo del ejercicio de venta (microempresa, reducida dimensión o general) considerando la cifra de negocios del grupo; la filial no aplica automáticamente el 15 % de nueva creación.', { responsable: 'fiscal', fuente: 'F2 · F3' });
  add('CEE', 'baja', 'Certificación energética no emitida', 'No se comunica letra energética hasta el certificado; la eficiencia se fijará por proyecto.', { responsable: 'técnico', fuente: 'Calidades · confort' });
  add('PLUS', 'baja', 'Plusvalía municipal provisional', 'Provisión conservadora de 5.000 € por vivienda; recalcular con datos catastrales.', { impacto: r.A.A12, responsable: 'fiscal', fuente: 'A12' });
  add('CUEVA', 'baja', 'Contraste CUEVA del coste de construcción', `${fmt(r.p.costSqm)} €/m² con proyecto frente al coste orientativo del motor Galaxia para casas EDRO de dos plantas (≈1.090–1.380 €/m², sin piscina, sin margen de constructora y fuera de Mallorca). La diferencia puede justificarse por producto, ubicación insular y alcance; conviene que la oferta cerrada la explique partida a partida.`, { responsable: 'técnico', fuente: 'Galaxia EDRO (mcp cueva, 2-dic-2026) · análisis space.med', origen: 'analisis', evidencia: EV.CON });
  if (op.casas === 1) {
    add('PARC', 'media', 'Parcela de Bellavista sin identificar en el expediente', 'El dossier no aporta referencia catastral ni ortofoto de Bellavista (la ortofoto disponible es de la parcela de Llucmajor).', { responsable: 'promotora', fuente: 'Documentación del dossier · análisis space.med', origen: 'analisis' });
  } else {
    add('SEG', 'alta', 'La segregación es una premisa', 'La división de 600 m² en dos fincas de 300 m² está pendiente de documentación urbanística: parcela y fachada mínimas, ocupación, edificabilidad, accesos y retranqueos. Sin ella no hay dos viviendas.', { responsable: 'técnico', fuente: 'D02 · U01 · U02' });
    add('LEV', 'alta', 'Préstamo grande frente al capital', `El préstamo de los inversores cubre el ${Math.round((r.principal / r.preSale) * 100)} % de los pagos antes de la venta (${fmt(r.principal)} € de ${fmt(r.preSale)} €), sin anticipos de compradores. Su garantía depende de la hipoteca sobre el suelo y del valor de venta: valorar una preventa o un capital mayor para proteger el préstamo.`, { impacto: r.principal, responsable: 'financiero', fuente: 'Caja del dossier · análisis space.med', origen: 'analisis', evidencia: EV.CON });
    add('SUPP', 'media', 'Superficie de parcela por conciliar', '600 m² en el ejercicio económico, 603 m² en el registro del modelo y 606,545 m² en el polígono del generador.', { responsable: 'técnico', fuente: 'G02' });
    add('CARG', 'media', 'Liberación de cargas por finca', 'La financiación debe fijar la liberación de cargas por finca: vender una unidad no extingue las obligaciones de la otra.', { responsable: 'financiero', fuente: 'Obra §05' });
  }
  if (otra) add('ALT', 'baja', 'Decisión entre alternativas', `Frente a ${otra.nombre}, ${op.nombre} ${r.profit > otra.r.profit ? 'aporta' : 'resta'} ${eur(Math.round(Math.abs(r.profit - otra.r.profit) * 100))} de beneficio antes de IS con ${eur(Math.round(Math.abs(r.peakDebt - otra.r.peakDebt) * 100))} ${r.peakDebt > otra.r.peakDebt ? 'más' : 'menos'} de deuda máxima. Margen sobre ventas ${r.margin.toFixed(1).replace('.', ',')} % frente a ${otra.r.margin.toFixed(1).replace('.', ',')} %.`, { responsable: 'socios', fuente: 'Comparativa del dossier · motor portado', origen: 'analisis' });
  return H;
}

/** alta de las dos operaciones reales (migración 0.3) */
export function sembrarOperaciones(soc) {
  const E = soc.E;
  E.expedientes ||= {}; E.intereses ||= []; E.contadores.int ||= 0; E.contadores.cert ||= 0;
  soc.libro.anotar('operacion.dossier', { actor: { id: 'importacion', rol: 'sistema', nombre: 'Importación del dossier' }, objeto: PROGRAMA.id, datos: { titulo: PROGRAMA.titulo, revision: PROGRAMA.revision, fecha: PROGRAMA.fecha, archivo: PROGRAMA.archivo, huella: PROGRAMA.huella } });
  const calc = Object.fromEntries(OPS.map((op) => [op.id, calculate(PARAMS[op.clave])]));
  for (const op of OPS) {
    const r = calc[op.id];
    const otraOp = OPS.find((x) => x.id !== op.id);
    const promo = { id: op.id, nombre: op.nombre, lugar: op.lugar, coords: op.coords, lema: op.lema, modelo: 'venta', casas: op.casas, genoma: null, real: true, programa: PROGRAMA.id,
      clave: op.clave, refCatastral: op.refCatastral || null, operador: 'OADAC (promotora)', revision: PROGRAMA.revision,
      producto: { nombre: 'Natura original', descripcion: 'Sin garaje, pérgola Natura original de lamas de madera, carpintería exterior blanca, fachada mineral rosada. Producción y montaje en Mallorca.', sistema: 'Industrializado CUEVA/EDRO (catálogo técnico EDRO V10 y manual de montaje V19, S27)', fuente: `${FUENTE} · Calidades · S27 · G01`, evidencia: EV.VAL },
      casa: { m2: 203, plantas: 2, ancho: 10.5, fondo: 9.75, clase: '—', kwh: null, dormitorios: '—', banos: '—', fuente: `${FUENTE} · H01: 203 m² por vivienda. El volumen dibujado es ilustrativo, no el proyecto.`, evidencia: EV.VAL },
      imagenes: { portada: DOSSIER.imagenes.portada, materiales: DOSSIER.imagenes.materiales, ...(op.casas === 2 ? { ortofoto: DOSSIER.imagenes.ortofoto } : {}) },
      parametros: PARAMS[op.clave],
      economia: {
        suelo: cifra(r.A.A01, `A01 · ${regla(r, 'A01')} (${op.fuentes[0]})`, EV.VAL),
        obra: cifra(r.A.A04, `A04 · ${regla(r, 'A04')} Precio de constructora; oferta cerrada pendiente`, EV.VAL),
        ventas: cifra(r.sales, `Objetivo de estudio del promotor sin IVA (${fmt(r.p.sale)} €/vivienda); no es tasación ni venta asegurada (${op.fuentes[0]})`, EV.VAL),
        costeTotal: cifra(r.total, 'A (suelo, obra y legalización) + B (reservas y gestión) del dossier', EV.VAL),
        margen: cifra(r.profit, 'Beneficio de la promotora antes de Sociedades = ventas − costes (incluidas reservas)', EV.VAL, { sobreVentas: +r.margin.toFixed(2) }),
        capital: cifra(r.p.equity, 'Capital del proyecto aportado por inversores de la plataforma (el dossier lo preveía como fondos propios; sin capital de la promotora)', EV.VAL),
        financiacion: cifra(Math.round(r.preSale), 'Financiación total en la plataforma: capital + préstamo de obra = pagos antes de la venta (caja del dossier)', EV.VAL),
        deudaMax: cifra(Math.round(r.peakDebt), `Saldo máximo del préstamo de los inversores con intereses capitalizados al ${r.p.rate} %`, EV.VAL)
      },
      perfil: 'estudio', inicio: new Date('2026-12-02T09:00:00Z').toISOString(), puertaFabrica: 0 };
    E.promociones.push(promo);
    E.tramos.push(...tramosDe(op, r));
    const exp = expedienteDe(op);
    exp.hallazgos = hallazgosDe(op, r, { nombre: otraOp.nombre, r: calc[otraOp.id] });
    E.expedientes[op.id] = exp;
    soc.libro.anotar('operacion.alta', { actor: { id: 'importacion', rol: 'sistema', nombre: 'Importación del dossier' }, objeto: op.id,
      datos: { nombre: op.nombre, casas: op.casas, ventas: Math.round(r.sales * 100), coste: Math.round(r.total * 100), beneficio: Math.round(r.profit * 100), capital: Math.round(r.p.equity * 100), deudaMax: Math.round(r.peakDebt * 100), estado: 'estudio', fuente: FUENTE, huellaDossier: PROGRAMA.huella.valor } });
    for (const h of exp.hallazgos) soc.libro.anotar('expediente.hallazgo', { actor: { id: 'cueva', rol: 'sistema', nombre: 'CUEVA · sistema auditor' }, objeto: h.id, datos: { op: op.id, severidad: h.severidad, titulo: h.titulo, origen: h.origen, fuente: h.fuente } });
  }
  soc.reindexar();
  soc.guardar(true);
}

// ———————————————————————————— lectura ————————————————————————————
const opDe = (soc, id) => { const p = soc.pro.get(id); if (!p || !p.real) fallo(404, 'Operación no encontrada'); return p; };
function avanceExpediente(exp) {
  const items = exp.hitos.flatMap((h) => h.items);
  return { items: items.length, aportados: items.filter((i) => i.estado !== 'pendiente').length, aprobados: items.filter((i) => i.estado === 'aprobado').length,
    hallazgosAbiertos: exp.hallazgos.filter((h) => h.estado === 'abierto').length, altos: exp.hallazgos.filter((h) => h.estado === 'abierto' && h.severidad === 'alta').length };
}
export function resumenOperacion(soc, p, invId = null) {
  const { r, lect } = economics(p.parametros);
  const exp = soc.E.expedientes[p.id];
  const ints = soc.E.intereses.filter((i) => i.op === p.id && i.estado === 'registrado');
  return { id: p.id, nombre: p.nombre, lugar: p.lugar, lema: p.lema, casas: p.casas, coords: p.coords, imagenes: p.imagenes, revision: p.revision, real: true, estado: p.perfil,
    origen: p.origen || 'dossier', programa: p.programa, tipologia: p.origen === 'laboratorio' ? p.producto?.nombre : 'Natura', laboratorio: p.laboratorio || null,
    ventas: r.sales, coste: r.total, beneficio: r.profit, margen: r.margin, capital: r.p.equity, deudaMax: r.peakDebt, principal: r.principal, meses: r.months, venta: r.p.sale, area: r.p.area,
    equilibrio: r.breakEvenUnit, colchon: lect.colchonVenta, apalancamiento: lect.apalancamiento, anualTrasIS: lect.anual, sobreCapital: lect.sobreCapital,
    interes: { total: ints.reduce((a, i) => a + i.importe, 0), personas: new Set(ints.map((i) => i.inversor)).size, mio: invId ? ints.filter((i) => i.inversor === invId).reduce((a, i) => a + i.importe, 0) : undefined },
    expediente: avanceExpediente(exp) };
}
export function operaciones(soc, invId = null) {
  const l = soc.E.promociones.filter((p) => p.real && !p.retirada).map((p) => resumenOperacion(soc, p, invId)); // 0.8: las retiradas no se listan
  return { programa: PROGRAMA, programaLab: PROGRAMA_LAB, operaciones: l };
}
export function operacion(soc, id, { invId = null, staff = false } = {}) {
  const p = opDe(soc, id);
  const { r, lect, presupuesto } = economics(p.parametros);
  const exp = soc.E.expedientes[id];
  const tramos = soc.E.tramos.filter((t) => t.promo === id).map((t) => soc.tramoPublico(t));
  const ints = soc.E.intereses.filter((i) => i.op === id && (staff || i.inversor === invId)).map((i) => ({ ...i, nombre: staff ? soc.inv.get(i.inversor)?.nombre : undefined }));
  const lab = p.programa === PROGRAMA_LAB.id;
  const fuentes = lab ? p.fuentesLab || {} : Object.fromEntries(Object.entries(DOSSIER.sources).map(([k, v]) => [k, v]));
  return { ...resumenOperacion(soc, p, invId), promo: { ...p, ...soc.statsPromo(p) }, programa: programaDe(p), parametros: p.parametros, economia: p.economia, producto: p.producto, refCatastral: p.refCatastral,
    presupuesto, impuestos: r.taxes, mensual: r.monthly.map((q) => ({ mes: q.month, pago: q.payment, capital: q.equityUsed, disposicion: q.draw, interes: q.interest, deuda: q.debt })), lectura: lect, tramos,
    expediente: { ...exp, avance: avanceExpediente(exp), presupuestoVigente: r.total, certificado: exp.certificaciones.filter((c) => ['aprobada', 'pagada'].includes(c.estado)).reduce((a, c) => a + c.importe, 0), pagado: exp.certificaciones.filter((c) => c.estado === 'pagada').reduce((a, c) => a + c.importe, 0) },
    intereses: ints, calidades: lab ? [] : DOSSIER.quality, opciones: lab ? [] : DOSSIER.options, condiciones: lab ? condicionesLab(p) : { inversion: DOSSIER.investment, obra: DOSSIER.works }, fuentes };
}

// ———————————————————————————— escritura (todo deja asiento) ————————————————————————————
export function registrarInteres(soc, invId, id, { tramo = 'CAP', importe, consentimiento = [], nota = '' }) {
  const p = opDe(soc, id), x = soc.inv.get(invId);
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para indicar interés');
  if (!['CAP', 'OBR', 'COMPLETA'].includes(tramo)) fallo(400, 'Tramo no válido');
  if (!consentimiento.includes('no-vinculante')) fallo(412, 'Confirma que es una indicación no vinculante', { aviso: 'no-vinculante' });
  const c = Math.round(Number(importe) * 100);
  if (!Number.isFinite(c) || c < 100000) fallo(400, 'Indica al menos 1.000 €');
  const i = { id: `INT-${String(++soc.E.contadores.int).padStart(4, '0')}`, op: id, tramo: `${id}-${tramo}`, inversor: invId, importe: c, nota: String(nota).slice(0, 300), ts: ahora(), estado: 'registrado', vinculante: false };
  soc.E.intereses.push(i);
  soc.libro.anotar('interes.registrado', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: i.id, datos: { op: id, tramo: i.tramo, importe: c, vinculante: false, nota: 'sin solicitud ni recepción de fondos' } });
  soc.guardar();
  return i;
}
export function retirarInteres(soc, invId, intId) {
  const i = soc.E.intereses.find((y) => y.id === intId && y.inversor === invId); if (!i) fallo(404, 'Indicación no encontrada');
  if (i.estado !== 'registrado') fallo(409, 'Ya retirada');
  i.estado = 'retirado'; i.retirado = ahora();
  soc.libro.anotar('interes.retirado', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: i.id, datos: { op: i.op } });
  soc.guardar(); return i;
}
function item(soc, id, itemId) { const exp = soc.E.expedientes[id]; if (!exp) fallo(404, 'Operación no encontrada'); const it = exp.hitos.flatMap((h) => h.items).find((x) => x.id === itemId); if (!it) fallo(404, 'Elemento no encontrado'); return it; }
/** evidencia → contraste → hallazgo → aprobación → cierre (flujo CUEVA del dossier) */
export function aportarEvidencia(soc, actor, id, itemId, { referencia = '', nota = '' }) {
  const it = item(soc, id, itemId);
  if (!referencia.trim()) fallo(400, 'Indica la referencia del documento (registro, protocolo, versión…)');
  const ev = { referencia: referencia.trim().slice(0, 240), nota: String(nota).slice(0, 400), huella: sha256(referencia.trim()), por: actor.nombre, ts: ahora() };
  it.evidencias.push(ev); it.estado = 'aportado';
  soc.libro.anotar('expediente.evidencia', { actor, objeto: itemId, datos: { op: id, referencia: ev.referencia, huella: ev.huella } });
  soc.guardar(); return it;
}
export function decidirElemento(soc, actor, id, itemId, { decision, nota = '' }) {
  const it = item(soc, id, itemId);
  if (!['aprobado', 'rechazado'].includes(decision)) fallo(400, 'Decisión no válida');
  if (it.estado !== 'aportado') fallo(409, 'Primero hay que aportar evidencia');
  it.estado = decision === 'aprobado' ? 'aprobado' : 'pendiente'; it.decision = { decision, nota, por: actor.nombre, ts: ahora() };
  soc.libro.anotar('expediente.' + decision, { actor, objeto: itemId, datos: { op: id, nota } });
  soc.guardar(); return it;
}
const FLUJO_CERT = ['presentada', 'revisada', 'aprobada', 'pagada'];
export function registrarCertificacion(soc, actor, id, { mes, importe, descripcion = '', referencia = '' }) {
  opDe(soc, id);
  const c = { id: `CERT-${String(++soc.E.contadores.cert).padStart(4, '0')}`, op: id, mes: Math.round(+mes), importe: Math.round(Number(importe) * 100), descripcion: String(descripcion).slice(0, 300), estado: 'presentada', historia: [{ estado: 'presentada', por: actor.nombre, referencia, huella: referencia ? sha256(referencia) : null, ts: ahora() }] };
  if (!(c.mes >= 0 && c.mes <= 48) || !(c.importe > 0)) fallo(400, 'Mes e importe obligatorios');
  soc.E.expedientes[id].certificaciones.push(c);
  soc.libro.anotar('certificacion.presentada', { actor, objeto: c.id, datos: { op: id, mes: c.mes, importe: c.importe, referencia } });
  soc.guardar(); return c;
}
export function avanzarCertificacion(soc, actor, id, certId, { estado, referencia = '' }) {
  const c = soc.E.expedientes[id]?.certificaciones.find((x) => x.id === certId); if (!c) fallo(404, 'Certificación no encontrada');
  if (estado === 'rechazada') { c.estado = 'rechazada'; } else {
    const i = FLUJO_CERT.indexOf(c.estado);
    if (FLUJO_CERT[i + 1] !== estado) fallo(409, `Después de «${c.estado}» va «${FLUJO_CERT[i + 1] || '—'}»`);
    if (estado === 'pagada' && !referencia) fallo(400, 'Un pago se vincula a factura y justificante: indica la referencia');
    c.estado = estado;
  }
  c.historia.push({ estado, por: actor.nombre, referencia, huella: referencia ? sha256(referencia) : null, ts: ahora() });
  soc.libro.anotar('certificacion.' + estado, { actor, objeto: certId, datos: { op: id, mes: c.mes, importe: c.importe, referencia } });
  soc.guardar(); return c;
}
export function resolverHallazgo(soc, actor, id, hid, { resolucion, nota = '' }) {
  const h = soc.E.expedientes[id]?.hallazgos.find((x) => x.id === hid); if (!h) fallo(404, 'Hallazgo no encontrado');
  if (!['cerrado', 'aceptado', 'reabierto'].includes(resolucion)) fallo(400, 'Resolución no válida');
  if (resolucion !== 'reabierto' && !nota.trim()) fallo(400, 'Explica cómo se cierra o por qué se acepta el riesgo');
  h.estado = resolucion === 'reabierto' ? 'abierto' : resolucion; h.resolucion = { nota, por: actor.nombre, ts: ahora() };
  soc.libro.anotar('expediente.hallazgo-' + resolucion, { actor, objeto: hid, datos: { op: id, nota } });
  soc.guardar(); return h;
}

/** v0.4 · financiación completa en la plataforma (sin capital de la promotora). Rehace textos de tramos y hallazgos abiertos. */
export function aplicarFinanciacionCompleta(soc) {
  for (const p of soc.E.promociones.filter((x) => x.real)) {
    const op = OPS.find((x) => x.id === p.id); const r = calculate(p.parametros);
    const nuevos = tramosDe(op, r);
    for (const t of nuevos) { const v = soc.E.tramos.find((x) => x.id === t.id); if (v) Object.assign(v, { nombre: t.nombre, tipo: t.tipo, retorno: t.retorno, garantia: t.garantia }); }
    const viejos = p.economia; const e = { ...viejos };
    e.capital = cifra(r.p.equity, 'Capital del proyecto aportado por inversores de la plataforma (el dossier lo preveía como fondos propios; sin capital de la promotora)', EV.VAL);
    e.financiacion = cifra(Math.round(r.preSale), 'Financiación total en la plataforma: capital + préstamo de obra = pagos antes de la venta (caja del dossier)', EV.VAL);
    e.deudaMax = cifra(Math.round(r.peakDebt), `Saldo máximo del préstamo de los inversores con intereses capitalizados al ${r.p.rate} %`, EV.VAL);
    p.economia = e;
    const exp = soc.E.expedientes[p.id]; const otra = OPS.find((x) => x.id !== p.id);
    const frescos = hallazgosDe(op, r, { nombre: otra.nombre, r: calculate(soc.pro.get(otra.id).parametros) });
    exp.hallazgos = frescos.map((h) => { const ant = exp.hallazgos.find((x) => x.id === h.id); return ant && ant.estado !== 'abierto' ? ant : h; });
  }
  soc.E.financiacionCompleta = { fecha: ahora(), nota: PROGRAMA.financiacion };
  soc.libro.anotar('operacion.estructura', { actor: { id: 'promotor', rol: 'promotor', nombre: 'Decisión del promotor' }, objeto: PROGRAMA.id, datos: { decision: 'financiación completa en la plataforma, sin capital de la promotora ni deuda bancaria', tramos: ['CAP · capital del proyecto', 'OBR · préstamo de obra de los inversores al 6 %'] } });
  soc.guardar(true);
}

/** v0.5 · OADAC como promotora, beneficio íntegro para los inversores y servicios del grupo space.med */
export function aplicarOadac(soc) {
  // datos guardados con el nombre anterior (el libro no se reescribe: el cambio queda como asiento nuevo)
  const txt = JSON.stringify(soc.E).split('NANCA-MALLORCA').join('OADAC-MALLORCA').split('NANCA Mallorca').join('OADAC Mallorca').split('/proyectos/nanca-mallorca/').join('/proyectos/oadac-mallorca/').split('Generador Nanca, modelo nanca-natura').join('Generador de modelos, modelo natura').split('Generador Nanca').join('Generador de modelos').split("NANCA (promotor)").join('OADAC (promotora)');
  soc.E = JSON.parse(txt);
  for (const p of soc.E.promociones.filter((x) => x.real)) {
    p.operador = 'OADAC (promotora)';
    const op = OPS.find((x) => x.id === p.id), r = calculate(p.parametros), otra = OPS.find((x) => x.id !== p.id);
    const exp = soc.E.expedientes[p.id];
    const frescos = hallazgosDe(op, r, { nombre: otra.nombre, r: calculate(soc.E.promociones.find((x) => x.id === otra.id).parametros) });
    exp.hallazgos = frescos.map((h) => { const ant = exp.hallazgos.find((x) => x.id === h.id); return ant && ant.estado !== 'abierto' && h.id.slice(-5) !== 'SOCIO' ? ant : h; });
    const s = exp.hallazgos.find((h) => h.id.endsWith('-SOCIO')); if (s) { s.estado = 'cerrado'; s.resolucion = { nota: 'Decisión del promotor: todo el beneficio para los inversores menos lo que cobra space.med', por: 'Decisión del promotor', ts: ahora() }; }
    if (soc.E.puente?.[p.id]) soc.E.puente[p.id].cuentas.sociedad.titular = `OADAC ${p.nombre}, S.L. (sociedad del proyecto, a constituir)`;
  }
  soc.E.oadac = { fecha: ahora() };
  soc.reindexar();
  soc.libro.anotar('operacion.estructura', { actor: { id: 'promotor', rol: 'promotor', nombre: 'Decisión del promotor' }, objeto: PROGRAMA.id, datos: { promotora: 'OADAC', antes: 'NANCA', beneficio: 'íntegro para los inversores, menos lo que cobra space.med (comisiones y servicios)', servicios: 'marketing, registros, constitución, contabilidad y asesoría, directamente o a través de sociedades del grupo' } });
  soc.guardar(true);
}

// ———————————————————————————— OPERACIONES QUE VIENEN DEL LABORATORIO (3-dic-2026) ————————————————————————————
// Una elevación del laboratorio que APRUEBA una persona de la dirección se publica como operación «en estudio», igual
// que Bellavista: mismo motor del dossier (parámetros del genoma), tramos CAP y OBR, expediente CUEVA y hallazgos.
// Captación NO abierta: solo interés no vinculante. Las cifras salen de la simulación del laboratorio (evidencia
// «simulado»; precio y obra con la evidencia de su zona). Nada se inventa: todo cita al expediente del laboratorio.
export const PROGRAMA_LAB = {
  id: 'LABORATORIO', nombre: 'Laboratorio de IAs', titulo: 'Proyectos del laboratorio de IAs aprobados por la dirección',
  relacion: 'Cada operación nace en el laboratorio (agentes, Monte Carlo, comité y consejo), la eleva una persona y la aprueba otra.',
  estructura: PROGRAMA.estructura,
  financiacion: 'Misma estructura que el programa OADAC: 100 % en la plataforma (capital del proyecto + préstamo de obra de inversores), la promotora no retiene beneficio.',
  aviso: 'Operación propuesta por el laboratorio de IAs: cifras SIMULADAS (Monte Carlo sobre el motor del dossier) a validar con tasación, presupuesto y documentación. No acredita capital captado, financiación concedida, permisos obtenidos ni acuerdos firmados.'
};
const programaDe = (p) => (p.programa === PROGRAMA_LAB.id ? { ...PROGRAMA_LAB, revision: p.revision, fecha: (p.inicio || '').slice(0, 10), huella: { algoritmo: 'sha256', valor: p.laboratorio?.huellaSimulacion || '' }, archivo: `laboratorio · ${p.laboratorio?.proyecto}` } : PROGRAMA);

function expedienteLab(op, d) {
  const it = (id, nombre, ref) => ({ id, nombre, ref, estado: 'pendiente', evidencias: [] });
  return { op: op.id, certificaciones: [], hallazgos: [], contratado: 0, facturado: 0, pagado: 0, hitos: [
    { id: '01', nombre: 'Suelo y capacidad', desc: 'Título, cargas, topografía y comprobación urbanística de la parcela de Catastro.', items: [
      it('01-titulo', 'Título de propiedad, nota simple y opción de compra', 'LAB'), it('01-cargas', 'Cargas y situación registral', 'CAT'), it('01-topo', 'Topografía y geotecnia', 'LAB'),
      it('01-urb', `Comprobación urbanística real (el laboratorio usa 40 % de ocupación y 0,7 m²/m² como hipótesis)`, 'LAB'), it('01-cat', d.rc ? `Referencia catastral ${d.rc} y superficie conciliada (${d.superficie} m² en Catastro)` : `Localizar la parcela del anuncio y obtener su referencia catastral (el anuncio dice ${d.superficie} m²; ubicación ${d.ubicacion})`, d.rc ? 'CAT' : 'ANU')] },
    { id: '02', nombre: 'Producto y contrato', desc: 'Proyecto del modelo del generador, mediciones y oferta cerrada.', items: [
      it('02-proy', `Proyecto de «${d.modelo}» adaptado a la parcela`, 'GEN'), it('02-oferta', `Oferta cerrada de construcción (el estudio usa ${fmt(d.costSqm)} €/m², evidencia «${d.evidenciaObra}»)`, 'OBRA'),
      it('02-tasacion', `Tasación o estudio de mercado del precio de venta (el estudio usa ${fmt(d.ventaM2)} €/m², evidencia «${d.evidenciaPrecio}»)`, 'MER'), it('02-cal', 'Calendario de fabricación (red de producción CUEVA), transporte y montaje', 'GEN')] },
    { id: '03', nombre: 'Capital y financiación', desc: 'Vehículo, pacto de socios, instrumento y garantías.', items: [
      it('03-veh', 'Constitución de la sociedad del proyecto', 'LAB'), it('03-pacto', 'Pacto de socios: órganos, mayorías y reparto', 'LAB'), it('03-instr', 'Instrumento, ticket y prelaciones', 'LAB'), it('03-regul', 'Encaje regulatorio de la captación', 'LAB')] },
    { id: '04', nombre: 'Puesta en servicio CUEVA', desc: 'Expediente cargado, permisos y circuito de certificación.', items: [
      it('04-exp', 'Expediente real cargado en CUEVA', 'LAB'), it('04-cert', 'Circuito completo de una certificación validado', 'LAB')] }
  ] };
}

function hallazgosLab(op, r, d) {
  const H = [];
  const add = (id, severidad, titulo, detalle, { impacto = null, responsable = 'promotora', fuente, origen = 'laboratorio', evidencia = EV.SIM } = {}) => H.push({ id: `${op.id}-${id}`, severidad, titulo, detalle, impacto, responsable, fuente, origen, evidencia, estado: 'abierto', ts: ahora() });
  add('SIM', 'alta', 'Cifras simuladas por el laboratorio', `Todo sale de ${fmt(d.nSim)} escenarios Monte Carlo sobre el motor del dossier (${(d.anual * 100).toFixed(1).replace('.', ',')} % anual del conjunto, CVaR 5 % ${(d.cvar5 * 100).toFixed(1).replace('.', ',')} %, P(pérdida) ${(d.probPerdida * 100).toFixed(1).replace('.', ',')} %). Antes de abrir nada: tasación, presupuesto cerrado y documentación de la parcela.`, { responsable: 'dirección', fuente: `Expediente del laboratorio ${d.proyecto} · huella ${String(d.huella).slice(0, 16)}` });
  add('FIN', 'alta', 'Financiación completa por captar', `Al 100 % en la plataforma: ${eur(Math.round(r.p.equity * 100))} de capital del proyecto y ${eur(Math.round(r.principal * 100))} de préstamo de obra (saldo máximo ${eur(Math.round(r.peakDebt * 100))}). Hasta tenerlo garantizado no debe firmarse la compra del suelo.`, { impacto: r.preSale, responsable: 'financiero', fuente: 'motor del dossier con los parámetros del laboratorio', evidencia: EV.SIM });
  if (d.evidenciaPrecio !== 'documentado') add('PRECIO', d.evidenciaPrecio === 'concepto' ? 'alta' : 'media', 'Precio de venta sin tasación', `${fmt(d.ventaM2)} €/m² con evidencia «${d.evidenciaPrecio}» (${d.fuentePrecio}). Hace falta una tasación o un estudio de mercado.`, { responsable: 'comercial', fuente: d.fuentePrecio, evidencia: d.evidenciaPrecio });
  if (d.evidenciaObra !== 'documentado') add('OBRA', 'media', 'Coste de obra sin oferta cerrada', `${fmt(d.costSqm)} €/m² (referencia de la zona ${fmt(d.obraRef)} €/m², «${d.evidenciaObra}»: ${d.fuenteObra}).`, { responsable: 'técnico', fuente: d.fuenteObra, evidencia: d.evidenciaObra });
  if (d.anuncio) add('UBIC', 'alta', `Parcela de un anuncio real${d.anuncio.sinRC ? ' sin referencia catastral' : ''}${d.anuncio.ubicacionExacta ? '' : ' y sin ubicación exacta'}`, `Anuncio en ${d.anuncio.portal}${d.anuncio.referencia ? ' (ref. ' + d.anuncio.referencia + ')' : ''} del ${d.anuncio.fecha}: ubicación ${d.anuncio.ubicacion}. Existe, pero hay que localizar la parcela, obtener su referencia catastral y verificar superficie, cargas y urbanismo antes de comprometer nada.`, { responsable: 'promotora', fuente: d.anuncio.url || `anuncio ${d.anuncio.portal}`, evidencia: 'anuncio' });
  for (const x of d.avisos || []) add('AV-' + (H.length + 1), 'baja', 'Aviso del consejo del laboratorio', x, { responsable: 'dirección', fuente: `consejo de expertos del laboratorio (${d.consejo})` });
  add('SUELO', 'media', 'Precio del suelo de trabajo', `${fmt(d.precioSuelo)} € para ${fmt(d.superficie)} m² (${d.fuentePrecioSuelo}). Negociar y documentar.`, { responsable: 'promotora', fuente: d.fuentePrecioSuelo, evidencia: EV.VAL });
  add('URB', 'media', 'Urbanismo por comprobar', 'El laboratorio comprueba que la casa cabe con 40 % de ocupación y 0,7 m²/m² (hipótesis): confirmar con el planeamiento municipal.', { responsable: 'técnico', fuente: 'límites de trabajo del laboratorio', evidencia: EV.CON });
  for (const c of d.condiciones || []) add('CONS-' + (H.length + 1), 'media', 'Condición del consejo del laboratorio', c, { responsable: 'dirección', fuente: `consejo de expertos del laboratorio (${d.consejo})` });
  add('REG', 'media', 'Encaje regulatorio de la captación (hipótesis: no se necesita)', 'Colocación privada a inversores conocidos, sin autorización de la CNMV y sin que space.med toque los fondos; revisar si se abre al público en línea.', { responsable: 'jurídico', fuente: 'decisión del promotor 2-dic-2026', evidencia: EV.VAL });
  add('VINC', 'media', 'Servicios del grupo space.med: operaciones vinculadas', 'Precio de mercado, contrato con alcance, información a los inversores y aprobación del conflicto de interés.', { responsable: 'jurídico', fuente: 'Ley del Impuesto sobre Sociedades, art. 18', evidencia: EV.VAL });
  return H;
}

/**
 * Publica una elevación aprobada. d = { proyecto, elevacion, nombre, parametros (entrada del motor), modelo, familia, construida,
 * descripcion, n, rc, superficie, municipio, lat, lon, urls, ventaM2, costSqm, precioSuelo, evidencias, fuentes, simulación,
 * consejo, plano (url) }. Idempotente: si ya existe, la devuelve.
 */
export function publicarDesdeLaboratorio(soc, actor, d) {
  const E = soc.E; E.expedientes ||= {}; E.intereses ||= [];
  const id = `LAB-${d.proyecto}`;
  const ya = soc.pro.get(id); if (ya) return ya;
  const r = calculate(d.parametros);
  const op = { id, casas: d.n, nombre: d.nombre };
  const sinTildes = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const lugar = [d.municipio, d.zona].filter(Boolean).filter((x, i, a) => a.findIndex((y) => sinTildes(y) === sinTildes(x)) === i).join(' · ');
  const promo = { id, nombre: d.nombre, lugar, coords: [d.lat, d.lon], modelo: 'venta', casas: d.n, genoma: null, real: true, programa: PROGRAMA_LAB.id, origen: 'laboratorio',
    lema: `${d.n} × «${d.modelo}» (${d.familia}, ${fmt(d.construida)} m²) sobre ${fmt(d.superficie)} m² de Catastro. Propuesta del laboratorio de IAs aprobada por la dirección para estudio.`,
    clave: null, refCatastral: d.rc, operador: 'OADAC (promotora) · sociedad del proyecto a constituir', revision: `${d.proyecto} · ${d.elevacion}`,
    producto: { nombre: d.modelo, descripcion: d.descripcion || `Modelo «${d.modelo}» de la familia ${d.familia} del generador de modelos CUEVA.`, sistema: 'Industrializado CUEVA (motor del generador de modelos)', fuente: 'laboratorio/generador (copia del laboratorio)', evidencia: EV.SIM },
    casa: { m2: d.construida, plantas: d.plantas || '—', clase: '—', kwh: null, dormitorios: d.dormitorios ?? '—', banos: '—', fuente: 'motor del generador', evidencia: EV.SIM },
    imagenes: { portada: d.plano, materiales: d.plano },
    parametros: d.parametros,
    economia: {
      suelo: cifra(r.A.A01, `Precio de trabajo de la parcela (${d.fuentePrecioSuelo})`, EV.VAL),
      obra: cifra(r.A.A04, `${fmt(d.costSqm)} €/m² · ${d.fuenteObra}`, d.evidenciaObra),
      ventas: cifra(r.sales, `${fmt(d.ventaM2)} €/m² · ${d.fuentePrecio}`, d.evidenciaPrecio),
      costeTotal: cifra(r.total, 'motor del dossier con los parámetros del laboratorio', EV.SIM),
      margen: cifra(r.profit, 'ventas − costes (motor del dossier)', EV.SIM, { sobreVentas: +r.margin.toFixed(2) }),
      capital: cifra(r.p.equity, 'capital del proyecto de inversores de la plataforma (fracción del coste que fijó la evolución)', EV.SIM),
      financiacion: cifra(Math.round(r.preSale), 'capital + préstamo de obra = pagos antes de la venta', EV.SIM),
      deudaMax: cifra(Math.round(r.peakDebt), `saldo máximo del préstamo al ${r.p.rate} %`, EV.SIM)
    },
    laboratorio: { proyecto: d.proyecto, elevacion: d.elevacion, modeloId: d.modeloId, huellaSimulacion: d.huella, anual: d.anual, cvar5: d.cvar5, probPerdida: d.probPerdida, nSim: d.nSim, consejo: d.consejo, condiciones: d.condiciones || [], urls: d.urls || null, aprobadaPor: actor.nombre },
    fuentesLab: d.fuentes, perfil: 'estudio', inicio: ahora(), puertaFabrica: 0 };
  E.promociones.push(promo);
  E.tramos.push(...tramosDe(op, r));
  const exp = expedienteLab(op, d); exp.hallazgos = hallazgosLab(op, r, d); E.expedientes[id] = exp;
  soc.libro.anotar('operacion.alta', { actor, objeto: id, datos: { origen: 'laboratorio', proyecto: d.proyecto, elevacion: d.elevacion, nombre: d.nombre, casas: d.n, rc: d.rc,
    ventas: Math.round(r.sales * 100), coste: Math.round(r.total * 100), beneficio: Math.round(r.profit * 100), capital: Math.round(r.p.equity * 100), deudaMax: Math.round(r.peakDebt * 100), estado: 'estudio', huellaSimulacion: d.huella, evidencia: 'simulado' } });
  for (const h of exp.hallazgos) soc.libro.anotar('expediente.hallazgo', { actor: { id: 'cueva', rol: 'sistema', nombre: 'CUEVA · sistema auditor' }, objeto: h.id, datos: { op: id, severidad: h.severidad, titulo: h.titulo, origen: h.origen, fuente: h.fuente } });
  soc.reindexar(); soc.guardar(true);
  return promo;
}

/** condiciones de una operación del laboratorio (mismo formato que las del dossier) */
function condicionesLab(p) {
  const L = p.laboratorio || {};
  return { inversion: [
    { title: 'Origen y estado', body: [`Propuesta del laboratorio de IAs (${L.proyecto}), elevada (${L.elevacion}) y aprobada para estudio por ${L.aprobadaPor}. Consejo del laboratorio: ${L.consejo}.`, 'Captación no abierta: solo interés no vinculante. No se solicitan ni se reciben fondos.'], note: PROGRAMA_LAB.aviso, refs: ['LAB'] },
    { title: 'Estructura', body: [PROGRAMA_LAB.financiacion, 'Reparto, retorno preferente, instrumento y comisiones: por formalizar en el pacto de socios.'], note: 'Igual que el programa OADAC Mallorca.', refs: ['LAB'] }
  ], obra: [
    { title: 'Antes de comprometer nada', body: ['Tasación o estudio de mercado del precio de venta.', 'Oferta cerrada de construcción (red de producción CUEVA).', 'Nota simple, cargas y comprobación urbanística de la parcela.', ...(L.condiciones || []).map((c) => 'Condición del consejo: ' + c)], note: 'Hasta entonces las cifras son simulación.', refs: ['LAB', 'CAT'] }
  ] };
}
