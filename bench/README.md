# Benchmark

Times the same operations on the same Horizon elements under each layer that
can sit over them, so the layers can be compared:

| Page | What it is |
|---|---|
| `seismic` | The elements alone, created and updated by hand. The floor. |
| `solid` | This library's wrappers (`src/index.tsx`), Solid 2. |
| `react` | ServiceNow's `@servicenow/react-components`, React 18. |

All three use the Horizon elements from this repo's `node_modules`, built the
same way, so only the layer above them differs.

## Operations

Modelled on [js-framework-benchmark](https://github.com/krausest/js-framework-benchmark):
`create` 1,000 buttons, `update-tenth`, `update-all`, `swap` two, `clear`, then
`form-create` 100 rows of an input, a select and a checkbox, and `form-disable`
all 300 controls. Each is timed from the call until the result is in the
elements' shadow DOM and painted; the median of the measured runs is reported.

Results step in whole frames (about 16.7 ms at 60 Hz), because "painted" is
only knowable at a frame. A difference of one frame between two pages is noise.

## Run it

```sh
(cd bench/react && pnpm install --ignore-workspace)   # once: React and the driver
node bench/build.mjs                                   # one page per implementation
node bench/run.mjs                                     # headless Chrome, fresh profile
node bench/run.mjs --cpu 4                             # with the CPU slowed 4x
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

`install` creates one UI page, `sn_solid_bench`, in whichever application scope
the login has selected, with each page's script attached. `run.mjs --connect`
drives a Chrome that is already signed in to the instance, through its
debugging port. The pages also have a Run button, for running by hand.

The operations use no instance data, so an instance run measures the same work
inside a platform page, without the web fonts a local run has. It does not yet
measure records, lists or forms loading from the instance.

## Fair-comparison notes

- React rows are memoised and keyed, as a careful app has them. Solid rows
  hold their label in a signal.
- Each implementation runs in its own page, built on its own, so script size
  is its own. The elements are about 1.6 MB of it in every page.
- Heap is read after a forced collection locally; on an instance it is
  Chrome's coarse figure, or absent.
