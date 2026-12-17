# What the builder offers: `EdnaBuilderSetup`

A setup says what one use of `<edna-builder>` offers: the blocks, your own elements, the widths, what the texts
may hold, the fonts, the colours, how pictures are taken, and which addresses a link may have.

```ts
import { pageSetup } from 'ednawiz/builder';

export const SETUP = pageSetup({
  free: false, // only in line
  pictures: { upload: async (file) => (await pictures.store(file)).url },
});
```

`pageSetup(change)` gives everything a web page can have, with what you give in `change` in place of the usual.
**The setup is read once, when the builder starts.** Make it a constant.

## Every field

| Field | Type | Usual value |
| --- | --- | --- |
| `blocks` | `EdnaBlock[]` | The fourteen blocks listed below |
| `elements` | `EdnaElement[]` | None. See [Elements of your own](#elements-of-your-own) |
| `widths` | `EdnaWidth[]` | Desktop, tablet and phone. See [Widths](#widths) |
| `text` | `EdnaTextProfile` | Headings, fonts, sizes, formats, colours, alignment, spacing, lists, indent, links, quote |
| `free` | `boolean` | `true`: things may be placed anywhere in their section |
| `pictures` | `EdnaPictureOptions` | `{}`. See [Pictures](pictures.md) |
| `fonts` | A list of `{ value, label }` | The page's own font, Plain (`system-ui`), Arial, Verdana, Tahoma, Georgia, Times New Roman, Courier New |
| `colors` | A list of `#rrggbb` | Fifteen colours. Any other colour is one press further |
| `links` | `(href: string) => boolean` | `http`, `https`, `mailto`, `tel`, and addresses that start with `#`, `/` or `.` |

Notes:

- `pageSetup` puts your `change` over the usual values field by field. A `blocks` you give **replaces** the list:
  spread the usual ones when you only add (`[...pageSetup().blocks, mine]`).
- `fonts` is used for the font setting **and** for the fonts of the usual `text`. When you give a `text` of your
  own, give it the same fonts: `fonts(MY_FONTS)`.
- `text` is the profile for writing on the page. A heading and the words of a button are a single line: only
  fonts, sizes, formats, colours, links (not in a button) and variables apply there. `variables()` works in it.
  Pictures and tables are things of the page, not parts of a text: leave `images()` and `tables()` out of it.
- The page is drawn in a frame of its own, which does not load your app's web fonts. Offer fonts that the reader's
  device has, or that the page's own CSS loads.
- An address typed without a kind gets `https://`, and an email address gets `mailto:`. One that starts with `#`,
  `/` or `.` is kept as typed.

## Blocks

A block is a piece of HTML with a name. Dropped on the page it becomes ordinary things, each with its own
settings.

```ts
interface EdnaBlock {
  id: string;
  label: string;         // in English. Its label key is 'page.block.' and the id
  group: string;         // blocks of a group stand together. Its label key is 'page.group.' and the group
  icon?: EdnaIconShapes; // one of EDNA_ICONS, or your own shapes
  html: string;          // with its styles written on it
  width?: number;        // how wide it is when dropped at a free place, in pixels
}
```

The usual blocks:

| Group | Ids |
| --- | --- |
| `layout` (To lay things out) | `section`, `columns2`, `columns3`, `box` |
| `basic` (Things) | `heading`, `text`, `button`, `picture`, `table`, `rule`, `space` |
| `ready` (Ready-made) | `opening`, `cards`, `closing` |

```ts
import { type EdnaBlock, pageSetup } from 'ednawiz/builder';

const stack = 'display:flex;flex-direction:column;gap:16px';

const QUOTE: EdnaBlock = {
  id: 'customerQuote',
  label: 'What a customer said',
  group: 'ours',
  width: 360,
  html: `<div style="${stack};padding:24px;border-left:4px solid #1d4ed8;background-color:#f1f5f9">
    <div style="font-size:20px"><p>“Say it in their words.”</p></div>
    <p style="margin:0;font-weight:600">Their name</p>
  </div>`,
};

export const SETUP = pageSetup({
  blocks: [...pageSetup().blocks.filter(({ group }) => group !== 'ready'), QUOTE],
});
```

Give the name of a group of your own as a label, `'page.group.ours': 'Ours'`, or its id is shown.

### How a block's HTML is read

Write the styles on the elements (`style="…"`). Then:

| In the HTML | Becomes |
| --- | --- |
| `<section>`, `<header>`, `<footer>`, `<main>`, `<article>`, `<nav>`, `<aside>` at the top | A section, which goes between the other sections. A single `<div>` in it is its inside |
| A `<div>` with `display: grid` and more than one child | Columns: one column for each child |
| A `<div>` with nothing in it but paragraphs, headings and lists | One text |
| An `<h1>` to `<h6>` or a `<p>` by itself, with only words in it | A heading |
| A `<ul>`, `<ol>`, `<blockquote>` or `<pre>` by itself | One text |
| An `<a>` with only words in it | A button |
| An `<img>`, also inside an `<a>` with nothing else in it | A picture, with its link |
| An `<hr>` | A line |
| An empty `<div>` with a `height` and no other style | A space |
| A `<table>`, also alone in a `<div>` | A table. One with pictures, other tables or classes in it is kept whole |
| A `<div data-edna="…">` | An element of your own |
| Any other `<div>`, `<figure>` or `<a>` | A box, with what is in it read the same way |
| Anything else (`<video>`, `<svg>` …) | HTML, kept as it is |

A block with no section in it goes where it is dropped. Things side by side should be a `display: grid` with
`grid-template-columns` of `minmax(0, 1fr)` for each column, and each column a `<div>` with
`display:flex;flex-direction:column;gap:16px`, which is how the usual blocks are written: the builder then
stacks them on the phone.

## Elements of your own

A block is HTML that is dropped once. An **element** stays one thing: your app says what its settings are, and
draws it from them.

```ts
import { type EdnaElement, ednaHtml, pageSetup } from 'ednawiz/builder';

const PRICE: EdnaElement = {
  id: 'price',
  label: 'Price',
  group: 'ours',
  width: 280,
  settings: [
    { name: 'title', label: 'What it is for', value: 'One visit' },
    { name: 'amount', label: 'Price', value: '£6' },
    { name: 'about', label: 'More about it', control: 'lines' },
    { name: 'photo', label: 'Picture', control: 'picture' },
    { name: 'goesTo', label: 'The button opens', control: 'address', value: '#buy' },
    { name: 'colour', label: 'Colour', control: 'color', value: '#1d4ed8' },
    { name: 'large', label: 'Large', control: 'switch' },
    {
      name: 'edge',
      label: 'Edge',
      control: 'choice',
      value: 'solid',
      options: [
        { value: 'solid', label: 'Plain' },
        { value: 'dashed', label: 'To cut out' },
      ],
    },
  ],
  render: (set) => ednaHtml`
    <div class="our-price${set['large'] && ' our-price--large'}"
         style="border: 2px ${set['edge']} ${set['colour']}">
      ${set['photo'] && ednaHtml`<img src="${set['photo']}" alt="">`}
      <h3>${set['title']}</h3>
      ${(set['about'] ?? '').split('\n').map((line) => ednaHtml`<p>${line}</p>`)}
      <a href="${set['goesTo']}">${set['amount']}</a>
    </div>`,
  css: '.our-price { padding: 20px } .our-price--large { font-size: 24px }',
};

export const SETUP = pageSetup({ elements: [PRICE] });
```

### `EdnaElement`

| Field | What it is |
| --- | --- |
| `id` | Written in the HTML of every page that uses it. **It must never change** |
| `label` | Its name, in English. Its label key is `'page.block.'` and the id |
| `group` | Where it stands in the list of blocks. Among the things (`'basic'`) when left out |
| `icon` | One of `EDNA_ICONS`, or your own shapes |
| `width` | How wide it is when dropped at a free place, in pixels |
| `settings` | What a person sets on it. See below |
| `render(values)` | Its HTML for these values: a string, or what `ednaHtml` gives |
| `css` | The CSS of what it draws |

### `EdnaElementSetting`

| Field | What it is |
| --- | --- |
| `name` | Letters and digits, starting with a letter: `'price'`, `'buttonText'` |
| `label` | In English. Its label key is `'page.set.element.'`, the element's id, a dot and the name |
| `control` | How it is asked. A line of words when left out |
| `options` | For a `'choice'`: a list of `{ value, label }` |
| `value` | What it is on a new element. Empty when left out |

| `control` | It asks for | The value `render` gets |
| --- | --- | --- |
| `'words'` (or left out) | A line of words | What was typed |
| `'lines'` | Several lines | What was typed, with `\n` between the lines |
| `'choice'` | One of `options` | The option's `value` |
| `'color'` | A colour from the setup's colours, or any other | `'#rrggbb'`, or `''` for none |
| `'switch'` | Yes or no | `'yes'`, or `''` |
| `'picture'` | A file, an address, or one of [your own pictures](pictures.md) | The picture's address, or `''` |
| `'address'` | A link | The address, checked and completed as every link is. One that is refused is not kept |

Every value is a string. `values[name]` is always there for a setting of the element: what was set, or its
`value`, or `''`.

### How it behaves

- **On the page it is one thing.** It is moved, sized, placed freely and hidden at a width like anything else. Its
  own settings are the first ones in the panel. Pressing it twice goes to them. Nothing inside it can be selected
  or written in.
- **`render` is asked again when a setting changes, and every time a page is opened.** Pages follow what the
  element is today, not what it was when they were saved. Change `render` and every page shows the new drawing
  the next time it is opened in the builder. The stored `html` is the old drawing until that page is saved again.
- **Write `render` with `ednaHtml`.** Each `${value}` is written as text, so a `<` that somebody typed stays a `<`
  to read. A piece made with `ednaHtml` itself, or a list of them, is put in as HTML. Nothing is written for
  `false`, `null`, `undefined` and `''`. If you build the string yourself, escape every value yourself.
- **What `render` gives is cleaned** like any HTML the builder opens: scripts and forms are taken out of it.
- **`render` has to be plain**: the same values give the same HTML. It is not called again when something else in
  your app changes.
- **`css` is in the page's CSS while the page has one of these**, and nowhere else. Its rules are for the whole
  page the HTML is shown on, so name your classes so that they are only yours (`.our-price`, not `.card`).
- **A setting added later** is given its `value` on pages made before. One that is taken away is no longer
  asked or given to `render`; its attribute stays in the HTML of old pages and does no harm.
- **An element your app no longer has is kept as it was.** It can be moved and sized, and not changed, and the
  builder says so.

### In the HTML

```html
<div data-edna="price" data-title="One visit" data-amount="£6" data-goes-to="#buy" data-large="">
  <div class="our-price" style="border: 2px solid #1d4ed8">…what render drew…</div>
</div>
```

The settings are `data-` attributes of the element (`buttonText` is `data-button-text`), so the page shows
without EdnaWiz, and the settings can be read back from the HTML alone. Your server can read them too.

## Widths

The widths a page is arranged for, from the widest to the narrowest.

```ts
interface EdnaWidth {
  id: string;
  label: string;        // in English. Its label key is 'page.width.' and the id
  icon: EdnaIconShapes;
  size: number;         // how wide the page is shown, in pixels
  upTo?: number;        // what is changed here holds for screens up to this many pixels
  stacks?: boolean;     // columns stand one under the other, and free things go back in line
}
```

The usual ones:

| Id | `size` | `upTo` | `stacks` |
| --- | --- | --- | --- |
| `desktop` | 1200 | none | no |
| `tablet` | 768 | 991 | no |
| `phone` | 375 | 575 | yes |

- The first width has no `upTo`: it is the page itself, and it is shown at least `size` wide.
- What is set at a width also holds for the narrower ones, and is written as
  `@media (max-width: <upTo>px) { … }`.
- With `stacks`, columns are one under the other and free things are back in line at that width, until a person
  arranges them there.

```ts
import { EDNA_ICONS } from 'ednawiz';
import { pageSetup } from 'ednawiz/builder';

/** A narrow page with one smaller size. */
export const SETUP = pageSetup({
  widths: [
    { id: 'desktop', label: 'Wide', icon: EDNA_ICONS.desktop, size: 640 },
    { id: 'phone', label: 'Phone', icon: EDNA_ICONS.phone, size: 375, upTo: 480, stacks: true },
  ],
});
```

Do not change the ids or the `upTo` values of a setup once pages have been saved with it: their CSS was written
for those.

## Only in line: `free: false`

With `free: false` there is no "Freely" in the bar and nothing can be placed at a free spot. Use it where the
page has to flow, for example when the HTML goes to something that does not follow `position: absolute`.
