// Verificación EN EL DISPOSITIVO de un asiento del libro de space.med, sin fiarse del servidor:
//  1) recalcula el hash del asiento (SHA-256 del JSON canónico), 2) comprueba la firma Ed25519 con la clave pública
//  de la sociedad y 3) recorre la prueba de Merkle hasta la raíz del sello. Usa WebCrypto (Ed25519 si el navegador lo trae).
const enc = new TextEncoder();
export function canon(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
}
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const deHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
const sha = async (bytes) => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));

export async function verificarAsiento(asiento, { camino, raiz, clavePem } = {}) {
  const pasos = [];
  const { hash, firma, ...cuerpo } = asiento;
  const h = hex(await sha(enc.encode(canon(cuerpo))));
  pasos.push({ id: 'hash', ok: h === hash, texto: h === hash ? 'El contenido coincide con su huella SHA-256' : 'El contenido NO coincide con su huella' });
  if (clavePem) {
    try {
      const der = Uint8Array.from(atob(clavePem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
      const k = await crypto.subtle.importKey('spki', der, { name: 'Ed25519' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'Ed25519' }, k, Uint8Array.from(atob(firma), (c) => c.charCodeAt(0)), deHex(hash));
      pasos.push({ id: 'firma', ok, texto: ok ? 'Firma Ed25519 de space.med válida' : 'Firma Ed25519 NO válida' });
    } catch { pasos.push({ id: 'firma', ok: null, texto: 'Este navegador no trae Ed25519 en WebCrypto: la firma se comprueba en el servidor' }); }
  }
  if (camino && raiz) {
    let x = deHex(hash);
    for (const p of camino) { const o = deHex(p.h); const t = new Uint8Array(64); if (p.lado === 'i') { t.set(o); t.set(x, 32); } else { t.set(x); t.set(o, 32); } x = await sha(t); }
    const ok = hex(x) === raiz;
    pasos.push({ id: 'merkle', ok, texto: ok ? `Incluido en el sello: ${camino.length} pasos hasta la raíz de Merkle` : 'La prueba de Merkle NO llega a la raíz del sello' });
  }
  return { ok: pasos.every((p) => p.ok !== false), pasos };
}
