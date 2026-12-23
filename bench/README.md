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

## Run it

```sh
(cd bench/react && pnpm install --ignore-workspace)   # once: React and the driver
node bench/build.mjs                                   # one page per implementation
node bench/run.mjs --impl seismic,solid,react --label local-wrappers
node bench/run.mjs --impl ui-solid,ui-react --rows 10000 --formRows 1000 --label local-ui
node bench/run.mjs --cpu 4 …                           # with the CPU slowed 4x
node bench/report.mjs bench/results/*.json             # print saved results again
```

`run.mjs` writes `bench/results/<label>-<time>.json`. Its other flags are at
the top of the file.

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

## Probes

`node bench/probe.mjs` builds and runs `bench/probe`: small experiments that say
why a benchmark number is what it is. It measures the memory one button holds in
each library (and which part of ours holds it), how many DOM nodes each framework
moves to swap two rows, and what each kind of form control costs to create and
to disable. `bench/report-html.mjs` writes `bench/results/report.html`, the
results and their analysis as one page.
