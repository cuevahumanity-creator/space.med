# space.med · el salto cuántico (encargo del 2-dic-2026)

Documento de trabajo para las sesiones que continúan el desarrollo. Léelo entero antes de empezar.

## Contexto (lo que ya existe)

- `space-med/` (Node ≥ 20, sin dependencias, versión 0.5.0). Arranque: `node server.mjs --dev --simular --puerto=8120`.
  **El 8120 es la instancia del usuario con datos reales: NO la uses para pruebas.** Cada sesión prueba en su propio puerto
  (A: 8131, B: 8132, C: 8133) con `--datos=<carpeta temporal>`. Antes de tocar `datos/` del 8120, copia en
  `copias/AAAA-MM-DD_space-med-<versión>-datos/`.
- Lee `README.md` (novedades 0.2–0.5) y la memoria del proyecto. Reglas de la casa CUEVA: cada cifra con fuente y evidencia
  (documentado · validar · simulado · concepto); **la IA propone y una persona aprueba**; todo lo que cambia deja asiento en el
  libro (`lib/libro.mjs`, SHA-256 + Ed25519 + Merkle). Todo lo visible, **en español**. La promotora se llama **OADAC**
  (no uses «NANCA» en nada visible). Operaciones reales: Bellavista y Badia Blava (programa OADAC Mallorca), financiadas al
  100 % en la plataforma; el beneficio es de los inversores menos lo que cobra el grupo space.med (comisiones y servicios).
- **Módulos de rutas**: el servidor carga `lib/rutas/*.mjs` en orden; cada uno exporta `default (ctx) => void` y recibe
  `{ ruta, soc, libro, motor, emitir, necesita, yo, cuerpo, actorDe, esStaff, abrirSesion, sesiones, fallo, ahora, json,
  CABECERAS, DEV, DATOS, RAIZ, VERSION, ARG }`. `ruta(metodo, patron, fn)` igual que en `server.mjs`. Las rutas `/mcp` y
  `/mcp/...` también pasan por el enrutador. **No edites `server.mjs`**: añade tu módulo. Guarda tu estado en
  `soc.E.<tu-espacio>` y llama a `soc.guardar()`, o en tu propia carpeta de datos.
- **Reparto de ficheros para no pisarse** (las tres sesiones trabajan a la vez en la misma carpeta, sin git):
  - Sesión A · Laboratorio: `lib/laboratorio/**`, `lib/rutas/40-laboratorio.mjs`, `public/laboratorio/**`, `laboratorio/**`, `test/laboratorio*.test.mjs`.
  - Sesión B · App del inversor: `public/app/**`, `lib/rutas/20-app.mjs`, `test/app*.test.mjs`.
  - Sesión C · Agentes del cliente (MCP), consola y contratos: `lib/rutas/30-*.mjs`, `lib/mcp/**`, `mcp/**`, `contratos/**`, `public/consola/**`, `test/mcp*.test.mjs`, `test/contratos*.test.mjs`.
  - Ficheros comunes (`public/comun/*`, `lib/*.mjs` existentes, `README.md`): solo **añadir** al final, nunca reescribir; cada
    sesión documenta lo suyo en `docs/<A|B|C>-*.md` y la última que termine fusiona en el README.
- `npm test` debe seguir en verde (35 pruebas hoy) y cada sesión añade las suyas.

## Sesión A · Laboratorio de IAs (beta aislada): la «Cueva de agentes»

Plataforma gemela **aislada** del resto (datos en `datos/laboratorio/`, libro propio, nada toca a inversores ni a dinero real)
donde agentes —«Claudes cavernarios»— evolucionan, interactúan y generan modelos de negocio, **siempre cribados por simulación**.

1. **Copia del generador** (pedido explícito del usuario): copia `Desktop\CUEVA\Generador de Modelos Cliente\Generador_Propuestas`
   a `space-med/laboratorio/generador/` **excluyendo** `node_modules`, `dist-*`, cachés y datos pesados (ocupa 1,5 GB con todo).
   Es una copia para el laboratorio: el original no se toca ni se arranca. Estudia su `README.md`, `core/` y `server/` para
   conectar los agentes a su motor de modelos (tipología Natura, superficies, parcelas) llamándolo como librería o en su propio
   puerto (nunca el del original).
2. **Cadena de bloques espacial**: cada terreno encontrado es un bloque geoindexado (geohash) en el libro del laboratorio, con
   fuente, superficie, referencia catastral, precio y evidencia. Mapa vivo de bloques.
3. **Conectores de suelo**: Catastro (servicios públicos OVC de la Sede Electrónica del Catastro, sin clave: consulta por
   referencia catastral y por coordenadas) funcionando de verdad; Idealista mediante su **API oficial** (OAuth de cliente,
   `api.idealista.com`), preparado pero desactivado hasta que el usuario aporte clave; **nada de scraping** (incumple sus
   condiciones). Datos de suelo con evidencia «documentado» (Catastro) o «validar».
4. **Red neuronal interna que crece**: MLP propio en JS (backprop + Adam) entrenado con escenarios Monte Carlo del motor del
   dossier (`public/comun/dossier-finanzas.mjs`) y del puente (`public/comun/puente-finanzas.mjs`); predice margen, TIR y
   probabilidad de pérdida de un candidato. **Crece** (añade neuronas/capas) cuando la validación se estanca; guarda su
   historia (pérdida, arquitectura) para verla.
5. **Algoritmo evolutivo**: genomas de proyecto/modelo (parcela, nº de viviendas, tipología, precio, reparto capital/préstamo,
   comisiones…), selección por aptitud = rentabilidad ajustada al riesgo (CVaR), cribado rápido por la red y **verificación
   Monte Carlo** antes de proponer. Generaciones visibles.
6. **Agentes**: varios cavernarios con roles (explorador de suelo, arquitecto con el generador, financiero, auditor,
   abogado/compliance, marketing). Cerebro **local** (algorítmico, siempre activo, sin coste) y cerebro **Claude** opcional
   (API de Anthropic con clave en `datos/laboratorio/secretos.json` o `ANTHROPIC_API_KEY`, con tope de gasto; **carga antes la
   skill `claude-api`** y usa los modelos actuales). También entrada para agentes externos por **MCP** (servidor MCP del
   laboratorio en `/mcp/laboratorio`, herramientas: buscar_terreno, proponer_proyecto, simular, debatir, auditar, votar, campaña).
   Ciclo: buscar terreno → proponer → simular → debatir → auditar → aprobar → campaña de marketing y captación **dentro del
   laboratorio**. Para que algo salga a la plataforma real, propuesta a la dirección (la persona aprueba).
7. **Visual y dinámico** (`/laboratorio/`): grafo vivo de agentes e interacciones, red neuronal dibujada (capas, pesos,
   activaciones), curva de evolución por generación, mapa de la cadena espacial, debates, tarjetas de inversión, campañas y
   actividad en tiempo real (SSE).
8. Arranca el laboratorio con 5–7 agentes trabajando y deja datos de una primera tanda real (Catastro) y simulada.

## Sesión B · App del inversor de nueva generación (+ web en el ordenador)

1. **Fallo**: en Perfil no se puede cambiar de inversor. Diagnosticar en el navegador (ojo a la caché del service worker
   `public/app/sw.js` y a la sesión por canal `sm_app`) y arreglarlo con prueba.
2. **Evolución** con nuestra identidad, tomando ideas de Revolut, Binance y EVO: inicio con saldo total y gráfico por periodos,
   acciones rápidas (añadir dinero, invertir, mover, retirar — simulado), **cuenta** con movimientos unificados (órdenes,
   rentas, compromisos, llamadas, comisiones), **Mercado** (secundario como libro de órdenes con profundidad, precio y gráfico),
   **Rendimientos** (tramos como productos tipo Earn, por riesgo y plazo), **Lanzamientos** (próximas operaciones con
   **acceso anticipado**), **Huchas** con aportación periódica y autoinversión por reglas, **Analítica** (por fase, región,
   riesgo), **alertas** de precio y de hitos, favoritos. Todo con el libro y las reglas actuales (KYC, prueba, reflexión).
3. **Perfil en el navegador**: la app debe verse como web de escritorio (barra lateral, varias columnas) además de móvil, y
   permitir **entrar desde el ordenador** sin contraseña de desarrollo: **Sign-In with Ethereum** con la billetera del
   navegador (la de dispositivo o MetaMask) usando `abrirSesion` del contexto; mantener la entrada de desarrollo.
4. **Novedades y oportunidades antes**: feed con acceso anticipado para quien tenga agente conectado (ver sesión C).

## Sesión C · Agentes del cliente (MCP), consola de la dirección y contratos inteligentes

1. **El cliente conecta su agente («dot») por MCP**: servidor MCP en el propio servidor (`POST /mcp`, JSON-RPC 2.0, transporte
   HTTP con respuesta JSON; `initialize`, `tools/list`, `tools/call`) con **token personal** que el inversor crea y revoca en la
   app (alcances: lectura, propuestas). Herramientas: mi_cartera, oportunidades, novedades (con acceso anticipado),
   simular_operacion, simular_modelo, proponer_modelo (va a Labs y lo aprueba la dirección), indicar_interes, alertas.
   **Un agente nunca mueve dinero ni firma**: propone y el humano confirma en la app. Puente stdio en `mcp/spacemed-mcp.mjs`
   para Claude Desktop/Code, con instrucciones de configuración. Pruebas con un cliente MCP mínimo.
2. **Análisis de comportamiento (deep learning)** sobre las operaciones: autoencoder propio en JS sobre rasgos de cada
   inversor (frecuencia, importes, revocaciones, horarios, tramos) → puntuación de anomalía y segmentos (k-medias en el espacio
   latente); alertas a Cumplimiento cuando proceda. Vista en la consola.
3. **Contratos**: generación automática (acuerdo de inversión, compromiso, pacto de socios, mandato de servicios con el grupo
   space.med) desde plantillas con cláusulas, versiones, huella y estado de firma; y **contratos inteligentes** en Solidity
   (`contratos/`): participaciones con permisos (estilo ERC-3643) y custodia con liberación por hitos que valida un oráculo
   CUEVA, más su ejecución simulada en JS enlazada con el puente de fondos. Claramente marcados: sin desplegar ni auditar.
4. **Consola** evolucionada para la dirección: tokens de agentes, comportamiento, contratos, enlace al laboratorio.

## Al terminar cada sesión

Pruebas en verde, documentación en `docs/`, y avisar de lo que no se verificó. La última sesión copia los datos del 8120 y lo
reinicia para cargar todo (las migraciones deben conservar la historia).
