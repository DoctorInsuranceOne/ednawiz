import {
  type AnyExtension,
  type Editor,
  type Extensions,
  type Node,
  createDocument,
  getSchema,
} from '@tiptap/core';
import { Document } from '@tiptap/extension-document';
import { HardBreak } from '@tiptap/extension-hard-break';
import { Paragraph } from '@tiptap/extension-paragraph';
import { Text } from '@tiptap/extension-text';
import { Dropcursor, Gapcursor, Placeholder, Selection, UndoRedo } from '@tiptap/extensions';
import { DOMSerializer, type Fragment, type Schema } from '@tiptap/pm/model';
import { EditorState } from '@tiptap/pm/state';
import { Transform } from '@tiptap/pm/transform';
import { ɵhexColors as hexColors } from 'ednawiz';
import { Host, hostOf } from './host';
import type { EdnaTextPart, EdnaTool } from './part';
import type { EdnaTextProfile } from './profile';

/**
 * The order in which formats are nested in the HTML, whatever the order of the parts: a profile that only
 * moves a button on the toolbar must not change how the same text is written.
 */
const NESTING = [
  'bold',
  'code',
  'italic',
  'strike',
  'underline',
  'superscript',
  'subscript',
  'textStyle',
  'color',
  'fontFamily',
  'fontSize',
  'highlight',
];

function nesting(extension: AnyExtension): number {
  const at = NESTING.indexOf(extension.name);
  return at === -1 ? NESTING.length : at;
}

export interface EdnaEngineOptions {
  /** Read each time it is drawn, so it may change. */
  readonly placeholder?: () => string;
  /** What the text may hold, when it is not any blocks: 'inline*' for the words of a button. */
  readonly content?: string;
}

/** Every Tiptap extension a profile needs, each one once. */
export function textExtensions(
  profile: EdnaTextProfile,
  options: EdnaEngineOptions = {},
): Extensions {
  const byName = new Map<string, AnyExtension>();
  for (const part of profile.parts) {
    for (const extension of part.extensions ?? []) {
      // Two parts may both need the same one (text size and text colour share a mark).
      if (!byName.has(extension.name)) byName.set(extension.name, extension);
    }
  }
  fit(byName);
  return [
    options.content ? Document.extend({ content: options.content }) : Document,
    Paragraph,
    Text,
    HardBreak,
    UndoRedo,
    Dropcursor.configure({ class: 'edna-drop', color: false, width: 2 }),
    Gapcursor,
    Selection.configure({ className: 'edna-selection' }),
    Placeholder.configure({ placeholder: options.placeholder ?? '' }),
    Host.configure({ parts: profile.parts }),
    ...[...byName.values()].sort((a, b) => nesting(a) - nesting(b)),
  ];
}

/**
 * What one part allows inside what another part brings. No part knows which others are in the profile,
 * and a schema cannot name a kind of block that is not there.
 */
function fit(byName: Map<string, AnyExtension>): void {
  const item = byName.get('listItem');
  // A list item may start with a heading: lists of steps and of sections are written that way.
  if (item && byName.has('heading')) {
    byName.set('listItem', (item as Node).extend({ content: '(paragraph | heading) block*' }));
  }
}

/** Every tool of a profile, in order. */
export function textTools(profile: EdnaTextProfile): EdnaTool[] {
  return profile.parts.flatMap((part) => part.tools ?? []);
}

/**
 * The text as HTML. Colours are written as `#1d4ed8`: browsers rewrite them as `rgb(…)`, which other
 * programs that read HTML often do not understand.
 */
export function textHtml(editor: Editor): string {
  const { doc, schema } = editor.state;
  return written(doc.content, schema, hostOf(editor).parts, editor.view.dom.ownerDocument);
}

function written(
  content: Fragment,
  schema: Schema,
  parts: readonly EdnaTextPart[],
  document: Document,
): string {
  const page = document.implementation.createHTMLDocument();
  const box = page.createElement('div');
  box.append(DOMSerializer.fromSchema(schema).serializeFragment(content, { document: page }));
  for (const part of parts) part.write?.(box);
  for (const each of box.querySelectorAll('[style]')) {
    each.setAttribute('style', hexColors(each.getAttribute('style') ?? ''));
  }
  return box.innerHTML;
}

/** What a profile lets a text hold. Made once for each profile: it does not change. */
const SCHEMAS = new WeakMap<EdnaTextProfile, Schema>();

/**
 * What an editor with this profile would keep of some HTML, written the way it writes it: the same as
 * opening the HTML in the editor and taking its value, with no editor made. Everything the profile has
 * no part for is gone, a script and an address that is not accepted among it, and its words stay.
 *
 * It needs a browser's `window` and `document`, or the ones of jsdom in a test or on a server.
 */
export function cleanText(profile: EdnaTextProfile, html: string): string {
  let schema = SCHEMAS.get(profile);
  if (!schema) {
    schema = getSchema(textExtensions(profile));
    SCHEMAS.set(profile, schema);
  }
  const doc = createDocument(html, schema);
  return written(doc.content, schema, profile.parts, globalThis.document);
}

/** Opens a text. The history starts again: undo must never bring back the text that was open before. */
export function openText(editor: Editor, html: string): void {
  const change = new Transform(createDocument(html, editor.schema));
  for (const part of hostOf(editor).parts) part.read?.(change, editor);
  editor.view.updateState(EditorState.create({ doc: change.doc, plugins: editor.state.plugins }));
}
