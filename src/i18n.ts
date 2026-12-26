import { saveLang, savedLang } from './storage';

const en = {
  comboDown: 'The combo went down a step', toRecord: '{n} more for your record', record: 'New record! Keep going',
  gained: '+{n} XP', timesCombo: 'Combo of {n}', careful: 'No mistakes: half as much again', careful1: 'One mistake: a quarter more', forDaily: 'Daily challenge: +{n}', wonBefore: 'Won before: a quarter of the XP',
  rank: 'Rank {n}', toRank: '{n} XP to rank {r}', rankUp: 'You reached rank {n}!', openLock: 'Open the lock',
  nearRecord: '{n} more and it was a record', nearRecord1: 'One more key and it was a record', comboRecord: 'Your longest combo yet: {n}',
  skins: 'Skins', skinsMenu: 'Skins ({n} new)', skinLocked: 'Opens at rank {n}. Try it for one game?', trySkin: 'Try it for one game', tryOn: 'Only for this game', useSkin: 'In use',
  kind_digits: 'Digits', kind_board: 'Boards',
  look_classic: 'Classic', look_outline: 'Outline', look_hand: 'Handwriting', look_rainbow: 'Colourful', look_pixel: 'Pixels', look_letters: 'Letters', look_dice: 'Dots', look_chinese: 'Chinese', look_roman: 'Roman',
  look_plain: 'Classic', look_pastel: 'Pastel', look_night: 'Night', look_paper: 'Notebook', look_rose: 'Rose', look_ocean: 'Ocean', look_wood: 'Wood', look_neon: 'Neon', look_gold: 'Gold',
  soundOn: 'Sound: on', soundOff: 'Sound: off',
  time: 'Time', keys: 'Keys', best: 'Best', level: 'Level', mistakes: 'Mistakes',
  notes: 'Notes', hint: 'Hint ({n})', moreHints: 'More hints', pause: 'Pause', menu: 'Menu',
  introEndless: 'Three mistakes end the run', introLevel: 'Collect {n} keys, then solve the sudoku', introLevel1: 'Collect one key, then solve the sudoku',
  pickCell: 'Pick a cell first', cellFull: 'That cell is already filled',
  clash: '{d} is already in that row, column or box', unfit: "{d} doesn't fit here", chances: 'Chances', chancesLeft: 'Chances left: {n}', outOfChances: 'Three mistakes, the run is over',
  key: 'Key!', keyTime: 'Key! {n} more seconds', boardDone: 'The board is solved!', allUnlocked: 'Key! Now solve the sudoku', boxDone: 'Box solved!',
  free: 'More than one digit was right here',
  early: "You can't tell yet. Finish a box to open more",
  hinted: 'Hint: {d}', noHint: 'No hint right now',
  about: 'Every box you finish is a key. It locks, and another box opens.',
  levels: 'Levels', endless: 'Endless, against the clock', scores: 'High scores', resume: 'Back to the game',
  paused: 'Paused', again: 'Play again', newGame: 'New game', nextLevel: 'Go to level {n}',
  newBest: 'New best!', timeUp: "Time's up", collected: 'Keys collected: {n}',
  levelDone: 'Level {n} complete', allDone: 'You finished every level!', clean: 'No mistakes', mistakesN: 'Mistakes: {n}',
  starsOf: '{n} of 3 stars', levelLabel: 'Level {n}, locks: {k}',
  noScores: 'No scores yet. Play Endless to get on the board.', place: 'Place', date: 'Date',
  noHintsLeft: 'Out of hints', offerHints: 'Watch a short video for {n} more hints.',
  offerTime: 'Watch a short video for {n} more seconds, once per game.',
  watch: 'Watch the video', notNow: 'Not now', endGame: 'End the game',
  adLoading: 'Loading the video…', adChoices: 'Advert choices', adDemo: 'A video will play here', adLeft: 'Demo only. {n} seconds left', adFailed: "The video didn't play",
  gotHints: 'You got {n} hints', gotTime: 'You got {n} more seconds',
  locked: 'Locked', cell: 'Row {r} column {c}: {v}', empty: 'empty', language: 'עברית',
  appComing: 'The full game, with levels and worlds, is coming as an app.',
  guideFill: 'Fill in the two missing digits in the marked box', guidePick: 'Now tap a digit below', skip: 'Skip', howTo: 'How to play',
  guideDone: 'You got a key!', guideRules: 'That box locked, and another one opened. At the top: your time, keys and chances. Three mistakes end the game. Each digit from 1 to 9 appears once in every row, column and box.',
  guideRulesLevels: 'A finished box gives a key, and a key opens a lock. Once every lock is open, solve the sudoku to win. At the top: the level, your keys and your mistakes. Each digit from 1 to 9 appears once in every row, column and box.',
  letsPlay: "Let's play", runOpen: 'You have a run going', newRun: 'End it and start a new one', endRun: 'End this run', runOver: 'The run is over',
  thisDevice: 'Your best runs on this device', everyone: 'All players', name: 'Name', you: 'You', loading: 'Loading…',
  noTable: 'The shared table can\'t be reached right now.', emptyTable: 'Nobody is on it yet.', yourPlace: 'Your place: {n}. You are {name}',
  yourPlaceFar: 'You are {name}, further down the table', today: "Today's challenge", endlessShort: 'Endless',
  forget: 'Delete my scores', forgetSure: 'This deletes your scores from the shared tables, for good. Scores on this device stay.',
  forgotten: 'Your scores were deleted', forgetFailed: "Couldn't delete right now. Try again later", back: 'Back', privacy: 'Privacy',
  daily: 'Daily challenge', dailyIntro: 'Daily challenge: {n} minutes, 3 mistakes', dailyDone: "Today's challenge is done",
  dailyNext: 'A new one arrives at midnight.', dailyOver: 'The challenge is over',
  shareDaily: 'Sudokeys daily challenge, {day}: I opened {n} locks 🔑 Can you beat that?',
  world: 'World {n}', worldPrev: 'Previous world', worldNext: 'Next world', worldLocked: 'Finish world {n} to get here.',
  worldWaiting: 'Opens in {t}.', openNow: 'Open now with a video', worldDone: 'World {n} complete!', worldOpened: 'World {n} is open',
  hoursMinutes: '{h} h {m} min', toWorlds: 'To the worlds',
  pro: 'Pro', proAbout: 'No ads. Every world open. Hints and extra time without videos.', proTrial: 'The first week is free, then monthly or yearly. Cancel any time.',
  monthly: 'Monthly', yearly: 'Yearly', proOn: 'You have Pro', restore: 'Restore a purchase', buyFailed: "The purchase didn't go through",
  share: 'Share the result', shareEndless: 'I opened {n} locks in Sudokeys 🔑 Can you beat that?',
  shareLevel: 'I finished level {n} of Sudokeys {s} 🔑', shareLevelTime: 'I finished level {n} of Sudokeys in {t} {s} 🔑',
  solveTime: 'Time: {t}', bestTime: 'Best time: {t}', newBestTime: 'Your best time yet', copied: 'Copied. Paste it anywhere', shareFailed: "Couldn't share from this browser",
};
export type TextKey = keyof typeof en;

const he: Record<TextKey, string> = {
  comboDown: 'הקומבו ירד דרגה', toRecord: 'עוד {n} לשיא', record: 'שיא חדש! ממשיכים',
  gained: '+{n} XP', timesCombo: 'קומבו של {n}', careful: 'בלי טעויות: עוד חצי', careful1: 'טעות אחת: עוד רבע', forDaily: 'האתגר היומי: +{n}', wonBefore: 'כבר ניצחת כאן: רבע מה־XP',
  rank: 'דרגה {n}', toRank: 'עוד {n} XP לדרגה {r}', rankUp: 'הגעת לדרגה {n}!', openLock: 'לפתוח את המנעול',
  nearRecord: 'חסרו {n} מפתחות לשיא', nearRecord1: 'חסר מפתח אחד לשיא', comboRecord: 'הקומבו הכי ארוך שלך: {n}',
  skins: 'סקינים', skinsMenu: 'סקינים (חדש: {n})', skinLocked: 'נפתח בדרגה {n}. לנסות למשחק אחד?', trySkin: 'לנסות למשחק אחד', tryOn: 'רק למשחק הזה', useSkin: 'בשימוש',
  kind_digits: 'מספרים', kind_board: 'לוחות',
  look_classic: 'רגיל', look_outline: 'קו מתאר', look_hand: 'כתב יד', look_rainbow: 'צבעוני', look_pixel: 'פיקסלים', look_letters: 'אותיות', look_dice: 'נקודות', look_chinese: 'סיניות', look_roman: 'רומיות',
  look_plain: 'רגיל', look_pastel: 'פסטל', look_night: 'לילה', look_paper: 'מחברת', look_rose: 'ורוד', look_ocean: 'ים', look_wood: 'עץ', look_neon: 'ניאון', look_gold: 'זהב',
  soundOn: 'צליל: פועל', soundOff: 'צליל: כבוי',
  time: 'זמן', keys: 'מפתחות', best: 'שיא', level: 'שלב', mistakes: 'טעויות',
  notes: 'הערות', hint: 'רמז ({n})', moreHints: 'עוד רמזים', pause: 'השהיה', menu: 'תפריט',
  introEndless: 'שלוש טעויות מסיימות את המשחק', introLevel: 'אוספים {n} מפתחות ואז פותרים את הסודוקו', introLevel1: 'אוספים מפתח אחד ואז פותרים את הסודוקו',
  pickCell: 'קודם בוחרים משבצת', cellFull: 'המשבצת כבר מלאה',
  clash: 'כבר יש {d} באותה שורה, טור או ריבוע', unfit: '{d} לא מתאים כאן', chances: 'ניסיונות', chancesLeft: 'ניסיונות שנשארו: {n}', outOfChances: 'שלוש טעויות, המשחק נגמר',
  key: 'מפתח!', keyTime: 'מפתח! עוד {n} שניות', boardDone: 'הלוח פתור!', allUnlocked: 'מפתח! עכשיו פותרים את הסודוקו', boxDone: 'ריבוע פתור!',
  free: 'כאן התאימה יותר מספרה אחת',
  early: 'עוד אי אפשר לדעת. קודם מסיימים ריבוע ופותחים מנעול',
  hinted: 'רמז: {d}', noHint: 'אין רמז כרגע',
  about: 'כל ריבוע שמסיימים הוא מפתח. הוא ננעל, וריבוע אחר נפתח.',
  levels: 'שלבים', endless: 'Endless נגד השעון', scores: 'טבלת שיאים', resume: 'חזרה למשחק',
  paused: 'הפסקה', again: 'לשחק שוב', newGame: 'משחק חדש', nextLevel: 'לשלב {n}',
  newBest: 'שיא חדש!', timeUp: 'נגמר הזמן', collected: 'מפתחות שנאספו: {n}',
  levelDone: 'שלב {n} הושלם', allDone: 'כל השלבים הושלמו!', clean: 'בלי אף טעות', mistakesN: 'טעויות: {n}',
  starsOf: '{n} מתוך 3 כוכבים', levelLabel: 'שלב {n}, מנעולים: {k}',
  noScores: 'עוד אין תוצאות. משחק Endless אחד יכניס אותך לטבלה.', place: 'מקום', date: 'תאריך',
  noHintsLeft: 'נגמרו הרמזים', offerHints: 'סרטון קצר ייתן לך עוד {n} רמזים.',
  offerTime: 'סרטון קצר ייתן לך עוד {n} שניות, פעם אחת במשחק.',
  watch: 'לצפות בסרטון', notNow: 'לא עכשיו', endGame: 'לסיים את המשחק',
  adLoading: 'הסרטון נטען…', adChoices: 'בחירות לגבי פרסומות', adDemo: 'כאן יוצג סרטון', adLeft: 'הדגמה בלבד. עוד {n} שניות', adFailed: 'הסרטון לא התנגן',
  gotHints: 'קיבלת {n} רמזים', gotTime: 'קיבלת עוד {n} שניות',
  locked: 'נעול', cell: 'שורה {r} טור {c}: {v}', empty: 'ריק', language: 'English',
  appComing: 'המשחק המלא, עם שלבים ועולמות, יגיע כאפליקציה.',
  guideFill: 'בריבוע המסומן חסרות שתי ספרות. צריך להשלים אותן', guidePick: 'עכשיו בוחרים ספרה למטה', skip: 'דילוג', howTo: 'איך משחקים',
  guideDone: 'קיבלת מפתח!', guideRules: 'הריבוע ננעל, ואחר נפתח. למעלה רואים את הזמן, המפתחות והניסיונות. שלוש טעויות מסיימות את המשחק. כל ספרה מ־1 עד 9 מופיעה פעם אחת בכל שורה, טור וריבוע.',
  guideRulesLevels: 'ריבוע גמור נותן מפתח, ומפתח פותח מנעול. כשכל המנעולים פתוחים, פותרים את הסודוקו ומנצחים. למעלה רואים את השלב, המפתחות והטעויות. כל ספרה מ־1 עד 9 מופיעה פעם אחת בכל שורה, טור וריבוע.',
  letsPlay: 'מתחילים', runOpen: 'יש לך משחק פתוח', newRun: 'לסיים אותו ולהתחיל חדש', endRun: 'לסיים את המשחק הזה', runOver: 'המשחק נגמר',
  thisDevice: 'המשחקים הכי טובים במכשיר הזה', everyone: 'כל השחקנים', name: 'שם', you: 'אני', loading: 'טוען…',
  noTable: 'אי אפשר להגיע עכשיו לטבלה המשותפת.', emptyTable: 'עוד אין בה אף אחד.', yourPlace: 'המקום שלך: {n}. הכינוי שלך: {name}',
  yourPlaceFar: 'הכינוי שלך: {name}, בהמשך הטבלה', today: 'האתגר של היום', endlessShort: 'Endless',
  forget: 'מחיקת התוצאות שלי', forgetSure: 'התוצאות שלך יימחקו מהטבלאות המשותפות לתמיד. התוצאות במכשיר הזה יישארו.',
  forgotten: 'התוצאות שלך נמחקו', forgetFailed: 'אי אפשר למחוק עכשיו. כדאי לנסות שוב מאוחר יותר', back: 'חזרה', privacy: 'פרטיות',
  daily: 'האתגר היומי', dailyIntro: 'האתגר היומי: {n} דקות, 3 טעויות', dailyDone: 'האתגר של היום הושלם',
  dailyNext: 'אתגר חדש מגיע בחצות.', dailyOver: 'האתגר נגמר',
  shareDaily: 'האתגר היומי של Sudokeys, {day}: פתחתי {n} מנעולים 🔑 מי עוקף אותי?',
  world: 'עולם {n}', worldPrev: 'לעולם הקודם', worldNext: 'לעולם הבא', worldLocked: 'העולם ייפתח אחרי שעולם {n} יושלם.',
  worldWaiting: 'נפתח בעוד {t}.', openNow: 'לפתוח עכשיו עם סרטון', worldDone: 'עולם {n} הושלם!', worldOpened: 'עולם {n} נפתח',
  hoursMinutes: '{h} שעות ו־{m} דקות', toWorlds: 'לעולמות',
  pro: 'Pro', proAbout: 'בלי פרסומות. כל העולמות פתוחים. רמזים וזמן נוסף בלי סרטונים.', proTrial: 'השבוע הראשון חינם, ואחר כך מנוי חודשי או שנתי. אפשר לבטל בכל רגע.',
  monthly: 'חודשי', yearly: 'שנתי', proOn: 'יש לך Pro', restore: 'לשחזר רכישה', buyFailed: 'הרכישה לא הושלמה',
  share: 'לשתף את התוצאה', shareEndless: 'פתחתי {n} מנעולים ב־Sudokeys 🔑 מי עוקף אותי?',
  shareLevel: 'סיימתי את שלב {n} ב־Sudokeys {s} 🔑', shareLevelTime: 'סיימתי את שלב {n} ב־Sudokeys, זמן {t} {s} 🔑',
  solveTime: 'זמן: {t}', bestTime: 'הזמן הכי טוב: {t}', newBestTime: 'הזמן הכי טוב שלך עד עכשיו', copied: 'הועתק. אפשר להדביק בכל מקום', shareFailed: 'אי אפשר לשתף מהדפדפן הזה',
};

export type Lang = 'en' | 'he';
const texts: Record<Lang, Record<TextKey, string>> = { en, he };
let lang: Lang = 'en';

export const currentLang = () => lang;
export function setLang(l: Lang): void {
  lang = l;
  saveLang(l);
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'he' ? 'rtl' : 'ltr';
}
export function initLang(): void {
  const saved = savedLang();
  setLang(saved === 'he' || saved === 'en' ? saved : navigator.language.startsWith('he') ? 'he' : 'en');
}
export const t = (key: TextKey, values: Record<string, string | number> = {}) =>
  texts[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
