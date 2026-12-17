# Looks

There is no stylesheet to add and no theme to install. The editors bring their own looks, and every colour and
size of them is a CSS variable that you may set.

## The variables

Set any of these on the editor, or on anything around it (`:root` for the whole app):

```css
edna-rich-text,
edna-builder {
  --edna-accent: #0f766e;
  --edna-radius: 4px;
}
```

| Variable | What it changes | When not set |
| --- | --- | --- |
| `--edna-surface` | Behind the text and the panels | White, or `#16181d` in the dark |
| `--edna-bar` | Behind the toolbar | `#f8f9fb`, or `#1d2026` |
| `--edna-text` | The words of the editor | `#1c2430`, or `#e6e9ee` |
| `--edna-muted` | Less important words | `#667085`, or `#98a2b3` |
| `--edna-border` | Lines | `#d9dee7`, or `#343a46` |
| `--edna-hover` | A tool under the pointer | `#eaedf2`, or `#2a2f39` |
| `--edna-accent` | What is chosen, and the focus | `#3b5bdb`, or `#8ea2ff` |
| `--edna-accent-soft` | Behind what is chosen | The accent, at 14% |
| `--edna-danger` | What removes, and what went wrong | `#b42318`, or `#ff9b8f` |
| `--edna-radius` | Corners | `8px` |
| `--edna-shadow` | The shadow of menus and panels | A soft shadow |
| `--edna-font` | The font of the editor's own words | `system-ui, sans-serif` |
| `--edna-font-size` | Their size | `13px` |

Only for `<edna-rich-text>`:

| Variable | What it changes | When not set |
| --- | --- | --- |
| `--edna-page-font-size` | The size of the text being written | `15px` |
| `--edna-page-padding` | The room around the text | `18px 36px`. The grip that moves blocks needs 26px at the left |
| `--edna-page-min-height` | The least height of the text | `180px` |
| `--edna-page-max-height` | The most, after which the text scrolls | None: it grows with the text |

Only for `<edna-builder>`:

| Variable | What it changes | When not set |
| --- | --- | --- |
| `--edna-builder-height` | The height of the builder | `640px` |

## Light and dark

The editors follow the `color-scheme` of your page. They are light on a page that is always light, dark on one
that is always dark, and follow the system on a page that says `color-scheme: light dark`.

```css
:root { color-scheme: light dark; }  /* follow the system */
.night { color-scheme: dark; }       /* dark inside this element */
```

A variable you set is used in both. To set one for each, set it where the scheme is set.

## Size

- `<edna-rich-text>` is as wide as what holds it, and as high as its text, between `--edna-page-min-height` and
  `--edna-page-max-height`.
- `<edna-builder>` is as wide as what holds it and 640 pixels high, or what you say: `style="height: 100vh"`, a
  class of your own, or `--edna-builder-height`.
- Both arrange themselves by **their own** width, not the window's: a text editor narrower than 600 pixels keeps
  less room around its text, and a builder narrower than 900 pixels opens its panels over the page.

## The text being written

In `<edna-rich-text>` the text is an element with the class `edna-text`, in your page, so your stylesheet reaches
it: rules for `h2`, `blockquote`, `a` and the like show while writing, as they will where the HTML is shown.

By itself the text is written in the editor's own font and colour (`--edna-font`, `--edna-text`) at
`--edna-page-font-size`. Give it the font and the looks of the place where the HTML will be shown, and the person
writes in what the reader gets. EdnaWiz's own rules for the text have no weight (they are written with `:where`),
so yours simply win:

```css
.edna-text { font-family: Georgia, serif; color: #1f2937; }
.edna-text h2 { color: #23402b; }
.edna-text blockquote { border-left: 4px solid #2f6b45; padding-left: 16px; }
```

Fonts work the same way: `fonts([{ value: 'Inter, sans-serif', label: 'Inter' }])` shows as Inter when your page
loads Inter.

## The page being built

In `<edna-builder>` the page is drawn in a frame of its own. **Your stylesheet does not reach it.** The page has
its own CSS and nothing else, so it looks in the builder as it looks by itself.

That means:

- A page shown later inside your own page meets your stylesheet for the first time there. See
  [Showing a page](saved-page.md#showing-a-page).
- The frame does not load your app's web fonts. Offer fonts that the reader's device has.
- The CSS of [your own elements](builder-setup.md#elements-of-your-own) is the way to bring looks of yours into
  the page.

## What you should not rely on

The class names and the HTML of the editors themselves (`edna-tool`, `edna-bar`, `edna-builder__side` and the
like) may change in any release. Use the variables. Two names are kept: `edna-text`, the text being written, and
the element names `edna-rich-text` and `edna-builder`.
