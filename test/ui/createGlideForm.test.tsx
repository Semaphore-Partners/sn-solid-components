import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createSignal, Errored, flush, isPending, Loading, refresh } from 'solid-js';
import { render } from '@solidjs/web';

const loadGlideForm = vi.hoisted(() => vi.fn());
vi.mock('@servicenow/ui-sdk', () => ({ loadGlideForm }));

import { createGlideForm, type GlideForm } from '../../src/ui/createGlideForm';
import { NowInstanceProvider } from '../../src/ui/unstyled/NowInstanceProvider';

type Form = { data: { short_description: string } };
const formOf = (text: string) => ({ data: { short_description: text } });

let dispose: (() => void) | undefined;
let host: HTMLElement;
function mount(view: () => unknown): void {
  host = document.createElement('div');
  document.body.append(host);
  dispose = render(view as never, host);
}
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  flush();
};

beforeEach(() => {
  loadGlideForm.mockReset();
});
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.replaceChildren();
});

function Summary(props: { sysId: string; expose?: (form: GlideForm) => void }) {
  const loaded = createGlideForm(() => ({ table: 'incident', sysId: props.sysId }));
  const form = loaded as unknown as () => Form;
  props.expose?.(loaded);
  return (
    <p data-pending={String(isPending(() => form()))}>{form().data.short_description}</p>
  );
}

function Page(props: { sysId: string; expose?: (form: GlideForm) => void }) {
  return (
    <Errored fallback={(error) => <p role="alert">{String((error() as Error).message)}</p>}>
      <Loading fallback={<p>Loading…</p>}>
        <Summary sysId={props.sysId} expose={props.expose} />
      </Loading>
    </Errored>
  );
}

describe('createGlideForm', () => {
  it('waits under Loading, then shows the record', async () => {
    loadGlideForm.mockResolvedValue(formOf('Printer on fire'));
    mount(() => <Page sysId="a" />);
    expect(host.textContent).toBe('Loading…');
    await settle();
    expect(host.textContent).toBe('Printer on fire');
    expect(loadGlideForm).toHaveBeenCalledTimes(1);
    expect(loadGlideForm).toHaveBeenCalledWith({ table: 'incident', sysId: 'a' });
  });

  it('sends a failed load to Errored', async () => {
    loadGlideForm.mockRejectedValue(new Error('No access'));
    mount(() => <Page sysId="a" />);
    await settle();
    expect(host.querySelector('[role=alert]')!.textContent).toBe('No access');
  });

  it('loads the other record when the request changes, keeping the first on screen meanwhile', async () => {
    let release!: (form: unknown) => void;
    loadGlideForm
      .mockResolvedValueOnce(formOf('First'))
      .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const [sysId, setSysId] = createSignal('a');
    mount(() => <Page sysId={sysId()} />);
    await settle();

    setSysId('b');
    await settle();
    expect(loadGlideForm).toHaveBeenLastCalledWith({ table: 'incident', sysId: 'b' });
    expect(host.textContent).toBe('First');
    expect(host.querySelector('p')!.dataset.pending).toBe('true');

    release(formOf('Second'));
    await settle();
    expect(host.textContent).toBe('Second');
    expect(host.querySelector('p')!.dataset.pending).toBe('false');
  });

  it('asks again on refresh', async () => {
    loadGlideForm.mockResolvedValueOnce(formOf('Before')).mockResolvedValueOnce(formOf('After'));
    let form!: GlideForm;
    mount(() => <Page sysId="a" expose={(f) => (form = f)} />);
    await settle();
    expect(host.textContent).toBe('Before');

    refresh(form);
    await settle();
    expect(loadGlideForm).toHaveBeenCalledTimes(2);
    expect(host.textContent).toBe('After');
  });

  it('uses the nearest provider\'s instance, unless the request names its own', async () => {
    loadGlideForm.mockResolvedValue(formOf('x'));
    const provided = { baseUrl: 'https://one.example' };
    const own = { baseUrl: 'https://two.example' };
    function Own() {
      const form = createGlideForm(() => ({ table: 'incident', sysId: 'b', instance: own })) as unknown as () => Form;
      return <p>{form().data.short_description}</p>;
    }
    mount(() => (
      <NowInstanceProvider instance={provided}>
        <Loading fallback="…">
          <Summary sysId="a" />
          <Own />
        </Loading>
      </NowInstanceProvider>
    ));
    await settle();
    expect(loadGlideForm).toHaveBeenCalledWith({ table: 'incident', sysId: 'a', instance: provided });
    expect(loadGlideForm).toHaveBeenCalledWith({ table: 'incident', sysId: 'b', instance: own });
  });
});
