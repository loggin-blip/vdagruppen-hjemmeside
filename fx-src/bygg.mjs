// Bygger effektene til ../assets/fx. Kjør: npm run bygg
import { build } from 'esbuild';
import { readFile, readdir, mkdir, copyFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { prepareShader } from '@vgpu/wgsl/prepare';

const ut = '../assets/fx';
await rm(ut, { recursive: true, force: true });
await mkdir(ut + '/himmel', { recursive: true });

// .wgsl forberedes ved bygging, så nettleseren slipper WGSL-parseren.
const wgsl = {
  name: 'wgsl',
  setup(b) {
    b.onLoad({ filter: /\.wgsl$/ }, async (a) => ({
      contents: 'export default ' + JSON.stringify(prepareShader(await readFile(a.path, 'utf8'))),
      loader: 'js',
    }));
  },
};

await build({ entryPoints: ['src/laster.js'], outfile: ut + '/laster.js', minify: true, format: 'iife', target: 'es2020' });
await build({
  entryPoints: ['src/hero.js', 'src/blekk.js', 'src/logo.js', 'src/himmel.jsx'],
  outdir: ut, bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2022',
  jsx: 'automatic', plugins: [wgsl], chunkNames: 'del-[hash]', legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' }, metafile: true,
}).then((r) => { for (const [f, o] of Object.entries(r.metafile.outputs)) console.log((o.bytes / 1024).toFixed(0).padStart(6) + ' kB  ' + f); });

for (const n of ['local_weather.png', 'shape.bin', 'shape_detail.bin', 'turbulence.png'])
  await copyFile('node_modules/@takram/three-clouds/assets/' + n, `${ut}/himmel/${n}`);
await copyFile('node_modules/@takram/three-atmosphere/assets/stars.bin', ut + '/himmel/stars.bin');
if (!existsSync('stbn.bin')) throw new Error('Mangler stbn.bin, se LESMEG.md');
await copyFile('stbn.bin', ut + '/himmel/stbn.bin');

// esbuild lager biter for valgfrie deler ingen bruker. De skal ikke publiseres.
const filer = (await readdir(ut)).filter((f) => f.endsWith('.js'));
const alt = (await Promise.all(filer.map((f) => readFile(`${ut}/${f}`, 'utf8')))).join('\n');
for (const f of filer) if (f.startsWith('del-') && !alt.includes(f)) { await rm(`${ut}/${f}`); console.log('fjernet ubrukt ' + f); }
