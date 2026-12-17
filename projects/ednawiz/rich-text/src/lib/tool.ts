import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { Editor } from '@tiptap/core';
import {
  EDNA_ICONS,
  EdnaIcon,
  ɵEdnaPictureLibrary as EdnaPictureLibrary,
  ɵEdnaPopover as EdnaPopover,
  ɵEdnaSwatches as EdnaSwatches,
} from 'ednawiz';
import { EdnaTextForm, EdnaTextGrid, EdnaTextList, type Say } from './panels';
import type {
  EdnaButtonTool,
  EdnaColorTool,
  EdnaFileTool,
  EdnaMenuItem,
  EdnaSelectTool,
  EdnaTool,
} from './part';

export interface Group<T> {
  readonly name: string;
  readonly tools: readonly T[];
}

export function grouped<T extends { readonly group: string }>(tools: readonly T[]): Group<T>[] {
  const groups = new Map<string, T[]>();
  for (const tool of tools) {
    const group = groups.get(tool.group);
    if (group) group.push(tool);
    else groups.set(tool.group, [tool]);
  }
  return [...groups].map(([name, list]) => ({ name, tools: list }));
}

export function menuOf(tool: EdnaTool): string | undefined {
  return 'menu' in tool ? tool.menu : undefined;
}

/** One tool, on the toolbar or beside what is selected. */
@Component({
  selector: 'edna-text-tool',
  imports: [
    EdnaIcon,
    EdnaPictureLibrary,
    EdnaPopover,
    EdnaSwatches,
    EdnaTextForm,
    EdnaTextGrid,
    EdnaTextList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './tool.html',
  host: { class: 'edna-text-tool' },
})
export class EdnaTextTool {
  readonly tool = input.required<EdnaTool>();
  /** Every tool of the profile: a menu finds its own among them. */
  readonly tools = input.required<readonly EdnaTool[]>();
  readonly editor = input.required<Editor>();
  /** Goes up with every change in the editor, so that the tool shows what is selected now. */
  readonly version = input.required<number>();
  readonly say = input.required<Say>();

  /** A sentence to show about the last thing tried. Empty when it went well. */
  readonly problem = output<string>();

  protected readonly icons = EDNA_ICONS;
  protected readonly library = viewChild(EdnaPictureLibrary);
  protected readonly name = computed(() => this.say()(this.tool().id, this.tool().label));

  /** The editor, read together with its version: what uses it is drawn again on each change. */
  protected now(): Editor {
    this.version();
    return this.editor();
  }

  protected off(tool: EdnaTool): boolean {
    return tool.enabled ? !tool.enabled(this.now()) : false;
  }

  protected itemsOf(menu: string): Group<EdnaMenuItem>[] {
    const editor = this.now();
    return grouped(
      this.tools().filter(
        (tool): tool is EdnaMenuItem => menuOf(tool) === menu && (tool.visible?.(editor) ?? true),
      ),
    );
  }

  protected press(tool: EdnaButtonTool): void {
    this.problem.emit('');
    tool.run(this.editor());
  }

  protected choose(tool: EdnaSelectTool, box: HTMLSelectElement): void {
    this.problem.emit('');
    tool.pick(this.editor(), box.value);
    box.value = tool.value(this.editor()); // when nothing came of it, the list must not say it did
  }

  protected known(tool: EdnaSelectTool): boolean {
    const value = tool.value(this.now());
    return tool.options.some((option) => option.value === value);
  }

  protected paint(tool: EdnaColorTool, color: string | null): void {
    this.problem.emit('');
    tool.pick(this.editor(), color);
  }

  protected async take(tool: EdnaFileTool, box: HTMLInputElement): Promise<void> {
    const file = box.files?.[0];
    box.value = ''; // so that choosing the same file again is noticed
    if (!file) return;
    this.problem.emit('');
    const problem = await tool.pick(this.editor(), file);
    if (problem) this.problem.emit(problem);
  }
}
