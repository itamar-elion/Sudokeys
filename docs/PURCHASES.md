# Purchases for real money

Built for an update after 1.0.0, and **off**. Nothing is created at App Store Connect or in Play Console, and nothing is
switched on, until the owner says so.

## What is sold

| What | Product ID | Kind | Price (US) |
|---|---|---|---|
| No ads, for good | `sudokeys.remove_ads` | non-consumable | $4.99 |
| A regular set, each | `sudokeys.set.<name>`: rome, japan, pirates, sea, egypt, jungle, space, steam, retro, magic | non-consumable | $0.99 |
| A special set, each | `sudokeys.set.ice` | non-consumable | $1.99 |
| Sudokeys Pro, monthly | `sudokeys.pro.monthly` | auto-renewable subscription | $1.99 |
| Sudokeys Pro, yearly | `sudokeys.pro.yearly` | auto-renewable subscription | $12.99 |

**A price is changed at the stores only.** The game shows what the store answers, in the player's own currency. The numbers
in `devStore` (`src/purchases.ts`) are for looking at the shop on a computer.

## The rules

- A set can always be bought with keys as before. Money opens it at once, at any rank. A set is special when it has `months` in
  `src/sets.ts`. It is sold only in its season, for keys or money, and whoever bought it keeps it.
- No ads: hints, extra time and the next world come without a video. The free hints end after three refills (six hints) in a
  game, because without an end they could solve whole levels for keys and top the shared Endless table. After that a video
  is there for whoever wants more, as for everyone. Extra time stays once a game. There would be no adverts between levels either
  (there are none today).
- Pro: no ads, every set (also out of season and above the player's rank), and 30 keys a week, which come by themselves. A
  level gives about 15 keys and a set costs 60 to 120.
- When Pro ends, the ads come back and the sets it lent come off. Sets bought with keys or money stay, so the weekly keys buy
  something that lasts. **The number of keys and this rule are proposals that the owner hasn't confirmed.**
- Someone with Pro is offered nothing else for money, and no second plan. The store's own page changes the plan.

## How it works

`src/purchases.ts` has the rules, `mobile/src/till.ts` what happens around a payment, and `mobile/src/store.ts` talks to the
stores through `expo-iap`. What was bought is saved apart from the progress and never goes into the cloud copy: the store
itself is asked each time the game opens. There is no server of ours in it.

To see the shop with prices: `npm run dev`, open `?edition=app`, and in the console
`localStorage.setItem('sudokeys-dev-store', '1')`. No money moves.

## Switching it on, once the owner says so

- [ ] App Store Connect: the Paid Apps agreement, with bank and tax details. Without it no product ever loads
- [ ] App Store Connect: the products above, in English and Hebrew, with a picture for the reviewer. Both Pro plans in **one**
      subscription group, so that nobody can hold two
- [ ] Play Console: a payments profile and the same product IDs. Each Pro plan is a subscription of its own with one base plan
      and no offers. Then `docs/PLAY.md`: in-app purchases yes, and the content rating questions again. With earnings Google
      shows a personal account's full address
- [ ] `mobile/eas.json`: `"EXPO_PUBLIC_PURCHASES": "on"` in the `env` of a test build first, and only then of `store`
- [ ] On a real iPhone and a real Android phone, with test accounts: each kind of purchase, a cancelled one, restore after
      installing again, a subscription that ends, and a refund. **None of this has been tried yet**
- [ ] `docs/STORE.md`: the notes for the reviewer and the age rating say that nothing is sold for money, and the descriptions
      say free. The description also needs the terms link: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
- [ ] The privacy page (`functions/privacy.ts`) and the privacy answers: a word about purchases, which Apple and Google handle
- [ ] New products go to Apple's review together with a new version of the app
