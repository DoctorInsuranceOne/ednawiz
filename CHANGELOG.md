# Changelog

EdnaWiz follows [semantic versioning](https://semver.org). While it is 0.x, a minor version may change the
API; the changes are listed here.

## 0.3.0 (not released yet)

For pages that were made elsewhere and are opened in the builder, and for the sites pages are shown on.

### New in the builder

- **A picture in several files.** A `<picture>` in a page that is opened is a picture to work with, and keeps
  its other files (AVIF, WebP, other sizes). A picture of the `library`, or one `upload` answers with, keeps its
  `sources` too, and the settings of a picture say which other files it has. It is written as a `<picture>` that
  takes no place of its own (`display: contents`).
- **Captions.** A `<figcaption>` is a caption to write in, like any line. "Caption under it", in the settings of
  a picture, puts the picture in a `<figure>` with a caption under it, and takes it away again. A caption nobody
  wrote in is not part of the HTML.
- **A table with pictures in its cells opens as a table.** Before, one picture in any cell kept the whole table
  as a piece of HTML that could not be written in.
- **Paragraphs that follow each other open as one text**, with the headings, lists and quotes among them, so a
  page of words is a few things and not one for each paragraph. A paragraph or a heading with an id, a class or
  a style a text does not keep stays a thing by itself. A paragraph with nothing in it but a picture opens as
  that picture.
- **Every tool for writing shows.** The tools of a text stand in as many rows as they need, over the top of the
  page, where they were one row that slid sideways with nothing to say so. The page is moved just enough to keep
  what is being written out from under them, and a sentence about something that went wrong shows under them.
  The bar of the page itself stands in two rows in a narrow builder, for the same reason.
- **The styles of your site**: `setup.siteCss`, and `setup.siteClass` for the rules that go by what is around a
  page. A page is built with them, and they are no part of what is given back, so no page stores a copy of the
  site's stylesheet. With them, a new page gets no font of its own.
- **Columns stack on a phone on a page that is opened with CSS of its own**, as they did on a page without.
  Where the page's CSS arranges them for a narrow screen itself, that is left as it is.
- **Find and replace across the whole page**: a tool in the bar, and Ctrl (or ⌘) and F on the page. Every text,
  heading, caption, button and table is looked in, every place is marked, and "Replace all" is one step to undo.

### New for apps

- **`cleanPage(page, setup)`**, from `ednawiz/builder`: what the builder would keep of a page, for the server
  that receives one. It runs in Node with jsdom. A page the builder wrote comes back letter for letter, so its
  `project` still opens it exactly.
- New labels: `page.find` and the nine under it (`.words`, `.by`, `.previous`, `.next`, `.one`, `.all`,
  `.close`, `.none`, `.done`), `page.say.files`, `page.captionHere`, `page.kind.caption` and `page.set.caption`.
  They are in the four languages of `ednawiz/labels`.

### Changed

- HTML that is opened with no project is read as said above: fewer and larger things than before. A page that
  is opened from its `project` is exactly as it was.
- Choosing another picture takes the `srcset` and `sizes` of the one before off it. A browser went on showing
  the old picture.
- The CSS of a page that is opened: besides `@import`, what would end the `<style>` it is put in is written so
  that it does not.

### Fixed in the docs

- The lines for a Node server that cleans with `cleanText`: outside an Angular build `@angular/compiler` has to
  be imported first, and Node 21 and later do not let `navigator` be replaced.

## 0.2.0 (2026-12-22)

What a blog entry editor needs, and what was listed as missing from 0.1: in the text editor, in the builder, and
for the apps that use them.

### New in the text editor

- **Captions.** A picture gets a caption that is written under it like any other text, with bold words and
  links. It is written as a `<figure>` with a `<figcaption>`, and a `<figure>` from elsewhere is read the same
  way. `images({ captionLook })` says what a caption looks like.
- **Pictures in other formats.** `upload` may answer with `{ src, sources }`, and a picture of the `library` may
  have `sources`: the picture is then written as a `<picture>` with a `<source>` for each. A `<picture>` in a
  text that is opened is kept. New type `EdnaPictureSource`.
- **Columns**, a new part: `columns({ most, gap, narrowest })`. Text and pictures side by side, which go under
  each other on a narrow screen with no stylesheet. It is in `fullTextProfile()`.
- **Links within the site**: `links({ sitePaths: true })` accepts `/about`, `#prices` and `../news`. A link on a
  picture now follows the rule of the same profile's `links()`.
- **A table in a cell of another table.**
- **Tables that only lay things out**: no lines, no header cells, `role="presentation"`. New look
  `tables({ looks: { layoutCell } })` and tool `tableLayout`.
- **A list item may start with a heading**, when the profile has `headings()`.
- **Videos**, a new part: `videos({ sites, upload, accepts, maxBytes, types, widths })`. A video of YouTube or
  Vimeo by the address the browser shows, or a video file. In the editor it is a still box until somebody presses
  play. Not in `fullTextProfile()`.
- **Find and replace**, a new part: `findReplace()`. It is in `fullTextProfile()`.
- **A spelling checker of its own**, a new part: `spelling({ dictionaries, known, learned, most })`, with
  `ednaWordList(words)` to make a dictionary of a plain list. EdnaWiz brings no word lists. Not in
  `fullTextProfile()`.
- **Tracked changes**, a new part: `changes({ tracking, author })`, written as `<ins>` and `<del>`, with
  `acceptChanges(html)` and `rejectChanges(html)` for the HTML to publish. Not in `fullTextProfile()`.
- **Comments**, a new part: `comments({ list, added, resolved })`. The HTML marks the words; your app keeps the
  comments. `withoutComments(html)` takes the marks off. Not in `fullTextProfile()`.
- **Several people in one text at once**, a new part: `together({ version, send, moved })`, with `receive`,
  `others` and `version` on what it gives. It needs a server of yours that keeps the changes in order. Not in
  `fullTextProfile()`.
- A form tool of a part may have more buttons than one: `actions`, `applyLabel`, `keepOpen`, `typing`.

### New in the builder

- **Video**: `videoElement()`, in the usual setup. The cleaner lets a frame through when it is the player of a
  video of YouTube or Vimeo, and no other.
- **Forms on a page**: `formElement({ accepts })`. Fields written one on a line, sent to an address of your
  site. Not in the usual setup.
- **Coming into view**: a thing fades in, rises, comes from a side or grows as the page is scrolled to it. CSS
  only, and still for people who asked for less movement.
- **Fonts loaded with the page**: `setup.webFonts`. The builder shows them, and a saved page has the
  `@font-face` rules of the ones it uses.
- **Pictures in the cells of a table.**
- **Column widths that differ at each width**: how many stand side by side, and how wide each is, at the tablet
  and at the phone by themselves.
- **Looks that things share**: the letters, colours, border and room inside of one thing, under a name, given to
  others. Change the look and each of them changes. Written as a class.
- **A notice when a page was put together again from its HTML** because its project was not the one of that
  HTML, and a new output `opened` that says what a page was opened from.
- **Web components**: an element of your own may be a custom element with a script of its own:
  `component: { tag, script }`.
- **For mail programs**: `inlineStyles(page)` writes the looks of a page on its elements.

### New for the apps that use it

- **`<edna-text-view>`** shows a text with its looks, cleaned by its profile. `cleanText(profile, html)` is the
  cleaner by itself: in a browser, and in Node with jsdom.
- **`withParts` and `withoutParts`** put another part in the place of a built-in one, and take parts out.
- **`ednawiz/testing`**, a new entry point: `ednaTextBench(profile, html)` runs a profile with no browser, and
  `ednaJsdom()` gives jsdom what the editors need.
- **`ednawiz/labels`**, a new entry point: every label in German, Spanish, French and Portuguese.
  `missingLabels(all, translated)` says what a translation of your own still lacks.

### Fixed

- An address typed as `/about` or `#top` was completed to `https:///about`. It is now left as it was typed, in
  the link box of a text, on a picture, and in the builder.

### Changed, and worth knowing

- **A profile made with `fullTextProfile()` now has columns and find and replace.** A profile that lists its
  parts is as it was.
- **A setup made with `pageSetup()` now has the video element.** Give `elements: []` for none. A setup that
  gives `elements` has the ones it gives, as before.
- **The HTML of everything that existed is written exactly as before.** Only what could not be made before is
  written in a new way.
- A text that holds a `<figure>`, a `<picture>` or `role="presentation"` was read as a plain picture or table
  before, and lost the rest when it was saved. It is now kept.
- **The builder's cleaner keeps a frame that is the player of a video** of YouTube or Vimeo. Every other frame
  is taken out, as before. If your pages must have no frames, take `videoElement()` out of the setup and clean
  frames out on your server.
- The CSS of a saved page may start with `@font-face` rules, may hold classes (`edna-look-…`, `edna-in-…`), and
  an element of a page may have a class. A page made with 0.1 is opened and written as before.
- The builder's panel has a new group of settings, "A look shared with others", and the setting "When the page
  is scrolled to it".
- Backspace at the start of a paragraph right after a picture now selects the picture, and deletes it when
  pressed again. It used to delete it at once.
- New labels to translate, for apps that have their own translation: those of the new parts (`video…`,
  `findReplace…`, `spelling…`, `change…`, `comment…`), `imageCaption`, `image.captionHere`, `tableLayout`,
  `sideBySide…`, `sideAdd`, `sideWidths…`, `sideUndo`, `sideRemove`, and in the builder `page.say.rebuilt`,
  `page.say.rebuiltSeen`, `page.say.lookName`, `page.say.lookTaken`, `page.sets.shared`, `page.set.sharedLook`,
  `page.set.lookUpdate`, `page.set.lookStop`, `page.set.lookNew`, `page.set.enters…`, `page.block.video` and
  `page.set.element.video.…`. `missingLabels` lists them for your profile and setup.
- A server-side cleaner has to keep `figure`, `figcaption`, `picture`, `source`, `srcset`, `role` and
  `data-columns` for the new things of a text to survive it, and `iframe` (for the players' addresses only),
  `video`, `ins`, `del` and `data-comment` when those parts are used.

### Not in it

- Find and replace, spelling, comments, tracked changes and several people at once are parts of the text editor.
  In the builder they work inside the text that is being written, not across a page.
- Tracked changes mark words. A change of format, or of what a text is made of, is not marked.
- The French, the German and the Portuguese were written by the authors and read by no native speaker yet.
- Tried in Chromium browsers only, as 0.1 was.

## 0.1.0 (2026-12-18)

The first version.

### The text editor

- `<edna-rich-text>` (`ednawiz/rich-text`): headings, fonts, sizes, styles, colours, alignment, line spacing,
  indenting, lists, quotes, code, links, pictures and tables, all made of parts a profile picks.
- Pictures are resized by their corners and dragged anywhere in the text, also to a side, with the text around
  them.
- Any block is moved by a grip, with the keyboard, or with the tools beside it.
- Tools for a picture, a table or a block stand beside it.
- The HTML looks the same on any page: what was chosen is written on it.
- Parts for a page break, for variables between marks of your choice, and to write the HTML by hand.
- Parts of your own, with their own elements and tools.

### The page builder

- `<edna-builder>` (`ednawiz/builder`): sections, columns, boxes, texts, buttons, pictures and ready-made blocks,
  dragged from a list. Blocks of your own are plain HTML.
- Columns are made by dropping something beside something else, and sized by the line between them.
- Tables are written in where they stand: rows, columns, joined cells, headers, lines and colours. On a narrow
  screen they slide sideways by themselves.
- A button, a picture or a whole box opens an address, also in a new tab.
- Things can be placed anywhere in their section, with guides, sizes by the corners, and in front or behind.
- Desktop, tablet and phone are arranged each by itself.
- Settings in plain words, a list of layers, undo and redo, and keys for all of it.
- Elements of your own: your app says what their settings are and draws them, and they stay one thing on the page.
- Opens its own pages exactly as they were, and HTML made elsewhere as well as it can be read.

### Both

- The pictures your app keeps can be chosen from, found by name, and added to.
- Every label can be replaced, for one editor or for the whole app.
- The reference is in `docs`, and comes with the package.
- Angular 21 and 22, with or without zone.js, safe to render on a server. Angular 23 is accepted, but it did not
  exist when this was tested.
