// Checks a spec before it is drawn. Messages are written for the model that has to fix them.
import { SHAPES } from './sdf.js'; import { SURFACES, PAINTS } from './surfaces.js'; import { PROPS } from './props.js'; import { findItem } from './items.js'; import { HANDS, FEET } from './rig.js';
import { STATES, ANCHORS, LEGS, MOTIONS, EYE_NAMES, MOUTH_NAMES } from './states.js';

const LIMITS = { parts: 160, points: 64, scatter: 400, paint: 12, states: 64, props: 64 };
const MOUNTS = ['left', 'right', 'ears', 'top', 'face', 'front', 'lap', 'ground', 'back', 'pillow', 'float', 'dream'];
export function validate(spec) {
  const errors = [], bad = (path, message) => errors.length < 40 && errors.push({ path, message });
  const num = (v, p, lo = -10, hi = 10) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? true : (bad(p, `must be a number from ${lo} to ${hi}, got ${JSON.stringify(v)}`), false);
  const vec = (v, p, n, lo, hi) => Array.isArray(v) && n.includes(v.length) ? v.every((x, i) => num(x, `${p}[${i}]`, lo, hi)) : bad(p, `must be a list of ${n.join(' or ')} numbers`);
  const one = (v, list, p) => list.includes(v) || bad(p, `"${v}" is not available. Use one of: ${list.join(', ')}`);
  const obj = (v, p) => (v && typeof v === 'object' && !Array.isArray(v) ? true : (bad(p, 'must be an object'), false));
  const list = (v, p, max) => (!Array.isArray(v) ? (bad(p, 'must be a list'), false) : v.length > max ? (bad(p, `has ${v.length} items, the limit is ${max}`), false) : true);
  const color = (v, p) => (typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) || bad(p, `must be a hex colour such as "#ff8a5c", got ${JSON.stringify(v)}`);
  const surface = (v, p) => { const t = typeof v === 'string' ? v : v?.type; one(t, Object.keys(SURFACES), p); if (v?.fur) { if (v.fur.length !== undefined) num(v.fur.length, p + '.fur.length', 0, 0.4); if (v.fur.layers !== undefined) num(v.fur.layers, p + '.fur.layers', 1, 60); } };
  const part = (q, p) => {
    if (!obj(q, p)) return; one(q.shape, SHAPES, p + '.shape'); if (q.at) vec(q.at, p + '.at', [2, 3], -4, 4); if (q.rot) vec(q.rot, p + '.rot', [3], -720, 720); if (q.color) color(q.color, p + '.color'); if (q.surface) surface(q.surface, p + '.surface');
    for (const k of ['blend', 'round', 'taper', 'inner', 'bleed']) if (q[k] !== undefined) num(q[k], `${p}.${k}`, k === 'taper' ? -0.7 : 0, 2);
    if (q.size !== undefined) (Array.isArray(q.size) ? q.size : [q.size]).forEach((v, i) => num(v, `${p}.size[${i}]`, 0.001, 4)); else if (!['path', 'hull'].includes(q.shape)) bad(p + '.size', 'is missing');
    if (q.shape === 'path' && list(q.points, p + '.points', LIMITS.points)) { if (q.points.length < 2) bad(p + '.points', 'needs at least 2 points'); q.points.forEach((v, i) => vec(v, `${p}.points[${i}]`, [4], -4, 4)); }
    if (q.shape === 'hull' && list(q.points, p + '.points', LIMITS.points)) { if (q.points.length < 4) bad(p + '.points', 'needs at least 4 points that are not all on one plane'); q.points.forEach((v, i) => vec(v, `${p}.points[${i}]`, [3], -4, 4)); }
    if (q.shape === 'polygon' && !q.outline) bad(p + '.outline', 'is missing'); if (q.outline && list(q.outline, p + '.outline', LIMITS.points)) q.outline.forEach((v, i) => vec(v, `${p}.outline[${i}]`, [2], -2, 2));
    if (q.points && q.shape !== 'path' && q.shape !== 'hull' && typeof q.points !== 'number') bad(p + '.points', 'must be a number for this shape');
    if (typeof q.points === 'number') num(q.points, p + '.points', 3, 24);
  };
  const parts = (v, p) => { if (list(v, p, LIMITS.parts)) { if (!v.length) bad(p, 'needs at least one part'); v.forEach((q, i) => part(q, `${p}[${i}]`)); if (v[0]?.cut) bad(p + '[0]', 'the first part cannot be a cut'); } };
  const limb = (v, p, kinds, end) => { if (!v || !obj(v, p)) return; vec(v.at, p + '.at', [3], -3, 3); if (v.length !== undefined) num(v.length, p + '.length', 0.02, 3); if (v.r !== undefined) [].concat(v.r).forEach((r, i) => num(r, `${p}.r[${i}]`, 0.005, 1)); if (v[end]) one(v[end], kinds, `${p}.${end}`); if (v.surface) surface(v.surface, p + '.surface'); if (v.endSurface) surface(v.endSurface, p + '.endSurface'); for (const k of ['color', 'tip', 'endColor', 'pad']) if (v[k]) color(v[k], `${p}.${k}`); };
  const prop = (v, p) => { if (!obj(v, p)) return; parts(v.parts, p + '.parts'); if (v.on) one(v.on, MOUNTS, p + '.on'); if (v.surface) surface(v.surface, p + '.surface'); for (const [k, m] of [['at', 4], ['rot', 720]]) if (v[k] !== undefined) vec(v[k], `${p}.${k}`, [3], -m, m); if (v.scale !== undefined) num(v.scale, p + '.scale', 0.05, 5); };
  if (!obj(spec, 'spec')) return { ok: false, errors };
  if (typeof spec.name !== 'string' || !spec.name.trim()) bad('name', 'must be a short text'); if (spec.surface) surface(spec.surface, 'surface');
  parts(spec.body, 'body'); if (spec.head) { if (obj(spec.head, 'head')) { vec(spec.head.at, 'head.at', [3], -3, 3); parts(spec.head.parts, 'head.parts'); } }
  limb(spec.arms, 'arms', HANDS, 'hand'); limb(spec.legs, 'legs', FEET, 'foot');
  if (spec.face && obj(spec.face, 'face')) { vec(spec.face.at, 'face.at', [2], -3, 3); const e = spec.face.eyes; if (e) { if (e.style) one(e.style, ['bead', 'big', 'glow', 'led'], 'face.eyes.style'); for (const k of ['color', 'white', 'lid', 'line']) if (e[k]) color(e[k], 'face.eyes.' + k); if (e.size !== undefined) [].concat(e.size).forEach((v, i) => num(v, `face.eyes.size[${i}]`, 0.005, 0.5)); if (e.gap !== undefined) num(e.gap, 'face.eyes.gap', 0, 2); } }
  if (spec.paint && list(spec.paint, 'paint', LIMITS.paint)) spec.paint.forEach((l, i) => { const p = `paint[${i}]`; if (!obj(l, p)) return; one(l.type, PAINTS, p + '.type'); color(l.color, p + '.color'); [].concat(l.on ?? 'body').forEach((o) => one(o, ['body', 'head', 'arms', 'legs', 'hands', 'feet', 'all'], p + '.on')); });
  if (spec.scatter && [].concat(spec.scatter).length <= 8) [].concat(spec.scatter).forEach((s, i) => { if (!obj(s, `scatter[${i}]`)) return; num(s?.count ?? 40, `scatter[${i}].count`, 1, LIMITS.scatter); if (s?.shape) one(s.shape, ['ball', 'spike', 'capsule', 'crystal'], `scatter[${i}].shape`); [].concat(s?.color ?? []).forEach((c, j) => color(c, `scatter[${i}].color[${j}]`)); });
  if (Array.isArray(spec.scatter) && spec.scatter.length > 8) bad('scatter', 'the limit is 8 groups');
  if (spec.props && obj(spec.props, 'props')) { if (Object.keys(spec.props).length > LIMITS.props) bad('props', `limit is ${LIMITS.props}`); for (const [k, v] of Object.entries(spec.props)) prop(v, 'props.' + k); }
  if (spec.states && obj(spec.states, 'states')) for (const [k, s] of Object.entries(spec.states).slice(0, LIMITS.states)) {
    const p = 'states.' + k; if (!obj(s, p)) continue; if (s.extends) one(s.extends, [...Object.keys(STATES), ...Object.keys(spec.states)], p + '.extends'); for (const [n, j] of Object.entries(s.joints ?? {})) for (const q of ['rot', 'move']) if (j?.[q] !== undefined) vec(j[q], `${p}.joints.${n}.${q}`, [3], -720, 720); if (s.eyes) one(s.eyes, EYE_NAMES, p + '.eyes'); if (typeof s.mouth === 'string') one(s.mouth, MOUTH_NAMES, p + '.mouth'); if (typeof s.legs === 'string') one(s.legs, LEGS, p + '.legs'); if (s.motion) one(s.motion, [...MOTIONS, 'none'], p + '.motion');
    for (const [h, v] of Object.entries(s.hands ?? {})) { one(h, ['left', 'right'], p + '.hands'); const a = typeof v === 'string' || Array.isArray(v) ? v : v?.at ?? 'rest'; if (typeof a === 'string') one(a, ANCHORS, `${p}.hands.${h}`); else vec(a, `${p}.hands.${h}`, [3], -3, 3); }
    if (s.props && list(s.props, p + '.props', 12)) s.props.forEach((q, i) => { const n = typeof q === 'string' ? q : q?.use; one(n, [...Object.keys(PROPS), ...Object.keys(spec.props ?? {})], `${p}.props[${i}]`); if (q?.on) one(q.on, MOUNTS, `${p}.props[${i}].on`); });
  }
  const h = spec.hold; if (typeof h === 'string') { if (h && h !== 'none' && !spec.props?.[h] && !findItem(h)) bad('hold', `"${h}" is not one of the ready made items. Write it as an object with parts instead`); }
  else if (h !== undefined) { prop(h, 'hold'); if (h?.hands !== undefined) one(h.hands, [1, 2], 'hold.hands'); if (h?.pose !== undefined) one(h.pose, ANCHORS, 'hold.pose'); if (h?.grip !== undefined) num(h.grip, 'hold.grip', 0.02, 1); }
  return { ok: errors.length === 0, errors };
}
export { MOUNTS, LIMITS };
