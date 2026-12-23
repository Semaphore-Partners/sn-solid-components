/*
 * Runs the built pages in headless Chrome and writes the results:
 *
 *   node bench/run.mjs [--runs 10] [--warmup 2] [--rows 1000] [--formRows 100]
 *                      [--cpu 4] [--only create,swap] [--impl solid,react] [--label local]
 *
 * --cpu slows the CPU by that factor, as DevTools does. Chrome is a fresh
 * temporary profile, not yours. Build first: node bench/build.mjs
 *
 * For the pages on an instance (node bench/instance.mjs install), drive a
 * Chrome that is already signed in to it, through its debugging port:
 *
 *   node bench/run.mjs --connect http://127.0.0.1:9222 --url https://<instance>/<page>.do --label demo5
 *
 * It opens one tab per implementation in that browser and closes it after.
 * Chrome slows background tabs, so each tab is brought to the front: leave
 * the window alone while it runs.
 */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { report } from './report.mjs';

const benchDir = path.dirname(fileURLToPath(import.meta.url));
const puppeteer = createRequire(path.join(benchDir, 'react', 'package.json'))('puppeteer-core');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : args[at + 1];
};
const implementations = flag('impl', 'seismic,solid,react').split(',');
const cpu = Number(flag('cpu', 1));
const label = flag('label', 'local');
const query = new URLSearchParams();
for (const name of ['runs', 'warmup', 'rows', 'formRows', 'only']) if (flag(name)) query.set(name, flag(name));

const connect = flag('connect');
const instancePage = flag('url');
if (Boolean(connect) !== Boolean(instancePage)) throw new Error('--connect and --url go together.');

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];
const executablePath = process.env.CHROME_PATH ?? CHROME.find(existsSync);
if (!connect && !executablePath) throw new Error('No Chrome found. Set CHROME_PATH.');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  const file = path.join(benchDir, 'dist', decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(path.join(benchDir, 'dist')) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = connect ? null : mkdtempSync(path.join(tmpdir(), 'bench-chrome-'));
const browser = connect
  ? await puppeteer.connect({ browserURL: connect, defaultViewport: null })
  : await puppeteer.launch({
      executablePath,
      headless: true,
      userDataDir: profile,
      args: ['--js-flags=--expose-gc', '--enable-precise-memory-info', '--window-size=1280,900', '--no-first-run'],
    });
const address = (name) => {
  if (!instancePage) return `${origin}/${name}/?${query}`;
  const target = new URL(instancePage);
  target.searchParams.set('sysparm_impl', name);
  for (const [key, value] of query) target.searchParams.set(`sysparm_${key}`, value);
  return target.href;
};
const all = [];
try {
  for (const name of implementations) {
    // A fresh page, and so a fresh JS heap, for each implementation.
    const page = await browser.newPage();
    // Close the tab whatever happens: in a connected browser it would be left open.
    try {
      if (!connect) await page.setViewport({ width: 1280, height: 900 });
      else await page.bringToFront();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => message.type() === 'error' && !/favicon|status of 404/.test(message.text()) && errors.push(message.text()));
      await page.goto(address(name), { waitUntil: 'load', timeout: 120000 });
      if (new URL(page.url()).pathname.match(/login|session_timeout/)) throw new Error(`Not signed in: ${new URL(page.url()).host} sent the browser to ${new URL(page.url()).pathname}.`);
      await page.waitForFunction('window.__bench || window.__benchError', { timeout: 120000 });
      const failed = await page.evaluate(() => window.__benchError);
      if (failed) throw new Error(`${name}: ${failed}`);
      if (cpu > 1) await (await page.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: cpu });
      process.stderr.write(`${name}… `);
      const result = await page.evaluate(() => window.__bench.run(), { timeout: 0 });
      const assets = path.join(benchDir, 'dist', name, 'assets');
      result.scriptKb = Math.round(readdirSync(assets).filter((file) => file.endsWith('.js')).reduce((sum, file) => sum + statSync(path.join(assets, file)).size, 0) / 1024);
      result.cpuSlowdown = cpu;
      result.pageErrors = errors;
      all.push(result);
      process.stderr.write(`done${errors.length ? ` (${errors.length} page errors)` : ''}\n`);
    } finally {
      await page.close();
    }
  }
} finally {
  // A browser this script connected to is someone's own: leave it running.
  if (connect) browser.disconnect();
  else await browser.close();
  server.close();
  if (profile) rmSync(profile, { recursive: true, force: true });
}

mkdirSync(path.join(benchDir, 'results'), { recursive: true });
const file = path.join(benchDir, 'results', `${label}${cpu > 1 ? `-cpu${cpu}` : ''}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.json`);
writeFileSync(file, JSON.stringify(all, null, 2));
console.log(report(all));
console.log(`\n${path.relative(process.cwd(), file)}`);
for (const result of all) for (const error of result.pageErrors.slice(0, 5)) console.log(`  ${result.implementation}: ${error}`);
