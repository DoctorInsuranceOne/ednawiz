import { ednaTextBench } from 'ednawiz/testing';
import { type EdnaTextProfile, cleanText, fullTextProfile, videos, withParts } from '../public-api';

const profile: EdnaTextProfile = withParts(fullTextProfile(), videos());
const frame = (src: string, more = '') =>
  `<iframe src="${src}" loading="lazy" allowfullscreen="" allow="fullscreen; picture-in-picture; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" style="display: block; width: 100%; max-width: 100%; aspect-ratio: 16 / 9; border: 0px;${more}"></iframe>`;

async function put(
  typed: string,
  with_: EdnaTextProfile = profile,
): Promise<[string | null, string]> {
  const bench = ednaTextBench(with_, '');
  const said = await bench.use('video', { src: typed });
  const html = bench.html();
  bench.destroy();
  return [said, html];
}

describe('videos', () => {
  it('of YouTube are shown in its frame that sets no cookies, from any address of the video', async () => {
    const shown = frame('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    for (const typed of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x',
      'youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
    ]) {
      expect(await put(typed)).toEqual([null, shown]);
    }
    expect((await put('https://youtu.be/dQw4w9WgXcQ?t=90'))[1]).toContain(
      '/embed/dQw4w9WgXcQ?start=90"',
    );
  });

  it('of Vimeo too, with the key of one that is not public', async () => {
    expect((await put('https://vimeo.com/76979871'))[1]).toBe(
      frame('https://player.vimeo.com/video/76979871'),
    );
    expect((await put('https://vimeo.com/76979871/abc123def'))[1]).toContain(
      'https://player.vimeo.com/video/76979871?h=abc123def',
    );
  });

  it('of any other site are refused, with a reason', async () => {
    const refused = 'This is not the address of a video that can be shown here.';
    expect(await put('https://example.com/watch?v=dQw4w9WgXcQ')).toEqual([refused, '<p></p>']);
    expect(await put('javascript:alert(1)')).toEqual([refused, '<p></p>']);
    expect((await put(''))[0]).toBe('Type the address of the video.');
    const none = withParts(fullTextProfile(), videos({ sites: [] }));
    expect((await put('https://youtu.be/dQw4w9WgXcQ', none))[0]).toBe(refused);
  });

  it('that are files are played by the browser itself', async () => {
    expect(await put('/media/walk.mp4')).toEqual([
      null,
      '<video src="/media/walk.mp4" controls="" preload="metadata" style="display: block; width: 100%; max-width: 100%; height: auto;"></video>',
    ]);
    const own = withParts(
      fullTextProfile(),
      videos({ accepts: (src) => src.startsWith('/media/') }),
    );
    expect((await put('https://example.com/walk.mp4', own))[0]).toContain('not the address');
  });

  it('are stored by the app, within the limits it sets', async () => {
    const stored: string[] = [];
    const own = withParts(
      fullTextProfile(),
      videos({
        maxBytes: 10,
        upload: async (file) => {
          stored.push(file.name);
          if (file.name === 'full.mp4') throw new Error('There is no room left.');
          return `/media/${file.name}`;
        },
      }),
    );
    const bench = ednaTextBench(own);
    const file = (name: string, type: string, words = 'x') => new File([words], name, { type });
    expect(await bench.use('video', file('a.mov', 'video/quicktime'))).toContain('MP4, WEBM');
    expect(await bench.use('video', file('a.mp4', 'video/mp4', 'far too long for it'))).toContain(
      'too large',
    );
    expect(await bench.use('video', file('full.mp4', 'video/mp4'))).toBe('There is no room left.');
    expect(await bench.use('video', file('a.mp4', 'video/mp4'))).toBeNull();
    expect(stored).toEqual(['full.mp4', 'a.mp4']);
    expect(bench.html()).toContain('<video src="/media/a.mp4"');
    bench.destroy();
  });

  it('are as wide as they are told, at a side or in the centre, and say what they are', async () => {
    const bench = ednaTextBench(profile);
    await bench.use('video', { src: 'https://youtu.be/dQw4w9WgXcQ' });
    await bench.press('video').use('videoWidth', '50%');
    await bench.use('videoCenter');
    await bench.use('videoTitle', { title: 'A walk in the garden' });
    const html = bench.html();
    expect(html).toContain('title="A walk in the garden"');
    expect(html).toContain(
      'width: 50%; max-width: 100%; aspect-ratio: 16 / 9; margin-left: auto; margin-right: auto; border: 0px;',
    );
    // Opened again, it is the same.
    expect(cleanText(profile, html)).toBe(html);
    bench.destroy();
  });

  it('are kept in a text that is opened only when a site or the app accepts them', () => {
    const opened =
      '<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ" width="560" height="315"></iframe>' +
      '<iframe src="https://example.com/anything"></iframe>' +
      '<video controls><source src="/media/a.webm" type="video/webm"></video>' +
      '<video src="javascript:x"></video>';
    const html = cleanText(profile, opened);
    expect(html).toContain('<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
    expect(html).not.toContain('example.com');
    expect(html).toContain('<video src="/media/a.webm"');
    expect(html).not.toContain('javascript');
    // A profile without the part keeps no video at all.
    expect(cleanText(fullTextProfile(), opened)).toBe('<p></p>');
  });

  it('are a still picture in the editor, until the person plays one there', async () => {
    const bench = ednaTextBench(profile);
    await bench.use('video', { src: 'https://youtu.be/dQw4w9WgXcQ' });
    const page = bench.editor.view.dom;
    expect(page.querySelector('iframe')).toBeNull();
    expect(page.querySelector('.edna-video__name')?.textContent).toContain('YouTube');
    page.querySelector<HTMLButtonElement>('.edna-video__play')!.click();
    expect(page.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    bench.destroy();
  });
});
