import { type Editor, Extension, Node, getStyleProperty } from '@tiptap/core';
import {
  type DOMOutputSpec,
  Fragment,
  type Node as ProseMirrorNode,
  Slice,
} from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import { dropPoint } from '@tiptap/pm/transform';
import {
  EDNA_ICONS,
  type EdnaPicture,
  type EdnaPictureOptions,
  ɵPICTURE_LABELS as PICTURE_LABELS,
  ɵcompleteAddress as completeAddress,
  ɵpictureTypes as pictureTypes,
  ɵtakePicture as takePicture,
  ɵusualLinks as usualLinks,
  ɵusualPictures as usualPictures,
} from 'ednawiz';
import { elementAt } from '../blocks';
import { ednaProblem, ednaSay } from '../host';
import type { EdnaButtonTool, EdnaOption, EdnaTextPart } from '../part';
import { pictureView } from './image-view';

export interface EdnaImageOptions extends EdnaPictureOptions {
  /** The widths to choose from. One that is dragged with the mouse may be any. */
  readonly widths?: readonly EdnaOption[];
}

/** Where a picture stands: on a line of its own, or at a side with the text running around it. */
export type EdnaPlacement = 'left' | 'center' | 'right' | 'wrap-left' | 'wrap-right';

export interface PictureAttributes {
  readonly src: string;
  readonly alt: string | null;
  readonly title: string | null;
  /** As in CSS: '320px' or '50%'. Null is the picture's own width. */
  readonly width: string | null;
  readonly placement: EdnaPlacement;
  readonly href: string | null;
}

const WIDTHS: readonly EdnaOption[] = [
  { value: '', label: 'Its own width' },
  { value: '25%', label: 'A quarter' },
  { value: '50%', label: 'Half' },
  { value: '75%', label: 'Three quarters' },
  { value: '100%', label: 'Full width' },
];

const PLACED: Readonly<Record<EdnaPlacement, string>> = {
  left: 'display: block',
  center: 'display: block; margin-left: auto; margin-right: auto',
  right: 'display: block; margin-left: auto; margin-right: 0',
  'wrap-left': 'float: left; margin: 0 16px 8px 0',
  'wrap-right': 'float: right; margin: 0 0 8px 16px',
};

/** The HTML of a picture. It looks the same anywhere: its size and place are written on it. */
export function pictureHtml(attributes: PictureAttributes): DOMOutputSpec {
  const { src, alt, title, width, placement, href } = attributes;
  const style = [
    width && `width: ${width}; max-width: 100%; height: auto`,
    PLACED[placement],
  ].filter(Boolean);
  const image: DOMOutputSpec = [
    'img',
    {
      src,
      alt,
      title,
      // For what reads HTML but little CSS, such as some mail programs.
      width: width?.endsWith('px') ? parseInt(width, 10) : null,
      style: style.length ? style.join('; ') : null,
    },
  ];
  return href ? ['a', { href }, image] : image;
}

function readWidth(element: HTMLElement): string | null {
  const written = element.style.width || element.getAttribute('width') || '';
  const width = /^\d+(\.\d+)?$/.test(written) ? `${written}px` : written;
  return /^\d+(\.\d+)?(px|%)$/.test(width) ? width : null;
}

function readPlacement(element: HTMLElement): EdnaPlacement {
  const float = getStyleProperty(element, 'float') ?? element.getAttribute('align');
  if (float === 'left') return 'wrap-left';
  if (float === 'right') return 'wrap-right';
  const { marginLeft, marginRight } = element.style;
  if (marginLeft !== 'auto') return 'left';
  return marginRight === 'auto' ? 'center' : 'right';
}

/** The link around a picture, when there is nothing else in it. */
function readLink(element: HTMLElement): string | null {
  const link = element.parentElement?.closest('a');
  const href = link?.getAttribute('href');
  return href && !link?.textContent?.trim() && usualLinks(href) ? href : null;
}

const NAME = 'image';

function selected(editor: Editor): (PictureAttributes & { readonly pos: number }) | null {
  const { selection } = editor.state;
  return selection instanceof NodeSelection && selection.node.type.name === NAME
    ? { ...(selection.node.attrs as PictureAttributes), pos: selection.from }
    : null;
}

/** Changes the picture that is selected, and keeps it selected. */
export function changePicture(editor: Editor, pos: number, to: Partial<PictureAttributes>): void {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== NAME) return;
  const change = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...to });
  editor.view.dispatch(change.setSelection(NodeSelection.create(change.doc, pos)));
  editor.view.focus();
}

/**
 * Pictures: chosen from the computer, dropped on the text, pasted, or by their address. A picture is
 * resized by its corners and dragged anywhere in the text, also to a side, with the text around it.
 */
export function images(options: EdnaImageOptions = {}): EdnaTextPart {
  const types = pictureTypes(options);
  const accepts = options.accepts ?? usualPictures;

  const read = (editor: Editor, file: File) =>
    takePicture(file, options, (key) => ednaSay(editor, key));

  const insert = (editor: Editor, src: string, at?: number, alt: string | null = null): void => {
    const node = editor.schema.nodes[NAME]!.create({ src, alt });
    const { state } = editor;
    const change = state.tr;
    if (at === undefined) change.replaceSelectionWith(node);
    else {
      const to = dropPoint(state.doc, at, new Slice(Fragment.from(node), 0, 0)) ?? at;
      change.insert(to, node);
    }
    editor.view.dispatch(change.scrollIntoView());
    editor.view.focus();
  };

  const insertFile = async (editor: Editor, file: File, at?: number): Promise<string | null> => {
    const { src, problem } = await read(editor, file);
    if (src && !editor.isDestroyed) insert(editor, src, at);
    return problem ?? null;
  };

  const Picture = Node.create({
    name: NAME,
    group: 'block',
    atom: true,
    draggable: false, // dragged by EdnaWiz itself, also with a finger
    // Each one says how it is read: left alone, Tiptap would read the attribute of the same name.
    addAttributes: () => ({
      src: { default: '', parseHTML: (element) => element.getAttribute('src') },
      alt: { default: null, parseHTML: (element) => element.getAttribute('alt') },
      title: { default: null, parseHTML: (element) => element.getAttribute('title') },
      width: { default: null, parseHTML: readWidth },
      placement: { default: 'left', parseHTML: readPlacement },
      href: { default: null, parseHTML: readLink },
    }),
    parseHTML: () => [
      {
        tag: 'img[src]',
        getAttrs: (element) => accepts(element.getAttribute('src') ?? '') && null,
      },
    ],
    renderHTML: ({ node }) => pictureHtml(node.attrs as PictureAttributes),
    addNodeView: () => pictureView,
  });

  /** Pictures dropped or pasted as files go the same way as a chosen one. */
  const Files = Extension.create({
    name: 'ednaImageFiles',
    addProseMirrorPlugins() {
      const editor = this.editor;
      const take = (list: FileList | undefined, at?: number): boolean => {
        const pictures = Array.from(list ?? []).filter((file) => file.type.startsWith('image/'));
        for (const file of pictures) {
          void insertFile(editor, file, at).then((problem) => {
            if (problem) ednaProblem(editor, problem);
          });
        }
        return pictures.length > 0;
      };
      return [
        new Plugin({
          props: {
            // Copying from a web page or a document brings text with it: that is pasted as text.
            handlePaste: (_view, event) =>
              !event.clipboardData?.types.includes('text/html') && take(event.clipboardData?.files),
            handleDrop: (view, event, _slice, moved) => {
              if (moved) return false;
              const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
              const taken = take(event.dataTransfer?.files, at);
              if (taken) event.preventDefault();
              return taken;
            },
          },
        }),
      ];
    },
  });

  const beside = (editor: Editor): Element | null => {
    const picture = selected(editor);
    return picture && elementAt(editor, picture.pos);
  };
  const place = (
    placement: EdnaPlacement,
    id: string,
    label: string,
    icon: EdnaButtonTool['icon'],
  ): EdnaButtonTool => ({
    kind: 'button',
    id,
    label,
    group: 'imagePlace',
    icon,
    beside,
    run: (editor) => changePicture(editor, selected(editor)!.pos, { placement }),
    active: (editor) => selected(editor)?.placement === placement,
  });

  return {
    name: 'images',
    labels: {
      ...PICTURE_LABELS,
      'image.empty': 'Choose a file or type an address.',
    },
    extensions: [Picture, Files],
    tools: [
      {
        kind: 'form',
        id: 'image',
        label: 'Picture',
        group: 'insert',
        icon: EDNA_ICONS.image,
        file: {
          label: 'Choose a file',
          accept: types.join(','),
          pick: (editor, file) => insertFile(editor, file),
        },
        ...(options.library
          ? {
              library: {
                label: PICTURE_LABELS['pictures.open'],
                options,
                pick: (editor: Editor, picture: EdnaPicture) => {
                  if (editor.isDestroyed) return null;
                  insert(editor, picture.src, undefined, picture.alt ?? null);
                  return null;
                },
              },
            }
          : {}),
        fields: [
          {
            name: 'src',
            label: 'Or its address',
            type: 'url',
            placeholder: 'https://example.com/picture.jpg',
          },
        ],
        values: () => ({}),
        submit: (editor, values) => {
          const src = (values['src'] ?? '').trim();
          if (!src) return ednaSay(editor, 'image.empty');
          if (!accepts(src)) return ednaSay(editor, 'image.refused');
          insert(editor, src);
          return null;
        },
      },
      place('left', 'imageLeft', 'On its own line, left', EDNA_ICONS.placeLeft),
      place('center', 'imageCenter', 'On its own line, in the centre', EDNA_ICONS.placeCenter),
      place('right', 'imageRight', 'On its own line, right', EDNA_ICONS.placeRight),
      place('wrap-left', 'imageWrapLeft', 'Left, with the text around it', EDNA_ICONS.wrapLeft),
      place('wrap-right', 'imageWrapRight', 'Right, with the text around it', EDNA_ICONS.wrapRight),
      {
        kind: 'select',
        id: 'imageWidth',
        label: 'Width',
        group: 'imageSize',
        beside,
        options: options.widths ?? WIDTHS,
        value: (editor) => selected(editor)?.width ?? '',
        pick: (editor, width) =>
          changePicture(editor, selected(editor)!.pos, { width: width || null }),
      },
      {
        kind: 'form',
        id: 'imageAlt',
        label: 'Describe the picture',
        group: 'imageMore',
        text: 'ALT',
        beside,
        fields: [{ name: 'alt', label: 'For people who cannot see it' }],
        active: (editor) => !!selected(editor)?.alt,
        values: (editor) => ({ alt: selected(editor)?.alt ?? '' }),
        submit: (editor, values) => {
          const alt = (values['alt'] ?? '').trim();
          changePicture(editor, selected(editor)!.pos, { alt: alt || null });
          return null;
        },
      },
      {
        kind: 'form',
        id: 'imageLink',
        label: 'Link on the picture',
        group: 'imageMore',
        icon: EDNA_ICONS.link,
        beside,
        fields: [
          { name: 'href', label: 'Address', type: 'url', placeholder: 'https://example.com' },
        ],
        active: (editor) => !!selected(editor)?.href,
        values: (editor) => ({ href: selected(editor)?.href ?? '' }),
        submit: (editor, values) => {
          const href = completeAddress(values['href'] ?? '');
          if (href && !usualLinks(href)) return ednaSay(editor, 'image.refused');
          changePicture(editor, selected(editor)!.pos, { href: href || null });
          return null;
        },
        remove: (editor) => changePicture(editor, selected(editor)!.pos, { href: null }),
      },
      {
        kind: 'file',
        id: 'imageReplace',
        label: 'Another picture in its place',
        group: 'imageMore',
        icon: EDNA_ICONS.replaceImage,
        beside,
        accept: types.join(','),
        pick: async (editor, file) => {
          const pos = selected(editor)?.pos;
          const { src, problem } = await read(editor, file);
          if (src && pos !== undefined && !editor.isDestroyed) changePicture(editor, pos, { src });
          return problem ?? null;
        },
      },
    ],
  };
}

/** True for a node that is a picture. */
export function isPicture(node: ProseMirrorNode): boolean {
  return node.type.name === NAME;
}
