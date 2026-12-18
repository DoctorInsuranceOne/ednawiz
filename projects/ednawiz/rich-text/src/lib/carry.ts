import type { Editor } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { ɵfollow as follow } from 'ednawiz';
import { isWhole, moveBlock } from './blocks';
import { hostOf } from './host';

/** This much of a block, at each side, is where a picture is dropped beside its text. */
const SIDE = 0.3;

export type Side = 'left' | 'right';

/** Where a carried block would land. */
interface Landing {
  readonly pos: number;
  readonly side: Side | null;
  readonly mark: { left: number; top: number; width: number; height: number };
}

export interface Carried {
  readonly pos: number;
  readonly node: Node;
  /** It may also be dropped at the side of a text, which then runs around it. */
  readonly sides?: boolean;
  /** What changes in the block when it lands, such as the side it stands at. */
  landed?(side: Side | null): Readonly<Record<string, unknown>>;
  /** The press ended without a drag. */
  pressed?(): void;
}

/** Columns do not go into columns: there would be no room left to read. */
function holdsColumns(node: Node): boolean {
  if (node.type.name === 'columns') return true;
  let holds = false;
  node.descendants((each) => {
    if (each.type.name === 'columns') holds = true;
    return !holds;
  });
  return holds;
}

/** Finds the gap between two blocks that is nearest to the pointer and can take this block. */
export function landingAt(
  view: EditorView,
  x: number,
  y: number,
  carried: Carried,
): Landing | null {
  const page = view.dom.getBoundingClientRect();
  const style = getComputedStyle(view.dom);
  const left = page.left + parseFloat(style.paddingLeft) + 1;
  const right = page.right - parseFloat(style.paddingRight) - 1;
  const at = view.posAtCoords({
    left: Math.min(Math.max(x, left), right),
    top: Math.min(Math.max(y, page.top + 1), page.bottom - 1),
  });
  if (!at) return null;
  const { doc } = view.state;
  const $pos = doc.resolve(at.inside >= 0 && isWhole(doc.nodeAt(at.inside)) ? at.inside : at.pos);
  const columns = holdsColumns(carried.node);

  for (let depth = $pos.depth; depth >= 0; depth--) {
    const parent = $pos.node(depth);
    const index = $pos.index(depth);
    if (!parent.canReplaceWith(index, index, carried.node.type)) continue;
    if (columns && insideColumn($pos, depth)) continue;
    if (depth > 0 && atEdge(view, $pos, depth, y)) continue;
    // The block under the pointer, or the last one when the pointer is below them all.
    const child = Math.min(index, parent.childCount - 1);
    if (child < 0) continue;
    const start = $pos.posAtIndex(child, depth);
    const node = parent.child(child);
    const element = view.nodeDOM(start);
    if (!(element instanceof view.dom.ownerDocument.defaultView!.HTMLElement)) continue;
    const box = element.getBoundingClientRect();

    const beside = carried.sides && node.isTextblock && start !== carried.pos;
    const share = (x - box.left) / (box.width || 1);
    const side = !beside ? null : share < SIDE ? 'left' : share > 1 - SIDE ? 'right' : null;
    if (side) {
      const width = box.width * SIDE;
      return {
        pos: start,
        side,
        mark: {
          left: side === 'left' ? box.left : box.right - width,
          top: box.top,
          width,
          height: Math.max(24, Math.min(box.height, 96)),
        },
      };
    }
    const after = y > box.top + box.height / 2;
    return {
      pos: after ? start + node.nodeSize : start,
      side: null,
      mark: { left: box.left, top: after ? box.bottom : box.top, width: box.width, height: 0 },
    };
  }
  return null;
}

/** Right at the top or the bottom of a quote or a list, the place meant is outside it. */
function atEdge(
  view: EditorView,
  $pos: ReturnType<Node['resolve']>,
  depth: number,
  y: number,
): boolean {
  if ($pos.node(depth).type.spec.isolating) return false;
  const element = view.nodeDOM($pos.before(depth));
  if (!(element instanceof Element)) return false;
  const box = element.getBoundingClientRect();
  const edge = Math.min(8, box.height / 4);
  return y < box.top + edge || y > box.bottom - edge;
}

function insideColumn($pos: ReturnType<Node['resolve']>, depth: number): boolean {
  for (let each = depth; each > 0; each--) {
    if ($pos.node(each).type.name === 'column') return true;
  }
  return false;
}

/** Makes something that follows the pointer, drawn by the browser over everything else. */
function ghostOf(view: EditorView, carried: Carried): HTMLElement {
  const document = view.dom.ownerDocument;
  const ghost = document.createElement('div');
  ghost.className = 'edna-ghost';
  ghost.popover = 'manual';
  const element = view.nodeDOM(carried.pos) as HTMLElement | null;
  const image = element?.querySelector?.('img');
  if (image && isWhole(carried.node)) {
    const small = document.createElement('img');
    small.src = image.src;
    ghost.append(small);
  } else {
    ghost.textContent = carried.node.textContent.trim().slice(0, 60) || '···';
  }
  return ghost;
}

/** The part of the page that scrolls around the text, or null when the window does. */
function scrollerOf(view: EditorView): HTMLElement | null {
  for (let each = view.dom.parentElement; each; each = each.parentElement) {
    if (
      each.scrollHeight > each.clientHeight + 1 &&
      /auto|scroll/.test(getComputedStyle(each).overflowY)
    ) {
      return each;
    }
  }
  return null;
}

/**
 * Follows the pointer from a press on a block: past a few pixels the block is carried, a line shows where
 * it would land, and letting go puts it there. Escape gives up. It works the same with a mouse, a pen or
 * a finger.
 */
export function carry(editor: Editor, press: PointerEvent, carried: Carried): void {
  const { view } = editor;
  const document = view.dom.ownerDocument;
  const window = document.defaultView!;
  const wrapper = view.dom.parentElement!;
  const ghost = ghostOf(view, carried);
  const mark = document.createElement('div');
  mark.className = 'edna-mark';
  let landing: Landing | null = null;

  follow(press, {
    start: () => {
      hostOf(editor).busy(true);
      document.body.append(ghost);
      ghost.showPopover?.();
      wrapper.append(mark);
      document.documentElement.classList.add('edna-carrying');
    },
    move: (x, y) => {
      ghost.style.left = `${x + 12}px`;
      ghost.style.top = `${y + 12}px`;
      landing = landingAt(view, x, y, carried);
      mark.hidden = !landing;
      if (!landing) return;
      const origin = wrapper.getBoundingClientRect();
      mark.classList.toggle('edna-mark--side', !!landing.side);
      mark.style.left = `${landing.mark.left - origin.left + wrapper.scrollLeft}px`;
      mark.style.top = `${landing.mark.top - origin.top + wrapper.scrollTop}px`;
      mark.style.width = `${landing.mark.width}px`;
      mark.style.height = landing.side ? `${landing.mark.height}px` : '';
    },
    scroller: () => {
      const scroller = scrollerOf(view);
      const box = scroller?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
      return {
        top: box.top,
        bottom: box.bottom,
        by: (distance) => (scroller ?? window).scrollBy(0, distance),
      };
    },
    press: () => carried.pressed?.(),
    drop: () => {
      if (!landing || editor.isDestroyed) return;
      const change = view.state.tr;
      const { pos, side } = landing;
      if (moveBlock(change, carried.pos, pos, carried.landed?.(side))) view.dispatch(change);
      view.focus();
    },
    end: () => {
      ghost.remove();
      mark.remove();
      document.documentElement.classList.remove('edna-carrying');
      hostOf(editor).busy(false);
    },
  });
}
