import type { EdnaTextPart } from './part';
import { arrange } from './parts/arrange';
import {
  alignment,
  codeBlock,
  headings,
  indent,
  lineSpacing,
  lists,
  quote,
  rule,
} from './parts/blocks';
import { columns } from './parts/columns';
import { images } from './parts/image';
import { links } from './parts/link';
import { tables } from './parts/table';
import { fonts, highlight, textColor, textSize } from './parts/text-color';
import { clearStyles, textStyle } from './parts/text-style';

/**
 * What one use of the text editor allows. Anything that no part covers cannot be typed, pasted or loaded:
 * its text stays and the rest is dropped.
 */
export interface EdnaTextProfile {
  /** The order of the parts is the order of their tools in the toolbar. */
  readonly parts: readonly EdnaTextPart[];
}

/** Everything that makes sense in any text. Make your own from the parts you want. */
export function fullTextProfile(): EdnaTextProfile {
  return {
    parts: [
      headings(),
      fonts(),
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
      images(),
      tables(),
      columns(),
      quote(),
      rule(),
      codeBlock(),
      arrange(),
    ],
  };
}
