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

/** An address within the site the HTML is shown on: '/about', '#prices', '../news' and '?page=2'. */
export function sitePath(href: string): boolean {
  return /^(\/(?!\/)|#|\?|\.{1,2}\/)/.test(href.trim());
}

/** The usual kinds, and addresses within the site. */
export function usualLinksAndPaths(href: string): boolean {
  return usualLinks(href) || sitePath(href);
}

/**
 * What people leave out when they type an address: 'example.com' and 'ana@example.com'. One that starts
 * like a place within the site ('/about', '#prices', './news') is left as it was typed.
 */
export function completeAddress(typed: string): string {
  const text = typed.trim();
  if (!text || /^[a-z][a-z0-9+.-]*:/i.test(text) || /^(\/|#|\?|\.{1,2}\/)/.test(text)) return text;
  return /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(text) ? `mailto:${text}` : `https://${text}`;
}
