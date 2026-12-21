// Our Solid 2 wrappers over the Seismic components (this repo's src/index.tsx).
import '../harness/elements';
import { createSignal, flush, For, type Accessor, type Setter } from 'solid-js';
import { render } from '@solidjs/web';
import { Button, Checkbox, Input, Select } from '../../src/index';
import { defineBench, formRow } from '../harness/runner';

// A row's label is its own signal, so a relabel reaches one element's property
// and nothing else: the list is not asked again.
interface Row {
  id: number;
  label: Accessor<string>;
  setLabel: Setter<string>;
}
const row = (id: number, text: string): Row => {
  const [label, setLabel] = createSignal(text);
  return { id, label, setLabel };
};

const [rows, setRows] = createSignal<Row[]>([]);
const [form, setForm] = createSignal<ReturnType<typeof formRow>[]>([]);
const [disabled, setDisabled] = createSignal(false);
const onClicked = () => {};

function App() {
  return (
    <>
      <div>
        <For each={rows()}>{(item) => <Button label={item.label()} variant="secondary" onClicked={onClicked} />}</For>
      </div>
      <div>
        <For each={form()}>
          {(item) => (
            <div>
              <Input label={item.input.label} value={item.input.value} disabled={disabled()} />
              <Select label={item.select.label} items={item.select.items} selectedItem={item.select.selectedItem} disabled={disabled()} />
              <Checkbox label={item.checkbox.label} checked={item.checkbox.checked} disabled={disabled()} />
            </div>
          )}
        </For>
      </div>
    </>
  );
}

defineBench({
  name: 'solid-wrappers',
  detail: `@semaphore-partners/sn-solid-components ${__BENCH_VERSIONS__.ours} (source), Solid ${__BENCH_VERSIONS__.solid}`,
  mount: (host) => void render(() => <App />, host),
  create(count, label) {
    setRows(Array.from({ length: count }, (_, index) => row(index + 1, label(index + 1))));
    flush();
  },
  updateEvery(step, label) {
    const list = rows();
    for (let index = 0; index < list.length; index += step) list[index].setLabel(label(list[index].id));
    flush();
  },
  swap() {
    const list = [...rows()];
    [list[1], list[list.length - 2]] = [list[list.length - 2], list[1]];
    setRows(list);
    flush();
  },
  clear() {
    setRows([]);
    setForm([]);
    flush();
  },
  createForm(count) {
    setForm(Array.from({ length: count }, (_, index) => formRow(index + 1)));
    flush();
  },
  setFormDisabled(value) {
    setDisabled(value);
    flush();
  },
});
