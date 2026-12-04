# space.med · La película v4 (3:02): guion y fuentes

## Qué cambia en la v4

La v4 es un solo mundo 3D continuo, hecho con three.js. Una única cámara lo recorre de principio a fin, sin cortes de escena:

- **Luz.** El día y la noche cambian dentro del plano, pasando por un azul de anochecer.
- **Capa de datos.** Encima del mundo va una capa 2D con tarjetas y gráficos vivos. Las etiquetas están ancladas a puntos del mundo.
- **Ritmo.** Todo se mide en compases a 100 BPM (2,4 s por compás): cámara, textos, impactos y música.
- **Música.** La banda sonora se genera en el navegador (Dm–B♭–F–C), con una subida antes de cada sección y golpes en DEFINITIVA y en el logotipo final.

Todo es real salvo lo que la propia película marca como simulado o de demostración.

Versiones anteriores:
- `../pelicula-v1/`: oscura, 3:21.
- `../pelicula-v2/`: clara, 4:05.
- `../pelicula-v3/`: escenas 3D con transiciones, 4:06.

## Secuencia

| Tiempo | Compases | Sección | Qué se ve | Fuente |
|---|---|---|---|---|
| 0:00 | 0–4 | Apertura | Nube de partículas en giro que forma el símbolo 3D de space.med y la marca | `public/marca/` |
| 0:09 | 4–10 | El problema | Muro de 288 hogares: el 38 % con vivienda terminada (92.000 de 240.000 al año), déficit de 750.000. Luego las casas caen sobre la isla | Banco de España, Informe Anual 2025 (prensa) |
| 0:24 | 10–16 | Suelo real | Ortofoto de la comarca. 135 anuncios reales como columnas de luz (altura = €/m² pedido). Madrid aparte. Medianas por zona | Laboratorio: anuncios (Fotocasa 88 · Idealista 45 · pisos.com 2); PNOA © IGN |
| 0:38 | 16–24 | Verificación | Descenso continuo hasta Sant Lluc 4 B: ortofoto, Catastro, contorno, casa, envolvente del planeamiento, precio 6.900 → 4.121; «CONDICIONADOS» | PNOA; Catastro; MUIB; `datos/verificaciones/` |
| 0:57 | 24–30 | Generador | Calle Pizarro 4 (RC 8945405DD7684N, 605 m²). La Natura del generador CUEVA (nanca-natura, 203,9 m²) se monta con SU montaje real: 365 piezas en 9 fases, del calendario del visor del generador; ocupación del 21 %; obra de 409.331 € por tramos (FAB 286.532 · LOG 40.933 · MON 81.866) | Generador (copia del laboratorio, solo lectura): mallas y calendario de montaje; Catastro; recálculo de P-0221 con la Natura en una copia del laboratorio 0.8 (P-0336 de la copia) |
| 1:12 | 30–38 | Red y Monte Carlo | Los genomas suben de la parcela a la red. Después, 1.000 trayectorias con su histograma: base 10,9 % (P5 4,6 %, P(pérdida) 1,0 %) y estrés 3,7 % | Recálculo de P-0221 con la Natura (simulación y análisis del laboratorio 0.8) |
| 1:31 | 38–48 | Consejo | Mesa de 11 agentes como cristales facetados (núcleo, órbita y haz; al hablar se encienden y lanzan un rayo de datos al núcleo) que hablan por turnos con sus frases reales. Marcador 9–0 con 2 abstenciones, Jordi y «DEFINITIVA» | `debate`, `votos`, `comite`, `consejo` de P-0221 |
| 1:55 | 48–51 | Decisión humana | Destello: «La IA propone. Una persona aprueba.» Aprobación de E-0004, asiento n.º 18.549 | Libro de la plataforma |
| 2:02 | 51–59 | Plataforma y app | Galería de 10 tarjetas de cristal repartidas en profundidad (parcela verificada, mercado, red neuronal, operación con Monte Carlo, estrés, comité y consejo, libro mayor, montaje CUEVA, obra por tramos, laboratorio): la cámara la recorre en un solo sentido; cada tarjeta se materializa con un barrido de luz, se conecta con las demás por enlaces de datos y se disuelve al quedar atrás. Termina en el móvil de cristal con la operación en la app | Recálculo de P-0221 con la Natura; Catastro y ortofoto PNOA de Pizarro; comparables del laboratorio; calendario de montaje del generador; libro de space.med 0.8 |
| 2:21 | 59–66 | Dinero y negocio | Inversores → sociedad del proyecto (941.600 €) → puertas FAB, LOG y MON. Las rutas se dibujan y la vivienda se monta al llegar cada tramo. Comisiones «concepto» | Simulación de P-0221; `COMISIONES_DEF` |
| 2:38 | 66–70 | Libro auditado | Espiral de bloques de vidrio con pulsos que suben por la cadena y raíz de Merkle | Libro (más de 18.600 asientos, 388 sellos) |
| 2:48 | 70–76 | Cierre | Seis tarjetas con su gráfico y la marca | API de la 0.8 a 4-dic-2026 |

Las tarjetas del cierre son:
- 135 terrenos;
- 269 proyectos;
- 51 aprobados (19 %);
- 22 agentes;
- 126 modelos;
- 1 operación en estudio.

## Archivos

- `guion.js`: compases, secciones y curva día/noche.
- `mundo.js`: el mundo 3D y la cámara.
- `capa.js`: tarjetas y rótulos.
- `musica.js`: la banda sonora.
- `pelicula.js`: compone cada fotograma.
- `index.html`: el reproductor.

## Revisar y exportar

- **Revisar fotogramas:** sirve la carpeta y abre `revisar.html?t=10,20&c=2&e=0.5`, o usa `node cdp.mjs <url> <png>`.
- **Exportar:** `node exportar.mjs <salida.mp4>`. Abre Chrome sin ventana y genera un MP4 H.264 + AAC a 30 fps.

- **Cámara (v6):** interpolación continua Hermite monótona (Fritsch–Butland) entre fotogramas clave: solo frena donde cambia de sentido; `analisis.html` mide tirones y paradas fotograma a fotograma (único salto: el corte bajo el destello del compás 49,2).
