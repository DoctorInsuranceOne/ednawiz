import { type Style, parseStyle } from './css';
import { ELEMENT } from './elements';
import { FILES, readPicture } from './files';
import { LINK } from './links';
import { readPictureLink } from './picture';
import { readTable } from './table';
import { type Thing, columnOf, sectionOf, thing } from './things';

const LINES = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P']);
const WRITING = new Set([...LINES, 'UL', 'OL', 'BLOCKQUOTE', 'PRE']);
const BANDS = new Set(['SECTION', 'HEADER', 'FOOTER', 'MAIN', 'ARTICLE', 'NAV', 'ASIDE']);
const HOLDING = new Set([...BANDS, 'DIV', 'FIGURE', 'A']);
const IN_TEXT = new Set(
  'A ABBR B BR CITE CODE DEL EM I INS KBD MARK Q S SMALL SPAN STRONG SUB SUP TIME U'.split(' '),
);

/** Reads a style of an element: what is written on it, or what a stylesheet gives it. */
export type StyleOf = (element: HTMLElement) => Pick<CSSStyleDeclaration, 'getPropertyValue'>;

const written: StyleOf = (element) => element.style;

function elementsOf(element: Element): HTMLElement[] {
  return Array.from(element.children) as HTMLElement[];
}

function isBlank(node: Node): boolean {
  return (
    node.nodeType === Node.COMMENT_NODE ||
    (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim())
  );
}

/** Only words and what goes among words, such as bold letters and links. */
function isLine(element: Element): boolean {
  return elementsOf(element).every((each) => IN_TEXT.has(each.tagName) && isLine(each));
}

/** Paragraphs, headings and lists, one after the other. What lays them out itself holds things instead. */
function isWriting(element: HTMLElement, styleOf: StyleOf): boolean {
  const all = elementsOf(element);
  return (
    !/flex|grid/.test(styleOf(element).getPropertyValue('display')) &&
    !!element.textContent?.trim() &&
    all.length > 0 &&
    all.every((each) => WRITING.has(each.tagName)) &&
    !element.querySelector('img, table, svg, video, iframe') &&
    Array.from(element.childNodes).every(
      (node) => node.nodeType === Node.ELEMENT_NODE || isBlank(node),
    )
  );
}

function attributesOf(element: Element): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const { name, value } of Array.from(element.attributes)) {
    if (name !== 'style' && name !== 'class' && !name.startsWith('data-gjs'))
      attributes[name] = value;
  }
  return attributes;
}

function base(element: HTMLElement): Pick<Thing, 'tag' | 'attributes' | 'classes' | 'style'> {
  return {
    tag: element.tagName.toLowerCase(),
    attributes: attributesOf(element),
    classes: Array.from(element.classList),
    style: parseStyle(element.getAttribute('style') ?? ''),
  };
}

/** What a text keeps of the looks of a paragraph or a heading. */
const KEPT_IN_A_TEXT = new Set(['text-align', 'line-height', 'margin-left']);
/** What a text cannot hold. */
const NOT_WORDS =
  'img, picture, figure, table, svg, video, audio, iframe, object, embed, canvas, [data-edna]';

/**
 * True for a paragraph, a heading, a list or a quote that is written together with the ones next to it,
 * as one text. A paragraph or a heading with looks of its own that a text would not keep, such as a class,
 * stays a thing by itself.
 */
function joins(element: HTMLElement): boolean {
  if (!WRITING.has(element.tagName) || element.querySelector(NOT_WORDS)) return false;
  if (!LINES.has(element.tagName) || !isLine(element)) return true; // a text already, by itself
  const style = parseStyle(element.getAttribute('style') ?? '');
  return (
    element.getAttributeNames().every((name) => name === 'style') &&
    Object.keys(style).every((name) => KEPT_IN_A_TEXT.has(name))
  );
}

/** Several paragraphs, headings and lists as the one text they are. */
function textOf(run: readonly HTMLElement[]): Thing {
  return {
    kind: 'text',
    tag: 'div',
    attributes: {},
    classes: [],
    style: {},
    html: run.map((each) => each.outerHTML).join(''),
  };
}

/**
 * Reads things that stand one after the other. Loose words become a paragraph, and paragraphs, headings
 * and lists that follow each other become one text: a page made of words is not a hundred pieces.
 */
function readNodes(nodes: readonly Node[], document: Document, styleOf: StyleOf): Thing[] {
  const pieces: HTMLElement[] = [];
  let words: Node[] = [];
  const closeWords = () => {
    if (words.some((node) => !isBlank(node))) {
      const line = document.createElement('p');
      line.append(...words.map((node) => node.cloneNode(true)));
      pieces.push(line);
    }
    words = [];
  };
  for (const node of nodes) {
    const inline =
      node.nodeType === Node.TEXT_NODE ||
      (IN_TEXT.has(node.nodeName) && !standsAlone(node as HTMLElement, styleOf));
    if (inline) words.push(node);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      closeWords();
      pieces.push(node as HTMLElement);
    }
  }
  closeWords();

  const things: Thing[] = [];
  let run: HTMLElement[] = [];
  const closeRun = () => {
    if (run.length > 1) things.push(textOf(run));
    else if (run.length) things.push(readThing(run[0]!, styleOf));
    run = [];
  };
  for (const piece of pieces) {
    if (joins(piece)) run.push(piece);
    else {
      closeRun();
      things.push(readThing(piece, styleOf));
    }
  }
  closeRun();
  return things;
}

/** Reads everything in an element. */
function readInside(element: Element, styleOf: StyleOf): Thing[] {
  return readNodes(Array.from(element.childNodes), element.ownerDocument, styleOf);
}

/** Where a picture stands across its line, said the way the settings say it. */
const STANDS: Readonly<Record<string, Style>> = {
  center: { display: 'block', 'margin-left': 'auto', 'margin-right': 'auto' },
  right: { display: 'block', 'margin-left': 'auto' },
};

/**
 * A paragraph with nothing in it but a picture is that picture: what writes texts puts each picture in a
 * paragraph of its own. One that says more than where the picture stands is left as it is.
 */
function readLonePicture(element: HTMLElement, styleOf: StyleOf): Thing | null {
  if (element.tagName !== 'P') return null;
  const nodes = Array.from(element.childNodes).filter(
    (node) => !isBlank(node) && node.nodeName !== 'BR',
  );
  const [only] = nodes as HTMLElement[];
  if (nodes.length !== 1 || !/^(IMG|PICTURE|A)$/.test(only!.nodeName)) return null;
  if (only!.tagName === 'A' && !only!.querySelector('img')) return null;
  const { 'text-align': side, ...more } = parseStyle(element.getAttribute('style') ?? '');
  if (element.getAttributeNames().some((name) => name !== 'style') || Object.keys(more).length) {
    return null;
  }
  const read = readThing(only!, styleOf);
  if (read.kind === 'picture') return { ...read, style: { ...STANDS[side ?? ''], ...read.style } };
  // A link with looks of its own around the picture: a box that opens an address.
  return read.kind === 'box' && !STANDS[side ?? ''] ? read : null;
}

/**
 * A link drawn as a button or around other things, and not a word of a text. In a box that is a link itself,
 * the buttons are written as `span`.
 */
function standsAlone(element: HTMLElement, styleOf: StyleOf): boolean {
  if (element.tagName !== 'A' && !isButtonInLink(element)) return false;
  const display = styleOf(element).getPropertyValue('display');
  return (
    !isLine(element) || element.classList.contains(LINK) || (display !== '' && display !== 'inline')
  );
}

function isButtonInLink(element: HTMLElement): boolean {
  return element.tagName === 'SPAN' && !!element.id && !!element.closest(`a.${LINK}`);
}

/** A table, or a `div` with nothing but a table in it. Null when it has to be kept whole. */
function readTabular(element: HTMLElement, styleOf: StyleOf): Thing | null {
  const isTable = element.tagName === 'TABLE';
  const nodes = Array.from(element.childNodes).filter((node) => !isBlank(node));
  const table = isTable ? element : nodes.length === 1 ? nodes[0]! : null;
  if (table?.nodeName !== 'TABLE' || (!isTable && element.tagName !== 'DIV')) return null;
  const read = readTable(table as HTMLTableElement, styleOf, styleOf === written);
  if (!read) return null;
  const around = isTable ? { attributes: {}, classes: [], style: {} } : base(element);
  return {
    kind: 'table',
    tag: 'div',
    attributes: around.attributes,
    classes: around.classes,
    style: { ...read.style, ...around.style },
    html: read.html,
  };
}

function isGrid(element: HTMLElement, styleOf: StyleOf): boolean {
  return (
    element.childElementCount > 1 &&
    elementsOf(element).length > 1 &&
    /grid/.test(styleOf(element).getPropertyValue('display'))
  );
}

export function readThing(element: HTMLElement, styleOf: StyleOf = written): Thing {
  const { tagName: tag } = element;
  const same = base(element);
  const whole = (kind: Thing['kind']): Thing => ({ ...same, kind, html: element.innerHTML });

  if (element.hasAttribute(ELEMENT)) return whole('element');
  if (tag === 'IMG') return { ...same, kind: 'picture', html: '' };
  // One picture in several files is one picture here too, which keeps the list of its other files.
  const several = readPicture(element);
  if (several) {
    const image = base(several.image);
    const attributes = several.files
      ? { ...image.attributes, [FILES]: several.files }
      : image.attributes;
    return { ...image, attributes, kind: 'picture', html: '' };
  }
  if (tag === 'SPAN' && isButtonInLink(element)) return { ...whole('button'), tag: 'a' };
  if (tag === 'A' && element.classList.contains(LINK)) {
    const classes = same.classes.filter((name) => name !== LINK);
    return { ...same, tag: 'div', classes, kind: 'box', things: readInside(element, styleOf) };
  }
  const linked = readPictureLink(element, styleOf === written);
  if (linked) return { ...linked, kind: 'picture', tag: 'img', html: '' };
  const table = readTabular(element, styleOf);
  if (table) return table;
  const alone = readLonePicture(element, styleOf);
  if (alone) return alone;
  if (tag === 'HR') return { ...same, kind: 'rule', html: '' };
  if (tag === 'A' && isLine(element)) return whole('button');
  if (LINES.has(tag) && isLine(element)) return whole('line');
  if (WRITING.has(tag)) {
    // A list by itself is written in a box of text, so that more can be written around it.
    return {
      kind: 'text',
      tag: 'div',
      attributes: {},
      classes: [],
      style: {},
      html: element.outerHTML,
    };
  }
  // The words under a picture are written as any line is, or as a text when they are paragraphs.
  if (tag === 'FIGCAPTION' && isLine(element)) return whole('line');
  if (tag === 'FIGCAPTION' && isWriting(element, styleOf)) return whole('text');
  if (!HOLDING.has(tag)) return whole('other');
  if (isGrid(element, styleOf)) {
    return {
      ...same,
      kind: 'columns',
      things: elementsOf(element).map((each) => readColumn(each, styleOf)),
      from: element,
    };
  }
  if (isWriting(element, styleOf)) return whole('text');
  const things = readInside(element, styleOf);
  if (!things.length && same.style['height'] && Object.keys(same.style).length === 1) {
    return whole('space');
  }
  return { ...same, kind: 'box', things };
}

function readColumn(element: HTMLElement, styleOf: StyleOf): Thing {
  if (element.tagName === 'DIV' && !isGrid(element, styleOf)) {
    return { ...base(element), kind: 'column', things: readInside(element, styleOf) };
  }
  return columnOf([readThing(element, styleOf)]);
}

/** A band of the page. What is in it stands in one `div`, which is made when there is none. */
function readSection(element: HTMLElement, styleOf: StyleOf): Thing {
  const same = base(element);
  const [only, ...more] = Array.from(element.childNodes).filter((node) => !isBlank(node));
  if (only && !more.length && only.nodeName === 'DIV') {
    const inside = only as HTMLElement;
    if (
      !isGrid(inside, styleOf) &&
      !isWriting(inside, styleOf) &&
      inside.style.position !== 'absolute'
    ) {
      const style: Style = { position: 'relative', 'z-index': '0', ...base(inside).style };
      const things = readInside(inside, styleOf);
      return {
        ...same,
        kind: 'section',
        things: [{ ...base(inside), kind: 'inside', style, things }],
      };
    }
  }
  const things = readInside(element, styleOf);
  return {
    ...same,
    kind: 'section',
    things: [thing('inside', 'div', { position: 'relative', 'z-index': '0' }, things)],
  };
}

export interface PageRead {
  /** The element around the sections, when there is one. */
  readonly root: Pick<Thing, 'attributes' | 'classes' | 'style'> | null;
  readonly sections: readonly Thing[];
}

/** Reads a whole page. Everything on it ends up in a section. */
export function readPage(body: HTMLElement, styleOf: StyleOf = written): PageRead {
  const all = Array.from(body.childNodes).filter((node) => !isBlank(node));
  const first = all[0] as HTMLElement | undefined;
  const isRoot =
    all.length === 1 &&
    first!.nodeName === 'DIV' &&
    elementsOf(first!).length > 0 &&
    elementsOf(first!).every((each) => BANDS.has(each.tagName));
  const holder = isRoot ? first! : body;

  const sections: Thing[] = [];
  let loose: Thing[] = [];
  const close = () => {
    if (loose.length) sections.push(sectionOf(loose));
    loose = [];
  };
  let pile: Node[] = [];
  const unpile = () => {
    if (pile.length) loose.push(...readNodes(pile, body.ownerDocument, styleOf));
    pile = [];
  };
  for (const node of Array.from(holder.childNodes)) {
    if (BANDS.has(node.nodeName)) {
      unpile();
      close();
      sections.push(readSection(node as HTMLElement, styleOf));
    } else pile.push(node);
  }
  unpile();
  close();
  return { root: isRoot ? base(first!) : null, sections };
}

/** Reads the HTML of a block: one thing or more, or whole sections. */
export function readBlock(html: string, document: Document): readonly Thing[] {
  const page = document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  const bands = elementsOf(page.body).some((each) => BANDS.has(each.tagName));
  return bands ? readPage(page.body).sections : readInside(page.body, written);
}
