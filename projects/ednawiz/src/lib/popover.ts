import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { EdnaIcon } from './icon';
import { EDNA_ICONS, type EdnaIconShapes } from './icons';

let nextId = 0;

/**
 * A toolbar button that opens a small panel under it. The panel uses the browser's own popover, so it is
 * drawn above everything else (a scrolling container or a dialog never cuts it), and Escape or a click
 * outside closes it.
 *
 * Shared by the editors. It is not part of the public API.
 */
@Component({
  selector: 'edna-popover',
  imports: [EdnaIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <button
      #button
      type="button"
      class="edna-tool"
      data-edna-stop
      [class.edna-tool--on]="active()"
      [disabled]="disabled()"
      [attr.popovertarget]="panelId"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      (mousedown)="$event.preventDefault()"
    >
      @if (icon(); as shapes) {
        <span class="edna-tool__icon">
          <edna-icon [shapes]="shapes" />
          @if (color()) {
            <span class="edna-tool__color" [style.background]="color()"></span>
          }
        </span>
      }
      @if (text()) {
        <span>{{ text() }}</span>
      }
      <edna-icon class="edna-tool__chevron" [shapes]="chevron" [size]="12" />
    </button>
    <div
      #panel
      popover="auto"
      class="edna-panel"
      [id]="panelId"
      (beforetoggle)="place($event)"
      (toggle)="toggled($event)"
    >
      <ng-content />
    </div>
  `,
})
export class EdnaPopover {
  readonly label = input.required<string>();
  readonly icon = input<EdnaIconShapes>();
  /** The colour that is chosen now, shown as a bar under the icon. */
  readonly color = input<string | null>(null);
  readonly text = input('');
  readonly disabled = input(false);
  readonly active = input(false);

  /** True while the panel is open. What is inside should only be drawn then. */
  readonly opened = signal(false);

  protected readonly panelId = `edna-panel-${nextId++}`;
  protected readonly chevron = EDNA_ICONS.chevron;

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly view =
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.ownerDocument.defaultView;

  constructor() {
    // The browser closes a popover on Escape, but an editor keeps that key to itself while the cursor is in
    // the text. Typing in the text closes the panel too.
    const page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.ownerDocument;
    effect((onCleanup) => {
      if (!this.opened()) return;
      const onKey = (event: KeyboardEvent) => {
        if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) return;
        const target = event.target as Node;
        const inside =
          this.panel().nativeElement.contains(target) ||
          this.button().nativeElement.contains(target);
        if (event.key === 'Escape' || !inside) this.close();
      };
      // A press inside a frame, such as the page of the builder, is not a press outside for the browser.
      const onBlur = () => {
        if (page.activeElement?.tagName === 'IFRAME') this.close();
      };
      page.addEventListener('keydown', onKey, true);
      this.view?.addEventListener('blur', onBlur);
      onCleanup(() => {
        page.removeEventListener('keydown', onKey, true);
        this.view?.removeEventListener('blur', onBlur);
      });
    });
  }

  close(): void {
    const panel = this.panel().nativeElement;
    if (this.opened()) panel.hidePopover();
  }

  protected place(event: Event): void {
    if ((event as ToggleEvent).newState !== 'open') return;
    this.opened.set(true);
    const at = this.button().nativeElement.getBoundingClientRect();
    const style = this.panel().nativeElement.style;
    style.left = `${at.left}px`;
    style.top = `${at.bottom + 4}px`;
  }

  protected toggled(event: Event): void {
    const open = (event as ToggleEvent).newState === 'open';
    this.opened.set(open);
    if (open) this.keepOnScreen();
  }

  /** Moves the panel left or up when it would stick out of the window. */
  private keepOnScreen(): void {
    if (!this.view) return;
    const panel = this.panel().nativeElement;
    const box = panel.getBoundingClientRect();
    const room = 8;
    const left = Math.min(box.left, this.view.innerWidth - box.width - room);
    const top = Math.min(box.top, this.view.innerHeight - box.height - room);
    panel.style.left = `${Math.max(room, left)}px`;
    panel.style.top = `${Math.max(room, top)}px`;
  }
}
