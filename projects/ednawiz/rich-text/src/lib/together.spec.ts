import { type EdnaTextBench, ednaTextBench } from 'ednawiz/testing';
import {
  type EdnaChangesToSend,
  type EdnaTogether,
  changes,
  fullTextProfile,
  together,
  withParts,
} from '../public-api';

/** The server an app would have: it keeps the changes in the order it took them, and hands them on. */
class Server {
  readonly log: { step: unknown; id: string }[] = [];
  readonly open: EdnaTogether[] = [];
  /** While true, nothing is handed on: as when the network is slow. */
  held = false;
  private seen = new Map<EdnaTogether, number>();

  take(lot: EdnaChangesToSend): void {
    if (lot.version !== this.log.length) return; // it was made on an older text: not taken
    for (const step of lot.steps) this.log.push({ step, id: lot.id });
    if (!this.held) this.tell();
  }

  /** Gives every editor the changes it does not have yet. */
  tell(): void {
    for (const each of this.open) {
      const from = this.seen.get(each) ?? 0;
      const news = this.log.slice(from);
      this.seen.set(each, this.log.length);
      if (news.length) {
        each.receive(
          news.map(({ step }) => step),
          news.map(({ id }) => id),
        );
      }
    }
  }
}

const settle = async () => {
  for (let turn = 0; turn < 20; turn++) await Promise.resolve();
};

function room(html: string, tracked = false) {
  const server = new Server();
  const join = (name: string): { bench: EdnaTextBench; live: EdnaTogether } => {
    const live = together({ version: 0, id: name, send: (lot) => server.take(lot) });
    server.open.push(live);
    const parts = tracked ? [live, changes({ author: () => name })] : [live];
    return { bench: ednaTextBench(withParts(fullTextProfile(), ...parts), html), live };
  };
  return { server, join };
}

describe('several people in one text', () => {
  const TEXT = '<p>The garden opens at nine.</p><p>Come early.</p>';

  it('see what each other writes', async () => {
    const { join, server } = room(TEXT);
    const ana = join('ana');
    const ben = join('ben');
    ana.bench.find('garden', 'after').type(' gate');
    await settle();
    expect(ben.bench.html()).toBe('<p>The garden gate opens at nine.</p><p>Come early.</p>');
    ben.bench.find('early', 'after').type(' and stay late');
    await settle();
    expect(ana.bench.html()).toBe(ben.bench.html());
    expect(ana.live.version()).toBe(server.log.length);
    expect(ben.live.version()).toBe(server.log.length);
    ana.bench.destroy();
    ben.bench.destroy();
  });

  it('end with the same text when they write at the same time', async () => {
    const { join, server } = room(TEXT);
    const ana = join('ana');
    const ben = join('ben');
    server.held = true;
    ana.bench.find('nine').type('ten');
    ben.bench.find('early').type('late');
    ben.bench.find('The', 'after').type(' old');
    await settle();
    server.held = false;
    server.tell();
    await settle();
    server.tell();
    await settle();
    expect(ana.bench.html()).toBe('<p>The old garden opens at ten.</p><p>Come late.</p>');
    expect(ben.bench.html()).toBe(ana.bench.html());
    ana.bench.destroy();
    ben.bench.destroy();
  });

  it('end with the same text when they write at the very same place', async () => {
    const { join, server } = room(TEXT);
    const ana = join('ana');
    const ben = join('ben');
    server.held = true;
    ana.bench.find('garden', 'after').type(' gate');
    ben.bench.find('garden', 'after').type(' shed');
    ben.bench.find('nine').type('eight');
    ana.bench.find('nine').type('ten');
    await settle();
    server.held = false;
    for (let turn = 0; turn < 4; turn++) {
      server.tell();
      await settle();
    }
    expect(ana.bench.html()).toBe(ben.bench.html());
    expect(ana.bench.html()).toContain('gate');
    expect(ana.bench.html()).toContain('shed');
    ana.bench.destroy();
    ben.bench.destroy();
  });

  it('undo only what they did themselves', async () => {
    const { join } = room(TEXT);
    const ana = join('ana');
    const ben = join('ben');
    ana.bench.find('garden', 'after').type(' gate');
    await settle();
    ben.bench.find('early', 'after').type(' today');
    await settle();
    ana.bench.editor.commands.undo();
    await settle();
    expect(ana.bench.html()).toBe('<p>The garden opens at nine.</p><p>Come early today.</p>');
    expect(ben.bench.html()).toBe(ana.bench.html());
    ana.bench.destroy();
    ben.bench.destroy();
  });

  it('see where the others are, by name', async () => {
    const { join } = room(TEXT);
    const ana = join('ana');
    ana.live.others([
      { id: 'ben', name: 'Ben', from: 5, to: 11 },
      { id: 'ana', name: 'Ana', from: 1 },
    ]);
    const page = ana.bench.editor.view.dom;
    expect(
      Array.from(page.querySelectorAll('.edna-person__name'), (each) => each.textContent),
    ).toEqual(['Ben']);
    expect(page.querySelector('.edna-person-chose')?.textContent).toBe('garden');
    ana.live.others([]);
    expect(page.querySelector('.edna-person')).toBeNull();
    ana.bench.destroy();
  });

  it('are told where the person is, and keep each change with the one who made it', async () => {
    const moved: number[] = [];
    const live = together({
      version: 3,
      send: () => undefined,
      moved: ({ from }) => moved.push(from),
    });
    const bench = ednaTextBench(withParts(fullTextProfile(), live), TEXT);
    expect(live.version()).toBe(3);
    bench.find('garden', 'before');
    expect(moved).toEqual([5]);
    bench.destroy();

    const { join } = room(TEXT, true);
    const ana = join('ana');
    const ben = join('ben');
    ana.bench.find('nine').type('ten');
    await settle();
    const html = ben.bench.html().replace(/ datetime="[^"]*"/g, '');
    expect(html).toBe(
      '<p>The garden opens at <del data-by="ana">nine</del><ins data-by="ana">ten</ins>.</p><p>Come early.</p>',
    );
    ana.bench.destroy();
    ben.bench.destroy();
  });
});
