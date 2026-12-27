// Pure gaze helpers for cursor and typing eye tracking, with no DOM or platform listeners.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)) + 0;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const modeOf = (m) => (m === 'typing' ? 'typing' : 'cursor');

export function gazeFromTyping(progress, { y = -0.45, span = 0.85, head = 1 } = {}) {
  if (progress == null || progress === '') return null;
  const n = Number(progress); if (!Number.isFinite(n)) return null;
  const p = clamp(n, 0, 1), s = clamp(num(span, 0.85), 0, 1);
  return { x: clamp((p * 2 - 1) * s, -1, 1), y: clamp(num(y, -0.45), -1, 1), mode: 'typing', head: clamp(num(head, 1), 0, 1) };
}

export function gazeFromPoint(point, origin, range = 320) {
  const px = Array.isArray(point) ? point[0] : point?.clientX ?? point?.x, py = Array.isArray(point) ? point[1] : point?.clientY ?? point?.y;
  const ox = Array.isArray(origin) ? origin[0] : origin?.left !== undefined ? origin.left + (origin.width ?? 0) / 2 : origin?.x;
  const oy = Array.isArray(origin) ? origin[1] : origin?.top !== undefined ? origin.top + (origin.height ?? 0) / 2 : origin?.y;
  const [rx, ry] = Array.isArray(range) ? range : [range, range];
  const sx = Math.max(1, num(rx, 320)), sy = Math.max(1, num(ry, sx));
  return { x: clamp((num(px, 0) - num(ox, 0)) / sx, -1, 1), y: clamp(-(num(py, 0) - num(oy, 0)) / sy, -1, 1), mode: 'cursor', head: 1 };
}

export function parseGaze(text) {
  if (typeof text !== 'string') return null;
  const s = text.trim(); if (!s || /^(none|off|null)$/i.test(s)) return null;
  if (s[0] === '{' || s[0] === '[') { try { return normalizeGaze(JSON.parse(s)); } catch { return null; } }
  if (/^typing:/i.test(s)) { const p = Number(s.slice(7)); return Number.isFinite(p) ? gazeFromTyping(p) : null; }
  const parts = s.split(/[\s,]+/), x = Number(parts[0]), y = parts[1] !== undefined ? Number(parts[1]) : 0;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const mode = parts[2] === 'typing' ? 'typing' : 'cursor', head = parts[3] !== undefined ? Number(parts[3]) : 1;
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), mode, head: clamp(num(head, 1), 0, 1) };
}

export function normalizeGaze(a, b, opts) {
  if (a == null || a === '' || a === false) return null;
  if (typeof a === 'string') return parseGaze(a);
  if (typeof a === 'number') {
    if (!Number.isFinite(a)) return null;
    const o = typeof b === 'object' && b ? b : opts;
    const y = typeof b === 'number' ? b : 0;
    return { x: clamp(a, -1, 1), y: clamp(num(y, 0), -1, 1), mode: modeOf(o?.mode), head: clamp(num(o?.head, 1), 0, 1) };
  }
  if (Array.isArray(a)) {
    if (!a.length || !Number.isFinite(Number(a[0]))) return null;
    const o = b && typeof b === 'object' ? b : opts;
    return { x: clamp(num(Number(a[0]), 0), -1, 1), y: clamp(num(Number(a[1] ?? 0), 0), -1, 1), mode: modeOf(o?.mode ?? a[2]), head: clamp(num(o?.head, 1), 0, 1) };
  }
  if (typeof a === 'object') {
    if ('progress' in a) return gazeFromTyping(a.progress, a);
    if (!Number.isFinite(Number(a.x ?? 0)) && !Number.isFinite(Number(a.y ?? 0))) return null;
    const o = b && typeof b === 'object' ? b : opts;
    return { x: clamp(num(Number(a.x ?? 0), 0), -1, 1), y: clamp(num(Number(a.y ?? 0), 0), -1, 1), mode: modeOf(a.mode ?? o?.mode), head: clamp(num(a.head ?? o?.head, 1), 0, 1) };
  }
  return null;
}
