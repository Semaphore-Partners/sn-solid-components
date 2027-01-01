// Prints result sets side by side: node bench/report.mjs <results.json>…
// Each file holds an array of the runner's results, one per implementation.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function report(results) {
  const names = results.map((result) => result.implementation);
  const scenarios = results[0].scenarios.map((scenario) => scenario.name);
  const width = Math.max(16, ...names.map((name) => name.length + 2));
  const cell = (text) => String(text).padStart(width);
  const table = (title, field) => [
    `${title.padEnd(16)}${names.map(cell).join('')}`,
    ...scenarios.map((name) => `${name.padEnd(16)}${results.map((result) => cell(result.scenarios.find((s) => s.name === name)?.[field] ?? '-')).join('')}`),
  ];
  const lines = [...table('to paint, ms', 'median'), ''];
  // The middle half of the runs, where a result set holds it (run.mjs writes it).
  if (results[0].scenarios[0].low != null) {
    lines.push(
      `${'middle half, ms'.padEnd(16)}${names.map(cell).join('')}`,
      ...scenarios.map((name) => `${name.padEnd(16)}${results.map((result) => { const s = result.scenarios.find((each) => each.name === name); return cell(s ? `${s.low}-${s.high}` : '-'); }).join('')}`),
      '',
    );
  }
  lines.push(...table('call+layout, ms', 'workMedian'), '');
  const extra = (title, field) => results.some((result) => result[field] != null) && lines.push(`${title.padEnd(16)}${results.map((result) => cell(result[field] ?? 'n/a')).join('')}`);
  lines.push(`${'heap MB'.padEnd(16)}${results.map((result) => cell(result.heapWithRowsMb ?? 'n/a')).join('')}`);
  extra('heap empty MB', 'heapEmptyMb');
  extra('page MB', 'pageWithRowsMb');
  extra('elements', 'elements');
  if (results.some((result) => result.scriptKb)) {
    lines.push(`${'script kB'.padEnd(16)}${results.map((result) => cell(result.scriptKb ?? 'n/a')).join('')}`);
  }
  return lines.join('\n');
}

// Compared as addresses: a folder with a space in its name is written %20 in one and not the other.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const file of process.argv.slice(2)) {
    const results = JSON.parse(readFileSync(file, 'utf8'));
    const { options, where, when } = results[0];
    console.log(`\n${file}\n${where}, ${when}, ${options.runs} runs after ${options.warmup} warm-up, ${options.rows} buttons, ${options.formRows} form rows`);
    console.log(report(results));
  }
}
