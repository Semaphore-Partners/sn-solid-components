/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowField.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: a `NowField` outside a `NowForm` hands Solid the marker
 * object the form reads, which Solid can't insert: it draws nothing, as
 * upstream does, and Solid's development build warns
 * (UNRECOGNIZED_INSERT_VALUE). Each test expects that warning.
 * Left out: nothing.
 */
import { describe, expect, it } from 'vitest';
import { expectConsole, render } from './harness';
import { NowField } from '../../../src/ui/unstyled/NowField';

/** Lets the test log, and returns what it logged so far. */
function expectSolidWarning(): () => string[] {
  const { warn, error } = expectConsole();
  return () => [...warn.mock.calls, ...error.mock.calls].map((call) => call.map(String).join(' '));
}

describe('NowField', () => {
  it('renders nothing', () => {
    const said = expectSolidWarning();
    const { container } = render(() => <NowField name="username" />);
    expect(container).toBeEmptyDOMElement();
    expect(said()).toEqual([expect.stringContaining('UNRECOGNIZED_INSERT_VALUE')]);
  });

  it('renders nothing with all props set', () => {
    const said = expectSolidWarning();
    const { container } = render(() => (
      <NowField
        name="email"
        label="Email"
        description="Your email address"
        placeholder="user@example.com"
        readOnly
        disabled
        rows={5}
        widget="textarea"
        uiOptions={{ 'ui:help': 'help text' }}
        render={() => <div>custom</div>}
      />
    ));
    expect(container).toBeEmptyDOMElement();
    expect(said()).toEqual([expect.stringContaining('UNRECOGNIZED_INSERT_VALUE')]);
  });
});
