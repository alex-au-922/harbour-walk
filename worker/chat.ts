// A single line of plain text. Keep joiners and emoji flag tags, but strip
// formatting controls such as bidi overrides before counting code points.
export function chatText(value: unknown): string | null {
  if (typeof value !== 'string' || /\p{Cs}/u.test(value)) return null
  const text = value
    .replace(/(?![\u200c\u200d\u{E0020}-\u{E007F}])\p{Cf}/gu, '')
    .replace(/[\p{White_Space}\p{Cc}]+/gu, ' ')
    .trim()
    .normalize('NFC')
  if (!/[^\p{White_Space}\p{Mark}\p{Default_Ignorable_Code_Point}]/u.test(text)) return null
  return [...text].length <= 160 ? text : null
}
