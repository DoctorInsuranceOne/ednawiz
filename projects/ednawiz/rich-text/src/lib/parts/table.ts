import { type Editor, Extension, getStyleProperty, isValidCSSStyleValue } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { NodeSelection } from '@tiptap/pm/state';
import { EDNA_ICONS, type EdnaIconShapes } from 'ednawiz';
import { elementAt } from '../blocks';
import type { EdnaButtonTool, EdnaMenuTool, EdnaTextPart } from '../part';
import { addStyle, unwrapParagraphs } from '../write';

export interface EdnaTableOptions {
  /** A class written on every table. */
  readonly className?: string;
  /** The colours offered for the background of the cells. */
  readonly colors?: readonly string[];
  /**
   * What a table looks like, written on it, so that it looks the same wherever the HTML is shown. Give
   * empty ones when the pages that show it have rules of their own for tables.
   */
  readonly looks?: EdnaTableLooks;
}

/** CSS for each piece of a table, as in a `style` attribute. */
export interface EdnaTableLooks {
  readonly table?: string;
  readonly cell?: string;
  /** On top of the one for every cell. */
  readonly header?: string;
}

const LOOKS: EdnaTableLooks = {
  table: 'border-collapse: collapse; table-layout: fixed',
  cell: 'padding: 6px 10px; border: 1px solid #d1d5db; vertical-align: top',
  header: 'background-color: #f8f9fb; text-align: left',
};

const COLORS: readonly string[] = [
  '#f3f4f6',
  '#fee2e2',
  '#ffedd5',
  '#fef9c3',
  '#dcfce7',
  '#ccfbf1',
  '#dbeafe',
  '#ede9fe',
  '#fce7f3',
  '#d1d5db',
];

/** The table the cursor is in, or the one that is selected whole. */
function tableOf(editor: Editor): Element | null {
  const { selection } = editor.state;
  if (selection instanceof NodeSelection && selection.node.type.name === 'table') {
    return elementAt(editor, selection.from);
  }
  for (let { $from } = selection, depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name === 'table') return elementAt(editor, $from.before(depth));
  }
  return null;
}

function cellOf(editor: Editor): Record<string, unknown> {
  const name = editor.isActive('tableHeader') ? 'tableHeader' : 'tableCell';
  return editor.getAttributes(name);
}

/** What a cell looks like: its background, and where its text stands when the row is higher. */
const cellLook = (usualHeader: string | undefined) =>
  Extension.create({
    name: 'ednaCellLook',
    addGlobalAttributes: () => [
      {
        types: ['tableCell', 'tableHeader'],
        attributes: {
          background: {
            default: null,
            parseHTML: (element) => {
              const found =
                getStyleProperty(element, 'background-color') || element.style.backgroundColor;
              return found && !(element.tagName === 'TH' && found === usualHeader) ? found : null;
            },
            renderHTML: ({ background }) =>
              isValidCSSStyleValue(background) ? { style: `background-color: ${background}` } : {},
          },
          standing: {
            default: null,
            parseHTML: (element) =>
              ['middle', 'bottom'].find((each) => each === element.style.verticalAlign) ?? null,
            renderHTML: ({ standing }) =>
              standing ? { style: `vertical-align: ${standing}` } : {},
          },
        },
      },
    ],
  });

function dress(html: HTMLElement, looks: EdnaTableLooks): void {
  for (const table of html.querySelectorAll('table')) {
    // Without widths of their own the columns share the page, and need no list of them.
    const sized = [...table.querySelectorAll('col')].some((each) => each.style.width);
    if (!sized) {
      table.querySelector('colgroup')?.remove();
      table.setAttribute('style', 'width: 100%');
    }
    addStyle(table, looks.table);
    for (const cell of table.querySelectorAll('th, td')) {
      if (cell.tagName === 'TH') addStyle(cell, looks.header);
      addStyle(cell, looks.cell);
      unwrapParagraphs(cell);
    }
  }
}

/** Tables. The tools for the one the cursor is in are drawn beside it. */
export function tables(options: EdnaTableOptions = {}): EdnaTextPart {
  const looks = options.looks ?? LOOKS;
  const usualHeader = /background-color:\s*([^;]+)/.exec(looks.header ?? '')?.[1]?.trim();
  const menu = (id: string, label: string, icon: EdnaIconShapes): EdnaMenuTool => ({
    kind: 'menu',
    id,
    label,
    group: 'table',
    icon,
    beside: tableOf,
  });
  const item = (
    of: string,
    id: string,
    label: string,
    run: EdnaButtonTool['run'],
    more: Partial<EdnaButtonTool> = {},
  ): EdnaButtonTool => ({ kind: 'button', id, label, group: 'change', menu: of, run, ...more });
  const again = { keepOpen: true };
  const removes = { group: 'delete', danger: true };

  return {
    name: 'tables',
    write: (html) => dress(html, looks),
    extensions: [
      Table.configure({
        resizable: true,
        allowTableNodeSelection: true,
        HTMLAttributes: options.className ? { class: options.className } : {},
      }),
      TableRow,
      TableHeader,
      TableCell,
      cellLook(usualHeader),
    ],
    tools: [
      {
        kind: 'grid',
        id: 'table',
        label: 'Table',
        group: 'insert',
        icon: EDNA_ICONS.table,
        rows: 6,
        columns: 8,
        enabled: (editor) => !editor.isActive('table'),
        pick: (editor, rows, cols) =>
          editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run(),
      },
      menu('tableRows', 'Rows', EDNA_ICONS.rows),
      item(
        'tableRows',
        'rowAbove',
        'Add one above',
        (e) => e.chain().focus().addRowBefore().run(),
        again,
      ),
      item(
        'tableRows',
        'rowBelow',
        'Add one below',
        (e) => e.chain().focus().addRowAfter().run(),
        again,
      ),
      item('tableRows', 'headerRow', 'The first one is a header', (e) =>
        e.chain().focus().toggleHeaderRow().run(),
      ),
      item(
        'tableRows',
        'rowDelete',
        'Delete this row',
        (e) => e.chain().focus().deleteRow().run(),
        removes,
      ),

      menu('tableColumns', 'Columns', EDNA_ICONS.columns),
      item(
        'tableColumns',
        'columnBefore',
        'Add one before',
        (e) => e.chain().focus().addColumnBefore().run(),
        again,
      ),
      item(
        'tableColumns',
        'columnAfter',
        'Add one after',
        (e) => e.chain().focus().addColumnAfter().run(),
        again,
      ),
      item('tableColumns', 'headerColumn', 'The first one is a header', (e) =>
        e.chain().focus().toggleHeaderColumn().run(),
      ),
      item(
        'tableColumns',
        'columnDelete',
        'Delete this column',
        (e) => e.chain().focus().deleteColumn().run(),
        removes,
      ),

      menu('tableCells', 'Cells', EDNA_ICONS.cells),
      item(
        'tableCells',
        'cellsMerge',
        'Join the selected cells',
        (e) => e.chain().focus().mergeCells().run(),
        {
          enabled: (editor) => editor.can().mergeCells(),
        },
      ),
      item(
        'tableCells',
        'cellSplit',
        'Split this cell again',
        (e) => e.chain().focus().splitCell().run(),
        {
          enabled: (editor) => editor.can().splitCell(),
        },
      ),
      {
        kind: 'select',
        id: 'cellStanding',
        label: 'The text stands',
        group: 'look',
        menu: 'tableCells',
        options: [
          { value: '', label: 'At the top' },
          { value: 'middle', label: 'In the middle' },
          { value: 'bottom', label: 'At the bottom' },
        ],
        value: (editor) => String(cellOf(editor)['standing'] ?? ''),
        pick: (editor, value) =>
          editor
            .chain()
            .focus()
            .setCellAttribute('standing', value || null)
            .run(),
      },
      {
        kind: 'color',
        id: 'cellColor',
        label: 'Colour of the cells',
        group: 'table',
        icon: EDNA_ICONS.fill,
        beside: tableOf,
        colors: options.colors ?? COLORS,
        value: (editor) => (cellOf(editor)['background'] as string | null) ?? null,
        pick: (editor, color) => editor.chain().focus().setCellAttribute('background', color).run(),
      },
      {
        kind: 'button',
        id: 'tableDelete',
        label: 'Delete the table',
        group: 'table',
        icon: EDNA_ICONS.trash,
        danger: true,
        beside: tableOf,
        visible: (editor) => !(editor.state.selection instanceof NodeSelection),
        run: (editor) => editor.chain().focus().deleteTable().run(),
      },
    ],
  };
}
