import type { Style } from './css';
import type { Part, Stage, StyleChange } from './stage';

/** The start of the class of a look that several things share. */
export const LOOK = 'edna-look-';
/** Where a look keeps the name the person gave it. */
const NAME = '--edna-look';
/**
 * What a look says: letters, colours, lines around, room inside. Where something stands and how large it
 * is stays its own.
 */
const SHARED =
  /^(color|font|line-height|letter-spacing|text-|background|border|box-shadow|opacity|padding)/;

/** A look that things of the page share: change it, and each of them changes. */
export interface EdnaLook {
  /** Its class. */
  readonly id: string;
  /** What the person called it. */
  readonly name: string;
}

const widths = (stage: Stage) => stage.widths.map((_width, at) => at);
const shared = (style: Style): Style =>
  Object.fromEntries(Object.entries(style).filter(([name]) => SHARED.test(name)));
const without = (style: Style): StyleChange =>
  Object.fromEntries(Object.keys(style).map((name) => [name, null]));

/** A name as it can be kept: one line, with nothing that would end the rule it is written in. */
function tidy(name: string): string {
  return name
    .replace(/[<>{}"\;\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

/** The look of something. Empty when it has none. */
export function lookOf(component: Part): string {
  return component.getClasses().find((name: string) => name.startsWith(LOOK)) ?? '';
}

/** What a look says at one width, and only there. */
export function lookStyle(stage: Stage, id: string, at: number): Style {
  const { [NAME]: _name, ...style } = stage.ruleStyle(`.${id}`, at) as Record<string, string>;
  return style;
}

/** The looks of the page, by name. */
export function looksOf(stage: Stage): EdnaLook[] {
  const found = new Map<string, string>();
  for (const rule of stage.engine.Css.getAll().models) {
    const id = /^\.(edna-look-[\w-]+)$/.exec(rule.selectorsToString())?.[1];
    if (!id) continue;
    const said = (rule.getStyle() as Record<string, string>)[NAME];
    const name = said ? tidy(said) : '';
    // One written by hand has no name: its class says what it is.
    if (name || !found.has(id)) found.set(id, name || id.slice(LOOK.length).replace(/[-_]+/g, ' '));
  }
  return [...found]
    .map(([id, name]) => ({ id, name }))
    .sort((one, other) => one.name.localeCompare(other.name));
}

/** A class for a name, which no other look has. */
function classFor(stage: Stage, name: string): string {
  const plain = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const taken = new Set(looksOf(stage).map(({ id }) => id));
  let id = LOOK + (plain || 'look');
  for (let count = 2; taken.has(id); count++) id = `${LOOK}${plain || 'look'}-${count}`;
  return id;
}

/** Whether something differs from its look, or has a look of its own to share. */
export function hasOwnLook(stage: Stage, component: Part): boolean {
  return widths(stage).some((at) => Object.keys(shared(stage.own(component, at))).length > 0);
}

/**
 * Gives something a look, or none. It then looks as the look says: what it had of its own for the same
 * things goes.
 */
export function setLook(stage: Stage, component: Part, id: string): void {
  for (const name of component.getClasses() as string[]) {
    if (name.startsWith(LOOK)) component.removeClass(name);
  }
  if (!id) return;
  component.addClass(id);
  const says = new Set(widths(stage).flatMap((at) => Object.keys(lookStyle(stage, id, at))));
  for (const at of widths(stage)) {
    const own = Object.keys(stage.own(component, at)).filter((name) => says.has(name));
    if (own.length)
      stage.setStyle(component, Object.fromEntries(own.map((name) => [name, null])), at);
  }
}

/**
 * Makes a look of how something looks, under a name, and gives it to that thing. Answers with a label key
 * when the name cannot be used.
 */
export function makeLook(stage: Stage, component: Part, typed: string): string | undefined {
  const name = tidy(typed);
  if (!name) return 'page.say.lookName';
  if (looksOf(stage).some((look) => look.name.toLowerCase() === name.toLowerCase())) {
    return 'page.say.lookTaken';
  }
  const id = classFor(stage, name);
  const before = lookOf(component);
  for (const at of widths(stage)) {
    const own = shared(stage.own(component, at));
    const style = { ...(before ? lookStyle(stage, before, at) : {}), ...own };
    // The name is what keeps a look on the page when it says nothing else yet.
    stage.setRuleStyle(`.${id}`, at === 0 ? { [NAME]: `"${name}"`, ...style } : style, at);
    stage.setStyle(component, without(own), at);
  }
  for (const each of component.getClasses() as string[]) {
    if (each.startsWith(LOOK)) component.removeClass(each);
  }
  component.addClass(id);
  return undefined;
}

/** The look becomes as this one is now, and with it every thing that has the look. */
export function updateLook(stage: Stage, component: Part): void {
  const id = lookOf(component);
  if (!id) return;
  for (const at of widths(stage)) {
    const own = shared(stage.own(component, at));
    if (!Object.keys(own).length) continue;
    stage.setRuleStyle(`.${id}`, own, at);
    stage.setStyle(component, without(own), at);
  }
}

function everything(stage: Stage, from: Part = stage.page): Part[] {
  return [from, ...stage.inner(from).flatMap((each) => everything(stage, each))];
}

/** How many things have a look. */
export function countWith(stage: Stage, id: string): number {
  return everything(stage).filter((each) => lookOf(each) === id).length;
}

/** Ends a look. Each thing that had it keeps how it looks, as its own. */
export function dropLook(stage: Stage, id: string): void {
  for (const component of everything(stage)) {
    if (lookOf(component) !== id) continue;
    /** What it has set itself at this width or a wider one wins over the look already. */
    const settled = new Set<string>();
    for (const at of widths(stage)) {
      for (const name of Object.keys(stage.own(component, at))) settled.add(name);
      const kept = Object.entries(lookStyle(stage, id, at)).filter(([name]) => !settled.has(name));
      if (kept.length) stage.setStyle(component, Object.fromEntries(kept), at);
    }
    component.removeClass(id);
  }
  for (const at of widths(stage)) stage.dropRule(`.${id}`, at);
}
