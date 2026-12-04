// ANÁLISIS DE COMPORTAMIENTO de los inversores: rasgos por inversor (frecuencia, importes, revocaciones, horarios, tramos…),
// autoencoder propio → puntuación de anomalía (error de reconstrucción) y segmentos por k-medias en el espacio latente.
// La IA PROPONE alertas; una persona de la dirección decide enviarlas a Cumplimiento (regla CUEVA). Todo deja asiento.
// Evidencia: simulado (los datos de la demostración salen del motor). No es una decisión automatizada sobre nadie:
// es una ayuda para priorizar revisiones (RGPD art. 22 y Ley 10/2010: validar con el DPD y el órgano de control interno).
import { fallo, ahora, sha256, canon, DIA } from '../util.mjs';
import { Autoencoder, kmedias, silueta, pca2 } from './autoencoder.mjs';

export const RASGOS = [
  ['frecuencia', 'Órdenes al mes desde el alta'],
  ['importeMedio', 'Importe medio por orden (log)'],
  ['dispersion', 'Dispersión de importes (coef. de variación)'],
  ['ticketPatrimonio', 'Orden mayor frente al patrimonio declarado'],
  ['revocaciones', 'Tasa de revocación en reflexión'],
  ['nocturnas', 'Órdenes entre las 0 y las 6 h'],
  ['horaSen', 'Hora habitual (componente seno)'],
  ['horaCos', 'Hora habitual (componente coseno)'],
  ['tramos', 'Tramos distintos en cartera'],
  ['riesgoMedio', 'Riesgo medio ponderado de sus tramos'],
  ['eurc', 'Proporción pagada en EURC'],
  ['rafaga', 'Máximo de órdenes en 24 h'],
  ['secundario', 'Operaciones en el mercado secundario'],
  ['compromisos', 'Compromisos del puente e indicaciones de interés'],
  ['agente', 'Llamadas de su agente MCP']
];
const NOMBRES_SEG = {
  'frecuencia+': 'Muy activos', 'importeMedio+': 'Tickets altos', 'importeMedio-': 'Tickets pequeños', 'dispersion+': 'Importes variables', 'ticketPatrimonio+': 'Concentrados',
  'revocaciones+': 'Revocan a menudo', 'nocturnas+': 'Operan de noche', 'tramos+': 'Diversificados', 'tramos-': 'Un solo tramo', 'riesgoMedio+': 'Buscan riesgo', 'riesgoMedio-': 'Prudentes',
  'eurc+': 'Pagan en EURC', 'rafaga+': 'Operan en ráfagas', 'secundario+': 'Activos en secundario', 'compromisos+': 'Operaciones reales', 'agente+': 'Con agente conectado', 'frecuencia-': 'Poco activos'
};

const espacio = (soc) => (soc.E.comportamiento ||= { historial: [], ultimo: null, contador: 0 });

/** rasgos crudos de cada inversor a partir del estado y del libro */
export function rasgos(soc) {
  const E = soc.E, ahoraMs = Date.now();
  const llamadasAg = {}; for (const a of soc.libro.asientos) if (a.tipo === 'agente.herramienta') llamadasAg[a.actor?.id] = (llamadasAg[a.actor?.id] || 0) + 1;
  return E.inversores.map((x) => {
    const ords = E.ordenes.filter((o) => o.inversor === x.id && !['preparada', 'anulada', 'caducada'].includes(o.estado));
    const ts = ords.map((o) => Date.parse(o.firmada || o.creada)).sort((a, b) => a - b);
    const imp = ords.map((o) => o.importe / 100);
    const meses = Math.max(1, (ahoraMs - Date.parse(x.alta || E.creado || ahora())) / (30 * DIA));
    const media = imp.length ? imp.reduce((a, b) => a + b, 0) / imp.length : 0;
    const desv = imp.length > 1 ? Math.sqrt(imp.reduce((a, v) => a + (v - media) ** 2, 0) / imp.length) : 0;
    const horas = ts.map((t) => new Date(t).getHours() + new Date(t).getMinutes() / 60);
    const ang = horas.map((hh) => (2 * Math.PI * hh) / 24);
    let rafaga = 0; for (let i = 0, j = 0; i < ts.length; i++) { while (ts[i] - ts[j] > DIA) j++; rafaga = Math.max(rafaga, i - j + 1); }
    const pos = E.posiciones.filter((p) => p.inversor === x.id && ['viva', 'reflexion'].includes(p.estado));
    const pesoP = pos.reduce((a, p) => a + p.importe, 0);
    const secundario = (E.secundario || []).filter((o) => o.vendedor === x.id || o.comprador === x.id).length;
    const comp = (E.compromisos || []).filter((c) => c.inversor === x.id && c.estado !== 'preparado').length + (E.intereses || []).filter((i) => i.inversor === x.id).length;
    return { id: x.id, nombre: x.nombre, tipo: x.tipo, demo: !!x.demo, n: ords.length, v: {
      frecuencia: ords.length / meses,
      importeMedio: Math.log10(1 + media),
      dispersion: media ? desv / media : 0,
      ticketPatrimonio: x.patrimonio ? Math.min(2, Math.max(0, ...imp) * 100 / x.patrimonio) : 0,
      revocaciones: ords.length ? ords.filter((o) => o.estado === 'revocada').length / ords.length : 0,
      nocturnas: horas.length ? horas.filter((hh) => hh < 6).length / horas.length : 0,
      horaSen: ang.length ? ang.reduce((a, b) => a + Math.sin(b), 0) / ang.length : 0,
      horaCos: ang.length ? ang.reduce((a, b) => a + Math.cos(b), 0) / ang.length : 0,
      tramos: new Set(pos.map((p) => p.tramo)).size,
      riesgoMedio: pesoP ? pos.reduce((a, p) => a + p.importe * (soc.tra.get(p.tramo)?.riesgo || 0), 0) / pesoP : 0,
      eurc: ords.length ? ords.filter((o) => o.metodo === 'eurc').length / ords.length : 0,
      rafaga, secundario, compromisos: comp, agente: Math.log10(1 + (llamadasAg[x.id] || 0))
    } };
  });
}

/** entrena el autoencoder sobre los rasgos estandarizados, puntúa y segmenta. No toca a nadie: deja el resultado y un asiento. */
export function analizar(soc, actor, { epocas = 500, latente = 3, k = null, semilla = 20261202 } = {}) {
  const S = espacio(soc);
  const filas = rasgos(soc);
  if (filas.length < 8) fallo(409, 'Hacen falta al menos 8 inversores para analizar');
  const claves = RASGOS.map(([c]) => c), d = claves.length;
  const mu = claves.map((c) => filas.reduce((s, f) => s + f.v[c], 0) / filas.length);
  const sd = claves.map((c, j) => Math.sqrt(filas.reduce((s, f) => s + (f.v[c] - mu[j]) ** 2, 0) / filas.length) || 1);
  const Z = filas.map((f) => claves.map((c, j) => Math.max(-4, Math.min(4, (f.v[c] - mu[j]) / sd[j]))));
  const t0 = Date.now();
  const red = new Autoencoder([d, 10, latente, 10, d], { semilla });
  const historia = red.entrenar(Z, { epocas: Math.max(50, Math.min(3000, +epocas || 500)), lr: 0.01, lote: 16, recorte: 0.1 });
  const errs = Z.map((z) => red.errores(z));
  const punt = errs.map((e) => e.medio);
  const ord = punt.slice().sort((a, b) => a - b), q = (p) => ord[Math.min(ord.length - 1, Math.floor(p * (ord.length - 1)))];
  const mediana = q(0.5), mad = q(0.5) === 0 ? 0 : (() => { const dv = punt.map((v) => Math.abs(v - mediana)).sort((a, b) => a - b); return dv[Math.floor(dv.length / 2)]; })();
  const umbral = Math.max(q(0.95), mediana + 3 * 1.4826 * mad);
  const L = Z.map((z) => red.codificar(z));
  // k: el que da mejor silueta entre 3 y 6 (o el que pida la dirección)
  let mejor = null;
  for (const kk of k ? [Math.max(2, Math.min(8, +k))] : [3, 4, 5, 6]) { const km = kmedias(L, kk, { semilla: 7 }); const s = silueta(L, km.asignacion); if (!mejor || s > mejor.s + 0.02) mejor = { ...km, s }; }
  const P2 = pca2(L);
  const segmentos = Array.from({ length: mejor.k }, (_, j) => {
    const idx = filas.map((_, i) => i).filter((i) => mejor.asignacion[i] === j);
    const zc = claves.map((_, c) => idx.reduce((s, i) => s + Z[i][c], 0) / Math.max(1, idx.length));
    const top = claves.map((c, i) => [c, zc[i]]).filter(([c]) => !c.startsWith('hora')).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const etiqueta = top.find(([c, v]) => Math.abs(v) >= 0.35 && NOMBRES_SEG[c + (v > 0 ? '+' : '-')]);
    return { id: j, nombre: etiqueta ? NOMBRES_SEG[etiqueta[0] + (etiqueta[1] > 0 ? '+' : '-')] : 'Perfil medio', miembros: idx.length,
      rasgos: top.slice(0, 3).map(([c, v]) => ({ rasgo: c, nombre: RASGOS.find((r) => r[0] === c)[1], z: +v.toFixed(2) })),
      anomalos: idx.filter((i) => punt[i] > umbral).length };
  });
  // nombres repetidos: se numeran
  const vistos = {}; for (const s of segmentos) { vistos[s.nombre] = (vistos[s.nombre] || 0) + 1; if (vistos[s.nombre] > 1) s.nombre += ` (${vistos[s.nombre]})`; }
  const abiertas = new Set(soc.E.alertas.filter((a) => a.tipo === 'comportamiento' && a.estado === 'abierta').map((a) => a.inversor));
  const inversores = filas.map((f, i) => {
    const contrib = errs[i].porRasgo.map((e, j) => ({ rasgo: claves[j], nombre: RASGOS[j][1], error: e, z: +Z[i][j].toFixed(2), valor: +f.v[claves[j]].toFixed(4) })).sort((a, b) => b.error - a.error);
    return { id: f.id, nombre: f.nombre, tipo: f.tipo, ordenes: f.n, segmento: mejor.asignacion[i], puntuacion: +punt[i].toFixed(5), relativa: +(punt[i] / umbral).toFixed(3),
      anomalo: punt[i] > umbral, severidad: punt[i] > 2 * umbral ? 'alta' : 'media', alertaAbierta: abiertas.has(f.id),
      xy: P2[i].map((v) => +v.toFixed(4)), latente: L[i].map((v) => +v.toFixed(4)), explicacion: contrib.slice(0, 3) };
  });
  const id = `CMP-AN-${String(++S.contador).padStart(4, '0')}`;
  const huellaDatos = sha256(canon(Z.map((z) => z.map((v) => +v.toFixed(6)))));
  const res = { id, ts: ahora(), por: actor.nombre, ms: Date.now() - t0, arquitectura: red.tam, parametros: red.parametros(), epocas: historia.at(-1)[0] + 1, perdida: +historia.at(-1)[1].toFixed(5),
    historia: historia.map(([e, v]) => [e, +v.toFixed(5)]), umbral: +umbral.toFixed(5), mediana: +mediana.toFixed(5), k: mejor.k, silueta: +mejor.s.toFixed(3),
    huellaModelo: red.huella(), huellaDatos, rasgos: RASGOS.map(([c, n], j) => ({ rasgo: c, nombre: n, media: +mu[j].toFixed(4), desviacion: +sd[j].toFixed(4) })),
    segmentos, inversores, anomalos: inversores.filter((x) => x.anomalo).length,
    evidencia: 'simulado', fuente: 'órdenes, posiciones, secundario, compromisos y llamadas de agentes del libro de space.med',
    nota: 'Ayuda para priorizar revisiones de Cumplimiento; no decide nada sobre nadie (RGPD art. 22, Ley 10/2010: validar).' };
  S.ultimo = res;
  S.historial.push({ id, ts: res.ts, por: res.por, n: filas.length, perdida: res.perdida, umbral: res.umbral, k: res.k, silueta: res.silueta, anomalos: res.anomalos, huellaModelo: res.huellaModelo });
  if (S.historial.length > 50) S.historial = S.historial.slice(-50);
  soc.libro.anotar('comportamiento.analisis', { actor, objeto: id, datos: { inversores: filas.length, rasgos: d, arquitectura: red.tam.join('-'), epocas: res.epocas, perdida: res.perdida, umbral: res.umbral, k: res.k, silueta: res.silueta, anomalos: res.anomalos, huellaModelo: res.huellaModelo.slice(0, 32), huellaDatos: huellaDatos.slice(0, 32) } });
  soc.guardar();
  return res;
}

export function ultimo(soc) { const S = espacio(soc); return { ultimo: S.ultimo, historial: S.historial.slice().reverse() }; }

/** la dirección decide qué anomalías van a Cumplimiento (cada una, alerta + asiento) */
export function enviarAlertas(soc, actor, { inversores = [], nota = '' } = {}) {
  const S = espacio(soc); const r = S.ultimo; if (!r) fallo(409, 'Ejecuta antes un análisis');
  if (!Array.isArray(inversores) || !inversores.length) fallo(400, 'Elige al menos un inversor');
  const creadas = [];
  for (const id of inversores) {
    const x = r.inversores.find((y) => y.id === id); if (!x) fallo(404, `Inversor ${id} no está en el análisis`);
    if (!x.anomalo) fallo(409, `${x.nombre} no supera el umbral de anomalía`);
    if (soc.E.alertas.some((a) => a.tipo === 'comportamiento' && a.estado === 'abierta' && a.inversor === id)) continue;
    const texto = `Comportamiento atípico (autoencoder, ${r.id}): puntuación ${x.relativa.toFixed(2)}× el umbral. Rasgos: ${x.explicacion.map((e) => `${e.nombre} (${e.z > 0 ? '+' : ''}${e.z} σ)`).join('; ')}.${nota ? ' ' + nota : ''}`;
    const a = soc.nuevaAlerta('comportamiento', x.severidad, id, texto.slice(0, 600), { analisis: r.id, puntuacion: x.puntuacion, enviadaPor: actor.nombre });
    x.alertaAbierta = true; creadas.push(a);
  }
  soc.libro.anotar('comportamiento.alertas', { actor, objeto: r.id, datos: { enviadas: creadas.map((a) => a.id), inversores } });
  soc.guardar();
  return { creadas };
}
