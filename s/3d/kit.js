// 3D-сцены сайта: один WebGL на все страницы, каждая сцена рисуется в свой canvas.
// Единица длины 1 см, стол y = 0, зритель смотрит с +z.
import * as T from '../lib/three.module.min.js';
export {T};
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, V = (x, y, z) => new T.Vector3(x, y, z), rad = d => d * Math.PI / 180;
export const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => 1 - (1 - clamp(k)) ** 3, io = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const small = matchMedia('(max-width:760px)').matches;

/* ---- модели ---- */
const raw = s => typeof s == 'string' ? Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer : s.buffer, mats = {}, geos = new Map(), GLASS = {sapph: .16, prot: .2};
function material(name, M) { const [c, rough, metal, coat, em, pw] = name.startsWith('display') ? ['#0c0f14', .1, 0, 0] : M[name] || ['#888888', .5, 0, 0], k = name + c + rough; if (mats[k]) return mats[k];
  const m = coat ? new T.MeshPhysicalMaterial({clearcoat: coat, clearcoatRoughness: .12}) : new T.MeshStandardMaterial(); m.color.set(c); m.roughness = Math.max(rough, .05); m.metalness = metal; if (name == 'let') { m.emissive.set(c); m.emissiveIntensity = .22; } if (em) { m.emissive.set(em); m.emissiveIntensity = pw; } if (GLASS[name]) { m.transparent = true; m.opacity = GLASS[name]; } return mats[k] = m; }
export function model(set, name) { const g = new T.Group(); for (const q of set.P[name]) { let b = geos.get(q); if (!b) { const p = new Uint16Array(raw(q.p)), v = new Float32Array(p.length); for (let i = 0; i < p.length; i++) v[i] = q.o[i % 3] + p[i] / 65535 * q.s[i % 3];
    b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(v, 3)); b.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw(q.n)), 3, true)); b.setIndex(new T.BufferAttribute(new (q.w ? Uint32Array : Uint16Array)(raw(q.i)), 1)); geos.set(q, b); } g.add(new T.Mesh(b, material(q.m, set.M))); } return g; }
const texs = {}, load = new T.TextureLoader(); const ROOT = new URL('../', import.meta.url); export const tex = (u, data) => texs[u] ||= Object.assign(load.load(new URL(u, ROOT).href, () => stir()), {colorSpace: data ? '' : T.SRGBColorSpace, anisotropy: 8});
const std = (c, r = .4, m = 0) => new T.MeshStandardMaterial({color: c, roughness: r, metalness: m});
const shape = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
export function sheet(w, h, r, m) { const g = new T.ShapeGeometry(shape(w, h, r), 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return new T.Mesh(g, m); }
export function slab(w, h, d, r, m) { const b = .1, g = new T.ExtrudeGeometry(shape(w - 2 * b, h - 2 * b, Math.max(r - b, .02)), {depth: d - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 10}); g.translate(0, 0, b - d / 2); return new T.Mesh(g, m); }
export const lit = u => new T.MeshBasicMaterial({map: tex(u), toneMapped: false});
/* экран на раме: лицом к +z */
export function panel(u, w, h, frame = '#cfeae6', d = .7) { const g = new T.Group(); g.add(slab(w + .8, h + .8, d, 1.2, std(frame, .3, .25))); const f = sheet(w, h, .9, lit(u)); f.position.z = d / 2 + .02; g.add(f); return g; }
export function shade(n, w, h) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({map: tex(`3d/t-${n}.webp`), transparent: true, depthWrite: false})); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = -1; return m; }
/* светлая линия по столу: сердцевина и мягкое свечение вокруг, рисуется от начала к концу */
const soft = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#0000'); g.addColorStop(.36, '#8fe9dc22'); g.addColorStop(.5, '#a8fff2b0'); g.addColorStop(.64, '#8fe9dc22'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }; })();
export function line(pts, r = .14, sharp) { const c = sharp ? new T.CurvePath() : new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5); if (sharp) for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(V(...pts[i - 1]), V(...pts[i]))); const n = 260, g = new T.Group(), tube = new T.Mesh(new T.TubeGeometry(c, n, r, 8), new T.MeshBasicMaterial({color: '#a5fff4', toneMapped: false})), P = [], U = [], I = [];
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), s = V(-t.z, 0, t.x).normalize().multiplyScalar(r * 13); P.push(p.x + s.x, .03, p.z + s.z, p.x - s.x, .03, p.z - s.z); U.push(0, 0, 0, 1); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); b.setIndex(I); const halo = new T.Mesh(b, new T.MeshBasicMaterial({map: soft(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide})); g.add(tube, halo);
  g.draw = k => { k = clamp(k); tube.geometry.setDrawRange(0, Math.floor(n * k) * 48); b.setDrawRange(0, Math.floor(n * k) * 6); }; return g; }

/* ---- собранные предметы ---- */
export function laptop(S, scr) { const g = new T.Group(), lid = model(S, 'lid'), h = new T.Group(); g.add(shade('lap', 70, 56), model(S, 'lap')); const k = new T.Mesh(new T.PlaneGeometry(27.94, 11.43), new T.MeshBasicMaterial({map: tex('3d/keys.webp'), transparent: true, depthWrite: false})); 
  h.position.set(0, 1.12, -10.72); h.add(lid); g.add(h); if (scr) { const f = sheet(30.24, 19.64, .42, lit(scr)); f.rotation.x = -Math.PI / 2; f.position.set(0, .036, -11.31); h.add(f); } g.keys = k; k.rotation.x = -Math.PI / 2; k.position.set(0, 1.147, -3.68); g.add(k);
  g.open = a => { h.rotation.x = rad(90 - a); }; g.open(18); g.scr = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => [h, V(x * 15.12, .037, -(11.31 + y * 9.82))]); return g; }
export function phone(S, scr, stand = true) { const g = new T.Group(), b = new T.Group(), t = rad(16), c = 7.38; b.add(model(S, 'phone')); if (stand) { g.add(shade('stand', 22, 16), model(S, 'stand')); b.rotation.x = Math.PI / 2 - t; b.position.set(0, 1 + c * Math.cos(t), .6 - c * Math.sin(t)); } g.add(b); g.body = b;
  if (scr) { const f = sheet(6.54, 14.14, .95, lit(scr)); f.rotation.x = -Math.PI / 2; f.position.y = .4; b.add(f); } g.scr = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => [b, V(x * 3.27, .4, -y * 7.07)]); return g; }
export function paper(S, u) { const g = new T.Group(), m = model(S, 'paper'), o = m.children[0], q = S.P.paper[0], p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - q.o[0]) / q.s[0]; uv[i * 2 + 1] = 1 - (p.getZ(i) - q.o[2]) / q.s[2]; } o.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2)); o.material = new T.MeshStandardMaterial({map: tex(u), roughness: .8, emissive: '#ffffff', emissiveMap: tex(u), emissiveIntensity: .1, side: T.DoubleSide}); g.add(shade('paper', 32, 38), m); return g; }

/* ---- рисовальщик ---- */
let R, env, raf = 0, live = [], mouse = {x: 0, y: 0}, last = 0;
export const opt = {light: false}; // light: белый свет и настоящие тени для макетов на светлом фоне
function start() { if (R !== undefined) return R; try { R = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'}); } catch { return R = null; } R.setPixelRatio(1); R.toneMapping = T.NoToneMapping; R.autoClear = false; R.setClearColor(0, 0); if (opt.light) { R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; }
  const s = new T.Scene(); s.background = new T.Color('#3b2c4a'); const box = (p, a, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide})); m.position.set(...p); m.lookAt(...a); s.add(m); }, o = [0, 0, 0];
  if (opt.light) { s.background = new T.Color('#aeb3ba'); box([-6, 13, -4], o, 10, 8, '#ffffff', 9); box([13, 9, 2], o, 7, 12, '#eef4ff', 4); box([-12, 5, 9], o, 5, 10, '#fff6ea', 3.5); } else {
  box([-7, 12, 5], o, 9, 7, '#fff8f2', 11); box([15, 7, -12], o, 15, 13, '#52c9ba', 6.5); box([-13, 6, -9], o, 6, 11, '#a784d6', 4); box([10, 4, 2], o, 2.6, 8, '#aef5ea', 9); box([0, 7, 17], o, 15, 7, '#f1f0ff', 2.4); } box([0, -9, 0], o, 60, 60, '#33475a', .8);
  const g = new T.PMREMGenerator(R); env = g.fromScene(s, .03, .1, 100).texture; g.dispose(); return R; }
export const ok = () => !!start();
const DPR = () => Math.min(devicePixelRatio || 1, small ? 1.6 : 2);
/* сцена: el (блок), cam: {p, a, lens} и телефонный вариант; make(st) строит, tick(st, dt, now) двигает и возвращает true, пока движется */
export function stage(el, def) { if (!start()) return null; const cv = document.createElement('canvas'); cv.className = 'cv'; cv.setAttribute('aria-hidden', 'true'); el.prepend(cv);
  const st = {el, cv, cx: cv.getContext('2d'), scene: new T.Scene(), cam: new T.PerspectiveCamera(40, 1, 8, 600), t: 0, dirty: 2, see: false, mx: 0, my: 0, pins: [], quads: [], hit: [], w: 0, h: 0, ...def};
  st.scene.environment = env; st.scene.environmentIntensity = 1.45; st.pos = V(0, 0, 0); st.aim = V(0, 0, 0); def.make(st);
  st.io = new IntersectionObserver(e => { st.see = e[0].isIntersecting; if (st.see) { st.dirty = 2; stir(); } }, {rootMargin: '80px'}); st.io.observe(el); st.ro = new ResizeObserver(() => { size(st); stir(); }); st.ro.observe(el); size(st); live.push(st); return st; }
function size(st) { st.w = st.el.clientWidth; st.h = st.el.clientHeight; st.dirty = 2; }
export function clear() { for (const s of live) { s.io.disconnect(); s.ro.disconnect(); s.scene.traverse(o => { if (o.isMesh && ![...geos.values()].includes(o.geometry)) o.geometry.dispose(); }); s.end?.(); } live = []; }
export function stir() { if (!raf) raf = requestAnimationFrame(loop); }
export const wake = () => { for (const s of live) s.dirty = Math.max(s.dirty, 1); stir(); };
const v = V(0, 0, 0), up = {};
export function project(st, o, p) { v.copy(p); if (o) o.localToWorld(v); v.project(st.cam); return [(v.x + 1) / 2 * st.w, (1 - v.y) / 2 * st.h]; }
function quad(w, h, [a, b, c, d]) { const x1 = b[0] - c[0], x2 = d[0] - c[0], x3 = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], y3 = a[1] - b[1] + c[1] - d[1], n = x1 * y2 - x2 * y1, g = (x3 * y2 - x2 * y3) / n, k = (x1 * y3 - x3 * y1) / n; return `matrix3d(${[(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h, 0, 0, 1, 0, a[0], a[1], 0, 1].map(z => +z.toFixed(7)).join()})`; }
function loop(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let more = false;
  for (const st of live) { if (!st.see || !st.w || !st.h) continue; const s = calm ? 1 : 1 - Math.exp(-dt * 5), tx = calm || small ? 0 : mouse.x, ty = calm || small ? 0 : mouse.y; st.mx += (tx - st.mx) * s; st.my += (ty - st.my) * s; const drift = Math.abs(tx - st.mx) + Math.abs(ty - st.my) > .002;
    st.t += calm ? 9 : dt; const mv = st.tick?.(st, dt, now); if (!mv && !drift && !st.dirty) continue; if (mv || drift) more = true; if (st.dirty) { st.dirty--; more = true; }
    draw(st); }
  if (more) stir(); }
function draw(st) { const tall = st.w / st.h < 1, c = tall && st.tall || st.view, a = st.w / st.h, ref = c.ref || 1.6, hf = 2 * Math.atan(18 / c.lens); st.cam.aspect = a; st.cam.fov = a > ref ? 2 * Math.atan(Math.tan(hf / 2) / ref) * 180 / Math.PI : 2 * Math.atan(Math.tan(hf / 2) / a) * 180 / Math.PI;
  const m = c.sway ?? 1; st.cam.position.set(c.p[0] + st.pos.x + st.mx * 7 * m, c.p[1] + st.pos.y - st.my * 5 * m, c.p[2] + st.pos.z); st.cam.lookAt(c.a[0] + st.aim.x, c.a[1] + st.aim.y, c.a[2] + st.aim.z); const [ox, oy] = c.off || [0, 0]; st.cam.setViewOffset(st.w, st.h, -ox * st.w, -oy * st.h, st.w, st.h); st.cam.updateProjectionMatrix(); st.cam.updateMatrixWorld(); st.scene.updateMatrixWorld();
  const k = DPR(), W = Math.round(st.w * k), H = Math.round(st.h * k), q = R.getSize(up.s ||= new T.Vector2()); if (q.x < W || q.y < H) R.setSize(Math.max(q.x, W), Math.max(q.y, H), false); const RH = R.getSize(up.s).y; if (st.cv.width != W || st.cv.height != H) { st.cv.width = W; st.cv.height = H; }
  R.setViewport(0, 0, W, H); R.setScissor(0, 0, W, H); R.setScissorTest(true); R.clear(); R.render(st.scene, st.cam); st.cx.clearRect(0, 0, W, H); st.cx.drawImage(R.domElement, 0, RH - H, W, H, 0, 0, W, H);
  for (const p of st.pins) { const [x, y] = project(st, p.o, p.p); p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${p.ax ?? -50}%,${p.ay ?? -50}%)`; }
  for (const p of st.quads) { p.el.style.transform = quad(p.w, p.h, p.c.map(([o, z]) => project(st, o, z))); } st.after?.(st); }
addEventListener('pointermove', e => { if (e.pointerType != 'mouse') return; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; stir(); }, {passive: true}); addEventListener('scroll', wake, {passive: true});
const ray = new T.Raycaster(), p2 = new T.Vector2(); export function pick(st, e, L) { const r = st.el.getBoundingClientRect(); p2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(p2, st.cam); const h = ray.intersectObjects(L.map(x => x.o), true)[0]; if (!h) return null; return L.find(x => { let o = h.object; while (o) { if (o == x.o) return true; o = o.parent; } }); }
