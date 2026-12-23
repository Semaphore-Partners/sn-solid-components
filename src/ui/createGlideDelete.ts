import { createSignal, untrack } from 'solid-js';
import { deleteRecord, toGlideWriteError } from '@servicenow/ui-sdk';
import type { DeleteRecordOptions, GlideWriteError, ValidationFormMessage } from '@servicenow/ui-sdk';
import { useInstanceOptions } from './unstyled/NowInstanceProvider';

export type DeleteStatus = 'idle' | 'deleting' | 'error';

export type GlideDelete = {
  /** Deletes the record. Resolves with what the instance said; rejects with what `deleteRecord` threw. */
  remove: () => Promise<ValidationFormMessage[]>;
  status: () => DeleteStatus;
  error: () => GlideWriteError | null;
};

/**
 * Deletes a record through `deleteRecord` from `@servicenow/ui-sdk`.
 *
 * `request` is read when `remove` is called, so it deletes whatever `table`
 * and `sysId` are current then. The instance comes from the nearest
 * `NowInstanceProvider` unless the request names its own.
 *
 * ```tsx
 * const record = createGlideDelete(() => ({ table: 'incident', sysId: props.sysId }));
 * <button disabled={record.status() === 'deleting'} onClick={() => record.remove().then(props.onDeleted)}>Delete</button>
 * ```
 */
export function createGlideDelete(request: () => DeleteRecordOptions): GlideDelete {
  const provided = useInstanceOptions();
  const [status, setStatus] = createSignal<DeleteStatus>('idle');
  const [error, setError] = createSignal<GlideWriteError | null>(null);

  const remove = async (): Promise<ValidationFormMessage[]> => {
    const { table, sysId, instance } = untrack(request);
    setStatus('deleting');
    setError(null);
    try {
      const { messages } = await deleteRecord({ table, sysId, instance: instance ?? untrack(provided) });
      setStatus('idle');
      return messages;
    } catch (thrown: unknown) {
      setStatus('error');
      setError(toGlideWriteError(thrown));
      throw thrown;
    }
  };

  return { remove, status, error };
}
