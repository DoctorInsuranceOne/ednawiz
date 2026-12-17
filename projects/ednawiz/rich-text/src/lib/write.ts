/** Puts a style under the one an element has: what the person chose wins. */
export function addStyle(element: Element, style: string | undefined): void {
  if (!style) return;
  const rules = new Map<string, string>();
  for (const rule of `${style};${element.getAttribute('style') ?? ''}`.split(';')) {
    const colon = rule.indexOf(':');
    if (colon > 0) rules.set(rule.slice(0, colon).trim(), rule.slice(colon + 1).trim());
  }
  element.setAttribute('style', [...rules].map((rule) => rule.join(': ')).join('; '));
}

/**
 * The editor keeps the text of a list item or a cell in a paragraph, whose margins would spread it out on
 * any other page. A plain one is written without it: `<li>text</li>`. One with looks of its own stays,
 * with no margins.
 */
export function unwrapParagraphs(holder: Element): void {
  const paragraphs = [...holder.children].filter(({ tagName }) => tagName === 'P');
  const [first] = paragraphs;
  if (!first) return;
  if (paragraphs.length === 1 && !first.attributes.length && holder.firstElementChild === first) {
    first.replaceWith(...first.childNodes);
    return;
  }
  for (const each of paragraphs) {
    addStyle(each, each === paragraphs.at(-1) ? 'margin: 0' : 'margin: 0 0 8px');
  }
}
