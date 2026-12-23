import { createEffect, createMemo, createSignal, For, Match, Show, Switch } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  fetchListFilterChoiceOptionsBatch,
  getDefaultListFilterOperatorForType,
  getListFilterOperator,
  getListFilterOperatorsForType,
} from '@servicenow/ui-sdk';
import { isListFilterActive } from '@servicenow/ui-sdk';
import type { ChoiceDataOption, ListFilter, ListFilterOperator } from '@servicenow/ui-sdk';
import { Checkbox } from '../Checkbox';
import { focusedIn } from '../controllable';
import { Icon } from '../icons';
import * as paths from '../iconPaths';
import { useInstanceOptions } from '../NowInstanceProvider';
import { Popover, PopoverContent, PopoverTrigger } from '../Popover';
import { Select, SelectContent, SelectTrigger, SelectValue } from '../Select';
import type { SelectOption } from '../Select';
import { ListActionButton, RemoveButtonSlot } from './ActionButton';
import { sameList } from './columns';
import type { TypedFilterCommit } from './types';

const isUnary = (operator: ListFilterOperator) => getListFilterOperator(operator)?.unary === true;

/** Enter, except the Enter that confirms an input method's composition. */
const isSubmitKey = (event: KeyboardEvent) => event.key === 'Enter' && !event.isComposing;

/**
 * The control a filter's value needs in place of the text box. A date
 * operator takes dates whatever the column's type; otherwise the type decides.
 */
type ValueKind = 'date' | 'boolean' | null;

function valueKind(operator: ListFilterOperator, internalType: string | undefined): ValueKind {
  const definition = getListFilterOperator(operator);
  if (!definition) return null;
  if (definition.date) return 'date';
  return internalType === 'boolean' ? 'boolean' : null;
}

/** The value to keep when the operator changes to another that uses the same control. `between` holds "from,to". */
function carryValue(kind: ValueKind, value: string, operator: ListFilterOperator): string {
  if (kind !== 'date') return value;
  const [from = '', to = ''] = value.split(',');
  return operator === 'between' ? `${from},${to}` : from;
}

/* ─── choice options ─── */

/**
 * The choices of every choice column at once (table mode), so each can
 * filter by a checklist of the values the field really stores. It matters
 * where the stored value is not the label: incident's `priority` stores `1`
 * and shows "1 - Critical", and the label typed into a text filter matches
 * nothing.
 *
 * The answer is `{}` until it arrives and where there is no table. A field
 * that is missing or `null` has no choice list, and filters by text. It is
 * asked for afresh by each list, not cached: choices change over a session.
 */
export function createChoiceFilterOptions(
  table: () => string | undefined,
  fields: () => string[],
): () => Record<string, ChoiceDataOption[] | null> {
  const instance = useInstanceOptions();
  const [byField, setByField] = createSignal<Record<string, ChoiceDataOption[] | null>>({});
  const wanted = createMemo(fields, { equals: sameList });

  createEffect(
    () => ({ table: table(), fields: wanted(), instance: instance() }),
    (request) => {
      setByField((current) => (Object.keys(current).length ? {} : current));
      const requestTable = request.table;
      if (!requestTable || request.fields.length === 0) return;
      let cancelled = false;
      fetchListFilterChoiceOptionsBatch({ table: requestTable, fields: request.fields, instance: request.instance })
        .catch(() => ({}) as Record<string, ChoiceDataOption[]>)
        .then((answer) => {
          if (cancelled) return;
          const next: Record<string, ChoiceDataOption[] | null> = {};
          for (const field of request.fields) {
            // "-- None --" stands for a blank value, which "is empty" and
            // "is not empty" already cover.
            const real = (answer[field] ?? []).filter((choice) => choice.value !== '');
            next[field] = real.length > 0 ? real : null;
          }
          setByField(next);
        });
      return () => {
        cancelled = true;
      };
    },
  );
  return byField;
}

/* ─── value controls ─── */

type ValueProps = {
  /** The column's label, for the control's accessible name. */
  label: string;
  operator: ListFilterOperator;
  /** The value, in the operator's format. */
  value: string;
  /** Apply a pick at once. */
  onCommit: (value: string) => void;
  /** Take typed text, which applies as the list's mode says. */
  onType: (value: string) => void;
  /** Apply the typed text. */
  onSubmit: () => void;
};

/**
 * A choice column's value: a checklist. People filter a fixed set of values
 * by picking the ones they want, not by comparing with one, so there is no
 * operator and the filter is always "is one of the checked".
 */
function ChoiceChecklist(props: {
  label: string;
  options: ChoiceDataOption[];
  selected: string[];
  onChange: (values: string[]) => void;
}): JSX.Element {
  const toggle = (value: string) =>
    props.onChange(
      props.selected.includes(value) ? props.selected.filter((v) => v !== value) : [...props.selected, value],
    );
  const summary = () => {
    const selected = props.selected;
    if (selected.length === 0) return 'Value';
    if (selected.length > 1) return `${selected.length} selected`;
    return props.options.find((option) => option.value === selected[0])?.label ?? selected[0];
  };
  return (
    <Popover placement="bottom-start">
      <PopoverTrigger
        class="ds-select-trigger ds-list__filter-select"
        aria-label={`Filter value for ${props.label}`}
        data-placeholder={props.selected.length === 0 ? '' : undefined}
      >
        <span class="ds-list__filter-select-summary">{summary()}</span>
        <Icon path={paths.chevronDown} class="ds-select-trigger__icon" />
      </PopoverTrigger>
      <PopoverContent class="ds-list__filter-multiselect" hideArrow>
        <div class="ds-list__filter-multiselect-actions">
          <button type="button" onClick={() => props.onChange(props.options.map((option) => option.value))}>
            Select all
          </button>
          <button type="button" onClick={() => props.onChange([])}>
            Select none
          </button>
        </div>
        <div class="ds-list__filter-multiselect-options">
          <For each={props.options}>
            {(choice) => (
              <Checkbox
                label={choice.label}
                checked={props.selected.includes(choice.value)}
                onChange={() => toggle(choice.value)}
              />
            )}
          </For>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const BOOLEAN_OPTIONS: SelectOption[] = [
  { value: 'true', label: 'true' },
  { value: 'false', label: 'false' },
];

function BooleanValue(props: ValueProps): JSX.Element {
  return (
    <Select
      options={BOOLEAN_OPTIONS}
      value={props.value || null}
      onChange={(value) => {
        if (value != null && value !== props.value) props.onCommit(value);
      }}
      placeholder="Value"
    >
      <SelectTrigger class="ds-list__filter-select" aria-label={`Filter value for ${props.label}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}

/** One date, or for `between` two. */
function DateValue(props: ValueProps): JSX.Element {
  const range = () => props.operator === 'between';
  const from = () => props.value.split(',')[0] ?? '';
  const to = () => props.value.split(',')[1] ?? '';
  // A pick from the browser's date picker fires `input` with no key before
  // it, and applies at once; typing fires a key first, and waits.
  let typing = false;
  const change = (next: string) => {
    if (typing) props.onType(next);
    else props.onCommit(next);
    typing = false;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isSubmitKey(event)) {
      typing = true;
      return;
    }
    event.preventDefault();
    props.onSubmit();
  };
  const stopTyping = () => {
    typing = false;
  };
  const submitOnLeave = (event: FocusEvent & { currentTarget: HTMLInputElement }) => {
    typing = false;
    const next = event.relatedTarget;
    const staysInRange = next instanceof Node && event.currentTarget.parentElement?.contains(next);
    if (!staysInRange) props.onSubmit();
  };
  return (
    <div class="ds-list__filter-dates">
      <input
        type="date"
        class="ds-list__filter-input"
        value={from()}
        aria-label={range() ? `Filter from date for ${props.label}` : `Filter date for ${props.label}`}
        onInput={(event) => change(range() ? `${event.currentTarget.value},${to()}` : event.currentTarget.value)}
        onKeyDown={onKeyDown}
        onPointerDown={stopTyping}
        onBlur={submitOnLeave}
      />
      <Show when={range()}>
        <input
          type="date"
          class="ds-list__filter-input"
          value={to()}
          aria-label={`Filter to date for ${props.label}`}
          onInput={(event) => change(`${from()},${event.currentTarget.value}`)}
          onKeyDown={onKeyDown}
          onPointerDown={stopTyping}
          onBlur={submitOnLeave}
        />
      </Show>
    </div>
  );
}

function TextValue(props: ValueProps): JSX.Element {
  return (
    <input
      type="text"
      class="ds-list__filter-input"
      placeholder="Value"
      value={props.value}
      aria-label={`Filter value for ${props.label}`}
      onInput={(event) => props.onType(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (!isSubmitKey(event)) return;
        event.preventDefault();
        props.onSubmit();
      }}
    />
  );
}

/* ─── one column's filter ─── */

export type ColumnFilterProps = {
  /** The column's label, for accessible names. */
  label: string;
  filter: ListFilter | undefined;
  typedCommit?: TypedFilterCommit;
  /** The new filter, or `null` to clear it. */
  onChange: (filter: ListFilter | null) => void;
  /** The column's choices, or `null` for a column that filters by text. */
  choiceOptions: ChoiceDataOption[] | null;
  /** The column's storage type, which picks the operators and the value's control. */
  internalType?: string;
  /** The field a value is matched against on the instance, for a reference. */
  queryField?: string;
  /** Changes when every filter is cleared, to drop text typed but not applied. */
  resetKey: number;
};

/**
 * One column's cell in the filter row: an operator and a value, and a clear
 * button once there is something to clear. "Is empty" and "is not empty"
 * take no value.
 *
 * The text box holds a draft. Where filtering is local (`typedCommit`
 * `"change"`) each edit applies. Where each filter is a request to the
 * instance (`"enter"`) the draft applies on Enter, as the platform's column
 * search does; a date picked from the browser's picker applies at once, and
 * a typed date when focus leaves it. A change of operator and a clear apply
 * at once in both.
 */
export function ColumnFilter(props: ColumnFilterProps): JSX.Element {
  // A choice column filters by its checklist, unless a filter it cannot
  // show is applied (a cell's "Filter out"): that one shows as it is, with
  // its operator, until it is cleared.
  // Once shown so it stays so while its value is emptied to type another:
  // the box is not swapped away mid-edit. One with no value that was never
  // shown (set before the choices arrived) gives way to the checklist.
  const held = createMemo<boolean>((was) => {
    const filter = props.filter;
    if (props.choiceOptions == null || !filter || filter.operator === 'in') return false;
    return was === true || isListFilterActive(filter);
  });
  const isChoice = () => props.choiceOptions != null && !held();
  const operator = createMemo<ListFilterOperator>(() =>
    isChoice() ? 'in' : (props.filter?.operator ?? getDefaultListFilterOperatorForType(props.internalType)),
  );
  // The type's menu, with the applied operator at its end when the menu
  // lacks it, as on the platform. The same options keep the same array: the
  // select reads a new array as a new selection.
  const operatorOptions = createMemo<SelectOption[]>(
    () => {
      const menu = getListFilterOperatorsForType(props.internalType);
      const applied = getListFilterOperator(operator());
      const all = !applied || menu.some((item) => item.value === applied.value) ? menu : [...menu, applied];
      return all.map((item) => ({ value: item.value, label: item.label }));
    },
    {
      equals: (a, b) =>
        sameList(
          a.map((option) => option.value),
          b.map((option) => option.value),
        ),
    },
  );
  // The default operator of some types takes no value. Until one is chosen
  // it is offered, not applied.
  const awaitsOperator = () => !isChoice() && props.filter === undefined && isUnary(operator());
  const unary = () => !isChoice() && !awaitsOperator() && isUnary(operator());
  const kind = (): ValueKind => (unary() ? null : valueKind(operator(), props.internalType));

  // This column's filter alone: another column's change is not a reason to
  // drop what is typed here.
  const committed = createMemo(() => props.filter);
  const committedValue = () => committed()?.value ?? '';
  const [draft, setDraft] = createSignal(() => {
    void props.resetKey;
    return committedValue();
  });

  const hasValue = (value: string) => (operator() === 'between' ? value.replaceAll(',', '') : value).trim() !== '';
  const active = () => unary() || hasValue(draft()) || hasValue(committedValue());

  const usesQueryField = (next: ListFilterOperator) => props.queryField !== undefined && !isChoice() && !isUnary(next);
  const toFilter = (next: ListFilterOperator, value: string): ListFilter =>
    usesQueryField(next) ? { operator: next, value, queryField: props.queryField } : { operator: next, value };

  const typeValue = (next: string) => {
    setDraft(next);
    if ((props.typedCommit ?? 'change') === 'change') props.onChange(toFilter(operator(), next));
  };
  const submitDraft = () => {
    if (draft() !== committedValue()) props.onChange(toFilter(operator(), draft()));
  };
  const commitNow = (next: string) => {
    setDraft(next);
    props.onChange(toFilter(operator(), next));
  };
  const changeOperator = (next: ListFilterOperator) => {
    const nextKind = isUnary(next) ? undefined : valueKind(next, props.internalType);
    // A value applied by a cell's "Show matching" is a stored reference, not
    // the text a display-field filter matches.
    const draftIsRawReference =
      props.filter?.queryField === undefined && committedValue() !== '' && draft() === committedValue();
    const dropsValue =
      nextKind === undefined || nextKind !== kind() || (usesQueryField(next) && draftIsRawReference);
    const nextValue = dropsValue ? '' : carryValue(nextKind, draft(), next);
    setDraft(nextValue);
    props.onChange(toFilter(next, nextValue));
  };
  let root!: HTMLDivElement;
  const remove = () => {
    setDraft('');
    props.onChange(null);
    // The clear button goes with the filter. Focus moves to the filter's
    // first control, not to the top of the page.
    queueMicrotask(() => {
      if (root.contains(focusedIn(root))) return;
      root.querySelector<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])')?.focus();
    });
  };

  const control = () => {
    if (isChoice()) return 'choice';
    if (isUnary(operator())) return 'unary';
    return valueKind(operator(), props.internalType) ?? 'text';
  };
  const valueProps = {
    get label() {
      return props.label;
    },
    get operator() {
      return operator();
    },
    get value() {
      return draft();
    },
    onCommit: commitNow,
    onType: typeValue,
    onSubmit: submitDraft,
  };

  return (
    <div ref={root} class="ds-list__filter">
      <Show when={!isChoice()}>
        <div class="ds-list__filter-op">
          <span class="ds-list__filter-op-label">Operator</span>
          <Select
            options={operatorOptions()}
            value={awaitsOperator() ? null : operator()}
            onChange={(value) => {
              if (value == null) return;
              if (!awaitsOperator() && value === operator()) return;
              changeOperator(value as ListFilterOperator);
            }}
            placeholder="Choose operator"
          >
            <SelectTrigger class="ds-list__filter-op-trigger" aria-label={`Filter operator for ${props.label}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent class="ds-list__filter-op-content" />
          </Select>
        </div>
      </Show>
      <div class="ds-list__filter-control">
        <Switch>
          <Match when={control() === 'choice'}>
            <ChoiceChecklist
              label={props.label}
              options={props.choiceOptions ?? []}
              selected={draft() ? draft().split(',').filter(Boolean) : []}
              onChange={(values) => commitNow(values.join(','))}
            />
          </Match>
          <Match when={control() === 'unary'}>
            <span class="ds-list__filter-unary" aria-hidden="true" />
          </Match>
          <Match when={control() === 'date'}>
            <DateValue {...valueProps} />
          </Match>
          <Match when={control() === 'boolean'}>
            <BooleanValue {...valueProps} />
          </Match>
          <Match when={control() === 'text'}>
            <TextValue {...valueProps} />
          </Match>
        </Switch>
        {/* Also for a choice column held away from its checklist: clearing is the way back. */}
        <Show when={active() || (props.choiceOptions != null && !isChoice())} fallback={<RemoveButtonSlot />}>
          <ListActionButton
            label={`Clear ${props.label} filter`}
            icon={<Icon path={paths.trash} />}
            class="ds-list__filter-remove"
            onClick={remove}
          />
        </Show>
      </div>
    </div>
  );
}
