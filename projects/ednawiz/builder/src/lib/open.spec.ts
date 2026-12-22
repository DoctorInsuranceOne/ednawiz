import { buildPage } from '../../../testing/build';
import { TRACKS } from './layout';
import { countTracks, narrowRules, open } from './open';

const GRID =
  '<section><div><div id="cols" style="display:grid;grid-template-columns:1fr 1fr"><div><p>A</p></div><div><p>B</p></div></div></div></section>';
const PHONE = '(max-width: 575px)';

function rulesOf(css: string): CSSRule[] {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const rules = Array.from(style.sheet!.cssRules);
  style.remove();
  return rules;
}

/** The rules of a stylesheet, whatever their order among those of the same width. */
const sorted = (css = '') => css.split('}').sort();

describe('columns on a narrow screen', () => {
  it('stack on a page that comes with CSS of its own, as on one without', () => {
    for (const css of [undefined, 'p { color: #333333 }']) {
      const stage = buildPage({ html: GRID, css });
      expect(stage.own(stage.byId('cols'), 0)[TRACKS]).toBe('1fr 1fr');
      expect(stage.own(stage.byId('cols'), 1)[TRACKS]).toBeUndefined(); // a tablet does not stack
      expect(stage.own(stage.byId('cols'), 2)[TRACKS]).toBe('minmax(0, 1fr)');
      expect(stage.save().css).toMatch(
        /@media \(max-width: 575px\)\{#cols\{grid-template-columns:minmax\(0, 1fr\);\}/,
      );
    }
  });

  it('stay as the page arranged them there with the builder', () => {
    const first = buildPage(GRID);
    first.setStyle(first.byId('cols'), { [TRACKS]: 'minmax(0, 2fr) minmax(0, 1fr)' }, 2);
    const { html, css } = first.save();
    const again = buildPage({ html, css });
    expect(again.own(again.byId('cols'), 2)[TRACKS]).toBe('minmax(0, 2fr) minmax(0, 1fr)');
    expect(sorted(again.save().css)).toEqual(sorted(css));
  });

  it('counts the columns a browser says a grid has', () => {
    expect(countTracks('588px 588px')).toBe(2);
    expect(countTracks('[full-start] 100px [content-start] 400px 100px [full-end]')).toBe(3);
    expect(countTracks('minmax(0px, 1fr) minmax(0px, 2fr)')).toBe(2);
    expect(countTracks('375px')).toBe(1);
    expect(countTracks('none')).toBeNull();
    expect(countTracks('repeat(auto-fit, minmax(200px, 1fr))')).toBeNull();
    expect(countTracks('')).toBeNull();
  });

  it('finds the rules that set columns only where the screen is narrow', () => {
    const rules = rulesOf(
      '.row { grid-template-columns: 1fr 1fr }' +
        '@media screen { .always { grid-template-columns: 1fr } }' +
        `@media ${PHONE} { .row { grid-template-columns: 1fr } .other { color: red } }` +
        '@media (max-width: 300px) { .tiny { grid-template-columns: 1fr } }',
    );
    const holds = (media: string) => media === 'screen' || media === PHONE;
    const wide = (media: string) => media === 'screen';
    expect(narrowRules(rules, holds, wide).map((rule) => rule.selectorText)).toEqual(['.row']);
  });
});

describe('a page on a site with styles of its own', () => {
  const SITE = { css: '.row { display: grid } .post h2 { margin: 0 }', classes: 'post' };

  it('is read with them, and gets no letters of its own', () => {
    const stage = buildPage('<section><div id="in"></div></section>');
    open(
      stage,
      { html: '<div id="r" class="row"><div><p>A</p></div><div><p>B</p></div></div>' },
      document,
      (html) => html,
      SITE,
    );
    expect(stage.kind(stage.byId('r'))).toBe('columns');
    expect(stage.own(stage.page, 0)).toEqual({});
    expect(stage.save().css).not.toContain('.row');
    // Without them it is a box with two boxes in it, in plain letters.
    const plain = buildPage({
      html: '<div id="r" class="row"><div><p>A</p></div><div><p>B</p></div></div>',
    });
    expect(plain.kind(plain.byId('r'))).toBe('box');
    expect(plain.own(plain.page, 0)).toMatchObject({ 'font-family': 'system-ui, sans-serif' });
  });
});
