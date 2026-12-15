/**
 * How the app speaks to the user. Hebrew verbs and adjectives change with
 * gender, so personal phrases come in three forms: feminine, masculine, and a
 * neutral one (plural or impersonal) for people who prefer not to say.
 */
export type Address = 'f' | 'm' | 'n';

export const ADDRESS_OPTIONS: { id: Address; label: string }[] = [
  { id: 'f', label: 'בלשון נקבה' },
  { id: 'm', label: 'בלשון זכר' },
  { id: 'n', label: 'לא רוצה להגדיר' },
];

export type Words = (feminine: string, masculine: string, neutral: string) => string;

export function wordsFor(address: Address | undefined): Words {
  return (f, m, n) => (address === 'f' ? f : address === 'm' ? m : n);
}
