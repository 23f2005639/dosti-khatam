// Shared by all tests: open the built game in a hidden browser and collect every error it reports.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
// The built file by default; set GAME_URL to test the live website instead.
export const URL = process.env.GAME_URL || new globalThis.URL('../index.html', import.meta.url).href;
export const FILE = fileURLToPath(new globalThis.URL('../index.html', import.meta.url));
export const SHOTS = fileURLToPath(new globalThis.URL('shots/', import.meta.url));

export const menuReady = () => !document.querySelector('#menu').hidden;

// Print one result; any FAIL makes the whole run fail.
export function ok(name, pass, extra = '') {
  console.log(pass ? 'ok  ' : 'FAIL', name, extra);
  if (!pass) process.exitCode = 1;
}

export async function open(viewport = { width: 1280, height: 720 }, context = {}) {
  // software 3D, since headless Chrome has no GPU (the shooter needs WebGL)
  const b = await chromium.launch({
    args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage({ viewport, ...context });
  const errs = [];
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 300)));
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL);
  await p.waitForFunction(menuReady, null, { timeout: 30000 });
  return { b, p, errs };
}
