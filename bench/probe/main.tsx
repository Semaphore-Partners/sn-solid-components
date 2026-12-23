/*
 * Probes behind the report's explanations: not a benchmark, but small
 * experiments that say why a number is what it is. Each mounts one thing,
 * measures it, and unmounts. Run with `node bench/probe.mjs`.
 */
import '../harness/elements';
import { Button as WrappedButton } from '@servicenow/react-components/Button';
import { createSignal, flush, For, omit, Show, type JSX as SolidJSX } from 'solid-js';
import { render } from '@solidjs/web';
import { createElement as h, memo, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button as SolidButton } from '../../src/ui/Button';
import { Checkbox as SolidCheckbox } from '../../src/ui/Checkbox';
import { Field as SolidField, Input as SolidInput } from '../../src/ui/Input';
import { Select as SolidSelect, SelectContent as SolidSelectContent, SelectTrigger as SolidSelectTrigger, SelectValue as SolidSelectValue } from '../../src/ui/Select';
import { Button as ReactButton } from '@servicenow/ui-react/Button';
import { Checkbox as ReactCheckbox } from '@servicenow/ui-react/Checkbox';
import { Field as ReactField, Input as ReactInput } from '@servicenow/ui-react/Input';
import { Select as ReactSelect, SelectContent as ReactSelectContent, SelectItem as ReactSelectItem, SelectTrigger as ReactSelectTrigger, SelectValue as ReactSelectValue } from '@servicenow/ui-react/Select';

const host = document.getElementById('host')!;
const OPTIONS = ['a', 'b', 'c', 'd', 'e'].map((value) => ({ value, label: `Choice ${value.toUpperCase()}` }));
const collect = () => {
  const gc = (globalThis as { gc?: unknown }).gc;
  if (typeof gc === 'function') for (let i = 0; i < 3; i++) gc();
};
const heap = () => {
  collect();
  return (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize;
};
const timed = (act: () => void) => {
  const start = performance.now();
  act();
  void document.body.offsetHeight;
  return performance.now() - start;
};
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (value: number) => Math.round(value * 10) / 10;
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 30));

// ---- Solid -----------------------------------------------------------------
type SolidRow = (label: () => string) => SolidJSX.Element;
const onClick = () => {};
function SpreadOnly(props: { class?: string; children?: SolidJSX.Element; onClick?: () => void }) {
  const rest = omit(props, 'class', 'children');
  return <button type="button" class="ds-button" {...rest}>{props.children}</button>;
}
function ClassOnly(props: { class?: string; children?: SolidJSX.Element }) {
  return <button type="button" class={['ds-button', 'ds-button--secondary', 'ds-button--md', { 'ds-button--icon': false }, props.class]}>{props.children}</button>;
}
function ShowsOnly(props: { startIcon?: SolidJSX.Element; endIcon?: SolidJSX.Element; children?: SolidJSX.Element }) {
  return (
    <button type="button" class="ds-button">
      <Show when={props.startIcon}>{(icon) => <span>{icon()}</span>}</Show>
      {props.children}
      <Show when={props.endIcon}>{(icon) => <span>{icon()}</span>}</Show>
    </button>
  );
}
const SOLID_BUTTONS: Record<string, SolidRow> = {
  'plain <button>': (label) => <button type="button" class="ds-button" onClick={onClick}>{label()}</button>,
  '/ui Button': (label) => <SolidButton variant="secondary" onClick={onClick}>{label()}</SolidButton>,
  'only omit + spread': (label) => <SpreadOnly onClick={onClick}>{label()}</SpreadOnly>,
  'only class list': (label) => <ClassOnly>{label()}</ClassOnly>,
  'only two <Show>': (label) => <ShowsOnly>{label()}</ShowsOnly>,
};
const SOLID_CONTROLS: Record<string, (disabled: () => boolean, id: number) => SolidJSX.Element> = {
  input: (disabled, id) => <SolidField label={`Name ${id}`}><SolidInput value={`Value ${id}`} disabled={disabled()} /></SolidField>,
  select: (disabled) => (
    <SolidSelect options={OPTIONS} value="b" disabled={disabled()}>
      <SolidSelectTrigger aria-label="Pick"><SolidSelectValue /></SolidSelectTrigger>
      <SolidSelectContent />
    </SolidSelect>
  ),
  checkbox: (disabled, id) => <SolidCheckbox label={`Check ${id}`} defaultChecked disabled={disabled()} />,
};

function solidList(make: SolidRow, count: number) {
  const [rows, setRows] = createSignal<{ label: () => string }[]>([]);
  const dispose = render(() => <div><For each={rows()}>{(item) => make(item.label)}</For></div>, host);
  return {
    fill: () => { setRows(Array.from({ length: count }, (_, i) => { const [label] = createSignal(`Row ${i + 1}`); return { label }; })); flush(); },
    swap: () => { const list = [...rows()]; [list[1], list[count - 2]] = [list[count - 2], list[1]]; setRows(list); flush(); },
    dispose: () => { dispose(); host.textContent = ''; },
  };
}
function solidControls(make: (disabled: () => boolean, id: number) => SolidJSX.Element, count: number) {
  const [ids, setIds] = createSignal<number[]>([]);
  const [disabled, setDisabled] = createSignal(false);
  const dispose = render(() => <div><For each={ids()}>{(id) => <div>{make(disabled, id)}</div>}</For></div>, host);
  return {
    fill: () => { setIds(Array.from({ length: count }, (_, i) => i + 1)); flush(); },
    disable: (value: boolean) => { setDisabled(value); flush(); },
    dispose: () => { dispose(); host.textContent = ''; },
  };
}

// ---- React -----------------------------------------------------------------
const REACT_BUTTONS: Record<string, (label: string) => ReactNode> = {
  'plain <button>': (label) => h('button', { type: 'button', className: 'ds-button', onClick }, label),
  'ui-react Button': (label) => h(ReactButton, { variant: 'secondary', onClick }, label),
};
const items = (count: number) => OPTIONS.slice(0, count).map((option) => h(ReactSelectItem, { key: option.value, value: option.value }, option.label));
const reactSelect = (count: number) => (disabled: boolean) =>
  h(ReactSelect, { defaultValue: 'b', disabled }, h(ReactSelectTrigger, { 'aria-label': 'Pick' }, h(ReactSelectValue)), h(ReactSelectContent, null, items(count)));
const REACT_CONTROLS: Record<string, (disabled: boolean, id: number) => ReactNode> = {
  input: (disabled, id) => h(ReactField, { label: `Name ${id}` }, h(ReactInput, { defaultValue: `Value ${id}`, disabled })),
  select: reactSelect(5),
  'select, 2 items': reactSelect(2),
  checkbox: (disabled, id) => h(ReactCheckbox, { label: `Check ${id}`, defaultChecked: true, disabled }),
};
function reactList(make: (label: string) => ReactNode, count: number) {
  const Row = memo(function Row(props: { label: string }) { return make(props.label); });
  let set: (rows: { id: number; label: string }[]) => void = () => {};
  function App() {
    const [rows, setRows] = useState<{ id: number; label: string }[]>([]);
    set = setRows;
    return h('div', null, rows.map((row) => h(Row, { key: row.id, label: row.label })));
  }
  const root = createRoot(host);
  flushSync(() => root.render(h(App)));
  let current: { id: number; label: string }[] = [];
  const update = (rows: typeof current) => { current = rows; flushSync(() => set(rows)); };
  return {
    fill: () => update(Array.from({ length: count }, (_, i) => ({ id: i + 1, label: `Row ${i + 1}` }))),
    swap: () => { const list = [...current]; [list[1], list[count - 2]] = [list[count - 2], list[1]]; update(list); },
    dispose: () => { flushSync(() => root.unmount()); host.textContent = ''; },
  };
}
function reactControls(make: (disabled: boolean, id: number) => ReactNode, count: number) {
  const Row = memo(function Row(props: { id: number; disabled: boolean }) { return h('div', null, make(props.disabled, props.id)); });
  let set: (state: { ids: number[]; disabled: boolean }) => void = () => {};
  function App() {
    const [state, setState] = useState<{ ids: number[]; disabled: boolean }>({ ids: [], disabled: false });
    set = setState;
    return h('div', null, state.ids.map((id) => h(Row, { key: id, id, disabled: state.disabled })));
  }
  const root = createRoot(host);
  flushSync(() => root.render(h(App)));
  let ids: number[] = [];
  return {
    fill: () => { ids = Array.from({ length: count }, (_, i) => i + 1); flushSync(() => set({ ids, disabled: false })); },
    disable: (value: boolean) => flushSync(() => set({ ids, disabled: value })),
    dispose: () => { flushSync(() => root.unmount()); host.textContent = ''; },
  };
}

// ---- Probes ----------------------------------------------------------------
type List = ReturnType<typeof solidList>;
type Controls = ReturnType<typeof solidControls>;

/** Heap one mounted item holds, in bytes, and the DOM nodes it is. */
async function memory(mount: () => List, count: number) {
  const before = heap();
  const list = mount();
  list.fill();
  await nextTask();
  const bytes = (heap() - before) / count;
  const nodes = host.querySelectorAll('*').length / count;
  list.dispose();
  await nextTask();
  return { bytesEach: Math.round(bytes), nodesEach: round(nodes) };
}
/** What a swap of the second and second-from-last rows does to the DOM. */
async function swap(mount: () => List) {
  const list = mount();
  list.fill();
  await nextTask();
  let moved = 0;
  const observer = new MutationObserver((records) => { for (const record of records) moved += record.addedNodes.length; });
  observer.observe(host.firstElementChild!, { childList: true });
  const times: number[] = [];
  for (let i = 0; i < 7; i++) { times.push(timed(list.swap)); await nextTask(); }
  observer.disconnect();
  list.dispose();
  await nextTask();
  return { nodesMovedPerSwap: moved / 7, ms: round(median(times)) };
}
/** Create and disable times for one kind of control, call plus layout. */
async function control(mount: () => Controls) {
  const create: number[] = [];
  const disable: number[] = [];
  let nodes = 0;
  for (let i = 0; i < 6; i++) {
    const controls = mount();
    const created = timed(controls.fill);
    await nextTask();
    nodes = host.querySelectorAll('*').length;
    const disabled = timed(() => controls.disable(true));
    await nextTask();
    controls.dispose();
    await nextTask();
    if (i > 0) { create.push(created); disable.push(disabled); }
  }
  return { createMs: round(median(create)), disableMs: round(median(disable)), nodes };
}

// ---- Is the React wrappers' slow swap the test, or React? -------------------
const painted = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 0))));
/** Time until the page has painted and gone quiet after act, and the nodes it moved. */
async function untilPainted(list: Element, act: () => void) {
  let moved = 0;
  const observer = new MutationObserver((records) => { for (const record of records) moved += record.addedNodes.length; });
  observer.observe(list, { childList: true });
  const times: number[] = [];
  for (let i = 0; i < 7; i++) {
    const start = performance.now();
    act();
    // Seismic components redraw after the call: wait until their shadow roots stop changing.
    await painted();
    await painted();
    times.push(performance.now() - start);
    await nextTask();
  }
  observer.disconnect();
  return { nodesMovedEach: moved / 7, msUntilQuiet: round(median(times)) };
}
async function seismicSwap(count: number) {
  const out: Record<string, unknown> = {};
  // ServiceNow's React wrappers, the benchmark's own row.
  const Row = memo(function Row(props: { label: string }) { return h(WrappedButton, { label: props.label, variant: 'secondary', onClicked: onClick }); });
  let rows = Array.from({ length: count }, (_, i) => ({ id: i + 1, label: `Row ${i + 1}` }));
  let set: (next: typeof rows) => void = () => {};
  function App() {
    const [current, setCurrent] = useState(rows);
    set = setCurrent;
    return h('div', null, current.map((row) => h(Row, { key: row.id, label: row.label })));
  }
  const root = createRoot(host);
  flushSync(() => root.render(h(App)));
  await nextTask(); await painted(); await painted();
  const exchange = (a: number, b: number) => () => { const next = [...rows]; [next[a], next[b]] = [next[b], next[a]]; rows = next; flushSync(() => set(next)); };
  const reactList = host.firstElementChild!;
  out['seismic swap | react wrappers | rows 2 and 999 (the benchmark)'] = await untilPainted(reactList, exchange(1, count - 2));
  out['seismic swap | react wrappers | rows 2 and 3 (neighbours)'] = await untilPainted(reactList, exchange(1, 2));
  out['seismic swap | react wrappers | nothing (same rows again)'] = await untilPainted(reactList, () => { rows = [...rows]; flushSync(() => set(rows)); });
  flushSync(() => root.unmount());
  host.textContent = '';
  await nextTask();

  // No framework: the same components, moved by hand.
  const list = document.createElement('div');
  for (let i = 0; i < count; i++) {
    const button = document.createElement('now-button') as HTMLElement & { label: string; variant: string };
    button.label = `Row ${i + 1}`;
    button.variant = 'secondary';
    list.append(button);
  }
  host.append(list);
  await nextTask(); await painted(); await painted();
  out['seismic swap | by hand | move 2 components'] = await untilPainted(list, () => {
    const a = list.children[1], b = list.children[count - 2], after = b.nextSibling;
    list.insertBefore(b, a.nextSibling);
    list.insertBefore(a, after);
  });
  out['seismic swap | by hand | move 997 components (what React does)'] = await untilPainted(list, () => {
    // React's result for this swap: the second-from-last goes second, the old second goes second from last, and every row between is re-inserted.
    const kids = [...list.children];
    const order = [kids[0], kids[count - 2], ...kids.slice(2, count - 2), kids[1], kids[count - 1]];
    for (let i = 2; i < count - 1; i++) list.insertBefore(order[i], order[i + 1] ?? null);
    list.insertBefore(order[1], order[2]);
  });
  host.textContent = '';
  return out;
}

(window as unknown as { __probe: unknown }).__probe = {
  seismicSwap,
  async run(count: number, controls: number) {
    const out: Record<string, unknown> = {};
    for (const [name, make] of Object.entries(SOLID_BUTTONS)) out[`memory | solid | ${name}`] = await memory(() => solidList(make, count), count);
    for (const [name, make] of Object.entries(REACT_BUTTONS)) out[`memory | react | ${name}`] = await memory(() => reactList(make, count) as unknown as List, count);
    out['swap | solid | plain <button>'] = await swap(() => solidList(SOLID_BUTTONS['plain <button>'], count));
    out['swap | react | plain <button>'] = await swap(() => reactList(REACT_BUTTONS['plain <button>'], count) as unknown as List);
    for (const [name, make] of Object.entries(SOLID_CONTROLS)) out[`control | solid | ${name}`] = await control(() => solidControls(make, controls));
    for (const [name, make] of Object.entries(REACT_CONTROLS)) out[`control | react | ${name}`] = await control(() => reactControls(make, controls) as unknown as Controls);
    return out;
  },
};
