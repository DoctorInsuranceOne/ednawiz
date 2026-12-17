import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  input,
} from '@angular/core';
import { EDNA_ICONS, EdnaIcon } from 'ednawiz';
import { isFree } from './free';
import type { Hand } from './hand';
import { KIND_ICONS } from './labels';
import { opens } from './links';
import type { Part, Stage } from './stage';
import type { EdnaKind } from './things';

/** These are said by what they are: their words are too many, or not written by the person. */
const WHOLE = new Set<EdnaKind>(['table', 'element', 'other']);

/** Everything on the page, as a list: what is in what. The way to reach things with the keyboard. */
@Component({
  selector: 'edna-builder-layers',
  imports: [EdnaIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: { class: 'edna-layers' },
  template: `
    @for (row of rows(); track row.id) {
      <button
        type="button"
        class="edna-item"
        [class.edna-item--on]="row.selected"
        [class.edna-layers__hidden]="row.hidden"
        [attr.aria-current]="row.selected || null"
        [attr.aria-level]="row.depth + 1"
        [style.padding-inline-start.px]="8 + row.depth * 13"
        (click)="choose(row.component)"
        (pointerenter)="hand().hovered.set(row.component)"
        (pointerleave)="hand().hovered.set(null)"
      >
        <edna-icon [shapes]="row.icon" [size]="14" />
        <span>{{ row.name }}</span>
        @if (row.opens) {
          <edna-icon [shapes]="icons.link" [size]="12" />
        }
        @if (row.free) {
          <edna-icon [shapes]="icons.free" [size]="12" />
        }
      </button>
    } @empty {
      <p>{{ none() }}</p>
    }
  `,
})
export class EdnaBuilderLayers {
  readonly stage = input.required<Stage>();
  readonly hand = input.required<Hand>();
  readonly name = input.required<(component: Part) => string>();
  readonly none = input.required<string>();

  protected readonly icons = EDNA_ICONS;
  protected readonly rows = computed(() => {
    const stage = this.stage();
    stage.version();
    stage.at();
    const selected = stage.selected();
    const rows: {
      id: string;
      component: Part;
      depth: number;
      icon: (typeof KIND_ICONS)[keyof typeof KIND_ICONS];
      name: string;
      selected: boolean;
      hidden: boolean;
      free: boolean;
      opens: boolean;
    }[] = [];
    const walk = (of: Part, depth: number) => {
      for (const component of stage.inner(of)) {
        const kind = stage.kind(component);
        if (kind === 'inside') {
          walk(component, depth);
          continue;
        }
        const words = (WHOLE.has(kind) ? '' : stage.html(component))
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;|\s+/g, ' ')
          .trim();
        rows.push({
          id: component.getId(),
          component,
          depth,
          icon: stage.elements.of(component)?.icon ?? KIND_ICONS[kind],
          name: words || this.name()(component),
          selected: component === selected,
          hidden: stage.style(component)['display'] === 'none',
          free: isFree(stage, component),
          opens: kind !== 'button' && opens(component),
        });
        walk(component, depth + 1);
      }
    };
    walk(stage.page, 0);
    return rows;
  });

  protected choose(component: Part): void {
    const stage = this.stage();
    stage.selected.set(component);
    stage.element(component)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}
