const clock = () => performance.timeOrigin + performance.now();

export function createDraftDisplayTimings({send,active,generation}) {
  let queued = [];
  let timer;

  async function flush() {
    timer = undefined;
    const entries = queued;
    queued = [];
    if (!active()) return;
    const current = generation();
    const batches = new Map();
    for (const entry of entries) {
      if (entry.generation !== current) continue;
      if (!batches.has(entry.assignmentId)) batches.set(entry.assignmentId,[]);
      const samples = batches.get(entry.assignmentId);
      if (samples.length < 12) samples.push(entry.sample);
    }
    for (const [assignmentId,samples] of batches) {
      if (!active() || generation() !== current) break;
      const controller = new AbortController();
      const deadline = setTimeout(()=>controller.abort(),3000);
      try { await send({assignmentId,samples},controller.signal); }
      catch { /* Dropping timing data must not affect the teacher session. */ }
      finally { clearTimeout(deadline); }
    }
  }

  function observe({assignmentId,timing,outcome,current,appliedAtMs}) {
    if (!timing || !active() || document.hidden || !current()) return;
    const start = appliedAtMs ?? clock();
    const session = generation();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (document.hidden || !active() || generation() !== session) return;
      const end = clock();
      if (end-start>1000) return;
      // With arbitrary network asymmetry, the server clock offset is bounded by the request and response.
      const visibleFromMs = Math.floor(start+timing.responseAtMs-timing.clientReceivedAtMs);
      const visibleByMs = Math.ceil(end+timing.requestAtMs-timing.clientRequestAtMs);
      if (!Number.isSafeInteger(visibleFromMs)||!Number.isSafeInteger(visibleByMs)||visibleFromMs>visibleByMs) return;
      if (queued.length<24) queued.push({assignmentId,generation:session,sample:{readId:timing.readId,
        visibleFromMs,visibleByMs,outcome:current()?outcome:'superseded'}});
      timer ??= setTimeout(()=>void flush(),5000);
    }));
  }

  async function read(request,pick) {
    const clientRequestAtMs = clock();
    const payload = await request();
    const clientReceivedAtMs = clock();
    const selected = pick(payload);
    const timing = selected?.displayTiming ?? payload.displayTiming;
    if (!timing) return selected;
    return {...selected,displayTiming:{...timing,clientRequestAtMs,clientReceivedAtMs}};
  }

  return {read,observe};
}
