const RGB = /\brgb\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3})\)/g;

/**
 * Colours as `#1d4ed8`: browsers rewrite them as `rgb(…)`, which other programs that read HTML often do not
 * understand.
 */
export function hexColors(text: string): string {
  return text.replace(RGB, (_all, red: string, green: string, blue: string) => {
    const parts = [red, green, blue].map((part) => Number(part).toString(16).padStart(2, '0'));
    return `#${parts.join('')}`;
  });
}
