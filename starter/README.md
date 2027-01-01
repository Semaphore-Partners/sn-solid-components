# Workspace component starter

A ServiceNow workspace component written in SolidJS with
[`sn-solid-components`](https://semaphore-partners.github.io/sn-solid-components/),
built and deployed with `now-cli` directly. No `snc` is needed.

```sh
npx degit Semaphore-Partners/sn-solid-components/starter incident-card
cd incident-card
npm install
npx now-sdk auth --add https://<instance>.service-now.com --type oauth --alias dev
npm run develop     # local preview, /api proxied to the instance
npm run deploy      # write the component to the instance
```

The project is what `now-cli project` scaffolds, plus:

| File | What it is |
|---|---|
| `src/incident-card/index.js` | The shell the platform sees, registered with `createCustomElement` |
| `src/incident-card/app/` | The Solid app and the element that mounts it |
| `vite.config.ts` | Builds the Solid app into `src/incident-card/lib/app.js`, which the shell imports |
| `scripts/now-cli.mjs` | Runs `now-cli` signed in as a `now-sdk` login |
| `scripts/snc-shim/snc` | Answers the one question `now-cli` asks of `snc` |

Before you deploy, replace `acme` with your instance's vendor code in the
component's tag (`x-acme-incident-card`), the scope (`x_acme_card`) and the
package (`@acme/incident-card`), wherever they appear. The code is the system
property `glide.appcreator.company.code`. An instance refuses a deploy whose
tag does not start with `x-<code>-` or `<code>-`. The local preview does not
check.

The scripts name the `now-sdk` login `dev`; change it in `package.json` if
yours has another name.

Tested with `@servicenow/cli` 30.2.0 and `@servicenow/sdk` 4.14.2 on Node 22
and 24; `deploy` was run against an Australia instance. TypeScript stays on 5:
the CLI's type checker fails with 6.

The guide has the reasoning behind each piece:
<https://semaphore-partners.github.io/sn-solid-components/seismic.html#workspace>
