// space.med · app · huchas: ahorro con aportación periódica y autoinversión POR REGLAS que PROPONE (la persona aprueba).
import { api, h, $, $$, eur, eurK, num, fecha, rel, icon, ev, toast } from '/space.med/plataforma-en-linea/comun/sm.js';
import { ico } from '/space.med/plataforma-en-linea/app/graficos.js';

const FREC = { semanal: 'cada semana', quincenal: 'cada 15 días', mensual: 'cada mes' };
export async function vHuchas(ctx, arg) {
  const { pinta } = ctx;
  const d = await api('/space.med/plataforma-en-linea/api/app/huchas');
  if (arg) { const hu = d.huchas.find((x) => x.id === arg); if (hu) return vHucha(ctx, hu); }
  const total = d.huchas.reduce((a, x) => a + x.saldo, 0);
  pinta(h`<div class="fila sep wrap"><div><h1 class="titulo">Huchas</h1><div class="dim">Aparta dinero cada semana o cada mes. Si quieres, la hucha te <b>propone</b> invertir cuando llega a un umbral; tú decides.</div></div><button class="btn med" id="nuevaH">${icon('mas', 's')} Nueva hucha</button></div>
  ${d.propuestas.length ? h`<div class="pila">${d.propuestas.map((p) => tarjetaPropuesta(p))}</div>` : ''}
  <div class="card"><div class="fila sep"><div><div class="eti">Total en huchas</div><div class="cifra-g">${eur(total, 2)}</div></div>${ev('simulado', 'cuenta de la app')}</div></div>
  <div class="huchas">${d.huchas.length ? d.huchas.map((x) => h`<div class="card hucha" data-ir="#/huchas/${x.id}">
      <div class="fila sep"><span class="hucha-i">${ico('hucha')}</span>${x.reglas.autoinvertir ? h`<span class="pill acc">${ico('rayo', 's')} autoinversión</span>` : ''}</div>
      <b style="font-size:16px">${x.nombre}</b><div class="cifra-g" style="font-size:24px">${eur(x.saldo, 2)}</div>
      ${x.objetivo ? h`<div class="barra fina"><i style="width:${Math.min(100, (x.saldo / x.objetivo) * 100)}%"></i></div><div class="dim" style="font-size:11.5px">${num((x.saldo / x.objetivo) * 100, 0)} % de ${eurK(x.objetivo)}</div>` : ''}
      <div class="dim" style="font-size:12px">${x.aportacion ? `${eur(x.aportacion.importe)} ${FREC[x.aportacion.frecuencia]}${x.aportacion.activa ? ` · próxima ${fecha(x.aportacion.proxima)}` : ' · en pausa'}` : 'Sin aportación periódica'}</div></div>`)
    : h`<div class="card vacio">${ico('hucha', 'l')}<div style="margin-top:8px">Aún no tienes huchas. Crea una para apartar dinero cada mes.</div></div>`}</div>
  <div class="dim" style="font-size:11.5px">Dinero simulado. Las aportaciones salen de tu cuenta space.med; si no hay saldo, no se hacen y te avisamos. La autoinversión nunca invierte sola: prepara la orden y tú la firmas, con el aviso de riesgo y la reflexión de siempre.</div>`);
  $('#nuevaH').onclick = () => hojaHucha(ctx);
  enlazarPropuestas(ctx);
}
function tarjetaPropuesta(p) {
  return h`<div class="aviso alto propuesta"><div class="fila">${ico('rayo')}<b>${p.estado === 'pendiente' ? 'Tu hucha propone invertir' : 'Tu hucha no encuentra producto'}</b><span class="sp"></span><span class="dim" style="font-size:11px">${rel(p.creada)}</span></div>
    <div>${p.texto}</div><div class="dim" style="font-size:11.5px">${p.motivo} ${p.fuente ? h`· ${p.fuente} ${ev(p.evidencia)}` : ''}</div>
    <div class="fila"><span class="sp"></span><button class="btn fant peq" data-descartar="${p.id}">Descartar</button>${p.estado === 'pendiente' ? h`<button class="btn med peq" data-aceptar="${p.id}">Revisar y firmar</button>` : ''}</div></div>`;
}
function enlazarPropuestas(ctx) {
  ctx.V.onclick = async (e) => {
    const a = e.target.closest('[data-aceptar]'), d = e.target.closest('[data-descartar]'), x = e.target.closest('[data-hucha-acc]');
    try {
      if (d) { await api(`/space.med/plataforma-en-linea/api/app/propuestas/${d.dataset.descartar}/descartar`, { metodo: 'POST', cuerpo: {} }); toast('Propuesta descartada', 'ok'); ctx.navegar(); }
      if (a) { a.disabled = true; const r = await api(`/space.med/plataforma-en-linea/api/app/propuestas/${a.dataset.aceptar}/aceptar`, { metodo: 'POST', cuerpo: {} }); await ctx.cargar(); ctx.firmarOrden(r.orden); }
      if (x) await accionHucha(ctx, x.dataset.huchaAcc, x.dataset.id);
    } catch (err) { if (a) a.disabled = false; toast(err.message, 'bad', 6500); if (err.datos?.accion === 'test') location.hash = '#/test'; }
  };
}
async function vHucha(ctx, x) {
  const { pinta } = ctx;
  const r = x.reglas;
  pinta(h`<a href="#/huchas" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Huchas</a>
  <div class="rej"><div class="rej-a">
    <div class="card hucha-cab"><div class="fila sep"><div><div class="eti">Hucha</div><h1 style="font-size:24px">${x.nombre}</h1></div><span class="hucha-i grande">${ico('hucha')}</span></div>
      <div class="saldo-cifra num">${eur(x.saldo, 2)}</div>
      ${x.objetivo ? h`<div class="barra"><i style="width:${Math.min(100, (x.saldo / x.objetivo) * 100)}%"></i></div><div class="dim" style="font-size:12px;margin-top:4px">Objetivo ${eur(x.objetivo)} · ${num((x.saldo / x.objetivo) * 100, 0)} %</div>` : ''}
      <div class="acciones compacta" style="margin-top:14px"><button class="accion" data-hucha-acc="meter" data-id="${x.id}"><span>${ico('anadir')}</span>Aportar</button><button class="accion" data-hucha-acc="sacar" data-id="${x.id}"><span>${ico('retirar')}</span>A la cuenta</button>${x.aportacion ? h`<button class="accion" data-hucha-acc="ahora" data-id="${x.id}"><span>${icon('reloj')}</span>Aportar ya</button>` : ''}<button class="accion" data-hucha-acc="cerrar" data-id="${x.id}"><span>${icon('x')}</span>Cerrar</button></div></div>
    ${x.propuestas.length ? h`<div class="sec-t"><h2>Propuestas de las reglas</h2></div><div class="pila">${x.propuestas.map((p) => p.estado === 'pendiente' || p.estado === 'sin-producto' ? tarjetaPropuesta(p) : h`<div class="item"><div class="icn" style="background:var(--s3)">${ico('rayo', 's')}</div><div class="sp"><div class="t1">${p.texto || p.motivo}</div><div class="t2">${p.estado}${p.orden ? ' · orden ' + p.orden : ''} · ${rel(p.creada)}</div></div></div>`)}</div>` : ''}
    <div class="card"><b>Movimientos</b>${x.movimientos.length ? h`<div class="col g4" style="margin-top:8px">${x.movimientos.map((m) => h`<div class="fila sep" style="font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--line)"><span>${m.concepto}<span class="dim" style="display:block;font-size:11px">${fecha(m.ts)} · asiento #${m.asiento}</span></span><b class="num ${m.tipo === 'a-hucha' ? 'ok' : ''}">${m.tipo === 'a-hucha' ? '+' : '−'}${eur(Math.abs(m.importe), 2)}</b></div>`)}</div>` : h`<div class="dim" style="font-size:12.5px;margin-top:6px">Sin movimientos todavía.</div>`}</div>
  </div><div class="rej-b">
    <form class="card col" id="fAport"><b>Aportación periódica</b>
      <label class="campo"><span>Importe</span><input name="aportacion" inputmode="decimal" value="${x.aportacion ? x.aportacion.importe / 100 : ''}" placeholder="Sin aportación"></label>
      <label class="campo"><span>Frecuencia</span><select name="frecuencia">${Object.entries(FREC).map(([k, t]) => h`<option value="${k}" ${x.aportacion?.frecuencia === k ? 'selected' : ''}>${t}</option>`)}</select></label>
      <label class="fila"><input type="checkbox" name="activa" ${!x.aportacion || x.aportacion.activa ? 'checked' : ''} style="width:18px;min-height:0"> Activa</label>
      <button class="btn sec">Guardar</button></form>
    <form class="card col" id="fReglas"><div class="fila sep"><b>Autoinversión por reglas</b>${ev('concepto', 'reglas definidas por el inversor')}</div>
      <label class="fila"><input type="checkbox" name="autoinvertir" ${r.autoinvertir ? 'checked' : ''} style="width:18px;min-height:0"> Proponerme invertir al llegar a</label>
      <label class="campo"><span>Umbral</span><input name="umbral" inputmode="decimal" value="${r.umbral ? r.umbral / 100 : 1000}"></label>
      <label class="campo"><span>Riesgo máximo (1–7): <b id="rV">${r.riesgoMax}</b></span><input type="range" name="riesgoMax" min="1" max="7" value="${r.riesgoMax}"></label>
      <label class="campo"><span>Plazo máximo (meses)</span><input name="plazoMax" inputmode="numeric" value="${r.plazoMax}"></label>
      <label class="campo"><span>Porcentaje de la hucha a invertir</span><input name="porcentaje" inputmode="numeric" value="${r.porcentaje}"></label>
      <label class="fila"><input type="checkbox" name="soloFavoritos" ${r.soloFavoritos ? 'checked' : ''} style="width:18px;min-height:0"> Solo mis favoritos</label>
      <div class="dim" style="font-size:11.5px">Las reglas eligen el tramo abierto con mejor retorno por unidad de riesgo que las cumpla y te lo proponen. Nada se invierte sin tu firma.</div>
      <button class="btn sec">Guardar reglas</button></form>
  </div></div>`);
  enlazarPropuestas(ctx);
  $('[name=riesgoMax]').oninput = (e) => ($('#rV').textContent = e.target.value);
  const datos = (f) => Object.fromEntries(new FormData(f));
  $('#fAport').onsubmit = async (e) => { e.preventDefault(); const d = datos(e.target); try { await api(`/space.med/plataforma-en-linea/api/app/huchas/${x.id}/configurar`, { metodo: 'POST', cuerpo: { aportacion: d.aportacion ? d.aportacion.replace(',', '.') : 0, frecuencia: d.frecuencia, activa: !!d.activa } }); toast('Aportación guardada', 'ok'); ctx.navegar(); } catch (err) { toast(err.message, 'bad'); } };
  $('#fReglas').onsubmit = async (e) => { e.preventDefault(); const d = datos(e.target); try { await api(`/space.med/plataforma-en-linea/api/app/huchas/${x.id}/configurar`, { metodo: 'POST', cuerpo: { reglas: { autoinvertir: !!d.autoinvertir, umbral: String(d.umbral).replace(',', '.'), riesgoMax: d.riesgoMax, plazoMax: d.plazoMax, porcentaje: d.porcentaje, soloFavoritos: !!d.soloFavoritos } } }); toast('Reglas guardadas', 'ok'); ctx.navegar(); } catch (err) { toast(err.message, 'bad'); } };
}
async function accionHucha(ctx, que, id) {
  if (que === 'cerrar') { if (!confirm('¿Cerrar la hucha? Su saldo vuelve a tu cuenta.')) return; await api(`/space.med/plataforma-en-linea/api/app/huchas/${id}/cerrar`, { metodo: 'POST', cuerpo: {} }); toast('Hucha cerrada; el saldo está en tu cuenta', 'ok'); location.hash = '#/huchas'; return; }
  if (que === 'ahora') { await api(`/space.med/plataforma-en-linea/api/app/huchas/${id}/aportar-ahora`, { metodo: 'POST', cuerpo: {} }); toast('Aportación hecha (o avisada si no había saldo)', 'ok'); await ctx.cargar(); ctx.navegar(); return; }
  const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">${que === 'meter' ? 'Aportar a la hucha' : 'Devolver a la cuenta'}</div>
    <h2 style="text-align:center;font-size:18px">${que === 'meter' ? `Desde tu cuenta · disponible ${eur(ctx.S.perfil.saldo || 0, 2)}` : 'De la hucha a tu cuenta'}</h2>
    <div class="importe"><input id="impH" inputmode="decimal" value="100" aria-label="Importe"><span>€</span></div>
    <div class="chips" style="justify-content:center">${[50, 100, 500, 1000].map((v) => h`<span class="chip" data-v="${v}">${num(v)} €</span>`)}</div>
    <button class="btn med grande bloque" id="okH" style="margin-top:14px">${que === 'meter' ? 'Aportar' : 'Devolver'}</button><button class="btn fant bloque" data-cerrar style="margin-top:8px">Cancelar</button>`));
  H.el.addEventListener('click', (e) => { const c = e.target.closest('[data-v]'); if (c) $('#impH', H.el).value = c.dataset.v; });
  $('#okH', H.el).onclick = async () => {
    try {
      const r = await api(`/space.med/plataforma-en-linea/api/app/huchas/${id}/mover`, { metodo: 'POST', cuerpo: { importe: String($('#impH', H.el).value).replace(/\./g, '').replace(',', '.'), sentido: que === 'meter' ? 'a-hucha' : 'a-cuenta' } });
      H.cerrar(); toast('Hecho · queda en el libro', 'ok'); if (r.propuesta?.estado === 'pendiente') toast('La hucha ha llegado al umbral: revisa su propuesta de inversión', 'ok', 7000);
      await ctx.cargar(); ctx.navegar();
    } catch (err) { toast(err.message, 'bad'); }
  };
}
function hojaHucha(ctx) {
  const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Nueva hucha</div><h2 style="text-align:center;font-size:20px">¿Para qué ahorras?</h2>
    <form id="fH" class="col" style="margin-top:10px">
      <div class="chips" style="justify-content:center">${['Entrada de una casa', 'Colchón', 'Próximo lanzamiento', 'Jubilación'].map((t) => h`<span class="chip" data-nombre="${t}">${t}</span>`)}</div>
      <label class="campo"><span>Nombre</span><input name="nombre" required placeholder="Mi hucha"></label>
      <label class="campo"><span>Objetivo (opcional)</span><input name="objetivo" inputmode="decimal" placeholder="10.000"></label>
      <div class="fila g6"><label class="campo sp"><span>Aportación</span><input name="aportacion" inputmode="decimal" value="200"></label><label class="campo sp"><span>Frecuencia</span><select name="frecuencia">${Object.entries(FREC).map(([k, t]) => h`<option value="${k}" ${k === 'mensual' ? 'selected' : ''}>${t}</option>`)}</select></label></div>
      <label class="fila"><input type="checkbox" name="autoinvertir" style="width:18px;min-height:0"> Proponerme invertir al llegar a <input name="umbral" inputmode="decimal" value="1000" style="width:110px;margin-left:6px"> €</label>
      <div class="dim" style="font-size:11.5px">Riesgo máximo 4/7 y plazo máximo 24 meses por defecto; lo cambias después.</div>
      <button class="btn med grande bloque">Crear hucha</button></form>`));
  H.el.addEventListener('click', (e) => { const c = e.target.closest('[data-nombre]'); if (c) $('[name=nombre]', H.el).value = c.dataset.nombre; });
  $('#fH', H.el).onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    try { const x = await api('/space.med/plataforma-en-linea/api/app/huchas', { metodo: 'POST', cuerpo: { nombre: d.nombre, objetivo: d.objetivo ? d.objetivo.replace(/\./g, '').replace(',', '.') : null, aportacion: d.aportacion ? d.aportacion.replace(',', '.') : 0, frecuencia: d.frecuencia, reglas: { autoinvertir: !!d.autoinvertir, umbral: String(d.umbral).replace(',', '.'), riesgoMax: 4, plazoMax: 24 } } });
      H.cerrar(); toast('Hucha creada', 'ok'); location.hash = '#/huchas/' + x.id; } catch (err) { toast(err.message, 'bad'); }
  };
}
