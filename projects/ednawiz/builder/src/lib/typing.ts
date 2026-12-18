import type { EdnaLabels, EdnaPictureOptions } from 'ednawiz';
import {
  type Editor,
  type EdnaTextProfile,
  ɵstartText as startText,
  ɵtextHtml as textHtml,
} from 'ednawiz/rich-text';
import type { Part, Stage } from './stage';
import { tableProfile, tableToWrite } from './table-text';

/** The parts that can be used in a single line. The others make blocks. */
const IN_LINE = new Set([
  'fonts',
  'textSize',
  'textStyle',
  'textColor',
  'highlight',
  'clearStyles',
  'links',
  'variables',
]);

/** What can be done to a heading, or to the words of a button, which cannot have a link in it. */
export function lineProfile(profile: EdnaTextProfile, button: boolean): EdnaTextProfile {
  return {
    parts: profile.parts.filter(
      (part) => IN_LINE.has(part.name) && !(button && part.name === 'links'),
    ),
  };
}

/** A single line of words: no blocks in it, and Enter ends it. */
export function isLine(stage: Stage, component: Part): boolean {
  return ['line', 'button'].includes(stage.kind(component));
}

export interface Typing {
  readonly component: Part;
  readonly editor: Editor;
  readonly profile: EdnaTextProfile;
  /** Puts the text on the page, as one step of the history, and stops. */
  stop(): void;
}

export interface TypingHost {
  label(): string;
  words(): EdnaLabels;
  problem(sentence: string): void;
  moved(): void;
  done(): void;
}

/**
 * The text is in a frame, and a frame may keep its active element while the person is at the tools outside.
 * The text editor would then think that it still has the keyboard, and not take it back.
 */
function askTheFrame({ view }: Editor): void {
  const isActive = view.hasFocus.bind(view);
  view.hasFocus = () => isActive() && view.dom.ownerDocument.hasFocus();
}

/** Starts to write in a text of the page, where it stands. */
export function startTyping(
  stage: Stage,
  component: Part,
  profile: EdnaTextProfile,
  host: TypingHost,
  point?: { x: number; y: number },
  /** How pictures are taken, for the ones put in the cells of a table. */
  pictures: EdnaPictureOptions = {},
): Typing {
  const element = stage.element(component)!;
  const before = stage.html(component);
  const kind = stage.kind(component);
  const table = kind === 'table';
  const line = isLine(stage, component);
  const used = table
    ? tableProfile(profile, pictures)
    : line
      ? lineProfile(profile, kind === 'button')
      : profile;
  const attributes = Array.from(element.attributes, ({ name, value }) => [name, value] as const);

  const editor = startText({
    element,
    mount: true,
    profile: used,
    html: table ? tableToWrite(before, element.querySelector('table')) : before,
    line,
    table,
    label: () => host.label(),
    words: () => host.words(),
    problem: (sentence) => host.problem(sentence),
    moved: () => host.moved(),
    changed: () => {
      // What is written shows in the page that is given back, and is one step of the history at the end.
      component.set('content', textHtml(editor), { silent: true });
      stage.changed();
    },
  });
  askTheFrame(editor);
  const opened = textHtml(editor);
  const at = point && editor.view.posAtCoords({ left: point.x, top: point.y });
  editor.commands.focus(at ? at.pos : 'end');

  let stopped = false;
  return {
    component,
    editor,
    profile: used,
    stop: () => {
      if (stopped) return;
      stopped = true;
      const after = textHtml(editor);
      editor.destroy();
      // The text editor leaves its own attributes on the element.
      for (const { name } of Array.from(element.attributes)) element.removeAttribute(name);
      for (const [name, value] of attributes) element.setAttribute(name, value);
      component.set('content', before, { silent: true });
      element.innerHTML = before;
      if (after !== opened) stage.edit(() => stage.setHtml(component, after));
      host.done();
    },
  };
}
