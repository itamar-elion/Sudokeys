/** Names in the shared tables are made up, so nobody has to type (or read) anything personal or rude. */
import { currentLang } from './i18n';

const ANIMALS = [
  ['Fox', 'שועל'], ['Bear', 'דוב'], ['Owl', 'ינשוף'], ['Lion', 'אריה'], ['Dolphin', 'דולפין'], ['Rabbit', 'ארנב'],
  ['Raven', 'עורב'], ['Tiger', 'טיגריס'], ['Camel', 'גמל'], ['Falcon', 'בז'], ['Penguin', 'פינגווין'], ['Wolf', 'זאב'],
  ['Hedgehog', 'קיפוד'], ['Parrot', 'תוכי'], ['Elephant', 'פיל'], ['Deer', 'אייל'], ['Leopard', 'נמר'], ['Panda', 'פנדה'],
  ['Crab', 'סרטן'], ['Horse', 'סוס'],
] as const;
const TRAITS = [
  ['Swift', 'מהיר'], ['Calm', 'רגוע'], ['Clever', 'חכם'], ['Bold', 'אמיץ'], ['Lucky', 'בר מזל'], ['Quiet', 'שקט'],
  ['Bright', 'מבריק'], ['Sharp', 'חד'], ['Merry', 'עליז'], ['Curious', 'סקרן'], ['Patient', 'סבלני'], ['Golden', 'זהוב'],
] as const;
/** How many names there are: the server keeps a number below this for each player. */
export const NICKNAMES = ANIMALS.length * TRAITS.length * 90;

export function nickname(n: number): string {
  const number = 10 + (n % 90);
  const animal = ANIMALS[Math.floor(n / 90) % ANIMALS.length];
  const trait = TRAITS[Math.floor(n / 90 / ANIMALS.length) % TRAITS.length];
  return currentLang() === 'he' ? `${animal[1]} ${trait[1]} ${number}` : `${trait[0]} ${animal[0]} ${number}`;
}
