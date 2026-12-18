import { missingLabels } from 'ednawiz';
import { everyPageLabel, everyTextLabel } from '../../../testing/every-label';
import * as shipped from '../public-api';

const LANGUAGES = ['DE', 'ES', 'FR', 'PT'] as const;
const lists = shipped as unknown as Record<string, Record<string, string>>;

describe('the labels in other languages', () => {
  const english = { TEXT: everyTextLabel(), PAGE: everyPageLabel() };

  it('are there for each language, as two lists', () => {
    expect(Object.keys(lists).sort()).toEqual(
      LANGUAGES.flatMap((language) => [`EDNA_PAGE_${language}`, `EDNA_TEXT_${language}`]).sort(),
    );
  });

  for (const language of LANGUAGES) {
    for (const kind of ['TEXT', 'PAGE'] as const) {
      const name = `EDNA_${kind}_${language}`;

      it(`${name} has every label, and no label that is not shown`, () => {
        const list = lists[name]!;
        // A label added to an editor is added here, in every language, before it ships.
        expect(missingLabels(english[kind], list)).toEqual([]);
        expect(missingLabels(list, english[kind])).toEqual([]);
        expect(Object.values(list).filter((words) => !words.trim())).toEqual([]);
      });

      it(`${name} keeps what a sentence ends with, where the editor writes more after it`, () => {
        const list = lists[name]!;
        for (const [key, words] of Object.entries(english[kind])) {
          if (/:$/.test(words)) expect(`${key} ${list[key]}`).toMatch(/:$/);
          if (/…$/.test(words)) expect(`${key} ${list[key]}`).toMatch(/…$/);
        }
      });
    }

    it(`${language} is a translation: most of it differs from the English`, () => {
      const all = { ...english.TEXT, ...english.PAGE };
      const list = { ...lists[`EDNA_TEXT_${language}`], ...lists[`EDNA_PAGE_${language}`] };
      const same = Object.keys(all).filter((key) => all[key] === list[key]);
      // Numbers, the names of fonts and a few words that are the same in both.
      expect(same.length).toBeLessThan(Object.keys(all).length / 4);
    });
  }
});

describe('finding what is left to translate', () => {
  it('names the keys a translation does not have', () => {
    expect(missingLabels({ bold: 'Bold', italic: 'Italic' }, { bold: 'Negrita' })).toEqual([
      'italic',
    ]);
    expect(missingLabels({ bold: 'Bold' }, { bold: '' })).toEqual(['bold']);
  });
});
