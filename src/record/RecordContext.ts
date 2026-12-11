import { createContext, useContext } from 'solid-js';
import type { RecordContextValue } from './types';

/**
 * Record context — provides access to all record-level APIs and state.
 *
 * Unlike React's context which triggers re-renders on any change,
 * Solid's context is set once. The stores inside are individually
 * reactive — consumers only update when specific properties they
 * access change.
 */
export const RecordContext = createContext<RecordContextValue>();

/**
 * Access the current record context.
 * Must be called within a RecordProvider.
 *
 * Returns a stable object with reactive stores — no re-execution
 * of the consuming component. Just access `ctx.form.state.isLoading`
 * and Solid tracks the dependency automatically.
 *
 * Solid 2's useContext already throws ContextNotFoundError on a default-less
 * context; this wrapper only rebrands it with a RecordProvider-specific message.
 */
export function useRecord(): RecordContextValue {
  try {
    return useContext(RecordContext);
  } catch {
    throw new Error('useRecord() must be used within a <RecordProvider>. Wrap your component tree in <RecordProvider table="..." sysId="...">.');
  }
}
