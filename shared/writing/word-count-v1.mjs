// Word boundaries only. Submission rules and deadlines belong to each lesson.
export function wordCount(text) {
  const value = text.trim();
  return value ? value.split(/\s+/u).length : 0;
}
