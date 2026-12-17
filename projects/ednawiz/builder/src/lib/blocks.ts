import { EDNA_ICONS, type EdnaIconShapes } from 'ednawiz';
import { TABLE, TABLE_LOOKS } from './table';

/** Something to put on a page: a piece of HTML with a name. */
export interface EdnaBlock {
  readonly id: string;
  /** In English. Its label key is 'page.block.' and the id. */
  readonly label: string;
  /** Blocks with the same group stand together, under its name. Its label key is 'page.group.' and the group. */
  readonly group: string;
  readonly icon?: EdnaIconShapes;
  /**
   * The HTML, with its styles written on it. A `section` goes between the other sections of the page.
   * Things side by side are a `div` with `display: grid` and a `div` for each column.
   */
  readonly html: string;
  /** How wide it is when it is dropped at a free place, in pixels. */
  readonly width?: number;
}

const picture = (width: number, height: number): string =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#e2e8f0"/><g fill="none" stroke="#94a3b8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="translate(${width / 2 - 60} ${height / 2 - 45})"><rect width="120" height="90" rx="10"/><circle cx="36" cy="30" r="9"/><path d="m114 60-24-24-66 54"/></g></svg>`,
  )}`;

const stack = 'display:flex;flex-direction:column;gap:16px';
const inside = `position:relative;z-index:0;max-width:960px;margin:0 auto;${stack}`;
const section = (html: string, style = '') =>
  `<section style="padding:48px 24px;${style}"><div style="${inside}">${html}</div></section>`;
const columns = (...each: string[]) =>
  `<div style="display:grid;grid-template-columns:${each.map(() => 'minmax(0, 1fr)').join(' ')};gap:24px">${each.join('')}</div>`;
const column = (html = '', style = '') => `<div style="${stack};${style}">${html}</div>`;
const button = (text: string, style = '') =>
  `<a href="#" style="display:inline-block;margin-right:auto;padding:12px 22px;border-radius:8px;background-color:#1d4ed8;color:#ffffff;font-weight:600;text-decoration:none;${style}">${text}</a>`;
const heading = (text: string, size = 'clamp(26px, 4vw, 34px)') =>
  `<h2 style="margin:0;font-size:${size};line-height:1.2">${text}</h2>`;
const card = (title: string) =>
  column(
    `<div style="${stack};padding:20px;border:1px solid #e2e8f0;border-radius:12px;background-color:#ffffff"><h3 style="margin:0;font-size:20px">${title}</h3><div><p>Say what it is in a sentence or two.</p></div></div>`,
  );

const row = (cell: 'th' | 'td', ...each: string[]) =>
  `<tr>${each.map((words) => `<${cell}>${words}</${cell}>`).join('')}</tr>`;
const table = (...rows: string[]) =>
  `<div style="${Object.entries(TABLE_LOOKS)
    .map(([name, value]) => `${name}:${value}`)
    .join(';')}"><table class="${TABLE}"><tbody>${rows.join('')}</tbody></table></div>`;

/** The blocks a page starts with. */
export const BLOCKS: readonly EdnaBlock[] = [
  {
    id: 'section',
    label: 'Section',
    group: 'layout',
    icon: EDNA_ICONS.section,
    html: section(''),
  },
  {
    id: 'columns2',
    label: 'Two columns',
    group: 'layout',
    icon: EDNA_ICONS.columns2,
    html: columns(column(), column()),
    width: 600,
  },
  {
    id: 'columns3',
    label: 'Three columns',
    group: 'layout',
    icon: EDNA_ICONS.columns3,
    html: columns(column(), column(), column()),
    width: 600,
  },
  {
    id: 'box',
    label: 'Box',
    group: 'layout',
    icon: EDNA_ICONS.box,
    html: `<div style="${stack};padding:20px;border-radius:12px;background-color:#f1f5f9"></div>`,
    width: 260,
  },
  {
    id: 'heading',
    label: 'Heading',
    group: 'basic',
    icon: EDNA_ICONS.heading,
    html: heading('A heading'),
    width: 360,
  },
  {
    id: 'text',
    label: 'Text',
    group: 'basic',
    icon: EDNA_ICONS.text,
    html: '<div><p>Press twice to write here.</p></div>',
    width: 320,
  },
  {
    id: 'button',
    label: 'Button',
    group: 'basic',
    icon: EDNA_ICONS.button,
    html: button('Press here'),
    width: 140,
  },
  {
    id: 'picture',
    label: 'Picture',
    group: 'basic',
    icon: EDNA_ICONS.image,
    html: `<img alt="" src="${picture(960, 540)}" style="display:block;width:100%;height:auto">`,
    width: 320,
  },
  {
    id: 'table',
    label: 'Table',
    group: 'basic',
    icon: EDNA_ICONS.table,
    html: table(
      row('th', 'First', 'Second', 'Third'),
      row('td', '', '', ''),
      row('td', '', '', ''),
    ),
    width: 480,
  },
  {
    id: 'rule',
    label: 'Line',
    group: 'basic',
    icon: EDNA_ICONS.rule,
    html: '<hr style="width:100%;margin:0;border:0;border-top:1px solid #cbd5e1">',
    width: 320,
  },
  {
    id: 'space',
    label: 'Space',
    group: 'basic',
    icon: EDNA_ICONS.space,
    html: '<div style="height:40px"></div>',
    width: 200,
  },
  {
    id: 'opening',
    label: 'Words beside a picture',
    group: 'ready',
    html: section(
      `<div style="display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);gap:40px;align-items:center">${column(
        `<h1 style="margin:0;font-size:clamp(32px, 5vw, 48px);line-height:1.1">Say what this page is about</h1><div style="font-size:18px"><p>One or two sentences that make somebody want to read on.</p></div>${button('Press here')}`,
      )}${column(
        `<img alt="" src="${picture(960, 720)}" style="display:block;width:100%;height:auto;border-radius:16px">`,
      )}</div>`,
    ),
  },
  {
    id: 'cards',
    label: 'Three cards',
    group: 'ready',
    html: section(
      heading('Three things to say') + columns(card('First'), card('Second'), card('Third')),
      'background-color:#f8fafc',
    ),
  },
  {
    id: 'closing',
    label: 'A band with a button',
    group: 'ready',
    html: section(
      `<h2 style="margin:0;font-size:clamp(26px, 4vw, 34px);line-height:1.2;text-align:center">What should they do now?</h2>${button('Press here', 'margin:0 auto;background-color:#ffffff;color:#0f172a')}`,
      'background-color:#0f172a;color:#ffffff',
    ),
  },
];
