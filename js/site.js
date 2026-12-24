const root = document.documentElement,
  startTime = new Date('2027-01-23T16:00:00Z'),
  liveHours = 8 // how long the page says "live" after the start
const timer = document.querySelector('.timer'),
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
  const local = formatStart({ ...date, ...clock, timeZoneName: 'short' })
  for (const el of document.querySelectorAll('.local-clock')) el.textContent = local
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
// data-phase on <html> is soon, live or over. site.css shows the matching .when-* text; sash.js swaps its banner.
const digits = document.querySelectorAll('.clock b')
function setPhase(phase) {
  if (root.dataset.phase === phase) return
  root.dataset.phase = phase
  if (phase !== 'soon') {
    timer.textContent = phase === 'live' ? 'Live now' : 'Finished'
  }
  root.dispatchEvent(new Event('phase'))
}
function tick() {
  clearTimeout(nextTick)
  if (paused) return
  const now = Date.now(),
    end = +startTime + liveHours * 3600000
  if (now >= startTime) {
    setPhase(now < end ? 'live' : 'over')
    if (now < end) nextTick = setTimeout(tick, Math.min(end - now, 60000))
    return
  }
  const t = Math.ceil((startTime - now) / 1000)
  const parts = [Math.floor(t / 86400), Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60].map((n) =>
    String(n).padStart(2, '0'),
  )
  timer.textContent = parts.join(' : ')
  digits.forEach((el, i) => (el.textContent = parts[i]))
  nextTick = setTimeout(tick, 1000)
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

// The Twitch player loads only when someone presses play. Twitch needs at least 400 x 300 and a web address,
// so smaller screens and local files follow the link to Twitch instead.
const player = document.querySelector('.player'),
  screenBox = player.querySelector('.screen')
player.querySelector('.play').onclick = (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return
  if (!location.hostname || screenBox.clientWidth < 400 || screenBox.clientHeight < 300) return
  e.preventDefault()
  const frame = document.createElement('iframe')
  frame.src =
    'https://player.twitch.tv/?' +
    new URLSearchParams({ channel: 'atmoesports', parent: location.hostname, autoplay: 'true', muted: 'false' })
  frame.allow = 'autoplay; fullscreen'
  frame.allowFullscreen = true
  frame.title = 'ATMO Esports live on Twitch'
  screenBox.replaceChildren(frame)
  root.classList.add('playing')
  frame.focus()
}
// Rescue's fire, smoke and lights load once the section is a screen away
const rescue = document.querySelector('#rescue')
new IntersectionObserver(
  ([entry], observer) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    for (const src of ['js/rescue-images.js', 'js/rescue-fx.js']) {
      const script = document.createElement('script')
      script.src = src
      script.async = false // keep this order
      document.body.append(script)
    }
  },
  { rootMargin: '100%' },
).observe(rescue)
// Medical heading: every line shows once, in random order, before any comes back
const reel = document.querySelector('.reel')
const lines = reel.children
const random = (n) => Math.floor(Math.random() * n)
// Shuffles all but the line in view. The next one up comes from the older half, so it isn't one just seen
const shuffle = () => {
  const rest = lines.length - 1
  for (let i = rest; i > 0; i--) reel.append(lines[1 + random(i === rest ? Math.ceil(i / 2) : i)])
}
let rolls = 0
shuffle()
// The roll stops on the new line until the lines are swapped. A looping animation can jump back first, which flashes the old line.
reel.addEventListener('animationend', () => {
  const step = ++rolls % lines.length
  // The last line of a round joins the next round anywhere but first
  reel.insertBefore(lines[0], step ? null : (lines[2 + random(lines.length - 1)] ?? null))
  if (step === lines.length - 1) shuffle()
  reel.getAnimations()[0].currentTime = 0
})
