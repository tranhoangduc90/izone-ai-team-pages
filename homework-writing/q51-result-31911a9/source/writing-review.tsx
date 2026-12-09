import type { WritingCriteria, WritingGrade } from '@ai-hub/contracts';
import { useId, useState } from 'react';
import { ChevronDown } from 'reicon-react';
import { aspectAnchorId, FeedbackText, organizeCriterionFeedback } from './feedback-text.tsx';
const band = new Intl.NumberFormat('en-US', {minimumFractionDigits:1, maximumFractionDigits:1});

const CRITERIA: { key: keyof WritingCriteria; label: string }[] = [
  { key: 'taskResponse', label: 'Task Response' },
  { key: 'coherenceCohesion', label: 'Coherence and Cohesion' },
  { key: 'lexicalResource', label: 'Lexical Resource' },
  { key: 'grammaticalRange', label: 'Grammatical Range and Accuracy' },
];

/** Điểm 4 tiêu chí và nhận xét Writing (BR-14, FR-41). */
/**
 * Nhận xét Writing, dùng chung cho màn kết quả của học viên và tab Writing của giảng viên.
 * Thứ tự như hệ cũ: band bài, nhận xét tổng hợp, bốn tiêu chí (band cạnh tên), khía cạnh đánh số.
 */
export function WritingReview({
  grade,
  scopeAspectAnchors = false,
  criteriaOnly = false,
}: {
  grade: WritingGrade;
  scopeAspectAnchors?: boolean;
  criteriaOnly?: boolean;
}) {
  const headingId = useId();
  const anchorPrefix = scopeAspectAnchors ? `${headingId}-` : '';
  const anchors = new Set(
    Object.values(grade.criterionFeedback ?? {}).flatMap(
      (d) => d?.aspects.map((a) => a.aspect) ?? [],
    ),
  );
  const sampleNotice = grade.isSample && (
    <p className="text-sm text-muted-foreground">
      Bài làm thử: điểm và nhận xét là bản mẫu, không phải chấm thật.
    </p>
  );
  const feedbackProvenance = (
    <>
      {grade.studentExplanation && (
        <p className="rounded-md bg-panel p-3 text-sm">
          {grade.studentExplanation}
        </p>
      )}
      {grade.isFeedbackFromPrevious && (
        <p className="text-sm font-semibold text-muted-foreground">
          Nhận xét từ lần chấm trước
        </p>
      )}
    </>
  );
  return (
    <section
      aria-label="Nhận xét Writing"
      className="flex max-w-prose flex-col gap-5"
    >
      {!criteriaOnly && (
        <div className="flex flex-col gap-1">
          <h2 id={headingId} className="text-lg font-semibold">
            Task 2
          </h2>
          {sampleNotice}
        </div>
      )}
      {!criteriaOnly && (
        <div className="flex flex-col gap-1.5">
          <h3
            tabIndex={-1}
            data-writing-overview
            className="scroll-mt-16 font-medium"
          >
            Nhận xét tổng hợp
          </h3>
          {feedbackProvenance}
          <FeedbackText
            markdown={grade.feedback}
            anchors={anchors}
            anchorPrefix={anchorPrefix}
            headingLevel={4}
          />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <h3
          tabIndex={criteriaOnly ? -1 : undefined}
          data-writing-overview={criteriaOnly || undefined}
          className={
            criteriaOnly
              ? 'scroll-mt-16 font-semibold text-assessment-heading'
              : 'font-medium'
          }
        >
          Nhận xét theo tiêu chí
        </h3>
        {criteriaOnly && sampleNotice}
        {criteriaOnly && feedbackProvenance}
        {CRITERIA.map((criterion) => {
          const detail = grade.criterionFeedback?.[criterion.key];
          const organized = detail
            ? organizeCriterionFeedback(
                detail.feedback,
                new Set(detail.aspects.map((aspect) => aspect.aspect)),
                criteriaOnly,
              )
            : undefined;
          const heading = (
            <>
              <span className="flex min-w-0 items-center gap-2">
                {detail && (
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 group-open/criterion:rotate-180"
                  />
                )}
                <span>{criterion.label}</span>
              </span>
              <span className="shrink-0 text-assessment-heading tabular-nums">
                Band {band.format(grade.criteria[criterion.key])}
              </span>
            </>
          );
          if (!detail)
            return (
              <div
                key={criterion.key}
                className="flex justify-between gap-3 rounded-lg border border-border p-3 font-semibold"
              >
                {heading}
              </div>
            );
          return (
            <details
              key={criterion.key}
              className="group/criterion rounded-lg border border-border"
            >
              <summary className="cursor-pointer list-none p-3 font-semibold">
                <span className="flex items-center justify-between gap-2">
                  {heading}
                </span>
              </summary>
              <div className="flex flex-col gap-4 border-t border-border p-3">
                <FeedbackText
                  markdown={organized?.overview ?? detail.feedback}
                  anchors={anchors}
                  anchorPrefix={anchorPrefix}
                  headingLevel={5}
                />
                {detail.aspects.map((aspect) => (
                  <div
                    key={aspect.aspect}
                    id={`${anchorPrefix}${aspectAnchorId(aspect.aspect)}`}
                    className="assessment-writing-aspect flex scroll-mt-4 flex-col gap-2"
                  >
                    <h4 className="font-semibold">{aspect.label}</h4>
                    {(aspect.summary ||
                      organized?.summaries.get(aspect.aspect)) && (
                      <FeedbackText
                        markdown={
                          aspect.summary ??
                          organized?.summaries.get(aspect.aspect) ??
                          ''
                        }
                        anchors={anchors}
                        anchorPrefix={anchorPrefix}
                        headingLevel={5}
                      />
                    )}
                    {aspect.feedback?.trim() && (
                      <WritingAspectAnalysis
                        markdown={aspect.feedback}
                        anchors={anchors}
                        anchorPrefix={anchorPrefix}
                      />
                    )}
                  </div>
                ))}
                {organized?.conclusion && (
                  <FeedbackText
                    markdown={organized.conclusion}
                    anchors={anchors}
                    anchorPrefix={anchorPrefix}
                    headingLevel={5}
                  />
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}

function WritingAspectAnalysis({
  markdown,
  anchors,
  anchorPrefix,
}: {
  markdown: string;
  anchors: ReadonlySet<string>;
  anchorPrefix: string;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
        className="assessment-writing-aspect-toggle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {expanded
          ? 'Thu gọn phân tích chi tiết'
          : 'Xem phân tích chi tiết và cách cải thiện'}
      </button>
      <div
        id={id}
        hidden={!expanded}
        className="assessment-writing-aspect-detail"
      >
        {expanded && (
          <FeedbackText
            markdown={markdown}
            anchors={anchors}
            anchorPrefix={anchorPrefix}
            headingLevel={5}
          />
        )}
      </div>
    </div>
  );
}
