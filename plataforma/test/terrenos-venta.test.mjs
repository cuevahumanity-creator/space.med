// space.med 0.8 · REGLA BASE (decisión del usuario, 3-dic-2026): solo terrenos reales EN VENTA y suelo de anuncios reales
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Laboratorio } from '../lib/laboratorio/laboratorio.mjs';
import { zona } from '../lib/laboratorio/simulador.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogo = path.join(RAIZ, 'datos', 'laboratorio', 'catalogo-generador.json');
const PERSONA = { id: 'dev-direccion', rol: 'direccion', nombre: 'Dirección (prueba)' };
async function nuevoLab() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'venta-'));
  if (fs.existsSync(catalogo)) fs.copyFileSync(catalogo, path.join(dir, 'catalogo-generador.json'));
  const lab = new Laboratorio({ parcelasTipo: true, dir, auto: false, catastro: false }); await lab.listo; return lab;
}
const anuncio = (lab, z, i, precio, superficie) => lab.registrarAnuncio({ portal: 'fotocasa', url: `https://www.fotocasa.es/es/comprar/terreno/prueba/${z.id}-${i}`, precio, superficie,
  municipio: 'Llucmajor', lat: z.lat + 0.001 * i, lon: z.lon + 0.001 * i, tipo: 'solar urbano', clase: 'Urbano (solar)' }, PERSONA);

test('el suelo de la zona sale de la mediana de anuncios reales de solares; sin anuncios es «concepto»', async () => {
  const lab = await nuevoLab(), z = zona('llucmajor');
  assert.equal(lab.recalcularSuelo('llucmajor').evidencia, 'concepto', 'sin anuncios: hipótesis');
  await anuncio(lab, z, 1, 300000, 600);
  let s = lab.recalcularSuelo('llucmajor');
  assert.equal(s.evidencia, 'anuncio'); assert.equal(s.anuncios, 1); assert.equal(s.suficiente, false); assert.equal(z.sueloM2, 500);
  await anuncio(lab, z, 2, 200000, 500); await anuncio(lab, z, 3, 420000, 700);
  s = lab.recalcularSuelo('llucmajor');
  assert.equal(s.anuncios, 3); assert.equal(s.suficiente, true); assert.equal(z.sueloM2, 500, 'mediana de 400, 500 y 600');
  assert.match(z.fuenteSuelo, /mediana de 3 anuncios reales/);
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'suelo.recalculado'));
});

test('solo se trabaja con terrenos en venta: una parcela de Catastro que no está en venta no entra y el consejo la condiciona', async () => {
  const lab = await nuevoLab(), z = zona('llucmajor');
  const cat = lab.registrarBloque({ zona: 'llucmajor', lat: z.lat, lon: z.lon, superficie: 900, precio: 288000, rc: '1234567DD1234N', clase: 'UR', evidencia: 'documentado',
    evidenciaSuperficie: 'documentado', evidenciaPrecio: 'validar', municipio: 'LLUCMAJOR', fuente: 'Catastro (prueba)' }, 'ona');
  assert.ok(!lab.terrenosUtiles().some((t) => t.id === cat.id), 'Catastro sin anuncio: fuera de la evolutiva');
  const r = await anuncio(lab, z, 4, 330000, 600);
  assert.ok(lab.terrenosUtiles().some((t) => t.id === r.bloque.id), 'el terreno en venta sí entra');
  assert.ok(lab.enVenta(r.bloque) && !lab.enVenta(cat));
  // proyecto sobre la parcela de Catastro (por MCP o a mano): el consejo exige terreno en venta
  const o = lab.optimizarParcela(lab.valorarTerreno(cat), {}, { nSim: 16 });
  const p = lab.proponer(o.mejor, 'vera');
  assert.equal(p.terreno.evidenciaPrecio, 'validar', 'suelo valorado con el único anuncio de la zona');
  lab.simular(p); p.comite = { aprobado: true, motivo: 'prueba' }; p.auditoria = lab.auditar(p); p.estado = 'en consejo';
  const c = lab.consejo(p);
  assert.ok(c.condiciones.some((x) => /no consta en venta/.test(x)));
  assert.ok(c.condiciones.some((x) => /solo 1 anuncio/.test(x)), 'con un solo anuncio en la zona el suelo no basta');
  assert.notEqual(c.veredicto, 'definitiva');
});

test('lo aprobado sin terreno en venta se retira sin borrar y la evolutiva vuelve a empezar', async () => {
  const lab = await nuevoLab(), z = zona('llucmajor');
  const cat = lab.registrarBloque({ zona: 'llucmajor', lat: z.lat, lon: z.lon, superficie: 900, precio: 288000, rc: '7654321DD1234N', clase: 'UR', evidencia: 'documentado',
    evidenciaSuperficie: 'documentado', evidenciaPrecio: 'validar', municipio: 'LLUCMAJOR', fuente: 'Catastro (prueba)' }, 'ona');
  const p = lab.proponer(lab.optimizarParcela(lab.valorarTerreno(cat), {}, { nSim: 16 }).mejor, 'vera'); p.estado = 'aprobado';
  const r = await anuncio(lab, z, 5, 330000, 600);
  const q = lab.proponer(lab.optimizarParcela(lab.valorarTerreno(r.bloque), {}, { nSim: 16 }).mejor, 'vera'); q.estado = 'aprobado';
  const res = lab.retirarSinSueloReal(PERSONA);
  assert.equal(p.estado, 'retirado'); assert.equal(p.estadoAntes, 'aprobado'); assert.match(p.retiro.motivo, /venta/);
  assert.equal(q.estado, 'aprobado', 'el proyecto sobre terreno en venta se queda');
  assert.ok(res.proyectos >= 1);
  assert.ok(lab.E.terrenos.some((t) => t.id === cat.id), 'la parcela sigue en la cadena (no se borra)');
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'laboratorio.suelo-real'));
  assert.ok(lab.verificarCadena().ok && lab.libro.verificar().ok);
});

test('cruce entre portales: la misma parcela no se duplica, se trabaja con el mínimo publicado y lo no urbano sale de la base', async () => {
  const lab = await nuevoLab(), z = zona('badia');
  const base = { municipio: 'Llucmajor', lat: z.lat + 0.002, lon: z.lon + 0.002, tipo: 'solar urbano', clase: 'Urbano (solar)' };
  const a = await lab.registrarAnuncio({ ...base, portal: 'fotocasa', url: 'https://www.fotocasa.es/es/comprar/terreno/x/1', precio: 400000, superficie: 675, bajada: 20000, clase: null }, PERSONA);
  const b = await lab.registrarAnuncio({ ...base, portal: 'idealista', url: 'https://www.idealista.com/inmueble/1/', precio: 380000, superficie: 670, clase: 'Urbano (solar)' }, PERSONA);
  assert.equal(b.cruce, true); assert.equal(b.bloque.id, a.bloque.id, 'misma parcela');
  const v = lab.valorarTerreno(lab.E.terrenos.find((t) => t.id === a.bloque.id));
  assert.equal(v.precio, 380000, 'precio de trabajo: el mínimo publicado'); assert.equal(v.mercadoAnuncios.anuncios, 2);
  assert.ok(lab.libro.asientos.some((x) => x.tipo === 'anuncio.cruzado'));
  // otra parcela que un portal declara NO URBANIZABLE: fuera de la base
  const c = await lab.registrarAnuncio({ ...base, lat: z.lat - 0.004, portal: 'fotocasa', url: 'https://www.fotocasa.es/es/comprar/terreno/x/2', precio: 550000, superficie: 1587 }, PERSONA);
  assert.ok(lab.terrenosUtiles().some((t) => t.id === c.bloque.id));
  await lab.registrarAnuncio({ ...base, lat: z.lat - 0.004, portal: 'idealista', url: 'https://www.idealista.com/inmueble/2/', precio: 550000, superficie: 1587, clase: 'No urbanizable' }, PERSONA);
  assert.ok(!lab.terrenosUtiles().some((t) => t.id === c.bloque.id), 'no urbanizable según un portal: fuera');
});

test('solo cuenta lo URBANO; «residencial» o «urbanizable» no, salvo que los criterios de búsqueda lo pidan', async () => {
  const lab = await nuevoLab(), z = zona('campos');
  const base = { municipio: 'Campos', lat: z.lat + 0.001, lon: z.lon + 0.001 };
  const res = await lab.registrarAnuncio({ ...base, portal: 'fotocasa', url: 'https://www.fotocasa.es/x/res', precio: 300000, superficie: 600, tipo: 'solar residencial' }, PERSONA);
  const urb = await lab.registrarAnuncio({ ...base, lat: z.lat - 0.003, portal: 'idealista', url: 'https://www.idealista.com/inmueble/u/', precio: 500000, superficie: 1400, clase: 'Urbanizable' }, PERSONA);
  assert.equal(lab.claseSuelo(res.bloque), 'sin clase'); assert.equal(lab.claseSuelo(urb.bloque), 'urbanizable');
  assert.ok(!lab.terrenosUtiles().some((t) => [res.bloque.id, urb.bloque.id].includes(t.id)), 'por defecto, solo urbano');
  lab.fijarCriteriosSuelo({ clases: ['urbano', 'urbanizable'], m2Min: 1000, m2Max: 5000 }, PERSONA);
  assert.ok(lab.terrenosUtiles().some((t) => t.id === urb.bloque.id), 'con el criterio, entra el urbanizable de más de 1.000 m²');
  assert.ok(lab.libro.asientos.some((a) => a.tipo === 'suelo.criterios'));
});

test('Nora: lecturas del Notariado, tendencia entre lecturas y avisos al consejo', async () => {
  const lab = await nuevoLab();
  assert.ok(lab.E.agentes.some((a) => a.id === 'nora'));
  const d = { codigo: '07013', nombre: 'Campos', finca: 'casas', construccion: 'nueva', precioM2: 6583, compraventas: 6, importeMedio: 1022593, superficieMedia: 155, consulta: '2026-12-03' };
  const r1 = lab.registrarNotariado(d, PERSONA); assert.equal(r1.tendencia, null);
  const r2 = lab.registrarNotariado({ ...d, precioM2: 6000, compraventas: 4, consulta: '2027-01-03' }, PERSONA);
  assert.ok(r2.tendencia.precio < -0.08 && r2.tendencia.compraventas < -0.3);
  const ob = lab.observatorio().zonas.find((x) => x.zona === 'campos');
  assert.equal(ob.lectura.precioM2, 6000); assert.equal(ob.mercadoEstrecho, true);
  assert.ok(lab.libro.asientos.filter((a) => a.tipo === 'notariado.lectura').length === 2);
});

test('precio de venta de zona = mediana de casas comparables en venta; Nora da la alarma si la oferta se despega de lo escriturado', async () => {
  const lab = await nuevoLab(), z = zona('campos');
  const L = [1000000, 1100000, 1200000, 1300000, 1400000].map((p, i) => ({ portal: 'idealista', url: 'https://www.idealista.com/inmueble/c' + i + '/', precio: p, m2: 200 }));
  const r = lab.registrarComparables('campos', L, PERSONA);
  assert.equal(r.total, 5); assert.equal(z.ventaM2, 6000); assert.equal(z.evidencia, 'anuncio');
  assert.equal(lab.registrarComparables('campos', L, PERSONA).nuevos, 0, 'no se duplican');
  lab.registrarNotariado({ codigo: '07013', nombre: 'Campos', finca: 'casas', construccion: 'nueva', precioM2: 4000, compraventas: 30, consulta: new Date().toISOString().slice(0, 10) }, PERSONA);
  const ob = lab.observatorio().zonas.find((x) => x.zona === 'campos');
  assert.ok(ob.alertas.length === 1 && /burbuja/.test(ob.alertas[0]), 'oferta +50 % sobre lo escriturado: alarma');
});

test('verificación de parcela: Catastro y planeamiento mandan sobre la etiqueta del portal; sus límites y la venta del entorno pasan al motor y al consejo', async () => {
  const { cabe } = await import('../lib/laboratorio/evolutivo.mjs');
  const lab = await nuevoLab(), z = zona('badia');
  const base = { municipio: 'Llucmajor', lat: z.lat + 0.003, lon: z.lon + 0.003, tipo: 'solar' };
  const a = await lab.registrarAnuncio({ ...base, portal: 'idealista', url: 'https://www.idealista.com/inmueble/v1/', precio: 339600, superficie: 1063, clase: 'Urbano (solar)' }, PERSONA);
  await lab.registrarAnuncio({ ...base, portal: 'idealista', url: 'https://www.idealista.com/inmueble/v2/', precio: 318000, superficie: 1063, clase: 'Urbanizable' }, PERSONA);
  const t = lab.E.terrenos.find((x) => x.id === a.bloque.id);
  assert.equal(lab.valorarTerreno(t).mercadoAnuncios.claseDudosa, true);
  const p = lab.proponer(lab.optimizarParcela(lab.valorarTerreno(t), {}, { nSim: 16 }).mejor, 'vera');
  lab.simular(p); p.comite = { aprobado: true, motivo: 'prueba' }; p.auditoria = lab.auditar(p); p.estado = 'en consejo';
  assert.ok(lab.consejo(p).condiciones.some((x) => /no coincide entre anuncios/.test(x)), 'antes de verificar: condicionada por la clase');
  const comp = [900, 1000, 1000, 1100, 1200].map((e, i) => ({ portal: 'idealista', url: 'https://www.idealista.com/inmueble/e' + i + '/', precio: e * 200, m2: 200 }));
  const r = lab.verificarParcela(t.id, { rc: '9163923DD7696S', clase: 'urbano', planeamiento: { clasificacion: 'SU' }, punto: { lat: z.lat + 0.0031, lon: z.lon + 0.0031 },
    urbanismo: { plantasMax: 1, edificable: 100, ocupable: 80 }, ventaEntorno: { comparables: comp }, hallazgos: ['parcela en propiedad horizontal'], condiciones: ['pedir nota simple'] }, PERSONA);
  assert.equal(lab.claseSuelo(t), 'urbano'); assert.equal(r.verificacion.ventaEntorno.m2, 1000);
  // el bloque sellado no se toca: la referencia y el punto exacto rigen a través de la verificación, sellada aparte
  assert.equal(t.rc, null, 'el bloque conserva su contenido sellado');
  assert.equal(lab.vigente(t).rc, '9163923DD7696S'); assert.equal(lab.vigente(t).anuncio.sinRC, false); assert.equal(lab.vigente(t).anuncio.ubicacionExacta, true);
  { const cv = lab.verificarCadena(); assert.ok(cv.ok, 'la cadena sigue verificando después de verificar la parcela: ' + JSON.stringify(cv.errores)); }
  const guardada = t.verificacion.urbanismo.edificable; t.verificacion.urbanismo.edificable = 9999;
  assert.ok(lab.verificarCadena().errores.some((x) => x.error === 'verificación alterada'), 'tocar la verificación se detecta');
  t.verificacion.urbanismo.edificable = guardada;
  const c = r.reconsejo.find((x) => x.id === p.id);
  assert.ok(c, 'lo vigente vuelve al consejo'); assert.equal(p.estado, 'aprobado', 'sin cambiar el estado del proyecto');
  assert.ok(!c.condiciones.some((x) => /no coincide entre anuncios/.test(x)), 'clase verificada: ya no condiciona');
  assert.ok(c.condiciones.includes('pedir nota simple'));
  assert.ok(c.condiciones.some((x) => /edificabilidad de trabajo/.test(x)) && c.condiciones.some((x) => /plantas/.test(x)) && c.condiciones.some((x) => /comparables del entorno/.test(x)));
  const vt = lab.valorarTerreno(t);
  assert.equal(cabe({ huella: 50, construida: 90, plantas: 2 }, vt, 1), false, 'más plantas de las permitidas: no cabe');
  assert.equal(cabe({ huella: 50, construida: 90, plantas: 1 }, vt, 1), true);
  assert.equal(cabe({ huella: 50, construida: 90, plantas: 1 }, vt, 2), false, 'supera la edificabilidad verificada');
  assert.ok(lab.libro.asientos.some((x) => x.tipo === 'parcela.verificada'));
});

test('reparación de un bloque verificado con el código anterior: vuelve a sus valores sellados y la cadena verifica', async () => {
  const lab = await nuevoLab(), z = zona('badia');
  const a = await lab.registrarAnuncio({ municipio: 'Llucmajor', lat: z.lat + 0.002, lon: z.lon + 0.002, tipo: 'solar', portal: 'idealista', url: 'https://www.idealista.com/inmueble/r1/', precio: 300000, superficie: 900, clase: 'Urbano (solar)' }, PERSONA);
  const t = lab.E.terrenos.find((x) => x.id === a.bloque.id);
  const originales = { rc: t.rc, lat: t.lat, lon: t.lon, anuncio: { sinRC: t.anuncio.sinRC, ubicacionExacta: t.anuncio.ubicacionExacta } };
  lab.verificarParcela(t.id, { rc: '9163923DD7696S', clase: 'urbano' }, PERSONA);
  // lo que hacía el código anterior: escribir dentro del bloque sellado
  delete t.verificacion.punto; t.verificacion = { ...t.verificacion }; t.rc = '9163923DD7696S'; t.lat += 0.0003; t.lon += 0.0003; t.anuncio.sinRC = false; t.anuncio.ubicacionExacta = true;
  assert.ok(lab.verificarCadena().errores.some((x) => x.id === t.id && x.error === 'contenido alterado'));
  assert.throws(() => lab.repararBloqueVerificado(t.id, { ...originales, lat: originales.lat + 1 }, PERSONA, 'prueba'), /no reproducen/);
  const lat = t.lat, r = lab.repararBloqueVerificado(t.id, originales, PERSONA, 'prueba');
  assert.ok(r.cadena.ok, 'la cadena vuelve a verificar');
  assert.equal(t.rc, originales.rc); assert.equal(lab.vigente(t).rc, '9163923DD7696S'); assert.equal(lab.vigente(t).lat, +lat.toFixed(6));
  assert.ok(lab.libro.asientos.some((x) => x.tipo === 'cadena.reparada' && x.objeto === t.id)); assert.ok(lab.libro.verificar().ok);
});
