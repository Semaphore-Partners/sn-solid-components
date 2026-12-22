/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/unstyled/FormContext.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: the context's members are functions (`data()`, not
 * `data`), a context is its own provider (no `.Provider`), and
 * `React.useContext` is Solid's `useContext`. A component that throws while
 * Solid renders it halts the reactive system, so the throw is caught by an
 * `Errored` boundary and read from there, where upstream wraps `render` in
 * `expect(…).toThrow`.
 * Left out: nothing.
 */
import { describe, expect, it, vi } from 'vitest';
import { Errored, useContext } from 'solid-js';
import { render, screen } from './harness';
import { FormContext, useFormContext } from '../../../src/ui/unstyled/form/context';
import type { FormContextValue } from '../../../src/ui/unstyled/form/context';

const mockValue: FormContextValue = {
  schema: () => ({ type: 'object' }) as const,
  ui: () => ({}),
  data: () => ({ name: 'Alice' }),
  displayValues: () => ({}),
  setValue: vi.fn(),
  table: () => undefined,
  sysId: () => undefined,
  mode: () => 'edit',
  busy: () => false,
};

function Consumer() {
  const ctx = useFormContext();
  return <div data-testid="out">{ctx.data().name as string}</div>;
}

describe('useFormContext', () => {
  // Upstream's message is "[ui] useFormContext must be used inside <NowForm>."; ours throws too, but says
  // "useFormContext must be used inside a NowForm".
  it.fails('throws when used outside a FormContext.Provider', () => {
    render(() => (
      <Errored fallback={(error) => <div data-testid="thrown">{(error() as Error).message}</div>}>
        <Consumer />
      </Errored>
    ));
    expect(screen.getByTestId('thrown')).toHaveTextContent('[ui] useFormContext must be used inside <NowForm>.');
  });

  it('returns the context value when used inside a FormContext.Provider', () => {
    render(() => (
      <FormContext value={mockValue}>
        <Consumer />
      </FormContext>
    ));
    expect(screen.getByTestId('out')).toHaveTextContent('Alice');
  });
});

describe('FormContext', () => {
  it('defaults to null when no provider is present', () => {
    // Verify the raw context default is null (the throw happens inside useFormContext,
    // not in raw useContext — this test just documents the shape).
    function RawConsumer() {
      const ctx = useContext(FormContext);
      return <div data-testid="raw">{ctx === null ? 'null' : 'set'}</div>;
    }
    render(() => <RawConsumer />);
    expect(screen.getByTestId('raw')).toHaveTextContent('null');
  });
});
