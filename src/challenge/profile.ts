export type ShareLocale = 'tr' | 'en';
export type ShareProfile = { locale: ShareLocale; displayName: string };

export function publicName(value: string) {
  // A public nickname, never taken from an account, email or device identifier.
  const name = Array.from(
    value
      .normalize('NFC')
      .replace(/[^\p{L}\p{M}\p{N} ._'’-]/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, 20)
    .join('')
    .trim();
  return /[\p{L}\p{N}]/u.test(name) ? name : '';
}

export function shareProfile(locale: ShareLocale, value: string): ShareProfile {
  return { locale, displayName: publicName(value) || 'Kaptan' };
}

export const SHOW_TOTALS_AT = 10;

export function islandOwner({ locale, displayName: name }: ShareProfile) {
  if (locale === 'en') return name + '’s island';
  // Inflect the spoken ending. Punctuation after a nickname is silent.
  const ending = name.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+$/gu, '');
  if (/(^|\s)su$/u.test(ending)) return name + '’yun adası';
  const vowels = ending.match(/[aeıioöuü]/g);
  const vowel = vowels?.at(-1) ?? 'i';
  const suffix = 'aı'.includes(vowel)
    ? 'ın'
    : 'ou'.includes(vowel)
    ? 'un'
    : 'öü'.includes(vowel)
    ? 'ün'
    : 'in';
  return name + '’' + (/[aeıioöuü]$/u.test(ending) ? 'n' : '') + suffix + ' adası';
}
