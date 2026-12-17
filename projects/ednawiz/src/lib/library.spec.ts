import { Component, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { EdnaPictureLibrary } from './library';
import type { EdnaPicture, EdnaPictureOptions, EdnaPictureQuery } from './picture';

const ALL: EdnaPicture[] = ['Rose', 'Tulip', 'Iris', 'Tulip tree'].map((name) => ({
  name,
  src: `/${name.toLowerCase().replace(' ', '-')}.png`,
  alt: `A ${name.toLowerCase()}`,
}));

@Component({
  imports: [EdnaPictureLibrary],
  template: `<edna-picture-library
    [options]="options()"
    [say]="say"
    (picked)="picked.push($event)"
  />`,
})
class Host {
  readonly asked: EdnaPictureQuery[] = [];
  readonly picked: EdnaPicture[] = [];
  readonly options = signal<EdnaPictureOptions>({
    library: async (query) => {
      this.asked.push(query);
      const found = ALL.filter(({ name = '' }) => name.toLowerCase().includes(query.search));
      const from = Number(query.next ?? 0);
      return {
        pictures: found.slice(from, from + 2),
        ...(from + 2 < found.length ? { next: String(from + 2) } : {}),
      };
    },
  });
  readonly say = (_key: string, english: string) => english;
  readonly library = viewChild.required(EdnaPictureLibrary);
}

describe('the pictures of the app', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let root: HTMLElement;

  const settle = async (ms = 0) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await fixture.whenStable();
  };
  const names = () =>
    Array.from(root.querySelectorAll('.edna-library__one span'), (each) => each.textContent);
  const button = (name: string) =>
    root.querySelector<HTMLButtonElement>(`[data-library="${name}"]`);
  const find = async (typed: string) => {
    const box = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    box.value = typed;
    box.dispatchEvent(new Event('input'));
    await settle(300);
  };

  async function open(change?: (host: Host) => void): Promise<void> {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    change?.(host);
    await settle();
    host.library().open();
    await settle();
  }

  afterEach(() => {
    fixture.destroy();
    root.remove();
  });

  it('asks for nothing before it is opened, and shows the first ones when it is', async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    root = fixture.nativeElement as HTMLElement;
    await settle();
    expect(host.asked).toEqual([]);
    expect(root.querySelector('.edna-library__one')).toBeNull();
    host.library().open();
    await settle();
    expect(host.asked).toEqual([{ search: '' }]);
    expect(names()).toEqual(['Rose', 'Tulip']);
    expect(root.querySelector('dialog')!.open).toBe(true);
  });

  it('shows more, from where the last ones ended, until there are no more', async () => {
    await open();
    button('more')!.click();
    await settle();
    expect(host.asked.at(-1)).toEqual({ search: '', next: '2' });
    expect(names()).toEqual(['Rose', 'Tulip', 'Iris', 'Tulip tree']);
    expect(button('more')).toBeNull();
  });

  it('finds by what is typed, from the start again, once the person has stopped typing', async () => {
    await open();
    const box = root.querySelector<HTMLInputElement>('input[type="search"]')!;
    for (const typed of ['t', 'tu', 'tul']) {
      box.value = typed;
      box.dispatchEvent(new Event('input'));
    }
    await settle(300);
    expect(host.asked).toEqual([{ search: '' }, { search: 'tul' }]);
    expect(names()).toEqual(['Tulip', 'Tulip tree']);
    await find('zinnia');
    expect(root.querySelector('.edna-library__say')!.textContent).toContain(
      'No picture has that name',
    );
  });

  it('gives the picture that is chosen, and closes', async () => {
    await open();
    root.querySelectorAll<HTMLElement>('.edna-library__one')[1]!.click();
    await settle();
    expect(host.picked).toEqual([ALL[1]]);
    expect(root.querySelector('dialog')!.open).toBe(false);
    host.library().open(); // at once, before the browser has said that it closed
    await settle();
    expect(root.querySelector('dialog')!.open).toBe(true);
  });

  it('refuses a picture whose address the app does not accept', async () => {
    await open((each) =>
      each.options.update((options) => ({ ...options, accepts: (src) => !src.includes('rose') })),
    );
    root.querySelector<HTMLElement>('.edna-library__one')!.click();
    await settle();
    expect(host.picked).toEqual([]);
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('cannot be used');
  });

  it('says why when the app cannot show them', async () => {
    await open((each) =>
      each.options.set({ library: () => Promise.reject(new Error('You are not signed in.')) }),
    );
    expect(root.querySelector('[role="alert"]')!.textContent).toBe('You are not signed in.');
    expect(root.querySelector('.edna-library__say')).toBeNull();
  });

  it('keeps the answer to the last question when an older one comes late', async () => {
    const answers: (() => void)[] = [];
    await open((each) =>
      each.options.set({
        library: ({ search }) =>
          new Promise((answer) =>
            answers.push(() =>
              answer({ pictures: [{ src: `/${search || 'all'}.png`, name: search || 'all' }] }),
            ),
          ),
      }),
    );
    await find('new');
    answers[1]!();
    await settle();
    answers[0]!(); // the answer for everything, after the one for 'new'
    await settle();
    expect(names()).toEqual(['new']);
  });

  it('stores a new one with the app, and chooses it', async () => {
    const stored: string[] = [];
    await open((each) =>
      each.options.update((options) => ({
        ...options,
        upload: async (file) => {
          stored.push(file.name);
          return '/new.png';
        },
      })),
    );
    const box = root.querySelector<HTMLInputElement>('input[type="file"]')!;
    const give = async (file: File) => {
      Object.defineProperty(box, 'files', { value: [file], configurable: true });
      box.dispatchEvent(new Event('change'));
      await settle(10);
    };
    await give(new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(root.querySelector('[role="alert"]')!.textContent).toContain('This kind of file');
    expect(stored).toEqual([]);
    await give(new File(['x'], 'mine.png', { type: 'image/png' }));
    expect(stored).toEqual(['mine.png']);
    expect(host.picked).toEqual([{ src: '/new.png', name: 'mine.png' }]);
  });

  it('offers no way to add one when the app stores none', async () => {
    await open();
    expect(button('add')).toBeNull();
  });
});
