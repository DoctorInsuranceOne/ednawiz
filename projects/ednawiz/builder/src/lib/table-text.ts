import {
  type CommandProps,
  type Editor as TiptapEditor,
  type Node as TiptapNode,
} from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { CellSelection, TableMap, addColumnAfter, addRowAfter } from '@tiptap/pm/tables';
import { TextSelection } from '@tiptap/pm/state';
import type { EditorView, NodeView } from '@tiptap/pm/view';
import {
  type EdnaTextPart,
  type EdnaTextProfile,
  images,
  tables,
  ɵunwrapParagraphs as unwrapParagraphs,
} from 'ednawiz/rich-text';
import type { EdnaPictureOptions } from 'ednawiz';
import { drawnWidths, eachCell, finishTable, readWidths, tableOf } from './table';

/*
 * Writing in a table of the page. The text editor keeps the width of a column on its cells, in pixels
 * (`colwidth`). Here the numbers are parts of the whole, because a table on a page is as wide as its place.
 */

const PARTS = 10_000;

/** The same table, with the widths of its columns where the text editor looks for them. */
export function tableToWrite(html: string, drawn: HTMLTableElement | null): string {
  const table = tableOf(html);
  if (!table) return html;
  const widths = readWidths(table) ?? (drawn && drawnWidths(drawn));
  if (widths) {
    const whole = widths.reduce((sum, width) => sum + width, 0);
    const parts = widths.map((width) => Math.max(1, Math.round((PARTS * width) / whole)));
    eachCell(table, (cell, column) =>
      cell.setAttribute('colwidth', parts.slice(column, column + cell.colSpan).join(',')),
    );
  }
  table.querySelectorAll('colgroup').forEach((each) => each.remove());
  return table.outerHTML;
}

/** Columns that were added since have no width yet: they get the usual one. Null when none has. */
function evenOut(widths: readonly number[]): number[] | null {
  const said = widths.filter((width) => width > 0);
  if (!said.length) return null;
  const usual = said.reduce((sum, width) => sum + width, 0) / said.length;
  return widths.map((width) => width || usual);
}

function writtenTable(table: HTMLTableElement): void {
  const widths: number[] = [];
  const count = eachCell(table, (cell, column) => {
    const said = (cell.getAttribute('colwidth') ?? '').split(',').map(Number);
    for (let each = 0; each < cell.colSpan; each++) widths[column + each] ||= said[each] || 0;
    cell.removeAttribute('colwidth');
    unwrapParagraphs(cell);
  });
  finishTable(table, evenOut(Array.from({ length: count }, (_each, at) => widths[at] ?? 0)));
}

/** The table while it is written in, drawn as it is on the page. */
class WrittenTable implements NodeView {
  readonly dom: HTMLTableElement;
  readonly contentDOM: HTMLElement;

  constructor(
    private node: Node,
    _least: number,
    view: EditorView,
  ) {
    const page = view.dom.ownerDocument;
    this.dom = page.createElement('table');
    this.contentDOM = this.dom.appendChild(page.createElement('tbody'));
    this.draw();
  }

  update(node: Node): boolean {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.draw();
    return true;
  }

  ignoreMutation(change: { type: string; target: globalThis.Node }): boolean {
    return change.type !== 'selection' && !this.contentDOM.contains(change.target);
  }

  private draw(): void {
    const map = TableMap.get(this.node);
    const widths = Array<number>(map.width).fill(0);
    for (const pos of new Set(map.map)) {
      const { left, right } = map.findCell(pos);
      const said = this.node.nodeAt(pos)?.attrs['colwidth'] as number[] | null;
      for (let at = left; at < right; at++) widths[at] ||= said?.[at - left] ?? 0;
    }
    // The rows are drawn after this, so the number of columns is not in the HTML yet.
    finishTable(this.dom, evenOut(widths), map.width);
  }
}

/** Ctrl+A: the words of the cell, and with those selected already, every cell. */
function selectMore({ state, dispatch }: CommandProps): boolean {
  const { $from, from, to } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    if (!/cell/i.test(String($from.node(depth).type.spec['tableRole']))) continue;
    const first = TextSelection.findFrom(state.doc.resolve($from.start(depth)), 1, true)!;
    const last = TextSelection.findFrom(state.doc.resolve($from.end(depth)), -1, true)!;
    if (first.from === last.to || (from <= first.from && to >= last.to)) break;
    dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, first.from, last.to)));
    return true;
  }
  const { map } = TableMap.get(state.doc.firstChild!);
  const all = CellSelection.create(state.doc, map[0]! + 1, map[map.length - 1]! + 1);
  dispatch?.(state.tr.setSelection(all));
  return true;
}

/** The text editor's own tables, fitted to a table that stands on the page by itself. */
function fitted(part: EdnaTextPart): EdnaTextPart {
  return {
    ...part,
    // It is there already, and it is taken away from the page and not from itself.
    // A table of the page takes its lines from the page's own rules, and is not put in another one.
    tools: part.tools?.filter(({ id }) => !['table', 'tableDelete', 'tableLayout'].includes(id)),
    extensions: part.extensions?.map((each) =>
      each.name === 'table'
        ? (each as TiptapNode)
            .extend({
              addKeyboardShortcuts() {
                const { Tab, 'Shift-Tab': back } = this.parent?.() ?? {};
                return {
                  Tab: Tab!,
                  'Shift-Tab': back!,
                  'Mod-a': ({ editor }) => editor.commands.command(selectMore),
                };
              },
            })
            .configure({ resizable: false, allowTableNodeSelection: false, View: WrittenTable })
        : each,
    ),
    // Its looks are those of the table on the page, and not written on every cell.
    write: (html) => html.querySelectorAll('table').forEach(writtenTable),
  };
}

/** What a table of the page may hold: what its texts may, in cells, and pictures. */
export function tableProfile(
  profile: EdnaTextProfile,
  pictures: EdnaPictureOptions = {},
): EdnaTextProfile {
  const own = profile.parts.find(({ name }) => name === 'tables') ?? tables();
  const others = profile.parts.filter(({ name }) => name !== 'tables');
  // A cell may hold a picture, taken as the pictures of the page are.
  const withPictures = others.some(({ name }) => name === 'images')
    ? others
    : [...others, images(pictures)];
  return { parts: [...withPictures, fitted(own)] };
}

/** Adds a row at the bottom or a column at the end, and goes to its first cell. */
export function growTable(editor: TiptapEditor, what: 'row' | 'column'): void {
  const before = TableMap.get(editor.state.doc.firstChild!);
  const last = what === 'row' ? before.map.length - before.width : before.width - 1;
  const { view } = editor;
  const at = CellSelection.create(view.state.doc, before.map[last]! + 1);
  view.dispatch(view.state.tr.setSelection(at));
  (what === 'row' ? addRowAfter : addColumnAfter)(view.state, view.dispatch);
  const { map, width } = TableMap.get(editor.state.doc.firstChild!);
  const first = map[what === 'row' ? map.length - width : width - 1]!;
  // Into the table, the cell and its paragraph.
  editor
    .chain()
    .setTextSelection(first + 3)
    .focus()
    .run();
}
