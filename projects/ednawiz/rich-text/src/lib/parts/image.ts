import { type Editor, Extension, Node, getStyleProperty } from '@tiptap/core';
import {
  type DOMOutputSpec,
  DOMSerializer,
  Fragment,
  type Node as ProseMirrorNode,
  Slice,
} from '@tiptap/pm/model';
import { NodeSelection, Plugin, TextSelection } from '@tiptap/pm/state';
import { dropPoint } from '@tiptap/pm/transform';
import {
  EDNA_ICONS,
  type EdnaPicture,
  type EdnaPictureOptions,
  type EdnaPictureSource,
  ɵPICTURE_LABELS as PICTURE_LABELS,
  ɵcompleteAddress as completeAddress,
  ɵpictureTypes as pictureTypes,
  ɵtakePicture as takePicture,
  ɵusualPictures as usualPictures,
} from 'ednawiz';
import { elementAt } from '../blocks';
import { ednaProblem, ednaSay } from '../host';
import type { EdnaButtonTool, EdnaOption, EdnaTextPart } from '../part';
import { pictureView } from './image-view';
import { linkRule } from './link';

export interface EdnaImageOptions extends EdnaPictureOptions {
  /** The widths to choose from. One that is dragged with the mouse may be any. */
  readonly widths?: readonly EdnaOption[];
  /** What a caption looks like, as in a `style` attribute. It is written on each caption. */
  readonly captionLook?: string;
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
  /** The same picture as other files, for the browsers that can show them. */
  readonly sources: readonly EdnaPictureSource[] | null;
}

const CAPTION_LOOK =
  'margin-top: 6px; font-size: 0.875em; line-height: 1.4; color: #6b7280; text-align: center';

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

/** The same places, for a picture with a caption: the two of them stand there together. */
const PLACED_TOGETHER: Readonly<Record<EdnaPlacement, string>> = {
  left: 'display: block; margin: 0',
  center: 'display: block; margin: 0 auto',
  right: 'display: block; margin: 0 0 0 auto',
  'wrap-left': 'float: left; margin: 0 16px 8px 0',
  'wrap-right': 'float: right; margin: 0 0 8px 16px',
};

/** True for a picture whose caption has words in it. An empty one is not written. */
function captioned(node: ProseMirrorNode): boolean {
  return !!node.firstChild?.content.size;
}

/**
 * The HTML of a picture. It looks the same anywhere: its size and place are written on it. One with a
 * caption is a `<figure>`, one with other files of itself is a `<picture>`, and a plain one is an `<img>`.
 */
export function pictureHtml(node: ProseMirrorNode): DOMOutputSpec {
  const { src, alt, title, width, placement, href, sources } = node.attrs as PictureAttributes;
  const together = captioned(node);
  const style = together
    ? [`display: block; ${width ? 'width' : 'max-width'}: 100%; height: auto`]
    : [width && `width: ${width}; max-width: 100%; height: auto`, PLACED[placement]].filter(
        Boolean,
      );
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
  const picture: DOMOutputSpec = sources?.length
    ? [
        'picture',
        {},
        ...sources.map(({ srcset, type, media, sizes }) => [
          'source',
          { srcset, type: type ?? null, media: media ?? null, sizes: sizes ?? null },
        ]),
        image,
      ]
    : image;
  const linked: DOMOutputSpec = href ? ['a', { href }, picture] : picture;
  if (!together) return linked;
  const size = width ? `width: ${width}; max-width: 100%` : 'width: fit-content; max-width: 100%';
  const figure = DOMSerializer.renderSpec(globalThis.document, [
    'figure',
    { style: `${PLACED_TOGETHER[placement]}; ${size}` },
    linked,
  ]).dom as HTMLElement;
  // The caption is written after the picture, inside the same element.
  return { dom: figure, contentDOM: figure };
}

/** The picture itself in what was read: an `<img>`, or the one inside a `<picture>` or a `<figure>`. */
function imageOf(element: HTMLElement): HTMLElement | null {
  return element.tagName === 'IMG' ? element : element.querySelector('img');
}

function widthOf(element: HTMLElement): string | null {
  const written = element.style.width || element.getAttribute('width') || '';
  const width = /^\d+(\.\d+)?$/.test(written) ? `${written}px` : written;
  return /^\d+(\.\d+)?(px|%)$/.test(width) ? width : null;
}

function readWidth(element: HTMLElement): string | null {
  const image = imageOf(element);
  const own = element.tagName === 'FIGURE' ? widthOf(element) : null;
  return own ?? (image ? widthOf(image) : null);
}

/** Where an element says it stands, or null when it says nothing. */
function placeOf(element: HTMLElement): EdnaPlacement | null {
  const float = getStyleProperty(element, 'float') ?? element.getAttribute('align');
  if (float === 'left') return 'wrap-left';
  if (float === 'right') return 'wrap-right';
  const { marginLeft, marginRight } = element.style;
  if (marginLeft !== 'auto') return null;
  return marginRight === 'auto' ? 'center' : 'right';
}

function readPlacement(element: HTMLElement): EdnaPlacement {
  const image = imageOf(element);
  const own = element.tagName === 'FIGURE' ? placeOf(element) : null;
  return own ?? (image ? placeOf(image) : null) ?? 'left';
}

/** The link around a picture, when there is nothing else in it. */
function readLink(element: HTMLElement, accepts: (href: string) => boolean): string | null {
  const link = imageOf(element)?.parentElement?.closest('a');
  const href = link?.getAttribute('href');
  return href && !link?.textContent?.trim() && accepts(href) ? href : null;
}

/** The other files of a picture, each with every address in it accepted. */
function readSources(
  element: HTMLElement,
  accepts: (src: string) => boolean,
): readonly EdnaPictureSource[] | null {
  const picture = element.tagName === 'IMG' ? null : element.closest('picture, figure');
  const found = [...(picture?.querySelectorAll('picture > source') ?? [])].flatMap((source) => {
    const srcset = (source.getAttribute('srcset') ?? '').trim();
    const addresses = srcset.split(',').map((each) => each.trim().split(/\s+/)[0] ?? '');
    if (!srcset || !addresses.every((address) => address && accepts(address))) return [];
    const type = source.getAttribute('type');
    const media = source.getAttribute('media');
    const sizes = source.getAttribute('sizes');
    return [
      {
        srcset,
        ...(type && /^image\/[\w.+-]+$/.test(type) ? { type } : {}),
        ...(media ? { media } : {}),
        ...(sizes ? { sizes } : {}),
      },
    ];
  });
  return found.length ? found : null;
}

/**
 * What is read as the content of a picture: its caption when it has one, and never the `<img>` inside,
 * which would be read as a second picture.
 */
function captionIn(element: HTMLElement): HTMLElement {
  const box = element.ownerDocument.createElement('div');
  const caption = element.tagName === 'FIGURE' ? element.querySelector('figcaption') : null;
  if (!caption?.textContent?.trim()) return box;
  const copy = caption.cloneNode(true) as HTMLElement;
  // A caption is one line of text: paragraphs in it become its words.
  for (const block of copy.querySelectorAll('p, div')) block.replaceWith(...block.childNodes, ' ');
  box.append(copy);
  return box;
}

const NAME = 'image';
const CAPTION = 'imageCaption';

interface Selected extends PictureAttributes {
  readonly pos: number;
  readonly node: ProseMirrorNode;
}

/** The picture that is selected, or the one whose caption the cursor is in. */
function selected(editor: Editor): Selected | null {
  const { selection } = editor.state;
  if (selection instanceof NodeSelection && selection.node.type.name === NAME) {
    const { node } = selection;
    return { ...(node.attrs as PictureAttributes), pos: selection.from, node };
  }
  for (let { $from } = selection, depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === NAME) {
      return { ...(node.attrs as PictureAttributes), pos: $from.before(depth), node };
    }
  }
  return null;
}

/** Changes a picture. It stays selected, and a cursor in its caption stays where it is. */
export function changePicture(editor: Editor, pos: number, to: Partial<PictureAttributes>): void {
  const node = editor.state.doc.nodeAt(pos);
  if (!node || node.type.name !== NAME) return;
  const writing = editor.state.selection instanceof TextSelection;
  const change = editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...to });
  if (!writing) change.setSelection(NodeSelection.create(change.doc, pos));
  editor.view.dispatch(change);
  editor.view.focus();
}

/** Gives the picture a caption and puts the cursor in it, or takes its caption away. */
function toggleCaption(editor: Editor): void {
  const picture = selected(editor);
  const caption = editor.schema.nodes[CAPTION];
  if (!picture || !caption) return;
  const { pos, node } = picture;
  const change = editor.state.tr;
  if (node.firstChild) {
    change.delete(pos + 1, pos + 1 + node.firstChild.nodeSize);
    change.setSelection(NodeSelection.create(change.doc, pos));
  } else {
    change.insert(pos + 1, caption.create());
    change.setSelection(TextSelection.create(change.doc, pos + 2));
  }
  editor.view.dispatch(change.scrollIntoView());
  editor.view.focus();
}

/** Enter in a caption goes on under the picture: a caption is one line. */
function leaveCaption(editor: Editor): boolean {
  const { $from } = editor.state.selection;
  const paragraph = editor.schema.nodes['paragraph'];
  if ($from.parent.type.name !== CAPTION || !paragraph) return false;
  const after = $from.after($from.depth - 1);
  const change = editor.state.tr.insert(after, paragraph.create());
  change.setSelection(TextSelection.create(change.doc, after + 1));
  editor.view.dispatch(change.scrollIntoView());
  return true;
}

/** Backspace in a caption with nothing in it takes the caption away, and leaves the picture selected. */
function dropEmptyCaption(editor: Editor): boolean {
  const { $from, empty } = editor.state.selection;
  if (!empty || $from.parent.type.name !== CAPTION || $from.parent.content.size) return false;
  const pos = $from.before($from.depth - 1);
  const change = editor.state.tr.delete($from.before(), $from.after());
  change.setSelection(NodeSelection.create(change.doc, pos));
  editor.view.dispatch(change);
  return true;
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

  const insert = (
    editor: Editor,
    picture: Pick<EdnaPicture, 'src' | 'alt' | 'sources'>,
    at?: number,
  ): void => {
    const node = editor.schema.nodes[NAME]!.create({
      src: picture.src,
      alt: picture.alt ?? null,
      sources: picture.sources?.length ? picture.sources : null,
    });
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
    const { src, sources, alt, problem } = await read(editor, file);
    if (src && !editor.isDestroyed) insert(editor, { src, sources, alt }, at);
    return problem ?? null;
  };

  const fits = (element: HTMLElement) =>
    accepts(imageOf(element)?.getAttribute('src') ?? '') && null;

  const Picture = Node.create({
    name: NAME,
    group: 'block',
    // Its caption, when it has one. Nothing joins it from outside, and it never joins what is around it.
    content: `${CAPTION}?`,
    isolating: true,
    draggable: false, // dragged by EdnaWiz itself, also with a finger
    // Each one says how it is read: left alone, Tiptap would read the attribute of the same name.
    addAttributes: () => ({
      src: { default: '', parseHTML: (element) => imageOf(element)?.getAttribute('src') ?? '' },
      alt: { default: null, parseHTML: (element) => imageOf(element)?.getAttribute('alt') ?? null },
      title: {
        default: null,
        parseHTML: (element) => imageOf(element)?.getAttribute('title') ?? null,
      },
      width: { default: null, parseHTML: readWidth },
      placement: { default: 'left', parseHTML: readPlacement },
      sources: { default: null, parseHTML: (element) => readSources(element, accepts) },
    }),
    // A link on a picture may have any address a link in the text may have: the links part says which.
    addGlobalAttributes() {
      const allowed = linkRule(this.extensions);
      return [
        {
          types: [NAME],
          attributes: {
            href: { default: null, parseHTML: (element) => readLink(element, allowed) },
          },
        },
      ];
    },
    parseHTML: () => [
      {
        tag: 'figure',
        getAttrs: fits,
        contentElement: (element) => captionIn(element as HTMLElement),
      },
      {
        tag: 'picture',
        getAttrs: fits,
        contentElement: (element) => captionIn(element as HTMLElement),
      },
      {
        tag: 'img[src]',
        getAttrs: fits,
        contentElement: (element) => captionIn(element as HTMLElement),
      },
    ],
    renderHTML: ({ node }) => pictureHtml(node),
    addNodeView: () => pictureView,
    addKeyboardShortcuts() {
      return {
        Enter: () => leaveCaption(this.editor),
        Backspace: () => dropEmptyCaption(this.editor),
      };
    },
  });

  const Caption = Node.create({
    name: CAPTION,
    content: 'inline*',
    selectable: false,
    parseHTML: () => [{ tag: 'figcaption' }],
    renderHTML: () => ['figcaption', { style: options.captionLook ?? CAPTION_LOOK }, 0],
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
      'image.captionHere': 'Write a caption',
    },
    extensions: [Picture, Caption, Files],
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
                  insert(editor, picture);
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
          insert(editor, { src });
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
        kind: 'button',
        id: 'imageCaption',
        label: 'Caption under the picture',
        group: 'imageMore',
        icon: EDNA_ICONS.caption,
        beside,
        run: toggleCaption,
        active: (editor) => !!selected(editor)?.node.childCount,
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
          const allowed = linkRule(editor.extensionManager.extensions);
          if (href && !allowed(href)) return ednaSay(editor, 'image.refused');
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
          const { src, sources, problem } = await read(editor, file);
          if (src && pos !== undefined && !editor.isDestroyed) {
            // The other files were of the picture that goes away.
            changePicture(editor, pos, { src, sources: sources?.length ? sources : null });
          }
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
