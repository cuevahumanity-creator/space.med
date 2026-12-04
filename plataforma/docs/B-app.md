# Sesión B · App del inversor de nueva generación (+ web en el ordenador)

Encargo: `docs/SALTO-CUANTICO.md`, sección «Sesión B». Ficheros de B: `public/app/**`, `lib/rutas/20-app.mjs`,
`test/app.test.mjs`. No se ha tocado `server.mjs` ni ningún fichero común. Probado en el puerto 8132 con datos temporales;
el 8120 (datos reales) no se ha usado ni modificado.

## 1 · El fallo de Perfil («no se puede cambiar de inversor»)

**Causa (reproducida en el navegador).** En `vPerfil` los botones de tema se enlazaban con `$$('[data-tema]')` sobre **todo el
documento**, y la etiqueta `<html data-tema="noche">` también lo cumple. Así `<html>` recibía un `onclick` que llamaba a
`navegar()`, y desde ese momento **cualquier clic en la página repintaba la vista**. Al pulsar el desplegable de inversores, la
vista se volvía a pintar, el `<select>` se destruía y el desplegable se cerraba antes de poder elegir. Nunca llegaba a
`/api/dev/entrar`: por eso en el libro del 8120 no hay ni un solo `acceso.entrada` de la app para un inversor distinto de Laura.
(Con un cambio de valor por programa sí funcionaba; con un clic real, no.)

**Arreglo.**
- Los botones de tema usan `data-elige-tema` y se buscan solo dentro de la vista (`$$('[data-elige-tema]', V)`).
- El desplegable se sustituye por **«Cambiar de inversor»**: una hoja con buscador (Perfil, menú «Más» y barra lateral). Tras
  `POST /api/dev/entrar` **comprueba con `/api/yo`** que el servidor ha abierto la sesión del elegido; si falla, lo dice.
- `navegar()` limpia el `onclick` de la vista anterior y las hojas se cierran con Escape o al cambiar de vista.
- **Service worker v6** (`public/app/sw.js`): red primero **sin caché HTTP**; si un fichero falla al instalar, se instala igual
  (antes un 404 dejaba el service worker viejo); al llegar uno nuevo, la app se recarga una vez.
- **Sesión por canal `sm_app`**: las cookies no se separan por puerto, así que 127.0.0.1:8120, :8131, :8132 y :8133 comparten
  `sm_app`. Si otra pestaña u otra instancia cambia la sesión, `vigilarSesion()` lo detecta al volver a la pestaña y recarga
  avisando, en vez de mezclar la cabecera de un inversor con los datos de otro (lo vimos al diagnosticar).

**Pruebas.** `test/app.test.mjs`: regresión del selector de tema; de extremo a extremo con el servidor real: cambiar de
inversor abre la sesión del elegido y deja `acceso.entrada` en el libro. En el navegador: clics reales en escritorio
(Fondo Ancla → Laura → Tramuntana) y en móvil (Tramuntana → Laura), con cabecera, barra lateral y `/api/yo` coherentes.

## 2 · La app nueva

Rutas por `#hash` (todas en español). Móvil: pestañas **Inicio · Invertir · Mercado · Cartera · Más**. Escritorio (≥ 1000 px):
**barra lateral** («Tu dinero», «Invertir», «Al día»), cabecera con título y vistas a **dos columnas**.

| Vista | Qué hace | API |
|---|---|---|
| `#/inicio` | Saldo total (cartera + cuenta + huchas) con **gráfico por periodos** (1S, 1M, 3M, 6M, 1A, Todo) y cursor; rendimiento del periodo **sin contar el dinero nuevo**; acciones rápidas; destacados; novedades, lanzamientos y favoritos en la columna lateral | `GET /api/app/resumen?periodo=` |
| Acciones rápidas | **Añadir** (SEPA, tarjeta, EURC), **Invertir** (→ Rendimientos), **Mover** (cuenta ↔ huchas), **Retirar**. Dinero simulado, KYC obligatorio, asiento en el libro; desde 10.000 € alerta interna de origen de fondos | `POST /api/app/cuenta/ingresar`, `/retirar` |
| `#/cuenta` | **Movimientos unificados**: órdenes (y devoluciones por revocación), rentas, compromisos y garantías, llamadas de capital, **comisiones** (tu parte de lo que la sociedad paga a space.med, informativa), mercado y cuenta; filtros, agrupados por mes, con nº de asiento | `GET /api/app/movimientos?tipo=` |
| `#/rendimientos` | Los **tramos como productos**: retorno objetivo, plazo, riesgo (Prudente 1–3 · Equilibrado 4–5 · Dinámico 6–7), garantía, captado; filtros por banda y plazo; ficha con simulador; «Invertir» abre la hoja de siempre (KYC, prueba, aviso, reflexión, firma) | `GET /api/app/productos` |
| `#/lanzamientos` | Próximas operaciones (Bellavista y Badia Blava en estudio, más las que estén captando); **reserva de plaza no vinculante** con puesto en la lista; **acceso anticipado** si tienes agente conectado | `GET /api/app/lanzamientos`, `POST .../:id/reservar`, `/api/app/reservas/:id/anular` |
| `#/mercado` | El secundario como **mercado**: precio (% del nominal), variación, volumen 30 d, minigráfico, favoritos | `GET /api/app/mercado` |
| `#/mercado/:tramo` | **Libro de órdenes** (ventas y compras con barras de profundidad), **gráfico de profundidad**, gráfico de precio, últimas transmisiones; comprar una oferta, **orden de compra limitada** (se casa sola con ofertas a ese precio o mejor que caben enteras), vender a una orden de compra, poner a la venta | `GET /api/app/mercado/:tramo`, `POST .../pujas`, `/api/app/pujas/:id/retirar`, `/api/app/pujas/:id/vender` |
| `#/huchas` | Huchas con objetivo, **aportación periódica** (semanal, quincenal, mensual; desde la cuenta; si no hay saldo, aviso) y **autoinversión por reglas** (umbral, riesgo y plazo máximos, %, solo favoritos). Las reglas **proponen**; al aceptar se prepara una orden con pago «saldo» que el inversor **firma** con el circuito normal | `/api/app/huchas…`, `/api/app/propuestas/:id/aceptar|descartar` |
| `#/analitica` | Por fase CUEVA, riesgo, región y promoción; retorno y riesgo medios ponderados; diversificación (HHI y promociones efectivas); liberado por evidencia frente a custodia; vencimientos | `GET /api/app/analitica` |
| `#/alertas` | Alertas de **precio** (mercado), de **hitos** y de **novedades**: usa el almacén de la sesión C | `/api/yo/avisos` (C) |
| `#/favoritos` | Tramos y promociones que sigues (estrella en Rendimientos y Mercado) | `GET/POST /api/app/favoritos` |
| `#/novedades` | **Feed** con las novedades anticipadas marcadas «antes que nadie» | `GET /api/yo/novedades` (C) |
| `#/agentes` | Mi agente: crear (el secreto se ve **una vez**), revocar, confirmar o rechazar lo que propone el agente | `/api/yo/agentes…` (C) |
| `#/contratos` | Contratos con versión, huella, cláusulas y **partes** (quién ha firmado y cómo). Solo se firma lo que está «pendiente de firma», con la billetera del navegador o la del dispositivo (**EIP-191 sobre el texto exacto**) o con la sesión; los borradores se ven pero no se firman | `/api/yo/contratos…` (C) |
| `#/entrar` | Entrada sin contraseña (ver 3) | `/api/app/siwe/*` |

Se mantienen Explorar, promoción, Cartera, posición, Billetera, prueba de conocimientos, Labs y operaciones reales.

**Reglas de la casa.** Cada cifra lleva su evidencia (`sim` en la demostración, `validar` en las operaciones reales del
dossier, `concepto` en hipótesis como el retorno objetivo o las comisiones prorrateadas). La IA y las reglas **proponen**; la
persona aprueba (huchas, agente). Todo lo que cambia deja asiento: `app.cuenta.*`, `app.hucha.*`, `app.autoinversion.*`,
`app.mercado.*`, `app.lanzamiento.*`, `app.favorito`, `acceso.siwe`. Dinero simulado. Estado propio en `soc.E.app`.

## 3 · Entrar desde el ordenador sin contraseña (Sign-In with Ethereum)

1. `POST /api/app/siwe/reto { direccion }` → mensaje EIP-4361 con dominio, nonce y caducidad de 5 minutos (un solo uso).
2. La billetera firma (`personal_sign`): la del navegador (MetaMask, Rabby… EIP-1193) o la **de este dispositivo**.
3. `POST /api/app/siwe/entrar { direccion, firma }` → el servidor recupera la dirección de la firma, busca el inversor con esa
   billetera **verificada** y abre la sesión con `abrirSesion` del contexto (cookie `sm_app`). Quedan `acceso.entrada`
   (modo «Sign-In with Ethereum (EIP-4361)») y `acceso.siwe` (dirección, huella del mensaje y firma).
- Una billetera sin vincular no entra (404 con «vincúlala desde Billetera»). Funciona **también sin `--dev`**.
- **Entrada de desarrollo** intacta: sin sesión y en `--dev` se entra como antes (último inversor elegido o Laura). Tras
  «Salir», la app muestra `#/entrar` con SIWE y la lista de desarrollo.

## 4 · Novedades y acceso anticipado (enganche con la sesión C)

- `lib/rutas/20-app.mjs` importa en caliente `tieneAgente` (`lib/mcp/tokens.mjs`) y `novedadesPara` (`lib/mcp/novedades.mjs`).
  Si no existen, nadie tiene acceso anticipado y la app lo indica. No se escribe en `soc.E.agentes`.
- Con un token de agente activo: Lanzamientos dice «Tienes acceso anticipado» y el botón pasa a «Reservar antes que nadie»
  (la reserva guarda `anticipado: true`); el feed marca las novedades anticipadas.
- Nota de coordinación para C: `side-session-notes/.../B-app-para-C.md`.

## 5 · Vista móvil y vista escritorio en el navegador del ordenador

- **Conmutador** en la web de escritorio: botón «Vista móvil» en la cabecera y en la barra lateral. Dentro del teléfono, el
  botón «Escritorio» de su cabecera vuelve; fuera del marco también están el conmutador «Móvil / Escritorio» y el logotipo.
- **Es la app móvil de verdad, no la web estrechada.** La ventana enseña un teléfono (`public/app/vista.js` y `app-vista.css`)
  con la app cargada dentro en un `iframe` de 390 × 844 (o Android 412 × 915, o pequeño 360 × 740; se elige arriba). Para la
  app, la ventana mide eso: salen las pestañas inferiores, la bienvenida y las hojas y menús con `position: fixed`, que se
  quedan **dentro del marco**. Comparte la sesión (`sm_app`), así que invertir, Mercado, Huchas, Puente de fondos, avisos,
  firma con billetera y SIWE funcionan igual. El teléfono se escala para caber en la pantalla.
- **Se recuerda** en `localStorage` (`sm-app-vista`) y se fuerza con `/app/?vista=movil` o `/app/?vista=escritorio`. La
  dirección de arriba sigue a la del teléfono (`#/mercado`…), así que recargar te deja en la misma pantalla.
- En un móvil real (pantalla estrecha) no hay marco: la app es la de siempre aunque se haya elegido «móvil».
- Detalles: dentro del marco la app lleva `?marco=1` y la clase `en-marco` (hueco para la isla, botón «Escritorio»). Al
  salir o al entrar con SIWE se queda dentro del marco. Service worker v7 con los ficheros nuevos.

## 6 · Abrirla en el móvil de verdad (misma Wi-Fi)

1. En el PC, arranca con la red abierta: `INICIAR-SPACE-MED.cmd red` (equivale a `node server.mjs --dev --simular --puerto=8120 --red`).
   Si Windows pregunta por el cortafuegos, permite **solo «Redes privadas»**.
2. Busca la IP del PC en la Wi-Fi: la vista móvil del ordenador la enseña abajo a la derecha (lo da `GET /api/app/red`), o en
   PowerShell `ipconfig` → «Dirección IPv4» del adaptador Wi-Fi (suele ser `192.168.x.x`).
3. En el móvil, conectado a **la misma Wi-Fi**, abre `http://<IP-del-PC>:8120/app/` (por ejemplo `http://192.168.0.20:8120/app/`).

**Aviso de seguridad.** En modo desarrollo **no hay contraseñas**: cualquiera de esa red puede entrar como cualquier inversor
o como la dirección. Hazlo solo en tu red de casa u oficina (nunca en una Wi-Fi pública) y, al terminar, para el servidor y
vuelve a arrancarlo sin `red` (`INICIAR-SPACE-MED.cmd`).

**Limitaciones por ser `http://` en una IP de la red (no es un «contexto seguro»):** el navegador del móvil no registra el
service worker (no funciona sin conexión ni se instala como app), y la verificación del comprobante en el móvil, que usa
WebCrypto, no está disponible. Lo demás (invertir, firmar con la billetera del dispositivo, SIWE, avisos en vivo) funciona.
Para tenerlo todo haría falta HTTPS (un certificado local o un túnel); queda como siguiente paso.

## Verificado y no verificado

**Verificado**
- `npm test` en verde (35 de antes, las de A y C y 14 de B).
- En el navegador (8132, datos temporales), **escritorio** 1024 px: barra lateral y dos columnas; inicio con gráfico y
  periodos; rendimientos, favorito y hoja de inversión; cuenta y «Añadir» (asiento en el libro); mercado, libro de órdenes y
  orden de compra limitada; huchas → propuesta de las reglas → aceptar → firma EIP-191 con la billetera del dispositivo →
  orden en reflexión; crear token de agente → acceso anticipado en Lanzamientos; analítica; todas las vistas sin errores de consola.
- **Móvil** 375 px: inicio, mercado, «Más» y cambio de inversor.
- **SIWE de punta a punta**: vincular la billetera del dispositivo, salir y volver a entrar firmando (sin contraseña).
- **Service worker activo** con Edge sin interfaz (perfil temporal): registro y cambio de inversor correctos.
- **Vista móvil en el ordenador** (clics reales dentro del teléfono): invertir de punta a punta (hoja, revisión, firma EIP-191,
  asiento), orden de compra en el Mercado, hoja de Huchas, compromiso del Puente de fondos hasta su hoja de firma, avisos,
  salir y volver a entrar con SIWE dentro del marco, volver a escritorio con el botón del teléfono, `?vista=movil`,
  `?vista=escritorio` y cambio de dispositivo (Android). Las hojas quedan dentro del marco.
- **Contratos de punta a punta** (pasos de la sesión C): compromiso de Laura en Bellavista → la dirección genera y emite
  CTR-0003 → Laura lo firma en la app con la billetera del dispositivo (EIP-191) → la dirección registra la firma de la
  sociedad → la app lo muestra «firmado» con las dos partes.

**No verificado**
- La app en un **móvil físico** por la Wi-Fi (no tengo un teléfono a mano): está documentado el camino y la ruta `/api/app/red`
  está probada, pero no se ha abierto desde un móvil real.
- Con **MetaMask** u otra billetera de extensión real (el navegador de pruebas no la tiene); el camino es el mismo `personal_sign`.
- El service worker en el panel del navegador integrado (no admite service workers); solo con Edge sin interfaz.
- Las **novedades anunciadas** por la dirección (no se creó ninguna desde la consola de C).
- La reserva de plaza y la venta a una orden de compra **desde la interfaz** (sí en pruebas automáticas); los `confirm()` del
  mercado y de cerrar hucha no se pulsaron en el navegador.
- Rendimiento con muchos datos; la serie del saldo es una reconstrucción orientativa (interés devengado al retorno objetivo).
- El 8120 no se ha reiniciado: cargará todo esto la última sesión, tras copiar sus datos (las migraciones de B solo añaden `soc.E.app`).
