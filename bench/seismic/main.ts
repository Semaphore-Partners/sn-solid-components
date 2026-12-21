// The Seismic components with nothing over them: created and given their
// properties by hand. The floor the wrappers are measured against.
import '../harness/elements';
import { defineBench, formRow } from '../harness/runner';

type NowElement = HTMLElement & Record<string, unknown>;
const element = (tag: string, properties: Record<string, unknown>): NowElement =>
  Object.assign(document.createElement(tag) as NowElement, properties);

let list!: HTMLElement;
let form!: HTMLElement;
let rows: { id: number; element: NowElement }[] = [];
let controls: NowElement[] = [];
const onClicked = () => {};

defineBench({
  name: 'seismic-elements',
  detail: `Seismic components ${__BENCH_VERSIONS__.elements}, no framework`,
  mount(host) {
    list = document.createElement('div');
    form = document.createElement('div');
    host.append(list, form);
  },
  create(count, label) {
    rows = Array.from({ length: count }, (_, index) => {
      const button = element('now-button', { label: label(index + 1), variant: 'secondary' });
      button.addEventListener('NOW_BUTTON#CLICKED', onClicked);
      return { id: index + 1, element: button };
    });
    list.replaceChildren(...rows.map((row) => row.element));
  },
  updateEvery(step, label) {
    for (let index = 0; index < rows.length; index += step) rows[index].element.label = label(rows[index].id);
  },
  swap() {
    const a = rows[1];
    const b = rows[rows.length - 2];
    const afterB = b.element.nextSibling;
    list.insertBefore(b.element, a.element);
    list.insertBefore(a.element, afterB);
    rows[1] = b;
    rows[rows.length - 2] = a;
  },
  clear() {
    rows = [];
    controls = [];
    list.replaceChildren();
    form.replaceChildren();
  },
  createForm(count) {
    controls = [];
    const built = Array.from({ length: count }, (_, index) => {
      const item = formRow(index + 1);
      const line = document.createElement('div');
      const parts = [element('now-input', item.input), element('now-select', item.select), element('now-checkbox', item.checkbox)];
      controls.push(...parts);
      line.append(...parts);
      return line;
    });
    form.replaceChildren(...built);
  },
  setFormDisabled(disabled) {
    for (const control of controls) control.disabled = disabled;
  },
});
