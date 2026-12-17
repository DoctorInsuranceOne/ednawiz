import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { EDNA_ICONS, EdnaIcon, ɵEdnaBar as EdnaBar } from 'ednawiz';
import { free, isFree, layer, unfree } from './free';
import type { Hand, Handle } from './hand';
import type { Word } from './labels';
import { neighbour, sideBySide, step } from './layout';
import type { Box, Part, Stage } from './stage';
import { linesBetween } from './table';
import { WRITTEN } from './things';
import type { View } from './view';

const CORNERS: readonly Handle[] = [
  { id: 'nw', x: -1, y: -1 },
  { id: 'ne', x: 1, y: -1 },
  { id: 'sw', x: -1, y: 1 },
  { id: 'se', x: 1, y: 1 },
];
const EAST: Handle = { id: 'e', x: 1, y: 0 };
const WEST: Handle = { id: 'w', x: -1, y: 0 };
const SOUTH: Handle = { id: 's', x: 0, y: 1 };
/** How far from a table its plus signs stand. */
export const PLUS = 16;

/** What is drawn over the page: frames, handles, lines and the tools for what is selected. */
@Component({
  selector: 'edna-builder-over',
  imports: [EdnaBar, EdnaIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'edna-over' },
  template: `
    @if (hovered(); as at) {
      <div class="edna-over__hover" [style]="at.style">
        <span>{{ at.name }}</span>
      </div>
    }
    @if (selected(); as at) {
      <div
        class="edna-over__frame"
        [class.edna-over__frame--free]="at.free"
        [class.edna-over__frame--writing]="writing()"
        [style]="at.style"
      >
        @if (!hand().busy() && !writing()) {
          @for (handle of at.handles; track handle.id) {
            <span
              [class]="'edna-over__handle edna-over__handle--' + handle.id"
              (pointerdown)="hand().resize($event, at.component, handle)"
            ></span>
          }
          @if (at.kind === 'section') {
            <span
              class="edna-over__handle edna-over__handle--s"
              (pointerdown)="hand().stretch($event, at.component)"
            ></span>
          }
        }
      </div>
      @if (!writing()) {
        @for (line of lines(); track line.index) {
          <span
            class="edna-over__divide"
            [style]="line.style"
            (pointerdown)="line.take($event)"
          ></span>
        }
      }
      @if (at.kind === 'table' && !hand().busy()) {
        @for (more of pluses(); track more.what) {
          <button
            type="button"
            class="edna-over__plus"
            [style.left.px]="more.left"
            [style.top.px]="more.top"
            [attr.data-tool]="more.what"
            [attr.aria-label]="word()(more.word)"
            [attr.title]="word()(more.word)"
            (mousedown)="$event.preventDefault()"
            (click)="grow()(at.component, more.what)"
          >
            <edna-icon [shapes]="icons.plus" [size]="13" />
          </button>
        }
      }
      @if (hand().size()) {
        <span class="edna-over__size" [style]="at.under">{{ hand().size() }}</span>
      }
    }
    @if (hand().target(); as target) {
      <div
        [class]="'edna-over__target edna-over__target--' + target.look"
        [style]="css(target.mark)"
      ></div>
    }
    @for (guide of guides(); track $index) {
      <div [class]="'edna-over__guide edna-over__guide--' + guide.axis" [style]="guide.style"></div>
    }
    <div
      #beside
      class="edna-beside"
      [class.edna-beside--out]="!place()"
      [style.left.px]="place()?.left"
      [style.top.px]="place()?.top"
    >
      @if (tools(); as tools) {
        <edna-bar [attr.aria-label]="word()('page.beside')">
          <div class="edna-bar__group">
            <button
              type="button"
              class="edna-tool edna-over__grip"
              data-edna-stop
              [attr.title]="word()('page.grip')"
              (pointerdown)="grab($event, tools.component)"
              (click)="back()"
            >
              <edna-icon [shapes]="icons.grip" />
              <span>{{ tools.name }}</span>
            </button>
            @for (tool of tools.list; track tool.word) {
              <button
                type="button"
                class="edna-tool"
                data-edna-stop
                [class.edna-tool--on]="tool.on"
                [class.edna-tool--danger]="tool.word === 'page.delete'"
                [disabled]="tool.off"
                [attr.data-tool]="tool.word"
                [attr.aria-label]="word()(tool.word)"
                [attr.title]="word()(tool.word)"
                (click)="tool.run(); back()"
              >
                <edna-icon [shapes]="tool.icon" />
              </button>
            }
          </div>
        </edna-bar>
      }
    </div>
  `,
})
export class EdnaBuilderOver {
  readonly stage = input.required<Stage>();
  readonly view = input.required<View>();
  readonly hand = input.required<Hand>();
  readonly word = input.required<(word: Word) => string>();
  readonly name = input.required<(component: Part) => string>();
  readonly canFree = input.required<boolean>();
  /** The text being written, if any. */
  readonly writing = input<Part | null>(null);
  readonly write = input.required<(component: Part) => void>();
  /** Adds a row or a column to a table, and writes in it. */
  readonly grow = input.required<(component: Part, what: 'row' | 'column') => void>();

  protected readonly icons = EDNA_ICONS;
  protected readonly place = signal<{ left: number; top: number } | null>(null);
  private readonly beside = viewChild.required<ElementRef<HTMLElement>>('beside');
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Draws again when the page changes, scrolls or is sized. */
  private now(): Stage {
    const stage = this.stage();
    stage.version();
    stage.at();
    this.view().moved();
    return stage;
  }

  protected css(box: Box): string {
    const { left, top, width, height } = this.view().toOver(box);
    return `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
  }

  protected readonly hovered = computed(() => {
    const stage = this.now();
    const component = this.hand().hovered();
    if (!component || component === stage.selected() || this.writing() || this.hand().busy()) {
      return null;
    }
    if (!stage.isThere(component) || component === stage.page) return null;
    return { style: this.css(stage.box(component)), name: this.name()(component) };
  });

  protected readonly selected = computed(() => {
    const stage = this.now();
    this.hand().size(); // while it is being sized it changes with every move
    const component = stage.selected();
    if (!component || !stage.element(component)) return null;
    const box = this.view().toOver(stage.box(component));
    const kind = stage.kind(component);
    const freed = isFree(stage, component);
    return {
      component,
      kind,
      free: freed,
      style: this.css(stage.box(component)),
      under: `left:${box.left + box.width / 2}px;top:${box.top + box.height + 6}px`,
      handles: handlesOf(stage, component, freed),
    };
  });

  /** The lines between the columns of what is selected, or that it is in. */
  protected readonly lines = computed(() => {
    const stage = this.now();
    const selected = stage.selected();
    if (selected && stage.kind(selected) === 'table') return this.linesOfTable(stage, selected);
    const columns = stage.up(selected, 'columns');
    // What is free is somewhere else than its columns.
    if (!selected || !columns || (selected !== columns && isFree(stage, selected))) return [];
    const all = stage.inner(columns);
    if (sideBySide(stage, columns) !== all.length) return [];
    const row = this.view().toOver(stage.box(columns));
    return all.slice(1).map((each, index) => {
      const before = this.view().toOver(stage.box(all[index]!));
      const left = (before.left + before.width + this.view().toOver(stage.box(each)).left) / 2;
      return {
        index,
        style: `left:${left}px;top:${row.top}px;height:${row.height}px`,
        take: (event: PointerEvent) => this.hand().divide(event, columns, index),
      };
    });
  });

  private linesOfTable(stage: Stage, component: Part) {
    const table = stage.element(component)?.querySelector('table');
    // The columns are the same at every width, so they are not changed while a narrower one is arranged.
    if (!table || stage.at() > 0) return [];
    const { top, height } = stage.box(component);
    return linesBetween(table).map(({ column, left }) => ({
      index: column,
      style: this.css({ left, top, width: 0, height }).replace(/;width:[^;]*/, ''),
      take: (event: PointerEvent) => this.hand().divideTable(event, component, column),
    }));
  }

  /** Under the table and at its right, where a row or a column is added. */
  protected readonly pluses = computed(() => {
    const stage = this.now();
    const component = stage.selected();
    if (!component || stage.kind(component) !== 'table' || !stage.element(component)) return [];
    const box = this.view().toOver(stage.box(component));
    const room = this.element.clientWidth;
    return [
      {
        what: 'row',
        word: 'page.row',
        left: box.left + box.width / 2,
        top: box.top + box.height + PLUS,
      },
      {
        what: 'column',
        word: 'page.column',
        left: Math.min(box.left + box.width + PLUS, room - PLUS),
        // Not in the middle, where the table is made wider.
        top: box.top + Math.min(PLUS, box.height / 4),
      },
    ] as const;
  });

  protected readonly guides = computed(() =>
    this.hand()
      .guides()
      .map(({ axis, at, from, to }) => ({
        axis,
        style: this.css(
          axis === 'x'
            ? { left: at, top: from, width: 0, height: to - from }
            : { left: from, top: at, width: to - from, height: 0 },
        ),
      })),
  );

  protected readonly tools = computed(() => {
    const stage = this.now();
    const component = stage.selected();
    if (!component || this.writing() || this.hand().busy()) return null;
    const hand = this.hand();
    const kind = stage.kind(component);
    const freed = isFree(stage, component);
    const edit = (work: () => void) => () => stage.edit(work);
    const list: {
      word: Word;
      icon: (typeof EDNA_ICONS)[keyof typeof EDNA_ICONS];
      run: () => void;
      on?: boolean;
      off?: boolean;
    }[] = [];
    const holder = hand.holder(component);
    if (holder) {
      list.push({
        word: 'page.holder',
        icon: EDNA_ICONS.holder,
        run: () => stage.selected.set(holder),
      });
    }
    if (WRITTEN.has(kind)) {
      list.push({ word: 'page.write', icon: EDNA_ICONS.write, run: () => this.write()(component) });
    } else if (stage.elements.of(component)) {
      // It is changed by its settings, and not on the page.
      list.push({
        word: 'page.settings',
        icon: EDNA_ICONS.settings,
        run: () => this.write()(component),
      });
    }
    if (freed) {
      list.push(
        {
          word: 'page.front',
          icon: EDNA_ICONS.front,
          run: edit(() => layer(stage, component, 'front')),
        },
        {
          word: 'page.back',
          icon: EDNA_ICONS.back,
          run: edit(() => layer(stage, component, 'back')),
        },
      );
    } else {
      const aside = kind === 'column' && sideBySide(stage, component.parent()!) > 1;
      list.push(
        {
          word: aside ? 'page.before' : 'page.up',
          icon: aside ? EDNA_ICONS.before : EDNA_ICONS.up,
          run: edit(() => step(stage, component, -1)),
          off: !neighbour(stage, component, -1),
        },
        {
          word: aside ? 'page.after' : 'page.down',
          icon: aside ? EDNA_ICONS.after : EDNA_ICONS.down,
          run: edit(() => step(stage, component, 1)),
          off: !neighbour(stage, component, 1),
        },
      );
    }
    if (this.canFree() && kind !== 'section' && kind !== 'column') {
      list.push({
        word: freed ? 'page.unfree' : 'page.free',
        icon: EDNA_ICONS.free,
        on: freed,
        run: edit(() => (freed ? unfree(stage, component) : free(stage, component))),
      });
    }
    list.push(
      { word: 'page.copy', icon: EDNA_ICONS.copy, run: () => hand.copy(component) },
      { word: 'page.delete', icon: EDNA_ICONS.trash, run: () => hand.remove(component) },
    );
    return { component, name: this.name()(component), list };
  });

  constructor() {
    afterRenderEffect(() => {
      const tools = this.tools();
      this.now();
      this.place.set(tools ? this.near(tools.component) : null);
    });
  }

  /** Over the thing, or under it when there is no room, and always where it can be seen. */
  private near(component: Part): { left: number; top: number } | null {
    const box = this.view().toOver(this.stage().box(component));
    const { offsetWidth: width, offsetHeight: height } = this.beside().nativeElement;
    const { clientWidth, clientHeight } = this.element;
    if (box.top > clientHeight || box.top + box.height < 0) return null; // scrolled away
    const gap = 10 + (this.stage().kind(component) === 'table' ? PLUS + 10 : 0);
    let top = box.top - height - 10;
    if (top < 4) {
      const under = box.top + box.height + gap;
      top = under + height < clientHeight - 4 ? under : Math.max(box.top, 0) + gap;
    }
    const middle = box.left + box.width / 2 - width / 2;
    return { left: Math.max(4, Math.min(middle, clientWidth - width - 4)), top };
  }

  protected grab(event: PointerEvent, component: Part): void {
    if (event.button === 0) this.hand().carry(event, component);
  }

  /** The keys go to the page again. */
  protected back(): void {
    if (!this.writing()) this.view().window.focus();
  }
}

/** The handles something has: only those that do something. */
export function handlesOf(stage: Stage, component: Part, freed: boolean): readonly Handle[] {
  switch (stage.kind(component)) {
    case 'picture':
      return freed ? [...CORNERS, EAST, WEST] : [CORNERS[3]!, EAST];
    case 'text':
    case 'line':
    case 'rule':
    case 'table':
    case 'columns':
      return freed ? [EAST, WEST] : [EAST];
    case 'button':
    case 'element':
    case 'other':
      return freed ? [EAST, WEST] : [EAST];
    case 'box':
      return freed ? [...CORNERS, EAST, WEST, SOUTH] : [EAST, SOUTH];
    case 'space':
      return [SOUTH];
    default:
      return [];
  }
}
