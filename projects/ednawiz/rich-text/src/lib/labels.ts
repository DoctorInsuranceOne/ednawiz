import type { EdnaTextProfile } from './profile';
import { textTools } from './engine';
import { TOOLBAR_LABELS, labelsOf } from './toolbar';

/**
 * Every label an editor with this profile can show, by key, in English. It is the list to translate: give
 * the translated ones to `provideEdnaWiz({ labels })` or to the editor's own `labels`.
 */
export function textLabels(profile: EdnaTextProfile): Record<string, string> {
  return Object.assign(
    {},
    TOOLBAR_LABELS,
    labelsOf(textTools(profile)),
    ...profile.parts.map((part) => part.labels),
  ) as Record<string, string>;
}
