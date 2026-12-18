import { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { openText, textExtensions, textHtml, textTools } from '../rich-text/src/lib/engine';
import { hostOf } from '../rich-text/src/lib/host';
import type { EdnaTextProfile } from '../rich-text/src/lib/profile';

/** One thing a person does. Positions are ProseMirror's. */
export type Step =
  | { readonly select: readonly [from: number, to: number] }
  /** Presses on a whole block, such as a picture. */
  | { readonly press: number }
  | { readonly type: string }
  | { readonly enter: true }
  /** Any other key, by its name: 'Backspace', 'Delete'. */
  | { readonly key: string }
  /** Uses a tool: a value for a list or a colour, 'rows x columns' for a grid, the fields of a form. */
  | { readonly tool: string; readonly value?: string | null | Readonly<Record<string, string>> };

/** An editor with no component around it. */
export function bareEditor(profile: EdnaTextProfile, html: string): Editor {
  const editor = new Editor({
    element: document.createElement('div'),
    extensions: textExtensions(profile),
    injectCSS: false,
  });
  for (const part of hostOf(editor).parts) part.connect?.(editor);
  openText(editor, html);
  return editor;
}

/** A key as the editor gets it from the keyboard: each part may say what it does where the cursor is. */
export function pressKey(editor: Editor, key: string): void {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  editor.view.someProp('handleKeyDown', (handle) => handle(editor.view, event));
}

export function doStep(editor: Editor, profile: EdnaTextProfile, step: Step): void {
  if ('select' in step) {
    editor.commands.setTextSelection({ from: step.select[0], to: step.select[1] });
  } else if ('press' in step) {
    const { state, view } = editor;
    view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, step.press)));
  } else if ('type' in step) {
    editor.commands.command(({ tr }) => !!tr.insertText(step.type));
  } else if ('enter' in step) {
    pressKey(editor, 'Enter');
  } else if ('key' in step) {
    pressKey(editor, step.key);
  } else {
    const tool = textTools(profile).find(({ id }) => id === step.tool);
    const { value } = step;
    if (tool?.kind === 'button') tool.run(editor);
    else if (tool?.kind === 'select') tool.pick(editor, String(value ?? ''));
    else if (tool?.kind === 'color') tool.pick(editor, value ? String(value) : null);
    else if (tool?.kind === 'list') tool.pick(editor, String(value));
    else if (tool?.kind === 'grid') {
      const [rows, columns] = String(value).split('x').map(Number);
      tool.pick(editor, rows!, columns!);
    } else if (tool?.kind === 'form') tool.submit(editor, value as Record<string, string>);
    else throw new Error(`No tool "${step.tool}" to use in a test`);
  }
}

/** Opens a text, does the steps with the profile's own tools, and gives back the HTML. */
export function play(profile: EdnaTextProfile, html: string, steps: readonly Step[] = []): string {
  const editor = bareEditor(profile, html);
  for (const step of steps) doStep(editor, profile, step);
  const result = textHtml(editor);
  editor.destroy();
  return result;
}
