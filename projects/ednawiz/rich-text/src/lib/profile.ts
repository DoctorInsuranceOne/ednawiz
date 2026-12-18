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
import { findReplace } from './parts/find';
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

/**
 * The same profile with these parts in the place of the ones that have their names, where those stood. A
 * part with a name the profile does not have is added at the end.
 *
 * ```ts
 * withParts(fullTextProfile(), links({ sitePaths: true }), images({ upload }));
 * ```
 */
export function withParts(
  profile: EdnaTextProfile,
  ...parts: readonly EdnaTextPart[]
): EdnaTextProfile {
  const own = new Map(parts.map((part) => [part.name, part]));
  const kept = profile.parts.map((part) => {
    const other = own.get(part.name);
    own.delete(part.name);
    return other ?? part;
  });
  return { ...profile, parts: [...kept, ...own.values()] };
}

/** The same profile without the parts that have these names: `withoutParts(profile, 'tables', 'columns')`. */
export function withoutParts(
  profile: EdnaTextProfile,
  ...names: readonly string[]
): EdnaTextProfile {
  return { ...profile, parts: profile.parts.filter(({ name }) => !names.includes(name)) };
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
      findReplace(),
      arrange(),
    ],
  };
}
