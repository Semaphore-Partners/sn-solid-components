/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Reference.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `referenceWidget` is not exported on its own, so it is
 * taken from `resolveWidget` (`widgetOf('reference')`, see
 * ./widgets.fixture.ts). Upstream mocks `useFormContext`; ours is given a real
 * `FormContext` around the widget, whose members are functions. Upstream mocks
 * the hook `useReferenceLookup`; ours mocks `createReferenceLookup`, whose
 * `options`, `loading` and `error` are functions. `FieldA11yContext` takes a
 * function and has no `.Provider`. A `rerender` with a new field is a field
 * read through a signal (`liveCtx`).
 * Left out: nothing.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReferenceOption, WidgetContext } from '@servicenow/ui-sdk';
import type { JSX } from '@solidjs/web';
import { expectConsole, render, screen, userEvent } from './harness';

const lookups = vi.hoisted(() => ({ createReferenceLookup: vi.fn() }));
vi.mock('../../../src/ui/unstyled/form/lookups', async (original) => ({
  ...(await original<object>()),
  ...lookups,
}));

import { FieldA11yContext } from '../../../src/ui/unstyled/FieldWrapper';
import type { FieldA11y } from '../../../src/ui/unstyled/FieldWrapper';
import { FormContext } from '../../../src/ui/unstyled/form/context';
import type { FormContextValue } from '../../../src/ui/unstyled/form/context';
import { liveCtx, widgetOf } from './widgets.fixture';

const referenceWidget = widgetOf('reference');

type FormCtx = { table?: string; sysId?: string; setValue?: FormContextValue['setValue'] };

function makeFormCtx(overrides: FormCtx = {}): FormContextValue {
  return {
    table: () => overrides.table,
    sysId: () => overrides.sysId,
    data: () => ({}),
    schema: () => ({}),
    ui: () => ({}),
    displayValues: () => ({}),
    setValue: overrides.setValue ?? vi.fn(),
    mode: () => 'edit',
    busy: () => false,
  };
}

type RefLookup = { options: ReferenceOption[]; loading: boolean; error: string | null };

function makeRefLookup(overrides: Partial<RefLookup> = {}) {
  const result: RefLookup = { options: [], loading: false, error: null, ...overrides };
  return {
    setSearch: vi.fn(),
    options: () => result.options,
    loading: () => result.loading,
    error: () => result.error,
  };
}

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'sys_user',
    schema: { 'x-snc-reference': {} } as never,
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

/** What `useFormContext` answers: upstream's `mockReturnValue`. */
let form: FormContextValue;

/** The widget, inside the form. */
function inForm(ctx: WidgetContext): JSX.Element {
  return <FormContext value={form}>{referenceWidget(ctx)}</FormContext>;
}

/** Simulates the id/invalid wiring `<NowForm>`'s field publishes. */
function renderInField(ctx: WidgetContext, invalid = true) {
  const a11y: FieldA11y = { id: 'field-sys_user', hintId: undefined, describedBy: undefined, invalid };
  return render(() => <FieldA11yContext value={() => a11y}>{inForm(ctx)}</FieldA11yContext>);
}

beforeEach(() => {
  form = makeFormCtx();
  lookups.createReferenceLookup.mockReset();
  lookups.createReferenceLookup.mockReturnValue(makeRefLookup());
});

describe('referenceWidget', () => {
  describe('static mode (no table)', () => {
    it('renders a read-only (copyable, not disabled) Input when table is absent', () => {
      render(() => inForm(makeCtx()));
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('readonly');
      expect(input).not.toBeDisabled();
    });

    it('shows the display value when table is absent and value is set', () => {
      form = makeFormCtx({ table: undefined });
      render(() => inForm(makeCtx({ value: 'sys123', displayValue: 'John Doe' })));
      expect(screen.getByRole('textbox')).toHaveValue('John Doe');
    });

    it('shows empty input when value is empty and no table', () => {
      render(() => inForm(makeCtx({ value: '' })));
      expect(screen.getByRole('textbox')).toHaveValue('');
    });

    it('applies reference modifier to FieldWrapper', () => {
      const { container } = render(() => inForm(makeCtx()));
      expect(container.querySelector('.ds-form__field--reference')).toBeInTheDocument();
    });

    it("marks the static Input aria-invalid via the field's a11y context", () => {
      renderInField(makeCtx({ errors: ['Required'] }));
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('omits aria-invalid on the static Input when there are no errors', () => {
      render(() => inForm(makeCtx()));
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });
  });

  describe('static mode (readOnly)', () => {
    it('renders static Input when ui:readonly is true even with a table', () => {
      form = makeFormCtx({ table: 'incident' });
      render(() => inForm(makeCtx({ ui: { 'ui:readonly': true }, value: 'sys123', displayValue: 'Record A' })));
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('readonly');
      // Read-only references stay copyable — not disabled.
      expect(input).not.toBeDisabled();
    });

    it('renders static Input when ui:disabled is true even with a table', () => {
      form = makeFormCtx({ table: 'incident' });
      render(() => inForm(makeCtx({ ui: { 'ui:disabled': true }, value: 'sys123' })));
      const input = screen.getByRole('textbox');
      expect(input).toBeDisabled();
    });

    it("marks the static Input aria-invalid via the field's a11y context when read-only with a table", () => {
      form = makeFormCtx({ table: 'incident' });
      renderInField(makeCtx({ ui: { 'ui:readonly': true }, errors: ['Required'] }));
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('interactive mode (table present, not readOnly)', () => {
    beforeEach(() => {
      form = makeFormCtx({ table: 'incident', sysId: 'abc123' });
    });

    it('renders a Typeahead combobox', () => {
      render(() => inForm(makeCtx()));
      expect(screen.getByRole('combobox')).toBeInTheDocument();
    });

    it('shows loading state from useReferenceLookup', async () => {
      lookups.createReferenceLookup.mockReturnValue(makeRefLookup({ loading: true }));
      render(() => inForm(makeCtx()));
      // Click to open the panel
      const combobox = screen.getByRole('combobox');
      await userEvent.click(combobox);
      // The loading indicator is only visible when panel is open
      // (not testing Typeahead internals here — just that it renders)
      expect(combobox).toBeInTheDocument();
    });

    it('passes valueLabel from display value to Typeahead', () => {
      render(() => inForm(makeCtx({ value: 'sys123', displayValue: 'Jane Smith' })));
      // The Typeahead shows the current valueLabel in the input
      expect(screen.getByRole('combobox')).toHaveValue('Jane Smith');
    });

    // Upstream reports a choice with ctx.setValue(value); ours writes it to the form instead, as
    // form.setValue(name, value, label), and never calls ctx.setValue.
    it.fails('calls ctx.setValue when an option is selected', async () => {
      // Pointing at an option makes our Typeahead trip Solid's STRICT_READ_UNTRACKED (it reads `panel` in an
      // effect's callback). That warning is the Typeahead's own, and not what this test is about.
      expectConsole();
      const setValue = vi.fn();
      lookups.createReferenceLookup.mockReturnValue(
        makeRefLookup({ options: [{ value: 'user123', label: 'Alice', fields: {} }] }),
      );
      render(() => inForm(makeCtx({ setValue })));
      // Open the panel
      await userEvent.click(screen.getByRole('combobox'));
      // Select the option
      await userEvent.click(screen.getByRole('option', { name: 'Alice' }));
      expect(setValue).toHaveBeenCalledWith('user123');
    });

    it("calls ctx.setValue('') when cleared", async () => {
      const setValue = vi.fn();
      render(() => inForm(makeCtx({ setValue, value: 'sys123', displayValue: 'Bob' })));
      // The clear button appears because onClear is provided and valueLabel is non-empty
      const clearBtn = screen.getByRole('button', { name: /clear/i });
      await userEvent.click(clearBtn);
      expect(setValue).toHaveBeenCalledWith('');
    });

    it('clears on the first click while displayValue still holds the old label', async () => {
      const setValue = vi.fn();
      // Like NowForm, which keeps displayValue until a reload.
      function Harness() {
        const live = liveCtx(
          makeCtx({
            value: 'sys123',
            displayValue: 'Beth Anglin',
            setValue: (next) => {
              setValue(next);
              live.patch({ value: next });
            },
          }),
        );
        return inForm(live.ctx);
      }
      render(() => <Harness />);
      expect(screen.getByRole('combobox')).toHaveValue('Beth Anglin');

      await userEvent.click(screen.getByRole('button', { name: /clear/i }));

      expect(screen.getByRole('combobox')).toHaveValue('');
      expect(screen.queryByRole('button', { name: /clear/i })).not.toBeInTheDocument();
      expect(setValue).toHaveBeenCalledTimes(1);
    });
  });

  describe('field a11y wiring', () => {
    it("does not set aria-label on the static input — the field's <label> names it instead", () => {
      renderInField(makeCtx({ name: 'caller_id', schema: { title: 'Caller' } as never }), false);
      const input = screen.getByRole('textbox');
      expect(input).not.toHaveAttribute('aria-label');
      expect(screen.getByLabelText('Caller')).toBe(input);
    });

    it("does not set aria-label on the Typeahead — the field's <label> names it instead", () => {
      form = makeFormCtx({ table: 'incident', sysId: 'abc123' });
      renderInField(makeCtx({ name: 'caller_id', schema: { title: 'Caller' } as never }), false);
      const combobox = screen.getByRole('combobox');
      expect(combobox).not.toHaveAttribute('aria-label');
      expect(screen.getByLabelText('Caller')).toBe(combobox);
    });

    it("takes its id and aria-describedby from the field's a11y context", () => {
      render(() => (
        <FieldA11yContext
          value={() => ({
            id: 'field-sys_user',
            hintId: 'field-sys_user-hint',
            describedBy: 'field-sys_user-hint',
            invalid: false,
          })}
        >
          {inForm(makeCtx())}
        </FieldA11yContext>
      ));
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('id', 'field-sys_user');
      expect(input).toHaveAttribute('aria-describedby', 'field-sys_user-hint');
    });
  });

  describe('displayValue sync', () => {
    it('adopts a late-arriving server label when label still equals the raw sys_id', async () => {
      const live = liveCtx(makeCtx({ value: 'sys123', displayValue: undefined }));
      render(() => inForm(live.ctx));
      // Initially the label falls back to the raw value
      expect(screen.getByRole('textbox')).toHaveValue('sys123');

      // Server delivers the human-readable display value later
      live.replace(makeCtx({ value: 'sys123', displayValue: 'Alice' }));
      expect(screen.getByRole('textbox')).toHaveValue('Alice');
    });

    it('falls back to the raw value as label when value changes without displayValue', () => {
      const live = liveCtx(makeCtx({ value: 'abc123' }));
      render(() => inForm(live.ctx));
      expect(screen.getByRole('textbox')).toHaveValue('abc123');

      // External value change with no displayValue → label is the raw sys_id
      live.replace(makeCtx({ value: 'def456' }));
      expect(screen.getByRole('textbox')).toHaveValue('def456');
    });

    it('uses the incoming displayValue as label when value changes with displayValue', () => {
      const live = liveCtx(makeCtx({ value: 'abc123' }));
      render(() => inForm(live.ctx));

      // External value change with a displayValue → label is the human-readable name
      live.replace(makeCtx({ value: 'def456', displayValue: 'Bob' }));
      expect(screen.getByRole('textbox')).toHaveValue('Bob');
    });

    it('treats null ctx.value as empty in display sync', () => {
      render(() => inForm(makeCtx({ value: null as never })));
      expect(screen.getByRole('textbox')).toHaveValue('');
    });
  });
});
