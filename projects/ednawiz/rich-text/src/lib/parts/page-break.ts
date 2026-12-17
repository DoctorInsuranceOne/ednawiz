import { Node } from '@tiptap/core';
import { EDNA_ICONS } from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';

export interface EdnaPageBreakOptions {
  /**
   * How it is written, for what prints the HTML. By default `<div style="break-before: page"></div>`,
   * which browsers understand, and most tools that make a PDF from HTML.
   */
  readonly tag?: string;
  readonly attributes?: Readonly<Record<string, string>>;
  /** What else to read as one, as a CSS selector: for HTML that came from somewhere else. */
  readonly reads?: string;
}

/** Starts a new page where the HTML is printed or made into a PDF. */
export function pageBreak(options: EdnaPageBreakOptions = {}): EdnaTextPart {
  const tag = options.tag ?? 'div';
  const attributes = options.attributes ?? { style: 'break-before: page' };
  const own = Object.entries(attributes)
    .filter(([name]) => name !== 'style' && name !== 'class')
    .map(([name, value]) => `[${name}="${value}"]`)
    .join('');
  return {
    name: 'pageBreak',
    labels: { pageBreakHere: 'A new page starts here' },
    extensions: [
      Node.create({
        name: 'pageBreak',
        group: 'block',
        atom: true,
        selectable: true,
        // Before the parts that read any <div> or <hr>.
        priority: 200,
        parseHTML: () => [
          ...(options.reads ? [{ tag: options.reads }] : []),
          ...(own ? [{ tag: `${tag}${own}` }] : []),
          {
            tag: '[style*="break-before"], [style*="break-after"]',
            getAttrs: (element) =>
              /break-(before|after)\s*:\s*(page|always)/.test(
                element.getAttribute('style') ?? '',
              ) &&
              !element.textContent?.trim() &&
              null,
          },
        ],
        renderHTML: () => [tag, { ...attributes }],
        // In the editor it says what it is. The HTML has no words in it.
        addNodeView:
          () =>
          ({ editor }) => {
            const dom = document.createElement('div');
            dom.className = 'edna-page-break';
            dom.textContent = ednaSay(editor, 'pageBreakHere');
            return { dom };
          },
      }),
    ],
    tools: [
      {
        kind: 'button',
        id: 'pageBreak',
        label: 'New page',
        group: 'insert',
        icon: EDNA_ICONS.pageBreak,
        run: (editor) => editor.chain().focus().insertContent({ type: 'pageBreak' }).run(),
      },
    ],
  };
}
