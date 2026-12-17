import { type Style, parseStyle } from './css';
import { ELEMENT } from './elements';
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

/** Reads everything in an element. Loose words become a paragraph. */
function readInside(element: Element, styleOf: StyleOf): Thing[] {
  const things: Thing[] = [];
  let words: Node[] = [];
  const close = () => {
    if (words.some((node) => !isBlank(node))) {
      const line = element.ownerDocument.createElement('p');
      line.append(...words.map((node) => node.cloneNode(true)));
      things.push(readThing(line, styleOf));
    }
    words = [];
  };
  for (const node of Array.from(element.childNodes)) {
    const inline =
      node.nodeType === Node.TEXT_NODE ||
      (IN_TEXT.has(node.nodeName) && !standsAlone(node as HTMLElement, styleOf));
    if (inline) words.push(node);
    else if (node.nodeType === Node.ELEMENT_NODE) {
      close();
      things.push(readThing(node as HTMLElement, styleOf));
    }
  }
  close();
  return things;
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
  if (tag === 'SPAN' && isButtonInLink(element)) return { ...whole('button'), tag: 'a' };
  if (tag === 'A' && element.classList.contains(LINK)) {
    const classes = same.classes.filter((name) => name !== LINK);
    return { ...same, tag: 'div', classes, kind: 'box', things: readInside(element, styleOf) };
  }
  const linked = readPictureLink(element, styleOf === written);
  if (linked) return { ...linked, kind: 'picture', tag: 'img', html: '' };
  const table = readTabular(element, styleOf);
  if (table) return table;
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
  if (!HOLDING.has(tag)) return whole('other');
  if (isGrid(element, styleOf)) {
    return {
      ...same,
      kind: 'columns',
      things: elementsOf(element).map((each) => readColumn(each, styleOf)),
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
  const pile = body.ownerDocument.createElement('div');
  const unpile = () => {
    if (pile.childNodes.length) loose.push(...readInside(pile, styleOf));
    pile.replaceChildren();
  };
  for (const node of Array.from(holder.childNodes)) {
    if (BANDS.has(node.nodeName)) {
      unpile();
      close();
      sections.push(readSection(node as HTMLElement, styleOf));
    } else if (node.nodeType === Node.ELEMENT_NODE && !IN_TEXT.has(node.nodeName)) {
      unpile();
      loose.push(readThing(node as HTMLElement, styleOf));
    } else pile.append(node.cloneNode(true));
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
