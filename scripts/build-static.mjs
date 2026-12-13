// Fallback static build for machines where the native bundler cannot start threads:
// esbuild compiled to WebAssembly runs in-process (no child process), tailwind runs through postcss.
// Normal build: npm run build (vite). Both produce dist/ with relative asset paths and hash routing.
import { createRequire } from 'node:module';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const require = createRequire(`${process.cwd()}/`);
const wasmDir = process.env.ESBUILD_PATH ?? 'node_modules/esbuild-wasm';
globalThis.self = globalThis;
const esbuild = await import(path.resolve(wasmDir, 'esm/browser.js'));
const postcss = require('postcss');
const tailwind = require('tailwindcss');
const autoprefixer = require('autoprefixer');

const EXT = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '/index.tsx', '/index.ts', '/index.js'];
const file = (p) => EXT.map((e) => p + e).find((c) => existsSync(c) && statSync(c).isFile());
const loaders = { '.ts': 'ts', '.tsx': 'tsx', '.js': 'js', '.mjs': 'js', '.jsx': 'jsx', '.json': 'json', '.cjs': 'js' };

const fsPlugin = {
  name: 'fs',
  setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => {
      if (a.kind === 'entry-point') return { path: path.resolve(a.path) };
      if (a.path.startsWith('.') || path.isAbsolute(a.path)) {
        const f = file(path.resolve(a.resolveDir, a.path));
        return f ? { path: f } : { errors: [{ text: `cannot resolve ${a.path}` }] };
      }
      try { return { path: require.resolve(a.path, { paths: [a.resolveDir] }) }; } catch (e) { return { errors: [{ text: String(e.message) }] }; }
    });
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
    b.onLoad({ filter: /.*/ }, (a) => ({ contents: readFileSync(a.path, 'utf8'), loader: loaders[path.extname(a.path)] ?? 'js', resolveDir: path.dirname(a.path) }));
  },
};

await esbuild.initialize({ wasmModule: new WebAssembly.Module(readFileSync(path.resolve(wasmDir, 'esbuild.wasm'))), worker: false });
if (process.env.SMOKE) {
  // Single bundle of the smoke test (renders every screen in jsdom); see scripts/smoke-run.mjs.
  const s = await esbuild.build({ entryPoints: ['src/smoke-entry.tsx'], bundle: true, format: 'esm', outfile: '/tmp/smoke/app.mjs', write: false, jsx: 'automatic', plugins: [fsPlugin], absWorkingDir: process.cwd(), logLevel: 'warning',
    define: { 'import.meta.env.BASE_URL': '"./"', 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' } });
  mkdirSync('/tmp/smoke', { recursive: true });
  writeFileSync('/tmp/smoke/app.mjs', s.outputFiles[0].contents);
  console.log('smoke bundle ok');
  process.exit(0);
}
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/assets', { recursive: true });
const r = await esbuild.build({
  entryPoints: ['src/main.tsx'], bundle: true, format: 'esm', splitting: true, outdir: 'dist/assets', minify: true, target: 'es2020', write: false,
  jsx: 'automatic', plugins: [fsPlugin], absWorkingDir: process.cwd(), entryNames: 'app', chunkNames: 'chunk-[hash]', logLevel: 'warning',
  define: { 'import.meta.env.BASE_URL': '"./"', 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
});
r.outputFiles.forEach((o) => writeFileSync(o.path, o.contents));
const css = readFileSync('src/styles/index.css', 'utf8');
const out = await postcss([tailwind, autoprefixer]).process(css, { from: 'src/styles/index.css' });
writeFileSync('dist/assets/app.css', out.css);
writeFileSync('dist/index.html', `<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>HZL AI inventory control - HZL_DEMO_01</title><link rel="stylesheet" href="./assets/app.css" /></head>
<body><div id="root"></div><script type="module" src="./assets/app.js"></script></body></html>
`);
cpSync('public', 'dist', { recursive: true });
console.log('static build ok', r.outputFiles.length, 'files');
