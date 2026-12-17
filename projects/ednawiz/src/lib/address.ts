const KINDS = ['http:', 'https:', 'mailto:', 'tel:'];

/** The kinds of address a link may have when the host says nothing. */
export function usualLinks(href: string): boolean {
  try {
    return KINDS.includes(new URL(href).protocol);
  } catch {
    return false;
  }
}

/** The kinds of address a picture may have when the host says nothing. */
export function usualPictures(src: string): boolean {
  return /^(https?:|data:image\/|\/|\.|[^:]*$)/i.test(src.trim());
}

/** What people leave out when they type an address: 'example.com' and 'ana@example.com'. */
export function completeAddress(typed: string): string {
  const text = typed.trim();
  if (!text || /^[a-z][a-z0-9+.-]*:/i.test(text)) return text;
  return /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(text) ? `mailto:${text}` : `https://${text}`;
}
