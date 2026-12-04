# Laboratorio de IAs · v2 (3-dic-2026)

Encargo: estudiar la evolutiva, el afinamiento y el funcionamiento de la red neuronal con lo que había hecho hasta ahora y
mejorarla; poder decir a los agentes «estudia esta zona», «amplía a esta comunidad» o «a nivel nacional»; ampliar el equipo
con un especialista CUEVA, uno de tecnología y procesos, uno de mercado e inversión, un auditor crítico y un consejo de
expertos para la aprobación definitiva.

## 1. Diagnóstico de la v1 (datos reales del 8120: 957 turnos, 478 generaciones, 4.221 escenarios)

| Qué | Lo que se vio | Por qué importa |
|---|---|---|
| Evolución | Desde la generación 79, **toda la población era la misma parcela simulada (T-0002) con el mismo modelo** (diversidad 1). La aptitud del mejor pasó de 0,1662 a 0,1688 en 400 generaciones. | Convergencia prematura: el algoritmo dejó de explorar. |
| Red | Decía **99 % de confianza** (1 − error/varianza sobre todo el conjunto), pero en la criba la correlación entre su predicción y Monte Carlo era de **0,02 de media**. | La confianza global no mide lo que importa: ordenar hijos muy parecidos. Se cribaba casi al azar. |
| Red | Había crecido hasta el tope (11-26-26-26-26-4) y **sobreajustaba** (validación ~3× el error de entrenamiento). El margen tenía colas de hasta −9 desviaciones. | Solo sabía crecer; el error cuadrático lo dominaban los escenarios extremos. |
| Validación | El 20 % final del búfer (los escenarios más recientes, todos de la misma población). | No era una muestra independiente. |
| Agentes | Rasgos saturados: rigor 1, optimismo 1, audacia 0 o 1. Se premiaba votar **con la mayoría**. | Aprendían conformismo, no criterio. |
| Parcelas reales | 15 parcelas de Catastro, **ninguna** en la población evolutiva. | La evolución optimizaba parcelas que no existen. |
| MCP | `proponer_proyecto` sin modelo elegía uno **al azar**. | Hallazgo de la primera sesión evolutiva por MCP. |

## 2. Qué se ha cambiado

### Red neuronal (`lib/laboratorio/red.mjs`)
- **Conjunto de 5 redes** con remuestreo estable (hash del escenario): cada red se valida con lo que no ha visto (fuera de bolsa)
  y la dispersión entre redes es la **incertidumbre**.
- Objetivos **normalizados** con mediana e IQR, recortados a ±6 y pérdida de **Huber**: las colas no mandan.
- **AdamW** (decaimiento de pesos desacoplado).
- **Entrenamiento poblacional (PBT)** cada 8 entrenamientos: la peor red se sustituye por una copia de la mejor con
  hiperparámetros mutados y una mutación de arquitectura decidida por el diagnóstico: **poda** si sobreajusta (>1,8×), **crece**
  (ancho o profundidad) si va justa (<1,3×), con un tope de parámetros que depende de los escenarios disponibles.
- **Migración sin pérdida**: la red v1 entra como miembro con 2 entradas nuevas a cero (misma función, comprobado) y los 1.600
  escenarios guardados se amplían a 13 rasgos. Copia en `datos/laboratorio/red-v1.json`.
- Rasgos nuevos, adimensionales (sirven en cualquier región): **suelo/ventas** y **venta/coste**.

### Fiabilidad de la criba (`laboratorio.mjs`)
- Se mide como la **media del Spearman dentro de cada generación** (hijos de la misma isla) entre predicción y Monte Carlo.
  Mezclar generaciones de islas distintas la inflaba (en la prueba daba 97 %; la medida honesta da ~82–86 %).
- La red solo criba si la fiabilidad pasa de 0,3. Mientras no hay 5 generaciones medidas se usa la mitad del R² (prudente).

### Evolutiva (`lib/laboratorio/evolutivo.mjs`)
- **Archipiélago**: una isla por zona; en cada isla se usan sus parcelas **reales** si las hay. Migración de los genes
  financieros cada 6 generaciones.
- **Nichos**: como mucho 3 individuos por (parcela, modelo, viviendas).
- **Números aleatorios comunes** por generación (comparación justa) y **reevaluación de la élite** cada 10 generaciones con
  otra semilla (la aptitud es la media: contra la «maldición del ganador»).
- **Mutación autoadaptativa** (cada genoma lleva su σ).
- **Criba con incertidumbre** (predicción + 0,5·σ) y **2 hijos al azar** verificados siempre.
- `optimizarModelo`: prueba todos los modelos que caben (y 1 o 2 viviendas) con la misma semilla. Lo usan `proponer_proyecto`
  (MCP) y el estudio de parcelas reales.

### Ámbitos de estudio (`territorio.mjs`, `ambitos.mjs`)
- Niveles: isla (el programa de Mallorca), municipio, provincia, comunidad y nacional. Se encargan desde la página del
  laboratorio («¿Qué estudiamos?») o por MCP (`encargar_estudio`).
- Ubicación: **CartoCiudad** (IGN, geocodificador oficial; polígono del núcleo urbano) y lista oficial de **municipios de
  Catastro** por provincia. Comunidades y provincias: tabla propia con códigos INE y la capital de cada provincia.
- Catastro de la DGC **no cubre Álava, Gipuzkoa, Bizkaia ni Navarra** (catastros forales): esas zonas no se exploran solas.
- Cada zona nueva recibe una **parcela tipo simulada** para que la evolutiva estime su economía antes de gastar consultas.
- **Bandido de Thompson**: Ona elige dónde consultar Catastro según los solares encontrados, la prioridad del ámbito y el
  potencial económico de su isla.
- **Precios**: fuera del dossier son referencias «concepto» por comunidad (orden de magnitud del laboratorio, **no son datos
  oficiales**). La consulta automática a las estadísticas oficiales falló el 3-dic-2026 (Ministerio de Vivienda: 503/404; INE:
  error de certificado). Una persona fija la referencia con su fuente (botón «€» de cada zona o `fijar_referencia`) → «validar».
- **Mar** propone ampliaciones (ámbito provincial) cuando una zona de un ámbito amplio da buenos números; quedan «propuestas»
  hasta que una persona las activa.

### Equipo ampliado, análisis y consejo (`agentes.mjs`, `analisis.mjs`)
- **Roc** (especialista CUEVA): encaje en la industrialización, obra por tramos FAB/LOG/MON y puertas GO/NO-GO (`lib/cueva.mjs`).
- **Nil** (tecnología y procesos): calendario del dossier frente al plazo del generador, efecto de 6 meses de retraso, isla o
  península (el coste está calibrado en Mallorca).
- **Mar** (mercado e inversión): evidencia del precio de la zona, sobreprecio y prima sobre el préstamo de obra de la plataforma.
- **Gil** (auditor crítico, equipo rojo): estrés (venta −12 %, obra +10 %, +6 meses, +1,5 puntos a la vez), sensibilidad y
  cuánto puede caer la venta antes de perder.
- **Consejo de expertos** (IA, 5 asientos: presidencia, riesgos, técnica CUEVA, inversión, legal; riesgos y legal vetan):
  **definitiva** (4 de 5, sin veto y con evidencia: parcela de Catastro, precio «validar» o mejor, auditoría sin graves),
  **condicionada** (los números aguantan pero falta evidencia: dice qué) o **rechazo**. **Solo se eleva con definitiva.**
  Una persona puede volver a convocarlo (p. ej. tras fijar un precio con fuente).
- **Reputación por acierto**: cada voto se puntúa contra el consejo (o, si el comité rechazó, contra el consejo «en la
  sombra»). La reputación pesa el voto en el comité (×0,5 a ×1,5). Rasgos acotados (0,05–0,95) con reversión a su base.

### Consola · «Elevadas a dirección»
- Las elevaciones del laboratorio llegaban a la cola de propuestas pero se mezclaban con 178 propuestas de rentas, sin etiqueta
  ni importe. Ahora tienen su sección (`/consola/#/elevaciones`), contador, aviso en vivo, ficha del proyecto (simulación,
  votos, consejo, auditoría, campaña), enlace al expediente y decisión con nota (queda en los dos libros).

## 3. Primeros resultados (copia de los datos reales en el 8133)
- 11 islas (de 5 a 12 nichos cada una, frente a 1 en la v1), PBT podando la red histórica (sobreajustaba 4,7×) y fiabilidad
  de la criba del 82–86 %.
- **Hallazgo**: en la Península las capitales salen en negativo (Palencia −21 %, Córdoba −11 %): el coste de obra está
  calibrado con el dossier de Mallorca (2.000 €/m²) y los precios «concepto» de venta son bajos. Para estudiar en serio fuera de
  Baleares hace falta (1) un presupuesto regional del generador o de una constructora y (2) referencias de venta con fuente.

## 4. Pendiente
- Datos oficiales de precios (Ministerio de Vivienda / INE) y Idealista (API con clave).
- Calibrar el coste de obra por región (hoy, Mallorca para todo).
- Priorizar municipios por población o actividad (hoy, orden aleatorio de la lista de Catastro; el bandido corrige).
- Cerebros Claude (clave de Anthropic) para que los cuatro agentes nuevos razonen con el modelo.

## 5. Coste de obra por región y logística (3-dic-2026, tarde)

Decisión de la dirección: **en la Península, 1.650 €/m² de obra como base donde no haya referencias fiables y reales de
mercado** (evidencia «validar»). Se aplica a la casa de referencia (Natura, 203 m²) y cada modelo escala con su coste del
generador (1.825 €/m² la Natura).

| Región | Obra €/m² | Evidencia | Fuente |
|---|---|---|---|
| Baleares (Mallorca y zonas desplegadas) | 2.000 | validar | dossier OADAC R04 (la calibración de siempre: en Mallorca nada cambia) |
| Península | 1.650 | validar | base fijada por la dirección el 3-dic-2026 |
| Canarias, Ceuta y Melilla | 2.000 | concepto | sin presupuesto: se usa el de Baleares; el consejo lo pide como condición |

- Una persona sustituye la base con un **presupuesto regional con fuente** (botón «€» de cada zona, `POST /api/laboratorio/referencias`
  con `obraM2`, o `fijar_referencia` por MCP). Fijar solo la obra no toca la evidencia del precio de venta.
- **Logística** (informativa, para Nil; no se suma al coste porque la base ya lo incluye todo): nodo de la **red de producción
  CUEVA** más cercano según el Cerebro de CUEVA (Plasencia activo; Hub de Menorca activo, 12.000 m²/año; Madrid en
  implantación; Valencia, Bilbao, Sevilla, Zaragoza, Málaga y A Coruña son territorio libre, sin planta), con travesía marítima
  si hace falta. Camiones = toneladas del despiece CUEVA del generador ÷ 21,7 t (caso Piedrahita: 43,34 m³ en 5 camiones,
  documentado). 67 de 126 modelos tienen despiece completo; el resto usa la mediana (0,207 t/m²).

**Efecto** (400 generaciones, capitales de provincia con precios de venta «concepto»): Madrid pasa a ser viable (9,4 % anual
simulado, P(pérdida) 0); el resto de la Península sigue en negativo porque ahora manda el **precio de venta**: con obra a
1.650 €/m², hace falta del orden de **2.600 €/m² de venta para no perder y ~3.900 para el 10 %** (interpolado entre zonas;
orden de magnitud). El siguiente dato que más vale es el precio de venta real por zona (tasación, estadística oficial o
Idealista). Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-del-coste-regional/`. 88 pruebas.

## 6. Obra 1.200 €/m² fuera de las grandes capitales y publicación de las elevaciones (3-dic-2026, noche)

**Obra** (decisión de la dirección): 1.650 €/m² solo en las grandes capitales «equiparables a Madrid, Barcelona, Bilbao…» y su
área de 25 km: **Madrid, Barcelona, Bilbao, San Sebastián, Valencia y Málaga** (lista en `GRANDES_CAPITALES`,
`lib/laboratorio/territorio.mjs`; se puede ampliar). **Resto de la Península: 1.200 €/m²**. Baleares sigue a 2.000 €/m²
(dossier). Las zonas ya desplegadas se recalculan al arrancar salvo las que tenga fijadas una persona.

**Publicación**: aprobar una elevación (consola «Elevadas a dirección» o laboratorio) ya no solo la marca: la **publica como
operación «en estudio»** (`LAB-<proyecto>`), igual que Bellavista y Badia Blava: mismo motor del dossier con los parámetros del
genoma, tramos OBR y CAP en estudio (captación cerrada, solo interés no vinculante y Puente en beta), expediente CUEVA propio,
hallazgos (cifras simuladas, precio y obra con su evidencia, suelo, urbanismo y condiciones del consejo) y la planta del
generador como imagen (`/api/operaciones-lab/:id/plano`). Sale en la consola (Operaciones reales, sección «laboratorio de IAs»)
y en la app del inversor (Explorar → Operaciones reales). Las dos aprobadas antes (E-0001 → LAB-P-0023 y E-0003 → LAB-P-0021,
Santanyí) se publicaron al arrancar. Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-de-publicar-elevaciones/`.
90 pruebas.

## 7. Objetivos por ámbito, «Aprobados por los agentes» y encargo de Las Rozas (3-dic-2026, noche)

- **Objetivo por ámbito** («hasta N proyectos aprobados»): mientras no se cumple, el ámbito está **en foco**: Ona consulta
  Catastro allí cada 2 turnos con un cupo diario propio (`--laboratorio-catastro-foco=N`, 150 por defecto, mismo ritmo de
  1,2 s), Vera propone solo parcelas reales de sus zonas (hasta 3 proyectos a la vez) y estudia sus parcelas cada 3 turnos.
  Cuenta como aprobado lo que aprueban comité y consejo (definitiva o condicionada). Al cumplirse queda en el libro y los
  agentes vuelven al reparto normal. Formulario en el laboratorio, `objetivo` en `POST /api/laboratorio/ambitos` y en el MCP.
- Un encargo **municipal** despliega todos los núcleos del municipio en CartoCiudad (p. ej. Las Rozas de Madrid y Las
  Matas-Pinar-Monte Rozas).
- **Consola · «Aprobados por los agentes»** (`#/aprobados`): galería de lo que aprueban comité y consejo, con planta del
  generador, parcela (Catastro o simulada), economía del motor del dossier (ventas, coste, beneficio, margen) y riesgo
  (anual, P(pérdida), CVaR, colchón de venta, anual bajo estrés). Ordenar por beneficio, rentabilidad, riesgo, cola, colchón,
  estrés, margen o fecha; filtrar por veredicto, ámbito, zona, texto o «solo parcelas de Catastro». Elevar desde la tarjeta
  (solo con aprobación definitiva). Las cifras se presentan como **estimación Monte Carlo** (no se ocultan como reales).
- Corregido: tras reiniciar, la elevación guardada en el proyecto era una copia y podía quedarse desfasada; ahora se enlaza.
- **Encargo**: A-0002 Las Rozas de Madrid, prioridad 5, objetivo 12 aprobados. Primeras señales: venta «concepto» de la
  Comunidad de Madrid (3.800 €/m²) y obra a 1.650 €/m² dan ~7 % anual, por debajo del 10 % que pide el consejo; el dato que
  más cambia el resultado es un precio de venta real de Las Rozas con fuente.
Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-de-las-rozas/`. 91 pruebas.

## 8. Modo claro y precios de mercado (3-dic-2026, noche)
- **Modo claro** en el laboratorio (botón «Modo claro / oscuro» de la cabecera): usa el tema «día» común de space.med, se
  recuerda y se comparte con la consola. Los dibujos (red neuronal, curva de pérdida, evolución, mapa) toman los colores del
  tema. En la curva de pérdida, las marcas de PBT solo se rotulan si caben.
- **Precios de mercado**: un agente investigador busca el precio de venta de mercado de las zonas sin referencia fiable en
  fuentes públicas (sin abrir idealista.com, por decisión del usuario); Mar los fija por zona con su fuente y periodo
  (evidencia «validar»).

## 9. Nada inventado (3-dic-2026, noche)
Decisión del usuario: «no quiero nada inventado». Las «parcelas tipo» (evidencia «simulado») eran parcelas que el laboratorio
se inventaba para arrancar la evolución; no existían. Ahora:
- No se crean ni al arrancar ni al desplegar zonas (solo en las pruebas, con `parcelasTipo`).
- Al arrancar, las existentes se **retiran** (`E.retirados`, asiento `terreno.retirado`): siguen en la cadena, que solo admite
  añadir, pero quedan fuera de la evolución, de las propuestas, del mapa y de las galerías. Sus proyectos no elevados pasan a
  «retirado». En el 8120: 8 parcelas y 31 proyectos retirados; la galería queda con 36 aprobados, todos sobre Catastro.
- Se trabaja solo con parcelas reales de Catastro (con referencia catastral) y con la del dossier de Badia Blava.
- Los objetivos por ámbito cuentan solo proyectos sobre parcelas reales. 92 pruebas.
Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-de-retirar-parcelas-inventadas/`.

## 10. Parcelas tipo hipotéticas, asociación a parcela real y anuncios reales (3-dic-2026, noche)
Regla del usuario (sustituye a la sección 9): **se puede trabajar con parcelas tipo, pero antes de publicar hay que asociar la
oferta a una parcela real**; y los **anuncios reales** (Idealista, Fotocasa…) que no dan ubicación exacta ni referencia
catastral **existen**: entran en las propuestas diciendo lo que les falta.
- **Parcelas tipo** = hipotéticas (evidencia «simulado»): vuelven las 8 retiradas y sus 31 proyectos; cada zona nueva recibe
  una. Un proyecto sobre parcela tipo no se eleva ni se publica.
- **Asociación** (`asociarParcelaReal`, cada 7 turnos y botón «Buscar ahora» en el expediente): Ona busca en la misma zona una
  parcela real libre (Catastro o anuncio) donde quepa el modelo y de superficie parecida (0,6–1,8×); si la hay, la MISMA oferta
  se vuelve a estudiar sobre ella (simulación, debate, auditoría, comité y consejo con el precio real del suelo) y queda
  enlazada (`asociado` / `asociadoDe`); si no, la zona sube de prioridad para Ona (demanda de parcela).
- **Anuncios** (`POST /api/laboratorio/anuncios`, botón «Añadir anuncio real», herramienta MCP `registrar_anuncio`): portal,
  enlace o referencia, precio pedido, superficie, municipio y zona o barrio; referencia catastral y coordenadas si las hay. Con
  referencia catastral se verifica en Catastro (ubicación exacta); si no, ubicación «aproximada» (punto del anuncio o centro del
  núcleo con CartoCiudad). Evidencia «anuncio»; precio del suelo = precio pedido (negociable). No se extraen datos del portal.
- **Consejo**: parcela tipo → condición (no se aprueba en definitiva); parcela de anuncio o del dossier sin RC → **aviso** (no
  bloquea). Al publicar, hallazgo «UBIC» de severidad alta para localizar y verificar la parcela del anuncio.
- **Consola · filtro «Parcela»**: con referencia catastral · anuncio con ubicación exacta · anuncio con ubicación relativa ·
  parcela del dossier · parcela tipo (falta la real) · «reales (publicables)».
- **Idealista**: la API oficial se pide en https://developers.idealista.com/access-request (formulario: nombre, correo y
  descripción del proyecto); la página no publica precio ni límites. Sin clave no se consulta Idealista de forma automática.
92 pruebas. Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-de-parcelas-hipoteticas-y-anuncios/`.

## 11. Precios de mercado, explorador de la red y La Cueva (3-dic-2026, noche)
- **Precios de mercado** (Mar, `POST /api/laboratorio/mercado`, asiento `mercado.fijado`): mercado = media de lo ESCRITURADO
  (Notariado, casas, por código postal si se puede) y la OFERTA (Fotocasa nov-2026 + Idealista citado en prensa). Aplicado en
  Las Rozas 3.442, Las Matas 2.942, Llucmajor núcleo 2.482, Marratxí-Pòrtol 3.407, Campos 2.748 (solo escriturado: la oferta
  de Fotocasa, +86 %, se descarta por anómala) y Santanyí 4.935 €/m². Zonas con precio del dossier, solo contraste: Badia Blava
  4.852 (dossier 4.680, coherente) y **Palma · Son Ferriol 3.239 frente a 5.665 del dossier (+75 %; escriturado de solo 20
  casas)**. Mar vota en contra si la venta supera el mercado en más del 35 % y el consejo lo avisa por encima del 25 %.
- **Dentro de la red** (`/laboratorio/red.html`, `GET /api/laboratorio/red/explorar`): cada miembro del conjunto con sus pesos;
  zoom y desplazamiento; hilos que se iluminan al pasar por una neurona; tarjetas de neurona (sesgo, activación, de dónde le
  llega y adónde envía) y de hilo (peso y contribución); modo «flujo» con la señal del ejemplo viajando; predicción del miembro y
  del conjunto frente a Monte Carlo; sensibilidad por rasgo; linaje del PBT.
- **La Cueva** (`/laboratorio/cueva.html`): escena animada en vivo con los 11 agentes (iconos propios, aro de reputación,
  nivel, bocadillo con lo que hacen, rayos cuando se dirigen a otro, votos en directo), el consejo y los agentes externos; ficha
  de cada agente con radar de rasgos, reputación, votos y últimas acciones. Iconos también en el grafo del laboratorio.
- **Las Rozas** (objetivo 12): 0/12 por ahora; 11 solares reales, 13 proyectos rechazados, mejor isla 10,0 %. Causa principal:
  las parcelas de Catastro son grandes (1.300–4.500 m²) y el motor del dossier solo admite 1 o 2 viviendas, así que el suelo
  (a 450 €/m² «concepto») hunde la cuenta. Haría falta poder estudiar promociones de más viviendas por parcela.
93 pruebas.

## 12. Promociones de N viviendas, comisión de promociones y La Cueva v2 (3-dic-2026, noche)
- **Motor de N viviendas** (`public/comun/promocion-finanzas.mjs`): el motor del dossier sigue PORTADO SIN CAMBIOS (1 o 2
  viviendas); con 1 o 2 la extensión lo llama tal cual (mismas cifras al céntimo, con prueba). Con 3 a 12 aplica las mismas
  reglas generalizadas: partidas por vivienda × N; A13 y A14 × (N−1); A15 = 1,5 % de (N−1)/N del suelo; ventas escalonadas de 2
  viviendas por mes desde el mes 24 (⌈(N−2)/2⌉ meses más con sus intereses y gastos). Todo lo que el dossier no fija va como
  «concepto». Lo usan el servidor y los clientes (consola, app del inversor, ficha, MCP) en lugar de `dossier-finanzas.mjs`.
- **Evolución**: el genoma elige primero el modelo y luego cuántas viviendas caben (`nMax`: 40 % de ocupación y 0,7 m²/m²,
  tope 12); la mutación puede saltar de N; el optimizador de parcelas prueba N ∈ {1, 2, la mitad, el máximo} por modelo; el
  rasgo de la red para N es logarítmico por encima de 2.
- **Comisión de promociones** (desde 3 viviendas, `decidirComision` en `analisis.mjs`): tras el comité, la propuesta pasa a
  «en comisión» y solo llega al consejo si la comisión la autoriza (sin vetos y al menos 3 votos a favor):
  - **Sira** · urbanismo y división (veto): menos de 150 m² de parcela por vivienda → veto; condición de división horizontal o
    segregación (y urbanización interior desde 5 viviendas).
  - **Iu** · comercial y absorción: rentabilidad con la venta escalonada + 6 meses de retraso; preventas del 30 % si N > 6.
  - **Martí** · producción e industrialización: m² industrializados, camiones y nodo; en contra si se come más del 75 % del Hub
    de Menorca.
  - **Aina** · riesgo y financiación (veto): más de 5 M€ aportados → veto (límite ECSP y concentración); en contra si bajo estrés
    la P(pérdida) supera el 30 %.
  - **Ot** · normativa y licencias (veto): lista de comprobación — licencia de obra mayor y CTE (RD 314/2006), seguro decenal (LOE
    art. 19), propiedad horizontal o segregación (N ≥ 3), garantía de cantidades anticipadas (LOE DA 1.ª, N > 6), posible
    actuación de urbanización con reserva de vivienda protegida (TRLSRU art. 20, N ≥ 5); veto si Catastro dice suelo rústico;
    abstención si no hay referencia catastral. Es una lectura de diseño, no asesoramiento jurídico: validar con abogado y
    arquitecto. Sus condiciones pasan al consejo como avisos.
- **La Cueva v2** (`cueva.js`): agentes en perspectiva alrededor del fuego (llamas y brasas), estalactitas con paralaje, anillo
  del proceso con orbes por proyecto (propuesto → simulado → debate → auditado → comisión → consejo → aprobado), dos estrados
  (consejo de expertos y comisión de promociones), rayos con estela, votos flotando, gemas de las últimas decisiones (clic: abre
  el proyecto), tarjeta al pasar el ratón y ficha del agente con radar de rasgos.
- **Las Rozas**: con los precios de mercado actuales (3.442 €/m²) y suelo a 450 €/m² «concepto», en una parcela real de
  3.136 m² con «Natura Dos casas» la cuenta pasa de −15 % anual con 2 viviendas a ≈ +2,5 % con 6 (P(pérdida) 23 %): las
  promociones ayudan pero el margen sigue siendo estrecho; el precio del suelo es la palanca a validar.
- **Urbanitae**: análisis en `docs/E-urbanitae.md` (pendiente de decisión; no se ha hecho nada con él).
95 pruebas. Copia previa: `copias/2026-12-03_space-med-0.7-datos-antes-de-promociones-n-viviendas/`.
