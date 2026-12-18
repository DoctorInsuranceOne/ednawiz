import type { Editor, Extensions } from '@tiptap/core';
import type { Transform } from '@tiptap/pm/transform';
import type { EdnaIconShapes, EdnaLabels, EdnaPicture, EdnaPictureOptions } from 'ednawiz';

/**
 * One capability of the text editor: what it lets the text hold (Tiptap extensions) and the tools for it.
 * The editor's own features are parts too, so a host adds its own on equal terms.
 */
export interface EdnaTextPart {
  /** Unique within a profile. */
  readonly name: string;
  readonly extensions?: Extensions;
  readonly tools?: readonly EdnaTool[];
  /** Other words the part shows, such as why something was refused: in English, by label key. */
  readonly labels?: EdnaLabels;
  /** Runs when the editor starts, and again whenever a signal it reads changes. */
  connect?(editor: Editor): void;
  /** A last touch on a text that was just opened. It must not change the HTML the text gives back. */
  read?(change: Transform, editor: Editor): void;
  /** A last touch on the HTML before it is given back. The elements are a copy: change them freely. */
  write?(html: HTMLElement): void;
}

interface EdnaToolBase {
  /** Unique within a profile. It is also the key of its label, for translation. */
  readonly id: string;
  /** The name of the tool, in English. */
  readonly label: string;
  /** Tools of the same group stand together. */
  readonly group: string;
  readonly icon?: EdnaIconShapes;
  /** A short text on the button, beside or instead of the icon. */
  readonly text?: string;
  /**
   * For a tool that belongs to something in the text, such as the picture that is selected: the element
   * of that thing, or null while there is none. The tool is then drawn beside it, not on the toolbar.
   */
  beside?(editor: Editor): Element | null;
  /** Not drawn at all while this answers false. */
  visible?(editor: Editor): boolean;
  /** Drawn, but not usable, while this answers false. */
  enabled?(editor: Editor): boolean;
}

/** A button that does one thing. */
export interface EdnaButtonTool extends EdnaToolBase {
  readonly kind: 'button';
  /** The id of the menu it belongs in, when it does not stand by itself. */
  readonly menu?: string;
  run(editor: Editor): void;
  /** True while it applies to what is selected: the button is drawn pressed. Leave it out for an action. */
  active?(editor: Editor): boolean;
  /** In a menu: keep the menu open after a click, for something done several times in a row. */
  readonly keepOpen?: boolean;
  /** Drawn as something that removes. */
  readonly danger?: boolean;
}

export interface EdnaOption {
  readonly value: string;
  /** In English. Its label key is the tool's id, a dot and the value ('textSize.18px'). */
  readonly label: string;
}

/** A list with one value chosen. */
export interface EdnaSelectTool extends EdnaToolBase {
  readonly kind: 'select';
  /** The id of the menu it belongs in, when it does not stand by itself. */
  readonly menu?: string;
  readonly options: readonly EdnaOption[];
  /** The value of what is selected in the text. One that is not in the options is shown as it is. */
  value(editor: Editor): string;
  pick(editor: Editor, value: string): void;
}

/** A choice of colours, with any other colour one click further. */
export interface EdnaColorTool extends EdnaToolBase {
  readonly kind: 'color';
  readonly colors: readonly string[];
  value(editor: Editor): string | null;
  /** Null takes the colour away. */
  pick(editor: Editor, color: string | null): void;
}

/** Asks for a file from the person's computer. */
export interface EdnaFileTool extends EdnaToolBase {
  readonly kind: 'file';
  /** As in the `accept` attribute of a file input. */
  readonly accept: string;
  /** Answers with a sentence to show when the file cannot be used. */
  pick(editor: Editor, file: File): Promise<string | null>;
}

export interface EdnaField {
  readonly name: string;
  /** In English. Its label key is the tool's id, a dot and the field's name ('link.href'). */
  readonly label: string;
  /** 'lines' is a large box, for several lines of text. */
  readonly type?: 'text' | 'url' | 'lines';
  readonly placeholder?: string;
}

/** One more button of a form, beside the one that applies it. */
export interface EdnaFormAction {
  /** Its label key is the tool's id, a dot and this id ('find.all'). */
  readonly id: string;
  /** In English. */
  readonly label: string;
  /**
   * Gets what is typed in the fields. The form stays open. What it answers is shown under the fields: a
   * sentence about what happened, or nothing.
   */
  run(editor: Editor, values: Readonly<Record<string, string>>): string | null;
}

/** A button that opens a small form. */
export interface EdnaFormTool extends EdnaToolBase {
  readonly kind: 'form';
  readonly fields: readonly EdnaField[];
  /** More buttons, each doing something else with what is typed. */
  readonly actions?: readonly EdnaFormAction[];
  /** What the button that applies it says, in English, when "Apply" is not it. Its key is the id and '.apply'. */
  readonly applyLabel?: string;
  /** The form stays open when it was applied, for something done several times in a row. */
  readonly keepOpen?: boolean;
  /**
   * Told what is typed in the fields: when the form opens, each time something in it changes, and with
   * null when it closes.
   */
  typing?(editor: Editor, values: Readonly<Record<string, string>> | null): void;
  /** Offers a file from the computer as well, over the fields. */
  readonly file?: Pick<EdnaFileTool, 'accept' | 'pick' | 'label'>;
  /** Offers the app's own pictures too. Answers like `submit`. */
  readonly library?: {
    readonly label: string;
    readonly options: EdnaPictureOptions;
    pick(editor: Editor, picture: EdnaPicture): string | null;
  };
  active?(editor: Editor): boolean;
  /** What the form starts with, read when it opens. */
  values(editor: Editor): Readonly<Partial<Record<string, string>>>;
  /** Answers with a sentence to show when something typed cannot be used, or null when it was applied. */
  submit(editor: Editor, values: Readonly<Record<string, string>>): string | null;
  /** Takes it away again. Offered while `active` answers true. */
  remove?(editor: Editor): void;
}

/** A button that opens a list of other tools: the buttons and lists whose `menu` is this tool's id. */
export interface EdnaMenuTool extends EdnaToolBase {
  readonly kind: 'menu';
  active?(editor: Editor): boolean;
}

export interface EdnaListItem {
  readonly id: string;
  /** Already in the person's language. */
  readonly label: string;
  /** Smaller, beside the label. */
  readonly note?: string;
  /** A heading over the items that share it. */
  readonly heading?: string;
}

/** A button that opens a list of things to put in, with a box to find one when there are many. */
export interface EdnaListTool extends EdnaToolBase {
  readonly kind: 'list';
  items(editor: Editor): readonly EdnaListItem[];
  pick(editor: Editor, id: string): void;
}

/** A button that opens a grid to choose a number of rows and columns from. */
export interface EdnaGridTool extends EdnaToolBase {
  readonly kind: 'grid';
  readonly rows: number;
  readonly columns: number;
  pick(editor: Editor, rows: number, columns: number): void;
}

/** What a menu can hold. */
export type EdnaMenuItem = EdnaButtonTool | EdnaSelectTool;

export type EdnaTool =
  | EdnaButtonTool
  | EdnaSelectTool
  | EdnaColorTool
  | EdnaFileTool
  | EdnaFormTool
  | EdnaMenuTool
  | EdnaListTool
  | EdnaGridTool;
