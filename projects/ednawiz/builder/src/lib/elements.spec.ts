import { type TestStage, buildPage, outline } from '../../../testing/build';
import { type EdnaElement, attributeOf, ednaHtml, elementCss, withoutElementCss } from './elements';
import { settingsOf } from './settings';
import { pageSetup } from './setup';

const price: EdnaElement = {
  id: 'price',
  label: 'Price',
  settings: [
    { name: 'title', label: 'Title', value: 'One visit' },
    { name: 'amount', label: 'Amount', value: '£6' },
    { name: 'buttonText', label: 'Button', value: 'Buy' },
    { name: 'goesTo', label: 'Opens', control: 'address', value: '#buy' },
    { name: 'big', label: 'Large', control: 'switch' },
  ],
  render: (set) =>
    ednaHtml`<div class="price${set['big'] && ' price--big'}"><h3>${set['title']}</h3><b>${set['amount']}</b>${set['buttonText'] && ednaHtml`<a href="${set['goesTo']}">${set['buttonText']}</a>`}</div>`,
  css: '.price{padding:8px}.price--big{font-size:30px}',
};
const PAGE = '<section id="s"><div id="in" style="display:flex"><h2 id="t">T</h2></div></section>';

/** The rules of a stylesheet, whatever their order, and without the marks around those of an element. */
const rules = (css = '') =>
  css
    .replace(/\/\*[^*]*\*\//g, '')
    .split('}')
    .sort();

describe('HTML written with values', () => {
  it('writes what was typed as text, and pieces made the same way as HTML', () => {
    const typed = '<img src=x onerror="x()"> & "more"';
    expect(String(ednaHtml`<p title="${typed}">${typed}</p>`)).toBe(
      '<p title="&lt;img src=x onerror=&quot;x()&quot;&gt; &amp; &quot;more&quot;">&lt;img src=x onerror=&quot;x()&quot;&gt; &amp; &quot;more&quot;</p>',
    );
    const lines = ['a', '<b>'].map((line) => ednaHtml`<li>${line}</li>`);
    expect(String(ednaHtml`<ul>${lines}</ul>`)).toBe('<ul><li>a</li><li>&lt;b&gt;</li></ul>');
    expect(String(ednaHtml`${false}${null}${undefined}${''}${0}`)).toBe('0');
  });

  it('keeps a setting in an attribute a page can read', () => {
    expect(attributeOf('title')).toBe('data-title');
    expect(attributeOf('buttonText')).toBe('data-button-text');
  });
});

describe('an element of the app', () => {
  const settings = settingsOf(pageSetup({ elements: [price] }));
  const set = (stage: TestStage, name: string, value: string) => {
    const [part] = stage.inner(stage.byId('in')).filter((each) => stage.kind(each) === 'element');
    const setting = settings.find((each) => each.id === `element.price.${name}`)!;
    expect(setting.fits(stage, part!)).toBe(true);
    return setting.write!(stage, part!, value);
  };
  const withOne = () => {
    const stage = buildPage(PAGE, [price]);
    stage.add(stage.elements.thing(price), stage.byId('in'));
    return stage;
  };

  it('is put on the page as it is drawn for a new one, with its settings beside it', () => {
    const { html, css } = withOne().save();
    expect(html).toContain(
      '<div data-edna="price" data-title="One visit" data-amount="£6" data-button-text="Buy" data-goes-to="#buy" data-big="">' +
        '<div class="price"><h3>One visit</h3><b>£6</b><a href="#buy">Buy</a></div></div>',
    );
    expect(css).toContain('/*price*/.price{padding:8px}.price--big{font-size:30px}/*.*/');
  });

  it('has its own settings, and no others of its kind', () => {
    const stage = withOne();
    const [part] = stage.inner(stage.byId('in')).slice(-1);
    const fitting = settings.filter((each) => each.fits(stage, part!)).map(({ id }) => id);
    expect(fitting.slice(0, 5)).toEqual([
      'element.price.title',
      'element.price.amount',
      'element.price.buttonText',
      'element.price.goesTo',
      'element.price.big',
    ]);
    expect(fitting).toContain('width');
    expect(fitting).not.toContain('fontSize');
    expect(
      settings.some((each) => each.fits(stage, stage.byId('t')) && each.id.startsWith('element.')),
    ).toBe(false);
  });

  it('is drawn again when a setting changes, as one step', async () => {
    // What is done in one go is one step of the history: these are done one after the other.
    const later = () => new Promise((resolve) => setTimeout(resolve));
    const stage = withOne();
    await later();
    const before = stage.save().html;
    stage.edit(() => {
      set(stage, 'amount', '<b>£9</b>');
      set(stage, 'big', 'yes');
    });
    await later();
    const between = stage.save().html;
    stage.edit(() => set(stage, 'buttonText', ''));
    const { html } = stage.save();
    const page = document.implementation.createHTMLDocument();
    page.body.innerHTML = html;
    expect(page.querySelector('[data-edna]')!.getAttribute('data-amount')).toBe('<b>£9</b>');
    expect(html).toContain(
      '<div class="price price--big"><h3>One visit</h3><b>&lt;b&gt;£9&lt;/b&gt;</b></div>',
    );
    await later();
    stage.undo();
    expect(stage.save().html).toBe(between);
    stage.undo();
    expect(stage.save().html).toBe(before);
  });

  it('refuses an address that runs something', () => {
    const stage = withOne();
    expect(set(stage, 'goesTo', 'javascript:x()')).toBe('page.say.address');
    expect(set(stage, 'goesTo', 'example.com')).toBeUndefined();
    expect(stage.save().html).toContain('<a href="https://example.com">Buy</a>');
  });

  it('has scripts taken out of what the app draws', () => {
    const risky: EdnaElement = {
      ...price,
      render: () => '<p>Hi</p><script>x()</script>',
    };
    const stage = buildPage(PAGE, [risky]);
    stage.add(stage.elements.thing(risky), stage.byId('in'));
    expect(stage.save().html).toContain('<p>Hi</p></div>');
    expect(stage.save().html).not.toContain('script');
  });

  it('opens again from its project, and from its HTML and CSS alone', () => {
    const stage = withOne();
    stage.edit(() => set(stage, 'title', 'Two visits'));
    const page = JSON.parse(JSON.stringify(stage.save())) as ReturnType<TestStage['save']>;
    for (const again of [
      buildPage(page, [price]),
      buildPage({ html: page.html, css: page.css }, [price]),
    ]) {
      expect(outline(again)).toBe(outline(stage));
      expect(again.save().html).toBe(page.html);
      expect(rules(again.save().css)).toEqual(rules(page.css));
      again.edit(() => set(again, 'amount', '£7'));
      expect(again.save().html).toContain('<h3>Two visits</h3><b>£7</b>');
    }
  });

  it('follows what the element is today: a page is drawn with the app as it is', () => {
    const page = withOne().save();
    const today: EdnaElement = {
      ...price,
      render: (set) => ednaHtml`<p class="new">${set['title']}: ${set['amount']}</p>`,
      css: '.new{color:#ff0000}',
    };
    for (const opened of [page, { html: page.html, css: page.css }]) {
      const { html, css } = buildPage(opened, [today]).save();
      expect(html).toContain('<p class="new">One visit: £6</p></div>');
      expect(css).toContain('/*price*/.new{color:#ff0000}/*.*/');
      expect(css).not.toContain('.price');
    }
  });

  it('is kept as it was when the app no longer has it', () => {
    const page = withOne().save();
    const stage = buildPage({ html: page.html, css: page.css });
    const [part] = stage.inner(stage.byId('in')).slice(-1);
    expect(stage.kind(part!)).toBe('element');
    expect(stage.elements.of(part!)).toBeNull();
    expect(settings.some((each) => each.fits(stage, part!) && each.id.startsWith('element.'))).toBe(
      false,
    );
    expect(stage.save().html).toBe(page.html);
  });

  it('needs its CSS only on a page that has one, and only once', () => {
    expect(buildPage(PAGE, [price]).save().css).not.toContain('price');
    const css = `a{b:c}${elementCss([price])}d{e:f}`;
    expect(withoutElementCss(css)).toBe('a{b:c}d{e:f}');
    expect(elementCss([{ ...price, css: undefined }])).toBe('');
  });
});
