# The saved page

What `<edna-builder>` gives back, how to keep it, show it and open it again.

```ts
interface EdnaPage {
  html: string;      // the page
  css?: string;      // its stylesheet
  project?: unknown; // what opens it again exactly as it was
}
```

## Store all three, as they are

- `html` and `css` are the page. Anything can show them, with no EdnaWiz.
- `project` is plain data: store it as JSON. It is what the builder needs to open the page exactly as it was. It
  is not for reading or changing.
- **Store them byte for byte.** The project carries a mark of the `html` and `css` it was written with. When
  either was changed since, by a cleaner on your server, by a person, by anything, the project no longer belongs
  to them: the builder leaves it and reads the HTML and CSS instead. That works, and is how pages made elsewhere
  are opened, but it is a reading, not the page exactly as it was.
- So keep what the builder gave for the builder, and make the cleaned copy you show to readers **beside** it, not
  in its place. A Node server that cleans with [`cleanPage`](safety.md#a-page-cleanpagepage-setup) needs one copy
  only: a page the builder wrote comes back from it letter for letter.

```ts
/** What to keep for one page. */
interface StoredPage {
  html: string;        // from the builder, untouched
  css: string;         // from the builder, untouched
  project: unknown;    // from the builder, untouched (JSON)
  shownHtml: string;   // html, cleaned by your server: what readers get
}
```

A project written by another version of EdnaWiz that this version cannot open is left in the same way, and the
HTML is read.

## What the HTML looks like

One `<div>` with an id, and the sections in it. Everything that has looks has an id of its own.

```html
<div id="i5gr">
  <section id="itxn">
    <div id="i1em">
      <h2 id="ij46">Title</h2>
      <div id="i7b9">                                   <!-- columns -->
        <div id="i1oa"><div><p>Words</p></div></div>    <!-- a column with a text -->
        <div id="ixfx">
          <a href="https://example.com/a" id="i8slp">  <!-- a picture that is a link -->
            <img src="/a.png" alt="A" style="display: block; width: 100%; height: 100%; object-fit: inherit; border-radius: inherit">
          </a>
        </div>
      </div>
      <a href="#more" id="i1w9l" class="edna-link">     <!-- a box that is a link -->
        <h3>Card</h3>
      </a>
      <a href="#" id="ist2j">Press here</a>             <!-- a button -->
      <div id="iecp2">                                  <!-- a table -->
        <table class="edna-table">
          <colgroup><col style="width: 33.33%;"><col style="width: 33.33%;"><col style="width: 33.33%;"></colgroup>
          <tbody><tr><th>First</th><th>Second</th><th>Third</th></tr> … </tbody>
        </table>
      </div>
      <div data-edna="price" data-title="One visit" data-goes-to="#buy">  <!-- an element of the app -->
        <a class="our-price" href="#buy">One visit</a>
      </div>
    </div>
  </section>
</div>
```

- The ids are short and random (`i5gr`). An element that had an id of its own in HTML that was opened keeps it.
- The only classes EdnaWiz writes are `edna-table` and `edna-link`. Classes that were in HTML that was opened are
  kept.
- The only attributes of its own are `data-edna` and the `data-…` settings of your elements.
- Inside a text, the HTML is what the text editor writes: formats as `style` attributes.
- Colours are always written as `#rrggbb`.
- A box that is a link is an `<a>`, and HTML allows no link inside another. So in such a box the buttons are
  written as `<span>`, pictures have no link of their own and the links in its texts are taken off. They keep
  their own addresses in the project, and get them back when the box opens nothing.

## What the CSS looks like

One stylesheet, in this order:

```css
/* 0. The fonts the page uses, of those the setup loads, between two marks. */
/*font-0*/@font-face{font-family:"Inter";src:url("/fonts/inter.woff2") format("woff2");font-weight:100 900;font-display:swap}/*.*/

/* 1. What every page needs. Weak (:where), so that anything else wins. */
:where(#i5gr),:where(#i5gr) *{box-sizing:border-box}
:where(#i5gr){overflow-x:clip}
:where(#i5gr) img{max-width:100%}
:where(#i5gr) :is(p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre):first-child{margin-top:0}
:where(#i5gr) :is(p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre):last-child{margin-bottom:0}

/* 2. Only when the page has a table, a box that is a link, or something that comes into view. */
:where(#i5gr) .edna-table{width:100%;border-collapse:collapse}
:where(#i5gr) .edna-table :is(td,th){min-width:var(--edna-column,0); … }
:where(#i5gr) a.edna-link:any-link{display:block;color:inherit;text-decoration:none}
@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){
  .edna-in-rise{animation-name:edna-in-rise} @keyframes edna-in-rise{from{opacity:0;translate:0 32px}} … }}

/* 3. The CSS of each element of your own that the page has, between two marks. */
/*price*/.our-price{padding:8px}/*.*/

/* 4. The page's own: one rule for each id, and one for each look that things share. */
#i5gr{font-family:system-ui, sans-serif;line-height:1.5;}
.edna-look-big-title{--edna-look:"Big title";color:#b91c1c;font-size:30px;}
#itxn{padding-top:48px;padding-right:24px;padding-bottom:48px;padding-left:24px;}
#i7b9{display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:24px;}
#iecp2{overflow-x:auto;border-width:1px;border-style:solid;border-color:#cbd5e1;border-radius:10px;
       --edna-lines:1px 0;--edna-line:#e2e8f0;--edna-cell:10px;--edna-head:#f1f5f9;--edna-column:90px;}

/* 5. What was arranged at a narrower width. */
@media (max-width: 575px){#i7b9{grid-template-columns:minmax(0, 1fr);}}
```

- **It only speaks of the ids in the HTML**, and of tables and linked boxes under the page's own id. So a page
  can stand inside another page without touching it. The one exception is the CSS of your own elements (3), which
  is yours and is for the whole page: name its classes so that they are only yours.
- **The looks of a table are CSS variables** on the `<div>` around it: `--edna-lines` (which lines, as border
  widths), `--edna-line` (their colour), `--edna-cell` (the room in a cell), `--edna-head` and `--edna-head-text`
  (the header), `--edna-stripe` (every other row), `--edna-column` (the least width of a column).
- **The widths are media queries on the width of the window**, not of the element the page is in. A page shown
  in a narrow column of a wide window keeps its desktop arrangement. In a frame, it follows the frame.
- A thing placed freely has `position: absolute` inside its section, with `left`, `top` and `width`.
- **A look that things share is a class**, `edna-look-` and its name in plain letters, on each thing that has it.
  Its rule keeps the name the person gave it in `--edna-look`. A thing's own rule (`#id`) wins over its look. A
  look that nothing uses is in the project and not in the CSS.
- **Coming into view is CSS and nothing else**: a class (`edna-in-fade`, `-rise`, `-left`, `-right`, `-grow`) and
  an animation that follows the scrolling. A browser that cannot do it (`animation-timeline`), and a person who
  asked their device for less movement, see everything where it stands. No script, and nothing to load.

## Showing a page

1. **Clean it on your server first**, HTML and CSS. See [Safety](safety.md).
2. Put the CSS in a `<style>` and the HTML after it.

In a frame that can run nothing, which also keeps the page's CSS and yours apart:

```ts
import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  selector: 'app-shown-page',
  template: `<iframe title="The page" sandbox="" [srcdoc]="alone()"></iframe>`,
  styles: `iframe { width: 100%; height: 80vh; border: 0; }`,
})
export class ShownPage {
  readonly html = input.required<string>(); // cleaned by the server
  readonly css = input('');

  private readonly sanitizer = inject(DomSanitizer);
  protected readonly alone = computed(() =>
    this.sanitizer.bypassSecurityTrustHtml(
      `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">` +
        `<style>html,body{margin:0}${this.css()}</style>${this.html()}`,
    ),
  );
}
```

Or in your own page, where it is part of the document and found by search engines. Render it on the server, or:

```html
<div [innerHTML]="trusted()"></div>
```

```ts
protected readonly trusted = computed(() =>
  this.sanitizer.bypassSecurityTrustHtml(`<style>${this.css()}</style>${this.html()}`),
);
```

- **Do not give Angular's `[innerHTML]` the plain string.** Angular's own cleaner takes ids and `style`
  attributes off, and every look of the page hangs on them. `bypassSecurityTrustHtml` tells Angular that you have
  cleaned it yourself, so only use it for what your server cleaned.
- In your own page, your stylesheet applies to the page too: your rules for `h2`, `a` or `p` show. The builder
  did not have them, so the page may look different from what was built. A frame, or a shadow root, keeps them
  out.
- Two saved pages in one document need different ids. The ids are random, so a clash is unlikely, and it is
  certain when the same page is shown twice.

## Opening HTML made elsewhere

`{ html }` or `{ html, css }` with no project is read as well as it can be:

- It is cleaned first: scripts, event attributes, forms and their controls, `name` attributes, and every frame
  that is not the player of a video are taken out.
- `<style>` elements in the HTML are taken out and read with the CSS. `@import` rules are dropped.
- With CSS, the page is laid out where nobody sees it, to ask the browser what the stylesheet does. That is how
  columns made by a stylesheet, not by `style` attributes, are found. The CSS of your site
  ([`siteCss`](builder-setup.md#the-styles-of-your-site-sitecss)) is part of that.
- Each element becomes one of [the kinds of things](builder.md#the-kinds-of-things), by the rules in
  [How a block's HTML is read](builder-setup.md#how-a-blocks-html-is-read). What stands outside any section is
  put in sections.
- Paragraphs, headings and lists that follow each other become one text, so a page of words is a few things and
  not one for each paragraph. A paragraph with nothing in it but a picture becomes that picture.
- A `<picture>` becomes a picture that keeps its other files, and a `<figcaption>` a caption to write in.
- A page with no CSS that says nothing about its letters gets a plain font (`system-ui`), which can be changed.
  With `siteCss` the site says what its letters are.
- Columns are stacked for the phone, also on a page that comes with CSS: most stylesheets say how things look
  and nothing about a narrow screen. Where the page's CSS arranges the columns for a narrow screen itself, with
  a rule in a `@media` for it or a grid that takes as many columns as fit, that is left as it is.
- What cannot be read as anything is kept whole, as "HTML": it can be moved, sized and styled, and not changed
  inside.

The first time a person changes such a page, the builder gives back its own writing of it: an id on everything
that has looks, the looks in the CSS. From then on, it has a project.

## Pages and your own elements

When a page is opened, each of [your elements](builder-setup.md#elements-of-your-own) is drawn again with
`render` as it is today, and the CSS of the elements is taken from the setup, not from the page.

Opening is not a change, so nothing is told. The stored `html` of a page keeps the old drawing until a person
changes that page, or until you ask for it:

```ts
private readonly builder = viewChild.required(EdnaBuilder);

/** The page as it is drawn now, whether or not anything was changed. */
save(): void {
  this.store.save(this.builder().read());
}
```

## For a mail program: `inlineStyles`

Most mail programs read the `style` of an element and little else. `inlineStyles` writes the looks of a page
where they read them:

```ts
import { inlineStyles } from 'ednawiz/builder';

const mail = inlineStyles(page); // one string of HTML
```

- Every rule that says how a thing looks is copied into the `style` of each element it is for: the page's own
  rules, the looks things share, the rules for tables, and the CSS of your own elements.
- What cannot be written on an element stays in one `<style>` at the start: the rules for other widths, for
  states such as `:hover`, `@font-face`, and animations. A mail program that understands them finds them there;
  the others show the desktop arrangement.
- It runs in a browser, or in Node with jsdom. It changes nothing of the page it is given.
- **It cannot make a mail program do what it does not do.** Things side by side are laid out with `display: grid`,
  and things placed freely with `position: absolute`: many mail programs leave both out and show the things one
  under the other. Videos, forms and web components do not work in mail at all. For a page that is made to be
  mailed, build it in one column, with `pageSetup({ free: false })`, and send yourself a test.

## What the saved page is not

- Not a whole document. Add the `<html>`, `<head>` and `<body>` of your own.
- Not made for programs that read little CSS, such as mail programs: the looks are in a stylesheet with media
  queries, not on the elements. [`inlineStyles`](#for-a-mail-program-inlinestyles) writes them on the elements;
  what such a program cannot lay out stays what it cannot lay out.
- Not a place for scripts. None is kept.
