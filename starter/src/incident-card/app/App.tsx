import {
  action,
  createMemo,
  createOptimistic,
  createSignal,
  Errored,
  Loading,
  refresh,
  Show,
} from 'solid-js';
import { Button, Input } from '@semaphore-partners/sn-solid-components';
import { addWorkNote, getIncident } from './incident';

export default function App(props: { sysId: string }) {
  return (
    <Show when={props.sysId} fallback={<p>Choose an incident for this card.</p>}>
      <Errored fallback={(error) => <p>Could not load the incident: {String(error())}</p>}>
        <Loading fallback={<p>Loading…</p>}>
          <IncidentNote sysId={props.sysId} />
        </Loading>
      </Errored>
    </Show>
  );
}

function IncidentNote(props: { sysId: string }) {
  // A memo that returns a promise is an async read. It asks again when sysId
  // changes, and the <Loading> above covers the first wait.
  const incident = createMemo(() => getIncident(props.sysId));

  const [note, setNote] = createSignal('');
  // True from the click until the action settles, then false again by itself.
  const [saving, setSaving] = createOptimistic(false);

  const [problem, setProblem] = createSignal('');

  const addNote = action(function* (text: string) {
    setSaving(true);
    setProblem('');
    try {
      yield addWorkNote(props.sysId, text);
    } catch (error) {
      setProblem(`The note was not added: ${String(error)}`);
      return;
    }
    setNote('');
    refresh(incident); // show what the instance now holds
  });

  return (
    <>
      <h2>
        {incident().number}: {incident().short_description}
      </h2>
      <p>Updated {incident().sys_updated_on}</p>
      <Input label="Work note" value={note()} onValueSet={({ value }) => setNote(value)} />
      <Button
        label={saving() ? 'Adding…' : 'Add note'}
        variant="primary"
        disabled={saving() || !note()}
        onClicked={() => addNote(note())}
      />
      <Show when={problem()}>
        <p role="alert">{problem()}</p>
      </Show>
    </>
  );
}
