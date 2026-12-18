import type { EdnaOption } from 'ednawiz/rich-text';

/** The start of the class that says how something comes into view. */
export const ENTERS = 'edna-in-';

/** The ways something can come into view, with what it starts as. */
const WAYS: Readonly<Record<string, string>> = {
  fade: 'opacity:0',
  rise: 'opacity:0;translate:0 32px',
  left: 'opacity:0;translate:-48px 0',
  right: 'opacity:0;translate:48px 0',
  grow: 'opacity:0;scale:.92',
};

export const ENTER_OPTIONS: readonly EdnaOption[] = [
  { value: '', label: 'It is simply there' },
  { value: 'fade', label: 'It fades in' },
  { value: 'rise', label: 'It rises into place' },
  { value: 'left', label: 'It comes from the left' },
  { value: 'right', label: 'It comes from the right' },
  { value: 'grow', label: 'It grows a little' },
];

/** The way a list of classes says. Empty when it says none. */
export function enterOf(classes: readonly string[]): string {
  const found = classes.find((each) => each.startsWith(ENTERS))?.slice(ENTERS.length) ?? '';
  return found in WAYS ? found : '';
}

/**
 * Things come into view as the page is scrolled to them. It is CSS and nothing else: a browser that
 * cannot do it, and a person who asked their device for less movement, see everything where it stands.
 */
export function entersCss(): string {
  const all = Object.keys(WAYS)
    .map((way) => `.${ENTERS}${way}`)
    .join(',');
  const each = Object.entries(WAYS)
    .map(
      ([way, from]) =>
        `.${ENTERS}${way}{animation-name:${ENTERS}${way}}@keyframes ${ENTERS}${way}{from{${from}}}`,
    )
    .join('');
  return (
    '@media (prefers-reduced-motion:no-preference){@supports (animation-timeline:view()){' +
    `${all}{animation-timing-function:ease-out;animation-fill-mode:both;animation-timeline:view();animation-range:entry 0% entry 70%}` +
    `${each}}}`
  );
}
