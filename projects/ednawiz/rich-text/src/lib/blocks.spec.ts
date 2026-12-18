import { bareEditor } from '../../../testing/play';
import { moveBlock, removeBlock } from './blocks';
import { textHtml } from './engine';
import { fullTextProfile } from './profile';

/** Moves the block at `from` to `to`, and gives back the HTML, or null when nothing moved. */
function moved(html: string, from: number, to: number, attrs = {}): string | null {
  const editor = bareEditor(fullTextProfile(), html);
  const change = editor.state.tr;
  if (!moveBlock(change, from, to, attrs)) return null;
  change.doc.check(); // a text the editor could not have made would throw here
  editor.view.dispatch(change);
  const result = textHtml(editor);
  editor.destroy();
  return result;
}

describe('moveBlock', () => {
  const three = '<p>One</p><p>Two</p><hr>'; // at 0, 5 and 10; it ends at 11

  it('moves down, up and to the ends', () => {
    expect(moved(three, 0, 10)).toBe('<p>Two</p><p>One</p><hr>');
    expect(moved(three, 5, 0)).toBe('<p>Two</p><p>One</p><hr>');
    expect(moved(three, 0, 11)).toBe('<p>Two</p><hr><p>One</p>');
    expect(moved(three, 10, 0)).toBe('<hr><p>One</p><p>Two</p>');
  });

  it('answers no when the block would stay where it is, or go inside itself', () => {
    expect(moved(three, 5, 5)).toBeNull();
    expect(moved(three, 5, 10)).toBeNull();
    expect(moved('<blockquote><p>a</p><p>b</p></blockquote>', 0, 4)).toBeNull();
  });

  it('changes what it is told on the way, also when the block stays', () => {
    const picture = '<p>One</p><img src="/a.png"><p>Two</p>'; // the picture is at 5, and ends at 7
    const left = 'style="float: left; margin: 0px 16px 8px 0px;"';
    expect(moved(picture, 5, 0, { placement: 'wrap-left' })).toBe(
      `<img src="/a.png" ${left}><p>One</p><p>Two</p>`,
    );
    expect(moved(picture, 5, 7, { placement: 'wrap-left' })).toBe(
      `<p>One</p><img src="/a.png" ${left}><p>Two</p>`,
    );
  });

  it('goes into and out of a quote, and leaves no empty one behind', () => {
    const quote = '<blockquote><p>a</p></blockquote><p>b</p>'; // quote 0-5, b 5-8
    expect(moved(quote, 5, 1)).toBe('<blockquote><p>b</p><p>a</p></blockquote>');
    expect(moved(quote, 1, 8)).toBe('<p>b</p><p>a</p>');
  });

  it('moves the items of a list, and takes away a list that is left with none', () => {
    const lists = '<ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol>'; // item a 1-6, item b 8-13
    expect(moved(lists, 1, 13)).toBe('<ol><li>b</li><li>a</li></ol>');
  });

  it('leaves an empty paragraph in a cell it was the only block of', () => {
    const cell = '<table><tbody><tr><td><img src="/a.png"></td></tr></tbody></table><p>b</p>';
    expect(moved(cell, 3, 11)).toMatch(/<td[^>]*><\/td>/); // the picture is at 3, and b ends at 11
  });
});

describe('removeBlock', () => {
  it('never leaves the page with nothing in it', () => {
    const editor = bareEditor(fullTextProfile(), '<hr>');
    const change = editor.state.tr;
    removeBlock(change, 0);
    editor.view.dispatch(change);
    expect(textHtml(editor)).toBe('<p></p>');
    editor.destroy();
  });
});
