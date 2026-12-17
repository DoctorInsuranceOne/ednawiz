import { Highlight } from '@tiptap/extension-highlight';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { EDNA_ICONS } from 'ednawiz';
import type { EdnaOption, EdnaTextPart } from '../part';

const FONTS: readonly EdnaOption[] = [
  { value: '', label: 'Usual font' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  { value: 'Tahoma, sans-serif', label: 'Tahoma' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Times New Roman, serif', label: 'Times New Roman' },
  { value: 'Courier New, monospace', label: 'Courier New' },
];

/** Fonts. By default those that nearly every computer and phone has. Bring your own list for web fonts. */
export function fonts(options: readonly EdnaOption[] = FONTS): EdnaTextPart {
  return {
    name: 'fonts',
    extensions: [TextStyle, FontFamily],
    tools: [
      {
        kind: 'select',
        id: 'font',
        label: 'Font',
        group: 'font',
        options,
        value: (editor) =>
          String(editor.getAttributes('textStyle')['fontFamily'] ?? '').replace(/["']/g, ''),
        pick: (editor, value) => {
          const chain = editor.chain().focus();
          if (value) chain.setFontFamily(value).run();
          else chain.unsetFontFamily().run();
        },
      },
    ],
  };
}

const SIZES: readonly EdnaOption[] = [
  { value: '12px', label: '12' },
  { value: '14px', label: '14' },
  { value: '', label: 'Usual size' },
  { value: '18px', label: '18' },
  { value: '20px', label: '20' },
  { value: '24px', label: '24' },
  { value: '32px', label: '32' },
  { value: '40px', label: '40' },
  { value: '56px', label: '56' },
];

/** Text sizes, written as a `font-size` style. The option with an empty value takes the size away. */
export function textSize(options: readonly EdnaOption[] = SIZES): EdnaTextPart {
  return {
    name: 'textSize',
    extensions: [TextStyle, FontSize],
    tools: [
      {
        kind: 'select',
        id: 'textSize',
        label: 'Text size',
        group: 'font',
        options,
        value: (editor) => String(editor.getAttributes('textStyle')['fontSize'] ?? ''),
        pick: (editor, value) => {
          const chain = editor.chain().focus();
          if (value) chain.setFontSize(value).run();
          else chain.unsetFontSize().run();
        },
      },
    ],
  };
}

const COLORS: readonly string[] = [
  '#111827',
  '#4b5563',
  '#9ca3af',
  '#b91c1c',
  '#c2410c',
  '#a16207',
  '#15803d',
  '#0f766e',
  '#1d4ed8',
  '#6d28d9',
];

/** Text colour, from a small palette or any other colour. */
export function textColor(colors: readonly string[] = COLORS): EdnaTextPart {
  return {
    name: 'textColor',
    extensions: [TextStyle, Color],
    tools: [
      {
        kind: 'color',
        id: 'textColor',
        label: 'Text colour',
        group: 'size',
        icon: EDNA_ICONS.color,
        colors,
        value: (editor) => (editor.getAttributes('textStyle')['color'] as string | null) ?? null,
        pick: (editor, color) => {
          const chain = editor.chain().focus();
          if (color) chain.setColor(color).run();
          else chain.unsetColor().run();
        },
      },
    ],
  };
}

const PENS: readonly string[] = [
  '#fff3a3',
  '#ffd6a5',
  '#ffc9c9',
  '#f9c6e0',
  '#d9ccff',
  '#bfe0ff',
  '#b8f0e4',
  '#c9f2b8',
  '#e5e7eb',
  '#d6d3d1',
];

/** A colour behind the words, as with a marker pen. */
export function highlight(colors: readonly string[] = PENS): EdnaTextPart {
  return {
    name: 'highlight',
    extensions: [Highlight.configure({ multicolor: true })],
    tools: [
      {
        kind: 'color',
        id: 'highlight',
        label: 'Marker pen',
        group: 'size',
        icon: EDNA_ICONS.highlight,
        colors,
        value: (editor) => (editor.getAttributes('highlight')['color'] as string | null) ?? null,
        pick: (editor, color) => {
          const chain = editor.chain().focus();
          if (color) chain.setHighlight({ color }).run();
          else chain.unsetHighlight().run();
        },
      },
    ],
  };
}
