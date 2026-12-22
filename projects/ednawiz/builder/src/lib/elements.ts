import type { EdnaIconShapes } from 'ednawiz';
import type { EdnaOption } from 'ednawiz/rich-text';
import type { Part, Stage } from './stage';
import type { Thing } from './things';

/** One thing a person sets on an element of the app's own. */
export interface EdnaElementSetting {
  /** Letters and digits, starting with a letter: 'price', 'buttonText'. */
  readonly name: string;
  /** In English. Its label key is 'page.set.element.', the element's id, a dot and this name. */
  readonly label: string;
  /**
   * How it is asked: a line of words when left out. 'lines' is several lines, 'address' a link that is
   * checked as every link is, 'picture' a file, an address or one of the app's own pictures, and a 'switch'
   * is 'yes' or nothing.
   */
  readonly control?: 'words' | 'lines' | 'choice' | 'color' | 'switch' | 'picture' | 'address';
  /** For a 'choice'. */
  readonly options?: readonly EdnaOption[];
  /** What it is on a new element. Empty when left out. */
  readonly value?: string;
}

/**
 * An element of the app's own: something with settings, which the app draws from them. It stays one thing
 * on the page: it is moved, sized and placed as a whole, and changed by its settings.
 */
export interface EdnaElement {
  /** It is written in the HTML, so it must not change once pages have been made with it. */
  readonly id: string;
  /** In English. Its label key is 'page.block.' and the id. */
  readonly label: string;
  /** Where it stands in the list of blocks: among the things, when left out. */
  readonly group?: string;
  readonly icon?: EdnaIconShapes;
  /** How wide it is when it is dropped at a free place, in pixels. */
  readonly width?: number;
  readonly settings: readonly EdnaElementSetting[];
  /**
   * Its HTML for these values. It is asked again each time one of them changes, and when a page is opened,
   * so a page follows what the element is today. Write it with `ednaHtml`, which keeps what a person typed
   * from being read as HTML. Scripts and forms are taken out of it.
   */
  render(values: Readonly<Record<string, string>>): string | { toString(): string };
  /**
   * The CSS of what it draws. It is part of the page's CSS while the page has one of these. Name your
   * classes so that they are only yours: the rules are for the whole page the HTML is shown on.
   */
  readonly css?: string;
  /**
   * For an element that draws itself with a script of its own: a web component. `render` then gives its
   * tag, such as `<garden-map zoom="3"></garden-map>`. The tag is let through where every other unknown
   * one is taken out, and the script is loaded into the page while it is built. The page that shows the
   * HTML to its readers has to load the script itself.
   */
  readonly component?: EdnaWebComponent;
}

/** A web component an element is drawn by. */
export interface EdnaWebComponent {
  /** Its tag, with a hyphen in it: 'garden-map'. */
  readonly tag: string;
  /** The address of the script that defines it, loaded as a module. Your app's own: it runs in the builder. */
  readonly script?: string;
}

/** On an element that EdnaWiz draws itself, from a template of its own: what it draws is not cleaned. */
export const OURS = Symbol('edna-ours');

/** Says which element something is. Its settings are beside it, as `data-` attributes. */
export const ELEMENT = 'data-edna';

/** HTML that is safe to put in HTML: what was typed into it has been written as text. */
class Html {
  constructor(private readonly text: string) {}
  toString(): string {
    return this.text;
  }
}

const SIGNS: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function asText(value: unknown): string {
  if (value instanceof Html) return value.toString();
  if (Array.isArray(value)) return value.map(asText).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (sign) => SIGNS[sign]!);
}

/**
 * Writes HTML with values in it: `` ednaHtml`<h3>${values.title}</h3>` ``. Each value is written as text,
 * so a `<` that somebody typed stays a `<` to read. A piece made with `ednaHtml` itself, or a list of them,
 * is put in as HTML. Nothing is written for `false`, `null` and `undefined`.
 */
export function ednaHtml(pieces: TemplateStringsArray, ...values: readonly unknown[]): Html {
  return new Html(pieces.reduce((all, piece, at) => all + asText(values[at - 1]) + piece));
}

/** The attribute a setting is kept in: 'buttonText' is `data-button-text`. */
export function attributeOf(name: string): string {
  return `data-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;
}

/** The CSS of the elements, each with a mark before and after it, to find it again when a page is opened. */
export function elementCss(elements: readonly EdnaElement[]): string {
  return elements.map(({ id, css }) => (css ? `/*${id}*/${css}/*.*/` : '')).join('');
}

/** A page's CSS without that of any element, whatever it was when the page was made. */
export function withoutElementCss(css: string): string {
  return css.replace(/\/\*[\w-]+\*\/[^]*?\/\*\.\*\//g, '');
}

/** The elements one builder has, and what they look like. */
export class Elements {
  private readonly byId: ReadonlyMap<string, EdnaElement>;

  constructor(
    readonly list: readonly EdnaElement[] = [],
    /** Takes scripts and the like out of HTML. */
    private readonly clean: (html: string) => string = (html) => html,
  ) {
    this.byId = new Map(list.map((each) => [each.id, each]));
  }

  /** Which element something is. Null when it is none, or one this app does not have. */
  of(component: Part): EdnaElement | null {
    return this.byId.get(String(component.getAttributes()[ELEMENT] ?? '')) ?? null;
  }

  /** What is set on one, with what a new one has for the rest. */
  values(element: EdnaElement, component: Part): Record<string, string> {
    const said = component.getAttributes();
    return Object.fromEntries(
      element.settings.map(({ name, value = '' }) => {
        const own: unknown = said[attributeOf(name)];
        return [name, own === undefined ? value : String(own)];
      }),
    );
  }

  private html(element: EdnaElement, values: Readonly<Record<string, string>>): string {
    const drawn = String(element.render(values));
    return (element as { [OURS]?: boolean })[OURS] ? drawn : this.clean(drawn);
  }

  /** Changes one setting, and draws it again. */
  set(stage: Stage, component: Part, element: EdnaElement, name: string, value: string): void {
    component.addAttributes({ [attributeOf(name)]: value });
    stage.setHtml(component, this.html(element, this.values(element, component)));
  }

  /** A new one, as it is put on the page. */
  thing(element: EdnaElement): Thing {
    const values = Object.fromEntries(
      element.settings.map(({ name, value = '' }) => [name, value]),
    );
    const attributes = Object.fromEntries(
      element.settings.map(({ name, value = '' }) => [attributeOf(name), value]),
    );
    return {
      kind: 'element',
      tag: 'div',
      attributes: { [ELEMENT]: element.id, ...attributes },
      classes: [],
      style: {},
      html: this.html(element, values),
    };
  }

  /** Draws every element of a page again: what an element looks like may have changed since it was saved. */
  refresh(stage: Stage, within: Part = stage.page): void {
    for (const each of stage.inner(within)) {
      const element = this.of(each);
      if (element) stage.setHtml(each, this.html(element, this.values(element, each)));
      else this.refresh(stage, each);
    }
  }

  /**
   * For HTML that went through the cleaner, with no page open: draws again the elements that are EdnaWiz's
   * own. What they are made of, such as a form, does not pass the cleaner, and is made here from their
   * settings alone, as it is when a page is opened.
   */
  redraw(page: Element): void {
    for (const each of Array.from(page.querySelectorAll(`[${ELEMENT}]`))) {
      const element = this.byId.get(each.getAttribute(ELEMENT) ?? '');
      if (!element || !(element as { [OURS]?: boolean })[OURS] || !page.contains(each)) continue;
      const values = Object.fromEntries(
        element.settings.map(({ name, value = '' }) => [
          name,
          each.getAttribute(attributeOf(name)) ?? value,
        ]),
      );
      each.innerHTML = this.html(element, values);
    }
  }

  /** The CSS a page needs for the elements it has. */
  cssFor(page: Element): string {
    return elementCss(this.list.filter(({ id }) => page.querySelector(`[${ELEMENT}="${id}"]`)));
  }
}
