/* Heliocentric planet positions from Keplerian elements (top-down ecliptic view). */
window.Astro = (function () {
  const D2R = Math.PI / 180;

  function julianCenturies(date) {
    const jd = date.getTime() / 86400000 + 2440587.5;
    return (jd - 2451545.0) / 36525;
  }

  function elementsAt(el, T) {
    const v = k => el[k][0] + el[k][1] * T;
    const a = v('a'), e = v('e'), I = v('I'), L = v('L'), w = v('w'), O = v('O');
    return { a, e, I: I * D2R, O: O * D2R, omega: (w - O) * D2R, M: normDeg(L - w) * D2R };
  }

  function normDeg(x) {
    x = x % 360;
    if (x > 180) x -= 360;
    if (x < -180) x += 360;
    return x;
  }

  function solveKepler(M, e) {
    let E = M + e * Math.sin(M);
    for (let i = 0; i < 30; i++) {
      const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-12) break;
    }
    return E;
  }

  // Orbital-plane coordinates -> ecliptic x,y (AU). z is dropped (top-down view).
  function toEcliptic(k, E) {
    const xp = k.a * (Math.cos(E) - k.e);
    const yp = k.a * Math.sqrt(1 - k.e * k.e) * Math.sin(E);
    const cw = Math.cos(k.omega), sw = Math.sin(k.omega);
    const cO = Math.cos(k.O), sO = Math.sin(k.O), cI = Math.cos(k.I);
    return {
      x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp
    };
  }

  function helioXY(el, date) {
    const k = elementsAt(el, julianCenturies(date));
    return toEcliptic(k, solveKepler(k.M, k.e));
  }

  function orbitPath(el, date, n) {
    const k = elementsAt(el, julianCenturies(date));
    const pts = [];
    for (let i = 0; i <= n; i++) pts.push(toEcliptic(k, (i / n) * 2 * Math.PI));
    return pts;
  }

  return { helioXY, orbitPath };
})();
