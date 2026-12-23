/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/test/dependentChoicesFixture.ts
 * at 201bb4d. See ./README.md.
 *
 * The record the dependent-choice tests load: a category, and a subcategory
 * whose choices depend on it.
 */
import type { LoadGlideFormResult } from '@servicenow/ui-sdk';

export const choicesByCategory: Record<string, { value: string; label: string }[]> = {
  hardware: [
    { value: 'monitor', label: 'Monitor' },
    { value: 'laptop', label: 'Laptop' },
  ],
  software: [
    { value: 'email', label: 'Email' },
    { value: 'os', label: 'Operating system' },
  ],
};

export function hardwareMonitorForm(): LoadGlideFormResult {
  return {
    schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          title: 'Category',
          oneOf: [
            { const: 'hardware', title: 'Hardware' },
            { const: 'software', title: 'Software' },
          ],
        },
        subcategory: {
          type: 'string',
          title: 'Subcategory',
          oneOf: choicesByCategory.hardware.map((o) => ({ const: o.value, title: o.label })),
          'x-snc-dependent': { field: 'category' },
        } as never,
      },
    },
    ui: {},
    data: { category: 'hardware', subcategory: 'monitor' },
    displayValues: {},
    meta: {
      sysId: 'INC1',
      modCount: 0,
      baseTable: 'incident',
      canRead: true,
      isValid: true,
      lastErrorMessage: '',
      encodedRecord: '',
    },
    formMessages: [],
    fieldMessages: [],
    dataLookupFields: [],
    actions: null,
  };
}
