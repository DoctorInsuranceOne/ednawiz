import type { Config } from 'dompurify';
import { ɵusualVideoFrame as usualVideoFrame } from 'ednawiz/rich-text';
import type { Style } from './css';
import { stackColumns } from './layout';
import { type EdnaPage, ownCss, projectOf } from './page';
import { type StyleOf, readPage } from './read';
import type { Stage } from './stage';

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

/** Opens a page: as it was when the builder wrote it, or as well as it can be read. */
export function open(
  stage: Stage,
  page: EdnaPage,
  document: Document,
  clean: Cleaner = (html) => html,
): void {
  const project = projectOf(page);
  if (project) {
    stage.openProject({ ...project, things: safeThings(project.things, document, clean) });
    return;
  }
  const { html, css } = withoutStyles(clean, page, document);
  const { body, styleOf, done } = laidOut(html, css, document);
  const { root, sections } = readPage(body, styleOf);
  done();
  stage.open(() => {
    const id = root?.attributes['id'];
    if (id) stage.page.setId(id);
    if (root?.classes.length) stage.page.setClass([...root.classes]);
    // A page that says nothing about its letters gets plain ones, which can be changed.
    const style = root ? root.style : css ? {} : LETTERS;
    if (Object.keys(style).length) stage.setStyle(stage.page, style, 0);
    for (const section of sections) {
      const added = stage.add(section, stage.page);
      if (!css) stackColumns(stage, added); // it says nothing about narrow screens
    }
    if (css) stage.addCss(id ? ownCss(`#${id}`, css) : css);
  });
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
  const css = [...styles, page.css ?? ''].join('').replace(/@import[^;]*;/g, '');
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
): { body: HTMLElement; styleOf?: StyleOf; done(): void } {
  if (!css) {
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
  const style = page.createElement('style');
  style.textContent = css;
  page.head.append(style);
  page.body.innerHTML = html;
  return {
    body: page.body,
    styleOf: (element) => frame.contentWindow!.getComputedStyle(element),
    done: () => frame.remove(),
  };
}
