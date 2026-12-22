import { buildPage, outline } from '../../../testing/build';
import { addCaption, captionOf, dropCaption, figureOf } from './caption';
import { FILES, fileNames, filesOf, setFiles } from './files';
import { free } from './free';
import { settingsOf } from './settings';
import { pageSetup } from './setup';

const SEVERAL =
  '<picture><source srcset="tulips.avif" type="image/avif"><source srcset="tulips-800.webp 800w, tulips-1600.webp 1600w" type="image/webp" sizes="100vw"><img id="pic" src="tulips.jpg" alt="Tulips" style="width:60%"></picture>';
const page = (html: string) => `<section id="s"><div id="in">${html}</div></section>`;

function body(html: string): HTMLElement {
  const read = document.implementation.createHTMLDocument();
  read.body.innerHTML = html;
  return read.body;
}

const settings = settingsOf(pageSetup());
const setting = (id: string) => settings.find((each) => each.id === id)!;

describe('a picture kept in several files', () => {
  it('is one picture on the page, and keeps its other files', () => {
    const stage = buildPage(page(SEVERAL));
    expect(outline(stage)).toBe('section #s\n inside #in\n  picture #pic\n');
    expect(filesOf(stage.byId('pic'))).toEqual([
      { srcset: 'tulips.avif', type: 'image/avif' },
      {
        srcset: 'tulips-800.webp 800w, tulips-1600.webp 1600w',
        type: 'image/webp',
        sizes: '100vw',
      },
    ]);
    expect(stage.own(stage.byId('pic'))).toEqual({ width: '60%' });
  });

  it('is given back as a `<picture>` that takes no place of its own', () => {
    const { html } = buildPage(page(SEVERAL)).save();
    const picture = body(html).querySelector('picture')!;
    expect(picture.getAttribute('style')).toBe('display: contents');
    expect(Array.from(picture.children, (each) => each.tagName)).toEqual([
      'SOURCE',
      'SOURCE',
      'IMG',
    ]);
    expect(picture.children[0]!.outerHTML).toBe('<source srcset="tulips.avif" type="image/avif">');
    expect(picture.children[1]!.getAttribute('sizes')).toBe('100vw');
    expect(picture.querySelector('img')!.getAttributeNames().sort()).toEqual(['alt', 'id', 'src']);
    expect(html).not.toContain(FILES);
  });

  it('is the same again when what was given back is opened, with a project or without', () => {
    const first = buildPage(page(SEVERAL));
    const saved = first.save();
    const read = buildPage({ html: saved.html, css: saved.css });
    expect(outline(read)).toBe(outline(first));
    expect(read.save().html).toBe(saved.html);
    const reopened = buildPage(saved);
    expect(filesOf(reopened.byId('pic'))).toHaveLength(2);
    expect(reopened.save().html).toBe(saved.html);
  });

  it('keeps what its `<picture>` had of its own', () => {
    const stage = buildPage(
      page(
        '<picture class="hero" style="display:block"><source srcset="a.avif" type="image/avif"><img id="pic" src="a.jpg"></picture>',
      ),
    );
    const picture = body(stage.save().html).querySelector('picture')!;
    expect(picture.className).toBe('hero');
    expect(picture.getAttribute('style')).toBe('display:block');
  });

  it('stays whole when it is not one picture', () => {
    const stage = buildPage(
      page('<picture id="odd"><img src="a.jpg"><img src="b.jpg"></picture><p>P</p>'),
    );
    expect(outline(stage)).toMatch(/other #odd/);
  });

  it('is a plain picture when its `<picture>` says nothing', () => {
    const stage = buildPage(page('<picture><img id="pic" src="a.jpg"></picture>'));
    expect(outline(stage)).toMatch(/picture #pic/);
    expect(stage.save().html).not.toContain('<picture');
  });

  it('keeps its files when it opens an address', () => {
    const stage = buildPage(page(SEVERAL));
    setting('href').write!(stage, stage.byId('pic'), '/tulips');
    const saved = stage.save();
    const link = body(saved.html).querySelector('a')!;
    expect(link.id).toBe('pic');
    expect(link.firstElementChild!.tagName).toBe('PICTURE');
    expect(link.firstElementChild!.getAttribute('style')).toBe(
      'display: contents; object-fit: inherit; border-radius: inherit',
    );
    expect(link.querySelectorAll('source')).toHaveLength(2);
    expect(link.querySelector('img')!.getAttribute('style')).toMatch(
      /^display: block; width: 100%/,
    );

    const again = buildPage({ html: saved.html, css: saved.css });
    expect(outline(again)).toBe(outline(stage));
    expect(again.byId('pic').getAttributes()).toMatchObject({ href: '/tulips', src: 'tulips.jpg' });
    expect(filesOf(again.byId('pic'))).toHaveLength(2);
    expect(again.save().html).toBe(saved.html);
  });

  it('loses the files of the picture before when another picture takes its place', () => {
    const stage = buildPage(
      page(
        '<picture><source srcset="a.avif" type="image/avif"><img id="pic" src="a.jpg" srcset="a-2x.jpg 2x" sizes="50vw"></picture>',
      ),
    );
    setting('picture').write!(stage, stage.byId('pic'), 'b.jpg');
    expect(stage.byId('pic').getAttributes()).not.toHaveProperty('srcset');
    expect(stage.byId('pic').getAttributes()).not.toHaveProperty('sizes');
    expect(stage.save().html).toMatch(/<img id="pic" src="b.jpg">/);
    expect(stage.save().html).not.toContain('<picture');
  });

  it('gets the files of the picture that was chosen', () => {
    const stage = buildPage(page('<img id="pic" src="a.jpg">'));
    setFiles(stage.byId('pic'), [
      { srcset: 'b.avif', type: 'image/avif' },
      { srcset: 'b-small.jpg', media: '(max-width: 600px)' },
      { srcset: '  ' },
    ]);
    expect(fileNames(filesOf(stage.byId('pic')))).toEqual(['AVIF', 'JPG']);
    expect(stage.save().html).toContain(
      '<source srcset="b.avif" type="image/avif"><source srcset="b-small.jpg" media="(max-width: 600px)">',
    );
  });

  it('trusts nothing a project says about the files', () => {
    const stage = buildPage(page('<img id="pic" src="a.jpg">'));
    stage.byId('pic').addAttributes({ [FILES]: '{"files":[{"srcset":5},{"type":"x"}],"class":7}' });
    expect(filesOf(stage.byId('pic'))).toEqual([]);
    stage.byId('pic').addAttributes({ [FILES]: 'not json' });
    expect(stage.save().html).toContain('<img id="pic" src="a.jpg">');
  });
});

describe('a caption', () => {
  const FIGURE =
    '<figure id="fig"><img id="pic" src="a.jpg" alt="A"><figcaption id="cap">Tulips in <b>April</b></figcaption></figure>';

  it('is a line under its picture, written as any line is', () => {
    const stage = buildPage(page(FIGURE));
    expect(outline(stage)).toBe(
      'section #s\n inside #in\n  box #fig\n   picture #pic\n   line Tulips in <b>April</b>\n',
    );
    expect(captionOf(stage, stage.byId('pic'))).toBe(stage.byId('cap'));
    expect(stage.save().html).toContain(
      '<figcaption id="cap">Tulips in <b>April</b></figcaption></figure>',
    );
  });

  it('is a text when it is made of paragraphs', () => {
    const stage = buildPage(
      page(
        '<figure><img id="pic" src="a.jpg"><figcaption id="cap"><p>One</p><p>Two</p></figcaption></figure>',
      ),
    );
    expect(outline(stage)).toMatch(/picture #pic\n\s+text #cap/);
  });

  it('is not a heading of some kind', () => {
    const stage = buildPage(page(FIGURE + '<h2 id="h">H</h2>'));
    expect(setting('lineKind').fits(stage, stage.byId('cap'))).toBe(false);
    expect(setting('lineKind').fits(stage, stage.byId('h'))).toBe(true);
  });

  it('is added under a picture, in a figure that stands where the picture stood', () => {
    const stage = buildPage(
      page(
        '<img id="pic" src="a.jpg" style="display:block;width:50%;margin-left:auto;height:auto">',
      ),
    );
    const picture = stage.byId('pic');
    const before = stage.save().html;
    expect(setting('caption').read!(stage, picture)).toBe('');
    setting('caption').write!(stage, picture, 'yes');
    const figure = figureOf(stage, picture)!;
    const caption = captionOf(stage, picture)!;
    expect(setting('caption').read!(stage, picture)).toBe('yes');
    expect(setting('caption').next!(stage, picture)).toBe(caption);
    expect(stage.own(figure, 0)).toMatchObject({
      display: 'flex',
      width: '50%',
      'margin-left': 'auto',
      'margin-right': '0px',
    });
    expect(stage.own(picture, 0)).toEqual({ display: 'block', height: 'auto', width: '100%' });
    // Nothing is written for a caption nobody wrote in.
    expect(stage.save().html).not.toContain('figcaption');
    stage.setHtml(caption, 'Tulips');
    expect(setting('caption').next!(stage, picture)).toBeNull();
    expect(body(stage.save().html).querySelector('figure')!.innerHTML).toMatch(
      /^<img id="pic" src="a.jpg"><figcaption id="[^"]+">Tulips<\/figcaption>$/,
    );

    setting('caption').write!(stage, picture, '');
    expect(figureOf(stage, picture)).toBeNull();
    expect(stage.own(picture, 0)).toEqual({
      display: 'block',
      height: 'auto',
      width: '50%',
      'margin-left': 'auto',
    });
    expect(stage.save().html).toBe(before);
  });

  it('is added to a picture that is in a figure already', () => {
    const stage = buildPage(
      page('<figure id="fig" class="wide"><img id="pic" src="a.jpg"></figure>'),
    );
    const caption = addCaption(stage, stage.byId('pic'));
    expect(caption.parent()).toBe(stage.byId('fig'));
    expect(caption.index()).toBe(1);
    // A figure with looks of its own stays when the caption goes.
    dropCaption(stage, stage.byId('pic'));
    expect(outline(stage)).toMatch(/box #fig\n\s+picture #pic/);
  });

  it('takes the place of a picture that was placed freely', () => {
    const stage = buildPage(page('<img id="pic" src="a.jpg" style="width:40%">'));
    const picture = stage.byId('pic');
    stage.boxes.set('in', { left: 0, top: 0, width: 1000, height: 400 });
    stage.boxes.set('pic', { left: 100, top: 50, width: 400, height: 200 });
    free(stage, picture);
    addCaption(stage, picture);
    const figure = figureOf(stage, picture)!;
    expect(stage.own(figure, 0)).toMatchObject({ position: 'absolute', left: '10%', top: '50px' });
    expect(stage.own(picture, 0)).toEqual({ width: '100%' });
    // Where the widths stack it is back in line, and so is its figure.
    expect(stage.own(figure, 2)).toMatchObject({ position: 'static' });
    expect(stage.own(picture, 2)).toEqual({});
  });
});
