# Sudokeys

Sudoku where every solved box is a key. Four of the nine boxes are locked. Finish an open box and it
locks itself, while another one opens with new digits.

There are two editions of the one game:

- **The site** has the daily challenge, which it opens with, and Endless. No levels, videos or Pro.
- **The app** has everything below. `VITE_EDITION=app npm run build` builds it. Until there is an app,
  the site opens it at `/?edition=app`, which nothing links to.

What is in it:

- **Levels:** 200 levels in 10 worlds of 20, with no countdown. Each has a set number of keys. Fewer
  mistakes earn more stars, and the solving time shows once the level is won, next to the best one so
  far. Worlds 1 and 2 follow each other. From world 3 on, a finished world is followed by a day's wait
  before the next one opens, or a video opens it at once.
- **Daily challenge:** one board a day by the player's own calendar, the same for everyone, played by
  the rules of Endless with one counted attempt and no video help. A year of boards is stored, and then
  they start over.
- **Endless:** collect as many keys as you can before time runs out. Boxes get harder with
  every key up to the 18th, and a key adds less time as they do (18 seconds at first). A mistake costs 5
  seconds, the next one 10, then 15, and every key takes
  one step off again. The ten best runs are kept in the browser.
- **First visit:** one marked box to finish on a practice board, which can be skipped.
- **Hints:** three per game. After that, a rewarded video gives two more. When the endless clock runs
  out, a video gives one extra minute, once per game.
- **Pro:** the screen is there (monthly, yearly, a free first week), but nothing can be bought yet.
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
| `src/share.ts` | Sharing a result |
| `src/ads.ts` | Rewarded video, and the place for an advert after a level |
| `src/purchases.ts` | Pro |
| `src/i18n.ts` | Texts |

## Not built yet

- **Real videos.** `src/ads.ts` has a 5-second stand-in with no advert, and an empty `afterLevel`.
- **Real purchases.** `src/purchases.ts` has no store behind it. `npm run dev` can try Pro with
  `localStorage['sudokeys-dev-pro'] = '1'`; a build can't.
- **A shared leaderboard.** Scores stay on the device. Sharing them needs a server.
- **The two-board mode,** where locked boxes swap to a second board that is revealed at the end. In a
  first simulation almost every game got stuck near the end, so its rules need more work.
