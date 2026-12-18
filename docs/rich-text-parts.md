# The parts of the text editor

Everything `<edna-rich-text>` can do is a **part**: a function that gives an `EdnaTextPart`. A **profile** is a
list of parts. All of them are imported from `ednawiz/rich-text`.

```ts
import { type EdnaTextProfile, headings, links, lists, textStyle } from 'ednawiz/rich-text';

export const NOTE: EdnaTextProfile = { parts: [headings([2, 3]), textStyle(), lists(), links()] };
```

The **tool ids** below are also the label keys, for translation. See [Labels](labels.md).

## Text

| Part | Options | Tools | What it adds |
| --- | --- | --- | --- |
| `headings(levels)` | Levels, `[1, 2, 3]` by default | `block` | Headings, chosen from a list with the plain paragraph |
| `fonts(options)` | A list of `{ value, label }` | `font` | Fonts, as a `font-family` style. An empty `value` is the page's own font |
| `textSize(options)` | A list of `{ value, label }` | `textSize` | Sizes, as a `font-size` style. An empty `value` takes the size away |
| `textStyle()` | None | `bold`, `italic`, `underline`, `strike`, and under `moreStyles`: `superscript`, `subscript`, `code` | The usual formats |
| `textColor(colors)` | A list of `#rrggbb` | `textColor` | The colour of the words. Any other colour is one press further |
| `highlight(colors)` | A list of `#rrggbb` | `highlight` | A colour behind the words |
| `clearStyles()` | None | `clear` | Takes sizes, colours, formats and alignment off. Links and headings stay |

By default `fonts()` offers Arial, Verdana, Tahoma, Georgia, Times New Roman and Courier New, which nearly every
device has, and `textSize()` offers 12, 14, 18, 20, 24, 32, 40 and 56 pixels. Bring your own lists:

```ts
fonts([
  { value: '', label: 'Usual font' },
  { value: 'Inter, sans-serif', label: 'Inter' }, // your page has to load it
]);
textSize([
  { value: '', label: 'Usual size' },
  { value: '1.25em', label: 'Large' },
]);
```

## Paragraphs

| Part | Options | Tools | What it adds |
| --- | --- | --- | --- |
| `alignment()` | None | `alignLeft`, `alignCenter`, `alignRight`, `alignJustify` | Where the lines stand, on paragraphs and headings |
| `lineSpacing(options)` | A list of `{ value, label }` | `lineSpacing` | The room between lines, as a `line-height` style. By default the page's own, 1, 1.5 and 2 |
| `lists()` | None | `bulletList`, `orderedList` | Lists with bullets and with numbers. With `headings()` in the profile, a list item may start with a heading |
| `indent()` | None | `indent`, `outdent` | Moves paragraphs in from the left, and list items a level down |
| `quote()` | None | `quote` | A quote (`<blockquote>`) |
| `rule()` | None | `rule` | A line across the page (`<hr>`) |
| `codeBlock()` | None | `codeBlock` | A block of code: every space is kept and nothing in it is formatted |

## Links: `links(options)`

| Option | Type | Default |
| --- | --- | --- |
| `accepts` | `(href: string) => boolean` | `http`, `https`, `mailto` and `tel` |
| `sitePaths` | `boolean` | `false`. When true, addresses within the site are accepted too: `/about`, `#prices`, `../news`, `?page=2` |
| `newTab` | `boolean` | `false`. When true, links are written with `target="_blank" rel="noopener noreferrer"` |

- An address that is not accepted is never written, and is taken off text that is pasted or opened: its words stay.
- `javascript:` and the like are refused whatever `accepts` says.
- What is typed without a kind gets one: `example.com` becomes `https://example.com`, and `ana@example.com` becomes
  `mailto:ana@example.com`. What starts like a place within the site (`/`, `#`, `?`, `./`, `../`) is left as it
  was typed.
- **Addresses within the site are off by default.** A link to `/about` leads nowhere when the same text is shown
  somewhere else, such as in an email. For texts that are only shown on your own site, such as a blog entry, give
  `links({ sitePaths: true })`. An address that starts with `//` names another site, and is not one of them.
- `accepts` decides alone when it is given: `sitePaths` then says nothing.
- **A link on a picture follows the same rule** as a link in the text: what `links()` of the same profile accepts.
- Tool `link`, with the field `link.href`. Sentences: `link.empty`, `link.refused`.

## Pictures: `images(options)`

```ts
images({
  maxBytes: 8_000_000,
  upload: async (file) => (await this.pictures.store(file)).url,
  library: async ({ search, next }) => this.pictures.find(search, next),
});
```

| Option | Type | Default |
| --- | --- | --- |
| `upload` | `(file: File) => Promise<string \| EdnaPicture>` | None: the picture is written inside the HTML, as a `data:` address |
| `library` | `(query) => Promise<{ pictures, next? }>` | None: no button for your own pictures |
| `maxBytes` | `number` | 2 MB |
| `types` | `string[]` | PNG, JPEG, GIF, WebP and AVIF |
| `accepts` | `(src: string) => boolean` | `http`, `https`, `data:image/` and relative addresses |
| `widths` | A list of `{ value, label }` | Its own width, 25%, 50%, 75% and 100% |
| `captionLook` | `string`, as in a `style` attribute | Small, grey and centred, 6 pixels under the picture |

A picture is chosen from the computer, dropped on the text, pasted, typed as an address, or taken from your own
pictures. It is resized by its corners and dragged anywhere in the text, also to a side, where the text runs
around it. The tools beside a selected picture set its width, where it stands, what it shows (`alt`), its
caption, its link, and replace it.

All of the options but `widths` and `captionLook` are explained in [Pictures](pictures.md). Without `upload`, a
picture makes the HTML as heavy as the file: give `upload` wherever the HTML is stored.

Tools: `image` (fields `image.file`, `image.src`, button `image.library`), and beside a picture `imageWidth`,
`imageAlt`, `imageCaption`, `imageLink`, `imageReplace` and the places it can stand in. Sentences: `image.empty`,
`image.captionHere` (what an empty caption says).

### Captions

`imageCaption` gives the selected picture a caption and puts the cursor in it; pressed again, it takes the
caption away. A caption is one line of text like any other: it can have bold words and links, and whatever
else the profile allows inside a line.

- Enter in a caption goes on in a new paragraph under the picture.
- Backspace in an empty caption takes the caption away.
- A caption stays a caption: it cannot be made a heading, a list or a quote.
- A caption with nothing in it is not written.
- A picture with a caption is written as a `<figure>`. Its width and its place are then on the `<figure>`, so the
  caption is as wide as the picture and goes to the side with it.
- A `<figure>` from somewhere else is read the same way. Paragraphs in its `<figcaption>` become one line.

```ts
images({ captionLook: 'margin-top: 4px; font-size: 0.8em; font-style: italic; text-align: left' });
```

### The same picture in other formats

A picture can come with other files of itself: a lighter format for the browsers that know it, or a size that
fits the screen. It is then written as a `<picture>` with a `<source>` for each, and the plain file as its
`<img>`. See [Pictures](pictures.md#the-same-picture-in-other-formats) for how your app gives them.

- A `<picture>` in a text that is opened is kept, with the `srcset`, `type`, `media` and `sizes` of each source.
- Every address in a `srcset` has to be accepted by `accepts`, or that source is dropped.
- When another picture takes its place, its other files go, unless the new one brings its own.
- In the editor the plain file is shown.

### What a picture is written as

| The picture has | It is written as |
| --- | --- |
| Nothing else | `<img>` |
| A link | `<a href><img></a>` |
| Other formats | `<picture><source>…<img></picture>` |
| A caption | `<figure>…<figcaption>…</figcaption></figure>`, with any of the above inside |

## Tables: `tables(options)`

| Option | Type | Default |
| --- | --- | --- |
| `looks` | `{ table?, cell?, header?, layoutCell? }`, each as in a `style` attribute | See below |
| `colors` | A list of `#rrggbb` | Ten light colours for the background of cells |
| `className` | `string` | None. A class written on every table |

```ts
// The default looks. They are written on every table, so it looks the same anywhere.
tables({
  looks: {
    table: 'border-collapse: collapse; table-layout: fixed',
    cell: 'padding: 6px 10px; border: 1px solid #d1d5db; vertical-align: top',
    header: 'background-color: #f8f9fb; text-align: left', // on top of `cell`
    layoutCell: 'padding: 6px 10px; vertical-align: top',   // a cell of a table that only lays things out
  },
});

// When the pages that show the HTML have rules of their own for tables:
tables({ looks: {}, className: 'our-table' });
```

The tool `table` opens a grid to choose rows and columns from. The tools for the table the cursor is in stand
beside it: rows, columns, joining and splitting cells, the colour of cells (`cellColor`), making it a table that
only lays things out (`tableLayout`), deleting it (`tableDelete`). Tab goes to the next cell.

- **A table can stand in a cell of another table.** The tools then belong to the table the cursor is in: the
  inner one while the cursor is in it, the outer one from any of its other cells.
- **A table that only lays things out** has no lines and no header cells, and is written with
  `role="presentation"`, so a screen reader does not announce it as a table of figures. In the editor its cells
  are shown with faint lines, which are not in the HTML. `tableLayout` turns it on and off; turning it on makes
  the header cells plain ones. A table with `role="presentation"` or `role="none"` in a text that is opened is
  read as one.
- For side-by-side text on a web page, [columns](#columns-columnsoptions) are the better tool: they go under
  each other on a phone, which a table does not.

## Columns: `columns(options)`

Blocks of text and pictures side by side. Each column is written in like the page itself, and holds anything the
page holds. On a page too narrow for all of them, as on a phone, the columns go under each other by themselves:
no stylesheet and no media query is needed, because it is written on the columns.

| Option | Type | Default |
| --- | --- | --- |
| `most` | `number` | `4`. The most columns side by side |
| `gap` | `string`, as in CSS | `'24px'`. The room between two columns |
| `narrowest` | `string`, as in CSS | `'220px'`. Narrower than this, the columns go under each other |

- The menu `sideBySide` puts in two, three or four (`sideBySide2`, `sideBySide3`, `sideBySide4`).
- Beside the columns the cursor is in: `sideAdd` (one more, after this one), `sideWidths` (all the same, the
  first one wider, the last one wider), `sideUndo` (everything under each other again, with nothing lost) and
  `sideRemove` (deletes this column and what is in it; with one column left, there are no columns any more).
- The blocks inside a column are moved by their grip like any other, also from one column to another.
- Columns are not put inside columns.
- Columns start under a picture that has text around it.

They are written as a `<div data-columns>` with a `<div>` for each column:

```html
<div data-columns="" style="display: flex; flex-wrap: wrap; gap: 24px; clear: both;">
  <div style="flex: 1 1 0%; min-width: min(220px, 100%);"><p>…</p></div>
  <div style="flex: 2 1 0%; min-width: min(220px, 100%);"><p>…</p></div> <!-- the wider one -->
</div>
```

The `data-columns` attribute is how they are found when the text is opened again: a cleaner on your server has
to keep it. Columns are for web pages. Most mail programs do not lay them out: for an email, use a table that
only lays things out.

## Moving blocks: `arrange()`

A grip shows at the left of the block under the pointer: drag it to move the block, press it to pick the block.
Alt, Shift and the up or down arrow move the block the cursor is in. Beside a picked block stand `moveUp`,
`moveDown`, `duplicate` and `delete`.

The grip needs 26 pixels at the left of the text: see `--edna-page-padding` in [Looks](looks.md).

## A new page: `pageBreak(options)`

Not in `fullTextProfile()`. For HTML that is printed or made into a PDF.

| Option | Type | Default |
| --- | --- | --- |
| `tag` | `string` | `'div'` |
| `attributes` | `Record<string, string>` | `{ style: 'break-before: page' }` |
| `reads` | A CSS selector | None. What else to read as a new page, for HTML made elsewhere |

```ts
// For a PDF maker that wants <div class="page-break"></div>:
pageBreak({ attributes: { class: 'page-break' }, reads: '.page-break, .new-page' });
```

Whatever the options, an empty element with `break-before` or `break-after` of `page` in its style is read as one.
Tool `pageBreak`. In the editor it is drawn as a line that says "A new page starts here" (`pageBreakHere`); in the
HTML it has no words.

## Variables: `variables(options)`

Not in `fullTextProfile()`. Names the app fills in later.

| Option | Type | Default |
| --- | --- | --- |
| `list` | `EdnaVariable[]`, or a function that gives them (a signal is one) | Required |
| `open`, `close` | `string` | `'{{'` and `'}}'` |

```ts
interface EdnaVariable {
  name: string;    // what is written in the HTML: letters, digits, '_', '-' and '.'
  label: string;   // what the person sees instead
  block?: boolean; // it stands for a whole block, and goes in a paragraph of its own
}
```

```ts
readonly people = signal<EdnaVariable[]>([]);
readonly profile: EdnaTextProfile = {
  parts: [textStyle(), variables({ list: this.people, open: '%', close: '%' })],
};
```

- **In the HTML a variable is nothing but its text**: `{{first_name}}`, or `%first_name%` with the marks above.
  There is no element of EdnaWiz around it. Your app replaces it by any means it likes.
- In the editor it is one piece with its label, which cannot be half deleted. It takes the formats of the words
  around it.
- It becomes that piece wherever it comes from: chosen from the list (tool `variable`), typed, or pasted.
- One whose name is not in the list is drawn marked, with "Unknown variable" (`variableUnknown`), so a typing
  mistake shows. It is still written as it was typed.
- The list may come later or change: give a function or a signal. While the list is empty there is no tool, and
  what is written between the marks stays ordinary text.
- In code (the `code` format and `codeBlock()`) nothing becomes a variable.

## The HTML by hand: `sourceCode()`

Not in `fullTextProfile()`. A tool (`source`) that shows the HTML and lets a person write it. What no part covers
is dropped here too, so it is no way around the profile.

## Videos: `videos(options)`

Not in `fullTextProfile()`. A video of YouTube or Vimeo by its address, or a video file.

| Option | Type | Default |
| --- | --- | --- |
| `sites` | `EdnaVideoSite[]` | YouTube and Vimeo. An empty list for none |
| `accepts` | `(src: string) => boolean` | For video files: http, https and addresses within the site |
| `upload` | `(file: File) => Promise<string>` | None. Without it a file cannot be chosen, only an address typed: a video is too large to be written inside the HTML |
| `maxBytes` | `number` | 100 MB |
| `types` | `string[]` | `['video/mp4', 'video/webm']` |
| `widths` | `EdnaOption[]` | Full width, three quarters, half, a quarter |

- A person pastes the address the browser shows: `https://www.youtube.com/watch?v=…`, `https://youtu.be/…`,
  `https://vimeo.com/…`. It is written as the address of the site's own player:
  `https://www.youtube-nocookie.com/embed/ID` (with `?start=90` when the address had a time) and
  `https://player.vimeo.com/video/ID`.
- **In the editor a video is a still box with a play button.** Nothing is loaded from the other site until
  somebody presses it.
- Tools: `video` (a form: a file, or an address). Beside a video: `videoWidth`, `videoLeft`, `videoCenter`,
  `videoRight` and `videoTitle` (what it shows, for people who cannot see it).

What it is written as:

```html
<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A walk in the garden" loading="lazy"
  allowfullscreen="" allow="fullscreen; picture-in-picture; encrypted-media"
  referrerpolicy="strict-origin-when-cross-origin"
  style="display: block; width: 100%; max-width: 100%; aspect-ratio: 16 / 9; border: 0px;"></iframe>

<video src="/media/walk.mp4" controls="" preload="metadata"
  style="display: block; width: 100%; max-width: 100%; height: auto;"></video>
```

A site of your own:

```ts
import { type EdnaVideoSite, videos } from 'ednawiz/rich-text';

const ourPlayer: EdnaVideoSite = {
  name: 'Our films',
  // From any address of the film, the address of its player. Null when it is not one of ours.
  frame: (address) => {
    const id = address.hostname === 'films.example.com' && /^\/(?:watch|embed)\/(\w+)/.exec(address.pathname)?.[1];
    return id ? `https://films.example.com/embed/${id}` : null;
  },
};

videos({ sites: [ourPlayer], upload: (file) => media.store(file) });
```

**Where the HTML is shown**, a frame needs two things from you: the cleaner on your server has to let `<iframe>`
through for these addresses and no others, and a Content-Security-Policy has to name the sites in `frame-src`.
See [Safety](safety.md#videos).

## Find and replace: `findReplace()`

In `fullTextProfile()`. One tool, `findReplace`: a form with what to find (`findReplace.find`) and what to put in
its place (`findReplace.with`), and four buttons: next (`findReplace.apply`), previous, replace, replace all.

- Every place found is marked in the text while the form is open, and the one it stands on is marked more.
- Capitals count only when what is looked for has one: `garden` finds `Garden`, `Garden` does not find `garden`.
- It finds words within one paragraph, heading, cell or list item, whatever their formats: a word that is half in
  bold is still found.
- Replace all is one step of Undo.

## Spelling: `spelling(options)`

Not in `fullTextProfile()`. It underlines the words no word list knows, and offers the ones that may have been
meant. **EdnaWiz brings no word lists**: they have licenses of their own, and your app knows which languages its
people write. Without this part the browser's own checker works in the text, as in any text box.

| Option | Type | What it is |
| --- | --- | --- |
| `dictionaries` | `EdnaDictionary[]` | Required. A word is right when any of them has it |
| `known` | `string[]` | Words the person said are right before, such as names |
| `learned` | `(word: string) => void` | Told when the person says a word is right, to keep it |
| `most` | `number` | The most words offered in the place of one. 6 |

```ts
import { ednaWordList, spelling } from 'ednawiz/rich-text';

// A plain list of words, one on each line or with spaces between them, that your app keeps with its files.
const words = await (await fetch('/words/en.txt')).text();

export const PROFILE = withParts(
  fullTextProfile(),
  spelling({
    dictionaries: [ednaWordList(words)],
    known: person.ownWords,
    learned: (word) => people.addWord(person.id, word),
  }),
);
```

- `ednaWordList(words)` makes a dictionary of a list: `garden` in the list makes `Garden` and `GARDEN` right too.
  It offers the words of the list that are one or two slips away (a letter lost, two swapped, one wrong).
- **A dictionary of your own** is an object with `has(word)` and, to offer words, `suggest(word)`. That is how a
  Hunspell dictionary, or a service of yours, is put behind it.
- Not checked: code, an address written out, anything with a digit in it, and the word being typed.
- The browser's own checker is turned off in the text while this part is there, so words are not marked twice.
- Tools: `spelling` (on and off). Beside a marked word: `spellingFix` (the words to choose from) and
  `spellingLearn` (this word is right).
- The marks are drawn by the editor and are never in the HTML.

## Tracked changes: `changes(options)`

Not in `fullTextProfile()`. While it keeps track, what a person types is marked as added and what they delete
stays in the text, marked as taken out, until somebody accepts or takes back each change.

| Option | Type | Default |
| --- | --- | --- |
| `tracking` | `boolean` | `true`: it keeps track from the start |
| `author` | `() => string` | None. The name written on each change |

```html
<p>We open at <del data-by="Ana" datetime="2026-05-03T09:12:44.000Z">nine</del><ins data-by="Ana"
  datetime="2026-05-03T09:12:44.000Z">ten</ins> on Sundays.</p>
```

- Tools: the menu `changes` with `changesTrack` (on and off), `changesAccept` and `changesReject` (every change).
  Beside a change: `changeAccept` and `changeReject`.
- **The HTML holds the changes**, so store it as it is while the text is being reviewed, and show readers the
  text with every change accepted:

  ```ts
  import { acceptChanges, rejectChanges } from 'ednawiz/rich-text';

  const toPublish = acceptChanges(entry.html); // every <ins> kept as words, every <del> gone
  const asBefore = rejectChanges(entry.html);  // the other way round
  ```

- **What is tracked is words**: typed, deleted, pasted and replaced, within one paragraph, heading, cell or list
  item. A change of format (bold, a colour, a heading made of a paragraph) and a change of what the text is made
  of (a new paragraph, a row added to a table, a picture moved) are not tracked: they simply happen.
- How `<ins>` and `<del>` look where the HTML is shown is the page's to say. In the editor they are green and
  underlined, and red and struck through.

## Comments: `comments(options)`

Not in `fullTextProfile()`. A person selects words and writes a comment about them. **The HTML only marks the
words**, with the id of each comment about them. What a comment says, who wrote it and when are your app's to
keep, and to give back.

| Option | What it is |
| --- | --- |
| `list()` | Required. The comments your app keeps for this text: `{ id, text, from? }`. Asked each time they are shown, so it can read a signal |
| `added(comment)` | Required. Told a new comment, to keep it: `{ id, text, about, answers? }`. `about` is the words it is on; `answers` is the id of the comment it answers |
| `resolved(ids)` | Told that comments were dealt with: their marks are off the words |

```ts
import { comments } from 'ednawiz/rich-text';

comments({
  list: () => this.kept().map(({ id, text, by, at }) => ({ id, text, from: `${by}, ${at}` })),
  added: (comment) => this.api.keep(this.entryId, { ...comment, by: this.me.name }),
  resolved: (ids) => this.api.resolve(this.entryId, ids),
});
```

```html
<p>We open at <span data-comment="k3f9x2">ten on Sundays</span>.</p>
```

- Tools: `comment` (a form, for the selected words). Beside commented words: `commentsHere` (what is said),
  `commentAnswer` and `commentDone` (dealt with: the mark comes off, with every answer).
- A comment your app no longer keeps is shown as "A comment that is no longer kept" (`comment.gone`).
- For readers, take the marks off: `withoutComments(html)`.
- The marks go with the words: words that are moved, or copied to another text, keep their mark.

## Several people at once: `together(options)`

Not in `fullTextProfile()`. Several people write in the same text at the same time, and each sees the others'
changes and cursors. **EdnaWiz brings the editor's half. Your app brings a server** that keeps the changes in the
order it took them and hands them on: over a WebSocket, server-sent events, or anything else.

It gives a part with three methods more, so make one for each editor that is open and keep it:

```ts
import { type EdnaTogether, fullTextProfile, together, withParts } from 'ednawiz/rich-text';

export class EntryEditor {
  private readonly socket = inject(EntrySocket);
  /** `version` is the number of changes the server had when it gave this HTML. */
  private readonly shared: EdnaTogether = together({
    version: this.opened.version,
    send: ({ version, steps, id }) => this.socket.send({ kind: 'changes', version, steps, id }),
    moved: ({ from, to }) => this.socket.send({ kind: 'cursor', from, to }),
  });
  protected readonly profile = withParts(fullTextProfile(), this.shared);

  constructor() {
    this.socket.changes.subscribe(({ steps, ids }) => this.shared.receive(steps, ids));
    this.socket.cursors.subscribe((people) => this.shared.others(people));
  }
}
```

What the server has to do, and it is all it has to do:

1. Keep, for each text, the list of every change it took, in order. The number of changes is the **version**.
2. When an editor sends `{ version, steps, id }`: if `version` is not the server's version, **take none of them**
   and answer nothing. Otherwise add each of `steps` to the list (with `id` beside it), and send those steps and
   their ids to **every** editor that has the text open, the sender too.
3. When an editor opens the text, give it the HTML and the version that HTML is at. Give an editor that was away
   every change after its version (`shared.version()`).

- The server does not have to understand a change: it is plain data, kept and handed on as JSON.
- An editor whose changes were not taken gets the others' first, puts its own on top of them, and sends again by
  itself. Nothing is asked of the person.
- `others(people)` draws the others' cursors and what they selected: `{ id, name, color?, from, to? }` for each,
  every one of them each time.
- Undo takes back what this person did, never what somebody else did.
- To store the text, take `valueChange` from one editor, or let the server make the HTML from the changes with
  an editor of its own (`ednawiz/testing` runs one without a browser).
- **Limits.** It needs that server: there is nothing here for two browsers that reach each other directly, and
  nothing that works while a person is offline for long. It is for the text editor: a page of the builder is
  one person's at a time.

## A part of your own

A part brings [Tiptap extensions](https://tiptap.dev/docs/editor/extensions/custom-extensions), tools, or both.

```ts
import { type EdnaTextPart, Node } from 'ednawiz/rich-text';

/** A note, written as <aside>. */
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

**Import `Node`, `Mark`, `Extension`, `mergeAttributes` and the type `Editor` from `ednawiz/rich-text`**, not from
`@tiptap/core`. Two copies of Tiptap in one app do not understand each other.

### `EdnaTextPart`

| Field | What it is |
| --- | --- |
| `name` | Unique within a profile |
| `extensions` | Tiptap extensions: what the text may hold |
| `tools` | The tools for it |
| `labels` | Other words the part shows, in English, by label key. Read them with `ednaSay(editor, key)` |
| `connect(editor)` | Runs when the editor starts, and again whenever a signal it reads changes |
| `read(change, editor)` | A last touch on a text that was just opened. It must not change the HTML the text gives back |
| `write(html)` | A last touch on the HTML before it is given back. `html` is a copy of the elements: change it freely |

### Tools

Every tool has `kind`, `id` (unique in the profile, and its label key), `label` (in English), `group` (tools of
the same group stand together), and may have `icon`, `text` (a short text on the button), `visible(editor)`,
`enabled(editor)` and `beside(editor)`.

| `kind` | It is | Its own fields |
| --- | --- | --- |
| `'button'` | A button that does one thing | `run(editor)`, `active?(editor)`, `menu?`, `keepOpen?`, `danger?` |
| `'select'` | A list with one value chosen | `options`, `value(editor)`, `pick(editor, value)`, `menu?` |
| `'color'` | A choice of colours | `colors`, `value(editor)`, `pick(editor, color \| null)` |
| `'file'` | Asks for a file from the computer | `accept`, `pick(editor, file)` gives a sentence to show, or `null` |
| `'form'` | A button that opens a small form | `fields`, `values(editor)`, `submit(editor, values)` gives a sentence or `null`, `remove?`, `active?`, `file?`, `library?`, `actions?`, `applyLabel?`, `keepOpen?`, `typing?` |
| `'list'` | A list of things to put in, with a box to find one | `items(editor)`, `pick(editor, id)` |
| `'grid'` | A grid to choose rows and columns from | `rows`, `columns`, `pick(editor, rows, columns)` |
| `'menu'` | A button that opens other tools | The buttons and selects whose `menu` is this tool's `id` |

- **`beside`** answers with an element of the text, or `null`. While it answers with one, the tool is drawn beside
  that element and not on the toolbar. That is how pictures and tables have their tools.
- **A form with more than one button** has `actions`: each is `{ id, label, run(editor, values) }`, drawn as a
  button beside the form's own, and the form stays open after it. What `run` answers is shown under the fields.
  `applyLabel` names the form's own button, `keepOpen` keeps the form open after it too, and
  `typing(editor, values)` is told what is in the fields as it is typed (and `null` when the form closes). Find
  and replace is made this way. The label key of an action is the tool's id, a dot and its own id.
- **`icon`** is one of `EDNA_ICONS` (from `ednawiz`), or shapes of your own on a 24 by 24 grid:
  `[['path', { d: 'M4 12h16' }]]`.
- **A sentence for the person**: `submit` and `pick` answer with it. For something that goes wrong later, call
  `ednaProblem(editor, sentence)`, which shows it under the toolbar.

```ts
import { EDNA_ICONS } from 'ednawiz';
import { type EdnaTextPart, ednaSay } from 'ednawiz/rich-text';

export const today: EdnaTextPart = {
  name: 'today',
  labels: { 'today.done': 'The date was put in.' },
  tools: [
    {
      kind: 'button',
      id: 'today',
      label: 'Today',
      group: 'insert',
      icon: EDNA_ICONS.variable,
      run: (editor) => {
        editor.chain().focus().insertContent(new Date().toLocaleDateString()).run();
        console.info(ednaSay(editor, 'today.done'));
      },
    },
  ],
};
```
