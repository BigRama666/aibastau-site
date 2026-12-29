// Пробный экран: кухня в 3D. Компания, цены и сроки вымышлены.
import * as T from 'three';
import {RoundedBoxGeometry} from './lib/RoundedBoxGeometry.js';
import {RoomEnvironment} from './lib/RoomEnvironment.js';

const $ = i => document.getElementById(i);
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const money = n => Math.round(n / 1000).toLocaleString('ru-RU') + ' 000 ₸';

/* ---------- что можно выбрать ---------- */
const FRONTS = {
  pine:    {n: 'Хвоя',   c: '#1d4a3a', wall: '#a9c0b4', css: '#bbceb8', ink: '#10231c', sum: 1240},
  cherry:  {n: 'Вишня',  c: '#7d1d33', wall: '#efb8ae', css: '#f4b7a6', ink: '#3a0b18', sum: 1290},
  mustard: {n: 'Горчица',c: '#e2a21c', wall: '#8fb0bd', css: '#9dbdc2', ink: '#0d2530', sum: 1240},
  milk:    {n: 'Молоко', c: '#f4f1ea', wall: '#cf7a58', css: '#e68052', ink: '#2b0f05', sum: 1180}
};
const TOPS = {oak: {n: 'Дуб', c: '#b98452', sum: 280}, stone: {n: 'Светлый камень', c: '#e9e8e4', sum: 420}, dark: {n: 'Тёмный камень', c: '#34373a', sum: 390}};
const S = {front: 'pine', top: 'oak', island: true, eve: false, at: 'all', open: false};
const VIEW = { // куда смотрит камера: откуда и куда
  all:    {n: 'Вся кухня', h: 'Откройте свою кухню до покупки', p: 'Нажмите на любую дверцу. Цвет и столешницу меняйте прямо здесь.', from: [-.7, 2.6, 11.4], to: [2.7, 1.12, .7], small: [1.7, 2.5, 11.6], aim: [2.75, 1.2, .7]},
  front:  {n: 'Фасады', h: 'Цвет решает всё', p: 'Примерьте четыре цвета. Стены подстроятся сами.', from: [3.2, 1.75, 5.8], to: [4.2, 1.25, 0], small: [3.3, 2, 7.2]},
  top:    {n: 'Столешница', h: 'Дуб или камень', p: 'Дуб теплее, камень не боится горячего.', from: [1.75, 1.66, 3.7], to: [2.45, .98, .1], small: [2.1, 1.72, 4.6]},
  island: {n: 'Остров', h: 'Шесть ящиков под рукой', p: 'Нажмите на ящик, он выедет. Если остров не нужен, уберите его.', from: [.8, 3.05, 6.9], to: [2.2, .6, 2.2], small: [1.7, 3.7, 8.6]}
};

/* ---------- сцена ---------- */
let R;
try { R = new T.WebGLRenderer({canvas: $('c'), antialias: true, powerPreference: 'high-performance'}); }
catch (e) { $('stage').className = 'no'; $('c').hidden = true; }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 60);
let dirty = true, shade = true;
const touch = () => { dirty = true; }, moved = () => { dirty = shade = true; };

const paint = (c, rough = .6, metal = 0) => new T.MeshStandardMaterial({color: c, roughness: rough, metalness: metal});
function grain(base, lines) { // дерево или камень, нарисованные на холсте
  const k = document.createElement('canvas'); k.width = k.height = 512; const g = k.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  if (lines) for (let i = 0; i < 90; i++) { const y = rnd() * 512, a = rnd() * 6; g.strokeStyle = `rgba(70,35,10,${.05 + rnd() * .16})`; g.lineWidth = .6 + rnd() * 2.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + a, 340, y - a, 512, y); g.stroke(); }
  else for (let i = 0; i < 1500; i++) { g.fillStyle = rnd() > .5 ? 'rgba(0,0,0,.07)' : 'rgba(120,110,95,.12)'; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, rnd() * 2.6, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
function planks() { // пол из досок
  const k = document.createElement('canvas'); k.width = k.height = 1024; const g = k.getContext('2d'), src = wood.image; let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 8; i++) { let x = -rnd() * 500; while (x < 1024) { const w = 420 + rnd() * 320; g.drawImage(src, rnd() * 200, rnd() * 380, 300, 100, x, i * 128, w, 128); g.fillStyle = `rgba(80,42,14,${rnd() * .22})`; g.fillRect(x, i * 128, w, 128); g.fillStyle = 'rgba(50,25,8,.55)'; g.fillRect(x, i * 128, 2.5, 128); x += w; } g.fillStyle = 'rgba(50,25,8,.55)'; g.fillRect(0, i * 128, 1024, 2.5); }
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 16; t.repeat.set(13, 15); return t;
}
const wood = grain(0, true), stone = grain(0, false);
const M = {
  front: paint(FRONTS.pine.c, .5), body: paint('#efece4', .8), top: paint(TOPS.oak.c, .5), wall: paint(FRONTS.pine.wall, .95), floor: paint('#d0a273', .62),
  brass: paint('#c79a4b', .28, .9), steel: paint('#c9cdce', .25, .9), black: paint('#17191a', .22, .2), tile: paint('#f7f5ef', .22), oak: paint('#b98452', .6),
  white: paint('#f8f6f1', .35), leaf: paint('#3f7a44', .7), clay: paint('#c4623d', .8), lemon: paint('#f5c927', .5), blue: paint('#3c6f9c', .4),
  lamp: paint('#ffd23c', .4), glow: new T.MeshStandardMaterial({color: '#fff1d6', emissive: '#ffcf85', emissiveIntensity: .25})
};
M.top.map = M.oak.map = wood; M.floor.map = planks();

const add = (o, p = scene) => (p.add(o), o);
function box(w, h, d, m, x, y, z, p = scene, r = .006) { // x, y, z — левый нижний задний угол
  const o = new T.Mesh(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d), m);
  o.position.set(x + w / 2, y + h / 2, z + d / 2); o.castShadow = o.receiveShadow = true; return add(o, p);
}
function turn(pts, m, x, y, z, p = scene) { // посуда, лампы, горшки
  const o = new T.Mesh(new T.LatheGeometry(pts.map(a => new T.Vector2(...a)), 40), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return add(o, p);
}
function ball(r, m, x, y, z, p = scene) { const o = new T.Mesh(new T.SphereGeometry(r, 24, 16), m); o.position.set(x, y, z); o.castShadow = true; return add(o, p); }
M.white.side = M.blue.side = M.clay.side = M.lamp.side = T.DoubleSide;

const DOORS = []; // всё, что открывается
function door(x, y, z, w, h, side, p = scene, m = M.front) {
  const g = add(new T.Group(), p), g0 = .004; g.position.set(side < 0 ? x + g0 : x + w - g0, y, z);
  box(w - g0 * 2, h - g0 * 2, .022, m, side < 0 ? 0 : -(w - g0 * 2), g0, 0, g, .005);
  const hx = side < 0 ? w - .062 : -(w - .062) - .012, up = y > 1.2, hh = Math.min(.2, h * .4);
  box(.012, hh, .012, M.brass, hx, up ? .05 : h - hh - .06, .038, g, .005);
  g.userData = {k: 0, to: 0, set: k => { g.rotation.y = side * k * 1.75; }}; g.traverse(o => { o.userData.door = g; }); DOORS.push(g); return g;
}
function drawer(x, y, z, w, h, depth, p, fill) {
  const g = add(new T.Group(), p); g.position.set(x, y, z);
  box(w - .008, h - .008, .022, M.front, .004, .004, 0, g, .005); box(.2, .012, .012, M.brass, w / 2 - .1, h - .07, .038, g, .005);
  const b = h * .55; box(w - .05, .012, depth, M.oak, .025, .03, -depth, g, 0); box(.014, b, depth, M.oak, .025, .03, -depth, g, 0); box(.014, b, depth, M.oak, w - .04, .03, -depth, g, 0); box(w - .05, b, .014, M.oak, .025, .03, -depth, g, 0);
  fill?.(g, w, depth); g.userData = {k: 0, to: 0, set: k => { g.position.z = z + k * depth * .72; }}; g.traverse(o => { o.userData.door = g; }); DOORS.push(g); return g;
}
const plate = (g, x, y, z, m, r = .1) => turn([[0, 0], [r * .55, 0], [r, .022], [r * .97, .026], [r * .5, .006]], m, x, y, z, g);
const bowl = (g, x, y, z, m, r = .09) => turn([[0, 0], [r * .5, 0], [r * .9, r * .5], [r, r * .85], [r * .95, r * .85], [r * .8, r * .45], [0, .012]], m, x, y, z, g);
const cup = (g, x, y, z, m, r = .04) => turn([[0, 0], [r * .8, 0], [r, r * 2], [r * .92, r * 2], [r * .72, .01], [0, .01]], m, x, y, z, g);

/* комната */
{ const w = add(new T.Mesh(new T.PlaneGeometry(40, 14), M.wall)); w.position.set(2, 7, 0); w.receiveShadow = true;
  const f = add(new T.Mesh(new T.PlaneGeometry(40, 24), M.floor)); f.rotation.x = -Math.PI / 2; f.position.set(2, 0, 12); f.receiveShadow = true;
  box(40, .09, .018, M.wall, -18, 0, 0, scene, 0); }

/* нижний ряд, 7 модулей по 60 см */
box(4.2, .1, .52, M.black, 0, 0, .02, scene, 0);
for (let i = 0; i < 7; i++) {
  const x = i * .6; box(.018, .76, .56, M.body, x, .1, .01, scene, 0); box(.6, .018, .56, M.body, x, .1, .01, scene, 0); box(.6, .76, .012, M.body, x, .1, .01, scene, 0); box(.6, .018, .5, M.body, x, .46, .01, scene, 0);
  if (i == 0 || i == 4) for (let j = 0; j < 3; j++) drawer(x, .1 + j * .253, .572, .6, .253, .48, scene, (g, w, d) => { for (let q = 0; q < 3; q++) j == 2 ? cup(g, .14 + q * .16, .042, -d / 2, [M.blue, M.white, M.clay][q]) : bowl(g, .13 + q * .165, .042, -d / 2, [M.white, M.clay, M.blue][(q + j) % 3], .07); });
  else { door(x, .1, .572, .6, .76, i % 2 ? -1 : 1); for (let q = 0; q < 3; q++) plate(scene, x + .3, .12 + q * .018, .3, [M.white, M.blue, M.white][q], .15); bowl(scene, x + .2, .48, .3, M.clay, .1); bowl(scene, x + .42, .48, .28, M.white, .08); }
}
box(.018, .76, .56, M.body, 4.182, .1, .01, scene, 0);
box(4.2, .04, .63, M.top, 0, .86, 0);

/* фартук из вертикальной плитки */
{ const n = 60, rows = 3, o = new T.InstancedMesh(new RoundedBoxGeometry(.066, .176, .012, 2, .004), M.tile, n * rows), m = new T.Matrix4(), c = new T.Color(); let q = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { m.setPosition(.035 + i * .07, .992 + j * .18, .008); o.setMatrixAt(q, m); o.setColorAt(q++, c.setScalar(.9 + ((i * 7 + j * 13) % 10) / 100)); } o.receiveShadow = true; add(o); }

/* верхний ряд, вытяжка, полки */
for (let i = 0; i < 3; i++) { const x = i * .6; box(.018, .78, .33, M.body, x, 1.46, .01, scene, 0); box(.018, .78, .33, M.body, x + .582, 1.46, .01, scene, 0); for (const y of [1.46, 1.83, 2.222]) box(.6, .018, .33, M.body, x, y, .01, scene, 0); box(.6, .78, .01, M.body, x, 1.46, .01, scene, 0); door(x, 1.46, .342, .6, .78, i % 2 ? -1 : 1);
  for (let q = 0; q < 3; q++) { cup(scene, x + .15 + q * .15, 1.478, .17, [M.white, M.blue, M.clay][(q + i) % 3]); } for (let q = 0; q < 4; q++) plate(scene, x + .3, 1.85 + q * .016, .17, q % 2 ? M.blue : M.white, .13); }
box(.6, .3, .34, M.front, 1.8, 1.7, .01); box(.6, .03, .4, M.steel, 1.8, 1.67, .01); box(.26, .9, .24, M.front, 1.97, 2, .01);
for (const y of [1.55, 1.95]) box(1.7, .035, .24, M.oak, 2.46, y, .01);
{ const sh = [M.white, M.blue, M.clay, M.white, M.lamp]; for (let i = 0; i < 5; i++) bowl(scene, 2.62 + i * .19, 1.587, .13, sh[i], .075); for (let i = 0; i < 6; i++) cup(scene, 3.58 + i * .1, 1.587, .13, sh[(i + 1) % 5], .038);
  for (let i = 0; i < 4; i++) { const h = [.2, .26, .17, .23][i]; turn([[0, 0], [.055, 0], [.06, h * .6], [.028, h * .82], [.03, h]], sh[(i + 2) % 5], 2.66 + i * .17, 1.987, .13); }
  for (let i = 0; i < 6; i++) box(.035 + i % 3 * .012, .2 + i % 4 * .02, .16, [M.clay, M.white, M.blue, M.lamp, M.leaf, M.white][i], 3.4 + i * .055, 1.985, .04, scene, .003); }

/* пенал с духовкой и холодильник */
for (const x of [4.2, 4.782, 4.8, 5.382]) box(.018, 2.24, .57, M.body, x, .1, 0, scene, 0); box(1.2, 2.24, .012, M.body, 4.2, .1, 0, scene, 0); box(.56, .59, .54, M.body, 4.22, .69, .01, scene, 0);
for (const y of [.1, .4, .67, 1.28, 1.63, 1.98, 2.322]) box(.57, .018, .55, M.body, 4.215, y, .01, scene, 0); for (const y of [.1, .5, .84, 1.18, 1.52, 1.86, 2.322]) box(.57, .018, .52, M.body, 4.815, y, .01, scene, 0);
for (let i = 0; i < 4; i++) { bowl(scene, 4.36 + i % 2 * .27, [.118, .418][i >> 1], .32, [M.blue, M.white, M.clay, M.lamp][i], .11); turn([[0, 0], [.05, 0], [.055, .14], [.03, .19], [.032, .22]], [M.clay, M.lamp, M.white, M.blue][i], 4.33 + i % 2 * .28, [1.298, 1.648][i >> 1], .34); }
for (let i = 0; i < 15; i++) { const x = 4.93 + i % 3 * .17, y = [.118, .518, .858, 1.198, 1.538][i / 3 | 0]; i % 4 == 1 ? ball(.055, [M.lemon, M.clay, M.leaf][i % 3], x, y + .055, .36) : i % 4 == 2 ? box(.12, .1, .16, [M.lamp, M.blue, M.leaf][i % 3], x - .06, y, .28, scene, .012) : turn([[0, 0], [.04, 0], [.042, .15], [.018, .2], [.02, .24]], [M.leaf, M.white, M.clay, M.blue][i % 4], x, y, .36); }
box(1.2, .1, .52, M.black, 4.2, 0, .02, scene, 0);
door(4.2, .1, .572, .6, .58, -1); door(4.2, 1.29, .572, .6, 1.05, -1); door(4.8, .1, .572, .6, 2.24, 1);
{ const b = box(.592, .59, .024, M.black, 4.204, .69, .572); b.name = 'oven'; box(.44, .3, .006, paint('#3a2c20', .12, .1), 4.28, .77, .596); box(.44, .016, .016, M.steel, 4.28, 1.12, .63); for (const x of [4.3, 4.68]) { const k = turn([[0, 0], [.022, 0], [.022, .02], [0, .02]], M.steel, x, 1.21, .597); k.rotation.x = Math.PI / 2; } }

/* мойка, кран, плита, мелочи */
box(.5, .012, .38, M.steel, .65, .897, .12, scene, .004); box(.44, .006, .32, paint('#6f7678', .35, .8), .68, .905, .15, scene, 0);
{ const c = new T.CatmullRomCurve3([[0, 0, 0], [0, .24, 0], [0, .33, .04], [0, .34, .12], [0, .28, .17]].map(a => new T.Vector3(...a))), t = add(new T.Mesh(new T.TubeGeometry(c, 40, .012, 12), M.brass)); t.position.set(.9, .9, .09); t.castShadow = true; }
box(.56, .008, .48, M.black, 1.82, .899, .08, scene, .004);
turn([[0, 0], [.1, 0], [.105, .12], [.1, .12], [.095, .01], [0, .01]], M.lamp, 1.97, .908, .24); box(.09, .014, .02, M.lamp, 2.06, 1.0, .23);
box(.3, .42, .02, M.oak, 2.62, .9, .05).rotation.x = -.09; turn([[0, 0], [.07, 0], [.085, .1], [.06, .19], [.066, .2]], M.clay, 3.2, .9, .22);
for (let i = 0; i < 11; i++) { const a = i * 2.4, l = ball(.05, M.leaf, 3.2 + Math.cos(a) * .075, 1.17 + (i % 4) * .055, .22 + Math.sin(a) * .06); l.scale.set(.75, 1.25, .28); l.rotation.set(Math.sin(a) * .7, a, Math.cos(a) * .6); }
bowl(scene, 3.75, .9, .3, M.white, .14); for (let i = 0; i < 5; i++) ball(.042, M.lemon, 3.75 + Math.cos(i * 1.4) * .06, .985 + (i == 4 ? .05 : 0), .3 + Math.sin(i * 1.4) * .055).scale.x = 1.2;

/* остров, стулья, лампы */
const isl = add(new T.Group()); isl.position.set(1.2, 0, 1.85);
box(1.92, .08, .6, M.black, .04, 0, .06, isl, 0); box(2, .78, .66, M.body, 0, .08, .02, isl, 0); box(.02, .78, .7, M.front, -.02, .08, 0, isl); box(.02, .78, .7, M.front, 2, .08, 0, isl); box(2.12, .045, .82, M.top, -.06, .86, -.04, isl);
for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) drawer(i * .6667, .08 + j * .39, .682, .6667, .39, .56, isl, (g, w, d) => { for (let q = 0; q < 6; q++) { const x = .13 + q % 3 * .2, z = -d * (q < 3 ? .28 : .7), m = [M.white, M.blue, M.clay, M.lamp][(q + i + j) % 4]; (i + j) % 2 ? [0, 1, 2, 3, 4].forEach(u => bowl(g, x, .042 + u * .036, z, m, .085)) : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(u => plate(g, x, .042 + u * .02, z, u % 2 ? M.white : m, .092)); } });
{ const b = bowl(isl, .5, .905, .34, M.blue, .15); void b; for (let i = 0; i < 6; i++) ball(.05, i % 2 ? M.clay : M.lemon, .5 + Math.cos(i * 1.2) * .07, 1.0 + (i > 3 ? .05 : 0), .34 + Math.sin(i * 1.2) * .06, isl); box(.42, .022, .26, M.oak, 1.2, .905, .22, isl, .01); turn([[0, 0], [.05, 0], [.062, .1], [.03, .2], [.034, .22]], M.white, 1.78, .905, .26, isl); for (let i = 0; i < 5; i++) { const s = box(.005, .34, .005, M.leaf, 1.78, 1.08, .26, isl, 0); s.rotation.z = (i - 2) * .16; s.rotation.x = (i % 2 - .5) * .3; ball(.034, M.lamp, 1.78 - (i - 2) * .06, 1.42 - Math.abs(i - 2) * .015, .26 + (i % 2 - .5) * .1, isl); } }
const LAMPS = [];
for (const x of [.4, 1, 1.6]) { box(.006, 1.6, .006, M.black, x, 2.02, .33, isl, 0); turn([[.03, .19], [.045, .17], [.13, .05], [.145, 0], [.138, 0], [.12, .05], [.03, .165]], M.lamp, x, 1.84, .33, isl); ball(.042, M.glow, x, 1.88, .33, isl).castShadow = false; const l = new T.PointLight('#ffbf73', 0, 5, 1.7); l.position.set(x, 1.78, .33); isl.add(l); LAMPS.push(l); }

/* свет: солнце сквозь окно, которого не видно */
const sun = add(new T.DirectionalLight('#fff0d8', 3)); sun.position.set(-4.6, 5.6, 6.4); sun.target.position.set(2.4, .6, .8); add(sun.target); sun.castShadow = true;
Object.assign(sun.shadow.camera, {left: -5, right: 5, top: 4.5, bottom: -4, near: 1, far: 18}); sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
{ const g = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false}), w = add(new T.Group()); w.position.copy(sun.position).lerp(sun.target.position, .22); w.lookAt(sun.target.position); // рама: полосы тени на стене
  for (const [a, b, x, y] of [[.07, 9, -1.5, 0], [.07, 9, -3, 0], [9, .07, 0, 2.05]]) { const o = new T.Mesh(new T.BoxGeometry(a, b, .03), g); o.position.set(x, y, 0); o.castShadow = true; w.add(o); } }
const sky = add(new T.HemisphereLight('#ffffff', '#b99b7c', .7));

/* ---------- движение ---------- */
const TW = new Map(), out = k => 1 - (1 - k) ** 4, both = k => k < .5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2;
function go(name, ms, step, ease = out) { if (still) ms = 0; TW.set(name, {t: performance.now(), ms, step, ease}); touch(); }
const pos = new T.Vector3(...VIEW.all.from), look = new T.Vector3(...VIEW.all.to), tilt = {x: 0, y: 0, tx: 0, ty: 0};
const narrow = () => innerWidth <= 820;
function fly(id, ms = 1100) { const v = VIEW[id], a = pos.clone(), b = look.clone(), p = new T.Vector3(...(narrow() ? v.small : v.from)), l = new T.Vector3(...(narrow() && v.aim || v.to)); go('cam', ms, k => { pos.lerpVectors(a, p, k); look.lerpVectors(b, l, k); }, both); }
function tint(m, to, key) { const a = m.color.clone(), b = new T.Color(to); go('c' + key, 600, k => m.color.lerpColors(a, b, k)); }
function swing(g, to) { g.userData.to = to; const a = g.userData.k; go(g, to ? 620 : 420, k => { g.userData.k = a + (to - a) * k; g.userData.set(g.userData.k); shade = true; }); }
function light(on) { const a = [sun.intensity, sky.intensity, scene.environmentIntensity, LAMPS[0].intensity, M.glow.emissiveIntensity], b = on ? [.12, .1, .1, 3.4, 3.2] : [3, .7, .42, 0, .25]; go('eve', 900, k => { const v = a.map((x, i) => x + (b[i] - x) * k); sun.intensity = v[0]; sky.intensity = v[1]; scene.environmentIntensity = v[2]; LAMPS.forEach(l => { l.intensity = v[3]; }); M.glow.emissiveIntensity = v[4]; }); }

function size() { const w = $('stage').clientWidth, h = $('stage').clientHeight; R.setPixelRatio(Math.min(devicePixelRatio, innerWidth > 820 ? 2 : 1.75)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = narrow() ? 30 : Math.max(24, Math.min(36, 27 * 1.6 / (w / h)));
  narrow() ? cam.setViewOffset(w, h, 0, h * .1, w, h) : cam.setViewOffset(w, h, -w * .19, -h * .01, w, h); cam.updateProjectionMatrix(); const v = VIEW[S.at]; if (!TW.has('cam')) { pos.set(...(narrow() ? v.small : v.from)); look.set(...(narrow() && v.aim || v.to)); } moved(); mark(); }
let see = true; new IntersectionObserver(([e]) => { const go = e.isIntersecting && !see; see = e.isIntersecting; if (go) { dirty = true; requestAnimationFrame(frame); } }).observe($('stage')); // вне экрана кадры не рисуются
function frame(now) { if (!see) return; requestAnimationFrame(frame); for (const [n, w] of TW) { const k = w.ms ? Math.min(1, Math.max(0, (now - w.t) / w.ms)) : 1; w.step(w.ease(k)); if (k == 1) TW.delete(n); dirty = true; }
  const dx = tilt.tx - tilt.x, dy = tilt.ty - tilt.y; if (Math.abs(dx) + Math.abs(dy) > .002) { tilt.x += dx * .07; tilt.y += dy * .07; dirty = true; }
  if (!dirty || document.hidden) return; dirty = false; cam.position.set(pos.x + tilt.x * .35, pos.y - tilt.y * .16, pos.z); cam.lookAt(look); R.shadowMap.needsUpdate = shade; shade = false; R.render(scene, cam); }

/* ---------- панель ---------- */
const parts = () => [['Шкафы и фасады, ' + FRONTS[S.front].n.toLowerCase(), FRONTS[S.front].sum], ['Столешница, ' + TOPS[S.top].n.toLowerCase(), TOPS[S.top].sum], ...(S.island ? [['Остров с шестью ящиками', 360]] : []), ['Доставка и установка', 150]];
let shown = 0;
function price() { const L = parts(), t = L.reduce((s, x) => s + x[1], 0), a = shown; $('bill').innerHTML = L.map(x => `<div><span>${x[0]}</span><span>${money(x[1] * 1000)}</span></div>`).join('') + `<div><span>Итого</span><span>${money(t * 1000)}</span></div><p>Цены для примера, компания вымышлена.</p>`;
  if (!a) { shown = t; $('price').textContent = money(t * 1000); return; } const t0 = performance.now(); price.id = {}; const id = price.id; (function f(n) { if (price.id !== id) return; const k = still ? 1 : Math.min(1, Math.max(0, (n - t0) / 500)); shown = a + (t - a) * out(k); $('price').textContent = money(shown * 1000); if (k < 1) requestAnimationFrame(f); })(t0); }
function look2() { const f = FRONTS[S.front], q = TOPS[S.top]; if (R) { tint(M.front, f.c, 'f'); tint(M.wall, f.wall, 'w'); tint(M.top, q.c, 't'); M.top.map = S.top == 'oak' ? wood : stone; M.top.roughness = S.top == 'oak' ? .5 : .25; M.top.needsUpdate = true; } document.body.style.setProperty('--wall', f.css); if (!S.eve) document.body.style.setProperty('--ink', f.ink); document.body.style.color = S.eve ? '' : f.ink; }
const sw = (k, id, n, c, on) => `<button class="sw${c ? '' : ' t'}" data-${k}="${id}" aria-pressed="${on}">${c ? `<i style="background:${c}"></i>` : ''}${n}</button>`;
function opts() { const F = Object.entries(FRONTS).map(([i, x]) => sw('front', i, x.n, x.c, S.front == i)).join(''), O = Object.entries(TOPS).map(([i, x]) => sw('top', i, x.n, x.c, S.top == i)).join('');
  $('opt').innerHTML = S.at == 'top' ? O : S.at == 'island' ? sw('isl', 1, S.island ? 'Убрать остров' : 'Вернуть остров', '', false) + (S.island ? sw('all', 1, S.open ? 'Закрыть ящики' : 'Показать, что внутри', '', false) : '') : F + (S.at == 'all' ? sw('wide', 1, S.wide ? 'Закрыть всё' : 'Открыть всё', '', false) : ''); }
function mark() { const b = $('nav').querySelector('[aria-current]'); if (b) { $('mark').style.width = b.offsetWidth + 'px'; $('mark').style.transform = `translateX(${b.offsetLeft}px)`; } }
function tab(id) { S.at = id; document.querySelector('main').className = id == 'all' ? '' : 'card'; const v = VIEW[id]; $('h').textContent = v.h; $('p').textContent = v.p; for (const n of [$('say'), $('opt')]) { n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap'); } [...$('nav').querySelectorAll('button')].forEach(b => b.toggleAttribute('aria-current', b.dataset.at == id)); mark(); $('nav').querySelector('[aria-current]').scrollIntoView({block: 'nearest', inline: 'center'}); opts(); if (R) fly(id); }
$('nav').insertAdjacentHTML('beforeend', Object.entries(VIEW).map(([i, v]) => `<button data-at="${i}">${v.n}</button>`).join(''));
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) tab(b.dataset.at); };
$('opt').onclick = e => { const b = e.target.closest('button'), d = b?.dataset; if (!b) return; if (d.front) S.front = d.front; if (d.top) S.top = d.top;
  if (d.isl) { S.island = !S.island; if (R) { const a = isl.scale.x, to = S.island ? 1 : 0; isl.visible = true; go('isl', 380, k => { isl.scale.setScalar(Math.max(.001, a + (to - a) * k)); isl.visible = isl.scale.x > .01; shade = true; }); } }
  if (d.all) { S.open = !S.open; if (R) DOORS.filter(g => g.parent == isl).forEach((g, i) => setTimeout(() => swing(g, S.open ? (i % 2 ? 1 : 0) : 0), still ? 0 : i * 60)); }
  if (d.wide) { S.wide = !S.wide; if (R) DOORS.filter(g => g.parent != isl).forEach((g, i) => setTimeout(() => swing(g, S.wide ? 1 : 0), still ? 0 : i * 70)); }
  const key = Object.entries(d)[0]; look2(); price(); opts(); $('opt').querySelector(`[data-${key[0]}="${key[1]}"]`)?.focus({preventScroll: true}); };
$('light').onclick = () => { S.eve = !S.eve; $('light').textContent = S.eve ? 'День' : 'Вечер'; $('light').setAttribute('aria-pressed', S.eve); document.body.classList.toggle('eve', S.eve); document.body.style.removeProperty('--ink'); look2(); if (R) light(S.eve); };
$('sum').onclick = () => { const h = !$('bill').hidden; $('bill').hidden = h; $('sum').setAttribute('aria-expanded', !h); };
addEventListener('pointerdown', e => { if (!$('bill').hidden && !e.target.closest('#bill,#sum')) $('sum').click(); });

/* запись на замер: ближайшие четыре рабочих дня */
{ const D = [], t = new Date(); while (D.length < 4) { t.setDate(t.getDate() + 1); if (t.getDay()) D.push(new Date(t)); } let day = 0, hour = 1, done = false; const H = ['10:00', '12:00', '15:00', '18:00'], f = (d, o) => d.toLocaleDateString('ru-RU', o);
  const draw = () => { $('dh').textContent = done ? 'Ждите нас' : 'Когда приехать на замер?'; $('dp').textContent = done ? `${f(D[day], {weekday: 'long', day: 'numeric', month: 'long'})}, ${H[hour]}. Это проба, заявка никуда не отправлена.` : 'Замер занимает около часа. Покажем образцы фасадов при вашем свете.'; $('days').hidden = $('hours').hidden = $('ok').hidden = done; $('days').style.display = $('hours').style.display = done ? 'none' : '';
    $('days').innerHTML = D.map((d, i) => `<button type="button" data-i="${i}" aria-pressed="${i == day}"><small>${f(d, {weekday: 'short'})}</small>${f(d, {day: 'numeric', month: 'short'})}</button>`).join(''); $('hours').innerHTML = H.map((h, i) => `<button type="button" data-i="${i}" aria-pressed="${i == hour}">${h}</button>`).join(''); $('ok').textContent = `Жду вас ${f(D[day], {day: 'numeric', month: 'long'})} в ${H[hour]}`; };
  const pick = (id, set) => { $(id).onclick = e => { const b = e.target.closest('button'); if (b) { set(+b.dataset.i); draw(); $(id).querySelector('[aria-pressed=true]').focus(); } }; }; pick('days', i => { day = i; }); pick('hours', i => { hour = i; }); $('ok').onclick = () => { done = true; draw(); $('no').focus(); }; $('go').onclick = () => { done = false; draw(); $('d').showModal(); }; }

/* ---------- запуск ---------- */
if (R) {
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1;
  scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42; scene.background = new T.Color('#888');
  const ray = new T.Raycaster(), at = new T.Vector2(); let down;
  const hit = e => { at.set(e.offsetX / $('c').clientWidth * 2 - 1, 1 - e.offsetY / $('c').clientHeight * 2); ray.setFromCamera(at, cam); const h = ray.intersectObjects(scene.children, true).find(x => { for (let o = x.object; o; o = o.parent) if (!o.visible) return false; return x.object.material.colorWrite; }); return h?.object.userData.door; };
  $('c').onpointerdown = e => { down = [e.clientX, e.clientY]; };
  $('c').onpointerup = e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; const g = hit(e); if (g) swing(g, g.userData.to ? 0 : 1); };
  let last = 0; $('c').onpointermove = e => { if (e.pointerType != 'mouse') return; if (!still) { tilt.tx = e.clientX / innerWidth - .5; tilt.ty = e.clientY / innerHeight - .5; touch(); } if (e.timeStamp - last > 60) { last = e.timeStamp; $('c').style.cursor = hit(e) ? 'pointer' : ''; } };
  addEventListener('resize', size); size(); requestAnimationFrame(frame);
  if (!still) setTimeout(() => { swing(DOORS.find(g => g.position.y > 1.4), 1); }, 900); // одна дверца открывается сама: подсказка
}
tab('all'); look2(); price(); document.fonts?.ready.then(mark);
