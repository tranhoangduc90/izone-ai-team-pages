// The pane offsets are pixels. Only active:<passage id> denotes a question.
export function restorePassageQuestion(passage,saved){
 return Number.isInteger(saved)&&saved>=passage.start&&saved<=passage.end?saved:passage.start;
}
