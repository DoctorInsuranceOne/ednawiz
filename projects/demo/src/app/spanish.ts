import { EDNA_PAGE_ES, EDNA_TEXT_ES } from 'ednawiz/labels';

/**
 * The labels in Spanish: the ones EdnaWiz ships, and the words of what this demo adds itself, which are
 * the app's to translate.
 */
export const SPANISH: Record<string, string> = {
  ...EDNA_TEXT_ES,
  ...EDNA_PAGE_ES,
  'page.block.ticket': 'Entrada',
  'page.block.gardener': 'Jardinero',
  'page.group.garden': 'Del jardín',
  'page.set.element.ticket.title': 'Para qué es',
  'page.set.element.ticket.when': 'Cuándo',
  'page.set.element.ticket.price': 'Precio',
  'page.set.element.ticket.colour': 'Color',
  'page.set.element.ticket.button': 'Palabras del botón',
  'page.set.element.ticket.address': 'El botón abre',
  'page.set.element.ticket.edge': 'Borde',
  'page.set.element.ticket.edge.dashed': 'Para recortar',
  'page.set.element.ticket.edge.solid': 'Liso',
  'page.set.element.gardener.picture': 'Imagen',
  'page.set.element.gardener.name': 'Nombre',
  'page.set.element.gardener.about': 'Sobre esta persona',
  'page.set.element.gardener.round': 'Imagen redonda',
  'page.block.countdown': 'Días que faltan',
  'page.set.element.countdown.day': 'El día, como 2027-04-03',
  'page.set.element.countdown.words': 'Qué dice después del número',
};
