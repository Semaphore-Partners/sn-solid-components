import { For, type Component } from 'solid-js';

/*
 * A small highlighter for the gallery's snippets. They are short JSX and
 * object literals written for this page, so one pass with a regular expression
 * is enough; a real grammar (and the megabyte that comes with it) is not.
 */

type Kind = 'comment' | 'string' | 'tag' | 'attr' | 'keyword' | 'number' | 'punct' | 'plain';

interface Token {
  kind: Kind;
  text: string;
}

const KEYWORDS = new Set([
  'import', 'from', 'export', 'const', 'let', 'function', 'return', 'type', 'interface',
  'true', 'false', 'null', 'undefined', 'new', 'if', 'else', 'async', 'await',
]);

const SCANNER = new RegExp(
  [
    /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?\*\/)/,
    /(?<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)/,
    /(?<tag>(?<=<\/?)[A-Za-z][\w.-]*)/,
    /(?<attr>[A-Za-z_$][\w$-]*(?==(?!=|>)))/,
    /(?<number>\b\d+(?:\.\d+)?\b)/,
    /(?<word>[A-Za-z_$][\w$]*)/,
    /(?<punct>=>|[{}()[\]<>/=,;:.…])/,
  ]
    .map((r) => r.source)
    .join('|'),
  'g',
);

export function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  const push = (kind: Kind, text: string) => {
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind && kind === 'plain') prev.text += text;
    else tokens.push({ kind, text });
  };
  for (const match of code.matchAll(SCANNER)) {
    const index = match.index;
    if (index > last) push('plain', code.slice(last, index));
    const g = match.groups!;
    if (g.comment) push('comment', g.comment);
    else if (g.string) push('string', g.string);
    else if (g.tag) push('tag', g.tag);
    else if (g.attr) push('attr', g.attr);
    else if (g.number) push('number', g.number);
    else if (g.word) push(KEYWORDS.has(g.word) ? 'keyword' : 'plain', g.word);
    else push('punct', match[0]);
    last = index + match[0].length;
  }
  if (last < code.length) push('plain', code.slice(last));
  return tokens;
}

export const Highlighted: Component<{ code: string }> = (props) => (
  <For each={tokenize(props.code)}>
    {(token) => (token.kind === 'plain' ? token.text : <span class={`tok-${token.kind}`}>{token.text}</span>)}
  </For>
);
