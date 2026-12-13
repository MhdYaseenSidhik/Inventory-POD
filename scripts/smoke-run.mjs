// Renders every screen in jsdom against dist/data and prints text checks. No browser, one process.
// Run: SMOKE=1 node scripts/build-static.mjs && node scripts/smoke-run.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(`${process.cwd()}/`);
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: 'http://localhost/', pretendToBeVisual: true });
const w = dom.window;
Object.assign(globalThis, { window: w, document: w.document, localStorage: w.localStorage, HTMLElement: w.HTMLElement, Node: w.Node, Event: w.Event, getComputedStyle: w.getComputedStyle, self: globalThis, navigator: w.navigator,
  IS_REACT_ACT_ENVIRONMENT: true, requestAnimationFrame: (f) => setTimeout(f, 0), cancelAnimationFrame: clearTimeout, SVGElement: w.SVGElement, Element: w.Element });
w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.ResizeObserver = w.ResizeObserver = class { observe() {} disconnect() {} };
globalThis.fetch = async (u) => { const p = `public/${String(u).replace(/^\.\//, '')}`; try { const t = readFileSync(p, 'utf8'); return { ok: true, status: 200, json: async () => JSON.parse(t) }; } catch { return { ok: false, status: 404, json: async () => ({}) }; } };
const errors = [];
const ce = console.error; console.error = (...a) => { errors.push(a.map(String).join(' ').slice(0, 200)); };
const { mount } = await import('/tmp/smoke/app.mjs');
const screens = ['overview', 'visibility', 'mtd', 'forecast', 'insights', 'procurement', 'budget', 'kpis', 'notifications', 'milestones', 'reports'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const root = mount(document.getElementById('root'));
for (const s of screens) {
  w.location.hash = `#/${s}`; w.dispatchEvent(new w.HashChangeEvent('hashchange'));
  let txt = '';
  for (let i = 0; i < 80; i++) { await wait(100); txt = document.body.textContent; if (!document.querySelector('[aria-busy]') && document.querySelector('h1') && document.querySelector('h1').textContent && txt.length > 800 && !/skeleton/.test(document.body.innerHTML.slice(0, 0))) { if (!document.querySelector('.skeleton')) break; } }
  const h1 = document.querySelector('h1')?.textContent;
  const alert = document.querySelector('[role=alert]')?.textContent;
  const tiles = [...document.querySelectorAll('.panel .text-xl')].slice(0, 4).map((e) => e.textContent).join(' | ');
  const rows = document.querySelectorAll('tbody tr').length;
  const ok = h1 && !alert && !document.querySelector('.skeleton') && /Data as of/.test(txt) && /Simulated - not connected/.test(txt) && /Variance = Plan - PO/.test(txt);
  if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'BAD'} ${s.padEnd(13)} h1=${h1} rows=${rows} ${alert ? `ALERT=${alert}` : ''} tiles=${tiles}`);
}
root.unmount();
console.log('console errors:', errors.length, errors.slice(0, 5));
process.exit(bad ? 1 : 0);
