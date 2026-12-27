// <ai-avatar seed="42" state="thinking"></ai-avatar>
import { Avatar } from './avatar.js'; import { getStage } from './stage.js'; import { fromSeed } from './seed.js'; import { validate } from './validate.js'; import { validateItem, findItem } from './items.js'; import { normalizeGaze, gazeFromTyping } from './gaze.js';

// One loop shares the GPU between every avatar on screen and slows down before the page does.
const live = new Set(), builds = []; let raf = 0, last = 0, per = 3, slow = 0;
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
function tick(now) {
  raf = 0; const gap = now - last; last = now;
  if (gap < 200) { slow = slow * 0.9 + gap * 0.1; if (slow > 30 && per > 1) per -= 0.25; else if (slow < 20 && per < 6) per += 0.05; }
  const job = builds.shift(); if (job) job();
  const due = [...live].filter((e) => e.avatar && e.visible && (e.dirty || (e.playing && !calm?.matches))).sort((a, b) => (b.dirty - a.dirty) || (a.drawn - b.drawn)).slice(0, Math.max(1, Math.floor(per)));
  for (const e of due) e.draw(now);
  if (builds.length || [...live].some((e) => e.visible && e.avatar && (e.dirty || (e.playing && !calm?.matches)))) wake();
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

export class AvatarElement extends (globalThis.HTMLElement ?? class {}) {
  static observedAttributes = ['src', 'seed', 'state', 'paused', 'hold', 'transition', 'gaze'];
  constructor() { super(); this.visible = false; this.dirty = true; this.drawn = 0; this.angle = 0; this._gaze = null; const r = this.attachShadow({ mode: 'open' }); r.innerHTML = '<style>:host{display:inline-block;width:240px;aspect-ratio:1}canvas{width:100%;height:100%;display:block}</style><canvas role="img"></canvas>'; this.canvas = r.querySelector('canvas'); }
  // seconds a change of pose takes, 0.8 unless you say otherwise
  get transition() { const v = this.getAttribute('transition'), n = Number(v); return v && n >= 0 ? Math.min(n, 10) : 0.8; } set transition(v) { this.setAttribute('transition', v); }
  get playing() { return !this.hasAttribute('paused'); }
  get states() { return this.avatar ? Object.entries(this.avatar.states).map(([id, s]) => ({ id, label: s.label })) : []; }
  get state() { return this.getAttribute('state') ?? 'ready'; } set state(v) { this.setAttribute('state', v); }
  get spec() { return this._spec; } set spec(s) { this.load(s); }
  // Live eye tracking target in [-1, 1], or null to return to the state's own gaze.
  get gaze() { return this._gaze; } set gaze(v) { this.look(v); }
  look(a, b, opts) { this._gaze = normalizeGaze(a, b, opts); if (this.avatar && !this.stale) { this.avatar.look(this._gaze); if (!this.playing || calm?.matches) this.avatar.settle(); } this.dirty = true; wake(); }
  lookTyping(progress, opts) { this.look(gazeFromTyping(progress, opts)); }
  // An item name such as "chai", or an item object. null goes back to what the file says, "none" empties the hands.
  get hold() { return this._hold ?? this.getAttribute('hold') ?? this._spec?.hold ?? null; }
  set hold(v) { if (v && typeof v === 'object') { const r = validateItem(v); if (!r.ok) return this.fail(r.errors.map((e) => ({ ...e, path: 'hold.' + e.path }))); this._hold = v; this.give(); } else { this._hold = null; if (v == null) this.removeAttribute('hold'); else this.setAttribute('hold', v); this.give(); } }
  give() { const h = this.hold; if (this.avatar && !this.stale) { this.avatar.give(h); if (!this.playing || calm?.matches) this.avatar.settle(); this.name(); } this.dirty = true; wake(); }
  connectedCallback() {
    live.add(this); this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.dirty ||= this.visible; if (this.visible) this.build(); wake(); }, { rootMargin: '120px' }); this.io.observe(this);
    this.ro = new ResizeObserver(() => { this.dirty = true; wake(); }); this.ro.observe(this);
  }
  disconnectedCallback() { live.delete(this); this.io.disconnect(); this.ro.disconnect(); this.avatar?.dispose(); this.avatar = null; }
  attributeChangedCallback(k, a, b) {
    if (a === b) return;
    if (k === 'seed' && b) this.load(fromSeed(b)); else if (k === 'src' && b) fetch(b).then((r) => r.json()).then((s) => this.load(pick(s, b))).catch((e) => this.fail([{ path: 'src', message: String(e) }]));
    else if (k === 'hold') { if (b != null) this._hold = null; if (b && b !== 'none' && !this._spec?.props?.[b] && !findItem(b)) this.fail([{ path: 'hold', message: `"${b}" is not one of the ready made items. Pass an item object to the hold property instead` }]); this.give(); }
    else if (k === 'gaze') { this.look(b); }
    else if (k === 'transition') { if (this.avatar) this.avatar.transition = this.transition; }
    else if (k === 'state') { if (this.avatar) { this.avatar.setState(this.avatar.states[b] ? b : 'ready', { instant: !this.playing || calm?.matches || !this.transition }); this.name(); } this.dirty = true; wake(); } else { this.dirty = true; wake(); }
  }
  fail(errors) { this.dispatchEvent(new CustomEvent('invalid', { detail: errors })); }
  load(s) { const v = validate(s); if (!v.ok) { this.fail(v.errors); return v; } this._spec = s; this.stale = true; if (this.visible) this.build(); return v; }
  build() {
    if (!this._spec || !this.stale || this.queued) return; this.queued = true;
    builds.push(() => { this.queued = false; if (!this.isConnected || !this.stale) return; this.stale = false; const old = this.avatar;
      try { const w = this.clientWidth || 240; this.avatar = new Avatar(this._spec, { quality: Number(this.getAttribute('quality')) || (w < 150 ? 0.45 : w < 260 ? 0.65 : 1), transition: this.transition }); old?.dispose(); this.avatar.give(this.hold); this.avatar.setState(this.avatar.states[this.state] ? this.state : 'ready', { instant: true }); if (this._gaze) this.avatar.look(this._gaze); this.avatar.settle(); this.dirty = true; this.name(); this.dispatchEvent(new CustomEvent('ready')); }
      catch (e) { this.avatar = old; this.fail([{ path: 'spec', message: e.message }]); } }); wake();
  }
  name() { this.canvas.setAttribute('aria-label', `${this._spec.name}, ${this.avatar.st.label}${this.avatar.held ? `, holding ${this.avatar.held.d.label ?? 'something'}` : ''}`); }
  draw(now) {
    const c = this.canvas, d = Math.min(globalThis.devicePixelRatio || 1, 2), w = Math.max(16, Math.min(1024, Math.round(this.clientWidth * d))), h = Math.max(16, Math.min(1024, Math.round(this.clientHeight * d))); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (this.playing && !calm?.matches) { let dt = Math.min((now - (this.drawn || now)) / 1000, 0.1); while (dt > 0) { this.avatar.update(Math.min(dt, 0.034)); dt -= 0.034; } } else this.avatar.settle();
    getStage().draw(this.avatar, c, { supersample: d >= 2 ? 1.25 : 1.75, angle: this.angle }); this.dirty = false; this.drawn = now;
  }
  // PNG with a clear background, in any state
  async snapshot({ size = 1024, state = this.state, background } = {}) { return toBlob(renderStill(this.avatar, state, size, background)); }
  // Every state in one image, plus where each one sits
  async sheet({ cell = 384, columns = 4, background } = {}) { return spriteSheet(this.avatar, { cell, columns, background }); }
  turn(rad) { this.angle = rad; this.dirty = true; wake(); }
}
// src="pack.json#name" picks one character out of a pack, and a pack on its own shows the first
const pick = (s, url) => { if (!Array.isArray(s?.characters)) return s; const id = decodeURIComponent(url.split('#')[1] ?? ''), c = id ? s.characters.find((x) => x.id === id) : s.characters[0]; if (!c) throw new Error(`no character "${id}" in this pack`); return c; };
const toBlob = (c) => new Promise((r) => c.toBlob(r, 'image/png'));
export function renderStill(avatar, state, size, background) {
  const keep = avatar.state, still = document.createElement('canvas'); still.width = still.height = size; avatar.setState(state, { instant: true }); avatar.settle(); getStage().draw(avatar, still, { supersample: size > 1024 ? 1 : 2 });
  if (keep !== state && avatar.states[keep]) { avatar.setState(keep, { instant: true }); avatar.settle(); }
  if (background) { const x = still.getContext('2d'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = background; x.fillRect(0, 0, size, size); } return still;
}
export async function spriteSheet(avatar, { cell = 384, columns = 4, background } = {}) {
  const names = Object.keys(avatar.states), c = document.createElement('canvas'), map = {}; c.width = cell * columns; c.height = cell * Math.ceil(names.length / columns); const x = c.getContext('2d');
  names.forEach((n, i) => { const at = { x: (i % columns) * cell, y: Math.floor(i / columns) * cell, w: cell, h: cell }; x.drawImage(renderStill(avatar, n, cell, background), at.x, at.y); map[n] = at; }); return { blob: await toBlob(c), map };
}
export function define(tag = 'ai-avatar') { if (globalThis.customElements && !customElements.get(tag)) customElements.define(tag, AvatarElement); }
define();
