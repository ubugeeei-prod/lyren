import {setupLayers} from './layers.js'
import {createSky,buildGrid} from './strings.js'
import {ribbons} from './shader.js'

async function field() {
  const source = async url => {
    const response = await fetch(url)
    if (!response.ok) throw Error('Missing shader')
    return response.text()
  }
  const [vs,fs] = await Promise.all([source('/field.vert'),source('/field.frag')])
  return ribbons(document.createElement('canvas'),vs,fs)
}

const $ = id => document.getElementById(id)
const sky = $('sky')
const cover = sky.parentElement
const title = document.querySelector('.intro')
const explore = document.querySelector('.explore')
const replay = $('replay'), skip = $('skip'), pause = $('pause')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const ja = document.documentElement.lang === 'ja'
let seen = false
try { seen = sessionStorage.getItem('lyren-intro') === '1' } catch {}

// Sample the five easing channels once per page, then interpolate in time.
function tracks(bytes) {
  const table = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const value = (i,key) => table.getUint16(i*10+key*2,true)/1000
  return (fraction,key) => {
    const x = Math.min(1,Math.max(0,fraction))*100
    const i = Math.min(99,Math.floor(x))
    return value(i,key)*(1-x+i)+value(i+1,key)*(x-i)
  }
}

async function start() {
  const ready = field().catch(() => null)
  const response = await fetch('/content/motion.bin')
  if (!response.ok) throw Error('Missing motion tracks')
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length !== 1010) throw Error('Invalid motion tracks')
  const sample = tracks(bytes)
  const setLayersPaused = setupLayers((index,t) => index+sample(t,4))
  const context = sky.getContext('2d',{alpha:false})
  if (!context) return
  let gpu = null, lastGrid = null
  let time = seen || motion.matches || scrollY > 0 ? 3200 : 0
  let visible = true, paused = motion.matches, last = 0, frame = 0
  let targetX = 0, targetY = 0, x = 0, y = 0, paint
  function render() {
    const progress = Math.min(1,time/3200)
    const values = [0,1,2,3].map(k => sample(progress,k))
    const alpha = values[2]
    paint(values,.034+Math.max(0,time-3200)/24000,x,y)
    title.style.opacity = alpha
    title.style.transform = 'translateY('+ (1-alpha)*10 +'px)'
    title.inert = alpha < .5
    skip.hidden = progress >= 1
    replay.hidden = pause.hidden = explore.hidden = !skip.hidden
    if (!seen && progress >= 1) {
      seen = true
      try { sessionStorage.setItem('lyren-intro','1') } catch {}
    }
  }
  function schedule() {
    if (visible && !paused && !document.hidden && !frame) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = 0
    if (!visible || paused || document.hidden) return
    if (!last || now-last >= 31) {
      time += last ? Math.min(180,now-last) : 0
      last = now
      x += (targetX-x)*.083
      y += (targetY-y)*.083
      render()
      if (motion.matches && time >= 3200) setPaused(true)
    }
    schedule()
  }
  function resize() {
    const w = sky.clientWidth, h = sky.clientHeight
    if (!w || !h) return
    const ratio = Math.min(2,devicePixelRatio,Math.sqrt(4400000/(w*h)))
    const plate = document.createElement('canvas')
    plate.width = sky.width = Math.round(w*ratio)
    plate.height = sky.height = Math.round(h*ratio)
    context.setTransform(ratio,0,0,ratio,0,0)
    const compact = w <= 800
    if (lastGrid?.compact !== compact) {
      lastGrid = {compact, lines:buildGrid(compact)}
      gpu?.upload(lastGrid.lines)
    }
    paint = createSky(context,w,h,plate,gpu,lastGrid.lines)
    render()
  }
  function setPaused(value) {
    paused = value
    last = 0
    pause.classList.toggle('paused',paused)
    pause.textContent = paused ? (ja ? '再生' : 'Play') : (ja ? '一時停止' : 'Pause')
    setLayersPaused(paused)
    schedule()
  }
  function finish() {
    time = 3200
    render()
    if (motion.matches) setPaused(true)
  }
  cover.addEventListener('pointermove',e => {
    if (e.pointerType === 'touch') return
    targetX = e.clientX / sky.clientWidth * 2-1
    targetY = e.clientY / sky.clientHeight * 2-1
  })
  cover.addEventListener('pointerleave',() => { targetX = targetY = 0 })
  skip.onclick = finish
  pause.onclick = () => setPaused(!paused)
  replay.onclick = () => {
    time = 0
    render()
    setPaused(false)
  }
  document.addEventListener('keydown',e => {
    if (time < 3200 && (e.key === 'Escape' || (e.key === ' ' && e.target === document.body))) {
      e.preventDefault()
      finish()
    }
  })
  motion.addEventListener('change',() => {
    if (motion.matches) finish()
    setPaused(motion.matches)
  })
  document.addEventListener('visibilitychange',() => { last=0; schedule() })
  resize()
  ready.then(device => {
    if (!device) return
    if (lastGrid) device.upload(lastGrid.lines)
    gpu = device
    resize()
  })
  setPaused(paused)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    last = 0
    schedule()
  }).observe(sky)
  new ResizeObserver(resize).observe(sky)
}
// A failed table fetch or unsupported canvas leaves the static cover and links.
start().catch(() => {
  sky.hidden = true
  title.removeAttribute('style')
  title.inert = explore.hidden = false
  skip.hidden = replay.hidden = pause.hidden = true
})
