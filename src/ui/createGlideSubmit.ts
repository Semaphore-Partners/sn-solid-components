import { createSignal, untrack } from 'solid-js';
import { saveRecord, toGlideWriteError } from '@servicenow/ui-sdk';
import type {
  FieldWriteError,
  GlideWriteError,
  SaveRecordOptions,
  ValidationFormMessage,
} from '@servicenow/ui-sdk';
import { useInstanceOptions } from './unstyled/NowInstanceProvider';

export type SubmitStatus = 'idle' | 'saving' | 'error';

/** What a save that reached the instance came back with. */
export type SubmitResult = {
  /** The new record's id, when the save inserted. */
  sysId?: string;
  /** `"partial"` when the record was written but some fields were refused. */
  status: 'success' | 'partial';
  /** Why each refused field was refused, by field name. */
  fieldErrors: Record<string, string[]>;
  fieldWriteErrors: FieldWriteError[];
  /** What the instance stored, for the fields that were sent. */
  serverValues: Record<string, string>;
  serverMessages: ValidationFormMessage[];
};

/** Which record to save, and how `saveRecord` should compare what comes back. */
export type GlideSubmitRequest = Pick<
  SaveRecordOptions,
  'table' | 'sysId' | 'ignoreFields' | 'baseline' | 'inputDisplayValue' | 'instance'
>;

export type GlideSubmit = {
  /** Saves `data`. Rejects with what `saveRecord` threw, after setting `error`. */
  submit: (data: Record<string, unknown>) => Promise<SubmitResult>;
  status: () => SubmitStatus;
  error: () => GlideWriteError | null;
};

/**
 * Saves a record through `saveRecord` from `@servicenow/ui-sdk`: an insert
 * with no `sysId`, an update with one.
 *
 * `request` is read when `submit` is called, so it saves to whatever `table`
 * and `sysId` are current then, and nothing here follows them in between. The
 * instance comes from the nearest `NowInstanceProvider` unless the request
 * names its own.
 *
 * ```tsx
 * const save = createGlideSubmit(() => ({ table: 'incident', sysId: props.sysId }));
 * <button disabled={save.status() === 'saving'} onClick={() => save.submit({ state: '6' })}>Resolve</button>
 * ```
 */
export function createGlideSubmit(request: () => GlideSubmitRequest): GlideSubmit {
  const provided = useInstanceOptions();
  const [status, setStatus] = createSignal<SubmitStatus>('idle');
  const [error, setError] = createSignal<GlideWriteError | null>(null);

  const submit = async (data: Record<string, unknown>): Promise<SubmitResult> => {
    const { table, sysId, ignoreFields = [], baseline, inputDisplayValue, instance } = untrack(request);
    setStatus('saving');
    setError(null);
    try {
      const result = await saveRecord({
        table,
        sysId,
        payload: data,
        ignoreFields,
        ...(baseline ? { baseline } : {}),
        ...(inputDisplayValue ? { inputDisplayValue } : {}),
        instance: instance ?? untrack(provided),
      });
      const fieldErrors: Record<string, string[]> = {};
      for (const refused of result.fieldErrors) {
        fieldErrors[refused.field] = [...(fieldErrors[refused.field] ?? []), refused.message];
      }
      setStatus('idle');
      return {
        ...(result.sysId ? { sysId: result.sysId } : {}),
        status: result.status,
        fieldErrors,
        fieldWriteErrors: result.fieldErrors,
        serverValues: result.serverValues,
        serverMessages: result.serverMessages,
      };
    } catch (thrown: unknown) {
      setStatus('error');
      setError(toGlideWriteError(thrown));
      throw thrown;
    }
  };

  return { submit, status, error };
}
