import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Editor } from '@tiptap/core';
import { EDNA_ICONS, type EdnaLabels, ɵEdnaBar as EdnaBar } from 'ednawiz';
import type { Say } from './panels';
import type { EdnaButtonTool, EdnaTool } from './part';
import { EdnaTextTool, grouped, menuOf } from './tool';

/** Undo and redo belong to every profile. */
export const HISTORY: readonly EdnaButtonTool[] = [
  {
    kind: 'button',
    id: 'undo',
    label: 'Undo',
    group: 'history',
    icon: EDNA_ICONS.undo,
    run: (editor) => editor.chain().focus().undo().run(),
    enabled: (editor) => editor.can().undo(),
  },
  {
    kind: 'button',
    id: 'redo',
    label: 'Redo',
    group: 'history',
    icon: EDNA_ICONS.redo,
    run: (editor) => editor.chain().focus().redo().run(),
    enabled: (editor) => editor.can().redo(),
  },
];

/** The tools over the text, drawn from the profile. */
@Component({
  selector: 'edna-text-toolbar',
  imports: [EdnaBar, EdnaTextTool],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <edna-bar [attr.aria-label]="say()('toolbar', 'Formatting')" [hidden]="hidden()">
      @if (!hidden() && now(); as editor) {
        @for (group of groups(); track group.name) {
          <div class="edna-bar__group">
            @for (tool of group.tools; track tool.id) {
              @if (tool.visible?.(editor) ?? true) {
                <edna-text-tool
                  [tool]="tool"
                  [tools]="tools()"
                  [editor]="editor"
                  [version]="version()"
                  [say]="say()"
                  (problem)="problem.emit($event)"
                />
              }
            }
          </div>
        }
      }
    </edna-bar>
  `,
})
export class EdnaTextToolbar {
  readonly editor = input.required<Editor | null>();
  readonly version = input.required<number>();
  readonly tools = input.required<readonly EdnaTool[]>();
  readonly say = input.required<Say>();
  readonly hidden = input(false);
  readonly problem = output<string>();

  private readonly bar = viewChild.required(EdnaBar);

  protected readonly groups = computed(() =>
    grouped<EdnaTool>([
      ...HISTORY,
      ...this.tools().filter((tool) => !menuOf(tool) && !tool.beside),
    ]),
  );

  protected now(): Editor | null {
    this.version();
    return this.editor();
  }

  focus(): void {
    this.bar().focus();
  }
}

type Rect = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'>;

/** Where things are on the screen, for a text that is in a frame of its own. */
export interface BesideView {
  box(thing: Element): Rect;
  /** What can be seen of the page the text is in. */
  page(): Rect;
}

/** The tools for what is selected in the text, such as a picture or a table, drawn beside it. */
@Component({
  selector: 'edna-text-beside',
  imports: [EdnaBar, EdnaTextTool],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'edna-beside',
    '[class.edna-beside--out]': '!place()',
    '[style.left.px]': 'place()?.left',
    '[style.top.px]': 'place()?.top',
  },
  template: `
    @if (found(); as at) {
      <edna-bar [attr.aria-label]="say()('toolbarBeside', 'What is selected')">
        @for (group of at.groups; track group.name) {
          <div class="edna-bar__group">
            @for (tool of group.tools; track tool.id) {
              <edna-text-tool
                [tool]="tool"
                [tools]="tools()"
                [editor]="editor()"
                [version]="version()"
                [say]="say()"
                (problem)="problem.emit($event)"
              />
            }
          </div>
        }
      </edna-bar>
    }
  `,
})
export class EdnaTextBeside {
  readonly editor = input.required<Editor>();
  readonly version = input.required<number>();
  readonly tools = input.required<readonly EdnaTool[]>();
  readonly say = input.required<Say>();
  /** Something is being dragged or resized. */
  readonly busy = input(false);
  /** Goes up when the text is scrolled or changes size. */
  readonly moved = input(0);
  readonly view = input<BesideView | null>(null);
  readonly problem = output<string>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly place = signal<{ left: number; top: number } | null>(null);

  /** The innermost thing that has tools: for a picture in a table, the picture. */
  protected readonly found = computed(() => {
    this.version();
    if (this.busy()) return null;
    const editor = this.editor();
    const by = new Map<Element, EdnaTool[]>();
    for (const tool of this.tools()) {
      const element = tool.beside?.(editor);
      if (!element || !(tool.visible?.(editor) ?? true)) continue;
      by.set(element, [...(by.get(element) ?? []), tool]);
    }
    const inner = [...by.keys()].find((each) =>
      [...by.keys()].every((other) => other === each || !each.contains(other)),
    );
    return inner ? { element: inner, groups: grouped<EdnaTool>(by.get(inner)!) } : null;
  });

  constructor() {
    afterRenderEffect(() => {
      this.moved();
      const at = this.found();
      this.place.set(at ? this.over(at.element) : null);
    });
  }

  /** Over the thing, or under it when there is no room, and always inside what can be seen of the text. */
  private over(thing: Element): { left: number; top: number } | null {
    const host = this.element.offsetParent?.getBoundingClientRect();
    const view = this.view();
    const page: Rect | undefined =
      view?.page() ?? this.editor().view.dom.parentElement?.getBoundingClientRect();
    if (!host || !page) return null;
    const box: Rect = view?.box(thing) ?? thing.getBoundingClientRect();
    if (box.bottom < page.top || box.top > page.bottom) return null; // scrolled away
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const gap = 8;
    let top = box.top - height - gap;
    if (top < page.top - height / 2) {
      const under = box.bottom + gap;
      top = under + height < page.bottom + height ? under : page.top + gap;
    }
    const middle = box.left + box.width / 2 - width / 2;
    const left = Math.max(host.left + 4, Math.min(middle, host.right - width - 4));
    return { left: left - host.left, top: top - host.top };
  }
}

/** Every label a list of tools shows, with its English words. */
export function labelsOf(tools: readonly EdnaTool[]): EdnaLabels {
  const labels: Record<string, string> = {};
  for (const tool of [...HISTORY, ...tools]) {
    labels[tool.id] = tool.label;
    if (tool.kind === 'select') {
      for (const { value, label } of tool.options) labels[`${tool.id}.${value || 'none'}`] = label;
    }
    if (tool.kind === 'form') {
      if (tool.file) labels[`${tool.id}.file`] = tool.file.label;
      if (tool.library) labels[`${tool.id}.library`] = tool.library.label;
      for (const { name, label } of tool.fields) labels[`${tool.id}.${name}`] = label;
      for (const { id, label } of tool.actions ?? []) labels[`${tool.id}.${id}`] = label;
      if (tool.applyLabel) labels[`${tool.id}.apply`] = tool.applyLabel;
    }
  }
  return labels;
}

/** The words that belong to no tool. */
export const TOOLBAR_LABELS = {
  toolbar: 'Formatting',
  toolbarBeside: 'What is selected',
  apply: 'Apply',
  remove: 'Remove',
  noColor: 'No colour',
  otherColor: 'Another colour',
  find: 'Find',
  findNothing: 'Nothing with that name.',
} as const;
