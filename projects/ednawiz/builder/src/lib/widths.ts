import { EDNA_ICONS, type EdnaIconShapes } from 'ednawiz';

/** One of the widths the page is arranged for. */
export interface EdnaWidth {
  readonly id: string;
  /** In English. Its label key is 'page.width.' and the id. */
  readonly label: string;
  readonly icon: EdnaIconShapes;
  /** How wide the page is shown, in pixels. The first width grows with the room there is. */
  readonly size: number;
  /** What is changed at this width holds for screens up to this many pixels. The first width has none. */
  readonly upTo?: number;
  /** Columns stand one under the other, and things placed freely go back in line, until arranged here. */
  readonly stacks?: boolean;
}

/** From the widest to the narrowest. What is set at one width also holds for the narrower ones. */
export const WIDTHS: readonly EdnaWidth[] = [
  { id: 'desktop', label: 'Desktop', icon: EDNA_ICONS.desktop, size: 1200 },
  { id: 'tablet', label: 'Tablet', icon: EDNA_ICONS.tablet, size: 768, upTo: 991 },
  { id: 'phone', label: 'Phone', icon: EDNA_ICONS.phone, size: 375, upTo: 575, stacks: true },
];

export function mediaOf(width: EdnaWidth): string {
  return width.upTo ? `(max-width: ${width.upTo}px)` : '';
}
