import { EDNA_ICONS } from 'ednawiz';
import { textHtml } from '../engine';
import type { EdnaTextPart } from '../part';

/**
 * Shows the HTML and lets a person write it by hand. It is not in `fullTextProfile()`: most people should
 * never need it. What no part covers is dropped here too.
 */
export function sourceCode(): EdnaTextPart {
  return {
    name: 'sourceCode',
    tools: [
      {
        kind: 'form',
        id: 'source',
        label: 'The HTML',
        group: 'source',
        icon: EDNA_ICONS.source,
        fields: [{ name: 'html', label: 'The HTML of this text', type: 'lines' }],
        values: (editor) => ({ html: textHtml(editor) }),
        submit: (editor, values) => {
          editor
            .chain()
            .focus()
            .setContent(values['html'] ?? '')
            .run();
          return null;
        },
      },
    ],
  };
}
