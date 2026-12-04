// Siembra de la demostración de space.med (evidencia: simulado salvo donde se cite otra fuente).
// Las promociones salen de casas reales de la Galaxia EDRO (motor galaxia, evidencia «validar»): genoma, superficie,
// coste orientativo y clase energética. El suelo, los precios de venta y la renta son hipótesis de space.med (concepto).
import { azar, DIA } from './util.mjs';
import { despieceOrientativo, TRAMOS, REPARTO_OBRA, cifra, EV, SECUENCIA, nombreJ } from './cueva.mjs';
import { direccionDeClave, nuevaClave } from '../public/comun/cripto/eth.mjs';

const GAL = 'Galaxia EDRO · motor galaxia (mcp cueva, 2026-12-02)';

export const PROMOS = [
  { id: 'CALA', nombre: 'Cala Blava', lugar: 'Llucmajor · Mallorca', coords: [39.452, 2.735], casas: 12, modelo: 'venta',
    genoma: 'CG·0782·04300', casa: { dormitorios: 3, banos: 2, estudio: 1, plantas: 2, m2: 118.6, coste: 137500, clase: 'B', kwh: 83, ancho: 7.5, fondo: 9 },
    suelo: 140000, venta: 365000, lema: 'Doce casas EDRO de dos plantas frente a la bahía de Palma.',
    llenado: { SUE: 1, DIS: 1, FAB: 1, LOG: 0.62, MON: 0.35, COM: 0.12 }, perfil: 'fabricando' },
  { id: 'ALTEA', nombre: 'Mirador del Cabo', lugar: 'Altea · Alicante', coords: [38.6, -0.04], casas: 8, modelo: 'venta',
    genoma: 'CG·1LSI·043003', casa: { dormitorios: 4, banos: 3, estudio: 1, plantas: 2, m2: 142.3, coste: 154700, clase: 'A', kwh: 74, ancho: 7.5, fondo: 9 },
    suelo: 210000, venta: 640000, lema: 'Ocho casas clase A de cuatro dormitorios mirando a la Serra Gelada.',
    llenado: { SUE: 1, DIS: 1, FAB: 1, LOG: 1, MON: 1, COM: 0.74 }, perfil: 'montando' },
  { id: 'HORTA', nombre: 'Horta Nord', lugar: 'Alboraia · València', coords: [39.5, -0.35], casas: 18, modelo: 'venta',
    genoma: 'CG·0042·073', casa: { dormitorios: 2, banos: 1, estudio: 0, plantas: 1, m2: 71.2, coste: 89400, clase: 'D', kwh: 90, ancho: 7.5, fondo: 9 },
    suelo: 55000, venta: 235000, lema: 'Dieciocho casas de una planta entre la huerta y el mar: la primera vivienda asequible EDRO.',
    llenado: { SUE: 0.58, DIS: 0.31, FAB: 0.48, LOG: 0.04, MON: 0.02, COM: 0 }, perfil: 'captando' },
  { id: 'DELTA', nombre: 'Delta Living', lugar: 'Deltebre · Tarragona', coords: [40.72, 0.72], casas: 14, modelo: 'renta',
    genoma: 'CG·1L02·04303', casa: { dormitorios: 3, banos: 3, estudio: 0, plantas: 2, m2: 118.6, coste: 141500, clase: 'B', kwh: 83, ancho: 7.5, fondo: 9 },
    suelo: 45000, renta: 1250, lema: 'Catorce casas en alquiler en el Delta del Ebro, entregadas y operando con su gemelo.',
    llenado: { SUE: 1, DIS: 1, FAB: 1, LOG: 1, MON: 1, OPE: 1 }, perfil: 'operando' }
];

const NOMBRES = ['Laura', 'Marc', 'Aina', 'Pau', 'Lucía', 'Javier', 'Marta', 'Jordi', 'Elena', 'Andreu', 'Sofía', 'Miquel', 'Carmen', 'David', 'Núria',
  'Pablo', 'Irene', 'Toni', 'Clara', 'Sergio', 'Hanna', 'Lukas', 'Emma', 'Oliver', 'Giulia', 'Matteo', 'Chloé', 'Louis', 'Ingrid', 'Erik', 'Paula', 'Bernat'];
const APELLIDOS = ['Ferrer', 'Vidal', 'Serra', 'Garau', 'Martínez', 'Roig', 'Puig', 'Navarro', 'Bonet', 'Llull', 'Moll', 'Fuster', 'Ortega', 'Mas',
  'Sastre', 'Pons', 'Rossi', 'Weber', 'Müller', 'Smith', 'Dubois', 'Lindqvist', 'Coll', 'Sansó'];
const PAISES = ['ES', 'ES', 'ES', 'ES', 'ES', 'ES', 'DE', 'GB', 'FR', 'IT', 'SE', 'NL', 'CH', 'AD'];
const INSTITUCIONES = ['Mediterrània Family Office', 'Fondo Ancla Levante', 'Tramuntana Capital', 'Balear Patrimonial', 'Cooperativa Horta Viva', 'Iberia Real Assets'];

export function sembrar({ ahora = Date.now() } = {}) {
  const r = azar(20261202);
  const E = { version: 1, creado: new Date(ahora).toISOString(), promociones: [], tramos: [], piezas: [], inversores: [], ordenes: [], posiciones: [],
    distribuciones: [], alertas: [], propuestas: [], contadores: { orden: 0, alerta: 0, dist: 0, prop: 0 } };
  const asientosSemilla = [];
  const anota = (tipo, objeto, datos) => asientosSemilla.push({ tipo, objeto, datos });

  E.sociedad = {
    nombre: 'space.med', lema: 'La sociedad de inversión del modelo CUEVA: capital que se libera con evidencia.',
    forma: cifra('Sociedad de inversión en promociones industrializadas (forma jurídica a definir)', 'space.med', EV.CON),
    marco: [
      cifra('Reglamento (UE) 2020/1503 de proveedores de servicios de financiación participativa (ECSP): prueba de conocimientos, simulación de capacidad de pérdida, aviso > 1.000 € o 5 % del patrimonio y 4 días de reflexión para inversores no sofisticados', 'Reglamento (UE) 2020/1503, arts. 21 y 22', EV.VAL),
      cifra('Ley 10/2010 de prevención del blanqueo de capitales: diligencia debida (KYC), PEP, origen de fondos', 'Ley 10/2010', EV.VAL),
      cifra('Representación de participaciones en registro distribuido (ERC-3643): requiere encaje en la Ley 6/2023 de los Mercados de Valores y el Régimen piloto DLT (Reglamento (UE) 2022/858)', 'Ley 6/2023 · Reglamento (UE) 2022/858', EV.CON)
    ],
    constituida: new Date(ahora - 420 * DIA).toISOString()
  };
  anota('sociedad.constituida', 'space.med', { nombre: 'space.med', origen: 'semilla' });

  // —— promociones, tramos y piezas ——
  for (const p of PROMOS) {
    const c = p.casa;
    const obra = p.casas * c.coste;
    const suelo = p.casas * p.suelo;
    const proyecto = Math.round(obra * 0.07);
    const ventas = p.modelo === 'venta' ? p.casas * p.venta : 0;
    const comercial = Math.round(ventas * 0.03);
    const rentaAnual = p.modelo === 'renta' ? p.casas * p.renta * 12 : 0;
    const economia = {
      obra: cifra(obra, `${p.casas} × coste orientativo de ${p.genoma} (${c.coste.toLocaleString('es-ES')} €) · ${GAL}`, EV.VAL),
      suelo: cifra(suelo, `${p.casas} parcelas × ${p.suelo.toLocaleString('es-ES')} € · hipótesis de space.med`, EV.CON),
      proyecto: cifra(proyecto, '7 % de la obra · hipótesis de space.med', EV.CON),
      ...(ventas ? { ventas: cifra(ventas, `${p.casas} × ${p.venta.toLocaleString('es-ES')} € · hipótesis de precio de mercado`, EV.CON),
        comercial: cifra(comercial, '3 % de las ventas · hipótesis', EV.CON) } : {}),
      ...(rentaAnual ? { rentaAnual: cifra(rentaAnual, `${p.casas} × ${p.renta} €/mes · hipótesis de renta`, EV.CON),
        gastosOperacion: cifra(0.2, '20 % de la renta (IBI, seguros, mantenimiento, vacío) · hipótesis', EV.CON) } : {})
    };
    const costeTotal = obra + suelo + proyecto + comercial;
    economia.costeTotal = cifra(costeTotal, 'suma de las partidas anteriores', EV.CON);
    if (ventas) economia.margen = cifra(ventas - costeTotal, 'ventas − coste total', EV.CON, { sobreVentas: +((ventas - costeTotal) / ventas * 100).toFixed(1) });
    const inicio = { fabricando: 300, montando: 520, captando: 70, operando: 900 }[p.perfil];
    const promo = { id: p.id, nombre: p.nombre, lugar: p.lugar, coords: p.coords, lema: p.lema, modelo: p.modelo, casas: p.casas, genoma: p.genoma,
      casa: { ...c, fuente: GAL, evidencia: EV.VAL }, economia, perfil: p.perfil, inicio: new Date(ahora - inicio * DIA).toISOString(),
      puertaFabrica: p.perfil === 'captando' ? 0.6 : 0 };
    E.promociones.push(promo);
    anota('promocion.alta', p.id, { nombre: p.nombre, genoma: p.genoma, casas: p.casas, modelo: p.modelo });

    const importes = { SUE: suelo, DIS: proyecto, FAB: Math.round(obra * REPARTO_OBRA.FAB), LOG: Math.round(obra * REPARTO_OBRA.LOG), MON: Math.round(obra * REPARTO_OBRA.MON) };
    if (ventas) importes.COM = comercial; else importes.OPE = Math.round((rentaAnual * 0.8) / 0.058);
    for (const [cod, objetivo] of Object.entries(importes)) {
      const def = TRAMOS[cod];
      const t = { id: `${p.id}-${cod}`, promo: p.id, codigo: cod, nombre: def.nombre, fases: def.fases, tipo: def.tipo, color: def.color,
        retorno: cifra(cod === 'OPE' ? 5.8 : def.retorno, cod === 'OPE' ? 'renta neta / capital · hipótesis' : 'tabla de tramos de space.med', EV.CON),
        plazo: def.plazo, riesgo: def.riesgo, garantia: def.garantia,
        objetivo: objetivo * 100, minimo: 10000, participacion: 5000,
        estado: 'abierto', liberado: 0,
        hitos: def.hitos.map((h, i) => ({ id: `${p.id}-${cod}-H${i + 1}`, nombre: h.nombre, pct: h.pct, cond: h.cond, estado: 'pendiente' })) };
      if (p.perfil === 'operando' && cod !== 'OPE') t.estado = 'amortizado';
      E.tramos.push(t);
      anota('tramo.abierto', t.id, { objetivo: t.objetivo, retorno: t.retorno.valor, plazo: t.plazo, riesgo: t.riesgo });
    }

    // piezas: despiece orientativo por casa (concepto) y estado inicial según el perfil de la promoción
    const kit = despieceOrientativo(c);
    for (let casa = 1; casa <= p.casas; casa++) {
      const frac = (casa - 1) / Math.max(1, p.casas - 1);
      kit.forEach((k, i) => {
        let idx;
        if (p.perfil === 'operando') idx = SECUENCIA.length - 1;
        else if (p.perfil === 'captando') idx = 0;
        else if (p.perfil === 'fabricando') idx = Math.max(0, Math.round(6.4 - frac * 7.2 + (r() - 0.5) * 1.6));
        else idx = Math.max(10, Math.min(17, Math.round(17.4 - frac * 7 + (r() - 0.5) * 1.8)));
        const estado = SECUENCIA[Math.min(idx, SECUENCIA.length - 1)];
        const id = `${p.id}-C${String(casa).padStart(2, '0')}-${String(i + 1).padStart(3, '0')}`;
        const hist = SECUENCIA.slice(0, SECUENCIA.indexOf(estado) + 1).map((e, j, arr) => [e, new Date(ahora - (inicio - 10) * DIA + (j / arr.length) * (inicio - 12) * DIA * (0.5 + frac / 2)).toISOString()]);
        E.piezas.push({ id, promo: p.id, casa, tipo: k.tipo, nivel: k.nivel, formato: k.formato, nombreJ: nombreJ(k.formato),
          tag: 'E28011' + Buffer.from(p.id).toString('hex').slice(0, 6).toUpperCase() + String(casa).padStart(2, '0') + String(i + 1).padStart(4, '0') + 'A0',
          estado, hist });
      });
    }
    anota('piezas.lote', p.id, { piezas: kit.length * p.casas, porCasa: kit.length, fuente: 'despiece orientativo (concepto)', origen: 'semilla' });
  }

  // —— inversores ——
  const nuevoInv = (o) => { E.inversores.push(o); anota('inversor.alta', o.id, { nombre: o.nombre, tipo: o.tipo, pais: o.pais }); return o; };
  const demoClave = nuevaClave(r.bytes);
  nuevoInv({ id: 'inv-demo', nombre: 'Laura Ferrer', alias: 'Laura', email: 'laura.ferrer@demo.space.med', pais: 'ES', tipo: 'minorista',
    patrimonio: 18000000, pep: false, origenFondos: true, alta: new Date(ahora - 300 * DIA).toISOString(),
    kyc: { estado: 'verificado', nivel: 2, fecha: new Date(ahora - 298 * DIA).toISOString(), proveedor: 'proveedor KYC (simulado)' },
    test: { superado: true, puntos: 9, de: 10, fecha: new Date(ahora - 298 * DIA).toISOString() }, billeteras: [], saldo: 250000, color: 'acc', demo: true,
    _nota: 'inversora de demostración para la app móvil' });
  for (let i = 0; i < INSTITUCIONES.length; i++) {
    const dir = direccionDeClave(nuevaClave(r.bytes));
    nuevoInv({ id: `inv-i${i + 1}`, nombre: INSTITUCIONES[i] + ' (demo)', email: `tesoreria${i + 1}@demo.space.med`, pais: i === 3 ? 'ES' : r.de(['ES', 'ES', 'LU', 'CH']),
      tipo: 'institucional', patrimonio: r.ent(20, 180) * 100000000, pep: false, origenFondos: true, alta: new Date(ahora - r.ent(200, 400) * DIA).toISOString(),
      kyc: { estado: 'verificado', nivel: 3, fecha: new Date(ahora - r.ent(180, 399) * DIA).toISOString(), proveedor: 'KYB (simulado)' },
      test: { superado: true, puntos: 10, de: 10 }, billeteras: [{ direccion: dir, tipo: 'custodia', red: 'Ethereum', verificada: true, vinculada: new Date(ahora - 150 * DIA).toISOString() }],
      saldo: 0, color: 'violet' });
  }
  const usados = new Set();
  for (let i = 0; i < 58; i++) {
    let nombre; do { nombre = r.de(NOMBRES) + ' ' + r.de(APELLIDOS) + ' ' + r.de(APELLIDOS); } while (usados.has(nombre)); usados.add(nombre);
    const tipo = r() < 0.3 ? 'sofisticado' : 'minorista';
    const kycEstado = i < 4 ? 'pendiente' : i < 6 ? 'revision' : 'verificado';
    const conBilletera = r() < 0.45;
    const inv = nuevoInv({ id: `inv-${String(i + 1).padStart(4, '0')}`, nombre, email: nombre.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '.' + (i + 1) + '@demo.space.med',
      pais: r.de(PAISES), tipo, patrimonio: (tipo === 'sofisticado' ? r.ent(8, 60) * 10000000 : r.ent(3, 40) * 1000000),
      pep: i === 9, origenFondos: !(i === 12 || i === 21), alta: new Date(ahora - r.ent(5, 400) * DIA).toISOString(),
      kyc: { estado: kycEstado, nivel: kycEstado === 'verificado' ? 2 : 1, fecha: new Date(ahora - r.ent(3, 380) * DIA).toISOString(), proveedor: 'proveedor KYC (simulado)' },
      test: { superado: kycEstado === 'verificado' || r() < 0.5, puntos: r.ent(7, 10), de: 10 },
      billeteras: conBilletera ? [{ direccion: direccionDeClave(nuevaClave(r.bytes)), tipo: r.de(['metamask', 'metamask', 'space-dev', 'walletconnect']), red: 'Ethereum', verificada: r() < 0.85, vinculada: new Date(ahora - r.ent(3, 200) * DIA).toISOString() }] : [],
      saldo: r.ent(0, 40) * 10000, color: r.de(['acc', 'mint', 'ion', 'amber', 'orange']) });
    if (inv.pep) inv._nota = 'persona con responsabilidad pública (PEP): diligencia reforzada';
  }

  // —— órdenes y posiciones que llenan cada tramo hasta su «llenado» ——
  const elegibles = E.inversores.filter((x) => x.kyc.estado === 'verificado' && x.id !== 'inv-demo');
  const ticket = (inv) => inv.tipo === 'institucional' ? r.ent(8, 45) * 1000000 : inv.tipo === 'sofisticado' ? r.ent(5, 60) * 100000 : r.ent(2, 40) * 25000;
  const ordenSemilla = (inv, tramo, importe, dias, estado = 'confirmada') => {
    const id = `ORD-${String(++E.contadores.orden).padStart(5, '0')}`;
    const fecha = new Date(ahora - dias * DIA).toISOString();
    const o = { id, inversor: inv.id, modalidad: 'tramo', promo: tramo.promo, reparto: [{ tramo: tramo.id, importe }], importe, metodo: inv.billeteras.length ? 'eurc' : r.de(['sepa', 'sepa', 'saldo']),
      estado, creada: fecha, firmada: fecha, firma: { tipo: 'semilla' }, avisos: [], reflexionHasta: inv.tipo === 'minorista' ? new Date(ahora - (dias - 4) * DIA).toISOString() : null };
    E.ordenes.push(o);
    if (estado !== 'revocada') E.posiciones.push({ id: 'POS-' + id.slice(4), inversor: inv.id, tramo: tramo.id, importe, participaciones: Math.floor(importe / tramo.participacion), desde: fecha, orden: id,
      estado: tramo.estado === 'amortizado' ? 'amortizada' : 'viva', ...(tramo.estado === 'amortizado' ? { amortizadaEn: new Date(ahora - 60 * DIA).toISOString() } : {}) });
    anota('orden.confirmada', id, { inversor: inv.id, tramo: tramo.id, importe, metodo: o.metodo, origen: 'semilla', fecha });
    return o;
  };
  for (const p of PROMOS) {
    const promo = E.promociones.find((x) => x.id === p.id);
    const diasPromo = (Date.now() - Date.parse(promo.inicio)) / DIA;
    for (const t of E.tramos.filter((x) => x.promo === p.id)) {
      const meta = Math.round(t.objetivo * (p.llenado[t.codigo] ?? 0));
      let lleno = 0, guarda = 0;
      // un inversor ancla institucional abre los tramos grandes
      if (meta > 50000000) { const ancla = r.de(elegibles.filter((x) => x.tipo === 'institucional')); const imp = Math.min(meta, Math.round(meta * (0.35 + r() * 0.25) / 100) * 100); ordenSemilla(ancla, t, imp, Math.max(2, diasPromo * (0.6 + r() * 0.4))); lleno += imp; }
      while (lleno < meta && guarda++ < 400) {
        const inv = r.de(elegibles.filter((x) => x.tipo !== 'institucional' || r() < 0.08));
        let imp = Math.min(ticket(inv), meta - lleno);
        imp = Math.max(t.minimo, Math.round(imp / 100) * 100);
        if (lleno + imp > t.objetivo) imp = t.objetivo - lleno;
        if (imp <= 0) break;
        ordenSemilla(inv, t, imp, Math.max(1, diasPromo * r()));
        lleno += imp;
      }
      if (lleno >= t.objetivo && t.estado === 'abierto') t.estado = 'cerrado';
    }
  }
  // cartera de la inversora demo (para la app)
  const demo = E.inversores.find((x) => x.id === 'inv-demo');
  const T = (id) => E.tramos.find((x) => x.id === id);
  const darDemo = (tid, imp, dias, estado) => {
    const t = T(tid); const o = ordenSemilla(demo, t, imp, dias, estado);
    o.metodo = 'sepa';
    if (t.estado === 'cerrado' || t.estado === 'amortizado') { t.objetivo += imp; } // la demo no desborda el tramo: amplía el objetivo en la siembra
    return o;
  };
  darDemo('CALA-FAB', 500000, 210); darDemo('ALTEA-MON', 300000, 150); darDemo('DELTA-OPE', 800000, 400); darDemo('CALA-LOG', 150000, 40);
  const enRef = darDemo('HORTA-SUE', 200000, 1.5);
  enRef.estado = 'en_reflexion'; enRef.reflexionHasta = new Date(ahora + 2.5 * DIA).toISOString();
  E.posiciones.find((x) => x.orden === enRef.id).estado = 'reflexion';

  // una orden revocada y alguna en reflexión de otros, para que la consola tenga de todo
  const minor = elegibles.filter((x) => x.tipo === 'minorista');
  for (let i = 0; i < 4; i++) {
    const o = ordenSemilla(minor[i * 3], T('HORTA-' + ['SUE', 'DIS', 'FAB', 'SUE'][i]), r.ent(4, 30) * 25000, 1 + i * 0.6);
    o.estado = 'en_reflexion'; o.reflexionHasta = new Date(ahora + (3 - i * 0.6) * DIA).toISOString();
    E.posiciones.find((x) => x.orden === o.id).estado = 'reflexion';
  }
  const rev = ordenSemilla(minor[2], T('HORTA-DIS'), 150000, 6);
  rev.estado = 'revocada'; rev.revocadaEn = new Date(ahora - 4 * DIA).toISOString();
  E.posiciones = E.posiciones.filter((x) => x.orden !== rev.id);

  // —— alertas de cumplimiento de partida ——
  const alerta = (tipo, severidad, inversor, texto, extra = {}) => { const a = { id: `ALR-${String(++E.contadores.alerta).padStart(4, '0')}`, tipo, severidad, inversor, texto, estado: 'abierta', ts: new Date(ahora - r.ent(1, 20) * 3600000).toISOString(), ...extra }; E.alertas.push(a); anota('cumplimiento.alerta', a.id, { tipo, severidad, inversor }); };
  const pep = E.inversores.find((x) => x.pep); alerta('pep', 'alta', pep.id, 'Persona con responsabilidad pública: requiere diligencia reforzada y aprobación de la dirección (Ley 10/2010, art. 14).');
  for (const x of E.inversores.filter((y) => !y.origenFondos)) alerta('origen-fondos', 'media', x.id, 'Inversión acumulada sin justificante de origen de fondos.');
  for (const x of E.inversores.filter((y) => y.kyc.estado === 'revision')) alerta('kyc', 'media', x.id, 'Documento de identidad con discrepancias: revisión manual pendiente.');
  const sinVerif = E.inversores.find((y) => y.billeteras.some((b) => !b.verificada));
  if (sinVerif) alerta('billetera', 'baja', sinVerif.id, 'Billetera vinculada sin firma de propiedad: no puede usarse para pagos hasta firmar.');

  return { E, asientosSemilla, demoClave };
}
