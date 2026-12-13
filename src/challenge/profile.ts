export type ShareLocale = 'tr' | 'en';
export type ShareProfile = { locale: ShareLocale; displayName: string };

export function shareProfile(locale: ShareLocale, value: string): ShareProfile {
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
  return { locale, displayName: /[\p{L}\p{N}]/u.test(name) ? name : locale === 'tr' ? 'Kaptan' : 'Captain' };
}

export const SHOW_TOTALS_AT = 10;

export function islandOwner({ locale, displayName: name }: ShareProfile) {
  if (locale === 'en') return name + '’s island';
  const vowels = name.toLocaleLowerCase('tr').match(/[aeıioöuü]/g);
  const vowel = vowels?.at(-1) ?? 'i';
  const suffix = 'aı'.includes(vowel)
    ? 'ın'
    : 'ou'.includes(vowel)
      ? 'un'
      : 'öü'.includes(vowel)
        ? 'ün'
        : 'in';
  return name + '’' + (/[aeıioöuü]$/u.test(name.toLocaleLowerCase('tr')) ? 'n' : '') + suffix + ' adası';
}
