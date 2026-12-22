function wheelDust(canvas, race) {
  const ctx = canvas.getContext('2d')
  const v = {
    wisp: 28,
    mist: 32,
    distance: 146,
    lift: 72,
    spread: 63,
    count: 500,
    density: 58,
    size: 5,
  }
  let seed = 23,
    clock = 0,
    last = 0,
    frame
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const particles = Array.from({ length: v.count }, () => [random(), random(), random(), random(), random()])
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  // The canvas covers only the wake: x 100-900 and y 0-600 of the car's 800 x 450 units (site.css).
  const X = 100,
    W = 800,
    H = 600
  // Soft haze puffs drawn from two sprites instead of a new gradient per puff and frame.
  const puff = (from, to) => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d'),
      gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    gradient.addColorStop(0, from)
    gradient.addColorStop(1, to)
    g.fillStyle = gradient
    g.fillRect(0, 0, 128, 128)
    return c
  }
  const wake = puff('#ffcf97', '#ffcf9700'),
    haze = puff('#ffbd80', '#ffbc7900')
  function draw() {
    ctx.clearRect(X, 0, W, H)
    // The front right wheel is hidden, so only a little of its dust shows, between the rear wheels.
    trail(485, 226, 3, 0.7)
    trail(441, 414, 0)
    trail(638, 278, 1)
    trail(150, 253, 2)
    // A little of the far rear wake curls up behind the silhouette.
    ctx.save()
    ctx.translate(638, 278)
    for (let i = 0; i < 12; i++) {
      const t = (i / 12 + clock * 0.19) % 1
      const x = t * v.distance * 0.94,
        y = -t * (108 + v.lift) + Math.sin(t * 7) * 9
      const r = 22 + t * (26 + v.spread * 0.58)
      ctx.globalAlpha = v.wisp * v.mist * 0.000035 * Math.sin(Math.PI * t)
      ctx.drawImage(wake, x - r, y - r, r * 2, r * 2)
    }
    ctx.restore()
  }
  function trail(cx, cy, side, amount = 1) {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(amount, amount)
    const descent = v.distance * 0.55 - v.lift * (side === 2 ? 0.16 : 0.52)
    // Haze and grains leave the same tire contact patch.
    for (let i = 0; i < 9; i++) {
      const t = ((i / 9 + side * 0.39 + clock * 0.32) % 1) ** 1.55
      const r = 23 + t * (v.spread + 10)
      const x = t * v.distance * 0.86,
        y = descent * t * 0.86
      ctx.globalAlpha = amount * v.mist * 0.0045 * Math.sin(Math.PI * t) ** 0.65 * (1.5 - t)
      ctx.drawImage(haze, x - r, y - r, r * 2, r * 2)
    }
    ctx.fillStyle = '#ffd299'
    for (let i = side; i < v.count; i += 3 / amount ** 2) {
      const [offset, rate, a, b, c] = particles[i | 0]
      const t = (offset + clock * (0.31 + 0.45 * rate)) % 1
      const x = t * v.distance * (0.58 + 0.64 * a) + (c - 0.5) * 16
      const y = descent * t - v.lift * 0.4 * t * (1 - t) + (b - 0.5) * (9 + t * v.spread * 1.8)
      ctx.globalAlpha = v.density * 0.01 * (0.25 + 0.75 * c) * Math.sin(Math.PI * t) ** 0.48
      const r = (v.size / amount) * (0.055 + 0.23 * rate * rate)
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  function tick(now) {
    if (!last || now - last >= 32) {
      if (last) clock += Math.min(now - last, 100) / 1000
      last = now
      draw()
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    last = 0
    if (
      !document.hidden &&
      !reduce.matches &&
      race.classList.contains('running') &&
      !document.documentElement.matches('.paused, .away')
    )
      frame = requestAnimationFrame(tick)
  }
  const observer = new MutationObserver(sync)
  for (const node of [race, document.documentElement]) observer.observe(node, { attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', sync)
  reduce.addEventListener('change', sync)
  function size() {
    const scale = Math.min(2, (canvas.clientWidth * devicePixelRatio) / W)
    canvas.width = W * scale
    canvas.height = H * scale
    ctx.setTransform(scale, 0, 0, scale, -X * scale, 0)
    draw()
  }
  settled(canvas, size)
  sync()
}

// Run fn now, then again once each resize has settled.
function settled(element, fn) {
  let first = true,
    timer
  new ResizeObserver(() => {
    if (first) {
      first = false
      return fn()
    }
    clearTimeout(timer)
    timer = setTimeout(fn, 150)
  }).observe(element)
}

// Position the start of the fade midway between the rear tire contact patches.
function daymarTerrain(race) {
  const terrain = race.querySelector('.terrain'),
    car = race.querySelector('.car')
  const ridge = document.createElement('div')
  ridge.className = 'ridge'
  const surface = document.createElement('div')
  // Hidden until its fade mask is ready.
  surface.style.cssText = 'position:absolute;inset:0;opacity:0'
  surface.append(terrain.querySelector('.track'), ridge)
  terrain.append(surface)
  const groundDetail = document.createElement('canvas')
  groundDetail.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  ridge.append(groundDetail)
  const mask = document.createElement('canvas')
  mask.width = 720
  mask.height = 400
  const pen = mask.getContext('2d')
  let previous
  function render() {
    const ground = terrain.getBoundingClientRect(),
      box = car.getBoundingClientRect()
    const scale = ground.width / terrain.offsetWidth
    const y = (box.top - ground.top + (box.height * 346) / 450) / scale
    const length = (box.height * 0.44) / scale
    const radius = (box.width * 0.81) / scale
    const angle = (16 * Math.PI) / 180
    const w = terrain.offsetWidth,
      h = terrain.offsetHeight
    // In the direction of travel the ground climbs toward the front axle.
    // Soften the far edge of the quadratic silhouette into the dark sky.
    const key = [w, h, box.width, box.left - ground.left, y].join()
    if (key === previous) return
    previous = key
    const unit = box.width / 800 / scale
    const left = (box.left - ground.left) / scale,
      carTop = (box.top - ground.top) / scale
    drawSand(groundDetail, w, h, left, carTop, unit)
    const peak = left + (box.width * 0.525) / scale
    const top = y - length - (box.height * 0.24) / scale
    const bend = (0.82 * box.height) / scale
    pen.clearRect(0, 0, mask.width, mask.height)
    for (let i = 0; i < mask.width; i++) {
      const offset = (i * w) / mask.width - peak
      const edge = top + bend * (offset / radius) ** 2 * 0.56 - offset * Math.tan(angle) * 0.45
      const py = (edge * mask.height) / h
      const gradient = pen.createLinearGradient(0, py, 0, py + (length * mask.height) / h)
      gradient.addColorStop(0, 'transparent')
      gradient.addColorStop(0.25, 'rgba(0,0,0,.18)')
      gradient.addColorStop(0.68, 'rgba(0,0,0,.88)')
      gradient.addColorStop(1, 'black')
      pen.fillStyle = gradient
      pen.fillRect(i, 0, 1, mask.height)
    }
    const current = ++version
    mask.toBlob((blob) => {
      if (current !== version) return
      if (maskUrl) URL.revokeObjectURL(maskUrl)
      maskUrl = blob && URL.createObjectURL(blob)
      surface.style.maskImage = 'url(' + (maskUrl || mask.toDataURL()) + ')'
      surface.style.maskSize = '100% 100%'
      surface.style.opacity = ''
    })
  }
  let maskUrl,
    version = 0
  settled(terrain, render)
  settled(car, render)
  settled(race.querySelector('.story'), render) // on narrow screens the card's height moves the car
}

// Draw ruts in the ground plane, along the axle-to-axle direction.
function drawSand(canvas, w, h, left, top, unit) {
  const scale = Math.min(2, 2200 / w)
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d')
  c.scale(scale, scale)

  let seed = 715
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Low-contrast windblown sand. Generate once per size, never per frame.
  const grain = document.createElement('canvas')
  for (const n of [8, 22, 52, 128, 320, 780]) {
    grain.width = n
    grain.height = Math.ceil(((n * h) / w) * 1.7)
    const g = grain.getContext('2d')
    const data = g.createImageData(grain.width, grain.height)
    for (let i = 0; i < data.data.length; i += 4) {
      const shade = rand() * 255
      data.data[i] = data.data[i + 1] = data.data[i + 2] = shade
      data.data[i + 3] = 255
    }
    g.putImageData(data, 0, 0)
    c.globalAlpha = n < 50 ? 0.13 : 0.07
    c.drawImage(grain, 0, 0, w, h)
  }
  c.globalAlpha = 1
  c.translate(left, top)
  c.scale(unit, unit)
  for (const [x, y] of [
    [441, 414],
    [638, 278],
  ]) {
    c.save()
    // Project travel along the visible wheelbase, width along the rear axle.
    const wheelbase = 441 - 150
    const runSlope = (414 - 253) / wheelbase
    const axleSlope = (414 - 278) / (638 - 441)
    c.transform(1, runSlope, -0.82, 0.82 * axleSlope, x, y)
    const rut = c.createLinearGradient(0, -41, 0, 41)
    for (const [p, k] of [
      [0, '#ffe0a800'],
      [0.06, '#f8cd9521'],
      [0.15, '#4d271f45'],
      [0.5, '#532e2225'],
      [0.87, '#4d271f45'],
      [0.95, '#ffd69718'],
      [1, '#ffd69700'],
    ])
      rut.addColorStop(p, k)
    c.fillStyle = rut
    c.fillRect(-wheelbase, -41, wheelbase + 465, 82)
    // Rear view: about 164 units of repeat per 360 across the tire.
    // Project the center plate and the two offset shoulders separately.
    const pitch = 32
    const center = new Path2D(
      'M-75 0 H-39 V11 H39 V0 H75 L147 161 L77 166 L51 106 L-51 106 L-77 166 L-147 161 Z',
    )
    const wing = new Path2D('M75 0 L141 -5 L184 87 L165 116 L127 116 Z')
    const lip = new Path2D('M-76 165 L-51 106 L51 106 L76 165')
    const seam = new Path2D('M39 0 H75 L141 -5 L184 87 L165 116 L127 116 M75 0 L147 161 M39 0 V11 H0')
    // Start under the front contact patch and run continuously past the rear.
    c.beginPath()
    c.rect(-wheelbase, -42, wheelbase + 465, 84)
    c.clip()
    for (let i = -40 - 8 * pitch; i < 460; i += pitch) {
      c.save()
      c.translate(i, rand() * 1.4 - 0.7)
      // Rear-facing tread rolls upward. The lower edge in the reference
      // touched the sand more recently, so it belongs nearer the buggy.
      c.transform(0, -68 / 360, -pitch / 164, 0, pitch, 0)
      c.globalAlpha = (0.76 + rand() * 0.18) * Math.max(0.18, 1 - Math.max(0, i) / 430)
      c.fillStyle = '#381e13ae'
      c.fill(center)
      c.lineWidth = 6
      c.strokeStyle = '#31180688'
      c.stroke(lip)
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        c.fillStyle = '#40231389'
        c.fill(wing)
        c.strokeStyle = '#2f160d63'
        c.stroke(seam)
        // Recesses leave small islands of uncompressed sand on each side of the step.
        c.beginPath()
        c.roundRect(44, 5, 9, 19, 3)
        c.moveTo(83, 10)
        c.arc(78, 10, 5, 0, Math.PI * 2)
        c.fillStyle = '#edc18b87'
        c.fill()
        c.fillStyle = '#ffe1af5c'
        c.fill(new Path2D('M77 2 L143 157 L132 156 L71 3 Z'))
        c.restore()
      }
      c.translate(0, 6)
      c.strokeStyle = '#ffda9b88'
      c.stroke(lip)
      for (let j = 0; j < 230; j++) {
        const side = rand() < 0.5 ? -1 : 1
        c.fillStyle = rand() < 0.5 ? '#ffe5b746' : '#441e1452'
        c.fillRect(
          side * (j % 2 ? 125 + rand() * 63 : rand() * 155),
          rand() * 164,
          3 + rand() * 8,
          2 + rand() * 7,
        )
      }
      c.restore()
    }
    c.restore()
  }
  for (let i = 0; i < 38000; i++) {
    const x = rand() * 1300 - 350,
      y = rand() * 640 + 30
    const r = (0.24 + Math.pow(rand(), 8) * 1.2) * Math.min(1.5, y / 330)
    c.fillStyle = rand() > 0.46 ? '#40241744' : '#ffe6b94d'
    c.fillRect(x, y, r, r * 0.54)
  }
  // Soften the detail once, here, rather than with a CSS filter the browser re-applies.
  if ('filter' in c) {
    const copy = document.createElement('canvas')
    copy.width = canvas.width
    copy.height = canvas.height
    copy.getContext('2d').drawImage(canvas, 0, 0)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.filter = 'blur(' + 0.45 * scale + 'px)'
    c.drawImage(copy, 0, 0)
    c.filter = 'none'
    copy.width = 0
  } else canvas.style.filter = 'blur(0.45px)'
}

// Prepare the race section after the page has loaded, or sooner if it comes within a screen.
const raceSection = document.querySelector('#race')
function prepareRace() {
  if (raceSection.classList.contains('ready')) return
  near.disconnect()
  raceSection.classList.add('ready')
  wheelDust(raceSection.querySelector('.drift'), raceSection)
  daymarTerrain(raceSection)
}
const near = new IntersectionObserver(([e]) => e.isIntersecting && prepareRace(), { rootMargin: '99% 0px' })
near.observe(raceSection)
const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200))
if (document.readyState === 'complete') idle(prepareRace, { timeout: 2000 })
else addEventListener('load', () => idle(prepareRace, { timeout: 2000 }), { once: true })
