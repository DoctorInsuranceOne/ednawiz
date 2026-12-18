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
  `tables()`, `quote()`, `rule()`, `codeBlock()`, `arrange()`. Not in it: `pageBreak()`, `variables()`,
  `sourceCode()`.
- Undo and redo, paragraphs and line breaks are always there.
- A profile must be a constant. See [Getting started](getting-started.md#a-profile-and-a-setup-are-constants).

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

1. **Clean it on your server first.** See [Safety](safety.md).
2. **Do not use Angular's `[innerHTML]` with the plain string.** Angular's own cleaner takes `style` attributes
   off, and the sizes, colours and places are written there. Either show it in a frame that can run nothing:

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

   or put it in your page, once your server has cleaned it:

   ```html
   <div class="shown-text" [innerHTML]="trusted()"></div>
   ```

   ```ts
   protected readonly trusted = computed(() => this.sanitizer.bypassSecurityTrustHtml(this.cleanHtml()));
   ```

3. **Give the element around it `display: flow-root`**, so that it holds a picture that floats at a side of the
   last paragraph:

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
