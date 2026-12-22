const nav = document.querySelector('nav')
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
  if (nav.scrollWidth > nav.clientWidth) {
    nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2
  }
}
addEventListener('scroll', updateNav, {passive: true})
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
