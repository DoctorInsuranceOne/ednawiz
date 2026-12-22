import type { Style } from './css';

/**
 * What something on the page is. It decides what can be put in it and which settings it has.
 *
 * - `section`: a band across the page. Its `inside` holds what is in it, as wide as the content may be.
 * - `columns` and `column`: things side by side.
 * - `box`: holds other things, with its own background and border.
 * - `text`: paragraphs, lists and headings, written as one. `line`: a single heading or paragraph.
 * - `table`: rows and columns of cells, written in as one.
 * - `element`: one of the app's own, drawn by the app from its settings.
 * - `other`: HTML that is kept as it is. It can be moved, sized and styled as a whole.
 */
export type EdnaKind =
  | 'page'
  | 'section'
  | 'inside'
  | 'columns'
  | 'column'
  | 'box'
  | 'text'
  | 'line'
  | 'button'
  | 'picture'
  | 'table'
  | 'element'
  | 'rule'
  | 'space'
  | 'other';

/** One thing, as it is put on a page: read from HTML, and not on the page yet. */
export interface Thing {
  readonly kind: EdnaKind;
  readonly tag: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly classes: readonly string[];
  readonly style: Style;
  /** The HTML in it, for the kinds that hold no other things. */
  readonly html?: string;
  readonly things?: readonly Thing[];
  /** For columns: the element they were read from, to ask what its stylesheet does at other widths. */
  readonly from?: HTMLElement;
}

/** The kinds that hold other things. */
export const HOLDERS: ReadonlySet<EdnaKind> = new Set(['inside', 'column', 'box']);
/** The kinds whose text is written on the page. */
export const WRITTEN: ReadonlySet<EdnaKind> = new Set(['text', 'line', 'button', 'table']);

/** How things stand in what holds them: one under the other, with room between them. */
export const STACK: Style = { display: 'flex', 'flex-direction': 'column', gap: '16px' };

export function thing(kind: EdnaKind, tag: string, style: Style, things: readonly Thing[]): Thing {
  return { kind, tag, attributes: {}, classes: [], style, things };
}

/** An empty section around some things. */
export function sectionOf(things: readonly Thing[]): Thing {
  const inside: Style = {
    position: 'relative',
    'z-index': '0',
    'max-width': '960px',
    'margin-left': 'auto',
    'margin-right': 'auto',
    ...STACK,
  };
  return thing(
    'section',
    'section',
    {
      'padding-top': '48px',
      'padding-right': '24px',
      'padding-bottom': '48px',
      'padding-left': '24px',
    },
    [thing('inside', 'div', inside, things)],
  );
}

export function columnOf(things: readonly Thing[]): Thing {
  return thing('column', 'div', STACK, things);
}
