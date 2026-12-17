// What jsdom lacks and the editors use. It draws nothing, so it has no boxes to answer with.
const box = { x: 0, y: 0, left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => box as DOMRect;
document.elementFromPoint = () => null;

// jsdom tells a frame that it has loaded each time something is put in it, where a browser does so once.
// The builder's engine draws its page when it is told, so it would never end.
Object.defineProperty(HTMLIFrameElement.prototype, 'onload', {
  configurable: true,
  set(this: HTMLIFrameElement, told: EventListener) {
    this.addEventListener('load', told, { once: true });
  },
});
Element.prototype.scrollIntoView = () => undefined;

// The browser's popover, as far as the panels of the toolbar need it.
const shown = new WeakSet<Element>();
function toggle(panel: HTMLElement, newState: 'open' | 'closed'): void {
  const oldState = newState === 'open' ? 'closed' : 'open';
  const tell = (name: string) =>
    panel.dispatchEvent(Object.assign(new Event(name), { newState, oldState }));
  tell('beforetoggle');
  if (newState === 'open') shown.add(panel);
  else shown.delete(panel);
  tell('toggle');
}
HTMLElement.prototype.showPopover = function () {
  if (!shown.has(this)) toggle(this, 'open');
};
HTMLElement.prototype.hidePopover = function () {
  if (shown.has(this)) toggle(this, 'closed');
};
document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest?.('[popovertarget]');
  const panel = button && document.getElementById(button.getAttribute('popovertarget') ?? '');
  if (panel) toggle(panel, shown.has(panel) ? 'closed' : 'open');
});

// The browser's window over everything else, as far as the list of pictures needs it.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  if (!this.hasAttribute('open')) return;
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};

export {};
