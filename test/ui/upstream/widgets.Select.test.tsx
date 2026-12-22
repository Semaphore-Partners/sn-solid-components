/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Select.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `selectWidget` is not exported on its own, so it is taken
 * from `resolveWidget` (`widgetOf('select')`, see ./widgets.fixture.ts). The
 * stand-in for `Select` has our `Select`'s shape, not Radix's: the options
 * are an `options` prop (it draws one `select-item` each), a choice is
 * reported through `onChange`, and the placeholder is given to `Select`, not
 * to `SelectValue`, so the placeholder test reads it from the `select`.
 * "Nothing chosen" is `null` to our `Select` where it is `""` to Radix, so
 * the unmatched-empty test checks that no value is passed.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import type { JSX } from '@solidjs/web';
import { render, screen, userEvent } from './harness';

// Mock the Select component family with a test double that exposes value/onChange
// through the DOM (data-value attribute) and allows firing onChange via buttons.
vi.mock('../../../src/ui/unstyled/Select', () => ({
  Select: (props: {
    value?: string | null;
    onChange?: (value: string | null) => void;
    options: { value: string; label: string }[];
    placeholder?: string;
    children?: JSX.Element;
    disabled?: boolean;
    name?: string;
  }) => (
    <div
      data-testid="select"
      data-value={props.value ?? undefined}
      data-disabled={String(props.disabled)}
      data-name={props.name}
      data-placeholder={props.placeholder}
    >
      <button data-testid="fire-empty" onClick={() => props.onChange?.('')} type="button">
        fire-empty
      </button>
      <button data-testid="fire-sentinel" onClick={() => props.onChange?.(' ')} type="button">
        fire-sentinel
      </button>
      <button data-testid="fire-option" onClick={() => props.onChange?.('opt1')} type="button">
        fire-opt1
      </button>
      <button data-testid="fire-two" onClick={() => props.onChange?.('2')} type="button">
        fire-two
      </button>
      {props.options.map((option) => (
        <div data-testid="select-item" data-value={option.value}>
          {option.label}
        </div>
      ))}
      {props.children}
    </div>
  ),
  SelectTrigger: (props: { children?: JSX.Element }) => (
    <div data-testid="select-trigger" {...props}>
      {props.children}
    </div>
  ),
  SelectValue: () => <span data-testid="select-value" />,
  SelectContent: () => <div data-testid="select-content" />,
}));

import { widgetOf } from './widgets.fixture';

const selectWidget = widgetOf('select');

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'status',
    schema: {
      type: 'string',
      enum: ['', 'open', 'closed'],
    },
    value: '',
    setValue: vi.fn(),
    ...overrides,
  };
}

const EMPTY_SENTINEL = ' '; // EMPTY_KEY in the widget

describe('selectWidget', () => {
  describe('EMPTY_VALUE sentinel mapping', () => {
    it('passes the space sentinel as value when ctx.value is empty string (matched option)', () => {
      render(() => selectWidget(makeCtx({ value: '' })));
      // "" is in enum → matched; toKey("") = " "
      expect(screen.getByTestId('select')).toHaveAttribute('data-value', EMPTY_SENTINEL);
    });

    it('passes the actual value for non-empty matched options', () => {
      render(() => selectWidget(makeCtx({ value: 'open' })));
      expect(screen.getByTestId('select')).toHaveAttribute('data-value', 'open');
    });
  });

  describe('unmatched value', () => {
    it('passes value directly when it does not match any option', () => {
      render(() => selectWidget(makeCtx({ value: 'unknown' })));
      expect(screen.getByTestId('select')).toHaveAttribute('data-value', 'unknown');
    });

    it('renders an unmapped fallback SelectItem for unmatched non-empty value', () => {
      render(() => selectWidget(makeCtx({ value: 'unknown' })));
      const items = screen.getAllByTestId('select-item');
      const unmapped = items.find((el) => el.textContent?.includes('(unmapped)'));
      expect(unmapped).toBeInTheDocument();
    });

    it('does not render unmapped item when value matches an option', () => {
      render(() => selectWidget(makeCtx({ value: 'open' })));
      const items = screen.queryAllByTestId('select-item');
      expect(items.some((el) => el.textContent?.includes('(unmapped)'))).toBe(false);
    });

    it('passes an empty string as value (shows placeholder) for unmatched empty string', () => {
      render(() => selectWidget(makeCtx({ schema: { type: 'string', enum: ['open', 'closed'] }, value: '' })));
      // `null`, which is our Select's "nothing chosen".
      expect(screen.getByTestId('select')).not.toHaveAttribute('data-value');
    });
  });

  describe('onValueChange handling', () => {
    it("ignores onValueChange('') to prevent Radix spurious reset", async () => {
      const setValue = vi.fn();
      render(() => selectWidget(makeCtx({ setValue })));
      await userEvent.click(screen.getByTestId('fire-empty'));
      expect(setValue).not.toHaveBeenCalled();
    });

    // Upstream calls ctx.setValue for every choice, the one already held included; ours skips a choice equal to
    // the current value, so choosing the empty choice on a field that is already empty sets nothing.
    it.fails("calls ctx.setValue('') when sentinel ' ' is selected (fromRadix)", async () => {
      const setValue = vi.fn();
      render(() => selectWidget(makeCtx({ setValue })));
      await userEvent.click(screen.getByTestId('fire-sentinel'));
      expect(setValue).toHaveBeenCalledWith('');
    });

    it('calls ctx.setValue with the raw option value for regular options', async () => {
      const setValue = vi.fn();
      render(() => selectWidget(makeCtx({ setValue })));
      await userEvent.click(screen.getByTestId('fire-option'));
      expect(setValue).toHaveBeenCalledWith('opt1');
    });

    it("keeps a numeric enum value's type", async () => {
      const setValue = vi.fn();
      render(() => selectWidget(makeCtx({ schema: { type: 'integer', enum: [1, 2, 3] }, value: 1, setValue })));
      await userEvent.click(screen.getByTestId('fire-two'));
      expect(setValue).toHaveBeenCalledWith(2);
    });

    it("keeps a numeric oneOf const's type", async () => {
      const setValue = vi.fn();
      render(() =>
        selectWidget(
          makeCtx({
            schema: {
              type: 'integer',
              oneOf: [
                { const: 1, title: 'One' },
                { const: 2, title: 'Two' },
              ],
            },
            value: 1,
            setValue,
          }),
        ),
      );
      await userEvent.click(screen.getByTestId('fire-two'));
      expect(setValue).toHaveBeenCalledWith(2);
    });
  });

  describe('options rendering', () => {
    it('renders one SelectItem per enum option', () => {
      render(() => selectWidget(makeCtx()));
      // 3 options in schema.enum = ["", "open", "closed"]
      expect(screen.getAllByTestId('select-item').length).toBeGreaterThanOrEqual(3);
    });

    it('renders options with toRadix-mapped values (empty string → sentinel)', () => {
      render(() => selectWidget(makeCtx()));
      const items = screen.getAllByTestId('select-item');
      const sentinelItem = items.find((el) => el.dataset.value === EMPTY_SENTINEL);
      expect(sentinelItem).toBeInTheDocument();
    });
  });

  describe('disabled', () => {
    it('disables when ui:disabled is true', () => {
      render(() => selectWidget(makeCtx({ ui: { 'ui:disabled': true } })));
      expect(screen.getByTestId('select')).toHaveAttribute('data-disabled', 'true');
    });
  });

  describe('readOnly', () => {
    it('renders the selected option label as read-only text instead of a select', () => {
      render(() => selectWidget(makeCtx({ value: 'open', ui: { 'ui:readonly': true } })));
      // The interactive select isn't rendered when read-only…
      expect(screen.queryByTestId('select')).not.toBeInTheDocument();
      // …the selected option label shows as a read-only value.
      const value = document.querySelector('.ds-form__readonly-value');
      expect(value).toHaveAttribute('data-readonly', 'true');
      expect((value as HTMLInputElement)?.value).toBe('open');
    });

    it('prefers displayValue for the read-only label when present', () => {
      render(() =>
        selectWidget(
          makeCtx({
            value: 'open',
            displayValue: 'Open ticket',
            // displayValue wins only when the value isn't a known option, so
            // use a value outside the enum here.
            schema: { type: 'string', enum: ['closed'] },
            ui: { 'ui:readonly': true },
          }),
        ),
      );
      expect((document.querySelector('.ds-form__readonly-value') as HTMLInputElement)?.value).toBe('Open ticket');
    });
  });

  describe('placeholder', () => {
    it('passes placeholder from ui:placeholder to SelectValue', () => {
      render(() => selectWidget(makeCtx({ ui: { 'ui:placeholder': 'Pick one…' } })));
      expect(screen.getByTestId('select')).toHaveAttribute('data-placeholder', 'Pick one…');
    });
  });

  describe('label', () => {
    it('renders FieldWrapper label from schema.title', () => {
      render(() => selectWidget(makeCtx({ schema: { type: 'string', title: 'Status', enum: ['a'] } })));
      expect(document.querySelector('.ds-form__label')?.textContent).toContain('Status');
    });
  });

  describe('required', () => {
    it('marks the trigger aria-required when required and editable', () => {
      render(() => selectWidget(makeCtx({ required: true })));
      expect(screen.getByTestId('select-trigger')).toHaveAttribute('aria-required', 'true');
    });

    it('omits aria-required when not required', () => {
      render(() => selectWidget(makeCtx({ required: false })));
      expect(screen.getByTestId('select-trigger')).not.toHaveAttribute('aria-required');
    });

    it('degrades to ReadOnlyValue (no select trigger) on a read-only field', () => {
      render(() => selectWidget(makeCtx({ required: true, ui: { 'ui:readonly': true } })));
      // Read-only select degrades to a plain readonly input; no trigger rendered.
      expect(screen.queryByTestId('select-trigger')).toBeNull();
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });
  });
});
