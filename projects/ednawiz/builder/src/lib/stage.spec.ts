import { type TestStage, buildPage, outline } from '../../../testing/build';
import { free, isFree, layer, lineUp, put, unfree } from './free';
import { targetAt } from './landing';
import { columnsOf, inLine, land, removeColumn, setColumns, sideBySide, step } from './layout';
import type { EdnaPage } from './page';
import { type EdnaKind, columnOf, thing } from './things';

const line = (text: string) => ({ ...thing('line', 'p', {}, []), html: text, things: undefined });

/** The rules of a stylesheet, whatever their order among those of the same width. */
const rules = (css = '') => css.split('}').sort();

describe('a page', () => {
  it('reads sections, columns and what is in them', () => {
    const stage = buildPage(
      `<section id="s"><div id="in"><h1 id="h">Hello</h1><div id="cols" style="display:grid;grid-template-columns:2fr 1fr"><div id="a"><p>One</p><p>Two</p></div><div id="b"><img id="pic" src="a.png"></div></div><a id="go" href="/go" style="display:inline-block">Go</a></div></section>`,
    );
    expect(outline(stage)).toBe(
      'section #s\n inside #in\n  line Hello\n  columns #cols\n   column #a\n    text\n   column #b\n    picture #pic\n  button #go\n',
    );
  });

  it('gives back the same HTML, with the styles apart', () => {
    const stage = buildPage(
      '<section id="s" style="padding:10px"><div id="in" style="display:flex"><p id="p" style="color:#ff0000">Hi <b>you</b></p></div></section>',
    );
    const { html, css } = stage.save();
    expect(html).toMatch(
      /^<div id="\w+"><section id="s"><div id="in"><p id="p">Hi <b>you<\/b><\/p><\/div><\/section><\/div>$/,
    );
    expect(css).toContain('#p{color:#ff0000;}');
    expect(css).toContain('padding-left:10px');
  });

  it('puts what stands loose in a section', () => {
    const stage = buildPage('Hello <b>you</b><h2>Title</h2><ul><li>One</li></ul>');
    // Words, a heading and a list that follow each other are one text.
    expect(outline(stage)).toMatch(/^section.*\n inside.*\n {2}text\n$/);
    expect(stage.html(stage.inner(stage.insideOf(stage.inner(stage.page)[0]!))[0]!)).toBe(
      '<p>Hello <b>you</b></p><h2>Title</h2><ul><li>One</li></ul>',
    );
  });

  it('opens its own project, and its own HTML and CSS without it', () => {
    const first = buildPage('<section id="s"><div id="in"></div></section>');
    first.edit(() => {
      const columns = land(first, columnsOf([columnOf([line('A')]), columnOf([line('B')])]), {
        into: first.byId('in'),
        at: 0,
      });
      first.setStyle(columns, { gap: '10px' }, 1);
      first.setStyle(first.page, { color: '#123456' }, 0);
    });
    const page = JSON.parse(JSON.stringify(first.save())) as EdnaPage;
    const again = buildPage(page);
    expect(outline(again)).toBe(outline(first));
    expect(again.save()).toEqual(first.save());

    const read = buildPage({ html: page.html, css: page.css });
    expect(outline(read)).toBe(outline(first));
    expect(read.save().html).toBe(page.html);
    expect(rules(read.save().css)).toEqual(rules(page.css));
  });

  it('believes the HTML when something else changed it since', () => {
    const page = buildPage(
      '<section id="s"><div id="in" style="display:flex"><p>Old</p></div></section>',
    ).save();
    const changed = { ...page, html: page.html.replace('Old', 'New') };
    expect(buildPage(changed).save().html).toContain('New');
  });
});

describe('the history', () => {
  it('takes back a whole step, with its styles', () => {
    const stage = buildPage(
      '<section id="s"><div id="in" style="display:flex"><p id="a">A</p><p id="b">B</p></div></section>',
    );
    const before = stage.save();
    stage.edit(() =>
      land(stage, stage.byId('b'), {
        into: stage.byId('in'),
        at: 0,
        beside: { thing: stage.byId('a'), side: 'right' },
      }),
    );
    const after = stage.save();
    expect(outline(stage)).toContain('columns');
    expect(after.css).toContain('grid-template-columns');
    stage.undo();
    expect(stage.save().html).toBe(before.html);
    expect(stage.save().css).toBe(before.css);
    stage.redo();
    expect(stage.save().html).toBe(after.html);
    expect(stage.save().css).toBe(after.css);
  });

  it('brings back a thing that was taken away with its styles', () => {
    const stage = buildPage(
      '<section id="s"><div id="in" style="display:flex"><p id="a" style="color:#ff0000">A</p></div></section>',
    );
    const before = stage.save();
    stage.edit(() => stage.remove(stage.byId('a')));
    expect(stage.save().css).not.toContain('#ff0000');
    stage.undo();
    expect(stage.save().html).toBe(before.html);
    expect(stage.save().css).toBe(before.css);
  });
});

describe('columns', () => {
  const page =
    '<section id="s"><div id="in" style="display:flex"><p id="a">A</p><p id="b">B</p><p id="c">C</p></div></section>';

  it('are made by dropping one thing beside another', () => {
    const stage = buildPage(page);
    land(stage, stage.byId('c'), {
      into: stage.byId('in'),
      at: 0,
      beside: { thing: stage.byId('a'), side: 'left' },
    });
    expect(outline(stage)).toMatch(
      /columns.*\n {3}column.*\n {4}line C\n {3}column.*\n {4}line A\n {2}line B/,
    );
    const columns = stage.byId('a').parent()!.parent()!;
    expect(sideBySide(stage, columns, 0)).toBe(2);
    expect(sideBySide(stage, columns, 1)).toBe(2);
    expect(sideBySide(stage, columns, 2)).toBe(1); // a phone
  });

  it('take one more, and go away when they are emptied', () => {
    const stage = buildPage(page);
    const inside = stage.byId('in');
    land(stage, stage.byId('b'), {
      into: inside,
      at: 0,
      beside: { thing: stage.byId('a'), side: 'right' },
    });
    const columns = stage.byId('a').parent()!.parent()!;
    land(stage, stage.byId('c'), { into: columns, at: 1, column: true });
    expect(outline(stage)).toMatch(/line A\n.*column.*\n.*line C\n.*column.*\n.*line B/);
    expect(stage.own(columns, 0)['grid-template-columns']).toBe(
      'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)',
    );
    expect(stage.own(columns, 2)['grid-template-columns']).toBe('minmax(0, 1fr)');

    land(stage, stage.byId('c'), { into: inside, at: 1 });
    expect(sideBySide(stage, columns, 0)).toBe(2);
    land(stage, stage.byId('b'), { into: inside, at: 1 });
    expect(outline(stage)).toBe('section #s\n inside #in\n  line A\n  line B\n  line C\n');
  });

  it('keep everything when there are fewer of them', () => {
    const stage = buildPage('<section id="s"><div id="in"></div></section>');
    const columns = land(
      stage,
      columnsOf([columnOf([line('A')]), columnOf([line('B')]), columnOf([line('C')])]),
      { into: stage.byId('in'), at: 0 },
    );
    setColumns(stage, columns, 2);
    expect(outline(stage)).toMatch(/line A\n.*column.*\n.*line B\n.*line C/);
    setColumns(stage, columns, 4);
    expect(stage.inner(columns)).toHaveLength(4);
    removeColumn(stage, stage.inner(columns)[0]!);
    expect(outline(stage)).not.toContain('line A');
  });

  it('change places with their widths', () => {
    const stage = buildPage(
      '<section id="s"><div id="in"><div id="cols" style="display:grid;grid-template-columns:2fr 1fr"><div id="a"><p>A</p></div><div id="b"><p>B</p></div></div></div></section>',
    );
    step(stage, stage.byId('a'), 1);
    expect(outline(stage)).toMatch(/line B\n.*#a\n.*line A/);
    expect(stage.own(stage.byId('cols'))['grid-template-columns']).toBe(
      'minmax(0, 1fr) minmax(0, 2fr)',
    );
  });
});

describe('each width by itself', () => {
  const page =
    '<section id="s"><div id="in" style="display:flex;flex-direction:column"><div id="cols" style="display:grid;grid-template-columns:1fr 1fr"><div id="a" style="display:flex"><p id="one">One</p><p id="two">Two</p></div><div id="b" style="display:flex"><img id="pic" src="a.png" style="width:100%"></div></div></div></section>';
  const wide = (stage: TestStage) => stage.save().css!.split('@media')[0];

  it('has its own order, and leaves the others as they were', () => {
    const stage = buildPage(page);
    const before = { html: stage.save().html, css: wide(stage) };
    stage.at.set(2);
    step(stage, stage.byId('b'), -1);
    expect(inLine(stage, stage.byId('cols')).map((each) => each.getId())).toEqual(['b', 'a']);
    expect({ html: stage.save().html, css: wide(stage) }).toEqual(before);
    expect(inLine(stage, stage.byId('cols'), 0).map((each) => each.getId())).toEqual(['a', 'b']);
    // Back where it was, nothing is left of it.
    step(stage, stage.byId('b'), 1);
    expect(stage.save().css).not.toContain('order:');
  });

  it('gives something new its place in every order', () => {
    const stage = buildPage(page);
    const ids = () => inLine(stage, stage.byId('a'), 2).map((each) => String(each.get('content')));
    stage.at.set(2);
    step(stage, stage.byId('two'), -1);
    expect(ids()).toEqual(['Two', 'One']);
    stage.at.set(0);
    land(stage, line('New'), { into: stage.byId('a'), at: 1 });
    expect(ids()).toEqual(['Two', 'One', 'New']);
  });

  it('frees something on a phone without touching the desktop', () => {
    const stage = buildPage(page);
    stage.boxes.set('in', { left: 20, top: 100, width: 300, height: 500 });
    stage.boxes.set('pic', { left: 50, top: 220, width: 150, height: 90 });
    const before = { html: stage.save().html, css: wide(stage) };
    stage.at.set(2);
    free(stage, stage.byId('pic'));
    expect(stage.own(stage.byId('pic'), 2)).toMatchObject({
      position: 'absolute',
      left: '10%',
      top: '120px',
      width: '50%',
    });
    expect(stage.own(stage.byId('in'), 2)['min-height']).toBe('500px');
    expect({ html: stage.save().html, css: wide(stage) }).toEqual(before);
    unfree(stage, stage.byId('pic'));
    expect(isFree(stage, stage.byId('pic'))).toBe(false);
    expect(stage.own(stage.byId('pic'), 2)).toEqual({});
  });

  it('puts what is free on a desktop back in line on a phone, as it was', () => {
    const stage = buildPage(page);
    stage.boxes.set('in', { left: 0, top: 0, width: 1000, height: 400 });
    stage.boxes.set('pic', { left: 600, top: 40, width: 400, height: 200 });
    const before = stage.save();
    const picture = stage.byId('pic');
    free(stage, picture);
    expect(stage.style(picture, 1)).toMatchObject({
      position: 'absolute',
      left: '60%',
      width: '40%',
    });
    expect(stage.style(picture, 2)).toMatchObject({ position: 'static', width: '100%' });
    expect(stage.save().html).toBe(before.html);
    put(stage, picture, { left: 100, top: 500, height: 200 });
    expect(stage.style(stage.byId('in'))['min-height']).toBe('700px');
    expect(stage.style(stage.byId('in'), 2)['min-height']).toBe('0px');
    unfree(stage, picture);
    expect(stage.own(picture, 0)).toEqual({ width: '100%' });
    expect(stage.own(picture, 2)).toEqual({});
  });

  it('keeps what was placed freely when its column is taken away', () => {
    const stage = buildPage(page);
    free(stage, stage.byId('pic'), { left: 10, top: 10, width: 100, height: 50 });
    removeColumn(stage, stage.byId('b'));
    expect(outline(stage)).toBe(
      'section #s\n inside #in\n  line One\n  line Two\n  picture #pic\n',
    );
    expect(isFree(stage, stage.byId('pic'))).toBe(true);
  });
});

describe('what is free', () => {
  it('goes in front of the others and behind them', () => {
    const stage = buildPage(
      '<section id="s"><div id="in" style="display:flex"><p id="a" style="position:absolute">A</p><p id="b" style="position:absolute">B</p></div></section>',
    );
    layer(stage, stage.byId('a'), 'front');
    expect(stage.own(stage.byId('a'))['z-index']).toBe('1');
    layer(stage, stage.byId('b'), 'front');
    expect(stage.own(stage.byId('b'))['z-index']).toBe('2');
    layer(stage, stage.byId('b'), 'back');
    expect(stage.own(stage.byId('b'))['z-index']).toBe('-1');
  });

  it('is lined up with what is near, and not with what is far', () => {
    const other = { left: 100, top: 100, width: 200, height: 50 };
    const near = lineUp({ left: 97, top: 300, width: 80, height: 20 }, [other]);
    expect(near).toMatchObject({ x: 3, y: 0 });
    expect(near.guides).toEqual([{ axis: 'x', at: 100, from: 100, to: 320 }]);
    const middle = lineUp({ left: 163, top: 300, width: 80, height: 20 }, [other]);
    expect(middle.x).toBe(-3); // middle on middle
    expect(lineUp({ left: 400, top: 300, width: 80, height: 20 }, [other]).guides).toEqual([]);
  });
});

describe('where something lands', () => {
  const page =
    '<section id="s"><div id="in" style="display:flex"><p id="a">A</p><p id="b">B</p></div></section><section id="t"><div id="in2" style="display:flex"></div></section>';
  const boxes = (stage: TestStage) => {
    const at = (id: string, left: number, top: number, width: number, height: number) =>
      stage.boxes.set(id, { left, top, width, height });
    at('s', 0, 0, 1000, 200);
    at('in', 100, 40, 800, 120);
    at('a', 100, 40, 800, 50);
    at('b', 100, 110, 800, 50);
    at('t', 0, 200, 1000, 100);
    at('in2', 100, 220, 800, 60);
  };
  const landing = (x: number, y: number, kind: EdnaKind = 'line', at = 0, component?: string) => {
    const stage = buildPage(page);
    boxes(stage);
    stage.at.set(at);
    const target = targetAt(stage, x, y, {
      kind,
      component: component ? stage.byId(component) : undefined,
    });
    if (!target) return null;
    const { into, at: index, beside, column, among, look } = target;
    const where = into === stage.page ? 'page' : into.getId();
    const side = beside ? ` ${beside.side} of ${beside.thing.getId()}` : '';
    return `${where} ${index}${side}${column ? ' column' : ''}${among ? ' among' : ''} (${look})`;
  };

  it('is between the things, whichever half the pointer is on', () => {
    expect(landing(500, 45)).toBe('in 0 (line)');
    expect(landing(500, 85)).toBe('in 1 (line)');
    expect(landing(500, 155)).toBe('in 2 (line)');
  });

  it('is beside a thing at its sides, but not on a phone', () => {
    expect(landing(120, 60)).toBe('in 0 left of a (side)');
    expect(landing(880, 130)).toBe('in 1 right of b (side)');
    expect(landing(120, 60, 'line', 2)).toBe('in 0 (line)');
    expect(landing(120, 60, 'space')).toBe('in 0 (line)');
  });

  it('is in an empty section, or in a new one under the last', () => {
    expect(landing(500, 250)).toBe('in2 0 (whole)');
    expect(landing(500, 400)).toBe('page 2 (line)');
  });

  it('is between the sections for a section', () => {
    expect(landing(500, 60, 'section')).toBe('page 0 (line)');
    expect(landing(500, 150, 'section')).toBe('page 1 (line)');
    expect(landing(500, 290, 'section')).toBe('page 2 (line)');
  });

  it('is only among its own on a narrower width', () => {
    expect(landing(500, 250, 'line', 2, 'a')).toBe('in 1 among (line)');
  });
});
