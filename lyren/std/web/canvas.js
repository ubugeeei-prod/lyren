// Progressive HTML-in-Canvas for a non-interactive, accessible annotation.
// Keep the very same element in the document on older engines.
export function annotation(canvas, element) {
  const ctx = canvas.getContext('2d')
  if (!ctx?.drawElementImage || !canvas.requestPaint || !('onpaint' in canvas)) {
    return () => {}
  }
  const parent = element.parentNode
  const next = element.nextSibling
  let live = true
  function restore() {
    if (!live) return
    live = false
    canvas.onpaint = null
    canvas.removeAttribute('layoutsubtree')
    parent.insertBefore(element, next)
    canvas.hidden = true
    observer.disconnect()
  }
  const observer = new ResizeObserver(() => {
    if (!live) return
    const ratio = Math.min(2.5, devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(canvas.clientWidth*ratio))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight*ratio))
    canvas.requestPaint()
  })
  try {
    canvas.setAttribute('layoutsubtree','')
    canvas.append(element)
    canvas.hidden = false
    canvas.onpaint = () => {
      try {
        ctx.clearRect(0,0,canvas.width,canvas.height)
        ctx.drawElementImage(element,0,0,canvas.width,canvas.height)
      } catch { restore() }
    }
    observer.observe(canvas)
    canvas.requestPaint()
  } catch { restore() }
  return restore
}
