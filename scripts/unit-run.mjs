// Runs src/**/*.test.ts in one process with a minimal vitest-compatible shim (describe/it/expect).
// For machines where vitest's worker pool cannot start. Normal path: npm test (vitest).
// Run: node scripts/unit-run.mjs   (needs ESBUILD_PATH pointing at esbuild-wasm)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
globalThis.self = globalThis;
const wasmDir = process.env.ESBUILD_PATH ?? 'node_modules/esbuild-wasm';
const esbuild = await import(path.resolve(wasmDir, 'esm/browser.js'));
await esbuild.initialize({ wasmModule: new WebAssembly.Module(readFileSync(path.resolve(wasmDir, 'esbuild.wasm'))), worker: false });
const shim = `
const tests = []; let stack = [];
export const describe = (n, f) => { stack.push(n); f(); stack.pop(); };
export const it = (n, f) => tests.push({ name: [...stack, n].join(' > '), f });
export const test = it;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sub = (a, b) => Object.keys(b).every((k) => eq(a?.[k], b[k]));
export const expect = (v) => { const m = (neg) => ({
  toBe: (x) => { if ((v === x || (Number.isNaN(v) && Number.isNaN(x))) === neg) throw new Error('expected ' + JSON.stringify(v) + (neg ? ' not' : '') + ' to be ' + JSON.stringify(x)); },
  toEqual: (x) => { if (eq(v, x) === neg) throw new Error('expected ' + JSON.stringify(v) + (neg ? ' not' : '') + ' to equal ' + JSON.stringify(x)); },
  toMatchObject: (x) => { if (sub(v, x) === neg) throw new Error('expected ' + JSON.stringify(v) + ' to match ' + JSON.stringify(x)); },
  toHaveLength: (n) => { if ((v.length === n) === neg) throw new Error('length ' + v.length + ' vs ' + n); },
  toBeNull: () => { if ((v === null) === neg) throw new Error('expected null'); },
  toBeCloseTo: (x, d = 2) => { if ((Math.abs(v - x) < Math.pow(10, -d) / 2) === neg) throw new Error('close ' + v + ' ' + x); },
  toContain: (x) => { if ((v.includes(x)) === neg) throw new Error('contain ' + x); },
  toBeGreaterThan: (x) => { if ((v > x) === neg) throw new Error('gt ' + x); },
}); return { ...m(false), not: m(true) }; };
export async function run() { let f = 0; for (const t of tests) { try { await t.f(); console.log('PASS', t.name); } catch (e) { f++; console.log('FAIL', t.name, '-', e.message); } } console.log(tests.length - f + ' passed, ' + f + ' failed'); return f; }
`;
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['src/data/selectors.test.ts'];
const plug = { name: 'shim', setup(b) {
  b.onResolve({ filter: /__entry/ }, (a) => ({ path: path.resolve(a.path), namespace: 'entry' }));
  b.onLoad({ filter: /.*/, namespace: 'entry' }, () => ({ contents: entry, loader: 'ts', resolveDir: path.resolve('.') }));
  b.onResolve({ filter: /^\// }, (a) => ({ path: a.path }));
  b.onResolve({ filter: /^vitest$/ }, () => ({ path: 'shim', namespace: 'shim' }));
  b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: shim, loader: 'js' }));
  b.onResolve({ filter: /^\./ }, (a) => { if (a.namespace === 'shim') return; const base = path.resolve(a.resolveDir, a.path); for (const e of ['', '.ts', '.tsx', '/index.ts']) { try { if (readFileSync(base + e) && !(base + e).endsWith('/')) return { path: base + e }; } catch {} } });
  b.onLoad({ filter: /\.tsx?$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8'), loader: a.path.endsWith('x') ? 'tsx' : 'ts', resolveDir: path.dirname(a.path) }));
} };
const entry = files.map((f) => `import '${path.resolve(f)}';`).join('\n') + `\nimport { run } from 'vitest';\nrun().then((f) => process.exit(f ? 1 : 0));`;
mkdirSync('/tmp/unit', { recursive: true });
const r = await esbuild.build({ entryPoints: ['__entry'], bundle: true, format: 'esm', write: false, plugins: [plug], absWorkingDir: process.cwd(), logLevel: 'warning', define: { 'import.meta.env': '{}' } });
writeFileSync('/tmp/unit/t.mjs', r.outputFiles[0].contents);
await import('/tmp/unit/t.mjs');
