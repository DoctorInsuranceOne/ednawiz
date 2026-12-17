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
| `lists()` | None | `bulletList`, `orderedList` | Lists with bullets and with numbers |
| `indent()` | None | `indent`, `outdent` | Moves paragraphs in from the left, and list items a level down |
| `quote()` | None | `quote` | A quote (`<blockquote>`) |
| `rule()` | None | `rule` | A line across the page (`<hr>`) |
| `codeBlock()` | None | `codeBlock` | A block of code: every space is kept and nothing in it is formatted |

## Links: `links(options)`

| Option | Type | Default |
| --- | --- | --- |
| `accepts` | `(href: string) => boolean` | `http`, `https`, `mailto` and `tel` |
| `newTab` | `boolean` | `false`. When true, links are written with `target="_blank" rel="noopener noreferrer"` |

- An address that is not accepted is never written, and is taken off text that is pasted or opened: its words stay.
- `javascript:` and the like are refused whatever `accepts` says.
- What is typed without a kind gets one: `example.com` becomes `https://example.com`, and `ana@example.com` becomes
  `mailto:ana@example.com`.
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
| `upload` | `(file: File) => Promise<string>` | None: the picture is written inside the HTML, as a `data:` address |
| `library` | `(query) => Promise<{ pictures, next? }>` | None: no button for your own pictures |
| `maxBytes` | `number` | 2 MB |
| `types` | `string[]` | PNG, JPEG, GIF, WebP and AVIF |
| `accepts` | `(src: string) => boolean` | `http`, `https`, `data:image/` and relative addresses |
| `widths` | A list of `{ value, label }` | Its own width, 25%, 50%, 75% and 100% |

A picture is chosen from the computer, dropped on the text, pasted, typed as an address, or taken from your own
pictures. It is resized by its corners and dragged anywhere in the text, also to a side, where the text runs
around it. The tools beside a selected picture set its width, where it stands, what it shows (`alt`), its link,
and replace it.

All of the options but `widths` are explained in [Pictures](pictures.md). Without `upload`, a picture makes the
HTML as heavy as the file: give `upload` wherever the HTML is stored.

Tools: `image` (fields `image.file`, `image.src`, button `image.library`), and beside a picture `imageWidth`,
`imageAlt`, `imageLink`, `imageReplace` and the places it can stand in.

## Tables: `tables(options)`

| Option | Type | Default |
| --- | --- | --- |
| `looks` | `{ table?, cell?, header? }`, each as in a `style` attribute | See below |
| `colors` | A list of `#rrggbb` | Ten light colours for the background of cells |
| `className` | `string` | None. A class written on every table |

```ts
// The default looks. They are written on every table, so it looks the same anywhere.
tables({
  looks: {
    table: 'border-collapse: collapse; table-layout: fixed',
    cell: 'padding: 6px 10px; border: 1px solid #d1d5db; vertical-align: top',
    header: 'background-color: #f8f9fb; text-align: left', // on top of `cell`
  },
});

// When the pages that show the HTML have rules of their own for tables:
tables({ looks: {}, className: 'our-table' });
```

The tool `table` opens a grid to choose rows and columns from. The tools for the table the cursor is in stand
beside it: rows, columns, joining and splitting cells, the colour of cells (`cellColor`), deleting it
(`tableDelete`). Tab goes to the next cell. A table cannot hold another table.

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
| `'form'` | A button that opens a small form | `fields`, `values(editor)`, `submit(editor, values)` gives a sentence or `null`, `remove?`, `active?`, `file?`, `library?` |
| `'list'` | A list of things to put in, with a box to find one | `items(editor)`, `pick(editor, id)` |
| `'grid'` | A grid to choose rows and columns from | `rows`, `columns`, `pick(editor, rows, columns)` |
| `'menu'` | A button that opens other tools | The buttons and selects whose `menu` is this tool's `id` |

- **`beside`** answers with an element of the text, or `null`. While it answers with one, the tool is drawn beside
  that element and not on the toolbar. That is how pictures and tables have their tools.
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
