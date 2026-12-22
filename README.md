# Medrunner at Daymar Rally 2957

A static event page for Medrunner’s medical and racing teams. Race Day shows the January 23, 2027, 16:00 UTC start in the visitor’s time zone.

Open [index.html](index.html) locally or serve this directory as a static site. All paths are relative. No build step, API keys or package installation are needed.

## Deployment

Keep `index.html` at the publishing root alongside the calendar file and the `js/`, `css/` and `assets/` folders. The same layout works under a repository subpath.

## Maintenance

- Keep the start time in `js/site.js`, the fallback dates and city rows in `index.html`, and the UTC calendar event in `daymar-rally-2957.ics` in sync.
- The page changes by itself at the start time: `data-phase` on `<html>` goes from `soon` to `live`, then to `over` after `liveHours` in `js/site.js`. Text for each stage is marked `when-soon`, `when-live` or `when-over` in `index.html`.
- The Twitch player loads only after a click, and only over HTTP(S) on screens with room for 400 x 300. Otherwise the play button opens Twitch.
- Each city uses four WebP photographs. For example, Los Angeles uses `lax.webp`, `lax-2.webp`, `lax-3.webp` and `lax-4.webp`. Keep the [photo credits](assets/cities/credits.html) in gallery order.
- The city photos are exported already dimmed and color-graded for the gallery (22% over `#111117`), and the medic images (`medrunner-medic.webp`, `medrunner-medic-mobile.webp`) include their shadow and red glow. Re-export these from the original images instead of editing the files on the site.
- The Rescue photo is split into a sky and a foreground so the headline can sit between them. `js/rescue-fx.js` draws the fire, embers, dust, engine flames and blinking lights at fixed spots in that photo, using the pictures packed in `js/rescue-images.js`. Replace all of these together if the photo changes. Light timing and brightness are in `LAMPS`.
- Check both desktop and mobile layouts, the time zone selector, calendar download, pause control and reduced motion after changes.

See [asset sources and credits](SOURCES.md) and the [Mohave font license](assets/Mohave-LICENSE.txt).
