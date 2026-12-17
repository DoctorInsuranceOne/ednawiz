/** How far the pointer goes before a press is a drag. */
const THRESHOLD = 4;
/** This near to an edge, what scrolls goes on by itself. */
const EDGE = 40;

/** What to do while the pointer is held down. Positions are the pointer's in its own window. */
export interface Follow {
  /** The press became a drag. */
  start?(): void;
  move(x: number, y: number, event: PointerEvent | null): void;
  /** The drag ended where it should. */
  drop(): void;
  /** The press ended without a drag. */
  press?(): void;
  /** Always called, last: after a drop, a press, or when Escape gave up. */
  end?(): void;
  /** What scrolls by itself near its top and bottom, and where those are. */
  scroller?(): { top: number; bottom: number; by(distance: number): void } | null;
  /** Escape is heard in these windows too, besides the one of the press. */
  readonly windows?: readonly Window[];
}

/**
 * Follows the pointer from a press until it is let go. The same with a mouse, a pen or a finger. Returns a
 * function that gives up, as Escape does.
 */
export function follow(press: PointerEvent, what: Follow): () => void {
  const window = press.view ?? (press.target as Element).ownerDocument.defaultView!;
  const windows = new Set<Window>([window, ...(what.windows ?? [])]);
  let last = { x: press.clientX, y: press.clientY };
  let dragging = false;
  let frame = 0;

  try {
    // The pointer stays with us when it passes over a frame, such as the page of the builder.
    (press.target as Element).setPointerCapture?.(press.pointerId);
  } catch {
    // It is already up, or the press was made by a program.
  }

  const scroll = () => {
    const area = what.scroller?.();
    if (area) {
      const over = last.y - (area.bottom - EDGE);
      const under = last.y - (area.top + EDGE);
      const distance = under < 0 ? under / 4 : over > 0 ? over / 4 : 0;
      if (distance) {
        area.by(distance);
        what.move(last.x, last.y, null);
      }
    }
    frame = window.requestAnimationFrame(scroll);
  };

  const stop = () => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', giveUp);
    for (const each of windows) each.removeEventListener('keydown', key, true);
    window.cancelAnimationFrame(frame);
  };
  const giveUp = () => {
    stop();
    what.end?.();
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== press.pointerId) return;
    last = { x: event.clientX, y: event.clientY };
    if (!dragging) {
      if (Math.hypot(last.x - press.clientX, last.y - press.clientY) < THRESHOLD) return;
      dragging = true;
      what.start?.();
      if (what.scroller) frame = window.requestAnimationFrame(scroll);
    }
    event.preventDefault();
    what.move(last.x, last.y, event);
  };
  const up = (event: PointerEvent) => {
    if (event.pointerId !== press.pointerId) return;
    stop();
    if (dragging) what.drop();
    else what.press?.();
    what.end?.();
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !dragging) return;
    event.preventDefault();
    event.stopPropagation();
    giveUp();
  };

  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', giveUp);
  for (const each of windows) each.addEventListener('keydown', key, true);
  return giveUp;
}
