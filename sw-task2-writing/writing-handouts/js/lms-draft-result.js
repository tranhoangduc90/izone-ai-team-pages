import { appendMarkdown } from "./markdown.js?v=20260818-numbering-v3";
import { renderDraft } from "../../../shared/writing/sw-draft-result-v1.mjs";
export { proseMirrorBlocks, normalizeLmsDraftPayload, draftPagerState } from "../../../shared/writing/sw-draft-result-v1.mjs";

export function renderLmsDraftResult(root, payload, options = {}) {
  return renderDraft(root, payload, options, appendMarkdown);
}
