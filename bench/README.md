# Benchmark

Times the same operations in two families of pages. Compare within a family,
not across: the two draw different things.

**Wrappers over the Seismic components**

| Page | What it is |
|---|---|
| `seismic` | The elements alone, created and updated by hand. The floor. |
| `solid` | This library's wrappers (`src/index.tsx`), Solid 2. |
| `react` | ServiceNow's `@servicenow/react-components`, React 19. |

All three use the Seismic components from this repo's `node_modules`, built the
same way, so only the layer above them differs.

**Components with no Seismic components under them**

| Page | What it is |
|---|---|
| `ui-solid` | This library's `/ui` (`src/ui`), Solid 2 on Kobalte. |
| `ui-react` | ServiceNow's `@servicenow/ui-react`, React 19 on Radix. |

Both use the same stylesheets and class names.

**The order sheet: Solid and React alone**

| Page | What it is |
|---|---|
| `sheet-solid` | A plain table, Solid 2. Each quantity is a signal and each figure a memo. |
| `sheet-react` | The same table, React 19. Rows and groups memoised, each figure memoised. |

No component library on either side. See [The order sheet](#the-order-sheet).

## Operations

Modelled on [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark):
`create` 1,000 buttons, `update-tenth`, `update-all`, `swap` two, `clear`, then
`form-create` 100 rows of an input, a select and a checkbox, and `form-disable`
all 300 controls. Each is timed from the call until the result is in the
elements' shadow DOM and painted; the median of the measured runs is reported.

"To paint" steps in whole frames (about 16.7 ms at 60 Hz), because painted is
only knowable at a frame. A difference of one frame between two pages is noise.

"Call + layout" is the call plus the style and layout of what it left in the
page. It is not tied to frames, so it separates pages that all paint within
one, which the second family does at 1,000 buttons: run that family larger.
For the Seismic components it leaves out the drawing they do afterwards, so
read "to paint" for the first family.

## The order sheet

The pages above mostly draw things. This one changes what is already drawn.
Each row's total comes from its quantity, its price and the sheet's tax rate;
each 100 rows have a subtotal; the sheet has a grand total and a count of rows
over a threshold. So one quantity feeds four figures, three levels deep.

| Operation | What it does |
|---|---|
| `cell` | Changes one quantity. |
| `ticker` | Changes 1,000 quantities one at a time, the page brought up to date after each. |
| `batch` | Changes the same 1,000 as one change. The control for `ticker`. |
| `rate` | Changes the tax rate, which every row depends on. |

Read "call" here (`syncMedian` in the result file; "call + layout" in the
report adds one layout): every page paints within a frame or two, so "to
paint" hides the difference. The runner keeps its own copy of the sheet and
fails a run whose page shows a different figure.

Solid's page counts the rows over the threshold a group at a time. Written as
one memo over every row it re-read the whole sheet on each change, and at
10,000 rows its `ticker` took 167 ms against React's 63 ms (ten runs). React's
page could be made to skip more with a hand-built store and a subscription per
row; it is written as a careful app has it, not as a signals library.

## Run it

```sh
(cd bench/react && pnpm install --ignore-workspace)   # once: React and the driver
node bench/build.mjs                                   # one page per implementation
node bench/run.mjs --impl seismic,solid,react --label local-wrappers
node bench/run.mjs --impl ui-solid,ui-react --rows 10000 --formRows 1000 --label local-ui
node bench/run.mjs --impl sheet-solid,sheet-react --rows 10000 --label local-sheet
node bench/run.mjs --cpu 4 …                           # with the CPU slowed 4x
node bench/run.mjs --runs 10 --rounds 10 …             # 100 runs a page, the pages taking turns
node bench/report.mjs bench/results/*.json             # print saved results again
```

`run.mjs` writes `bench/results/<label>-<time>.json`. Its other flags are at
the top of the file. `report-html.mjs` draws every result file at the top of
that folder, and its text is written around the 21 December sets there; later
sets are kept in a folder named for their date (`results/2026-12-31/`).

`--rounds` opens every page afresh each round and pools the samples, so a
machine that warms up or is busy for a while slows every page alike. The
report gives each operation's median and the middle half of its runs.

## Memory

Read five times a round, each after a forced collection, with the buttons
mounted and again with the list cleared:

- `heap MB` is the JS heap with the buttons mounted, and `heap empty MB` what
  the page holds before any. The elements themselves are kept outside the JS
  heap, so this leaves them out.
- `page MB` is the whole page's memory, elements included
  (`measureUserAgentSpecificMemory`). Local runs only: it needs the isolation
  headers `run.mjs`'s server sends.
- `elements` counts what the buttons put in the page, inside shadow roots too.

## On an instance

```sh
node bench/instance.mjs install --auth <alias> --sdk-project <a folder with @servicenow/sdk>
node bench/run.mjs --connect http://127.0.0.1:9222 --url <the address install printed> --label <name>
node bench/instance.mjs remove --auth <alias> --sdk-project <the same folder>
```

`install` creates one bare UI page, `sn_solid_bench`, in whichever application
scope the login has selected, with each page's script attached. It is bare
(`direct`) because the Seismic components hang when they start beside the classic
UI's Prototype.js. Options go in the address as `sysparm_<name>`; an instance
answers an unknown parameter with a blank page. `run.mjs --connect`
drives a Chrome that is already signed in to the instance, through its
debugging port. The pages also have a Run button, for running by hand.

The operations use no instance data, so an instance run measures the same work
inside a platform page, without the web fonts a local run has. It does not yet
measure records, lists or forms loading from the instance.

## Fair-comparison notes

- React rows are memoised and keyed, as a careful app has them. Solid rows
  hold their label in a signal.
- Each implementation runs in its own page, built on its own, so script size
  is its own. The elements are about 1.6 MB of it in every page of the first
  family.
- Heap is read after a forced collection locally. In a connected browser
  nothing can force one, so the figure includes garbage: do not compare it.
- ui-react's select is given its five options as child components, and the
  `/ui` one as an array: each is the way its library asks for them. Much of
  the form gap between the two is that select.

## Probes

`node bench/probe.mjs` builds and runs `bench/probe`: small experiments that say
why a benchmark number is what it is. It measures the memory one button holds in
each library (and which part of ours holds it), how many DOM nodes each framework
moves to swap two rows, and what each kind of form control costs to create and
to disable. `bench/report-html.mjs` writes `bench/results/report.html`, the
results and their analysis as one page.
