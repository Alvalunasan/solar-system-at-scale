# Solar System at Scale

Project a true-to-scale model of the Solar System — **sizes and distances on the same scale** — onto any place on Earth, then go walk it.

## Features

- **World map** (Leaflet) with Streets / Satellite / Topographic / Dark base maps, place search (OpenStreetMap Nominatim) and "use my location".
- **Pick the scale** by the size of the Sun, Earth or Jupiter, or by the Sun→Neptune distance, in mm / cm / m / km. Presets and "fit to current view".
- **Overlay on the map:** the Sun, 8 planets, Pluto, orbits, the asteroid belt and Saturn's rings, all drawn at true size in metres. Zoom in on a dot to see the planet at its real model size.
- **Drag ☀** to move the whole system. **Drag ⤡** to resize and rotate it. You can also use the ½× / −10% / +10% / 2× buttons and the rotation slider.
- **Two layouts:** the planets' *real positions* on any date (JPL Keplerian elements), or all *in a line*.
- **Data panel:** the scale ratio, each body's model size with an everyday comparison ("≈ a pea"), its distance from the Sun, walking time at 5 km/h, the speed of light at this scale, and where the nearest star would be.
- **Shareable link:** the projection's whole state is stored in the URL.

## How the geometry works

The overlay is an *azimuthal equidistant* projection centred on the Sun. Every model distance from the Sun is a true great-circle distance on the Earth's surface. Walking 3.2 km from the Sun really brings you to Neptune at the "Sun = 1 m" scale. Very large projections (thousands of km) are still correct in distance but look stretched on the flat Web-Mercator map. The radius is capped at 18,000 km.

## Run it locally

It is a static site: no build step and no API keys.

```bash
npx http-server -p 8080 .
# or: python -m http.server 8080
```

Then open <http://localhost:8080>. You can also open `index.html` directly in a browser.

## Host it

Upload the folder to any static host:

- **GitHub Pages:** push to a repository, then Settings → Pages → deploy from the `main` branch.
- **Netlify / Vercel / Cloudflare Pages:** drag and drop the folder, or connect the repository. No build command is needed.

## Files

| File | Purpose |
|---|---|
| `index.html` | Layout: side panel + map |
| `css/style.css` | Styles (the panel becomes a bottom sheet on phones) |
| `js/data.js` | Sun and planet sizes, orbital elements, everyday size comparisons |
| `js/astro.js` | Planet positions from Keplerian elements |
| `js/geo.js` | Spherical-Earth destination and distance maths |
| `js/app.js` | Map, overlay rendering, controls, data panel, URL state |

## Notes

- Place search uses the public Nominatim service. Its usage policy allows light, interactive use (at most 1 request per second). For heavy traffic, switch to a paid geocoder.
- All base maps come from Esri's public ArcGIS tile services (Streets, Satellite, Topographic, Dark), which need no API key. Keep their attribution visible. Two alternatives were dropped: `tile.openstreetmap.org` shows "Access blocked" to pages without a referrer, and CARTO basemaps now require an API key. Keep their attribution visible. A high-traffic site should use a tile provider with an API key.
- The planet positions are approximate: accurate to well under a degree between 1800 and 2050.
