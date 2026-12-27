// Turns a spec into meshes: body, optional head, bendy limbs, face, props and scattered details.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { compilePart, mirrorPart, makeField, meshField, hitFront, gradient, v3 } from './sdf.js';
import { makeMaterial, resolveSurface, surfaceKey, clock } from './surfaces.js';

const V = (...a) => new THREE.Vector3(...a);
const rad = THREE.MathUtils.degToRad, clamp = THREE.MathUtils.clamp;
const attr = (g, n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), s));

export function dressGeometry(g, c) { // adds the attributes our shader expects to any three geometry
  const n = g.attributes.position.count;
  if (!g.attributes.color) { const k = new THREE.Color(c ?? '#fff'), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); attr(g, 'color', a, 3); }
  attr(g, 'aAo', new Float32Array(n).fill(1), 1); attr(g, 'aRest', g.attributes.position.array.slice(), 3); attr(g, 'aFur', new Float32Array(n).fill(1), 1);
  return g;
}

function furGeometry(g, layers) {
  const f = new THREE.InstancedBufferGeometry();
  f.index = g.index; for (const k in g.attributes) f.attributes[k] = g.attributes[k];
  f.setAttribute('aShell', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: layers }, (_, i) => (i + 1) / layers)), 1));
  f.instanceCount = layers; return f;
}

function skinned(g, mat, quality = 1) {
  const o = new THREE.Group(), m = new THREE.Mesh(g, mat.skin);
  m.castShadow = !mat.skin.transparent || mat.surface.kind === 'jelly'; m.receiveShadow = true; o.add(m);
  if (mat.skin.transparent) m.renderOrder = 2;
  if (mat.fur) { const f = new THREE.Mesh(furGeometry(g, Math.max(4, Math.round(mat.surface.shell.layers * quality))), mat.fur); f.receiveShadow = true; f.frustumCulled = false; o.add(f); }
  return o;
}

function hullMesh(p) { // folded paper: crisp facets, each a hair lighter or darker
  const pts = [], cols = [], nor = [], n = V(), c = new THREE.Color(...p.color);
  p.hull.faces.forEach((f, i) => {
    let e = f.edge; const vs = []; do { vs.push(e.head().point); e = e.next; } while (e !== f.edge);
    n.copy(f.normal).transformDirection(p.matrix); const k = 0.9 + 0.2 * ((Math.sin(i * 91.7 + n.x * 13) + 1) / 2);
    for (let j = 1; j < vs.length - 1; j++) for (const v of [vs[0], vs[j], vs[j + 1]]) { const q = v.clone().applyMatrix4(p.matrix); pts.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); cols.push(c.r * k, c.g * k, c.b * k); }
  });
  const g = new THREE.BufferGeometry(); attr(g, 'position', pts, 3); attr(g, 'normal', nor, 3); attr(g, 'color', cols, 3); return dressGeometry(g);
}

// Meshes a list of parts, one mesh per surface (and per joint).
// Parts that touch are meshed together. Ones that stand apart get their own grid, so a small star far from the rest stays sharp.
function islands(parts) {
  const solid = parts.filter((p) => !p.cut), home = solid.map((_, i) => i), root = (i) => (home[i] === i ? i : (home[i] = root(home[i]))), box = solid.map((p) => p.box.clone().expandByScalar(Math.min(p.blend, 0.1) / 2 + 0.006));
  for (let i = 0; i < solid.length; i++) for (let k = 0; k < i; k++) if (box[i].intersectsBox(box[k])) home[root(i)] = root(k);
  const sets = new Map(); solid.forEach((p, i) => { const r = root(i); if (!sets.has(r)) sets.set(r, new Set()); sets.get(r).add(p); }); if (sets.size < 2) return [parts];
  return [...sets.values()].map((set) => parts.filter((p) => p.cut || set.has(p)));
}

export function buildParts(list, { surface = 'vinyl', paint = [], trims = [], quality = 1, occluder, cells, jointOf } = {}) {
  const parts = list.flatMap((p) => (p.mirror ? [p.joint ? { ...p, mirror: 0, joint: p.joint + 'R' } : p, mirrorPart(p)] : [p]));
  const groups = new Map(), out = [], all = [];
  for (const p of parts) {
    const s = p.surface ?? surface, c = compilePart(p), key = `${p.joint ?? ''}|${surfaceKey(s)}|${c.hull ? out.length + groups.size : ''}|${p.separate ? groups.size : ''}`;
    c.key = key; all.push(c);
    if (!groups.has(key)) groups.set(key, { s, joint: p.joint, parts: [], paint: p.surface && !p.paint ? [] : paint });
    groups.get(key).parts.push(c);
  }
  const mats = new Map(), solid = all.filter((p) => !p.cut && resolveSurface(p.part.surface ?? surface).opacity === undefined);
  const occ = occluder ?? (solid.length ? makeField(solid).field : undefined);
  for (const G of groups.values()) {
    if (!G.parts.some((p) => !p.cut)) continue;
    const mk = surfaceKey(G.s) + (G.paint.length ? 'p' : ''), mat = mats.get(mk) ?? makeMaterial(G.s, G.paint); mats.set(mk, mat);
    let g;
    if (G.parts[0].hull) g = hullMesh(G.parts[0]);
    else if (G.parts.length === 1 && G.parts[0].part.shape === 'box' && !mat.fur) { // plain boxes stay perfectly crisp
      const q = G.parts[0], z = v3(q.part.size ?? 0.5); g = dressGeometry(new RoundedBoxGeometry(...z, 4, Math.min(q.part.round ?? 0.04, ...z.map((v) => v / 2.001))).applyMatrix4(q.matrix), new THREE.Color(...q.color));
    } else {
      const list = islands(G.parts).map((set) => {
        const b = new THREE.Box3(); set.forEach((p) => p.cut || b.union(p.box)); const sz = b.getSize(V()), big = Math.max(sz.x, sz.y, sz.z), small = Math.min(sz.x, sz.y, sz.z);
        const n = Math.round((cells ?? clamp(Math.round(Math.max(big * 44, Math.min(70, (big / small) * 9))), 18, 74)) * (0.6 + 0.4 * quality)), thin = (big / n) * 0.75;
        // a tip thinner than the mesh can follow would break into splinters, so it ends a little blunter
        return meshField(set.map((p) => (p.part.shape === 'path' && p.part.points.some((q) => q[3] < thin) ? { ...compilePart({ ...p.part, points: p.part.points.map((q) => [q[0], q[1], q[2], Math.max(q[3], thin)]) }), key: p.key } : p)), { cells: n, occluder: occ });
      });
      g = list.length > 1 ? mergeGeometries(list) : list[0];
      const P = g.attributes.position.array, fur = new Float32Array(P.length / 3).fill(1);
      if (mat.fur) for (const t of [...trims, ...(mat.surface.trim ?? []).flatMap((q) => (q.mirror ? [q, { ...q, at: [-q.at[0], ...q.at.slice(1)] }] : [q]))]) {
        const [sx, sy, szz] = v3(t.size), [ax, ay, az] = v3(t.at);
        for (let i = 0; i < fur.length; i++) { const d = Math.hypot((P[i * 3] - ax) / sx, (P[i * 3 + 1] - ay) / sy, (P[i * 3 + 2] - az) / szz); fur[i] *= THREE.MathUtils.lerp(t.length ?? 0.1, 1, THREE.MathUtils.smoothstep(d, 0.75, 1.6)); }
      }
      attr(g, 'aFur', fur, 1);
    }
    const o = skinned(g, mat, quality), J = G.joint && jointOf?.(G.joint);
    if (J) { o.position.copy(J.pivot).negate(); J.group.add(o); out.push(null); } else out.push(o);
  }
  // the solid core is what hands rest on: the main mass plus anything chunky that isn't jointed
  const chunky = (p) => { const s = p.box.getSize(V()); return !p.part.joint && Math.min(s.x, s.y, s.z) > 0.3; };
  const core = all.filter((p) => p.key === all[0].key || p.cut || chunky(p));
  return { objects: out.filter(Boolean), parts: all, field: makeField(all).field, core: makeField(core.length ? core : all).field, coreBox: core.reduce((b, p) => (p.cut ? b : b.union(p.box)), new THREE.Box3()), mats };
}

// ---------- limbs ----------
const RS = 14, SS = 18;
class Limb {
  constructor({ r0, r1, r2, color, tip, length, flat, seed }, mat, quality) {
    this.r = [r0, r1 ?? r0, r2 ?? r0]; this.flat = flat ?? 1; this.length = length;
    const n = (RS + 1) * (SS + 1), g = new THREE.BufferGeometry(), idx = [], col = [], rest = [], a = new THREE.Color(color), b = new THREE.Color(tip ?? color), c = new THREE.Color();
    for (let s = 0; s <= SS; s++) for (let i = 0; i <= RS; i++) {
      const t = s / SS, th = (i / RS) * 6.28318; c.copy(a).lerp(b, THREE.MathUtils.smoothstep(t, 0.45, 0.85)); col.push(c.r, c.g, c.b);
      const r = this.rad(t); rest.push(Math.sin(th) * r + seed, t * length, Math.cos(th) * r);
      if (s < SS && i < RS) { const o = s * (RS + 1) + i; idx.push(o, o + RS + 1, o + 1, o + 1, o + RS + 1, o + RS + 2); }
    }
    attr(g, 'position', new Float32Array(n * 3), 3); attr(g, 'normal', new Float32Array(n * 3), 3); attr(g, 'color', col, 3);
    // Around-the-tube patterns read the axis at x = 0, so rest coordinates drop the seed offset for them.
    if (['knit', 'scales', 'ridges', 'bark'].includes(mat.surface.kind)) for (let i = 0; i < n; i++) rest[i * 3] -= seed;
    attr(g, 'aRest', rest, 3); attr(g, 'aAo', new Float32Array(n).fill(1), 1); attr(g, 'aFur', new Float32Array(n).fill(0.7), 1);
    g.setIndex(idx); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    this.geo = g; this.object = skinned(g, mat, quality); this.object.traverse((o) => { o.frustumCulled = false; });
    this.end = V(); this.dir = V(0, -1, 0);
  }
  rad(t) { const [a, b, c] = this.r, cap = t < 0.17 ? Math.sqrt(1 - (1 - t / 0.17) ** 2) : 1; return cap * (t < 0.5 ? a + (b - a) * t * 2 : b + (c - b) * (t - 0.5) * 2); } // rounded shoulder
  // a: root, d: target, bend: elbow push. `solid` keeps the limb outside the body.
  update(a, target, bend, solid) {
    const L = this.length, d = target.clone(), gap = d.distanceTo(a), maxL = L * 1.12;
    if (gap > maxL) d.sub(a).multiplyScalar(maxL / gap).add(a);
    const slack = Math.sqrt(Math.max(0, L * L - Math.min(gap, L) ** 2)), e = bend.clone().normalize().multiplyScalar(slack * 0.62);
    const b = a.clone().lerp(d, 0.33).add(e), c = a.clone().lerp(d, 0.7).add(e), pts = [];
    const curve = new THREE.CubicBezierCurve3(a, b, c, d);
    for (let s = 0; s <= SS; s++) pts.push(curve.getPoint(s / SS));
    if (solid) for (let s = 4; s <= SS; s++) {
      const q = pts[s], r = this.rad(s / SS) * 0.92 * Math.min(1, (s - 3) / 4);
      for (let k = 0; k < 2; k++) { const v = solid(q.x, q.y, q.z); if (v < r) { const g = gradient(solid, q.x, q.y, q.z, 0.01); q.x += g[0] * (r - v); q.y += g[1] * (r - v); q.z += g[2] * (r - v); } }
    }
    for (let k = 0; k < 2; k++) for (let s = 1; s < SS; s++) pts[s].multiplyScalar(0.5).addScaledVector(pts[s - 1], 0.25).addScaledVector(pts[s + 1], 0.25);
    const P = this.geo.attributes.position, N = this.geo.attributes.normal, T = V(), U = V(0, 0, 1), W = V(), m = V();
    let o = 0;
    for (let s = 0; s <= SS; s++) {
      T.subVectors(pts[Math.min(SS, s + 1)], pts[Math.max(0, s - 1)]).normalize(); U.addScaledVector(T, -U.dot(T)).normalize(); W.crossVectors(T, U);
      const r = this.rad(s / SS);
      for (let i = 0; i <= RS; i++, o++) {
        const th = (i / RS) * 6.28318, cu = Math.cos(th) * this.flat, sw = Math.sin(th);
        m.set(0, 0, 0).addScaledVector(U, cu).addScaledVector(W, -sw);
        P.setXYZ(o, pts[s].x + m.x * r, pts[s].y + m.y * r, pts[s].z + m.z * r);
        m.set(0, 0, 0).addScaledVector(U, Math.cos(th) / this.flat).addScaledVector(W, -sw).normalize(); N.setXYZ(o, m.x, m.y, m.z);
      }
    }
    P.needsUpdate = N.needsUpdate = true; this.end.copy(pts[SS]); this.dir.copy(T);
  }
}

const hands = {
  mitten: (r, c, s) => [ { shape: 'ball', size: [r * 1.12, r * 1.15, r * 0.82], at: [0, r * 0.35, 0], color: c },
    ...[-1, 0, 1].map((i) => ({ shape: 'path', points: [[i * r * 0.55, r * 0.8, 0, r * 0.42], [i * r * 0.82, r * (i ? 1.65 : 1.85), 0, r * 0.38]], color: c, blend: r * 0.28 })),
    { shape: 'path', points: [[-s * r * 0.7, r * 0.2, r * 0.1, r * 0.42], [-s * r * 1.55, r * 0.75, r * 0.2, r * 0.36]], color: c, blend: r * 0.35 } ],
  paw: (r, c, s, pad) => [ { shape: 'ball', size: [r * 1.2, r * 1.2, r * 0.95], at: [0, r * 0.35, 0], color: c },
    ...[-1, 0, 1].map((i) => ({ shape: 'ball', size: r * 0.5, at: [i * r * 0.68, r * (i ? 1.15 : 1.35), r * 0.1], color: c, blend: r * 0.3 })),
    ...(pad ? [{ shape: 'ball', size: [r * 0.55, r * 0.45, r * 0.2], at: [0, r * 0.3, r * 0.85], color: pad, surface: 'silicone' }] : []) ],
  claw: (r, c, s, pad) => [ { shape: 'ball', size: [r * 1.1, r * 1.1, r * 0.9], at: [0, r * 0.3, 0], color: c },
    ...[-1, 0, 1].map((i) => ({ shape: 'path', points: [[i * r * 0.6, r * 1.0, r * 0.1, r * 0.36], [i * r * 0.85, r * 1.75, r * 0.25, r * 0.06]], blend: 0.002, color: pad ?? '#efe6d2', surface: 'gloss' })) ],
  grip: (r, c) => [ { shape: 'cylinder', size: [r * 0.8, r * 0.7], color: c, round: r * 0.2 },
    ...[-1, 1].map((i) => ({ shape: 'path', points: [[i * r * 0.5, r * 0.4, 0, r * 0.32], [i * r * 1.15, r * 1.1, 0, r * 0.3], [i * r * 0.6, r * 1.9, 0, r * 0.26]], color: c, blend: r * 0.1 })) ],
  nub: (r, c) => [{ shape: 'ball', size: r * 1.15, color: c }],
};
const feet = {
  shoe: (r, c) => [ { shape: 'ball', size: [r * 1.25, r * 0.85, r * 1.75], at: [0, -r * 0.2, r * 0.75], color: c }, { shape: 'ball', size: r * 1.05, at: [0, r * 0.25, 0], color: c, blend: r * 0.6 } ],
  paw: (r, c) => [ { shape: 'ball', size: [r * 1.4, r * 0.95, r * 1.6], at: [0, -r * 0.1, r * 0.6], color: c },
    ...[-1, 0, 1].map((i) => ({ shape: 'ball', size: r * 0.55, at: [i * r * 0.75, -r * 0.2, r * (i ? 1.8 : 2.05)], color: c, blend: r * 0.35 })) ],
  claw: (r, c, pad) => [ ...feet.paw(r, c), ...[-1, 0, 1].map((i) => ({ shape: 'path', points: [[i * r * 0.78, -r * 0.2, r * (i ? 2.1 : 2.4), r * 0.24], [i * r * 0.82, -r * 0.4, r * (i ? 2.6 : 2.9), r * 0.05]], blend: 0.002, color: pad ?? '#efe6d2', surface: 'gloss' })) ],
  web: (r, c) => [ { shape: 'polygon', outline: [[-0.35, -1], [-1, 0.75], [-0.5, 0.6], [0, 1], [0.5, 0.6], [1, 0.75], [0.35, -1]], size: [r * 3.6, r * 4, r * 0.9], rot: [90, 180, 0], at: [0, -r * 0.4, r * 1.1], color: c } ],
  nub: (r, c) => [{ shape: 'ball', size: [r * 1.2, r, r * 1.2], color: c }],
};
export const HANDS = [...Object.keys(hands), 'none'], FEET = [...Object.keys(feet), 'none'];

// ---------- face ----------
class Face {
  constructor(f, field, furLen, skin) {
    this.f = f; this.field = field; this.off = furLen * 0.35; this.group = new THREE.Group(); this.eyes = []; this.key = '';
    const [fx, fy] = f.at ?? [0, 0], e = { style: 'bead', size: 0.06, gap: 0.3, color: '#1a1310', ...(f.eyes ?? {}) };
    this.e = e; const [ew, eh] = Array.isArray(e.size) ? e.size : [e.size, e.size * 1.35];
    const glow = e.style === 'glow' || e.style === 'led', line = e.line ?? (e.style === 'big' ? '#1a1310' : e.color);
    const ink = glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(e.color).multiplyScalar(1.15) }) : new THREE.MeshPhysicalMaterial({ color: e.color, roughness: 0.12, clearcoat: 1 });
    const inkLine = glow ? ink : new THREE.MeshStandardMaterial({ color: line, roughness: 0.6 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.ink = inkLine;
    for (const s of [-1, 1]) {
      const x = fx + s * e.gap / 2, y = fy + (e.y ?? 0), z = (hitFront(field, x, y) ?? 0.4), n = gradient(field, x, y, z, 0.05);
      const g = new THREE.Group(); g.position.set(x, y, z).addScaledVector(V(...n), this.off); g.quaternion.setFromUnitVectors(V(0, 0, 1), V(n[0] * 0.75, n[1] * 0.5, Math.max(n[2], 0.35)).normalize());
      const ball = new THREE.Group(), eye = { s, g, ball };
      if (e.style === 'big') {
        const d = Math.min(ew, eh) * 0.62; ball.scale.set(ew, eh, d); g.position.addScaledVector(V(...n), -d * 0.25);
        const M = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1, ...o });
        const cap = (r, a, m) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 12, 0, 6.2832, 0, a), m); q.geometry.rotateX(Math.PI / 2); return q; };
        ball.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), M(e.white ?? '#fbf8f2')));
        const iris = new THREE.Group(), k = e.iris ?? 0.82, ig = cap(1.012, k, M('#ffffff', { vertexColors: true }));
        const c1 = new THREE.Color(e.color), P = ig.geometry.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getY(i)) / Math.sin(k), t = (P.getY(i) / Math.sin(k)) * -0.35 + 0.8, v = r > 0.9 ? 0.28 : t; C.push(c1.r * v, c1.g * v, c1.b * v); }
        attr(ig.geometry, 'color', C, 3); iris.add(ig, cap(1.02, k * (e.pupil ?? 0.55), M('#0b0908')));
        const gl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), white); gl.position.set(-0.28, 0.36, 0.93); gl.scale.z = 0.3; const g2 = gl.clone(); g2.scale.multiplyScalar(0.5); g2.position.set(0.24, -0.26, 0.97);
        ball.add(iris, gl, g2); eye.iris = iris;
        const lid = new THREE.Group(), lm = skin(e.lid), dome = new THREE.Mesh(dressGeometry(new THREE.SphereGeometry(1.1, 28, 12, 0, 6.2832, 0, Math.PI / 2), e.lid), lm); dome.receiveShadow = true;
        const lash = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.075, 8, 32), inkLine); lash.rotation.x = Math.PI / 2; lid.add(dome, lash); ball.add(lid); eye.lid = lid;
        const rim = new THREE.Mesh(new THREE.SphereGeometry(1.09, 28, 16), new THREE.MeshStandardMaterial({ color: line, roughness: 0.8 })); rim.scale.set(1.02, 1.02, 0.55); ball.add(rim);
      } else {
        const d = Math.min(ew, eh) * (glow ? 0.25 : 0.6);
        const m = new THREE.Mesh(e.style === 'led' ? new RoundedBoxGeometry(2, 2, 2, 4, 0.7) : new THREE.SphereGeometry(1, 24, 18), ink); m.scale.set(ew, eh, d); ball.add(m);
        if (!glow) { const a = new THREE.Mesh(new THREE.SphereGeometry(ew * 0.28, 10, 8), white); a.position.set(-ew * 0.3, eh * 0.38, d * 0.82); a.scale.z = 0.4; const b = a.clone(); b.scale.multiplyScalar(0.5); b.position.set(ew * 0.3, -eh * 0.3, d * 0.86); ball.add(a, b); eye.glints = [a, b]; }
      }
      const arc = (sg) => { const w = ew * (e.style === 'big' ? 1 : 1.35), h = Math.max(eh * 0.55, w * 0.55) * sg; return new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-w, -h * 0.5, 0), V(0, h * 1.3, w * 0.35), V(w, -h * 0.5, 0)), 14, (f.line ?? ew * 0.2), 8), inkLine); };
      eye.happy = arc(1); eye.shut = arc(-1);
      const by = eh * (e.style === 'big' ? 1.55 : 1.9), bw = Math.max(ew * 1.05, 0.05); eye.brow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(-bw, 0, 0), V(0, bw * 0.35, bw * 0.3), V(bw, 0, 0)), 10, Math.max(f.line ?? ew * 0.2, 0.012), 8), f.brow ? new THREE.MeshStandardMaterial({ color: f.brow, roughness: 0.9 }) : inkLine); eye.by = by; eye.brow.position.y = by;
      g.add(ball, eye.happy, eye.shut, eye.brow); this.group.add(g); this.eyes.push(eye);
    }
    // mouth: a line that opens into a filled shape, always glued to the surface
    const m = { width: 0.09, y: -0.12, ...(f.mouth ?? {}) }; this.m = m; this.mx = fx + (m.x ?? 0); this.my = fy + m.y;
    this.mz = f.mouth === false ? 0 : hitFront(field, this.mx, this.my) ?? 0.4;
    if (f.mouth !== false) {
      const mc = m.color ?? (glow ? e.color : '#4a1f1a'), mm = glow ? new THREE.MeshBasicMaterial({ color: new THREE.Color(mc).multiplyScalar(1.15) }) : new THREE.MeshStandardMaterial({ color: mc, roughness: 0.6 });
      this.line = new THREE.Mesh(new THREE.BufferGeometry(), mm);
      this.fill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: 2 }));
      this.inside = [new THREE.Color(m.inside ?? '#5c1420'), new THREE.Color(m.tongue ?? '#f0707e')]; this.group.add(this.line, this.fill);
    }
  }
  at(x, y) { let z = this.mz + 0.12; for (let i = 0; i < 14; i++) { const d = this.field(x, y, z); if (d < 0.002) break; z -= d * 0.8; if (z < this.mz - 0.3) break; } return z + this.off + 0.004; }
  update(p) {
    for (const y of this.eyes) {
      const wink = y.s > 0 ? p.wink : 0, open = Math.max(0, p.open * (1 - wink) * (1 - p.blink)), arc = p.open < 0.3 ? 1 : 0, hap = Math.max(p.happy, wink) * (open < 0.35 ? 1 : 0), shut = p.shut * (open < 0.35 ? 1 : 0);
      const line = (o, k) => { o.visible = k > 0.05; o.scale.set(0.6 + 0.4 * k, k, 1); };
      if (y.lid) {
        const full = hap > 0.5 || shut > 0.5, gazeLid = p.open > 0.4 ? Math.max(0, -p.gy) * 0.14 : 0; y.lid.rotation.x = THREE.MathUtils.lerp(1.5, -0.8, clamp(open, 0, 1.15)) + gazeLid; y.iris.rotation.set(-p.gy * 0.32, p.gx * 0.38, 0); y.ball.visible = !full; line(y.happy, hap); line(y.shut, shut);
      } else {
        y.ball.visible = open > 0.06 || !arc; y.ball.scale.set(1 + (1 - Math.min(open, 1)) * 0.12, Math.max(open, 0.08), 1); const w = (this.e.gap ?? 0.3) * 0.065; y.ball.position.set(p.gx * w, p.gy * w, 0);
        line(y.happy, hap); line(y.shut, shut);
      }
      const b = Math.abs(p.brow); y.brow.visible = b > 0.08 || !!this.f.brow; y.brow.rotation.z = -y.s * p.brow * 0.42; y.brow.position.set(0, y.by + Math.max(0, p.gy) * 0.015, 0);
    }
    if (!this.line) return;
    const key = [p.mw, p.mc, p.mo, p.mv, p.mk].map((v) => v.toFixed(2)).join(); if (key === this.key) return; this.key = key;
    const w = this.m.width * Math.max(p.mw, 0.1), r = this.m.line ?? this.f.line ?? this.m.width * 0.13, n = 16, top = [], cx = this.mx, cy = this.my;
    const lift = (u) => p.mc * w * 0.62 * (u * u - 0.55) + p.mv * w * 0.2 * Math.sin(u * 8) + p.mk * w * 0.35 * u;
    const drop = (u) => p.mo * this.m.width * 1.05 * Math.sqrt(Math.max(0, 1 - u * u));
    for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1; top.push([cx + u * w, cy + lift(u) + p.mo * this.m.width * 0.25, u]); }
    const pts = top.map(([x, y]) => V(x, y, this.at(x, y))), openish = p.mo > 0.08;
    if (openish) for (let i = n - 1; i > 0; i--) { const [x, y, u] = top[i], yy = y - drop(u); pts.push(V(x, yy, this.at(x, yy))); }
    this.line.geometry.dispose(); this.line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, openish), openish ? 48 : 26, r, 8, openish);
    this.fill.visible = openish;
    if (openish) {
      const P = [], C = [], I = [], R = 6, N = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= R; j++) { const [x, y, u] = top[i], yy = y - drop(u) * (j / R); P.push(x, yy, this.at(x, yy) - 0.001); N.push(0, 0, 1); const tg = j / R > 0.55 + 0.25 * u * u && Math.abs(u) < 0.72, c = this.inside[tg ? 1 : 0]; C.push(c.r, c.g, c.b); if (i < n && j < R) { const o = i * (R + 1) + j; I.push(o, o + 1, o + R + 1, o + 1, o + R + 2, o + R + 1); } }
      const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'normal', N, 3); attr(g, 'color', C, 3); g.setIndex(I); this.fill.geometry.dispose(); this.fill.geometry = g;
    }
  }
}

// ---------- scattered details: sprinkles, spines, pearls ----------
function scatter(list, field, bounds) {
  const out = [];
  for (const s of list) {
    let q = (s.seed ?? 7) * 9973 + 17; const rnd = () => ((q = (q * 16807) % 2147483647) - 1) / 2147483646;
    const [a, b = a, c = a] = Array.isArray(s.size) ? s.size : [s.size ?? 0.02];
    const g = s.shape === 'spike' ? new THREE.ConeGeometry(a, b, 6).translate(0, b / 2, 0) : s.shape === 'capsule' ? new THREE.CapsuleGeometry(a, b, 4, 8).rotateZ(Math.PI / 2) : s.shape === 'crystal' ? new THREE.OctahedronGeometry(a).scale(0.6, b / a, 0.6) : new THREE.SphereGeometry(a, 12, 10).scale(1, b / a, c / a);
    dressGeometry(g, '#ffffff'); const mat = makeMaterial(s.surface ?? 'gloss').skin, cols = [].concat(s.color ?? '#ffffff').map((v) => new THREE.Color(v));
    const m = new THREE.InstancedMesh(g, mat, s.count ?? 40), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), placed = [];
    const at = v3(s.at), size = s.within ? v3(s.within) : [9, 9, 9]; let n = 0;
    for (let tries = 0; n < (s.count ?? 40) && tries < 6000; tries++) {
      const z = rnd() * 2 - 1, th = rnd() * 6.2832, rr = Math.sqrt(1 - z * z), d = [rr * Math.cos(th), z, rr * Math.sin(th)], o = s.from ?? bounds.getCenter(V()).toArray(); let t = 3;
      for (let i = 0; i < 40; i++) { const v = field(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (v < 0.002) break; t -= v * 0.8; if (t < 0) break; }
      if (t <= 0) continue; const p = [0, 1, 2].map((i) => o[i] + d[i] * t);
      if (Math.hypot(...p.map((v, i) => (v - at[i]) / size[i])) > 1) continue;
      if ((s.avoid ?? []).some((e) => Math.hypot(...p.map((v, i) => (v - e.at[i]) / v3(e.size)[i])) < 1)) continue;
      if (placed.some((e) => Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]) < (s.spacing ?? a * 2.6))) continue;
      placed.push(p); const N = gradient(field, ...p, 0.01); Q.setFromUnitVectors(V(0, 1, 0), V(...N)); T.setFromAxisAngle(V(0, 1, 0), rnd() * 6.28); const k = 0.75 + rnd() * 0.5;
      M.compose(V(...p), Q.multiply(T), V(k, k, k)); m.setMatrixAt(n, M); m.setColorAt(n, cols[Math.floor(rnd() * cols.length)]); n++;
    }
    m.count = n; m.castShadow = m.receiveShadow = true; out.push(m);
  }
  return out;
}

export { V, rad, clamp, Limb, Face, hands, feet, scatter, skinned, clock };
