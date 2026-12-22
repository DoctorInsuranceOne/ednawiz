import type { Editor } from 'grapesjs';
import { groundCss } from './page';
import { Stage, teach } from './stage';
import { tableCss } from './table';
import type { EdnaWidth } from './widths';

/** What the page looks like only while it is being built. Nothing of it is in the HTML. */
function canvasCss(empty: string, caption: string, own: string, site: string): string {
  const say = JSON.stringify(empty);
  const kind = (...kinds: string[]) =>
    kinds.map((each) => `[data-gjs-type="edna-${each}"]`).join(',');
  return `
    html { background: #fff; }
    ${groundCss('body')}
    ${tableCss('body')}
    ${site}
    ${own}
    body { margin: 0; -webkit-user-select: none; user-select: none; cursor: default; }
    body * { -webkit-user-drag: none; }
    a { cursor: inherit; }
    [data-edna] :is(iframe, video) { pointer-events: none; }
    :is(${kind('box')})[href] a:not([data-gjs-type]) { color: inherit; text-decoration: none; }
    :is(${kind('inside', 'column', 'box')}):empty {
      min-height: 64px;
      border: 1px dashed #94a3b8;
      border-radius: 6px;
      background: rgb(148 163 184 / 10%);
    }
    :is(${kind('inside', 'column', 'box')}):empty::before {
      margin: auto;
      padding: 0 8px;
      color: #64748b;
      font: 13px/1.4 system-ui, sans-serif;
      text-align: center;
      content: ${say};
    }
    :is(${kind('text', 'line', 'button')}):empty { min-width: 1em; min-height: 1.2em; }
    figcaption:is(${kind('line')}):empty::before { opacity: 0.6; content: ${JSON.stringify(caption)}; }
    figcaption.ProseMirror:has(> br:only-child)::before { float: left; height: 0; opacity: 0.6; content: ${JSON.stringify(caption)}; pointer-events: none; }
    ${kind('space')} { background: repeating-linear-gradient(135deg, transparent 0 6px, rgb(148 163 184 / 18%) 6px 7px); }
    .ProseMirror { outline: none; -webkit-user-select: text; user-select: text; cursor: text; white-space: pre-wrap; white-space: break-spaces; }
    .ProseMirror [contenteditable="false"] { white-space: normal; }
    .ProseMirror-gapcursor, .ProseMirror-separator { display: none; }
    .selectedCell { box-shadow: inset 0 0 0 100vmax rgb(59 130 246 / 16%); }
    .edna-selection { background: #bfdbfe; }
    ::highlight(edna-found) { background-color: #fde68a; color: #111827; }
    ::highlight(edna-found-now) { background-color: #f97316; color: #fff; }
    .edna-picture { width: fit-content; max-width: 100%; }
    .edna-picture__frame { position: relative; line-height: 0; cursor: grab; }
    .edna-picture img { max-width: 100%; height: auto; }
    .edna-picture--sized img { width: 100%; }
    .edna-picture--center { margin-inline: auto; }
    .edna-picture--right { margin-inline: auto 0; }
    .edna-picture--wrap-left { float: left; margin: 4px 16px 8px 0; }
    .edna-picture--wrap-right { float: right; margin: 4px 0 8px 16px; }
    .edna-picture--on { outline: 2px solid #2563eb; outline-offset: 2px; }
    .edna-picture__caption { cursor: text; }
    .edna-picture__corner { position: absolute; z-index: 1; display: none; width: 12px; height: 12px; border: 2px solid #fff; border-radius: 50%; background: #2563eb; }
    .edna-picture--on .edna-picture__corner { display: block; }
    .edna-picture__corner--top-left { top: -8px; left: -8px; cursor: nwse-resize; }
    .edna-picture__corner--top-right { top: -8px; right: -8px; cursor: nesw-resize; }
    .edna-picture__corner--bottom-left { bottom: -8px; left: -8px; cursor: nesw-resize; }
    .edna-picture__corner--bottom-right { right: -8px; bottom: -8px; cursor: nwse-resize; }
    .edna-picture__size { position: absolute; right: 6px; bottom: 6px; padding: 2px 6px; border-radius: 4px; background: rgb(15 23 42 / 80%); color: #fff; font: 12px/1.4 system-ui, sans-serif; }
    .edna-picture__size[hidden] { display: none; }
    .edna-mark { position: absolute; height: 2px; background: #2563eb; pointer-events: none; }
    .edna-mark--side { border-radius: 4px; background: rgb(37 99 235 / 25%); }
    .edna-mark[hidden], .edna-ghost { display: none; }
    .edna-var { display: inline-block; padding: 0 0.45em; border-radius: 999px; background: #dbe4ff; color: #3b5bdb; }
    .edna-var--unknown { background: #fee2e2; color: #b42318; }
  `;
}

const NOTHING = 'edna-nothing';

type Engine = { init(config: Record<string, unknown>): Editor };
let engine: Promise<Engine> | null = null;

/** The engine is large, and it only runs in a browser: it is loaded when the first builder opens. */
function loadEngine(): Promise<Engine> {
  return (engine ??= import('grapesjs').then(
    (module) => (module as unknown as { default: Engine }).default,
  ));
}

export interface Started {
  readonly stage: Stage;
  readonly frame: HTMLIFrameElement;
}

/** Starts the engine in an element, with nothing of its own on the screen but the page. */
export async function startStage(
  container: HTMLElement,
  widths: readonly EdnaWidth[],
  empty: string,
  /** What an empty caption says. */
  caption: string,
  /** CSS of the app's own for the page, such as that of its elements. */
  css = '',
  /** The styles of the site the page is shown on, and the classes of what the site shows it in. */
  site: { readonly css?: string; readonly classes?: string } = {},
): Promise<Started> {
  const { init } = await loadEngine();
  const editor = init({
    container,
    width: '100%',
    height: '100%',
    telemetry: false, // the engine's own would tell its maker where it runs
    storageManager: false,
    showOffsets: false,
    showToolbar: false,
    noticeOnUnload: false,
    nativeDnD: false,
    customUI: true,
    cssIcons: '',
    defaultCommand: NOTHING, // selecting, dragging and sizing are ours
    keymaps: { defaults: {} },
    domComponents: { draggableComponents: false },
    // Only for the order in which it writes the styles of each width while the page is being built.
    deviceManager: {
      devices: widths.map(({ id, upTo }) => ({
        id,
        name: id,
        width: '',
        widthMedia: upTo ? `${upTo}px` : '',
      })),
    },
    panels: { defaults: [] },
    blockManager: { custom: true },
    styleManager: { custom: true, sectors: [] },
    selectorManager: { custom: true },
    layerManager: { custom: true },
    traitManager: { custom: true },
    assetManager: { custom: true },
    richTextEditor: { custom: true },
    protectedCss: '',
    baseCss: '',
    canvasCss: canvasCss(empty, caption, css, site.css ?? ''),
    plugins: [teach, (editor: Editor) => editor.Commands.add(NOTHING, { run: () => undefined })],
  });
  await new Promise<void>((resolve) => editor.onReady(() => resolve()));
  const frame = editor.Canvas.getFrameEl();
  // What is around the page on the site is around it here: the rules that go by it find it.
  if (site.classes && frame.contentDocument) {
    frame.contentDocument.documentElement.className = site.classes;
  }
  return { stage: new Stage(editor, widths), frame };
}
