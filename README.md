# Sudokeys

Sudoku where every solved box is a key. Four of the nine boxes are locked. Finish an open box and it
locks itself, while another one opens with new digits.

- **Levels:** 20 levels, each with a set number of keys and no clock. Fewer mistakes earn more stars.
- **Endless:** collect as many keys as you can before time runs out. Each key adds 20 seconds, each
  mistake costs 5. The ten best runs are kept in the browser.
- **Hints:** three per game. After that, a rewarded video gives two more. When the endless clock runs
  out, a video gives one extra minute, once per game.
- **Sharing:** the result of any finished game goes out through the phone's share sheet, or to the
  clipboard on a computer.
- Hebrew and English, light and dark, phone and keyboard.

## Run it

```
npm install
npm run dev      # also prints an address to open from a phone on the same network
npm test
npm run build    # output in dist/
```

## Code

| File | What it holds |
| --- | --- |
| `src/engine.ts` | Sudoku logic: solving, deductions |
| `src/game.ts` | The rules, and how a new box is made |
| `src/main.ts` | Screen, input and clock |
| `src/storage.ts` | Progress saved in the browser |
| `src/share.ts` | Sharing a result |
| `src/ads.ts` | Rewarded video |
| `src/i18n.ts` | Texts |

## Not built yet

- **Real videos.** `src/ads.ts` has a 5-second stand-in with no advert.
- **A shared leaderboard.** Scores stay on the device. Sharing them needs a server.
- **The two-board mode,** where locked boxes swap to a second board that is revealed at the end. In a
  first simulation almost every game got stuck near the end, so its rules need more work.
