import { pictureLink } from './picture';
import type { Part, Stage } from './stage';

/*
 * A box that opens an address stays an ordinary box while the page is built, with an `href` on it. In the
 * HTML that is given back it is an `a`, so all of it can be pressed. HTML allows no link inside another: in
 * a box that opens an address, the buttons, the pictures and the words open that one too. What they opened
 * before is kept in the project, and counts again when the box opens nothing.
 */

/** The class of the boxes that are links, which must not look like links in a text. */
export const LINK = 'edna-link';

const OF_A_LINK = ['href', 'target', 'rel'] as const;

/** What the page needs for them. The styles of a box still win, and those of the page around it do not. */
export function linkCss(root: string): string {
  return `:where(${root}) a.${LINK}:any-link{display:block;color:inherit;text-decoration:none}`;
}

/** It has an address. A new button has only '#', which goes nowhere. */
export function opens(part: Part): boolean {
  const href = String(part.getAttributes()['href'] ?? '');
  return href !== '' && href !== '#';
}

/** The box around it that opens an address, if any. The outermost one is the one that counts. */
export function linkAround(stage: Stage, part: Part): Part | null {
  let found: Part | null = null;
  for (let each = part.parent(); each && each !== stage.page; each = each.parent()) {
    if (each.getAttributes()['href']) found = each;
  }
  return found;
}

/** True when it opens something itself, or has words that do. */
export function hasLink(stage: Stage, part: Part): boolean {
  return opens(part) || / href="(?!#")/.test(stage.html(part));
}

export function holdsLinks(stage: Stage, part: Part): boolean {
  return stage.inner(part).some((each) => hasLink(stage, each) || holdsLinks(stage, each));
}

/** The same element under another name. */
function renamed(element: Element, name: string): HTMLElement {
  const made = element.ownerDocument.createElement(name);
  for (const { name, value } of Array.from(element.attributes)) made.setAttribute(name, value);
  made.append(...Array.from(element.childNodes));
  element.replaceWith(made);
  return made;
}

/** Writes the links of a page as HTML has them. */
export function writeLinks(page: HTMLElement): void {
  // From the outside in: by the time something is looked at, what is around it is a link already, or not.
  for (const element of Array.from(page.querySelectorAll<HTMLElement>('a, [href]'))) {
    const { localName, parentElement, namespaceURI } = element;
    // Drawings have an `href` of their own, which is not a link, and so have the areas of a map.
    if (namespaceURI !== page.namespaceURI || localName === 'area') continue;
    if (parentElement?.closest('a')) {
      for (const name of OF_A_LINK) element.removeAttribute(name);
      if (localName !== 'a') continue;
      if (element.attributes.length) renamed(element, 'span');
      else element.replaceWith(...Array.from(element.childNodes));
    } else if (localName === 'img') pictureLink(element);
    else if (localName !== 'a') renamed(element, 'a').classList.add(LINK);
  }
}
