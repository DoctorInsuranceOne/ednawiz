import { type Editor, Extension } from '@tiptap/core';
import type { EdnaLabels } from 'ednawiz';
import type { EdnaTextPart } from './part';

interface HostOptions {
  readonly parts: readonly EdnaTextPart[];
}

interface HostStorage {
  readonly parts: readonly EdnaTextPart[];
  /** The sentences of the parts, in English. */
  readonly english: EdnaLabels;
  /** The words the app chose instead of the English ones. */
  words(): EdnaLabels;
  problem(sentence: string): void;
  /** Something is being dragged or resized: the tools beside it get out of the way. */
  busy(yes: boolean): void;
}

const NAME = 'ednaHost';

/** Lets a part reach the component it runs in. Always present, also without a component. */
export const Host = Extension.create<HostOptions, HostStorage>({
  name: NAME,
  addOptions: () => ({ parts: [] }),
  addStorage() {
    const { parts } = this.options;
    return {
      parts,
      english: Object.assign({}, ...parts.map((part) => part.labels)) as EdnaLabels,
      words: () => ({}),
      problem: () => undefined,
      busy: () => undefined,
    };
  },
});

export function hostOf(editor: Editor): HostStorage {
  return (editor.storage as unknown as Record<string, HostStorage>)[NAME]!;
}

/** One of a part's `labels`, in the language the app chose, or in English when it has none. */
export function ednaSay(editor: Editor, key: string): string {
  const host = hostOf(editor);
  return host.words()[key] ?? host.english[key] ?? key;
}

/** Shows a sentence under the toolbar, for something that went wrong outside a tool's own answer. */
export function ednaProblem(editor: Editor, sentence: string): void {
  hostOf(editor).problem(sentence);
}
