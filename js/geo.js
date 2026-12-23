/* Spherical-earth helpers. The projection is azimuthal equidistant around the Sun:
 * every model distance from the Sun is a true distance along the Earth's surface. */
window.Geo = (function () {
  const R = 6371008.8; // mean Earth radius (m)
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;

  function destination(center, bearingDeg, distM) {
    const d = distM / R, th = bearingDeg * D2R;
    const p1 = center.lat * D2R, l1 = center.lng * D2R;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(th));
    const l2 = l1 + Math.atan2(Math.sin(th) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return L.latLng(p2 * R2D, l2 * R2D);
  }

  function inverse(a, b) {
    const p1 = a.lat * D2R, p2 = b.lat * D2R, dl = (b.lng - a.lng) * D2R;
    const h = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    const dist = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    const bearing = (Math.atan2(y, x) * R2D + 360) % 360;
    return { dist, bearing };
  }

  // Keep a path's longitudes continuous so Leaflet does not draw lines across the map
  function unwrap(latlngs) {
    for (let i = 1; i < latlngs.length; i++) {
      let lng = latlngs[i].lng;
      const prev = latlngs[i - 1].lng;
      while (lng - prev > 180) lng -= 360;
      while (lng - prev < -180) lng += 360;
      latlngs[i] = L.latLng(latlngs[i].lat, lng);
    }
    return latlngs;
  }

  return { R, destination, inverse, unwrap };
})();
