import { Blockquote } from '@tiptap/extension-blockquote';
import { CodeBlock } from '@tiptap/extension-code-block';
import { Heading, type Level } from '@tiptap/extension-heading';
import { HorizontalRule } from '@tiptap/extension-horizontal-rule';
import { BulletList, ListItem, ListKeymap, OrderedList } from '@tiptap/extension-list';
import { TextAlign } from '@tiptap/extension-text-align';
import { type Editor, Extension } from '@tiptap/core';
import { EDNA_ICONS } from 'ednawiz';
import type { EdnaOption, EdnaTextPart } from '../part';
import { unwrapParagraphs } from '../write';

/** Headings of the given levels, chosen from a list together with the plain paragraph. */
export function headings(levels: readonly Level[] = [1, 2, 3]): EdnaTextPart {
  const options: EdnaOption[] = [
    { value: 'p', label: 'Paragraph' },
    ...levels.map((level) => ({ value: `h${level}`, label: `Heading ${level}` })),
  ];
  return {
    name: 'headings',
    extensions: [Heading.configure({ levels: [...levels] })],
    tools: [
      {
        kind: 'select',
        id: 'block',
        label: 'Kind of text',
        group: 'block',
        options,
        value: (editor) => {
          const level = levels.find((each) => editor.isActive('heading', { level: each }));
          if (level) return `h${level}`;
          return editor.isActive('paragraph') ? 'p' : '';
        },
        pick: (editor, value) => {
          const chain = editor.chain().focus();
          const level = levels.find((each) => `h${each}` === value);
          if (level) chain.setHeading({ level }).run();
          else chain.setParagraph().run();
        },
      },
    ],
  };
}

/** Lists with bullets and with numbers. */
export function lists(): EdnaTextPart {
  const group = 'list';
  return {
    name: 'lists',
    write: (html) => {
      for (const item of html.querySelectorAll('li')) unwrapParagraphs(item);
    },
    extensions: [BulletList, OrderedList, ListItem, ListKeymap],
    tools: [
      {
        kind: 'button',
        id: 'bulletList',
        label: 'List with bullets',
        group,
        icon: EDNA_ICONS.bullets,
        run: (editor) => editor.chain().focus().toggleBulletList().run(),
        active: (editor) => editor.isActive('bulletList'),
      },
      {
        kind: 'button',
        id: 'orderedList',
        label: 'List with numbers',
        group,
        icon: EDNA_ICONS.numbers,
        run: (editor) => editor.chain().focus().toggleOrderedList().run(),
        active: (editor) => editor.isActive('orderedList'),
      },
    ],
  };
}

/** A quote, often drawn as a highlighted box. */
export function quote(): EdnaTextPart {
  return {
    name: 'quote',
    extensions: [Blockquote],
    tools: [
      {
        kind: 'button',
        id: 'quote',
        label: 'Quote',
        group: 'list',
        icon: EDNA_ICONS.quote,
        run: (editor) => editor.chain().focus().toggleBlockquote().run(),
        active: (editor) => editor.isActive('blockquote'),
      },
    ],
  };
}

/** A line across the page. */
export function rule(): EdnaTextPart {
  return {
    name: 'rule',
    extensions: [HorizontalRule],
    tools: [
      {
        kind: 'button',
        id: 'rule',
        label: 'Line across the page',
        group: 'list',
        icon: EDNA_ICONS.rule,
        run: (editor) => editor.chain().focus().setHorizontalRule().run(),
      },
    ],
  };
}

/** A block of code: every space is kept and nothing in it is formatted. */
export function codeBlock(): EdnaTextPart {
  return {
    name: 'codeBlock',
    extensions: [CodeBlock],
    tools: [
      {
        kind: 'button',
        id: 'codeBlock',
        label: 'Block of code',
        group: 'list',
        icon: EDNA_ICONS.codeBlock,
        run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
        active: (editor) => editor.isActive('codeBlock'),
      },
    ],
  };
}

/** Text to the left, in the centre, to the right or to both sides, on paragraphs and headings. */
export function alignment(): EdnaTextPart {
  const group = 'align';
  const tool = (
    side: 'left' | 'center' | 'right' | 'justify',
    id: string,
    label: string,
    icon: (typeof EDNA_ICONS)[keyof typeof EDNA_ICONS],
  ) =>
    ({
      kind: 'button',
      id,
      label,
      group,
      icon,
      run: (editor) => editor.chain().focus().setTextAlign(side).run(),
      active: (editor) => editor.isActive({ textAlign: side }),
    }) satisfies NonNullable<EdnaTextPart['tools']>[number];
  return {
    name: 'alignment',
    extensions: [TextAlign.configure({ types: ['heading', 'paragraph'] })],
    tools: [
      tool('left', 'alignLeft', 'Align left', EDNA_ICONS.alignLeft),
      tool('center', 'alignCenter', 'Align in the centre', EDNA_ICONS.alignCenter),
      tool('right', 'alignRight', 'Align right', EDNA_ICONS.alignRight),
      tool('justify', 'alignJustify', 'Align to both sides', EDNA_ICONS.alignJustify),
    ],
  };
}

const TEXT_BLOCKS = ['paragraph', 'heading'];
/** How far one step of indenting goes, in pixels. */
const INDENT = 32;
const DEEPEST = 8;

function indentBy(editor: Editor, by: -1 | 1): void {
  const chain = editor.chain().focus();
  if (editor.isActive('listItem')) {
    if (by > 0) chain.sinkListItem('listItem').run();
    else chain.liftListItem('listItem').run();
    return;
  }
  chain
    .command(({ state, tr }) => {
      const { from, to } = state.selection;
      state.doc.nodesBetween(from, to, (node, pos) => {
        if (!TEXT_BLOCKS.includes(node.type.name)) return;
        const indent = Math.min(Math.max(Number(node.attrs['indent'] ?? 0) + by, 0), DEEPEST);
        tr.setNodeAttribute(pos, 'indent', indent);
      });
      return true;
    })
    .run();
}

/** Moves paragraphs and headings in from the left, and list items a level down. */
export function indent(): EdnaTextPart {
  return {
    name: 'indent',
    extensions: [
      Extension.create({
        name: 'ednaIndent',
        addGlobalAttributes: () => [
          {
            types: TEXT_BLOCKS,
            attributes: {
              indent: {
                default: 0,
                parseHTML: (element) => {
                  const margin = parseFloat(element.style.marginLeft);
                  return /px$/.test(element.style.marginLeft) && margin > 0
                    ? Math.min(Math.max(Math.round(margin / INDENT), 1), DEEPEST)
                    : 0;
                },
                renderHTML: ({ indent }) =>
                  indent ? { style: `margin-left: ${Number(indent) * INDENT}px` } : {},
              },
            },
          },
        ],
      }),
    ],
    tools: [
      {
        kind: 'button',
        id: 'outdent',
        label: 'Move out',
        group: 'list',
        icon: EDNA_ICONS.outdent,
        run: (editor) => indentBy(editor, -1),
        enabled: (editor) =>
          editor.isActive('listItem') ||
          TEXT_BLOCKS.some((name) => Number(editor.getAttributes(name)['indent'] ?? 0) > 0),
      },
      {
        kind: 'button',
        id: 'indent',
        label: 'Move in',
        group: 'list',
        icon: EDNA_ICONS.indent,
        run: (editor) => indentBy(editor, 1),
      },
    ],
  };
}

const SPACINGS: readonly EdnaOption[] = [
  { value: '', label: 'Usual lines' },
  { value: '1', label: 'Close' },
  { value: '1.5', label: 'One and a half' },
  { value: '2', label: 'Double' },
];

/** The room between the lines of a paragraph or a heading, written as a `line-height` style. */
export function lineSpacing(options: readonly EdnaOption[] = SPACINGS): EdnaTextPart {
  return {
    name: 'lineSpacing',
    extensions: [
      Extension.create({
        name: 'ednaLineSpacing',
        addGlobalAttributes: () => [
          {
            types: TEXT_BLOCKS,
            attributes: {
              lineSpacing: {
                default: null,
                parseHTML: (element) =>
                  /^\d+(\.\d+)?$/.test(element.style.lineHeight) ? element.style.lineHeight : null,
                renderHTML: ({ lineSpacing }) =>
                  lineSpacing ? { style: `line-height: ${lineSpacing}` } : {},
              },
            },
          },
        ],
      }),
    ],
    tools: [
      {
        kind: 'select',
        id: 'lineSpacing',
        label: 'Room between the lines',
        group: 'align',
        options,
        value: (editor) =>
          String(
            TEXT_BLOCKS.map((name) => editor.getAttributes(name)['lineSpacing']).find(Boolean) ??
              '',
          ),
        pick: (editor, value) =>
          editor
            .chain()
            .focus()
            .command(({ state, tr }) => {
              const { from, to } = state.selection;
              state.doc.nodesBetween(from, to, (node, pos) => {
                if (TEXT_BLOCKS.includes(node.type.name)) {
                  tr.setNodeAttribute(pos, 'lineSpacing', value || null);
                }
              });
              return true;
            })
            .run(),
      },
    ],
  };
}
