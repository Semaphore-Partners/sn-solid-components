import { createEffect, createSignal } from 'solid-js';

export type ThemePreference = 'auto' | 'light' | 'dark';

const STORAGE_KEY = 'gallery-theme';
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function stored(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === 'light' || value === 'dark') return value;
  } catch {
    // Storage can be blocked; the preference then lasts for the visit.
  }
  return 'auto';
}

const [preference, setPreference] = createSignal<ThemePreference>(stored());
const [systemIsDark, setSystemIsDark] = createSignal(systemDark.matches);

systemDark.addEventListener('change', (e) => setSystemIsDark(e.matches));

export { preference };

/** The theme on screen: the preference, with "auto" resolved against the system. */
export const resolvedTheme = () =>
  preference() === 'auto' ? (systemIsDark() ? 'dark' : 'light') : preference();

export function chooseTheme(next: ThemePreference) {
  setPreference(next);
  try {
    if (next === 'auto') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // See stored().
  }
}

/** Call once from the root component: keeps <html data-theme> in step. */
export function applyTheme() {
  createEffect(resolvedTheme, (theme) => {
    document.documentElement.dataset.theme = theme;
  });
}
