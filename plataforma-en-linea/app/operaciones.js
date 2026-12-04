// App del inversor · operaciones REALES (programa OADAC Mallorca, dossier R04). Captación no abierta: solo interés no vinculante.
import { api, h, $, $$, eur, eurK, pct, num, fecha, rel, icon, toast, ev, riesgo, tramoColor } from '/space.med/plataforma-en-linea/comun/sm.js';
import { lineas, deslizador, enlazarDeslizadores } from '/space.med/plataforma-en-linea/comun/visual.js';
import { calculate, lecturaCapital } from '/space.med/plataforma-en-linea/comun/promocion-finanzas.mjs';
import { firmarMensaje } from '/space.med/plataforma-en-linea/comun/cripto/eth.mjs';

const E = (v) => eur(Math.round(v * 100));
const K = (v) => eurK(Math.round(v * 100));

/** sección «Operaciones reales» para Inicio y Explorar */
export async function seccionReales() {
  try {
    const { programa: P, operaciones: ops } = await api('/space.med/plataforma-en-linea/api/operaciones');
    return h`<div class="sec-t"><h2>Operaciones reales</h2><span class="pill mint"><span class="pt"></span>en estudio</span></div>
      <div class="pila">${ops.map(tarjetaReal)}</div>`;
  } catch { return ''; }
}
export const tarjetaReal = (o) => h`<div class="card pcard" data-ir="#/op/${o.id}" style="padding:0;overflow:hidden">
  <div class="op-foto ${o.origen === 'laboratorio' ? 'plano' : ''}" style="margin:0;border-radius:0;height:190px;background-image:url(${o.imagenes.portada})">${o.origen === 'laboratorio' ? h`<span class="pill violet">laboratorio · cifras simuladas</span>` : h`<span class="pill mint"><span class="pt"></span>real · en estudio</span>`}</div>
  <div style="padding:14px;display:grid;gap:8px"><div class="fila sep"><h3>${o.nombre}</h3><span class="dim" style="font-size:12px">${o.revision}</span></div>
  <div class="dim" style="font-size:12.5px;margin-top:-6px">${o.lugar} · ${o.casas} × ${o.tipologia || 'Natura'} de ${num(o.area)} m²</div>
  <div class="fila sep" style="font-size:12.5px"><span>Venta <b>${K(o.venta)}</b>/ud.</span><span>Beneficio est. <b>${K(o.beneficio)}</b></span></div>
  <div class="dim" style="font-size:11.5px">Captación no abierta · puedes indicar interés sin compromiso${o.interes.mio ? ` · tu interés: ${eur(o.interes.mio)}` : ''}</div></div></div>`;

export async function vOp(id, ctx) {
  const o = await api('/space.med/plataforma-en-linea/api/operaciones/' + id);
  const ex = o.expediente;
  const mios = o.intereses.filter((i) => i.estado === 'registrado');
  ctx.pinta(h`<a href="#/explorar" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Explorar</a>
  <div class="op-heroe ${o.origen === 'laboratorio' ? 'plano' : ''}" style="background-image:linear-gradient(180deg,transparent 45%,rgba(4,13,24,.92)),url(${o.imagenes.portada})"><div class="fila wrap">${o.origen === 'laboratorio' ? h`<span class="pill violet">laboratorio de IAs · cifras simuladas</span>` : h`<span class="pill mint"><span class="pt"></span>operación real</span>`}<span class="pill">en estudio</span></div>
    <div><h1 style="font-size:30px;color:#fff">${o.nombre}</h1><div style="color:rgba(255,255,255,.85);font-size:13px">${o.lugar} · programa ${o.programa.nombre} · dossier ${o.revision}</div></div></div>
  <p style="margin:0;font-size:14px">${o.lema}</p>
  <div class="kv"><div><b>${o.casas}</b><span>${o.casas === 1 ? 'vivienda' : 'viviendas'}</span></div><div><b>${num(o.area)} m²</b><span>por vivienda</span></div><div><b>${K(o.venta)}</b><span>venta/ud. sin IVA</span></div><div><b>${K(o.beneficio)}</b><span>beneficio est.</span></div><div><b>${num(o.margen, 1)} %</b><span>margen</span></div><div><b>${o.meses} m</b><span>horizonte</span></div></div>
  <div class="aviso alto"><div class="fila">${icon('candado')}<b>Captación no abierta</b></div><div>Esta operación está en estudio: no hay capital captado, financiación concedida, permisos ni acuerdos firmados. Puedes <b>indicar tu interés sin compromiso</b>; no se solicitan ni se reciben fondos.</div>
    ${mios.length ? h`<div class="fila wrap" style="gap:6px">${mios.map((i) => h`<span class="pill acc">${i.tramo.split('-').pop()} · ${eur(i.importe)} <a href="#" data-retirar-int="${i.id}" style="margin-left:4px">${icon('x', 's')}</a></span>`)}</div>` : ''}
    <button class="btn fant bloque" id="interes">${icon('mas', 's')} Indicar interés (no vinculante)</button></div>
  <div class="card" style="border-color:rgba(0,174,234,.4)"><div class="fila sep"><b>Puente de fondos</b><span class="beta">beta</span></div><div class="dim" style="font-size:12.5px;margin:6px 0 10px">Comprométete con la sociedad del proyecto: garantizas tu compromiso y transfieres directamente a su cuenta cuando se cumple cada hito. space.med no recibe tu dinero. En beta el dinero es simulado.</div><button class="btn med grande bloque" id="comprometer">${icon('llave')} Comprometer inversión</button><div id="misComp" style="margin-top:10px"></div></div>

  <div class="sec-t"><h2>Cómo invertirías</h2></div>
  <div class="card"><div class="col g6" style="font-size:12.5px">${o.programa.estructura.map(([t, d], i) => h`<div class="fila"><span class="pill ${i === 1 ? 'acc' : ''}" style="min-width:22px;justify-content:center">${i + 1}</span><div><b>${t}</b><div class="dim">${d}</div></div></div>`)}</div>
    <div class="aviso" style="margin-top:10px">${icon('chispa', 's')} La promotora OADAC no se queda beneficio: todo es para los inversores, menos lo que cobra space.med por sus comisiones y servicios (marketing, registros, constitución, contabilidad, asesoría), directamente o a través de sociedades del grupo.</div><div class="dim" style="font-size:11.5px;margin-top:6px">Importes, retorno preferente e instrumento: por formalizar en el pacto de socios.</div></div>
  <div class="pila">${o.tramos.map((t) => h`<div class="tramo" style="cursor:default"><div class="fila sep"><div><div class="eti" style="color:${tramoColor(t.color)}">${t.codigo} · prelación ${t.prelacion}</div><b>${t.nombre}</b></div><div style="text-align:right"><div class="ret">${K(t.objetivo / 100)}</div><div class="dim" style="font-size:11px">${t.plazo} meses</div></div></div>
    <div class="dim" style="font-size:12.5px">${t.tipo}</div><div class="fila sep" style="font-size:12px"><span>${num(t.retorno.valor, 2)} % ${ev(t.retorno.evidencia, t.retorno.fuente)}</span>${riesgo(t.riesgo)}</div>
    <details class="op-det"><summary><span class="dim" style="font-size:12px">Liberación por evidencia · ${t.hitos.length} hitos</span>${icon('abajo', 's')}</summary>${t.hitos.map((x) => h`<div class="fila" style="font-size:12px;padding:3px 0"><span class="mono dim" style="width:58px">${x.mes}</span><span class="sp">${x.nombre}</span><b>${num(x.pct, 1)} %</b></div>`)}</details></div>`)}</div>

  <div class="card" id="simOpApp"><div class="fila sep"><b>¿Y si…?</b><span class="dim" style="font-size:11px">motor del dossier</span></div>
    <div class="col" style="margin-top:10px">${deslizador('sale', 'Venta por vivienda', o.parametros.sale, Math.min(600000, Math.round(o.parametros.sale * 0.6 / 10000) * 10000), Math.max(1500000, Math.round(o.parametros.sale * 1.4 / 10000) * 10000), 10000, '€')}${deslizador('costSqm', 'Construcción', o.parametros.costSqm, Math.min(1500, Math.round(o.parametros.costSqm * 0.7 / 50) * 50), Math.max(2800, Math.round(o.parametros.costSqm * 1.4 / 50) * 50), 50, '€/m²')}${deslizador('delay', 'Retraso de venta', 0, 0, 12, 1, 'meses')}</div>
    <div class="metricas" id="simOpOut" style="margin-top:12px"></div><div id="simOpDeuda" style="margin-top:8px"></div></div>

  <div class="card"><b>Presupuesto del dossier</b><div class="dim" style="font-size:12px;margin:4px 0 8px">A · suelo, obra y legalización ${E(o.presupuesto.totalA)} · B · reservas y gestión ${E(o.presupuesto.totalB)}</div>
    <details class="op-det"><summary><span>Ver las ${o.presupuesto.A.length + o.presupuesto.B.length} partidas</span>${icon('abajo', 's')}</summary>${[...o.presupuesto.A, ...o.presupuesto.B].map((f) => h`<div class="fila top" style="font-size:12px;padding:5px 0;border-bottom:1px dashed var(--line)"><span class="mono dim" style="width:34px">${f.codigo}</span><div class="sp"><b>${f.concepto}</b><div class="dim" style="font-size:11px">${f.regla}</div></div><b class="num">${E(f.importe)}</b></div>`)}</details>
    <div class="op-resultado" style="margin-top:10px"><div><b>Beneficio antes de IS</b><div class="dim" style="font-size:11.5px">de la promotora, no del socio</div></div><span style="font-size:22px">${E(o.beneficio)}</span></div></div>

  <div class="card"><div class="fila sep"><b>Expediente CUEVA</b><span class="dim" style="font-size:12px">${ex.avance.aprobados}/${ex.avance.items} aprobados</span></div>
    ${ex.hitos.map((hh) => { const n = hh.items.length, a = hh.items.filter((i) => i.estado === 'aprobado').length; return h`<div style="padding:6px 0"><div class="fila sep" style="font-size:12.5px"><span>${hh.id} · ${hh.nombre}</span><span class="dim">${a}/${n}</span></div><div class="barra fina" style="margin-top:4px"><i style="width:${(a / n) * 100}%;background:var(--mint)"></i></div></div>`; })}
    <details class="op-det" style="margin-top:6px"><summary><span>${ex.avance.hallazgosAbiertos} hallazgos abiertos · ${ex.avance.altos} de severidad alta</span>${icon('abajo', 's')}</summary>${ex.hallazgos.map((x) => h`<div style="font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--line)"><span class="pill ${{ alta: 'red', media: 'amber', baja: 'acc' }[x.severidad]}">${x.severidad}</span> <b>${x.titulo}</b> <span class="dim">· ${x.estado}</span><div class="dim" style="font-size:12px">${x.detalle}</div></div>`)}</details>
    <div class="dim" style="font-size:11px;margin-top:6px">Transparencia CUEVA: lo pendiente se ve igual que lo resuelto. Cada paso queda en el libro.</div></div>

  <div class="card" style="padding:0;overflow:hidden"><img src="${o.imagenes.materiales}" alt="${o.origen === 'laboratorio' ? 'Planta del modelo' : 'Selección de materiales'}" style="width:100%;display:block${o.origen === 'laboratorio' ? ';background:#fff' : ''}"><div style="padding:14px"><b>${o.origen === 'laboratorio' ? 'El modelo · ' + o.producto.nombre : 'Materia, luz y confort'}</b><div class="dim" style="font-size:12.5px;margin-top:4px">${o.producto.descripcion}</div>
    ${o.calidades.map((c) => h`<details class="op-det"><summary><b>${c.title}</b><span class="pill">${c.tag}</span></summary><p class="muted">${c.intro}</p><ul>${c.specs.map((s) => h`<li>${s}</li>`)}</ul></details>`)}</div></div>

  <div class="card"><b>Condiciones</b>${[...o.condiciones.inversion, ...o.condiciones.obra].map((c) => h`<details class="op-det"><summary><b style="font-size:13px">${c.title}</b></summary>${c.body.map((p) => h`<p class="muted">${p}</p>`)}<div class="aviso-op">${c.note}</div></details>`)}</div>
  ${o.imagenes.ortofoto ? h`<div class="card" style="padding:0;overflow:hidden"><img src="${o.imagenes.ortofoto}" alt="Ortofoto del entorno de la parcela" style="width:100%;display:block"><div class="dim" style="font-size:11px;padding:10px 14px">Entorno de la parcela de estudio (600 m²) · PNOA · IGN · ref. ${o.refCatastral}. No representa una segregación autorizada.</div></div>` : ''}
  <a class="item" href="/space.med/plataforma-en-linea/ficha/?promo=${o.id}&canal=app" target="_blank"><div class="icn" style="background:var(--s3)">${icon('doc')}</div><div class="sp"><div class="t1">Ficha de datos fundamentales</div><div class="t2">Borrador con riesgos, tramos y sensibilidad</div></div>${icon('der')}</a>
  <div class="dim" style="font-size:11px;text-align:center">${o.programa.aviso} Dossier ${o.programa.revision} · sha256 ${o.programa.huella.valor.slice(0, 12)}…</div>`);

  enlazarDeslizadores($('#simOpApp'), (v) => {
    const r = calculate({ ...o.parametros, ...v }), l = lecturaCapital(r, 25);
    $('#simOpOut').innerHTML = String(h`<div><b class="${r.profit < 0 ? 'bad' : ''}">${K(r.profit)}</b><span>beneficio</span></div><div><b>${num(r.margin, 1)} %</b><span>margen</span></div><div><b>${K(r.peakDebt)}</b><span>deuda máx.</span></div><div><b>${num(l.anual * 100, 1)} %</b><span>tras IS/capital anual</span></div>`);
    $('#simOpDeuda').innerHTML = String(lineas([{ n: 'deuda', c: 'var(--acc)', v: r.monthly.map((m) => m.debt) }], { alto: 120 }));
  });
  $('#interes').onclick = () => {
    const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Indicación de interés · no vinculante</div><h2 style="text-align:center;font-size:20px">${o.nombre}</h2>
      <div class="chips" style="justify-content:center;margin-top:10px" id="itr">${o.tramos.map((t, i) => h`<span class="chip ${t.codigo === 'CAP' ? 'on' : ''}" data-t="${t.codigo}">${t.codigo} · ${t.nombre}</span>`)}</div>
      <div class="importe"><input id="ii" inputmode="decimal" value="25000"><span>€</span></div><div class="dim" style="text-align:center;font-size:12px">mínimo 1.000 € · solo informativo</div>
      <label class="campo" style="margin-top:12px">Comentario (opcional)<input id="in" maxlength="300" placeholder="Plazo, preferencias, preguntas…"></label>
      <div class="aviso alto" style="margin-top:12px"><label><input type="checkbox" id="ic"> <span>Entiendo que es una <b>indicación no vinculante</b>: la captación no está abierta, no se solicitan ni se reciben fondos y no genera derechos. space.med me contactará cuando exista documentación de inversión.</span></label></div>
      <button class="btn med grande bloque" id="iok" style="margin-top:14px">Registrar interés</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
    let tr = 'CAP';
    $('#itr', H.el).onclick = (e) => { const c = e.target.closest('[data-t]'); if (!c) return; tr = c.dataset.t; $$('#itr .chip', H.el).forEach((x) => x.classList.toggle('on', x === c)); };
    $('#iok', H.el).onclick = async () => {
      try { await api(`/space.med/plataforma-en-linea/api/operaciones/${id}/interes`, { metodo: 'POST', cuerpo: { tramo: tr, importe: Number(String($('#ii', H.el).value).replace(/\./g, '').replace(',', '.')), nota: $('#in', H.el).value, consentimiento: $('#ic', H.el).checked ? ['no-vinculante'] : [] } }); H.cerrar(); toast('Interés registrado en el libro (no vinculante)', 'ok'); vOp(id, ctx); }
      catch (e) { toast(e.message, 'bad'); if (e.datos?.accion === 'test') location.hash = '#/test'; }
    };
  };
  cargarCompromisos(id, ctx);
  $('#comprometer').onclick = () => hojaComprometer(o, ctx);
  $$('[data-retirar-int]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); await api(`/space.med/plataforma-en-linea/api/yo/intereses/${a.dataset.retirarInt}/retirar`, { metodo: 'POST', cuerpo: {} }); toast('Indicación retirada', 'ok'); vOp(id, ctx); });
}

// ———————————————————————————— Puente de fondos (beta) ————————————————————————————
const claveLocal = (ctx) => 'sm-billetera-dev-' + ctx.S.yo.inversor;
const billeteraLocal = (ctx) => { try { return JSON.parse(localStorage.getItem(claveLocal(ctx)) || 'null'); } catch { return null; } };
async function cargarCompromisos(id, ctx) {
  const el = $('#misComp'); if (!el) return;
  const pz = await api(`/space.med/plataforma-en-linea/api/operaciones/${id}/puente`);
  const pend = pz.llamadas.flatMap((l) => l.partes.filter((p) => p.estado === 'pendiente').map((p) => ({ l, p })));
  el.innerHTML = String(h`${pz.compromisos.map((c) => h`<div class="prop" style="margin-bottom:8px"><div class="fila sep"><b>${c.id} · ${eur(c.importe)}</b><span class="pill ${{ firmado: 'amber', garantizado: 'mint', incumplido: 'red' }[c.estado] || ''}">${c.estado}</span></div>
      <div class="dim" style="font-size:12px">${(c.reparto || []).map((x) => ({ CAP: 'capital', OBR: 'préstamo 6 %' }[x.codigo] + ' ' + eurK(x.importe))).join(' + ')} · garantía ${{ senal: 'señal', total: 'desembolso total', aval: 'aval' }[c.garantia.tipo]} (${c.garantia.estado}) · desembolsado ${eur(c.desembolsado)}</div>
      ${c.estado === 'firmado' && c.instruccion?.tipo === 'transferencia' ? h`<div class="instr"><div class="eti">Transfiere la garantía a la sociedad</div><div><span>Beneficiario</span><b>${c.instruccion.beneficiario}</b></div><div><span>IBAN</span><b class="mono">${c.instruccion.iban}</b></div><div><span>Importe</span><b>${eur(c.instruccion.importe)}</b></div><div><span>Referencia</span><b class="mono">${c.instruccion.referencia}</b></div>${c.garantia.estado === 'pendiente' ? h`<button class="btn sec peq" data-yaGar="${c.id}">Ya he transferido</button>` : h`<span class="pill acc">pendiente de conciliar</span>`}</div>` : ''}</div>`)}
    ${pend.map(({ l, p }) => h`<div class="aviso alto"><div class="fila sep"><b>Llamada de capital ${l.id}</b><span class="dim" style="font-size:11.5px">vence ${fecha(l.vence)}</span></div><div style="font-size:12.5px">${l.nombre} · ${l.tramo}</div><div class="instr"><div><span>Importe</span><b>${eur(p.aPagar)}</b></div><div><span>Señal aplicada</span><b>${eur(p.senalAplicada)}</b></div><div><span>Referencia</span><b class="mono">${p.referencia}</b></div><div><span>IBAN de la sociedad</span><b class="mono">${pz.cuentas.sociedad.iban}</b></div></div><button class="btn med peq bloque" data-yaPago="${l.id}">He transferido a la sociedad</button></div>`)}`);
  $$('[data-yaGar]', el).forEach((b) => b.onclick = async () => { await api(`/space.med/plataforma-en-linea/api/compromisos/${b.dataset.yagar}/garantia`, { metodo: 'POST', cuerpo: { referencia: 'declarada en la app' } }); toast('Avisado: la sociedad conciliará la transferencia', 'ok'); cargarCompromisos(id, ctx); });
  $$('[data-yaPago]', el).forEach((b) => b.onclick = async () => { await api(`/space.med/plataforma-en-linea/api/llamadas/${b.dataset.yapago}/declarar`, { metodo: 'POST', cuerpo: { referencia: 'declarada en la app' } }); toast('Avisado: pendiente de conciliar con el banco', 'ok'); cargarCompromisos(id, ctx); });
}
function hojaComprometer(o, ctx) {
  const st = { tramo: 'COMPLETA', garantia: 'senal' };
  const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Compromiso de aportación · beta</div><h2 style="text-align:center;font-size:20px">${o.nombre}</h2>
    <div class="chips" style="justify-content:center;margin-top:10px" id="ctr">${[['COMPLETA', 'Operación completa'], ['CAP', 'Capital del proyecto'], ['OBR', 'Préstamo de obra 6 %']].map(([k, n]) => h`<span class="chip ${k === 'COMPLETA' ? 'on' : ''}" data-t="${k}">${n}</span>`)}</div>
    <div class="importe"><input id="ci" inputmode="decimal" value="25000"><span>€</span></div><div class="dim" style="text-align:center;font-size:12px">mínimo 10.000 €</div>
    <div class="eti" style="margin:12px 2px 6px">Cómo garantizas tu compromiso</div>
    <div class="metodos" id="cga"><div class="metodo sel" data-g="senal">${icon('candado')}<div><b>Señal del 10 %</b><div class="dim" style="font-size:11.5px">La ingresas ahora en la cuenta de la sociedad; se descuenta de las llamadas</div></div></div>
      <div class="metodo" data-g="total">${icon('billetera')}<div><b>Desembolso total en garantía</b><div class="dim" style="font-size:11.5px">Todo en la cuenta de la sociedad, liberado por hitos</div></div></div>
      <div class="metodo" data-g="aval">${icon('escudo')}<div><b>Aval bancario o caución</b><div class="dim" style="font-size:11.5px">Para compromisos desde 100.000 €</div></div></div></div>
    <button class="btn med grande bloque" id="cprep" style="margin-top:14px">Preparar el compromiso</button><button class="btn fant bloque" style="margin-top:8px" data-cerrar>Cancelar</button>`));
  $('#ctr', H.el).onclick = (e) => { const x = e.target.closest('[data-t]'); if (!x) return; st.tramo = x.dataset.t; $$('#ctr .chip', H.el).forEach((y) => y.classList.toggle('on', y === x)); };
  $('#cga', H.el).onclick = (e) => { const x = e.target.closest('[data-g]'); if (!x) return; st.garantia = x.dataset.g; $$('#cga .metodo', H.el).forEach((y) => y.classList.toggle('sel', y === x)); };
  $('#cprep', H.el).onclick = async () => {
    try {
      const c = await api(`/space.med/plataforma-en-linea/api/operaciones/${o.id}/compromisos`, { metodo: 'POST', cuerpo: { importe: Number(String($('#ci', H.el).value).replace(/\./g, '').replace(',', '.')), garantia: st.garantia, tramo: st.tramo } });
      H.cerrar(); hojaFirmarCompromiso(o, c, ctx);
    } catch (e) { toast(e.message, 'bad'); if (e.datos?.accion === 'test') location.hash = '#/test'; }
  };
}
function hojaFirmarCompromiso(o, c, ctx) {
  const local = billeteraLocal(ctx);
  const verif = ctx.S.perfil.billeteras.filter((b) => b.verificada);
  const puedeLocal = local && verif.some((b) => b.direccion.toLowerCase() === local.direccion.toLowerCase());
  const H = ctx.hoja(String(h`<div class="eti" style="text-align:center">Revisa y firma</div><h2 style="text-align:center;font-size:22px">${eur(c.importe)}</h2>
    <div class="dim" style="text-align:center;font-size:12.5px">${c.reparto.map((x) => ({ CAP: 'capital del proyecto', OBR: 'préstamo de obra al 6 %' }[x.codigo] + ' ' + eur(x.importe))).join(' · ')}</div>
    <div class="eti" style="margin:14px 2px 6px">Calendario de llamadas</div><div class="col g4">${c.llamadas.map((l) => h`<div class="fila" style="font-size:12px"><span class="pill">${l.tramo}</span><span class="mono dim" style="width:58px">${l.mes}</span><span class="sp">${l.hito}</span><b class="num">${eur(l.importe)}</b></div>`)}</div>
    <div class="eti" style="margin:14px 2px 6px">Documento</div><div class="mensaje">${c.documento.texto}</div>
    <div class="aviso alto" style="margin-top:12px"><label><input type="checkbox" id="k1"> <span>Me comprometo a atender las llamadas de capital en plazo; si no, se ejecuta la garantía según el pacto de socios.</span></label><label><input type="checkbox" id="k2"> <span>Entiendo que puedo perder todo o parte de lo aportado y que en beta no hay efectos jurídicos ni dinero real.</span></label></div>
    <div class="col" style="margin-top:12px">${puedeLocal ? h`<button class="btn med grande bloque" data-f="local">${icon('llave')} Firmar con la billetera del dispositivo</button>` : ''}${window.ethereum && verif.length ? h`<button class="btn sec bloque" data-f="inyectada">${icon('llave')} Firmar con mi billetera</button>` : ''}<button class="btn ${puedeLocal ? 'fant' : 'med grande'} bloque" data-f="sesion">Firmar con mi sesión</button><button class="btn fant bloque" data-cerrar>Cancelar</button></div>`));
  H.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    const consentimiento = [...($('#k1', H.el).checked ? ['compromiso'] : []), ...($('#k2', H.el).checked ? ['riesgo'] : [])];
    try {
      let cuerpo = { consentimiento };
      if (b.dataset.f === 'local') cuerpo = { ...cuerpo, direccion: local.direccion, firma: firmarMensaje(c.documento.texto, local.clave) };
      if (b.dataset.f === 'inyectada') { const [dir] = await window.ethereum.request({ method: 'eth_requestAccounts' }); const hx = '0x' + Array.from(new TextEncoder().encode(c.documento.texto), (x) => x.toString(16).padStart(2, '0')).join(''); cuerpo = { ...cuerpo, direccion: dir, firma: await window.ethereum.request({ method: 'personal_sign', params: [hx, dir] }) }; }
      await api(`/space.med/plataforma-en-linea/api/compromisos/${c.id}/firmar`, { metodo: 'POST', cuerpo });
      H.cerrar(); toast('Compromiso firmado y anotado en el libro. Ahora transfiere la garantía a la sociedad.', 'ok', 6500); vOp(o.id, ctx);
    } catch (err) { toast(err.message, 'bad'); }
  });
}
