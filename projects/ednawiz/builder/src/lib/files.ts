import type { EdnaPictureSource } from 'ednawiz';
import { type Style, parseStyle, writeStyle } from './css';
import type { Part } from './stage';

/*
 * A picture may be kept as several files: lighter ones for the browsers that can show them, or other sizes
 * for other screens. While the page is built it is one thing all the same: an `img` that keeps the list of
 * its other files with it. In the HTML that is given back it is a `<picture>`, with a `<source>` for each.
 */

/** Where a picture keeps its other files while the page is built. */
export const FILES = 'data-edna-files';

/** What is kept there: the files, and what the `<picture>` it was read from had of its own. */
interface Kept {
  readonly files: readonly EdnaPictureSource[];
  readonly id?: string;
  readonly class?: string;
  readonly style?: string;
}

/** The `<picture>` takes no place of its own: what stands in line is the picture in it. */
const NO_BOX: Style = { display: 'contents' };
/** In a link the picture takes its shape from the link, and that has to go through the `<picture>`. */
const PASSED_ON = ['object-fit', 'border-radius'] as const;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** One file, with nothing in it but what a `<source>` may say. */
function fileOf(each: unknown): EdnaPictureSource[] {
  const { srcset, type, media, sizes } = (each ?? {}) as Record<string, unknown>;
  if (!text(srcset)) return [];
  return [
    {
      srcset: text(srcset),
      ...(/^image\/[\w.+-]+$/.test(text(type)) ? { type: text(type) } : {}),
      ...(text(media) ? { media: text(media) } : {}),
      ...(text(sizes) ? { sizes: text(sizes) } : {}),
    },
  ];
}

/** Reads what a picture keeps. It may come from a project somebody changed: nothing in it is trusted. */
function keptIn(value: unknown): Kept | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const said = JSON.parse(value) as Record<string, unknown>;
    return {
      files: (Array.isArray(said['files']) ? said['files'] : []).flatMap(fileOf),
      ...(text(said['id']) ? { id: text(said['id']) } : {}),
      ...(text(said['class']) ? { class: text(said['class']) } : {}),
      ...(text(said['style']) ? { style: text(said['style']) } : {}),
    };
  } catch {
    return null;
  }
}

function write(kept: Kept): string {
  const { files, ...own } = kept;
  return files.length || Object.keys(own).length ? JSON.stringify(kept) : '';
}

/** The other files of a picture on the page. */
export function filesOf(component: Part): readonly EdnaPictureSource[] {
  return keptIn(component.getAttributes()[FILES])?.files ?? [];
}

/** Gives a picture other files, or none: the ones it had were files of the picture before. */
export function setFiles(component: Part, files: readonly EdnaPictureSource[]): void {
  const before = keptIn(component.getAttributes()[FILES]);
  const next = write({ ...before, files: files.flatMap(fileOf) });
  if (next) component.addAttributes({ [FILES]: next });
  else component.removeAttributes(FILES);
}

/** A short name for each file, to tell a person which ones there are: 'AVIF', 'WEBP'. */
export function fileNames(files: readonly EdnaPictureSource[]): string[] {
  return files.map(({ type, srcset, media }) => {
    const ending = /\.([a-z0-9]{2,5})(?:[?#][^\s,]*)?(?:\s|,|$)/i.exec(srcset)?.[1];
    return (type?.replace(/^image\//, '') ?? ending ?? media ?? srcset).toUpperCase();
  });
}

/** True for the style we write on a `<picture>` ourselves. Any other is its own, and kept. */
function isOurs(style: Style): boolean {
  return (
    style['display'] === 'contents' &&
    Object.entries(style).every(
      ([name, value]) =>
        name === 'display' || (PASSED_ON.some((each) => each === name) && value === 'inherit'),
    )
  );
}

/** A `<picture>` that was read: the `img` in it, and what the `img` keeps of the rest. */
export interface PictureRead {
  readonly image: HTMLElement;
  /** For `FILES`. Empty when there is nothing to keep. */
  readonly files: string;
}

/**
 * Reads a `<picture>`. Null when it is not one picture in several files: then it is kept whole, as it is.
 */
export function readPicture(picture: Element): PictureRead | null {
  if (picture.tagName !== 'PICTURE') return null;
  const nodes = Array.from(picture.childNodes).filter(
    (node) =>
      node.nodeType === Node.ELEMENT_NODE ||
      (node.nodeType === Node.TEXT_NODE && !!node.textContent?.trim()),
  );
  const images = nodes.filter((node) => node.nodeName === 'IMG');
  if (images.length !== 1 || nodes.some((node) => !/^(IMG|SOURCE)$/.test(node.nodeName))) {
    return null;
  }
  const files = (nodes as Element[])
    .filter((node) => node.tagName === 'SOURCE')
    .flatMap((source) =>
      fileOf({
        srcset: source.getAttribute('srcset'),
        type: source.getAttribute('type'),
        media: source.getAttribute('media'),
        sizes: source.getAttribute('sizes'),
      }),
    );
  const style = picture.getAttribute('style') ?? '';
  return {
    image: images[0] as HTMLElement,
    files: write({
      files,
      ...(picture.id ? { id: picture.id } : {}),
      ...(picture.className ? { class: picture.className } : {}),
      ...(style.trim() && !isOurs(parseStyle(style)) ? { style } : {}),
    }),
  };
}

/** Writes the pictures that have other files as HTML has them: in a `<picture>`. */
export function writePictures(page: HTMLElement): void {
  for (const image of Array.from(page.querySelectorAll<HTMLElement>(`img[${FILES}]`))) {
    const kept = keptIn(image.getAttribute(FILES));
    image.removeAttribute(FILES);
    if (!kept) continue;
    const document = image.ownerDocument;
    const picture = document.createElement('picture');
    if (kept.id) picture.id = kept.id;
    if (kept.class) picture.className = kept.class;
    if (kept.style) picture.setAttribute('style', kept.style);
    else if (!kept.id && !kept.class) {
      const own = parseStyle(image.getAttribute('style') ?? '');
      const passed = PASSED_ON.filter((name) => own[name] === 'inherit');
      picture.setAttribute(
        'style',
        writeStyle({ ...NO_BOX, ...Object.fromEntries(passed.map((name) => [name, 'inherit'])) }),
      );
    }
    image.replaceWith(picture);
    for (const { srcset, type, media, sizes } of kept.files) {
      const source = document.createElement('source');
      source.setAttribute('srcset', srcset);
      if (type) source.setAttribute('type', type);
      if (media) source.setAttribute('media', media);
      if (sizes) source.setAttribute('sizes', sizes);
      picture.append(source);
    }
    picture.append(image);
  }
}
