import { createClient } from '/client.js'

export function attachTabs(app, box) {
  const [list, ...panels] = box.children
  const buttons = [...list.children]
  const current = app.signal(0)
  list.setAttribute('role', 'tablist')
  buttons.forEach((button, i) => {
    const panel = panels[i]
    panel.setAttribute('role', 'tabpanel')
    panel.tabIndex = 0
    button.setAttribute('role', 'tab')
    app.attr(button, 'aria-selected', () => current.get() === i)
    app.prop(button, 'tabIndex', () => current.get() === i ? 0 : -1)
    app.prop(panel, 'hidden', () => current.get() !== i)
    app.on(button, 'click', () => current.set(i))
    app.on(button, 'keydown', event => {
      const n = buttons.length
      const move = { ArrowLeft: (i+n-1)%n, ArrowRight: (i+1)%n, Home: 0, End: n-1 }
      if (!Object.hasOwn(move, event.key)) return
      event.preventDefault()
      current.set(move[event.key])
      buttons[current.get()].focus()
    })
  })
}

export function attachDialog(app, button) {
  const dialog = document.getElementById(button.getAttribute('aria-controls'))
  if (button.commandForElement !== dialog || button.command !== 'show-modal') {
    app.on(button, 'click', () => dialog.showModal())
  }
  app.on(dialog, 'close', () => button.focus())
}

export function attachField(app, block) {
  const form = block.closest('form')
  const input = form.elements.namedItem(block.dataset.lyrenField)
  const status = document.getElementById(input.getAttribute('aria-describedby'))
  const labels = new Map()
  const rules = Array.from(block.content.children, row => {
    const {rule, limit} = row.dataset
    labels.set(rule, row.textContent)
    return { [rule]: limit === undefined ? true : Number(limit) }
  })
  const field = app.field(input, rules)
  app.attr(input, 'aria-invalid', () => field.error.get() !== null)
  app.text(status, () => field.touched.get()
    ? labels.get(field.error.get()) ?? block.dataset.ok : '')
  app.on(form, 'submit', event => {
    event.preventDefault()
    if (!field.check()) input.focus()
  })
}

function copyButton(button) {
  const ready = button.textContent
  const url = button.parentElement.querySelector('a').href
  let timer
  button.onclick = async () => {
    clearTimeout(timer)
    button.disabled = true
    try {
      const response = await fetch(url, { redirect: 'error' })
      if (!response.ok) throw Error('Download failed')
      const source = await response.text()
      if (!source.startsWith('let ui_') && !source.startsWith('//')) {
        throw Error('Unexpected response')
      }
      await navigator.clipboard.writeText(source)
      button.textContent = gallery.dataset.copied
    } catch {
      button.textContent = gallery.dataset.download
    } finally {
      button.disabled = false
      timer = setTimeout(() => { button.textContent = ready }, 2300)
    }
  }
}

async function mount() {
  const app = await createClient()
  app.bind(document)
  for (const tabs of document.querySelectorAll('.ly-tabs')) attachTabs(app, tabs)
  for (const button of document.querySelectorAll('.ly-open')) attachDialog(app, button)
  for (const block of gallery.querySelectorAll('template[data-lyren-field]')) attachField(app, block)
  window.addEventListener('pagehide', event => {
    if (!event.persisted) app.dispose()
  })
}

const gallery = document.querySelector('.ui-page')
if (gallery) {
  for (const button of document.querySelectorAll('[data-copy]')) copyButton(button)
  mount().catch(() => {
    gallery.querySelector('.ui-intro [role=alert]').hidden = false
  })
}
