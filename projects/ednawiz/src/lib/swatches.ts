import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  input,
  output,
} from '@angular/core';

/** Colours to choose from, none at all, or any other one. Shared by the editors; not public. */
@Component({
  selector: 'edna-swatches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="edna-swatches">
      @for (color of colors(); track color) {
        <button
          type="button"
          class="edna-swatch"
          [class.edna-swatch--on]="color === value()"
          [style.background]="color"
          [attr.aria-label]="color"
          [attr.title]="color"
          (mousedown)="$event.preventDefault()"
          (click)="pick.emit(color)"
        ></button>
      }
    </div>
    <div class="edna-items">
      <button
        type="button"
        class="edna-item"
        (mousedown)="$event.preventDefault()"
        (click)="pick.emit(null)"
      >
        {{ none() }}
      </button>
      <label class="edna-item">
        <span>{{ any() }}</span>
        <input
          #other
          type="color"
          class="edna-input"
          [value]="value() || '#000000'"
          (change)="pick.emit(other.value)"
        />
      </label>
    </div>
  `,
})
export class EdnaSwatches {
  readonly colors = input.required<readonly string[]>();
  readonly value = input<string | null>(null);
  /** The words for no colour, and for any other one. */
  readonly none = input.required<string>();
  readonly any = input.required<string>();
  /** Null takes the colour away. */
  readonly pick = output<string | null>();
}
