/* space.med · película v4 · guion por compases. Todo (cámara, textos, impactos y música) se sincroniza con este reloj. */
'use strict';
(() => {
const BPM = 100, B = 60 / BPM, BAR = 4 * B; // 0,6 s por pulso · 2,4 s por compás
const S = { // sección: [compás de inicio, compás de fin]
  intro: [0, 4], problema: [4, 10], mapa: [10, 16], santlluc: [16, 24], pizarro: [24, 30], cerebro: [30, 38],
  consejo: [38, 48], persona: [48, 51], plataforma: [51, 59], dinero: [59, 66], libro: [66, 70], cierre: [70, 76]
};
const t = (compas) => compas * BAR;
const sec = (n) => ({ ini: t(S[n][0]), fin: t(S[n][1]), dur: t(S[n][1]) - t(S[n][0]) });
const DUR = t(76);
// noche (1) o día (0) a lo largo de la película: la cámara nunca corta, la luz cambia dentro del plano
const NOCHE = [[0, 1], [t(10), 1], [t(15), 0.85], [t(17.2), 0], [t(30), 0], [t(31.6), 1], [t(48), 1], [t(59.0), 1], [t(60.4), 0], [t(66), 0], [t(68), 1], [DUR, 1]];
function noche(x) { for (let i = 1; i < NOCHE.length; i++) if (x <= NOCHE[i][0]) { const [a, va] = NOCHE[i - 1], [b, vb] = NOCHE[i]; const p = Math.max(0, Math.min(1, (x - a) / (b - a))), s = p * p * (3 - 2 * p); return va + (vb - va) * s; } return 1; }
window.GUION = { BPM, B, BAR, S, t, sec, DUR, noche, NOCHE };
})();
