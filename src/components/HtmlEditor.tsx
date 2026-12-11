import { createNowComponent } from '../utils/createNowComponent';
import { ServiceNowEvents, type NowEventHandler } from '../events';
import type { BaseComponentProps } from '../utils/types';

/** The editor's html, on every keystroke (staged) or once committed (on blur). */
export type HtmlEditorValueChanged = NowEventHandler<{ name: string; value: string }>;
export type HtmlEditorStagedValueChanged = NowEventHandler<{ name: string; value: string }>;
export type HtmlEditorMentionAdded<P = any> = NowEventHandler<P>;
export type HtmlEditorMentionDeleted<P = any> = NowEventHandler<P>;

/**
 * Props observed on `now-record-html-editor` (Washington DC+ workspaces). The
 * editor is TinyMCE 6 in an iframe; `toolbar` and `plugins` take TinyMCE's
 * own syntax.
 */
export interface HtmlEditorProps extends BaseComponentProps {
  value?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  /** TinyMCE toolbar groups, e.g. `['bold italic | bullist numlist | link unlink']`. */
  toolbar?: string[] | string;
  /** Space-separated TinyMCE plugins, e.g. `'link lists advlist autoresize placeholder'`. */
  plugins?: string;
  height?: number;
  minHeight?: number;
  maxHeight?: number;
  minLineCount?: number;
  autoresize?: boolean;
  autoresizeLineLimit?: number;
  autofocus?: boolean;
  readonly?: boolean;
  required?: boolean;
  invalid?: boolean;
  resizable?: boolean;
  showToolbar?: boolean;
  bare?: boolean;
  fitToParent?: boolean;
  browserSpellcheck?: boolean;
  /** Where links open, e.g. `'_blank'`. */
  defaultLinkTarget?: string;
  contentStyle?: string;
  helperContent?: string;
  isJournal?: boolean;
  enableMentions?: boolean;
  enableCodeBlocks?: boolean;
  referringTable?: string;
  referringRecordId?: string;
  onValueChanged?: HtmlEditorValueChanged;
  onStagedValueChanged?: HtmlEditorStagedValueChanged;
  onMentionAdded?: HtmlEditorMentionAdded;
  onMentionDeleted?: HtmlEditorMentionDeleted;
}

/**
 * The workspace's rich-text editor: the one the activity stream composes
 * comments and work notes in.
 *
 * Platform-only: no `@servicenow/now-*` package publishes it, so it exists
 * wherever the workspace runtime defines it (Next Experience workspaces load it
 * with the shell) and the docs gallery cannot render it.
 *
 * Two behaviours worth knowing:
 * - `value` sets the content; the editor does not echo typing back into it.
 *   Setting the same `value` again is a no-op, so to clear after a submit, set
 *   any other value first.
 * - Keys pressed in the editor stay in its iframe and never reach the element.
 */
export const HtmlEditor = /* @__PURE__ */ createNowComponent<HtmlEditorProps>({
  tagName: 'now-record-html-editor',
  eventMap: {
    onValueChanged: ServiceNowEvents.HTML_EDITOR.VALUE_CHANGED,
    onStagedValueChanged: ServiceNowEvents.HTML_EDITOR.STAGED_VALUE_CHANGED,
    onMentionAdded: ServiceNowEvents.HTML_EDITOR.MENTION_ADDED,
    onMentionDeleted: ServiceNowEvents.HTML_EDITOR.MENTION_DELETED,
  },
});
