# The App Store page

What goes into App Store Connect for Sudokeys (app 6852093224). **Nothing is sent for review until the owner says so.** Every release after the first starts from here too.

## The contact address: every place that holds it

It is `sudokeys.en@gmail.com`. If it ever changes, change all of these:

1. `wrangler.toml`, `CONTACT_EMAIL`: the privacy page shows it, and the page is also the support page.
2. App Store Connect, App Review Information, on the version's page: the e-mail Apple writes to about the review.
3. App Store Connect, TestFlight, Test Information: the feedback e-mail. Only needed for testers from outside the team.
4. This file.

## Before sending it for review

- [x] The real contact address on the privacy page
- [x] The reviewer's contact at App Store Connect: name, phone and that address
- [x] The version in `mobile/app.json` set to 1.0.0, to match the version at App Store Connect
- [x] `store.yml` run at Expo (real adverts), and that build picked on the version's page. `testflight.yml` builds have
      Google's test videos, and Apple turns those down
- [x] AdMob: a consent message (Privacy & messaging) for Sudokeys on iOS, for the EEA, Britain and Switzerland
- [ ] AdMob: the app linked to its store page, once it is live
- [ ] One look at the build on an iPhone and on an iPad: a video, the tracking question, sharing, sound
- [x] The owner's yes. Sent for review on 29 December 2026 (1.0.0, build 6)

## What is already filled in at App Store Connect (27 December 2026)

Everything below, as a draft: both languages with their pictures, name, category, age rating, free price, 147 countries,
the privacy answers (published on 28 December) and the notes for the reviewer. The version is set to be released by hand,
so an approval does not put it on sale. On 28 December the reviewer's contact, the new texts and
build 5 (1.0.0) went in, and the new pictures took the place of the old ones. That evening build 6 (1.0.0), with the
clearer count of keys at the end of a game, took the place of build 5.
The version went to Apple for review on 29 December. Once it is approved, it still has to be released by hand.

## Where it is sold

Everywhere but the European Union, for now: there Apple shows a trader's address and phone number on the page, and the
owner is waiting until the apps earn enough to pay for a PO box. Free, with no purchases (they are built but off: `docs/PURCHASES.md`). Mainland China is off as well: Apple asks for
a security assessment and other filings there.

## English (U.S.), the main language

- **Name** (30): Sudokeys
- **Subtitle** (30): Sudoku with keys and locks
- **Keywords** (100): puzzle,brain,endless,logic,number,daily,themes,offline,relaxing,mind,training,game,levels,easy,hard
- **Promotional text** (170): Finish a box and it becomes a key. Open the locks, solve the sudoku, and see how far you get. 200 levels, a new challenge every day, and endless runs.
- **Description:**
  Sudokeys is sudoku with a twist: every box you finish is a key, and every key opens a lock.

  LEVELS
  Some of the boxes are locked. Solve the open ones, open the rest, and finish the whole board. 200 levels go from one lock to five. There is no countdown, so take all the time you like. Every level can be solved by logic alone, with no guessing.

  ENDLESS
  Finish a box, and another one opens with new digits. Every key adds time to the clock. How many can you collect before it runs out?

  DAILY CHALLENGE
  One board a day, the same for everyone. Five minutes, three chances, and a shared table.

  MAKE IT YOURS
  Spend your keys on whole new worlds: a Roman gate, a pirate's chest, a frozen lake, a spell book and more. Each one has its own board, digits, lock and sound. Mix them any way you like.

  CHALLENGE A FRIEND
  Send a link to the very board you played, and see who collects more keys.

  EASY ON THE EYES
  Large, clear digits, dark mode, notes and hints. Made for iPhone and iPad.

  Free to play, with no account. The levels work offline. Watching a short video is always your choice, for more hints, extra time or the next world.

## עברית

- **Name:** Sudokeys
- **Subtitle:** סודוקו עם מפתחות ומנעולים
- **Keywords:** סודוקו,חשיבה,היגיון,מספרים,חידות,מוח,יומי,מבוגרים,אופליין,שלבים,אתגר,רגוע,sudoku,פאזל
- **Promotional text:** כל ריבוע שמסיימים הופך למפתח. פותחים מנעולים, פותרים את הסודוקו ורואים כמה רחוק מגיעים. 200 שלבים, אתגר חדש בכל יום ומשחק בלי סוף.
- **Description:**
  Sudokeys הוא סודוקו עם טוויסט: כל ריבוע שמסיימים הוא מפתח, וכל מפתח פותח מנעול.

  שלבים
  חלק מהריבועים נעולים. פותרים את הפתוחים, פותחים את השאר ומשלימים את כל הלוח. 200 שלבים, ממנעול אחד ועד חמישה. אין שעון שרץ, אז אפשר לקחת את הזמן. כל שלב נפתר בהיגיון בלבד, בלי ניחושים.

  ENDLESS
  מסיימים ריבוע, ובמקומו נפתח אחר עם ספרות חדשות. כל מפתח מוסיף זמן לשעון. כמה תספיקו לאסוף?

  אתגר יומי
  לוח אחד ביום, זהה לכולם. חמש דקות, שלושה ניסיונות וטבלה משותפת.

  העיצוב שלכם
  עם המפתחות קונים עולמות שלמים: שער רומי, תיבה של פיראטים, אגם קפוא, ספר כישופים ועוד. לכל עולם לוח, ספרות, מנעול וצליל משלו, ואפשר לערבב ביניהם איך שרוצים.

  אתגר לחבר
  שולחים קישור לאותו לוח בדיוק, ורואים מי אוסף יותר מפתחות.

  נוח לעיניים
  ספרות גדולות וברורות, מצב כהה, הערות ורמזים. לאייפון ולאייפד.

  המשחק בחינם ובלי חשבון. השלבים עובדים גם בלי אינטרנט. סרטון קצר הוא תמיד בחירה שלכם, בשביל רמזים, זמן נוסף או העולם הבא.

## The rest of the page

- **Support URL, privacy policy URL:** https://sudokeys.pages.dev/privacy
- **Marketing URL:** https://sudokeys.pages.dev/
- **Category:** Games, with Puzzle and Board. **Copyright:** 2026 Sudokeys
- **Content rights:** no third-party content. (The fonts and sounds are free to use or made here.)
- **Pictures:** `npm run build && node store/screenshots.cjs` makes them, from the game itself: 1206×2622 for the iPhone,
  2007×2853 for the open iPhone Duo and 2064×2752 for the iPad, six each, in English and Hebrew.

## Age rating

No to every kind of violence, sex, horror, gambling, drugs, medical content, chat, user content and web browsing.
Yes to advertising. Contests: frequent, because the daily challenge ranks players against each other every day, which is
how Apple defines a contest. That makes it 13+ (12+ in Korea and Vietnam). Loot boxes: no, the chest after a level
always holds the same keys, the shop shows what each key buys, and nothing is sold for money. With contests, Apple does not sell it in Afghanistan and Morocco, and Korea may ask for a
rating number.

## App privacy

From Google's list for its advert library, plus our own tables:

| Data | From | For | Linked to the person | Used to track |
|---|---|---|---|---|
| Coarse location (from the internet address) | adverts | third-party advertising, analytics | yes | yes |
| Device ID | adverts | third-party advertising, analytics | yes | yes |
| Product interaction | adverts | third-party advertising, analytics | yes | yes |
| Advertising data | adverts | third-party advertising, analytics | yes | yes |
| Performance data | adverts | third-party advertising, analytics | yes | yes |
| Crash data | adverts | third-party advertising, analytics | no | no |
| User ID (a random number, kept scrambled) | our tables | app functionality | yes | no |
| Gameplay content (keys and mistakes) | our tables | app functionality | yes | no |

## Notes for the reviewer

Sudokeys is a sudoku with its own rule: finishing a 3×3 box gives a key, and a key opens a locked box. In a level (the first
screen) the player opens every lock and then solves the board. In Endless and the daily challenge a finished box locks
and another opens with new digits, so one board can go on for ever.

No account is needed. The game is inside the app: levels, Endless, the shop and saving all work offline. Only the shared tables, adverts and
links to a challenge need a connection. It uses the iPhone's vibration and share sheet.

Where the tracking question appears: it comes before the first video. Tap Hint four times in a level, then Watch a video.
The game is the same whichever answer is given. Videos are always the player's choice.
