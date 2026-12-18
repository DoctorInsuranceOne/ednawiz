import { type Editor, Node, type NodeViewRenderer } from '@tiptap/core';
import type { DOMOutputSpec } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import { EDNA_ICONS, ɵcompleteAddress as completeAddress } from 'ednawiz';
import { elementAt } from '../blocks';
import { carry } from '../carry';
import { ednaSay } from '../host';
import type { EdnaButtonTool, EdnaOption, EdnaTextPart } from '../part';

/** A site whose videos may be shown in a frame. */
export interface EdnaVideoSite {
  /** Its name, shown where one of its videos stands in the text. */
  readonly name: string;
  /**
   * The address that shows a video of this site in a frame, from any address of that video: the one a
   * person copied from the browser, or the one of the frame itself. Null when it is not a video of this
   * site.
   */
  frame(address: URL): string | null;
}

export interface EdnaVideoOptions {
  /** The sites whose videos may be shown. By default YouTube and Vimeo. Give an empty list for none. */
  readonly sites?: readonly EdnaVideoSite[];
  /**
   * Says whether the address of a video file may be used. By default: http, https and addresses within
   * the site. Give one that always says no for no video files.
   */
  readonly accepts?: (src: string) => boolean;
  /**
   * Stores a video file and answers with its address. Without it no file can be chosen, only an address
   * typed: a video is too large to be written inside the HTML. Reject to refuse the file: the error's
   * message is shown.
   */
  readonly upload?: (file: File) => Promise<string>;
  /** The largest file accepted, in bytes. By default 100 MB. */
  readonly maxBytes?: number;
  /** The kinds of file accepted. By default MP4 and WebM. */
  readonly types?: readonly string[];
  /** The widths to choose from. */
  readonly widths?: readonly EdnaOption[];
}

const YOUTUBE: EdnaVideoSite = {
  name: 'YouTube',
  frame(address) {
    const host = address.hostname.replace(/^(www|m)\./, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = address.pathname.slice(1);
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const [, kind, rest] = address.pathname.split('/');
      if (kind === 'watch') id = address.searchParams.get('v');
      else if (kind === 'embed' || kind === 'shorts' || kind === 'live') id = rest ?? null;
    }
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    const start = parseInt(
      address.searchParams.get('start') ?? address.searchParams.get('t') ?? '',
    );
    // This address of theirs sets no cookies until the video is played.
    return `https://www.youtube-nocookie.com/embed/${id}${start > 0 ? `?start=${start}` : ''}`;
  },
};

const VIMEO: EdnaVideoSite = {
  name: 'Vimeo',
  frame(address) {
    const host = address.hostname.replace(/^www\./, '');
    const parts = address.pathname.split('/').filter(Boolean);
    let id: string | undefined;
    let key: string | null = null;
    if (host === 'vimeo.com') [id, key = null] = parts;
    else if (host === 'player.vimeo.com' && parts[0] === 'video') {
      id = parts[1];
      key = address.searchParams.get('h');
    }
    if (!id || !/^\d+$/.test(id)) return null;
    // A video that is not public has a key of its own in its address.
    return `https://player.vimeo.com/video/${id}${key && /^[\da-f]+$/i.test(key) ? `?h=${key}` : ''}`;
  },
};

const WIDTHS: readonly EdnaOption[] = [
  { value: '', label: 'Full width' },
  { value: '75%', label: 'Three quarters' },
  { value: '50%', label: 'Half' },
  { value: '25%', label: 'A quarter' },
];

type Place = 'left' | 'center' | 'right';

interface VideoAttributes {
  readonly src: string;
  /** Shown in a frame of the site it is on. Else it is a file, played by the browser itself. */
  readonly frame: boolean;
  readonly title: string | null;
  /** As in CSS: '50%'. Null is the whole width. */
  readonly width: string | null;
  readonly placement: Place;
}

const PLACED: Readonly<Record<Place, string>> = {
  left: '',
  center: 'margin-left: auto; margin-right: auto',
  right: 'margin-left: auto; margin-right: 0',
};

function usualVideos(src: string): boolean {
  return /^(https?:\/\/|\/(?!\/)|\.{1,2}\/)/i.test(src.trim());
}

/** The address of a frame that one of these sites shows a video in, and the site. */
function frameOf(
  typed: string,
  sites: readonly EdnaVideoSite[],
): { src: string; site: EdnaVideoSite } | null {
  let address: URL;
  try {
    address = new URL(typed);
  } catch {
    return null;
  }
  if (address.protocol !== 'https:' && address.protocol !== 'http:') return null;
  for (const site of sites) {
    const src = site.frame(address);
    if (src && /^https:\/\//.test(src)) return { src, site };
  }
  return null;
}

const FILES = /\.(mp4|m4v|webm|ogv|mov)([?#]|$)/i;

/**
 * What a typed address is as a video, by the usual rules: one of YouTube or Vimeo, shown in a frame, or a
 * file. Null when it is neither.
 */
export function usualVideo(typed: string): { src: string; frame: boolean; site?: string } | null {
  const address = completeAddress(typed);
  const framed = frameOf(address, [YOUTUBE, VIMEO]);
  if (framed) return { src: framed.src, frame: true, site: framed.site.name };
  return FILES.test(address) && usualVideos(address) ? { src: address, frame: false } : null;
}

/** True for the address of a frame that shows a video by the usual rules, exactly as they write it. */
export function usualVideoFrame(src: string): boolean {
  return frameOf(src, [YOUTUBE, VIMEO])?.src === src;
}

function videoHtml(attributes: VideoAttributes): DOMOutputSpec {
  const { src, frame, title, width, placement } = attributes;
  const size = `display: block; width: ${width ?? '100%'}; max-width: 100%`;
  const place = width ? PLACED[placement] : '';
  if (!frame) {
    return [
      'video',
      {
        src,
        title,
        controls: '',
        preload: 'metadata',
        style: [size, 'height: auto', place].filter(Boolean).join('; '),
      },
    ];
  }
  return [
    'iframe',
    {
      src,
      title,
      loading: 'lazy',
      allowfullscreen: '',
      allow: 'fullscreen; picture-in-picture; encrypted-media',
      referrerpolicy: 'strict-origin-when-cross-origin',
      // As wide as it is told and as high as a video is, on any screen.
      style: [size, 'aspect-ratio: 16 / 9; border: 0', place].filter(Boolean).join('; '),
    },
  ];
}

function readWidth(element: HTMLElement): string | null {
  const { width } = element.style;
  return /^\d+(\.\d+)?%$/.test(width) && width !== '100%' ? width : null;
}

function readPlace(element: HTMLElement): Place {
  const { marginLeft, marginRight } = element.style;
  if (marginLeft !== 'auto') return 'left';
  return marginRight === 'auto' ? 'center' : 'right';
}

const NAME = 'video';

function selected(editor: Editor): (VideoAttributes & { readonly pos: number }) | null {
  const { selection } = editor.state;
  return selection instanceof NodeSelection && selection.node.type.name === NAME
    ? { ...(selection.node.attrs as VideoAttributes), pos: selection.from }
    : null;
}

function change(editor: Editor, to: Partial<VideoAttributes>): void {
  const video = selected(editor);
  if (!video) return;
  const { pos, ...attributes } = video;
  const next = editor.state.tr.setNodeMarkup(pos, undefined, { ...attributes, ...to });
  editor.view.dispatch(next.setSelection(NodeSelection.create(next.doc, pos)));
  editor.view.focus();
}

/**
 * Videos: one of a site such as YouTube, by the address a person copied from the browser, or a file the
 * app stores. In the editor a video is a still picture with its name, played only when the person asks:
 * nothing is fetched from another site while a text is written.
 */
export function videos(options: EdnaVideoOptions = {}): EdnaTextPart {
  const sites = options.sites ?? [YOUTUBE, VIMEO];
  const accepts = options.accepts ?? usualVideos;
  const types = options.types ?? ['video/mp4', 'video/webm'];
  const maxBytes = options.maxBytes ?? 100 * 1024 * 1024;

  /** The site a frame's address is of, with the address written its own way. */
  const framed = (typed: string) => frameOf(typed, sites);

  const view: NodeViewRenderer = ({ editor, getPos, node: first }) => {
    const document = editor.view.dom.ownerDocument;
    let node = first;
    let playing = '';
    const dom = document.createElement('div');
    const screen = document.createElement('div');
    screen.className = 'edna-video__screen';
    dom.append(screen);

    const draw = () => {
      const { src, frame, title, width, placement } = node.attrs as VideoAttributes;
      dom.className = `edna-video edna-video--${width ? placement : 'left'}`;
      dom.style.width = width ?? '';
      if (playing === src) return; // it goes on playing while its width or its name change
      playing = '';
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'edna-video__play';
      play.title = ednaSay(editor, 'videoPlay');
      play.setAttribute('aria-label', play.title);
      const name = document.createElement('span');
      name.className = 'edna-video__name';
      const site = frame ? framed(src)?.site.name : null;
      name.textContent = [site ?? ednaSay(editor, 'videoFile'), title ?? src].join(' · ');
      play.addEventListener('click', () => {
        playing = src;
        const [tag, attributes] = videoHtml({
          ...(node.attrs as VideoAttributes),
          width: null,
        }) as [string, Record<string, string | null>];
        const player = document.createElement(tag);
        for (const [key, value] of Object.entries(attributes)) {
          if (value !== null && key !== 'style' && key !== 'loading')
            player.setAttribute(key, value);
        }
        screen.replaceChildren(player);
      });
      screen.replaceChildren(play, name);
    };

    dom.addEventListener('pointerdown', (event) => {
      const pos = getPos();
      if (event.button !== 0 || pos === undefined) return;
      if ((event.target as Element).closest?.('.edna-video__play, iframe, video')) return;
      const { state, view: page } = editor;
      page.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
      page.focus();
      if (editor.isEditable && event.pointerType !== 'touch') carry(editor, event, { pos, node });
    });
    dom.addEventListener('mousedown', (event) => {
      if (!(event.target as Element).closest?.('iframe, video')) event.preventDefault();
    });

    draw();
    return {
      dom,
      update: (next) => {
        if (next.type !== node.type) return false;
        node = next;
        draw();
        return true;
      },
      stopEvent: (event) => /^(pointer|mouse|touch|click|drag)/.test(event.type),
      ignoreMutation: () => true,
    };
  };

  const Video = Node.create({
    name: NAME,
    group: 'block',
    atom: true,
    draggable: false, // dragged by EdnaWiz itself
    addAttributes: () => ({
      src: {
        default: '',
        parseHTML: (element) => {
          const src =
            element.getAttribute('src') ?? element.querySelector('source')?.getAttribute('src');
          return element.tagName === 'IFRAME' ? (framed(src ?? '')?.src ?? '') : (src ?? '');
        },
      },
      frame: { default: false, parseHTML: (element) => element.tagName === 'IFRAME' },
      title: { default: null, parseHTML: (element) => element.getAttribute('title') },
      width: { default: null, parseHTML: readWidth },
      placement: { default: 'left', parseHTML: readPlace },
    }),
    parseHTML: () => [
      // A frame is only kept when it shows a video of one of the sites: any other is dropped.
      {
        tag: 'iframe[src]',
        getAttrs: (element) => !!framed(element.getAttribute('src') ?? '') && null,
      },
      {
        tag: 'video',
        getAttrs: (element) => {
          const src =
            element.getAttribute('src') ?? element.querySelector('source')?.getAttribute('src');
          return !!src && accepts(src) && null;
        },
      },
    ],
    renderHTML: ({ node }) => videoHtml(node.attrs as VideoAttributes),
    addNodeView: () => view,
  });

  const insert = (editor: Editor, attributes: Partial<VideoAttributes>): void => {
    const node = editor.schema.nodes[NAME]!.create(attributes);
    editor.view.dispatch(editor.state.tr.replaceSelectionWith(node).scrollIntoView());
    editor.view.focus();
  };

  const store = async (editor: Editor, file: File): Promise<string | null> => {
    if (!types.includes(file.type)) {
      const kinds = types.map((type) => type.replace(/^video\//, '').toUpperCase()).join(', ');
      return `${ednaSay(editor, 'video.type')} ${kinds}.`;
    }
    if (file.size > maxBytes) {
      return `${ednaSay(editor, 'video.size')} ${Math.round(maxBytes / 1024 / 1024)}.`;
    }
    try {
      const src = await options.upload!(file);
      if (!editor.isDestroyed) insert(editor, { src, frame: false });
      return null;
    } catch (error) {
      return (error instanceof Error && error.message) || ednaSay(editor, 'video.failed');
    }
  };

  const beside = (editor: Editor): Element | null => {
    const video = selected(editor);
    return video && elementAt(editor, video.pos);
  };
  const place = (placement: Place, id: string, label: string, icon: EdnaButtonTool['icon']) =>
    ({
      kind: 'button',
      id,
      label,
      group: 'videoPlace',
      icon,
      beside,
      enabled: (editor) => !!selected(editor)?.width,
      run: (editor) => change(editor, { placement }),
      active: (editor) => !!selected(editor)?.width && selected(editor)?.placement === placement,
    }) satisfies EdnaButtonTool;

  return {
    name: 'videos',
    labels: {
      'video.empty': 'Choose a file or type an address.',
      'video.none': 'Type the address of the video.',
      'video.refused': 'This is not the address of a video that can be shown here.',
      'video.type': 'This kind of file cannot be used. Use one of these:',
      'video.size': 'This video is too large. The limit, in MB:',
      'video.failed': 'The video could not be stored.',
      videoPlay: 'Play it here',
      videoFile: 'Video',
    },
    extensions: [Video],
    tools: [
      {
        kind: 'form',
        id: 'video',
        label: 'Video',
        group: 'insert',
        icon: EDNA_ICONS.video,
        ...(options.upload
          ? { file: { label: 'Choose a file', accept: types.join(','), pick: store } }
          : {}),
        fields: [
          {
            name: 'src',
            label: options.upload ? 'Or its address' : 'Its address',
            type: 'url',
            placeholder: 'https://www.youtube.com/watch?v=…',
          },
        ],
        values: () => ({}),
        submit: (editor, values) => {
          const typed = completeAddress(values['src'] ?? '');
          if (!typed) return ednaSay(editor, options.upload ? 'video.empty' : 'video.none');
          const site = framed(typed);
          if (site) insert(editor, { src: site.src, frame: true });
          else if (FILES.test(typed) && accepts(typed)) {
            insert(editor, { src: typed, frame: false });
          } else return ednaSay(editor, 'video.refused');
          return null;
        },
      },
      {
        kind: 'select',
        id: 'videoWidth',
        label: 'Width',
        group: 'videoSize',
        beside,
        options: options.widths ?? WIDTHS,
        value: (editor) => selected(editor)?.width ?? '',
        pick: (editor, width) => change(editor, { width: width || null }),
      },
      place('left', 'videoLeft', 'At the left', EDNA_ICONS.placeLeft),
      place('center', 'videoCenter', 'In the centre', EDNA_ICONS.placeCenter),
      place('right', 'videoRight', 'At the right', EDNA_ICONS.placeRight),
      {
        kind: 'form',
        id: 'videoTitle',
        label: 'Say what the video is',
        group: 'videoMore',
        text: 'ALT',
        beside,
        fields: [{ name: 'title', label: 'For people who cannot see it' }],
        active: (editor) => !!selected(editor)?.title,
        values: (editor) => ({ title: selected(editor)?.title ?? '' }),
        submit: (editor, values) => {
          change(editor, { title: (values['title'] ?? '').trim() || null });
          return null;
        },
      },
    ],
  };
}
