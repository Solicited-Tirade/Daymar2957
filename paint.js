// Render once at poster resolution. Keep the brush texture stable across resizes.
const hero = document.querySelector('#start'),
  title = hero.querySelector('h1')
const poster = document.createElement('canvas')
poster.setAttribute('aria-hidden', 'true')
// Use fixed resolution tiers so resizing does not repaint on every pixel.
function posterWidth() {
  const pixels = innerWidth * devicePixelRatio
  return pixels <= 720 ? 960 : pixels <= 1200 ? 1440 : pixels <= 2400 ? 2400 : 3840
}
let requested, paintKey
const inkReady = document.fonts.load('700 200px Mohave', 'DAYMAR RALLY 2957')
function paintTitle() {
  const mobile = matchMedia('(max-width:950px)').matches
  const width = posterWidth()
  const key = [mobile, width].join('-')
  requested = key
  inkReady.then(() => {
    if (requested !== key || paintKey === key) return
    renderPaint(mobile, width)
    if (!poster.isConnected) title.append(poster)
    hero.dataset.paint = mobile ? 'mobile' : 'desktop'
    paintKey = key
  })
}
function renderPaint(mobile, width) {
  const wear = 0.52
  // Resolve fine paint marks before the browser applies the slant and rotation.
  const source = width < 2400 ? document.createElement('canvas') : poster
  source.width = Math.max(2400, width)
  source.height = (source.width * 5) / 12
  const c = source.getContext('2d')
  c.scale(source.width / 2400, source.width / 2400)
  c.textRendering = 'geometricPrecision'
  let state = 237
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647
  function swash(left, y, w, h, color) {
    c.save()
    c.fillStyle = color
    // Load the middle of the brush, taper the bristles at either edge.
    for (let i = 0; i < 1900; i++) {
      const f = rand(),
        py = y + f * h
      const rag = 1 + 4 * Math.abs(2 * f - 1) ** 6
      const a = left + rand() * rag * 32,
        b = left + w - rand() * rag * 55
      c.globalAlpha = 0.42 + 0.58 * rand()
      c.beginPath()
      c.moveTo(a, py)
      c.lineTo(b, py - 25 + rand() * 14)
      c.lineTo(b - rand() * 64, py - 22 + rand() * 12)
      c.lineTo(a + rand() * 30, py + rand() * 9)
      c.fill()
    }
    for (let i = 0; i < 780; i++) {
      const x = left + rand() * w,
        py = y + rand() * (h + 125) - 64
      c.globalAlpha = rand() * 0.8
      c.beginPath()
      c.ellipse(x, py, 1 + rand() ** 5 * 9, rand() * 4, -0.2, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
  }
  function type(word, x, y, w, h, color) {
    c.save()
    c.font = '700 400px Mohave'
    const m = c.measureText(word)
    c.translate(x, y)
    c.scale(
      w / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
      h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    )
    c.fillStyle = color
    c.fillText(word, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
    c.restore()
  }
  const white = '#fff6e6',
    red = getComputedStyle(hero).getPropertyValue('--red').trim()
  if (!mobile) {
    swash(32, 530, 2348, 398, red)
    type('DAYMAR', 110, 63, 2170, 415, white)
    type('RALLY', 100, 543, 610, 329, white)
    type('2957', 1725, 543, 546, 329, white)
  } else {
    swash(20, 64, 1795, 451, red)
    swash(60, 490, 1610, 448, red)
    type('DAYMAR', 122, 115, 1620, 355, white)
    type('RALLY', 115, 512, 960, 343, white)
    type('2957', 1120, 512, 471, 343, white)
  }
  c.save()
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 48000 * wear; i++) {
    const x = rand() * 2400,
      y = rand() * 1000
    c.globalAlpha = 0.18 + 0.82 * rand()
    const r = 0.5 + rand() ** 7 * 4
    c.fillRect(x, y, r, r * 0.81)
  }
  for (let i = 0; i < 5100 * wear; i++) {
    const x = rand() * 2400,
      y = rand() * 1000
    c.globalAlpha = 0.15 + 0.75 * rand()
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + rand() ** 3 * 215, y - rand() * 4)
    c.lineTo(x - 10, y + 1 + rand() * 3)
    c.fill()
  }
  c.restore()
  if (source !== poster) {
    poster.width = width
    poster.height = (width * 5) / 12
    const output = poster.getContext('2d')
    output.imageSmoothingEnabled = true
    output.imageSmoothingQuality = 'high'
    output.drawImage(source, 0, 0, poster.width, poster.height)
    source.width = 0
  }
}

paintTitle()
let resizeTimer
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(paintTitle, 120)
})
