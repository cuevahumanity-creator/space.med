// Consola · sesión C: agentes del cliente (MCP), análisis de comportamiento y contratos (plantillas + contratos inteligentes simulados).
import { api, h, $, $$, eur, eurK, pct, num, fecha, fechaHora, rel, corto, iniciales, icon, toast, modal, ev } from '/comun/sm.js';

const COLS = ['var(--acc)', 'var(--mint)', 'var(--violet)', 'var(--amber)', '#5c9bff', 'var(--orange)', '#e06cc4', '#9bd35a'];
const k = (t, v, d, ic) => h`<div class="card kpi">${icon(ic, 'fondo')}<div class="eti">${t}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
const post = (ruta, cuerpo = {}) => api(ruta, { metodo: 'POST', cuerpo });
const EST_TOK = { activo: 'mint', revocado: 'red', caducado: '' };
const EST_CTR = { borrador: 'amber', 'pendiente-firma': 'acc', firmado: 'mint', anulado: 'red' };
const NOM_EST = { 'pendiente-firma': 'pendiente de firma' };

// ———————————————————————————— AGENTES (MCP) ————————————————————————————
export async function vAgentes({ g, pinta, puede, refrescar }) {
  const d = await api('/api/agentes');
  const url = location.origin + '/mcp';
  const maxH = Math.max(1, ...Object.values(d.resumen.porHerramienta));
  pinta(g, h`<div class="card banda-c"><div class="fila top">${icon('enlace', 'l')}<div style="flex:1"><div class="fila wrap"><h2 style="font-size:20px">Agentes del cliente · MCP</h2><span class="beta">beta</span><span class="pill mint">un agente nunca mueve dinero ni firma</span></div>
    <p class="muted" style="margin:6px 0 0;max-width:980px">Cada inversor puede conectar su propio agente («dot»: Claude Desktop, Claude Code u otro cliente MCP) con un <b>token personal</b> que crea y revoca en la app. El agente lee su cartera, oportunidades y novedades <b>con acceso anticipado</b>, simula, propone modelos a Labs (los aprueba la dirección) y deja solicitudes que <b>el inversor confirma</b>. Cada llamada queda en el libro.</p>
    <div class="fila wrap" style="margin-top:10px;font-size:12.5px"><span class="eti">Punto MCP</span><span class="mono">POST ${url}</span><span class="dim">JSON-RPC 2.0 · Authorization: Bearer smk_…</span><button class="btn fant peq" id="verConexion">${icon('doc', 's')} Cómo conectar</button><a class="btn fant peq" href="/laboratorio/" target="_blank">${icon('chispa', 's')} Laboratorio de IAs</a></div></div></div></div>
  <section class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">
    ${k('Agentes activos', d.resumen.activos, `${d.resumen.total} creados en total`, 'enlace')}${k('Inversores con agente', d.resumen.inversores, 'ven las novedades antes', 'personas')}
    ${k('Llamadas recientes', num(d.resumen.llamadas), 'herramientas MCP con asiento', 'rayo')}${k('Solicitudes pendientes', d.resumen.solicitudesPendientes, 'las confirma el inversor', 'sello')}</section>
  <div class="card"><header>${icon('llave')}<h3>Tokens personales</h3><span class="sp"></span><span class="dim" style="font-size:11.5px">del secreto solo se guarda su huella SHA-256</span></header>
    ${d.tokens.length ? h`<div class="tabla-env"><table class="tabla"><thead><tr><th>Agente</th><th>Inversor</th><th>Alcances</th><th>Prefijo</th><th>Creado</th><th>Caduca</th><th>Último uso</th><th class="num">Usos</th><th>Estado</th><th></th></tr></thead><tbody>
      ${d.tokens.map((t) => h`<tr><td><b>${t.nombre}</b><div class="dim mono" style="font-size:11px">${t.id}</div></td><td class="clic" data-ir="#/inversores/${t.inversor}"><div class="fila"><div class="av">${iniciales(t.nombreInversor)}</div>${t.nombreInversor}</div></td>
        <td>${t.alcances.map((a) => h`<span class="pill ${a === 'propuestas' ? 'amber' : 'acc'}">${a}</span> `)}</td><td class="mono">${t.prefijo}…</td><td class="dim">${fecha(t.creado)}</td><td class="dim">${fecha(t.caduca)}</td>
        <td class="dim">${t.ultimoUso ? rel(t.ultimoUso) : '—'}</td><td class="num">${num(t.usos)}</td><td><span class="pill ${EST_TOK[t.estado] || ''}">${t.estado}</span></td>
        <td>${puede() && t.estado === 'activo' ? h`<button class="btn fant peq" data-revocar="${t.id}">Revocar</button>` : ''}</td></tr>`)}</tbody></table></div>`
      : h`<div class="vacio">${icon('enlace')} Aún no hay agentes. El inversor crea su token en la app (Perfil → Agentes) o con <span class="mono">POST /api/yo/agentes</span>.</div>`}</div>
  <section class="dos">
    <div class="card"><header>${icon('rayo')}<h3>Llamadas de los agentes</h3><span class="sp"></span><span class="mono dim">cada una es un asiento firmado</span></header>
      <div class="feed" style="max-height:360px">${d.llamadas.length ? d.llamadas.map((a) => h`<div class="fila" style="font-size:12.5px;padding:5px 0;border-bottom:1px dashed var(--line)"><span class="mono dim">#${a.n}</span><span class="pill ${a.ok ? 'mint' : 'red'}">${a.herramienta}</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${a.actor}${a.error ? h` · <span class="warn">${a.error}</span>` : ''}</span><span class="dim">${rel(a.ts)}</span></div>`) : h`<div class="vacio">Sin llamadas todavía</div>`}</div></div>
    <div class="col g16">
      <div class="card"><header>${icon('grafica')}<h3>Uso por herramienta</h3></header>${Object.keys(d.resumen.porHerramienta).length ? Object.entries(d.resumen.porHerramienta).sort((a, b) => b[1] - a[1]).map(([n, v]) => h`<div class="fila" style="font-size:12.5px;margin-bottom:6px"><span class="mono" style="width:140px">${n}</span><div class="barra sp"><i style="width:${(v / maxH) * 100}%"></i></div><b class="num" style="width:40px;text-align:right">${v}</b></div>`) : h`<div class="dim">—</div>`}</div>
      <div class="card"><header>${icon('sello')}<h3>Solicitudes de agentes</h3></header>${d.solicitudes.length ? d.solicitudes.slice(0, 12).map((s) => h`<div style="font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--line)"><div class="fila sep"><b>${s.nombreInversor}</b><span class="pill ${{ pendiente: 'amber', confirmada: 'mint', rechazada: 'red' }[s.estado] || ''}">${s.estado}</span></div><div class="muted">${s.resumen}</div><div class="dim" style="font-size:11px">${s.id} · agente «${s.agenteNombre}» · ${rel(s.creada)}</div></div>`) : h`<div class="dim">Ninguna. El agente propone; el inversor confirma en la app.</div>`}</div>
    </div>
  </section>
  <div class="card"><header>${icon('chispa')}<h3>Novedades y lanzamientos · acceso anticipado</h3><span class="sp"></span>${puede() ? h`<button class="btn sec peq" id="nuevaNov">${icon('mas', 's')} Publicar novedad</button>` : ''}</header>
    <p class="dim" style="font-size:12px;margin:-6px 0 10px">Quien tiene un agente conectado ve cada novedad <b>antes</b> de su publicación general (ventana configurable, 48 h por defecto). Cada novedad lleva fuente y evidencia.</p>
    ${d.novedades.length ? h`<div class="tabla-env"><table class="tabla"><thead><tr><th>Novedad</th><th>Tipo</th><th>Publicación general</th><th>Anticipo</th><th>Fuente</th><th>Estado</th><th></th></tr></thead><tbody>${d.novedades.map((n) => { const fut = Date.parse(n.publicaEn) > Date.now(); return h`<tr><td><b>${n.titulo}</b><div class="dim" style="font-size:11.5px">${n.texto}</div></td><td><span class="pill">${n.tipo}</span></td><td>${fechaHora(n.publicaEn)} ${fut ? h`<span class="pill amber">${rel(n.publicaEn)}</span>` : ''}</td><td class="num">${n.anticipadoHoras} h</td><td class="dim" style="font-size:11.5px">${n.fuente} ${ev(n.evidencia)}</td><td><span class="pill ${n.estado === 'activa' ? 'mint' : ''}">${n.estado}</span></td><td>${puede() && n.estado === 'activa' ? h`<button class="btn fant peq" data-retirar="${n.id}">Retirar</button>` : ''}</td></tr>`; })}</tbody></table></div>` : h`<div class="vacio">Sin novedades publicadas.</div>`}</div>`);

  $('#verConexion')?.addEventListener('click', () => conexion(url));
  $$('[data-revocar]').forEach((b) => b.addEventListener('click', () => {
    const m = modal(String(h`<h2 style="font-size:19px">Revocar el agente ${b.dataset.revocar}</h2><p class="muted">El agente dejará de poder conectarse al momento. Se avisa al inversor y queda en el libro.</p><label class="campo">Motivo<input id="rm" placeholder="Uso anómalo, petición del inversor…"></label><div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn peligro" id="rok">Revocar</button></div>`));
    $('#rok', m.el).onclick = async () => { try { await post(`/api/agentes/${b.dataset.revocar}/revocar`, { motivo: $('#rm', m.el).value }); m.cerrar(); toast('Agente revocado', 'ok'); refrescar(100); } catch (e) { toast(e.message, 'bad'); } };
  }));
  $$('[data-retirar]').forEach((b) => b.addEventListener('click', async () => { try { await post(`/api/novedades/${b.dataset.retirar}/retirar`); toast('Novedad retirada', 'ok'); refrescar(100); } catch (e) { toast(e.message, 'bad'); } }));
  $('#nuevaNov')?.addEventListener('click', () => {
    const manana = new Date(Date.now() + 48 * 3600e3); manana.setMinutes(0, 0, 0);
    const loc = new Date(manana.getTime() - manana.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const m = modal(String(h`<h2 style="font-size:19px">Publicar novedad</h2><div class="col">
      <label class="campo">Título<input id="nt" placeholder="Lanzamiento: …"></label><label class="campo">Texto<textarea id="nx" rows="3"></textarea></label>
      <div class="dos-igual"><label class="campo">Tipo<select id="nti"><option value="lanzamiento">lanzamiento</option><option value="operacion">operación</option><option value="hito">hito</option><option value="aviso">aviso</option></select></label><label class="campo">Referencia (opcional)<input id="nr" placeholder="BELLAVISTA, CLB-0001…"></label></div>
      <div class="dos-igual"><label class="campo">Publicación general<input id="np" type="datetime-local" value="${loc}"></label><label class="campo">Acceso anticipado (horas)<input id="na" type="number" min="0" max="336" value="48"></label></div>
      <div class="dos-igual"><label class="campo">Fuente<input id="nf" placeholder="dossier R04, acta del consejo…"></label><label class="campo">Evidencia<select id="ne"><option>concepto</option><option>validar</option><option>documentado</option><option>simulado</option></select></label></div></div>
      <div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn" id="nok">Publicar</button></div>`));
    $('#nok', m.el).onclick = async () => { try { await post('/api/novedades', { titulo: $('#nt', m.el).value, texto: $('#nx', m.el).value, tipo: $('#nti', m.el).value, ref: $('#nr', m.el).value || null, publicaEn: new Date($('#np', m.el).value).toISOString(), anticipadoHoras: +$('#na', m.el).value, fuente: $('#nf', m.el).value, evidencia: $('#ne', m.el).value }); m.cerrar(); toast('Novedad publicada', 'ok'); refrescar(100); } catch (e) { toast(e.message, 'bad'); } };
  });
}
function conexion(url) {
  const ruta = 'C:\\…\\space-med\\mcp\\spacemed-mcp.mjs';
  modal(String(h`<h2 style="font-size:19px">Conectar un agente por MCP</h2><p class="muted">El inversor crea su token en la app (se ve una sola vez). Con él, su agente se conecta así:</p>
    <div class="eti">Claude Code · HTTP directo</div><pre class="codigo">claude mcp add --transport http spacemed ${url} --header "Authorization: Bearer smk_…"</pre>
    <div class="eti" style="margin-top:10px">Claude Code · puente stdio</div><pre class="codigo">claude mcp add spacemed -e SPACEMED_URL=${url} -e SPACEMED_TOKEN=smk_… -- node "${ruta}"</pre>
    <div class="eti" style="margin-top:10px">Claude Desktop · claude_desktop_config.json</div><pre class="codigo">${JSON.stringify({ mcpServers: { spacemed: { command: 'node', args: [ruta], env: { SPACEMED_URL: url, SPACEMED_TOKEN: 'smk_…' } } } }, null, 2)}</pre>
    <p class="dim" style="font-size:12px">Herramientas: mi_cartera, oportunidades, novedades, simular_operacion, simular_modelo (lectura) · proponer_modelo, indicar_interes, alertas (propuestas). No existe ninguna para invertir, firmar, pagar ni transferir.</p>
    <div class="fila"><span class="sp"></span><button class="btn" data-cerrar>Entendido</button></div>`), { ancho: 760 });
}

// ———————————————————————————— COMPORTAMIENTO ————————————————————————————
export async function vComportamiento({ g, pinta, puede, refrescar }) {
  const { ultimo: r, historial, rasgos } = await api('/api/comportamiento');
  const boton = puede() ? h`<button class="btn" id="analizar">${icon('rayo', 's')} ${r ? 'Volver a analizar' : 'Ejecutar el análisis'}</button>` : '';
  const cab = h`<div class="card banda-c"><div class="fila top">${icon('grafica', 'l')}<div style="flex:1"><div class="fila wrap"><h2 style="font-size:20px">Análisis de comportamiento</h2><span class="beta">beta</span>${ev('simulado', 'órdenes y movimientos del motor de la demostración')}</div>
    <p class="muted" style="margin:6px 0 0;max-width:980px">Un <b>autoencoder propio</b> (JS, retropropagación + Adam) aprende el comportamiento normal de los inversores a partir de ${rasgos.length} rasgos (frecuencia, importes, revocaciones, horarios, tramos, EURC, secundario, agentes…). Quien reconstruye mal es <b>atípico</b>; el espacio latente se segmenta con <b>k-medias</b>. La máquina propone; <b>una persona decide</b> qué va a Cumplimiento. No es una decisión automatizada sobre nadie (RGPD art. 22).</p></div>${boton}</div></div>`;
  if (!r) { pinta(g, h`${cab}<div class="card vacio">${icon('grafica')} Aún no se ha ejecutado ningún análisis.</div>`); enganchar(); return; }
  const anom = r.inversores.filter((x) => x.anomalo).sort((a, b) => b.relativa - a.relativa);
  pinta(g, h`${cab}
  <section class="kpis">
    ${k('Inversores', r.inversores.length, `${r.rasgos.length} rasgos cada uno`, 'personas')}${k('Atípicos', anom.length, `umbral ${num(r.umbral, 3)} (error medio)`, 'alerta')}
    ${k('Segmentos', r.k, `silueta ${num(r.silueta, 2)}`, 'capas')}${k('Pérdida final', num(r.perdida, 4), `${num(r.epocas)} épocas · ${r.ms} ms`, 'grafica')}
    ${k('Red', r.arquitectura.join('·'), `${num(r.parametros)} parámetros`, 'orbita')}${k('Análisis', r.id, `${r.por} · ${rel(r.ts)}`, 'huella')}</section>
  <section class="dos">
    <div class="card"><header>${icon('orbita')}<h3>Espacio latente (PCA 2D) · segmentos y atípicos</h3><span class="sp"></span><span class="dim" style="font-size:11.5px">anillo rojo = atípico · tamaño = error</span></header>${dispersion(r)}
      <div class="fila wrap g6" style="margin-top:8px">${r.segmentos.map((s) => h`<span class="pill" style="color:${COLS[s.id % COLS.length]}"><span class="pt"></span>${s.nombre} · ${s.miembros}</span>`)}</div></div>
    <div class="col g16">
      <div class="card"><header>${icon('grafica')}<h3>Entrenamiento</h3><span class="sp"></span><span class="mono dim" title="${r.huellaModelo}">modelo ${r.huellaModelo.slice(0, 10)}…</span></header>${curva(r.historia)}<div class="dim" style="font-size:11.5px;margin-top:6px">Error cuadrático medio de reconstrucción (rasgos estandarizados). Semilla fija: mismo dato → mismo modelo (huella de datos ${r.huellaDatos.slice(0, 10)}…).</div></div>
      <div class="card"><header>${icon('capas')}<h3>Segmentos</h3></header>${r.segmentos.map((s) => h`<div style="padding:6px 0;border-bottom:1px dashed var(--line)"><div class="fila sep"><b style="color:${COLS[s.id % COLS.length]}">${s.nombre}</b><span class="dim">${s.miembros} inversores${s.anomalos ? h` · <span class="warn">${s.anomalos} atípicos</span>` : ''}</span></div><div class="fila wrap g6" style="margin-top:4px">${s.rasgos.map((x) => h`<span class="pill ${x.z > 0 ? 'acc' : 'violet'}" title="${x.nombre}">${x.nombre}: ${x.z > 0 ? '+' : ''}${num(x.z, 1)} σ</span>`)}</div></div>`)}</div>
    </div>
  </section>
  <div class="card"><header>${icon('alerta')}<h3>Atípicos · propuesta para Cumplimiento</h3><span class="sp"></span>${puede() && anom.some((x) => !x.alertaAbierta) ? h`<button class="btn sec peq" id="enviar">${icon('escudo', 's')} Enviar los marcados a Cumplimiento</button>` : ''}</header>
    ${anom.length ? h`<div class="tabla-env"><table class="tabla"><thead><tr><th style="width:30px"></th><th>Inversor</th><th>Segmento</th><th class="num">Error / umbral</th><th>Por qué (rasgos peor reconstruidos)</th><th>Cumplimiento</th></tr></thead><tbody>
      ${anom.map((x) => h`<tr><td>${x.alertaAbierta ? '' : h`<input type="checkbox" data-inv="${x.id}" checked>`}</td><td class="clic" data-ir="#/inversores/${x.id}"><div class="fila"><div class="av">${iniciales(x.nombre)}</div><div><b>${x.nombre}</b><div class="dim" style="font-size:11px">${x.tipo} · ${x.ordenes} órdenes</div></div></div></td>
        <td><span style="color:${COLS[x.segmento % COLS.length]}">${r.segmentos[x.segmento]?.nombre}</span></td><td class="num"><b class="${x.severidad === 'alta' ? 'warn' : ''}">${num(x.relativa, 2)}×</b> <span class="pill ${x.severidad === 'alta' ? 'red' : 'amber'}">${x.severidad}</span></td>
        <td style="font-size:12px">${x.explicacion.map((e) => h`<div>${e.nombre}: <b>${e.z > 0 ? '+' : ''}${num(e.z, 1)} σ</b> <span class="dim">(valor ${num(e.valor, 2)})</span></div>`)}</td><td>${x.alertaAbierta ? h`<span class="pill amber">alerta abierta</span>` : h`<span class="dim">sin enviar</span>`}</td></tr>`)}</tbody></table></div>` : h`<div class="vacio">${icon('ok')} Nadie supera el umbral de anomalía.</div>`}</div>
  <section class="dos-igual">
    <div class="card"><header>${icon('libro')}<h3>Historial de análisis</h3></header><table class="tabla"><thead><tr><th>Análisis</th><th>Cuándo</th><th class="num">Inversores</th><th class="num">Atípicos</th><th class="num">k</th><th class="num">Pérdida</th></tr></thead><tbody>${historial.map((x) => h`<tr><td class="mono">${x.id}</td><td class="dim">${fechaHora(x.ts)}</td><td class="num">${x.n}</td><td class="num">${x.anomalos}</td><td class="num">${x.k}</td><td class="num">${num(x.perdida, 4)}</td></tr>`)}</tbody></table></div>
    <div class="card"><header>${icon('ajustes')}<h3>Rasgos (media y desviación de la población)</h3></header><table class="tabla"><thead><tr><th>Rasgo</th><th class="num">Media</th><th class="num">Desviación</th></tr></thead><tbody>${r.rasgos.map((x) => h`<tr><td>${x.nombre}</td><td class="num">${num(x.media, 3)}</td><td class="num">${num(x.desviacion, 3)}</td></tr>`)}</tbody></table></div>
  </section>`);
  enganchar();
  $('#enviar')?.addEventListener('click', async () => {
    const inversores = $$('[data-inv]').filter((c) => c.checked).map((c) => c.dataset.inv);
    if (!inversores.length) return toast('Marca al menos un inversor', 'warn');
    try { const x = await post('/api/comportamiento/alertas', { inversores }); toast(`${x.creadas.length} alertas enviadas a Cumplimiento`, 'ok'); refrescar(100); } catch (e) { toast(e.message, 'bad'); }
  });
  function enganchar() { $('#analizar')?.addEventListener('click', async (e) => { e.target.disabled = true; try { const x = await post('/api/comportamiento/analizar', {}); toast(`Análisis ${x.id}: ${x.anomalos} atípicos de ${x.inversores.length}`, 'ok'); refrescar(50); } catch (er) { toast(er.message, 'bad'); e.target.disabled = false; } }); }
}
function dispersion(r, { w = 640, alto = 380, m = 22 } = {}) {
  const xs = r.inversores.map((x) => x.xy[0]), ys = r.inversores.map((x) => x.xy[1] ?? 0);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (v) => m + ((v - x0) / (x1 - x0 || 1)) * (w - 2 * m), Y = (v) => alto - m - ((v - y0) / (y1 - y0 || 1)) * (alto - 2 * m);
  const pts = r.inversores.slice().sort((a, b) => a.relativa - b.relativa);
  return h`<svg viewBox="0 0 ${w} ${alto}" style="width:100%;height:auto;display:block">
    <line x1="${m}" y1="${Y(0)}" x2="${w - m}" y2="${Y(0)}" stroke="var(--line)" stroke-dasharray="3 4"/><line x1="${X(0)}" y1="${m}" x2="${X(0)}" y2="${alto - m}" stroke="var(--line)" stroke-dasharray="3 4"/>
    ${pts.map((x) => { const rr = 3.5 + Math.min(9, x.relativa * 3.2); return h`<g class="clic" data-ir="#/inversores/${x.id}" style="cursor:pointer"><title>${x.nombre} · ${r.segmentos[x.segmento]?.nombre} · error ${num(x.relativa, 2)}× el umbral</title>
      <circle cx="${X(x.xy[0])}" cy="${Y(x.xy[1] ?? 0)}" r="${rr}" fill="${COLS[x.segmento % COLS.length]}" fill-opacity="${x.anomalo ? 0.95 : 0.55}"/>${x.anomalo ? h`<circle cx="${X(x.xy[0])}" cy="${Y(x.xy[1] ?? 0)}" r="${rr + 4}" fill="none" stroke="var(--red)" stroke-width="2"/><text x="${X(x.xy[0]) + rr + 6}" y="${Y(x.xy[1] ?? 0) + 4}" font-size="11" fill="var(--t2)">${x.nombre.split(' ').slice(0, 2).join(' ')}</text>` : ''}</g>`; })}
  </svg>`;
}
function curva(hist, { w = 420, alto = 150, m = 8 } = {}) {
  const vs = hist.map((x) => Math.log10(x[1] + 1e-9)), e = hist.map((x) => x[0]);
  const [a, b] = [Math.min(...vs), Math.max(...vs)], E = Math.max(...e) || 1;
  const p = hist.map((x, i) => `${m + (e[i] / E) * (w - 2 * m)},${alto - m - ((vs[i] - a) / (b - a || 1)) * (alto - 2 * m)}`).join(' ');
  return h`<svg viewBox="0 0 ${w} ${alto}" style="width:100%;height:auto;display:block"><polyline points="${p}" fill="none" stroke="var(--acc)" stroke-width="2"/><text x="${w - m}" y="${alto - m - 4}" text-anchor="end" font-size="10" fill="var(--t3)">época ${E + 1} · escala log</text><text x="${m + 2}" y="${m + 10}" font-size="10" fill="var(--t3)">${num(hist[0][1], 3)} → ${num(hist.at(-1)[1], 4)}</text></svg>`;
}

// ———————————————————————————— CONTRATOS ————————————————————————————
export async function vContratos({ arg, g, pinta, puede, refrescar }) {
  if (arg?.startsWith('SIM-')) return vSimulacion(arg, { g, pinta });
  if (arg) return vContrato(arg, { g, pinta, puede, refrescar });
  const [{ contratos }, { plantillas }, sims, sol, ops] = await Promise.all([api('/api/contratos'), api('/api/contratos/plantillas'), api('/api/contratos/simulaciones'), api('/api/contratos/solidity'), api('/api/operaciones')]);
  const cuenta = (e) => contratos.filter((c) => c.estado === e).length;
  pinta(g, h`<div class="card banda-c"><div class="fila top">${icon('doc', 'l')}<div style="flex:1"><div class="fila wrap"><h2 style="font-size:20px">Contratos</h2><span class="beta">beta</span><span class="pill amber">plantillas sin validar por abogado</span><span class="pill red">contratos inteligentes sin desplegar ni auditar</span></div>
    <p class="muted" style="margin:6px 0 0;max-width:980px">Acuerdo de inversión, compromiso de aportación, pacto de socios y mandato de servicios con el grupo space.med, <b>generados desde plantillas</b> con los datos reales de cada operación y del puente de fondos. Cada versión tiene su <b>huella SHA-256</b>; firman <b>personas</b> (el inversor en la app, con su sesión o su billetera; la dirección registra la firma de las sociedades). Un agente nunca firma.</p></div></div></div>
  <section class="kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))">${k('Contratos', contratos.length, `${plantillas.length} plantillas`, 'doc')}${k('Borradores', cuenta('borrador'), 'esperan revisión', 'ajustes')}${k('Pendientes de firma', cuenta('pendiente-firma'), 'emitidos', 'sello')}${k('Firmados', cuenta('firmado'), 'todas las partes', 'ok')}</section>
  <div class="card"><header>${icon('doc')}<h3>Contratos generados</h3><span class="sp"></span>${puede() ? h`${ops.operaciones.map((o) => h`<button class="btn sec peq" data-auto="${o.id}">${icon('mas', 's')} Generar los de ${o.nombre}</button>`)}<button class="btn fant peq" id="nuevoCtr">Uno a uno…</button>` : ''}</header>
    ${contratos.length ? h`<div class="tabla-env"><table class="tabla"><thead><tr><th>Contrato</th><th>Operación</th><th>Parte</th><th class="num">Versión</th><th>Huella</th><th>Firmas</th><th>Estado</th><th>Creado</th></tr></thead><tbody>
      ${contratos.map((c) => { const f = c.firmantes.filter((x) => x.firmado).length; return h`<tr class="clic" data-ir="#/contratos/${c.id}"><td><b>${c.titulo}</b><div class="dim mono" style="font-size:11px">${c.id}${c.compromiso ? ' · ' + c.compromiso : ''}</div></td><td>${c.opNombre}</td><td>${c.nombreInversor || h`<span class="dim">—</span>`}</td><td class="num">v${c.version}</td><td class="mono" title="${c.huella}">${c.huella.slice(0, 12)}…</td><td><div class="fila g6"><div class="barra sp" style="min-width:60px"><i style="width:${(f / Math.max(1, c.firmantes.length)) * 100}%"></i></div><span class="num" style="font-size:11.5px">${f}/${c.firmantes.length}</span></div></td><td><span class="pill ${EST_CTR[c.estado] || ''}">${NOM_EST[c.estado] || c.estado}</span></td><td class="dim">${fecha(c.creado)}</td></tr>`; })}</tbody></table></div>`
      : h`<div class="vacio">${icon('doc')} Sin contratos todavía. «Generar» crea el mandato y el pacto de la operación y, por cada compromiso firmado, su compromiso y su acuerdo de inversión.</div>`}</div>
  <section class="dos">
    <div class="card"><header>${icon('cubo')}<h3>Ejecución simulada de los contratos inteligentes</h3><span class="sp"></span>${puede() ? ops.operaciones.map((o) => h`<button class="btn sec peq" data-sim="${o.id}">${icon('play', 's')} Simular ${o.nombre}</button> `) : ''}</header>
      <p class="dim" style="font-size:12px;margin:-6px 0 10px">${sims.aviso} Los depósitos salen de los compromisos del puente; el oráculo CUEVA solo atestigua un hito cuando su llamada de capital está conciliada; la persona aprueba; se libera a la sociedad del proyecto.</p>
      ${sims.simulaciones.length ? h`<table class="tabla"><thead><tr><th>Simulación</th><th>Operación</th><th>Participantes</th><th class="num">Depositado</th><th class="num">Liberado</th><th>Hitos</th><th>Reglas</th><th>Cuándo</th></tr></thead><tbody>${sims.simulaciones.map((s) => h`<tr class="clic" data-ir="#/contratos/${s.id}"><td class="mono">${s.id}</td><td>${s.nombre}</td><td>${s.participantes.length} <span class="dim" style="font-size:11px">${s.fuenteParticipantes}</span></td><td class="num">${eurK(s.custodia.base)}</td><td class="num">${eurK(s.custodia.liberado)}</td><td>${s.hitos.filter((x) => x.estado === 'liberado').length}/${s.hitos.length}</td><td>${s.reglas.every((x) => x.ok) ? h`<span class="pill mint">${s.reglas.length} revierten</span>` : h`<span class="pill red">fallo</span>`}</td><td class="dim">${rel(s.ts)}</td></tr>`)}</tbody></table>` : h`<div class="vacio">Sin simulaciones todavía.</div>`}</div>
    <div class="card"><header>${icon('candado')}<h3>Contratos inteligentes · Solidity</h3><span class="sp"></span><span class="pill red">sin desplegar · sin auditar</span></header>
      ${sol.ficheros.map((f) => h`<div class="fila sep" style="padding:8px 0;border-bottom:1px dashed var(--line)"><div><b class="mono">${f.nombre}</b><div class="dim" style="font-size:11.5px">${{ 'ParticipacionesCUEVA.sol': 'Participaciones con permisos, estilo ERC-3643: identidades KYC, cumplimiento, agentes, congelación, reflexión', 'CustodiaHitosCUEVA.sol': 'Custodia de stablecoin con liberación por hitos: firma del oráculo CUEVA + aprobación de una persona; reembolso pro rata' }[f.nombre] || ''} · ${f.lineas} líneas</div></div><button class="btn fant peq" data-sol="${f.nombre}">Ver código</button></div>`)}
      <p class="dim" style="font-size:11.5px;margin-top:10px">${sol.aviso}. Carpeta <span class="mono">contratos/sol/</span>; espejo ejecutable en <span class="mono">contratos/simulador.mjs</span>.</p></div>
  </section>`);
  $$('[data-auto]').forEach((b) => b.addEventListener('click', async () => { try { const r = await post(`/api/contratos/operacion/${b.dataset.auto}`); toast(r.generados.length ? `${r.generados.length} contratos generados` : 'No faltaba ninguno', 'ok'); refrescar(50); } catch (e) { toast(e.message, 'bad'); } }));
  $$('[data-sim]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; try { const r = await post(`/api/contratos/simular/${b.dataset.sim}`); toast(`${r.id}: ${r.hitos.filter((x) => x.estado === 'liberado').length} hitos liberados`, 'ok'); location.hash = '#/contratos/' + r.id; } catch (e) { toast(e.message, 'bad'); b.disabled = false; } }));
  $$('[data-sol]').forEach((b) => b.addEventListener('click', () => { const f = sol.ficheros.find((x) => x.nombre === b.dataset.sol); modal(String(h`<div class="fila sep"><h2 style="font-size:18px" class="mono">${f.nombre}</h2><span class="pill red">sin desplegar · sin auditar</span></div><pre class="codigo" style="max-height:66vh">${f.texto}</pre><div class="fila"><span class="sp"></span><button class="btn" data-cerrar>Cerrar</button></div>`), { ancho: 980 }); }));
  $('#nuevoCtr')?.addEventListener('click', async () => {
    const puentes = await Promise.all(ops.operaciones.map((o) => api(`/api/operaciones/${o.id}/puente`)));
    const comps = puentes.flatMap((p) => p.compromisos.map((c) => ({ ...c, op: p.op })));
    const { inversores } = await api('/api/inversores');
    const m = modal(String(h`<h2 style="font-size:19px">Generar un contrato</h2><div class="col">
      <label class="campo">Plantilla<select id="ct">${plantillas.map((p) => h`<option value="${p.id}">${p.nombre}</option>`)}</select></label>
      <label class="campo">Operación<select id="co">${ops.operaciones.map((o) => h`<option value="${o.id}">${o.nombre}</option>`)}</select></label>
      <label class="campo">Inversor (acuerdo de inversión)<select id="ci"><option value="">—</option>${inversores.filter((x) => x.kyc.estado === 'verificado').map((x) => h`<option value="${x.id}">${x.nombre}</option>`)}</select></label>
      <label class="campo">Compromiso (compromiso de aportación)<select id="cc"><option value="">—</option>${comps.map((c) => h`<option value="${c.id}">${c.id} · ${c.nombre || c.inversor} · ${eur(c.importe)}</option>`)}</select></label></div>
      <div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn" id="cok">Generar</button></div>`));
    $('#cok', m.el).onclick = async () => { try { const c = await post('/api/contratos', { tipo: $('#ct', m.el).value, op: $('#co', m.el).value, inversor: $('#ci', m.el).value || null, compromiso: $('#cc', m.el).value || null }); m.cerrar(); location.hash = '#/contratos/' + c.id; } catch (e) { toast(e.message, 'bad'); } };
  });
}

async function vContrato(id, { g, pinta, puede, refrescar }) {
  const [c, lib] = await Promise.all([api('/api/contratos/' + id), api('/api/libro?objeto=' + id + '&limite=40').catch(() => ({ asientos: [] }))]);
  pinta(g, h`<a href="#/contratos" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Contratos</a>
  <section class="card"><div class="fila sep wrap"><div><div class="fila"><span class="pill ${EST_CTR[c.estado] || ''}">${NOM_EST[c.estado] || c.estado}</span><span class="beta">beta</span><span class="pill">v${c.version}</span></div><h2 style="font-size:26px;margin-top:8px">${c.titulo}</h2>
    <div class="dim" style="font-size:12.5px;margin-top:4px">${c.opNombre}${c.nombreInversor ? ' · ' + c.nombreInversor : ''}${c.compromiso ? ' · ' + c.compromiso : ''} · <span class="mono">${c.id}</span></div>
    <div class="mono" style="font-size:11.5px;margin-top:6px">SHA-256 ${c.huella}</div></div>
    <div class="fila wrap">${puede() && c.estado !== 'anulado' ? h`${c.estado === 'borrador' ? h`<button class="btn" id="emitir">${icon('sello', 's')} Emitir para firma</button>` : ''}<button class="btn sec" id="regenerar">${icon('rayo', 's')} Regenerar con datos actuales</button><button class="btn fant" id="anular">Anular</button>` : ''}</div></div>
    <p class="dim" style="font-size:11.5px;margin:10px 0 0">${c.aviso}</p></section>
  <section class="dos">
    <div class="card"><header>${icon('doc')}<h3>Texto de la versión ${c.version}</h3><span class="sp"></span><button class="btn fant peq" id="copiar">${icon('copiar', 's')} Copiar</button></header><pre class="texto-contrato">${c.texto}</pre></div>
    <div class="col g16">
      <div class="card"><header>${icon('sello')}<h3>Firmas</h3></header>${c.firmantes.map((f) => h`<div class="fila sep" style="padding:7px 0;border-bottom:1px dashed var(--line)"><div><b>${f.nombre}</b><div class="dim" style="font-size:11.5px">${f.rol}${f.firmado ? h` · ${f.firmado.tipo === 'eip191' ? 'billetera ' + corto(f.firmado.direccion) : f.firmado.tipo === 'manual' ? 'ref. ' + f.firmado.referencia : 'sesión en la app'} · ${fechaHora(f.firmado.ts)}` : ''}</div></div>
        ${f.firmado ? h`<span class="pill mint">${icon('ok', 's')} firmada</span>` : f.rol === 'inversor' ? h`<span class="pill">la firma el inversor en la app</span>` : puede() && c.estado === 'pendiente-firma' ? h`<button class="btn sec peq" data-firma="${f.rol}">Registrar firma</button>` : h`<span class="dim">pendiente</span>`}</div>`)}</div>
      <div class="card"><header>${icon('capas')}<h3>Cláusulas · fuente y evidencia</h3></header>${c.clausulas.map((x, i) => h`<div style="font-size:12.5px;padding:5px 0;border-bottom:1px dashed var(--line)"><b>${i + 1}. ${x.titulo}</b> ${ev(x.evidencia, x.fuente)}<div class="dim" style="font-size:11.5px">${x.fuente}</div></div>`)}</div>
      <div class="card"><header>${icon('reloj')}<h3>Versiones</h3></header>${c.versiones.slice().reverse().map((v) => h`<div style="font-size:12.5px;padding:5px 0;border-bottom:1px dashed var(--line)"><div class="fila sep"><b>v${v.v}</b><span class="dim">${fechaHora(v.ts)}</span></div><div class="mono dim" style="font-size:11px">${v.huella}</div><div class="dim">${v.motivo} · ${v.por}</div></div>`)}</div>
      <div class="card"><header>${icon('libro')}<h3>Rastro en el libro</h3></header>${lib.asientos.map((a) => h`<div class="fila" style="font-size:12px;padding:3px 0"><span class="mono">#${a.n}</span><span>${a.tipo}</span><span class="sp"></span><span class="dim">${fechaHora(a.ts)}</span></div>`)}</div>
    </div>
  </section>`);
  const accion = async (fn, ok) => { try { await fn(); toast(ok, 'ok'); refrescar(50); } catch (e) { toast(e.message, 'bad'); } };
  $('#emitir')?.addEventListener('click', () => accion(() => post(`/api/contratos/${id}/emitir`), 'Emitido: se avisa a los firmantes'));
  $('#regenerar')?.addEventListener('click', async () => { try { const r = await post(`/api/contratos/${id}/regenerar`, { motivo: 'regenerado desde la consola' }); toast(r.sinCambios ? 'Sin cambios en los datos: misma versión' : `Nueva versión v${r.version}: las firmas anteriores no valen para ella`, r.sinCambios ? '' : 'warn'); refrescar(50); } catch (e) { toast(e.message, 'bad'); } });
  $('#copiar')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(c.texto); toast('Texto copiado', 'ok'); } catch { toast('No se pudo copiar', 'bad'); } });
  $('#anular')?.addEventListener('click', () => { const m = modal(String(h`<h2 style="font-size:19px">Anular ${id}</h2><label class="campo">Motivo<input id="am"></label><div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn peligro" id="aok">Anular</button></div>`)); $('#aok', m.el).onclick = async () => { try { await post(`/api/contratos/${id}/anular`, { motivo: $('#am', m.el).value }); m.cerrar(); refrescar(50); } catch (e) { toast(e.message, 'bad'); } }; });
  $$('[data-firma]').forEach((b) => b.addEventListener('click', () => { const m = modal(String(h`<h2 style="font-size:19px">Registrar la firma de: ${b.dataset.firma}</h2><p class="muted">La firma la hace una persona con poder suficiente (en beta, sin efectos jurídicos). Indica la referencia: notaría y protocolo, o el documento firmado.</p><label class="campo">Referencia<input id="fr" placeholder="Notaría de Palma, protocolo nº …"></label><div class="fila" style="margin-top:14px"><span class="sp"></span><button class="btn fant" data-cerrar>Cancelar</button><button class="btn" id="fok">Registrar</button></div>`)); $('#fok', m.el).onclick = async () => { try { await post(`/api/contratos/${id}/firmas`, { rol: b.dataset.firma, referencia: $('#fr', m.el).value }); m.cerrar(); toast('Firma registrada en el libro', 'ok'); refrescar(50); } catch (e) { toast(e.message, 'bad'); } }; }));
}

async function vSimulacion(id, { g, pinta }) {
  const s = await api('/api/contratos/simulaciones/' + id);
  const nom = (d) => ({ [s.roles.direccionYAprobador]: 'dirección (persona)', [s.roles.sociedad]: 'sociedad del proyecto', [s.roles.oraculo]: 'oráculo CUEVA', [s.contratos.custodia]: 'custodia', [s.contratos.participaciones]: 'participaciones', ...Object.fromEntries(s.participantes.map((p) => [p.direccion, p.nombre])) }[d] || corto(d, 6));
  const arg = (a) => Object.entries(a).map(([kk, v]) => `${kk}=${typeof v === 'string' && /^0x[0-9a-f]{40}$/i.test(v) ? nom(v) : typeof v === 'string' && v.length > 20 ? v.slice(0, 12) + '…' : v}`).join(' · ');
  pinta(g, h`<a href="#/contratos" class="btn fant peq" style="justify-self:start">${icon('atras', 's')} Contratos</a>
  <section class="card"><div class="fila sep wrap"><div><div class="fila"><span class="pill red">simulado · sin desplegar · sin auditar</span><span class="pill">cadena ${s.chainId} (local)</span></div><h2 style="font-size:24px;margin-top:8px">${s.id} · ${s.nombre}</h2><div class="dim" style="font-size:12.5px">${s.por} · ${fechaHora(s.ts)} · participantes: ${s.fuenteParticipantes}</div><div class="mono" style="font-size:11px;margin-top:4px">huella de los eventos ${s.huellaEventos}</div></div>
    <div class="metricas" style="min-width:420px"><div><b>${eurK(s.custodia.base)}</b><span>depositado</span></div><div><b>${eurK(s.custodia.liberado)}</b><span>liberado a la sociedad</span></div><div><b>${eurK(s.custodia.saldo)}</b><span>en custodia</span></div><div><b>${num(s.participaciones.emitidas)}</b><span>participaciones</span></div></div></div>
    <p class="dim" style="font-size:11.5px;margin:10px 0 0">${s.aviso} Saldo de la cuenta de la sociedad en el puente (bancario, simulado): ${eur(s.puente.saldoSociedadPuente)} · llamadas de capital: ${s.puente.llamadas}.</p></section>
  <section class="dos">
    <div class="card"><header>${icon('sello')}<h3>Hitos de la custodia</h3></header><table class="tabla"><thead><tr><th>Hito</th><th class="num">%</th><th>Estado</th><th>Evidencia del puente</th></tr></thead><tbody>${s.hitos.map((x) => h`<tr><td><b>${x.nombre}</b></td><td class="num">${num(x.pct, 1)}</td><td><span class="pill ${x.estado === 'liberado' ? 'mint' : x.estado === 'revertido' ? 'red' : 'amber'}">${x.estado}</span></td><td style="font-size:12px">${x.llamada ? h`llamada <span class="mono">${x.llamada}</span> conciliada · <span class="mono" title="${x.evidencia}">${x.evidencia.slice(0, 12)}…</span>` : h`<span class="dim">${x.motivo}</span>`}</td></tr>`)}</tbody></table>
      <div class="eti" style="margin-top:14px">Participantes</div><table class="tabla"><thead><tr><th>Inversor</th><th>Cuenta</th><th class="num">Aportado</th><th class="num">Participaciones</th><th>Bloqueo (reflexión)</th></tr></thead><tbody>${s.participantes.map((p) => h`<tr><td>${p.nombre}</td><td class="mono" title="${p.direccion}">${corto(p.direccion, 6)} <span class="dim" style="font-size:11px">${p.billetera}</span></td><td class="num">${eur(p.aportado)}</td><td class="num">${num(p.participaciones)}</td><td class="dim">${p.bloqueadoHasta ? fechaHora(p.bloqueadoHasta) : '—'}</td></tr>`)}</tbody></table></div>
    <div class="col g16">
      <div class="card"><header>${icon('escudo')}<h3>Reglas comprobadas (deben revertir)</h3></header>${s.reglas.map((x) => h`<div class="fila sep" style="font-size:12.5px;padding:6px 0;border-bottom:1px dashed var(--line)"><span>${x.que}</span><span class="pill ${x.ok ? 'mint' : 'red'}" title="${x.motivo || ''}">${x.ok ? 'revierte: ' + x.motivo : 'NO revierte'}</span></div>`)}</div>
      <div class="card"><header>${icon('personas')}<h3>Roles</h3></header>${Object.entries({ 'Dirección y aprobador (persona)': s.roles.direccionYAprobador, 'Sociedad del proyecto': s.roles.sociedad, 'Oráculo CUEVA': s.roles.oraculo, 'Custodia': s.contratos.custodia, 'Participaciones': s.contratos.participaciones, 'EURC (simulado)': s.contratos.eurc }).map(([n, d]) => h`<div class="dato"><span>${n}</span><b class="mono" style="font-size:11.5px">${corto(d, 8)}</b></div>`)}</div>
    </div>
  </section>
  <div class="card"><header>${icon('rayo')}<h3>Transacciones y eventos</h3><span class="sp"></span><span class="dim">${s.txs.length} transacciones · ${s.eventos.length} eventos</span></header>
    <section class="dos-igual"><div class="tabla-env" style="max-height:420px"><table class="tabla"><thead><tr><th>#</th><th>Contrato</th><th>Función</th><th>Desde</th><th>Resultado</th></tr></thead><tbody>${s.txs.map((t) => h`<tr><td class="mono">${t.bloque}</td><td>${t.contrato}</td><td class="mono">${t.fn}</td><td>${nom(t.desde)}</td><td>${t.ok ? h`<span class="pill mint">ok</span>` : h`<span class="pill red" title="${t.motivo}">revert: ${t.motivo}</span>`}</td></tr>`)}</tbody></table></div>
    <div class="tabla-env" style="max-height:420px"><table class="tabla"><thead><tr><th>#</th><th>Evento</th><th>Datos</th></tr></thead><tbody>${s.eventos.map((e) => h`<tr><td class="mono">${e.bloque}</td><td><b>${e.evento}</b><div class="dim" style="font-size:11px">${e.contrato}</div></td><td style="font-size:11.5px">${arg(e.args)}</td></tr>`)}</tbody></table></div></section></div>`);
}
