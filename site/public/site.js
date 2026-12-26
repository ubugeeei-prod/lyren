const menu = document.querySelector('#menu')
const primary = document.querySelector('#primary')
const toggle = open => {
  primary.classList.toggle('open',open)
  menu.setAttribute('aria-expanded',String(open))
}
menu.onclick = () => toggle(!primary.classList.contains('open'))
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && primary.classList.contains('open')) {
    toggle(false)
    menu.focus()
  }
})
document.addEventListener('click',e => {
  if(!e.target.closest('.mast')) toggle(false)
})

export function currentPage() {
  toggle(false)
  const path = location.pathname
  const active = path.includes('/playground/') ? 2 :
    path.includes('/learn/') ? (/\/(reading|native|effects|types|ownership|boot)\//.test(path) ? 1 : 0) : -1
  primary.querySelector('[aria-current]')?.removeAttribute('aria-current')
  primary.children[active]?.setAttribute('aria-current','page')
  const alternate = document.querySelector('.lang')
  alternate.search = location.search
  alternate.hash = location.hash
}
currentPage()
window.addEventListener('hashchange', currentPage)
