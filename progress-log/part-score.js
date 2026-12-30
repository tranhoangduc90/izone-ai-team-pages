// The server supplies points. Do not count items or infer grades from the inputs.
export function partScoreText(part) {
  if (part?.status === 'pending') return 'Đã nhận bài · Đang chấm điểm';
  if (part?.status === 'unavailable') return 'Đã nhận bài · Chưa tải được điểm. Mở lại phiếu để xem.';
  if (part?.status !== 'scored') return '';
  const {scoreEarned,maxScore} = part.summary || {};
  if (!Number.isFinite(scoreEarned) || !Number.isFinite(maxScore) || maxScore <= 0 ||
      scoreEarned < 0 || scoreEarned > maxScore) return 'Chưa xác nhận được điểm';
  return scoreEarned + '/' + maxScore + ' điểm';
}

export function partScoreNote(part) {
  if (part?.status !== 'scored') return '';
  return part.answerRelease === 'released' ? 'Đã mở đáp án' : 'Giảng viên chưa mở đáp án.';
}

export function partSummary(parts,blocks) {
  return (parts || []).flatMap(part => {
    const block = blocks.find(b => b.blockId === part.blockId);
    return block ? [block.title+' · '+(partScoreText(part)||'Đã nộp')] : [];
  });
}
