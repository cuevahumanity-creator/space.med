// space.med · consola · «Elevadas a dirección»: los proyectos que una persona sube desde el Laboratorio de IAs.
// Reúne cada elevación con su propuesta en la cola, el proyecto simulado, lo que votaron los agentes y (v2) el consejo de
// expertos. Aprobar = el proyecto pasa a ESTUDIO de la plataforma; no abre inversión ni mueve dinero. Decide una persona.
import { api, h, icon, pct, num, rel, fechaHora, toast, ev } from '/space.med/plataforma-en-linea/comun/sm.js';
/** importes del laboratorio en euros (el eur() de sm.js trabaja en céntimos) */
const eur = (x) => num(Math.round(x || 0)) + ' €';

const COL = { pendiente: 'amber', aprobada: 'mint', rechazada: 'red' };
const VOTO = { 'a favor': 'mint', 'en contra': 'red', 'abstención': '' };

export async function vElevaciones({ g, pinta, puede, refrescar }) {
  const { elevaciones: L } = await api('/space.med/plataforma-en-linea/api/laboratorio/elevaciones');
  const pend = L.filter((e) => e.estado === 'pendiente'), hechas = L.filter((e) => e.estado !== 'pendiente');
  const k = (t, v, d, ic, dest) => h`<div class="card kpi ${dest ? 'destacada' : ''}">${icon(ic, 'fondo')}<div class="eti">${t}</div><div class="v">${v}</div><div class="d">${d}</div></div>`;
  pinta(g, h`
  <section class="kpis" style="grid-template-columns:repeat(3,1fr)">
    ${k('Esperan tu decisión', num(pend.length), 'elevadas desde el laboratorio', 'sello', true)}
    ${k('Aprobadas para estudio', num(hechas.filter((e) => e.estado === 'aprobada').length), 'pasan a estudio · no abren inversión', 'ok')}
    ${k('No aprobadas', num(hechas.filter((e) => e.estado === 'rechazada').length), 'vuelven al laboratorio', 'alerta')}
  </section>
  <div class="card" style="font-size:12.5px"><span class="dim">Cómo llega aquí un proyecto:</span> los agentes lo proponen, lo simulan, lo debaten y lo auditan; el comité y el consejo del laboratorio lo aprueban <b>dentro</b> del laboratorio; una persona de la dirección lo <b>eleva</b>; y aquí otra decisión humana lo aprueba o no. Todo es <b>simulación</b> ${ev('simulado')} hasta que la plataforma lo estudie con documentos reales.
    <a class="btn fant peq" href="/space.med/plataforma-en-linea/laboratorio/" target="_blank" style="margin-left:8px">${icon('orbita', 's')} Abrir el laboratorio</a></div>
  <section class="col" style="gap:14px">${pend.length ? pend.map((e) => tarjeta(e, puede())) : h`<div class="card vacio">${icon('ok')} No hay elevaciones pendientes. Se elevan desde el expediente de un proyecto aprobado en el laboratorio.</div>`}</section>
  <section class="card"><header>${icon('libro')}<h3>Decisiones tomadas</h3><span class="sp"></span><span class="dim" style="font-size:11.5px">en el libro de la plataforma y en el del laboratorio</span></header>
    ${hechas.length ? h`<div class="tabla-env"><table class="tabla"><thead><tr><th>Elevación</th><th>Proyecto</th><th class="num">Anual simulado</th><th>Decisión</th><th>Quién · cuándo</th><th>Nota</th></tr></thead><tbody>${hechas.map((e) => h`<tr>
      <td class="mono">${e.id}<div class="dim">${e.propuesta || ''}</div></td><td><b>${e.proyecto?.nombre || e.resumen?.nombre}</b><div class="dim" style="font-size:11px">${e.proyecto?.id || e.proyecto} · RC ${e.resumen?.rc || '—'}</div></td>
      <td class="num">${pct(e.resumen?.anual, 1)}</td><td><span class="pill ${COL[e.estado]}">${e.estado}</span></td><td class="dim" style="font-size:12px">${e.decididaPor || '—'}<br>${e.decididaEn ? fechaHora(e.decididaEn) : ''}</td><td style="font-size:12px">${e.notaDecision || '—'}</td></tr>`)}</tbody></table></div>` : h`<div class="vacio">Aún no se ha decidido ninguna.</div>`}
  </section>`);

  document.querySelectorAll('[data-elev]').forEach((b) => b.addEventListener('click', async () => {
    const card = b.closest('[data-tarjeta]'), aprobar = b.dataset.elev === 'aprobar';
    if (!b.dataset.seguro) { b.dataset.seguro = '1'; b.textContent = aprobar ? 'Confirmar: pasa a estudio (no abre inversión)' : 'Confirmar: no aprobar'; return; }
    const nota = card.querySelector('textarea').value.trim() || (aprobar ? 'Aprobado para estudio desde la consola' : 'No aprobado desde la consola');
    try {
      await api(`/space.med/plataforma-en-linea/api/propuestas/${b.dataset.prop}/${aprobar ? 'aprobar' : 'rechazar'}`, { metodo: 'POST', cuerpo: { nota } });
      toast(aprobar ? 'Aprobado: el proyecto pasa a estudio de la plataforma. Anotado en los dos libros.' : 'No aprobado: queda anotado y el laboratorio lo sabe.', aprobar ? 'ok' : 'warn', 6000);
      refrescar(200);
    } catch (err) { toast(err.message, 'bad'); }
  }));
}

function tarjeta(e, puede) {
  const p = e.proyecto, s = p?.sim || {}, r = e.resumen || {};
  const votos = p ? Object.entries(p.votos || {}) : [];
  const favor = votos.filter(([, v]) => v === 'a favor').length, contra = votos.filter(([, v]) => v === 'en contra').length;
  const c = p?.consejo;
  return h`<div class="card" data-tarjeta="${e.id}" style="border-left:3px solid var(--amber)">
    <div class="fila sep wrap"><div class="fila"><span class="pill amber">${icon('orbita', 's')} Laboratorio · elevación</span><b style="font-size:17px">${p?.nombre || r.nombre}</b></div>
      <span class="dim" style="font-size:11.5px">${e.id} · ${e.propuesta || 'sin propuesta en la cola'} · elevado por ${e.por} <span data-rel="${e.ts}">${rel(e.ts)}</span></span></div>
    <div class="grid" style="grid-template-columns:1.2fr 1fr;gap:16px;margin-top:10px">
      <div style="font-size:13px">
        <div><span class="dim">Parcela</span> RC <b class="mono">${r.rc || p?.terreno?.rc || '—'}</b> · ${num(p?.terreno?.superficie)} m² · ${p?.terreno?.municipio || p?.terreno?.zonaNombre || ''} ${ev(p?.terreno?.evidencia || 'documentado', 'Catastro')}</div>
        ${p ? h`<div><span class="dim">Casa</span> ${p.n} × «${p.modelo.nombre}» (${p.modelo.familia}) · ${num(p.modelo.construida, 0)} m²</div>
        <div><span class="dim">Economía</span> venta ${eur(p.ventaM2)}/m² · obra ${eur(p.costSqm)}/m² · capital ${pct(p.equityPct, 0)} del coste · préstamo al ${num(p.rate, 2)} %</div>` : ''}
        <div class="fila" style="gap:16px;margin-top:8px;flex-wrap:wrap">
          <div><div class="eti">anual conjunto</div><b style="font-size:20px">${pct(s.anual ?? r.anual, 1)}</b></div>
          <div><div class="eti">CVaR 5 %</div><b style="font-size:20px">${pct(s.cvar5 ?? r.cvar5, 1)}</b></div>
          <div><div class="eti">P(pérdida)</div><b style="font-size:20px">${pct(s.probPerdida ?? r.probPerdida, 1)}</b></div>
          <div><div class="eti">capital + préstamo</div><b style="font-size:20px">${eur(s.aportado ?? r.aportado)}</b></div>
        </div>
        <div class="dim" style="font-size:11px;margin-top:4px">Monte Carlo ${num(s.nSim || 0)} escenarios sobre el motor del dossier y el Puente ${ev('simulado')} · huella <span class="mono">${(r.huellaSimulacion || '').slice(0, 16)}…</span></div>
        ${e.nota ? h`<div style="margin-top:6px"><span class="dim">Nota al elevar:</span> ${e.nota}</div>` : ''}
        ${p ? h`<a class="btn fant peq" style="margin-top:8px" href="/space.med/plataforma-en-linea/laboratorio/#${p.id}" target="_blank">${icon('orbita', 's')} Ver el expediente completo en el laboratorio</a>` : ''}
      </div>
      <div style="font-size:12.5px">
        <div><b>Comité de agentes</b> ${p?.comite ? h`<span class="pill ${p.comite.aprobado ? 'mint' : 'red'}">${p.comite.aprobado ? 'aprobado' : 'rechazado'}</span> <span class="dim">${favor} a favor · ${contra} en contra</span>` : h`<span class="dim">—</span>`}</div>
        <div class="fila" style="flex-wrap:wrap;gap:4px;margin:4px 0">${votos.map(([a, v]) => h`<span class="pill ${VOTO[v] || ''}" style="font-size:10.5px">${a}: ${v}</span>`)}</div>
        ${c ? h`<div style="margin-top:6px"><b>Consejo de expertos</b> <span class="pill ${c.veredicto === 'definitiva' ? 'mint' : c.veredicto === 'condicionada' ? 'amber' : 'red'}">${c.veredicto === 'definitiva' ? 'aprobación definitiva' : c.veredicto === 'condicionada' ? 'aprobación condicionada' : 'rechazo'}</span>
          ${c.condiciones?.length ? h`<div class="dim" style="font-size:11.5px">Condiciones: ${c.condiciones.join(' · ')}</div>` : ''}</div>` : ''}
        ${p?.auditoria ? h`<div style="margin-top:6px"><b>Auditoría</b> <span class="pill ${p.auditoria.veredicto === 'no conforme' ? 'red' : 'violet'}">${p.auditoria.veredicto}</span>
          <div class="dim" style="font-size:11.5px">${p.auditoria.hallazgos.slice(0, 4).map((x) => x.texto).join(' · ')}</div></div>` : ''}
        ${p?.campana ? h`<div style="margin-top:6px"><b>Campaña simulada</b> <span class="dim">${p.campana.resultado || p.campana.estado}</span></div>` : ''}
      </div>
    </div>
    ${puede && e.propuesta ? h`<div class="fila" style="gap:8px;margin-top:12px;align-items:flex-end;flex-wrap:wrap">
      <textarea placeholder="Nota de la decisión (queda en el libro)" rows="2" style="flex:1;min-width:240px;resize:vertical"></textarea>
      <button class="btn fant peq" data-elev="rechazar" data-prop="${e.propuesta}">No aprobar</button>
      <button class="btn ok peq" data-elev="aprobar" data-prop="${e.propuesta}">${icon('ok', 's')} Aprobar para estudio</button></div>
      <div class="dim" style="font-size:11px;margin-top:4px">Decide una persona de la dirección. Aprobar no abre inversión ni mueve dinero: el proyecto pasa a estudio con documentos reales.</div>`
      : h`<div class="dim" style="font-size:11.5px;margin-top:10px">${e.propuesta ? 'Solo lectura (perfil de auditoría).' : 'Esta elevación se hizo sin la plataforma conectada: decídela desde el laboratorio.'}</div>`}
  </div>`;
}
