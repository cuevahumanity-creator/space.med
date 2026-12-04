// Los agentes «cavernarios» del laboratorio y su CEREBRO LOCAL (algorítmico, siempre activo, sin coste).
// Cada agente tiene un rol, unos rasgos que evolucionan con los resultados (aprende de las auditorías y de las campañas),
// experiencia y un cerebro: «local» por defecto o «claude» (opcional, con tope de gasto; si falla o se agota, vuelve al local).
// Las cifras de sus intervenciones salen SIEMPRE del simulador y del libro, nunca se inventan.

export const AGENTES_BASE = [
  { id: 'ona', nombre: 'Ona', rol: 'exploradora', titulo: 'Exploradora de suelo', color: '#3fb68b', icono: 'mapa',
    lema: 'Sin parcela con referencia catastral no hay proyecto.', rasgos: { audacia: 0.5, rigor: 0.7, optimismo: 0.5 } },
  { id: 'bru', nombre: 'Bru', rol: 'arquitecto', titulo: 'Arquitecto (motor del generador)', color: '#5b8def', icono: 'casa',
    lema: 'La casa tiene que caber en la parcela y en la trama.', rasgos: { audacia: 0.5, rigor: 0.6, optimismo: 0.6 } },
  { id: 'vera', nombre: 'Vera', rol: 'financiera', titulo: 'Financiera (evolución y Monte Carlo)', color: '#e0a030', icono: 'grafica',
    lema: 'Primero la cola de riesgo; luego la media.', rasgos: { audacia: 0.55, rigor: 0.6, optimismo: 0.55 } },
  { id: 'telm', nombre: 'Telm', rol: 'auditor', titulo: 'Auditor', color: '#9b7be8', icono: 'sello',
    lema: 'Cada cifra con su fuente y su evidencia.', rasgos: { audacia: 0.2, rigor: 0.9, optimismo: 0.35 } },
  { id: 'lia', nombre: 'Lia', rol: 'compliance', titulo: 'Abogada y cumplimiento', color: '#e5655b', icono: 'escudo',
    lema: 'Lectura de diseño, no asesoramiento jurídico: validar con abogado y CNMV.', rasgos: { audacia: 0.25, rigor: 0.85, optimismo: 0.4 } },
  { id: 'pau', nombre: 'Pau', rol: 'marketing', titulo: 'Marketing y captación', color: '#e86fb0', icono: 'rayo',
    lema: 'Contar la evidencia, no prometer rentabilidades.', rasgos: { audacia: 0.7, rigor: 0.45, optimismo: 0.75 } },
  { id: 'neura', nombre: 'Neura', rol: 'red', titulo: 'Custodia de la red neuronal', color: '#41b8d5', icono: 'cubo',
    lema: 'La red criba; Monte Carlo decide.', rasgos: { audacia: 0.4, rigor: 0.7, optimismo: 0.5 } },
  // —— v2 (3-dic-2026): equipo ampliado ——
  { id: 'roc', nombre: 'Roc', rol: 'cueva', titulo: 'Especialista CUEVA (sistema y generador)', color: '#c8a26b', icono: 'capas',
    lema: 'Si no se fabrica, se traza y se libera por evidencia, no es CUEVA.', rasgos: { audacia: 0.4, rigor: 0.8, optimismo: 0.5 } },
  { id: 'nil', nombre: 'Nil', rol: 'procesos', titulo: 'Tecnología y procesos', color: '#6fc3a0', icono: 'ajustes',
    lema: 'El plazo es riesgo: fábrica, transporte y montaje.', rasgos: { audacia: 0.4, rigor: 0.75, optimismo: 0.45 } },
  { id: 'mar', nombre: 'Mar', rol: 'mercado', titulo: 'Tendencias de mercado e inversión', color: '#f2c14e', icono: 'grafica',
    lema: 'Un precio sin fuente es una opinión.', rasgos: { audacia: 0.55, rigor: 0.65, optimismo: 0.55 } },
  { id: 'gil', nombre: 'Gil', rol: 'critico', titulo: 'Auditor crítico (equipo rojo)', color: '#ff5d73', icono: 'alerta',
    lema: 'Mi trabajo es encontrar cómo se rompe.', rasgos: { audacia: 0.2, rigor: 0.95, optimismo: 0.2 } },
  // 0.8 · observatorio del Notariado: lo escriturado, sus tendencias y el cruce con la oferta de los portales (no vota)
  { id: 'nora', nombre: 'Nora', rol: 'observatorio', titulo: 'Observatorio del Notariado (escriturado y tendencias)', color: '#f2c14e', icono: 'tendencia',
    lema: 'Lo que se firma ante notario manda sobre lo que se anuncia.', rasgos: { audacia: 0.3, rigor: 0.9, optimismo: 0.4 } }
];
export const BASE_RASGOS = Object.fromEntries(AGENTES_BASE.map((a) => [a.id, { ...a.rasgos }]));

const nf = (d) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
export const pct = (x, d = 1) => nf(d).format((x || 0) * 100) + ' %';
export const eur = (x) => nf(0).format(Math.round(x || 0)) + ' €';
export const num = (x, d = 0) => nf(d).format(x || 0);

/** voto ponderado del comité: cada agente vota a favor / en contra / abstención; auditor y cumplimiento pueden vetar */
export const VOTOS = ['a favor', 'en contra', 'abstención'];

/**
 * Intervención del cerebro local en el debate de un proyecto. ctx = { p (proyecto), lab (resumen del laboratorio) }.
 * Devuelve { texto, voto, motivos[], cerebro: 'local' }.
 */
export function intervenirLocal(agente, { p, lab }) {
  const g = p.genoma, s = p.simulacion || g.mc, t = p.terreno, R = agente.rasgos;
  const motivos = [];
  let voto = 'a favor', texto = '';
  switch (agente.rol) {
    case 'financiera': {
      const umbral = 0.08 + 0.04 * R.rigor;
      texto = `Monte Carlo (${num(s.nSim)} escenarios): rentabilidad anual del conjunto de inversores ${pct(s.anual)} (capital ${pct(s.anualCapital)}), percentil 5 ${pct(s.p5)}, CVaR 5 % ${pct(s.cvar5)} y P(pérdida) ${pct(s.probPerdida)}. Aportan ${eur(s.aportado)} entre capital y préstamo.`;
      if (s.anual < umbral) { voto = 'en contra'; motivos.push(`rentabilidad por debajo de mi umbral (${pct(umbral)})`); }
      if (s.cvar5 < -0.03) { voto = 'en contra'; motivos.push('cola de pérdidas demasiado gruesa'); }
      if (!motivos.length) motivos.push('la cola de riesgo aguanta y la media compensa');
      break;
    }
    case 'arquitecto': {
      const m = g.modelo;
      const ocup = (m.huella * g.n) / t.superficie, edif = (m.construida * g.n) / t.superficie;
      texto = `«${m.nombre}» (${m.familia}): ${num(m.construida, 1)} m² construidos, huella ${num(m.huella, 1)} m², ${m.dormitorios} dormitorios; ${g.n} vivienda${g.n > 1 ? 's' : ''} sobre ${num(t.superficie)} m² → ocupación ${pct(ocup, 0)} y ${num(edif, 2)} m²/m². Coste del generador ${eur(m.costeM2)}/m², obra prevista ${eur(g.costSqm)}/m².`;
      if (ocup > 0.4 || edif > 0.7) { voto = 'en contra'; motivos.push('no cabe con los límites de trabajo (40 % y 0,7 m²/m²)'); }
      else motivos.push('cabe en la parcela con holgura; el planeamiento real está por validar');
      break;
    }
    case 'auditor': {
      const a = p.auditoria;
      texto = a ? `Auditoría: ${a.veredicto}. ${a.hallazgos.length ? 'Hallazgos: ' + a.hallazgos.map((h) => h.texto).join(' · ') : 'Sin hallazgos.'}` : 'Pendiente de mi auditoría: recalcularé con otra semilla y revisaré fuentes y evidencias.';
      if (a?.veredicto === 'no conforme') { voto = 'en contra'; motivos.push('auditoría no conforme'); }
      else if (!a) { voto = 'abstención'; motivos.push('aún sin auditar'); }
      else motivos.push('cifras reproducibles y con evidencia declarada');
      break;
    }
    case 'compliance': {
      const c = p.cumplimiento || revisarCumplimiento(p);
      texto = `Cumplimiento (lectura de diseño, no asesoramiento jurídico): ${c.map((x) => x.texto).join(' · ')}`;
      if (c.some((x) => x.nivel === 'veto')) { voto = 'en contra'; motivos.push('hay un impedimento'); }
      else motivos.push('sin impedimentos; quedan puntos a validar con abogado');
      break;
    }
    case 'marketing': {
      texto = `Para captar ${eur(s.aportado)} propondría contar ${t.rc ? `la parcela con su referencia catastral (${t.rc})` : 'que la parcela todavía es simulada (sin ella no sale del laboratorio)'}, la casa «${g.modelo.nombre}» y la liberación por evidencia CUEVA. Nada de prometer el ${pct(s.anual, 0)}: es una simulación.`;
      if (s.probPerdida > 0.1) { voto = 'abstención'; motivos.push('difícil de contar con tanta probabilidad de pérdida'); }
      else if (s.anual < 0.08) { voto = 'abstención'; motivos.push('poco atractivo para captar frente a otros proyectos'); }
      else motivos.push('historia clara y verificable');
      break;
    }
    case 'red': {
      const pr = p.prediccionRed;
      texto = pr ? `La red (${lab.red.arquitectura.join('-')}) predijo ${pct(pr.anual)} anual y P(pérdida) ${pct(pr.probPerdida)}; Monte Carlo dice ${pct(s.anual)} y ${pct(s.probPerdida)}. Error: ${num(Math.abs(pr.anual - s.anual) * 100, 1)} puntos.` : 'La red no había cribado este candidato (lo propuso alguien de fuera o la red aún no era fiable).';
      voto = 'abstención'; motivos.push('la red criba, no decide');
      break;
    }
    case 'cueva': {
      const C = p.analisis?.cueva;
      if (!C) { texto = 'Sin análisis todavía: lo pediré antes de votar.'; voto = 'abstención'; motivos.push('falta el análisis'); break; }
      texto = `Sistema CUEVA: «${g.modelo.nombre}» (${C.familia}) × ${g.n}. Obra ${eur(C.obraTotal)} que se libera por tramos: ${C.tramos.map((x) => `${x.tramo} ${eur(x.importe)}${x.puerta ? ` (puerta ${x.puerta})` : ''}`).join(' · ')}.${C.plazoGenerador ? ` Plazo del generador: ${num(C.plazoGenerador)} meses.` : ''}`;
      if (!C.encaja) { voto = 'en contra'; motivos.push(...C.motivos); } else motivos.push('se fabrica, se traza pieza a pieza y se libera por evidencia');
      break;
    }
    case 'procesos': {
      const P = p.analisis?.procesos;
      if (!P) { texto = 'Sin análisis de procesos todavía.'; voto = 'abstención'; motivos.push('falta el análisis'); break; }
      const Lg = P.logistica;
      texto = `Procesos: obra a ${eur(P.obraM2)}/m² sobre una referencia regional de ${eur(P.obraRefM2)}/m² (${P.evidenciaObra}: ${P.fuenteObra}). Calendario del dossier ${num(P.mesesDossier)} meses${P.plazoGenerador ? `, obra del generador ${num(P.plazoGenerador)}` : ''}; 6 meses de retraso cambian la rentabilidad en ${num(P.retrasoDelta * 100, 1)} puntos${P.retrasoPierde ? ' y llevan a pérdida' : ''}.${Lg ? ` Logística: ${num(Lg.toneladas, 1)} t de piezas (${Lg.pesoEvidencia}) → ${Lg.camiones} camiones desde ${Lg.nodo} (${Lg.estado}, ~${num(Lg.km)} km${Lg.mar ? ', con travesía marítima' : ''}).` : ''} Carga del laboratorio: ${P.carga} proyectos en curso.`;
      if (P.retrasoPierde) { voto = 'en contra'; motivos.push('un retraso de 6 meses lleva a pérdida'); }
      else if (P.evidenciaObra === 'concepto') { voto = 'abstención'; motivos.push('coste de obra sin presupuesto en esta región'); }
      else if (P.plazoGenerador && P.plazoGenerador > P.mesesDossier) { voto = 'abstención'; motivos.push('la obra del generador es más larga que el calendario financiero'); }
      else motivos.push('el plazo aguanta un retraso razonable');
      break;
    }
    case 'mercado': {
      const M = p.analisis?.mercado;
      if (!M) { texto = 'Sin análisis de mercado todavía.'; voto = 'abstención'; motivos.push('falta el análisis'); break; }
      texto = `Mercado en ${M.zona}: referencia ${eur(M.ventaRef)}/m² con evidencia «${M.evidenciaPrecio}» (${M.fuente}). Vendemos a ${eur(g.ventaM2)}/m²${M.sobreprecio > 0 ? `, ${pct(M.sobreprecio, 0)} por encima de la referencia` : ''}. Prima sobre el préstamo de obra de la plataforma: ${pct(M.primaSobrePrestamo)}.`;
      if (M.contraste) texto += ` Mercado: escriturado ${M.contraste.escriturado ? eur(M.contraste.escriturado) : '—'}/m² y oferta ${M.contraste.oferta ? eur(M.contraste.oferta) : '—'}/m² → ${eur(M.contraste.mercado)}/m² (${M.contraste.criterio}); vendemos un ${pct(M.sobreMercado, 0)} ${M.sobreMercado >= 0 ? 'por encima' : 'por debajo'}.`;
      if (M.contraste && M.sobreMercado > 0.35) { voto = 'en contra'; motivos.push(`venta un ${pct(M.sobreMercado, 0)} por encima del mercado de la zona`); }
      else if (M.evidenciaPrecio === 'concepto' && M.sobreprecio > 0.05) { voto = 'en contra'; motivos.push('precio por encima de una referencia sin fuente'); }
      else if (M.evidenciaPrecio === 'concepto') { voto = 'abstención'; motivos.push('referencia de precio «concepto»: necesito tasación o dato oficial'); }
      else if (M.primaSobrePrestamo < 0.03) { voto = 'abstención'; motivos.push('poca prima frente al préstamo de obra'); }
      else motivos.push('precio con fuente y prima suficiente');
      break;
    }
    case 'critico': {
      const A = p.analisis;
      if (!A) { texto = 'Sin análisis: no puedo atacar lo que no veo.'; voto = 'abstención'; motivos.push('falta el análisis'); break; }
      const peor = A.sensibilidad[0];
      texto = `Equipo rojo: con todo en contra a la vez (venta −12 %, obra +10 %, +6 meses, +1,5 puntos) sale ${pct(A.estres.anual)} anual, CVaR ${pct(A.estres.cvar5)} y P(pérdida) ${pct(A.estres.probPerdida)}. Lo que más duele: ${peor.factor} (${num(peor.delta * 100, 1)} puntos). La venta puede caer un ${pct(A.equilibrio.caidaVentaMax, 0)} antes de perder dinero.`;
      if (A.estres.probPerdida > 0.25 || A.equilibrio.caidaVentaMax < 0.08) { voto = 'en contra'; motivos.push('se rompe con un estrés plausible'); }
      else if (A.estres.anual > 0 && A.equilibrio.caidaVentaMax >= 0.15) { voto = 'a favor'; motivos.push('no encuentro cómo romperlo con supuestos razonables'); }
      else { voto = 'abstención'; motivos.push('aguanta, pero con poco margen'); }
      break;
    }
    case 'exploradora': {
      texto = `Parcela ${t.rc ? `con referencia catastral ${t.rc}` : 'sin referencia catastral (simulada)'}: ${num(t.superficie)} m² (${t.evidenciaSuperficie}), precio de trabajo ${eur(t.precio)} (${t.evidenciaPrecio}). Geohash ${t.geohash}.`;
      if (t.clase === 'RU') { voto = 'en contra'; motivos.push('suelo rústico'); }
      else if (t.evidencia === 'simulado') { voto = 'abstención'; motivos.push('parcela simulada: hay que encontrar una real'); }
      else motivos.push('suelo urbano documentado en Catastro');
      break;
    }
  }
  return { texto, voto, motivos, cerebro: 'local' };
}

/** revisión de cumplimiento (reglas de diseño de la plataforma; no es asesoramiento jurídico) */
export function revisarCumplimiento(p) {
  const g = p.genoma, s = p.simulacion || g.mc, t = p.terreno, out = [];
  if (t.clase === 'RU') out.push({ nivel: 'veto', texto: 'suelo rústico: no se promueve vivienda sin calificación urbana' });
  if (t.evidencia === 'simulado') out.push({ nivel: 'aviso', texto: 'parcela simulada: no puede salir del laboratorio sin una real' });
  if (s.aportado > 5e6) out.push({ nivel: 'veto', texto: 'más de 5 M€ en 12 meses: fuera del límite ECSP' });
  else out.push({ nivel: 'ok', texto: `importe ${eur(s.aportado)} dentro del límite ECSP de 5 M€` });
  out.push({ nivel: 'aviso', texto: 'colocación privada como hipótesis; si se abre al público, ECSP y servicios de pago' });
  out.push({ nivel: 'aviso', texto: `servicios del grupo (${eur(s.grupo)}): operación vinculada, a precio de mercado y con aprobación` });
  if (s.probPerdida > 0.15) out.push({ nivel: 'veto', texto: 'probabilidad de pérdida superior al 15 %: no apto para minoristas' });
  return out;
}

/** mensajes de campaña (cerebro local): variantes A/B honestas, sin prometer rentabilidad */
export function mensajesCampana(p) {
  const g = p.genoma, t = p.terreno;
  return [
    { id: 'A', titulo: `«${g.modelo.nombre}» en ${t.municipio ? t.municipio.charAt(0) + t.municipio.slice(1).toLowerCase() : t.zonaNombre}`,
      texto: `Una casa industrializada CUEVA sobre ${num(t.superficie)} m² ${t.rc ? `(referencia catastral ${t.rc})` : '(parcela simulada del laboratorio)'}. El dinero se libera con evidencia, pieza a pieza.` },
    { id: 'B', titulo: 'Capital que se libera con evidencia', texto: `Sigue en tu móvil cada pieza de «${g.modelo.nombre}» y cada asiento del libro. Simulación del laboratorio: no es una oferta.` }
  ];
}

/**
 * aprendizaje (v2). La v1 premiaba votar CON la mayoría y movía los rasgos sin freno: tras 957 turnos todos estaban en 0 o
 * en 1. Ahora: (1) los rasgos vuelven poco a poco a su base (reversión a la media) y se mueven poco, entre 0,05 y 0,95;
 * (2) lo que se premia es ACERTAR (calibrar), no coincidir.
 */
const acotar = (v) => Math.min(0.95, Math.max(0.05, v));
export function aprender(agente, { exito }) {
  const R = agente.rasgos, B = BASE_RASGOS[agente.id] || R, k = 0.03;
  for (const r of Object.keys(R)) R[r] = acotar(R[r] + 0.05 * ((B[r] ?? 0.5) - R[r]));
  if (exito) { R.optimismo = acotar(R.optimismo + k); R.audacia = acotar(R.audacia + k / 2); }
  else { R.rigor = acotar(R.rigor + k); R.audacia = acotar(R.audacia - k); }
  agente.experiencia = (agente.experiencia || 0) + (exito ? 3 : 2);
  agente.nivel = 1 + Math.floor(Math.sqrt(agente.experiencia / 5));
}

/**
 * calibración: tras la decisión del consejo (la «verdad» más exigente del laboratorio, con estrés y evidencias), cada voto
 * se puntúa. a favor + aprobado, o en contra + rechazado = acierto. La abstención no puntúa. La REPUTACIÓN (Laplace:
 * (aciertos + 1) / (votos + 2)) pesa el voto de cada agente en el comité (entre 0,5 y 1,5).
 */
export function calibrar(agente, voto, aprobado) {
  if (!agente?.rasgos || voto === 'abstención') return null;
  const acierto = (voto === 'a favor') === aprobado;
  const c = (agente.calibracion ??= { votos: 0, aciertos: 0 });
  c.votos++; if (acierto) c.aciertos++;
  agente.reputacion = (c.aciertos + 1) / (c.votos + 2);
  const R = agente.rasgos;
  // quien se equivoca a favor gana rigor; quien se equivoca en contra gana audacia
  if (!acierto && voto === 'a favor') { R.rigor = acotar(R.rigor + 0.03); R.optimismo = acotar(R.optimismo - 0.03); }
  if (!acierto && voto === 'en contra') { R.audacia = acotar(R.audacia + 0.03); R.rigor = acotar(R.rigor - 0.02); }
  return acierto;
}
export const pesoVoto = (agente) => 0.5 + (agente?.reputacion ?? 0.5);

/** reversión de unos rasgos saturados (migración de la v1): mitad base, mitad lo aprendido, dentro de 0,05–0,95 */
export function sanearRasgos(agente) {
  const B = BASE_RASGOS[agente.id]; if (!B || !agente.rasgos) return;
  for (const r of Object.keys(agente.rasgos)) agente.rasgos[r] = acotar(((B[r] ?? 0.5) + agente.rasgos[r]) / 2);
}
