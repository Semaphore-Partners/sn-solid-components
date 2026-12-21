// ServiceNow's @servicenow/ui-react: React on Radix, the components /ui mirrors.
// Written with createElement: this build's JSX belongs to Solid.
import { createElement as h, memo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Button } from '@servicenow/ui-react/Button';
import { Checkbox } from '@servicenow/ui-react/Checkbox';
import { Field, Input } from '@servicenow/ui-react/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@servicenow/ui-react/Select';
import { defineBench, formRow, nativeDom, SELECT_ITEMS } from '../harness/runner';

interface Row {
  id: number;
  label: string;
}
interface State {
  rows: Row[];
  form: ReturnType<typeof formRow>[];
  disabled: boolean;
}
const onClick = () => {};

// Memoised rows with stable keys, as a careful React app has them.
const ButtonRow = memo(function ButtonRow(props: { label: string }) {
  return h(Button, { variant: 'secondary', onClick }, props.label);
});
const FormRow = memo(function FormRow(props: { item: ReturnType<typeof formRow>; disabled: boolean }) {
  const { item, disabled } = props;
  return h(
    'div',
    null,
    h(Field, { label: item.input.label }, h(Input, { defaultValue: item.input.value, disabled })),
    h(
      Select,
      { defaultValue: item.select.selectedItem, disabled },
      h(SelectTrigger, { 'aria-label': item.select.label }, h(SelectValue)),
      h(SelectContent, null, SELECT_ITEMS.map((option) => h(SelectItem, { key: option.id, value: option.id }, option.label))),
    ),
    h(Checkbox, { label: item.checkbox.label, defaultChecked: item.checkbox.checked, disabled }),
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
    h('div', { 'data-bench-list': '' }, current.rows.map((item) => h(ButtonRow, { key: item.id, label: item.label }))),
    h('div', { 'data-bench-form': '' }, current.form.map((item, index) => h(FormRow, { key: index, item, disabled: current.disabled }))),
  );
}
const update = (change: Partial<State>) => {
  state = { ...state, ...change };
  flushSync(() => setState(state));
};

defineBench(
  {
    name: 'ui-react',
    detail: `@servicenow/ui-react ${__BENCH_VERSIONS__.uiReact}, React ${__BENCH_VERSIONS__.react}`,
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
  },
  nativeDom,
);
