import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { PageDemo } from './page';
import { TextDemo } from './text';

@Component({
  selector: 'demo-root',
  imports: [PageDemo, TextDemo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
  host: { '[style.color-scheme]': 'dark() ? "dark" : "light"' },
  template: `
    <header>
      <h1>EdnaWiz</h1>
      <nav aria-label="Editors">
        <button type="button" [attr.aria-pressed]="shown() === 'page'" (click)="shown.set('page')">
          Build a page
        </button>
        <button type="button" [attr.aria-pressed]="shown() === 'text'" (click)="shown.set('text')">
          Write a text
        </button>
      </nav>
      <span class="switches">
        <label>
          <input type="checkbox" #es (change)="spanish.set(es.checked)" /> Spanish labels
        </label>
        <label><input type="checkbox" #dk (change)="dark.set(dk.checked)" /> Dark</label>
      </span>
    </header>
    @switch (shown()) {
      @case ('page') {
        <demo-page [spanish]="spanish()" />
      }
      @case ('text') {
        <demo-text [spanish]="spanish()" />
      }
    }
  `,
})
export class App {
  protected readonly shown = signal<'page' | 'text'>('page');
  protected readonly spanish = signal(false);
  protected readonly dark = signal(false);
}
