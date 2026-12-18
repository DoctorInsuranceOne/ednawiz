import { type EdnaTextBench, ednaTextBench } from 'ednawiz/testing';
import {
  type EdnaComment,
  type EdnaNewComment,
  type EdnaTextProfile,
  acceptChanges,
  changes,
  cleanText,
  comments,
  fullTextProfile,
  rejectChanges,
  withParts,
  withoutComments,
} from '../public-api';
import { textTools } from './engine';

/** The HTML without the time of each change, which is now. */
const plain = (html: string) => html.replace(/ datetime="[^"]*"/g, '');
/** Takes out the letter before the cursor, as Backspace does in a browser. */
const backspace = (bench: EdnaTextBench) => {
  const { from } = bench.editor.state.selection;
  bench.editor.view.dispatch(bench.editor.state.tr.delete(from - 1, from));
};

describe('changes that are kept track of', () => {
  const profile: EdnaTextProfile = withParts(fullTextProfile(), changes({ author: () => 'Ana' }));
  const TEXT = '<p>The garden opens at nine.</p>';

  it('mark what is typed as added, with who and when', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('garden', 'after').type(' gate');
    const html = bench.html();
    expect(plain(html)).toBe('<p>The garden<ins data-by="Ana"> gate</ins> opens at nine.</p>');
    expect(html).toMatch(/<ins data-by="Ana" datetime="\d{4}-\d\d-\d\dT[\d:.]+Z">/);
    bench.destroy();
  });

  it('keep what is taken out, marked, and let Backspace go on to the left of it', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('garden', 'after');
    backspace(bench);
    backspace(bench);
    expect(plain(bench.html())).toBe('<p>The gard<del data-by="Ana">en</del> opens at nine.</p>');
    bench.destroy();
  });

  it('show words put in the place of others as taken out and added', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('nine').type('ten');
    expect(plain(bench.html())).toBe(
      '<p>The garden opens at <del data-by="Ana">nine</del><ins data-by="Ana">ten</ins>.</p>',
    );
    bench.destroy();
  });

  it('make one change of what is typed letter by letter', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('garden', 'after').type('s').type('!').type('?');
    expect(plain(bench.html())).toBe(
      '<p>The garden<ins data-by="Ana">s!?</ins> opens at nine.</p>',
    );
    expect(bench.html().match(/datetime=/g)?.length).toBe(1);
    bench.destroy();
  });

  it('simply forget words that were added and taken out again', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('garden', 'after').type('s');
    backspace(bench);
    expect(bench.html()).toBe(TEXT);
    bench.destroy();
  });

  it('are accepted or taken back one at a time, with the cursor in one', async () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('nine').type('ten');
    const tools = textTools(profile);
    const accept = tools.find(({ id }) => id === 'changeAccept')!;
    expect(accept.beside?.(bench.find('en.', 'before').editor)?.tagName).toBe('INS');
    await bench.use('changeAccept');
    expect(plain(bench.html())).toBe(
      '<p>The garden opens at <del data-by="Ana">nine</del>ten.</p>',
    );
    await bench.find('ine', 'before').use('changeReject');
    expect(bench.html()).toBe('<p>The garden opens at nineten.</p>');
    expect(accept.beside?.(bench.editor)).toBeNull();
    bench.destroy();
  });

  it('are accepted or taken back all at once', async () => {
    const changed = () => {
      const bench = ednaTextBench(profile, TEXT);
      bench.find('nine').type('ten');
      bench.find('The', 'after').type(' old');
      return bench;
    };
    const accepted = changed();
    await accepted.use('changesAccept');
    expect(accepted.html()).toBe('<p>The old garden opens at ten.</p>');
    accepted.destroy();
    const rejected = changed();
    await rejected.use('changesReject');
    expect(rejected.html()).toBe(TEXT);
    rejected.destroy();
  });

  it('stop being marked when keeping track is switched off, and what is there stays', async () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('garden', 'after').type('s');
    expect(bench.active('changesTrack')).toBe(true);
    await bench.use('changesTrack');
    bench.find('nine').type('ten');
    expect(plain(bench.html())).toBe('<p>The garden<ins data-by="Ana">s</ins> opens at ten.</p>');
    bench.destroy();
  });

  it('are undone with the writing they belong to, in one step', () => {
    const bench = ednaTextBench(profile, TEXT);
    bench.find('nine').type('ten');
    bench.editor.commands.undo();
    expect(bench.html()).toBe(TEXT);
    bench.destroy();
  });

  it('are read from a text that has them, and can be settled without an editor', () => {
    const html =
      '<p>The <del data-by="Ana" datetime="2026-05-03T10:00:00.000Z">old </del>garden<ins>s</ins> open.</p>';
    expect(cleanText(profile, html)).toBe(html);
    expect(acceptChanges(html)).toBe('<p>The gardens open.</p>');
    expect(rejectChanges(html)).toBe('<p>The old garden open.</p>');
    // A profile without the part reads what was taken out as words that are struck through.
    expect(cleanText(fullTextProfile(), html)).toBe('<p>The <s>old </s>gardens open.</p>');
  });

  it('start switched off when the app says so', () => {
    const quiet = withParts(fullTextProfile(), changes({ tracking: false }));
    const bench = ednaTextBench(quiet, TEXT);
    bench.find('nine').type('ten');
    expect(bench.html()).toBe('<p>The garden opens at ten.</p>');
    bench.destroy();
  });
});

describe('comments', () => {
  const TEXT = '<p>The garden opens at nine.</p>';
  const setup = () => {
    const kept: EdnaComment[] = [];
    const told: EdnaNewComment[] = [];
    const done: string[][] = [];
    const profile = withParts(
      fullTextProfile(),
      comments({
        list: () => kept,
        added: (comment) => {
          told.push(comment);
          kept.push({ id: comment.id, text: comment.text, from: 'Ana, 3 May' });
        },
        resolved: (ids) => done.push([...ids]),
      }),
      changes(),
    );
    return { kept, told, done, profile, bench: ednaTextBench(profile, TEXT) };
  };

  it('mark the words they are about, and the app is told what was said', async () => {
    const { bench, told } = setup();
    expect(
      await bench.find('nine').use('comment', { text: 'Is it not ten on Sundays?' }),
    ).toBeNull();
    const [comment] = told;
    expect(comment).toEqual({ id: comment!.id, text: 'Is it not ten on Sundays?', about: 'nine' });
    // Nothing of what was said is in the HTML, and a comment is no change to the text.
    expect(bench.html()).toBe(
      `<p>The garden opens at <span data-comment="${comment!.id}">nine</span>.</p>`,
    );
    bench.destroy();
  });

  it('need words to be about, and something to say', async () => {
    const { bench, told } = setup();
    expect(await bench.find('nine', 'after').use('comment', { text: 'x' })).toBe(
      'Select the words the comment is about.',
    );
    expect(await bench.find('nine').use('comment', { text: ' ' })).toBe(
      'Write what you want to say.',
    );
    expect(told).toEqual([]);
    bench.destroy();
  });

  it('are read where the cursor is, answered, and taken off when they are dealt with', async () => {
    const { bench, told, done, profile } = setup();
    await bench.find('nine').use('comment', { text: 'Ten on Sundays?' });
    const list = textTools(profile).find(({ id }) => id === 'commentsHere')!;
    bench.find('ine', 'before');
    expect(list.beside?.(bench.editor)?.getAttribute('data-comment')).toBe(told[0]!.id);
    expect(list.kind === 'list' && list.items(bench.editor)).toEqual([
      { id: told[0]!.id, label: 'Ten on Sundays?', note: 'Ana, 3 May' },
    ]);
    await bench.use('commentAnswer', { text: 'Yes, from May.' });
    expect(told[1]).toEqual({
      id: told[1]!.id,
      text: 'Yes, from May.',
      about: 'nine',
      answers: told[0]!.id,
    });
    expect(bench.html()).toContain(`data-comment="${told[0]!.id} ${told[1]!.id}"`);
    expect(list.kind === 'list' && list.items(bench.find('ine', 'before').editor).length).toBe(2);
    await bench.use('commentDone');
    expect(bench.html()).toBe(TEXT);
    expect(done).toEqual([[told[0]!.id, told[1]!.id]]);
    expect(list.beside?.(bench.editor)).toBeNull();
    bench.destroy();
  });

  it('keep their place when the words get other looks, and say when the app has one no more', async () => {
    const { bench, kept, profile } = setup();
    await bench.find('garden opens').use('comment', { text: 'Which garden?' });
    await bench.find('garden').use('bold');
    expect(bench.html()).toMatch(
      /<span data-comment="[^"]+"><strong>garden<\/strong> opens<\/span>|<strong><span data-comment="[^"]+">garden<\/span><\/strong><span data-comment="[^"]+"> opens<\/span>/,
    );
    kept.length = 0;
    const list = textTools(profile).find(({ id }) => id === 'commentsHere')!;
    const items = list.kind === 'list' ? list.items(bench.find('opens', 'before').editor) : [];
    expect(items.map(({ label }) => label)).toEqual(['A comment that is no longer kept']);
    bench.destroy();
  });

  it('are taken off the HTML that is shown to readers', () => {
    const html =
      '<p>The <span data-comment="a b">garden <strong>opens</strong></span> at nine.</p>';
    expect(withoutComments(html)).toBe('<p>The garden <strong>opens</strong> at nine.</p>');
    expect(cleanText(fullTextProfile(), html)).toBe(
      '<p>The garden <strong>opens</strong> at nine.</p>',
    );
  });
});

describe('find and replace in a text whose changes are kept track of', () => {
  it('marks each place as a change, and does not find the words it took out again', async () => {
    const bench = ednaTextBench(
      withParts(fullTextProfile(), changes({ author: () => 'Ana' })),
      '<p>the gate and the mill</p>',
    );
    expect(await bench.use('findReplace.all', { find: 'the', with: 'our' })).toContain('2');
    const once = plain(bench.html());
    expect(once).toBe(
      '<p><del data-by="Ana">the</del><ins data-by="Ana">our</ins> gate and <del data-by="Ana">the</del><ins data-by="Ana">our</ins> mill</p>',
    );
    // Pressed again, there is nothing left to replace.
    await bench.use('findReplace.all', { find: 'the', with: 'our' });
    expect(plain(bench.html())).toBe(once);
    expect(acceptChanges(bench.html())).toBe('<p>our gate and our mill</p>');
    bench.destroy();
  });
});
