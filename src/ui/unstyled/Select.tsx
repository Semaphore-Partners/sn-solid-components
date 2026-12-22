import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import * as KSelect from '@kobalte/core/select';
import type { PolymorphicProps } from '@kobalte/core/polymorphic';
import { useFieldA11y } from './fieldA11y';
import { Icon } from './icons';
import * as paths from './iconPaths';
import type { InputSize } from './Input';

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

/** Options under a heading. A rule is drawn above every group but one that comes first. */
export type SelectOptionGroup = {
  label: string;
  options: SelectOption[];
};

const isGroup = (entry: SelectOption | SelectOptionGroup): entry is SelectOptionGroup => 'options' in entry;

export type SelectProps = {
  /** What can be chosen, in order: options, and groups of them. */
  options: (SelectOption | SelectOptionGroup)[];
  /** The chosen option's `value`. */
  value?: string | null;
  defaultValue?: string;
  onChange?: (value: string | null) => void;
  /** Shown in the trigger while nothing is chosen. */
  placeholder?: JSX.Element;
  disabled?: boolean;
  required?: boolean;
  /** With `name`, the value submits with a form. */
  name?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A `SelectTrigger` and a `SelectContent`. */
  children?: JSX.Element;
};

/**
 * A picker of one option from a list. The options are data, not children:
 * give them as `options` and the list renders itself. An entry with its own
 * `options` is a group, drawn under its `label`; this is what ui-react's
 * `SelectGroup`, `SelectLabel` and `SelectSeparator` are for.
 */
export function Select(props: SelectProps): JSX.Element {
  const find = (value: string | null | undefined) =>
    value == null
      ? undefined
      : props.options.flatMap((entry) => (isGroup(entry) ? entry.options : entry)).find((option) => option.value === value);
  return (
    <KSelect.Root<SelectOption, SelectOptionGroup>
      options={props.options}
      optionGroupChildren="options"
      optionValue="value"
      optionTextValue="label"
      optionDisabled="disabled"
      // Choosing the chosen option again keeps it, as a select does. Its
      // owner can still clear it with `value={null}`.
      disallowEmptySelection
      // `null` is Kobalte's "nothing chosen"; `undefined` would mean "not controlled".
      value={props.value === undefined ? undefined : (find(props.value) ?? null)}
      defaultValue={find(props.defaultValue)}
      onChange={(option) => props.onChange?.(option?.value ?? null)}
      placeholder={props.placeholder}
      disabled={props.disabled}
      required={props.required}
      name={props.name}
      open={props.open}
      defaultOpen={props.defaultOpen}
      onOpenChange={props.onOpenChange}
      gutter={4}
      sameWidth={false}
      itemComponent={(item) => <SelectItem item={item.item}>{item.item.rawValue.label}</SelectItem>}
      sectionComponent={(group) => (
        <>
          <Show when={props.options[0] !== group.section.rawValue}>
            <li role="presentation" aria-hidden="true" class="ds-select-separator" />
          </Show>
          <KSelect.Section class="ds-select-label">{group.section.rawValue.label}</KSelect.Section>
        </>
      )}
    >
      {/* The native select is there to post with a form and to hold a
          required one back. A select with neither has no use for it, nor
          for the tab stop it brings. */}
      <Show when={props.name || props.required}>
        <KSelect.HiddenSelect />
      </Show>
      {props.children}
    </KSelect.Root>
  );
}

export type SelectTriggerProps = PolymorphicProps<
  'button',
  KSelect.SelectTriggerProps<'button'> & {
    /** Height and text size, as `Input`'s. Default `"md"`. */
    size?: InputSize;
  }
>;

/** The button that shows the choice and opens the list. Put a `SelectValue` in it. */
export function SelectTrigger(props: SelectTriggerProps): JSX.Element {
  const field = useFieldA11y();
  const select = KSelect.useSelectContext();
  const rest = omit(props, 'class', 'size', 'children', 'id', 'aria-describedby', 'aria-invalid', 'aria-labelledby');
  const invalid = () => props['aria-invalid'] ?? (field()?.invalid ? 'true' : undefined);
  return (
    <KSelect.Trigger
      // A select-only combobox, as Radix's is: a plain button may not say it is required.
      role="combobox"
      {...rest}
      id={props.id ?? field()?.id}
      // Kobalte names the trigger by its value, which shuts out a `<label for>`.
      // Given the label's id it names it "label value", as a native select reads.
      aria-labelledby={props['aria-labelledby'] ?? field()?.labelId}
      aria-describedby={props['aria-describedby'] ?? field()?.describedBy}
      aria-invalid={invalid()}
      class={['ds-select-trigger', `ds-select-trigger--${props.size ?? 'md'}`, props.class]}
      data-placeholder={select.selectedOptions().length === 0 ? '' : undefined}
    >
      {props.children}
      <KSelect.Icon class="ds-select-trigger__icon">
        <Icon path={paths.chevronDown} />
      </KSelect.Icon>
    </KSelect.Trigger>
  );
}

/** The chosen option's label, or the placeholder. */
export function SelectValue(props: { class?: JSX.HTMLAttributes<HTMLSpanElement>['class'] }): JSX.Element {
  return (
    <KSelect.Value<SelectOption> class={props.class}>
      {(state) => state.selectedOption()?.label}
    </KSelect.Value>
  );
}

export type SelectContentProps = PolymorphicProps<'div', KSelect.SelectContentProps<'div'>>;

const contentStyle = {
  '--radix-select-trigger-width': 'var(--kb-popper-anchor-width)',
  '--radix-select-content-available-width': 'var(--kb-popper-content-available-width)',
  '--radix-select-content-available-height': 'var(--kb-popper-content-available-height)',
};

/** The list. It renders the root's `options`. */
export function SelectContent(props: SelectContentProps): JSX.Element {
  const mount = usePortalMount();
  return (
    <KSelect.Portal mount={mount()}>
      <KSelect.Content
        {...omit(props, 'class', 'style', 'children')}
        class={['ds-select-content', props.class]}
        style={contentStyle}
      >
        {/* Focus shows on the highlighted option, so the list itself has no ring. */}
        <KSelect.Listbox class="ds-select-viewport" data-radix-select-viewport="" style={{ outline: 'none' }} />
      </KSelect.Content>
    </KSelect.Portal>
  );
}

export type SelectItemProps = PolymorphicProps<'li', KSelect.SelectItemProps<'li'>>;

/** One option's row. `Select` renders these itself. */
export function SelectItem(props: SelectItemProps): JSX.Element {
  return (
    <KSelect.Item {...omit(props, 'class', 'children')} class={['ds-select-item', props.class]}>
      <KSelect.ItemIndicator class="ds-select-item__indicator">
        <Icon path={paths.check} size={12} />
      </KSelect.ItemIndicator>
      {/* A span: the stylesheet's rule that cuts a long label short looks for one. */}
      <KSelect.ItemLabel as="span">{props.children}</KSelect.ItemLabel>
    </KSelect.Item>
  );
}
