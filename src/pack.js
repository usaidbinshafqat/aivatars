// Theme packs: one theme in, a matching set of characters out.
// createPack runs the whole thing with any model. The smaller functions are there for agents that take the steps themselves.
import { validate } from './validate.js'; import { buildPrompt, PROMPT, FORMAT, MOLD } from './prompt.js'; import { SURFACES } from './surfaces.js'; import { STATES } from './states.js'; import { PROPS } from './props.js';

export const MAX_PACK = 24;
const EYES = ['bead', 'big', 'glow', 'led'], hex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c), text = (v) => typeof v === 'string' && v.trim() !== '';
export const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'item';
const size = (n) => { const c = Number(n); if (!Number.isInteger(c) || c < 2 || c > MAX_PACK) throw new RangeError(`count must be a whole number from 2 to ${MAX_PACK}`); return c; };

// Step 1. Ask for the shared look and the cast.
export function buildPackPrompt(theme, { count = 5 } = {}) {
  const n = size(count);
  return `You are the art director for a set of ${n} 3D characters on one theme. Answer with one JSON object, the pack plan, and nothing else. Other artists will build one character each and will only see this plan, so make the shared look exact.

Theme: ${theme}

THE PLAN
{"name":"short pack name","about":"one line",
"palette":["#..."],
"surfaces":["..."],
"eyes":"bead",
"look":"...",
"props":{"sharedProp":{...}},
"states":{"sharedState":{...}},
"cast":[{"name":"...","idea":"..."}]}
- palette: 5 to 8 hex colours that belong together, including one light neutral, one dark and one accent. Every character's main colour comes from it, so give enough range for ${n} characters to look different from each other.
- surfaces: 3 to 5 materials the whole set shares, from the list below.
- eyes: one style for everyone: ${EYES.join(', ')}.
- look: 2 to 4 sentences every artist must follow: proportions, limb thickness and colour (arm length 0.45 to 0.6 so hands reach the face), face size in the format's own numbers and placement, how much detail, and one small design detail that every character wears or has.
- props and states: exactly one new state the whole set shares, with one new prop it uses. It must work on any body, so use named hand positions and no joints. Do not reuse a built in name.
- cast: exactly ${n} characters. Each idea is one or two sentences: what it is, its outline, its main colour from the palette, its personality, and a state only it would have. Give every one a clearly different outline: mix tall, wide, round and spiky.

The character format, for the prop, the state and the names of materials:

${FORMAT}
Answer with the JSON object only.`;
}
export function validatePlan(plan, count) {
  const errors = [], bad = (path, message) => errors.push({ path, message });
  if (!plan || typeof plan !== 'object' || Array.isArray(plan)) return { ok: false, errors: [{ path: 'plan', message: 'must be an object' }] };
  if (!text(plan.name)) bad('name', 'must be a short text'); if (!text(plan.look)) bad('look', 'must say what the set shares');
  if (!Array.isArray(plan.palette) || plan.palette.length < 3 || plan.palette.length > 12 || !plan.palette.every(hex)) bad('palette', 'must be a list of 3 to 12 colours such as "#ff8a5c"');
  if (!Array.isArray(plan.surfaces) || !plan.surfaces.length) bad('surfaces', 'must be a list of material names'); else for (const s of plan.surfaces) if (!SURFACES[s]) bad('surfaces', `"${s}" is not available. Use some of: ${Object.keys(SURFACES).join(', ')}`);
  if (!EYES.includes(plan.eyes)) bad('eyes', `must be one of: ${EYES.join(', ')}`);
  if (!Array.isArray(plan.cast) || plan.cast.length < 2 || plan.cast.length > MAX_PACK) bad('cast', `must be a list of 2 to ${MAX_PACK} characters`);
  else { if (count && plan.cast.length !== count) bad('cast', `must have exactly ${count} characters, got ${plan.cast.length}`); const seen = new Set(); plan.cast.forEach((c, i) => { if (!text(c?.name) || !text(c?.idea)) return bad(`cast[${i}]`, 'needs a name and an idea'); const k = slug(c.name); if (seen.has(k)) bad(`cast[${i}].name`, `"${c.name}" is used twice`); seen.add(k); }); }
  for (const k of Object.keys(plan.states ?? {})) if (STATES[k]) bad('states.' + k, 'is built in, so give the shared state a new name');
  for (const k of Object.keys(plan.props ?? {})) if (PROPS[k]) bad('props.' + k, 'is built in, so give the shared prop a new name');
  if (!errors.length) errors.push(...validate({ ...MOLD, props: plan.props ?? {}, states: plan.states ?? {} }).errors);
  return { ok: !errors.length, errors };
}

// Step 2. Ask for one member of the cast.
export function packCharacterPrompt(plan, i) {
  const c = plan.cast[i], state = Object.keys(plan.states ?? {}), prop = Object.keys(plan.props ?? {});
  return `${buildPrompt(`${c.name}. ${c.idea}`)}

This character is one of a matching set called "${plan.name}"${text(plan.about) ? ` (${plan.about})` : ''}. It has to look like the same artist made all of them.
- Name it "${c.name}".
- The first body part's color must be one of these exactly: ${plan.palette.join(', ')}. Take the other colours from the same list too, or from lighter and darker shades of it.
- Main materials: ${plan.surfaces.join(', ')}. Small details may use another.
- face.eyes.style must be "${plan.eyes}".
- The shared look: ${plan.look}
- The rest of the set, so yours has a different outline: ${plan.cast.filter((_, k) => k !== i).map((o) => `${o.name} (${o.idea})`).join(' | ')}${state.length ? `
- These are added for you, so do not write them: state ${state.join(', ')}; prop ${prop.join(', ') || 'none'}. Still add one state of its own.` : ''}

Answer with the JSON object only.`;
}
export function validateMember(plan, spec) {
  const errors = [...validate(spec).errors]; if (errors.length) return { ok: false, errors };
  const main = spec.body[0].color?.toLowerCase(), eyes = spec.face?.eyes?.style ?? 'bead';
  if (!plan.palette.some((c) => c.toLowerCase() === main)) errors.push({ path: 'body[0].color', message: `must be one of the pack colours: ${plan.palette.join(', ')}` });
  if (spec.face && eyes !== plan.eyes) errors.push({ path: 'face.eyes.style', message: `must be "${plan.eyes}", like the rest of the pack` });
  return { ok: !errors.length, errors };
}

// Step 3. Put the pieces together. The shared state and prop go into every character, so each one also works alone.
export function assemblePack(plan, specs, theme = plan.theme) {
  const { name, about, palette, surfaces, eyes, look, props = {}, states = {} } = plan;
  return { id: slug(name), name, about, theme, style: { palette, surfaces, eyes, look }, characters: specs.map((s, i) => ({ ...s, id: slug(plan.cast[i]?.name ?? s.name), name: plan.cast[i]?.name ?? s.name, props: { ...s.props, ...props }, states: { ...s.states, ...states } })) };
}
export function validatePack(pack) {
  if (!text(pack?.name) || !Array.isArray(pack?.characters) || !pack.characters.length) return { ok: false, errors: [{ path: 'pack', message: 'needs a name and a list of characters' }] };
  const errors = pack.characters.flatMap((c, i) => validate(c).errors.map((e) => ({ path: `characters[${i}].${e.path}`, message: e.message }))), ids = pack.characters.map((c) => c?.id);
  ids.forEach((id, i) => { if (!text(id)) errors.push({ path: `characters[${i}].id`, message: 'is missing' }); else if (ids.indexOf(id) !== i) errors.push({ path: `characters[${i}].id`, message: `"${id}" is used twice` }); });
  return { ok: !errors.length, errors };
}

// The whole pack in one prompt and one answer, for copy and paste into any chat. Best with small packs, a long answer can get cut off.
export function buildCrewPrompt(theme, { count = 3 } = {}) {
  const n = size(count), last = 'Answer with the JSON object only.', at = PROMPT.lastIndexOf(last);
  return `${PROMPT.slice(0, at).replace('You answer with one JSON object, a character spec, and nothing else.', 'This time you design a matching set, and answer with one JSON object that holds all of them, and nothing else.')}THE JOB
Design ${n} characters on this theme: ${theme}
They must look like the same artist made all of them, and each must have a clearly different outline: mix tall, wide, round and spiky. Answer in this shape, not with a single character:
{"name":"short pack name","about":"one line","palette":["#..."],"surfaces":["..."],"eyes":"bead","look":"what they all share: proportions, limbs, face, one small detail everyone has","props":{"sharedProp":{...}},"states":{"sharedState":{...}},"characters":[{...},{...}]}
- palette: 5 to 8 hex colours. The first body part of every character uses one of them exactly, and the characters use different ones.
- surfaces: 3 to 5 material names from the list. eyes: one of ${EYES.join(', ')}, and every character uses it as face.eyes.style.
- props and states at the top: exactly one new state they all share, with one new prop it uses. Do not reuse a built in name, and do not repeat it inside the characters.
- characters: exactly ${n} full character specs in the format above, each with its own new state and prop. 12 to 25 parts each.
Write compact JSON on as few lines as you can. If you can make files, put it in one .json file, otherwise answer with the JSON object only.`;
}
export function readCrew(answer, theme) {
  let j; try { j = readJSON(answer); } catch (e) { return { ok: false, errors: [{ path: 'json', message: e.message }] }; }
  if (!Array.isArray(j?.characters) || !j.characters.length) return { ok: false, errors: [{ path: 'characters', message: 'must be a list of characters' }] };
  if (j.style && j.id) { const v = validatePack(j); return v.ok ? { ...v, pack: j } : v; } // a finished pack, such as one from packs/
  const plan = { ...j, cast: j.characters.map((c, i) => ({ name: c?.name ?? `Character ${i + 1}`, idea: c?.about || c?.name || 'unnamed' })) }, v = validatePlan(plan); if (!v.ok) return v;
  const checks = j.characters.map((c) => validateMember(plan, c)), keep = checks.map((c, i) => (c.ok ? i : -1)).filter((i) => i >= 0), errors = checks.flatMap((c, i) => c.errors.map((e) => ({ path: `characters[${i}].${e.path}`, message: e.message })));
  if (!keep.length) return { ok: false, errors }; const failed = plan.cast.filter((_, i) => !checks[i].ok).map((c) => ({ name: c.name, message: 'has problems' }));
  const pack = assemblePack({ ...plan, cast: keep.map((i) => plan.cast[i]) }, keep.map((i) => j.characters[i]), theme); return { ok: true, errors, pack: failed.length ? { ...pack, failed } : pack };
}

// Models like to wrap JSON in prose or a code fence
export function readJSON(answer) { if (typeof answer !== 'string') return answer; const a = answer.indexOf('{'), b = answer.lastIndexOf('}'); if (a < 0 || b < a) throw new SyntaxError('the answer has no JSON object in it'); return JSON.parse(answer.slice(a, b + 1)); }
async function settle(ask, prompt, check, tries, what) {
  let last, errors = []; for (let t = 0; t < tries; t++) {
    const answer = await ask(t ? `${prompt}\n\nYour last answer was:\n${typeof last === 'string' ? last : JSON.stringify(last)}\n\nFix these problems and answer with the full JSON object only:\n${errors.map((e) => `${e.path}: ${e.message}`).join('\n')}` : prompt); last = answer;
    try { const v = readJSON(answer), r = check(v); if (r.ok) return v; errors = r.errors; } catch (e) { errors = [{ path: 'json', message: e.message }]; }
  }
  throw Object.assign(new Error(`${what} still had problems after ${tries} tries: ${errors.slice(0, 3).map((e) => `${e.path} ${e.message}`).join('; ')}`), { errors });
}
// ask(prompt) calls your model and returns its text, or an already parsed object.
// A character that never comes out right is left out and listed in "failed", so one bad answer does not cost the whole pack.
export async function createPack(theme, { ask, count = 5, tries = 3, parallel = 4, onProgress } = {}) {
  if (typeof ask !== 'function') throw new TypeError('createPack needs ask: a function that sends a prompt to your model and returns the answer'); if (!text(theme)) throw new TypeError('createPack needs a theme'); const n = size(count);
  const plan = await settle(ask, buildPackPrompt(theme, { count: n }), (p) => validatePlan(p, n), tries, 'The pack plan'); onProgress?.({ step: 'plan', plan, done: 0, total: n });
  const specs = Array(n), failed = []; let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, n)) }, async () => { while (next < n) { const i = next++, name = plan.cast[i].name; try { specs[i] = await settle(ask, packCharacterPrompt(plan, i), (s) => validateMember(plan, s), tries, name); } catch (e) { failed.push({ name, message: e.message }); } onProgress?.({ step: 'character', name, ok: !!specs[i], done: ++done, total: n }); } }));
  const keep = plan.cast.map((_, i) => i).filter((i) => specs[i]); if (!keep.length) throw Object.assign(new Error(`No character could be made: ${failed[0].message}`), { failed });
  const pack = assemblePack({ ...plan, cast: keep.map((i) => plan.cast[i]) }, keep.map((i) => specs[i]), theme); return failed.length ? { ...pack, failed } : pack;
}
