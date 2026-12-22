# The text editor: `<edna-rich-text>`

A rich text editor that takes HTML and gives HTML back. What it may hold is decided by a **profile**, a list of
**parts**. Each part is described in [The parts](rich-text-parts.md).

```ts
import { EdnaRichText } from 'ednawiz/rich-text';
```

```html
<edna-rich-text label="Letter" [(value)]="html" [profile]="profile" />
```

## Inputs, outputs and methods

| Name | Type | Default | What it is |
| --- | --- | --- | --- |
| `value` | `string` | `''` | The HTML. A model input: bind it with `[(value)]`, or `[value]` and `(valueChange)` |
| `profile` | `EdnaTextProfile` | `fullTextProfile()` | What the text may hold, and the tools for it. A new object restarts the editor |
| `readonly` | `boolean` | `false` | Shows the text with no tools. Also as a plain attribute: `<edna-rich-text readonly />` |
| `placeholder` | `string` | `''` | A hint shown while the text is empty |
| `label` | `string` | `'Text'` | The name of the text for screen readers |
| `labels` | `Record<string, string>` | `{}` | Words to show instead of the English ones. They win over `provideEdnaWiz` |

| Output | When |
| --- | --- |
| `valueChange` | The person changed the text. Emitted with the new HTML, at every change |

| Method | What it does |
| --- | --- |
| `focus()` | Puts the cursor in the text |
| `editor()` | A signal with the [Tiptap](https://tiptap.dev) editor underneath, or `null` on a server and until it is drawn |

## How `value` behaves

- **Opening is not a change.** Give it `<p><span style="color:rgb(255,0,0)">Hi</span></p>` and it shows the
  text. It would write that colour as `#ff0000`, but nothing is emitted, and `value` stays what you gave, until
  the person changes something. So "is there anything to save" is exactly "was `valueChange` emitted".
- **A change is emitted at once**, at every letter. Debounce it yourself when you save as people type.
- **An empty text is `<p></p>`.** Treat `''` and `'<p></p>'` as empty.
- **Giving a new `value` from outside opens it.** The history starts again: undo never brings back the text that
  was open before. Giving back the string the editor just emitted does nothing, so the cursor stays where it is
  with `[(value)]`.
- **What the profile does not cover is dropped** when a text is opened or pasted: the words stay, the rest goes.
  A table opened with a profile that has no `tables()` becomes paragraphs. That loss reaches your data the first
  time the person changes anything. Open a text with a profile at least as large as the one it was written with.

## Profiles

```ts
import {
  type EdnaTextProfile,
  fullTextProfile,
  links,
  lists,
  textStyle,
  variables,
} from 'ednawiz/rich-text';

/** For a short comment. */
export const COMMENT: EdnaTextProfile = {
  parts: [textStyle(), lists(), links({ accepts: (href) => href.startsWith('https:') })],
};

/** Everything, and variables as well. */
export const LETTER: EdnaTextProfile = {
  parts: [
    ...fullTextProfile().parts,
    variables({ list: [{ name: 'first_name', label: 'First name' }] }),
  ],
};
```

- The order of the parts is the order of their tools on the toolbar.
- `fullTextProfile()` is, in order: `headings()`, `fonts()`, `textSize()`, `textStyle()`, `textColor()`,
  `highlight()`, `clearStyles()`, `alignment()`, `lineSpacing()`, `lists()`, `indent()`, `links()`, `images()`,
  `tables()`, `columns()`, `quote()`, `rule()`, `codeBlock()`, `findReplace()`, `arrange()`. Not in it:
  `pageBreak()`, `variables()`, `sourceCode()`, `videos()`, `spelling()`, `changes()`, `comments()`,
  `together()`.
- Undo and redo, paragraphs and line breaks are always there.
- A profile must be a constant. See [Getting started](getting-started.md#a-profile-and-a-setup-are-constants).

### Another part in the place of a built-in one

Each part has a name, and a profile has one part of each name. `withParts` puts parts into a profile: one with
the name of a part that is there takes its place, where it stood, and the others are added at the end.
`withoutParts` takes parts out by name.

```ts
import { fullTextProfile, images, links, withParts, withoutParts } from 'ednawiz/rich-text';

/** Everything, with links to our own pages and pictures that are uploaded. */
export const ENTRY = withParts(
  fullTextProfile(),
  links({ sitePaths: true }),
  images({ upload: (file) => media.store(file) }),
);

/** The same without tables and columns. */
export const SHORT = withoutParts(ENTRY, 'tables', 'columns');
```

A part of your own replaces a built-in one the same way: give it the same `name`. The names are those of the
functions: `headings`, `fonts`, `textSize`, `textStyle`, `textColor`, `highlight`, `clearStyles`, `alignment`,
`lineSpacing`, `lists`, `indent`, `links`, `images`, `tables`, `columns`, `quote`, `rule`, `codeBlock`,
`findReplace`, `arrange`, `pageBreak`, `variables`, `sourceCode`, `videos`, `spelling`, `changes`, `comments`,
`together`.

## The HTML it writes

What the person chose is written on the HTML itself, as `style` attributes, so the text looks the same on any
page and in most programs that read HTML, with no stylesheet of EdnaWiz.

| What | How it is written |
| --- | --- |
| Sizes, colours, fonts, alignment, room between lines | `style` on the element or on a `span` |
| Colours | Always as `#1d4ed8`, never `rgb(…)` |
| A picture | `<img src alt title width style>`, inside `<a href>` when it is a link |
| A picture with other formats | `<picture>` with a `<source srcset type media sizes>` for each, and the `<img>` |
| A picture with a caption | `<figure style>` with the picture and a `<figcaption style>`. Its width and its place are on the `<figure>` |
| A picture's width | `style="width: 320px; max-width: 100%; height: auto"` and, for pixels, `width="320"` too |
| A picture on a line of its own | `display: block`, with `margin-left: auto` and `margin-right: auto` (centre) or `0` (right) |
| A picture with the text around it | `float: left; margin: 0 16px 8px 0`, or `float: right; margin: 0 0 8px 16px` |
| A table | The looks from `tables({ looks })` on the `table`, each `td` and each `th` |
| A table that only lays things out | The same, with `role="presentation"`, no `th` and no lines |
| Columns | `<div data-columns style="display: flex; flex-wrap: wrap; …">` with a `<div style="flex: …">` for each |
| The text of a list item or a cell | Directly in the `li`, `td` or `th`: the paragraph around a plain one is taken off |
| A variable | Its text and nothing else: `{{first_name}}` |
| A new page | `<div style="break-before: page"></div>`, or what `pageBreak()` was told |
| A link | `<a href>`, with `target="_blank" rel="noopener noreferrer"` when `links({ newTab: true })` |

What was **not** chosen is left to the page that shows the HTML: how a heading, a quote, a list or a link looks.

## Showing the HTML

**Angular's `[innerHTML]` is not how to show it.** Its own cleaner takes `style` attributes off, and the sizes,
colours and places are written there. Use the component that is made for it:

```ts
import { EdnaTextView } from 'ednawiz/rich-text';
```

```html
<edna-text-view [html]="entry.html" [profile]="ENTRY" />
```

- It shows what an editor with that profile would keep of the HTML, with its looks, and nothing else: no script,
  no address the profile does not accept, nothing the profile has no part for. Give the profile the text was
  written with, as a constant. Without one it uses `fullTextProfile()`.
- It loads the text engine (Tiptap) and none of the toolbar, so it is lighter than a `readonly` editor.
- **On a server it shows nothing**, because the cleaning needs a browser, and fills in when the page reaches the
  browser. To have the text in the HTML your server sends (for search engines, and for the first paint), clean it
  where you store it and say so:

  ```html
  <edna-text-view [html]="entry.cleanHtml" cleaned />
  ```

  `cleaned` shows the HTML as it is. **Only say it of HTML your server cleaned**, never of what came straight from
  a person. See [Safety](safety.md).

### The cleaner by itself: `cleanText(profile, html)`

```ts
import { cleanText } from 'ednawiz/rich-text';

const kept = cleanText(ENTRY, html); // what an editor with ENTRY would give back for this HTML
```

The same as opening the HTML in an editor and taking its value, with no editor made. It needs a `window` and a
`document`: a browser has them, and so does Node with [jsdom](https://github.com/jsdom/jsdom). That makes it a
cleaner for a Node server that matches the profile exactly:

```ts
// edna-node.ts: imported once on a Node server, before anything of EdnaWiz.
import '@angular/compiler'; // outside an Angular build, an Angular library is compiled as it loads
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('');
Object.assign(globalThis, { window, document: window.document });
```

```ts
// Then, where an entry is saved:
import './edna-node';
import { cleanText } from 'ednawiz/rich-text';

const cleanHtml = cleanText(ENTRY, body.html);
```

The server needs `ednawiz` with the Angular packages it stands on, `@angular/compiler` and `jsdom` installed.
For a page of the builder, the same lines and [`cleanPage`](safety.md#a-page-cleanpagepage-setup).

A server that is not Node cleans with a tool of its own language, set to the same tags and styles: the list is in
[Safety](safety.md#what-you-have-to-do).

### Without the component

`<edna-text-view>` is the short way. The two long ways still work, for HTML your server cleaned:

1. In a frame that can run nothing:

   ```ts
   private readonly sanitizer = inject(DomSanitizer);
   protected readonly page = computed(() =>
     this.sanitizer.bypassSecurityTrustHtml(
       `<!doctype html><body style="font: 15px/1.55 system-ui, sans-serif">${this.cleanHtml()}`,
     ),
   );
   ```

   ```html
   <iframe title="The letter" sandbox="" [srcdoc]="page()"></iframe>
   ```

2. In your page, in an element with `display: flow-root`, so that it holds a picture that floats at a side of the
   last paragraph:

   ```html
   <div class="shown-text" [innerHTML]="trusted()"></div>
   ```

   ```ts
   protected readonly trusted = computed(() => this.sanitizer.bypassSecurityTrustHtml(this.cleanHtml()));
   ```

   ```css
   .shown-text { display: flow-root; }
   ```

`readonly` also shows a text, with the editor's own drawing. It still loads the whole editor, so use it for a text
that may become editable again, not for a page of readers.

## The keyboard

- The toolbar is one stop for the Tab key. The arrow keys, Home and End move inside it.
- Alt and F10, in the text, go to the toolbar.
- Alt, Shift and the up or down arrow move the block the cursor is in (with `arrange()`).
- Escape closes an open menu.

## The Tiptap editor

`editor()` is there for what the component does not offer: reading whether the text is empty
(`editor()?.isEmpty`), running a command, listening to an event.

```ts
private readonly text = viewChild.required(EdnaRichText);

insertGreeting(): void {
  this.text().editor()?.chain().focus().insertContent('Dear Ana, ').run();
}
```

What a command changes is a change like any other: `valueChange` is emitted. Do not call `setContent` on it to
open a text. Set `value` instead, which also starts the history again.
