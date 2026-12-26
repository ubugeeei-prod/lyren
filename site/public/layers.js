import {annotation} from './canvas.js'

// Four exploded plates. A camera projects (x, y, height) orthographically.
// Artwork stays in plate coordinates while the viewpoint and spacing change.
export function setupLayers(track) {
  const canvas = document.querySelector('#layers')
  const stages = [...document.querySelectorAll('#phases details')]
  if (!canvas || stages.length !== 4) return () => {}
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const caption = document.querySelector('#plate-caption')
  annotation(document.querySelector('#plate-name'),caption)
  const paper = '#f5f3eb'
  const { sin, cos, PI, min, max } = Math
  const clamp = (x, lo, hi) => min(hi, max(lo, x))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const size = 680
  const w = 195, h = 150
  const corner = 12
  const outline = [
    [-w + corner, -h], [w - corner, -h], [w, -h + corner], [w, h - corner],
    [w - corner, h], [-w + corner, h], [-w, h - corner], [-w, -h + corner]
  ]

  function path(points, close = false, target = new Path2D()) {
    for (let i = 0; i < points.length; i++) {
      if (i) target.lineTo(...points[i])
      else target.moveTo(...points[i])
    }
    if (close) target.closePath()
    return target
  }
  function dot(out, x, y, radius) {
    out.moveTo(x + radius, y)
    out.arc(x, y, radius, 0, 2 * PI)
  }

  // Etch the four masks once. Batch strokes by pen weight to keep the
  // precision of the traces when the canvas is resized for high-DPI screens.
  function artwork(index) {
    const border = path(outline, true)
    const dim = new Path2D(), fine = new Path2D(), strong = new Path2D()
    const pads = new Path2D(), metal = new Path2D(), cut = new Path2D()
    const inlay = new Path2D()
    const trace = (points, target = fine) => path(points, false, target)
    const box = (target, x, y, dx, dy) => target.rect(x - dx, y - dy, dx * 2, dy * 2)
    const inset = outline.map(([x, y]) => [x * .96, y * .95])
    path(inset, true, fine)
    path(outline.map(([x, y]) => [x * .94, y * .92]), true, dim)
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        const x = 171 * s, y = 126 * t
        dot(strong, x, y, 6)
        dot(fine, x, y, 10)
        dot(pads, x, y, 2.3)
        trace([[x - 13, y], [x + 13, y]], dim)
        trace([[x, y - 13], [x, y + 13]], dim)
      }
      for (let i = -17; i <= 17; i++) {
        const y = i * 5.5
        box(fine, 179 * s, y, 6, 1.4)
        if (i % 3 === 0) box(pads, 179 * s, y, 5, .8)
      }
      for (let i = -23; i <= 23; i++) {
        const x = i * 6.2
        box(fine, x, s * 134, 1.35, 5.5)
        if ((i + index) % 5 === 0) box(pads, x, s * 134, .9, 4.5)
      }
    }

    // The first mask carries the Lyren mark, the second a single die, the
    // third matching images, and the fourth a bank of independently wired tools.
    const chips = [
      [[0, 0, 65, 57]],
      [[0, 0, 91, 47]],
      [[-61, 0, 43, 53], [61, 0, 43, 53]],
      [[-85, -30, 32, 30], [0, -30, 32, 30], [85, -30, 32, 30],
       [-85, 45, 32, 26], [0, 45, 32, 26], [85, 45, 32, 26]]
    ][index]
    for (const sign of [-1, 1]) {
      const side = chips.at(-1)
      const dx = side[0] + side[2] + 4, dy = side[1] + side[3] + 4
      for (let i = -15; i <= 15; i++) {
        const y = i * 5.5
        const v = i * 2.75
        const mid = (dx + 171) / 2 + 1.8 * sin(index * 2)
        const a = mid - Math.abs(v) / 2, b = mid + Math.abs(v) / 2
        trace([[sign * dx, v], [sign * a, v], [sign * b, y], [sign * 171, y]], i % 5 ? fine : strong)
        dot(pads, sign * (b + 3), y, .8)
      }
      for (let i = -21; i <= 21; i++) {
        const x = i * 6.2, xx = i * (index === 0 ? 2.8 : 4.6)
        const v = Math.min(31, Math.abs(x - xx) * .65)
        const yy = 98 - v * .5
        trace([[xx, sign * dy], [xx, sign * yy], [x, sign * (yy + v)], [x, sign * 128]], i % 6 ? fine : strong)
        if (i % 3 === 1) dot(pads, x, sign * 118, 1.15)
      }
      for (const t of [-1, 1]) {
        for (let i = 0; i < 8; i++) {
          const x = 144 + 3.6 * i, y = 118 - 4.2 * i
          trace([[sign * 106, t * 56], [sign * x, t * y], [sign * x, t * (y + 5)]], dim)
          dot(fine, sign * x, t * (y + 7), 1.35)
        }
      }
    }
    for (const [x, y, a, b] of chips) {
      box(cut, x, y, a, b)
      box(strong, x, y, a, b)
      box(fine, x, y, a - 4, b - 4)
      box(metal, x, y, a - 8, b - 8)
      for (let i = -a + 8; i < a - 7; i += 4) {
        for (const side of [-1, 1]) box(strong, x + i, y + side * (b + 2.5), .55, 2.5)
      }
      if (!index) {
        const mark = [[-39, -34], [-15, -12], [26, -28], [33, 11], [-3, 36], [-15, -12], [33, 11]]
        trace(mark, inlay)
        for (const [u, v] of mark.slice(0, 5)) dot(inlay, u, v, 3.6)
      } else {
        for (let j = 0; j < 6; j++) {
          const xx = x - a + 13 + j % 3 * (a - 13) * 2 / 3
          const yy = y - b + 13 + Math.floor(j / 3) * (b - 13)
          inlay.rect(xx, yy, (a - 13) * 2 / 3 - 5, b - 18)
        }
      }
    }
    return { border, dim, fine, strong, pads, metal, cut, inlay }
  }
  const masks = stages.map((_, i) => artwork(i))

  let clock = 0, azimuth = -.57, tilt = .40
  let active = max(0, stages.findIndex(stage => stage.open))
  let weights = stages.map((_, i) => +(i === active))
  let initial = weights.slice()
  let progress = 1, visible = false, paused = false, drag = null
  let frame = 0, last = 0, scale = 1
  const faces = []

  function stroke(shape, color, width, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(shape)
    ctx.globalAlpha = 1
  }
  function fill(shape, color, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.fillStyle = color
    ctx.fill(shape)
    ctx.globalAlpha = 1
  }

  function pen(amount) {
    return 'rgb(' + [24 + 8 * amount, 40 + 39 * amount, 63 + 130 * amount]
      .map(value => Math.round(value)).join(',') + ')'
  }

  function draw() {
    const a = azimuth + .17 * sin(clock * .37)
    const c = cos(a), s = sin(a), v = sin(tilt), up = cos(tilt)
    const gap = 128
    const heights = weights.map((amount, i) => {
      let z = (1.5 - i) * gap
      for (let j = 0; j < 4; j++) z += Math.sign(j - i) * weights[j] * 18
      return z + 3 * sin(clock * 1.15 - .9 * i)
    })
    const zoom = min(1.13, 319 / (Math.abs(s) * w * v + Math.abs(c) * h * v + 219 * up))
    const project = (x, y, z) => [c * x - s * y, (s * x + c * y) * v - up * z]
    const origin = canvas.width / 2
    ctx.setTransform(scale * zoom, 0, 0, scale * zoom, origin, canvas.height / 2)
    ctx.clearRect(-420, -420, 840, 840)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    const ink = '#18283f', cobalt = '#204fc1'

    // Registration axes pass through the four corner pads.
    ctx.setLineDash([2, 4])
    for (const x of [-171, 171]) for (const y of [-126, 126]) {
      const p = project(x, y, 240), q = project(x, y, -240)
      stroke(path([p, q]), ink, .75, .55)
    }
    ctx.setLineDash([])
    for (let i = 3; i >= 0; i--) {
      const z = heights[i], strength = weights[i]
      const color = pen(strength)
      const mask = masks[i]
      const top = outline.map(([x, y]) => project(x, y, z))
      faces[i] = path(top, true)
      // Draw only the two or three exposed edges of each thin substrate.
      for (let j = 0; j < top.length; j++) {
        const p = top[j], q = top[(j + 1) % top.length]
        if (p[0] <= q[0]) continue
        const lowA = [p[0], p[1] + 6 * up], lowB = [q[0], q[1] + 6 * up]
        const edge = path([p, q, lowB, lowA], true)
        fill(edge, paper)
        fill(edge, color, .1 + strength * .18)
        stroke(edge, color, .85)
        const hatch = new Path2D()
        const count = Math.ceil((p[0] - q[0]) / 3)
        for (let k = 1; k < count; k++) {
          const t = k / count
          const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t
          hatch.moveTo(x, y)
          hatch.lineTo(x, y + 6 * up)
        }
        stroke(hatch, color, .72, .74)
      }
      ctx.save()
      ctx.transform(c, s * v, -s, c * v, 0, -z * up)
      fill(mask.border, paper)
      fill(mask.border, cobalt, strength * .09)
      stroke(mask.dim, color, .8, .48)
      stroke(mask.fine, color, 1.05, .66 + strength * .25)
      fill(mask.cut, paper)
      stroke(mask.strong, color, 1.38)
      fill(mask.pads, color)
      fill(mask.metal, color, .83 + strength * .16)
      stroke(mask.inlay, paper, i ? 1.35 : 3.35)
      ctx.restore()
      stroke(faces[i], color, 1.05 + strength * .65)

      // Each bank crosses between two plates as a bundle of cubic curves in 3D.
      if (i === 0) continue
      for (const side of [-1, 1]) {
        const shape = new Path2D(), pulses = new Path2D()
        const next = heights[i - 1]
        for (let k = -8; k <= 8; k++) {
          const x = side * 178, y = k * 5.5
          const reach = 88 + 22 * cos(k * .17 + clock * .72 + i)
          const offset = side * (35 + 21 * sin(clock * .58 + i)) + 12 * k
          const p = project(x, y, z)
          const b = project(x + side * reach, offset, z + 30)
          const d = project(x + side * reach, -offset, next - 30)
          const q = project(x, -y, next)
          shape.moveTo(...p)
          shape.bezierCurveTo(...b, ...d, ...q)
          if (k % 4 === 0) {
            const t = (clock * .24 + .057 * k + i * .26 + 2) % 1, r = 1 - t
            const point = p.map((u, j) => u * t ** 3 + 3 * b[j] * r * t * t + 3 * d[j] * r * r * t + q[j] * r ** 3)
            dot(pulses, ...point, 1.5)
          }
        }
        const intensity = strength + weights[i - 1]
        stroke(shape, pen(intensity), .64 + intensity * .2, .37 + intensity * .3)
        fill(pulses, cobalt, .84)
      }
    }
  }

  function resize() {
    const rect = canvas.getBoundingClientRect()
    const ratio = min(window.devicePixelRatio || 1, 2.5)
    canvas.width = max(1, Math.round(rect.width * ratio))
    canvas.height = max(1, Math.round(rect.height * ratio))
    scale = min(canvas.width, canvas.height) / size
    draw()
  }
  function select(index) {
    active = index
    caption.textContent = '0' + (index+1) + ' / ' + stages[index].querySelector('summary').textContent
    initial = weights.slice()
    progress = paused || motion.matches ? 1 : 0
    if (progress === 1) weights = stages.map((_, i) => +(i === active))
    draw()
    schedule()
  }
  function schedule() {
    if (!frame && visible && !document.hidden && !paused && !motion.matches) {
      frame = requestAnimationFrame(tick)
    }
  }
  function tick(now) {
    frame = 0
    if (!visible || document.hidden || paused || motion.matches) return
    if (now - last > 31 || !last) {
      const dt = last ? min(.06, (now - last) / 1000) : 0
      last = now
      if (!drag) clock += dt
      if (progress < 1) {
        progress = min(1, progress + dt / .65)
        const fraction = clamp(track(active, progress) - active, 0, 1)
        weights = initial.map((value, i) => value + (+(i === active) - value) * fraction)
      }
      if (!drag || progress < 1) draw()
    }
    schedule()
  }

  stages.forEach((stage, index) => stage.addEventListener('toggle', () => {
    if (!stage.open) return
    stages.forEach(other => { if (other !== stage) other.open = false })
    select(index)
  }))
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    drag = { x: event.clientX, y: event.clientY, a: azimuth, tilt, id: event.pointerId }
    canvas.setPointerCapture(event.pointerId)
    canvas.style.cursor = 'grabbing'
  })
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    azimuth = drag.a + dx * .008
    tilt = clamp(drag.tilt + dy * .004, .24, .60)
    draw()
  })
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return
    const box = canvas.getBoundingClientRect()
    if (Math.hypot(drag.x - event.clientX, drag.y - event.clientY) <= 5) {
      const x = (event.clientX - box.left) / box.width * canvas.width
      const y = (event.clientY - box.top) / box.height * canvas.height
      const i = faces.findIndex(face => ctx.isPointInPath(face, x, y))
      if (i >= 0) stages[i].open = true
    }
  })
  canvas.addEventListener('lostpointercapture', () => {
    drag = null
    canvas.style.cursor = 'grab'
  })
  motion.addEventListener('change', () => {
    if (motion.matches) select(active)
    else schedule()
  })
  document.addEventListener('visibilitychange', schedule)
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting
    last = 0
    schedule()
  }).observe(canvas)
  resize()
  return value => {
    paused = value
    if (paused && progress < 1) select(active)
    if (!paused) schedule()
  }
}
