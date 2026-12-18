/**
 * The same picture as another file, for the browsers that can show it: a newer format that is lighter, or
 * a size that fits the screen. It is written as a `<source>` of a `<picture>`.
 */
export interface EdnaPictureSource {
  /** As in the `srcset` attribute: one address, or several, each with its width. */
  readonly srcset: string;
  /** The kind of file, such as 'image/avif'. */
  readonly type?: string;
  /** When it is the one to show, as in the `media` attribute. */
  readonly media?: string;
  /** How wide it is shown, as in the `sizes` attribute. */
  readonly sizes?: string;
}

/** A picture the app keeps. */
export interface EdnaPicture {
  readonly src: string;
  /** Other files of the same picture. A browser shows the first one it can, and `src` when it can none. */
  readonly sources?: readonly EdnaPictureSource[];
  /** Shown under it, and what it is found by. */
  readonly name?: string;
  /** What it shows, for people who cannot see it. It goes with the picture when it is chosen. */
  readonly alt?: string;
  /** A small one of the same, to show in the list. Without it the picture itself is shown, smaller. */
  readonly thumbnail?: string;
}

/** What the person is looking for in the app's pictures. */
export interface EdnaPictureQuery {
  /** What was typed to find one. Empty for all of them. */
  readonly search: string;
  /** What the answer before this one gave as `next`, to go on from there. */
  readonly next?: string;
}

export interface EdnaPicturePage {
  readonly pictures: readonly EdnaPicture[];
  /** There are more: this is given back to get them. */
  readonly next?: string;
}

/** How pictures are taken from the person's computer, and from the app's own. */
export interface EdnaPictureOptions {
  /** The largest file accepted, in bytes. By default 2 MB. */
  readonly maxBytes?: number;
  /** The kinds of file accepted. By default PNG, JPEG, GIF, WebP and AVIF. */
  readonly types?: readonly string[];
  /**
   * Stores a picture somewhere and answers with its address. Without it, the picture itself is written
   * inside the HTML (a `data:` address), which makes the HTML as heavy as the picture. Reject to refuse
   * the file: the error's message is shown. An app that keeps the picture in several formats answers with
   * all of them: `{ src, sources }`.
   */
  readonly upload?: (file: File) => Promise<string | EdnaPicture>;
  /** Says whether an address may be used for a picture. By default: http, https, data and relative ones. */
  readonly accepts?: (src: string) => boolean;
  /**
   * The pictures the app keeps, to choose from: EdnaWiz keeps none. It is asked again as the person types
   * to find one, and for more when they reach the end. Reject to say why they cannot be shown.
   */
  readonly library?: (query: EdnaPictureQuery) => Promise<EdnaPicturePage>;
}

const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif'];

/** The sentences about a picture that cannot be used, by label key, in English. */
export const PICTURE_LABELS = {
  'image.type': 'This kind of file cannot be used. Use one of these:',
  'image.size': 'This picture is too large. The limit, in KB:',
  'image.failed': 'The picture could not be read.',
  'image.refused': 'This address cannot be used here.',
  pictures: 'Your pictures',
  'pictures.open': 'From your pictures',
  'pictures.find': 'Find a picture',
  'pictures.add': 'Add one from this computer',
  'pictures.more': 'Show more',
  'pictures.loading': 'Looking for pictures…',
  'pictures.none': 'There are no pictures yet.',
  'pictures.nothing': 'No picture has that name.',
  'pictures.failed': 'The pictures could not be shown.',
  'pictures.close': 'Close',
} as const;

export function pictureTypes(options: EdnaPictureOptions): readonly string[] {
  return options.types ?? TYPES;
}

function readAsAddress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error ?? new Error());
    reader.readAsDataURL(file);
  });
}

/** The address of a chosen picture, or a sentence that says why it cannot be used. */
export async function takePicture(
  file: File,
  options: EdnaPictureOptions,
  say: (key: keyof typeof PICTURE_LABELS) => string,
): Promise<{
  readonly src?: string;
  readonly sources?: readonly EdnaPictureSource[];
  readonly alt?: string;
  readonly problem?: string;
}> {
  const types = pictureTypes(options);
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  if (!types.includes(file.type)) {
    const kinds = types.map((type) => type.replace(/^image\//, '').toUpperCase()).join(', ');
    return { problem: `${say('image.type')} ${kinds}.` };
  }
  if (file.size > maxBytes) {
    return { problem: `${say('image.size')} ${Math.round(maxBytes / 1024)}.` };
  }
  try {
    const stored = await (options.upload ?? readAsAddress)(file);
    return typeof stored === 'string'
      ? { src: stored }
      : { src: stored.src, sources: stored.sources, alt: stored.alt };
  } catch (error) {
    const reason = options.upload && error instanceof Error ? error.message : '';
    return { problem: reason || say('image.failed') };
  }
}
