import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterEveryRender,
  inject,
} from '@angular/core';

const STOPS = '[data-edna-stop]';

/**
 * The bar of tools over an editor. It is one stop for the Tab key: the arrow keys, Home and End move
 * inside it. It also carries the look of the controls, which every editor shares.
 *
 * Shared by the editors. It is not part of the public API.
 */
@Component({
  selector: 'edna-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `<ng-content />`,
  styleUrl: './controls.css',
  host: {
    class: 'edna-bar',
    role: 'toolbar',
    '(keydown)': 'move($event)',
    '(focusin)': 'remember($event)',
  },
})
export class EdnaBar {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private current: HTMLElement | null = null;

  constructor() {
    // Tools come, go and are switched off as the cursor moves, so the one Tab stops at is settled after
    // each drawing.
    afterEveryRender({ write: () => this.settle() });
  }

  focus(): void {
    (this.current ?? this.stops()[0])?.focus();
  }

  protected move(event: KeyboardEvent): void {
    const stops = this.stops();
    const at = stops.indexOf(event.target as HTMLElement);
    if (at === -1) return; // inside an open panel
    const to = {
      ArrowRight: (at + 1) % stops.length,
      ArrowLeft: (at - 1 + stops.length) % stops.length,
      Home: 0,
      End: stops.length - 1,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    stops[to]?.focus();
  }

  protected remember(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    if (!target.matches(STOPS)) return;
    this.current = target;
    this.settle();
  }

  private all(): HTMLElement[] {
    return Array.from(this.element.querySelectorAll<HTMLElement>(STOPS));
  }

  private stops(): HTMLElement[] {
    return this.all().filter((each) => !(each as HTMLButtonElement).disabled);
  }

  private settle(): void {
    const stops = this.stops();
    if (!this.current || !stops.includes(this.current)) this.current = stops[0] ?? null;
    for (const each of this.all()) {
      const index = each === this.current ? 0 : -1;
      if (each.tabIndex !== index) each.tabIndex = index;
    }
  }
}
