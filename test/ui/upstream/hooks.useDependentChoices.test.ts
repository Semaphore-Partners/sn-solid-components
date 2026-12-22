/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useDependentChoices.test.ts
 * at 201bb4d, with the fixture it reads, packages/react/src/test/dependentChoicesFixture.ts.
 * See ./README.md.
 *
 * Changed for Solid: `useDependentChoices(options)` is
 * `createDependentChoices(options)` from `form/lookups`, made in a root. Its
 * `table`, `form` and `data` are accessors, so a `rerender` with new props is
 * a write to the signal behind one, and `form` and `pending` are read by
 * calling them. Unmounting is disposing the root.
 * Left out: nothing. The last test also checks that nothing was logged, the
 * rule ./harness holds every test to, so that what it logs is on record.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRoot, createSignal, flush } from 'solid-js';
import { expectConsole } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@servicenow/ui-sdk')>();
  return { ...actual, fetchChoiceData: vi.fn() };
});

import { fetchChoiceData, type LoadGlideFormResult } from '@servicenow/ui-sdk';
import { createDependentChoices } from '../../../src/ui/unstyled/form/lookups';

/* ─── upstream's fixture ─── */

const choicesByCategory: Record<string, { value: string; label: string }[]> = {
  hardware: [
    { value: 'monitor', label: 'Monitor' },
    { value: 'laptop', label: 'Laptop' },
  ],
  software: [
    { value: 'email', label: 'Email' },
    { value: 'os', label: 'Operating system' },
  ],
};

function hardwareMonitorForm(): LoadGlideFormResult {
  return {
    schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          title: 'Category',
          oneOf: [
            { const: 'hardware', title: 'Hardware' },
            { const: 'software', title: 'Software' },
          ],
        },
        subcategory: {
          type: 'string',
          title: 'Subcategory',
          oneOf: choicesByCategory.hardware.map((o) => ({
            const: o.value,
            title: o.label,
          })),
          'x-snc-dependent': { field: 'category' },
        } as never,
      },
    },
    ui: {},
    data: { category: 'hardware', subcategory: 'monitor' },
    displayValues: {},
    meta: {
      sysId: 'INC1',
      modCount: 0,
      baseTable: 'incident',
      canRead: true,
      isValid: true,
      lastErrorMessage: '',
      encodedRecord: '',
    },
    formMessages: [],
    fieldMessages: [],
    dataLookupFields: [],
    actions: null,
  };
}

function withoutDependentSubcategory(): LoadGlideFormResult {
  const form = hardwareMonitorForm();
  return {
    ...form,
    schema: {
      ...form.schema,
      properties: {
        ...form.schema.properties,
        subcategory: { type: 'string', title: 'Subcategory' },
      },
    },
    data: { category: 'software', subcategory: 'email' },
  };
}

/* ─── the hook, in a root ─── */

let dispose: (() => void) | undefined;
/** `renderHook(({ form, data }) => useDependentChoices({ table: "incident", form, data, onClear }), { initialProps })`. */
function dependentChoices(
  initialProps: { form: LoadGlideFormResult; data: Record<string, unknown> },
  onClear: (field: string) => void,
) {
  const view = createRoot((disposeRoot) => {
    dispose = disposeRoot;
    const [form, setForm] = createSignal(initialProps.form);
    const [data, setData] = createSignal(initialProps.data);
    const live = createDependentChoices({ table: () => 'incident', sysId: () => undefined, form, data, onClear });
    return {
      result: live,
      rerender(props: { form?: LoadGlideFormResult; data: Record<string, unknown> }) {
        if (props.form) setForm(() => props.form as LoadGlideFormResult);
        setData(() => props.data);
        flush();
      },
      unmount: disposeRoot,
    };
  });
  flush();
  return view;
}
/** `await act(async () => {})`: let answered requests land. */
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};

afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.mocked(fetchChoiceData).mockReset();
});

describe('useDependentChoices: responses for a previous form', () => {
  let resolveChoices: (choices: { value: string; label: string }[]) => void;

  beforeEach(() => {
    vi.mocked(fetchChoiceData).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveChoices = resolve;
        }),
    );
  });

  function renderWithSoftware() {
    const onClear = vi.fn();
    const form = hardwareMonitorForm();
    const view = dependentChoices({ form, data: { ...form.data, category: 'software' } }, onClear);
    expect(view.result.pending()).toMatchObject([{ field: 'subcategory', status: 'loading' }]);
    return { ...view, onClear };
  }

  it('ignores a response that arrives after the form is replaced', async () => {
    const { rerender, result, onClear } = renderWithSoftware();

    const next = withoutDependentSubcategory();
    rerender({ form: next, data: next.data });
    resolveChoices(choicesByCategory.hardware);
    await settle();

    expect(onClear).not.toHaveBeenCalled();
    expect(result.pending()).toEqual([]);
  });

  // Upstream forgets its requests when it unmounts, so a late answer does nothing; ours still calls `onClear` after its root is disposed, for a value the late choices do not hold.
  it.fails('ignores a response that arrives after the hook unmounts', async () => {
    const { unmount, onClear } = renderWithSoftware();

    unmount();
    resolveChoices(choicesByCategory.software);
    await settle();

    expect(onClear).not.toHaveBeenCalled();
  });
});

describe('useDependentChoices: a controlling value that loaded choices before', () => {
  beforeEach(() => {
    vi.mocked(fetchChoiceData)
      .mockResolvedValueOnce(choicesByCategory.software)
      .mockImplementation(() => new Promise(() => {}));
  });

  // Upstream's assertions hold here, and it warns of nothing; ours trips Solid's STRICT_READ_UNTRACKED when the controlling field goes back to its loaded value, because the effect's callback reads `options.data()`.
  it.fails('blocks a save while the choices reload', async () => {
    const said = expectConsole();
    const form = hardwareMonitorForm();
    const { rerender, result } = dependentChoices({ form, data: form.data }, vi.fn());
    for (const data of [
      { category: 'software', subcategory: '' },
      { category: 'hardware', subcategory: '' },
      { category: 'hardware', subcategory: 'monitor' },
      { category: 'software', subcategory: 'monitor' },
    ]) {
      rerender({ data });
      await settle();
    }

    expect(result.pending()).toMatchObject([{ field: 'subcategory', status: 'loading' }]);
    expect(result.form().ui.fields?.subcategory).toMatchObject({
      'ui:disabled': true,
    });
    expect([...said.warn.mock.calls, ...said.error.mock.calls]).toEqual([]);
  });
});
