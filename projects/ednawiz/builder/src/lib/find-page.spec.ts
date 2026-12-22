import { buildPage } from '../../../testing/build';
import { countIn, findOnPage, replaceIn, replaceOnPage } from './find-page';

const PAGE =
  '<section id="s"><div id="in">' +
  '<h2 id="title">Tulips in spring</h2>' +
  '<div id="words"><p>A tulip is a <b>tu</b>lip.</p><p>Not a rose</p><p>garden. Tulips again.</p></div>' +
  '<a id="go" href="/go" style="display:inline-block">See the tulips</a>' +
  '<div><table class="edna-table"><tbody><tr><td>Tulip</td><td>Rose garden</td></tr></tbody></table></div>' +
  '<img id="pic" src="a.jpg" alt="A tulip">' +
  '<div data-edna="video" data-address="https://example.com/tulip"></div>' +
  '</div></section>';

describe('finding words in some HTML', () => {
  it('finds them through bold and the like, and not from one paragraph into the next', () => {
    expect(countIn('<p>A tulip is a <b>tu</b>lip.</p>', 'tulip')).toBe(2);
    expect(countIn('<p>Not a rose</p><p>garden.</p>', 'rose garden')).toBe(0);
    expect(countIn('<p>rose<br>garden</p>', 'rosegarden')).toBe(0);
    expect(countIn('Rose&nbsp;garden', 'rose garden')).toBe(1);
    expect(countIn('<p>aaaa</p>', 'aa')).toBe(2);
    expect(countIn('<p>Anything</p>', '')).toBe(0);
  });

  it('minds capitals only when the words looked for have one', () => {
    expect(countIn('<p>Tulip tulip TULIP</p>', 'tulip')).toBe(3);
    expect(countIn('<p>Tulip tulip TULIP</p>', 'Tulip')).toBe(1);
  });

  it('finds nothing in a variable, and no words run through one', () => {
    const html = '<p>Dear <span data-edna-variable="">first name</span> name</p>';
    expect(countIn(html, 'first')).toBe(0);
    expect(countIn(html, 'name name')).toBe(0);
    expect(countIn(html, 'name')).toBe(1);
  });

  it('writes other words in one place or in all of them, as words', () => {
    const html = '<p>A tulip is a <b>tu</b>lip.</p><p>Tulips.</p>';
    expect(replaceIn(html, 'tulip', 'rose', 1)).toBe(
      '<p>A tulip is a <b>rose</b>.</p><p>Tulips.</p>',
    );
    expect(replaceIn(html, 'tulip', 'rose')).toBe('<p>A rose is a <b>rose</b>.</p><p>roses.</p>');
    expect(replaceIn(html, 'tu', '')).toBe('<p>A lip is a lip.</p><p>lips.</p>');
    expect(replaceIn(html, 'is', '<i>was</i> & is')).toBe(
      '<p>A tulip &lt;i&gt;was&lt;/i&gt; &amp; is a <b>tu</b>lip.</p><p>Tulips.</p>',
    );
    expect(replaceIn(html, 'daisy', 'rose')).toBe(html);
    expect(replaceIn('<p>aaaa</p>', 'aa', 'b')).toBe('<p>bb</p>');
  });
});

describe('finding words on the page', () => {
  it('finds them in everything that is written, in the order of the page', () => {
    const stage = buildPage(PAGE);
    const places = findOnPage(stage, 'tulip');
    expect(places.map(({ component, at }) => `${stage.kind(component)} ${at}`)).toEqual([
      'line 0',
      'text 0',
      'text 1',
      'text 2',
      'button 0',
      'table 0',
    ]);
    expect(findOnPage(stage, '')).toEqual([]);
    expect(findOnPage(stage, 'daisy')).toEqual([]);
  });

  it('writes other words in one place', () => {
    const stage = buildPage(PAGE);
    const [, , second] = findOnPage(stage, 'tulip');
    expect(replaceOnPage(stage, 'tulip', 'rose', second)).toBe(1);
    expect(stage.html(stage.byId('words'))).toBe(
      '<p>A tulip is a <b>rose</b>.</p><p>Not a rose</p><p>garden. Tulips again.</p>',
    );
    expect(findOnPage(stage, 'tulip')).toHaveLength(5);
  });

  it('writes them everywhere as one step, and leaves the rest of the page alone', () => {
    const stage = buildPage(PAGE);
    const before = stage.save().html;
    expect(replaceOnPage(stage, 'Tulips', 'Roses')).toBe(2);
    expect(replaceOnPage(stage, 'tulip', 'rose')).toBe(4);
    const { html } = stage.save();
    expect(html).toContain('<h2 id="title">Roses in spring</h2>');
    expect(html).toContain('>See the roses</a>');
    expect(html).toContain('<td>rose</td><td>Rose garden</td>');
    // What a picture says and what an element is set to are not words on the page.
    expect(html).toContain('alt="A tulip"');
    expect(html).toContain('data-address="https://example.com/tulip"');
    expect(replaceOnPage(stage, 'tulip', 'rose')).toBe(0);
    stage.undo();
    stage.undo();
    expect(stage.save().html).toBe(before);
  });
});
