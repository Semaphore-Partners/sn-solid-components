import { createSignal } from 'solid-js';
import { Button, Input } from '@semaphore-partners/sn-solid-components';

declare global {
  interface Window {
    g_ck?: string;
  }
}

export default function App(props: { sysId: string }) {
  const [note, setNote] = createSignal('');

  const save = async () => {
    await fetch(`/api/now/table/incident/${props.sysId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-UserToken': window.g_ck ?? '' },
      body: JSON.stringify({ work_notes: note() }),
    });
    setNote('');
  };

  return (
    <>
      <Input label="Work note" value={note()} onValueSet={({ value }) => setNote(value)} />
      <Button label="Add note" variant="primary" disabled={!props.sysId} onClicked={save} />
    </>
  );
}
