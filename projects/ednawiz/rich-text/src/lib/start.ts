import { Editor } from '@tiptap/core';
import type { EdnaLabels } from 'ednawiz';
import { openText, textExtensions } from './engine';
import { hostOf } from './host';
import type { EdnaTextProfile } from './profile';

export interface TextStart {
  /** Where the text goes: in this element, or instead of what is in it when `mount` is set. */
  readonly element: HTMLElement;
  readonly mount?: boolean;
  readonly profile: EdnaTextProfile;
  readonly html: string;
  /** A single heading or paragraph, or the words of a button: no blocks in it. */
  readonly line?: boolean;
  /** A single table, and nothing around it. */
  readonly table?: boolean;
  readonly readonly?: boolean;
  placeholder?(): string;
  /** The name of the text for screen readers. */
  label(): string;
  readonly className?: string;
  words(): EdnaLabels;
  problem(sentence: string): void;
  busy?(yes: boolean): void;
  /** The text changed. */
  changed(): void;
  /** Anything changed, such as where the cursor is. */
  moved(): void;
}

/** Starts a text editor. Both the rich text editor and the builder do it here. */
export function startText(start: TextStart): Editor {
  const editor = new Editor({
    element: start.mount ? { mount: start.element } : start.element,
    extensions: textExtensions(start.profile, {
      placeholder: () => start.placeholder?.() ?? '',
      content: start.line ? 'inline*' : start.table ? 'table' : undefined,
    }),
    injectCSS: false, // ours has what is needed, and a strict Content-Security-Policy refuses Tiptap's
    editable: !start.readonly,
    editorProps: {
      attributes: () => ({
        role: 'textbox',
        'aria-multiline': String(!start.line),
        'aria-label': start.label(),
        ...(start.className ? { class: start.className } : {}),
      }),
    },
    onUpdate: () => start.changed(),
    onTransaction: () => start.moved(),
  });
  const host = hostOf(editor);
  host.words = () => start.words();
  host.problem = (sentence) => start.problem(sentence);
  host.busy = (yes) => start.busy?.(yes);
  for (const part of host.parts) part.connect?.(editor);
  openText(editor, start.html);
  return editor;
}
