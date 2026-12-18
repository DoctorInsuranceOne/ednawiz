/**
 * Gives jsdom what it lacks and the editors use: it draws nothing, so it has no boxes to answer with, and it
 * has neither the browser's popover nor its `<dialog>`. Call it once, in the file that sets your tests up.
 * In a real browser it changes nothing that is there already.
 */
export function ednaJsdom(): void {
  if (typeof document === 'undefined') return;
  const box = { x: 0, y: 0, left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
  const range = Range.prototype as Partial<Range>;
  range.getClientRects ??= () => [] as unknown as DOMRectList;
  range.getBoundingClientRect ??= () => box as DOMRect;
  (document as Partial<Document>).elementFromPoint ??= () => null;
  (Element.prototype as Partial<Element>).scrollIntoView ??= () => undefined;

  if (typeof HTMLIFrameElement !== 'undefined' && !framesFixed.has(HTMLIFrameElement.prototype)) {
    framesFixed.add(HTMLIFrameElement.prototype);
    // jsdom tells a frame that it has loaded each time something is put in it, where a browser does so
    // once. The builder's engine draws its page when it is told, so it would never end.
    if (/jsdom/i.test(globalThis.navigator?.userAgent ?? '')) {
      Object.defineProperty(HTMLIFrameElement.prototype, 'onload', {
        configurable: true,
        set(this: HTMLIFrameElement, told: EventListener) {
          this.addEventListener('load', told, { once: true });
        },
      });
    }
  }

  // The browser's popover, as far as the panels of the toolbar need it.
  const panels = HTMLElement.prototype as Partial<HTMLElement>;
  if (!panels.showPopover) {
    const shown = new WeakSet<Element>();
    const toggle = (panel: HTMLElement, newState: 'open' | 'closed'): void => {
      const oldState = newState === 'open' ? 'closed' : 'open';
      const tell = (name: string) =>
        panel.dispatchEvent(Object.assign(new Event(name), { newState, oldState }));
      tell('beforetoggle');
      if (newState === 'open') shown.add(panel);
      else shown.delete(panel);
      tell('toggle');
    };
    panels.showPopover = function (this: HTMLElement) {
      if (!shown.has(this)) toggle(this, 'open');
    };
    panels.hidePopover = function (this: HTMLElement) {
      if (shown.has(this)) toggle(this, 'closed');
    };
    document.addEventListener('click', (event) => {
      const button = (event.target as Element).closest?.('[popovertarget]');
      const panel = button && document.getElementById(button.getAttribute('popovertarget') ?? '');
      if (panel) toggle(panel, shown.has(panel) ? 'closed' : 'open');
    });
  }

  // The browser's window over everything else, as far as the list of pictures needs it.
  if (typeof HTMLDialogElement !== 'undefined') {
    const dialog = HTMLDialogElement.prototype as Partial<HTMLDialogElement>;
    dialog.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    dialog.close ??= function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
}

const framesFixed = new WeakSet<object>();
