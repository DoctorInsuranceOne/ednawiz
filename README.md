# EdnaWiz

A visual HTML editor for Angular, built only on permissively licensed code (MIT, BSD, Apache-2.0, ISC).

- **`<edna-rich-text>`**: a rich text editor that gives back clean HTML.
- **`<edna-builder>`**: a page builder, where things are dragged in, put side by side or anywhere on the page,
  sized and styled with no code. It gives back HTML and CSS.

EdnaWiz stores nothing and sends nothing: there is no server behind it, no account and no telemetry.

| EdnaWiz | Angular |
| --- | --- |
| 0.1, 0.2 | 21.2 to 23 (tried with 21 and 22) |

| Import from | What is there |
| --- | --- |
| `ednawiz/rich-text` | `<edna-rich-text>`, its parts, `<edna-text-view>` to show a text, `cleanText` |
| `ednawiz/builder` | `<edna-builder>`, its setup, `inlineStyles` for mail, `cleanPage` for a server |
| `ednawiz/labels` | The words in German, Spanish, French and Portuguese |
| `ednawiz/testing` | For the tests of your own app: a profile with no browser |
| `ednawiz` | What they share: `provideEdnaWiz`, the picture types, the icons |

**The whole reference is in [docs](docs/README.md)**: both editors, the saved page, pictures, labels, looks,
safety, recipes, tests, and a checklist for putting it into an app. It comes with the package too, in
`node_modules/ednawiz/docs`. This page is the short version.

## Getting started

```sh
npm install ednawiz
```

```ts
import { Component, signal } from '@angular/core';
import { EdnaRichText } from 'ednawiz/rich-text';

@Component({
  selector: 'app-letter',
  imports: [EdnaRichText],
  template: `
    <edna-rich-text
      label="Letter"
      placeholder="Write the letter"
      [(value)]="html"
    />
  `,
})
export class Letter {
  readonly html = signal('<p>Dear Ana,</p>');
}
```

There is no stylesheet to add. The editor is about 175 KB of compressed code, so load it only where it is used,
with a lazy route or `@defer`:

```html
@defer {
  <edna-rich-text [(value)]="html" />
} @placeholder {
  <p>Opening the editor…</p>
}
```

`@defer` only helps while nothing else on the page uses `ednawiz/rich-text`. A profile does, so with one, put the
editor and its profile in a component of their own and defer that.

## `<edna-rich-text>`

- **Pictures** are resized by their corners and dragged anywhere, also to a side, with the text running around
  them. They can be centred, described, linked and replaced, have a caption written under them, and come in
  lighter formats for the browsers that know them.
- **Any block** is moved by the grip at its left, or with Alt, Shift and the up or down arrow.
- **Tables** have rows, columns, joined cells, colours and headers, from tools that stand beside the table. A
  table can stand in a cell of another, and can be one that only lays things out, with no lines.
- **Columns** put text and pictures side by side, and go under each other on a phone by themselves.
- It works with a mouse, a pen, a finger and the keyboard.

| Input | Type | What it is |
| --- | --- | --- |
| `value` | `string` | The HTML, also as `[(value)]`. An empty text is `<p></p>` |
| `profile` | `EdnaTextProfile` | What the text may hold. Everything, when left out |
| `readonly` | `boolean` | Shows the text with no tools |
| `placeholder` | `string` | A hint shown while the text is empty |
| `label` | `string` | The name of the text for screen readers |
| `labels` | `Record<string, string>` | Words to show instead of the English ones |

`valueChange` is emitted when the person changes the text, and only then. Opening a text never counts as a
change, even when its HTML is written differently afterwards. `focus()` puts the cursor in the text, and
`editor()` is the [Tiptap](https://tiptap.dev) editor underneath, for anything this component does not offer.

### The HTML

What the person chose is written on the HTML itself: sizes, colours, where a picture stands, the lines of a
table. It looks the same on any page, with no stylesheet of ours. What was not chosen, such as how a heading or a
quote looks, is left to the page that shows it. Put the HTML in an element with `display: flow-root`, so that it
holds a picture at a side of the last paragraph.

### Profiles and parts

Everything the editor can do is a **part**, and a **profile** is a list of them. What no part covers cannot be
typed, pasted or loaded: its text stays and the rest is dropped.

```ts
import { links, lists, textStyle, type EdnaTextProfile } from 'ednawiz/rich-text';

export const comment: EdnaTextProfile = {
  parts: [textStyle(), lists(), links({ accepts: (href) => href.startsWith('https:') })],
};
```

| Part | What it adds |
| --- | --- |
| `headings([1, 2, 3])` | Headings of these levels |
| `fonts(options)`, `textSize(options)` | Fonts and sizes to choose from |
| `textStyle()` | Bold, italic, underline, strikethrough, raised and lowered letters, code |
| `textColor(colors)`, `highlight(colors)` | The colour of the words, and behind them |
| `clearStyles()` | Takes the looks off again |
| `alignment()`, `lineSpacing(options)`, `indent()` | Where the lines stand, the room between them, how far in |
| `lists()`, `quote()`, `rule()`, `codeBlock()` | Lists, a quote, a line across the page, a block of code |
| `links({ accepts, sitePaths, newTab })` | Links. By default `http`, `https`, `mailto` and `tel`; with `sitePaths`, also `/about` and `#prices` |
| `images({ upload, library, maxBytes, types, accepts, widths, captionLook })` | Pictures, with captions and other formats |
| `tables({ looks, colors, className })` | Tables |
| `columns({ most, gap, narrowest })` | Columns side by side |
| `findReplace()` | Find and replace |
| `arrange()` | The grip, the keys and the tools that move blocks |
| `videos({ sites, upload, accepts })` | Videos of YouTube and Vimeo, and video files. Not in `fullTextProfile()` |
| `spelling({ dictionaries, known, learned })` | A spelling checker over the word lists your app gives. Not in `fullTextProfile()` |
| `changes({ tracking, author })` | Tracked changes, to accept or take back. Not in `fullTextProfile()` |
| `comments({ list, added, resolved })` | Comments on words, kept by your app. Not in `fullTextProfile()` |
| `together({ version, send })` | Several people in one text, through a server of yours. Not in `fullTextProfile()` |
| `pageBreak({ tag, attributes, reads })` | A new page when printed. Not in `fullTextProfile()` |
| `variables({ list, open, close })` | Names the app fills in later. Not in `fullTextProfile()` |
| `sourceCode()` | Shows the HTML, to write it by hand. Not in `fullTextProfile()` |

Pictures are written inside the HTML unless you store them yourself:

```ts
images({
  maxBytes: 8_000_000,
  upload: async (file) => (await this.pictures.store(file)).url,
});
```

To offer the pictures your app keeps, see [Your own pictures](#your-own-pictures).

When your pages have rules of their own for tables, turn off the ones written on them:
`tables({ looks: {} })`.

### Variables

A variable is written as plain text between two marks, and shown as one piece with its label, which cannot be
half deleted. One that is not in the list is marked, so a typing mistake shows. The list may be a signal.

```ts
variables({
  list: () => this.people(), // [{ name: 'first_name', label: 'First name' }]
  open: '%', // {{ and }} when left out
  close: '%',
});
```

### A part of your own

A part brings [Tiptap extensions](https://tiptap.dev/docs/editor/extensions/custom-extensions), tools for the
toolbar, or both. This one adds a note, written as `<aside>`:

```ts
import { Node, type EdnaTextPart } from 'ednawiz/rich-text';

export const note: EdnaTextPart = {
  name: 'note',
  extensions: [
    Node.create({
      name: 'note',
      group: 'block',
      content: 'inline*',
      parseHTML: () => [{ tag: 'aside' }],
      renderHTML: () => ['aside', 0],
    }),
  ],
  tools: [
    {
      kind: 'button',
      id: 'note',
      label: 'Note',
      group: 'ours',
      text: 'Note',
      run: (editor) => editor.chain().focus().setNode('note').run(),
      active: (editor) => editor.isActive('note'),
    },
  ],
};
```

Import `Node`, `Mark`, `Extension` and `mergeAttributes` from `ednawiz/rich-text`, not from Tiptap: two copies
of Tiptap in one app do not understand each other.

A tool is a `button`, a `select`, a `color`, a `file`, a `form` (a few boxes to fill in), a `list` (things to put
in), a `grid` (rows by columns) or a `menu` that holds the buttons and selects whose `menu` is its id. Give it a
`beside` function that answers with an element of the text, and it is drawn beside that element instead of on the
toolbar: that is how pictures and tables have theirs.

A part may also have `connect`, which runs again when a signal it reads changes, and `write`, a last touch on the
HTML before it is given back.

## `<edna-builder>`

```ts
import { Component, signal } from '@angular/core';
import { EdnaBuilder, type EdnaPage } from 'ednawiz/builder';

@Component({
  selector: 'app-page',
  imports: [EdnaBuilder],
  template: `<edna-builder [(page)]="page" style="height: 100vh" />`,
})
export class Page {
  readonly page = signal<EdnaPage>({ html: '' });
}
```

It is about 210 KB of compressed code, and loads its engine ([GrapesJS](https://grapesjs.com), about 300 KB) by
itself when a page opens. An app that only uses the text editor carries none of it.

- **Blocks** are dragged from the list to the page, or added by pressing them.
- **Columns** are made by dropping something at the side of something else. The line between two columns is
  dragged to change their widths. A column that is emptied goes away.
- **Freely** places a thing anywhere in its section, with guides when it is in line with something else. The
  arrow keys move it by a pixel, and by ten with Shift. Hold Alt as you start to drag to use the
  other way once.
- **Each width by itself**: what is changed on the phone stays on the phone. There, columns stand one under the
  other and free things are back in line, until somebody arranges them. Their order can be changed at each width
  too, among the things they stand with.
- Press twice on a text to write in it. Every tool for writing shows, in as many rows as it takes.
- **A picture** can have a caption, written under it like any other line, and can be kept in several files
  (AVIF, WebP, other sizes): it is written as a `<figure>` and a `<picture>`.
- **Find and replace** goes across the whole page: every text, heading, caption, button and table.
- **The styles of your site** (`siteCss`) are shown while a page is built, and are no part of what is saved.
- **HTML made elsewhere** opens as a few things and not a hundred: paragraphs that follow each other are one
  text, a `<picture>` is a picture, a `<figcaption>` a caption, and columns stack on a phone.
- **A table** is written in the same way. The plus signs beside it add a row or a column, the lines between the
  columns are dragged, and cells are joined and coloured while it is written in. Its lines, its header and the room
  in its cells are settings of the whole table. Where it does not fit, as on a phone, it slides sideways inside its
  own frame and the page stays still.
- **Links**: a button, a picture or a whole box can open an address, also in a new tab. Only the picture itself can
  be pressed, not the empty room beside it. HTML allows no link inside another, so everything in a box that opens an
  address opens that one, and a note says so. What was in it keeps its own address in the project, and gets it back
  when the box opens nothing.

| Input | Type | What it is |
| --- | --- | --- |
| `page` | `EdnaPage` | The page, also as `[(page)]` |
| `setup` | `EdnaBuilderSetup` | What the builder offers. Everything a web page can have, when left out. Read once |
| `labels` | `Record<string, string>` | Words to show instead of the English ones |

`pageChange` is emitted when the person changes the page, and only then. `read()` gives the page at this moment.

### The page

An `EdnaPage` is `{ html, css, project }`. Show `html` with `css`, and keep all three: `project` is what opens the
page again exactly as it was. When something else changes the HTML or the CSS later, the project no longer belongs
to them, and the builder reads the HTML instead. HTML made elsewhere opens the same way, as well as it can be read.

The CSS only speaks of the ids in the HTML, and of the tables and the linked boxes under them, so a page can stand
inside another one.

The looks of a table are CSS variables on the element around it (`--edna-lines`, `--edna-line`, `--edna-cell`,
`--edna-head`, `--edna-head-text`, `--edna-stripe`, `--edna-column`). A table made elsewhere is taken with the looks
of its cells when they are all alike. One with pictures, other tables or classes in it is kept whole: it can be
moved and sized, and not written in.

### What it offers

```ts
import { pageSetup } from 'ednawiz/builder';

readonly setup = pageSetup({
  free: false, // only in line
  pictures: { upload: async (file) => (await this.pictures.store(file)).url },
  blocks: [
    ...pageSetup().blocks,
    {
      id: 'price',
      label: 'A price',
      group: 'ours',
      html: '<div style="padding: 20px; border: 1px solid #cbd5e1"><h3>£6</h3><p>One visit</p></div>',
    },
  ],
});
```

A block is HTML with its styles written on it. A `section` goes between the other sections, and things side by
side are a `div` with `display: grid` and a `div` for each column. `widths`, `text` (a profile, as above), `fonts`,
`colors` and `links` can be changed too. Give the builder its height with CSS, or with `--edna-builder-height`.

The name of a group of your own is a label: give `'page.group.ours'` in `labels`.

### Elements of your own

A block is HTML that is dropped once: after that it is ordinary things. An **element** stays one thing with settings
of its own, and your app draws it from them.

```ts
import { type EdnaElement, ednaHtml, pageSetup } from 'ednawiz/builder';

const price: EdnaElement = {
  id: 'price',
  label: 'Price',
  settings: [
    { name: 'title', label: 'What it is for', value: 'One visit' },
    { name: 'amount', label: 'Price', value: '£6' },
    { name: 'photo', label: 'Picture', control: 'picture' },
    { name: 'goesTo', label: 'The button opens', control: 'address', value: '#buy' },
    {
      name: 'size',
      label: 'Size',
      control: 'choice',
      value: 'usual',
      options: [
        { value: 'usual', label: 'Usual' },
        { value: 'large', label: 'Large' },
      ],
    },
  ],
  render: (set) => ednaHtml`
    <div class="our-price our-price--${set['size']}">
      ${set['photo'] && ednaHtml`<img src="${set['photo']}" alt="">`}
      <h3>${set['title']}</h3>
      <a href="${set['goesTo']}">${set['amount']}</a>
    </div>`,
  css: '.our-price { padding: 20px } .our-price--large { font-size: 24px }',
};

readonly setup = pageSetup({ elements: [price] });
```

- It stands in the list of blocks. On the page it is moved, sized, placed freely and hidden at a width like
  anything else, and its settings are the first ones in the panel. Pressing it twice goes to them.
- A setting is a line of words, or `control`: `'lines'`, `'choice'` (with `options`), `'color'`, `'switch'`
  (`'yes'` or nothing), `'picture'` (a file, an address, or one of your own pictures) or `'address'` (a link, checked
  as every link is).
- `render` is asked again when a setting changes and **when a page is opened**, so pages follow what the element is
  today. Write it with `ednaHtml`: what a person typed is written as text, and a piece made with `ednaHtml` itself,
  or a list of them, as HTML. Scripts and forms are taken out of what it gives back.
- `css` is in the page's CSS while the page has one of these, and nowhere else. Name your classes so that they are
  only yours.
- In the HTML it is `<div data-edna="price" data-title="One visit" …>` with what `render` drew in it, so the page
  shows without EdnaWiz, and the settings can be read from it. An element your app no longer has is kept as it was.

### Your own pictures

EdnaWiz keeps no pictures. Give it yours, and a button beside every picture opens them:

```ts
pictures: {
  library: async ({ search, next }) => {
    const found = await this.pictures.find(search, next); // your server
    return { pictures: found.items, next: found.more };   // { src, name?, alt?, thumbnail? }
  },
  upload: async (file) => (await this.pictures.store(file)).url,
},
```

`library` is asked when the window opens, again as the person types to find one, and with `next` when they ask for
more. With `upload`, a picture from the computer can be added there too. What a picture shows (`alt`) goes with it
when it is chosen. The same options work for the text editor: `images({ library, upload })`.

## Both editors

### Other languages

German, Spanish, French and Portuguese come with the package:

```ts
import { provideEdnaWiz } from 'ednawiz';
import { EDNA_PAGE_ES, EDNA_TEXT_ES } from 'ednawiz/labels';

bootstrapApplication(App, {
  providers: [provideEdnaWiz({ labels: { ...EDNA_TEXT_ES, ...EDNA_PAGE_ES } })],
});
```

For any other language, every label has a key: `textLabels(profile)` and `builderLabels(setup)` give the whole
list in English, and `missingLabels` says what a translation still lacks.

### Looks

Set any of these on the editor or on anything around it:

```css
edna-rich-text {
  --edna-accent: #0f766e;
  --edna-radius: 4px;
  --edna-page-min-height: 320px;
}
```

| Variable | What it changes |
| --- | --- |
| `--edna-surface`, `--edna-bar` | Behind the text, behind the toolbar |
| `--edna-text`, `--edna-muted` | Words, and less important words |
| `--edna-border`, `--edna-hover` | Lines, and a tool under the pointer |
| `--edna-accent`, `--edna-accent-soft`, `--edna-danger` | What is chosen, its background, what removes |
| `--edna-radius`, `--edna-shadow` | Corners, and the shadow of the panels |
| `--edna-font`, `--edna-font-size` | The words of the editor |
| `--edna-page-font-size`, `--edna-page-padding` | The text itself. The grip needs 26px at the left |
| `--edna-page-min-height`, `--edna-page-max-height` | The height of the text, which scrolls past the maximum |

Light or dark follows the `color-scheme` of your page. The look of the text has no weight of its own, so your
rules for `.edna-text h2` and the like simply win.

### The keyboard

The toolbar is one stop for the Tab key; the arrow keys, Home and End move inside it. Alt, Shift and the up or
down arrow move the block the cursor is in, or what is selected on a page.

In a text, Alt and F10 go to the toolbar. On a page, Enter writes in what is selected, Escape selects what holds
it, Delete removes it, Ctrl (or ⌘) with D copies it, and the list of layers reaches everything.

## Safety

EdnaWiz never runs scripts from what it opens: the text editor drops what the profile does not allow, and the
builder cleans pages and their projects with [DOMPurify](https://github.com/cure53/DOMPurify). An editor in a
browser is still not a safeguard: clean the HTML again on your server before you store it or show it to others.

## Support

EdnaWiz is made for our own use and offered as it is, with no promise of support. To report a security problem,
see [SECURITY.md](SECURITY.md).

## Working on it

```sh
npm install
npm start        # the demo, on http://localhost:4200
npm test
npm run check    # licenses, private words, tests and the build
```

## License

MIT, see [LICENSE](LICENSE). What EdnaWiz includes from others is in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
