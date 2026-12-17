import { type TestStage, buildPage, outline } from '../../../testing/build';
import { LINK, hasLink, holdsLinks, linkAround } from './links';
import { thing } from './things';
import { settingsOf } from './settings';
import { pageSetup } from './setup';

const CARD =
  '<section id="s"><div id="in" style="display:flex"><div id="card" class="mine" style="display:flex;padding:20px"><h3 id="t">Title</h3><div id="words" style="color:#333333"><p>Read <a href="/more">more</a> and <a href="/all" style="font-size:20px">all</a>.</p><p>End</p></div><img id="pic" src="a.png" style="width:90px"><a id="go" href="/go" target="_blank" style="display:inline-block;color:#ffffff">Go</a></div></div></section>';

describe('a box with a link', () => {
  const settings = settingsOf(pageSetup());
  const set = (stage: TestStage, id: string, name: string, value: string) => {
    const setting = settings.find((each) => each.id === name)!;
    expect(setting.fits(stage, stage.byId(id))).toBe(true);
    return setting.write!(stage, stage.byId(id), value);
  };
  const read = (html: string) => {
    const page = document.implementation.createHTMLDocument();
    page.body.innerHTML = html;
    return page.body;
  };
  const linked = () => {
    const stage = buildPage(CARD);
    set(stage, 'pic', 'href', '/pic');
    set(stage, 'card', 'href', 'example.com');
    return stage;
  };

  it('is given back as a link, with its looks and what is in it', () => {
    const stage = linked();
    set(stage, 'card', 'newTab', 'yes');
    const { html, css } = stage.save();
    const card = read(html).querySelector('#card')!;
    expect(card.tagName).toBe('A');
    expect(card.getAttribute('href')).toBe('https://example.com');
    expect(card.getAttribute('target')).toBe('_blank');
    expect(Array.from(card.classList)).toEqual(['mine', LINK]);
    expect(card.querySelector('h3')!.textContent).toBe('Title');
    expect(css).toMatch(/#card\{[^}]*padding-top:20px/);
    expect(css).toContain(`a.${LINK}:any-link{`);
  });

  it('needs no CSS for links on a page without one', () => {
    expect(buildPage(CARD).save().css).not.toContain(LINK);
  });

  it('is the only link: what is in it keeps its looks and opens nothing else', () => {
    const { html } = linked().save();
    const body = read(html);
    expect(body.querySelectorAll('a')).toHaveLength(1);
    expect(body.innerHTML).toBe(html); // a browser reads it as it was written
    expect(html).toMatch(/<span id="go">Go<\/span>/);
    expect(html).toContain('<img id="pic" src="a.png">');
    expect(html).toContain('<p>Read more and <span style="font-size:20px">all</span>.</p>');
  });

  it('gives everything its own address back when the link is taken away', () => {
    const stage = linked();
    set(stage, 'card', 'href', '');
    const { html } = stage.save();
    expect(html).toMatch(/<div id="card" class="mine">/);
    expect(html).toContain('href="/more"');
    expect(html).toMatch(/<a id="go" href="\/go" target="_blank">/);
    expect(html).toMatch(/<a id="pic" href="\/pic"><img/);
  });

  it('is the same box when its page is opened again', () => {
    const stage = linked();
    const page = JSON.parse(JSON.stringify(stage.save())) as ReturnType<TestStage['save']>;

    const same = buildPage(page); // from its project, with the addresses in it
    expect(same.save()).toEqual(page);
    set(same, 'card', 'href', '');
    expect(same.save().html).toContain('href="/go"');

    const again = buildPage({ html: page.html, css: page.css });
    expect(outline(again)).toBe(outline(stage));
    expect(again.byId('card').getAttributes()).toMatchObject({ href: 'https://example.com' });
    expect(again.byId('card').getAttributes()['class']).toBe('mine');
    expect(again.save().html).toBe(page.html);
  });

  it('counts before the linked boxes in it', () => {
    const stage = buildPage(
      '<section><div><div id="a" style="padding:1px"><div id="b" style="padding:1px"><h3 id="t">T</h3><img id="i" src="a.png"></div></div></div></section>',
    );
    set(stage, 'a', 'href', '/a');
    set(stage, 'b', 'href', '/b');
    expect(linkAround(stage, stage.byId('t'))).toBe(stage.byId('a'));
    const { html } = stage.save();
    expect(html).toMatch(/<a id="a" href="\/a" class="edna-link"><div id="b">/);
    expect(html).not.toContain('/b');
  });

  it('may be any kind of box, and leaves drawings alone', () => {
    const svg = '<svg viewBox="0 0 9 9"><use href="#icon"></use></svg>';
    const stage = buildPage(
      `<section><div><article id="a" style="padding:1px"><h3>T</h3>${svg}</article></div></section>`,
    );
    set(stage, 'a', 'href', '/a');
    const { html } = stage.save();
    expect(html).toMatch(/<a id="a" href="\/a" class="edna-link"><h3>T<\/h3><svg/);
    expect(html).toContain('<use href="#icon">');
  });

  it('never breaks a link made elsewhere when a button is put in it', () => {
    const stage = buildPage(
      '<section><div><a id="far" href="/far" style="display:block"><h3>T</h3><p>P</p><hr></a></div></section>',
    );
    const button = { ...thing('button', 'a', {}, []), things: undefined, html: 'Go' };
    stage.add({ ...button, attributes: { id: 'go', href: '/go' } }, stage.byId('far'));
    const { html } = stage.save();
    expect(read(html).innerHTML).toBe(html);
    expect(html).toContain('<span id="go">Go</span></a>');
  });

  it('knows what in it has an address', () => {
    const stage = buildPage(CARD);
    expect(holdsLinks(stage, stage.byId('card'))).toBe(true);
    expect(hasLink(stage, stage.byId('words'))).toBe(true);
    expect(hasLink(stage, stage.byId('t'))).toBe(false);
    set(stage, 'go', 'href', '#');
    expect(hasLink(stage, stage.byId('go'))).toBe(false); // as a new button has
    expect(linkAround(stage, stage.byId('go'))).toBeNull();
  });
});
