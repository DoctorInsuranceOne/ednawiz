import { parseStyle } from './css';
import type { EdnaPage } from './page';

/**
 * A page as one piece of HTML with its looks written on each thing, for what reads little CSS, as most
 * mail programs do: every rule that says how something looks is copied into the `style` of what it is
 * for. Rules that cannot be written on a thing, such as the ones for other widths, stay in a `<style>` in
 * front, where the programs that understand them find them.
 *
 * It needs a browser's `document`. It cannot make a mail program do what it does not do: things side by
 * side and things placed freely are laid out by CSS that many of them leave out.
 */
export function inlineStyles(page: Pick<EdnaPage, 'html' | 'css'>): string {
  const inert = globalThis.document.implementation.createHTMLDocument();
  inert.body.innerHTML = page.html;
  const kept: string[] = [];
  /** What each thing gets, with what was written on it already winning. */
  const given = new Map<HTMLElement, Map<string, string>>();

  for (const { about, body, whole } of rulesOf(page.css ?? '')) {
    // Only a plain rule for things can be written on them: not one for a width, a state or a piece.
    let found: HTMLElement[] | null = null;
    if (!about.startsWith('@') && !/:(hover|focus|active|visited|target|:)/.test(about)) {
      try {
        found = Array.from(inert.body.querySelectorAll<HTMLElement>(about));
      } catch {
        found = null; // a way of naming things this browser does not know
      }
    }
    if (!found) {
      kept.push(whole);
      continue;
    }
    for (const element of found) {
      const styles = given.get(element) ?? new Map<string, string>();
      for (const [name, value] of Object.entries(parseStyle(body))) {
        if (name.startsWith('--edna-')) continue; // the builder's own notes, of no use to a reader
        styles.delete(name); // the later rule wins, and is written last
        styles.set(name, value);
      }
      given.set(element, styles);
    }
  }

  for (const [element, styles] of given) {
    const own = element.getAttribute('style') ?? '';
    const before = [...styles].map(([name, value]) => `${name}: ${value}`).join('; ');
    element.setAttribute('style', own ? `${before}; ${own}` : before);
  }
  return (kept.length ? `<style>${kept.join('')}</style>` : '') + inert.body.innerHTML;
}

interface Rule {
  /** What it is for: the names of things, or what follows an @. */
  readonly about: string;
  readonly body: string;
  /** As it was written. */
  readonly whole: string;
}

/** The rules of a stylesheet, one after the other: a rule inside another one is part of that one. */
export function rulesOf(css: string): Rule[] {
  const rules: Rule[] = [];
  let start = 0;
  let open = -1;
  let depth = 0;
  let quote = '';
  for (let at = 0; at < css.length; at++) {
    const sign = css[at]!;
    if (quote) {
      if (sign === '\\') at++;
      else if (sign === quote) quote = '';
    } else if (sign === '"' || sign === "'") quote = sign;
    else if (sign === '/' && css[at + 1] === '*') {
      const end = css.indexOf('*/', at + 2);
      at = end < 0 ? css.length : end + 1;
      if (depth === 0 && open < 0) start = at + 1; // a comment between two rules belongs to neither
    } else if (sign === '{') {
      if (depth++ === 0) open = at;
    } else if (sign === '}' && depth > 0 && --depth === 0) {
      rules.push({
        about: css.slice(start, open).trim(),
        body: css.slice(open + 1, at),
        whole: css.slice(start, at + 1).trim(),
      });
      start = at + 1;
      open = -1;
    } else if (sign === ';' && depth === 0) start = at + 1; // an @ with no block, such as @charset
  }
  return rules;
}
