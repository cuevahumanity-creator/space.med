// space.med · app · analítica, alertas (precio, hitos, novedades), favoritos, feed de novedades, mi agente (MCP),
// contratos y el menú «Más». Alertas, novedades, agentes y contratos usan la API de la sesión C (/space.med/plataforma-en-linea/api/yo/...).
import { api, h, $, $$, eur, eurK, pct, num, fecha, fechaHora, rel, icon, ev, toast, donut, faseColor, FASE_NOMBRE, iniciales } from '/space.med/plataforma-en-linea/comun/sm.js';
import { ico, barrasH, nivelRiesgo } from '/space.med/plataforma-en-linea/app/graficos.js';
import { enlazarFavoritos } from '/space.med/plataforma-en-linea/app/invertir.js';
import { hojaCambiarInversor, salir } from '/space.med/plataforma-en-linea/app/acceso.js';
import { firmarMensaje } from '/space.med/plataforma-en-linea/comun/cripto/eth.mjs';

const noDisponible = (que) => h`<div class="card vacio">${icon('alerta')} ${que} aún no está disponible en este servidor (lo activa el módulo de agentes y novedades).</div>`;

// ———————————————————————————— ANALÍTICA ————————————————————————————
export async function vAnalitica({ pinta }) {
  const a = await api('/space.med/plataforma-en-linea/api/app/analitica');
  const segs = a.porFase.map((f) => ({ n: `${f.k} ${FASE_NOMBRE[f.k] || ''}`, v: f.v, c: faseColor(f.k), t: eur(f.v) }));
  const nr = nivelRiesgo(Math.round(a.riesgoMedio));
  pinta(h`<div><h1 class="titulo">Analítica</h1><div class="dim">Dónde está tu dinero: por fase del ciclo CUEVA, región, riesgo y promoción. ${ev(a.evidencia, a.fuente)}</div></div>
  <div class="kpis">
    <div class="card kpi"><span>Invertido</span><b class="num">${eurK(a.invertido)}</b><i>${a.posiciones} posiciones</i></div>
    <div class="card kpi"><span>Retorno objetivo medio</span><b class="num">${num(a.retornoMedio, 2)} %</b><i>ponderado por importe · no garantizado</i></div>
    <div class="card kpi"><span>Riesgo medio</span><b class="${nr.c === 'mint' ? 'ok' : nr.c === 'red' ? 'bad' : 'warn'}">${num(a.riesgoMedio, 1)}/7</b><i>${nr.t}</i></div>
    <div class="card kpi"><span>Diversificación</span><b>${num(a.concentracion.efectivas, 1)}</b><i>promociones efectivas · ${a.concentracion.lectura} (HHI ${num(a.concentracion.hhi, 2)})</i></div>
  </div>
  <div class="rej igual">
    <div class="card"><b>Por fase del ciclo CUEVA</b><div class="fila g16" style="margin-top:10px">${donut(segs, { centro: eurK(a.invertido), sub: 'INVERTIDO' })}<div class="col g4 sp">${segs.map((s) => h`<div class="fila" style="font-size:12px"><span style="width:9px;height:9px;border-radius:3px;background:${s.c}"></span><span class="sp">${s.n}</span><b class="num">${pct(s.v / Math.max(1, a.invertido))}</b></div>`)}</div></div></div>
    <div class="card"><b>Por riesgo</b><div class="col g6" style="margin-top:10px">${barrasH(a.porRiesgo, { color: (i, f) => (f.k.startsWith('Prudente') ? 'var(--mint)' : f.k.startsWith('Equilibrado') ? 'var(--amber)' : 'var(--red)') })}</div></div>
    <div class="card"><b>Por región</b><div class="col g6" style="margin-top:10px">${barrasH(a.porRegion)}</div></div>
    <div class="card"><b>Por promoción</b><div class="col g6" style="margin-top:10px">${barrasH(a.porPromo)}</div></div>
    <div class="card"><b>Liberado por evidencia</b><div class="barra" style="margin:12px 0 6px"><i style="width:${a.invertido ? (a.liberadoPorEvidencia / a.invertido) * 100 : 0}%"></i></div>
      <div class="fila sep" style="font-size:12.5px"><span>Liberado ${eurK(a.liberadoPorEvidencia)}</span><span class="dim">En custodia ${eurK(a.custodia)}</span></div>
      <div class="dim" style="font-size:11.5px;margin-top:6px">El capital se libera al promotor solo cuando las piezas lo demuestran y una persona lo aprueba.</div></div>
    <div class="card"><b>Próximos vencimientos</b><div class="col g4" style="margin-top:8px">${a.vencimientos.slice(0, 8).map((v) => h`<div class="fila sep" style="font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--line)"><span>${v.nombre}</span><span class="dim">${fecha(v.vence)}</span><b class="num">${eurK(v.valor)}</b></div>`)}${!a.vencimientos.length ? h`<div class="dim">Sin posiciones vivas.</div>` : ''}</div>
      <div class="dim" style="font-size:11px;margin-top:6px">Fecha orientativa: inicio de la posición + plazo del tramo.</div></div>
  </div>`);
}

// ———————————————————————————— ALERTAS (API de la sesión C) ————————————————————————————
export async function vAlertas(ctx) {
  const { pinta, hoja } = ctx;
  const [r, prods] = await Promise.all([api('/space.med/plataforma-en-linea/api/yo/avisos').catch((e) => (e.estado === 404 ? null : Promise.reject(e))), api('/space.med/plataforma-en-linea/api/app/productos').then((x) => x.productos)]);
  if (!r) { pinta(h`<div><h1 class="titulo">Alertas</h1></div>${noDisponible('Las alertas')}`); return; }
  const lista = r.avisos || r.lista || [];
  const nombre = (ref) => { const p = prods.find((x) => x.id === ref); return p ? `${p.promo.nombre} · ${p.codigo}` : ref || ''; };
  pinta(h`<div class="fila sep wrap"><div><h1 class="titulo">Alertas</h1><div class="dim">Te avisamos cuando el mercado llega a tu precio, cuando un hito libera capital o cuando hay una novedad.</div></div><button class="btn med" id="nuevaA">${icon('mas', 's')} Nueva alerta</button></div>
  <div class="pila">${lista.length ? lista.map((a) => h`<div class="item"><div class="icn" style="background:var(--s3)">${ico(a.tipo === 'precio' ? 'mercado' : a.tipo === 'hito' ? 'contrato' : 'feed', 's')}</div>
    <div class="sp"><div class="t1">${{ precio: 'Precio', hito: 'Hito aprobado', novedad: 'Novedades' }[a.tipo] || a.tipo}${a.ref ? ' · ' + nombre(a.ref) : ''}</div><div class="t2">${a.tipo === 'precio' ? `${a.condicion === 'por-debajo' ? 'Oferta a' : 'Oferta por encima de'} ${num(a.umbral, 1)} % del nominal o ${a.condicion === 'por-debajo' ? 'menos' : 'más'}` : a.tipo === 'hito' ? 'Cuando se apruebe el siguiente hito del tramo' : 'Cuando se publique algo nuevo'} · ${a.origen === 'agente' ? 'creada por tu agente' : 'creada en la app'} · ${a.disparos?.length || 0} aviso(s)</div>
      ${a.disparos?.length ? h`<div class="dim" style="font-size:11.5px;margin-top:4px">Último: ${a.disparos.at(-1).texto} (${rel(a.disparos.at(-1).ts)})</div>` : ''}</div>
    <span class="pill ${a.estado === 'activo' ? 'mint' : ''}">${a.estado}</span><button class="btn fant peq" data-borrar="${a.id}">Borrar</button></div>`)
    : h`<div class="card vacio">${ico('campana', 'l')}<div style="margin-top:8px">No tienes alertas. Crea una de precio para el mercado o de hitos para tus tramos.</div></div>`}</div>`);
  ctx.V.onclick = async (e) => { const b = e.target.closest('[data-borrar]'); if (!b) return; try { await api(`/space.med/plataforma-en-linea/api/yo/avisos/${b.dataset.borrar}/borrar`, { metodo: 'POST', cuerpo: {} }); toast('Alerta borrada', 'ok'); ctx.navegar(); } catch (err) { toast(err.message, 'bad'); } };
  $('#nuevaA').onclick = () => {
    const tramos = prods.filter((p) => !p.promo.real || p.tipo);
    const H = hoja(String(h`<div class="eti" style="text-align:center">Nueva alerta</div><h2 style="text-align:center;font-size:20px">¿Qué quieres vigilar?</h2>
      <form id="fA" class="col" style="margin-top:10px">
        <div class="chips" style="justify-content:center"><span class="chip on" data-tipo="precio">Precio en el mercado</span><span class="chip" data-tipo="hito">Hito de un tramo</span><span class="chip" data-tipo="novedad">Novedades</span></div>
        <label class="campo" id="cRef"><span>Tramo</span><select name="ref">${tramos.map((p) => h`<option value="${p.id}">${p.promo.nombre} · ${p.codigo} ${p.nombre}</option>`)}</select></label>
        <div class="fila g6" id="cPrecio"><label class="campo sp"><span>Condición</span><select name="condicion"><option value="por-debajo">a este precio o menos</option><option value="por-encima">a este precio o más</option></select></label><label class="campo"><span>% nominal</span><input name="umbral" inputmode="decimal" value="98" style="width:100px"></label></div>
        <button class="btn med grande bloque">Crear alerta</button></form>`));
    let tipo = 'precio';
    H.el.addEventListener('click', (e) => { const c = e.target.closest('[data-tipo]'); if (!c) return; tipo = c.dataset.tipo; $$('[data-tipo]', H.el).forEach((x) => x.classList.toggle('on', x === c)); $('#cRef', H.el).classList.toggle('oculto', tipo === 'novedad'); $('#cPrecio', H.el).classList.toggle('oculto', tipo !== 'precio'); });
    $('#fA', H.el).onsubmit = async (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
      try { await api('/space.med/plataforma-en-linea/api/yo/avisos', { metodo: 'POST', cuerpo: { tipo, ref: tipo === 'novedad' ? null : d.ref, condicion: tipo === 'precio' ? d.condicion : undefined, umbral: tipo === 'precio' ? String(d.umbral).replace(',', '.') : undefined } }); H.cerrar(); toast('Alerta creada · queda en el libro', 'ok'); ctx.navegar(); }
      catch (err) { toast(err.message, 'bad'); }
    };
  };
}

// ———————————————————————————— FAVORITOS ————————————————————————————
export async function vFavoritos(ctx) {
  const { favoritos } = await api('/space.med/plataforma-en-linea/api/app/favoritos');
  ctx.pinta(h`<div><h1 class="titulo">Favoritos</h1><div class="dim">Los tramos y promociones que sigues. Márcalos con la estrella en Rendimientos o en el Mercado.</div></div>
  <div class="pila">${favoritos.length ? favoritos.map((f) => f.tipo === 'tramo' ? h`<div class="item" data-ir="${f.producto.accion === 'mercado' ? '#/mercado/' + f.ref : '#/rendimientos/' + f.ref}"><button class="estrella on" data-fav="${f.ref}" aria-label="Quitar de favoritos">${ico('estrella', 's')}</button>
      <div class="sp"><div class="t1">${f.producto.promo.nombre} · ${f.producto.codigo} ${f.producto.nombre}</div><div class="t2">${num(f.producto.retorno, 1)} % objetivo · ${f.producto.plazo} m · riesgo ${f.producto.riesgo}/7 · ${{ invertir: 'abierto', lanzamiento: 'próximamente', mercado: 'en el mercado', ver: f.producto.estado }[f.producto.accion]}</div></div>
      <div style="text-align:right"><b class="num">${num(f.precio, 1)} %</b><div class="t2">último precio</div></div></div>`
    : h`<div class="item" data-ir="${f.real ? '#/op/' + f.ref : '#/promo/' + f.ref}"><button class="estrella on" data-fav="${f.ref}" aria-label="Quitar de favoritos">${ico('estrella', 's')}</button><div class="sp"><div class="t1">${f.nombre}</div><div class="t2">${f.lugar}${f.real ? ' · operación real' : ''}</div></div>${icon('der')}</div>`)
    : h`<div class="card vacio">${ico('estrella', 'l')}<div style="margin-top:8px">Aún no sigues nada.</div><a class="btn sec peq" href="#/rendimientos" style="margin-top:10px">Ver rendimientos</a></div>`}</div>`);
  enlazarFavoritos(ctx.V);
}

// ———————————————————————————— NOVEDADES ————————————————————————————
export async function vNovedades({ pinta }) {
  const r = await api('/space.med/plataforma-en-linea/api/yo/novedades').catch((e) => (e.estado === 404 ? null : Promise.reject(e)));
  if (!r) { pinta(h`<div><h1 class="titulo">Novedades</h1></div>${noDisponible('El feed de novedades')}`); return; }
  pinta(h`<div><h1 class="titulo">Novedades</h1><div class="dim">Lanzamientos, hitos y avisos de space.med. Con un agente conectado ves los lanzamientos ${r.ventanaHoras} h antes.</div></div>
  <div class="card anticipo ${r.anticipado ? 'si' : ''}"><div class="fila">${ico(r.anticipado ? 'rayo' : 'robot', 'l')}<div class="sp"><b>${r.anticipado ? 'Acceso anticipado activo' : 'Sin acceso anticipado'}</b><div class="dim" style="font-size:12.5px">${r.anticipado ? 'Tu agente está conectado: verás lo nuevo antes que nadie.' : 'Conecta tu agente (MCP) para ver los lanzamientos antes de que se publiquen.'}</div></div>${r.anticipado ? '' : h`<a class="btn sec peq" href="#/agentes">Conectar</a>`}</div></div>
  <div class="feed">${r.novedades.length ? r.novedades.map((n) => h`<div class="card novedad ${n.anticipada ? 'anticipada' : ''}" ${n.ref && n.tipo === 'labs' ? h`data-ir="#/labs/v/${n.ref}"` : n.ref?.startsWith?.('#') ? h`data-ir="${n.ref}"` : ''}>
      <div class="fila sep"><span class="pill">${{ lanzamiento: 'lanzamiento', operacion: 'operación', hito: 'hito', aviso: 'aviso', labs: 'Labs' }[n.tipo] || n.tipo.replace('notificacion:', 'aviso · ')}</span>${n.anticipada ? h`<span class="pill mint">${ico('rayo', 's')} antes que nadie</span>` : h`<span class="dim" style="font-size:11px">${rel(n.fecha)}</span>`}</div>
      <b style="font-size:15px;display:block;margin-top:6px">${n.titulo}</b>${n.texto ? h`<div style="font-size:13px;margin-top:2px">${n.texto}</div>` : ''}
      <div class="dim" style="font-size:11px;margin-top:6px">${n.nota ? n.nota + ' · ' : ''}${n.fuente} ${ev(n.evidencia)}</div></div>`)
    : h`<div class="card vacio">Nada nuevo por ahora.</div>`}</div>`);
}

// ———————————————————————————— MI AGENTE (token MCP de la sesión C) ————————————————————————————
export async function vAgentes(ctx) {
  const { pinta, hoja } = ctx;
  const r = await api('/space.med/plataforma-en-linea/api/yo/agentes').catch((e) => (e.estado === 404 ? null : Promise.reject(e)));
  if (!r) { pinta(h`<div><h1 class="titulo">Mi agente</h1></div>${noDisponible('La conexión de agentes')}`); return; }
  const pend = (r.solicitudes || []).filter((s) => s.estado === 'pendiente');
  pinta(h`<div class="fila sep wrap"><div><h1 class="titulo">Mi agente</h1><div class="dim">Conecta tu asistente (Claude u otro) por MCP para que consulte tu cartera, simule y te proponga cosas. <b>Nunca mueve dinero ni firma</b>: lo confirmas tú aquí.</div></div><button class="btn med" id="nuevoT">${icon('mas', 's')} Nuevo token</button></div>
  ${pend.length ? h`<div class="sec-t"><h2>Te pide confirmar</h2></div><div class="pila">${pend.map((s) => h`<div class="aviso alto"><div class="fila">${ico('robot')}<b>${s.agenteNombre || 'Tu agente'}</b><span class="sp"></span><span class="dim" style="font-size:11px">${rel(s.creada)}</span></div><div>${s.resumen}</div>
    <label><input type="checkbox" data-cons="${s.id}"> <span>Lo he revisado: es una indicación <b>no vinculante</b> y la confirmo yo.</span></label>
    <div class="fila"><span class="sp"></span><button class="btn fant peq" data-rechazar="${s.id}">Rechazar</button><button class="btn med peq" data-confirmar="${s.id}">Confirmar</button></div></div>`)}</div>` : ''}
  <div class="card anticipo ${r.conectado ? 'si' : ''}"><div class="fila">${ico('rayo', 'l')}<div class="sp"><b>${r.conectado ? 'Conectado · tienes acceso anticipado' : 'Sin agente conectado'}</b><div class="dim" style="font-size:12.5px">Con un token activo ves los lanzamientos antes que nadie (Novedades y Lanzamientos).</div></div></div></div>
  <div class="sec-t"><h2>Tokens</h2></div>
  <div class="pila">${(r.tokens || []).length ? r.tokens.map((t) => h`<div class="item"><div class="icn" style="background:var(--s3)">${ico('robot', 's')}</div><div class="sp"><div class="t1">${t.nombre} <span class="mono dim">${t.prefijo}…</span></div><div class="t2">${(t.alcances || []).join(' · ')} · creado ${fecha(t.creado)} · caduca ${fecha(t.caduca)} · ${t.usos || 0} usos${t.ultimoUso ? ' · último ' + rel(t.ultimoUso) : ''}</div></div><span class="pill ${t.estado === 'activo' ? 'mint' : ''}">${t.estado}</span>${t.estado === 'activo' ? h`<button class="btn fant peq" data-revocar-t="${t.id}">Revocar</button>` : ''}</div>`)
    : h`<div class="card vacio">No has creado ningún token.</div>`}</div>
  ${r.mcp ? h`<div class="card"><b>Cómo conectarlo</b><div class="dim" style="font-size:12.5px;margin-top:6px">Servidor MCP: <span class="mono">${r.mcp.url}</span></div>${r.mcp.instrucciones ? h`<pre class="mensaje" style="margin-top:8px">${typeof r.mcp.instrucciones === 'string' ? r.mcp.instrucciones : JSON.stringify(r.mcp.instrucciones, null, 2)}</pre>` : ''}</div>` : ''}`);
  ctx.V.onclick = async (e) => {
    const rv = e.target.closest('[data-revocar-t]'), cf = e.target.closest('[data-confirmar]'), rj = e.target.closest('[data-rechazar]');
    try {
      if (rv) { if (!confirm('¿Revocar este token? El agente dejará de funcionar al momento.')) return; await api(`/space.med/plataforma-en-linea/api/yo/agentes/${rv.dataset.revocarT}/revocar`, { metodo: 'POST', cuerpo: {} }); toast('Token revocado', 'ok'); ctx.navegar(); }
      if (rj) { await api(`/space.med/plataforma-en-linea/api/yo/agentes/solicitudes/${rj.dataset.rechazar}/rechazar`, { metodo: 'POST', cuerpo: {} }); toast('Rechazada', 'ok'); ctx.navegar(); }
      if (cf) { if (!$(`[data-cons="${cf.dataset.confirmar}"]`)?.checked) { toast('Marca la casilla para confirmar', 'warn'); return; } await api(`/space.med/plataforma-en-linea/api/yo/agentes/solicitudes/${cf.dataset.confirmar}/confirmar`, { metodo: 'POST', cuerpo: { consentimiento: ['no-vinculante'] } }); toast('Confirmada por ti · queda en el libro', 'ok'); ctx.navegar(); }
    } catch (err) { toast(err.message, 'bad', 6000); }
  };
  $('#nuevoT').onclick = () => {
    const H = hoja(String(h`<div class="eti" style="text-align:center">Nuevo token de agente</div><h2 style="text-align:center;font-size:20px">¿Qué puede hacer tu agente?</h2>
      <form id="fT" class="col" style="margin-top:10px"><label class="campo"><span>Nombre</span><input name="nombre" value="Mi Claude" required></label>
        <label class="fila"><input type="checkbox" name="lectura" checked disabled style="width:18px;min-height:0"> Leer mi cartera, oportunidades y novedades</label>
        <label class="fila"><input type="checkbox" name="propuestas" style="width:18px;min-height:0"> Proponer (indicar interés, alertas, modelos para Labs) — siempre lo confirmo yo</label>
        <label class="campo"><span>Caduca en (días)</span><input name="dias" inputmode="numeric" value="90"></label>
        <button class="btn med grande bloque">Crear token</button></form><div id="tOut"></div>`));
    $('#fT', H.el).onsubmit = async (e) => {
      e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
      try { const t = await api('/space.med/plataforma-en-linea/api/yo/agentes', { metodo: 'POST', cuerpo: { nombre: d.nombre, alcances: ['lectura', ...(d.propuestas ? ['propuestas'] : [])], caducaDias: +d.dias || 90 } });
        $('#fT', H.el).remove();
        $('#tOut', H.el).innerHTML = String(h`<div class="aviso alto"><b>Copia el token ahora: no se vuelve a mostrar.</b><div class="mensaje" style="margin-top:6px;user-select:all">${t.token}</div><button class="btn sec bloque" id="copiarT">${icon('copiar', 's')} Copiar</button></div><button class="btn fant bloque" data-cerrar style="margin-top:8px">Hecho</button>`);
        $('#copiarT', H.el).onclick = async () => { try { await navigator.clipboard.writeText(t.token); toast('Copiado', 'ok'); } catch { toast('Selecciónalo y cópialo a mano', 'warn'); } };
        H.el.closest('.hoja-velo').addEventListener('click', (ev2) => { if (ev2.target.closest('[data-cerrar]')) ctx.navegar(); });
      } catch (err) { toast(err.message, 'bad'); }
    };
  };
}

// ———————————————————————————— CONTRATOS (sesión C) ————————————————————————————
export async function vContratos(ctx) {
  const { S } = ctx;
  const r = await api('/space.med/plataforma-en-linea/api/yo/contratos').catch((e) => (e.estado === 404 ? null : Promise.reject(e)));
  if (!r) { ctx.pinta(h`<div><h1 class="titulo">Contratos</h1></div>${noDisponible('Los contratos')}`); return; }
  const l = r.contratos || r.lista || [];
  // partes y firmas: la API de C da firmantes[] con .firmado (o null); se admite también una lista firmas[]
  const partes = (c) => c.firmantes || (c.firmas || []).map((f) => ({ ...f, firmado: f }));
  const mia = (c) => partes(c).find((f) => f.rol === 'inversor' && f.id === S.yo.inversor)?.firmado;
  const ESTADO = { borrador: ['borrador', ''], 'pendiente-firma': ['pendiente de firma', 'amber'], firmado: ['firmado', 'mint'], anulado: ['anulado', 'red'] };
  const local = (() => { try { return JSON.parse(localStorage.getItem('sm-billetera-dev-' + S.yo.inversor) || 'null'); } catch { return null; } })();
  const verif = (S.perfil?.billeteras || []).filter((b) => b.verificada);
  const puedeLocal = local && verif.some((b) => b.direccion.toLowerCase() === local.direccion.toLowerCase());
  ctx.pinta(h`<div><h1 class="titulo">Contratos</h1><div class="dim">Tus acuerdos con su versión, su huella y su estado de firma. Lee antes de firmar: firmas el texto exacto que ves.</div></div>
  <div class="pila">${l.length ? l.map((c) => { const [et, col] = ESTADO[c.estado] || [c.estado, '']; const yo = mia(c);
    return h`<details class="card contrato" ${c.estado === 'pendiente-firma' && !yo ? 'open' : ''}><summary class="fila sep"><span><b>${c.titulo || c.tipo}</b><span class="dim" style="display:block;font-size:12px">${c.id} · v${c.version || 1}${c.op ? ' · ' + c.op : ''}</span></span><span class="pill ${col}">${et}</span></summary>
      <div class="mensaje" style="max-height:320px;margin-top:10px">${c.texto || ''}</div><div class="dim mono" style="font-size:11px;margin-top:6px">huella ${c.huella || ''}</div>
      ${partes(c).length ? h`<div class="col g4" style="margin-top:8px"><div class="eti">Partes</div>${partes(c).map((p) => { const f = p.firmado; return h`<div class="fila" style="font-size:12px"><span class="${f ? 'ok' : 'dim'}">${icon(f ? 'ok' : 'reloj', 's')}</span><span>${p.nombre || p.rol} · ${!f ? 'pendiente de firmar' : f.tipo === 'eip191' ? 'firmado con billetera ' + (f.direccion || '').slice(0, 10) + '… (EIP-191)' : f.tipo === 'manual' ? 'firma registrada (' + (f.referencia || '') + ')' : 'firmado con su sesión'}${f ? ' · ' + fecha(f.ts) : ''}</span></div>`; })}</div>` : ''}
      ${c.estado === 'borrador' ? h`<div class="dim" style="font-size:12px;margin-top:8px">Borrador: aún no se ha emitido para firma. Lo emite la dirección cuando está revisado.</div>` : ''}
      ${c.estado === 'pendiente-firma' && yo ? h`<div class="aviso" style="margin-top:8px">Ya lo has firmado. Falta la firma de las demás partes (la sociedad o la promotora la registra la dirección).</div>` : ''}
      ${c.estado === 'pendiente-firma' && !yo ? h`<label class="fila" style="margin-top:10px"><input type="checkbox" data-cons-c="${c.id}" style="width:18px;min-height:0"> He leído el contrato y quiero firmarlo</label>
        <div class="col g6" style="margin-top:8px">${window.ethereum && verif.length ? h`<button class="btn med bloque" data-firmar-c="${c.id}" data-con="inyectada">${icon('llave', 's')} Firmar con mi billetera (EIP-191)</button>` : ''}
          ${puedeLocal ? h`<button class="btn ${window.ethereum ? 'sec' : 'med'} bloque" data-firmar-c="${c.id}" data-con="local">${icon('llave', 's')} Firmar con la billetera de este dispositivo</button>` : ''}
          <button class="btn ${puedeLocal || (window.ethereum && verif.length) ? 'fant' : 'med'} bloque" data-firmar-c="${c.id}" data-con="sesion">${icon('ok', 's')} Firmar con mi sesión</button></div>` : ''}</details>`; })
    : h`<div class="card vacio">No tienes contratos todavía. Aparecen cuando firmas un compromiso y la dirección emite los documentos.</div>`}</div>`);
  ctx.V.onclick = async (e) => {
    const b = e.target.closest('[data-firmar-c]'); if (!b) return;
    const c = l.find((x) => x.id === b.dataset.firmarC);
    if (!$(`[data-cons-c="${c.id}"]`)?.checked) { toast('Marca la casilla para firmar', 'warn'); return; }
    b.disabled = true;
    try {
      let cuerpo = { consentimiento: ['contrato'] };
      if (b.dataset.con === 'local') cuerpo = { ...cuerpo, direccion: local.direccion, firma: firmarMensaje(c.texto, local.clave) };
      if (b.dataset.con === 'inyectada') {
        const [dir] = await window.ethereum.request({ method: 'eth_requestAccounts' });
        const hex = '0x' + Array.from(new TextEncoder().encode(c.texto), (x) => x.toString(16).padStart(2, '0')).join('');
        cuerpo = { ...cuerpo, direccion: dir, firma: await window.ethereum.request({ method: 'personal_sign', params: [hex, dir] }) };
      }
      const res = await api(`/space.med/plataforma-en-linea/api/yo/contratos/${c.id}/firmar`, { metodo: 'POST', cuerpo });
      toast(res.estado === 'firmado' ? 'Contrato firmado por todas las partes · queda en el libro' : 'Tu firma queda en el libro; faltan las demás partes', 'ok', 6000); ctx.navegar();
    } catch (err) { b.disabled = false; toast(err.message || 'Firma cancelada', 'bad', 6000); }
  };
}

// ———————————————————————————— MÁS (móvil) ————————————————————————————
export async function vMas(ctx) {
  const { S, pinta } = ctx;
  const x = S.perfil;
  const it = (href, i, t, d, extra = '') => h`<a class="item" href="${href}"><div class="icn" style="background:var(--s3)">${i}</div><div class="sp"><div class="t1">${t}</div><div class="t2">${d}</div></div>${extra}${icon('der')}</a>`;
  pinta(h`<div class="card"><div class="fila"><div class="av ${x.color}" style="width:52px;height:52px;border-radius:16px;font-size:18px">${iniciales(x.nombre)}</div><div class="sp"><h2 style="font-size:19px">${x.nombre}</h2><div class="dim" style="font-size:12.5px">${x.email}</div></div><a class="btn fant peq" href="#/perfil">Perfil</a></div></div>
  <div class="pila">
    ${it('#/cuenta', ico('cuenta'), 'Cuenta', 'Movimientos unificados y saldo')}
    ${it('#/huchas', ico('hucha'), 'Huchas', 'Aportación periódica y autoinversión por reglas')}
    ${it('#/analitica', ico('analitica'), 'Analítica', 'Por fase, región, riesgo y promoción')}
    ${it('#/novedades', ico('feed'), 'Novedades', 'Lanzamientos, hitos y avisos')}
    ${it('#/alertas', ico('campana'), 'Alertas', 'Precio, hitos y novedades')}
    ${it('#/favoritos', ico('estrella'), 'Favoritos', 'Lo que sigues')}
    ${it('#/agentes', ico('robot'), 'Mi agente', 'Conecta tu asistente por MCP · acceso anticipado')}
    ${it('#/contratos', ico('contrato'), 'Contratos', 'Tus acuerdos y su firma')}
    ${it('#/labs', icon('chispa'), 'Labs', 'Modelos de negocio en beta')}
    ${it('#/billetera', icon('billetera'), 'Billetera', x.billeteras.length ? x.billeteras.length + ' vinculada(s)' : 'Conecta tu billetera Ethereum')}
  </div>
  <div class="fila g6">${S.acceso?.dev ? h`<button class="btn sec sp" id="cambiarInv">${ico('usuarios', 's')} Cambiar de inversor</button>` : ''}<button class="btn fant sp" id="salirB">${icon('salir', 's')} Salir</button></div>`);
  $('#cambiarInv')?.addEventListener('click', () => hojaCambiarInversor(ctx));
  $('#salirB').onclick = () => salir();
}
