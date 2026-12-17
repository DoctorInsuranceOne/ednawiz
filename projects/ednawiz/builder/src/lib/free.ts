import { pixels, short } from './css';
import type { Box, Part, Stage, StyleChange } from './stage';

/*
 * A thing placed freely stands where it is put, inside its section. Its place from the left and its width
 * are kept as parts of the section's content (%), so that it keeps its place when the window gets a little
 * narrower. Its place from the top is in pixels.
 *
 * It never leaves the things it was among, which is what lets every width be arranged by itself: at the
 * widths that stack it is back in its line, with the size it had, until somebody places it there too.
 */

/** What is changed on a thing when it is freed, and given back when it returns to its line. */
const CHANGED = ['width', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left'] as const;
const NO_MARGIN = {
  'margin-top': '0px',
  'margin-right': '0px',
  'margin-bottom': '0px',
  'margin-left': '0px',
} as const;
/** These take the width of their words, unless somebody gives them one. */
const OWN_WIDTH = new Set(['button', 'space', 'rule']);

export function isFree(stage: Stage, part: Part, at = stage.at()): boolean {
  return stage.style(part, at)['position'] === 'absolute';
}

/** What a free thing is placed in: the content of its section, or a box that is free itself. */
export function groundOf(stage: Stage, part: Part): Part {
  let each = part.parent()!;
  while (stage.kind(each) !== 'inside' && !isFree(stage, each) && each.parent())
    each = each.parent()!;
  return each;
}

/** Where it is on its ground. */
export function placeOf(stage: Stage, part: Part): Box {
  const ground = stage.room(groundOf(stage, part));
  const box = stage.box(part);
  return { ...box, left: box.left - ground.left, top: box.top - ground.top };
}

function across(stage: Stage, ground: Part, distance: number): string {
  return `${short((100 * distance) / (stage.room(ground).width || 1), 3)}%`;
}

/** What holds free things never gets lower than they need, at the width being arranged. */
export function makeRoom(stage: Stage, ground: Part, height: number): void {
  const now = pixels(stage.style(ground)['min-height']) ?? 0;
  if (height > now) stage.setStyle(ground, { 'min-height': `${Math.ceil(height)}px` });
}

/** Takes it out of its line and leaves it where it is, or puts it at `place`. */
export function free(stage: Stage, part: Part, place = placeOf(stage, part)): void {
  if (!stage.up(part, 'inside') || isFree(stage, part)) return;
  const ground = groundOf(stage, part);
  const before = stage.style(part);
  const height = stage.box(ground).height;
  const width = OWN_WIDTH.has(stage.kind(part)) ? undefined : place.width;

  stage.widths.forEach((each, at) => {
    if (!each.stacks || at <= stage.at() || stage.own(part, at)['position']) return;
    const back: Record<string, string> = { position: 'static', left: 'auto', top: 'auto' };
    for (const name of CHANGED) back[name] = before[name] ?? (name === 'width' ? 'auto' : '0px');
    stage.setStyle(part, back, at);
    if (!stage.own(ground, at)['min-height']) stage.setStyle(ground, { 'min-height': '0px' }, at);
  });

  stage.setStyle(part, { position: 'absolute', ...NO_MARGIN });
  put(stage, part, { ...place, width });
  makeRoom(stage, ground, height);
}

/** Moves or sizes a free thing. Numbers are pixels on its ground. */
export function put(
  stage: Stage,
  part: Part,
  place: { left?: number; top?: number; width?: number; height?: number },
): void {
  const ground = groundOf(stage, part);
  const change: Record<string, string | null> = {};
  if (place.left !== undefined) change['left'] = across(stage, ground, place.left);
  if (place.top !== undefined) change['top'] = `${Math.round(place.top)}px`;
  if (place.width !== undefined) change['width'] = across(stage, ground, place.width);
  stage.setStyle(part, change);
  if (place.top !== undefined && place.height !== undefined) {
    makeRoom(stage, ground, place.top + place.height);
  }
}

/** Puts it back in its line, at the width being arranged. */
export function unfree(stage: Stage, part: Part): void {
  if (!isFree(stage, part)) return;
  const at = stage.at();
  const gone: Record<string, string | null> = {
    position: null,
    left: null,
    top: null,
    'z-index': null,
  };
  if (at > 0) {
    for (const name of CHANGED) gone[name] = null;
    const wider = isFree(stage, part, at - 1);
    stage.setStyle(
      part,
      wider ? { ...gone, position: 'static', left: 'auto', top: 'auto', width: 'auto' } : gone,
    );
    return;
  }
  // The size it had is kept at the widths that stack, where it never stopped being in line.
  const kept = stage.widths.findIndex(
    (_width, each) => each > 0 && stage.own(part, each)['position'] === 'static',
  );
  const before = kept > 0 ? stage.own(part, kept) : {};
  for (const name of CHANGED) {
    const value = before[name];
    gone[name] = !value || value === 'auto' || value === '0px' ? null : value;
  }
  stage.setStyle(part, gone, 0);
  if (kept > 0) {
    const clean: StyleChange = Object.fromEntries(
      ['position', 'left', 'top', ...CHANGED].map((name) => [name, null]),
    );
    stage.setStyle(part, clean, kept);
  }
}

/** Every free thing on the same ground as this one, and not this one. */
function besides(stage: Stage, part: Part): Part[] {
  const ground = groundOf(stage, part);
  const found: Part[] = [];
  const look = (holder: Part) => {
    for (const each of stage.inner(holder)) {
      const loose = isFree(stage, each);
      if (loose && each !== part) found.push(each);
      if (!loose) look(each); // what is in a free box is on a ground of its own
    }
  };
  look(ground);
  return found;
}

/** In front of everything it can cover, or behind it all: -1 is behind what stands in line too. */
export function layer(stage: Stage, part: Part, to: 'front' | 'back'): void {
  const others = besides(stage, part).map((each) => Number(stage.style(each)['z-index']) || 0);
  const index = to === 'front' ? Math.max(0, ...others) + 1 : Math.min(0, ...others) - 1;
  stage.setStyle(part, { 'z-index': String(index) });
}

// Lining up ------------------------------------------------------------------------------------------

/** A line to show where something is lined up with something else. */
export interface Guide {
  readonly axis: 'x' | 'y';
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

const NEAR = 6;

/** The start, the middle and the end of a box, on one axis. */
function marks(box: Box, axis: 'x' | 'y'): number[] {
  const start = axis === 'x' ? box.left : box.top;
  const size = axis === 'x' ? box.width : box.height;
  return [start, start + size / 2, start + size];
}

/**
 * Finds what a moving box is nearly in line with. `edges` says which of its three marks move: all of them
 * when it is dragged, one when a side is. `near` is in the page's own pixels.
 */
export function lineUp(
  moving: Box,
  others: readonly Box[],
  edges: { x: readonly number[]; y: readonly number[] } = { x: [0, 1, 2], y: [0, 1, 2] },
  near = NEAR,
): { readonly x: number; readonly y: number; readonly guides: Guide[] } {
  const guides: Guide[] = [];
  const found = { x: 0, y: 0 };
  for (const axis of ['x', 'y'] as const) {
    const mine = marks(moving, axis).filter((_mark, index) => edges[axis].includes(index));
    let best: { by: number; at: number; other: Box } | null = null;
    for (const other of others) {
      for (const at of marks(other, axis)) {
        for (const mark of mine) {
          const by = at - mark;
          if (Math.abs(by) <= near && (!best || Math.abs(by) < Math.abs(best.by))) {
            best = { by, at, other };
          }
        }
      }
    }
    if (!best) continue;
    found[axis] = best.by;
    const cross = axis === 'x' ? 'y' : 'x';
    const ends = [...marks(moving, cross), ...marks(best.other, cross)];
    guides.push({ axis, at: best.at, from: Math.min(...ends), to: Math.max(...ends) });
  }
  return { ...found, guides };
}
