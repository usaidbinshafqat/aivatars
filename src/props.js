// Built-in objects, written in the same part language as characters. Specs can add their own under `props`.
// The origin is the grip point. `on` is where it goes unless a state says otherwise.
const steel = '#c9ced6', dark = '#23262d';
export const PROPS = {
  laptop: { on: 'lap', surface: 'satin', parts: [
    { shape: 'box', size: [0.62, 0.03, 0.42], round: 0.012, separate: true, color: '#b9bec7' },
    { shape: 'box', size: [0.54, 0.012, 0.22], at: [0, 0.018, -0.05], round: 0.005, color: '#3a3e46', surface: 'rubber' },
    { shape: 'box', size: [0.62, 0.42, 0.026], at: [0, 0.2, 0.27], rot: [16, 0, 0], round: 0.012, color: '#dfe3ea', separate: true },
    { shape: 'ball', size: [0.035, 0.035, 0.012], at: [0, 0.21, 0.292], rot: [16, 0, 0], color: '#ffffff', surface: 'light' } ] },
  envelope: { on: 'left', at: [0.18, -0.07, 0.05], rot: [0, 0, -5], scale: 0.88, surface: 'paper', parts: [
    { shape: 'box', size: [0.5, 0.34, 0.035], round: 0.012, color: '#fff8ea' },
    { shape: 'path', points: [[-0.23, 0.15, 0.02, 0.007], [0, -0.02, 0.026, 0.007], [0.23, 0.15, 0.02, 0.007]], smooth: false, color: '#c9b795', surface: 'felt' },
    { shape: 'cylinder', size: [0.046, 0.03], at: [0, -0.02, 0.025], rot: [90, 0, 0], round: 0.012, color: '#d3232f', surface: 'gloss' } ] },
  trophy: { on: 'right', at: [0, 0.2, 0.04], surface: { type: 'chrome', rough: 0.24, metal: 0.7, glow: 0.12 }, parts: [
    { shape: 'cylinder', size: [0.09, 0.2, 0.16], at: [0, 0.13, 0], round: 0.03, color: '#ffc53d' },
    { shape: 'torus', size: [0.143, 0.02], at: [0, 0.225, 0], color: '#ffc53d' },
    { shape: 'cylinder', size: [0.13, 0.01], at: [0, 0.232, 0], color: '#a86a0c', surface: 'satin' },
    { shape: 'cylinder', size: [0.03, 0.14], at: [0, -0.02, 0], round: 0.01, color: '#ffc53d', blend: 0.05 },
    { shape: 'cylinder', size: [0.1, 0.05, 0.08], at: [0, -0.1, 0], round: 0.012, color: '#ffc53d', blend: 0.03 },
    { shape: 'torus', size: [0.065, 0.016], at: [0.16, 0.15, 0], rot: [90, 0, 0], color: '#ffc53d', blend: 0.01, mirror: true } ] },
  wrench: { on: 'left', at: [0, -0.07, 0.09], rot: [0, 0, -24], scale: 0.9, surface: 'metal', parts: [
    { shape: 'box', size: [0.07, 0.42, 0.045], round: 0.02, color: steel },
    { shape: 'cylinder', size: [0.095, 0.055], at: [0, 0.24, 0], rot: [90, 0, 0], round: 0.015, color: steel, blend: 0.04 },
    { shape: 'cylinder', size: [0.075, 0.055], at: [0, -0.22, 0], rot: [90, 0, 0], round: 0.015, color: steel, blend: 0.04 },
    { shape: 'box', size: [0.075, 0.16, 0.2], at: [0, 0.32, 0], cut: true, blend: 0.005 },
    { shape: 'cylinder', size: [0.035, 0.2], at: [0, -0.22, 0], rot: [90, 0, 0], cut: true, blend: 0.005 } ] },
  pillow: { on: 'pillow', surface: { type: 'plush', fur: { length: 0.02 } }, parts: [
    { shape: 'box', size: [0.95, 0.3, 0.6], round: 0.14, color: '#a9c4f2' },
    { shape: 'ball', size: [0.4, 0.2, 0.3], color: '#a9c4f2', blend: 0.15 },
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ shape: 'ball', size: 0.06, at: [x * 0.46, 0, z * 0.27], color: '#8fb0ea', blend: 0.1 })) ] },
  headset: { on: 'ears', surface: 'vinyl', parts: [
    { shape: 'path', points: [[-1.05, 0, 0, 0.07], [-0.96, 0.55, 0, 0.075], [-0.55, 1.0, 0, 0.08], [0, 1.16, 0, 0.085], [0.55, 1.0, 0, 0.08], [0.96, 0.55, 0, 0.075], [1.05, 0, 0, 0.07]], color: '#1f5f6b' },
    { shape: 'cylinder', size: [0.26, 0.2], at: [1.08, 0, 0], rot: [0, 0, 90], round: 0.07, color: '#2b7e8c', mirror: true, blend: 0.03 },
    { shape: 'path', points: [[1.1, -0.15, 0.1, 0.03], [1.0, -0.5, 0.6, 0.03], [0.6, -0.62, 0.98, 0.03]], color: dark },
    { shape: 'ball', size: [0.1, 0.07, 0.07], at: [0.56, -0.62, 1.0], color: dark, blend: 0.03 } ] },
  mug: { on: 'right', at: [-0.02, 0.05, 0.08], surface: 'ceramic', parts: [
    { shape: 'cylinder', size: [0.12, 0.24], round: 0.025, color: '#f3efe6' },
    { shape: 'torus', size: [0.108, 0.013], at: [0, 0.12, 0], color: '#f3efe6' },
    { shape: 'torus', size: [0.07, 0.02], at: [0.14, 0, 0], rot: [90, 0, 0], color: '#f3efe6', blend: 0.02 },
    { shape: 'cylinder', size: [0.1, 0.014], at: [0, 0.118, 0], color: '#3d2114', surface: 'gloss' } ] },
  magnifier: { on: 'right', at: [0, 0.14, 0.1], surface: 'metal', parts: [
    { shape: 'torus', size: [0.15, 0.024], at: [0, 0.18, 0], rot: [90, 0, 0], color: '#d8b25c' },
    { shape: 'cylinder', size: [0.028, 0.24], at: [0, -0.1, 0], round: 0.02, color: '#6b3d22', surface: 'wood' },
    { shape: 'ball', size: [0.145, 0.145, 0.03], at: [0, 0.18, 0], color: '#cfeaff', surface: 'glass' } ] },
  book: { on: 'front', surface: 'satin', parts: [ { shape: 'box', size: [0.25, 0.33, 0.025], at: [0.123, 0, 0.02], rot: [0, 16, 0], round: 0.01, color: '#c8323f', mirror: true, separate: true }, { shape: 'box', size: [0.225, 0.31, 0.04], at: [0.118, 0.018, -0.014], rot: [0, 16, 0], round: 0.006, color: '#fff7e6', surface: 'paper', mirror: true, separate: true }, { shape: 'cylinder', size: [0.02, 0.33], at: [0, 0, 0.048], round: 0.008, color: '#8e1f2c' }, { shape: 'star', size: [0.12, 0.12, 0.02], at: [0.125, 0.01, 0.036], rot: [0, 16, 0], color: '#ffd130', separate: true } ] },
  flag: { on: 'right', at: [0, 0.2, 0], surface: 'felt', parts: [
    { shape: 'cylinder', size: [0.016, 0.8], color: '#e8ddc8', surface: 'wood' },
    { shape: 'polygon', outline: [[-1, 1], [1, 0], [-1, -1]], size: [0.36, 0.26, 0.03], at: [0.19, 0.27, 0], color: '#ff5a4e' } ] },
  balloon: { on: 'right', at: [0, 0.62, 0], motion: 'float', surface: 'gloss', parts: [
    { shape: 'egg', size: [0.24, 0.29, 0.24], taper: -0.22, at: [0, 0.2, 0], color: '#ff4d6d' },
    { shape: 'path', points: [[0, -0.1, 0, 0.006], [0.03, -0.35, 0, 0.006], [0, -0.62, 0, 0.006]], color: '#ffffff', surface: 'felt' } ] },
  zzz: { on: 'dream', at: [0, 0, 0], motion: 'float', surface: { type: 'light', emit: 0.5 }, parts: [0, 1, 2].map((i) => {
    const s = 0.07 + i * 0.028, x = i * 0.17, y = i * 0.17, r = 0.014 + i * 0.004;
    return { shape: 'path', smooth: false, points: [[x - s, y + s, 0, r], [x + s, y + s, 0, r], [x - s, y - s, 0, r], [x + s, y - s, 0, r]], color: '#bcd0ff', blend: 0.001 };
  }) },
  question: { on: 'float', at: [0.72, 0.8, 0.1], motion: 'float', surface: { type: 'light', emit: 0.5 }, parts: [
    { shape: 'path', points: [[-0.1, 0.12, 0, 0.032], [0, 0.22, 0, 0.032], [0.11, 0.12, 0, 0.032], [0.03, 0.02, 0, 0.032], [0, -0.08, 0, 0.032]], color: '#ffd166' },
    { shape: 'ball', size: 0.042, at: [0, -0.2, 0], color: '#ffd166', blend: 0.001 } ] },
  exclaim: { on: 'float', at: [0.7, 0.8, 0.1], motion: 'float', surface: { type: 'light', emit: 0.5 }, parts: [
    { shape: 'path', points: [[0, 0.24, 0, 0.05], [0, -0.02, 0, 0.026]], color: '#ff6b5e' }, { shape: 'ball', size: 0.042, at: [0, -0.14, 0], color: '#ff6b5e', blend: 0.001 } ] },
};
