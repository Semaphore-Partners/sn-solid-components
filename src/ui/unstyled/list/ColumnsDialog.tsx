import { createEffect, createMemo, createSignal, createUniqueId, For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fetchAvailableColumns } from '@servicenow/ui-sdk';
import type { AvailableColumn } from '@servicenow/ui-sdk';
import { Button } from '../Button';
import { elementById } from '../controllable';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../Dialog';
import { Icon } from '../icons';
import * as paths from '../iconPaths';
import { Input } from '../Input';
import { useInstanceOptions } from '../NowInstanceProvider';
import { columnLabelText, reorderVisible, sameList } from './columns';
import type { NowListColumn } from './types';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

type Item = { field: string; label: string };

/** What a transfer uses to carry focus into the list it moved fields to. */
type ListboxHandle = {
  /** Take focus, with `fields` selected and the first of them the active option. */
  focusItems: (fields: string[]) => void;
};

type ListboxProps = {
  items: Item[];
  selected: ReadonlySet<string>;
  onSelectedChange: (next: ReadonlySet<string>) => void;
  /** Enter, or a double click, on an option. */
  onActivate: (field: string) => void;
  /** Left or Right pressed. Each list acts on the one that moves its fields out. */
  onArrowTransfer: (direction: 'left' | 'right') => void;
  emptyMessage: string;
  'aria-label': string;
  handle: (handle: ListboxHandle) => void;
};

/**
 * A listbox that selects as a native `<select multiple>` does: a click
 * selects one, Ctrl or Cmd click toggles one, Shift click or Shift with an
 * arrow selects a range. Up and Down move the active option while focus
 * stays on the list.
 */
function ColumnListbox(props: ListboxProps): JSX.Element {
  const baseId = createUniqueId();
  let box!: HTMLDivElement;
  const [anchor, setAnchor] = createSignal<string | null>(null);
  // Nothing until the list is used: an active first option would show its
  // ring while the search box has the keyboard.
  const [wanted, setWanted] = createSignal<string | null>(null);
  const [hasFocus, setHasFocus] = createSignal(false);
  // The active option stays a real one as search and transfers change the items.
  const focused = createMemo(() => {
    const field = wanted();
    if (!field) return null;
    return props.items.some((item) => item.field === field) ? field : (props.items[0]?.field ?? null);
  });
  const optionId = (field: string) => `${baseId}-${field}`;

  createEffect(focused, (field) => {
    if (field) elementById(box, optionId(field))?.scrollIntoView?.({ block: 'nearest' });
  });

  props.handle({
    focusItems(fields) {
      if (fields.length === 0) return;
      setWanted(fields[0]);
      setAnchor(fields[0]);
      // All of them: with only the first selected, moving several fields
      // straight back would move one.
      props.onSelectedChange(new Set(fields));
      box.focus();
    },
  });

  const indexOf = (field: string) => props.items.findIndex((item) => item.field === field);
  const selectOnly = (field: string) => {
    props.onSelectedChange(new Set([field]));
    setAnchor(field);
  };
  const toggle = (field: string) => {
    const next = new Set(props.selected);
    if (!next.delete(field)) next.add(field);
    props.onSelectedChange(next);
    setAnchor(field);
  };
  const selectRange = (field: string) => {
    // An anchor that search or a transfer has since removed is no place to
    // range from.
    const from = anchor() ? indexOf(anchor() as string) : -1;
    if (from === -1) return selectOnly(field);
    const to = indexOf(field);
    const [lo, hi] = from <= to ? [from, to] : [to, from];
    props.onSelectedChange(new Set(props.items.slice(lo, hi + 1).map((item) => item.field)));
  };

  const onOptionClick = (event: MouseEvent, field: string) => {
    box.focus();
    setWanted(field);
    if (event.shiftKey) selectRange(field);
    else if (event.metaKey || event.ctrlKey) toggle(field);
    else selectOnly(field);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const active = focused();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const at = active ? indexOf(active) : -1;
      const next = props.items[event.key === 'ArrowDown' ? Math.min(props.items.length - 1, at + 1) : Math.max(0, at - 1)];
      if (!next) return;
      setWanted(next.field);
      if (event.shiftKey) selectRange(next.field);
      else selectOnly(next.field);
    } else if (event.key === ' ') {
      event.preventDefault();
      if (active) toggle(active);
    } else if (event.key === 'Enter' && active) {
      props.onActivate(active);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      props.onArrowTransfer(event.key === 'ArrowRight' ? 'right' : 'left');
    }
  };

  return (
    <div
      ref={box}
      class="ds-list-columns__box"
      role="listbox"
      aria-multiselectable="true"
      aria-label={props['aria-label']}
      aria-activedescendant={focused() ? optionId(focused() as string) : undefined}
      tabindex={0}
      onKeyDown={onKeyDown}
      onFocus={() => setHasFocus(true)}
      onBlur={() => setHasFocus(false)}
    >
      <For each={props.items} keyed={(item) => item.field}>
        {(item) => (
          <div
            id={optionId(item().field)}
            role="option"
            aria-selected={props.selected.has(item().field) ? 'true' : 'false'}
            data-focused={hasFocus() && focused() === item().field ? 'true' : undefined}
            class="ds-list-columns__option"
            onClick={(event) => onOptionClick(event, item().field)}
            onDblClick={() => props.onActivate(item().field)}
          >
            {item().label}
          </div>
        )}
      </For>
      <Show when={props.items.length === 0}>
        <div class="ds-list-columns__status">{props.emptyMessage}</div>
      </Show>
    </div>
  );
}

export type EditColumnsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  table: string;
  /** The columns shown now, which the selection starts from. */
  currentColumns: NowListColumn[];
  /**
   * The chosen fields, in order. `realFields` is what the instance listed
   * for the table (`null` if it has not answered), to tell a field from a
   * column that only draws something, such as one of row buttons.
   */
  onSave: (
    fields: string[],
    metaByField: Map<string, AvailableColumn>,
    realFields: ReadonlySet<string> | null,
  ) => void | Promise<void>;
};

/**
 * "Edit columns": every field of the table beside the columns shown, with
 * buttons to move fields between the two and to reorder the chosen ones.
 */
export function EditColumnsDialog(props: EditColumnsDialogProps): JSX.Element {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent class="ds-list-columns">
        {/* The dialog's content is created each time it opens, so the picker starts afresh. */}
        <ColumnsPicker {...props} />
      </DialogContent>
    </Dialog>
  );
}

const prune = (picked: ReadonlySet<string>, present: ReadonlySet<string>): ReadonlySet<string> => {
  const next = new Set([...picked].filter((field) => present.has(field)));
  return next.size === picked.size ? picked : next;
};

function ColumnsPicker(props: EditColumnsDialogProps): JSX.Element {
  const instance = useInstanceOptions();
  let availableBox: ListboxHandle | undefined;
  let selectedBox: ListboxHandle | undefined;

  // The table's fields are optional to the rest of the dialog, which works
  // on the current columns until they arrive, so they are not read as
  // something to wait for.
  const [available, setAvailable] = createSignal<AvailableColumn[] | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  createEffect(
    () => ({ table: props.table, instance: instance() }),
    (request) => {
      let cancelled = false;
      setAvailable(null);
      setLoadError(null);
      fetchAvailableColumns(request).then(
        (columns) => {
          if (!cancelled) setAvailable(columns);
        },
        (error: unknown) => {
          if (!cancelled) setLoadError(messageOf(error));
        },
      );
      return () => {
        cancelled = true;
      };
    },
  );

  const currentFields = createMemo(() => props.currentColumns.map((column) => column.field), { equals: sameList });
  // Starts from the columns shown, and again if they change under the dialog.
  const [picked, setPicked] = createSignal<string[]>(() => currentFields());
  const [search, setSearch] = createSignal('');
  const [saving, setSaving] = createSignal(false);
  const [saveError, setSaveError] = createSignal<string | null>(null);

  // A column shown now may be one the instance does not list (the caller's
  // own). It keeps an entry, so it doesn't vanish from the picker.
  const metaByField = createMemo(() => {
    const map = new Map<string, AvailableColumn>();
    for (const column of available() ?? []) map.set(column.field, column);
    for (const column of props.currentColumns) {
      if (!map.has(column.field)) {
        map.set(column.field, { field: column.field, label: columnLabelText(column), isReference: false });
      }
    }
    return map;
  });
  const labelOf = (field: string) => metaByField().get(field)?.label ?? field;
  const realFields = createMemo(() => {
    const columns = available();
    return columns ? new Set(columns.map((column) => column.field)) : null;
  });

  const needle = () => search().trim().toLowerCase();
  const matches = (field: string) =>
    !needle() || labelOf(field).toLowerCase().includes(needle()) || field.toLowerCase().includes(needle());
  const availableItems = createMemo<Item[]>(() => {
    const chosen = new Set(picked());
    return Array.from(metaByField().keys())
      .filter((field) => !chosen.has(field) && matches(field))
      .map((field) => ({ field, label: labelOf(field) }));
  });
  const selectedItems = createMemo<Item[]>(() =>
    picked()
      .filter(matches)
      .map((field) => ({ field, label: labelOf(field) })),
  );

  // What is selected in each list never includes a field the search or a
  // transfer has hidden from it, so a transfer button is enabled exactly
  // when a click would move something.
  const availableFields = createMemo(() => new Set(availableItems().map((item) => item.field)));
  const selectedFields = createMemo(() => new Set(selectedItems().map((item) => item.field)));
  const [availablePicked, setAvailablePicked] = createSignal<ReadonlySet<string>>((previous) =>
    prune(previous ?? new Set<string>(), availableFields()),
  );
  const [selectedPicked, setSelectedPicked] = createSignal<ReadonlySet<string>>((previous) =>
    prune(previous ?? new Set<string>(), selectedFields()),
  );

  const add = (fields: string[]) => {
    if (fields.length === 0) return;
    setPicked((current) => [...current, ...fields]);
    setAvailablePicked(new Set<string>());
    // Focus follows the fields, so the keyboard can carry on from there.
    selectedBox?.focusItems(fields);
  };
  const remove = (fields: string[]) => {
    if (fields.length === 0) return;
    const leaving = new Set(fields);
    setPicked((current) => current.filter((field) => !leaving.has(field)));
    setSelectedPicked(new Set<string>());
    availableBox?.focusItems(fields);
  };
  const addPicked = () =>
    add(
      availableItems()
        .map((item) => item.field)
        .filter((field) => availablePicked().has(field)),
    );
  const removePicked = () => remove(picked().filter((field) => selectedPicked().has(field)));

  // Up and down go by the fields in view: a hidden field is not a
  // neighbour a visible one can usefully pass.
  const visibleSelected = () => selectedItems().map((item) => item.field);
  const canMove = (direction: 'up' | 'down') => {
    const fields = visibleSelected();
    const beside = direction === 'up' ? -1 : 1;
    return fields.some((field, i) => {
      const neighbour = fields[i + beside];
      return neighbour !== undefined && selectedPicked().has(field) && !selectedPicked().has(neighbour);
    });
  };
  const move = (direction: 'up' | 'down') =>
    setPicked((current) => reorderVisible(current, visibleSelected(), selectedPicked(), direction));

  const save = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await props.onSave(picked(), metaByField(), realFields());
    } catch (error) {
      setSaveError(messageOf(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogTitle>Edit columns</DialogTitle>
      <DialogDescription>Choose which fields show as columns, and in what order.</DialogDescription>
      <div class="ds-list-columns__search">
        <Input
          class={{ 'ds-list-columns__search-input--clearable': search() !== '' }}
          value={search()}
          onInput={(event) => setSearch(event.currentTarget.value)}
          placeholder="Find a column"
          aria-label="Find a column"
        />
        <Show when={search()}>
          <Button
            variant="bare"
            size="sm"
            iconOnly
            class="ds-list-columns__search-clear"
            aria-label="Clear search"
            // Keeps focus in the search box.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setSearch('')}
          >
            <Icon path={paths.cross} />
          </Button>
        </Show>
      </div>
      <div class="ds-list-columns__panels">
        <div class="ds-list-columns__panel">
          <span class="ds-list-columns__panel-label">Available</span>
          <Show
            when={!loadError()}
            fallback={
              <div class="ds-list-columns__status ds-list-columns__status--error">
                Couldn't load the field list: {loadError()}
              </div>
            }
          >
            <Show when={available()} fallback={<div class="ds-list-columns__status">Loading fields…</div>}>
              <ColumnListbox
                handle={(handle) => (availableBox = handle)}
                items={availableItems()}
                selected={availablePicked()}
                onSelectedChange={setAvailablePicked}
                onActivate={(field) => add([field])}
                onArrowTransfer={(direction) => {
                  if (direction === 'right') addPicked();
                }}
                emptyMessage="No matching columns."
                aria-label="Available columns"
              />
            </Show>
          </Show>
        </div>
        <div class="ds-list-columns__transfer">
          <Button
            iconOnly
            aria-label="Add to selected columns"
            disabled={availablePicked().size === 0}
            onClick={addPicked}
          >
            <Icon path={paths.chevronRight} />
          </Button>
          <Button
            iconOnly
            aria-label="Remove from selected columns"
            disabled={selectedPicked().size === 0}
            onClick={removePicked}
          >
            <Icon path={paths.chevronLeft} />
          </Button>
        </div>
        <div class="ds-list-columns__panel">
          <span class="ds-list-columns__panel-label">Selected</span>
          <ColumnListbox
            handle={(handle) => (selectedBox = handle)}
            items={selectedItems()}
            selected={selectedPicked()}
            onSelectedChange={setSelectedPicked}
            onActivate={(field) => remove([field])}
            onArrowTransfer={(direction) => {
              if (direction === 'left') removePicked();
            }}
            emptyMessage={needle() && picked().length > 0 ? 'No matching columns.' : 'No columns selected.'}
            aria-label="Selected columns"
          />
        </div>
        <div class="ds-list-columns__transfer">
          <Button iconOnly aria-label="Move up" disabled={!canMove('up')} onClick={() => move('up')}>
            <Icon path={paths.chevronUp} />
          </Button>
          <Button iconOnly aria-label="Move down" disabled={!canMove('down')} onClick={() => move('down')}>
            <Icon path={paths.chevronDown} />
          </Button>
        </div>
      </div>
      <Show when={saveError()}>
        <div class="ds-list-columns__status ds-list-columns__status--error">Couldn't save columns: {saveError()}</div>
      </Show>
      <DialogFooter>
        <Button variant="secondary" onClick={() => props.onOpenChange(false)}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving() || picked().length === 0}>
          {saving() ? 'Saving…' : 'Save'}
        </Button>
      </DialogFooter>
    </>
  );
}
