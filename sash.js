// Sash marquee: seamless constant-speed loop, as a Web Animation on transform.
// Fills to any width, keeps its phase on resize, stops when paused, away, off screen or with reduced motion.
;(() => {
  const band = document.querySelector('#start .sash')
  if (!band) return
  const track = band.querySelector('.track')
  const tpl = band.querySelector('template')
  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const SPEED = 49 // px/s
  // Steps 30 times a second on the same frames hero-fx.js draws, so the hero redraws once per step.
  const FPS = 30 // keep in step with FPS in hero-fx.js
  let anim = null, setW = 0, visible = true

  function measure() {
    const w = track.firstElementChild ? track.firstElementChild.getBoundingClientRect().width : 0
    if (!w) { track.append(tpl.content.cloneNode(true)); return requestAnimationFrame(measure) }
    const need = Math.ceil(band.clientWidth / w) + 2
    while (track.children.length < need) track.append(tpl.content.cloneNode(true))
    while (track.children.length > need) track.lastElementChild.remove()
    if (w === setW && anim) return
    // Keep the phase when the set width changes.
    const phase = anim ? (anim.currentTime % anim.effect.getTiming().duration) / anim.effect.getTiming().duration : 0
    anim?.cancel()
    setW = w
    const duration = (w / SPEED) * 1000
    anim = track.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-w}px,0,0)` }],
      { duration, iterations: Infinity, easing: `steps(${Math.max(1, Math.round((duration / 1000) * FPS))})` })
    anim.currentTime = phase * duration
    anim.ready.then(align)
    sync()
  }
  // Start on a slot of the shared 30 fps clock.
  function align() {
    if (anim && anim.playState === 'running' && anim.startTime != null)
      anim.startTime = Math.round(anim.startTime / (1000 / FPS)) * (1000 / FPS)
  }
  function sync() {
    if (!anim) return
    if (still.matches) { anim.pause(); anim.currentTime = 0; return }
    const stop = !visible || root.matches('.paused, .away')
    if (stop && anim.playState === 'running') anim.pause()
    else if (!stop && anim.playState !== 'running') { anim.play(); anim.ready.then(align) }
  }

  measure()
  new ResizeObserver(measure).observe(band)
  new ResizeObserver(measure).observe(track.firstElementChild)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() }).observe(band)
  new MutationObserver(sync).observe(root, { attributeFilter: ['class'] })
  still.addEventListener('change', sync)
})()
