/* space.med · película v4 · UN SOLO MUNDO 3D con una cámara continua (sin cortes), bloom real y paso de día a noche.
   Todo se coloca en función del tiempo t (determinista). Unidades: metros. Datos reales: anuncios, Catastro, PNOA, P-0221. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const G = window.GUION, { t: T } = G, W = 1920, H = 1080;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), seg = (x, a, b) => cl((x - a) / (b - a)), lerp = (a, b, p) => a + (b - a) * p;
const io = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2), out = (p) => 1 - Math.pow(1 - p, 3), suave = (p) => p * p * (3 - 2 * p);
const muelle = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 - Math.exp(-6.5 * p) * Math.cos(10.5 * p));
const V = (x, y, z) => new THREE.Vector3(x, y, z), COL = (h) => new THREE.Color(h);
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = THREE.SRGBColorSpace;
const escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, W / H, 0.05, 900000);
escena.fog = new THREE.Fog(0x040A16, 1000, 100000);
const composer = new EffectComposer(R); composer.setSize(W, H); composer.addPass(new RenderPass(escena, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.9, 0.6, 0.2); composer.addPass(bloom); composer.addPass(new OutputPass());
const hemi = new THREE.HemisphereLight(0xEAF2FF, 0x8090A0, 1.7); escena.add(hemi);
const sol = new THREE.DirectionalLight(0xFFF2E2, 2.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.02; escena.add(sol); escena.add(sol.target);
const tex = (img) => { const t = new THREE.Texture(img); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t; };
function circuloTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
function mascara(dentro = 0.5) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 20, 128, 128, 128); g.addColorStop(0, '#fff'); g.addColorStop(dentro, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
function prisma(pts, h0, h1, mat) { const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []), pos = [], idx = []; pts.forEach(([x, z]) => pos.push(x, h1, z)); tris.forEach((t) => idx.push(t[0], t[1], t[2]));
  let b = pts.length; for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; pos.push(x1, h0, z1, x2, h0, z2, x2, h1, z2, x1, h1, z1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); b += 4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; }
function contorno(pts, y, gr, mat) { const g = new THREE.Group(); for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length], L = Math.hypot(x2 - x1, z2 - z1);
  const b = new THREE.Mesh(new THREE.BoxGeometry(L + gr, gr, gr), mat); b.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); b.rotation.y = -Math.atan2(z2 - z1, x2 - x1); b.userData.i = i; g.add(b); } return g; }

/* —— VIVIENDA NATURA del generador CUEVA (nanca-natura, 203,85 m²): sus mallas reales y SU montaje (365 piezas en 9 fases,
   el calendario que calcula el propio visor del generador). Cada vértice lleva su pieza; una textura de datos guarda el
   desplazamiento de cada pieza y el sombreador la mueve (mismo método que app/js/visor3d.js del generador). —— */
function crearNatura(N) {
  const { cab, bin, imgs } = N, g = new THREE.Group(), n = cab.pz.length, TW = 256, TH = Math.max(1, Math.ceil(n / TW));
  const datos = new Float32Array(TW * TH * 4), dt = new THREE.DataTexture(datos, TW, TH, THREE.RGBAFormat, THREE.FloatType); dt.minFilter = dt.magFilter = THREE.NearestFilter; dt.needsUpdate = true;
  const U = { tex: { value: dt }, activo: { value: 1 }, tam: { value: new THREE.Vector2(TW, TH) } };
  const inyectar = (mat) => { mat.onBeforeCompile = (sh) => { sh.uniforms.tMontaje = U.tex; sh.uniforms.uMontaje = U.activo; sh.uniforms.uMontajeTam = U.tam;
    sh.vertexShader = 'attribute float pieza;\nuniform sampler2D tMontaje;\nuniform float uMontaje;\nuniform vec2 uMontajeTam;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nif (uMontaje > 0.5 && pieza > 0.5) { vec2 qm = (vec2(mod(pieza, uMontajeTam.x), floor(pieza / uMontajeTam.x)) + 0.5) / uMontajeTam; transformed += texture2D(tMontaje, qm).xyz; }'); };
    mat.customProgramCacheKey = () => 'montaje-natura'; return mat; };
  const T = {}; const texDe = (k) => { if (!k || !imgs[k]) return null; if (T[k]) return T[k]; const x = cab.texturas[k], t = new THREE.Texture(imgs[k]); t.wrapS = x.wrapS; t.wrapT = x.wrapT; t.repeat.fromArray(x.repeat); t.offset.fromArray(x.offset); t.rotation = x.rotation || 0;
    t.colorSpace = x.colorSpace || THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return (T[k] = t); };
  const MATS = {}; const matDe = (k) => { if (MATS[k]) return MATS[k]; const o = cab.materiales[k], C = THREE[o.tipo] && /Material$/.test(o.tipo) && o.tipo !== 'ShaderMaterial' ? THREE[o.tipo] : THREE.MeshStandardMaterial, m = new C();
    for (const p of ['roughness', 'metalness', 'transparent', 'opacity', 'side', 'depthWrite', 'emissiveIntensity', 'vertexColors', 'alphaTest', 'transmission', 'ior', 'thickness', 'clearcoat', 'aoMapIntensity', 'bumpScale', 'polygonOffset', 'polygonOffsetFactor']) if (o[p] != null && p in m) m[p] = o[p];
    if (o.color != null && m.color) m.color.setHex(o.color); if (o.emissive != null && m.emissive) m.emissive.setHex(o.emissive); if (o.normalScale && m.normalScale) m.normalScale.fromArray(o.normalScale);
    if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, 0.35); } // vidrio: sin pase de transmisión (película)
    for (const t of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'alphaMap', 'emissiveMap']) if (o[t] && t in m) m[t] = texDe(o[t]);
    m.fog = false; return (MATS[k] = inyectar(m)); };
  const prof = inyectar(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  for (const ml of cab.mallas) { const geo = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(ml.at)) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(bin, a.o, a.n), a.s, a.norm));
    if (ml.idx) geo.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, ml.idx.o, ml.idx.n), 1)); for (const gr of ml.grupos || []) geo.addGroup(gr.start, gr.count, gr.materialIndex);
    const mat = Array.isArray(ml.mat) ? ml.mat.map(matDe) : matDe(ml.mat); let me;
    if (ml.ins) { me = new THREE.InstancedMesh(geo, mat, ml.ins.n); me.instanceMatrix.array.set(new Float32Array(bin, ml.ins.o, ml.ins.n * 16)); me.instanceMatrix.needsUpdate = true; } else me = new THREE.Mesh(geo, mat);
    me.matrixAutoUpdate = false; me.matrix.fromArray(ml.matriz); me.castShadow = !!ml.sombra; me.receiveShadow = !!ml.recibe; if (me.castShadow) me.customDepthMaterial = prof; me.frustumCulled = false; g.add(me); }
  const plan = cab.plan, fin = cab.fin;
  // mismo paso que _pasoMontaje del generador: descenso de grúa con balanceo amortiguado y ligero rebote al apoyar (ms del calendario)
  function montar(u) { const tm = u * fin; U.activo.value = u >= 1 ? 0 : 1; if (u >= 1) return;
    for (let i = 1; i < n; i++) { const s = plan[i * 4], du = plan[i * 4 + 1], h = plan[i * 4 + 2], sw = plan[i * 4 + 3], k = (tm - s) / du; let y = 0, dx = 0, dz = 0;
      if (k <= 0) y = 1e4; else if (k < 0.8) { const w = k / 0.8, S2 = 0.72 * w * w * (3 - 2 * w) + 0.28 * w; y = h * (1 - S2); const amp = sw * Math.pow(1 - w, 1.5), ph = i * 1.7; dx = Math.sin(w * 7.5 + ph) * amp; dz = Math.cos(w * 6.1 + ph) * amp * 0.6; }
      else if (k < 1) { const w = (k - 0.8) / 0.2; y = Math.sin(Math.PI * w) * (1 - w) * Math.min(0.07, 0.012 * h + 0.012); }
      datos[i * 4] = dx; datos[i * 4 + 1] = y; datos[i * 4 + 2] = dz; } dt.needsUpdate = true; }
  // fase en curso (para los rótulos): la última cuyo inicio ya pasó
  const fase = (u) => { const tm = u * fin; let f = null; for (const x of cab.fases) if (tm >= x.t) f = x; return f; };
  montar(0); return { g, montar, fase, fin };
}

/* —— geografía: Mallorca en metros (norte = −z) —— */
const LAT0 = 39.49, LON0 = 2.885, KX = Math.cos(LAT0 * Math.PI / 180) * 111320, KZ = 111000;
const geo = (lat, lon) => V((lon - LON0) * KX, 0, -(lat - LAT0) * KZ);
const SL = geo(39.443618, 2.755547), PZ = geo(39.428662, 2.754042);
const MAD_OFF = V(-44000, 0, -2000);
const I = V(0, 42000, 70000), WALL = V(0, 42000, 63000), BR = PZ.clone().add(V(0, 2600, -900)), MC = BR.clone().add(V(1500, 0, 0)), CO = BR.clone().add(V(3300, 0, 0));
const ST = V(240000, 0, 0); // estudio (pantallas, dinero y libro)
const PUNTOS = {};

let listo = false; const M = {};
function construir(img) {
  const D = window.DATOS_ANUNCIOS, PR = window.DATOS_PROYECTO, r = rng(7);
  // suelo de la isla y rejilla
  M.suelo = new THREE.Mesh(new THREE.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0A1626, roughness: 1 })); M.suelo.position.y = -1; M.suelo.receiveShadow = true; escena.add(M.suelo);
  M.rejilla = new THREE.GridHelper(160000, 80, 0x2A5A8A, 0x163452); M.rejilla.material.transparent = true; M.rejilla.material.opacity = 0.35; escena.add(M.rejilla);
  // —— INTRO: nube de partículas que forma el logotipo y luego el muro de viviendas ——
  const NP = 9000; M.pg = new THREE.BufferGeometry(); M.pPos = new Float32Array(NP * 3); M.pCol = new Float32Array(NP * 3); M.p0 = []; M.pLogo = []; M.pMuro = [];
  const cLogo = [COL(0x0068FF), COL(0x00AEEA), COL(0x00D8A4)], RL = 900;
  for (let i = 0; i < NP; i++) {
    const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), d = 6000 + r() * 9000; M.p0.push(V(I.x + Math.sin(b) * Math.cos(a) * d, I.y + Math.cos(b) * d * 0.6, I.z + Math.sin(b) * Math.sin(a) * d * 0.4 - 2000));
    let p; if (r() < 0.8) { const k = Math.floor(r() * 7), aa = Math.PI + (k + 0.08 + r() * 0.84) * Math.PI / 7, rad = RL * (0.62 + r() * 0.38); p = V(I.x + Math.cos(aa) * rad, I.y - Math.sin(aa) * rad, I.z + (r() - 0.5) * 60); }
    else { const bar = r() < 0.6; p = V(I.x + (r() - 0.5) * RL * (bar ? 1.9 : 1.2), I.y - RL * (bar ? 0.22 : 0.45) + (r() - 0.5) * 60, I.z); }
    M.pLogo.push(p); const c = cLogo[Math.floor(r() * 3)].clone(); M.pCol.set([c.r, c.g, c.b], i * 3);
    const hi = i % 288, hx = hi % 24, hy = Math.floor(hi / 24); M.pMuro.push(V(WALL.x + (hx - 11.5) * 120 + (r() - 0.5) * 60, WALL.y + (5.5 - hy) * 120 + (r() - 0.5) * 60, WALL.z + (r() - 0.5) * 40));
  }
  M.pg.setAttribute('position', new THREE.BufferAttribute(M.pPos, 3)); M.pg.setAttribute('color', new THREE.BufferAttribute(M.pCol, 3));
  M.puntos = new THREE.Points(M.pg, new THREE.PointsMaterial({ size: 70, map: circuloTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); escena.add(M.puntos);
  // logotipo 3D: siete dovelas y dos barras
  M.logo = new THREE.Group(); M.logo.position.copy(I); escena.add(M.logo);
  for (let k = 0; k < 7; k++) { const a0 = Math.PI + k * Math.PI / 7 + 0.045, a1 = Math.PI + (k + 1) * Math.PI / 7 - 0.045, s = new THREE.Shape(); s.absarc(0, 0, RL, a0, a1, false); s.absarc(0, 0, RL * 0.62, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: 90, bevelEnabled: true, bevelThickness: 14, bevelSize: 12, bevelSegments: 2 }); g.rotateX(Math.PI); const c = cLogo[0].clone().lerp(cLogo[2], k / 6);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.42, roughness: 0.3, metalness: 0.2 })); m.userData.k = k; M.logo.add(m); }
  [[1.9, -0.22, 0.13, 0xE8F1FB], [1.2, -0.45, 0.1, 0x8FA6C0]].forEach(([w, y, h, c]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(RL * w, RL * h, 70), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.4 })); m.position.set(0, RL * y, 0); M.logo.add(m); });
  const pto = new THREE.Mesh(new THREE.SphereGeometry(RL * 0.09, 24, 16), new THREE.MeshBasicMaterial({ color: 0x00FFC0 })); pto.position.set(RL * 0.78, RL * 0.78, 0); M.logo.add(pto);
  // —— MURO del problema: 288 hogares formados; el 38 % con vivienda terminada (92.000 de 240.000) ——
  const casaSh = new THREE.Shape(); casaSh.moveTo(-40, -40); casaSh.lineTo(40, -40); casaSh.lineTo(40, 14); casaSh.lineTo(0, 44); casaSh.lineTo(-40, 14); casaSh.closePath();
  const casaG = new THREE.ExtrudeGeometry(casaSh, { depth: 24, bevelEnabled: false });
  M.hechas = new THREE.InstancedMesh(casaG, new THREE.MeshBasicMaterial({ color: 0x1F5FC8, fog: false }), 288); M.faltan = new THREE.InstancedMesh(casaG, new THREE.MeshBasicMaterial({ color: 0xFF8A3D, wireframe: true, fog: false }), 288);
  { const idx = [...Array(288).keys()].sort(() => r() - 0.5), hechas = new Set(idx.slice(0, Math.round(288 * 92 / 240))); M.esHecha = (i) => hechas.has(i); }
  escena.add(M.hechas); escena.add(M.faltan);
  M.colHog = new THREE.Mesh(new THREE.BoxGeometry(260, 1, 260), new THREE.MeshBasicMaterial({ color: 0xB04A10, fog: false })); M.colViv = new THREE.Mesh(new THREE.BoxGeometry(260, 1, 260), new THREE.MeshBasicMaterial({ color: 0x067A5C, fog: false }));
  M.colHog.position.set(WALL.x + 1900, WALL.y - 720, WALL.z); M.colViv.position.set(WALL.x + 2300, WALL.y - 720, WALL.z); escena.add(M.colHog); escena.add(M.colViv);
  PUNTOS.colHog = () => M.colHog.position.clone().add(V(0, M.colHog.scale.y + 60, 0)); PUNTOS.colViv = () => M.colViv.position.clone().add(V(0, M.colViv.scale.y + 60, 0));
  // —— MAPA: 135 anuncios reales como columnas de luz (altura = €/m² pedido) ——
  const PC = { fotocasa: COL(0x3D8BFF), idealista: COL(0xB7F05A), 'pisos.com': COL(0xFF8A3D) };
  const mad = D.anuncios.filter((a) => a.mad), madC = mad.reduce((s, a) => [s[0] + a.la / mad.length, s[1] + a.lo / mad.length], [0, 0]);
  M.pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }), D.anuncios.length); M.pinData = [];
  D.anuncios.forEach((a, i) => { const p = a.mad ? V((a.lo - madC[1]) * Math.cos(40.5 * Math.PI / 180) * 111320, 0, -(a.la - madC[0]) * 111000).add(MAD_OFF) : geo(a.la, a.lo);
    M.pinData.push({ p, h: (a.e / a.m) * 9.0, d: r() }); M.pins.setColorAt(i, PC[a.p] || COL(0xFFFFFF)); });
  escena.add(M.pins);
  { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(40,110,200,0.55)'); g.addColorStop(0.6, 'rgba(20,70,140,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const isla = (cx, cz, sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.position.set(cx, 2, cz); escena.add(m); return m; };
    const mal = D.anuncios.filter((a) => !a.mad).map((a) => geo(a.la, a.lo)), cx = mal.reduce((s, p) => s + p.x, 0) / mal.length, cz = mal.reduce((s, p) => s + p.z, 0) / mal.length;
    M.islas = [isla(cx, cz, 80000, 62000), isla(MAD_OFF.x, MAD_OFF.z, 26000, 26000)]; }
  M.marcoMad = new THREE.Mesh(new THREE.RingGeometry(9000, 9300, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3D8BFF, transparent: true, opacity: 0.5 })); M.marcoMad.position.copy(MAD_OFF).add(V(0, 5, 0)); escena.add(M.marcoMad);
  PUNTOS.madrid = () => MAD_OFF.clone().add(V(0, 0, -9600)); PUNTOS.mallorca = () => geo(39.66, 2.88);
  // —— ORTOFOTOS reales (280 m) de Sant Lluc 4 B y de Calle Pizarro 4 ——
  const orto = (imgO, imgC, centro) => { const g = new THREE.Group(); g.position.copy(centro);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(280, 280).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(imgO), alphaMap: mascara(0.55), transparent: true, depthWrite: false, fog: false })); s.receiveShadow = true; s.position.y = 0.3; g.add(s);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(280, 280).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(imgC), transparent: true, opacity: 0, depthWrite: false })); c.position.y = 0.5; g.add(c); escena.add(g); return { g, s, c }; };
  M.oSL = orto(img.orto, img.catastro, SL); M.oPZ = orto(img.ortoP, img.catastroP, PZ);
  // —— TESELAS PNOA de contexto para el descenso continuo: comarca (56 × 44 km) y entorno de Llucmajor (6 × 6 km) ——
  const sinBlanco = (im) => { const c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i] > 236 && p[i + 1] > 236 && p[i + 2] > 236) { p[i] = 52; p[i + 1] = 56; p[i + 2] = 72; } x.putImageData(d, 0, 0); return c; };
  const tesela = (im, la1, lo1, la2, lo2, y, ord, dentro) => { const m = new THREE.Mesh(new THREE.PlaneGeometry((lo2 - lo1) * KX, (la2 - la1) * KZ).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(sinBlanco(im)), alphaMap: mascara(dentro), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.position.copy(geo((la1 + la2) / 2, (lo1 + lo2) / 2)); m.position.y = y; m.renderOrder = ord; m.visible = false; escena.add(m); return m; };
  M.tRegion = tesela(img.region, 39.30, 2.56, 39.70, 3.22, 0.05, -3, 0.62); M.tLocal = tesela(img.local, 39.409, 2.7198, 39.463, 2.7898, 0.15, -2, 0.5);
  const aL = (px) => [(px[0] - 700) / 5, (px[1] - 700) / 5];
  const GS = window.DATOS_GEO, parSL = GS.parcela.map(aL), casaSL = GS.casa.map(aL);
  M.bordeSL = contorno(parSL, 1.2, 0.7, new THREE.MeshBasicMaterial({ color: 0x00F0B4 })); M.bordeSL.position.copy(SL); escena.add(M.bordeSL);
  M.rellSL = prisma(parSL, 0.6, 0.8, new THREE.MeshBasicMaterial({ color: 0x00C08F, transparent: true, opacity: 0, depthWrite: false })); M.rellSL.castShadow = false; M.rellSL.position.copy(SL); escena.add(M.rellSL);
  M.casaSL = prisma(casaSL, 0, 6.5, new THREE.MeshStandardMaterial({ color: 0x4A86F0, roughness: 0.4, transparent: true, opacity: 0.92 })); M.casaSL.position.copy(SL); escena.add(M.casaSL);
  M.envSL = new THREE.Group(); M.envSL.position.copy(SL); const envM = prisma(parSL, 0, 1, new THREE.MeshStandardMaterial({ color: 0x7B61FF, transparent: true, opacity: 0.18, depthWrite: false })); envM.castShadow = false; M.envSL.add(envM);
  M.envSL.add(new THREE.LineSegments(new THREE.EdgesGeometry(envM.geometry, 30), new THREE.LineBasicMaterial({ color: 0xA08CFF }))); escena.add(M.envSL);
  const cen = (pts) => pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  PUNTOS.casaSL = () => SL.clone().add(V(cen(casaSL)[0], 7, cen(casaSL)[1])); PUNTOS.solarSL = () => SL.clone().add(V(cen(parSL)[0] - 6, 1, cen(parSL)[1] - 5)); PUNTOS.SL = () => SL.clone();
  const parPZ = window.DATOS_GEO_P.parcela.map(aL); M.bordePZ = contorno(parPZ, 1.2, 0.6, new THREE.MeshBasicMaterial({ color: 0x00F0B4 })); M.bordePZ.position.copy(PZ); escena.add(M.bordePZ);
  PUNTOS.PZ = () => PZ.clone(); const cPZ = cen(parPZ); PUNTOS.casaPZ = () => PZ.clone().add(V(cPZ[0], 9, cPZ[1]));
  // —— VIVIENDA NATURA (generador CUEVA) sobre la parcela real de Pizarro, con su montaje real por fases ——
  M.casa = new THREE.Group(); M.casa.position.copy(PZ).add(V(cPZ[0], 0.32, cPZ[1] + 2)); M.casa.rotation.y = Math.PI - 0.03; escena.add(M.casa);
  M.natura = crearNatura(window.NATURA); M.casa.add(M.natura.g); M.piezas = [];
  // —— CEREBRO: red 13-26-26-26-24-4, pulsos y genomas que suben desde la casa ——
  const capas = [13, 26, 26, 26, 24, 4]; M.nodos = []; capas.forEach((n, l) => { for (let i = 0; i < n; i++) M.nodos.push({ l, p: BR.clone().add(V((l - 2.5) * 170, (i - (n - 1) / 2) * (n <= 4 ? 70 : 19), Math.sin(i * 1.7 + l) * 40)) }); });
  M.nodosI = new THREE.InstancedMesh(new THREE.SphereGeometry(7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, fog: false }), M.nodos.length);
  M.nodos.forEach((n, i) => { M.nodosI.setMatrixAt(i, new THREE.Matrix4().makeTranslation(n.p.x, n.p.y, n.p.z)); M.nodosI.setColorAt(i, n.l === 0 ? COL(0x4D95FF) : n.l === 5 ? COL(0x00FFC4) : COL(0x6FA8FF)); }); escena.add(M.nodosI);
  const aris = [], porCapa = capas.map((_, l) => M.nodos.filter((n) => n.l === l)); for (let l = 0; l < 5; l++) for (const a of porCapa[l]) for (const b of porCapa[l + 1]) if (r() < 0.42) aris.push(a.p.x, a.p.y, a.p.z, b.p.x, b.p.y, b.p.z);
  M.aristas = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(aris, 3)), new THREE.LineBasicMaterial({ color: 0x2F7BFF, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); escena.add(M.aristas);
  M.pulsos = []; for (let k = 0; k < 90; k++) { const path = porCapa.map((c) => c[Math.floor(r() * c.length)].p); M.pulsos.push({ path, t0: r() * 3, v: 0.8 + r() * 0.7 }); }
  M.pulsosI = new THREE.InstancedMesh(new THREE.SphereGeometry(5, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9FFFE6, fog: false }), M.pulsos.length); escena.add(M.pulsosI);
  M.genomas = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3)), new THREE.PointsMaterial({ size: 60, map: circuloTex(), color: 0xBFFFF0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); escena.add(M.genomas);
  M.genSem = Array.from({ length: 240 }, () => ({ o: V((r() - 0.5) * 40, 0, (r() - 0.5) * 40), d: r(), dest: porCapa[0][Math.floor(r() * 13)].p }));
  // —— MONTE CARLO: 1.000 trayectorias con la distribución real de P-0221 e histograma 3D ——
  const Hh = PR.sim.h, nb = Hh.h.length, bw = (Hh.hasta - Hh.desde) / nb, tot = Hh.h.reduce((s, v) => s + v, 0);
  const muestra = () => { let u = r() * tot; for (let i = 0; i < nb; i++) { u -= Hh.h[i]; if (u <= 0) return Hh.desde + (i + r()) * bw; } return Hh.hasta; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  M.esc = Array.from({ length: 1000 }, () => { const fin = muestra(), pts = []; for (let k = 0; k <= 24; k++) { const f = k / 24; pts.push(fin * f + Math.sin(f * Math.PI) * gauss() * 0.025); } return { fin, pts, d: r() }; });
  M.mcPos = new Float32Array(1000 * 24 * 6); M.mcGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(M.mcPos, 3));
  M.mcLin = new THREE.LineSegments(M.mcGeo, new THREE.LineBasicMaterial({ color: 0x00E0A8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); escena.add(M.mcLin);
  M.hist = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, fog: false }), nb); escena.add(M.hist); M.Hh = Hh; M.bw = bw;
  M.ejeCero = new THREE.Mesh(new THREE.BoxGeometry(1150, 2, 2), new THREE.MeshBasicMaterial({ color: 0x7FA0C8, transparent: true, opacity: 0.6, fog: false })); M.ejeCero.position.copy(MC).add(V(575 - 500, -300, 0)); escena.add(M.ejeCero);
  PUNTOS.mc = () => MC.clone(); PUNTOS.cerebro = () => BR.clone();
  M.mcY = (v) => MC.y - 300 + v * 2600; M.mcX = (k) => MC.x - 500 + k / 24 * 900;
  // —— CONSEJO: mesa, once agentes en anillo y cinco expertos en el anillo interior ——
  M.mesa = new THREE.Group(); M.mesa.position.copy(CO); escena.add(M.mesa);
  M.mesa.add(new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 6, 64), new THREE.MeshBasicMaterial({ color: 0x0A2A40, transparent: true, opacity: 0.85, fog: false })));
  const aro = new THREE.Mesh(new THREE.TorusGeometry(150, 3, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x00E0A8, fog: false })); M.mesa.add(aro);
  // entorno de reflejos para cristales y vidrio (RoomEnvironment prefiltrado)
  M.env = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
  const BLANCO = COL(0xFFFFFF);
  const rotulo = (nombre, rol, col) => { const c = document.createElement('canvas'); c.width = 640; c.height = 200; const x = c.getContext('2d'); x.textAlign = 'center';
    x.font = '700 76px "Space Grotesk"'; x.fillStyle = '#F2F8FF'; x.shadowColor = '#' + col.getHexString(); x.shadowBlur = 24; x.fillText(nombre, 320, 92); x.shadowBlur = 0;
    x.font = '600 40px Inter'; x.fillStyle = '#' + col.clone().lerp(BLANCO, 0.35).getHexString(); x.fillText(rol, 320, 160);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sp.scale.set(118, 37, 1); return sp; };
  const cristal = (col, r, alto) => { const g = new THREE.Group();
    const geo = new THREE.OctahedronGeometry(r, 0); geo.scale(1, alto, 1);
    const cr = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: col.clone().lerp(BLANCO, 0.08), metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.5, clearcoat: 1, clearcoatRoughness: 0.03,
      iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 620], envMap: M.env, envMapIntensity: 1.3, emissive: col, emissiveIntensity: 0.08, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    const ar = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: col.clone().lerp(BLANCO, 0.55), transparent: true, opacity: 0.95, toneMapped: false, fog: false }));
    const nu = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.34, 1), new THREE.MeshBasicMaterial({ color: col.clone().lerp(BLANCO, 0.55), toneMapped: false, fog: false }));
    const orb = new THREE.Mesh(new THREE.TorusGeometry(r * 1.45, r * 0.04, 6, 96), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, toneMapped: false, fog: false })); orb.rotation.x = Math.PI / 2.5;
    g.add(cr, ar, nu, orb); g.userData = { cr, ar, nu, orb }; return g; };
  M.nucleo = new THREE.Group(); M.nucleo.position.y = 34; M.mesa.add(M.nucleo);
  { const ico = new THREE.IcosahedronGeometry(20, 1); M.nucleo.add(new THREE.Mesh(ico, new THREE.MeshPhysicalMaterial({ color: 0xBFFFF0, roughness: 0.05, transparent: true, opacity: 0.45, clearcoat: 1, envMap: M.env, envMapIntensity: 2, emissive: 0x00E0A8, emissiveIntensity: 0.5, depthWrite: false, fog: false })));
    M.nucleo.add(new THREE.LineSegments(new THREE.EdgesGeometry(ico), new THREE.LineBasicMaterial({ color: 0x9FFFE6, toneMapped: false, fog: false })));
    M.nucleo.add(new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), new THREE.MeshBasicMaterial({ color: 0xE6FFF8, toneMapped: false, fog: false }))); }
  const AGC = { ona: 0x00D8A4, bru: 0x3D8BFF, vera: 0x00AEEA, telm: 0xA58BFF, lia: 0xC6F36A, pau: 0xFF8A3D, neura: 0x7FA8FF, roc: 0x00D8A4, nil: 0xA9BED6, mar: 0x3D8BFF, gil: 0xFF5D6C };
  const ROL = { ona: ['Ona', 'suelo'], bru: ['Bru', 'arquitecto'], vera: ['Vera', 'financiera'], telm: ['Telm', 'auditor'], lia: ['Lia', 'cumplimiento'], pau: ['Pau', 'marketing'], neura: ['Neura', 'red neuronal'], roc: ['Roc', 'sistema CUEVA'], nil: ['Nil', 'procesos'], mar: ['Mar', 'mercado'], gil: ['Gil', 'equipo rojo'] };
  M.agentes = {}; Object.keys(AGC).forEach((id, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 11, col = COL(AGC[id]), g = new THREE.Group(); g.position.set(Math.cos(a) * 230, 0, Math.sin(a) * 230); M.mesa.add(g);
    const m = cristal(col, 15, 2.1); m.position.y = 58; g.add(m);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(26, 1.4, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, toneMapped: false, fog: false })); halo.position.y = 4; g.add(halo);
    const haz = new THREE.Mesh(new THREE.CylinderGeometry(7, 16, 56, 32, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })); haz.position.y = 30; g.add(haz);
    const et = rotulo(ROL[id][0], ROL[id][1], col); et.position.y = 128; g.add(et);
    const rayo = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1, 8), new THREE.MeshBasicMaterial({ color: col.clone().lerp(BLANCO, 0.3), transparent: true, opacity: 0, toneMapped: false, fog: false })); M.mesa.add(rayo);
    const chispas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 0), new THREE.MeshBasicMaterial({ color: col.clone().lerp(BLANCO, 0.5), toneMapped: false, fog: false }), 14); chispas.frustumCulled = false; M.mesa.add(chispas);
    M.agentes[id] = { g, m, halo, haz, et, rayo, chispas, a };
    PUNTOS['ag_' + id] = () => CO.clone().add(g.position.clone().add(V(0, 70, 0))); });
  M.expertos = []; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5 + 0.3, m = cristal(COL([0xA58BFF, 0x00D8A4, 0x3D8BFF, 0xC6F36A, 0xE8F1FB][i]), 9, 1.8); m.position.set(Math.cos(a) * 95, 82, Math.sin(a) * 95); M.mesa.add(m); M.expertos.push(m); }
  PUNTOS.consejo = () => CO.clone().add(V(0, 30, 0));
  // —— ESTUDIO: portátil y móvil con capturas reales; flujo del dinero; cadena del libro ——
  M.estudio = new THREE.Group(); M.estudio.position.copy(ST); escena.add(M.estudio);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.18 })); piso.receiveShadow = true; M.estudio.add(piso);
  const alu = new THREE.MeshStandardMaterial({ color: 0xC9D2DE, roughness: 0.35, metalness: 0.65 }), negro = new THREE.MeshStandardMaterial({ color: 0x141A24, roughness: 0.4, metalness: 0.3 });
  M.port = new THREE.Group(); M.estudio.add(M.port); const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.09, 2.45), alu); base.position.y = 0.045; base.castShadow = base.receiveShadow = true; M.port.add(base);
  const tec = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9AA6B6, roughness: 0.6 })); tec.position.set(0, 0.092, 0.2); M.port.add(tec); base.visible = tec.visible = false; // pantalla flotante: sin teclado
  M.tapa = new THREE.Group(); M.tapa.position.set(0, 0.09, -1.2); M.tapa.rotation.x = 0; M.port.add(M.tapa); const marco = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 0.06), negro); marco.position.y = 1.15; marco.castShadow = true; M.tapa.add(marco);
  const pant = (w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }));
  M.pa = pant(3.42, 2.14); M.pb = pant(3.42, 2.14); M.pa.position.set(0, 1.15, 0.032); M.pb.position.set(0, 1.15, 0.033); M.tapa.add(M.pa); M.tapa.add(M.pb);
  M.marca = new THREE.Group(); const mm = new THREE.MeshBasicMaterial({ color: 0x00E0A8, toneMapped: false }); ['t', 'b', 'l', 'r'].forEach((k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.01), mm); b.userData.k = k; M.marca.add(b); }); M.tapa.add(M.marca);
  M.movil = new THREE.Group(); M.estudio.add(M.movil); const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.74, 0.09), negro); cuerpo.castShadow = true; M.movil.add(cuerpo);
  M.ma = pant(0.77, 1.665); M.mb = pant(0.77, 1.665); M.ma.position.z = 0.047; M.mb.position.z = 0.048; M.movil.add(M.ma); M.movil.add(M.mb);
  M.T = {}; for (const k of ['labCueva', 'labRed', 'aprobados', 'elevaciones', 'operaciones', 'auditoria', 'appOp', 'appLanz', 'appMercado']) if (img[k]) M.T[k] = tex(img[k]);
  M.port.visible = false; M.movil.visible = false; // el portátil y el móvil con capturas se sustituyen por cristal
  // —— TARJETAS DE CRISTAL: vistas de la plataforma dibujadas con datos (vidrio.js) ——
  const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.45, 'rgba(255,255,255,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const losa = (w, h, d, r, col, op) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.16, metalness: 0, transparent: true, opacity: op, clearcoat: 1, clearcoatRoughness: 0.06, envMap: M.env, envMapIntensity: 1.8, depthWrite: false, fog: false }));
  // materializado: un barrido diagonal descubre la tarjeta con un filo de luz del color de su acento (y la disuelve al salir)
  const VERT = ['#include <common>', '#include <logdepthbuf_pars_vertex>', 'varying vec2 vUv;', 'void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);', '#include <logdepthbuf_vertex>', '}'].join(String.fromCharCode(10));
  const FRAG = ['#include <logdepthbuf_pars_fragment>', 'uniform sampler2D map; uniform float rev, op; uniform vec3 acento; varying vec2 vUv;', 'void main(){', '#include <logdepthbuf_fragment>', 'vec4 c = texture2D(map, vUv); float d = rev * 1.25 - (vUv.x * 0.8 + (1.0 - vUv.y) * 0.2 + 0.02); float m = smoothstep(0.0, 0.05, d); float filo = smoothstep(0.07, 0.0, abs(d - 0.025)) * (1.0 - step(0.999, rev));', 'gl_FragColor = vec4(c.rgb * m + acento * filo * 1.6, (c.a * m + filo * 0.55) * op); }'].join(String.fromCharCode(10));
  const lamina = (w, h, px, acento = 0x00D8A4) => { const cv = document.createElement('canvas'); cv.width = Math.round(w * px); cv.height = Math.round(h * px); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true;
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tx }, rev: { value: 0 }, op: { value: 1 }, acento: { value: COL(acento) } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); return { cv, ctx: cv.getContext('2d'), tx, pl }; };
  M.vidrio = (window.VIDRIO_TARJETAS || []).map((d) => { const g = new THREE.Group(); g.position.fromArray(d.pos); g.rotation.y = d.ry; M.estudio.add(g);
    const sl = losa(d.w, d.h, 0.04, 0.07, 0xB4CEFF, 0.14); g.add(sl); const L = lamina(d.w, d.h, d.px, d.acento); L.pl.position.z = 0.024; g.add(L.pl);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(d.w * 1.7, d.h * 1.9), new THREE.MeshBasicMaterial({ map: haloTex, color: d.acento, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); gl.position.z = -0.12; g.add(gl);
    return { d, g, sl, gl, ...L, ultimo: -1 }; });
  // enlaces de datos entre tarjetas (se dibujan cuando las dos están a la vista) y polvo de luz en la galería
  const porId = Object.fromEntries(M.vidrio.map((v) => [v.d.id, v]));
  M.enlacesV = [['parcela', 'op'], ['mercado', 'op'], ['red', 'op'], ['op', 'estres'], ['op', 'consejo'], ['consejo', 'libro'], ['libro', 'montaje'], ['montaje', 'obra'], ['obra', 'lab'], ['parcela', 'mercado'], ['red', 'estres']].filter(([x, y]) => porId[x] && porId[y]).map(([x, y]) => {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3)); const ln = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: porId[x].d.acento, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    ln.frustumCulled = false; M.estudio.add(ln); const pul = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: porId[y].d.acento, toneMapped: false, transparent: true, opacity: 0 })); pul.material.depthWrite = false; M.estudio.add(pul); return { a: porId[x], b: porId[y], ln, pul }; });
  { const n = 900, pos = new Float32Array(n * 3), rr2 = rng(31); M.polvoBase = []; for (let i = 0; i < n; i++) { const p0 = [-9 + rr2() * 15, -0.2 + rr2() * 3.6, -4.5 + rr2() * 5]; M.polvoBase.push(p0); pos.set(p0, i * 3); }
    M.polvo = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.035, map: circuloTex(), color: 0x9FD8FF, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })); M.estudio.add(M.polvo); }
  { const d = window.VIDRIO_MOVIL; M.tel = new THREE.Group(); M.estudio.add(M.tel); M.telCuerpo = losa(d.w + 0.06, d.h + 0.06, 0.07, 0.11, 0x2A3E5C, 0.55); M.tel.add(M.telCuerpo);
    const L = lamina(d.w, d.h, d.px); L.pl.position.z = 0.04; L.pl.material.uniforms.rev.value = 1; M.tel.add(L.pl); M.telL = L;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), new THREE.MeshBasicMaterial({ map: haloTex, color: 0x00D8A4, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); gl.position.z = -0.15; M.tel.add(gl); M.telHalo = gl; M.tel.visible = false; }
  // dinero: inversores → sociedad del proyecto → puertas FAB/LOG/MON → obra
  M.flujo = new THREE.Group(); M.flujo.position.set(0, 0, -9); M.estudio.add(M.flujo);
  M.inv = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), new THREE.MeshStandardMaterial({ color: i % 2 ? 0x08926F : 0x0068FF, roughness: 0.3 })); m.position.set(-9 + Math.cos(a) * 1.4, 0.3, Math.sin(a) * 1.1); m.castShadow = true; M.flujo.add(m); M.inv.push(m); }
  M.boveda = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x08926F, transparent: true, opacity: 0.32, roughness: 0.1 })); M.boveda.position.set(-3.6, 0.8, 0); M.boveda.castShadow = true; M.flujo.add(M.boveda);
  M.boveda.add(new THREE.LineSegments(new THREE.EdgesGeometry(M.boveda.geometry), new THREE.LineBasicMaterial({ color: 0x08926F })));
  M.puertas = [-1.6, 0, 1.6].map((z, i) => { const g = new THREE.Group(); g.position.set(1.4, 0, z); const arco = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 12, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0x7A8CA2, roughness: 0.4, metalness: 0.4 })); arco.rotation.y = Math.PI / 2; g.add(arco); M.flujo.add(g); return { g, arco }; });
  M.obra = new THREE.Group(); M.obra.position.set(6.4, 0, 0); M.flujo.add(M.obra); { M.natura2 = crearNatura(window.NATURA); const cc = M.natura2.g; cc.position.set(0, 0.08, 0); cc.rotation.y = -0.5 + Math.PI; cc.scale.setScalar(0.17); M.obra.add(cc); M.obraPiezas = []; }
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.06, 64), new THREE.MeshStandardMaterial({ color: 0xE4E9F0, roughness: 0.8 })); base.position.y = 0.03; base.receiveShadow = true; M.obra.add(base); }
  M.rutas = [-1.6, 0, 1.6].map((z) => { const cu = new THREE.CatmullRomCurve3([V(-9, 0.35, 0), V(-6.4, 0.7, 0), V(-3.6, 0.9, 0), V(-1.2, 0.7, z * 0.6), V(1.4, 0.5, z), V(4, 0.5, z * 0.5), V(6.2, 0.6, 0)]), g = new THREE.TubeGeometry(cu, 160, 0.035, 8, false);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x00C08F, transparent: true, opacity: 0.85, toneMapped: false })); m.geometry.setDrawRange(0, 0); M.flujo.add(m); return m; });
  M.monedas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xF0B429, emissive: 0xB77800, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.3 }), 60); M.flujo.add(M.monedas);
  ['inv', 'boveda', 'fab', 'log', 'mon', 'obra'].forEach((k, i) => { PUNTOS['d_' + k] = () => { const p = k === 'inv' ? V(-9, 1.4, 0) : k === 'boveda' ? V(-3.6, 2.0, 0) : k === 'obra' ? V(6.2, 2.4, 0) : V(1.4, 1.0, [-1.6, 0, 1.6][i - 2]); return p.add(M.flujo.position).add(ST); }; });
  // libro: cubos de vidrio encadenados en espiral hacia el cielo y raíz de Merkle
  M.bloques = []; for (let i = 0; i < 36; i++) { const a = i * 0.55, b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: 0x3D8BFF, transparent: true, opacity: 0.5, roughness: 0.1, emissive: 0x1D5FCC, emissiveIntensity: 1.1 }));
    b.position.set(Math.cos(a) * 9, 2 + i * 2.6, Math.sin(a) * 9 - 6); b.add(new THREE.LineSegments(new THREE.EdgesGeometry(b.geometry), new THREE.LineBasicMaterial({ color: 0x00E0A8 }))); M.estudio.add(b); M.bloques.push(b); }
  const enl = []; for (let i = 1; i < 36; i++) { const a = M.bloques[i - 1].position, b = M.bloques[i].position; enl.push(a.x, a.y, a.z, b.x, b.y, b.z); }
  M.enlaces = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(enl, 3)), new THREE.LineBasicMaterial({ color: 0x00E0A8, transparent: true, opacity: 0.9 })); M.estudio.add(M.enlaces);
  M.pulsosLibro = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9FFFE6, toneMapped: false }), 5); M.estudio.add(M.pulsosLibro);
  M.raiz = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 16), new THREE.MeshBasicMaterial({ color: 0x9FFFE6 })); M.raiz.position.set(0, 104, -6); M.estudio.add(M.raiz);
  M.logoFin = M.logo.clone(); M.logoFin.scale.setScalar(0.018); M.logoFin.position.copy(ST).add(V(0, 112, -6)); escena.add(M.logoFin);
  PUNTOS.libro = () => ST.clone().add(V(0, 60, -6)); PUNTOS.raiz = () => ST.clone().add(V(0, 104, -6)); PUNTOS.logoFin = () => M.logoFin.position.clone();
  listo = true;
}

/* —— la cámara: fotogramas clave (objetivo, distancia, acimut, elevación) con distancia en escala logarítmica —— */
const K = [];
function clave(t, obj, d, az, el) { K.push({ t, obj, d, az, el }); }
{ const { t } = G;
  clave(0, I, 8200, 0.75, 0.22); clave(t(3.6), I, 5600, 0.05, 0.06); clave(t(4.2), I, 5200, 0.0, 0.05);
  clave(t(5.2), WALL, 6200, -0.12, 0.04); clave(t(9.6), WALL, 5600, -0.32, 0.1);
  clave(t(10.3), WALL.clone().add(V(0, -1500, 0)), 9000, -0.3, 0.2); clave(t(11.2), V(0, 9000, 24000), 60000, 0.02, 0.62); clave(t(12), V(0, 0, 0), 90000, 0.1, 1.0); clave(t(14.2), V(-6000, 0, 4000), 72000, 0.25, 0.9); clave(t(16), SL, 24000, 0.25, 0.8);
  clave(t(17.6), SL.clone().add(V(-6, 0, -4)), 190, 0.45, 0.7); clave(t(23.6), SL.clone().add(V(-6, 0, -4)), 165, 0.95, 0.6);
  clave(t(25.2), PZ.clone().add(V(0, 0, -600)), 1500, 0.6, 0.7); clave(t(26.4), PZ.clone().add(V(0, 3, 0)), 66, -0.35, 0.46); clave(t(29.45), PZ.clone().add(V(0, 4, 0)), 52, 0.22, 0.37);
  clave(t(30.4), PZ.clone().add(V(0, 260, 0)), 1500, 0.25, 0.42); clave(t(30.95), BR.clone().add(V(0, -500, 0)), 3800, 0.08, 0.06); clave(t(31.8), BR, 2300, 0.0, 0.12); clave(t(33.6), BR, 1900, -0.22, 0.08); clave(t(34.6), MC.clone().add(V(40, -60, 0)), 3000, 0.0, 0.03); clave(t(37.8), MC.clone().add(V(40, -60, 0)), 2800, 0.12, 0.05);
  clave(t(39.2), CO, 900, 0.0, 0.42); clave(t(46.6), CO, 760, 1.4, 0.36); clave(t(47.6), CO, 600, 1.55, 0.5);
  clave(t(49.2), CO.clone().add(V(0, 30, 0)), 120, 1.65, 0.3); const fr = (tt, o, d, az, el) => clave(tt, ST.clone().add(o), d, az - 0.006 * tt, el), P0 = V(0, 1.24, -1.2);
  // galería: la cámara recorre las tarjetas de izquierda a derecha, sin volver atrás, y termina en el móvil
  fr(t(49.21), V(-7.2, 1.5, -2.0), 8.5, 0.32, 0.14); fr(t(51), V(-5.7, 1.4, -1.9), 5.6, 0.2, 0.05); fr(t(52), V(-3.6, 1.35, -1.8), 4.9, 0.12, 0.04);
  fr(t(53), V(-1.5, 1.4, -1.8), 4.7, 0.06, 0.035); fr(t(54), V(0.5, 1.35, -1.8), 4.6, 0.0, 0.03); fr(t(55), V(2.2, 1.35, -1.6), 4.6, -0.05, 0.03);
  fr(t(56), V(3.0, 1.22, -0.8), 4.2, -0.05, 0.03); fr(t(57), V(3.0, 1.18, -0.55), 3.9, -0.03, 0.03); fr(t(58.6), V(3.02, 1.18, -0.55), 3.65, 0.04, 0.02);
  clave(t(60.6), ST.clone().add(V(-0.9, 0.4, -8.8)), 20, 0.1, 0.44); clave(t(65.6), ST.clone().add(V(0.2, 0.6, -8.8)), 17, -0.14, 0.36);
  clave(t(67), ST.clone().add(V(0, 30, -6)), 75, 0.3, 0.18); clave(t(69.8), ST.clone().add(V(0, 92, -6)), 60, 0.9, 0.08);
  clave(t(71.5), ST.clone().add(V(0, 109, -6)), 125, 1.2, 0.05); clave(t(76), ST.clone().add(V(0, 110.2, -6)), 86, 1.35, 0.03); }
/* Interpolación CONTINUA (sin frenar en cada fotograma clave): Hermite cúbica monótona (Fritsch–Butland) por componente
   (objetivo x/y/z, log de la distancia, acimut, elevación). Solo se detiene donde una componente cambia de sentido;
   dos claves separadas menos de 0,05 s son un corte (bajo un destello) y no se interpolan. */
const CORTE = 0.05, NC = 6; let TANG = null;
const compK = (k) => [k.obj.x, k.obj.y, k.obj.z, Math.log(k.d), k.az, k.el];
function tangentes() { const n = K.length, v = K.map(compK), m = K.map(() => new Array(NC).fill(0));
  for (let i = 1; i < n - 1; i++) { const h0 = K[i].t - K[i - 1].t, h1 = K[i + 1].t - K[i].t; if (h0 <= CORTE || h1 <= CORTE) continue;
    for (let c = 0; c < NC; c++) { const d0 = (v[i][c] - v[i - 1][c]) / h0, d1 = (v[i + 1][c] - v[i][c]) / h1;
      m[i][c] = d0 * d1 > 0 ? 3 * (h0 + h1) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1) : 0; } }
  return { v, m }; }
function camaraEn(t) {
  if (!TANG) TANG = tangentes();
  let i = K.findIndex((k) => k.t > t); if (i < 0) i = K.length - 1; if (i === 0) i = 1; const a = K[i - 1], b = K[i], h = b.t - a.t;
  const s = cl((t - a.t) / h), s2 = s * s, s3 = s2 * s, H00 = 2 * s3 - 3 * s2 + 1, H10 = s3 - 2 * s2 + s, H01 = -2 * s3 + 3 * s2, H11 = s3 - s2;
  const va = TANG.v[i - 1], vb = TANG.v[i], ma = TANG.m[i - 1], mb = TANG.m[i];
  const r = new Array(NC); for (let c = 0; c < NC; c++) r[c] = h <= CORTE ? (s < 1 ? va[c] : vb[c]) : H00 * va[c] + H10 * h * ma[c] + H01 * vb[c] + H11 * h * mb[c];
  const obj = V(r[0], r[1], r[2]), d = Math.exp(r[3]), az = r[4] + 0.006 * t, el = r[5];
  const deriva = V(Math.sin(t * 0.7) * d * 0.004, Math.sin(t * 0.53) * d * 0.003, 0);
  return { obj, d, pos: obj.clone().add(V(Math.cos(el) * Math.sin(az) * d, Math.sin(el) * d, Math.cos(el) * Math.cos(az) * d)).add(deriva) };
}

/* —— actualizar el mundo en el instante t —— */
const Ez3 = (x) => x * x * (3 - 2 * x); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), vS = new THREE.Vector3();
function actualizar(t) {
  const n = G.noche(t), c = camaraEn(t), S = G.sec;
  // ambiente: cielo, niebla, luces, brillo
  const cielo = n < 0.5 ? COL(0xEEF2F7).lerp(COL(0x3A5E92), n * 2) : COL(0x3A5E92).lerp(COL(0x040A16), (n - 0.5) * 2); escena.background = cielo; escena.fog.color.copy(cielo); escena.fog.near = c.d * 2.2; escena.fog.far = c.d * 9;
  M.suelo.material.color.copy(COL(0xCFC7B2).lerp(COL(0x081424), n)); M.rejilla.material.opacity = 0.35 * n * cl((c.d - 3000) / 20000); M.rejilla.visible = M.rejilla.material.opacity > 0.01;
  hemi.intensity = lerp(1.9, 0.5, n); sol.intensity = lerp(2.6, 0.4, n); bloom.strength = lerp(0.18, 0.62, n) * (1 - seg(t, G.t(49.3), G.t(50)) * (1 - seg(t, G.t(59.2), G.t(60.2)))); bloom.threshold = lerp(0.92, 0.32, n); bloom.radius = lerp(0.3, 0.5, n);
  const k = cl(c.d * 0.7, 6, 4000); sol.position.copy(c.obj).add(V(-k, k * 1.6, k * 0.9)); sol.target.position.copy(c.obj); Object.assign(sol.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: k * 0.1, far: k * 6 }); sol.shadow.camera.updateProjectionMatrix();
  // intro: partículas → logotipo → muro
  const pLog = seg(t, -G.t(0.4), G.t(3.85)), pMur = seg(t, G.t(4.6), G.t(5.6)), fp = 1 - seg(t, G.t(5.4), G.t(6.4)); M.puntos.visible = fp > 0;
  if (M.puntos.visible) { for (let i = 0; i < M.p0.length; i++) { const e1 = io(cl(pLog * 1.15 - (i % 97) / 97 * 0.15)), e2 = io(cl(pMur * 1.2 - (i % 89) / 89 * 0.2)); const a = M.p0[i], b = M.pLogo[i], m = M.pMuro[i], sw = (1 - e1) * 600;
      const ang = (1 - e1) * (0.9 + t * 0.32), ca = Math.cos(ang), sa = Math.sin(ang), ax = I.x + (a.x - I.x) * ca - (a.z - I.z) * sa, az2 = I.z + (a.x - I.x) * sa + (a.z - I.z) * ca;
      const x = lerp(lerp(ax, b.x, e1), m.x, e2) + Math.sin(t * 1.3 + i) * sw, y = lerp(lerp(a.y, b.y, e1), m.y, e2) + Math.cos(t * 1.1 + i * 0.7) * sw * 0.6, z = lerp(lerp(az2, b.z, e1), m.z, e2); M.pPos[i * 3] = x; M.pPos[i * 3 + 1] = y; M.pPos[i * 3 + 2] = z; }
    M.pg.attributes.position.needsUpdate = true; M.puntos.material.opacity = fp * (0.35 + 0.65 * seg(t, 0, 1.5)) * (1 - 0.6 * seg(t, G.t(3.8), G.t(4.2)) + 0.6 * seg(t, G.t(4.6), G.t(5)) ); M.puntos.material.size = lerp(70, 55, pMur); }
  const pl = seg(t, G.t(3.6), G.t(4.0)); M.logo.visible = pl > 0 && t < G.t(5.2); M.logo.children.forEach((m) => { if (m.userData.k != null) { const e = muelle(seg(t, G.t(3.6) + m.userData.k * 0.06, G.t(4.0) + m.userData.k * 0.06)); m.scale.setScalar(Math.max(0.001, e)); } });
  M.logo.rotation.y = Math.sin(t * 0.4) * 0.12 * (1 - pl * 0.5);
  // muro: casas que aparecen y se apagan (faltan)
  const pm = seg(t, G.t(5.2), G.t(6.2)), pf = seg(t, G.t(6.6), G.t(8.2)), fm = 1 - seg(t, G.t(11.1), G.t(11.8)), caida = io(seg(t, G.t(10.0), G.t(11.6))); M.hechas.visible = M.faltan.visible = pm > 0 && fm > 0;
  if (M.hechas.visible) for (let i = 0; i < 288; i++) { const hx = i % 24, hy = Math.floor(i / 24), e = muelle(cl(pm * 1.6 - (hx + hy) / 34 * 0.6)) * fm, falta = !M.esHecha(i) && pf > (hx + hy * 0.5) / 30;
    m4.compose(V(WALL.x + (hx - 11.5) * 120 * (1 + caida * 3), WALL.y + (5.5 - hy) * 120 - caida * (26000 + ((hx * 7 + hy * 3) % 10) * 900), WALL.z - caida * 30000), q, vS.set(e, e, e)); M.hechas.setMatrixAt(i, falta ? new THREE.Matrix4().makeScale(0, 0, 0) : m4); M.faltan.setMatrixAt(i, falta ? m4 : new THREE.Matrix4().makeScale(0, 0, 0)); }
  M.hechas.instanceMatrix.needsUpdate = M.faltan.instanceMatrix.needsUpdate = true;
  const pb = out(seg(t, G.t(7), G.t(9))); M.colHog.visible = M.colViv.visible = pb > 0 && caida < 0.2; M.colHog.scale.y = Math.max(1, 1200 * pb); M.colViv.scale.y = Math.max(1, 460 * pb); M.colHog.position.y = WALL.y - 720 + M.colHog.scale.y / 2; M.colViv.position.y = WALL.y - 720 + M.colViv.scale.y / 2;
  // mapa: columnas de luz
  const pp = seg(t, G.t(10.6), G.t(14)), fpins = 1 - seg(t, G.t(15.7), G.t(16.3)); M.pins.visible = pp > 0 && t < G.t(17.2);
  M.pinData.forEach((d, i) => { const e = muelle(cl(pp * 1.3 - d.d * 0.3)) * cl(fpins), h = Math.max(0.01, d.h * e), rr = lerp(420, 60, seg(c.d, 40000, 1500)); m4.compose(d.p, q, vS.set(rr * (e > 0 ? 1 : 0), h, rr * (e > 0 ? 1 : 0))); M.pins.setMatrixAt(i, m4); }); M.pins.instanceMatrix.needsUpdate = true;
  M.marcoMad.visible = pp > 0.3 && t < G.t(17); M.islas.forEach((m) => { m.visible = t > G.t(10.2) && t < G.t(17.5); m.material.opacity = seg(t, G.t(10.2), G.t(11.6)) * (1 - seg(t, G.t(16.4), G.t(17.4))); });
  // teselas de contexto: la isla real aparece bajo las columnas y acompaña el descenso hasta la parcela
  const fueraT = 1 - seg(t, G.t(30), G.t(31)), oscT = lerp(1, 0.5, n);
  M.tRegion.material.opacity = seg(t, G.t(10.3), G.t(12.6)) * fueraT; M.tRegion.visible = M.tRegion.material.opacity > 0.01; M.tRegion.material.color.setScalar(oscT);
  M.tLocal.material.opacity = cl(1 - (c.d - 7000) / 15000) * fueraT * (t > G.t(14) ? 1 : 0); M.tLocal.visible = M.tLocal.material.opacity > 0.01; M.tLocal.material.color.setScalar(oscT);
  // Sant Lluc: ortofoto, Catastro, contorno, casa, envolvente
  const oa = cl(1 - (c.d - 2500) / 5000); M.oSL.s.material.opacity = oa * (t < G.t(31) ? 1 : 0); M.oSL.g.visible = oa > 0.01 && t < G.t(31);
  M.oSL.c.material.opacity = Math.min(seg(t, G.t(18.8), G.t(19.6)), 1 - 0.65 * seg(t, G.t(20.4), G.t(21))) * 0.85;
  const pB = seg(t, G.t(18), G.t(19)); M.bordeSL.visible = pB > 0 && t < G.t(26); M.bordeSL.children.forEach((b) => { b.visible = b.userData.i / M.bordeSL.children.length < pB; });
  M.rellSL.material.opacity = 0.3 * seg(t, G.t(19.4), G.t(20)) * (t < G.t(26) ? 1 : 0); const pc2 = muelle(seg(t, G.t(19.8), G.t(20.4))); M.casaSL.visible = pc2 > 0.001 && t < G.t(26); M.casaSL.scale.y = Math.max(0.001, pc2);
  const pe = out(seg(t, G.t(20.8), G.t(21.6))) * (1 - seg(t, G.t(23.4), G.t(24))); M.envSL.visible = pe > 0.001; M.envSL.scale.y = Math.max(0.001, 7.5 * pe);
  // Pizarro: ortofoto, contorno y montaje de la casa
  const oa2 = cl(1 - (c.d - 2500) / 5000); M.oPZ.s.material.opacity = oa2 * (t > G.t(23) && t < G.t(33) ? 1 : 0); M.oPZ.g.visible = M.oPZ.s.material.opacity > 0.01;
  M.oPZ.c.material.opacity = 0.7 * seg(t, G.t(25.6), G.t(26.2)) * (1 - seg(t, G.t(27), G.t(27.6)));
  const pB2 = seg(t, G.t(25.8), G.t(26.6)); M.bordePZ.visible = pB2 > 0 && t < G.t(33); M.bordePZ.children.forEach((b) => { b.visible = b.userData.i / M.bordePZ.children.length < pB2; });
  M.casa.visible = t > G.t(26.4) && t < G.t(33.5); if (M.casa.visible) M.natura.montar(seg(t, G.t(26.5), G.t(29.35)));
  // cerebro
  const vis = (a, b) => t > a && t < b; const pr = seg(t, G.t(30.4), G.t(31.6));
  M.nodosI.visible = M.aristas.visible = M.pulsosI.visible = vis(G.t(30), G.t(39.5)); const fbr = 1 - seg(t, G.t(34.4), G.t(35.4)); M.aristas.material.opacity = 0.16 * pr * fbr;
  if (M.nodosI.visible) { M.nodos.forEach((nd, i) => { const e = Math.max(0.001, muelle(seg(t, G.t(30.5) + nd.l * 0.16, G.t(31.1) + nd.l * 0.16)) * fbr); m4.compose(nd.p, q, vS.set(e, e, e)); M.nodosI.setMatrixAt(i, m4); }); M.nodosI.instanceMatrix.needsUpdate = true; }
  if (M.pulsosI.visible) M.pulsos.forEach((pu, i) => { const ciclo = 1.6 / pu.v, f = (((t - pu.t0) % ciclo) + ciclo) % ciclo / ciclo * (pu.path.length - 1), j = Math.min(pu.path.length - 2, Math.floor(f)), u = f - j, p = pu.path[j].clone().lerp(pu.path[j + 1], u); const ep = Math.max(0.001, pr * fbr); m4.compose(p, q, vS.set(ep, ep, ep)); M.pulsosI.setMatrixAt(i, m4); });
  M.pulsosI.instanceMatrix.needsUpdate = true;
  const pg = seg(t, G.t(30.2), G.t(33)); M.genomas.visible = pg > 0 && pg < 1; if (M.genomas.visible) { const a = M.genomas.geometry.attributes.position; M.genSem.forEach((s, i) => { const e = io(cl(pg * 1.6 - s.d * 0.6)), o = PZ.clone().add(s.o).add(V(0, 10, 0)), p = o.lerp(s.dest, e); a.setXYZ(i, p.x + Math.sin(e * Math.PI) * (s.d - 0.5) * 900, p.y + Math.sin(e * Math.PI) * 500, p.z); }); a.needsUpdate = true; }
  // Monte Carlo
  M.mcLin.visible = M.hist.visible = M.ejeCero.visible = vis(G.t(33.8), G.t(39.5)); if (M.mcLin.visible) { M.ejeCero.material.opacity = 0.6 * seg(t, G.t(34), G.t(34.6));
    const pd = seg(t, G.t(34.0), G.t(35.6)), st = io(seg(t, G.t(36.4), G.t(37.4))), des = window.DATOS_PROYECTO.estres.anual - window.DATOS_PROYECTO.sim.anual; let o = 0;
    M.esc.forEach((e) => { const fin = e.fin + des * st * (1 + (e.d - 0.5) * 0.8), mmax = Math.floor(24 * cl(pd * 1.25 - e.d * 0.25)); for (let k = 0; k < 24; k++) { const ok = k < mmax, v0 = e.pts[k] * (fin / e.fin || 1), v1 = e.pts[k + 1] * (fin / e.fin || 1);
      M.mcPos[o++] = M.mcX(k); M.mcPos[o++] = ok ? M.mcY(v0) : M.mcY(0); M.mcPos[o++] = MC.z + (e.d - 0.5) * 120; M.mcPos[o++] = ok ? M.mcX(k + 1) : M.mcX(k); M.mcPos[o++] = ok ? M.mcY(v1) : M.mcY(0); M.mcPos[o++] = MC.z + (e.d - 0.5) * 120; } });
    M.mcGeo.attributes.position.needsUpdate = true; M.mcLin.material.color.copy(COL(0x00E0A8).lerp(COL(0xFF8A3D), st)); M.mcLin.material.opacity = 0.055 * seg(t, G.t(33.8), G.t(34.4));
    const ph = out(seg(t, G.t(35.4), G.t(36.4))), mx = Math.max(...M.Hh.h); M.Hh.h.forEach((cnt, i) => { const v = M.Hh.desde + i * M.bw + des * st, y = M.mcY(v + M.bw / 2); m4.compose(V(M.mcX(24) + 30, y, MC.z), q, vS.set(Math.max(0.01, cnt / mx * 260 * ph), M.bw * 2600 * 0.86, 60)); M.hist.setMatrixAt(i, m4);
      M.hist.setColorAt(i, v < 0 ? COL(0xFF5D6C) : COL(0x00E0A8).lerp(COL(0xFF8A3D), st)); }); M.hist.instanceMatrix.needsUpdate = true; M.hist.instanceColor.needsUpdate = true; }
  // consejo
  M.mesa.visible = vis(G.t(37.5), G.t(49.3)); if (M.mesa.visible) {
    const hab = window.HABLA ? window.HABLA(t) : null; M.mesa.rotation.y = 0; M.nucleo.scale.setScalar(1 + 0.15 * Math.sin(t * 3) + 2.2 * seg(t, G.t(46.75), G.t(47.2)) * (1 - seg(t, G.t(47.2), G.t(48))) + 6 * seg(t, G.t(48.6), G.t(49.2)));
    const llega = (i) => muelle(seg(t, G.t(38.2) + i * 0.07, G.t(38.9) + i * 0.07)); M.nucleo.rotation.y = t * 0.35; M.nucleo.rotation.x = Math.sin(t * 0.4) * 0.3;
    Object.entries(M.agentes).forEach(([id, a], i) => { const on = hab && hab.id === id ? hab.p : 0, e = Math.max(0.001, llega(i)), u = a.m.userData;
      a.m.scale.setScalar(e * (1 + on * 0.32)); a.m.position.y = 58 + Math.sin(t * 1.3 + i) * 3; u.cr.rotation.y = t * (0.35 + on * 1.6) + i; u.ar.rotation.y = u.cr.rotation.y; u.orb.rotation.z = t * (0.8 + on * 3) + i;
      u.nu.material.color.copy(a.halo.material.color).lerp(COL(0xFFFFFF), 0.25 + on * 0.6); u.cr.material.emissiveIntensity = 0.08 + on * 0.7; a.halo.material.opacity = 0.35 + on * 0.6; a.halo.scale.setScalar(1 + on * 0.25 * (1 + Math.sin(t * 9)));
      a.haz.material.opacity = 0.08 + on * 0.22; a.et.material.opacity = e * (0.75 + on * 0.25); a.et.visible = e > 0.05;
      const p0 = a.g.position.clone().add(V(0, 58, 0)), p1 = V(0, 34, 0); a.rayo.material.opacity = on * 0.9; a.rayo.position.copy(p0).lerp(p1, 0.5); a.rayo.scale.y = p0.distanceTo(p1); a.rayo.lookAt(p1.clone().add(CO)); a.rayo.rotateX(Math.PI / 2);
      for (let k = 0; k < 14; k++) { const f = ((t * 0.9 + k / 14) % 1), p = p0.clone().lerp(p1, f); m4.compose(p, q, vS.setScalar(on > 0.05 ? (1 - f * 0.5) : 0)); a.chispas.setMatrixAt(k, m4); } a.chispas.instanceMatrix.needsUpdate = true; });
    M.expertos.forEach((m, i) => { m.scale.setScalar(muelle(seg(t, G.t(45) + i * 0.3, G.t(45.4) + i * 0.3)) + 0.001); m.userData.cr.rotation.y = m.userData.ar.rotation.y = t * 0.6 + i; m.userData.orb.rotation.z = t * 1.2 + i; }); }
  // estudio: pantallas, móvil, flujo del dinero y libro
  M.estudio.visible = t > G.t(49.2); M.logoFin.visible = t > G.t(69);
  if (M.estudio.visible) { const lt = t - G.t(51);
    // galería de cristal: cada tarjeta se materializa al acercarse la cámara, flota, se conecta con las demás y se disuelve al quedar atrás
    { const P = window.PELI, rec = io(seg(t, G.t(55.3), G.t(56.3))), sale = io(seg(t, G.t(58.9), G.t(59.7)));
      const pinta = (v, qq) => { P.usar(v.ctx); P.tema('oscuro'); v.ctx.setTransform(1, 0, 0, 1, 0, 0); v.ctx.globalAlpha = 1; v.ctx.clearRect(0, 0, v.cv.width, v.cv.height); window.VIDRIO_FONDO(v.ctx, v.cv.width, v.cv.height, 40, v.d.acento); v.d.dibujar(v.ctx, v.cv.width, v.cv.height, qq, t); v.tx.needsUpdate = true; };
      M.vidrio.forEach((v, i) => { const d = v.d, t0 = G.t(d.entra), e = suave(seg(t, t0, t0 + 1.1)), fuera = suave(seg(t, G.t(d.sale), G.t(d.sale) + 1.0)), op = e * (1 - fuera) * (1 - 0.55 * rec) * (1 - sale);
        v.g.visible = op > 0.005; v.op = op; if (!v.g.visible) return;
        const fl = Math.sin(t * 0.7 + i * 1.3), vuelo = 1 - e;
        v.g.position.set(d.pos[0] - fuera * 0.6 - rec * 0.4, d.pos[1] + fl * 0.02 - vuelo * 0.35 - fuera * 0.3, d.pos[2] - vuelo * 1.4 - fuera * 0.9 - rec * 1.5 - sale);
        v.g.rotation.set(vuelo * 0.25 + Math.sin(t * 0.45 + i) * 0.01, d.ry + vuelo * (d.pos[0] < 0 ? 0.5 : -0.5) - fuera * 0.4, vuelo * -0.06);
        v.g.scale.setScalar(lerp(0.86, 1, e) * lerp(1, 0.94, fuera));
        const u = v.pl.material.uniforms; u.rev.value = fuera > 0 ? 1 - fuera : suave(seg(t, t0 + 0.15, t0 + 1.25)); u.op.value = (1 - 0.55 * rec) * (1 - sale) * Math.min(1, e * 3);
        v.sl.material.opacity = 0.14 * op; v.gl.material.opacity = 0.3 * op * (1 + 0.6 * (1 - Math.min(1, e * 1.2)));
        const qq = seg(t, t0 + 0.6, t0 + 2.8); if (qq !== v.ultimo) { v.ultimo = qq; pinta(v, qq); } });
      M.enlacesV.forEach((L, k) => { const oa = Math.min(L.a.op || 0, L.b.op || 0), vis = L.a.g.visible && L.b.g.visible && oa > 0.05; L.ln.visible = L.pul.visible = vis; if (!vis) return;
        const A = L.a.g.position, B = L.b.g.position, m = A.clone().lerp(B, 0.5).add(V(0, 0.25, -0.35)), arr = L.ln.geometry.attributes.position.array, dib = Math.min(1, oa * 1.4);
        for (let j = 0; j < 64; j++) { const u = j / 63 * dib, a2 = (1 - u) * (1 - u), b2 = 2 * u * (1 - u), c2 = u * u; arr[j * 3] = A.x * a2 + m.x * b2 + B.x * c2; arr[j * 3 + 1] = A.y * a2 + m.y * b2 + B.y * c2; arr[j * 3 + 2] = (A.z - 0.06) * a2 + m.z * b2 + (B.z - 0.06) * c2; }
        L.ln.geometry.attributes.position.needsUpdate = true; L.ln.material.opacity = 0.55 * oa; const f = (t * 0.45 + k * 0.17) % 1; L.pul.position.set(A.x * (1 - f) * (1 - f) + m.x * 2 * f * (1 - f) + B.x * f * f, A.y * (1 - f) * (1 - f) + m.y * 2 * f * (1 - f) + B.y * f * f, (A.z - 0.06) * (1 - f) * (1 - f) + m.z * 2 * f * (1 - f) + (B.z - 0.06) * f * f); L.pul.material.opacity = oa * (dib >= 1 ? 1 : 0); });
      { const po = suave(seg(t, G.t(49.8), G.t(51))) * (1 - sale); M.polvo.visible = po > 0.01; if (M.polvo.visible) { M.polvo.material.opacity = 0.55 * po; const a3 = M.polvo.geometry.attributes.position.array; M.polvoBase.forEach((b0, i) => { a3[i * 3] = b0[0] + Math.sin(t * 0.13 + i) * 0.25; a3[i * 3 + 1] = b0[1] + ((t * 0.05 + i * 0.37) % 1) * 0.4; a3[i * 3 + 2] = b0[2] + Math.cos(t * 0.11 + i * 1.7) * 0.2; }); M.polvo.geometry.attributes.position.needsUpdate = true; } }
      const em = suave(seg(t, G.t(55.4), G.t(56.6))); M.tel.visible = em > 0.001 && sale < 0.999;
      if (M.tel.visible) { M.tel.position.set(lerp(7.2, 3.75, em) + sale * 5, 1.18 + Math.sin(t * 1.4) * 0.012 + sale * 0.6, -0.55); M.tel.rotation.set(0, lerp(-0.7, -0.06, em) + Math.sin(t * 0.8) * 0.02, 0);
        const L = M.telL, qq = seg(t, G.t(55.7), G.t(57)); P.usar(L.ctx); P.tema('oscuro'); L.ctx.setTransform(1, 0, 0, 1, 0, 0); L.ctx.globalAlpha = 1; L.ctx.clearRect(0, 0, L.cv.width, L.cv.height); window.VIDRIO_MOVIL.dibujar(L.ctx, L.cv.width, L.cv.height, qq, t); L.tx.needsUpdate = true; } }
    // dinero
    const pd = seg(t, G.t(59.6), G.t(65.4)); M.flujo.visible = t > G.t(58.6) && t < G.t(67.6); M.monedas.visible = pd > 0 && pd < 1;
    const ruta = (i) => { const z = [-1.6, 0, 1.6][i % 3], inv = M.inv[i % 26].position; return [V(inv.x, 0.4, inv.z), V(-3.6, 0.9, 0), V(1.4, 0.5, z), V(6.2, 0.6, 0)]; };
    for (let i = 0; i < 60; i++) { const fase = cl(pd * 1.5 - (i / 60) * 0.5), tramo = fase < 0.45 ? 0 : 1, p = ruta(i); let pos;
      if (tramo === 0) pos = p[0].clone().lerp(p[1], io(fase / 0.45)); else { const u = (fase - 0.45) / 0.55, abierta = seg(t, G.t(61 + (i % 3) * 1.2), G.t(61.4 + (i % 3) * 1.2)); pos = u < 0.5 ? p[1].clone().lerp(p[2], io(u / 0.5 * abierta)) : p[2].clone().lerp(p[3], io((u - 0.5) / 0.5) * abierta); }
      pos.y += Math.sin(fase * Math.PI) * 0.8; m4.compose(pos, q.setFromEuler(new THREE.Euler(Math.PI / 2, t * 4 + i, 0)), vS.set(1, 1, 1)); M.monedas.setMatrixAt(i, fase > 0 && fase < 1 ? m4 : new THREE.Matrix4().makeScale(0, 0, 0)); }
    M.monedas.instanceMatrix.needsUpdate = true; q.identity();
    M.rutas.forEach((m, i) => { const pr = 0.5 * io(seg(t, G.t(59.8), G.t(60.9))) + 0.5 * io(seg(t, G.t(61 + i * 1.2), G.t(61.9 + i * 1.2))), n = m.geometry.index.count; m.geometry.setDrawRange(0, Math.floor(n * pr / 6) * 6); });
    M.natura2.montar(seg(t, G.t(61.2), G.t(64.6)));
    M.puertas.forEach((pt, i) => { const ab = seg(t, G.t(61 + i * 1.2), G.t(61.4 + i * 1.2)); pt.arco.material.color.copy(COL(0x7A8CA2).lerp(COL(0x08926F), ab)); pt.arco.material.emissive = COL(0x08926F); pt.arco.material.emissiveIntensity = ab * 0.6; });
    M.inv.forEach((m, i) => { m.position.y = 0.3 + Math.sin(t * 2 + i) * 0.05; });
    // libro
    M.bloques.forEach((b, i) => { const e = muelle(seg(t, G.t(66.2) + i * 0.09, G.t(66.6) + i * 0.09)); const eo = e * (1 - Ez3(seg(t, G.t(71.4) + i * 0.01, G.t(72.2) + i * 0.01))); b.visible = eo > 0.001; b.scale.setScalar(Math.max(0.001, eo)); b.rotation.y = t * 0.3 + i; });
    M.enlaces.visible = t > G.t(66.8) && t < G.t(71.6); M.pulsosLibro.visible = t > G.t(66.8) && t < G.t(70.4); if (M.pulsosLibro.visible) { for (let k = 0; k < 5; k++) { const f = ((t - G.t(66.8)) * 6 + k * 7) % 35, j = Math.floor(f), u = f - j, p = M.bloques[j].position.clone().lerp(M.bloques[j + 1].position, u); m4.compose(p, q, vS.set(1, 1, 1)); M.pulsosLibro.setMatrixAt(k, m4); } M.pulsosLibro.instanceMatrix.needsUpdate = true; } M.raiz.visible = t > G.t(68.5) && t < G.t(70.6); M.raiz.scale.setScalar(1 + 3 * seg(t, G.t(70), G.t(70.6)));
    M.logoFin.children.forEach((m, ci) => { const e = m.userData.k != null ? muelle(seg(t, G.t(70.2) + m.userData.k * 0.08, G.t(70.8) + m.userData.k * 0.08)) : muelle(seg(t, G.t(70.7) + ci * 0.02, G.t(71.3) + ci * 0.02)); m.scale.setScalar(Math.max(0.001, e)); }); M.logoFin.rotation.y = Math.atan2(c.pos.x - M.logoFin.position.x, c.pos.z - M.logoFin.position.z) + Math.sin(t * 0.5) * 0.14 * (1 - seg(t, G.t(73), G.t(76))); }
  cam.position.copy(c.pos); cam.lookAt(c.obj); cam.near = Math.max(0.02, c.d * 0.004); cam.far = Math.max(2000, c.d * 40); cam.updateProjectionMatrix();
}
window.MUNDO = { construir, actualizar, lienzo: R.domElement, PUNTOS,
  pintar(ctx, t) { if (!listo) return; actualizar(t); composer.render(); ctx.drawImage(R.domElement, 0, 0); },
  proyectar(nombre, t) { const f = PUNTOS[nombre]; if (!f) return null; const v = f().project(cam); if (v.z > 1) return null; return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; },
  camara: (t) => camaraEn(t) };
window.dispatchEvent(new Event('mundo-listo'));
