import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, Moon, Sun } from 'reicon-react';
import { IzoneLogo } from './izone-logo.tsx';
import { WritingResultPanes } from './writing-result-panes.tsx';
import { WritingReview } from './writing-review.tsx';

function ResultPage({roundOne, prompt, learner, nextHref, switchAccount, practiceLabel}) {
  const [details, setDetails] = useState(true);
  const [dark, setDark] = useState(false);
  const grade = roundOne.score?.writingGrade;
  const band = roundOne.status === 'too_short' ? '<2.5' : roundOne.band === 0 ? '0' : roundOne.band?.toFixed(1);
  const exam = {sectionParts:[{questionGroups:[{questionGroupId:'q51-prompt',instructionText:prompt,
    questionType:'essay',parts:[{partId:'w-essay',questionNumbers:[1]}]}]}]};
  const ungradedMessage = roundOne.status === 'too_short'
    ? 'Bài viết quá ngắn, không đủ nội dung để có thể chấm bài.'
    : roundOne.band === 0 && !grade ? 'Ô Bài viết được nộp trống nên điểm Writing là 0.' : undefined;
  return (
    <div className={dark ? 'dark term-theme' : 'term-theme'}>
      <div className="flex min-h-dvh flex-col bg-background">
        <header className="border-b border-border">
          <div className="mx-auto flex h-12 max-w-[992px] items-center justify-between px-4">
            <IzoneLogo className="h-7 w-auto" />
            <div className="flex items-center gap-1">
              <button type="button" className="inline-flex size-8 items-center justify-center rounded-md hover:bg-accent"
                aria-label={dark ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'} onClick={() => setDark(!dark)}>
                {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
              <details className="group relative">
                <summary className="cursor-pointer list-none rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground group-open:text-foreground [&::-webkit-details-marker]:hidden">Cần hỗ trợ?</summary>
                <div className="absolute right-0 z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover p-4 text-sm text-popover-foreground shadow-md">
                  <p>Gặp lỗi khi làm bài? Hãy báo giáo viên lớp bạn, kèm <strong>mã tra cứu</strong> nếu trang có hiện.</p>
                </div>
              </details>
            </div>
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-[992px] flex-1 flex-col px-4 py-6">
          <section className="mx-auto flex w-full max-w-[960px] flex-col gap-5" aria-label="Kết quả Writing">
            {details && <button type="button" className="inline-flex h-9 items-center gap-1.5 self-start text-sm text-assessment-emphasis"
              onClick={() => {setDetails(false); requestAnimationFrame(() => document.querySelector('[data-q51-k67]').shadowRoot.querySelector('#term-score-writing')?.focus());}}>
              <ArrowLeft className="size-4" aria-hidden /> Quay lại kết quả
            </button>}
            <div className="flex flex-col gap-1">
              <h1 className="text-2xl font-semibold leading-8 text-assessment-heading">{details ? 'Kết quả Writing' : 'Kết quả bài thi'}</h1>
              <p className="text-sm text-muted-foreground">{practiceLabel || 'Writing thực chiến 01'}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-sm">
                {learner && <span className="font-medium">{learner}</span>}
                <button type="button" className="font-medium text-assessment-emphasis hover:underline" onClick={switchAccount}>{learner ? 'Đổi người học' : 'Đăng xuất'}</button>
              </p>
            </div>
            {nextHref && (
              <aside aria-label="Lượt 2 bắt buộc" className="rounded-lg border border-border bg-card p-4">
                <p className="font-semibold text-assessment-heading">Bài chưa hoàn thành · Còn lượt 2 bắt buộc</p>
                <a className="text-sm font-semibold text-assessment-emphasis underline underline-offset-2" href={nextHref}>Tiếp tục lượt 2</a>
              </aside>
            )}
            {details ? (
              <WritingResultPanes exam={exam} writingText={roundOne.writingText ?? ''} hideWordCount layout="page"
                band={roundOne.band} bandLabel={band} ungradedMessage={ungradedMessage}
                review={grade ? <WritingReview grade={grade} criteriaOnly /> : null}/>
            ) : (
              <div className="flex flex-col gap-3 rounded-[14px] border border-border bg-card p-5">
                <p className="font-semibold">Writing</p>
                <p className="text-[28px] font-semibold text-assessment-heading tabular-nums">Band {band}</p>
                <button id="term-score-writing" type="button" className="h-11 rounded-lg border border-input text-sm font-semibold text-assessment-emphasis"
                  onClick={() => setDetails(true)}>Xem chi tiết</button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export async function mountK67WritingResult(container, props) {
  const host = document.createElement('div');
  const shadow = host.attachShadow({mode:'open'});
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL(['term-result','css'].join('.'),import.meta.url).href;
  // Font-face registration belongs to the document in Chromium.
  if (!document.querySelector('[data-q51-k67-fonts]')) {
    const fonts = document.createElement('link');
    fonts.rel = 'stylesheet';
    fonts.href = new URL(['term-fonts','css'].join('.'),import.meta.url).href;
    fonts.setAttribute('data-q51-k67-fonts','');
    document.head.append(fonts);
  }
  const styleReady = new Promise<void>((resolve,reject) => {
    link.onload = () => resolve();
    link.onerror = () => reject(Error('Chưa tải được giao diện kết quả Writing.'));
  });
  const mount = document.createElement('div');
  shadow.append(link,mount);
  container.append(host);
  try { await styleReady; }
  catch (error) { host.remove(); throw error; }
  if (!host.isConnected) return;
  const before = container.parentElement;
  before.replaceChildren(host);
  host.setAttribute('data-q51-k67','');
  const root = createRoot(mount);
  root.render(<ResultPage {...props} />);
  const observer = new MutationObserver(() => {
    if (!host.isConnected) {
      observer.disconnect();
      root.unmount();
    }
  });
  observer.observe(before,{childList:true});
}
