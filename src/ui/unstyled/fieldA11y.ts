import { createContext, useContext } from 'solid-js';

/** What a field's wrapper tells the control inside it. */
export interface FieldA11y {
  /** The control's id, which the field's label points at. */
  id: string;
  /** The id of the field's label, for a control a `<label for>` cannot name. */
  labelId?: string;
  /** The id of the field's hint, when it has one. */
  hintId?: string;
  /** Ids of everything that describes the control: hint and error. */
  describedBy?: string;
  invalid: boolean;
}

export const FieldA11yContext = createContext<(() => FieldA11y) | null>(null);

/** The surrounding field's labelling, or `undefined` outside a field. */
export function useFieldA11y(): () => FieldA11y | undefined {
  const read = useContext(FieldA11yContext);
  return () => read?.();
}
