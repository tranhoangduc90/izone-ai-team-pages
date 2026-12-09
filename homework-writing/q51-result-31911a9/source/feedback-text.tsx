import { createContext, type ReactNode, useContext } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** Đích của link `#khía-cạnh` trong nhận xét. */
export const aspectAnchorId = (aspect: string) => `aspect-${aspect}`;

/** Chỉ nhận link nội bộ `#id`; link khác trả null. */
export function anchorOf(href: string | undefined): string | null {
  const m = /^#([\w-]+)$/.exec(href?.trim() ?? '');
  return m?.[1] ?? null;
}

/** Giữ phần nhận xét chung và ghép đoạn tóm tắt đã có với đúng khía cạnh. */
export function organizeCriterionFeedback(
  markdown: string,
  allowed: ReadonlySet<string>,
  includeReportHeadings = false,
) {
  const minimumLevel = includeReportHeadings ? 2 : 3;
  const blockPattern = includeReportHeadings
    ? /(?=^#{2,6}[ \t])/m
    : /(?=^#{3,6}[ \t])/m;
  const blocks = markdown.split(blockPattern);
  const remaining: string[] = [];
  const conclusion: string[] = [];
  const summaries = new Map<string, string>();
  let conclusionLevel = 0;
  for (const block of blocks) {
    const heading = /^(#{2,6})[ 	]+(.*)/.exec(block);
    const level = heading?.[1]?.length ?? 0;
    const title = heading?.[2]?.replace(/[ 	]+#+$/, '').trim() ?? '';
    const reportTitle = title.replace(/^\*\*(.*)\*\*$/, '$1');
    if (
      /^Kết luận (?:và|&) giới hạn điểm$/iu.test(title) ||
      (includeReportHeadings &&
        /^Kết luận(?: (?:và|&) giới hạn điểm)?$/iu.test(reportTitle))
    ) {
      conclusionLevel = level;
    } else if (level <= conclusionLevel) {
      conclusionLevel = 0;
    }
    if (conclusionLevel > 0) {
      conclusion.push(block);
      continue;
    }
    const firstLine = block.indexOf('\n');
    const link = /\s*\[[^\]\n]+\]\(\s*#([\w-]+)\s*\)\s*$/.exec(block);
    if (
      firstLine < 0 ||
      level < minimumLevel ||
      !link ||
      !allowed.has(link[1] ?? '') ||
      summaries.has(link[1] ?? '') ||
      link.index <= firstLine
    ) {
      remaining.push(block);
      continue;
    }
    const text = block.slice(firstLine + 1, link.index).trim();
    if (!text) {
      remaining.push(block);
      continue;
    }
    summaries.set(link[1]!, text);
  }
  return {
    overview: remaining.join('').trim(),
    summaries,
    conclusion: conclusion.join('').trim(),
  };
}

export type EssayExcerpt = { start: number; end: number };
export const EssayExcerptContext = createContext<{
  essay: string;
  open: (excerpt: EssayExcerpt, source: HTMLButtonElement) => void;
} | null>(null);

/** Chỉ đưa tới bài viết nếu đoạn trích khớp đúng một vị trí. */
export function findUniqueEssayExcerpt(
  essay: string,
  quote: string,
): EssayExcerpt | null {
  const trimmed = quote.trim();
  const delimiters = /^(?:“([\s\S]+)”|"([\s\S]+)")$/.exec(trimmed);
  const text = delimiters?.[1] ?? delimiters?.[2] ?? trimmed;
  if (!text) return null;
  const start = essay.indexOf(text);
  if (start < 0 || essay.indexOf(text, start + 1) !== -1) return null;
  return { start, end: start + text.length };
}

/** Nhận xét markdown của AI. Không hiện HTML thô; link ngoài `anchors` chỉ hiện chữ. */
export function FeedbackText({
  markdown,
  anchors,
  headingLevel,
  anchorPrefix = '',
}: {
  markdown: string;
  anchors: ReadonlySet<string>;
  headingLevel: 4 | 5;
  anchorPrefix?: string;
}) {
  const essay = useContext(EssayExcerptContext);
  const major = ({ children }: { children?: ReactNode }) => {
    const Tag = headingLevel === 4 ? 'h4' : 'h5';
    return <Tag className="mt-2 font-semibold first:mt-0">{children}</Tag>;
  };
  const minor = ({ children }: { children?: ReactNode }) => (
    <h6 className="mt-1 text-sm font-semibold">{children}</h6>
  );
  const components: Components = {
    h1: major,
    h2: major,
    h3: minor,
    h4: minor,
    h5: minor,
    h6: minor,
    ul: ({ children }) => (
      <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className="flex list-decimal flex-col gap-1 pl-5">{children}</ol>
    ),
    code: ({ children }) => (
      <code className="rounded bg-muted px-1 font-mono text-sm">
        {children}
      </code>
    ),
    blockquote: ({ node, children }) => {
      const start = node?.position?.start.offset;
      const end = node?.position?.end.offset;
      const quote =
        start === undefined || end === undefined
          ? ''
          : markdown.slice(start, end).replace(/^\s*>[ \t]?/gm, '');
      const target = essay && findUniqueEssayExcerpt(essay.essay, quote);
      return (
        <div className="flex flex-col items-start gap-2">
          <blockquote className="border-l-2 border-border pl-3">
            {children}
          </blockquote>
          {essay && target && (
            <button
              type="button"
              className="text-sm font-semibold text-primary underline underline-offset-2"
              onClick={(event) => essay.open(target, event.currentTarget)}
            >
              Xem trong bài viết
            </button>
          )}
        </div>
      );
    },
    a: ({ href, children }) => {
      const anchor = anchorOf(href);
      if (!anchor || !anchors.has(anchor)) return <>{children}</>;
      const id = `${anchorPrefix}${aspectAnchorId(anchor)}`;
      return (
        <a
          href={`#${id}`}
          onClick={(event) => {
            const root = event.currentTarget.getRootNode() as Document | ShadowRoot;
            const target = root.getElementById(id);
            if (target) event.preventDefault();
            const criterion = target?.closest('details');
            if (criterion) criterion.open = true;
            const details = target?.querySelector('details');
            if (details) details.open = true;
            if (target) target.scrollIntoView({ block: 'nearest' });
          }}
          className="text-primary underline underline-offset-2"
        >
          {children}
        </a>
      );
    },
  };
  return (
    <div className="flex flex-col gap-2 text-pretty">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
