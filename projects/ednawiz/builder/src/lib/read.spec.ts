import { buildPage, outline } from '../../../testing/build';
import type { Part } from './stage';

/** What is in the first section of a page, as short lines. */
function read(html: string) {
  const stage = buildPage(html);
  const inside = stage.insideOf(stage.inner(stage.page)[0]!);
  const things = stage.inner(inside);
  const html0 = (part: Part) => stage.html(part);
  return { stage, things, kinds: things.map((each) => stage.kind(each)), html: html0 };
}

describe('paragraphs that follow each other', () => {
  const POST =
    '<h2>Tulips</h2><p>They come up in <b>March</b>.</p><p style="text-align: center">And go in May.</p>' +
    '<figure id="fig"><img src="a.jpg" alt=""><figcaption>A field</figcaption></figure>' +
    '<p>After the picture.</p><ul><li>One</li><li>Two</li></ul><blockquote><p>Said somebody.</p></blockquote>' +
    '<p class="lead" id="lead">With a look of its own.</p><p>The last one.</p>';

  it('are one text, up to the next thing that is not words', () => {
    const { kinds, things, html } = read(POST);
    expect(kinds).toEqual(['text', 'box', 'text', 'line', 'line']);
    expect(html(things[0]!)).toBe(
      '<h2>Tulips</h2><p>They come up in <b>March</b>.</p><p style="text-align: center">And go in May.</p>',
    );
    expect(html(things[2]!)).toBe(
      '<p>After the picture.</p><ul><li>One</li><li>Two</li></ul><blockquote><p>Said somebody.</p></blockquote>',
    );
  });

  it('are given back as they were, in the box of their text', () => {
    const { stage } = read(POST);
    const { html } = stage.save();
    expect(html).toContain(
      '<h2>Tulips</h2><p>They come up in <b>March</b>.</p><p style="text-align: center">And go in May.</p></div><figure id="fig">',
    );
    expect(html).toContain('<p id="lead" class="lead">With a look of its own.</p>');
  });

  it('stay things by themselves when they have looks a text would not keep', () => {
    const { kinds } = read(
      '<p style="color: #ff0000">Red</p><p data-note="x">Noted</p><p style="margin-left: 40px; line-height: 2">Kept</p><p>Plain</p>',
    );
    expect(kinds).toEqual(['line', 'line', 'text']);
  });

  it('are one text in a column too, and in what holds things', () => {
    const stage = buildPage(
      '<section><div><div id="cols" style="display:grid;grid-template-columns:1fr 1fr"><div id="a"><p>One</p><p>Two</p><img id="pic" src="a.jpg"><p>Three</p></div><div id="b"><p>Alone</p></div></div></div></section>',
    );
    expect(outline(stage)).toMatch(
      /column #a\n\s+text\n\s+picture #pic\n\s+line Three\n\s+column #b\n\s+line Alone\n/,
    );
  });

  it('make a page of words a few pieces, and not one for each paragraph', () => {
    const paragraphs = Array.from({ length: 40 }, (_each, at) => `<p>Paragraph ${at}.</p>`);
    const { kinds } = read(
      `${paragraphs.slice(0, 20).join('')}<img src="a.jpg">${paragraphs.slice(20).join('')}`,
    );
    expect(kinds).toEqual(['text', 'picture', 'text']);
  });
});

describe('a paragraph with nothing in it but a picture', () => {
  it('is the picture', () => {
    const { kinds, things, stage } = read(
      '<p>Before.</p><p><img id="pic" src="a.jpg" alt="A"></p><p>After.</p>',
    );
    expect(kinds).toEqual(['line', 'picture', 'line']);
    expect(things[1]!.getAttributes()).toMatchObject({ src: 'a.jpg', alt: 'A' });
    expect(stage.save().html).toContain('</p><img id="pic" src="a.jpg" alt="A"><p');
  });

  it('keeps where the paragraph put it across the line', () => {
    const { stage } = read(
      '<p style="text-align: center"><img id="mid" src="a.jpg"><br></p><p style="text-align:right"><img id="end" src="b.jpg" style="width: 200px"></p>',
    );
    expect(stage.own(stage.byId('mid'), 0)).toEqual({
      display: 'block',
      'margin-left': 'auto',
      'margin-right': 'auto',
    });
    expect(stage.own(stage.byId('end'), 0)).toEqual({
      display: 'block',
      'margin-left': 'auto',
      width: '200px',
    });
  });

  it('is the picture with its other files, or with its link', () => {
    const { kinds, stage } = read(
      '<p><picture><source srcset="a.avif" type="image/avif"><img id="one" src="a.jpg"></picture></p>' +
        '<p><a href="https://example.com/"><img id="two" src="b.jpg"></a></p>',
    );
    expect(kinds).toEqual(['picture', 'picture']);
    expect(stage.save().html).toContain('<source srcset="a.avif" type="image/avif">');
    expect(stage.byId('two').getAttributes()).toMatchObject({ href: 'https://example.com/' });
  });

  it('stays a text when the paragraph says more, or holds words too', () => {
    const { kinds } = read(
      '<p class="shot"><img src="a.jpg"></p><h2>Between</h2><h3>them</h3><p>Words and <img src="b.jpg"></p>',
    );
    expect(kinds).toEqual(['text', 'text', 'text']);
  });
});
