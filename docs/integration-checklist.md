# The integration checklist

The steps to put EdnaWiz into an app, in order, and what to check after each. It is written so that a person or
a coding assistant can follow it from top to bottom.

## Before writing any code: decide

| Question | Where it is explained |
| --- | --- |
| Is it a **text** (one string of HTML) or a **page** (sections, columns, widths)? | [README](README.md) |
| For a text: which parts may it hold? Are there variables? Is it printed (page breaks)? | [The parts](rich-text-parts.md) |
| For a page: which blocks? Any elements of your own? Free placing, or only in line? Which widths? | [What the builder offers](builder-setup.md) |
| Where are pictures stored? Is there a store of pictures to choose from? | [Pictures](pictures.md) |
| Where is the result stored, and in what shape? | Below, and [The saved page](saved-page.md) |
| Where is the result shown, and by what? Is your own stylesheet there? | [Showing the HTML](rich-text.md#showing-the-html), [Showing a page](saved-page.md#showing-a-page) |
| What cleans it on the server? | [Safety](safety.md) |
| Which languages? | [Labels](labels.md) |

### What to store

| Editor | Store | Notes |
| --- | --- | --- |
| Text | One string: the HTML | And a cleaned copy, or clean it when it is saved |
| Page | `html` (string), `css` (string), `project` (JSON), untouched | And the cleaned `html` and `css` that readers get, beside them |

A page that exists already as HTML only, with no `css` and no `project`, opens as it is: nothing has to be
migrated first. It gets a project the first time it is saved from the builder.

## The steps

### 1. Install

```sh
npm install ednawiz
```

Check: `@angular/core` is 21.2 or later. The app builds.

### 2. Make the profile or the setup, once

In a file of its own, as a constant, or in a service when it needs something injected (a picture store).

```ts
// letter-profile.ts
export const LETTER: EdnaTextProfile = { parts: [...] };
```

Check: nothing makes a new profile or setup on each change detection. No `[profile]="{ parts: … }"` in a
template, no getter that builds one.

### 3. Put the editor on its screen, loaded on demand

Behind a lazy route, or in a component of its own inside `@defer`. Bind `value` or `page`.

Check:

- The first download of the app did not grow by the editor: look at the build's list of chunks.
- For a builder: it has a height.
- The screen still renders on the server, when the app does that.

### 4. Open what is stored

Set `value`, or `page` with all three parts.

Check:

- Opening emits nothing: the screen does not show "unsaved changes" for a text or a page nobody touched.
- A stored page opens exactly as it was built. If it does not, the stored `html` or `css` is not byte for byte
  what the builder gave (see [The saved page](saved-page.md#store-all-three-as-they-are)).
- An old text opens with nothing missing: the profile covers everything those texts hold. Try the largest ones.

### 5. Save

On `valueChange` or `pageChange` mark the screen as changed. Save from a button (for a page:
`builder.read()`), or as people type, debounced.

Check:

- What is saved is the editor's output, untouched.
- Saving, opening again and saving again with no change gives the same strings.

### 6. Pictures

Give `upload`, and `library` when there is a store to choose from. Check them on the server.

Check:

- A chosen file ends up in your store, and the HTML has its address, not a `data:` address.
- A file that is too large, and one of the wrong kind, are refused with a sentence.
- An error from your server shows its message to the person.
- With `library`: finding by name, "Show more", and a picture added from the computer.

### 7. Clean on the server

Check, by sending them to your own server by hand (not through the editor):

- A `<script>`, an `onclick` and a `javascript:` link do not come back.
- What the editor writes does come back: `style` attributes, ids, `class`, `data-edna` and its `data-…`.
- The CSS of a page is cleaned too.
- On a Node server, a page goes through [`cleanPage`](safety.md#a-page-cleanpagepage-setup) with the setup your
  builder has, and a page nobody tampered with comes back as it was sent.

### 8. Show the result

Check:

- It is the cleaned copy that is shown.
- The looks are there: a text is shown with `<edna-text-view>`, not with Angular's `[innerHTML]` and the plain
  string.
- With server rendering, the text is in the HTML the server sends: it was cleaned there, and shown with `cleaned`.
- A text shown without the component has an element with `display: flow-root` around it.
- A page looks as it did in the builder, at a phone's width too. If it does not, your own stylesheet reaches it:
  give the builder that stylesheet ([`siteCss`](builder-setup.md#the-styles-of-your-site-sitecss)), show the
  page in a frame, or accept the difference knowingly.

### 9. Words and looks

Take the labels of your language from `ednawiz/labels` (German, Spanish, French, Portuguese), or translate them
(`textLabels`, `builderLabels` give the list, `missingLabels` says what is left), and set the `--edna-…`
variables to your colours.

Check: your own blocks, elements, settings and groups have their words too. Light and dark both read well.

### 10. Your own elements (pages only)

Check:

- `render` is written with `ednaHtml`, and typing `<b>` into a setting shows `<b>` on the page.
- The classes in `css` are only yours.
- The `id` is one you will never change.
- A page saved with an element opens again and can still be changed by its settings.

## Things that go wrong, and why

| What is seen | Why |
| --- | --- |
| The cursor jumps to the start, or undo forgets, while typing | A new `profile` object is made on each change detection |
| The builder ignores a change of its setup | The setup is read once. Make the builder again |
| "Unsaved changes" right after opening | Something compares the output with what was given. Use `valueChange` and `pageChange` instead |
| A table, a picture or a colour is gone after a text was opened and saved | The profile has no part for it |
| The shown HTML has no colours, sizes or columns | It went through Angular's `[innerHTML]` cleaner, or the server's cleaner takes `style` and ids off |
| A page opens, but not exactly as it was built | Its `html` or `css` was changed after the builder wrote them, so the project was left |
| A page looks different where it is shown | Your own stylesheet reaches it there. The builder draws it in a frame without it, unless you give it as `siteCss` |
| Every page stores a copy of the site's stylesheet | It was given as the page's `css`. Give it to the setup as `siteCss`, and open pages with their own `css` only |
| A picture kept in several files shows the old one after another was chosen | It has a `srcset` of its own that was set outside the builder. Choose the picture in the builder: that drops it |
| The phone arrangement does not show in a narrow column | The widths are media queries on the window. Show the page in a frame |
| The builder is a thin strip, or cut off | It has no height, or the height of what holds it is not set |
| A part of your own does nothing, or the editor fails to start | Often: Tiptap was imported from `@tiptap/core`, not from `ednawiz/rich-text` |
| A link to `/about` is refused in a text | `links()` accepts whole addresses only, unless it is made with `links({ sitePaths: true })`. A page's buttons accept `/`, `#` and `.` |
| Columns or a caption are gone after the HTML went through the server | Its cleaner takes off `data-columns`, `figure` or `figcaption`. See [Safety](safety.md) |
| The HTML is huge | Pictures are written into it. Give `upload` |
| An element of your own shows its old drawing to readers | `render` changed, and the page was not saved again. Open it and save `read()` |

| A video is gone after the HTML went through the server | Its cleaner takes `<iframe>` or `<video>` off. See [Safety](safety.md#videos) |
| A video shows an empty box where the HTML is shown | A Content-Security-Policy without `frame-src` for the video's site |
| `<edna-text-view>` shows nothing in the HTML the server sends | It cleans in the browser. Clean on the server and say `cleaned` |
| A form on a page says it is not sent anywhere | Its address is not within the site, and `formElement({ accepts })` does not take it |
| A web component of yours is an empty box where the page is shown | That page does not load its script. The saved HTML has the tag only |
| A font of `webFonts` shows in the builder and not where the page is shown | Its `src` is not reachable from there, or `font-src` forbids it |
| The builder says a page was put together again from its HTML | Its `html` or `css` was changed after the builder wrote them. Store all three as given |
| Words stay in English with a language of `ednawiz/labels` | They are your own: blocks, elements, variables, fonts. Add them on top |

## What it does not have

So that nobody looks for it:

- **A server.** Working together needs yours to keep the changes in order; comments need yours to keep them;
  uploads and forms need yours to receive them.
- **Word lists.** The spelling part checks against the lists your app gives it.
- **Spelling, comments, tracked changes and several people at once across a page.** They are parts of the text
  editor. In the builder they work inside the text that is being written, when the part is in `setup.text`.
  Finding and replacing words is the builder's own, across the whole page.
- **Layouts made for mail programs.** `inlineStyles` writes the looks where they read them, and cannot make them
  lay out what they do not.
- **Tracking of anything but words.** A change of format, or of what a text is made of, is not marked.
- **Scripts of its own on a page.** Things come into view with CSS alone, and a web component runs your script,
  not one of EdnaWiz.
