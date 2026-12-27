import * as THREE from 'three';
import { V, rad, clamp, Limb, Face, hands, feet, scatter, skinned, buildParts } from './rig.js';
import { makeMaterial, resolveSurface } from './surfaces.js';
import { hitFront, v3 } from './sdf.js';
import { PROPS } from './props.js'; import { findItem } from './items.js';
import { STATES, EYES, MOUTHS } from './states.js';
import { normalizeGaze, gazeFromTyping } from './gaze.js';

const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a?.[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], b[k]) : b[k]; return o; };

// Shared states, plus the character's own, each resolved through `extends`.
export function resolveStates(spec) {
  const own = spec.states ?? {}, out = {};
  const get = (n, seen = []) => {
    if (out[n]) return out[n]; if (seen.includes(n)) return STATES.ready;
    const o = own[n], base = o?.extends ? get(o.extends, [...seen, n]) : STATES[n] ?? (o ? STATES.ready : null); if (!base) return null;
    const s = merge(base, o ?? {}); if (!STATES[n] && !o?.label) s.label = n.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()); return (out[n] = s);
  };
  [...Object.keys(STATES), ...Object.keys(own)].forEach((n) => get(n)); return out;
}

export class Avatar {
  constructor(spec, { quality = 1, transition = 0.8 } = {}) {
    this.transition = transition; this.moves = new Map(); this.spec = spec; this.quality = quality; this.states = resolveStates(spec); this.root = new THREE.Group(); this.time = 0; this.props = new Map(); this.jointMap = new Map(); this.seed = Math.random() * 9;
    this.track = { active: false, tx: 0, ty: 0, mode: 'cursor', head: 1, w: 0, ex: 0, ey: 0, hx: 0, hy: 0, pulse: 0 };
    const pivot = new THREE.Group(); this.root.add(pivot); this.body = pivot;
    const surf = spec.surface ?? 'vinyl', head = spec.head, paint = spec.paint ?? [], f = spec.face;
    const paintFor = (t) => [...paint.filter((l) => [].concat(l.on ?? 'body').some((o) => o === t || o === 'all')), ...(f?.cheeks && t === (head ? 'head' : 'body') ? this.cheeks(f) : [])];
    const furLen = resolveSurface(surf).shell?.length ?? 0;
    const trims = f && furLen ? [...[-1, 1].map((s) => ({ at: [f.at[0] + s * (f.eyes?.gap ?? 0.3) / 2, f.at[1] + furLen * 0.45, 0.0], size: [furLen * 1.1 + 0.05, furLen * 1.45 + 0.05, 9], length: 0.12 })), { at: [f.at[0], f.at[1] + (f.mouth?.y ?? -0.12), 0], size: [(f.mouth?.width ?? 0.09) * 1.3, 0.07, 9], length: 0.12 }] : [];
    const headGroup = new THREE.Group(), hp = v3(head?.at); if (head) { headGroup.position.set(...hp); pivot.add(headGroup); }
    this.headGroup = head ? headGroup : null;
    const jointIn = (parent, off) => (name) => {
      if (!this.jointMap.has(name)) { const base = name.replace(/[LR]$/, ''), j = spec.joints?.[name] ?? spec.joints?.[base] ?? {}, p = v3(j.pivot); if (name.endsWith('L') && !spec.joints?.[name]) p[0] *= -1; const g = new THREE.Group(); g.position.set(p[0] - off[0], p[1] - off[1], p[2] - off[2]); parent.add(g); this.jointMap.set(name, { group: g, pivot: V(...p), base: g.position.clone(), side: name.endsWith('L') ? -1 : 1, name, short: base, sway: j.sway ?? 0, rot: [0, 0, 0], move: [0, 0, 0] }); }
      return this.jointMap.get(name);
    };
    const bodyB = buildParts(spec.body, { surface: surf, paint: paintFor('body'), trims: head ? [] : trims, quality, jointOf: jointIn(pivot, [0, 0, 0]) });
    bodyB.objects.forEach((o) => pivot.add(o));
    const headB = head && buildParts(head.parts, { surface: head.surface ?? surf, paint: paintFor('head'), trims, quality, jointOf: jointIn(headGroup, hp) });
    headB?.objects.forEach((o) => { o.position.set(-hp[0], -hp[1], -hp[2]); headGroup.add(o); });
    this.bodyField = bodyB.core; const faceField = (headB ?? bodyB).field, faceCore = (headB ?? bodyB).core;
    this.solid = headB ? (x, y, z) => Math.min(bodyB.core(x, y, z), headB.core(x, y, z)) : bodyB.core;
    for (const s of [].concat(spec.scatter ?? [])) { const onHead = s.on === 'head' && headB, B = onHead ? headB : bodyB, b = new THREE.Box3(); B.parts.forEach((p) => p.cut || b.union(p.box)); scatter([s], B.core, b).forEach((m) => { if (onHead) { m.position.set(-hp[0], -hp[1], -hp[2]); headGroup.add(m); } else pivot.add(m); }); }
    this.coreLow = bodyB.coreBox.min.y; this.box = new THREE.Box3(); [...bodyB.parts, ...(headB?.parts ?? [])].forEach((p) => p.cut || this.box.union(p.box));
    if (f) { const skin = (c) => makeMaterial({ type: 'rubber' }, [], { color: c ?? spec.body[0].color }).skin; this.face = new Face(f, faceField, furLen, skin); const g = this.face.group; if (head) { g.position.set(-hp[0], -hp[1], -hp[2]); headGroup.add(g); } else pivot.add(g); }
    this.limbs(spec, surf, paintFor, quality); this.measure(f, faceCore, hp, head);
    this.pose = null; this.give(spec.hold); this.setState('ready', { instant: true });
  }
  cheeks(f) { const c = f.cheeks, z = 0; return [-1, 1].map((s) => ({ type: 'patch', color: c.color ?? '#ff7a6b', at: [f.at[0] + (s * (c.gap ?? (f.eyes?.gap ?? 0.3) * 1.75)) / 2, f.at[1] + (c.y ?? -0.09), z], size: [c.size ?? 0.07, (c.size ?? 0.07) * 0.8, 9], soft: 0.75, strength: c.strength ?? 0.75 })); }
  limbs(spec, surf, paintFor, quality) {
    this.arms = {}; this.legs = {}; const c0 = spec.body[0].color;
    for (const kind of ['arms', 'legs']) {
      const L = spec[kind]; if (!L) continue; const s = L.surface ?? surf, mat = makeMaterial(s, paintFor(kind)), endPaint = paintFor(kind === 'arms' ? 'hands' : 'feet');
      const r = [].concat(L.r ?? 0.08), color = L.color ?? c0, tip = L.tip ?? color, len = L.length ?? 0.6, er = L.end ?? (r.at(-1) ?? 0.08) * (kind === 'arms' ? 1.05 : 1.1);
      for (const side of [-1, 1]) {
        const limb = new Limb({ r0: r[0], r1: r[1], r2: r[2] ?? r[1], color, tip, length: len, flat: L.flat, seed: side * 3 }, mat, quality), g = new THREE.Group(), type = (kind === 'arms' ? L.hand ?? 'mitten' : L.foot ?? 'shoe');
        if (type !== 'none') buildParts((kind === 'arms' ? hands : feet)[type](er, L.endColor ?? tip, ...(kind === 'arms' ? [side, L.pad] : [L.pad])), { surface: L.endSurface ?? s, paint: endPaint, quality, cells: 26 }).objects.forEach((o) => { o.traverse((q) => { const F = q.geometry?.attributes.aFur; if (F && !q.userData.done) { for (let i = 0; i < F.count; i++) F.setX(i, F.getX(i) * 0.6); q.userData.done = 1; } }); g.add(o); });
        const at = v3(L.at); this.body.add(limb.object, g);
        this[kind][side > 0 ? 'right' : 'left'] = { limb, end: g, side, at: V(at[0] * side, at[1], at[2]), len, r: er };
      }
    }
  }
  // Works out where chin, belly, ears and hips are on this particular body.
  measure(f, faceField, hp, head) {
    const S = this.solid, top = () => { let y = 3; for (let i = 0; i < 90; i++) { const d = faceField(hp[0], y, hp[2]); if (d < 0.003) break; y -= Math.max(d * 0.8, 0.003); } return y; };
    const side = (s, y, z = 0) => { let x = 3; for (let i = 0; i < 90; i++) { const d = S(s * x, y, z); if (d < 0.003) return x; x -= Math.max(d * 0.8, 0.003); if (x < 0) break; } return 0.05; };
    const front = (x, y) => hitFront(S, x, y) ?? 0.1;
    const fy = f?.at[1] ?? 0.2, fx = f?.at[0] ?? 0, gap = f?.eyes?.gap ?? 0.3, my = fy + (f?.mouth?.y ?? -0.12), A = this.arms.right, L = A?.len ?? 0.5, ay = A?.at.y ?? 0, bellyY0 = head ? ay - L * 0.45 : Math.min(my - 0.24, ay - L * 0.25), floor = this.coreLow + 0.17, hr = A?.r ?? 0.06; const bellyY = Math.max(bellyY0, floor);
    this.m = { top: top(), fx, fy, gap, my, bellyY, bellyZ: front(0, bellyY), earY: fy + 0.02, earX: side(1, fy + 0.02, head ? hp[2] : 0), headZ: head ? hp[2] : 0, hp };
    const fuzz = (resolveSurface(this.spec.surface ?? 'vinyl').shell?.length ?? 0) * 0.55; this.m.earX += fuzz; this.m.top += fuzz; Object.assign(this.m, this.spec.fit ?? {}); // `fit` lets odd shapes say where a hat or headset sits
    const m = this.m;
    this.anchor = (name, s) => {
      const a = (s > 0 ? this.arms.right : this.arms.left)?.at ?? V(s * 0.4, 0, 0), sf = (x, y, d = hr) => [x, y, front(x, y) + d];
      const table = {
        rest: () => [a.x + s * L * 0.26, a.y - L * 0.9, a.z + L * 0.1], wave: () => [a.x + s * L * 0.66, a.y + L * 0.52, a.z + L * 0.16], up: () => [a.x + s * L * 0.42, a.y + L * 0.88, a.z + L * 0.1],
        cheer: () => [a.x + s * L * 0.85, a.y + L * 0.3, a.z + L * 0.1], out: () => [a.x + s * L * 0.95, a.y + 0.02, a.z + L * 0.15], hip: () => { const y = a.y - L * 0.52; return [s * (side(s, y, a.z) + hr * 0.7), y, a.z + 0.06]; },
        chin: () => sf(fx + s * gap * 0.3, my - 0.08 - hr), cheek: () => sf(fx + s * gap * 0.95, fy - 0.1), mouth: () => sf(fx + s * 0.05, my - 0.02), brow: () => sf(fx + s * gap * 0.62, fy + 0.13 + hr),
        ear: () => [s * (m.earX + hr * 0.8), m.earY - 0.03, m.headZ + 0.1], belly: () => { const q = sf(s * Math.max(0.12, hr * 1.6), m.bellyY); q[2] = Math.max(q[2], (this.spec.fit?.bellyZ ?? -9) + hr); return q; }, front: () => [s * 0.14, m.bellyY, m.bellyZ + 0.2],
        hold: () => { const x = a.x + s * L * 0.42, y = a.y - L * 0.3; return [x, y, Math.max(a.z + L * 0.5, (hitFront(S, x, y) ?? -9) + hr)]; },
        keys: () => [s * 0.13 + 0.05, m.bellyY - 0.06, m.bellyZ + 0.2], tuck: () => sf(s * 0.1 - 0.02, my - 0.14 - hr, hr * 1.1),
      };
      return (table[name] ?? table.rest)();
    };
    // frame the camera on the standing character
    const G = this.legs.right, low = G ? Math.min(this.box.min.y, G.at.y - G.len - G.r) : this.box.min.y, h = this.box.max.y - low, w = Math.max(this.box.max.x - this.box.min.x, A ? 2 * (A.at.x + A.len * 0.72) : 0);
    const F = this.spec.frame ?? {}; this.frame = { y: (this.box.max.y + low) / 2 + (F.y ?? 0), size: (Math.max(h * 1.16, w * 1.02) + (A ? 0.12 : 0)) / (F.zoom ?? 1), low };
  }
  // Resolve a state into plain numbers that can be blended.
  target(st) {
    const p = {}, m = this.m, set = (k, v) => { p[k] = v; }, E = { open: 1, happy: 0, shut: 0, brow: 0, wink: 0, ...(EYES[st.eyes ?? 'open'] ?? EYES.open) }, M = { w: 1, c: 1, o: 0, v: 0, k: 0, ...(typeof st.mouth === 'object' ? st.mouth : MOUTHS[st.mouth ?? 'smile'] ?? MOUTHS.smile) };
    const [mx, my, mz] = v3(st.move), [rx, ry, rz] = v3(st.turn), [hx, hy, hz] = v3(st.head), lie = st.lie ?? 0; let y = my, legs = st.legs ?? 'stand';
    const G = this.legs.right, len = G?.len ?? 0; if (legs === 'sit' && G) y -= len * 0.62;
    const layY = lie ? this.frame.low + Math.max(0.28, m.earX * 0.95) + 0.14 - m.fy * Math.cos(rad(78)) : 0;
    Object.entries({ x: mx + (lie ? 0.14 + this.frame.y * 0.9 : 0), y: lie ? layY : y, z: mz, rx: rad(rx), ry: rad(ry), rz: rad(rz) + lie * rad(72), hx: rad(hx), hy: rad(hy), hz: rad(hz), sq: st.squash ?? 1, zoom: st.zoom ?? 1, open: E.open, happy: E.happy, shut: E.shut, brow: st.brow ?? E.brow, wink: E.wink, gx: st.gaze?.[0] ?? 0, gy: st.gaze?.[1] ?? 0, mw: M.w ?? 1, mc: M.c ?? 0, mo: M.o ?? 0, mv: M.v ?? 0, mk: M.k ?? 0 }).forEach(([k, v]) => set(k, v));
    for (const n of ['right', 'left']) {
      const A = this.arms[n]; if (A) { const h = st.hands?.[n] ?? 'rest', o = typeof h === 'string' ? { at: h } : Array.isArray(h) ? { at: h } : h, a = Array.isArray(o.at) ? o.at : this.anchor(o.at ?? 'rest', A.side), off = v3(o.offset); a.forEach((v, i) => set(`${n}H${i}`, v + off[i]));
        const b = o.bend ?? ({ hip: [1, 0.1, -0.35], chin: [0.9, -0.8, 0.5], brow: [1, 0.2, 0.3], ear: [1, -0.5, 0.2], wave: [0.6, -1, 0.1], up: [1, -0.2, 0], hold: [1, -0.7, -0.1], cheer: [0.4, -1, 0], keys: [0.9, -0.6, 0.1], belly: [1, -0.5, 0.2] }[o.at] ?? [1, -0.35, -0.1]); b.forEach((v, i) => set(`${n}B${i}`, i ? v : v * A.side)); }
      const g = this.legs[n]; if (g) {
        const s = g.side, L = g.len, foot = { stand: [s * 0.03, -L, 0.02, 0], tiptoe: [s * 0.02, -L, 0, 0.5], sit: [s * L * 0.28, -L * 0.18, L * 0.92, -1.1], jump: s > 0 ? [L * 0.55, -L * 0.62, -L * 0.45, 0.9] : [-L * 0.3, -L * 0.93, L * 0.1, 0.35], curl: [s * 0.05 + 0.02, -L * 0.8, L * 0.42, 0.25] }[legs] ?? st.legs?.[n] ?? [0, -L, 0, 0];
        set(`${n}F0`, g.at.x + foot[0]); set(`${n}F1`, g.at.y + foot[1]); set(`${n}F2`, g.at.z + foot[2]); set(`${n}FP`, foot[3] ?? 0);
      }
    }
    // step back when something held up high, or a laptop, would leave the frame
    const half = this.frame.size / 2, uses = (st.props ?? []).map((q) => (typeof q === 'string' ? { use: q } : q)).map((q) => ({ on: (this.spec.props?.[q.use] ?? PROPS[q.use])?.on ?? 'right', ...q })); let need = 0;
    for (const q of uses) { if (q.use === this.held?.use) continue; if ((q.on === 'right' || q.on === 'left') && p[`${q.on}H1`] !== undefined) need = Math.max(need, y + p[`${q.on}H1`] + 0.42 - this.frame.y, Math.abs(p[`${q.on}H0`]) + 0.2); if (q.on === 'lap') need = Math.max(need, 0.66); }
    const H = this.held; if (H && uses.some((q) => q.use === H.use)) { const n = uses.find((q) => q.use === H.use), one = n.on === 'left' || n.on === 'right'; if (p.rightH1 !== undefined) need = Math.max(need, y + (one ? p[`${n.on}H1`] : p.rightH1) + (n.at?.[1] ?? 0) + H.b.max.y + 0.08 - this.frame.y, (one ? Math.abs(p[`${n.on}H0`]) : 0) + Math.max(Math.abs(H.b.min.x), Math.abs(H.b.max.x)) + 0.12); }
    if (need > half) p.zoom = Math.min(p.zoom, half / need);
    for (const J of this.jointMap.values()) { const j = st.joints?.[J.name] ?? st.joints?.[J.short] ?? {}, own = !!st.joints?.[J.name], s = own ? 1 : J.side, r = v3(j.rot), q = v3(j.move); set(`j${J.name}0`, rad(r[0])); set(`j${J.name}1`, rad(r[1]) * s); set(`j${J.name}2`, rad(r[2]) * s); set(`m${J.name}0`, q[0] * s); set(`m${J.name}1`, q[1]); set(`m${J.name}2`, q[2]); }
    return p;
  }
  // transition is how many seconds a change takes. 0 jumps straight there.
  setState(name, { instant = !(this.transition > 0) } = {}) {
    let st = typeof name === 'object' ? merge(STATES.ready, name) : this.states[name]; if (typeof name === 'object') this.raw = name; if (!st) throw new Error(`Unknown state "${name}". Available: ${Object.keys(this.states).join(', ')}`);
    st = this.holding(st); this.state = typeof name === 'string' ? name : 'custom'; this.st = st; this.goal = this.target(st); this.since = this.time; const mo = st.motion ?? 'idle'; if (!this.moves.has(mo)) this.moves.set(mo, 0);
    if (instant || !this.pose) { this.pose = { ...this.goal }; this.vel = {}; for (const k in this.pose) this.vel[k] = 0; this.since = -9; this.moves = new Map([[mo, 1]]); }
    const want = (st.props ?? []).map((p) => (typeof p === 'string' ? { use: p } : p)), keys = new Set(want.map((p) => JSON.stringify(p)));
    for (const [k, p] of this.props) p.want = keys.has(k) ? 1 : 0;
    for (const w of want) { const k = JSON.stringify(w); if (!this.props.has(k)) { const p = this.makeProp(w); if (p) this.props.set(k, p); } }
    if (instant) for (const p of this.props.values()) p.k = p.want;
    return this;
  }
  // Steers the eyes (and subtly the head) toward a point in [-1, 1] for cursor or typing tracking. null hands control back to the state.
  look(a, b, opts) {
    const g = normalizeGaze(a, b, opts), tr = this.track;
    if (!g) { tr.active = false; return this; }
    const moved = Math.abs(g.x - tr.tx) > 0.002 || Math.abs(g.y - tr.ty) > 0.002;
    if (!tr.active && tr.w < 0.01) { tr.ex = this.pose?.gx ?? 0; tr.ey = this.pose?.gy ?? 0; tr.hx = 0; tr.hy = 0; }
    tr.active = true; tr.tx = g.x; tr.ty = g.y; tr.mode = g.mode; tr.head = g.head;
    if (g.mode === 'typing' && moved) tr.pulse = Math.min(1, tr.pulse + 0.45);
    return this;
  }
  lookTyping(progress, opts) { return this.look(gazeFromTyping(progress, opts)); }
  // Puts something in the hands and keeps it there across states: an item name, one of the spec's own props, or an item object. Nothing empties them.
  give(item) {
    const d = typeof item === 'string' ? (item === 'none' ? null : this.spec.props?.[item] ?? findItem(item) ?? null) : item ?? null; if (d === (this.held?.d ?? null)) return this; this.held = null;
    if (d) { this.heldIds ??= new Map(); if (!this.heldIds.has(d)) this.heldIds.set(d, 'held:' + this.heldIds.size); const use = this.heldIds.get(d), g = this.propMesh(use, d), b = new THREE.Box3(), rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...v3(d.rot).map(rad))); g.traverse((o) => { if (o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(rot)); } });
      const z = b.getSize(V()), s = Math.min(d.scale ?? 1, 1.05 / Math.max(z.x, z.y, z.z, 0.01)); b.min.multiplyScalar(s); b.max.multiplyScalar(s); this.held = { d, use, s, b, two: d.hands === 2 }; }
    if (this.pose) this.setState(this.state === 'custom' ? this.raw : this.state); return this;
  }
  // Works the held item into a state. A state that needs both hands, or lies down, keeps its own pose.
  holding(st) {
    const H = this.held; if (!H || st.lie) return st; const on = (st.props ?? []).map((q) => q.on ?? (this.spec.props?.[q.use ?? q] ?? PROPS[q.use ?? q])?.on ?? 'right'), busy = (n) => on.includes(n) || on.includes('lap') || on.includes('front'), at = v3(H.d.at), rot = v3(H.d.rot), props = st.props ?? [];
    const calmer = ['wave', 'beckon'].includes(st.motion) ? 'sway' : st.motion;
    if (H.two) { if (busy('left') || busy('right')) return st; const lap = H.d.on === 'lap', mid = this.m.bellyY + (lap ? -0.14 : 0.05), dy = this.headGroup ? 0 : clamp(this.m.my - 0.05 - H.b.max.y - at[1] - mid, -0.3, 0), w = H.d.grip ?? clamp((H.b.max.x - H.b.min.x) / 2, 0.1, 0.36); return { ...st, motion: calmer, hands: lap ? { left: { at: 'keys', offset: [0, dy, 0] }, right: { at: 'keys', offset: [0, dy, 0] } } : { left: { at: 'front', offset: [0.14 - w, dy, 0] }, right: { at: 'front', offset: [w - 0.14, dy, 0] } }, props: [...props, { use: H.use, on: lap ? 'lap' : 'hands', at: lap ? [at[0], at[1] + dy, at[2]] : at, rot, scale: H.s / (H.d.scale ?? 1) }] }; }
    const free = ['left', 'right'].filter((n) => !busy(n)); if (!free.length) return st; const rank = (n) => { const h = st.hands?.[n] ?? 'rest'; return h === 'rest' ? 0 : ['hip', 'belly'].includes(h) ? 1 : 2; }, n = free.sort((a, b) => rank(a) - rank(b))[0], m = n === 'left' ? -1 : 1;
    return { ...st, motion: n === 'right' ? calmer : st.motion, hands: { ...st.hands, [n]: H.d.pose ?? 'hold' }, props: [...props, { use: H.use, on: n, at: [at[0] * m, at[1], at[2]], rot: [rot[0], rot[1] * m, rot[2] * m], scale: H.s / (H.d.scale ?? 1) }] };
  }
  propMesh(use, d) {
    this.propCache ??= new Map(); let mesh = this.propCache.get(use);
    if (!mesh) { mesh = new THREE.Group(); buildParts(d.parts, { surface: d.surface ?? 'vinyl', paint: d.paint ?? [], quality: this.quality }).objects.forEach((o) => mesh.add(o)); this.propCache.set(use, mesh); } return mesh;
  }
  makeProp(w) {
    const d = this.held?.use === w.use ? this.held.d : this.spec.props?.[w.use] ?? PROPS[w.use]; if (!d) { console.warn(`aivatars: no prop called "${w.use}"`); return null; }
    const mesh = this.propMesh(w.use, d).clone();
    const g = new THREE.Group(), on = w.on ?? d.on ?? 'right', at = v3(w.at ?? d.at), rot = v3(w.rot ?? d.rot).map(rad), s = (w.scale ?? 1) * (d.scale ?? 1); g.add(mesh); mesh.rotation.set(...rot);
    (['pillow', 'ground', 'float', 'dream'].includes(on) ? this.root : ['ears', 'top', 'face'].includes(on) && this.headGroup ? this.headGroup : this.body).add(g);
    return { g, on, at, s, k: 0, v: 0, want: 1, motion: w.motion ?? d.motion };
  }
  placeProp(p, P, t) {
    const m = this.m, a = p.at, g = p.g, hp = this.headGroup ? m.hp : [0, 0, 0]; let s = p.s, sy = 1, bx = 0, by = 0, bz = 0;
    if (p.on === 'right' || p.on === 'left') { const A = this.arms[p.on]; if (A) { const e = A.end.position; bx = e.x; by = e.y; bz = e.z; } else { bx = (p.on === 'right' ? 1 : -1) * (m.earX + 0.12); by = m.bellyY; bz = 0.2; } }
    else if (p.on === 'ears') { s *= m.earX / 1.0; sy = Math.max(0.75, (m.top - m.earY) / (m.earX * 1.12)); by = m.earY - hp[1]; bz = m.headZ - hp[2]; bx = -hp[0]; }
    else if (p.on === 'top') { by = m.top - hp[1]; } else if (p.on === 'face') { bx = m.fx - hp[0]; by = m.fy - hp[1]; bz = (this.face?.mz ?? 0.4) - hp[2]; }
    else if (p.on === 'hands') { const A = this.arms; if (A.left && A.right) { const l = A.left.end.position, r = A.right.end.position; bx = (l.x + r.x) / 2; by = (l.y + r.y) / 2 + 0.05; bz = Math.max((l.z + r.z) / 2 + 0.03, m.bellyZ - (this.held?.b.min.z ?? 0) + 0.02); } else { by = m.bellyY; bz = m.bellyZ + 0.2; } }
    else if (p.on === 'front') { by = m.bellyY; bz = m.bellyZ + 0.2; }
    else if (p.on === 'lap') { bx = 0.06; by = m.bellyY - 0.14; if (!this.arms.right && !this.headGroup) by = Math.min(by, m.my - 0.48); bz = m.bellyZ + 0.24; }
    else if (p.on === 'ground') { by = this.frame.low; }
    else if (p.on === 'back') { by = m.bellyY; bz = -m.bellyZ - 0.08; }
    else if (p.on === 'pillow' || p.on === 'dream') { const c = Math.cos(rad(72)), q = Math.sin(rad(72)), fx = -m.fy * q; bx = (this.goal.x ?? 0) + fx - 0.12; by = this.frame.low + 0.12; bz = -0.04; if (p.on === 'dream') { bx -= 0.02; by = this.goal.y + m.fy * c + m.earX; bz = 0.2; } }
    const f = p.motion === 'float' ? Math.sin(t * 2.1) * 0.03 : 0; if (p.motion === 'spin') g.rotation.y = t * 1.6; if (p.motion === 'swing') g.rotation.z = Math.sin(t * 2) * 0.12;
    g.position.set(bx + a[0] * (p.on === 'ears' ? s : 1), by + a[1] + f, bz + a[2]); const k = Math.max(p.k, 0.0001) * s; g.scale.set(k, k * sy, k); g.visible = p.k > 0.02;
    if (p.on === 'right' || p.on === 'left') { g.rotation.x = 0; g.rotation.z = -P.rz * 0.5; }
  }
  update(dt, { still = false } = {}) {
    dt = Math.min(dt, 0.05); this.time += dt; const t = this.time + this.seed, P = this.pose, G = this.goal, V0 = this.vel, T = Math.max(this.transition, 0.05), w = 3.25 / T, z = 0.78, q = 0.4 / T;
    for (let n = 0; n < 2; n++) for (const k in G) { const h = dt / 2; P[k] ??= G[k]; V0[k] ??= 0; V0[k] += (w * w * (G[k] - P[k]) - 2 * z * w * V0[k]) * h; P[k] += V0[k] * h; }
    for (const [k, p] of this.props) { p.v += (190 * q * q * (p.want - p.k) - 19 * q * p.v) * dt; p.k = clamp(p.k + p.v * dt, 0, 1.25); if (!p.want && p.k < 0.02) { p.g.removeFromParent(); this.props.delete(k); } }
    const D = { ...P, blink: 0 }, S = Math.sin, br = still ? 0 : S(t * 1.9);
    D.sq += br * 0.009; if (!still) { const u = (t * 0.27) % 1; if (P.open > 0.4 && u < 0.035) D.blink = S((u / 0.035) * Math.PI); D.hz += S(t * 0.9) * 0.012; D.rz += S(t * 0.8) * 0.01; }
    const age = this.time - this.since; if (!still && age < T) D.sq *= 1 - 0.05 * S((age / T) * Math.PI * 2);
    const now = this.st.motion ?? 'idle'; for (const [mo, k] of this.moves) { const n = clamp(k + (mo === now ? dt : -dt) / T, 0, 1); if (!n && mo !== now) this.moves.delete(mo); else this.moves.set(mo, n); if (!still && n) this.move(mo, D, t, n * n * (3 - 2 * n)); }
    const tr = this.track, want = tr.active && !this.st.lie ? 1 : 0;
    if (still) { tr.w = want; tr.pulse = 0; if (want) { tr.ex = tr.hx = tr.tx; tr.ey = tr.hy = tr.ty; } }
    else {
      const k = (r) => 1 - Math.exp(-dt * r), typ = tr.mode === 'typing';
      tr.w += (want - tr.w) * k(want ? 14 : 7); if (tr.w < 0.0005 && !want) tr.w = 0;
      tr.ex += (tr.tx - tr.ex) * k(typ ? 28 : 18); tr.ey += (tr.ty - tr.ey) * k(typ ? 20 : 18);
      tr.hx += (tr.tx - tr.hx) * k(typ ? 5.5 : 7.5); tr.hy += (tr.ty - tr.hy) * k(typ ? 5.5 : 7.5);
      tr.pulse *= Math.exp(-dt * 12);
    }
    if (tr.w > 0.001) {
      const g = tr.w, typ = tr.mode === 'typing';
      D.gx = THREE.MathUtils.lerp(D.gx, tr.ex, g); D.gy = THREE.MathUtils.lerp(D.gy, tr.ey, g);
      if (typ) D.open *= 1 - 0.06 * g;
      const h = g * tr.head;
      if (h > 0.001) {
        const yaw = typ ? 0.19 : 0.28, pitch = typ ? 0.14 : 0.18;
        D.hy = THREE.MathUtils.lerp(D.hy, tr.hx * yaw, h);
        D.hx = THREE.MathUtils.lerp(D.hx, -tr.hy * pitch, h) + (typ ? tr.pulse * 0.018 * h : 0);
      }
    }
    this.zoom = D.zoom; const B = this.body, low = this.frame.low, k = 1 / Math.sqrt(D.sq); B.position.set(D.x, D.y + (this.st.lie ? 0 : low * (1 - D.sq)), D.z); B.rotation.set(D.rx, D.ry, D.rz); B.scale.set(k, D.sq, k);
    this.headGroup?.rotation.set(D.hx, D.hy, D.hz); if (!this.headGroup) { B.rotation.x += D.hx * 0.6; B.rotation.y += D.hy; B.rotation.z += D.hz * 0.6; }
    for (const J of this.jointMap.values()) { const n = J.name, sw = still ? 0 : S(t * 1.8 + J.pivot.x * 3) * rad(J.sway); J.group.rotation.set(P[`j${n}0`] ?? 0, P[`j${n}1`] ?? 0, (P[`j${n}2`] ?? 0) + sw * J.side); J.group.position.set(J.base.x + (P[`m${n}0`] ?? 0), J.base.y + (P[`m${n}1`] ?? 0), J.base.z + (P[`m${n}2`] ?? 0)); }
    const Y = V(0, 1, 0), x = V(), y = V(), zz = V(), M = new THREE.Matrix4();
    for (const n of ['right', 'left']) {
      const A = this.arms[n]; if (A) { A.limb.update(A.at, V(D[`${n}H0`], D[`${n}H1`], D[`${n}H2`]), V(D[`${n}B0`], D[`${n}B1`], D[`${n}B2`]), this.solid);
        A.end.position.copy(A.limb.end); y.copy(A.limb.dir); if (y.z > 0.55) { y.z = 0.55; y.normalize(); } zz.set(0, 0.001, 1).addScaledVector(y, -y.z).normalize(); x.crossVectors(y, zz); A.end.quaternion.setFromRotationMatrix(M.makeBasis(x, y, zz)); }
      const F = this.legs[n]; if (F) { F.limb.update(F.at, V(D[`${n}F0`], D[`${n}F1`], D[`${n}F2`]), V(F.side * 0.4, 0.2, 1), null); F.end.position.copy(F.limb.end); F.end.rotation.set(D[`${n}FP`], F.side * 0.32, 0); }
    }
    this.face?.update(D); for (const p of this.props.values()) this.placeProp(p, D, still ? 0 : t);
  }
  // The movement a state keeps up, such as waving or typing. g fades it in and out, so one blends into the next.
  move(mo, P, t, g) {
    const S = Math.sin, D = {}, KEYS = ['x', 'y', 'rz', 'hx', 'hz', 'sq', 'rightH0', 'rightH1', 'leftH1']; for (const k of KEYS) D[k] = k === 'sq' ? 1 : 0;
    if (mo === 'wave') { const k = S(t * 6) * (0.575 + 0.425 * clamp(S(t * 0.7) * 6 + 2.1, -1, 1)); D.rightH0 += k * 0.07; D.rightH1 -= Math.abs(k) * 0.015; }
    else if (mo === 'sway') { D.rz += S(t * 1.3) * 0.03; D.hz += S(t * 1.3 + 1) * 0.04; }
    else if (mo === 'type') { D.rightH1 += Math.max(0, S(t * 13)) * 0.028; D.leftH1 += Math.max(0, S(t * 13 + 2.4)) * 0.028; D.hx += S(t * 3) * 0.012; }
    else if (mo === 'beckon') { D.rightH0 += S(t * 8) * 0.05; D.y += Math.abs(S(t * 4)) * 0.02; }
    else if (mo === 'bounce') { const b = Math.abs(S(t * 4)); D.y += b * 0.11; D.sq *= 0.955 + b * 0.075; D.rz += S(t * 4) * 0.05; }
    else if (mo === 'shiver') { D.x += S(t * 31) * 0.004; D.hz += S(t * 2.2) * 0.05; }
    else if (mo === 'sleep') { D.sq += S(t * 1.3) * 0.02; }
    else if (mo === 'nod') { D.hx += S(t * 3.2) * 0.05; D.rz += S(t * 1.6) * 0.02; }
    else if (mo === 'float') { D.y += S(t * 1.7) * 0.05; }
    else if (mo === 'dance') { D.x += S(t * 4) * 0.05; D.rz += S(t * 4) * 0.09; D.y += Math.abs(S(t * 4)) * 0.05; D.leftH1 += S(t * 8) * 0.06; D.rightH1 -= S(t * 8) * 0.06; }
    for (const k of KEYS) if (k === 'sq') P.sq *= 1 + (D.sq - 1) * g; else if (D[k]) P[k] = (P[k] ?? 0) + D[k] * g;
  }
  settle() { const g = this.goal; for (const k in g) { this.pose[k] = g[k]; this.vel[k] = 0; } for (const p of this.props.values()) { p.k = p.want; p.v = 0; } this.update(1e-4, { still: true }); }
  dispose() { const seen = new Set(), all = new THREE.Group(); this.propCache?.forEach((m) => all.add(m)); for (const r of [this.root, all]) r.traverse((o) => { if (o.geometry) seen.add(o.geometry); [].concat(o.material ?? []).forEach((m) => seen.add(m)); }); seen.forEach((o) => o.dispose()); this.root.removeFromParent(); }
}
