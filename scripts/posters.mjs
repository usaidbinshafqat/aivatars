// node scripts/posters.mjs [names]   transparent stills for site/, names are character ids, pack ids or "materials"
import fs from 'node:fs'; import http from 'node:http'; import { chromium } from 'playwright-core';
const want = process.argv[2]?.split(','), on = (n) => !want || want.includes(n), read = (f) => JSON.parse(fs.readFileSync(f)), jobs = [];
for (const f of fs.readdirSync('characters')) { const id = f.slice(0, -5); if (id[0] !== '_' && on(id)) jobs.push([id, read('characters/' + f), 'own']); }
for (const f of fs.readdirSync('packs')) { const p = read('packs/' + f); if (on(p.id)) for (const c of p.characters) jobs.push([`${p.id}--${c.id}`, c, Object.keys(c.states).find((k) => p.characters.every((o) => o.states[k]) && !['ready', 'done', 'error', 'working', 'thinking', 'sleeping', 'listening', 'needsYou'].includes(k))]); }
const srv = http.createServer((r, s) => { if (r.url === '/') { s.setHeader('content-type', 'text/html'); return s.end('x'); } s.setHeader('content-type', 'text/javascript'); s.end(fs.readFileSync('dist/aivatars.js')); }).listen(0);
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); await p.goto(`http://localhost:${srv.address().port}/`);
const save = (name, u) => fs.writeFileSync(`site/posters/${name}.webp`, Buffer.from(u.split(',')[1], 'base64'));
for (const [name, spec, pose] of jobs) {
  const [a, c] = await p.evaluate(async ([s, pose]) => { const M = await import('/m.js'), a = new M.Avatar(s), own = pose === 'own' ? Object.keys(s.states).find((k) => !M.STATES[k]) : pose, u = ['ready', own].map((k) => M.renderStill(a, k, 420).toDataURL('image/webp', 0.86)); a.dispose(); return u; }, [spec, pose]);
  save(name, a); save(name + '-pose', c);
}
if (on('materials')) save('materials', await p.evaluate(async () => { // one row of balls, in the order of SURFACES
  const M = await import('/m.js'), names = Object.keys(M.SURFACES), n = 120, c = document.createElement('canvas'), tint = { plastic: '#ff7a59', vinyl: '#ff5fa2', gloss: '#ffc21a', glass: '#1aa7c9', satin: '#b69cff', rubber: '#4a4560', fur: '#c4501f', shag: '#7fc4f5', velvet: '#8e2a5c', plush: '#ffb3c7', felt: '#3b5fc0', knit: '#4f9f5a', clay: '#e07a4f', wood: '#b9814a', bark: '#8a5f3d', stone: '#b9b4aa', magma: '#4a4040', scales: '#2fa58a', ceramic: '#a9d9cc', metal: '#d9dde2', gold: '#e9b23c', chrome: '#e8ecf0', jelly: '#ff2f55', paper: '#f07a2b', sugar: '#ff9ec7', pearl: '#cdb9f5', leather: '#8b4a2b', ice: '#a6e1f5', icing: '#fff1dc', light: '#ffe27a', silicone: '#ffb3c7' };
  c.width = n * 8; c.height = n * Math.ceil(names.length / 8); names.forEach((k, i) => { const a = new M.Avatar({ name: k, surface: k, body: [{ shape: 'ball', size: 0.5, color: tint[k] ?? '#ff8f6b' }], frame: undefined }); c.getContext('2d').drawImage(M.renderStill(a, 'ready', n), (i % 8) * n, Math.floor(i / 8) * n); a.dispose(); }); return c.toDataURL('image/webp', 0.9);
}));
await b.close(); srv.close();
