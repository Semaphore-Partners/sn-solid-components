/*
 * Ported from @servicenow/ui-react (MIT), packages/react/src/widgets/Image.test.tsx
 * at 201bb4d. See ./README.md.
 *
 * Changed for Solid: nothing but `render(() => …)`. Like upstream's, this one
 * draws the field through a whole `NowForm`.
 * Left out: nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from './harness';

const sdk = vi.hoisted(() => ({ fetchAttachment: vi.fn() }));
vi.mock('@servicenow/ui-sdk', async (original) => ({ ...(await original<object>()), ...sdk }));

import { NowForm } from '../../../src/ui/unstyled/NowForm';
import type { JSONSchema } from '../../../src/ui/unstyled/NowForm';

const { fetchAttachment } = sdk;

const schema: JSONSchema = {
  type: 'object',
  properties: {
    photo: {
      type: 'string',
      title: 'Photo',
      readOnly: true,
      'x-snc-internal-type': 'user_image',
    } as JSONSchema,
  },
};

const { createObjectURL, revokeObjectURL } = URL;

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
  fetchAttachment.mockReset();
});

describe('user_image field', () => {
  it('shows the attachment as an image', async () => {
    fetchAttachment.mockResolvedValue(new Blob(['x']));
    render(() => <NowForm schema={schema} data={{ photo: 'att1' }} />);
    expect(await screen.findByRole('img', { name: 'Photo' })).toHaveAttribute('src', 'blob:photo');
    expect(fetchAttachment).toHaveBeenCalledWith('att1', expect.anything());
  });

  it('shows the image on a display-mode form', async () => {
    fetchAttachment.mockResolvedValue(new Blob(['x']));
    render(() => <NowForm schema={schema} data={{ photo: 'att1' }} mode="display" />);
    expect(await screen.findByRole('img', { name: 'Photo' })).toBeInTheDocument();
  });

  it('shows a placeholder when the field is empty', () => {
    render(() => <NowForm schema={schema} data={{}} />);
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(fetchAttachment).not.toHaveBeenCalled();
  });

  it("shows a placeholder when the attachment can't be loaded", async () => {
    fetchAttachment.mockRejectedValue(new Error('404'));
    render(() => <NowForm schema={schema} data={{ photo: 'gone' }} />);
    await waitFor(() => expect(fetchAttachment).toHaveBeenCalled());
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });
});
