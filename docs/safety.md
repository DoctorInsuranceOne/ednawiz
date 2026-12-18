# Safety

EdnaWiz takes care that the editors themselves run nothing from what they open. It cannot take care of your
data: an editor runs in the browser of the person who uses it, and that person can send your server anything.

**Whatever receives the HTML must clean it again before it is stored or shown to anyone else.**

## What EdnaWiz does

### The text editor

- It only keeps what its profile allows. Everything else, a `<script>`, an `onclick`, an element no part covers,
  is dropped when a text is opened, pasted or typed in as HTML. Its words stay.
- A link is only kept when its address is accepted: `http`, `https`, `mailto` and `tel` by default, with
  addresses within the site when `links({ sitePaths: true })` says so, or what `links({ accepts })` says.
  `javascript:` and the like are always refused. A link on a picture follows the same rule.
- A picture is only kept when its address is accepted: `http`, `https`, `data:image/` and relative addresses by
  default, or what `images({ accepts })` says. The other files of a picture (`<source srcset>`) are held to the
  same rule, address by address.

### The builder

- A page that is opened is cleaned with [DOMPurify](https://github.com/cure53/DOMPurify): scripts, event
  attributes and addresses that run something are taken out. Forms and their controls (`form`, `input`,
  `textarea`, `select`, `button`) and `name` attributes are taken out too.
- The `project` is cleaned the same way, thing by thing. A project is kept by your app, and what is kept
  somewhere can be tampered with.
- `@import` is dropped from the CSS of a page that is opened.
- What `render` of [your own elements](builder-setup.md#elements-of-your-own) gives is cleaned in the same way,
  and `ednaHtml` writes every value as text.
- A link of a button, a picture or a box is only kept when its address is accepted: `http`, `https`, `mailto`,
  `tel`, and addresses that start with `#`, `/` or `.` by default, or what the setup's `links` says.
- While a page is being built, its links do not open.
- The frame that lays out HTML made elsewhere is sandboxed and runs no scripts.

### Both

- Nothing is sent anywhere. There is no telemetry, no account and no server of EdnaWiz. The page engine's own
  telemetry is switched off.
- Labels, the names of your pictures and the messages of your errors are shown as plain text.

## What you have to do

1. **Clean the HTML on your server**, with a cleaner made for it, before storing or showing it: allow the
   elements and attributes you expect (`style`, `id`, `class`, `href`, `src`, `alt`, `title`, `width`, `target`,
   `rel`, `colspan`, `rowspan`, and `data-edna` with the `data-…` of your elements), and only the kinds of
   address you accept. For a text with pictures, tables and columns, that also means the elements `figure`,
   `figcaption`, `picture` and `source`, and the attributes `srcset`, `type`, `media`, `sizes`, `role` and
   `data-columns`.
2. **Clean the CSS of a page too.** A stylesheet can fetch addresses (`url(…)`, `@import`) and cover a page with
   something else. Allow what the builder writes: rules for ids, the page's own table and link rules, media
   queries by width, and the CSS of your own elements, which you can add yourself instead of trusting the copy in
   the page.
3. **Keep the builder's own `html`, `css` and `project` apart from the cleaned copy**, so the project still
   belongs to them. See [The saved page](saved-page.md#store-all-three-as-they-are). What the builder opens is
   cleaned by the builder again.
4. **Check uploads on your server**: the kind of the file by what is in it, its size, and who may store it.
   `types` and `maxBytes` are a convenience in the browser.
5. **Show what you cleaned, not what you received.** In Angular that means `bypassSecurityTrustHtml` on the
   cleaned copy only, or a frame with `sandbox=""`. See [Showing a page](saved-page.md#showing-a-page).
6. **Replace variables safely.** A variable is plain text in the HTML (`{{first_name}}`). Escape the value you
   put in its place, or a name with a `<` in it becomes HTML.
7. **Decide who may use your own elements.** An element's settings are `data-` attributes that anyone can edit
   in what they send. If your server draws something from them, check them as you check any input.

## A strict Content-Security-Policy

Version 0.1 has not been tried under a strict Content-Security-Policy. What is known:

- The editors write `style` attributes, and the builder puts `<style>` elements in the frame of the page. A
  policy that forbids inline styles will get in the way.
- The page engine and the cleaner are loaded as ordinary chunks of your own app, from your own address.
- Pictures are shown from the addresses people choose: `img-src` has to allow them, and `data:` when you give no
  `upload`.

## Reporting a problem

Report a security problem in private, as [SECURITY.md](../SECURITY.md) says, not in a public issue.
