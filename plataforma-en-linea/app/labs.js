// App del inversor · space.med Labs (beta). Simuladores instantáneos con el mismo motor que el servidor (finanzas.mjs).
import { api, h, esc, $, $$, eur, eurK, pct, num, fecha, rel, icon, toast, ev, riesgo, tramoColor } from '/space.med/plataforma-en-linea/comun/sm.js';
import { barrasFlujo, lineas, deslizador, enlazarDeslizadores, metrica, pctTir } from '/space.med/plataforma-en-linea/comun/visual.js';
import { calculate as calcularDossier } from '/space.med/plataforma-en-linea/comun/promocion-finanzas.mjs';
import { reparto } from '/space.med/plataforma-en-linea/comun/puente-finanzas.mjs';
import { proyectarClub, proyectarPool, simularHipoteca, proyectarOpcion, proyectarValor, valorCircular } from '/space.med/plataforma-en-linea/comun/finanzas.mjs';

const COLOR = { mint: 'var(--mint)', ion: '#5c9bff', amber: 'var(--amber)', violet: 'var(--violet)', acc: 'var(--acc)', orange: 'var(--orange)' };
const ESTADO = { propuesto: ['amber', 'en revisión'], captando: ['acc', 'abierto'], constituido: ['mint', 'constituido'], interes: ['violet', 'registro de interés'], rechazado: ['red', 'no aprobado'], piloto: ['acc', 'piloto'] };
const pillE = (e) => h`<span class="pill ${ESTADO[e]?.[0] || ''}">${ESTADO[e]?.[1] || e}</span>`;

// —— sliders y cálculo por modelo ——
const SIM = {
  puente: {
    campos: () => [['estructuracion', 'Estructuración (al cierre)', 2.5, 0, 6, 0.25, '%'], ['seguimiento', 'Seguimiento CUEVA', 0.75, 0, 2, 0.05, '%/año'], ['operaciones', 'Por operación conciliada', 0.15, 0, 1, 0.05, '%'], ['exito', 'Comisión de éxito', 10, 0, 30, 1, '%'], ['preferente', 'Retorno preferente del capital', 8, 0, 15, 0.5, '%/año']],
    calc: (v, _c, promo) => { const r = calcularDossier(promo.parametros), x = reparto({ beneficio: r.profit, capital: r.p.equity, meses: r.months, costeTotal: r.total, lineas: { ...r.A, ...r.B }, n: r.p.n }, v);
      return { tir: x.anual, objetivo: r.preSale, clave: [['Financiación', r.preSale, 'eur'], ['Ingresos del grupo space.med', x.totalGrupo, 'eur'], ['de ello, servicios', x.servicios.total, 'eur'], ['Capital: múltiplo', x.multiplo, 'x'], ['Capital: anual', x.anual, 'pct'], ['Préstamo: intereses', r.interest, 'eur']],
        grafico: h`<div class="col g4">${x.cascada.map(([n, val]) => h`<div class="fila" style="font-size:12.5px"><span class="sp">${n}</span><b class="num">${eurK(Math.round(val * 100))}</b></div>`)}</div><div class="dim" style="font-size:11px;margin-top:6px">Reparto del capital a la salida, después del préstamo y de ${eurK(Math.round(x.impuesto * 100))} de Impuesto de Sociedades</div>` }; }
  },
  'club-alquiler': {
    campos: (p) => [['unidades', 'Casas del club', 2, 1, p.casas, 1, 'casas'], ['descuentoClub', 'Descuento de club', 5, 0, 10, 0.5, '%'], ['ltv', 'Financiación bancaria', 50, 0, 70, 5, '%'], ['tipo', 'Tipo de interés', 3.6, 1, 7, 0.05, '%'], ['renta', 'Renta por casa', Math.round((p.precio * 0.048) / 12 / 25) * 25, 300, 6000, 25, '€/mes'], ['ocupacion', 'Ocupación', 95, 50, 100, 1, '%'], ['gastos', 'Gastos sobre renta', 22, 10, 45, 1, '%'], ['revalorizacion', 'Revalorización', 2.5, -1, 6, 0.5, '%/año'], ['horizonte', 'Horizonte', 10, 5, 20, 1, 'años']],
    calc: (v, p) => { const c = proyectarClub({ ...v, precio: p.precio }); return { tir: c.tir, objetivo: c.equity, clave: [['TIR del socio', c.tir, 'pct'], ['Rentab. neta', c.yieldNeto, 'pct'], ['Cash-on-cash', c.cashOnCash, 'pct'], ['Entrada', c.equity, 'eur'], ['Múltiplo', c.multiplo, 'x'], ['DSCR', c.dscr, 'x']], grafico: h`${barrasFlujo(c.flujos)}<div class="dim" style="font-size:11px;margin-top:4px">Flujo del club por año · el último incluye la venta</div>` }; }
  },
  hipoteca: {
    campos: () => [['tipoComprador', 'Tipo al comprador', 3.45, 2, 6, 0.05, '%'], ['servicio', 'Servicio del préstamo', 0.35, 0.1, 1, 0.05, '%'], ['provision', 'Provisión de impagos', 0.5, 0, 2, 0.1, '%'], ['prepago', 'Amortización anticipada', 4, 0, 10, 0.5, '%/año']],
    calc: (v) => { const c = proyectarPool({ ...v, importe: 1500000 }); return { tir: c.tir, objetivo: 1500000, clave: [['Rendimiento neto', c.rendimientoNeto, 'pct'], ['TIR del pool', c.tir, 'pct'], ['Vida media', c.vidaMedia, 'anos']], grafico: h`${barrasFlujo(c.flujos.slice(0, 16))}<div class="dim" style="font-size:11px;margin-top:4px">Lo que devuelve el pool cada año (primeros 15)</div>` }; }
  },
  'opcion-compra': {
    campos: (p) => [['unidades', 'Casas', 2, 1, p.casas, 1, 'casas'], ['renta', 'Renta', Math.round((p.precio * 0.054) / 12 / 25) * 25, 300, 5000, 25, '€/mes'], ['abono', 'Parte de la renta que se abona', 40, 0, 70, 5, '%'], ['anos', 'Años hasta comprar', 5, 3, 8, 1, 'años'], ['prima', 'Precio de opción sobre hoy', 8, 0, 20, 1, '%'], ['probEjercicio', 'Probabilidad de que compre', 65, 0, 100, 5, '%']],
    calc: (v, p) => { const c = proyectarOpcion({ ...v, precio: p.precio }); return { tir: c.tirEsperada, objetivo: c.inversion * v.unidades, clave: [['TIR esperada', c.tirEsperada, 'pct'], ['Si compra', c.tirEjercicio, 'pct'], ['Si no compra', c.tirNoEjercicio, 'pct'], ['Ahorro del inquilino', c.abonado, 'eur'], ['Ventaja del inquilino', c.ventajaInquilino, 'eur']], grafico: h`<div class="aviso">${icon('casa', 's')} La familia paga <b>${eur(v.renta * 100)}/mes</b>; en ${v.anos} años acumula <b>${eurK(c.abonado * 100)}</b> para la entrada y compra por <b>${eurK(c.pagaInquilino * 100)}</b> una casa que valdrá unos ${eurK(c.valorMercado * 100)}.</div>` }; }
  },
  valor: {
    campos: () => [['viviendas', 'Casas adheridas', 22, 5, 200, 1, 'casas'], ['cuota', 'Cuota de los propietarios', 0.9, 0.3, 2, 0.1, '%/año'], ['capex', 'Mejoras a financiar', 180000, 20000, 1000000, 10000, '€'], ['ahorroEnergetico', 'Ahorro energético', 21000, 0, 150000, 1000, '€/año'], ['uplift', 'Revalorización por mejoras', 4, 0, 10, 0.5, '%'], ['anos', 'Horizonte', 8, 5, 15, 1, 'años']],
    calc: (v) => { const c = proyectarValor(v); return { tir: c.tir, objetivo: v.capex, clave: [['TIR', c.tir, 'pct'], ['Ingreso anual', c.ingresoAnual, 'eur'], ['Valor preservado', c.valorPreservado, 'eur']], grafico: h`${lineas([{ n: 'con plan', c: 'var(--mint)', v: c.serie.map((s) => s.conPlan) }, { n: 'sin plan', c: 'var(--red)', v: c.serie.map((s) => s.sinPlan), disc: true }])}<div class="dim" style="font-size:11px;margin-top:4px">Valor de la cartera con y sin mantenimiento predictivo</div>` }; }
  },
  circular: {
    campos: () => [['reutilizable', 'Piezas reutilizables', 70, 10, 100, 5, '%'], ['precioReuso', 'Precio de una pieza reusada', 55, 20, 90, 5, '% del nuevo'], ['ano', 'Año de la reforma', 25, 5, 60, 5, 'años']],
    calc: (v) => { const c = valorCircular({ ...v, valorFabricacion: 4800000 }); return { tir: null, objetivo: 250000, clave: [['Valor residual', c.valorResidual, 'eur'], ['Compra de la reserva', c.compraReserva, 'eur'], ['Margen', c.margen, 'eur']], grafico: h`${lineas([{ n: 'valor residual', c: 'var(--orange)', v: c.serie.map((s) => s.valor) }])}<div class="dim" style="font-size:11px;margin-top:4px">Valor reutilizable de las piezas de las cuatro promociones por año de vida</div>` }; }
  }
};
const precioDe = (p) => (p.economia.ventas ? p.economia.ventas.valor / p.casas : 360000);

export async function vLabs(arg, ctx) {
  const [a, b] = arg.split('/');
  if (a === 'm') return vModelo(b, ctx);
  if (a === 'v') return vVehiculo(b, ctx);
  if (a === 'secundario') return vSecundario(ctx);
  if (a === 'hipoteca') return vHipotecaComprador(ctx);
  const [{ modelos }, { vehiculos }] = await Promise.all([api('/space.med/plataforma-en-linea/api/labs/modelos'), api('/space.med/plataforma-en-linea/api/labs/vehiculos')]);
  const mios = vehiculos.filter((v) => v.mio || v.creador === ctx.S.yo.inversor || v.interesadoYo);
  const votos = vehiculos.filter((v) => v.mio && v.votacionesAbiertas);
  ctx.pinta(h`<section class="heroe" style="background:linear-gradient(140deg,#3a1d8a 0%,#0b55c8 55%,#00a98a 100%)"><div class="fila"><div class="eti">space.med Labs</div><span class="beta">beta</span></div>
    <div style="font-size:26px;font-weight:760;letter-spacing:-.02em;margin:6px 0">Crea negocios sobre las promociones</div>
    <div style="font-size:13.5px;opacity:.9">Clubes que compran casas para alquilarlas, hipotecas para quien compra, alquiler con opción a compra, mantener el valor, vender tus participaciones o reutilizar las piezas. Tú propones; la dirección revisa.</div></section>
  ${votos.length ? votos.map((v) => h`<div class="aviso alto" data-ir="#/labs/v/${v.id}" style="cursor:pointer"><div class="fila">${icon('sello')}<b>Tienes una votación abierta</b><span class="sp"></span>${icon('der')}</div><div>${v.nombre}</div></div>`) : ''}
  ${mios.length ? h`<div class="sec-t"><h2>Lo tuyo en Labs</h2></div><div class="pila">${mios.map(itemV)}</div>` : ''}
  <div class="sec-t"><h2>Modelos</h2></div>
  <div class="pila">${Object.entries(modelos).map(([id, m]) => h`<div class="item" data-ir="${id === 'secundario' ? '#/labs/secundario' : '#/labs/m/' + id}"><div class="icn" style="background:color-mix(in srgb, ${COLOR[m.color]} 18%, transparent);color:${COLOR[m.color]}">${icon(m.icono)}</div><div class="sp" style="min-width:0"><div class="t1">${m.nombre}</div><div class="t2">${m.resumen.split(':')[0].slice(0, 96)}…</div></div>${icon('der')}</div>`)}</div>
  <div class="item" data-ir="#/labs/hipoteca"><div class="icn" style="background:rgba(0,104,255,.16);color:#5c9bff">${icon('euro')}</div><div class="sp"><div class="t1">¿Quieres comprar una casa?</div><div class="t2">Simula tu hipoteca con el precio real de una casa space.med</div></div>${icon('der')}</div>
  <div class="dim" style="font-size:11px;text-align:center">Beta: los compromisos no son vinculantes y no se cobra nada. Las cifras son proyecciones ${ev('concepto')}.</div>`);
}
const itemV = (v) => h`<div class="item" data-ir="#/labs/v/${v.id}"><div class="icn" style="background:var(--s3)">${v.estado === 'interes' ? icon('orbita') : h`<span style="font-weight:800;font-size:12px">${pct(v.pct)}</span>`}</div><div class="sp" style="min-width:0"><div class="t1">${v.nombre}</div><div class="t2">${v.modelo} · ${v.promoNombres.join(', ')}${v.mio ? ' · tu compromiso ' + eurK(v.mio) : ''}</div></div>${pillE(v.estado)}</div>`;

async function vModelo(tipo, ctx) {
  const [{ modelos }, { vehiculos }, { promociones }] = await Promise.all([api('/space.med/plataforma-en-linea/api/labs/modelos'), api('/space.med/plataforma-en-linea/api/labs/vehiculos?tipo=' + tipo), api('/space.med/plataforma-en-linea/api/promociones')]);
  const m = modelos[tipo]; if (!m) return ctx.pinta(h`<div class="vacio">Modelo no encontrado</div>`);
  const sim = SIM[tipo];
  const candidatas = tipo === 'puente' ? promociones.filter((p) => p.real) : promociones.filter((p) => tipo === 'valor' || tipo === 'circular' ? true : p.modelo === 'venta' || tipo === 'club-alquiler');
  let promo = candidatas.find((p) => p.id === 'HORTA') || candidatas[0];
  ctx.pinta(h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <div><div class="fila"><span class="beta">beta</span><span class="dim" style="font-size:12px">${m.fases.join(' · ')}</span></div><h1 style="font-size:24px;margin-top:6px">${m.nombre}</h1><p class="muted" style="margin:6px 0 0;font-size:14px">${m.resumen}</p></div>
  <div class="card"><b>Cómo funciona</b><div class="pasos-modelo" style="margin-top:10px">${m.pasos.map((p) => h`<div>${p}</div>`)}</div></div>
  <div class="card" id="sim"><div class="fila sep"><b>Simulador</b>${ev('concepto', 'motor financiero de space.med')}</div>
    ${tipo !== 'valor' && tipo !== 'circular' && tipo !== 'hipoteca' ? h`<label class="campo" style="margin-top:10px">Promoción<select id="simPromo">${candidatas.map((p) => h`<option value="${p.id}" ${p.id === promo.id ? 'selected' : ''}>${p.nombre} · ${eurK(precioDe(p) * 100)}/casa</option>`)}</select></label>` : ''}
    <div id="simCampos" class="col" style="margin-top:12px"></div>
    <div class="metricas" id="simOut" style="margin-top:14px"></div><div id="simG" style="margin-top:12px"></div>
    ${tipo === 'puente' ? h`<a class="btn med bloque" href="#/op/${promo.id}" style="margin-top:14px">${icon('enlace', 's')} Ver la operación y comprometer</a>` : ''}${tipo !== 'circular' && tipo !== 'puente' ? h`<button class="btn med bloque" id="proponer" style="margin-top:14px">${icon('mas', 's')} Proponer un vehículo con estos números</button>` : ''}
  </div>
  ${vehiculos.length ? h`<div class="sec-t"><h2>Vehículos</h2></div><div class="pila">${vehiculos.map(itemV)}</div>` : ''}
  <div class="card"><b>Riesgos</b><div class="col g4" style="margin-top:8px">${m.riesgos.map((r) => h`<div class="dim" style="font-size:12.5px">• ${r}</div>`)}</div><hr><b>Marco</b><div class="col g6" style="margin-top:8px">${m.marco.map(([t, e]) => h`<div style="font-size:12px">${t} ${ev(e)}</div>`)}</div></div>`);
  let ultimo = null;
  const montar = () => {
    const camposP = { casas: promo.casas, precio: precioDe(promo) };
    $('#simCampos').innerHTML = String(h`${sim.campos(camposP).map(([p, e, v, mi, ma, pa, u]) => deslizador(p, e, Math.min(ma, v), mi, ma, pa, u))}`);
    const raiz = $('#simCampos');
    enlazarDeslizadores(raiz, (v) => {
      ultimo = v; const r = sim.calc(v, camposP, promo);
      $('#simOut').innerHTML = String(h`${r.clave.map(([n, x, t]) => h`<div><b>${metrica(x, t)}</b><span>${n}</span></div>`)}`);
      $('#simG').innerHTML = String(r.grafico);
    });
  };
  montar();
  $('#simPromo')?.addEventListener('change', (e) => { promo = candidatas.find((p) => p.id === e.target.value); montar(); });
  $('#proponer')?.addEventListener('click', () => {
    const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Proponer · ${m.corto}</div><h2 style="text-align:center;font-size:20px">Tu propuesta</h2>
      <label class="campo" style="margin-top:12px">Nombre<input id="pn" value="${m.corto} ${promo.nombre}" maxlength="80"></label>
      <label class="campo" style="margin-top:10px">En una frase<input id="pl" placeholder="Para quién y para qué" maxlength="200"></label>
      <div class="aviso" style="margin-top:12px">${icon('escudo', 's')} La propuesta llega a la dirección de space.med, que la revisa antes de abrirla a otros inversores. Queda anotada en el libro.</div>
      <button class="btn med grande bloque" id="pok" style="margin-top:14px">Enviar a revisión</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
    $('#pok', H.el).onclick = async () => {
      try {
        const promos = tipo === 'valor' ? promociones.filter((p) => p.modelo === 'renta' || p.fase >= 'C07').map((p) => p.id) : tipo === 'hipoteca' ? [promo.id] : [promo.id];
        const parametros = { ...ultimo, ...(tipo === 'club-alquiler' || tipo === 'opcion-compra' ? { precio: precioDe(promo) } : {}), ...(tipo === 'hipoteca' ? { importe: 1500000 } : {}) };
        const v = await api('/space.med/plataforma-en-linea/api/labs/vehiculos', { metodo: 'POST', cuerpo: { tipo, nombre: $('#pn', H.el).value, lema: $('#pl', H.el).value, promos, parametros } });
        H.cerrar(); toast('Propuesta enviada: la dirección la revisará', 'ok'); location.hash = '#/labs/v/' + v.id;
      } catch (e) { toast(e.message, 'bad'); }
    };
  });
}

async function vVehiculo(id, ctx) {
  const v = await api('/space.med/plataforma-en-linea/api/labs/vehiculos/' + id);
  const p = v.proyeccion;
  const grafico = v.tipo === 'puente' ? h`${p.operaciones.map((x) => h`<div class="prop" style="margin-bottom:8px"><div class="fila sep"><b>${x.nombre}</b><a href="#/op/${x.id}">ver</a></div><div class="metricas"><div><b>${eurK(Math.round(x.financiacion * 100))}</b><span>financiación</span></div><div><b>${eurK(Math.round(x.totalGrupo * 100))}</b><span>grupo space.med</span></div><div><b>${num(x.multiplo, 2)}×</b><span>capital</span></div><div><b>${num(x.anual * 100, 1)} %</b><span>capital anual</span></div></div></div>`)}` : v.tipo === 'club-alquiler' ? barrasFlujo(p.flujos) : v.tipo === 'valor' ? lineas([{ n: 'con plan', c: 'var(--mint)', v: p.serie.map((s) => s.conPlan) }, { n: 'sin plan', c: 'var(--red)', v: p.serie.map((s) => s.sinPlan), disc: true }]) : v.tipo === 'hipoteca' ? barrasFlujo(p.flujos.slice(0, 16)) : v.tipo === 'circular' ? lineas([{ n: 'valor residual', c: 'var(--orange)', v: p.serie.map((s) => s.valor) }]) : '';
  ctx.pinta(h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <div><div class="fila"><span class="pill">${v.modelo}</span>${pillE(v.estado)}<span class="beta">beta</span></div><h1 style="font-size:25px;margin-top:8px">${v.nombre}</h1><div class="muted" style="font-size:13.5px">${v.lema || ''}</div><div class="dim" style="font-size:12px;margin-top:4px">${v.promoNombres.join(' · ')} · propone ${v.creadorNombre}</div></div>
  ${v.estado === 'interes' ? h`<div class="card"><b>${v.interesados.length} inversores interesados</b><div class="dim" style="font-size:12.5px;margin-top:4px">Este modelo aún está en diseño: registra tu interés y te avisaremos cuando se abra.</div><button class="btn med bloque" id="interes" style="margin-top:12px" ${v.interesadoYo ? 'disabled' : ''}>${v.interesadoYo ? 'Ya te has apuntado' : 'Me interesa'}</button></div>`
    : h`<div class="card"><div class="fila sep" style="font-size:13px"><span>${eurK(v.captado)} de ${eurK(v.objetivo)}</span><b>${pct(v.pct)}</b></div><div class="barra" style="margin-top:6px"><i style="width:${v.pct * 100}%"></i></div><div class="fila sep" style="font-size:12px;margin-top:8px"><span class="dim">${v.socios} socios</span>${v.mio ? h`<span class="ok">tu compromiso ${eur(v.mio)}</span>` : ''}</div>
      ${v.estado === 'piloto' ? h`<div class="aviso" style="margin-top:12px">${icon('enlace', 's')} Piloto: los compromisos se firman en cada operación (Bellavista, Badia Blava) desde su ficha.</div>` : ''}${v.estado === 'captando' ? h`<button class="btn med grande bloque" id="unirse" style="margin-top:12px">${icon('personas')} Unirme</button>` : v.estado === 'propuesto' ? h`<div class="aviso" style="margin-top:12px">${icon('reloj', 's')} En revisión por la dirección de space.med.</div>` : ''}</div>`}
  <div class="card"><b>Proyección</b> ${ev('concepto')}<div class="metricas" style="margin-top:10px">${v.clave.map(([n, x, t]) => h`<div><b>${metrica(x, t)}</b><span>${n}</span></div>`)}</div><div style="margin-top:12px">${grafico}</div></div>
  ${v.votaciones.length ? h`<div class="sec-t"><h2>Votaciones</h2><span class="dim" style="font-size:12px">voto ponderado por compromiso</span></div>${v.votaciones.slice().reverse().map((x) => h`<div class="card"><div class="fila sep"><b style="font-size:14px">${x.pregunta}</b><span class="pill ${x.abierta ? 'amber' : ''}">${x.abierta ? 'cierra ' + rel(x.cierre) : 'cerrada'}</span></div>
    <div class="col g6" style="margin-top:10px">${x.opciones.map((o, i) => h`<button class="tramo ${x.miVoto === i ? 'sel' : ''}" style="text-align:left;padding:10px 12px" ${x.abierta && x.puedoVotar ? h`data-votar="${x.id}" data-op="${i}"` : 'disabled'}><div class="fila sep" style="font-size:13px"><span>${x.miVoto === i ? '✓ ' : ''}${o}</span><b>${pct(x.pesos[i], 0)}</b></div><div class="barra fina"><i style="width:${x.pesos[i] * 100}%"></i></div></button>`)}</div>
    <div class="dim" style="font-size:11px;margin-top:6px">Ha votado el ${pct(x.participacion, 0)} del capital${x.abierta && !x.puedoVotar ? ' · solo votan los socios' : ''}</div></div>`)}` : ''}
  <div class="card"><b>Riesgos</b><div class="col g4" style="margin-top:8px">${v.riesgos.map((r) => h`<div class="dim" style="font-size:12.5px">• ${r}</div>`)}</div><hr><b>Marco</b><div class="col g6" style="margin-top:8px">${v.marco.map(([t, e]) => h`<div style="font-size:12px">${t} ${ev(e)}</div>`)}</div></div>`);
  $('#interes')?.addEventListener('click', async () => { await api(`/space.med/plataforma-en-linea/api/labs/vehiculos/${id}/unirse`, { metodo: 'POST', cuerpo: {} }); toast('Apuntado: te avisaremos', 'ok'); vVehiculo(id, ctx); });
  $('#unirse')?.addEventListener('click', () => {
    const queda = (v.objetivo - v.captado) / 100;
    const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Unirme · ${v.modelo}</div><h2 style="text-align:center;font-size:20px">${v.nombre}</h2>
      <div class="importe"><input id="ci" inputmode="decimal" value="${Math.min(2000, Math.floor(queda))}"><span>€</span></div><div class="dim" style="text-align:center;font-size:12px">mínimo 500 € · quedan ${eur(queda * 100)}</div>
      <div class="aviso alto" style="margin-top:12px"><label><input type="checkbox" id="cb"> <span>Entiendo que space.med Labs está en <b>beta</b>: es un compromiso <b>no vinculante</b>, no se cobra nada y las cifras son proyecciones, no promesas.</span></label></div>
      <button class="btn med grande bloque" id="cok" style="margin-top:14px">Comprometerme</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
    $('#cok', H.el).onclick = async () => {
      try { await api(`/space.med/plataforma-en-linea/api/labs/vehiculos/${id}/unirse`, { metodo: 'POST', cuerpo: { importe: Number(String($('#ci', H.el).value).replace(/\./g, '').replace(',', '.')), consentimiento: $('#cb', H.el).checked ? ['beta'] : [] } }); H.cerrar(); toast('Compromiso anotado en el libro', 'ok'); vVehiculo(id, ctx); }
      catch (e) { toast(e.message, 'bad'); }
    };
  });
  $$('[data-votar]').forEach((b) => b.onclick = async () => { try { await api(`/space.med/plataforma-en-linea/api/labs/vehiculos/${id}/votar`, { metodo: 'POST', cuerpo: { votacion: b.dataset.votar, opcion: +b.dataset.op } }); toast('Voto registrado', 'ok'); vVehiculo(id, ctx); } catch (e) { toast(e.message, 'bad'); } });
}

async function vSecundario(ctx) {
  const [{ ofertas }, cartera] = await Promise.all([api('/space.med/plataforma-en-linea/api/labs/secundario'), api('/space.med/plataforma-en-linea/api/yo/cartera')]);
  const abiertas = ofertas.filter((o) => o.estado === 'abierta' && !o.mia), mias = ofertas.filter((o) => o.mia || o.comprador === ctx.S.yo.inversor);
  ctx.pinta(h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <div><div class="fila"><span class="beta">beta</span></div><h1 style="font-size:24px;margin-top:6px">Mercado secundario</h1><p class="muted" style="margin:4px 0 0;font-size:13.5px">Compra participaciones que otros inversores ofrecen, o vende las tuyas. La posición cambia de manos en el libro con toda su historia; el pago es simulado.</p></div>
  <div class="sec-t"><h2>Ofertas</h2></div>
  <div class="pila">${abiertas.length ? abiertas.map((o) => h`<div class="card" style="padding:14px"><div class="fila sep"><div><div class="eti" style="color:${tramoColor(o.color)}">${o.codigo} · ${num(o.retorno, 1)} %</div><b>${o.promoNombre}</b> <span class="dim">· ${o.tramoNombre}</span></div><div style="text-align:right"><b style="font-size:18px">${eur(o.precio)}</b><div class="${o.precioPct > 100 ? 'warn' : 'ok'}" style="font-size:11.5px">${num(o.precioPct, 1)} % del nominal</div></div></div>
    <div class="fila sep" style="font-size:12px;margin-top:8px"><span class="dim">${num(o.participaciones)} participaciones · nominal ${eur(o.nominal)}</span>${riesgo(o.riesgo)}</div><button class="btn sec bloque" style="margin-top:10px" data-comprar="${o.id}">Comprar</button></div>`) : h`<div class="card vacio">No hay ofertas abiertas</div>`}</div>
  <button class="btn med grande bloque" id="vender">${icon('enlace')} Vender participaciones</button>
  ${mias.length ? h`<div class="sec-t"><h2>Tus operaciones</h2></div><div class="pila">${mias.map((o) => h`<div class="item"><div class="sp"><div class="t1">${o.mia ? 'Vendes' : 'Compraste'} ${num(o.participaciones)} part. · ${o.promoNombre}</div><div class="t2">${o.tramoNombre} · ${eur(o.precio)} · ${o.estado}</div></div>${o.mia && o.estado === 'abierta' ? h`<button class="btn fant peq" data-retirar="${o.id}">Retirar</button>` : ''}</div>`)}</div>` : ''}`);
  $$('[data-comprar]').forEach((b) => b.onclick = async () => { if (!confirm('¿Comprar estas participaciones? (pago simulado)')) return; try { await api(`/space.med/plataforma-en-linea/api/labs/secundario/${b.dataset.comprar}/comprar`, { metodo: 'POST', cuerpo: {} }); toast('Compradas: ya están en tu cartera', 'ok'); await ctx.cargar(); vSecundario(ctx); } catch (e) { toast(e.message, 'bad'); } });
  $$('[data-retirar]').forEach((b) => b.onclick = async () => { await api(`/space.med/plataforma-en-linea/api/labs/secundario/${b.dataset.retirar}/retirar`, { metodo: 'POST', cuerpo: {} }); toast('Oferta retirada', 'ok'); vSecundario(ctx); });
  $('#vender').onclick = () => {
    const vivas = cartera.posiciones.filter((p) => p.estado === 'viva' && p.participaciones > 0);
    if (!vivas.length) return toast('No tienes posiciones vivas para vender', 'warn');
    const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Vender participaciones</div><h2 style="text-align:center;font-size:20px">Publicar oferta</h2>
      <label class="campo" style="margin-top:12px">Posición<select id="vp">${vivas.map((p) => h`<option value="${p.id}" data-n="${p.participaciones}">${p.promo.nombre} · ${p.tramo.codigo} · ${num(p.participaciones)} part. (${eur(p.importe)})</option>`)}</select></label>
      <div class="col" style="margin-top:12px" id="vs">${deslizador('participaciones', 'Participaciones', Math.min(10, vivas[0].participaciones), 1, vivas[0].participaciones, 1, '')}${deslizador('precioPct', 'Precio sobre nominal', 100, 80, 120, 0.5, '%')}</div>
      <div class="fila sep" style="margin-top:10px"><span class="dim">Recibirías</span><b id="vr"></b></div>
      <button class="btn med grande bloque" id="vok" style="margin-top:14px">Publicar</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
    const pos = () => vivas.find((p) => p.id === $('#vp', H.el).value);
    enlazarDeslizadores($('#vs', H.el), (x) => { const p = pos(); $('#vr', H.el).textContent = eur(Math.round((x.participaciones * (p.importe / p.participaciones) * x.precioPct) / 100)); });
    $('#vp', H.el).onchange = () => { const i = $('#vs input[data-p="participaciones"]', H.el); i.max = pos().participaciones; i.dispatchEvent(new Event('input', { bubbles: true })); };
    $('#vok', H.el).onclick = async () => { try { await api('/space.med/plataforma-en-linea/api/labs/secundario', { metodo: 'POST', cuerpo: { posicion: $('#vp', H.el).value, participaciones: +$('#vs input[data-p="participaciones"]', H.el).value, precioPct: +$('#vs input[data-p="precioPct"]', H.el).value } }); H.cerrar(); toast('Oferta publicada en el tablón', 'ok'); vSecundario(ctx); } catch (e) { toast(e.message, 'bad'); } };
  };
}

async function vHipotecaComprador(ctx) {
  const { promociones } = await api('/space.med/plataforma-en-linea/api/promociones');
  const venta = promociones.filter((p) => p.modelo === 'venta');
  let promo = venta.find((p) => p.id === 'HORTA') || venta[0];
  ctx.pinta(h`<a href="#/labs" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Labs</a>
  <div><div class="fila"><span class="beta">beta</span></div><h1 style="font-size:24px;margin-top:6px">Simula tu hipoteca</h1><p class="muted" style="margin:4px 0 0;font-size:13.5px">Con el precio real de una casa space.med. Es un pre-análisis orientativo: la concede una entidad registrada (Ley 5/2019).</p></div>
  <div class="card" id="hs"><label class="campo">Casa<select id="hp">${venta.map((p) => h`<option value="${p.id}" ${p.id === promo.id ? 'selected' : ''}>${p.nombre} · ${p.casa.dormitorios}D ${p.casa.banos}B · ${eurK(precioDe(p) * 100)}</option>`)}</select></label>
    <div class="col" style="margin-top:12px" id="hc"></div></div>
  <div class="card" id="hr"></div>`);
  const montar = () => {
    $('#hc').innerHTML = String(h`${deslizador('ahorro', 'Tus ahorros', Math.round(precioDe(promo) * 0.34 / 1000) * 1000, 0, 400000, 1000, '€')}${deslizador('ingresos', 'Ingresos netos del hogar', 3400, 1000, 12000, 100, '€/mes')}${deslizador('plazo', 'Plazo', 30, 10, 35, 1, 'años')}${deslizador('tipo', 'Tipo fijo', 3.45, 1.5, 6, 0.05, '%')}`);
    enlazarDeslizadores($('#hc'), (x) => {
      const r = simularHipoteca({ ...x, precio: precioDe(promo) });
      $('#hr').innerHTML = String(h`<div class="fila sep"><b>${r.apto ? 'Viable' : 'Revisar'}</b><span class="pill ${r.apto ? 'mint' : 'amber'}">${r.apto ? 'dentro de los criterios habituales' : 'fuera de criterio'}</span></div>
        <div class="cifra-g" style="margin-top:8px">${eur(r.cuota * 100)}<span class="dim" style="font-size:14px;font-weight:600"> /mes</span></div>
        <div class="metricas" style="margin-top:10px"><div><b>${eurK(r.principal * 100)}</b><span>préstamo</span></div><div><b>${num(r.ltv * 100, 0)} %</b><span>financiación</span></div><div><b>${num(r.dti * 100, 0)} %</b><span>de tus ingresos</span></div><div><b>${eurK(r.gastos * 100)}</b><span>gastos de compra</span></div><div><b>${eurK(r.totalIntereses * 100)}</b><span>intereses totales</span></div></div>
        ${r.motivos.map((m) => h`<div class="aviso" style="margin-top:8px">${icon('alerta', 's')} ${m}</div>`)}
        <div class="dim" style="font-size:11px;margin-top:10px">Gastos de obra nueva ≈ 11,5 % (IVA 10 % + AJD, según comunidad) ${ev('validar')} · límites: 80 % del precio y 35 % de los ingresos ${ev('concepto')}</div>`);
    });
  };
  montar();
  $('#hp').onchange = (e) => { promo = venta.find((p) => p.id === e.target.value); montar(); };
}
