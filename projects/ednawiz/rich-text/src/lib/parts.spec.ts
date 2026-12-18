import { type Step, bareEditor, doStep, play, pressKey } from '../../../testing/play';
import { textHtml, textTools } from './engine';
import type { EdnaFileTool, EdnaFormTool } from './part';
import { columns } from './parts/columns';
import { images } from './parts/image';
import { links } from './parts/link';
import { tables } from './parts/table';
import { type EdnaTextProfile, fullTextProfile } from './profile';

/** The full profile with some parts made another way. */
function profileWith(...parts: EdnaTextProfile['parts']): EdnaTextProfile {
  const own = new Map(parts.map((part) => [part.name, part]));
  return { parts: fullTextProfile().parts.map((part) => own.get(part.name) ?? part) };
}

const run = (profile: EdnaTextProfile, html: string, steps: readonly Step[] = []) =>
  play(profile, html, steps);

const text = '<p>Read the news today</p>';
const word: Step = { select: [10, 14] };
const picture = '<p>One</p><img src="/a.png" alt="A"><p>Two</p>';

describe('links to places within the site', () => {
  const site = profileWith(links({ sitePaths: true }));

  it('are refused, with a reason, unless the app wants them', () => {
    const profile = fullTextProfile();
    const editor = bareEditor(profile, text);
    doStep(editor, profile, word);
    const link = textTools(profile).find(({ id }) => id === 'link') as EdnaFormTool;
    expect(link.submit(editor, { href: '/en/news' })).toBe('This address cannot be used here.');
    expect(textHtml(editor)).toBe(text);
    editor.destroy();
  });

  it('are written as they were typed when the app wants them', () => {
    const linked = (href: string) => run(site, text, [word, { tool: 'link', value: { href } }]);
    expect(linked('/en/news')).toBe('<p>Read the <a href="/en/news">news</a> today</p>');
    expect(linked('#prices')).toBe('<p>Read the <a href="#prices">news</a> today</p>');
    expect(linked('../news?page=2')).toBe(
      '<p>Read the <a href="../news?page=2">news</a> today</p>',
    );
    // What is not a place within the site is completed as before.
    expect(linked('example.com')).toBe(
      '<p>Read the <a href="https://example.com">news</a> today</p>',
    );
  });

  it('are kept in a text that is opened, and nothing else slips in with them', () => {
    const opened =
      '<p><a href="/en/x">a</a> <a href="//other.example/x">b</a> <a href="javascript:x">c</a></p>';
    expect(run(site, opened)).toBe('<p><a href="/en/x">a</a> b c</p>');
    expect(run(fullTextProfile(), opened)).toBe('<p>a b c</p>');
  });

  it('go on a picture too, by the same rule as in the text', () => {
    const steps: Step[] = [{ press: 5 }, { tool: 'imageLink', value: { href: '/en/x' } }];
    expect(run(site, picture, steps)).toContain('<a href="/en/x"><img src="/a.png"');
    expect(run(fullTextProfile(), picture, steps)).not.toContain('<a ');
    const linked = '<a href="/en/x"><img src="/a.png"></a>';
    expect(run(site, linked)).toContain('<a href="/en/x">');
    expect(run(fullTextProfile(), linked)).not.toContain('<a ');
  });

  it('follow the rule of the app when it has one, whatever else is asked', () => {
    const own = profileWith(
      links({ sitePaths: true, accepts: (href) => href.startsWith('https:') }),
    );
    const steps: Step[] = [word, { tool: 'link', value: { href: '/en/news' } }];
    expect(run(own, text, steps)).toBe(text);
  });
});

describe('pictures that come with other formats', () => {
  const sources = [{ srcset: '/a.avif', type: 'image/avif' }];
  const file = () => new File(['x'], 'a.png', { type: 'image/png' });

  it('are written as a <picture> when the app stores them that way', async () => {
    const profile = profileWith(
      images({ upload: async () => ({ src: '/a.jpg', sources, alt: 'A' }) }),
    );
    const editor = bareEditor(profile, '');
    const tool = textTools(profile).find(({ id }) => id === 'image') as EdnaFormTool;
    expect(await tool.file!.pick(editor, file())).toBeNull();
    expect(textHtml(editor)).toContain(
      '<picture><source srcset="/a.avif" type="image/avif"><img src="/a.jpg" alt="A"',
    );
    editor.destroy();
  });

  it('lose them when another picture takes their place', async () => {
    const profile = profileWith(images({ upload: async () => '/b.jpg' }));
    const editor = bareEditor(
      profile,
      '<picture><source srcset="/a.avif" type="image/avif"><img src="/a.jpg"></picture>',
    );
    doStep(editor, profile, { press: 0 });
    const replace = textTools(profile).find(({ id }) => id === 'imageReplace') as EdnaFileTool;
    await replace.pick(editor, file());
    expect(textHtml(editor)).toBe('<img src="/b.jpg" style="display: block;">');
    editor.destroy();
  });

  it('are only kept when the app accepts every address in them', () => {
    const profile = profileWith(images({ accepts: (src) => src.startsWith('/img/') }));
    const html = (srcset: string) =>
      `<picture><source srcset="${srcset}" type="image/webp"><img src="/img/a.jpg"></picture>`;
    expect(run(profile, html('/img/a.webp 1x, /img/b.webp 2x'))).toContain('<source ');
    expect(run(profile, html('/img/a.webp 1x, /other/b.webp 2x'))).not.toContain('<source ');
  });
});

describe('a caption', () => {
  it('looks as the app says', () => {
    const profile = profileWith(images({ captionLook: 'font-style: italic' }));
    const html = run(profile, picture, [{ press: 5 }, { tool: 'imageCaption' }, { type: 'Cap' }]);
    expect(html).toContain('<figcaption style="font-style: italic;">Cap</figcaption>');
  });

  it('is read whatever it looks like, and written our way', () => {
    const html = run(
      fullTextProfile(),
      '<figure class="wide"><img src="/a.png"><figcaption class="credit" style="color: red">Cap</figcaption></figure>',
    );
    expect(html).toContain('>Cap</figcaption></figure>');
    expect(html).not.toContain('red');
  });

  it('keeps the tools of its picture at hand while it is written', () => {
    const profile = fullTextProfile();
    const editor = bareEditor(profile, picture);
    doStep(editor, profile, { press: 5 });
    doStep(editor, profile, { tool: 'imageCaption' });
    doStep(editor, profile, { type: 'Cap' });
    const tool = textTools(profile).find(({ id }) => id === 'imageCaption')!;
    expect(tool.beside?.(editor)).not.toBeNull();
    expect(tool.kind === 'button' && tool.active?.(editor)).toBe(true);
    // Out of the caption there is no picture to work on.
    pressKey(editor, 'Enter');
    expect(tool.beside?.(editor)).toBeNull();
    editor.destroy();
  });
});

describe('tables', () => {
  it('that only lay things out take the look the app gives them', () => {
    const profile = profileWith(
      tables({ looks: { cell: 'border: 1px solid red', layoutCell: 'padding: 0' } }),
    );
    const html = run(
      profile,
      '<table role="presentation"><tbody><tr><td>a</td></tr></tbody></table>',
    );
    expect(html).toContain('<td style="padding: 0">a</td>');
    // With looks of its own and none for these, the app's pages say what they look like.
    const bare = profileWith(tables({ looks: {} }));
    expect(run(bare, '<table role="none"><tbody><tr><td>a</td></tr></tbody></table>')).toContain(
      '<table role="presentation" style="width: 100%"><tbody><tr><td>a</td>',
    );
  });

  it('inside a table that lays things out keep their own lines and headers', () => {
    const inner = '<table><tbody><tr><th>in</th></tr></tbody></table>';
    const html = run(
      fullTextProfile(),
      `<table><tbody><tr><th>out</th><td>${inner}</td></tr></tbody></table>`,
      [{ select: [4, 4] }, { tool: 'tableLayout' }],
    );
    expect(html).toContain('<td style="padding: 6px 10px; vertical-align: top">out</td>');
    expect(html).toContain('<th style="padding: 6px 10px; border: 1px solid');
  });

  it('are marked in the editor when they have no lines, so their cells can be seen', () => {
    const profile = fullTextProfile();
    const editor = bareEditor(profile, '<table><tbody><tr><td>a</td></tr></tbody></table>');
    doStep(editor, profile, { select: [4, 4] });
    expect(editor.view.dom.querySelector('.edna-layout')).toBeNull();
    doStep(editor, profile, { tool: 'tableLayout' });
    expect(editor.view.dom.querySelector('.edna-layout table')).not.toBeNull();
    editor.destroy();
  });
});

describe('columns', () => {
  it('are as many, as far apart and as narrow as the app says', () => {
    const profile = profileWith(columns({ most: 3, gap: '8px', narrowest: '10em' }));
    expect(textTools(profile).some(({ id }) => id === 'sideBySide4')).toBe(false);
    const html = run(profile, '', [{ tool: 'sideBySide3' }]);
    expect(html).toContain('gap: 8px;');
    expect(html).toContain('min-width: min(10em, 100%);');
    const editor = bareEditor(profile, html);
    doStep(editor, profile, { select: [3, 3] });
    const add = textTools(profile).find(({ id }) => id === 'sideAdd')!;
    expect(add.enabled?.(editor)).toBe(false); // three is the most
    editor.destroy();
  });

  it('are not put inside columns', () => {
    const profile = fullTextProfile();
    const editor = bareEditor(
      profile,
      '<p>x</p><div data-columns><div><p>a</p></div><div><p>b</p></div></div>',
    );
    const menu = textTools(profile).find(({ id }) => id === 'sideBySide')!;
    expect(menu.enabled?.(editor)).toBe(true); // the cursor is in the paragraph before them
    doStep(editor, profile, { select: [6, 6] });
    expect(menu.enabled?.(editor)).toBe(false);
    editor.destroy();
  });

  it('hold anything the page holds, and it is moved inside them like anywhere else', () => {
    const profile = fullTextProfile();
    const html =
      '<div data-columns><div><p>a</p><ul><li>b</li></ul><img src="/a.png"></div><div><p>c</p></div></div>';
    const opened = run(profile, html);
    expect(opened).toContain('<ul><li>b</li></ul><img src="/a.png"');
    // The paragraph "a" is a block of its own inside its column.
    expect(run(profile, html, [{ select: [3, 3] }, { key: 'Alt-Shift-ArrowDown' }])).toBe(opened);
    const editor = bareEditor(profile, html);
    doStep(editor, profile, { select: [3, 3] });
    editor.commands.keyboardShortcut('Alt-Shift-ArrowDown');
    expect(textHtml(editor)).toContain('<ul><li>b</li></ul><p>a</p><img');
    editor.destroy();
  });

  it('keep a column that is emptied, with a line to write on', () => {
    const profile = fullTextProfile();
    const html = '<div data-columns><div><p>a</p></div><div><p>b</p></div></div>';
    const emptied = run(profile, html, [{ press: 2 }, { tool: 'delete' }]);
    expect(emptied).toContain('<p></p></div><div');
  });
});
