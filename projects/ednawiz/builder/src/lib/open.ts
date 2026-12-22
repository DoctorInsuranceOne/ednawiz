import type { Config } from 'dompurify';
import { ɵusualVideoFrame as usualVideoFrame } from 'ednawiz/rich-text';
import { writeShares } from './columns';
import type { Style } from './css';
import { TRACKS } from './layout';
import { type EdnaPage, cleanCss, ownCss, projectOf } from './page';
import { type StyleOf, readPage } from './read';
import type { Part, Stage } from './stage';
import type { Thing } from './things';
import type { EdnaWidth } from './widths';

const CLEAN: Config = {
  FORBID_TAGS: ['form', 'input', 'textarea', 'select', 'button'],
  // A frame is only let through when it shows a video: see `onlyVideos`.
  ADD_TAGS: ['iframe'],
  ADD_ATTR: ['target', 'allow', 'allowfullscreen', 'loading', 'referrerpolicy'],
  // An id may be anything: the styles of the page and the links inside it go by it. Left to itself the
  // cleaner drops those that a script could mistake for something else (`title`), and no script runs here.
  // What could get in the way of the editor is a `name`, which makes a picture answer for `document.body`.
  SANITIZE_DOM: false,
  FORBID_ATTR: ['name'],
};

const LETTERS: Style = { 'font-family': 'system-ui, sans-serif', 'line-height': '1.5' };

type Cleaner = (html: string) => string;
const cleaners = new Map<string, Promise<Cleaner>>();

/**
 * Loads what takes scripts and the like out of HTML. Only in a browser. `tags` are the web components
 * of the app's own elements: every other tag nobody knows is taken out.
 */
export function loadCleaner(tags: readonly string[] = []): Promise<Cleaner> {
  const known = [...tags].sort().join(' ');
  let cleaner = cleaners.get(known);
  if (!cleaner) {
    cleaner = import('dompurify').then(({ default: purify }) => {
      // One of our own: the app may use the cleaner too, and must not get our rules with it.
      const own = purify(window);
      own.addHook('uponSanitizeElement', onlyVideos);
      const config: Config = {
        ...CLEAN,
        CUSTOM_ELEMENT_HANDLING: {
          tagNameCheck: (tag) => tags.includes(tag),
          // Its settings, and never something that runs when it is pressed or loaded.
          attributeNameCheck: (name) => !/^on/i.test(name),
          allowCustomizedBuiltInElements: false,
        },
      };
      return (html) => own.sanitize(html, config) as string;
    });
    cleaners.set(known, cleaner);
  }
  return cleaner;
}

/** Takes out every frame that does not show a video of a site that is accepted, and nothing but it. */
function onlyVideos(node: Node, { tagName }: { tagName: string }): void {
  if (tagName !== 'iframe') return;
  const frame = node as Element;
  if (usualVideoFrame(frame.getAttribute('src') ?? '')) {
    frame.removeAttribute('srcdoc');
    return;
  }
  frame.remove();
}

/** The styles of the site a page is shown on, which are no part of the page. */
export interface Site {
  readonly css?: string;
  /** The classes of the element the site shows a page in. */
  readonly classes?: string;
}

/** Opens a page: as it was when the builder wrote it, or as well as it can be read. */
export function open(
  stage: Stage,
  page: EdnaPage,
  document: Document,
  clean: Cleaner = (html) => html,
  site: Site = {},
): void {
  const project = projectOf(page);
  if (project) {
    stage.openProject({ ...project, things: safeThings(project.things, document, clean) });
    return;
  }
  const { html, css } = withoutStyles(clean, page, document);
  const { body, styleOf, frame, done } = laidOut(html, css, document, site);
  const { root, sections } = readPage(body, styleOf);
  const left = frame ? leftToTheCss(columnsIn(sections), frame, stage.widths) : null;
  done();
  stage.open(() => {
    const id = root?.attributes['id'];
    if (id) stage.page.setId(id);
    if (root?.classes.length) stage.page.setClass([...root.classes]);
    // A page that says nothing about its letters gets plain ones, which can be changed. Where the site
    // has styles of its own, the site says what its letters are.
    const style = root ? root.style : css || site.css ? {} : LETTERS;
    if (Object.keys(style).length) stage.setStyle(stage.page, style, 0);
    const added = sections.map((section) => stage.add(section, stage.page));
    if (css) stage.addCss(id ? ownCss(`#${id}`, css) : css);
    // After the page's own rules are there: what they say about a narrow screen is left as it is.
    sections.forEach((section, at) => stack(stage, added[at]!, section, left));
  });
}

/**
 * Columns stand one under the other on the narrow screens, also on a page that comes with CSS of its own:
 * most of it says how things look and nothing about a phone. Where the CSS does arrange them for a narrow
 * screen, that is left to it.
 */
function stack(
  stage: Stage,
  component: Part,
  what: Thing,
  left: ReadonlyMap<Thing, readonly number[]> | null,
): void {
  if (what.kind === 'columns') {
    stage.widths.forEach((width, at) => {
      if (!width.stacks || !at || left?.get(what)?.includes(at)) return;
      if (stage.own(component, at)[TRACKS]) return;
      stage.setStyle(component, { [TRACKS]: writeShares([1]) }, at);
    });
  }
  const inner = stage.inner(component);
  what.things?.forEach((each, at) => stack(stage, inner[at]!, each, left));
}

function columnsIn(things: readonly Thing[], found: Thing[] = []): Thing[] {
  for (const each of things) {
    if (each.kind === 'columns' && each.from) found.push(each);
    if (each.things) columnsIn(each.things, found);
  }
  return found;
}

/** How many columns a grid has, from what the browser says of it. Null when it cannot be told. */
export function countTracks(value: string): number | null {
  const tracks = value
    .replace(/\[[^\]]*\]/g, ' ')
    .trim()
    .split(/\s+(?![^(]*\))/)
    .filter(Boolean);
  if (!tracks.length || tracks.some((each) => /^(none|subgrid|repeat\()/.test(each))) return null;
  return tracks.length;
}

/**
 * The rules that set the columns of something where the screen is narrow, and only there: under a `@media`
 * that holds now (`holds`) and does not on a wide screen (`wide`), or under a `@container`.
 */
export function narrowRules(
  rules: Iterable<CSSRule>,
  holds: (media: string) => boolean,
  wide: (media: string) => boolean,
  narrow = false,
  found: CSSStyleRule[] = [],
): CSSStyleRule[] {
  for (const rule of rules) {
    const inner = (rule as Partial<CSSGroupingRule>).cssRules;
    const media = (rule as Partial<CSSMediaRule>).media?.mediaText;
    if ('selectorText' in rule) {
      const { style } = rule as CSSStyleRule;
      if (narrow && style.getPropertyValue(TRACKS)) found.push(rule as CSSStyleRule);
    } else if (inner && media !== undefined) {
      if (holds(media)) narrowRules(inner, holds, wide, narrow || !wide(media), found);
    } else if (inner) {
      narrowRules(inner, holds, wide, narrow || 'containerQuery' in rule, found);
    }
  }
  return found;
}

function mediaIn(rules: Iterable<CSSRule>, found = new Set<string>()): Set<string> {
  for (const rule of rules) {
    const media = (rule as Partial<CSSMediaRule>).media?.mediaText;
    if (media !== undefined) found.add(media);
    const inner = (rule as Partial<CSSGroupingRule>).cssRules;
    if (inner) mediaIn(inner, found);
  }
  return found;
}

function fits(element: Element, selector: string): boolean {
  try {
    return element.matches(selector);
  } catch {
    return false; // a way of naming things this browser does not know
  }
}

/**
 * Asks the browser, at each width that stacks, whether the page's CSS arranges these columns there itself:
 * with a rule for narrow screens, or with a grid that takes as many columns as fit. Those are left to it.
 */
function leftToTheCss(
  columns: readonly Thing[],
  frame: HTMLIFrameElement,
  widths: readonly EdnaWidth[],
): Map<Thing, number[]> {
  const left = new Map<Thing, number[]>();
  const window = frame.contentWindow;
  if (!columns.length || !window || typeof window.matchMedia !== 'function') return left;
  const rules = () =>
    Array.from(frame.contentDocument!.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules));
  const count = (thing: Thing) =>
    countTracks(window.getComputedStyle(thing.from!).getPropertyValue(TRACKS));
  const holds = (media: string) => window.matchMedia(media).matches;
  const onWide = new Map([...mediaIn(rules())].map((media) => [media, holds(media)]));
  const wide = new Map(columns.map((each) => [each, count(each)]));
  const before = frame.style.width;
  widths.forEach((width, at) => {
    if (!at || !width.stacks) return;
    frame.style.width = `${width.size}px`;
    const said = narrowRules(rules(), holds, (media) => onWide.get(media) ?? false);
    for (const each of columns) {
      const now = count(each);
      const fewer = now !== null && now !== wide.get(each);
      if (fewer || said.some((rule) => fits(each.from!, rule.selectorText))) {
        left.set(each, [...(left.get(each) ?? []), at]);
      }
    }
  });
  frame.style.width = before;
  return left;
}

/**
 * A project is kept by the app, and what is kept somewhere can be tampered with. The cleaner judges each
 * thing in it as it judges HTML, and nothing is taken from it but what a thing needs: the engine would run
 * a `script` it finds there.
 */
function safeThings(things: unknown, document: Document, clean: Cleaner): unknown[] {
  if (!Array.isArray(things)) return [];
  const inert = document.implementation.createHTMLDocument();
  return things.flatMap((each: Record<string, unknown>) => {
    const { type, tagName = 'div', attributes = {}, classes = [], content, components } = each;
    if (!String(type).startsWith('edna-')) return [];
    const element = inert.createElement(String(tagName));
    for (const [name, value] of Object.entries(attributes as Record<string, unknown>)) {
      element.setAttribute(name, String(value));
    }
    inert.body.innerHTML = clean(element.outerHTML);
    const cleaned = inert.body.firstElementChild;
    if (cleaned?.localName !== element.localName) return [];
    const href = cleaned.getAttribute('href');
    if (href && !/ href=/.test(clean(link(inert, href)))) cleaned.removeAttribute('href');
    return [
      {
        type,
        tagName,
        attributes: Object.fromEntries(
          Array.from(cleaned.attributes, ({ name, value }) => [name, value]),
        ),
        classes,
        ...(content ? { content: clean(String(content)) } : {}),
        ...(components ? { components: safeThings(components, document, clean) } : {}),
      },
    ];
  });
}

/** The address of a picture is judged as that of a link, which is what it becomes. */
function link(document: Document, href: string): string {
  const element = document.createElement('a');
  element.setAttribute('href', href);
  return element.outerHTML;
}

/** Takes the `<style>` elements out of the HTML and puts them with the rest of the CSS. */
function withoutStyles(
  clean: Cleaner,
  page: EdnaPage,
  document: Document,
): { html: string; css: string } {
  const inert = document.implementation.createHTMLDocument();
  inert.body.innerHTML = page.html;
  const styles = Array.from(inert.querySelectorAll('style'), (style) => {
    style.remove();
    return style.textContent ?? '';
  });
  const css = cleanCss([...styles, page.css ?? ''].join(''));
  return { html: clean(inert.body.innerHTML), css };
}

/**
 * Lays the page out where nobody sees it, to ask the browser what its stylesheet does: which things stand
 * in columns is written there and not in the HTML.
 */
function laidOut(
  html: string,
  css: string,
  document: Document,
  site: Site,
): { body: HTMLElement; styleOf?: StyleOf; frame?: HTMLIFrameElement; done(): void } {
  if (!css && !site.css) {
    const inert = document.implementation.createHTMLDocument();
    inert.body.innerHTML = html;
    return { body: inert.body, done: () => undefined };
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin'); // no scripts
  frame.style.cssText =
    'position:absolute;left:-9999px;width:1200px;height:800px;visibility:hidden';
  document.body.append(frame);
  const page = frame.contentDocument!;
  // The site's styles first, as on the site: the page's own win over them.
  for (const text of [site.css, css]) {
    if (!text) continue;
    const style = page.createElement('style');
    style.textContent = text;
    page.head.append(style);
  }
  if (site.classes) page.documentElement.className = site.classes;
  page.body.innerHTML = html;
  return {
    body: page.body,
    styleOf: (element) => frame.contentWindow!.getComputedStyle(element),
    frame,
    done: () => frame.remove(),
  };
}
