import type { JSX } from '@solidjs/web';
import type { LoadGlideFormResult, WidgetContext } from '@servicenow/ui-sdk';

/** A JSON Schema (draft 7), as `@servicenow/ui-sdk` types it. */
export type JSONSchema = LoadGlideFormResult['schema'];

/**
 * Draws one field. `ctx` is live: its `value`, `ui`, `errors` and the rest
 * are getters, so read them where they are used (in JSX, or through the
 * sdk's `labelOf(ctx)`, `isReadOnly(ctx)` and friends) and the widget
 * follows the form. A widget runs once; don't copy `ctx.value` into a
 * variable at the top of it.
 */
export type Widget = (ctx: WidgetContext) => JSX.Element;
