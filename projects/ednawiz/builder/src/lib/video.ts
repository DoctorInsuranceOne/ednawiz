import { EDNA_ICONS } from 'ednawiz';
import { ɵusualVideo as usualVideo } from 'ednawiz/rich-text';
import { type EdnaElement, ednaHtml } from './elements';

const BOX =
  'display:grid;place-items:center;aspect-ratio:16 / 9;padding:16px;border-radius:8px;background-color:#0f172a;color:#e2e8f0;font:14px/1.4 system-ui,sans-serif;text-align:center';

/**
 * A video on the page: one of YouTube or Vimeo, by the address a person copied from the browser, or a file
 * by its address. It is in the setup `pageSetup()` gives. A setup with elements of its own names it with
 * them to keep it: `elements: [videoElement(), ...mine]`.
 */
export function videoElement(): EdnaElement {
  return {
    id: 'video',
    label: 'Video',
    icon: EDNA_ICONS.video,
    width: 480,
    settings: [
      { name: 'address', label: 'Its address, as the browser shows it' },
      { name: 'title', label: 'What it shows, for people who cannot see it' },
    ],
    render: ({ address = '', title = '' }) => {
      const video = usualVideo(address);
      if (!video) {
        // Nothing to play yet: the place it will take, with what to do.
        return ednaHtml`<div style="${BOX}">${
          address.trim() ? 'This is not the address of a video that can be shown here.' : '▶'
        }</div>`;
      }
      return video.frame
        ? ednaHtml`<iframe src="${video.src}" title="${title}" loading="lazy" allowfullscreen allow="fullscreen; picture-in-picture; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" style="display:block;width:100%;aspect-ratio:16 / 9;border:0"></iframe>`
        : ednaHtml`<video src="${video.src}" title="${title}" controls preload="metadata" style="display:block;width:100%;height:auto"></video>`;
    },
  };
}
