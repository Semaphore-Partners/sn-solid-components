// Writes bench/results/report.html from the result sets in bench/results:
//   node bench/report-html.mjs
// One self-contained page: the scores as charts and tables, and what they show.
// The analysis text describes the runs of 2026-12-21; rewrite it if they change.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'results');
const sets = readdirSync(dir)
  .filter((file) => file.endsWith('.json'))
  .map((file) => {
    const results = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
    const native = results.filter((result) => result.implementation.startsWith('ui-')).length;
    const family = native === 0 ? 'wrappers' : native === results.length ? 'ui' : 'all';
    const onInstance = !results[0].where.startsWith('127.0.0.1');
    const cpu = results[0].cpuSlowdown ?? 1;
    return {
      file,
      family,
      id: `${onInstance ? 'instance' : 'local'}${cpu > 1 ? `-cpu${cpu}` : ''}`,
      label: onInstance ? `On demo5` : cpu > 1 ? `Local, CPU slowed ${cpu}×` : 'Local',
      order: onInstance ? 2 : cpu > 1 ? 1 : 0,
      where: onInstance ? results[0].where : 'headless Chrome on this Mac',
      options: results[0].options,
      results,
    };
  })
  .sort((a, b) => a.order - b.order);

const data = JSON.stringify(sets).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>sn-solid-components benchmark</title>
<style>
  :root {
    color-scheme: light;
    --surface: #ffffff; --surface-2: #f6f6f4; --rule: #e3e3df;
    --text: #191919; --text-2: #666666;
    --seismic: #00b894; --solid: #257de0; --react: #f47230; --ui-solid: #6a4ce2; --ui-react: #ee7fac;
    --good: #0a7a2f; --bad: #b3261e;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --surface: #191919; --surface-2: #222222; --rule: #353535;
      --text: #efefef; --text-2: #9c9c9c;
      --seismic: #00a888; --solid: #338ced; --react: #e76624; --ui-solid: #9887ef; --ui-react: #e24d8b;
      --good: #4cc26b; --bad: #f08a80;
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--surface); color: var(--text); font: 15px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
  main { max-width: 980px; margin: 0 auto; padding: 40px 24px 80px; }
  h1 { font-size: 28px; line-height: 1.2; margin: 0 0 6px; letter-spacing: -0.01em; }
  h2 { font-size: 20px; margin: 48px 0 6px; letter-spacing: -0.005em; }
  h3 { font-size: 15px; margin: 24px 0 4px; }
  p { margin: 8px 0; max-width: 72ch; }
  .lede { color: var(--text-2); max-width: 72ch; }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; }
  ul { margin: 8px 0; padding-left: 20px; max-width: 72ch; }
  li { margin: 4px 0; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin: 20px 0 8px; }
  .tile { background: var(--surface-2); border-radius: 10px; padding: 14px 16px; }
  .tile b { display: block; font-size: 26px; line-height: 1.15; font-variant-numeric: tabular-nums; }
  .tile span { color: var(--text-2); font-size: 13px; }
  .tile.worse b { color: var(--bad); }
  .controls { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; margin: 14px 0 6px; }
  .seg { display: inline-flex; border: 1px solid var(--rule); border-radius: 8px; overflow: hidden; }
  .seg button { font: inherit; font-size: 13px; padding: 5px 12px; border: 0; background: transparent; color: var(--text-2); cursor: pointer; }
  .seg button + button { border-left: 1px solid var(--rule); }
  .seg button[aria-pressed="true"] { background: var(--surface-2); color: var(--text); font-weight: 600; }
  .seg button:focus-visible { outline: 2px solid var(--solid); outline-offset: -2px; }
  .legend { display: flex; flex-wrap: wrap; gap: 16px; font-size: 13px; color: var(--text-2); margin: 6px 0 10px; }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 6px; vertical-align: -1px; }
  .chart { border-top: 1px solid var(--rule); }
  .group { display: grid; grid-template-columns: 170px 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--rule); align-items: center; }
  .group .name { font-size: 13px; }
  .group .name small { display: block; color: var(--text-2); }
  .bars { display: grid; gap: 2px; }
  .bar { display: flex; align-items: center; gap: 8px; height: 14px; cursor: default; }
  .bar .fill { height: 10px; border-radius: 0 4px 4px 0; min-width: 2px; }
  .bar .value { font-size: 12px; font-variant-numeric: tabular-nums; color: var(--text); white-space: nowrap; }
  .bar .value small { color: var(--text-2); }
  .bar:hover .fill, .bar:focus-visible .fill { filter: brightness(1.12); }
  .bar:focus-visible { outline: 2px solid var(--solid); outline-offset: 2px; }
  .note { color: var(--text-2); font-size: 13px; margin: 8px 0; }
  details { margin: 10px 0 0; }
  summary { cursor: pointer; color: var(--text-2); font-size: 13px; }
  table { border-collapse: collapse; font-size: 13px; margin: 10px 0; width: 100%; }
  th, td { text-align: right; padding: 5px 10px; border-bottom: 1px solid var(--rule); font-variant-numeric: tabular-nums; }
  th:first-child, td:first-child { text-align: left; }
  th { color: var(--text-2); font-weight: 600; }
  td small { color: var(--text-2); }
  table.what td, table.what th { text-align: left; vertical-align: top; }
  table.what td:first-child { white-space: nowrap; font-weight: 600; }
  ol.surprises { padding-left: 22px; max-width: 76ch; }
  ol.surprises li { margin: 10px 0; }
  .ratio-good { color: var(--good); font-weight: 600; }
  .ratio-bad { color: var(--bad); font-weight: 600; }
  #tip { position: fixed; pointer-events: none; background: var(--text); color: var(--surface); font-size: 12px; line-height: 1.45; padding: 7px 10px; border-radius: 6px; opacity: 0; transition: opacity 0.08s; z-index: 10; max-width: 260px; }
  #tip b { display: block; }
  @media (max-width: 640px) { .group { grid-template-columns: 1fr; gap: 4px; } }
</style>
</head>
<body>
<main>
  <h1>How fast are the layers over ServiceNow's components?</h1>
  <p class="lede">The same operations, timed under each layer that can draw ServiceNow's components: ours in Solid, ServiceNow's in React, and the Horizon elements with nothing over them. Run on 21 December 2026, locally and on the demo5 instance. Lower is better throughout.</p>

  <div class="tiles">
    <div class="tile"><b>≈ 4×</b><span><code>/ui</code> builds and disables a 1,000-row form about four times faster than <code>ui-react</code></span></div>
    <div class="tile"><b>4× to 22×</b><span>ServiceNow's React wrappers take that much longer than ours to swap two Horizon buttons</span></div>
    <div class="tile"><b>≈ 6×</b><span>plain components put 1,000 buttons on screen that much sooner than Horizon elements: 19 ms against 110 ms</span></div>
    <div class="tile"><b>≈ 0</b><span>difference a wrapper makes to mounting or updating Horizon elements: the elements are the cost</span></div>
    <div class="tile worse"><b>3.9×</b><span>the memory <code>/ui</code> holds for 10,000 buttons, against <code>ui-react</code>: 44 MB to 11 MB</span></div>
  </div>

  <h2>What was tested</h2>
  <p>Five pages, in two families. Section 1 below puts all five in one chart. The families differ in what ends up in the page; the pages within a family differ only in the layer that puts it there.</p>

  <h3>Family A: three ways to drive the Horizon elements</h3>
  <p>The Horizon elements (<code>now-button</code>, <code>now-input</code> and the rest) are ServiceNow's Seismic custom elements, the ones the platform's workspaces are built from. Each is a small application of its own: it has a private shadow root with its own styles, keeps its own state, and redraws itself with its own virtual DOM a moment <em>after</em> it is given new properties. Nothing outside can make it draw sooner.</p>
  <table class="what">
    <thead><tr><th>Page</th><th>Package</th><th>What the layer does</th></tr></thead>
    <tbody>
      <tr><td>Horizon elements alone</td><td>the elements, 19.8.2</td><td>Nothing. The page creates each element and sets its properties by hand. This is the least work possible, so it is the floor the other two are measured against.</td></tr>
      <tr><td>Our Solid wrappers</td><td><code>sn-solid-components</code> 0.3.0, Solid 2</td><td>One Solid component per element. It runs once, creates the element, and ties each property to a signal, so changing a label sets that one property on that one element and touches nothing else.</td></tr>
      <tr><td>ServiceNow's React wrappers</td><td><code>@servicenow/react-components</code> 0.1.8, React 19</td><td>One React component per element; the package ours was first ported from. On a change React runs the component again, compares the result with last time, and sets what differs.</td></tr>
    </tbody>
  </table>
  <p>In all three the element does the drawing. The layer only decides which properties to set and when.</p>

  <h3>Family B: two libraries with no Horizon elements at all</h3>
  <p>These draw ServiceNow's look with ordinary HTML: a real <code>button</code>, a real <code>input</code>, styled by ServiceNow's stylesheets. There is no shadow root and no second rendering engine, so the framework's work is all the work there is.</p>
  <table class="what">
    <thead><tr><th>Page</th><th>Package</th><th>How it is built</th></tr></thead>
    <tbody>
      <tr><td><code>ui-react</code></td><td><code>@servicenow/ui-react</code> 1.0.0, React 19</td><td>ServiceNow's own new React library. The select and the checkbox are built on Radix, which supplies keyboard handling and accessibility; the button and input are plain elements.</td></tr>
      <tr><td><code>/ui</code></td><td><code>sn-solid-components/ui</code> 0.3.0, Solid 2</td><td>Our port of that library. The same stylesheets and class names, so the two look alike. The select is built on Kobalte, Solid's counterpart to Radix; the button, input and checkbox are our own.</td></tr>
    </tbody>
  </table>

  <h3>The design difference that runs through both</h3>
  <ul>
    <li><b>React re-runs and compares.</b> A component is a function React calls again whenever something it depends on changes. React then compares the new description of the page with the old one and applies the differences. The cost of an update grows with how much is re-run and compared, which is why careful React code memoises (as these pages do).</li>
    <li><b>Solid wires once.</b> A component runs a single time. While it runs it connects each piece of changing data straight to the spot in the page that shows it. An update goes directly to that spot, with nothing re-run and nothing compared. The cost of that wiring is paid at creation, and kept in memory afterwards.</li>
  </ul>
  <p>Both halves of that last sentence show up in the results: Solid's updates are cheap, and its memory is not.</p>

  <h2>What stood out</h2>
  <ol class="surprises">
    <li><b>Most of a Horizon element's cost happens after the code has finished.</b> Creating 1,000 buttons returns in 17 ms, but they are not on screen until 111 ms. About 85% of the time is the elements drawing themselves afterwards, where no wrapper can reach. That is why the three pages of family A are indistinguishable: they differ only inside the 17 ms.</li>
    <li><b>A Horizon button costs many times what a plain one does.</b> At the same size, 1,000 Horizon buttons take about 110 ms to appear and 1,000 plain ones take 19 ms, one frame, which is as fast as this timing can read. At scale the per-button cost is about 0.11 ms against 0.007 ms in <code>/ui</code>, roughly 15 times. The script tells the same story: 1.6 MB for four Horizon elements against 189 kB for the four <code>/ui</code> components. The Horizon button does more (its own shadow root, styles and state), so this is the price of that design and not a like-for-like race, but it is the largest difference anywhere in the data, far larger than any difference between frameworks.</li>
    <li><b>For React, swapping two rows costs as much as building the whole list.</b> In <code>ui-react</code>, swap takes 136 ms and creating all 10,000 buttons takes 133 ms. Over the Horizon elements it is 116 ms against 115 ms. The rows swapped are the second and the second from last. When two rows far apart trade places, React's list algorithm is known to move every row between them instead of the two; these numbers fit that, though it was not traced here. With Horizon elements each move also makes the element redraw. Solid moves two nodes: 23 ms and 27 ms.</li>
    <li><b>Disabling a form is where React falls furthest behind, and only in family B.</b> Setting one flag on 3,000 controls takes <code>ui-react</code> 283 ms, more than half of what building the form took (527 ms). <code>/ui</code> takes 64 ms. Over the Horizon elements the same operation shows no difference at all (49 to 53 ms across the three), because there the element's own redraw swamps it.</li>
    <li><b>For forms, <code>ui-react</code> sits halfway between Horizon and <code>/ui</code>.</b> A 100-row form takes 77 ms as Horizon elements, 36 ms in <code>ui-react</code> and 18 ms in <code>/ui</code>; on a slowed CPU 390, 179 and 58 ms. Dropping the Horizon elements for ServiceNow's own React library halves the cost of a form. Our port takes it to between a quarter and a seventh.</li>
    <li><b>Solid uses four times the memory in family B, and no more than React in family A.</b> 44 MB against 11 MB for 10,000 buttons, but 16.5 MB against 16.7 MB over the Horizon elements. The usual expectation is that Solid is the lighter of the two. The wrappers show it can be; something in the <code>/ui</code> button is holding about 4 kB each, and it has not been traced.</li>
    <li><b>A slower CPU hurts <code>ui-react</code> more than proportionally.</b> With the CPU slowed 4×, <code>/ui</code>'s button creation slows 4.1× (74 to 305 ms) but <code>ui-react</code>'s slows 6.7× (133 to 895 ms), and its runs range from 533 to 1,341 ms. The cause is unknown; garbage collection during the run is a guess. So the gap between the two is wider on a slow device than the headline figures suggest.</li>
    <li><b>The instance made no difference.</b> Served from demo5 inside a signed-in session, every timing matched the local run to within about a frame.</li>
  </ol>

  <h2>1. All five at the same size</h2>
  <p>Every page given the same job: 1,000 buttons and 100 form rows, the size the Horizon elements can be run at. (At 10,000 Horizon elements a single run takes long enough that the runner times out.) At this size the two family B pages finish most operations inside one frame, so their "to paint" bars sit at the floor of about 17 ms; switch to "Call + layout", or to the slowed CPU, to tell them apart.</p>
  <div data-chart="all"></div>
  <h3>What it shows</h3>
  <ul>
    <li><b>The gap between the families dwarfs the gap between frameworks.</b> 1,000 buttons are on screen in about 110 ms as Horizon elements, by any of the three routes, and in 19 ms as plain ones, which is a single frame. With the CPU slowed four times it is about 560 ms against 30 ms.</li>
    <li><b>Forms: 77 ms, 36 ms, 18 ms.</b> A 100-row form takes about 77 ms as Horizon elements, 36 ms in <code>ui-react</code> and 18 ms in <code>/ui</code>. Slowed four times: about 390 ms, 179 ms and 58 ms.</li>
    <li><b>Updates to plain components never leave the first frame.</b> Relabelling all 1,000 buttons takes 45 ms over Horizon elements and 19 ms in either family B page, slowed CPU or not (24 ms).</li>
    <li><b>Moving from our wrappers to <code>/ui</code></b> is the last column of the table: about six times faster to create, four times for a form, and a ninth of the script (189 kB against 1,668 kB).</li>
    <li><b>Where the time goes differs.</b> In family A "Call + layout" is a small part of "To paint": the elements draw later. In family B the two are close: the framework's work is nearly all of it.</li>
  </ul>

  <h2>2. Family B in detail: <code>/ui</code> against <code>ui-react</code></h2>
  <p><code>/ui</code> is this library's Solid 2 port, on Kobalte. <code>@servicenow/ui-react</code> is the React package it mirrors, on Radix. Both use the same stylesheets and class names. Measured at 10,000 buttons and 1,000 form rows (an input, a select and a checkbox each), because at 1,000 buttons both finish inside a single frame.</p>
  <div data-chart="ui"></div>
  <h3>What it shows</h3>
  <ul>
    <li><b>Forms are where Solid pulls away.</b> Building 1,000 form rows takes 137 ms in <code>/ui</code> and 527 ms in <code>ui-react</code>; disabling all 3,000 controls takes 64 ms against 283 ms. Both are about four times faster, and stay four times faster with the CPU slowed.</li>
    <li><b>Creating buttons is about twice as fast</b> (74 ms against 133 ms), rising to three times on a slowed CPU (305 ms against 895 ms).</li>
    <li><b>Swapping two rows is six times faster</b> (23 ms against 136 ms), and nearly thirteen times on a slowed CPU. React's cost here is almost all in the call itself: 128 ms of the 136.</li>
    <li><b>Relabelling and clearing are a tie.</b> With memoised rows React re-renders only what changed, and both pages land within a frame of each other.</li>
    <li><b>Memory goes the other way.</b> With 10,000 buttons mounted <code>/ui</code> holds 44 MB of heap and <code>ui-react</code> 11 MB: roughly 4 kB a button against 1 kB. The cause has not been traced. Our <code>Button</code> sets up several reactive pieces per instance, which is the first place to look.</li>
  </ul>

  <h2>3. Family A in detail: wrappers over the Horizon elements</h2>
  <p>Our Solid wrappers and ServiceNow's <code>@servicenow/react-components</code> both drive the same Horizon (Seismic) custom elements, and here they are given the very same build of them. "Horizon elements alone" creates and updates the elements by hand, with no framework: it is the floor. Measured at 1,000 buttons and 100 form rows.</p>
  <div data-chart="wrappers"></div>
  <h3>What it shows</h3>
  <ul>
    <li><b>The elements are the cost.</b> Mounting 1,000 buttons takes about 110 ms whichever layer does it, and the bare elements take 111 ms on their own. Every row except one is within a frame (17 ms) across the three, which is the resolution of this timing.</li>
    <li><b>Swap is the exception.</b> ServiceNow's React wrappers take 116 ms where ours take 27 ms, and 585 ms against 27 ms with the CPU slowed four times. The call itself is 26 ms in React against under 1 ms in the others, and the rest is the elements redrawing, which is consistent with React moving many more elements than the two that changed. That explanation fits the numbers but was not traced.</li>
    <li><b>A wrapper buys convenience, not speed.</b> Ours adds about 50 kB of script to the elements' 1.6 MB and 2 MB of heap; React's adds about 195 kB and the same heap.</li>
  </ul>

  <h2>4. Local against demo5</h2>
  <p>The instance run used the same builds, served from a UI page on demo5 and driven in a signed-in Chrome. Every timing is within about a frame of the local run. That is expected: these operations use no instance data, so the instance only delivers the script. An instance will start to matter when the benchmark loads records, lists and forms from it, which it does not do yet.</p>
  <div id="agreement"></div>
  <p class="note">Heap figures from demo5 are left out: a connected browser cannot be told to collect garbage first, so they are not comparable.</p>

  <h2>How to read these numbers</h2>
  <ul>
    <li><b>"To paint"</b> is the time from the call until the result is in the DOM and painted, the median of 10 runs after 2 warm-ups. It moves in whole frames of about 17 ms, so a difference of one frame is noise.</li>
    <li><b>"Call + layout"</b> is the call plus style and layout. It is not tied to frames, so it separates fast pages. For Horizon elements it leaves out the drawing they do afterwards, so prefer "to paint" for family A.</li>
    <li><b>Compare the families in section 1 only.</b> Sections 2 and 3 run at different sizes (10,000 buttons against 1,000), so their bars cannot be set side by side. And remember that a Horizon element does more than a plain one.</li>
    <li><b>Each side is written the way a careful app would.</b> React rows are memoised and keyed; Solid rows hold their label in a signal.</li>
    <li><b>One machine, one browser.</b> Chrome on an Apple Mac; local runs are headless, the demo5 run is not. The slowed-CPU runs use Chrome's 4× throttle as a stand-in for a slower device.</li>
    <li><b>Not measured:</b> loading records, lists and forms from an instance, the library's 0.1.3 release on Solid 1, and anything in Firefox or Safari.</li>
  </ul>
  <p class="note">Versions: sn-solid-components 0.3.0 (source), Solid 2.0.5, Kobalte 2.1.1, React 19.2.9, @servicenow/react-components 0.1.8, @servicenow/ui-react 1.0.0, Horizon elements 19.8.2. Result files are in <code>bench/results/</code>; <code>bench/README.md</code> says how to run it again.</p>
</main>
<div id="tip" role="status"></div>
<script>
const SETS = ${data};
const NAMES = {
  'seismic-elements': { label: 'Horizon elements alone', color: 'var(--seismic)' },
  'solid-wrappers': { label: 'Our Solid wrappers', color: 'var(--solid)' },
  'react-wrappers': { label: "ServiceNow's React wrappers", color: 'var(--react)' },
  'ui-solid': { label: '/ui (Solid 2)', color: 'var(--ui-solid)' },
  'ui-react': { label: 'ui-react (React 19)', color: 'var(--ui-react)' },
};
const SCENARIOS = {
  create: ['Create', 'mount the buttons'],
  'update-tenth': ['Relabel every tenth', ''],
  'update-all': ['Relabel all', ''],
  swap: ['Swap two', ''],
  clear: ['Clear', 'remove the buttons'],
  'form-create': ['Create the form', 'input, select, checkbox per row'],
  'form-disable': ['Disable the form', 'every control'],
};
const METRICS = { median: 'To paint', workMedian: 'Call + layout' };
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const fmt = (ms) => (ms >= 100 ? Math.round(ms).toLocaleString() : ms.toFixed(1));
const tip = document.getElementById('tip');
function showTip(event, html) {
  tip.innerHTML = html;
  tip.style.opacity = 1;
  const x = Math.min(event.clientX + 14, innerWidth - tip.offsetWidth - 8);
  tip.style.left = x + 'px';
  tip.style.top = Math.min(event.clientY + 14, innerHeight - tip.offsetHeight - 8) + 'px';
}
const hideTip = () => (tip.style.opacity = 0);

function segmented(options, current, onPick, label) {
  const group = el('div', { className: 'seg', role: 'group', ariaLabel: label });
  for (const [value, text] of options) {
    const button = el('button', { type: 'button', textContent: text });
    button.setAttribute('aria-pressed', String(value === current));
    button.addEventListener('click', () => onPick(value));
    group.append(button);
  }
  return group;
}

function chart(root, family) {
  const sets = SETS.filter((set) => set.family === family);
  const state = { set: sets[0].id, metric: 'median' };
  function draw() {
    const set = sets.find((candidate) => candidate.id === state.set);
    const names = set.results.map((result) => result.implementation);
    const scenarios = set.results[0].scenarios.map((scenario) => scenario.name);
    const value = (result, name) => result.scenarios.find((scenario) => scenario.name === name);
    const max = Math.max(...set.results.flatMap((result) => result.scenarios.map((scenario) => scenario[state.metric])));
    root.replaceChildren(
      el('div', { className: 'controls' },
        segmented(sets.map((s) => [s.id, s.label]), state.set, (id) => { state.set = id; draw(); }, 'Which run'),
        segmented(Object.entries(METRICS), state.metric, (metric) => { state.metric = metric; draw(); }, 'Which timing'),
      ),
      el('div', { className: 'legend' }, ...names.map((name) => el('span', {}, el('i', { style: 'background:' + NAMES[name].color }), NAMES[name].label))),
      el('div', { className: 'chart' }, ...scenarios.map((name) =>
        el('div', { className: 'group' },
          el('div', { className: 'name' }, SCENARIOS[name][0], el('small', { textContent: SCENARIOS[name][1] })),
          el('div', { className: 'bars' }, ...set.results.map((result) => {
            const scenario = value(result, name);
            const ms = scenario[state.metric];
            const bar = el('div', { className: 'bar', tabIndex: 0 },
              el('div', { className: 'fill', style: 'background:' + NAMES[result.implementation].color + ';width:' + Math.max(0.3, (ms / max) * 82) + '%' }),
              el('span', { className: 'value', innerHTML: fmt(ms) + ' <small>ms</small>' }),
            );
            const text = '<b>' + NAMES[result.implementation].label + '</b>' + SCENARIOS[name][0] + '<br>To paint: ' + fmt(scenario.median) + ' ms (range ' + fmt(scenario.min) + ' to ' + fmt(scenario.max) + ')<br>Call + layout: ' + fmt(scenario.workMedian) + ' ms';
            bar.setAttribute('aria-label', text.replace(/<[^>]+>/g, ' '));
            bar.addEventListener('mousemove', (event) => showTip(event, text));
            bar.addEventListener('mouseleave', hideTip);
            bar.addEventListener('focus', () => { const box = bar.getBoundingClientRect(); showTip({ clientX: box.left + 40, clientY: box.bottom }, text); });
            bar.addEventListener('blur', hideTip);
            return bar;
          })),
        ),
      )),
      el('p', { className: 'note', textContent: set.label + ': ' + set.where + ', ' + set.options.rows.toLocaleString() + ' buttons and ' + set.options.formRows.toLocaleString() + ' form rows, median of ' + set.options.runs + ' runs. ' + METRICS[state.metric] + ', in milliseconds.' }),
      table(set, names, scenarios, value),
    );
  }
  function table(set, names, scenarios, value) {
    const pair = family === 'ui' ? ['ui-react', 'ui-solid'] : family === 'all' ? ['solid-wrappers', 'ui-solid'] : ['react-wrappers', 'solid-wrappers'];
    const pairLabel = family === 'all' ? 'Our wrappers ÷ /ui' : 'React ÷ Solid';
    const head = el('tr', {}, el('th', { textContent: 'ms, to paint (call + layout)' }), ...names.map((name) => el('th', { textContent: NAMES[name].label })), el('th', { textContent: pairLabel }));
    const rows = scenarios.map((name) => {
      const by = Object.fromEntries(set.results.map((result) => [result.implementation, value(result, name)]));
      const ratio = by[pair[0]].median / by[pair[1]].median;
      const cls = ratio >= 1.5 ? 'ratio-good' : ratio <= 0.67 ? 'ratio-bad' : '';
      return el('tr', {}, el('td', { textContent: SCENARIOS[name][0] }), ...names.map((n) => el('td', { innerHTML: fmt(by[n].median) + ' <small>(' + fmt(by[n].workMedian) + ')</small>' })), el('td', { className: cls, textContent: ratio.toFixed(1) + '×' }));
    });
    const extra = [['Heap with rows, MB', 'heapWithRowsMb'], ['Script, kB', 'scriptKb']]
      .filter(([, key]) => !(key === 'heapWithRowsMb' && set.id === 'instance'))
      .map(([label, key]) => el('tr', {}, el('td', { textContent: label }), ...set.results.map((result) => el('td', { textContent: result[key] == null ? 'n/a' : result[key].toLocaleString() })), el('td', {})));
    return el('details', { open: true }, el('summary', { textContent: 'The numbers' }), el('table', {}, el('thead', {}, head), el('tbody', {}, ...rows, ...extra)));
  }
  draw();
}
for (const root of document.querySelectorAll('[data-chart]')) chart(root, root.dataset.chart);

// Local against the instance: each page's to-paint median in both, and the gap.
(function agreement() {
  const rows = [];
  for (const family of ['ui', 'wrappers']) {
    const local = SETS.find((set) => set.family === family && set.id === 'local');
    const instance = SETS.find((set) => set.family === family && set.id === 'instance');
    if (!local || !instance) continue;
    for (const result of local.results) {
      const other = instance.results.find((candidate) => candidate.implementation === result.implementation);
      const gaps = result.scenarios.map((scenario) => Math.abs(scenario.median - other.scenarios.find((s) => s.name === scenario.name).median));
      const worst = result.scenarios[gaps.indexOf(Math.max(...gaps))];
      rows.push(el('tr', {}, el('td', { textContent: NAMES[result.implementation].label }), el('td', { textContent: fmt(gaps.reduce((a, b) => a + b, 0) / gaps.length) + ' ms' }), el('td', { textContent: fmt(Math.max(...gaps)) + ' ms' }), el('td', { textContent: SCENARIOS[worst.name][0] + ': ' + fmt(worst.median) + ' local, ' + fmt(other.scenarios.find((s) => s.name === worst.name).median) + ' on demo5' })));
    }
  }
  document.getElementById('agreement').append(el('table', {}, el('thead', {}, el('tr', {}, el('th', { textContent: 'Page' }), el('th', { textContent: 'Average gap' }), el('th', { textContent: 'Largest gap' }), el('th', { textContent: 'Where the largest gap is' }))), el('tbody', {}, ...rows)));
})();
</script>
</body>
</html>
`;
writeFileSync(path.join(dir, 'report.html'), html);
console.log(path.join(dir, 'report.html'));
