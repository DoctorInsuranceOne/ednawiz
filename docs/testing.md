# Tests of your own

`ednawiz/testing` is for the tests of **your** app: what your profile keeps of some HTML, what a part of your own
writes, and screens that hold an editor. It runs where there is no browser, as in jsdom.

```ts
import { ednaJsdom, ednaTextBench } from 'ednawiz/testing';
```

It is a development tool. Import it from test files only: it is not made to be part of an app.

## Setting up: `ednaJsdom()`

jsdom draws nothing, so it has no boxes to answer with, and it has neither the browser's popover nor its
`<dialog>`. `ednaJsdom()` gives it what the editors ask for. Call it once, in the file that sets your tests up:

```ts
// src/test-setup.ts (Vitest: `setupFiles`; Jest: `setupFilesAfterEach`)
import { ednaJsdom } from 'ednawiz/testing';

ednaJsdom();
```

In a real browser it changes nothing that is there already.

## A profile without a browser: `ednaTextBench(profile, html)`

A text editor with nothing around it: no toolbar, no component, no Angular.

```ts
import { ednaTextBench } from 'ednawiz/testing';
import { ENTRY } from './entry-profile';

it('keeps a link to one of our pages, and no other', () => {
  const bench = ednaTextBench(ENTRY, '<p><a href="/about">About</a> <a href="javascript:x()">x</a></p>');
  expect(bench.html()).toBe('<p><a href="/about">About</a> x</p>');
  bench.destroy();
});

it('makes a heading of a line', async () => {
  const bench = ednaTextBench(ENTRY, '<p>Opening hours</p>');
  expect(await bench.find('Opening hours').use('block', 'h2')).toBeNull();
  expect(bench.html()).toBe('<h2>Opening hours</h2>');
});

it('says why a link cannot be made', async () => {
  const bench = ednaTextBench(ENTRY, '<p>Read more</p>');
  expect(await bench.find('Read more').use('link', { href: 'javascript:x()' })).toBe(
    'This address cannot be used here.',
  );
});
```

| | What it does |
| --- | --- |
| `html()` | The HTML the editor would give back now |
| `open(html)` | Opens other HTML |
| `find(words, where?)` | Selects the first place these words stand in. `'after'` or `'before'` puts the cursor there |
| `select(from, to?)` | Selects from one place to another, counted as ProseMirror counts them |
| `press(kind, number?)` | Presses on a whole thing: `'image'`, `'video'`, `'horizontalRule'`. The first one, or the one with this number |
| `type(text)` | Types where the cursor is, in the place of what is selected |
| `key(name)` | Presses a key: `'Enter'`, `'Backspace'`, `'Delete'`, `'Tab'` |
| `use(tool, value?)` | Uses a tool of the profile, by its id. A promise of what the tool said when it could not do it, as the person would read it, or `null` |
| `active(tool)` | True while this tool is drawn as pressed |
| `problems` | Every sentence the editor showed as a problem, in order |
| `editor` | The Tiptap editor underneath |
| `destroy()` | Ends it |

Every method but `html`, `use`, `active` and `destroy` gives the bench back, so they chain.

What `use` takes as its value, by the kind of the tool:

| Kind | Value |
| --- | --- |
| A button | None |
| A select, a colour, a list | The value, the colour (`null` for none), or the id of the item |
| A file | A `File` |
| A form | An object with a value for each field: `{ href: '/about' }`. A `File` for a form that takes one. `null` presses its Remove |
| A grid | `{ rows, columns }` |
| An action of a form | `use('findReplace.all', { find: 'tea', with: 'coffee' })`: the tool's id, a dot and the action's id |

`cleanText(profile, html)`, from `ednawiz/rich-text`, is the short way when all a test asks is what a profile
keeps. See [Showing the HTML](rich-text.md#the-cleaner-by-itself-cleantextprofile-html). For a page,
`await cleanPage(page, setup)`, from `ednawiz/builder`, says what the builder keeps of it: see
[Safety](safety.md#a-page-cleanpagepage-setup). Both run in a jsdom test as they are.

## A screen that holds an editor

With `ednaJsdom()` called, the real `<edna-rich-text>` starts in a jsdom test: it opens a text, takes what is
typed into its Tiptap editor, and emits `valueChange`. What jsdom cannot do is draw, so nothing that depends on
where things are works there: dragging, the tools beside a picture, the builder's page.

For a test that is about your screen and not about the editor, put something simple in the editor's place:

```ts
@Component({ selector: 'edna-rich-text', template: '' })
class TextStub {
  readonly value = model('');
  readonly profile = input<unknown>();
  readonly label = input('');
  readonly labels = input<Record<string, string>>({});
  readonly placeholder = input('');
  readonly readonly = input(false);
}

TestBed.overrideComponent(NoteEditor, {
  remove: { imports: [EdnaRichText] },
  add: { imports: [TextStub] },
});

// In the test: what the person "wrote".
fixture.debugElement.query(By.directive(TextStub)).componentInstance.value.set('<p>Hello</p>');
```

A model's `set` emits `valueChange`, as the real editor does when a person writes.

**The builder needs a real browser.** Its page is laid out by the browser, in a frame. Test your screen with a
stub of `<edna-builder>` made the same way (`page = model<EdnaPage>({ html: '' })`), and the builder itself in
tests that run in a browser (Playwright, the browser mode of Vitest). There, the text is the element with the
class `edna-text`, and the page of a builder is in a frame: reach it through the frame's document.

## A translation that is complete

```ts
import { missingLabels } from 'ednawiz';
import { builderLabels } from 'ednawiz/builder';
import { SETUP } from './page-setup';
import { DUTCH } from './edna-dutch';

it('has every word of the builder in Dutch', () => {
  expect(missingLabels(builderLabels(SETUP), DUTCH)).toEqual([]);
});
```

See [Labels](labels.md).
