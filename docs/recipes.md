# Recipes

Short, whole examples of the things an app usually needs around an editor.

## A text with a Save button

```ts
import { Component, computed, inject, signal } from '@angular/core';
import { EdnaRichText, type EdnaTextProfile, links, lists, textStyle } from 'ednawiz/rich-text';

const PROFILE: EdnaTextProfile = { parts: [textStyle(), lists(), links()] };

@Component({
  selector: 'app-note-editor',
  imports: [EdnaRichText],
  template: `
    <edna-rich-text label="Note" [value]="html()" [profile]="profile" (valueChange)="html.set($event)" />
    <button type="button" [disabled]="!changed() || saving()" (click)="save()">Save</button>
  `,
})
export class NoteEditor {
  private readonly notes = inject(NoteStore); // yours
  protected readonly profile = PROFILE;

  private readonly stored = signal('<p></p>'); // what the server has
  protected readonly html = signal('<p></p>'); // what is on the screen
  protected readonly saving = signal(false);
  protected readonly changed = computed(() => this.html() !== this.stored());

  open(html: string): void {
    this.stored.set(html);
    this.html.set(html); // opens it. Nothing is emitted, so nothing looks changed
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const html = this.html();
      await this.notes.save(html);
      this.stored.set(html);
    } finally {
      this.saving.set(false);
    }
  }
}
```

`changed` is exact because the editor only emits what a person did: a text that was opened and not touched still
equals what was stored.

## Saving as people type

`valueChange` comes at every letter. Wait until the person stops:

```ts
private timer?: ReturnType<typeof setTimeout>;

protected typed(html: string): void {
  this.html.set(html);
  clearTimeout(this.timer);
  this.timer = setTimeout(() => void this.save(), 1500);
}
```

```html
<edna-rich-text [value]="html()" (valueChange)="typed($event)" />
```

Clear the timer, and save what is left, when the screen is left.

## In a reactive form

The editors are not form controls. Bind one by hand:

```ts
protected readonly form = new FormGroup({
  subject: new FormControl('', { nonNullable: true }),
  body: new FormControl('<p></p>', { nonNullable: true }),
});
protected readonly body = toSignal(this.form.controls.body.valueChanges, {
  initialValue: this.form.controls.body.value,
});

protected wrote(html: string): void {
  this.form.controls.body.setValue(html);
  this.form.controls.body.markAsDirty();
}
```

```html
<edna-rich-text label="Body" [value]="body()" (valueChange)="wrote($event)" />
```

A text that is "required" is one that is not empty:

```ts
const notEmpty: ValidatorFn = ({ value }) =>
  value === '' || value === '<p></p>' ? { required: true } : null;
```

`form.reset()` or `patchValue` open the new text in the editor, as any new `value` does.

## A text that must not be changed for now

```html
<edna-rich-text [value]="html()" [readonly]="locked()" />
```

For readers, show the HTML itself instead: see [Showing the HTML](rich-text.md#showing-the-html).

## A small text and a large one, from the same parts

```ts
import {
  type EdnaTextProfile,
  fullTextProfile,
  links,
  lists,
  pageBreak,
  textStyle,
  variables,
} from 'ednawiz/rich-text';

/** A comment: a few formats, and only https links. */
export const COMMENT: EdnaTextProfile = {
  parts: [textStyle(), lists(), links({ accepts: (href) => href.startsWith('https:') })],
};

/** A letter to print: everything, new pages, and the names we fill in. */
export const LETTER: EdnaTextProfile = {
  parts: [
    ...fullTextProfile().parts,
    pageBreak(),
    variables({
      list: [
        { name: 'first_name', label: 'First name' },
        { name: 'signature', label: 'Signature', block: true },
      ],
    }),
  ],
};
```

Open a text with a profile at least as large as the one it was written with, or what the smaller one does not
cover is dropped.

## A blog entry

Headings under the entry's own title, links to other pages of the site, pictures with captions in light formats,
tables and columns:

```ts
import {
  type EdnaTextProfile,
  alignment,
  arrange,
  codeBlock,
  columns,
  headings,
  images,
  links,
  lists,
  quote,
  rule,
  tables,
  textStyle,
} from 'ednawiz/rich-text';

/** What your app keeps of one picture. */
interface StoredPicture {
  jpeg: string;
  webp: string;
  avif: string;
}

interface PictureStore {
  store(file: File): Promise<StoredPicture>;
}

export function blogEntryProfile(pictures: PictureStore): EdnaTextProfile {
  return {
    parts: [
      headings([2, 3]), // the title is a field of its own, and the page's <h1>
      textStyle(),
      alignment(),
      lists(),
      quote(),
      codeBlock(),
      rule(),
      links({ sitePaths: true }), // '/en/prices' and '#top', as well as whole addresses
      images({
        maxBytes: 8_000_000,
        upload: async (file) => {
          const stored = await pictures.store(file);
          return {
            src: stored.jpeg,
            sources: [
              { srcset: stored.avif, type: 'image/avif' },
              { srcset: stored.webp, type: 'image/webp' },
            ],
          };
        },
      }),
      tables(),
      columns(),
      arrange(),
    ],
  };
}
```

Make it once, in a field: `protected readonly profile = blogEntryProfile(inject(Pictures));`.

- `sitePaths` is for texts that are only shown on your own site. Leave it out for anything that is also sent as
  an email.
- An entry written before, with `<figure>`, `<picture>`, tables in tables or tables that only lay things out,
  opens as it is. Open one and look at the first value the editor gives back after a change, before you rely on
  it: what the profile has no part for is dropped.
- Where the entry is shown, give its box `display: flow-root`, and your own rules for headings, quotes and links.
- On the server, let the cleaner keep `figure`, `figcaption`, `picture`, `source` and `data-columns`. See
  [Safety](safety.md#what-you-have-to-do).

## Filling in variables

A variable is plain text in the HTML, so any replacing works. Escape the value:

```ts
const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const asText = (value: string) => value.replace(/[&<>"]/g, (sign) => SIGNS[sign]!);

export function fill(html: string, values: Record<string, string>): string {
  return html.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (written, name: string) =>
    name in values ? asText(values[name]!) : written,
  );
}
```

Do it on your server, where the values are.

## A page: open, build, save

```ts
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { EdnaBuilder, type EdnaPage, pageSetup } from 'ednawiz/builder';

const SETUP = pageSetup({
  pictures: { upload: async (file) => uploadPicture(file) }, // yours
});

@Component({
  selector: 'app-page-editor',
  imports: [EdnaBuilder],
  template: `
    <button type="button" [disabled]="!changed() || saving()" (click)="save()">Save</button>
    <edna-builder [page]="page()" [setup]="setup" (pageChange)="built($event)" />
  `,
  styles: `edna-builder { height: calc(100vh - 56px); }`,
})
export class PageEditor {
  private readonly pages = inject(PageStore); // yours
  private readonly builder = viewChild.required(EdnaBuilder);
  protected readonly setup = SETUP;

  protected readonly page = signal<EdnaPage>({ html: '' });
  protected readonly changed = signal(false);
  protected readonly saving = signal(false);

  async open(id: string): Promise<void> {
    const { html, css, project } = await this.pages.load(id); // as the builder gave them
    this.page.set({ html, css, project });
    this.changed.set(false);
  }

  protected built(page: EdnaPage): void {
    this.page.set(page);
    this.changed.set(true);
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.pages.save(this.builder().read()); // html, css and project, untouched
      this.changed.set(false);
    } finally {
      this.saving.set(false);
    }
  }
}
```

- Store `html`, `css` and `project` as they come. Your server makes the cleaned copy for readers beside them.
- `read()` gives the page as it is now. Use it for a Save button, and when a page should be saved again after
  your own elements changed.

## Leaving with unsaved changes

```ts
// hasChanges() is a method you add to your own screen: it answers with its `changed` signal.
export const unsaved: CanDeactivateFn<PageEditor> = (editor) =>
  !editor.hasChanges() || confirm('Leave without saving?');
```

`pageChange` and `valueChange` are what set "has changes": nothing else is needed from the editors.

## Another setup for the same builder

The setup is read once. To build with another one, make the builder again:

```html
@for (kind of [kind()]; track kind) {
  <edna-builder [(page)]="page" [setup]="setups[kind]" />
}
```

## Things only in line

```ts
export const FLOWING = pageSetup({ free: false });
```

No "Freely" in the bar, and nothing can be placed at a free spot.

## Your own pictures in both editors

```ts
import type { EdnaPictureOptions } from 'ednawiz';
import { type EdnaTextProfile, fullTextProfile, images } from 'ednawiz/rich-text';
import { pageSetup } from 'ednawiz/builder';

/** One place that says how this app takes pictures. */
export function pictureOptions(store: PictureStore): EdnaPictureOptions {
  return {
    maxBytes: 8_000_000,
    upload: async (file) => (await store.add(file)).url,
    library: async ({ search, next }) => store.find(search, next),
    accepts: (src) => src.startsWith('https://pictures.example.com/'),
  };
}

export function letterProfile(store: PictureStore): EdnaTextProfile {
  // The same tools in the same order, with our own way of taking pictures.
  const parts = fullTextProfile().parts.map((part) =>
    part.name === 'images' ? images(pictureOptions(store)) : part,
  );
  return { parts };
}

export const pageSetupFor = (store: PictureStore) => pageSetup({ pictures: pictureOptions(store) });
```

Make them once for a screen (in a field of the component, or in a service), not in the template.

## The words in another language

```ts
import { provideEdnaWiz } from 'ednawiz';
import { EDNA_PAGE_ES, EDNA_TEXT_ES } from 'ednawiz/labels';

bootstrapApplication(App, {
  providers: [
    provideEdnaWiz({
      labels: { ...EDNA_TEXT_ES, ...EDNA_PAGE_ES, 'page.block.price': 'Precio' },
    }),
  ],
});
```

German, Spanish, French and Portuguese come with EdnaWiz. For another language, print the list once and
translate it:

```ts
console.log(JSON.stringify(builderLabels(SETUP), null, 2));
```

See [Labels](labels.md).

## Showing an entry to readers

```ts
@Component({
  selector: 'app-entry',
  imports: [EdnaTextView],
  template: `<edna-text-view [html]="entry().html" [profile]="profile" />`,
})
export class Entry {
  readonly entry = input.required<{ html: string }>();
  protected readonly profile = ENTRY; // the profile the entry was written with
}
```

With server rendering, clean where the entry is saved (`cleanText(ENTRY, html)` on a Node server) and show the
cleaned copy with `cleaned`, so that the words are in the HTML your server sends. See
[Showing the HTML](rich-text.md#showing-the-html).

## An entry that is reviewed before it is published

```ts
export const REVIEW = withParts(
  ENTRY,
  changes({ author: () => inject(Me).name }), // made once, in an injection context
  comments({ list: () => kept(), added: (comment) => keep(comment), resolved: (ids) => resolve(ids) }),
);

// What readers get:
const published = withoutComments(acceptChanges(entry.html));
```

Store the HTML with its changes and comments while the entry is reviewed, and the published copy beside it.

## A page that is mailed

```ts
const SETUP = pageSetup({ free: false, elements: [] }); // one arrangement, nothing a mail program cannot show

send(): void {
  const page = this.builder().read();
  this.mail.send({ html: inlineStyles(page) });
}
```

See [For a mail program](saved-page.md#for-a-mail-program-inlinestyles) for what a mail program still does not
do.

## Tests of your own screens

`ednawiz/testing` runs a profile with no browser, and gives jsdom what the editors need. See
[Tests of your own](testing.md).
