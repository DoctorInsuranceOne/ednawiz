import { type EdnaTextProfile, fullTextProfile, images, links, withParts } from 'ednawiz/rich-text';
import { ednaTextBench } from '../public-api';

const profile: EdnaTextProfile = withParts(
  fullTextProfile(),
  links({ sitePaths: true }),
  images({ upload: async () => '/stored.png', maxBytes: 10 }),
);

describe('ednaTextBench', () => {
  it('finds words, uses tools and gives the HTML', async () => {
    const bench = ednaTextBench(profile, '<p>Read the news today</p>');
    expect(await bench.find('news').use('link', { href: '/en/news' })).toBeNull();
    expect(bench.active('link')).toBe(true);
    await bench.find('Read').use('bold');
    expect(bench.html()).toBe('<p><strong>Read</strong> the <a href="/en/news">news</a> today</p>');
    bench.destroy();
  });

  it('answers what a tool said when it could not do it', async () => {
    const bench = ednaTextBench(profile, '<p>Read the news today</p>');
    expect(await bench.find('news').use('link', { href: 'javascript:x()' })).toBe(
      'This address cannot be used here.',
    );
    const large = new File(['a file that is too large'], 'a.png', { type: 'image/png' });
    expect(await bench.use('image', large)).toContain('too large');
    bench.destroy();
  });

  it('types, presses keys and presses on whole things', async () => {
    const bench = ednaTextBench(profile, '<p>One</p>');
    bench.find('One', 'after').key('Enter').type('Two');
    expect(bench.html()).toBe('<p>One</p><p>Two</p>');
    expect(await bench.use('image', new File(['x'], 'a.png', { type: 'image/png' }))).toBeNull();
    await bench.press('image').use('imageCenter');
    expect(bench.html()).toContain(
      '<img src="/stored.png" style="display: block; margin-left: auto;',
    );
    await bench.use('table', { rows: 2, columns: 2 });
    expect(bench.html()).toContain('<table');
    bench.destroy();
  });

  it('opens other HTML, and says what is not there', () => {
    const bench = ednaTextBench(profile);
    expect(bench.html()).toBe('<p></p>');
    expect(bench.open('<h2>Title</h2>').html()).toBe('<h2>Title</h2>');
    expect(() => bench.find('nothing like it')).toThrow();
    expect(() => bench.press('image')).toThrow();
    expect(bench.problems).toEqual([]);
    bench.destroy();
  });

  it('presses the other buttons of a form, and its Remove', async () => {
    const bench = ednaTextBench(
      fullTextProfile(),
      '<p>tea and <a href="https://example.com/">tea</a></p>',
    );
    expect(await bench.use('findReplace.all', { find: 'tea', with: 'coffee' })).toContain('2');
    expect(bench.html()).toBe('<p>coffee and <a href="https://example.com/">coffee</a></p>');
    await bench.find('coffee', 'after').select(13, 19).use('link', null);
    expect(bench.html()).toBe('<p>coffee and coffee</p>');
    await expect(bench.use('findReplace.nothing')).rejects.toThrow('no tool');
    bench.destroy();
  });

  it('does what the page about tests says it does', async () => {
    const ENTRY = withParts(fullTextProfile(), links({ sitePaths: true }));
    const kept = ednaTextBench(
      ENTRY,
      '<p><a href="/about">About</a> <a href="javascript:x()">x</a></p>',
    );
    expect(kept.html()).toBe('<p><a href="/about">About</a> x</p>');
    kept.destroy();

    const heading = ednaTextBench(ENTRY, '<p>Opening hours</p>');
    expect(await heading.find('Opening hours').use('block', 'h2')).toBeNull();
    expect(heading.html()).toBe('<h2>Opening hours</h2>');
    heading.destroy();

    const refused = ednaTextBench(ENTRY, '<p>Read more</p>');
    expect(await refused.find('Read more').use('link', { href: 'javascript:x()' })).toBe(
      'This address cannot be used here.',
    );
    refused.destroy();
  });
});
