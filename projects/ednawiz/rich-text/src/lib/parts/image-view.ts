import type { NodeViewRenderer } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import { ɵfollow as follow } from 'ednawiz';
import { carry } from '../carry';
import { ednaSay, hostOf } from '../host';
import { type PictureAttributes, changePicture } from './image';

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
/** Smaller than this, the corners would cover the picture. */
const SMALLEST = 24;

/**
 * The picture as it is drawn in the editor: the picture itself, with corners to resize it and the whole
 * of it to drag, and under it the caption, which is written in like any other text.
 */
export const pictureView: NodeViewRenderer = ({ editor, getPos, node: first }) => {
  const document = editor.view.dom.ownerDocument;
  let node: Node = first;
  let on = false;
  const dom = document.createElement('div');
  const frame = document.createElement('div');
  frame.className = 'edna-picture__frame';
  frame.contentEditable = 'false';
  const image = document.createElement('img');
  const size = document.createElement('span');
  size.className = 'edna-picture__size';
  size.hidden = true;
  image.draggable = false; // the browser's own drag would get in the way
  frame.append(image, size);
  const caption = document.createElement('div');
  caption.className = 'edna-picture__caption';
  dom.append(frame, caption);

  const draw = () => {
    const { src, alt, title, width, placement, href } = node.attrs as PictureAttributes;
    dom.className = `edna-picture edna-picture--${placement}`;
    dom.classList.toggle('edna-picture--on', on);
    dom.style.width = width ?? '';
    dom.classList.toggle('edna-picture--sized', !!width);
    dom.classList.toggle('edna-picture--linked', !!href);
    dom.classList.toggle('edna-picture--captioned', node.childCount > 0);
    // What an empty caption says, in the words of the app.
    dom.style.setProperty(
      '--edna-caption-hint',
      JSON.stringify(ednaSay(editor, 'image.captionHere')),
    );
    if (image.getAttribute('src') !== src) image.src = src;
    image.alt = alt ?? '';
    image.title = title ?? '';
  };

  const select = (): number | undefined => {
    const pos = getPos();
    if (pos === undefined) return undefined;
    const { state, view } = editor;
    if (!(state.selection instanceof NodeSelection) || state.selection.from !== pos) {
      view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
    }
    view.focus();
    return pos;
  };

  const resize = (press: PointerEvent, corner: (typeof CORNERS)[number]) => {
    if (!editor.isEditable || press.button !== 0) return;
    press.preventDefault();
    press.stopPropagation();
    const window = document.defaultView!;
    const pos = select();
    if (pos === undefined) return;
    const { placement } = node.attrs as PictureAttributes;
    const start = dom.getBoundingClientRect().width;
    const room = dom.parentElement?.clientWidth ?? start;
    const padding = dom.parentElement ? window.getComputedStyle(dom.parentElement) : null;
    const most = padding
      ? room - (parseFloat(padding.paddingLeft) || 0) - (parseFloat(padding.paddingRight) || 0)
      : room;
    // In the centre both sides move, so the corner keeps up with the pointer.
    const factor = (corner.endsWith('right') ? 1 : -1) * (placement === 'center' ? 2 : 1);
    let width = Math.round(start);
    hostOf(editor).busy(true);
    size.hidden = false;

    follow(press, {
      move: (x) => {
        const wanted = start + (x - press.clientX) * factor;
        width = Math.round(Math.min(Math.max(wanted, SMALLEST), most));
        dom.style.width = `${width}px`;
        dom.classList.add('edna-picture--sized');
        size.textContent = `${width} × ${Math.round(image.getBoundingClientRect().height)}`;
      },
      drop: () => {
        if (width !== Math.round(start)) changePicture(editor, pos, { width: `${width}px` });
      },
      end: () => {
        size.hidden = true;
        hostOf(editor).busy(false);
        draw();
      },
    });
  };

  for (const corner of CORNERS) {
    const handle = document.createElement('span');
    handle.className = `edna-picture__corner edna-picture__corner--${corner}`;
    handle.addEventListener('pointerdown', (event) => resize(event, corner));
    frame.append(handle);
  }

  image.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const was = on;
    const pos = select();
    // With a finger, the first touch selects and the next one drags: the page can still be scrolled.
    if (pos === undefined || !editor.isEditable || (event.pointerType === 'touch' && !was)) return;
    carry(editor, event, {
      pos,
      node,
      sides: true,
      landed: (side) => {
        if (side) return { placement: `wrap-${side}` };
        const { placement } = node.attrs as PictureAttributes;
        return placement.startsWith('wrap') ? { placement: 'center' } : {};
      },
    });
  });
  // Pressing on the picture must not start to select text.
  image.addEventListener('mousedown', (event) => event.preventDefault());

  /** In the caption the editor works as in any text. Everything else of the picture is ours. */
  const written = (target: EventTarget | globalThis.Node | null): boolean =>
    !!target && caption.contains(target as globalThis.Node);

  draw();
  return {
    dom,
    contentDOM: caption,
    update: (next) => {
      if (next.type !== node.type) return false;
      node = next;
      draw();
      return true;
    },
    selectNode: () => {
      on = true;
      draw();
    },
    deselectNode: () => {
      on = false;
      draw();
    },
    stopEvent: (event) =>
      !written(event.target) && /^(pointer|mouse|touch|click|drag)/.test(event.type),
    ignoreMutation: (mutation) => !written(mutation.target),
  };
};
