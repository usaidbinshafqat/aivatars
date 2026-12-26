import fs from 'node:fs'; import { build } from 'esbuild';
const base = { bundle: true, target: 'es2022', legalComments: 'inline', logLevel: 'error' };
await build({ ...base, entryPoints: ['src/index.js'], format: 'esm', external: ['three', 'three/*'], outfile: 'dist/index.js' });          // apps with a bundler
await build({ ...base, entryPoints: ['src/index.js'], format: 'esm', outfile: 'dist/aivatars.js' });                                        // drop-in, three included
await build({ ...base, entryPoints: ['src/index.js'], format: 'iife', globalName: 'Aivatars', minify: true, outfile: 'dist/aivatars.global.js' });
await build({ ...base, entryPoints: ['platforms/react/index.jsx'], format: 'esm', jsx: 'automatic', external: ['react', 'react/*', 'aivatars'], outfile: 'dist/react.js' });
const js = fs.readFileSync('dist/aivatars.global.js', 'utf8').replaceAll('</script', '<\\/script');
fs.writeFileSync('dist/player.html', fs.readFileSync('platforms/player.src.html', 'utf8').replace('/*BUNDLE*/', () => js));
const cast = ['yeti', 'redpanda', 'cactus', 'robot', 'gummy', 'teapot', 'golem', 'stump', 'axolotl', 'penguin', 'moon', 'dragon', 'cupcake', 'fox', 'octopus'].map((k) => JSON.parse(fs.readFileSync(`characters/${k}.json`)));
fs.writeFileSync('site/characters.json', '[\n' + cast.map((c) => JSON.stringify(c)).join(',\n') + '\n]'); fs.writeFileSync('site/packs.json', '[\n' + ['yellow-plastic-figurines', 'neon-night-market', 'retro-desk'].map((k) => JSON.stringify(JSON.parse(fs.readFileSync(`packs/${k}.json`)))).join(',\n') + '\n]'); fs.copyFileSync('dist/aivatars.js', 'site/engine.js');
console.log(fs.readdirSync('dist').map((f) => `${f} ${(fs.statSync('dist/' + f).size / 1024).toFixed(0)}KB`).join('  '));
