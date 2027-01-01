/*
 * Runs the built pages in headless Chrome and writes the results:
 *
 *   node bench/run.mjs [--runs 10] [--rounds 1] [--warmup 2] [--rows 1000] [--formRows 100] [--changes 1000]
 *                      [--cpu 4] [--only create,swap] [--impl solid,react] [--label local]
 *
 * --rounds repeats the whole set, each page opened afresh every round, and
 * pools the samples: --runs 10 --rounds 10 is 100 runs a page, with the pages
 * taking turns so that a machine warming up or busy for a while slows them all
 * alike instead of whichever page happened to be running.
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
const rounds = Number(flag('rounds', 1));
const label = flag('label', 'local');
const query = new URLSearchParams();
for (const name of ['runs', 'warmup', 'rows', 'formRows', 'changes', 'only']) if (flag(name)) query.set(name, flag(name));

const connect = flag('connect');
const instancePage = flag('url');
if (Boolean(connect) !== Boolean(instancePage)) throw new Error('--connect and --url go together.');

const CHROME = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'];
const executablePath = process.env.CHROME_PATH ?? CHROME.find(existsSync);
if (!connect && !executablePath) throw new Error('No Chrome found. Set CHROME_PATH.');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const server = createServer((request, response) => {
  let wanted;
  try {
    wanted = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = path.join(benchDir, 'dist', wanted.replace(/\/$/, '/index.html'));
  if (!file.startsWith(path.join(benchDir, 'dist') + path.sep) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  // Isolated, so a page may measure its whole memory (measureUserAgentSpecificMemory).
  response.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }).end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = connect ? null : mkdtempSync(path.join(tmpdir(), 'bench-chrome-'));
const browser = connect
  ? await puppeteer.connect({ browserURL: connect, defaultViewport: null, protocolTimeout: 0 })
  : await puppeteer.launch({
      executablePath,
      headless: true,
      // A page's whole run is one call, and a large one outlasts the default three minutes.
      protocolTimeout: 0,
      userDataDir: profile,
      args: ['--js-flags=--expose-gc', '--enable-precise-memory-info', '--enable-blink-features=ForceEagerMeasureMemory', '--window-size=1280,900', '--no-first-run'],
    });
const address = (name) => {
  if (!instancePage) return `${origin}/${name}/?${query}`;
  const target = new URL(instancePage);
  target.searchParams.set('sysparm_impl', name);
  for (const [key, value] of query) target.searchParams.set(`sysparm_${key}`, value);
  return target.href;
};
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
/** The value a given share of the way through the sorted samples. */
const quantile = (values, share) => {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
};
const round1 = (value) => Math.round(value * 10) / 10;
/** One result for a page from its result in each round: the samples pooled, and the figures taken again from all of them. */
function pooled(perRound) {
  const [first] = perRound;
  const readings = (field) => perRound.map((result) => result[field]).filter((value) => value != null);
  const middle = (field) => (readings(field).length ? round1(median(readings(field))) : null);
  const heapSamples = perRound.flatMap((result) => result.heapSamples ?? []);
  return {
    ...first,
    options: { ...first.options, runs: first.options.runs * perRound.length, rounds: perRound.length },
    heapSamples,
    heapWithRowsMb: heapSamples.length ? round1(median(heapSamples)) : middle('heapWithRowsMb'),
    heapEmptyMb: middle('heapEmptyMb'),
    pageWithRowsMb: middle('pageWithRowsMb'),
    pageErrors: perRound.flatMap((result) => result.pageErrors),
    scenarios: first.scenarios.map((scenario, index) => {
      const all = (field) => perRound.flatMap((result) => result.scenarios[index][field]);
      const samples = all('samples');
      return {
        ...scenario,
        samples,
        sync: all('sync'),
        work: all('work'),
        median: round1(median(samples)),
        mean: round1(samples.reduce((a, b) => a + b, 0) / samples.length),
        min: Math.min(...samples),
        max: Math.max(...samples),
        low: round1(quantile(samples, 0.25)),
        high: round1(quantile(samples, 0.75)),
        syncMedian: round1(median(all('sync'))),
        workMedian: round1(median(all('work'))),
      };
    }),
  };
}

const byName = new Map(implementations.map((name) => [name, []]));
try {
  for (let turn = 1; turn <= rounds; turn++)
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
      process.stderr.write(`${rounds > 1 ? `round ${turn}/${rounds} ` : ''}${name}… `);
      const result = await page.evaluate(() => window.__bench.run(), { timeout: 0 });
      const assets = path.join(benchDir, 'dist', name, 'assets');
      result.scriptKb = Math.round(readdirSync(assets).filter((file) => file.endsWith('.js')).reduce((sum, file) => sum + statSync(path.join(assets, file)).size, 0) / 1024);
      result.cpuSlowdown = cpu;
      result.pageErrors = errors;
      byName.get(name).push(result);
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

const all = implementations.map((name) => pooled(byName.get(name)));
mkdirSync(path.join(benchDir, 'results'), { recursive: true });
const file = path.join(benchDir, 'results', `${label}${cpu > 1 ? `-cpu${cpu}` : ''}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.json`);
writeFileSync(file, JSON.stringify(all, null, 2));
console.log(report(all));
console.log(`\n${path.relative(process.cwd(), file)}`);
for (const result of all) for (const error of result.pageErrors.slice(0, 5)) console.log(`  ${result.implementation}: ${error}`);
