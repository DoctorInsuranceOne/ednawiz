import { type EdnaElement, Elements } from './elements';
import { loadCleaner } from './open';
import { type EdnaPage, cleanCss } from './page';
import { pageSetup } from './setup';

/**
 * A page as it is safe to keep and to show, for the server that receives one: what the builder would keep
 * of it when it opens it. Scripts and what runs them are gone from the HTML, and so are forms, frames that
 * are not videos, and tags nobody knows; the CSS loads no other stylesheet. A page the builder gave back
 * comes out as it went in, letter for letter, so its `project` still opens it exactly.
 *
 * Give it the setup your builder has: its elements say which tags of your own are let through, and a form
 * is drawn again from its settings, with the rule for where it may be sent.
 *
 * It needs a `window` and a `document`: a browser has them, and so does Node with jsdom.
 */
export async function cleanPage(
  page: EdnaPage,
  setup: { readonly elements: readonly EdnaElement[] } = pageSetup(),
): Promise<EdnaPage> {
  const tags = setup.elements.flatMap(({ component }) => (component ? [component.tag] : []));
  const clean = await loadCleaner(tags);
  const inert = globalThis.document.implementation.createHTMLDocument();
  inert.body.innerHTML = page.html;
  // A `<style>` in the HTML is CSS: it goes with the rest of it, as when the builder opens the page.
  const styles = Array.from(inert.querySelectorAll('style'), (style) => {
    style.remove();
    return style.textContent ?? '';
  });
  // As this document writes it: what the cleaner gives back is compared with it, and not with the letters.
  const given = inert.body.innerHTML;
  inert.body.innerHTML = clean(given);
  new Elements(setup.elements, clean).redraw(inert.body);
  const cleaned = inert.body.innerHTML;
  const css = cleanCss([...styles, page.css ?? ''].join(''));
  return {
    html: !styles.length && cleaned === given ? page.html : cleaned,
    ...(css || page.css !== undefined ? { css } : {}),
    ...(page.project !== undefined ? { project: page.project } : {}),
  };
}
