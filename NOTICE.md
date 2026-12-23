# Notices

`@semaphore-partners/sn-solid-components` is an independent project by
Semaphore Partners. It is not affiliated with, endorsed by or supported by
ServiceNow, Inc. ServiceNow, Now Experience and Horizon Design System are
trademarks of ServiceNow, Inc., used here only to say what this library works
with.

## Code derived from ServiceNow's React library

The component names, prop names, handler names and the event-name map in
`src/events.ts` are ported from
[`@servicenow/react-components`](https://www.npmjs.com/package/@servicenow/react-components),
which is published under the MIT License:

> MIT License
>
> Copyright (c) 2024 ServiceNow Inc.
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

## Code and styles derived from ServiceNow's UI library

The `/ui` components mirror the component names, props, markup and `ds-*`
class names of
[`@servicenow/ui-react`](https://www.npmjs.com/package/@servicenow/ui-react),
and the stylesheets in `src/ui/*.css` (published as `dist/ui/*.css`) are copied
from it unchanged. It is published under the MIT License, Copyright (c) 2026
ServiceNow, Inc., with the same terms as quoted above. The icons in
`src/ui/unstyled/icons.tsx` are from [Radix Icons](https://www.radix-ui.com/icons) (MIT,
Copyright (c) 2022 WorkOS).

## What the docs site bundles

The published package contains none of ServiceNow's code: it refers to the
`now-*` and `sn-*` elements by tag name, and the ServiceNow runtime supplies
them.

The docs site is different. To show the wrappers working without an instance
it bundles ServiceNow's public `@servicenow/now-*`, `behavior-*`, `library-*`,
`sass-*` and `ui-*` packages (MIT, Copyright (c) ServiceNow, Inc.) and the
fonts their theme ships. Its dark theme is this project's own derivation from
the light one, not a ServiceNow theme.

## Semaphore Partners' name and logo

The MIT licence covers the code. It does not grant rights to the Semaphore
Partners name or logo, which the docs site uses to identify who publishes this
project.
