#!/usr/bin/env node
import fs from 'node:fs'; import { spawn } from 'node:child_process';
import { buildPrompt, PROMPT, fromSeed, validate, validatePack, createPack, ITEMS, buildItemPrompt, validateItem } from '../dist/index.js';
const [cmd, ...args] = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf('--' + n); return i < 0 ? undefined : args.splice(i, 2)[1]; };
// Any command that reads a prompt on stdin and prints the answer can be the model
const run = (command) => (prompt) => new Promise((ok, no) => { const p = spawn(command, { shell: true, stdio: ['pipe', 'pipe', 'inherit'] }); let out = ''; p.stdout.setEncoding('utf8').on('data', (d) => { out += d; }); p.stdin.on('error', () => {}); p.on('error', no); p.on('close', (c) => (c ? no(new Error(`"${command}" stopped with code ${c}`)) : ok(out))); p.stdin.end(prompt); });
if (cmd === 'prompt') console.log(args.length ? buildPrompt(args.join(' ')) : PROMPT);
else if (cmd === 'items') console.log(Object.values(ITEMS).map((x) => `${x.id.padEnd(12)} ${[x.label, ...x.words].join(', ')}`).join('\n'));
else if (cmd === 'item' && args[0]) console.log(buildItemPrompt(args.join(' ')));
else if (cmd === 'seed' && args[0]) console.log(JSON.stringify(fromSeed(args[0]), null, 2));
else if (cmd === 'pack' && args[0]) {
  const ask = flag('ask'), count = Number(flag('count') ?? 5), out = flag('out'), theme = args.join(' ');
  if (!ask) { console.error('Say which model to use with --ask, a command that reads a prompt and prints the answer. For example: --ask "claude -p"'); process.exitCode = 1; }
  else try {
    const pack = await createPack(theme, { ask: run(ask), count, onProgress: (e) => console.error(e.step === 'plan' ? `${e.plan.name}: ${e.plan.cast.map((c) => c.name).join(', ')}` : `${e.done}/${e.total} ${e.name}${e.ok ? '' : ' (left out)'}`) }), file = out ?? pack.id + '.json';
    fs.writeFileSync(file, JSON.stringify(pack, null, 1) + '\n'); console.error(`Saved ${pack.characters.length} characters to ${file}`); for (const f of pack.failed ?? []) console.error(f.message);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
} else if (cmd === 'validate' && args[0]) {
  let failed = false;
  for (const f of args) { let r; try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); r = Array.isArray(j?.characters) ? validatePack(j) : j?.parts && !j.body ? validateItem(j) : validate(j); } catch (e) { r = { ok: false, errors: [{ path: 'file', message: e.message }] }; } console.log(r.ok ? `${f}: ok` : `${f}:\n` + r.errors.map((e) => `  ${e.path}: ${e.message}`).join('\n')); failed ||= !r.ok; }
  process.exitCode = failed ? 1 : 0;
} else { console.log('aivatars prompt ["idea"]      instructions for any model\naivatars pack "theme" --ask "claude -p" [--count 5] [--out pack.json]\n                              a matching set, made with any model you can call from a terminal\naivatars validate a.json ...   check character, pack and item files\naivatars items                  the ready made things to hold, and the words that find them\naivatars item "a snow globe"    instructions for a model to make a new one\naivatars seed 42               print character number 42'); process.exitCode = cmd ? 1 : 0; }
