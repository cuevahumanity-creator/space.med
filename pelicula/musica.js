/* space.med · película v4 · banda sonora a 100 BPM construida por compases (WebAudio, determinista).
   Progresión Dm – B♭ – F – C; intensidad por sección; subidas antes de cada sección y golpes en los momentos clave. */
'use strict';
(() => {
const G = window.GUION, { B, BAR, t } = G;
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
const ACORDES = [[38, 50, 53, 57, 62], [34, 50, 53, 58, 62], [41, 53, 57, 60, 65], [36, 52, 55, 60, 64]]; // Dm, B♭, F, C (2 compases cada uno)
const acordeEn = (compas) => ACORDES[Math.floor(compas / 2) % 4];
// intensidad por compás: 0 calma · 1 pulso · 2 groove · 3 pleno
const NIVEL = (c) => c < 2 ? 0 : c < 4 ? 0.5 : c < 10 ? 1 : c < 16 ? 2 : c < 24 ? 2 : c < 30 ? 2 : c < 38 ? 3 : c < 44 ? 1 : c < 48 ? 2 : c < 51 ? 0.5 : c < 59 ? 2 : c < 66 ? 3 : c < 70 ? 2 : c < 74 ? 3 : 0;
const ARPEGIO = (c) => (c >= 30 && c < 38) || (c >= 51 && c < 59) || (c >= 70 && c < 74);
const IMPACTOS = [4, 10, 16, 24, 30, 38, 48, 51, 59, 66, 70]; // primer pulso de cada sección
const CAMPANAS = [[t(21.5), 69], [t(27), 76], [t(34), 77], [t(46.75), 81], [t(49.5), 76], [t(62), 79], [t(71), 84], [t(72.5), 79]];
const GOLPES = [t(46.75), t(72)]; // DEFINITIVA · logotipo final

function programa() {
  const ev = [];
  for (let c = 0; c < 76; c++) {
    const t0 = t(c), n = NIVEL(c), ac = acordeEn(c);
    if (c % 2 === 0) ev.push({ t: t0, d: 2 * BAR + 0.4, tipo: 'pad', notas: ac.slice(1), brillo: n });
    if (n >= 0.5) ev.push({ t: t0, d: BAR, tipo: 'bajo', f: N(ac[0]), n });
    for (let p = 0; p < 4; p++) { const tp = t0 + p * B;
      if (c < 4) { if (c >= 1) ev.push({ t: tp, tipo: 'latido', v: 0.25 + c * 0.12 }); continue; }
      if (n >= 1) ev.push({ t: tp, tipo: 'bombo', v: n >= 3 ? 1 : 0.8 });
      if (n >= 2 && (p === 1 || p === 3)) ev.push({ t: tp, tipo: 'palma' });
      if (n >= 1) { ev.push({ t: tp + B / 2, tipo: 'charles', v: n >= 2 ? 1 : 0.6 }); if (n >= 2) ev.push({ t: tp, tipo: 'charles', v: 0.45 }); }
      if (ARPEGIO(c)) { const arp = [ac[2], ac[3], ac[4], ac[3] + 12]; for (let s = 0; s < 4; s++) ev.push({ t: tp + s * B / 4, tipo: 'pluck', f: N(arp[(p * 4 + s) % 4] + 12), v: s % 2 ? 0.5 : 1 }); }
    }
  }
  for (const c of IMPACTOS) { ev.push({ t: t(c) - 2 * BAR, d: 2 * BAR, tipo: 'subida' }); ev.push({ t: t(c), tipo: 'impacto', fuerte: c === 4 || c === 30 || c === 66 }); }
  for (const g of GOLPES) ev.push({ t: g, tipo: 'impacto', fuerte: true });
  for (const [tc, nota] of CAMPANAS) ev.push({ t: tc, tipo: 'campana', f: N(nota) });
  return ev.filter((e) => e.t >= 0).sort((a, b) => a.t - b.t);
}

function crearMezcla(ctx, destino) {
  const master = ctx.createGain(); master.gain.value = 0.85;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.2; master.connect(comp); comp.connect(destino);
  const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 3.4), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = rnd() * Math.pow(1 - i / len, 2.4); }
  rev.buffer = ir; const revG = ctx.createGain(); revG.gain.value = 0.3; rev.connect(revG); revG.connect(master);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(); }
  // bus de ritmo con «sidechain» simulado sobre el pad
  const padBus = ctx.createGain(); padBus.gain.value = 1; padBus.connect(master); padBus.connect(rev);
  return { master, rev, ruido, padBus };
}

function sonar(ctx, mezcla, desde, cuando = ctx.currentTime + 0.05) {
  const fuentes = [], { master, rev, ruido, padBus } = mezcla, at = (x) => cuando + (x - desde);
  const osc = (tipo, f, a, b) => { const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.start(a); o.stop(b + 0.05); fuentes.push(o); return o; };
  const ruidoSrc = (a, b) => { const r = ctx.createBufferSource(); r.buffer = ruido; r.loop = true; r.start(a); r.stop(b + 0.05); fuentes.push(r); return r; };
  for (const e of programa()) {
    const fin0 = e.t + (e.d || 2.5); if (fin0 < desde || (!e.d && e.t < desde)) continue;
    const a = Math.max(at(e.t), cuando), dur = e.d ? e.d - Math.max(0, desde - e.t) : 0, b = a + dur;
    switch (e.tipo) {
      case 'pad': { const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.setValueAtTime(600 + e.brillo * 500, a); lp.frequency.linearRampToValueAtTime(900 + e.brillo * 700, b);
        g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.045, a + 0.8); g.gain.setValueAtTime(0.045, b - 0.6); g.gain.linearRampToValueAtTime(0.0001, b); lp.connect(g); g.connect(padBus);
        for (const n of e.notas) for (const det of [-8, 8]) { const o = osc('sawtooth', N(n), a, b); o.detune.value = det; o.connect(lp); } break; }
      case 'bajo': { const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; g.connect(master); lp.connect(g);
        for (let k = 0; k < 8; k++) { const ta = a + k * B / 2; if (ta >= b) break; const o = osc('sawtooth', e.f * (k % 4 === 3 ? 2 : 1), ta, ta + B / 2); const gk = ctx.createGain(); gk.gain.setValueAtTime(0.0001, ta); gk.gain.linearRampToValueAtTime(0.16 * (e.n >= 2 ? 1 : 0.7), ta + 0.01); gk.gain.exponentialRampToValueAtTime(0.0001, ta + B / 2 - 0.02); o.connect(gk); gk.connect(lp); } break; }
      case 'latido': case 'bombo': { const g = ctx.createGain(), o = osc('sine', 120, a, a + 0.5); o.frequency.setValueAtTime(e.tipo === 'latido' ? 80 : 130, a); o.frequency.exponentialRampToValueAtTime(40, a + 0.22);
        g.gain.setValueAtTime((e.tipo === 'latido' ? 0.5 : 0.6) * (e.v ?? 1), a); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.45); o.connect(g); g.connect(master);
        if (e.tipo === 'bombo') { padBus.gain.setValueAtTime(0.45, a); padBus.gain.linearRampToValueAtTime(1, a + 0.28); } break; }
      case 'palma': { const r = ruidoSrc(a, a + 0.2), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 0.9; const g = ctx.createGain(); g.gain.setValueAtTime(0.18, a); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.16); r.connect(bp); bp.connect(g); g.connect(master); g.connect(rev); break; }
      case 'charles': { const r = ruidoSrc(a, a + 0.08), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 8000; const g = ctx.createGain(); g.gain.setValueAtTime(0.05 * e.v, a); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.05); r.connect(hp); hp.connect(g); g.connect(master); break; }
      case 'pluck': { const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; g.gain.setValueAtTime(0.03 * e.v, a); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.3); osc('triangle', e.f, a, a + 0.32).connect(lp); lp.connect(g); g.connect(master); g.connect(rev); break; }
      case 'subida': { const r = ruidoSrc(a, b), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(300, a); bp.frequency.exponentialRampToValueAtTime(6000, b);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.09, b - 0.02); g.gain.linearRampToValueAtTime(0.0001, b + 0.02); r.connect(bp); bp.connect(g); g.connect(master); g.connect(rev); break; }
      case 'impacto': { const g = ctx.createGain(), o = osc('sine', 70, a, a + 2.6); o.frequency.setValueAtTime(e.fuerte ? 90 : 75, a); o.frequency.exponentialRampToValueAtTime(34, a + 1.8); g.gain.setValueAtTime(e.fuerte ? 0.75 : 0.45, a); g.gain.exponentialRampToValueAtTime(0.0001, a + 2.4); o.connect(g); g.connect(master); g.connect(rev);
        const r = ruidoSrc(a, a + 1.6), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4000; const gc = ctx.createGain(); gc.gain.setValueAtTime(e.fuerte ? 0.16 : 0.09, a); gc.gain.exponentialRampToValueAtTime(0.0001, a + 1.5); r.connect(hp); hp.connect(gc); gc.connect(master); gc.connect(rev); break; }
      case 'campana': { for (const [m, v] of [[1, 0.08], [2.76, 0.028], [5.4, 0.012]]) { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a + 2.8); osc('sine', e.f * m, a, a + 2.9).connect(g); g.connect(master); g.connect(rev); } break; }
    }
  }
  return fuentes;
}
window.MUSICA = { programa, crearMezcla, sonar };
})();
