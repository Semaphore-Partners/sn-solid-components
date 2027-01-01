/*
 * The benchmark's in-page runner. Every implementation page hands it a driver
 * for the same operations, and it times each one from the call until the
 * result is in the DOM and painted. It needs no outside tool, so the same
 * bundle runs from a local server and from a page on an instance.
 *
 * The operations follow js-framework-benchmark's (create, partial update,
 * swap, clear), on Seismic components rather than table rows, plus a form of
 * inputs, selects and checkboxes.
 */
export interface Driver {
  /** Shown in results, e.g. "solid-wrappers". */
  name: string;
  /** What is being measured, with versions. */
  detail: string;
  mount(host: HTMLElement): void | Promise<void>;
  /** Replace the list with `count` buttons labelled `label(id)` for ids 1..count. */
  create(count: number, label: (id: number) => string): void;
  /** Relabel the buttons at every `step`th position, starting with the first. */
  updateEvery(step: number, label: (id: number) => string): void;
  /** Exchange the second button with the second from last. */
  swap(): void;
  /** Remove every button and form row. */
  clear(): void;
  /** Replace the form with `count` rows of an input, a select and a checkbox. */
  createForm(count: number): void;
  /** Disable or enable every control in the form. */
  setFormDisabled(disabled: boolean): void;
}

export const SELECT_ITEMS = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: `Choice ${id.toUpperCase()}` }));
export const formRow = (id: number) => ({
  input: { label: `Name ${id}`, value: `Value ${id}` },
  select: { label: `Pick ${id}`, items: SELECT_ITEMS, selectedItem: 'b' },
  checkbox: { label: `Check ${id}`, checked: id % 2 === 0 },
});

export interface Options {
  /** Measured runs of each scenario. */
  runs: number;
  /** Unmeasured runs of each scenario first. */
  warmup: number;
  /** Buttons in the list scenarios. */
  rows: number;
  /** Rows in the form scenarios (three controls each). */
  formRows: number;
  /** Only these scenarios, by name. */
  only?: string[];
}

export interface ScenarioResult {
  name: string;
  what: string;
  /** Call to painted, in ms, one per measured run. */
  samples: number[];
  /** How long the call itself blocked, in ms, one per measured run. */
  sync: number[];
  /**
   * The call plus style and layout of what it left in the page, in ms: not
   * tied to frames, so it separates pages that all paint within one. For
   * Seismic components it misses the drawing they do later.
   */
  work: number[];
  median: number;
  mean: number;
  min: number;
  max: number;
  syncMedian: number;
  workMedian: number;
}

export interface Results {
  implementation: string;
  detail: string;
  options: Options;
  where: string;
  userAgent: string;
  when: string;
  /**
   * JS heap with the list mounted, in MB: the median of five mounts, each read
   * after a forced collection. Chrome only, and coarse without
   * --enable-precise-memory-info. It leaves out the elements themselves,
   * which the browser keeps outside the JS heap.
   */
  heapWithRowsMb: number | null;
  /** The same reading with the list cleared: what the page holds before any row. */
  heapEmptyMb: number | null;
  /** Each mount's reading with the list mounted, in MB. */
  heapSamples: number[];
  /**
   * The whole page's memory with the list mounted, elements included, in MB.
   * Only where the page is cross-origin isolated, which run.mjs's server makes it.
   */
  pageWithRowsMb: number | null;
  /** Elements the list put in the page, counting those inside shadow roots. */
  elements: number;
  scenarios: ScenarioResult[];
}

export const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
export const task = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export const settle = async () => {
  await frame();
  await frame();
  await task();
};

/** Elements under a node, counting those inside shadow roots. */
function elementsIn(node: ParentNode): number {
  let count = 0;
  for (const element of node.querySelectorAll('*')) {
    count += 1;
    if (element.shadowRoot) count += elementsIn(element.shadowRoot);
  }
  return count;
}

const HEAP_READINGS = 5;
const megabytes = (bytes: number) => round(bytes / 1048576);
/** The JS heap after a forced collection, or null where the browser does not say. */
function heap(): number | null {
  const collect = (globalThis as { gc?: unknown }).gc;
  if (typeof collect === 'function') collect();
  const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return memory ? memory.usedJSHeapSize : null;
}

/** Text an element has drawn, through its shadow root and those of the elements in it. */
function drawn(element: Element | undefined): string {
  if (!element) return '';
  const root = element.shadowRoot;
  if (!root) return '';
  let text = root.textContent ?? '';
  for (const inner of root.querySelectorAll('*')) if (inner.shadowRoot) text += drawn(inner);
  return text;
}
/** Whether an element's own form control, however deep in shadow roots, is disabled. */
function controlDisabled(element: Element | undefined): boolean | null {
  const root = element?.shadowRoot;
  if (!root) return null;
  const control = root.querySelector<HTMLInputElement | HTMLButtonElement>('input, button, [role="checkbox"], [role="combobox"]');
  if (control) return control.matches(':disabled, [aria-disabled="true"]');
  for (const inner of root.querySelectorAll('*')) {
    const found = controlDisabled(inner);
    if (found !== null) return found;
  }
  return null;
}

/** How a family of pages shows its work in the DOM, so the runner can tell when an operation has been drawn. */
export interface Dom {
  rows(host: HTMLElement): ArrayLike<Element>;
  text(row: Element | undefined): string;
  formDrawn(host: HTMLElement, options: Options): boolean;
  formDisabled(host: HTMLElement, options: Options): boolean;
}

/** Seismic components: each draws into its own shadow root, some time after it is given its properties. */
export const horizonDom: Dom = {
  rows: (host) => host.querySelectorAll('now-button'),
  text: drawn,
  formDrawn(host, options) {
    const inputs = host.querySelectorAll('now-input');
    const selects = host.querySelectorAll('now-select');
    const checks = host.querySelectorAll('now-checkbox');
    const last = options.formRows - 1;
    return (
      inputs.length === options.formRows &&
      selects.length === options.formRows &&
      checks.length === options.formRows &&
      drawn(inputs[last]).includes(`Name ${options.formRows}`) &&
      drawn(selects[last]).includes(`Pick ${options.formRows}`) &&
      drawn(checks[last]).includes(`Check ${options.formRows}`)
    );
  },
  formDisabled(host, options) {
    const last = options.formRows - 1;
    return (
      controlDisabled(host.querySelectorAll('now-input')[last]) === true &&
      controlDisabled(host.querySelectorAll('now-checkbox')[last]) === true
    );
  },
};

/**
 * Plain elements in the page: buttons directly inside `[data-bench-list]`,
 * and one `div` per form row directly inside `[data-bench-form]`.
 */
export const nativeDom: Dom = {
  rows: (host) => host.querySelectorAll('[data-bench-list] > button'),
  text: (row) => row?.textContent ?? '',
  formDrawn(host, options) {
    const rows = host.querySelectorAll('[data-bench-form] > div');
    const last = rows[options.formRows - 1];
    return (
      rows.length === options.formRows &&
      last.querySelector('input')?.value === `Value ${options.formRows}` &&
      (last.textContent ?? '').includes(`Name ${options.formRows}`) &&
      (last.textContent ?? '').includes(`Check ${options.formRows}`) &&
      (last.querySelector('[role="combobox"]')?.textContent ?? '').includes('Choice B')
    );
  },
  formDisabled(host, options) {
    const last = host.querySelectorAll('[data-bench-form] > div')[options.formRows - 1];
    const off = ':disabled, [aria-disabled="true"], [data-disabled]';
    return (
      last?.querySelector('input')?.disabled === true &&
      last.querySelector('[role="checkbox"]')?.matches(off) === true &&
      last.querySelector('[role="combobox"]')?.matches(off) === true
    );
  },
};

interface Scenario {
  name: string;
  what: string;
  /** State the scenario starts from; not timed. */
  before(driver: Driver, host: HTMLElement, options: Options, run: number): Promise<void>;
  act(driver: Driver, options: Options, run: number): void;
  /** True once the result of `act` is in the DOM. */
  done(host: HTMLElement, options: Options, run: number): boolean;
}

const label = (run: number, mark = '') => (id: number) => `Row ${id}${mark && ` ${mark}${run}`}`;
export async function until(done: () => boolean, timeout = 60000): Promise<number> {
  const start = performance.now();
  for (;;) {
    const at = await frame();
    if (done()) return at;
    if (performance.now() - start > timeout) throw new Error('timed out waiting for the result to be drawn');
  }
}

function scenarios(dom: Dom): Scenario[] {
const listReady = async (driver: Driver, host: HTMLElement, options: Options, run: number) => {
  driver.clear();
  await settle();
  driver.create(options.rows, label(run));
  await until(() => dom.rows(host).length === options.rows && dom.text(dom.rows(host)[options.rows - 1]).includes(`Row ${options.rows}`));
  await settle();
};
const formReady = async (driver: Driver, host: HTMLElement, options: Options, _run: number) => {
  driver.clear();
  await settle();
  driver.createForm(options.formRows);
  await until(() => dom.formDrawn(host, options));
  await settle();
};
  return [
  {
    name: 'create',
    what: 'mount the buttons',
    before: async (driver) => {
      driver.clear();
      await settle();
    },
    act: (driver, options, run) => driver.create(options.rows, label(run)),
    done: (host, options) => dom.rows(host).length === options.rows && dom.text(dom.rows(host)[options.rows - 1]).includes(`Row ${options.rows}`),
  },
  {
    name: 'update-tenth',
    what: 'relabel every tenth button',
    before: listReady,
    act: (driver, _options, run) => driver.updateEvery(10, label(run, 'u')),
    done: (host, options, run) => {
      const last = Math.floor((options.rows - 1) / 10) * 10;
      return dom.text(dom.rows(host)[last]).includes(`Row ${last + 1} u${run}`);
    },
  },
  {
    name: 'update-all',
    what: 'relabel every button',
    before: listReady,
    act: (driver, _options, run) => driver.updateEvery(1, label(run, 'a')),
    done: (host, options, run) => dom.text(dom.rows(host)[options.rows - 1]).includes(`Row ${options.rows} a${run}`),
  },
  {
    name: 'swap',
    what: 'exchange two buttons',
    before: listReady,
    act: (driver) => driver.swap(),
    done: (host, options) =>
      dom.text(dom.rows(host)[1]).includes(`Row ${options.rows - 1}`) && dom.text(dom.rows(host)[options.rows - 2]).includes('Row 2'),
  },
  {
    name: 'clear',
    what: 'remove the buttons',
    before: listReady,
    act: (driver) => driver.clear(),
    done: (host) => dom.rows(host).length === 0,
  },
  {
    name: 'form-create',
    what: 'mount the form rows',
    before: async (driver) => {
      driver.clear();
      await settle();
    },
    act: (driver, options) => driver.createForm(options.formRows),
    done: (host, options) => dom.formDrawn(host, options),
  },
  {
    name: 'form-disable',
    what: 'disable every form control',
    before: formReady,
    act: (driver) => driver.setFormDisabled(true),
    done: (host, options) => dom.formDisabled(host, options),
  },
];
}

export const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
export const round = (value: number) => Math.round(value * 10) / 10;

async function measure(scenario: Scenario, driver: Driver, host: HTMLElement, options: Options, status: (text: string) => void) {
  const samples: number[] = [];
  const sync: number[] = [];
  const work: number[] = [];
  for (let run = 0; run < options.warmup + options.runs; run++) {
    status(`${scenario.name} ${run + 1}/${options.warmup + options.runs}`);
    await scenario.before(driver, host, options, run);
    const start = performance.now();
    scenario.act(driver, options, run);
    const returned = performance.now();
    void document.body.offsetHeight;
    const laidOut = performance.now();
    await until(() => scenario.done(host, options, run));
    // The frame that found it drawn has not been painted yet; a task after it has.
    await task();
    const painted = performance.now();
    if (run >= options.warmup) {
      samples.push(round(painted - start));
      sync.push(round(returned - start));
      work.push(round(laidOut - start));
    }
    // The form scenario leaves the form disabled; start the next run clean.
    driver.setFormDisabled(false);
  }
  return { samples, sync, work };
}

export function defineBench(driver: Driver, dom: Dom = horizonDom): void {
  const all = scenarios(dom);
  const listed = async (options: Options, clearFirst = true) => {
    if (clearFirst) {
      driver.clear();
      await settle();
    }
    driver.create(options.rows, (id) => `Row ${id}`);
    await until(() => dom.rows(host).length === options.rows && dom.text(dom.rows(host)[options.rows - 1]).includes(`Row ${options.rows}`));
    await settle();
  };
  // An instance serves a blank page for a parameter it does not know, so
  // there each option is spelled sysparm_<name>.
  const search = new URLSearchParams(location.search);
  const query = { get: (name: string) => search.get(name) ?? search.get(`sysparm_${name}`), has: (name: string) => search.has(name) || search.has(`sysparm_${name}`) };
  const number = (name: string, fallback: number) => (query.has(name) ? Number(query.get(name)) : fallback);
  const defaults: Options = {
    runs: number('runs', 10),
    warmup: number('warmup', 2),
    rows: number('rows', 1000),
    formRows: number('formRows', 100),
    only: query.get('only')?.split(','),
  };

  const panel = document.createElement('div');
  panel.id = 'bench-panel';
  panel.style.cssText = 'font: 13px/1.4 system-ui, sans-serif; padding: 8px 12px; border-bottom: 1px solid #ccc; background: #fff; color: #111';
  const title = document.createElement('strong');
  title.textContent = `${driver.name} — ${driver.detail} `;
  const button = document.createElement('button');
  button.textContent = 'Run';
  const status = document.createElement('span');
  status.style.marginLeft = '8px';
  const output = document.createElement('pre');
  output.style.cssText = 'margin: 8px 0 0; white-space: pre-wrap';
  panel.append(title, button, status, output);
  const host = document.createElement('div');
  host.id = 'bench-host';
  document.body.append(panel, host);

  let mounted: Promise<void> | undefined;
  async function run(overrides: Partial<Options> = {}): Promise<Results> {
    const options = { ...defaults, ...overrides };
    button.disabled = true;
    try {
      await (mounted ??= Promise.resolve(driver.mount(host)));
      const scenarios: ScenarioResult[] = [];
      for (const scenario of all) {
        if (options.only && !options.only.includes(scenario.name)) continue;
        const { samples, sync, work } = await measure(scenario, driver, host, options, (text) => (status.textContent = text));
        scenarios.push({
          name: scenario.name,
          what: scenario.what,
          samples,
          sync,
          work,
          median: round(median(samples)),
          mean: round(samples.reduce((a, b) => a + b, 0) / samples.length),
          min: Math.min(...samples),
          max: Math.max(...samples),
          syncMedian: round(median(sync)),
          workMedian: round(median(work)),
        });
      }
      const empty: number[] = [];
      const withRows: number[] = [];
      for (let reading = 0; reading < HEAP_READINGS; reading += 1) {
        driver.clear();
        await settle();
        const before = heap();
        await listed(options, false);
        const after = heap();
        if (before !== null && after !== null) {
          empty.push(megabytes(before));
          withRows.push(megabytes(after));
        }
      }
      const heapWithRowsMb = withRows.length ? round(median(withRows)) : null;
      const heapEmptyMb = empty.length ? round(median(empty)) : null;
      const elements = elementsIn(host);
      const measureMemory = (performance as { measureUserAgentSpecificMemory?: () => Promise<{ bytes: number }> }).measureUserAgentSpecificMemory;
      const pageWithRowsMb = measureMemory && crossOriginIsolated ? megabytes((await measureMemory.call(performance)).bytes) : null;
      driver.clear();
      await settle();
      const results: Results = {
        implementation: driver.name,
        detail: driver.detail,
        options,
        where: location.host,
        userAgent: navigator.userAgent,
        when: new Date().toISOString(),
        heapWithRowsMb,
        heapEmptyMb,
        heapSamples: withRows,
        pageWithRowsMb,
        elements,
        scenarios,
      };
      status.textContent = 'done';
      output.textContent =
        scenarios.map((s) => `${s.name.padEnd(14)} median ${String(s.median).padStart(8)} ms   (min ${s.min}, max ${s.max}; call + layout ${s.workMedian})`).join('\n') +
        `\nheap with rows  ${heapWithRowsMb ?? 'n/a'} MB (empty ${heapEmptyMb ?? 'n/a'}), page ${pageWithRowsMb ?? 'n/a'} MB, ${elements} elements`;
      (window as unknown as { __benchResults?: Results }).__benchResults = results;
      return results;
    } catch (error) {
      status.textContent = `failed: ${(error as Error).message}`;
      throw error;
    } finally {
      button.disabled = false;
    }
  }
  button.addEventListener('click', () => void run());
  (window as unknown as { __bench: { run: typeof run } }).__bench = { run };
  if (query.has('auto')) void run();
}
