import type { EdnaPicture, EdnaPictureOptions } from 'ednawiz';
import { type EdnaElement, ednaHtml } from 'ednawiz/builder';

/*
 * What this demo gives the editors as an app would: elements of its own, and its own pictures. Nothing here
 * is part of the library.
 */

/** A drawing of some flowers, so that the demo asks nothing of anybody. */
function drawing(sky: string, hill: string, petals: readonly string[], sun = '#f7c948'): string {
  const flowers = petals
    .map((petal, at) => {
      const x = 240 + (at - (petals.length - 1) / 2) * (360 / Math.max(petals.length, 3));
      return `<g transform="translate(${x} ${at % 2 ? 190 : 172})"><path d="M0 20v95" stroke="#2f6b45" stroke-width="6" stroke-linecap="round"/><path d="M0 80q-26-6-30-34 26 2 30 34zM0 92q24-6 28-30-24 2-28 30z" fill="#2f6b45"/><path d="M-26-22q8 8 13 10Q-8-30 0-34q8 4 13 22 5-2 13-10 6 46-26 48-32-2-26-48z" fill="${petal}"/></g>`;
    })
    .join('');
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="${sky}"/><circle cx="390" cy="70" r="30" fill="${sun}"/><path d="M0 230q120-60 240-20t240-10v120H0z" fill="${hill}"/><path d="M0 265q140-40 260-10t220-15v80H0z" fill="#4f8a5b"/>${flowers}</svg>`,
  )}`;
}

const DAY = '#bfe3f2';
const KEPT: EdnaPicture[] = [
  ['Tulips, red', DAY, '#7fb069', ['#e4572e', '#e4572e', '#e4572e']],
  ['Tulips, mixed', DAY, '#7fb069', ['#e4572e', '#c2336b', '#f29e4c', '#8e5bb5', '#e4572e']],
  ['Tulips, purple', '#d9e8f5', '#8fbf7a', ['#8e5bb5', '#6d3fa0', '#8e5bb5', '#b08ad0']],
  ['Tulips, yellow', DAY, '#7fb069', ['#f2c14e', '#f29e4c', '#f2c14e']],
  ['One tulip', '#f6efd9', '#9ccc8a', ['#c2336b']],
  ['Evening border', '#f7c9a3', '#6c9a5d', ['#e4572e', '#f29e4c', '#e4572e', '#f29e4c']],
  ['Night garden', '#2b3a67', '#3f6b4f', ['#f1f5f9', '#cbd5e1', '#f1f5f9']],
  ['Morning mist', '#e8eef2', '#a9c7a0', ['#f4b6c2', '#f4b6c2', '#f7d6dd']],
  ['Pink row', DAY, '#7fb069', ['#f4b6c2', '#e98aa3', '#f4b6c2', '#e98aa3', '#f4b6c2']],
  ['White row', '#cfe8dc', '#7fb069', ['#ffffff', '#f1f5f9', '#ffffff', '#f1f5f9']],
].map(([name, sky, hill, petals], at) => {
  const src = drawing(
    sky as string,
    hill as string,
    petals as string[],
    sky === '#2b3a67' ? '#f1f5f9' : undefined,
  );
  return {
    name: name as string,
    alt: `A drawing: ${(name as string).toLowerCase()}`,
    src,
    // The first one is kept in two files, as an app that makes lighter formats would keep it.
    ...(at === 0 ? { sources: [{ srcset: 'tulips.svg', type: 'image/svg+xml' }] } : {}),
  };
});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const AT_A_TIME = 6;

/** The pictures of this demo, kept in the page's memory: found by name, six at a time. */
export const PICTURES: EdnaPictureOptions = {
  library: async ({ search, next }) => {
    await wait(250); // as an app that asks its server
    const found = KEPT.filter(({ name = '' }) => name.toLowerCase().includes(search.toLowerCase()));
    const from = Number(next ?? 0);
    const more = from + AT_A_TIME < found.length;
    return {
      pictures: found.slice(from, from + AT_A_TIME),
      ...(more ? { next: String(from + AT_A_TIME) } : {}),
    };
  },
  upload: (file) =>
    new Promise((done, failed) => {
      const reader = new FileReader();
      reader.onerror = () => failed(new Error('This file could not be read.'));
      reader.onload = () => {
        const src = String(reader.result);
        KEPT.unshift({ src, name: file.name.replace(/\.\w+$/, '') });
        done(src);
      };
      reader.readAsDataURL(file);
    }),
};

/** A ticket: every word, its colour and where its button goes are settings. */
const ticket: EdnaElement = {
  id: 'ticket',
  label: 'Ticket',
  group: 'garden',
  width: 280,
  settings: [
    { name: 'title', label: 'What it is for', value: 'One visit' },
    { name: 'when', label: 'When', value: 'Any day in April' },
    { name: 'price', label: 'Price', value: '£6' },
    { name: 'colour', label: 'Colour', control: 'color', value: '#2f6b45' },
    { name: 'button', label: 'Words on the button', value: 'Buy it' },
    { name: 'address', label: 'The button opens', control: 'address', value: '#tickets' },
    {
      name: 'edge',
      label: 'Edge',
      control: 'choice',
      value: 'dashed',
      options: [
        { value: 'dashed', label: 'To cut out' },
        { value: 'solid', label: 'Plain' },
      ],
    },
  ],
  render: (set) => ednaHtml`
    <div class="garden-ticket" style="--garden: ${set['colour'] || '#2f6b45'}; border-style: ${set['edge'] === 'solid' ? 'solid' : 'dashed'}">
      <h3>${set['title']}</h3>
      <p>${set['when']}</p>
      <strong>${set['price']}</strong>
      ${set['button'] && ednaHtml`<a href="${set['address'] || '#'}">${set['button']}</a>`}
    </div>`,
  css: `
    .garden-ticket { display: flex; flex-direction: column; gap: 6px; padding: 20px; border: 2px dashed var(--garden); border-radius: 12px; background-color: #ffffff; }
    .garden-ticket h3 { margin: 0; font-size: 20px; }
    .garden-ticket p { margin: 0; }
    .garden-ticket strong { font-size: 26px; color: var(--garden); }
    .garden-ticket a { margin: 6px auto 0 0; padding: 9px 18px; border-radius: 999px; background-color: var(--garden); color: #ffffff; font-weight: 600; text-decoration: none; }
    .garden-ticket a:hover { filter: brightness(1.12); }
  `,
};

/** Somebody who works here: a picture from the garden's own, a name and a few lines. */
const gardener: EdnaElement = {
  id: 'gardener',
  label: 'Gardener',
  group: 'garden',
  width: 360,
  settings: [
    { name: 'picture', label: 'Picture', control: 'picture', value: KEPT[4]!.src },
    { name: 'name', label: 'Name', value: 'Ana Ruiz' },
    {
      name: 'about',
      label: 'About',
      control: 'lines',
      value: 'Head gardener.\nAsk her about the tulips.',
    },
    { name: 'round', label: 'A round picture', control: 'switch', value: 'yes' },
  ],
  render: (set) => ednaHtml`
    <div class="garden-person">
      ${set['picture'] && ednaHtml`<img src="${set['picture']}" alt="" style="border-radius: ${set['round'] ? '50%' : '12px'}">`}
      <div>
        <h3>${set['name']}</h3>
        ${(set['about'] ?? '').split('\n').map((line) => ednaHtml`<p>${line}</p>`)}
      </div>
    </div>`,
  css: `
    .garden-person { display: flex; align-items: center; gap: 16px; }
    .garden-person img { flex: none; width: 88px; height: 88px; object-fit: cover; }
    .garden-person h3 { margin: 0 0 4px; font-size: 20px; }
    .garden-person p { margin: 0; color: #475569; }
  `,
};

/**
 * Something that draws itself with a script of its own: the days until the garden opens. The script is in
 * this demo's `public` folder, as an app would keep its own.
 */
const countdown: EdnaElement = {
  id: 'countdown',
  label: 'Days until',
  group: 'garden',
  width: 260,
  settings: [
    { name: 'day', label: 'The day, as 2027-04-03', value: '2027-04-03' },
    { name: 'words', label: 'What it says after the number', value: 'days until we open' },
  ],
  render: (set) =>
    ednaHtml`<garden-countdown day="${set['day']}" words="${set['words']}"></garden-countdown>`,
  component: { tag: 'garden-countdown', script: 'garden-countdown.js' },
  css: 'garden-countdown{display:block;min-height:64px;padding:16px 20px;border-radius:12px;background-color:#23402b;color:#ffffff;font-size:18px}garden-countdown b{font-size:34px;margin-right:8px}',
};

export const ELEMENTS: readonly EdnaElement[] = [ticket, gardener, countdown];
