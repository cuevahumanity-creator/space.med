// space.med · app · inicio (saldo total y gráfico por periodos, acciones rápidas) y cuenta (movimientos unificados).
import { api, h, $, $$, eur, eurK, pct, num, fecha, fechaHora, rel, icon, ev, toast } from '/space.med/plataforma-en-linea/comun/sm.js';
import { ico, lineaValor, enlazarCursor, chispa, nivelRiesgo } from '/space.med/plataforma-en-linea/app/graficos.js';
import { seccionReales } from '/space.med/plataforma-en-linea/app/operaciones.js';

const PERIODOS = [['1S', '1S'], ['1M', '1M'], ['3M', '3M'], ['6M', '6M'], ['1A', '1A'], ['TODO', 'Todo']];
const signo = (c) => (c > 0 ? '+' : c < 0 ? '−' : '') + eur(Math.abs(c), 2);

export async function vInicio(ctx) {
  const { S, pinta } = ctx;
  S.periodo ||= '3M';
  const [r, prods, lanz, feed, favs] = await Promise.all([
    api('/space.med/plataforma-en-linea/api/app/resumen?periodo=' + S.periodo), api('/space.med/plataforma-en-linea/api/app/productos').then((x) => x.productos).catch(() => []),
    api('/space.med/plataforma-en-linea/api/app/lanzamientos').catch(() => null), api('/space.med/plataforma-en-linea/api/yo/novedades').catch(() => null), api('/space.med/plataforma-en-linea/api/app/favoritos').then((x) => x.favoritos).catch(() => [])]);
  const c = S.cartera;
  const ref = c.posiciones.filter((p) => p.estado === 'reflexion');
  const misPromos = [...new Set(c.posiciones.filter((p) => ctx.VIVA(p)).map((p) => p.promo.id))];
  if (!S.vivo.length) await ctx.semillaVivo(misPromos);
  const reales = await seccionReales();
  const destacados = prods.filter((p) => p.accion === 'invertir').sort((a, b) => b.retorno / b.riesgo - a.retorno / a.riesgo).slice(0, 4);
  const proximos = (lanz?.operaciones || []).filter((o) => o.estado === 'proximamente').slice(0, 3);
  const sube = r.variacion >= 0;
  pinta(h`<div class="rej">
  <div class="rej-a">
    <section class="saldo">
      <div class="fila sep"><div class="eti">Saldo total</div><span class="fila g6">${ev(r.evidencia, r.fuente)}<a class="dim" href="#/analitica" style="font-size:12px">Analítica ${icon('der', 's')}</a></span></div>
      <div class="saldo-cifra num" id="saldoCifra">${eur(r.total, 2)}</div>
      <div class="fila wrap" style="gap:8px;font-size:13px"><span class="var ${sube ? 'ok' : 'bad'}">${sube ? '▲' : '▼'} ${signo(r.variacion)} (${pct(r.variacionPct, 2)})</span><span class="dim" title="Lo que ha crecido tu saldo sin contar el dinero nuevo que has metido">rendimiento ${S.periodo === 'TODO' ? 'desde el principio' : 'en ' + PERIODOS.find((p) => p[0] === S.periodo)[1]}${r.aportadoPeriodo ? ` · aportado ${eurK(r.aportadoPeriodo)}` : ''}</span><span class="dim" id="cursorSaldo"></span></div>
      <div class="graf" id="grafSaldo">${lineaValor(r.serie, { h: 190, sube })}</div>
      <div class="chips periodos" id="periodos">${PERIODOS.map(([k, t]) => h`<span class="chip ${S.periodo === k ? 'on' : ''}" data-periodo="${k}">${t}</span>`)}</div>
      <div class="saldo-partes"><div><span>Invertido</span><b class="num">${eurK(r.invertido)}</b></div><div><span>Devengado</span><b class="num ok">+${eurK(r.devengado)}</b></div><div><span>Cuenta</span><b class="num">${eurK(r.cuenta)}</b></div><div><span>Huchas</span><b class="num">${eurK(r.huchas)}</b></div></div>
    </section>
    <div class="acciones">
      <button class="accion" data-accion="anadir"><span>${ico('anadir')}</span>Añadir</button>
      <button class="accion" data-accion="invertir"><span>${ico('invertir')}</span>Invertir</button>
      <button class="accion" data-accion="mover"><span>${ico('flechas')}</span>Mover</button>
      <button class="accion" data-accion="retirar"><span>${ico('retirar')}</span>Retirar</button>
    </div>
    <div class="dim nota-sim">${icon('alerta', 's')} Dinero simulado: añadir, mover y retirar no mueven fondos reales en esta versión.</div>
    ${ref.map((p) => h`<div class="aviso alto"><div class="fila">${icon('reloj')}<b>Orden en periodo de reflexión</b><span class="sp"></span><span class="pill amber" data-rel="${p.orden.reflexionHasta}">${rel(p.orden.reflexionHasta)}</span></div>
      <div>${eur(p.importe)} en ${p.promo.nombre} · ${p.tramo.nombre}. Puedes revocarla sin coste hasta ${fechaHora(p.orden.reflexionHasta)}.</div>
      <div class="fila"><span class="sp"></span><button class="btn fant peq" data-revocar="${p.orden.id}">Revocar</button><button class="btn sec peq" data-ir="#/posicion/${p.id}">Ver</button></div></div>`)}
    ${destacados.length ? h`<div class="sec-t"><h2>Rendimientos destacados</h2><a href="#/rendimientos" class="dim" style="font-size:13px">Ver todos</a></div>
      <div class="prod-mini">${destacados.map((p) => { const nr = nivelRiesgo(p.riesgo); return h`<div class="card prod-m" data-ir="#/rendimientos/${p.id}"><div class="eti">${p.codigo} · ${p.promo.nombre}</div><div class="prod-ret num">${num(p.retorno, 1)} %</div><div class="dim" style="font-size:12px">${p.plazo} meses · <span class="${nr.c === 'mint' ? 'ok' : nr.c === 'red' ? 'bad' : 'warn'}">${nr.t}</span></div></div>`; })}</div>` : ''}
    ${reales}
    <div class="sec-t"><h2>Tu capital, pieza a pieza</h2><span class="vivo" id="vivoIni">en vivo</span></div>
    <div class="card" style="padding:6px 14px"><div id="vivoLista">${S.vivo.length ? S.vivo.slice(0, 7).map(ctx.lineaVivo) : h`<div class="vacio">Cuando una pieza de tus promociones cambie de estado, lo verás aquí.</div>`}</div>
      <div class="dim" style="font-size:11px;padding:8px 0">Cada línea es una lectura de fábrica, camión u obra que queda firmada en el libro de space.med.</div></div>
  </div>
  <div class="rej-b">
    ${panelNovedades(feed)}
    ${proximos.length ? h`<div class="card"><div class="fila sep"><b>${ico('cohete', 's')} Próximos lanzamientos</b>${lanz.anticipado ? h`<span class="pill mint">acceso anticipado</span>` : ''}</div>
      <div class="col g6" style="margin-top:10px">${proximos.map((o) => h`<div class="fila lin" data-ir="#/lanzamientos"><div class="sp"><b>${o.nombre}</b><div class="dim" style="font-size:12px">${o.lugar} · ${o.real ? 'operación real · en estudio' : 'demostración'}</div></div>${o.miReserva ? h`<span class="pill acc">plaza nº ${o.miReserva.puesto}</span>` : icon('der', 's')}</div>`)}</div></div>` : ''}
    <div class="card"><div class="fila sep"><b>${ico('estrella', 's')} Favoritos</b><a href="#/favoritos" class="dim" style="font-size:12px">Gestionar</a></div>
      ${favs.length ? h`<div class="col g4" style="margin-top:8px">${favs.slice(0, 6).map((f) => f.tipo === 'tramo' ? h`<div class="fila lin" data-ir="${f.producto.accion === 'mercado' ? '#/mercado/' + f.ref : '#/rendimientos/' + f.ref}"><div class="sp"><b>${f.producto.promo.nombre} · ${f.producto.codigo}</b><div class="dim" style="font-size:12px">${num(f.producto.retorno, 1)} % · ${f.producto.plazo} m</div></div><span class="num">${num(f.precio, 1)} %</span></div>` : h`<div class="fila lin" data-ir="${f.real ? '#/op/' + f.ref : '#/promo/' + f.ref}"><div class="sp"><b>${f.nombre}</b><div class="dim" style="font-size:12px">${f.lugar}</div></div>${icon('der', 's')}</div>`)}</div>`
        : h`<div class="dim" style="font-size:12.5px;margin-top:6px">Marca con la estrella los tramos y promociones que quieras seguir.</div>`}</div>
    <div class="card"><div class="fila">${icon('escudo', 'l')}<div><b>Tu dinero se libera con evidencia</b><div class="dim" style="font-size:12.5px">El capital de cada tramo espera en custodia y solo se libera cuando las piezas lo demuestran. Una persona lo aprueba y queda sellado en el libro.</div></div></div></div>
  </div></div>`);
  enlazarCursor($('#grafSaldo'), $('#cursorSaldo'));
  $('#periodos').onclick = (e) => { const c2 = e.target.closest('[data-periodo]'); if (!c2) return; S.periodo = c2.dataset.periodo; S.sinScroll = true; ctx.navegar(); };
  $$('[data-accion]').forEach((b) => (b.onclick = () => accionRapida(b.dataset.accion, ctx)));
}

export function panelNovedades(feed) {
  if (!feed) return h`<div class="card"><b>${ico('feed', 's')} Novedades</b><div class="dim" style="font-size:12.5px;margin-top:6px">El feed de novedades aún no está disponible en este servidor.</div></div>`;
  const l = feed.novedades.slice(0, 5);
  return h`<div class="card"><div class="fila sep"><b>${ico('feed', 's')} Novedades</b>${feed.anticipado ? h`<span class="pill mint">${ico('rayo', 's')} acceso anticipado</span>` : h`<a class="pill" href="#/agentes">conecta tu agente</a>`}</div>
    ${l.length ? h`<div class="col g4" style="margin-top:8px">${l.map((n) => h`<div class="novedad ${n.anticipada ? 'anticipada' : ''}" data-ir="#/novedades"><div class="fila sep"><b>${n.titulo}</b>${n.anticipada ? h`<span class="pill mint">antes que nadie</span>` : ''}</div><div class="dim" style="font-size:11.5px">${rel(n.fecha)} · ${n.fuente} ${ev(n.evidencia)}</div></div>`)}</div>`
      : h`<div class="dim" style="font-size:12.5px;margin-top:6px">Nada nuevo por ahora.</div>`}
    <a class="dim" href="#/novedades" style="font-size:12px;display:block;margin-top:8px">Ver todo el feed</a></div>`;
}

// ———————————————————————————— acciones rápidas (simuladas) ————————————————————————————
export async function accionRapida(que, ctx) {
  const { S, hoja } = ctx;
  if (que === 'invertir') { location.hash = '#/rendimientos'; return; }
  const perfil = S.perfil;
  if (que === 'mover') return hojaMover(ctx);
  const titulo = { anadir: 'Añadir dinero', retirar: 'Retirar' }[que];
  const metodos = que === 'anadir'
    ? [['sepa', 'euro', 'Transferencia SEPA', 'A tu cuenta space.med · llega al momento (simulado)'], ['tarjeta', 'billetera', 'Tarjeta', 'Pago con tarjeta (simulado)'], ['eurc', 'enlace', 'EURC desde tu billetera', perfil.billeteras.some((b) => b.verificada) ? 'Firmas con tu billetera · simulado' : 'Necesitas una billetera verificada']]
    : [['iban', 'euro', 'A tu cuenta bancaria', 'Transferencia SEPA (simulada)'], ['eurc', 'enlace', 'A tu billetera en EURC', 'Simulado']];
  const st = { metodo: metodos[0][0] };
  const H = hoja(String(h`<div class="eti" style="text-align:center">${titulo}</div><h2 style="text-align:center;font-size:18px">Cuenta space.med · disponible ${eur(perfil.saldo || 0, 2)}</h2>
    <div class="importe"><input id="imp" inputmode="decimal" value="${que === 'anadir' ? 500 : Math.min(500, Math.floor((perfil.saldo || 0) / 100))}" aria-label="Importe"><span>€</span></div>
    <div class="chips" style="justify-content:center">${[100, 500, 1000, 5000].map((v) => h`<span class="chip" data-v="${v}">${num(v)} €</span>`)}${que === 'retirar' ? h`<span class="chip" data-v="${(perfil.saldo || 0) / 100}">Todo</span>` : ''}</div>
    <div class="metodos" style="margin-top:14px">${metodos.map(([k, i, t, d]) => h`<div class="metodo ${k === 'eurc' && que === 'anadir' && !perfil.billeteras.some((b) => b.verificada) ? 'off' : ''}" data-m="${k}">${icon(i)}<div><b>${t}</b><div class="dim" style="font-size:11.5px">${d}</div></div></div>`)}</div>
    <button class="btn med grande bloque" id="hacer" style="margin-top:16px">${titulo}</button>
    <div class="dim" style="font-size:11px;text-align:center;margin-top:10px">Dinero simulado · queda un asiento en el libro · ${que === 'anadir' ? 'desde 10.000 € se pide justificante de origen de fondos' : 'necesitas el KYC verificado'}</div>`));
  const marcar = () => $$('.metodo', H.el).forEach((m) => m.classList.toggle('sel', m.dataset.m === st.metodo));
  marcar();
  H.el.addEventListener('click', (e) => { const c = e.target.closest('[data-v]'); if (c) $('#imp', H.el).value = c.dataset.v; const m = e.target.closest('[data-m]'); if (m && !m.classList.contains('off')) { st.metodo = m.dataset.m; marcar(); } });
  $('#hacer', H.el).onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const importe = String($('#imp', H.el).value).replace(/\./g, '').replace(',', '.');
      const r = que === 'anadir' ? await api('/space.med/plataforma-en-linea/api/app/cuenta/ingresar', { metodo: 'POST', cuerpo: { importe, metodo: st.metodo } }) : await api('/space.med/plataforma-en-linea/api/app/cuenta/retirar', { metodo: 'POST', cuerpo: { importe, destino: st.metodo } });
      H.cerrar(); toast(h`${que === 'anadir' ? 'Añadidos' : 'Retirados'} <b>${eur(Math.abs(r.movimiento.importe), 2)}</b> · asiento #${r.movimiento.asiento}`, 'ok');
      await ctx.cargar(); S.sinScroll = true; ctx.navegar();
    } catch (err) { b.disabled = false; toast(err.message, 'bad', 6000); if (err.datos?.accion === 'billetera') { H.cerrar(); location.hash = '#/billetera'; } }
  };
}
async function hojaMover(ctx) {
  const { S, hoja } = ctx;
  const { huchas } = await api('/space.med/plataforma-en-linea/api/app/huchas');
  if (!huchas.length) { toast('Crea antes una hucha para mover dinero entre tu cuenta y ella', 'warn'); location.hash = '#/huchas'; return; }
  const st = { hucha: huchas[0].id, sentido: 'a-hucha' };
  const H = hoja(String(h`<div class="eti" style="text-align:center">Mover dinero</div><h2 style="text-align:center;font-size:18px">Entre tu cuenta y tus huchas</h2>
    <div class="chips" style="justify-content:center;margin:10px 0"><span class="chip on" data-sentido="a-hucha">Cuenta → hucha</span><span class="chip" data-sentido="a-cuenta">Hucha → cuenta</span></div>
    <select id="hSel">${huchas.map((x) => h`<option value="${x.id}">${x.nombre} · ${eur(x.saldo, 2)}</option>`)}</select>
    <div class="importe"><input id="imp" inputmode="decimal" value="100" aria-label="Importe"><span>€</span></div>
    <div class="dim" style="text-align:center;font-size:12px">Cuenta disponible: ${eur(S.perfil.saldo || 0, 2)}</div>
    <button class="btn med grande bloque" id="mover" style="margin-top:14px">Mover</button>`));
  H.el.addEventListener('click', (e) => { const c = e.target.closest('[data-sentido]'); if (!c) return; st.sentido = c.dataset.sentido; $$('[data-sentido]', H.el).forEach((x) => x.classList.toggle('on', x === c)); });
  $('#mover', H.el).onclick = async () => {
    try { const r = await api(`/space.med/plataforma-en-linea/api/app/huchas/${$('#hSel', H.el).value}/mover`, { metodo: 'POST', cuerpo: { importe: String($('#imp', H.el).value).replace(',', '.'), sentido: st.sentido } });
      H.cerrar(); toast('Hecho', 'ok'); if (r.propuesta?.estado === 'pendiente') toast('Tu hucha ha llegado al umbral: tienes una propuesta de inversión para revisar', 'ok', 7000);
      await ctx.cargar(); ctx.navegar(); } catch (err) { toast(err.message, 'bad'); }
  };
}

// ———————————————————————————— CUENTA: movimientos unificados ————————————————————————————
const TIPOS = [['', 'Todo'], ['orden', 'Órdenes'], ['renta', 'Rentas'], ['compromiso', 'Compromisos'], ['llamada', 'Llamadas'], ['comision', 'Comisiones'], ['mercado', 'Mercado'], ['cuenta', 'Cuenta']];
const ICONO = { orden: 'ok', renta: 'euro', compromiso: 'doc', llamada: 'reloj', comision: 'sello', mercado: 'enlace', cuenta: 'billetera' };
export async function vCuenta(ctx, arg) {
  const { S, pinta } = ctx;
  const tipo = arg || '';
  const [m, r] = await Promise.all([api('/space.med/plataforma-en-linea/api/app/movimientos' + (tipo ? '?tipo=' + tipo : '')), api('/space.med/plataforma-en-linea/api/app/resumen?periodo=1M')]);
  const porMes = {};
  for (const x of m.movimientos) (porMes[new Date(x.ts).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })] ||= []).push(x);
  pinta(h`<div class="rej"><div class="rej-a">
    <div><h1 class="titulo">Cuenta</h1><div class="dim">Todo lo que entra y sale, en un solo sitio: órdenes, rentas, compromisos, llamadas, comisiones, mercado y tu cuenta.</div></div>
    <div class="card cuenta-cab"><div><div class="eti">Disponible en la cuenta</div><div class="cifra-g">${eur(r.cuenta, 2)}</div><div class="dim" style="font-size:12px">+ ${eur(r.huchas, 2)} en huchas ${ev('simulado', 'cuenta de la app')}</div></div>
      <div class="acciones compacta"><button class="accion" data-accion="anadir"><span>${ico('anadir')}</span>Añadir</button><button class="accion" data-accion="mover"><span>${ico('flechas')}</span>Mover</button><button class="accion" data-accion="retirar"><span>${ico('retirar')}</span>Retirar</button></div></div>
    <div class="chips desliza">${TIPOS.map(([k, t]) => h`<a class="chip ${tipo === k ? 'on' : ''}" href="#/cuenta${k ? '/' + k : ''}">${t}${m.resumen[k]?.n ? h` <span class="dim">${m.resumen[k].n}</span>` : ''}</a>`)}</div>
    ${Object.keys(porMes).length ? Object.entries(porMes).map(([mes, l]) => h`<div class="sec-t"><h2 style="text-transform:capitalize;font-size:15px">${mes}</h2><span class="dim num" style="font-size:12px">${signo(l.filter((x) => !x.informativo).reduce((a, x) => a + x.importe, 0))}</span></div>
      <div class="card movs">${l.map((x) => h`<div class="mov ${x.informativo ? 'info' : ''}" ${x.enlace ? h`data-ir="${x.enlace}"` : ''}><span class="mov-i t-${x.tipo}">${icon(ICONO[x.tipo] || 'cubo', 's')}</span>
        <div class="sp" style="min-width:0"><div class="mov-t">${x.titulo}</div><div class="dim mov-d">${fecha(x.ts)} · ${x.detalle}${x.asiento ? ` · asiento #${x.asiento}` : ''}</div></div>
        <div class="mov-c"><b class="num ${x.importe > 0 ? 'ok' : ''}">${x.importe ? signo(x.importe) : x.comprometido ? eur(x.comprometido) : '—'}</b><div class="dim" style="font-size:11px">${x.informativo ? 'informativo' : x.estado}${x.vence && x.estado === 'pendiente' ? ' · vence ' + fecha(x.vence) : ''}</div></div></div>`)}</div>`)
      : h`<div class="card vacio">No hay movimientos de este tipo.</div>`}
    <div class="dim" style="font-size:11.5px">${m.nota}</div>
  </div><div class="rej-b">
    <div class="card"><b>Resumen por tipo</b><div class="col g4" style="margin-top:10px">${TIPOS.slice(1).filter(([k]) => m.resumen[k]).map(([k, t]) => h`<div class="fila sep" style="font-size:13px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${t} <span class="dim">· ${m.resumen[k].n}</span></span><span class="num"><span class="ok">+${eurK(m.resumen[k].entradas)}</span> <span class="dim">/</span> −${eurK(m.resumen[k].salidas)}</span></div>`)}</div>
      <div class="dim" style="font-size:11px;margin-top:8px">Fuente: órdenes, distribuciones, puente de fondos, mercado secundario y cuenta de la app. Cada línea con su evidencia.</div></div>
    <div class="card"><div class="fila">${icon('libro', 'l')}<div><b>Todo deja asiento</b><div class="dim" style="font-size:12.5px">Cada movimiento de la cuenta se anota en el libro de space.med (SHA-256 + Ed25519) con su número de asiento.</div></div></div></div>
  </div></div>`);
  $$('[data-accion]').forEach((b) => (b.onclick = () => accionRapida(b.dataset.accion, ctx)));
  void S;
}
export { chispa };
