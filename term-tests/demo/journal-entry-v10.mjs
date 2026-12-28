// Each class has its own verified demo. Keep the older links for open tabs.
const demoEntries = new Map([
  ['CODEXDEMO56', new Map([
    ['term-test-1-k56-computer-based', 'term-test-1-k56-computer-based/demo-journal-v1/index-jr1.html'],
    ['term-test-1-k56', 'term-test-1-k56/index-jr1.html'],
    ['term-test-2-k56-computer-based', 'term-test-2-k56-computer-based/demo-journal-v1/index-jr1.html'],
    ['term-test-2-k56', 'term-test-2-k56/index-jr1.html'],
    ['mini-test-k56-computer-based', 'mini-test-k56-computer-based/index-jr1-writing21.html'],
    ['mini-test-k56', 'mini-test-k56-demo-paper-v1/index-jr1.html']
  ])],
  ['CODEXDEMO806', new Map([
    ['term-test-1-computer-based', 'term-test-1-computer-based/index-jr1-review24-tail28.html'],
    ['term-test-1', 'term-test-1/index-jr1.html'],
    ['term-test-2-computer-based', 'term-test-2-computer-based/index-jr1-review24-tail28.html'],
    ['term-test-2', 'term-test-2/index-jr1.html'],
    ['mini-test-lesson-5-computer-based', 'mini-test-lesson-5-computer-based/index-jr1-tail28.html'],
    ['mini-test-lesson-5', 'mini-test-lesson-5/index-jr1.html']
  ])]
]);

export function demoJournalPage(destination, classCode) {
  return demoEntries.get(classCode)?.get(destination) ?? destination + '/';
}
