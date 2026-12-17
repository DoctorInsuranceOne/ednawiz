import { type Step, play } from '../../../testing/play';
import cases from '../../../testing/html-cases.json';
import {
  type EdnaTextProfile,
  fullTextProfile,
  pageBreak,
  sourceCode,
  variables,
} from '../public-api';

/*
 * The HTML each thing a person does comes to. Texts are stored as HTML, so a change here is a change in
 * what other programs read: it belongs in the changelog.
 */
const profile: EdnaTextProfile = {
  parts: [
    ...fullTextProfile().parts,
    pageBreak(),
    sourceCode(),
    variables({
      list: [
        { name: 'first_name', label: 'First name' },
        { name: 'price_table', label: 'Price table', block: true },
      ],
    }),
  ],
};

describe('the HTML of', () => {
  for (const { name, html, steps, expected } of cases) {
    it(name, () => expect(play(profile, html, steps as unknown as Step[])).toBe(expected));
  }

  it('anything, opened again and left alone, is the same', () => {
    // A space at the edge of a paragraph does not show in HTML, and is not read back.
    const visible = (html: string) => html.replaceAll('<p> ', '<p>');
    for (const { expected } of cases) expect(play(profile, expected)).toBe(visible(expected));
  });
});
