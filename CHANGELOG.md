# Changelog

EdnaWiz follows [semantic versioning](https://semver.org). While it is 0.x, a minor version may change the
API; the changes are listed here.

## 0.2.0 (not released yet)

For texts that are shown on a website, such as a blog entry. Everything here is in the text editor.

### New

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

### Fixed

- An address typed as `/about` or `#top` was completed to `https:///about`. It is now left as it was typed, in
  the link box of a text, on a picture, and in the builder.

### Changed, and worth knowing

- **A profile made with `fullTextProfile()` now has columns.** A profile that lists its parts is as it was.
- **The HTML of everything that existed is written exactly as before.** Only a picture with a caption or with
  other formats, a table that only lays things out and columns are written in a new way, and none of those could
  be made before.
- A text that holds a `<figure>`, a `<picture>` or `role="presentation"` was read as a plain picture or table
  before, and lost the rest when it was saved. It is now kept.
- Backspace at the start of a paragraph right after a picture now selects the picture, and deletes it when
  pressed again. It used to delete it at once.
- New labels to translate: `imageCaption`, `image.captionHere`, `tableLayout`, `sideBySide`, `sideBySide2`,
  `sideBySide3`, `sideBySide4`, `sideAdd`, `sideWidths` with its three values, `sideUndo` and `sideRemove`.
- A server-side cleaner has to keep `figure`, `figcaption`, `picture`, `source`, `srcset`, `role` and
  `data-columns` for the new things to survive it.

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
