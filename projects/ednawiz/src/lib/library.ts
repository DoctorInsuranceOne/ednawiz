import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { usualPictures } from './address';
import { EdnaIcon } from './icon';
import { EDNA_ICONS } from './icons';
import {
  type EdnaPicture,
  type EdnaPictureOptions,
  PICTURE_LABELS,
  pictureTypes,
  takePicture,
} from './picture';

type Word = keyof typeof PICTURE_LABELS;

/**
 * The app's own pictures, to choose one from: a window over everything else, with a box to find one. The app
 * gives the pictures (`library`), and stores a new one when it can (`upload`).
 *
 * Shared by the editors. It is not part of the public API.
 */
@Component({
  selector: 'edna-picture-library',
  imports: [EdnaIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <dialog
      #window
      class="edna-library"
      [attr.aria-label]="word('pictures')"
      (close)="shown.set(false)"
      (click)="outside($event)"
    >
      @if (shown()) {
        <header class="edna-library__top">
          <h2>{{ word('pictures') }}</h2>
          <button
            type="button"
            class="edna-tool"
            data-library="close"
            [attr.aria-label]="word('pictures.close')"
            [attr.title]="word('pictures.close')"
            (click)="close()"
          >
            <edna-icon [shapes]="icons.close" />
          </button>
        </header>
        <div class="edna-library__find">
          <input
            #box
            type="search"
            class="edna-input"
            autocomplete="off"
            autofocus
            [attr.aria-label]="word('pictures.find')"
            [placeholder]="word('pictures.find')"
            (input)="find(box.value)"
          />
          @if (options().upload) {
            <button type="button" class="edna-button" data-library="add" (click)="file.click()">
              {{ word('pictures.add') }}
            </button>
            <input #file type="file" hidden [accept]="accept()" (change)="take(file)" />
          }
        </div>
        @if (problem()) {
          <p class="edna-problem" role="alert">{{ problem() }}</p>
        }
        <div class="edna-library__all" [attr.aria-busy]="busy()">
          @for (picture of pictures(); track picture.src) {
            <button
              type="button"
              class="edna-library__one"
              [attr.title]="picture.name ?? null"
              (click)="choose(picture)"
            >
              <img
                loading="lazy"
                [src]="picture.thumbnail ?? picture.src"
                [alt]="picture.alt ?? picture.name ?? ''"
              />
              @if (picture.name) {
                <span>{{ picture.name }}</span>
              }
            </button>
          } @empty {
            @if (!problem()) {
              <p class="edna-library__say" role="status">{{ word(empty()) }}</p>
            }
          }
        </div>
        @if (next() !== undefined && !busy()) {
          <button type="button" class="edna-button" data-library="more" (click)="load(false)">
            {{ word('pictures.more') }}
          </button>
        }
      }
    </dialog>
  `,
})
export class EdnaPictureLibrary {
  readonly options = input.required<EdnaPictureOptions>();
  /** The words for a label key, in the language of the app. */
  readonly say = input.required<(key: string, english: string) => string>();
  /** The picture that was chosen. Its address has been checked. */
  readonly picked = output<EdnaPicture>();

  protected readonly icons = EDNA_ICONS;
  protected readonly shown = signal(false);
  protected readonly pictures = signal<readonly EdnaPicture[]>([]);
  protected readonly next = signal<string | undefined>(undefined);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly accept = computed(() => pictureTypes(this.options()).join(','));
  protected readonly empty = computed<Word>(() =>
    this.busy() ? 'pictures.loading' : this.search ? 'pictures.nothing' : 'pictures.none',
  );

  private readonly window = viewChild.required<ElementRef<HTMLDialogElement>>('window');
  private readonly injector = inject(Injector);
  private search = '';
  /** Goes up with each question, to tell the answer to the last one from a late one. */
  private asked = 0;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  protected word(key: Word): string {
    return this.say()(key, PICTURE_LABELS[key]);
  }

  open(): void {
    if (this.shown()) return;
    this.search = '';
    this.shown.set(true);
    // Once the box to find one is drawn, so that the browser puts the cursor in it.
    afterNextRender(() => this.window().nativeElement.showModal(), { injector: this.injector });
    void this.load(true);
  }

  close(): void {
    clearTimeout(this.waiting);
    this.asked++; // an answer that is still on its way is for nobody
    this.window().nativeElement.close();
    this.shown.set(false); // the browser only says so a moment later
  }

  /** A press beside the window, on what is behind it. */
  protected outside(event: MouseEvent): void {
    if (event.target === this.window().nativeElement) this.close();
  }

  /** Asks once the person has stopped typing. */
  protected find(typed: string): void {
    this.search = typed.trim();
    clearTimeout(this.waiting);
    this.waiting = setTimeout(() => void this.load(true), 250);
  }

  /** From the start, or the ones after those that are shown. */
  protected async load(fromStart: boolean): Promise<void> {
    const library = this.options().library;
    if (!library) return;
    const asked = ++this.asked;
    this.busy.set(true);
    if (fromStart) this.pictures.set([]);
    try {
      const page = await library({
        search: this.search,
        ...(fromStart || this.next() === undefined ? {} : { next: this.next() }),
      });
      if (asked !== this.asked) return;
      this.pictures.update((shown) => [...(fromStart ? [] : shown), ...page.pictures]);
      this.next.set(page.next);
      this.problem.set('');
    } catch (error) {
      if (asked !== this.asked) return;
      this.next.set(undefined);
      this.problem.set((error instanceof Error && error.message) || this.word('pictures.failed'));
    } finally {
      if (asked === this.asked) this.busy.set(false);
    }
  }

  protected choose(picture: EdnaPicture): void {
    const accepts = this.options().accepts ?? usualPictures;
    if (!accepts(picture.src)) {
      this.problem.set(this.word('image.refused'));
      return;
    }
    this.close();
    this.picked.emit(picture);
  }

  /** A new one from the computer: the app stores it, and it is chosen at once. */
  protected async take(box: HTMLInputElement): Promise<void> {
    const file = box.files?.[0];
    box.value = ''; // so that choosing the same file again is noticed
    if (!file) return;
    this.busy.set(true);
    const { src, problem } = await takePicture(file, this.options(), (key) => this.word(key));
    this.busy.set(false);
    if (!this.shown()) return; // closed meanwhile
    if (problem || !src) this.problem.set(problem ?? '');
    else this.choose({ src, name: file.name });
  }
}
