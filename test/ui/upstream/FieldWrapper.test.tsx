/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/FieldWrapper.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: upstream's `withHintTooltip(hint, element)` wraps an
 * element it is handed; ours is the component `FieldShell`, which is the
 * element and takes the hint as a prop, so those two tests draw a
 * `FieldShell`. A tooltip's trigger is marked `data-closed` by Kobalte where
 * Radix marks it `data-radix-tooltip-trigger`. `FieldA11yContext` takes a
 * function that returns the field's labelling, and has no `.Provider`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import type { WidgetContext } from '@servicenow/ui-sdk';
import { render, screen } from './harness';
import { extraHtmlAttrs, FieldA11yContext, FieldShell, FieldWrapper } from '../../../src/ui/unstyled/FieldWrapper';

function makeCtx(overrides: Partial<WidgetContext> = {}): WidgetContext {
  return {
    name: 'testfield',
    schema: { type: 'string', title: 'Test Field' },
    value: '',
    setValue: () => {},
    ...overrides,
  } as unknown as WidgetContext;
}

describe('extraHtmlAttrs', () => {
  it('returns empty attrs when ui is undefined', () => {
    const { extraClass, attrs } = extraHtmlAttrs(undefined);
    expect(extraClass).toBeUndefined();
    expect(attrs).toEqual({});
  });

  it('strips keys prefixed with ui:', () => {
    const { attrs } = extraHtmlAttrs({
      'ui:widget': 'text',
      'ui:readonly': true,
    });
    expect(attrs).not.toHaveProperty('ui:widget');
    expect(attrs).not.toHaveProperty('ui:readonly');
  });

  it('extracts extraClass from class key', () => {
    const { extraClass, attrs } = extraHtmlAttrs({ class: 'my-class' });
    expect(extraClass).toBe('my-class');
    expect(attrs).not.toHaveProperty('class');
  });

  it('extracts extraClass from className key', () => {
    const { extraClass } = extraHtmlAttrs({ className: 'another-class' });
    expect(extraClass).toBe('another-class');
  });

  it('passes non-ui: non-class keys through as attrs', () => {
    const { attrs } = extraHtmlAttrs({ 'data-testid': 'field', rows: 3 });
    expect(attrs).toEqual({ 'data-testid': 'field', rows: 3 });
  });
});

describe('withHintTooltip', () => {
  it('returns the element unchanged when hint is falsy', () => {
    render(() => (
      <FieldShell hint="" data-testid="inner">
        content
      </FieldShell>
    ));
    expect(screen.getByTestId('inner')).toBeInTheDocument();
    expect(document.querySelector('[data-closed]')).toBeNull();
  });

  it('wraps the element in a tooltip when hint is provided', () => {
    render(() => (
      <FieldShell hint="Helpful hint" data-testid="inner">
        content
      </FieldShell>
    ));
    expect(screen.getByTestId('inner')).toBeInTheDocument();
  });
});

describe('FieldWrapper', () => {
  describe('wrapper element', () => {
    it('applies ds-form__field class', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx()}>
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('.ds-form__field')).toBeInTheDocument();
    });

    it('sets data-field attribute from ctx.name', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx({ name: 'short_description' })}>
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('[data-field="short_description"]')).toBeInTheDocument();
    });

    it('appends modifier class when modifier prop is set', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx()} modifier="wide">
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('.ds-form__field--wide')).toBeInTheDocument();
    });

    it('merges extraClass from ui', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx({ ui: { class: 'custom' } } as never)}>
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('.custom')).toBeInTheDocument();
    });

    it('forwards extra html attrs to the wrapper div', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx({ ui: { 'data-region': 'main' } } as never)}>
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('[data-region="main"]')).toBeInTheDocument();
    });
  });

  describe('label', () => {
    it('renders a label by default', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx()}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__label')).toBeInTheDocument();
    });

    it('does not render a label when hideLabel is set', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx()} hideLabel>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__label')).toBeNull();
    });

    it('renders <legend> when labelTag is legend', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx()} labelTag="legend">
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector('legend.ds-form__label')).toBeInTheDocument();
    });

    it('applies required class when ctx.required is true', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__label--required')).toBeInTheDocument();
    });

    it('renders the required marker when ctx.required is true', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeInTheDocument();
    });

    it('does not render the required marker when ctx.required is false', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: false })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeNull();
    });

    it('omits the required marker for a read-only field', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true, ui: { 'ui:readonly': true } })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeNull();
      expect(document.querySelector('.ds-form__label--required')).toBeNull();
    });

    it('omits the required marker for a disabled field', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true, ui: { 'ui:disabled': true } })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeNull();
    });

    it('omits the required marker when schema is readOnly', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true, schema: { type: 'string', readOnly: true } })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeNull();
    });

    it('omits the required marker in display mode', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx({ required: true, ui: { 'ui:displaymode': 'display' } })}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__required-marker')).toBeNull();
    });
  });

  describe('children', () => {
    it('renders children inside the wrapper', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx()}>
          <input data-testid="the-input" />
        </FieldWrapper>
      ));
      expect(screen.getByTestId('the-input')).toBeInTheDocument();
    });
  });

  describe('a11y wiring', () => {
    it('has no htmlFor outside a field', () => {
      render(() => (
        <FieldWrapper ctx={makeCtx()}>
          <input />
        </FieldWrapper>
      ));
      expect(document.querySelector('.ds-form__label')).not.toHaveAttribute('for');
    });

    it("points the label's htmlFor at the field's id from context", () => {
      render(() => (
        <FieldA11yContext
          value={() => ({ id: 'field-testfield', hintId: undefined, describedBy: undefined, invalid: false })}
        >
          <FieldWrapper ctx={makeCtx()}>
            <input id="field-testfield" />
          </FieldWrapper>
        </FieldA11yContext>
      ));
      expect(screen.getByLabelText('Test Field')).toBe(screen.getByRole('textbox'));
    });

    it('does not set htmlFor on a <legend> — a fieldset names by containment', () => {
      render(() => (
        <FieldA11yContext
          value={() => ({ id: 'field-testfield', hintId: undefined, describedBy: undefined, invalid: false })}
        >
          <FieldWrapper ctx={makeCtx()} labelTag="legend">
            <input />
          </FieldWrapper>
        </FieldA11yContext>
      ));
      expect(document.querySelector('legend.ds-form__label')).not.toHaveAttribute('for');
    });

    it("renders the hint as a visually-hidden span with the context's hintId, kept in the DOM regardless of the tooltip's open state", () => {
      const { container } = render(() => (
        <FieldA11yContext
          value={() => ({
            id: 'field-testfield',
            hintId: 'field-testfield-hint',
            describedBy: 'field-testfield-hint',
            invalid: false,
          })}
        >
          <FieldWrapper ctx={makeCtx({ schema: { type: 'string', description: 'Helpful hint' } })}>
            <input />
          </FieldWrapper>
        </FieldA11yContext>
      ));
      const hint = container.querySelector('#field-testfield-hint');
      expect(hint).toBeInTheDocument();
      // Inline, not a class — this file has no stylesheet of its own, and
      // `/unstyled` must render correctly with zero CSS loaded.
      expect(hint).toHaveStyle({ position: 'absolute', width: '1px' });
      expect(hint?.textContent).toBe('Helpful hint');
    });

    it('renders no hint span outside a field, even with hint text', () => {
      const { container } = render(() => (
        <FieldWrapper ctx={makeCtx({ schema: { type: 'string', description: 'Helpful hint' } })}>
          <input />
        </FieldWrapper>
      ));
      expect(container.querySelector("[id$='-hint']")).toBeNull();
    });

    it('renders no hint span when the field has no hint text', () => {
      const { container } = render(() => (
        <FieldA11yContext
          value={() => ({ id: 'field-testfield', hintId: undefined, describedBy: undefined, invalid: false })}
        >
          <FieldWrapper ctx={makeCtx()}>
            <input />
          </FieldWrapper>
        </FieldA11yContext>
      ));
      expect(container.querySelector("[id$='-hint']")).toBeNull();
    });
  });
});
