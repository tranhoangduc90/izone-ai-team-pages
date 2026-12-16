const cbtEntryByClass = new Map([
  ['CODEXDEMO56', new Map([
    ['mini-test-k56-computer-based', 'index-preview-recovery-v3.html'],
    ['term-test-1-k56-computer-based', 'demo-journal-v1/index-preview-recovery-v3.html'],
    ['term-test-2-k56-computer-based', 'demo-journal-v1/index-preview-recovery-v3.html']
  ])],
  ['CODEXDEMO806', new Map([
    ['term-test-1-computer-based', 'index-preview-recovery-v3.html'],
    ['term-test-2-computer-based', 'index-preview-recovery-v3.html'],
    ['mini-test-lesson-5-computer-based', 'index-preview-recovery-v3.html']
  ])]
]);

export function demoJournalPage(destination, classCode) {
  if (classCode === 'CODEXDEMO56' && destination === 'mini-test-k56') return 'mini-test-k56-demo-paper-v1/';
  return destination + '/' + (cbtEntryByClass.get(classCode)?.get(destination) ?? '');
}
