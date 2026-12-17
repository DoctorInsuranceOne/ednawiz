import grapesjs from 'grapesjs';
import { type Box, type Part, Stage, teach } from '../builder/src/lib/stage';
import { WIDTHS } from '../builder/src/lib/widths';
import { type EdnaElement, Elements } from '../builder/src/lib/elements';
import { open } from '../builder/src/lib/open';
import type { EdnaPage } from '../builder/src/lib/page';

/** A page with the real engine and nothing drawn. `boxes` says where things are, by id. */
export class TestStage extends Stage {
  readonly boxes = new Map<string, Box>();

  override box(component: Part): Box {
    return this.boxes.get(component.getId()) ?? { left: 0, top: 0, width: 0, height: 0 };
  }

  /** The thing with this id in the HTML that was opened. */
  byId(id: string): Part {
    const found = this.engine.Components.getById(id);
    if (!found) throw new Error(`Nothing on the page is called "${id}"`);
    return found;
  }
}

export function buildPage(
  page: string | EdnaPage,
  /** The elements of the app's own, with a cleaner that takes `<script>` out and nothing else. */
  elements: readonly EdnaElement[] = [],
): TestStage {
  const engine = grapesjs.init({
    headless: true,
    telemetry: false,
    storageManager: false,
    plugins: [teach],
  });
  const stage = new TestStage(engine, WIDTHS);
  stage.elements = new Elements(elements, (html) => html.replace(/<script[^]*?<\/script>/g, ''));
  open(stage, typeof page === 'string' ? { html: page } : page, document);
  return stage;
}

/** The page as short lines: what is in what, with the ids. */
export function outline(stage: Stage, of: Part = stage.page, depth = 0): string {
  return stage
    .inner(of)
    .map((each) => {
      const id = each.getAttributes()['id'];
      const words = stage.kind(each) === 'line' ? ` ${String(each.get('content'))}` : '';
      return `${' '.repeat(depth)}${stage.kind(each)}${words || (id ? ` #${id}` : '')}\n${outline(stage, each, depth + 1)}`;
    })
    .join('');
}
