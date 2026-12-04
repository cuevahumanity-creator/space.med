// Geohash (base 32) para la «cadena de bloques espacial» del laboratorio: cada terreno queda indexado por su celda.
// Sin dependencias. Precisión 8 ≈ celda de 38 × 19 m; precisión 6 ≈ 1,2 × 0,6 km (agrupación del mapa).
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function codificar(lat, lon, precision = 8) {
  let laMin = -90, laMax = 90, loMin = -180, loMax = 180, bit = 0, ch = 0, par = true, out = '';
  while (out.length < precision) {
    if (par) { const m = (loMin + loMax) / 2; if (lon >= m) { ch = (ch << 1) | 1; loMin = m; } else { ch <<= 1; loMax = m; } }
    else { const m = (laMin + laMax) / 2; if (lat >= m) { ch = (ch << 1) | 1; laMin = m; } else { ch <<= 1; laMax = m; } }
    par = !par;
    if (++bit === 5) { out += B32[ch]; bit = 0; ch = 0; }
  }
  return out;
}

/** caja de la celda: { lat, lon (centro), laMin, laMax, loMin, loMax } */
export function decodificar(gh) {
  let laMin = -90, laMax = 90, loMin = -180, loMax = 180, par = true;
  for (const c of String(gh).toLowerCase()) {
    const v = B32.indexOf(c); if (v < 0) throw new Error('Geohash no válido: ' + gh);
    for (let b = 4; b >= 0; b--) {
      const bitv = (v >> b) & 1;
      if (par) { const m = (loMin + loMax) / 2; if (bitv) loMin = m; else loMax = m; }
      else { const m = (laMin + laMax) / 2; if (bitv) laMin = m; else laMax = m; }
      par = !par;
    }
  }
  return { lat: (laMin + laMax) / 2, lon: (loMin + loMax) / 2, laMin, laMax, loMin, loMax };
}

/** las 8 celdas vecinas (mismo tamaño) */
export function vecinos(gh) {
  const c = decodificar(gh), dLa = c.laMax - c.laMin, dLo = c.loMax - c.loMin, out = [];
  for (const a of [-1, 0, 1]) for (const o of [-1, 0, 1]) if (a || o) out.push(codificar(c.lat + a * dLa, c.lon + o * dLo, gh.length));
  return out;
}

/** distancia en metros (haversine) */
export function distancia(a, b) {
  const R = 6371008.8, r = Math.PI / 180;
  const dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
