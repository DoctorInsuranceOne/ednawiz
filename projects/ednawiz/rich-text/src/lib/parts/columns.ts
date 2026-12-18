import { type Editor, Node } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { EDNA_ICONS } from 'ednawiz';
import { elementAt } from '../blocks';
import type { EdnaButtonTool, EdnaTextPart } from '../part';

export interface EdnaColumnsOptions {
  /** The most columns that can stand side by side. By default 4. */
  readonly most?: number;
  /** The room between two columns, as in CSS. By default 24px. */
  readonly gap?: string;
  /**
   * The narrowest a column gets, as in CSS. When the page is too narrow for all of them at that width,
   * as on a phone, they go under each other. By default 220px.
   */
  readonly narrowest?: string;
}

const COLUMNS = 'columns';
const COLUMN = 'column';
/** How much of the row a wider column takes, against 1 for the others. */
const WIDER = 2;

interface Found {
  readonly pos: number;
  readonly node: ProseMirrorNode;
  /** The column the cursor is in, counted from 0, or -1 when the columns are selected as a whole. */
  readonly at: number;
}

/** The columns the cursor is in, or the ones selected as a whole. */
function columnsAt(editor: Editor): Found | null {
  const { selection } = editor.state;
  if (selection instanceof NodeSelection && selection.node.type.name === COLUMNS) {
    return { pos: selection.from, node: selection.node, at: -1 };
  }
  for (let { $from } = selection, depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === COLUMNS)
      return { pos: $from.before(depth), node, at: $from.index(depth) };
  }
  return null;
}

function columnsOf(editor: Editor): Element | null {
  const found = columnsAt(editor);
  return found && elementAt(editor, found.pos);
}

/** Where a column starts in the page. */
function startOf(found: Found, index: number): number {
  let pos = found.pos + 1;
  for (let each = 0; each < index; each++) pos += found.node.child(each).nodeSize;
  return pos;
}

/** Which column is wider, as the list of widths says it: 'equal', 'first' or 'last'. */
function widthsOf(node: ProseMirrorNode): string {
  const shares: number[] = [];
  node.forEach((column) => shares.push(Number(column.attrs['share']) || 1));
  const wide = shares.filter((share) => share > 1).length;
  if (wide === 1 && shares[0]! > 1) return 'first';
  if (wide === 1 && shares.at(-1)! > 1) return 'last';
  return 'equal';
}

/**
 * Columns: blocks of text and pictures side by side. On a page too narrow for them, as on a phone, they
 * go under each other by themselves. Each column is written in like the page itself.
 */
export function columns(options: EdnaColumnsOptions = {}): EdnaTextPart {
  const most = Math.max(2, options.most ?? 4);
  const gap = options.gap ?? '24px';
  const narrowest = options.narrowest ?? '220px';

  const Columns = Node.create({
    name: COLUMNS,
    group: 'block',
    content: `${COLUMN}+`,
    isolating: true,
    // Before the parts that read any <div>.
    priority: 200,
    parseHTML: () => [{ tag: 'div[data-columns]' }],
    renderHTML: () => [
      'div',
      // They start under a picture that has text around it: beside it there is no room for columns.
      { 'data-columns': '', style: `display: flex; flex-wrap: wrap; gap: ${gap}; clear: both` },
      0,
    ],
  });

  const Column = Node.create({
    name: COLUMN,
    content: 'block+',
    isolating: true,
    priority: 200,
    addAttributes: () => ({
      share: {
        default: 1,
        parseHTML: (element) => (parseFloat(element.style.flexGrow) > 1 ? WIDER : 1),
        rendered: false,
      },
    }),
    // Only right inside columns: any other <div> is not one.
    parseHTML: () => [{ tag: 'div', context: `${COLUMNS}/` }],
    renderHTML: ({ node }) => [
      'div',
      {
        // Each takes its share of the row, and a row of its own when the page is narrower than them all.
        style: `flex: ${Number(node.attrs['share']) || 1} 1 0%; min-width: min(${narrowest}, 100%)`,
      },
      0,
    ],
  });

  const insert = (editor: Editor, count: number): void => {
    const { schema } = editor;
    const paragraph = schema.nodes['paragraph']!;
    const column = () => schema.nodes[COLUMN]!.create(null, paragraph.create());
    const node = schema.nodes[COLUMNS]!.create(null, Array.from({ length: count }, column));
    const change = editor.state.tr;
    const from = change.selection.from;
    change.replaceSelectionWith(node);
    // Into the first column, wherever the columns ended up.
    const near = Math.min(change.mapping.map(from, -1) + 1, change.doc.content.size);
    change.setSelection(TextSelection.near(change.doc.resolve(near), 1));
    editor.view.dispatch(change.scrollIntoView());
    editor.view.focus();
  };

  const add = (editor: Editor): void => {
    const found = columnsAt(editor);
    const paragraph = editor.schema.nodes['paragraph'];
    if (!found || !paragraph || found.node.childCount >= most) return;
    const index = found.at < 0 ? found.node.childCount - 1 : found.at;
    const after = startOf(found, index + 1);
    const change = editor.state.tr.insert(
      after,
      editor.schema.nodes[COLUMN]!.create(null, paragraph.create()),
    );
    change.setSelection(TextSelection.near(change.doc.resolve(after + 1), 1));
    editor.view.dispatch(change.scrollIntoView());
    editor.view.focus();
  };

  /** Puts everything the columns hold back on the page, one column after the other. */
  const unwrap = (editor: Editor): void => {
    const found = columnsAt(editor);
    if (!found) return;
    const blocks: ProseMirrorNode[] = [];
    found.node.forEach((column) => column.forEach((block) => blocks.push(block)));
    const change = editor.state.tr.replaceWith(found.pos, found.pos + found.node.nodeSize, blocks);
    change.setSelection(TextSelection.near(change.doc.resolve(found.pos), 1));
    editor.view.dispatch(change);
    editor.view.focus();
  };

  /** Takes the column with the cursor away, with what is in it. With one left, there are no columns. */
  const remove = (editor: Editor): void => {
    const found = columnsAt(editor);
    if (!found || found.at < 0) return;
    if (found.node.childCount <= 2) {
      const keep = found.node.child(found.at === 0 ? 1 : 0);
      const blocks: ProseMirrorNode[] = [];
      keep.forEach((block) => blocks.push(block));
      const change = editor.state.tr.replaceWith(
        found.pos,
        found.pos + found.node.nodeSize,
        blocks,
      );
      change.setSelection(TextSelection.near(change.doc.resolve(found.pos), 1));
      editor.view.dispatch(change);
    } else {
      const from = startOf(found, found.at);
      const change = editor.state.tr.delete(from, from + found.node.child(found.at).nodeSize);
      change.setSelection(TextSelection.near(change.doc.resolve(Math.max(from - 1, 0)), -1));
      editor.view.dispatch(change);
    }
    editor.view.focus();
  };

  const widen = (editor: Editor, which: string): void => {
    const found = columnsAt(editor);
    if (!found) return;
    const change = editor.state.tr;
    const last = found.node.childCount - 1;
    found.node.forEach((_column, offset, index) => {
      const wide = (which === 'first' && index === 0) || (which === 'last' && index === last);
      change.setNodeAttribute(found.pos + 1 + offset, 'share', wide ? WIDER : 1);
    });
    editor.view.dispatch(change);
    editor.view.focus();
  };

  const many = (count: number, id: string, label: string): EdnaButtonTool => ({
    kind: 'button',
    id,
    label,
    group: 'change',
    menu: 'sideBySide',
    run: (editor) => insert(editor, count),
  });

  return {
    name: 'columns',
    extensions: [Columns, Column],
    tools: [
      {
        kind: 'menu',
        id: 'sideBySide',
        label: 'Columns',
        group: 'insert',
        icon: EDNA_ICONS.sideBySide,
        // Columns in columns leave no room to read.
        enabled: (editor) => !columnsAt(editor),
      },
      many(2, 'sideBySide2', 'Two side by side'),
      many(3, 'sideBySide3', 'Three side by side'),
      ...(most >= 4 ? [many(4, 'sideBySide4', 'Four side by side')] : []),
      {
        kind: 'button',
        id: 'sideAdd',
        label: 'One more column',
        group: 'columns',
        icon: EDNA_ICONS.plus,
        beside: columnsOf,
        enabled: (editor) => (columnsAt(editor)?.node.childCount ?? most) < most,
        run: add,
      },
      {
        kind: 'select',
        id: 'sideWidths',
        label: 'Widths',
        group: 'columns',
        beside: columnsOf,
        options: [
          { value: 'equal', label: 'All the same' },
          { value: 'first', label: 'The first one wider' },
          { value: 'last', label: 'The last one wider' },
        ],
        value: (editor) => {
          const found = columnsAt(editor);
          return found ? widthsOf(found.node) : 'equal';
        },
        pick: widen,
      },
      {
        kind: 'button',
        id: 'sideUndo',
        label: 'Under each other again',
        group: 'columns',
        icon: EDNA_ICONS.rows,
        beside: columnsOf,
        run: unwrap,
      },
      {
        kind: 'button',
        id: 'sideRemove',
        label: 'Delete this column',
        group: 'columns',
        icon: EDNA_ICONS.trash,
        danger: true,
        beside: columnsOf,
        visible: (editor) => (columnsAt(editor)?.at ?? -1) >= 0,
        run: remove,
      },
    ],
  };
}
