import {
  type EdnaTextPart,
  type EdnaTextProfile,
  Node,
  alignment,
  arrange,
  fonts,
  fullTextProfile,
  headings,
  images,
  links,
  lists,
  pageBreak,
  quote,
  rule,
  sourceCode,
  tables,
  textColor,
  textSize,
  textStyle,
  variables,
} from 'ednawiz/rich-text';
import { FLOWER } from './flower';
import { PICTURES } from './garden';

/** A part made outside the library, with its public API only: a note set apart from the text. */
const note: EdnaTextPart = {
  name: 'note',
  extensions: [
    Node.create({
      name: 'note',
      group: 'block',
      content: 'inline*',
      parseHTML: () => [{ tag: 'aside' }],
      renderHTML: () => ['aside', 0],
    }),
  ],
  tools: [
    {
      kind: 'button',
      id: 'note',
      label: 'Note (a part of this demo, not of the library)',
      group: 'demo',
      text: 'Note',
      run: (editor) => editor.chain().focus().toggleNode('note', 'paragraph').run(),
      active: (editor) => editor.isActive('note'),
    },
  ],
};

export interface Sample {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly profile: EdnaTextProfile;
  readonly html: string;
}

export const SAMPLES: readonly Sample[] = [
  {
    id: 'page',
    name: 'Everything',
    about:
      'Drag the picture, or take its corners, and write in its caption. Drag any block by the grip at its left. Press a table, a picture or the columns for their tools.',
    profile: {
      parts: [
        ...fullTextProfile().parts.map((part) =>
          part.name === 'images' ? images(PICTURES) : part,
        ),
        note,
        sourceCode(),
      ],
    },
    html: `<h1>The garden in spring</h1><p>The gate opens at <strong>nine</strong>. Come early: the <span style="color: #b91c1c">tulips</span> close when the sun is high, and the path by the pond is <em>narrow</em>.</p><figure style="float: right; margin: 0 0 8px 16px; width: 230px; max-width: 100%"><img src="${FLOWER}" alt="Five tulips in a field" width="230" style="display: block; width: 100%; height: auto"><figcaption style="margin-top: 6px; font-size: 0.875em; line-height: 1.4; color: #6b7280; text-align: center">Tulips in the long border, <em>April</em></figcaption></figure><p>The long border was planted in 1931 and has been in flower every April since. The tulips are lifted in June, dried in the old coach house and planted again in November, when the beds have been dug.</p><aside>Dogs are welcome on a lead.</aside><h2>How to get here</h2><div data-columns style="display: flex; flex-wrap: wrap; gap: 24px; clear: both"><div style="flex: 1 1 0%; min-width: min(220px, 100%)"><h3>By train</h3><p>Ten minutes on foot from the station, along the river.</p></div><div style="flex: 1 1 0%; min-width: min(220px, 100%)"><h3>By car</h3><p>The car park is behind the old mill. It is free on weekdays.</p></div></div><h2>What is in flower</h2><table><tbody><tr><th><p>Month</p></th><th><p>Where</p></th><th><p>What</p></th></tr><tr><td><p>April</p></td><td><p>The long border</p></td><td><p>Tulips, wallflowers</p></td></tr><tr><td><p>May</p></td><td><p>The walled garden</p></td><td><p>Peonies, irises</p></td></tr></tbody></table><ul><li><p>Plant sales on Saturdays</p></li><li><p>Guided walks at eleven</p></li></ul><blockquote><p>A garden is never finished.</p></blockquote><p>Write to <a href="mailto:garden@example.com">the gardeners</a> with a question.</p>`,
  },
  {
    id: 'letter',
    name: 'A letter to print',
    about: 'Variables the app fills in later, and a page break. Type {{guide}} to see it change.',
    profile: {
      parts: [
        headings([1, 2]),
        fonts(),
        textSize(),
        textStyle(),
        textColor(),
        alignment(),
        lists(),
        rule(),
        images(),
        tables(),
        pageBreak(),
        arrange(),
        variables({
          list: [
            { name: 'first_name', label: 'First name' },
            { name: 'last_name', label: 'Last name' },
            { name: 'visit_date', label: 'Day of the visit' },
            { name: 'guide', label: 'Name of the guide' },
            { name: 'ticket', label: 'The ticket', block: true },
          ],
        }),
      ],
    },
    html: `<p style="text-align: right">{{visit_date}}</p><p>Dear {{first_name}} {{last_name}},</p><p>Thank you for booking a walk. {{guide}} will meet you at the gate.</p><p>{{ticket}}</p><p>If you cannot come, tell us before {{visit_dat}}.</p><div style="break-before: page"></div><h2>How to find us</h2><p>The gate is on the north side, by the old mill.</p>`,
  },
  {
    id: 'comment',
    name: 'A short comment',
    about: 'A few tools and nothing else. Paste a web page here: only what they cover survives.',
    profile: { parts: [textStyle(), lists(), quote(), links()] },
    html: '<p>We went on Sunday and stayed <strong>all day</strong>.</p>',
  },
];
