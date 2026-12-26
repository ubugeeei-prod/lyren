import { createClient } from '/client.js'

const ja = document.documentElement.lang === 'ja'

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
  app.on(button, 'click', () => dialog.showModal())
  app.on(dialog, 'close', () => button.focus())
}

function project(app, form) {
  const input = form.elements.project
  const field = app.field(input, [{ required: true }, { min: 3 }, { max: 32 },
    { slug: true }])
  const labels = ja ? {
    required: '名前を入力してください。',
    min: '3 バイト以上で入力してください。',
    max: '32 バイト以内で入力してください。',
    slug: '英小文字と数字を使い、単語をハイフンで区切ります。',
    ok: 'この名前は正しい形式です。'
  } : {
    required: 'Enter a name.',
    min: 'Use at least 3 bytes.',
    max: 'Use at most 32 bytes.',
    slug: 'Use a–z and 0–9. Separate words with a single hyphen.',
    ok: 'Valid project name.'
  }
  app.attr(input, 'aria-invalid', () => field.error.get() !== null)
  app.text(form.querySelector('[role=status]'), () =>
    field.touched.get() ? labels[field.error.get() ?? 'ok'] : '')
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
      button.textContent = ja ? 'コピーしました' : 'Copied'
    } catch {
      button.textContent = ja ? '左のリンクで保存' : 'Use download link'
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
  project(app, document.getElementById('slug-demo'))
  window.addEventListener('pagehide', event => {
    if (!event.persisted) app.dispose()
  })
}

if (document.querySelector('.ui-page')) {
  for (const button of document.querySelectorAll('[data-copy]')) copyButton(button)
  mount().catch(() => {
    const notice = document.createElement('p')
    notice.setAttribute('role', 'alert')
    notice.textContent = ja ? '操作デモを起動できませんでした。' :
      'Interactive examples could not start.'
    document.querySelector('.ui-intro').append(notice)
  })
}
