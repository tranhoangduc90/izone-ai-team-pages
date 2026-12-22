const nav = document.querySelector('nav')
const track = nav.querySelector('.links')
const links = [...nav.querySelectorAll('a')]
const sections = links.map(link => document.querySelector(link.hash))
let current = -1
function updateNav() {
  const threshold = Math.min(145, innerHeight * .3)
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2
  const index = end ? links.length - 1 : Math.max(0, sections.findLastIndex(s => s.getBoundingClientRect().top <= threshold))
  if (current === index) return
  links[current]?.removeAttribute('aria-current')
  const link = links[index]
  link.setAttribute('aria-current', 'location')
  current = index
  if (track.scrollWidth > track.clientWidth) {
    track.scrollLeft = link.offsetLeft - (track.clientWidth - link.offsetWidth) / 2
  }
}

addEventListener('resize', () => { current = -1; links.forEach(l => l.removeAttribute('aria-current')); updateNav() })
updateNav()

const switches = [...document.querySelectorAll('.switch button')]
const chain = document.querySelector('.nodes')
const nodes = [...chain.children]
switches.forEach((button, index) => button.addEventListener('click', () => {
  switches.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
  chain.replaceChildren(...(index ? [nodes[1], nodes[2], nodes[0]] : nodes))
}))
const toggle = document.querySelector('#annotate')
toggle.addEventListener('click', () => {
  const plain = toggle.closest('.essay').classList.toggle('plain')
  toggle.setAttribute('aria-pressed', String(!plain))
  toggle.textContent = plain ? 'Hiện chú thích' : 'Ẩn chú thích'
})
// The reading mode only changes explanatory paragraphs. Keep the same passage in view.
const steps = [...document.querySelectorAll('.chapters article')]
const mode = document.querySelector('.mode')
mode.hidden = false
function activeStep() {
  const line = Math.min(260, innerHeight * .34)
  return Math.max(0, steps.findLastIndex(step => step.getBoundingClientRect().top <= line))
}
function setMode(quick, preserve) {
  const visible = [...document.querySelectorAll('.chapters section,.chapters h2,article,article .more,.trial,.mobile-draft[open],.wrapup,.content>section')]
  const anchor = visible.findLast(el => el.getBoundingClientRect().height && el.getBoundingClientRect().top <= 130) || steps[0]
  const y = anchor.getBoundingClientRect().top
  document.body.classList.toggle('quick', quick)
  mode.textContent = quick ? 'Đọc kỹ' : 'Đọc lướt'
  if (preserve) {
    scrollBy(0, anchor.getBoundingClientRect().top - y)
    requestAnimationFrame(() => scrollBy(0, anchor.getBoundingClientRect().top - y))
  }
  refresh()
}
mode.addEventListener('click', () => setMode(!document.body.classList.contains('quick'), true))
document.querySelectorAll('.cta').forEach(a => {
  a.addEventListener('click', () => setMode(a.classList.contains('fast'), false))
})

for (const trial of document.querySelectorAll('.trial')) {
  trial.hidden = false
  const output = trial.querySelector('[role=status]')
  const buttons = [...trial.querySelectorAll('button')]
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)))
    output.textContent = button.nextElementSibling.content.textContent
    const r = output.getBoundingClientRect()
    const room = innerHeight - (nav.getBoundingClientRect().height < 100 ? 82 : 20)
    const shift = Math.min(r.bottom - innerHeight + 14, room - (innerHeight - button.getBoundingClientRect().top))
    if (shift > 0) scrollBy(0, shift)
  }))
}

// Each snapshot pairs the current decision with its effect on the same draft.
const essay = [...document.querySelectorAll('.essay p')].map(p => p.textContent)
const question = 'Cấm hoàn toàn có phải cách duy nhất để giảm tác hại do ăn quá thường xuyên?'
const first = 'Cấm hẳn chưa chắc thay đổi cách ăn.'
const second = 'Còn cách giảm tần suất ăn và lượng muối.'
const a = 'Quán ngừng bán công khai, khách vẫn muốn ăn.'
const x = 'Người bán có thể nhận đơn riêng từ khách quen.'
const b = 'Khách có thể vẫn ăn thường xuyên, nên rủi ro còn đó.'
const frames = [
  ['Nhiệm vụ', '“To what extent do you agree?”', 'Nêu mức đồng ý với nhận định trong đề.'],
  ['Câu hỏi cần trả lời', 'Nêu mức đồng ý với nhận định nào?', question],
  ['Thử ủng hộ', question, 'Ít nơi bán → khó mua → có thể ăn ít đi.'],
  ['Thử phản đối', 'Ít nơi bán → khó mua → có thể ăn ít đi.', 'Vẫn mua được qua người quen? Đổi sang món cũng mặn?'],
  ['Lọc ý', 'Gác lại · Thiệt hại tài chính của quán.', 'Giữ · Khách vẫn mua được hoặc đổi sang món cũng nhiều muối.'],
  ['Dàn ý · Phản đối “duy nhất”', 'Thân 1 · ' + first, 'Thân 2 · ' + second],
  ['Thân 1 · Đích cần tới', first, 'B · ' + b],
  ['Thân 1 · Thêm điểm đầu', '', 'A · ' + a, 'B · ' + b],
  ['Thân 1 · Nối hai đầu', 'A · ' + a, 'X · ' + x, 'B · ' + b],
  ['Thân 2 · Giải pháp', second, 'Employers could make balanced meals available to staff working late.'],
  ['Thân 2 · Ví dụ', 'Employers could make balanced meals available to staff working late.',
    'For example, a hospital could offer night staff a hot meal when the only nearby option is a takeaway.',
    'With a convenient alternative on site, nurses could buy fast food less frequently.'],
  ['Thân 1 · Đọc xuôi', 'Some customers may still want their usual meals after a ban.',
    'To meet this demand, sellers could take private orders from regular customers.',
    'Those customers could therefore buy fast food just as often as before.'],
  ['Thân 1 · Thu hẹp', 'Everyone will keep buying fast food.',
    'Some regular customers may continue to buy fast food if sellers still take private orders.'],
  ['Mở bài · Hai hướng', essay[0].split(' I disagree')[0], 'I disagree' + essay[0].split(' I disagree')[1]],
  ['Kết bài · Trở về đề', question, essay[3]]
]
function makeFrame(index) {
  const fragment = document.createDocumentFragment()
  const [title, before, change, after] = frames[index]
  const heading = document.createElement('strong')
  heading.textContent = title
  fragment.append(heading)
  for (const [i, line] of [before, change, after].entries()) {
    if (!line) continue
    const p = document.createElement('p')
    if (i === 1) p.className = 'addition'
    p.textContent = line
    fragment.append(p)
  }
  return fragment
}
function assemble(index) {
  const summary = document.createElement('div')
  const [intro, bodyOne, bodyTwo, end] = essay
  const argument = [a, x, b].filter((part, i) => index >= [7, 8, 6][i]).join(' ')
  const points = [
    ['Câu hỏi', index > 0 ? question : frames[0][2]],
    ['Ý đang cân nhắc', index >= 2 && index < 5 ? frames[index][2] : ''],
    ['Mở bài', index >= 13 ? intro : ''],
    ['Thân 1', index >= 11 ? bodyOne : index >= 5 ? [first, argument, 'Nếu bỏ món cũ, khách vẫn có thể chọn món mặn tương tự.'].filter(Boolean).join(' ') : ''],
    ['Thân 2', index >= 11 ? bodyTwo : index >= 5 ? [second, index >= 9 ? frames[9][2] : '', index >= 10 ? frames[10].slice(2).join(' ') : ''].filter(Boolean).join(' ') : ''],
    ['Kết bài', index >= 14 ? end : '']
  ]
  const latest = [0,0,1,1,1,4,3,3,3,4,4,3,3,2,5][index]
  points.forEach(([label, value], i) => {
    if (!value) return
    const p = document.createElement('p')
    const title = document.createElement('b')
    title.textContent = label
    if (latest === i) p.className = 'latest'
    p.append(title, value)
    summary.append(p)
  })
  return summary
}
function fullDraft(index) {
  const details = document.createElement('details')
  details.className = 'assembled'
  const summary = document.createElement('summary')
  summary.textContent = 'Ghép các phần đã viết'
  details.append(summary, assemble(index))
  return details
}
steps.forEach((step, index) => {
  const local = document.createElement('details')
  local.className = 'mobile-draft'
  const label = document.createElement('summary')
  label.textContent = 'Bản nháp · ' + frames[index][0]
  local.append(label, makeFrame(index), fullDraft(index))
  step.append(local)
})
const draft = document.querySelector('.draft')
draft.hidden = false
draft.innerHTML = '<div class="tag">FAST FOOD <span></span></div><div class="meter"></div><div class="paper"></div><div class="turn"><button>← Trước</button><button>Sau →</button></div><a href="#bai-viet">Xem bài hoàn chỉnh ↓</a>'
const assembled = fullDraft(0)
draft.querySelector('.turn').before(assembled)
const turns = [...draft.querySelectorAll('button')]
const wide = matchMedia('(min-width: 941px) and (min-height: 600px)')
let shown = -1
function refresh() {
  updateNav()
  if (!wide.matches) return
  const index = activeStep()
  if (shown === index) return
  shown = index
  draft.querySelector('.tag span').textContent = (index + 1) + ' / ' + steps.length
  draft.querySelector('.meter').style.width = ((index + 1) / steps.length * 100) + '%'
  draft.querySelector('.paper').replaceChildren(makeFrame(index))
  turns[0].disabled = index === 0
  turns[1].disabled = index === steps.length - 1
  assembled.lastElementChild.replaceWith(assemble(index))
  draft.scrollTop = 0
}
turns.forEach((button, i) => button.addEventListener('click', () => {
  const next = steps[shown + (i ? 1 : -1)]
  next?.scrollIntoView({block: 'start'})
  refresh()
}))
draft.querySelector('a').addEventListener('click', () => {
  document.querySelector('#bai-viet details').open = true
})
addEventListener('scroll', refresh, {passive:true})
addEventListener('resize', refresh)
document.addEventListener('toggle', refresh, true)
refresh()
