// space.med · consola · «Aprobados por los agentes»: la galería de proyectos que el laboratorio de IAs ha aprobado (comité y
// consejo de expertos), con parcela de Catastro, casa del generador y economía del motor del dossier. Ordenar por beneficio,
// rentabilidad, riesgo, cola de pérdidas, colchón de precio o margen; filtrar por veredicto, ámbito o zona. Las cifras son la
// ESTIMACIÓN Monte Carlo del laboratorio (se dice en cada tarjeta); la parcela es real cuando viene de Catastro.
import { api, h, icon, pct, num, toast, ev } from '/space.med/plataforma-en-linea/comun/sm.js';

const eur = (x) => (x == null ? '—' : num(Math.round(x)) + ' €');
const k = (x) => (x == null ? '—' : num(Math.round(x / 1000)) + ' k€');
const VER = { definitiva: ['mint', 'aprobación definitiva'], condicionada: ['amber', 'aprobación condicionada'], null: ['', 'comité (antes del consejo)'] };
const ORDENES = {
  beneficio: ['Mayor beneficio', (a, b) => (b.beneficio ?? -1e12) - (a.beneficio ?? -1e12)],
  anual: ['Mayor rentabilidad anual', (a, b) => (b.anual ?? -9) - (a.anual ?? -9)],
  riesgo: ['Menor riesgo (P. de pérdida)', (a, b) => (a.probPerdida ?? 9) - (b.probPerdida ?? 9) || (b.cvar5 ?? -9) - (a.cvar5 ?? -9)],
  cola: ['Mejor cola (CVaR 5 %)', (a, b) => (b.cvar5 ?? -9) - (a.cvar5 ?? -9)],
  colchon: ['Más colchón de precio', (a, b) => (b.caidaVentaMax ?? -1) - (a.caidaVentaMax ?? -1)],
  estres: ['Mejor bajo estrés', (a, b) => (b.estres?.anual ?? -9) - (a.estres?.anual ?? -9)],
  margen: ['Mayor margen', (a, b) => (b.margen ?? -99) - (a.margen ?? -99)],
  recientes: ['Más recientes', (a, b) => String(b.creado).localeCompare(String(a.creado))]
};
const F = { orden: 'beneficio', veredicto: '', ambito: '', zona: '', q: '', parcela: '' };
/** clase de parcela para filtrar: con referencia catastral, anuncio con ubicación exacta, anuncio con ubicación relativa, dossier o tipo */
const clase = (p) => (p.parcela === 'simulado' ? 'tipo' : p.rc ? 'rc' : p.parcela === 'anuncio' ? (p.anuncio?.ubicacionExacta ? 'anuncio-exacta' : 'anuncio-relativa') : p.parcela === 'validar' ? 'dossier' : 'otra');
const CLASES = { rc: ['con referencia catastral', 'mint'], 'anuncio-exacta': ['anuncio · ubicación exacta, sin RC', 'acc'], 'anuncio-relativa': ['anuncio · ubicación relativa, sin RC', 'amber'], dossier: ['parcela del dossier, sin RC', 'violet'], tipo: ['parcela tipo · falta la real', ''] };

export async function vAprobados({ g, pinta, puede, refrescar }) {
  const { aprobados: L, ambitos } = await api('/space.med/plataforma-en-linea/api/laboratorio/aprobados');
  const zonas = [...new Map(L.map((p) => [p.zona, p.zonaNombre])).entries()];
  const def = L.filter((p) => p.consejo?.veredicto === 'definitiva').length, cond = L.filter((p) => p.consejo?.veredicto === 'condicionada').length;
  const mejor = L.reduce((m, p) => (!m || (p.beneficio ?? -1e12) > (m.beneficio ?? -1e12) ? p : m), null);
  const kp = (t, v, d, ic, dest) => h`<div class="card kpi ${dest ? 'destacada' : ''}">${icon(ic, 'fondo')}<div class="eti">${t}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  pinta(g, h`
  <section class="kpis" style="grid-template-columns:repeat(4,1fr)">
    ${kp('Aprobados por los agentes', num(L.length), 'comité y consejo del laboratorio', 'casa', true)}
    ${kp('Aprobación definitiva', num(def), 'se pueden elevar a la dirección', 'sello')}
    ${kp('Aprobación condicionada', num(cond), 'falta evidencia (precio, obra, parcela)', 'alerta')}
    ${kp('Mayor beneficio', mejor ? k(mejor.beneficio) : '—', mejor ? mejor.nombre : '', 'grafica')}
  </section>
  <section class="card"><div class="fila wrap" style="gap:8px;align-items:center">
    <label class="dim" style="font-size:12px">Ordenar</label><select id="fOrden">${Object.entries(ORDENES).map(([id, [t]]) => h`<option value="${id}" ${F.orden === id ? 'selected' : ''}>${t}</option>`)}</select>
    <select id="fVer"><option value="">todos los veredictos</option><option value="definitiva" ${F.veredicto === 'definitiva' ? 'selected' : ''}>definitiva</option><option value="condicionada" ${F.veredicto === 'condicionada' ? 'selected' : ''}>condicionada</option><option value="sin" ${F.veredicto === 'sin' ? 'selected' : ''}>sin consejo (antiguos)</option></select>
    <select id="fAmb"><option value="">todos los ámbitos</option>${ambitos.map((a) => h`<option value="${a.id}" ${F.ambito === a.id ? 'selected' : ''}>${a.nombre}</option>`)}</select>
    <select id="fZona"><option value="">todas las zonas</option>${zonas.map(([id, n]) => h`<option value="${id}" ${F.zona === id ? 'selected' : ''}>${n}</option>`)}</select>
    <select id="fParc"><option value="">todas las parcelas</option><option value="publicables" ${F.parcela === 'publicables' ? 'selected' : ''}>reales (publicables)</option>${Object.entries(CLASES).map(([k, [t]]) => h`<option value="${k}" ${F.parcela === k ? 'selected' : ''}>${t} (${L.filter((p) => clase(p) === k).length})</option>`)}</select>
    <input id="fQ" placeholder="Buscar modelo, municipio o RC" value="${F.q}" style="flex:1;min-width:180px">
    <a class="btn fant peq" href="/space.med/plataforma-en-linea/laboratorio/" target="_blank">${icon('orbita', 's')} Laboratorio</a></div>
    <div class="dim" style="font-size:11.5px;margin-top:6px">Cifras: estimación Monte Carlo del laboratorio sobre el motor del dossier ${ev('simulado', 'Monte Carlo sobre el motor del dossier y el reparto del Puente')} · parcela: con referencia catastral, anuncio real (con o sin ubicación exacta) o parcela tipo hipotética (no se publica hasta asociarle una real) · elevar solo con aprobación definitiva del consejo y parcela real.</div></section>
  <section class="tarjetas-ap" id="apLista"></section>`);
  const pintarLista = () => {
    let l = L.filter((p) => (!F.veredicto || (F.veredicto === 'sin' ? !p.consejo : p.consejo?.veredicto === F.veredicto)) && (!F.ambito || p.ambitos.some((a) => a.id === F.ambito)) && (!F.zona || p.zona === F.zona) && (!F.parcela || (F.parcela === 'publicables' ? clase(p) !== 'tipo' : clase(p) === F.parcela)));
    if (F.q) { const q = F.q.toLowerCase(); l = l.filter((p) => [p.nombre, p.municipio, p.rc, p.modelo.nombre, p.zonaNombre].join(' ').toLowerCase().includes(q)); }
    l.sort(ORDENES[F.orden][1]);
    document.getElementById('apLista').innerHTML = l.length ? String(h`${l.map((p) => tarjeta(p, puede()))}`) : String(h`<div class="card vacio">${icon('ok')} Ningún proyecto aprobado con estos filtros.</div>`);
  };
  pintarLista();
  const v = (id) => document.getElementById(id);
  v('fOrden').onchange = (e) => { F.orden = e.target.value; pintarLista(); };
  v('fVer').onchange = (e) => { F.veredicto = e.target.value; pintarLista(); };
  v('fAmb').onchange = (e) => { F.ambito = e.target.value; pintarLista(); };
  v('fZona').onchange = (e) => { F.zona = e.target.value; pintarLista(); };
  v('fParc').onchange = (e) => { F.parcela = e.target.value; pintarLista(); };
  v('fQ').oninput = (e) => { F.q = e.target.value; pintarLista(); };
  v('apLista').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-elevar]'); if (!b) return;
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = 'Confirmar: elevar a la dirección'; return; }
    try { await api(`/space.med/plataforma-en-linea/api/laboratorio/proyectos/${b.dataset.elevar}/elevar`, { metodo: 'POST', cuerpo: { nota: 'Elevado desde «Aprobados por los agentes»' } }); toast('Elevado: lo tienes en «Elevadas a dirección»', 'ok', 6000); refrescar(200); }
    catch (err) { toast(err.message, 'bad', 7000); }
  });
}

function tarjeta(p, puede) {
  const [col, txt] = VER[p.consejo?.veredicto ?? null] || ['', p.consejo?.veredicto];
  const cl = clase(p), [ctxt, ccol] = CLASES[cl] || ['', ''];
  const elevable = puede && p.consejo?.veredicto === 'definitiva' && cl !== 'tipo' && (!p.elevacion || p.elevacion.estado === 'rechazada');
  const m = (v, t, cls = '') => h`<div><b class="${cls}">${v}</b><span>${t}</span></div>`;
  return h`<div class="card ap-card">
    <div class="ap-plano"><img src="/space.med/plataforma-en-linea/api/laboratorio/generador/plano/${encodeURIComponent(p.modelo.id)}?canal=consola" alt="Planta de ${p.modelo.nombre}" loading="lazy"><span class="pill ${col}">${txt}</span></div>
    <div class="fila sep" style="align-items:start;gap:8px"><div><h3 style="font-size:17px;margin:0">${p.nombre}</h3>
      <div class="dim" style="font-size:12px">${p.n} × ${p.modelo.familia} · ${num(p.modelo.construida, 0)} m² · ${p.modelo.dormitorios} dorm. · ${p.zonaNombre}</div>
      <div class="dim mono" style="font-size:11px">${p.rc ? 'RC ' + p.rc : p.anuncio ? 'anuncio ' + p.anuncio.portal + (p.anuncio.referencia ? ' · ref. ' + p.anuncio.referencia : '') : 'sin referencia catastral'} · ${num(p.superficie)} m²</div>
      <div style="margin-top:3px"><span class="pill ${ccol}" title="${p.ubicacion || ''}">${ctxt}</span>${p.anuncio?.url ? h` <a href="${p.anuncio.url}" target="_blank" rel="noopener noreferrer" style="font-size:11px">ver anuncio</a>` : ''}</div></div>
      <div style="text-align:right"><div class="eti">beneficio</div><b style="font-size:20px">${k(p.beneficio)}</b><div class="dim" style="font-size:11.5px">${num(p.margen ?? 0, 1)} % s/ventas</div></div></div>
    <div class="metricas">${m(pct(p.anual, 1), 'anual conjunto')}${m(pct(p.probPerdida, 1), 'P(pérdida)', p.probPerdida > 0.05 ? 'bad' : '')}${m(pct(p.cvar5, 1), 'CVaR 5 %')}
      ${m(p.caidaVentaMax != null ? pct(p.caidaVentaMax, 0) : '—', 'colchón de venta')}${m(p.estres ? pct(p.estres.anual, 1) : '—', 'anual bajo estrés')}${m(k(p.aportado), 'capital + préstamo')}</div>
    <div class="dim" style="font-size:11.5px">Ventas ${k(p.ventas)} · coste ${k(p.coste)} · ${p.meses ?? '—'} meses · venta ${eur(p.ventaM2)}/m² ${ev(p.evidenciaPrecio)} · obra ${eur(p.costSqm)}/m² ${ev(p.evidenciaObra)}</div>
    ${p.consejo?.condiciones?.length ? h`<div class="dim" style="font-size:11.5px">Falta: ${p.consejo.condiciones.join(' · ')}</div>` : ''}
    ${cl === 'tipo' ? h`<div style="font-size:11.5px">${p.asociado ? h`Oferta asociada a una parcela real → <a href="/space.med/plataforma-en-linea/laboratorio/#${p.asociado.proyecto}" target="_blank">${p.asociado.proyecto}</a>` : h`<span class="dim">Ona busca la parcela real${p.buscandoParcela ? ` (${p.buscandoParcela.intentos} intentos)` : ''}: no se publica hasta asociarla.</span>`}</div>` : ''}
    ${p.asociadoDe ? h`<div class="dim" style="font-size:11.5px">Versión sobre parcela real de la oferta ${p.asociadoDe}</div>` : ''}
    <div class="fila" style="gap:6px;flex-wrap:wrap;margin-top:4px">
      ${p.elevacion ? h`<span class="pill ${p.elevacion.estado === 'aprobada' ? 'mint' : p.elevacion.estado === 'pendiente' ? 'amber' : 'red'}">elevado · ${p.elevacion.estado}</span>` : ''}
      ${p.elevacion?.operacion ? h`<a class="btn fant peq" href="#/operaciones/${p.elevacion.operacion}">Operación ${p.elevacion.operacion}</a>` : ''}
      ${elevable ? h`<button class="btn med peq" data-elevar="${p.id}">Elevar a la dirección</button>` : ''}
      <a class="btn fant peq" href="/space.med/plataforma-en-linea/laboratorio/#${p.id}" target="_blank">Expediente ${p.id}</a></div>
  </div>`;
}
