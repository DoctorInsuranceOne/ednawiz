import { type Style, parseStyle, writeStyle } from './css';
import { FILES, readPicture } from './files';
import type { Part, Stage } from './stage';

/*
 * A picture that opens an address is one thing while the page is built: an `img` with an `href`. In the
 * HTML that is given back it is an `a` with the looks of the picture, and the picture fills it. So only the
 * picture itself can be pressed, and not the empty room beside it.
 */

/** The picture fills its link, whatever the size, the shape and the corners of the link are. */
const FILLS: Style = {
  display: 'block',
  width: '100%',
  height: '100%',
  'object-fit': 'inherit',
  'border-radius': 'inherit',
};
/** What a link needs to take the place of a picture. It changes nothing on the picture itself. */
const AS_A_PICTURE: Style = { display: 'inline-block', overflow: 'hidden' };
/** These say what the picture is. The others go with the link. */
const OF_THE_PICTURE = new Set([
  'src',
  'alt',
  'srcset',
  'sizes',
  'width',
  'height',
  'loading',
  'decoding',
  FILES,
]);

/** Puts a link on a picture, or takes it away when there is no address. */
export function linkPicture(stage: Stage, picture: Part, href: string): void {
  const attributes = picture.getAttributes();
  if (!href) {
    picture.removeAttributes(['href', 'target', 'rel']);
    stage.setStyle(picture, { overflow: null }, 0);
    return;
  }
  picture.addAttributes({ href });
  const style = stage.style(picture, 0);
  stage.setStyle(
    picture,
    { ...AS_A_PICTURE, ...sizesOf(attributes), ...only(style, ['display', 'width', 'height']) },
    0,
  );
}

/** A size written on the picture itself, such as `width="300"`, which its link would not have. */
function sizesOf(attributes: Readonly<Record<string, unknown>>): Style {
  const sizes: Record<string, string> = {};
  for (const name of ['width', 'height']) {
    if (/^[1-9]\d*$/.test(String(attributes[name]))) sizes[name] = `${attributes[name]}px`;
  }
  return sizes;
}

function only(style: Style, names: readonly string[]): Style {
  return Object.fromEntries(names.flatMap((name) => (style[name] ? [[name, style[name]]] : [])));
}

/** Writes the link of a picture as HTML has it: around the picture. */
export function pictureLink(picture: HTMLElement): void {
  const link = picture.ownerDocument.createElement('a');
  for (const { name, value } of Array.from(picture.attributes)) {
    if (OF_THE_PICTURE.has(name)) continue;
    link.setAttribute(name, value);
    picture.removeAttribute(name);
  }
  picture.setAttribute('style', writeStyle(FILLS));
  picture.replaceWith(link);
  link.append(picture);
}

/** What there is to know about a picture with a link, when it is only that. */
export interface LinkedPicture {
  readonly attributes: Readonly<Record<string, string>>;
  readonly classes: readonly string[];
  readonly style: Style;
}

/**
 * Reads a link around a picture. Ours is known by how the picture fills it. One made elsewhere is taken
 * when all of its looks are written on the picture (`plain`); otherwise it stays a link with a picture in it.
 */
export function readPictureLink(link: HTMLElement, plain: boolean): LinkedPicture | null {
  const nodes = Array.from(link.childNodes).filter(
    (node) =>
      node.nodeType !== Node.COMMENT_NODE &&
      (node.textContent?.trim() || node.nodeName !== '#text'),
  );
  const [only] = nodes as HTMLElement[];
  if (link.tagName !== 'A' || nodes.length !== 1) return null;
  // The picture may be kept in several files: then the link is around its `<picture>`.
  const several = readPicture(only!);
  const picture = several ? several.image : only;
  if (picture!.tagName !== 'IMG') return null;
  const named = (element: HTMLElement, but: string[]) =>
    Object.fromEntries(
      Array.from(element.attributes, ({ name, value }) => [name, value] as const).filter(
        ([name]) => !but.includes(name),
      ),
    );
  const style = parseStyle(picture!.getAttribute('style') ?? '');
  const attributes = {
    ...named(picture!, ['style', 'class']),
    ...(several?.files ? { [FILES]: several.files } : {}),
    ...named(link, ['style', 'class']),
  };
  if (Object.entries(FILLS).every(([name, value]) => style[name] === value)) {
    return {
      attributes,
      classes: Array.from(link.classList),
      style: parseStyle(link.getAttribute('style') ?? ''),
    };
  }
  const bare = !link.id && !link.className && !link.getAttribute('style');
  if (!plain || !bare) return null;
  return {
    attributes,
    classes: Array.from(picture!.classList),
    style: { ...AS_A_PICTURE, ...sizesOf(attributes), ...style },
  };
}
