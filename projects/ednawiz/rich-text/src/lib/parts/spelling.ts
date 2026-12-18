import { type Editor, Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { EDNA_ICONS } from 'ednawiz';
import type { EdnaTextPart } from '../part';

/** The words of a language, as far as the app has them. */
export interface EdnaDictionary {
  /** Says whether a word is written right. It is asked with the word as it stands in the text. */
  has(word: string): boolean;
  /** Words that may have been meant, the likeliest first. */
  suggest?(word: string): readonly string[];
}

export interface EdnaSpellingOptions {
  /**
   * The words that are right. EdnaWiz brings none: word lists have licenses of their own, and an app
   * knows which languages its people write. A word is right when any of these has it. Make one from a
   * plain list of words with `ednaWordList`.
   */
  readonly dictionaries: readonly EdnaDictionary[];
  /** Words the person said are right before, such as names. */
  readonly known?: readonly string[];
  /** Told when the person says a word is right, to keep it for the next time. */
  readonly learned?: (word: string) => void;
  /** The most words offered in the place of one. By default 6. */
  readonly most?: number;
}

/**
 * A dictionary from a plain list of words, in every form they are written in: plurals and tenses too.
 * Give the words as a list, or as one text with a word on each line. It offers words that are one or two
 * slips of the finger away.
 */
export function ednaWordList(words: Iterable<string> | string): EdnaDictionary {
  // A file of words: one on each line, or with spaces between them.
  const list = typeof words === 'string' ? words.split(/\s+/) : words;
  const all = new Set<string>();
  const letters = new Set<string>();
  for (const each of list) {
    const word = each.trim();
    if (!word) continue;
    all.add(word);
    for (const letter of word.toLowerCase()) letters.add(letter);
  }
  const alphabet = [...letters];

  const has = (word: string): boolean => {
    if (all.has(word)) return true;
    const small = word.toLowerCase();
    // 'Garden' at the start of a sentence, and 'GARDEN' in a title, are the word 'garden'.
    if (
      word !== small &&
      (word === small[0]!.toUpperCase() + small.slice(1) || word === word.toUpperCase())
    ) {
      return all.has(small);
    }
    return false;
  };

  /** Every word one slip away: a letter lost, two swapped, one wrong, one too many. */
  const slips = (word: string): string[] => {
    const found: string[] = [];
    for (let at = 0; at <= word.length; at++) {
      const start = word.slice(0, at);
      const end = word.slice(at);
      if (end.length > 1) found.push(start + end[1] + end[0] + end.slice(2));
      if (end) found.push(start + end.slice(1));
      for (const letter of alphabet) {
        if (end) found.push(start + letter + end.slice(1));
        found.push(start + letter + end);
      }
    }
    return found;
  };

  const suggest = (word: string): string[] => {
    const small = word.toLowerCase();
    const capital = word !== small && word[0] === word[0]!.toUpperCase();
    const near = slips(small);
    let right = near.filter((each) => all.has(each));
    // Two slips are only looked for when one finds nothing, and never for a long word: there are too many.
    if (!right.length && small.length <= 12) {
      right = near.flatMap((each) => slips(each)).filter((each) => all.has(each));
    }
    const as = (each: string) => (capital ? each[0]!.toUpperCase() + each.slice(1) : each);
    return [...new Set(right)].filter((each) => each !== small).map(as);
  };

  return { has, suggest };
}

interface Wrong {
  readonly from: number;
  readonly to: number;
  readonly word: string;
}

/** A word: letters of any language, with an apostrophe or a hyphen inside it. */
const WORD = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;

const KEY = new PluginKey<{ readonly on: boolean; readonly version: number }>('ednaSpelling');

/**
 * A spelling checker of the editor's own, in the place of the browser's: the same in every browser, in
 * the languages the app chose, and with the words its people taught it. Words that are not right are
 * underlined. With the cursor in one, the words that may have been meant are offered beside it.
 */
export function spelling(options: EdnaSpellingOptions): EdnaTextPart {
  const most = options.most ?? 6;
  const own = new Set(options.known ?? []);
  const right = (word: string): boolean =>
    own.has(word) ||
    own.has(word.toLowerCase()) ||
    options.dictionaries.some((each) => each.has(word));

  /** What was found in each block. A block that did not change is the same object, and is not read again. */
  let seen = new WeakMap<ProseMirrorNode, readonly Omit<Wrong, 'word'>[]>();

  const wrongIn = (block: ProseMirrorNode): readonly Omit<Wrong, 'word'>[] => {
    const before = seen.get(block);
    if (before) return before;
    const found: Omit<Wrong, 'word'>[] = [];
    if (!block.type.spec.code) {
      // The text of the whole block, so that a word with some letters in bold is still one word. What is
      // not prose is left as spaces: code, and the address of a link written out. What was taken out and
      // waits to be accepted is not part of the text at all: 'nine' taken out before 'ten' is not 'nineten'.
      let text = '';
      /** Where each letter of `text` stands in the block. */
      const places: number[] = [];
      block.forEach((child, offset) => {
        if (child.marks.some((mark) => mark.type.name === 'deletion')) return;
        const prose =
          child.isText &&
          !child.marks.some(
            (mark) =>
              mark.type.spec.code ||
              (mark.type.name === 'link' && mark.attrs['href'] === child.text),
          );
        for (let at = 0; at < child.nodeSize; at++) places.push(offset + at);
        text += prose ? child.text! : ' '.repeat(child.nodeSize);
      });
      // Piece by piece between the spaces: one with a digit, an @, a slash or a dot between letters is
      // an address, a number or a code.
      for (const piece of text.matchAll(/\S+/g)) {
        if (/[\d@/\\_]/.test(piece[0]) || /\p{L}\.\p{L}/u.test(piece[0])) continue;
        for (const match of piece[0].matchAll(WORD)) {
          if (right(match[0])) continue;
          const at = piece.index + match.index;
          found.push({ from: places[at]!, to: places[at + match[0].length - 1]! + 1 });
        }
      }
    }
    seen.set(block, found);
    return found;
  };

  const wrong = (doc: ProseMirrorNode): Wrong[] => {
    const all: Wrong[] = [];
    doc.descendants((node, pos) => {
      if (!node.isTextblock) return true;
      for (const { from, to } of wrongIn(node)) {
        all.push({
          from: pos + 1 + from,
          to: pos + 1 + to,
          word: node.textBetween(from, to),
        });
      }
      return false;
    });
    return all;
  };

  const isOn = (editor: Editor): boolean => KEY.getState(editor.state)?.on ?? false;

  /** The word that is not right and has the cursor in it or at one of its ends. */
  const here = (editor: Editor): Wrong | null => {
    const { from, to } = editor.state.selection;
    if (!isOn(editor)) return null;
    return wrong(editor.state.doc).find((each) => each.from <= from && to <= each.to) ?? null;
  };

  const beside = (editor: Editor): Element | null => {
    const word = here(editor);
    if (!word) return null;
    const { node } = editor.view.domAtPos(word.from + 1);
    const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
    return element?.closest('.edna-misspelled') ?? element ?? null;
  };

  const suggestions = (word: string): string[] => {
    const all = options.dictionaries.flatMap((each) => each.suggest?.(word) ?? []);
    return [...new Set(all)].slice(0, most);
  };

  /** Looks at every word again: what is right has changed. */
  const again = (editor: Editor, on = isOn(editor)): void => {
    seen = new WeakMap();
    const version = (KEY.getState(editor.state)?.version ?? 0) + 1;
    editor.view.dispatch(editor.state.tr.setMeta(KEY, { on, version }));
  };

  const Spelling = Extension.create({
    name: 'ednaSpelling',
    addProseMirrorPlugins: () => [
      new Plugin({
        key: KEY,
        state: {
          init: () => ({ on: true, version: 0 }),
          apply: (change, before) =>
            (change.getMeta(KEY) as { on: boolean; version: number } | undefined) ?? before,
        },
        props: {
          // The browser's own checker would underline other words, in another language.
          attributes: { spellcheck: 'false' },
          decorations(state) {
            if (!KEY.getState(state)?.on) return DecorationSet.empty;
            const { from, empty } = state.selection;
            const marks = wrong(state.doc)
              // Not the word that is being typed: it is not finished.
              .filter((each) => !(empty && each.to === from))
              .map(({ from: start, to }) =>
                Decoration.inline(start, to, { class: 'edna-misspelled' }),
              );
            return marks.length ? DecorationSet.create(state.doc, marks) : DecorationSet.empty;
          },
        },
      }),
    ],
  });

  return {
    name: 'spelling',
    labels: { 'spelling.none': 'No word like it is known.' },
    extensions: [Spelling],
    tools: [
      {
        kind: 'button',
        id: 'spelling',
        label: 'Check the spelling',
        group: 'history',
        icon: EDNA_ICONS.spelling,
        run: (editor) => again(editor, !isOn(editor)),
        active: isOn,
      },
      {
        kind: 'list',
        id: 'spellingFix',
        label: 'Words that may be meant',
        group: 'spelling',
        icon: EDNA_ICONS.spelling,
        beside,
        items: (editor) => {
          const word = here(editor);
          return word ? suggestions(word.word).map((each) => ({ id: each, label: each })) : [];
        },
        pick: (editor, id) => {
          const word = here(editor);
          if (!word) return;
          editor.view.dispatch(editor.state.tr.insertText(id, word.from, word.to));
          editor.view.focus();
        },
      },
      {
        kind: 'button',
        id: 'spellingLearn',
        label: 'This word is right',
        group: 'spelling',
        icon: EDNA_ICONS.check,
        beside,
        run: (editor) => {
          const word = here(editor);
          if (!word) return;
          own.add(word.word);
          options.learned?.(word.word);
          again(editor);
          editor.view.focus();
        },
      },
    ],
  };
}
