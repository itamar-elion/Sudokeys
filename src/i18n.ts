import { saveLang, savedLang } from './storage';

const en = {
  time: 'Time', keys: 'Keys', best: 'Best', level: 'Level', mistakes: 'Mistakes',
  notes: 'Notes', hint: 'Hint ({n})', moreHints: 'More hints', pause: 'Pause', menu: 'Menu',
  introEndless: 'Finish a box to open a locked one', introLevel: 'Collect {n} keys. Finish a box to get one',
  pickCell: 'Pick a cell first', cellFull: 'That cell is already filled',
  clash: '{d} is already in that row, column or box', unfit: "{d} doesn't fit here", penalty: ', minus {n} seconds',
  key: 'Key!', keyTime: 'Key! {n} more seconds', lastKey: 'The last key!',
  hinted: 'Hint: {d}', noHint: 'No hint right now',
  about: 'Every box you finish is a key. It locks, and another box opens.',
  levels: 'Levels', endless: 'Endless, against the clock', scores: 'High scores', resume: 'Back to the game',
  paused: 'Paused', again: 'Play again', newGame: 'New game', nextLevel: 'Go to level {n}',
  newBest: 'New best!', timeUp: "Time's up", collected: 'Keys collected: {n}',
  levelDone: 'Level {n} complete', allDone: 'You finished every level!', clean: 'No mistakes', mistakesN: 'Mistakes: {n}',
  starsOf: '{n} of 3 stars', levelLabel: 'Level {n}, {k} keys',
  noScores: 'No scores yet. Play Endless to get on the board.', place: 'Place', date: 'Date',
  noHintsLeft: 'Out of hints', offerHints: 'Watch a short video for {n} more hints.',
  offerTime: 'Watch a short video for {n} more seconds, once per game.',
  watch: 'Watch the video', notNow: 'Not now', endGame: 'End the game',
  adDemo: 'A video will play here', adLeft: 'Demo only. {n} seconds left', adFailed: "The video didn't play",
  gotHints: 'You got {n} hints', gotTime: 'You got {n} more seconds',
  stuck: 'The game stopped', stuckWhy: 'No new box fits this board.',
  locked: 'Locked', cell: 'Row {r} column {c}: {v}', empty: 'empty', language: 'עברית',
  share: 'Share the result', shareEndless: 'I opened {n} locks in Sudokeys 🔑 Can you beat that?',
  shareLevel: 'I finished level {n} of Sudokeys {s} 🔑', copied: 'Copied. Paste it anywhere', shareFailed: "Couldn't share from this browser",
};
export type TextKey = keyof typeof en;

const he: Record<TextKey, string> = {
  time: 'זמן', keys: 'מפתחות', best: 'שיא', level: 'שלב', mistakes: 'טעויות',
  notes: 'הערות', hint: 'רמז ({n})', moreHints: 'עוד רמזים', pause: 'השהיה', menu: 'תפריט',
  introEndless: 'כל ריבוע שמסיימים פותח ריבוע נעול', introLevel: 'המטרה: {n} מפתחות. כל ריבוע שמסיימים הוא מפתח',
  pickCell: 'קודם בוחרים משבצת', cellFull: 'המשבצת כבר מלאה',
  clash: 'כבר יש {d} באותה שורה, טור או ריבוע', unfit: '{d} לא מתאים כאן', penalty: ', מינוס {n} שניות',
  key: 'מפתח!', keyTime: 'מפתח! עוד {n} שניות', lastKey: 'המפתח האחרון!',
  hinted: 'רמז: {d}', noHint: 'אין רמז כרגע',
  about: 'כל ריבוע שמסיימים הוא מפתח. הוא ננעל, וריבוע אחר נפתח.',
  levels: 'שלבים', endless: 'Endless נגד השעון', scores: 'טבלת שיאים', resume: 'חזרה למשחק',
  paused: 'הפסקה', again: 'לשחק שוב', newGame: 'משחק חדש', nextLevel: 'לשלב {n}',
  newBest: 'שיא חדש!', timeUp: 'נגמר הזמן', collected: 'מפתחות שנאספו: {n}',
  levelDone: 'שלב {n} הושלם', allDone: 'כל השלבים הושלמו!', clean: 'בלי אף טעות', mistakesN: 'טעויות: {n}',
  starsOf: '{n} מתוך 3 כוכבים', levelLabel: 'שלב {n}, {k} מפתחות',
  noScores: 'עוד אין תוצאות. משחק Endless אחד יכניס אותך לטבלה.', place: 'מקום', date: 'תאריך',
  noHintsLeft: 'נגמרו הרמזים', offerHints: 'סרטון קצר ייתן לך עוד {n} רמזים.',
  offerTime: 'סרטון קצר ייתן לך עוד {n} שניות, פעם אחת במשחק.',
  watch: 'לצפות בסרטון', notNow: 'לא עכשיו', endGame: 'לסיים את המשחק',
  adDemo: 'כאן יוצג סרטון', adLeft: 'הדגמה בלבד. עוד {n} שניות', adFailed: 'הסרטון לא התנגן',
  gotHints: 'קיבלת {n} רמזים', gotTime: 'קיבלת עוד {n} שניות',
  stuck: 'המשחק נעצר', stuckWhy: 'לא נמצא ריבוע חדש שמתאים ללוח.',
  locked: 'נעול', cell: 'שורה {r} טור {c}: {v}', empty: 'ריק', language: 'English',
  share: 'לשתף את התוצאה', shareEndless: 'פתחתי {n} מנעולים ב־Sudokeys 🔑 מי עוקף אותי?',
  shareLevel: 'סיימתי את שלב {n} ב־Sudokeys {s} 🔑', copied: 'הועתק. אפשר להדביק בכל מקום', shareFailed: 'אי אפשר לשתף מהדפדפן הזה',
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
