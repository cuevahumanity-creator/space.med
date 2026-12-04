# space.med 0.8 · terrenos reales en venta (en desarrollo, 3-dic-2026)

Versión separada de la 0.7 (`Desktop\space-med`, puerto 8120), que queda tal cual como versión anterior.
Esta corre en el puerto **8121** con su propia copia de datos (`datos\`, copiada de la 0.7 el 3-dic-2026).

## Regla base (decisión del usuario, 3-dic-2026)
«Esto es la base: si no lo hacemos con terrenos reales en venta no nos sirve; a partir de ahí normativa, modelos, etc.»
- Los agentes solo proponen y el consejo solo aprueba sobre **terrenos reales en venta** (anuncio de un portal: Fotocasa,
  habitaclia, pisos.com, Idealista con su API…), con o sin referencia catastral. Catastro sirve para localizar y verificar.
- El **precio del suelo** de cada zona es la mediana del precio pedido por m² de los anuncios reales de solares urbanos de la
  zona (al menos 3 para aprobar); sin anuncios es «concepto» y no se aprueba nada.
- Lo aprobado en la 0.7 sobre parcelas de Catastro o con suelo de hipótesis no vale: se retira (sin borrar) y se rehace el proceso.

## Estado (3-dic-2026, noche)
- [x] Código: solo terrenos en venta (evolutiva, estudio de parcelas, asociación de parcelas tipo, consejo); suelo de zona =
  mediana de anuncios cercanos (≥3); valoración vigente de parcelas; retirada de lo anterior al primer arranque.
- [x] Al arrancar se retiraron 60 proyectos, 3 elevaciones y 2 operaciones publicadas (siguen en la cadena y el libro; las
  operaciones salen de los listados con la marca `retirada`). La evolutiva empezó de cero.
- [x] 88 anuncios reales de Fotocasa (3-dic-2026) registrados como terrenos en venta: `datos/anuncios/fotocasa-2026-12-03.mjs`
  (referencia, precio, bajada publicada, m², calle o barrio, antigüedad, particular). Ubicados con CartoCiudad (IGN) por calle
  o barrio; 10 quedaron fuera por estar lejos de las zonas en estudio.
- [x] Suelo resultante (mediana de anuncios cercanos): Palma · Son Ferriol 1.336 €/m² (solo 2 anuncios: en el barrio no hay
  solares en venta), Badia Blava 597 (7), Llucmajor núcleo 921 (15), Marratxí 612 (14), Campos 430 (8), Santanyí 1.320 (4),
  Las Rozas 522 (8), Las Matas-Pinar-Monte Rozas 382 (8).
- [x] Pruebas: 95 + 3 nuevas (test/terrenos-venta.test.mjs).
- [x] Idealista y pisos.com: leídos en el navegador y cruzados (ver «Cruce de portales»). habitaclia: pendiente.
- [ ] Los anuncios con calle y número se registraron antes del arreglo del portal: falta deducir su referencia catastral
  (CartoCiudad → Catastro) para verificarlos.
- [ ] Contraste oficial: Ministerio de Vivienda, precio medio del suelo por provincia (CSV VDP004_01; 2T-2026 Baleares 567,64
  €/m², provincia de Madrid 420,55 €/m²; no hay dato por municipio accesible).

## Cruce de portales (3-dic-2026, noche)
- Fuentes principales (decisión del usuario): **Idealista, Fotocasa y habitaclia**, además de pisos.com (autorizado). Lectura de
  listados públicos en el navegador, a ritmo de persona, sin registro; cookies no esenciales rechazadas.
- Cargados: Fotocasa (88) + Idealista y pisos.com (`datos/anuncios/idealista-pisos-2026-12-03.mjs`). Resultado: **135 terrenos
  en venta**; **46 parcelas con varios anuncios** (39 en 2 o más portales, 3 en los tres) y 70 anuncios cruzados.
- La misma parcela (superficie ±6 %, precio ±25 %, a menos de 3 km) no se duplica: queda como otro anuncio de esa parcela
  (`E.cruces`, asiento `anuncio.cruzado`). Precio de trabajo = **mínimo publicado**; el consejo avisa de la horquilla para
  negociar y CONDICIONA si la clase de suelo no coincide entre anuncios; si algún portal dice «no urbanizable» o «rústico», o
  todos «urbanizable», la parcela sale de la base.
- Señales: 17 parcelas con precio distinto según el portal (17–25 %), 9 con clase de suelo contradictoria, 1 declarada no
  urbanizable por Idealista (Fotocasa la daba como residencial), 7 parcelas nuevas que solo Idealista clasifica como urbanizables.
- Suelo por zona tras el cruce: Palma·Son Ferriol 1.286 (4), Badia 597 (11), Llucmajor 713 (19), Marratxí 515 (15),
  Campos 955 (11), Santanyí 1.320 (4), Las Rozas 602 (15), Las Matas 436 (14) €/m².
- Pendiente: habitaclia; agente observatorio del Notariado (compraventas, precios, hipotecas firmadas, tendencias, cruce).

## Solo suelo urbano, criterios de búsqueda y Nora (3-dic-2026, noche)
- Decisión del usuario: «residencial» o «urbanizable» NO son urbano. Clase de suelo de cada terreno en venta: urbano si un portal
  lo declara urbano (p. ej. «Urbano (solar)» de Idealista) o Catastro lo verifica por su referencia; si no, «sin clase»,
  «urbanizable» o «no urbano». Base actual: 135 en venta → 67 urbanos, 56 sin clase (solo «residencial» de Fotocasa),
  11 urbanizables, 1 no urbano; 64 en la base (urbano, 250–5.000 m²). El suelo de cada zona solo usa solares URBANOS.
- Criterios de búsqueda de suelo configurables (generales o por ámbito): `POST /api/laboratorio/criterios-suelo`
  { clases: ['urbano','urbanizable'], m2Min, m2Max, precioM2Max, soloConRC, ambito? } (asiento `suelo.criterios`).
- **Nora · Observatorio del Notariado** (agente 12, no vota): lecturas del mapa público del Portal Estadístico del Notariado
  (precio €/m², compraventas, importe y superficie media; últimos 12 meses) por municipio o CP y filtro (casas/pisos,
  nueva/usada); tendencia entre lecturas; avisos al consejo (venta simulada >25 % sobre lo escriturado, mercado estrecho
  <10 compraventas, caída de precio o de compraventas, lectura de más de 31 días). `GET/POST /api/laboratorio/observatorio`.
  Hipotecas y series históricas: requieren registro (gratuito) del usuario en el portal. El Ministerio de Vivienda NO se usa.
- Primeras lecturas (casas de obra nueva, 3-dic-2026): Las Rozas 3.090 €/m² (14 compraventas), Llucmajor 5.573 (21),
  Marratxí 1.643 (15), Campos 6.583 (6), Santanyí 7.702 (7), Palma 9.175 (26).
- Pruebas: 101/101.

## Precio de venta por comparables en venta (3-dic-2026, noche)
- Decisión del usuario: el precio de venta lo marcan las CASAS COMPARABLES EN VENTA en los portales (Idealista, Fotocasa…);
  el Notariado es el contraste, salvo que un agente avise de burbuja o riesgo. Venta de zona = mediana €/m² de casas y chalets
  de 120–450 m² en venta en la zona (≥5; si hay ≥5 de obra nueva, solo esas). `POST /api/laboratorio/comparables`.
  Datos: `datos/anuncios/comparables-idealista-2026-12-03.mjs` (109 casas de Idealista).
- Resultado: Badia 6.098, Santanyí 6.038, Palma·Son Ferriol 4.361, Marratxí 4.043, Campos 3.897, Las Rozas 3.299,
  Llucmajor 2.718 €/m² (Las Matas: solo 3 comparables, mantiene el anterior).
- Alarma de Nora (CONDICIÓN del consejo, revisa una persona): oferta >35 % sobre lo escriturado (sin mercado estrecho) o
  enfriamiento (compraventas −20 % y precio a la baja). Hoy salta en Marratxí (oferta 4.043 frente a 1.643 €/m² escriturado).
- Propuestas: el foco (encargo de Las Rozas) tiene prioridad, pero si allí no hay candidato pasan las demás zonas; solo
  terrenos en venta que cumplan los criterios de suelo.
- Primeros aprobados por el comité en la 0.8: P-0172, P-0173 y P-0175 (3 viviendas, 27–30 % anual, P(pérdida) 0), los tres
  sobre el mismo solar de Calle de Sant Lluc (Sa Torre, Llucmajor; Idealista 339.600 €, 1.063 m²). El consejo los deja
  CONDICIONADOS: otro anuncio de la misma parcela la declara urbanizable → verificar en Catastro y planeamiento.
- Pruebas: 102/102.

## Verificación de parcelas: Catastro + planeamiento + entorno (3-dic-2026, noche)
- Nuevo: `POST /api/laboratorio/verificar-parcela` { terreno, rc, clase, punto, catastro, planeamiento, urbanismo
  { plantasMax, edificable, ocupable, viviendasMax }, ventaEntorno { criterio, comparables[] (≥5) }, hallazgos[], condiciones[] }
  (asiento `parcela.verificada`). La clase verificada manda sobre la etiqueta de los portales; los límites de la parcela pasan a la
  evolutiva (`cabe`); la venta de referencia de esa parcela es la mediana de las casas del estilo en venta en su entorno; lo
  vigente sobre la parcela vuelve al consejo (sin cambiar su estado). Datos: `datos/verificaciones/`.
- **T-0155 · Calle Sant Lluc 4 B (es Puigderrós, «Sa Torre» en Idealista), Llucmajor** — la parcela de los primeros aprobados:
  - Catastro 9163923DD7696S: **urbano (UR)**, 1.063 m², en **propiedad horizontal**: elemento 0001 = vivienda de 2008 (282 m²,
    cuota 50,5 %); elemento 0002 = suelo sin edificar (cuota 49,5 %, con 215 m² de vivienda registrados pero sin construir).
    La ortofoto PNOA lo confirma: casa al sureste, resto vacío. Lo que se vende es casi seguro el elemento 0002.
  - MUIB (informativo): **suelo urbano**, «5 urbana jardín A» (PGOU 1985, UJ-A5N): 2 plantas / 7,5 m, ocupación 60 %, 1 m²/m²,
    80 m² de solar por vivienda, unifamiliar predominante. El «Urbanizable» de Bekkers es una etiqueta mal puesta (su propia
    web dice «solar urbano»).
  - Límites de trabajo: 2 plantas, 428 m² edificables (proyecto de 4 pisos aprobado, licencia caducada; anuncios: 300 y 664),
    316 m² ocupables. Venta del entorno: **4.121 €/m²** (6 adosados/pareados en venta en Sa Torre), no los ~5.900–8.000 de
    Badia Blava/Maioris con que se simularon.
  - Resultado: los 16 proyectos aprobados sobre esta parcela siguen **condicionados** (nota simple y estatutos, cédula
    urbanística, y en todos venta 44–96 % sobre el entorno; casi todos superan edificabilidad u ocupación; 2 tienen 3 plantas).
    La evolutiva ya trabaja esta parcela con sus límites y su venta real.

## Integridad de la cadena tras verificar (4-dic-2026)
- Fallo: la verificación de T-0155 escribió dentro del bloque sellado (referencia catastral, punto exacto, marcas del anuncio) y
  la cadena espacial dejó de verificar («contenido alterado»). El libro contable seguía íntegro.
- Arreglo: el bloque ya no se toca. La verificación va a su lado con su propio hash y su asiento (`parcela.verificada` con
  `hashVerificacion`); `vigente(t)` superpone al leer la referencia y el punto verificados. `verificarCadena()` comprueba también
  la verificación («verificación alterada»). El consejo trabaja sobre copias (antes compartía el objeto del anuncio con el bloque).
- T-0155 reparado con `repararBloqueVerificado` (asiento `cadena.reparada`, n.º 8087): vuelve a sus valores sellados, sacados de
  `copias/estado-antes-verificacion-T0155-20261203-204537.json`. Copia previa: `copias/laboratorio-antes-reparar-cadena-T0155-20261204-121119/`.
  Resultado: 191 bloques, cadena íntegra. Versión declarada corregida a 0.8.0. Pruebas: 104/104.
