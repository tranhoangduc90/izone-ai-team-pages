// Keep the same IDB schema, receipt and page lifetime contract as the prior shell.
export {createRecorder, fetchTransport, observeAudio, viewportSnapshot} from './recorder-classes-v1.mjs';

export function observeDocument({ recorder, document: doc = globalThis.document, window: win = globalThis.window,
  resolveField, resolveAction, sampleInput = () => false, captureContent = true, waitForContext = false }) {
  let lastNavigation = { cause: 'unknown', at: 0 };
  const remove = [], listen = (target, type, handler, options) => {
    const safe = event => { try { handler(event); } catch { /* Never change exam behavior. */ } };
    target.addEventListener(type, safe, options); remove.push(() => target.removeEventListener(type, safe, options));
  };
  const field = (target, grouped) => {
    if (!target || target.type === 'password') return null;
    const value = resolveField(target, grouped); return value?.fieldId ? value : null;
  };
  const snapshot = cause => {
    // Metadata-only routes pass a no-op content sink. Focus, edits in
    // content mode, navigation, button, media and page events stay wired.
    if (!captureContent) return;
    const grouped = new Map();
    for (const target of doc.querySelectorAll('input,textarea,select,[contenteditable="true"]')) {
      const value = field(target, grouped); if (!value) continue;
      recorder.content(value.fieldId, value.text, { cause, stage: value.stage || '' }, true);
    }
  };
  listen(doc, 'keydown', event => {
    if (!['Tab', 'Escape', 'Enter'].includes(event.key)) return;
    lastNavigation = { cause: 'keyboard_' + event.key.toLowerCase(), at: Date.now() };
    const value = field(event.target);
    if (value) recorder.record('navigation_observed', { fieldId: value.fieldId, action: lastNavigation.cause, outcome: 'requested', trusted: event.isTrusted });
  }, true);
  listen(doc, 'pointerdown', () => { lastNavigation = { cause: 'pointer', at: Date.now() }; }, true);
  listen(doc, 'focusin', event => {
    const value = field(event.target); if (!value) return;
    recorder.content(value.fieldId, value.text, { cause: 'focus' });
    recorder.record('field_focused', { fieldId: value.fieldId, relatedFieldId: field(event.relatedTarget)?.fieldId || '', trusted: event.isTrusted });
  }, true);
  listen(doc, 'focusout', event => {
    const value = field(event.target); if (!value) return;
    recorder.content(value.fieldId, value.text, { cause: 'blur' }, true);
    recorder.record('field_blurred', { fieldId: value.fieldId, relatedFieldId: field(event.relatedTarget)?.fieldId || '',
      cause: Date.now() - lastNavigation.at < 1000 ? lastNavigation.cause : 'programmatic_or_unknown', trusted: event.isTrusted });
  }, true);
  // Metadata-only observers have no content sink. Avoid reading a whole
  // exam state during typing when there would be no event to record.
  if (captureContent) for (const type of ['input', 'change', 'compositionend']) listen(doc, type, event => {
    const value = field(event.target); if (!value) return;
    if (type === 'input' && sampleInput(value.fieldId)) return;
    recorder.content(value.fieldId, value.text, { inputType: event.inputType || type,
      composing: Boolean(event.isComposing), trusted: event.isTrusted });
  }, true);
  listen(doc, 'click', event => {
    const clickedField = field(event.target);
    if (clickedField) recorder.record('field_clicked', { fieldId: clickedField.fieldId, trusted: event.isTrusted });
    const target = event.target?.closest?.('button,a,input[type=button],input[type=submit],[role=button],[data-journal-action]');
    const action = target && resolveAction(target); if (!action) return;
    snapshot('before_action');
    recorder.record('button_clicked', { action: action.action,label:action.label || '', stage: action.stage || '',
      disabled: Boolean(target.disabled), trusted: event.isTrusted });
  }, true);
  listen(doc, 'select', event => {
    const value = field(event.target); if (!value) return;
    recorder.record('selection_changed', { fieldId: value.fieldId,
      selectionStart: event.target.selectionStart, selectionEnd: event.target.selectionEnd });
  }, true);
  listen(doc, 'visibilitychange', () => { snapshot('visibility'); recorder.record('page_visibility', { visibility: doc.visibilityState }); });
  for (const type of ['focus', 'blur']) listen(win, type, () => recorder.record('page_focus', { action: type }));
  listen(win, 'pagehide', event => { snapshot('pagehide'); recorder.record('page_hidden', { persisted: event.persisted }); void recorder.flush({ force: true, keepalive: true }); });
  listen(win, 'pageshow', event => recorder.record('page_shown', { persisted: event.persisted }));
  for (const type of ['online', 'offline']) listen(win, type, () => {
    recorder.record('network_observed', { online: type === 'online' }); if (type === 'online') void recorder.flush({ force: true });
  });
  recorder.record('page_opened', { navigationType: win.performance?.getEntriesByType('navigation')?.[0]?.type || 'unknown' });
  function environment() { recorder.record('environment_observed', { browser: String(win.navigator.userAgent).slice(0, 1000),
    platform: String(win.navigator.userAgentData?.platform || win.navigator.platform || '').slice(0, 160),
    languages: [...(win.navigator.languages || [])].slice(0, 10), timeZone: browserTimeZone(),
    viewport: { width: win.innerWidth, height: win.innerHeight, dpr: win.devicePixelRatio },
    screen: { width: win.screen.width, height: win.screen.height }, online: win.navigator.onLine,
    capabilities: { indexedDB: Boolean(win.indexedDB), serviceWorkerControlled: Boolean(win.navigator.serviceWorker?.controller) } }); }
  // A bridge with no binding cannot persist a mount snapshot. It invokes
  // environment() and snapshot('context_ready') on each successful bind.
  if (!waitForContext) {
    environment();
    snapshot('mount');
  }
  function sampleContent(target) {
    if (!captureContent) return;
    const value=field(target);
    if (value && sampleInput(value.fieldId)) recorder.content(value.fieldId,value.text,{cause:'periodic_writing'});
  }
  return { snapshot,environment,sampleContent,stop: () => remove.forEach(stop => stop()) };
}

// Scope this cache to one document only. No identity or exam data leaves it.
// Older browsers may spend a full frame loading ICU on the first synchronous
// DateTimeFormat call. Start that work while the binding is resolved.
let preloadedZone = '';
let checkedOffset;
const nativeTimeZone = () => {
  try { return globalThis.Temporal?.Now?.timeZoneId?.() || ''; }
  catch { return ''; }
};
if (typeof window !== 'undefined' && !nativeTimeZone() && typeof Worker === 'function') {
  try {
    const offset = new Date().getTimezoneOffset();
    const worker = new Worker(new URL('./timezone-classes-v1.js', import.meta.url));
    const deadline = setTimeout(stop, 3000);
    function stop() {
      clearTimeout(deadline);
      worker.terminate();
    }
    worker.onmessage = ({data}) => {
      if (typeof data === 'string' && data.length > 0 && data.length <= 128) {
        preloadedZone = data;
        checkedOffset = offset;
      }
      stop();
    };
    worker.onerror = stop;
  } catch { /* Intl remains available when a worker cannot be created. */ }
}
function browserTimeZone() {
  const current = nativeTimeZone();
  if (current) return current;
  if (preloadedZone && new Date().getTimezoneOffset() === checkedOffset) {
    const zone = preloadedZone;
    preloadedZone = '';
    return zone;
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
