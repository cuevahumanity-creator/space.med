// El MODELO CUEVA dentro de space.med: de dónde sale cada cifra que mueve el capital.
// Reglas de la casa: cada cifra lleva su fuente y su evidencia (documentado · validar · simulado · concepto).
//
// Fuentes (consultadas por la puerta de Cueva, mcp «cueva», 2026-12-02):
//  · proceso/ciclo-c01-c09@1.0.0 (documentado) — las 9 fases y las 8 capas del OS.
//  · proceso/estados-pieza@1.0.0 (documentado) — los 20 estados de pieza del Manager y canAdvanceFrom (avanza o se queda).
//  · producto/serie-j@1.0.0 (documentado) — los 16 formatos de placa J.
//  · gramatica/galaxia@1.0.0 + motor galaxia (validar) — genomas, superficies, coste orientativo y clase energética.

export const EV = { DOC: 'documentado', VAL: 'validar', SIM: 'simulado', CON: 'concepto' };
export const cifra = (valor, fuente, evidencia, extra = {}) => ({ valor, fuente, evidencia, ...extra });

export const FASES = [
  { code: 'C01', label: 'DEFINIR', desc: 'Proyecto, activo, pieza, requisitos e identidad.' },
  { code: 'C02', label: 'FABRICAR', desc: 'WIP, procesos, estaciones, moldes y genealogía.' },
  { code: 'C03', label: 'VERIFICAR', desc: 'Quality gates, conformidad, liberación y evidencia.' },
  { code: 'C04', label: 'ALMACENAR', desc: 'Recepción, ubicación, inventario, kits y picking.' },
  { code: 'C05', label: 'EXPEDIR', desc: 'Carga, camión, custodia, salida, tránsito y entrega.' },
  { code: 'C06', label: 'RECIBIR OBRA', desc: 'POA, materiales, zona, actor y control de llegada.' },
  { code: 'C07', label: 'INSTALAR · POI', desc: 'Pieza correcta, posición, instalador y Proof of Installation.' },
  { code: 'C08', label: 'ENTREGAR · DPP', desc: 'Carpeta Madre, histórico, handover y activo verificable.' },
  { code: 'C09', label: 'OPERAR · CIRCULAR', desc: 'Mantenimiento, desmontaje, segundo uso y fin de vida.' }
];
export const CAPAS = [
  ['01', 'CUEVA ID', 'Identidad persistente objeto ↔ serial ↔ tag ↔ actor'],
  ['02', 'iPath Capture', 'Lectores, móvil, RFID/NFC/QR/GPS/sensores'],
  ['03', 'Event Fabric', 'Qué ocurrió, cuándo, dónde, a qué activo y con qué evidencia'],
  ['04', 'Flow / Process', 'Fábrica, almacén, logística y secuencias'],
  ['05', 'POI / Proof', 'Proof of Arrival / Installation y quality gates'],
  ['06', 'DPP / Lifecycle', 'Pasaporte vivo del producto'],
  ['07', 'Rules / Intelligence', 'GO/NO-GO, alertas y KPIs'],
  ['08', 'Connect / API', 'BIM, ERP, MES, WMS, TMS, IoT y webhooks']
].map(([id, titulo, desc]) => ({ id, titulo, desc }));

// —— estados de pieza (Manager · PiezaTrackingEstado.java vía cápsula) ——
export const ESTADOS = [
  ['NO_ASIGNADA', 0], ['ASIGNADA', 1], ['EN_FABRICACION', 2], ['FABRICADA', 3], ['EN_TRAZABILIDAD', 4], ['PLAZA_ASIGNADA', 5],
  ['EN_ALMACEN_FABRICA', 6], ['PLANIFICADA', 7], ['POR_CARGAR', 8], ['EN_CARGA', 9], ['CARGADA', 10], ['EN_TRANSPORTE', 11],
  ['EN_OBRA', 12], ['RECEPCION_CONFIRMADA_POR_OPERARIO', 13], ['POR_DESCARGAR', 14], ['EN_MONTAJE', 15], ['EN_INSTALACION', 15],
  ['MONTADA', 16], ['INSTALADA', 16], ['CERTIFICADA', 17]
];
const ORDEN = Object.fromEntries(ESTADOS);
export const ordenDe = (e) => (e == null ? null : ORDEN[String(e).trim().toUpperCase()] ?? null);
/** canAdvanceFrom de la cápsula: puede ir al nuevo si su orden ≥ el actual, o si no hay actual reconocido */
export function puedeAvanzarDesde(nuevo, actual) {
  const on = ordenDe(nuevo); if (on == null) return false;
  const oa = ordenDe(actual); if (oa == null) return true;
  return on >= oa;
}
/** la secuencia «canónica» que sigue el motor (uno por orden; montaje/instalación según el tipo) */
export const SECUENCIA = ['NO_ASIGNADA', 'ASIGNADA', 'EN_FABRICACION', 'FABRICADA', 'EN_TRAZABILIDAD', 'PLAZA_ASIGNADA', 'EN_ALMACEN_FABRICA',
  'PLANIFICADA', 'POR_CARGAR', 'EN_CARGA', 'CARGADA', 'EN_TRANSPORTE', 'EN_OBRA', 'RECEPCION_CONFIRMADA_POR_OPERARIO', 'POR_DESCARGAR',
  'EN_MONTAJE', 'MONTADA', 'CERTIFICADA'];
export const siguiente = (e) => { const i = SECUENCIA.indexOf(e === 'EN_INSTALACION' ? 'EN_MONTAJE' : e === 'INSTALADA' ? 'MONTADA' : e); return i >= 0 && i < SECUENCIA.length - 1 ? SECUENCIA[i + 1] : null; };

/** fase C0x a la que pertenece un estado de pieza (concepto: correspondencia de space.med entre Manager y ciclo) */
export function faseDeEstado(e) {
  const o = ordenDe(e) ?? 0;
  if (o <= 1) return 'C01'; if (o <= 3) return 'C02'; if (o === 4) return 'C03'; if (o <= 6) return 'C04';
  if (o <= 11) return 'C05'; if (o <= 14) return 'C06'; if (o <= 16) return 'C07'; return 'C08';
}
export const NOMBRE_ESTADO = (e) => String(e).toLowerCase().replace(/_/g, ' ').replace('recepcion confirmada por operario', 'recepción confirmada').replace('fabricacion', 'fabricación').replace('almacen', 'almacén').replace('instalacion', 'instalación');

// —— Serie J (mm) ——
export const SERIE_J = {
  'J12': [9000, 3000], 'J12-150': [9000, 1500], 'J10': [7500, 3000], 'J10-150': [7500, 1500], 'J8': [6000, 3000], 'J8-150': [6000, 1500],
  'J6': [4500, 3000], 'J4': [3000, 3000], 'J4-225': [3000, 2250], 'J2': [3000, 1500], 'J1': [1500, 1500]
};
export const nombreJ = (id) => { const [j, w] = id.split('-'); return w ? `${j} (${(+w / 100).toFixed(2).replace('.', ',')})` : j; };

/**
 * Despiece ORIENTATIVO de una casa EDRO para la demostración (evidencia: concepto).
 * El despiece real lo calcula el Studio (calcular_despiece) y lo confirma una persona; aquí solo damos un kit plausible sobre la trama:
 * forjados y cubierta con placas J del largo del fondo, muros perimetrales en paneles J4 de 3,00 × 3,00 m.
 */
export function despieceOrientativo({ ancho, fondo, plantas }) {
  const largoJ = { 9: 'J12', 7.5: 'J10', 6: 'J8', 4.5: 'J6', 3: 'J4' }[fondo] ?? 'J8';
  const bandas = [];
  let resto = ancho;
  while (resto >= 3) { bandas.push(largoJ); resto -= 3; }
  if (resto >= 1.5) bandas.push(largoJ + '-150');
  const piezas = [];
  const niveles = ['solera', ...Array.from({ length: plantas - 1 }, (_, i) => `forjado P${i + 1}`), 'cubierta'];
  niveles.forEach((nivel, k) => bandas.forEach((f, i) => piezas.push({ tipo: k === 0 ? 'solera' : nivel === 'cubierta' ? 'cubierta' : 'forjado', nivel, formato: f, pos: i + 1 })));
  const porPlanta = Math.round((2 * (ancho + fondo)) / 3);
  for (let p = 0; p < plantas; p++) for (let i = 0; i < porPlanta; i++) piezas.push({ tipo: 'muro', nivel: `P${p}`, formato: 'J4', pos: i + 1 });
  piezas.push({ tipo: 'núcleo húmedo', nivel: 'P0', formato: 'J2', pos: 1 });
  return piezas;
}

/**
 * PUERTAS GO/NO-GO (capa 07 · Rules / Intelligence): el capital gobierna el flujo físico. Mientras un tramo no llega a su umbral,
 * ninguna pieza de la promoción pasa del estado límite. Así nunca se fabrica, se expide o se monta lo que no está financiado.
 * (concepto de space.med: umbrales a validar con la operación real)
 */
export const PUERTAS = [
  { tramo: 'FAB', umbral: 0.6, limite: 'ASIGNADA', que: 'la orden de fabricación' },
  { tramo: 'LOG', umbral: 0.6, limite: 'EN_ALMACEN_FABRICA', que: 'la expedición a obra' },
  { tramo: 'MON', umbral: 0.6, limite: 'POR_DESCARGAR', que: 'el montaje' }
];

/** reparto del coste de construcción por tramo de la cadena CUEVA (concepto de space.med, a validar con el Manager y presupuestos reales) */
export const REPARTO_OBRA = { FAB: 0.70, LOG: 0.10, MON: 0.20 };

/** Los tramos invertibles: cada uno es un eslabón del ciclo CUEVA con su forma de retorno y sus hitos de liberación por evidencia */
export const TRAMOS = {
  SUE: { nombre: 'Suelo y licencia', fases: ['C01'], tipo: 'Participación en el activo', retorno: 13.5, plazo: 30, riesgo: 6, color: 'violet',
    garantia: 'Hipoteca de primer rango sobre el suelo (concepto)',
    hitos: [{ nombre: 'Escritura de compra del suelo inscrita', pct: 100, cond: { tipo: 'manual', que: 'nota simple del Registro' } }] },
  DIS: { nombre: 'Diseño e ingeniería', fases: ['C01'], tipo: 'Préstamo participativo', retorno: 11, plazo: 18, riesgo: 5, color: 'ion',
    garantia: 'Derechos sobre el proyecto y el despiece confirmado',
    hitos: [{ nombre: 'Licencia solicitada', pct: 50, cond: { tipo: 'manual', que: 'registro de entrada en el Ayuntamiento' } },
      { nombre: 'Despiece confirmado en el Studio', pct: 50, cond: { tipo: 'manual', que: 'despiece bloqueado por una persona' } }] },
  FAB: { nombre: 'Fabricación industrializada', fases: ['C02', 'C03'], tipo: 'Préstamo con garantía de piezas', retorno: 9, plazo: 12, riesgo: 3, color: 'acc',
    garantia: 'Prenda sobre las piezas fabricadas: cada placa tiene identidad, tag y DPP',
    hitos: [{ nombre: 'Arranque de fábrica (10 % de piezas en fabricación)', pct: 30, cond: { tipo: 'piezas', estado: 'EN_FABRICACION', fraccion: 0.10 } },
      { nombre: 'Mitad del kit fabricado', pct: 40, cond: { tipo: 'piezas', estado: 'FABRICADA', fraccion: 0.5 } },
      { nombre: 'Kit completo verificado (quality gate C03)', pct: 30, cond: { tipo: 'piezas', estado: 'EN_TRAZABILIDAD', fraccion: 1 } }] },
  LOG: { nombre: 'Logística y recepción', fases: ['C04', 'C05', 'C06'], tipo: 'Préstamo de circulante', retorno: 7, plazo: 6, riesgo: 3, color: 'amber',
    garantia: 'Custodia trazada: cada carga con su camión y su Proof of Arrival',
    hitos: [{ nombre: 'Mitad del kit en tránsito', pct: 50, cond: { tipo: 'piezas', estado: 'EN_TRANSPORTE', fraccion: 0.5 } },
      { nombre: 'Kit recibido en obra (POA)', pct: 50, cond: { tipo: 'piezas', estado: 'RECEPCION_CONFIRMADA_POR_OPERARIO', fraccion: 1 } }] },
  MON: { nombre: 'Montaje e instalación', fases: ['C07'], tipo: 'Préstamo con garantía de obra', retorno: 8.5, plazo: 8, riesgo: 4, color: 'mint',
    garantia: 'Proof of Installation pieza a pieza',
    hitos: [{ nombre: 'Mitad instalada (POI)', pct: 40, cond: { tipo: 'piezas', estado: 'MONTADA', fraccion: 0.5 } },
      { nombre: 'Todas certificadas', pct: 60, cond: { tipo: 'piezas', estado: 'CERTIFICADA', fraccion: 1 } }] },
  COM: { nombre: 'Entrega y comercialización', fases: ['C08'], tipo: 'Participación en el margen', retorno: 10, plazo: 12, riesgo: 5, color: 'orange',
    garantia: 'Carpeta Madre y DPP de cada vivienda',
    hitos: [{ nombre: 'Primera ocupación y entrega de la Carpeta Madre', pct: 100, cond: { tipo: 'manual', que: 'licencia de primera ocupación' } }] },
  OPE: { nombre: 'Operación y renta', fases: ['C09'], tipo: 'Participación en rentas', retorno: 5.4, plazo: 120, riesgo: 4, color: 'mint',
    garantia: 'Activo en explotación con gemelo y neuronas CUEVA',
    hitos: [{ nombre: 'Viviendas en explotación', pct: 100, cond: { tipo: 'piezas', estado: 'CERTIFICADA', fraccion: 1 } }] }
};
