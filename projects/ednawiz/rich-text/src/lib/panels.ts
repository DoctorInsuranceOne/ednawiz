import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChildren,
} from '@angular/core';
import type { Editor } from '@tiptap/core';
import type {
  EdnaFormAction,
  EdnaFormTool,
  EdnaGridTool,
  EdnaListItem,
  EdnaListTool,
} from './part';

/** The words for a label key, in the language of the app. */
export type Say = (key: string, english: string) => string;

/** The small form a tool opens. */
@Component({
  selector: 'edna-text-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <form
      #form
      class="edna-form"
      novalidate
      [class.edna-form--wide]="wide()"
      (submit)="apply($event)"
      (input)="typed(form)"
    >
      @if (tool().file; as file) {
        <button type="button" class="edna-button edna-button--main" (click)="box.click()">
          {{ say()(tool().id + '.file', file.label) }}
        </button>
        <input #box type="file" hidden [accept]="file.accept" (change)="take(box)" />
      }
      @if (tool().library; as library) {
        <button type="button" class="edna-button" data-form="library" (click)="fromLibrary.emit()">
          {{ say()(tool().id + '.library', library.label) }}
        </button>
      }
      @for (field of tool().fields; track field.name) {
        <label class="edna-form__field">
          <span>{{ say()(tool().id + '.' + field.name, field.label) }}</span>
          @if (field.type === 'lines') {
            <textarea
              #entry
              class="edna-input edna-input--lines"
              spellcheck="false"
              [name]="field.name"
              [placeholder]="field.placeholder ?? ''"
              [value]="at(field.name)"
            ></textarea>
          } @else {
            <input
              #entry
              class="edna-input"
              autocomplete="off"
              [name]="field.name"
              [type]="field.type ?? 'text'"
              [placeholder]="field.placeholder ?? ''"
              [value]="at(field.name)"
            />
          }
        </label>
      }
      @if (problem()) {
        <p class="edna-problem" role="alert">{{ problem() }}</p>
      }
      @if (note()) {
        <p class="edna-form__note" role="status">{{ note() }}</p>
      }
      <div class="edna-form__buttons">
        @for (action of tool().actions; track action.id) {
          <button
            type="button"
            class="edna-button"
            [attr.data-action]="action.id"
            (click)="act(action, form)"
          >
            {{ say()(tool().id + '.' + action.id, action.label) }}
          </button>
        }
        @if (tool().remove && tool().active?.(editor())) {
          <button type="button" class="edna-button" (click)="remove()">
            {{ say()('remove', 'Remove') }}
          </button>
        }
        <button type="submit" class="edna-button" [class.edna-button--main]="!tool().file">
          {{
            tool().applyLabel
              ? say()(tool().id + '.apply', tool().applyLabel!)
              : say()('apply', 'Apply')
          }}
        </button>
      </div>
    </form>
  `,
})
export class EdnaTextForm {
  readonly tool = input.required<EdnaFormTool>();
  readonly editor = input.required<Editor>();
  readonly say = input.required<Say>();
  readonly done = output<void>();
  /** The person wants one of the app's own pictures. The window for them opens in place of this form. */
  readonly fromLibrary = output<void>();

  protected readonly problem = signal('');
  /** What an action said about what it did. */
  protected readonly note = signal('');
  /** Read once: what is typed must not be lost when the text changes meanwhile. */
  private readonly start = computed(() => this.tool().values(this.editor()));
  protected at(field: string): string {
    return this.start()[field] ?? '';
  }
  protected readonly wide = computed(() => this.tool().fields.some(({ type }) => type === 'lines'));
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('entry');

  constructor() {
    afterNextRender(() => {
      const first = this.boxes()[0]?.nativeElement;
      first?.focus();
      if (!this.wide()) first?.select();
      const starts = Object.fromEntries(
        this.tool().fields.map(({ name }) => [name, this.at(name)]),
      );
      this.tool().typing?.(this.editor(), starts);
    });
    inject(DestroyRef).onDestroy(() => {
      const editor = this.editor();
      if (!editor.isDestroyed) this.tool().typing?.(editor, null);
    });
  }

  private valuesOf(form: HTMLFormElement): Record<string, string> {
    const typed = new FormData(form);
    return Object.fromEntries(
      this.tool().fields.map(({ name }) => [name, String(typed.get(name) ?? '')]),
    );
  }

  protected typed(form: HTMLFormElement): void {
    this.tool().typing?.(this.editor(), this.valuesOf(form));
  }

  protected act(action: EdnaFormAction, form: HTMLFormElement): void {
    this.problem.set('');
    this.note.set(action.run(this.editor(), this.valuesOf(form)) ?? '');
  }

  protected apply(event: Event): void {
    event.preventDefault();
    event.stopPropagation(); // the host may have a form of its own around the editor
    const problem = this.tool().submit(
      this.editor(),
      this.valuesOf(event.target as HTMLFormElement),
    );
    if (this.tool().keepOpen) {
      // What it answers is then about what it did, and the form goes on.
      this.problem.set('');
      this.note.set(problem ?? '');
    } else this.finish(problem);
  }

  protected async take(box: HTMLInputElement): Promise<void> {
    const file = box.files?.[0];
    box.value = ''; // so that choosing the same file again is noticed
    if (file) this.finish(await this.tool().file!.pick(this.editor(), file));
  }

  protected remove(): void {
    this.tool().remove?.(this.editor());
    this.done.emit();
  }

  private finish(problem: string | null): void {
    this.problem.set(problem ?? '');
    if (!problem) this.done.emit();
  }
}

/** A list of things to put in, with a box to find one when there are many. */
@Component({
  selector: 'edna-text-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (all().length > 8) {
      <div class="edna-items">
        <input
          #box
          class="edna-input"
          type="search"
          autocomplete="off"
          [attr.aria-label]="say()('find', 'Find')"
          [placeholder]="say()('find', 'Find')"
          (input)="filter.set(box.value)"
        />
      </div>
    }
    @for (part of parts(); track part.heading) {
      <div class="edna-items">
        @if (part.heading) {
          <span class="edna-items__title">{{ part.heading }}</span>
        }
        @for (item of part.items; track item.id) {
          <button
            type="button"
            class="edna-item"
            (mousedown)="$event.preventDefault()"
            (click)="pick(item)"
          >
            <span>{{ item.label }}</span>
            @if (item.note) {
              <span class="edna-item__note">{{ item.note }}</span>
            }
          </button>
        }
      </div>
    } @empty {
      <div class="edna-items">
        <span class="edna-item">{{ say()('findNothing', 'Nothing with that name.') }}</span>
      </div>
    }
  `,
})
export class EdnaTextList {
  readonly tool = input.required<EdnaListTool>();
  readonly editor = input.required<Editor>();
  readonly say = input.required<Say>();
  readonly done = output<void>();

  protected readonly filter = signal('');
  protected readonly all = computed(() => this.tool().items(this.editor()));
  protected readonly parts = computed(() => {
    const text = this.filter().trim().toLowerCase();
    const parts = new Map<string, EdnaListItem[]>();
    for (const item of this.all()) {
      if (!`${item.label} ${item.note ?? ''}`.toLowerCase().includes(text)) continue;
      const heading = item.heading ?? '';
      parts.set(heading, [...(parts.get(heading) ?? []), item]);
    }
    return [...parts].map(([heading, items]) => ({ heading, items }));
  });

  protected pick(item: EdnaListItem): void {
    this.tool().pick(this.editor(), item.id);
    this.done.emit();
  }
}

/** A grid to choose a number of rows and columns from, with the mouse or the arrow keys. */
@Component({
  selector: 'edna-text-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div
      class="edna-grid"
      role="group"
      [style.grid-template-columns]="'repeat(' + tool().columns + ', 20px)'"
      [attr.aria-label]="say()(tool().id, tool().label)"
      (keydown)="move($event)"
    >
      @for (cell of cells(); track cell.id) {
        <button
          #square
          type="button"
          class="edna-grid__cell"
          [class.edna-grid__cell--on]="cell.row <= at().row && cell.column <= at().column"
          [tabIndex]="cell.row === at().row && cell.column === at().column ? 0 : -1"
          [attr.aria-label]="cell.row + ' × ' + cell.column"
          (mousedown)="$event.preventDefault()"
          (pointerenter)="at.set(cell)"
          (focus)="at.set(cell)"
          (click)="pick(cell)"
        ></button>
      }
    </div>
    <p class="edna-grid__size">{{ at().row }} × {{ at().column }}</p>
  `,
})
export class EdnaTextGrid {
  readonly tool = input.required<EdnaGridTool>();
  readonly editor = input.required<Editor>();
  readonly say = input.required<Say>();
  readonly done = output<void>();

  protected readonly at = signal({ row: 1, column: 1 });
  protected readonly cells = computed(() => {
    const { rows, columns } = this.tool();
    return Array.from({ length: rows * columns }, (_each, id) => ({
      id,
      row: Math.floor(id / columns) + 1,
      column: (id % columns) + 1,
    }));
  });
  private readonly squares = viewChildren<ElementRef<HTMLButtonElement>>('square');

  protected move(event: KeyboardEvent): void {
    const { row, column } = this.at();
    const { rows, columns } = this.tool();
    const to = {
      ArrowRight: { row, column: Math.min(column + 1, columns) },
      ArrowLeft: { row, column: Math.max(column - 1, 1) },
      ArrowDown: { row: Math.min(row + 1, rows), column },
      ArrowUp: { row: Math.max(row - 1, 1), column },
    }[event.key];
    if (!to) return;
    event.preventDefault();
    this.squares()[(to.row - 1) * columns + to.column - 1]?.nativeElement.focus();
  }

  protected pick({ row, column }: { row: number; column: number }): void {
    this.tool().pick(this.editor(), row, column);
    this.done.emit();
  }
}
