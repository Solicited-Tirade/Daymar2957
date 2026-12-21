// Five silhouettes in the team photograph's 1000-unit coordinate space.
// The rear pass is cut away before the sparse foreground pass is drawn.
const teamMask = new Path2D(`
M312 205Q314 186 344 195L353 205 350 219 367 222 380 251 385 284 363 317 367 364 362 393 370 418 364 473 327 475 325 465 293 473 295 463 313 449 310 392 298 369 305 308 301 248 317 234Z
M396 193Q400 172 432 181L443 192 441 209 455 210 472 253 473 288 455 319 462 366 455 389 461 422 454 476 414 481 413 471 386 477 387 467 407 452 403 392 393 373 399 301 389 243 403 227Z
M489 159Q497 133 529 146L539 156 536 175 552 177 573 204 581 250 557 293 561 363 556 388 568 409 562 486 520 489 518 479 477 484 478 474 499 456 493 386 479 362 484 247 477 235 477 207 497 192Z
M596 122Q602 96 640 107L652 120 648 141 665 141 687 159 706 219 682 264 686 350 680 387 695 413 691 500 648 501 646 491 586 496 589 483 608 466 603 376 585 356 590 246 578 213 583 178 605 158Z
M721 78Q730 47 771 60L786 74 784 99 802 97 827 115 847 140 855 199 821 245 834 315 833 347 847 412 846 513 798 512 804 491 800 435 779 365 770 348 781 427 777 503 714 505 719 489 739 474 734 395 710 337 710 268 717 220 696 185 706 145 730 120Z`)
function medicalDust(section) {
  const canvas = document.createElement('canvas')
  canvas.className = 'medical-dust'
  canvas.setAttribute('aria-hidden', 'true')
  section.append(canvas)
  const ctx = canvas.getContext('2d')
  let seed = 91
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const grains = Array.from({ length: 307 }, () => [random(), random(), random(), random()])
  let width,
    height,
    time = 0,
    last = 0,
    frame = 0,
    visible = false

  const photo = section.querySelector('.scene')
  const narrow = matchMedia('(max-width: 950px)')
  let placement
  function draw() {
    if (!width || !height) return
    ctx.clearRect(0, 0, width, height)

    pass('back')
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.translate(placement.x, placement.y)
    ctx.scale(placement.scale, placement.scale)
    ctx.fillStyle = '#000'
    ctx.fill(teamMask)
    ctx.restore()
    pass('front')
  }
  function pass(layer) {
    const front = layer === 'front'
    const w = width,
      h = height,
      t = time * 0.78 * (front ? 1.26 : 0.74) + (front ? 13 : 0),
      phone = narrow.matches
    ctx.fillStyle = 'rgb(255,220,182)'
    const count = front ? 56 : 210
    for (let j = 0; j < count; j++) {
      const [u, v, z, f] = grains[front ? j + 251 : j]
      const p = (u + t * (0.048 + 0.095 * z)) % 1
      const x = (1 - p) * w,
        y = (0.92 - v * (phone ? 0.39 : 0.65) - 0.14 * p + 0.025 * Math.sin(t * 1.3 + f * 32)) * h
      // Fade in from the text side: across from 19% to 48% of the width, or down from 36% to 58% on phones.
      const fade = phone ? (y / h - 0.36) / 0.22 : (x / w - 0.19) / 0.29
      if (fade <= 0) continue
      const r = (front ? 10 : 6) * (0.15 + 0.47 * z * z) * (phone ? 0.66 : 1)

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(f * 7 + t * (0.25 + v))
      ctx.globalAlpha = (front ? 0.48 : 0.74) * (0.4 + 0.6 * f) * Math.sin(p * Math.PI) * Math.min(1, fade)
      ctx.beginPath()
      ctx.ellipse(0, 0, r, r * (0.36 + 0.39 * v), 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function animate(now) {
    if (!last || now - last >= 32) {
      time += last ? Math.min(now - last, 100) / 1000 : 0
      last = now
      draw()
    }
    frame = requestAnimationFrame(animate)
  }
  function syncDust() {
    cancelAnimationFrame(frame)
    last = 0
    if (!visible || document.hidden) return
    if (!reduced.matches && !document.documentElement.matches('.paused, .away'))
      frame = requestAnimationFrame(animate)
  }
  // Size the canvas when the section first comes on screen, then again after each resize settles.
  let sized = false,
    settle
  function size() {
    const scale = Math.min(devicePixelRatio, 1.5, 1920 / section.clientWidth)
    width = section.clientWidth
    height = section.clientHeight
    {
      const w = photo.offsetWidth,
        h = photo.offsetHeight
      const scale = Math.max(w / 1000, h / (788 / 1.4))
      const [px, py] = getComputedStyle(photo)
        .objectPosition.split(' ')
        .map((n) => parseFloat(n) / 100)
      placement = {
        scale,
        x: photo.offsetLeft + (w - 1000 * scale) * px,
        y: photo.offsetTop + (h - (788 / 1.4) * scale) * py,
      }
    }
    canvas.width = width * scale
    canvas.height = height * scale
    ctx.scale(scale, scale)
    draw()
  }
  new ResizeObserver(() => {
    if (!sized) return
    clearTimeout(settle)
    settle = setTimeout(size, 150)
  }).observe(section)
  // The -1px margin keeps the section from counting as on screen when it only touches the edge.
  new IntersectionObserver(
    ([e]) => {
      visible = e.isIntersecting
      if (visible && !sized) {
        sized = true
        size()
      }
      syncDust()
    },
    { rootMargin: '-1px 0px' },
  ).observe(section)
  new MutationObserver(syncDust).observe(document.documentElement, { attributeFilter: ['class'] })
  reduced.addEventListener('change', syncDust)
  document.addEventListener('visibilitychange', syncDust)
}
medicalDust(document.querySelector('#help'))
