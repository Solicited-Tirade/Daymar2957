// Only the active city advances. Decode offscreen before changing the two visible layers.
const cityPhotoBase = new URL('../assets/cities/', document.currentScript.src)

function createGallery(backdrop, reduced) {
  const layer = document.createElement('div')
  layer.className = 'city-scenes'
  layer.ariaHidden = 'true'
  const photos = document.createElement('div')
  photos.className = 'city-photos'
  layer.append(photos)
  backdrop.prepend(layer)

  const lastPhoto = new Map()
  let city, selected,
    timer,
    revision = 0,
    fade
  const moving = () => !document.documentElement.matches('.paused, .away') && !reduced.matches && !document.hidden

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
    image.src = cityPhotoBase.href + code + (index === 1 ? '' : '-' + index) + '.webp'
    try {
      await image.decode()
    } catch {
      if (token === revision && !selected && attempts < 3) show((index % 4) + 1, token, attempts + 1)
      return
    }
    if (token !== revision) return
    display(image, code, index)
    if (!selected && moving()) timer = setTimeout(() => show((index % 4) + 1, token), 13000)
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
      show(selected || lastPhoto.get(city) || 1, revision)
    }
  }
  new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', refresh)
  reduced.addEventListener('change', refresh)
  return (code, index) => {
    if (city === code && selected === index) return
    selected = index
    city = code
    refresh()
  }
}
