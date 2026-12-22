import { FLOWER } from './flower';

/*
 * An entry as a site keeps it: plain HTML that something else wrote, shown inside the site's own styles.
 * The builder is given those styles (`siteCss`, `siteClass`), and the entry stores none of them.
 *
 * The stylesheet says nothing about a phone for the two columns (`.pair`), so the builder stacks them
 * there. It does say something for the four months (two by two), and that is left as it is.
 */

/** What the site puts an entry in. */
export const SITE_CLASS = 'entry';

/** The part of the site's stylesheet that is about entries. */
export const SITE_CSS = `
.entry { color: #26332b; font-family: Georgia, 'Times New Roman', serif; font-size: 18px; line-height: 1.7; }
.entry h1 { margin: 0 0 0.4em; color: #23402b; font-size: 2.2em; line-height: 1.15; }
.entry h2 { margin: 1.4em 0 0.4em; color: #2f6b45; font-size: 1.45em; }
.entry h3 { margin: 0 0 0.3em; color: #2f6b45; font-family: system-ui, sans-serif; font-size: 1em; }
.entry a { color: #8a3d1c; }
.entry .lead { color: #4b5d52; font-size: 1.2em; font-style: italic; }
.entry figure { margin: 0; }
.entry figcaption { color: #6b7a70; font-family: system-ui, sans-serif; font-size: 0.8em; text-align: center; }
.entry img { border-radius: 14px; }
.entry blockquote { margin: 0; padding-left: 18px; border-left: 4px solid #cfe0c3; color: #4b5d52; }
.entry .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
.entry .months { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.entry .months p { margin: 0; padding: 10px; border-radius: 10px; background: #f3f7ee; font-size: 0.85em; }
@media (max-width: 575px) { .entry .months { grid-template-columns: 1fr 1fr; } }
.entry table { width: 100%; border-collapse: collapse; }
`;

const cell = 'padding: 8px 12px; border-bottom: 1px solid #d5e0cd; vertical-align: top';

export const ENTRY = `
<h1>Tulips, from bulb to flower</h1>
<p class="lead">What we learned in the long border, one spring after another.</p>
<p>A tulip asks for little: a cold winter, a dry summer and a place in the sun. Plant the bulbs in
<strong>October</strong>, three times as deep as they are tall, and leave them alone.</p>
<p>By March the first leaves are up. By April the border is red, and by the middle of May it is over.</p>
<figure>
  <picture>
    <source srcset="tulips.svg" type="image/svg+xml">
    <img src="${FLOWER}" alt="Five tulips in a field" style="display: block; width: 100%; height: auto">
  </picture>
  <figcaption>The long border in April</figcaption>
</figure>
<h2>When to plant</h2>
<p>Early is not better. A bulb that goes into warm ground starts to grow, and the first frost finds it.</p>
<ul><li>October for the early kinds</li><li>November for the late ones</li></ul>
<p>After the flowers, let the leaves go yellow before you cut them: the bulb is filling up for next year.</p>
<table>
  <tbody>
    <tr><th style="${cell}">Kind</th><th style="${cell}">In flower</th><th style="${cell}">What it looks like</th></tr>
    <tr><td style="${cell}">Early single</td><td style="${cell}">April</td><td style="${cell}"><img src="${FLOWER}" alt="An early single tulip" width="120"></td></tr>
    <tr><td style="${cell}">Parrot</td><td style="${cell}">May</td><td style="${cell}">Fringed, and never the same twice</td></tr>
  </tbody>
</table>
<div class="pair">
  <div><h3>In pots</h3><p>Closer together than in the ground, and under cover when it rains for a week.</p></div>
  <div><h3>In grass</h3><p>Only the kinds that come back by themselves. Do not mow until June.</p></div>
</div>
<div class="months">
  <div><p><strong>October</strong> Plant.</p></div>
  <div><p><strong>March</strong> Leaves.</p></div>
  <div><p><strong>April</strong> Flowers.</p></div>
  <div><p><strong>June</strong> Lift and dry.</p></div>
</div>
<blockquote><p>Plant twice as many as you think you need.</p></blockquote>
<p>More about the garden on <a href="https://example.com/garden">its own page</a>.</p>
`;
