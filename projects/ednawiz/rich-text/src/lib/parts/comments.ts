import { type Editor, Mark } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { EDNA_ICONS } from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';
import { NOT_TRACKED } from './changes';

/** A comment, as the app keeps it. EdnaWiz keeps none: it only marks the words a comment is about. */
export interface EdnaComment {
  /** The one written on the words it is about. */
  readonly id: string;
  /** What it says. */
  readonly text: string;
  /** Who wrote it, and when, as the app wants them read: 'Ana, 3 May'. */
  readonly from?: string;
}

/** A comment that was just written. */
export interface EdnaNewComment {
  /** Made by the editor, and written on the words. */
  readonly id: string;
  readonly text: string;
  /** The words it is about. */
  readonly about: string;
  /** The id of the comment it answers, when it is an answer. It is then about the same words. */
  readonly answers?: string;
}

export interface EdnaCommentsOptions {
  /** The comments the app keeps for this text. It is asked each time they are shown. */
  list(): readonly EdnaComment[];
  /** Told a new comment, to keep it: with who wrote it and when, which the app knows. */
  added(comment: EdnaNewComment): void;
  /** Told that a comment was dealt with: its mark is off the words, with every answer to it. */
  resolved?(ids: readonly string[]): void;
}

const NAME = 'comment';
const ATTRIBUTE = 'data-comment';

function newId(): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ?? `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** The ids on the words the cursor is in, or on the ones that are selected. */
function idsAt(editor: Editor): string[] {
  const { from, to, empty, $from } = editor.state.selection;
  const ids = new Set<string>();
  const take = (node: ProseMirrorNode | null | undefined) => {
    for (const mark of node?.marks ?? []) {
      if (mark.type.name === NAME)
        for (const id of String(mark.attrs['ids']).split(' ')) ids.add(id);
    }
  };
  if (empty) {
    take($from.nodeBefore);
    take($from.nodeAfter);
  } else editor.state.doc.nodesBetween(from, to, (node) => take(node));
  ids.delete('');
  return [...ids];
}

function besideComment(editor: Editor): Element | null {
  if (!idsAt(editor).length) return null;
  const { node } = editor.view.domAtPos(editor.state.selection.from);
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
  return element?.closest(`[${ATTRIBUTE}]`) ?? element ?? null;
}

/** Every stretch of words that has one of these ids on it. */
function marked(doc: ProseMirrorNode, ids: readonly string[]) {
  const found: { from: number; to: number; ids: string[] }[] = [];
  doc.descendants((node, pos) => {
    const mark = node.marks.find(({ type }) => type.name === NAME);
    if (!mark) return true;
    const own = String(mark.attrs['ids']).split(' ').filter(Boolean);
    if (own.some((id) => ids.includes(id)))
      found.push({ from: pos, to: pos + node.nodeSize, ids: own });
    return false;
  });
  return found;
}

/**
 * Comments on words of the text. The words are marked, with the id of each comment on them, and that is
 * all the HTML holds. What a comment says, who wrote it and when are the app's to keep and to give back.
 */
export function comments(options: EdnaCommentsOptions): EdnaTextPart {
  const Comment = Mark.create({
    name: NAME,
    inclusive: false,
    // Other formats go on inside it, and two comments on the same words are one mark with two ids.
    excludes: NAME,
    addAttributes: () => ({
      ids: {
        default: '',
        parseHTML: (element) => element.getAttribute(ATTRIBUTE) ?? '',
        renderHTML: ({ ids }) => ({ [ATTRIBUTE]: ids as string }),
      },
    }),
    parseHTML: () => [{ tag: `span[${ATTRIBUTE}]` }],
    renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
  });

  /** Writes an id on the words from one place to another, beside the ones that are there. */
  const write = (editor: Editor, from: number, to: number, id: string): void => {
    const type = editor.schema.marks[NAME]!;
    const change = editor.state.tr;
    editor.state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isInline) return true;
      const before = node.marks.find((mark) => mark.type === type);
      const ids = [...String(before?.attrs['ids'] ?? '').split(' '), id].filter(Boolean);
      change.addMark(
        Math.max(pos, from),
        Math.min(pos + node.nodeSize, to),
        type.create({ ids: ids.join(' ') }),
      );
      return false;
    });
    // A comment is about the text, and no change to it.
    editor.view.dispatch(change.setMeta(NOT_TRACKED, true));
  };

  const here = (editor: Editor): EdnaComment[] => {
    const ids = idsAt(editor);
    const kept = options.list();
    // In the order they are on the words, and each one once.
    return ids.flatMap((id) => kept.find((each) => each.id === id) ?? []);
  };

  return {
    name: 'comments',
    labels: {
      'comment.select': 'Select the words the comment is about.',
      'comment.empty': 'Write what you want to say.',
      'comment.gone': 'A comment that is no longer kept',
    },
    extensions: [Comment],
    tools: [
      {
        kind: 'form',
        id: 'comment',
        label: 'Comment',
        group: 'insert',
        icon: EDNA_ICONS.comment,
        fields: [{ name: 'text', label: 'What you want to say', type: 'lines' }],
        values: () => ({}),
        submit: (editor, values) => {
          const text = (values['text'] ?? '').trim();
          const { from, to, empty } = editor.state.selection;
          if (empty) return ednaSay(editor, 'comment.select');
          if (!text) return ednaSay(editor, 'comment.empty');
          const id = newId();
          write(editor, from, to, id);
          options.added({ id, text, about: editor.state.doc.textBetween(from, to, ' ') });
          return null;
        },
      },
      {
        kind: 'list',
        id: 'commentsHere',
        label: 'What is said here',
        group: 'comments',
        icon: EDNA_ICONS.comment,
        beside: besideComment,
        items: (editor) => {
          const known = here(editor);
          const ids = idsAt(editor);
          return [
            ...known.map(({ id, text, from }) => ({ id, label: text, note: from })),
            // Its words are still marked, and the app has it no more.
            ...ids
              .filter((id) => !known.some((each) => each.id === id))
              .map((id) => ({ id, label: ednaSay(editor, 'comment.gone') })),
          ];
        },
        // Reading is all there is to do with one: it is answered and dealt with by the tools beside it.
        pick: () => undefined,
      },
      {
        kind: 'form',
        id: 'commentAnswer',
        label: 'Answer',
        group: 'comments',
        text: '↩',
        beside: besideComment,
        fields: [{ name: 'text', label: 'Your answer', type: 'lines' }],
        values: () => ({}),
        submit: (editor, values) => {
          const text = (values['text'] ?? '').trim();
          const [first] = idsAt(editor);
          if (!text || !first) return ednaSay(editor, 'comment.empty');
          const [place] = marked(editor.state.doc, [first]);
          if (!place) return ednaSay(editor, 'comment.empty');
          const all = marked(editor.state.doc, [first]);
          const id = newId();
          const from = all[0]!.from;
          const to = all.at(-1)!.to;
          write(editor, from, to, id);
          options.added({
            id,
            text,
            about: editor.state.doc.textBetween(from, to, ' '),
            answers: first,
          });
          return null;
        },
      },
      {
        kind: 'button',
        id: 'commentDone',
        label: 'It is dealt with: take the comments off',
        group: 'comments',
        icon: EDNA_ICONS.check,
        beside: besideComment,
        run: (editor) => {
          const ids = idsAt(editor);
          const type = editor.schema.marks[NAME]!;
          const change = editor.state.tr;
          for (const each of marked(editor.state.doc, ids)) {
            const left = each.ids.filter((id) => !ids.includes(id));
            change.removeMark(each.from, each.to, type);
            if (left.length)
              change.addMark(each.from, each.to, type.create({ ids: left.join(' ') }));
          }
          editor.view.dispatch(change.setMeta(NOT_TRACKED, true));
          options.resolved?.(ids);
          editor.view.focus();
        },
      },
    ],
  };
}

/** The HTML of a text with the marks of its comments taken off, to show it to its readers. */
export function withoutComments(html: string): string {
  const page = globalThis.document.implementation.createHTMLDocument();
  page.body.innerHTML = html;
  for (const each of page.body.querySelectorAll(`span[${ATTRIBUTE}]`)) {
    each.replaceWith(...each.childNodes);
  }
  return page.body.innerHTML;
}
