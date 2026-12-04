/* space.med · película v4 · composición de cada fotograma: mundo 3D + capa de datos + acabado */
'use strict';
window.RECURSOS = { orto: 'img/orto.jpg', catastro: 'img/catastro.png', ortoP: 'img/orto-p.jpg', catastroP: 'img/catastro-p.png', appop: 'img/ui/app-op.jpg', labCueva: 'img/ui/lab-cueva.jpg', labRed: 'img/ui/lab-red.jpg',
  aprobados: 'img/ui/consola-aprobados.jpg', elevaciones: 'img/ui/consola-elevaciones.jpg', operaciones: 'img/ui/consola-operaciones.jpg', auditoria: 'img/ui/consola-auditoria.jpg', appOp: 'img/ui/app-op.jpg', appLanz: 'img/ui/app-lanzamientos.jpg', appMercado: 'img/ui/app-mercado.jpg', region: 'img/region.jpg', local: 'img/local.jpg', naturaJardin: 'natura/jardin.jpg', naturaAcceso: 'natura/acceso.jpg', naturaAerea: 'natura/aerea.jpg' };
window.prepararPelicula = async function () {
  const carga = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const mundo = new Promise((ok) => { if (window.MUNDO) ok(); else window.addEventListener('mundo-listo', ok, { once: true }); });
  // modelo Natura del generador CUEVA (mallas con su pieza de montaje + calendario del montaje del propio generador)
  const natura = Promise.all([fetch('natura/natura.json').then((r) => r.json()), fetch('natura/natura-bin.json').then((r) => r.json()).then((j) => { const s = atob(j.b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })]).then(async ([cab, bin]) => {
    const imgs = {}; await Promise.all(Object.entries(cab.texturas).map(([k, x]) => (x.src ? carga(x.src).then((i) => { imgs[k] = i; }) : null))); return { cab, bin, imgs }; });
  const [lista, , , , , , , N] = await Promise.all([Promise.all(Object.entries(window.RECURSOS).map(([k, s]) => carga(s).then((i) => [k, i]))), mundo,
    document.fonts.load('700 40px "Space Grotesk"'), document.fonts.load('500 40px "Space Grotesk"'), document.fonts.load('400 20px Inter'), document.fonts.load('600 20px Inter'), document.fonts.load('700 20px Inter'), natura]);
  window.NATURA = N;
  window.IMG = Object.fromEntries(lista); PELI.preparar(); MUNDO.construir(window.IMG);
};
window.pintarPelicula = function (ctx, t) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over';
  MUNDO.pintar(ctx, t); CAPA.capa(ctx, t); PELI.usar(ctx); PELI.acabado(t); };
