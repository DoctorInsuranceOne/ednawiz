// A web component of the demo's own: an app that has one loads its script where its pages are shown.
class GardenCountdown extends HTMLElement {
  static observedAttributes = ['day', 'words'];

  connectedCallback() {
    this.draw();
  }

  attributeChangedCallback() {
    this.draw();
  }

  draw() {
    const day = new Date(`${this.getAttribute('day') ?? ''}T00:00:00`);
    const left = Math.ceil((day.getTime() - Date.now()) / 86_400_000);
    const number = document.createElement('b');
    number.textContent = Number.isFinite(left) ? String(Math.max(0, left)) : '?';
    this.replaceChildren(number, this.getAttribute('words') ?? '');
  }
}

if (!customElements.get('garden-countdown'))
  customElements.define('garden-countdown', GardenCountdown);
