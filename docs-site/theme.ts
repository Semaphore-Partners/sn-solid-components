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

type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> };
};

/**
 * Runs `update`, cross-fading the page from before it to after it where the
 * browser can. A transition on each colour would not do: the demos draw in
 * their own roots, and a fade of the whole picture takes them along.
 */
function crossfade(update: () => void) {
  const doc = document as TransitionDocument;
  if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  // For the length of the fade, so styles.css can time this one alone.
  const root = document.documentElement;
  root.classList.add('theme-fade');
  doc.startViewTransition
    .call(doc, update)
    .finished.catch(() => {})
    .finally(() => root.classList.remove('theme-fade'));
}

/** Call once from the root component: keeps <html data-theme> in step. */
export function applyTheme() {
  let first = true;
  createEffect(resolvedTheme, (theme) => {
    const set = () => {
      document.documentElement.dataset.theme = theme;
    };
    // The page opens in its theme; only a change is a fade.
    if (first) set();
    else crossfade(set);
    first = false;
  });
}
