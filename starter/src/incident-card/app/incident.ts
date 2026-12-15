// The two Table API calls the card makes. Each returns a promise, which is all
// Solid needs: a memo that returns one is an async read, and an action waits
// on one.

declare global {
  interface Window {
    g_ck?: string;
  }
}

export interface Incident {
  number: string;
  short_description: string;
  sys_updated_on: string;
}

const url = (sysId: string) => `/api/now/table/incident/${sysId}`;

async function send<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-UserToken': window.g_ck ?? '' },
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return (await response.json()).result;
}

export const getIncident = (sysId: string) =>
  send<Incident>(`${url(sysId)}?sysparm_fields=number,short_description,sys_updated_on`);

export const addWorkNote = (sysId: string, text: string) =>
  send<Incident>(url(sysId), { method: 'PATCH', body: JSON.stringify({ work_notes: text }) });
