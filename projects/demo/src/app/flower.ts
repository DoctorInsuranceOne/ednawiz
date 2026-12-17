/** A drawing made for this page, so that the demo asks nothing of anybody. */
export const FLOWER = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe3f2"/><stop offset="1" stop-color="#f6efd9"/></linearGradient></defs><rect width="480" height="320" fill="url(#s)"/><circle cx="390" cy="70" r="30" fill="#f7c948"/><path d="M0 230q120-60 240-20t240-10v120H0z" fill="#7fb069"/><path d="M0 265q140-40 260-10t220-15v80H0z" fill="#4f8a5b"/>${[
    70, 150, 235, 320, 405,
  ]
    .map(
      (x, i) =>
        `<g transform="translate(${x} ${i % 2 ? 190 : 170})"><path d="M0 20v95" stroke="#2f6b45" stroke-width="6" stroke-linecap="round"/><path d="M0 80q-26-6-30-34 26 2 30 34zM0 92q24-6 28-30-24 2-28 30z" fill="#2f6b45"/><path d="M-26-22q8 8 13 10Q-8-30 0-34q8 4 13 22 5-2 13-10 6 46-26 48-32-2-26-48z" fill="${['#e4572e', '#c2336b', '#f29e4c', '#8e5bb5', '#e4572e'][i]}"/></g>`,
    )
    .join('')}</svg>`,
)}`;
