# EdnaWiz: how to use it

These pages are the reference for putting EdnaWiz into an Angular app. They are written to be read from start to
finish by whoever does that work, a person or a coding assistant, and each page stands on its own.

EdnaWiz is two components that share one text engine:

| Component | Import from | Gives back | Use it for |
| --- | --- | --- | --- |
| `<edna-rich-text>` | `ednawiz/rich-text` | One string of HTML | A letter, a comment, the body of a template, any text with formats |
| `<edna-builder>` | `ednawiz/builder` | `{ html, css, project }` | A whole page: sections, columns, free placing, each screen width arranged by itself |

Three more entry points go with them:

| Import from | What is there |
| --- | --- |
| `ednawiz` | What both share: `provideEdnaWiz`, the picture types, the icons, `missingLabels` |
| `ednawiz/labels` | The words of both editors in German, Spanish, French and Portuguese |
| `ednawiz/testing` | For the tests of your own app: a profile run with no browser |

## Read in this order

1. [Getting started](getting-started.md): install, the first editor, lazy loading, server rendering, forms.
2. The editor you need:
   - [The text editor](rich-text.md) and [its parts](rich-text-parts.md).
   - [The page builder](builder.md) and [what it offers](builder-setup.md): blocks, elements of your own, widths.
3. [The saved page](saved-page.md): what the builder writes, how to store it, show it and open it again.
4. [Pictures](pictures.md): uploads and your own picture library, for both editors.
5. [Labels](labels.md): the four languages that come with it, any other, and renaming anything.
6. [Looks](looks.md): colours, sizes, light and dark.
7. [Safety](safety.md): what EdnaWiz cleans, and what your server still has to do.
8. [Recipes](recipes.md): forms, a Save button, autosave, a blog entry, a review, a page that is mailed.
9. [Tests of your own](testing.md): a profile with no browser, and screens that hold an editor.
10. [The integration checklist](integration-checklist.md): the steps and the checks, in order.

## The ten things to know first

1. **Each thing from its own entry point, and no stylesheet.** Import each component from its own entry point.
   There is no CSS file to add and nothing to configure before the first use.
2. **Give a profile or a setup as a constant.** `[profile]` restarts the text editor whenever it gets a new object,
   and `[setup]` is read once. Make them once (a field, a constant in a file), never in the template or in a getter.
3. **A change is something a person did.** `valueChange` and `pageChange` are not emitted when a text or a page is
   opened, even when its HTML is written differently afterwards. Use them to know that there is something to save.
4. **Keep the whole page.** Store `html`, `css` and `project` exactly as the builder gave them. `project` is what
   opens the page again exactly as it was.
5. **What no part covers is dropped.** The text editor only keeps what its profile allows. Open HTML with a profile
   that is too small and the rest is gone from the next value it gives back.
6. **The editors draw only in a browser.** On a server they render their frame and nothing else. Nothing has to be
   guarded by you.
7. **Clean the HTML again on your server.** An editor in a browser can be gone around. See [Safety](safety.md).
8. **Angular's `[innerHTML]` is not how you show the result.** It takes `style` attributes and ids off, and that is
   where the looks are written. A text is shown with `<edna-text-view>`: see
   [Showing the HTML](rich-text.md#showing-the-html). For a page, see
   [Showing a page](saved-page.md#showing-a-page).
9. **Import Tiptap's pieces from `ednawiz/rich-text`**, never from `@tiptap/core`, when you write a part of your own.
10. **The id of an element of your own never changes.** It is written in every page that uses it.

## What it runs on

| EdnaWiz | Angular | Notes |
| --- | --- | --- |
| 0.1, 0.2 | 21.2 to 23 (tried with 21 and 22) | Standalone components, signals, `OnPush`. Works with and without zone.js, and with server rendering |

It uses the browser's own popover and `<dialog>`, container queries and `ResizeObserver`, so it needs a browser
from 2024 or later. It has been used in Chromium browsers. Firefox, Safari and real phones have not been tried
yet. Things that come into view as a page is scrolled need a browser with `animation-timeline`; in the others
they are simply there.

## What is in the package

| Piece | License | What it does |
| --- | --- | --- |
| [Tiptap](https://tiptap.dev) 3 | MIT | The text engine of both editors |
| [GrapesJS](https://grapesjs.com) core 0.23 | BSD-3-Clause | The page engine of the builder. Loaded by itself when a builder opens |
| [DOMPurify](https://github.com/cure53/DOMPurify) 3 | Apache-2.0 or MPL-2.0 | Cleans pages the builder opens. Loaded by itself too |

They are ordinary dependencies of `ednawiz`: you install nothing but `ednawiz`.
