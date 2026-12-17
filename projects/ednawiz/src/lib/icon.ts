import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { EdnaIconShapes } from './icons';

/** Draws an icon in the current text colour. It is decoration: the control that holds it carries the name. */
@Component({
  selector: 'edna-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      @for (shape of shapes(); track $index) {
        @switch (shape[0]) {
          @case ('path') {
            <svg:path [attr.d]="shape[1]['d']" />
          }
          @case ('rect') {
            <svg:rect
              [attr.x]="shape[1]['x']"
              [attr.y]="shape[1]['y']"
              [attr.width]="shape[1]['width']"
              [attr.height]="shape[1]['height']"
              [attr.rx]="shape[1]['rx']"
            />
          }
          @case ('circle') {
            <svg:circle
              [attr.cx]="shape[1]['cx']"
              [attr.cy]="shape[1]['cy']"
              [attr.r]="shape[1]['r']"
            />
          }
          @case ('line') {
            <svg:line
              [attr.x1]="shape[1]['x1']"
              [attr.y1]="shape[1]['y1']"
              [attr.x2]="shape[1]['x2']"
              [attr.y2]="shape[1]['y2']"
            />
          }
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }
  `,
})
export class EdnaIcon {
  readonly shapes = input.required<EdnaIconShapes>();
  readonly size = input(16);
}
