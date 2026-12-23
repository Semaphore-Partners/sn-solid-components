import { canonicalDateTime } from '@servicenow/ui-sdk';

const BARE_TIME = /^\d{2}:\d{2}(:\d{2})?$/;

function sameDateTimeText(a: string, b: string): boolean {
  const canonical = canonicalDateTime(a);
  return canonical !== undefined && canonical === canonicalDateTime(b);
}

function sameTimeText(a: string, b: string): boolean {
  return BARE_TIME.test(a) && BARE_TIME.test(b) && a.padEnd(8, ':00') === b.padEnd(8, ':00');
}

function sameObjectContent(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

const isEmpty = (value: unknown) => value == null || value === '';

/**
 * The comparison for values whose schema is not known: any two strings that
 * read as the same date-time, or the same time of day, are the same value.
 */
export function fieldsEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === 'string' && typeof b === 'string') return sameDateTimeText(a, b) || sameTimeText(a, b);
  return sameObjectContent(a, b);
}

/**
 * Whether two values of one field are the same value. Dates and times are
 * compared by what they mean, since the instance and a browser input write
 * the same moment differently; only for a field whose `format` says so.
 */
export function fieldValuesEqual(a: unknown, b: unknown, format: string | undefined): boolean {
  if (Object.is(a, b)) return true;
  // A field typed in and then cleared holds "" or nothing at all, depending
  // on the control. Either way it is empty, as it was.
  if (isEmpty(a) && isEmpty(b)) return true;
  if (typeof a === 'string' && typeof b === 'string') {
    if (format === 'date' || format === 'date-time') return sameDateTimeText(a, b);
    if (format === 'time') return sameTimeText(a, b);
    return false;
  }
  return sameObjectContent(a, b);
}
