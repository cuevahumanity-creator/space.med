# Sesión C · Agentes del cliente (MCP), consola de la dirección y contratos

Encargo: `docs/SALTO-CUANTICO.md`, sesión C (2-dic-2026). Todo en beta, dinero simulado, todo deja asiento en el libro y
**la máquina propone, una persona aprueba**. No se ha tocado `server.mjs` ni ningún fichero común (solo se leen).

## Ficheros

| Fichero | Qué es |
|---|---|
| `lib/rutas/30-mcp.mjs` | `POST /mcp` y API de agentes, solicitudes, novedades y avisos |
| `lib/rutas/31-comportamiento.mjs` | API del análisis de comportamiento |
| `lib/rutas/32-contratos.mjs` | API de contratos y de la simulación de contratos inteligentes |
| `lib/mcp/tokens.mjs` | Tokens personales: crear, revocar, autenticar, límite de ritmo, vista de la dirección |
| `lib/mcp/herramientas.mjs` | Las 8 herramientas MCP con su alcance y esquema |
| `lib/mcp/servidor.mjs` | JSON-RPC 2.0: `initialize`, `ping`, `tools/list`, `tools/call` |
| `lib/mcp/novedades.mjs` | Novedades con acceso anticipado, avisos del inversor y solicitudes del agente |
| `lib/mcp/autoencoder.mjs` | Autoencoder propio (retropropagación + Adam, entrenamiento robusto), k-medias++, silueta, PCA 2D |
| `lib/mcp/comportamiento.mjs` | Rasgos por inversor, análisis, segmentos y alertas a Cumplimiento |
| `mcp/spacemed-mcp.mjs` | Puente stdio ⇄ HTTP para Claude Desktop / Claude Code |
| `mcp/cliente-minimo.mjs` | Cliente MCP mínimo (HTTP o stdio), por línea de órdenes y como librería |
| `mcp/README.md` | Instrucciones de conexión |
| `contratos/plantillas.mjs`, `contratos/generador.mjs` | Plantillas con cláusulas, versiones, huella y firmas |
| `contratos/sol/*.sol` | `ParticipacionesCUEVA.sol` (estilo ERC-3643) y `CustodiaHitosCUEVA.sol` (hitos + oráculo) |
| `contratos/simulador.mjs` | Ejecución simulada de los `.sol` enlazada con el puente de fondos |
| `public/consola/agentes.js` (+ `consola.js`, `consola.css`) | Vistas «Agentes · MCP», «Comportamiento», «Contratos» y enlace a `/laboratorio/` |
| `test/mcp.test.mjs`, `test/mcp-comportamiento.test.mjs`, `test/contratos.test.mjs` | 8 pruebas |

Estado nuevo (migración solo añade): `soc.E.agentes` (tokens, solicitudes, avisos, novedades), `soc.E.comportamiento`
(último análisis e historial) y `soc.E.contratos` (contratos y simulaciones). Nada se siembra en los datos reales: los
espacios se crean vacíos la primera vez.

## 1. MCP del cliente

`POST /mcp` · JSON-RPC 2.0 con respuesta JSON · `Authorization: Bearer smk_…`. Sin token o con token revocado o caducado: 401.
Notificaciones: 202 sin cuerpo. `GET /mcp`: 405 (sin SSE). Origen ajeno: 403. 120 llamadas/min por token. Ver `mcp/README.md`.

- **Token personal**: lo crea el inversor (`POST /api/yo/agentes`, alcances `lectura` / `propuestas`, caducidad 1–365 días,
  máx. 5 activos, KYC verificado), se ve **una vez**, se guarda solo su huella. Revoca el inversor o la dirección (se le avisa).
- **Herramientas**: `mi_cartera`, `oportunidades`, `novedades`, `simular_operacion`, `simular_modelo` (lectura);
  `proponer_modelo`, `indicar_interes`, `alertas` (propuestas para crear/borrar). Cada cifra sale con fuente y evidencia.
- **Un agente nunca mueve dinero ni firma**: no hay herramientas para eso (una prueba lo comprueba); `proponer_modelo` deja el
  vehículo «propuesto» en la cola de la dirección; `indicar_interes` deja una **solicitud** que el inversor confirma en la app
  con su consentimiento (`/api/yo/agentes/solicitudes/:id/confirmar`) y solo entonces se registra el interés.
- **Acceso anticipado**: la dirección publica novedades con fecha de publicación general y una ventana de anticipo (48 h por
  defecto). Quien tiene un agente activo las ve antes (`anticipada: true`) por MCP y en `GET /api/yo/novedades`; la app de la
  sesión B ya importa `tieneAgente` y `novedadesPara` para sus «Lanzamientos».

API para la app (sesión B; en la carpeta de notas compartida, `C-api-para-B.md`): `GET/POST /api/yo/agentes`,
`POST /api/yo/agentes/:id/revocar`, solicitudes (`confirmar`/`rechazar`), `GET /api/yo/novedades`, `GET/POST /api/yo/avisos`,
`GET /api/yo/contratos`, `POST /api/yo/contratos/:id/firmar`. Dirección: `GET /api/agentes`, `POST /api/agentes/:id/revocar`,
`POST /api/novedades`, `POST /api/novedades/:id/retirar`.

## 2. Análisis de comportamiento

15 rasgos por inversor (órdenes/mes, importe medio, dispersión, ticket/patrimonio, revocaciones, órdenes nocturnas, hora
habitual en seno y coseno, tramos, riesgo medio, EURC, ráfaga en 24 h, secundario, compromisos e intereses, llamadas de su
agente) → estandarización → **autoencoder 15·10·3·10·15** (tanh, Adam, semilla fija, huella del modelo y de los datos).
Entrenamiento **robusto**: tras el calentamiento, el 10 % de ejemplos con más error no aporta gradiente, para que la red no
«memorice» a los atípicos (sin esto, un inversor sembrado con 12 revocaciones de madrugada no salía; con ello sale a 4× el umbral).
Puntuación = error de reconstrucción; umbral = máx(p95, mediana + 3·1,4826·MAD); explicación = los 3 rasgos peor reconstruidos.
Segmentos por **k-medias++** en el espacio latente (k de 3 a 6 por silueta), con nombre según su rasgo dominante.
`analizar` **no crea alertas**: la dirección marca cuáles van a Cumplimiento (`cumplimiento.alerta` tipo `comportamiento`).
Aviso en pantalla: ayuda para priorizar revisiones, no una decisión automatizada (RGPD art. 22, Ley 10/2010: validar).

## 3. Contratos

Ver `contratos/README.md`. Plantillas con cláusulas (fuente + evidencia) rellenadas con datos reales; versión, huella SHA-256,
estados y firmas de personas (sesión o EIP-191 del inversor; referencia notarial para las sociedades); generación automática por
operación. Contratos inteligentes en Solidity marcados **sin desplegar ni auditar** y su ejecución simulada en JS enlazada con el
puente: depósitos = compromisos CAP; el oráculo CUEVA solo firma un hito con su llamada de capital conciliada; la persona aprueba.

## 4. Consola

Grupo «Agentes y contratos» en la barra lateral: **Agentes del cliente · MCP** (tokens, llamadas, uso por herramienta,
solicitudes, novedades con acceso anticipado, «Cómo conectar»), **Comportamiento** (espacio latente, curva de entrenamiento,
segmentos, atípicos con explicación y envío a Cumplimiento, historial) y **Contratos** (lista, detalle con texto, firmas,
cláusulas, versiones y rastro en el libro; simulaciones con hitos, reglas, roles, transacciones y eventos; código Solidity).
En «Laboratorio» hay un enlace a `/laboratorio/` (sesión A), que se abre en otra pestaña.

## Verificado

- `npm test`: **68 pruebas en verde** (incluidas las de A y B); 8 son de esta sesión.
- MCP con un **cliente real mínimo** por HTTP y por el **puente stdio** (como Claude Desktop): initialize, tools/list y las
  8 herramientas; 401 sin token, con token falso, revocado; 403 por origen; alcances; ninguna herramienta de dinero o firma;
  la solicitud de interés no se registra hasta que confirma el inversor; acceso anticipado sí/no según tenga agente.
- En el navegador (puerto 8133, datos temporales, consola como dirección): vistas de agentes, comportamiento (análisis
  ejecutado y alertas enviadas a Cumplimiento desde la vista), contratos (generación de los de Bellavista, emisión, registro de
  la firma de la sociedad; la del inversor por API → «firmado») y simulación de Bellavista (hito M0 liberado con la llamada
  conciliada; 4 reglas revierten). Sin errores en la consola del navegador. `/laboratorio/` responde.
- Las cifras de `simular_operacion` reproducen las del README 0.5 (Bellavista: 1,35×, 16,3 % anual).

## No verificado

- **Claude Desktop y Claude Code reales** no se han conectado (no se tocó la configuración del usuario). El protocolo sigue la
  especificación MCP 2025-06-18 y se ha probado con el cliente mínimo; falta probarlo con ellos.
- Los **`.sol` no se han compilado** (no hay `solc` en la máquina) ni auditado ni desplegado; la equivalencia con el simulador es
  por diseño y por pruebas del simulador, no por ejecución en una EVM.
- La firma del **inversor en la app** (pantalla) y la confirmación de solicitudes / gestión de tokens en la app las engancha la
  sesión B; aquí se han probado por API.
- Las plantillas de contrato no tienen revisión jurídica. El análisis de comportamiento se ha probado con los datos simulados
  del motor; con datos reales hará falta calibrar umbral y rasgos.
- No se ha probado con los datos del 8120 (regla: pruebas en el 8133 con datos temporales).
