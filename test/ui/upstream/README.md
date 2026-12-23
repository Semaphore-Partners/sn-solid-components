# Tests ported from @servicenow/ui-react

These are ServiceNow's own tests for `@servicenow/ui-react`, rewritten to run
against this library's `/ui`. They are kept apart from our own tests in
`test/ui` so it stays clear which behaviour ServiceNow specified and which we
did.

Source: <https://github.com/ServiceNow/ui>, `packages/react/src`, at commit
`201bb4d` (version 1.0.1, 2026-12-21). Each file here names the file it came
from.

## How a test was ported

- A test is kept when the behaviour it checks is one `/ui` is meant to share.
  Its name is kept as upstream wrote it, so the two can be compared.
- A test of something React-only (a forwarded `ref` object, `asChild`,
  `className`, a hook's re-render count) is rewritten for the Solid form of the
  same thing where there is one (`ref` callback, `as`, `class`), and left out
  where there is not. Each file lists what it left out, and why.
- A test that fails because `/ui` behaves differently is not bent to pass. It
  is marked `it.fails` with a comment saying what differs, so the difference
  stays on record until it is settled.

## What is here

The library is tested against `@servicenow/ui-sdk` 1.0.1, the version these tests were written for.

Every upstream test file under `packages/react/src` is ported except
`lib/cx.test.ts` and `icons/SpinnerIcon.test.tsx` (we have neither), and the
three that test upstream's own build and stories (`dist-css`, `dist-nowform`,
`stories/connect`). Upstream's hooks are tested through the Solid primitive
that does the same job (`hooks.<name>.test.*`); each of those files says which.

## Functional or React's own

A test of behaviour a user or a calling developer could see must run and pass,
and the library is changed when it does not. A test of something that exists
only because of React is left out, or adjusted to assert what Solid does, and
its file's header says which and why. That covers the identity of a callback
or result between renders, an options object compared by value because every
render makes a new one, a focus event "cancelled" through React's event
object, a controlled input put back by React, and a hook's `loading` and
`reload()` where Solid's read keeps what it has and `refresh` rejects.
No test here is marked `it.fails`.

Run them with `pnpm exec vitest run test/ui/upstream`. A test marked
`it.fails` is a difference from ServiceNow's behaviour that is not settled
yet: when the library changes to match, the test starts passing, Vitest
reports that as a failure, and the marker comes off.

## Licence

The upstream tests are MIT licensed:

> MIT License
>
> Copyright (c) 2026 ServiceNow, Inc.
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
