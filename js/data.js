/* Physical data for the Solar System projection.
 * Diameters are mean diameters in km.
 * Orbital elements: JPL "Keplerian Elements for Approximate Positions of the
 * Major Planets" (Standish), table valid 1800–2050 AD.
 * Each element is [value at J2000, rate per Julian century].
 *   a  semi-major axis (AU)          e  eccentricity
 *   I  inclination (deg)             L  mean longitude (deg)
 *   w  longitude of perihelion (deg) O  longitude of ascending node (deg)
 */
window.SolarData = (function () {
  const AU_KM = 149597870.7;
  const LIGHT_M_S = 299792458;
  const PROXIMA_KM = 4.0175e13; // 4.2465 light-years
  const EARTH_CIRCUMFERENCE_KM = 40075;

  const SUN = { id: 'sun', name: 'Sun', diameterKm: 1392700, color: '#ffc531' };

  const PLANETS = [
    {
      id: 'mercury', name: 'Mercury', diameterKm: 4879, color: '#b9b2a8',
      el: { a: [0.38709927, 0.00000037], e: [0.20563593, 0.00001906], I: [7.00497902, -0.00594749],
            L: [252.25032350, 149472.67411175], w: [77.45779628, 0.16047689], O: [48.33076593, -0.12534081] }
    },
    {
      id: 'venus', name: 'Venus', diameterKm: 12104, color: '#e8c27a',
      el: { a: [0.72333566, 0.00000390], e: [0.00677672, -0.00004107], I: [3.39467605, -0.00078890],
            L: [181.97909950, 58517.81538729], w: [131.60246718, 0.00268329], O: [76.67984255, -0.27769418] }
    },
    {
      id: 'earth', name: 'Earth', diameterKm: 12742, color: '#4a90e2',
      el: { a: [1.00000261, 0.00000562], e: [0.01671123, -0.00004392], I: [-0.00001531, -0.01294668],
            L: [100.46457166, 35999.37244981], w: [102.93768193, 0.32327364], O: [0, 0] }
    },
    {
      id: 'mars', name: 'Mars', diameterKm: 6779, color: '#d4553a',
      el: { a: [1.52371034, 0.00001847], e: [0.09339410, 0.00007882], I: [1.84969142, -0.00813131],
            L: [-4.55343205, 19140.30268499], w: [-23.94362959, 0.44441088], O: [49.55953891, -0.29257343] }
    },
    {
      id: 'jupiter', name: 'Jupiter', diameterKm: 139820, color: '#d9a066',
      el: { a: [5.20288700, -0.00011607], e: [0.04838624, -0.00013253], I: [1.30439695, -0.00183714],
            L: [34.39644051, 3034.74612775], w: [14.72847983, 0.21252668], O: [100.47390909, 0.20469106] }
    },
    {
      id: 'saturn', name: 'Saturn', diameterKm: 116460, color: '#e6cf8b', ringOuterKm: 136775,
      el: { a: [9.53667594, -0.00125060], e: [0.05386179, -0.00050991], I: [2.48599187, 0.00193609],
            L: [49.95424423, 1222.49362201], w: [92.59887831, -0.41897216], O: [113.66242448, -0.28867794] }
    },
    {
      id: 'uranus', name: 'Uranus', diameterKm: 50724, color: '#8fd8e0',
      el: { a: [19.18916464, -0.00196176], e: [0.04725744, -0.00004397], I: [0.77263783, -0.00242939],
            L: [313.23810451, 428.48202785], w: [170.95427630, 0.40805281], O: [74.01692503, 0.04240589] }
    },
    {
      id: 'neptune', name: 'Neptune', diameterKm: 49244, color: '#4b70dd',
      el: { a: [30.06992276, 0.00026291], e: [0.00859048, 0.00005105], I: [1.77004347, 0.00035372],
            L: [-55.12002969, 218.45945325], w: [44.96476227, -0.32241464], O: [131.78422574, -0.00508664] }
    },
    {
      id: 'pluto', name: 'Pluto', diameterKm: 2377, color: '#c9a98a', dwarf: true,
      el: { a: [39.48211675, -0.00031596], e: [0.24882730, 0.00005170], I: [17.14001206, 0.00004818],
            L: [238.92903833, 145.20780515], w: [224.06891629, -0.04062942], O: [110.30393684, -0.01183482] }
    }
  ];

  const BELT_AU = [2.2, 3.2]; // main asteroid belt

  // Everyday objects for "about the size of…" (diameter or length in metres)
  const SIZE_REFS = [
    [0.00007, 'the width of a hair'],
    [0.0005, 'a grain of sand'],
    [0.0015, 'a pinhead'],
    [0.005, 'a peppercorn'],
    [0.009, 'a pea'],
    [0.016, 'a marble'],
    [0.022, 'a grape'],
    [0.043, 'a golf ball'],
    [0.067, 'a tennis ball'],
    [0.12, 'a grapefruit'],
    [0.22, 'a soccer ball'],
    [0.6, 'a beach ball'],
    [1.7, 'a person (height)'],
    [4.5, 'a car (length)'],
    [12, 'a city bus (length)'],
    [30, 'a blue whale (length)'],
    [105, 'a soccer field (length)'],
    [330, 'the Eiffel Tower (height)'],
    [830, 'the Burj Khalifa (height)']
  ];

  return { AU_KM, LIGHT_M_S, PROXIMA_KM, EARTH_CIRCUMFERENCE_KM, SUN, PLANETS, BELT_AU, SIZE_REFS };
})();
