import type { Editor } from '@tiptap/core';
import type { Node, ResolvedPos } from '@tiptap/pm/model';
import { type EditorState, NodeSelection, TextSelection, type Transaction } from '@tiptap/pm/state';

/** A block that can be moved as a whole, and where it starts. */
export interface Block {
  readonly pos: number;
  readonly node: Node;
}

/** The element something in the text is drawn as. */
export function elementAt(editor: Editor, pos: number): Element | null {
  const drawn = editor.view.nodeDOM(pos);
  // Not `instanceof`: a text that is written in a frame has elements of another window.
  return drawn?.nodeType === 1 ? (drawn as Element) : null;
}

/** Something the pointer is on as a whole, whatever part of it: a picture, with or without a caption. */
export function isWhole(node: Node | null | undefined): boolean {
  return !!node && (node.isAtom || node.type.name === 'image');
}

/**
 * The block a place is in: the list item when it is in a list, the block of a column when it is in one,
 * else the block of the page itself.
 */
export function blockAt($pos: ResolvedPos): Block | null {
  for (let depth = $pos.depth; depth > 0; depth--) {
    const node = $pos.node(depth);
    if (
      depth === 1 ||
      node.type.name === 'listItem' ||
      $pos.node(depth - 1).type.name === 'column'
    ) {
      return { pos: $pos.before(depth), node };
    }
  }
  const node = $pos.nodeAfter;
  return node ? { pos: $pos.pos, node } : null;
}

/** The block the person is working on: the one that is selected, or the one the cursor is in. */
export function currentBlock(state: EditorState): Block | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.isBlock) {
    return { pos: selection.from, node: selection.node };
  }
  return blockAt(selection.$from);
}

/** Takes a block away, with what it leaves empty around it: a list with no items left goes too. */
export function removeBlock(change: Transaction, pos: number): void {
  const node = change.doc.nodeAt(pos);
  if (!node) return;
  const $pos = change.doc.resolve(pos);
  let depth = $pos.depth;
  let [from, to] = [pos, pos + node.nodeSize];
  while (depth > 0 && $pos.node(depth).childCount === 1 && !$pos.node(depth).type.spec.isolating) {
    [from, to] = [$pos.before(depth), $pos.after(depth)];
    depth--;
  }
  const paragraph = change.doc.type.schema.nodes['paragraph'];
  // A page, or a cell of a table, is never left with nothing in it.
  if ($pos.node(depth).childCount === 1 && paragraph) {
    change.replaceWith(from, to, paragraph.create());
  } else change.delete(from, to);
}

/**
 * Moves the block at `from` to `to`, a place between two blocks, and selects it there. `attrs` change with
 * it, in the same step of the history. Answers false, with nothing changed, when it would stay as it is.
 */
export function moveBlock(
  change: Transaction,
  from: number,
  to: number,
  attrs: Readonly<Record<string, unknown>> = {},
): boolean {
  const node = change.doc.nodeAt(from);
  if (!node) return false;
  const end = from + node.nodeSize;
  if (to > from && to < end) return false; // into itself
  const changed = Object.entries(attrs).some(([name, value]) => node.attrs[name] !== value);
  const moved = changed
    ? node.type.create({ ...node.attrs, ...attrs }, node.content, node.marks)
    : node;
  if (to === from || to === end) {
    if (!changed) return false;
    change.replaceWith(from, end, moved);
    change.setSelection(NodeSelection.create(change.doc, from));
    return true;
  }
  change.insert(to, moved);
  const steps = change.steps.length;
  removeBlock(change, to <= from ? from + node.nodeSize : from);
  const at = change.mapping.slice(steps).map(to, 1);
  change.setSelection(NodeSelection.create(change.doc, at));
  return true;
}

/** Swaps the current block with the one before or after it. The cursor stays where it was in the text. */
export function stepBlock(state: EditorState, change: Transaction, by: -1 | 1): boolean {
  const block = currentBlock(state);
  if (!block) return false;
  const $pos = state.doc.resolve(block.pos);
  const index = $pos.index();
  const other = index + by;
  if (other < 0 || other >= $pos.parent.childCount) return false;
  const size = $pos.parent.child(other).nodeSize;
  const to = by < 0 ? block.pos - size : block.pos + block.node.nodeSize + size;
  const { selection } = state;
  if (!moveBlock(change, block.pos, to)) return false;
  if (selection instanceof TextSelection) {
    const shift = by < 0 ? -size : size;
    change.setSelection(
      TextSelection.create(change.doc, selection.anchor + shift, selection.head + shift),
    );
  }
  change.scrollIntoView();
  return true;
}

/** Puts a copy right after the current block, and selects the copy. */
export function copyBlock(state: EditorState, change: Transaction): boolean {
  const block = currentBlock(state);
  if (!block) return false;
  const after = block.pos + block.node.nodeSize;
  change.insert(after, block.node);
  change.setSelection(NodeSelection.create(change.doc, after)).scrollIntoView();
  return true;
}
