import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { EDNA_ICONS, EdnaIcon } from 'ednawiz';
import { type PagePlace, type Piece, findIn, findOnPage, replaceOnPage } from './find-page';
import type { Word } from './labels';
import type { Part, Stage } from './stage';
import type { View } from './view';

/** The marks on the page: every place the words stand in, and the one the person is at. */
const ALL = 'edna-found';
const NOW = 'edna-found-now';

/** What a browser gives to mark words without touching them. Older ones have none, and mark nothing. */
interface Marks {
  readonly CSS?: { readonly highlights?: Map<string, unknown> };
  readonly Highlight?: new (...ranges: Range[]) => { add(range: Range): void };
}

/** Finds words on the whole page, and writes others in their place. */
@Component({
  selector: 'edna-builder-find',
  imports: [EdnaIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'edna-find', role: 'search', '(keydown.escape)': 'closed.emit()' },
  template: `
    <div class="edna-find__row">
      <input
        #box
        class="edna-input"
        type="search"
        autocomplete="off"
        data-find="words"
        [attr.aria-label]="word()('page.find.words')"
        [placeholder]="word()('page.find.words')"
        [value]="words()"
        (input)="look(box.value)"
        (keydown.enter)="step($event, 1)"
        (keydown.shift.enter)="step($event, -1)"
      />
      <span class="edna-find__count" data-find="count" aria-live="polite">{{ count() }}</span>
      <button
        type="button"
        class="edna-tool"
        data-find="previous"
        [disabled]="!places().length"
        [attr.aria-label]="word()('page.find.previous')"
        [attr.title]="word()('page.find.previous')"
        (click)="step($event, -1)"
      >
        <edna-icon [shapes]="icons.up" />
      </button>
      <button
        type="button"
        class="edna-tool"
        data-find="next"
        [disabled]="!places().length"
        [attr.aria-label]="word()('page.find.next')"
        [attr.title]="word()('page.find.next')"
        (click)="step($event, 1)"
      >
        <edna-icon [shapes]="icons.down" />
      </button>
      <button
        type="button"
        class="edna-tool"
        data-find="close"
        [attr.aria-label]="word()('page.find.close')"
        [attr.title]="word()('page.find.close')"
        (click)="closed.emit()"
      >
        <edna-icon [shapes]="icons.close" />
      </button>
    </div>
    <div class="edna-find__row">
      <input
        #with
        class="edna-input"
        autocomplete="off"
        data-find="by"
        [attr.aria-label]="word()('page.find.by')"
        [placeholder]="word()('page.find.by')"
        [value]="by()"
        (input)="by.set(with.value)"
        (keydown.enter)="replace($event)"
      />
      <button
        type="button"
        class="edna-button"
        data-find="one"
        [disabled]="!places().length"
        (click)="replace($event)"
      >
        {{ word()('page.find.one') }}
      </button>
      <button
        type="button"
        class="edna-button"
        data-find="all"
        [disabled]="!places().length"
        (click)="replaceAll()"
      >
        {{ word()('page.find.all') }}
      </button>
    </div>
    @if (said()) {
      <p class="edna-find__said" data-find="said" role="status">{{ said() }}</p>
    }
  `,
})
export class EdnaBuilderFind {
  readonly stage = input.required<Stage>();
  readonly view = input.required<View>();
  readonly word = input.required<(word: Word) => string>();
  /** What is being written in: its words are not on the page yet as they will be, and are not marked. */
  readonly writing = input<Part | null>(null);
  readonly closed = output<void>();

  protected readonly icons = EDNA_ICONS;
  protected readonly words = signal('');
  protected readonly by = signal('');
  /** Which of the places the person is at. */
  private readonly at = signal(0);
  /** A sentence about what was just done, and the state of the page it was said about. */
  private readonly sentence = signal({ text: '', version: -1 });
  /** It is gone as soon as the page changes again: after an undo it would say what is no longer so. */
  protected readonly said = computed(() => {
    const { text, version } = this.sentence();
    return this.stage().version() === version ? text : '';
  });

  protected readonly places = computed<readonly PagePlace[]>(() => {
    const stage = this.stage();
    stage.version();
    return findOnPage(stage, this.words());
  });
  private readonly current = computed<PagePlace | null>(() => {
    const places = this.places();
    return places[Math.min(this.at(), places.length - 1)] ?? null;
  });
  protected readonly count = computed(() => {
    const { length } = this.places();
    if (!this.words()) return '';
    return length ? `${Math.min(this.at(), length - 1) + 1} / ${length}` : '0';
  });

  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  constructor() {
    afterNextRender(() => this.focus());
    effect(() => {
      const current = this.current();
      this.places();
      this.writing();
      untracked(() => this.show(current));
    });
    inject(DestroyRef).onDestroy(() => this.mark(null));
  }

  /** Puts the cursor in the words to find, with all of them selected: typing looks for others. */
  focus(): void {
    const box = this.box().nativeElement;
    box.focus();
    box.select();
  }

  protected look(words: string): void {
    this.words.set(words);
    this.at.set(0);
    this.say(words && !this.places().length ? this.word()('page.find.none') : '');
  }

  private say(text: string): void {
    this.sentence.set({ text, version: this.stage().version() });
  }

  /** Goes to the next place, or the one before, round and round. */
  protected step(event: Event, by: 1 | -1): void {
    event.preventDefault();
    const { length } = this.places();
    if (!length) return;
    this.at.update((at) => (Math.min(at, length - 1) + by + length) % length);
  }

  /** Writes the other words in the place the person is at. The next place is then the one they are at. */
  protected replace(event: Event): void {
    event.preventDefault();
    const place = this.current();
    if (!place) return;
    replaceOnPage(this.stage(), this.words(), this.by(), place);
    this.say('');
  }

  protected replaceAll(): void {
    const count = replaceOnPage(this.stage(), this.words(), this.by());
    this.at.set(0);
    this.say(`${this.word()('page.find.done')} ${count}`);
  }

  /** Selects the thing the place is in, marks the places on the page and brings this one into sight. */
  private show(current: PagePlace | null): void {
    const stage = this.stage();
    if (current && stage.isThere(current.component)) stage.selected.set(current.component);
    this.mark(current);
  }

  private mark(current: PagePlace | null): void {
    const { window } = this.view();
    const { CSS, Highlight } = window as unknown as Marks;
    const marks = CSS?.highlights;
    if (!marks || !Highlight) return;
    marks.delete(ALL);
    marks.delete(NOW);
    if (!current) return;
    const stage = this.stage();
    const words = this.words();
    const all = new Highlight();
    const now = new Highlight();
    const shown: Range[] = [];
    for (const component of new Set(this.places().map((place) => place.component))) {
      const element = component === this.writing() ? null : stage.element(component);
      if (!element) continue;
      findIn(element, words).forEach((pieces, at) => {
        const range = rangeOf(pieces);
        if (component === current.component && at === current.at) {
          now.add(range);
          shown.push(range);
        } else all.add(range);
      });
    }
    marks.set(ALL, all);
    marks.set(NOW, now);
    if (shown[0]) this.bring(shown[0]);
  }

  /** Scrolls the page when the place is out of sight, or under this panel. */
  private bring(range: Range): void {
    const { window } = this.view();
    const { top, bottom } = range.getBoundingClientRect();
    const high = window.innerHeight;
    if (top < 110 || bottom > high - 24) window.scrollBy({ top: top - high / 3 });
  }
}

function rangeOf(pieces: readonly Piece[]): Range {
  const first = pieces[0]!;
  const last = pieces[pieces.length - 1]!;
  const range = first.node.ownerDocument.createRange();
  range.setStart(first.node, first.from);
  range.setEnd(last.node, last.to);
  return range;
}
