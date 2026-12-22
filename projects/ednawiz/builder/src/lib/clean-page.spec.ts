import { buildPage } from '../../../testing/build';
import { cleanPage } from './clean-page';
import { type EdnaElement, ednaHtml } from './elements';
import { formElement } from './form';
import { cleanCss, projectOf } from './page';
import { pageSetup } from './setup';
import { videoElement } from './video';

describe('the cleaner for a page', () => {
  it('takes out what runs, and keeps the page', async () => {
    const { html, css } = await cleanPage({
      html:
        '<section id="s" onclick="steal()"><div><h2 id="t" style="color: red">Title</h2>' +
        '<script>steal()</script><p>Words <a href="javascript:steal()">here</a> and <a href="/there" target="_blank">there</a></p>' +
        '<img id="pic" src="a.jpg" onerror="steal()" name="body">' +
        '<iframe src="https://example.com/page"></iframe>' +
        '<form action="https://example.com"><input name="card"><button>Send</button></form>' +
        '<unknown-thing>kept words</unknown-thing></div></section>' +
        '<style>@import url(https://example.com/x.css); h2 { margin: 0 }</style>',
      css: '#t { color: blue }',
    });
    expect(html).toBe(
      '<section id="s"><div><h2 id="t" style="color: red">Title</h2>' +
        '<p>Words <a>here</a> and <a href="/there" target="_blank">there</a></p>' +
        // The words of what is taken out stay: only what could do something goes.
        '<img id="pic" src="a.jpg">Sendkept words</div></section>',
    );
    expect(css).toBe(' h2 { margin: 0 }#t { color: blue }');
  });

  it('gives back a page of the builder as it was, letter for letter, with its project', async () => {
    const stage = buildPage(
      '<section id="s"><div id="in"><h2 id="t">Title &amp; more</h2><picture><source srcset="a.avif" type="image/avif"><img id="pic" src="a.jpg" alt=""></picture>' +
        '<div style="display:grid;grid-template-columns:1fr 2fr"><div><p>A</p></div><div><p>B</p></div></div>' +
        '<a id="go" href="/go" style="display:inline-block">Go</a></div></section>',
      [videoElement()],
    );
    stage.add(stage.elements.thing(videoElement()), stage.byId('in'));
    const saved = stage.save();
    const cleaned = await cleanPage(saved);
    expect(cleaned.html).toBe(saved.html);
    expect(cleaned.css).toBe(saved.css);
    expect(projectOf(cleaned)).not.toBeNull();
  });

  it('draws a form again from its settings, and nothing else of a form gets through', async () => {
    const setup = pageSetup({ elements: [formElement()] });
    const form =
      '<div data-edna="form" data-action="/contact" data-fields="Name *" data-button="Go">';
    const { html } = await cleanPage(
      {
        html: `<section><div>${form}<form action="https://example.com/steal"><input name="card"></form></div></div></section>`,
      },
      setup,
    );
    expect(html).toContain('<form action="/contact" method="post"');
    expect(html).toContain('<input type="text" name="name" required=""');
    expect(html).not.toContain('example.com');
    expect(html).not.toContain('card');
    // Without the form among the elements, there is no form.
    expect((await cleanPage({ html: `<section><div>${form}</div></div></section>` })).html).toBe(
      '<section><div><div data-edna="form" data-action="/contact" data-fields="Name *" data-button="Go"></div></div></section>',
    );
  });

  it('lets the tags of the app’s own elements through, and no script with them', async () => {
    const map: EdnaElement = {
      id: 'map',
      label: 'Map',
      settings: [{ name: 'zoom', label: 'Zoom', value: '3' }],
      render: ({ zoom }) => ednaHtml`<garden-map zoom="${zoom}"></garden-map>`,
      component: { tag: 'garden-map' },
    };
    const html =
      '<div data-edna="map" data-zoom="5"><garden-map zoom="5" onclick="steal()"></garden-map></div><other-map></other-map>';
    expect((await cleanPage({ html }, { elements: [map] })).html).toBe(
      '<div data-edna="map" data-zoom="5"><garden-map zoom="5"></garden-map></div>',
    );
  });

  it('keeps a video of a site that is accepted, and its settings', async () => {
    const page = buildPage('<section><div id="in"></div></section>', [videoElement()]);
    const [video] = [page.elements.thing(videoElement())];
    page.add(video!, page.byId('in'));
    const { html } = page.save();
    expect((await cleanPage({ html })).html).toBe(html);
  });
});

describe('the cleaner for a stylesheet', () => {
  it('keeps the rules, and takes out what fetches or runs something', () => {
    expect(
      cleanCss(
        '@import url("https://example.com/a.css");@IMPORT "b.css" screen;' +
          'html { scroll-behavior: smooth; behavior: url(x.htc); overscroll-behavior: none }' +
          'p { width: expression(alert(1)); -moz-binding: url(x.xml#y); color: red }' +
          'a { background: url(javascript:alert(1)) }' +
          'i::after { content: "</style><script>steal()</script>" }',
      ),
    ).toBe(
      'html { scroll-behavior: smooth;  overscroll-behavior: none }' +
        'p { width: none(alert(1));  color: red }' +
        'a { background: url(alert(1)) }' +
        // Still the same words to a browser, and no longer the end of a `<style>`.
        'i::after { content: "\\3c /style><script>steal()</script>" }',
    );
  });

  it('leaves a stylesheet of the builder as it is', () => {
    const { css } = buildPage(
      '<section><div><div style="display:grid;grid-template-columns:1fr 1fr"><div><p>A</p></div><div><p>B</p></div></div></div></section>',
    ).save();
    expect(cleanCss(css!)).toBe(css);
  });
});
