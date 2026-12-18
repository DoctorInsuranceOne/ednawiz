import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideEdnaWiz } from 'ednawiz';
import {
  type Editor,
  type EdnaTextPart,
  type EdnaTextProfile,
  type EdnaVariable,
  EdnaRichText,
  Node,
  arrange,
  fullTextProfile,
  images,
  links,
  textLabels,
  textStyle,
  variables,
} from '../public-api';

@Component({
  imports: [EdnaRichText],
  template: `
    <edna-rich-text
      [value]="html()"
      [profile]="profile()"
      [readonly]="readonly()"
      [labels]="labels()"
      [placeholder]="placeholder()"
      label="Letter"
      (valueChange)="said.push($event); html.set($event)"
    />
  `,
})
class Host {
  readonly html = signal('<p>The garden opens at nine.</p>');
  readonly profile = signal<EdnaTextProfile | undefined>(undefined);
  readonly readonly = signal(false);
  readonly labels = signal<Record<string, string>>({});
  readonly placeholder = signal('');
  readonly said: string[] = [];
}

describe('EdnaRichText', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let element: HTMLElement;

  const settle = () => fixture.whenStable();
  const editor = (): Editor => fixture.debugElement.children[0]!.componentInstance.editor();
  const tool = (id: string) => element.querySelector<HTMLElement>(`[data-tool="${id}"]`)!;
  const opener = (id: string) => tool(id).querySelector<HTMLButtonElement>('button')!;
  const text = () => element.querySelector<HTMLElement>('.edna-text')!;

  async function start(prepare?: (host: Host) => void): Promise<void> {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    element = fixture.nativeElement;
    document.body.append(element);
    prepare?.(host);
    await settle();
  }

  afterEach(() => {
    fixture?.destroy();
    element?.remove();
  });

  describe('the value', () => {
    it('is shown, and opening it is not a change', async () => {
      await start((each) => each.html.set('<div><b>Old</b> tags</div>\n'));
      expect(text().innerHTML).toContain('<strong>Old</strong> tags');
      expect(host.said).toEqual([]);
    });

    it('is given back when the person changes the text', async () => {
      await start();
      editor().commands.insertContentAt(1, 'Yes. ');
      await settle();
      expect(host.said).toEqual(['<p>Yes. The garden opens at nine.</p>']);
    });

    it('is not given back for a change that leaves the HTML as it was', async () => {
      await start();
      editor().commands.setTextSelection(4);
      editor().chain().toggleBold().toggleBold().run();
      await settle();
      expect(host.said).toEqual([]);
    });

    it('follows the host without telling it, and undo does not bring back the text before', async () => {
      await start();
      editor().commands.insertContentAt(1, 'Yes. ');
      await settle();
      host.said.length = 0;
      host.html.set('<p>Another text.</p>');
      await settle();
      expect(text().textContent).toBe('Another text.');
      expect(editor().can().undo()).toBe(false);
      expect(host.said).toEqual([]);
    });

    it('keeps the cursor when the host gives back what it was just told', async () => {
      await start();
      editor().commands.setTextSelection(5);
      editor().commands.insertContent('big ');
      await settle();
      expect(editor().state.selection.from).toBe(9);
    });
  });

  describe('the toolbar', () => {
    it('shows what is selected, and applies to it', async () => {
      await start((each) => each.html.set('<p>The <strong>garden</strong> opens.</p>'));
      expect(tool('bold').getAttribute('aria-pressed')).toBe('false');
      editor().commands.setTextSelection({ from: 5, to: 11 });
      await settle();
      expect(tool('bold').getAttribute('aria-pressed')).toBe('true');
      tool('italic').click();
      await settle();
      expect(host.html()).toBe('<p>The <strong><em>garden</em></strong> opens.</p>');
    });

    it('turns undo on only when there is something to undo', async () => {
      await start();
      expect((tool('undo') as HTMLButtonElement).disabled).toBe(true);
      editor().commands.insertContentAt(1, 'Yes. ');
      await settle();
      tool('undo').click();
      await settle();
      expect(host.html()).toBe('<p>The garden opens at nine.</p>');
    });

    it('chooses the kind of text from the list', async () => {
      await start();
      const list = tool('block') as HTMLSelectElement;
      expect(list.value).toBe('p');
      list.value = 'h2';
      list.dispatchEvent(new Event('change'));
      await settle();
      expect(host.html()).toBe('<h2>The garden opens at nine.</h2>');
      expect(list.value).toBe('h2');
    });

    it('shows a size that is not on the list as it is', async () => {
      await start((each) => each.html.set('<p><span style="font-size: 33px">Big</span></p>'));
      editor().commands.setTextSelection(2);
      await settle();
      expect((tool('textSize') as HTMLSelectElement).value).toBe('33px');
    });

    it('is one stop for the Tab key, and the arrows move inside it', async () => {
      await start();
      const stops = () => [...element.querySelectorAll<HTMLElement>('[data-edna-stop]')];
      expect(stops().filter((each) => each.tabIndex === 0).length).toBe(1);
      const first = stops().find((each) => each.tabIndex === 0)!;
      first.focus();
      first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).not.toBe(first);
      expect((document.activeElement as HTMLElement).tabIndex).toBe(0);
      expect(first.tabIndex).toBe(-1);
    });

    it('is reached from the text with Alt and F10', async () => {
      await start();
      text().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'F10', altKey: true, bubbles: true }),
      );
      expect(document.activeElement?.hasAttribute('data-edna-stop')).toBe(true);
    });

    it('closes an open menu on Escape, and when the person goes on typing', async () => {
      await start();
      const press = (key: string) =>
        text().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      for (const key of ['Escape', 'a']) {
        opener('moreStyles').click();
        await settle();
        expect(tool('superscript')).not.toBeNull();
        press('Shift');
        await settle();
        expect(tool('superscript')).not.toBeNull();
        press(key);
        await settle();
        expect(tool('superscript')).toBeNull();
      }
    });

    it('puts in a table of the size that was chosen', async () => {
      await start((each) => each.html.set(''));
      opener('table').click();
      await settle();
      tool('table').querySelector<HTMLElement>('[aria-label="3 × 4"]')!.click();
      await settle();
      expect(text().querySelectorAll('tr').length).toBe(3);
      expect(text().querySelectorAll('th').length).toBe(4);
      // A table may stand in a cell of another one.
      expect(opener('table').disabled).toBe(false);
    });

    it('takes a picture from the app, with what it shows', async () => {
      await start((each) => {
        each.html.set('<p>a</p>');
        each.profile.set({
          parts: [
            images({
              library: async () => ({ pictures: [{ src: '/kept/rose.png', alt: 'A red rose' }] }),
            }),
          ],
        });
      });
      opener('image').click();
      await settle();
      const own = tool('image').querySelector<HTMLElement>('[data-form="library"]')!;
      expect(own.textContent).toContain('From your pictures');
      own.click();
      await new Promise((resolve) => setTimeout(resolve));
      await settle();
      element.querySelector<HTMLElement>('.edna-library__one')!.click();
      await settle();
      expect(host.html()).toContain('<img src="/kept/rose.png" alt="A red rose"');
      expect(
        textLabels({ parts: [images({ library: async () => ({ pictures: [] }) })] }),
      ).toMatchObject({
        'image.library': 'From your pictures',
        pictures: 'Your pictures',
      });
    });

    it('offers no pictures of the app when it has none', async () => {
      await start();
      opener('image').click();
      await settle();
      expect(tool('image').querySelector('[data-form="library"]')).toBeNull();
    });

    it('has the table tools beside the table the cursor is in', async () => {
      await start((each) =>
        each.html.set('<p>a</p><table><tbody><tr><td>b</td></tr></tbody></table>'),
      );
      const beside = () => element.querySelector('edna-text-beside edna-bar');
      editor().commands.setTextSelection(1);
      await settle();
      expect(beside()).toBeNull();
      editor().commands.setTextSelection(7);
      await settle();
      expect(beside()?.querySelector('[data-tool="tableRows"]')).not.toBeNull();
      opener('tableRows').click();
      await settle();
      tool('rowBelow').click();
      await settle();
      tool('rowBelow').click(); // the menu stays open for another one
      await settle();
      expect(text().querySelectorAll('tr').length).toBe(3);
    });
  });

  describe('links', () => {
    async function type(address: string): Promise<void> {
      opener('link').click();
      await settle();
      const box = tool('link').querySelector('input')!;
      box.value = address;
      box.form!.dispatchEvent(new SubmitEvent('submit', { cancelable: true, bubbles: true }));
      await settle();
    }

    it('go on what is selected, with https when it was left out', async () => {
      await start();
      editor().commands.setTextSelection({ from: 5, to: 11 });
      await type('example.com/garden');
      expect(host.html()).toBe(
        '<p>The <a href="https://example.com/garden">garden</a> opens at nine.</p>',
      );
    });

    it('are put in as text when nothing is selected', async () => {
      await start((each) => each.html.set('<p></p>'));
      await type('ana@example.com');
      expect(host.html()).toBe('<p><a href="mailto:ana@example.com">ana@example.com</a></p>');
    });

    it('that could run code are refused, with a reason', async () => {
      await start();
      editor().commands.setTextSelection({ from: 5, to: 11 });
      await type('javascript:alert(1)');
      expect(tool('link').querySelector('[role="alert"]')?.textContent).toContain('cannot be used');
      expect(host.said).toEqual([]);
    });

    it('follow the rule of the host', async () => {
      await start((each) =>
        each.profile.set({
          parts: [links({ accepts: (href) => href.startsWith('https://example.com') })],
        }),
      );
      editor().commands.setTextSelection({ from: 5, to: 11 });
      await type('https://elsewhere.test');
      expect(host.said).toEqual([]);
      host.html.set(
        '<p><a href="https://elsewhere.test">a</a> <a href="https://example.com">b</a></p>',
      );
      await settle();
      expect(text().querySelectorAll('a').length).toBe(1);
    });
  });

  describe('pictures', () => {
    const file = (bytes: number, type = 'image/png') =>
      new File([new Uint8Array(bytes)], 'a.png', { type });
    const picture = () => text().querySelector<HTMLElement>('.edna-picture')!;

    async function choose(chosen: File): Promise<void> {
      opener('image').click();
      await settle();
      const box = tool('image').querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(box, 'files', { value: [chosen], configurable: true });
      box.dispatchEvent(new Event('change'));
      await new Promise((done) => setTimeout(done, 20));
      await settle();
    }

    it('are written inside the HTML when the host stores none', async () => {
      await start();
      await choose(file(3));
      expect(host.html()).toContain('<img src="data:image/png;base64,AAAA"');
    });

    it('that are too large or of another kind are refused, with a reason', async () => {
      await start();
      const why = () => tool('image').querySelector('[role="alert"]')?.textContent;
      await choose(file(2 * 1024 * 1024 + 1));
      expect(why()).toContain('2048');
      opener('image').click();
      await choose(file(3, 'image/tiff'));
      expect(why()).toContain('PNG, JPEG, GIF');
      expect(host.said).toEqual([]);
    });

    it('are stored by the host when it says how', async () => {
      await start((each) =>
        each.profile.set({
          parts: [images({ upload: async ({ name }) => `https://example.com/${name}` })],
        }),
      );
      await choose(file(3));
      expect(host.html()).toContain('<img src="https://example.com/a.png"');
    });

    it('have their tools beside them, and stay selected after each', async () => {
      await start((each) => each.html.set('<p>a</p><img src="/a.png"><p>b</p>'));
      expect(tool('imageCenter')).toBeNull();
      picture()
        .querySelector('img')!
        .dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointerup'));
      await settle();
      tool('imageCenter').click();
      await settle();
      expect(host.html()).toContain('margin-left: auto; margin-right: auto');
      expect(tool('imageCenter').getAttribute('aria-pressed')).toBe('true');
      expect(picture().className).toContain('edna-picture--on');
    });

    it('are resized by a corner, in one step of the history', async () => {
      await start((each) => each.html.set('<p>a</p><img src="/a.png" width="200">'));
      // jsdom measures nothing, so the page says how wide things are.
      picture().getBoundingClientRect = () => ({ width: 200, height: 100 }) as DOMRect;
      Object.defineProperty(text(), 'clientWidth', { value: 600 });
      const corner = picture().querySelector('.edna-picture__corner--bottom-right')!;
      const point = (type: string, x: number) =>
        new PointerEvent(type, { clientX: x, button: 0, pointerId: 1, bubbles: true });
      corner.dispatchEvent(point('pointerdown', 100));
      for (const x of [110, 140, 180]) window.dispatchEvent(point('pointermove', x));
      expect(picture().style.width).toBe('280px');
      expect(host.said).toEqual([]);
      window.dispatchEvent(point('pointerup', 180));
      await settle();
      expect(host.html()).toContain('width="280" style="width: 280px;');
      tool('undo').click();
      await settle();
      expect(host.html()).toContain('width="200"');
    });

    it('go back to their size when Escape is pressed while resizing', async () => {
      await start((each) => each.html.set('<img src="/a.png" width="200">'));
      picture().getBoundingClientRect = () => ({ width: 200, height: 100 }) as DOMRect;
      Object.defineProperty(text(), 'clientWidth', { value: 600 });
      const corner = picture().querySelector('.edna-picture__corner--top-left')!;
      const point = (type: string, x: number) =>
        new PointerEvent(type, { clientX: x, button: 0, pointerId: 1, bubbles: true });
      corner.dispatchEvent(point('pointerdown', 100));
      window.dispatchEvent(point('pointermove', 60));
      expect(picture().style.width).toBe('240px');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      window.dispatchEvent(point('pointerup', 60));
      expect(picture().style.width).toBe('200px');
      expect(host.said).toEqual([]);
    });

    it('cannot be changed when the text can only be read', async () => {
      await start((each) => {
        each.html.set('<img src="/a.png" width="200">');
        each.readonly.set(true);
      });
      picture()
        .querySelector('.edna-picture__corner')!
        .dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 90 }));
      window.dispatchEvent(new PointerEvent('pointerup', { clientX: 90 }));
      await settle();
      expect(host.said).toEqual([]);
      expect(tool('imageCenter')).toBeNull();
    });
  });

  describe('variables', () => {
    const known = signal<EdnaVariable[]>([]);
    const chips = () => [...text().querySelectorAll('.edna-var')];
    const begin = (html: string, list: EdnaVariable[], marks = {}) => {
      known.set(list);
      return start((each) => {
        each.html.set(html);
        each.profile.set({
          parts: [...fullTextProfile().parts, variables({ list: known, ...marks })],
        });
      });
    };
    const name = { name: 'first_name', label: 'First name' };

    it('are shown by their label and written as text', async () => {
      await begin('<p>Dear {{first_name}},</p>', [name]);
      expect(chips().map((each) => each.textContent)).toEqual(['First name']);
      editor().commands.insertContentAt(1, 'My ');
      await settle();
      expect(host.html()).toBe('<p>My Dear {{first_name}},</p>');
    });

    it('may arrive after the text', async () => {
      await begin('<p>Dear {{first_name}},</p>', []);
      expect(chips()).toEqual([]);
      expect(tool('variable')).toBeNull();
      known.set([name]);
      await settle();
      expect(chips().length).toBe(1);
      expect(tool('variable')).not.toBeNull();
      expect(host.said).toEqual([]);
      expect(editor().can().undo()).toBe(false);
    });

    it('are put in from the list', async () => {
      await begin('', [{ name: 'price_table', label: 'Prices', block: true }, name]);
      opener('variable').click();
      await settle();
      const items = [...tool('variable').querySelectorAll<HTMLElement>('.edna-panel button')];
      expect(items.map((each) => each.textContent?.trim())).toEqual([
        'First namefirst_name',
        'Pricesprice_table',
      ]);
      items[1]!.click();
      await settle();
      expect(host.html()).toBe('<p>{{price_table}}</p>');
    });

    it('become a chip when they are typed', async () => {
      await begin('<p>Dear, good day.</p>', [name]);
      editor().commands.command(({ tr }) => !!tr.insertText(' {{ first_name }}', 5));
      await settle();
      expect(chips().length).toBe(1);
      expect(host.html()).toBe('<p>Dear {{ first_name }}, good day.</p>');
    });

    it('are written between the marks the app uses', async () => {
      await begin('<p>Dear %first_name%, 5% of {{this}}</p>', [name], { open: '%', close: '%' });
      expect(chips().map((each) => each.textContent)).toEqual(['First name']);
      opener('variable').click();
      await settle();
      tool('variable').querySelector<HTMLElement>('.edna-panel button')!.click();
      await settle();
      expect(host.html()).toContain('%first_name%');
      expect(host.html()).toContain('5% of {{this}}');
    });

    it('that the app does not know are marked', async () => {
      await begin('<p>{{frist_name}}</p>', [name]);
      expect(chips()[0]?.className).toContain('edna-var--unknown');
      expect(chips()[0]?.textContent).toBe('{{frist_name}}');
    });

    it('stay text inside code, and in an editor without the part', async () => {
      await begin('<pre><code>{{first_name}}</code></pre>', [name]);
      expect(chips()).toEqual([]);
      host.profile.set(fullTextProfile());
      host.html.set('<p>{{first_name}}</p>');
      await settle();
      expect(chips()).toEqual([]);
    });
  });

  describe('what it lets in', () => {
    it('never runs or keeps code from the HTML it opens', async () => {
      const bad = [
        '<p onclick="globalThis.ran = 1">a</p>',
        '<script>globalThis.ran = 1</script>',
        '<img src="x" onerror="globalThis.ran = 1">',
        '<p><a href="javascript:globalThis.ran = 1">b</a></p>',
        '<iframe src="https://example.com"></iframe>',
        '<style>p { color: red }</style>',
        '<p style="position: fixed; background: url(https://example.com/x)">c</p>',
      ].join('');
      await start((each) => each.html.set(bad));
      await new Promise((done) => setTimeout(done, 20));
      editor().commands.insertContentAt(1, 'x');
      await settle();
      expect((globalThis as { ran?: number }).ran).toBeUndefined();
      expect(host.html()).toBe('<p>xa</p><img src="x" style="display: block;"><p>b</p><p>c</p>');
    });

    it('keeps the text and drops what the profile has no part for', async () => {
      await start((each) => {
        each.profile.set({ parts: [textStyle()] });
        each.html.set('<h1>One</h1><ul><li><b>Two</b></li></ul>');
      });
      editor().commands.insertContentAt(1, 'x');
      await settle();
      expect(host.html()).toBe('<p>xOne</p><p><strong>Two</strong></p>');
    });
  });

  describe('moving blocks', () => {
    const three = '<p>One</p><p>Two</p><p>Three</p>';

    it('is done with Alt, Shift and the arrows, and the cursor goes along', async () => {
      await start((each) => each.html.set(three));
      editor().commands.setTextSelection(8); // in "Two"
      const arrow = (key: string) =>
        text().dispatchEvent(
          new KeyboardEvent('keydown', { key, altKey: true, shiftKey: true, bubbles: true }),
        );
      arrow('ArrowDown');
      await settle();
      expect(host.html()).toBe('<p>One</p><p>Three</p><p>Two</p>');
      editor().commands.insertContent('!');
      await settle();
      expect(host.html()).toBe('<p>One</p><p>Three</p><p>Tw!o</p>');
      arrow('ArrowDown'); // already the last one
      await settle();
      expect(host.html()).toBe('<p>One</p><p>Three</p><p>Tw!o</p>');
    });

    it('has tools beside a block that was picked', async () => {
      await start((each) => each.html.set(three));
      expect(tool('moveUp')).toBeNull();
      editor().commands.setNodeSelection(5);
      await settle();
      tool('moveUp').click();
      await settle();
      expect(host.html()).toBe('<p>Two</p><p>One</p><p>Three</p>');
      tool('delete').click();
      await settle();
      expect(host.html()).toBe('<p>One</p><p>Three</p>');
    });

    it('is not there without its part', async () => {
      await start((each) => each.profile.set({ parts: [textStyle()] }));
      expect(element.querySelector('.edna-grip')).toBeNull();
      host.profile.set({ parts: [arrange()] });
      await settle();
      expect(element.querySelectorAll('.edna-grip').length).toBe(1);
    });
  });

  describe('settings', () => {
    it('can only be read when the host says so', async () => {
      await start((each) => each.readonly.set(true));
      expect(text().getAttribute('contenteditable')).toBe('false');
      expect(element.querySelector('[data-edna-stop]')).toBeNull();
      host.readonly.set(false);
      await settle();
      expect(text().getAttribute('contenteditable')).toBe('true');
      expect(element.querySelector('[data-edna-stop]')).not.toBeNull();
    });

    it('is named for screen readers and shows a hint while it is empty', async () => {
      await start((each) => {
        each.html.set('');
        each.placeholder.set('Write the letter');
      });
      expect(text().getAttribute('aria-label')).toBe('Letter');
      expect(text().querySelector('p')?.getAttribute('data-placeholder')).toBe('Write the letter');
    });

    it('keeps the text when the profile changes', async () => {
      await start();
      host.profile.set({ parts: [textStyle()] });
      await settle();
      expect(text().textContent).toBe('The garden opens at nine.');
      expect(tool('table')).toBeNull();
      expect(element.querySelectorAll('.edna-text').length).toBe(1);
      expect(host.said).toEqual([]);
    });

    it('speaks the language of the app, and an editor may have its own words', async () => {
      TestBed.configureTestingModule({
        providers: [provideEdnaWiz({ labels: { bold: 'Negrita', italic: 'Cursiva' } })],
      });
      await start((each) => each.labels.set({ italic: 'Itálica' }));
      expect(tool('bold').getAttribute('aria-label')).toBe('Negrita');
      expect(tool('italic').getAttribute('aria-label')).toBe('Itálica');
      expect(tool('underline').getAttribute('aria-label')).toBe('Underline');
    });

    it('lists every label there is to translate', () => {
      const labels = textLabels(fullTextProfile());
      expect(labels).toMatchObject({
        bold: 'Bold',
        'block.h1': 'Heading 1',
        'textSize.none': 'Usual size',
        'link.href': 'Address',
        tableRows: 'Rows',
        'image.file': 'Choose a file',
        undo: 'Undo',
        apply: 'Apply',
        'image.size': expect.any(String),
      });
    });
  });

  it('takes a part the host wrote, with its own element and tool', async () => {
    const note: EdnaTextPart = {
      name: 'note',
      extensions: [
        Node.create({
          name: 'note',
          group: 'block',
          content: 'inline*',
          parseHTML: () => [{ tag: 'aside' }],
          renderHTML: () => ['aside', 0],
        }),
      ],
      tools: [
        {
          kind: 'button',
          id: 'note',
          label: 'Note',
          group: 'ours',
          text: 'Note',
          run: (each) => each.chain().focus().setNode('note').run(),
          active: (each) => each.isActive('note'),
        },
      ],
    };
    await start((each) => each.profile.set({ parts: [textStyle(), note] }));
    tool('note').click();
    await settle();
    expect(host.html()).toBe('<aside>The garden opens at nine.</aside>');
    expect(tool('note').getAttribute('aria-pressed')).toBe('true');
  });
});
