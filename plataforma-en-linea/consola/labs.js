// Consola · Labs (beta): modelos de negocio derivados de las promociones.
import { api, h, esc, $, $$, eur, eurK, pct, num, fecha, fechaHora, rel, iniciales, icon, toast, modal, ev } from '/space.med/plataforma-en-linea/comun/sm.js';
import { barrasFlujo, lineas, metrica, pctTir } from '/space.med/plataforma-en-linea/comun/visual.js';

const ESTADO = { propuesto: 'amber', captando: 'acc', constituido: 'mint', interes: 'violet', rechazado: 'red', piloto: 'acc' };
const COLOR = { mint: 'var(--mint)', ion: '#5c9bff', amber: 'var(--amber)', violet: 'var(--violet)', acc: 'var(--acc)', orange: 'var(--orange)' };
export const pillEstadoV = (e) => h`<span class="pill ${ESTADO[e] || ''}">${{ interes: 'registro de interés' }[e] || e}</span>`;

export async function vLabs({ arg, g, pinta, puede }) {
  if (arg === 'secundario') return vSecundario({ g, pinta });
  if (arg) return vVehiculo(arg, { g, pinta, puede });
  const [{ modelos }, { vehiculos }, sec] = await Promise.all([api('/space.med/plataforma-en-linea/api/labs/modelos'), api('/space.med/plataforma-en-linea/api/labs/vehiculos'), api('/space.med/plataforma-en-linea/api/labs/secundario')]);
  const comp = vehiculos.reduce((a, v) => a + v.captado, 0), socios = new Set(), pend = vehiculos.filter((v) => v.estado === 'propuesto').length;
  pinta(g, h`<div class="card" style="background:linear-gradient(135deg,rgba(240,164,0,.12),rgba(0,174,234,.08));border-color:rgba(240,164,0,.35)"><div class="fila top">${icon('chispa', 'l')}<div><div class="fila"><h2 style="font-size:20px">space.med Labs</h2><span class="beta">beta</span></div>
    <p class="muted" style="margin:6px 0 0;max-width:900px">Modelos de negocio que nacen de las promociones: clubes que compran casas para explotarlas en alquiler, hipotecas para los compradores, alquiler con opción a compra, una cartera que mantiene el valor con el gemelo, un mercado secundario y la reserva circular de piezas. Los inversores proponen, <b>la dirección aprueba</b>; en beta los compromisos <b>no son vinculantes</b> y las cifras son proyecciones ${ev('concepto', 'motor financiero de space.med')}.</p></div></div></div>
  <section class="kpis" style="grid-template-columns:repeat(4,1fr)">
    ${k('Vehículos', vehiculos.length, `${vehiculos.filter((v) => v.estado === 'constituido').length} constituidos`, 'capas')}${k('Compromisos', eurK(comp), 'no vinculantes (beta)', 'euro')}
    ${k('Por aprobar', pend, 'propuestas de inversores', 'sello')}${k('Secundario', sec.ofertas.filter((o) => o.estado === 'abierta').length, 'ofertas abiertas', 'enlace')}</section>
  <section class="grid" style="grid-template-columns:repeat(auto-fill,minmax(270px,1fr))">${Object.entries(modelos).map(([id, m]) => { const n = vehiculos.filter((v) => v.tipo === id); return h`<div class="card modelo-card" data-ir="${id === 'secundario' ? '#/labs/secundario' : '#/labs?tipo=' + id}">
    <div class="fila"><div class="ico" style="background:color-mix(in srgb, ${COLOR[m.color]} 18%, transparent);color:${COLOR[m.color]}">${icon(m.icono)}</div><div><b>${m.nombre}</b><div class="dim" style="font-size:11.5px">${m.fases.join(' · ')} · ${id === 'secundario' ? sec.ofertas.length + ' ofertas' : n.length + ' vehículos'}</div></div></div>
    <div class="muted" style="font-size:12.5px">${m.resumen}</div></div>`; })}</section>
  <div class="card"><header>${icon('capas')}<h3>Vehículos</h3></header><div class="tabla-env"><table class="tabla"><thead><tr><th>Vehículo</th><th>Modelo</th><th>Promociones</th><th>Propone</th><th style="width:170px">Compromisos</th><th class="num">TIR proyectada</th><th>Socios</th><th>Estado</th></tr></thead><tbody>
    ${(() => { const t = new URLSearchParams(location.hash.split('?')[1] || '').get('tipo'); return vehiculos.filter((v) => !t || v.tipo === t); })().map((v) => h`<tr class="clic" data-ir="#/labs/${v.id}"><td><b>${v.nombre}</b><div class="dim mono" style="font-size:11px">${v.id}</div></td><td>${v.modelo}</td><td>${v.promoNombres.join(', ')}</td><td class="dim">${v.creadorNombre}</td>
      <td>${v.estado === 'interes' ? h`<span class="dim">${v.interesados.length} interesados</span>` : h`<div class="fila g6"><div class="barra sp"><i style="width:${v.pct * 100}%"></i></div><span class="num" style="font-size:11.5px">${eurK(v.captado)}</span></div>`}</td>
      <td class="num">${pctTir(v.tir)}</td><td>${v.socios}${v.votacionesAbiertas ? h` <span class="pill amber">${v.votacionesAbiertas} voto</span>` : ''}</td><td>${pillEstadoV(v.estado)}</td></tr>`)}
  </tbody></table></div></div>`);
}
const k = (t, v, d, ic) => h`<div class="card kpi">${icon(ic, 'fondo')}<div class="eti">${t}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;

export function graficoVehiculo(v) {
  const p = v.proyeccion;
  if (v.tipo === 'puente') return h`<table class="tabla"><thead><tr><th>Operación</th><th class="num">Financiación</th><th class="num">Préstamo + intereses</th><th class="num">grupo space.med</th><th class="num">de ello servicios</th><th class="num">Capital: múltiplo</th><th class="num">Capital: anual</th></tr></thead><tbody>${p.operaciones.map((x) => h`<tr class="clic" data-ir="#/operaciones/${x.id}?t=puente"><td><b>${x.nombre}</b></td><td class="num">${eurK(Math.round(x.financiacion * 100))}</td><td class="num">${eurK(Math.round((x.prestamo + x.intereses) * 100))}</td><td class="num">${eurK(Math.round(x.totalGrupo * 100))}</td><td class="num">${eurK(Math.round(x.servicios.total * 100))}</td><td class="num">${num(x.multiplo, 3)}×</td><td class="num">${num(x.anual * 100, 1)} %</td></tr>`)}</tbody></table><p class="dim" style="font-size:11.5px">Comisiones, servicios del grupo y reparto: propuesta de space.med (concepto). La promotora OADAC no retiene beneficio. Las cifras de cada operación salen del motor del dossier.</p>`;
  if (v.tipo === 'club-alquiler') return h`<div class="eti">Flujo de caja del socio (equity)</div>${barrasFlujo(p.flujos)}<div class="eti" style="margin-top:10px">Patrimonio del club: valor de las casas − deuda</div>${lineas([{ n: 'valor', c: 'var(--acc)', v: p.anos.map((a) => a.valor) }, { n: 'patrimonio', c: 'var(--mint)', v: p.anos.map((a) => a.patrimonio) }, { n: 'deuda', c: 'var(--red)', v: p.anos.map((a) => a.deuda), disc: true }])}`;
  if (v.tipo === 'hipoteca') return h`<div class="eti">Flujo del pool por año</div>${barrasFlujo(p.flujos.slice(0, 16))}<div class="eti" style="margin-top:10px">Comprador tipo</div><div class="metricas"><div><b>${eur(p.comprador.cuota * 100)}</b><span>cuota/mes</span></div><div><b>${num(p.comprador.ltv * 100, 0)} %</b><span>LTV</span></div><div><b>${num(p.comprador.dti * 100, 0)} %</b><span>de sus ingresos</span></div><div><b class="${p.comprador.apto ? 'ok' : 'warn'}">${p.comprador.apto ? 'apto' : 'revisar'}</b><span>pre-análisis</span></div></div>`;
  if (v.tipo === 'opcion-compra') return h`<div class="metricas"><div><b>${eurK(p.inversion * 100)}</b><span>inversión/casa</span></div><div><b>${eurK(p.abonado * 100)}</b><span>abonado al inquilino</span></div><div><b>${eurK(p.precioOpcion * 100)}</b><span>precio de opción</span></div><div><b>${eurK(p.pagaInquilino * 100)}</b><span>paga al comprar</span></div><div><b>${eurK(p.valorMercado * 100)}</b><span>valor de mercado</span></div></div>`;
  if (v.tipo === 'valor') return h`<div class="eti">Valor de la cartera: con plan frente a sin plan</div>${lineas([{ n: 'con Cartera Viva', c: 'var(--mint)', v: p.serie.map((s) => s.conPlan) }, { n: 'sin plan', c: 'var(--red)', v: p.serie.map((s) => s.sinPlan), disc: true }])}<div class="eti" style="margin-top:10px">Flujo del inversor</div>${barrasFlujo(p.flujos)}`;
  if (v.tipo === 'circular') return h`<div class="eti">Valor residual reutilizable de las piezas por año de vida</div>${lineas([{ n: 'valor residual', c: 'var(--orange)', v: p.serie.map((s) => s.valor) }])}`;
  return '';
}

async function vVehiculo(id, { g, pinta, puede }) {
  const v = await api('/space.med/plataforma-en-linea/api/labs/vehiculos/' + id);
  const lib = await api('/space.med/plataforma-en-linea/api/libro?objeto=' + id + '&limite=30').catch(() => ({ asientos: [] }));
  pinta(g, h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <section class="card"><div class="fila sep wrap"><div><div class="fila"><span class="pill">${v.modelo}</span>${pillEstadoV(v.estado)}<span class="beta">beta</span></div><h2 style="font-size:28px;margin-top:8px">${v.nombre}</h2><div class="muted">${v.lema || ''}</div>
    <div class="dim" style="font-size:12px;margin-top:6px">${v.promoNombres.join(' · ')} · propone ${v.creadorNombre} · ${fecha(v.creado)} · <span class="mono">${v.id}</span></div></div>
    <div style="min-width:260px">${v.estado === 'interes' ? h`<b>${v.interesados.length}</b> inversores interesados` : h`<div class="fila sep" style="font-size:13px"><span>${eurK(v.captado)} de ${eurK(v.objetivo)}</span><b>${pct(v.pct)}</b></div><div class="barra" style="margin-top:6px"><i style="width:${v.pct * 100}%"></i></div><div class="dim" style="font-size:11.5px;margin-top:6px">${v.socios} socios · compromisos no vinculantes</div>`}</div></div></section>
  <section class="dos">
    <div class="card"><header>${icon('grafica')}<h3>Proyección</h3><span class="sp"></span>${ev('concepto', 'motor financiero de space.med (finanzas.mjs)')}</header>
      <div class="metricas">${v.clave.map(([n, val, t]) => h`<div><b>${metrica(val, t)}</b><span>${n}</span></div>`)}</div><div style="margin-top:14px">${graficoVehiculo(v)}</div></div>
    <div class="col g16">
      <div class="card"><header>${icon('ajustes')}<h3>Parámetros</h3></header>${Object.entries(v.parametros).filter(([, x]) => typeof x !== 'object').map(([kk, x]) => h`<div class="dato"><span>${kk}</span><b class="num">${num(x, x % 1 ? 2 : 0)}</b></div>`)}</div>
      <div class="card"><header>${icon('escudo')}<h3>Marco y riesgos</h3></header>${v.marco.map(([t, e]) => h`<div style="font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--line)">${t} ${ev(e)}</div>`)}<div class="col g4" style="margin-top:10px">${v.riesgos.map((r) => h`<div class="dim" style="font-size:12px">• ${r}</div>`)}</div></div>
    </div>
  </section>
  <section class="dos">
    <div class="card"><header>${icon('personas')}<h3>Socios y compromisos</h3></header>${v.miembros?.length ? h`<div class="tabla-env" style="max-height:320px"><table class="tabla"><thead><tr><th>Socio</th><th class="num">Compromiso</th><th class="num">Peso</th><th>Desde</th></tr></thead><tbody>${v.miembros.slice().sort((a, b) => b.importe - a.importe).map((m) => h`<tr class="clic" data-ir="#/inversores/${m.inversor}"><td><div class="fila"><div class="av">${iniciales(m.nombre)}</div>${m.nombre}</div></td><td class="num">${eur(m.importe)}</td><td class="num">${pct(m.importe / Math.max(1, v.captado), 1)}</td><td class="dim">${fecha(m.ts)}</td></tr>`)}</tbody></table></div>` : h`<div class="vacio">Sin socios todavía${v.estado === 'propuesto' ? ': espera la aprobación de la dirección (Tesorería → propuestas)' : ''}</div>`}</div>
    <div class="card"><header>${icon('sello')}<h3>Votaciones (voto ponderado por compromiso)</h3><span class="sp"></span>${puede() && v.estado === 'constituido' ? h`<button class="btn sec peq" id="nuevaVot">${icon('mas', 's')} Abrir votación</button>` : ''}</header>
      ${v.votaciones.length ? v.votaciones.slice().reverse().map((x) => h`<div class="prop" style="margin-bottom:10px"><div class="fila sep"><b>${x.pregunta}</b><span class="pill ${x.abierta ? 'amber' : ''}">${x.abierta ? 'abierta · cierra ' + rel(x.cierre) : 'cerrada'}</span></div>
        ${x.opciones.map((o, i) => h`<div><div class="fila sep" style="font-size:12.5px"><span>${!x.abierta && x.resultado === i ? '✓ ' : ''}${o}</span><b>${pct(x.pesos[i], 1)}</b></div><div class="barra fina" style="margin-top:4px"><i style="width:${x.pesos[i] * 100}%"></i></div></div>`)}
        <div class="dim" style="font-size:11.5px">Participación ${pct(x.participacion, 0)} del capital comprometido</div></div>`) : h`<div class="vacio">Sin votaciones. Se abren cuando el vehículo está constituido.</div>`}</div>
  </section>
  <div class="card"><header>${icon('libro')}<h3>Rastro en el libro</h3></header>${lib.asientos.length ? lib.asientos.map((a) => h`<div class="fila" style="font-size:12px;padding:4px 0" data-asiento="${a.n}"><span class="mono">#${a.n}</span><span>${a.tipo}</span><span class="dim">${a.actor?.nombre || ''}</span><span class="sp"></span><span class="dim">${fechaHora(a.ts)}</span></div>`) : h`<div class="dim">—</div>`}</div>`);
  $('#nuevaVot')?.addEventListener('click', () => {
    const m = modal(String(h`<h2 style="font-size:19px">Nueva votación de socios</h2><label class="campo">Pregunta<input id="vp" placeholder="¿Subimos la renta con el IPC este año?"></label><label class="campo" style="margin-top:10px">Opciones (una por línea)<textarea id="vo" rows="4">Sí\nNo</textarea></label><div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn" id="vok">Abrir 7 días</button></div>`));
    $('#vok', m.el).onclick = async () => { try { await api(`/space.med/plataforma-en-linea/api/labs/vehiculos/${id}/votaciones`, { metodo: 'POST', cuerpo: { pregunta: $('#vp', m.el).value, opciones: $('#vo', m.el).value.split('\n') } }); m.cerrar(); toast('Votación abierta: se avisa a los socios', 'ok'); vVehiculo(id, { g, pinta, puede }); } catch (e) { toast(e.message, 'bad'); } };
  });
}

async function vSecundario({ g, pinta }) {
  const { ofertas } = await api('/space.med/plataforma-en-linea/api/labs/secundario');
  pinta(g, h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <div class="card"><div class="fila">${icon('enlace', 'l')}<div><div class="fila"><h2 style="font-size:20px">Mercado secundario</h2><span class="beta">beta</span></div><div class="muted" style="font-size:13px">Tablón de interés de compraventa entre inversores verificados (ECSP art. 25). La transmisión mueve la posición en el libro; el pago es simulado.</div></div></div></div>
  <div class="card" style="padding:6px 8px"><table class="tabla"><thead><tr><th>Oferta</th><th>Tramo</th><th>Vendedor</th><th class="num">Participaciones</th><th class="num">Nominal</th><th class="num">Precio</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>
    ${ofertas.map((o) => h`<tr><td class="mono">${o.id}</td><td><b>${o.promoNombre}</b> · ${o.codigo} ${o.tramoNombre}</td><td>${o.vendedorNombre}</td><td class="num">${num(o.participaciones)}</td><td class="num">${eur(o.nominal)}</td><td class="num"><b>${eur(o.precio)}</b> <span class="${o.precioPct > 100 ? 'warn' : o.precioPct < 100 ? 'ok' : 'dim'}">${num(o.precioPct, 1)} %</span></td><td><span class="pill ${{ abierta: 'acc', vendida: 'mint', retirada: '', caducada: '' }[o.estado]}">${o.estado}</span></td><td class="dim">${fecha(o.ts)}</td></tr>`)}
  </tbody></table></div>`);
}

export async function tarjetaLabsPanel() {
  const { vehiculos } = await api('/space.med/plataforma-en-linea/api/labs/vehiculos');
  return h`<div class="card"><header>${icon('chispa')}<h3>Labs · modelos derivados</h3><span class="beta">beta</span><span class="sp"></span><a class="btn fant peq" href="#/labs">Abrir</a></header>
    <div class="col g6">${vehiculos.slice(0, 6).map((v) => h`<div class="fila clic" data-ir="#/labs/${v.id}" style="cursor:pointer;font-size:12.5px;padding:4px 0"><b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${v.nombre}</b><span class="dim">${v.modelo}</span>${v.estado === 'interes' ? h`<span class="dim" style="width:90px;text-align:right">${v.interesados.length} interés</span>` : h`<span class="num" style="width:90px;text-align:right">${pct(v.pct)}</span>`}${pillEstadoV(v.estado)}</div>`)}</div></div>`;
}
