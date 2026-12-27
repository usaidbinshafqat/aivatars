import fs from 'node:fs'; import assert from 'node:assert/strict'; import { execSync } from 'node:child_process';
execSync('npx esbuild src/index.js --bundle --format=esm --platform=node --outfile=out/node.mjs --log-level=error');
const M = await import(new URL('../out/node.mjs', import.meta.url));
for (const f of fs.readdirSync('characters')) { const s = JSON.parse(fs.readFileSync('characters/' + f)), v = M.validate(s); assert.ok(v.ok, f + ' ' + JSON.stringify(v.errors)); if (f[0] !== '_') { const own = Object.keys(s.states).filter((k) => !M.STATES[k]); assert.ok(own.length, f + ' has its own state'); } }
// one-to-one: multiplier coprime with the number of combinations, and enough combinations
const gcd = (a, b) => (b ? gcd(b, a % b) : a); assert.equal(gcd(618033989, M.COMBINATIONS), 1); assert.ok(M.COMBINATIONS >= M.MAX_SEED);
const seen = new Set(), looks = new Set(); for (let i = 0; i < 60000; i++) { const n = i < 30000 ? i + 1 : 1 + Math.floor(Math.random() * 1e9), t = M.traits(n), k = Object.values(t).slice(1).join(); if (i >= 30000 && seen.has(n)) continue; seen.add(n); const s = M.fromSeed(n); if (i % 40 === 0) { const v = M.validate(s); assert.ok(v.ok, n + JSON.stringify(v.errors)); } const { id, name, about, seed, ...look } = s; looks.add(JSON.stringify(look)); }
assert.equal(looks.size, seen.size, `every number looks different: ${looks.size} of ${seen.size}`);
// changing any single trait always changes the look
const look = (t) => { const { id, name, about, seed, ...l } = M.fromTraits(t); return JSON.stringify(l); };
for (let i = 0; i < 4000; i++) { const t = M.traits(1 + Math.floor(Math.random() * 1e9)), a = look(t); for (const [k, v] of Object.entries(M.axes)) assert.notEqual(a, look({ ...t, [k]: (t[k] + 1 + Math.floor(Math.random() * (v.length - 1))) % v.length }), `trait ${k} has no effect in ${JSON.stringify(t)}`); }
const forms = { name: 'a', body: [{ shape: 'ball', size: 0.4 }], scatter: { shape: 'ball', size: [0.01], count: 5 }, states: { a: { hands: { left: [0.1, 0, 0.4], right: { at: [0, 0, 0.5], offset: [0, 0.1, 0] } } }, b: { hands: { left: 'hip', right: { at: 'cheek' } } } } }; assert.deepEqual(M.validate(forms).errors, []); assert.equal(M.validate({ ...forms, states: { a: { hands: { left: [1, 2] } } } }).ok, false);
const bad = M.validate({ name: '', body: [{ shape: 'blob' }], states: { x: { hands: { right: 'nose' }, props: ['sword'] } } }); assert.equal(bad.ok, false); assert.ok(bad.errors.length >= 5); for (const x of [null, 5, [], { name: 'a', body: 3 }, { name: 'a', body: [null], paint: [null], scatter: [null], states: { a: null }, props: { b: null }, face: 3 }]) assert.equal(M.validate(x).ok, false);
// packs, with a stand-in model: a bad first answer is repaired, a hopeless character is left out
{
  const plan = { name: 'Test Crew', about: 'x', palette: ['#aa3322', '#eeddcc', '#223344'], surfaces: ['clay'], eyes: 'bead', look: 'round', props: { pennant: { on: 'right', parts: [{ shape: 'ball', size: 0.1, color: '#ffffff' }] } }, states: { cheer: { label: 'Cheer', props: ['pennant'] } }, cast: [{ name: 'Ann', idea: 'a' }, { name: 'Bo', idea: 'b' }, { name: 'Cy', idea: 'c' }] };
  const good = { ...M.MOLD, body: [{ ...M.MOLD.body[0], color: '#AA3322' }] }, calls = {};
  const ask = async (q) => { if (q.startsWith('You are the art director')) { calls.plan = (calls.plan ?? 0) + 1; return calls.plan === 1 ? JSON.stringify({ ...plan, palette: ['red'] }) : 'Here you go ```json\n' + JSON.stringify(plan) + '\n```'; } const who = /Name it "(\w+)"/.exec(q)[1]; calls[who] = (calls[who] ?? 0) + 1; if (who === 'Cy') return 'no'; if (who === 'Bo' && calls.Bo === 1) return { ...good, body: M.MOLD.body }; if (who === 'Bo') assert.match(q, /must be one of the pack colours/); return good; };
  const pack = await M.createPack('test', { ask, count: 3 }); assert.deepEqual(calls, { plan: 2, Ann: 1, Bo: 2, Cy: 3 }); assert.deepEqual(pack.characters.map((c) => c.id), ['ann', 'bo']); assert.equal(pack.failed[0].name, 'Cy'); assert.ok(M.validatePack(pack).ok); assert.ok(pack.characters.every((c) => c.states.cheer && c.props.pennant)); assert.equal(M.validatePack({ name: 'x', characters: [good, good] }).ok, false);
  await assert.rejects(M.createPack('x', { ask, count: 1 }), /count/); await assert.rejects(M.createPack('x', {}), /ask/); await assert.rejects(M.createPack('x', { ask: async () => 'no', count: 3, tries: 1 }), /plan/);
}
{ // one prompt, one pasted answer
  assert.match(M.buildCrewPrompt('x', { count: 4 }), /exactly 4 full character specs/); const p = JSON.parse(fs.readFileSync('packs/retro-desk.json')), crew = { name: 'C', about: 'x', ...p.style, props: { pennant: { on: 'right', parts: [{ shape: 'ball', size: 0.1, color: '#ffffff' }] } }, states: { cheer: { props: ['pennant'] } }, characters: p.characters.slice(0, 3) };
  const r = M.readCrew('Sure!\n```json\n' + JSON.stringify(crew) + '\n```', 't'); assert.deepEqual(r.errors, []); assert.ok(M.validatePack(r.pack).ok); assert.ok(r.pack.characters.every((c) => c.states.cheer)); assert.equal(M.readCrew({ ...crew, characters: [crew.characters[0], { ...crew.characters[1], body: [{ shape: 'blob' }] }, crew.characters[2]] }).pack.characters.length, 2);
  for (const x of ['hello', JSON.stringify(crew).slice(0, 900), {}, { characters: [null] }, { ...crew, palette: 3 }]) assert.equal(M.readCrew(x).ok, false); assert.ok(M.readCrew(p).ok);
}
{ // answers that got damaged on the way
  const s = JSON.parse(fs.readFileSync('characters/dragon.json')), flat = JSON.stringify(s), nice = JSON.stringify(s, null, 2), md = nice.split('\n').map((l) => l.replace(/^ /, '&#x20;')).join('\\\n'), fence = '```';
  const copies = { md, twice: md.replaceAll('&', '&amp;'), oneLine: nice.replace(/\n\s*/g, '\\ '), escaped: nice.replace(/[[\]_#-]/g, '\\$&'), nbsp: nice.replaceAll('  ', '\u00a0 '), curly: nice.replace(/"([^"]*)"/g, '\u201c$1\u201d'), html: flat.replaceAll('"', '&quot;'), quoted: JSON.stringify(flat), commas: nice.replace(/([}\]"\d])\n/g, '$1,\n').replace(/,,/g, ','), comments: nice.replace('{', '{ // the dragon'), quote: nice.replace(/^/gm, '> '), prose: `Here is {your dragon}:\n${fence}json\n${nice}\n${fence}\nWant a {friend} for it?`, both: `Sure!\n${md}\nEnjoy!`, python: flat.replaceAll('true', 'True') };
  for (const [k, v] of Object.entries(copies)) assert.deepEqual(M.readJSON(v), s, k); assert.deepEqual(M.readJSON(flat), s); const odd = { name: 'a // b, }', about: 'x &amp; y \\ "z"\nnew' }; assert.deepEqual(M.readJSON(JSON.stringify(odd)), odd);
  for (const x of [nice.slice(0, 2000), md.slice(0, 3000)]) assert.throws(() => M.readJSON(x), /stops before the end/); for (const x of ['hello', '', '{', '}{', '{ nope }']) assert.throws(() => M.readJSON(x), SyntaxError);
  const item = JSON.stringify({ label: 'Kite', parts: [{ shape: 'ball', size: 0.1 }] }, null, 2).replace(/\n/g, '\\\n'); assert.ok(M.readItem(item).ok); const p = fs.readFileSync('packs/retro-desk.json', 'utf8').replace(/\n/g, '\\\n').replace(/^ /gm, '&#x20;'); assert.ok(M.readCrew(p).ok);
}
{ // things to hold
  for (const [k, x] of Object.entries(M.ITEMS)) { const v = M.validateItem(x); assert.ok(v.ok, k + JSON.stringify(v.errors)); assert.equal(M.findItem(k), x); assert.equal(M.findItem(x.label), x, x.label); }
  for (const [say, id] of [['hold my iPad', 'tablet'], ['a cup of tea', 'chai'], ['bubble tea', 'boba'], ['Chai!', 'chai'], ['mechanical keyboard', 'keyboard'], ['car keys', 'key'], ['magnifying glass', 'magnifier'], ['two donuts', 'donut'], ['a kite', undefined], ['steak', undefined], ['', undefined], ['constructor', undefined]]) assert.equal(M.findItem(say)?.id, id, say);
  const it = { label: 'Kite', hands: 1, parts: [{ shape: 'box', size: [0.3, 0.3, 0.03], color: '#ff0000' }] }; assert.ok(M.readItem('Sure\n```json\n' + JSON.stringify(it) + '\n```').ok); assert.match(M.buildItemPrompt('a kite'), /Make this item: a kite/);
  for (const x of ['no', '{"label":', null, {}, { ...it, label: '' }, { ...it, hands: 3 }, { ...it, parts: [{ shape: 'blob', size: 1 }] }, { ...it, rot: 'x' }]) assert.equal(M.readItem(x).ok, false, JSON.stringify(x));
  assert.ok(M.validate({ ...M.MOLD, hold: 'chai' }).ok); assert.ok(M.validate({ ...M.MOLD, hold: it }).ok); assert.equal(M.validate({ ...M.MOLD, hold: 'a kite' }).ok, false); assert.equal(M.validate({ ...M.MOLD, hold: 7 }).ok, false);
}
{ // eye tracking: cursor and typing forms
  assert.deepEqual(M.gazeFromPoint({ clientX: 260, clientY: 140 }, { left: 100, top: 100, width: 80, height: 80 }, 120), { x: 1, y: 0, mode: 'cursor', head: 1 });
  assert.deepEqual(M.gazeFromPoint([140, 200], { left: 100, top: 100, width: 80, height: 80 }, 120), { x: 0, y: -0.5, mode: 'cursor', head: 1 });
  assert.deepEqual(M.gazeFromTyping(0), { x: -0.85, y: -0.45, mode: 'typing', head: 1 });
  assert.deepEqual(M.gazeFromTyping(0.5), { x: 0, y: -0.45, mode: 'typing', head: 1 });
  assert.deepEqual(M.gazeFromTyping(2, { y: -0.6, span: 0.7, head: 0.5 }), { x: 0.7, y: -0.6, mode: 'typing', head: 0.5 });
  assert.equal(M.gazeFromTyping(null), null); assert.equal(M.gazeFromTyping(NaN), null);
  assert.deepEqual(M.parseGaze('0.4, -0.2'), { x: 0.4, y: -0.2, mode: 'cursor', head: 1 });
  assert.deepEqual(M.parseGaze('typing:1'), { x: 0.85, y: -0.45, mode: 'typing', head: 1 });
  assert.deepEqual(M.parseGaze('{"x":-0.5,"y":0.25,"mode":"typing","head":0}'), { x: -0.5, y: 0.25, mode: 'typing', head: 0 });
  assert.equal(M.parseGaze('none'), null); assert.equal(M.parseGaze('bad'), null);
  assert.deepEqual(M.normalizeGaze([2, -3], { mode: 'typing', head: 0.4 }), { x: 1, y: -1, mode: 'typing', head: 0.4 });
  assert.deepEqual(M.normalizeGaze({ progress: 0 }), { x: -0.85, y: -0.45, mode: 'typing', head: 1 });
  assert.equal(M.normalizeGaze(null), null); assert.equal(M.normalizeGaze(NaN), null);
  // live Avatar tracking: cursor, head:0, typing sweep, sleeping yield, and release
  const av = new M.Avatar(JSON.parse(fs.readFileSync('characters/dragon.json')), { quality: 0.3 });
  const baseHy = av.headGroup.rotation.y, baseIrisY = av.face.eyes[0].iris.rotation.y;
  av.look(0.9, -0.6); av.settle();
  assert.ok(av.face.eyes[0].iris.rotation.y > baseIrisY + 0.2, 'big eyes iris turns right');
  assert.ok(av.face.eyes[0].iris.rotation.x > 0.1, 'big eyes iris tilts down');
  assert.ok(av.headGroup.rotation.y > baseHy + 0.15, 'head follows gaze right');
  assert.ok(av.headGroup.rotation.x > 0.05, 'head pitches down');
  av.look(0.9, -0.6, { head: 0 }); av.settle();
  assert.ok(Math.abs(av.headGroup.rotation.y - baseHy) < 1e-4, 'head:0 keeps state head rotation');
  assert.ok(av.face.eyes[0].iris.rotation.y > 0.25, 'head:0 still steers eyes');
  av.lookTyping(0); av.settle(); const leftIris = av.face.eyes[0].iris.rotation.y;
  av.lookTyping(1); av.settle(); const rightIris = av.face.eyes[0].iris.rotation.y;
  assert.ok(leftIris < -0.2 && rightIris > 0.2, 'lookTyping sweeps eyes left to right');
  av.setState('sleeping', { instant: true }); av.settle();
  assert.equal(av.track.w, 0, 'sleeping yields live tracking');
  av.setState('ready', { instant: true }); av.look(null);
  for (let i = 0; i < 40; i++) av.update(0.03);
  assert.ok(av.track.w < 0.01, 'look(null) smoothly releases tracking');
  av.dispose();
  // bead eyes & headless body follow
  const bead = new M.Avatar(M.MOLD, { quality: 0.3 });
  const baseBx = bead.face.eyes[0].ball.position.x, baseBodyY = bead.body.rotation.y;
  bead.look(1, 0.5); bead.settle();
  assert.ok(bead.face.eyes[0].ball.position.x > baseBx + 0.01, 'bead eyes shift right');
  assert.ok(bead.body.rotation.y > baseBodyY + 0.15, 'headless body follows gaze');
  bead.look(null); bead.setState('idle', { instant: true }); bead.settle();
  assert.equal(bead.st.motion, 'idle'); assert.equal(bead.pose.open, 1); assert.equal(bead.pose.gx, 0); assert.equal(bead.pose.gy, 0); assert.equal(bead.pose.ry, 0);
  bead.dispose();
}
if (fs.existsSync('packs')) for (const f of fs.readdirSync('packs')) { const v = M.validatePack(JSON.parse(fs.readFileSync('packs/' + f))); assert.ok(v.ok, f + JSON.stringify(v.errors)); }
console.log(`ok: ${fs.readdirSync('characters').length} specs valid, ${M.COMBINATIONS.toLocaleString()} combinations, ${seen.size} numbers tested unique, prompt ${M.PROMPT.length} chars`);
