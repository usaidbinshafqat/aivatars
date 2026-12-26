// node scripts/host.mjs <folder> [/path]   copies the built website into another site, ready to be served from /path
import fs from 'node:fs'; import path from 'node:path';
const [to, at = '/' + path.basename(process.argv[2] ?? '')] = process.argv.slice(2); if (!to) { console.error('Say where to put it, for example: node scripts/host.mjs ../my-site/public/aivatars /aivatars'); process.exit(1); }
const base = '/' + at.replace(/^\/+|\/+$/g, ''), files = 'engine\\.js|characters\\.json|packs\\.json|page\\.js|style\\.css|favicon\\.png|posters/';
fs.cpSync('site', to, { recursive: true }); fs.copyFileSync('LICENSE', path.join(to, 'LICENSE'));
// a page served without a slash at the end cannot use relative links. The stylesheet can, since it sits next to its pictures.
for (const f of ['index.html', 'page.js']) { const p = path.join(to, f), s = fs.readFileSync(p, 'utf8'); fs.writeFileSync(p, s.replace(new RegExp(`(["'\`])(?:\\./)?(${files})`, 'g'), `$1${base}/$2`)); }
console.log(`Copied to ${to}, for ${base}`);
