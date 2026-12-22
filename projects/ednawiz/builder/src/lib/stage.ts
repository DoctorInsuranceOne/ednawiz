import { signal } from '@angular/core';
import { ɵhexColors as hexColors } from 'ednawiz';
import type { Component as Part, Editor } from 'grapesjs';
import { type Style, together } from './css';
import { Elements } from './elements';
import {
  type EdnaPage,
  type EdnaWebFont,
  PROJECT,
  type Project,
  fontCssFor,
  markOf,
  neededCss,
} from './page';
import { withoutEmptyCaptions } from './caption';
import { writePictures } from './files';
import { writeLinks } from './links';
import { lookOf, lookStyle } from './looks';
import { type EdnaKind, HOLDERS, type Thing } from './things';
import { type EdnaWidth, mediaOf } from './widths';

export type { Part };

/** A change to the style: null takes a property away. */
export type StyleChange = Readonly<Record<string, string | null>>;

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const PREFIX = 'edna-';
const KINDS: readonly EdnaKind[] = [
  'section',
  'inside',
  'columns',
  'column',
  'box',
  'text',
  'line',
  'button',
  'picture',
  'table',
  'element',
  'rule',
  'space',
  'other',
];

/**
 * The page being built. Everything the builder does to it goes through here, and this is the only place
 * that knows the engine (GrapesJS), which keeps the page, its styles and its history.
 */
export class Stage {
  /** Goes up with every change. What is drawn from the page reads it. */
  readonly version = signal(0);
  readonly selected = signal<Part | null>(null);
  /** Which of the widths is being arranged. */
  readonly at = signal(0);

  /** Told after each change the person makes. */
  changed: () => void = () => undefined;
  /** The elements of the app's own. */
  elements = new Elements();
  /** The fonts the app loads with a page. */
  fonts: readonly EdnaWebFont[] = [];

  constructor(
    readonly engine: Editor,
    readonly widths: readonly EdnaWidth[],
  ) {}

  // What there is ------------------------------------------------------------------------------------

  get page(): Part {
    return this.engine.getWrapper()!;
  }

  width(): EdnaWidth {
    return this.widths[this.at()]!;
  }

  kind(component: Part): EdnaKind {
    const type = String(component.get('type'));
    return type.startsWith(PREFIX) ? (type.slice(PREFIX.length) as EdnaKind) : 'page';
  }

  holds(component: Part): boolean {
    return HOLDERS.has(this.kind(component));
  }

  inner(component: Part): Part[] {
    return component.components().models as Part[];
  }

  /** The nearest thing of a kind, from this one up. */
  up(component: Part | null | undefined, kind: EdnaKind): Part | null {
    for (let each = component; each; each = each.parent()) {
      if (this.kind(each) === kind) return each;
    }
    return null;
  }

  insideOf(section: Part): Part {
    return this.inner(section)[0]!;
  }

  /** True while it is on the page, and not taken away or undone. */
  isThere(component: Part): boolean {
    for (let each: Part | undefined = component; each; each = each.parent()) {
      if (each === this.page) return true;
    }
    return false;
  }

  element(component: Part): HTMLElement | null {
    return component.getEl() ?? null;
  }

  /** The HTML in it, for the kinds that hold no other things. */
  html(component: Part): string {
    return String(component.get('content') ?? '');
  }

  setHtml(component: Part, html: string): void {
    component.set('content', html);
  }

  /** What a person sees under the pointer. The `div` in a section counts as the section. */
  thingAt(target: EventTarget | null): Part | null {
    for (let each = target as Element | null; each; each = each.parentElement) {
      const found = each.id ? this.engine.Components.getById(each.id) : null;
      if (found && this.element(found) === each) {
        return this.kind(found) === 'inside' ? (found.parent() ?? null) : found;
      }
    }
    return null;
  }

  /** Where it is in the page's own window. */
  box(component: Part): Box {
    const { left, top, width, height } = this.element(component)!.getBoundingClientRect();
    return { left, top, width, height };
  }

  /** The room inside its border: what free things in it are measured from. */
  room(part: Part): Box {
    const box = this.box(part);
    const { clientLeft = 0, clientTop = 0, clientWidth = 0 } = this.element(part) ?? {};
    const width = clientWidth || box.width;
    return {
      left: box.left + clientLeft,
      top: box.top + clientTop,
      width,
      height: box.height - 2 * clientTop,
    };
  }

  // Styles -------------------------------------------------------------------------------------------

  /** What is set for it at one width, and only there. */
  own(component: Part, at = this.at()): Style {
    return this.ruleStyle(`#${component.getId()}`, at);
  }

  /**
   * What holds for it at a width: what is set there and at the wider ones, over what the look it shares
   * with other things says.
   */
  style(component: Part, at = this.at()): Style {
    const all: Record<string, string> = {};
    const look = lookOf(component);
    // What is set on the thing itself wins over its look at every width.
    for (let each = 0; look && each <= at; each++) Object.assign(all, lookStyle(this, look, each));
    for (let each = 0; each <= at; each++) Object.assign(all, this.own(component, each));
    return all;
  }

  setStyle(component: Part, change: StyleChange, at = this.at()): void {
    this.setRuleStyle(`#${component.getId()}`, change, at);
  }

  /** What one rule of the page says at one width: `#id` for a thing, `.class` for what several share. */
  ruleStyle(selector: string, at: number): Style {
    return (this.engine.Css.getRule(selector, this.media(at))?.getStyle() ?? {}) as Style;
  }

  setRuleStyle(selector: string, change: StyleChange, at: number): void {
    const rule = this.engine.Css.getRule(selector, this.media(at));
    const style: Record<string, string> = { ...(rule?.getStyle() as Style | undefined) };
    for (const [name, value] of Object.entries(change)) {
      delete style[name]; // written again at the end, so that the newest wins over a shorthand
      if (value !== null) style[name] = value;
    }
    if (!Object.keys(style).length) {
      if (rule) this.engine.Css.remove(rule);
      return;
    }
    this.engine.Css.setRule(selector, style, this.media(at));
  }

  dropRule(selector: string, at: number): void {
    const rule = this.engine.Css.getRule(selector, this.media(at));
    if (rule) this.engine.Css.remove(rule);
  }

  private media(at: number): { atRuleType?: string; atRuleParams?: string } {
    const media = mediaOf(this.widths[at]!);
    return media ? { atRuleType: 'media', atRuleParams: media } : {};
  }

  // Changes ------------------------------------------------------------------------------------------

  /** One step of the history: everything done in `work` is undone together. */
  edit<T>(work: () => T): T {
    const result = work();
    this.touched();
    return result;
  }

  add(what: Thing, into: Part, at = this.inner(into).length): Part {
    const [component] = into.append(definition(what), { at });
    this.dress(component!, what);
    return component!;
  }

  move(component: Part, into: Part, at: number): void {
    component.move(into, { at });
  }

  remove(component: Part): void {
    component.remove();
  }

  copy(component: Part): Part {
    const parent = component.parent()!;
    const [copy] = parent.append(component.clone(), { at: component.index() + 1 });
    return copy!;
  }

  /** Puts the styles read with a thing on what was made of it. */
  private dress(component: Part, what: Thing): void {
    if (Object.keys(what.style).length) this.setStyle(component, what.style, 0);
    const inner = this.inner(component);
    what.things?.forEach((each, index) => this.dress(inner[index]!, each));
  }

  // The history --------------------------------------------------------------------------------------

  undo(): void {
    this.engine.UndoManager.undo();
    this.settle();
  }

  redo(): void {
    this.engine.UndoManager.redo();
    this.settle();
  }

  canUndo(): boolean {
    return this.engine.UndoManager.hasUndo();
  }

  canRedo(): boolean {
    return this.engine.UndoManager.hasRedo();
  }

  private settle(): void {
    const selected = this.selected();
    if (selected && !this.isThere(selected)) this.selected.set(null);
    this.touched();
  }

  private touched(): void {
    this.version.update((version) => version + 1);
    this.changed();
  }

  /** Adds a stylesheet that is not from a project. */
  addCss(css: string): void {
    this.engine.Css.addRules(css);
    for (const rule of this.engine.Css.getAll().models) {
      rule.setStyle(together(rule.getStyle() as Style) as never);
    }
  }

  // In and out ---------------------------------------------------------------------------------------

  /** Starts with another page. Its history starts too. */
  open(work: () => void): void {
    this.selected.set(null);
    this.page.components('');
    this.engine.Css.clear();
    work();
    this.elements.refresh(this);
    this.engine.UndoManager.clear();
    this.version.update((version) => version + 1);
  }

  /** Opens a page the builder wrote itself, exactly as it was. */
  openProject(project: Project): void {
    this.open(() => {
      const { id, class: classes } = project.root['attributes'] as Record<string, string>;
      if (id) this.page.setId(id);
      if (classes) this.page.setClass(classes.split(' '));
      this.engine.Css.load({ styles: structuredClone(project.styles) } as never);
      this.page.append(structuredClone(project.things) as never);
    });
  }

  /**
   * Something as an element, with what is in it. Not from one text of HTML: a browser that reads a link in a
   * link there takes the two apart.
   */
  private written(component: Part, page: Document): Element {
    const inner = this.inner(component);
    if (!inner.length) {
      const template = page.createElement('template');
      template.innerHTML = component.toHTML();
      return template.content.firstElementChild!;
    }
    const element = page.createElement(String(component.get('tagName')));
    for (const [name, value] of Object.entries(component.getAttrToHTML())) {
      element.setAttribute(name, String(value));
    }
    element.append(...inner.map((each) => this.written(each, page)));
    return element;
  }

  save(): EdnaPage {
    const root = this.page;
    const id = root.getId();
    const document = globalThis.document.implementation.createHTMLDocument();
    const holder = document.createElement('div');
    holder.id = id;
    const classes = root.getClasses().join(' ');
    if (classes) holder.className = classes;
    holder.append(...this.inner(root).map((each) => this.written(each, document)));
    writeLinks(holder);
    writePictures(holder);
    withoutEmptyCaptions(holder);
    const html = hexColors(holder.outerHTML);
    const own = this.engine.getCss({ avoidProtected: true }) ?? '';
    const css = hexColors(
      fontCssFor(this.fonts, html, own) +
        neededCss(`#${id}`, holder) +
        this.elements.cssFor(holder) +
        own,
    );
    const project: Project = {
      version: PROJECT,
      of: markOf(html, css),
      root: { attributes: { ...root.getAttributes(), id } },
      things: JSON.parse(JSON.stringify(root.components())) as unknown,
      styles: JSON.parse(JSON.stringify(this.engine.Css.getAll())) as unknown,
    };
    return { html, css, project };
  }
}

function definition(what: Thing): Record<string, unknown> {
  return {
    type: PREFIX + what.kind,
    tagName: what.tag,
    attributes: { ...what.attributes },
    classes: [...what.classes],
    ...(what.things ? { components: what.things.map(definition) } : { content: what.html ?? '' }),
  };
}

/** Tells the engine about our kinds. It must never guess one by itself: we say what each thing is. */
export function teach(engine: Editor): void {
  for (const kind of KINDS) {
    engine.Components.addType(PREFIX + kind, {
      isComponent: () => false,
      model: { defaults: { name: kind, void: kind === 'picture' || kind === 'rule' } },
    });
  }
}
