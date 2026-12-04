# space.med

Material para analizar space.med: la película, la plataforma (consola de dirección y laboratorio de IAs) y la app del inversor.

**Página:** https://cuevahumanity-creator.github.io/space.med/ (cuando GitHub Pages esté activado)

## Contenido

| Carpeta | Qué hay |
|---|---|
| [`pelicula/`](pelicula/) | La película (3:02). `index.html` la reproduce en tiempo real en el navegador (three.js); `space-med-pelicula.mp4` es la versión en vídeo. [`GUION.md`](pelicula/GUION.md) recoge el guion por compases con la fuente de cada cifra. |
| [`plataforma/`](plataforma/) | space.med 0.8: servidor Node sin dependencias, consola de dirección, app del inversor (PWA), laboratorio de IAs, libro mayor auditado, MCP y contratos. Documentación en [`plataforma/docs/`](plataforma/docs/). |

## Probar la plataforma en local

Requiere Node 20 o superior.

```
cd plataforma
npm run dev
```

- Consola: http://127.0.0.1:8121/consola/
- App del inversor: http://127.0.0.1:8121/app/
- Laboratorio: http://127.0.0.1:8121/laboratorio/

El modo desarrollo (`--dev`) entra sin contraseña con perfiles de demostración. `npm test` ejecuta las pruebas.

## Notas

- Dinero, compromisos y rentabilidades son **simulados**: nada está abierto a inversión.
- **Claves:** las claves de firma de `plataforma/datos/**/secretos/clave-libro.json` son de **demostración**. Las firmas del libro publicado se rehicieron con ellas (la firma solo cubre el hash, así que la cadena y los sellos Merkle son los originales). La clave real no se publica.
- **Generador CUEVA:** el motor del generador de viviendas no se incluye. El laboratorio usa su catálogo ya calculado (`plataforma/datos/laboratorio/catalogo-generador.json`); los planos SVG de cada modelo necesitan el motor.
- **Datos:** los anuncios de suelo proceden de portales públicos (Fotocasa, Idealista, pisos.com) a 3-dic-2026; Catastro y ortofoto PNOA © IGN.
- La película es un render offline del mismo código (`pelicula/exportar.mjs`, Chrome sin ventana + WebCodecs).
