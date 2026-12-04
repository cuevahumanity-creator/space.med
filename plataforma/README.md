# space.med

La sociedad de inversión del **modelo CUEVA**: capital que se libera con evidencia.

Las promociones se diseñan en la Galaxia EDRO, se fabrican pieza a pieza, se expiden, se montan y se entregan con el ciclo
CUEVA C01 → C09. El inversor entra en la **promoción completa** o en el **tramo** que quiera (suelo, diseño, fabricación,
logística, montaje, entrega o renta), conecta su **billetera electrónica** y comprueba en su móvil cada asiento del libro.

```
INICIAR-SPACE-MED.cmd            → http://127.0.0.1:8120  (desarrollo: sin contraseñas, motor simulado)
INICIAR-SPACE-MED.cmd red        → además en la red local, para abrir /app/ en el móvil
npm test                         → 15 pruebas (cripto, ECSP, billeteras, puertas, libro, permisos)
npm run marca                    → regenera los SVG de la marca
```

| Dirección | Para quién |
|---|---|
| `/` | Entrada: elige consola, auditoría o app |
| `/consola/` | **Dirección space.med (dev)**: acceso total, sin contraseña |
| `/consola/?perfil=auditor` | **Auditoría externa (dev)**: solo lectura |
| `/app/` | **App del inversor** (PWA instalable): Laura Ferrer, inversora de demostración; en Perfil se cambia a cualquier otro inversor |
| `/marca/` | Logo, símbolo, color, tipografía e icono |

Cada entrada sin contraseña queda en el libro como `acceso.entrada`. Sin `--dev`, `/api/dev/entrar` no existe (404).
Por defecto el servidor solo escucha en `127.0.0.1`; `--red` lo abre a la red local: **no lo hagas en una red que no sea la tuya**
mientras no haya contraseñas.

## Qué hay dentro

- **Modelo CUEVA** (`lib/cueva.mjs`): fases C01–C09 y 8 capas (cápsula `proceso/ciclo-c01-c09@1.0.0`), los 20 estados de pieza del
  Manager con `canAdvanceFrom` (cápsula `proceso/estados-pieza@1.0.0`: una pieza avanza o se queda, nunca retrocede), Serie J
  (`producto/serie-j@1.0.0`) y un despiece orientativo por casa (concepto).
- **Promociones** (`lib/semilla.mjs`): cuatro casas reales de la Galaxia EDRO (genoma, m², coste orientativo, clase energética:
  evidencia *validar*). Suelo, precios y rentas son hipótesis (*concepto*). Cada cifra lleva su fuente y su evidencia.
- **Tramos** y **liberación por evidencia**: el dinero espera en custodia; el motor **propone** liberar cuando las piezas cumplen
  el hito (con la raíz de Merkle de las piezas como evidencia) y **una persona aprueba**. Los hitos documentales se aprueban
  aportando la referencia del documento (se guarda su huella).
- **Puertas GO/NO-GO** (capa 07): ninguna pieza se fabrica, se expide ni se monta si su tramo no llega al 60 %.
- **Cumplimiento**: KYC, PEP, origen de fondos, frecuencia; ECSP (Reglamento (UE) 2020/1503): prueba de conocimientos,
  simulación de capacidad de pérdida, aviso con consentimiento expreso por encima de 1.000 € o el 5 % del patrimonio y 4 días de
  reflexión con revocación. Es una lectura para diseñar la plataforma, **no asesoramiento jurídico**: validar con abogado y CNMV.
- **Libro mayor auditado** (`lib/libro.mjs`): solo se añade; cada asiento encadenado con SHA-256 y firmado con Ed25519; sellos
  de Merkle cada 48 asientos; verificación completa en la consola y **prueba de inclusión verificada en el móvil** con WebCrypto.
- **Billeteras** (`public/comun/cripto/`): keccak-256 y secp256k1 propios (sin dependencias, probados con vectores conocidos).
  Vincular = firma **EIP-4361** (Sign-In with Ethereum); cada orden EURC = firma **EIP-191** que el servidor recupera y comprueba.
  Funciona con MetaMask y cualquier billetera EIP-1193, o con la billetera de desarrollo que se crea en el dispositivo.
- **Pagos EURC y SEPA: simulados.** No se mueve nada en ninguna red ni banco. El anclaje público de los sellos es concepto.

## Novedades 0.7 · laboratorio v2 (red que evoluciona, toda España, equipo ampliado y consejo) y «Elevadas a dirección»

Detalle y diagnóstico en `docs/D-laboratorio-v2.md`.

- **Consola · «Elevadas a dirección»** (`#/elevaciones`): los proyectos que una persona eleva desde el laboratorio tienen su
  sección, su contador y su aviso en vivo (antes se perdían entre las 178 propuestas de rentas de Tesorería). Aprobar = pasa a
  estudio; no abre inversión. Queda en los dos libros.
- **Red**: conjunto de 5 redes con remuestreo y error fuera de bolsa, objetivos normalizados con Huber, AdamW y entrenamiento
  poblacional (la peor red se sustituye por una copia mutada de la mejor: crece si va justa, se poda si sobreajusta). La red
  histórica v1 entra como un miembro más (`datos/laboratorio/red-v1.json`). La criba usa la **fiabilidad** medida (Spearman
  dentro de cada generación) y la incertidumbre del conjunto; 2 hijos al azar se verifican siempre.
- **Evolutiva**: archipiélago (una isla por zona) con migración, nichos, números aleatorios comunes, reevaluación de la élite y
  mutación autoadaptativa. `proponer_proyecto` sin modelo ya no elige al azar: prueba todos los que caben.
- **Ámbitos de estudio**: «estudia Sóller / Girona / Comunitat Valenciana / España» desde el laboratorio o por MCP. Se despliegan
  por zonas con CartoCiudad (IGN) y la lista oficial de municipios de Catastro; Ona reparte las consultas con un bandido de
  Thompson; Mar propone ampliaciones (las activa una persona). Precios fuera del dossier: «concepto» por comunidad hasta que una
  persona fija una referencia con fuente. `--laboratorio-catastro-dia=N` cambia el tope diario de consultas (60).
- **Equipo**: Roc (especialista CUEVA), Nil (tecnología y procesos), Mar (mercado e inversión), Gil (auditor crítico, equipo
  rojo) y un **consejo de expertos** (5 asientos, riesgos y legal con veto) que da la aprobación definitiva, condicionada o
  rechazo. Solo se eleva con aprobación definitiva. Los agentes ganan reputación por **acertar** frente al consejo.
- **Coste de obra por región**: Baleares 2.000 €/m² (dossier), Península 1.650 €/m² (base de la dirección), resto «concepto»;
  presupuesto regional con fuente desde la zona o por MCP. Logística informativa desde la red de producción CUEVA.
- Copia previa de datos en `copias/2026-12-03_space-med-0.6-datos-antes-del-laboratorio-v2/`. 88 pruebas.

## Novedades 0.6 · el salto cuántico (laboratorio de IAs, app de nueva generación, MCP y contratos)

Hecho en tres sesiones en paralelo (encargo en `docs/SALTO-CUANTICO.md`); el detalle de cada parte está en su documento:

- **Laboratorio de IAs** (`docs/A-laboratorio.md`, página `/laboratorio/`): plataforma gemela aislada con 7 agentes
  «cavernarios», cadena de bloques espacial (geohash), Catastro real, red neuronal propia que crece, algoritmo evolutivo con
  CVaR y verificación Monte Carlo, debates, comité, campañas y MCP propio en `/mcp/laboratorio`. Copia aislada del generador
  en `laboratorio/generador/`. Pendiente de clave: cerebro Claude (API de Anthropic) e Idealista (API oficial).
- **App del inversor** (`docs/B-app.md`): cambio de perfil arreglado, cuenta, mercado con libro de órdenes, rendimientos,
  lanzamientos con acceso anticipado, huchas, analítica, alertas, web de escritorio y entrada con billetera (SIWE).
- **MCP del cliente, comportamiento y contratos** (`docs/C-mcp-contratos.md`): `POST /mcp` con token personal, puente stdio
  `mcp/spacemed-mcp.mjs`, autoencoder de comportamiento con segmentos, contratos generados y firmados, y contratos
  inteligentes en Solidity (`contratos/`, sin desplegar ni auditar) con ejecución simulada.
- El servidor carga módulos de `lib/rutas/*.mjs`. Copia previa de datos en `copias/2026-12-02_space-med-v0.5-datos/`. 69 pruebas.

## Novedades 0.5 · OADAC, beneficio para los inversores y servicios del grupo

- La promotora es **OADAC** (programa «OADAC Mallorca»); las sociedades de proyecto, «OADAC Bellavista, S.L.» y «OADAC Badia
  Blava, S.L.» (a constituir). El cambio de nombre se anotó en el libro sin reescribir la historia.
- **Todo el beneficio es para los inversores** menos lo que cobra space.med: la promotora no retiene beneficio.
- **Servicios del grupo space.med** (`SERVICIOS_DEF` en `public/comun/puente-finanzas.mjs`), facturados por space.med o por una
  sociedad del grupo, configurables por operación: constitución, contabilidad, marketing, asesoría, gestión de registros y,
  opcional, comercialización. Los que ya estaban en el presupuesto del dossier no encarecen el proyecto; los nuevos sí y se
  descuentan del beneficio de los inversores. Hallazgo nuevo: operaciones vinculadas (precio de mercado, transparencia, aprobación).
- Ingresos previstos del grupo con los valores por defecto: 49.940 € (Bellavista) + 62.609 € (Badia Blava). Capital de los
  inversores: 1,35× (16,3 % anual) y 1,49× (22,0 % anual). Copia previa en `copias/2026-12-02_space-med-v0.4-datos/`. 35 pruebas.

## Novedades 0.4 · financiación completa y Puente de fondos (beta)

- **Bellavista y Badia Blava se financian al 100 % en la plataforma**, sin capital de la promotora ni banca (decisión del
  promotor, 2-dic-2026): tramo **CAP · Capital del proyecto** (500.000 €) + tramo **OBR · Préstamo de obra de los inversores**
  al 6 % (373.925 € / 965.350 €). Total: 873.925 € y 1.465.350 €. Las cifras del dossier no cambian.
- **Puente de fondos** (`lib/puente.mjs`, `public/comun/puente-finanzas.mjs`): space.med **no toca el dinero**. El inversor firma
  un compromiso (capital, préstamo u operación completa; con sesión o con su billetera), lo garantiza (señal del 10 %, desembolso
  total o aval), transfiere a la **cuenta de la sociedad del proyecto** con referencia única cuando se emite cada **llamada de
  capital**, space.med concilia con el banco y la sociedad **paga a la constructora contra certificación aprobada**. Impagos:
  ejecución de la señal. Comisiones a la sociedad: estructuración, seguimiento CUEVA, operaciones conciliadas y éxito sobre un
  retorno preferente (todo configurable, «concepto»). Dinero simulado en beta; estados, reglas y libro reales.
- **Labs**: 7º modelo «Puente de fondos · sociedad por proyecto» y su primer vehículo piloto **Puente OADAC Mallorca**.
- Hipótesis de trabajo: colocación privada sin autorización de la CNMV; si la captación se abre al público o la plataforma
  llegara a recibir fondos, revisar ECSP y servicios de pago (queda como hallazgo del expediente). Copia previa en
  `copias/2026-12-02_space-med-v0.3-datos/`. 33 pruebas.

## Novedades 0.3 · primeras operaciones reales (programa OADAC Mallorca)

- **Bellavista** (Palma, 1 vivienda Natura) y **Badia Blava** (Llucmajor, 2 viviendas sobre 600 m² con segregación), importadas del
  dossier `Mallorca_Comparativa_Local.html` revisión R04 (2-dic-2026). Datos en `operaciones/oadac-mallorca-r04.json` con la
  **huella SHA-256 del archivo** (también anotada en el libro); imágenes en `public/proyectos/oadac-mallorca/`.
- **Motor económico del dossier portado sin cambios** (`public/comun/dossier-finanzas.mjs`): reproduce al céntimo sus cifras
  (beneficio 278.725 € / 379.650 €, deuda máxima 396.318 € / 1.028.986 €, reserva de intereses 25.000 € / 70.000 €). Las pruebas lo comprueban.
- **Traslado al modelo space.med** (`lib/operaciones.mjs`): tramo **CAP** = los 500.000 € de fondos propios, liberados por hitos que
  salen del calendario de caja del dossier (M0 suelo · M1–M6 estudios/licencia · M7 acta de inicio); tramo **OBR** = la deuda
  modelizada al 6 %, liberada certificación a certificación (propuesta de abrirla a inversores: concepto). Prelación: OBR antes que CAP.
- **Nada abierto a inversión**: tramos «en estudio»; solo **indicación de interés no vinculante** (sin pedir ni recibir fondos).
  El motor de la demostración **no toca** las operaciones reales.
- **Expediente CUEVA**: los 4 hitos del dossier con su lista de comprobación (evidencia → aprobación), circuito de
  certificaciones (presentada → revisada por la DF → aprobada por la promotora → pagada con factura y justificante) y
  **hallazgos**: los pendientes del propio dossier más los del análisis de space.med (IVA del suelo que inmoviliza capital,
  superficie 203 frente a 193,278 m², apalancamiento de Badia Blava sin preventas, parcela de Bellavista sin identificar…).
- Consola: «Operaciones reales» con comparativa de alternativas, presupuesto A + B con cada regla, caja y deuda mes a mes,
  simulador con el motor del dossier, expediente, calidades y condiciones, libro de interés y fuentes. App: sección propia,
  ficha de cada operación e interés no vinculante. Ficha de datos fundamentales en borrador para cada operación.
- Las promociones anteriores quedan marcadas como **demostración** en todas las pantallas. Copia previa de los datos en
  `copias/2026-12-02_space-med-v0.2-datos/`. 30 pruebas.

## Novedades 0.2

- **space.med Labs (beta)** — modelos de negocio derivados de las promociones (`lib/derivados.mjs`): clubes de explotación en
  alquiler (con voto ponderado por compromiso), hipotecas para compradores (pool de inversores + simulador del comprador),
  alquiler con opción a compra, Cartera Viva (mantener el valor con gemelo y neuronas), mercado secundario de participaciones
  (transmisión real de la posición en el libro, pago simulado) y reserva circular de piezas (C09, registro de interés).
  Los inversores **proponen**, la dirección **aprueba** en la misma cola de propuestas; los compromisos **no son vinculantes**.
- **Motor financiero común** (`public/comun/finanzas.mjs`, mismo código en navegador y servidor): cuota francesa, TIR, VAN,
  proyecciones de cada modelo, **cascada de pagos por prelación** y estrés (precio, absorción, retraso, sobrecoste).
- **Consola**: paleta de órdenes **Ctrl/⌘ K**, **flujo del capital** (Sankey inversor → promoción → tramo → estado), **mapa
  esquemático del Mediterráneo** con rutas de piezas, escenarios de estrés por promoción, sección Labs.
- **App**: pestaña Labs con simuladores instantáneos, avisos en tiempo real (campana), «¿Y si…?» por promoción, bienvenida con
  el logo animado, billetera en la cabecera.
- **Ficha de datos fundamentales** imprimible por promoción (`/ficha/?promo=CALA`), con la estructura del anexo I del ECSP.
- **Marca v2**: bóveda de cinco dovelas + órbita, logotipo más fino, logo animado, imagen generativa «Órbitas sobre la trama»
  e imagen para compartir. La v1 se conserva en `public/marca/v1/`.
- Los datos de la 0.1 se **migran solos** al arrancar (asiento `sistema.migracion`); copia previa en
  `copias/2026-12-02_space-med-v0.1-datos/`. 26 pruebas.

## Datos

`datos/estado.json` (proyección), `datos/libro.jsonl` y `datos/sellos.jsonl` (la verdad, solo se añade) y
`datos/secretos/clave-libro.json` (clave privada de firma: no se comparte). Para empezar de cero, para el servidor y borra
`datos/` (se pierde el libro).

## Siguiente

Contraseñas y 2FA, KYC real con proveedor, pasarela de pago real (custodia regulada), conexión con el Manager real
(`GET /piezas`, `/piezas/<id>/historial-estados`) y el Studio, Carpeta Madre del Nexo al entregar (C08), y una app nativa
si la PWA se queda corta.
