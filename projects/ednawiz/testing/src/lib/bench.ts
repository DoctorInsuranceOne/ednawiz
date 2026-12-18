import {
  type Editor,
  type EdnaTextProfile,
  ɵstartText as startText,
  ɵtextHtml as textHtml,
  ɵtextTools as textTools,
} from 'ednawiz/rich-text';

/** What a tool is used with: a value of a list or a colour, the fields of a form, a file, a grid's size. */
export type EdnaToolValue =
  | string
  | null
  | File
  | Readonly<Record<string, string>>
  | { readonly rows: number; readonly columns: number };

/**
 * A text editor with nothing around it, to try a profile in a test: what it keeps of some HTML, and what
 * its tools write. It works where there is no browser, as in jsdom.
 */
export interface EdnaTextBench {
  /** The Tiptap editor underneath. */
  readonly editor: Editor;
  /** Every sentence the editor showed as a problem, in order. */
  readonly problems: readonly string[];
  /** The HTML the editor would give back now. */
  html(): string;
  /** Opens other HTML. Undo does not bring back what was open before. */
  open(html: string): this;
  /** Selects the first place these words stand in, or puts the cursor after them with `'after'`. */
  find(words: string, where?: 'all' | 'after' | 'before'): this;
  /** Selects from one place to another, counted as ProseMirror counts them. */
  select(from: number, to?: number): this;
  /** Presses on a whole thing, such as a picture or a line: the first one, or the one with this number. */
  press(kind: string, number?: number): this;
  /** Types where the cursor is, in the place of what is selected. */
  type(text: string): this;
  /** Presses a key: 'Enter', 'Backspace', 'Delete', 'Tab'. */
  key(name: string): this;
  /**
   * Uses a tool of the profile, by its id. It answers what the tool said when it could not do it, as the
   * person would read it, and null when it did. For a form: an object with its fields, a `File`, or `null`
   * for its Remove. One of a form's other buttons is the form's id, a dot and the button's ('findReplace.all').
   */
  use(tool: string, value?: EdnaToolValue): Promise<string | null>;
  /** True while this tool is drawn as pressed, or is the open one of its kind. */
  active(tool: string): boolean;
  destroy(): void;
}

/**
 * Starts a text editor for a test.
 *
 * ```ts
 * const bench = ednaTextBench(profile, '<p>Read the news</p>');
 * await bench.find('news').use('link', { href: '/en/news' });
 * expect(bench.html()).toBe('<p>Read the <a href="/en/news">news</a></p>');
 * bench.destroy();
 * ```
 */
export function ednaTextBench(profile: EdnaTextProfile, html = ''): EdnaTextBench {
  const problems: string[] = [];
  const editor = startText({
    element: document.createElement('div'),
    profile,
    html,
    label: () => 'Text',
    words: () => ({}),
    problem: (sentence) => {
      if (sentence) problems.push(sentence);
    },
    changed: () => undefined,
    moved: () => undefined,
  });
  const tools = textTools(profile);
  const toolOf = (id: string) => {
    const tool = tools.find((each) => each.id === id);
    if (!tool) throw new Error(`The profile has no tool "${id}".`);
    return tool;
  };

  const bench: EdnaTextBench = {
    editor,
    problems,
    html: () => textHtml(editor),
    open(other) {
      editor.commands.setContent(other, { emitUpdate: false });
      return bench;
    },
    find(words, where = 'all') {
      let found: { from: number; to: number } | null = null;
      editor.state.doc.descendants((node, pos) => {
        if (found || !node.isTextblock) return !found;
        const at = node.textContent.indexOf(words);
        if (at < 0) return true;
        // Text and the things that stand in a line each take one place.
        let from = pos + 1;
        let left = at;
        node.forEach((child, offset) => {
          if (left < 0) return;
          const size = child.isText ? child.text!.length : 0;
          if (child.isText && left <= size) {
            from = pos + 1 + offset + left;
            left = -1;
          } else left -= size;
        });
        found = { from, to: from + words.length };
        return false;
      });
      if (!found) throw new Error(`The text does not have "${words}" in one block.`);
      const { from, to } = found as { from: number; to: number };
      if (where === 'after') editor.commands.setTextSelection(to);
      else if (where === 'before') editor.commands.setTextSelection(from);
      else editor.commands.setTextSelection({ from, to });
      return bench;
    },
    select(from, to = from) {
      editor.commands.setTextSelection({ from, to });
      return bench;
    },
    press(kind, number = 1) {
      let seen = 0;
      let at = -1;
      editor.state.doc.descendants((node, pos) => {
        if (at < 0 && node.type.name === kind && ++seen === number) at = pos;
        return at < 0;
      });
      if (at < 0) throw new Error(`The text has no ${kind} number ${number}.`);
      editor.commands.setNodeSelection(at);
      return bench;
    },
    type(text) {
      editor.commands.command(({ tr }) => !!tr.insertText(text));
      return bench;
    },
    key(name) {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      editor.view.someProp('handleKeyDown', (handle) => handle(editor.view, event));
      return bench;
    },
    async use(id, value) {
      // 'findReplace.all': one of the other buttons of a form.
      const dot = id.lastIndexOf('.');
      const form = dot > 0 ? tools.find((each) => each.id === id.slice(0, dot)) : undefined;
      const action =
        form?.kind === 'form' && !tools.some((each) => each.id === id)
          ? form.actions?.find((each) => each.id === id.slice(dot + 1))
          : undefined;
      if (action) return action.run(editor, (value ?? {}) as Record<string, string>);
      const tool = toolOf(id);
      if (tool.kind === 'button') tool.run(editor);
      else if (tool.kind === 'select') tool.pick(editor, String(value ?? ''));
      else if (tool.kind === 'color') tool.pick(editor, value ? String(value) : null);
      else if (tool.kind === 'list') tool.pick(editor, String(value));
      else if (tool.kind === 'grid') {
        const { rows, columns } = value as { rows: number; columns: number };
        tool.pick(editor, rows, columns);
      } else if (tool.kind === 'file') return tool.pick(editor, value as File);
      else if (tool.kind === 'form') {
        if (value instanceof File) return tool.file ? tool.file.pick(editor, value) : null;
        if (value === null && tool.remove) {
          tool.remove(editor);
          return null;
        }
        return tool.submit(editor, (value ?? {}) as Record<string, string>);
      }
      return null;
    },
    active(id) {
      const tool = toolOf(id);
      return 'active' in tool && !!tool.active?.(editor);
    },
    destroy: () => editor.destroy(),
  };
  return bench;
}
