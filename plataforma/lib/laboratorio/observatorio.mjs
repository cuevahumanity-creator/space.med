// OBSERVATORIO DEL NOTARIADO (Nora, 0.8 · 3-dic-2026). Decisión del usuario: el Portal Estadístico del Notariado es la
// referencia de lo ESCRITURADO; un agente lo tiene leído y actualizado para ver tendencias (precio, compraventas, importe,
// hipotecas cuando haya acceso) y cruzarlo con la OFERTA de los portales. El Ministerio de Vivienda NO se usa (decisión del
// usuario: no da datos de mercado fiables).
// Cada lectura es una foto con su fecha de consulta: la tendencia sale de comparar fotos sucesivas del mismo filtro.
import { ZONAS } from './simulador.mjs';

export const FUENTE_NOTARIADO = 'Portal Estadístico del Notariado (penotariado.com), mapa público: últimos 12 meses disponibles';
export const CADUCIDAD_DIAS = 31;
// municipio (INE) de las zonas base del programa OADAC; las zonas desplegadas llevan su propio código
const INE_ZONA = { palma: '07040', badia: '07031', llucmajor: '07031', marratxi: '07036', campos: '07013', santanyi: '07057' };
export const ineDeZona = (z) => z?.ine || INE_ZONA[z?.id] || (/^m-(\d{5})/.exec(z?.id || '')?.[1] ?? null);
const clave = (d) => [d.ambito || 'MN', d.codigo, d.finca || 'todas', d.construccion || 'todas'].join(':');

/** registra una lectura: { codigo (INE o CP), nombre, ambito 'MN'|'CP', finca 'casas'|'pisos'|'todas', construccion 'nueva'|'usada'|'todas',
 *  precioM2, compraventas, importeMedio, superficieMedia, hipotecas?, periodo, consulta (fecha), url } */
export function registrarLectura(lab, d, persona) {
  const codigo = String(d.codigo || '').trim(), precioM2 = Math.round(+d.precioM2);
  if (!/^\d{5}$/.test(codigo)) throw Object.assign(new Error('Código INE o postal de 5 cifras'), { estado: 400 });
  if (!(precioM2 >= 100 && precioM2 <= 30000)) throw Object.assign(new Error('Precio medio entre 100 y 30.000 €/m²'), { estado: 400 });
  const L = {
    ambito: d.ambito === 'CP' ? 'CP' : 'MN', codigo, nombre: String(d.nombre || codigo).slice(0, 80), finca: d.finca || 'todas', construccion: d.construccion || 'todas',
    precioM2, compraventas: d.compraventas != null ? Math.round(+d.compraventas) : null, importeMedio: d.importeMedio != null ? Math.round(+d.importeMedio) : null,
    superficieMedia: d.superficieMedia != null ? Math.round(+d.superficieMedia) : null, hipotecas: d.hipotecas ?? null,
    periodo: String(d.periodo || 'últimos 12 meses disponibles').slice(0, 60), consulta: String(d.consulta || new Date().toISOString().slice(0, 10)).slice(0, 10),
    fuente: FUENTE_NOTARIADO, url: d.url || 'https://penotariado.com/inmobiliario/buscador-precio-vivienda', por: persona.nombre, ts: new Date().toISOString()
  };
  const k = clave(L), serie = ((lab.E.notariado ??= {})[k] ??= []);
  if (serie.some((x) => x.consulta === L.consulta && x.precioM2 === L.precioM2 && x.compraventas === L.compraventas)) return { lectura: serie.at(-1), repetida: true, tendencia: tendencia(serie) };
  serie.push(L);
  lab.anotar('notariado.lectura', { actor: persona, objeto: k, datos: { ...L } });
  const t = tendencia(serie);
  lab.actividad('nora', `Notariado · ${L.nombre} (${L.finca}, ${L.construccion}): ${L.precioM2.toLocaleString('es-ES')} €/m² escriturado, ${L.compraventas ?? '—'} compraventas en ${L.periodo}${t ? ` · desde la lectura anterior: precio ${pc(t.precio)}, compraventas ${pc(t.compraventas)}` : ' · primera lectura: la tendencia saldrá de la próxima'}.`, { a: 'mar', tipo: 'mercado' });
  return { lectura: L, tendencia: t };
}
const pc = (x) => (x == null ? '—' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1).replace('.', ',')} %`);

/** variación entre las dos últimas fotos del mismo filtro */
export function tendencia(serie) {
  if (!serie || serie.length < 2) return null;
  const a = serie.at(-2), b = serie.at(-1), v = (x, y) => (x > 0 && y != null ? y / x - 1 : null);
  return { desde: a.consulta, hasta: b.consulta, precio: v(a.precioM2, b.precioM2), compraventas: v(a.compraventas, b.compraventas), importe: v(a.importeMedio, b.importeMedio) };
}

/** lo que sabe Nora de una zona: la lectura más útil (casas nuevas > casas > todas), su tendencia y el cruce con la oferta */
export function observatorioDe(lab, zonaId) {
  const z = ZONAS.find((x) => x.id === zonaId), ine = ineDeZona(z); if (!ine) return null;
  const S = lab.E.notariado || {}, pref = [['casas', 'nueva'], ['casas', 'todas'], ['todas', 'todas']];
  for (const [f, c] of pref) {
    const serie = S[`MN:${ine}:${f}:${c}`]; if (!serie?.length) continue;
    const L = serie.at(-1), dias = Math.round((Date.now() - Date.parse(L.consulta)) / 864e5);
    const t = tendencia(serie), brecha = z?.ventaM2 ? z.ventaM2 / L.precioM2 - 1 : null, estrecho = L.compraventas != null && L.compraventas < 10;
    // ALARMA de Nora: la oferta se despega de lo escriturado (posible burbuja) o el mercado se enfría (menos firmas y precio a la baja)
    const alertas = [];
    if (brecha != null && brecha > 0.35 && !estrecho) alertas.push(`la oferta (${Math.round(z.ventaM2)} €/m²) está un ${Math.round(brecha * 100)} % por encima de lo escriturado ante notario (${L.precioM2} €/m²): posible sobreprecio o burbuja`);
    if (t?.compraventas != null && t.compraventas < -0.2 && (t.precio ?? 0) < 0) alertas.push(`enfriamiento: compraventas ${Math.round(t.compraventas * 100)} % y precio escriturado ${Math.round((t.precio || 0) * 100)} % desde ${t.desde}`);
    return { ine, filtro: `${f} · ${c}`, lectura: L, tendencia: t, caducada: dias > CADUCIDAD_DIAS, dias, brechaVenta: brecha, mercadoEstrecho: estrecho, alertas };
  }
  return { ine, sinDatos: true };
}

/** resumen para la interfaz: todas las series con su última foto y su tendencia, y qué zonas piden actualización */
export function resumenObservatorio(lab) {
  const series = Object.entries(lab.E.notariado || {}).map(([k, s]) => ({ clave: k, ultima: s.at(-1), lecturas: s.length, tendencia: tendencia(s) }));
  const zonas = ZONAS.map((z) => ({ zona: z.id, nombre: z.nombre, ...(observatorioDe(lab, z.id) || {}) }));
  return { fuente: FUENTE_NOTARIADO, caducidadDias: CADUCIDAD_DIAS, series, zonas, pendientes: zonas.filter((z) => z.sinDatos || z.caducada).map((z) => z.zona) };
}
