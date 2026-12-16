const cbtEntryByDestination = new Map([
  ['mini-test-k56-computer-based', 'index-mini-cbt-listening-recovery-v2-verified-exit-v1.html'],
  ['term-test-1-k56-computer-based', 'demo-journal-v1/index-preview-recovery-v1.html'],
  ['term-test-2-k56-computer-based', 'demo-journal-v1/'],
]);

export function demoJournalPage(destination, classCode) {
  if (classCode !== 'CODEXDEMO56') return destination + '/';
  if (destination === 'mini-test-k56') return 'mini-test-k56-demo-paper-v1/';
  return destination + '/' + (cbtEntryByDestination.get(destination) ?? '');
}
