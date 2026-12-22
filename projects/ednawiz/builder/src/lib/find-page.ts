import type { Part, Stage } from './stage';
import { WRITTEN } from './things';

/*
 * Finding words on the whole page: in everything that is written on it, thing by thing, in the order of
 * the page. The rules are those of finding in one text: words do not run from one paragraph into the next,
 * and capitals only count when the words looked for have one.
 */

/** One place the words stand in. */
export interface PagePlace {
  readonly component: Part;
  /** Which of the places in that thing it is, from 0. */
  readonly at: number;
}

/** Some letters of one piece of text. A place is one of these, or several when it runs through bold. */
export interface Piece {
  readonly node: Text;
  readonly from: number;
  readonly to: number;
}

const ELEMENT = 1;
const TEXT = 3;
/** Words end where one of these starts or ends. */
const BLOCKS = new Set(
  'P H1 H2 H3 H4 H5 H6 LI TD TH BLOCKQUOTE PRE DIV FIGCAPTION FIGURE DT DD CAPTION TR TABLE THEAD TBODY TFOOT UL OL DL SECTION ARTICLE'.split(
    ' ',
  ),
);
/** Among words, and no words: nothing is found in them, and no words run through them. */
const NO_WORDS = new Set('BR IMG PICTURE SVG VIDEO AUDIO IFRAME CANVAS OBJECT'.split(' '));

function isNoWords(element: Element): boolean {
  return (
    NO_WORDS.has(element.tagName) ||
    element.hasAttribute('data-edna-variable') ||
    element.getAttribute('contenteditable') === 'false'
  );
}

/** The pieces of text of each stretch of words, in order. */
function stretches(root: Node): Text[][] {
  const all: Text[][] = [];
  let stretch: Text[] = [];
  const close = () => {
    if (stretch.length) all.push(stretch);
    stretch = [];
  };
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === TEXT) stretch.push(child as Text);
      if (child.nodeType !== ELEMENT) continue;
      const element = child as Element;
      const apart = BLOCKS.has(element.tagName);
      const none = isNoWords(element);
      if (apart || none) close();
      if (!none) walk(element);
      if (apart) close();
    }
  };
  walk(root);
  close();
  return all;
}

/** A space that does not break is a space to somebody who looks for words. */
const plain = (text: string, exact: boolean) =>
  (exact ? text : text.toLowerCase()).replace(/\u00a0/g, ' ');

/** Every place the words stand in, in what `root` holds. */
export function findIn(root: Node, words: string): Piece[][] {
  const found: Piece[][] = [];
  if (!words) return found;
  const exact = words !== words.toLowerCase();
  const wanted = plain(words, exact);
  for (const stretch of stretches(root)) {
    const within = plain(stretch.map((node) => node.data).join(''), exact);
    for (
      let at = within.indexOf(wanted);
      at >= 0;
      at = within.indexOf(wanted, at + wanted.length)
    ) {
      const pieces: Piece[] = [];
      let start = 0;
      for (const node of stretch) {
        const from = Math.max(at, start) - start;
        const to = Math.min(at + wanted.length, start + node.length) - start;
        if (to > from) pieces.push({ node, from, to });
        start += node.length;
      }
      found.push(pieces);
    }
  }
  return found;
}

/** Writes other words in a place. What held only words that are gone, such as bold, goes with them. */
function write(root: Node, pieces: readonly Piece[], by: string): void {
  pieces.forEach(({ node, from, to }, index) => {
    node.replaceData(from, to - from, index ? '' : by);
    if (node.length) return;
    let parent = node.parentNode;
    node.remove();
    while (
      parent &&
      parent !== root &&
      !parent.firstChild &&
      !BLOCKS.has((parent as Element).tagName)
    ) {
      const next: ParentNode | null = parent.parentNode;
      (parent as Element).remove();
      parent = next;
    }
  });
}

function read(html: string): HTMLTemplateElement {
  const template = globalThis.document.createElement('template');
  template.innerHTML = html;
  return template;
}

/** How many times the words stand in some HTML. */
export function countIn(html: string, words: string): number {
  return words ? findIn(read(html).content, words).length : 0;
}

/** Some HTML with other words in one of the places the words stand in, or in all of them. */
export function replaceIn(html: string, words: string, by: string, at?: number): string {
  const template = read(html);
  const found = findIn(template.content, words);
  const chosen = at === undefined ? found : found.slice(at, at + 1);
  if (!chosen.length) return html;
  // From the last one back: what is written in one place moves what comes after it.
  for (const pieces of [...chosen].reverse()) write(template.content, pieces, by);
  return template.innerHTML;
}

/** Everything that is written on the page, in its order. */
export function writtenOn(stage: Stage, within: Part = stage.page, found: Part[] = []): Part[] {
  for (const each of stage.inner(within)) {
    if (WRITTEN.has(stage.kind(each))) found.push(each);
    else writtenOn(stage, each, found);
  }
  return found;
}

/** Every place on the page the words stand in. */
export function findOnPage(stage: Stage, words: string): PagePlace[] {
  if (!words) return [];
  return writtenOn(stage).flatMap((component) =>
    Array.from({ length: countIn(stage.html(component), words) }, (_each, at) => ({
      component,
      at,
    })),
  );
}

/**
 * Writes other words in one place, or everywhere the words stand on the page, as one step of the history.
 * Answers with the number of places that changed.
 */
export function replaceOnPage(stage: Stage, words: string, by: string, place?: PagePlace): number {
  const things = place ? [place.component] : writtenOn(stage);
  const changes = things.flatMap((component) => {
    const html = stage.html(component);
    const count = place ? Math.min(1, countIn(html, words) - place.at) : countIn(html, words);
    return count > 0 ? [{ component, count, html: replaceIn(html, words, by, place?.at) }] : [];
  });
  if (!changes.length) return 0;
  stage.edit(() => {
    for (const { component, html } of changes) stage.setHtml(component, html);
  });
  return changes.reduce((sum, { count }) => sum + count, 0);
}
