import { ednaTextBench } from 'ednawiz/testing';
import {
  type EdnaTextProfile,
  changes,
  ednaWordList,
  fullTextProfile,
  spelling,
  withParts,
} from '../public-api';

const english = ednaWordList(
  "the\ngarden\ngardens\nopens\nat\nnine\ncome\nearly\nis\nit\nnarrow\npath\nby\npond\nTuesday\nco-op\ndon’t\ndon't",
);
const learned: string[] = [];
const profile: EdnaTextProfile = withParts(
  fullTextProfile(),
  spelling({ dictionaries: [english], known: ['Hidcote'], learned: (word) => learned.push(word) }),
);

const marked = (html: string, with_ = profile) => {
  const bench = ednaTextBench(with_, html);
  // The cursor is put where it touches no word.
  bench.editor.commands.setTextSelection(1);
  const words = Array.from(
    bench.editor.view.dom.querySelectorAll('.edna-misspelled'),
    (each) => each.textContent,
  );
  bench.destroy();
  return words;
};

describe('a list of words', () => {
  it('knows a word as it is listed, with a capital at the start of a sentence, and in capitals', () => {
    for (const word of ['garden', 'Garden', 'GARDEN', 'Tuesday', 'co-op', 'don’t']) {
      expect(english.has(word)).toBe(true);
    }
    for (const word of ['gardn', 'tuesday', 'gARDEN', '']) expect(english.has(word)).toBe(false);
  });

  it('offers the words that are a slip or two away, written as the word was', () => {
    expect(english.suggest!('gardn')).toEqual(['garden']);
    expect(english.suggest!('Gadren')).toEqual(['Garden']);
    expect(english.suggest!('nien')).toContain('nine');
    expect(english.suggest!('gadrns')).toContain('gardens'); // two slips
    expect(english.suggest!('xyzzy')).toEqual([]);
    expect(english.suggest!('garden')).not.toContain('garden');
  });

  it('is made from a text with a word on each line too', () => {
    const list = ednaWordList(['jardín', 'abre']);
    expect(list.has('Jardín')).toBe(true);
    expect(list.suggest!('jardin')).toEqual(['jardín']);
  });
});

describe('the spelling checker', () => {
  it('underlines the words that are not right, and nothing of the HTML changes', () => {
    const html = '<p>The gardn opens at nien. Come erly.</p>';
    expect(marked(html)).toEqual(['gardn', 'nien', 'erly']);
    const bench = ednaTextBench(profile, html);
    expect(bench.html()).toBe(html);
    expect(bench.editor.view.dom.getAttribute('spellcheck')).toBe('false');
    bench.destroy();
  });

  it('leaves alone what is not prose: code, addresses, words with digits, and words it was taught', () => {
    expect(
      marked(
        '<p>Hidcote <code>xqzt</code> <a href="https://exmpl.test/pth">https://exmpl.test/pth</a> A4 3rd ana@exmpl.test</p><pre><code>wrng wrds</code></pre>',
      ),
    ).toEqual([]);
    // A word with some of its letters in bold is one word: right as a whole, or wrong as a whole.
    expect(marked('<p>The <strong>gar</strong>den co-op don’t</p>')).toEqual([]);
    expect(marked('<p>The <strong>gar</strong>dn</p>')).toEqual(['gar', 'dn']);
  });

  it('does not mark the word that is still being typed', () => {
    const bench = ednaTextBench(profile, '<p>The</p>');
    bench.find('The', 'after').type(' gardn');
    const page = bench.editor.view.dom;
    expect(page.querySelector('.edna-misspelled')).toBeNull();
    bench.type(' ');
    expect(page.querySelector('.edna-misspelled')?.textContent).toBe('gardn');
    bench.destroy();
  });

  it('offers other words for the one the cursor is in, and puts the chosen one in its place', async () => {
    const bench = ednaTextBench(profile, '<p>The gardn opens</p>');
    const fix = bench.find('ardn', 'before');
    const tools = (await import('./engine')).textTools(profile);
    const list = tools.find(({ id }) => id === 'spellingFix')!;
    expect(list.beside?.(bench.editor)?.textContent).toBe('gardn');
    expect(list.kind === 'list' && list.items(bench.editor)).toEqual([
      { id: 'garden', label: 'garden' },
    ]);
    await fix.use('spellingFix', 'garden');
    expect(bench.html()).toBe('<p>The garden opens</p>');
    // With the cursor in a word that is right there is nothing to offer.
    expect(list.beside?.(bench.find('opens', 'before').editor)).toBeNull();
    bench.destroy();
  });

  it('learns a word the person says is right, and tells the app', async () => {
    const bench = ednaTextBench(profile, '<p>The Kiftsgate path and the Kiftsgate pond</p>');
    const page = bench.editor.view.dom;
    expect(page.querySelectorAll('.edna-misspelled').length).toBe(3); // and
    await bench.find('Kiftsgate', 'before').use('spellingLearn');
    expect(learned).toEqual(['Kiftsgate']);
    expect(
      Array.from(page.querySelectorAll('.edna-misspelled'), (each) => each.textContent),
    ).toEqual(['and']);
    bench.destroy();
  });

  it('can be switched off and on again', async () => {
    const bench = ednaTextBench(profile, '<p>The gardn</p>');
    bench.editor.commands.setTextSelection(1);
    const page = bench.editor.view.dom;
    expect(bench.active('spelling')).toBe(true);
    await bench.use('spelling');
    expect(page.querySelector('.edna-misspelled')).toBeNull();
    await bench.use('spelling');
    expect(page.querySelector('.edna-misspelled')).not.toBeNull();
    bench.destroy();
  });

  it('takes a word that any of its dictionaries has', () => {
    const both = withParts(
      fullTextProfile(),
      spelling({ dictionaries: [english, ednaWordList(['el', 'jardín'])] }),
    );
    expect(marked('<p>The garden, el jardín, le jardin</p>', both)).toEqual(['le', 'jardin']);
  });

  it('reads a file of words with one on each line, or with spaces between them', () => {
    for (const file of ['garden\ngate\r\n\nmill', '  garden gate\n   mill ']) {
      const list = ednaWordList(file);
      expect(['garden', 'gate', 'mill', 'Garden', 'GATE'].every((word) => list.has(word))).toBe(
        true,
      );
      expect(list.has('garden gate')).toBe(false);
      expect(list.suggest!('gardn')).toEqual(['garden']);
    }
  });

  it('does not read what was taken out and waits to be accepted', () => {
    const reviewed = withParts(profile, changes());
    // 'opens' was taken out and 'is' put in, with nothing between them: that is not the word 'opensis'.
    expect(marked('<p>the path <del>opens</del><ins>is</ins> today</p>', reviewed)).toEqual([
      'today',
    ]);
    // 'gar den' with its space taken out is 'garden'. 'gardn' is wrong, and is marked as one word, drawn
    // in three pieces: before, on and after the letter that was taken out.
    expect(
      marked('<p>the gar<del> </del>den and the gard<del>e</del>n</p>', reviewed).join('|'),
    ).toBe('and|gard|e|n');
  });
});
