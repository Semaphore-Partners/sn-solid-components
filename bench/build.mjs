// Builds each implementation's page on its own: node bench/build.mjs [name…]
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';

const all = ['seismic', 'solid', 'react', 'ui-solid', 'ui-react', 'sheet-solid', 'sheet-react'];
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : all;
for (const name of wanted) {
  const built = spawnSync('node_modules/.bin/vite', ['build', '--config', 'bench/vite.config.ts', '--logLevel', 'warn'], {
    stdio: 'inherit',
    env: { ...process.env, BENCH_IMPL: name },
  });
  if (built.status !== 0) process.exit(built.status ?? 1);
  const assets = `bench/dist/${name}/assets`;
  const script = readdirSync(assets).filter((file) => file.endsWith('.js'));
  const bytes = script.reduce((sum, file) => sum + statSync(`${assets}/${file}`).size, 0);
  console.log(`${name.padEnd(8)} ${(bytes / 1024).toFixed(0).padStart(6)} kB of script in ${script.length} file(s)`);
}
