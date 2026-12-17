import { signal } from '@angular/core';
import { type ɵFollow as Follow, ɵfollow as follow } from 'ednawiz';
import { moveLine, readShares, writeShares } from './columns';
import { short } from './css';
import { type Guide, free, groundOf, isFree, lineUp, makeRoom, placeOf, put } from './free';
import { type Carried, type Target, targetAt } from './landing';
import { TRACKS, copy, land, remove, step, tidy } from './layout';
import type { Box, Part, Stage } from './stage';
import { drawnWidths, withWidths, writeWidths } from './table';
import type { EdnaKind, Thing } from './things';
import type { View } from './view';

/** Which sides of a thing a handle moves: -1 is the left or the top, 1 the right or the bottom. */
export interface Handle {
  readonly id: string;
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

/** Something from the list of blocks, on its way to the page. */
export interface NewThings {
  readonly label: string;
  readonly things: readonly Thing[];
  /** How wide it is when it is placed freely, in pixels. */
  readonly width: number;
}

/** These are moved by their name or by the tools beside them, and not by pressing on them anywhere. */
const HELD = new Set<EdnaKind>(['page', 'section', 'inside', 'column']);
const SMALLEST = 24;

/** What the person does on the page with the pointer and the keys. */
export class Hand {
  readonly hovered = signal<Part | null>(null);
  readonly target = signal<Target | null>(null);
  readonly guides = signal<readonly Guide[]>([]);
  /** What is being carried, shown beside the pointer. On the screen. */
  readonly ghost = signal<{ x: number; y: number; label: string } | null>(null);
  /** Something is being dragged or sized: the tools get out of the way. */
  readonly busy = signal(false);
  /** A size to show while it changes. */
  readonly size = signal('');
  /** Things stay where they are dropped, instead of standing in line. */
  readonly freely = signal(false);

  constructor(
    private readonly stage: Stage,
    private readonly view: View,
    private readonly options: {
      readonly canFree: boolean;
      name(component: Part): string;
      write(component: Part, at?: { x: number; y: number }): void;
    },
  ) {}

  // Pressing on the page -----------------------------------------------------------------------------

  press(event: PointerEvent): void {
    if (event.button !== 0) return;
    const { stage } = this;
    const component = stage.thingAt(event.target);
    const before = stage.selected();
    stage.selected.set(component);
    if (!component || component === stage.page) {
      stage.selected.set(null);
      return;
    }
    const same = before === component;
    const write = () => {
      if (same) this.options.write(component, { x: event.clientX, y: event.clientY });
    };
    // With a finger, the first touch selects and the next one drags: the page can still be scrolled.
    if (HELD.has(stage.kind(component)) || (event.pointerType === 'touch' && !same)) {
      follow(event, { move: () => undefined, drop: () => undefined, press: write });
      return;
    }
    this.carry(event, component, write);
  }

  /** Drags something that is on the page. The press may be on the page or on what is drawn over it. */
  carry(event: PointerEvent, component: Part, press?: () => void): void {
    const inPage = event.view === this.view.window;
    const point = (x: number, y: number) => (inPage ? { x, y } : this.view.toPage(x, y));
    const { kind } = this.kindOf(component);
    const freely =
      isFree(this.stage, component) ||
      (this.options.canFree && !HELD.has(kind) && this.freely() !== event.altKey);
    if (freely) this.carryFreely(event, component, point, press);
    else this.carryInLine(event, component, point, press);
  }

  private kindOf(component: Part): Carried {
    return { kind: this.stage.kind(component), component };
  }

  private begin(event: PointerEvent, what: Omit<Follow, 'windows' | 'scroller'>): void {
    const { window } = this.view;
    const inPage = event.view === window;
    follow(event, {
      ...what,
      start: () => {
        this.busy.set(true);
        this.hovered.set(null);
        what.start?.();
      },
      end: () => {
        this.busy.set(false);
        this.target.set(null);
        this.guides.set([]);
        this.ghost.set(null);
        this.size.set('');
        what.end?.();
      },
      windows: [window, window.parent],
      scroller: () => {
        const frame = this.view.frame.getBoundingClientRect();
        const scale = inPage ? 1 : this.view.scale();
        return {
          top: inPage ? 0 : frame.top,
          bottom: inPage ? window.innerHeight : frame.bottom,
          by: (distance) => window.scrollBy(0, distance / scale),
        };
      },
    });
  }

  private carryInLine(
    event: PointerEvent,
    component: Part,
    point: (x: number, y: number) => { x: number; y: number },
    press?: () => void,
  ): void {
    const { stage, view } = this;
    const carried = this.kindOf(component);
    const element = stage.element(component)!;
    const label = this.options.name(component);
    this.begin(event, {
      press,
      start: () => {
        element.style.opacity = '0.35';
      },
      move: (x, y) => {
        const at = point(x, y);
        this.target.set(targetAt(stage, at.x, at.y, carried));
        const scale = view.scale();
        const frame = view.frame.getBoundingClientRect();
        this.ghost.set({ x: frame.left + at.x * scale, y: frame.top + at.y * scale, label });
      },
      drop: () => {
        const target = this.target();
        if (!target) return;
        element.style.opacity = '';
        stage.edit(() => land(stage, component, target));
        stage.selected.set(component);
      },
      end: () => element.removeAttribute('style'),
    });
  }

  /** Every box a moving thing can be lined up with: what is in its section, and the section itself. */
  private neighbours(inside: Part, but?: Part): Box[] {
    const others = this.stage.inner(inside).filter((each) => each !== but);
    return [this.stage.box(inside), ...others.map((each) => this.stage.box(each))];
  }

  private sectionAt(y: number): Part | null {
    const sections = this.stage.inner(this.stage.page);
    const section =
      sections.find((each) => y < this.stage.box(each).top + this.stage.box(each).height) ??
      sections[sections.length - 1];
    return section ? this.stage.insideOf(section) : null;
  }

  private lined(box: Box, inside: Part, but?: Part): Box {
    const near = 6 / this.view.scale();
    const { x, y, guides } = lineUp(box, this.neighbours(inside, but), undefined, near);
    this.guides.set(guides);
    return { ...box, left: box.left + x, top: box.top + y };
  }

  private carryFreely(
    event: PointerEvent,
    component: Part,
    point: (x: number, y: number) => { x: number; y: number },
    press?: () => void,
  ): void {
    const { stage } = this;
    const element = stage.element(component)!;
    const first = stage.box(component);
    const from = point(event.clientX, event.clientY);
    const scrolled = this.view.window.scrollY;
    let box = first;
    let inside = stage.up(component, 'inside')!;
    this.begin(event, {
      press,
      start: () => {
        element.style.zIndex = '2147483000';
        if (!isFree(stage, component)) element.style.position = 'relative';
      },
      move: (x, y) => {
        const at = point(x, y);
        // At the narrower widths things stay in their section: the wider ones would lose them.
        if (stage.at() === 0) inside = this.sectionAt(at.y) ?? inside;
        const here = { ...first, left: first.left + at.x - from.x, top: first.top + at.y - from.y };
        box = this.lined(here, inside, component);
        const down = this.view.window.scrollY - scrolled;
        element.style.translate = `${box.left - first.left}px ${box.top - first.top + down}px`;
        const place = stage.box(inside);
        this.size.set(`${Math.round(box.left - place.left)}, ${Math.round(box.top - place.top)}`);
      },
      drop: () => {
        element.removeAttribute('style');
        stage.edit(() => {
          if (stage.up(component, 'inside') !== inside) {
            const parent = component.parent()!;
            stage.move(component, inside, stage.inner(inside).length);
            tidy(stage, parent);
          }
          const ground = stage.room(groundOf(stage, component));
          const there = { ...box, left: box.left - ground.left, top: box.top - ground.top };
          if (isFree(stage, component)) put(stage, component, { ...there, width: undefined });
          else free(stage, component, there);
        });
      },
      end: () => element.removeAttribute('style'),
    });
  }

  // From the list of blocks --------------------------------------------------------------------------

  /** Drags something new from the list to the page. `added` is told what was put there. */
  bring(event: PointerEvent, what: NewThings, added: (component: Part) => void): void {
    const { stage, view } = this;
    const [first] = what.things;
    if (!first) return;
    const band = first.kind === 'section';
    for (const { attributes } of what.things) {
      // Its size is known when it lands only if the page has it by then.
      if (attributes['src']) view.document.createElement('img').src = attributes['src'];
    }
    let box: Box | null = null;
    let inside: Part | null = null;
    this.begin(event, {
      move: (x, y, event) => {
        this.ghost.set({ x, y, label: what.label });
        const on = view.isOver(x, y);
        const at = view.toPage(x, y);
        const freely = this.options.canFree && !band && this.freely() !== !!event?.altKey;
        inside = on && freely ? this.sectionAt(at.y) : null;
        this.guides.set([]);
        if (inside) {
          const height = 56;
          const { width } = what;
          box = this.lined(
            { left: at.x - width / 2, top: at.y - height / 2, width, height },
            inside,
          );
          this.target.set({ into: inside, at: 0, mark: box, look: 'whole' });
        } else {
          box = null;
          this.target.set(on ? targetAt(stage, at.x, at.y, { kind: first.kind }) : null);
        }
      },
      drop: () => {
        const target = this.target();
        if (!target) return;
        const component = stage.edit(() => {
          if (!box || !inside) {
            let last = land(stage, first, target);
            for (const each of what.things.slice(1)) {
              last = land(stage, each, { into: last.parent()!, at: last.index() + 1 });
            }
            return last;
          }
          // How high the section has to be is only known once the new thing has its own size.
          const high = stage.box(inside).height;
          const least = stage.own(inside)['min-height'] ?? null;
          const place = stage.box(inside);
          const end = { into: inside, at: stage.inner(inside).length };
          const component = land(stage, first, end);
          const left = box.left - place.left;
          const top = box.top - place.top;
          free(stage, component, { left, top, width: what.width, height: 0 });
          stage.setStyle(inside, { 'min-height': least });
          makeRoom(stage, inside, Math.max(high, top + stage.box(component).height));
          return component;
        });
        added(component);
      },
    });
  }

  // Sizing -------------------------------------------------------------------------------------------

  resize(event: PointerEvent, component: Part, handle: Handle): void {
    event.preventDefault();
    event.stopPropagation();
    const { stage, view } = this;
    const element = stage.element(component)!;
    const first = stage.box(component);
    const freed = isFree(stage, component);
    const kind = stage.kind(component);
    const style = stage.style(component);
    const ratio = first.width / (first.height || 1);
    // In the centre both sides move, so the handle keeps up with the pointer.
    const twice = !freed && style['margin-left'] === 'auto' && style['margin-right'] === 'auto';
    const holder = stage.box(component.parent()!);
    const tall = kind === 'space' ? 'height' : 'min-height';
    let box = first;
    this.begin(event, {
      move: (x, y) => {
        const scale = view.scale();
        const dx = (x - event.clientX) / scale;
        const dy = (y - event.clientY) / scale;
        let width = first.width + handle.x * dx * (twice ? 2 : 1);
        if (!freed) width = Math.min(width, holder.width);
        width = Math.max(SMALLEST, width);
        let height = Math.max(8, first.height + handle.y * dy);
        if (kind === 'picture') height = width / ratio;
        const left = handle.x < 0 ? first.left + first.width - width : first.left;
        const top = handle.y < 0 ? first.top + first.height - height : first.top;
        box = { left, top, width, height };
        if (freed) {
          const edges = { x: handle.x ? [handle.x < 0 ? 0 : 2] : [], y: [] };
          const inside = stage.up(component, 'inside')!;
          const { x: by, guides } = lineUp(
            box,
            this.neighbours(inside, component),
            edges,
            6 / scale,
          );
          this.guides.set(guides);
          const wider = box.width + by * handle.x;
          box = {
            left: handle.x < 0 ? box.left + by : box.left,
            top,
            width: wider,
            height: kind === 'picture' ? wider / ratio : height,
          };
          if (kind === 'picture' && handle.y < 0) {
            box = { ...box, top: first.top + first.height - box.height };
          }
          element.style.translate = `${box.left - first.left}px ${box.top - first.top}px`;
        }
        if (handle.x) element.style.width = `${box.width}px`;
        if (handle.y && kind !== 'picture') element.style.setProperty(tall, `${box.height}px`);
        this.view.moved.update((count) => count + 1);
        const drawn = stage.box(component);
        this.size.set(`${Math.round(drawn.width)} × ${Math.round(drawn.height)}`);
      },
      drop: () => {
        element.removeAttribute('style');
        stage.edit(() => {
          if (handle.y && kind !== 'picture') {
            stage.setStyle(component, { [tall]: `${Math.round(box.height)}px` });
          }
          if (freed) {
            const place = stage.room(groundOf(stage, component));
            put(stage, component, {
              left: box.left - place.left,
              top: box.top - place.top,
              width: handle.x ? box.width : undefined,
              height: box.height,
            });
          } else if (handle.x) {
            const whole = box.width >= holder.width - 1;
            stage.setStyle(component, {
              width: whole ? '100%' : `${Math.round(box.width)}px`,
              'max-width': '100%',
            });
          }
        });
      },
      end: () => element.removeAttribute('style'),
    });
  }

  /** Makes a section higher or lower. It never gets lower than what is in it. */
  stretch(event: PointerEvent, section: Part): void {
    event.preventDefault();
    const { stage, view } = this;
    const inside = stage.insideOf(section);
    const element = stage.element(inside)!;
    const first = stage.box(inside).height;
    let height = first;
    this.begin(event, {
      move: (_x, y) => {
        height = Math.max(0, Math.round(first + (y - event.clientY) / view.scale()));
        element.style.minHeight = `${height}px`;
        view.moved.update((count) => count + 1);
        this.size.set(`${Math.round(stage.box(section).height)}`);
      },
      drop: () => {
        element.removeAttribute('style');
        stage.edit(() => stage.setStyle(inside, { 'min-height': `${height}px` }));
      },
      end: () => element.removeAttribute('style'),
    });
  }

  /** Moves the line between two columns. */
  divide(event: PointerEvent, columns: Part, line: number): void {
    event.preventDefault();
    const { stage, view } = this;
    const element = stage.element(columns)!;
    const all = stage.inner(columns).map((each) => stage.box(each).width);
    const first = readShares(stage.style(columns)[TRACKS]) ?? all;
    const whole = all.reduce((sum, width) => sum + width, 0);
    let shares: readonly number[] = first;
    this.begin(event, {
      move: (x) => {
        shares = moveLine(first, line, (x - event.clientX) / view.scale() / (whole || 1));
        element.style.gridTemplateColumns = writeShares(shares);
        view.moved.update((count) => count + 1);
        this.size.set(`${short(shares[line]!, 0)}% · ${short(shares[line + 1]!, 0)}%`);
      },
      drop: () => {
        element.removeAttribute('style');
        stage.edit(() => stage.setStyle(columns, { [TRACKS]: writeShares(shares) }));
      },
      end: () => element.removeAttribute('style'),
    });
  }

  /** Moves the line between two columns of a table. */
  divideTable(event: PointerEvent, component: Part, line: number): void {
    event.preventDefault();
    const { stage, view } = this;
    const element = stage.element(component)!;
    const table = element.querySelector('table')!;
    const first = drawnWidths(table);
    if (!first) return;
    const whole = first.reduce((sum, width) => sum + width, 0);
    let widths: readonly number[] = first;
    this.begin(event, {
      move: (x) => {
        widths = moveLine(first, line, (x - event.clientX) / view.scale() / whole);
        writeWidths(table, widths);
        view.moved.update((count) => count + 1);
        this.size.set(`${short(widths[line]!, 0)}% · ${short(widths[line + 1]!, 0)}%`);
      },
      drop: () => {
        stage.edit(() => stage.setHtml(component, withWidths(stage.html(component), widths)));
      },
      end: () => {
        element.innerHTML = stage.html(component);
      },
    });
  }

  // Keys ---------------------------------------------------------------------------------------------

  /** Answers true when the key meant something. */
  key(event: KeyboardEvent): boolean {
    const { stage } = this;
    const control = event.ctrlKey || event.metaKey;
    const letter = event.key.toLowerCase();
    if (control && letter === 'z') {
      if (event.shiftKey) stage.redo();
      else stage.undo();
      return true;
    }
    if (control && letter === 'y') {
      stage.redo();
      return true;
    }
    const component = stage.selected();
    if (!component) return false;
    if (control && letter === 'd') {
      this.copy(component);
      return true;
    }
    if (event.key === 'Escape') {
      stage.selected.set(this.holder(component));
      return true;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      this.remove(component);
      return true;
    }
    if (event.key === 'Enter') {
      this.options.write(component);
      return true;
    }
    const [x, y] =
      {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key] ?? [];
    if (x === undefined || y === undefined) return false;
    if (isFree(stage, component)) {
      const by = event.shiftKey ? 10 : 1;
      const { left, top, height } = placeOf(stage, component);
      stage.edit(() => put(stage, component, { left: left + x * by, top: top + y * by, height }));
      return true;
    }
    if (!event.altKey || !event.shiftKey) return false;
    stage.edit(() => step(stage, component, x + y > 0 ? 1 : -1));
    return true;
  }

  copy(component: Part): void {
    const { stage } = this;
    const made = stage.edit(() => {
      const copied = copy(stage, component);
      if (isFree(stage, copied)) {
        const { left, top, height } = placeOf(stage, component);
        put(stage, copied, { left: left + 16, top: top + 16, height });
      }
      return copied;
    });
    stage.selected.set(made);
  }

  remove(component: Part): void {
    const { stage } = this;
    const next = this.holder(component);
    stage.edit(() => remove(stage, component));
    stage.selected.set(next && stage.isThere(next) ? next : null);
  }

  /** What holds it, as a person sees it. */
  holder(component: Part): Part | null {
    const parent = component.parent();
    if (!parent || parent === this.stage.page) return null;
    return this.stage.kind(parent) === 'inside' ? (parent.parent() ?? null) : parent;
  }
}
