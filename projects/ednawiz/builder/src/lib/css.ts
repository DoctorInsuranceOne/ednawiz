/** CSS properties and their values, in order. */
export type Style = Readonly<Record<string, string>>;

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
/** A `;` that is not inside `url(…)`. */
const BETWEEN = /;(?![^(]*\))/;

/** Reads the text of a `style` attribute. Margins and paddings are taken apart, side by side. */
export function parseStyle(text: string): Style {
  const style: Record<string, string> = {};
  for (const rule of text.split(BETWEEN)) {
    const at = rule.indexOf(':');
    if (at === -1) continue;
    const said = rule.slice(0, at).trim();
    const name = said.startsWith('--') ? said : said.toLowerCase();
    const value = rule.slice(at + 1).trim();
    if (name && value) style[name] = value;
  }
  return apart(style);
}

/** The text of a `style` attribute. */
export function writeStyle(style: Style): string {
  return Object.entries(style)
    .map(([name, value]) => `${name}: ${value}`)
    .join('; ');
}

/** Writes the shorthands that the settings change one by one as their own properties. */
export function apart(style: Style): Style {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(style)) {
    if (name === 'margin' || name === 'padding') {
      const parts = value.split(/\s+(?![^(]*\))/);
      const [top, right = top, bottom = top, left = right] = parts;
      [top, right, bottom, left].forEach((each, index) => (out[`${name}-${SIDES[index]}`] = each!));
    } else if (name === 'border') {
      const [, width, line, color] = /^(\S+)\s+(\S+)\s+(.+)$/.exec(value) ?? [];
      if (width && line && color) {
        out['border-width'] = width;
        out['border-style'] = line;
        out['border-color'] = color;
      } else out[name] = value;
    } else if (
      name === 'background' &&
      /^(#[\da-f]{3,8}|[a-z]+|(rgb|hsl)a?\([^)]*\))$/i.test(value)
    ) {
      out['background-color'] = value;
    } else out[name] = value;
  }
  return out;
}

const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
/** What the settings change as one, and the pieces a browser takes it apart into when it reads a stylesheet. */
const WHOLE: readonly (readonly [string, readonly string[]])[] = [
  ...['width', 'style', 'color'].map(
    (each) => [`border-${each}`, SIDES.map((side) => `border-${side}-${each}`)] as const,
  ),
  ['border-radius', CORNERS.map((corner) => `border-${corner}-radius`)],
  ['gap', ['row-gap', 'column-gap']],
];

/** Puts the pieces together again when they are all the same. */
export function together(style: Style): Style {
  let entries = Object.entries(style);
  for (const [whole, pieces] of WHOLE) {
    const value = style[pieces[0]!];
    if (!value || !pieces.every((piece) => style[piece] === value)) continue;
    entries = entries.flatMap(([name, each]) =>
      name === pieces[0]
        ? [[whole, value]]
        : name === whole || pieces.includes(name)
          ? []
          : [[name, each]],
    );
  }
  return Object.fromEntries(entries);
}

/** The number of pixels of '24px', or null for anything else. */
export function pixels(value: string | undefined): number | null {
  const [, number] = /^(-?\d+(?:\.\d+)?)px$/.exec(value ?? '') ?? [];
  return number === undefined ? null : Number(number);
}

/** A number as short as it can be said: 33.3333 and not 33.33333333333333. */
export function short(value: number, decimals = 2): string {
  return String(Number(value.toFixed(decimals)));
}
