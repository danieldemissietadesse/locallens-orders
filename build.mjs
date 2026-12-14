import { build, context } from 'esbuild';
import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'app.css', 'mark.svg'])
  await copyFile('web/' + file, 'dist/' + file);
await copyFile('node_modules/zod/LICENSE', 'dist/zod-license.txt');
const options = {
  entryPoints: ['web/app.ts'],
  bundle: true,
  target: 'es2022',
  outfile: 'dist/app.js',
  format: 'iife',
  minify: true,
  legalComments: 'inline',
};
if (process.argv.includes('--serve')) {
  const dev = await context(options);
  const { port } = await dev.serve({ host: '127.0.0.1', port: 0, servedir: 'dist' });
  console.log(`Open http://127.0.0.1:${port}/`);
} else {
  await build(options);
}
