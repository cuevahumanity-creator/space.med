// Ficha de datos fundamentales de la inversión (borrador), con la estructura de la «key investment information sheet» del
// Reglamento (UE) 2020/1503 (ECSP), art. 23 y anexo I, adaptada a una promoción CUEVA por tramos. Evidencia: concepto/validar.
import { h, esc, eur, eurK, num, fecha, ev } from '/space.med/plataforma-en-linea/comun/sm.js';
import { cascada, PRELACION } from '/space.med/plataforma-en-linea/comun/finanzas.mjs';
import { calculate } from '/space.med/plataforma-en-linea/comun/promocion-finanzas.mjs';

const qs = new URLSearchParams(location.search);
const canal = qs.get('canal') === 'consola' ? 'consola' : 'app';
const pedir = (r) => fetch(r, { headers: { 'X-SM-Canal': canal } }).then(async (x) => { const j = await x.json(); if (!x.ok) throw new Error(j.error || x.status); return j; });
document.getElementById('imprimir').onclick = () => print();

(async () => {
  const el = document.getElementById('ficha');
  try {
    const [p, m] = await Promise.all([pedir('/space.med/plataforma-en-linea/api/promociones/' + encodeURIComponent(qs.get('promo') || 'CALA')), pedir('/space.med/plataforma-en-linea/api/marco')]);
    document.title = `Ficha · ${p.nombre} · space.med`;
    if (p.real) { el.innerHTML = String(fichaReal(await pedir('/space.med/plataforma-en-linea/api/operaciones/' + encodeURIComponent(p.id)), m)); return; }
    const e = p.economia;
    const datos = { economia: Object.fromEntries(Object.entries(e).map(([k, c]) => [k, c.valor])), tramos: p.tramos.map((t) => ({ codigo: t.codigo, nombre: t.nombre, objetivo: t.objetivo / 100, retorno: t.retorno.valor, plazo: t.plazo })) };
    const esc3 = p.modelo === 'venta' ? [0, -10, -20, -30].map((v) => ({ v, c: cascada(datos, { precio: v }) })) : [];
    const orden = (c) => { const i = PRELACION.indexOf(c); return i < 0 ? '—' : i + 1; };
    el.innerHTML = String(h`
    <div class="cab"><img src="/space.med/plataforma-en-linea/marca/space-med-logo-claro.svg" alt="space.med"><span class="borr">BORRADOR · NO VERIFICADO</span></div>
    <h1>Ficha de datos fundamentales de la inversión</h1>
    <div style="color:#5a6f86;font-size:13px">${esc(p.nombre)} · ${esc(p.lugar)} · casa <span class="mono">${esc(p.genoma)}</span> · generada el ${fecha(new Date().toISOString())}</div>
    <div class="aviso-r"><b>Advertencia de riesgo.</b> Esta oferta no ha sido verificada ni aprobada por la CNMV ni por la Autoridad Europea de Valores y Mercados. La adecuación de su experiencia y conocimientos no se ha evaluado necesariamente antes de darle acceso a esta inversión. Invertir en este proyecto entraña riesgos, incluida la pérdida total o parcial del dinero invertido. Su inversión no está cubierta por el Fondo de Garantía de Depósitos ni por el Fondo de Garantía de Inversiones. Puede que no reciba ningún rendimiento y puede que no pueda vender su participación cuando quiera. Si es inversor no sofisticado, dispone de un periodo de reflexión de 4 días naturales para revocar su orden sin penalización.
      <div style="margin-top:6px;font-size:11px">Redacción de space.med basada en el Reglamento (UE) 2020/1503, arts. 21–23 ${ev('validar')}</div></div>

    <h2>Parte A · Promotor y plataforma</h2>
    <p><b>Plataforma:</b> space.med, sociedad de inversión del modelo CUEVA (forma jurídica a definir ${ev('concepto')}). <b>Diseño y producción:</b> modelo CUEVA (Galaxia EDRO, Manager, fábrica y montaje industrializado). La plataforma no garantiza los rendimientos.</p>

    <h2>Parte B · El proyecto</h2>
    <table><tr><th>Concepto</th><th>Valor</th><th>Fuente y evidencia</th></tr>
      <tr><td>Viviendas</td><td>${p.casas} casas EDRO de ${num(p.casa.m2, 1)} m², ${p.casa.dormitorios} dorm. y ${p.casa.banos} baños, ${p.casa.plantas} planta(s), clase energética ${p.casa.clase}</td><td>${esc(p.casa.fuente)} ${ev(p.casa.evidencia)}</td></tr>
      ${Object.entries(e).map(([k, c]) => h`<tr><td>${{ obra: 'Obra industrializada', suelo: 'Suelo', proyecto: 'Proyecto y licencias', ventas: 'Ventas previstas', comercial: 'Comercialización', costeTotal: 'Coste total', margen: 'Margen', rentaAnual: 'Renta anual', gastosOperacion: 'Gastos de operación' }[k] || k}</td><td class="n">${k === 'gastosOperacion' ? num(c.valor * 100, 0) + ' %' : eur(c.valor * 100)}</td><td>${esc(c.fuente)} ${ev(c.evidencia)}</td></tr>`)}
      <tr><td>Estado</td><td>Fase ${p.fase} · obra al ${num(p.progreso * 100, 0)} % · ${num(p.piezas)} piezas trazadas</td><td>Manager CUEVA (demostración) ${ev('simulado')}</td></tr></table>

    <h2>Parte C · La oferta por tramos</h2>
    <table><tr><th>Tramo</th><th>Fases</th><th>Tipo</th><th class="n">Objetivo</th><th class="n">Captado</th><th class="n">Retorno obj.</th><th class="n">Plazo</th><th class="n">Riesgo</th><th class="n">Prelación</th><th>Garantía</th></tr>
      ${p.tramos.map((t) => h`<tr><td><b>${t.codigo}</b> ${t.nombre}</td><td>${t.fases.join(' ')}</td><td>${t.tipo}</td><td class="n">${eurK(t.objetivo)}</td><td class="n">${num(t.pct * 100, 0)} %</td><td class="n">${num(t.retorno.valor, 1)} %</td><td class="n">${t.plazo} m</td><td class="n">${t.riesgo}/7</td><td class="n">${orden(t.codigo)}</td><td>${t.garantia}</td></tr>`)}</table>
    ${p.completa ? h`<p>También puede invertir en la <b>promoción completa</b>: su importe se reparte entre los tramos abiertos según lo que queda por captar (retorno objetivo medio ${num(p.completa.retorno, 2)} %, riesgo ${p.completa.riesgo}/7) ${ev('concepto')}.</p>` : ''}
    <p>Inversión mínima por tramo: 100 €. Participación: 50 € de nominal. Los retornos son objetivos, no garantizados ${ev('concepto')}.</p>

    <h2>Parte D · Cómo se libera su dinero</h2>
    <p>Lo que usted invierte queda <b>en custodia</b> y solo se libera al promotor por <b>hitos con evidencia</b>: las piezas de la promoción tienen identidad, tag UHF y pasaporte digital (DPP), y sus estados llegan del Manager y de las neuronas CUEVA. El sistema propone la liberación con la raíz de Merkle de las piezas que la demuestran y <b>una persona la aprueba</b>. Ninguna pieza se fabrica, se expide ni se monta si su tramo no llega al 60 % (puertas GO/NO-GO) ${ev('concepto')}.</p>
    <table><tr><th>Tramo</th><th>Hito</th><th class="n">% del tramo</th><th>Evidencia</th><th>Estado</th></tr>
      ${p.tramos.flatMap((t) => t.hitos.map((x) => h`<tr><td>${t.codigo}</td><td>${x.nombre}</td><td class="n">${x.pct} %</td><td>${x.cond.tipo === 'piezas' ? `${num(x.cond.fraccion * 100, 0)} % de piezas en «${x.cond.estado.toLowerCase().replace(/_/g, ' ')}» o después` : x.cond.que}</td><td>${x.estado}</td></tr>`))}</table>

    <h2>Parte E · Riesgos principales</h2>
    <ul><li><b>Riesgo de proyecto:</b> retrasos de obra, sobrecostes o licencias.</li><li><b>Riesgo de mercado:</b> ${p.modelo === 'venta' ? 'que las viviendas se vendan más baratas o más tarde de lo previsto' : 'vacío, morosidad o bajada de rentas'}.</li><li><b>Riesgo de liquidez:</b> puede no haber comprador para su participación antes del vencimiento (el mercado secundario de Labs está en beta).</li><li><b>Riesgo de impago:</b> el promotor puede no devolver el capital o los intereses.</li><li><b>Riesgo de plataforma:</b> en esta versión de demostración los pagos son simulados.</li></ul>
    ${esc3.length ? h`<p><b>Escenarios de estrés</b> (cascada de pagos en orden de prelación; cobertura de capital + intereses previstos) ${ev('concepto')}:</p>
    <table><tr><th>Tramo</th>${esc3.map((x) => h`<th class="n">Precio ${x.v === 0 ? 'previsto' : x.v + ' %'}</th>`)}<th class="n">Caída máx. sin perder capital</th></tr>
      ${esc3[0].c.filas.map((f, i) => h`<tr><td><b>${f.codigo}</b> ${f.nombre}</td>${esc3.map((x) => h`<td class="n">${num(x.c.filas[i].cobertura * 100, 0)} %</td>`)}<td class="n">${num(Math.max(0, -f.colchonPrecio), 0)} %</td></tr>`)}</table>` : ''}

    <h2>Parte F · Sus derechos</h2>
    <ul><li>Periodo de reflexión de <b>4 días naturales</b> para inversores no sofisticados, sin penalización ni explicación (ECSP art. 22) ${ev('validar')}.</li><li>Prueba de conocimientos y simulación de capacidad de pérdida antes de invertir (ECSP art. 21) ${ev('validar')}.</li><li>Comprobante verificable de cada orden: asiento firmado con Ed25519 y prueba de inclusión en un sello de Merkle, comprobable en su propio dispositivo.</li><li>Información periódica de hitos, liberaciones y rentas en la app; avisos en tiempo real.</li><li>Reclamaciones: canal de atención de la plataforma (a definir) ${ev('concepto')}.</li></ul>

    <h2>Parte G · Costes</h2>
    <p>En esta versión de demostración no se aplican comisiones al inversor ${ev('concepto')}. Gastos de terceros (notaría, registro, impuestos) según el tramo y la jurisdicción.</p>
    <p style="margin-top:30px;font-size:11px;color:#7a8ca2">Documento generado automáticamente por space.med a partir de los datos de la plataforma. Cada cifra lleva su fuente y su nivel de evidencia (documentado · validar · simulado · concepto). Borrador para diseño de producto: no constituye oferta ni asesoramiento. Clave del libro ${esc(m.clave.huella)}.</p>`);
  } catch (err) { el.innerHTML = String(h`<p>No se pudo generar la ficha: ${err.message}. Abre primero la app o la consola para iniciar sesión.</p>`); }
})();

// —— ficha de una operación REAL (programa OADAC Mallorca): todo sale del dossier y de su motor portado ——
function fichaReal(o, m) {
  const E = (v) => eur(Math.round(v * 100));
  const ventas = [o.parametros.sale - 50000, o.parametros.sale, o.parametros.sale + 50000], costes = [o.parametros.costSqm - 150, o.parametros.costSqm, o.parametros.costSqm + 150];
  return h`
  <div class="cab"><img src="/space.med/plataforma-en-linea/marca/space-med-logo-claro.svg" alt="space.med"><span class="borr">BORRADOR · CAPTACIÓN NO ABIERTA</span></div>
  <h1>Ficha de datos fundamentales · ${esc(o.nombre)}</h1>
  <div style="color:#5a6f86;font-size:13px">${esc(o.lugar)} · programa ${esc(o.programa.nombre)} · dossier ${esc(o.programa.revision)} (${esc(o.programa.fecha)}) · huella ${esc(o.programa.huella.valor.slice(0, 16))}…</div>
  <div class="aviso-r"><b>Operación en estudio.</b> ${esc(o.programa.aviso)} No se ofrece la suscripción de ningún instrumento: esta ficha es un borrador para preparar la documentación de inversión. Invertir en una promoción entraña riesgos, incluida la pérdida total del capital; no hay garantía de capital ni de rendimiento.</div>
  <h2>Parte A · Estructura</h2>
  <table><tr><th>Nivel</th><th>Función</th></tr>${o.programa.estructura.map(([t, d]) => h`<tr><td><b>${t}</b></td><td>${d}</td></tr>`)}</table>
  <h2>Parte B · El proyecto</h2>
  <p>${esc(o.lema)} ${o.producto.descripcion} ${o.producto.sistema}. ${o.casas} ${o.casas === 1 ? 'vivienda' : 'viviendas'} de ${num(o.area)} m², venta objetivo ${E(o.venta)} por vivienda sin IVA (${E(o.venta * 1.1)} con IVA del 10 %).</p>
  <table><tr><th>Código</th><th>Partida</th><th class="n">Importe</th><th>Regla</th></tr>
    ${[...o.presupuesto.A, ...o.presupuesto.B].map((f) => h`<tr><td>${f.codigo}</td><td>${f.concepto}</td><td class="n">${E(f.importe)}</td><td>${f.regla}</td></tr>`)}
    <tr><td></td><td><b>Coste completo</b></td><td class="n"><b>${E(o.coste)}</b></td><td></td></tr><tr><td></td><td><b>Beneficio antes de IS</b></td><td class="n"><b>${E(o.beneficio)}</b></td><td>${num(o.margen, 2)} % sobre ventas · de la promotora, no del socio</td></tr></table>
  <h2>Parte C · Necesidad de capital y traslado a tramos</h2>
  <table><tr><th>Tramo</th><th class="n">Importe</th><th class="n">Tipo / lectura</th><th class="n">Plazo</th><th class="n">Prelación</th><th>Garantía</th></tr>
    ${o.tramos.map((t) => h`<tr><td><b>${t.codigo}</b> ${t.nombre}<br><span style="color:#5a6f86">${t.tipo}</span></td><td class="n">${E(t.objetivo / 100)}</td><td class="n">${num(t.retorno.valor, 2)} % ${ev(t.retorno.evidencia)}</td><td class="n">${t.plazo} m</td><td class="n">${t.prelacion}</td><td>${t.garantia}</td></tr>`)}</table>
  <p>Deuda máxima simulada ${E(o.deudaMax)} (intereses capitalizados al ${num(o.parametros.rate, 2)} %). Financiación no comprometida.</p>
  <h2>Parte D · Liberación por evidencia</h2>
  <table><tr><th>Tramo</th><th>Mes</th><th>Hito</th><th class="n">%</th></tr>${o.tramos.flatMap((t) => t.hitos.map((x) => h`<tr><td>${t.codigo}</td><td>${x.mes}</td><td>${x.nombre}</td><td class="n">${num(x.pct, 1)} %</td></tr>`))}</table>
  <h2>Parte E · Riesgos y sensibilidad</h2>
  <p><b>Beneficio antes de IS</b> según venta por vivienda (columnas) y construcción por m² (filas), con el motor del dossier:</p>
  <table><tr><th>Coste/m²</th>${ventas.map((v) => h`<th class="n">${E(v)}</th>`)}</tr>${costes.map((c) => h`<tr><td>${E(c)}</td>${ventas.map((v) => { const r = calculate({ ...o.parametros, sale: v, costSqm: c }); return h`<td class="n">${E(r.profit)} (${num(r.margin, 1)} %)</td>`; })}</tr>`)}</table>
  <table><tr><th>Venta en el mes</th><th class="n">Interés simulado</th><th class="n">Reserva</th><th class="n">Beneficio antes de IS</th></tr>${[0, 3, 6, 12].map((d) => { const r = calculate({ ...o.parametros, delay: d }); return h`<tr><td>M${r.months}</td><td class="n">${E(r.interest)}</td><td class="n">${E(r.interestReserve)}</td><td class="n">${E(r.profit)}</td></tr>`; })}</table>
  <p>Venta de equilibrio por vivienda: <b>${E(o.equilibrio)}</b> (caída máxima del precio sin pérdida para la promotora: ${num(o.colchon * 100, 1)} %).</p>
  <ul>${o.expediente.hallazgos.filter((x) => x.severidad !== 'baja').map((x) => h`<li><b>${x.titulo}.</b> ${x.detalle}</li>`)}</ul>
  <h2>Parte F · Derechos y siguiente paso</h2>
  <p>Hoy solo puede registrarse una <b>indicación de interés no vinculante</b>, sin solicitud ni recepción de fondos. Cuando exista documentación de inversión (vehículo, pacto, instrumento, ticket, reparto) y el encaje regulatorio de la captación esté resuelto, esta ficha se completará con los derechos de información, reflexión y salida que correspondan.</p>
  <p style="margin-top:30px;font-size:11px;color:#7a8ca2">Generada por space.med desde el dossier ${esc(o.programa.archivo)} (${esc(o.programa.revision)}). Motor económico del dossier portado sin cambios. Clave del libro ${esc(m.clave.huella)}.</p>`;
}
