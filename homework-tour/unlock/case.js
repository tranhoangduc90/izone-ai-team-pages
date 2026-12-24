// A single fictional case. No account, grade or production permission is involved.
function advance(stage, action) {
  switch (stage) {
    case 'locked':
    case 'retry':
      return action === 'grant' ? 'open' : stage
    case 'open':
      if (action === 'both') return 'done'
      if (action === 'one') return 'retry'
  }
  return stage
}
if (typeof module !== 'undefined') module.exports = advance
