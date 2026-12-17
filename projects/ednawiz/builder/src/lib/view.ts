import { signal } from '@angular/core';
import type { Box } from './stage';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The frame the page is drawn in, and where its pixels are on the screen: a page that is wider than the
 * room there is gets drawn smaller.
 */
export class View {
  /** Goes up when the page scrolls or changes size, or when the frame does. */
  readonly moved = signal(0);

  constructor(
    readonly frame: HTMLIFrameElement,
    /** What the frames and handles are drawn in, over the page. */
    readonly over: HTMLElement,
  ) {}

  get window(): Window {
    return this.frame.contentWindow!;
  }

  get document(): Document {
    return this.frame.contentDocument!;
  }

  scale(): number {
    return this.frame.getBoundingClientRect().width / (this.frame.offsetWidth || 1) || 1;
  }

  /** From the screen to the page. */
  toPage(x: number, y: number): Point {
    const { left, top } = this.frame.getBoundingClientRect();
    const scale = this.scale();
    return { x: (x - left) / scale, y: (y - top) / scale };
  }

  /** From the page to the screen. */
  toScreen({ left, top, width, height }: Box): Box {
    const frame = this.frame.getBoundingClientRect();
    const scale = this.scale();
    return {
      left: frame.left + left * scale,
      top: frame.top + top * scale,
      width: width * scale,
      height: height * scale,
    };
  }

  /** From the page to what is drawn over it. */
  toOver(box: Box): Box {
    const { left, top, width, height } = this.toScreen(box);
    const over = this.over.getBoundingClientRect();
    return { left: left - over.left, top: top - over.top, width, height };
  }

  isOver(x: number, y: number): boolean {
    const { left, top, right, bottom } = this.over.getBoundingClientRect();
    return x >= left && x <= right && y >= top && y <= bottom;
  }
}
