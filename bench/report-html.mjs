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
    --surface: #fbfaf8; --panel: #ffffff; --surface-2: #f1efea; --rule: #e2dfd8;
    --text: #1b1a18; --text-2: #63605a; --accent: #1f5fbf;
    --seismic: #00b894; --solid: #257de0; --react: #f47230; --ui-solid: #6a4ce2; --ui-react: #ee7fac;
    --good: #0a7a2f; --bad: #b3261e;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --surface: #151515; --panel: #1c1c1c; --surface-2: #262626; --rule: #333333;
      --text: #efefef; --text-2: #a3a09a; --accent: #7fb0ff;
      --seismic: #00a888; --solid: #338ced; --react: #e76624; --ui-solid: #9887ef; --ui-react: #e24d8b;
      --good: #4cc26b; --bad: #f08a80;
    }
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; scroll-padding-top: 16px; }
  body { margin: 0; background: var(--surface); color: var(--text); font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  main { max-width: 1040px; margin: 0 auto; padding: 56px 28px 96px; }
  h1 { font-size: 34px; line-height: 1.15; margin: 0 0 12px; letter-spacing: -0.02em; text-wrap: balance; }
  h2 { font-size: 24px; line-height: 1.25; margin: 72px 0 10px; padding-top: 28px; border-top: 1px solid var(--rule); letter-spacing: -0.01em; }
  h3 { font-size: 17px; line-height: 1.35; margin: 32px 0 6px; }
  p { margin: 10px 0; max-width: 70ch; }
  a { color: var(--accent); text-underline-offset: 2px; }
  .lede { color: var(--text-2); font-size: 18px; max-width: 66ch; }
  code { font: 0.86em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--surface-2); padding: 1px 5px; border-radius: 4px; white-space: nowrap; }
  ul, ol { margin: 10px 0; padding-left: 22px; max-width: 70ch; }
  li { margin: 7px 0; }
  .contents { display: flex; flex-wrap: wrap; gap: 6px 8px; margin: 22px 0 6px; }
  .contents a { font-size: 13.5px; text-decoration: none; color: var(--text-2); border: 1px solid var(--rule); border-radius: 999px; padding: 4px 12px; background: var(--panel); }
  .contents a:hover, .contents a:focus-visible { color: var(--text); border-color: var(--text-2); }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 26px 0 8px; }
  .tile { background: var(--panel); border: 1px solid var(--rule); border-radius: 12px; padding: 16px 16px 14px; }
  .tile b { display: block; font-size: 28px; line-height: 1.1; margin-bottom: 6px; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
  .tile span { color: var(--text-2); font-size: 13.5px; line-height: 1.45; display: block; }
  .tile.worse b { color: var(--bad); }
  .panel { background: var(--panel); border: 1px solid var(--rule); border-radius: 14px; padding: 22px 24px 18px; margin: 22px 0; }
  .panel > p { color: var(--text-2); font-size: 14.5px; }
  .kicker { font-size: 12px !important; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-2); margin: 0 0 2px; }
  .panel-title { font-size: 20px; margin: 0 0 6px; letter-spacing: -0.01em; }
  .controls { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; margin: 16px 0 8px; }
  .seg { display: inline-flex; border: 1px solid var(--rule); border-radius: 8px; overflow: hidden; background: var(--surface); }
  .seg button { font: inherit; font-size: 13px; padding: 6px 13px; border: 0; background: transparent; color: var(--text-2); cursor: pointer; }
  .seg button + button { border-left: 1px solid var(--rule); }
  .seg button[aria-pressed="true"] { background: var(--text); color: var(--panel); font-weight: 600; }
  .seg button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 13px; color: var(--text-2); margin: 8px 0 10px; }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
  .chart { border-top: 1px solid var(--rule); }
  .group { display: grid; grid-template-columns: 180px 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--rule); align-items: center; }
  .group .name { font-size: 14px; font-weight: 600; }
  .group .name small { display: block; color: var(--text-2); font-weight: 400; font-size: 12px; }
  .bars { display: grid; gap: 2px; }
  .bar { display: flex; align-items: center; gap: 8px; height: 15px; cursor: default; border-radius: 4px; }
  .bar .fill { height: 10px; border-radius: 0 4px 4px 0; min-width: 2px; }
  .bar .value { font-size: 12.5px; font-variant-numeric: tabular-nums; color: var(--text); white-space: nowrap; }
  .bar .value small { color: var(--text-2); }
  .bar:hover .fill, .bar:focus-visible .fill { filter: brightness(1.12); }
  .bar:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .note { color: var(--text-2); font-size: 13px; line-height: 1.5; margin: 10px 0; max-width: 78ch; }
  details { margin: 12px 0 0; }
  summary { cursor: pointer; color: var(--text-2); font-size: 13px; font-weight: 600; }
  .table-wrap { overflow-x: auto; }
  table { border-collapse: collapse; font-size: 13.5px; margin: 10px 0; width: 100%; }
  th, td { text-align: right; padding: 7px 10px; border-bottom: 1px solid var(--rule); font-variant-numeric: tabular-nums; }
  th:first-child, td:first-child { text-align: left; padding-left: 0; }
  th { color: var(--text-2); font-weight: 600; font-size: 12.5px; vertical-align: bottom; line-height: 1.3; }
  tbody tr:last-child td { border-bottom: 0; }
  td small { color: var(--text-2); }
  table.numbers td { white-space: nowrap; }
  table.numbers td:first-child { font-weight: 600; }
  .x { display: inline-block; min-width: 4em; text-align: right; color: var(--text-2); font-size: 12px; }
  .x.ratio-good { color: var(--good); font-weight: 600; } .x.ratio-bad { color: var(--bad); font-weight: 600; }
  table.what td, table.what th { text-align: left; vertical-align: top; }
  table.what td:first-child { white-space: nowrap; font-weight: 600; padding-right: 18px; }
  ol.surprises { list-style: none; padding: 0; max-width: none; counter-reset: finding; }
  ol.surprises > li { counter-increment: finding; position: relative; background: var(--panel); border: 1px solid var(--rule); border-radius: 12px; padding: 16px 20px 16px 58px; margin: 12px 0; max-width: 86ch; }
  ol.surprises > li::before { content: counter(finding); position: absolute; left: 18px; top: 15px; width: 26px; height: 26px; border-radius: 50%; background: var(--surface-2); color: var(--text-2); font-size: 13px; font-weight: 700; display: grid; place-items: center; }
  .why { display: block; margin-top: 10px; padding: 2px 0 2px 14px; border-left: 3px solid var(--rule); color: var(--text-2); font-size: 14.5px; }
  .why b { color: var(--text); }
  table.mini { width: auto; margin: 10px 0; font-size: 13.5px; }
  table.mini th, table.mini td { text-align: left; padding: 4px 20px 4px 0; }
  #tip { position: fixed; pointer-events: none; background: var(--text); color: var(--surface); font-size: 12px; line-height: 1.45; padding: 7px 10px; border-radius: 6px; opacity: 0; transition: opacity 0.08s; z-index: 10; max-width: 260px; }
  #tip b { display: block; }
  @media (max-width: 680px) { main { padding: 32px 16px 64px; } .group { grid-template-columns: 1fr; gap: 4px; } .panel { padding: 16px; } h1 { font-size: 27px; } }
  @media print { .controls, .contents { display: none; } .panel, ol.surprises > li { break-inside: avoid; } }
</style>
</head>
<body>
<main>

  <h1>How fast are the layers over ServiceNow's components?</h1>
  <p class="lede">The same operations, timed under each layer that can draw ServiceNow's components: ours in Solid, ServiceNow's in React, and the Seismic components with nothing over them. Run on 21 December 2026, locally and on the demo5 instance. Lower is better throughout.</p>

  <nav class="contents" aria-label="Contents">
    <a href="#results">The results</a>
    <a href="#findings">What stood out, and why</a>
    <a href="#reading">What each chart shows</a>
    <a href="#tested">What was tested</a>
    <a href="#fair">Is the comparison fair?</a>
    <a href="#method">How to read the numbers</a>
  </nav>

  <div class="tiles">
    <div class="tile"><b>≈ 6×</b><span>plain components put 1,000 buttons on screen that much sooner than Seismic components: 18 ms against 110 ms</span></div>
    <div class="tile"><b>≈ 0</b><span>difference a wrapper makes to mounting or updating Seismic components: the components are the cost</span></div>
    <div class="tile"><b>9,997</b><span>buttons React moves to swap two rows of 10,000. Solid moves 2</span></div>
    <div class="tile"><b>≈ 4×</b><span><code>/ui</code> builds a form faster than <code>ui-react</code>, and nearly all of it is the select</span></div>
    <div class="tile worse"><b>1.7×</b><span>the memory <code>/ui</code> holds for 10,000 buttons against <code>ui-react</code>. It was 3.9× until this benchmark found why</span></div>
  </div>

  <h2 id="results">The results</h2>
  <p>Five pages do the same jobs. Three drive ServiceNow's <b>Seismic components</b> (<code>now-button</code> and the rest): the components by hand, through our Solid wrappers, and through ServiceNow's React wrappers. Two draw the same Horizon look with plain HTML and no Seismic underneath: our <code>/ui</code> in Solid and ServiceNow's <code>ui-react</code> in React. <a href="#tested">More on each</a>. Lower is better; hover a bar for its range.</p>

  <section class="panel" id="all">
    <p class="kicker">Chart 1 · 1,000 buttons, 100 form rows</p>
    <h3 class="panel-title">All five, at the same size</h3>
  <p>Every page given the same job: 1,000 buttons and 100 form rows, the size the Seismic components can be run at. (At 10,000 Seismic components a single run takes long enough that the runner times out.) At this size the two plain-HTML pages finish most operations inside one frame, so their "to paint" bars sit at the floor of about 17 ms; switch to "Call + layout", or to the slowed CPU, to tell them apart.</p>
  <div data-chart="all"></div>

  </section>
  <section class="panel" id="plain">
    <p class="kicker">Chart 2 · 10,000 buttons, 1,000 form rows</p>
    <h3 class="panel-title"><code>/ui</code> against <code>ui-react</code>, at ten times the size</h3>
  <p><code>/ui</code> is this library's Solid 2 port, on Kobalte. <code>@servicenow/ui-react</code> is the React package it mirrors, on Radix. Both use the same stylesheets and class names. Measured at 10,000 buttons and 1,000 form rows (an input, a select and a checkbox each), because at 1,000 buttons both finish inside a single frame.</p>
  <div data-chart="ui"></div>

  </section>
  <section class="panel" id="seismic">
    <p class="kicker">Chart 3 · 1,000 buttons, 100 form rows</p>
    <h3 class="panel-title">The three ways to drive Seismic components</h3>
  <p>Our Solid wrappers and ServiceNow's <code>@servicenow/react-components</code> both drive the same Seismic custom elements, and here they are given the very same build of them. "Seismic components alone" creates and updates the elements by hand, with no framework: it is the floor. Measured at 1,000 buttons and 100 form rows.</p>
  <div data-chart="wrappers"></div>

  </section>
  <section class="panel" id="instance">
    <p class="kicker">Table 4 · the same builds, served from an instance</p>
    <h3 class="panel-title">Local against demo5</h3>
  <p>The instance run used the same builds, served from a UI page on demo5 and driven in a signed-in Chrome. Every timing is within about a frame of the local run. That is expected: these operations use no instance data, so the instance only delivers the script. (The demo5 wrapper run predates the button fix, which does not touch the wrappers.) An instance will start to matter when the benchmark loads records, lists and forms from it, which it does not do yet.</p>
  <div id="agreement"></div>
  <p class="note">Heap figures from demo5 are left out: a connected browser cannot be told to collect garbage first, so they are not comparable.</p>
  </section>

  <h2 id="findings">What stood out, and what explains it</h2>
  <p>Each of these looked odd enough to check. The checks are small experiments in <code>bench/probe</code> that mount one thing at a time and measure it; <code>node bench/probe.mjs</code> runs them again.</p>
  <ol class="surprises">
    <li><b>Most of a Seismic component's cost happens after the code has finished.</b> Creating 1,000 buttons returns in 17 ms, but they are not on screen until about 110 ms. About 85% of the time is the components drawing themselves afterwards, where no wrapper can reach. That is why the three pages of family A are indistinguishable: they differ only inside the 17 ms.</li>
    <li><b>A Seismic button costs many times what a plain one does.</b> At the same size, 1,000 Seismic buttons take about 110 ms to appear and 1,000 plain ones take 18 ms, one frame, which is as fast as this timing can read; with the CPU slowed four times it is about 550 ms against 25 ms. The script tells the same story: 1.6 MB for four Seismic components against 189 kB for the four <code>/ui</code> ones. The Seismic button does more (its own shadow root, styles and state), so this is the price of that design and not a like-for-like race, but it is the largest difference anywhere in the data, far larger than any difference between frameworks.</li>
    <li><b>For React, swapping two rows costs as much as building the whole list.</b> In <code>ui-react</code>, swap takes 131 ms and creating all 10,000 buttons takes 126 ms. <span class="why"><b>Checked:</b> with plain buttons and no library at all, React moved 9,997 of the 10,000 buttons to exchange the second with the second from last; Solid moved 2. This is how React reorders a keyed list: it keeps rows that are already in rising order and moves the rest, and one row jumping to the front puts almost every other row out of order. It is not a mistake in how the page uses React, and memoising does not help, because no component re-renders: the cost is moving DOM nodes. </span>
      <span class="why"><b>Checked again for the Seismic wrappers,</b> where the result looked most like a flaw in the test (116 ms against 27 ms for 1,000 buttons). Five experiments on 1,000 Seismic buttons, each timed until the page went quiet, which takes about 65 ms even when nothing happens:
      <table class="mini"><thead><tr><th>What was done</th><th>Components moved</th><th>Time</th></tr></thead><tbody>
      <tr><td>React wrappers: swap rows 2 and 999 (the benchmark's swap)</td><td>997</td><td>139 ms</td></tr>
      <tr><td>React wrappers: swap rows 2 and 3</td><td>1</td><td>65 ms</td></tr>
      <tr><td>React wrappers: set the same rows again</td><td>0</td><td>66 ms</td></tr>
      <tr><td>No framework: move 2 components by hand</td><td>2</td><td>65 ms</td></tr>
      <tr><td>No framework: move 997 components by hand</td><td>998</td><td>133 ms</td></tr>
      </tbody></table>
      Swapping neighbours costs React nothing, and moving the same 997 components by hand costs what React's swap costs. So the time is the moves, each of which makes a Seismic component redraw, and React makes them because of how it reorders a list. The test is not flawed, but it is React's worst case: rows far apart. A drag of one row to the top of a long list, or a re-sort, hits it; exchanging neighbours does not.</span></li>
    <li><b>The form gap is a select gap.</b> <code>/ui</code> builds a 1,000-row form in 132 ms and <code>ui-react</code> in 496 ms. <span class="why"><b>Checked</b>, one control at a time, 1,000 of each:
      <table class="mini"><thead><tr><th>create, then disable (ms)</th><th><code>/ui</code></th><th><code>ui-react</code></th></tr></thead><tbody>
      <tr><td>Input</td><td>13, then 17</td><td>9, then 17</td></tr>
      <tr><td>Checkbox</td><td>15, then 12</td><td>39, then 19</td></tr>
      <tr><td>Select, 5 options</td><td>90, then 62</td><td>394, then 151</td></tr>
      <tr><td>Select, 2 options</td><td></td><td>266, then 103</td></tr>
      </tbody></table>
      Inputs tie, and React is slightly ahead. The select is nearly 90% of <code>ui-react</code>'s form. Its cost grows with the number of options even though every select is closed: Radix mounts each option as a component while the list is shut, so that it can show the chosen option's text. Kobalte is handed the options as data and builds nothing until the list opens. So this result compares two select designs far more than it compares React with Solid. A form with no selects would show almost no difference.</span></li>
    <li><b>Disabling follows the same pattern.</b> 257 ms against 60 ms for 3,000 controls, and again the select is most of it (151 of about 187 ms in <code>ui-react</code>). Part of this one <em>is</em> the framework: React re-runs each row and everything in it to change one flag, where Solid sets the flag on the three controls.</li>
    <li><b><code>/ui</code> used four times the memory of <code>ui-react</code>, and this was our bug.</b> The first run measured 44 MB against 11 MB for 10,000 buttons. <span class="why"><b>Checked:</b> a plain Solid button holds 0.6 kB and ours held 4.3 kB. Of that, 2.8 kB was two conditional wrappers for a leading and trailing icon, set up on every button whether or not it had one. A button given no icon now skips them. It holds 1.6 kB, the 10,000 take 19 MB, and creating them went from 74 ms to 50 ms. What remains (about twice <code>ui-react</code>'s 0.8 kB) is the cost of keeping each property separately updatable, which is the trade Solid makes. Other <code>/ui</code> components have not been checked for the same pattern.</span></li>
    <li><b>A slower CPU seemed to hurt <code>ui-react</code> more than proportionally.</b> With the CPU slowed 4×, creating 10,000 buttons had a median of 817 ms, 6.5× its normal 126 ms. <span class="why"><b>Checked:</b> the ten runs fall into two groups. About half take 525 to 575 ms, which is the expected 4×; the rest take 800 to 1,570 ms, with the extra time inside the call. So the usual cost is proportional and something intermittent doubles it. A garbage-collection pause fits (React allocates a new description of all 10,000 rows on each update) but was not confirmed. <code>/ui</code>'s runs stay within 197 to 243 ms.</span></li>
    <li><b>The instance made no difference.</b> Served from demo5 inside a signed-in session, every timing matched the local run to within about a frame.</li>
  </ol>

  <h2 id="reading">What each chart shows</h2>
  <h3>Chart 1: all five at the same size</h3>
  <ul>
    <li><b>The gap between the families dwarfs the gap between frameworks.</b> 1,000 buttons are on screen in about 110 ms as Seismic components, by any of the three routes, and in 18 ms as plain ones, which is a single frame. With the CPU slowed four times it is about 550 ms against 25 ms.</li>
    <li><b>Forms: 78 ms, 36 ms, 18 ms.</b> A 100-row form takes about 78 ms as Seismic components, 36 ms in <code>ui-react</code> and 18 ms in <code>/ui</code>. Slowed four times: about 390 ms, 175 ms and 60 ms.</li>
    <li><b>Updates to plain components never leave the first frame.</b> Relabelling all 1,000 buttons takes about 47 ms over Seismic components and 19 ms in either plain-HTML page, and still only 23 ms with the CPU slowed.</li>
    <li><b>Moving from our wrappers to <code>/ui</code></b>: about six times faster to create, four times for a form, and a ninth of the script (189 kB against 1,668 kB).</li>
    <li><b>Where the time goes differs.</b> In family A "Call + layout" is a small part of "To paint": the components draw later. In family B the two are close: the framework's work is nearly all of it.</li>
  </ul>
  <h3>Chart 2: <code>/ui</code> against <code>ui-react</code></h3>
  <ul>
    <li><b>Forms: about four times faster, because of the select.</b> Building 1,000 form rows takes 132 ms in <code>/ui</code> and 496 ms in <code>ui-react</code>; disabling all 3,000 controls takes 60 ms against 257 ms. The same ratios hold with the CPU slowed. The per-control breakdown is under "What stood out".</li>
    <li><b>Creating buttons is about 2.5 times faster</b> (50 ms against 126 ms).</li>
    <li><b>Swapping two rows is about six times faster</b> (23 ms against 131 ms), and fourteen times on a slowed CPU (39 ms against 556 ms).</li>
    <li><b>Relabelling and clearing are a tie.</b> With memoised rows React re-renders only what changed, and both pages land within a frame of each other.</li>
    <li><b>Memory still favours React</b>, 19 MB against 11 MB, down from 44 MB before the button fix.</li>
  </ul>
  <h3>Chart 3: the wrappers over Seismic components</h3>
  <ul>
    <li><b>The elements are the cost.</b> Mounting 1,000 buttons takes about 110 ms whichever layer does it, and the bare elements take 111 ms on their own. Every row except one is within a frame (17 ms) across the three, which is the resolution of this timing.</li>
    <li><b>Swap is the exception.</b> ServiceNow's React wrappers take 116 ms where ours take 27 ms, and 585 ms against 27 ms with the CPU slowed four times. The call itself is 26 ms in React against under 1 ms in the others, and the rest is the elements redrawing, which is consistent with React moving many more elements than the two that changed. The per-library check in "What stood out" confirms it: React moves nearly every row.</li>
    <li><b>A wrapper buys convenience, not speed.</b> Ours adds about 50 kB of script to the components' 1.6 MB and 2 MB of heap; React's adds about 195 kB and the same heap.</li>
  </ul>

  <h2 id="tested">What was tested</h2>
  <p>Five pages, in two families. The families differ in what ends up in the page; the pages within a family differ only in the layer that puts it there.</p>

  <h3>Family A: three ways to drive the Seismic components</h3>
  <p>The Seismic components (<code>now-button</code>, <code>now-input</code> and the rest) are ServiceNow's custom elements, built on its Seismic framework: the ones the platform's workspaces are made from. Horizon is the design system, the look itself, and all five pages draw it; what sets this family apart is Seismic. Each is a small application of its own: it has a private shadow root with its own styles, keeps its own state, and redraws itself with its own virtual DOM a moment <em>after</em> it is given new properties. Nothing outside can make it draw sooner.</p>
  <table class="what">
    <thead><tr><th>Page</th><th>Package</th><th>What the layer does</th></tr></thead>
    <tbody>
      <tr><td>Seismic components alone</td><td><code>@servicenow/now-button</code> and the rest, 19.8.2</td><td>Nothing. The page creates each element and sets its properties by hand. This is the least work possible, so it is the floor the other two are measured against.</td></tr>
      <tr><td>Our Solid wrappers</td><td><code>sn-solid-components</code> 0.3.0, Solid 2</td><td>One Solid component per element. It runs once, creates the element, and ties each property to a signal, so changing a label sets that one property on that one element and touches nothing else.</td></tr>
      <tr><td>ServiceNow's React wrappers</td><td><code>@servicenow/react-components</code> 0.1.8, React 19</td><td>One React component per element; the package ours was first ported from. On a change React runs the component again, compares the result with last time, and sets what differs.</td></tr>
    </tbody>
  </table>
  <p>In all three the element does the drawing. The layer only decides which properties to set and when.</p>

  <h3>Family B: two libraries with no Seismic underneath</h3>
  <p>These draw the same Horizon look with ordinary HTML: a real <code>button</code>, a real <code>input</code>, styled by ServiceNow's stylesheets. There is no shadow root and no second rendering engine, so the framework's work is all the work there is.</p>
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
  <p>Both halves of that last sentence show up in the results: Solid's updates are cheap, and it holds more memory per component.</p>

  <h2 id="fair">Is the comparison fair?</h2>
  <p>The two work so differently that a benchmark can easily favour one by writing the other badly. What was checked:</p>
  <ul>
    <li><b>Both are production builds.</b> React's is its minified production bundle. Solid's carries none of its development diagnostics. A development build of either would be several times slower.</li>
    <li><b>One React.</b> Both React pages use the same single copy of React 19.2.9.</li>
    <li><b>React is written as a careful React app would be.</b> Rows are memoised components with stable keys and a stable click handler, so an update re-renders only the rows whose data changed. Each operation is one state update.</li>
    <li><b>Solid is written as Solid intends.</b> Each row's label is its own signal, lists use <code>For</code>, and props are never destructured, so an update reaches only the node that shows it.</li>
    <li><b>Both are timed the same way.</b> Each side is told to apply its update immediately (<code>flushSync</code> in React, <code>flush</code> in Solid), so neither is charged for the other's scheduling.</li>
    <li><b>Each library's components are used as its documentation shows.</b> This is where the designs differ most: <code>ui-react</code>'s select takes its options as child components and <code>/ui</code>'s takes them as data. That is each library's documented use, not a choice made here, but it decides the form result, as above.</li>
  </ul>
  <p>What this leaves:</p>
  <ul>
    <li><b>No misuse was found that changes a conclusion.</b> The one defect found was in our own <code>/ui</code> button, and it made Solid look worse, not better. It is fixed and the runs repeated.</li>
    <li><b>One small asymmetry remains.</b> The Solid form passes each input and select its value; the React form passes a starting value and leaves the control to manage itself, which is the usual React way to avoid a handler on every control. Inputs tie in the per-control check, so this does not appear to matter.</li>
    <li><b>The headline "about 4× for forms" should be read as "<code>/ui</code>'s select against <code>ui-react</code>'s select".</b> For buttons, inputs and checkboxes the two libraries are between equal and about 2.5× apart.</li>
  </ul>

  <h2 id="method">How to read these numbers</h2>
  <ul>
    <li><b>"To paint"</b> is the time from the call until the result is in the DOM and painted, the median of 10 runs after 2 warm-ups. It moves in whole frames of about 17 ms, so a difference of one frame is noise.</li>
    <li><b>"Call + layout"</b> is the call plus style and layout. It is not tied to frames, so it separates fast pages. For Seismic components it leaves out the drawing they do afterwards, so prefer "to paint" for family A.</li>
    <li><b>Compare the families in chart 1 only.</b> Charts 2 and 3 run at different sizes (10,000 buttons against 1,000), so their bars cannot be set side by side. And remember that a Seismic component does more than a plain one.</li>
    <li><b>Each side is written the way a careful app would.</b> React rows are memoised and keyed; Solid rows hold their label in a signal.</li>
    <li><b>One machine, one browser.</b> Chrome on an Apple Mac; local runs are headless, the demo5 run is not. The slowed-CPU runs use Chrome's 4× throttle as a stand-in for a slower device.</li>
    <li><b>Not measured:</b> loading records, lists and forms from an instance, the library's 0.1.3 release on Solid 1, and anything in Firefox or Safari.</li>
  </ul>
  <p class="note">Versions: sn-solid-components 0.3.0 (source), Solid 2.0.5, Kobalte 2.1.1, React 19.2.9, @servicenow/react-components 0.1.8, @servicenow/ui-react 1.0.0, Seismic components 19.8.2. Result files are in <code>bench/results/</code>; <code>bench/README.md</code> says how to run it again.</p>
</main>
<div id="tip" role="status"></div>
<script>
const SETS = ${data};
const NAMES = {
  'seismic-elements': { label: 'Seismic components alone', color: 'var(--seismic)' },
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
  // Every cell carries its multiple of one baseline column: the Horizon
  // elements alone where they are in the run, ServiceNow's ui-react otherwise.
  function table(set, names, scenarios, value) {
    const base = names.includes('seismic-elements') ? 'seismic-elements' : 'ui-react';
    // Signed, from the baseline's side: +5.8× is 5.8 times faster (or smaller)
    // than the baseline, −3.9× is 3.9 times slower (or larger). Within a tenth
    // either way reads as the same.
    const times = (factor) => (factor >= 10 ? Math.round(factor) : factor.toFixed(1)) + '×';
    const multiple = (ms, baseline, isBase) => {
      if (isBase) return '<span class="x">1×</span>';
      const faster = baseline / ms;
      if (faster > 1 / 1.1 && faster < 1.1) return '<span class="x">≈ 1×</span>';
      return faster > 1 ? '<span class="x ratio-good">+' + times(faster) + '</span>' : '<span class="x ratio-bad">−' + times(1 / faster) + '</span>';
    };
    const head = el('tr', {}, el('th', { textContent: METRICS[state.metric] + ', ms' }), ...names.map((name) => el('th', { textContent: NAMES[name].label + (name === base ? ' (1×)' : '') })));
    const rows = scenarios.map((name) => {
      const by = Object.fromEntries(set.results.map((result) => [result.implementation, value(result, name)]));
      return el('tr', {}, el('td', { textContent: SCENARIOS[name][0] }), ...names.map((n) => el('td', { innerHTML: fmt(by[n][state.metric]) + ' ' + multiple(by[n][state.metric], by[base][state.metric], n === base) })));
    });
    const baseResult = set.results.find((result) => result.implementation === base);
    const extra = [['Heap with rows, MB', 'heapWithRowsMb'], ['Script, kB', 'scriptKb']]
      .filter(([, key]) => !(key === 'heapWithRowsMb' && set.id === 'instance'))
      .map(([label, key]) => el('tr', {}, el('td', { textContent: label }), ...set.results.map((result) => el('td', { innerHTML: result[key] == null ? 'n/a' : result[key].toLocaleString() + ' ' + multiple(result[key], baseResult[key], result.implementation === base) }))));
    return el('details', { open: true },
      el('summary', { textContent: 'The numbers' }),
      el('div', { className: 'table-wrap' }, el('table', { className: 'numbers' }, el('thead', {}, head), el('tbody', {}, ...rows, ...extra))),
      el('p', { className: 'note', textContent: 'Beside each figure is how it compares with ' + NAMES[base].label + ', which is 1×: +5.8× means 5.8 times faster (or smaller), −3.9× means 3.9 times slower (or larger), and ≈ 1× means within a tenth either way. For timings to paint, anything under about 17 ms apart is one frame and may be noise. The switches above change which run and which timing the table shows.' }));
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
