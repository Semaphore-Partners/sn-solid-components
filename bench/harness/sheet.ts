/*
 * The cascade benchmark: an order sheet whose figures depend on one another.
 * Each row's total comes from its quantity, its price and the sheet's tax
 * rate; each group of rows has a subtotal; the sheet has a grand total and a
 * count of rows over a threshold. So one quantity feeds four figures, three
 * levels deep.
 *
 * The other pages mostly draw things. This one changes things already drawn,
 * which is the work a live screen does all day. Every page is handed the same
 * changes, and the runner checks the figures in the DOM against its own sum
 * before it stops the clock, so a page that drew a wrong total fails.
 *
 * All amounts are whole cents, so the sums are exact in any order.
 */
import { median, round, settle, task, until, type ScenarioResult } from './runner';

export interface SheetDriver {
  name: string;
  detail: string;
  mount(host: HTMLElement): void | Promise<void>;
  /** Replace the sheet with `rows` rows (ids 1..rows) in groups of `groupSize`, at tax rate 0. */
  create(rows: number, groupSize: number): void;
  /** Set one row's quantity, and have the page up to date on return. */
  setQuantity(index: number, quantity: number): void;
  /** Set many quantities as one change, and have the page up to date on return. */
  setQuantities(changes: [index: number, quantity: number][]): void;
  /** Set the tax rate, in percent, which every row's total depends on. */
  setRate(rate: number): void;
  clear(): void;
}

export const GROUP_SIZE = 100;
/** A row is counted as "over" when its total passes this many cents. */
export const OVER = 10000;
export const priceOf = (id: number) => 5 + (id % 20);
export const startQuantity = (id: number) => (id % 9) + 1;
/** A row's total in cents, for a price in whole units and a rate in percent. */
export const lineCents = (quantity: number, price: number, rate: number) => quantity * price * (100 + rate);
export const money = (cents: number) => (cents / 100).toFixed(2);

/*
 * What each page must draw:
 *   [data-sheet] tr[data-row]   one per row, its last cell the row's total
 *   [data-sheet] [data-sub]     one per group, the subtotal
 *   [data-grand], [data-over]   the grand total, and the count of rows over OVER
 */

/** The runner's own copy of the sheet, to know what the page should show. */
class Model {
  quantities: number[];
  rate = 0;
  constructor(readonly rows: number) {
    this.quantities = Array.from({ length: rows }, (_, index) => startQuantity(index + 1));
  }
  line(index: number) {
    return lineCents(this.quantities[index], priceOf(index + 1), this.rate);
  }
  subtotal(group: number) {
    let sum = 0;
    for (let index = group * GROUP_SIZE; index < Math.min(this.rows, (group + 1) * GROUP_SIZE); index++) sum += this.line(index);
    return sum;
  }
  grand() {
    let sum = 0;
    for (let index = 0; index < this.rows; index++) sum += this.line(index);
    return sum;
  }
  over() {
    let count = 0;
    for (let index = 0; index < this.rows; index++) if (this.line(index) > OVER) count += 1;
    return count;
  }
  /** The next quantity for a row: always a different one, so every change is a real change. */
  next(index: number) {
    return (this.quantities[index] % 9) + 1;
  }
}

/** Whether the page shows what the model holds, checked at the given rows and in the totals. */
function shows(host: HTMLElement, model: Model, indexes: number[]): boolean {
  const rows = host.querySelectorAll('[data-sheet] tr[data-row]');
  const subs = host.querySelectorAll('[data-sheet] [data-sub]');
  if (rows.length !== model.rows) return false;
  for (const index of indexes) {
    if (rows[index].lastElementChild?.textContent !== money(model.line(index))) return false;
    const group = Math.floor(index / GROUP_SIZE);
    if (subs[group]?.textContent !== money(model.subtotal(group))) return false;
  }
  return host.querySelector('[data-grand]')?.textContent === money(model.grand()) && host.querySelector('[data-over]')?.textContent === String(model.over());
}

interface Scenario {
  name: string;
  what: string;
  /** Applies the change to the page and to the model; returns the rows to check. */
  act(driver: SheetDriver, model: Model, options: SheetOptions, run: number): number[];
}

export interface SheetOptions {
  runs: number;
  warmup: number;
  rows: number;
  /** Single changes in the ticker and the batch. */
  changes: number;
  only?: string[];
}

/** The rows a run of changes touches: spread over the sheet, and no row twice in a row. */
const touched = (options: SheetOptions, run: number) => Array.from({ length: options.changes }, (_, step) => ((step + run) * 37) % options.rows);

const SCENARIOS: Scenario[] = [
  {
    name: 'cell',
    what: 'change one quantity',
    act(driver, model, options, run) {
      const index = (run * 37 + (options.rows >> 1)) % options.rows;
      model.quantities[index] = model.next(index);
      driver.setQuantity(index, model.quantities[index]);
      return [index];
    },
  },
  {
    name: 'ticker',
    what: 'change quantities one at a time, the page brought up to date after each',
    act(driver, model, options, run) {
      const indexes = touched(options, run);
      for (const index of indexes) {
        model.quantities[index] = model.next(index);
        driver.setQuantity(index, model.quantities[index]);
      }
      return [indexes[0], indexes[indexes.length - 1]];
    },
  },
  {
    name: 'batch',
    what: 'change the same quantities as one change',
    act(driver, model, options, run) {
      const indexes = touched(options, run);
      const changes = indexes.map((index): [number, number] => {
        model.quantities[index] = model.next(index);
        return [index, model.quantities[index]];
      });
      driver.setQuantities(changes);
      return [indexes[0], indexes[indexes.length - 1]];
    },
  },
  {
    name: 'rate',
    what: 'change the tax rate every row depends on',
    act(driver, model, options, run) {
      model.rate = 5 + (run % 20);
      driver.setRate(model.rate);
      return [0, options.rows - 1];
    },
  },
];

export function defineSheetBench(driver: SheetDriver): void {
  const search = new URLSearchParams(location.search);
  const query = { get: (name: string) => search.get(name) ?? search.get(`sysparm_${name}`), has: (name: string) => search.has(name) || search.has(`sysparm_${name}`) };
  const number = (name: string, fallback: number) => (query.has(name) ? Number(query.get(name)) : fallback);
  const defaults: SheetOptions = {
    runs: number('runs', 10),
    warmup: number('warmup', 2),
    rows: number('rows', 1000),
    changes: number('changes', 1000),
    only: query.get('only')?.split(','),
  };

  const panel = document.createElement('div');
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
  document.body.append(panel, host);

  let mounted: Promise<void> | undefined;
  async function run(overrides: Partial<SheetOptions> = {}) {
    const options = { ...defaults, ...overrides };
    button.disabled = true;
    try {
      await (mounted ??= Promise.resolve(driver.mount(host)));
      const scenarios: ScenarioResult[] = [];
      for (const scenario of SCENARIOS) {
        if (options.only && !options.only.includes(scenario.name)) continue;
        const samples: number[] = [];
        const sync: number[] = [];
        const work: number[] = [];
        for (let turn = 0; turn < options.warmup + options.runs; turn++) {
          status.textContent = `${scenario.name} ${turn + 1}/${options.warmup + options.runs}`;
          // A fresh sheet each time, so every run starts from the same figures.
          driver.clear();
          await settle();
          const model = new Model(options.rows);
          driver.create(options.rows, GROUP_SIZE);
          await until(() => shows(host, model, [0, options.rows - 1]));
          await settle();
          const start = performance.now();
          const check = scenario.act(driver, model, options, turn);
          const returned = performance.now();
          void document.body.offsetHeight;
          const laidOut = performance.now();
          // The drivers bring the page up to date before they return: a figure
          // that is wrong now is a wrong answer, not a late one.
          if (!shows(host, model, check)) throw new Error(`${scenario.name}: the page does not show the expected figures`);
          await until(() => true);
          await task();
          const painted = performance.now();
          if (turn >= options.warmup) {
            samples.push(round(painted - start));
            sync.push(round(returned - start));
            work.push(round(laidOut - start));
          }
        }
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
      driver.clear();
      await settle();
      const results = {
        implementation: driver.name,
        detail: driver.detail,
        options,
        where: location.host,
        userAgent: navigator.userAgent,
        when: new Date().toISOString(),
        heapWithRowsMb: null,
        heapSamples: [],
        scenarios,
      };
      status.textContent = 'done';
      output.textContent = scenarios.map((s) => `${s.name.padEnd(8)} in script ${String(s.syncMedian).padStart(8)} ms   to paint ${String(s.median).padStart(8)} ms`).join('\n');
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
