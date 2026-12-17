import { MOST_COLUMNS, type Landing, hasOwnOrder, inLine, sideBySide } from './layout';
import type { Box, Part, Stage } from './stage';
import type { EdnaKind } from './things';

/** A place something can be dropped at, and how to show it: a line, or a whole box when it is empty. */
export interface Target extends Landing {
  readonly mark: Box;
  readonly look: 'line' | 'side' | 'whole';
}

/** What is being carried over the page. */
export interface Carried {
  readonly kind: EdnaKind;
  /** It is on the page already. */
  readonly component?: Part;
}

/** This much at each side of a thing is where something is dropped beside it. */
const SIDE = 0.22;
const WIDEST_SIDE = 90;
/** These make no sense beside something else. */
const ALONE = new Set<EdnaKind>(['section', 'columns', 'space', 'rule']);

const right = (box: Box) => box.left + box.width;
const bottom = (box: Box) => box.top + box.height;

function isOver(box: Box, x: number, y: number): boolean {
  return x >= box.left && x <= right(box) && y >= box.top && y <= bottom(box);
}

/** How far a number is from a stretch. */
function away(value: number, from: number, to: number): number {
  return value < from ? from - value : value > to ? value - to : 0;
}

function nearest(stage: Stage, things: readonly Part[], x: number, y: number): Part | undefined {
  let best: { thing: Part; far: number } | undefined;
  for (const thing of things) {
    const box = stage.box(thing);
    const far = away(y, box.top, bottom(box)) * 4 + away(x, box.left, right(box));
    if (!best || far < best.far) best = { thing, far };
  }
  return best?.thing;
}

/** Finds where what is carried would land when it is let go at this point. */
export function targetAt(stage: Stage, x: number, y: number, carried: Carried): Target | null {
  const { page } = stage;
  const now = carried.component;
  // A column only changes places with the others. And at the narrower widths everything stays with what
  // it is with: only the order is their own.
  if (now && (carried.kind === 'column' || hasOwnOrder(stage, now.parent()!))) {
    return among(stage, now, x, y);
  }
  const sections = stage.inner(page).filter((each) => each !== carried.component);
  const last = sections[sections.length - 1];
  if (!last) return { into: page, at: 0, mark: stage.box(page), look: 'whole' };

  const under = stage.box(last);
  const fromBelow: Target = {
    into: page,
    at: last.index() + 1,
    mark: { ...under, top: bottom(under), height: 0 },
    look: 'line',
  };
  if (carried.kind === 'section') {
    const next = sections.find((each) => y < stage.box(each).top + stage.box(each).height / 2);
    if (!next) return fromBelow;
    return { into: page, at: next.index(), mark: { ...stage.box(next), height: 0 }, look: 'line' };
  }
  // Under the last section there is room for a new one.
  if (y > bottom(under) + 12) return fromBelow;
  const section = nearest(stage, sections, x, y)!;
  return inHolder(stage, stage.insideOf(section), x, y, carried);
}

function among(stage: Stage, part: Part, x: number, y: number): Target | null {
  const holder = part.parent()!;
  const others = inLine(stage, holder).filter((each) => each !== part);
  const near = nearest(stage, others, x, y);
  if (!near) return null;
  const { at, mark, look } = nextTo(stage, others, near, stage.box(holder), x, y);
  return { into: holder, at: others.indexOf(near) + at, among: true, mark, look };
}

/** Before a thing or after it, whichever side of it the pointer is on. `at` is 0 or 1. */
function nextTo(
  stage: Stage,
  line: readonly Part[],
  near: Part,
  room: Box,
  x: number,
  y: number,
): Pick<Target, 'at' | 'mark' | 'look'> {
  const box = stage.box(near);
  const other = line[line.indexOf(near) + 1] ?? line[line.indexOf(near) - 1];
  const middle = box.top + box.height / 2;
  const isAcross = other
    ? away(middle, stage.box(other).top, bottom(stage.box(other))) === 0
    : stage.kind(near) === 'column' && sideBySide(stage, near.parent()!) > 1;
  if (isAcross) {
    const after = x > box.left + box.width / 2;
    const mark = { ...box, left: after ? right(box) : box.left, width: 0 };
    return { at: after ? 1 : 0, mark, look: 'side' };
  }
  const after = y > middle;
  const mark = {
    left: room.left,
    width: room.width,
    top: after ? bottom(box) : box.top,
    height: 0,
  };
  return { at: after ? 1 : 0, mark, look: 'line' };
}

function inHolder(stage: Stage, holder: Part, x: number, y: number, carried: Carried): Target {
  const things = inLine(stage, holder).filter((each) => each !== carried.component);
  const all = stage.box(holder);
  const near = nearest(stage, things, x, y);
  if (!near) return { into: holder, at: stage.inner(holder).length, mark: all, look: 'whole' };

  const box = stage.box(near);
  if (isOver(box, x, y)) {
    const edge = Math.min(10, box.height / 4);
    const atEdge = y < box.top + edge || y > bottom(box) - edge;
    if (!atEdge && stage.kind(near) === 'columns') return inColumns(stage, near, x, y, carried);
    if (!atEdge && stage.kind(near) === 'box') return inHolder(stage, near, x, y, carried);
  }
  const beside = besideOf(stage, near, box, x, y, carried);
  if (beside) return beside;

  // Things may also stand side by side, in HTML that was made elsewhere.
  const { at, mark, look } = nextTo(stage, things, near, all, x, y);
  return { into: holder, at: near.index() + at, mark, look };
}

/** At a side of a thing. Of a thing in a column, it is the side of the whole column. */
function besideOf(
  stage: Stage,
  thing: Part,
  box: Box,
  x: number,
  y: number,
  carried: Carried,
): Target | null {
  if (stage.width().stacks || ALONE.has(carried.kind) || ALONE.has(stage.kind(thing))) return null;
  if (y < box.top || y > bottom(box)) return null;
  const holder = thing.parent()!;
  const room = stage.box(holder);
  const zone = Math.min(room.width * SIDE, WIDEST_SIDE);
  const side = x < room.left + zone ? 'left' : x > right(room) - zone ? 'right' : null;
  if (!side) return null;
  if (stage.kind(holder) === 'column') {
    return newColumn(stage, holder.parent()!, holder.index() + (side === 'right' ? 1 : 0));
  }
  return {
    into: holder,
    at: thing.index(),
    beside: { thing, side },
    mark: {
      ...box,
      left: side === 'left' ? Math.min(box.left, room.left) : right(room),
      width: 0,
    },
    look: 'side',
  };
}

function newColumn(stage: Stage, columns: Part, at: number): Target | null {
  const all = stage.inner(columns);
  if (all.length >= MOST_COLUMNS || sideBySide(stage, columns) < all.length) return null;
  const row = stage.box(columns);
  const before = all[at - 1] && stage.box(all[at - 1]!);
  const after = all[at] && stage.box(all[at]!);
  const left = before && after ? (right(before) + after.left) / 2 : before ? right(row) : row.left;
  return { into: columns, at, column: true, mark: { ...row, left, width: 0 }, look: 'side' };
}

function inColumns(stage: Stage, columns: Part, x: number, y: number, carried: Carried): Target {
  const all = stage.inner(columns);
  const stacked = sideBySide(stage, columns) < all.length;
  const over = all.find((each) => {
    const box = stage.box(each);
    return x >= box.left && x <= right(box) && (!stacked || isOver(box, x, y));
  });
  if (!over && !ALONE.has(carried.kind)) {
    // Between two columns.
    const at = all.filter((each) => stage.box(each).left < x).length;
    const between = newColumn(stage, columns, at);
    if (between) return between;
  }
  return inHolder(stage, over ?? nearest(stage, all, x, y)!, x, y, carried);
}
