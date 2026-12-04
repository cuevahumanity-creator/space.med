// space.med · consola de dirección. Rutas por #hash; datos de /api; todo lo vivo llega por SSE.
import { api, h, crudo, esc, $, $$, eur, eurK, pct, num, fecha, fechaHora, hora, rel, corto, iniciales, icon, faseColor, FASE_NOMBRE, nombreEstado, ordenDe, faseDeEstado,
  tramoColor, ev, riesgo, toast, modal, enVivo, aplicarTema, area, donut, anillo, casaIso, relojes } from '/space.med/plataforma-en-linea/comun/sm.js';
import { verificarAsiento } from '/space.med/plataforma-en-linea/comun/verifica.js';
import { sankey, mapaMed, deslizador, enlazarDeslizadores, filasCascada, pctTir } from '/space.med/plataforma-en-linea/comun/visual.js';
import { cascada, estresRenta } from '/space.med/plataforma-en-linea/comun/finanzas.mjs';
import { vLabs, tarjetaLabsPanel, pillEstadoV } from '/space.med/plataforma-en-linea/consola/labs.js';
import { vOperaciones } from '/space.med/plataforma-en-linea/consola/operaciones.js';
import { vAgentes, vComportamiento, vContratos } from '/space.med/plataforma-en-linea/consola/agentes.js';
import { vElevaciones } from '/space.med/plataforma-en-linea/consola/elevaciones.js';
import { vAprobados } from '/space.med/plataforma-en-linea/consola/aprobados.js';

const S = { yo: null, marco: null, ruta: '', cuentas: {}, feed: [], motor: null, cacheCasas: {} };
const puede = () => S.yo?.perfil === 'direccion';
const vista = $('#vista');

const NAV = [
  ['Operación'], ['panel', 'Panel', 'panel'], ['operaciones', 'Operaciones reales', 'sello'], ['promociones', 'Promociones', 'casa'],
  ['Capital'], ['inversores', 'Inversores', 'personas'], ['ordenes', 'Órdenes', 'euro'], ['tesoreria', 'Tesorería y custodia', 'billetera'],
  ['Laboratorio'], ['aprobados', 'Aprobados por los agentes', 'casa'], ['elevaciones', 'Elevadas a dirección', 'sello'], ['labs', 'Labs · derivados', 'chispa'], ['/space.med/plataforma-en-linea/laboratorio/', 'Laboratorio de IAs', 'orbita'],
  ['Agentes y contratos'], ['agentes', 'Agentes del cliente · MCP', 'enlace'], ['comportamiento', 'Comportamiento', 'grafica'], ['contratos', 'Contratos', 'doc'],
  ['Control'], ['cumplimiento', 'Cumplimiento', 'escudo'], ['auditoria', 'Auditoría · libro', 'libro'], ['sistema', 'Sistema', 'ajustes']
];
function pintarNav() {
  $('#nav').innerHTML = NAV.map(([id, t, ic]) => !t ? `<div class="grupo eti">${esc(id)}</div>` :
    String(h`<a href="${id.startsWith('/') ? id : '#/' + id}" ${id.startsWith('/') ? crudo('target="_blank"') : ''} data-id="${id}" class="${S.ruta === id ? 'on' : ''}">${icon(ic)}<span>${t}</span>${S.cuentas[id] ? h`<span class="cuenta ${id === 'cumplimiento' ? 'red' : ''}">${S.cuentas[id]}</span>` : ''}</a>`)).join('');
}

// ———————————————————————————— arranque y sesión ————————————————————————————
async function entrar(perfil = 'direccion') { await api('/space.med/plataforma-en-linea/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil } }); }
async function sesion() {
  const pedido = new URLSearchParams(location.search).get('perfil');
  if (pedido === 'direccion' || pedido === 'auditor') { try { localStorage.setItem('sm-consola-perfil', pedido); } catch {} await entrar(pedido); history.replaceState(null, '', '/space.med/plataforma-en-linea/consola/' + location.hash); }
  try { S.yo = (await api('/space.med/plataforma-en-linea/api/yo')).sesion; }
  catch (e) {
    if (e.estado !== 401) throw e;
    let pref = 'direccion'; try { pref = localStorage.getItem('sm-consola-perfil') || 'direccion'; } catch {}
    await entrar(pref); S.yo = (await api('/space.med/plataforma-en-linea/api/yo')).sesion;
  }
  if (S.yo.perfil === 'inversor') { await entrar('direccion'); S.yo = (await api('/space.med/plataforma-en-linea/api/yo')).sesion; }
}
function pintarUsuario() {
  $('#usuario').innerHTML = String(h`<div class="av ${S.yo.perfil === 'auditor' ? 'violet' : ''}">${S.yo.perfil === 'auditor' ? 'AU' : 'SM'}</div><div><div class="n">${S.yo.nombre}</div><div class="r">${S.yo.perfil === 'auditor' ? 'solo lectura' : 'acceso total'} · sin contraseña (dev)</div></div>`);
}
$('#usuario').addEventListener('click', () => {
  const m = modal(String(h`<h2 style="font-size:20px">Perfil de la consola</h2><p class="muted">Entrada de desarrollo sin contraseña. Cada entrada queda en el libro como <span class="mono">acceso.entrada</span>.</p>
    <div class="col">
      <button class="btn ${S.yo.perfil === 'direccion' ? '' : 'sec'} bloque" data-p="direccion">${icon('escudo')} Dirección space.med · acceso total</button>
      <button class="btn ${S.yo.perfil === 'auditor' ? '' : 'sec'} bloque" data-p="auditor">${icon('libro')} Auditoría externa · solo lectura</button>
      <a class="btn fant bloque" href="/space.med/plataforma-en-linea/app/" target="_blank">${icon('orbita')} Abrir la app del inversor</a>
      <a class="btn fant bloque" href="/space.med/plataforma-en-linea/">${icon('salir')} Volver a la entrada</a>
    </div>`));
  m.el.addEventListener('click', async (e) => { const b = e.target.closest('[data-p]'); if (!b) return; try { localStorage.setItem('sm-consola-perfil', b.dataset.p); } catch {} await entrar(b.dataset.p); location.reload(); });
});
$('#tema').addEventListener('click', () => { const t = document.documentElement.dataset.tema; pintarTema(aplicarTema({ noche: 'dia', dia: 'ion', ion: 'noche' }[t] || 'noche')); });
const pintarTema = (t) => { $('#tema').innerHTML = String(icon(t === 'dia' ? 'sol' : t === 'ion' ? 'orbita' : 'luna')); };
$('#menuMovil').addEventListener('click', () => $('.lateral').classList.toggle('abierta'));
$('#cabeza').addEventListener('click', () => { location.hash = '#/auditoria'; });
$('#busca').addEventListener('keydown', (e) => { if (e.key === 'Enter') buscar(e.target.value.trim()); });

async function buscar(q) {
  if (!q) return;
  if (/^ORD-/i.test(q)) return verOrden(q.toUpperCase());
  if (/^[A-Z]+-C\d\d-\d{3}$/i.test(q)) return verPieza(q.toUpperCase());
  if (/^[0-9a-f]{12,}$/i.test(q)) { location.hash = '#/auditoria?q=' + encodeURIComponent(q); return; }
  location.hash = '#/inversores?q=' + encodeURIComponent(q);
}

// ———————————————————————————— enrutado ————————————————————————————
const VISTAS = { panel: vPanel, promociones: vPromociones, inversores: vInversores, ordenes: vOrdenes, tesoreria: vTesoreria, cumplimiento: vCumplimiento, auditoria: vAuditoria, sistema: vSistema, labs: (c) => vLabs({ ...c, pinta, puede }), operaciones: (c) => vOperaciones({ ...c, pinta, puede }),
  agentes: (c) => vAgentes({ ...c, pinta, puede, refrescar }), comportamiento: (c) => vComportamiento({ ...c, pinta, puede, refrescar }), contratos: (c) => vContratos({ ...c, pinta, puede, refrescar }), elevaciones: (c) => vElevaciones({ ...c, pinta, puede, refrescar }), aprobados: (c) => vAprobados({ ...c, pinta, puede, refrescar }) };
const TITULOS = { panel: 'Panel', promociones: 'Promociones', inversores: 'Inversores', ordenes: 'Órdenes', tesoreria: 'Tesorería y custodia', cumplimiento: 'Cumplimiento', auditoria: 'Auditoría · libro mayor', sistema: 'Sistema', labs: 'Labs · modelos derivados (beta)', operaciones: 'Operaciones reales · OADAC Mallorca y laboratorio', agentes: 'Agentes del cliente · MCP', comportamiento: 'Análisis de comportamiento', contratos: 'Contratos', elevaciones: 'Elevadas a dirección · laboratorio de IAs', aprobados: 'Aprobados por los agentes · laboratorio de IAs' };
function partes() { const [ruta, q] = (location.hash.slice(2) || 'panel').split('?'); const [id, ...resto] = ruta.split('/'); return { id: VISTAS[id] ? id : 'panel', arg: resto.join('/'), q: new URLSearchParams(q || '') }; }
let generacion = 0;
async function navegar() {
  const { id, arg, q } = partes();
  S.ruta = id; pintarNav(); $('.lateral').classList.remove('abierta');
  $('#titulo').textContent = TITULOS[id]; $('#miga').textContent = 'space.med · ' + (arg ? TITULOS[id] : 'consola');
  const g = ++generacion;
  vista.classList.add('cargando');
  try { await VISTAS[id]({ arg, q, g }); } catch (e) { console.error(e); vista.innerHTML = String(h`<div class="card vacio">${icon('alerta')} ${e.message}</div>`); }
  if (g === generacion) vista.classList.remove('cargando');
  relojes();
}
window.addEventListener('hashchange', navegar);
const pinta = (g, html) => { if (g === generacion) vista.innerHTML = String(html); };
let refresco = null;
const refrescar = (ms = 900) => { clearTimeout(refresco); refresco = setTimeout(() => { if (!document.querySelector('.velo')) navegar(); }, ms); };

// ———————————————————————————— PANEL ————————————————————————————
async function vPanel({ g }) {
  const [k, pr, prop, flujo, labs, opr] = await Promise.all([api('/space.med/plataforma-en-linea/api/kpis'), api('/space.med/plataforma-en-linea/api/promociones'), api('/space.med/plataforma-en-linea/api/propuestas'), api('/space.med/plataforma-en-linea/api/flujo'), tarjetaLabsPanel(), api('/space.med/plataforma-en-linea/api/operaciones')]);
  const pend = prop.propuestas.filter((p) => p.estado === 'pendiente' && p.tipo !== 'laboratorio');
  const elev = prop.propuestas.filter((p) => p.estado === 'pendiente' && p.tipo === 'laboratorio');
  const fases = {};
  for (const p of pr.promociones) for (const [f, n] of Object.entries(p.porFase)) { const ff = p.fase === 'C09' && f === 'C08' ? 'C09' : f; fases[ff] = (fases[ff] || 0) + n; }
  pinta(g, h`
  ${elev.length ? h`<section class="card" style="border-left:3px solid var(--amber)"><div class="fila sep wrap"><div class="fila">${icon('sello')}<b>${elev.length} ${elev.length === 1 ? 'proyecto elevado' : 'proyectos elevados'} desde el Laboratorio de IAs esperan tu decisión</b></div><a class="btn ok peq" href="#/elevaciones">Revisar y decidir</a></div><div class="dim" style="font-size:12px;margin-top:4px">${elev.slice(0, 3).map((p) => p.texto.replace(/^Laboratorio: /, '')).join(' · ')}</div></section>` : ''}
  <section class="card banda-real"><div class="fila sep wrap"><div class="fila"><span class="pill mint"><span class="pt"></span>operaciones reales</span><b>Programa ${opr.programa.nombre}</b><span class="dim" style="font-size:12px">dossier ${opr.programa.revision} · en estudio · captación no abierta</span></div><a class="btn fant peq" href="#/operaciones">Abrir</a></div>
    <div class="grid" style="grid-template-columns:1fr 1fr;gap:12px;margin-top:12px">${opr.operaciones.map((o) => h`<div class="fila clic" data-ir="#/operaciones/${o.id}" style="cursor:pointer;gap:14px"><div class="op-mini" style="background-image:url(${o.imagenes.portada})"></div><div class="sp"><b style="font-size:16px">${o.nombre}</b><div class="dim" style="font-size:12px">${o.lugar} · ${o.casas} ud. · venta ${eurK(o.ventas * 100)}</div><div class="fila" style="font-size:12px;margin-top:4px"><span>beneficio <b>${eurK(o.beneficio * 100)}</b></span><span>deuda máx. <b>${eurK(o.deudaMax * 100)}</b></span><span class="${o.expediente.altos ? 'bad' : 'dim'}">${o.expediente.altos} hallazgos altos</span></div></div></div>`)}</div></section>
  <div class="eti" style="margin-bottom:-8px">Demostración · promociones, inversores y movimientos simulados</div>
  <section class="kpis">
    ${kpi('Capital captado', eurK(k.captado), `${pct(k.captado / (k.captado + k.disponible))} del objetivo abierto`, 'euro', true)}
    ${kpi('En custodia', eurK(k.custodia), 'esperando evidencia para liberarse', 'candado')}
    ${kpi('Liberado por evidencia', eurK(k.liberado), `${pct(k.liberado / Math.max(1, k.captado - k.reflexion))} de lo confirmado`, 'sello')}
    ${kpi('Por captar', eurK(k.disponible), `${eurK(k.reflexion)} en periodo de reflexión`, 'chispa')}
    ${kpi('Retorno medio', num(k.retornoMedio, 2) + ' %', 'ponderado por capital vivo · concepto', 'grafica')}
    ${kpi('Inversores', `${k.inversoresActivos} / ${k.inversores}`, `${k.billeteras} billeteras · ${k.kycPendientes} KYC pendientes`, 'personas')}
  </section>
  <section class="dos">
    <div class="card"><header>${icon('grafica')}<h3>Captación acumulada</h3><span class="sp"></span><span class="pill">${k.ordenes24h} órdenes en 24 h</span></header>${area(k.serie, { h: 230 })}</div>
    <div class="card"><header>${icon('sello')}<h3>Liberaciones por aprobar</h3><span class="sp"></span><span class="pill ${pend.length ? 'amber' : 'mint'}">${pend.length}</span></header>
      <div class="col" style="max-height:250px;overflow:auto">${pend.length ? pend.slice(0, 4).map(tarjetaPropuesta) : h`<div class="vacio">${icon('ok')} Nada pendiente. El motor propone cuando las piezas lo demuestran.</div>`}</div>
      ${pend.length > 4 ? h`<a class="btn fant peq" href="#/tesoreria" style="margin-top:10px">Ver las ${pend.length}</a>` : ''}
    </div>
  </section>
  <section class="card"><header>${icon('rayo')}<h3>Flujo del capital · de quién viene, dónde está y qué ha liberado la evidencia</h3><span class="sp"></span><span class="dim" style="font-size:11.5px">tipo de inversor → promoción → tramo → estado</span></header>${sankey(flujo, { h: 380 })}</section>
  <section class="promos">${pr.promociones.map(tarjetaPromo)}</section>
  <section class="dos">
    <div class="card"><header>${icon('mapa')}<h3>Mediterráneo · promociones y rutas de piezas</h3><span class="sp"></span><span class="dim" style="font-size:11px">esquemático</span></header>${mapaMed(pr.promociones)}</div>
    ${labs}
  </section>
  <section class="dos">
    <div class="card"><header>${icon('rayo')}<h3>Flujo del libro en vivo</h3><span class="sp"></span><span class="mono dim">cada línea es un asiento firmado</span></header><div class="feed" id="feed">${S.feed.length ? S.feed.map(lineaFeed) : h`<div class="vacio">Esperando eventos…</div>`}</div></div>
    <div class="card"><header>${icon('capas')}<h3>Ciclo CUEVA · piezas por fase</h3></header>
      <div class="col g6">${S.marco.fases.map((f) => { const n = fases[f.code] || 0; const tot = Math.max(1, ...Object.values(fases)); return h`<div class="fila" title="${f.desc}"><span class="mono" style="width:34px;color:${faseColor(f.code)}">${f.code}</span><span style="width:120px;font-size:12px" class="muted">${FASE_NOMBRE[f.code]}</span><div class="barra sp"><i style="width:${(n / tot) * 100}%;background:${faseColor(f.code)}"></i></div><span class="num" style="width:44px;text-align:right;font-size:12px">${num(n)}</span></div>`; })}</div>
      <hr><div class="fila sep"><span class="eti">Certificadas</span><b class="num">${num(k.certificadas)} / ${num(k.piezas)}</b></div>
      <div class="fila sep" style="margin-top:6px"><span class="eti">Libro</span><span class="mono">${num(k.libro.asientos)} asientos · ${k.libro.sellos} sellos</span></div>
    </div>
  </section>`);
}
const kpi = (t, v, d, ic, dest) => h`<div class="card kpi ${dest ? 'destacada' : ''}">${icon(ic, 'fondo')}<div class="eti">${t}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;

function tarjetaPromo(p) {
  if (p.real) return h`<div class="card promo" data-ir="#/operaciones/${p.id}"><div class="lienzo" style="background:url(${p.imagenes.portada}) center 60%/cover;border-radius:14px"></div><div class="fila sep"><div><h3>${p.nombre}</h3><div class="lugar">${p.lugar}</div></div><span class="pill mint"><span class="pt"></span>real · en estudio</span></div><div class="fila sep" style="font-size:12px"><span class="muted">${p.casas} ${p.casas === 1 ? 'vivienda' : 'viviendas'} Natura · 203 m²</span><span class="mono dim">${p.revision}</span></div><div class="fila sep" style="font-size:12px"><span>Venta <b>${eurK(p.economia.ventas.valor * 100)}</b></span><span>Beneficio <b>${eurK(p.economia.margen.valor * 100)}</b></span></div><div class="dim" style="font-size:12px">Captación no abierta · solo interés no vinculante</div></div>`;
  const fab = p.tramos.find((t) => t.codigo === 'FAB');
  return h`<div class="card promo" data-ir="#/promociones/${p.id}">
    <div class="lienzo">${casaIso({ ...p.casa, progreso: p.progreso, tam: 210 })}</div>
    <div class="fila sep"><div><h3>${p.nombre}</h3><div class="lugar">${p.lugar}</div></div><span class="pill" style="color:${faseColor(p.fase)};background:color-mix(in srgb, ${faseColor(p.fase)} 16%, transparent)"><span class="pt"></span>${p.fase} · ${FASE_NOMBRE[p.fase]}</span></div>
    <div class="fila sep" style="font-size:12px"><span class="muted">${p.casas} casas · ${num(p.casa.m2, 1)} m² · clase ${p.casa.clase}</span><span class="mono dim">${p.genoma}</span></div>
    <div><div class="fila sep" style="font-size:12px;margin-bottom:5px"><span>Captado <b class="num">${eurK(p.captado)}</b> de ${eurK(p.objetivo)}</span><b>${pct(p.pct)}</b></div><div class="barra"><i style="width:${p.pct * 100}%"></i></div></div>
    <div class="fila sep" style="font-size:12px"><span class="muted">Obra ${pct(p.progreso)} · ${num(p.piezas)} piezas</span>${(() => { const c = p.puertas?.find((x) => !x.abierta); return c ? h`<span class="pill amber" title="Puerta GO/NO-GO">${icon('candado', 's')} ${c.que}: ${c.tramo} ${pct(c.actual)}/${pct(c.umbral)}</span>` : h`<span class="pill">${p.inversores} inversores</span>`; })()}</div>
  </div>`;
}
vista.addEventListener('click', (e) => { const a = e.target.closest('[data-ir]'); if (a && !e.target.closest('button,a,input,select')) location.hash = a.dataset.ir; });

function tarjetaPropuesta(p) {
  const evd = p.evidencia;
  return h`<div class="prop" data-prop="${p.id}">
    <div class="fila sep"><span class="pill ${{ hito: 'acc', distribucion: 'mint', derivado: 'amber', laboratorio: 'violet' }[p.tipo] || ''}">${{ hito: 'liberación por hito', distribucion: 'distribución de rentas', derivado: 'Labs · nuevo vehículo', laboratorio: 'Laboratorio · elevación' }[p.tipo] || p.tipo}</span><span class="dim" style="font-size:11px" data-rel="${p.ts}">${rel(p.ts)}</span></div>
    ${p.importe != null ? h`<div class="imp">${eur(p.importe)}</div>` : ''}<div style="font-size:13px">${p.texto}</div>
    ${evd?.tipo === 'piezas' ? h`<div class="evid">${icon('cubo', 's')} Evidencia: <b>${num(evd.piezas)}</b> de ${num(evd.total)} piezas en <b>${nombreEstado(evd.estado)}</b> o después · raíz <span class="mono">${corto(evd.raiz, 14)}</span></div>` : ''}
    <div class="fila"><span class="dim" style="font-size:11px">Propone: ${p.propone} · decide una persona</span><span class="sp"></span>
      ${puede() ? h`<button class="btn fant peq" data-rechazar="${p.id}">Retener</button><button class="btn ok peq" data-aprobar="${p.id}">${icon('ok', 's')} Aprobar</button>` : h`<span class="pill">solo lectura</span>`}</div>
  </div>`;
}
vista.addEventListener('click', async (e) => {
  const a = e.target.closest('[data-aprobar]'), r = e.target.closest('[data-rechazar]');
  if (!a && !r) return;
  const id = (a || r).dataset[a ? 'aprobar' : 'rechazar'];
  try {
    const p = await api(`/space.med/plataforma-en-linea/api/propuestas/${id}/${a ? 'aprobar' : 'rechazar'}`, { metodo: 'POST', cuerpo: { nota: a ? 'Aprobado desde la consola' : 'Retenido para revisión' } });
    toast(a ? (p.tipo === 'derivado' ? `Vehículo abierto a socios: ${p.texto}` : `Aprobada: ${eur(p.importeFinal ?? p.importe)} liberados con evidencia y anotados en el libro`) : 'Propuesta retenida', a ? 'ok' : 'warn');
    refrescar(200);
  } catch (err) { toast(err.message, 'bad'); }
});

const TIPO_COLOR = { pieza: 'var(--acc)', orden: 'var(--mint)', hito: 'var(--amber)', cumplimiento: 'var(--red)', acceso: 'var(--t3)', billetera: 'var(--violet)', libro: 'var(--mint)', auditoria: 'var(--violet)', distribucion: 'var(--mint)', tramo: 'var(--ion)', kyc: 'var(--orange)', fabrica: 'var(--acc)', ecsp: 'var(--amber)', sistema: 'var(--t3)', promocion: 'var(--acc)' };
function textoAsiento(a) {
  const d = a.datos || {};
  switch (a.tipo) {
    case 'pieza.estado': return h`<b>${a.objeto}</b> → ${nombreEstado(d.a)} <span class="dim">· ${d.lector || ''}</span>`;
    case 'pieza.ignorada': return h`<b>${a.objeto}</b> lectura regresiva ignorada <span class="dim">(${nombreEstado(d.a)})</span>`;
    case 'orden.firmada': case 'orden.confirmada': return h`Orden <b>${a.objeto}</b> ${a.tipo.endsWith('firmada') ? 'firmada (en reflexión)' : 'confirmada'} · <b>${d.importe ? eur(d.importe) : ''}</b>`;
    case 'orden.preparada': return h`Orden <b>${a.objeto}</b> preparada · ${d.importe ? eur(d.importe) : ''}`;
    case 'orden.revocada': return h`Orden <b>${a.objeto}</b> revocada (reflexión)`;
    case 'hito.propuesto': return h`Hito <b>${a.objeto}</b> propuesto · ${eur(d.importe || 0)}`;
    case 'hito.liberado': return h`Liberados <b>${eur(d.importe || 0)}</b> · ${a.objeto}`;
    case 'acceso.entrada': return h`Entrada de <b>${a.actor}</b> (${d.canal})`;
    case 'billetera.vinculada': return h`Billetera ${corto(d.direccion)} vinculada con firma`;
    default: return h`<b>${a.tipo}</b> ${a.objeto || ''}`;
  }
}
const lineaFeed = (a) => h`<div class="it" data-asiento="${a.n}"><span class="t">${hora(a.ts)}</span><span class="dot" style="background:${TIPO_COLOR[a.tipo.split('.')[0]] || 'var(--acc)'}"></span><span>${textoAsiento(a)}</span><span class="h">#${a.n}</span></div>`;

// ———————————————————————————— PROMOCIONES ————————————————————————————
async function vPromociones({ arg, g, q }) {
  if (arg) return vPromo(arg, g, q);
  const pr = await api('/space.med/plataforma-en-linea/api/promociones');
  pinta(g, h`<div class="fila sep"><p class="muted" style="margin:0">Cada promoción es una casa EDRO de la Galaxia CUEVA repetida en su parcela. El capital entra por tramos del ciclo C01–C09 y sale de custodia cuando las piezas lo demuestran.</p></div>
  <section class="promos">${pr.promociones.map(tarjetaPromo)}</section>
  <div class="card"><header>${icon('capas')}<h3>Tramos de todas las promociones</h3></header>${tablaTramos(pr.promociones.flatMap((p) => p.tramos.map((t) => ({ ...t, promoNombre: p.nombre }))), true)}</div>`);
}

function tablaTramos(tramos, conPromo = false) {
  return h`<div class="tabla-env"><table class="tabla"><thead><tr>${conPromo ? h`<th>Promoción</th>` : ''}<th>Tramo</th><th>Fases</th><th class="num">Objetivo</th><th style="width:170px">Captado</th><th class="num">Custodia</th><th class="num">Liberado</th><th class="num">Retorno</th><th>Riesgo</th><th>Hitos</th><th>Estado</th></tr></thead><tbody>
  ${tramos.map((t) => h`<tr class="clic" data-ir="#/promociones/${t.promo}">${conPromo ? h`<td><b>${t.promoNombre}</b></td>` : ''}
    <td><div class="fila"><span style="width:9px;height:9px;border-radius:3px;background:${tramoColor(t.color)}"></span><b>${t.codigo}</b><span class="muted">${t.nombre}</span></div></td>
    <td><span class="mono dim">${t.fases.join(' ')}</span></td><td class="num">${eurK(t.objetivo)}</td>
    <td><div class="fila g6"><div class="barra sp"><i style="width:${t.pct * 100}%;background:${tramoColor(t.color)}"></i></div><span class="num" style="font-size:12px;width:40px;text-align:right">${pct(t.pct)}</span></div></td>
    <td class="num">${eurK(t.custodia)}</td><td class="num">${eurK(t.liberado)}</td><td class="num">${num(t.retorno.valor, 1)} % ${ev(t.retorno.evidencia, t.retorno.fuente)}</td><td>${riesgo(t.riesgo)}</td>
    <td class="num">${typeof t.hitos === 'number' ? `${t.hitosHechos}/${t.hitos}` : `${t.hitos.filter((x) => x.estado === 'aprobado').length}/${t.hitos.length}`}</td>
    <td>${pillEstadoTramo(t.estado)}</td></tr>`)}
  </tbody></table></div>`;
}
const pillEstadoTramo = (e) => h`<span class="pill ${{ abierto: 'acc', cerrado: 'mint', amortizado: '' }[e]}">${e}</span>`;

async function vPromo(id, g, q) {
  const p = await api(`/space.med/plataforma-en-linea/api/promociones/${id}?piezas=1`);
  S.promo = p;
  const porCasa = agrupar(p.listaPiezas, (x) => x.casa);
  S.cacheCasas = porCasa;
  const filtroCasa = q.get('casa');
  const fCasa = filtroCasa ? p.listaPiezas.filter((x) => String(x.casa) === filtroCasa) : p.listaPiezas;
  const e = p.economia;
  pinta(g, h`
  <a href="#/promociones" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Promociones</a>
  <section class="card cabecera-promo">
    <div style="display:grid;place-items:center">${casaIso({ ...p.casa, piezas: porCasa[Math.ceil(p.casas / 2)] || null, progreso: p.progreso, tam: 290 })}</div>
    <div>
      <div class="fila wrap"><span class="pill" style="color:${faseColor(p.fase)};background:color-mix(in srgb, ${faseColor(p.fase)} 16%, transparent)"><span class="pt"></span>${p.fase} · ${FASE_NOMBRE[p.fase]}</span><span class="pill">${p.modelo === 'renta' ? 'build-to-rent' : 'promoción para venta'}</span><span class="pill mono">${p.genoma}</span>${ev(p.casa.evidencia, p.casa.fuente)}</div>
      <h2 style="margin-top:10px">${p.nombre}</h2><div class="muted">${p.lugar} · ${p.lema}</div>
      <div class="specs">
        ${spec(p.casas, 'casas')}${spec(num(p.casa.m2, 1) + " m²", 'útiles/casa')}${spec(p.casa.dormitorios + ' + ' + p.casa.banos, 'dorm. + baños')}${spec(p.casa.plantas, 'plantas')}${spec(p.casa.clase + ' · ' + p.casa.kwh, 'clase · kWh/m²')}${spec(p.casa.ancho + ' × ' + p.casa.fondo + ' m', 'huella en trama')}${spec(num(p.piezas), 'piezas J')}${spec(p.inversores, 'inversores')}
      </div>
      <div style="margin-top:16px"><div class="fila sep" style="font-size:13px;margin-bottom:6px"><span>Captado <b>${eur(p.captado)}</b> de ${eur(p.objetivo)}</span><span>custodia <b>${eurK(p.custodia)}</b> · liberado <b>${eurK(p.liberado)}</b></span></div><div class="barra"><i style="width:${p.pct * 100}%"></i></div></div>
      ${p.puertas?.length ? h`<div class="fila wrap" style="margin-top:12px"><span class="eti" title="Capa 07 · Rules / Intelligence: el capital gobierna el flujo físico">Puertas GO/NO-GO</span>${p.puertas.map((x) => h`<span class="pill ${x.abierta ? 'mint' : 'amber'}" title="Ninguna pieza pasa de «${nombreEstado(x.limite)}» hasta que el tramo ${x.tramo} llegue al ${pct(x.umbral)}">${icon(x.abierta ? 'ok' : 'candado', 's')} ${x.que} · ${x.tramo} ${pct(x.actual)} / ${pct(x.umbral)}</span>`)}${ev('concepto', 'umbrales de space.med')}</div>` : ''}
    </div>
  </section>
  <section class="card"><header>${icon('capas')}<h3>Ciclo CUEVA C01 → C09 · piezas por fase</h3><span class="sp"></span><span class="pill">${pct(p.progreso)} de la obra</span></header>
    <div class="ciclo">${S.marco.fases.map((f) => { const n = p.fase === 'C09' ? (f.code === 'C09' ? p.porFase.C08 : f.code === 'C08' ? 0 : p.porFase[f.code] || 0) : p.porFase[f.code] || 0; return h`<div class="f ${p.fase === f.code ? 'act' : ''} ${n ? '' : 'vacia'}" style="--c:${faseColor(f.code)}" title="${f.desc}"><b style="color:${faseColor(f.code)}">${f.code}</b><span>${FASE_NOMBRE[f.code]}</span><em>${num(n)}</em></div>`; })}</div>
  </section>
  <section class="dos">
    <div class="card"><header>${icon('fabrica')}<h3>Fábrica en vivo · casa a casa</h3><span class="sp"></span><span class="vivo" id="vivoCasas">piezas</span></header>
      <div class="casas" id="casas">${Array.from({ length: p.casas }, (_, i) => casaMini(p, i + 1, porCasa[i + 1]))}</div>
      <div class="leyenda" style="margin-top:12px"><span><i style="border:1px dashed var(--line2)"></i>plano</span>${['C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08'].map((f) => h`<span><i style="background:${faseColor(f)}"></i>${FASE_NOMBRE[f]}</span>`)}</div>
    </div>
    <div class="card"><header>${icon('euro')}<h3>Economía de la promoción</h3></header>
      <div class="econ">${Object.entries(e).map(([k, c]) => h`<div class="l"><span>${{ obra: 'Obra industrializada', suelo: 'Suelo', proyecto: 'Proyecto y licencias', ventas: 'Ventas previstas', comercial: 'Comercialización', costeTotal: 'Coste total', margen: 'Margen', rentaAnual: 'Renta anual', gastosOperacion: 'Gastos de operación' }[k] || k}<span class="f">${c.fuente}</span></span><span class="fila g6"><b class="num">${k === 'gastosOperacion' ? pct(c.valor) : eur(c.valor * 100)}</b>${c.sobreVentas ? h`<span class="pill mint">${num(c.sobreVentas, 1)} %</span>` : ''}${ev(c.evidencia, c.fuente)}</span></div>`)}</div>
      ${p.completa ? h`<div class="prop" style="margin-top:14px"><div class="eti">Inversión en la promoción completa</div><div class="fila sep"><b style="font-size:18px">${num(p.completa.retorno, 2)} % objetivo</b>${riesgo(p.completa.riesgo)}</div><div class="dim" style="font-size:11.5px">${p.completa.fuente} ${ev('concepto')}</div></div>` : ''}
    </div>
  </section>
  <section class="card"><header>${icon('billetera')}<h3>Tramos e hitos de liberación por evidencia</h3></header>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(330px,1fr))">${p.tramos.map(tarjetaTramo)}</div>
  </section>
  <section class="dos">
    <div class="card" id="escenarios"><header>${icon('alerta')}<h3>Escenarios de estrés y cascada de pagos</h3><span class="sp"></span>${ev('concepto', 'motor financiero de space.med')}</header>
      ${p.modelo === 'venta' ? h`<div class="grid" style="grid-template-columns:1fr 1fr;gap:14px">${deslizador('precio', 'Precio de venta', 0, -40, 20, 1, '%')}${deslizador('absorcion', 'Viviendas vendidas', 100, 40, 100, 1, '%')}${deslizador('retraso', 'Retraso de obra', 0, 0, 24, 1, 'meses')}${deslizador('sobrecoste', 'Sobrecoste de obra', 0, 0, 30, 1, '%')}</div>
        <div class="fila sep" style="margin:14px 0 4px"><span class="eti">Prelación: primero la deuda con garantía de piezas, al final el capital</span><span class="eti">cobra · cubre</span></div><div id="cascadaOut"></div><p class="dim" style="font-size:11.5px;margin:10px 0 0" id="colchon"></p>`
      : h`<div class="grid" style="grid-template-columns:1fr 1fr;gap:14px">${deslizador('renta', 'Variación de la renta', 0, -30, 20, 1, '%')}${deslizador('ocupacion', 'Ocupación', 96, 50, 100, 1, '%')}</div><div class="metricas" style="margin-top:14px" id="rentaOut"></div>`}
    </div>
    <div class="card"><header>${icon('chispa')}<h3>Labs sobre esta promoción</h3><span class="beta">beta</span></header><div id="labsPromo" class="col g6"><div class="esq"></div></div></div>
  </section>
  <section class="card"><header>${icon('cubo')}<h3>Piezas trazadas</h3><span class="sp"></span>
    <div class="chips"><a class="chip ${!filtroCasa ? 'on' : ''}" href="#/promociones/${id}">todas</a>${Array.from({ length: p.casas }, (_, i) => h`<a class="chip ${filtroCasa == i + 1 ? 'on' : ''}" href="#/promociones/${id}?casa=${i + 1}">C${String(i + 1).padStart(2, '0')}</a>`)}</div></header>
    <div class="tabla-env" style="max-height:420px"><table class="tabla"><thead><tr><th>Pieza</th><th>Casa</th><th>Elemento</th><th>Placa</th><th>Tag UHF</th><th>Estado (Manager)</th><th>Fase</th><th>Último cambio</th></tr></thead><tbody>
      ${fCasa.slice(0, 400).map((x) => h`<tr class="clic" data-pieza="${x.id}"><td class="mono">${x.id}</td><td>C${String(x.casa).padStart(2, '0')}</td><td>${x.tipo} <span class="dim">${x.nivel}</span></td><td><b>${x.nombreJ}</b></td><td class="mono dim">${x.tag}</td><td><span class="fila g6"><span style="width:8px;height:8px;border-radius:50%;background:${faseColor(faseDeEstado(x.estado))}"></span>${nombreEstado(x.estado)} <span class="dim">(${x.orden})</span></span></td><td style="color:${faseColor(faseDeEstado(x.estado))}">${faseDeEstado(x.estado)}</td><td class="dim" data-rel="${x.ts}">${rel(x.ts)}</td></tr>`)}
    </tbody></table></div>
    <p class="dim" style="font-size:11.5px;margin:10px 0 0">Despiece orientativo sobre la Serie J (concepto): el real lo calcula y lo confirma una persona en el Studio. Los estados siguen la cápsula <span class="mono">proceso/estados-pieza@1.0.0</span>: una pieza avanza o se queda, nunca retrocede.</p>
  </section>`);
  if (g !== generacion) return;
  enlazarEscenarios(p);
  api('/space.med/plataforma-en-linea/api/labs/vehiculos').then(({ vehiculos }) => {
    const l = vehiculos.filter((v) => v.promos.includes(p.id));
    const el = $('#labsPromo'); if (!el) return;
    el.innerHTML = String(l.length ? h`${l.map((v) => h`<div class="prop clic" data-ir="#/labs/${v.id}" style="cursor:pointer"><div class="fila sep"><b>${v.nombre}</b>${pillEstadoV(v.estado)}</div><div class="fila sep" style="font-size:12px"><span class="dim">${v.modelo} · ${v.socios} socios</span><span>TIR ${pctTir(v.tir)}</span></div>${v.estado !== 'interes' ? h`<div class="barra fina"><i style="width:${v.pct * 100}%"></i></div>` : ''}</div>`)}` : h`<div class="vacio">Aún no hay modelos derivados sobre esta promoción.</div>`);
  });
}
/** la cascada se recalcula en el navegador con el mismo motor que usa el servidor (finanzas.mjs) */
export function datosCascada(p) {
  return { economia: Object.fromEntries(Object.entries(p.economia).map(([k, c]) => [k, c.valor])), tramos: p.tramos.map((t) => ({ codigo: t.codigo, nombre: t.nombre, objetivo: t.objetivo / 100, retorno: t.retorno.valor, plazo: t.plazo })) };
}
function enlazarEscenarios(p) {
  const raiz = $('#escenarios'); if (!raiz) return;
  if (p.modelo === 'venta') {
    const datos = datosCascada(p);
    enlazarDeslizadores(raiz, (e) => {
      const c = cascada(datos, e);
      $('#cascadaOut').innerHTML = String(filasCascada(c));
      $('#colchon').innerHTML = String(h`Margen de caída del precio antes de que cada tramo pierda capital: ${c.filas.map((f) => h`<b>${f.codigo}</b> ${num(Math.max(0, -f.colchonPrecio), 0)} %`).reduce((a, x, i) => h`${a}${i ? ' · ' : ''}${x}`, '')}`);
    });
  } else {
    const ope = p.tramos.find((t) => t.codigo === 'OPE');
    enlazarDeslizadores(raiz, (e) => {
      const r = estresRenta({ rentaAnual: p.economia.rentaAnual.valor, gastos: p.economia.gastosOperacion.valor, capital: ope.objetivo / 100 }, e);
      $('#rentaOut').innerHTML = String(h`<div><b>${eurK(r.rentaNeta * 100)}</b><span>renta neta/año</span></div><div><b class="${r.rendimiento >= ope.retorno.valor / 100 ? 'ok' : 'warn'}">${pctTir(r.rendimiento)}</b><span>rendimiento del tramo OPE</span></div><div><b>${num(ope.retorno.valor, 1)} %</b><span>objetivo</span></div>`);
    });
  }
}
const spec = (b, s) => h`<div class="spec"><b class="num">${b}</b><span>${s}</span></div>`;
const agrupar = (l, f) => l.reduce((a, x) => { (a[f(x)] ||= []).push(x); return a; }, {});
function casaMini(p, n, piezas) {
  const prog = piezas ? piezas.reduce((a, x) => a + x.orden, 0) / (piezas.length * 17) : 0;
  return h`<div class="casa" id="casa-${n}" data-ir="#/promociones/${p.id}?casa=${n}"><div class="cn"><b>C${String(n).padStart(2, '0')}</b><span>${pct(prog)}</span></div>${casaIso({ ...p.casa, piezas, tam: 130, trama: false })}</div>`;
}
function tarjetaTramo(t) {
  return h`<div class="prop" style="background:var(--s1)">
    <div class="fila sep"><div class="fila"><span style="width:10px;height:10px;border-radius:3px;background:${tramoColor(t.color)}"></span><b>${t.codigo} · ${t.nombre}</b></div>${pillEstadoTramo(t.estado)}</div>
    <div class="fila sep" style="font-size:12px"><span class="muted">${t.tipo} · ${t.plazo} meses</span><span>${num(t.retorno.valor, 1)} % ${ev(t.retorno.evidencia, t.retorno.fuente)}</span></div>
    <div class="dim" style="font-size:11.5px">${icon('escudo', 's')} ${t.garantia}</div>
    <div><div class="fila sep" style="font-size:12px;margin-bottom:4px"><span>${eurK(t.captado)} / ${eurK(t.objetivo)} · ${t.inversores} inv.</span><span>custodia ${eurK(t.custodia)}</span></div>
      <div class="barra"><i style="width:${t.pct * 100}%;background:${tramoColor(t.color)}"></i></div>
      <div class="barra fina" style="margin-top:4px" title="liberado / captado"><i style="width:${t.confirmado ? (t.liberado / t.confirmado) * 100 : 0}%;background:var(--mint)"></i></div></div>
    <div>${t.hitos.map((x) => h`<div class="hito ${x.estado}"><span class="ck">${x.estado === 'aprobado' ? icon('ok', 's') : x.estado === 'propuesto' ? '!' : x.estado === 'retenido' ? icon('x', 's') : ''}</span>
      <div><div style="font-size:12.5px">${x.nombre} <span class="dim">· ${x.pct} %</span></div>
      <div class="dim" style="font-size:11px">${x.progreso.tipo === 'piezas' ? h`${num(x.progreso.piezas)}/${num(x.progreso.total)} en ${nombreEstado(x.progreso.estado)}+ (${pct(x.progreso.actual)} de ${pct(x.progreso.fraccion)})` : h`evidencia: ${x.progreso.que}`}${x.liberado ? h` · liberados ${eurK(x.liberado)}` : ''}</div></div>
      ${x.estado === 'pendiente' && x.cond.tipo === 'manual' && puede() && t.estado !== 'amortizado' ? h`<button class="btn sec peq" data-hito="${x.id}" data-que="${x.cond.que}">Aportar evidencia</button>` : x.estado === 'propuesto' ? h`<a class="pill amber" href="#/tesoreria">por aprobar</a>` : h`<span></span>`}</div>`)}</div>
  </div>`;
}
vista.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-hito]'); if (!b) return;
  const m = modal(String(h`<h2 style="font-size:19px">Liberar hito con evidencia documental</h2><p class="muted">El hito pide: <b>${b.dataset.que}</b>. Indica la referencia del documento (se guarda su huella SHA-256 en el libro).</p>
    <label class="campo">Referencia de la evidencia<input id="evRef" placeholder="p. ej. Nota simple 2026/18432 · Registro de Llucmajor"></label>
    <div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn ok" id="evOk">${icon('sello', 's')} Aprobar y liberar</button></div>`));
  $('#evRef', m.el).focus();
  $('#evOk', m.el).onclick = async () => { try { const r = await api(`/space.med/plataforma-en-linea/api/hitos/${b.dataset.hito}/aprobar`, { metodo: 'POST', cuerpo: { evidencia: $('#evRef', m.el).value } }); m.cerrar(); toast(`Hito aprobado: ${eur(r.liberado)} liberados`, 'ok'); refrescar(100); } catch (err) { toast(err.message, 'bad'); } };
});
vista.addEventListener('click', (e) => { const r = e.target.closest('[data-pieza]'); if (r) verPieza(r.dataset.pieza); });

async function verPieza(id) {
  try {
    const x = await api('/space.med/plataforma-en-linea/api/piezas/' + id);
    modal(String(h`<div class="fila sep"><div><div class="eti">Pasaporte de la pieza (DPP)</div><h2 style="font-size:21px">${x.id}</h2></div><button class="btn fant peq" data-cerrar>${icon('x', 's')}</button></div>
      <div class="specs">${spec(x.nombreJ, 'placa serie J')}${spec(x.tipo, x.nivel)}${spec('C' + String(x.casa).padStart(2, '0'), x.promocion.nombre)}${spec(x.fase, FASE_NOMBRE[x.fase])}</div>
      <div class="dato" style="margin-top:12px"><span>Tag UHF (EPC)</span><span class="mono">${x.tag}</span></div><div class="dato"><span>Huella del DPP</span><span class="mono">${corto(x.huellaDpp, 20)}</span></div>
      <h3 class="eti" style="margin:16px 0 8px">Historial de estados (Manager)</h3>
      <div class="col g4">${x.hist.slice().reverse().map(([e, ts]) => h`<div class="fila" style="font-size:12.5px"><span style="width:9px;height:9px;border-radius:50%;background:${faseColor(faseDeEstado(e))}"></span><b style="width:210px">${nombreEstado(e)}</b><span class="dim">${fechaHora(ts)}</span></div>`)}</div>
      <h3 class="eti" style="margin:16px 0 8px">Asientos en el libro</h3>
      <div class="col g4">${x.asientos.length ? x.asientos.map((a) => h`<div class="fila" style="font-size:12px"><span class="mono">#${a.n}</span><span>${a.tipo}</span><span class="dim">${a.datos.lector || ''}</span><span class="sp"></span><span class="mono dim">${corto(a.hash, 12)}</span></div>`) : h`<span class="dim">Estados de la siembra inicial: anotados en el lote <span class="mono">piezas.lote</span>.</span>`}</div>`), { ancho: 640 });
  } catch (e) { toast(e.message, 'bad'); }
}

// ———————————————————————————— INVERSORES ————————————————————————————
async function vInversores({ arg, q, g }) {
  if (arg) return vInversor(arg, g);
  const filtros = { tipo: q.get('tipo') || '', kyc: q.get('kyc') || '', q: q.get('q') || '' };
  const r = await api('/space.med/plataforma-en-linea/api/inversores?' + new URLSearchParams(Object.entries(filtros).filter(([, v]) => v)));
  const l = r.inversores.sort((a, b) => b.invertido - a.invertido);
  const enlace = (k, v) => '#/inversores?' + new URLSearchParams(Object.entries({ ...filtros, [k]: filtros[k] === v ? '' : v }).filter(([, x]) => x));
  pinta(g, h`<div class="fila wrap">
    <div class="chips">${['minorista', 'sofisticado', 'institucional'].map((t) => h`<a class="chip ${filtros.tipo === t ? 'on' : ''}" href="${enlace('tipo', t)}">${t}</a>`)}</div>
    <div class="chips">${['verificado', 'pendiente', 'revision'].map((t) => h`<a class="chip ${filtros.kyc === t ? 'on' : ''}" href="${enlace('kyc', t)}">KYC ${t}</a>`)}</div>
    <span class="sp"></span>${filtros.q ? h`<span class="pill acc">«${filtros.q}» <a href="${enlace('q', filtros.q)}">${icon('x', 's')}</a></span>` : ''}<span class="dim">${l.length} inversores · ${eurK(l.reduce((a, x) => a + x.invertido, 0))} vivos</span></div>
  <div class="card" style="padding:6px 8px"><div class="tabla-env" style="max-height:calc(100vh - 230px)"><table class="tabla"><thead><tr><th>Inversor</th><th>Tipo</th><th>País</th><th>KYC</th><th>Prueba ECSP</th><th>Billeteras</th><th class="num">Invertido</th><th class="num">Posiciones</th><th>Alertas</th><th>Alta</th></tr></thead><tbody>
    ${l.map((x) => h`<tr class="clic" data-ir="#/inversores/${x.id}"><td><div class="fila"><div class="av ${x.color}">${iniciales(x.nombre)}</div><div><b>${x.nombre}</b>${x.demo ? h` <span class="pill acc">demo app</span>` : ''}<div class="dim" style="font-size:11.5px">${x.email}</div></div></div></td>
      <td>${pillTipo(x.tipo)}</td><td>${x.pais}</td><td>${pillKyc(x.kyc.estado)}</td><td>${x.tipo === 'minorista' ? (x.test?.superado ? h`<span class="pill mint">${x.test.puntos}/${x.test.de}</span>` : h`<span class="pill amber">pendiente</span>`) : h`<span class="dim">no aplica</span>`}</td>
      <td>${x.billeteras.length ? x.billeteras.map((b) => h`<span class="pill ${b.verificada ? 'violet' : 'amber'} mono" title="${b.direccion}">${b.verificada ? icon('ok', 's') : '!'} ${corto(b.direccion, 6)}</span> `) : h`<span class="dim">—</span>`}</td>
      <td class="num"><b>${eurK(x.invertido)}</b></td><td class="num">${x.posiciones}</td><td>${x.alertas ? h`<span class="pill red">${x.alertas}</span>` : ''}${x.pep ? h` <span class="pill red">PEP</span>` : ''}</td><td class="dim">${fecha(x.alta)}</td></tr>`)}
  </tbody></table></div></div>`);
}
const pillTipo = (t) => h`<span class="pill ${{ minorista: '', sofisticado: 'ion', institucional: 'violet' }[t]}">${t}</span>`;
const pillKyc = (e) => h`<span class="pill ${{ verificado: 'mint', pendiente: 'amber', revision: 'orange', rechazado: 'red' }[e]}"><span class="pt"></span>${e}</span>`;
const pillOrden = (e) => h`<span class="pill ${{ confirmada: 'mint', en_reflexion: 'amber', revocada: 'red', preparada: '', caducada: '', anulada: '' }[e]}">${{ en_reflexion: 'en reflexión' }[e] || e}</span>`;

async function vInversor(id, g) {
  const x = await api('/space.med/plataforma-en-linea/api/inversores/' + id);
  const c = x.cartera;
  pinta(g, h`<a href="#/inversores" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Inversores</a>
  <section class="ficha-inv">
    <div class="col g16">
      <div class="card"><div class="fila"><div class="av ${x.color}" style="width:54px;height:54px;font-size:18px;border-radius:16px">${iniciales(x.nombre)}</div><div><h2 style="font-size:20px">${x.nombre}</h2><div class="dim">${x.id} · ${x.email}</div></div></div>
        <div class="fila wrap" style="margin-top:12px">${pillTipo(x.tipo)}${pillKyc(x.kyc.estado)}${x.pep ? h`<span class="pill red">PEP</span>` : ''}${!x.origenFondos ? h`<span class="pill amber">sin origen de fondos</span>` : ''}</div>
        <div style="margin-top:12px">
          <div class="dato"><span>País</span><span>${x.pais}</span></div><div class="dato"><span>Patrimonio declarado</span><span class="num">${eur(x.patrimonio)}</span></div>
          <div class="dato"><span>Umbral de aviso ECSP</span><span class="num">${eur(Math.max(100000, Math.round(x.patrimonio * 0.05)))}</span></div>
          <div class="dato"><span>KYC</span><span>nivel ${x.kyc.nivel} · ${x.kyc.proveedor} · ${fecha(x.kyc.fecha)}</span></div>
          <div class="dato"><span>Prueba de conocimientos</span><span>${x.test?.superado ? `superada ${x.test.puntos}/${x.test.de}` : 'pendiente'}</span></div>
          <div class="dato"><span>Saldo en cuenta</span><span class="num">${eur(x.saldo)}</span></div><div class="dato"><span>Alta</span><span>${fecha(x.alta)}</span></div>
        </div>
        ${x.nota ? h`<p class="dim" style="font-size:12px">${x.nota}</p>` : ''}
        ${puede() ? h`<div class="cta-fila" style="margin-top:12px"><button class="btn ok peq" data-kyc="verificado">${icon('ok', 's')} Verificar KYC</button><button class="btn sec peq" data-kyc="revision">A revisión</button><button class="btn fant peq" data-kyc="rechazado">Rechazar</button></div>` : ''}
        <a class="btn med bloque" style="margin-top:12px" href="/space.med/plataforma-en-linea/app/?como=${x.id}" target="_blank">${icon('ojo', 's')} Ver su app (dev · queda en el libro)</a>
      </div>
      <div class="card"><header>${icon('billetera')}<h3>Billeteras</h3></header>${x.billeteras.length ? x.billeteras.map((b) => h`<div class="prop" style="margin-bottom:8px"><div class="fila sep"><span class="mono" style="font-size:11.5px">${b.direccion}</span>${b.verificada ? h`<span class="pill mint">${icon('ok', 's')} firma</span>` : h`<span class="pill amber">sin firma</span>`}</div><div class="dim" style="font-size:11.5px">${b.tipo} · ${b.red} · vinculada ${fecha(b.vinculada)}${b.prueba ? ' · prueba EIP-4361 guardada' : ''}</div></div>`) : h`<div class="vacio">Sin billeteras</div>`}</div>
    </div>
    <div class="col g16">
      <section class="kpis" style="grid-template-columns:repeat(4,1fr)">${kpi('Valor vivo', eurK(c.total), 'capital + devengado', 'euro', true)}${kpi('Invertido', eurK(c.invertido), `${c.posiciones.length} posiciones`, 'capas')}${kpi('Devengado', eurK(c.devengado), 'concepto', 'grafica')}${kpi('Distribuido', eurK(c.distribuido), 'rentas pagadas', 'sello')}</section>
      <div class="card"><header>${icon('capas')}<h3>Posiciones</h3></header><div class="tabla-env"><table class="tabla"><thead><tr><th>Posición</th><th>Promoción · tramo</th><th class="num">Importe</th><th class="num">Valor</th><th>Liberado del tramo</th><th>Estado</th><th>Desde</th></tr></thead><tbody>
        ${c.posiciones.map((p) => h`<tr><td class="mono">${p.id}</td><td><b>${p.promo.nombre}</b> · ${p.tramo.codigo} ${p.tramo.nombre}</td><td class="num">${eur(p.importe)}</td><td class="num">${eur(p.valor)}</td><td style="width:140px"><div class="barra fina"><i style="width:${p.liberadoPct * 100}%;background:var(--mint)"></i></div></td><td>${h`<span class="pill ${{ viva: 'mint', reflexion: 'amber', amortizada: '' }[p.estado]}">${p.estado}</span>`}</td><td class="dim">${fecha(p.desde)}</td></tr>`)}
      </tbody></table></div></div>
      <div class="dos-igual">
        <div class="card"><header>${icon('euro')}<h3>Órdenes</h3></header><div class="col g6" style="max-height:300px;overflow:auto">${x.ordenes.map((o) => h`<div class="fila clic" data-orden="${o.id}" style="font-size:12.5px;cursor:pointer"><span class="mono">${o.id}</span><span class="dim">${fecha(o.creada)}</span><span class="sp"></span><b class="num">${eur(o.importe)}</b>${pillOrden(o.estado)}</div>`)}</div></div>
        <div class="card"><header>${icon('libro')}<h3>Rastro en el libro</h3></header><div class="col g4" style="max-height:300px;overflow:auto">${x.asientos.map((a) => h`<div class="fila" style="font-size:12px" data-asiento="${a.n}"><span class="mono">#${a.n}</span><span>${a.tipo}</span><span class="sp"></span><span class="dim">${fecha(a.ts)}</span></div>`)}</div></div>
      </div>
      ${x.alertasLista.length ? h`<div class="card"><header>${icon('alerta')}<h3>Alertas</h3></header>${x.alertasLista.map(lineaAlerta)}</div>` : ''}
    </div>
  </section>`);
  $$('[data-kyc]').forEach((b) => b.onclick = async () => { try { await api(`/space.med/plataforma-en-linea/api/inversores/${id}/kyc`, { metodo: 'POST', cuerpo: { estado: b.dataset.kyc } }); toast('KYC actualizado y anotado en el libro', 'ok'); navegar(); } catch (e) { toast(e.message, 'bad'); } });
}

// ———————————————————————————— ÓRDENES ————————————————————————————
async function vOrdenes({ q, g }) {
  const est = q.get('estado') || '';
  const r = await api('/space.med/plataforma-en-linea/api/ordenes' + (est ? '?estado=' + est : ''));
  pinta(g, h`<div class="fila"><div class="chips">${['', 'confirmada', 'en_reflexion', 'revocada'].map((e) => h`<a class="chip ${est === e ? 'on' : ''}" href="#/ordenes${e ? '?estado=' + e : ''}">${e ? ({ en_reflexion: 'en reflexión' }[e] || e) : 'todas'}</a>`)}</div><span class="sp"></span><span class="dim">ECSP: los minoristas tienen 4 días para revocar · la firma con billetera es EIP-191 verificada en el servidor</span></div>
  <div class="card" style="padding:6px 8px"><div class="tabla-env" style="max-height:calc(100vh - 220px)"><table class="tabla"><thead><tr><th>Orden</th><th>Fecha</th><th>Inversor</th><th>Promoción · tramos</th><th class="num">Importe</th><th>Pago</th><th>Firma</th><th>Estado</th><th>Reflexión</th></tr></thead><tbody>
  ${r.ordenes.map((o) => h`<tr class="clic" data-orden="${o.id}"><td class="mono">${o.id}</td><td class="dim">${fechaHora(o.firmada || o.creada)}</td><td>${o.nombre}</td><td><b>${o.promoNombre}</b> <span class="dim">${o.modalidad === 'completa' ? 'promoción completa · ' : ''}${o.reparto.map((x) => x.tramo.split('-')[1]).join(' + ')}</span></td><td class="num"><b>${eur(o.importe)}</b></td><td>${{ sepa: 'SEPA', eurc: h`<span class="pill violet">EURC</span>`, saldo: 'saldo' }[o.metodo]}</td>
    <td>${o.firma?.tipo === 'eip191' ? h`<span class="pill violet mono" title="${o.firma.direccion}">${icon('llave', 's')} ${corto(o.firma.direccion, 6)}</span>` : h`<span class="dim">${o.firma?.tipo || '—'}</span>`}</td><td>${pillOrden(o.estado)}</td><td class="dim">${o.estado === 'en_reflexion' ? h`<span data-rel="${o.reflexionHasta}">${rel(o.reflexionHasta)}</span>` : ''}</td></tr>`)}
  </tbody></table></div></div>`);
}
vista.addEventListener('click', (e) => { const r = e.target.closest('[data-orden]'); if (r) verOrden(r.dataset.orden); });
async function verOrden(id) {
  const r = await api('/space.med/plataforma-en-linea/api/ordenes');
  const o = r.ordenes.find((x) => x.id === id); if (!o) return toast('Orden no encontrada', 'bad');
  const lib = await api('/space.med/plataforma-en-linea/api/libro?objeto=' + id + '&limite=20');
  modal(String(h`<div class="fila sep"><div><div class="eti">Orden de inversión</div><h2 style="font-size:21px">${o.id}</h2></div>${pillOrden(o.estado)}</div>
    <div class="dato"><span>Inversor</span><span>${o.nombre}</span></div><div class="dato"><span>Promoción</span><span>${o.promoNombre} · ${o.modalidad}</span></div>
    ${o.reparto.map((x) => h`<div class="dato"><span>${x.tramo}</span><span class="num">${eur(x.importe)}</span></div>`)}
    <div class="dato"><span>Total</span><b class="num">${eur(o.importe)}</b></div><div class="dato"><span>Pago</span><span>${o.metodo}${o.pago?.tx ? h` · <span class="mono">${corto(o.pago.tx, 12)}</span>` : o.pago?.referencia ? ' · ' + o.pago.referencia : ''}</span></div>
    <div class="dato"><span>Firma</span><span class="mono" style="font-size:11px">${o.firma?.tipo === 'eip191' ? o.firma.direccion : o.firma?.tipo}</span></div>
    ${o.huella ? h`<div class="dato"><span>Huella</span><span class="mono" style="font-size:11px">${corto(o.huella, 24)}</span></div>` : ''}
    ${o.avisos?.length ? h`<h3 class="eti" style="margin:14px 0 6px">Avisos mostrados al inversor</h3>${o.avisos.map((a) => h`<div class="dim" style="font-size:12px;margin-bottom:6px">• ${a.texto} ${ev(a.evidencia, a.fuente)}</div>`)}` : ''}
    ${o.mensaje ? h`<h3 class="eti" style="margin:14px 0 6px">Mensaje firmado</h3><pre class="json">${o.mensaje}</pre>` : ''}
    <h3 class="eti" style="margin:14px 0 6px">Asientos</h3>${lib.asientos.map((a) => h`<div class="fila" style="font-size:12px" data-asiento="${a.n}"><span class="mono">#${a.n}</span><span>${a.tipo}</span><span class="sp"></span><span class="mono dim">${corto(a.hash, 12)}</span></div>`)}`), { ancho: 620 });
}

// ———————————————————————————— TESORERÍA ————————————————————————————
async function vTesoreria({ g }) {
  const [t, prop] = await Promise.all([api('/space.med/plataforma-en-linea/api/tesoreria'), api('/space.med/plataforma-en-linea/api/propuestas')]);
  const pend = prop.propuestas.filter((p) => p.estado === 'pendiente' && p.tipo !== 'laboratorio'), hechas = prop.propuestas.filter((p) => p.estado !== 'pendiente' && p.tipo !== 'laboratorio');
  const tot = t.tramos.reduce((a, x) => ({ captado: a.captado + x.captado, custodia: a.custodia + x.custodia, liberado: a.liberado + x.liberado, reflexion: a.reflexion + x.reflexion }), { captado: 0, custodia: 0, liberado: 0, reflexion: 0 });
  pinta(g, h`<section class="kpis" style="grid-template-columns:repeat(4,1fr)">${kpi('Captado', eurK(tot.captado), 'todas las promociones', 'euro', true)}${kpi('En custodia', eurK(tot.custodia), 'cuentas de custodia por tramo', 'candado')}${kpi('Liberado', eurK(tot.liberado), 'solo con evidencia aprobada', 'sello')}${kpi('En reflexión', eurK(tot.reflexion), 'revocable por el inversor', 'reloj')}</section>
  <section class="dos">
    <div class="card"><header>${icon('candado')}<h3>Custodia por tramo</h3><span class="sp"></span><span class="leyenda"><span><i style="background:var(--mint)"></i>liberado</span><span><i style="background:var(--acc)"></i>en custodia</span><span><i style="background:var(--amber)"></i>reflexión</span></span></header>
      <div class="col g6">${t.tramos.filter((x) => x.captado).map((x) => { const m = Math.max(...t.tramos.map((y) => y.captado)); return h`<div class="fila" style="font-size:12px"><span style="width:200px"><b>${x.promoNombre}</b> <span class="dim">${x.codigo}</span></span><div class="sp" style="display:flex;height:12px;border-radius:6px;overflow:hidden;background:var(--s3)"><i style="width:${(x.liberado / m) * 100}%;background:var(--mint)"></i><i style="width:${(x.custodia / m) * 100}%;background:var(--acc)"></i><i style="width:${(x.reflexion / m) * 100}%;background:var(--amber)"></i></div><span class="num" style="width:80px;text-align:right">${eurK(x.captado)}</span></div>`; })}</div>
    </div>
    <div class="card"><header>${icon('sello')}<h3>Propuestas pendientes</h3><span class="sp"></span><span class="pill ${pend.length ? 'amber' : 'mint'}">${pend.length}</span></header><div class="col" style="max-height:560px;overflow:auto">${pend.length ? pend.map(tarjetaPropuesta) : h`<div class="vacio">${icon('ok')} Sin propuestas pendientes</div>`}</div></div>
  </section>
  <section class="dos-igual">
    <div class="card"><header>${icon('libro')}<h3>Decisiones tomadas</h3></header><div class="tabla-env" style="max-height:380px"><table class="tabla"><thead><tr><th>Propuesta</th><th>Qué</th><th class="num">Importe</th><th>Decisión</th><th>Quién</th></tr></thead><tbody>${hechas.map((p) => h`<tr><td class="mono">${p.id}</td><td style="font-size:12px">${p.texto}</td><td class="num">${eur(p.importeFinal ?? p.importe)}</td><td><span class="pill ${p.estado === 'aprobada' ? 'mint' : 'red'}">${p.estado}</span></td><td class="dim">${p.decididaPor}</td></tr>`)}</tbody></table></div></div>
    <div class="card"><header>${icon('euro')}<h3>Distribuciones de rentas</h3></header>${t.distribuciones.length ? h`<table class="tabla"><thead><tr><th>Id</th><th>Tramo</th><th>Periodo</th><th class="num">Total</th><th>Posiciones</th><th>Estado</th></tr></thead><tbody>${t.distribuciones.map((d) => h`<tr><td class="mono">${d.id}</td><td>${d.tramo}</td><td>${d.periodo}</td><td class="num">${eur(d.total)} ${ev(d.evidencia, d.fuente)}</td><td>${d.posiciones}</td><td><span class="pill ${d.estado === 'pagada' ? 'mint' : d.estado === 'propuesta' ? 'amber' : 'red'}">${d.estado}</span></td></tr>`)}</tbody></table>` : h`<div class="vacio">El motor de rentas propone la del mes de Delta Living en unos minutos.</div>`}</div>
  </section>`);
}

// ———————————————————————————— CUMPLIMIENTO ————————————————————————————
const lineaAlerta = (a) => h`<div class="prop" style="margin-bottom:8px;border-left:3px solid ${{ alta: 'var(--red)', media: 'var(--amber)', baja: 'var(--acc)' }[a.severidad]}">
  <div class="fila sep"><div class="fila"><span class="pill ${{ alta: 'red', media: 'amber', baja: 'acc' }[a.severidad]}">${a.severidad}</span><b>${a.tipo}</b><span class="mono dim">${a.id}</span></div><span class="dim" style="font-size:11px">${fechaHora(a.ts)}</span></div>
  <div style="font-size:13px">${a.texto}</div>
  <div class="fila"><a href="#/inversores/${a.inversor}" class="dim" style="font-size:12px">${a.nombre || a.inversor}</a>${a.orden ? h`<span class="mono dim" style="font-size:11px">${a.orden}</span>` : ''}<span class="sp"></span>
  ${a.estado === 'abierta' ? (puede() ? h`<button class="btn fant peq" data-alerta="${a.id}" data-r="descartada">Descartar</button><button class="btn sec peq" data-alerta="${a.id}" data-r="escalada">Escalar</button><button class="btn ok peq" data-alerta="${a.id}" data-r="resuelta">Resolver</button>` : '') : h`<span class="pill">${a.estado} · ${a.resueltaPor}</span>`}</div></div>`;
async function vCumplimiento({ g }) {
  const [al, inv, ord] = await Promise.all([api('/space.med/plataforma-en-linea/api/alertas'), api('/space.med/plataforma-en-linea/api/inversores'), api('/space.med/plataforma-en-linea/api/ordenes')]);
  const abiertas = al.alertas.filter((a) => a.estado === 'abierta'), cerradas = al.alertas.filter((a) => a.estado !== 'abierta');
  const cola = inv.inversores.filter((x) => x.kyc.estado !== 'verificado');
  const min = inv.inversores.filter((x) => x.tipo === 'minorista');
  pinta(g, h`<section class="kpis" style="grid-template-columns:repeat(5,1fr)">${kpi('Alertas abiertas', abiertas.length, `${abiertas.filter((a) => a.severidad === 'alta').length} de severidad alta`, 'alerta', true)}${kpi('Cola KYC', cola.length, 'pendientes o en revisión', 'huella')}${kpi('Minoristas', min.length, `${min.filter((x) => !x.test?.superado).length} sin prueba ECSP`, 'personas')}${kpi('En reflexión', ord.ordenes.filter((o) => o.estado === 'en_reflexion').length, 'órdenes revocables (4 días)', 'reloj')}${kpi('Revocadas', ord.ordenes.filter((o) => o.estado === 'revocada').length, 'derecho de reflexión ejercido', 'x')}</section>
  <section class="dos">
    <div class="card"><header>${icon('alerta')}<h3>Alertas abiertas · prevención de blanqueo y ECSP</h3></header>${abiertas.length ? abiertas.map(lineaAlerta) : h`<div class="vacio">${icon('ok')} Sin alertas abiertas</div>`}
      ${cerradas.length ? h`<details style="margin-top:10px"><summary class="dim" style="cursor:pointer">${cerradas.length} resueltas</summary><div style="margin-top:10px">${cerradas.map(lineaAlerta)}</div></details>` : ''}</div>
    <div class="col g16">
      <div class="card"><header>${icon('huella')}<h3>Cola KYC</h3></header>${cola.map((x) => h`<div class="fila" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="av ${x.color}">${iniciales(x.nombre)}</div><div><a href="#/inversores/${x.id}"><b>${x.nombre}</b></a><div class="dim" style="font-size:11.5px">${x.tipo} · ${x.pais}</div></div><span class="sp"></span>${pillKyc(x.kyc.estado)}</div>`)}</div>
      <div class="card"><header>${icon('escudo')}<h3>Marco regulatorio aplicado</h3></header>${S.marco.sociedad.marco.map((m) => h`<div style="font-size:12.5px;padding:8px 0;border-bottom:1px dashed var(--line)">${m.valor} ${ev(m.evidencia, m.fuente)}<div class="dim" style="font-size:11px">${m.fuente}</div></div>`)}
        <p class="dim" style="font-size:11.5px">Lectura de space.med para diseñar la plataforma, no asesoramiento jurídico: validar con abogado y con la CNMV antes de operar con terceros.</p></div>
    </div>
  </section>`);
}
vista.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-alerta]'); if (!b) return;
  try { await api(`/space.med/plataforma-en-linea/api/alertas/${b.dataset.alerta}/resolver`, { metodo: 'POST', cuerpo: { resolucion: b.dataset.r, nota: 'Desde la consola' } }); toast(`Alerta ${b.dataset.r}`, 'ok'); navegar(); } catch (err) { toast(err.message, 'bad'); }
});

// ———————————————————————————— AUDITORÍA ————————————————————————————
async function vAuditoria({ q, g }) {
  const f = { tipo: q.get('tipo') || '', q: q.get('q') || '', desde: +q.get('desde') || 0 };
  const [lib, tipos, sel] = await Promise.all([api('/space.med/plataforma-en-linea/api/libro?' + new URLSearchParams({ ...f, limite: 80 })), api('/space.med/plataforma-en-linea/api/libro/tipos'), api('/space.med/plataforma-en-linea/api/libro/sellos')]);
  const enlace = (o) => '#/auditoria?' + new URLSearchParams(Object.entries({ ...f, desde: 0, ...o }).filter(([, v]) => v));
  pinta(g, h`<section class="card integridad">
    <div class="sello-grande" id="selloG">${icon('escudo')}</div>
    <div><div class="eti">Integridad del libro mayor</div><h2 style="font-size:24px;margin:4px 0" id="verTit">Sin verificar en esta visita</h2>
      <div class="muted" id="verSub">Cadena SHA-256 de ${num(lib.cabeza ? tipos ? Object.values(tipos.tipos).reduce((a, b) => a + b, 0) : 0 : 0)} asientos firmados con Ed25519 y ${sel.sellos.length} sellos de Merkle. Huella de la clave: <span class="mono">${sel.huella}</span></div>
      <div class="mono dim" style="margin-top:6px;font-size:11px">cabeza ${lib.cabeza}</div></div>
    <div class="col"><button class="btn med" id="verificar">${icon('escudo', 's')} Verificar todo el libro</button>
      <div class="fila">${puede() ? h`<button class="btn sec peq" id="sellar">${icon('sello', 's')} Sellar ahora</button>` : ''}<a class="btn sec peq" href="/space.med/plataforma-en-linea/api/libro/exportar?canal=consola" download>${icon('descargar', 's')} Exportar</a></div></div>
  </section>
  <section class="card"><header>${icon('sello')}<h3>Sellos de Merkle · cadena de bloques interna</h3><span class="sp"></span><span class="dim" style="font-size:12px">raíces listas para anclar en una red pública (concepto: no se envía nada)</span></header>
    <div class="cadena">${sel.sellos.slice(0, 40).reverse().map((s) => h`<div class="eslabon" title="${s.raiz}"><b>Sello ${s.s}</b><div class="dim">#${s.desde} → #${s.hasta} · ${s.hasta - s.desde + 1} asientos</div><div class="mono" style="margin-top:6px">${s.raiz.slice(0, 24)}…</div><div class="dim" style="margin-top:4px">${fechaHora(s.ts)}</div></div>`)}</div>
  </section>
  <section class="card"><header>${icon('libro')}<h3>Explorador del libro</h3><span class="sp"></span><span class="dim">${num(lib.total)} asientos${f.tipo || f.q ? ' con el filtro' : ''}</span></header>
    <div class="fila wrap" style="margin-bottom:10px"><select id="fTipo" style="width:240px"><option value="">Todos los tipos</option>${Object.entries(tipos.tipos).sort().map(([t, n]) => h`<option value="${t}" ${f.tipo === t ? 'selected' : ''}>${t} (${n})</option>`)}</select>
      <input id="fQ" placeholder="Buscar en el contenido (id, hash, dirección…)" value="${f.q}" style="max-width:360px"><button class="btn sec peq" id="fIr">Filtrar</button><span class="sp"></span>
      ${f.desde > 0 ? h`<a class="btn fant peq" href="${enlace({ desde: Math.max(0, f.desde - 80) })}">${icon('izq', 's')}</a>` : ''}${f.desde + 80 < lib.total ? h`<a class="btn fant peq" href="${enlace({ desde: f.desde + 80 })}">${icon('der', 's')}</a>` : ''}</div>
    <div class="tabla-env"><table class="tabla"><thead><tr><th>#</th><th>Hora</th><th>Tipo</th><th>Actor</th><th>Objeto</th><th>Hash</th><th>Sello</th></tr></thead><tbody>
      ${lib.asientos.map((a) => h`<tr class="clic" data-asiento="${a.n}"><td class="mono">${a.n}</td><td class="dim">${fechaHora(a.ts)}</td><td><span class="fila g6"><span style="width:8px;height:8px;border-radius:50%;background:${TIPO_COLOR[a.tipo.split('.')[0]] || 'var(--acc)'}"></span>${a.tipo}</span></td><td>${a.actor?.nombre || a.actor?.id}</td><td class="mono">${a.objeto || ''}</td><td class="mono dim">${a.hash.slice(0, 16)}…</td><td>${a.n <= lib.selladoHasta ? h`<span class="pill mint">${icon('ok', 's')}</span>` : h`<span class="pill">pendiente</span>`}</td></tr>`)}
    </tbody></table></div>
  </section>`);
  $('#fIr').onclick = () => { location.hash = enlace({ tipo: $('#fTipo').value, q: $('#fQ').value }); };
  $('#fTipo').onchange = () => $('#fIr').click();
  $('#fQ').onkeydown = (e) => e.key === 'Enter' && $('#fIr').click();
  $('#verificar').onclick = async () => {
    const b = $('#verificar'); b.disabled = true; b.innerHTML = 'Verificando…';
    const r = await api('/space.med/plataforma-en-linea/api/libro/verificar');
    $('#selloG').classList.toggle('mal', !r.ok); $('#selloG').innerHTML = String(icon(r.ok ? 'escudo' : 'alerta'));
    $('#verTit').textContent = r.ok ? 'Cadena íntegra' : `${r.errores.length} problemas`;
    $('#verSub').innerHTML = String(h`${num(r.asientos)} asientos y ${r.sellos} sellos recalculados en ${r.ms} ms: hashes, encadenado, firmas Ed25519 y raíces de Merkle ${r.ok ? 'correctos' : 'con errores'}. ${r.sinSellar} asientos aún sin sellar. ${r.errores.map((e) => h`<div class="bad">${e.n ?? 'sello ' + e.sello}: ${e.error}</div>`)}`);
    b.disabled = false; b.innerHTML = String(icon('escudo', 's')) + ' Verificar de nuevo';
    toast(r.ok ? `Libro íntegro · ${r.ms} ms (la verificación también queda anotada)` : 'Se han encontrado problemas en el libro', r.ok ? 'ok' : 'bad');
  };
  $('#sellar')?.addEventListener('click', async () => { const s = await api('/space.med/plataforma-en-linea/api/libro/sellar', { metodo: 'POST', cuerpo: {} }); toast(s.raiz ? `Sello ${s.s} · raíz ${corto(s.raiz, 14)}` : s.nota, 'ok'); navegar(); });
}
document.addEventListener('click', (e) => { const r = e.target.closest('[data-asiento]'); if (r) verAsiento(+r.dataset.asiento); });
async function verAsiento(n) {
  const [pr, cl] = await Promise.all([api('/space.med/plataforma-en-linea/api/libro/asiento/' + n), api('/space.med/plataforma-en-linea/api/libro/clave')]);
  const m = modal(String(h`<div class="fila sep"><div><div class="eti">Asiento del libro mayor</div><h2 style="font-size:21px">#${n} · ${pr.asiento.tipo}</h2></div><button class="btn fant peq" data-cerrar>${icon('x', 's')}</button></div>
    <pre class="json">${JSON.stringify(pr.asiento, null, 2)}</pre>
    ${pr.sellado ? h`<div class="dato"><span>Sello</span><span>${pr.sello.s} · #${pr.sello.desde}→#${pr.sello.hasta}</span></div><div class="dato"><span>Raíz de Merkle</span><span class="mono" style="font-size:11px">${corto(pr.sello.raiz, 26)}</span></div><div class="dato"><span>Prueba de inclusión</span><span>${pr.camino.length} pasos</span></div>` : h`<p class="dim">${pr.nota}</p>`}
    <div class="col g6" id="pasos" style="margin-top:10px"></div>
    <div class="fila" style="margin-top:12px"><span class="dim" style="font-size:11.5px">La comprobación se hace en este navegador con WebCrypto, sin fiarse del servidor.</span><span class="sp"></span><button class="btn med" id="compr">${icon('escudo', 's')} Comprobar aquí</button></div>`), { ancho: 700 });
  $('#compr', m.el).onclick = async () => {
    const r = await verificarAsiento(pr.asiento, { camino: pr.camino, raiz: pr.sello?.raiz, clavePem: cl.publica });
    $('#pasos', m.el).innerHTML = String(h`${r.pasos.map((p) => h`<div class="fila" style="font-size:13px"><span class="${p.ok === false ? 'bad' : p.ok ? 'ok' : 'warn'}">${icon(p.ok === false ? 'x' : p.ok ? 'ok' : 'alerta')}</span>${p.texto}</div>`)}`);
  };
}

// ———————————————————————————— SISTEMA ————————————————————————————
async function vSistema({ g }) {
  const [m, sal, cl] = await Promise.all([api('/space.med/plataforma-en-linea/api/motor'), api('/space.med/plataforma-en-linea/api/salud'), api('/space.med/plataforma-en-linea/api/libro/clave')]);
  const con = [
    ['Studio CUEVA · Galaxia EDRO', 'Genomas, superficies, coste orientativo y clase energética de cada casa (motor galaxia).', 'validar', 'cubo'],
    ['Manager CUEVA', 'Piezas, estados y transiciones (GET /piezas, /piezas/<id>/historial-estados). En esta demo lo hace el motor.', 'simulado', 'fabrica'],
    ['Neuronas y CUEVA Vector', 'Lecturas UHF/RFID, Proof of Arrival y Proof of Installation de cada pieza.', 'simulado', 'orbita'],
    ['Nexo · escritura digital', 'Carpeta Madre y DPP de cada vivienda al entregar (C08).', 'concepto', 'doc'],
    ['Billeteras Ethereum', 'EIP-1193 (MetaMask y compatibles) + EIP-4361 para vincular y EIP-191 para firmar órdenes. Firmas verificadas de verdad.', 'documentado', 'billetera'],
    ['Pagos EURC / SEPA', 'Las transferencias de esta demo son simuladas: no se mueve nada en ninguna red ni banco.', 'simulado', 'euro'],
    ['Anclaje público', 'Raíz de cada sello lista para anclar en una cadena pública.', 'concepto', 'enlace']
  ];
  pinta(g, h`<section class="dos">
    <div class="card"><header>${icon('rayo')}<h3>Motor de la demostración</h3><span class="sp"></span><span class="vivo ${m.activo ? '' : 'off'}">${m.activo ? 'en marcha' : 'parado'}</span></header>
      <p class="muted">Hace de Manager y de lectores: mueve piezas por los estados reales del Manager (solo hacia delante), propone liberaciones cuando la evidencia lo permite, simula órdenes de otros inversores y propone las rentas de Delta Living. Todo lo que hace queda en el libro. ${ev('simulado')}</p>
      <div class="fila wrap">${puede() ? h`<button class="btn ${m.activo ? 'sec' : ''}" data-motor="${m.activo ? 'pausar' : 'reanudar'}">${icon(m.activo ? 'pausa' : 'play', 's')} ${m.activo ? 'Pausar' : 'Reanudar'}</button><button class="btn sec" data-motor="paso" data-n="1">${icon('paso', 's')} Un paso</button><button class="btn sec" data-motor="paso" data-n="25">×25 pasos</button>` : h`<span class="pill">solo lectura</span>`}<span class="sp"></span><span class="mono dim">paso ${m.tick} · cada ${m.intervalo / 1000} s</span></div>
    </div>
    <div class="card"><header>${icon('llave')}<h3>Clave pública del libro</h3></header><pre class="json">${cl.publica}</pre><div class="dato"><span>Huella</span><span class="mono">${cl.huella}</span></div><div class="dato"><span>Versión</span><span>${sal.version} · ${sal.dev ? 'modo desarrollo (sin contraseñas)' : 'producción'}</span></div></div>
  </section>
  <section class="card"><header>${icon('enlace')}<h3>Conexiones con el ecosistema CUEVA</h3></header>
    <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${con.map(([t, d, e, ic]) => h`<div class="prop"><div class="fila">${icon(ic)}<b>${t}</b><span class="sp"></span>${ev(e)}</div><div class="muted" style="font-size:12.5px">${d}</div></div>`)}</div>
  </section>
  <section class="card"><header>${icon('capas')}<h3>Las 8 capas de Cueva OS en space.med</h3></header>
    <div class="grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">${S.marco.capas.map((c) => h`<div class="prop"><span class="mono acc" style="color:var(--acc)">${c.id}</span><b>${c.titulo}</b><span class="dim" style="font-size:12px">${c.desc}</span></div>`)}</div>
  </section>`);
  $$('[data-motor]').forEach((b) => b.onclick = async () => { await api('/space.med/plataforma-en-linea/api/motor', { metodo: 'POST', cuerpo: { accion: b.dataset.motor, n: +b.dataset.n || 1 } }); toast('Motor: ' + b.dataset.motor, 'ok'); navegar(); pintarMotor(); });
}

// ———————————————————————————— en vivo ————————————————————————————
async function pintarMotor() { try { const m = await api('/space.med/plataforma-en-linea/api/motor'); $('#motorMini').innerHTML = String(h`<span class="vivo ${m.activo ? '' : 'off'}">motor ${m.activo ? 'simulando' : 'parado'}</span>`); } catch {} }
async function cuentas() {
  try {
    const k = await api('/space.med/plataforma-en-linea/api/kpis');
    S.cuentas = { tesoreria: k.propuestas, cumplimiento: k.alertasAbiertas, elevaciones: k.elevaciones };
    $('#cabeza').innerHTML = String(h`${icon('libro', 's')}<b>#${num(k.libro.asientos - 1)}</b>${(k.libro.cabeza || '').slice(0, 12)}…`);
    pintarNav();
  } catch {}
}
function alEvento(ev) {
  if (ev.tipo === 'asiento') {
    S.feed.unshift(ev.a); S.feed.length = Math.min(S.feed.length, 60);
    const f = $('#feed'); if (f) { const d = document.createElement('div'); d.innerHTML = String(lineaFeed(ev.a)); const it = d.firstElementChild; it.classList.add('flash'); if (f.querySelector('.vacio')) f.innerHTML = ''; f.prepend(it); while (f.children.length > 60) f.lastElementChild.remove(); }
    $('#cabeza').innerHTML = String(h`${icon('libro', 's')}<b>#${num(ev.a.n)}</b>${ev.a.hash}…`);
  }
  if (ev.tipo === 'piezas' && S.ruta === 'promociones' && S.promo) {
    for (const m of ev.movidas.filter((x) => x.promo === S.promo.id)) {
      const p = S.cacheCasas[m.casa]?.find((x) => x.id === m.id); if (p) { p.estado = m.estado; p.orden = ordenDe(m.estado); }
      const el = document.getElementById('casa-' + m.casa);
      if (el) { const d = document.createElement('div'); d.innerHTML = String(casaMini(S.promo, m.casa, S.cacheCasas[m.casa])); const nuevo = d.firstElementChild; nuevo.classList.add('latido'); el.replaceWith(nuevo); }
    }
  }
  if (ev.tipo === 'propuesta') {
    const lab = ev.propuesta.tipo === 'laboratorio';
    toast(String(h`<b>${lab ? 'Proyecto elevado desde el laboratorio' : 'Nueva propuesta'}</b><br>${ev.propuesta.texto}${lab ? h`<br><a href="#/elevaciones">Revisar en «Elevadas a dirección»</a>` : ''}`), 'warn', lab ? 9000 : 6500);
    cuentas(); if (['panel', 'tesoreria', 'elevaciones'].includes(S.ruta)) refrescar(400);
  }
  if (ev.tipo === 'labs' || ev.tipo === 'secundario') { indicePaleta = null; cuentas(); if (S.ruta === 'labs') refrescar(800); }
  if (ev.tipo === 'agentes' && S.ruta === 'agentes') refrescar(1200);
  if (ev.tipo === 'comportamiento' && S.ruta === 'comportamiento') refrescar(400);
  if (ev.tipo === 'contratos' && S.ruta === 'contratos') refrescar(800);
  if (['orden', 'tesoreria', 'ordenes', 'promo'].includes(ev.tipo)) { cuentas(); if (['panel', 'ordenes', 'tesoreria', 'elevaciones'].includes(S.ruta) && ev.tipo !== 'promo') refrescar(1500); }
}

// ———————————————————————————— paleta de órdenes (Ctrl/⌘ K) ————————————————————————————
let indicePaleta = null;
async function cargarIndice() {
  const [pr, inv, labs] = await Promise.all([api('/space.med/plataforma-en-linea/api/promociones'), api('/space.med/plataforma-en-linea/api/inversores'), api('/space.med/plataforma-en-linea/api/labs/vehiculos')]);
  const accion = (t, ic, fn, extra = '') => ({ t, ic, fn, extra, tipo: 'acción' });
  return [
    ...NAV.filter((x) => x[1]).map(([id, t, ic]) => (id.startsWith('/') ? { t, ic, abrir: id, tipo: 'vista' } : { t, ic, ir: '#/' + id, tipo: 'vista' })),
    ...pr.promociones.map((p) => ({ t: p.nombre, ic: 'casa', ir: '#/promociones/' + p.id, extra: `${p.lugar} · ${p.fase}`, tipo: 'promoción' })),
    ...pr.promociones.map((p) => ({ t: 'Ficha de datos fundamentales · ' + p.nombre, ic: 'doc', abrir: '/space.med/plataforma-en-linea/ficha/?promo=' + p.id + '&canal=consola', tipo: 'documento' })),
    ...labs.vehiculos.map((v) => ({ t: v.nombre, ic: 'chispa', ir: '#/labs/' + v.id, extra: `${v.modelo} · ${v.estado}`, tipo: 'Labs' })),
    ...inv.inversores.map((x) => ({ t: x.nombre, ic: 'personas', ir: '#/inversores/' + x.id, extra: `${x.tipo} · ${x.id}`, tipo: 'inversor' })),
    accion('Verificar todo el libro', 'escudo', async () => { location.hash = '#/auditoria'; setTimeout(() => $('#verificar')?.click(), 900); }),
    ...(puede() ? [accion('Sellar el libro ahora', 'sello', async () => { const s = await api('/space.med/plataforma-en-linea/api/libro/sellar', { metodo: 'POST', cuerpo: {} }); toast(s.raiz ? `Sello ${s.s} creado` : s.nota, 'ok'); }),
      accion('Pausar o reanudar el motor', 'pausa', async () => { const m = await api('/space.med/plataforma-en-linea/api/motor'); await api('/space.med/plataforma-en-linea/api/motor', { metodo: 'POST', cuerpo: { accion: m.activo ? 'pausar' : 'reanudar' } }); toast(m.activo ? 'Motor pausado' : 'Motor en marcha', 'ok'); pintarMotor(); })] : []),
    accion('Abrir la app del inversor', 'orbita', async () => window.open('/space.med/plataforma-en-linea/app/', '_blank')),
    accion('Cambiar de tema', 'luna', async () => $('#tema').click()),
    accion('Exportar el libro mayor', 'descargar', async () => { location.href = '/space.med/plataforma-en-linea/api/libro/exportar?canal=consola'; })
  ];
}
async function abrirPaleta(inicial = '') {
  if (document.querySelector('.paleta')) return;
  indicePaleta ||= await cargarIndice();
  const m = modal(String(h`<div class="paleta"><div class="fila"><span class="dim">${icon('buscar')}</span><input id="pq" placeholder="Ir a… promoción, inversor, vehículo Labs o acción" autocomplete="off" value="${inicial}" style="border:0;background:transparent;box-shadow:none;font-size:16px"><span class="kbd">esc</span></div><div class="paleta-l" id="pl"></div></div>`), { ancho: 640 });
  m.el.parentElement.style.alignItems = 'start'; m.el.parentElement.style.paddingTop = '12vh';
  let sel = 0, vis = [];
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const pintar = () => {
    const q = norm($('#pq', m.el).value.trim());
    vis = (q ? indicePaleta.filter((x) => norm(x.t + ' ' + (x.extra || '') + ' ' + x.tipo).includes(q)) : indicePaleta.filter((x) => x.tipo !== 'inversor')).slice(0, 40);
    sel = Math.min(sel, Math.max(0, vis.length - 1));
    $('#pl', m.el).innerHTML = String(h`${vis.map((x, i) => h`<div class="${i === sel ? 'on' : ''}" data-i="${i}">${icon(x.ic)}<span>${x.t}</span><span class="dim">${x.extra || x.tipo}</span></div>`)}${vis.length ? '' : h`<div class="dim">Sin resultados</div>`}`);
    $('#pl .on', m.el)?.scrollIntoView({ block: 'nearest' });
  };
  const ejecutar = async (x) => { if (!x) return; m.cerrar(); if (x.ir) location.hash = x.ir; else if (x.abrir) window.open(x.abrir, '_blank'); else try { await x.fn(); } catch (e) { toast(e.message, 'bad'); } };
  $('#pq', m.el).addEventListener('input', () => { sel = 0; pintar(); });
  $('#pq', m.el).addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(vis.length - 1, sel + 1); pintar(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    if (e.key === 'Enter') ejecutar(vis[sel]);
  });
  $('#pl', m.el).addEventListener('click', (e) => { const d = e.target.closest('[data-i]'); if (d) ejecutar(vis[+d.dataset.i]); });
  pintar(); $('#pq', m.el).focus();
}
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirPaleta(); } });
$('#busca').addEventListener('focus', (e) => { e.target.blur(); abrirPaleta(e.target.value); });

(async function () {
  pintarTema(aplicarTema());
  await sesion();
  S.marco = await api('/space.med/plataforma-en-linea/api/marco');
  pintarUsuario(); pintarNav();
  try { const l = await api('/space.med/plataforma-en-linea/api/libro?limite=30'); S.feed = l.asientos.map((a) => ({ n: a.n, ts: a.ts, tipo: a.tipo, objeto: a.objeto, actor: a.actor?.nombre || a.actor?.id, hash: a.hash.slice(0, 16), datos: a.datos })); } catch {}
  await Promise.all([cuentas(), pintarMotor()]);
  enVivo(alEvento, (ok) => $('#vivo').classList.toggle('off', !ok));
  setInterval(cuentas, 15000);
  navegar();
})();
