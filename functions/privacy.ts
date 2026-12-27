/** The privacy page, in English and Hebrew. The contact address comes from the CONTACT_EMAIL setting, never from here. */
interface Env { CONTACT_EMAIL?: string }

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const en = {
  dir: 'ltr', title: 'Privacy', other: 'עברית', back: 'Back to the game', updated: 'Last changed: 27 December 2026',
  parts: [
    ['On your device', 'Your games, stars, times and settings are kept in your browser, or on your phone in the app. They are not sent to us. Clearing the site’s data, or deleting the app, deletes them. The phone may keep a copy of the app’s progress in your own iCloud or Google account, so that it is there on a new phone. We can’t see that copy.'],
    ['Shared score tables', 'When you put in the first digit of a daily challenge or an Endless run, the game asks our server for a run number, and when the run ends it sends the moves of that run so that the score can be checked. We keep the number of keys, the number of mistakes, the time it was handed in, and a made-up nickname such as “Swift Fox 27”. You are told apart from other players by a random number made on your device. The server keeps only a scrambled form (a hash) of it. Other players see the nickname, the keys and the mistakes. The moves are checked and not kept.'],
    ['How long', 'Daily scores are deleted after about 60 days, and run numbers after about two days. Your best Endless score stays until you delete it.'],
    ['Deleting your scores', 'In the game: Menu, High scores, Delete my scores. It removes everything the server keeps about you, at once.'],
    ['Counting', 'We count how often things happen each day over all players together, such as how many daily challenges were finished. The totals hold no player, device or address. If your browser asks not to be tracked, it doesn’t take part.'],
    ['Videos in the app', 'The website has no adverts. In the phone app you can choose to watch a short advert for a hint, more time or the next world. Google AdMob shows it. To do that, and to stop fraud, Google receives your internet address (which shows roughly where you are), details of the device and app, and how you handled the advert. Before your first video an iPhone asks whether the app may track you. With a yes, Google also gets the phone’s advertising number and may choose adverts by what you do in other apps. With a no, it doesn’t, and the game is the same. You can change this in the iPhone’s Settings, Privacy, Tracking. Where the law asks for it, Google also asks for your consent, and Menu, Ad choices changes that. More: policies.google.com/technologies/partner-sites'],
    ['Challenges to friends', 'A challenge link holds the number of a board and a number of keys. It says nothing about you.'],
    ['What we don’t do', 'No account and no cookies of our own, and we don’t sell data. Your name, contacts and exact location are never asked for.'],
    ['Who runs the server', 'The site and its database run on Cloudflare. Like any host, Cloudflare handles your internet address in order to answer you, and may process it in other countries. The game doesn’t store it.'],
    ['Children', 'The game asks nobody for personal details, at any age.'],
  ],
  contact: 'Questions, or a request about your data: ',
};
const he: typeof en = {
  dir: 'rtl', title: 'פרטיות', other: 'English', back: 'חזרה למשחק', updated: 'עודכן לאחרונה: 27 בדצמבר 2026',
  parts: [
    ['במכשיר שלך', 'המשחקים, הכוכבים, הזמנים וההגדרות נשמרים בדפדפן שלך, או בטלפון אם משחקים באפליקציה. הם לא נשלחים אלינו. מחיקת נתוני האתר או מחיקת האפליקציה מוחקת אותם. הטלפון יכול לשמור עותק של ההתקדמות באפליקציה בחשבון iCloud או Google שלך, כדי שהיא תחכה לך בטלפון חדש. אנחנו לא רואים את העותק הזה.'],
    ['טבלאות משותפות', 'עם הספרה הראשונה באתגר יומי או במשחק Endless, המשחק מבקש מהשרת מספר למשחק, ובסופו הוא שולח את המהלכים כדי שאפשר יהיה לבדוק את התוצאה. נשמרים מספר המפתחות, מספר הטעויות, מועד השליחה וכינוי מומצא, למשל ”שועל מהיר 27“. מה שמבדיל בינך לבין שחקנים אחרים הוא מספר אקראי שנוצר במכשיר שלך. השרת שומר רק צורה מעורבלת (hash) שלו. שחקנים אחרים רואים את הכינוי, המפתחות והטעויות. המהלכים נבדקים ולא נשמרים.'],
    ['לכמה זמן', 'תוצאות של אתגר יומי נמחקות אחרי כ־60 יום, ומספרי משחק אחרי כיומיים. התוצאה הטובה שלך ב־Endless נשארת עד שמוחקים אותה.'],
    ['מחיקת התוצאות', 'במשחק: תפריט, טבלת שיאים, מחיקת התוצאות שלי. זה מוחק מיד את כל מה שהשרת שומר עליך.'],
    ['ספירה', 'אנחנו סופרים כמה פעמים דברים קורים בכל יום אצל כל השחקנים יחד, למשל כמה אתגרים יומיים הסתיימו. בסיכומים אין שחקן, מכשיר או כתובת. דפדפן שמבקש לא לעקוב אחריו לא משתתף בספירה.'],
    ['סרטונים באפליקציה', 'באתר אין פרסומות. באפליקציה אפשר לבחור לצפות בפרסומת קצרה כדי לקבל רמז, זמן נוסף או את העולם הבא. מי שמציגה אותה היא Google AdMob. כדי להציג אותה וכדי למנוע הונאות, Google מקבלת את כתובת האינטרנט שלך (שמעידה בערך איפה המכשיר), פרטים על המכשיר והאפליקציה, ומה עשית עם הפרסומת. לפני הסרטון הראשון האייפון שואל אם לאפשר לאפליקציה לעקוב אחריך. אם מאשרים, Google מקבלת גם את מספר הפרסום של הטלפון, ויכולה לבחור פרסומות לפי מה שעושים באפליקציות אחרות. אם לא מאשרים, היא לא מקבלת אותו, והמשחק נשאר אותו דבר. אפשר לשנות את זה בהגדרות האייפון, תחת פרטיות ומעקב. במקומות שבהם החוק דורש, Google מבקשת גם הסכמה, ואפשר לשנות אותה בתפריט, תחת הבחירות לגבי פרסומות. עוד מידע: policies.google.com/technologies/partner-sites'],
    ['אתגר לחבר', 'בקישור של אתגר יש מספר של לוח ומספר מפתחות. אין בו שום פרט עליך.'],
    ['מה אנחנו לא עושים', 'אין חשבון, אין עוגיות משלנו, ואנחנו לא מוכרים נתונים. אנחנו אף פעם לא מבקשים שם, אנשי קשר או מיקום מדויק.'],
    ['מי מפעיל את השרת', 'האתר ומסד הנתונים שלו פועלים אצל Cloudflare. כמו כל שירות אירוח, Cloudflare משתמשת בכתובת האינטרנט שלך כדי לענות לך, וייתכן שהיא מעבדת אותה במדינות אחרות. המשחק לא שומר אותה.'],
    ['ילדים', 'המשחק לא מבקש פרטים אישיים מאף אחד, בכל גיל.'],
  ],
  contact: 'לשאלות או לבקשה בנוגע לנתונים שלך: ',
};

export function onRequestGet({ request, env }: { request: Request; env: Env }): Response {
  const asked = new URL(request.url).searchParams.get('lang');
  const lang = asked === 'he' || asked === 'en' ? asked : /^\s*he\b/i.test(request.headers.get('Accept-Language') ?? '') ? 'he' : 'en';
  const p = lang === 'he' ? he : en;
  const mail = env.CONTACT_EMAIL ? escape(env.CONTACT_EMAIL) : '';
  const html = `<!doctype html>
<html lang="${lang}" dir="${p.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sudokeys: ${p.title}</title><link rel="icon" href="/icon.svg" type="image/svg+xml">
<style>:root{color-scheme:light dark}body{margin:0 auto;max-width:640px;padding:24px 20px 48px;font:17px/1.6 system-ui,Arial,sans-serif;background:light-dark(#fff,#14191c);color:light-dark(#1c2529,#eef2f2)}
h1{font-size:30px;margin:16px 0 4px}h2{font-size:19px;margin:28px 0 4px}p{margin:0}nav{display:flex;justify-content:space-between}a{color:light-dark(#0b6f73,#6fd6d6)}small{opacity:.75}</style></head>
<body><nav><a href="/">${p.back}</a><a href="?lang=${lang === 'he' ? 'en' : 'he'}">${p.other}</a></nav>
<h1>${p.title}</h1><small>${p.updated}</small>
${p.parts.map(([h, text]) => `<h2>${h}</h2><p>${text}</p>`).join('\n')}
${mail ? `<h2 dir="auto">${p.contact}</h2><p><a dir="ltr" href="mailto:${mail}">${mail}</a></p>` : ''}
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'" } });
}
