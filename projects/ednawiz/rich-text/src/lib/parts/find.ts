import { type Editor, Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { EDNA_ICONS } from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';

interface Found {
  readonly from: number;
  readonly to: number;
}

interface Looking {
  /** What is looked for. Empty while nothing is. */
  readonly words: string;
  readonly found: readonly Found[];
  /** Which of them is the one the person is at. */
  readonly at: number;
}

const NOTHING: Looking = { words: '', found: [], at: -1 };
const KEY = new PluginKey<Looking>('ednaFind');

/**
 * Every place the words stand in, block by block: words do not run from one paragraph into the next.
 * Capitals only count when the words looked for have one.
 */
export function findIn(doc: ProseMirrorNode, words: string): Found[] {
  const found: Found[] = [];
  if (!words) return found;
  const exact = words !== words.toLowerCase();
  const wanted = exact ? words : words.toLowerCase();
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // The text of the block, with one sign for each thing in it that is not text, so places still count.
    // Words that were taken out and wait to be accepted are not text any more: replacing them again
    // would put the new words in twice.
    let text = '';
    node.forEach((child) => {
      const words = child.isText && !child.marks.some((mark) => mark.type.name === 'deletion');
      text += words ? child.text! : '￼'.repeat(child.nodeSize);
    });
    const within = exact ? text : text.toLowerCase();
    for (
      let at = within.indexOf(wanted);
      at >= 0;
      at = within.indexOf(wanted, at + wanted.length)
    ) {
      found.push({ from: pos + 1 + at, to: pos + 1 + at + wanted.length });
    }
    return false;
  });
  return found;
}

function looking(editor: Editor): Looking {
  return KEY.getState(editor.state) ?? NOTHING;
}

/** Looks for other words, or for the same ones from another place. */
function look(editor: Editor, words: string, at?: number): Looking {
  const found = findIn(editor.state.doc, words);
  const { from } = editor.state.selection;
  // The first one at or after the cursor, so that looking starts where the person is.
  const near = found.findIndex((each) => each.from >= from);
  const next: Looking = {
    words,
    found,
    at: found.length ? (at ?? (near < 0 ? 0 : near)) : -1,
  };
  editor.view.dispatch(editor.state.tr.setMeta(KEY, next));
  return next;
}

/** Goes to one of the places found, and shows it. */
function go(editor: Editor, state: Looking, at: number): Looking {
  const { found } = state;
  if (!found.length) return state;
  const index = ((at % found.length) + found.length) % found.length;
  const { from, to } = found[index]!;
  const next = { ...state, at: index };
  editor.view.dispatch(
    editor.state.tr
      .setSelection(TextSelection.create(editor.state.doc, from, to))
      .setMeta(KEY, next)
      .scrollIntoView(),
  );
  return next;
}

function count(editor: Editor, state: Looking): string {
  if (!state.words) return '';
  if (!state.found.length) return ednaSay(editor, 'findReplace.none');
  return `${state.at + 1} / ${state.found.length}`;
}

/**
 * Puts words in the place of others. They look as the first letter of the old ones did, and stay what
 * those were: a link whose whole text is replaced is still a link.
 */
function putIn(change: Transaction, from: number, to: number, words: string): void {
  if (!words) {
    change.delete(from, to);
    return;
  }
  const marks = change.doc.nodeAt(from)?.marks ?? [];
  change.replaceWith(from, to, change.doc.type.schema.text(words, marks));
}

/**
 * Finds words in the text and replaces them: one place after the other, or all at once. Every place is
 * marked while the form is open. Capitals only count when the words looked for have one.
 */
export function findReplace(): EdnaTextPart {
  const Find = Extension.create({
    name: 'ednaFind',
    addProseMirrorPlugins: () => [
      new Plugin<Looking>({
        key: KEY,
        state: {
          init: () => NOTHING,
          apply(change, before) {
            const told = change.getMeta(KEY) as Looking | undefined;
            if (told) return told;
            if (!change.docChanged || !before.words) return before;
            // The text changed under it: look again, and stay as near as can be.
            const found = findIn(change.doc, before.words);
            return { ...before, found, at: Math.min(before.at, found.length - 1) };
          },
        },
        props: {
          decorations(state) {
            const { found, at } = KEY.getState(state) ?? NOTHING;
            if (!found.length) return DecorationSet.empty;
            return DecorationSet.create(
              state.doc,
              found.map(({ from, to }, index) =>
                Decoration.inline(from, to, {
                  class: index === at ? 'edna-found edna-found--now' : 'edna-found',
                }),
              ),
            );
          },
        },
      }),
    ],
  });

  /** Puts other words in the place of the one the person is at. */
  const replaceOne = (editor: Editor, values: Readonly<Record<string, string>>): string | null => {
    const words = values['find'] ?? '';
    let state = looking(editor);
    if (state.words !== words) state = look(editor, words);
    const here = state.found[state.at];
    if (!here) return count(editor, state);
    const put = values['with'] ?? '';
    const change = editor.state.tr;
    putIn(change, here.from, here.to, put);
    editor.view.dispatch(change);
    const after = looking(editor);
    // The one that follows is now at the same number.
    return count(editor, after.found.length ? go(editor, after, state.at) : after);
  };

  const replaceAll = (editor: Editor, values: Readonly<Record<string, string>>): string | null => {
    const state = look(editor, values['find'] ?? '');
    if (!state.found.length) return count(editor, state);
    const put = values['with'] ?? '';
    const change = editor.state.tr;
    // From the end, so that the places before it stay where they are. One step of the history.
    for (const { from, to } of [...state.found].reverse()) {
      putIn(change, from, to, put);
    }
    editor.view.dispatch(change);
    return `${ednaSay(editor, 'findReplace.done')} ${state.found.length}`;
  };

  return {
    name: 'findReplace',
    labels: {
      'findReplace.none': 'These words are not in the text.',
      'findReplace.done': 'Places changed:',
    },
    extensions: [Find],
    tools: [
      {
        kind: 'form',
        id: 'findReplace',
        label: 'Find and replace',
        group: 'history',
        icon: EDNA_ICONS.find,
        fields: [
          { name: 'find', label: 'Find' },
          { name: 'with', label: 'Replace with' },
        ],
        applyLabel: 'Next',
        keepOpen: true,
        actions: [
          {
            id: 'previous',
            label: 'Previous',
            run: (editor, values) => {
              const words = values['find'] ?? '';
              const state = looking(editor);
              const now = state.words === words ? state : look(editor, words);
              return count(editor, go(editor, now, now.at - 1));
            },
          },
          { id: 'one', label: 'Replace', run: replaceOne },
          { id: 'all', label: 'Replace all', run: replaceAll },
        ],
        // What is selected is what the person most likely looks for.
        values: (editor) => {
          const { from, to, empty } = editor.state.selection;
          const chosen = empty ? '' : editor.state.doc.textBetween(from, to, ' ');
          return { find: chosen.length <= 80 ? chosen : '' };
        },
        typing: (editor, values) => {
          if (!values) editor.view.dispatch(editor.state.tr.setMeta(KEY, NOTHING));
          else if (values['find'] !== looking(editor).words) look(editor, values['find'] ?? '');
        },
        submit: (editor, values) => {
          const words = values['find'] ?? '';
          const state = looking(editor);
          // The first press shows the one that was found; each press after it goes on.
          const fresh = state.words !== words || editor.state.selection.empty;
          const now = state.words === words ? state : look(editor, words);
          return count(editor, go(editor, now, fresh ? Math.max(now.at, 0) : now.at + 1));
        },
      },
    ],
  };
}
