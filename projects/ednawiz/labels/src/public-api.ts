/*
 * ednawiz/labels: the words of the two editors in other languages than English.
 *
 * Each language has two lists: what the text editor shows, and what only the page builder shows. Give them
 * to `provideEdnaWiz({ labels })`, or to an editor's own `labels`:
 *
 *   provideEdnaWiz({ labels: { ...EDNA_TEXT_ES, ...EDNA_PAGE_ES } })
 *
 * The words of an app's own parts, blocks, elements and variables are the app's to translate.
 */
export { EDNA_PAGE_DE, EDNA_TEXT_DE } from './lib/de';
export { EDNA_PAGE_ES, EDNA_TEXT_ES } from './lib/es';
export { EDNA_PAGE_FR, EDNA_TEXT_FR } from './lib/fr';
export { EDNA_PAGE_PT, EDNA_TEXT_PT } from './lib/pt';
