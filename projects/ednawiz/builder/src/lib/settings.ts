import { ɵcompleteAddress as completeAddress, ɵusualLinks as usualLinks } from 'ednawiz';
import type { EdnaOption } from 'ednawiz/rich-text';
import { addCaption, captionOf, dropCaption } from './caption';
import { readShares, writeShares } from './columns';
import { short } from './css';
import { ENTERS, ENTER_OPTIONS, enterOf } from './enters';
import { setFiles } from './files';
import { isFree, placeOf, put } from './free';
import { TRACKS, setColumns, sideBySide } from './layout';
import { dropLook, hasOwnLook, lookOf, looksOf, makeLook, setLook, updateLook } from './looks';
import { linkPicture } from './picture';
import type { EdnaBuilderSetup } from './setup';
import type { Part, Stage } from './stage';
import { CELLS, hasHeader, withHeader } from './table';
import { type EdnaKind, WRITTEN } from './things';

/** One thing that can be set on what is selected. */
export interface Setting {
  readonly id: string;
  /** In English. Its label key is 'page.set.' and the id. */
  readonly label: string;
  readonly group: SettingGroup;
  readonly control:
    | 'size'
    | 'number'
    | 'choice'
    | 'color'
    | 'words'
    | 'lines'
    | 'picture'
    | 'switch'
    /** A button: pressing it writes. */
    | 'action';
  readonly options?: readonly EdnaOption[];
  /** More to choose from, which depends on the page. */
  optionsOf?(stage: Stage, component: Part): readonly EdnaOption[];
  readonly fits: (stage: Stage, component: Part) => boolean;
  /** The CSS property it sets. */
  readonly property?: string;
  /** It is set on the content of the section, and not on the section. */
  readonly onInside?: boolean;
  /** For what is not just a CSS property. */
  read?(stage: Stage, component: Part): string;
  /** Answers with a label key when the value cannot be used. */
  write?(stage: Stage, component: Part, value: string): string | undefined;
  /** What it made that is written in next, such as a new caption. */
  next?(stage: Stage, component: Part): Part | null;
}

export type SettingGroup =
  'content' | 'shared' | 'place' | 'text' | 'size' | 'padding' | 'margin' | 'look';

/** The groups, in order, with their names. */
export const GROUPS: readonly (readonly [SettingGroup, string])[] = [
  ['content', 'What it is'],
  ['shared', 'A look shared with others'],
  ['place', 'Place'],
  ['text', 'Text'],
  ['size', 'Size'],
  ['look', 'Look'],
  ['padding', 'Room inside'],
  ['margin', 'Room around'],
];

/** Where a setting is kept. */
export function keeperOf(stage: Stage, setting: Setting, component: Part): Part {
  return setting.onInside ? stage.insideOf(component) : component;
}

const is =
  (...kinds: EdnaKind[]) =>
  (stage: Stage, component: Part) =>
    kinds.includes(stage.kind(component));
const not =
  (...kinds: EdnaKind[]) =>
  (stage: Stage, component: Part) =>
    !kinds.includes(stage.kind(component));
const inLine = (stage: Stage, component: Part) =>
  !['page', 'section', 'column'].includes(stage.kind(component)) && !isFree(stage, component);
const hasText = (stage: Stage, component: Part) =>
  WRITTEN.has(stage.kind(component)) ||
  ['page', 'section', 'column', 'box'].includes(stage.kind(component));

const SIDES = [
  ['top', 'Top'],
  ['right', 'Right'],
  ['bottom', 'Bottom'],
  ['left', 'Left'],
] as const;

function attribute(component: Part, name: string): string {
  return String(component.getAttributes()[name] ?? '');
}

function setAttribute(component: Part, name: string, value: string): void {
  if (value) component.addAttributes({ [name]: value });
  else component.removeAttributes(name);
}

/** What can open an address. */
const canOpen = (stage: Stage, component: Part) =>
  ['button', 'picture', 'box'].includes(stage.kind(component)) || component.get('tagName') === 'a';

/** Headers are cells of another kind, and not a style. */
function header(which: 'row' | 'column'): Pick<Setting, 'control' | 'fits' | 'read' | 'write'> {
  return {
    control: 'switch',
    fits: is('table'),
    read: (stage, component) => (hasHeader(stage.html(component), which) ? 'yes' : ''),
    write: (stage, component, value) => {
      stage.setHtml(component, withHeader(stage.html(component), which, !!value));
      return undefined;
    },
  };
}

function place(axis: 'left' | 'top' | 'width'): Pick<Setting, 'read' | 'write'> {
  return {
    read: (stage, component) => short(placeOf(stage, component)[axis], 0),
    write: (stage, component, value) => {
      const number = parseFloat(value);
      if (!Number.isFinite(number)) return 'page.say.number';
      const { top, height } = placeOf(stage, component);
      put(
        stage,
        component,
        axis === 'top' ? { top: number, height } : { [axis]: number, top, height },
      );
      return undefined;
    },
  };
}

/** Where it stands across the line: the room left over goes to the other side. */
export const STANDS: Readonly<Record<string, readonly [string | null, string | null]>> = {
  left: [null, 'auto'],
  center: ['auto', 'auto'],
  right: ['auto', null],
};

export function standsAt(stage: Stage, component: Part): string {
  const style = stage.style(component);
  const left = style['margin-left'] === 'auto';
  const right = style['margin-right'] === 'auto';
  return left && right ? 'center' : left ? 'right' : right ? 'left' : '';
}

export function settingsOf(setup: EdnaBuilderSetup): readonly Setting[] {
  const acceptsLink =
    setup.links ?? ((href: string) => usualLinks(href) || /^[#/.]/.test(href.trim()));
  return [
    ...setup.elements.flatMap((element) =>
      element.settings.map(({ name, label, control = 'words', options }): Setting => ({
        id: `element.${element.id}.${name}`,
        label,
        group: 'content',
        control: control === 'address' ? 'words' : control,
        options,
        fits: (stage, component) => stage.elements.of(component) === element,
        read: (stage, component) => stage.elements.values(element, component)[name] ?? '',
        write: (stage, component, typed) => {
          let value = typed;
          if (control === 'address') {
            value = /^[#/.]/.test(typed.trim()) ? typed.trim() : completeAddress(typed);
            if (value && !acceptsLink(value)) return 'page.say.address';
          }
          stage.elements.set(stage, component, element, name, value);
          return undefined;
        },
      })),
    ),
    {
      id: 'lineKind',
      label: 'Kind',
      group: 'content',
      control: 'choice',
      // A caption is a line too, and stays what it is.
      fits: (stage, component) =>
        is('line')(stage, component) && /^(h[1-6]|p)$/.test(String(component.get('tagName'))),
      options: [
        { value: 'h1', label: 'Heading 1' },
        { value: 'h2', label: 'Heading 2' },
        { value: 'h3', label: 'Heading 3' },
        { value: 'h4', label: 'Heading 4' },
        { value: 'p', label: 'Paragraph' },
      ],
      read: (_stage, component) => String(component.get('tagName')),
      write: (_stage, component, value) => {
        component.set('tagName', value);
        return undefined;
      },
    },
    {
      id: 'picture',
      label: 'Picture',
      group: 'content',
      control: 'picture',
      fits: is('picture'),
      read: (_stage, component) => attribute(component, 'src'),
      write: (_stage, component, value) => {
        setAttribute(component, 'src', value.trim());
        // Its other files and sizes were those of the picture before. A browser would go on showing them.
        component.removeAttributes(['srcset', 'sizes']);
        setFiles(component, []);
        return undefined;
      },
    },
    {
      id: 'alt',
      label: 'For people who cannot see it',
      group: 'content',
      control: 'words',
      fits: is('picture'),
      read: (_stage, component) => attribute(component, 'alt'),
      write: (_stage, component, value) => {
        component.addAttributes({ alt: value.trim() });
        return undefined;
      },
    },
    {
      id: 'caption',
      label: 'Caption under it',
      group: 'content',
      control: 'switch',
      fits: is('picture'),
      read: (stage, component) => (captionOf(stage, component) ? 'yes' : ''),
      write: (stage, component, value) => {
        if (value) addCaption(stage, component);
        else dropCaption(stage, component);
        return undefined;
      },
      next: (stage, component) => {
        const caption = captionOf(stage, component);
        return caption && !stage.html(caption) ? caption : null;
      },
    },
    {
      id: 'href',
      label: 'Opens this address',
      group: 'content',
      control: 'words',
      fits: canOpen,
      read: (_stage, component) => attribute(component, 'href'),
      write: (stage, component, value) => {
        const href = /^[#/.]/.test(value.trim()) ? value.trim() : completeAddress(value);
        if (href && !acceptsLink(href)) return 'page.say.address';
        if (stage.kind(component) === 'picture') linkPicture(stage, component, href);
        else setAttribute(component, 'href', href);
        return undefined;
      },
    },
    {
      id: 'newTab',
      label: 'In a new tab',
      group: 'content',
      control: 'switch',
      fits: (stage, component) => canOpen(stage, component) && !!attribute(component, 'href'),
      read: (_stage, component) => (attribute(component, 'target') === '_blank' ? 'yes' : ''),
      write: (_stage, component, value) => {
        setAttribute(component, 'target', value ? '_blank' : '');
        setAttribute(component, 'rel', value ? 'noopener' : '');
        return undefined;
      },
    },
    {
      id: 'headRow',
      label: 'The first row is a header',
      group: 'content',
      ...header('row'),
    },
    {
      id: 'headColumn',
      label: 'The first column is a header',
      group: 'content',
      ...header('column'),
    },
    {
      id: 'lines',
      label: 'Lines in the table',
      group: 'content',
      control: 'choice',
      fits: is('table'),
      property: CELLS.lines,
      options: [
        { value: '1px 0', label: 'Between the rows' },
        { value: '1px', label: 'Between all the cells' },
        { value: '0 1px', label: 'Between the columns' },
        { value: '0px', label: 'None' },
      ],
    },
    {
      id: 'cellRoom',
      label: 'Room in each cell',
      group: 'content',
      control: 'size',
      fits: is('table'),
      property: CELLS.room,
    },
    {
      id: 'columnLeast',
      label: 'No column narrower than',
      group: 'content',
      control: 'size',
      fits: is('table'),
      property: CELLS.least,
    },
    {
      id: 'count',
      label: 'Columns',
      group: 'content',
      control: 'choice',
      fits: is('columns'),
      options: ['2', '3', '4', '5', '6'].map((value) => ({ value, label: value })),
      read: (stage, component) => String(stage.inner(component).length),
      write: (stage, component, value) => {
        setColumns(stage, component, Number(value));
        return undefined;
      },
    },
    {
      id: 'sideBySide',
      label: 'Side by side here',
      group: 'content',
      control: 'choice',
      fits: is('columns'),
      options: [
        { value: '1', label: 'One under the other' },
        ...['2', '3', '4', '5', '6'].map((value) => ({ value, label: value })),
      ],
      read: (stage, component) => String(sideBySide(stage, component)),
      write: (stage, component, value) => {
        const shares = Array<number>(Number(value)).fill(1);
        const wider =
          stage.at() > 0 ? readShares(stage.style(component, stage.at() - 1)[TRACKS]) : null;
        stage.setStyle(component, {
          // The same as at the wider width needs no saying.
          [TRACKS]: writeShares(wider?.length === shares.length ? wider : shares),
        });
        return undefined;
      },
    },
    {
      id: 'across',
      label: 'Up and down',
      group: 'content',
      control: 'choice',
      fits: is('columns'),
      property: 'align-items',
      options: [
        { value: '', label: 'As high as each other' },
        { value: 'start', label: 'At the top' },
        { value: 'center', label: 'In the middle' },
        { value: 'end', label: 'At the bottom' },
      ],
    },
    {
      id: 'gap',
      label: 'Room between things',
      group: 'content',
      control: 'size',
      fits: is('columns', 'column', 'box'),
      property: 'gap',
    },
    {
      id: 'insideGap',
      label: 'Room between things',
      group: 'content',
      control: 'size',
      fits: is('section'),
      property: 'gap',
      onInside: true,
    },

    {
      id: 'left',
      label: 'From the left',
      group: 'place',
      control: 'number',
      fits: isFree,
      ...place('left'),
    },
    {
      id: 'top',
      label: 'From the top',
      group: 'place',
      control: 'number',
      fits: isFree,
      ...place('top'),
    },
    {
      id: 'freeWidth',
      label: 'Width',
      group: 'place',
      control: 'number',
      fits: isFree,
      ...place('width'),
    },
    {
      id: 'stands',
      label: 'Stands',
      group: 'place',
      control: 'choice',
      fits: inLine,
      options: [
        { value: '', label: 'Across the whole line' },
        { value: 'left', label: 'At the left' },
        { value: 'center', label: 'In the centre' },
        { value: 'right', label: 'At the right' },
      ],
      read: standsAt,
      write: (stage, component, value) => {
        const [left, right] = STANDS[value] ?? [null, null];
        stage.setStyle(component, { 'margin-left': left, 'margin-right': right });
        return undefined;
      },
    },
    {
      id: 'sharedLook',
      label: 'It looks like',
      group: 'shared',
      control: 'choice',
      fits: (stage, component) => component !== stage.page && looksOf(stage).length > 0,
      options: [{ value: '', label: 'Only itself' }],
      optionsOf: (stage) => looksOf(stage).map(({ id, name }) => ({ value: id, label: name })),
      read: (_stage, component) => lookOf(component),
      write: (stage, component, value) => {
        setLook(stage, component, value);
        return undefined;
      },
    },
    {
      id: 'lookUpdate',
      label: 'Make the shared look as this one is now',
      group: 'shared',
      control: 'action',
      fits: (stage, component) => !!lookOf(component) && hasOwnLook(stage, component),
      write: (stage, component) => {
        updateLook(stage, component);
        return undefined;
      },
    },
    {
      id: 'lookStop',
      label: 'End this look: each keeps how it looks',
      group: 'shared',
      control: 'action',
      fits: (_stage, component) => !!lookOf(component),
      write: (stage, component) => {
        dropLook(stage, lookOf(component));
        return undefined;
      },
    },
    {
      id: 'lookNew',
      label: 'Share how this one looks, under a name',
      group: 'shared',
      control: 'words',
      fits: (stage, component) => component !== stage.page,
      read: () => '',
      write: (stage, component, value) =>
        value.trim() ? makeLook(stage, component, value) : undefined,
    },
    {
      id: 'enters',
      label: 'When the page is scrolled to it',
      group: 'place',
      control: 'choice',
      fits: not('page'),
      options: ENTER_OPTIONS,
      read: (_stage, component) => enterOf(component.getClasses()),
      write: (_stage, component, value) => {
        for (const name of component.getClasses()) {
          if (name.startsWith(ENTERS)) component.removeClass(name);
        }
        if (value) component.addClass(ENTERS + value);
        return undefined;
      },
    },
    {
      id: 'hidden',
      label: 'Hidden at this width',
      group: 'place',
      control: 'switch',
      fits: not('page'),
      read: (stage, component) => (stage.style(component)['display'] === 'none' ? 'yes' : ''),
      write: (stage, component, value) => {
        const at = stage.at();
        if (value) stage.setStyle(component, { display: 'none' });
        else {
          const wider = at > 0 ? stage.style(component, at - 1)['display'] : undefined;
          stage.setStyle(component, { display: wider === 'none' ? 'revert' : null });
        }
        return undefined;
      },
    },

    {
      id: 'font',
      label: 'Font',
      group: 'text',
      control: 'choice',
      fits: hasText,
      property: 'font-family',
      options: setup.fonts,
    },
    {
      id: 'fontSize',
      label: 'Size',
      group: 'text',
      control: 'size',
      fits: hasText,
      property: 'font-size',
    },
    {
      id: 'color',
      label: 'Colour',
      group: 'text',
      control: 'color',
      fits: hasText,
      property: 'color',
    },
    {
      id: 'align',
      label: 'Lines',
      group: 'text',
      control: 'choice',
      fits: hasText,
      property: 'text-align',
      options: [
        { value: '', label: 'As around it' },
        { value: 'left', label: 'Left' },
        { value: 'center', label: 'Centre' },
        { value: 'right', label: 'Right' },
        { value: 'justify', label: 'Both sides' },
      ],
    },
    {
      id: 'lineHeight',
      label: 'Between lines',
      group: 'text',
      control: 'choice',
      fits: hasText,
      property: 'line-height',
      options: [
        { value: '', label: 'As around it' },
        { value: '1.1', label: 'Tight' },
        { value: '1.35', label: 'Close' },
        { value: '1.6', label: 'Open' },
        { value: '2', label: 'Double' },
      ],
    },
    {
      id: 'weight',
      label: 'Weight',
      group: 'text',
      control: 'choice',
      fits: is('line', 'button', 'text'),
      property: 'font-weight',
      options: [
        { value: '', label: 'Usual' },
        { value: '400', label: 'Normal' },
        { value: '600', label: 'Strong' },
        { value: '800', label: 'Very strong' },
      ],
    },

    {
      id: 'content',
      label: 'Width of the content',
      group: 'size',
      control: 'choice',
      fits: is('section'),
      property: 'max-width',
      onInside: true,
      options: [
        { value: '', label: 'The whole page' },
        { value: '1200px', label: 'Wide' },
        { value: '960px', label: 'Medium' },
        { value: '720px', label: 'Narrow' },
      ],
    },
    {
      id: 'sectionHeight',
      label: 'At least this high',
      group: 'size',
      control: 'size',
      fits: is('section'),
      property: 'min-height',
      onInside: true,
    },
    {
      id: 'width',
      label: 'Width',
      group: 'size',
      control: 'size',
      fits: inLine,
      property: 'width',
    },
    {
      id: 'minHeight',
      label: 'At least this high',
      group: 'size',
      control: 'size',
      fits: is('box', 'column'),
      property: 'min-height',
    },
    {
      id: 'height',
      label: 'Height',
      group: 'size',
      control: 'size',
      fits: is('space', 'picture'),
      property: 'height',
    },
    {
      id: 'fit',
      label: 'When its shape changes',
      group: 'size',
      control: 'choice',
      fits: is('picture'),
      property: 'object-fit',
      options: [
        { value: '', label: 'Stretch it' },
        { value: 'cover', label: 'Fill and cut what is over' },
        { value: 'contain', label: 'Show the whole of it' },
      ],
    },

    ...SIDES.map(([side, label]): Setting => ({
      id: `padding-${side}`,
      label,
      group: 'padding',
      control: 'size',
      fits: is('section', 'column', 'box', 'text', 'line', 'button', 'other'),
      property: `padding-${side}`,
    })),
    ...SIDES.map(([side, label]): Setting => ({
      id: `margin-${side}`,
      label,
      group: 'margin',
      control: 'size',
      fits: (stage, component) => inLine(stage, component) || is('section')(stage, component),
      property: `margin-${side}`,
    })),

    ...(
      [
        ['headColor', 'Behind the header', CELLS.head],
        ['headText', 'Words of the header', CELLS.headText],
        ['stripe', 'Behind every other row', CELLS.stripe],
        ['lineColor', 'Colour of the lines', CELLS.lineColor],
      ] as const
    ).map(([id, label, property]): Setting => ({
      id,
      label,
      group: 'look',
      control: 'color',
      fits: is('table'),
      property,
    })),
    {
      id: 'background',
      label: 'Background',
      group: 'look',
      control: 'color',
      fits: not('rule', 'space', 'columns'),
      property: 'background-color',
    },
    {
      id: 'backgroundPicture',
      label: 'Picture behind',
      group: 'look',
      control: 'picture',
      fits: is('section', 'box'),
      read: (stage, component) =>
        /^url\("?(.*?)"?\)$/.exec(stage.style(component)['background-image'] ?? '')?.[1] ?? '',
      write: (stage, component, value) => {
        const src = value.trim().replace(/["\\\n]/g, encodeURIComponent);
        stage.setStyle(component, {
          'background-image': src ? `url("${src}")` : null,
          'background-size': src ? 'cover' : null,
          'background-position': src ? 'center' : null,
        });
        return undefined;
      },
    },
    {
      id: 'ruleColor',
      label: 'Colour',
      group: 'look',
      control: 'color',
      fits: is('rule'),
      property: 'border-top-color',
    },
    {
      id: 'ruleWidth',
      label: 'How thick',
      group: 'look',
      control: 'size',
      fits: is('rule'),
      property: 'border-top-width',
    },
    {
      id: 'borderWidth',
      label: 'Border',
      group: 'look',
      control: 'size',
      fits: is('box', 'picture', 'button', 'column', 'table'),
      property: 'border-width',
      write: (stage, component, value) => {
        const color = stage.style(component)['border-color'];
        stage.setStyle(component, {
          'border-width': value || null,
          'border-style': value ? 'solid' : null,
          'border-color': value ? (color ?? '#94a3b8') : null,
        });
        return undefined;
      },
    },
    {
      id: 'borderColor',
      label: 'Colour of the border',
      group: 'look',
      control: 'color',
      fits: (stage, component) =>
        is('box', 'picture', 'button', 'column', 'table')(stage, component) &&
        !!stage.style(component)['border-width'],
      property: 'border-color',
    },
    {
      id: 'corners',
      label: 'Round corners',
      group: 'look',
      control: 'size',
      fits: is('box', 'picture', 'button', 'column', 'table'),
      property: 'border-radius',
    },
    {
      id: 'shadow',
      label: 'Shadow',
      group: 'look',
      control: 'choice',
      fits: is('box', 'picture', 'button', 'table'),
      property: 'box-shadow',
      options: [
        { value: '', label: 'None' },
        { value: '0 1px 3px rgba(15, 23, 42, 0.2)', label: 'A little' },
        { value: '0 10px 30px rgba(15, 23, 42, 0.18)', label: 'A lot' },
      ],
    },
    {
      id: 'opacity',
      label: 'See through',
      group: 'look',
      control: 'choice',
      fits: not('page', 'section', 'column'),
      property: 'opacity',
      options: [
        { value: '', label: 'Not at all' },
        { value: '0.8', label: 'A little' },
        { value: '0.5', label: 'Half' },
        { value: '0.25', label: 'Nearly all' },
      ],
    },
  ];
}

/** What a person types for a size: '24', '24px', '50%', '1.5em'. Null when it is none of these. */
export function readSize(typed: string): string | null {
  const text = typed.trim().toLowerCase().replace(',', '.');
  if (text === '' || text === 'auto') return text;
  const [, number, unit] = /^(-?\d*\.?\d+)\s*(px|%|em|rem|vw|vh)?$/.exec(text) ?? [];
  return number === undefined ? null : `${Number(number)}${unit ?? 'px'}`;
}
