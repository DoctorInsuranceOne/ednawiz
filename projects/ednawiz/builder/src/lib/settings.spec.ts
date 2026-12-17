import { buildPage } from '../../../testing/build';
import { moveLine, readShares, withColumn, writeShares } from './columns';
import { parseStyle, together } from './css';
import { readSize, settingsOf } from './settings';
import { pageSetup } from './setup';

const PAGE =
  '<section id="s"><div id="in" style="display:flex"><h2 id="title">Title</h2><a id="go" href="/go" style="display:inline-block">Go</a><div id="cols" style="display:grid;grid-template-columns:2fr 1fr"><div id="a"></div><div id="b"></div></div></div></section>';

describe('the settings', () => {
  const settings = settingsOf(pageSetup());
  const set = (stage: ReturnType<typeof buildPage>, id: string, name: string, value: string) => {
    const setting = settings.find((each) => each.id === name)!;
    const part = stage.byId(id);
    expect(setting.fits(stage, part)).toBe(true);
    return setting.write!(stage, part, value);
  };

  it('are only those that mean something for a thing', () => {
    const stage = buildPage(PAGE);
    const fitting = (id: string) =>
      settings.filter((each) => each.fits(stage, stage.byId(id))).map((each) => each.id);
    expect(fitting('title')).toContain('lineKind');
    expect(fitting('title')).not.toContain('href');
    expect(fitting('go')).toContain('href');
    expect(fitting('s')).toContain('content');
    expect(fitting('s')).not.toContain('stands');
    expect(fitting('cols')).toContain('count');
  });

  it('change the kind of a heading', () => {
    const stage = buildPage(PAGE);
    set(stage, 'title', 'lineKind', 'h3');
    expect(stage.save().html).toContain('<h3 id="title">Title</h3>');
  });

  it('complete an address, and refuse one that runs something', () => {
    const stage = buildPage(PAGE);
    expect(set(stage, 'go', 'href', 'example.com')).toBeUndefined();
    expect(stage.save().html).toContain('href="https://example.com"');
    expect(set(stage, 'go', 'href', 'javascript:x()')).toBe('page.say.address');
    expect(stage.save().html).toContain('href="https://example.com"');
    expect(set(stage, 'go', 'href', '#below')).toBeUndefined();
    expect(stage.save().html).toContain('href="#below"');
  });

  it('put a thing in the centre and back', () => {
    const stage = buildPage(PAGE);
    set(stage, 'go', 'stands', 'center');
    expect(stage.own(stage.byId('go'))).toMatchObject({
      'margin-left': 'auto',
      'margin-right': 'auto',
    });
    set(stage, 'go', 'stands', '');
    expect(stage.own(stage.byId('go'))).toEqual({ display: 'inline-block' });
  });

  it('hide a thing at a width, and show it again at a narrower one', () => {
    const stage = buildPage(PAGE);
    stage.at.set(1);
    set(stage, 'title', 'hidden', 'yes');
    expect(stage.style(stage.byId('title'), 0)['display']).toBeUndefined();
    stage.at.set(2);
    expect(stage.style(stage.byId('title'))['display']).toBe('none');
    set(stage, 'title', 'hidden', '');
    expect(stage.style(stage.byId('title'))['display']).toBe('revert');
  });

  it('understand what people type for a size', () => {
    expect(readSize('24')).toBe('24px');
    expect(readSize(' 50 % ')).toBe('50%');
    expect(readSize('1,5em')).toBe('1.5em');
    expect(readSize('auto')).toBe('auto');
    expect(readSize('')).toBe('');
    expect(readSize('wide')).toBeNull();
  });
});

describe('the shares of columns', () => {
  it('are read however they are written, or left alone', () => {
    expect(readShares('1fr 2fr')).toEqual([1, 2]);
    expect(readShares('repeat(3, minmax(0, 1fr))')).toEqual([1, 1, 1]);
    expect(readShares('200px 1fr')).toBeNull();
    expect(readShares(undefined)).toBeNull();
  });

  it('are written as short as they can be', () => {
    expect(writeShares([50, 50])).toBe('minmax(0, 1fr) minmax(0, 1fr)');
    expect(writeShares([66.67, 33.33])).toBe('minmax(0, 2fr) minmax(0, 1fr)');
    expect(writeShares([58, 42])).toBe('minmax(0, 58fr) minmax(0, 42fr)');
  });

  it('make room for one more, as wide as the others are', () => {
    expect(withColumn([2, 1], 1)).toEqual([2, 1.5, 1]);
  });

  it('move with the line between them, and stop before a column is gone', () => {
    expect(moveLine([1, 1], 0, 0.166)).toEqual([66.67, 33.33]); // on a twelfth
    expect(moveLine([1, 1], 0, 0.2)).toEqual([70, 30]);
    expect(moveLine([1, 1], 0, 5)).toEqual([91.67, 8.33]);
    const [first, second, third] = moveLine([1, 1, 1], 1, 0.1);
    expect(first).toBe(33.33);
    expect(second! + third!).toBeCloseTo(66.67, 1);
  });
});

describe('a style', () => {
  it('is put together again where a browser took it apart', () => {
    const sides = ['top', 'right', 'bottom', 'left'];
    const apart = Object.fromEntries(sides.map((side) => [`border-${side}-width`, '1px']));
    expect(together({ color: 'red', ...apart, 'row-gap': '8px', 'column-gap': '8px' })).toEqual({
      color: 'red',
      'border-width': '1px',
      gap: '8px',
    });
    const uneven = { ...apart, 'border-left-width': '4px' };
    expect(together(uneven)).toEqual(uneven);
  });

  it('is taken apart where the settings change one side at a time', () => {
    expect(parseStyle('margin: 1px 2px; padding: calc(1px + 2px) 0 3px; color: red;')).toEqual({
      'margin-top': '1px',
      'margin-right': '2px',
      'margin-bottom': '1px',
      'margin-left': '2px',
      'padding-top': 'calc(1px + 2px)',
      'padding-right': '0',
      'padding-bottom': '3px',
      'padding-left': '0',
      color: 'red',
    });
  });

  it('keeps an address with a semicolon whole', () => {
    expect(parseStyle('background-image: url("data:image/png;base64,AA;BB"); color: red')).toEqual({
      'background-image': 'url("data:image/png;base64,AA;BB")',
      color: 'red',
    });
  });
});
