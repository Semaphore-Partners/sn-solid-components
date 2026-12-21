import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createSignal, flush, For } from 'solid-js';
import { render } from '@solidjs/web';

const sdk = vi.hoisted(() => ({
  loadGlideForm: vi.fn(),
  saveRecord: vi.fn(),
  deleteRecord: vi.fn(),
  fetchFormActions: vi.fn(),
  executeFormAction: vi.fn(),
  runDataLookup: vi.fn(),
  fetchChoiceData: vi.fn(),
  lookupReferences: vi.fn(),
}));
vi.mock('@servicenow/ui-sdk', async (original) => ({ ...(await original<object>()), ...sdk }));

import { NowField } from '../../src/ui/unstyled/NowField';
import {
  FormMessages,
  NowForm,
  NowFormActions,
  NowFormProvider,
  useFormDirty,
} from '../../src/ui/unstyled/NowForm';
import type { NowFormSubmitEvent } from '../../src/ui/unstyled/NowForm';
import { FieldWrapper } from '../../src/ui/unstyled/FieldWrapper';
import { fieldValuesEqual } from '../../src/ui/unstyled/form/equality';
import { EMPTY_STATE, partition, publish, resolvePlacement } from '../../src/ui/unstyled/form/messages';

let dispose: (() => void) | undefined;
let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;
function mount(view: () => unknown): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
  flush();
  return host;
}
const settle = async (rounds = 4) => {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};
const reported = () => [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]));

beforeEach(() => {
  for (const mock of Object.values(sdk)) mock.mockReset();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
  // Nothing in a test may trip a Solid development warning, or one of ours.
  const said = reported();
  warn.mockRestore();
  error.mockRestore();
  expect(said).toEqual([]);
});

const control = (host: ParentNode, field: string) =>
  host.querySelector(`[data-field="${field}"] input, [data-field="${field}"] textarea`) as HTMLInputElement;
const type = (input: HTMLInputElement, value: string) => {
  input.value = value;
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
  flush();
};
const submit = async (host: ParentNode) => {
  host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await settle();
};
const action = (host: ParentNode, name: string) =>
  host.querySelector(`[data-action="${name}"]`) as HTMLButtonElement | null;
const fieldOrder = (host: ParentNode) =>
  [...host.querySelectorAll('[data-field]')].map((element) => element.getAttribute('data-field'));

const schema = {
  type: 'object' as const,
  required: ['title'],
  properties: {
    title: { type: 'string' as const, title: 'Title' },
    notes: { type: 'string' as const, title: 'Notes', 'x-snc-internal-type': 'journal_input' },
    done: { type: 'boolean' as const, title: 'Done' },
    count: { type: 'integer' as const, title: 'Count' },
  },
};

describe('NowForm, from a schema', () => {
  it('draws a field for each property, labelled, with the required one marked', () => {
    const host = mount(() => <NowForm schema={schema} defaultData={{ title: 'First', done: true, count: 3 }} />);
    expect(fieldOrder(host)).toEqual(['title', 'notes', 'done', 'count']);
    const title = control(host, 'title');
    expect(title.value).toBe('First');
    expect(host.querySelector('[data-field="title"] label')!.textContent).toBe('Title *');
    expect(host.querySelector(`label[for="${title.id}"]`)).not.toBeNull();
    expect(control(host, 'count').type).toBe('number');
    expect(control(host, 'count').value).toBe('3');
    expect(host.querySelector('[data-field="done"] [role="checkbox"]')!.getAttribute('aria-checked')).toBe('true');
    // With nothing to submit to, there is no Save.
    expect(action(host, 'save')).toBeNull();
  });

  it('keeps its own values, reports each edit, and knows which fields are unsaved', () => {
    const onChange = vi.fn();
    let dirty!: ReturnType<typeof useFormDirty>;
    const Probe = () => {
      dirty = useFormDirty();
      return null;
    };
    const host = mount(() => (
      <NowFormProvider>
        <Probe />
        <NowForm schema={schema} defaultData={{ title: 'First' }} onChange={onChange} />
      </NowFormProvider>
    ));
    flush();
    expect(dirty()!.isDirty).toBe(false);
    type(control(host, 'title'), 'Second');
    expect(onChange).toHaveBeenCalledWith({ title: 'Second' }, { field: 'title', value: 'Second' });
    expect(control(host, 'title').value).toBe('Second');
    expect(dirty()!.dirtyFields).toEqual(['title']);
    type(control(host, 'title'), 'First');
    expect(dirty()!.isDirty).toBe(false);
  });

  it('follows values held by the caller, and ignores edits when there is no onChange', () => {
    const [data, setData] = createSignal<Record<string, unknown>>({ title: 'Held' });
    const host = mount(() => <NowForm schema={schema} data={data()} />);
    type(control(host, 'title'), 'Typed');
    flush();
    setData({ title: 'Replaced' });
    flush();
    expect(control(host, 'title').value).toBe('Replaced');
  });

  it('validates before it submits, shows the errors by their fields, and clears one on edit', async () => {
    const onSubmit = vi.fn();
    const host = mount(() => <NowForm schema={schema} actions={{ submit: { onSubmit } }} />);
    expect(action(host, 'save')!.textContent).toBe('Save');
    await submit(host);
    expect(onSubmit).not.toHaveBeenCalled();
    const errors = host.querySelector('[data-field-error="title"]')!;
    expect(errors.getAttribute('role')).toBe('alert');
    expect(errors.textContent).not.toBe('');
    const title = control(host, 'title');
    expect(title.getAttribute('aria-invalid')).toBe('true');
    expect(title.getAttribute('aria-describedby')).toBe(errors.id);
    type(title, 'Now filled');
    expect(host.querySelector('[data-field-error="title"]')).toBeNull();
    expect(control(host, 'title')).toBe(title);
  });

  it('submits the values, shows it is saving, and is no longer unsaved afterwards', async () => {
    let finish!: () => void;
    let received: NowFormSubmitEvent | undefined;
    const onSuccess = vi.fn();
    let dirty!: ReturnType<typeof useFormDirty>;
    const Probe = () => {
      dirty = useFormDirty();
      return null;
    };
    const host = mount(() => (
      <NowFormProvider>
        <Probe />
        <NowForm
          schema={schema}
          defaultData={{ title: 'First' }}
          actions={{
            onSuccess,
            submit: {
              onSubmit: (event) => {
                received = event;
                return new Promise<void>((resolve) => {
                  finish = resolve;
                });
              },
            },
          }}
        />
      </NowFormProvider>
    ));
    type(control(host, 'title'), 'Second');
    await submit(host);
    expect(received!.data).toEqual({ title: 'Second' });
    expect(action(host, 'save')!.textContent).toBe('Saving…');
    expect(action(host, 'save')!.disabled).toBe(true);
    expect(control(host, 'title').readOnly).toBe(true);
    finish();
    await settle();
    expect(action(host, 'save')!.textContent).toBe('Save');
    expect(control(host, 'title').readOnly).toBe(false);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(dirty()!.isDirty).toBe(false);
  });

  it('lets onSubmit stop the save and report its own errors', async () => {
    const onSuccess = vi.fn();
    const host = mount(() => (
      <NowForm
        schema={schema}
        defaultData={{ title: 'Taken' }}
        actions={{
          onSuccess,
          submit: {
            onSubmit: (event) => {
              event.setFieldErrors({ title: ['That title is taken'] });
              event.setFormMessages([{ level: 'negative', message: 'Fix the title' }]);
              event.preventDefault();
            },
          },
        }}
      />
    ));
    await submit(host);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(host.querySelector('[data-field-error="title"]')!.textContent).toBe('That title is taken');
    expect(host.querySelector('.ds-form__actions-messages')!.textContent).toContain('Fix the title');
    // The summary goes with the last field error.
    type(control(host, 'title'), 'Free');
    expect(host.querySelector('.ds-form__actions-messages')).toBeNull();
  });

  it('reports a failed submit as a message, and to onError', async () => {
    const onError = vi.fn();
    const host = mount(() => (
      <NowForm
        schema={schema}
        defaultData={{ title: 'First' }}
        actions={{
          onError,
          submit: {
            onSubmit: async () => {
              throw new Error('The server said no');
            },
          },
        }}
      />
    ));
    await submit(host);
    expect(onError.mock.calls[0][0].operation).toBe('submit');
    expect(host.querySelector('.ds-notification--negative')!.textContent).toContain('The server said no');
    expect(action(host, 'save')!.textContent).toBe('Save');
  });
});

describe('NowField', () => {
  it('relabels a field, follows a prop that changes, and draws one itself', () => {
    const [label, setLabel] = createSignal('Subject');
    const host = mount(() => (
      <NowForm schema={schema} defaultData={{ title: 'First', count: 2 }}>
        <NowField name="title" label={label()} placeholder="Say what happened" />
        <NowField
          name="count"
          render={(ctx) => (
            <FieldWrapper ctx={ctx}>
              <output>{String(ctx.value)} times</output>
              <button type="button" data-more onClick={() => ctx.setValue(Number(ctx.value) + 1)} />
            </FieldWrapper>
          )}
        />
      </NowForm>
    ));
    const title = control(host, 'title');
    expect(host.querySelector('[data-field="title"] label')!.textContent).toBe('Subject *');
    expect(title.placeholder).toBe('Say what happened');
    setLabel('Headline');
    flush();
    expect(host.querySelector('[data-field="title"] label')!.textContent).toBe('Headline *');
    expect(control(host, 'title')).toBe(title);
    const output = host.querySelector('[data-field="count"] output')!;
    expect(output.textContent).toBe('2 times');
    (host.querySelector('[data-more]') as HTMLElement).click();
    flush();
    expect(output.textContent).toBe('3 times');
    expect(fieldOrder(host)).toEqual(['title', 'notes', 'done', 'count']);
  });

  it('with selective, is which fields show and in what order', () => {
    const host = mount(() => (
      <NowForm schema={schema} selective>
        <NowField name="count" />
        <NowField name="title" />
      </NowForm>
    ));
    expect(fieldOrder(host)).toEqual(['count', 'title']);
  });

  it('adds its own check to the validation, and picks a widget by name', async () => {
    const onSubmit = vi.fn();
    const host = mount(() => (
      <NowForm
        schema={schema}
        defaultData={{ title: 'no' }}
        actions={{ submit: { onSubmit } }}
        widgetMap={{ shout: (ctx) => <strong data-field={ctx.name}>{String(ctx.value).toUpperCase()}</strong> }}
      >
        <NowField name="title" validate={({ value }) => (String(value).length < 3 ? 'Too short' : null)} />
        <NowField name="notes" widget="shout" />
      </NowForm>
    ));
    expect(host.querySelector('strong[data-field="notes"]')).not.toBeNull();
    await submit(host);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(host.querySelector('[data-field-error="title"]')!.textContent).toBe('Too short');
    type(control(host, 'title'), 'longer');
    await submit(host);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

const cell = (...fields: string[]) => ({ fields });
const section = (sysId: string, caption: string, rows: ReturnType<typeof cell>[][]) => ({
  sysId,
  caption,
  captionDisplay: caption,
  rows,
});

describe('NowForm layout and modes', () => {
  it('puts uncaptioned sections at the top, in rows and cells, and several captioned ones in tabs', async () => {
    const ui = {
      layout: {
        sections: [
          section('s0', '', [[cell('title'), cell('count')]]),
          section('s1', 'Notes', [[cell('notes')]]),
          section('s2', 'Closure', [[cell('done')]]),
          section('s3', 'Empty', [[cell('missing')]]),
        ],
      },
    };
    const host = mount(() => <NowForm schema={schema} ui={ui as never} />);
    const row = host.querySelector('fieldset.ds-form__section .ds-form__row') as HTMLElement;
    expect(row.style.gridTemplateColumns).toMatch(/^repeat\(2, minmax\(0(px)?, 1fr\)\)$/);
    expect(row.querySelectorAll('.ds-form__cell')).toHaveLength(2);
    const tabs = [...host.querySelectorAll('[role="tab"]')] as HTMLElement[];
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Notes', 'Closure']);
    expect(fieldOrder(host)).toEqual(['title', 'count', 'notes']);
    tabs[1].click();
    await settle();
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(fieldOrder(host)).toEqual(['title', 'count', 'done']);
  });

  it('makes one captioned section a named group', () => {
    const ui = { layout: { sections: [section('s0', '', [[cell('title')]]), section('s1', 'Notes', [[cell('notes')]])] } };
    const host = mount(() => <NowForm schema={schema} ui={ui as never} />);
    expect(host.querySelector('[role="tab"]')).toBeNull();
    expect(host.querySelector('legend.ds-form__section-caption')!.textContent).toBe('Notes');
  });

  it('in display mode shows values as text and no actions; in readonly keeps Cancel only', () => {
    const [mode, setMode] = createSignal<'display' | 'readonly' | 'edit'>('display');
    const actions = { submit: { onSubmit: () => {} }, cancel: { onCancel: () => {} } };
    const host = mount(() => (
      <NowForm schema={schema} defaultData={{ title: 'First' }} mode={mode()} actions={actions} />
    ));
    // A value to read, not a control: no id for a label to open, and marked as such.
    expect(control(host, 'title').className).toContain('ds-form__readonly-value');
    expect(control(host, 'title').value).toBe('First');
    expect(host.querySelector('.ds-form__actions')).toBeNull();
    setMode('readonly');
    flush();
    expect(control(host, 'title').readOnly).toBe(true);
    expect(control(host, 'title').className).not.toContain('ds-form__readonly-value');
    expect(action(host, 'save')).toBeNull();
    expect(action(host, 'cancel')).not.toBeNull();
    setMode('edit');
    flush();
    expect(control(host, 'title').readOnly).toBe(false);
    expect(action(host, 'save')).not.toBeNull();
  });
});

describe('NowForm actions', () => {
  it('asks before an action that needs confirming, then runs it and shows what it reports', async () => {
    const onClick = vi.fn(async (ctx: { addMessages: (m: { text: string }[]) => void }) => {
      ctx.addMessages([{ text: 'Escalated to the duty manager' }]);
    });
    const host = mount(() => (
      <NowForm
        schema={schema}
        actions={{ custom: [{ name: 'escalate', label: 'Escalate', confirm: 'Wake the duty manager?', onClick }] }}
      />
    ));
    action(host, 'escalate')!.click();
    await settle();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('Wake the duty manager?');
    expect(onClick).not.toHaveBeenCalled();
    const confirm = [...dialog.querySelectorAll('button')].find((button) => button.textContent === 'Escalate')!;
    confirm.click();
    await settle();
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.ds-form__actions-messages')!.textContent).toContain('Escalated to the duty manager');
  });

  it('shows why an action failed, and is not busy afterwards', async () => {
    const host = mount(() => (
      <NowForm
        schema={schema}
        actions={{
          custom: [
            {
              name: 'sync',
              label: 'Sync',
              onClick: async () => {
                throw new Error('The other system is down');
              },
            },
          ],
        }}
      />
    ));
    action(host, 'sync')!.click();
    await settle();
    expect(host.querySelector('.ds-notification--negative')!.textContent).toContain('The other system is down');
    expect(action(host, 'sync')!.disabled).toBe(false);
    expect(action(host, 'sync')!.textContent).toBe('Sync');
  });

  it('lets a bar and a message region outside the form drive it, through a NowFormProvider', async () => {
    const onSubmit = vi.fn();
    const host = mount(() => (
      <NowFormProvider>
        <header>
          <NowFormActions actionOverrides={{ save: { label: 'Publish' } }} />
          <FormMessages offers="top" class="outside" />
        </header>
        <NowForm
          schema={schema}
          defaultData={{ title: 'First' }}
          actions={{ hideActions: true, submit: { onSubmit } }}
          messageOptions={{ action: { display: 'top' } }}
        />
      </NowFormProvider>
    ));
    await settle();
    const save = host.querySelector('header [data-action="save"]') as HTMLButtonElement;
    expect(save.textContent).toBe('Publish');
    expect(save.getAttribute('form')).toBe(host.querySelector('form')!.id);
    expect(host.querySelector('form .ds-form__actions')).toBeNull();
    await submit(host);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('form messages', () => {
  const input = (text: string) => [{ text }];

  it('sends each kind to its first choice, or to the next placement that exists', () => {
    const state = publish(publish(EMPTY_STATE, 'load', input('Loaded')), 'session', input('A rule ran'));
    const [load, session] = state.messages;
    expect(resolvePlacement(load, {}, new Set(['top', 'toast']))).toBe('top');
    expect(resolvePlacement(session, {}, new Set(['top', 'toast']))).toBe('toast');
    expect(resolvePlacement(session, {}, new Set(['bottom']))).toBe('bottom');
    expect(resolvePlacement(session, { session: { display: 'hidden' } }, new Set(['toast']))).toBeNull();
    expect(resolvePlacement(session, {}, new Set())).toBeNull();
  });

  it('strips markup from load and session text, replaces a batch on set, and hides action detail', () => {
    let state = publish(EMPTY_STATE, 'load', input('<b>Read</b> only'));
    expect(state.messages[0].text).toBe('Read only');
    state = publish(state, 'action', [{ text: '<b>kept</b>', detail: 'stack' }]);
    state = publish(state, 'load', input('Second'), {}, 'set');
    expect(state.messages.map((message) => message.text)).toEqual(['<b>kept</b>', 'Second']);
    const shown = partition(state, {}, new Set(['top', 'actionbar']), new Set());
    expect(shown.get('actionbar')![0].detail).toBeUndefined();
    expect(partition(state, { action: { showDetail: true } }, new Set(['actionbar']), new Set()).get('actionbar')![0].detail).toBe('stack');
  });

  it('lets onMessage drop a message or send it elsewhere', () => {
    const state = publish(EMPTY_STATE, 'action', [{ text: 'drop' }, { text: 'move' }], {
      onMessage: (event) => (event.text === 'drop' ? event.preventDefault() : event.setDisplay('toast')),
    });
    expect(state.messages).toHaveLength(1);
    expect(resolvePlacement(state.messages[0], {}, new Set(['actionbar', 'toast']))).toBe('toast');
  });
});

describe('fieldValuesEqual', () => {
  it('compares dates and times by what they mean, and only where the format says so', () => {
    expect(fieldValuesEqual('2026-12-18 09:00:00', '2026-12-18T09:00:00', 'date-time')).toBe(true);
    expect(fieldValuesEqual('2026-12-18 09:00:00', '2026-12-18T09:00:00', undefined)).toBe(false);
    expect(fieldValuesEqual('09:00', '09:00:00', 'time')).toBe(true);
    expect(fieldValuesEqual({ a: 1 }, { a: 1 }, undefined)).toBe(true);
    // Empty is empty: a field typed in and cleared is not an edit.
    expect(fieldValuesEqual(undefined, '', undefined)).toBe(true);
    expect(fieldValuesEqual(null, '', 'date')).toBe(true);
    expect(fieldValuesEqual('', 0, undefined)).toBe(false);
    expect(fieldValuesEqual(undefined, false, undefined)).toBe(false);
  });
});

const incident = (data: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  schema: {
    type: 'object',
    required: ['short_description'],
    properties: {
      short_description: { type: 'string', title: 'Short description' },
      impact: { type: 'string', title: 'Impact' },
      priority: { type: 'string', title: 'Priority' },
      work_notes: { type: 'string', title: 'Work notes', 'x-snc-internal-type': 'journal_input' },
    },
  },
  ui: { fields: {} },
  data,
  displayValues: {},
  meta: { encodedRecord: 'enc', isValid: true, canRead: true },
  formMessages: [],
  fieldMessages: [],
  dataLookupFields: [],
  actions: { buttons: [], links: [], contextMenu: [] },
  ...extra,
});
const saved = (extra: Record<string, unknown> = {}) => ({
  status: 'success',
  fieldErrors: [],
  serverValues: {},
  serverMessages: [],
  ...extra,
});

describe('NowForm, on a table', () => {
  it('shows a skeleton while the record loads, then its fields', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ short_description: 'Printer on fire', impact: '2' }));
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(host.querySelector('[role="status"]')!.textContent).toBe('Loading…');
    await settle();
    expect(sdk.loadGlideForm).toHaveBeenCalledWith({ table: 'incident', sysId: 'abc' });
    expect(host.querySelector('[aria-busy="true"]')).toBeNull();
    expect(control(host, 'short_description').value).toBe('Printer on fire');
    expect(action(host, 'save')!.textContent).toBe('Save');
    expect(action(host, 'delete')).not.toBeNull();
  });

  it('saves only what changed, then shows what the server stored, in the same controls', async () => {
    sdk.loadGlideForm
      .mockResolvedValueOnce(incident({ short_description: 'Printer on fire', impact: '2', priority: '3' }))
      .mockResolvedValueOnce(incident({ short_description: 'PRINTER ON FIRE!', impact: '2', priority: '1' }));
    sdk.saveRecord.mockResolvedValue(saved());
    let dirty!: ReturnType<typeof useFormDirty>;
    const Probe = () => {
      dirty = useFormDirty();
      return null;
    };
    const host = mount(() => (
      <NowFormProvider>
        <Probe />
        <NowForm table="incident" sysId="abc" />
      </NowFormProvider>
    ));
    await settle();
    const description = control(host, 'short_description');
    type(description, 'Printer on fire!');
    expect(dirty()!.dirtyFields).toEqual(['short_description']);
    await submit(host);
    await settle();
    expect(sdk.saveRecord).toHaveBeenCalledTimes(1);
    const sent = sdk.saveRecord.mock.calls[0][0];
    expect(sent.table).toBe('incident');
    expect(sent.sysId).toBe('abc');
    expect(sent.payload).toEqual({ short_description: 'Printer on fire!' });
    expect(sent.ignoreFields).toEqual(['work_notes']);
    expect(sent.inputDisplayValue).toBe(true);
    expect(sent.baseline.short_description).toBe('Printer on fire');
    expect(sdk.loadGlideForm).toHaveBeenCalledTimes(2);
    // The reload moved new values through the form; it did not rebuild it.
    expect(control(host, 'short_description')).toBe(description);
    expect(description.value).toBe('PRINTER ON FIRE!');
    expect(control(host, 'priority').value).toBe('1');
    expect(host.querySelector('[aria-busy="true"]')).toBeNull();
    expect(dirty()!.isDirty).toBe(false);
    expect(action(host, 'save')!.textContent).toBe('Save');
  });

  it('keeps the edits and says why when the save is refused', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ short_description: 'Printer on fire' }));
    sdk.saveRecord.mockRejectedValue(new Error('Blocked by a rule'));
    const onError = vi.fn();
    const host = mount(() => <NowForm table="incident" sysId="abc" actions={{ onError }} />);
    await settle();
    type(control(host, 'short_description'), 'Edited');
    await submit(host);
    await settle();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.ds-notification--negative')).not.toBeNull();
    expect(control(host, 'short_description').value).toBe('Edited');
    expect(sdk.loadGlideForm).toHaveBeenCalledTimes(1);
    expect(action(host, 'save')!.disabled).toBe(false);
  });

  it('says which fields the server replaced, and passes on what its rules said', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ short_description: 'Printer on fire', impact: '2' }));
    sdk.saveRecord.mockResolvedValue(
      saved({
        status: 'partial',
        fieldErrors: [{ field: 'impact', message: 'Impact was set by the assignment rule' }],
        serverMessages: [{ level: 'neutral', message: 'Assignment rule ran' }],
      }),
    );
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'impact'), '1');
    await submit(host);
    await settle();
    expect(host.querySelector('[data-field-error="impact"]')!.textContent).toBe('Impact was set by the assignment rule');
    expect(host.querySelector('.ds-notification--caution')!.textContent).toContain(
      'Saved, but the server replaced what you entered for: Impact',
    );
    expect(document.body.textContent).toContain('Assignment rule ran');
  });

  it('for a new record loads the create form, inserts every value, and hands back the new id', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ impact: '3' }));
    sdk.saveRecord.mockResolvedValue(saved({ sysId: 'new1' }));
    const onCreated = vi.fn();
    const host = mount(() => <NowForm table="incident" onCreated={onCreated} />);
    await settle();
    expect(sdk.loadGlideForm).toHaveBeenCalledWith({ table: 'incident', sysId: '-1' });
    expect(action(host, 'save')!.textContent).toBe('Create');
    expect(action(host, 'delete')).toBeNull();
    type(control(host, 'short_description'), 'New one');
    await submit(host);
    await settle();
    expect(sdk.saveRecord.mock.calls[0][0].payload).toEqual({ impact: '3', short_description: 'New one' });
    expect(onCreated).toHaveBeenCalledWith('new1');
    expect(sdk.loadGlideForm).toHaveBeenCalledTimes(1);
  });

  it('replaces the form when the record changes', async () => {
    sdk.loadGlideForm.mockImplementation(async ({ sysId }: { sysId: string }) =>
      incident({ short_description: `Record ${sysId}` }),
    );
    const [sysId, setSysId] = createSignal('abc');
    const host = mount(() => <NowForm table="incident" sysId={sysId()} />);
    await settle();
    type(control(host, 'short_description'), 'Unsaved');
    setSysId('def');
    flush();
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
    await settle();
    expect(control(host, 'short_description').value).toBe('Record def');
  });

  it('says so when the record is not there, or did not load', async () => {
    sdk.loadGlideForm.mockResolvedValueOnce(incident({}, { meta: { isValid: false, canRead: false } }));
    const host = mount(() => <NowForm table="incident" sysId="gone" />);
    await settle();
    expect(host.textContent).toBe('Record not found');
    dispose!();
    sdk.loadGlideForm.mockRejectedValueOnce(new Error('Network is down'));
    const second = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    expect(second.textContent).toContain('Error loading incident:');
  });

  it('deletes after asking', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ short_description: 'Printer on fire' }));
    sdk.deleteRecord.mockResolvedValue({ messages: [] });
    const onSuccess = vi.fn();
    const host = mount(() => <NowForm table="incident" sysId="abc" actions={{ onSuccess }} />);
    await settle();
    action(host, 'delete')!.click();
    await settle();
    expect(sdk.deleteRecord).not.toHaveBeenCalled();
    const dialog = document.querySelector('[role="alertdialog"]')!;
    expect(dialog.textContent).toContain('Delete this record');
    [...dialog.querySelectorAll('button')].find((button) => button.textContent === 'Delete')!.click();
    await settle();
    expect(sdk.deleteRecord).toHaveBeenCalledWith({ table: 'incident', sysId: 'abc', instance: undefined });
    expect(onSuccess.mock.calls[0][0].operation).toBe('delete');
  });

  it("shows the record's own actions, runs one with the edits, and reloads", async () => {
    const buttons = [
      { id: 'u1', name: 'Update', actionName: 'sysverb_update', order: 1, formStyle: null },
      { id: 'r1', name: 'Resolve', actionName: 'resolve_incident', order: 100, formStyle: 'primary', hint: 'Close it out' },
    ];
    sdk.loadGlideForm.mockResolvedValue(
      incident({ short_description: 'Printer on fire' }, { actions: { buttons, links: [], contextMenu: [] } }),
    );
    sdk.executeFormAction.mockResolvedValue({ operation: 'update' });
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    // The read back takes a moment, as it does on an instance.
    const record = incident({ short_description: 'Printer on fire' }, { actions: { buttons, links: [], contextMenu: [] } });
    sdk.loadGlideForm.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(record), 20)));
    expect(action(host, 'platform:u1')).toBeNull();
    const resolve = action(host, 'platform:r1')!;
    expect(resolve.textContent).toBe('Resolve');
    expect(resolve.title).toBe('Close it out');
    type(control(host, 'short_description'), 'Fixed');
    resolve.click();
    await settle();
    const sent = sdk.executeFormAction.mock.calls[0][0];
    expect(sent.actionId).toBe('r1');
    expect(sent.fields).toContainEqual(expect.objectContaining({ name: 'short_description', value: 'Fixed' }));
    expect(sdk.loadGlideForm).toHaveBeenCalledTimes(2);
    expect(sdk.fetchFormActions).not.toHaveBeenCalled();
    // The run ends once the record is read again.
    await new Promise((resolve) => setTimeout(resolve, 60));
    await settle();
    expect(action(host, 'platform:r1')!.textContent).toBe('Resolve');
  });

  it('fills in what the instance derives from an edit, and counts it as unsaved', async () => {
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', impact: '2', priority: '3' },
        { dataLookupFields: [{ field: 'impact', definitions: [{ sysId: 'lookup1' }] }] },
      ),
    );
    sdk.runDataLookup.mockResolvedValue([{ name: 'priority', value: '1', displayValue: '1 - Critical' }]);
    sdk.saveRecord.mockResolvedValue(saved());
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'impact'), '1');
    await settle();
    expect(sdk.runDataLookup.mock.calls[0][0].definitionSysId).toBe('lookup1');
    expect(control(host, 'priority').value).toBe('1');
    await submit(host);
    await settle();
    expect(sdk.saveRecord.mock.calls[0][0].payload).toEqual({ impact: '1', priority: '1' });
  });
});

describe('form widgets', () => {
  const widgets = {
    type: 'object' as const,
    properties: {
      state: {
        type: 'string' as const,
        title: 'State',
        oneOf: [
          { const: '1', title: 'New' },
          { const: '2', title: 'In progress' },
        ],
      },
      urgency: { type: 'string' as const, title: 'Urgency', enum: ['high', 'low'] },
      count: { type: 'number' as const, title: 'Count', minimum: 0 },
      opened: { type: 'string' as const, title: 'Opened', format: 'date-time' },
      at: { type: 'string' as const, title: 'At', format: 'time' },
      secret: { type: 'string' as const, title: 'Secret' },
      long: { type: 'string' as const, title: 'Long', maxLength: 4000 },
      mail: { type: 'string' as const, title: 'Mail', format: 'email' },
      blob: { type: 'object' as const, title: 'Blob' },
    },
  };
  const ui = { fields: { urgency: { 'ui:widget': 'radio' }, secret: { 'ui:widget': 'password' } } };

  it('picks a control for each kind of field', () => {
    const host = mount(() => (
      <NowForm
        schema={widgets}
        ui={ui as never}
        defaultData={{ state: '2', urgency: 'low', opened: '2026-12-18 09:30:15', at: '09:30:00+01:00', blob: { a: 1 } }}
        displayValues={{ secret: '••••' }}
      />
    ));
    expect(host.querySelector('[data-field="state"] [role="combobox"], [data-field="state"] button')!.textContent).toContain(
      'In progress',
    );
    const radios = [...host.querySelectorAll('[data-field="urgency"] [role="radio"]')];
    expect(radios).toHaveLength(2);
    expect(host.querySelector('fieldset[data-field="urgency"] legend')!.textContent).toBe('Urgency');
    expect(control(host, 'count').type).toBe('number');
    expect(control(host, 'count').min).toBe('0');
    expect(control(host, 'opened').type).toBe('datetime-local');
    expect(control(host, 'opened').value).toBe('2026-12-18T09:30:15');
    expect(control(host, 'at').value).toBe('09:30:00');
    expect(control(host, 'secret').type).toBe('password');
    expect(control(host, 'secret').value).toBe('••••');
    expect(control(host, 'long').tagName).toBe('TEXTAREA');
    expect(control(host, 'mail').type).toBe('email');
    expect(host.querySelector('[data-field="blob"] .ds-form__fallback')).not.toBeNull();
  });

  it('turns what is typed into the value the field holds', () => {
    const onChange = vi.fn();
    const host = mount(() => <NowForm schema={widgets} ui={ui as never} defaultData={{ at: '09:30:00+01:00' }} onChange={onChange} />);
    const last = () => onChange.mock.calls.at(-1)![1];
    type(control(host, 'count'), '12');
    expect(last()).toEqual({ field: 'count', value: 12 });
    type(control(host, 'count'), '');
    expect(last()).toEqual({ field: 'count', value: undefined });
    type(control(host, 'at'), '10:15:00');
    expect(last()).toEqual({ field: 'at', value: '10:15:00+01:00' });
    type(control(host, 'opened'), '2026-12-18T09:30:15');
    expect(last()).toEqual({ field: 'opened', value: '2026-12-18T09:30:15' });
    type(control(host, 'opened'), '');
    expect(last()).toEqual({ field: 'opened', value: undefined });
    // Emptying what is already empty is not an edit.
    const edits = onChange.mock.calls.length;
    type(control(host, 'opened'), '');
    expect(onChange).toHaveBeenCalledTimes(edits);
    (host.querySelector('[data-field="urgency"] [role="radio"]') as HTMLElement).click();
    flush();
    expect(last()).toEqual({ field: 'urgency', value: 'high' });
    expect(host.querySelector('[data-field="urgency"] [role="radio"]')!.getAttribute('aria-checked')).toBe('true');
  });

  it('does not take an edit to one field as an edit to the others', async () => {
    const onChange = vi.fn();
    const host = mount(() => (
      <NowForm schema={widgets} ui={ui as never} defaultData={{ state: '2', urgency: 'low', count: 1 }} onChange={onChange} />
    ));
    await settle();
    onChange.mockClear();
    const state = host.querySelector('[data-field="state"] button')!;
    type(control(host, 'mail'), 'a@b.co');
    await settle();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][1]).toEqual({ field: 'mail', value: 'a@b.co' });
    expect(host.querySelector('[data-field="state"] button')).toBe(state);
    expect(state.textContent).toContain('In progress');
  });

  it('in display mode shows a choice by its label', () => {
    const host = mount(() => <NowForm schema={widgets} defaultData={{ state: '2' }} mode="display" />);
    expect(control(host, 'state').value).toBe('In progress');
  });

  it('shows a stored choice the list no longer has, and a read-only choice as its label', () => {
    const [mode, setMode] = createSignal<'edit' | 'readonly'>('edit');
    const host = mount(() => <NowForm schema={widgets} defaultData={{ state: '9' }} mode={mode()} />);
    expect(host.querySelector('[data-field="state"]')!.textContent).toContain('9 (unmapped)');
    setMode('readonly');
    flush();
    expect(control(host, 'state').value).toBe('9');
  });

  it('searches a reference field after a pause, and stores the chosen record', async () => {
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', caller_id: 'u1' },
        {
          displayValues: { caller_id: 'Abel Tuter' },
          schema: {
            type: 'object',
            properties: {
              short_description: { type: 'string', title: 'Short description' },
              caller_id: { type: 'string', title: 'Caller', 'x-snc-reference': { table: 'sys_user' } },
            },
          },
        },
      ),
    );
    sdk.lookupReferences.mockResolvedValue([{ value: 'u2', label: 'Beth Anglin' }]);
    sdk.saveRecord.mockResolvedValue(saved());
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    const caller = control(host, 'caller_id');
    expect(caller.value).toBe('Abel Tuter');
    caller.focus();
    type(caller, 'beth');
    expect(sdk.lookupReferences).not.toHaveBeenCalled();
    await settle(2);
    await new Promise((resolve) => setTimeout(resolve, 300));
    await settle();
    const request = sdk.lookupReferences.mock.calls[0][0];
    expect(request).toMatchObject({ table: 'incident', field: 'caller_id', sysId: 'abc', chars: 'beth' });
    const option = [...document.querySelectorAll('[role="option"]')].find((el) => el.textContent!.includes('Beth Anglin')) as HTMLElement;
    option.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    option.click();
    await settle();
    expect(control(host, 'caller_id').value).toBe('Beth Anglin');
    await submit(host);
    await settle();
    expect(sdk.saveRecord.mock.calls[0][0].payload).toEqual({ caller_id: 'u2' });
  });

  it('fetches a dependent list when its controlling field changes, and clears a value it no longer has', async () => {
    const choice = (value: string) => ({ const: value, title: value });
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { category: 'hardware', subcategory: 'printer' },
        {
          schema: {
            type: 'object',
            properties: {
              category: { type: 'string', title: 'Category' },
              subcategory: {
                type: 'string',
                title: 'Subcategory',
                oneOf: [choice('printer'), choice('monitor')],
                'x-snc-dependent': { field: 'category' },
              },
            },
          },
        },
      ),
    );
    let deliver!: (choices: { value: string; label: string }[]) => void;
    sdk.fetchChoiceData.mockReturnValue(new Promise((resolve) => (deliver = resolve)));
    sdk.saveRecord.mockResolvedValue(saved());
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'category'), 'software');
    await settle();
    expect(sdk.fetchChoiceData.mock.calls[0][0]).toMatchObject({
      table: 'incident',
      field: 'subcategory',
      serializedChanges: JSON.stringify({ category: 'software' }),
    });
    // Until the list arrives, the save waits for it.
    await submit(host);
    await settle();
    expect(sdk.saveRecord).not.toHaveBeenCalled();
    expect(host.textContent).toContain('The choices for Subcategory are loading. Save again when they load.');
    deliver([{ value: 'email', label: 'Email' }]);
    await settle();
    await submit(host);
    await settle();
    expect(sdk.saveRecord.mock.calls[0][0].payload).toEqual({ category: 'software', subcategory: '' });
  });
});

describe('NowForm, found in review', () => {
  it('applies only the latest data lookup when answers arrive out of order', async () => {
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', impact: '2', priority: '3' },
        { dataLookupFields: [{ field: 'impact', definitions: [{ sysId: 'lookup1' }] }] },
      ),
    );
    // The first question is answered last.
    sdk.runDataLookup
      .mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(() => resolve([{ name: 'priority', value: '1', displayValue: '' }]), 60)),
      )
      .mockResolvedValue([{ name: 'priority', value: '5', displayValue: '' }]);
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'impact'), '1');
    type(control(host, 'impact'), '3');
    await new Promise((resolve) => setTimeout(resolve, 100));
    await settle();
    expect(control(host, 'priority').value).toBe('5');
  });

  it("keeps a chosen reference's label when its tab is left and returned to", async () => {
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', caller_id: 'u1', impact: '2' },
        {
          displayValues: { caller_id: 'Abel Tuter' },
          schema: {
            type: 'object',
            properties: {
              short_description: { type: 'string', title: 'Short description' },
              impact: { type: 'string', title: 'Impact' },
              caller_id: { type: 'string', title: 'Caller', 'x-snc-reference': { table: 'sys_user' } },
            },
          },
          ui: {
            fields: {},
            layout: {
              sections: [
                section('s0', '', [[cell('short_description')]]),
                section('s1', 'People', [[cell('caller_id')]]),
                section('s2', 'Other', [[cell('impact')]]),
              ],
            },
          },
        },
      ),
    );
    sdk.lookupReferences.mockResolvedValue([{ value: 'u2', label: 'Beth Anglin' }]);
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    const caller = control(host, 'caller_id');
    caller.focus();
    type(caller, 'beth');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await settle();
    const option = [...document.querySelectorAll('[role="option"]')].find((el) => el.textContent!.includes('Beth Anglin')) as HTMLElement;
    option.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    option.click();
    await settle();
    const tabs = [...host.querySelectorAll('[role="tab"]')] as HTMLElement[];
    tabs[1].click();
    await settle();
    tabs[0].click();
    await settle();
    expect(control(host, 'caller_id').value).toBe('Beth Anglin');
  });

  it('keeps both values when two fields are set in one tick, from a schema', async () => {
    const onChange = vi.fn();
    const host = mount(() => <NowForm schema={schema} onChange={onChange} />);
    const title = control(host, 'title');
    const count = control(host, 'count');
    // No flush between them, as when one handler fills several fields.
    title.value = 'x';
    title.dispatchEvent(new InputEvent('input', { bubbles: true }));
    count.value = '7';
    count.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await settle();
    expect(onChange.mock.lastCall![0]).toMatchObject({ title: 'x', count: 7 });
    expect(control(host, 'title').value).toBe('x');
  });

  it('shows what a create reported on the form of the new record', async () => {
    sdk.loadGlideForm.mockResolvedValue(incident({ impact: '3' }));
    sdk.saveRecord.mockResolvedValue(
      saved({ sysId: 'new1', serverMessages: [{ level: 'neutral', message: 'Incident INC1 created' }] }),
    );
    const [id, setId] = createSignal<string | undefined>(undefined);
    const host = mount(() => <NowForm table="incident" sysId={id()} onCreated={setId} />);
    await settle();
    type(control(host, 'short_description'), 'New one');
    await submit(host);
    await settle();
    await settle();
    expect(sdk.loadGlideForm).toHaveBeenLastCalledWith({ table: 'incident', sysId: 'new1' });
    expect(document.body.textContent).toContain('Incident INC1 created');
  });

  it('opens the tab that holds the field a save was refused for', async () => {
    const ui = {
      layout: {
        sections: [
          section('s1', 'Notes', [[cell('notes')]]),
          section('s2', 'Main', [[cell('title')]]),
        ],
      },
    };
    const host = mount(() => <NowForm schema={schema} ui={ui as never} actions={{ submit: { onSubmit: () => {} } }} />);
    expect(fieldOrder(host)).toEqual(['notes']);
    await submit(host);
    await settle();
    expect(fieldOrder(host)).toEqual(['title']);
    expect(host.querySelector('[data-field-error="title"]')).not.toBeNull();
  });

  it('does not let a slow lookup for one edit overwrite what a later edit derived', async () => {
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', impact: '2', work_notes: '', priority: '3' },
        {
          dataLookupFields: [
            { field: 'impact', definitions: [{ sysId: 'lookup1' }] },
            { field: 'work_notes', definitions: [{ sysId: 'lookup2' }] },
          ],
        },
      ),
    );
    sdk.runDataLookup
      .mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(() => resolve([{ name: 'priority', value: 'STALE', displayValue: '' }]), 60)),
      )
      .mockResolvedValue([{ name: 'priority', value: '5', displayValue: '' }]);
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'impact'), '1');
    type(control(host, 'work_notes'), 'x');
    await new Promise((resolve) => setTimeout(resolve, 100));
    await settle();
    expect(control(host, 'priority').value).toBe('5');
  });

  it('keeps the form, and says so, when the record cannot be read back after a save', async () => {
    sdk.loadGlideForm
      .mockResolvedValueOnce(incident({ short_description: 'Printer on fire', impact: '2' }))
      .mockRejectedValue(new Error('Network is down'));
    sdk.saveRecord.mockResolvedValue(saved());
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    type(control(host, 'impact'), '1');
    await submit(host);
    await settle();
    expect(sdk.loadGlideForm).toHaveBeenCalledTimes(2);
    expect(host.textContent).not.toContain('Error loading');
    expect(control(host, 'impact').value).toBe('1');
    expect(document.body.textContent).toContain('could not be read again');
    expect(document.body.textContent).toContain('Network is down');
  });

  it('keeps a select as it is, and the focus in it, while a save runs', async () => {
    const choice = (value: string) => ({ const: value, title: value });
    sdk.loadGlideForm.mockResolvedValue(
      incident(
        { short_description: 'Printer on fire', category: 'hardware' },
        {
          schema: {
            type: 'object',
            properties: {
              short_description: { type: 'string', title: 'Short description' },
              category: { type: 'string', title: 'Category', oneOf: [choice('hardware'), choice('software')] },
            },
          },
        },
      ),
    );
    let finish!: (value: unknown) => void;
    sdk.saveRecord.mockImplementation(() => new Promise((resolve) => (finish = resolve)));
    const host = mount(() => <NowForm table="incident" sysId="abc" />);
    await settle();
    const trigger = host.querySelector<HTMLElement>('[data-field="category"] button')!;
    type(control(host, 'short_description'), 'Printer still on fire');
    trigger.focus();
    host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
    expect(control(host, 'short_description').readOnly).toBe(true);
    expect(host.querySelector('[data-field="category"] button')).toBe(trigger);
    expect(document.activeElement).toBe(trigger);
    finish(saved());
    await settle();
    await settle();
    expect(host.querySelector('[data-field="category"] button')).toBe(trigger);
  });
});
