import { InjectionToken, type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';

/** Words to show instead of the English ones, by label key. A key that is missing stays in English. */
export type EdnaLabels = Readonly<Record<string, string>>;

/** Settings for every EdnaWiz editor in an app. An editor's own inputs win over these. */
export interface EdnaWizConfig {
  readonly labels?: EdnaLabels;
}

export const EDNAWIZ_CONFIG = new InjectionToken<EdnaWizConfig>('EDNAWIZ_CONFIG', {
  providedIn: 'root',
  factory: () => ({}),
});

/** Sets the app-wide settings, such as the words in another language. */
export function provideEdnaWiz(config: EdnaWizConfig): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: EDNAWIZ_CONFIG, useValue: config }]);
}
