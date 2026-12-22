import { EDNA_ICONS, type EdnaIconShapes, ɵPICTURE_LABELS as PICTURE_LABELS } from 'ednawiz';
import { textLabels } from 'ednawiz/rich-text';
import { GROUPS, settingsOf } from './settings';
import type { EdnaBuilderSetup } from './setup';
import { tableProfile } from './table-text';
import type { EdnaKind } from './things';

/** The words of the builder, in English. Those of the blocks, the widths and the settings are with them. */
export const WORDS = {
  'page.bar': 'The page',
  'page.undo': 'Undo',
  'page.redo': 'Redo',
  'page.dropping': 'Where things go',
  'page.inLine': 'In line',
  'page.inLine.about': 'What you drop stands in line with the rest',
  'page.freely': 'Freely',
  'page.freely.about': 'What you drop stays exactly where you drop it',
  'page.find': 'Find and replace',
  'page.find.words': 'Find',
  'page.find.by': 'Replace with',
  'page.find.previous': 'Previous',
  'page.find.next': 'Next',
  'page.find.one': 'Replace',
  'page.find.all': 'Replace all',
  'page.find.close': 'Close',
  'page.find.none': 'These words are not on the page.',
  'page.find.done': 'Places changed:',
  'page.blocks': 'Blocks',
  'page.layers': 'Layers',
  'page.settings': 'Settings',
  'page.beside': 'What is selected',
  'page.grip': 'Drag to move it',
  'page.holder': 'Select what holds it',
  'page.up': 'Move it up',
  'page.down': 'Move it down',
  'page.before': 'Move it to the left',
  'page.after': 'Move it to the right',
  'page.free': 'Place it freely',
  'page.unfree': 'Put it back in line',
  'page.front': 'In front of the others',
  'page.back': 'Behind the others',
  'page.write': 'Write in it',
  'page.writing': 'Done',
  'page.row': 'Add a row',
  'page.column': 'Add a column',
  'page.copy': 'Make a copy',
  'page.delete': 'Delete',
  'page.add': 'Press to add it, or drag it to the page',
  'page.empty': 'Drop something here',
  'page.layers.none': 'Nothing on the page yet.',
  'page.reset': 'Take away what is set here',
  'page.wide': 'At this width:',
  'page.choose': 'Choose a file',
  'page.address': 'Or its address',
  'page.noPicture': 'No picture',
  'page.noColor': 'No colour',
  'page.otherColor': 'Another colour',
  'page.say.files': 'Browsers that can show them get another file of this picture:',
  'page.captionHere': 'Write a caption',
  'page.say.number': 'Type a number.',
  'page.say.size': 'Type a number, or a number with px or %.',
  'page.say.address': 'This address cannot be used here.',
  'page.say.outside': 'Part of this is off the screen at this width.',
  'page.say.nameless':
    'Somebody who cannot see this picture is not told where it goes. Say it under “For people who cannot see it”.',
  'page.say.linkIn':
    'The box around this opens an address of its own, and that is the one it opens.',
  'page.say.linksIn':
    'Everything in this box opens its address, also its buttons, pictures and links.',
  'page.say.unknownElement':
    'This was made with something this app does not have. It can be moved and sized, and not changed.',
  'page.say.loading': 'Opening the page…',
  'page.say.failed': 'The page could not be opened.',
  'page.say.lookName': 'Give the look a name.',
  'page.say.lookTaken': 'A look of this page has that name already.',
  'page.say.rebuilt':
    'This page was changed outside the builder since it was last saved here, so it was put together again from its HTML. Look it over before you save it.',
  'page.say.rebuiltSeen': 'I have looked',
  'page.group.layout': 'To lay things out',
  'page.group.basic': 'Things',
  'page.group.ready': 'Ready-made',
  'page.kind.page': 'The page',
  'page.kind.section': 'Section',
  'page.kind.inside': 'Section',
  'page.kind.columns': 'Columns',
  'page.kind.column': 'Column',
  'page.kind.box': 'Box',
  'page.kind.text': 'Text',
  'page.kind.line': 'Heading',
  'page.kind.caption': 'Caption',
  'page.kind.button': 'Button',
  'page.kind.picture': 'Picture',
  'page.kind.table': 'Table',
  'page.kind.element': 'Element',
  'page.kind.rule': 'Line',
  'page.kind.space': 'Space',
  'page.kind.other': 'HTML',
} as const;

export type Word = keyof typeof WORDS;

export const KIND_ICONS: Readonly<Record<EdnaKind, EdnaIconShapes>> = {
  page: EDNA_ICONS.desktop,
  section: EDNA_ICONS.section,
  inside: EDNA_ICONS.section,
  columns: EDNA_ICONS.columns2,
  column: EDNA_ICONS.tablet,
  box: EDNA_ICONS.box,
  text: EDNA_ICONS.text,
  line: EDNA_ICONS.heading,
  button: EDNA_ICONS.button,
  picture: EDNA_ICONS.image,
  table: EDNA_ICONS.table,
  element: EDNA_ICONS.blocks,
  rule: EDNA_ICONS.rule,
  space: EDNA_ICONS.space,
  other: EDNA_ICONS.source,
};

/**
 * Every label a builder with this setup can show, by key, in English. It is the list to translate: give
 * the translated ones to `provideEdnaWiz({ labels })` or to the builder's own `labels`.
 */
export function builderLabels(setup: EdnaBuilderSetup): Record<string, string> {
  const labels: Record<string, string> = {
    // The cells of a table hold what the texts hold, and pictures.
    ...textLabels(tableProfile(setup.text, setup.pictures)),
    ...WORDS,
  };
  Object.assign(labels, PICTURE_LABELS);
  for (const { id, label } of setup.widths) labels[`page.width.${id}`] = label;
  for (const { id, label } of [...setup.blocks, ...setup.elements]) {
    labels[`page.block.${id}`] = label;
  }
  for (const [id, label] of GROUPS) labels[`page.sets.${id}`] = label;
  for (const { id, label, options } of settingsOf(setup)) {
    labels[`page.set.${id}`] = label;
    if (id === 'font') continue; // the names of fonts are the same everywhere
    for (const { value, label } of options ?? [])
      labels[`page.set.${id}.${value || 'none'}`] = label;
  }
  return labels;
}
