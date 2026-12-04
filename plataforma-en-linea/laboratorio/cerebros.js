// space.med · Laboratorio: panel «Cerebros» (local o Claude por agente, modelo, esfuerzo, gasto, tope y estado de la clave).
// La clave nunca llega al navegador: el servidor solo dice si está presente y de dónde sale.
import { h, esc, $, toast, num } from '/space.med/plataforma-en-linea/comun/sm.js';

const usd = (x, d = 4) => num(x || 0, d) + ' $';
let pendiente = null; // { id, cerebro }: confirmación en dos pasos

export function pintarCerebros(C, { puedeDecidir, persona, cambiar }) {
  const caja = $('#cerebros'); if (!caja || !C) return;
  const pct = C.topeUsd ? Math.min(100, (100 * C.gastoUsd) / C.topeUsd) : 100;
  const estadoGen = C.disponible ? h`<span class="pill mint">Claude disponible</span>` : C.clave.presente ? h`<span class="pill amber">Claude en pausa</span>` : h`<span class="pill">sin clave · todos con cerebro local</span>`;
  caja.innerHTML = String(h`
  <div class="cer-cab">
    <div class="cer-k"><span class="eti">Clave de Anthropic</span><b class="${C.clave.presente ? 'ok' : 'warn'}">${C.clave.presente ? 'presente' : 'ausente'}</b><span class="dim">${C.clave.presente ? C.clave.fuente : 'nunca se muestra su valor'}</span></div>
    <div class="cer-k"><span class="eti">Gasto · tope</span><b>${usd(C.gastoUsd)} de ${num(C.topeUsd, 2)} $</b><div class="barra"><i style="width:${pct}%;${pct >= 100 ? 'background:var(--red)' : ''}"></i></div></div>
    <div class="cer-k"><span class="eti">Llamadas</span><b>${num(C.llamadas)}</b><span class="dim">${num(C.llamadasHora)}/${num(C.maxLlamadasHora)} esta hora · ${num(C.errores)} errores</span></div>
    <div class="cer-k"><span class="eti">Conexión</span><b>${C.transporte}</b><span class="dim">${C.servidor} · API ${C.versionApi}</span></div>
    <div class="cer-k">${estadoGen}${C.motivo ? h`<span class="dim" style="margin-top:4px">${C.motivo}</span>` : ''}${C.ultimoError ? h`<span class="warn" style="font-size:11px;margin-top:4px">Último error: ${C.ultimoError}</span>` : ''}</div>
  </div>
  <table class="tabla cer-tabla"><thead><tr><th>Agente</th><th>Cerebro</th><th>Modelo · esfuerzo</th><th class="num">Gasto</th><th class="num">Llamadas</th><th>Último cambio (aprueba)</th>${puedeDecidir ? h`<th>Asignar</th>` : ''}</tr></thead><tbody>
  ${C.agentes.map((a) => {
    const espera = a.cerebro === 'claude' && !C.disponible;
    const conf = pendiente && pendiente.id === a.id;
    return h`<tr><td><span class="ag-chip" style="cursor:default"><span class="av" style="background:${a.color}">${a.nombre[0]}</span>${a.nombre} <span class="dim">${a.titulo.split(' (')[0]}</span></span></td>
      <td>${a.cerebro === 'claude' ? h`<span class="pill ${espera ? 'amber' : 'mint'}">Claude${espera ? ' · usa el local mientras' : ''}</span>` : h`<span class="pill">local</span>`}</td>
      <td class="mono">${a.plan.modelo} · ${a.plan.esfuerzo}<div class="dim" style="font-family:inherit;font-size:10.5px">${a.plan.porque}</div></td>
      <td class="num">${usd(a.uso.gastoUsd)}</td><td class="num">${num(a.uso.llamadas)}${a.uso.errores ? h` <span class="warn">(${a.uso.errores} err.)</span>` : ''}</td>
      <td class="dim" style="font-size:11.5px">${a.cambio ? h`${a.cambio.de} → ${a.cambio.a} · ${a.cambio.por} · ${new Date(a.cambio.ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : '—'}</td>
      ${puedeDecidir ? h`<td>${conf ? h`<button class="btn peq" data-cer-ok="${a.id}">Confirmar ${pendiente.cerebro} (aprueba ${persona})</button> <button class="btn fant peq" data-cer-no="1">Cancelar</button>`
        : h`<div class="segm"><button class="${a.cerebro === 'local' ? 'on' : ''}" data-cer-ag="${a.id}" data-cer="local">Local</button><button class="${a.cerebro === 'claude' ? 'on' : ''}" data-cer-ag="${a.id}" data-cer="claude">Claude</button></div>`}</td>` : ''}</tr>`;
  })}</tbody></table>
  <div class="cer-pie">
    <div><b>Cómo activarlos</b> (en tu consola, desde la carpeta <span class="mono">space-med</span>; la clave no se ve al pegarla y nunca se escribe en esta página):
      <ol><li><span class="mono">${C.instrucciones.guardar}</span> → pega la clave, elige el tope y qué agentes usan Claude (tú apruebas: queda en el libro).</li>
      <li>El laboratorio la lee solo en unos segundos. Comprueba aquí «Clave: presente».</li>
      <li>Para cambiar el tope: <span class="mono">${C.instrucciones.tope}</span> · ver el estado: <span class="mono">${C.instrucciones.estado}</span> · retirar la clave: <span class="mono">${C.instrucciones.quitar}</span></li></ol></div>
    <div class="dim"><b>Estrategia:</b> un solo modelo (${C.modelo}) para todos y el ahorro en el esfuerzo: «high» para quien puede vetar (auditor y cumplimiento), «low» para el resto. Antes de cada llamada se reserva el peor caso; al llegar al tope el cerebro se apaga y vuelve el local. Cada llamada, gasto, error y cambio de cerebro queda en el libro del laboratorio.</div>
  </div>`);
  caja.querySelectorAll('[data-cer-ag]').forEach((b) => b.addEventListener('click', () => {
    const a = C.agentes.find((x) => x.id === b.dataset.cerAg); if (a.cerebro === b.dataset.cer) return;
    pendiente = { id: a.id, cerebro: b.dataset.cer }; pintarCerebros(C, { puedeDecidir, persona, cambiar });
  }));
  caja.querySelector('[data-cer-no]')?.addEventListener('click', () => { pendiente = null; pintarCerebros(C, { puedeDecidir, persona, cambiar }); });
  caja.querySelector('[data-cer-ok]')?.addEventListener('click', async () => {
    const p = pendiente; pendiente = null;
    try { await cambiar(p.id, p.cerebro); toast(`Cerebro de ${esc(p.id)}: ${p.cerebro}. Anotado en el libro (aprueba ${esc(persona)}).`, 'ok'); } catch (e) { toast(e.message, 'bad'); }
  });
}
