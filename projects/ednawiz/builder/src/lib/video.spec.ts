import { buildPage } from '../../../testing/build';
import { builderLabels } from './labels';
import { loadCleaner } from './open';
import { settingsOf } from './settings';
import { pageSetup } from './setup';
import { videoElement } from './video';

const PAGE = '<section id="s"><div id="in" style="display:flex"><h2 id="t">T</h2></div></section>';

describe('a video on a page', () => {
  const video = videoElement();
  const drawn = (address: string, title = '') => String(video.render({ address, title }));

  it('is offered by the usual setup, with words to translate', () => {
    const setup = pageSetup();
    expect(setup.elements.map(({ id }) => id)).toEqual(['video']);
    const labels = builderLabels(setup);
    expect(labels['page.block.video']).toBe('Video');
    expect(labels['page.set.element.video.address']).toBeDefined();
    // A setup with elements of its own has the ones it names, and no other.
    expect(pageSetup({ elements: [] }).elements).toEqual([]);
  });

  it('shows the place it will take until it has an address, and says when one cannot be used', () => {
    expect(drawn('')).toContain('aspect-ratio:16 / 9');
    expect(drawn('')).not.toContain('<iframe');
    expect(drawn('https://example.com/watch?v=1')).toContain('not the address of a video');
    expect(drawn('javascript:alert(1)')).not.toContain('javascript');
  });

  it('is a frame of the site for YouTube and Vimeo, and a player for a file', () => {
    expect(drawn('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'A "walk"')).toContain(
      '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="A &quot;walk&quot;"',
    );
    expect(drawn('vimeo.com/76979871')).toContain('src="https://player.vimeo.com/video/76979871"');
    expect(drawn('/media/walk.mp4')).toContain('<video src="/media/walk.mp4"');
  });

  it('is changed by its settings, and stays one thing', () => {
    const stage = buildPage(PAGE, [video]);
    stage.add(stage.elements.thing(video), stage.byId('in'));
    const [part] = stage.inner(stage.byId('in')).filter((each) => stage.kind(each) === 'element');
    const address = settingsOf(pageSetup()).find(({ id }) => id === 'element.video.address')!;
    address.write!(stage, part!, 'https://youtu.be/dQw4w9WgXcQ');
    const { html } = stage.save();
    expect(html).toContain('data-edna="video"');
    expect(html).toContain('data-address="https://youtu.be/dQw4w9WgXcQ"');
    expect(html).toContain('<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
  });
});

describe('the cleaner of a page', () => {
  it('lets a frame through only when it shows a video, and never what a frame could carry', async () => {
    const clean = await loadCleaner();
    const cleaned = clean(
      '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" allowfullscreen></iframe>' +
        '<iframe src="https://player.vimeo.com/video/76979871" srcdoc="<script>x()</script>"></iframe>' +
        '<iframe src="https://example.com/"></iframe>' +
        '<iframe src="https://www.youtube.com/watch?v=dQw4w9WgXcQ"></iframe>' +
        '<iframe srcdoc="<p>x</p>"></iframe>' +
        '<iframe src="javascript:alert(1)"></iframe><p>kept</p>',
    );
    expect(cleaned.match(/<iframe/g)?.length).toBe(2);
    expect(cleaned).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(cleaned).toContain('player.vimeo.com/video/76979871');
    expect(cleaned).not.toContain('srcdoc');
    expect(cleaned).not.toContain('example.com');
    expect(cleaned).toContain('<p>kept</p>');
  });
});
