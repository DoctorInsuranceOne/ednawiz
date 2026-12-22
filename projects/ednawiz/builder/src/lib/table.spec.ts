import type { Editor } from 'ednawiz/rich-text';
import { ɵstartText as startText, ɵtextHtml as textHtml } from 'ednawiz/rich-text';
import { buildPage, outline } from '../../../testing/build';
import { BLOCKS } from './blocks';
import { readBlock } from './read';
import {
  CELLS,
  TABLE,
  eachCell,
  hasHeader,
  readWidths,
  tableOf,
  withHeader,
  withWidths,
} from './table';
import { growTable, tableProfile, tableToWrite } from './table-text';
import { pageSetup } from './setup';

const cells = (html: string) =>
  Array.from(tableOf(html)!.rows, (row) =>
    Array.from(row.cells, (cell) => `${cell.tagName === 'TH' ? '*' : ''}${cell.textContent}`).join(
      '|',
    ),
  );
const widths = (html: string) =>
  Array.from(tableOf(html)!.querySelectorAll('col'), (each) => each.style.width);

const PLAIN =
  '<table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr><tr><td>3</td><td>4</td></tr></tbody></table>';
const JOINED =
  '<table><tbody><tr><td rowspan="2">a</td><td colspan="2">b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>';

describe('the HTML of a table', () => {
  it('knows the column of every cell, also beside joined ones', () => {
    const found: string[] = [];
    const count = eachCell(tableOf(JOINED)!, (cell, column, row) =>
      found.push(`${cell.textContent}${row}${column}`),
    );
    expect(count).toBe(3);
    expect(found).toEqual(['a00', 'b01', 'c11', 'd12']);
  });

  it('says how wide each column is, as a part of the whole', () => {
    const html = withWidths(PLAIN, [30, 10]);
    expect(widths(html)).toEqual(['75%', '25%']);
    expect(widths(withWidths(html, [1, 1]))).toEqual(['50%', '50%']);
    expect(readWidths(tableOf(html)!)).toEqual([75, 25]);
    expect(readWidths(tableOf(PLAIN)!)).toBeNull();
  });

  it('makes headers of a row or a column, and takes them away without touching the other', () => {
    expect(hasHeader(PLAIN, 'row')).toBe(true);
    expect(hasHeader(PLAIN, 'column')).toBe(false);
    const both = withHeader(PLAIN, 'column', true);
    expect(cells(both)).toEqual(['*A|*B', '*1|2', '*3|4']);
    expect(cells(withHeader(both, 'column', false))).toEqual(['*A|*B', '1|2', '3|4']);
    expect(cells(withHeader(both, 'row', false))).toEqual(['*A|B', '*1|2', '*3|4']);
  });

  it('keeps what a cell says about itself when it becomes a header', () => {
    const html = withHeader(JOINED, 'column', true);
    expect(html).toContain('<th rowspan="2">a</th>');
    expect(html).toContain('<td colspan="2">b</td>');
  });
});

describe('a table on the page', () => {
  const read = (html: string, css?: string) => {
    const stage = buildPage({ html: `<section><div id="in">${html}</div></section>`, css });
    const [part] = stage.inner(stage.byId('in'));
    return { stage, part: part!, kind: stage.kind(part!), style: stage.style(part!) };
  };

  it('is put there by its block, with the CSS it needs', () => {
    const block = BLOCKS.find(({ id }) => id === 'table')!;
    const [thing] = readBlock(block.html, document);
    expect(thing).toMatchObject({ kind: 'table', tag: 'div' });
    const stage = buildPage('<section><div id="in"></div></section>');
    expect(stage.save().css).not.toContain(TABLE);
    const part = stage.add(thing!, stage.byId('in'));
    const { html, css } = stage.save();
    expect(css).toContain(`.${TABLE} th{`);
    expect(css).toMatch(/--edna-lines:1px 0;/);
    expect(stage.style(part)[CELLS.room]).toBe('10px');
    expect(widths(html)).toEqual(['33.33%', '33.33%', '33.33%']);
  });

  it('opens from its own HTML and CSS as it was', () => {
    const { stage } = read(BLOCKS.find(({ id }) => id === 'table')!.html);
    const { html, css } = stage.save();
    const again = buildPage({ html, css });
    expect(outline(again)).toBe(outline(stage));
    expect(again.save().html).toBe(html);
    expect(again.save().css!.split('}').sort()).toEqual(css!.split('}').sort()); // and nothing twice
  });

  it('gets the usual looks when it says nothing about its own', () => {
    const { kind, style, stage, part } = read(PLAIN);
    expect(kind).toBe('table');
    expect(style).toMatchObject({ 'border-radius': '10px', [CELLS.lines]: '1px 0' });
    expect(cells(stage.html(part))).toEqual(['*A|*B', '1|2', '3|4']);
  });

  it('takes the looks written on every cell as those of the table', () => {
    const cell = 'padding: 6px 10px; border: 1px solid #d1d5db; vertical-align: top';
    const { kind, style, stage, part } = read(
      `<table style="width: 300px; border-collapse: collapse; font-size: 14px"><colgroup><col style="width: 200px"><col style="width: 100px"></colgroup><tbody><tr><th style="background-color: #f8f9fb; text-align: left; ${cell}">A</th><th style="background-color: #f8f9fb; text-align: left; ${cell}">B</th></tr><tr><td style="${cell}">1</td><td style="background-color: #fee2e2; ${cell}">2</td></tr></tbody></table>`,
    );
    expect(kind).toBe('table');
    expect(style).toMatchObject({
      width: '300px',
      'font-size': '14px',
      'border-width': '1px',
      [CELLS.lines]: '1px',
      [CELLS.room]: '6px',
    });
    const html = stage.html(part);
    expect(widths(html)).toEqual(['66.67%', '33.33%']);
    expect(html).toMatch(/<th>A<\/th><th>B<\/th>/);
    expect(html).toMatch(/<td>1<\/td><td style="background-color: [^"]+">2<\/td>/); // its own colour stays
  });

  it.each([
    ['holds another table', `<table><tr><td>${PLAIN}</td></tr></table>`],
    ['holds a video', '<table><tr><td><video src="a.mp4"></video></td></tr></table>'],
    ['holds a box', '<table><tr><td><div><img src="a.png"></div></td></tr></table>'],
    [
      'holds a link with a name of its own',
      '<table><tr><td><a class="go" href="/x">x</a></td></tr></table>',
    ],
    ['has classes of its own', '<table class="prices"><tr><td>1</td></tr></table>'],
    [
      'has cells that look different',
      '<table><tr><td style="padding:9px">1</td><td>2</td></tr></table>',
    ],
  ])('is kept whole when it %s', (_why, html) => {
    const { kind, stage } = read(html);
    expect(kind).toBe('other');
    expect(stage.save().html).toContain(tableOf(html)!.innerHTML);
  });
});

describe('a table with pictures in its cells', () => {
  const read = (html: string) => {
    const stage = buildPage(`<section><div id="in">${html}</div></section>`);
    const [part] = stage.inner(stage.byId('in'));
    return { stage, part: part!, kind: stage.kind(part!) };
  };
  const PICTURES =
    '<table><tbody><tr><th>Flower</th><th>Picture</th></tr>' +
    '<tr><td>Tulip</td><td><img class="thumb" id="t" src="tulip.jpg" alt="A tulip" width="120"></td></tr>' +
    '<tr><td>Rose</td><td><a class="more" href="https://example.com/rose"><picture><source srcset="rose.avif" type="image/avif"><img src="rose.jpg" alt="A rose"></picture></a></td></tr>' +
    '<tr><td>Iris</td><td><figure><img src="iris.jpg" alt="An iris"><figcaption>In May</figcaption></figure></td></tr>' +
    '</tbody></table>';

  it('is a table to write in, with its pictures where they were', () => {
    const { kind, stage, part } = read(PICTURES);
    expect(kind).toBe('table');
    const table = tableOf(stage.html(part))!;
    expect(cells(stage.html(part))).toEqual(['*Flower|*Picture', 'Tulip|', 'Rose|', 'Iris|In May']);
    expect(Array.from(table.querySelectorAll('img'), (each) => each.getAttribute('src'))).toEqual([
      'tulip.jpg',
      'rose.jpg',
      'iris.jpg',
    ]);
    expect(stage.save().html).toContain('<source srcset="rose.avif" type="image/avif">');
  });

  it('keeps each picture when the table is written in', () => {
    const { stage, part } = read(PICTURES);
    const element = document.createElement('div');
    document.body.append(element);
    const editor = startText({
      element,
      mount: true,
      profile: tableProfile(pageSetup().text),
      html: tableToWrite(stage.html(part), null),
      table: true,
      label: () => 'Table',
      words: () => ({}),
      problem: () => undefined,
      changed: () => undefined,
      moved: () => undefined,
    });
    const written = tableOf(textHtml(editor))!;
    editor.destroy();
    element.remove();
    const [tulip, rose, iris] = Array.from(written.querySelectorAll('img'));
    expect(tulip!.getAttribute('alt')).toBe('A tulip');
    expect(tulip!.getAttribute('width')).toBe('120');
    expect(rose!.closest('a')!.getAttribute('href')).toBe('https://example.com/rose');
    expect(rose!.closest('picture')!.querySelector('source')!.getAttribute('type')).toBe(
      'image/avif',
    );
    expect(iris!.closest('figure')!.querySelector('figcaption')!.textContent).toBe('In May');
  });
});

describe('writing in a table', () => {
  let editor: Editor;
  const start = (html: string) => {
    const element = document.createElement('div');
    document.body.append(element);
    editor = startText({
      element,
      mount: true,
      profile: tableProfile(pageSetup().text),
      html: tableToWrite(html, null),
      table: true,
      label: () => 'Table',
      words: () => ({}),
      problem: () => undefined,
      changed: () => undefined,
      moved: () => undefined,
    });
  };
  afterEach(() => {
    const { dom } = editor.view;
    editor.destroy();
    dom.remove();
  });

  it('gives back the same table, with its widths', () => {
    const html = withWidths(PLAIN, [3, 1]);
    start(html);
    expect(textHtml(editor)).toBe(html);
  });

  it('keeps joined cells and their widths', () => {
    const html = withWidths(JOINED, [2, 1, 1]);
    start(html);
    expect(textHtml(editor)).toBe(html);
  });

  it('adds a row, and a column of the usual width, with the cursor there', () => {
    start(withWidths(PLAIN, [3, 1]));
    growTable(editor, 'row');
    editor.commands.insertContent('new');
    expect(cells(textHtml(editor))).toEqual(['*A|*B', '1|2', '3|4', 'new|']);
    growTable(editor, 'column');
    editor.commands.insertContent('C');
    expect(cells(textHtml(editor))).toEqual(['*A|*B|*C', '1|2|', '3|4|', 'new||']);
    expect(widths(textHtml(editor))).toEqual(['50%', '16.67%', '33.33%']);
  });

  it('never ends up without its table', () => {
    start(withWidths(PLAIN, [1, 1]));
    const key = (name: string, control = false) =>
      editor.view.dom.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: name,
          ctrlKey: control,
          bubbles: true,
          cancelable: true,
        }),
      );
    editor.commands.setTextSelection(4);
    key('a', true);
    expect(editor.state.selection.empty).toBe(false);
    key('a', true);
    key('Backspace');
    expect(cells(textHtml(editor))).toEqual(['*|*', '|', '|']);
  });

  it('offers no table in the table, and no way to delete it from inside', () => {
    start(PLAIN);
    const ids = tableProfile(pageSetup().text)
      .parts.flatMap(({ tools }) => tools ?? [])
      .map(({ id }) => id);
    expect(ids).toContain('tableRows');
    expect(ids).not.toContain('table');
    expect(ids).not.toContain('tableDelete');
  });
});
