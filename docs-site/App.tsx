import { createMemo, createSignal, For, onSettled, Show, type Component } from 'solid-js';
import type { Category, Demo } from './demos';
import type { Block, Chart, GuideSection } from './guide';
import { Highlighted } from './highlight';
import { applyTheme, chooseTheme, preference, type ThemePreference } from './theme';

const MAX_LOG = 5;

/** One of the site's two pages: the Solid components of `/ui`, or the Seismic wrappers. */
export interface Site {
  /** Which page this is, for the switch in the sidebar and for its styles. */
  id: 'horizon' | 'ui';
  /** Under the name in the sidebar. */
  tagline: string;
  /** The paragraphs under the page's title. */
  intro: string[];
  guide: GuideSection[];
  categories: Category[];
}

const PAGES: { id: Site['id']; label: string; title: string; href: string }[] = [
  { id: 'ui', label: 'Solid', title: "Solid components that mirror ServiceNow's ui-react", href: './' },
  { id: 'horizon', label: 'Seismic', title: 'Wrappers for the Seismic elements an instance ships', href: './seismic.html' },
];

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Guide text and notes mark code with backticks; show those runs as code. A short name stays on one line. */
const Inline: Component<{ text: string }> = (props) => (
  <For each={props.text.split('`').map((text, i) => ({ text, code: i % 2 === 1 }))}>
    {(part) => (part.code ? <code class={{ short: part.text.length <= 28 }}>{part.text}</code> : part.text)}
  </For>
);

const Note: Component<{ text: string }> = (props) => (
  <p class="note">
    <Inline text={props.text} />
  </p>
);

const CodeBlock: Component<{ code: string }> = (props) => {
  const [copied, setCopied] = createSignal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.code);
    } catch {
      return; // Clipboard access denied: leave the label alone rather than claim a copy.
    }
    setCopied(true);
    clearTimeout(timer);
    timer = setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div class="code">
      <button type="button" class="copy" data-copied={copied() ? '' : undefined} onClick={copy} aria-live="polite">
        {copied() ? 'Copied' : 'Copy'}
      </button>
      <pre tabindex="0">
        <code>
          <Highlighted code={props.code} />
        </code>
      </pre>
    </div>
  );
};

const DemoSection: Component<{ demo: Demo }> = (props) => {
  const [events, setEvents] = createSignal<string[]>([]);
  const log = (name: string, payload: unknown) => {
    let detail: string;
    try {
      detail = JSON.stringify(payload);
    } catch {
      detail = String(payload);
    }
    if (detail && detail.length > 120) detail = detail.slice(0, 120) + '…';
    setEvents((prev) => [`${name} → ${detail}`, ...prev].slice(0, MAX_LOG));
  };

  return (
    <section class="demo" id={props.demo.id}>
      <div class="demo-head">
        <h3>
          <a href={`#${props.demo.id}`}>{props.demo.title}</a>
        </h3>
        <code class="tag">{props.demo.tag}</code>
      </div>
      <Show when={props.demo.note}>
        <Note text={props.demo.note!} />
      </Show>
      <div class="frame">
        <Show when={props.demo.render}>
          <div class="stage">{props.demo.render!(log)}</div>
        </Show>
        <CodeBlock code={props.demo.code} />
        <Show when={props.demo.render && props.demo.hasEvents !== false}>
          <div class="events">
            <span class="events-label">Events</span>
            <Show
              when={events().length > 0}
              fallback={<span class="events-empty">Use the component above to see what it sends.</span>}
            >
              <ol>
                <For each={events()}>{(e) => <li>{e}</li>}</For>
              </ol>
            </Show>
          </div>
        </Show>
      </div>
    </section>
  );
};

const SERIES = { solid: 'Solid', react: 'React' };
const number = new Intl.NumberFormat('en');

/*
 * Bars from one zero. Every bar carries its name and its number as text, so
 * the figure reads without colour and without the bars.
 */
const BarChart: Component<{ chart: Chart }> = (props) => {
  const amount = (value: number) => `${number.format(value)} ${props.chart.suffix}`;
  const max = Math.max(...props.chart.groups.flatMap((group) => group.bars.map((bar) => bar.value)));
  return (
    <figure class="chart">
      <figcaption>
        <strong>{props.chart.title}</strong>
        {/* Every measure charted here is a cost. */}
        <span>{props.chart.unit}. Shorter is better.</span>
      </figcaption>
      <For each={props.chart.groups}>
        {(group) => (
          <div class="chart-group" role="group" aria-label={group.label}>
            <p class="chart-group-label">{group.label}</p>
            <For each={group.bars}>
              {(bar) => (
                <div class="chart-row" title={`${bar.name} (${SERIES[bar.series]}): ${amount(bar.value)}`}>
                  <span class="chart-name">
                    {bar.name} <span class="chart-series">{SERIES[bar.series]}</span>
                  </span>
                  <span class="chart-track" aria-hidden="true">
                    <span class={`chart-bar ${bar.series}`} style={{
                        width: `${(bar.value / max) * 100}%`,
                        // The gradient is as wide as the longest bar, so each bar shows as much of it as it has earned.
                        'background-size': `${(max / bar.value) * 100}% 100%`,
                      }}
                    />
                    <span class="chart-value">{amount(bar.value)}</span>
                  </span>
                  <span class="chart-value-text">{amount(bar.value)}</span>
                </div>
              )}
            </For>
          </div>
        )}
      </For>
    </figure>
  );
};

const GuideBlock: Component<{ block: Block }> = (props) => {
  const b = props.block;
  if ('chart' in b) return <BarChart chart={b.chart} />;
  if ('code' in b) {
    return (
      <div class="frame">
        <CodeBlock code={b.code} />
      </div>
    );
  }
  if ('table' in b) {
    return (
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <For each={b.table.head}>{(cell) => <th scope="col">{cell}</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={b.table.rows}>
              {(row) => (
                <tr>
                  <th scope="row">{row[0]}</th>
                  <For each={row.slice(1)}>
                    {(cell) => (
                      <td>
                        <Inline text={cell} />
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    );
  }
  if ('list' in b) {
    return (
      <ul>
        <For each={b.list}>
          {(item) => (
            <li>
              <Inline text={item} />
            </li>
          )}
        </For>
      </ul>
    );
  }
  return (
    <p>
      <Inline text={b.p} />
    </p>
  );
};

const GuideArticle: Component<{ section: GuideSection }> = (props) => (
  <section class="demo guide" id={props.section.id}>
    <div class="demo-head">
      <h3>
        <a href={`#${props.section.id}`}>{props.section.title}</a>
      </h3>
    </div>
    <For each={props.section.blocks}>{(block) => <GuideBlock block={block} />}</For>
  </section>
);

const ThemeSwitch: Component = () => (
  <fieldset class="theme-switch track" style={{ '--at': THEMES.findIndex((t) => t.value === preference()) }}>
    <legend>Theme</legend>
    <For each={THEMES}>
      {(t) => (
        <label>
          <input
            type="radio"
            name="theme"
            value={t.value}
            checked={preference() === t.value}
            onChange={() => chooseTheme(t.value)}
          />
          <span>{t.label}</span>
        </label>
      )}
    </For>
    <span class="thumb" aria-hidden="true" />
  </fieldset>
);

export const App: Component<{ site: Site }> = (props) => {
  applyTheme();
  // A page is one site from load to unload.
  const { guide, categories, id: siteId, tagline, intro } = props.site;

  const [query, setQuery] = createSignal('');
  const [current, setCurrent] = createSignal('');
  const [navOpen, setNavOpen] = createSignal(false);

  // The sidebar lists the guide first, then the components by category.
  const nav = [
    { title: 'Guide', items: guide.map((g) => ({ id: g.id, title: g.title, tag: '', live: true })) },
    ...categories.map((cat) => ({
      title: cat.title,
      items: cat.demos.map((d: Demo) => ({ id: d.id, title: d.title, tag: d.tag, live: !!d.render })),
    })),
  ];
  const visible = createMemo(() => {
    const q = query().trim().toLowerCase();
    return nav
      .map((group) => ({
        title: group.title,
        items: group.items.filter(
          (item) => !q || item.title.toLowerCase().includes(q) || item.tag.toLowerCase().includes(q),
        ),
      }))
      .filter((group) => group.items.length > 0);
  });

  // Mark the section being read in the sidebar.
  onSettled(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: '-10% 0px -75% 0px' },
    );
    document.querySelectorAll('section.demo').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  });

  return (
    <div class="layout" data-site={siteId}>
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-id">
            <img class="brand-logo on-light" src={`${import.meta.env.BASE_URL}logo-on-light.png`} alt="Semaphore Partners" />
            <img class="brand-logo on-dark" src={`${import.meta.env.BASE_URL}logo-on-dark.png`} alt="Semaphore Partners" />
            <div>
              <a href="#top" class="brand-name">sn-solid-components</a>
              <p>{tagline}</p>
            </div>
          </div>
          <a
            class="repo-link"
            href="https://github.com/Semaphore-Partners/sn-solid-components"
            aria-label="Source on GitHub"
            title="Source on GitHub"
          >
            <svg viewBox="0 0 16 16" width="22" height="22" aria-hidden="true" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
          </a>
        </div>
        <div
          class="pages track"
          role="navigation"
          aria-label="Libraries"
          style={{ '--at': PAGES.findIndex((page) => page.id === siteId) }}
        >
          <For each={PAGES}>
            {(page) => (
              <a href={page.href} title={page.title} aria-current={page.id === siteId ? 'page' : undefined}>
                {page.label}
              </a>
            )}
          </For>
          <span class="thumb" aria-hidden="true" />
        </div>
        <ThemeSwitch />
        <button
          type="button"
          class="nav-toggle"
          aria-expanded={navOpen() ? 'true' : 'false'}
          aria-controls="gallery-nav"
          onClick={() => setNavOpen((open) => !open)}
        >
          {navOpen() ? 'Hide contents' : 'Browse contents'}
        </button>
        <nav id="gallery-nav" class={{ open: navOpen() }} aria-label="Contents">
          <input
            type="search"
            name="filter"
            class="filter"
            placeholder="Find a page or component"
            aria-label="Find a page or component"
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
          <For each={visible()} fallback={<p class="nav-empty">Nothing matches “{query()}”.</p>}>
            {(cat) => (
              <>
                <h2>{cat.title}</h2>
                <ul>
                  <For each={cat.items}>
                    {(d) => (
                      <li>
                        <a
                          href={`#${d.id}`}
                          class={{ 'docs-only': !d.live }}
                          aria-current={current() === d.id ? 'location' : undefined}
                          onClick={() => setNavOpen(false)}
                        >
                          {d.title}
                        </a>
                      </li>
                    )}
                  </For>
                </ul>
              </>
            )}
          </For>
        </nav>
      </aside>
      <main class="content" id="top">
        <header class="intro">
          <h1>sn-solid-components</h1>
          <For each={intro}>
            {(paragraph) => (
              <p>
                <Inline text={paragraph} />
              </p>
            )}
          </For>
        </header>
        <h2 class="category">Guide</h2>
        <For each={guide}>{(section) => <GuideArticle section={section} />}</For>
        <For each={categories}>
          {(cat) => (
            <>
              <h2 class="category">{cat.title}</h2>
              <For each={cat.demos}>{(d) => <DemoSection demo={d} />}</For>
            </>
          )}
        </For>
      </main>
    </div>
  );
};
