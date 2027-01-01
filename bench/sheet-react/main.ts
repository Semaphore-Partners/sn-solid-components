// The order sheet in React 19, as a careful app has it: rows and groups
// memoised with stable keys, each figure memoised on what it is made of, and a
// change replacing only the row and the group it is in.
// Written with createElement: this build's JSX belongs to Solid.
import { createElement as h, memo, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { defineSheetBench, lineCents, money, OVER, priceOf, startQuantity } from '../harness/sheet';

interface Row {
  id: number;
  price: number;
  quantity: number;
}
interface State {
  groups: Row[][];
  groupSize: number;
  rate: number;
}

const RowView = memo(function RowView(props: { row: Row; rate: number }) {
  const { row, rate } = props;
  return h('tr', { 'data-row': '' }, h('td', null, row.id), h('td', null, row.quantity), h('td', null, row.price), h('td', null, money(lineCents(row.quantity, row.price, rate))));
});
const subtotalOf = (rows: Row[], rate: number) => rows.reduce((sum, row) => sum + lineCents(row.quantity, row.price, rate), 0);
const GroupView = memo(function GroupView(props: { rows: Row[]; rate: number; number: number }) {
  const { rows, rate } = props;
  const subtotal = useMemo(() => subtotalOf(rows, rate), [rows, rate]);
  return h(
    'tbody',
    null,
    rows.map((row) => h(RowView, { key: row.id, row, rate })),
    h('tr', null, h('th', { colSpan: 3 }, `Group ${props.number}`), h('td', { 'data-sub': '' }, money(subtotal))),
  );
});

let state: State = { groups: [], groupSize: 1, rate: 0 };
let setState: (next: State) => void = () => {};
function App() {
  const [current, set] = useState(state);
  setState = set;
  const { groups, rate } = current;
  const grand = useMemo(() => groups.reduce((sum, rows) => sum + subtotalOf(rows, rate), 0), [groups, rate]);
  const over = useMemo(() => groups.reduce((sum, rows) => sum + rows.reduce((count, row) => count + (lineCents(row.quantity, row.price, rate) > OVER ? 1 : 0), 0), 0), [groups, rate]);
  if (!groups.length) return null;
  return h(
    'table',
    { 'data-sheet': '' },
    groups.map((rows, index) => h(GroupView, { key: index, rows, rate, number: index + 1 })),
    h(
      'tfoot',
      null,
      h('tr', null, h('th', { colSpan: 3 }, 'Total'), h('td', { 'data-grand': '' }, money(grand))),
      h('tr', null, h('th', { colSpan: 3 }, `Rows over ${money(OVER)}`), h('td', { 'data-over': '' }, over)),
    ),
  );
}
const update = (change: Partial<State>) => {
  state = { ...state, ...change };
  flushSync(() => setState(state));
};
/** The groups with some quantities changed: only the rows changed, and the groups they are in, are new objects. */
function changed(changes: [number, number][]): Row[][] {
  const groups = [...state.groups];
  const copied = new Set<number>();
  for (const [index, quantity] of changes) {
    const group = Math.floor(index / state.groupSize);
    if (!copied.has(group)) {
      groups[group] = [...groups[group]];
      copied.add(group);
    }
    const at = index % state.groupSize;
    groups[group][at] = { ...groups[group][at], quantity };
  }
  return groups;
}

defineSheetBench({
  name: 'sheet-react',
  detail: `React ${__BENCH_VERSIONS__.react}, plain table`,
  mount: (host) => flushSync(() => createRoot(host).render(h(App))),
  create(count, groupSize) {
    const groups: Row[][] = [];
    for (let start = 0; start < count; start += groupSize) {
      groups.push(Array.from({ length: Math.min(groupSize, count - start) }, (_, offset) => ({ id: start + offset + 1, price: priceOf(start + offset + 1), quantity: startQuantity(start + offset + 1) })));
    }
    update({ groups, groupSize, rate: 0 });
  },
  setQuantity: (index, quantity) => update({ groups: changed([[index, quantity]]) }),
  setQuantities: (changes) => update({ groups: changed(changes) }),
  setRate: (rate) => update({ rate }),
  clear: () => update({ groups: [], rate: 0 }),
});
