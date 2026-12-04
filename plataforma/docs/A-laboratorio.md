# Sesión A · Laboratorio de IAs (beta aislada): la «Cueva de agentes»

Plataforma gemela **aislada** dentro de space.med donde siete agentes buscan suelo real en Catastro, diseñan con el motor del
generador de modelos, evolucionan proyectos, los simulan con Monte Carlo sobre los motores reales (dossier y Puente), debaten,
se auditan y lanzan campañas **simuladas**. Nada toca inversores, posiciones ni dinero. Para salir a la plataforma real, una
persona de la dirección **eleva** el proyecto y otra decisión humana lo **aprueba**.

```
node server.mjs --dev --simular --puerto=8131 --datos=<carpeta temporal>   → http://127.0.0.1:8131/laboratorio/
--sin-laboratorio            no crea el laboratorio
--laboratorio-sin-catastro   no consulta Catastro (pruebas sin red)
--laboratorio-intervalo=ms   ritmo de los turnos (3.500 ms por defecto)
node --test "test/laboratorio*.test.mjs"   → 22 pruebas (motor, ciclo, cadena, salida humana, MCP, servidor real y cerebros con una API simulada)
```

## Ficheros

| Fichero | Qué hace |
|---|---|
| `lib/laboratorio/laboratorio.mjs` | Núcleo: estado, libro propio, cadena espacial, turnos de los agentes, ciclo, elevación |
| `lib/laboratorio/red.mjs` | Red neuronal propia (MLP, retropropagación, Adam) que **crece** cuando la validación se estanca |
| `lib/laboratorio/simulador.mjs` | Monte Carlo sobre `public/comun/dossier-finanzas.mjs` y `public/comun/puente-finanzas.mjs`; zonas y referencias |
| `lib/laboratorio/evolutivo.mjs` | Algoritmo evolutivo (aptitud con CVaR, cribado por la red, verificación Monte Carlo) |
| `lib/laboratorio/generador.mjs` | Conexión con el motor del generador (copia en `laboratorio/generador/`) como librería |
| `lib/laboratorio/catastro.mjs` | Conector del Catastro (OVC + WFS INSPIRE, sin clave), con cola, ritmo y caché |
| `lib/laboratorio/idealista.mjs` | Adaptador de la API **oficial** de Idealista, desactivado sin clave. Sin scraping |
| `lib/laboratorio/agentes.mjs` | Los 7 agentes, su cerebro local, cumplimiento, mensajes de campaña y aprendizaje |
| `lib/laboratorio/cerebro-claude.mjs` | Cerebro Claude opcional (SDK oficial o fetch, herramientas del laboratorio, reserva del peor caso, tope, libro) |
| `herramientas/clave-anthropic.mjs` | Guarda la clave de Anthropic sin eco, el tope y la asignación de agentes |
| `public/laboratorio/cerebros.js` | Panel «Cerebros» |
| `lib/laboratorio/mcp.mjs` | Servidor MCP del laboratorio (`POST /mcp/laboratorio`) |
| `lib/laboratorio/geohash.mjs` | Geohash para indexar los bloques |
| `lib/rutas/40-laboratorio.mjs` | Rutas `/api/laboratorio/*`, SSE propio, MCP y enganche con la cola de propuestas |
| `public/laboratorio/` | Página en tiempo real (`index.html`, `lab.js`, `graficos.js`, `lab.css`) |
| `laboratorio/generador/` | **Copia** del generador (7,3 MB) sin `node_modules`, `dist-*`, `.git`, salidas de pruebas, `web/semilla`, `app/assets` ni `datos/` pesados o secretos (solo `datos/modelos`, `datos/edificacion` y `mi-catalogo.json`). El original no se toca ni se arranca |
| `datos/laboratorio/` | Estado, libro (`libro.jsonl`, `sellos.jsonl`, clave Ed25519 propia), `red.json`, cachés y `secretos.json` |

## El ciclo

1. **Buscar terreno (Ona)**: cada 5 turnos consulta Catastro en un punto al azar de una zona del programa OADAC Mallorca
   (Palma · Son Ferriol, Llucmajor · Badia Blava, Llucmajor núcleo, Marratxí, Campos, Santanyí). Coordenadas →
   `Consulta_RCCOOR_Distancia` → hasta 5 parcelas → `Consulta_DNPRC` (clase, uso, superficie, tipo de finca) + WFS
   `GetParcel` (superficie gráfica, punto y polígono). Solo entran **solares urbanos** de 250–5.000 m². Tope de 60 consultas
   automáticas al día (las manuales no cuentan). Una persona o un agente externo pueden añadir una referencia concreta.
2. **Cadena de bloques espacial**: cada terreno es un bloque `T-0001…` con geohash (precisión 8), referencia catastral,
   superficie, precio de trabajo, fuente y evidencia; su hash encadena el del bloque anterior y queda en un asiento
   `terreno.bloque` del libro del laboratorio. `verificarCadena()` detecta cualquier alteración.
   Evidencias: superficie de Catastro **documentado**; precio del suelo **validar** (superficie × €/m² de referencia de la
   zona); parcelas tipo de arranque **simulado** (no existen); parcela de Badia Blava del dossier **validar**.
3. **Red neuronal (Neura)**: MLP 11 rasgos → 4 salidas (margen, rentabilidad anual, P(pérdida), CVaR 5 %), tanh + Adam,
   entrenada con los escenarios Monte Carlo que generan la exploración y la evolución (hasta 1.600). Si la validación no mejora
   un 2 % en 15 turnos, añade 4 neuronas (sin cambiar lo que predice) y, con el ancho al tope (24), otra capa (hasta 4).
4. **Evolución (Vera)**: genoma = parcela + modelo del generador + nº de viviendas (1–2) + venta respecto a la referencia +
   factor de obra + capital/préstamo + tipo + comisiones del Puente. Cada 2 turnos: torneo, cruce, mutación, **cribado por la
   red** (cuando su confianza pasa del 30 %) y **verificación Monte Carlo** (160 escenarios) de los 6 mejores; elitismo.
5. **Proponer → simular → debatir → auditar → comité → campaña**: Vera propone el mejor candidato verificado; Bru revisa con
   el generador; simulación completa de 1.000 escenarios con huella; debate de los siete (cada voto, un asiento); Telm audita
   (recalcula con otra semilla, revisa fuentes, evidencias, libro y cadena); Lia revisa cumplimiento (lectura de diseño, no
   asesoramiento jurídico); el **comité de agentes** aprueba con mayoría y sin veto, solo **dentro** del laboratorio; Pau lanza
   una campaña A/B con **inversores sintéticos**.
6. **Parcelas reales**: cada 9 turnos, si una parcela documentada no tiene proyecto, Vera la estudia (muestreo + mutación +
   Monte Carlo) y lleva la mejor combinación al comité aunque no llegue a su umbral: se decide con cifras. La financiera
   puede vetar (como auditoría y cumplimiento).
7. **Salir**: en la ficha del proyecto, una persona de la dirección pulsa «Elevar a la dirección» (no se puede con parcela
   simulada). Se crea una propuesta **pendiente** tipo `laboratorio` en la cola de la consola y un asiento
   `laboratorio.elevacion` en el libro real. Aprobarla (en la consola o en el laboratorio) significa «pasa a estudio de la
   plataforma»: **no abre inversión** ni crea tramos.

## Supuestos del simulador (para el auditor)

- Venta ~ N(0, 9 %) − 90 % del sobreprecio respecto a la referencia, con σ que crece con el sobreprecio · obra +2 % ± 6 % ·
  retraso de 1–9 meses en el 35 % de los escenarios · tipo ± 0,6 puntos. Todo «concepto».
- Coste de obra = presupuesto del generador × 1,096 (calibrado con el dossier: Natura 2.000 €/m² frente a 1.825 del
  generador). Venta de referencia por zona (Palma y Badia Blava del dossier R04; resto, hipótesis «concepto») corregida por
  calidad y por tamaño ((203 / m²)^0,25).
- Límites urbanísticos de trabajo: ocupación 40 % y 0,7 m²/m² (validar con el planeamiento). Solo vivienda unifamiliar (el
  motor del dossier es de 1–2 casas): fuera bloques plurifamiliares e interpretaciones de obras de autor del catálogo.
- «Rentabilidad anual del conjunto»: capital + préstamo de obra (los dos los ponen inversores de la plataforma); si el
  capital no cubre una pérdida, el déficit cae en el préstamo. Aptitud = 0,4·media + 0,6·CVaR 5 % − 0,5·P(pérdida).

## Cerebros

- **Local** (siempre, sin coste): intervenciones con las cifras del simulador y del libro, voto y motivos; los rasgos de cada
  agente (audacia, rigor, optimismo) se mueven con los resultados del comité y de las campañas.
- **Claude** (opcional, `lib/laboratorio/cerebro-claude.mjs`): turno con **herramientas reales** del laboratorio
  (`ver_proyecto`, `simular` —Monte Carlo con la semilla que elija—, `consultar_libro`, `verificar_libro`, `ver_parcela`); la
  respuesta final llega por la herramienta `emitir_intervencion` (`strict`). Hasta 5 vueltas por intervención.

### Activar los cerebros Claude (lo hace la persona, en SU consola)

Desde la carpeta `space-med`:

```
node herramientas/clave-anthropic.mjs
```

Pide la clave **sin mostrarla** (no se admite como argumento, para que no quede en el historial), el tope de gasto en dólares
(2 $ por defecto) y qué agentes usan Claude (`todos`, `vetos` = auditor y cumplimiento, o `ninguno`; quien lo ejecuta es la
persona que lo aprueba y queda en el libro). Se guarda en `datos/laboratorio/secretos.json`; el servidor lo lee solo en unos
segundos, **sin reiniciar**. Otras órdenes: `--estado` (dice si hay clave, nunca su valor), `--tope=5`, `--asignar=todos`,
`--quitar`. También vale la variable `ANTHROPIC_API_KEY`. La clave nunca se imprime, no llega al navegador ni al libro.

En `/laboratorio/` → **Cerebros**: clave presente/ausente y de dónde sale, gasto y tope, llamadas por hora, conexión, y por
agente su cerebro, modelo y esfuerzo, gasto, llamadas y el último cambio con la persona que lo aprobó. El conmutador
Local/Claude (solo la dirección) pide confirmación y deja un asiento `agente.cerebro`. Sin clave se puede asignar Claude: el
agente sigue con el local hasta que haya clave.

### Cómo se conecta y cuánto gasta

- **Transporte**: el SDK oficial `@anthropic-ai/sdk` si está instalado (carga diferida); si no, HTTP directo con `fetch`
  (`POST /v1/messages`, `anthropic-version: 2026-10-21`, beta `server-side-fallback-2026-07-01` con `fallbacks: "default"`).
  space.med sigue sin dependencias: arranca y pasa las pruebas sin el SDK. `anthropic.baseURL` (o `ANTHROPIC_BASE_URL`)
  permite apuntar a otro servidor (las pruebas usan uno local que imita la API). `anthropic.transporte`: `auto`, `fetch` o `sdk`.
- **Tope**: antes de cada llamada se **reserva el peor caso** (entrada estimada + `max_tokens`, a 5 $/25 $ por millón por si
  responde el modelo de respaldo); si no cabe en el tope, no se llama. Al alcanzarlo, el cerebro se **apaga** solo y vuelven
  los locales; subir el tope lo reactiva. Además, 40 llamadas por hora como máximo (`anthropic.maxLlamadasHora`).
- **Errores** (red, HTTP, rechazo del modelo, respuesta fuera del esquema, sin intervención final): vuelve el cerebro local en
  ese mismo turno y el motivo se ve en el debate.
- **Libro**: `cerebro.llamada` (modelo pedido y servido, esfuerzo, tokens, coste, reserva, gasto y tope), `cerebro.reserva.denegada`,
  `cerebro.error`, `cerebro.apagado`, `cerebro.clave` (presente/ausente, nunca el valor) y `agente.cerebro` (quién lo aprueba).
- **Modelos y estrategia** (revisado con la skill `claude-api`): todos con **`claude-opus-5-5`** (4 $/20 $ por millón: el más
  capaz de su gama y más barato que Opus 5 y 4.8) y el ahorro en el **esfuerzo**: `high` para quien puede vetar (Telm,
  auditor, y Lia, cumplimiento; `max_tokens` 6.000) y `low` para el resto (`max_tokens` 3.000). Motivos: la skill recomienda
  medir primero el modelo más capaz con menos esfuerzo antes de montar una cascada de modelos (en estos modelos un esfuerzo
  bajo suele igualar a modelos anteriores con esfuerzo alto); un solo modelo comparte caché y comportamiento; y degradar a un
  modelo más barato es una decisión del usuario. Si se quiere, se cambia sin tocar código: `anthropic.modelos` en
  `secretos.json`, por agente, por rol o `defecto` (p. ej. `{ "defecto": "claude-sonnet-5-5", "auditor": "claude-opus-5-5" }`;
  Sonnet 5.5 cuesta 2 $/10 $). Estimación orientativa (sin medir con clave real): una intervención `low` ronda 0,02–0,04 $ y
  una `high` 0,05–0,15 $; con los siete en Claude, un proyecto completo cuesta del orden de 0,3–0,6 $ y el tope de 2 $ da para
  unos pocos proyectos antes de volver al local.

## MCP del laboratorio

`POST /mcp/laboratorio` (JSON-RPC 2.0, respuesta JSON). Acceso con `Authorization: Bearer <mcpToken de secretos.json>` o con
la sesión de la dirección. Herramientas: `estado_laboratorio`, `buscar_terreno`, `proponer_proyecto`, `simular`, `debatir`,
`auditar`, `votar`, `campana`. El agente externo aparece en el grafo; ninguna herramienta saca nada del laboratorio. El botón
«MCP» de la página da la orden `claude mcp add` lista para copiar.

### Conectar Claude Code o Claude Desktop (sin copiar el token)

`laboratorio/mcp-stdio.mjs` es un puente stdio que lee el token de `datos/laboratorio/secretos.json` en el propio equipo, así
que el token no aparece en ninguna configuración ni en la web. Desde la carpeta `space-med`:

```
claude mcp add cueva-laboratorio -- node laboratorio/mcp-stdio.mjs
```

O en `.mcp.json` del proyecto / la configuración de Claude Desktop (con la ruta completa del fichero):

```json
{ "mcpServers": { "cueva-laboratorio": { "command": "node", "args": ["<ruta>/space-med/laboratorio/mcp-stdio.mjs"],
  "env": { "CUEVA_LAB_AGENTE": "Claude · mi rol" } } } }
```

`CUEVA_LAB_URL` cambia el servidor (por defecto `http://127.0.0.1:8120/mcp/laboratorio`). No he creado el `.mcp.json`: añadir
un servidor MCP a la configuración de Claude Code lo decides tú. Para scripts y subagentes, `laboratorio/mcp-cliente.mjs`
hace una llamada (`--agente="Nombre" <herramienta> '<json>'`, `--listar`, `--resumen`). Puente y cliente envían cada
petición en lote con el `initialize` del agente: así varios agentes con el mismo token salen como nodos distintos del grafo.

## API

`GET /api/laboratorio/estado · red · proyectos/:id · bloques/:id · libro · libro/verificar · generador/modelos ·
generador/plano/:id · eventos (SSE) · mcp` (dirección o auditoría) · `POST control · explorar · catastro ·
agentes/:id/cerebro · proyectos/:id/elevar · elevaciones/:id/decidir` (solo dirección).

## Primera tanda (datos de la instancia del usuario, `datos/laboratorio/`)

Copia previa de `datos/` en `copias/2026-12-02_space-med-v0.5-datos-antes-del-laboratorio/` (misma huella del
libro). La tanda se hizo con el laboratorio en solitario (sin tocar la sociedad ni el libro reales): 3 solares urbanos reales de
Catastro en Llucmajor (8950213DD7685S, 600 m²; 8444502DD7684S, 401 m²; 8562902DD7686S), 10 consultas de exploración en las
seis zonas, 85 turnos, 42 generaciones y 8 proyectos: 5 sobre parcelas tipo simuladas (12,6–20,8 % anual simulado) y 3 sobre
parcelas reales (10,8 %, 10,8 % y 8,5 %; este último rechazado con veto de la financiera). Libro (130 asientos, 2 sellos) y
cadena íntegros. Cuando se reinicie el 8120 con este código, el laboratorio sigue desde ahí.

## Verificado y pendiente

Verificado: pruebas `test/laboratorio-*.test.mjs`; Catastro real (OVC y WFS) desde el servidor; ciclo completo en el puerto 8131;
página en el navegador (grafo, red, pérdidas, evolución, mapa, debates, tarjetas con planos del generador, campañas,
actividad, conectores, MCP).

Cerebros (verificado sin clave real, contra un servidor local que imita la Messages API): turno con herramientas reales,
reserva del peor caso, gasto acumulado por agente, apagado al tope y reactivación, errores de red/HTTP/rechazo con vuelta al
local, libro, recarga en caliente de la clave y asignación por la persona del script; transporte por `fetch` (sin SDK) y por un
SDK de prueba. Panel «Cerebros» comprobado en el navegador.

Sin verificar: el cerebro Claude contra la API real de Anthropic (no hay clave) y con el SDK oficial instalado (no lo está);
el coste real por intervención (las cifras de arriba son estimaciones); Idealista con clave real; la consola no
tiene etiqueta propia para las propuestas tipo `laboratorio` (se ve el texto; la etiqueta es de la sesión C). Los precios de
suelo y de venta fuera del dossier son hipótesis.
