// A class can be selected twice while the first request is still in flight.
export function createRosterReader(state, selectedClass) {
  let current;
  return function begin() {
    const ticket = {};
    current = ticket;
    const {loginGeneration, activitySlug, api} = state;
    const selectedClassRef = selectedClass();
    const active = () => current === ticket && state.authenticated &&
      loginGeneration === state.loginGeneration && activitySlug === state.activitySlug &&
      selectedClassRef === selectedClass();
    return {
      selectedClassRef, active,
      async read(withIdentity) {
        const result = await api.liveActivity(activitySlug, selectedClassRef);
        if (!active()) return null;
        const pendingResult = await api.provisionalStudents(activitySlug, selectedClassRef);
        if (!active()) return null;
        const identityResult = withIdentity ? await api.identity() : null;
        return active() ? {result, pendingResult, identityResult} : null;
      }
    };
  };
}

// Actions outlive polling, but never a change of account, lesson or class.
export function guardTeacherAction(state, selectedClass) {
  const {loginGeneration, activitySlug, classGeneration} = state;
  const classRef = selectedClass();
  return () => state.authenticated && state.loginGeneration === loginGeneration &&
    state.activitySlug === activitySlug && state.classGeneration === classGeneration &&
    selectedClass() === classRef;
}
