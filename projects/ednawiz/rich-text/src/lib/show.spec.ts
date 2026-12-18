import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { play } from '../../../testing/play';
import cases from '../../../testing/html-cases.json';
import {
  type EdnaTextProfile,
  EdnaTextView,
  cleanText,
  fullTextProfile,
  links,
  lists,
  pageBreak,
  sourceCode,
  textStyle,
  variables,
  withParts,
  withoutParts,
} from '../public-api';

const everything: EdnaTextProfile = {
  parts: [
    ...fullTextProfile().parts,
    pageBreak(),
    sourceCode(),
    variables({
      list: [
        { name: 'first_name', label: 'First name' },
        { name: 'price_table', label: 'Price table', block: true },
      ],
    }),
  ],
};
const small: EdnaTextProfile = { parts: [textStyle(), lists(), links()] };

describe('cleanText', () => {
  it('gives what the editor itself would give back, with no editor', () => {
    for (const { html, expected } of cases) {
      expect(cleanText(everything, html)).toBe(play(everything, html));
      expect(cleanText(everything, expected)).toBe(play(everything, expected));
    }
  });

  it('keeps nothing that runs, and no address the profile does not accept', () => {
    const html =
      '<p onclick="x()">One <a href="javascript:x()">two</a> <a href="https://example.com" onmouseover="x()">three</a></p>' +
      '<script>x()</script><img src="x" onerror="x()"><iframe src="https://example.com"></iframe>' +
      '<style>p { color: red }</style><form action="/x"><input name="a"></form>';
    const cleaned = cleanText(everything, html);
    expect(cleaned).toBe(
      '<p>One two <a href="https://example.com">three</a></p><img src="x" style="display: block;">',
    );
  });

  it('keeps the looks that were chosen, which Angular would take off', () => {
    const html = '<p style="text-align: center"><span style="color: #b91c1c">Red</span></p>';
    expect(cleanText(everything, html)).toBe(
      html.replace('center"', 'center;"').replace('1c"', '1c;"'),
    );
  });

  it('follows the profile it is given', () => {
    const html =
      '<h2>Title</h2><p>Some <strong>bold</strong> words</p><table><tr><td>cell</td></tr></table>';
    expect(cleanText(small, html)).toBe(
      '<p>Title</p><p>Some <strong>bold</strong> words</p><p>cell</p>',
    );
  });
});

@Component({
  imports: [EdnaTextView],
  template: `<edna-text-view [html]="html()" [profile]="profile()" [cleaned]="cleaned()" />`,
})
class Shown {
  readonly html = signal('<p style="text-align: center">Hello<script>x()</script></p>');
  readonly profile = signal<EdnaTextProfile | undefined>(undefined);
  readonly cleaned = signal(false);
}

describe('EdnaTextView', () => {
  const shown = (platform?: string) => {
    if (platform)
      TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: platform }] });
    const fixture = TestBed.createComponent(Shown);
    fixture.detectChanges();
    const view = (fixture.nativeElement as HTMLElement).querySelector('edna-text-view')!;
    return { fixture, view, host: fixture.componentInstance };
  };

  it('shows the text with its looks, and nothing that runs', () => {
    const { view } = shown();
    expect(view.innerHTML).toBe('<p style="text-align: center;">Hello</p>');
  });

  it('follows the HTML and the profile', () => {
    const { fixture, view, host } = shown();
    host.html.set('<h2>Title</h2>');
    fixture.detectChanges();
    expect(view.innerHTML).toBe('<h2>Title</h2>');
    host.profile.set(small);
    fixture.detectChanges();
    expect(view.innerHTML).toBe('<p>Title</p>');
  });

  it('shows nothing on a server, unless the HTML was cleaned where it is kept', () => {
    const { fixture, view, host } = shown('server');
    expect(view.innerHTML).toBe('');
    host.html.set('<p style="color: #b91c1c">Kept as it is</p>');
    host.cleaned.set(true);
    fixture.detectChanges();
    expect(view.innerHTML).toBe('<p style="color: #b91c1c">Kept as it is</p>');
  });
});

describe('a profile made from another', () => {
  const names = (profile: EdnaTextProfile) => profile.parts.map(({ name }) => name);

  it('has other parts in the place of the ones with their names, and new ones at the end', () => {
    const full = fullTextProfile();
    const own = links({ sitePaths: true });
    const changed = withParts(full, own, pageBreak());
    expect(names(changed)).toEqual([...names(full), 'pageBreak']);
    expect(changed.parts[names(full).indexOf('links')]).toBe(own);
    expect(full.parts).not.toContain(own); // the profile it was made from is as it was
  });

  it('is without the parts that are named', () => {
    const changed = withoutParts(fullTextProfile(), 'tables', 'columns', 'nothing of that name');
    expect(names(changed)).not.toContain('tables');
    expect(names(changed)).not.toContain('columns');
    expect(names(changed)).toContain('images');
  });
});
