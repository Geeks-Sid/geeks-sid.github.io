// The timeline ships fully open. This closes the jobs that are still below the screen, opens each one
// as it is scrolled into view, and moves the marker on the rail to the year being read.
// With reduced motion the jobs stay open and fade in instead, so nothing on the page moves.
const root = document.querySelector<HTMLElement>('.time')!
const list = root.querySelector<HTMLElement>('.entries')!
const axis = root.querySelector<HTMLElement>('.axis')!
const year = root.querySelector<HTMLElement>('.mark b')!
const rows = [...list.children] as HTMLElement[]
const now = Number(root.dataset.now), first = Number(root.dataset.first)

const OPEN_AT = 0.76 // of the screen height
const READ_AT = 0.5
const waiting = new Set<HTMLDetailsElement>()
const topOf = (el: Element) => el.getBoundingClientRect().top

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

const jobs = [...list.querySelectorAll('details')]
for (const d of jobs) {
  if (topOf(d) < innerHeight * OPEN_AT) continue
  if (calm) d.classList.add('unread')
  else d.open = false
  waiting.add(d)
}
const reveal = (d: HTMLDetailsElement) => {
  waiting.delete(d)
  d.classList.remove('unread')
  d.open = true
}
root.classList.add('live')

/** Opens without animating, and keeps what is on screen where it is. */
function openQuietly(items: HTMLDetailsElement[]) {
  if (!items.length) return
  root.classList.add('still')
  const before = list.offsetHeight
  items.forEach(reveal)
  scrollBy({ top: list.offsetHeight - before, behavior: 'instant' })
  setTimeout(() => root.classList.remove('still'), 50)
}

let frame = 0
function update() {
  frame = 0
  openQuietly([...waiting].filter((d) => d.getBoundingClientRect().bottom < 0))
  // A job that is still opening will push the next one down, so allow for that before opening the next.
  let growth = 0
  for (const d of jobs) {
    if (waiting.has(d) && topOf(d) + growth < innerHeight * OPEN_AT) reveal(d)
    if (d.open) growth += [...d.children].reduce((sum, el) => sum + (el as HTMLElement).offsetHeight, 0) - d.offsetHeight
  }

  // Each entry's heading stands at the date it ended; the foot of the list is where it all began.
  const line = innerHeight * READ_AT
  const box = list.getBoundingClientRect()
  const stops = [...rows.map((r) => [topOf(r), Number(r.dataset.to)]), [box.bottom, first]]
  const next = stops.findIndex(([y]) => y > line)
  let t = next === 0 ? now : first
  if (next > 0) {
    const [y0, t0] = stops[next - 1], [y1, t1] = stops[next]
    t = t0 + ((t1 - t0) * (line - y0)) / (y1 - y0)
  }
  axis.style.setProperty('--at', ((now - t) / (now - first)).toFixed(4))
  list.style.setProperty('--read', Math.min(Math.max((line - box.top) / box.height, 0), 1).toFixed(4))
  year.textContent = String(Math.floor(t))
}
const wake = () => { frame ||= requestAnimationFrame(update) }

// Entries that open above the screen are compensated for here, so the browser must not do it as well.
document.body.style.setProperty('overflow-anchor', 'none')
addEventListener('scroll', wake, { passive: true })
new ResizeObserver(wake).observe(list)

// An entry the visitor has opened or closed is left the way they put it.
list.addEventListener('click', (e) => {
  const d = (e.target as HTMLElement).closest('summary')?.parentElement as HTMLDetailsElement | undefined
  if (!d) return
  waiting.delete(d)
  d.classList.remove('unread')
})

/** Scrolls to one entry. Everything above it is opened first, so the page does not shift on the way. */
function goTo(hash: string, behavior: ScrollBehavior) {
  const row = rows.find((r) => `#${r.id}` === hash)
  if (!row) return false
  root.classList.add('still')
  for (const d of waiting) if (rows.indexOf(d.parentElement!) <= rows.indexOf(row)) reveal(d)
  row.scrollIntoView({ behavior })
  setTimeout(() => root.classList.remove('still'), 50)
  return true
}
axis.addEventListener('click', (e) => {
  if (goTo((e.target as HTMLElement).closest('a')?.hash ?? '', calm ? 'instant' : 'smooth')) e.preventDefault()
})
addEventListener('load', () => goTo(location.hash, 'instant'))

export {}
