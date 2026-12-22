import type { createHead } from './head'
import type { look as aimSlide, openSlide } from './slide'
import { SLIDE } from '../data/slide'

type Head = Awaited<ReturnType<typeof createHead>>
type Viewer = ReturnType<typeof openSlide>

/** What the specimen looks like when each note is in the middle of the screen. */
const HEAD = { shift: 0, lean: 0, peel: 0, slice: 0, yaw: -0.62, patient: 0, swelling: 0, rim: 0, core: 0, slide: 0, zoom: 0 }
const BRAIN = { ...HEAD, shift: 1, peel: 1, yaw: -0.95 }
// The cut moves back through one patient's tumor: 30, 22, then 16 mm in front of the middle of the head.
const INSIDE = { ...BRAIN, lean: 0.28, slice: 0.659, yaw: -0.36, patient: 1 }
const SWELLING = { ...INSIDE, swelling: 1 }
const RIM = { ...SWELLING, slice: 0.75, rim: 1 }
const CORE = { ...RIM, slice: 0.818, core: 1 }
const STEPS = {
  head: HEAD, brain: BRAIN, inside: INSIDE, swelling: SWELLING, rim: RIM, core: CORE,
  slide:  { ...CORE, slide: 1 },
  region: { ...CORE, slide: 1, zoom: 0.52 },
  cells:  { ...CORE, slide: 1, zoom: 1 },
}
type State = typeof STEPS.head & { spin: number }

const HEAD_MM = 251 // height of the head view at the depth of the head
const START = { x: 0.5, y: SLIDE.height / SLIDE.width / 2, w: 1.62 } // whole slide, in slide widths
const END = { x: 0.393, y: 0.7525, w: 0.082 } // a vessel among tumour nuclei

const stage = document.querySelector<HTMLElement>('.stage')!
const $ = <T extends HTMLElement>(s: string) => stage.querySelector<T>(s)!
const specimen = $('.specimen'), headBox = $('.head'), canvas = $<HTMLCanvasElement>('.head canvas'), field = $('.field')
const labels = [...stage.querySelectorAll<HTMLElement>('.labels li')], lines = [...stage.querySelectorAll<SVGPathElement>('.labels path')]
const notes = [...stage.querySelectorAll<HTMLElement>('.note')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')

const now: State = { ...STEPS.head, spin: 0 }
const turn = { yaw: 0, pitch: 0, at: 0 } // added by dragging, at this scroll position
const look = { yaw: 0, pitch: 0 } // added by the pointer passing by
let head: Head | undefined, viewer: Viewer | undefined, aim: typeof aimSlide | undefined
let patient = false, loadingPatient = false
let side = 0, frame = 0, last = 0, asked = 0, slow = 0
let quality = Math.min(devicePixelRatio, 1.5)
let settle: ReturnType<typeof setTimeout> | undefined

function goal(): typeof STEPS.head {
  const middle = innerHeight / 2
  const at = notes.map((n) => { const r = n.getBoundingClientRect(); return r.top + r.height / 2 })
  const step = (i: number) => STEPS[notes[i].dataset.step as keyof typeof STEPS]
  const next = at.findIndex((y) => y > middle)
  if (next === 0) return step(0)
  if (next < 0) return step(notes.length - 1)
  // Hold each state while its note is being read, and move in between.
  const f = (middle - at[next - 1]) / (at[next] - at[next - 1])
  const t = Math.min(Math.max((f - 0.12) / 0.7, 0), 1)
  const e = t * t * (3 - 2 * t)
  const a = step(next - 1), b = step(next)
  return Object.fromEntries(Object.keys(a).map((k) => [k, a[k as keyof typeof a] + (b[k as keyof typeof a] - a[k as keyof typeof a]) * e])) as typeof a
}

/** Sets a scale bar to a round length that fits. */
export function setScale(el: HTMLElement, micronsPerPx: number) {
  const max = 170 * micronsPerPx
  const p = 10 ** Math.floor(Math.log10(max))
  const um = [5, 2, 1].map((m) => m * p).find((v) => v <= max)!
  el.querySelector('i')!.style.width = `${um / micronsPerPx}px`
  el.querySelector('span')!.textContent = um >= 1e4 ? `${um / 1e4} cm` : um >= 1e3 ? `${um / 1e3} mm` : `${um} µm`
}

/** Draws a line from each label to its part of the tumor. */
function point() {
  const at = head!.pins(now.slice)
  const facing = Math.cos(now.yaw + turn.yaw * now.spin + look.yaw) // the cut can be dragged out of sight
  for (const [i, on] of [now.swelling, now.rim, now.core].entries()) {
    const seen = Math.min(Math.max(on * 3 - 2, 0), 1) * Math.min(Math.max(facing * 4 - 1, 0), 1)
    labels[i].style.opacity = lines[i].style.opacity = String(seen)
    if (!seen) continue
    const x = (labels[i].offsetLeft + labels[i].offsetWidth) / side * 100 + 1.2, y = (labels[i].offsetTop + labels[i].offsetHeight / 2) / side * 100
    const [px, py] = at[i].map((v) => v * 100)
    lines[i].setAttribute('d', `M${x} ${y}L${px} ${py}`)
  }
}

function paint(ratio: number, steps: number) {
  specimen.style.setProperty('--shift', now.shift.toFixed(4))
  const s = now.slide
  headBox.style.opacity = String(1 - Math.min(s * 1.8, 1))
  headBox.style.scale = String(1 - 0.25 * s)
  field.style.opacity = String(Math.max(s * 1.8 - 0.8, 0))
  field.style.scale = String(0.7 + 0.3 * s)

  let umPerPx = (HEAD_MM * 1000) / side / (1 + now.lean)
  if (s > 0.5) {
    const w = START.w * (END.w / START.w) ** now.zoom
    const k = (START.w - w) / (START.w - END.w)
    umPerPx = (w * SLIDE.width * SLIDE.micronsPerPixel) / (side * 0.9)
    if (viewer?.isOpen()) aim?.(viewer, START.x + (END.x - START.x) * k, START.y + (END.y - START.y) * k, w)
  }
  setScale($('.scale'), umPerPx)

  if (head && s < 0.56) {
    head.draw({ peel: now.peel, slice: now.slice, yaw: now.yaw + turn.yaw * now.spin + look.yaw, pitch: 0.13 + turn.pitch * now.spin + look.pitch, lean: now.lean, patient: now.patient, marks: [now.swelling, now.rim, now.core], steps }, Math.round(side * ratio))
    headBox.classList.add('live')
    point()
  }
}

function tick(time: number) {
  frame = 0
  const dt = last ? Math.min(time - last, 100) : 16
  last = time
  // The spin from dragging wears off as the page scrolls on, so each note shows what it describes.
  const to: State = { ...goal(), spin: Math.max(1 - Math.abs(scrollY - turn.at) / (innerHeight * 0.6), 0) }
  // The head stays until there is a slide to take its place.
  if (!viewer?.isOpen()) to.slide = to.zoom = 0
  // And the healthy template stays until there is a patient.
  if (!patient) to.patient = to.swelling = to.rim = to.core = 0
  const rate = calm.matches ? 1 : 1 - Math.exp(-dt / 110)
  let moving = false
  for (const k of Object.keys(now) as (keyof State)[]) {
    now[k] += (to[k] - now[k]) * rate
    if (Math.abs(to[k] - now[k]) > 0.0008) moving = true
    else now[k] = to[k]
  }
  // Render at lower resolution on machines that can't keep up, then sharpen once still. What counts is
  // how long this frame took to come, which also holds when single frames are drawn for a moving pointer.
  if (performance.now() - asked > 34) slow++
  else slow = Math.max(slow - 0.5, 0)
  if (slow > 4 && quality > 0.5) { quality *= 0.8; slow = 0 }
  paint(quality, 260)
  if (moving) return wake()
  last = 0
  clearTimeout(settle)
  settle = setTimeout(() => paint(Math.min(devicePixelRatio, 2, quality * 2), 520), 160)
}

function wake() {
  clearTimeout(settle)
  if (frame) return
  asked = performance.now()
  frame = requestAnimationFrame(tick)
}

async function loadPatient() {
  if (loadingPatient || !head) return
  loadingPatient = true
  try {
    await head.addPatient()
    patient = true
    wake()
  } catch {
    setTimeout(() => { loadingPatient = false }, 3000) // then the next scroll tries again
  }
}

let loadingSlide = false
async function loadSlide() {
  if (loadingSlide) return
  loadingSlide = true
  try {
    const slide = await import('./slide')
    aim = slide.look
    viewer = slide.openSlide($('.slide'), false)
    viewer.addOnceHandler('open', wake)
  } catch {
    setTimeout(() => { loadingSlide = false }, 3000) // then the next scroll tries again
  }
}

new ResizeObserver(() => { side = specimen.clientWidth; wake() }).observe(specimen)
addEventListener('scroll', () => {
  const r = stage.getBoundingClientRect()
  if (r.bottom < 0) return
  loadPatient()
  if (r.top < -innerHeight * 0.4) loadSlide()
  wake()
}, { passive: true })

specimen.addEventListener('pointerdown', (e) => {
  if (now.slide > 0.5) return
  specimen.setPointerCapture(e.pointerId)
  const from = { x: e.clientX, y: e.clientY, yaw: turn.yaw * now.spin, pitch: turn.pitch * now.spin }
  Object.assign(turn, { yaw: from.yaw, pitch: from.pitch, at: scrollY })
  now.spin = 1
  const move = (m: PointerEvent) => {
    const yaw = from.yaw + (m.clientX - from.x) * 0.008
    turn.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)) // under half a turn, so it unwinds the short way
    turn.pitch = Math.min(Math.max(from.pitch + (m.clientY - from.y) * 0.005, -0.5), 0.9)
    wake()
  }
  specimen.addEventListener('pointermove', move)
  const stop = () => specimen.removeEventListener('pointermove', move)
  specimen.addEventListener('pointerup', stop, { once: true })
  specimen.addEventListener('pointercancel', stop, { once: true })
})

// The head turns a little towards the pointer.
if (matchMedia('(hover: hover)').matches && !calm.matches) {
  stage.addEventListener('pointermove', (e) => {
    if (e.buttons || now.slide > 0.5) return
    look.yaw = (e.clientX / innerWidth - 0.5) * 0.3
    look.pitch = (e.clientY / innerHeight - 0.5) * 0.12
    wake()
  }, { passive: true })
}

// The nav repeats the name once the big one has scrolled away.
new IntersectionObserver(([e]) => document.querySelector('.nav')!.classList.toggle('named', !e.isIntersecting), { rootMargin: '-60px 0px 0px' }).observe($('h1'))

const dialog = document.querySelector<HTMLDialogElement>('.viewer')!
const status = dialog.querySelector('.viewer-status')!
let full: Viewer | undefined, opening = false
// Connected before the viewer has loaded, so that Close always works.
dialog.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (b?.dataset.zoom) { full?.viewport.zoomBy(Number(b.dataset.zoom)); full?.viewport.applyConstraints() }
  else if (b) dialog.close()
})
document.querySelector('#explore')!.addEventListener('click', async () => {
  dialog.showModal()
  if (full || opening) return
  opening = true
  status.textContent = 'Loading the slide…'
  try {
    const { openSlide } = await import('./slide')
    if (!dialog.open) return
    full = openSlide(dialog.querySelector('.viewer-slide')!, true)
    const bar = dialog.querySelector<HTMLElement>('.scale')!
    const update = () => setScale(bar, (SLIDE.width * SLIDE.micronsPerPixel) / (full!.viewport.getZoom(true) * dialog.clientWidth))
    full.addHandler('open', update)
    full.addHandler('animation', update)
    full.addHandler('resize', update)
    status.textContent = ''
  } catch {
    status.textContent = 'The slide didn’t load. Reload the page to try again.'
  } finally {
    opening = false
  }
})

// The page is complete with the still image. Load the renderer once it has settled, and only if someone gets to see it.
const start = async () => {
  try {
    const { createHead } = await import('./head')
    head = await createHead(canvas, wake)
    wake()
    if (scrollY) loadPatient() // reloaded halfway down the page
  } catch (e) {
    console.warn('The head stays a still image:', e)
  }
}
const near = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return
  near.disconnect()
  document.readyState === 'complete' ? start() : addEventListener('load', start, { once: true })
}, { rootMargin: '50%' })
near.observe(stage)
