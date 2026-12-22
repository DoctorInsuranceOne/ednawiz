import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  EDNAWIZ_CONFIG,
  EDNA_ICONS,
  EdnaIcon,
  type EdnaLabels,
  ɵEdnaBar as EdnaBar,
} from 'ednawiz';
import {
  type ɵBesideView as BesideView,
  ɵEdnaTextBeside as EdnaTextBeside,
  type ɵSay as Say,
  ɵEdnaTextToolbar as EdnaTextToolbar,
  ɵtextTools as textTools,
} from 'ednawiz/rich-text';
import type { EdnaBlock } from './blocks';
import { type EdnaElement, Elements, elementCss } from './elements';
import { startStage } from './engine';
import { EdnaBuilderFind } from './find-panel';
import { Hand } from './hand';
import { WORDS, type Word } from './labels';
import { EdnaBuilderLayers } from './layers';
import { land, nextTo } from './layout';
import { loadCleaner, open } from './open';
import { EdnaBuilderOver, PLUS } from './over';
import { type EdnaPage, fontCss, projectOf } from './page';
import { readBlock } from './read';
import { EdnaBuilderSettings } from './settings-panel';
import { type EdnaBuilderSetup, pageSetup } from './setup';
import type { Part, Stage } from './stage';
import { growTable } from './table-text';
import { WRITTEN } from './things';
import { type Typing, isLine, startTyping } from './typing';
import { View } from './view';

/** As long as the second press of a double press may take, in milliseconds. */
const DOUBLE_PRESS = 500;

/** Something in the list of blocks: a block, or an element of the app's own. */
type Offered = Omit<EdnaBlock, 'html'> & { readonly html?: string; readonly element?: EdnaElement };

/**
 * A page builder. Blocks are dragged to the page, moved, put side by side or anywhere, sized and styled,
 * with no code. It gives back HTML and CSS.
 *
 * ```html
 * <edna-builder [(page)]="page" style="height: 100vh" />
 * ```
 */
@Component({
  selector: 'edna-builder',
  imports: [
    EdnaBar,
    EdnaBuilderFind,
    EdnaBuilderLayers,
    EdnaBuilderOver,
    EdnaBuilderSettings,
    EdnaIcon,
    EdnaTextBeside,
    EdnaTextToolbar,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The page is drawn by the engine, outside Angular's templates, so scoped styles would not reach it.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './builder.html',
  styleUrl: './builder.css',
  host: { class: 'edna-root edna-builder' },
})
export class EdnaBuilder {
  /**
   * The page. It changes when the person changes it, and only then. Keep the whole of it: `html` and `css`
   * are the page, and `project` opens it again exactly as it was.
   */
  readonly page = model<EdnaPage>({ html: '' });
  /** What the builder offers: everything a web page can have, when there is none. Read once, at the start. */
  readonly setup = input<EdnaBuilderSetup>();
  /** Words to show instead of the English ones. They win over the ones given to `provideEdnaWiz`. */
  readonly labels = input<EdnaLabels>({});
  /**
   * Told each time a page is opened, and what it was opened from: its `project` (exactly as it was), its
   * `html` (read as well as it can be, because it has no project or was changed since), or `nothing`.
   */
  readonly opened = output<{ readonly from: 'project' | 'html' | 'nothing' }>();

  protected readonly icons = EDNA_ICONS;
  protected readonly tabs = ['blocks', 'layers'] as const;
  protected readonly list = signal<'blocks' | 'layers'>('blocks');
  /** The panel that is open when there is no room for both. */
  protected readonly open = signal<'blocks' | 'settings' | null>(null);
  protected readonly stage = signal<Stage | null>(null);
  protected readonly view = signal<View | null>(null);
  protected readonly hand = signal<Hand | null>(null);
  protected readonly typing = signal<Typing | null>(null);
  protected readonly typed = signal(0);
  protected readonly problem = signal('');
  protected readonly failed = signal(false);
  /** The page that is open was put together again from its HTML, though it came with a project. */
  protected readonly rebuilt = signal(false);
  /** Words are being looked for on the whole page. */
  protected readonly finding = signal(false);
  /** How far the tools for a text reach over the page, in pixels. Nothing when they fit in the bar. */
  protected readonly reach = signal(0);
  /**
   * True for a moment after a text is opened. A press on a text that is selected already opens it, and may
   * be the first press of two: the second one belongs to the page, where the person aimed it. Until then
   * the tools take no press and the page stays where it is.
   */
  protected readonly fresh = signal(false);

  protected readonly used = computed(() => this.setup() ?? pageSetup());
  private readonly config = inject(EDNAWIZ_CONFIG);
  private readonly mine = computed<EdnaLabels>(() => ({ ...this.config.labels, ...this.labels() }));
  protected readonly say = computed<Say>(() => {
    const words = this.mine();
    return (key, english) => words[key] ?? english;
  });
  protected readonly words = computed(() => (word: Word) => this.say()(word, WORDS[word]));
  protected readonly name = computed(() => (component: Part) => {
    const stage = this.stage();
    const kind = stage ? stage.kind(component) : 'other';
    if (kind === 'line' && component.get('tagName') === 'p') return this.word('page.kind.text');
    if (component.get('tagName') === 'figcaption') return this.word('page.kind.caption');
    const element = stage?.elements.of(component);
    if (element) return this.say()(`page.block.${element.id}`, element.label);
    return this.word(`page.kind.${kind}`);
  });

  protected readonly blocks = computed(() => {
    const groups = new Map<string, Offered[]>();
    const { blocks, elements } = this.used();
    const all: Offered[] = [
      ...blocks,
      ...elements.map((element) => ({ ...element, group: element.group ?? 'basic', element })),
    ];
    for (const block of all) {
      groups.set(block.group, [...(groups.get(block.group) ?? []), block]);
    }
    return [...groups].map(([id, blocks]) => ({
      id,
      label: WORDS[`page.group.${id}` as Word] ?? id,
      blocks,
    }));
  });
  protected readonly textTools = computed(() => {
    const typing = this.typing();
    return typing ? textTools(typing.profile) : [];
  });

  private readonly settings = viewChild(EdnaBuilderSettings);
  private readonly writing = viewChild<ElementRef<HTMLElement>>('writing');
  private readonly finder = viewChild(EdnaBuilderFind);
  private readonly room = viewChild.required<ElementRef<HTMLElement>>('room');
  private readonly frame = viewChild.required<ElementRef<HTMLElement>>('frame');
  private readonly space = signal({ width: 0, height: 0 });
  /** A page wider than the room there is gets drawn smaller, so that its widths stay true. */
  protected readonly fitted = computed(() => {
    const { width: room, height: high } = this.space();
    const at = this.stage()?.at() ?? 0;
    const { size } = this.used().widths[at]!;
    const width = at === 0 ? Math.max(size, room) : size;
    const scale = Math.min(1, room / width) || 1;
    const left = Math.max(0, (room - width * scale) / 2);
    return { width, height: high / scale, transform: `translateX(${left}px) scale(${scale})` };
  });

  /** The page as the host last gave it or last received it. */
  private known: EdnaPage | null = null;
  private clean: (html: string) => string = (html) => html;
  private waiting = false;
  private destroyed = false;
  private readonly ended = inject(DestroyRef);

  constructor() {
    // Only in a browser: nothing here runs on a server.
    afterNextRender(() => {
      const room = this.room().nativeElement;
      const measure = () => {
        this.space.set({ width: room.clientWidth, height: room.clientHeight });
        this.moved();
      };
      measure();
      this.watchSize(room, measure);
      void this.start().catch((error: unknown) => {
        this.failed.set(true);
        throw error;
      });
    });
    effect(() => {
      const page = this.page();
      if (this.stage()) untracked(() => this.load(page));
    });
    effect(() => {
      // What is drawn over the page follows the frame, once it has its new size.
      this.fitted();
      untracked(() => queueMicrotask(() => this.moved()));
    });
    effect((onCleanup) => {
      // The tools for a text may need more rows than the bar has: see `uncover`.
      const bar = this.writing()?.nativeElement;
      if (!bar) {
        untracked(() => this.giveBack());
        return;
      }
      // The press that opened the text may be the first of two: see `fresh`.
      untracked(() => this.fresh.set(true));
      const settle = setTimeout(() => {
        this.fresh.set(false);
        this.uncover(bar);
      }, DOUBLE_PRESS);
      onCleanup(() => clearTimeout(settle));
      if (typeof ResizeObserver === 'undefined') return;
      // In the next frame: moving the page while sizes are being told makes the browser complain.
      const watch = new ResizeObserver(() => requestAnimationFrame(() => this.uncover(bar)));
      watch.observe(bar);
      onCleanup(() => watch.disconnect());
    });
    this.ended.onDestroy(() => {
      this.typing()?.editor.destroy();
      this.destroyed = true;
      this.stage()?.engine.destroy();
    });
  }

  /** The page as it is at this moment, with what is being written. */
  read(): EdnaPage {
    return this.stage()?.save() ?? this.page();
  }

  private async start(): Promise<void> {
    const setup = this.used();
    const components = setup.elements.flatMap(({ component }) => component ?? []);
    const [{ stage, frame }, clean] = await Promise.all([
      startStage(
        this.frame().nativeElement,
        setup.widths,
        this.word('page.empty'),
        this.word('page.captionHere'),
        fontCss(setup.webFonts ?? []) + elementCss(setup.elements),
        { css: setup.siteCss, classes: setup.siteClass },
      ),
      loadCleaner(components.map(({ tag }) => tag)),
    ]);
    if (this.destroyed) {
      stage.engine.destroy();
      return;
    }
    this.clean = clean;
    stage.elements = new Elements(setup.elements, clean);
    stage.fonts = setup.webFonts ?? [];
    // The app's own scripts, for the elements that draw themselves: they run in the page being built.
    for (const { script } of components) {
      if (!script) continue;
      const loader = frame.contentDocument!.createElement('script');
      loader.type = 'module';
      loader.src = script;
      frame.contentDocument!.head.append(loader);
    }
    const view = new View(frame, this.room().nativeElement);
    const hand = new Hand(stage, view, {
      canFree: setup.free,
      name: (component) => this.name()(component),
      write: (component, at) => this.write(component, at),
    });
    this.listen(stage, view, hand);
    this.view.set(view);
    this.hand.set(hand);
    stage.changed = () => this.changed();
    this.stage.set(stage);
  }

  /** Until the builder is gone: one that watches an element that is gone too makes the browser complain. */
  private watchSize(element: Element, changed: () => void): void {
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(changed);
    watch.observe(element);
    this.ended.onDestroy(() => watch.disconnect());
  }

  private moved(): void {
    this.view()?.moved.update((count) => count + 1);
  }

  private listen(stage: Stage, view: View, hand: Hand): void {
    const { document, window } = view;
    const inText = (event: Event) =>
      !!this.typing()?.editor.view.dom.contains(event.target as Node | null);
    document.addEventListener('pointerdown', (event) => {
      if (inText(event)) return;
      this.stopTyping();
      hand.press(event);
    });
    document.addEventListener('pointermove', (event) => {
      if (event.buttons || event.pointerType === 'touch') return;
      hand.hovered.set(stage.thingAt(event.target));
    });
    document.documentElement.addEventListener('pointerleave', () => hand.hovered.set(null));
    document.addEventListener('dblclick', (event) => {
      const component = inText(event) ? null : stage.thingAt(event.target);
      if (component) this.write(component, { x: event.clientX, y: event.clientY });
    });
    // Links do not open and forms do not send while the page is being built.
    document.addEventListener('click', (event) => event.preventDefault(), true);
    document.addEventListener('dragstart', (event) => {
      if (!inText(event)) event.preventDefault();
    });
    document.addEventListener(
      'keydown',
      (event) => {
        if (inText(event)) {
          const line = isLine(stage, this.typing()!.component);
          if (event.key === 'Escape' || (event.key === 'Enter' && line && !event.shiftKey)) {
            event.preventDefault();
            event.stopPropagation();
            this.stopTyping();
            window.focus();
          }
        } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
          // The browser's own would look in what is on the screen, the builder's panels among it.
          event.preventDefault();
          this.find(true);
        } else if (hand.key(event)) event.preventDefault();
      },
      true,
    );
    document.addEventListener('scroll', () => this.moved(), { capture: true, passive: true });
    document.addEventListener('load', () => this.moved(), true); // a picture that arrived
    this.watchSize(document.body, () => this.moved());
  }

  // In and out ---------------------------------------------------------------------------------------

  private load(page: EdnaPage): void {
    const { known } = this;
    if (known && page.html === known.html && (page.css ?? '') === (known.css ?? '')) return;
    this.known = page;
    this.typing()?.stop();
    const { siteCss, siteClass } = this.used();
    open(this.stage()!, page, this.room().nativeElement.ownerDocument, this.clean, {
      css: siteCss,
      classes: siteClass,
    });
    this.problem.set('');
    // It had a project, and the project was not the one of this HTML and CSS: something changed them.
    const from = !page.html ? 'nothing' : projectOf(page) ? 'project' : 'html';
    this.rebuilt.set(from === 'html' && page.project !== undefined && page.project !== null);
    this.opened.emit({ from });
  }

  /** Several changes in one go are told once. */
  private changed(): void {
    if (this.waiting) return;
    this.waiting = true;
    queueMicrotask(() => {
      this.waiting = false;
      if (this.destroyed) return;
      const page = this.read();
      if (page.html === this.known?.html && page.css === this.known.css) return;
      this.known = page;
      this.page.set(page);
    });
  }

  // Writing ------------------------------------------------------------------------------------------

  protected readonly writeIn = (component: Part): void => this.write(component);

  private write(component: Part, at?: { x: number; y: number }): void {
    const stage = this.stage();
    if (stage?.elements.of(component) && !this.typing()) {
      // It is changed by its settings, and not on the page.
      stage.selected.set(component);
      this.open.set('settings');
      queueMicrotask(() => this.settings()?.focus());
      return;
    }
    if (!stage || !WRITTEN.has(stage.kind(component)) || this.typing()) return;
    stage.selected.set(component);
    this.hand()?.hovered.set(null);
    this.typing.set(
      startTyping(
        stage,
        component,
        this.used().text,
        {
          label: () => this.name()(component),
          words: () => this.mine(),
          problem: (sentence) => this.problem.set(sentence),
          moved: () => {
            this.typed.update((count) => count + 1);
            this.moved();
          },
          done: () => this.typing.set(null),
        },
        at,
        this.used().pictures,
      ),
    );
  }

  /** Adds a row or a column to a table, with the cursor in it. */
  protected readonly grow = (component: Part, what: 'row' | 'column'): void => {
    if (this.typing()?.component !== component) {
      this.stopTyping();
      this.write(component);
    }
    const typing = this.typing();
    if (typing) growTable(typing.editor, what);
  };

  /** Where the things in a text are on the screen: it is written in the frame of the page. */
  protected readonly besideView: BesideView = {
    box: (thing) => {
      const { left, top, width, height } = this.view()!.toScreen(thing.getBoundingClientRect());
      const high = height + 2 * PLUS; // the plus sign under a table stays free
      return { left, top, width, height: high, right: left + width, bottom: top + high };
    },
    page: () => this.room().nativeElement.getBoundingClientRect(),
  };

  protected stopTyping(): void {
    this.typing()?.stop();
    this.problem.set('');
  }

  /** The room made at the top of the page for the tools of a text, in the page's own pixels. */
  private made = 0;

  /**
   * The tools for a text stand over the top of the page when they need more than one row. What is being
   * written is kept out from under them: the page is scrolled up as far as it goes, and room is made at
   * its top for the rest. It happens a moment after the text was opened (see `fresh`), and again only when
   * the tools change their height.
   */
  private uncover(bar: HTMLElement): void {
    const typing = this.typing();
    const view = this.view();
    const element = typing && this.stage()?.element(typing.component);
    if (!view || !element || !bar.isConnected) return;
    const room = this.room().nativeElement.getBoundingClientRect();
    const over = Math.max(0, Math.round(bar.getBoundingClientRect().bottom - room.top));
    this.reach.set(over);
    if (!over || this.fresh()) return;
    const top = view.toScreen(element.getBoundingClientRect()).top - room.top;
    const hidden = (over + 8 - top) / view.scale();
    if (hidden <= 0) return;
    const { window, document } = view;
    const up = Math.min(window.scrollY, hidden);
    if (up > 0) window.scrollBy(0, -up);
    const rest = Math.ceil(hidden - up);
    if (rest <= 0) return;
    this.made += rest;
    document.documentElement.style.paddingTop = `${this.made}px`;
    this.moved();
  }

  /** The tools for a text are gone, and so is the room that was made for them. */
  private giveBack(): void {
    this.reach.set(0);
    this.fresh.set(false);
    if (!this.made) return;
    this.made = 0;
    const root = this.view()?.document.documentElement;
    if (root) root.style.paddingTop = '';
    this.moved();
  }

  // The bar and the blocks ---------------------------------------------------------------------------

  protected word(word: Word): string {
    return this.words()(word);
  }

  protected canUndo(): boolean {
    this.stage()?.version();
    return this.stage()?.canUndo() ?? false;
  }

  protected canRedo(): boolean {
    this.stage()?.version();
    return this.stage()?.canRedo() ?? false;
  }

  protected undo(): void {
    this.stopTyping();
    this.stage()?.undo();
  }

  protected redo(): void {
    this.stopTyping();
    this.stage()?.redo();
  }

  protected arrange(at: number): void {
    this.stopTyping();
    this.stage()?.at.set(at);
  }

  /** Opens or closes what finds words on the whole page. What is being written is put on the page first. */
  protected find(open = !this.finding()): void {
    this.stopTyping();
    if (open && this.finding()) this.finder()?.focus();
    this.finding.set(open);
    if (!open) this.view()?.window.focus();
  }

  protected toggle(panel: 'blocks' | 'settings'): void {
    this.open.update((open) => (open === panel ? null : panel));
  }

  private things(block: Offered) {
    if (block.element) return [this.stage()!.elements.thing(block.element)];
    return readBlock(block.html ?? '', this.room().nativeElement.ownerDocument);
  }

  private dragged = false;

  protected bring(event: PointerEvent, block: Offered): void {
    const hand = this.hand();
    this.dragged = false;
    if (!hand || event.button !== 0 || event.pointerType === 'touch') return;
    this.stopTyping();
    const label = this.say()(`page.block.${block.id}`, block.label);
    const what = { label, things: this.things(block), width: block.width ?? 320 };
    const stop = event.view?.document.documentElement.classList;
    stop?.add('edna-carrying');
    event.view?.addEventListener('pointerup', () => stop?.remove('edna-carrying'), { once: true });
    event.view?.addEventListener('pointermove', () => (this.dragged = true), { once: true });
    hand.bring(event, what, (component) => {
      this.stage()?.selected.set(component);
      this.view()?.window.focus();
    });
  }

  /** Pressing a block, or Enter on it, adds it next to what is selected. */
  protected add(event: Event, block: Offered): void {
    const stage = this.stage();
    if (!stage) return;
    if (this.dragged && (event as PointerEvent).detail > 0) {
      this.dragged = false;
      return; // it was dragged, and is on the page already
    }
    this.stopTyping();
    const things = this.things(block);
    const component = stage.edit(() => {
      let last: Part | null = null;
      for (const each of things) {
        last = land(
          stage,
          each,
          last ? { into: last.parent()!, at: last.index() + 1 } : nextTo(stage, each.kind),
        );
      }
      return last;
    });
    stage.selected.set(component);
    if (component)
      stage.element(component)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    this.open.set(null);
  }
}
