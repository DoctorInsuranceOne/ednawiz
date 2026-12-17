import { type Editor, Mark } from '@tiptap/core';
import { Bold } from '@tiptap/extension-bold';
import { Code } from '@tiptap/extension-code';
import { Italic } from '@tiptap/extension-italic';
import { Strike } from '@tiptap/extension-strike';
import { Underline } from '@tiptap/extension-underline';
import { EDNA_ICONS, type EdnaIconShapes } from 'ednawiz';
import type { EdnaButtonTool, EdnaTextPart } from '../part';

const raised = (name: 'superscript' | 'subscript', tag: 'sup' | 'sub') =>
  Mark.create({
    name,
    excludes: 'superscript subscript',
    parseHTML: () => [{ tag }],
    renderHTML: () => [tag, 0],
  });

/**
 * Bold, italic, underline and strikethrough, and under one more button: raised and lowered letters, and
 * code.
 */
export function textStyle(): EdnaTextPart {
  const tool = (
    id: string,
    label: string,
    icon: EdnaIconShapes | undefined,
    more: Partial<EdnaButtonTool> = {},
  ): EdnaButtonTool => ({
    kind: 'button',
    id,
    label,
    group: 'style',
    icon,
    run: (editor) => editor.chain().focus().toggleMark(id).run(),
    active: (editor) => editor.isActive(id),
    enabled: (editor) => editor.can().toggleMark(id),
    ...more,
  });
  const menu = { menu: 'moreStyles', group: 'more' };
  return {
    name: 'textStyle',
    extensions: [
      Bold,
      Code,
      Italic,
      Strike,
      Underline,
      raised('superscript', 'sup'),
      raised('subscript', 'sub'),
    ],
    tools: [
      tool('bold', 'Bold', EDNA_ICONS.bold),
      tool('italic', 'Italic', EDNA_ICONS.italic),
      tool('underline', 'Underline', EDNA_ICONS.underline),
      tool('strike', 'Strikethrough', EDNA_ICONS.strike),
      {
        kind: 'menu',
        id: 'moreStyles',
        label: 'More styles',
        group: 'style',
        icon: EDNA_ICONS.superscript,
        active: (editor) =>
          ['superscript', 'subscript', 'code'].some((name) => editor.isActive(name)),
      },
      tool('superscript', 'Raised, as in m²', EDNA_ICONS.superscript, menu),
      tool('subscript', 'Lowered, as in H₂O', EDNA_ICONS.subscript, menu),
      tool('code', 'Code', EDNA_ICONS.code, menu),
    ],
  };
}

/** What `clearStyles` takes off a block. Its kind, such as a heading or a list, stays. */
const BLOCK_LOOKS = ['textAlign', 'indent', 'lineSpacing'];

function clear(editor: Editor): void {
  editor
    .chain()
    .focus()
    .command(({ state, tr }) => {
      const { $from, $to, empty } = state.selection;
      const [from, to] = empty ? [$from.start(), $from.end()] : [$from.pos, $to.pos];
      for (const [name, mark] of Object.entries(state.schema.marks)) {
        if (name !== 'link') tr.removeMark(from, to, mark);
      }
      tr.setStoredMarks([]);
      state.doc.nodesBetween(from, to, (node, pos) => {
        for (const name of BLOCK_LOOKS) {
          const usual = node.type.spec.attrs?.[name]?.default ?? null;
          if (name in node.attrs && node.attrs[name] !== usual) {
            tr.setNodeAttribute(pos, name, usual);
          }
        }
      });
      return true;
    })
    .run();
}

/** Takes the looks off the text: sizes, colours, styles and alignment. Links and headings stay. */
export function clearStyles(): EdnaTextPart {
  return {
    name: 'clearStyles',
    tools: [
      {
        kind: 'button',
        id: 'clear',
        label: 'Plain text again',
        group: 'size',
        icon: EDNA_ICONS.clear,
        run: clear,
      },
    ],
  };
}
