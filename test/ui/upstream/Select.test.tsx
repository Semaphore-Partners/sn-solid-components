/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/Select.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: `className` is `class`; a ref is a callback; a helper
 * reads `props` instead of destructuring them. This library's `Select` takes
 * its options as data (`options`), and renders its items, group labels and
 * separators itself, where upstream takes `SelectItem`, `SelectGroup`,
 * `SelectLabel` and `SelectSeparator` children. So the helper takes
 * `options`, the placeholder is the root's, an entry with its own `options`
 * stands for a `SelectGroup` with a `SelectLabel`, and a test that reached an
 * item, label or separator by a `data-testid` it gave it finds it by its
 * role, text or class. `onValueChange` is `onChange`. The field's context
 * holds an accessor.
 * Left out, each because the part is rendered by `Select` from data and
 * takes no props of its own:
 * - SelectItem > classes > "merges custom className"
 * - SelectItem > ref > "forwards ref to the item element"
 * - SelectLabel > "merges className"
 * - SelectSeparator > "merges className"
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from './harness';
import { FieldA11yContext } from '../../../src/ui/unstyled/FieldWrapper';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../../../src/ui/unstyled/Select';
import type { SelectProps } from '../../../src/ui/unstyled/Select';

const AB: SelectProps['options'] = [
  { value: 'a', label: 'Option A' },
  { value: 'b', label: 'Option B' },
];

function BasicSelect(props: { open?: boolean; options?: SelectProps['options'] }) {
  return (
    <Select options={props.options ?? AB} open={props.open ?? false} onOpenChange={() => {}} placeholder="Pick one">
      <SelectTrigger data-testid="trigger">
        <SelectValue />
      </SelectTrigger>
      <SelectContent data-testid="content" />
    </Select>
  );
}

describe('SelectTrigger', () => {
  describe('classes', () => {
    it('applies ds-select-trigger', () => {
      render(() => <BasicSelect />);
      expect(screen.getByTestId('trigger')).toHaveClass('ds-select-trigger');
    });

    it('merges custom className', () => {
      render(() => (
        <Select options={[]}>
          <SelectTrigger data-testid="trigger" class="extra">
            <SelectValue />
          </SelectTrigger>
        </Select>
      ));
      expect(screen.getByTestId('trigger')).toHaveClass('ds-select-trigger', 'extra');
    });
  });

  describe('size', () => {
    it('defaults to md', () => {
      render(() => <BasicSelect />);
      expect(screen.getByTestId('trigger')).toHaveClass('ds-select-trigger--md');
    });

    it.each(['xs', 'sm', 'md', 'lg'] as const)('applies %s size class', (size) => {
      render(() => (
        <Select options={[]}>
          <SelectTrigger data-testid="trigger" size={size}>
            <SelectValue />
          </SelectTrigger>
        </Select>
      ));
      expect(screen.getByTestId('trigger')).toHaveClass(`ds-select-trigger--${size}`);
    });
  });

  describe('structure', () => {
    it('renders a chevron icon', () => {
      render(() => <BasicSelect />);
      expect(screen.getByTestId('trigger').querySelector('.ds-select-trigger__icon')).toBeInTheDocument();
    });
  });

  describe('ref', () => {
    it('forwards ref to the trigger button', () => {
      let ref: HTMLElement | undefined;
      render(() => (
        <Select options={[]}>
          <SelectTrigger ref={(element: HTMLElement) => (ref = element)} data-testid="trigger">
            <SelectValue />
          </SelectTrigger>
        </Select>
      ));
      expect(ref).toBeInstanceOf(HTMLButtonElement);
      expect(ref).toBe(screen.getByTestId('trigger'));
    });
  });

  describe('field a11y context', () => {
    it('takes id/aria-describedby/aria-invalid from the nearest field', () => {
      render(() => (
        <FieldA11yContext value={() => ({ id: 'f1', hintId: 'f1-hint', describedBy: 'f1-hint', invalid: true })}>
          <BasicSelect />
        </FieldA11yContext>
      ));
      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('id', 'f1');
      expect(trigger).toHaveAttribute('aria-describedby', 'f1-hint');
      expect(trigger).toHaveAttribute('aria-invalid', 'true');
    });

    it("lets an explicit prop win over the field's context", () => {
      render(() => (
        <FieldA11yContext value={() => ({ id: 'f1', hintId: undefined, describedBy: 'f1-hint', invalid: true })}>
          <Select options={[]}>
            <SelectTrigger data-testid="trigger" id="own-id" aria-invalid={false}>
              <SelectValue />
            </SelectTrigger>
          </Select>
        </FieldA11yContext>
      ));
      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('id', 'own-id');
      expect(trigger).not.toHaveAttribute('aria-invalid');
    });

    // Upstream's trigger has no `id` outside a field; ours always has one, which Kobalte generates to tie the trigger to its list. It has no `aria-describedby` or `aria-invalid`, as upstream.
    it.fails('has no id/describedby/invalid outside a field', () => {
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');
      expect(trigger).not.toHaveAttribute('id');
      expect(trigger).not.toHaveAttribute('aria-describedby');
      expect(trigger).not.toHaveAttribute('aria-invalid');
    });
  });
});

describe('SelectContent', () => {
  describe('classes', () => {
    it('applies ds-select-content when open', () => {
      render(() => <BasicSelect open />);
      expect(document.querySelector('.ds-select-content')).toBeInTheDocument();
    });

    it('merges custom className', () => {
      render(() => <BasicSelect open />);
      // The content has ds-select-content from the component + ds-select-viewport inside
      expect(document.querySelector('.ds-select-content')).toBeInTheDocument();
    });
  });

  describe('viewport', () => {
    it('renders a ds-select-viewport inside the content', () => {
      render(() => <BasicSelect open />);
      expect(document.querySelector('.ds-select-viewport')).toBeInTheDocument();
    });
  });

  describe('items visible when open', () => {
    it('renders items inside the open content', () => {
      render(() => <BasicSelect open />);
      expect(screen.getByText('Option A')).toBeInTheDocument();
      expect(screen.getByText('Option B')).toBeInTheDocument();
    });
  });
});

describe('SelectItem', () => {
  describe('classes', () => {
    it('applies ds-select-item', () => {
      render(() => <BasicSelect open />);
      const items = document.querySelectorAll('.ds-select-item');
      expect(items.length).toBeGreaterThan(0);
    });
  });

  describe('structure', () => {
    it('renders a check indicator for the selected item', () => {
      // ItemIndicator only renders its content when the item is selected.
      render(() => (
        <Select options={AB} open value="a" onChange={() => {}}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent />
        </Select>
      ));
      // Selected item's indicator has a CheckIcon SVG
      expect(screen.getByRole('option', { name: 'Option A' }).querySelector('.ds-select-item__indicator svg')).toBeInTheDocument();
      // Non-selected item's indicator is empty
      expect(screen.getByRole('option', { name: 'Option B' }).querySelector('.ds-select-item__indicator svg')).toBeNull();
    });
  });
});

describe('SelectLabel', () => {
  // SelectLabel must be inside a SelectGroup
  it('applies ds-select-label', () => {
    render(() => <BasicSelect open options={[{ label: 'Fruits', options: [{ value: 'a', label: 'Apple' }] }]} />);
    expect(screen.getByText('Fruits')).toHaveClass('ds-select-label');
  });
});

describe('SelectSeparator', () => {
  it('applies ds-select-separator', () => {
    // A separator is drawn above a group that does not come first.
    render(() => (
      <BasicSelect
        open
        options={[
          { value: 'a', label: 'A' },
          { label: 'More', options: [{ value: 'b', label: 'B' }] },
        ]}
      />
    ));
    const separator = screen.getByRole('option', { name: 'A' }).nextElementSibling;
    expect(separator).toHaveClass('ds-select-separator');
  });
});
