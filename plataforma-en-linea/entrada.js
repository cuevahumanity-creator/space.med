// Entrada de space.med: la casa EDRO se monta sola recorriendo los estados del Manager (C01 → C08) y vuelve a empezar.
import { casaIso, aplicarTema, faseDeEstado, FASE_NOMBRE, num } from '/space.med/plataforma-en-linea/comun/sm.js';
aplicarTema();
const ORD = ['NO_ASIGNADA', 'ASIGNADA', 'EN_FABRICACION', 'FABRICADA', 'EN_TRAZABILIDAD', 'PLAZA_ASIGNADA', 'EN_ALMACEN_FABRICA', 'PLANIFICADA', 'POR_CARGAR', 'EN_CARGA', 'CARGADA', 'EN_TRANSPORTE', 'EN_OBRA', 'RECEPCION_CONFIRMADA_POR_OPERARIO', 'POR_DESCARGAR', 'EN_MONTAJE', 'MONTADA', 'CERTIFICADA'];
// kit de una casa de 7,5 × 9 m y dos plantas: 22 muros (11 por planta) + 3 bandas de cubierta
const kit = [...Array.from({ length: 22 }, (_, i) => ({ tipo: 'muro', nivel: 'P' + (i < 11 ? 0 : 1), retardo: (i % 11) * 0.9 + (i < 11 ? 0 : 6) })), ...[0, 1, 2].map((i) => ({ tipo: 'cubierta', nivel: 'cubierta', retardo: 14 + i * 1.2 }))];
let t = 0;
const casa = document.getElementById('casa'), fase = document.getElementById('fase');
function cuadro() {
  t += 0.35; if (t > 44) t = -6;
  const piezas = kit.map((k) => ({ ...k, estado: ORD[Math.max(0, Math.min(17, Math.floor(t - k.retardo)))] }));
  casa.innerHTML = String(casaIso({ ancho: 7.5, fondo: 9, plantas: 2, piezas, tam: Math.min(430, innerWidth - 60) }));
  const media = Math.round(piezas.reduce((a, p) => a + ORD.indexOf(p.estado), 0) / piezas.length);
  const f = faseDeEstado(ORD[media]);
  fase.textContent = media === 0 ? 'C01 · plano' : `${f} · ${FASE_NOMBRE[f]}`;
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(cuadro, 140); else t = 30;
cuadro();
fetch('/space.med/plataforma-en-linea/api/salud').then((r) => r.json()).then((s) => { document.getElementById('salud').textContent = `v${s.version} · libro ${num(s.libro.asientos)} asientos · ${s.libro.sellos} sellos · motor ${s.motor.activo ? 'simulando' : 'parado'}`; }).catch(() => { document.getElementById('vivo').classList.add('off'); });
