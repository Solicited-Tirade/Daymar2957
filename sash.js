// Sash marquee: seamless constant-speed loop.
// Fills to any width, keeps its phase on resize, honors pause and reduced motion.
;(() => {
  const band = document.querySelector("#start .sash")
  if (!band) return
  const track = band.querySelector('.track')
  const tpl = band.querySelector('template')
  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const SPEED = 49 // px/s
  let setW = 0, x = 0, last = 0, visible = true

  function measure() {
    const first = track.firstElementChild
    const w = first ? first.getBoundingClientRect().width : 0
    if (w && setW) x = (x / setW) * w // keep phase when the set width changes
    setW = w
    const need = Math.ceil(band.clientWidth / Math.max(setW, 1)) + 2
    while (track.children.length < need) track.append(tpl.content.cloneNode(true))
    while (track.children.length > need) track.lastElementChild.remove()
    if (!setW) { track.append(tpl.content.cloneNode(true)); requestAnimationFrame(measure) }
  }
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (!visible || root.classList.contains('paused') || still.matches || !setW) return
    x -= SPEED * dt
    while (x <= -setW) x += setW
    track.style.transform = `translate3d(${x}px,0,0)`
  }
  new ResizeObserver(measure).observe(band)
  measure()
  new ResizeObserver(measure).observe(track.firstElementChild)
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(band)
  still.addEventListener('change', () => { x = 0; track.style.transform = '' })
  requestAnimationFrame(t => { last = t; frame(t) })
})()
