// Puente de fondos (beta) · comisiones de space.med y reparto a los socios. Mismo módulo en navegador y servidor.
// Decisión del usuario (2-dic-2026): TODO el beneficio de la promotora es para los inversores, menos lo que cobra space.med
// (comisiones + servicios, directamente o a través de sociedades del grupo). La promotora OADAC no retiene beneficio.
// Importes y porcentajes: propuesta de space.med (evidencia «concepto»), a fijar en el mandato y en el pacto de socios.

export const COMISIONES_DEF = {
  estructuracion: 2.5,  // % del capital comprometido, al cerrar la captación · lo paga la sociedad del proyecto
  seguimiento: 0.75,    // % anual sobre el capital, mensual · CUEVA como sistema auditor · lo paga la sociedad
  operaciones: 0.15,    // % de cada movimiento conciliado (llamadas de capital y pagos a proveedores), mínimo 15 €
  exito: 10,            // % del beneficio que supera el retorno preferente · a la salida
  preferente: 8,        // % anual de retorno preferente del socio antes de la comisión de éxito
  inversor: 0           // % que paga el inversor por entrar (0: todo lo paga la sociedad)
};

/**
 * SERVICIOS que presta el grupo space.med a la sociedad del proyecto, directamente (space.med) o a través de otra sociedad del grupo.
 * Si el servicio ya estaba en el presupuesto del dossier («linea»), no encarece el proyecto: solo cambia quién lo cobra.
 * Si es nuevo, es un coste más de la sociedad y reduce el beneficio de los inversores. Importes: propuesta (concepto), editables.
 */
export const SERVICIOS_DEF = [
  { id: 'constitucion', nombre: 'Constitución de la sociedad del proyecto', modo: 'fijo', importe: 2500, linea: null, prestador: 'grupo', activo: true },
  { id: 'contabilidad', nombre: 'Contabilidad, impuestos y cuentas anuales', modo: 'mensual', importe: 200, linea: null, prestador: 'grupo', activo: true },
  { id: 'marketing', nombre: 'Marketing y material comercial', modo: 'linea', pct: 100, linea: 'B03', prestador: 'grupo', activo: true },
  { id: 'asesoria', nombre: 'Asesoría jurídica, fiscal y societaria', modo: 'linea', pct: 100, linea: 'B02', prestador: 'grupo', activo: true },
  { id: 'registros', nombre: 'Gestión de registros, obra nueva y documentación de entrega', modo: 'porVivienda', importe: 1200, linea: 'A11', prestador: 'grupo', activo: true },
  { id: 'venta', nombre: 'Comercialización y venta de las viviendas', modo: 'linea', pct: 100, linea: 'B04', prestador: 'grupo', activo: false }
];
export const PRESTADORES = { 'space.med': 'space.med (directo)', grupo: 'sociedad del grupo space.med' };
/** lineas: importes del presupuesto del dossier por código (A11, B02, B03, B04…); n: viviendas */
export function servicios(lista = SERVICIOS_DEF, { lineas = {}, n = 1, meses = 24 } = {}) {
  const items = lista.filter((s) => s.activo).map((s) => {
    const importe = s.modo === 'fijo' ? s.importe : s.modo === 'mensual' ? s.importe * meses : s.modo === 'porVivienda' ? s.importe * n : (lineas[s.linea] || 0) * ((s.pct ?? 100) / 100);
    const dentro = s.linea ? Math.min(importe, lineas[s.linea] || 0) : 0;
    return { ...s, total: importe, dentro, extra: importe - dentro };
  });
  return { items, total: items.reduce((a, x) => a + x.total, 0), extra: items.reduce((a, x) => a + x.extra, 0), dentro: items.reduce((a, x) => a + x.dentro, 0) };
}

/**
 * Cascada de reparto «europea» a la salida, sobre el resultado del motor del dossier.
 * entrada: { beneficio (antes de IS, sin comisiones), capital, meses, costeTotal, tipoIS }
 */
export function reparto({ beneficio, capital, meses, costeTotal, tipoIS = 25, lineas = {}, n = 1, servicios: listaServ = SERVICIOS_DEF }, com = COMISIONES_DEF) {
  const c = { ...COMISIONES_DEF, ...com };
  const serv = servicios(listaServ, { lineas, n, meses });
  const anos = meses / 12;
  const estructuracion = capital * (c.estructuracion / 100);
  const seguimiento = capital * (c.seguimiento / 100) * anos;
  const operaciones = Math.max(15, (capital + (costeTotal || 0)) * (c.operaciones / 100));
  const comisionesSociedad = estructuracion + seguimiento + operaciones;
  const beneficioTrasComisiones = beneficio - comisionesSociedad - serv.extra;
  const impuesto = Math.max(0, beneficioTrasComisiones) * (tipoIS / 100);
  const neto = beneficioTrasComisiones - impuesto;
  const preferente = capital * (Math.pow(1 + c.preferente / 100, anos) - 1);
  const exceso = Math.max(0, neto - preferente);
  const exito = exceso * (c.exito / 100);
  const entrada = capital * (c.inversor / 100);
  const aSocios = capital + neto - exito;
  const multiplo = aSocios / (capital + entrada);
  const anual = multiplo > 0 ? Math.pow(multiplo, 1 / anos) - 1 : -1;
  return {
    parametros: c, anos,
    comisiones: { estructuracion, seguimiento, operaciones, exito, entrada, sociedad: comisionesSociedad, totalSpaceMed: comisionesSociedad + exito + entrada },
    servicios: serv, totalGrupo: comisionesSociedad + exito + entrada + serv.total, promotora: 0,
    beneficioTrasComisiones, impuesto, neto, preferente, exceso, aSocios, multiplo, anual,
    cascada: [
      ['Devolución del capital', Math.min(capital, Math.max(0, capital + neto))],
      ['Retorno preferente del socio', Math.min(preferente, Math.max(0, neto))],
      ['Exceso para los socios', exceso - exito],
      ['Comisión de éxito de space.med', exito],
      ['Promotora OADAC (no retiene beneficio)', 0]
    ]
  };
}

/** importe de una llamada de capital para un compromiso, aplicando primero la señal ya depositada */
export function parteLlamada({ compromiso, pct, senalDisponible }) {
  const bruto = compromiso * (pct / 100);
  const aplicada = Math.min(bruto, senalDisponible);
  return { bruto, senalAplicada: aplicada, aPagar: bruto - aplicada };
}
