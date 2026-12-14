// Preserve source slugs in links to the authorized Progress Log Writing reader.
export function isProgressTermResultSlug(value) {
  return typeof value === 'string' && /^(?:term-test-[1-9][0-9]*|term-test-[12]-k56)$/u.test(value);
}
