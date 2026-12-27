# The Google Play page

What goes into Play Console for Sudokeys (`app.sudokeys.game`). The game, the contact address and the privacy page are
those of `docs/STORE.md`. **Nothing is created, uploaded or sent for review until the owner says so.**

## The way to a release

- [ ] **The owner's yes to creating the app.** The form asks for the name (Sudokeys), the package (`app.sudokeys.game`), the
      language (English, United States), Game, and Free (which can't become paid later). It also asks him to declare two
      things: that the app follows the Developer Program Policies, and that it follows US export laws
- [ ] **The name on the page.** For a personal developer account Google shows the owner's legal name, country and developer
      e-mail to everyone, and a full address too once the account makes money through Google Play. The developer name can be
      changed, the legal name can't be hidden
- [ ] A signing key at Expo, once: expo.dev, the project, Credentials, Android, let Expo make one. The builds need it
- [ ] `android-test.yml` at Expo: a file to install from a link, with Google's test videos. The checks below, on a phone
- [ ] AdMob: a rewarded unit for the Android app (`~6418555646`), and its number in `eas.json`, profile `store`, as
      `EXPO_PUBLIC_ADMOB_REWARDED_ANDROID`. Without it the videos are test ones
- [ ] The version in `mobile/app.json` set to 1.0.0
- [ ] `android-store.yml`, and its file uploaded by hand to Internal testing. (Later ones can go through `eas submit`, with a
      service account key kept at Expo)
- [ ] Phone pictures from the new design: 2 to 8, the long side at most 2.3 times the short one. Four of each for tablets
- [ ] **A closed test**: a personal account opened after 13 November 2023 needs 12 testers who stay in for 14 days in a row
      before it may ask for production. Google then answers within about a week

To check on a phone: back (closes a panel, pauses, leaves), the bars at the top and bottom on light and dark sets, sound,
vibration, sharing, a video, the notification of a new world, and progress after moving to another phone
(`adb shell bmgr backupnow app.sudokeys.game`, uninstall, install).

## English (United States), the main language

- **Name** (30): Sudokeys
- **Short description** (80): Finish a sudoku box to win a key. Open the locks and solve the whole board.
- **Full description** (4000):

  Sudokeys is sudoku with keys and locks: every box you finish is a key, and every key opens a lock.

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
  Large, clear digits, notes and hints. For phones and tablets.

  Free to play, with no account. The levels work offline. Watching a short video is always your choice, for more hints, extra time or the next world.

## עברית

- **Name:** Sudokeys
- **Short description:** מסיימים ריבוע בסודוקו ומקבלים מפתח. פותחים מנעולים ופותרים את כל הלוח.
- **Full description:**

  Sudokeys הוא סודוקו עם מפתחות ומנעולים: כל ריבוע שמסיימים הוא מפתח, וכל מפתח פותח מנעול.

  שלבים
  חלק מהריבועים נעולים. פותרים את הפתוחים, פותחים את השאר ומשלימים את כל הלוח. 200 שלבים, ממנעול אחד ועד חמישה. אין שעון שרץ, אז אפשר לקחת את הזמן. כל שלב נפתר בהיגיון בלבד, בלי ניחושים.

  ENDLESS
  מסיימים ריבוע, ובמקומו נפתח אחר עם ספרות חדשות. כל מפתח מוסיף זמן לשעון. כמה תספיקו לאסוף?

  אתגר יומי
  לוח אחד ביום, זהה לכולם. חמש דקות, שלושה ניסיונות וטבלה משותפת.

  הסגנון שלך
  עם המפתחות קונים עולמות שלמים: שער רומי, תיבה של פיראטים, אגם קפוא, ספר כישופים ועוד. לכל עולם לוח, ספרות, מנעול וצליל משלו, ואפשר לערבב ביניהם איך שרוצים.

  אתגר לחבר
  שולחים קישור לאותו לוח בדיוק, ורואים מי אוסף יותר מפתחות.

  נוח לעיניים
  ספרות גדולות וברורות, הערות ורמזים. לטלפון ולטאבלט.

  המשחק בחינם ובלי חשבון. השלבים עובדים גם בלי אינטרנט. סרטון קצר הוא תמיד בחירה שלכם, בשביל רמזים, זמן נוסף או העולם הבא.

## The rest of the page

- **Category:** Game, Puzzle. **Tags:** Sudoku, Puzzle, Logic
- **E-mail:** sudokeys.en@gmail.com. **Website:** https://sudokeys.pages.dev/. **Privacy policy:** https://sudokeys.pages.dev/privacy
- **Icon:** `store/play/icon.png`. **Feature graphic:** `store/play/feature.png` (`node store/play.cjs`), a draft until the new design is in
- **Countries:** as in `docs/STORE.md`: no European Union for now
- **Contains ads:** yes. **In-app purchases:** no
- **App access:** everything is open, with no sign-in
- **Government, financial, health, news app:** no
- **Advertising ID:** yes, for advertising or marketing, analytics, and fraud prevention

## Content rating (the IARC questions)

Category: game. No to violence, fear, sex, bad language, drugs, gambling and simulated gambling. Players can't talk to each
other or share what they made (the tables show made-up nicknames only). It doesn't share a location with others. No
purchases, and no paid chance items. The lowest rating is expected.

**Target age:** 13 and over. Younger ages would bring in the Families rules, which allow only some kinds of adverts.

## Data safety

Encrypted on the way: yes. Players can ask for deletion: yes, in the game (High scores, Delete my scores).

| Data | From | Collected | Shared | Optional | For |
|---|---|---|---|---|---|
| Approximate location (from the internet address) | adverts | yes | yes | no | advertising, analytics, fraud prevention |
| App interactions | adverts | yes | yes | no | advertising, analytics, fraud prevention |
| Crash logs, diagnostics | adverts | yes | yes | no | advertising, analytics, fraud prevention |
| Device or other IDs | adverts | yes | yes | no | advertising, analytics, fraud prevention |
| User IDs (a random number, kept scrambled) | our tables | yes | no | no | app functionality |
| Other user-generated content: none. App activity, other actions (keys and mistakes) | our tables | yes | no | no | app functionality |

The copy of the progress goes to the player's own Google account, not to us, so it isn't data that we collect.

## The copy of the progress

- **Android:** Google's own backup, about once a day, on Wi-Fi while the phone rests, and when moving to a new phone. The phone
  puts it back when the game is installed, before it first opens. `mobile/plugins/android.js` names the one file that goes in.
- **iPhone, iPad:** `mobile/modules/cloud-copy` keeps it in iCloud's key-value store, under a key for each device
  (`mobile/src/copy.ts` has the rules). **It is asleep until the build has the iCloud entitlement.** That takes a change in the
  owner's Apple developer account, so it waits for his yes:
  1. developer.apple.com, Identifiers, `app.sudokeys.game`: turn on iCloud (no container is needed), and save
  2. expo.dev, Credentials, iOS: make the App Store provisioning profile again, since the old one doesn't allow iCloud
  3. In `mobile/app.json`, under `ios`: `"entitlements": { "com.apple.developer.ubiquity-kvstore-identifier":
     "$(TeamIdentifierPrefix)$(CFBundleIdentifier)" }`
  4. In `mobile/eas.json`, in `production`: `"env": { "EXPO_NO_CAPABILITY_SYNC": "1" }`. Expo doesn't know this entitlement, and
     could otherwise turn iCloud off again. `store` has an `env` of its own: check that it holds both

  Doing step 3 before 1 and 2 breaks the iPhone build.
- What never goes in the copy: the number that opens the player's scores on the server, runs that wait to be handed in, and a
  daily or Endless run that is still open.

## What an Android phone needs

Android 8 or later, and Android System WebView 123 or later (March 2024), for `light-dark()` colours. The rest of the page asks
for less: `cqw` 105, `dvh` 108. Android 8 and 9 stop at WebView 138, which is enough; Android 7 stops at 119, so it is left out.
Phones update it by themselves; on an older one the game says so and links to the update. WebViews before 144 don't tell the page
about the phone's bars, so there the app itself leaves room for them.
