// PLANTILLAS DE CONTRATO de space.med (beta). Cada plantilla es una lista de cláusulas con su fuente y su evidencia; el texto
// se rellena con datos reales del estado (operación, puente de fondos, compromiso, inversor). Son BORRADORES SIN VALIDAR POR
// ABOGADO y sin efectos jurídicos: la versión que se firme de verdad la redacta y revisa un profesional (evidencia «validar»).
import { eur } from '../lib/util.mjs';

const pc = (v, d = 2) => `${Number(v).toLocaleString('es-ES', { maximumFractionDigits: d })} %`;
const e = (euros) => eur(Math.round(euros * 100));
const lista = (l) => l.map((x) => `  · ${x}`).join('\n');
const C = (id, titulo, texto, fuente, evidencia = 'validar') => ({ id, titulo, texto, fuente, evidencia });

export const AVISO = 'BORRADOR BETA generado por space.med a partir de plantilla. Sin validar por abogado y sin efectos jurídicos. Dinero simulado en la plataforma.';

// —— cláusulas comunes ——
const partes = (d, quien) => C('partes', 'Partes', lista(quien.map((q) => ({
  inversor: `${d.inversor?.nombre} (identificador en space.med ${d.inversor?.id}; ${d.inversor?.tipo === 'minorista' ? 'inversor no sofisticado' : 'inversor ' + d.inversor?.tipo}; residencia ${d.inversor?.pais || '—'}), en adelante «el Inversor»`,
  sociedad: `${d.cuentas.sociedad.titular}, en adelante «la Sociedad del Proyecto», representada por quien designe su órgano de administración`,
  promotora: 'OADAC, promotora del programa OADAC Mallorca, en adelante «la Promotora»',
  spacemed: 'space.med, plataforma del modelo CUEVA, por sí y por las sociedades de su grupo, en adelante «space.med»',
  socios: `Los socios inversores de la Sociedad del Proyecto que se relacionan en el anexo de firmas (${d.socios.length} a la fecha de esta versión)`
})[q])), 'datos de la plataforma (inversor KYC verificado; sociedad a constituir)', 'documentado');
const datosOperacion = (d) => C('operacion', 'La operación', `Promoción «${d.op.nombre}» (${d.op.lugar}), ${d.op.casas} vivienda${d.op.casas > 1 ? 's' : ''} del sistema Natura, según el dossier «${d.dossier.titulo}», revisión ${d.dossier.revision} (${d.dossier.fecha}), cuya huella SHA-256 es ${d.dossier.huella}.${d.op.refCatastral ? ` Referencia catastral de estudio: ${d.op.refCatastral}.` : ''} Financiación prevista íntegramente en la plataforma: capital del proyecto ${e(d.fin.cap)} y préstamo de obra de los inversores ${e(d.fin.obr)} al ${pc(d.fin.tipo)} anual.`, `dossier ${d.dossier.revision} + decisión del promotor de 2-dic-2026`, 'documentado');
const flujo = () => C('flujo', 'Flujo de los fondos', 'Los fondos van directamente del Inversor a la cuenta de la Sociedad del Proyecto, con firmas mancomunadas de la Promotora y de un representante de los socios. space.med no recibe, custodia ni transmite fondos: orquesta el compromiso, las llamadas de capital, la conciliación bancaria y la liberación por evidencia, y lo anota en su libro mayor auditado.', 'Real Decreto-ley 19/2018 de servicios de pago (flujo directo)');
const evidencia = (d) => C('evidencia', 'Liberación por evidencia (CUEVA)', `Cada pago de la Sociedad del Proyecto a la constructora va ligado a una certificación de obra aprobada por la dirección facultativa y la Promotora. Hitos del capital y del préstamo:\n${lista(d.hitos.map((h) => `${h.tramo} ${h.mes || ''} — ${h.nombre}: ${pc(h.pct, 1)}`))}`, 'calendario de caja del dossier y expediente CUEVA', 'documentado');
const riesgo = () => C('riesgo', 'Riesgo', 'El Inversor declara saber que puede perder todo o parte de lo aportado, que no hay garantía de rendimiento ni cobertura del Fondo de Garantía de Depósitos y que su participación puede no tener liquidez antes de la venta de las viviendas. Las cifras del dossier son proyecciones.', 'Reglamento (UE) 2020/1503, arts. 19 y 23 (lectura de diseño)');
const datosPers = () => C('datos', 'Protección de datos', 'Los datos del Inversor se tratan para ejecutar este contrato y cumplir la normativa de prevención del blanqueo. El análisis de comportamiento de la plataforma solo prioriza revisiones humanas y no toma decisiones automatizadas con efectos jurídicos.', 'RGPD (UE) 2016/679, arts. 6 y 22; Ley 10/2010');
const ley = () => C('ley', 'Ley aplicable y jurisdicción', 'Ley española. Juzgados y tribunales de Palma, salvo norma imperativa en favor del consumidor.', 'Código Civil · LEC');
const libro = () => C('libro', 'Registro y prueba', 'Cada versión de este documento se identifica por su huella SHA-256 y cada firma queda anotada en el libro mayor de space.med (asientos encadenados con SHA-256 y firmados con Ed25519, sellos de Merkle). La firma electrónica con billetera se hace con EIP-191 sobre el texto exacto de esta versión.', 'libro mayor de space.med (lib/libro.mjs)', 'documentado');
const vinculadas = (d) => C('vinculadas', 'Operaciones vinculadas y conflicto de interés', `Los servicios que presta el grupo space.med a la Sociedad del Proyecto se facturan a precio de mercado, con contrato y alcance, se comunican a los socios y se aprueban como conflicto de interés. Servicios activos: ${d.servicios.map((s) => s.nombre).join('; ') || 'ninguno'}.`, 'Ley del Impuesto sobre Sociedades, art. 18 · dossier D01 §02');

export const PLANTILLAS = {
  'acuerdo-inversion': {
    nombre: 'Acuerdo de inversión', necesita: ['op', 'inversor'], firmantes: (d) => [['inversor', d.inversor.id, d.inversor.nombre], ['sociedad', 'sociedad', d.cuentas.sociedad.titular]],
    clausulas: (d) => [
      partes(d, ['inversor', 'sociedad']), datosOperacion(d),
      C('objeto', 'Objeto', `El Inversor se propone entrar en la Sociedad del Proyecto mediante ${d.compromiso ? `el compromiso ${d.compromiso.id} por ${e(d.compromiso.importe)}` : 'el compromiso que firme en la plataforma'}, en el capital del proyecto (participación en la sociedad, que cobra el beneficio tras el préstamo) y/o en el préstamo de obra de los inversores (al ${pc(d.fin.tipo)} anual, con prelación sobre el capital).`, 'estructura del programa OADAC Mallorca', 'concepto'),
      C('beneficio', 'Reparto del beneficio', `La Promotora no retiene beneficio. Tras el préstamo, el Impuesto sobre Sociedades y lo que cobra space.med, el beneficio es de los socios del capital. Comisiones de space.med a cargo de la Sociedad: estructuración ${pc(d.com.estructuracion)} del capital comprometido, seguimiento CUEVA ${pc(d.com.seguimiento)} anual, operaciones conciliadas ${pc(d.com.operaciones)} y éxito del ${pc(d.com.exito)} sobre lo que exceda un retorno preferente del ${pc(d.com.preferente)} anual. Lectura con el dossier: múltiplo del capital ${d.lectura.multiplo.toLocaleString('es-ES', { maximumFractionDigits: 2 })}× (${pc(d.lectura.anual * 100, 1)} anual) — proyección.`, 'decisión del promotor (documentado) · comisiones: propuesta de space.med', 'concepto'),
      flujo(), evidencia(d), riesgo(),
      C('reflexion', 'Derecho de reflexión', d.inversor.tipo === 'minorista' ? 'Como inversor no sofisticado, dispone de 4 días naturales desde la firma para revocar sin penalización ni explicación.' : 'El Inversor se declara sofisticado; no aplica el periodo de reflexión de inversores no sofisticados.', 'Reglamento (UE) 2020/1503, art. 22'),
      C('informacion', 'Información periódica', 'El Inversor recibe en la app el estado de su posición, cada asiento del libro que le afecta con prueba de inclusión verificable, los hitos aprobados y las certificaciones pagadas.', 'propuesta de space.med', 'concepto'),
      datosPers(), libro(), ley()
    ]
  },
  compromiso: {
    nombre: 'Compromiso de aportación', necesita: ['compromiso'], firmantes: (d) => [['inversor', d.inversor.id, d.inversor.nombre], ['sociedad', 'sociedad', d.cuentas.sociedad.titular]],
    clausulas: (d) => [
      partes(d, ['inversor', 'sociedad']), datosOperacion(d),
      C('importe', 'Importe y reparto', `El Inversor se compromete a aportar ${e(d.compromiso.importe)} a la Sociedad del Proyecto: ${d.compromiso.reparto.map((r) => `${{ CAP: 'capital del proyecto', OBR: `préstamo de obra al ${pc(d.fin.tipo)}` }[r.codigo]} ${e(r.importe)}`).join(' y ')}. Compromiso ${d.compromiso.id}, huella del documento de la plataforma ${d.compromiso.huella}.`, `compromiso ${d.compromiso.id} en el libro`, 'documentado'),
      C('llamadas', 'Llamadas de capital', `La Sociedad emite una llamada al cumplirse cada hito; el Inversor transfiere a la cuenta de la Sociedad con la referencia única de la llamada en ${d.garantias.plazoPago} días naturales:\n${lista(d.compromiso.llamadas.map((l) => `${l.tramo} ${l.mes || ''} — ${l.hito}: ${pc(l.pct, 1)} = ${e(l.importe)}`))}`, 'calendario de caja del dossier', 'documentado'),
      C('garantia', 'Garantía del compromiso', { senal: `Señal del ${pc(d.garantias.senalPct)} (${e(d.compromiso.garantiaImporte)}) ingresada al firmar en la cuenta de la Sociedad, bloqueada; se descuenta de las llamadas y se ejecuta si el Inversor no atiende una llamada.`, total: `Desembolso total (${e(d.compromiso.garantiaImporte)}) en la cuenta de la Sociedad, liberado por hitos.`, aval: `Aval bancario o seguro de caución por ${e(d.compromiso.importe)} a favor de la Sociedad (para compromisos desde ${e(d.garantias.avalDesde)}).` }[d.compromiso.garantia], 'propuesta de space.med · práctica de mercado', 'concepto'),
      C('incumplimiento', 'Socio incumplidor', 'Si el Inversor no atiende una llamada en plazo, la Sociedad podrá ejecutar la señal, diluir su participación o recomprarla, según el pacto de socios.', 'Ley de Sociedades de Capital · pacto parasocial'),
      flujo(), riesgo(), libro(), ley()
    ]
  },
  'pacto-socios': {
    nombre: 'Pacto de socios', necesita: ['op'], firmantes: (d) => [['promotora', 'promotora', 'OADAC (promotora)'], ...d.socios.map((s) => ['inversor', s.id, s.nombre])],
    clausulas: (d) => [
      partes(d, ['promotora', 'socios']), datosOperacion(d),
      C('gobierno', 'Gobierno de la Sociedad', 'Órgano de administración con un representante de la Promotora y uno de los socios inversores. Requieren mayoría reforzada de los socios del capital: ampliaciones, endeudamiento adicional, cambios del proyecto que muevan el presupuesto más de un 5 %, venta de viviendas por debajo del precio mínimo y operaciones vinculadas.', 'propuesta de space.med', 'concepto'),
      C('cuentas', 'Cuenta de la Sociedad', `Cuenta a nombre de ${d.cuentas.sociedad.titular} (${d.cuentas.sociedad.banco}), firmas ${d.cuentas.sociedad.firmas}. Solo paga a la constructora contra certificación aprobada y a proveedores contra factura.`, 'configuración del puente de fondos', 'documentado'),
      C('prelacion', 'Prelación', 'El préstamo de obra de los inversores se devuelve, con sus intereses, antes que el capital.', 'estructura del programa OADAC Mallorca', 'documentado'),
      C('incumplidor', 'Socio incumplidor', `Plazo de pago de cada llamada: ${d.garantias.plazoPago} días. Si un socio no paga: ejecución de su señal (${pc(d.garantias.senalPct)}), dilución o recompra al valor nominal menos un 20 %.`, 'Ley de Sociedades de Capital · pacto parasocial'),
      C('salida', 'Salida y reparto', 'A la venta de las viviendas, cascada europea: devolución del capital, retorno preferente, exceso a los socios menos la comisión de éxito de space.med. La Promotora no retiene beneficio.', 'puente-finanzas.mjs (reparto)', 'concepto'),
      C('transmision', 'Transmisión de participaciones', 'Derecho de adquisición preferente de los socios; la transmisión entre inversores verificados en el mercado secundario de la plataforma se anota en el libro.', 'Ley de Sociedades de Capital, art. 107'),
      vinculadas(d), libro(), ley()
    ]
  },
  'mandato-servicios': {
    nombre: 'Mandato de servicios con el grupo space.med', necesita: ['op'], firmantes: (d) => [['sociedad', 'sociedad', d.cuentas.sociedad.titular], ['spacemed', 'spacemed', 'space.med (grupo)']],
    clausulas: (d) => [
      partes(d, ['sociedad', 'spacemed']), datosOperacion(d),
      C('servicios', 'Servicios de la plataforma', 'Estructuración de la captación, compromisos y llamadas de capital, conciliación bancaria, seguimiento CUEVA como sistema auditor (piezas, hitos, certificaciones) y libro mayor auditado.', 'modelo Puente de fondos de space.med', 'concepto'),
      C('honorarios', 'Honorarios', `Estructuración ${pc(d.com.estructuracion)} del capital comprometido al cierre de la captación; seguimiento ${pc(d.com.seguimiento)} anual sobre el capital; ${pc(d.com.operaciones)} de cada movimiento conciliado (mínimo 15 €); éxito del ${pc(d.com.exito)} sobre el exceso del retorno preferente del ${pc(d.com.preferente)} anual. IVA aparte. Total previsto del grupo con el dossier: ${e(d.lectura.totalGrupo)}.`, 'configuración vigente del puente de fondos · propuesta de space.med', 'concepto'),
      C('grupo', 'Servicios del grupo', `Prestados por space.med o por una sociedad de su grupo:\n${lista(d.servicios.map((s) => `${s.nombre} — ${s.prestador === 'grupo' ? 'sociedad del grupo' : 'space.med'}${s.linea ? ` (partida ${s.linea} del dossier)` : ''}`))}`, 'SERVICIOS_DEF y configuración de la operación', 'concepto'),
      vinculadas(d),
      C('sin-fondos', 'space.med no toca el dinero', 'space.med no recibe ni custodia fondos de la Sociedad ni de los socios; no presta servicios de pago. Si eso cambiara, se revisaría su régimen (servicios de pago, ECSP).', 'Real Decreto-ley 19/2018 · Reglamento (UE) 2020/1503'),
      C('ia', 'Agentes e inteligencia artificial', 'Los agentes y modelos de space.med proponen; una persona aprueba. Ningún agente mueve dinero ni firma en nombre de nadie.', 'regla CUEVA', 'documentado'),
      libro(), ley()
    ]
  }
};
