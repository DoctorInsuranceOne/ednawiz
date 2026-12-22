import type { EdnaPictureOptions } from 'ednawiz';
import {
  type EdnaOption,
  type EdnaTextProfile,
  alignment,
  clearStyles,
  fonts,
  headings,
  highlight,
  indent,
  lineSpacing,
  links,
  lists,
  quote,
  textColor,
  textSize,
  textStyle,
} from 'ednawiz/rich-text';
import { BLOCKS, type EdnaBlock } from './blocks';
import type { EdnaElement } from './elements';
import type { EdnaWebFont } from './page';
import { videoElement } from './video';
import { type EdnaWidth, WIDTHS } from './widths';

/** What one use of the builder offers. */
export interface EdnaBuilderSetup {
  /** What can be put on the page. */
  readonly blocks: readonly EdnaBlock[];
  /** Elements of the app's own, with settings of their own. They stand in the list of blocks too. */
  readonly elements: readonly EdnaElement[];
  /** The widths the page is arranged for, from the widest to the narrowest. */
  readonly widths: readonly EdnaWidth[];
  /** What the texts may hold. */
  readonly text: EdnaTextProfile;
  /** Things may be placed anywhere in their section, and not only in line. */
  readonly free: boolean;
  /** How pictures are taken from the person's computer, and from the app's own. */
  readonly pictures: EdnaPictureOptions;
  /** The fonts to choose from. The one with an empty value is the page's own. */
  readonly fonts: readonly EdnaOption[];
  /** The colours to choose from. Any other colour is one press further. */
  readonly colors: readonly string[];
  /** Says whether an address may be used for a link. By default: http, https, mailto, tel and `#place`. */
  readonly links?: (href: string) => boolean;
  /**
   * Fonts that are loaded with the page, each from a file the app keeps. Name each one in `fonts` too, to
   * have it chosen from: `{ value: '"Inter", sans-serif', label: 'Inter' }`. A page gets the rules for the
   * ones it uses, and the builder shows them while it is built.
   */
  readonly webFonts?: readonly EdnaWebFont[];
  /**
   * The CSS of the site the pages are shown on, as text: its letters, its colours, how its headings, links
   * and lists look. The page is built with it, so that it looks there as it will look on the site, and it
   * is no part of what is given back: the site has it already, once, and not a copy with every page.
   */
  readonly siteCss?: string;
  /**
   * The class, or classes, of the element the site shows a page in, for the rules of `siteCss` that go by
   * it: `'post-body'` for `.post-body h2 { … }`.
   */
  readonly siteClass?: string;
}

const FONTS: readonly EdnaOption[] = [
  { value: '', label: 'Usual font' },
  { value: 'system-ui, sans-serif', label: 'Plain' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  { value: 'Tahoma, sans-serif', label: 'Tahoma' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Times New Roman, serif', label: 'Times New Roman' },
  { value: 'Courier New, monospace', label: 'Courier New' },
];

const COLORS: readonly string[] = [
  '#ffffff',
  '#f1f5f9',
  '#94a3b8',
  '#334155',
  '#0f172a',
  '#fee2e2',
  '#dc2626',
  '#f59e0b',
  '#fef3c7',
  '#16a34a',
  '#dcfce7',
  '#0891b2',
  '#1d4ed8',
  '#dbeafe',
  '#7c3aed',
];

/** Everything a web page can have. Give only what should be different. */
export function pageSetup(change: Partial<EdnaBuilderSetup> = {}): EdnaBuilderSetup {
  const font = change.fonts ?? FONTS;
  return {
    blocks: BLOCKS,
    elements: [videoElement()],
    widths: WIDTHS,
    text: {
      parts: [
        headings(),
        fonts(font),
        textSize(),
        textStyle(),
        textColor(),
        highlight(),
        clearStyles(),
        alignment(),
        lineSpacing(),
        lists(),
        indent(),
        links(),
        quote(),
      ],
    },
    free: true,
    pictures: {},
    fonts: font,
    colors: COLORS,
    ...change,
  };
}
