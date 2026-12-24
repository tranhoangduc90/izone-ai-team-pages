// Only Writing Homework opts into the phone layout on a narrowed tablet.
// Leave caret measurement, selection and scrolling to learner-field-view.
(() => {
  const viewport = window.visualViewport;
  const height = () => Math.round(viewport?.height ?? innerHeight);
  let width = innerWidth;
  let resting = height();
  let marked = null;
  let card;
  let editorHeight = 0;

  function sync() {
    const field = document.activeElement;
    const editable = field?.matches(
      '.student-layout:is(:not(.lesson3-student-layout),[data-tablet-writing]) .editor-card textarea.writing-area:read-write'
    );
    const visible = height();
    // Blurring to switch paragraphs may leave the keyboard open.
    // Remember the unoccluded height until the viewport widens or rotates.
    if (width !== innerWidth || visible > resting) {
      width = innerWidth;
      resting = visible;
    }
    if (editable && field !== marked) {
      const footer = field.closest('.editor-card').querySelector('.editor-bottom');
      editorHeight = field.offsetHeight + (footer?.offsetHeight ?? 0);
    }
    const reduced = editable && width > 800 && width <= 1000 &&
      visible < Math.max(resting, innerHeight) && (visible < editorHeight || visible < innerHeight) &&
      (!viewport || viewport.scale === 1);
    const next = reduced ? field : null;
    if (marked !== next) {
      marked?.removeAttribute('data-writing-reduced');
      card?.style.removeProperty('--writing-occluded');
      marked = next;
      card = marked?.closest('.editor-card');
      marked?.setAttribute('data-writing-reduced', '');
    }
    // With only the visual viewport resized, the page may otherwise run
    // out of scroll space before the shared helper can reveal the last line.
    if (card) card.style.setProperty('--writing-occluded', Math.max(0, innerHeight - visible) + 'px');
  }

  document.addEventListener('focusin', sync);
  document.addEventListener('focusout', () => queueMicrotask(sync));
  window.addEventListener('resize', sync);
  viewport?.addEventListener('resize', sync);
})();
