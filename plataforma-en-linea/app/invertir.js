// space.med · app · invertir: Rendimientos (tramos como productos), Lanzamientos (acceso anticipado) y Mercado (libro de órdenes).
import { api, h, $, $$, eur, eurK, pct, num, fecha, rel, icon, ev, riesgo, toast, tramoColor } from '/space.med/plataforma-en-linea/comun/sm.js';
import { ico, lineaValor, enlazarCursor, chispa, profundidad, nivelRiesgo } from '/space.med/plataforma-en-linea/app/graficos.js';

const estrella = (on, ref) => h`<button class="estrella ${on ? 'on' : ''}" data-fav="${ref}" aria-label="${on ? 'Quitar de favoritos' : 'Añadir a favoritos'}" title="${on ? 'Quitar de favoritos' : 'Añadir a favoritos'}">${ico('estrella', 's')}</button>`;
export function enlazarFavoritos(raiz) {
  if (raiz._favoritos) return; raiz._favoritos = true;
  raiz.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fav]'); if (!b) return; e.preventDefault(); e.stopPropagation();
    try { const r = await api('/space.med/plataforma-en-linea/api/app/favoritos', { metodo: 'POST', cuerpo: { ref: b.dataset.fav } }); b.classList.toggle('on', r.favorito); toast(r.favorito ? 'Añadido a favoritos' : 'Quitado de favoritos', 'ok', 2200); }
    catch (err) { toast(err.message, 'bad'); }
  }, true);
}

// ———————————————————————————— hub móvil «Invertir» ————————————————————————————
export async function vInvertir({ pinta }) {
  pinta(h`<div><h1 class="titulo">Invertir</h1><div class="dim">Elige cómo: un producto con su riesgo y plazo, el próximo lanzamiento, el mercado o una hucha que invierte por reglas.</div></div>
  <div class="hub">
    ${[['#/rendimientos', 'rendimiento', 'Rendimientos', 'Tramos como productos, por riesgo y plazo', 'acc'], ['#/lanzamientos', 'cohete', 'Lanzamientos', 'Próximas operaciones · acceso anticipado', 'mint'], ['#/mercado', 'mercado', 'Mercado', 'Compra y vende participaciones', 'violet'], ['#/huchas', 'hucha', 'Huchas', 'Aporta cada mes e invierte por reglas', 'amber'], ['#/explorar', 'invertir', 'Promociones', 'Las promociones completas y sus tramos', 'ion'], ['#/labs', 'rayo', 'Labs · beta', 'Clubes, hipotecas, Cartera Viva…', 'orange']]
      .map(([href, i, t, d, c]) => h`<a class="hub-it" href="${href}"><span class="hub-i" style="color:var(--${c});background:color-mix(in srgb, var(--${c}) 16%, transparent)">${ico(i)}</span><b>${t}</b><span class="dim">${d}</span></a>`)}
  </div>`);
}

// ———————————————————————————— RENDIMIENTOS ————————————————————————————
const BANDAS = [['', 'Todos'], ['prudente', 'Prudente · 1–3'], ['equilibrado', 'Equilibrado · 4–5'], ['dinamico', 'Dinámico · 6–7']];
const PLAZOS = [['', 'Cualquier plazo'], ['corto', 'Hasta 12 meses'], ['medio', '13–24 meses'], ['largo', 'Más de 24']];
export async function vRendimientos(ctx, arg) {
  const { S, pinta } = ctx;
  if (arg) return vProducto(ctx, arg);
  const { productos } = await api('/space.med/plataforma-en-linea/api/app/productos');
  S.filtroR ||= { banda: '', plazo: '', solo: 'invertir' };
  const f = S.filtroR;
  const l = productos.filter((p) => (!f.banda || p.banda === f.banda) && (!f.plazo || p.plazoBanda === f.plazo) && (f.solo === 'todos' || p.accion === f.solo)).sort((a, b) => b.favorito - a.favorito || b.retorno - a.retorno);
  const grupos = BANDAS.slice(1).map(([k, t]) => [k, t, l.filter((p) => p.banda === k)]).filter(([, , x]) => x.length);
  pinta(h`<div><h1 class="titulo">Rendimientos</h1><div class="dim">Cada tramo de una promoción es un producto: retorno objetivo, plazo, riesgo y garantía. Retorno <b>no garantizado</b>.</div></div>
  <div class="filtros card">
    <div class="chips">${[['invertir', 'Abiertos'], ['lanzamiento', 'Próximos'], ['mercado', 'En el mercado'], ['todos', 'Todos']].map(([k, t]) => h`<span class="chip ${f.solo === k ? 'on' : ''}" data-f="solo" data-v="${k}">${t}</span>`)}</div>
    <div class="chips">${BANDAS.map(([k, t]) => h`<span class="chip ${f.banda === k ? 'on' : ''}" data-f="banda" data-v="${k}">${t}</span>`)}</div>
    <div class="chips">${PLAZOS.map(([k, t]) => h`<span class="chip ${f.plazo === k ? 'on' : ''}" data-f="plazo" data-v="${k}">${t}</span>`)}</div>
  </div>
  ${grupos.length ? grupos.map(([k, t, x]) => h`<div class="sec-t"><h2>${t}</h2><span class="dim" style="font-size:12px">${x.length} producto${x.length === 1 ? '' : 's'}</span></div><div class="prods">${x.map(tarjetaProducto)}</div>`)
    : h`<div class="card vacio">Ningún producto con esos filtros. ${f.solo === 'invertir' ? 'Prueba «Próximos» o «En el mercado».' : ''}</div>`}
  <div class="dim" style="font-size:11.5px">Fuente: tabla de tramos de space.med ${ev('concepto')} · promociones de demostración ${ev('simulado')} · operaciones reales del dossier OADAC ${ev('validar')}. Puedes perder parte o todo el capital.</div>`);
  $$('[data-f]').forEach((c) => (c.onclick = () => { f[c.dataset.f] = c.dataset.v; S.sinScroll = true; ctx.navegar(); }));
  enlazarFavoritos(ctx.V);
}
function tarjetaProducto(p) {
  const nr = nivelRiesgo(p.riesgo);
  const boton = { invertir: h`<button class="btn med peq" data-invertir="${p.promo.id}|${p.id}">Invertir</button>`, lanzamiento: h`<a class="btn sec peq" href="#/lanzamientos">Reservar plaza</a>`, mercado: h`<a class="btn sec peq" href="#/mercado/${p.id}">Ir al mercado</a>`, ver: h`<a class="btn fant peq" href="#/promo/${p.promo.id}">Ver</a>` }[p.accion];
  return h`<div class="card prod" data-ir="#/rendimientos/${p.id}">
    <div class="fila sep"><div class="eti" style="color:${tramoColor(p.color)}">${p.codigo} · ${p.fases.join(' ')}</div>${estrella(p.favorito, p.id)}</div>
    <div><b style="font-size:15px">${p.promo.nombre}</b><div class="dim" style="font-size:12px">${p.nombre} · ${p.promo.lugar}</div></div>
    <div class="prod-cifras"><div><span>Objetivo</span><b class="num">${num(p.retorno, p.retorno % 1 ? 2 : 1)} %</b></div><div><span>Plazo</span><b class="num">${p.plazo} m</b></div><div><span>Riesgo</span><b class="${nr.c === 'mint' ? 'ok' : nr.c === 'red' ? 'bad' : 'warn'}">${p.riesgo}/7</b></div></div>
    ${p.accion === 'invertir' ? h`<div class="barra fina"><i style="width:${p.pct * 100}%;background:${tramoColor(p.color)}"></i></div><div class="fila sep dim" style="font-size:11.5px"><span>${pct(p.pct)} captado</span><span>quedan ${eurK(p.disponible)}</span></div>` : h`<div class="dim" style="font-size:11.5px">${{ lanzamiento: 'Aún no abierto: en estudio', mercado: p.estado === 'amortizado' ? 'Amortizado' : 'Captación cerrada: compra a otros inversores', ver: p.estado }[p.accion]}</div>`}
    <div class="fila sep"><span class="fila g6">${ev(p.evidencia, p.nota)}<span class="dim" style="font-size:11px">mín. ${eur(p.minimo)}</span></span>${boton}</div></div>`;
}
async function vProducto(ctx, id) {
  const { S, pinta } = ctx;
  const { productos } = await api('/space.med/plataforma-en-linea/api/app/productos');
  const p = productos.find((x) => x.id === id); if (!p) { pinta(h`<div class="card vacio">Producto no encontrado</div>`); return; }
  const nr = nivelRiesgo(p.riesgo);
  pinta(h`<a href="#/rendimientos" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Rendimientos</a>
  <div class="rej"><div class="rej-a">
    <div class="card prod-cab"><div class="fila sep"><div class="eti" style="color:${tramoColor(p.color)}">${p.codigo} · ${p.fases.join(' · ')}</div>${estrella(p.favorito, p.id)}</div>
      <h1 style="font-size:26px">${p.promo.nombre} · ${p.nombre}</h1><div class="dim">${p.promo.lugar} · ${p.tipo}</div>
      <div class="prod-cifras grande"><div><span>Retorno objetivo</span><b class="num">${num(p.retorno, 2)} %</b><i>anual · ${ev(p.retornoEvidencia, p.retornoFuente)}</i></div><div><span>Plazo</span><b class="num">${p.plazo} meses</b></div><div><span>Riesgo</span><b>${riesgo(p.riesgo)}</b><i class="${nr.c === 'mint' ? 'ok' : nr.c === 'red' ? 'bad' : 'warn'}">${nr.t}</i></div></div>
      <div class="aviso" style="margin-top:12px"><div><b>Garantía</b> · ${p.garantia}</div></div></div>
    <div class="card" id="simP"><div class="fila sep"><b>¿Cuánto podría rendir?</b>${ev('concepto', 'retorno objetivo × plazo, interés simple; no garantizado')}</div>
      <div class="importe"><input id="impP" inputmode="decimal" value="${Math.max(1000, p.minimo / 100)}" aria-label="Importe"><span>€</span></div>
      <div class="fila sep" style="font-size:13.5px"><span class="dim">Al vencimiento (${p.plazo} meses)</span><b class="num ok" id="estP"></b></div>
      <div class="dim" style="font-size:11.5px;margin-top:6px">Es el objetivo, no una promesa: si la obra se retrasa o el precio baja, puedes cobrar menos o perder capital. Mira «¿Y si…?» en la promoción.</div></div>
  </div><div class="rej-b">
    <div class="card"><b>Captación</b><div class="barra" style="margin:10px 0 6px"><i style="width:${p.pct * 100}%"></i></div><div class="fila sep dim" style="font-size:12px"><span>${eurK(p.captado)} de ${eurK(p.objetivo)}</span><span>${p.inversores} inversores</span></div>
      <div class="fila sep" style="margin-top:10px;font-size:13px"><span>Mínimo</span><b>${eur(p.minimo)}</b></div><div class="fila sep" style="font-size:13px"><span>Participación</span><b>${eur(p.participacion)}</b></div></div>
    <div class="card col">${p.accion === 'invertir' ? h`<button class="btn med grande bloque" data-invertir="${p.promo.id}|${p.id}">${icon('euro')} Invertir en este tramo</button><div class="dim" style="font-size:11.5px;text-align:center">KYC, prueba de conocimientos, aviso de riesgo y 4 días de reflexión, como siempre.</div>`
      : p.accion === 'mercado' ? h`<a class="btn sec bloque" href="#/mercado/${p.id}">${ico('mercado', 's')} Comprar en el mercado</a>` : p.accion === 'lanzamiento' ? h`<a class="btn sec bloque" href="#/lanzamientos">${ico('cohete', 's')} Reservar plaza (no vinculante)</a>` : ''}
      <a class="btn fant bloque" href="${p.promo.real ? '#/op/' + p.promo.id : '#/promo/' + p.promo.id}">Ver la promoción</a>
      <a class="btn fant bloque" href="/space.med/plataforma-en-linea/ficha/?promo=${p.promo.id}&canal=app" target="_blank">${icon('doc', 's')} Ficha de datos fundamentales</a></div>
    <div class="dim" style="font-size:11.5px">${p.nota} ${ev(p.evidencia)}</div>
  </div></div>`);
  const est = () => { const v = parseFloat(String($('#impP').value).replace(/\./g, '').replace(',', '.')) || 0; $('#estP').textContent = '+' + eur(Math.round(v * (p.retorno / 100) * (p.plazo / 12) * 100), 0); };
  $('#impP').oninput = est; est();
  enlazarFavoritos(ctx.V);
  void S;
}

// ———————————————————————————— LANZAMIENTOS ————————————————————————————
export async function vLanzamientos(ctx) {
  const { pinta, hoja } = ctx;
  const l = await api('/space.med/plataforma-en-linea/api/app/lanzamientos');
  const prox = l.operaciones.filter((o) => o.estado === 'proximamente'), abiertas = l.operaciones.filter((o) => o.estado === 'abierta');
  pinta(h`<div><h1 class="titulo">Lanzamientos</h1><div class="dim">Las próximas operaciones, antes de que se abran. Reserva plaza sin compromiso: no se pide ni se recibe dinero.</div></div>
  <div class="card anticipo ${l.anticipado ? 'si' : ''}"><div class="fila">${ico(l.anticipado ? 'rayo' : 'robot', 'l')}<div class="sp"><b>${l.anticipado ? 'Tienes acceso anticipado' : 'Acceso anticipado para quien conecta su agente'}</b><div class="dim" style="font-size:12.5px">${l.regla} Ventana: ${l.ventanaHoras} h antes de la publicación.</div></div>${l.anticipado ? h`<span class="pill mint">activo</span>` : h`<a class="btn sec peq" href="#/agentes">Conectar agente</a>`}</div></div>
  ${l.novedades.length ? h`<div class="sec-t"><h2>Anunciados</h2></div><div class="pila">${l.novedades.map((n) => h`<div class="card novedad ${n.anticipada ? 'anticipada' : ''}"><div class="fila sep"><b>${n.titulo}</b>${n.anticipada ? h`<span class="pill mint">${ico('rayo', 's')} antes que nadie</span>` : h`<span class="dim" style="font-size:11px">${rel(n.fecha)}</span>`}</div><div style="font-size:13px;margin-top:4px">${n.texto}</div><div class="dim" style="font-size:11px;margin-top:4px">${n.nota || ''} ${n.fuente} ${ev(n.evidencia)}</div></div>`)}</div>` : ''}
  <div class="sec-t"><h2>Próximamente</h2></div>
  <div class="lanz">${prox.length ? prox.map((o) => tarjetaLanz(o, l)) : h`<div class="card vacio">No hay operaciones en estudio ahora mismo.</div>`}</div>
  ${abiertas.length ? h`<div class="sec-t"><h2>Recién abiertas</h2></div><div class="lanz">${abiertas.map((o) => tarjetaLanz(o, l))}</div>` : ''}`);
  ctx.V.onclick = async (e) => {
    const r = e.target.closest('[data-reservar]'); const a = e.target.closest('[data-anular]');
    if (a) { try { await api(`/space.med/plataforma-en-linea/api/app/reservas/${a.dataset.anular}/anular`, { metodo: 'POST', cuerpo: {} }); toast('Reserva anulada', 'ok'); ctx.navegar(); } catch (err) { toast(err.message, 'bad'); } return; }
    if (!r) return;
    const o = l.operaciones.find((x) => x.id === r.dataset.reservar);
    const H = hoja(String(h`<div class="eti" style="text-align:center">Reservar plaza · no vinculante</div><h2 style="text-align:center;font-size:20px">${o.nombre}</h2>
      <div class="importe"><input id="impR" inputmode="decimal" value="10000" aria-label="Importe orientativo"><span>€</span></div>
      <div class="dim" style="text-align:center;font-size:12px">Importe orientativo: nos ayuda a dimensionar la operación.</div>
      <div class="aviso alto" style="margin-top:12px"><label><input type="checkbox" id="consR"> <span>Entiendo que la reserva <b>no es vinculante</b>, que no se pide ni se recibe dinero y que, cuando se abra, tendré que invertir por el circuito normal (KYC, prueba, aviso y reflexión).</span></label></div>
      <button class="btn med grande bloque" id="okR" style="margin-top:12px">Reservar mi plaza</button><button class="btn fant bloque" data-cerrar style="margin-top:8px">Cancelar</button>`));
    $('#okR', H.el).onclick = async () => {
      if (!$('#consR', H.el).checked) { toast('Marca la casilla para continuar', 'warn'); return; }
      try { const res = await api(`/space.med/plataforma-en-linea/api/app/lanzamientos/${o.id}/reservar`, { metodo: 'POST', cuerpo: { importe: String($('#impR', H.el).value).replace(/\./g, '').replace(',', '.'), consentimiento: ['no-vinculante'] } });
        H.cerrar(); toast(h`Plaza reservada${res.anticipado ? ' con acceso anticipado' : ''} · ${res.id}`, 'ok'); ctx.navegar(); } catch (err) { toast(err.message, 'bad', 6000); }
    };
  };
}
function tarjetaLanz(o, l) {
  return h`<div class="card lanz-c">
    ${o.imagen ? h`<div class="lanz-img" style="background-image:url(${o.imagen})"></div>` : h`<div class="lanz-img vacia">${ico('cohete')}</div>`}
    <div class="col g6"><div class="fila sep"><b style="font-size:16px">${o.nombre}</b>${o.real ? h`<span class="pill acc">real · ${o.perfil}</span>` : h`<span class="pill">demostración</span>`}</div>
      <div class="dim" style="font-size:12.5px">${o.lugar}${o.lema ? ' · ' + o.lema : ''}</div>
      <div class="col g4">${o.tramos.map((t) => h`<div class="fila sep" style="font-size:12.5px"><span><b>${t.codigo}</b> ${t.nombre}</span><span class="num">${num(t.retorno, 1)} % · ${t.plazo} m · ${t.riesgo}/7</span></div>`)}</div>
      <div class="fila sep dim" style="font-size:12px"><span>Objetivo ${eurK(o.objetivo)}</span><span>${o.reservas} reservas · ${eurK(o.reservado)}</span></div>
      ${o.estado === 'abierta' ? h`<a class="btn med bloque" href="${o.real ? '#/op/' + o.id : '#/promo/' + o.id}">Invertir ahora</a>`
        : o.miReserva ? h`<div class="fila sep"><span class="pill mint">${icon('ok', 's')} Plaza nº ${o.miReserva.puesto} · ${eur(o.miReserva.importe)}</span><button class="btn fant peq" data-anular="${o.miReserva.id}">Anular</button></div>`
        : h`<button class="btn ${l.anticipado ? 'med' : 'sec'} bloque" data-reservar="${o.id}">${l.anticipado ? h`${ico('rayo', 's')} Reservar antes que nadie` : 'Reservar plaza'}</button>`}
      ${o.real ? h`<a class="dim" href="#/op/${o.id}" style="font-size:12px">Ver el expediente y el interés no vinculante →</a>` : ''}
      <div class="dim" style="font-size:11px">${o.nota} ${ev(o.evidencia)}</div></div></div>`;
}

// ———————————————————————————— MERCADO ————————————————————————————
export async function vMercado(ctx, arg) {
  if (arg) return vLibro(ctx, arg);
  const { pinta, S } = ctx;
  const { tramos } = await api('/space.med/plataforma-en-linea/api/app/mercado');
  S.filtroM ||= '';
  const l = tramos.filter((t) => !S.filtroM || (S.filtroM === 'fav' ? t.favorito : S.filtroM === 'mio' ? t.mio : S.filtroM === 'activo' ? t.ofertasAbiertas + t.pujasAbiertas > 0 : true));
  pinta(h`<div><h1 class="titulo">Mercado</h1><div class="dim">Compra y vende participaciones de tramos ya captados. El precio es un % del nominal; la transmisión queda en el libro y el pago es simulado.</div></div>
  <div class="chips">${[['', 'Todos'], ['activo', 'Con órdenes'], ['fav', 'Favoritos'], ['mio', 'Los míos']].map(([k, t]) => h`<span class="chip ${S.filtroM === k ? 'on' : ''}" data-fm="${k}">${t}</span>`)}</div>
  <div class="card tabla-m"><div class="tm-cab"><span></span><span>Tramo</span><span>Precio</span><span class="ocultar-m">24 h</span><span class="ocultar-m">Tendencia</span><span class="ocultar-m">Libro</span></div>
    ${l.map((t) => h`<div class="tm-fila" data-ir="#/mercado/${t.tramo.id}">${estrella(t.favorito, t.tramo.id)}<span style="min-width:0"><b>${t.promo.nombre} · ${t.tramo.codigo}</b><span class="dim" style="display:block;font-size:11.5px">${t.tramo.nombre} · ${num(t.tramo.retorno, 1)} % · ${t.tramo.riesgo}/7</span></span>
      <span class="num"><b>${num(t.precio, 1)} %</b><span class="${t.variacion >= 0 ? 'ok' : 'bad'}" style="display:block;font-size:11.5px">${t.variacion >= 0 ? '+' : ''}${pct(t.variacion, 2)}</span></span>
      <span class="num ocultar-m dim">${t.volumen30d ? eurK(t.volumen30d) : '—'}</span><span class="ocultar-m">${chispa(t.mini)}</span>
      <span class="ocultar-m" style="font-size:12px"><span class="bad">${t.ofertasAbiertas} venta</span> · <span class="ok">${t.pujasAbiertas} compra</span></span></div>`)}
    ${!l.length ? h`<div class="vacio">Nada con este filtro.</div>` : ''}</div>
  <div class="dim" style="font-size:11.5px">Volumen de 30 días. Fuente: mercado secundario de space.med ${ev('simulado')}. No hay garantía de liquidez: puede no haber comprador.</div>`);
  $$('[data-fm]').forEach((c) => (c.onclick = () => { S.filtroM = c.dataset.fm; S.sinScroll = true; ctx.navegar(); }));
  enlazarFavoritos(ctx.V);
}
async function vLibro(ctx, id) {
  const { pinta, hoja, S } = ctx;
  const L = await api('/space.med/plataforma-en-linea/api/app/mercado/' + id);
  const maxN = Math.max(1, ...L.ofertas.map((o) => o.participaciones), ...L.pujas.map((o) => o.participaciones));
  const fila = (o, lado) => h`<div class="lo-fila ${lado} ${o.mia ? 'mia' : ''}" style="--p:${(o.participaciones / maxN) * 100}%"><span class="num">${num(o.precioPct, 1)} %</span><span class="num">${num(o.participaciones)}</span><span class="num">${eurK(o.precio ?? o.importe)}</span>
    <span>${o.mia ? h`<button class="btn fant peq" data-${lado === 'venta' ? 'retirar-oferta' : 'retirar-puja'}="${o.id}">Retirar</button>` : lado === 'venta' ? h`<button class="btn ok peq" data-comprar="${o.id}">Comprar</button>` : L.mias.length ? h`<button class="btn peligro peq" data-vender-a="${o.id}">Vender</button>` : ''}</span></div>`;
  pinta(h`<a href="#/mercado" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Mercado</a>
  <div class="rej"><div class="rej-a">
    <div class="card"><div class="fila sep"><div><div class="eti" style="color:${tramoColor(L.tramo.color)}">${L.tramo.codigo} · ${L.promo.nombre}</div><h1 style="font-size:22px">${L.tramo.nombre}</h1></div>${estrella(L.favorito, L.tramo.id)}</div>
      <div class="fila wrap" style="gap:16px;margin-top:6px"><div><div class="precio-g num">${num(L.precio, 1)} %</div><div class="${L.variacion >= 0 ? 'ok' : 'bad'}" style="font-size:12.5px">${L.variacion >= 0 ? '▲' : '▼'} ${pct(L.variacion, 2)} desde la anterior</div></div>
        <div class="kv-m"><div><span>Mejor venta</span><b class="bad">${L.mejorVenta ? num(L.mejorVenta, 1) + ' %' : '—'}</b></div><div><span>Mejor compra</span><b class="ok">${L.mejorCompra ? num(L.mejorCompra, 1) + ' %' : '—'}</b></div><div><span>Volumen 30 d</span><b>${eurK(L.volumen30d)}</b></div><div><span>Operaciones</span><b>${L.operaciones}</b></div></div></div>
      <div class="dim" id="cursorP" style="font-size:12px;min-height:18px;margin-top:6px"></div>
      <div id="grafP">${lineaValor(L.serie, { h: 200, fmt: (v) => num(v, 1) + ' %', sube: L.variacion >= 0 })}</div>
      <div class="dim" style="font-size:11px">Precio de cada transmisión en % del nominal ${ev(L.evidencia, L.fuente)} · nominal por participación ${eur(L.tramo.participacion)} · retorno objetivo ${num(L.tramo.retorno, 1)} % · ${L.tramo.plazo} meses</div></div>
    <div class="card"><b>Profundidad</b><div style="margin-top:8px">${profundidad(L.profundidad, { ref: L.precio })}</div></div>
    <div class="card"><b>Últimas transmisiones</b>${L.ultimas.length ? h`<div class="col g4" style="margin-top:8px">${L.ultimas.map((o) => h`<div class="fila sep" style="font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--line)"><span class="dim">${fecha(o.ts)}</span><span class="num">${num(o.participaciones)} part.</span><b class="num">${num(o.precioPct, 1)} %</b><span class="num">${eur(o.precio)}</span></div>`)}</div>` : h`<div class="dim" style="font-size:12.5px;margin-top:6px">Aún no ha habido transmisiones en este tramo.</div>`}</div>
  </div><div class="rej-b">
    <div class="card libro-o"><div class="fila sep"><b>Libro de órdenes</b><span class="dim" style="font-size:11px">precio · part. · importe</span></div>
      <div class="lo-lado">${L.ofertas.slice().reverse().map((o) => fila(o, 'venta'))}${!L.ofertas.length ? h`<div class="dim lo-vacio">Nadie vende ahora</div>` : ''}</div>
      <div class="lo-medio num">${num(L.precio, 1)} % <span class="dim">último</span></div>
      <div class="lo-lado">${L.pujas.map((o) => fila(o, 'compra'))}${!L.pujas.length ? h`<div class="dim lo-vacio">Nadie compra ahora</div>` : ''}</div></div>
    <div class="card col"><button class="btn ok bloque" id="pujarB">${icon('mas', 's')} Orden de compra limitada</button>
      ${L.mias.length ? h`<button class="btn peligro bloque" id="venderB">Vender mis participaciones</button>` : h`<div class="dim" style="font-size:12px;text-align:center">No tienes participaciones de este tramo para vender.</div>`}
      <div class="dim" style="font-size:11.5px">Comprar exige KYC verificado y, si no eres sofisticado, la prueba de conocimientos. Pago simulado; la transmisión es real en el libro.</div></div>
    ${L.misPujas.length ? h`<div class="card"><b>Mis órdenes de compra</b><div class="col g4" style="margin-top:8px">${L.misPujas.map((b) => h`<div class="fila sep" style="font-size:12.5px"><span class="mono">${b.id}</span><span>${b.inicial - b.participaciones}/${b.inicial} part. al ${num(b.precioPct, 1)} %</span><span class="pill ${b.estado === 'abierta' ? 'acc' : b.estado === 'ejecutada' ? 'mint' : ''}">${b.estado}</span></div>`)}</div></div>` : ''}
  </div></div>`);
  enlazarCursor($('#grafP'), $('#cursorP'), (v) => num(v, 1) + ' % del nominal');
  enlazarFavoritos(ctx.V);
  const recargar = () => { S.sinScroll = true; ctx.navegar(); };
  ctx.V.onclick = async (e) => {
    const c = e.target.closest('[data-comprar]'), rp = e.target.closest('[data-retirar-puja]'), ro = e.target.closest('[data-retirar-oferta]'), va = e.target.closest('[data-vender-a]');
    try {
      if (c) { const o = L.ofertas.find((x) => x.id === c.dataset.comprar); if (!confirm(`¿Comprar ${o.participaciones} participaciones al ${num(o.precioPct, 1)} % por ${eur(o.precio)}? Pago simulado; la transmisión queda en el libro.`)) return; await api(`/space.med/plataforma-en-linea/api/labs/secundario/${o.id}/comprar`, { metodo: 'POST', cuerpo: {} }); toast('Compra hecha: ya es tuya en el libro', 'ok'); await ctx.cargar(); recargar(); }
      if (rp) { await api(`/space.med/plataforma-en-linea/api/app/pujas/${rp.dataset.retirarPuja}/retirar`, { metodo: 'POST', cuerpo: {} }); toast('Orden retirada', 'ok'); recargar(); }
      if (ro) { await api(`/space.med/plataforma-en-linea/api/labs/secundario/${ro.dataset.retirarOferta}/retirar`, { metodo: 'POST', cuerpo: {} }); toast('Oferta retirada', 'ok'); recargar(); }
      if (va) { const b = L.pujas.find((x) => x.id === va.dataset.venderA); const pos = L.mias.find((m) => m.participaciones - m.ofrecidas >= 1); if (!pos) { toast('No te quedan participaciones libres', 'warn'); return; }
        const n = Math.min(b.participaciones, pos.participaciones - pos.ofrecidas);
        if (!confirm(`¿Vender ${n} participaciones al ${num(b.precioPct, 1)} %? Se transmiten al comprador en el libro.`)) return;
        await api(`/space.med/plataforma-en-linea/api/app/pujas/${b.id}/vender`, { metodo: 'POST', cuerpo: { posicion: pos.id, participaciones: n } }); toast('Venta hecha', 'ok'); await ctx.cargar(); recargar(); }
    } catch (err) { toast(err.message, 'bad', 6000); if (err.datos?.accion === 'test') location.hash = '#/test'; }
  };
  $('#pujarB').onclick = () => {
    const H = hoja(String(h`<div class="eti" style="text-align:center">Orden de compra limitada</div><h2 style="text-align:center;font-size:19px">${L.promo.nombre} · ${L.tramo.codigo}</h2>
      <div class="col" style="margin-top:10px"><label class="campo"><span>Participaciones</span><input id="pN" inputmode="numeric" value="10"></label><label class="campo"><span>Precio máximo (% del nominal)</span><input id="pP" inputmode="decimal" value="${L.mejorVenta ? num(L.mejorVenta, 1) : num(L.precio, 1)}"></label></div>
      <div class="fila sep" style="margin:10px 2px;font-size:13px"><span class="dim">Importe máximo</span><b id="pT" class="num"></b></div>
      <div class="aviso alto"><label><input type="checkbox" id="pC"> <span>Entiendo que la orden <b>se ejecuta sola</b> si alguien vende a mi precio o mejor, que el pago es simulado y que puedo retirarla mientras esté abierta.</span></label></div>
      <button class="btn ok grande bloque" id="pOk" style="margin-top:12px">Poner la orden</button><button class="btn fant bloque" data-cerrar style="margin-top:8px">Cancelar</button>`));
    const tot = () => { const n = +$('#pN', H.el).value || 0, p = parseFloat(String($('#pP', H.el).value).replace(',', '.')) || 0; $('#pT', H.el).textContent = eur(Math.round((n * L.tramo.participacion * p) / 100)); };
    $('#pN', H.el).oninput = tot; $('#pP', H.el).oninput = tot; tot();
    $('#pOk', H.el).onclick = async () => {
      try { const b = await api(`/space.med/plataforma-en-linea/api/app/mercado/${id}/pujas`, { metodo: 'POST', cuerpo: { participaciones: $('#pN', H.el).value, precioPct: String($('#pP', H.el).value).replace(',', '.'), consentimiento: $('#pC', H.el).checked ? ['mercado'] : [] } });
        H.cerrar(); toast(b.ejecuciones.length ? `Orden casada: ${b.inicial - b.participaciones} participaciones compradas${b.participaciones ? `; ${b.participaciones} siguen en el libro` : ''}` : 'Orden en el libro de compras', 'ok', 6000); await ctx.cargar(); recargar(); }
      catch (err) { toast(err.message, 'bad', 6000); if (err.datos?.accion === 'test') { H.cerrar(); location.hash = '#/test'; } }
    };
  };
  $('#venderB')?.addEventListener('click', () => {
    const pos = L.mias[0];
    const H = hoja(String(h`<div class="eti" style="text-align:center">Vender participaciones</div><h2 style="text-align:center;font-size:19px">${L.promo.nombre} · ${L.tramo.codigo}</h2>
      <select id="vPos">${L.mias.map((m) => h`<option value="${m.id}">${m.id} · ${m.participaciones - m.ofrecidas} libres de ${m.participaciones}</option>`)}</select>
      <div class="col" style="margin-top:10px"><label class="campo"><span>Participaciones</span><input id="vN" inputmode="numeric" value="${Math.max(1, Math.min(10, pos.participaciones - pos.ofrecidas))}"></label><label class="campo"><span>Precio (% del nominal)</span><input id="vP" inputmode="decimal" value="${L.mejorCompra ? num(L.mejorCompra, 1) : num(L.precio, 1)}"></label></div>
      <div class="dim" style="font-size:12px;margin-top:8px">${L.mejorCompra ? `Hay una orden de compra al ${num(L.mejorCompra, 1)} %: puedes venderle directamente desde el libro.` : 'Tu oferta quedará en el libro hasta que alguien la compre o la retires.'}</div>
      <button class="btn peligro grande bloque" id="vOk" style="margin-top:12px">Poner a la venta</button><button class="btn fant bloque" data-cerrar style="margin-top:8px">Cancelar</button>`));
    $('#vOk', H.el).onclick = async () => {
      try { await api('/space.med/plataforma-en-linea/api/labs/secundario', { metodo: 'POST', cuerpo: { posicion: $('#vPos', H.el).value, participaciones: $('#vN', H.el).value, precioPct: String($('#vP', H.el).value).replace(',', '.') } }); H.cerrar(); toast('Oferta en el libro de ventas', 'ok'); recargar(); }
      catch (err) { toast(err.message, 'bad', 6000); }
    };
  });
}
