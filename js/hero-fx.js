// Hero dust and speed lines, drawn on two reduced-resolution canvases in one 30 fps loop, in step with the sash.
// Dust is desktop only; speed lines run everywhere. Nothing draws with reduced motion, while paused or away,
// or when the hero is off screen.
;(() => {
  const hero = document.querySelector('#start')
  const dustBox = hero && hero.querySelector('.fx-dust')
  const lineBox = hero && hero.querySelector('.fx-lines')
  if (!dustBox || !lineBox) return

  const FPS = 30 // keep in step with FPS in sash.js
  const DUST = {
    count: 15, opacity: 0.68, size: 220, seconds: 2.6, grow: 3, driftX: -40, driftY: -2, // drift in vw and vh
    left: 55, top: 55, scale: 0.35, color: '#c9a77e', // spawn area from left% and top% to the far corner
    detail: 10, wisp: 0.1, shade: 0.3, rim: 0.3, rimColor: '#ff5a3a',
    groundHug: 2.5, heightFade: 0.6,
  }
  const HAZE = { count: 12, opacity: 0.22, band: 0.46, bandHeight: 22 } // far puffs, then the haze band along the ground
  const GRAINS = { count: 120, opacity: 0.3, size: 1 }
  const LINES = { count: 30, opacity: 0.55, length: 300, seconds: 1.6, angle: -6, red: 0.8, color: '#ffffff', scale: 0.5 }

  const root = document.documentElement
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const phone = matchMedia('(max-width: 950px)')
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
  const mix = (a, b, t) => {
    const A = hex(a), B = hex(b)
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
  }
  const easeOut = (u, e) => 1 - (1 - u) ** e
  const lerp = (a, b, t) => a + (b - a) * t
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })

  // Dust puffs: four lumpy fractal-noise sprites, lit from above with a rim color and darker cores.
  function puffs() {
    const N = 160, base = hex(DUST.color), rim = hex(DUST.rimColor), out = []
    for (let k = 0; k < 4; k++) {
      const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }
      const vn = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
        const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1)
        return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
      }
      const fbm = (x, y) => { let v = 0, amp = 0.5; for (let o = 0; o < 5; o++) { v += amp * vn(x, y); x *= 2.03; y *= 2.03; amp *= 0.5 } return v / 0.97 }
      const c = canvas(N, N), g = c.getContext('2d'), im = g.createImageData(N, N)
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N, n = fbm(u * DUST.detail + k * 9, v * DUST.detail), w = fbm(u * 2 + k * 3 + 5, v * 2)
        const d = Math.hypot(u - 0.5, v - 0.5) * 2 + (w - 0.5) * 0.7, fall = Math.max(0, 1 - d) ** 1.4
        const dens = Math.max(0, Math.min(1, (fall * (0.45 + n) - DUST.wisp * 0.35) / (1 - DUST.wisp * 0.35)))
        const lit = Math.max(0, Math.min(1, (1 - v) * 1.3 - dens * 0.7)) * DUST.rim
        const shade = 1 - DUST.shade * dens * 0.65, bright = 0.8 + 0.4 * n, j = (y * N + x) * 4
        for (let ch = 0; ch < 3; ch++) im.data[j + ch] = Math.min(255, base[ch] * shade * bright * (1 - lit) + rim[ch] * lit)
        im.data[j + 3] = 255 * dens ** 1.25
      }
      g.putImageData(im, 0, 0)
      // Shrink into a margin so puffs never touch the sprite edge.
      const b = canvas(N, N)
      b.getContext('2d').drawImage(c, N * 0.1, N * 0.1, N * 0.8, N * 0.8)
      out.push(b)
    }
    return out
  }
  // Soft round dot for grains; hard is the share of the radius that is solid.
  function dot(color, hard) {
    const c = canvas(32, 32), g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, color); gr.addColorStop(hard, color); gr.addColorStop(1, color + '00')
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32)
    return c
  }
  // Speed-line sprite: bright head on the left, fading to a tail.
  function streak(color) {
    const c = canvas(256, 4), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 0)
    gr.addColorStop(0, color); gr.addColorStop(1, color + '00')
    g.fillStyle = gr; g.fillRect(0, 0, 256, 4)
    return c
  }

  const dustCv = canvas(0, 0), lineCv = canvas(0, 0)
  dustBox.append(dustCv); lineBox.append(lineCv)
  let sprites = null // built on first use: phones never draw dust
  const grainColor = mix(DUST.color, DUST.rimColor, DUST.rim * 0.35)
  const dots = [dot(grainColor, 0.65), dot(grainColor, 0.1)]
  const red = getComputedStyle(hero).getPropertyValue('--red').trim() || '#aa0000'
  const streaks = [streak(LINES.color), streak(red)]
  let dust = null, lines = null

  // Lay out particles for the current hero size. Same seed every time, so a resize keeps the look.
  function layout() {
    let s = 31
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647
    const W = hero.clientWidth, H = hero.clientHeight
    const dx = (DUST.driftX * W) / 100, dy = (DUST.driftY * innerHeight) / 100
    // Spawn points lean toward the ground; higher ones are fainter.
    const spot = () => {
      const y = DUST.top + (100 - DUST.top) * r() ** (1 / DUST.groundHug), h = (y - DUST.top) / (100 - DUST.top)
      return [((DUST.left + r() * (100 - DUST.left)) / 100) * W, (y / 100) * H, 1 - DUST.heightFade * (1 - h)]
    }
    const parts = []
    // Far haze: big, soft and slow, drifting half as far (parallax).
    for (let i = 0; i < HAZE.count; i++) {
      const [x, y, f] = spot()
      parts.push({ k: 'p', img: i % 4, x, y, s: DUST.size * 2.6 * (0.7 + r() * 0.6), dx: dx * 0.5, dy: dy * 0.5,
        rot: (r() - 0.5) * 0.5, o: Math.min(1, HAZE.opacity * f), t: DUST.seconds * 1.8 * (0.8 + r() * 0.4), ph: r() })
    }
    // Mid billows.
    for (let i = 0; i < DUST.count; i++) {
      const [x, y, f] = spot()
      parts.push({ k: 'p', img: i % 4, x, y, s: DUST.size * (0.55 + r() * 0.9), dx, dy,
        rot: (r() - 0.5) * 0.7, o: Math.min(1, DUST.opacity * (0.6 + r() * 0.8) * f), t: DUST.seconds * (0.7 + r() * 0.6), ph: r() })
    }
    // Near grains: specks thrown faster and falling back; a few large out-of-focus ones.
    for (let i = 0; i < GRAINS.count; i++) {
      const [x, y, f] = spot(), big = r() < 0.08
      parts.push({ k: 'g', img: dots[big ? 1 : 0], x, y, s: GRAINS.size * (big ? 2.5 + r() * 2 : 0.5 + r()), dx: dx * 1.4, dy: dy * 0.5,
        fall: 20 + r() * 120, o: Math.min(1, GRAINS.opacity * (big ? 0.35 : 0.5 + r() * 0.5) * f), t: DUST.seconds * 0.55 * (0.6 + r() * 0.8), ph: r() })
    }
    // The dust canvas starts 30% of the hero above the spawn area and fades in over its top quarter,
    // so less of the hero repaints and the clipped haze has no edge.
    const top = Math.max(0, Math.min((DUST.top / 100 - 0.3) * H, H - (HAZE.bandHeight / 100) * H))
    dust = phone.matches ? null : { parts, bandH: (HAZE.bandHeight / 100) * H, W, H, top }
    dustCv.style.top = top + 'px'; dustCv.style.height = H - top + 'px'
    dustCv.width = dust ? Math.round(W * DUST.scale) : 0; dustCv.height = dust ? Math.round((H - top) * DUST.scale) : 0
    if (dust) {
      const g = dustCv.getContext('2d')
      dust.band = g.createLinearGradient(0, H, 0, H - dust.bandH)
      dust.band.addColorStop(0, DUST.color); dust.band.addColorStop(1, DUST.color + '00')
      dust.fade = g.createLinearGradient(0, 0, 0, dustCv.height / 4)
      dust.fade.addColorStop(0, '#000'); dust.fade.addColorStop(1, '#0000')
    }

    const ls = []
    for (let i = 0; i < LINES.count; i++)
      ls.push({ y: r() * H, len: LINES.length * (0.3 + r() * 1.1), t: LINES.seconds * (0.5 + r()),
        img: streaks[r() < LINES.red ? 1 : 0], o: Math.min(1, LINES.opacity * (0.25 + r() * 1.2)), ph: r() })
    lines = { ls, W }
    lineCv.style.top = '0px'; lineCv.style.height = H + 'px'
    lineCv.width = Math.round(W * LINES.scale); lineCv.height = Math.round(H * LINES.scale)
  }

  function clear() {
    for (const c of [lineCv, dustCv]) {
      const g = c.getContext('2d')
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height)
    }
  }

  const ang = (LINES.angle * Math.PI) / 180, cos = Math.cos(ang), sin = Math.sin(ang), k = LINES.scale
  let last = 0, visible = false, raf = 0
  function frame(now) {
    raf = requestAnimationFrame(frame)
    // Draw once per slot of a 30 fps clock counted from page start: the same slots the sash moves on.
    const slot = Math.floor(now / (1000 / FPS) + 0.1)
    if (slot === last) return
    last = slot
    draw(now)
  }
  function draw(now) {
    const t = now / 1000

    // Speed lines, right to left. A 1px line on the half-resolution canvas is one canvas pixel at half strength.
    const lg = lineCv.getContext('2d')
    lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, lineCv.width, lineCv.height)
    for (const l of lines.ls) {
      const u = (t / l.t + l.ph) % 1, a = u < 0.1 ? u / 0.1 : u > 0.9 ? (1 - u) / 0.1 : 1
      lg.globalAlpha = l.o * a * 0.5
      lg.setTransform(cos * k, sin * k, -sin * k, cos * k, 0, l.y * k)
      lg.drawImage(l.img, lerp(1.05, -0.3, u) * lines.W, -1, l.len, 2)
    }

    const d = dust
    if (!d) return
    sprites ??= puffs()
    const g = dustCv.getContext('2d')
    g.setTransform(DUST.scale, 0, 0, DUST.scale, 0, -d.top * DUST.scale); g.clearRect(0, d.top, d.W, d.H)
    g.globalAlpha = HAZE.band * (0.85 + 0.15 * Math.sin(t * 0.9)); g.fillStyle = d.band
    g.fillRect(0, d.H - d.bandH, d.W, d.bandH)
    for (const q of d.parts) {
      const u = (t / q.t + q.ph) % 1
      if (q.k == 'p') {
        const e = easeOut(u, 2.2), sz = q.s * lerp(0.4, DUST.grow, e)
        const a = u < 0.18 ? u / 0.18 : u < 0.55 ? lerp(1, 0.8, (u - 0.18) / 0.37) : lerp(0.8, 0, (u - 0.55) / 0.45)
        g.globalAlpha = q.o * a
        g.save(); g.translate(q.x + q.dx * e, q.y + q.dy * e); g.rotate(q.rot * e)
        g.drawImage(sprites[q.img], -sz / 2, -sz / 2, sz, sz); g.restore()
      } else {
        const e = easeOut(u, 2), a = u < 0.1 ? u / 0.1 : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3
        g.globalAlpha = q.o * a
        g.drawImage(q.img, q.x + q.dx * e - q.s / 2, q.y + q.dy * e + q.fall * e * e - q.s / 2, q.s, q.s)
      }
    }
    // Fade in over the top quarter.
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'
    g.fillStyle = d.fade; g.fillRect(0, 0, dustCv.width, dustCv.height / 4)
    g.globalCompositeOperation = 'source-over'
  }

  // Run the loop only while something can draw.
  function sync() {
    const run = visible && !document.hidden && !still.matches && !root.matches('.paused, .away')
    if (run && !raf) raf = requestAnimationFrame(frame)
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
  }
  // The -1px margin keeps a section that only touches the screen edge from counting as on screen.
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync() }, { rootMargin: '-1px 0px' }).observe(hero)
  new MutationObserver(sync).observe(root, { attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', sync)

  // Resizing clears the canvases, so redraw the still frame when paused.
  function relayout() {
    layout()
    if (visible && !raf && !still.matches) draw(performance.now())
  }
  layout()
  let rz
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(relayout, 150) }).observe(hero)
  still.addEventListener('change', () => { clear(); sync() })
  sync()
})()
