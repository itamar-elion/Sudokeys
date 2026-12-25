# How work gets into this repository

`dev` is the main line. It should always build. Nothing is committed to it directly: every change comes in
through a pull request.

| Branch | For |
|---|---|
| `feature/<name>` | something new |
| `fix/<name>` | a bug |
| `chore/<name>` | tooling, dependencies, release chores |
| `docs/<name>` | documentation only |
| `release/<version>` | what a store build was made from, kept for good |

- Start from an up-to-date `dev`. One topic per branch, lowercase names with hyphens.
- Run `npm test` and `npm run build` before opening the pull request, read the whole diff, and wait for the
  checks to pass. Then squash and merge, and delete the branch.
- The version in `package.json` goes up only on a release.
- Commit subjects are short and in the imperative. Never commit keys, `.env` files or personal data.
- English is the source for text the player sees. A change to it brings Hebrew along (`src/i18n.ts`).
- The owner's name stays out of addresses, project names, pages and app identifiers.
