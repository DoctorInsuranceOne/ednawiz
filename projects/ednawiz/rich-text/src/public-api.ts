/*
 * ednawiz/rich-text: a rich text editor that gives back HTML.
 */
export { EdnaRichText } from './lib/rich-text';
export { EdnaTextView } from './lib/text-view';
export { type EdnaTextProfile, fullTextProfile, withParts, withoutParts } from './lib/profile';
export { cleanText } from './lib/engine';
export type {
  EdnaButtonTool,
  EdnaColorTool,
  EdnaField,
  EdnaFileTool,
  EdnaFormAction,
  EdnaFormTool,
  EdnaGridTool,
  EdnaListItem,
  EdnaListTool,
  EdnaMenuItem,
  EdnaMenuTool,
  EdnaOption,
  EdnaSelectTool,
  EdnaTextPart,
  EdnaTool,
} from './lib/part';

// The editor's own parts, to make a profile from.
export { arrange } from './lib/parts/arrange';
export {
  alignment,
  codeBlock,
  headings,
  indent,
  lineSpacing,
  lists,
  quote,
  rule,
} from './lib/parts/blocks';
export {
  type EdnaChangesOptions,
  acceptChanges,
  changes,
  rejectChanges,
} from './lib/parts/changes';
export { type EdnaColumnsOptions, columns } from './lib/parts/columns';
export {
  type EdnaComment,
  type EdnaCommentsOptions,
  type EdnaNewComment,
  comments,
  withoutComments,
} from './lib/parts/comments';
export { findReplace } from './lib/parts/find';
export { type EdnaImageOptions, type EdnaPlacement, images } from './lib/parts/image';
export { type EdnaLinkOptions, links } from './lib/parts/link';
export { type EdnaPageBreakOptions, pageBreak } from './lib/parts/page-break';
export { sourceCode } from './lib/parts/source';
export {
  type EdnaDictionary,
  type EdnaSpellingOptions,
  ednaWordList,
  spelling,
} from './lib/parts/spelling';
export { type EdnaTableLooks, type EdnaTableOptions, tables } from './lib/parts/table';
export { fonts, highlight, textColor, textSize } from './lib/parts/text-color';
export { type EdnaVideoOptions, type EdnaVideoSite, videos } from './lib/parts/video';
export { clearStyles, textStyle } from './lib/parts/text-style';
export {
  type EdnaChangesToSend,
  type EdnaPerson,
  type EdnaTogether,
  type EdnaTogetherOptions,
  together,
} from './lib/parts/together';
export { type EdnaVariable, type EdnaVariableOptions, variables } from './lib/parts/variables';

// To write a part of your own.
export { ednaProblem, ednaSay } from './lib/host';
export { textLabels } from './lib/labels';
/*
 * Tiptap's own building blocks, from the copy EdnaWiz runs on. Import them from here: two copies of
 * Tiptap in one app do not understand each other.
 */
export { type Editor, Extension, Mark, Node, mergeAttributes } from '@tiptap/core';

// Shared between our own entry points. Not public: it may change in any release.
export { textHtml as ɵtextHtml, textTools as ɵtextTools } from './lib/engine';
export { startText as ɵstartText } from './lib/start';
export { usualVideo as ɵusualVideo, usualVideoFrame as ɵusualVideoFrame } from './lib/parts/video';
export { unwrapParagraphs as ɵunwrapParagraphs } from './lib/write';
export {
  type BesideView as ɵBesideView,
  EdnaTextBeside as ɵEdnaTextBeside,
  EdnaTextToolbar as ɵEdnaTextToolbar,
} from './lib/toolbar';
export type { Say as ɵSay } from './lib/panels';
