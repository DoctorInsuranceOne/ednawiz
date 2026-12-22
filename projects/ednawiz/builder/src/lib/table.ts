import { type Style, parseStyle, short, writeStyle } from './css';
import type { StyleOf } from './read';

/*
 * A table on a page is a `div` with the table in it. The looks of its cells are set once, on the `div`, as
 * CSS variables: `tableCss` is what makes them count. The `div` also lets a table that is wider than a phone
 * be slid sideways, without moving the page.
 */

/** The class of the tables that have their looks from the variables. */
export const TABLE = 'edna-table';

/** What can be set for a whole table, and what it is when nothing is set. */
export const CELLS = {
  /** The lines around each cell, as a `border-width`. There are none at the edge: that is the border. */
  lines: '--edna-lines',
  lineColor: '--edna-line',
  /** The room in each cell. At its sides there is half as much again. */
  room: '--edna-cell',
  head: '--edna-head',
  headText: '--edna-head-text',
  stripe: '--edna-stripe',
  /** A column never gets narrower than this, nor than its longest word: the table slides sideways. */
  least: '--edna-column',
} as const;

/** The looks of a new table. */
export const TABLE_LOOKS: Style = {
  'overflow-x': 'auto',
  'border-width': '1px',
  'border-style': 'solid',
  'border-color': '#cbd5e1',
  'border-radius': '10px',
  [CELLS.lines]: '1px 0',
  [CELLS.lineColor]: '#e2e8f0',
  [CELLS.room]: '10px',
  [CELLS.head]: '#f1f5f9',
  [CELLS.least]: '90px',
};

/** What every page with a table needs. A style written on a cell still wins. */
export function tableCss(root: string): string {
  const table = `:where(${root}) .${TABLE}`;
  const room = `var(${CELLS.room},8px)`;
  return (
    // Not a fixed layout: that would give a column its share and break its words.
    `${table}{width:100%;border-collapse:collapse}` +
    // As high as a line, also with nothing in it.
    `${table} :is(td,th){min-width:var(${CELLS.least},0);height:calc(1.5em + 2*${room});padding:${room} calc(1.5*${room});` +
    `border:0 solid var(${CELLS.lineColor},#cbd5e1);border-width:var(${CELLS.lines},1px);` +
    `vertical-align:top;text-align:inherit;overflow-wrap:break-word}` +
    `${table} th{background-color:var(${CELLS.head},transparent);color:var(${CELLS.headText},inherit);font-weight:600}` +
    `${table} tr:nth-child(odd) td{background-color:var(${CELLS.stripe},transparent)}` +
    `${table} tr:first-child>*{border-top-width:0}` +
    `${table} tr:last-child>*{border-bottom-width:0}` +
    `${table} tr>:first-child{border-left-width:0}` +
    `${table} tr>:last-child{border-right-width:0}`
  );
}

// Its HTML -------------------------------------------------------------------------------------------

/** The table of some HTML, in a page of its own where nothing runs. */
export function tableOf(html: string): HTMLTableElement | null {
  const page = globalThis.document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  return page.querySelector('table');
}

type Cell = HTMLTableCellElement;

/**
 * Goes over the cells with the column each one starts at: a joined cell covers more than one, in its own
 * row and in those under it. Answers with how many columns there are.
 */
export function eachCell(
  table: HTMLTableElement,
  visit: (cell: Cell, column: number, row: number) => void = () => undefined,
): number {
  const covered: number[] = []; // for each column, the first row that is not covered from above
  Array.from(table.rows).forEach((row, at) => {
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      while ((covered[column] ?? 0) > at) column++;
      visit(cell, column, at);
      for (let each = 0; each < cell.colSpan; each++) covered[column++] = at + cell.rowSpan;
    }
  });
  return covered.length;
}

/** How wide each column is, as parts of the whole, or null when nothing is said. */
export function readWidths(table: HTMLTableElement): number[] | null {
  const widths = Array.from(table.querySelectorAll('col'), (each) =>
    parseFloat(each.style.width || (each.getAttribute('width') ?? '')),
  );
  return widths.length === eachCell(table) && widths.every((width) => width > 0) ? widths : null;
}

export function writeWidths(table: HTMLTableElement, widths: readonly number[]): void {
  table.querySelectorAll('colgroup').forEach((each) => each.remove());
  const whole = widths.reduce((sum, width) => sum + width, 0);
  const group = table.ownerDocument.createElement('colgroup');
  for (const width of widths) {
    const column = table.ownerDocument.createElement('col');
    column.style.width = `${short((100 * width) / whole)}%`;
    group.append(column);
  }
  table.prepend(group);
}

/**
 * Makes it one of ours: its class, and the widths of its columns. They are always said, also when they are
 * all the same: otherwise the one with the most words would be the widest.
 */
export function finishTable(
  table: HTMLTableElement,
  widths: readonly number[] | null,
  count = eachCell(table),
): void {
  for (const { name } of Array.from(table.attributes)) table.removeAttribute(name);
  table.className = TABLE;
  writeWidths(table, widths ?? Array<number>(count).fill(1));
}

/** The same table with other widths. */
export function withWidths(html: string, widths: readonly number[]): string {
  const table = tableOf(html);
  if (!table) return html;
  finishTable(table, widths);
  return table.outerHTML;
}

/**
 * Where the columns start and end, in the window the table is drawn in. One that no cell starts at, because
 * they are all joined over it, has no place.
 */
export function edgesOf(table: HTMLTableElement): (number | undefined)[] {
  const edges: (number | undefined)[] = [];
  const count = eachCell(table, (cell, column) => {
    const { left, right } = cell.getBoundingClientRect();
    edges[column] ??= left;
    edges[column + cell.colSpan] ??= right;
  });
  return Array.from({ length: count + 1 }, (_each, index) => edges[index]);
}

/** Where something can be taken to make two columns of a table wider or narrower: between this one and the next. */
export interface Edge {
  readonly column: number;
  readonly left: number;
}

/** The lines between the columns that can be seen: a wide table may be partly slid away. */
export function linesBetween(table: HTMLTableElement): Edge[] {
  const { left: from, right: to } = (table.parentElement ?? table).getBoundingClientRect();
  return edgesOf(table)
    .slice(1, -1)
    .flatMap((left, column) =>
      left !== undefined && left > from + 4 && left < to - 4 ? [{ column, left }] : [],
    );
}

/** How wide the columns are on the screen, or null when the table is not drawn. */
export function drawnWidths(table: HTMLTableElement): number[] | null {
  const edges = edgesOf(table);
  const widths: number[] = [];
  let from = 0;
  for (let to = 1; to < edges.length; to++) {
    if (edges[to] === undefined) continue;
    // Columns that cannot be told apart share what they cover.
    const each = (edges[to]! - edges[from]!) / (to - from);
    for (; from < to; from++) widths.push(each);
  }
  return widths.length === edges.length - 1 && widths.every((width) => width > 0) ? widths : null;
}

// Headers --------------------------------------------------------------------------------------------

/** The cells of the first row, or the first one of every row. */
function edge(table: HTMLTableElement, which: 'row' | 'column'): Cell[] {
  const cells: Cell[] = [];
  eachCell(table, (cell, column, row) => {
    if ((which === 'row' ? row : column) === 0) cells.push(cell);
  });
  return cells;
}

export function hasHeader(html: string, which: 'row' | 'column'): boolean {
  const table = tableOf(html);
  const cells = table ? edge(table, which) : [];
  return cells.length > 0 && cells.every((cell) => cell.tagName === 'TH');
}

/** Makes headers of the first row or the first column, or cells like the others. */
export function withHeader(html: string, which: 'row' | 'column', on: boolean): string {
  const table = tableOf(html);
  if (!table) return html;
  const other = which === 'row' ? 'column' : 'row';
  const stays = !on && hasHeader(html, other) ? new Set(edge(table, other)) : new Set<Cell>();
  for (const cell of edge(table, which)) {
    if (stays.has(cell) || cell.tagName === (on ? 'TH' : 'TD')) continue;
    const made = table.ownerDocument.createElement(on ? 'th' : 'td');
    for (const { name, value } of Array.from(cell.attributes)) made.setAttribute(name, value);
    made.append(...Array.from(cell.childNodes));
    cell.replaceWith(made);
  }
  return table.outerHTML;
}

// Reading --------------------------------------------------------------------------------------------

/** What a table made elsewhere may hold to be written in here. Any other is kept whole. */
const NOT_WRITTEN =
  'table, caption, svg, video, audio, iframe, object, embed, canvas, hr, pre, div, section';
/** A picture in a cell, with what may be around it: its other files, its caption and its link. */
const OF_A_PICTURE = 'img, picture, source, figure, figcaption';

/**
 * True for what a cell cannot be written with. A picture can: it is kept as a picture in a text is, with
 * its address, what it shows, its width, its place, its link, its other files and its caption.
 */
function staysWhole(table: HTMLTableElement): boolean {
  return Array.from(table.querySelectorAll(`${NOT_WRITTEN}, [id], [class]`)).some((each) => {
    if (each.matches(NOT_WRITTEN)) return true;
    const aroundOne =
      each.tagName === 'A' && !!each.querySelector('img') && !each.textContent?.trim();
    return !each.matches(OF_A_PICTURE) && !aroundOne;
  });
}

/** A table that is taken, with the looks that go on the `div` around it. */
export interface TableRead {
  readonly html: string;
  readonly style: Style;
}

const SEE_THROUGH = /^$|transparent|^rgba\(0, 0, 0, 0\)$/;

/**
 * Reads a table. Ours is taken as it is. One made elsewhere is taken when its cells all look alike: their
 * looks become those of the whole table. Null when it has to be kept whole, as it is.
 */
export function readTable(
  element: HTMLTableElement,
  styleOf: StyleOf,
  plain: boolean,
): TableRead | null {
  if (element.classList.contains(TABLE)) {
    const table = element.cloneNode(true) as HTMLTableElement;
    finishTable(table, readWidths(table));
    return { html: table.outerHTML, style: {} };
  }
  if (staysWhole(element) || element.id || element.className) {
    return null;
  }
  const cells = Array.from(element.querySelectorAll<Cell>('td, th'));
  if (!cells.length) return null;
  const look = (cell: Cell) => {
    const style = styleOf(cell);
    const get = (name: string) => style.getPropertyValue(name);
    const line = (side: string) =>
      /^$|none|hidden/.test(get(`border-${side}-style`)) ? '' : get(`border-${side}-width`);
    return {
      room: get('padding-top'),
      sides: get('padding-left'),
      across: line('top') || line('bottom'),
      down: line('left') || line('right'),
      color: get(`border-${line('top') ? 'top' : 'bottom'}-color`),
    };
  };
  const first = look(cells[0]!);
  const said = JSON.stringify(first);
  if (cells.some((cell) => JSON.stringify(look(cell)) !== said)) return null;

  const table = element.cloneNode(true) as HTMLTableElement;
  const head = cells.find((cell) => cell.tagName === 'TH');
  const ground = head ? styleOf(head).getPropertyValue('background-color') : '';
  for (const cell of Array.from(table.querySelectorAll<Cell>('td, th'))) plainCell(cell, ground);
  finishTable(table, readWidths(element) ?? drawnWidths(element));

  const { room, across, down, color } = first;
  const around = aroundOf(element);
  if (plain && !room && !across && !down && SEE_THROUGH.test(ground)) {
    return { html: table.outerHTML, style: { ...TABLE_LOOKS, ...around } }; // it says nothing of its looks
  }
  return {
    html: table.outerHTML,
    style: {
      'overflow-x': 'auto',
      ...(across && down
        ? { 'border-width': across, 'border-style': 'solid', 'border-color': color || '#cbd5e1' }
        : {}),
      [CELLS.lines]: linesOf(across, down),
      ...(color ? { [CELLS.lineColor]: color } : {}),
      [CELLS.room]: room || '1px',
      ...(SEE_THROUGH.test(ground) ? {} : { [CELLS.head]: ground }),
      ...around,
    },
  };
}

/** Leaves on a cell only what is its own, and not what the table says for all of them. */
function plainCell(cell: Cell, ground: string): void {
  const isHead = cell.tagName === 'TH';
  const { backgroundColor } = cell.style;
  const asAll: Readonly<Record<string, boolean>> = {
    'vertical-align': cell.style.verticalAlign === 'top',
    'text-align': isHead && cell.style.textAlign === 'left',
    'background-color': isHead && backgroundColor === ground,
  };
  const color = cell.getAttribute('bgcolor');
  const stands = cell.getAttribute('valign');
  const own: Style = {
    ...(color ? { 'background-color': color } : {}),
    ...(stands && stands !== 'top' ? { 'vertical-align': stands } : {}),
    ...Object.fromEntries(
      Object.entries(parseStyle(cell.getAttribute('style') ?? '')).filter(
        ([name]) => !asAll[name] && !/^(padding|border|width|height)/.test(name),
      ),
    ),
  };
  for (const name of ['style', 'width', 'height', 'bgcolor', 'valign']) cell.removeAttribute(name);
  if (Object.keys(own).length) cell.setAttribute('style', writeStyle(own));
}

/** Said as the settings say it. */
function linesOf(across: string, down: string): string {
  if (across === down) return across || '0px';
  return `${across || '0'} ${down || '0'}`;
}

/** What is written on the table itself, such as its width and its letters, for the `div` around it. */
function aroundOf(table: HTMLTableElement): Style {
  const { width: wide = '', ...style } = { ...parseStyle(table.getAttribute('style') ?? '') };
  for (const name of [
    'border-collapse',
    'border-spacing',
    'table-layout',
    'min-width',
    'display',
  ]) {
    delete (style as Record<string, string>)[name];
  }
  const width = wide || (table.getAttribute('width') ?? '');
  if (!width || width === '100%' || width === 'auto') return style;
  return { ...style, width: /^\d+$/.test(width) ? `${width}px` : width, 'max-width': '100%' };
}
