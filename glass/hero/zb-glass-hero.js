// Glass case study hero: Zolton's line drawing of Glass draws itself stroke by stroke,
// then hands off to the 3D Explorer Edition model (mirror band, clear refracting prism).
// Mount: <div data-zb-glass3d="hero">. Load with <script type="module" src=".../zb-glass-hero.js">.
const T = 'https://cdn.jsdelivr.net/npm/three@0.186.1';
const [THREE, {OBJLoader}, {RoomEnvironment}, BGU] = await Promise.all([
  import(T + '/+esm'), import(T + '/examples/jsm/loaders/OBJLoader.js/+esm'), import(T + '/examples/jsm/environments/RoomEnvironment.js/+esm'),
  import(T + '/examples/jsm/utils/BufferGeometryUtils.js/+esm')]);

const BASE = new URL('.', import.meta.url).href;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let POSE = {az: 160, el: -16, roll: 6, d: 12};            // matches the angle of the drawing
const DRAW_MS = 2600, FILL_MS = 500, HAND_MS = 1100;

function css() {
  const s = document.createElement('style');
  s.textContent = `
[data-zb-glass3d="hero"]{position:relative;width:100%;aspect-ratio:16/9;max-height:72vh;margin:28px 0 8px;border:0!important;background:none!important;padding:0!important;color:inherit;font-size:0;cursor:grab;touch-action:pan-y}
[data-zb-glass3d="hero"].is-drag{cursor:grabbing}
.zbg-svg,.zbg-gl{position:absolute;inset:0;width:100%;height:100%;display:block}
.zbg-svg{pointer-events:none;transition:opacity ${HAND_MS}ms ease}
.zbg-svg svg{position:absolute;left:12%;top:16%;width:76%;height:auto;overflow:visible}
.zbg-svg path{vector-effect:non-scaling-stroke;stroke-width:1.4px}
.zbg-gl{opacity:0;transition:opacity ${HAND_MS}ms ease}
.zbg-hint{position:absolute;right:4%;bottom:3%;font:500 11px/1 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;opacity:0;transition:opacity .6s ease .4s}
.zbg-ready .zbg-hint{opacity:.55}`;
  document.head.appendChild(s);
}

async function drawing(mount) {
  const wrap = document.createElement('div'); wrap.className = 'zbg-svg'; wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = await (await fetch(BASE + 'glass-line.svg')).text();
  mount.appendChild(wrap);
  const paths = [...wrap.querySelectorAll('path')];
  const filled = paths.filter(p => p.getAttribute('fill') && p.getAttribute('fill') !== 'none');
  filled.forEach(p => { p.dataset.fill = p.getAttribute('fill'); p.style.fillOpacity = 0; p.style.transition = `fill-opacity ${FILL_MS}ms ease`; });
  // long strokes first, the little details after: like drawing the outline, then the parts
  const order = paths.map(p => [p, p.getTotalLength()]).sort((a, b) => b[1] - a[1]);
  order.forEach(([p, len], i) => {
    p.style.strokeDasharray = len; p.style.strokeDashoffset = RM ? 0 : len;
    if (!RM) {
      const delay = (i / order.length) * DRAW_MS * 0.6, dur = DRAW_MS * 0.4 + Math.min(1, len / 400) * DRAW_MS * 0.3;
      p.animate([{strokeDashoffset: len}, {strokeDashoffset: 0}], {duration: dur, delay, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards'});
    }
  });
  setTimeout(() => filled.forEach(p => p.style.fillOpacity = 1), RM ? 0 : DRAW_MS);
  return wrap;
}

function scene(mount) {
  const r = new THREE.WebGLRenderer({antialias: true, alpha: true});
  r.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  r.domElement.className = 'zbg-gl'; mount.appendChild(r.domElement);
  const sc = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.9;
  const cam = new THREE.PerspectiveCamera(POSE.fov || 26, 16 / 9, 0.1, 200);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-6, 10, 8); sc.add(key);
  const rim = new THREE.DirectionalLight(0xcfe8ff, 1.1); rim.position.set(8, 4, -10); sc.add(rim);
  sc.add(new THREE.HemisphereLight(0xdff1ff, 0x30343c, 0.35));
  const M = {
    band: new THREE.MeshPhysicalMaterial({color: 0xe9edf2, metalness: 1, roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.08, side: THREE.DoubleSide}),
    black: new THREE.MeshPhysicalMaterial({color: 0x121418, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.5, side: THREE.DoubleSide}),
    pad: new THREE.MeshPhysicalMaterial({color: 0xc9ccd2, roughness: 0.35, transmission: 0.35, thickness: 0.2, side: THREE.DoubleSide}),
    prism: new THREE.MeshPhysicalMaterial({color: 0xeaf6ff, metalness: 0, roughness: 0, transmission: 1, transparent: true, opacity: 0.9, thickness: 0.35, ior: 1.5, dispersion: 0.4, iridescence: 0.25, attenuationColor: new THREE.Color(0x9fd4ff), attenuationDistance: 1.2, specularIntensity: 1, envMapIntensity: 1.6, side: THREE.DoubleSide}),
  };
  return {r, sc, cam, M, dispose() { r.dispose(); pm.dispose(); r.domElement.remove(); }};
}

async function build(mount) {
  if (mount.dataset.pose) POSE = Object.assign({}, POSE, JSON.parse(mount.dataset.pose));
  mount.textContent = '';
  mount.setAttribute('role', 'img');
  mount.setAttribute('aria-label', "Zolton's line drawing of Google Glass draws itself, then becomes a 3D Explorer Edition model you can drag to turn");
  const tStart = performance.now();
  const svgWrap = await drawing(mount);
  const S = scene(mount);
  const hint = document.createElement('div'); hint.className = 'zbg-hint'; hint.textContent = 'Drag to turn'; mount.appendChild(hint);
  const obj = await new OBJLoader().loadAsync(BASE + 'glass-explorer.obj');
  obj.traverse(m => {
    if (!m.isMesh) return;
    const n = m.name;
    m.material = /Viewfinder/.test(n) ? S.M.prism : /Silver|Nosewire_Cube\.000/.test(n) ? S.M.band : /Nosewire_Plastic/.test(n) ? S.M.pad : S.M.black;
    let g = m.geometry; g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = BGU.mergeVertices(g, 1e-4);
    m.geometry = BGU.toCreasedNormals(g, /Viewfinder/.test(n) ? 0.35 : 0.6);
  });
  const box = new THREE.Box3().setFromObject(obj); obj.position.sub(box.getCenter(new THREE.Vector3()));
  const pivot = new THREE.Group(); pivot.add(obj); S.sc.add(pivot);

  // camera sits at the drawing's angle; the model turns in front of it
  const a = POSE.az * Math.PI / 180, e = POSE.el * Math.PI / 180;
  S.cam.position.set(Math.sin(a) * Math.cos(e) * POSE.d, Math.sin(e) * POSE.d, Math.cos(a) * Math.cos(e) * POSE.d); S.cam.lookAt(0, 0, 0); S.cam.rotateZ((POSE.roll || 0) * Math.PI / 180);

  // fit: shift and scale the projection so the model's outline lands on the drawing's outline
  const pos = []; obj.updateMatrixWorld(true);
  obj.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < a.count; i += 3) pos.push(v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
  const paths = [...svgWrap.querySelectorAll('path')];
  let W = 0, H = 0;
  function fit() {
    const mr = mount.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    paths.forEach(p => { const r = p.getBoundingClientRect(); if (!r.width && !r.height) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
    // target box in NDC
    const tx0 = (x0 - mr.left) / W * 2 - 1, tx1 = (x1 - mr.left) / W * 2 - 1, ty0 = 1 - (y1 - mr.top) / H * 2, ty1 = 1 - (y0 - mr.top) / H * 2;
    let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; const v = new THREE.Vector3();
    S.cam.updateMatrixWorld(); pos.forEach(p => { v.copy(p).project(S.cam); a0 = Math.min(a0, v.x); a1 = Math.max(a1, v.x); b0 = Math.min(b0, v.y); b1 = Math.max(b1, v.y); });
    const k = Math.min((tx1 - tx0) / (a1 - a0), (ty1 - ty0) / (b1 - b0));
    const ox = (tx0 + tx1) / 2 - k * (a0 + a1) / 2, oy = (ty0 + ty1) / 2 - k * (b0 + b1) / 2;
    const e = S.cam.projectionMatrix.elements;          // column-major: row r, col c at e[c*4+r]
    for (let c = 0; c < 4; c++) { e[c * 4] = k * e[c * 4] + ox * e[c * 4 + 3]; e[c * 4 + 1] = k * e[c * 4 + 1] + oy * e[c * 4 + 3]; }
    S.cam.projectionMatrixInverse.copy(S.cam.projectionMatrix).invert();
  }
  const size = () => { W = mount.clientWidth; H = mount.clientHeight; if (!W || !H) return; S.r.setSize(W, H, false); S.cam.aspect = W / H; S.cam.updateProjectionMatrix(); fit(); };
  const ro = new ResizeObserver(() => { size(); if (!running) frame(performance.now()); }); ro.observe(mount); size();


  let yaw = 0, pitch = 0, vy = 0, drag = null, idleT = 0, handed = false, t0 = performance.now(), running = false, vis = true, raf = 0;
  mount.addEventListener('pointerdown', ev => { if (!handed) return; drag = {x: ev.clientX, y: ev.clientY, yaw, pitch}; mount.classList.add('is-drag'); mount.setPointerCapture(ev.pointerId); });
  mount.addEventListener('pointermove', ev => { if (!drag) return; const ny = drag.yaw + (ev.clientX - drag.x) / W * 4; vy = ny - yaw; yaw = ny; pitch = Math.max(-0.5, Math.min(0.5, drag.pitch + (ev.clientY - drag.y) / H * 1.5)); });
  const up = () => { if (!drag) return; drag = null; idleT = performance.now(); mount.classList.remove('is-drag'); };
  mount.addEventListener('pointerup', up); mount.addEventListener('pointercancel', up);

  function frame(now) {
    if (!drag && handed) {
      yaw += vy; vy *= 0.92;                                      // fling, then settle
      const back = Math.min(1, (now - idleT) / 2500);
      if (!RM && now - idleT > 1200) { const target = Math.sin((now - t0) / 2600) * 0.35; yaw += (target - yaw) * 0.02 * back; pitch *= 0.97; }
    }
    pivot.rotation.set(pitch, yaw, 0);
    S.r.render(S.sc, S.cam);
  }
  function loop(now) { raf = 0; if (!vis) { running = false; return; } frame(now); raf = requestAnimationFrame(loop); }
  const go = () => { if (running || RM) return; running = true; raf = requestAnimationFrame(loop); };
  new IntersectionObserver(en => { vis = en[0].isIntersecting; if (vis) go(); }).observe(mount);

  frame(performance.now());
  // hand-off: drawing fades as the model fades in at the same angle
  setTimeout(() => {
    S.r.domElement.style.opacity = 1; svgWrap.style.opacity = 0; handed = true; idleT = performance.now(); t0 = performance.now(); mount.classList.add('zbg-ready');
    if (RM) frame(performance.now()); else go();
  }, Math.max(0, (RM ? 400 : DRAW_MS + FILL_MS + 300) - (performance.now() - tStart)));
}

function init() {
  const m = document.querySelector('[data-zb-glass3d="hero"]'); if (!m || m.dataset.zbgDone) return; m.dataset.zbgDone = 1;
  css(); build(m).catch(err => console.warn('[zb-glass-hero]', err));
}
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
