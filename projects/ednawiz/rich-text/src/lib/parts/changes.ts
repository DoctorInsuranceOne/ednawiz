import { type Editor, Extension, Mark } from '@tiptap/core';
import { Fragment, type MarkType, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
  type EditorState,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from '@tiptap/pm/state';
import { Mapping } from '@tiptap/pm/transform';
import { EDNA_ICONS } from 'ednawiz';
import type { EdnaButtonTool, EdnaTextPart } from '../part';

export interface EdnaChangesOptions {
  /** Whether changes are kept track of when the editor starts. True when left out. */
  readonly tracking?: boolean;
  /** The name written on each change: who made it. Asked for each change. */
  readonly author?: () => string;
}

const ADDED = 'insertion';
const TAKEN = 'deletion';
const KEY = new PluginKey<boolean>('ednaChanges');
/** On a change that is not the person's writing: accepting, taking back, or what came from elsewhere. */
export const NOT_TRACKED = 'ednaNotTracked';

interface Range {
  readonly from: number;
  readonly to: number;
  readonly kind: typeof ADDED | typeof TAKEN;
}

/** Every change in the text, each as long as its words run on. */
function changesIn(doc: ProseMirrorNode): Range[] {
  const found: Range[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return true;
    const kind = node.marks.find(({ type }) => type.name === ADDED || type.name === TAKEN)?.type
      .name as Range['kind'] | undefined;
    if (!kind) return false;
    const last = found.at(-1);
    if (last?.kind === kind && last.to === pos)
      found[found.length - 1] = { ...last, to: pos + node.nodeSize };
    else found.push({ from: pos, to: pos + node.nodeSize, kind });
    return false;
  });
  return found;
}

/** Makes changes final (`accept`) or takes them back, from the last to the first so places hold. */
function settle(change: Transaction, ranges: readonly Range[], accept: boolean): Transaction {
  const { marks } = change.doc.type.schema;
  for (const { from, to, kind } of [...ranges].reverse()) {
    // What was added stays when it is accepted; what was taken out goes. Taken back, it is the reverse.
    if ((kind === ADDED) === accept) change.removeMark(from, to, marks[kind]);
    else change.delete(from, to);
  }
  return change.setMeta(NOT_TRACKED, true);
}

function tracking(state: EditorState): boolean {
  return KEY.getState(state) ?? false;
}

/** The change the cursor is in, or the ones that are selected. */
function chosen(editor: Editor): Range[] {
  const { from, to } = editor.state.selection;
  return changesIn(editor.state.doc).filter((each) => each.from <= to && from <= each.to);
}

function besideChange(editor: Editor): Element | null {
  const [first] = chosen(editor);
  if (!first) return null;
  const { node } = editor.view.domAtPos(first.from + 1);
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
  return element?.closest('ins, del') ?? null;
}

type Made = ReturnType<MarkType['create']>;

/**
 * The mark of the change right before or after a place, when it is of the same kind and by the same
 * person: what is typed letter by letter is then one change, and not one for each letter.
 */
function sameAs(doc: ProseMirrorNode, from: number, to: number, mark: Made): Made {
  const beside = [doc.resolve(from).nodeBefore, doc.resolve(to).nodeAfter];
  for (const node of beside) {
    const found = node?.marks.find(({ type }) => type === mark.type);
    if (found && found.attrs['by'] === mark.attrs['by']) return found;
  }
  return mark;
}

/**
 * Writes what the person changed as a change of its own, on top of what they did: what was typed is
 * marked as added, and what was taken out is put back, marked as taken out.
 */
function track(
  transactions: readonly Transaction[],
  before: EditorState,
  after: EditorState,
  marks: () => { added: Made; taken: Made },
): Transaction | null {
  const written = transactions.filter(
    (each) => each.docChanged && !each.getMeta(NOT_TRACKED) && !each.getMeta('history$'),
  );
  if (!written.length) return null;
  const { added, taken } = marks();
  const change = after.tr;
  let cursor: number | null = null;

  transactions.forEach((each, at) => {
    if (!written.includes(each)) return;
    each.steps.forEach((step, index) => {
      // From the text right after this step to the text as it is now.
      const rest = new Mapping(each.mapping.maps.slice(index + 1));
      for (const later of transactions.slice(at + 1)) rest.appendMapping(later.mapping);
      const was = each.docs[index]!;
      step.getMap().forEach((oldStart, oldEnd, newStart, newEnd) => {
        if (newEnd > newStart) {
          const from = change.mapping.map(rest.map(newStart, 1), 1);
          const to = change.mapping.map(rest.map(newEnd, -1), -1);
          if (to > from) {
            // Words typed inside words that were taken out are not taken out themselves.
            change.removeMark(from, to, taken.type);
            change.addMark(from, to, sameAs(change.doc, from, to, added));
          }
        }
        if (oldEnd <= oldStart) return;
        const $from = was.resolve(oldStart);
        const $to = was.resolve(oldEnd);
        // Only words within one block are put back. A block that was joined or taken away is changed
        // at once.
        if (!$from.sameParent($to) || !$from.parent.isTextblock) return;
        const kept: ProseMirrorNode[] = [];
        was.slice(oldStart, oldEnd).content.forEach((node) => {
          // What was only just added is simply gone again.
          if (node.marks.some(({ type }) => type === added.type)) return;
          kept.push(node);
        });
        if (!kept.length) return;
        const here = change.mapping.map(rest.map(newStart, -1), -1);
        const mark = sameAs(change.doc, here, here, taken);
        change.insert(
          here,
          Fragment.from(
            kept.map((node) =>
              node.mark(mark.addToSet(node.marks.filter(({ type }) => type !== taken.type))),
            ),
          ),
        );
        // Backspace goes on to the left of what it took out, or it would take the same letter for ever.
        const { selection } = before;
        if (selection.empty && selection.from === oldEnd) cursor = here;
      });
    });
  });

  if (!change.docChanged) return null;
  if (cursor !== null) change.setSelection(TextSelection.create(change.doc, cursor));
  return change.setMeta(NOT_TRACKED, true);
}

/**
 * Changes that are kept track of: what a person types is marked as added (`<ins>`), and what they take
 * out stays, marked as taken out (`<del>`), until somebody accepts the change or takes it back.
 *
 * It keeps track of words: typed, taken out, and put in the place of others. A paragraph that is split
 * or joined, and a picture or a table that is added or taken away, are changed at once.
 */
export function changes(options: EdnaChangesOptions = {}): EdnaTextPart {
  const names = (editor: Editor) => {
    const about = { by: options.author?.() ?? null, at: new Date().toISOString() };
    const { marks } = editor.schema;
    return { added: marks[ADDED]!.create(about), taken: marks[TAKEN]!.create(about) };
  };

  const about = {
    by: {
      default: null,
      parseHTML: (element: HTMLElement) => element.getAttribute('data-by'),
      renderHTML: ({ by }: { by?: string | null }) => (by ? { 'data-by': by } : {}),
    },
    at: {
      default: null,
      parseHTML: (element: HTMLElement) => element.getAttribute('datetime'),
      renderHTML: ({ at }: { at?: string | null }) => (at ? { datetime: at } : {}),
    },
  };
  // Words typed right after a change are not part of it by themselves.
  const Added = Mark.create({
    name: ADDED,
    // Before the parts that read a <del> as words that are struck through.
    priority: 1000,
    inclusive: false,
    excludes: '',
    addAttributes: () => about,
    parseHTML: () => [{ tag: 'ins' }],
    renderHTML: ({ HTMLAttributes }) => ['ins', HTMLAttributes, 0],
  });
  const Taken = Mark.create({
    name: TAKEN,
    priority: 1000,
    inclusive: false,
    excludes: '',
    addAttributes: () => about,
    parseHTML: () => [{ tag: 'del' }],
    renderHTML: ({ HTMLAttributes }) => ['del', HTMLAttributes, 0],
  });

  const Track = Extension.create({
    name: 'ednaChanges',
    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        new Plugin<boolean>({
          key: KEY,
          state: {
            init: () => options.tracking ?? true,
            apply: (change, on) => (change.getMeta(KEY) as boolean | undefined) ?? on,
          },
          appendTransaction: (transactions, before, after) =>
            tracking(after) ? track(transactions, before, after, () => names(editor)) : null,
        }),
      ];
    },
  });

  const all = (accept: boolean) => (editor: Editor) => {
    const { state } = editor;
    editor.view.dispatch(settle(state.tr, changesIn(state.doc), accept));
    editor.view.focus();
  };
  const one = (accept: boolean) => (editor: Editor) => {
    editor.view.dispatch(settle(editor.state.tr, chosen(editor), accept));
    editor.view.focus();
  };
  const any = (editor: Editor) => changesIn(editor.state.doc).length > 0;
  const item = (
    id: string,
    label: string,
    run: EdnaButtonTool['run'],
    more: Partial<EdnaButtonTool> = {},
  ): EdnaButtonTool => ({
    kind: 'button',
    id,
    label,
    group: 'change',
    menu: 'changes',
    run,
    ...more,
  });

  return {
    name: 'changes',
    extensions: [Added, Taken, Track],
    tools: [
      {
        kind: 'menu',
        id: 'changes',
        label: 'Changes',
        group: 'history',
        icon: EDNA_ICONS.changes,
        active: (editor) => tracking(editor.state),
      },
      item(
        'changesTrack',
        'Keep track of what is changed',
        (editor) => {
          editor.view.dispatch(editor.state.tr.setMeta(KEY, !tracking(editor.state)));
          editor.view.focus();
        },
        { active: (editor) => tracking(editor.state) },
      ),
      item('changesAccept', 'Accept every change', all(true), { enabled: any, group: 'all' }),
      item('changesReject', 'Take every change back', all(false), { enabled: any, group: 'all' }),
      {
        kind: 'button',
        id: 'changeAccept',
        label: 'Accept this change',
        group: 'changes',
        icon: EDNA_ICONS.check,
        beside: besideChange,
        run: one(true),
      },
      {
        kind: 'button',
        id: 'changeReject',
        label: 'Take this change back',
        group: 'changes',
        icon: EDNA_ICONS.close,
        beside: besideChange,
        run: one(false),
      },
    ],
  };
}

function settled(html: string, accept: boolean): string {
  const page = globalThis.document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  const [stays, goes] = accept ? ['ins', 'del'] : ['del', 'ins'];
  for (const each of page.body.querySelectorAll(goes)) each.remove();
  for (const each of page.body.querySelectorAll(stays)) each.replaceWith(...each.childNodes);
  return page.body.innerHTML;
}

/** The HTML of a text with every change in it accepted: as it reads with the changes made. */
export function acceptChanges(html: string): string {
  return settled(html, true);
}

/** The HTML of a text with every change in it taken back: as it read before them. */
export function rejectChanges(html: string): string {
  return settled(html, false);
}
