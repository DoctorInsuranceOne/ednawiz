import { ednaTextBench } from 'ednawiz/testing';
import { textTools } from './engine';
import type { EdnaFormTool } from './part';
import { findIn } from './parts/find';
import { fullTextProfile } from './profile';

const profile = fullTextProfile();
const tool = textTools(profile).find(({ id }) => id === 'findReplace') as EdnaFormTool;
const action = (id: string) => tool.actions!.find((each) => each.id === id)!;
const TEXT =
  '<p>The garden opens at nine. The <strong>gar</strong>den closes at five.</p><ul><li>A Garden pass</li></ul>';

describe('find and replace', () => {
  it('finds words through bold and the like, in every block, whatever their capitals', () => {
    const bench = ednaTextBench(profile, TEXT);
    const { doc } = bench.editor.state;
    const texts = (words: string) =>
      findIn(doc, words).map(({ from, to }) => doc.textBetween(from, to));
    expect(texts('garden')).toEqual(['garden', 'garden', 'Garden']);
    // Words with a capital are looked for exactly.
    expect(texts('Garden')).toEqual(['Garden']);
    expect(texts('The')).toEqual(['The', 'The']);
    expect(texts('nine. The')).toEqual(['nine. The']);
    // Never from one block into the next.
    expect(texts('five.A')).toEqual([]);
    expect(texts('')).toEqual([]);
    bench.destroy();
  });

  it('marks every place while its form is open, and none after', () => {
    const bench = ednaTextBench(profile, TEXT);
    const page = bench.editor.view.dom;
    tool.typing!(bench.editor, { find: 'garden', with: '' });
    expect(page.querySelectorAll('.edna-found').length).toBe(4); // one of them is in two pieces
    expect(page.querySelectorAll('.edna-found--now').length).toBe(1);
    tool.typing!(bench.editor, null);
    expect(page.querySelectorAll('.edna-found').length).toBe(0);
    bench.destroy();
  });

  it('goes from one place to the next and back, around the end', () => {
    const bench = ednaTextBench(profile, TEXT);
    const values = { find: 'garden', with: '' };
    tool.typing!(bench.editor, values);
    const selected = () => {
      const { from, to } = bench.editor.state.selection;
      return `${from}-${to}`;
    };
    expect(tool.submit(bench.editor, values)).toBe('1 / 3');
    const first = selected();
    expect(tool.submit(bench.editor, values)).toBe('2 / 3');
    expect(tool.submit(bench.editor, values)).toBe('3 / 3');
    expect(tool.submit(bench.editor, values)).toBe('1 / 3');
    expect(selected()).toBe(first);
    expect(action('previous').run(bench.editor, values)).toBe('3 / 3');
    expect(tool.submit(bench.editor, { find: 'nowhere', with: '' })).toBe(
      'These words are not in the text.',
    );
    bench.destroy();
  });

  it('replaces the place the person is at, and goes on to the next', () => {
    const bench = ednaTextBench(profile, TEXT);
    const values = { find: 'garden', with: 'park' };
    tool.typing!(bench.editor, values);
    tool.submit(bench.editor, values);
    expect(action('one').run(bench.editor, values)).toBe('1 / 2');
    expect(bench.html()).toContain('<p>The park opens at nine. The <strong>gar</strong>den closes');
    expect(action('one').run(bench.editor, values)).toBe('1 / 1');
    // The new words look as the first letter of the old ones did.
    expect(bench.html()).toContain('The <strong>park</strong> closes at five.');
    bench.destroy();
  });

  it('replaces every place at once, in one step that can be undone', () => {
    const bench = ednaTextBench(profile, TEXT);
    expect(action('all').run(bench.editor, { find: 'garden', with: 'park' })).toBe(
      'Places changed: 3',
    );
    expect(bench.html()).toBe(
      '<p>The park opens at nine. The <strong>park</strong> closes at five.</p><ul><li>A park pass</li></ul>',
    );
    bench.editor.commands.undo();
    expect(bench.html()).toBe(TEXT);
    // With nothing to put in their place, the words are taken out.
    expect(action('all').run(bench.editor, { find: ' at nine', with: '' })).toBe(
      'Places changed: 1',
    );
    expect(bench.html()).toContain('<p>The garden opens. The');
    bench.destroy();
  });

  it('starts with what is selected', () => {
    const bench = ednaTextBench(profile, TEXT);
    expect(tool.values(bench.find('opens').editor)).toEqual({ find: 'opens' });
    expect(tool.values(bench.find('opens', 'after').editor)).toEqual({ find: '' });
    bench.destroy();
  });

  it('keeps what the old words were: a link whose whole text is replaced is still a link', async () => {
    const bench = ednaTextBench(
      fullTextProfile(),
      '<p>tea and <a href="https://example.com/">tea</a> and <strong>tea</strong></p>',
    );
    await bench.use('findReplace.all', { find: 'tea', with: 'coffee' });
    expect(bench.html()).toBe(
      '<p>coffee and <a href="https://example.com/">coffee</a> and <strong>coffee</strong></p>',
    );
    await bench.use('findReplace', { find: 'coffee', with: '' });
    await bench.use('findReplace.one', { find: 'coffee', with: 'milk' });
    expect(bench.html()).toContain('<p>milk and <a href="https://example.com/">coffee</a>');
    bench.destroy();
  });
});
