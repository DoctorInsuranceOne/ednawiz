import { type Editor, Extension } from '@tiptap/core';
import { type EditorState, Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { Step } from '@tiptap/pm/transform';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { EdnaTextPart } from '../part';
import { NOT_TRACKED } from './changes';

/** Changes of one person, to send to the server that keeps them in order. */
export interface EdnaChangesToSend {
  /** How many changes the text had when these were made. The server takes them only if it still has as many. */
  readonly version: number;
  /** The changes, as plain data to send as JSON. The server does not have to understand them. */
  readonly steps: readonly unknown[];
  /** Which editor they are from. */
  readonly id: string;
}

/** Where somebody else is in the text. */
export interface EdnaPerson {
  /** The id of their editor. */
  readonly id: string;
  readonly name: string;
  /** As in CSS. Each person gets one from a short list when left out. */
  readonly color?: string;
  /** The place of their cursor, and the other end of what they selected. */
  readonly from: number;
  readonly to?: number;
}

export interface EdnaTogetherOptions {
  /** How many changes the text that the editor opens has already: the number the server gave with it. */
  readonly version: number;
  /** A name for this editor, different from every other one that has the text open. Made up when left out. */
  readonly id?: string;
  /**
   * Sends this person's changes to the server. It may answer later (a promise): the editor sends no others
   * until it has. Changes the server took come back through `receive`, like everybody else's, and that is
   * how the editor knows.
   */
  send(changes: EdnaChangesToSend): void | Promise<void>;
  /** Told where this person's cursor is, each time it moves, to tell the others. */
  readonly moved?: (place: { readonly from: number; readonly to: number }) => void;
}

/** The part, and the two things the app tells it. */
export interface EdnaTogether extends EdnaTextPart {
  /** The id of this editor. */
  readonly id: string;
  /**
   * Gives the editor changes the server took, in the server's order, with the id of the editor each one is
   * from. Every change must be given once, and none left out: this editor's own too.
   */
  receive(steps: readonly unknown[], ids: readonly string[]): void;
  /** Says where the others are now. Give every one of them each time. */
  others(people: readonly EdnaPerson[]): void;
  /** How many changes the text has now, as the server counts them. */
  version(): number;
}

/** One change of this person's that the server has not taken yet, and what takes it back. */
interface Mine {
  readonly step: Step;
  readonly back: Step;
}

interface Shared {
  readonly version: number;
  readonly mine: readonly Mine[];
}

const KEY = new PluginKey<Shared>('ednaTogether');
const PEOPLE = new PluginKey<DecorationSet>('ednaTogetherPeople');
const COLORS = ['#2563eb', '#db2777', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#dc2626'];

interface Mirrors {
  setMirror(one: number, other: number): void;
}

/**
 * Puts this person's changes on top of other people's, which the server took first: theirs are taken
 * back, the others' are made, and theirs are made again where the text now is. The way to do it is the one
 * of ProseMirror's own collaborative editing.
 */
function onTop(mine: readonly Mine[], theirs: readonly Step[], change: Transaction): Mine[] {
  for (let at = mine.length - 1; at >= 0; at--) change.step(mine[at]!.back);
  for (const step of theirs) change.step(step);
  const again: Mine[] = [];
  let from = mine.length;
  for (const each of mine) {
    const moved = each.step.map(change.mapping.slice(from));
    from--;
    if (moved && !change.maybeStep(moved).failed) {
      // The same change, before and after: places inside it are found again.
      // Not in the engine's own list of what it offers, and what its collaborative editing uses too.
      (change.mapping as unknown as Mirrors).setMirror(from, change.steps.length - 1);
      again.push({ step: moved, back: moved.invert(change.docs.at(-1)!) });
    }
  }
  return again;
}

function received(state: EditorState, steps: readonly Step[], ids: readonly string[], own: string) {
  const shared = KEY.getState(state)!;
  // The first ones may be this person's own, taken by the server: they are made already.
  let taken = 0;
  while (taken < ids.length && ids[taken] === own) taken++;
  let mine = shared.mine.slice(taken);
  const theirs = steps.slice(taken);
  const change = state.tr;
  const waiting = mine.length;
  if (theirs.length) {
    if (mine.length) mine = onTop(mine, theirs, change);
    else for (const step of theirs) change.step(step);
    // Undo only takes back what this person did, and what they did has moved.
    change.setMeta('rebased', waiting).setMeta('addToHistory', false);
  }
  return change
    .setMeta(KEY, { version: shared.version + steps.length, mine } satisfies Shared)
    .setMeta(NOT_TRACKED, true);
}

/**
 * Several people in the same text at once. EdnaWiz has no server: the app's own keeps the changes in
 * the order it took them and hands them on, and this part brings them together in each editor, so that
 * everybody ends with the same text. Make one for each editor that is open.
 */
export function together(options: EdnaTogetherOptions): EdnaTogether {
  const id =
    options.id ??
    globalThis.crypto?.randomUUID?.() ??
    `e${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  let editor: Editor | null = null;
  let sending = false;

  const shared = (): Shared | undefined => (editor ? KEY.getState(editor.state) : undefined);

  /** Sends what the server has not taken yet, one lot at a time. */
  const send = (): void => {
    const now = shared();
    if (!editor || editor.isDestroyed || sending || !now?.mine.length) return;
    sending = true;
    const lot = { version: now.version, steps: now.mine.map(({ step }) => step.toJSON()), id };
    void Promise.resolve()
      .then(() => options.send(lot))
      .catch(() => undefined) // not sent: it is tried again with the next change
      .then(() => {
        sending = false;
        // Something arrived while it was away: what is left goes on top of it.
        if ((shared()?.version ?? lot.version) !== lot.version) send();
      });
  };

  const Together = Extension.create({
    name: 'ednaTogether',
    addProseMirrorPlugins: () => [
      new Plugin<Shared>({
        key: KEY,
        state: {
          init: () => ({ version: options.version, mine: [] }),
          apply(change, before) {
            const told = change.getMeta(KEY) as Shared | undefined;
            if (told) return told;
            if (!change.docChanged) return before;
            const made = change.steps.map((step, at) => ({
              step,
              back: step.invert(change.docs[at]!),
            }));
            return { version: before.version, mine: [...before.mine, ...made] };
          },
        },
        view: () => ({
          update(view, before) {
            if (!view.state.doc.eq(before.doc)) send();
            if (!view.state.selection.eq(before.selection)) {
              const { from, to } = view.state.selection;
              options.moved?.({ from, to });
            }
          },
        }),
      }),
      new Plugin<DecorationSet>({
        key: PEOPLE,
        state: {
          init: () => DecorationSet.empty,
          apply: (change, marks) =>
            (change.getMeta(PEOPLE) as DecorationSet | undefined) ??
            marks.map(change.mapping, change.doc),
        },
        props: { decorations: (state) => PEOPLE.getState(state) },
      }),
    ],
  });

  return {
    name: 'together',
    id,
    extensions: [Together],
    connect: (started) => {
      editor = started;
    },
    version: () => shared()?.version ?? options.version,
    receive(steps, ids) {
      if (!editor || editor.isDestroyed) return;
      const { schema } = editor;
      const made = steps.map((each) => Step.fromJSON(schema, each));
      editor.view.dispatch(received(editor.state, made, ids, id));
      send();
    },
    others(people) {
      if (!editor || editor.isDestroyed) return;
      const { doc } = editor.state;
      const most = doc.content.size;
      const marks = people.flatMap((person, index) => {
        if (person.id === id) return [];
        const color = person.color ?? COLORS[index % COLORS.length]!;
        const from = Math.min(Math.max(person.from, 0), most);
        const to = Math.min(Math.max(person.to ?? person.from, 0), most);
        const caret = Decoration.widget(
          to,
          () => {
            const mark = document.createElement('span');
            mark.className = 'edna-person';
            mark.style.setProperty('--edna-person', color);
            const name = document.createElement('span');
            name.className = 'edna-person__name';
            name.textContent = person.name;
            mark.append(name);
            return mark;
          },
          { key: `edna-person-${person.id}`, side: 1 },
        );
        const [start, end] = from < to ? [from, to] : [to, from];
        return start === end
          ? [caret]
          : [
              Decoration.inline(start, end, {
                class: 'edna-person-chose',
                style: `--edna-person: ${color}`,
              }),
              caret,
            ];
      });
      editor.view.dispatch(editor.state.tr.setMeta(PEOPLE, DecorationSet.create(doc, marks)));
    },
  };
}
