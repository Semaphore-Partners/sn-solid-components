/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/formActions.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: nothing. `buildDefaultActions` is plain code in both.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import './harness';
import { buildDefaultActions } from '../../../src/ui/unstyled/form/actions';
import type { DefaultActionOptions, FormActionContext } from '../../../src/ui/unstyled/form/actions';

const LABELS = {
  submitLabel: 'Save',
  deleteLabel: 'Delete',
  cancelLabel: 'Cancel',
};

function opts(over: Partial<DefaultActionOptions> = {}): DefaultActionOptions {
  return { hasSubmit: false, ...LABELS, ...over };
}

const ctx = (mode: 'create' | 'edit'): FormActionContext => ({
  data: {},
  mode,
  reload: async () => {},
  addMessages: () => {},
});

describe('buildDefaultActions', () => {
  it('returns nothing when no save, delete, or cancel is wired', () => {
    expect(buildDefaultActions(opts())).toEqual([]);
  });

  it('includes a primary submit Save only when a save is wired', () => {
    const [save, ...rest] = buildDefaultActions(opts({ hasSubmit: true }));
    expect(save).toMatchObject({
      name: 'save',
      label: 'Save',
      variant: 'primary',
      submit: true,
    });
    expect(rest).toEqual([]);
  });

  it('orders actions delete → extras → cancel → save', () => {
    const actions = buildDefaultActions(
      opts({
        hasSubmit: true,
        extraActions: [{ name: 'resolve', label: 'Resolve' }],
        onDelete: vi.fn(),
        onCancel: vi.fn(),
      }),
    );
    expect(actions.map((a) => a.name)).toEqual(['delete', 'resolve', 'cancel', 'save']);
  });

  it('makes Delete destructive, confirmed, and hidden in create mode', () => {
    const onDelete = vi.fn();
    const [del] = buildDefaultActions(opts({ onDelete }));
    expect(del).toMatchObject({ name: 'delete', variant: 'negative' });
    expect(del.confirm).toBeTruthy();
    expect(del.hidden?.(ctx('create'))).toBe(true);
    expect(del.hidden?.(ctx('edit'))).toBe(false);
  });

  it('wires the Delete onClick to the provided handler', async () => {
    const onDelete = vi.fn();
    const [del] = buildDefaultActions(opts({ onDelete }));
    const c = ctx('edit');
    await del.onClick?.(c);
    expect(onDelete).toHaveBeenCalledWith(c);
  });

  it('includes a secondary Cancel that calls onCancel', () => {
    const onCancel = vi.fn();
    const [cancel] = buildDefaultActions(opts({ onCancel }));
    expect(cancel).toMatchObject({ name: 'cancel', variant: 'secondary' });
    cancel.onClick?.(ctx('edit'));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('honors custom labels', () => {
    const actions = buildDefaultActions(
      opts({
        hasSubmit: true,
        onDelete: vi.fn(),
        onCancel: vi.fn(),
        submitLabel: 'Create',
        deleteLabel: 'Remove',
        cancelLabel: 'Discard',
      }),
    );
    expect(actions.map((a) => a.label)).toEqual(['Remove', 'Discard', 'Create']);
  });

  it('omits extras when the list is empty', () => {
    const actions = buildDefaultActions(opts({ hasSubmit: true, extraActions: [] }));
    expect(actions.map((a) => a.name)).toEqual(['save']);
  });
});
