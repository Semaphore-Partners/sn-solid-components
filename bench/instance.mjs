/*
 * Puts the built benchmark pages on a ServiceNow instance, or takes them off:
 *
 *   node bench/instance.mjs install --auth <alias> --sdk-project <dir>
 *   node bench/instance.mjs remove  --auth <alias> --sdk-project <dir>
 *
 * --auth is a now-sdk login alias, and --sdk-project any folder with
 * @servicenow/sdk installed (its login store is the one read). SN_BENCH_URL
 * and SN_BENCH_TOKEN can be set instead. The token is never printed.
 *
 * install creates one UI page, sn_solid_bench, with each implementation's
 * script attached; `?sysparm_impl=<page name>` picks one. It lands in
 * whichever application scope the login has selected, and its address is
 * printed. remove deletes the page, its attachments and its update-set entry.
 * Build first: node bench/build.mjs
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const benchDir = path.dirname(fileURLToPath(import.meta.url));
const [action, ...args] = process.argv.slice(2);
const flag = (name) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : undefined);
const IMPLEMENTATIONS = ['seismic', 'solid', 'react', 'ui-solid', 'ui-react'];
const PAGE = 'sn_solid_bench';

async function login() {
  if (process.env.SN_BENCH_URL && process.env.SN_BENCH_TOKEN) return { url: process.env.SN_BENCH_URL.replace(/\/$/, ''), token: process.env.SN_BENCH_TOKEN };
  const alias = flag('auth');
  const project = flag('sdk-project');
  if (!alias || !project) throw new Error('Pass --auth <alias> and --sdk-project <dir>, or set SN_BENCH_URL and SN_BENCH_TOKEN.');
  const sdk = path.dirname(realpathSync(path.join(project, 'node_modules/@servicenow/sdk/package.json')));
  const { getCredentials } = createRequire(path.join(sdk, 'package.json'))('@servicenow/sdk-cli/dist/auth');
  const credentials = await getCredentials(alias);
  if (!credentials?.access_token) throw new Error(`No login for ${alias}.`);
  return { url: credentials.instanceUrl.replace(/\/$/, ''), token: credentials.access_token };
}

const { url, token } = await login();
async function call(method, route, body, type = 'application/json') {
  const response = await fetch(url + route, {
    method,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(body ? { 'Content-Type': type } : {}) },
    body: body && type === 'application/json' ? JSON.stringify(body) : body,
  });
  const text = await response.text();
  if (!response.ok && !(method === 'DELETE' && response.status === 404)) throw new Error(`${method} ${route.split('?')[0]} -> ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text).result : null;
}
const existing = () => call('GET', `/api/now/table/sys_ui_page?sysparm_query=name=${PAGE}&sysparm_fields=sys_id,endpoint`);

/** One plain script: the page's styles, then its code. The web fonts are left out; an instance page has no folder to serve them from. */
function script(name) {
  const assets = path.join(benchDir, 'dist', name, 'assets');
  const files = readdirSync(assets);
  const css = files.filter((file) => file.endsWith('.css')).map((file) => readFileSync(path.join(assets, file), 'utf8')).join('\n').replace(/@font-face\s*\{[^}]*\}/g, '');
  const js = files.filter((file) => file.endsWith('.js'));
  if (js.length !== 1) throw new Error(`${name}: expected one script, found ${js.length}. Run node bench/build.mjs.`);
  const code = readFileSync(path.join(assets, js[0]), 'utf8');
  if (/\bimport\.meta\b|^\s*(import|export)\s/m.test(code)) throw new Error(`${name}: the built script is a module and cannot be run as a plain script.`);
  // The code was built as a module. Run as a plain script its top-level names
  // would become globals and collide with the page's (and each other's), so
  // it gets a function of its own, in strict mode as a module is.
  return `(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s);})();\n(function(){'use strict';\n${code}\n})();`;
}

if (action === 'install') {
  if ((await existing()).length) throw new Error(`${PAGE} is already there. Run remove first.`);
  // A bare page (direct), with none of the classic UI's own scripts: the
  // Seismic components hang when they start beside its Prototype.js, and they
  // are not used on such a page anyway. The loader is kept free of "<", "&"
  // and "${", which Jelly would read.
  const page = await call('POST', '/api/now/table/sys_ui_page?sysparm_fields=sys_id,endpoint', {
    name: PAGE,
    description: 'Throwaway: sn-solid-components benchmark pages. Safe to delete.',
    category: 'general',
    direct: 'true',
    html: '<div>installing</div>',
  });
  const attachments = {};
  for (const name of IMPLEMENTATIONS) {
    const sent = await call('POST', `/api/now/attachment/file?table_name=sys_ui_page&table_sys_id=${page.sys_id}&file_name=${name}.js`, script(name), 'text/plain');
    attachments[name] = sent.sys_id;
    console.log(`attached ${name}.js (${Math.round(sent.size_bytes / 1024)} kB)`);
  }
  const html = `<?xml version="1.0" encoding="utf-8" ?>
<j:jelly trim="false" xmlns:j="jelly:core" xmlns:g="glide" xmlns:j2="null" xmlns:g2="null">
<html lang="en"><head><meta charset="utf-8" /><title>sn-solid-components benchmark</title></head>
<body>
<script>
var benchScripts = ${JSON.stringify(attachments)};
var benchImpl = new URLSearchParams(location.search).get('sysparm_impl') || 'solid';
fetch('/api/now/attachment/' + benchScripts[benchImpl] + '/file')
  .then(function (r) { if (!r.ok) throw new Error('script ' + r.status); return r.text(); })
  .then(function (t) { (0, eval)(t); })
  .catch(function (e) { window.__benchError = String(e); document.body.append('benchmark failed to load: ' + e); });
</script>
</body></html>
</j:jelly>`;
  await call('PATCH', `/api/now/table/sys_ui_page/${page.sys_id}?sysparm_fields=sys_id`, { html });
  const endpoint = (await existing())[0].endpoint;
  console.log(`\n${url}/${endpoint}?sysparm_impl=solid`);
  console.log(`Run it there with the Run button, or: node bench/run.mjs --connect http://127.0.0.1:9222 --url ${url}/${endpoint} --label <name>`);
} else if (action === 'remove') {
  const pages = await existing();
  for (const page of pages) {
    for (const attachment of await call('GET', `/api/now/attachment?sysparm_query=table_sys_id=${page.sys_id}&sysparm_fields=sys_id`)) await call('DELETE', `/api/now/attachment/${attachment.sys_id}`);
    await call('DELETE', `/api/now/table/sys_ui_page/${page.sys_id}`);
    for (const entry of await call('GET', `/api/now/table/sys_update_xml?sysparm_query=name=sys_ui_page_${page.sys_id}&sysparm_fields=sys_id`)) await call('DELETE', `/api/now/table/sys_update_xml/${entry.sys_id}`);
    console.log(`removed ${PAGE} (${page.sys_id}) from ${new URL(url).host}`);
  }
  if (!pages.length) console.log(`${PAGE} is not on ${new URL(url).host}.`);
} else {
  console.error('Usage: node bench/instance.mjs install|remove --auth <alias> --sdk-project <dir>');
  process.exit(2);
}
