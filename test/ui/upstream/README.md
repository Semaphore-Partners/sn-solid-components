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
