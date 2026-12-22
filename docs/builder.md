# The page builder: `<edna-builder>`

A page builder. Blocks are dragged to the page, put side by side or anywhere, sized and styled with no code, and
each screen width is arranged by itself. It gives back HTML and CSS.

```ts
import { EdnaBuilder, type EdnaPage } from 'ednawiz/builder';
```

```html
<edna-builder [(page)]="page" [setup]="setup" style="height: 100vh" />
```

## Inputs, outputs and methods

| Name | Type | Default | What it is |
| --- | --- | --- | --- |
| `page` | `EdnaPage` | `{ html: '' }` | The page. A model input: bind it with `[(page)]`, or `[page]` and `(pageChange)` |
| `setup` | `EdnaBuilderSetup` | `pageSetup()` | What the builder offers. **Read once**, when it starts. See [What it offers](builder-setup.md) |
| `labels` | `Record<string, string>` | `{}` | Words to show instead of the English ones. They win over `provideEdnaWiz` |

| Output | When |
| --- | --- |
| `pageChange` | The person changed the page. Several changes made in one go are told once |
| `opened` | A page was opened. `{ from }` says from what: its `'project'` (exactly as it was), its `'html'` (read as well as it can be), or `'nothing'` (an empty page) |

| Method | What it does |
| --- | --- |
| `read()` | Gives the page as it is at this moment |

## The page

```ts
interface EdnaPage {
  html: string;
  css?: string;
  project?: unknown; // what opens the page again exactly as it was
}
```

- **Show `html` with `css`. Store all three, exactly as given.** See [The saved page](saved-page.md).
- **Opening is not a change.** `pageChange` is not emitted when a page is opened, even though the builder would
  write its HTML differently. `page` stays what you gave until the person changes something.
- **What a person writes in a text is told as it is written**, like any other change.
- **Giving a new `page` from outside opens it**, when its `html` or `css` differ from what the builder last gave
  or was given. What could be undone is forgotten.
- **Any HTML can be opened**: `{ html }` alone, or `{ html, css }`. It is read as well as it can be. See
  [Opening HTML made elsewhere](saved-page.md#opening-html-made-elsewhere).
- **An empty page** is `{ html: '' }`.
- **A server that receives a page cleans it with [`cleanPage`](safety.md#a-page-cleanpagepage-setup)**, which
  keeps what the builder would keep.
- **A page whose `project` is not the one of its `html` and `css` is put together again from the HTML**, and the
  builder says so above the page, until the person presses "I have looked" (`page.say.rebuilt`): something
  changed the HTML or the CSS after the builder wrote them, so what is on the screen may differ from what was
  built. `opened` tells your app the same (`from: 'html'`), to log it or to stop a save. A page given with no
  `project` at all is opened the same way without the notice: nobody expected more.

## Its size, and narrow rooms

The builder is 640 pixels high by default. Give it the height you want:

```html
<edna-builder [(page)]="page" style="height: calc(100vh - 64px)" />
```

```css
edna-builder { --edna-builder-height: 80vh; }
```

It takes the whole width it is given. With less than 900 pixels of its own width, the list of blocks and the
settings open over the page, one at a time, from two buttons in its bar. The bar stands in two rows where one
is not enough: no tool is ever out of sight. The page itself is always drawn at the
true width of the screen size that is chosen, and made smaller when there is less room than that.

While the engine loads, the builder says "Opening the page…" (`page.say.loading`).

## What a person does with it

- **Blocks** are dragged from the list to the page, or added by pressing them.
- **Columns** are made by dropping something at the side of something else. The line between two columns is
  dragged to change their widths. A column that is emptied goes away.
- **In line or Freely**, chosen in the bar. In line, what is dropped stands with the rest. Freely, it stays
  exactly where it is dropped, anywhere in its section, with guides when it is in line with something else. The
  arrow keys move a free thing by a pixel, and by ten with Shift. Holding Alt at the start of a drag uses the
  other way once.
- **Desktop, tablet and phone**, chosen in the bar. What is changed at a width holds for that width and the
  narrower ones, and never for the wider ones. On the phone, columns stand one under the other and free things
  are back in line, until somebody arranges them there.
- **Writing**: press twice on a text, a heading, a caption, a button or a table to write in it. The tools of the
  text editor take the place of the bar while writing, and all of them show: where one row is not enough they
  stand in two or more, over the top of the page, and the page is moved just enough to keep what is being
  written in sight. For the length of a double press after a text is opened, the tools take no press and the
  page stays still, so the second press of two lands where it was aimed. Escape, or a press elsewhere, ends it.
- **Pictures**: a picture is chosen from the computer, by its address, or from [your own](pictures.md).
  "Caption under it" puts it in a figure, with a line of words under it that is written like any other line;
  switching it off takes the caption away. A picture your app keeps in
  [several files](pictures.md#the-same-picture-in-other-formats) keeps them all, and its settings say which.
- **Find and replace**, in the bar, or Ctrl (or ⌘) and F on the page: finds words in everything that is written
  on the page (texts, headings, captions, buttons and tables), marks every place, goes from one to the next, and
  writes other words in one place or in all of them, which is one step to undo. Capitals only count when the
  words looked for have one, and words do not run from one paragraph into the next. What a picture says for
  people who cannot see it and the settings of your own elements are not looked in.
- **Tables**: the plus signs beside a table add a row or a column, the lines between columns are dragged, and
  cells are joined and coloured while it is written in. A cell can hold a picture: the picture tool is with the
  others while a table is written in, and takes pictures as the page does (`setup.pictures`). Where a table does
  not fit, as on a phone, it slides sideways in its own frame and the page stays still.
- **Columns at each width**: "Side by side here" says how many stand beside each other at the width being
  arranged, and the line between two columns is dragged there too. So three columns can be 1 : 1 : 1 on the
  desktop, and two columns of 1 : 2 on the phone.
- **A look shared with others**: under "Share how this one looks, under a name", the letters, colours, border
  and room inside of what is selected become a look with a name. Give that look to other things ("It looks
  like"), and they look the same. Change one of them and press "Make the shared look as this one is now", and
  every thing with the look changes. What says where a thing stands and how large it is stays its own. "End this
  look" leaves each thing as it looks, on its own.
- **Coming into view**: "When the page is scrolled to it" makes a thing fade in, rise, come from a side or grow
  as the reader reaches it. In the builder everything stands still, so that it can be worked on: the movement
  shows where the page is shown.
- **Links**: a button, a picture or a whole box can open an address, also in a new tab.
- **Settings** of what is selected are at the right: what it is, its place, text, size, look, the room inside it
  and around it. A setting changed at a width shows a mark, and can be taken back for that width.
- **Layers** lists everything on the page, to select what is hard to press.
- **Undo and redo** are in the bar.

## The kinds of things

Everything on a page is one of these. The kind decides what can be put in it and which settings it has.

| Kind | What it is | In the HTML |
| --- | --- | --- |
| Section | A band across the page. Sections stand one under the other | `<section>` with one `<div>` in it, as wide as the content may be |
| Columns, column | Things side by side | A `<div>` with `display: grid`, and a `<div>` for each column |
| Box | Holds other things, with its own background and border. It can be a link | `<div>`, or `<a class="edna-link">` when it opens an address |
| Text | Paragraphs, lists and headings, written as one | `<div>` with them in it |
| Heading | A single heading or paragraph | `<h1>` to `<h6>`, or `<p>` |
| Caption | The words under a picture | `<figcaption>`, in a `<figure>` that is a box with the picture in it |
| Button | A link drawn as a button | `<a href>` |
| Picture | A picture. It can be a link, and it can be kept in several files | `<img>`, `<a href><img></a>`, or a `<picture>` with a `<source>` for each other file |
| Table | Rows and columns of cells | `<div>` with `<table class="edna-table">` in it |
| Line, space | A line across, and empty room | `<hr>`, and an empty `<div>` with a height |
| Element | One of [your own](builder-setup.md#elements-of-your-own), drawn by your app from its settings | `<div data-edna="its id">` |
| HTML | Anything else that was in HTML that was opened. Kept as it is: it can be moved, sized and styled as a whole | As it was |

## The keyboard

- Tab reaches the bar, the lists, the page and the settings. The bar is one stop: the arrow keys move inside it.
- On the page: Enter writes in what is selected, Escape selects what holds it, Delete removes it, Ctrl (or ⌘) and
  D copies it, Ctrl (or ⌘) and Z undoes, Ctrl (or ⌘) and F finds words on the whole page.
- Alt, Shift and the up or down arrow move what is selected among the things it stands with.
- The arrow keys move a thing that is placed freely.
- The list of layers reaches everything on the page without a pointer.

## What the builder does not do

- It does not store anything, and sends nothing anywhere. Saving is your `pageChange` or your Save button.
- It does not show your app's stylesheet in the page by itself. The page is drawn in a frame of its own, with its
  own CSS, so it looks in the builder as it will look by itself. Pages that are shown on a site with styles of
  its own are built with those when you name them: see
  [The styles of your site](builder-setup.md#the-styles-of-your-site-sitecss).
- It does not write a whole document: no `<html>`, `<head>` or `<body>`. `html` is one `<div>`.
- It does not run scripts, and keeps no form but [the one it makes itself](builder-setup.md#a-form-formelement).
  See [Safety](safety.md).
- Spelling, comments, tracked changes and several people at once are parts of the text editor. In the builder
  they work inside the text that is being written when the part is in `setup.text`, and not across a page.
  Finding words is the builder's own, and goes across the whole page.
