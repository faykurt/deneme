import { build } from 'esbuild';
import fs from 'fs';

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist');
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  outfile: 'dist/app.js',
  format: 'iife',
  platform: 'browser',
  target: ['chrome100'],
  logLevel: 'info'
});
fs.copyFileSync('src/index.html', 'dist/index.html');
fs.copyFileSync('src/style.css', 'dist/style.css');
