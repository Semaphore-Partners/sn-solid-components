import { createEffect, createMemo, createSignal, createUniqueId, For, Match, Show, Switch, untrack } from 'solid-js';
import { Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { usePortalMount } from './PortalMountProvider';
import { elementById, eventTarget } from './controllable';
import { Popper } from '@kobalte/core/popper';
import { useFieldA11y } from './fieldA11y';
import { Icon } from './icons';
import * as paths from './iconPaths';
import type { InputSize } from './Input';

export type TypeaheadOption = {
  value: string;
  label: string;
};

export type TypeaheadProps<T extends TypeaheadOption = TypeaheadOption> = {
  /** The chosen option's label, shown while the user isn't typing. */
  valueLabel?: string;
  /** The chosen option's `value`; its row gets the check. */
  selectedValue?: string;
  /** The matches for the current search. The caller does the searching. */
  options: T[];
  /** The user typed; `query` is the whole text. Debounce it yourself if the search is remote. */
  onSearch: (query: string) => void;
  onSelect: (option: T) => void;
  /** Given, the input gets a clear button. */
  onClear?: () => void;
  loading?: boolean;
  error?: string | null;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** Shown before anything is typed. */
  promptMessage?: JSX.Element;
  /** Shown when a search finds nothing. */
  emptyMessage?: JSX.Element;
  /** How to draw an option's row. Default: its label. */
  children?: (option: T) => JSX.Element;
  /** Rows shown before the list scrolls. Default 10. */
  maxVisibleOptions?: number;
  id?: string;
  name?: string;
  size?: InputSize;
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  'aria-label'?: string;
  'aria-describedby'?: string;
};

/**
 * A search box with a list of matches under it: the reference-field picker.
 * It holds no data of its own. Give it `options` for what was typed, and the
 * choice's label as `valueLabel`.
 */
export function Typeahead<T extends TypeaheadOption = TypeaheadOption>(props: TypeaheadProps<T>): JSX.Element {
  const mount = usePortalMount();
  const field = useFieldA11y();
  const [open, setOpen] = createSignal(false);
  // Dirty: the user has typed since the input took focus, so it shows their text.
  const [dirty, setDirty] = createSignal(false);
  const [search, setSearch] = createSignal('');
  const [activeValue, setActiveValue] = createSignal<string | null>(null);
  const [root, setRoot] = createSignal<HTMLElement>();
  const [control, setControl] = createSignal<HTMLElement>();
  const [panel, setPanel] = createSignal<HTMLElement>();

  const uid = createUniqueId();
  const baseId = () => props.id ?? field()?.id ?? `ds-typeahead-${uid}`;
  const listId = () => `${baseId()}-list`;
  const optionId = (index: number) => `${baseId()}-opt-${index}`;
  const active = createMemo(() => props.options.findIndex((option) => option.value === activeValue()));
  const inputValue = () => (dirty() ? search() : (props.valueLabel ?? ''));
  const showClear = () =>
    !!props.onClear && !props.disabled && (dirty() ? search() !== '' : (props.valueLabel ?? '') !== '');

  const close = () => {
    setOpen(false);
    setActiveValue(null);
  };
  const runSearch = (next: string) => {
    setDirty(true);
    setSearch(next);
    setOpen(true);
    props.onSearch(next);
  };
  const choose = (option: T) => {
    props.onSelect(option);
    close();
    setDirty(false);
    setSearch('');
  };
  const clear = () => {
    props.onClear?.();
    setDirty(false);
    setSearch('');
    props.onSearch('');
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const options = props.options;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveValue(options[Math.min(active() + 1, options.length - 1)]?.value ?? null);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveValue(options[Math.max(active() - 1, 0)]?.value ?? null);
    } else if (event.key === 'Enter') {
      const option = open() ? options[active()] : undefined;
      if (!option) return;
      event.preventDefault();
      choose(option);
    } else if (event.key === 'Escape' && open()) {
      event.preventDefault();
      close();
    }
  };

  createEffect(open, (isOpen) => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = eventTarget(event);
      if (!root()?.contains(target) && !panel()?.contains(target)) close();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  });
  createEffect(active, (index) => {
    if (index >= 0) elementById(untrack(panel), untrack(() => optionId(index)))?.scrollIntoView?.({ block: 'nearest' });
  });

  return (
    <div
      class={['ds-typeahead', props.class]}
      ref={setRoot}
      onFocusOut={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(next) && !panel()?.contains(next)) close();
      }}
    >
      <div class="ds-typeahead__control" ref={setControl}>
        <Icon path={paths.magnifyingGlass} class="ds-typeahead__search-icon" />
        <input
          id={baseId()}
          name={props.name}
          type="text"
          class={[
            'ds-input',
            `ds-input--${props.size ?? 'md'}`,
            'ds-typeahead__input',
            { 'ds-typeahead__input--clearable': showClear() },
          ]}
          role="combobox"
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls={listId()}
          aria-autocomplete="list"
          aria-activedescendant={open() && active() >= 0 ? optionId(active()) : undefined}
          aria-label={props['aria-label']}
          aria-describedby={props['aria-describedby'] ?? field()?.describedBy}
          aria-required={props.required ? 'true' : undefined}
          aria-invalid={(props.invalid ?? field()?.invalid) ? 'true' : undefined}
          autocomplete="off"
          disabled={props.disabled}
          placeholder={props.placeholder ?? 'Search\u2026'}
          value={inputValue()}
          onInput={(event) => runSearch(event.currentTarget.value)}
          onFocus={(event) => {
            setOpen(true);
            setDirty(false);
            event.currentTarget.select();
          }}
          onKeyDown={onKeyDown}
        />
        <Show when={showClear()}>
          <button
            type="button"
            class="ds-typeahead__clear"
            aria-label="Clear"
            onMouseDown={(event) => event.preventDefault()}
            onClick={clear}
          >
            <Icon path={paths.cross} />
          </button>
        </Show>
      </div>
      <Show when={open()}>
        <Popper anchorRef={control} contentRef={panel} placement="bottom-start" gutter={0} sameWidth>
          <Portal mount={mount()}>
            <Popper.Positioner>
              {/* Marked as a top layer: inside a modal dialog the panel is
                  otherwise outside content, hidden from a screen reader and
                  closed to the pointer, and a press on an option would
                  dismiss the dialog. */}
              <div
                class="ds-select-content ds-typeahead__panel"
                ref={setPanel}
                data-kb-top-layer=""
                style={{ width: '100%', 'pointer-events': 'auto' }}
              >
                <div
                  id={listId()}
                  role="listbox"
                  class="ds-select-viewport ds-typeahead__list"
                  style={{
                    'max-height': `min(calc(var(--ds-select-item-height) * ${props.maxVisibleOptions ?? 10}), calc(var(--kb-popper-content-available-height) - 2px))`,
                  }}
                >
                  <Switch
                    fallback={
                      <div class="ds-typeahead__status">
                        {search().trim() === ''
                          ? (props.promptMessage ?? 'Type to search\u2026')
                          : (props.emptyMessage ?? 'No matches')}
                      </div>
                    }
                  >
                    <Match when={props.loading}>
                      <div class="ds-typeahead__status">Searching…</div>
                    </Match>
                    <Match when={props.error}>
                      <div class="ds-typeahead__status ds-typeahead__status--error">{props.error}</div>
                    </Match>
                    <Match when={props.options.length > 0}>
                      <For each={props.options}>
                        {(option, index) => (
                          <div
                            id={optionId(index())}
                            role="option"
                            aria-selected={index() === active() ? 'true' : 'false'}
                            class="ds-select-item ds-typeahead__option"
                            data-highlighted={index() === active() ? '' : undefined}
                            // The input keeps focus, so choosing by mouse doesn't close the list first.
                            onMouseDown={(event) => {
                              event.preventDefault();
                              choose(option);
                            }}
                            onMouseEnter={() => setActiveValue(option.value)}
                          >
                            <span class="ds-select-item__indicator">
                              <Show when={option.value === props.selectedValue}>
                                <Icon path={paths.check} size={12} />
                              </Show>
                            </span>
                            {props.children ? props.children(option) : option.label}
                          </div>
                        )}
                      </For>
                    </Match>
                  </Switch>
                </div>
              </div>
            </Popper.Positioner>
          </Portal>
        </Popper>
      </Show>
    </div>
  );
}
