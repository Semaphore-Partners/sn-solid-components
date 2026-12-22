/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/hooks/useDirtyCheck.test.ts
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: there is no `useDirtyCheck` hook. Its whole-object
 * comparison is `changedFields(baseline, current, schema)` from `form/merge`,
 * which `NowForm` reads in a memo; `isDirty` is that list not being empty.
 * Upstream's hook takes no schema, so each call here passes an empty one.
 * `fieldValuesEqual` is the one in `form/equality`.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import './harness';
import { fieldValuesEqual } from '../../../src/ui/unstyled/form/equality';
import { changedFields } from '../../../src/ui/unstyled/form/merge';

/** `renderHook(() => useDirtyCheck(baseline, current)).result.current`. */
function dirtyCheck(baseline: Record<string, unknown>, current: Record<string, unknown>) {
  const dirtyFields = changedFields(baseline, current, {});
  return { isDirty: dirtyFields.length > 0, dirtyFields };
}

describe('useDirtyCheck', () => {
  it('is not dirty when current equals the baseline', () => {
    const result = dirtyCheck({ name: 'Alice' }, { name: 'Alice' });
    expect(result.isDirty).toBe(false);
    expect(result.dirtyFields).toEqual([]);
  });

  it("is dirty when a field's value changes", () => {
    const result = dirtyCheck({ name: 'Alice' }, { name: 'Bob' });
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('reports only the fields that actually changed', () => {
    const result = dirtyCheck({ name: 'Alice', email: 'a@b.com' }, { name: 'Bob', email: 'a@b.com' });
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('treats a field added on the current side as dirty', () => {
    const result = dirtyCheck({}, { name: 'Alice' });
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('treats a field missing from the current side as dirty', () => {
    const result = dirtyCheck({ name: 'Alice' }, {});
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['name']);
  });

  it('compares array values by content, not reference', () => {
    const result = dirtyCheck({ tags: ['a', 'b'] }, { tags: ['a', 'b'] });
    expect(result.isDirty).toBe(false);
  });

  it('detects a changed array value', () => {
    const result = dirtyCheck({ tags: ['a', 'b'] }, { tags: ['a', 'c'] });
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['tags']);
  });

  it('treats two empty objects as not dirty', () => {
    const result = dirtyCheck({}, {});
    expect(result.isDirty).toBe(false);
  });

  // Upstream compares any two strings as date-times when it has no schema; ours compares them so only for a field whose schema `format` is `date` or `date-time`, so with no schema these two differ.
  it.fails('treats a platform date-time and its datetime-local widget shape as equal', () => {
    const result = dirtyCheck({ opened_at: '2026-08-18 11:00:00' }, { opened_at: '2026-08-18T11:00' });
    expect(result.isDirty).toBe(false);
  });

  it('detects a real change between two date-time values', () => {
    const result = dirtyCheck({ opened_at: '2026-08-18 11:00:00' }, { opened_at: '2026-08-18T12:00' });
    expect(result.isDirty).toBe(true);
    expect(result.dirtyFields).toEqual(['opened_at']);
  });

  // Upstream compares any two strings as times of day when it has no schema; ours does so only for a field whose schema `format` is `time`, so `01:30:00` and `01:30` differ and `start` is reported too.
  it.fails('treats a time with and without zero seconds as equal', () => {
    const result = dirtyCheck({ start: '01:30:00', end: '02:00:00' }, { start: '01:30', end: '02:00:30' });
    expect(result.dirtyFields).toEqual(['end']);
  });
});

describe('fieldValuesEqual', () => {
  it('compares a date-time field by value', () => {
    expect(fieldValuesEqual('2026-08-18 11:00:00', '2026-08-18T11:00', 'date-time')).toBe(true);
  });

  it('compares a date field by value', () => {
    expect(fieldValuesEqual('2026-08-18', '2026-08-18 00:00:00', 'date')).toBe(true);
  });

  it('compares a time field by value', () => {
    expect(fieldValuesEqual('01:30', '01:30:00', 'time')).toBe(true);
  });

  it('requires an exact match for a string field without a date or time format', () => {
    expect(fieldValuesEqual('01:30', '01:30:00', undefined)).toBe(false);
    expect(fieldValuesEqual('2026-08-18 11:00:00', '2026-08-18T11:00', 'email')).toBe(false);
  });

  it('does not compare a time field as a date-time', () => {
    expect(fieldValuesEqual('2026-08-18 11:00:00', '2026-08-18T11:00', 'time')).toBe(false);
  });

  it('compares arrays by content', () => {
    expect(fieldValuesEqual(['a', 'b'], ['a', 'b'], undefined)).toBe(true);
  });
});
