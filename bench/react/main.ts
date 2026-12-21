// ServiceNow's React wrappers over the same Seismic components.
// Written with createElement: this build's JSX belongs to Solid.
import '../harness/elements';
import { createElement as h, memo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button } from '@servicenow/react-components/Button';
import { Checkbox } from '@servicenow/react-components/Checkbox';
import { Input } from '@servicenow/react-components/Input';
import { Select } from '@servicenow/react-components/Select';
import { defineBench, formRow } from '../harness/runner';

interface Row {
  id: number;
  label: string;
}
interface State {
  rows: Row[];
  form: ReturnType<typeof formRow>[];
  disabled: boolean;
}
const onClicked = () => {};

// Memoised rows with stable keys, as a careful React app has them: an update
// re-renders the list, but only the changed rows.
const ButtonRow = memo(function ButtonRow(props: { label: string }) {
  return h(Button, { label: props.label, variant: 'secondary', onClicked });
});
const FormRow = memo(function FormRow(props: { item: ReturnType<typeof formRow>; disabled: boolean }) {
  const { item, disabled } = props;
  return h(
    'div',
    null,
    h(Input, { label: item.input.label, value: item.input.value, disabled }),
    h(Select, { label: item.select.label, items: item.select.items, selectedItem: item.select.selectedItem, disabled }),
    h(Checkbox, { label: item.checkbox.label, checked: item.checkbox.checked, disabled }),
  );
});

let state: State = { rows: [], form: [], disabled: false };
let setState: (next: State) => void = () => {};
function App() {
  const [current, set] = useState(state);
  setState = set;
  return h(
    'div',
    null,
    h('div', null, current.rows.map((item) => h(ButtonRow, { key: item.id, label: item.label }))),
    h('div', null, current.form.map((item, index) => h(FormRow, { key: index, item, disabled: current.disabled }))),
  );
}
const update = (change: Partial<State>) => {
  state = { ...state, ...change };
  flushSync(() => setState(state));
};

defineBench({
  name: 'react-wrappers',
  detail: `@servicenow/react-components ${__BENCH_VERSIONS__.reactComponents}, React ${__BENCH_VERSIONS__.react}`,
  mount: (host) => flushSync(() => createRoot(host).render(h(App))),
  create: (count, label) => update({ rows: Array.from({ length: count }, (_, index) => ({ id: index + 1, label: label(index + 1) })) }),
  updateEvery: (step, label) =>
    update({ rows: state.rows.map((item, index) => (index % step === 0 ? { id: item.id, label: label(item.id) } : item)) }),
  swap() {
    const rows = [...state.rows];
    [rows[1], rows[rows.length - 2]] = [rows[rows.length - 2], rows[1]];
    update({ rows });
  },
  clear: () => update({ rows: [], form: [] }),
  createForm: (count) => update({ form: Array.from({ length: count }, (_, index) => formRow(index + 1)) }),
  setFormDisabled: (disabled) => update({ disabled }),
});
