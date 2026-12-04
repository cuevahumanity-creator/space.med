// space.med · Laboratorio de IAs (beta aislada): página en tiempo real (SSE propio del laboratorio).
import { api, h, esc, $, toast, modal, ev, rel, hora, num, pct, aplicarTema } from '/space.med/plataforma-en-linea/comun/sm.js';
import { Grafo, Mapa, dibujarRed, dibujarPerdida, dibujarEvo } from '/space.med/plataforma-en-linea/laboratorio/graficos.js';
import { pintarCerebros } from '/space.med/plataforma-en-linea/laboratorio/cerebros.js';

const S = { estado: null, red: null, sel: null, bloqueSel: null, puedeDecidir: false, dev: false };
const eur = (x) => num(Math.round(x || 0)) + ' €';
const VOTO = { 'a favor': 'favor', 'en contra': 'contra', 'abstención': 'abs' };
const COL_ESTADO = { propuesto: 'acc', simulado: 'acc', 'en debate': 'amber', auditado: 'violet', 'en comisión': 'amber', 'en consejo': 'amber', aprobado: 'mint', 'en campaña': 'mint', 'campaña cerrada': 'mint', rechazado: 'red', retirado: '' };
const CONSEJO_AG = { id: 'consejo', nombre: 'Consejo', color: '#d9e2ec', titulo: 'Consejo de expertos (IA)' };
const agente = (id) => S.estado?.agentes.find((a) => a.id === id) || S.estado?.externos.find((a) => a.id === id) || (id === 'consejo' ? CONSEJO_AG : { nombre: id, color: '#9aa3ad', titulo: '' });
const VEREDICTO = { definitiva: ['mint', 'aprobación definitiva'], condicionada: ['amber', 'aprobación condicionada'], rechazo: ['red', 'rechazo'] };

// —— modo claro / oscuro (se recuerda y se comparte con la consola) ——
const rotuloTema = () => { const claro = document.documentElement.dataset.tema === 'dia'; $('#bTema').textContent = claro ? 'Modo oscuro' : 'Modo claro'; };
aplicarTema(); rotuloTema();
$('#bTema').addEventListener('click', () => { aplicarTema(document.documentElement.dataset.tema === 'dia' ? 'noche' : 'dia'); rotuloTema(); if (S.estado) { pintarRed(); dibujarEvo($('#svgEvo'), S.estado.evolucion.historia); } });

const grafo = new Grafo($('#cvGrafo'), (id) => fichaAgente(id));
const mapa = new Mapa($('#cvMapa'), (id) => { S.bloqueSel = id; mapa.sel = id; pintarBloques(); fichaBloque(id); });

// —— entrada (dev: dirección sin contraseña). Las cookies no distinguen puertos: si otra instancia en 127.0.0.1 pisa la
// sesión, se vuelve a entrar sola (solo en modo desarrollo) ——
async function reentrar() {
  const salud = await api('/space.med/plataforma-en-linea/api/salud'); S.dev = salud.dev;
  if (!salud.dev) { document.body.innerHTML = '<p style="padding:40px">Entra primero en la <a href="/space.med/plataforma-en-linea/consola/">consola</a> con un perfil de la dirección o de auditoría.</p>'; throw new Error('Sin sesión'); }
  await api('/space.med/plataforma-en-linea/api/dev/entrar', { metodo: 'POST', cuerpo: { perfil: 'direccion', como: 'laboratorio' } });
}
async function pedir(ruta, op) {
  try { return await api(ruta, op); } catch (e) { if (e.estado !== 401) throw e; await reentrar(); return api(ruta, op); }
}
const entrar = () => pedir('/space.med/plataforma-en-linea/api/laboratorio/estado');

async function cargar() {
  S.estado = await entrar();
  try { const yo = await api('/space.med/plataforma-en-linea/api/yo'); S.puedeDecidir = yo.sesion.perfil === 'direccion'; S.persona = yo.sesion.nombre; } catch {}
  refrescarCerebros(0); setInterval(() => refrescarCerebros(0), 15000);
  S.red = await pedir('/space.med/plataforma-en-linea/api/laboratorio/red');
  pintarTodo();
  escuchar();
  // enlace directo a un expediente (p. ej. desde «Elevadas a dirección» de la consola): /space.med/plataforma-en-linea/laboratorio/#P-0021
  const enlace = location.hash.match(/^#(P-\d{4})$/); if (enlace) expediente(enlace[1]).catch(() => toast('Proyecto no encontrado: ' + enlace[1], 'warn'));
}

function pintarTodo() {
  const E = S.estado;
  pintarCabecera(); pintarAgentes(); grafo.set(E.agentes, E.externos, E.interacciones);
  mapa.set({ terrenos: E.terrenos.filter((t) => !t.retirado), consultas: E.consultas, zonas: E.zonas }); mapa.activas = new Set(E.zonasActivas || []); pintarZonas(); pintarBloques();
  pintarRed(); dibujarEvo($('#svgEvo'), E.evolucion.historia); pintarPoblacion();
  pintarProyectos(); pintarCampanas(); pintarActividad(); pintarConectores(); pintarAmbitos();
}

function pintarCabecera() {
  const r = S.estado.resumen;
  const k = (v, t) => `<div class="kpi-mini"><b>${esc(v)}</b><span>${esc(t)}</span></div>`;
  $('#estadoSup').innerHTML = k(num(r.turno), 'turno') + k(`${num(r.bloques)} · ${num(r.reales)}`, 'bloques · reales') + k(num(r.generacion), 'generación') + k(`${num(r.islas || 1)} · ${num(r.zonasActivas || 0)}`, 'islas · zonas') + k(`${r.miembrosRed || 1} redes · ${pct(r.fiabilidad || 0, 0)}`, 'red · fiabilidad') + k(`${num(r.proyectos)}`, 'proyectos') + k(num(r.aprobados), 'aprobados') + k(num(r.asientos), 'asientos');
  $('#bPausa').textContent = r.pausado ? 'Reanudar' : 'Pausa';
}

function pintarAgentes() {
  const todos = [...S.estado.agentes, ...S.estado.externos];
  $('#agentesLista').innerHTML = String(h`${todos.map((a) => h`<span class="ag-chip" data-ag="${a.id}" title="${a.estado || ''}"><span class="av" style="background:${a.color}">${a.nombre[0]}</span>${a.nombre} <span class="dim">${(a.titulo || '').split(' (')[0]}</span><span class="cer ${a.cerebro}">${a.cerebro}</span></span>`)}`);
  $('#grafoInfo').textContent = `${S.estado.agentes.length} cavernarios${S.estado.externos.length ? ' + ' + S.estado.externos.length + ' externos' : ''}`;
}
$('#agentesLista').addEventListener('click', (e) => { const c = e.target.closest('[data-ag]'); if (c) fichaAgente(c.dataset.ag); });

function fichaAgente(id) {
  const a = agente(id); const ex = !S.estado.agentes.some((x) => x.id === id);
  const cl = S.estado.conectores.claude;
  const m = modal(String(h`<div class="detalle"><div class="eti">${a.titulo}</div><h3>${a.nombre}</h3><p class="muted">«${a.lema}»</p>
    ${a.rasgos ? h`${Object.entries(a.rasgos).map(([k, v]) => h`<div class="rasgo"><span>${k}</span><div class="barra"><i style="width:${Math.round(v * 100)}%"></i></div><span class="num">${Math.round(v * 100)}</span></div>`)}` : ''}
    <table><tr><td>Nivel · experiencia</td><td>${a.nivel || 1} · ${a.experiencia || 0}</td></tr>${a.calibracion ? h`<tr><td>Reputación</td><td><b>${pct(a.reputacion ?? 0.5, 0)}</b> · ${a.calibracion.aciertos} aciertos de ${a.calibracion.votos} votos frente al consejo <span class="dim">(pesa su voto en el comité: ×${num(0.5 + (a.reputacion ?? 0.5), 2)})</span></td></tr>` : ''}<tr><td>Acciones</td><td>${num(a.acciones || 0)}</td></tr><tr><td>Ahora</td><td>${a.estado || '—'}</td></tr>
    <tr><td>Cerebro</td><td><b>${a.cerebro}</b>${!ex ? h` · Claude: ${cl.disponible ? h`disponible (${cl.modelo}, gastado ${num(cl.gastoUsd, 4)} $ de ${cl.topeUsd} $)` : h`<span class="dim">${cl.motivo}</span>`}` : ''}</td></tr></table>
    ${!ex ? h`<p class="dim" style="margin-top:10px">El cerebro de cada agente se asigna en el panel «Cerebros» (con confirmación y en el libro).</p>` : ''}</div>`), { ancho: 460 });

}

// —— red neuronal ——
function pintarRed() {
  const R = S.red; if (!R) return;
  $('#redArq').textContent = R.arquitectura.join(' · ');
  dibujarRed($('#cvRed'), R); dibujarPerdida($('#cvPerdida'), R.historia);
  const ej = R.ejemplo;
  const ev = (R.eventos || []).at(-1);
  $('#redInfo').innerHTML = String(h`<b>Conjunto de ${R.miembros?.length || 1} redes</b> (dibujada: la mejor) · ${num(R.parametros)} parámetros · ${num(R.muestras)} escenarios ·
    <b>fiabilidad de la criba ${pct(R.fiabilidad || 0, 0)}</b> <span class="dim">(Spearman medio DENTRO de cada generación, entre lo que predice y lo que da Monte Carlo; ${num(R.paresCriba || 0)} hijos verificados)</span> ·
    R² fuera de bolsa ${(R.r2 || []).map((v, i) => `${R.salidas[i]} ${num(v, 2)}`).join(' · ') || '—'}.
    ${ej ? h` Mejor genoma: predice ${pct(ej.prediccion.anual, 1)} ± ${pct((ej.sd?.[1] || 0) / 4, 1)} anual; Monte Carlo ${pct(ej.mc?.anual, 1)}.` : ''}
    <div class="miembros">${(R.miembros || []).map((m) => h`<span class="${m.mejor ? 'mejor' : ''}" title="${m.origen} · lr ${num(m.hp.lr, 4)} · decaimiento ${m.hp.wd}">${m.id} ${m.arquitectura.join('-')} · error ${m.val != null ? num(m.val, 3) : '—'}</span>`)}</div>
    ${ev ? h`<div class="dim" style="margin-top:4px">Último PBT: ${ev.sustituye} → copia de ${ev.de} con ${ev.mutacion}.</div>` : ''}
    <div class="dim">Entrenamiento poblacional: la peor red se sustituye por una copia mutada de la mejor (crece si va justa, se poda si sobreajusta).</div>`);
}
let tRed = 0;
async function refrescarRed() { if (Date.now() - tRed < 2500) return; tRed = Date.now(); try { S.red = await pedir('/space.med/plataforma-en-linea/api/laboratorio/red'); pintarRed(); } catch {} }

function pintarPoblacion() {
  const E = S.estado.evolucion; const last = E.historia.at(-1);
  $('#genInfo').textContent = last ? `gen. ${last.gen} · ${E.islas?.length || 1} islas · ${last.diversidad ?? '—'} nichos · cribado: ${last.cribadoPor}` : '—';
  const max = Math.max(0.01, ...E.poblacion.map((g) => g.anual || 0));
  const zn = (id) => S.estado.zonas.find((z) => z.id === id)?.nombre?.split(' · ').pop() || id;
  $('#poblacion').innerHTML = String(h`${(E.islas || []).length > 1 ? h`<div class="dim" style="grid-column:1/-1;font-size:11.5px">Islas (mejor de cada zona): ${E.islas.slice(0, 6).map((i) => `${zn(i.zona)} ${i.mejor ? pct(i.mejor.anual, 1) : '—'} (${i.nichos} nichos)`).join(' · ')}</div>` : ''}${E.poblacion.slice(0, 6).map((g) => h`<div class="gen"><div><b>${g.modelo}</b> <span class="dim">× ${g.n} · ${g.terreno} · ${zn(g.zona)}${g.evals > 1 ? ` · ${g.evals} evaluaciones` : ''}</span></div>
    <div class="dim">${pct(g.anual, 1)} anual · CVaR ${pct(g.cvar5, 1)} · P(p) ${pct(g.probPerdida, 1)} · ${eur(g.ventaM2)}/m²</div><div class="barra"><i style="width:${Math.max(2, (100 * (g.anual || 0)) / max)}%"></i></div></div>`)}`);
}

// —— mapa y cadena ——
function pintarZonas() {
  const act = new Set(S.estado.zonasActivas || []); const zs = S.estado.zonas.filter((z) => act.has(z.id));
  const fuera = zs.some((z) => z.lon < 2.2 || z.lon > 3.6 || z.lat < 39.1 || z.lat > 40.1);
  mapa.vista = mapa.vista || (fuera ? 'todo' : 'mallorca');
  $('#zonas').innerHTML = String(h`<button class="zona-b ${!mapa.zona && mapa.vista === 'mallorca' ? 'on' : ''}" data-z="" data-v="mallorca">Mallorca</button>${fuera ? h`<button class="zona-b ${!mapa.zona && mapa.vista === 'todo' ? 'on' : ''}" data-z="" data-v="todo">Todo</button>` : ''}${zs.slice(0, 16).map((z) => h`<button class="zona-b ${mapa.zona === z.id ? 'on' : ''}" data-z="${z.id}" title="${z.fuente}">${z.nombre.split(' (')[0]}</button>`)}${zs.length > 16 ? h`<span class="dim" style="font-size:11px">+${zs.length - 16} zonas</span>` : ''}`);
  const opts = zs.map((z) => `<option value="${z.id}">${esc(z.nombre)}</option>`).join(''); if ($('#selZona').dataset.n !== String(zs.length)) { $('#selZona').innerHTML = opts; $('#selZona').dataset.n = zs.length; }
}
$('#zonas').addEventListener('click', (e) => { const b = e.target.closest('[data-z]'); if (!b) return; mapa.zona = b.dataset.z || null; if (b.dataset.v) mapa.vista = b.dataset.v; pintarZonas(); });
function pintarBloques() {
  const ts = S.estado.terrenos.filter((t) => !t.retirado || S.verRetiradas).slice().reverse();
  const nRet = S.estado.terrenos.filter((t) => t.retirado).length;
  $('#bloques').innerHTML = String(h`${ts.map((t) => h`<div class="bloque ${S.bloqueSel === t.id ? 'sel' : ''}" data-b="${t.id}"><span class="gh">${t.geohash}</span>
    <span><b>${t.id}</b> · ${num(t.superficie)} m² · ${t.municipio || t.zonaNombre} ${ev(t.evidencia, t.fuente)}${t.rc ? h` <span class="dim">RC ${t.rc}</span>` : ''}</span>${t.retirado ? h` <span class="pill">retirada</span>` : t.evidencia === 'simulado' ? h` <span class="pill" title="No existe: sirve para estudiar la zona; la oferta se asocia después a una parcela real">parcela tipo · hipotética</span>` : t.anuncio ? h` <span class="pill ${t.anuncio.ubicacionExacta ? 'acc' : 'amber'}" title="${t.ubicacion || ''}">anuncio ${t.anuncio.portal}${t.anuncio.sinRC ? ' · sin RC' : ''} · ${t.anuncio.ubicacionExacta ? 'ubicación exacta' : 'ubicación relativa'}</span>` : ''}<span class="hs" title="hash del bloque · enlaza con el anterior">${t.hash.slice(0, 10)}…</span></div>`)}${nRet ? h`<button class="btn fant peq" id="bVerRet" style="margin-top:6px">${S.verRetiradas ? 'Ocultar' : 'Ver'} las ${nRet} parcelas retiradas</button>` : ''}`);
  const c = S.estado.cadena;
  $('#cadenaOk').className = 'pill ' + (c.ok ? 'mint' : 'red'); $('#cadenaOk').textContent = `${c.bloques} bloques · ${c.ok ? 'cadena íntegra' : 'cadena rota'}`;
}
$('#bloques').addEventListener('click', (e) => { if (e.target.closest('#bVerRet')) { S.verRetiradas = !S.verRetiradas; pintarBloques(); return; } const b = e.target.closest('[data-b]'); if (!b) return; S.bloqueSel = b.dataset.b; mapa.sel = b.dataset.b; const t = S.estado.terrenos.find((x) => x.id === b.dataset.b); if (t && !mapa.zona) { mapa.zona = t.zona; pintarZonas(); } pintarBloques(); fichaBloque(b.dataset.b); });
async function fichaBloque(id) {
  const { bloque: t, asiento: a } = await pedir('/space.med/plataforma-en-linea/api/laboratorio/bloques/' + id);
  modal(String(h`<div class="detalle"><div class="eti">Bloque de la cadena espacial</div><h3>${t.id} · ${t.geohash}</h3>
    <table><tr><td>Referencia catastral</td><td>${t.rc || '— (sin referencia)'}</td></tr><tr><td>Ubicación</td><td>${t.direccion || '—'} · ${t.municipio || t.zonaNombre}<br><span class="dim">${t.lat}, ${t.lon}</span></td></tr>
    <tr><td>Superficie</td><td>${num(t.superficie)} m² ${ev(t.evidenciaSuperficie, t.fuente)}</td></tr><tr><td>Precio de trabajo</td><td>${eur(t.precio)} ${ev(t.evidenciaPrecio, t.fuentePrecio)}<br><span class="dim">${t.fuentePrecio}</span></td></tr>
    <tr><td>Clase · uso · tipo</td><td>${[t.clase, t.uso, t.tipo].filter(Boolean).join(' · ') || '—'}</td></tr><tr><td>Fuente</td><td>${t.fuente}${t.urls?.datos ? h`<br><a href="${t.urls.datos}" target="_blank" rel="noopener">Consulta de datos</a> · <a href="${t.urls.parcela}" target="_blank" rel="noopener">Parcela (WFS)</a>${t.urls.cartografia ? h` · <a href="${t.urls.cartografia}" target="_blank" rel="noopener">Cartografía</a>` : ''}` : ''}</td></tr>
    ${t.nota ? h`<tr><td>Nota</td><td>${t.nota}</td></tr>` : ''}
    <tr><td>Hash del bloque</td><td class="mono-peq">${t.hash}</td></tr><tr><td>Bloque anterior</td><td class="mono-peq">${t.prev}</td></tr>
    <tr><td>Asiento del libro</td><td>n.º ${a?.n} · ${a?.tipo}<div class="mono-peq">${a?.hash}</div></td></tr></table></div>`), { ancho: 620 });
}
$('#bRc').addEventListener('click', async () => {
  const rc = $('#inRc').value.trim(); if (!rc) return toast('Escribe una referencia catastral', 'warn');
  $('#bRc').disabled = true;
  try { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/catastro', { metodo: 'POST', cuerpo: { referencia: rc } }); toast(r.existente ? 'Esa parcela ya estaba en la cadena' : `Bloque ${r.bloque.id} añadido desde Catastro`, 'ok'); $('#inRc').value = ''; }
  catch (e) { toast(e.message, 'bad'); } finally { $('#bRc').disabled = false; }
});
$('#bAnuncio').addEventListener('click', () => {
  const m = modal(String(h`<div class="detalle"><div class="eti">Anuncio real de suelo</div><h3>Añadir un anuncio</h3><p class="muted" style="font-size:12.5px">Existe aunque el portal no dé la ubicación exacta ni la referencia catastral: entra con esos avisos. Si pones la referencia catastral, se verifica en Catastro. Se registra lo que dice el anuncio (no se extraen datos del portal).</p>
    <div class="col" style="gap:8px"><select id="anPortal"><option>idealista</option><option>fotocasa</option><option>habitaclia</option><option>pisos.com</option><option>milanuncios</option><option>otro</option></select>
    <input id="anUrl" placeholder="Enlace del anuncio"><input id="anRef" placeholder="Referencia del anuncio en el portal (opcional)">
    <div class="fila" style="gap:8px"><input id="anPrecio" type="number" placeholder="Precio pedido (€)"><input id="anSup" type="number" placeholder="Superficie de parcela (m²)"></div>
    <div class="fila" style="gap:8px"><input id="anMun" placeholder="Municipio"><input id="anZona" placeholder="Zona o barrio que dice el anuncio"></div>
    <input id="anRc" placeholder="Referencia catastral (si la tiene)" maxlength="20"><input id="anFecha" type="date">
    <button class="btn" id="anOk">Registrar en la cadena</button></div></div>`), { ancho: 560 });
  m.el.querySelector('#anOk').addEventListener('click', async () => {
    const v = (id) => m.el.querySelector(id).value.trim();
    try { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/anuncios', { metodo: 'POST', cuerpo: { portal: v('#anPortal'), url: v('#anUrl'), referencia: v('#anRef'), precio: +v('#anPrecio'), superficie: +v('#anSup'), municipio: v('#anMun'), zona: v('#anZona'), rc: v('#anRc'), fecha: v('#anFecha') || undefined } });
      toast(r.existente ? 'Ese anuncio ya estaba en la cadena' : `Anuncio registrado: ${r.bloque.id} · ubicación ${r.bloque.ubicacion}`, 'ok', 6000); m.cerrar(); refrescar(300); }
    catch (e) { toast(e.message, 'bad', 7000); }
  });
});
$('#bExplorar').addEventListener('click', async () => {
  $('#bExplorar').disabled = true; toast('Ona consulta Catastro…');
  try { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/explorar', { metodo: 'POST', cuerpo: { zona: $('#selZona').value } }); toast(r.error ? 'Catastro: ' + r.error : r.omitido || `${r.parcelas} parcelas cerca · ${r.nuevos.length} bloques nuevos`, r.error ? 'bad' : 'ok'); }
  catch (e) { toast(e.message, 'bad'); } finally { $('#bExplorar').disabled = false; }
});

// —— proyectos: debates y tarjetas ——
function pintarProyectos() {
  const ps = S.estado.proyectos;
  if (!S.sel || !ps.some((p) => p.id === S.sel)) S.sel = (ps.slice().reverse().find((p) => ['simulado', 'en debate', 'auditado'].includes(p.estado)) || ps.at(-1))?.id;
  $('#proyChips').innerHTML = String(h`${ps.slice(-12).reverse().map((p) => h`<span class="proy-chip ${p.id === S.sel ? 'on' : ''}" data-p="${p.id}">${p.id} <span class="pill ${COL_ESTADO[p.estado] || ''}" style="padding:1px 6px">${p.estado}</span></span>`)}`);
  pintarDebate();
  const ts = ps.filter((p) => ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) || p.elevacion).slice(-9).reverse();
  $('#tarjetas').innerHTML = ts.length ? String(h`${ts.map(tarjeta)}`) : '<div class="dim">Aún no hay proyectos aprobados por el comité del laboratorio.</div>';
}
$('#proyChips').addEventListener('click', (e) => { const c = e.target.closest('[data-p]'); if (c) { S.sel = c.dataset.p; pintarProyectos(); } });
function pintarDebate() {
  const p = S.estado.proyectos.find((x) => x.id === S.sel);
  if (!p) { $('#debate').innerHTML = '<div class="dim">Sin proyectos todavía: Vera propondrá el primero cuando la evolución tenga un candidato verificado.</div>'; return; }
  $('#debate').innerHTML = String(h`<div class="dictamen"><b>${p.id} · ${p.nombre}</b> <span class="pill ${COL_ESTADO[p.estado] || ''}">${p.estado}</span><br>
    <span class="dim">${p.n} × «${p.modelo.nombre}» sobre ${p.terreno.id} (${num(p.terreno.superficie)} m², ${p.terreno.evidencia}) · propuesto por ${agente(p.por).nombre} (${p.origen})</span>
    ${p.sim ? h`<br>Monte Carlo ${num(p.sim.nSim)}: <b>${pct(p.sim.anual, 1)}</b> anual del conjunto · capital ${pct(p.sim.anualCapital, 1)} · CVaR 5 % ${pct(p.sim.cvar5, 1)} · P(pérdida) ${pct(p.sim.probPerdida, 1)} ${ev('simulado', 'Monte Carlo sobre el motor del dossier y el Puente')}` : ''}
    <div style="margin-top:6px"><button class="btn fant peq" data-det="${p.id}">Ver el expediente completo</button></div></div>
    ${p.debate.map((d) => { const a = agente(d.agente); return h`<div class="msg"><div class="av" style="background:${a.color}">${a.nombre[0]}</div><div class="bur"><div class="quien"><b>${d.nombre}</b> ${d.rol} <span class="voto ${VOTO[d.voto]}">${d.voto}</span><span class="dim">cerebro ${d.cerebro}${d.modelo ? ` (${d.modelo}, ${d.esfuerzo}, ${num(d.usd, 4)} $${d.herramientas?.length ? ', usó ' + d.herramientas.join(', ') : ''})` : ''} · ${hora(d.ts)}</span>${d.respaldo ? h`<span class="warn">Claude no disponible: ${d.respaldo}</span>` : ''}</div>${d.texto}${d.motivos?.length ? h`<div class="dim" style="margin-top:3px">Motivos: ${d.motivos.join(' · ')}</div>` : ''}</div></div>`; })}
    ${p.comite ? h`<div class="dictamen" style="border-color:${p.comite.aprobado ? 'var(--mint)' : 'var(--red)'}"><b>Comité de agentes: ${p.comite.aprobado ? 'aprobado; pasa al consejo' : 'rechazado'}</b> · ${p.comite.motivo}<br><span class="dim">${p.comite.nota}</span></div>` : ''}
    ${p.comision ? bloqueComision(p.comision) : ''}
    ${p.consejo ? bloqueConsejo(p.consejo) : ''}`);
  const d = $('#debate'); d.scrollTop = d.scrollHeight;
}
$('#debate').addEventListener('click', (e) => { const b = e.target.closest('[data-det]'); if (b) expediente(b.dataset.det); });
function bloqueComision(c) {
  return h`<div class="dictamen" style="border-color:var(--${c.autoriza ? 'acc' : 'red'})"><b>Comisión de promociones: ${c.autoriza ? 'autoriza' : 'no autoriza'}</b> · ${c.favor} de ${c.asientos.length} a favor${c.vetos?.length ? h` · <span class="warn">veto: ${c.vetos.join('; ')}</span>` : ''}
    <div class="consejo-b">${c.asientos.map((a) => h`<div><b>${a.nombre}</b> <span class="voto ${VOTO[a.voto]}">${a.voto}</span><div class="dim">${a.titulo}</div>${a.texto}</div>`)}</div>
    ${c.condiciones?.length ? h`<div class="dim" style="margin-top:4px">A cumplir: ${c.condiciones.join(' · ')}</div>` : ''}<span class="dim">${c.nota}</span></div>`;
}
function bloqueConsejo(c) {
  const [col, txt] = VEREDICTO[c.veredicto] || ['', c.veredicto];
  return h`<div class="dictamen" style="border-color:var(--${col})"><b>Consejo de expertos: ${txt}</b> · ${c.favor} a favor${c.vetos?.length ? h` · <span class="warn">veto: ${c.vetos.join('; ')}</span>` : ''}
    ${c.condiciones?.length ? h`<div style="margin-top:3px">Falta: ${c.condiciones.join(' · ')}</div>` : ''}
    ${c.avisos?.length ? h`<div class="dim" style="margin-top:3px">Avisos (no bloquean): ${c.avisos.join(' · ')}</div>` : ''}
    <div class="consejo-b">${c.asientos.map((a) => h`<div><b>${a.nombre}</b> <span class="voto ${VOTO[a.voto]}">${a.voto}</span><div class="dim">${a.titulo}</div>${a.texto}</div>`)}</div><span class="dim">${c.nota}</span></div>`;
}
function tarjeta(p) {
  const s = p.sim || {}; const hi = s.histograma;
  const mx = hi ? Math.max(...hi.h) : 1, paso = hi ? (hi.hasta - hi.desde) / hi.h.length : 0;
  return h`<div class="tarjeta" data-det="${p.id}"><div class="plano"><img src="/space.med/plataforma-en-linea/api/laboratorio/generador/plano/${encodeURIComponent(p.modelo.id)}?canal=consola" alt="Planta de ${p.modelo.nombre}" loading="lazy"></div>
    <div style="display:flex;justify-content:space-between;gap:6px;align-items:start"><h4>${p.nombre}</h4><span class="pill ${COL_ESTADO[p.estado] || ''}">${p.elevacion ? 'elevado: ' + p.elevacion.estado : p.estado}</span></div>
    <div class="dim" style="font-size:11.5px">${p.n} × ${p.modelo.familia} · ${num(p.modelo.construida, 0)} m² · ${p.terreno.rc ? 'RC ' + p.terreno.rc : 'parcela simulada'} · ${p.terreno.geohash}</div>
    <div class="metricas"><div><b>${pct(s.anual, 1)}</b><span>anual conjunto</span></div><div><b>${pct(s.cvar5, 1)}</b><span>CVaR 5 %</span></div><div><b>${pct(s.probPerdida, 1)}</b><span>P(pérdida)</span></div>
      <div><b>${eur(s.aportado / 1000).replace(' €', ' k€')}</b><span>capital + préstamo</span></div><div><b>${pct(s.anualCapital, 1)}</b><span>anual capital</span></div><div><b>${eur(p.ventaM2)}</b><span>venta / m²</span></div></div>
    ${hi ? h`<div class="hist" title="Distribución de la rentabilidad anual (Monte Carlo)">${hi.h.map((v, i) => h`<i class="${hi.desde + (i + 0.5) * paso < 0 ? 'neg' : ''}" style="height:${(100 * v) / mx}%"></i>`)}</div>` : ''}
    <div class="dim" style="font-size:10.5px">Simulación del laboratorio ${ev('simulado')} · no es una oferta ni una previsión.</div></div>`;
}
$('#tarjetas').addEventListener('click', (e) => { const b = e.target.closest('[data-det]'); if (b) expediente(b.dataset.det); });

async function expediente(id) {
  const p = await pedir('/space.med/plataforma-en-linea/api/laboratorio/proyectos/' + id); const s = p.sim || {};
  const m = modal(String(h`<div class="detalle"><div class="eti">Expediente del laboratorio · ${p.estado}</div><h3>${p.id} · ${p.nombre}</h3>
    <table><tr><td>Parcela</td><td>${p.terreno.id} · ${p.terreno.rc || 'sin referencia catastral'} · ${num(p.terreno.superficie)} m² ${ev(p.terreno.evidencia)}</td></tr>
    <tr><td>Casa (motor del generador)</td><td>${p.n} × «${p.modelo.nombre}» (${p.modelo.familia}) · ${num(p.modelo.construida, 1)} m² · huella ${num(p.modelo.huella, 1)} m² · ${p.modelo.dormitorios} dorm.</td></tr>
    <tr><td>Economía</td><td>venta ${eur(p.ventaM2)}/m² · obra ${eur(p.costSqm)}/m² · capital ${pct(p.equityPct)} del coste · préstamo al ${num(p.rate, 2)} %<br>comisiones: estructuración ${num(p.comisiones.estructuracion, 2)} %, éxito ${num(p.comisiones.exito, 1)} %, preferente ${num(p.comisiones.preferente, 1)} % ${ev('concepto', 'propuesta de space.med')}</td></tr>
    <tr><td>Monte Carlo</td><td>${num(s.nSim)} escenarios: ${pct(s.anual, 1)} anual del conjunto (capital ${pct(s.anualCapital, 1)}), p5 ${pct(s.p5, 1)}, CVaR 5 % ${pct(s.cvar5, 1)}, P(pérdida) ${pct(s.probPerdida, 1)} · aportan ${eur(s.aportado)} · grupo space.med ${eur(s.grupo)} ${ev('simulado')}<div class="mono-peq">huella ${s.huella || '—'}</div></td></tr>
    ${p.prediccionRed ? h`<tr><td>Predicción de la red</td><td>${pct(p.prediccionRed.anual, 1)} anual · P(pérdida) ${pct(p.prediccionRed.probPerdida, 1)} (criba; decide Monte Carlo)</td></tr>` : ''}
    ${p.auditoria ? h`<tr><td>Auditoría (${p.auditoria.veredicto})</td><td>${p.auditoria.hallazgos.map((x) => h`<div>${x.nivel === 'grave' ? '⚠ ' : '· '}${x.texto}</div>`)}<span class="dim">Recalculado con otra semilla: ${pct(p.auditoria.recalculo.anual, 1)} · libro ${p.auditoria.libro.ok ? 'íntegro' : 'ROTO'} · cadena ${p.auditoria.cadena.ok ? 'íntegra' : 'ROTA'}</span></td></tr>` : ''}
    ${p.cumplimiento ? h`<tr><td>Cumplimiento</td><td>${p.cumplimiento.map((x) => h`<div>${x.nivel === 'veto' ? '⛔ ' : x.nivel === 'ok' ? '✓ ' : '· '}${x.texto}</div>`)}<span class="dim">Lectura de diseño, no asesoramiento jurídico.</span></td></tr>` : ''}
    ${p.analisis ? h`<tr><td>Estrés y sensibilidad ${ev('simulado')}</td><td>Con todo en contra (venta −12 %, obra +10 %, +6 meses, +1,5 puntos): <b>${pct(p.analisis.estres.anual, 1)}</b> anual, CVaR ${pct(p.analisis.estres.cvar5, 1)}, P(pérdida) ${pct(p.analisis.estres.probPerdida, 1)} ${ev('concepto', 'supuestos del estrés')}<br>
      La venta puede caer un <b>${pct(p.analisis.equilibrio.caidaVentaMax, 0)}</b> antes de perder · ${p.analisis.sensibilidad.map((x) => `${x.factor}: ${num(x.delta * 100, 1)} pts`).join(' · ')}</td></tr>
      <tr><td>Sistema CUEVA</td><td>${p.analisis.cueva.encaja ? 'encaja' : 'no encaja: ' + p.analisis.cueva.motivos.join('; ')} · obra ${eur(p.analisis.cueva.obraTotal)} por tramos ${p.analisis.cueva.tramos.map((x) => `${x.tramo} ${eur(x.importe)}`).join(' · ')}</td></tr>
      <tr><td>Mercado</td><td>${p.analisis.mercado.zona}: referencia ${eur(p.analisis.mercado.ventaRef)}/m² ${ev(p.analisis.mercado.evidenciaPrecio, p.analisis.mercado.fuente)} · prima sobre el préstamo ${pct(p.analisis.mercado.primaSobrePrestamo, 1)}</td></tr>` : ''}
    ${p.comite ? h`<tr><td>Comité</td><td>${p.comite.aprobado ? 'aprobado' : 'rechazado'} · ${p.comite.motivo}</td></tr>` : ''}
    ${p.comision ? h`<tr><td>Comisión de promociones</td><td>${bloqueComision(p.comision)}</td></tr>` : ''}
    ${p.consejo ? h`<tr><td>Consejo de expertos</td><td>${bloqueConsejo(p.consejo)}</td></tr>` : ''}
    ${p.calibracion ? h`<tr><td>Calibración de los agentes</td><td>${p.calibracion.resultado.join(' · ') || '—'} <span class="dim">(frente a la decisión del ${p.calibracion.quien})</span></td></tr>` : ''}
    ${p.terreno.evidencia === 'simulado' ? h`<tr><td>Parcela real</td><td>${p.asociado ? h`Oferta asociada a la parcela real ${p.asociado.rc || p.asociado.terreno} → <b>${p.asociado.proyecto}</b>` : h`Parcela tipo HIPOTÉTICA: Ona busca la parcela real${p.buscandoParcela ? ` (${p.buscandoParcela.intentos} intentos)` : ''}. No se eleva ni se publica hasta asociarla. ${S.puedeDecidir ? h`<button class="btn fant peq" data-acc="asociar">Buscar ahora</button>` : ''}`}</td></tr>` : ''}
    ${p.terreno.anuncio ? h`<tr><td>Anuncio</td><td>${p.terreno.anuncio.portal}${p.terreno.anuncio.referencia ? ' · ref. ' + p.terreno.anuncio.referencia : ''} · ${p.terreno.anuncio.fecha} · ubicación ${p.terreno.ubicacion}${p.terreno.anuncio.url ? h` · <a href="${p.terreno.anuncio.url}" target="_blank" rel="noopener noreferrer">ver anuncio</a>` : ''}</td></tr>` : ''}
    <tr><td>Asientos del libro del laboratorio</td><td>${(p.asientos || []).join(', ')}</td></tr>
    ${p.elevacion ? h`<tr><td>Elevación a la dirección</td><td>${p.elevacion.id} · ${p.elevacion.estado} · por ${p.elevacion.por}${p.elevacion.propuesta ? ' · propuesta ' + p.elevacion.propuesta + ' en la consola' : ''}${p.elevacion.decididaPor ? ' · decidida por ' + p.elevacion.decididaPor : ''}</td></tr>` : ''}</table>
    ${S.puedeDecidir ? botonesHumanos(p) : ''}</div>`), { ancho: 760 });
  m.el.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', async () => {
    try {
      if (b.dataset.acc === 'asociar') { const r = await pedir(`/space.med/plataforma-en-linea/api/laboratorio/proyectos/${p.id}/asociar`, { metodo: 'POST' }); toast(r.asociado ? `Asociada a una parcela real: ${r.asociado}` : `Aún no hay parcela real que encaje: ${r.motivo}`, r.asociado ? 'ok' : 'warn', 6000); m.cerrar(); refrescar(); return; }
      if (b.dataset.acc === 'consejo') { const c = await pedir(`/space.med/plataforma-en-linea/api/laboratorio/proyectos/${p.id}/consejo`, { metodo: 'POST' }); toast(`Consejo: ${(VEREDICTO[c.veredicto] || [])[1] || c.veredicto}`, c.veredicto === 'definitiva' ? 'ok' : 'warn', 6000); m.cerrar(); refrescar(); return; }
      if (b.dataset.acc === 'elevar') {
        if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = 'Confirmar: crear la propuesta pendiente en la consola'; return; }
        await pedir(`/space.med/plataforma-en-linea/api/laboratorio/proyectos/${p.id}/elevar`, { metodo: 'POST', cuerpo: { nota: 'Elevado desde el laboratorio' } }); toast(String(h`Elevado: pendiente en <a href="/space.med/plataforma-en-linea/consola/#/elevaciones" target="_blank">«Elevadas a dirección»</a> de la consola`), 'ok', 8000); }
      else { await pedir(`/space.med/plataforma-en-linea/api/laboratorio/elevaciones/${p.elevacion.id}/decidir`, { metodo: 'POST', cuerpo: { aprobar: b.dataset.acc === 'aprobar', nota: 'Decisión desde el laboratorio' } }); toast('Decisión anotada en los dos libros', 'ok'); }
      m.cerrar(); refrescar();
    } catch (e) { toast(e.message, 'bad'); }
  }));
}
function botonesHumanos(p) {
  const puedeElevar = ['aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) && (!p.elevacion || p.elevacion.estado === 'rechazada');
  if (p.elevacion?.estado === 'pendiente') return h`<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn peq" data-acc="aprobar">Aprobar estudiar en la plataforma</button><button class="btn sec peq" data-acc="rechazar">No aprobar</button><span class="dim" style="font-size:11.5px">Decisión de una persona de la dirección (también desde la consola).</span></div>`;
  const reconvocar = ['en consejo', 'aprobado', 'en campaña', 'campaña cerrada'].includes(p.estado) ? h`<button class="btn fant peq" data-acc="consejo">Convocar de nuevo el consejo</button>` : '';
  if (puedeElevar) {
    const motivo = p.terreno.evidencia === 'simulado' ? 'Parcela simulada: no puede salir del laboratorio.' : p.consejo && p.consejo.veredicto !== 'definitiva' ? `Sin aprobación definitiva del consejo (${p.consejo.veredicto}): ${(p.consejo.condiciones || []).join('; ') || (p.consejo.vetos || []).join('; ')}` : 'Crea una propuesta pendiente en «Elevadas a dirección» de la consola. No abre inversión.';
    const bloqueado = p.terreno.evidencia === 'simulado' || (p.consejo && p.consejo.veredicto !== 'definitiva');
    return h`<div style="display:flex;gap:8px;margin-top:12px;align-items:center;flex-wrap:wrap"><button class="btn med peq" data-acc="elevar" ${bloqueado ? 'disabled' : ''}>Elevar a la dirección</button>${reconvocar}<span class="dim" style="font-size:11.5px">${motivo}</span></div>`;
  }
  if (reconvocar) return h`<div style="display:flex;gap:8px;margin-top:12px">${reconvocar}</div>`;
  return '';
}

// —— ámbitos de estudio ——
const NIVEL = { isla: 'isla', municipio: 'municipio', provincia: 'provincia', comunidad: 'comunidad', nacional: 'nacional' };
function pintarAmbitos() {
  const L = S.estado.ambitos || []; if (!$('#ambitos')) return;
  const act = L.filter((a) => a.estado === 'activo');
  $('#ambInfo').textContent = `${act.length} activos · ${act.reduce((s, a) => s + a.zonas.length, 0)} zonas · Ona reparte Catastro con un bandido de Thompson`;
  $('#ambitos').innerHTML = String(h`${L.slice().reverse().map((a) => h`<div class="amb ${a.estado}"><h4>${a.nombre} <span class="pill">${NIVEL[a.nivel]}</span><span class="pill ${a.estado === 'activo' ? 'mint' : a.estado === 'propuesto' ? 'amber' : ''}">${a.estado}</span><span class="pill" title="prioridad">P${a.prioridad}</span></h4>
    <div class="dim">${a.id} · ${a.por}${a.motivo ? ' · ' + a.motivo : ''}</div>
    ${a.objetivo ? h`<div style="margin:4px 0"><b>Objetivo: ${a.objetivo.progreso}/${a.objetivo.aprobados} aprobados</b> ${a.objetivo.cumplido ? h`<span class="pill mint">cumplido</span>` : h`<span class="pill amber">en foco</span>`}<div class="barra"><i style="width:${Math.min(100, (100 * a.objetivo.progreso) / a.objetivo.aprobados)}%"></i></div></div>` : ''}
    <div>${a.zonas.length}/${a.maxZonas} zonas${a.pendientes ? ` · ${a.pendientes} por desplegar` : ''}${a.provinciasPorListar ? ` · municipios de ${a.provinciasPorListar} provincia(s) por listar` : ''} · ${num(a.totales.consultas)} consultas · <b>${num(a.totales.solares)} solares</b>${a.totales.mejorAnual > -1 ? h` · mejor isla ${pct(a.totales.mejorAnual, 1)}` : ''}</div>
    <div class="zs">${a.zonas.map((z) => h`<div class="z"><span>${z.nombre}${z.foral ? h` <span class="dim">(catastro foral)</span>` : ''}</span><span class="dim" title="${z.consultas} consultas · ${z.parcelas} parcelas vistas">${z.solares}/${z.consultas} ${z.mejor ? '· ' + pct(z.mejor.anual, 1) : ''}</span><span title="obra ${num(z.obraM2)} €/m² · ${z.fuenteObra || ''}">${ev(z.evidenciaPrecio, `${num(z.ventaM2)} €/m² venta`)} <span title="${z.fuenteSuelo || ''}">${ev(z.evidenciaSuelo, `suelo ${num(z.sueloM2)} €/m² · ${z.anunciosSuelo} anuncio${z.anunciosSuelo === 1 ? '' : 's'}`)}</span> <span class="dim">obra ${num(z.obraM2)}</span>${S.puedeDecidir ? h` <button class="btn fant peq" data-ref="${z.id}" data-nom="${z.nombre}" title="Fijar la referencia de precios con su fuente" style="padding:1px 6px">€</button>` : ''}</span></div>`)}</div>
    ${S.puedeDecidir && a.estado !== 'cerrado' ? h`<div class="acc">${a.estado !== 'activo' ? h`<button class="btn peq" data-amb="${a.id}" data-e="activo">${a.estado === 'propuesto' ? 'Activar (lo propuso Mar)' : 'Reanudar'}</button>` : h`<button class="btn sec peq" data-amb="${a.id}" data-e="pausado">Pausar</button>`}
      <select data-prio="${a.id}">${[1, 2, 3, 4, 5].map((n) => h`<option value="${n}" ${n === a.prioridad ? 'selected' : ''}>prioridad ${n}</option>`)}</select>${a.nivel !== 'isla' ? h`<button class="btn fant peq" data-amb="${a.id}" data-e="cerrado">Cerrar</button>` : ''}</div>` : ''}</div>`)}`);
}
$('#bAmbito')?.addEventListener('click', async () => {
  const texto = $('#inAmbito').value.trim(); if (!texto) return toast('Escribe qué estudiar: un municipio, una provincia, una comunidad o «España»', 'warn');
  $('#bAmbito').disabled = true; toast('Ubicando «' + texto + '»…');
  try { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/ambitos', { metodo: 'POST', cuerpo: { texto, nivel: $('#selNivel').value || null, prioridad: +$('#selPrio').value, objetivo: $('#inObjetivo').value || null } }); toast(r.existente ? 'Ese ámbito ya estaba en estudio' : `Encargado: ${r.ambito.nivel} ${r.ambito.nombre}. Se despliega por zonas.`, 'ok', 6000); $('#inAmbito').value = ''; refrescar(200); }
  catch (e) { toast(e.message, 'bad', 7000); } finally { $('#bAmbito').disabled = false; }
});
$('#ambitos')?.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-amb]'), r = e.target.closest('[data-ref]');
  try {
    if (b) { await pedir('/space.med/plataforma-en-linea/api/laboratorio/ambitos/' + b.dataset.amb, { metodo: 'POST', cuerpo: { estado: b.dataset.e } }); refrescar(150); }
    if (r) fichaReferencia(r.dataset.ref, r.dataset.nom);
  } catch (err) { toast(err.message, 'bad'); }
});
$('#ambitos')?.addEventListener('change', async (e) => { const s = e.target.closest('[data-prio]'); if (!s) return; try { await pedir('/space.med/plataforma-en-linea/api/laboratorio/ambitos/' + s.dataset.prio, { metodo: 'POST', cuerpo: { prioridad: +s.value } }); refrescar(150); } catch (err) { toast(err.message, 'bad'); } });
function fichaReferencia(zid, nombre) {
  const z = S.estado.zonas.find((x) => x.id === zid) || {};
  const m = modal(String(h`<div class="detalle"><div class="eti">Referencia de precios con fuente</div><h3>${nombre}</h3>
    <p class="muted">Ahora: ${num(z.ventaM2)} €/m² venta y ${num(z.sueloM2)} €/m² suelo ${ev(z.evidencia, z.fuente)}<br><span class="dim">${z.fuente}</span></p>
    <div class="col" style="gap:8px"><select id="rfNivel"><option value="zona">solo esta zona</option>${z.provincia ? h`<option value="provincia">toda su provincia</option>` : ''}${z.ccaa ? h`<option value="comunidad">toda su comunidad</option>` : ''}</select>
    <input id="rfVenta" type="number" placeholder="Venta €/m² (obra nueva unifamiliar)" value="${z.ventaM2 || ''}"><input id="rfSuelo" type="number" placeholder="Suelo urbano €/m²" value="${z.sueloM2 || ''}">
    <input id="rfObra" type="number" placeholder="Coste de obra €/m² (casa Natura de referencia; opcional)" value="${z.obraM2 || ''}"><span class="dim" style="font-size:11.5px">Obra ahora: ${num(z.obraM2)} €/m² · ${z.evidenciaObra || ''} · ${z.fuenteObra || ''}</span>
    <input id="rfFuente" placeholder="Fuente: tasación, estadística oficial con trimestre, API…" maxlength="300">
    <button class="btn" id="rfOk">Fijar referencia (evidencia «validar»)</button><span class="dim" style="font-size:11.5px">Queda en el libro. Las parcelas ya registradas conservan su precio en la cadena; el consejo deja de pedir este dato.</span></div></div>`), { ancho: 520 });
  m.el.querySelector('#rfOk').addEventListener('click', async () => {
    const nivel = m.el.querySelector('#rfNivel').value;
    try { await pedir('/space.med/plataforma-en-linea/api/laboratorio/referencias', { metodo: 'POST', cuerpo: { nivel, codigo: nivel === 'zona' ? zid : nivel === 'provincia' ? z.provincia : z.ccaa, ...(+m.el.querySelector('#rfVenta').value !== +(z.ventaM2 || 0) || +m.el.querySelector('#rfSuelo').value !== +(z.sueloM2 || 0) ? { ventaM2: m.el.querySelector('#rfVenta').value || null, sueloM2: m.el.querySelector('#rfSuelo').value || null } : {}), obraM2: +m.el.querySelector('#rfObra').value !== +(z.obraM2 || 0) ? (m.el.querySelector('#rfObra').value || null) : null, fuente: m.el.querySelector('#rfFuente').value } }); toast('Referencia fijada con su fuente', 'ok'); m.cerrar(); refrescar(150); }
    catch (e) { toast(e.message, 'bad', 7000); }
  });
}

// —— campañas ——
function pintarCampanas() {
  const cs = S.estado.campanas.slice().reverse().slice(0, 6);
  $('#campanas').innerHTML = cs.length ? String(h`${cs.map((c) => h`<div class="camp"><div style="display:flex;justify-content:space-between;gap:8px"><b>${c.id} · ${c.nombre}</b><span class="pill ${c.estado === 'activa' ? 'amber' : 'mint'}">${c.estado === 'activa' ? 'activa' : c.resultado}</span></div>
    <div class="barra"><i style="width:${Math.min(100, (100 * c.captado) / c.objetivo)}%"></i></div>
    <div class="dim" style="font-size:11.5px;margin-top:4px">${eur(c.captado)} de ${eur(c.objetivo)} · ${num(c.inversores)} inversores sintéticos · turno ${c.turnos} ${ev('simulado')}</div>
    <div class="variantes">${c.variantes.map((v) => h`<div class="variante ${c.ganadora === v.id ? 'gana' : ''}"><b>${v.id} · ${v.titulo}</b><div class="dim">${v.texto}</div><div>${num(v.impactos)} impactos · ${num(v.interesados)} interesados · ${num(v.compromisos)} compromisos</div></div>`)}</div></div>`)}`)
    : '<div class="dim">Pau lanzará una campaña simulada en cuanto el comité apruebe un proyecto.</div>';
}

// —— actividad ——
const COL_TIPO = { error: 'var(--red)', comite: 'var(--mint)', elevacion: 'var(--amber)' };
function itemAct(it) { const a = agente(it.de); return h`<div class="act"><span class="pt" style="background:${COL_TIPO[it.tipo] || a.color}"></span><div><b>${a.nombre}</b>${it.a ? h` → ${agente(it.a).nombre}` : ''} · ${it.texto}<div class="t">${hora(it.ts)} · ${it.tipo}</div></div></div>`; }
function pintarActividad() { $('#actividad').innerHTML = String(h`${S.estado.actividad.slice().reverse().map(itemAct)}`); $('#actInfo').textContent = `${num(S.estado.actividad.length)} recientes`; }

function pintarConectores() {
  const C = S.estado.conectores, L = S.estado.libro;
  $('#conectores').innerHTML = String(h`<div class="con">
    <div class="it"><b>Catastro ${C.catastro.activo ? h`<span class="pill mint">activo</span>` : h`<span class="pill">desactivado</span>`}</b>${C.catastro.fuente}<br><span class="dim">${num(C.catastro.peticiones)} peticiones · ${num(C.catastro.cache)} de caché · ${num(C.catastro.errores)} errores · hoy ${C.catastro.hoy?.n || 0}/${C.catastro.presupuestoDiario} consultas automáticas</span>${C.catastro.ultimaError ? h`<br><span class="warn">Último error: ${C.catastro.ultimaError}</span>` : ''}</div>
    <div class="it"><b>Idealista <span class="pill ${C.idealista.activo ? 'mint' : ''}">${C.idealista.activo ? 'activo' : 'desactivado'}</span></b>${C.idealista.texto}</div>
    <div class="it"><b>Generador de modelos <span class="pill acc">${C.generador.modelos} modelos</span></b>Copia del laboratorio (${C.generador.carpeta}) usada como librería · ${C.generador.estado}<br><span class="dim">${C.generador.familias.join(' · ')}</span></div>
    <div class="it"><b>Cerebro Claude <span class="pill ${C.claude.disponible ? 'amber' : ''}">${C.claude.disponible ? 'disponible' : 'no disponible'}</span></b>${C.claude.modelo} · tope ${C.claude.topeUsd} $ · gastado ${num(C.claude.gastoUsd, 4)} $ · ${num(C.claude.llamadas)} llamadas${C.claude.motivo ? h`<br><span class="dim">${C.claude.motivo}</span>` : ''}</div>
    <div class="it"><b>Libro del laboratorio</b>${num(L.asientos)} asientos · ${num(L.sellos)} sellos de Merkle · clave ${L.huellaClave}<br><button class="btn fant peq" id="bVerificar" style="margin-top:6px">Verificar libro y cadena</button></div>
    <div class="it"><b>Límites urbanísticos de trabajo</b>ocupación ${pct(S.estado.urbanismo.ocupacion)} · edificabilidad ${num(S.estado.urbanismo.edificabilidad, 1)} m²/m² ${ev('concepto', 'hipótesis del laboratorio: validar con el planeamiento')}</div></div>`);
  $('#bVerificar').addEventListener('click', async () => { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/libro/verificar'); toast(`Libro: ${r.libro.ok ? 'íntegro' : 'ROTO'} (${r.libro.asientos} asientos, ${r.libro.ms} ms) · cadena: ${r.cadena.ok ? 'íntegra' : 'ROTA'} (${r.cadena.bloques} bloques)`, r.libro.ok && r.cadena.ok ? 'ok' : 'bad', 7000); });
}

// —— controles ——
$('#bPausa').addEventListener('click', async () => { try { const r = await pedir('/space.med/plataforma-en-linea/api/laboratorio/control', { metodo: 'POST', cuerpo: { accion: S.estado.resumen.pausado ? 'reanudar' : 'pausar' } }); S.estado.resumen = r; pintarCabecera(); } catch (e) { toast(e.message, 'bad'); } });
$('#bPaso').addEventListener('click', async () => { try { await pedir('/space.med/plataforma-en-linea/api/laboratorio/control', { metodo: 'POST', cuerpo: { accion: 'paso' } }); } catch (e) { toast(e.message, 'bad'); } });
$('#bMcp').addEventListener('click', async () => {
  try { const m = await pedir('/space.med/plataforma-en-linea/api/laboratorio/mcp'); modal(String(h`<div class="detalle"><div class="eti">Agentes externos</div><h3>Servidor MCP del laboratorio</h3><p class="muted">JSON-RPC 2.0 por HTTP (respuesta JSON). Herramientas: estado_laboratorio, encargar_estudio, ambitos, buscar_terreno, proponer_proyecto, simular, analizar_proyecto, debatir, auditar, votar, consejo, campana y fijar_referencia. Un agente externo solo actúa dentro del laboratorio.</p>
    <table><tr><td>URL</td><td class="mono-peq">${m.url}</td></tr><tr><td>Cabecera</td><td class="mono-peq">${m.cabecera}</td></tr><tr><td>Claude Code</td><td class="mono-peq">${m.claudeCode}</td></tr></table><p class="dim">${m.nota}</p></div>`), { ancho: 680 }); }
  catch (e) { toast(e.message, 'bad'); }
});

// —— cerebros ——
let tCer = null;
function refrescarCerebros(ms = 500) {
  clearTimeout(tCer);
  tCer = setTimeout(async () => {
    try { const C = await pedir('/space.med/plataforma-en-linea/api/laboratorio/cerebros'); pintarCerebros(C, { puedeDecidir: S.puedeDecidir, persona: S.persona || 'dirección', cambiar: (id, cerebro) => pedir(`/space.med/plataforma-en-linea/api/laboratorio/agentes/${id}/cerebro`, { metodo: 'POST', cuerpo: { cerebro } }).then(() => { refrescarCerebros(0); refrescar(300); }) }); } catch {}
  }, ms);
}

// —— tiempo real ——
let refrescoPend = null;
function refrescar(ms = 300) { clearTimeout(refrescoPend); refrescoPend = setTimeout(async () => { try { S.estado = await pedir('/space.med/plataforma-en-linea/api/laboratorio/estado'); pintarTodo(); } catch {} }, ms); }
let es = null, espera = 1000;
function escuchar() {
  es = new EventSource('/space.med/plataforma-en-linea/api/laboratorio/eventos?canal=consola');
  es.onopen = () => { espera = 1000; $('#vivo').classList.remove('off'); };
  es.onerror = () => { $('#vivo').classList.add('off'); es.close(); setTimeout(async () => { try { await pedir('/space.med/plataforma-en-linea/api/laboratorio/estado').then((x) => { S.estado = x; pintarTodo(); }); } catch {} escuchar(); }, espera); espera = Math.min(espera * 2, 15000); };
  es.onmessage = (m) => {
    const e = JSON.parse(m.data); const E = S.estado;
    if (e.tipo === 'actividad') {
      E.actividad.push(e.it); if (E.actividad.length > 120) E.actividad.shift();
      $('#actividad').insertAdjacentHTML('afterbegin', String(itemAct(e.it))); while ($('#actividad').children.length > 120) $('#actividad').lastElementChild.remove();
      const a = agente(e.it.de); grafo.pulso(e.it.de, e.it.a, a.color);
      if (e.it.a) { const k = e.it.de + '>' + e.it.a; E.interacciones[k] = (E.interacciones[k] || 0) + 1; }
      const ag = E.agentes.find((x) => x.id === e.it.de) || E.externos.find((x) => x.id === e.it.de);
      if (!ag && e.it.de?.startsWith('ext-')) refrescar(); else if (ag) { ag.estado = e.it.texto; ag.acciones = (ag.acciones || 0) + 1; }
    } else if (e.tipo === 'bloque') { E.terrenos.push(e.b); mapa.nuevo(e.b.id); mapa.set({ terrenos: E.terrenos }); refrescar(800); }
    else if (e.tipo === 'consulta') { E.consultas.push(e.c); mapa.set({ consultas: E.consultas }); }
    else if (e.tipo === 'red') { refrescarRed(); }
    else if (e.tipo === 'generacion') { E.evolucion.historia.push(e.g); dibujarEvo($('#svgEvo'), E.evolucion.historia); refrescar(1200); }
    else if (e.tipo === 'proyecto' || e.tipo === 'debate' || e.tipo === 'campana') refrescar(600);
    else if (e.tipo === 'turno') { E.resumen = e.resumen; pintarCabecera(); }
    else if (e.tipo === 'estado') { refrescar(200); refrescarCerebros(300); }
    else if (e.tipo === 'asiento' && /^(cerebro\.|agente\.cerebro)/.test(e.a.tipo)) refrescarCerebros(300);
  };
}

cargar().catch((e) => { console.error(e); toast('No se pudo cargar el laboratorio: ' + e.message, 'bad', 9000); });
