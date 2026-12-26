// Signed distance shapes. A character is a list of soft shapes that melt together.
// Every part in a spec becomes { d(x,y,z), color, blend, cut, box } in body space.
import * as THREE from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';

const { hypot, max, min, abs, sqrt, cos, sin, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const v3 = (v, d = 0) => (Array.isArray(v) ? [v[0] ?? d, v[1] ?? d, v[2] ?? d] : v == null ? [d, d, d] : [v, v, v]);

const polygons = {
  star: ({ points = 5, inner = 0.5 }) => ring(points * 2, (i) => (i % 2 ? inner : 1)),
  gear: ({ points = 8, inner = 0.76 }) => ring(points * 4, (i) => (i % 4 < 2 ? 1 : inner), 0.5),
  heart: () => Array.from({ length: 36 }, (_, i) => {
    const t = (i / 36) * 2 * PI;
    return [(16 * sin(t) ** 3) / 17, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t) + 2.5) / 17];
  }),
  leaf: () => Array.from({ length: 28 }, (_, i) => {
    const t = i / 28, up = t < 0.5, k = up ? t * 2 : 2 - t * 2;
    return [(up ? 1 : -1) * 0.46 * sin(PI * k ** 0.8) * (1 - 0.25 * k), 2 * k - 1];
  }),
  moon: () => [
    ...Array.from({ length: 22 }, (_, i) => { const a = PI / 2 + 0.25 + (i / 21) * (PI - 0.5) * 1.18 - 0.2; return [cos(a), sin(a)]; }),
    ...Array.from({ length: 18 }, (_, i) => { const a = -PI / 2 - 0.55 - (i / 17) * (PI - 1.1); return [0.42 + 0.86 * cos(a), 0.86 * sin(a)]; }),
  ],
  bolt: () => [[0.1, 1], [-0.55, -0.12], [-0.08, -0.12], [-0.25, -1], [0.55, 0.2], [0.06, 0.2], [0.42, 1]],
};
function ring(n, r, off = 0) {
  return Array.from({ length: n }, (_, i) => { const a = PI / 2 + ((i + off) / n) * 2 * PI; return [cos(a) * r(i), sin(a) * r(i)]; });
}

function polyDist(P, x, y) {
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1];
    const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9), 0, 1);
    const bx = wx - ex * t, by = wy - ey * t;
    d = min(d, bx * bx + by * by);
    const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * sqrt(d);
}

// Round cone between two spheres: the building block for paths, limbs, horns and tails.
function roundCone(a, b) {
  const [ax, ay, az, r1] = a, [bx, by, bz, r2] = b;
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz || 1e-9;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  if (a2 <= 0) { const [cx, cy, cz, r] = r1 > r2 ? a : b; return (x, y, z) => hypot(x - cx, y - cy, z - cz) - r; }
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, q = px * bax + py * bay + pz * baz, zz = q - l2;
    const xx = px * l2 - bax * q, xy = py * l2 - bay * q, xz = pz * l2 - baz * q, x2 = xx * xx + xy * xy + xz * xz;
    const y2 = q * q * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(q) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
    return (sqrt(x2 * a2 * il2) + q * rr) * il2 - r1;
  };
}

export function smoothPath(points, n = 5) {
  if (points.length < 3) return points;
  const P = (i) => points[clamp(i, 0, points.length - 1)], out = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let s = 0; s < n; s++) {
      const t = s / n, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      out.push([0, 1, 2, 3].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)).map((v, k) => (k === 3 ? max(v, 0.004) : v)));
    }
  return [...out, points.at(-1)];
}

// Returns { f, half } where half is the local bounding half-extent.
const shapes = {
  ball(p) {
    const [a, b, c] = v3(p.size ?? 0.5);
    if (a === b && b === c) return { f: (x, y, z) => hypot(x, y, z) - a, half: [a, a, a] };
    const m = min(a, b, c);
    return {
      f(x, y, z) {
        const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
        return k1 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1;
      }, half: [a, b, c],
    };
  },
  egg(p) { // ball that narrows towards the top by `taper` (0..0.6), or the bottom when negative
    const [a, b, c] = v3(p.size ?? 0.5), t = p.taper ?? 0.25, base = shapes.ball({ size: [a, b, c] }).f, w = 1 + abs(t);
    return { f(x, y, z) { const k = 1 - t * clamp(y / b, -1.2, 1.2); return base(x / k, y, z / k) * min(1, k) * 0.85; }, half: [a * w, b, c * w] };
  },
  box(p) {
    const s = v3(p.size ?? 0.5), r = min(p.round ?? 0.04, s[0] / 2, s[1] / 2, s[2] / 2), [a, b, c] = s.map((v) => v / 2 - r);
    return {
      f(x, y, z) {
        const qx = abs(x) - a, qy = abs(y) - b, qz = abs(z) - c;
        return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
      }, half: s.map((v) => v / 2),
    };
  },
  cylinder(p) { // size [bottom radius, height, top radius]
    const [r1, h0, r2 = r1] = Array.isArray(p.size) ? p.size : [0.3, 0.6], rd = min(p.round ?? 0.03, h0 / 2.01, max(r1, 0.01) * 0.99);
    const h = h0 / 2 - rd, a = max(r1 - rd, 0.001), b = max(r2 - rd, 0.001), k2x = b - a, k2y = 2 * h, kk = k2x * k2x + k2y * k2y;
    return {
      f(x, y, z) {
        const q = hypot(x, z), cax = q - min(q, y < 0 ? a : b), cay = abs(y) - h;
        const t = clamp(((b - q) * k2x + (h - y) * k2y) / kk, 0, 1), cbx = q - b + k2x * t, cby = y - h + k2y * t;
        return (cbx < 0 && cay < 0 ? -1 : 1) * sqrt(min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - rd;
      }, half: [max(r1, r2), h0 / 2, max(r1, r2)],
    };
  },
  torus(p) { // size [ring radius, tube radius], lies flat; rotate x by 90 to face the viewer
    const [R, r] = Array.isArray(p.size) ? p.size : [0.4, 0.1];
    return { f: (x, y, z) => hypot(hypot(x, z) - R, y) - r, half: [R + r, r, R + r] };
  },
  path(p) { // points [x, y, z, radius]
    const pts = smoothPath(p.points, p.smooth === false ? 1 : 5), segs = pts.slice(1).map((q, i) => roundCone(pts[i], q));
    const lo = [0, 1, 2].map((k) => min(...pts.map((q) => q[k] - q[3]))), hi = [0, 1, 2].map((k) => max(...pts.map((q) => q[k] + q[3])));
    return { f(x, y, z) { let d = 1e9; for (const s of segs) { const v = s(x, y, z); if (v < d) d = v; } return d; }, lo, hi };
  },
  polygon(p) { // flat outline with thickness. size [width, height, depth], puff rounds the edge
    const [w, h, dp] = v3(p.size ?? [0.5, 0.5, 0.1]), src = p.outline ?? polygons[p.shape]?.(p) ?? polygons.star(p);
    const P = src.map(([x, y]) => [(x * w) / 2, (y * h) / 2]), r = min(p.round ?? dp * 0.45, dp / 2 - 0.001);
    return {
      f(x, y, z) {
        const a = polyDist(P, x, y) + r, b = abs(z) - dp / 2 + r;
        return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r;
      }, half: [w / 2, h / 2, dp / 2],
    };
  },
  hull(p) { // folded solid from corner points
    const hull = new ConvexHull().setFromPoints(p.points.map((q) => new THREE.Vector3(...q)));
    const pl = hull.faces.map((f) => [f.normal.x, f.normal.y, f.normal.z, f.constant]);
    const lo = [0, 1, 2].map((k) => min(...p.points.map((q) => q[k]))), hi = [0, 1, 2].map((k) => max(...p.points.map((q) => q[k])));
    return { f(x, y, z) { let d = -1e9; for (const q of pl) d = max(d, q[0] * x + q[1] * y + q[2] * z - q[3]); return d; }, lo, hi, hull };
  },
};
for (const k of Object.keys(polygons)) shapes[k] = shapes.polygon;
export const SHAPES = Object.keys(shapes);

export function compilePart(part) {
  const s = shapes[part.shape](part);
  const at = v3(part.at), r = v3(part.rot).map(THREE.MathUtils.degToRad);
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(...at);
  const e = m.clone().invert().elements, f = s.f, rotated = r.some(Boolean), [ax, ay, az] = at;
  const d = rotated
    ? (x, y, z) => f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14])
    : (x, y, z) => f(x - ax, y - ay, z - az);
  const lo = s.lo ?? s.half.map((v) => -v), hi = s.hi ?? s.half, box = new THREE.Box3();
  for (let i = 0; i < 8; i++) box.expandByPoint(new THREE.Vector3(i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]).applyMatrix4(m));
  const c = new THREE.Color(part.color ?? '#ffffff');
  return { d, color: [c.r, c.g, c.b], blend: part.blend ?? 0.08, cut: !!part.cut, box, matrix: m, hull: s.hull, part };
}

export function mirrorPart(p) {
  const q = structuredClone(p); delete q.mirror;
  if (q.at) q.at[0] *= -1;
  if (q.rot) { q.rot = v3(q.rot); q.rot[1] *= -1; q.rot[2] *= -1; }
  if (q.points) q.points = q.points.map(([x, ...r]) => [-x, ...r]);
  if (q.outline) q.outline = q.outline.map(([x, y]) => [-x, y]).reverse();
  if (q.pivot) q.pivot[0] *= -1;
  if (q.joint) q.joint += 'L';
  return q;
}

// Union of compiled parts. field(x,y,z) is distance; shade(x,y,z,out) also mixes colour.
export function makeField(parts) {
  const field = (x, y, z) => {
    let d = 1e9;
    for (const p of parts) {
      const b = p.d(x, y, z), k = p.blend;
      if (p.cut) { const h = k > 0 ? clamp(0.5 - (0.5 * (d + b)) / k, 0, 1) : d > -b ? 0 : 1; d = d * (1 - h) - b * h + k * h * (1 - h); continue; }
      if (d - b > k || d > 1e8) { if (b < d) d = b; } else if (b - d < k) { const h = 0.5 + (0.5 * (b - d)) / (k || 1e-6); d = b * (1 - h) + d * h - k * h * (1 - h); }
    }
    return d;
  };
  const shade = (x, y, z, out) => {
    let d = 1e9;
    for (const p of parts) {
      const b = p.d(x, y, z), k = p.blend || 1e-4;
      if (p.cut) { if (-b > d - k * 0.4) { d = max(d, -b); if (p.part.color) { out[0] = p.color[0]; out[1] = p.color[1]; out[2] = p.color[2]; } } continue; }
      const t = d > 1e8 ? 1 : clamp(0.5 + (d - b) / (k * (p.part.bleed ?? 0.6)), 0, 1);
      out[0] += (p.color[0] - out[0]) * t; out[1] += (p.color[1] - out[1]) * t; out[2] += (p.color[2] - out[2]) * t;
      if (d > 1e8) d = b; else { const h = clamp(0.5 + (0.5 * (b - d)) / k, 0, 1); d = b * (1 - h) + d * h - k * h * (1 - h); }
    }
    return out;
  };
  return { field, shade };
}

export function gradient(f, x, y, z, e = 0.004) {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, c) || 1;
  return [a / l, b / l, c / l];
}

// Naive surface nets, skipping blocks far from the surface, then snapped onto the true surface.
export function meshField(parts, { cells = 56, occluder } = {}) {
  const { field, shade } = makeField(parts), box = new THREE.Box3();
  let pad = 0;
  for (const p of parts) if (!p.cut) { box.union(p.box); pad = max(pad, p.blend * 0.3); }
  const size = box.getSize(new THREE.Vector3()), h = (max(size.x, size.y, size.z) + 2 * pad) / cells;
  box.expandByScalar(pad + h * 2);
  box.getSize(size);
  const n = [size.x, size.y, size.z].map((v) => Math.ceil(v / h) + 1), [nx, ny, nz] = n, { x: ox, y: oy, z: oz } = box.min;
  const V = new Float32Array(nx * ny * nz), B = 4, reach = h * B * 0.87 * 1.5 + h, sy = nx, sz = nx * ny;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = field(ox + (i + 1.5) * h, oy + (j + 1.5) * h, oz + (k + 1.5) * h), far = abs(c) > reach;
    for (let kk = k; kk < min(k + B, nz); kk++) for (let jj = j; jj < min(j + B, ny); jj++) for (let ii = i; ii < min(i + B, nx); ii++)
      V[ii + jj * sy + kk * sz] = far ? c : field(ox + ii * h, oy + jj * h, oz + kk * h);
  }
  const id = new Int32Array(V.length).fill(-1), pos = [], idx = [];
  const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz; let mask = 0;
    for (let c = 0; c < 8; c++) if (V[o + corner[c]] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of edges) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const va = V[o + corner[a]], vb = V[o + corner[b]], t = va / (va - vb);
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    id[o] = pos.length / 3; pos.push(ox + (i + x / m) * h, oy + (j + y / m) * h, oz + (k + z / m) * h);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, s = V[o] < 0;
    for (const [st, u, w] of [[1, sy, sz], [sy, sz, 1], [sz, 1, sy]]) {
      if (s === V[o + st] < 0) continue;
      const a = id[o], b = id[o - u], c = id[o - u - w], d = id[o - w];
      if (a < 0 || b < 0 || c < 0 || d < 0) continue;
      s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
    }
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), ao = new Float32Array(N), P = new Float32Array(pos), c = [1, 1, 1];
  const occ = occluder ?? field;
  for (let i = 0; i < N; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g;
    for (let s = 0; s < 2; s++) { g = gradient(field, x, y, z, h * 0.2); const d = clamp(field(x, y, z), -h, h); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    g = gradient(field, x, y, z, h * 0.35);
    P.set([x, y, z], i * 3); nor.set(g, i * 3);
    c[0] = c[1] = c[2] = 1; shade(x, y, z, c); col.set(c, i * 3);
    let o = 0, w = 0.5;
    for (const t of [0.05, 0.12, 0.22, 0.36]) { o += w * max(0, t - occ(x + g[0] * t, y + g[1] * t, z + g[2] * t)) / t; w *= 0.62; }
    ao[i] = clamp(1 - o * 0.85, 0.15, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1));
  g.setAttribute('aRest', new THREE.BufferAttribute(P.slice(), 3));
  g.setIndex(idx);
  return g;
}

// First surface hit from the viewer's side, used to glue faces and hands to any body.
export function hitFront(field, x, y, from = 3) {
  let z = from;
  for (let i = 0; i < 60; i++) { const d = field(x, y, z); if (d < 0.002) return z; z -= max(d * 0.8, 0.002); if (z < -from) break; }
  return null;
}
