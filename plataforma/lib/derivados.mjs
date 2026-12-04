// space.med LABS (beta) · modelos de negocio DERIVADOS de las promociones.
// Los inversores (y la dirección) proponen vehículos que nacen de una promoción CUEVA: clubes que compran viviendas para explotarlas
// en alquiler, pools que financian la hipoteca de los compradores, alquiler con opción a compra, una cartera que mantiene el valor de
// las casas con su gemelo y sus neuronas, un mercado secundario de participaciones y una reserva circular de piezas (C09).
//
// Reglas: todo vehículo PROPUESTO espera a que una persona de la dirección lo apruebe (regla CUEVA); en beta las aportaciones son
// COMPROMISOS NO VINCULANTES (no se cobra nada); cada cifra es una proyección del motor financiero (evidencia: concepto) y cada
// modelo lleva su marco regulatorio a validar. Todo deja asiento en el libro.
import { fallo, ahora, azar, eur, DIA } from './util.mjs';
import { calculate as calcularDossier } from '../public/comun/promocion-finanzas.mjs';
import { reparto, COMISIONES_DEF } from '../public/comun/puente-finanzas.mjs';
import { VIABILIDAD } from './puente.mjs';
import { proyectarClub, proyectarPool, simularHipoteca, proyectarOpcion, proyectarValor, valorCircular, CLUB_DEF, POOL_DEF, HIPO_DEF, OPC_DEF, VAL_DEF, CIRC_DEF } from '../public/comun/finanzas.mjs';

const M = (o) => o;
export const MODELOS = {
  puente: M({ nombre: 'Puente de fondos · sociedad por proyecto', corto: 'Puente de fondos', icono: 'enlace', color: 'acc', fases: ['C01', 'C02', 'C07', 'C08'],
    resumen: 'space.med como puente: los inversores se comprometen con la sociedad de cada proyecto, garantizan su compromiso, transfieren directamente a la cuenta de esa sociedad cuando se cumple cada hito y la sociedad paga a constructora y promotora contra certificación. space.med no toca el dinero: orquesta, concilia, audita con CUEVA y cobra a la sociedad por esos servicios.',
    pasos: ['Cada operación tiene su sociedad del proyecto con cuenta propia (firmas mancomunadas)', 'El inversor firma un compromiso (capital, préstamo o completa) y deposita la garantía: señal, desembolso total o aval', 'Al cumplirse cada hito, la sociedad emite una llamada de capital con referencia única', 'El inversor transfiere a la cuenta de la sociedad y space.med concilia con el banco', 'La sociedad paga a la constructora contra certificación aprobada', 'A la venta: préstamo con intereses, retorno preferente del capital y comisión de éxito'],
    riesgos: ['Que un inversor no atienda una llamada (por eso la señal y la cláusula de socio incumplidor)', 'Que la captación pase a ser pública y requiera autorización de la CNMV', 'Que la plataforma llegue a recibir fondos (servicios de pago)', 'Ingresos de space.med ligados al éxito y al calendario de cada operación'],
    marco: VIABILIDAD.map(([t, d, f, e]) => [`${t}: ${d} (${f})`, e]),
    param: { estructuracion: [0, 6, '%'], seguimiento: [0, 3, '%/año'], operaciones: [0, 1, '%'], exito: [0, 30, '%'], preferente: [0, 15, '%/año'] } }),
  'club-alquiler': M({ nombre: 'Clubes de explotación en alquiler', corto: 'Club en alquiler', icono: 'llave', color: 'mint', fases: ['C08', 'C09'],
    resumen: 'Un grupo de inversores compra viviendas de una promoción con descuento de club, las explota en alquiler con su gemelo y sus neuronas CUEVA y decide en común con voto ponderado.',
    pasos: ['Alguien propone el club sobre una promoción: cuántas casas, financiación, renta y horizonte', 'La dirección revisa la propuesta y la abre', 'Los socios se comprometen hasta cubrir la entrada', 'Constituido: se reservan las casas, se cobran rentas y se vota cada decisión', 'Al final del horizonte se decide vender o seguir'],
    riesgos: ['Vacío y morosidad del alquiler', 'Subida de tipos si la financiación es variable', 'Iliquidez: salir antes exige encontrar comprador', 'Cambios en la normativa de alquiler (Ley 12/2023 de vivienda)'],
    marco: [['Ley 12/2023 por el derecho a la vivienda y LAU (Ley 29/1994): contratos, zonas tensionadas e índices de referencia', 'validar'],
      ['Si el club se ofrece al público como vehículo de inversión colectiva puede requerir forma de ECR/SICC o SOCIMI (Ley 22/2014, Ley 11/2009)', 'validar'],
      ['Gobierno: pacto de socios con voto ponderado por aportación (concepto)', 'concepto']],
    param: { unidades: [1, 40, 'casas'], precio: [50000, 3000000, '€/casa'], descuentoClub: [0, 15, '%'], ltv: [0, 70, '% financiado'], tipo: [0, 9, '% interés'], plazo: [5, 35, 'años'], renta: [200, 15000, '€/mes'], ocupacion: [30, 100, '%'], gastos: [5, 50, '% de la renta'], revalorizacion: [-3, 8, '%/año'], horizonte: [3, 25, 'años'] } }),
  hipoteca: M({ nombre: 'Hipotecas para compradores', corto: 'Pool hipotecario', icono: 'casa', color: 'ion', fases: ['C08'],
    resumen: 'Los compradores de una promoción reciben una hipoteca preaprobada con los datos verificables de su casa (DPP, clase energética); los inversores financian el pool y cobran el tipo menos servicio y provisión.',
    pasos: ['El comprador simula su hipoteca en la app con el precio real de su casa', 'Una entidad registrada analiza y concede (space.med no presta directamente)', 'El pool de inversores aporta el capital', 'Cada mes entran las cuotas y se reparten', 'La casa con su Carpeta Madre y DPP es la garantía'],
    riesgos: ['Impago del comprador (cubierto en parte por la provisión)', 'Amortizaciones anticipadas que acortan la inversión', 'Riesgo de tipo de interés si es fijo', 'Requiere entidad habilitada para conceder préstamos hipotecarios'],
    marco: [['Ley 5/2019 reguladora de los contratos de crédito inmobiliario: solo prestamistas registrados (Banco de España) y transparencia reforzada al consumidor', 'validar'],
      ['La participación de inversores en préstamos hipotecarios exige vehículo adecuado (participaciones hipotecarias, fondo de titulización)', 'validar'],
      ['Reglamento ECSP no cubre préstamos a consumidores para su vivienda', 'validar']],
    param: { importe: [100000, 20000000, '€ del pool'], tipoComprador: [1, 8, '% al comprador'], plazo: [10, 35, 'años'], servicio: [0.1, 1.5, '% servicio'], provision: [0, 3, '% provisión'], prepago: [0, 15, '%/año'] } }),
  'opcion-compra': M({ nombre: 'Alquiler con opción a compra', corto: 'Opción a compra', icono: 'reloj', color: 'amber', fases: ['C08', 'C09'],
    resumen: 'Familias que aún no tienen la entrada entran a vivir de alquiler; parte de cada renta se les abona para comprar la casa a un precio fijado hoy. Los inversores compran las casas y cobran renta más la venta.',
    pasos: ['Los inversores compran casas de la promoción', 'Se alquilan con opción a compra a precio fijado', 'Una parte de la renta se acumula para el inquilino', 'Al cabo de N años el inquilino compra (con hipoteca del pool) o no', 'Si no compra, la casa sigue en alquiler o se vende'],
    riesgos: ['Que el inquilino no ejerza y el mercado haya bajado', 'Morosidad durante el alquiler', 'Tratamiento fiscal de la parte abonada'],
    marco: [['Arrendamiento con opción de compra: art. 14 del Reglamento Hipotecario y Código Civil; IVA/ITP según quién venda', 'validar'], ['Encaje con la Ley 12/2023 de vivienda', 'validar']],
    param: { unidades: [1, 30, 'casas'], precio: [50000, 3000000, '€/casa'], renta: [200, 8000, '€/mes'], abono: [0, 80, '% de la renta'], anos: [2, 10, 'años'], prima: [0, 25, '% sobre precio'], probEjercicio: [0, 100, '%'] } }),
  valor: M({ nombre: 'Cartera Viva · mantener el valor', corto: 'Cartera Viva', icono: 'escudo', color: 'violet', fases: ['C09'],
    resumen: 'Un fondo que mantiene el valor de muchas casas a la vez: los propietarios pagan una cuota, el gemelo y las neuronas CUEVA anticipan el mantenimiento y los inversores financian mejoras energéticas a cambio de ahorro y revalorización.',
    pasos: ['Se adhieren las casas entregadas (C08) con su gemelo', 'Las neuronas miden y el gemelo predice qué mantener', 'Los inversores financian mejoras (solar, aerotermia, envolvente)', 'Cobran parte de la cuota y del ahorro energético', 'Al final, parte de la revalorización'],
    riesgos: ['Que los propietarios se den de baja', 'Que el ahorro energético sea menor del previsto', 'Dependencia de la calidad de los datos del gemelo'],
    marco: [['Contratos de servicios con propietarios y comunidades (LPH)', 'validar'], ['Certificación energética (RD 390/2021) para medir la mejora', 'validar']],
    param: { viviendas: [5, 2000, 'casas'], valorMedio: [80000, 3000000, '€/casa'], cuota: [0.2, 2.5, '%/año'], capex: [20000, 20000000, '€ de mejoras'], ahorroEnergetico: [0, 5000000, '€/año'], uplift: [0, 20, '% revalorización'], anos: [3, 20, 'años'] } }),
  secundario: M({ nombre: 'Mercado secundario de participaciones', corto: 'Secundario', icono: 'enlace', color: 'acc', fases: ['C02', 'C09'],
    resumen: 'Tablón donde los inversores ofrecen participaciones de sus tramos a otros inversores verificados. La transmisión queda en el libro y la posición pasa al comprador con su historia.',
    pasos: ['El vendedor publica cuántas participaciones y a qué precio (% del nominal)', 'Otro inversor verificado las compra', 'La transmisión se anota y se sella en el libro', 'La posición sigue cobrando y liberando por evidencia'],
    riesgos: ['Puede no haber comprador', 'El precio lo fijan las partes: no es una valoración', 'En beta la transmisión es simulada'],
    marco: [['ECSP art. 25: tablón de anuncios de interés de compraventa, con información y sin casar órdenes como un centro de negociación', 'validar']],
    param: {} }),
  circular: M({ nombre: 'Reserva circular de piezas', corto: 'Reserva circular', icono: 'orbita', color: 'orange', fases: ['C09'],
    resumen: 'Las placas CUEVA tienen identidad y DPP y se pueden desmontar y volver a usar. La reserva compra piezas en reformas y fin de vida y las coloca en promociones nuevas: el valor residual de cada pieza se convierte en un activo.',
    pasos: ['Cada pieza conserva su DPP y su historia', 'En una reforma o fin de vida se desmonta con trazabilidad', 'La reserva la compra con descuento', 'Se verifica (C03) y se coloca en una promoción nueva', 'El margen y el carbono evitado se reparten'],
    riesgos: ['Demanda de piezas reutilizadas aún por demostrar', 'Coste de desmontaje y verificación', 'Normativa de producto reutilizado (marcado CE)'],
    marco: [['Reglamento (UE) 2024/1781 de ecodiseño y pasaporte digital de producto (DPP)', 'validar'], ['Ley 7/2022 de residuos y suelos contaminados: subproductos y fin de condición de residuo', 'validar']],
    param: { valorFabricacion: [100000, 100000000, '€ de piezas'], reutilizable: [10, 100, '%'], precioReuso: [20, 90, '% del nuevo'], ano: [5, 60, 'año'] } })
};

/** proyección de un vehículo con el motor financiero */
export function proyectar(v) {
  const p = v.parametros;
  switch (v.tipo) {
    case 'puente': {
      const ops = (p.ops || []).map((o) => { const r = calcularDossier(o.parametros); return { ...o, r, rep: reparto({ beneficio: r.profit, capital: r.p.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: r.p.n }, p) }; });
      const ing = ops.reduce((a, o) => a + o.rep.totalGrupo, 0), fin = ops.reduce((a, o) => a + o.r.preSale, 0);
      const cap = ops.reduce((a, o) => a + o.r.p.equity, 0), aSoc = ops.reduce((a, o) => a + o.rep.aSocios, 0);
      const mult = cap ? aSoc / cap : 0, anos = ops[0]?.rep.anos || 2;
      return { tir: mult > 0 ? Math.pow(mult, 1 / anos) - 1 : null, objetivo: fin, clave: [['Financiación en la plataforma', fin, 'eur'], ['Ingresos del grupo space.med', ing, 'eur'], ['Múltiplo del capital', mult, 'x'], ['Préstamo de obra', (ops[0]?.r.p.rate || 6) / 100, 'pct'], ['Comisión de éxito', ops.reduce((a, o) => a + o.rep.comisiones.exito, 0), 'eur']],
        detalle: { operaciones: ops.map((o) => ({ id: o.id, nombre: o.nombre, financiacion: o.r.preSale, capital: o.r.p.equity, prestamo: o.r.principal, intereses: o.r.interest, beneficio: o.r.profit, comisiones: o.rep.comisiones, servicios: o.rep.servicios, totalGrupo: o.rep.totalGrupo, aSocios: o.rep.aSocios, multiplo: o.rep.multiplo, anual: o.rep.anual, cascada: o.rep.cascada })), ingresos: ing } };
    }
    case 'club-alquiler': { const c = proyectarClub(p); return { tir: c.tir, objetivo: c.equity, clave: [['TIR del socio', c.tir, 'pct'], ['Rentabilidad neta', c.yieldNeto, 'pct'], ['Cash-on-cash año 1', c.cashOnCash, 'pct'], ['Múltiplo', c.multiplo, 'x'], ['DSCR', c.dscr, 'x'], ['Plusvalía de entrada', c.plusvaliaEntrada, 'eur']], detalle: c }; }
    case 'hipoteca': { const c = proyectarPool(p); const comp = simularHipoteca({ ...HIPO_DEF, ...(p.comprador || {}), tipo: p.tipoComprador }); return { tir: c.tir, objetivo: p.importe, clave: [['Rendimiento neto', c.rendimientoNeto, 'pct'], ['TIR del pool', c.tir, 'pct'], ['Vida media', c.vidaMedia, 'anos'], ['Cuota del comprador tipo', comp.cuota, 'eur']], detalle: { ...c, comprador: comp } }; }
    case 'opcion-compra': { const c = proyectarOpcion(p); return { tir: c.tirEsperada, objetivo: (p.unidades || 1) * c.inversion, clave: [['TIR esperada', c.tirEsperada, 'pct'], ['TIR si compra', c.tirEjercicio, 'pct'], ['TIR si no compra', c.tirNoEjercicio, 'pct'], ['Ahorro del inquilino', c.abonado, 'eur'], ['Ventaja del inquilino', c.ventajaInquilino, 'eur']], detalle: c }; }
    case 'valor': { const c = proyectarValor(p); return { tir: c.tir, objetivo: p.capex, clave: [['TIR', c.tir, 'pct'], ['Ingreso anual', c.ingresoAnual, 'eur'], ['Valor preservado', c.valorPreservado, 'eur'], ['Cartera', c.valorCartera, 'eur']], detalle: c }; }
    case 'circular': { const c = valorCircular(p); return { tir: null, objetivo: p.dotacion || 250000, clave: [['Valor residual en el año ' + p.ano, c.valorResidual, 'eur'], ['Compra de la reserva', c.compraReserva, 'eur'], ['Margen', c.margen, 'eur']], detalle: c }; }
    default: return { tir: null, objetivo: 0, clave: [], detalle: {} };
  }
}

function validar(tipo, parametros) {
  const def = MODELOS[tipo]; if (!def || tipo === 'secundario') fallo(400, 'Modelo no válido');
  const base = { puente: { ...COMISIONES_DEF }, 'club-alquiler': CLUB_DEF, hipoteca: POOL_DEF, 'opcion-compra': { ...OPC_DEF, unidades: 2 }, valor: VAL_DEF, circular: { ...CIRC_DEF, dotacion: 250000 } }[tipo];
  const out = { ...base };
  for (const [k, v] of Object.entries(parametros || {})) {
    if (k === 'comprador' || k === 'promos' || k === 'dotacion' || k === 'ops') { out[k] = v; continue; }
    const lim = def.param[k]; if (!lim && !(k in base)) continue;
    const n = Number(v); if (!Number.isFinite(n)) fallo(400, `Parámetro ${k} no válido`);
    if (lim && (n < lim[0] || n > lim[1])) fallo(400, `${k} debe estar entre ${lim[0]} y ${lim[1]} ${lim[2]}`);
    out[k] = n;
  }
  return out;
}

export function sembrarDerivados(soc) {
  const E = soc.E, r = azar(77);
  E.derivados = []; E.secundario = E.secundario || []; E.notificaciones = E.notificaciones || [];
  E.contadores.der = 0; E.contadores.vot = 0; E.contadores.sec = E.contadores.sec || 0; E.contadores.not = E.contadores.not || 0;
  const precio = (id) => soc.pro.get(id).economia.ventas ? soc.pro.get(id).economia.ventas.valor / soc.pro.get(id).casas : 360000;
  const elegibles = E.inversores.filter((x) => x.kyc.estado === 'verificado' && !x.demo);
  const nuevo = (o) => {
    const v = { id: `${o.prefijo}-${String(++E.contadores.der).padStart(4, '0')}`, tipo: o.tipo, nombre: o.nombre, lema: o.lema, promos: o.promos, creador: o.creador || 'direccion', estado: o.estado,
      parametros: validar(o.tipo, o.parametros), miembros: [], votaciones: [], interesados: [], creado: new Date(Date.now() - (o.dias || 20) * DIA).toISOString(), beta: true };
    v.objetivo = Math.round(proyectar(v).objetivo * 100);
    const llenar = Math.round(v.objetivo * (o.llenado || 0));
    let lleno = 0;
    if (o.demo) { v.miembros.push({ inversor: 'inv-demo', importe: o.demo * 100, ts: new Date(Date.now() - 6 * DIA).toISOString(), firma: 'semilla' }); lleno += o.demo * 100; }
    while (lleno < llenar) { const x = elegibles[Math.floor(r() * elegibles.length)]; const imp = Math.min(llenar - lleno, (x.tipo === 'institucional' ? r.ent(40, 200) * 100000 : r.ent(10, 200) * 10000)); v.miembros.push({ inversor: x.id, importe: imp, ts: new Date(Date.now() - r.ent(1, 18) * DIA).toISOString(), firma: 'semilla' }); lleno += imp; }
    E.derivados.push(v);
    soc.libro.anotar('derivado.alta', { actor: { id: 'semilla', rol: 'sistema', nombre: 'Siembra Labs (beta)' }, objeto: v.id, datos: { tipo: v.tipo, promos: v.promos, estado: v.estado, objetivo: v.objetivo, miembros: v.miembros.length } });
    return v;
  };
  nuevo({ prefijo: 'CLB', tipo: 'club-alquiler', nombre: 'Club Horta Lloguer', lema: 'Seis casas de Horta Nord en alquiler de larga estancia para familias jóvenes.', promos: ['HORTA'], estado: 'captando', llenado: 0.64, demo: 3000,
    parametros: { unidades: 6, precio: precio('HORTA'), descuentoClub: 5, ltv: 50, tipo: 3.6, plazo: 25, renta: 950, ocupacion: 95, gastos: 22, revalorizacion: 2.5, horizonte: 10 } });
  const altea = nuevo({ prefijo: 'CLB', tipo: 'club-alquiler', nombre: 'Club Mirador Residencial', lema: 'Dos casas clase A en Altea para alquiler residencial de calidad.', promos: ['ALTEA'], estado: 'constituido', llenado: 1, demo: 5000, dias: 60,
    parametros: { unidades: 2, precio: precio('ALTEA'), descuentoClub: 5, ltv: 45, tipo: 3.4, plazo: 25, renta: 2350, ocupacion: 96, gastos: 20, revalorizacion: 3, horizonte: 10 } });
  altea.votaciones.push({ id: `VOT-${String(++E.contadores.vot).padStart(4, '0')}`, pregunta: '¿Qué gestor de alquiler contratamos?', opciones: ['Gestión propia con el gemelo CUEVA', 'Agencia local de Altea', 'Plataforma de gestión integral'], votos: {}, abierta: false, resultado: 0, cierre: new Date(Date.now() - 20 * DIA).toISOString() });
  const vot = { id: `VOT-${String(++E.contadores.vot).padStart(4, '0')}`, pregunta: '¿Qué política de alquiler seguimos?', opciones: ['Larga estancia (LAU, 5–7 años)', 'Temporada media (11 meses, profesionales desplazados)', 'Mixta: una casa de cada'], votos: {}, abierta: true, cierre: new Date(Date.now() + 5 * DIA).toISOString() };
  altea.miembros.slice(1, 5).forEach((m, i) => { vot.votos[m.inversor] = i % 3; });
  altea.votaciones.push(vot);
  const clubCala = nuevo({ prefijo: 'CLB', tipo: 'club-alquiler', nombre: 'Club Cala Blava Temporada', lema: 'Dos casas frente a la bahía en alquiler de temporada gestionado.', promos: ['CALA'], estado: 'propuesto', creador: 'inv-0012', dias: 1,
    parametros: { unidades: 2, precio: precio('CALA'), descuentoClub: 4, ltv: 40, tipo: 3.7, plazo: 20, renta: 2600, ocupacion: 64, gastos: 32, revalorizacion: 3.5, horizonte: 8 } });
  nuevo({ prefijo: 'HIP', tipo: 'hipoteca', nombre: 'Pool Hipotecario Horta Nord', lema: 'Primera vivienda asequible: hipotecas al 80 % para los compradores de Horta Nord.', promos: ['HORTA'], estado: 'captando', llenado: 0.41,
    parametros: { importe: 1500000, tipoComprador: 3.45, plazo: 30, servicio: 0.35, provision: 0.5, prepago: 4, comprador: { precio: precio('HORTA'), ahorro: 52000, ingresos: 3400 } } });
  nuevo({ prefijo: 'OPC', tipo: 'opcion-compra', nombre: 'Llar Horta · alquila y compra', lema: 'Cuatro casas para familias que aún no tienen la entrada.', promos: ['HORTA'], estado: 'captando', llenado: 0.22, demo: 1000,
    parametros: { unidades: 4, precio: precio('HORTA'), renta: 1050, abono: 40, anos: 5, prima: 8, probEjercicio: 65 } });
  nuevo({ prefijo: 'VAL', tipo: 'valor', nombre: 'Cartera Viva Levante', lema: 'Mantener y mejorar el valor de las 22 casas de Delta Living y Mirador del Cabo.', promos: ['DELTA', 'ALTEA'], estado: 'captando', llenado: 0.78,
    parametros: { viviendas: 22, valorMedio: 420000, cuota: 0.9, capex: 180000, ahorroEnergetico: 21000, uplift: 4, anos: 8 } });
  const obra = E.promociones.reduce((a, p) => a + (p.economia.obra?.valor || 0), 0);
  nuevo({ prefijo: 'CIR', tipo: 'circular', nombre: 'Reserva circular CUEVA', lema: 'El valor residual de 1.412 placas con pasaporte digital, convertido en activo.', promos: E.promociones.map((p) => p.id), estado: 'interes',
    parametros: { valorFabricacion: Math.round(obra * 0.7), reutilizable: 70, precioReuso: 55, ano: 25, dotacion: 250000 } });
  for (const x of ['inv-0003', 'inv-0017', 'inv-i2']) E.derivados.at(-1).interesados.push({ inversor: x, ts: ahora() });
  // propuesta pendiente para la dirección (el club de Cala Blava)
  E.propuestas.push({ id: `PRP-${String(++E.contadores.prop).padStart(4, '0')}`, tipo: 'derivado', ref: clubCala.id, importe: clubCala.objetivo, estado: 'pendiente', ts: ahora(),
    texto: `Abrir el «${clubCala.nombre}» (${MODELOS[clubCala.tipo].corto}) sobre Cala Blava: entrada de ${eur(clubCala.objetivo)}.`, propone: soc.inv.get('inv-0012')?.nombre || 'un inversor' });
  // ofertas del mercado secundario
  for (const [tid, pct] of [['CALA-FAB', 101.5], ['ALTEA-MON', 99], ['DELTA-OPE', 104]]) {
    const pos = E.posiciones.find((p) => p.tramo === tid && p.estado === 'viva' && p.inversor !== 'inv-demo' && p.participaciones >= 20);
    if (pos) crearOferta(soc, pos.inversor, { posicion: pos.id, participaciones: Math.min(pos.participaciones, 20 + Math.floor(r() * 60)), precioPct: pct }, true);
  }
  soc.guardar();
}

// ———————————————————————————— operaciones ————————————————————————————
export function resumen(soc, v, invId = null) {
  const captado = v.miembros.reduce((a, m) => a + m.importe, 0);
  const pr = proyectar(v);
  const mio = invId ? v.miembros.filter((m) => m.inversor === invId).reduce((a, m) => a + m.importe, 0) : undefined;
  return { ...v, modelo: MODELOS[v.tipo].corto, captado, pct: v.objetivo ? Math.min(1, captado / v.objetivo) : 0, socios: new Set(v.miembros.map((m) => m.inversor)).size,
    tir: pr.tir, clave: pr.clave, promoNombres: v.promos.map((id) => soc.pro.get(id)?.nombre), mio, interesadoYo: invId ? v.interesados.some((i) => i.inversor === invId) : undefined,
    votacionesAbiertas: v.votaciones.filter((x) => x.abierta).length, creadorNombre: v.creador === 'direccion' ? 'Dirección space.med' : soc.inv.get(v.creador)?.nombre };
}
export function detalle(soc, id, invId = null) {
  const v = soc.E.derivados.find((x) => x.id === id); if (!v) fallo(404, 'Vehículo no encontrado');
  const pr = proyectar(v);
  return { ...resumen(soc, v, invId), proyeccion: pr.detalle, marco: MODELOS[v.tipo].marco, riesgos: MODELOS[v.tipo].riesgos,
    miembros: invId ? undefined : v.miembros.map((m) => ({ ...m, nombre: soc.inv.get(m.inversor)?.nombre })),
    votaciones: v.votaciones.map((x) => votacionPublica(soc, v, x, invId)) };
}
function votacionPublica(soc, v, x, invId) {
  const peso = (inv) => v.miembros.filter((m) => m.inversor === inv).reduce((a, m) => a + m.importe, 0);
  const total = v.miembros.reduce((a, m) => a + m.importe, 0);
  const res = x.opciones.map((_, i) => Object.entries(x.votos).filter(([, o]) => o === i).reduce((a, [inv]) => a + peso(inv), 0));
  return { id: x.id, pregunta: x.pregunta, opciones: x.opciones, abierta: x.abierta, cierre: x.cierre, resultado: x.resultado, pesos: res.map((p) => (total ? p / total : 0)), participacion: total ? res.reduce((a, b) => a + b, 0) / total : 0, miVoto: invId ? x.votos[invId] : undefined, puedoVotar: invId ? peso(invId) > 0 : false };
}

export function proponer(soc, actor, { tipo, nombre, lema = '', promos, parametros }) {
  if (!MODELOS[tipo] || tipo === 'secundario') fallo(400, 'Modelo no válido');
  if (tipo === 'puente' && actor.rol !== 'direccion') fallo(403, 'El puente de fondos lo configura la dirección');
  if (!nombre || String(nombre).trim().length < 4) fallo(400, 'Pon un nombre al vehículo');
  promos = [].concat(promos || []).filter((id) => soc.pro.get(id));
  if (!promos.length) fallo(400, 'Elige al menos una promoción');
  if (actor.rol === 'inversor') { const x = soc.inv.get(actor.id); if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para proponer'); }
  const p = soc.pro.get(promos[0]);
  if (parametros?.unidades && parametros.unidades > p.casas) fallo(400, `${p.nombre} solo tiene ${p.casas} casas`);
  const v = { id: `${{ 'club-alquiler': 'CLB', hipoteca: 'HIP', 'opcion-compra': 'OPC', valor: 'VAL', circular: 'CIR' }[tipo]}-${String(++soc.E.contadores.der).padStart(4, '0')}`, tipo, nombre: String(nombre).trim().slice(0, 80), lema: String(lema).slice(0, 200), promos,
    creador: actor.rol === 'inversor' ? actor.id : 'direccion', estado: actor.rol === 'direccion' ? 'captando' : 'propuesto', parametros: validar(tipo, parametros), miembros: [], votaciones: [], interesados: [], creado: ahora(), beta: true };
  v.objetivo = Math.round(proyectar(v).objetivo * 100);
  soc.E.derivados.push(v);
  soc.libro.anotar('derivado.propuesto', { actor, objeto: v.id, datos: { tipo, nombre: v.nombre, promos, objetivo: v.objetivo, parametros: v.parametros } });
  if (v.estado === 'propuesto') soc.E.propuestas.push({ id: `PRP-${String(++soc.E.contadores.prop).padStart(4, '0')}`, tipo: 'derivado', ref: v.id, importe: v.objetivo, estado: 'pendiente', ts: ahora(),
    texto: `Abrir «${v.nombre}» (${MODELOS[tipo].corto}) sobre ${promos.map((id) => soc.pro.get(id).nombre).join(', ')}: objetivo ${eur(v.objetivo)}.`, propone: actor.nombre });
  soc.guardar();
  return v;
}

export function unirse(soc, invId, id, { importe, consentimiento = [] }) {
  const x = soc.inv.get(invId), v = soc.E.derivados.find((y) => y.id === id);
  if (!v) fallo(404, 'Vehículo no encontrado');
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado');
  if (v.estado === 'interes') { if (!v.interesados.some((i) => i.inversor === invId)) { v.interesados.push({ inversor: invId, ts: ahora() }); soc.libro.anotar('derivado.interes', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: id, datos: {} }); soc.guardar(); } return resumen(soc, v, invId); }
  if (v.estado !== 'captando') fallo(409, v.estado === 'propuesto' ? 'Aún no lo ha aprobado la dirección' : 'Ya no admite socios');
  if (!consentimiento.includes('beta')) fallo(412, 'Acepta que es un compromiso beta no vinculante', { aviso: 'beta' });
  const c = Math.round(Number(importe) * 100);
  if (!Number.isFinite(c) || c < 50000) fallo(400, 'El compromiso mínimo es de 500 €');
  const captado = v.miembros.reduce((a, m) => a + m.importe, 0);
  if (c > v.objetivo - captado) fallo(409, `Solo quedan ${eur(v.objetivo - captado)} por cubrir`);
  v.miembros.push({ inversor: invId, importe: c, ts: ahora(), firma: 'sesion' });
  soc.libro.anotar('derivado.compromiso', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: id, datos: { importe: c, vinculante: false, beta: true } });
  if (captado + c >= v.objetivo) {
    v.estado = 'constituido'; v.constituido = ahora();
    soc.libro.anotar('derivado.constituido', { objeto: id, datos: { objetivo: v.objetivo, socios: new Set(v.miembros.map((m) => m.inversor)).size } });
    if (v.tipo === 'club-alquiler') v.votaciones.push({ id: `VOT-${String(++soc.E.contadores.vot).padStart(4, '0')}`, pregunta: '¿Qué política de alquiler seguimos?', opciones: ['Larga estancia (LAU)', 'Temporada media', 'Mixta'], votos: {}, abierta: true, cierre: new Date(Date.now() + 7 * DIA).toISOString() });
    soc.notificar([...new Set(v.miembros.map((m) => m.inversor))], { tipo: 'labs', titulo: `${v.nombre} está constituido`, texto: 'Se ha cubierto el objetivo. Ya podéis votar las primeras decisiones.', enlace: `#/labs/v/${id}` });
  }
  soc.guardar();
  return resumen(soc, v, invId);
}

export function votar(soc, invId, id, votId, opcion) {
  const v = soc.E.derivados.find((y) => y.id === id); if (!v) fallo(404, 'Vehículo no encontrado');
  const x = v.votaciones.find((y) => y.id === votId); if (!x) fallo(404, 'Votación no encontrada');
  if (!x.abierta || Date.now() > Date.parse(x.cierre)) fallo(409, 'La votación está cerrada');
  if (!v.miembros.some((m) => m.inversor === invId)) fallo(403, 'Solo votan los socios');
  const o = Number(opcion); if (!(o >= 0 && o < x.opciones.length)) fallo(400, 'Opción no válida');
  x.votos[invId] = o;
  soc.libro.anotar('derivado.voto', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: x.id, datos: { vehiculo: id, opcion: o } });
  soc.guardar();
  return votacionPublica(soc, v, x, invId);
}

export function abrirVotacion(soc, actor, id, { pregunta, opciones }) {
  const v = soc.E.derivados.find((y) => y.id === id); if (!v) fallo(404, 'Vehículo no encontrado');
  if (v.estado !== 'constituido') fallo(409, 'Solo se vota en vehículos constituidos');
  opciones = [].concat(opciones || []).map((o) => String(o).trim()).filter(Boolean);
  if (!pregunta || opciones.length < 2) fallo(400, 'Pregunta y al menos dos opciones');
  const x = { id: `VOT-${String(++soc.E.contadores.vot).padStart(4, '0')}`, pregunta: String(pregunta).slice(0, 160), opciones: opciones.slice(0, 5), votos: {}, abierta: true, cierre: new Date(Date.now() + 7 * DIA).toISOString() };
  v.votaciones.push(x);
  soc.libro.anotar('derivado.votacion', { actor, objeto: x.id, datos: { vehiculo: id, pregunta: x.pregunta, opciones: x.opciones } });
  soc.notificar([...new Set(v.miembros.map((m) => m.inversor))], { tipo: 'voto', titulo: 'Nueva votación', texto: `${v.nombre}: ${x.pregunta}`, enlace: `#/labs/v/${id}` });
  soc.guardar();
  return x;
}

// ———————————————————————————— mercado secundario ————————————————————————————
export function crearOferta(soc, invId, { posicion, participaciones, precioPct }, semilla = false) {
  const pos = soc.E.posiciones.find((p) => p.id === posicion && p.inversor === invId);
  if (!pos) fallo(404, 'Posición no encontrada');
  if (pos.estado !== 'viva') fallo(409, 'Solo se ofrecen posiciones vivas (no en reflexión ni amortizadas)');
  const t = soc.tra.get(pos.tramo);
  const n = Math.floor(Number(participaciones));
  const ofrecidas = soc.E.secundario.filter((o) => o.posicion === posicion && o.estado === 'abierta').reduce((a, o) => a + o.participaciones, 0);
  if (!(n >= 1 && n <= pos.participaciones - ofrecidas)) fallo(400, `Puedes ofrecer entre 1 y ${pos.participaciones - ofrecidas} participaciones`);
  const pct = Number(precioPct); if (!(pct >= 50 && pct <= 150)) fallo(400, 'El precio debe estar entre el 50 % y el 150 % del nominal');
  const o = { id: `SEC-${String(++soc.E.contadores.sec).padStart(4, '0')}`, vendedor: invId, posicion, tramo: t.id, promo: t.promo, participaciones: n, nominal: n * t.participacion, precioPct: pct, precio: Math.round((n * t.participacion * pct) / 100), estado: 'abierta', ts: ahora() };
  soc.E.secundario.push(o);
  soc.libro.anotar('secundario.oferta', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: o.id, datos: { tramo: t.id, participaciones: n, precioPct: pct, origen: semilla ? 'semilla' : undefined } });
  if (!semilla) soc.guardar();
  return o;
}
export function cancelarOferta(soc, invId, id) {
  const o = soc.E.secundario.find((x) => x.id === id && x.vendedor === invId); if (!o) fallo(404, 'Oferta no encontrada');
  if (o.estado !== 'abierta') fallo(409, 'La oferta ya no está abierta');
  o.estado = 'retirada';
  soc.libro.anotar('secundario.retirada', { actor: { id: invId, rol: 'inversor', nombre: soc.inv.get(invId).nombre }, objeto: id, datos: {} });
  soc.guardar(); return o;
}
export function comprarOferta(soc, invId, id) {
  const o = soc.E.secundario.find((x) => x.id === id); if (!o) fallo(404, 'Oferta no encontrada');
  if (o.estado !== 'abierta') fallo(409, 'La oferta ya no está disponible');
  if (o.vendedor === invId) fallo(409, 'No puedes comprar tu propia oferta');
  const x = soc.inv.get(invId);
  if (x.kyc.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado');
  if (x.tipo === 'minorista' && !x.test?.superado) fallo(403, 'Supera antes la prueba de conocimientos', { accion: 'test' });
  const pos = soc.E.posiciones.find((p) => p.id === o.posicion);
  if (!pos || pos.estado !== 'viva' || pos.participaciones < o.participaciones) { o.estado = 'caducada'; soc.guardar(); fallo(409, 'La posición del vendedor ya no cubre la oferta'); }
  const t = soc.tra.get(o.tramo);
  const fraccion = o.participaciones / pos.participaciones;
  const nominal = Math.round(pos.importe * fraccion);
  pos.importe -= nominal; pos.participaciones -= o.participaciones;
  if (pos.participaciones === 0) pos.estado = 'transmitida';
  const nueva = { id: `POS-S${o.id.slice(4)}`, inversor: invId, tramo: t.id, importe: nominal, participaciones: o.participaciones, desde: pos.desde, adquirida: ahora(), orden: pos.orden, estado: 'viva', origen: { secundario: o.id, de: o.vendedor, precio: o.precio } };
  soc.E.posiciones.push(nueva);
  o.estado = 'vendida'; o.comprador = invId; o.vendidaEn = ahora();
  soc.libro.anotar('secundario.transmision', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: o.id, datos: { de: o.vendedor, a: invId, tramo: t.id, participaciones: o.participaciones, nominal, precio: o.precio, simulado: true } });
  soc.notificar([o.vendedor], { tipo: 'secundario', titulo: 'Has vendido participaciones', texto: `${o.participaciones} participaciones de ${t.nombre} por ${eur(o.precio)} (simulado).`, enlace: '#/labs/secundario' });
  soc.guardar();
  return { oferta: o, posicion: nueva };
}
export function ofertas(soc, invId = null) {
  return soc.E.secundario.filter((o) => o.estado === 'abierta' || o.vendedor === invId || o.comprador === invId).slice().reverse().map((o) => {
    const t = soc.tra.get(o.tramo), p = soc.pro.get(o.promo);
    return { ...o, tramoNombre: t.nombre, codigo: t.codigo, color: t.color, retorno: t.retorno.valor, riesgo: t.riesgo, promoNombre: p.nombre, mia: o.vendedor === invId, vendedorNombre: invId ? undefined : soc.inv.get(o.vendedor)?.nombre };
  });
}

/** v0.4 · primer vehículo del modelo «Puente de fondos»: el programa OADAC Mallorca (piloto) */
export function sembrarPuenteOadac(soc) {
  const ops = soc.E.promociones.filter((p) => p.real);
  if (!ops.length || soc.E.derivados.some((v) => v.tipo === 'puente')) return null;
  const v = { id: `PTE-${String(++soc.E.contadores.der).padStart(4, '0')}`, tipo: 'puente', nombre: 'Puente OADAC Mallorca', lema: 'Primera sociedad puente: Bellavista y Badia Blava financiadas al 100 % en la plataforma, sin que space.med toque el dinero.',
    promos: ops.map((p) => p.id), creador: 'direccion', estado: 'piloto', parametros: { ...COMISIONES_DEF, ops: ops.map((p) => ({ id: p.id, nombre: p.nombre, parametros: p.parametros })) },
    miembros: [], votaciones: [], interesados: [], creado: ahora(), beta: true };
  v.objetivo = Math.round(proyectar(v).objetivo * 100);
  soc.E.derivados.push(v);
  soc.libro.anotar('derivado.alta', { actor: { id: 'promotor', rol: 'promotor', nombre: 'Decisión del promotor' }, objeto: v.id, datos: { tipo: 'puente', promos: v.promos, estado: 'piloto', objetivo: v.objetivo } });
  soc.guardar(true);
  return v;
}
