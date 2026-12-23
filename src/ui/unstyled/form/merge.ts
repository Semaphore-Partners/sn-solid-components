import type { FieldSpec, UIOptions, UISection } from '@servicenow/ui-sdk';
import type { NowFieldProps } from '../NowField';
import { fieldsEqual, fieldValuesEqual } from './equality';
import type { PendingChoices } from './lookups';
import type { JSONSchema } from './types';

/**
 * One field's UI options. Lowest to highest: the UI schema's entry, a
 * `NowField`'s `uiOptions`, then its typed props (`label`, `widget`, …).
 */
export function mergeUi(baseUi: UIOptions | undefined, override: NowFieldProps | undefined): UIOptions | undefined {
  if (!override) return baseUi;
  const { 'ui:options': baseNested, ...baseRest } = baseUi ?? {};
  const { 'ui:options': overrideNested, ...overrideRest } = override.uiOptions ?? {};
  const merged: UIOptions = { ...baseRest, ...overrideRest };
  if (baseNested || overrideNested) merged['ui:options'] = { ...(baseNested ?? {}), ...(overrideNested ?? {}) };
  if (override.widget !== undefined) merged['ui:widget'] = override.widget;
  if (override.label !== undefined) merged['ui:title'] = override.label;
  if (override.description !== undefined) merged['ui:description'] = override.description;
  if (override.placeholder !== undefined) merged['ui:placeholder'] = override.placeholder;
  if (override.readOnly !== undefined) merged['ui:readonly'] = override.readOnly;
  if (override.disabled !== undefined) merged['ui:disabled'] = override.disabled;
  if (override.rows !== undefined) {
    const nested = (merged['ui:options'] as Record<string, unknown> | undefined) ?? {};
    merged['ui:options'] = { ...nested, rows: override.rows };
  }
  return merged;
}

/** The form's mode as a default under each field's own options, which win. */
export function applyFormDefaults(
  ui: UIOptions | undefined,
  formReadOnly: boolean,
  displayMode: 'edit' | 'display',
): UIOptions | undefined {
  if (!formReadOnly && displayMode === 'edit') return ui;
  const next: UIOptions = { ...(ui ?? {}) };
  if (formReadOnly && next['ui:readonly'] === undefined) next['ui:readonly'] = true;
  if (displayMode === 'display' && next['ui:displaymode'] === undefined) next['ui:displaymode'] = 'display';
  return next;
}

export function propertyOf(schema: JSONSchema, name: string): JSONSchema | undefined {
  const property = schema.properties?.[name];
  return typeof property === 'object' ? property : undefined;
}

export function hasRenderableField(section: UISection, schema: JSONSchema): boolean {
  const properties = schema.properties ?? {};
  return section.rows.some((row) => row.some((cell) => cell.fields.some((name) => !!properties[name])));
}

/** The name a user knows a field by, for a message that names fields. */
export function labelForField(fields: FieldSpec[], name: string): string {
  const field = fields.find((candidate) => candidate.name === name);
  if (!field) return name;
  return (field.ui?.['ui:title'] as string | undefined) ?? field.schema.title ?? field.name;
}

const schemaTitle = (schema: JSONSchema, name: string) => propertyOf(schema, name)?.title || name;

export function pendingChoicesMessage(pending: PendingChoices, schema: JSONSchema): string {
  const label = schemaTitle(schema, pending.field);
  return pending.status === 'loading'
    ? `The choices for ${label} are loading. Save again when they load.`
    : `The choices for ${label} did not load. Change ${schemaTitle(schema, pending.controllingField)} to try again.`;
}

/**
 * The fields whose value differs from the baseline's. With a schema, dates
 * and times are compared by meaning only where a field's `format` says it is
 * one; with none, wherever two strings read as the same date-time or time.
 */
export function changedFields(
  baseline: Record<string, unknown>,
  data: Record<string, unknown>,
  schema?: JSONSchema,
): string[] {
  const names = new Set([...Object.keys(baseline), ...Object.keys(data)]);
  return [...names].filter((name) =>
    schema
      ? !fieldValuesEqual(baseline[name], data[name], propertyOf(schema, name)?.format)
      : !fieldsEqual(baseline[name], data[name]),
  );
}

export const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);
