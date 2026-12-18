import { buildPage } from '../../../testing/build';
import { inlineStyles } from './inline';
import {
  countWith,
  dropLook,
  hasOwnLook,
  lookOf,
  looksOf,
  makeLook,
  setLook,
  updateLook,
} from './looks';
import { settingsOf } from './settings';
import { pageSetup } from './setup';

const PAGE =
  '<section id="s1"><h2 id="a" style="color: #b91c1c; font-size: 30px; margin-top: 8px; width: 300px">A</h2></section>' +
  '<section id="s2"><h2 id="b" style="color: #0f172a">B</h2></section>' +
  '<section id="s3"><h2 id="c">C</h2></section>';
const setting = (id: string) => settingsOf(pageSetup()).find((each) => each.id === id)!;

describe('a look that things share', () => {
  it('is made of how one thing looks, and takes neither its place nor its size', () => {
    const stage = buildPage(PAGE);
    const a = stage.byId('a');
    expect(looksOf(stage)).toEqual([]);
    expect(makeLook(stage, a, '  Big   title ')).toBeUndefined();
    expect(looksOf(stage)).toEqual([{ id: 'edna-look-big-title', name: 'Big title' }]);
    expect(lookOf(a)).toBe('edna-look-big-title');
    // The look has the letters and the colour; the thing keeps where it stands and how wide it is.
    expect(stage.own(a, 0)).toEqual({ 'margin-top': '8px', width: '300px' });
    expect(stage.style(a, 0)).toMatchObject({
      color: '#b91c1c',
      'font-size': '30px',
      width: '300px',
    });
    const { html, css } = stage.save();
    expect(html).toContain('<h2 id="a" class="edna-look-big-title">');
    expect(css).toContain(
      '.edna-look-big-title{--edna-look:"Big title";color:#b91c1c;font-size:30px;}',
    );
  });

  it('refuses a name it cannot keep, and one that is taken', () => {
    const stage = buildPage(PAGE);
    expect(makeLook(stage, stage.byId('a'), ' <>;" ')).toBe('page.say.lookName');
    makeLook(stage, stage.byId('a'), 'Title');
    expect(makeLook(stage, stage.byId('b'), 'title')).toBe('page.say.lookTaken');
    // A name with no plain letters still gets a class, and keeps its name.
    expect(makeLook(stage, stage.byId('b'), 'タイトル')).toBeUndefined();
    expect(makeLook(stage, stage.byId('c'), 'Título')).toBeUndefined();
    expect(looksOf(stage)).toEqual([
      { id: 'edna-look-title', name: 'Title' },
      { id: 'edna-look-titulo', name: 'Título' },
      { id: 'edna-look-look', name: 'タイトル' },
    ]);
  });

  it('is given to another thing, which then looks the same', () => {
    const stage = buildPage(PAGE);
    makeLook(stage, stage.byId('a'), 'Title');
    const b = stage.byId('b');
    setLook(stage, b, 'edna-look-title');
    // What it had of its own for the same things is gone: it would have won over the look.
    expect(stage.own(b, 0)).toEqual({});
    expect(stage.style(b, 0)).toEqual({ color: '#b91c1c', 'font-size': '30px' });
    expect(countWith(stage, 'edna-look-title')).toBe(2);
    setLook(stage, b, '');
    expect(lookOf(b)).toBe('');
    expect(stage.style(b, 0)).toEqual({});
  });

  it('changes every thing that has it, when it is made as one of them is now', () => {
    const stage = buildPage(PAGE);
    const [a, b] = [stage.byId('a'), stage.byId('b')];
    makeLook(stage, a, 'Title');
    setLook(stage, b, 'edna-look-title');
    expect(hasOwnLook(stage, b)).toBe(false);
    // One of them differs, and only that one.
    stage.setStyle(b, { color: '#15803d' }, 0);
    stage.setStyle(b, { 'font-size': '22px' }, 2);
    expect(hasOwnLook(stage, b)).toBe(true);
    expect(stage.style(a, 2)).toMatchObject({ color: '#b91c1c', 'font-size': '30px' });
    updateLook(stage, b);
    expect(hasOwnLook(stage, b)).toBe(false);
    expect(stage.style(a, 0)).toMatchObject({ color: '#15803d', 'font-size': '30px' });
    expect(stage.style(a, 2)).toMatchObject({ color: '#15803d', 'font-size': '22px' });
    expect(stage.save().css).toMatch(
      /@media \(max-width: ?575px\)\{\.edna-look-title\{font-size:22px;\}\}/,
    );
  });

  it('ends with every thing looking as it did, each on its own', () => {
    const stage = buildPage(PAGE);
    const [a, b] = [stage.byId('a'), stage.byId('b')];
    makeLook(stage, a, 'Title');
    setLook(stage, b, 'edna-look-title');
    stage.setRuleStyle('.edna-look-title', { color: '#1d4ed8' }, 2);
    // Its own colour wins over the look at every width, the narrow one too.
    stage.setStyle(b, { color: '#15803d' }, 0);
    const before = [0, 1, 2].map((at) => [stage.style(a, at), stage.style(b, at)]);
    dropLook(stage, 'edna-look-title');
    expect(looksOf(stage)).toEqual([]);
    expect(lookOf(a) + lookOf(b)).toBe('');
    expect([0, 1, 2].map((at) => [stage.style(a, at), stage.style(b, at)])).toEqual(before);
    expect(stage.style(b, 2)['color']).toBe('#15803d');
    expect(stage.style(a, 2)['color']).toBe('#1d4ed8');
    expect(stage.save().css).not.toContain('edna-look');
  });

  it('is made from a thing that has a look already, with what that one says', () => {
    const stage = buildPage(PAGE);
    const a = stage.byId('a');
    makeLook(stage, a, 'Title');
    stage.setStyle(a, { color: '#15803d' }, 0);
    makeLook(stage, a, 'Green title');
    expect(lookOf(a)).toBe('edna-look-green-title');
    expect(stage.style(a, 0)).toMatchObject({ color: '#15803d', 'font-size': '30px' });
    expect(stage.ruleStyle('.edna-look-title', 0)).toMatchObject({ color: '#b91c1c' });
  });

  it('is undone as one step', () => {
    const stage = buildPage(PAGE);
    const a = stage.byId('a');
    stage.edit(() => makeLook(stage, a, 'Title'));
    expect(lookOf(a)).toBe('edna-look-title');
    stage.undo();
    expect(lookOf(stage.byId('a'))).toBe('');
    expect(stage.own(stage.byId('a'), 0)).toMatchObject({ color: '#b91c1c', 'font-size': '30px' });
    expect(looksOf(stage)).toEqual([]);
  });

  it('comes back with the page: from its project, and from its HTML and CSS', () => {
    const first = buildPage(PAGE);
    makeLook(first, first.byId('a'), 'Big title');
    setLook(first, first.byId('b'), 'edna-look-big-title');
    const saved = first.save();
    const again = buildPage(saved);
    expect(looksOf(again)).toEqual([{ id: 'edna-look-big-title', name: 'Big title' }]);
    expect(again.style(again.byId('b'), 0)).toMatchObject({ color: '#b91c1c' });
    expect(again.save().css).toBe(saved.css);
  });

  it('is in the settings of a thing: to choose, to make, to change and to end', () => {
    const stage = buildPage(PAGE);
    const [a, b] = [stage.byId('a'), stage.byId('b')];
    // Nothing to choose from on a page with no looks.
    expect(setting('sharedLook').fits(stage, a)).toBe(false);
    expect(setting('lookNew').fits(stage, a)).toBe(true);
    expect(setting('lookNew').fits(stage, stage.page)).toBe(false);
    expect(setting('lookNew').write!(stage, a, '')).toBeUndefined();
    expect(setting('lookNew').write!(stage, a, 'Title')).toBeUndefined();
    expect(setting('sharedLook').optionsOf!(stage, b)).toEqual([
      { value: 'edna-look-title', label: 'Title' },
    ]);
    setting('sharedLook').write!(stage, b, 'edna-look-title');
    expect(setting('sharedLook').read!(stage, b)).toBe('edna-look-title');
    expect(setting('lookUpdate').fits(stage, b)).toBe(false);
    stage.setStyle(b, { color: '#15803d' }, 0);
    expect(setting('lookUpdate').fits(stage, b)).toBe(true);
    setting('lookUpdate').write!(stage, b, 'yes');
    expect(stage.style(a, 0)['color']).toBe('#15803d');
    setting('lookStop').write!(stage, a, 'yes');
    expect(setting('lookStop').fits(stage, a)).toBe(false);
    expect(stage.style(b, 0)['color']).toBe('#15803d');
  });

  it('is written on each thing for a mail program, without the name the builder keeps', () => {
    const stage = buildPage(PAGE);
    makeLook(stage, stage.byId('a'), 'Title');
    const mail = inlineStyles(stage.save());
    expect(mail).not.toContain('--edna-look');
    expect(mail).toMatch(
      /<h2 id="a" class="edna-look-title" style="[^"]*color: #b91c1c; font-size: 30px/,
    );
  });
});
