// Used only by scripts/smoke-run.mjs: renders the app so each screen can be checked without a browser.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { App } from './App';

export function mount(el: HTMLElement) {
  const root = createRoot(el);
  flushSync(() => root.render(<App />));
  return root;
}
