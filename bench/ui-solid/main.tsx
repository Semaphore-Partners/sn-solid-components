// This library's /ui components: Solid 2 on Kobalte, with ui-react's stylesheets.
import { createSignal, flush, For, type Accessor, type Setter } from 'solid-js';
import { render } from '@solidjs/web';
import { Button } from '../../src/ui/Button';
import { Checkbox } from '../../src/ui/Checkbox';
import { Field, Input } from '../../src/ui/Input';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../../src/ui/Select';
import { defineBench, formRow, nativeDom, SELECT_ITEMS } from '../harness/runner';

// A row's label is its own signal, so a relabel reaches one text node.
interface Row {
  id: number;
  label: Accessor<string>;
  setLabel: Setter<string>;
}
const row = (id: number, text: string): Row => {
  const [label, setLabel] = createSignal(text);
  return { id, label, setLabel };
};

const OPTIONS = SELECT_ITEMS.map((item) => ({ value: item.id, label: item.label }));
const [rows, setRows] = createSignal<Row[]>([]);
const [form, setForm] = createSignal<ReturnType<typeof formRow>[]>([]);
const [disabled, setDisabled] = createSignal(false);
const onClick = () => {};

function App() {
  return (
    <>
      <div data-bench-list>
        <For each={rows()}>
          {(item) => (
            <Button variant="secondary" onClick={onClick}>
              {item.label()}
            </Button>
          )}
        </For>
      </div>
      <div data-bench-form>
        <For each={form()}>
          {(item) => (
            <div>
              <Field label={item.input.label}>
                <Input value={item.input.value} disabled={disabled()} />
              </Field>
              <Select options={OPTIONS} value={item.select.selectedItem} disabled={disabled()}>
                <SelectTrigger aria-label={item.select.label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent />
              </Select>
              <Checkbox label={item.checkbox.label} defaultChecked={item.checkbox.checked} disabled={disabled()} />
            </div>
          )}
        </For>
      </div>
    </>
  );
}

defineBench(
  {
    name: 'ui-solid',
    detail: `@semaphore-partners/sn-solid-components/ui ${__BENCH_VERSIONS__.ours} (source), Solid ${__BENCH_VERSIONS__.solid}, Kobalte ${__BENCH_VERSIONS__.kobalte}`,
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
  },
  nativeDom,
);
