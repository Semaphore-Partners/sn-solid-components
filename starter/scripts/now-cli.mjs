#!/usr/bin/env node
// Runs this project's own now-cli (@servicenow/cli) against an instance,
// signed in as a now-sdk login: a fresh OAuth access token from now-sdk's
// credential store, passed as now-cli's --oAuthToken. No snc, no snc profile,
// no stored password.
//
//   node scripts/now-cli.mjs <alias> <command> [args…]
//   node scripts/now-cli.mjs dev develop --open
//   node scripts/now-cli.mjs dev deploy
//
// Add a login with: npx now-sdk auth --add https://<instance> --type oauth --alias dev
//
// now-cli takes credentials only as arguments, so the token is on its command
// line while it runs. It is a short-lived access token, and this script never
// prints it. --loginHost and --oAuthToken are not in now-cli's help: check
// them when you upgrade @servicenow/cli.
import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [alias, ...args] = process.argv.slice(2);
if (!alias || args.length === 0) {
  console.error('usage: node scripts/now-cli.mjs <alias> <command> [args…]');
  process.exit(2);
}

const require = createRequire(import.meta.url);
// now-sdk's own credential API, which refreshes an expired token. It lives in
// @servicenow/sdk-cli, a dependency of the SDK, so it is resolved from where
// the SDK really is (pnpm does not link it into this project's node_modules).
const sdk = realpathSync(fileURLToPath(new URL('../node_modules/@servicenow/sdk', import.meta.url)));
const { getCredentials } = createRequire(join(sdk, 'package.json'))('@servicenow/sdk-cli/dist/auth');
const cred = await getCredentials(alias).catch(() => null);
if (!cred?.instanceUrl || !cred?.access_token) {
  console.error(`No now-sdk login named "${alias}" with an OAuth token (check: npx now-sdk auth --list).`);
  process.exit(2);
}

const cli = require.resolve('@servicenow/cli/dist/servicenow-cli.min.js');
const child = spawn(
  process.execPath,
  [cli, ...args, `--loginHost=${cred.instanceUrl.replace(/\/$/, '')}`, `--oAuthToken=${cred.access_token}`],
  {
    stdio: 'inherit',
    // now-cli exits unless an snc answers its version check: a stand-in that
    // answers only that (scripts/snc-shim/snc)
    env: { ...process.env, PATH: fileURLToPath(new URL('snc-shim', import.meta.url)) + delimiter + process.env.PATH },
  },
);
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 1)));
