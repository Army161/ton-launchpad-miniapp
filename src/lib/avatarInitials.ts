/** Two-character label for a token without an image: "test1" -> "T1", "Dog Coin" -> "DC", "QRECON" -> "QR". */
export function avatarInitials(label: string | undefined): string {
  const clean = (label ?? '').replace(/^\$/, '').trim();
  if (!clean) return '?';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  const digits = clean.match(/\d+$/)?.[0];
  if (digits && digits.length < clean.length) return (clean[0] + digits.slice(0, 2)).toUpperCase().slice(0, 3);
  return clean.slice(0, 2).toUpperCase();
}
