const root = document.documentElement,
  startTime = new Date('2027-01-23T16:00:00Z')
const timer = document.querySelector('[role=timer]'),
  button = document.querySelector('header > button')

let paused = false
// Away: the window is unfocused or the tab hidden. Motion stops (site.css and each script check .away)
// without touching the visitor's own pause. The countdown keeps ticking.
function syncAway() {
  root.classList.toggle('away', document.hidden || !document.hasFocus())
}
addEventListener('blur', syncAway)
addEventListener('focus', syncAway)
document.addEventListener('visibilitychange', syncAway)
root.classList.toggle('away', document.hidden)
const detectedZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
function zoneNameAtStart(timeZone) {
  return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'long' })
    .formatToParts(startTime)
    .find((part) => part.type === 'timeZoneName').value
}
function zoneCity(zone) {
  return zone.split('/').pop().replaceAll('_', ' ')
}
function updateRaceDate(timeZone) {
  const formatStart = (options) =>
    new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(startTime)
  const date = { weekday: 'short', day: 'numeric', month: 'short' }
  const clock = { hour: '2-digit', minute: '2-digit' }
  document.querySelector('#header-day').textContent = formatStart({ ...date, year: 'numeric' })
    .replace(',', '')
    .toUpperCase()
  document.querySelector('#race-weekday').textContent = formatStart({ weekday: 'long' })
  document.querySelector('#race-day').textContent = formatStart({ day: 'numeric' })
  document.querySelector('#zone-note').textContent =
    (timeZone === detectedZone ? 'Based on your browser’s time zone' : 'Based on your selected time zone') +
    ' · ' +
    zoneNameAtStart(timeZone)
  document.querySelector('#zone-label').textContent = zoneCity(timeZone)
  document.querySelector('.local time').textContent = formatStart({
    ...date,
    ...clock,
    timeZoneName: 'shortOffset',
  })
  document.querySelector('.local-clock').textContent = formatStart({
    ...date,
    ...clock,
    timeZoneName: 'short',
  })
}
updateRaceDate(detectedZone)
const dateBox = document.querySelector('.date'),
  trigger = dateBox.querySelector('button'),
  card = document.querySelector('#date-card')
function revealDate(open) {
  card.hidden = !open
  trigger.setAttribute('aria-expanded', String(open))
}
dateBox.onpointerenter = (e) => {
  if (e.pointerType === 'mouse') revealDate(true)
}
dateBox.onpointerleave = (e) => {
  if (e.pointerType === 'mouse' && !card.contains(document.activeElement)) revealDate(false)
}
trigger.onfocus = () => {
  if (trigger.matches(':focus-visible')) revealDate(true)
}
trigger.onclick = (e) => revealDate(e.pointerType === 'mouse' || e.detail === 0 || card.hidden)
dateBox.onfocusout = (e) => {
  if (!dateBox.contains(e.relatedTarget)) revealDate(false)
}
document.addEventListener('pointerdown', (e) => {
  if (!dateBox.contains(e.target)) revealDate(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !card.hidden) {
    if (card.contains(document.activeElement)) trigger.focus()
    revealDate(false)
  }
})
function tick() {
  clearTimeout(nextTick)
  if (paused) return
  const t = Math.max(0, Math.ceil((startTime - Date.now()) / 1000))
  timer.textContent = [Math.floor(t / 86400), Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(' : ')
  if (t > 0) nextTick = setTimeout(tick, 1000)
}
let nextTick
tick()
button.onclick = () => {
  paused = root.classList.toggle('paused')
  button.textContent = paused ? '▶' : 'Ⅱ'
  button.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' motion and countdown')
  tick()
}
const sections = [...document.querySelectorAll('section')],
  links = document.querySelectorAll('nav a')
const racing = document.querySelector('#race')
let active
function sync() {
  const index = sections.findLastIndex((section) => section.getBoundingClientRect().top <= innerHeight / 2)
  if (index === active || index < 0) return
  racing.classList.toggle('running', sections[index] === racing)
  revealDate(false)
  active = index
  links.forEach((a, i) => {
    if (i === index) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  })
  if (!paused) sections[index].classList.add('enter')
}
// Sections off screen pause their CSS animations (site.css).
// The -1px margin keeps a section that only touches the screen edge from counting as on screen.
const onscreen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) e.target.classList.toggle('onscreen', e.isIntersecting)
  },
  { rootMargin: '-1px 0px' },
)
sections.forEach((section) => onscreen.observe(section))
// Drop each preview once its image has loaded (the medic's would show through its glow).
for (const img of document.querySelectorAll('img.standin')) {
  const done = () => img.classList.remove('standin')
  const ready = () => img.decode().then(done, done)
  if (img.complete && img.naturalWidth) ready()
  else img.addEventListener('load', ready, { once: true })
}
addEventListener('scroll', sync, { passive: true })
addEventListener('resize', sync)
sync()
