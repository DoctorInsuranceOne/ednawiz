import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { Editor } from '@tiptap/core';
import { EDNAWIZ_CONFIG, type EdnaLabels } from 'ednawiz';
import { openText, textHtml, textTools } from './engine';
import { hostOf } from './host';
import type { Say } from './panels';
import { type EdnaTextProfile, fullTextProfile } from './profile';
import { startText } from './start';
import { EdnaTextBeside, EdnaTextToolbar } from './toolbar';

/**
 * A rich text editor. It gives back HTML that holds only what its profile allows.
 *
 * ```html
 * <edna-rich-text [(value)]="html" [profile]="profile" />
 * ```
 */
@Component({
  selector: 'edna-rich-text',
  imports: [EdnaTextBeside, EdnaTextToolbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The text is drawn by Tiptap, outside Angular's templates, so scoped styles would not reach it.
  encapsulation: ViewEncapsulation.None,
  styleUrl: './rich-text.css',
  host: { class: 'edna-root edna-rich-text', '[class.edna-rich-text--readonly]': 'readonly()' },
  template: `
    <edna-text-toolbar
      [editor]="editor()"
      [version]="version()"
      [tools]="tools()"
      [say]="say()"
      [hidden]="readonly()"
      (problem)="problem.set($event)"
    />
    @if (problem()) {
      <p class="edna-problem edna-rich-text__problem" role="alert">{{ problem() }}</p>
    }
    <div
      #page
      class="edna-rich-text__page"
      (keydown)="toToolbar($event)"
      (scroll)="moved.set(moved() + 1)"
    ></div>
    @if (!readonly() && editor(); as editor) {
      <edna-text-beside
        [editor]="editor"
        [version]="version()"
        [tools]="tools()"
        [say]="say()"
        [busy]="busy()"
        [moved]="moved()"
        (problem)="problem.set($event)"
      />
    }
  `,
})
export class EdnaRichText {
  /**
   * The HTML. It changes when the person changes the text, and only then: opening a text never counts as
   * a change, even when its HTML would be written differently. An empty text is `<p></p>`.
   */
  readonly value = model('');

  /**
   * What the text may hold, and the tools for it: everything, when there is none. A new profile starts the
   * editor again.
   */
  readonly profile = input<EdnaTextProfile>();

  readonly readonly = input(false, { transform: booleanAttribute });
  readonly placeholder = input('');
  /** The name of the text for screen readers. */
  readonly label = input('Text');
  /** Words to show instead of the English ones. They win over the ones given to `provideEdnaWiz`. */
  readonly labels = input<EdnaLabels>({});

  private readonly current = signal<Editor | null>(null);
  /** The Tiptap editor, for what this component does not offer. Null on the server and until it is drawn. */
  readonly editor = this.current.asReadonly();

  protected readonly version = signal(0);
  protected readonly moved = signal(0);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly tools = computed(() => textTools(this.activeProfile()));

  private readonly config = inject(EDNAWIZ_CONFIG);
  private readonly words = computed<EdnaLabels>(() => ({
    ...this.config.labels,
    ...this.labels(),
  }));
  protected readonly say = computed<Say>(() => {
    const words = this.words();
    return (key, english) => words[key] ?? english;
  });

  private readonly activeProfile = computed(() => this.profile() ?? fullTextProfile());
  private readonly page = viewChild.required<ElementRef<HTMLElement>>('page');
  private readonly toolbar = viewChild.required(EdnaTextToolbar);
  private readonly drawn = signal(false);

  /** The value as the host last gave it or last received it. */
  private known = '';
  /** The editor's own HTML for it, to tell a real change from a redraw. */
  private written = '';

  constructor() {
    const destroyed = inject(DestroyRef);

    // Only in a browser: nothing here runs on a server.
    afterNextRender(() => {
      this.drawn.set(true);
      if (typeof ResizeObserver === 'undefined') return;
      const watch = new ResizeObserver(() => this.moved.update((count) => count + 1));
      watch.observe(this.page().nativeElement);
      destroyed.onDestroy(() => watch.disconnect());
    });

    effect(() => {
      const profile = this.activeProfile();
      if (this.drawn()) untracked(() => this.start(profile));
    });
    effect(() => {
      const editor = this.current();
      this.words(); // a part may draw words of its own
      if (editor) for (const part of hostOf(editor).parts) part.connect?.(editor);
    });
    effect(() => {
      const value = this.value();
      const editor = this.current();
      if (editor && value !== untracked(() => this.known)) untracked(() => this.load(value));
    });
    effect(() => this.current()?.setEditable(!this.readonly(), false));
    effect(() => {
      // Drawn by the editor itself, which has to be told that they changed.
      this.placeholder();
      this.label();
      const editor = this.current();
      if (editor) untracked(() => editor.view.dispatch(editor.state.tr));
    });

    destroyed.onDestroy(() => this.current()?.destroy());
  }

  focus(): void {
    this.current()?.commands.focus();
  }

  protected toToolbar(event: KeyboardEvent): void {
    if (event.altKey && event.key === 'F10') {
      event.preventDefault();
      this.toolbar().focus();
    }
  }

  private start(profile: EdnaTextProfile): void {
    this.current()?.destroy();
    const editor = startText({
      element: this.page().nativeElement,
      profile,
      html: '',
      readonly: this.readonly(),
      placeholder: () => this.placeholder(),
      label: () => this.label(),
      className: 'edna-text',
      words: () => this.words(),
      problem: (sentence) => this.problem.set(sentence),
      busy: (yes) => this.busy.set(yes),
      changed: () => this.changed(),
      moved: () => this.version.update((version) => version + 1),
    });
    this.current.set(editor);
    this.load(this.value());
  }

  private load(html: string): void {
    const editor = this.current();
    if (!editor) return;
    openText(editor, html);
    this.known = html;
    this.written = textHtml(editor);
    this.problem.set('');
    this.version.update((version) => version + 1);
  }

  private changed(): void {
    const editor = this.current();
    if (!editor) return;
    const html = textHtml(editor);
    if (html === this.written) return;
    this.written = this.known = html;
    this.value.set(html);
  }
}
