# Getting started

## Install

```sh
npm install ednawiz
```

`ednawiz` needs `@angular/core` and `@angular/common` 21.2 or later (up to 23). Everything else comes with it.
There is no stylesheet, no provider and no asset to add.

## The text editor

```ts
import { Component, signal } from '@angular/core';
import { EdnaRichText } from 'ednawiz/rich-text';

@Component({
  selector: 'app-letter',
  imports: [EdnaRichText],
  template: `<edna-rich-text label="Letter" placeholder="Write the letter" [(value)]="html" />`,
})
export class Letter {
  readonly html = signal('<p>Dear Ana,</p>');
}
```

`html` now follows what the person writes. See [The text editor](rich-text.md).

## The page builder

```ts
import { Component, signal } from '@angular/core';
import { EdnaBuilder, type EdnaPage } from 'ednawiz/builder';

@Component({
  selector: 'app-page',
  imports: [EdnaBuilder],
  template: `<edna-builder [(page)]="page" style="height: 100vh" />`,
})
export class Page {
  readonly page = signal<EdnaPage>({ html: '' });
}
```

The builder needs a height: it is 640 pixels high unless you say otherwise, with `style`, a class of your own, or
`--edna-builder-height`. See [The page builder](builder.md).

## Load it only where it is used

| What | Compressed size | When it is downloaded |
| --- | --- | --- |
| `ednawiz/rich-text` | about 175 KB | With the code that imports it |
| `ednawiz/builder` | about 210 KB, the text editor included | With the code that imports it |
| The page engine (GrapesJS) | about 300 KB | By itself, when the first builder is drawn |
| The cleaner (DOMPurify) | about 10 KB | By itself, when the first builder is drawn |

Put a screen that has an editor behind a lazy route, or defer the editor:

```html
@defer {
  <edna-rich-text [(value)]="html" />
} @placeholder {
  <p>Opening the editor…</p>
}
```

`@defer` only keeps code out of the first download while nothing else in that file uses the same entry point. A
profile does (`links()`, `textStyle()` and the others come from `ednawiz/rich-text`). So with a profile, put the
editor and its profile in a component of their own and defer that component:

```ts
// letter-editor.ts: everything that touches ednawiz/rich-text is here
import { Component, model } from '@angular/core';
import { EdnaRichText, type EdnaTextProfile, links, lists, textStyle } from 'ednawiz/rich-text';

const PROFILE: EdnaTextProfile = { parts: [textStyle(), lists(), links()] };

@Component({
  selector: 'app-letter-editor',
  imports: [EdnaRichText],
  template: `<edna-rich-text [(value)]="value" [profile]="profile" />`,
})
export class LetterEditor {
  readonly value = model('');
  protected readonly profile = PROFILE;
}
```

```html
@defer {
  <app-letter-editor [(value)]="html" />
}
```

## A profile and a setup are constants

This is the mistake that is easiest to make:

```ts
// Wrong: a new object on every change detection. The text editor starts again each time,
// and loses the cursor and what could be undone.
get profile() { return { parts: [textStyle(), links()] }; }
```

```ts
// Right: made once.
protected readonly profile: EdnaTextProfile = { parts: [textStyle(), links()] };
```

- `[profile]` of `<edna-rich-text>`: a new object restarts the editor. The text stays, the cursor and the history
  do not.
- `[setup]` of `<edna-builder>`: read once, when the builder starts. A later change does nothing. To build with
  another setup, make the builder again (an `@if`, or a `@for` with one item tracked by a key).
- `[labels]` of both: may change at any time, and the words follow.

## Server rendering and hydration

Nothing has to be done. On a server the components render their frame (the toolbar, the list of blocks) and no
text or page: the engines start in `afterNextRender`, which only runs in a browser. `editor()` of the text editor
is `null` on the server and until it is drawn.

The text and the page are therefore **not** in the HTML the server sends. An editor is for editing. To show what
was made to readers and to search engines, show the HTML itself.

## With and without zone.js

Both work. The components are `OnPush`, keep their state in signals, and ask for nothing from the zone.

## Forms

The editors are not form controls: there is no `ControlValueAccessor`. `value` and `page` are model inputs, which
bind in two directions to a signal. With a reactive form, bind by hand:

```html
<edna-rich-text
  [value]="form.controls.body.value"
  (valueChange)="form.controls.body.setValue($event); form.controls.body.markAsDirty()"
/>
```

`valueChange` is emitted only for what the person did, so marking the control as dirty there is exact. More in
[Recipes](recipes.md).

## For the whole app

```ts
import { provideEdnaWiz } from 'ednawiz';

bootstrapApplication(App, {
  providers: [provideEdnaWiz({ labels: { bold: 'Negrita', italic: 'Cursiva' } })],
});
```

`provideEdnaWiz` sets the words of every editor in the app. It is the only app-wide setting, and it is optional.
An editor's own `[labels]` win over it. See [Labels](labels.md).

## Run the demo

The repository has a demo of everything described here:

```sh
git clone https://github.com/<owner>/ednawiz.git   # the address is in the package.json of the package
cd ednawiz
npm install
npm start        # http://localhost:4200
```

Its sources, in `projects/demo/src/app`, are working examples: a builder with elements of its own and a picture
library (`garden.ts`, `page.ts`), text editors with different profiles (`samples.ts`, `text.ts`), and a Spanish
translation (`spanish.ts`).
