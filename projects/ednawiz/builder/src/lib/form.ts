import { EDNA_ICONS, ɵcompleteAddress as completeAddress } from 'ednawiz';
import { type EdnaElement, OURS, ednaHtml } from './elements';

export interface EdnaFormOptions {
  /**
   * Says whether a form may be sent to an address. By default only to addresses within the site, such
   * as '/contact': what readers type into a form goes there.
   */
  readonly accepts?: (action: string) => boolean;
}

interface Field {
  readonly label: string;
  readonly name: string;
  readonly kind: string;
  readonly required: boolean;
  readonly choices: readonly string[];
}

const KINDS: Readonly<Record<string, string>> = {
  email: 'email',
  phone: 'tel',
  number: 'number',
  date: 'date',
  long: 'long',
  tick: 'tick',
  choice: 'choice',
};

/**
 * The fields of a form, from one line for each: its name, a star when it must be filled in, and its kind
 * in brackets when it is not a line of words. 'Email * (email)', 'Message (long)', 'Visit (choice: Morning,
 * Afternoon)', 'I agree (tick)'.
 */
export function readFields(lines: string): Field[] {
  const taken = new Set<string>();
  return lines
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const said = /\s*\(([^():]+)(?::([^()]*))?\)\s*/.exec(line);
      const kind = KINDS[said?.[1]?.trim().toLowerCase() ?? ''] ?? 'text';
      const rest = kind === 'text' ? line : line.replace(said![0], ' ');
      const required = rest.includes('*');
      const label = rest.replaceAll('*', '').trim() || line;
      // What the server gets it under: plain letters, and never the same twice.
      const base =
        label
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'field';
      let name = base;
      for (let count = 2; taken.has(name); count++) name = `${base}_${count}`;
      taken.add(name);
      const choices = (said?.[2] ?? '')
        .split(',')
        .map((each) => each.trim())
        .filter(Boolean);
      return { label, name, kind, required, choices };
    });
}

const usual = (action: string) => /^\/(?!\/)/.test(action);
const LABEL = 'display:flex;flex-direction:column;gap:4px;font-weight:600';
const BOX =
  'box-sizing:border-box;width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;background-color:#ffffff;color:inherit;font:inherit;font-weight:400';

function control({ name, kind, required, choices }: Field) {
  const must = required ? ednaHtml` required` : '';
  if (kind === 'long') {
    return ednaHtml`<textarea name="${name}" rows="4"${must} style="${BOX}"></textarea>`;
  }
  if (kind === 'choice') {
    const options = choices.map((each) => ednaHtml`<option>${each}</option>`);
    return ednaHtml`<select name="${name}"${must} style="${BOX}"><option value=""></option>${options}</select>`;
  }
  return ednaHtml`<input type="${kind}" name="${name}"${must} style="${BOX}">`;
}

/**
 * A form on the page: fields a reader fills in, and a button that sends them to the app. Not in the setup
 * `pageSetup()` gives: name it with the elements to have it, `elements: [videoElement(), formElement()]`.
 * The page's own cleaner takes forms out of any HTML, so this is the only way one gets on a page. What
 * receives the form is the app's to write, and to protect.
 */
export function formElement(options: EdnaFormOptions = {}): EdnaElement {
  const accepts = options.accepts ?? usual;
  const element: EdnaElement = {
    id: 'form',
    label: 'Form',
    icon: EDNA_ICONS.form,
    width: 360,
    settings: [
      { name: 'action', label: 'Where it is sent: an address of the site', value: '' },
      {
        name: 'fields',
        label: 'Its fields, one on each line',
        control: 'lines',
        value: 'Name *\nEmail * (email)\nMessage (long)',
      },
      { name: 'button', label: 'What the button says', value: 'Send' },
    ],
    render: ({ action = '', fields = '', button = '' }) => {
      const typed = action.trim();
      const address = /^[/#.?]/.test(typed) ? typed : completeAddress(typed);
      const sent = !!address && accepts(address);
      const rows = readFields(fields).map((field) =>
        field.kind === 'tick'
          ? ednaHtml`<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" name="${field.name}" value="yes"${field.required ? ednaHtml` required` : ''} style="margin-top:4px"><span>${field.label}</span></label>`
          : ednaHtml`<label style="${LABEL}"><span>${field.label}${field.required ? ' *' : ''}</span>${control(field)}</label>`,
      );
      return ednaHtml`<form${sent ? ednaHtml` action="${address}"` : ''} method="post" style="display:flex;flex-direction:column;gap:14px">${rows}${
        // A form that goes nowhere says so, to whoever builds the page and to whoever would fill it in.
        sent
          ? ''
          : ednaHtml`<p style="margin:0;color:#b42318">This form is not sent anywhere yet.</p>`
      }<button type="submit"${sent ? '' : ednaHtml` disabled`} style="align-self:flex-start;padding:12px 22px;border:0;border-radius:8px;background-color:#1d4ed8;color:#ffffff;font:inherit;font-weight:600;cursor:pointer">${button || 'Send'}</button></form>`;
    },
  };
  // Its HTML is made here, from a template, with every word of the person written as text.
  return Object.assign(element, { [OURS]: true });
}
