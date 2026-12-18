# Labels: other languages, other words

Every word EdnaWiz shows is a **label** with a **key**. The words are in English until you give others.

## Where the words come from

For each key, the first of these that has it wins:

1. The editor's own `[labels]` input.
2. `provideEdnaWiz({ labels })`, for the whole app.
3. English.

A key that is missing stays in English, so a translation can be done a part at a time.

```ts
import { provideEdnaWiz } from 'ednawiz';
import { SPANISH } from './edna-spanish';

bootstrapApplication(App, { providers: [provideEdnaWiz({ labels: SPANISH })] });
```

```html
<!-- For one editor, and it may change while the editor is open. -->
<edna-rich-text [(value)]="html" [labels]="spanish() ? SPANISH : {}" />
<edna-builder [(page)]="page" [labels]="words" />
```

Labels are plain text. They are never read as HTML.

## The whole list

Two functions give every label an editor can show, by key, in English. They are the list to translate:

```ts
import { textLabels, fullTextProfile } from 'ednawiz/rich-text';
import { builderLabels, pageSetup } from 'ednawiz/builder';

textLabels(fullTextProfile()); // { bold: 'Bold', 'link.href': 'Address', … }
builderLabels(pageSetup());    // the builder's, with those of its texts, blocks, widths and settings
```

Give them **your** profile and **your** setup: the list has the labels of your own parts, blocks, elements and
widths too. To get a file to translate, print it once while developing:

```ts
console.log(JSON.stringify(builderLabels(SETUP), null, 2));
```

The demo in the repository has a Spanish translation to start from: `projects/demo/src/app/spanish.ts`.

## How keys are made

### The text editor

| What | Key | Example |
| --- | --- | --- |
| A tool | Its `id` | `bold`, `link`, `table`, `textColor` |
| An option of a list | The tool's `id`, a dot, the option's `value` | `textSize.18px`, `block.h2`, `imageWidth.50%` |
| The option with an empty value | The tool's `id` and `.none` | `font.none`, `textSize.none`, `lineSpacing.none` |
| A box of a form | The tool's `id`, a dot, the field's `name` | `link.href`, `image.src` |
| The file button of a form | The tool's `id` and `.file` | `image.file` |
| The button for your own pictures | The tool's `id` and `.library` | `image.library` |
| A sentence of a part | As the part names it | `link.empty`, `link.refused`, `image.empty`, `image.captionHere`, `pageBreakHere`, `variableUnknown`, `variableBlocks`, `gripTitle` |
| The toolbar itself | | `toolbar`, `toolbarBeside`, `apply`, `remove`, `noColor`, `otherColor`, `find`, `findNothing`, `undo`, `redo` |
| Pictures | | `image.type`, `image.size`, `image.failed`, `image.refused`, and `pictures`, `pictures.open` … (see [Pictures](pictures.md)) |

The labels of a variable are yours already: `variables({ list })` takes them in the person's language.

### The builder

Every key of the builder starts with `page.`. The texts on a page use the keys of the text editor.

| What | Key | Example |
| --- | --- | --- |
| A word of the builder | `page.` and its name | `page.undo`, `page.blocks`, `page.layers`, `page.settings`, `page.freely`, `page.delete` |
| A sentence | `page.say.` and its name | `page.say.loading`, `page.say.address`, `page.say.unknownElement` |
| A width | `page.width.` and its `id` | `page.width.desktop`, `page.width.phone` |
| A block, and an element of your own | `page.block.` and its `id` | `page.block.columns2`, `page.block.price` |
| A group of blocks | `page.group.` and the group | `page.group.layout`, `page.group.basic`, `page.group.ready`, `page.group.ours` |
| A kind of thing | `page.kind.` and the kind | `page.kind.section`, `page.kind.box`, `page.kind.picture` |
| A group of settings | `page.sets.` and its id | `page.sets.content`, `page.sets.place`, `page.sets.text`, `page.sets.size`, `page.sets.look`, `page.sets.padding`, `page.sets.margin` |
| A setting | `page.set.` and its id | `page.set.background`, `page.set.href`, `page.set.fontSize` |
| An option of a setting | The setting's key, a dot, the option's `value` (`none` when empty) | `page.set.lines.1px 0`, `page.set.align.center` |
| A setting of your own element | `page.set.element.`, the element's `id`, a dot, the setting's `name` | `page.set.element.price.title` |
| An option of that setting | The same, a dot, the option's `value` | `page.set.element.price.edge.dashed` |

The names of fonts have no keys: they are the same in every language.

## Your own blocks, elements and parts

The `label` you write on a block, an element, a setting, a width or a tool is its English. Translate it like any
other, by its key:

```ts
const PRICE: EdnaElement = {
  id: 'price',
  label: 'Price',
  group: 'ours',
  settings: [{ name: 'title', label: 'What it is for' }],
  render: (set) => ednaHtml`<h3>${set['title']}</h3>`,
};

export const SPANISH = {
  'page.block.price': 'Precio',
  'page.group.ours': 'Nuestros',
  'page.set.element.price.title': 'Para qué es',
};
```

A group of your own has no English name of its own: give `page.group.<your group>` in the labels, in English too,
or its id is shown.

## Renaming something

Labels are also how a word is changed in English:

```ts
provideEdnaWiz({ labels: { 'page.block.opening': 'Hero', 'page.freely': 'Anywhere' } });
```

## What is not a label

- What people wrote: the text, the page, the names and descriptions of your pictures, the labels of your
  variables. They come from you as they are.
- The message of an error you reject with, in `upload` and `library`. Write it in the person's language.
- The direction of writing. Version 0.1 has not been tried in a right-to-left language.
