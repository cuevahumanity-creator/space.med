// Agentes del cliente · TOKENS PERSONALES para conectar un agente («dot») por MCP.
// El inversor crea y revoca sus tokens; la dirección ve todos y puede revocarlos. Del secreto solo se guarda su huella SHA-256:
// se enseña UNA vez al crearlo. Alcances: «lectura» (cartera, oportunidades, novedades, simulaciones, avisos) y «propuestas»
// (proponer modelos a Labs, dejar solicitudes de interés que el inversor confirma, crear avisos).
// Regla CUEVA: un agente nunca mueve dinero ni firma. Propone; la persona confirma en la app.
import crypto from 'node:crypto';
import { fallo, ahora, sha256, DIA } from '../util.mjs';

export const ALCANCES = {
  lectura: 'Leer tu cartera, oportunidades y novedades (con acceso anticipado), simular y consultar tus avisos',
  propuestas: 'Proponer modelos a Labs (los aprueba la dirección), dejar solicitudes de interés que confirmas tú en la app y crear avisos'
};
export const MAX_TOKENS = 5;
export const PREFIJO = 'smk_';

/** espacio de la sesión C en el estado de la sociedad (migración: solo añade) */
export function espacio(soc) {
  const A = (soc.E.agentes ||= {});
  A.tokens ||= []; A.solicitudes ||= []; A.avisos ||= []; A.novedades ||= [];
  A.contadores ||= {};
  for (const k of ['tok', 'sol', 'avi', 'nov']) A.contadores[k] ||= 0;
  return A;
}
const sig = (A, k, pre, n = 4) => `${pre}-${String(++A.contadores[k]).padStart(n, '0')}`;
export const siguiente = sig;

const vivo = (t) => t.estado === 'activo' && (!t.caduca || Date.parse(t.caduca) > Date.now());
export const tokenVivo = vivo;
export const publico = (t) => ({ id: t.id, inversor: t.inversor, nombre: t.nombre, alcances: t.alcances, prefijo: t.prefijo, creado: t.creado, caduca: t.caduca,
  ultimoUso: t.ultimoUso || null, usos: t.usos || 0, estado: vivo(t) ? 'activo' : t.estado === 'activo' ? 'caducado' : t.estado, revocado: t.revocado || null, revocadoPor: t.revocadoPor || null });

export function tokensDe(soc, invId) { return espacio(soc).tokens.filter((t) => t.inversor === invId).slice().reverse().map(publico); }
export function tieneAgente(soc, invId) { return espacio(soc).tokens.some((t) => t.inversor === invId && vivo(t)); }

export function crearToken(soc, invId, { nombre = 'Mi agente', alcances = ['lectura'], caducaDias = 90 } = {}) {
  const A = espacio(soc), x = soc.inv.get(invId); if (!x) fallo(404, 'Inversor no encontrado');
  if (x.kyc?.estado !== 'verificado') fallo(403, 'Necesitas el KYC verificado para conectar un agente');
  alcances = [...new Set([].concat(alcances || []))];
  if (!alcances.length || alcances.some((a) => !ALCANCES[a])) fallo(400, 'Alcances válidos: lectura, propuestas');
  if (alcances.includes('propuestas') && !alcances.includes('lectura')) alcances.unshift('lectura');
  const dias = Math.round(Number(caducaDias));
  if (!(dias >= 1 && dias <= 365)) fallo(400, 'La caducidad va de 1 a 365 días');
  if (A.tokens.filter((t) => t.inversor === invId && vivo(t)).length >= MAX_TOKENS) fallo(409, `Como mucho ${MAX_TOKENS} agentes activos: revoca alguno antes`);
  const secreto = PREFIJO + crypto.randomBytes(24).toString('base64url');
  const t = { id: sig(A, 'tok', 'AGT'), inversor: invId, nombre: String(nombre).trim().slice(0, 60) || 'Mi agente', alcances, huella: sha256(secreto), prefijo: secreto.slice(0, 10),
    creado: ahora(), caduca: new Date(Date.now() + dias * DIA).toISOString(), estado: 'activo', usos: 0 };
  A.tokens.push(t);
  soc.libro.anotar('agente.token-creado', { actor: { id: invId, rol: 'inversor', nombre: x.nombre }, objeto: t.id, datos: { nombre: t.nombre, alcances, caduca: t.caduca, prefijo: t.prefijo, huella: t.huella.slice(0, 16) } });
  soc.guardar();
  return { ...publico(t), token: secreto, aviso: 'Guarda este token ahora: no se vuelve a mostrar. Quien lo tenga puede leer tu cartera y hacer propuestas, nunca mover dinero ni firmar.' };
}

export function revocarToken(soc, actor, id, { invId = null, motivo = '' } = {}) {
  const t = espacio(soc).tokens.find((y) => y.id === id && (!invId || y.inversor === invId)); if (!t) fallo(404, 'Agente no encontrado');
  if (t.estado !== 'activo') fallo(409, 'El agente ya estaba revocado');
  t.estado = 'revocado'; t.revocado = ahora(); t.revocadoPor = actor.rol === 'inversor' ? 'inversor' : actor.nombre;
  soc.libro.anotar('agente.token-revocado', { actor, objeto: id, datos: { inversor: t.inversor, motivo: String(motivo).slice(0, 200) || undefined } });
  if (actor.rol !== 'inversor') soc.notificar([t.inversor], { tipo: 'agente', titulo: 'Agente desconectado', texto: `La dirección ha revocado el acceso de «${t.nombre}»${motivo ? ': ' + motivo : ''}.`, enlace: '#/perfil' });
  soc.guardar();
  return publico(t);
}

/** Authorization: Bearer smk_… → token vivo (o error 401) */
export function autenticar(soc, cabecera) {
  const m = /^Bearer\s+(\S+)$/i.exec(cabecera || '');
  if (!m || !m[1].startsWith(PREFIJO)) fallo(401, 'Falta el token personal (Authorization: Bearer smk_…)');
  const h = sha256(m[1]);
  const t = espacio(soc).tokens.find((y) => y.huella.length === h.length && crypto.timingSafeEqual(Buffer.from(y.huella), Buffer.from(h)));
  if (!t) fallo(401, 'Token no válido');
  if (t.estado !== 'activo') fallo(401, 'Token revocado');
  if (!vivo(t)) fallo(401, 'Token caducado');
  const x = soc.inv.get(t.inversor); if (!x) fallo(401, 'Inversor no encontrado');
  return { t, x };
}

// límite de ritmo por token (en memoria): 120 llamadas por minuto
const ritmo = new Map();
export function controlarRitmo(id, max = 120) {
  const ahoraMs = Date.now(), l = (ritmo.get(id) || []).filter((x) => ahoraMs - x < 60000);
  if (l.length >= max) fallo(429, 'Demasiadas llamadas: espera un minuto');
  l.push(ahoraMs); ritmo.set(id, l);
}

export function marcarUso(soc, t) { t.usos = (t.usos || 0) + 1; t.ultimoUso = ahora(); soc.guardar(); }

/** vista de la dirección: todos los agentes con su inversor y su actividad */
export function agentesStaff(soc) {
  const A = espacio(soc);
  const llamadas = soc.libro.asientos.filter((a) => a.tipo === 'agente.herramienta').slice(-400);
  const porHerr = {}; for (const a of llamadas) porHerr[a.datos.herramienta] = (porHerr[a.datos.herramienta] || 0) + 1;
  return {
    tokens: A.tokens.slice().reverse().map((t) => ({ ...publico(t), nombreInversor: soc.inv.get(t.inversor)?.nombre })),
    resumen: { activos: A.tokens.filter(vivo).length, total: A.tokens.length, inversores: new Set(A.tokens.filter(vivo).map((t) => t.inversor)).size,
      solicitudesPendientes: A.solicitudes.filter((s) => s.estado === 'pendiente').length, llamadas: llamadas.length, porHerramienta: porHerr },
    llamadas: llamadas.slice(-60).reverse().map((a) => ({ n: a.n, ts: a.ts, token: a.objeto, actor: a.actor?.nombre, herramienta: a.datos.herramienta, ok: a.datos.ok, error: a.datos.error, hash: a.hash })),
    solicitudes: A.solicitudes.slice().reverse().slice(0, 60).map((s) => ({ ...s, nombreInversor: soc.inv.get(s.inversor)?.nombre }))
  };
}
