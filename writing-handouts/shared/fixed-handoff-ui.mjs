// The Handout writing bar CSS also lays out the steps that transfer ideas.
export function mountFixedHandoff(workspace, {id, title, detail, label, progress, transfer, failure}) {
  const bar = document.createElement('section');
  bar.id = id;
  bar.className = 'lesson7-writing-bar';
  bar.hidden = true;
  bar.setAttribute('aria-labelledby', id+'-title');
  const inner = document.createElement('div');
  inner.className = 'lesson7-writing-inner';
  const message = document.createElement('div');
  message.className = 'lesson7-writing-message';
  const check = document.createElement('span');
  check.className = 'lesson7-writing-check';
  check.setAttribute('aria-hidden', 'true');
  check.textContent = '✓';
  const description = document.createElement('div');
  const heading = document.createElement('p');
  heading.id = id+'-title';
  heading.className = 'fixed-handoff-title';
  heading.textContent = title;
  const status = document.createElement('p');
  status.className = 'fixed-handoff-status';
  status.setAttribute('role', 'status');
  description.append(heading);
  if (detail) {
    const hint = document.createElement('p');
    hint.className = 'fixed-handoff-status';
    hint.textContent = detail;
    description.append(hint);
  }
  description.append(status);
  message.append(check, description);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'primary';
  button.textContent = label;
  inner.append(message, button);
  bar.append(inner);
  workspace.append(bar);

  let eligible = false;
  let context;
  const mobile = matchMedia('(max-width: 700px)');
  const viewport = window.visualViewport;
  const updateVisibility = () => {
    const editing = document.activeElement?.matches('input, textarea, select, [contenteditable=true]');
    const keyboard = viewport && window.innerHeight-viewport.height>130;
    const hidden = !eligible || Boolean(mobile.matches && (editing || keyboard || document.querySelector('dialog[open]')));
    if (bar.hidden !== hidden) bar.hidden = hidden;
  };
  mobile.addEventListener('change', updateVisibility);
  viewport?.addEventListener('resize', updateVisibility);
  document.addEventListener('focusin', updateVisibility);
  document.addEventListener('focusout', () => queueMicrotask(updateVisibility));
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--lesson7-writing-height', Math.ceil(bar.getBoundingClientRect().height)+'px');
  }).observe(bar);

  button.addEventListener('click', async () => {
    if (bar.hidden || button.disabled) return;
    const startedOn = context;
    button.disabled = true;
    status.dataset.error = 'false';
    status.textContent = progress;
    try {
      const detail = await transfer();
      if (eligible && context === startedOn) status.textContent = detail || '';
    } catch (error) {
      if (eligible && context === startedOn) {
        status.dataset.error = 'true';
        status.textContent = failure(error);
      }
    } finally {
      button.disabled = false;
    }
  });

  return (nextEligible, nextContext) => {
    if (!nextEligible || context !== nextContext) status.textContent = '';
    eligible = nextEligible;
    context = nextContext;
    updateVisibility();
  };
}
