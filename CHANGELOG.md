# Changelog

EdnaWiz follows [semantic versioning](https://semver.org). While it is 0.x, a minor version may change the
API; the changes are listed here.

## 0.1.0 (not released yet)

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
