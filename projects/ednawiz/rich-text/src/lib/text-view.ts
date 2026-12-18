import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  booleanAttribute,
  effect,
  inject,
  input,
} from '@angular/core';
import { cleanText } from './engine';
import { type EdnaTextProfile, fullTextProfile } from './profile';

let everything: EdnaTextProfile | undefined;

/**
 * Shows a text that was written with `<edna-rich-text>`, with the looks that are written on it. Angular's
 * own `[innerHTML]` takes those looks off.
 *
 * ```html
 * <edna-text-view [html]="entry.html" [profile]="profile" />
 * ```
 *
 * The HTML is first made what an editor with this profile would keep of it, so nothing else is shown:
 * no script, no address the profile does not accept. That is done in the browser. On a server nothing is
 * shown, unless `cleaned` says the HTML was cleaned where it was stored.
 */
@Component({
  selector: 'edna-text-view',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // It holds a picture that stands at a side of the last paragraph.
  styles: ':host { display: flow-root; }',
  // What is in it was not made from a template, so there is nothing of Angular's to find in it again.
  host: { class: 'edna-text-view', ngSkipHydration: 'true' },
})
export class EdnaTextView {
  /** The HTML to show. */
  readonly html = input('');
  /** The profile the text was written with: everything, when there is none. Give it as a constant. */
  readonly profile = input<EdnaTextProfile>();
  /**
   * Says that the HTML was cleaned with the same profile already, where it was stored, so it is shown as
   * it is, also when the page is drawn on a server. Never say it of HTML that came straight from a person.
   */
  readonly cleaned = input(false, { transform: booleanAttribute });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      const html = this.html();
      const profile = this.profile();
      if (this.cleaned()) host.innerHTML = html;
      else if (browser)
        host.innerHTML = cleanText(profile ?? (everything ??= fullTextProfile()), html);
      else host.innerHTML = '';
    });
  }
}
