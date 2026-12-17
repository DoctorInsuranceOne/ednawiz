import { Link } from '@tiptap/extension-link';
import {
  EDNA_ICONS,
  ɵcompleteAddress as completeAddress,
  ɵusualLinks as usualLinks,
} from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';

export interface EdnaLinkOptions {
  /** Says whether an address may be used. By default: http, https, mailto and tel. */
  readonly accepts?: (href: string) => boolean;
  /** Links open in a new tab. Off by default. */
  readonly newTab?: boolean;
}

/** Links. An address that is not accepted is never written, and is taken off pasted and loaded text. */
export function links(options: EdnaLinkOptions = {}): EdnaTextPart {
  const accepts = options.accepts ?? usualLinks;
  return {
    name: 'links',
    labels: {
      'link.empty': 'Type the address of the link.',
      'link.refused': 'This address cannot be used here.',
    },
    extensions: [
      Link.configure({
        autolink: false,
        openOnClick: false,
        linkOnPaste: true,
        defaultProtocol: 'https',
        // Both must agree: Tiptap's own check refuses javascript: and the like whatever the host says.
        isAllowedUri: (href, { defaultValidate }) => defaultValidate(href) && accepts(href),
        HTMLAttributes: options.newTab
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : { target: null, rel: null },
      }),
    ],
    tools: [
      {
        kind: 'form',
        id: 'link',
        label: 'Link',
        group: 'insert',
        icon: EDNA_ICONS.link,
        fields: [
          { name: 'href', label: 'Address', type: 'url', placeholder: 'https://example.com' },
        ],
        active: (editor) => editor.isActive('link'),
        values: (editor) => ({ href: String(editor.getAttributes('link')['href'] ?? '') }),
        submit: (editor, values) => {
          const href = completeAddress(values['href'] ?? '');
          if (!href) return ednaSay(editor, 'link.empty');
          const chain = editor.chain().focus();
          const done =
            editor.state.selection.empty && !editor.isActive('link')
              ? accepts(href) &&
                chain
                  .insertContent({
                    type: 'text',
                    text: href.replace(/^(mailto:|tel:)/, ''),
                    marks: [{ type: 'link', attrs: { href } }],
                  })
                  .run()
              : chain.extendMarkRange('link').setLink({ href }).run();
          return done ? null : ednaSay(editor, 'link.refused');
        },
        remove: (editor) => editor.chain().focus().extendMarkRange('link').unsetLink().run(),
      },
    ],
  };
}
