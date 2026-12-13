/**
 * Two-character label for a token without an image: "test1" -> "T1", "Dog Coin" -> "DC", "QRECON" -> "QR".
 * Works by Unicode code point, so an emoji is never cut in half.
 */
export function avatarInitials(label: string | undefined): string {
  const clean = (label ?? '').replace(/^\$/, '').trim();
  if (!clean) return '?';
  const chars = (text: string) => Array.from(text);
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) return (chars(words[0])[0] + chars(words[1])[0]).toUpperCase();
  const all = chars(clean);
  const digits = clean.match(/\d+$/)?.[0];
  if (digits && digits.length < clean.length) return chars((all[0] + digits.slice(0, 2)).toUpperCase()).slice(0, 3).join('');
  return chars(clean.toUpperCase()).slice(0, 2).join('');
}
