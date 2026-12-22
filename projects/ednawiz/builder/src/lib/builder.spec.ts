import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import type { Editor } from 'ednawiz/rich-text';
import { EdnaBuilder } from './builder';
import { type EdnaElement, ednaHtml } from './elements';
import { builderLabels } from './labels';
import { type EdnaPage, markOf } from './page';
import { type EdnaBuilderSetup, pageSetup } from './setup';
import type { Stage } from './stage';

const PAGE =
  '<section id="s"><div id="in" style="display:flex"><h2 id="title">Title</h2><p id="words">Words</p></div></section>';

@Component({
  imports: [EdnaBuilder],
  template: `<edna-builder
    [page]="page()"
    (pageChange)="given.push($event)"
    (opened)="opened.push($event.from)"
    [setup]="setup()"
    [labels]="labels()"
  />`,
})
class Host {
  readonly page = signal<EdnaPage>({ html: PAGE });
  readonly setup = signal<EdnaBuilderSetup>(pageSetup());
  readonly labels = signal<Record<string, string>>({});
  readonly given: EdnaPage[] = [];
  readonly opened: string[] = [];
}

/** What a test needs from inside the builder. */
interface Inside {
  stage(): Stage | null;
}

describe('edna-builder', () => {
  let fixture: ComponentFixture<Host>;
  let root: HTMLElement;

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const start = async (change?: (host: Host) => void) => {
    fixture = TestBed.createComponent(Host);
    change?.(fixture.componentInstance);
    root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await vi.waitFor(() => {
      expect(root.querySelector('edna-builder-over')).not.toBeNull();
    });
    await settle();
  };
  const stage = () =>
    (fixture.debugElement.children[0]!.componentInstance as unknown as Inside).stage()!;
  const press = async (selector: string) => {
    root.querySelector<HTMLElement>(selector)!.click();
    await settle();
  };
  const select = async (id: string) => {
    stage().selected.set(stage().engine.Components.getById(id));
    await settle();
  };
  const last = () => fixture.componentInstance.given.at(-1)!;
  const inFrame = () => root.querySelector('iframe')!.contentDocument!;

  afterEach(() => {
    fixture.destroy();
    root.remove();
  });

  it('opens a page, and opening it is not a change', async () => {
    await start();
    expect(inFrame().body.textContent).toContain('Title');
    expect(fixture.componentInstance.given).toEqual([]);
    expect(root.querySelector<HTMLButtonElement>('[data-tool="undo"]')!.disabled).toBe(true);
  });

  it('keeps the engine from telling its maker anything', async () => {
    await start();
    expect(stage().engine.getConfig().telemetry).toBe(false);
  });

  it('adds a block after what is selected, and takes it back', async () => {
    await start();
    await select('title');
    await press('[data-block="text"]');
    expect(last().html).toMatch(
      /Title<\/h2><div[^>]*><p>Press twice to write here\.<\/p><\/div><p/,
    );
    await press('[data-tool="undo"]');
    expect(last().html).not.toContain('Press twice');
    await press('[data-tool="redo"]');
    expect(last().html).toContain('Press twice');
    expect(fixture.componentInstance.given).toHaveLength(3);
  });

  it('puts a ready-made section after the one that is selected', async () => {
    await start();
    await select('words');
    await press('[data-block="closing"]');
    expect(last().html).toMatch(
      /^<div[^>]*><section id="s">.*<\/section><section.*What should they/,
    );
  });

  it('opens what it gave back, without saying that it changed', async () => {
    await start();
    await press('[data-block="cards"]');
    const page = JSON.parse(JSON.stringify(last())) as EdnaPage;
    const told = fixture.componentInstance.given.length;
    fixture.componentInstance.page.set({ html: '' });
    await settle();
    expect(inFrame().body.textContent).not.toContain('Title');
    fixture.componentInstance.page.set(page);
    await settle();
    expect(inFrame().body.textContent).toContain('Three things to say');
    expect(fixture.componentInstance.given).toHaveLength(told);
  });

  it('takes scripts out of what it opens', async () => {
    await start((host) =>
      host.page.set({
        html: '<section><div><h2 onclick="x()">Hi</h2><script>x()</script><p><a href="javascript:x()">link</a></p></div></section>',
      }),
    );
    const { html } = stage().save();
    expect(html).toContain('Hi');
    expect(html).not.toMatch(/script|onclick/);
  });

  it('sets a style at one width only', async () => {
    await start();
    await select('title');
    await press('[data-tool="phone"]');
    const box = root.querySelector<HTMLInputElement>('[data-setting="fontSize"] input')!;
    box.value = '20';
    box.dispatchEvent(new Event('change'));
    await settle();
    expect(last().css).toMatch(/@media \(max-width: 575px\)\{#title\{font-size:20px;\}\}/);
    await press('[data-setting="fontSize"] .edna-settings__reset');
    expect(last().css).not.toContain('20px');
  });

  it('says what is wrong with a value, and keeps the old one', async () => {
    await start();
    await select('title');
    const box = root.querySelector<HTMLInputElement>('[data-setting="fontSize"] input')!;
    box.value = 'big';
    box.dispatchEvent(new Event('change'));
    await settle();
    expect(root.querySelector('[data-setting="fontSize"] [role="alert"]')!.textContent).toContain(
      'Type a number',
    );
    expect(fixture.componentInstance.given).toEqual([]);
  });

  it('writes in a text, and gives it back as one step', async () => {
    await start();
    await select('words');
    await press('[data-tool="page.write"]');
    const text = inFrame().querySelector<HTMLElement>('.ProseMirror')!;
    expect(text.id).toBe('words');
    const { editor } = (
      fixture.debugElement.children[0]!.componentInstance as unknown as {
        typing(): { editor: { commands: { insertContent(text: string): void } } };
      }
    ).typing();
    editor.commands.insertContent(' and more');
    await settle();
    expect(last().html).toContain('Words and more'); // also before it is finished
    await press('.edna-builder__text .edna-button--main');
    const after = inFrame().getElementById('words')!;
    expect(after.outerHTML).not.toContain('ProseMirror');
    expect(after.textContent).toBe('Words and more');
    await press('[data-tool="undo"]');
    expect(inFrame().getElementById('words')!.textContent).toBe('Words');
  });

  it('says which address counts when a box and something in it both have one', async () => {
    await start((host) =>
      host.page.set({
        html: '<section><div><div id="card" style="padding:9px"><h3>T</h3><a id="go" href="/go" style="display:inline-block">Go</a></div></div></section>',
      }),
    );
    const note = () => root.querySelector('.edna-settings__note')?.textContent ?? '';
    await select('go');
    expect(note()).toBe('');
    await select('card');
    const box = root.querySelector<HTMLInputElement>('[data-setting="href"] input')!;
    box.value = 'example.com';
    box.dispatchEvent(new Event('change'));
    await settle();
    expect(note()).toContain('Everything in this box');
    expect(last().html).toContain('<a id="card" href="https://example.com" class="edna-link">');
    await select('go');
    expect(note()).toContain('The box around this');
  });

  const note: EdnaElement = {
    id: 'note',
    label: 'Note',
    group: 'ours',
    settings: [
      { name: 'words', label: 'Words', value: 'Mind the step' },
      { name: 'picture', label: 'Picture', control: 'picture' },
    ],
    render: (set) =>
      ednaHtml`<aside class="note">${set['picture'] && ednaHtml`<img src="${set['picture']}">`}${set['words']}</aside>`,
    css: '.note{color:#aa0000}',
  };

  it('offers the elements of the app, with their own settings and their own CSS', async () => {
    await start((host) => {
      host.setup.set(pageSetup({ elements: [note] }));
      host.labels.set({ 'page.block.note': 'Nota', 'page.set.element.note.words': 'Palabras' });
    });
    expect(root.querySelector('[data-block="note"]')!.textContent).toContain('Nota');
    await select('title');
    await press('[data-block="note"]');
    expect(root.querySelector('.edna-settings__name')!.textContent).toBe('Nota');
    const words = root.querySelector('[data-setting="element.note.words"]')!;
    expect(words.querySelector('span')!.textContent).toBe('Palabras');
    const box = words.querySelector<HTMLInputElement>('input')!;
    expect(box.value).toBe('Mind the step');
    box.value = 'Wet <paint>';
    box.dispatchEvent(new Event('change'));
    await settle();
    expect(last().html).toContain('<aside class="note">Wet &lt;paint&gt;</aside></div>');
    expect(last().css).toContain('/*note*/.note{color:#aa0000}/*.*/');
    const styles = Array.from(inFrame().querySelectorAll('style'), (each) => each.textContent);
    expect(styles.join('')).toContain('.note{color:#aa0000}'); // and while it is built
    expect(inFrame().querySelector('aside')!.textContent).toBe('Wet <paint>');
    expect(builderLabels(pageSetup({ elements: [note] }))['page.set.element.note.words']).toBe(
      'Words',
    );
  });

  it('takes a picture from the app, with what it shows', async () => {
    const asked: string[] = [];
    await start((host) =>
      host.setup.set(
        pageSetup({
          elements: [note],
          pictures: {
            library: async ({ search }) => {
              asked.push(search);
              return { pictures: [{ src: '/kept/rose.png', name: 'Rose', alt: 'A red rose' }] };
            },
          },
        }),
      ),
    );
    await select('title');
    await press('[data-block="picture"]');
    await press('[data-setting="picture"] [data-library="open"]');
    expect(asked).toEqual(['']);
    await press('.edna-library__one');
    expect(last().html).toMatch(/<img alt="A red rose" src="\/kept\/rose.png"/);
    expect(root.querySelector('dialog')!.open).toBe(false);

    await press('[data-block="note"]'); // a setting of an element takes one the same way
    await press('[data-setting="element.note.picture"] [data-library="open"]');
    await press('.edna-library__one');
    expect(last().html).toContain(
      '<aside class="note"><img src="/kept/rose.png">Mind the step</aside>',
    );
  });

  it('takes the other files of a picture that is chosen, and says that it has them', async () => {
    await start((host) =>
      host.setup.set(
        pageSetup({
          pictures: {
            library: async () => ({
              pictures: [
                {
                  src: '/kept/rose.jpg',
                  alt: 'A red rose',
                  sources: [
                    { srcset: '/kept/rose.avif', type: 'image/avif' },
                    { srcset: '/kept/rose.webp', type: 'image/webp' },
                  ],
                },
              ],
            }),
          },
        }),
      ),
    );
    await select('title');
    await press('[data-block="picture"]');
    expect(root.querySelector('[data-files]')).toBeNull();
    await press('[data-setting="picture"] [data-library="open"]');
    await press('.edna-library__one');
    expect(last().html).toMatch(
      /<picture style="display: contents"><source srcset="\/kept\/rose.avif" type="image\/avif"><source srcset="\/kept\/rose.webp" type="image\/webp"><img alt="A red rose" src="\/kept\/rose.jpg"/,
    );
    expect(root.querySelector('[data-files]')!.textContent).toContain('AVIF, WEBP');
    // Another picture by its address has none of them.
    const box = root.querySelector<HTMLInputElement>('[data-setting="picture"] input[type="url"]')!;
    box.value = 'https://example.com/tulip.png';
    box.dispatchEvent(new Event('change'));
    await settle();
    expect(last().html).not.toContain('<picture');
    expect(root.querySelector('[data-files]')).toBeNull();
  });

  it('gives a picture a caption, and the cursor is in it', async () => {
    await start((host) =>
      host.page.set({
        html: '<section><div id="in"><img id="pic" src="a.png" style="width:50%"></div></section>',
      }),
    );
    await select('pic');
    const box = () => root.querySelector<HTMLInputElement>('[data-setting="caption"] input')!;
    expect(box().checked).toBe(false);
    box().click();
    await settle();
    const { typing } = fixture.debugElement.children[0]!.componentInstance as unknown as {
      typing(): { component: { get(name: string): unknown }; editor: Editor } | null;
    };
    expect(typing()!.component.get('tagName')).toBe('figcaption');
    expect(inFrame().querySelector('figure > img + figcaption.ProseMirror')).not.toBeNull();
    typing()!.editor.commands.insertContent('A tulip');
    await settle();
    await press('.edna-builder__text .edna-button--main');
    expect(last().html).toMatch(
      /<figure id="[^"]+"><img id="pic" src="a.png"><figcaption id="[^"]+">A tulip<\/figcaption><\/figure>/,
    );
    await select('pic');
    expect(box().checked).toBe(true);
    box().click();
    await settle();
    expect(last().html).toContain('<div id="in"><img id="pic" src="a.png"></div>');
    expect(last().css).toMatch(/#pic\{width:50%;?\}/);
  });

  it('shows what went wrong under the tools for a text, while a text is written', async () => {
    await start();
    const inside = fixture.debugElement.children[0]!.componentInstance as unknown as {
      problem: { set(text: string): void };
    };
    await select('words');
    await press('[data-tool="page.write"]');
    inside.problem.set('Something went wrong.');
    await settle();
    expect(root.querySelectorAll('.edna-builder__problem')).toHaveLength(1);
    expect(root.querySelector('.edna-builder__text .edna-builder__problem')!.textContent).toBe(
      'Something went wrong.',
    );
    await press('.edna-builder__text .edna-button--main');
    expect(root.querySelector('.edna-builder__text')).toBeNull();
  });

  it('builds the page with the styles of the site, which are no part of the page', async () => {
    await start((host) => {
      host.setup.set(
        pageSetup({ siteCss: '.post-body h2 { color: rgb(1, 2, 3); }', siteClass: 'post-body' }),
      );
      host.page.set({ html: '<h2 id="title">Title</h2><p>Words</p><p>More words</p>' });
    });
    expect(inFrame().documentElement.className).toBe('post-body');
    expect(
      Array.from(inFrame().querySelectorAll('style'), (each) => each.textContent).join(''),
    ).toContain('.post-body h2 { color: rgb(1, 2, 3); }');
    await press('[data-block="text"]');
    expect(last().css).not.toContain('rgb(1, 2, 3)');
    expect(last().css).not.toContain('#010203');
    // The site says what its letters are: the page gets none of its own.
    expect(last().css).not.toContain('font-family');
  });

  it('finds words on the whole page, and writes others in their place', async () => {
    await start((host) =>
      host.page.set({
        html: '<section><div style="display:flex"><h2 id="title">Tulips</h2><p id="words">A tulip is a <b>tu</b>lip.</p><p id="more" class="x">No flower here.</p></div></section>',
      }),
    );
    const type = async (which: string, value: string) => {
      const box = root.querySelector<HTMLInputElement>(`[data-find="${which}"]`)!;
      box.value = value;
      box.dispatchEvent(new Event('input'));
      await settle();
    };
    const count = () => root.querySelector('[data-find="count"]')!.textContent;
    expect(root.querySelector('edna-builder-find')).toBeNull();
    await press('[data-tool="find"]');
    expect(document.activeElement).toBe(root.querySelector('[data-find="words"]'));
    await type('words', 'tulip');
    expect(count()).toBe('1 / 3');
    expect(stage().selected()!.getId()).toBe('title');
    await press('[data-find="next"]');
    expect(count()).toBe('2 / 3');
    expect(stage().selected()!.getId()).toBe('words');
    await press('[data-find="previous"]');
    await press('[data-find="previous"]');
    expect(count()).toBe('3 / 3');

    await type('by', 'rose');
    await press('[data-find="one"]');
    expect(last().html).toContain('<p id="words">A tulip is a <b>rose</b>.</p>');
    expect(count()).toBe('2 / 2');
    await press('[data-find="all"]');
    expect(last().html).toContain(
      '<h2 id="title">roses</h2><p id="words">A rose is a <b>rose</b>.</p>',
    );
    expect(root.querySelector('[data-find="said"]')!.textContent).toBe('Places changed: 2');
    expect(count()).toBe('0');
    await press('[data-tool="undo"]');
    expect(last().html).toContain(
      '<h2 id="title">Tulips</h2><p id="words">A tulip is a <b>rose</b>.</p>',
    );
    expect(root.querySelector('[data-find="said"]')).toBeNull(); // it is no longer so

    await type('words', 'daisy');
    expect(root.querySelector('[data-find="said"]')!.textContent).toBe(
      'These words are not on the page.',
    );
    await press('[data-find="close"]');
    expect(root.querySelector('edna-builder-find')).toBeNull();
    // Its key, on the page.
    inFrame().body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    await settle();
    expect(root.querySelector('edna-builder-find')).not.toBeNull();
  });

  it('offers no pictures of the app when it has none', async () => {
    await start();
    await select('title');
    await press('[data-block="picture"]');
    expect(root.querySelector('[data-library="open"]')).toBeNull();
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('answers the keys', async () => {
    await start();
    await select('title');
    const key = async (name: string, more: KeyboardEventInit = {}) => {
      inFrame().body.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }),
      );
      await settle();
    };
    await key('ArrowDown', { altKey: true, shiftKey: true });
    expect(last().html).toMatch(/Words.*Title/);
    await key('d', { ctrlKey: true });
    expect(last().html.match(/Title/g)).toHaveLength(2);
    await key('Delete');
    expect(last().html.match(/Title/g)).toHaveLength(1);
    await key('z', { ctrlKey: true });
    expect(last().html.match(/Title/g)).toHaveLength(2);
    await select('title');
    await key('Escape');
    expect(stage().selected()!.getId()).toBe('s');
  });

  it('offers no free placing when the app does not want it', async () => {
    await start((host) => host.setup.set(pageSetup({ free: false })));
    await select('title');
    expect(root.querySelector('[data-tool="freely"]')).toBeNull();
    expect(root.querySelector('[data-tool="page.free"]')).toBeNull();
  });

  it('shows the words of the app', async () => {
    await start((host) => host.labels.set({ 'page.block.text': 'Texto', 'page.phone': 'x' }));
    expect(root.querySelector('[data-block="text"]')!.textContent).toContain('Texto');
    expect(root.querySelector('[data-block="button"]')!.textContent).toContain('Button');
  });

  it('can say every label it shows', async () => {
    const labels = builderLabels(pageSetup());
    for (const key of ['page.block.cards', 'page.width.phone', 'page.set.stands.center', 'bold']) {
      expect(labels[key]).toBeTruthy();
    }
  });

  it('takes them out of a project too', async () => {
    await start();
    await press('[data-block="picture"]');
    const page = JSON.parse(
      JSON.stringify(last())
        .replace('"alt":""', '"alt":"","onerror":"x()"')
        .replace('Title', 'Title<img src=x onerror=x()>'),
    ) as EdnaPage & { project: { of: string; things: Record<string, unknown>[] } };
    page.project.things[0]!['script'] = 'x()';
    page.project.of = markOf(page.html, page.css); // as somebody who knows how would do
    expect(JSON.stringify(page.project)).toContain('onerror');
    fixture.componentInstance.page.set(page);
    await settle();
    expect(inFrame().body.textContent).toContain('Title');
    expect(inFrame().querySelector('[data-gjs-type="edna-picture"]')).not.toBeNull();
    expect(inFrame().body.innerHTML).not.toContain('onerror');
    expect(JSON.stringify(stage().save().project)).not.toMatch(/onerror|script/);
  });

  it('keeps every id, and no name that could get in the way', async () => {
    await start((host) =>
      host.page.set({
        html: '<section id="title"><div><img id="pic" name="body" src="a.png"></div></section>',
        css: '#title{color:red}',
      }),
    );
    const { html, css } = stage().save();
    expect(html).toContain('<section id="title">');
    expect(html).not.toContain('name=');
    expect(css).toContain('#title{color:red;}');
  });

  it('leaves nothing behind', async () => {
    const watched = new Set<object>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {
          watched.add(this);
        }
        disconnect(): void {
          watched.delete(this);
        }
      },
    );
    await start();
    expect(watched.size).toBe(2); // the room there is, and the page in its frame
    fixture.destroy();
    expect(document.querySelector('iframe')).toBeNull();
    expect(watched.size).toBe(0);
    vi.unstubAllGlobals();
  });

  it('says what a page was opened from, and when it had to be put together again', async () => {
    await start();
    const { opened } = fixture.componentInstance;
    expect(opened).toEqual(['html']);
    expect(root.querySelector('.edna-builder__notice')).toBeNull(); // nobody expected more of plain HTML
    await press('[data-block="cards"]');
    const page = JSON.parse(JSON.stringify(last())) as EdnaPage;

    fixture.componentInstance.page.set({ html: '' });
    await settle();
    fixture.componentInstance.page.set(page);
    await settle();
    expect(opened.slice(1)).toEqual(['nothing', 'project']);
    expect(root.querySelector('.edna-builder__notice')).toBeNull();

    // Somebody changed the HTML where it was stored: the project is not the one of this page any more.
    fixture.componentInstance.page.set({
      ...page,
      html: page.html.replace('Title', 'Another title'),
    });
    await settle();
    expect(opened.at(-1)).toBe('html');
    expect(inFrame().body.textContent).toContain('Another title');
    const notice = root.querySelector('.edna-builder__notice')!;
    expect(notice.textContent).toContain('put together again from its HTML');
    expect(notice.getAttribute('role')).toBe('status');
    await press('.edna-builder__notice button');
    expect(root.querySelector('.edna-builder__notice')).toBeNull();
  });

  it('shares the look of a thing from its settings, and ends it', async () => {
    await start();
    await select('title');
    const one = (id: string) => root.querySelector<HTMLElement>(`[data-setting="${id}"]`);
    expect(one('sharedLook')).toBeNull();
    const name = one('lookNew')!.querySelector('input')!;
    name.value = 'Big title';
    name.dispatchEvent(new Event('change'));
    await settle();
    expect(last().html).toContain('class="edna-look-big-title"');
    expect(
      Array.from(one('sharedLook')!.querySelectorAll('option'), (each) => each.textContent?.trim()),
    ).toEqual(['Only itself', 'Big title']);
    expect(one('sharedLook')!.querySelector('select')!.value).toBe('edna-look-big-title');
    // The same name again is refused, in words.
    await select('words');
    const again = one('lookNew')!.querySelector('input')!;
    again.value = 'big title';
    again.dispatchEvent(new Event('change'));
    await settle();
    expect(root.querySelector('.edna-settings')!.textContent).toContain('has that name already');
    await select('title');
    one('lookStop')!.querySelector('button')!.click();
    await settle();
    expect(last().html).not.toContain('edna-look');
    expect(one('lookStop')).toBeNull();
  });

  it('loads the fonts of the app into the page, and writes the ones a page uses', async () => {
    const webFonts = [{ family: 'Inter', src: '/fonts/inter.woff2', weight: '100 900' }];
    await start((host) =>
      host.setup.set(
        pageSetup({
          fonts: [{ value: '"Inter", sans-serif', label: 'Inter' }],
          webFonts,
        }),
      ),
    );
    const styles = Array.from(inFrame().querySelectorAll('style'), (each) => each.textContent).join(
      '',
    );
    expect(styles).toContain('@font-face{font-family:"Inter";src:url("/fonts/inter.woff2")');
    await select('title');
    stage().edit(() =>
      stage().setStyle(stage().selected()!, { 'font-family': '"Inter", sans-serif' }),
    );
    await settle();
    expect(last().css).toMatch(/^\/\*font-0\*\/@font-face\{font-family:"Inter"/);
  });

  it('loads the script of an element that draws itself, and keeps its tag', async () => {
    const map: EdnaElement = {
      id: 'map',
      label: 'Map',
      settings: [{ name: 'zoom', label: 'Zoom', value: '3' }],
      render: ({ zoom }) => ednaHtml`<garden-map zoom="${zoom}"></garden-map>`,
      component: { tag: 'garden-map', script: '/garden-map.js' },
    };
    await start((host) => host.setup.set(pageSetup({ elements: [map] })));
    const script = inFrame().querySelector<HTMLScriptElement>('script[type="module"]')!;
    expect(script.getAttribute('src')).toBe('/garden-map.js');
    await press('[data-block="map"]');
    expect(last().html).toContain('<garden-map zoom="3"></garden-map>');
    expect(last().html).not.toContain('<script');
  });
});
