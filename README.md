# Sudokeys

Sudoku where every solved box is a key. In a level it opens a lock on the way to solving the whole board.
Against the clock four of the nine boxes are always locked: finish an open box and it locks itself, while
another one opens with new digits. That can go on for ever, on any board.

There are two editions of the one game:

- **The site** has the daily challenge, which it opens with, and Endless. No levels, videos or Pro.
- **The app** has everything below. `VITE_EDITION=app npm run build` builds it. Until there is an app,
  the site opens it at `/?edition=app`, which nothing links to.

What is in it:

- **Levels:** 200 levels in 10 worlds of 20, with no countdown. Each is one sudoku with one solution, and
  the whole board has to be solved. Some of its boxes are locked: one in the first world, five in the last.
  Every finished box opens the next lock. Logic alone solves each level, so none gets stuck, and a digit
  that can't be ruled out until a lock opens is no mistake. Fewer
  mistakes earn more stars, and the solving time shows once the level is won, next to the best one so
  far. Worlds 1 and 2 follow each other. From world 3 on, a finished world is followed by a day's wait
  before the next one opens, or a video opens it at once.
- **Daily challenge:** one board a day by the player's own calendar, the same for everyone, with one
  counted attempt: as many keys as possible in 5 minutes. Keys add no time, three mistakes end it, and
  videos can't help. Boxes get harder as in Endless. A year of boards is stored, and then
  they start over.
- **Endless:** collect as many keys as you can before time runs out. Boxes get harder with
  every key up to the 18th, and a key adds less time as they do (18 seconds at first). Three
  mistakes end the run, here and in the daily challenge. The ten best runs are kept in the browser.
- **Shared tables:** today's challenge and the best Endless runs of all players, under made-up nicknames.
  The server checks every run from its moves. Players can delete their scores in the game.
- **First visit:** one marked box to finish on a practice board, which can be skipped.
- **Hints:** three per game. After that, a rewarded video gives two more. When the endless clock runs
  out, a video gives one extra minute, once per game.
- **Pro:** hidden until it can be bought (monthly, yearly, a free first week). The menu shows it once
  `store.available` in `src/purchases.ts` is true.
- **Combo and XP (app only):** the first key gives 10 XP, and each one that follows closely gives 10 more
  than the last, up to 50. A mistake, or 10 to 20 seconds without a key, takes the combo down a step. Few mistakes add
  to the total. XP never touches the shared tables.
- **Ranks and skins (app only):** XP raises the player's rank. Each rank up to the 17th opens a lock:
  a way of writing digits, then a board, in turn. Any digits go with any board, and a locked skin can
  be tried for one game. They are all in the shop, where XP is the only money. The numbers are in `src/xp.ts`, the skins and their order in `src/skins.ts`,
  their looks at the end of `src/style.css`.
- **Challenge a friend:** a link to the board an Endless run started from, and its keys (`src/duel.ts`). The first one
  sent in a day gives 100 XP in the app.
- **Sharing:** the result of any finished game goes out through the phone's share sheet, or to the
  clipboard on a computer.
- Hebrew and English, light and dark, phone and keyboard.

## Run it

```
npm install
npm run dev      # also prints an address to open from a phone on the same network
npm test
npm run build    # output in dist/
npm run boards   # makes the stored boards again; this changes every level, so only on purpose
```

## The server

The site runs on Cloudflare Pages, with a small server in `functions/` and a D1 database. Every merge into
`dev` publishes both. The game works without the server: results then stay on the device.

```
npx wrangler d1 migrations apply sudokeys --local    # once, for a local database
npm run build && npx wrangler pages dev              # the site with its server
npx wrangler d1 migrations apply sudokeys --remote   # the live database, before merging a new migration
```

`CONTACT_EMAIL` in `wrangler.toml` is the address on the privacy page. It is a placeholder for now and needs a
real one before a store release. What happens in the game is only counted, as totals a day:

```sql
SELECT day, name, n FROM counts ORDER BY day DESC, name;
```

What the check can't see: whether the sudoku was solved by the player's own head, and a browser with its
data cleared counts as a new player.

## Code

| File | What it holds |
| --- | --- |
| `src/engine.ts` | Sudoku logic: solving, deductions |
| `src/game.ts` | The rules, and how a new box is made |
| `src/levels.ts`, `src/data/` | The stored levels and daily challenges, made by `scripts/make-boards.ts` |
| `src/edition.ts` | Site or app |
| `src/progress.ts` | Stars, times, and which worlds are open |
| `src/main.ts` | Screen, input and clock |
| `src/storage.ts` | Progress saved in the browser |
| `src/api.ts` | Talking to the server |
| `src/verify.ts` | Checking a run from its moves, on the server |
| `functions/` | The server and the privacy page |
| `src/share.ts` | Sharing a result |
| `src/ads.ts` | Rewarded video, and the place for an advert after a level |
| `src/xp.ts`, `src/skins.ts`, `src/sound.ts` | combos and ranks, the skins, the sounds |
| `src/purchases.ts` | Pro |
| `src/i18n.ts` | Texts |

## Not built yet

- **Real videos.** `src/ads.ts` has a 5-second stand-in with no advert, and an empty `afterLevel`.
- **Real purchases.** `src/purchases.ts` has no store behind it. `npm run dev` can try Pro with
  `localStorage['sudokeys-dev-pro'] = '1'`; a build can't.
- **The two-board mode,** where locked boxes swap to a second board that is revealed at the end. In a
  first simulation almost every game got stuck near the end, so its rules need more work.

## The iPhone app

`mobile/` is an Expo app that shows the app edition in a web view, from a page that is built into it, so it plays
without a connection. `src/native.ts` and `mobile/App.tsx` are the two ends of the line between them: vibration,
sharing, a copy of what is saved, and AdMob's rewarded videos. Google's test videos play unless a build is given
`EXPO_PUBLIC_ADMOB_REWARDED_IOS`.

```
npm run app-html                       # puts the game in mobile/src/game.ts (a build at Expo does this by itself)
cd mobile && npm ci && npx expo start  # needs a development build, because of the ad library
```

**TestFlight, only when the owner asks:** at expo.dev, Workflows, `testflight.yml`, on `dev`. Expo holds the signing and
the App Store Connect key, and builds from GitHub, so no computer is needed.

**The App Store:** `docs/STORE.md` has the page's texts, the answers to Apple's questions, what is left before a release,
and every place that holds the contact address. `store.yml` makes the build with real adverts.
