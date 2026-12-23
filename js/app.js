(function () {
  'use strict';

  const { AU_KM, LIGHT_M_S, PROXIMA_KM, EARTH_CIRCUMFERENCE_KM, SUN, PLANETS, BELT_AU, SIZE_REFS } = window.SolarData;
  const $ = id => document.getElementById(id);

  const UNITS = { mm: 0.001, cm: 0.01, m: 1, km: 1000 };
  const WALK_M_S = 5000 / 3600;
  const MAX_RADIUS_M = 18000e3;   // keep the outermost orbit under ~45% of Earth's circumference
  const HANDLE_FACTOR = 1.04;     // resize handle sits just outside the outermost orbit's farthest point

  const byId = Object.fromEntries([SUN, ...PLANETS].map(b => [b.id, b]));
  const REFS = {
    sun: { label: 'Sun diameter', realM: SUN.diameterKm * 1000 },
    earth: { label: 'Earth diameter', realM: byId.earth.diameterKm * 1000 },
    jupiter: { label: 'Jupiter diameter', realM: byId.jupiter.diameterKm * 1000 },
    neptune: { label: 'Sun → Neptune', realM: byId.neptune.el.a[0] * AU_KM * 1000 }
  };

  // ---------------------------------------------------------------- state
  const state = {
    active: false,
    center: null,
    scale: 1 / REFS.sun.realM,   // model metres per real metre (Sun = 1 m)
    rotation: 90,                // bearing of the x-axis / planet line (deg, 0 = north)
    layout: 'today',             // 'today' = real positions, 'aligned' = planets in a line
    trueOrbits: false,           // in a line: use real ellipses instead of mean-distance circles
    date: new Date(),
    showOrbits: true,
    showLabels: true,
    showPluto: true,
    showBelt: true,
    style: null                  // appearance, set below
  };

  // ---------------------------------------------------------------- appearance
  const BODY_ORDER = [SUN, ...PLANETS];
  const COLORMAPS = {
    viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
    plasma: ['#0d0887', '#46039f', '#7201a8', '#9c179e', '#bd3786', '#d8576b', '#ed7953', '#fb9f3a', '#fdca26', '#f0f921'],
    turbo: ['#30123b', '#4662d7', '#36aaf9', '#1ae4b6', '#72fe5e', '#c8ef34', '#faba39', '#f66b19', '#ca2a04', '#7a0403']
  };
  const SCHEMES = ['natural', 'rainbow', 'viridis', 'plasma', 'turbo', 'pastel', 'white', 'custom'];
  const DEFAULT_ORBIT_WIDTH = 2;

  const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgbToHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

  function sampleStops(stops, t) {
    const x = t * (stops.length - 1);
    const i = Math.min(Math.floor(x), stops.length - 2), f = x - i;
    const a = hexToRgb(stops[i]), b = hexToRgb(stops[i + 1]);
    return rgbToHex(a.map((v, k) => v + (b[k] - v) * f));
  }

  function hslHex(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgbToHex([f(0), f(8), f(4)].map(v => v * 255));
  }

  // Colours per body for a named scheme. The Sun keeps its natural colour; the planets
  // sample the colormap from Mercury (start) to Pluto (end).
  function schemeColors(name) {
    const out = { sun: SUN.color };
    PLANETS.forEach((p, i) => {
      const t = i / (PLANETS.length - 1);
      let c = p.color;
      if (COLORMAPS[name]) c = sampleStops(COLORMAPS[name], 0.05 + t * 0.95);
      else if (name === 'rainbow') c = hslHex(t * 300, 85, 58);
      else if (name === 'pastel') c = hslHex(t * 330, 70, 80);
      else if (name === 'white') c = '#ffffff';
      out[p.id] = c;
    });
    return out;
  }

  const defaultStyle = () => ({ scheme: 'natural', colors: schemeColors('natural'), orbitWidth: DEFAULT_ORBIT_WIDTH, casing: true });
  state.style = defaultStyle();
  const colorOf = b => state.style.colors[b.id] || b.color;

  // ---------------------------------------------------------------- formatting
  const nf = (x, sig = 3) => new Intl.NumberFormat(undefined, { maximumSignificantDigits: sig }).format(x);

  function fmtLen(m) {
    m = parseFloat(m.toPrecision(3));
    const a = Math.abs(m);
    if (a === 0) return '0';
    if (a < 0.001) return nf(m * 1e6) + ' µm';
    if (a < 0.01) return nf(m * 1000) + ' mm';
    if (a < 1) return nf(m * 100) + ' cm';
    if (a < 1000) return nf(m) + ' m';
    return nf(m / 1000) + ' km';
  }

  function fmtBig(n) {
    const words = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    for (const [v, w] of words) if (n >= v) return nf(n / v) + ' ' + w;
    return nf(n);
  }

  function fmtDuration(s) {
    if (s < 60) return Math.max(1, Math.round(s)) + ' s';
    const min = s / 60;
    if (min < 60) return Math.round(min) + ' min';
    const h = min / 60;
    if (h < 24) return Math.floor(h) + ' h ' + Math.round(min % 60) + ' min';
    const d = h / 24;
    return nf(d, 2) + ' days';
  }

  function fmtSpeed(mps) {
    if (mps < 0.01) return nf(mps * 1000) + ' mm/s';
    if (mps < 1) return nf(mps * 100) + ' cm/s';
    if (mps < 1000) return nf(mps) + ' m/s';
    return nf(mps * 3.6) + ' km/h';
  }

  function likeA(m) {
    if (m > 2000) return '';
    let best = SIZE_REFS[0], bestErr = Infinity;
    for (const r of SIZE_REFS) {
      const err = Math.abs(Math.log(m / r[0]));
      if (err < bestErr) { bestErr = err; best = r; }
    }
    const ratio = m / best[0];
    if (ratio > 1.35) return 'a bit bigger than ' + best[1];
    if (ratio < 0.74) return 'a bit smaller than ' + best[1];
    return '≈ ' + best[1];
  }

  const escapeHtml = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isoDate = d => d.toISOString().slice(0, 10);

  // ---------------------------------------------------------------- map
  const map = L.map('map', { maxZoom: 22, worldCopyJump: true, zoomControl: true }).setView([20, 0], 3);
  // Esri basemaps: free, no API key. (tile.openstreetmap.org shows "Access blocked" to
  // pages without a referrer, and CARTO basemaps now return "API key required" tiles.)
  const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
  const esriLayer = (service, nativeZoom, credit) => L.tileLayer(ESRI + service + '/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 22, maxNativeZoom: nativeZoom, attribution: 'Tiles &copy; Esri — ' + credit
  });
  const base = {
    'Streets': esriLayer('World_Street_Map', 19, 'Esri, HERE, Garmin, USGS, OpenStreetMap contributors, GIS User Community'),
    'Satellite': esriLayer('World_Imagery', 19, 'Esri, Maxar, Earthstar Geographics, GIS User Community'),
    'Topographic': esriLayer('World_Topo_Map', 19, 'Esri, HERE, Garmin, USGS, OpenStreetMap contributors, GIS User Community'),
    'Dark': esriLayer('Canvas/World_Dark_Gray_Base', 16, 'Esri, HERE, Garmin, OpenStreetMap contributors, GIS User Community')
  };
  base['Dark'].addTo(map);
  L.control.layers(base, null, { position: 'topright' }).addTo(map);
  L.control.scale({ position: 'bottomright', imperial: true }).addTo(map);

  map.createPane('orbits').style.zIndex = 405;
  map.createPane('bodies').style.zIndex = 415;

  const sysLayer = L.layerGroup().addTo(map);
  let sunMarker = null, handleMarker = null;

  // ---------------------------------------------------------------- geometry
  const visiblePlanets = () => PLANETS.filter(p => state.showPluto || p.id !== 'pluto');
  const outerPlanet = () => { const v = visiblePlanets(); return v[v.length - 1]; };
  const aphelionKm = p => p.el.a[0] * (1 + p.el.e[0]) * AU_KM;
  const handleRealM = () => aphelionKm(outerPlanet()) * 1000 * HANDLE_FACTOR;
  const maxScale = () => MAX_RADIUS_M / handleRealM();
  const useEllipses = () => state.layout === 'today' || state.trueOrbits;

  // "In a line" + true orbits: every planet keeps its real distance from the Sun on the
  // chosen date, but is swung round onto the line (+x axis). Its orbit ellipse is turned
  // by the same angle, so each planet still sits exactly on its own true orbit.
  // (Orbit shapes are real; their orientations relative to each other are not.)
  function lineTurn(p) {
    const q = Astro.helioXY(p.el, state.date);
    return -Math.atan2(q.y, q.x);
  }

  // Heliocentric position (km) in the ecliptic plane, according to the layout
  function realPosKm(p) {
    if (state.layout === 'aligned' && !state.trueOrbits) return { x: p.el.a[0] * AU_KM, y: 0 };
    const q = Astro.helioXY(p.el, state.date);
    if (state.layout === 'aligned') return { x: Math.hypot(q.x, q.y) * AU_KM, y: 0 };
    return { x: q.x * AU_KM, y: q.y * AU_KM };
  }

  // Ecliptic km -> map LatLng. The +x axis points along `rotation`; orbits run counter-clockwise.
  function toLatLng(xKm, yKm) {
    const xm = xKm * 1000 * state.scale, ym = yKm * 1000 * state.scale;
    const r = Math.hypot(xm, ym);
    if (r === 0) return state.center;
    const bearing = state.rotation - Math.atan2(ym, xm) * 180 / Math.PI;
    return Geo.destination(state.center, bearing, r);
  }

  function circlePath(rKm, n = 240) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 * Math.PI;
      pts.push(toLatLng(rKm * Math.cos(t), rKm * Math.sin(t)));
    }
    return Geo.unwrap(pts);
  }

  function orbitPath(p) {
    if (!useEllipses()) return circlePath(p.el.a[0] * AU_KM);
    const turn = state.layout === 'aligned' ? lineTurn(p) : 0;
    const c = Math.cos(turn), s = Math.sin(turn);
    return Geo.unwrap(Astro.orbitPath(p.el, state.date, 240).map(q =>
      toLatLng((q.x * c - q.y * s) * AU_KM, (q.x * s + q.y * c) * AU_KM)));
  }

  // ---------------------------------------------------------------- resize / rotate handle
  // The handle sits just outside the outermost orbit when that spot is on screen.
  // Otherwise (zoomed in, or the orbit is off-screen) it moves next to the Sun, a fixed
  // number of pixels away along the same direction, joined to it by a dashed tether.
  // Dragging is relative, so it behaves the same wherever the handle is:
  // twice as far from the Sun = twice the size; going round the Sun = rotation.
  const HANDLE_NEAR_PX = 80;
  let handleTether = null, handleDrag = null;

  function handlePos() {
    const orbitLL = Geo.destination(state.center, state.rotation, handleRealM() * state.scale);
    const sunPt = map.latLngToContainerPoint(state.center);
    const orbitPt = map.latLngToContainerPoint(orbitLL);
    const size = map.getSize(), m = 28;
    const onScreen = orbitPt.x > m && orbitPt.y > m && orbitPt.x < size.x - m && orbitPt.y < size.y - m;
    if (onScreen && sunPt.distanceTo(orbitPt) >= HANDLE_NEAR_PX) return { ll: orbitLL, near: false };
    const b = state.rotation * Math.PI / 180;
    const pt = sunPt.add(L.point(Math.sin(b) * HANDLE_NEAR_PX, -Math.cos(b) * HANDLE_NEAR_PX));
    return { ll: map.containerPointToLatLng(pt), near: true };
  }

  function setTether(on, to) {
    if (!on) {
      if (handleTether) { map.removeLayer(handleTether); handleTether = null; }
      return;
    }
    const pts = [state.center, to];
    if (handleTether) handleTether.setLatLngs(pts);
    else handleTether = L.polyline(pts, { color: '#1b2440', weight: 2, opacity: 0.75, dashArray: '4 5', interactive: false }).addTo(map);
  }

  function placeHandle() {
    if (!handleMarker || handleDrag) return;
    const h = handlePos();
    handleMarker.setLatLng(h.ll);
    setTether(h.near, h.ll);
  }

  map.on('zoomend moveend resize', () => { if (state.active) placeHandle(); });

  // ---------------------------------------------------------------- rendering
  function bodyInfo(b) {
    const pos = b === SUN ? { x: 0, y: 0 } : realPosKm(b);
    const realDistKm = Math.hypot(pos.x, pos.y);
    const modelDiamM = b.diameterKm * 1000 * state.scale;
    const modelDistM = realDistKm * 1000 * state.scale;
    return { pos, realDistKm, modelDiamM, modelDistM };
  }

  const fmtCoords = ll => ll.lat.toFixed(6) + ', ' + L.Util.wrapNum(ll.lng, [-180, 180], true).toFixed(6);
  // Clickable coordinates: a click copies them (handled by a delegated listener below)
  const coordsHtml = ll => '<span class="copy-coords" data-copy="' + fmtCoords(ll) + '" title="Click to copy">' + fmtCoords(ll) + '</span>';

  function bodyLatLng(b) {
    if (b === SUN) return state.center;
    const pos = realPosKm(b);
    return toLatLng(pos.x, pos.y);
  }

  function popupHtml(b) {
    const i = bodyInfo(b);
    const rows = [
      ['Real diameter', nf(b.diameterKm, 4) + ' km'],
      ['Model diameter', fmtLen(i.modelDiamM)],
      ['Like', likeA(i.modelDiamM) || '—']
    ];
    if (b !== SUN) {
      rows.push(['Real distance', nf(i.realDistKm / AU_KM, 3) + ' AU (' + fmtBig(i.realDistKm) + ' km)']);
      rows.push(['Model distance', fmtLen(i.modelDistM)]);
      rows.push(['Walk from Sun', fmtDuration(i.modelDistM / WALK_M_S)]);
      rows.push(['Light from Sun', fmtDuration(i.realDistKm * 1000 / LIGHT_M_S)]);
    }
    rows.push(['Coordinates', coordsHtml(bodyLatLng(b))]);
    return '<div class="popup"><h3>' + b.name + (b.dwarf ? ' <small>(dwarf planet)</small>' : '') + '</h3><table>' +
      rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table></div>';
  }

  function bodyMarker(b, ll) {
    const icon = L.divIcon({
      className: 'body-marker', iconSize: [0, 0],
      html: '<div class="dot" style="background:' + colorOf(b) + '"></div><div class="name">' + b.name + '</div>'
    });
    return L.marker(ll, { icon, pane: 'bodies', zIndexOffset: 100 }).bindPopup(() => popupHtml(b));
  }

  function render(opts = {}) {
    if (!state.active) return;
    sysLayer.clearLayers();
    map.getContainer().classList.toggle('no-labels', !state.showLabels);

    if (state.showBelt) {
      const [inner, outer] = BELT_AU.map(au => circlePath(au * AU_KM, 180));
      L.polygon([outer, inner], {
        pane: 'orbits', stroke: false, fillColor: '#b0a080', fillOpacity: 0.18, interactive: false
      }).addTo(sysLayer);
    }

    // True-size Sun
    L.circle(state.center, {
      pane: 'bodies', radius: SUN.diameterKm * 500 * state.scale, color: '#ff9d00', weight: 1,
      fillColor: colorOf(SUN), fillOpacity: 0.85, interactive: false
    }).addTo(sysLayer);

    const w = state.style.orbitWidth;
    for (const p of visiblePlanets()) {
      const color = colorOf(p);
      if (state.showOrbits) {
        const path = orbitPath(p);
        // dark casing keeps pale orbits readable on light street maps
        if (state.style.casing) {
          L.polyline(path, { pane: 'orbits', color: '#10131c', weight: w + 2, opacity: 0.35, interactive: false }).addTo(sysLayer);
        }
        L.polyline(path, {
          pane: 'orbits', color, weight: w, opacity: 0.95, interactive: false,
          dashArray: p.dwarf ? (2 * w + 1) + ' ' + (3 * w + 2) : null
        }).addTo(sysLayer);
      }
      const pos = realPosKm(p);
      const ll = toLatLng(pos.x, pos.y);
      const radiusM = p.diameterKm * 500 * state.scale;
      if (p.ringOuterKm) {
        L.circle(ll, { pane: 'bodies', radius: p.ringOuterKm * 1000 * state.scale, color, weight: 2, fill: false, interactive: false }).addTo(sysLayer);
      }
      L.circle(ll, { pane: 'bodies', radius: radiusM, color: '#000', weight: 0.5, fillColor: color, fillOpacity: 0.95, interactive: false }).addTo(sysLayer);
      bodyMarker(p, ll).addTo(sysLayer);
    }

    if (!sunMarker) {
      sunMarker = L.marker(state.center, {
        draggable: true, zIndexOffset: 1000, title: 'Sun — drag to move the system',
        icon: L.divIcon({ className: 'sun-handle', iconSize: [0, 0], html: '<div>☀</div>' })
      }).addTo(map).bindPopup(() => popupHtml(SUN));
      sunMarker.on('drag', e => { state.center = e.target.getLatLng(); scheduleRender({ skipSun: true }); });
      sunMarker.on('dragend', () => { render(); saveHash(); });
    } else if (!opts.skipSun) {
      sunMarker.setLatLng(state.center);
    }

    if (!handleMarker) {
      handleMarker = L.marker(state.center, {
        draggable: true, zIndexOffset: 900, title: 'Drag away from / toward the Sun to resize, around it to rotate',
        icon: L.divIcon({ className: 'scale-handle', iconSize: [0, 0], html: '<div>⤡</div>' })
      }).addTo(map);
      handleMarker.on('dragstart', e => {
        const d = Geo.inverse(state.center, e.target.getLatLng()).dist;
        handleDrag = { dist0: Math.max(d, 1e-6), scale0: state.scale };
      });
      handleMarker.on('drag', e => {
        const ll = e.target.getLatLng();
        const { dist, bearing } = Geo.inverse(state.center, ll);
        state.scale = Math.min(maxScale(), Math.max(1e-16, handleDrag.scale0 * dist / handleDrag.dist0));
        state.rotation = Math.round(bearing) % 360;
        if (handleTether) handleTether.setLatLngs([state.center, ll]);
        syncInputs();
        scheduleRender({ skipHandle: true });
      });
      handleMarker.on('dragend', () => { handleDrag = null; render(); saveHash(); });
      placeHandle();
    } else if (!opts.skipHandle) {
      placeHandle();
    }

    updateData();
  }

  let rafId = 0, pendingOpts = {};
  function scheduleRender(opts) {
    pendingOpts = opts || {};
    if (rafId) return;
    rafId = requestAnimationFrame(() => { rafId = 0; render(pendingOpts); });
  }

  // ---------------------------------------------------------------- data panel
  function updateData() {
    const s = state.scale;
    const outer = outerPlanet();
    const outerR = outer.el.a[0] * AU_KM * 1000 * s;
    const sunM = SUN.diameterKm * 1000 * s;
    const earthM = byId.earth.diameterKm * 1000 * s;
    const lightMps = LIGHT_M_S * s;
    const proximaM = PROXIMA_KM * 1000 * s;
    const proximaNote = proximaM > 1000e3
      ? nf(proximaM / 1000 / EARTH_CIRCUMFERENCE_KM * 100, 2) + '% of the way around Earth'
      : '';

    const stats = [
      ['Scale', '1 : ' + fmtBig(1 / s), 'big'],
      ['1 m on the map', fmtBig(1 / s / 1000) + ' km in space'],
      ['Sun position', coordsHtml(state.center)],
      ['Sun diameter', fmtLen(sunM) + '<small>' + likeA(sunM) + '</small>'],
      ['Earth diameter', fmtLen(earthM) + '<small>' + likeA(earthM) + '</small>'],
      [outer.name + "'s orbit", fmtLen(outerR) + ' radius<small>' + fmtLen(outerR * 2) + ' across</small>'],
      ['Speed of light', fmtSpeed(lightMps) + '<small>' + nf(lightMps / WALK_M_S * 100, 2) + '% of walking pace</small>'],
      ['Nearest star', fmtLen(proximaM) + '<small>Proxima Centauri' + (proximaNote ? ' · ' + proximaNote : '') + '</small>']
    ];
    $('stats').innerHTML = stats.map(([k, v, cls]) => '<dt>' + k + '</dt><dd' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</dd>').join('');

    const rows = [SUN, ...visiblePlanets()].map(b => {
      const i = bodyInfo(b);
      const like = likeA(i.modelDiamM);
      return '<tr class="clickable" data-id="' + b.id + '">' +
        '<td><span class="swatch" style="background:' + colorOf(b) + '"></span>' + b.name + '</td>' +
        '<td>' + fmtLen(i.modelDiamM) + (like ? '<small>' + like + '</small>' : '') + '</td>' +
        '<td>' + (b === SUN ? '—' : fmtLen(i.modelDistM)) + '</td>' +
        '<td>' + (b === SUN ? '—' : fmtDuration(i.modelDistM / WALK_M_S)) + '</td></tr>';
    });
    $('bodyTable').querySelector('tbody').innerHTML = rows.join('');

    const notes = [];
    if (outerR > 2000e3) {
      notes.push('Very large projection: the outer orbits span ' + fmtLen(outerR * 2) +
        '. Distances are measured along the Earth\'s curved surface from the Sun, so orbits look stretched on this flat map far from the centre.');
    }
    const year = state.date.getUTCFullYear();
    if (useEllipses() && (year < 1800 || year > 2050)) {
      notes.push('The orbit data are accurate for 1800–2050. For ' + year +
        ' positions are approximate (outer planets can be off by a degree or more); the overall picture is still right.');
    }
    const warn = $('warning');
    warn.hidden = !notes.length;
    warn.innerHTML = notes.map(escapeHtml).join('<br><br>');
  }

  $('bodyTable').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-id]');
    if (!tr || !state.active) return;
    const b = byId[tr.dataset.id];
    const ll = b === SUN ? state.center : (pos => toLatLng(pos.x, pos.y))(realPosKm(b));
    const radiusM = Math.max(b.diameterKm * 500 * state.scale, 1);
    // Zoom so the body is clearly visible (~30 px radius), within limits
    const zoom = Math.max(3, Math.min(21, Math.round(Math.log2(30 * 156543.03 * Math.cos(ll.lat * Math.PI / 180) / radiusM))));
    map.flyTo(ll, zoom, { duration: 1.2 });
    L.popup().setLatLng(ll).setContent(popupHtml(b)).openOn(map);
    if (window.matchMedia('(max-width: 760px)').matches) document.body.classList.add('collapsed');
  });

  // ---------------------------------------------------------------- controls
  function syncInputs() {
    const ref = REFS[$('refSelect').value];
    const m = parseFloat((ref.realM * state.scale).toPrecision(6));
    const unit = m < 0.01 ? 'mm' : m < 1 ? 'cm' : m < 1000 ? 'm' : 'km';
    $('refUnit').value = unit;
    $('refValue').value = parseFloat((m / UNITS[unit]).toPrecision(4));
    $('rotInput').value = state.rotation;
    $('rotOut').textContent = state.rotation + '°';
  }

  function setScale(s) {
    state.scale = Math.min(maxScale(), Math.max(1e-16, s));
    syncInputs();
    render();
    saveHash();
  }

  function scaleFromInputs() {
    const v = parseFloat($('refValue').value);
    if (!(v > 0)) return;
    const ref = REFS[$('refSelect').value];
    state.scale = Math.min(maxScale(), v * UNITS[$('refUnit').value] / ref.realM);
    render();
    saveHash();
  }

  $('refSelect').addEventListener('change', syncInputs);
  $('refValue').addEventListener('input', scaleFromInputs);
  $('refUnit').addEventListener('change', scaleFromInputs);

  $('presets').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    if (c.dataset.scale) {
      setScale(parseFloat(c.dataset.scale));
    } else {
      $('refSelect').value = c.dataset.ref;
      $('refValue').value = c.dataset.val;
      $('refUnit').value = c.dataset.unit;
      scaleFromInputs();
    }
    if (state.active) fitSystem();
  });

  function viewRadiusM() {
    const size = map.getSize();
    const c = map.getCenter();
    const px = Math.min(size.x, size.y) / 2 * 0.9;
    const mpp = map.distance(map.containerPointToLatLng([size.x / 2, size.y / 2]), map.containerPointToLatLng([size.x / 2 + 1, size.y / 2]));
    return { c, r: px * mpp };
  }

  $('fitBtn').addEventListener('click', () => {
    const { c, r } = viewRadiusM();
    if (!state.active) { state.center = c; }
    setScale(r / handleRealM());
    if (!state.active) activate(false);
  });

  function syncLayoutUI() {
    $('trueOrbitsField').hidden = state.layout !== 'aligned';
    $('dateField').hidden = !useEllipses();
  }

  document.querySelectorAll('input[name=layout]').forEach(r => r.addEventListener('change', () => {
    state.layout = document.querySelector('input[name=layout]:checked').value;
    syncLayoutUI();
    render(); saveHash();
  }));

  $('optTrueOrbits').addEventListener('change', () => {
    state.trueOrbits = $('optTrueOrbits').checked;
    syncLayoutUI();
    render(); saveHash();
  });

  $('dateInput').addEventListener('change', () => {
    const d = new Date($('dateInput').value + 'T12:00:00Z');
    if (!isNaN(d)) { state.date = d; render(); saveHash(); }
  });

  $('rotInput').addEventListener('input', () => {
    state.rotation = parseInt($('rotInput').value, 10);
    $('rotOut').textContent = state.rotation + '°';
    scheduleRender();
  });
  $('rotInput').addEventListener('change', saveHash);

  [['optOrbits', 'showOrbits'], ['optLabels', 'showLabels'], ['optPluto', 'showPluto'], ['optBelt', 'showBelt']].forEach(([id, key]) => {
    $(id).addEventListener('change', () => {
      state[key] = $(id).checked;
      if (key === 'showPluto') state.scale = Math.min(state.scale, maxScale());
      render(); saveHash();
    });
  });

  document.querySelectorAll('[data-mul]').forEach(b => b.addEventListener('click', () => {
    setScale(state.scale * parseFloat(b.dataset.mul));
  }));

  function fitSystem() {
    const r = handleRealM() * state.scale;
    const bounds = L.latLngBounds([0, 90, 180, 270].map(br => Geo.destination(state.center, br, r)));
    map.flyToBounds(bounds, { padding: [20, 20], duration: 1.2 });
  }

  function activate(fly) {
    state.active = true;
    $('goBtn').textContent = '🚀 Re-project at map center';
    ['liveControls', 'liveControls2', 'dragHint', 'dataSection'].forEach(id => { $(id).hidden = false; });
    render();
    saveHash();
    if (fly) fitSystem();
  }

  $('goBtn').addEventListener('click', () => {
    state.center = map.getCenter();
    scaleFromInputs();
    activate(true);
  });

  // Put the Sun at a given point. Starts the projection (with the scale chosen in the
  // panel) if it is not running yet; otherwise just moves the existing system there.
  function placeSunAt(ll) {
    state.center = L.latLng(ll.lat, L.Util.wrapNum(ll.lng, [-180, 180], true));
    map.closePopup();
    if (!state.active) {
      scaleFromInputs();
      activate(true);
    } else {
      render(); saveHash();
      const r = handleRealM() * state.scale;
      const sysBounds = L.latLngBounds([0, 90, 180, 270].map(br => Geo.destination(state.center, br, r)));
      if (!map.getBounds().contains(sysBounds)) fitSystem();
    }
  }

  $('hereBtn').addEventListener('click', () => {
    state.center = map.getCenter();
    render(); saveHash();
  });

  $('clearBtn').addEventListener('click', () => {
    state.active = false;
    sysLayer.clearLayers();
    if (sunMarker) { map.removeLayer(sunMarker); sunMarker = null; }
    if (handleMarker) { map.removeLayer(handleMarker); handleMarker = null; }
    setTether(false);
    $('goBtn').textContent = '🚀 Project the Solar System';
    ['liveControls', 'liveControls2', 'dragHint', 'dataSection'].forEach(id => { $(id).hidden = true; });
    history.replaceState(null, '', location.pathname + location.search);
  });

  $('shareBtn').addEventListener('click', async () => {
    saveHash();
    const btn = $('shareBtn');
    try {
      await navigator.clipboard.writeText(location.href);
      btn.textContent = '✓ Copied';
    } catch (_) {
      window.prompt('Copy this link:', location.href);
    }
    setTimeout(() => { btn.textContent = '🔗 Copy link'; }, 1600);
  });

  // ---------------------------------------------------------------- appearance controls
  $('colorGrid').innerHTML = BODY_ORDER.map(b =>
    '<label><input type="color" data-id="' + b.id + '" aria-label="' + b.name + ' colour"> ' + b.name + '</label>').join('');

  function syncStyleUI() {
    const st = state.style;
    $('schemeSelect').value = st.scheme;
    $('colorGrid').querySelectorAll('input[type=color]').forEach(inp => { inp.value = colorOf(byId[inp.dataset.id]); });
    $('schemePreview').innerHTML = PLANETS.map(p => '<span style="background:' + colorOf(p) + '"></span>').join('');
    $('owInput').value = st.orbitWidth;
    $('owOut').textContent = st.orbitWidth + ' px';
    $('optCasing').checked = st.casing;
  }

  $('schemeSelect').addEventListener('change', () => {
    const name = $('schemeSelect').value;
    state.style.scheme = name;
    if (name !== 'custom') state.style.colors = schemeColors(name);
    syncStyleUI(); render(); saveHash();
  });

  $('colorGrid').addEventListener('input', e => {
    const inp = e.target.closest('input[type=color]');
    if (!inp) return;
    state.style.colors = Object.assign({}, state.style.colors, { [inp.dataset.id]: inp.value });
    state.style.scheme = 'custom';
    $('schemeSelect').value = 'custom';
    $('schemePreview').innerHTML = PLANETS.map(p => '<span style="background:' + colorOf(p) + '"></span>').join('');
    scheduleRender();
  });
  $('colorGrid').addEventListener('change', () => { render(); saveHash(); });

  $('owInput').addEventListener('input', () => {
    state.style.orbitWidth = parseFloat($('owInput').value);
    $('owOut').textContent = state.style.orbitWidth + ' px';
    scheduleRender();
  });
  $('owInput').addEventListener('change', saveHash);

  $('optCasing').addEventListener('change', () => {
    state.style.casing = $('optCasing').checked;
    render(); saveHash();
  });

  $('resetStyleBtn').addEventListener('click', () => {
    state.style = defaultStyle();
    syncStyleUI(); render(); saveHash();
  });

  // ---------------------------------------------------------------- search & location
  $('searchForm').addEventListener('submit', async e => {
    e.preventDefault();
    const q = $('searchInput').value.trim();
    const list = $('searchResults');
    if (!q) return;
    list.innerHTML = '<li>Searching…</li>';
    try {
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&q=' + encodeURIComponent(q),
        { headers: { 'Accept-Language': navigator.language || 'en' } });
      const data = await res.json();
      if (!data.length) { list.innerHTML = '<li>No results.</li>'; return; }
      list.innerHTML = data.map((r, i) => '<li data-i="' + i + '">' + escapeHtml(r.display_name) + '</li>').join('');
      list.onclick = ev => {
        const li = ev.target.closest('li[data-i]');
        if (!li) return;
        const r = data[+li.dataset.i];
        if (r.boundingbox) {
          const [s, n, w, ea] = r.boundingbox.map(Number);
          map.flyToBounds([[s, w], [n, ea]], { maxZoom: 17, duration: 1.2 });
        } else {
          map.flyTo([+r.lat, +r.lon], 15);
        }
        list.innerHTML = '';
      };
    } catch (err) {
      list.innerHTML = '<li>Search failed. Check your connection.</li>';
    }
  });

  $('locateBtn').addEventListener('click', () => {
    if (!navigator.geolocation) return alert('Geolocation is not available in this browser.');
    navigator.geolocation.getCurrentPosition(
      p => map.flyTo([p.coords.latitude, p.coords.longitude], 16),
      () => alert('Could not get your location.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  // ---------------------------------------------------------------- coordinates
  // Accepts decimal degrees ("20.5888, -100.3899", "20.5888 -100.3899") and
  // degrees-minutes-seconds with hemispheres ("20°35'20\"N 100°23'24\"W", "N 20 35.3 W 100 23.4").
  function parseCoords(input) {
    let s = input.trim().toUpperCase()
      .replace(/[°º˚]/g, ' ').replace(/[′’'`]/g, ' ').replace(/[″”"]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;

    let parts;
    if (/[;,]/.test(s)) {
      parts = s.split(/[;,]/);
    } else if (/[NSEW]/.test(s)) {
      parts = /^[NSEW]/.test(s) ? s.match(/[NSEW][^NSEW]*/g) : s.match(/[^NSEW]*[NSEW]/g);
    } else {
      const n = s.split(' ');
      if (n.length % 2 !== 0 || n.length > 6) return null;
      parts = [n.slice(0, n.length / 2).join(' '), n.slice(n.length / 2).join(' ')];
    }
    if (!parts || parts.length !== 2) return null;

    const vals = parts.map(part => {
      const hemi = (part.match(/[NSEW]/) || [''])[0];
      const nums = (part.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
      if (!nums.length || nums.length > 3) return null;
      if (nums.slice(1).some(v => v < 0 || v >= 60)) return null;
      const deg = Math.abs(nums[0]) + (nums[1] || 0) / 60 + (nums[2] || 0) / 3600;
      const neg = nums[0] < 0 || Object.is(nums[0], -0) || hemi === 'S' || hemi === 'W';
      return { v: neg ? -deg : deg, hemi };
    });
    if (vals.includes(null)) return null;

    let [a, b] = vals;
    if (a.hemi === 'E' || a.hemi === 'W' || b.hemi === 'N' || b.hemi === 'S') [a, b] = [b, a];
    const lat = a.v, lng = b.v;
    if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return null;
    return L.latLng(lat, lng);
  }

  let pinMarker = null;
  function showPin(ll) {
    if (pinMarker) map.removeLayer(pinMarker);
    pinMarker = L.marker(ll, { icon: L.divIcon({ className: 'pin-marker', iconSize: [0, 0], html: '<div></div>' }) })
      .addTo(map).bindPopup(() => placePopupHtml(ll));
  }

  function placePopupHtml(ll) {
    return '<div class="place-popup"><div class="coords">' + coordsHtml(ll) + '</div>' +
      '<button type="button" class="sun-here-btn" data-lat="' + ll.lat + '" data-lng="' + ll.lng + '">☀ Place Sun here</button></div>';
  }

  function coordMessage(text, isError) {
    const m = $('coordMsg');
    m.hidden = !text;
    m.textContent = text || '';
    m.classList.toggle('error', !!isError);
  }

  function readCoordInput() {
    const ll = parseCoords($('coordInput').value);
    if (!ll) {
      coordMessage('Could not read those coordinates. Try "20.5888, -100.3899" or 20°35\'20"N 100°23\'24"W.', true);
      return null;
    }
    coordMessage('→ ' + fmtCoords(ll));
    return ll;
  }

  $('coordForm').addEventListener('submit', e => {
    e.preventDefault();
    const ll = readCoordInput();
    if (!ll) return;
    showPin(ll);
    map.flyTo(ll, Math.max(map.getZoom(), 15), { duration: 1.2 });
  });

  $('coordSunBtn').addEventListener('click', () => {
    const ll = readCoordInput();
    if (!ll) return;
    if (pinMarker) { map.removeLayer(pinMarker); pinMarker = null; }
    placeSunAt(ll);
  });

  $('coordInput').addEventListener('input', () => coordMessage(''));

  // Pick-on-map mode: the next click on the map places the Sun
  let picking = false;
  const banner = document.createElement('div');
  banner.className = 'pick-banner';
  banner.hidden = true;
  banner.innerHTML = 'Click on the map to place the Sun <button type="button">Cancel</button>';
  map.getContainer().appendChild(banner);
  L.DomEvent.disableClickPropagation(banner);

  function setPicking(on) {
    picking = on;
    banner.hidden = !on;
    $('pickSunBtn').setAttribute('aria-pressed', String(on));
    map.getContainer().classList.toggle('picking-sun', on);
    if (on && window.matchMedia('(max-width: 760px)').matches) {
      document.body.classList.add('collapsed');
      setTimeout(() => map.invalidateSize(), 300);
    }
  }

  $('pickSunBtn').addEventListener('click', () => setPicking(!picking));
  banner.querySelector('button').addEventListener('click', () => setPicking(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && picking) setPicking(false); });

  map.on('click', e => {
    if (!picking) return;
    setPicking(false);
    placeSunAt(e.latlng);
  });

  // Right-click / long-press anywhere: show coordinates and offer to place the Sun
  map.on('contextmenu', e => {
    L.popup().setLatLng(e.latlng).setContent(placePopupHtml(e.latlng)).openOn(map);
  });

  // Delegated clicks inside popups and the data panel
  document.addEventListener('click', e => {
    const sunBtn = e.target.closest('.sun-here-btn');
    if (sunBtn) {
      if (pinMarker) { map.removeLayer(pinMarker); pinMarker = null; }
      placeSunAt(L.latLng(+sunBtn.dataset.lat, +sunBtn.dataset.lng));
      return;
    }
    const c = e.target.closest('.copy-coords');
    if (c) {
      const text = c.dataset.copy;
      const done = () => { const old = c.textContent; c.textContent = '✓ copied'; setTimeout(() => { c.textContent = old; }, 1200); };
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => window.prompt('Copy:', text));
      else window.prompt('Copy:', text);
    }
  });

  // ---------------------------------------------------------------- panel toggle
  $('panelToggle').addEventListener('click', () => {
    document.body.classList.toggle('collapsed');
    setTimeout(() => map.invalidateSize(), 300);
  });

  // ---------------------------------------------------------------- shareable URL
  let hashTimer = 0;
  function saveHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      if (!state.active) return;
      const p = new URLSearchParams({
        c: state.center.lat.toFixed(6) + ',' + state.center.lng.toFixed(6),
        s: state.scale.toExponential(5),
        r: String(state.rotation),
        m: state.layout,
        t: state.trueOrbits ? '1' : '0',
        d: isoDate(state.date),
        f: [state.showOrbits, state.showLabels, state.showPluto, state.showBelt].map(Number).join(''),
        cs: state.style.scheme,
        ow: String(state.style.orbitWidth),
        oc: state.style.casing ? '1' : '0'
      });
      if (state.style.scheme === 'custom') {
        p.set('cc', BODY_ORDER.map(b => colorOf(b).slice(1)).join('-'));
      }
      history.replaceState(null, '', '#' + p.toString());
    }, 250);
  }

  function loadHash() {
    if (!location.hash.includes('c=')) return false;
    const p = new URLSearchParams(location.hash.slice(1));
    const [lat, lng] = (p.get('c') || '').split(',').map(Number);
    const s = parseFloat(p.get('s'));
    if (!isFinite(lat) || !isFinite(lng) || !(s > 0)) return false;
    state.center = L.latLng(lat, lng);
    state.scale = s;
    state.rotation = ((parseInt(p.get('r'), 10) || 0) % 360 + 360) % 360;
    state.layout = p.get('m') === 'aligned' ? 'aligned' : 'today';
    state.trueOrbits = p.get('t') === '1';
    const d =new Date((p.get('d') || '') + 'T12:00:00Z');
    if (!isNaN(d)) state.date = d;
    const f = p.get('f') || '1111';
    [state.showOrbits, state.showLabels, state.showPluto, state.showBelt] = [0, 1, 2, 3].map(i => f[i] !== '0');

    const style = defaultStyle();
    const cs = p.get('cs');
    const cc = (p.get('cc') || '').split('-');
    if (cs === 'custom' && cc.length === BODY_ORDER.length && cc.every(h => /^[0-9a-f]{6}$/i.test(h))) {
      style.scheme = 'custom';
      style.colors = Object.fromEntries(BODY_ORDER.map((b, i) => [b.id, '#' + cc[i].toLowerCase()]));
    } else if (SCHEMES.includes(cs) && cs !== 'custom') {
      style.scheme = cs;
      style.colors = schemeColors(cs);
    }
    const ow = parseFloat(p.get('ow'));
    if (ow >= 0.5 && ow <= 8) style.orbitWidth = ow;
    style.casing = p.get('oc') !== '0';
    state.style = style;
    return true;
  }

  // ---------------------------------------------------------------- init
  const fromHash = loadHash();
  $('dateInput').value = isoDate(state.date);
  document.querySelector('input[name=layout][value=' + state.layout + ']').checked = true;
  $('optTrueOrbits').checked = state.trueOrbits;
  syncLayoutUI();
  $('optOrbits').checked = state.showOrbits;
  $('optLabels').checked = state.showLabels;
  $('optPluto').checked = state.showPluto;
  $('optBelt').checked = state.showBelt;
  syncInputs();
  syncStyleUI();
  if (fromHash) {
    activate(true);
  }
})();
