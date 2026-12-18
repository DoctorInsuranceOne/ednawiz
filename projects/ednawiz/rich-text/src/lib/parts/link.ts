import { Link } from '@tiptap/extension-link';
import {
  EDNA_ICONS,
  ɵcompleteAddress as completeAddress,
  ɵusualLinks as usualLinks,
  ɵusualLinksAndPaths as usualLinksAndPaths,
} from 'ednawiz';
import { ednaSay } from '../host';
import type { EdnaTextPart } from '../part';

export interface EdnaLinkOptions {
  /** Says whether an address may be used. By default: http, https, mailto and tel. */
  readonly accepts?: (href: string) => boolean;
  /**
   * Also takes addresses within the site the text is shown on: '/about', '#prices', '../news'. Off by
   * default, because such a link leads nowhere when the same text is shown anywhere else, as in an email.
   * It says nothing when `accepts` is given: that one decides alone.
   */
  readonly sitePaths?: boolean;
  /** Links open in a new tab. Off by default. */
  readonly newTab?: boolean;
}

type Rule = (href: string) => boolean;

/** The rule each links part was made with, by its extension. */
const RULES = new WeakMap<object, Rule>();

/**
 * Says which addresses a link may have in the editor these extensions make: the rule of its links part,
 * or the usual one when it has none. A link on a picture follows it too.
 */
export function linkRule(extensions: readonly object[]): Rule {
  for (const each of extensions) {
    const rule = RULES.get(each);
    if (rule) return rule;
  }
  return usualLinks;
}

/** Links. An address that is not accepted is never written, and is taken off pasted and loaded text. */
export function links(options: EdnaLinkOptions = {}): EdnaTextPart {
  const accepts = options.accepts ?? (options.sitePaths ? usualLinksAndPaths : usualLinks);
  const link = Link.configure({
    autolink: false,
    openOnClick: false,
    linkOnPaste: true,
    defaultProtocol: 'https',
    // Both must agree: Tiptap's own check refuses javascript: and the like whatever the host says.
    isAllowedUri: (href, { defaultValidate }) => defaultValidate(href) && accepts(href),
    HTMLAttributes: options.newTab
      ? { target: '_blank', rel: 'noopener noreferrer' }
      : { target: null, rel: null },
  });
  RULES.set(link, accepts);
  return {
    name: 'links',
    labels: {
      'link.empty': 'Type the address of the link.',
      'link.refused': 'This address cannot be used here.',
    },
    extensions: [link],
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
