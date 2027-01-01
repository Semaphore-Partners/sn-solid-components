// The order sheet in Solid 2: each quantity is a signal, and each figure a memo over what it is made of.
import { createMemo, createRoot, createSignal, flush, For, Show, type Accessor, type Setter } from 'solid-js';
import { render } from '@solidjs/web';
import { defineSheetBench, lineCents, money, OVER, priceOf, startQuantity } from '../harness/sheet';

interface Row {
  id: number;
  price: number;
  quantity: Accessor<number>;
  setQuantity: Setter<number>;
  total: Accessor<number>;
}
interface Group {
  rows: Row[];
  subtotal: Accessor<number>;
  over: Accessor<number>;
}
interface Sheet {
  rows: Row[];
  groups: Group[];
  grand: Accessor<number>;
  over: Accessor<number>;
  dispose(): void;
}

const [rate, setRate] = createSignal(0);
const [sheet, setSheet] = createSignal<Sheet>();

/** The sheet's figures, each depending only on the ones it is made of. */
function build(count: number, groupSize: number): Sheet {
  return createRoot((dispose) => {
    const rows = Array.from({ length: count }, (_, index): Row => {
      const id = index + 1;
      const price = priceOf(id);
      const [quantity, setQuantity] = createSignal(startQuantity(id));
      return { id, price, quantity, setQuantity, total: createMemo(() => lineCents(quantity(), price, rate())) };
    });
    const groups: Group[] = [];
    for (let start = 0; start < count; start += groupSize) {
      const members = rows.slice(start, start + groupSize);
      groups.push({
        rows: members,
        subtotal: createMemo(() => members.reduce((sum, row) => sum + row.total(), 0)),
        over: createMemo(() => members.reduce((sum, row) => sum + (row.total() > OVER ? 1 : 0), 0)),
      });
    }
    return {
      rows,
      groups,
      grand: createMemo(() => groups.reduce((sum, group) => sum + group.subtotal(), 0)),
      // Counted a group at a time. A memo re-reads everything it depends on when
      // it runs again, so one over every row costs a pass of the whole sheet for
      // each change: at 10,000 rows that made the ticker slower than React's.
      over: createMemo(() => groups.reduce((sum, group) => sum + group.over(), 0)),
      dispose,
    };
  });
}

function App() {
  return (
    <Show when={sheet()}>
      {(current) => (
        <table data-sheet>
          <For each={current().groups}>
            {(group, index) => (
              <tbody>
                <For each={group.rows}>
                  {(row) => (
                    <tr data-row>
                      <td>{row.id}</td>
                      <td>{row.quantity()}</td>
                      <td>{row.price}</td>
                      <td>{money(row.total())}</td>
                    </tr>
                  )}
                </For>
                <tr>
                  <th colspan={3}>Group {index() + 1}</th>
                  <td data-sub>{money(group.subtotal())}</td>
                </tr>
              </tbody>
            )}
          </For>
          <tfoot>
            <tr>
              <th colspan={3}>Total</th>
              <td data-grand>{money(current().grand())}</td>
            </tr>
            <tr>
              <th colspan={3}>Rows over {money(OVER)}</th>
              <td data-over>{current().over()}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </Show>
  );
}

const replace = (next: Sheet | undefined) => {
  const last = sheet();
  setRate(0);
  setSheet(next);
  flush();
  last?.dispose();
};

defineSheetBench({
  name: 'sheet-solid',
  detail: `Solid ${__BENCH_VERSIONS__.solid}, plain table`,
  mount: (host) => void render(() => <App />, host),
  create: (count, groupSize) => replace(build(count, groupSize)),
  setQuantity(index, quantity) {
    sheet()!.rows[index].setQuantity(quantity);
    flush();
  },
  setQuantities(changes) {
    const { rows } = sheet()!;
    for (const [index, quantity] of changes) rows[index].setQuantity(quantity);
    flush();
  },
  setRate(value) {
    setRate(value);
    flush();
  },
  clear: () => replace(undefined),
});
