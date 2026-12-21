// Builds and runs bench/probe in headless Chrome and prints what it found:
//   node bench/probe.mjs [--count 10000] [--controls 1000] [--cpu 4]
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const benchDir = path.dirname(fileURLToPath(import.meta.url));
const puppeteer = createRequire(path.join(benchDir, 'react', 'package.json'))('puppeteer-core');
const arg = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? fallback : Number(process.argv[at + 1]); };
const count = arg('count', 10000), controls = arg('controls', 1000), cpu = arg('cpu', 1);

execFileSync(path.join(benchDir, '..', 'node_modules', '.bin', 'vite'), ['build', '--config', path.join(benchDir, 'vite.config.ts'), '--logLevel', 'error'], { env: { ...process.env, BENCH_IMPL: 'probe' }, stdio: 'inherit' });
const dist = path.join(benchDir, 'dist', 'probe');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((request, response) => {
  const file = path.join(dist, decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const profile = mkdtempSync(path.join(tmpdir(), 'bench-probe-'));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  userDataDir: profile,
  protocolTimeout: 600000,
  args: ['--js-flags=--expose-gc', '--enable-precise-memory-info', '--window-size=1280,900', '--no-first-run'],
});
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error('page error:', error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await page.waitForFunction('window.__probe');
  if (cpu > 1) await page.emulateCPUThrottling(cpu);
  const only = process.argv.includes('--seismic-swap');
  const out = only ? await page.evaluate(() => window.__probe.seismicSwap(1000)) : await page.evaluate((a, b) => window.__probe.run(a, b), count, controls);
  for (const [name, value] of Object.entries(out)) console.log(name.padEnd(40), JSON.stringify(value));
} finally {
  await browser.close();
  server.close();
  rmSync(profile, { recursive: true, force: true });
}
