import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { EdnaRichText, EdnaTextView } from 'ednawiz/rich-text';
import { SAMPLES } from './samples';
import { SPANISH } from './spanish';

@Component({
  selector: 'demo-text',
  imports: [EdnaRichText, EdnaTextView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './text.html',
  styleUrl: './text.css',
})
export class TextDemo {
  protected readonly samples = SAMPLES;
  protected readonly chosen = signal(SAMPLES[0]!);
  protected readonly html = linkedSignal(() => this.chosen().html);
  protected readonly changes = linkedSignal({ source: this.chosen, computation: () => 0 });

  readonly spanish = input(false);
  protected readonly readonly = signal(false);
  protected readonly labels = computed(() => (this.spanish() ? SPANISH : {}));

  /** The HTML with a line for each block and pictures cut short, to read it more easily. */
  protected readonly lines = computed(() =>
    this.html()
      .replace(/(src="data:[^"]{24})[^"]*/g, '$1…')
      .replace(
        /(?<!<(?:li|td|th|blockquote)[^>]*>)<(?:h\d|p|ul|ol|li|table|tr|blockquote|aside|div|hr|img|pre)\b/g,
        '\n$&',
      )
      .trim(),
  );

  private readonly sanitizer = inject(DomSanitizer);
  /** Shown in a frame that may run nothing (`sandbox`), with the font as the only style. */
  protected readonly bare = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      `<!doctype html><body style="font: 15px/1.55 system-ui, sans-serif; margin: 16px">${this.html()}`,
    ),
  );

  protected changed(html: string): void {
    this.html.set(html);
    this.changes.update((count) => count + 1);
  }
}
