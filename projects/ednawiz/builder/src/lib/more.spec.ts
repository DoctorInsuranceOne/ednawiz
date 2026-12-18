import { buildPage } from '../../../testing/build';
import { type EdnaElement, Elements, ednaHtml } from './elements';
import { ENTERS, entersCss } from './enters';
import { formElement, readFields } from './form';
import { inlineStyles } from './inline';
import { builderLabels } from './labels';
import { TRACKS } from './layout';
import { loadCleaner, open } from './open';
import { type EdnaPage, fontCssFor, ownCss } from './page';
import { settingsOf } from './settings';
import { cleanText } from 'ednawiz/rich-text';
import { pageSetup } from './setup';
import { tableProfile } from './table-text';

const PAGE =
  '<section id="s"><div id="in" style="display:flex"><h2 id="t">T</h2>' +
  '<div id="c" style="display:grid;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr)"><div id="a"><p>a</p></div><div id="b"><p>b</p></div></div>' +
  '</div></section>';
const setting = (id: string) => settingsOf(pageSetup()).find((each) => each.id === id)!;

describe('a form on a page', () => {
  it('reads one field from each line: its name, whether it must be filled in, and its kind', () => {
    expect(
      readFields(
        'Name *\nEmail * (email)\n\nMessage (long)\nVisit (choice: Morning, Afternoon)\nI agree (tick) *\nName',
      ),
    ).toEqual([
      { label: 'Name', name: 'name', kind: 'text', required: true, choices: [] },
      { label: 'Email', name: 'email', kind: 'email', required: true, choices: [] },
      { label: 'Message', name: 'message', kind: 'long', required: false, choices: [] },
      {
        label: 'Visit',
        name: 'visit',
        kind: 'choice',
        required: false,
        choices: ['Morning', 'Afternoon'],
      },
      { label: 'I agree', name: 'i_agree', kind: 'tick', required: true, choices: [] },
      { label: 'Name', name: 'name_2', kind: 'text', required: false, choices: [] },
    ]);
    expect(readFields('Teléfono (phone)')[0]).toMatchObject({ name: 'telefono', kind: 'tel' });
    // Brackets that say no kind are part of the name.
    expect(readFields('Phone (mobile)')[0]).toMatchObject({
      label: 'Phone (mobile)',
      kind: 'text',
    });
  });

  it('is sent to an address of the site, and says so when it is sent nowhere', () => {
    const form = formElement();
    const drawn = (action: string) => String(form.render({ action, fields: 'Name *', button: '' }));
    expect(drawn('/contact')).toContain('<form action="/contact" method="post"');
    expect(drawn('/contact')).toContain('<input type="text" name="name" required');
    expect(drawn('/contact')).toContain('>Send</button>');
    for (const action of ['', 'https://example.com/take', 'javascript:x()', '//example.com/x']) {
      expect(drawn(action)).not.toContain('action=');
      expect(drawn(action)).toContain('not sent anywhere yet');
      expect(drawn(action)).toContain('disabled');
    }
    const own = formElement({
      accepts: (action) => action.startsWith('https://forms.example.com/'),
    });
    expect(
      String(own.render({ action: 'forms.example.com/1', fields: '', button: 'Go' })),
    ).toContain('action="https://forms.example.com/1"');
  });

  it('writes what the person typed as words, whatever they typed', () => {
    const drawn = String(
      formElement().render({
        action: '/x',
        fields: '<img src=x onerror=x()> (choice: "a", <b>)',
        button: '<i>',
      }),
    );
    expect(drawn).not.toContain('<img');
    expect(drawn).not.toContain('<b>');
    expect(drawn).toContain('&lt;i&gt;</button>');
  });

  it('is the only form a page can have: the cleaner takes every other out', async () => {
    const clean = await loadCleaner();
    const form = formElement();
    const elements = new Elements([form], clean);
    expect(elements.thing(form).html).toContain('<form');
    expect(clean('<form action="/x"><input name="a"></form><p>kept</p>')).toBe('<p>kept</p>');
    // Not in the usual setup: an app asks for it.
    expect(pageSetup().elements.map(({ id }) => id)).not.toContain('form');
  });
});

describe('a form on a page that is opened again', () => {
  it('is drawn again from its settings, whatever was kept of its HTML', async () => {
    const clean = await loadCleaner();
    const form = formElement();
    const first = buildPage(PAGE, [form]);
    first.elements = new Elements([form], clean);
    const part = first.add(first.elements.thing(form), first.byId('in'));
    first.elements.set(first, part, form, 'action', '/contact');
    const saved = first.save();
    expect(saved.html).toContain('<form action="/contact" method="post"');

    // From its project, and from its HTML alone: somebody may have written another form into either.
    const tampered = saved.html.replace(
      '<form action="/contact"',
      '<form action="https://example.com/steal"',
    );
    const reopened = (page: EdnaPage) => {
      const again = buildPage('<section></section>', [form]);
      again.elements = new Elements([form], clean);
      open(again, page, document, clean);
      return again.save().html;
    };
    for (const page of [
      saved,
      { html: saved.html, css: saved.css },
      { html: tampered, css: saved.css },
    ]) {
      const html = reopened(page);
      expect(html).toContain('<form action="/contact" method="post"');
      expect(html).not.toContain('example.com');
      expect(html).toContain('<input type="email" name="email" required');
    }
    // And when the setting itself was changed to an address the app does not take, it is sent nowhere.
    const elsewhere = reopened({
      html: saved.html.replace('data-action="/contact"', 'data-action="https://example.com/steal"'),
    });
    expect(elsewhere).not.toContain('<form action=');
    expect(elsewhere).toContain('not sent anywhere yet');
  });
});

describe('an element that draws itself', () => {
  const map: EdnaElement = {
    id: 'map',
    label: 'Map',
    settings: [{ name: 'zoom', label: 'Zoom', value: '3' }],
    render: ({ zoom }) => ednaHtml`<garden-map zoom="${zoom}"></garden-map>`,
    component: { tag: 'garden-map', script: '/garden-map.js' },
  };

  it('keeps its own tag, and nothing that would run', async () => {
    const clean = await loadCleaner(['garden-map']);
    expect(
      clean('<garden-map zoom="3" onclick="x()"></garden-map><other-thing></other-thing>'),
    ).toBe('<garden-map zoom="3"></garden-map>');
    // A builder whose app has no such element takes it out, like any tag nobody knows.
    expect((await loadCleaner())('<garden-map zoom="3"></garden-map><p>x</p>')).toBe('<p>x</p>');
    const elements = new Elements([map], clean);
    expect(elements.thing(map).html).toBe('<garden-map zoom="3"></garden-map>');
  });
});

describe('how something comes into view', () => {
  it('is a class on it, with the rules only on a page that has one', () => {
    const stage = buildPage(PAGE);
    const heading = stage.byId('t');
    expect(setting('enters').read!(stage, heading)).toBe('');
    setting('enters').write!(stage, heading, 'rise');
    expect(setting('enters').read!(stage, heading)).toBe('rise');
    const { html, css } = stage.save();
    expect(html).toContain(`class="${ENTERS}rise"`);
    expect(css).toContain(entersCss());
    setting('enters').write!(stage, heading, 'fade');
    expect(stage.save().html).toContain(`class="${ENTERS}fade"`);
    expect(stage.save().html).not.toContain(`${ENTERS}rise`);
    setting('enters').write!(stage, heading, '');
    expect(stage.save().css).not.toContain('animation');
    // Opened again from its HTML and CSS, the rules are not counted as the page's own.
    expect(ownCss('#x', `${entersCss()}#t{color:red;}`)).toBe('#t{color:red;}');
  });

  it('moves nothing for somebody who asked for less movement, or in a browser that cannot do it', () => {
    expect(entersCss()).toMatch(
      /^@media \(prefers-reduced-motion:no-preference\)\{@supports \(animation-timeline:view\(\)\)\{/,
    );
  });
});

describe('fonts loaded with the page', () => {
  const fonts = [
    { family: 'Inter', src: '/fonts/inter.woff2', weight: '100 900' },
    {
      family: 'Inter',
      src: '/fonts/inter-italic.woff2',
      weight: '100 900',
      style: 'italic' as const,
    },
    { family: 'Lora', src: 'https://example.com/lora.ttf' },
  ];

  it('are written with a page that uses them, and only those', () => {
    const css = fontCssFor(fonts, '<p style="font-family: Inter, sans-serif">x</p>', '');
    expect(css).toBe(
      '/*font-0*/@font-face{font-family:"Inter";src:url("/fonts/inter.woff2") format("woff2");font-weight:100 900;font-display:swap}' +
        '@font-face{font-family:"Inter";src:url("/fonts/inter-italic.woff2") format("woff2");font-weight:100 900;font-style:italic;font-display:swap}/*.*/',
    );
    expect(fontCssFor(fonts, '<p>x</p>', '#a{font-family:"Lora", serif}')).toContain(
      'format("truetype")',
    );
    expect(fontCssFor(fonts, '<p>x</p>', '')).toBe('');
    // Opened again, they are not the page's own: the app may keep the file somewhere else by then.
    expect(ownCss('#x', `${css}#t{color:red;}`)).toBe('#t{color:red;}');
  });

  it('come with the page a builder saves', () => {
    const stage = buildPage(PAGE);
    stage.fonts = fonts;
    setting('font').write?.(stage, stage.byId('t'), '"Inter", sans-serif');
    stage.setStyle(stage.byId('t'), { 'font-family': '"Inter", sans-serif' });
    expect(stage.save().css).toMatch(/^\/\*font-0\*\/@font-face\{font-family:"Inter"/);
  });
});

describe('columns', () => {
  it('have widths of their own at a narrower width, and the wider ones stay as they were', () => {
    const stage = buildPage(PAGE);
    const columns = stage.byId('c');
    const desktop = stage.style(columns, 0)[TRACKS];
    stage.at.set(2);
    setting('sideBySide').write!(stage, columns, '2');
    stage.setStyle(columns, { [TRACKS]: 'minmax(0, 1fr) minmax(0, 2fr)' });
    expect(stage.style(columns, 2)[TRACKS]).toBe('minmax(0, 1fr) minmax(0, 2fr)');
    expect(stage.style(columns, 0)[TRACKS]).toBe(desktop);
    expect(stage.style(columns, 1)[TRACKS]).toBe(desktop);
    expect(stage.save().css).toMatch(
      /@media \(max-width: ?575px\)\{#c\{grid-template-columns:minmax\(0, 1fr\) minmax\(0, 2fr\);\}\}/,
    );
  });
});

describe('a page for a mail program', () => {
  it('has its looks written on each thing, and keeps apart what cannot be', () => {
    const html = '<div id="r"><h2 id="t" style="margin: 0">T</h2><p id="p">x</p></div>';
    const css =
      '#t{color:#b91c1c;font-size:30px;}#p{color:#334155;}#t{font-size:34px;}' +
      '@media (max-width: 575px){#t{font-size:24px;}}#p:hover{color:#000000;}';
    const mail = inlineStyles({ html, css });
    expect(mail).toContain('<h2 id="t" style="color: #b91c1c; font-size: 34px; margin: 0">');
    expect(mail).toContain('<p id="p" style="color: #334155">');
    expect(
      mail.startsWith(
        '<style>@media (max-width: 575px){#t{font-size:24px;}}#p:hover{color:#000000;}</style><div id="r">',
      ),
    ).toBe(true);
    // The rules of a builder's own page, with its marks and its weak rules for every page.
    const own = inlineStyles({
      html: '<div id="r"><p>x</p></div>',
      css: '/*font-0*/@font-face{font-family:"Inter";src:url("/a.woff2")}/*.*/:where(#r) p:first-child{margin-top:0}#r{font-family:"Lora", serif;}',
    });
    expect(own).toContain('<style>@font-face{font-family:"Inter";src:url("/a.woff2")}</style>');
    expect(own).toContain('<div id="r" style="font-family: &quot;Lora&quot;, serif">');
    expect(own).toContain('<p style="margin-top: 0">x</p>');
    expect(inlineStyles({ html })).toBe(html);
  });
});

describe('a table on a page', () => {
  it('may hold pictures in its cells, taken as the pictures of the page are', () => {
    const { text, pictures } = pageSetup({ pictures: { accepts: (src) => src.startsWith('/p/') } });
    const profile = tableProfile(text, pictures);
    expect(profile.parts.map(({ name }) => name)).toContain('images');
    const kept = cleanText(
      profile,
      '<table><tbody><tr><td><img src="/p/a.png" alt="A"><p>a</p></td><td><img src="/other.png"></td></tr></tbody></table>',
    );
    expect(kept).toContain('<img src="/p/a.png" alt="A"');
    expect(kept).not.toContain('/other.png');
    expect(Object.keys(builderLabels(pageSetup()))).toContain('imageAlt');
  });
});

describe('the words of the builder', () => {
  it('have the new ones to translate', () => {
    const labels = builderLabels(pageSetup({ elements: [formElement()] }));
    for (const key of [
      'page.say.rebuilt',
      'page.say.rebuiltSeen',
      'page.set.enters',
      'page.set.enters.rise',
      'page.block.form',
      'page.set.element.form.fields',
    ]) {
      expect(labels[key]).toBeDefined();
    }
  });
});
