import { describe } from 'vitest';
import { flush } from 'solid-js';
import type { InstanceOptions } from '@servicenow/ui-sdk';

/**
 * A real instance for the live tests. They are skipped unless these are set:
 *
 *   SN_LIVE_URL    https://<instance>.service-now.com
 *   SN_LIVE_TOKEN  an OAuth access token for it
 *   SN_LIVE_SYS_ID an incident's sys_id
 */
// The repo has no Node types; this is the one place that reads the environment.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
export const { SN_LIVE_URL, SN_LIVE_TOKEN, SN_LIVE_SYS_ID } = env;
export const live = SN_LIVE_URL && SN_LIVE_TOKEN && SN_LIVE_SYS_ID ? describe : describe.skip;

// jsdom's own request layer enforces the browser's cross-origin rules, so the
// requests go through Node's fetch, as an app outside an instance would send
// them through its own client.
export const instance: InstanceOptions = {
  baseUrl: SN_LIVE_URL,
  getAuthHeaders: () => ({ Authorization: `Bearer ${SN_LIVE_TOKEN}` }),
  httpClient: {
    async request(url, method, options) {
      const query = new URLSearchParams(
        Object.entries(options.params ?? {}).map(([key, value]) => [key, String(value)]),
      ).toString();
      const response = await fetch(query ? `${url}?${query}` : url, {
        method,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...(options.headers as Record<string, string>),
        },
        body: options.data === undefined ? undefined : JSON.stringify(options.data),
      });
      // A delete answers 204 with nothing in it.
      const body = await response.text();
      if (!response.ok) {
        // As the sdk's own client reports it, with the instance's answer:
        // that is where a refusal says why.
        let data: unknown;
        try {
          data = JSON.parse(body);
        } catch {
          data = body;
        }
        throw Object.assign(new Error(`Request failed with status code ${response.status}`), {
          name: 'SnHttpError',
          status: response.status,
          response: { status: response.status, data },
        });
      }
      return { data: body ? JSON.parse(body) : undefined, status: response.status };
    },
  },
};

export async function until(done: () => boolean, ms = 20_000): Promise<void> {
  const end = Date.now() + ms;
  while (!done() && Date.now() < end) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  flush();
}
