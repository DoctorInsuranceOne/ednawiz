import { type Editor, Extension } from '@tiptap/core';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import { EDNA_ICONS, type EdnaIconShapes } from 'ednawiz';
import {
  type Block,
  blockAt,
  copyBlock,
  currentBlock,
  elementAt,
  isWhole,
  removeBlock,
  stepBlock,
} from '../blocks';
import { carry } from '../carry';
import { ednaSay } from '../host';
import type { EdnaButtonTool, EdnaTextPart } from '../part';

/** The block that was picked by its grip, or a picture that is selected. */
function picked(editor: Editor): Element | null {
  const { selection } = editor.state;
  if (!(selection instanceof NodeSelection) || !selection.node.isBlock) return null;
  return elementAt(editor, selection.from);
}

function drawIcon(shapes: EdnaIconShapes): SVGElement {
  const space = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(space, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS(space, tag);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    svg.append(shape);
  }
  return svg;
}

/** The grip at the left of the block under the pointer: drag it to move the block, press it to pick it. */
function grip(editor: Editor): Plugin {
  return new Plugin({
    view: (view) => {
      const wrapper = view.dom.parentElement!;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'edna-grip';
      button.tabIndex = -1; // the keyboard has Alt, Shift and the arrows
      button.hidden = true;
      button.append(drawIcon(EDNA_ICONS.grip));
      wrapper.append(button);
      const fingers = view.dom.ownerDocument.defaultView?.matchMedia?.('(pointer: coarse)').matches;
      let block: Block | null = null;

      const show = (next: Block | null) => {
        const element = next && editor.isEditable ? view.nodeDOM(next.pos) : null;
        block = element instanceof HTMLElement ? next : null;
        button.hidden = !block;
        if (!(element instanceof HTMLElement)) return;
        const box = element.getBoundingClientRect();
        const origin = wrapper.getBoundingClientRect();
        const line = parseFloat(getComputedStyle(element).lineHeight) || 24;
        const marker = next!.node.type.name === 'listItem' ? 20 : 0;
        button.style.left = `${box.left - origin.left - marker - 24}px`;
        button.style.top = `${box.top - origin.top + wrapper.scrollTop + Math.max(0, (Math.min(line, box.height) - 22) / 2)}px`;
      };

      const follow = (event: PointerEvent) => {
        if (
          event.pointerType === 'touch' ||
          event.buttons ||
          button.contains(event.target as Node)
        ) {
          return;
        }
        const page = view.dom.getBoundingClientRect();
        const left = page.left + parseFloat(getComputedStyle(view.dom).paddingLeft) + 2;
        const at = view.posAtCoords({ left: Math.max(event.clientX, left), top: event.clientY });
        if (!at) return show(null);
        const { doc } = view.state;
        const pos = at.inside >= 0 && isWhole(doc.nodeAt(at.inside)) ? at.inside : at.pos;
        show(blockAt(doc.resolve(pos)));
      };
      const leave = () => show(null);

      const press = (event: PointerEvent) => {
        if (event.button !== 0 || !block) return;
        event.preventDefault();
        const { pos } = block;
        const node = view.state.doc.nodeAt(pos);
        if (!node) return;
        carry(editor, event, {
          pos,
          node,
          pressed: () => {
            const { state } = view;
            view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
            view.focus();
          },
        });
      };

      wrapper.addEventListener('pointermove', follow);
      wrapper.addEventListener('pointerleave', leave);
      button.addEventListener('pointerdown', press);
      button.addEventListener('mousedown', (event) => event.preventDefault());

      return {
        update: (_view, before) => {
          button.title = ednaSay(editor, 'gripTitle');
          button.setAttribute('aria-label', button.title);
          // A finger cannot hover: there the grip stays at the block being worked on.
          if (fingers) show(editor.isFocused ? currentBlock(view.state) : null);
          else if (!view.state.doc.eq(before.doc)) show(null);
        },
        destroy: () => {
          wrapper.removeEventListener('pointermove', follow);
          wrapper.removeEventListener('pointerleave', leave);
          button.remove();
        },
      };
    },
  });
}

/**
 * Moves whole blocks: by a grip that shows at the left of each one, with the keyboard (Alt and Shift with
 * the up or down arrow), or with the tools beside a block that was picked.
 */
export function arrange(): EdnaTextPart {
  const step = (editor: Editor, by: -1 | 1): boolean =>
    editor.commands.command(({ state, tr, dispatch }) =>
      stepBlock(state, dispatch ? tr : state.tr, by),
    );
  const tool = (
    id: string,
    label: string,
    icon: EdnaIconShapes,
    run: (editor: Editor) => void,
    more: Partial<EdnaButtonTool> = {},
  ): EdnaButtonTool => ({
    kind: 'button',
    id,
    label,
    group: 'arrange',
    icon,
    beside: picked,
    run: (editor) => {
      run(editor);
      editor.view.focus();
    },
    ...more,
  });
  return {
    name: 'arrange',
    labels: { gripTitle: 'Drag to move. Press to pick.' },
    extensions: [
      Extension.create({
        name: 'ednaArrange',
        addKeyboardShortcuts() {
          return {
            'Alt-Shift-ArrowUp': () => step(this.editor, -1),
            'Alt-Shift-ArrowDown': () => step(this.editor, 1),
          };
        },
        addProseMirrorPlugins() {
          return [grip(this.editor)];
        },
      }),
    ],
    tools: [
      tool('moveUp', 'Move up', EDNA_ICONS.up, (editor) => step(editor, -1)),
      tool('moveDown', 'Move down', EDNA_ICONS.down, (editor) => step(editor, 1)),
      tool('duplicate', 'Make a copy', EDNA_ICONS.copy, (editor) =>
        editor.commands.command(({ state, tr }) => copyBlock(state, tr)),
      ),
      tool(
        'delete',
        'Delete',
        EDNA_ICONS.trash,
        (editor) =>
          editor.commands.command(({ state, tr }) => {
            removeBlock(tr, state.selection.from);
            return true;
          }),
        { danger: true },
      ),
    ],
  };
}
