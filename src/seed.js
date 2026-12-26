// Every whole number from 1 to 1,000,000,000 is a different character.
// The number is shuffled, then read as a list of trait choices, so no two numbers share a trait list.
const main = ['#ff6b6b', '#ff8f5a', '#ffb347', '#ffd35c', '#d9e05a', '#9ed65c', '#58c77a', '#3fc5a4', '#48c9d8', '#55aef5', '#5b7ff0', '#7d6cf0', '#a678f0', '#d07be8', '#f27fc4', '#ff7f9f', '#c94f5d', '#b5683f', '#8d6b52', '#6f7f3f', '#3c7a5f', '#2f6f86', '#3d4f8f', '#5a3f7f', '#f3e3c8', '#e8eef5', '#b9c2cc', '#7c8794', '#4a4f5a', '#f7c6d0'];
const accents = ['#ffffff', '#ffe08a', '#ff5d73', '#4b2e2b', '#2b3a67', '#7de0c6', '#ff9f43', '#b388ff', '#69c0ff', '#f9b4d0', '#c5e86c', '#1f2430'];
const bodies = [ // shape, half width, half height, half depth
  { shape: 'ball', w: 0.46, h: 0.46, d: 0.42 }, { shape: 'egg', w: 0.42, h: 0.54, d: 0.38, taper: 0.2 }, { shape: 'egg', w: 0.42, h: 0.5, d: 0.38, taper: -0.2 }, { shape: 'ball', w: 0.54, h: 0.36, d: 0.42 }, { shape: 'box', w: 0.42, h: 0.44, d: 0.32, round: 0.16 },
  { shape: 'ball', w: 0.34, h: 0.56, d: 0.33 }, { shape: 'cylinder', w: 0.44, h: 0.44, d: 0.44, top: 0.32, round: 0.12 }, { shape: 'cylinder', w: 0.34, h: 0.46, d: 0.42, top: 0.44, round: 0.1 }, { shape: 'box', w: 0.34, h: 0.54, d: 0.3, round: 0.2 }, { shape: 'egg', w: 0.5, h: 0.44, d: 0.42, taper: 0.35 } ];
const surfaces = ['plush', 'fur', 'shag', 'felt', 'knit', 'clay', 'wood', 'stone', 'magma', 'scales', 'ceramic', 'metal', 'jelly', 'sugar', 'pearl', 'vinyl'];
const toppers = ['round ears', 'cat ears', 'bunny ears', 'horns', 'antenna', 'sprout', 'flower', 'mushroom', 'crown', 'party hat', 'mohawk', 'star', 'halo', 'unicorn'];
const tails = ['none', 'curly', 'fluffy', 'spiky'], paints = ['button nose', 'belly', 'spots', 'stripes', 'dipped', 'speckled', 'mask', 'socks'], eyes = ['bead', 'big', 'tiny', 'huge'], cheeks = ['blush', 'freckles'], limbs = ['noodle', 'chunky', 'stubby', 'clawed', 'floating'];
const AXES = { body: bodies, surface: surfaces, color: main, accent: accents, topper: toppers, tail: tails, paint: paints, eyes, cheeks, limbs };
export const COMBINATIONS = Object.values(AXES).reduce((a, v) => a * v.length, 1);
export const MAX_SEED = 1_000_000_000;

export const axes = AXES;
export function traits(n) {
  n = Math.min(MAX_SEED, Math.max(1, Math.floor(Number(n)) || 1));
  let m = Number((BigInt(n) * 618033989n + 271828183n) % BigInt(COMBINATIONS)); // one-to-one: the multiplier shares no factor with COMBINATIONS
  const out = { n }; for (const [k, v] of Object.entries(AXES)) { out[k] = m % v.length; m = Math.floor(m / v.length); } return out;
}

const top = {
  'round ears': (B, c, a) => [{ shape: 'ball', joint: 'ear', size: [0.13, 0.13, 0.07], at: [B.w * 0.68, B.h * 0.88, 0], color: c, mirror: true }, { shape: 'ball', joint: 'ear', size: [0.075, 0.075, 0.03], at: [B.w * 0.68, B.h * 0.88, 0.055], color: a, mirror: true, surface: 'felt' }],
  'cat ears': (B, c, a) => [{ shape: 'path', joint: 'ear', points: [[B.w * 0.5, B.h * 0.74, 0, 0.13], [B.w * 0.68, B.h + 0.17, 0, 0.018]], color: c, mirror: true }, { shape: 'path', joint: 'ear', points: [[B.w * 0.53, B.h * 0.8, 0.07, 0.07], [B.w * 0.66, B.h + 0.1, 0.03, 0.012]], color: a, mirror: true, surface: 'felt' }],
  'bunny ears': (B, c, a) => [{ shape: 'ball', joint: 'ear', size: [0.085, 0.27, 0.06], at: [B.w * 0.36, B.h + 0.2, 0], rot: [0, 0, -10], color: c, mirror: true }, { shape: 'ball', joint: 'ear', size: [0.045, 0.19, 0.03], at: [B.w * 0.36, B.h + 0.2, 0.045], rot: [0, 0, -10], color: a, mirror: true, surface: 'felt' }],
  horns: (B, c, a) => [{ shape: 'path', points: [[B.w * 0.5, B.h * 0.75, 0, 0.075], [B.w * 0.82, B.h * 0.98, 0, 0.055], [B.w * 0.8, B.h + 0.2, 0.03, 0.012]], color: a, surface: 'clay', mirror: true }],
  antenna: (B, c, a) => [{ shape: 'path', joint: 'ear', points: [[0.08, B.h * 0.9, 0, 0.018], [0.13, B.h + 0.16, 0, 0.015], [0.2, B.h + 0.24, 0, 0.015]], color: c, surface: 'vinyl', mirror: true }, { shape: 'ball', joint: 'ear', size: 0.055, at: [0.22, B.h + 0.26, 0], color: a, surface: 'gloss', mirror: true }],
  sprout: (B, c, a) => [{ shape: 'path', points: [[0, B.h * 0.9, 0, 0.022], [0.01, B.h + 0.12, 0, 0.018]], color: '#6aa84f', surface: 'vinyl' }, { shape: 'leaf', size: [0.12, 0.24, 0.03], at: [0.1, B.h + 0.19, 0], rot: [0, 0, -52], color: '#7cc05a', surface: 'leather', mirror: true }],
  flower: (B, c, a) => [0, 1, 2, 3, 4].map((i) => ({ shape: 'ball', size: [0.07, 0.07, 0.035], at: [0.12 + Math.cos(i * 1.257) * 0.085, B.h * 0.94 + 0.05 + Math.sin(i * 1.257) * 0.085, 0.12], color: a, surface: 'felt', blend: 0.02 })).concat({ shape: 'ball', size: 0.05, at: [0.12, B.h * 0.94 + 0.05, 0.145], color: '#ffc93c', surface: 'plush' }),
  mushroom: (B, c, a) => [{ shape: 'egg', size: [B.w * 0.98, 0.21, B.d * 1.05], taper: 0.35, at: [0, B.h * 0.88, 0], color: a, surface: 'gloss', separate: true }],
  crown: (B, c, a) => [{ shape: 'torus', size: [0.17, 0.035], at: [0, B.h * 0.97, 0], color: '#ffc53d', surface: 'chrome' }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ shape: 'path', points: [[Math.sin(i * 1.047) * 0.17, B.h * 0.97, Math.cos(i * 1.047) * 0.17, 0.034], [Math.sin(i * 1.047) * 0.2, B.h * 0.97 + 0.14, Math.cos(i * 1.047) * 0.2, 0.014]], color: '#ffc53d', surface: 'chrome', blend: 0.02 })), { shape: 'ball', size: 0.035, at: [0, B.h * 0.97, 0.2], color: a, surface: 'gloss' }],
  'party hat': (B, c, a) => [{ shape: 'cylinder', size: [0.17, 0.32, 0.02], at: [0, B.h + 0.09, 0], round: 0.01, color: a, surface: 'paper' }, { shape: 'ball', size: 0.06, at: [0, B.h + 0.27, 0], color: '#ffffff', surface: 'plush' }],
  mohawk: (B, c, a) => [-1, 0, 1, 2].map((i) => ({ shape: 'path', points: [[0, B.h * (0.9 - Math.abs(i - 0.3) * 0.08), -i * 0.13, 0.07], [0, B.h + 0.2 - Math.abs(i) * 0.05, -i * 0.17, 0.014]], color: a, surface: 'felt', blend: 0.03 })),
  star: (B, c, a) => [{ shape: 'path', points: [[0, B.h * 0.9, 0, 0.014], [0, B.h + 0.14, 0, 0.012]], color: '#c9ced6', surface: 'metal' }, { shape: 'star', size: [0.24, 0.24, 0.08], at: [0, B.h + 0.22, 0], color: a, surface: 'gloss' }],
  halo: (B, c, a) => [{ shape: 'torus', joint: 'ear', size: [0.2, 0.026], at: [0, B.h + 0.16, 0], rot: [12, 0, 0], color: '#ffe27a', surface: { type: 'light', emit: 0.5 } }, { shape: 'ball', size: 0.04, at: [0, B.h * 0.99, 0.05], color: a }],
  unicorn: (B, c, a) => [{ shape: 'path', points: [[0, B.h * 0.82, 0.12, 0.065], [0, B.h + 0.28, 0.2, 0.01]], color: a, surface: 'pearl' }, { shape: 'ball', size: [0.1, 0.12, 0.05], joint: 'ear', at: [B.w * 0.6, B.h * 0.9, 0], rot: [0, 0, -25], color: c, mirror: true }],
};
const tail = { none: () => [], curly: (B, c) => [{ shape: 'path', joint: 'tail', points: [[B.w * 0.6, -B.h * 0.6, -0.15, 0.07], [B.w + 0.2, -B.h * 0.65, -0.15, 0.055], [B.w + 0.26, -B.h * 0.2, -0.15, 0.045], [B.w + 0.1, -B.h * 0.15, -0.15, 0.03]], color: c }], fluffy: (B, c, a) => [{ shape: 'path', joint: 'tail', points: [[B.w * 0.6, -B.h * 0.6, -0.18, 0.07], [B.w + 0.16, -B.h * 0.45, -0.2, 0.14], [B.w + 0.24, B.h * 0.1, -0.18, 0.05]], color: a, surface: 'plush' }], spiky: (B, c, a) => [{ shape: 'path', joint: 'tail', points: [[B.w * 0.6, -B.h * 0.65, -0.15, 0.1], [B.w + 0.3, -B.h * 0.75, -0.18, 0.015]], color: c }, { shape: 'ball', joint: 'tail', size: 0.05, at: [B.w + 0.3, -B.h * 0.75, -0.18], color: a, surface: 'gloss' }] };
const A1 = ['Bo', 'Mi', 'Zu', 'Pa', 'Lo', 'Ki', 'Ta', 'Nu', 'Fi', 'Ro', 'We', 'Du', 'Ja', 'Sa', 'Vi', 'Gu', 'Ol', 'Em', 'Ty', 'Ka'], A2 = ['bo', 'mo', 'zi', 'pip', 'lu', 'nko', 'ddle', 'rra', 'sh', 'ggy', 'by', 'n', 'tik', 'vo', 'ssa', 'mble', 'xi', 'do', 'la', 'ffy'];

export function fromSeed(n) { return fromTraits(traits(n)); }
export function fromTraits(t) {
  const B = { ...bodies[t.body] }, s = surfaces[t.surface], c = main[t.color], a = accents[t.accent], p = paints[t.paint], e = eyes[t.eyes], l = limbs[t.limbs];
  const size = B.shape === 'cylinder' ? [B.w, B.h * 2, B.top] : B.shape === 'box' ? [B.w * 2, B.h * 2, B.d * 2] : [B.w, B.h, B.d], hairy = s === 'shag' ? { type: 'shag', fur: { length: 0.15 } } : s, side = B.shape === 'cylinder' ? (B.w + B.top) / 2 : B.w;
  const fy = B.h * 0.12, big = e === 'big' || e === 'huge', es = { bead: [0.042, 0.055], tiny: [0.028, 0.034], big: [0.07, 0.078], huge: [0.095, 0.105] }[e], gap = Math.min(side * 0.62, 0.3) + (e === 'huge' ? 0.03 : 0);
  const paint = { 'button nose': [], belly: [{ type: 'patch', color: a, at: [0, -B.h * 0.5, B.d], size: [side * 0.62, B.h * 0.42, 0.5], soft: 0.08 }], spots: [{ type: 'spots', color: a, scale: 4.5, amount: 0.34, on: ['body', 'arms'] }], stripes: [{ type: 'stripes', color: a, axis: 'y', scale: 4, amount: 0.38, on: ['body', 'arms', 'legs'] }], dipped: [{ type: 'gradient', color: a, from: 0, to: -B.h * 0.8 }], speckled: [{ type: 'speckle', color: a, scale: 11, amount: 0.7 }], mask: [{ type: 'patch', color: a, at: [0, fy - 0.03, B.d], size: [gap * 1.05, 0.2, 0.6], soft: 0.1 }], socks: [] }[p];
  const dark = ['#4b2e2b', '#2b3a67', '#1f2430'].includes(a), deep = [20, 21, 22, 23, 28].includes(t.color), inkBg = p === 'mask' ? dark : deep || s === 'magma', ink = inkBg ? '#fff6e4' : '#21160f', tip = p === 'socks' ? a : c;
  const L = { noodle: { r: [0.055, 0.05], hand: 'mitten', foot: 'shoe', len: 0.5, leg: 0.32 }, chunky: { r: [0.11, 0.1], hand: 'paw', foot: 'paw', len: 0.48, leg: 0.24 }, stubby: { r: [0.09, 0.085], hand: 'nub', foot: 'nub', len: 0.38, leg: 0.17 }, clawed: { r: [0.085, 0.075], hand: 'claw', foot: 'claw', len: 0.5, leg: 0.26 }, floating: { r: [0.06, 0.055], hand: 'mitten', len: 0.46 } }[l];
  const spec = { id: `n${t.n}`, name: A1[(t.n * 7 + t.body) % 20] + A2[(t.n * 3 + t.color) % 20], about: `No. ${t.n.toLocaleString('en-US')}: ${s}, ${toppers[t.topper]}, ${p}, ${l} limbs`, seed: t.n, surface: hairy,
    body: [{ shape: B.shape, size, ...(B.taper ? { taper: B.taper } : {}), ...(B.round ? { round: B.round } : {}), at: [0, 0, 0], color: c }, ...top[toppers[t.topper]](B, c, a), ...tail[tails[t.tail]](B, c, a), ...(p === 'button nose' ? [{ shape: 'ball', size: [0.034, 0.028, 0.03], at: [0, fy - 0.045, B.d * 0.985], color: a, surface: 'gloss' }] : [])],
    joints: { ear: { pivot: [B.w * 0.5, B.h * 0.75, 0], sway: 2.5 }, tail: { pivot: [B.w * 0.6, -B.h * 0.6, -0.15], sway: 5 } }, paint,
    face: { at: [0, fy], eyes: { style: big ? 'big' : 'bead', size: es, gap, color: big ? (inkBg ? '#2a2f45' : dark ? a : '#3b2a22') : ink, line: ink, lid: c }, mouth: { width: 0.075, y: -0.1 - (e === 'huge' ? 0.05 : big ? 0.03 : 0), color: ink } },
    arms: { at: [side * 0.86, -B.h * 0.16, 0.05], length: L.len, r: L.r, hand: L.hand, color: c, tip } };
  if (cheeks[t.cheeks] === 'blush') spec.face.cheeks = { color: '#ff6f7d', size: 0.055 }; else spec.paint = [...paint, { type: 'speckle', color: ink, scale: 26, amount: 0.7, strength: 0.6, at: [-gap * 0.8, fy - 0.1, B.d], size: [0.07, 0.04, 0.5], mirror: true }];
  if (L.foot) spec.legs = { at: [side * 0.42, -B.h * 0.82, 0], length: L.leg + 0.06, r: L.r.map((r) => r * 1.15), foot: L.foot, color: c, tip }; else spec.states = { ready: { motion: 'float' } };
  return spec;
}
