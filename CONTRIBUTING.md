# Contributing

Bug reports, missing components and pull requests are welcome.

## Set up

You need Node 22.18 or newer (24 is what CI runs) and pnpm.

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm docs        # the docs site, with every wrapper running live
```

## Branches

- `main` is the Solid 2 line. New work goes here.
- `solid-1` is the Solid 1.9 line (0.1.x). It takes fixes, not features.

## Adding or changing a wrapper

1. Declare the props interface and handler types in `src/components/<Name>.tsx`
   and create the component with `createNowComponent()`. Prop names match the
   element's properties; handler names match
   `@servicenow/react-components` where that library has the component.
2. Add the event names to `src/events.ts` and export the component and its
   types from `src/index.tsx`. The public API does not shrink.
3. Add a test in `test/` that checks props arrive as properties and handlers
   receive the payload first.
4. Add an entry to `docs-site/demos.tsx` and load it in a browser. The
   ServiceNow elements validate their props at runtime and report mismatches
   in the console, which no unit test catches.

`CLAUDE.md` and `ARCHITECTURE.md` describe how the library is put together and
the Solid idioms it holds to.

## Pull requests

Keep each one to a single change, say how you checked it, and add a line to
`CHANGELOG.md` under "Unreleased". Commit subjects follow
`type: what changed` (`feat`, `fix`, `docs`, `build`, `chore`, `perf`).

## The self-adopting entries

`src/ui/adopted/` (all but `adopt.tsx`) is generated from the styled entries:
which stylesheets each imports, and what its unstyled module exports. After
adding a component, an export or a stylesheet import under `src/ui/`, run
`pnpm adopted:gen` and commit what it writes. `pnpm test` fails while they
are out of date.

## Releasing (maintainers)

Set the version in `package.json`, move the changelog's "Unreleased" lines
under it, commit, then tag and push: `git tag v<version> && git push --follow-tags`.
The Release workflow checks the tag against `package.json` and stages the
version on npm. It is not installable until you approve it with your one-time
code: `npm stage list`, then `npm stage approve <stage-id>`, or on npmjs.com.
A `v0.1.*` tag (from `solid-1`) is staged under the `solid-1` dist-tag, so
`latest` stays on Solid 2.

## Licence

Contributions are accepted under the project's [MIT licence](LICENSE).
