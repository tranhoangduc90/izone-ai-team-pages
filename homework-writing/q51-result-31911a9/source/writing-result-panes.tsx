import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ExamSection } from '@ai-hub/contracts';
import { type EssayExcerpt, EssayExcerptContext } from './feedback-text.tsx';

const cn = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' ');
type Values = Record<string, string[]>;
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/u).length : 0;

type EssayGroup = ExamSection['sectionParts'][number]['questionGroups'][number];

/** Bài viết đã nộp kèm số từ; dùng ở màn kết quả của học viên và màn giảng viên. */
function EssayReview({
  group,
  values,
  hideWordCount = false,
  excerpt,
  onReturnToFeedback,
}: {
  group: EssayGroup;
  values: Values;
  hideWordCount?: boolean;
  excerpt?: EssayExcerpt;
  onReturnToFeedback: () => void;
}) {
  const essayPart = group.parts.find((p) => p.questionNumbers.length > 0);
  const essay = (essayPart && values[essayPart.partId]?.[0]) || '';
  const mark = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!excerpt) return;
    const target = mark.current;
    if (!target) return;
    const pane = target.closest('section[aria-label="Bài viết"]');
    if (pane && getComputedStyle(pane).overflowY === 'auto') {
      pane.scrollTop +=
        target.getBoundingClientRect().top -
        pane.getBoundingClientRect().top -
        24;
    } else {
      target.scrollIntoView({ block: 'nearest' });
    }
    target.focus({ preventScroll: true });
  }, [excerpt]);
  return (
    <div className="flex flex-col gap-2">
      <h3 className="font-semibold">
        Bài viết{!hideWordCount && ` · ${countWords(essay)} từ`}
      </h3>
      <p className="whitespace-pre-wrap break-words font-assessment text-[17px] leading-[1.6]">
        {excerpt ? (
          <>
            {essay.slice(0, excerpt.start)}
            <mark
              ref={mark}
              tabIndex={-1}
              className="rounded-sm bg-assessment-essay-excerpt text-foreground focus-visible:outline-ring"
            >
              {essay.slice(excerpt.start, excerpt.end)}
            </mark>
            <button
              type="button"
              className="mx-2 inline-flex min-h-8 items-center rounded-md border border-border bg-card px-2 align-middle text-sm font-semibold text-assessment-emphasis focus-visible:outline-2 focus-visible:outline-ring"
              onClick={onReturnToFeedback}
            >
              Về nhận xét
            </button>
            {essay.slice(excerpt.end)}
          </>
        ) : (
          essay || 'Bài trắng.'
        )}
      </p>
    </div>
  );
}

/**
 * Chi tiết Writing: hai cột cuộn độc lập từ 960 px. Khung hẹp đọc theo thứ tự điểm, đề, bài viết và nhận xét.
 */
export function WritingResultPanes({
  exam,
  writingText,
  review,
  hideWordCount,
  band,
  bandLabel = band?.toFixed(1),
  ungradedMessage,
  paper = false,
  layout = 'dialog',
}: {
  exam: ExamSection;
  writingText: string;
  hideWordCount?: boolean;
  band?: number | null;
  bandLabel?: string;
  ungradedMessage?: string;
  paper?: boolean;
  layout?: 'page' | 'dialog';
  /** Band và nhận xét, hoặc thông báo bài quá ngắn. */
  review?: React.ReactNode;
}) {
  const reviewId = useId();
  const reviewPane = useRef<HTMLElement>(null);
  const essayPane = useRef<HTMLElement>(null);
  const feedbackPosition = useRef<{
    source: HTMLButtonElement;
    leftTop: number;
    rightTop: number;
    pageTop: number;
  } | null>(null);
  const [selected, setSelected] = useState<
    (EssayExcerpt & { partId: string }) | null
  >(null);
  const partId = exam.sectionParts
    .flatMap((part) => part.questionGroups)
    .find((group) => group.questionType === 'essay')
    ?.parts.find((part) => part.questionNumbers.length)?.partId;
  const essay = partId ? writingText : undefined;
  const values: Values = partId ? { [partId]: [writingText] } : {};
  const hasReview = review != null || ungradedMessage != null;
  const excerptContext = useMemo(
    () =>
      partId && essay
        ? {
            essay,
            open: (excerpt: EssayExcerpt, source: HTMLButtonElement) => {
              feedbackPosition.current = {
                source,
                leftTop: essayPane.current?.scrollTop ?? 0,
                rightTop: reviewPane.current?.scrollTop ?? 0,
                pageTop: window.scrollY,
              };
              setSelected({ ...excerpt, partId });
            },
          }
        : null,
    [essay, partId],
  );
  const pageLayout = layout === 'page';
  function returnToFeedback() {
    const position = feedbackPosition.current;
    if (!position) return;
    setSelected(null);
    requestAnimationFrame(() => {
      if (essayPane.current) essayPane.current.scrollTop = position.leftTop;
      if (reviewPane.current) reviewPane.current.scrollTop = position.rightTop;
      window.scrollTo({ top: position.pageTop, behavior: 'instant' });
      const target = position.source.isConnected
        ? position.source
        : reviewPane.current;
      target?.focus({ preventScroll: true });
    });
  }
  return (
    <div className="@container min-w-0">
      <div
        className={
          hasReview
            ? cn(
                'grid overflow-hidden rounded-[14px] border border-border',
                paper && 'bg-card',
                pageLayout
                  ? 'min-[960px]:grid-cols-[minmax(0,42fr)_minmax(0,58fr)]'
                  : '@min-[960px]:grid-cols-[minmax(0,42fr)_minmax(0,58fr)]',
              )
            : 'grid min-w-0 rounded-[14px] border border-border'
        }
      >
        {hasReview && bandLabel != null && (
          <div
            className={cn(
              'flex flex-col gap-2 border-b border-border px-4 py-3',
              pageLayout ? 'min-[960px]:hidden' : '@min-[960px]:hidden',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[28px] font-semibold text-assessment-heading tabular-nums">
                Band {bandLabel}
              </p>
              {review != null && (
                <a
                  href={`#${reviewId}`}
                  className="text-sm font-semibold text-assessment-emphasis"
                  onClick={(event) => {
                    event.preventDefault();
                    const target =
                      reviewPane.current?.querySelector<HTMLElement>(
                        '[data-writing-overview]',
                      ) ?? reviewPane.current;
                    target?.focus({ preventScroll: true });
                    target?.scrollIntoView({ block: 'start' });
                  }}
                >
                  Tới nhận xét
                </a>
              )}
            </div>
            {ungradedMessage && <p>{ungradedMessage}</p>}
          </div>
        )}
        <section
          ref={essayPane}
          aria-label="Bài viết"
          tabIndex={hasReview ? 0 : undefined}
          className={
            hasReview
              ? cn(
                  'flex min-w-0 flex-col gap-5 border-border p-4',
                  pageLayout
                    ? 'min-[960px]:max-h-[max(20rem,calc(100dvh-13rem))] min-[960px]:overflow-y-auto min-[960px]:border-r min-[960px]:p-6'
                    : '@min-[960px]:max-h-[max(20rem,calc(100dvh-13rem))] @min-[960px]:overflow-y-auto @min-[960px]:border-r @min-[960px]:p-6',
                )
              : 'flex min-w-0 flex-col gap-5 p-4 sm:p-6'
          }
        >
          {exam.sectionParts.map((sp) =>
              sp.questionGroups.map((g) => (
                <article
                  key={g.questionGroupId}
                  className="flex flex-col gap-3"
                >
                  <h2 className="font-semibold">Đề bài</h2>
                  <p
                    lang="en"
                    className="whitespace-pre-line font-assessment text-[17px] leading-[1.6] text-muted-foreground"
                  >
                    {g.instructionText}
                  </p>
                  {g.questionType === 'essay' && (
                    <div className="mt-1 border-t border-border pt-4">
                      <EssayReview
                        group={g}
                        values={values}
                        hideWordCount={hideWordCount}
                        onReturnToFeedback={returnToFeedback}
                        excerpt={
                          selected?.partId ===
                          g.parts.find((part) => part.questionNumbers.length)
                            ?.partId
                            ? (selected ?? undefined)
                            : undefined
                        }
                      />
                    </div>
                  )}
                </article>
              )),
            )
          }
        </section>
        {hasReview && (
          <section
            id={reviewId}
            ref={reviewPane}
            tabIndex={0}
            aria-label="Nhận xét"
            className={cn(
              'min-w-0 scroll-mt-16 border-t border-border p-4',
              ungradedMessage &&
                (pageLayout
                  ? 'hidden min-[960px]:block'
                  : 'hidden @min-[960px]:block'),
              pageLayout
                ? 'min-[960px]:max-h-[max(20rem,calc(100dvh-13rem))] min-[960px]:overflow-y-auto min-[960px]:border-t-0 min-[960px]:p-6'
                : '@min-[960px]:max-h-[max(20rem,calc(100dvh-13rem))] @min-[960px]:overflow-y-auto @min-[960px]:border-t-0 @min-[960px]:p-6',
            )}
          >
            {bandLabel != null && (
              <p
                className={cn(
                  'mb-4 hidden text-[28px] font-semibold text-assessment-heading tabular-nums',
                  pageLayout ? 'min-[960px]:block' : '@min-[960px]:block',
                )}
              >
                Band {bandLabel}
              </p>
            )}
            {ungradedMessage && <p>{ungradedMessage}</p>}
            <EssayExcerptContext.Provider value={excerptContext}>
              {review}
            </EssayExcerptContext.Provider>
          </section>
        )}
      </div>
    </div>
  );
}
