import { type Editor, Node } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin } from '@tiptap/pm/state';
import type { Transform } from '@tiptap/pm/transform';
import { EDNA_ICONS } from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';

/** Something the app fills in later, such as a person's name. */
export interface EdnaVariable {
  /** What is written in the HTML, between the marks. Letters, digits, '_', '-' and '.'. */
  readonly name: string;
  /** What the person sees instead. */
  readonly label: string;
  /** It stands for a whole block, and goes in a paragraph of its own. */
  readonly block?: boolean;
}

export interface EdnaVariableOptions {
  /** A list, or a function (a signal, for one) when it comes later or changes. */
  readonly list: readonly EdnaVariable[] | (() => readonly EdnaVariable[]);
  /** What a variable is written between. By default `{{` and `}}`. */
  readonly open?: string;
  readonly close?: string;
}

const CHIP = 'ednaVariable';
/** On the element around a variable, inside the editor only. */
const MARKER = 'data-edna-variable';

interface VariableStorage {
  /** Null while the app has no variables: then they stay ordinary text. */
  known: ReadonlyMap<string, EdnaVariable> | null;
  redraw: Set<() => void>;
}

function storageOf(editor: Editor): VariableStorage {
  return (editor.storage as unknown as Record<string, VariableStorage>)[CHIP]!;
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Variables, shown as one piece with their label that cannot be half deleted. In the HTML a variable is
 * nothing but its text, `{{first_name}}`, with no element of ours around it.
 */
export function variables(options: EdnaVariableOptions): EdnaTextPart {
  const open = options.open ?? '{{';
  const close = options.close ?? '}}';
  const written = new RegExp(`${escaped(open)}\\s*([\\w.-]+)\\s*${escaped(close)}`, 'g');
  const given = options.list;
  const list = (): readonly EdnaVariable[] => (typeof given === 'function' ? given() : given);

  /** Puts a chip over every variable written as text. The HTML stays the same, and so does the cursor. */
  const addChips = <T extends Transform>(change: T): T => {
    const chip = change.doc.type.schema.nodes[CHIP]!;
    const found: Array<{ from: number; to: number; node: ProseMirrorNode }> = [];
    change.doc.descendants((node, at, parent) => {
      if (!node.isText || !node.text?.includes(open)) return;
      // Code is shown as it is written, and a block of code cannot hold a chip.
      if (parent?.type.spec.code || node.marks.some((mark) => mark.type.spec.code)) return;
      for (const match of node.text.matchAll(written)) {
        found.push({
          from: at + match.index,
          to: at + match.index + match[0].length,
          node: chip.create({ name: match[1], written: match[0] }, null, node.marks),
        });
      }
    });
    // From the end, so that each place is still right when its turn comes.
    for (const { from, to, node } of found.reverse()) change.replaceWith(from, to, node);
    return change;
  };

  const Chip = Node.create<object, VariableStorage>({
    name: CHIP,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    addStorage: () => ({ known: null, redraw: new Set() }),
    addAttributes: () => ({
      name: { default: '', rendered: false },
      /** Exactly as it was written, spaces included. */
      written: { default: '', rendered: false },
    }),
    // ProseMirror can only write an element here. `write` takes it off again, and copied text that still
    // has it is read back as what is inside.
    renderHTML: ({ node }) => ['span', { [MARKER]: '' }, String(node.attrs['written'])],
    renderText: ({ node }) => String(node.attrs['written']),
    addNodeView() {
      return ({ node, editor }) => {
        const dom = document.createElement('span');
        const text = String(node.attrs['written']);
        const draw = () => {
          const found = this.storage.known?.get(String(node.attrs['name']));
          dom.className = 'edna-var';
          dom.classList.toggle('edna-var--block', !!found?.block);
          dom.classList.toggle('edna-var--unknown', !found);
          dom.textContent = found?.label ?? text;
          dom.title = found ? text : `${ednaSay(editor, 'variableUnknown')}: ${text}`;
        };
        draw();
        this.storage.redraw.add(draw);
        return {
          dom,
          ignoreMutation: () => true,
          destroy: () => this.storage.redraw.delete(draw),
        };
      };
    },
    /** Turns a variable into a chip wherever it comes from: typed, pasted or put in. */
    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        new Plugin({
          appendTransaction: (transactions, _before, state) => {
            if (!storageOf(editor).known || !transactions.some((each) => each.docChanged)) {
              return null;
            }
            const change = addChips(state.tr);
            return change.docChanged ? change : null;
          },
        }),
      ];
    },
  });

  return {
    name: 'variables',
    labels: {
      variableUnknown: 'Unknown variable',
      variableBlocks: 'Whole blocks',
    },
    extensions: [Chip],
    connect: (editor) => {
      const storage = storageOf(editor);
      const known = new Map(list().map((each) => [each.name, each] as const));
      storage.known = known.size ? known : null;
      for (const draw of storage.redraw) draw();
      if (!storage.known) return;
      // The list may come after the text: what was read as text becomes chips, and that is no change.
      const change = addChips(editor.state.tr);
      if (change.docChanged) editor.view.dispatch(change.setMeta('addToHistory', false));
    },
    read: (change, editor) => {
      if (storageOf(editor).known) addChips(change);
    },
    write: (html) => {
      for (const each of html.querySelectorAll(`[${MARKER}]`)) each.replaceWith(...each.childNodes);
    },
    tools: [
      {
        kind: 'list',
        id: 'variable',
        label: 'Put in a variable',
        group: 'variable',
        icon: EDNA_ICONS.variable,
        visible: (editor) => !!storageOf(editor).known,
        items: (editor) =>
          [...(storageOf(editor).known?.values() ?? [])]
            .sort((a, b) => Number(!!a.block) - Number(!!b.block))
            .map(({ name, label, block }) => ({
              id: name,
              label,
              note: name,
              heading: block ? ednaSay(editor, 'variableBlocks') : undefined,
            })),
        // It goes in as text, so that it takes the format of the words around it, and becomes a chip like
        // any typed one.
        pick: (editor, name) => {
          const text = `${open}${name}${close}`;
          const block = !!storageOf(editor).known?.get(name)?.block;
          editor
            .chain()
            .focus()
            .insertContent(
              block
                ? { type: 'paragraph', content: [{ type: 'text', text }] }
                : { type: 'text', text, marks: marksHere(editor) },
            )
            .run();
        },
      },
    ],
  };
}

/** The formats a typed letter would get here. */
function marksHere(editor: Editor): Array<{ type: string; attrs: Record<string, unknown> }> {
  const { storedMarks, selection } = editor.state;
  const { $from, $to, empty } = selection;
  const marks = storedMarks ?? (empty ? $from.marks() : $from.marksAcross($to)) ?? [];
  return marks.map(({ type, attrs }) => ({
    type: type.name,
    attrs,
  }));
}
