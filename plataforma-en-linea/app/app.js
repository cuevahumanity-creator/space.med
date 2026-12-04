// space.med · app del inversor (PWA).
import { MODO, EN_MARCO, montarMarco, irAVista, ICO } from '/space.med/plataforma-en-linea/app/vista.js'; // primero: decide la vista (móvil en marco / escritorio)
// Rutas por #hash. Datos de /space.med/plataforma-en-linea/api/yo/* y /space.med/plataforma-en-linea/api/promociones; lo vivo llega por SSE.
import { api, h, esc, $, $$, eur, eurK, pct, num, fecha, fechaHora, hora, rel, corto, iniciales, icon, faseColor, FASE_NOMBRE, nombreEstado, ordenDe, faseDeEstado,
  tramoColor, ev, riesgo, toast, enVivo, aplicarTema, donut, anillo, casaIso, relojes } from '/space.med/plataforma-en-linea/comun/sm.js';
import { crudo } from '/space.med/plataforma-en-linea/comun/sm.js';
import { verificarAsiento } from '/space.med/plataforma-en-linea/comun/verifica.js';
import { vLabs } from '/space.med/plataforma-en-linea/app/labs.js';
import { vOp, seccionReales } from '/space.med/plataforma-en-linea/app/operaciones.js';
import { cascada } from '/space.med/plataforma-en-linea/comun/finanzas.mjs';
import { deslizador, enlazarDeslizadores, pctTir } from '/space.med/plataforma-en-linea/comun/visual.js';
import { nuevaClave, direccionDeClave, firmarMensaje } from '/space.med/plataforma-en-linea/comun/cripto/eth.mjs';
import { iniciarSesion, vigilarSesion, hojaCambiarInversor, salir, vEntrar } from '/space.med/plataforma-en-linea/app/acceso.js';
import { vInicio as vInicioNuevo, vCuenta } from '/space.med/plataforma-en-linea/app/inicio.js';
import { vInvertir, vRendimientos, vLanzamientos, vMercado } from '/space.med/plataforma-en-linea/app/invertir.js';
import { vHuchas } from '/space.med/plataforma-en-linea/app/huchas.js';
import { vAnalitica, vAlertas, vFavoritos, vNovedades, vAgentes, vContratos, vMas } from '/space.med/plataforma-en-linea/app/analitica.js';
import { ico } from '/space.med/plataforma-en-linea/app/graficos.js';

const VIVA = (p) => p.estado === 'viva' || p.estado === 'reflexion';
const S = { yo: null, perfil: null, cartera: null, promos: null, vivo: [], ruta: 'inicio' };
const V = $('#v');

// ———————————————————————————— sesión: ver /space.med/plataforma-en-linea/app/acceso.js (SIWE, desarrollo, cambio de inversor) ————————————————————————————
async function cargar() {
  [S.perfil, S.cartera, S.promos] = await Promise.all([api('/space.med/plataforma-en-linea/api/yo/perfil'), api('/space.med/plataforma-en-linea/api/yo/cartera'), api('/space.med/plataforma-en-linea/api/promociones').then((r) => r.promociones)]);
  $('#supN').textContent = S.perfil.alias || S.perfil.nombre.split(' ')[0];
  $('#supEti').textContent = 'space.med · inversor';
  const b = $('#avBtn'); b.textContent = iniciales(S.perfil.nombre); b.style.background = `var(--${S.perfil.color === 'violet' ? 'violet' : S.perfil.color || 'acc'})`;
  pintarPie();
}
function pintarPie() {
  const x = S.perfil; if (!x) return;
  $('#latPie').innerHTML = String(h`<div class="lat-usuario"><div class="av ${x.color}">${iniciales(x.nombre)}</div><div class="sp" style="min-width:0"><b>${x.nombre}</b><span class="dim">${x.tipo === 'minorista' ? 'no sofisticado' : x.tipo} · KYC ${x.kyc.estado}</span></div></div>
    <div class="lat-saldo"><span class="dim">Cuenta</span><b class="num">${eur(x.saldo || 0, 2)}</b></div>
    <div class="fila g6">${S.acceso?.dev ? h`<button class="btn sec peq sp" id="latCambiar" title="Desarrollo: sin contraseña">${ico('usuarios', 's')} Cambiar</button>` : ''}<button class="btn fant peq sp" id="latSalir">${icon('salir', 's')} Salir</button></div>
    <button class="btn sec peq bloque" id="latVista" title="Ver la app como en un teléfono (?vista=movil)">${crudoIco(ICO.movil)} Vista móvil</button>`);
  $('#latVista').onclick = () => irAVista('movil');
  $('#latCambiar')?.addEventListener('click', () => hojaCambiarInversor({ hoja, S }));
  $('#latSalir').onclick = () => salir();
}
$('#avBtn').onclick = () => (location.hash = '#/perfil');
$('#walletBtn').onclick = () => (location.hash = '#/billetera');
// conmutador de vista en la cabecera: en escritorio pasa a móvil; dentro del teléfono vuelve a escritorio
const crudoIco = (s) => crudo(s);
{ const b = $('#vistaBtn'); if (b) { b.innerHTML = EN_MARCO ? `${ICO.escritorio}<span>Escritorio</span>` : `${ICO.movil}<span>Vista móvil</span>`; b.title = EN_MARCO ? 'Volver a la vista de escritorio' : 'Ver la app como en un teléfono'; b.onclick = () => irAVista(EN_MARCO ? 'escritorio' : 'movil'); } }
$('#campana').onclick = () => abrirAvisos();

// ———————————————————————————— enrutado ————————————————————————————
const ctx = () => ({ S, V, pinta, hoja, cargar, navegar, VIVA, semillaVivo, lineaVivo, invertirEn, firmarOrden });
const RUTAS = { inicio: () => vInicioNuevo(ctx()), cuenta: (a) => vCuenta(ctx(), a), invertir: () => vInvertir(ctx()), rendimientos: (a) => vRendimientos(ctx(), a), lanzamientos: () => vLanzamientos(ctx()),
  mercado: (a) => vMercado(ctx(), a), huchas: (a) => vHuchas(ctx(), a), analitica: () => vAnalitica(ctx()), alertas: () => vAlertas(ctx()), favoritos: () => vFavoritos(ctx()),
  novedades: () => vNovedades(ctx()), agentes: () => vAgentes(ctx()), contratos: () => vContratos(ctx()), mas: () => vMas(ctx()), entrar: () => vEntrar(ctx()),
  explorar: vExplorar, promo: vPromo, cartera: vCartera, posicion: vPosicion, billetera: vBilletera, perfil: vPerfil, test: vTest, labs: (a) => vLabs(a || '', { S, pinta, hoja, cargar }), op: (a) => vOp(a, { S, pinta, hoja, cargar }) };
const TITULOS = { inicio: 'Inicio', cuenta: 'Cuenta', invertir: 'Invertir', rendimientos: 'Rendimientos', lanzamientos: 'Lanzamientos', mercado: 'Mercado', huchas: 'Huchas', analitica: 'Analítica', alertas: 'Alertas', favoritos: 'Favoritos',
  novedades: 'Novedades', agentes: 'Mi agente', contratos: 'Contratos', mas: 'Más', explorar: 'Promociones', promo: 'Promoción', cartera: 'Cartera', posicion: 'Posición', billetera: 'Billetera', perfil: 'Perfil y seguridad', test: 'Prueba de conocimientos', labs: 'Labs', op: 'Operación real', entrar: 'Entrar' };
// pestaña inferior (móvil) y entrada de la barra lateral (escritorio) que se iluminan en cada ruta
const TAB = { promo: 'invertir', op: 'invertir', explorar: 'invertir', rendimientos: 'invertir', lanzamientos: 'invertir', labs: 'invertir', huchas: 'mas', posicion: 'cartera', test: 'mas', billetera: 'mas', perfil: 'mas',
  cuenta: 'mas', analitica: 'mas', alertas: 'mas', favoritos: 'mas', novedades: 'mas', agentes: 'mas', contratos: 'mas' };
const LAT = { promo: 'explorar', op: 'explorar', posicion: 'cartera', test: 'perfil', billetera: 'perfil', invertir: 'rendimientos', mas: 'perfil' };
const ANCHAS = new Set(['inicio', 'cuenta', 'rendimientos', 'lanzamientos', 'mercado', 'huchas', 'analitica', 'novedades', 'invertir']);
let turno = 0;
async function navegar() {
  const [r, ...resto] = (location.hash.slice(2) || 'inicio').split('/');
  const ruta = RUTAS[r] ? r : 'inicio';
  if (!S.yo && ruta !== 'entrar') { location.hash = '#/entrar'; return; }
  S.ruta = ruta; const mio = ++turno;
  $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.t === (TAB[ruta] || ruta)));
  $$('#latNav a').forEach((a) => a.classList.toggle('on', a.dataset.t === (LAT[ruta] || ruta)));
  $('#supTitulo').textContent = TITULOS[ruta] || '';
  document.title = `${TITULOS[ruta] || 'space.med'} · space.med`;
  document.body.classList.toggle('sin-sesion', ruta === 'entrar');
  V.classList.toggle('ancha', ANCHAS.has(ruta));
  V.onclick = null; // cada vista pone el suyo; así no se queda el de la vista anterior
  try { await RUTAS[ruta](decodeURIComponent(resto.join('/'))); } catch (e) { console.error(e); if (mio === turno) V.innerHTML = String(h`<div class="card vacio">${icon('alerta')} ${e.message}</div>`); }
  if (!S.sinScroll) (V.scrollTo ? V.scrollTo(0, 0) : null), window.scrollTo(0, 0);
  S.sinScroll = false;
  relojes();
}
window.addEventListener('hashchange', navegar);
const pinta = (x) => { V.innerHTML = String(x); };
V.addEventListener('click', (e) => { const a = e.target.closest('[data-ir]'); if (a && !e.target.closest('button:not([data-ir]),input,select,label,a[href]:not([data-ir])')) location.hash = a.dataset.ir; });
V.addEventListener('click', (e) => { const b = e.target.closest('[data-invertir]'); if (!b) return; const [promo, tramo] = b.dataset.invertir.split('|'); invertirEn(promo, tramo); });
/** abre la hoja de inversión de un tramo concreto (desde Rendimientos o Inicio) con el circuito de siempre */
async function invertirEn(promoId, tramoId) {
  try { const p = await api(`/space.med/plataforma-en-linea/api/promociones/${promoId}?piezas=1`); S.sel = { promo: promoId, op: tramoId }; hojaInvertir(p); } catch (e) { toast(e.message, 'bad'); }
}
/** firma de una orden ya preparada (p. ej. la que propone una hucha y el inversor acepta) */
async function firmarOrden(o) {
  try { const p = await api(`/space.med/plataforma-en-linea/api/promociones/${o.promo}`); hojaFirmar(o, p); } catch (e) { toast(e.message, 'bad'); }
}

async function semillaVivo(ids) {
  try {
    const ds = await Promise.all(ids.slice(0, 3).map((id) => api(`/space.med/plataforma-en-linea/api/promociones/${id}?piezas=1`)));
    S.vivo = ds.flatMap((p) => p.listaPiezas.filter((x) => x.ts).map((x) => ({ id: x.id, promo: p.id, promoNombre: p.nombre, casa: x.casa, estado: x.estado, ts: x.ts }))).sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 12);
  } catch { S.vivo = []; }
}
const lineaVivo = (x) => h`<div class="vivo-it"><span class="pt" style="background:${faseColor(faseDeEstado(x.estado))}"></span><div><b>${x.promoNombre || x.promo}</b> · casa ${x.casa}<div class="dim" style="font-size:11.5px">${x.id} → ${nombreEstado(x.estado)}</div></div><span class="dim" style="font-size:11px" data-rel="${x.ts}">${rel(x.ts)}</span></div>`;

function tarjetaPromo(p) {
  const abiertos = p.tramos.filter((t) => t.estado === 'abierto');
  const rets = abiertos.map((t) => t.retorno.valor);
  return h`<div class="card pcard" data-ir="#/promo/${p.id}">
    <div class="lienzo">${casaIso({ ...p.casa, progreso: p.progreso, tam: 200 })}</div>
    <div class="fila sep"><h3>${p.nombre}</h3><span class="pill" style="color:${faseColor(p.fase)};background:color-mix(in srgb, ${faseColor(p.fase)} 16%, transparent)">${p.fase}</span></div>
    <div class="dim" style="font-size:12.5px;margin-top:-6px">${p.lugar} · ${p.casas} casas EDRO · clase ${p.casa.clase}</div>
    <div class="fila sep" style="font-size:12.5px"><span>${rets.length ? h`<b>${num(Math.min(...rets), 1)}–${num(Math.max(...rets), 1)} %</b> <span class="dim">objetivo/año</span>` : h`<span class="dim">completa</span>`}</span><span class="dim">${pct(p.pct)} captado</span></div>
    <div class="barra fina"><i style="width:${p.pct * 100}%"></i></div>
  </div>`;
}

// ———————————————————————————— EXPLORAR ————————————————————————————
async function vExplorar(filtro) {
  S.promos = (await api('/space.med/plataforma-en-linea/api/promociones')).promociones;
  const f = filtro || 'todas';
  const reales = f === 'todas' || f === 'reales' ? await seccionReales() : '';
  const FIL = { reales: () => false, todas: () => true, abiertas: (p) => p.tramos.some((t) => t.estado === 'abierto'), obra: (p) => ['C02', 'C03', 'C04', 'C05', 'C06', 'C07'].includes(p.fase), renta: (p) => p.modelo === 'renta' };
  pinta(h`<div><h1 style="font-size:26px">Explorar</h1><div class="dim">Promociones diseñadas, fabricadas y montadas con el modelo CUEVA.</div></div>
  <div class="chips">${[['todas', 'Todas'], ['reales', 'Reales'], ['abiertas', 'Abiertas'], ['obra', 'En obra'], ['renta', 'Renta']].map(([k, t]) => h`<a class="chip ${f === k ? 'on' : ''}" href="#/explorar/${k}">${t}</a>`)}</div>
  ${reales}
  ${f !== 'reales' ? h`<div class="sec-t"><h2>Demostración</h2><span class="pill">datos simulados</span></div><div class="pila">${S.promos.filter((p) => !p.real).filter(FIL[f] || FIL.todas).map(tarjetaPromo)}</div>` : ''}`);
}

// ———————————————————————————— PROMOCIÓN ————————————————————————————
async function vPromo(id) {
  const p = await api(`/space.med/plataforma-en-linea/api/promociones/${id}?piezas=1`);
  const porCasa = {}; for (const x of p.listaPiezas) (porCasa[x.casa] ||= []).push(x);
  const casaMuestra = porCasa[Math.ceil(p.casas / 2)];
  const opciones = [...(p.completa ? [{ id: 'completa', completa: true }] : []), ...p.tramos];
  S.sel = S.sel?.promo === id ? S.sel : { promo: id, op: p.completa ? 'completa' : p.tramos.find((t) => t.estado === 'abierto')?.id };
  const faseIdx = +p.fase.slice(1);
  const mine = S.cartera.posiciones.filter((x) => x.promo.id === id && x.estado !== 'amortizada');
  pinta(h`<a href="#/explorar" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Explorar</a>
  <div class="portada"><span class="pill" style="color:${faseColor(p.fase)};background:color-mix(in srgb, ${faseColor(p.fase)} 18%, transparent)"><span class="pt"></span>${p.fase} · ${FASE_NOMBRE[p.fase]}</span>${casaIso({ ...p.casa, piezas: casaMuestra, progreso: p.progreso, tam: 320 })}</div>
  <div><h1 style="font-size:28px">${p.nombre}</h1><div class="muted">${p.lugar}</div><p style="margin:8px 0 0;font-size:14px">${p.lema}</p></div>
  <div class="kv"><div><b>${p.casas}</b><span>casas EDRO</span></div><div><b>${num(p.casa.m2, 1)} m²</b><span>por casa</span></div><div><b>${p.casa.dormitorios}D · ${p.casa.banos}B</b><span>programa</span></div><div><b>Clase ${p.casa.clase}</b><span>${p.casa.kwh} kWh/m²</span></div><div><b>${num(p.piezas)}</b><span>piezas J</span></div><div><b>${p.inversores}</b><span>inversores</span></div></div>
  <div class="dim" style="font-size:11.5px">Casa <span class="mono">${p.genoma}</span> de la Galaxia EDRO ${ev(p.casa.evidencia, p.casa.fuente)}</div>
  <div class="card"><div class="fila sep"><b>Ciclo CUEVA</b><span class="dim" style="font-size:12px">obra ${pct(p.progreso)}</span></div>
    <div class="puntos" style="margin-top:10px">${Array.from({ length: 9 }, (_, i) => h`<i style="${i + 1 <= faseIdx ? `background:${faseColor('C0' + (i + 1))}` : ''}"></i>`)}</div><div class="puntos-l">${Array.from({ length: 9 }, (_, i) => h`<span>C0${i + 1}</span>`)}</div>
    ${p.puertas?.some((x) => !x.abierta) ? h`<div class="aviso" style="margin-top:12px">${p.puertas.filter((x) => !x.abierta).map((x) => h`<div class="fila">${icon('candado', 's')}<span><b>${x.que[0].toUpperCase() + x.que.slice(1)}</b> espera a que el tramo ${x.tramo} llegue al ${pct(x.umbral)} (va por ${pct(x.actual)}). Nada se fabrica, expide ni monta sin estar financiado.</span></div>`)}</div>` : ''}
  </div>
  ${mine.length ? h`<div class="aviso"><div class="fila">${icon('capas')}<b>Ya tienes ${eur(mine.reduce((a, x) => a + x.importe, 0))} aquí</b><span class="sp"></span><a href="#/cartera">Ver</a></div></div>` : ''}
  <div class="sec-t"><h2>Cómo quieres invertir</h2></div>
  <div class="pila" id="opciones">${opciones.map((t) => opcion(t, p))}</div>
  <div class="card"><b>Economía de la promoción</b><div style="margin-top:8px">${Object.entries(p.economia).filter(([k]) => ['obra', 'suelo', 'ventas', 'rentaAnual', 'costeTotal', 'margen'].includes(k)).map(([k, c]) => h`<div class="fila sep" style="font-size:13px;padding:6px 0;border-bottom:1px dashed var(--line)"><span>${{ obra: 'Obra industrializada', suelo: 'Suelo', ventas: 'Ventas previstas', rentaAnual: 'Renta anual', costeTotal: 'Coste total', margen: 'Margen' }[k]}</span><span class="fila g6"><b class="num">${eurK(c.valor * 100)}</b>${ev(c.evidencia, c.fuente)}</span></div>`)}</div>
    <div class="dim" style="font-size:11px;margin-top:8px">Cada cifra lleva su evidencia: <b>validar</b> tiene fuente pendiente de comprobar; <b>concepto</b> es una hipótesis.</div></div>
  ${p.modelo === 'venta' ? h`<div class="card" id="ysi"><div class="fila sep"><b>¿Y si…?</b>${ev('concepto', 'motor financiero de space.med')}</div><div class="dim" style="font-size:12px;margin:4px 0 10px">Mueve el precio y el retraso: así cobraría cada tramo, en orden de prelación (primero la fabricación, al final el suelo y el margen).</div><div class="col">${deslizador('precio', 'Precio de venta', 0, -40, 15, 1, '%')}${deslizador('retraso', 'Retraso de obra', 0, 0, 18, 1, 'meses')}</div><div id="ysiOut" style="margin-top:12px"></div></div>` : ''}
  <a class="item" href="/space.med/plataforma-en-linea/ficha/?promo=${p.id}&canal=app" target="_blank"><div class="icn" style="background:var(--s3)">${icon('doc')}</div><div class="sp"><div class="t1">Ficha de datos fundamentales</div><div class="t2">Riesgos, tramos, prelación y derechos · léela antes de invertir</div></div>${icon('der')}</a>
  <div id="labsP"></div>
  <div class="fijo"><button class="btn med grande bloque" id="invertir" ${S.sel.op ? '' : 'disabled'}>${icon('euro')} ${S.sel.op ? 'Invertir' : 'Sin tramos abiertos'}</button></div>`);
  $('#opciones').onclick = (e) => { const o = e.target.closest('[data-op]'); if (!o || o.classList.contains('cerrado')) return; S.sel.op = o.dataset.op; $$('#opciones .tramo').forEach((x) => x.classList.toggle('sel', x.dataset.op === S.sel.op)); };
  $('#invertir').onclick = () => hojaInvertir(p);
  if ($('#ysi')) {
    const datos = { economia: Object.fromEntries(Object.entries(p.economia).map(([k, c]) => [k, c.valor])), tramos: p.tramos.map((t) => ({ codigo: t.codigo, nombre: t.nombre, objetivo: t.objetivo / 100, retorno: t.retorno.valor, plazo: t.plazo })) };
    enlazarDeslizadores($('#ysi'), (e) => {
      const c = cascada(datos, e);
      $('#ysiOut').innerHTML = String(h`${c.filas.map((f) => h`<div class="fila" style="font-size:12.5px;padding:5px 0;${S.sel.op && S.sel.op.endsWith(f.codigo) ? 'font-weight:800' : ''}"><b style="width:40px">${f.codigo}</b><div class="barra sp"><i style="width:${f.cobertura * 100}%;background:${f.cobertura > 0.999 ? 'var(--mint)' : f.capitalCubierto > 0.999 ? 'var(--amber)' : 'var(--red)'}"></i></div><span class="num" style="width:46px;text-align:right">${num(f.cobertura * 100, 0)} %</span></div>`)}<div class="dim" style="font-size:11px;margin-top:6px">Verde: cobra capital e intereses · ámbar: recupera el capital, no todo el interés · rojo: pierde capital</div>`);
    });
  }
  api('/space.med/plataforma-en-linea/api/labs/vehiculos').then(({ vehiculos }) => {
    const l = vehiculos.filter((v) => v.promos.includes(p.id) && v.estado !== 'rechazado'); const el = $('#labsP');
    if (el && l.length) el.innerHTML = String(h`<div class="sec-t" style="margin-bottom:8px"><h2>Negocios sobre ${p.nombre}</h2><span class="beta">beta</span></div><div class="pila">${l.map((v) => h`<div class="item" data-ir="#/labs/v/${v.id}"><div class="icn" style="background:var(--s3)">${icon('chispa')}</div><div class="sp"><div class="t1">${v.nombre}</div><div class="t2">${v.modelo} · TIR ${pctTir(v.tir)} · ${v.estado}</div></div>${icon('der')}</div>`)}</div>`);
  });
}
function opcion(t, p) {
  if (t.completa) return h`<div class="tramo completa ${S.sel.op === 'completa' ? 'sel' : ''}" data-op="completa">
    <div class="fila sep"><div><div class="eti">Promoción completa</div><b>Todos los tramos abiertos</b></div><div style="text-align:right"><div class="ret">${num(p.completa.retorno, 2)} %</div><div class="dim" style="font-size:11px">objetivo/año ${ev('concepto', p.completa.fuente)}</div></div></div>
    <div class="dim" style="font-size:12.5px">Tu inversión se reparte entre ${p.completa.tramos.length} tramos según lo que queda por captar en cada uno: participas de toda la cadena, del suelo a la entrega.</div>
    <div class="fila sep"><span class="fila g6"><span class="dim" style="font-size:11px">riesgo</span>${riesgo(p.completa.riesgo)}</span><span class="dim" style="font-size:12px">quedan ${eurK(p.completa.disponible)}</span></div></div>`;
  const cerrado = t.estado !== 'abierto';
  return h`<div class="tramo ${S.sel.op === t.id ? 'sel' : ''} ${cerrado ? 'cerrado' : ''}" data-op="${t.id}">
    <div class="fila sep"><div><div class="eti" style="color:${tramoColor(t.color)}">${t.codigo} · ${t.fases.join(' ')}</div><b>${t.nombre}</b></div><div style="text-align:right"><div class="ret">${num(t.retorno.valor, 1)} %</div><div class="dim" style="font-size:11px">${t.plazo} meses</div></div></div>
    <div class="dim" style="font-size:12.5px">${t.tipo} · ${t.garantia}</div>
    <div class="barra fina"><i style="width:${t.pct * 100}%;background:${tramoColor(t.color)}"></i></div>
    <div class="fila sep" style="font-size:12px"><span class="fila g6"><span class="dim" style="font-size:11px">riesgo</span>${riesgo(t.riesgo)}</span><span class="dim">${cerrado ? t.estado : `quedan ${eurK(t.disponible)} · mín. ${eur(t.minimo)}`}</span></div></div>`;
}

// ———————————————————————————— HOJA: INVERTIR ————————————————————————————
function hoja(html) {
  const v = document.createElement('div'); v.className = 'hoja-velo';
  v.innerHTML = `<div class="hoja" role="dialog" aria-modal="true"><div class="asa"></div>${html}</div>`;
  // se cierra con el fondo, con [data-cerrar], con Escape o al cambiar de vista (antes se quedaba abierta encima)
  const tecla = (e) => { if (e.key === 'Escape' && v === $$('.hoja-velo').at(-1)) cerrar(); };
  const cerrar = () => { v.remove(); document.removeEventListener('keydown', tecla); window.removeEventListener('hashchange', cerrar); };
  document.addEventListener('keydown', tecla); window.addEventListener('hashchange', cerrar);
  v.addEventListener('click', (e) => { if (e.target === v || e.target.closest('[data-cerrar]')) cerrar(); });
  document.body.append(v);
  return { el: v.firstElementChild, cerrar };
}
function hojaInvertir(p) {
  const op = S.sel.op, completa = op === 'completa';
  const t = completa ? null : p.tramos.find((x) => x.id === op);
  const ret = completa ? p.completa.retorno : t.retorno.valor;
  const verif = S.perfil.billeteras.filter((b) => b.verificada);
  const st = { importe: 1000, metodo: verif.length ? 'eurc' : 'sepa' };
  const H = hoja(String(h`<div class="eti" style="text-align:center">${completa ? 'Promoción completa' : t.codigo + ' · ' + t.nombre}</div><h2 style="text-align:center;font-size:20px">${p.nombre}</h2>
    <div class="importe"><input id="imp" inputmode="decimal" value="1000" aria-label="Importe"><span>€</span></div>
    <div class="chips" style="justify-content:center">${[100, 500, 1000, 2500, 5000].map((v) => h`<span class="chip" data-v="${v}">${num(v)} €</span>`)}</div>
    <div class="fila sep" style="font-size:12.5px;margin:12px 2px"><span class="dim">Retorno objetivo ${num(ret, 2)} %/año (no garantizado)</span><b id="estim"></b></div>
    <div class="eti" style="margin:6px 2px">Cómo pagas</div>
    <div class="metodos" id="metodos">
      <div class="metodo ${verif.length ? '' : 'off'}" data-m="eurc">${icon('billetera')}<div><b>EURC desde tu billetera</b><div class="dim" style="font-size:11.5px">${verif.length ? `Firmas con ${corto(verif[0].direccion, 6)} · pago simulado` : 'Vincula y verifica una billetera primero'}</div></div></div>
      <div class="metodo" data-m="sepa">${icon('euro')}<div><b>Transferencia SEPA</b><div class="dim" style="font-size:11.5px">A la cuenta de custodia del tramo · simulada</div></div></div>
      <div class="metodo ${S.perfil.saldo > 0 ? '' : 'off'}" data-m="saldo">${icon('capas')}<div><b>Saldo en space.med</b><div class="dim" style="font-size:11.5px">Disponible ${eur(S.perfil.saldo)}</div></div></div>
    </div>
    <button class="btn med grande bloque" id="revisar" style="margin-top:16px">Revisar la orden</button>
    <div class="dim" style="font-size:11px;text-align:center;margin-top:10px">Puedes perder parte o todo el capital. No está cubierto por el Fondo de Garantía de Depósitos.</div>`));
  const pintaM = () => { $$('.metodo', H.el).forEach((m) => m.classList.toggle('sel', m.dataset.m === st.metodo)); const v = parseFloat(String($('#imp', H.el).value).replace(/\./g, '').replace(',', '.')) || 0; st.importe = v; $('#estim', H.el).textContent = `≈ ${eur(Math.round(v * ret), 0)} /año`; };
  pintaM();
  $('#imp', H.el).oninput = pintaM;
  H.el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-v]'); if (c) { $('#imp', H.el).value = c.dataset.v; pintaM(); }
    const m = e.target.closest('[data-m]'); if (m && !m.classList.contains('off')) { st.metodo = m.dataset.m; pintaM(); }
    if (e.target.closest('.metodo.off[data-m="eurc"]')) { H.cerrar(); location.hash = '#/billetera'; }
  });
  $('#revisar', H.el).onclick = async () => {
    const b = $('#revisar', H.el); b.disabled = true; b.textContent = 'Preparando…';
    try {
      const o = await api('/space.med/plataforma-en-linea/api/yo/ordenes', { metodo: 'POST', cuerpo: completa ? { modalidad: 'completa', promo: p.id, importe: st.importe, metodo: st.metodo } : { modalidad: 'tramo', tramo: t.id, importe: st.importe, metodo: st.metodo } });
      H.cerrar(); hojaFirmar(o, p);
    } catch (e) {
      b.disabled = false; b.textContent = 'Revisar la orden';
      if (e.datos?.accion === 'test') { toast(e.message, 'warn', 6000); H.cerrar(); location.hash = '#/test'; return; }
      if (e.datos?.accion === 'billetera') { toast(e.message, 'warn', 6000); H.cerrar(); location.hash = '#/billetera'; return; }
      toast(e.message, 'bad');
    }
  };
}

function hojaFirmar(o, p) {
  const verif = S.perfil.billeteras.filter((b) => b.verificada);
  const local = billeteraLocal();
  const puedeLocal = local && verif.some((b) => b.direccion.toLowerCase() === local.direccion.toLowerCase());
  const conWallet = verif.length > 0;
  const H = hoja(String(h`<div class="eti" style="text-align:center">Revisa y firma</div><h2 style="text-align:center;font-size:22px">${eur(o.importe)}</h2>
    <div class="col g6" style="margin:10px 0">${o.reparto.map((r) => h`<div class="fila sep" style="font-size:13px"><span>${p.tramos.find((t) => t.id === r.tramo)?.nombre || r.tramo}</span><b class="num">${eur(r.importe)}</b></div>`)}</div>
    <div class="col g6">${o.avisos.map((a) => h`<div class="aviso ${a.nivel === 'alto' ? 'alto' : ''}">${a.requiereConsentimiento ? h`<label><input type="checkbox" data-cons="${a.id}"> <span>${a.texto}</span></label>` : h`<div>${a.texto}</div>`}<div class="dim" style="font-size:10.5px">${a.fuente} ${ev(a.evidencia)}</div></div>`)}</div>
    <div class="eti" style="margin:14px 2px 6px">Lo que firmas</div><div class="mensaje">${o.mensaje}</div>
    <div class="col" style="margin-top:14px">
      ${conWallet ? h`${window.ethereum ? h`<button class="btn med grande bloque" data-firma="inyectada">${icon('llave')} Firmar con mi billetera</button>` : ''}
        ${puedeLocal ? h`<button class="btn ${window.ethereum ? 'sec' : 'med grande'} bloque" data-firma="local">${icon('llave')} Firmar con la billetera de este dispositivo</button>` : ''}` : ''}
      ${o.metodo !== 'eurc' ? h`<button class="btn ${conWallet ? 'fant' : 'med grande'} bloque" data-firma="sesion">${icon('ok')} Confirmar sin firma de billetera</button>` : ''}
      <button class="btn fant bloque" data-cerrar>Cancelar</button>
    </div>`));
  H.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-firma]'); if (!b) return;
    const consentimiento = $$('[data-cons]', H.el).filter((c) => c.checked).map((c) => c.dataset.cons);
    if (o.avisos.some((a) => a.requiereConsentimiento && !consentimiento.includes(a.id))) { toast('Marca la casilla del aviso de riesgo para continuar', 'warn'); return; }
    b.disabled = true; const txt = b.innerHTML; b.textContent = 'Firmando…';
    try {
      let cuerpo = { consentimiento };
      if (b.dataset.firma === 'local') cuerpo = { ...cuerpo, direccion: local.direccion, firma: firmarMensaje(o.mensaje, local.clave) };
      if (b.dataset.firma === 'inyectada') { const r = await firmarInyectada(o.mensaje); cuerpo = { ...cuerpo, ...r }; }
      const f = await api(`/space.med/plataforma-en-linea/api/yo/ordenes/${o.id}/firmar`, { metodo: 'POST', cuerpo });
      H.cerrar(); await cargar(); exito(f, p);
    } catch (err) { b.disabled = false; b.innerHTML = txt; toast(err.message, 'bad', 6000); }
  });
}
async function firmarInyectada(mensaje) {
  const [dir] = await window.ethereum.request({ method: 'eth_requestAccounts' });
  const hexMsg = '0x' + Array.from(new TextEncoder().encode(mensaje), (x) => x.toString(16).padStart(2, '0')).join('');
  const firma = await window.ethereum.request({ method: 'personal_sign', params: [hexMsg, dir] });
  return { direccion: dir, firma };
}
function exito(o, p) {
  const H = hoja(String(h`<div class="exito"><div class="circ">${icon('ok')}</div><h2 style="font-size:22px">${o.estado === 'en_reflexion' ? 'Orden firmada' : 'Inversión confirmada'}</h2>
    <div class="muted">${eur(o.importe)} en ${p.nombre}</div>
    ${o.estado === 'en_reflexion' ? h`<div class="aviso alto" style="text-align:left"><div class="fila top">${icon('reloj', 's')}<span>Tienes hasta <b>${fechaHora(o.reflexionHasta)}</b> para revocarla sin coste. Después queda confirmada.</span></div></div>` : ''}
    <div class="pasos-v">
      <div>${icon('libro', 's')} Asiento <b>#${o.asiento}</b> en el libro de space.med</div>
      <div>${icon('llave', 's')} ${o.firma.tipo === 'eip191' ? h`Firmada por <span class="mono">${corto(o.firma.direccion, 8)}</span> (EIP-191)` : 'Confirmada con tu sesión'}</div>
      <div>${icon('candado', 's')} En custodia hasta que las piezas demuestren cada hito</div>
      ${o.pago?.tx ? h`<div>${icon('enlace', 's')} Pago EURC simulado <span class="mono">${corto(o.pago.tx, 8)}</span></div>` : o.pago?.referencia ? h`<div>${icon('euro', 's')} Referencia SEPA <b>${o.pago.referencia}</b> (simulada)</div>` : ''}
    </div>
    <button class="btn med bloque" data-comp="${o.id}">${icon('escudo', 's')} Verificar el comprobante en mi móvil</button>
    <div id="compRes" class="pasos-v"></div>
    <button class="btn fant bloque" data-cerrar>Hecho</button></div>`));
  H.el.addEventListener('click', async (e) => { const b = e.target.closest('[data-comp]'); if (b) comprobar(b.dataset.comp, $('#compRes', H.el)); });
  toast('Orden anotada y firmada en el libro', 'ok');
  S.sinScroll = true; navegar();
}
async function comprobar(ordenId, dest) {
  dest.innerHTML = '<div>Comprobando…</div>';
  const c = await api('/space.med/plataforma-en-linea/api/yo/comprobante/' + ordenId);
  const out = [];
  for (const pr of c.asientos) {
    const r = await verificarAsiento(pr.asiento, { camino: pr.camino, raiz: pr.sello?.raiz, clavePem: c.clave });
    out.push(h`<div style="display:block"><b>#${pr.asiento.n} · ${pr.asiento.tipo}</b>${r.pasos.map((p) => h`<div class="fila" style="font-size:12px;margin-top:4px;background:none;padding:0"><span class="${p.ok === false ? 'bad' : p.ok ? 'ok' : 'warn'}">${icon(p.ok === false ? 'x' : p.ok ? 'ok' : 'alerta', 's')}</span>${p.texto}</div>`)}${!pr.sellado ? h`<div class="dim" style="font-size:11.5px;margin-top:4px">${pr.nota}</div>` : ''}</div>`);
  }
  dest.innerHTML = String(h`${out}`);
}

// ———————————————————————————— CARTERA ————————————————————————————
async function vCartera() {
  S.cartera = await api('/space.med/plataforma-en-linea/api/yo/cartera');
  const c = S.cartera;
  const ops = (await api('/space.med/plataforma-en-linea/api/operaciones').catch(() => ({ operaciones: [] }))).operaciones.filter((o) => o.interes.mio);
  const vivas = c.posiciones.filter((p) => VIVA(p)), cerradas = c.posiciones.filter((p) => p.estado === 'amortizada' || p.estado === 'transmitida');
  const segs = Object.entries(c.porFase).sort().map(([f, v]) => ({ n: `${f} ${FASE_NOMBRE[f]}`, v, c: faseColor(f), t: eur(Math.round(v)) }));
  pinta(h`<div><h1 style="font-size:26px">Cartera</h1><div class="dim">${vivas.length} posiciones vivas · ${eurK(c.invertido)} invertidos</div></div>
  <div class="card"><div class="fila g16">${donut(segs, { centro: eurK(c.total), sub: 'VALOR' })}<div class="col g4" style="flex:1"><div class="eti">Dónde está tu dinero en el ciclo</div>${segs.map((s) => h`<div class="fila" style="font-size:12px"><span style="width:9px;height:9px;border-radius:3px;background:${s.c}"></span><span class="sp">${s.n}</span><b class="num">${pct(s.v / Math.max(1, c.invertido))}</b></div>`)}</div></div></div>
  ${ops.length ? h`<div class="sec-t"><h2>Tu interés en operaciones reales</h2><span class="pill">no vinculante</span></div><div class="pila">${ops.map((o) => h`<div class="item" data-ir="#/op/${o.id}"><div class="op-mini" style="width:52px;height:44px;background-image:url(${o.imagenes.portada})"></div><div class="sp"><div class="t1">${o.nombre}</div><div class="t2">${o.lugar} · captación no abierta</div></div><b class="num">${eur(o.interes.mio)}</b></div>`)}</div><div class="sec-t"><h2>Posiciones</h2><span class="pill">demostración</span></div>` : ''}
  <div class="pila">${vivas.map(itemPos)}</div>
  ${cerradas.length ? h`<div class="sec-t"><h2>Amortizadas</h2><span class="dim" style="font-size:12px">+${eur(c.realizado)} realizado</span></div><div class="pila">${cerradas.map(itemPos)}</div>` : ''}`);
}
function itemPos(p) {
  return h`<div class="item" data-ir="#/posicion/${p.id}"><div class="icn" style="background:color-mix(in srgb, ${tramoColor(p.tramo.color)} 22%, transparent);color:${tramoColor(p.tramo.color)}">${anillo(p.liberadoPct, { tam: 38, grosor: 4, color: tramoColor(p.tramo.color), texto: p.tramo.codigo })}</div>
    <div class="sp" style="min-width:0"><div class="t1">${p.promo.nombre}</div><div class="t2">${p.tramo.nombre} · ${num(p.tramo.retorno, 1)} %${p.estado === 'reflexion' ? ' · en reflexión' : ''}${p.origen?.secundario ? ' · comprada en el secundario' : ''}${p.estado === 'transmitida' ? ' · vendida' : ''}</div></div>
    <div style="text-align:right"><b class="num">${eur(p.valor)}</b><div class="t2 ${p.devengado ? 'ok' : ''}">${p.devengado ? '+' + eur(p.devengado) : p.estado}</div></div></div>`;
}
async function vPosicion(id) {
  if (!S.cartera.posiciones.some((x) => x.id === id)) S.cartera = await api('/space.med/plataforma-en-linea/api/yo/cartera');
  const p = S.cartera.posiciones.find((x) => x.id === id); if (!p) { pinta(h`<div class="vacio">Posición no encontrada</div>`); return; }
  const pr = S.promos.find((x) => x.id === p.promo.id);
  pinta(h`<a href="#/cartera" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Cartera</a>
  <div class="portada">${casaIso({ ...pr.casa, progreso: pr.progreso, tam: 260 })}</div>
  <div><div class="eti" style="color:${tramoColor(p.tramo.color)}">${p.tramo.codigo} · ${p.tramo.fases.join(' ')}</div><h1 style="font-size:24px">${p.promo.nombre}</h1><div class="muted">${p.tramo.nombre} · ${p.promo.lugar}</div></div>
  <div class="kv"><div><b>${eur(p.importe)}</b><span>invertido</span></div><div><b>${eur(p.valor)}</b><span>valor</span></div><div><b>${num(p.tramo.retorno, 1)} %</b><span>objetivo</span></div><div><b>${num(p.participaciones)}</b><span>participaciones</span></div><div><b>${p.tramo.plazo} m</b><span>plazo</span></div><div><b>${riesgo(p.tramo.riesgo)}</b><span>riesgo</span></div></div>
  <div class="card"><div class="fila sep"><b>Liberación por evidencia</b><span class="pill mint">${pct(p.liberadoPct)} liberado</span></div>
    <div class="col g4" style="margin-top:10px">${p.hitos.map((x) => h`<div class="fila top" style="padding:8px 0;border-bottom:1px solid var(--line)"><span style="width:22px;height:22px;border-radius:8px;display:grid;place-items:center;flex:none;background:${x.estado === 'aprobado' ? 'var(--mint)' : x.estado === 'propuesto' ? 'var(--amber)' : 'var(--s3)'};color:#021a14">${x.estado === 'aprobado' ? icon('ok', 's') : ''}</span>
      <div class="sp"><div style="font-size:13px">${x.nombre} <span class="dim">· ${x.pct} %</span></div>${x.progreso.tipo === 'piezas' ? h`<div class="barra fina" style="margin-top:6px"><i style="width:${Math.min(1, x.progreso.actual / x.progreso.fraccion) * 100}%;background:var(--acc)"></i></div><div class="dim" style="font-size:11px;margin-top:3px">${num(x.progreso.piezas)} de ${num(x.progreso.total)} piezas en ${nombreEstado(x.progreso.estado)} o después</div>` : h`<div class="dim" style="font-size:11px">evidencia: ${x.progreso.que}</div>`}</div>
      <span class="dim" style="font-size:11px">${{ aprobado: 'liberado', propuesto: 'en revisión', pendiente: 'pendiente', retenido: 'retenido' }[x.estado]}</span></div>`)}</div></div>
  <div class="card"><b>Tu orden</b><div class="fila sep" style="font-size:13px;margin-top:8px"><span class="mono">${p.orden.id}</span><span>${fecha(p.orden.firmada || p.orden.creada)}</span></div>
    <div class="dim" style="font-size:12px;margin-top:4px">${p.orden.firma?.tipo === 'eip191' ? `Firmada con ${corto(p.orden.firma.direccion, 8)}` : p.orden.firma?.tipo === 'semilla' ? 'Orden histórica de la demostración' : 'Confirmada con tu sesión'} · pago ${p.orden.metodo}</div>
    <div class="fila" style="margin-top:12px">${p.estado === 'reflexion' ? h`<button class="btn fant peq" data-revocar="${p.orden.id}">Revocar (reflexión)</button>` : ''}<span class="sp"></span><button class="btn sec peq" data-comp="${p.orden.id}">${icon('escudo', 's')} Verificar comprobante</button></div>
    <div id="compRes" class="pasos-v" style="margin-top:10px"></div></div>`);
}
V.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-comp]'); if (c && !c.closest('.hoja')) { comprobar(c.dataset.comp, $('#compRes')); return; }
  const r = e.target.closest('[data-revocar]'); if (!r) return;
  if (!confirm('¿Revocar la orden? Se te devuelve el importe y no tiene coste (derecho de reflexión).')) return;
  try { await api(`/space.med/plataforma-en-linea/api/yo/ordenes/${r.dataset.revocar}/revocar`, { metodo: 'POST', cuerpo: {} }); toast('Orden revocada. El importe se devuelve.', 'ok'); await cargar(); navegar(); } catch (err) { toast(err.message, 'bad'); }
});

// ———————————————————————————— BILLETERA ————————————————————————————
const claveLocal = () => 'sm-billetera-dev-' + S.yo.inversor;
function billeteraLocal() { try { return JSON.parse(localStorage.getItem(claveLocal()) || 'null'); } catch { return null; } }
async function vBilletera() {
  S.perfil = await api('/space.med/plataforma-en-linea/api/yo/perfil');
  const ws = S.perfil.billeteras, local = billeteraLocal();
  pinta(h`<div><h1 style="font-size:26px">Billetera</h1><div class="dim">Conecta tu billetera electrónica para firmar órdenes y pagar en EURC.</div></div>
  ${ws.length ? ws.map((b) => h`<div class="wcard"><div class="fila sep"><span class="eti">${{ metamask: 'MetaMask', 'space-dev': 'Billetera space.med (dispositivo)', walletconnect: 'WalletConnect', custodia: 'Custodia' }[b.tipo] || b.tipo} · ${b.red}</span>${b.verificada ? h`<span class="pill mint">${icon('ok', 's')} verificada</span>` : h`<span class="pill amber">sin verificar</span>`}</div>
      <div class="dir">${b.direccion}</div><div class="fila sep" style="font-size:12px;opacity:.85"><span>vinculada ${fecha(b.vinculada)}</span><button class="btn fant peq" style="color:#fff;border-color:rgba(255,255,255,.3)" data-desv="${b.direccion}">Desvincular</button></div></div>`)
    : h`<div class="card vacio">${icon('billetera', 'l')}<div style="margin-top:8px">Aún no tienes ninguna billetera vinculada</div></div>`}
  <div class="card"><div class="col">
    <button class="btn med grande bloque" id="conMM" ${window.ethereum ? '' : 'disabled'}>${icon('enlace')} ${window.ethereum ? 'Conectar billetera del navegador' : 'No hay billetera en este navegador'}</button>
    ${!window.ethereum ? h`<div class="dim" style="font-size:12px;text-align:center">Instala MetaMask, Rabby o Coinbase Wallet (EIP-1193), o crea una de desarrollo en este dispositivo.</div>` : ''}
    <button class="btn sec bloque" id="conLocal">${icon('llave')} ${local ? 'Vincular la billetera de este dispositivo' : 'Crear billetera space.med en este dispositivo'}</button>
    ${local ? h`<div class="dim mono" style="font-size:11px;text-align:center">${local.direccion}</div>` : ''}
  </div></div>
  <div class="card"><b>Cómo funciona</b><div class="col g6 dim" style="font-size:12.5px;margin-top:8px">
    <div>1 · Para vincular firmas un mensaje <b>Sign-In with Ethereum</b> (EIP-4361): demuestra que la dirección es tuya sin mover fondos.</div>
    <div>2 · Cada orden se firma con <b>personal_sign</b> (EIP-191) y space.med recupera tu dirección de la firma para comprobarla.</div>
    <div>3 · Los pagos en EURC de esta versión son <b>simulados</b>: no se mueve nada en ninguna red.</div>
    <div>4 · La billetera de dispositivo es solo para desarrollo: su clave vive en este navegador.</div></div></div>
  <div class="card"><div class="fila sep"><b>Saldo en cuenta</b><b class="num">${eur(S.perfil.saldo)}</b></div></div>`);
  $('#conMM').onclick = () => vincularInyectada();
  $('#conLocal').onclick = () => vincularLocal();
  $$('[data-desv]').forEach((b) => b.onclick = async () => { if (!confirm('¿Desvincular esta billetera?')) return; await api('/space.med/plataforma-en-linea/api/yo/billetera/desvincular', { metodo: 'POST', cuerpo: { direccion: b.dataset.desv } }); toast('Billetera desvinculada', 'ok'); await cargar(); navegar(); });
}
async function vincularInyectada() {
  try {
    const [dir] = await window.ethereum.request({ method: 'eth_requestAccounts' });
    const r = await api('/space.med/plataforma-en-linea/api/yo/billetera/reto', { metodo: 'POST', cuerpo: { direccion: dir } });
    const hexMsg = '0x' + Array.from(new TextEncoder().encode(r.mensaje), (x) => x.toString(16).padStart(2, '0')).join('');
    const firma = await window.ethereum.request({ method: 'personal_sign', params: [hexMsg, dir] });
    const b = await api('/space.med/plataforma-en-linea/api/yo/billetera/vincular', { metodo: 'POST', cuerpo: { direccion: dir, firma, tipo: window.ethereum.isMetaMask ? 'metamask' : 'otra' } });
    toast(`Billetera ${corto(b.direccion, 6)} vinculada y verificada`, 'ok'); await cargar(); navegar();
  } catch (e) { toast(e.message || 'Firma cancelada', 'bad'); }
}
async function vincularLocal() {
  try {
    let w = billeteraLocal();
    if (!w) { const clave = nuevaClave(); w = { clave, direccion: direccionDeClave(clave), creada: new Date().toISOString() }; localStorage.setItem(claveLocal(), JSON.stringify(w)); }
    const r = await api('/space.med/plataforma-en-linea/api/yo/billetera/reto', { metodo: 'POST', cuerpo: { direccion: w.direccion } });
    const H = hoja(String(h`<div class="eti" style="text-align:center">Firma para vincular</div><h2 style="text-align:center;font-size:20px">Sign-In with Ethereum</h2><div class="mensaje" style="margin:12px 0">${r.mensaje}</div>
      <button class="btn med grande bloque" id="firmarV">${icon('llave')} Firmar con la billetera del dispositivo</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
    $('#firmarV', H.el).onclick = async () => {
      const firma = firmarMensaje(r.mensaje, w.clave);
      try { const b = await api('/space.med/plataforma-en-linea/api/yo/billetera/vincular', { metodo: 'POST', cuerpo: { direccion: w.direccion, firma, tipo: 'space-dev' } }); H.cerrar(); toast(`Billetera ${corto(b.direccion, 6)} vinculada: firma verificada en el servidor`, 'ok'); await cargar(); navegar(); }
      catch (e) { toast(e.message, 'bad'); }
    };
  } catch (e) { toast(e.message, 'bad'); }
}

// ———————————————————————————— PERFIL Y PRUEBA ————————————————————————————
async function vPerfil() {
  S.perfil = await api('/space.med/plataforma-en-linea/api/yo/perfil');
  const x = S.perfil;
  const [ords, devs] = await Promise.all([api('/space.med/plataforma-en-linea/api/yo/ordenes'), api('/space.med/plataforma-en-linea/api/dev/perfiles').catch(() => null)]);
  pinta(h`<div class="card"><div class="fila"><div class="av ${x.color}" style="width:56px;height:56px;border-radius:18px;font-size:19px">${iniciales(x.nombre)}</div><div><h2 style="font-size:20px">${x.nombre}</h2><div class="dim" style="font-size:12.5px">${x.email}</div></div></div>
    <div class="fila wrap" style="margin-top:12px"><span class="pill ${x.kyc.estado === 'verificado' ? 'mint' : 'amber'}">${icon('huella', 's')} KYC ${x.kyc.estado}</span><span class="pill">${x.tipo === 'minorista' ? 'inversor no sofisticado' : x.tipo}</span>${x.tipo === 'minorista' ? h`<span class="pill ${x.test?.superado ? 'mint' : 'amber'}">prueba ${x.test?.superado ? `superada ${x.test.puntos}/${x.test.de}` : 'pendiente'}</span>` : ''}</div></div>
  ${x.tipo === 'minorista' ? h`<div class="item" data-ir="#/test"><div class="icn" style="background:rgba(240,164,0,.14);color:var(--amber)">${icon('escudo')}</div><div class="sp"><div class="t1">Prueba de conocimientos</div><div class="t2">Obligatoria para inversores no sofisticados (ECSP, art. 21)</div></div>${icon('der')}</div>` : ''}
  <div class="card"><b>Mis órdenes</b><div class="col g4" style="margin-top:8px">${ords.ordenes.slice(0, 12).map((o) => h`<div class="fila" style="font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--line)"><span class="mono">${o.id}</span><span class="dim">${o.promoNombre}</span><span class="sp"></span><b class="num">${eur(o.importe)}</b><span class="pill ${{ confirmada: 'mint', en_reflexion: 'amber', revocada: 'red' }[o.estado]}">${{ en_reflexion: 'reflexión' }[o.estado] || o.estado}</span></div>`)}</div></div>
  <div class="item" data-ir="#/billetera"><div class="icn" style="background:rgba(139,109,255,.16);color:var(--violet)">${icon('billetera')}</div><div class="sp"><div class="t1">Billetera</div><div class="t2">${x.billeteras.length ? x.billeteras.length + ' vinculada(s)' : 'Conecta tu billetera Ethereum'}</div></div>${icon('der')}</div>
  <div class="card"><b>Apariencia</b><div class="chips" style="margin-top:10px">${[['noche', 'Noche'], ['dia', 'Día'], ['ion', 'Ion']].map(([k, t]) => h`<span class="chip ${document.documentElement.dataset.tema === k ? 'on' : ''}" data-elige-tema="${k}">${t}</span>`)}</div></div>
  <div class="card"><div class="fila sep"><b>Acceso y sesión</b><span class="pill">${S.yo.desde ? 'desde ' + fechaHora(S.yo.desde) : 'sesión abierta'}</span></div>
    <div class="dim" style="font-size:12.5px;margin-top:6px">Entra sin contraseña con tu billetera (<b>Sign-In with Ethereum</b>): vincúlala arriba y la próxima vez elige «Entrar con la billetera». Cada entrada queda en el libro.</div>
    <div class="fila wrap" style="margin-top:10px">${devs ? h`<button class="btn sec peq" id="cambiarInv">${ico('usuarios', 's')} Cambiar de inversor <span class="pill amber" style="margin-left:4px">dev</span></button>` : ''}<button class="btn fant peq" id="salirP">${icon('salir', 's')} Salir</button>${devs ? h`<a class="btn fant peq" href="/space.med/plataforma-en-linea/consola/" target="_blank">${icon('panel', 's')} Consola</a><a class="btn fant peq" href="/space.med/plataforma-en-linea/">Entrada</a>` : ''}</div></div>
  <div class="dim" style="font-size:11px;text-align:center">space.med · modelo CUEVA</div>`);
  // OJO: limitar a V. Antes se buscaba [data-tema] en todo el documento y también caía <html data-tema>, que recibía un
  // onclick que repintaba la vista con cada clic: el desplegable de inversores se destruía al tocarlo (fallo del perfil).
  $$('[data-elige-tema]', V).forEach((c) => c.onclick = () => { aplicarTema(c.dataset.eligeTema); navegar(); });
  $('#cambiarInv')?.addEventListener('click', () => hojaCambiarInversor({ hoja, S }));
  $('#salirP').onclick = () => salir();
}
async function vTest() {
  const t = await api('/space.med/plataforma-en-linea/api/yo/test');
  pinta(h`<a href="#/perfil" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Perfil</a>
  <div><h1 style="font-size:24px">Prueba de conocimientos</h1><div class="dim">10 preguntas sobre el riesgo de invertir en promociones. Se supera con 7 aciertos. No impide invertir si no la superas como sofisticado, pero sí como no sofisticado (ECSP, art. 21).</div></div>
  <form id="test" class="pila">${t.preguntas.map((q, i) => h`<div class="pregunta"><b style="font-size:14px">${i + 1}. ${q.p}</b>${q.o.map((o, j) => h`<label><input type="radio" name="q${i}" value="${j}" required> ${o}</label>`)}</div>`)}
    <button class="btn med grande bloque" type="submit">Enviar respuestas</button></form>`);
  $('#test').onsubmit = async (e) => {
    e.preventDefault();
    const resp = t.preguntas.map((_, i) => +new FormData(e.target).get('q' + i));
    try { const r = await api('/space.med/plataforma-en-linea/api/yo/test', { metodo: 'POST', cuerpo: { respuestas: resp } }); toast(r.superado ? `Superada: ${r.puntos}/${r.de}` : `No superada: ${r.puntos}/${r.de}. Repásala y vuelve a intentarlo.`, r.superado ? 'ok' : 'warn', 6000); await cargar(); location.hash = '#/perfil'; }
    catch (err) { toast(err.message, 'bad'); }
  };
}

// ———————————————————————————— en vivo ————————————————————————————
function alEvento(ev) {
  if (ev.tipo === 'piezas') {
    const mias = new Set(S.cartera?.posiciones.filter((p) => VIVA(p)).map((p) => p.promo.id));
    const nuevas = ev.movidas.filter((m) => mias.has(m.promo)).map((m) => ({ ...m, promoNombre: S.promos?.find((p) => p.id === m.promo)?.nombre, ts: new Date().toISOString() }));
    if (!nuevas.length) return;
    S.vivo = [...nuevas, ...S.vivo].slice(0, 20);
    const l = $('#vivoLista');
    if (l) { if (l.querySelector('.vacio')) l.innerHTML = ''; for (const n of nuevas.reverse()) { const d = document.createElement('div'); d.innerHTML = String(lineaVivo(n)); const it = d.firstElementChild; it.classList.add('flash'); l.prepend(it); } while (l.children.length > 7) l.lastElementChild.remove(); }
  }
  if (ev.tipo === 'promo') toast('Una de las promociones ha abierto una nueva fase', 'ok');
  if (ev.tipo === 'notif') { S.sinLeer = (S.sinLeer || 0) + 1; pintarBadge(); toast(h`<b>${ev.n.titulo}</b><br>${ev.n.texto}`, 'ok', 6500); }
}

(async function () {
  aplicarTema();
  if (MODO === 'marco') { montarMarco(); return; } // esta ventana solo enseña el teléfono; la app corre dentro del marco
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/space.med/plataforma-en-linea/app/sw.js', { scope: '/space.med/plataforma-en-linea/app/' }).catch(() => {});
    // si llega una versión nueva del service worker, se recarga una vez para no seguir con código viejo
    let recargado = false;
    navigator.serviceWorker.addEventListener?.('controllerchange', () => { if (recargado || !S.yaControlado) return; recargado = true; location.reload(); });
    S.yaControlado = !!navigator.serviceWorker.controller;
  }
  S.yo = await iniciarSesion(S);
  if (!S.yo) { document.body.classList.add('sin-sesion'); if (location.hash !== '#/entrar') location.hash = '#/entrar'; else navegar(); return; }
  await cargar();
  vigilarSesion(S);
  api('/space.med/plataforma-en-linea/api/yo/notificaciones').then((r) => { S.sinLeer = r.sinLeer; pintarBadge(); }).catch(() => {});
  enVivo(alEvento, (ok) => { $('#vivo').classList.toggle('off', !ok); });
  if (!location.hash || location.hash === '#/entrar') location.hash = '#/inicio'; else navegar();
})();

// ———————————————————————————— avisos ————————————————————————————
function pintarBadge() { const b = $('#badge'); b.textContent = S.sinLeer > 9 ? '9+' : S.sinLeer; b.classList.toggle('oculto', !S.sinLeer); }
const ICONO_AVISO = { hito: 'sello', renta: 'euro', orden: 'ok', labs: 'chispa', voto: 'personas', secundario: 'enlace' };
async function abrirAvisos() {
  const r = await api('/space.med/plataforma-en-linea/api/yo/notificaciones');
  const H = hoja(String(h`<div class="fila sep"><h2 style="font-size:20px">Avisos</h2><span class="dim" style="font-size:12px">${r.sinLeer} sin leer</span></div>
    <div style="margin-top:8px">${r.notificaciones.length ? r.notificaciones.map((n) => h`<div class="notif ${n.leida ? '' : 'nueva'}" data-enlace="${n.enlace || ''}"><div class="icn">${icon(ICONO_AVISO[n.tipo] || 'chispa', 's')}</div><div><b>${n.titulo}</b><div>${n.texto}</div><div class="dim" style="font-size:11px">${rel(n.ts)}</div></div></div>`) : h`<div class="vacio">Te avisaremos cuando tus piezas liberen capital, cobres rentas o haya votaciones.</div>`}</div>
    <button class="btn fant bloque" data-cerrar style="margin-top:12px">Cerrar</button>`));
  H.el.addEventListener('click', (e) => { const n = e.target.closest('[data-enlace]'); if (n && n.dataset.enlace) { H.cerrar(); location.hash = n.dataset.enlace; } });
  await api('/space.med/plataforma-en-linea/api/yo/notificaciones/leidas', { metodo: 'POST', cuerpo: {} }); S.sinLeer = 0; pintarBadge();
}
// ———————————————————————————— bienvenida (una vez por sesión) ————————————————————————————
(function () {
  const sp = $('#splash'); if (!sp) return; let visto = false;
  try { visto = sessionStorage.getItem('sm-splash') === '1'; sessionStorage.setItem('sm-splash', '1'); } catch {}
  if (visto || matchMedia('(prefers-reduced-motion: reduce)').matches) { sp.remove(); return; }
  setTimeout(() => { sp.classList.add('fuera'); setTimeout(() => sp.remove(), 600); }, 2300);
})();
