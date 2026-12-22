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
| `elements` | `EdnaElement[]` | `[videoElement()]`. See [Video and form](#video-and-form) and [Elements of your own](#elements-of-your-own) |
| `widths` | `EdnaWidth[]` | Desktop, tablet and phone. See [Widths](#widths) |
| `text` | `EdnaTextProfile` | Headings, fonts, sizes, formats, colours, alignment, spacing, lists, indent, links, quote |
| `free` | `boolean` | `true`: things may be placed anywhere in their section |
| `pictures` | `EdnaPictureOptions` | `{}`. See [Pictures](pictures.md) |
| `fonts` | A list of `{ value, label }` | The page's own font, Plain (`system-ui`), Arial, Verdana, Tahoma, Georgia, Times New Roman, Courier New |
| `colors` | A list of `#rrggbb` | Fifteen colours. Any other colour is one press further |
| `links` | `(href: string) => boolean` | `http`, `https`, `mailto`, `tel`, and addresses that start with `#`, `/` or `.` |
| `webFonts` | `EdnaWebFont[]` | None. See [Fonts that are loaded with the page](#fonts-that-are-loaded-with-the-page) |
| `siteCss` | `string` | None. The CSS of the site the pages are shown on. See [The styles of your site](#the-styles-of-your-site-sitecss) |
| `siteClass` | `string` | None. The class of the element your site shows a page in |

Notes:

- `pageSetup` puts your `change` over the usual values field by field. A `blocks` you give **replaces** the list:
  spread the usual ones when you only add (`[...pageSetup().blocks, mine]`).
- `fonts` is used for the font setting **and** for the fonts of the usual `text`. When you give a `text` of your
  own, give it the same fonts: `fonts(MY_FONTS)`.
- `text` is the profile for writing on the page. A heading and the words of a button are a single line: only
  fonts, sizes, formats, colours, links (not in a button) and variables apply there. `variables()` works in it.
  Pictures and tables are things of the page, not parts of a text: leave `images()` and `tables()` out of it.
- The page is drawn in a frame of its own, which does not load your app's web fonts. Offer fonts that the reader's
  device has, or name the files of the others in `webFonts`.
- An `elements` you give **replaces** the list too: `[videoElement(), formElement(), PRICE]`.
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
| Paragraphs, headings, lists and quotes that follow each other | One text. A paragraph or a heading that has an `id`, a class or a style a text does not keep stays a heading by itself. `text-align`, `line-height` and `margin-left` are kept |
| A `<ul>`, `<ol>`, `<blockquote>` or `<pre>` by itself | One text |
| An `<a>` with only words in it | A button |
| An `<img>`, also inside an `<a>` with nothing else in it | A picture, with its link |
| A `<picture>` with one `<img>` and its `<source>` elements | A picture, which keeps its other files |
| A `<p>` with nothing in it but a picture | That picture. `text-align: center` or `right` on the paragraph becomes the place of the picture |
| A `<figcaption>` | A caption: a line of words, or a text when it holds paragraphs |
| An `<hr>` | A line |
| An empty `<div>` with a `height` and no other style | A space |
| A `<table>`, also alone in a `<div>` | A table. Its cells may hold pictures. One with other tables, videos, boxes or classes in it is kept whole |
| A `<div data-edna="…">` | An element of your own |
| Any other `<div>`, `<figure>` or `<a>` | A box, with what is in it read the same way |
| Anything else (`<video>`, `<svg>` …) | HTML, kept as it is |

A block with no section in it goes where it is dropped. Things side by side should be a `display: grid` with
`grid-template-columns` of `minmax(0, 1fr)` for each column, and each column a `<div>` with
`display:flex;flex-direction:column;gap:16px`, which is how the usual blocks are written: the builder then
stacks them on the phone.

## Fonts that are loaded with the page

```ts
import { pageSetup } from 'ednawiz/builder';

export const SETUP = pageSetup({
  fonts: [
    { value: '', label: 'The font of the page' },
    { value: '"Inter", system-ui, sans-serif', label: 'Inter' },
    { value: '"Lora", Georgia, serif', label: 'Lora' },
  ],
  webFonts: [
    { family: 'Inter', src: '/fonts/inter.woff2', weight: '100 900' },
    { family: 'Lora', src: '/fonts/lora.woff2', weight: '400 700' },
    { family: 'Lora', src: '/fonts/lora-italic.woff2', weight: '400 700', style: 'italic' },
  ],
});
```

| Field | What it is |
| --- | --- |
| `family` | Its name, as it is written in `fonts` |
| `src` | The address of its file: `.woff2` is what every browser of today reads. Your app keeps the file |
| `weight` | `'400'`, `'700'`, or `'100 900'` for one file with every weight |
| `style` | `'normal'` or `'italic'` |

- The builder loads them into the page while it is built, so a person sees the real letters.
- **A saved page has the `@font-face` rules of the fonts it uses**, and of no others, at the start of its CSS,
  so it shows with its fonts wherever the HTML and CSS are shown. When the page is opened again the rules are
  taken from the setup, not from the page: move a file, change `src`, and pages follow the next time they are
  saved.
- An address within the site (`/fonts/inter.woff2`) works where the page is shown on your site. For a page that
  is shown elsewhere, give whole addresses, and let that site load them (CORS, and `font-src` in a
  Content-Security-Policy).

## The styles of your site: `siteCss`

A page that is shown on a site with a stylesheet of its own, as the entries of a blog are, looks there as the
site says: its letters, its colours, how its headings, links, lists and quotes look. Give the builder that CSS,
and the page is built with it:

```ts
protected readonly setup = pageSetup({
  siteCss: SITE_CSS,        // the text of your stylesheet, or of the part of it that is about pages
  siteClass: 'entry-body',  // what your site puts a page in: <div class="entry-body">…</div>
});
```

- **It is no part of what the builder gives back.** `css` holds what the page itself says and nothing of the
  site: the site has its styles already, once, and not a copy with every page. Show the page where they are.
- **`siteClass`** is for the rules that go by what is around the page (`.entry-body h2 { … }`). In the builder
  the page stands in something with that class. Several classes are given with spaces between them.
- **What the page says wins over the site**, as it does where the page is shown: a colour somebody gives a
  heading in the builder is written in the page's own CSS, by the id of that heading.
- **A new page gets no letters of its own.** Without `siteCss`, a page that says nothing about its letters gets
  a plain font. With it, the site says what they are.
- **HTML that is opened is read with it**: what your stylesheet puts side by side (`display: grid`) is columns
  in the builder.
- It is your app's own CSS, and is used as it is: nothing is taken out of it. A rule for `body` holds for the
  page as a whole, and the fonts it loads with `@font-face` are loaded in the builder too.
- It is read once, when the builder starts, as all of `setup` is.

## Video and form

Two elements come with EdnaWiz. They are elements like [your own](#elements-of-your-own): one thing on the
page, changed by its settings.

### A video: `videoElement()`

In the usual setup. A person pastes the address of a video of YouTube or Vimeo as the browser shows it, or the
address of an MP4 or WebM file, and says what the video shows. It is written as the site's own player in a frame
(`https://www.youtube-nocookie.com/embed/…`, `https://player.vimeo.com/video/…`), or as a `<video>` with its
controls. In the builder it does not play: it would take the pointer from the page.

The builder's cleaner lets a frame through **only** when its address is one of those players, written exactly
that way. Anything else in a frame is taken out, as before.

### A form: `formElement(options)`

Not in the usual setup: name it to have it.

```ts
import { formElement, pageSetup, videoElement } from 'ednawiz/builder';

export const SETUP = pageSetup({ elements: [videoElement(), formElement()] });
```

A person sets three things: where the form is sent, its fields, and what the button says. The fields are one on
each line: a name, a star when it must be filled in, and its kind in brackets when it is not a line of words.

```text
Name *
Email * (email)
Phone (phone)
Guests (number)
Day (date)
Visit (choice: Morning, Afternoon)
Message (long)
I agree to be written to * (tick)
```

```html
<form action="/contact" method="post" style="display:flex;flex-direction:column;gap:14px">
  <label style="…"><span>Email *</span><input type="email" name="email" required style="…"></label>
  …
  <button type="submit" style="…">Send</button>
</form>
```

- **Where it is sent** is an address within your site, such as `/contact`, unless you say otherwise:
  `formElement({ accepts: (action) => action.startsWith('https://forms.example.com/') })`. A form with no
  address, or one that is not accepted, has no `action`, its button is off, and it says "This form is not sent
  anywhere yet".
- The `name` of a field is made of its label: `Email` is `email`, `I agree to be written to` is
  `i_agree_to_be_written_to`, and a second `Name` is `name_2`. A tick sends `yes`.
- It is sent with `POST`, as an ordinary form, with no script. **What receives it is yours to write and to
  protect**: check every field again, and protect the address against forged requests and against robots.
- The builder's cleaner still takes every form out of any HTML. This element is drawn again from its settings
  each time a page is opened, so a form that somebody wrote into the stored HTML by hand never reaches a page.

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
| `component` | For a [web component](#an-element-that-is-a-web-component): `{ tag, script? }` |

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

### An element that is a web component

An element whose drawing needs a script of its own (a map, a chart, a countdown) is a
[custom element](https://developer.mozilla.org/docs/Web/API/Web_components/Using_custom_elements) that your app
defines. Say its tag, and where its script is:

```ts
const MAP: EdnaElement = {
  id: 'map',
  label: 'Map',
  settings: [
    { name: 'place', label: 'Place', value: 'Kew Gardens' },
    { name: 'zoom', label: 'Zoom', control: 'choice', options: ZOOMS, value: '12' },
  ],
  render: ({ place, zoom }) => ednaHtml`<garden-map place="${place}" zoom="${zoom}"></garden-map>`,
  component: { tag: 'garden-map', script: '/elements/garden-map.js' },
  css: 'garden-map{display:block;aspect-ratio:16 / 9}',
};
```

- **The tag is let through the cleaner**, with its attributes, where every other tag nobody knows is taken out.
  An attribute that starts with `on` is still taken off.
- **The script is loaded into the page while it is built**, as a module, so the element draws itself there as it
  will for readers. It is your app's own script, from your app's own address: it runs with the page being built.
- **The page that shows the HTML has to load the script itself.** The saved HTML holds the tag and its
  attributes, and no script.
- Give it a size in `css` (`display: block`, a height or an `aspect-ratio`): a custom element is nothing until its
  script has run.
- A page with the tag that is opened by a builder whose setup does not have the element loses the tag, as it
  loses any tag nobody knows.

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
