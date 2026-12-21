// Only the active city advances. Decode offscreen before changing the two visible layers.
function createGallery(backdrop, reduced) {
  const layer = document.createElement('div')
  layer.className = 'city-scenes'
  layer.ariaHidden = 'true'
  const photos = document.createElement('div')
  photos.className = 'city-photos'
  layer.append(photos)
  backdrop.prepend(layer)

  const lastPhoto = new Map()
  let city,
    timer,
    revision = 0,
    fade
  const moving = () => !paused && !root.matches('.away') && !reduced.matches && !document.hidden

  function display(image, code, index) {
    // If the pointer moves mid-fade, keep the more visible shot underneath.
    if (fade) {
      const keep = fade.effect.getComputedTiming().progress >= 0.5 ? photos.lastChild : photos.firstChild
      fade.cancel()
      for (const child of [...photos.children]) if (child !== keep) child.remove()
      fade = null
    }
    const previous = photos.lastChild
    if (previous?.firstChild.src === image.src) return
    const frame = document.createElement('figure')
    frame.dataset.code = code
    frame.dataset.photo = index
    frame.append(image)
    photos.append(frame)
    lastPhoto.set(code, index)
    if (!moving()) {
      previous?.remove()
      return
    }
    const duration = previous?.dataset.code === code ? 2000 : 850
    fade = frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-in-out' })
    fade.onfinish = (event) => {
      if (event.target !== fade) return
      previous?.remove()
      fade = null
    }
  }

  async function show(index, token, attempts = 0) {
    const code = city
    const image = new Image()
    image.alt = ''
    image.src = 'assets/cities/' + code + (index === 1 ? '' : '-' + index) + '.webp'
    try {
      await image.decode()
    } catch {
      if (token === revision && attempts < 3) show((index % 4) + 1, token, attempts + 1)
      return
    }
    if (token !== revision) return
    display(image, code, index)
    if (moving()) timer = setTimeout(() => show((index % 4) + 1, token), 13000)
  }

  function refresh() {
    clearTimeout(timer)
    revision++
    if (!moving()) fade?.finish()
    if (!city) {
      fade?.cancel()
      fade = null
      photos.replaceChildren()
    } else if (!document.hidden) {
      show(lastPhoto.get(city) || 1, revision)
    }
  }
  new MutationObserver(refresh).observe(root, { attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', refresh)
  reduced.addEventListener('change', refresh)
  return (code) => {
    if (city === code) return
    city = code
    refresh()
  }
}

// Compare wall times on race day, including the date change east of UTC.
function raceMinutes(zone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(startTime)
  const value = (type) => Number(parts.find((part) => part.type === type).value)
  return value('day') * 1440 + value('hour') * 60 + value('minute')
}

function setupCities(board) {
  const list = board.querySelector('.city-list')
  const rows = [...list.children]
  const minutes = new Map(rows.map((row) => [row, raceMinutes(row.dataset.zone)]))
  let cities = [],
    suggestion,
    ranked
  function rankCities(zone) {
    const local = raceMinutes(zone)
    const distance = (row) => Math.abs(minutes.get(row) - local)
    ranked = [...rows].sort((a, b) => distance(a) - distance(b))
    suggestion = ranked[0]
    for (const row of rows) {
      row.classList.toggle('suggested', row === suggestion)
      if (row === suggestion) row.setAttribute('aria-description', 'Closest time to your time zone')
      else row.removeAttribute('aria-description')
    }
  }

  // Include the three nearest clocks. Use the remaining
  // space for other regions, then fill any extra slots by time difference.
  function fitCities() {
    const height = list.firstElementChild.offsetHeight
    if (!height) return
    const stacked = matchMedia('(max-width:950px)').matches
    const reserve = stacked ? 145 + backdrop.querySelector('.story').offsetHeight + 18 : 130
    const available = innerHeight - reserve - 90 - (board.offsetHeight - list.offsetHeight)
    const capacity = Math.min(10, Math.max(6, Math.floor(available / height)))
    const next = ranked.slice(0, 3)
    for (const row of ranked) {
      if (next.length === capacity) break
      if (!next.some((item) => item.dataset.region === row.dataset.region)) next.push(row)
    }
    for (const row of ranked) {
      if (next.length === capacity) break
      if (!next.includes(row)) next.push(row)
    }
    // Display by local race date and time, including the rollover into Sunday.
    next.sort((a, b) => minutes.get(a) - minutes.get(b))
    if (next.length === cities.length && next.every((row, i) => row === cities[i])) return
    const restoreFocus = focused
    hovered = focused = null
    cities = next
    list.replaceChildren(...cities)
    if (restoreFocus)
      (cities.includes(restoreFocus) ? restoreFocus : suggestion).focus({ preventScroll: true })
    sync()
  }
  const backdrop = board.closest('#times')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const showCity = createGallery(backdrop, reduced)
  function light(row) {
    for (const item of cities) item.classList.toggle('lit', item === row)
    showCity(row?.dataset.code)
  }
  for (const row of rows) {
    const clock = row.querySelector('strong')
    const code = row.querySelector('b')
    row.dataset.code = code.textContent.toLowerCase()
    row.setAttribute(
      'aria-label',
      'Add Daymar Rally to calendar, ' + Array.from(row.children, (el) => el.textContent).join(' '),
    )
    row
      .querySelector('small')
      .insertAdjacentHTML(
        'afterend',
        '<span class="calendar-link" aria-hidden="true">Add to calendar&nbsp;+</span>',
      )
    code.insertAdjacentHTML('afterend', '<span class="separator" aria-hidden="true"></span>')
    row.insertAdjacentHTML('beforeend', '<span class="brush" aria-hidden="true"></span>')
    clock.innerHTML = [...clock.textContent]
      .map(
        (n, i) =>
          `<i${n === ':' ? ' class="sep"' : ''} style="--n:${i}"><span data-glyph="${n}">${n}</span></i>`,
      )
      .join('')
    row.onpointerenter = (event) => {
      if (event.pointerType === 'mouse') {
        hovered = row
        sync()
      }
    }
    row.onpointerleave = () => {
      if (hovered === row) {
        hovered = null
        sync()
      }
    }
    row.onclick = () => {
      if (document.activeElement !== row) row.focus({ preventScroll: true })
    }
    row.onfocus = () => {
      hovered = null
      focused = row
      sync()
    }
    row.onblur = () => {
      focused = null
      sync()
    }
    row.onkeydown = (event) => {
      if (event.key === 'Escape') {
        focused = hovered = null
        sync()
      }
    }
  }

  let hovered, focused
  let visible = false
  function sync() {
    const fallback = reduced.matches ? null : suggestion
    light(visible ? hovered || focused || fallback : null)
  }
  rankCities(detectedZone)
  fitCities()
  const sizing = new ResizeObserver(fitCities)
  sizing.observe(board)
  sizing.observe(backdrop.querySelector('.story'))
  window.addEventListener('resize', fitCities)
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.25
      sync()
    },
    { threshold: 0.25 },
  ).observe(board)
  // Fetch the suggested city's first photo while the section is still a screen away.
  const early = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      early.disconnect()
      if (!reduced.matches) new Image().src = 'assets/cities/' + suggestion.dataset.code + '.webp'
    },
    { rootMargin: '100% 0px' },
  )
  early.observe(board)
  reduced.addEventListener('change', sync)
  setupZonePicker(rows, (zone) => {
    updateRaceDate(zone)
    rankCities(zone)
    fitCities()
    sync()
  })
}
setupCities(document.querySelector('.board'))
