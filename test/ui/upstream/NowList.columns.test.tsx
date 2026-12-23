/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/components/NowList.test.tsx
 * at 201bb4d: its "table mode edit columns" block. See ./README.md, and
 * ./NowList.test.tsx for how the loader stands in for upstream's mocked
 * `useGlideList` hook.
 *
 * Changed for Solid: upstream's hook hands the list a `reload` the tests spy
 * on; ours reloads by asking the loader again, so "reload was called once"
 * is "the loader was asked again" and "reload was not called" is "the loader
 * was not asked again". A `rerender` with new props is a signal read in the
 * JSX, set and flushed. Events sent with `fireEvent` are followed by `flush()`.
 * `openDialog` waits for the dialog to take focus, which ours does on the
 * animation frame after it opens (upstream's is focused by the time the click
 * returns); without the wait that late focus lands in the middle of a test.
 * Left out:
 * - "doesn't redo metaByField's fallback pass on a render that doesn't change
 *   the picked fields or their labels": it counts `JSON.parse` calls to show a
 *   React `useMemo` was not recomputed on a re-render. Our picker has no
 *   re-render to guard against and builds nothing through `JSON.parse`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { screen, userEvent, waitFor, within } from './harness';

vi.mock('@servicenow/ui-sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@servicenow/ui-sdk')>()),
  loadGlideList: vi.fn(),
  fetchListFilterChoiceOptionsBatch: vi.fn(),
  fetchAvailableColumns: vi.fn(),
  saveListColumns: vi.fn(),
}));

import { fetchAvailableColumns, saveListColumns } from '@servicenow/ui-sdk';
import { NowList } from '../../../src/ui/NowList';
import type { NowListColumn, NowListTableProps } from '../../../src/ui/NowList';
import { NowInstanceProvider } from '../../../src/ui/unstyled/NowInstanceProvider';
import { click, expectLastRequest, makeRecord, mount, requests, resetSdk, serve, settle } from './NowList.fixture';

beforeEach(resetSdk);

/* ─── table mode: edit columns ─── */

describe('NowList — table mode edit columns', () => {
  const records = [makeRecord('1', { number: { value: 'INC001', displayValue: 'INC001' } })];
  const layoutColumns = [{ name: 'number', label: 'Number', internalType: 'string', sortable: true }];

  beforeEach(() => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
    ]);
  });

  async function openDialog(extraProps: Partial<NowListTableProps> = {}) {
    await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} {...extraProps} />);
    await userEvent.click(screen.getByRole('button', { name: /edit columns/i }));
    await settle();
    // Our dialog takes focus on the animation frame after it opens. A test that
    // went straight on to click a listbox would have that focus taken from it.
    await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
    return { userEvent, dialog: within(screen.getByRole('dialog')) };
  }

  it('adds an Edit columns toolbar button', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    await mount(() => <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />);
    expect(screen.getByRole('button', { name: /edit columns/i })).toBeInTheDocument();
  });

  it('omits the Edit columns button in data mode', async () => {
    await mount(() => <NowList records={records} columns={[{ field: 'number', label: 'Number' }]} />);
    expect(screen.queryByRole('button', { name: /edit columns/i })).toBeNull();
  });

  it('moves a field from Available to Selected with the add button, and saves that order', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({ view: 'itam_workspace' });
    await dialog.findByRole('option', { name: 'Short description' });

    // "Number" is already picked, so it only shows in Selected.
    expect(
      within(dialog.getByRole('listbox', { name: 'Selected columns' })).getByRole('option', { name: 'Number' }),
    ).toBeInTheDocument();

    await userEvent.click(dialog.getByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /add to selected columns/i }));
    const before = requests();
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));
    await settle();

    expect(saveListColumns).toHaveBeenCalledWith({
      table: 'incident',
      view: 'itam_workspace',
      fields: ['number', 'short_description'],
    });
    expect(requests() - before).toBe(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("forwards the enclosing NowInstanceProvider's instance to fetchAvailableColumns and saveListColumns", async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const instance = { baseUrl: 'https://instance-a.service-now.com' };
    await mount(() => (
      <NowInstanceProvider instance={instance}>
        <NowList table="incident" columns={[{ field: 'number', label: 'Number' }]} />
      </NowInstanceProvider>
    ));
    await userEvent.click(screen.getByRole('button', { name: /edit columns/i }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: 'Short description' });

    // `NowInstanceProvider` normalizes `instance` into its own object
    // (see NowInstanceProvider.tsx), so assert on the forwarded `baseUrl`
    // rather than the exact object passed to the provider.
    expect(fetchAvailableColumns).toHaveBeenCalledWith(
      expect.objectContaining({
        table: 'incident',
        instance: expect.objectContaining({ baseUrl: instance.baseUrl }),
      }),
    );

    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));
    await settle();

    expect(saveListColumns).toHaveBeenCalledWith(
      expect.objectContaining({
        table: 'incident',
        fields: ['number'],
        instance: expect.objectContaining({ baseUrl: instance.baseUrl }),
      }),
    );
  });

  it('keeps a render-only column (no backing table field) out of the persisted save payload', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'number', label: 'Number' },
        { field: 'actions', label: 'Actions', render: () => null },
      ],
    });
    await dialog.findByRole('option', { name: 'Short description' });

    // The dialog still shows it — removing it isn't the fix here, sending
    // its (nonexistent) field name to the platform is.
    expect(
      within(dialog.getByRole('listbox', { name: 'Selected columns' })).getByRole('option', { name: 'Actions' }),
    ).toBeInTheDocument();

    const before = requests();
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));
    await settle();

    expect(vi.mocked(saveListColumns).mock.calls[0][0].fields).toEqual(['number']);
    expect(requests() - before).toBe(1);
  });

  it('moves a field back to Available with the remove button, disabling Save once nothing is picked', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    const numberOption = await dialog.findByRole('option', { name: 'Number' });
    expect(dialog.getByRole('listbox', { name: 'Selected columns' })).toContainElement(numberOption);

    await userEvent.click(numberOption);
    await userEvent.click(dialog.getByRole('button', { name: /remove from selected columns/i }));

    expect(
      within(dialog.getByRole('listbox', { name: 'Available columns' })).getByRole('option', { name: 'Number' }),
    ).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: /^save$/i })).toBeDisabled();
  });

  it('reorders the Selected list with the move up/down buttons', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'number', label: 'Number' },
        { field: 'short_description', label: 'Short description' },
        { field: 'state', label: 'State' },
      ],
    });
    await dialog.findByRole('option', { name: 'Number' });

    const selectedLabels = () =>
      within(dialog.getByRole('listbox', { name: 'Selected columns' }))
        .getAllByRole('option')
        .map((el) => el.textContent);
    expect(selectedLabels()).toEqual(['Number', 'Short description', 'State']);

    const moveUp = dialog.getByRole('button', { name: /move up/i });
    const moveDown = dialog.getByRole('button', { name: /move down/i });
    expect(moveUp).toBeDisabled();
    expect(moveDown).toBeDisabled();

    await userEvent.click(dialog.getByRole('option', { name: 'State' }));
    expect(moveUp).toBeEnabled();
    expect(moveDown).toBeDisabled();

    await userEvent.click(moveUp);
    expect(selectedLabels()).toEqual(['Number', 'State', 'Short description']);

    await userEvent.click(moveUp);
    expect(selectedLabels()).toEqual(['State', 'Number', 'Short description']);
    expect(moveUp).toBeDisabled();
    expect(moveDown).toBeEnabled();

    await userEvent.click(moveDown);
    expect(selectedLabels()).toEqual(['Number', 'State', 'Short description']);
  });

  it('disables move up/down when the search box leaves only one Selected item visible', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'alpha', label: 'Alpha', isReference: false },
      { field: 'bravo', label: 'Bravo', isReference: false },
      { field: 'charlie', label: 'Charlie', isReference: false },
      { field: 'delta', label: 'Delta', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'alpha', label: 'Alpha' },
        { field: 'bravo', label: 'Bravo' },
        { field: 'charlie', label: 'Charlie' },
        { field: 'delta', label: 'Delta' },
      ],
    });
    await dialog.findByRole('option', { name: 'Alpha' });

    // "delta" leaves exactly one Selected item visible — a lone visible
    // pick has no visible neighbor to move past, even though it does have
    // hidden ones on either side of it in the full order.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'delta');
    await userEvent.click(dialog.getByRole('option', { name: 'Delta' }));

    expect(dialog.getByRole('button', { name: /move up/i })).toBeDisabled();
    expect(dialog.getByRole('button', { name: /move down/i })).toBeDisabled();
  });

  it('reorders relative to the visible order (not the hidden full order) while the search box filters Selected', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'alpha', label: 'Alpha', isReference: false },
      { field: 'bravo', label: 'Bravo', isReference: false },
      { field: 'charlie', label: 'Charlie', isReference: false },
      { field: 'delta', label: 'Delta', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'alpha', label: 'Alpha' },
        { field: 'bravo', label: 'Bravo' },
        { field: 'charlie', label: 'Charlie' },
        { field: 'delta', label: 'Delta' },
      ],
    });
    await dialog.findByRole('option', { name: 'Alpha' });

    const selectedLabels = () =>
      within(dialog.getByRole('listbox', { name: 'Selected columns' }))
        .getAllByRole('option')
        .map((el) => el.textContent);

    // "r" hides Alpha and Delta, leaving Bravo and Charlie visible (in that
    // order) — Bravo has no visible predecessor, so only "move down" should
    // be enabled.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'r');
    expect(selectedLabels()).toEqual(['Bravo', 'Charlie']);
    await userEvent.click(dialog.getByRole('option', { name: 'Bravo' }));
    expect(dialog.getByRole('button', { name: /move up/i })).toBeDisabled();
    expect(dialog.getByRole('button', { name: /move down/i })).toBeEnabled();

    await userEvent.click(dialog.getByRole('button', { name: /move down/i }));
    expect(selectedLabels()).toEqual(['Charlie', 'Bravo']);

    // Clearing the search reveals the hidden Alpha/Delta exactly where they
    // were — only Bravo and Charlie's relative order changed.
    await userEvent.clear(dialog.getByRole('textbox', { name: /find a column/i }));
    expect(selectedLabels()).toEqual(['Alpha', 'Charlie', 'Bravo', 'Delta']);
  });

  it('lands a moved field truly adjacent to its new visible neighbor, even with a hidden field between them', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'v1', label: 'Vis1', isReference: false },
      { field: 'h1', label: 'Hid1', isReference: false },
      { field: 'v2', label: 'Vis2', isReference: false },
      { field: 'h2', label: 'Hid2', isReference: false },
      { field: 'v3', label: 'Vis3', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'v1', label: 'Vis1' },
        { field: 'h1', label: 'Hid1' },
        { field: 'v2', label: 'Vis2' },
        { field: 'h2', label: 'Hid2' },
        { field: 'v3', label: 'Vis3' },
      ],
    });
    await dialog.findByRole('option', { name: 'Vis1' });

    const selectedLabels = () =>
      within(dialog.getByRole('listbox', { name: 'Selected columns' }))
        .getAllByRole('option')
        .map((el) => el.textContent);

    // "Vis" leaves Vis1/Vis2/Vis3 visible, with a hidden field (Hid1, Hid2)
    // wedged between each pair.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'Vis');
    expect(selectedLabels()).toEqual(['Vis1', 'Vis2', 'Vis3']);

    // Move the last visible item to the top: two clicks, past the hidden
    // field each time.
    await userEvent.click(dialog.getByRole('option', { name: 'Vis3' }));
    const moveUp = dialog.getByRole('button', { name: /move up/i });
    await userEvent.click(moveUp);
    await userEvent.click(moveUp);
    expect(selectedLabels()).toEqual(['Vis3', 'Vis1', 'Vis2']);

    // In the real (unfiltered) list, Vis3 must sit right above Vis1 — not
    // with Hid1 (or anything else) still wedged between them.
    await userEvent.clear(dialog.getByRole('textbox', { name: /find a column/i }));
    expect(selectedLabels()).toEqual(['Vis3', 'Vis1', 'Hid1', 'Vis2', 'Hid2']);
  });

  it('transfers multiple Ctrl/Cmd-selected fields at once', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.click(dialog.getByRole('option', { name: 'Short description' }));
    // user-event's click() doesn't accept a modifier-keys option; fireEvent
    // lets us set ctrlKey directly on the simulated MouseEvent.
    click(dialog.getByRole('option', { name: 'State' }), { ctrlKey: true });
    await userEvent.click(dialog.getByRole('button', { name: /add to selected columns/i }));

    const selectedBox = dialog.getByRole('listbox', { name: 'Selected columns' });
    const selectedLabels = within(selectedBox)
      .getAllByRole('option')
      .map((el) => el.textContent);
    expect(selectedLabels).toEqual(['Number', 'Short description', 'State']);

    // Both moved items stay selected in the destination — not just the
    // first — so a follow-up transfer (button or arrow key) can move the
    // whole batch back together in one action.
    expect(within(selectedBox).getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'true');
    expect(within(selectedBox).getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.click(dialog.getByRole('button', { name: /remove from selected columns/i }));
    const availableLabels = within(dialog.getByRole('listbox', { name: 'Available columns' }))
      .getAllByRole('option')
      .map((el) => el.textContent);
    expect(availableLabels).toEqual(['Short description', 'State']);
  });

  it('shift-clicks a contiguous range in the Available list', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.click(dialog.getByRole('option', { name: 'Short description' }));
    // user-event's click() doesn't accept a modifier-keys option; fireEvent
    // lets us set shiftKey directly on the simulated MouseEvent.
    click(dialog.getByRole('option', { name: 'State' }), { shiftKey: true });

    expect(dialog.getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'true');
    expect(dialog.getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shift-clicks a single field instead of ranging, once the anchor is filtered out of view', async () => {
    // "Bravo" and "Charlie" share an "r" that "Alpha" and "Delta" don't —
    // searching "r" hides the anchor ("Alpha") while leaving 2+ items
    // visible, with the clicked field ("Bravo") not last in that filtered
    // list. That combination is what exposes the bug: a stale anchor
    // resolves to index -1, and slicing from -1 up to a non-last index
    // silently produces an empty range instead of the clicked field.
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'alpha', label: 'Alpha', isReference: false },
      { field: 'bravo', label: 'Bravo', isReference: false },
      { field: 'charlie', label: 'Charlie', isReference: false },
      { field: 'delta', label: 'Delta', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Alpha' });

    // Plain click sets the range anchor to "Alpha".
    await userEvent.click(dialog.getByRole('option', { name: 'Alpha' }));

    // Search hides the anchor from the rendered items, without clearing it,
    // leaving "Bravo" (not last) and "Charlie" visible.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'r');
    expect(dialog.queryByRole('option', { name: 'Alpha' })).toBeNull();
    expect(dialog.getByRole('option', { name: 'Bravo' })).toBeInTheDocument();
    expect(dialog.getByRole('option', { name: 'Charlie' })).toBeInTheDocument();

    // Shift-clicking "Bravo" now has no valid anchor to range from — it
    // should fall back to selecting just "Bravo", not an empty slice.
    click(dialog.getByRole('option', { name: 'Bravo' }), { shiftKey: true });
    expect(dialog.getByRole('option', { name: 'Bravo' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.clear(dialog.getByRole('textbox', { name: /find a column/i }));
    expect(dialog.getByRole('option', { name: 'Bravo' })).toHaveAttribute('aria-selected', 'true');
    expect(dialog.getByRole('option', { name: 'Alpha' })).toHaveAttribute('aria-selected', 'false');
    expect(dialog.getByRole('option', { name: 'Charlie' })).toHaveAttribute('aria-selected', 'false');
    expect(dialog.getByRole('option', { name: 'Delta' })).toHaveAttribute('aria-selected', 'false');
  });

  it('navigates and selects with the keyboard (arrows, space, enter)', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });
    const available = dialog.getByRole('listbox', { name: 'Available columns' });

    await userEvent.click(available);
    await userEvent.keyboard('{ArrowDown}'); // focus + select "Short description"
    expect(dialog.getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{ArrowDown}'); // plain Arrow moves focus AND replaces the selection with "State"
    expect(dialog.getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'true');
    expect(dialog.getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'false');

    await userEvent.keyboard(' '); // Space toggles the focused option off
    expect(dialog.getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'false');
    await userEvent.keyboard(' '); // …and back on
    expect(dialog.getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}'); // extends the range back to "Short description"
    expect(dialog.getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'true');
    expect(dialog.getByRole('option', { name: 'State' })).toHaveAttribute('aria-selected', 'true');

    await userEvent.keyboard('{Enter}'); // activates the focused option ("Short description")

    expect(
      within(dialog.getByRole('listbox', { name: 'Selected columns' })).getByRole('option', {
        name: 'Short description',
      }),
    ).toBeInTheDocument();
  });

  it('scrolls the active option into view as arrow navigation moves it', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView') as unknown as ReturnType<typeof vi.fn>;
    try {
      const { userEvent, dialog } = await openDialog();
      const available = dialog.getByRole('listbox', { name: 'Available columns' });
      await within(available).findByRole('option', { name: 'Short description' });

      await userEvent.click(available);
      scrollIntoView.mockClear();
      await userEvent.keyboard('{ArrowDown}');

      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
      const scrolledOption = scrollIntoView.mock.contexts[0] as HTMLElement;
      expect(scrolledOption).toBe(within(available).getByRole('option', { name: 'Short description' }));
    } finally {
      scrollIntoView.mockRestore();
    }
  });

  it('moves focus into the destination listbox, onto the transferred item, on every transfer path', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    const available = dialog.getByRole('listbox', { name: 'Available columns' });
    const selected = dialog.getByRole('listbox', { name: 'Selected columns' });
    const activeOptionText = (listbox: HTMLElement) => {
      const id = listbox.getAttribute('aria-activedescendant');
      return id ? document.getElementById(id)?.textContent : null;
    };

    // Button click: Available -> Selected.
    await userEvent.click(await within(available).findByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /add to selected columns/i }));
    expect(document.activeElement).toBe(selected);
    expect(activeOptionText(selected)).toBe('Short description');

    // Button click: Selected -> Available (back again).
    await userEvent.click(within(selected).getByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /remove from selected columns/i }));
    expect(document.activeElement).toBe(available);
    expect(activeOptionText(available)).toBe('Short description');

    // Double-click: Available -> Selected.
    await userEvent.dblClick(within(available).getByRole('option', { name: 'Short description' }));
    expect(document.activeElement).toBe(selected);
    expect(activeOptionText(selected)).toBe('Short description');
  });

  it('transfers with ArrowRight/ArrowLeft, contextually per panel', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    const available = dialog.getByRole('listbox', { name: 'Available columns' });
    const selected = dialog.getByRole('listbox', { name: 'Selected columns' });
    await within(available).findByRole('option', { name: 'Short description' });

    // ArrowLeft in Available has nowhere to go — a no-op.
    await userEvent.click(available);
    await userEvent.keyboard('{ArrowDown}'); // focus + select "Short description"
    await userEvent.keyboard('{ArrowLeft}');
    expect(within(available).getByRole('option', { name: 'Short description' })).toBeInTheDocument();

    // ArrowRight transfers the selection to Selected, mirroring the ">" button.
    await userEvent.keyboard('{ArrowRight}');
    expect(within(selected).getByRole('option', { name: 'Short description' })).toBeInTheDocument();
    expect(within(available).queryByRole('option', { name: 'Short description' })).toBeNull();

    // ArrowRight in Selected has nowhere to go — a no-op.
    await userEvent.click(selected);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}'); // focus + select "Short description"
    await userEvent.keyboard('{ArrowRight}');
    expect(within(selected).getByRole('option', { name: 'Short description' })).toBeInTheDocument();

    // ArrowLeft transfers it back, mirroring the "<" button.
    await userEvent.keyboard('{ArrowLeft}');
    expect(within(available).getByRole('option', { name: 'Short description' })).toBeInTheDocument();
    expect(within(selected).queryByRole('option', { name: 'Short description' })).toBeNull();
  });

  it('transfers a field directly on double-click', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await userEvent.dblClick(await dialog.findByRole('option', { name: 'Short description' }));

    const selected = within(dialog.getByRole('listbox', { name: 'Selected columns' }));
    expect(selected.getByRole('option', { name: 'Short description' })).toBeInTheDocument();

    // Double-click also transfers the other way, out of Selected.
    await userEvent.dblClick(selected.getByRole('option', { name: 'Short description' }));
    expect(selected.queryByRole('option', { name: 'Short description' })).toBeNull();
    expect(
      within(dialog.getByRole('listbox', { name: 'Available columns' })).getByRole('option', {
        name: 'Short description',
      }),
    ).toBeInTheDocument();
  });

  it('fires onColumnsChange, and skips the default save when preventDefault is called', async () => {
    const onColumnsChange = vi.fn((_columns: NowListColumn[], event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    serve({ records, total: 1, columns: layoutColumns });
    const numberRender = () => null;
    const { userEvent, dialog } = await openDialog({
      columns: [{ field: 'number', label: 'Number', width: 120, render: numberRender }],
      onColumnsChange,
    });
    await userEvent.click(await dialog.findByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /add to selected columns/i }));
    const before = requests();
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));
    await settle();

    expect(onColumnsChange).toHaveBeenCalledTimes(1);
    const [newColumns] = onColumnsChange.mock.calls[0];
    // "Number" was already in `columns`, with a custom render/width — that
    // must survive, not get rebuilt into a bare {field, label}.
    expect(newColumns[0]).toMatchObject({
      field: 'number',
      width: 120,
      render: numberRender,
    });
    // "Short description" is newly picked, with no prior definition to
    // carry over.
    expect(newColumns[1]).toEqual({
      field: 'short_description',
      label: 'Short description',
    });
    expect(saveListColumns).not.toHaveBeenCalled();
    expect(requests()).toBe(before);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes without saving when Cancel is clicked', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });
    await userEvent.click(dialog.getByRole('button', { name: /cancel/i }));

    expect(saveListColumns).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('filters the Available list by the search box', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'short');

    const available = within(dialog.getByRole('listbox', { name: 'Available columns' }));
    expect(available.getByRole('option', { name: 'Short description' })).toBeInTheDocument();
    expect(available.queryByRole('option', { name: 'State' })).toBeNull();
  });

  it('shows a clear button in the search box only once it has text, and clears it on click', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    expect(dialog.queryByRole('button', { name: /clear search/i })).toBeNull();

    const search = dialog.getByRole('textbox', { name: /find a column/i });
    await userEvent.type(search, 'state');
    expect(dialog.queryByRole('option', { name: 'Short description' })).toBeNull();

    await userEvent.click(dialog.getByRole('button', { name: /clear search/i }));
    expect(search).toHaveValue('');
    expect(dialog.getByRole('option', { name: 'Short description' })).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /clear search/i })).toBeNull();
  });

  it('also filters the Selected list by the search box', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'number', label: 'Number' },
        { field: 'state', label: 'State' },
      ],
    });
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'num');

    const selected = within(dialog.getByRole('listbox', { name: 'Selected columns' }));
    expect(selected.getByRole('option', { name: 'Number' })).toBeInTheDocument();
    expect(selected.queryByRole('option', { name: 'State' })).toBeNull();
    // "num" doesn't match anything still in Available, either.
    expect(
      within(dialog.getByRole('listbox', { name: 'Available columns' })).queryByRole('option', {
        name: 'Short description',
      }),
    ).toBeNull();
  });

  it("shows 'No matching columns' (not 'No columns selected') when search filters out every picked field", async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'zzz');

    expect(
      within(dialog.getByRole('listbox', { name: 'Selected columns' })).getByText('No matching columns.'),
    ).toBeInTheDocument();
  });

  it('disables Remove and drops a pick from Selected once the search box filters it out of view', async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    const numberOption = await dialog.findByRole('option', { name: 'Number' });

    await userEvent.click(numberOption);
    const removeButton = dialog.getByRole('button', { name: /remove from selected columns/i });
    expect(removeButton).toBeEnabled();

    // The search hides "Number" from Selected without the user ever
    // clicking Remove — the stale pick should be dropped, not silently
    // carried until a click that would move nothing.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'short');
    expect(dialog.queryByRole('option', { name: 'Number' })).toBeNull();
    expect(removeButton).toBeDisabled();
  });

  it('disables Add and drops a pick from Available once the search box filters it out of view', async () => {
    vi.mocked(fetchAvailableColumns).mockResolvedValue([
      { field: 'number', label: 'Number', isReference: false },
      { field: 'short_description', label: 'Short description', isReference: false },
      { field: 'state', label: 'State', isReference: false },
    ]);
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });

    await userEvent.click(dialog.getByRole('option', { name: 'Short description' }));
    const addButton = dialog.getByRole('button', { name: /add to selected columns/i });
    expect(addButton).toBeEnabled();

    // The search hides "Short description" without the user ever clicking
    // Add — the stale pick should be dropped, not silently carried until a
    // click that would move nothing.
    await userEvent.type(dialog.getByRole('textbox', { name: /find a column/i }), 'state');
    expect(dialog.queryByRole('option', { name: 'Short description' })).toBeNull();
    expect(addButton).toBeDisabled();

    await userEvent.clear(dialog.getByRole('textbox', { name: /find a column/i }));
    expect(dialog.getByRole('option', { name: 'Short description' })).toHaveAttribute('aria-selected', 'false');
  });

  it('shows an inline error instead of the Available list when the field list fails to load', async () => {
    vi.mocked(fetchAvailableColumns).mockRejectedValue(new Error('network down'));
    serve({ records, total: 1, columns: layoutColumns });
    const { dialog } = await openDialog();

    expect(await dialog.findByText(/network down/i)).toBeInTheDocument();
    expect(dialog.queryByRole('listbox', { name: 'Available columns' })).toBeNull();
    // The Selected list doesn't depend on the fetch, so it still renders.
    expect(dialog.getByRole('listbox', { name: 'Selected columns' })).toBeInTheDocument();
  });

  it('shows an inline error and keeps the dialog open when saving fails', async () => {
    vi.mocked(saveListColumns).mockRejectedValue(new Error('save failed'));
    serve({ records, total: 1, columns: layoutColumns });
    const { userEvent, dialog } = await openDialog();
    await dialog.findByRole('option', { name: 'Short description' });
    const before = requests();
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));

    expect(await dialog.findByText(/save failed/i)).toBeInTheDocument();
    expect(requests()).toBe(before);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it("reseeds the Selected list if the consumer's columns change while the dialog is open", async () => {
    serve({ records, total: 1, columns: layoutColumns });
    const [columns, setColumns] = createSignal<NowListColumn[]>([{ field: 'number', label: 'Number' }]);
    await mount(() => <NowList table="incident" columns={columns()} />);
    await userEvent.click(screen.getByRole('button', { name: /edit columns/i }));
    const dialog = within(screen.getByRole('dialog'));
    const selected = () => within(dialog.getByRole('listbox', { name: 'Selected columns' }));
    expect(await selected().findByRole('option', { name: 'Number' })).toBeInTheDocument();

    // The consumer swaps its `columns` prop for a different field set while
    // the dialog stays open — the dialog shouldn't keep showing the stale
    // "Number" pick.
    setColumns([{ field: 'state', label: 'State' }]);
    flush();

    await waitFor(() => expect(selected().getByRole('option', { name: 'State' })).toBeInTheDocument());
    expect(selected().queryByRole('option', { name: 'Number' })).toBeNull();
  });

  /* ─── a saved selection is personalization on top of `columns` ─── */

  // The layout the platform reports back after the save, wide enough to label
  // a column the user adds from the dialog.
  const layoutWithDescription = [
    ...layoutColumns,
    { name: 'short_description', label: 'Short description', internalType: 'string', sortable: true },
  ];

  async function addDescriptionAndSave(extraProps: Partial<NowListTableProps> = {}) {
    const { userEvent, dialog } = await openDialog(extraProps);
    await userEvent.click(await dialog.findByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /add to selected columns/i }));
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));
    await settle();
    return { userEvent };
  }

  it('renders a saved selection even though `columns` names a narrower set', async () => {
    serve({ records, total: 1, columns: layoutWithDescription });
    await addDescriptionAndSave();

    expect(await screen.findByRole('columnheader', { name: 'Short description' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Number' })).toBeInTheDocument();
  });

  it('refetches the personalized field set, so a newly added column has data', async () => {
    serve({ records, total: 1, columns: layoutWithDescription });
    await addDescriptionAndSave();
    await screen.findByRole('columnheader', { name: 'Short description' });

    // Without this the request stays scoped to the original `columns`
    // fields and the new column renders permanently empty.
    expectLastRequest('incident', { fields: ['number', 'short_description'] });
  });

  it("keeps a declared column's own definition through a saved selection", async () => {
    serve({ records, total: 1, columns: layoutWithDescription });
    await addDescriptionAndSave({
      columns: [
        {
          field: 'number',
          label: 'Number',
          width: 120,
          render: () => <span>CUSTOM CELL</span>,
        },
      ],
    });
    await screen.findByRole('columnheader', { name: 'Short description' });

    // Rebuilding the picked fields as bare `{ field }` would drop the
    // consumer's renderer along with the width.
    expect(screen.getByText('CUSTOM CELL')).toBeInTheDocument();
  });

  it('drops a column the user removed, even though `columns` still names it', async () => {
    serve({ records, total: 1, columns: layoutWithDescription });
    const { userEvent, dialog } = await openDialog({
      columns: [
        { field: 'number', label: 'Number' },
        { field: 'short_description', label: 'Short description' },
      ],
    });
    const selected = within(await dialog.findByRole('listbox', { name: 'Selected columns' }));
    await userEvent.click(selected.getByRole('option', { name: 'Short description' }));
    await userEvent.click(dialog.getByRole('button', { name: /remove from selected columns/i }));
    await userEvent.click(dialog.getByRole('button', { name: /^save$/i }));

    await waitFor(() => expect(screen.queryByRole('columnheader', { name: 'Short description' })).toBeNull());
    expect(screen.getByRole('columnheader', { name: 'Number' })).toBeInTheDocument();
  });

  it('leaves `columns` in control when onColumnsChange calls preventDefault', async () => {
    serve({ records, total: 1, columns: layoutWithDescription });
    await addDescriptionAndSave({
      onColumnsChange: (_columns: unknown, event: { preventDefault: () => void }) => event.preventDefault(),
    });

    // preventDefault hands persistence *and* rendering back to the consumer,
    // so the list still shows exactly what `columns` declares.
    expect(screen.queryByRole('columnheader', { name: 'Short description' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Number' })).toBeInTheDocument();
  });
});
