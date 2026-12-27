// The nine shared states. Hands and feet use named anchors, so one pose fits any body.
// A spec can override any field, or add new states with `extends`.
export const STATES = {
  ready:     { label: 'Ready', hands: { right: 'wave', left: 'rest' }, mouth: 'smile', turn: [0, 6, 2], motion: 'wave' },
  idle:      { label: 'Idle', hands: { right: 'rest', left: 'rest' }, eyes: 'open', mouth: 'rest', gaze: [0, 0], turn: [0, 0, 0], head: [0, 0, 0], motion: 'idle' },
  thinking:  { label: 'Thinking', hands: { left: 'chin', right: 'hip' }, mouth: 'smirk', gaze: [0.6, 0.7], turn: [0, 10, -5], head: [-6, 10, -6], motion: 'sway' },
  working:   { label: 'Working', hands: { left: 'keys', right: 'keys' }, legs: 'sit', mouth: 'smile', gaze: [0.1, -0.7], turn: [3, 12, 0], head: [9, 4, 0], props: ['laptop'], motion: 'type' },
  needsYou:  { label: 'Needs you', hands: { right: 'up', left: 'belly' }, mouth: 'open', eyes: 'wide', turn: [0, 4, 4], head: [0, 0, 5], props: ['envelope'], motion: 'beckon' },
  done:      { label: 'Done', hands: { right: 'up', left: 'cheer' }, legs: 'jump', eyes: 'happy', mouth: 'grin', move: [0, 0.06, 0], zoom: 0.92, turn: [-4, 8, -10], head: [-6, 0, 4], props: ['trophy'], motion: 'bounce' },
  error:     { label: 'Error', hands: { right: 'brow', left: 'belly' }, eyes: 'sad', mouth: 'wobble', gaze: [0, -0.4], turn: [4, -4, -3], head: [8, 0, -5], props: ['wrench'], motion: 'shiver' },
  sleeping:  { label: 'Sleeping', hands: { right: 'tuck', left: 'tuck' }, legs: 'curl', eyes: 'closed', mouth: 'rest', lie: 1, props: ['pillow', 'zzz'], motion: 'sleep' },
  listening: { label: 'Listening', hands: { right: 'ear', left: 'rest' }, mouth: 'smile', gaze: [-0.5, 0.2], turn: [0, -8, 5], head: [0, -6, 9], props: ['headset'], motion: 'nod' },
};
export const EYES = {
  open: { open: 1 }, wide: { open: 1.18 }, squint: { open: 0.55 }, sad: { open: 0.88, brow: 1 }, angry: { open: 0.8, brow: -1 },
  happy: { open: 0, happy: 1 }, closed: { open: 0, shut: 1 }, wink: { open: 1, wink: 1 },
};
export const MOUTHS = { // w width, c curve (+ smile), o open, v wave, k skew
  smile: { w: 1, c: 1 }, grin: { w: 1.25, c: 0.75, o: 1 }, open: { w: 0.8, c: 0.45, o: 0.75 }, o: { w: 0.42, c: 0, o: 0.8 }, flat: { w: 0.8, c: 0 },
  frown: { w: 0.85, c: -0.8 }, wobble: { w: 0.95, c: -0.35, v: 1 }, smirk: { w: 0.8, c: 0.6, k: 0.6 }, rest: { w: 0.6, c: 0.55 },
};
export const LEGS = ['stand', 'sit', 'jump', 'curl', 'tiptoe'];
export const ANCHORS = ['rest', 'wave', 'up', 'cheer', 'out', 'hip', 'chin', 'cheek', 'mouth', 'brow', 'ear', 'belly', 'front', 'keys', 'tuck', 'hold'];
export const MOTIONS = ['idle', 'wave', 'sway', 'type', 'beckon', 'bounce', 'shiver', 'sleep', 'nod', 'float', 'dance'];
export const EYE_NAMES = Object.keys(EYES), MOUTH_NAMES = Object.keys(MOUTHS);
