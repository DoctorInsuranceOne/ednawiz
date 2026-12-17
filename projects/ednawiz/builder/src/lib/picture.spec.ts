import { buildPage, outline } from '../../../testing/build';
import { settingsOf } from './settings';
import { pageSetup } from './setup';

const PAGE =
  '<section id="s"><div id="in" style="display:flex"><img id="pic" src="a.png" alt="A" style="width:200px;border-radius:8px"><h2 id="t">T</h2></div></section>';

describe('a picture with a link', () => {
  const settings = settingsOf(pageSetup());
  const set = (stage: ReturnType<typeof buildPage>, name: string, value: string) => {
    const setting = settings.find((each) => each.id === name)!;
    return setting.write!(stage, stage.byId('pic'), value);
  };
  const body = (html: string) => {
    const page = document.implementation.createHTMLDocument();
    page.body.innerHTML = html;
    return page.body;
  };

  it('is given back as a link that is the picture, and nothing more', () => {
    const stage = buildPage(PAGE);
    set(stage, 'href', 'example.com');
    set(stage, 'newTab', 'yes');
    const { html, css } = stage.save();
    const link = body(html).querySelector('a')!;
    expect(link.getAttributeNames().sort()).toEqual(['href', 'id', 'rel', 'target']);
    expect(link.id).toBe('pic'); // so the looks of the picture are those of the link
    expect(link.getAttribute('href')).toBe('https://example.com');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener');
    expect(link.innerHTML).toMatch(
      /^<img src="a.png" alt="A" style="display: block; width: 100%; height: 100%;.*">$/,
    );
    expect(css).toMatch(/#pic\{[^}]*width:200px/);
    expect(css).toMatch(/#pic\{[^}]*display:inline-block/);
  });

  it('keeps how it stands, and the size written on the picture itself', () => {
    const stage = buildPage(
      '<section><div><img id="pic" src="a.png" width="300" height="100" style="display:block"></div></section>',
    );
    set(stage, 'href', '/a');
    expect(stage.own(stage.byId('pic'), 0)).toMatchObject({
      display: 'block',
      width: '300px',
      height: '100px',
    });
  });

  it('is only a picture again without it', () => {
    const stage = buildPage(PAGE);
    const { html, css } = stage.save();
    set(stage, 'href', '#below');
    set(stage, 'newTab', 'yes');
    set(stage, 'href', '');
    expect(stage.save().html).toBe(html);
    expect(stage.save().css).not.toContain('overflow:hidden');
    expect(css).toContain('border-radius:8px');
  });

  it('refuses an address that runs something', () => {
    const stage = buildPage(PAGE);
    expect(set(stage, 'href', 'javascript:x()')).toBe('page.say.address');
    expect(stage.save().html).not.toContain('<a');
  });

  it('is one picture again when the page is opened from its HTML and CSS', () => {
    const first = buildPage(PAGE);
    set(first, 'href', '/tulips');
    const { html, css } = first.save();
    const again = buildPage({ html, css });
    expect(outline(again)).toBe(outline(first));
    expect(again.byId('pic').getAttributes()).toMatchObject({ href: '/tulips', src: 'a.png' });
    expect(again.save().html).toBe(html);
  });

  it('is read from plain HTML with the looks it has there', () => {
    const stage = buildPage(
      '<section id="s"><div><a href="/x" target="_blank"><img id="pic" src="a.png" style="width:120px"></a><p>P</p></div></section>',
    );
    expect(outline(stage)).toMatch(/picture #pic/);
    expect(stage.own(stage.byId('pic'))).toMatchObject({ width: '120px', overflow: 'hidden' });
    expect(stage.save().html).toMatch(/<a id="pic" href="\/x" target="_blank"><img src="a.png"/);
  });

  it('stays a link with a picture in it when the link has looks of its own', () => {
    const stage = buildPage(
      '<section><div><a id="card" href="/x" style="padding:10px"><img id="pic" src="a.png"></a></div></section>',
    );
    expect(outline(stage)).toMatch(/box #card\n\s+picture #pic/);
  });

  it('has no link of its own inside another link', () => {
    const stage = buildPage(
      '<section><div><a id="card" href="/x" style="padding:10px"><img id="pic" src="a.png"><p>P</p></a></div></section>',
    );
    set(stage, 'href', '/y');
    expect(stage.save().html.match(/<a /g)).toHaveLength(1);
    expect(stage.save().html).not.toContain('/y');
  });
});
