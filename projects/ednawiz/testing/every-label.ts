import {
  type EdnaTextProfile,
  changes,
  comments,
  fullTextProfile,
  images,
  pageBreak,
  sourceCode,
  spelling,
  textLabels,
  together,
  variables,
  videos,
  withParts,
} from '../rich-text/src/public-api';
import { builderLabels, formElement, pageSetup, videoElement } from '../builder/src/public-api';

const empty = () => Promise.resolve({ pictures: [] });

/** A profile with every part EdnaWiz has, each with everything it can show. */
export function everyPart(): EdnaTextProfile {
  return withParts(
    fullTextProfile(),
    images({ library: empty, upload: () => Promise.resolve('') }),
    videos(),
    spelling({ dictionaries: [] }),
    changes(),
    comments({ list: () => [], added: () => undefined, resolved: () => undefined } as never),
    variables({ list: [] }),
    pageBreak(),
    sourceCode(),
    together({ version: 0, send: () => undefined } as never),
  );
}

/** Every label of the text editor, in English, whatever the profile. */
export function everyTextLabel(): Record<string, string> {
  return textLabels(everyPart());
}

/** Every label only the page builder shows, in English, whatever the setup. */
export function everyPageLabel(): Record<string, string> {
  const text = everyTextLabel();
  const page = builderLabels(
    pageSetup({
      text: everyPart(),
      elements: [videoElement(), formElement()],
      pictures: { library: empty },
    }),
  );
  return Object.fromEntries(Object.entries(page).filter(([key]) => !(key in text)));
}
