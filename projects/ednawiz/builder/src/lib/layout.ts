import { readShares, withColumn, withoutColumn, writeShares } from './columns';
import type { Part, Stage } from './stage';
import { type EdnaKind, type Thing, columnOf, sectionOf, thing } from './things';

export const TRACKS = 'grid-template-columns';
export const MOST_COLUMNS = 6;

/** Where something lands on the page. */
export interface Landing {
  readonly into: Part;
  readonly at: number;
  /** A change of places only, among what it stands with now. `at` counts those that are in line. */
  readonly among?: boolean;
  /** In a new column there, instead of among the things. `into` is the columns. */
  readonly column?: boolean;
  /** At a side of this thing, which makes two columns of them. */
  readonly beside?: { readonly thing: Part; readonly side: 'left' | 'right' };
}

/** How many columns stand side by side at a width. One when they are stacked. */
export function sideBySide(stage: Stage, columns: Part, at = stage.at()): number {
  const shares = readShares(stage.style(columns, at)[TRACKS]);
  return shares?.length ?? stage.inner(columns).length;
}

/** Puts something new on the page, or something that was already there in another place. */
export function land(stage: Stage, what: Part | Thing, landing: Landing): Part {
  if (landing.among && !isThing(what)) {
    arrange(stage, what, landing.at);
    return what;
  }
  const from = isThing(what) ? null : (what.parent() ?? null);
  const put = (into: Part, at: number): Part => {
    if (isThing(what)) return addThing(stage, what, into, at);
    stage.move(what, into, at);
    return what;
  };
  const kind = isThing(what) ? what.kind : stage.kind(what);
  let result: Part;
  if (landing.beside) {
    const { thing: other, side } = landing.beside;
    const columns = addThing(
      stage,
      columnsOf([columnOf([]), columnOf([])]),
      other.parent()!,
      other.index(),
    );
    const [first, second] = stage.inner(columns);
    stage.move(other, side === 'left' ? second! : first!, 0);
    result = put(side === 'left' ? first! : second!, 0);
  } else if (landing.column) {
    result = put(addColumn(stage, landing.into, landing.at), 0);
  } else if (landing.into === stage.page && kind !== 'section') {
    const section = stage.add(sectionOf([]), stage.page, landing.at);
    result = put(stage.insideOf(section), 0);
  } else {
    result = put(landing.into, landing.at);
  }
  keepOrder(stage, result.parent()!);
  if (from && from !== result.parent()) tidy(stage, from);
  return result;
}

export function columnsOf(columns: readonly Thing[]): Thing {
  const style = {
    display: 'grid',
    [TRACKS]: writeShares(columns.map(() => 1)),
    gap: '24px',
  };
  return thing('columns', 'div', style, columns);
}

/** Adds something new. Columns are told to stack at the widths that stack. */
function addThing(stage: Stage, what: Thing, into: Part, at: number): Part {
  const added = stage.add(what, into, at);
  stackColumns(stage, added);
  return added;
}

/** Columns stand one under the other at the widths that stack, unless they say something else there. */
export function stackColumns(stage: Stage, component: Part): void {
  if (stage.kind(component) === 'columns') {
    stage.widths.forEach((width, at) => {
      if (width.stacks && at > 0 && !stage.own(component, at)[TRACKS]) {
        stage.setStyle(component, { [TRACKS]: writeShares([1]) }, at);
      }
    });
  }
  for (const each of stage.inner(component)) stackColumns(stage, each);
}

/** Changes the shares at every width where all the columns stand side by side. */
function changeShares(
  stage: Stage,
  columns: Part,
  count: number,
  change: (shares: readonly number[]) => number[],
): void {
  stage.widths.forEach((_width, at) => {
    const shares = readShares(stage.own(columns, at)[TRACKS]);
    if (shares?.length === count) {
      stage.setStyle(columns, { [TRACKS]: writeShares(change(shares)) }, at);
    }
  });
}

export function addColumn(stage: Stage, columns: Part, at: number): Part {
  const count = stage.inner(columns).length;
  const column = stage.add(columnOf([]), columns, at);
  changeShares(stage, columns, count, (shares) => withColumn(shares, at));
  return column;
}

/**
 * Takes a column away with what is in it, except what was placed freely: that is somewhere else on the
 * screen. Columns with only one left are no columns.
 */
export function removeColumn(stage: Stage, column: Part): void {
  const columns = column.parent()!;
  for (const each of [...stage.inner(column)]) {
    if (stage.own(each, 0)['position'] === 'absolute') {
      stage.move(each, columns.parent()!, columns.index() + 1);
    }
  }
  const at = column.index();
  const count = stage.inner(columns).length;
  stage.remove(column);
  changeShares(stage, columns, count, (shares) => withoutColumn(shares, at));
  if (count > 2) return;
  const into = columns.parent()!;
  const [last] = stage.inner(columns);
  let place = columns.index();
  for (const each of last ? [...stage.inner(last)] : []) stage.move(each, into, place++);
  stage.remove(columns);
}

/** Makes it this many columns. What was in the ones that go away moves to the last one that stays. */
export function setColumns(stage: Stage, columns: Part, count: number): void {
  while (stage.inner(columns).length < count) {
    addColumn(stage, columns, stage.inner(columns).length);
  }
  while (stage.inner(columns).length > Math.max(2, count)) {
    const all = stage.inner(columns);
    const last = all[all.length - 1]!;
    const stays = all[all.length - 2]!;
    for (const each of [...stage.inner(last)]) stage.move(each, stays, stage.inner(stays).length);
    removeColumn(stage, last);
  }
}

/** A column that was emptied by taking its last thing out goes away. */
export function tidy(stage: Stage, left: Part): void {
  if (stage.isThere(left) && stage.kind(left) === 'column' && !stage.inner(left).length) {
    removeColumn(stage, left);
  }
}

export function remove(stage: Stage, component: Part): void {
  if (stage.kind(component) === 'column') removeColumn(stage, component);
  else stage.remove(component);
}

/** Makes another one, right after it. */
export function copy(stage: Stage, component: Part): Part {
  if (stage.kind(component) !== 'column') return stage.copy(component);
  // A new column makes the room, and the copy takes its place.
  const made = addColumn(stage, component.parent()!, component.index() + 1);
  const copied = stage.copy(component);
  stage.remove(made);
  return copied;
}

/** The thing before or after it in line: free things are not in line. */
export function neighbour(stage: Stage, part: Part, by: -1 | 1): Part | null {
  const all = part.parent() ? inLine(stage, part.parent()!) : [];
  return all[all.indexOf(part) + by] ?? null;
}

function orderOf(stage: Stage, part: Part, at = stage.at()): number {
  return Number(stage.style(part, at)['order']) || 0;
}

/** What is in it and stands in line, in the order it has at the width being arranged. */
export function inLine(stage: Stage, holder: Part, at = stage.at()): Part[] {
  return stage
    .inner(holder)
    .filter((each) => stage.style(each, at)['position'] !== 'absolute')
    .sort((a, b) => orderOf(stage, a, at) - orderOf(stage, b, at));
}

/**
 * True when changing the order here must not change it at the wider widths, and can be done so: the things
 * then get an order of their own for this width.
 */
export function hasOwnOrder(stage: Stage, holder: Part): boolean {
  return stage.at() > 0 && /flex|grid/.test(stage.style(holder)['display'] ?? '');
}

/** Puts it at a place among the things it stands in line with. */
export function arrange(stage: Stage, part: Part, to: number): void {
  const holder = part.parent()!;
  const line = inLine(stage, holder);
  const from = line.indexOf(part);
  line.splice(from, 1);
  line.splice(to, 0, part);
  if (hasOwnOrder(stage, holder)) {
    writeOrder(stage, line, stage.at());
    return;
  }
  if (stage.kind(part) === 'column') {
    // The widths go with the columns.
    changeShares(stage, holder, line.length, (shares) => {
      const next = [...shares];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }
  const next = line[to + 1];
  stage.move(part, holder, next ? next.index() : stage.inner(holder).length);
  keepOrder(stage, holder);
}

/** An order that is the one of the page itself needs no saying. */
function writeOrder(stage: Stage, line: readonly Part[], at: number): void {
  const natural = line.every((each, index) => !index || each.index() > line[index - 1]!.index());
  const said = line.some((each) => orderOf(stage, each, at - 1));
  line.forEach((each, index) => {
    stage.setStyle(each, { order: natural && !said ? null : String(index) }, at);
  });
}

/** After something was added or moved, it takes its place in the orders of the narrower widths too. */
function keepOrder(stage: Stage, holder: Part): void {
  const all = stage.inner(holder);
  for (let at = 1; at < stage.widths.length; at++) {
    const said = (each: Part) => stage.own(each, at)['order'] !== undefined;
    if (!all.some(said) || all.every(said)) continue;
    const line = inLine(stage, holder, at).filter(said);
    all.forEach((each, index) => {
      if (said(each)) return;
      const before = all[index - 1];
      line.splice(before ? line.indexOf(before) + 1 : 0, 0, each);
    });
    writeOrder(stage, line, at);
  }
}

/** Moves it one place up or down. */
export function step(stage: Stage, part: Part, by: -1 | 1): void {
  if (!neighbour(stage, part, by)) return;
  arrange(stage, part, inLine(stage, part.parent()!).indexOf(part) + by);
}

/** Where something chosen from the list goes: after what is selected, or at the end of the page. */
export function nextTo(stage: Stage, kind: EdnaKind): Landing {
  const selected = stage.selected();
  const { page } = stage;
  const section = stage.up(selected, 'section');
  if (kind === 'section' || !selected || !section) {
    const at = section ? section.index() + 1 : stage.inner(page).length;
    const last = stage.inner(page)[at - 1];
    if (kind === 'section' || !last) return { into: page, at };
    return { into: stage.insideOf(last), at: stage.inner(stage.insideOf(last)).length };
  }
  if (selected === section) {
    const into = stage.insideOf(section);
    return { into, at: stage.inner(into).length };
  }
  if (stage.holds(selected)) return { into: selected, at: stage.inner(selected).length };
  return { into: selected.parent()!, at: selected.index() + 1 };
}

function isThing(what: Part | Thing): what is Thing {
  return typeof (what as Thing).tag === 'string';
}
