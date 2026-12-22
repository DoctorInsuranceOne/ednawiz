import type { Style } from './css';
import type { Part, Stage, StyleChange } from './stage';
import { thing } from './things';

/*
 * A picture with a caption is two things in a `figure`: the picture, and a line of words under it that is
 * written on the page as every line is. The figure stands where the picture stood, as wide as it was, and
 * the picture fills it.
 */

/** How a figure holds its picture and its caption. A browser gives a `figure` margins of its own. */
const FIGURE: Style = {
  display: 'flex',
  'flex-direction': 'column',
  gap: '6px',
  'margin-top': '0px',
  'margin-right': '0px',
  'margin-bottom': '0px',
  'margin-left': '0px',
};

/** What a new caption looks like. It is changed as the looks of every line are. */
const CAPTION: Style = {
  'font-size': '0.875em',
  'line-height': '1.4',
  color: '#6b7280',
  'text-align': 'center',
};

/** These say what the picture looks like. Everything else says where it stands, which is the figure's. */
const OF_THE_PICTURE =
  /^(height|min-height|max-height|aspect-ratio|object-|display$|overflow|border|box-shadow|opacity|filter|outline|background|padding)/;

function isCaption(component: Part): boolean {
  return component.get('tagName') === 'figcaption';
}

/** The figure a picture is in, when it is in one. */
export function figureOf(stage: Stage, picture: Part): Part | null {
  const parent = picture.parent();
  return parent && stage.kind(parent) === 'box' && parent.get('tagName') === 'figure'
    ? parent
    : null;
}

/** The caption of a picture: the one that stands with it in its figure. */
export function captionOf(stage: Stage, picture: Part): Part | null {
  const figure = figureOf(stage, picture);
  return (figure && stage.inner(figure).find(isCaption)) ?? null;
}

function split(style: Style): { place: Record<string, string>; looks: Record<string, string> } {
  const place: Record<string, string> = {};
  const looks: Record<string, string> = {};
  for (const [name, value] of Object.entries(style)) {
    (OF_THE_PICTURE.test(name) ? looks : place)[name] = value;
  }
  return { place, looks };
}

function without(style: Style): StyleChange {
  return Object.fromEntries(Object.keys(style).map((name) => [name, null]));
}

/** Puts a figure where the picture is, with the picture in it. */
function wrap(stage: Stage, picture: Part): Part {
  const figure = stage.add(thing('box', 'figure', FIGURE, []), picture.parent()!, picture.index());
  let wide = false;
  stage.widths.forEach((_width, at) => {
    const { place } = split(stage.own(picture, at));
    if (!Object.keys(place).length) return;
    stage.setStyle(figure, place, at);
    stage.setStyle(picture, without(place), at);
    wide ||= at === 0 && !!place['width'];
  });
  stage.move(picture, figure, 0);
  // It was this wide, and now its figure is: the picture fills it.
  if (wide) stage.setStyle(picture, { width: '100%' }, 0);
  return figure;
}

/** True for a figure that is nothing but what `wrap` made: it goes away with the caption. */
function isOnlyAround(stage: Stage, figure: Part): boolean {
  const { looks } = split(stage.own(figure, 0));
  const own = Object.entries(looks).some(([name, value]) => FIGURE[name] !== value);
  const said = Object.keys(figure.getAttributes()).filter(
    (name) => !['id', 'class', 'style'].includes(name),
  );
  return !own && !figure.getClasses().length && !said.length;
}

/** Takes the figure away and leaves the picture where it was. */
function unwrap(stage: Stage, figure: Part, picture: Part): void {
  stage.widths.forEach((_width, at) => {
    const { place } = split(stage.own(figure, at));
    const back = Object.entries(place).filter(([name, value]) => at > 0 || FIGURE[name] !== value);
    if (back.length) stage.setStyle(picture, Object.fromEntries(back), at);
  });
  stage.move(picture, figure.parent()!, figure.index());
  stage.remove(figure);
}

/** Gives a picture a caption, with nothing written in it yet. Answers with the one it has when it has one. */
export function addCaption(stage: Stage, picture: Part): Part {
  const there = captionOf(stage, picture);
  if (there) return there;
  const figure = figureOf(stage, picture) ?? wrap(stage, picture);
  return stage.add(
    { kind: 'line', tag: 'figcaption', attributes: {}, classes: [], style: CAPTION, html: '' },
    figure,
    picture.index() + 1,
  );
}

/** Takes the caption of a picture away, and the figure with it when there is nothing else to it. */
export function dropCaption(stage: Stage, picture: Part): void {
  const figure = figureOf(stage, picture);
  if (!figure) return;
  for (const each of stage.inner(figure).filter(isCaption)) stage.remove(each);
  if (stage.inner(figure).length === 1 && isOnlyAround(stage, figure)) {
    unwrap(stage, figure, picture);
  }
}

/** A caption nobody wrote in is not part of the HTML that is given back. */
export function withoutEmptyCaptions(page: HTMLElement): void {
  for (const caption of Array.from(page.querySelectorAll('figcaption'))) {
    if (!caption.childElementCount && !caption.textContent?.trim()) caption.remove();
  }
}
