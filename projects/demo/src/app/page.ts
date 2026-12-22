import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import {
  EdnaBuilder,
  type EdnaPage,
  formElement,
  inlineStyles,
  pageSetup,
  videoElement,
} from 'ednawiz/builder';
import { ENTRY, SITE_CLASS, SITE_CSS } from './entry';
import { FLOWER } from './flower';
import { ELEMENTS, PICTURES } from './garden';
import { SPANISH } from './spanish';

const stack = 'display:flex;flex-direction:column;gap:16px';
const inside = `position:relative;z-index:0;max-width:960px;margin:0 auto;${stack}`;

const cell = 'padding:9px 14px;border-bottom:1px solid #d5e0cd;text-align:left';
const row = (tag: string, ...words: string[]) =>
  `<tr>${words.map((each) => `<${tag} style="${cell}${tag === 'th' ? ';background-color:#f3f7ee' : ''}">${each}</${tag}>`).join('')}</tr>`;
const FLOWERS = `<table style="width:100%;border-collapse:collapse"><colgroup><col style="width:20%"><col style="width:40%"><col style="width:40%"></colgroup><tbody>${row('th', 'Month', 'Where', 'What')}${row('td', 'April', 'The long border', 'Tulips, wallflowers')}${row('td', 'May', 'The walled garden', 'Peonies, irises')}</tbody></table>`;

/** A page written by hand, to show that plain HTML can be opened. */
const GARDEN = `
<section style="padding:56px 24px;background-color:#f3f7ee"><div style="${inside}">
  <div style="display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:40px;align-items:center">
    <div style="${stack}">
      <h1 style="margin:0;font-size:clamp(34px, 5vw, 52px);line-height:1.05;color:#23402b">The garden opens on Saturday</h1>
      <div style="font-size:18px"><p>Tulips until the middle of May, and a <strong>guided walk</strong> every morning at eleven.</p></div>
      <a href="#tickets" style="display:inline-block;margin-right:auto;padding:13px 24px;border-radius:999px;background-color:#2f6b45;color:#ffffff;font-weight:600;text-decoration:none">Buy a ticket</a>
    </div>
    <div style="${stack}"><a href="#flowers"><img src="${FLOWER}" alt="Five tulips in a field: what is in flower" style="display:block;width:100%;height:auto;border-radius:18px"></a></div>
  </div>
</div></section>
<section style="padding:48px 24px"><div style="${inside}">
  <h2 style="margin:0;font-size:30px;color:#23402b">Before you come</h2>
  <div><p>The gate is on the north side, by the old mill. Dogs are welcome on a lead.</p><ul><li>Open from nine to six</li><li>Tea in the glasshouse</li></ul></div>
  <h2 id="flowers" style="margin:12px 0 0;font-size:30px;color:#23402b">What is in flower</h2>
  ${FLOWERS}
</div></section>`;

@Component({
  selector: 'demo-page',
  imports: [EdnaBuilder],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="about">
      Drag a block to the page. Drop it at the side of something to make columns, or choose
      <b>Freely</b> and drop it anywhere. Press twice on a text or a table to write in it. Then look
      at the phone, and arrange it there too. <b>Ticket</b>, <b>Gardener</b> and
      <b>Days until</b> (a web component) are elements of this demo's own, and a picture can come
      from its own pictures. Under <b>Settings</b>: a look to share with other things, how a thing
      comes into view, and a caption for a picture. The magnifying glass finds words on the whole
      page.
    </p>
    <p class="about which">
      On the screen:
      <button type="button" [attr.aria-pressed]="!elsewhere()" (click)="elsewhere.set(false)">
        A page of a garden
      </button>
      <button type="button" [attr.aria-pressed]="elsewhere()" (click)="elsewhere.set(true)">
        An entry made elsewhere, in the styles of its site
      </button>
    </p>
    @if (elsewhere()) {
      <edna-builder
        [(page)]="entry"
        [setup]="entrySetup"
        [labels]="spanish() ? words : english"
        (opened)="from.set($event.from)"
      />
    } @else {
      <edna-builder
        [(page)]="page"
        [setup]="setup"
        [labels]="spanish() ? words : english"
        (opened)="from.set($event.from)"
      />
    }
    <p class="about">The page on the screen was opened from: {{ from() }}.</p>
    <section aria-label="The page by itself">
      <h2>
        The page by itself
        <span>
          Nothing of EdnaWiz is there. Width:
          @for (width of [1100, 700, 375]; track width) {
            <button
              type="button"
              [attr.aria-pressed]="shown() === width"
              (click)="shown.set(width)"
            >
              {{ width }}
            </button>
          }
        </span>
      </h2>
      <iframe
        title="The page by itself"
        sandbox=""
        [srcdoc]="alone()"
        [style.width.px]="shown()"
      ></iframe>
    </section>
    <section aria-label="For a mail program">
      <h2>
        For a mail program
        <span>The looks are written on each thing: inlineStyles(page)</span>
      </h2>
      <iframe
        title="For a mail program"
        sandbox=""
        [srcdoc]="mail()"
        [style.width.px]="700"
      ></iframe>
    </section>
    <section aria-label="The HTML and the CSS">
      <h2>
        The HTML and the CSS
        <button type="button" (click)="again()">Open them again without the project</button>
      </h2>
      <pre><code>{{ lines() }}</code></pre>
    </section>
  `,
  styleUrl: './page.css',
})
export class PageDemo {
  readonly spanish = input(false);
  protected readonly words = SPANISH;
  /** The name of this demo's own group of blocks. */
  protected readonly english = { 'page.group.garden': 'Of this garden' };
  protected readonly shown = signal(700);
  protected readonly page = signal<EdnaPage>({ html: GARDEN });
  /** An entry as a site keeps it, written by something else: plain HTML, with none of the site's styles. */
  protected readonly entry = signal<EdnaPage>({ html: ENTRY });
  protected readonly elsewhere = signal(false);
  private readonly now = computed(() => (this.elsewhere() ? this.entry() : this.page()));
  protected readonly from = signal('nothing yet');

  /** Everything a page can have, with a video, a form, and the elements and pictures of this demo's own. */
  protected readonly setup = pageSetup({
    elements: [videoElement(), formElement(), ...ELEMENTS],
    pictures: PICTURES,
  });

  /** The same, built in the styles of the site the entry is shown on. They are no part of the entry. */
  protected readonly entrySetup = pageSetup({
    elements: [videoElement()],
    pictures: PICTURES,
    siteCss: SITE_CSS,
    siteClass: SITE_CLASS,
  });

  private readonly sanitizer = inject(DomSanitizer);
  /** Shown in a frame that may run nothing (`sandbox`). */
  protected readonly alone = computed(() => {
    const { html, css = '' } = this.now();
    // An entry is shown where the styles of its site are, in what the site puts it in.
    const [site, around] = this.elsewhere() ? [SITE_CSS, ` class="${SITE_CLASS}"`] : ['', ''];
    return this.sanitizer.bypassSecurityTrustHtml(
      `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}${site}${css}</style><div${around}>${html}</div>`,
    );
  });
  /** The same page as a mail program would get it. */
  protected readonly mail = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      `<!doctype html><body style="margin:0">${inlineStyles(this.now())}`,
    ),
  );
  protected readonly lines = computed(() => {
    const { html, css = '' } = this.now();
    const short = (text: string) => text.replace(/(data:[^"]{24})[^"]*/g, '$1…');
    return `${short(html).replace(/(?<!^)<(?!\/|b|strong|li|span)/g, '\n<')}\n\n${short(css).replace(/}/g, '}\n')}`;
  });

  protected again(): void {
    const { html, css } = this.now();
    (this.elsewhere() ? this.entry : this.page).set({ html: `${html} `, css });
  }
}
