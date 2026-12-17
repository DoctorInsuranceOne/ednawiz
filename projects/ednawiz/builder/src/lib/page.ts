import { withoutElementCss } from './elements';
import { LINK, linkCss } from './links';
import { TABLE, tableCss } from './table';

/**
 * A page, as the builder gives it back. Show `html` with `css`; keep the whole of it to open the page
 * again. A page with only `html`, or `html` and `css`, can be opened too: it is read as well as it can be.
 */
export interface EdnaPage {
  readonly html: string;
  readonly css?: string;
  /** What the builder needs to open the page exactly as it was. Not for reading or changing. */
  readonly project?: unknown;
}

/** The kind of project this version writes. Another one is not opened, and the HTML is read instead. */
export const PROJECT = 1;

export interface Project {
  readonly version: typeof PROJECT;
  /** Which HTML and CSS it belongs to. */
  readonly of: string;
  readonly root: Readonly<Record<string, unknown>>;
  readonly things: unknown;
  readonly styles: unknown;
}

/** A short mark of a page's HTML and CSS, to tell whether they are still the ones that were written. */
export function markOf(html: string, css = ''): string {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;
  for (const text of [html, '\n', css]) {
    for (let at = 0; at < text.length; at++) {
      const code = text.charCodeAt(at);
      first = Math.imul(first ^ code, 2654435761);
      second = Math.imul(second ^ code, 1597334677);
    }
  }
  return `${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

/**
 * The project of a page, when it can be opened: this version wrote it, and the HTML and the CSS are the
 * ones it was written with. When something else changed them since, they are what counts.
 */
export function projectOf(page: EdnaPage): Project | null {
  const project = page.project as Project | undefined;
  return project?.version === PROJECT && project.of === markOf(page.html, page.css)
    ? project
    : null;
}

/**
 * What every page needs, whatever page it is put in: sizes that count the padding, pictures that fit, and
 * no loose room over the first line of a text. Weak enough (`:where`) for everything else to win.
 */
export function groundCss(root: string): string {
  const texts = 'p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre';
  return (
    `:where(${root}),:where(${root}) *{box-sizing:border-box}` +
    // What sticks out at the right is cut, and never makes the page slide sideways.
    `:where(${root}){overflow-x:clip}` +
    `:where(${root}) img{max-width:100%}` +
    `:where(${root}) :is(${texts}):first-child{margin-top:0}` +
    `:where(${root}) :is(${texts}):last-child{margin-bottom:0}`
  );
}

/** What only some pages need, by the class it is for. */
const FOR_SOME = [
  [TABLE, tableCss],
  [LINK, linkCss],
] as const;

/** The CSS a page needs besides its own: that of every page, and that of the tables when it has any. */
export function neededCss(root: string, page: Element): string {
  const some = FOR_SOME.filter(([name]) => page.querySelector(`.${name}`));
  return groundCss(root) + some.map(([, css]) => css(root)).join('');
}

/** A page's own CSS, without what `neededCss` put before it. */
export function ownCss(root: string, css: string): string {
  const own = FOR_SOME.reduce((left, [, some]) => left.replace(some(root), ''), css);
  return withoutElementCss(own.replace(groundCss(root), ''));
}
