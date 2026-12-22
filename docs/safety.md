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
- With `videos()`, a frame is only kept when its address is the player of one of the part's sites, written the
  way that site's `frame` writes it. Any other `<iframe>` is dropped. A video file follows
  `videos({ accepts })`.
- `<edna-text-view>` and `cleanText` hold HTML to the same rules, with no editor: what they show or give back
  is what an editor with that profile would keep.

### The builder

- A page that is opened is cleaned with [DOMPurify](https://github.com/cure53/DOMPurify): scripts, event
  attributes and addresses that run something are taken out. Forms and their controls (`form`, `input`,
  `textarea`, `select`, `button`) and `name` attributes are taken out too.
- **A frame is taken out unless it is the player of a video**: an `<iframe>` whose address is exactly what the
  video element writes for YouTube (`https://www.youtube-nocookie.com/embed/…`) or Vimeo
  (`https://player.vimeo.com/video/…`). `srcdoc` is always taken off.
- **The one form on a page is the one [`formElement()`](builder-setup.md#a-form-formelement) draws**, when your
  setup has it. It is made from a template of EdnaWiz, with every word of the person written as text, and it is
  drawn again from its settings each time a page is opened. A form written into the stored HTML is taken out
  like any other. It is sent only to an address your setup accepts: within your site, unless you say otherwise.
- **A tag nobody knows is taken out, unless it is the web component of one of your own elements**
  (`component: { tag }`). Its attributes are kept, except any that start with `on`. Its script is the one your
  setup names: nothing in a page can name another.
- The `project` is cleaned the same way, thing by thing. A project is kept by your app, and what is kept
  somewhere can be tampered with.
- `@import` is dropped from the CSS of a page that is opened, and what would end the `<style>` it is put in is
  written so that it does not.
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
   address you accept. **A Node server can use the text editor's own rules**: see
   [`cleanText`](rich-text.md#the-cleaner-by-itself-cleantextprofile-html) for a text, and
   [`cleanPage`](#a-page-cleanpagepage-setup) for a page. For a text with pictures, tables and columns, that
   also means the elements `figure`, `figcaption`, `picture` and `source`, and the attributes `srcset`, `type`,
   `media`, `sizes`, `role` and `data-columns`. A page may also have `data-edna-…` on its things.
2. **Clean the CSS of a page too.** A stylesheet can fetch addresses (`url(…)`, `@import`) and cover a page with
   something else. Allow what the builder writes: rules for ids, the page's own table and link rules, media
   queries by width, and the CSS of your own elements, which you can add yourself instead of trusting the copy in
   the page. `cleanPage` takes out what loads another stylesheet and what could end a `<style>`; it does not
   judge the addresses in `url(…)` or what a rule makes a page look like.
3. **Keep the builder's own `html`, `css` and `project` apart from the cleaned copy**, so the project still
   belongs to them. See [The saved page](saved-page.md#store-all-three-as-they-are). What the builder opens is
   cleaned by the builder again. With `cleanPage` one copy is enough: a page the builder wrote comes back from
   it as it was.
4. **Check uploads on your server**: the kind of the file by what is in it, its size, and who may store it.
   `types` and `maxBytes` are a convenience in the browser.
5. **Show what you cleaned, not what you received.** In Angular that means `bypassSecurityTrustHtml` on the
   cleaned copy only, or a frame with `sandbox=""`. See [Showing a page](saved-page.md#showing-a-page).
6. **Replace variables safely.** A variable is plain text in the HTML (`{{first_name}}`). Escape the value you
   put in its place, or a name with a `<` in it becomes HTML.
7. **Protect what receives a form.** A form on a page is sent by the reader's browser to your address, with
   whatever the reader, or a robot, puts in it. Check every field, and protect the address against forged
   requests.
8. **Decide who may use your own elements.** An element's settings are `data-` attributes that anyone can edit
   in what they send. If your server draws something from them, check them as you check any input.

## A page: `cleanPage(page, setup)`

```ts
import './edna-node'; // a window and a document for Node: see below
import { cleanPage } from 'ednawiz/builder';

// Where a page is saved. SETUP is the setup your builder has.
const kept = await cleanPage({ html: body.html, css: body.css, project: body.project }, SETUP);
// Store kept.html, kept.css and kept.project. Show kept.html with kept.css.
```

What the builder would keep of a page when it opens it, with no builder made:

- From the HTML: scripts, event attributes, addresses that run something, forms and their controls, `name`
  attributes, frames that are not the player of a video, and tags nobody knows. `<style>` elements are taken
  out of the HTML and put with the CSS.
- From the CSS: `@import`, and the old ways a stylesheet could run something. What would end the `<style>` the
  CSS is put in is written so that it does not. The rules themselves are kept.
- **A page the builder wrote comes back letter for letter**, so its `project` still opens it exactly, and one
  copy is enough to keep. A page that was changed on its way comes back cleaned, and the builder then reads its
  HTML, as it does for [any page whose project is not its own](builder.md#the-page).
- **Give it the setup your builder has.** Its elements say which tags of your own are let through, and
  [the form](builder-setup.md#a-form-formelement) is drawn again from its settings, with your rule for where it
  may be sent. With no setup it uses `pageSetup()`, which has no form: a form is then taken out.
- The `project` is given back as it was. Nothing reads it but the builder, which cleans it thing by thing when
  it opens the page.
- It answers with a promise, because it loads its cleaner ([DOMPurify](https://github.com/cure53/DOMPurify))
  when it is first used.

It needs a `window` and a `document`. A browser has them. On a Node server, with
[jsdom](https://github.com/jsdom/jsdom):

```ts
// edna-node.ts: imported once, before anything of EdnaWiz.
import '@angular/compiler'; // outside an Angular build, an Angular library is compiled as it loads
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('');
Object.assign(globalThis, { window, document: window.document });
```

A server that is not Node cleans with a tool of its own language, set as the list above says.

## Videos

A video of YouTube or Vimeo is a frame of another site in your page. That site's script runs **inside the
frame**, not in your page, and it can set its own cookies there when the video plays. Three things are yours:

1. **Your server's cleaner** has to let `<iframe>` through for those addresses and no others, with `src`, `title`,
   `allow`, `allowfullscreen`, `loading`, `referrerpolicy` and `style`. Check the address with a whole match, not
   with "starts with": `https://www.youtube-nocookie.com.example.org/` starts the same way.
2. **A Content-Security-Policy** needs `frame-src https://www.youtube-nocookie.com https://player.vimeo.com`.
3. **Whether your readers must be asked first** is a question of the law where they live. EdnaWiz writes the
   address of YouTube that sets no cookie until the video is played, and loads nothing in the editor until
   somebody presses play.

## Working together, comments and changes

- With `together()`, what an editor receives from your server is put into the text as it comes. **Your server is
  what decides who may send changes for a text**, and it should hand on only what it took from somebody who may.
  A change cannot bring in what the profile has no part for: it is read with the profile, like everything else.
- The names of people (`others`, `author`) and the words of comments are shown as plain text.
- `<ins>`, `<del>` and `data-comment` are in the stored HTML while a text is reviewed. Your server's cleaner has
  to allow them (`ins`, `del`, `data-by`, `datetime`, `data-comment`) for texts that use those parts, and readers
  should get `acceptChanges(html)` and `withoutComments(html)`.

## A strict Content-Security-Policy

Version 0.1 has not been tried under a strict Content-Security-Policy. What is known:

- The editors write `style` attributes, and the builder puts `<style>` elements in the frame of the page. A
  policy that forbids inline styles will get in the way.
- The page engine and the cleaner are loaded as ordinary chunks of your own app, from your own address.
- Pictures are shown from the addresses people choose: `img-src` has to allow them, and `data:` when you give no
  `upload`.
- Fonts of `webFonts` need `font-src`, videos need `frame-src` and `media-src`, and the script of a web
  component of yours is loaded into the builder's page from the address you gave (`script-src`).

## Reporting a problem

Report a security problem in private, as [SECURITY.md](../SECURITY.md) says, not in a public issue.
